// Sentence splitter (SPEC 6.4): split after . ! ? ؟ ۔ followed by whitespace,
// but not after common abbreviations, initials or inside decimals.
const ABBREVIATIONS = new Set([
  'e.g',
  'i.e',
  'mr',
  'mrs',
  'ms',
  'dr',
  'prof',
  'sr',
  'jr',
  'st',
  'vs',
  'etc',
  'inc',
  'ltd',
  'co',
  'corp',
  'no',
  'fig',
  'approx',
  'est',
  'dept',
  'u.s',
  'u.k',
  'a.m',
  'p.m',
  'jan',
  'feb',
  'mar',
  'apr',
  'jun',
  'jul',
  'aug',
  'sep',
  'sept',
  'oct',
  'nov',
  'dec',
  'mt',
  'vol',
  'p',
  'pp',
]);

const END_RE = /[.!?؟۔]+["'”’)\]]*(?=\s|$)/gu;

function isAbbreviation(text, dotIndex) {
  // Word right before the terminator, e.g. "e.g" in "e.g." or "Dr" in "Dr."
  const before = text.slice(0, dotIndex);
  const m = before.match(/([\p{L}.]+)$/u);
  if (!m) return false;
  const word = m[1].toLowerCase().replace(/\.$/, '');
  if (ABBREVIATIONS.has(word)) return true;
  // A single capital letter: an initial such as "J. K. Rowling".
  return /^\p{Lu}$/u.test(m[1]);
}

/**
 * Split one prose block into sentences.
 * @param {string} text
 * @returns {{text: string, start: number, end: number}[]}
 */
export function splitSentences(text) {
  const sentences = [];
  if (!text || !text.trim()) return sentences;
  let start = 0;
  for (const m of text.matchAll(END_RE)) {
    if (m[0].startsWith('.') && m[0].length === 1 && isAbbreviation(text, m.index)) continue;
    const end = m.index + m[0].length;
    push(text, start, end, sentences);
    start = end;
  }
  push(text, start, text.length, sentences);
  return sentences;
}

function push(text, start, end, out) {
  const raw = text.slice(start, end);
  const lead = raw.length - raw.trimStart().length;
  const trimmed = raw.trim();
  if (/[\p{L}\p{N}]/u.test(trimmed)) {
    out.push({ text: trimmed, start: start + lead, end: start + lead + trimmed.length });
  }
}
