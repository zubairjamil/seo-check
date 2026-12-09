// Prints a Markdown report of the sample article: `node scripts/sample-report.mjs`.
import { analyze } from '../src/analyze.js';
import { SAMPLE_DOC, SAMPLE_INPUTS } from '../src/sample.js';
import { nodeSpeller } from '../tests/helpers/speller.js';

// Same engines as the browser (spell checker on; grammar is opt-in, so off).
const a = analyze(
  SAMPLE_DOC,
  { ...SAMPLE_INPUTS, now: '2026-12-08T00:00:00Z' },
  { speller: nodeSpeller() },
);
const icon = { good: '✅', warn: '⚠️', bad: '❌', skip: '➖' };
const badge = { google: 'Google', 'best-practice': 'Best practice', 'ctr-heuristic': 'CTR tip' };
const out = [];
const s = a.scores;
out.push('# Sample report: “How to Choose Running Shoes”', '');
out.push(
  `Focus keyword: **${SAMPLE_INPUTS.keyword}** · Language: ${a.language.name} · Content type: ${a.preset.label}`,
  '',
);
out.push(`| Score | Value |`, `|---|---|`);
out.push(
  `| SEO | **${s.seo.value}/100** (${s.seo.band})${s.seo.capped ? ' — capped by a Critical failure' : ''} |`,
);
out.push(`| Readability | **${s.readability.value}/100** (${s.readability.band}) |`);
out.push(`| Accessibility tips | ${s.a11y.issues} |`, '');
const st = a.stats;
out.push(
  `**Stats:** ${st.words} words · ${st.readingMinutes} min read · ${st.sentences} sentences · ${st.paragraphs} paragraphs · ${st.headings} headings · ${st.internalLinks} internal / ${st.externalLinks} external links · ${st.media} media · keyword used ${st.keywordUses}× (${st.keywordDensity}%)`,
  '',
);
out.push('## Fix these first', '');
a.fixFirst.forEach((f, i) =>
  out.push(
    `${i + 1}. **${f.label}** (+${f.gain} ${f.score === 'seo' ? 'SEO' : 'Readability'} points): ${f.msg}${f.tip ? ` *${f.tip}*` : ''}`,
  ),
);
out.push('');
for (const g of a.groups) {
  out.push(
    `## ${g.name} — ${g.summary}`,
    '',
    '| | Check | Tier | Evidence | Result |',
    '|---|---|---|---|---|',
  );
  for (const c of a.checks.filter((x) => x.group === g.name)) {
    const msg = (c.msg + (c.tip && c.status !== 'good' ? ` *Fix: ${c.tip}*` : '')).replace(
      /\|/g,
      '\\|',
    );
    out.push(`| ${icon[c.status]} | ${c.label} | ${c.tier} | ${badge[c.evidence]} | ${msg} |`);
  }
  out.push('');
}
console.log(out.join('\n'));
