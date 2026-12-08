// @vitest-environment jsdom
// Calibration against Rank Math (SPEC 11). Each folder in rankmath/posts/ holds a
// real post: page.html (the published page) and expected.json (the focus keyword
// and Rank Math's pass/fail for each test). See rankmath/README.md.
//
// Pass: at least 90% agreement over all shared tests, and every disagreement is
// on a test listed in known-differences.json (explained in KNOWN_DIFFERENCES.md).
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { extractHead } from '../../src/parse/head.js';
import { extractMainContent } from '../../src/parse/mainContent.js';
import { domToDoc } from '../../src/parse/domToDoc.js';
import { analyze } from '../../src/analyze.js';

const DIR = 'tests/calibration/rankmath';
const MAP = JSON.parse(readFileSync(join(DIR, 'map.json'), 'utf8')).tests;
const KNOWN = JSON.parse(readFileSync(join(DIR, 'known-differences.json'), 'utf8')).keys;
const posts = existsSync(join(DIR, 'posts'))
  ? readdirSync(join(DIR, 'posts'), { withFileTypes: true })
      .filter((d) => d.isDirectory() && existsSync(join(DIR, 'posts', d.name, 'expected.json')))
      .map((d) => d.name)
  : [];

/** Analyse a saved page the way the HTML source tab does (main content only). */
export function analyzePage(html, expected) {
  const page = new DOMParser().parseFromString(html, 'text/html');
  const head = extractHead(page);
  const main = extractMainContent(page);
  return analyze(domToDoc(main.root), {
    keyword: expected.keyword,
    title: expected.title ?? head.title,
    metaDescription: expected.metaDescription ?? head.metaDescription,
    url: expected.url ?? head.url,
    contentType: expected.contentType ?? 'blog',
    pageH1: main.pageH1,
    htmlLang: head.htmlLang,
    now: expected.checkedOn ? `${expected.checkedOn}T12:00:00Z` : undefined,
  });
}

/** Compare one post. Returns rows of {key, rankMath, ours, agree}. */
export function comparePost(analysis, expected) {
  const rows = [];
  for (const [key, rm] of Object.entries(expected.rankMath || {})) {
    const map = MAP[key];
    if (!map) throw new Error(`Unknown Rank Math test key "${key}". Use a key from map.json.`);
    if (!map.ours || rm === 'n/a') continue;
    const check = analysis.checks.find((c) => c.id === map.ours);
    if (!check || check.status === 'skip') continue;
    const ours = check.status === 'good' ? 'pass' : 'fail';
    rows.push({ key, check: map.ours, rankMath: rm, ours, agree: ours === rm, msg: check.msg });
  }
  return rows;
}

describe('calibration against Rank Math', () => {
  it('has a test key for every mapped check that exists', async () => {
    const { CHECKS } = await import('../../src/checks/registry.js');
    const ids = new Set(CHECKS.map((c) => c.id));
    for (const [key, m] of Object.entries(MAP)) {
      if (m.ours) expect(ids.has(m.ours), `${key} → ${m.ours}`).toBe(true);
    }
    for (const key of Object.keys(KNOWN)) expect(MAP[key], key).toBeTruthy();
  });

  if (!posts.length) {
    it.skip('no recorded posts yet: add some to tests/calibration/rankmath/posts/', () => {});
    return;
  }

  const all = [];
  for (const name of posts) {
    it(`post: ${name}`, () => {
      const base = join(DIR, 'posts', name);
      const expected = JSON.parse(readFileSync(join(base, 'expected.json'), 'utf8'));
      const html = readFileSync(join(base, 'page.html'), 'utf8');
      const rows = comparePost(analyzePage(html, expected), expected);
      all.push(...rows.map((r) => ({ ...r, post: name })));
      const unexplained = rows.filter((r) => !r.agree && !KNOWN[r.key]);
      expect(
        unexplained,
        unexplained
          .map((r) => `${r.key}: Rank Math ${r.rankMath}, ours ${r.ours} (${r.msg})`)
          .join('\n'),
      ).toEqual([]);
    });
  }

  it('agrees with Rank Math on at least 90% of shared tests', () => {
    const agree = all.filter((r) => r.agree).length;
    const rate = all.length ? agree / all.length : 1;
    const misses = all
      .filter((r) => !r.agree)
      .map((r) => `${r.post} / ${r.key}: Rank Math ${r.rankMath}, ours ${r.ours}`);
    expect(rate, `${agree}/${all.length} agree\n${misses.join('\n')}`).toBeGreaterThanOrEqual(0.9);
  });
});
