import { describe, it, expect } from 'vitest';
import {
  doc,
  p,
  h,
  img,
  link,
  ul,
  table,
  toc,
  video,
  prose,
  check,
  status,
} from '../helpers/doc.js';

const en = { language: 'en' };
const sentences = (list) => doc(p(list.join(' ')));

describe('toc', () => {
  it('skips short, non-pillar content', () =>
    expect(status('toc', doc(p(prose(500))))).toBe('skip'));
  it('warns over 1,500 words, bad in pillar mode (and Important there)', () => {
    expect(check('toc', doc(p(prose(1501))))).toMatchObject({
      status: 'warn',
      tier: 'recommended',
    });
    expect(check('toc', doc(p(prose(100))), { pillar: true })).toMatchObject({
      status: 'bad',
      tier: 'important',
      weight: 3,
    });
  });
  it('finds a TOC block or 3+ anchor links to heading ids', () => {
    expect(status('toc', doc(toc('A', 'B'), p(prose(1600))))).toBe('good');
    const anchors = doc(
      p(link('A', '#a'), ' ', link('B', '#b'), ' ', link('C', '#c')),
      h(2, 'A', 'a'),
      h(2, 'B', 'b'),
      h(2, 'C', 'c'),
      p(prose(1600)),
    );
    expect(status('toc', anchors)).toBe('good');
    const two = doc(
      p(link('A', '#a'), ' ', link('B', '#b'), ' ', link('Z', '#zz')),
      h(2, 'A', 'a'),
      h(2, 'B', 'b'),
      p(prose(1600)),
    );
    expect(status('toc', two)).toBe('warn');
  });
});

describe('short-paragraphs', () => {
  it('120 ok; 1–2 over warn; 3+ bad (blog)', () => {
    expect(status('short-paragraphs', doc(p(prose(120))))).toBe('good');
    const one = check('short-paragraphs', doc(p(prose(121)), p('ok')));
    expect(one.status).toBe('warn');
    expect(one.msg).toMatch(/121 words/);
    expect(one.items).toHaveLength(1);
    expect(status('short-paragraphs', doc(p(prose(121)), p(prose(130)), p(prose(140))))).toBe(
      'bad',
    );
  });
  it('product pages use 80 words', () => {
    expect(status('short-paragraphs', doc(p(prose(81))), { contentType: 'product' })).toBe('warn');
  });
  it('skips with no paragraphs', () =>
    expect(status('short-paragraphs', doc(h(2, 'x')))).toBe('skip'));
});

describe('media', () => {
  it('meets the preset count; videos count', () => {
    expect(status('media', doc(p(img('a', 'a'), img('b', 'b'), img('c', 'c')), video()))).toBe(
      'good',
    );
    expect(status('media', doc(p(img('a', 'a')), p(prose(400))))).toBe('warn');
    expect(status('media', doc(p(prose(301))))).toBe('bad');
    expect(status('media', doc(p(prose(300))))).toBe('warn');
    expect(status('media', doc(p(img('a', 'a'))), { contentType: 'news' })).toBe('good');
  });
});

describe('subheading-distribution', () => {
  it('no subheadings: bad over 300 words, fine at 300', () => {
    expect(status('subheading-distribution', doc(p(prose(301))))).toBe('bad');
    expect(status('subheading-distribution', doc(p(prose(300))))).toBe('good');
  });
  it('names the first long section', () => {
    expect(status('subheading-distribution', doc(p(prose(300)), h(2, 'A'), p(prose(300))))).toBe(
      'good',
    );
    const r = check('subheading-distribution', doc(p(prose(100)), h(2, 'Long one'), p(prose(301))));
    expect(r.status).toBe('warn');
    expect(r.msg).toMatch(/“Long one” \(301 words\)/);
    expect(check('subheading-distribution', doc(p(prose(301)), h(2, 'A'))).msg).toMatch(
      /introduction/,
    );
  });
});

describe('sentence-length', () => {
  const long =
    'This sentence is deliberately written to be much longer than twenty words so that it counts as a long one here.';
  const short = 'Short one.';
  it('≤25% good, 26–35% warn, >35% bad', () => {
    expect(status('sentence-length', sentences([long, short, short, short]))).toBe('good');
    expect(status('sentence-length', sentences([long, short, short]))).toBe('warn');
    expect(status('sentence-length', sentences([long, long, short, short]))).toBe('bad');
    expect(status('sentence-length', doc(h(2, 'x')))).toBe('skip');
  });
});

describe('flesch (English only)', () => {
  it('easy, hard and very hard text', () => {
    expect(
      status(
        'flesch',
        sentences(['The cat sat on the mat.', 'It was a good day.', 'We ran to the park.']),
        en,
      ),
    ).toBe('good');
    expect(
      status(
        'flesch',
        sentences([
          'Comprehensive organizational methodologies facilitate interdepartmental communication effectively.',
        ]),
        en,
      ),
    ).toBe('bad');
    expect(
      status(
        'flesch',
        sentences([
          'The committee reviewed the proposal carefully before approving the budget for the project.',
        ]),
        en,
      ),
    ).toBe('warn');
  });
  it('is skipped, never failed, for other languages', () => {
    expect(check('flesch', doc(p('یہ ایک اچھا مضمون ہے۔ یہ مفید ہے۔')))).toMatchObject({
      status: 'skip',
      msg: 'Not available for Urdu yet.',
    });
  });
  it('skips with no sentences', () => expect(status('flesch', doc(h(2, 'x')), en)).toBe('skip'));
});

describe('passive-voice', () => {
  const active = 'We tested the shoes.';
  const passive = 'The shoes were tested.';
  const n = (pas, total) =>
    sentences([...Array(pas).fill(passive), ...Array(total - pas).fill(active)]);
  it('≤10% good, 11–15% warn, >15% bad', () => {
    expect(status('passive-voice', n(1, 10), en)).toBe('good');
    expect(status('passive-voice', n(3, 20), en)).toBe('warn');
    expect(status('passive-voice', n(2, 10), en)).toBe('bad');
  });
});

describe('transition-words', () => {
  const plain = 'We run daily.';
  const linked = 'However, we rest on Sunday.';
  const n = (k, total) => sentences([...Array(k).fill(linked), ...Array(total - k).fill(plain)]);
  it('≥30% good, 20–29% warn, <20% bad', () => {
    expect(status('transition-words', n(3, 10), en)).toBe('good');
    expect(status('transition-words', n(2, 10), en)).toBe('warn');
    expect(status('transition-words', n(1, 10), en)).toBe('bad');
  });
  it('recognises multi-word transitions', () => {
    expect(
      status(
        'transition-words',
        sentences(['We train. As a result, we improve.', 'For example, run.']),
        en,
      ),
    ).toBe('good');
  });
});

describe('sentence-starts', () => {
  it('3 in a row warn', () => {
    expect(status('sentence-starts', sentences(['The a.', 'The b.', 'The c.']))).toBe('warn');
    expect(status('sentence-starts', sentences(['The a.', 'A b.', 'The c.', 'The d.']))).toBe(
      'good',
    );
    expect(status('sentence-starts', doc(h(2, 'x')))).toBe('skip');
  });
});

describe('lists', () => {
  it('only over 500 words; list or table counts', () => {
    expect(status('lists', doc(p(prose(500))))).toBe('skip');
    expect(status('lists', doc(p(prose(501))))).toBe('warn');
    expect(status('lists', doc(p(prose(501)), ul('a', 'b')))).toBe('good');
    expect(status('lists', doc(p(prose(501)), table(['A'], ['1'])))).toBe('good');
  });
  it('a TOC list does not count', () => {
    expect(status('lists', doc(toc('a'), p(prose(501))))).toBe('warn');
  });
});
