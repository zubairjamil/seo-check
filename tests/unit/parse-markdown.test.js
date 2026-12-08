// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { markdownToDom, plainTextToDom } from '../../src/parse/markdown.js';

const md = (s) => markdownToDom(s, document);

describe('markdownToDom', () => {
  it('headings and paragraphs', () => {
    const root = md('# Title\n\nFirst line\nsame paragraph.\n\n## Sub ##');
    expect(root.querySelector('h1').textContent).toBe('Title');
    expect(root.querySelector('p').textContent).toBe('First line same paragraph.');
    expect(root.querySelector('h2').textContent).toBe('Sub');
  });
  it('lists, nested lists and continuation lines', () => {
    const root = md('- one\n- two\n  - nested\n  continued\n- three\n\n1. a\n2) b');
    expect(root.querySelectorAll(':scope > ul > li')).toHaveLength(3);
    expect(root.querySelector('ul li ul li').textContent).toBe('nested continued');
    expect(root.querySelectorAll('ol li')).toHaveLength(2);
  });
  it('switching list type starts a new list', () => {
    const root = md('- a\n1. b');
    expect(root.querySelectorAll('ul, ol')).toHaveLength(2);
  });
  it('inline: links, images, bold, italic, code', () => {
    const p = md(
      'A [link](https://x.com "T") and ![alt text](/img.png "cap") **bold** *it* _em_ `code` __b2__',
    ).querySelector('p');
    expect(p.querySelector('a').getAttribute('href')).toBe('https://x.com');
    expect(p.querySelector('a').getAttribute('title')).toBe('T');
    expect(p.querySelector('img').getAttribute('alt')).toBe('alt text');
    expect(p.querySelector('img').getAttribute('title')).toBe('cap');
    expect(p.querySelectorAll('strong')).toHaveLength(2);
    expect(p.querySelectorAll('em')).toHaveLength(2);
    expect(p.querySelector('code').textContent).toBe('code');
  });
  it('drops javascript: links', () => {
    expect(md('[x](javascript:alert(1))').querySelector('a').hasAttribute('href')).toBe(false);
  });
  it('snake_case words are not italic', () => {
    expect(md('use snake_case_name here').querySelector('em')).toBeNull();
  });
  it('blockquotes, code fences and rules', () => {
    const root = md('> quoted\n> text\n\n```\ncode <b>\n```\n\n---');
    expect(root.querySelector('blockquote p').textContent).toBe('quoted text');
    expect(root.querySelector('pre code').textContent).toBe('code <b>');
    expect(root.querySelector('hr')).not.toBeNull();
  });
  it('tables', () => {
    const root = md('| A | B |\n|---|:-:|\n| 1 | 2 |\n| 3 | 4 |\n\nafter');
    expect(root.querySelectorAll('th')).toHaveLength(2);
    expect(root.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(root.querySelector('p').textContent).toBe('after');
  });
  it('never creates script elements', () => {
    expect(md('<script>alert(1)</script>').querySelector('script')).toBeNull();
  });
  it('plain text splits on blank lines', () => {
    const root = plainTextToDom('One\ntwo\n\n\nThree', document);
    expect([...root.querySelectorAll('p')].map((p) => p.textContent)).toEqual(['One two', 'Three']);
  });
  it('empty input', () => {
    expect(md('').childNodes).toHaveLength(0);
    expect(plainTextToDom(null, document).childNodes).toHaveLength(0);
  });
});
