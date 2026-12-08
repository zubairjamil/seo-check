// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { cleanPastedHtml, detectSource } from '../../src/editor/pasteClean.js';

const dir = 'tests/fixtures/paste';
const load = (name) => readFileSync(`${dir}/${name}`, 'utf8');
const parse = (html) => new DOMParser().parseFromString(html, 'text/html').body;
const texts = (root, sel) => [...root.querySelectorAll(sel)].map((e) => e.textContent);

const fixtures = readdirSync(dir)
  .filter((f) => f.endsWith('.expected.json'))
  .map((f) => f.replace('.expected.json', ''));

describe('paste fixtures (cleaned HTML)', () => {
  for (const name of fixtures) {
    it(name, () => {
      const exp = JSON.parse(load(`${name}.expected.json`));
      const out = cleanPastedHtml(load(`${name}.html`));
      const root = parse(out.html);
      expect(root.querySelectorAll('h1')).toHaveLength(exp.h1);
      expect(root.querySelectorAll('h2')).toHaveLength(exp.h2);
      expect(root.querySelectorAll('h3')).toHaveLength(exp.h3);
      expect(root.querySelectorAll('ul, ol')).toHaveLength(exp.lists);
      expect(root.querySelectorAll('li')).toHaveLength(exp.listItems);
      expect(root.querySelectorAll('a[href]')).toHaveLength(exp.links);
      expect(root.querySelectorAll('img')).toHaveLength(exp.images);
      expect([...root.querySelectorAll('img')].map((i) => i.getAttribute('alt'))).toEqual(exp.alts);
      expect(root.querySelectorAll('[style], [class]')).toHaveLength(0);
      expect(texts(root, 'strong, b')).toEqual(exp.boldTexts);
      if (exp.italicTexts) expect(texts(root, 'em, i')).toEqual(exp.italicTexts);
      if (exp.hrefs)
        expect([...root.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'))).toEqual(
          exp.hrefs,
        );
      if ('titleCandidate' in exp) expect(out.titleCandidate).toBe(exp.titleCandidate);
      if (exp.listTexts)
        expect(
          texts(root, 'li').map((t) =>
            t
              .replace(/\s+/g, ' ')
              .trim()
              .split(/(?=In the)/)[0]
              .trim(),
          ),
        ).toEqual(expect.arrayContaining(exp.listTexts));
      if (exp.orderedLists !== undefined)
        expect(root.querySelectorAll('ol')).toHaveLength(exp.orderedLists);
      if (exp.videos !== undefined)
        expect(root.querySelectorAll('[data-video-embed]')).toHaveLength(exp.videos);
      if (exp.tables !== undefined) expect(root.querySelectorAll('table')).toHaveLength(exp.tables);
      if (exp.toc !== undefined)
        expect(root.querySelectorAll('[data-toc]').length).toBeGreaterThanOrEqual(exp.toc);
    });
  }
});

describe('cleanPastedHtml details', () => {
  it('unwraps the Google Docs bold wrapper so nothing turns bold', () => {
    const out = cleanPastedHtml(load('google-docs.html'));
    expect(out.html).not.toMatch(/docs-internal-guid/);
    expect(out.source).toBe('google-docs');
  });
  it('rebuilds Word lists with nesting and removes typed bullets', () => {
    const root = parse(cleanPastedHtml(load('word-desktop.html')).html);
    expect(root.querySelector('ul > li > ul > li').textContent.trim()).toBe('In the afternoon');
    expect(root.querySelector('ol > li').textContent.trim()).toBe('Read the guide');
    expect(root.textContent).not.toMatch(/·/);
    expect(root.querySelector('img').getAttribute('src')).toMatch(/^file:/);
  });
  it('neutralises malicious HTML', () => {
    const root = parse(cleanPastedHtml(load('malicious.html')).html);
    expect(root.querySelector('script, iframe, svg')).toBeNull();
    expect(root.querySelectorAll('[onerror], [onclick], [onload]')).toHaveLength(0);
    expect(root.querySelector('a').hasAttribute('href')).toBe(false);
    expect([...root.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual(['x']);
  });
  it('drops data: images over 2 MB and counts them', () => {
    const big = `<p><img src="data:image/png;base64,${'A'.repeat(3 * 1024 * 1024)}"></p>`;
    expect(cleanPastedHtml(big).droppedImages).toBe(1);
  });
  it('MsoTitle paragraphs are title candidates; existing H1 means none', () => {
    expect(cleanPastedHtml('<p class="MsoTitle">My Title</p><p>x</p>').titleCandidate).toBe(
      'My Title',
    );
    expect(cleanPastedHtml('<h1>A</h1><p style="font-size:30pt">B</p>').titleCandidate).toBeNull();
    expect(cleanPastedHtml('<p style="font-size:12px">Small</p>').titleCandidate).toBeNull();
    expect(
      cleanPastedHtml('<p><span style="font-size:28px">Big px</span></p>').titleCandidate,
    ).toBe('Big px');
    expect(cleanPastedHtml('<h2>Heading first</h2>').titleCandidate).toBeNull();
    expect(cleanPastedHtml('').titleCandidate).toBeNull();
  });
  it('detects sources', () => {
    expect(detectSource(load('notion.html'), parse(''))).toBe('notion');
    expect(detectSource(load('medium.html'), parse(''))).toBe('medium');
    expect(detectSource('<p>x</p>', parse('<p>x</p>').ownerDocument)).toBe('web');
    expect(
      detectSource(
        load('wordpress.html'),
        new DOMParser().parseFromString(load('wordpress.html'), 'text/html'),
      ),
    ).toBe('wordpress');
  });
  it('keeps <video> as a video card and drops other iframes', () => {
    const root = parse(
      cleanPastedHtml('<video src="a.mp4"></video><iframe src="https://ads.example"></iframe>')
        .html,
    );
    expect(root.querySelector('[data-video-embed]').getAttribute('data-provider')).toBe('video');
    expect(root.querySelector('iframe')).toBeNull();
  });
});
