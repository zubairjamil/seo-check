// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { domToDoc } from '../../src/parse/domToDoc.js';
import { extractContent } from '../../src/parse/extract.js';
import { buildTextModel, leadWordCount } from '../../src/text/model.js';

const model = (html) =>
  buildTextModel(extractContent(domToDoc(new DOMParser().parseFromString(html, 'text/html').body)));
const words = (n, w = 'w') => Array.from({ length: n }, (_, i) => `${w}${i}`).join(' ');

describe('text model', () => {
  it('counts words in headings, paragraphs and lists but not code or TOC', () => {
    const m = model(
      '<h1>Two words</h1><p>Three more words.</p><ul><li>one</li></ul><pre>ignored code here</pre>' +
        '<div class="toc"><ul><li>toc entry</li></ul></div>',
    );
    expect(m.wordCount).toBe(6);
  });
  it('sentences come from paragraphs, list items and quotes, not headings or tables', () => {
    const m = model(
      '<h2>Heading. Not.</h2><p>One. Two.</p><ul><li>Three.</li></ul><table><tr><td>Cell.</td></tr></table>',
    );
    expect(m.sentences.map((s) => s.text)).toEqual(['One.', 'Two.', 'Three.']);
    expect(m.sentences[0].words).toBe(1);
  });
  it('paragraphs skip empty and image-only ones', () => {
    const m = model(
      '<p></p><p><img src="a.png" alt="x"></p><p>Real text</p><blockquote><p>Quote</p></blockquote>',
    );
    expect(m.paragraphs.map((p) => p.words)).toEqual([2, 1]);
  });
  it('sections are split at H2–H6, H1 does not split', () => {
    const m = model(
      `<h1>T</h1><p>${words(10)}</p><h2>A</h2><p>${words(20)}</p><h3>B</h3><p>${words(5)}</p><h2>Empty</h2>`,
    );
    expect(m.sections.map((s) => [s.heading?.text ?? null, s.words])).toEqual([
      [null, 10],
      ['A', 20],
      ['B', 5],
      ['Empty', 0],
    ]);
  });
  it('no intro section when content starts with a subheading', () => {
    expect(model('<h2>A</h2><p>x</p>').sections).toHaveLength(1);
  });
  it('first-10% window follows max(10%, min(300, total))', () => {
    expect(leadWordCount(100)).toBe(100);
    expect(leadWordCount(1000)).toBe(300);
    expect(leadWordCount(5000)).toBe(500);
    expect(leadWordCount(0)).toBe(0);
  });
  it('lead text stops at the window', () => {
    const m = model(`<p>${words(200, 'a')}</p><p>${words(200, 'b')}</p><p>${words(200, 'c')}</p>`);
    expect(m.lead.words).toBe(300);
    expect(m.lead.text).toContain('b99');
    expect(m.lead.text).not.toContain('b100');
    expect(m.lead.text).not.toContain('c0');
  });
});
