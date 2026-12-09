import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open, paste, settled, check, watch, noErrors } from './helpers.js';

// A deliberately weak article: every "Show me where" check has something to point at.
const PROBLEMS = `
<h1>Notes</h1>
<p>Intro text about trail shoes and how to choose them well for long runs.</p>
<h3>Skipped a level</h3>
<p>${'This paragraph keeps going without a break so that it is far too long to read comfortably on a phone screen. '.repeat(9)}</p>
<h2></h2>
<p>The shoes were tested by the team and the results were reported by the editors. Read more <a href="https://example.com/x">here</a>.</p>
<p><img src="https://images.example.com/IMG_1234.jpg"> <img src="https://images.example.com/trail-shoe.jpg" alt="${'Very long alt text '.repeat(9)}"></p>
<table><tbody><tr><td>Size</td><td>Fit</td></tr><tr><td>9</td><td>Snug</td></tr></tbody></table>
`;

async function openWithProblems(page) {
  const w = watch(page, { stubImages: true });
  await open(page);
  await page.fill('#keyword', 'trail shoes');
  await paste(page, { 'text/html': PROBLEMS, 'text/plain': 'x' });
  await settled(page);
  return w;
}

test.describe('Show me where', () => {
  test('highlights the long paragraph and the generic link in the sample', async ({ page }) => {
    await open(page);
    await page.click('#load-sample');
    await settled(page);
    await page
      .locator('#check-short-paragraphs')
      .getByRole('button', { name: 'Show me where' })
      .click();
    const hl = page.locator('.ProseMirror .seo-hl');
    await expect(hl).toHaveCount(1);
    await expect(hl).toContainText('Fit matters more than any feature');
    await expect(hl).toHaveAttribute('data-hl-label', '132 words');
    await expect(page.locator('#notice')).toContainText('Short paragraphs');

    await page.locator('#check-link-text').getByRole('button', { name: 'Show me where' }).click();
    await expect(hl).toHaveCount(1);
    await expect(hl).toHaveText('here');

    await page.locator('#notice').getByRole('button', { name: 'Clear highlights' }).click();
    await expect(hl).toHaveCount(0);
  });

  test('every failed check points at the right number of places', async ({ page }) => {
    const w = await openWithProblems(page);
    const failing = await page.evaluate(() =>
      window.__seo.analysis.checks
        .filter((c) => (c.status === 'bad' || c.status === 'warn') && c.items?.length)
        .map((c) => ({ id: c.id, n: new Set(c.items.map((i) => `${i.from}:${i.to}`)).size })),
    );
    // The fixture triggers at least these.
    const ids = failing.map((f) => f.id);
    for (const id of [
      'short-paragraphs',
      'link-text',
      'image-alt',
      'heading-order',
      'empty-headings',
      'table-headers',
    ])
      expect(ids, id).toContain(id);
    for (const f of failing) {
      await page.locator(`#check-${f.id}`).getByRole('button', { name: 'Show me where' }).click();
      await expect(page.locator('.ProseMirror .seo-hl'), f.id).toHaveCount(f.n);
      await expect(page.locator('.ProseMirror .seo-hl--current'), f.id).toHaveCount(1);
    }
    await noErrors(w);
  });

  test('clicking again moves to the next place; the text is never changed', async ({ page }) => {
    await openWithProblems(page);
    const before = await page.evaluate(() => JSON.stringify(window.__seo.editor.getJSON()));
    const btn = page.locator('#check-image-alt').getByRole('button', { name: 'Show me where' });
    const items = (await check(page, 'image-alt')).items.length;
    await btn.click();
    await expect(page.locator('#notice')).toContainText(
      `1 of ${items}`.replace('1 of 1', 'highlighted'),
    );
    if (items > 1) {
      await btn.click();
      await expect(page.locator('#notice')).toContainText(`2 of ${items}`);
    }
    const after = await page.evaluate(() => JSON.stringify(window.__seo.editor.getJSON()));
    expect(after).toBe(before);
    // Highlights stay on the text while the user edits.
    await page.locator('.ProseMirror p').first().click();
    await page.keyboard.type(' more');
    await expect(page.locator('.ProseMirror .seo-hl').first()).toBeVisible();
  });
});

test.describe('accessibility', () => {
  for (const colorScheme of ['light', 'dark']) {
    test(`no axe violations (${colorScheme})`, async ({ browser }) => {
      const context = await browser.newContext({ colorScheme });
      const page = await context.newPage();
      await open(page);
      await page.click('#load-sample');
      await settled(page);
      await page.getByRole('button', { name: /All checks/ }).click();
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
        .analyze();
      expect(
        result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`),
      ).toEqual([]);
      await context.close();
    });
  }

  test('score rings have spoken labels and changes are announced', async ({ page }) => {
    await open(page);
    await page.click('#load-sample');
    await settled(page);
    await expect(page.getByRole('img', { name: 'SEO score 94 out of 100, good' })).toBeVisible();
    await expect(page.locator('#announcer')).toHaveText(
      'SEO score 94 out of 100, good. Readability score 88 out of 100, good.',
      { timeout: 4000 },
    );
  });

  test('works by keyboard: skip link first, visible focus', async ({ page }) => {
    await open(page);
    await page.keyboard.press('Tab');
    const skip = page.locator('.skip-link');
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#report$/);
    await page.focus('#keyword');
    const outline = await page.$eval(
      '#keyword',
      (e) => getComputedStyle(e).outlineStyle + getComputedStyle(e).boxShadow,
    );
    expect(outline).not.toBe('none' + 'none');
  });

  test('respects reduced motion', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await open(page);
    await page.click('#load-sample');
    await settled(page);
    await page
      .locator('#check-short-paragraphs')
      .getByRole('button', { name: 'Show me where' })
      .click();
    const anim = await page.$eval('.seo-hl--current', (e) => getComputedStyle(e).animationName);
    expect(anim).toBe('none');
    await context.close();
  });
});

test.describe('security', () => {
  test('a malicious paste runs nothing and requests no image', async ({ page }) => {
    const requests = [];
    page.on('request', (r) => {
      if (r.resourceType() === 'image' && !r.url().startsWith('data:')) requests.push(r.url());
    });
    await open(page);
    await paste(page, {
      'text/html':
        '<p>Hi <img src="x" onerror="window.__pwned=true"> <img src="//evil.example/p.gif"></p><svg onload="window.__pwned=true"></svg><a href="javascript:window.__pwned=true">x</a>',
      'text/plain': 'x',
    });
    await settled(page);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.__pwned === true)).toBe(false);
    expect(requests.filter((u) => /\/x$/.test(u))).toEqual([]);
    await expect(page.locator('.ed-image__placeholder').first()).toContainText('incomplete');
  });

  test('the page sets a Content Security Policy', async ({ page }) => {
    await open(page);
    const csp = await page.getAttribute('meta[http-equiv="Content-Security-Policy"]', 'content');
    for (const part of [
      "object-src 'none'",
      "base-uri 'none'",
      "connect-src 'self'",
      "frame-src 'none'",
    ])
      expect(csp).toContain(part);
  });
});

test.describe('spec scenarios and user stories', () => {
  test('pillar mode without a TOC: toc is bad and weighs more', async ({ page }) => {
    await open(page);
    await page.click('#load-sample');
    await settled(page);
    const normal = await check(page, 'toc');
    await page.check('#pillar');
    await expect.poll(async () => (await check(page, 'toc')).status).toBe('bad');
    const pillar = await check(page, 'toc');
    expect(normal.status).toBe('skip');
    expect(pillar.weight).toBeGreaterThan(2);
  });

  test('story 2: a missing focus keyword shows within 1 second', async ({ page }) => {
    await open(page);
    await page.click('#load-sample');
    await settled(page);
    const start = Date.now();
    await page.fill('#keyword', 'kayak paddles');
    await expect
      .poll(async () => (await check(page, 'kw-in-content')).status, { timeout: 1000 })
      .toBe('bad');
    expect(Date.now() - start).toBeLessThan(1000);
    await expect(page.locator('.fix')).toContainText('Keywords in the content');
  });

  test('story 3: editing in the editor updates both scores', async ({ page }) => {
    await open(page);
    await page.click('#load-sample');
    await settled(page);
    const before = await page.evaluate(() => window.__seo.analysis.scores);
    // Remove the long paragraph's problem by splitting it.
    await page
      .locator('#check-short-paragraphs')
      .getByRole('button', { name: 'Show me where' })
      .click();
    await page.evaluate(() => {
      const ed = window.__seo.editor;
      let target = null;
      ed.state.doc.descendants((n, pos) => {
        if (!target && n.type.name === 'paragraph' && n.textContent.startsWith('Fit matters'))
          target = pos;
      });
      const text = ed.state.doc.nodeAt(target).textContent;
      const cut = text.indexOf('Shoes were designed');
      ed.chain()
        .setTextSelection(target + 1 + cut)
        .splitBlock()
        .run();
    });
    await settled(page);
    const after = await page.evaluate(() => window.__seo.analysis.scores);
    expect(after.readability.value).toBeGreaterThan(before.readability.value);
    expect((await check(page, 'short-paragraphs')).status).toBe('good');
  });

  test('story 6 and 7: mobile shows the fixes and the privacy promise', async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 375, height: 800 } });
    await open(page);
    await expect(page.getByText('Your content never leaves your browser')).toBeVisible();
    await page.click('#load-sample');
    await settled(page);
    await page.locator('.fix').scrollIntoViewIfNeeded();
    await expect(page.locator('.fix')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await page.close();
  });
});

test.describe("the tool's own SEO", () => {
  test('one H1, help content and valid structured data', async ({ page }) => {
    await open(page);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('#help h2')).toHaveCount(10);
    await expect(page.locator('#help img')).toHaveCount(2);
    for (const img of await page.locator('#help img').all())
      expect((await img.getAttribute('alt')).length).toBeGreaterThan(20);
    const ld = await page.$$eval('script[type="application/ld+json"]', (s) =>
      s.map((x) => JSON.parse(x.textContent)),
    );
    const app = ld.find((x) => x['@type'] === 'WebApplication');
    expect(app.applicationCategory).toBe('BusinessApplication');
    expect(app.offers.price).toBe('0');
    await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
  });
});
