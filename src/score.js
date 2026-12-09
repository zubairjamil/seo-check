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
 * Each item says how many points fixing it adds to its own score. When a
 * writing-quality cap holds Readability down, the check behind it comes first.
 */
export function fixFirst(results, limit = 5, caps = []) {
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
  let ordered = [...main, ...tips];
  const capId = caps[0]?.check;
  const capItem = capId && ordered.find(({ r }) => r.id === capId);
  if (capItem) ordered = [capItem, ...ordered.filter((x) => x !== capItem)];
  let picked = ordered.slice(0, limit);
  // Typos are quick to fix and readers notice them, so they always get a place.
  const typos = ordered.find(({ r }) => r.id === 'spelling');
  if (typos && !picked.includes(typos)) picked = [...picked.slice(0, limit - 1), typos];
  const value = (rs, name) =>
    name === 'readability'
      ? applyCaps(computeScore(rs, name), capsAfter(rs, caps)).value
      : computeScore(rs, name).value;

  return picked.map(({ r, index }) => {
    const before = value(results, r.score) ?? 0;
    const fixed = results.map((x, i) => (i === index ? { ...x, status: 'good' } : x));
    const after = value(fixed, r.score) ?? 0;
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

/**
 * Readability after the writing-quality caps (the lowest cap that applies wins).
 * Other readability checks can never lift the result above a cap.
 */
export function applyCaps(score, caps = []) {
  const cap = caps[0];
  if (!cap || score.value === null || score.value <= cap.max) return { ...score, cap: null };
  return { ...score, value: cap.max, capped: true, cap };
}

/** All scores for an analysis. The SEO score is gated until a focus keyword is given. */
export function scoreAll(results, { hasKeyword, caps = [] }) {
  const seo = computeScore(results, 'seo');
  const readability = applyCaps(computeScore(results, 'readability'), caps);
  const a11yIssues = results.filter(
    (r) => r.score === 'a11y' && (r.status === 'warn' || r.status === 'bad'),
  ).length;
  return {
    seo: { ...seo, band: band(seo.value), gated: !hasKeyword },
    readability: { ...readability, band: band(readability.value), gated: false },
    a11y: { issues: a11yIssues },
  };
}

/** Caps still in force once some checks are fixed (a fixed check lifts its own caps). */
function capsAfter(results, caps) {
  const good = new Set(results.filter((r) => r.status === 'good').map((r) => r.id));
  return caps.filter((c) => !good.has(c.check));
}
