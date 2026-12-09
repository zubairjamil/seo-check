import { describe, it, expect } from 'vitest';
import { computeScore, band, fixFirst, groupSummaries, scoreAll } from '../../src/score.js';
import { CHECKS, runChecks, WEIGHTS } from '../../src/checks/registry.js';
import { analyze } from '../../src/analyze.js';
import { doc, p, h, prose } from '../helpers/doc.js';

const r = (id, tier, status, extra = {}) => ({
  id,
  label: id,
  group: 'Basic SEO',
  score: 'seo',
  tier,
  weight: WEIGHTS[tier],
  status,
  ...extra,
});

describe('registry', () => {
  it('has 50 checks with unique ids (45 from the spec + 2 from Google’s title guidance + 3 writing quality)', () => {
    expect(CHECKS).toHaveLength(50);
    expect(new Set(CHECKS.map((c) => c.id)).size).toBe(50);
  });
  it('does not build any check deferred to v1.1', () => {
    const deferred = [
      'image-dimensions',
      'lazy-loading',
      'image-format',
      'indexable',
      'viewport',
      'canonical',
      'schema-article',
      'author',
      'dates',
      'meta-keywords',
    ];
    for (const id of deferred)
      expect(
        CHECKS.find((c) => c.id === id),
        id,
      ).toBeUndefined();
  });
  it('a check that throws is skipped, not failed', () => {
    const [res] = runChecks({ keyword: null }, [
      {
        id: 'x',
        tier: 'tip',
        evidence: 'best-practice',
        run: () => {
          throw new Error('boom');
        },
      },
    ]);
    expect(res).toMatchObject({ status: 'skip', error: 'boom' });
  });
  it('a check without skipMsg gets a default', () => {
    const [res] = runChecks({}, [
      { id: 'x', tier: 'tip', appliesTo: () => false, run: () => ({}) },
    ]);
    expect(res.msg).toBe('Not applicable.');
  });
});

describe('computeScore', () => {
  it('weights: critical 5, important 3, recommended 2, tip 0.5; warn counts half', () => {
    const v = computeScore(
      [r('a', 'important', 'good'), r('b', 'recommended', 'warn'), r('c', 'tip', 'bad')],
      'seo',
    ).value;
    expect(v).toBe(Math.round((100 * (3 + 1)) / 5.5));
  });
  it('skipped checks are left out of both sums', () => {
    expect(
      computeScore([r('a', 'important', 'good'), r('b', 'critical', 'skip')], 'seo').value,
    ).toBe(100);
  });
  it('no scored checks gives null', () => {
    expect(computeScore([r('a', 'important', 'skip')], 'seo').value).toBeNull();
  });
  it('a bad Critical check caps the SEO score at 50', () => {
    const many = Array.from({ length: 20 }, (_, i) => r(`g${i}`, 'important', 'good'));
    const res = computeScore([...many, r('c', 'critical', 'bad')], 'seo');
    expect(res).toEqual({ value: 50, capped: true });
    expect(computeScore([r('c', 'critical', 'bad')], 'seo')).toEqual({ value: 0, capped: false });
  });
  it('the cap applies to the SEO score only', () => {
    const rs = [
      r('a', 'important', 'good', { score: 'readability' }),
      r('c', 'critical', 'bad', { score: 'readability' }),
    ];
    expect(computeScore(rs, 'readability').value).toBe(38);
  });
});

describe('band', () => {
  it('81+ good, 51–80 needs work, ≤50 poor', () => {
    expect(band(81)).toBe('good');
    expect(band(80)).toBe('needs-work');
    expect(band(51)).toBe('needs-work');
    expect(band(50)).toBe('poor');
    expect(band(null)).toBe('none');
  });
});

describe('fixFirst', () => {
  it('ranks by weight × (bad 1, warn 0.5), then group, then catalogue order; tips only fill up', () => {
    const rs = [
      r('tip-bad', 'tip', 'bad'),
      r('rec-warn', 'recommended', 'warn'),
      r('imp-bad', 'important', 'bad'),
      r('crit-bad', 'critical', 'bad'),
      r('imp-warn-later-group', 'important', 'warn', { group: 'Additional' }),
      r('imp-warn', 'important', 'warn'),
      r('a11y', 'tip', 'warn', { score: 'a11y', group: 'Accessibility' }),
      r('ok', 'important', 'good'),
    ];
    expect(fixFirst(rs).map((x) => x.id)).toEqual([
      'crit-bad',
      'imp-bad',
      'imp-warn',
      'imp-warn-later-group',
      'rec-warn',
    ]);
    expect(fixFirst(rs.slice(0, 3)).map((x) => x.id)).toEqual(['imp-bad', 'rec-warn', 'tip-bad']);
  });
  it('says how many points each fix adds to its own score', () => {
    const rs = [r('a', 'important', 'bad'), r('b', 'important', 'good')];
    expect(fixFirst(rs)[0].gain).toBe(50);
  });
});

describe('groups and scoreAll', () => {
  it('"All good" or "N errors"; tips are not counted', () => {
    const g = groupSummaries([
      r('a', 'important', 'bad'),
      r('b', 'tip', 'warn'),
      r('c', 'recommended', 'warn', { group: 'Additional' }),
      r('d', 'tip', 'warn', { group: 'Title readability' }),
    ]);
    expect(g.map((x) => [x.name, x.summary])).toEqual([
      ['Basic SEO', '1 error'],
      ['Additional', '1 error'],
      ['Title readability', 'All good'],
    ]);
  });
  it('gates the SEO score until a focus keyword is given', () => {
    expect(scoreAll([], { hasKeyword: false }).seo.gated).toBe(true);
  });
});

describe('analyze end to end', () => {
  const article = doc(
    h(1, 'Zebra facts'),
    p('A zebra is a striped horse. ' + prose(60)),
    h(2, 'Why do zebras have stripes?'),
    p(prose(200)),
  );
  it('no title or keyword in content: SEO score capped and Fix these first leads with Critical', () => {
    const a = analyze(article, { keyword: 'giraffe' });
    expect(a.scores.seo.value).toBeLessThanOrEqual(50);
    expect(a.fixFirst[0]).toMatchObject({ id: 'title-present' });
    expect(a.fixFirst.length).toBeLessThanOrEqual(5);
  });
  it('returns stats, groups and both scores', () => {
    const a = analyze(article, {
      keyword: 'zebra',
      title: 'Zebra facts: 7 proven things',
      metaDescription: 'Why zebras have stripes and other facts.',
    });
    expect(a.stats).toMatchObject({ headings: 2, keywordUses: 3 });
    expect(a.scores.seo.gated).toBe(false);
    expect(a.scores.seo.value).toBeGreaterThan(50);
    expect(typeof a.scores.readability.value).toBe('number');
    expect(a.groups.map((g) => g.name)).toContain('Accessibility');
    expect(a.inputs.now).toMatch(/^\d{4}-/);
  });
  it('is serialisable for the worker', () => {
    const a = analyze(article, { keyword: 'zebra' });
    expect(() => structuredClone(a)).not.toThrow();
  });
});
