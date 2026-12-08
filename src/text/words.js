// Word model (SPEC 6.4): a word starts with a letter or digit and may contain
// letters, digits, combining marks, apostrophes and hyphens.
const WORD_RE = /[\p{L}\p{N}][\p{L}\p{M}\p{N}'’-]*/gu;

/**
 * Split text into word tokens with their character offsets.
 * @param {string} text
 * @returns {{word: string, lower: string, start: number, end: number}[]}
 */
export function tokenize(text) {
  const tokens = [];
  if (!text) return tokens;
  for (const m of text.matchAll(WORD_RE)) {
    const word = m[0].replace(/['’-]+$/u, '');
    tokens.push({
      word,
      lower: word.toLocaleLowerCase().replace(/’/g, "'"),
      start: m.index,
      end: m.index + word.length,
    });
  }
  return tokens;
}

/** Number of words in a string. */
export function countWords(text) {
  return tokenize(text).length;
}

/** Reading time in minutes at 200 words per minute (minimum 1 when there are words). */
export function readingTime(words) {
  return words === 0 ? 0 : Math.max(1, Math.round(words / 200));
}
