import { test, expect } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { open, paste, settled, check, watch, noErrors, fixture } from './helpers.js';

test.describe('offline single file', () => {
  test('loads, analyses the sample, makes no network requests', async ({ browser }) => {
    const context = await browser.newContext({ offline: true });
    const page = await context.newPage();
    const w = watch(page);
    await open(page);
    await page.click('#load-sample');
    await settled(page);
    await expect(page.locator('.ring').first()).toBeVisible();
    const scores = await page.evaluate(() => window.__seo.analysis.scores);
    // Same numbers as the Node report in docs/sample-report.md.
    expect(scores.seo.value).toBe(94);
    expect(scores.readability.value).toBe(88);
    const flesch = await check(page, 'flesch');
    expect(flesch.error).toBeUndefined();
    expect(flesch.status).not.toBe('skip');
    await noErrors(w);
    await context.close();
  });

  test('the empty notice bar stays hidden', async ({ page }) => {
    await open(page);
    await expect(page.locator('#notice')).toBeHidden();
  });
});

test.describe('paste keeps structure', () => {
  const names = readdirSync('tests/fixtures/paste')
    .filter((f) => f.endsWith('.expected.json'))
    .map((f) => f.replace('.expected.json', ''));

  for (const name of names) {
    test(name, async ({ page }) => {
      const w = watch(page, { stubImages: true });
      await open(page);
      const exp = JSON.parse(fixture(`${name}.expected.json`));
      await paste(page, { 'text/html': fixture(`${name}.html`), 'text/plain': 'x' });
      const ed = page.locator('.ProseMirror');
      await expect(ed.locator('h2')).toHaveCount(exp.h2);
      await expect(ed.locator('h3')).toHaveCount(exp.h3);
      await expect(ed.locator('li')).toHaveCount(exp.listItems);
      await expect(ed.locator('a[href]')).toHaveCount(exp.links);
      const counts = await page.evaluate(() => {
        let images = 0;
        let h1 = 0;
        const walk = (n) => {
          if (n.type === 'image') images++;
          if (n.type === 'heading' && n.attrs.level === 1) h1++;
          (n.content || []).forEach(walk);
        };
        walk(window.__seo.editor.getJSON());
        return { images, h1 };
      });
      expect(counts.images).toBe(exp.images);
      expect(counts.h1).toBe(exp.h1);
      if (exp.titleCandidate && exp.h1 === 0) {
        await expect(page.locator('#notice')).toContainText(exp.titleCandidate);
        await page.locator('#notice').getByRole('button', { name: 'Make it H1' }).click();
        await expect(ed.locator('h1')).toHaveText(exp.titleCandidate);
      }
      await settled(page);
      await noErrors(w);
    });
  }

  test('malicious HTML runs nothing', async ({ page }) => {
    await open(page);
    await paste(page, { 'text/html': fixture('malicious.html'), 'text/plain': 'x' });
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.__pwned === true)).toBe(false);
    await expect(
      page.locator('.ProseMirror script, .ProseMirror iframe, .ProseMirror svg'),
    ).toHaveCount(0);
    await expect(page.locator('.ProseMirror [onerror], .ProseMirror [onclick]')).toHaveCount(0);
  });

  test('Markdown paste becomes headings and lists', async ({ page }) => {
    await open(page);
    await paste(page, { 'text/plain': '# Title\n\nIntro text.\n\n## Part one\n\n- a\n- b\n' });
    const ed = page.locator('.ProseMirror');
    await expect(ed.locator('h1')).toHaveText('Title');
    await expect(ed.locator('h2')).toHaveText('Part one');
    await expect(ed.locator('li')).toHaveCount(2);
  });

  test('a pasted screenshot adds one image with empty alt and opens the alt popover', async ({
    page,
  }) => {
    await open(page);
    await page.locator('.ProseMirror').click();
    await page.evaluate(async () => {
      // 1x1 PNG
      const b64 =
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], 'image.png', { type: 'image/png' }));
      const ev = new ClipboardEvent('paste', {
        clipboardData: dt,
        bubbles: true,
        cancelable: true,
      });
      document.querySelector('.ProseMirror').dispatchEvent(ev);
    });
    await expect(page.locator('#alt-input')).toBeVisible();
    const imgs = await page.evaluate(() =>
      (window.__seo.editor.getJSON().content || [])
        .flatMap((n) => n.content || [])
        .filter((n) => n.type === 'image'),
    );
    expect(imgs).toHaveLength(1);
    expect(imgs[0].attrs.alt).toBe('');
    expect(imgs[0].attrs.filename).toMatch(/^pasted-image-\d+\.png$/);
    await settled(page);
    await expect.poll(async () => (await check(page, 'image-alt')).status).toBe('bad');
  });
});

test.describe('layout and speed', () => {
  test('no horizontal scroll at 375 px', async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 375, height: 800 } });
    await open(page);
    await page.click('#load-sample');
    await settled(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await page.close();
  });

  test('a 5,000-word paste is analysed within 1 s', async ({ page }) => {
    await open(page);
    const para =
      'Running shoes need a good fit and steady support for every long run you plan. '.repeat(10);
    const html = Array.from(
      { length: 34 },
      (_, i) => `<h2>Section ${i + 1}</h2><p>${para}</p>`,
    ).join('');
    const start = Date.now();
    await paste(page, { 'text/html': html, 'text/plain': 'x' });
    await page.waitForFunction(() => window.__seo.analysis?.stats.words > 4900, null, {
      timeout: 5000,
    });
    // Includes the 300 ms typing debounce.
    expect(Date.now() - start).toBeLessThan(1000);
  });
});

test.describe('user stories', () => {
  test('the SEO score waits for a focus keyword', async ({ page }) => {
    await open(page);
    await paste(page, {
      'text/html': '<h2>Hello</h2><p>Some words about shoes here.</p>',
      'text/plain': 'x',
    });
    await settled(page);
    expect(await page.evaluate(() => window.__seo.analysis.scores.seo.gated)).toBe(true);
    await page.fill('#keyword', 'shoes');
    await expect
      .poll(() => page.evaluate(() => window.__seo.analysis.scores.seo.gated))
      .toBe(false);
  });

  test('title pixel bar updates while typing', async ({ page }) => {
    await open(page);
    await page.fill('#title', 'A short title');
    await expect(page.locator('#title-bar-text')).toContainText('px');
  });

  test('the draft is saved and restored after reload', async ({ page }) => {
    await open(page);
    await page.click('#load-sample');
    await settled(page);
    await expect(page.locator('#savestate')).toHaveText(/saved/i, { timeout: 5000 });
    await page.reload();
    await page.waitForFunction(() => window.__seo?.analysis);
    await expect(page.locator('#keyword')).not.toHaveValue('');
    await expect(page.locator('#savestate')).toHaveText('Draft restored');
    await expect(page.locator('.ProseMirror h2').first()).toBeVisible();
  });

  test('Start new and Clear data empty everything', async ({ page }) => {
    await open(page);
    await page.click('#load-sample');
    await settled(page);
    await page.click('#start-new');
    await expect(page.locator('#keyword')).toHaveValue('');
    expect(await page.evaluate(() => window.__seo.editor.isEmpty)).toBe(true);
    await page.click('#clear-data');
    expect(
      await page.evaluate(() =>
        Object.keys(localStorage).filter((k) => k.startsWith('seo-checker')),
      ),
    ).toEqual([]);
  });

  test('copy report and JSON export', async ({ browser }) => {
    const context = await browser.newContext({
      permissions: ['clipboard-read', 'clipboard-write'],
    });
    const page = await context.newPage();
    await open(page);
    await page.click('#load-sample');
    await settled(page);
    await page.click('#copy-report');
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text).toMatch(/SEO score/i);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#export-json'),
    ]);
    expect(download.suggestedFilename()).toMatch(/^seo-report-.+\.json$/);
    const json = JSON.parse(
      await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString()),
    );
    expect(json.scores.seo.value).toBe(94);
    await context.close();
  });

  test('the source tab imports a full page and fills empty fields', async ({ page }) => {
    await open(page);
    await page.click('#tab-source');
    await page.fill(
      '#source',
      '<!doctype html><html lang="en"><head><title>Page title here</title><meta name="description" content="A description."></head><body><nav><a href="/">Home</a></nav><article><h1>Main heading</h1><p>Body text about something useful for readers.</p></article></body></html>',
    );
    await page.click('#apply-source');
    await expect(page.locator('#title')).toHaveValue('Page title here');
    await expect(page.locator('#metaDescription')).toHaveValue('A description.');
    await expect(page.locator('.ProseMirror h1')).toHaveText('Main heading');
    await expect(page.locator('.ProseMirror')).not.toContainText('Home');
  });
});
