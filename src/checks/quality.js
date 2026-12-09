import { good, warn, bad } from './helpers.js';
import { MIN_WORDS } from '../quality/quality.js';

// Writing quality: spelling, natural sentences and grammar (all count towards
// the Readability score). Metrics come from computeQuality() in the context.
const GROUP = 'Writing quality';
const pct = (r) => `${Math.round(r * 1000) / 10}%`;
const applies = (a) => Boolean(a.quality?.active);
const skipMsg = (a) => {
  if (!a.language.isEnglish) return 'English only.';
  if (a.text.wordCount < MIN_WORDS) return `Needs at least ${MIN_WORDS} words.`;
  return 'Loading dictionary…';
};

export const qualityChecks = [
  {
    id: 'spelling',
    label: 'Spelling',
    group: GROUP,
    score: 'readability',
    tier: 'important',
    evidence: 'best-practice',
    source: 'helpful',
    appliesTo: (a) => Boolean(a.quality?.spelling),
    skipMsg: (a) =>
      a.language.isEnglish && a.quality?.spellOff ? 'Spelling check is off.' : skipMsg(a),
    run: ({ quality }) => {
      const s = quality.spelling;
      const details = { kind: 'spelling', unknown: s.unknown.slice(0, 50) };
      const items = s.unknown.flatMap((u) => u.items).slice(0, 60);
      if (quality.short) {
        if (!s.unknownTokens) return good('No typos found so far.', { value: 0, details });
        const list = s.unknown
          .slice(0, 3)
          .map((u) => u.word)
          .join(', ');
        const n = s.unknown.length;
        return warn(
          `${n} word${n === 1 ? ' isn’t' : 's aren’t'} recognised: ${list}${n > 3 ? '…' : '.'}`,
          'Correct the typos, or add real words to your word list.',
          { value: s.unknownRate * 100, details, items },
        );
      }
      if (!s.unknownTokens)
        return good(`All ${s.checked.toLocaleString('en-US')} checked words are recognised.`, {
          value: 0,
          details,
        });
      const words = s.unknown
        .slice(0, 3)
        .map((u) => u.word)
        .join(', ');
      const msg = `${s.unknownTokens} of ${s.checked.toLocaleString('en-US')} words (${pct(s.unknownRate)}) aren’t recognised: ${words}${s.unknown.length > 3 ? '…' : '.'}`;
      const tip = 'Correct the typos or remove text that isn’t real words.';
      const extra = { value: s.unknownRate * 100, details, items };
      if (s.unknownRate <= 0.01) return good(msg, extra);
      if (s.unknownRate <= 0.03) return warn(msg, tip, extra);
      return bad(msg, tip, extra);
    },
  },
  {
    id: 'natural-sentences',
    label: 'Natural sentences',
    group: GROUP,
    score: 'readability',
    tier: 'important',
    evidence: 'best-practice',
    source: 'spam',
    appliesTo: applies,
    skipMsg,
    run: ({ quality }) => {
      const n = quality.natural;
      const ratio = n.wholeRatio ?? 1;
      const items = n.flagged.map((f) => f.item);
      const tip = 'Rewrite it as full sentences.';
      const extra = { value: Math.round(ratio * 100), items };
      if (n.flagged.length >= 2)
        return bad(
          `${n.flagged.length} paragraphs don’t read like natural sentences (“${n.flagged[0].preview}…”).`,
          'Rewrite them as full sentences.',
          extra,
        );
      if (ratio < 0.25)
        return bad(
          `The text has very few linking words (${Math.round(ratio * 100)}%), so it doesn’t read like natural sentences.`,
          'Write full sentences rather than lists of words or keywords.',
          extra,
        );
      if (n.flagged.length === 1)
        return warn(
          `One paragraph doesn’t read like natural sentences (“${n.flagged[0].preview}…”).`,
          tip,
          extra,
        );
      return good('Your paragraphs read like natural sentences.', extra);
    },
  },
  {
    id: 'grammar',
    label: 'Grammar',
    group: GROUP,
    score: 'readability',
    tier: 'recommended',
    evidence: 'best-practice',
    source: 'helpful',
    appliesTo: applies,
    skipMsg,
    run: ({ quality }) => {
      const g = quality.grammar;
      if (g.state === 'off')
        return {
          status: 'skip',
          msg: 'Grammar check is off. Turning it on is a one-time 8 MB download; it then runs in your browser.',
          action: 'enable-grammar',
        };
      if (g.state === 'loading') return { status: 'skip', msg: 'Checking grammar…' };
      if (g.state !== 'ready')
        return {
          status: 'skip',
          msg: 'Grammar check couldn’t load (blocked or offline). Spelling and the other checks still work.',
          action: 'enable-grammar',
        };
      const n = g.issues.length;
      const details = { kind: 'grammar', issues: g.issues.slice(0, 30) };
      const items = g.issues
        .map((i) => i.item)
        .filter(Boolean)
        .slice(0, 60);
      const rate = Math.round(g.per100 * 10) / 10;
      const msg = `${n} grammar issue${n === 1 ? '' : 's'} (${rate} per 100 words).`;
      const tip = 'Review the highlighted issues.';
      const extra = { value: g.per100, details, items };
      if (g.per100 < 1) return good(n ? msg : 'No grammar issues found.', extra);
      if (g.per100 <= 3) return warn(msg, tip, extra);
      return bad(msg, tip, extra);
    },
  },
];
