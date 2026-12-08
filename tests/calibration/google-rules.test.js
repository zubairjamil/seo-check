import { describe, it, expect } from 'vitest';
import rules from './google-rules.json' with { type: 'json' };
import { CHECKS, runChecks } from '../../src/checks/registry.js';
import { buildContext } from '../../src/checks/context.js';
import { analyze } from '../../src/analyze.js';
import { LIGHTHOUSE_GENERIC } from '../../src/checks/links.js';

// Calibration against Google's own documentation (quoted in google-rules.json).
// No check may fail a page for something Google says doesn't matter.

const TIER_RANK = { tip: 0, recommended: 1, important: 2, critical: 3 };
const t = (text) => ({ type: 'text', text });
const para = (...c) => ({ type: 'paragraph', content: c });
const linkTo = (text, href) => ({ type: 'text', text, marks: [{ type: 'link', attrs: { href } }] });
const filler = (n) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

/** Worst-case documents and inputs to try to push a check to "bad". */
const STRESS = [
  { doc: { type: 'doc', content: [] }, inputs: {} },
  { doc: { type: 'doc', content: [para(t(filler(5)))] }, inputs: { keyword: 'zebra' } },
  {
    doc: { type: 'doc', content: [para(t('zebra zebra zebra running shoes running shoes'))] },
    inputs: {
      keyword: 'running shoes',
      title: 'Running Shoes running shoes RUNNING SHOES 1999 2001 ' + '—'.repeat(80),
      metaDescription: 'word '.repeat(400),
    },
  },
  {
    doc: { type: 'doc', content: [para(t('An English sentence about running.'))] },
    inputs: { keyword: 'x', title: 'دوڑنے کے جوتے', metaDescription: 'x' },
  },
  {
    doc: { type: 'doc', content: [para(t(filler(3000)))] },
    inputs: { keyword: 'zebra', title: 'a', metaDescription: 'a', contentType: 'pillar' },
  },
];

const byId = Object.fromEntries(CHECKS.map((c) => [c.id, c]));
const allResults = STRESS.flatMap(({ doc, inputs }) =>
  runChecks(buildContext(doc, { now: '2026-12-08', ...inputs })),
);

describe('Google calibration', () => {
  it('every rule cites a known source and quotes it', () => {
    for (const rule of rules.rules) {
      expect(rules.sources[rule.source], rule.id).toMatch(/^https:\/\//);
      expect(rule.quote.length, rule.id).toBeGreaterThan(20);
      expect(rule.expect, rule.id).toBeTruthy();
    }
  });

  for (const rule of rules.rules) {
    if (rule.expect.deferred) continue;
    for (const [id, exp] of Object.entries(rule.expect)) {
      if (id === '*') continue;
      it(`${rule.id} → ${id}`, () => {
        const def = byId[id];
        expect(def, `${id} exists`).toBeTruthy();
        const results = allResults.filter((r) => r.id === id);
        if (exp.tier) expect(def.tier).toBe(exp.tier);
        if (exp.tierAtMost)
          expect(TIER_RANK[def.tier]).toBeLessThanOrEqual(TIER_RANK[exp.tierAtMost]);
        if (exp.evidence) expect(def.evidence).toBe(exp.evidence);
        if (exp.scored === false) expect(def.score).toBe('a11y');
        if (exp.neverBad) {
          expect(
            results.some((r) => r.status === 'warn'),
            `${id} is exercised`,
          ).toBe(true);
          expect(results.filter((r) => r.status === 'bad')).toEqual([]);
        }
        if (exp.neverBadWhenLow) {
          for (const total of [100, 1000, 10000]) {
            const d = { type: 'doc', content: [para(t('zebra ' + filler(total - 1)))] };
            const r = analyze(d, { keyword: 'zebra' }).checks.find((c) => c.id === id);
            expect(r.status, `density 1/${total}`).not.toBe('bad');
          }
        }
        if (exp.adviceMentions) {
          const r = results.find((x) => x.status !== 'good' && x.status !== 'skip');
          expect(r.tip).toContain(exp.adviceMentions);
        }
        if (exp.badFor) {
          const r = analyze({ type: 'doc', content: [] }, exp.badFor).checks.find(
            (c) => c.id === id,
          );
          expect(r.status).toBe('bad');
        }
        if (exp.warnFor || exp.flagsLighthouseList) {
          for (const text of exp.warnFor ? [exp.warnFor] : LIGHTHOUSE_GENERIC) {
            const d = { type: 'doc', content: [para(t('See '), linkTo(text, '/x'))] };
            expect(analyze(d).checks.find((c) => c.id === id).status, text).toBe('warn');
          }
        }
      });
    }
  }

  it('never recommends FAQ schema (Google limits FAQ rich results)', () => {
    for (const r of allResults) expect(`${r.msg} ${r.tip || ''}`).not.toMatch(/FAQ/i);
  });

  it('no trust (E-E-A-T) check is Critical', () => {
    for (const c of CHECKS.filter((x) => ['author', 'dates'].includes(x.id)))
      expect(c.tier).not.toBe('critical');
  });

  it('only checks with Google or best-practice evidence can be Critical or Important', () => {
    for (const c of CHECKS) {
      const tier = typeof c.tier === 'function' ? 'important' : c.tier;
      if (['critical', 'important'].includes(tier))
        expect(c.evidence, c.id).not.toBe('ctr-heuristic');
    }
  });
});
