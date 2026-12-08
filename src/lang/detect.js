import { STOPWORDS } from './en/stopwords.js';

export const LANGUAGE_NAMES = {
  en: 'English',
  ur: 'Urdu',
  ar: 'Arabic',
  fa: 'Persian',
  hi: 'Hindi',
  und: 'Other',
};

/** Languages written right to left whose sentences may end in ۔ or ؟. */
export const ARABIC_SCRIPT = new Set(['ur', 'ar', 'fa']);

const URDU_ONLY = /[ٹڈڑںےھۓ]/u;
const PERSIAN_ONLY = /[پچژگ]/u;

/** Count letters per script. */
export function scriptCounts(text) {
  const counts = { latin: 0, arabic: 0, devanagari: 0, other: 0 };
  for (const ch of text) {
    if (!/\p{L}/u.test(ch)) continue;
    if (/\p{Script=Latin}/u.test(ch)) counts.latin++;
    else if (/\p{Script=Arabic}/u.test(ch)) counts.arabic++;
    else if (/\p{Script=Devanagari}/u.test(ch)) counts.devanagari++;
    else counts.other++;
  }
  return counts;
}

function fromArabicScript(text) {
  if (URDU_ONLY.test(text)) return 'ur';
  if (PERSIAN_ONLY.test(text)) return 'fa';
  return 'ar';
}

function normaliseCode(code) {
  const base = String(code || '')
    .trim()
    .toLowerCase()
    .split(/[-_]/)[0];
  return base || null;
}

/**
 * Detect the content language.
 * Order (SPEC 6.3): override → <html lang> → script detection → English stopword ratio.
 * @param {string} text  content text
 * @param {{override?: string, htmlLang?: string}} [opts]
 * @returns {{code: string, name: string, source: string, isEnglish: boolean}}
 */
export function detectLanguage(text, opts = {}) {
  const result = (code, source) => ({
    code,
    name: LANGUAGE_NAMES[code] || code,
    source,
    isEnglish: code === 'en',
  });

  const override = normaliseCode(opts.override);
  if (override && override !== 'auto') return result(override, 'override');

  const htmlLang = normaliseCode(opts.htmlLang);
  if (htmlLang) return result(htmlLang, 'html-lang');

  const counts = scriptCounts(text);
  const total = counts.latin + counts.arabic + counts.devanagari + counts.other;
  if (total === 0) return result('en', 'default');

  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  if (top === 'arabic') return result(fromArabicScript(text), 'script');
  if (top === 'devanagari') return result('hi', 'script');
  if (top === 'other') return result('und', 'script');

  const words = text.toLowerCase().match(/\p{L}[\p{L}'’]*/gu) || [];
  if (words.length === 0) return result('en', 'default');
  const stop = words.filter((w) => STOPWORDS.has(w.replace(/’/g, "'"))).length;
  return result(stop / words.length >= 0.08 ? 'en' : 'und', 'stopwords');
}
