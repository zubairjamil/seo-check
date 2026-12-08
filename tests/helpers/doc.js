// Tiny builders for editor (ProseMirror/Tiptap) JSON documents in tests.
import { analyze } from '../../src/analyze.js';

export const t = (text, marks) => (marks ? { type: 'text', text, marks } : { type: 'text', text });
export const link = (text, href, rel) =>
  t(text, [{ type: 'link', attrs: { href, rel: rel || null } }]);
export const img = (src, alt, extra = {}) => ({ type: 'image', attrs: { src, alt, ...extra } });
const inl = (parts) =>
  parts
    .flat()
    .map((x) => (typeof x === 'string' ? t(x) : x))
    .filter((x) => x.type !== 'text' || x.text);

export const p = (...parts) => {
  const content = inl(parts);
  return content.length ? { type: 'paragraph', content } : { type: 'paragraph' };
};
export const h = (level, text, id) => ({
  type: 'heading',
  attrs: { level, id: id || null },
  ...(text ? { content: [t(text)] } : {}),
});
export const ul = (...items) => ({
  type: 'bulletList',
  content: items.map((i) => ({ type: 'listItem', content: [p(i)] })),
});
export const table = (header, ...rows) => ({
  type: 'table',
  content: [header, ...rows].filter(Boolean).map((row, r) => ({
    type: 'tableRow',
    content: row.map((c) => ({
      type: r === 0 && header !== null ? 'tableHeader' : 'tableCell',
      content: [p(c)],
    })),
  })),
});
export const toc = (...entries) => ({ type: 'tocBlock', content: [ul(...entries)] });
export const video = (url = 'https://youtu.be/x') => ({
  type: 'videoEmbed',
  attrs: { provider: 'youtube', url },
});
export const doc = (...content) => ({ type: 'doc', content: content.flat() });

/** n distinct filler words. */
export const words = (n, prefix = 'w') =>
  Array.from({ length: n }, (_, i) => `${prefix}${i}`).join(' ');
/** A paragraph of n words made of short sentences of `per` words. */
export const prose = (n, per = 10, prefix = 'word') => {
  const out = [];
  for (let i = 0; i < n; i += per) {
    out.push(
      `${Array.from({ length: Math.min(per, n - i) }, (_, j) => `${prefix}${i + j}`).join(' ')}.`,
    );
  }
  return out.join(' ');
};

/** Run analyze and return one check result by id. */
export const check = (id, d, inputs = {}) => {
  const a = analyze(d, { now: '2026-12-08T00:00:00Z', ...inputs });
  const r = a.checks.find((c) => c.id === id);
  if (!r) throw new Error(`No check ${id}`);
  return r;
};
export const status = (id, d, inputs) => check(id, d, inputs).status;
