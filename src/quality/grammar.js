import { LocalLinter, createBinaryModuleFromUrl, Dialect } from 'harper.js';

// Harper grammar engine, used only inside the analysis worker and only after the
// user asks for it. The 20 MB WASM is handed over as bytes (fetched from this
// site, or from the offline sidecar file), never inlined into the page.

/** Harper spans count characters (code points); JavaScript strings count UTF-16 units. */
function codePointToUtf16(text) {
  if (!/[\uD800-\uDBFF]/.test(text)) return (i) => i;
  const map = [];
  let u = 0;
  for (const ch of text) {
    map.push(u);
    u += ch.length;
  }
  map.push(u);
  return (i) => map[Math.min(i, map.length - 1)];
}

/**
 * @param {{onReady?: () => void}} [hooks]
 */
export function createGrammar() {
  let state = 'off'; // off | loading | ready | error | blocked
  let linter = null;
  let dialect = null;
  const cache = new Map(); // text → lints (last few texts only)

  return {
    get state() {
      return state;
    },
    /** Results for exactly this text, or undefined when not linted yet. */
    lookup(text) {
      return cache.get(text);
    },
    /** The user turned grammar on but the engine isn't here yet. */
    markLoading() {
      if (state === 'off') state = 'loading';
    },
    markBlocked() {
      state = 'blocked';
    },
    /** Start the engine from the WASM bytes. */
    async load(bytes) {
      if (state === 'ready') return;
      state = 'loading';
      try {
        const url = URL.createObjectURL(new Blob([bytes], { type: 'application/wasm' }));
        linter = new LocalLinter({ binary: createBinaryModuleFromUrl(url, 'slim') });
        await linter.setup();
        // Spelling is nspell's job: switch Harper's spell checker off so a typo
        // is never reported twice.
        const config = await linter.getLintConfig();
        config.SpellCheck = false;
        await linter.setLintConfig(config);
        state = 'ready';
      } catch (error) {
        state = 'error';
        throw error;
      }
    },
    /** Lint the text (once per distinct text) in the given dialect. */
    async lint(text, wanted = 'us') {
      if (state !== 'ready') return undefined;
      if (cache.has(text)) return cache.get(text);
      if (wanted !== dialect) {
        await linter.setDialect(wanted === 'gb' ? Dialect.British : Dialect.American);
        dialect = wanted;
      }
      const toUtf16 = codePointToUtf16(text);
      const lints = (await linter.lint(text, { language: 'plaintext' })).map((l) => {
        const s = l.span();
        const start = toUtf16(s.start);
        const end = toUtf16(s.end);
        const suggestion = l.suggestions()[0];
        return {
          start,
          end,
          problem: text.slice(start, end),
          message: l.message(),
          kind: l.lint_kind(),
          suggestion: suggestion ? suggestion.get_replacement_text() : '',
        };
      });
      cache.set(text, lints);
      if (cache.size > 4) cache.delete(cache.keys().next().value);
      return lints;
    },
  };
}
