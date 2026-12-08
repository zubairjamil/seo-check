import { stemmer } from 'stemmer';
import { tokenize } from './words.js';
import { isStopword } from '../lang/en/stopwords.js';

// Keyword matching at three levels (SPEC 6.5).

const BOUNDARY_BEFORE = '(?<![\\p{L}\\p{M}\\p{N}])';
const BOUNDARY_AFTER = '(?![\\p{L}\\p{M}\\p{N}])';

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Lower-case, unify apostrophes and collapse whitespace. */
export function normalizeKeyword(keyword) {
  return String(keyword || '')
    .toLocaleLowerCase()
    .replace(/’/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Split a comma-separated keyword list, dropping blanks and duplicates. */
export function parseKeywordList(value, max = 4) {
  const seen = new Set();
  const out = [];
  for (const part of String(value || '').split(',')) {
    const kw = normalizeKeyword(part);
    if (kw && !seen.has(kw)) {
      seen.add(kw);
      out.push(kw);
    }
  }
  return out.slice(0, max);
}

function stemWord(lower, isEnglish) {
  const bare = lower.replace(/'s$/u, '');
  return isEnglish ? stemmer(bare) : bare;
}

/** Non-English "forms": prefix match with up to 2 trailing letters either way. */
function tolerantEqual(a, b) {
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length >= 3 && long.startsWith(short) && long.length - short.length <= 2;
}

/**
 * Build a matcher for one keyword.
 * @param {string} keyword
 * @param {{isEnglish?: boolean}} [opts]
 */
export function createMatcher(keyword, { isEnglish = true } = {}) {
  const kw = normalizeKeyword(keyword);
  const kwTokens = tokenize(kw).map((t) => t.lower);
  const kwStems = kwTokens.map((w) => stemWord(w, isEnglish));
  const significant = kwTokens
    .map((w, i) => ({ w, stem: kwStems[i] }))
    .filter(({ w }) => !(isEnglish && isStopword(w)));

  const exactRe = kwTokens.length
    ? new RegExp(
        BOUNDARY_BEFORE + kwTokens.map(escapeRegExp).join("[\\s\\u00a0'’-]+") + BOUNDARY_AFTER,
        'giu',
      )
    : null;

  const wordEquals = (tokenLower, i) =>
    isEnglish ? stemWord(tokenLower, true) === kwStems[i] : tolerantEqual(tokenLower, kwTokens[i]);

  return {
    keyword: kw,
    words: kwTokens,
    isEmpty: kwTokens.length === 0,

    /** Exact level: case-insensitive phrase with flexible whitespace. */
    exactCount(text) {
      if (!exactRe || !text) return 0;
      return [...String(text).toLocaleLowerCase().replace(/’/g, "'").matchAll(exactRe)].length;
    },

    /**
     * Forms level: every keyword word matches a content word in the same order,
     * with at most one stopword between them (English only).
     * @returns {{count: number, matches: {start: number, end: number}[]}}
     */
    forms(text) {
      const matches = [];
      if (!kwTokens.length || !text) return { count: 0, matches };
      const tokens = tokenize(text);
      let i = 0;
      while (i < tokens.length) {
        const end = matchAt(tokens, i);
        if (end >= 0) {
          matches.push({ start: tokens[i].start, end: tokens[end].end });
          i = end + 1;
        } else i++;
      }
      return { count: matches.length, matches };
    },

    /** Sentence level: all non-stopword keyword words appear in the sentence, any order. */
    inSentence(sentence) {
      if (!significant.length) return false;
      const stems = new Set(tokenize(sentence).map((t) => stemWord(t.lower, isEnglish)));
      return significant.every(({ w, stem }) =>
        isEnglish ? stems.has(stem) : [...stems].some((s) => tolerantEqual(s, w)),
      );
    },
  };

  function matchAt(tokens, startIndex) {
    if (!wordEquals(tokens[startIndex].lower, 0)) return -1;
    let pos = startIndex;
    for (let k = 1; k < kwTokens.length; k++) {
      const next = tokens[pos + 1];
      if (next && wordEquals(next.lower, k)) {
        pos += 1;
        continue;
      }
      const after = tokens[pos + 2];
      if (isEnglish && next && isStopword(next.lower) && after && wordEquals(after.lower, k)) {
        pos += 2;
        continue;
      }
      return -1;
    }
    return pos;
  }
}
