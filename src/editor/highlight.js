// "Show me where" (SPEC 5.1): highlights the places a failed check points at,
// using ProseMirror decorations. The document itself is never changed.
import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

export const highlightKey = new PluginKey('seoHighlight');

export const Highlights = Extension.create({
  name: 'seoHighlights',
  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: highlightKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, set) {
            const next = tr.getMeta(highlightKey);
            if (next !== undefined) return next;
            // Keep highlights on the same text while the user edits.
            return set.map(tr.mapping, tr.doc);
          },
        },
        props: {
          decorations: (state) => highlightKey.getState(state),
        },
      }),
    ];
  },
});

/**
 * Decorations for check items ({from, to, label}). A range that covers exactly
 * one node (a paragraph, heading or image) gets a node decoration; anything else
 * gets an inline one. Ranges outside the document are ignored.
 * @param {import('@tiptap/pm/model').Node} doc
 * @param {{from: number, to: number, label?: string}[]} items
 */
export function buildDecorations(doc, items) {
  const size = doc.content.size;
  const decos = [];
  for (const [i, item] of items.entries()) {
    const from = Math.max(0, item.from);
    const to = Math.min(size, item.to);
    if (!(to > from) || from >= size) continue;
    const attrs = {
      class: i === 0 ? 'seo-hl seo-hl--current' : 'seo-hl',
      'data-hl-label': item.label || '',
    };
    const node = doc.nodeAt(from);
    if (node && !node.isText && from + node.nodeSize === to)
      decos.push(Decoration.node(from, to, attrs));
    else decos.push(Decoration.inline(from, to, attrs));
  }
  return DecorationSet.create(doc, decos);
}

/** Highlight the items and make item `index` the current one. Returns how many were shown. */
export function showHighlights(editor, items, index = 0) {
  const ordered = [...items.slice(index), ...items.slice(0, index)];
  const set = buildDecorations(editor.state.doc, ordered);
  editor.view.dispatch(editor.state.tr.setMeta(highlightKey, set));
  const current = ordered[0];
  if (!current) return 0;
  scrollToPos(editor, current.from);
  return set.find().length;
}

export function clearHighlights(editor) {
  editor.view.dispatch(editor.state.tr.setMeta(highlightKey, DecorationSet.empty));
}

function scrollToPos(editor, pos) {
  const view = editor.view;
  const safe = Math.min(Math.max(pos, 0), view.state.doc.content.size);
  let dom = view.nodeDOM(safe);
  if (!dom || dom.nodeType !== 1) dom = view.domAtPos(safe).node;
  if (dom && dom.nodeType !== 1) dom = dom.parentElement;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  dom?.scrollIntoView?.({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
}
