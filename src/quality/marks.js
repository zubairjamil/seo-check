// Readability marks: every place in the text with a readability problem, for
// the editor to mark (like a writing coach). Unlike the checks, which judge the
// whole article (e.g. "30% of sentences are long"), this lists each instance.
import { isPassive } from '../lang/en/passive.js';
import { tokenize } from '../text/words.js';
import { textToPm } from './quality.js';

// Same rules (and thresholds) as the readability checks; `check` links each
// mark to its check, whose reference ("Why it matters") the popover shows.
export const MARK_KINDS = {
  long: {
    label: 'Long sentence',
    tip: 'Shorten or split it: keep sentences to 20 words or fewer.',
    check: 'sentence-length',
  },
  passive: {
    label: 'Passive voice',
    tip: 'Use the active voice: say who does the action.',
    check: 'passive-voice',
  },
  'long-paragraph': {
    label: 'Long paragraph',
    tip: 'Split long paragraphs. Short ones are easier to read, especially on phones.',
    check: 'short-paragraphs',
  },
  'repeated-start': {
    label: 'Repeated start',
    tip: 'Three or more sentences in a row start with the same word. Vary how they begin.',
    check: 'sentence-starts',
  },
};
const MAX_MARKS = 400;

/**
 * @param {object} ctx from buildContext
 * @returns {{from: number, to: number, kind: string, label: string, text?: string}[]}
 */
export function readabilityMarks(ctx) {
  if (!ctx.language.isEnglish) return [];
  const marks = [];
  const add = (block, start, end, kind, detail, text) =>
    marks.push({
      from: textToPm(block, start),
      to: textToPm(block, end),
      kind,
      check: MARK_KINDS[kind].check,
      label: `${MARK_KINDS[kind].label}${detail ? ` (${detail})` : ''}`,
      text,
    });

  for (const p of ctx.text.paragraphs)
    if (p.words > ctx.preset.paragraphMax)
      marks.push({
        from: p.block.from,
        to: p.block.to,
        kind: 'long-paragraph',
        check: 'short-paragraphs',
        label: `${MARK_KINDS['long-paragraph'].label} (${p.words} words)`,
        node: true,
      });

  const sentences = ctx.text.sentences;
  sentences.forEach((s) => {
    if (s.words > 20) add(s.block, s.start, s.end, 'long', `${s.words} words`, s.text);
    if (isPassive(s.text)) add(s.block, s.start, s.end, 'passive', '', s.text);
  });

  // Three or more sentences in a row that start with the same word: mark that word.
  let run = [];
  const flush = () => {
    if (run.length >= 3)
      for (const s of run) {
        const first = tokenize(s.text)[0];
        add(s.block, s.start + first.start, s.start + first.end, 'repeated-start', '', first.word);
      }
  };
  for (const s of sentences) {
    const first = tokenize(s.text)[0]?.lower;
    if (first && run.length && tokenize(run[0].text)[0]?.lower === first) run.push(s);
    else {
      flush();
      run = first ? [s] : [];
    }
  }
  flush();
  return marks.slice(0, MAX_MARKS);
}
