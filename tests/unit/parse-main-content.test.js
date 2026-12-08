// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { extractMainContent } from '../../src/parse/mainContent.js';
import { extractHead } from '../../src/parse/head.js';
import { domToDoc } from '../../src/parse/domToDoc.js';
import { extractContent } from '../../src/parse/extract.js';
import { buildTextModel } from '../../src/text/model.js';

const words = (n, w = 'word') => Array.from({ length: n }, (_, i) => `${w}${i}`).join(' ');
const paras = (total, per = 100, w = 'body') =>
  Array.from({ length: total / per }, (_, i) => `<p>${words(per, w + i + 'x')}.</p>`).join('');
const parse = (html) => new DOMParser().parseFromString(html, 'text/html');

const nav = `<header><nav>${Array.from({ length: 50 }, (_, i) => `<a href="/m${i}">${words(4, 'menu')}</a>`).join('')}</nav></header>`;
const footer = `<footer><p>${words(700, 'foot')}</p></footer>`;

describe('main content extraction', () => {
  it('900-word nav + footer around a 600-word <article> reports ~600 words, no menu links', () => {
    const doc = parse(
      `<html><body>${nav}<article><h1>Title</h1>${paras(600)}</article>${footer}</body></html>`,
    );
    const main = extractMainContent(doc);
    expect(main.source).toBe('article');
    const text = buildTextModel(extractContent(domToDoc(main.root)));
    expect(text.wordCount).toBeGreaterThanOrEqual(600);
    expect(text.wordCount).toBeLessThan(610);
    expect(extractContent(domToDoc(main.root)).links).toHaveLength(0);
  });

  it('uses <main> when there are several articles', () => {
    const doc = parse(
      `<body><main><article><p>a</p></article><article><p>b</p></article></main></body>`,
    );
    expect(extractMainContent(doc).source).toBe('main');
  });

  it('uses [role=main]', () => {
    expect(extractMainContent(parse('<body><div role="main"><p>x</p></div></body>')).source).toBe(
      'main',
    );
  });

  it('uses Readability when it holds 60%+ of paragraph words', () => {
    const doc = parse(
      `<html><head><title>T</title></head><body><div class="menu">${words(30, 'm')}</div>` +
        `<div class="content"><h2>Story</h2>${paras(800)}</div><div class="x"><p>${words(20, 'f')}</p></div></body></html>`,
    );
    const main = extractMainContent(doc);
    expect(main.source).toBe('readability');
    expect(main.words).toBeGreaterThanOrEqual(800);
  });

  it('falls back to the cleaned body', () => {
    const doc = parse(
      `<body><header>${words(10, 'h')}</header><div class="sidebar"><p>${words(40, 's')}</p></div>` +
        `<p>Short real text here.</p><div id="cookie-banner">${words(5, 'c')}</div><footer>${words(5, 'f')}</footer></body>`,
    );
    const main = extractMainContent(doc);
    expect(main.source).toBe('body');
    expect(main.root.textContent).toContain('Short real text');
    expect(main.root.textContent).not.toContain('s0');
    expect(main.root.textContent).not.toContain('c0');
  });

  it('collects page H1s for when the H1 sits outside <article>', () => {
    const doc = parse(
      `<body><h1>Outside   title</h1><article><p>${words(10)}</p></article></body>`,
    );
    expect(extractMainContent(doc).pageH1).toEqual(['Outside title']);
  });
});

describe('extractHead', () => {
  it('reads title, description, canonical, lang and robots', () => {
    const doc = parse(
      `<html lang="en-US"><head><title> My   Page </title><meta name="Description" content=" Desc ">` +
        `<link rel="canonical" href="https://x.com/p"><meta name="robots" content="noindex"></head></html>`,
    );
    expect(extractHead(doc)).toEqual({
      title: 'My Page',
      metaDescription: 'Desc',
      canonical: 'https://x.com/p',
      url: 'https://x.com/p',
      htmlLang: 'en-US',
      robots: 'noindex',
    });
  });
  it('falls back to og:url and handles a bare page', () => {
    const doc = parse(`<head><meta property="og:url" content="https://x.com/o"></head>`);
    expect(extractHead(doc)).toMatchObject({
      url: 'https://x.com/o',
      title: '',
      metaDescription: '',
    });
  });
});
