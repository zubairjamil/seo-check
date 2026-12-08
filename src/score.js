import { GROUPS } from './checks/registry.js';

// Scoring (SPEC 8).
const VALUE = { good: 1, warn: 0.5, bad: 0 };
const SCORED = ['seo', 'readability'];

/** Colour band, as in Rank Math. */
export function band(value) {
  if (value === null || value === undefined) return 'none';
  if (value >= 81) return 'good';
  if (value >= 51) return 'needs-work';
  return 'poor';
}

/**
 * Weighted score for one score name. Skipped checks are left out of both sums.
 * @returns {{value: number|null, capped: boolean}}
 */
export function computeScore(results, name) {
  let num = 0;
  let den = 0;
  let criticalBad = false;
  for (const r of results) {
    if (r.score !== name || !(r.status in VALUE)) continue;
    num += r.weight * VALUE[r.status];
    den += r.weight;
    if (r.tier === 'critical' && r.status === 'bad') criticalBad = true;
  }
  if (den === 0) return { value: null, capped: false };
  let value = Math.round((100 * num) / den);
  const capped = name === 'seo' && criticalBad && value > 50;
  if (name === 'seo' && criticalBad) value = Math.min(value, 50);
  return { value, capped };
}

/** "All good" or "N errors" per group (bad + warn; Tips not counted). */
export function groupSummaries(results) {
  return GROUPS.map((name) => {
    const inGroup = results.filter((r) => r.group === name);
    const errors = inGroup.filter(
      (r) => (r.status === 'bad' || r.status === 'warn') && r.tier !== 'tip',
    ).length;
    const tips = inGroup.filter(
      (r) => (r.status === 'bad' || r.status === 'warn') && r.tier === 'tip',
    ).length;
    return {
      name,
      errors,
      tips,
      summary: errors === 0 ? 'All good' : `${errors} error${errors === 1 ? '' : 's'}`,
      count: inGroup.length,
    };
  }).filter((g) => g.count > 0);
}

/**
 * Fix these first: failed checks ranked by weight × (bad 1, warn 0.5), then group
 * order, then catalogue order. Top 5; Tips only fill up when fewer than 5 remain.
 * Each item says how many points fixing it adds to its own score.
 */
export function fixFirst(results, limit = 5) {
  const failed = results
    .map((r, index) => ({ r, index }))
    .filter(({ r }) => SCORED.includes(r.score) && (r.status === 'bad' || r.status === 'warn'));
  const rank = ({ r, index }) => [
    -(r.weight * (r.status === 'bad' ? 1 : 0.5)),
    GROUPS.indexOf(r.group),
    index,
  ];
  const cmp = (a, b) => {
    const [x, y] = [rank(a), rank(b)];
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i];
    return 0;
  };
  const main = failed.filter(({ r }) => r.tier !== 'tip').sort(cmp);
  const tips = failed.filter(({ r }) => r.tier === 'tip').sort(cmp);
  const picked = [...main, ...tips].slice(0, limit);

  return picked.map(({ r, index }) => {
    const before = computeScore(results, r.score).value ?? 0;
    const fixed = results.map((x, i) => (i === index ? { ...x, status: 'good' } : x));
    const after = computeScore(fixed, r.score).value ?? 0;
    return {
      id: r.id,
      label: r.label,
      group: r.group,
      score: r.score,
      status: r.status,
      msg: r.msg,
      tip: r.tip,
      gain: Math.max(0, after - before),
    };
  });
}

/** All scores for an analysis. The SEO score is gated until a focus keyword is given. */
export function scoreAll(results, { hasKeyword }) {
  const seo = computeScore(results, 'seo');
  const readability = computeScore(results, 'readability');
  const a11yIssues = results.filter(
    (r) => r.score === 'a11y' && (r.status === 'warn' || r.status === 'bad'),
  ).length;
  return {
    seo: { ...seo, band: band(seo.value), gated: !hasKeyword },
    readability: { ...readability, band: band(readability.value), gated: false },
    a11y: { issues: a11yIssues },
  };
}
