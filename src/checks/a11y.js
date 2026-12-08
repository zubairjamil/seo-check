import { good, warn, listUpTo, where } from './helpers.js';

const GROUP = 'Accessibility';

export const a11yChecks = [
  {
    id: 'heading-order',
    label: 'No skipped heading levels',
    tier: 'tip',
    evidence: 'best-practice',
    source: 'starter',
    appliesTo: (a) => a.content.headings.length > 1,
    skipMsg: 'Fewer than two headings.',
    run: ({ content }) => {
      const skips = [];
      content.headings.forEach((h, i) => {
        const prev = content.headings[i - 1];
        if (prev && h.level > prev.level + 1)
          skips.push({ h, label: `H${prev.level}→H${h.level}` });
      });
      return skips.length
        ? warn(
            `Heading levels are skipped: ${listUpTo(skips.map((s) => s.label))}.`,
            'Go down one level at a time (H2, then H3). This helps screen-reader users; Google says the order doesn’t matter for Search.',
            { items: skips.map((s) => where(s.h, s.label)) },
          )
        : good('Heading levels go down one step at a time.');
    },
  },
  {
    id: 'empty-headings',
    label: 'No empty headings',
    tier: 'tip',
    evidence: 'best-practice',
    source: 'starter',
    appliesTo: (a) => a.content.headings.length > 0,
    skipMsg: 'No headings.',
    run: ({ content }) => {
      const empty = content.headings.filter((h) => !h.text);
      return empty.length
        ? warn(
            `${empty.length} heading${empty.length === 1 ? ' is' : 's are'} empty.`,
            'Delete empty headings or give them text.',
            { items: empty.map((h) => where(h, 'Empty heading')) },
          )
        : good('No empty headings.');
    },
  },
  {
    id: 'table-headers',
    label: 'Tables have header cells',
    tier: 'tip',
    evidence: 'best-practice',
    source: 'starter',
    appliesTo: (a) => a.content.tables.length > 0,
    skipMsg: 'No tables.',
    run: ({ content }) => {
      const missing = content.tables.filter((t) => !t.hasHeader);
      return missing.length
        ? warn(
            `${missing.length} table${missing.length === 1 ? ' has' : 's have'} no header row.`,
            'Mark the first row as a header so screen readers can announce columns.',
            { items: missing.map((t) => where(t, 'No header row')) },
          )
        : good('All tables have header cells.');
    },
  },
].map((c) => ({ ...c, group: GROUP, score: 'a11y' }));
