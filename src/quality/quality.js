import { tokenize } from '../text/words.js';
import { FUNCTION_WORDS } from '../lang/en/function-words.js';

// Writing quality (spelling, natural sentences, grammar). Pure: the spell
// checker and any finished grammar results come in through `tools`.

export const MIN_WORDS = 50;
const NATURAL_MIN_WORDS = 15;
const NATURAL_FLAG_RATIO = 0.2;
const SUGGEST_LIMIT = 20;
const PROSE_KINDS = new Set(['paragraph', 'listItem', 'quote']);

// Text that is never spell-checked: URLs, bare domains, emails, @mentions,
// #hashtags and file names.
const SKIP_SPANS = [
  /\b(?:https?:\/\/|www\.)[^\s<>"]+/giu,
  /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu,
  /(?<![\p{L}\p{N}])[@#][\p{L}\p{N}_]+/gu,
  /\b[\p{L}\p{N}_-]+\.(?:jpe?g|png|gif|webp|avif|svg|ico|pdf|docx?|xlsx?|pptx?|csv|zip|rar|mp[34]|mov|webm|wav|html?|php|js|mjs|ts|css|json|xml|txt|md)\b/giu,
  /\b[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.(?:com|org|net|io|co|ai|dev|app|uk|us|eu|info|biz|me|tv|ly|gg|xyz|site|online|store|blog|tech|pk|in|de|fr|au|ca)\b(?:\/[^\s]*)?/giu,
];

/** Map a text offset inside a block to an editor (ProseMirror) position. */
export function textToPm(block, offset) {
  for (const s of block.segments || []) {
    if (offset >= s.textStart && offset <= s.textStart + s.length)
      return s.pmStart + (offset - s.textStart);
  }
  return block.from + 1;
}

const span = (block, start, end, label) => ({
  from: textToPm(block, start),
  to: textToPm(block, end),
  label,
});

function skipRanges(text) {
  const ranges = [];
  for (const re of SKIP_SPANS)
    for (const m of text.matchAll(re)) ranges.push([m.index, m.index + m[0].length]);
  return ranges;
}

/** First word of a sentence: only spaces, quotes or bullets since the block start or a . ! ? */
function startsSentence(text, start) {
  const before = text.slice(0, start);
  return (
    /^[\s"“”'‘’([*•–—-]*$/u.test(before) ||
    /[.!?…]["”'’)\]]*\s+["“'‘([]*$/u.test(before) ||
    /\n[\s"“'‘([*•–—-]*$/u.test(before)
  );
}

/** Words of the focus and secondary keywords, lower case. */
function keywordWords(inputs) {
  const set = new Set();
  for (const k of [inputs.keyword, ...(inputs.secondary || [])])
    for (const t of tokenize(String(k || ''))) set.add(t.lower);
  return set;
}

/**
 * Should this token be spell-checked? (spec: numbers, ALL-CAPS 2–6, names
 * inside a sentence, single letters and keyword words are never checked.)
 */
function isCheckable(tok, text, kwWords) {
  const w = tok.word;
  if (w.length < 2) return false;
  if (/\p{N}/u.test(w)) return false;
  if (kwWords.has(tok.lower)) return false;
  if (/^\p{Lu}{2,6}$/u.test(w)) return false;
  if (/^\p{Lu}/u.test(w) && !startsSentence(text, tok.start)) return false;
  if (!/^[\p{Script=Latin}'’-]+$/u.test(w)) return false; // other scripts: not our dictionaries
  return true;
}

function spelling(blocks, inputs, speller) {
  const kwWords = keywordWords(inputs);
  const unknown = new Map();
  let checked = 0;
  let unknownTokens = 0;
  let us = 0;
  let gb = 0;
  for (const { block, tokens } of blocks) {
    const text = block.proseText;
    const skips = skipRanges(text);
    for (const tok of tokens) {
      if (skips.some(([a, b]) => tok.start < b && tok.end > a)) continue;
      if (!isCheckable(tok, text, kwWords)) continue;
      const word = tok.word.replace(/’/g, "'");
      checked++;
      if (speller.dialect && word.length >= 4) {
        const d = speller.dialect(word);
        if (d === 'us') us++;
        else if (d === 'gb') gb++;
      }
      if (speller.correct(word)) continue;
      unknownTokens++;
      const key = word.toLowerCase();
      const entry = unknown.get(key) || { word, count: 0, items: [] };
      entry.count++;
      if (entry.items.length < 20)
        entry.items.push(span(block, tok.start, tok.end, `“${tok.word}”`));
      unknown.set(key, entry);
    }
  }
  const list = [...unknown.values()].sort((a, b) => b.count - a.count);
  list.forEach((u, i) => {
    u.suggestions = i < SUGGEST_LIMIT ? speller.suggest(u.word, 3) : [];
  });
  return {
    checked,
    unknownTokens,
    unknownRate: checked ? unknownTokens / checked : 0,
    unknown: list,
    dialect: gb > us ? 'gb' : 'us',
  };
}

function natural(blocks) {
  let fn = 0;
  let all = 0;
  const flagged = [];
  for (const { block, tokens } of blocks) {
    const n = tokens.filter((t) => FUNCTION_WORDS.has(t.lower.replace(/’/g, "'"))).length;
    fn += n;
    all += tokens.length;
    if (tokens.length >= NATURAL_MIN_WORDS) {
      const ratio = n / tokens.length;
      if (ratio < NATURAL_FLAG_RATIO) {
        const preview = tokens
          .slice(0, 3)
          .map((t) => t.word)
          .join(' ');
        flagged.push({
          ratio,
          preview,
          item: { from: block.from, to: block.to, label: `${Math.round(ratio * 100)}% glue words` },
        });
      }
    }
  }
  return { flagged, wholeRatio: all ? fn / all : null };
}

/** Text Harper lints: prose blocks joined by blank lines, with each block's start. */
export function grammarSource(blocks) {
  let text = '';
  const parts = [];
  for (const { block } of blocks) {
    if (!block.proseText.trim()) continue;
    if (text) text += '\n\n';
    parts.push({ block, start: text.length });
    text += block.proseText;
  }
  return { text, parts };
}

// Issues other checks own: typos (the spelling check) and long sentences (the
// Sentence length check). A typo is never reported twice.
function isOwnedElsewhere(l, speller) {
  if (/spell|typo|readability/i.test(l.kind || '')) return true;
  return tokenize(l.problem || '').some(
    (t) =>
      /^\p{Ll}/u.test(t.word) &&
      t.word.length > 1 &&
      !/\p{N}/u.test(t.word) &&
      !speller.correct(t.word.replace(/’/g, "'")),
  );
}

const short = (text, max = 40) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

function grammar(source, words, tools) {
  const g = tools.grammar;
  if (!g || g.state === 'off') return { state: 'off', issues: [], per100: null };
  if (g.state === 'blocked' || g.state === 'error')
    return { state: g.state, issues: [], per100: null };
  const lints = g.lookup?.(source.text);
  if (!lints) return { state: 'loading', issues: [], per100: null };
  const issues = lints
    .filter((l) => !isOwnedElsewhere(l, tools.speller))
    .map((l) => {
      const part = [...source.parts].reverse().find((p) => p.start <= l.start);
      const item = part
        ? span(
            part.block,
            l.start - part.start,
            l.end - part.start,
            l.problem ? `“${short(l.problem, 30)}”` : '',
          )
        : null;
      return {
        message: l.message,
        suggestion: short(l.suggestion || ''),
        problem: short(l.problem || ''),
        item,
      };
    });
  return {
    state: 'ready',
    issues,
    per100: words ? (issues.length / words) * 100 : 0,
  };
}

/**
 * Writing-quality metrics for an analysis context.
 * @param {object} ctx  from buildContext
 * @param {{speller?: object, grammar?: object}} tools
 */
export function computeQuality(ctx, tools = {}) {
  const blocks = ctx.text.proseBlocks.filter(
    ({ block, tokens }) => PROSE_KINDS.has(block.kind) && tokens.length,
  );
  const words = blocks.reduce((n, b) => n + b.tokens.length, 0);
  const allBlocks = ctx.text.proseBlocks.filter(
    ({ block, tokens }) => block.kind !== 'tableCell' && tokens.length,
  );
  const base = { english: ctx.language.isEnglish, words: ctx.text.wordCount };
  const off = {
    ...base,
    active: false,
    spelling: null,
    natural: null,
    grammar: null,
    source: null,
  };
  // The user can switch the spelling check off; the other checks still run.
  const spellOff = tools.spelling === false;
  if (!base.english || !ctx.text.wordCount || (!tools.speller && !spellOff)) return off;
  const spell = () => (spellOff ? null : spelling(allBlocks, ctx.inputs, tools.speller));
  // Short texts: typos are still listed, but there are no percentages, caps or
  // other writing-quality checks (too few words to judge).
  if (ctx.text.wordCount < MIN_WORDS) return { ...off, short: true, spellOff, spelling: spell() };
  const source = grammarSource(blocks);
  return {
    ...base,
    active: true,
    spellOff,
    spelling: spell(),
    natural: natural(blocks),
    grammar: grammar(source, words, tools),
    source: source.text,
  };
}

/** The readability caps that apply (lowest wins), with the reason shown to the user. */
export function qualityCaps(q) {
  if (!q?.active) return [];
  const caps = [];
  const rate = q.spelling?.unknownRate ?? 0;
  const pct = `${Math.round(rate * 1000) / 10}%`;
  if (rate > 0.15)
    caps.push({ max: 20, check: 'spelling', reason: `${pct} of words aren’t recognised` });
  else if (rate > 0.05)
    caps.push({ max: 50, check: 'spelling', reason: `${pct} of words aren’t recognised` });
  if (q.natural.wholeRatio !== null && q.natural.wholeRatio < 0.2)
    caps.push({
      max: 50,
      check: 'natural-sentences',
      reason: 'the text doesn’t read like natural sentences',
    });
  if (q.natural.flagged.length >= 3)
    caps.push({
      max: 60,
      check: 'natural-sentences',
      reason: `${q.natural.flagged.length} paragraphs don’t read like natural sentences`,
    });
  return caps.sort((a, b) => a.max - b.max);
}
