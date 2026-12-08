import { describe, it, expect } from 'vitest';
import { analyze } from '../../src/analyze.js';
import { doc, p, h } from '../helpers/doc.js';

const ENGLISH_ONLY = [
  'flesch',
  'passive-voice',
  'transition-words',
  'power-word',
  'title-sentiment',
];
const fixtures = {
  Urdu: doc(
    h(1, 'دوڑنے کے جوتے'),
    p('یہ ایک بہت اچھا مضمون ہے۔ اس میں جوتوں کے بارے میں معلومات ہیں۔ کیا آپ تیار ہیں؟'),
  ),
  Hindi: doc(h(1, 'दौड़ने के जूते'), p('यह एक बहुत अच्छा लेख है। इसमें जूतों के बारे में जानकारी है।')),
  Mixed: doc(
    h(1, 'SEO گائیڈ'),
    p('یہ SEO کے بارے میں ایک مضمون ہے۔ Google اور Bing دونوں اہم ہیں۔ یہ بہت مفید ہے۔'),
  ),
};

describe('non-English content', () => {
  for (const [name, d] of Object.entries(fixtures)) {
    it(`${name}: English-only checks are skipped and never bad`, () => {
      const a = analyze(d, { keyword: 'جوتے', title: 'دوڑنے کے جوتے' });
      for (const id of ENGLISH_ONLY) {
        const r = a.checks.find((c) => c.id === id);
        expect(r.status, `${name} ${id}`).toBe('skip');
      }
      expect(a.language.isEnglish).toBe(false);
    });
  }
  it('Urdu keyword matching works in content', () => {
    const a = analyze(fixtures.Urdu, { keyword: 'جوتوں' });
    expect(a.stats.keywordUses).toBe(1);
  });
});
