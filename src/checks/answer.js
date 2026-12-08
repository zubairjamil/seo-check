import { good, warn } from './helpers.js';

const GROUP = 'Answer readiness';
const QUESTION_START = /^(how|what|why|when|where|which|who|can|is|are|do|does|should|will)\b/i;

export const answerChecks = [
  {
    id: 'direct-answer',
    label: 'A short, direct answer near the top',
    tier: 'tip',
    evidence: 'ctr-heuristic',
    source: 'rankmath',
    needsKeyword: true,
    run: ({ text, keyword }) => {
      let before = 0;
      for (const { block, tokens } of text.proseBlocks) {
        if (before >= 200) break;
        const n = tokens.length;
        if (
          block.kind === 'paragraph' &&
          n >= 40 &&
          n <= 60 &&
          keyword.forms(block.proseText).count > 0
        ) {
          return good(
            'A 40–60 word paragraph with the focus keyword appears in the first 200 words.',
          );
        }
        before += n;
      }
      return warn(
        'No 40–60 word paragraph with the focus keyword in the first 200 words.',
        'Answer the main question in one short paragraph near the top. Search features often quote answers like this.',
      );
    },
  },
  {
    id: 'question-headings',
    label: 'Question-style subheadings',
    tier: 'tip',
    evidence: 'ctr-heuristic',
    source: 'rankmath',
    run: ({ content }) => {
      const subs = content.headings.filter((h) => (h.level === 2 || h.level === 3) && h.text);
      const q = subs.filter((h) => h.text.endsWith('?') || QUESTION_START.test(h.text));
      return q.length
        ? good(
            `${q.length} H2/H3 subheading${q.length === 1 ? ' is' : 's are'} phrased as a question.`,
          )
        : warn(
            'No H2/H3 subheading is phrased as a question.',
            'Phrase a subheading the way people search, e.g. “How do I choose running shoes?”, and answer it right below.',
          );
    },
  },
].map((c) => ({ ...c, group: GROUP, score: 'seo' }));
