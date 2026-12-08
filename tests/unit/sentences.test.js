import { describe, it, expect } from 'vitest';
import { splitSentences } from '../../src/text/sentences.js';

const texts = (s) => splitSentences(s).map((x) => x.text);

describe('sentences', () => {
  it('splits on . ! ?', () => {
    expect(texts('One. Two! Three? Four')).toEqual(['One.', 'Two!', 'Three?', 'Four']);
  });
  it('does not split after abbreviations', () => {
    expect(texts('Use tools, e.g. Rank Math. Then stop.')).toHaveLength(2);
    expect(texts('Ask Dr. Smith vs. Mr. Jones today. Done.')).toHaveLength(2);
    expect(texts('Apples, pears, etc. are fruit.')).toHaveLength(1);
  });
  it('does not split decimals', () => {
    expect(texts('It costs 3.5 dollars. Cheap.')).toEqual(['It costs 3.5 dollars.', 'Cheap.']);
  });
  it('does not split initials', () => {
    expect(texts('J. K. Rowling wrote it. Yes.')).toHaveLength(2);
  });
  it('splits Urdu on ۔ and ؟', () => {
    expect(texts('یہ پہلا جملہ ہے۔ کیا یہ دوسرا ہے؟ ہاں')).toHaveLength(3);
  });
  it('keeps closing quotes with the sentence', () => {
    expect(texts('He said "go." Then left.')).toEqual(['He said "go."', 'Then left.']);
  });
  it('ignores empty input and punctuation-only fragments', () => {
    expect(texts('')).toEqual([]);
    expect(texts('   ')).toEqual([]);
    expect(texts('Hello. ...')).toEqual(['Hello.']);
  });
  it('reports offsets', () => {
    expect(splitSentences('A b. C d.')[1]).toMatchObject({ start: 5, end: 9 });
  });
});
