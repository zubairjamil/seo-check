// @vitest-environment jsdom
// SPEC 10: the tool's own page must score 81+ in its own SEO check.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { extractHead } from '../../src/parse/head.js';
import { extractMainContent } from '../../src/parse/mainContent.js';
import { domToDoc } from '../../src/parse/domToDoc.js';
import { analyze } from '../../src/analyze.js';
import {
  textWidth,
  TITLE_FONT_PX,
  TITLE_MAX_PX,
  DESCRIPTION_FONT_PX,
  DESCRIPTION_MAX_PX_DESKTOP,
} from '../../src/text/pixels.js';

const html = readFileSync('index.html', 'utf8');
const page = new DOMParser().parseFromString(html, 'text/html');
const head = extractHead(page);
const main = extractMainContent(page);
const analysis = analyze(domToDoc(main.root), {
  keyword: 'SEO checker',
  title: head.title,
  metaDescription: head.metaDescription,
  url: 'https://seo-checker.example/',
  pageH1: main.pageH1,
  htmlLang: head.htmlLang,
  contentType: 'landing',
  now: '2026-12-08T00:00:00Z',
});

describe("the tool's own page", () => {
  it('scores 81+ on SEO and readability with the keyword "SEO checker"', () => {
    const failing = analysis.checks
      .filter((c) => c.status === 'bad' || c.status === 'warn')
      .map((c) => `${c.id}: ${c.msg}`);
    expect(analysis.scores.seo.value, failing.join('\n')).toBeGreaterThanOrEqual(81);
    expect(analysis.scores.readability.value, failing.join('\n')).toBeGreaterThanOrEqual(81);
  });

  it('has one H1, question-style H2s and about 1,200 words of help', () => {
    expect(page.querySelectorAll('h1')).toHaveLength(1);
    const h2s = [...page.querySelectorAll('#help h2')].map((h) => h.textContent);
    expect(h2s.length).toBeGreaterThanOrEqual(6);
    expect(h2s.every((t) => t.trim().endsWith('?'))).toBe(true);
    expect(analysis.stats.words).toBeGreaterThanOrEqual(1000);
  });

  it('has a title and meta description that fit in Google results', () => {
    expect(textWidth(head.title, TITLE_FONT_PX)).toBeLessThanOrEqual(TITLE_MAX_PX);
    expect(textWidth(head.metaDescription, DESCRIPTION_FONT_PX)).toBeLessThanOrEqual(
      DESCRIPTION_MAX_PX_DESKTOP,
    );
    expect(head.metaDescription.toLowerCase()).toContain('seo checker');
  });

  it('keeps the build plugin description in sync with the page', () => {
    const config = readFileSync('vite.config.js', 'utf8');
    expect(config).toContain(head.metaDescription);
    expect(config).toContain(head.title);
  });
});
