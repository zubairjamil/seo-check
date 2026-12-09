// Red wavy underlines under the words the spelling check doesn't recognise.
// Decorations only: the document itself is never changed until the user picks
// a suggestion. Positions come from the last analysis, so each one is checked
// against the current text before it is drawn (the user may have typed since).
import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

export const spellKey = new PluginKey('seoSpelling');

export const SpellMarks = Extension.create({
  name: 'seoSpellMarks',
  addOptions: () => ({ onClick: null }),
  addProseMirrorPlugins() {
    const options = this.options;
    return [
      new Plugin({
        key: spellKey,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, set) {
            const next = tr.getMeta(spellKey);
            if (next !== undefined) return next;
            if (!tr.docChanged) return set;
            // Keep marks on their words while typing; drop any whose word was edited.
            const mapped = set.map(tr.mapping, tr.doc);
            const broken = mapped
              .find()
              .filter((d) => tr.doc.textBetween(d.from, d.to) !== d.spec.word);
            return broken.length ? mapped.remove(broken) : mapped;
          },
        },
        props: {
          decorations: (state) => spellKey.getState(state),
          handleClick(view, pos, event) {
            const hit = spellKey.getState(view.state).find(pos, pos)[0];
            if (!hit || !options.onClick) return false;
            options.onClick({ from: hit.from, to: hit.to, word: hit.spec.word, event });
            return false; // the caret still moves into the word
          },
        },
      }),
    ];
  },
});

/**
 * Underline the unknown words from the spelling check.
 * @param {import('@tiptap/core').Editor} editor
 * @param {{word: string, items: {from: number, to: number}[]}[]} unknown
 */
export function showSpellMarks(editor, unknown = []) {
  const doc = editor.state.doc;
  const size = doc.content.size;
  const decos = [];
  for (const u of unknown)
    for (const { from, to } of u.items || []) {
      if (!(to > from) || to > size) continue;
      const text = doc.textBetween(from, to);
      if (text.toLowerCase() !== u.word.toLowerCase()) continue; // text moved since
      decos.push(
        Decoration.inline(
          from,
          to,
          { class: 'spell-err', title: 'Not recognised: click for suggestions' },
          { word: text },
        ),
      );
    }
  editor.view.dispatch(
    editor.state.tr
      .setMeta(spellKey, DecorationSet.create(doc, decos))
      .setMeta('addToHistory', false),
  );
  return decos.length;
}

export function clearSpellMarks(editor) {
  if (!spellKey.getState(editor.state)?.find().length) return;
  editor.view.dispatch(
    editor.state.tr.setMeta(spellKey, DecorationSet.empty).setMeta('addToHistory', false),
  );
}
