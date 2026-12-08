import { describe, it, expect } from 'vitest';
import { tokenize, countWords, readingTime } from '../../src/text/words.js';

describe('words', () => {
  it('counts simple English words', () => {
    expect(countWords('The quick brown fox.')).toBe(4);
  });
  it('keeps apostrophes and hyphens inside words', () => {
    expect(tokenize("don't re-use it").map((t) => t.word)).toEqual(["don't", 're-use', 'it']);
  });
  it('strips trailing apostrophes and hyphens', () => {
    expect(tokenize("the runners' shoes -").map((t) => t.word)).toEqual([
      'the',
      'runners',
      'shoes',
    ]);
  });
  it('treats numbers as words', () => {
    expect(countWords('Top 10 tips for 2026')).toBe(5);
  });
  it('counts Urdu and Hindi words, including combining marks', () => {
    expect(countWords('یہ ایک اچھا مضمون ہے')).toBe(5);
    expect(countWords('यह एक अच्छा लेख है')).toBe(5);
  });
  it('normalises curly apostrophes in lower form', () => {
    expect(tokenize('Don’t')[0].lower).toBe("don't");
  });
  it('returns offsets', () => {
    expect(tokenize('  hi there')[1]).toMatchObject({ start: 5, end: 10 });
  });
  it('handles empty input', () => {
    expect(countWords('')).toBe(0);
    expect(countWords(undefined)).toBe(0);
  });
  it('reading time at 200 wpm', () => {
    expect(readingTime(0)).toBe(0);
    expect(readingTime(50)).toBe(1);
    expect(readingTime(1000)).toBe(5);
  });
});
