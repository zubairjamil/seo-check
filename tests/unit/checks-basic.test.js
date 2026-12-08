import { describe, it, expect } from 'vitest';
import { doc, p, h, prose, check, status } from '../helpers/doc.js';

const body = doc(h(1, 'Running shoes'), p('The best running shoes help you run. ' + prose(50)));

describe('title-present', () => {
  it('missing, half-empty and present', () => {
    expect(status('title-present', body, { title: '' })).toBe('bad');
    expect(status('title-present', body, { title: '| My Site' })).toBe('bad');
    expect(status('title-present', body, { title: 'Running shoes guide' })).toBe('good');
  });
  it('is Critical with Google evidence', () => {
    expect(check('title-present', body)).toMatchObject({
      tier: 'critical',
      weight: 5,
      evidence: 'google',
    });
  });
});

describe('kw-in-title', () => {
  const kw = { keyword: 'running shoes' };
  it('skips without a keyword', () => {
    expect(check('kw-in-title', body, { title: 'x' })).toMatchObject({
      status: 'skip',
      msg: expect.stringMatching(/focus keyword/),
    });
  });
  it('no title, exact, word form and missing', () => {
    expect(status('kw-in-title', body, kw)).toBe('bad');
    expect(status('kw-in-title', body, { ...kw, title: 'Best Running Shoes 2026' })).toBe('good');
    expect(check('kw-in-title', body, { ...kw, title: 'Pick a running shoe' }).msg).toMatch(/form/);
    expect(status('kw-in-title', body, { ...kw, title: 'Trainers for you' })).toBe('bad');
  });
});

describe('meta-present / kw-in-meta', () => {
  it('meta present or missing', () => {
    expect(status('meta-present', body, {})).toBe('bad');
    expect(status('meta-present', body, { metaDescription: 'A summary' })).toBe('good');
  });
  it('keyword in meta', () => {
    const kw = { keyword: 'running shoes' };
    expect(status('kw-in-meta', body, kw)).toBe('skip');
    expect(status('kw-in-meta', body, { ...kw, metaDescription: 'Find running shoes.' })).toBe(
      'good',
    );
    expect(status('kw-in-meta', body, { ...kw, metaDescription: 'Find a running shoe.' })).toBe(
      'good',
    );
    expect(status('kw-in-meta', body, { ...kw, metaDescription: 'Find trainers.' })).toBe('bad');
  });
});

describe('kw-in-url', () => {
  const kw = { keyword: 'best running shoes' };
  it('skips without a valid URL', () => {
    expect(status('kw-in-url', body, kw)).toBe('skip');
    expect(status('kw-in-url', body, { ...kw, url: 'ftp://x.com/a' })).toBe('skip');
    expect(status('kw-in-url', body, { ...kw, url: 'http://' })).toBe('skip');
  });
  it('all, some and none of the keyword words', () => {
    expect(
      status('kw-in-url', body, { ...kw, url: 'https://x.com/blog/best-running-shoes/' }),
    ).toBe('good');
    expect(status('kw-in-url', body, { ...kw, url: 'x.com/best_running_shoe' })).toBe('good');
    expect(check('kw-in-url', body, { ...kw, url: 'https://x.com/running' })).toMatchObject({
      status: 'warn',
      msg: expect.stringMatching(/best, shoes/),
    });
    expect(status('kw-in-url', body, { ...kw, url: 'https://x.com/other' })).toBe('bad');
  });
  it('ignores stopwords and decodes the path', () => {
    expect(
      status('kw-in-url', body, {
        keyword: 'how to run',
        url: 'https://x.com/run',
        language: 'en',
      }),
    ).toBe('good');
    expect(status('kw-in-url', body, { keyword: 'the', url: 'https://x.com/the-end' })).toBe(
      'good',
    );
    expect(status('kw-in-url', body, { keyword: 'café', url: 'https://x.com/caf%C3%A9' })).toBe(
      'good',
    );
    expect(status('kw-in-url', body, { keyword: 'x', url: 'https://x.com/%E0%A4%A' })).toBe('bad');
  });
  it('non-English uses tolerant matching', () => {
    const urdu = doc(p('یہ ایک اچھا مضمون ہے اور یہ مفید ہے'));
    expect(
      status('kw-in-url', urdu, {
        keyword: 'zapatos',
        url: 'https://x.com/zapato',
        language: 'es',
      }),
    ).toBe('good');
    expect(
      status('kw-in-url', urdu, { keyword: 'zapatos', url: 'https://x.com/za', language: 'es' }),
    ).toBe('bad');
  });
  it('is Recommended, not Important (Google: hardly any effect)', () => {
    expect(check('kw-in-url', body, kw)).toMatchObject({
      tier: 'recommended',
      evidence: 'best-practice',
    });
  });
});

describe('kw-first-10', () => {
  const kw = { keyword: 'zebra' };
  it('no content', () => expect(status('kw-first-10', doc(), kw)).toBe('bad'));
  it('in the first 300 words of a 1,000-word text', () => {
    expect(status('kw-first-10', doc(p('zebra ' + prose(999))), kw)).toBe('good');
    expect(status('kw-first-10', doc(p(prose(299) + ' zebra ' + prose(700, 10, 'x'))), kw)).toBe(
      'good',
    );
    expect(status('kw-first-10', doc(p(prose(300) + ' zebra ' + prose(699, 10, 'x'))), kw)).toBe(
      'bad',
    );
  });
});

describe('kw-in-content', () => {
  it('missing focus keyword is bad', () => {
    expect(status('kw-in-content', doc(p('nothing here')), { keyword: 'zebra' })).toBe('bad');
  });
  it('found; missing secondary keywords are reported but stay good', () => {
    const d = doc(p('A zebra and a lion.'));
    expect(check('kw-in-content', d, { keyword: 'zebra' }).msg).toMatch(/1 time\./);
    expect(check('kw-in-content', d, { keyword: 'zebra', secondary: 'lion' }).msg).toMatch(
      /All secondary/,
    );
    const r = check('kw-in-content', d, { keyword: 'zebra', secondary: 'lion, tiger, bear' });
    expect(r.status).toBe('good');
    expect(r.msg).toMatch(/“tiger”, “bear”/);
    expect(check('kw-in-content', d, { keyword: 'zebra', secondary: ['tiger'] }).msg).toMatch(
      /keyword not used: “tiger”/,
    );
  });
});

describe('content-length', () => {
  const n = (count, inputs) => status('content-length', doc(p(prose(count))), inputs);
  it('blog post: 1,000 good, 600–999 warn, under 600 bad', () => {
    expect(n(1000)).toBe('good');
    expect(n(999)).toBe('warn');
    expect(n(600)).toBe('warn');
    expect(n(599)).toBe('bad');
  });
  it('product page: 200 good, 100–199 warn, under 100 bad', () => {
    const product = { contentType: 'product' };
    expect(n(200, product)).toBe('good');
    expect(n(100, product)).toBe('warn');
    expect(n(99, product)).toBe('bad');
  });
  it('pillar mode raises the target', () => {
    expect(n(1999, { pillar: true })).toBe('warn');
    expect(n(1199, { pillar: true })).toBe('bad');
    expect(n(2000, { contentType: 'pillar' })).toBe('good');
  });
  it('a benchmark replaces the preset: ≥90% good, 60–89% warn, <60% bad', () => {
    expect(n(900, { benchmark: 1000 })).toBe('good');
    expect(n(899, { benchmark: 1000 })).toBe('warn');
    expect(n(600, { benchmark: '1000' })).toBe('warn');
    expect(n(599, { benchmark: 1000 })).toBe('bad');
    expect(n(1000, { benchmark: 'abc' })).toBe('good');
  });
  it('says Google has no fixed word count', () => {
    expect(check('content-length', doc(p(prose(10)))).tip).toMatch(
      /Google has no preferred word count/,
    );
  });
});

describe('h1', () => {
  it('none, one, two, and the page H1 fallback', () => {
    expect(status('h1', doc(p('x')))).toBe('bad');
    expect(status('h1', doc(h(1, 'A')))).toBe('good');
    const two = check('h1', doc(h(1, 'A'), h(1, 'B')));
    expect(two.status).toBe('warn');
    expect(two.items).toHaveLength(2);
    expect(status('h1', doc(p('x')), { pageH1: ['Outside'] })).toBe('good');
  });
});
