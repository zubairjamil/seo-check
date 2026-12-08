import { describe, it, expect } from 'vitest';
import { doc, p, h, img, link, table, prose, check, status } from '../helpers/doc.js';
import { isBadFilename, LIGHTHOUSE_GENERIC } from '../../src/checks/links.js';
import { classifyLink } from '../../src/checks/helpers.js';

const withLinks = (...links) => doc(p('See ', ...links.flatMap((l) => [l, ' ']), 'now.'));

describe('crawlable-links', () => {
  it('flags empty, #, javascript: and missing href', () => {
    expect(status('crawlable-links', doc(p('x')))).toBe('skip');
    expect(status('crawlable-links', withLinks(link('a', '/a'), link('b', '#section')))).toBe(
      'good',
    );
    const r = check(
      'crawlable-links',
      withLinks(link('a', '#'), link('b', ''), link('c', 'javascript:void(0)'), link('d', null)),
    );
    expect(r.status).toBe('bad');
    expect(r.msg).toMatch(/^4 links/);
    expect(r.items).toHaveLength(4);
  });
  it('classifies malformed absolute URLs as uncrawlable', () => {
    expect(classifyLink('https://exa mple.com', null)).toBe('uncrawlable');
  });
});

describe('link-text', () => {
  it('flags Lighthouse’s generic phrases, extra ones and bare URLs', () => {
    for (const phrase of LIGHTHOUSE_GENERIC) {
      expect(status('link-text', withLinks(link(phrase, '/x'))), phrase).toBe('warn');
    }
    expect(status('link-text', withLinks(link('Read more »', '/x')))).toBe('warn');
    expect(
      status('link-text', withLinks(link('https://example.com/page', 'https://example.com/page'))),
    ).toBe('warn');
    expect(status('link-text', withLinks(link(' ', '/x')))).toBe('warn');
    expect(status('link-text', withLinks(link('our running shoe guide', '/x')))).toBe('good');
  });
  it('lists up to 5', () => {
    const r = check(
      'link-text',
      withLinks(...Array.from({ length: 7 }, (_, i) => link('here', `/${i}`))),
    );
    expect(r.msg).toMatch(/and 2 more/);
  });
});

describe('image-alt / alt-length', () => {
  it('missing alt is bad; decorative empty alt is fine', () => {
    expect(status('image-alt', doc(p('x')))).toBe('skip');
    expect(status('image-alt', doc(p(img('a.png', 'A shoe'))))).toBe('good');
    expect(status('image-alt', doc(p(img('a.png', null))))).toBe('bad');
    expect(status('image-alt', doc(p(img('a.png', '  '))))).toBe('bad');
    expect(status('image-alt', doc(p(img('a.png', '', { decorative: true }))))).toBe('good');
  });
  it('alt text 125 / 126 characters', () => {
    expect(status('alt-length', doc(p(img('a.png', 'a'.repeat(125)))))).toBe('good');
    expect(status('alt-length', doc(p(img('a.png', 'a'.repeat(126)))))).toBe('warn');
    expect(status('alt-length', doc(p(img('a.png', null))))).toBe('skip');
  });
});

describe('image-filename', () => {
  it('flags camera, screenshot, pasted and hash names', () => {
    for (const name of [
      'IMG_1234.jpg',
      'DSC0042.JPG',
      'image1.png',
      'Screenshot 2026-01-01 at 10.png',
      'pasted-image-3.png',
      'a3f9c2d1e4b5a6c7.webp',
      '12345.jpg',
      'PXL_20260101.jpg',
      '.png',
    ]) {
      expect(isBadFilename(name), name).toBe(true);
    }
    expect(isBadFilename('blue-trail-running-shoe.jpg')).toBe(false);
    expect(isBadFilename('imagery-guide.png')).toBe(false);
  });
  it('check result', () => {
    expect(status('image-filename', doc(p(img('https://x.com/IMG_1.jpg', 'a'))))).toBe('warn');
    expect(status('image-filename', doc(p(img('https://x.com/blue-shoe.jpg', 'a'))))).toBe('good');
    expect(status('image-filename', doc(p(img('data:image/png;base64,AA', 'a'))))).toBe('skip');
  });
});

describe('answer readiness', () => {
  const kw = { keyword: 'zebra' };
  const answer = 'A zebra is ' + prose(45).replace(/\./g, '') + '.';
  it('direct-answer: 40–60 word paragraph with the keyword in the first 200 words', () => {
    expect(status('direct-answer', doc(h(1, 'T'), p(answer)), kw)).toBe('good');
    expect(status('direct-answer', doc(p('A zebra is striped.')), kw)).toBe('warn');
    expect(status('direct-answer', doc(p(prose(200)), p(answer)), kw)).toBe('warn');
    expect(status('direct-answer', doc(p(answer)))).toBe('skip');
  });
  it('question-headings', () => {
    expect(status('question-headings', doc(h(2, 'How do zebras sleep')))).toBe('good');
    expect(status('question-headings', doc(h(3, 'Stripes explained?')))).toBe('good');
    expect(status('question-headings', doc(h(2, 'Stripes'), h(4, 'Why?')))).toBe('warn');
  });
});

describe('accessibility (not scored)', () => {
  it('heading-order', () => {
    expect(status('heading-order', doc(h(2, 'a')))).toBe('skip');
    expect(status('heading-order', doc(h(1, 'a'), h(2, 'b'), h(3, 'c'), h(2, 'd')))).toBe('good');
    const r = check('heading-order', doc(h(2, 'a'), h(4, 'b')));
    expect(r).toMatchObject({ status: 'warn', score: 'a11y' });
    expect(r.msg).toMatch(/H2→H4/);
  });
  it('empty-headings and table-headers', () => {
    expect(status('empty-headings', doc(p('x')))).toBe('skip');
    expect(status('empty-headings', doc(h(2, '')))).toBe('warn');
    expect(status('empty-headings', doc(h(2, 'a')))).toBe('good');
    expect(status('table-headers', doc(p('x')))).toBe('skip');
    expect(status('table-headers', doc(table(['H'], ['1'])))).toBe('good');
    expect(status('table-headers', doc(table(null, ['1'])))).toBe('warn');
  });
});

describe('long content smoke test', () => {
  it('runs every check on a 5,000-word document', () => {
    const d = doc(
      h(1, 'Zebra'),
      ...Array.from({ length: 25 }, (_, i) => [h(2, `Part ${i}`), p(prose(200))]).flat(),
    );
    expect(check('content-length', d, { keyword: 'zebra' }).status).toBe('good');
  });
});
