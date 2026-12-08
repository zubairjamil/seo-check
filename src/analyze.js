/**
 * analyze(doc, inputs) → Analysis. Pure function: no DOM, no I/O.
 * Phase 1 stub; the real pipeline arrives in phases 2–3.
 * @param {object} doc  editor document as plain JSON (Tiptap/ProseMirror)
 * @param {object} inputs  focus keyword, title, meta, url, content type…
 */
export function analyze(doc, inputs = {}) {
  return {
    version: 1,
    inputs,
    stats: { blocks: Array.isArray(doc?.content) ? doc.content.length : 0 },
    checks: [],
    scores: { seo: null, readability: null },
  };
}
