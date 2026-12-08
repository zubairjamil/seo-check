import { describe, it, expect } from 'vitest';
import { createMatcher, normalizeKeyword, parseKeywordList } from '../../src/text/keyword.js';

describe('keyword: exact level', () => {
  const m = createMatcher('Running Shoes');
  it('is case-insensitive with flexible whitespace', () => {
    expect(m.exactCount('Best running   shoes for RUNNING SHOES fans')).toBe(2);
  });
  it('respects Unicode word boundaries', () => {
    expect(createMatcher('cat').exactCount('category cats cat.')).toBe(1);
  });
  it('does not match word forms', () => {
    expect(m.exactCount('running shoe')).toBe(0);
  });
  it('matches Urdu exactly', () => {
    expect(
      createMatcher('اچھا مضمون', { isEnglish: false }).exactCount('یہ ایک اچھا مضمون ہے'),
    ).toBe(1);
  });
  it('treats curly and straight apostrophes the same', () => {
    expect(createMatcher("beginner's guide").exactCount('A beginner’s guide')).toBe(1);
  });
  it('returns 0 for an empty keyword or text', () => {
    expect(createMatcher('').exactCount('anything')).toBe(0);
    expect(m.exactCount('')).toBe(0);
  });
});

describe('keyword: forms level', () => {
  it('"running shoes" matches "running shoe" (plural/singular)', () => {
    expect(createMatcher('running shoes').forms('Pick a running shoe today').count).toBe(1);
  });
  it('"running shoes" does not match "shoes for running" (word order)', () => {
    expect(createMatcher('running shoes').forms('shoes for running').count).toBe(0);
  });
  it('"best running shoe" matches "best running shoes"', () => {
    expect(createMatcher('best running shoe').forms('the best running shoes').count).toBe(1);
  });
  it('allows one stopword between keyword words', () => {
    expect(createMatcher('shoes running').forms('shoes for running').count).toBe(1);
    expect(createMatcher('shoes running').forms('shoes for the running').count).toBe(0);
  });
  it('does not allow a non-stopword in between', () => {
    expect(createMatcher('running shoes').forms('running fast shoes').count).toBe(0);
  });
  it('"cat" never matches "category"', () => {
    expect(createMatcher('cat').forms('a category of things').count).toBe(0);
    expect(createMatcher('cat').forms('two cats').count).toBe(1);
  });
  it('counts non-overlapping matches with offsets', () => {
    const r = createMatcher('seo').forms('SEO tips. More SEO.');
    expect(r.count).toBe(2);
    expect(r.matches[0]).toEqual({ start: 0, end: 3 });
  });
  it('non-English falls back to exact plus 2 trailing letters', () => {
    const m = createMatcher('libro', { isEnglish: false });
    expect(m.forms('los libros').count).toBe(1);
    expect(m.forms('librería').count).toBe(0);
    expect(createMatcher('el', { isEnglish: false }).forms('ella').count).toBe(0);
  });
  it('handles possessives', () => {
    expect(createMatcher('google ranking').forms("Google's ranking").count).toBe(1);
  });
  it('returns 0 for empty input', () => {
    expect(createMatcher('x').forms('').count).toBe(0);
    expect(createMatcher('').forms('x').count).toBe(0);
  });
});

describe('keyword: sentence level', () => {
  const m = createMatcher('best running shoes');
  it('matches all significant words in any order', () => {
    expect(m.inSentence('For running, these shoes are the best.')).toBe(true);
  });
  it('fails when a word is missing', () => {
    expect(m.inSentence('These shoes are the best.')).toBe(false);
  });
  it('ignores stopwords in the keyword', () => {
    expect(createMatcher('how to bake bread').inSentence('Bread is easy to bake.')).toBe(true);
  });
  it('works for non-English with tolerance', () => {
    expect(createMatcher('libro bueno', { isEnglish: false }).inSentence('buenos libros')).toBe(
      true,
    );
  });
  it('is false for an empty keyword', () => {
    expect(createMatcher('').inSentence('anything')).toBe(false);
  });
});

describe('keyword lists', () => {
  it('normalises', () => {
    expect(normalizeKeyword('  Best   SEO’s  ')).toBe("best seo's");
  });
  it('parses up to 4 secondary keywords, deduplicated', () => {
    expect(parseKeywordList('a, b, A, , c, d, e')).toEqual(['a', 'b', 'c', 'd']);
    expect(parseKeywordList('')).toEqual([]);
  });
});
