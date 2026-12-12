import { describe, it, expect } from 'vitest';
import { analyze } from '../../src/analyze.js';

// Readability marks follow the same rules as the readability checks.
const para = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const doc = (...texts) => ({ type: 'doc', content: texts.map(para) });
const kinds = (a) => a.marks.map((m) => `${m.kind}:${m.text ?? m.label}`);

describe('readability marks', () => {
  it('marks each long sentence (over 20 words) and each passive sentence, at the sentence', () => {
    const long =
      'This sentence is far too long because it keeps on going with many extra words that a reader does not need here.';
    const a = analyze(doc(`We like short ones. ${long} The cake was eaten by the dog.`), {
      language: 'en',
    });
    expect(kinds(a)).toContain(`long:${long}`);
    expect(kinds(a)).toContain('passive:The cake was eaten by the dog.');
    expect(kinds(a).some((k) => k.includes('We like short ones'))).toBe(false);
    const mark = a.marks.find((m) => m.kind === 'long');
    expect(mark.to - mark.from).toBe(long.length);
    expect(mark.check).toBe('sentence-length');
  });

  it('marks three sentences in a row with the same first word', () => {
    const a = analyze(doc('We run. We jump. We swim. They rest.'), { language: 'en' });
    expect(a.marks.filter((m) => m.kind === 'repeated-start').map((m) => m.text)).toEqual([
      'We',
      'We',
      'We',
    ]);
  });

  it('uses the content type’s paragraph limit, like the Short paragraphs check', () => {
    const p = Array.from({ length: 130 }, () => 'word').join(' ') + '.';
    const a = analyze(doc(p), { language: 'en' });
    const m = a.marks.find((x) => x.kind === 'long-paragraph');
    expect(m.node).toBe(true);
    expect(a.checks.find((c) => c.id === 'short-paragraphs').items).toHaveLength(1);
  });

  it('none for non-English text', () => {
    const a = analyze(doc('یہ ایک بہت اچھا مضمون ہے۔ '.repeat(20)), { language: 'auto' });
    expect(a.marks).toEqual([]);
  });
});
