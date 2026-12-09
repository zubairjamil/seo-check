import NSpell from 'nspell';

/**
 * Spell checker over several Hunspell dictionaries (US + UK). A word is correct
 * if ANY dictionary accepts it. Pure: the dictionary text is passed in, so the
 * worker (bundled ?raw imports) and Node scripts (fs) can both build one.
 * @param {{dictionaries: {aff: string, dic: string}[], words?: string[]}} opts
 */
export function createSpeller({ dictionaries, words = [] }) {
  const spellers = dictionaries.map((d) => new NSpell(d.aff, d.dic));
  for (const w of words) for (const s of spellers) s.add(w);
  const memo = new Map();
  let userWords = new Set();

  const check = (word) => {
    if (spellers.some((s) => s.correct(word))) return true;
    // Hyphenated compounds ("well-known", "SEO-friendly"): fine if every part is.
    if (word.includes('-')) {
      const parts = word.split('-').filter(Boolean);
      return parts.length > 1 && parts.every((p) => p.length < 2 || check(p));
    }
    return false;
  };

  return {
    /** Is the word spelled correctly? Memoised. */
    correct(word) {
      if (userWords.has(word.toLowerCase())) return true;
      let ok = memo.get(word);
      if (ok === undefined) {
        ok = check(word);
        memo.set(word, ok);
      }
      return ok;
    },
    /** 'us' or 'gb' when only one of the first two dictionaries accepts the word. */
    dialect(word) {
      if (spellers.length < 2) return null;
      const key = `\u0000${word}`;
      let d = memo.get(key);
      if (d === undefined) {
        const [a, b] = [spellers[0].correct(word), spellers[1].correct(word)];
        d = a && !b ? 'us' : b && !a ? 'gb' : null;
        memo.set(key, d);
      }
      return d;
    },
    /** Up to `max` suggestions, US first then UK, without duplicates. */
    suggest(word, max = 3) {
      const out = [];
      for (const s of spellers) {
        for (const x of s.suggest(word)) {
          if (!out.includes(x)) out.push(x);
          if (out.length >= max) return out;
        }
      }
      return out;
    },
    /** The user's own word list ("Add to my words"), case-insensitive. */
    setUserWords(list) {
      userWords = new Set((list || []).map((w) => String(w).toLowerCase()));
    },
  };
}

/** Custom word list: one word per line, # starts a comment. */
export function parseWordList(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/#.*/, '').trim())
    .filter(Boolean);
}
