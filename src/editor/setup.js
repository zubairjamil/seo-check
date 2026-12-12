import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import { ImageX, VideoEmbed, TocBlock, HeadingIds } from './extensions.js';
import { Highlights } from './highlight.js';
import { SpellMarks, ReadMarks } from './spellmarks.js';
import { cleanPastedHtml } from './pasteClean.js';
import { detectInput } from '../parse/detect.js';
import { markdownToDom } from '../parse/markdown.js';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/**
 * Create the content editor.
 * @param {HTMLElement} element
 * @param {{onUpdate: () => void, onTitleCandidate: (text: string) => void,
 *   onImageInserted: (pos: number) => void, notify: (msg: string) => void}} hooks
 */
export function createEditor(element, hooks) {
  let pastedImages = 0;

  const insertImageFiles = (files, editor, at) => {
    const images = [...files].filter((f) => f.type.startsWith('image/'));
    for (const file of images) {
      if (file.size > MAX_IMAGE_BYTES) {
        hooks.notify(
          `“${file.name || 'Image'}” is over 2 MB, so it wasn’t added. It would make your draft too big to save.`,
        );
        continue;
      }
      const reader = new FileReader();
      reader.onload = () => {
        pastedImages++;
        const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/\+.*/, '');
        const filename =
          file.name && !/^image\.\w+$/i.test(file.name)
            ? file.name
            : `pasted-image-${pastedImages}.${ext}`;
        const pos = at ?? editor.state.selection.from;
        editor
          .chain()
          .focus()
          .insertContentAt(pos, { type: 'image', attrs: { src: reader.result, alt: '', filename } })
          .run();
        hooks.onImageInserted(pos);
      };
      reader.readAsDataURL(file);
    }
    return images.length > 0;
  };

  const editor = new Editor({
    element,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4, 5, 6] },
        underline: false,
        strike: false,
        link: {
          openOnClick: false,
          autolink: false,
          linkOnPaste: false,
          // Keep each link's own rel/target: Tiptap's default would make every link nofollow.
          HTMLAttributes: { rel: null, target: null, class: null },
        },
      }),
      TableKit.configure({ table: { resizable: false } }),
      ImageX.configure({ inline: true, allowBase64: true }),
      VideoEmbed,
      TocBlock,
      HeadingIds,
      Highlights,
      SpellMarks.configure({ onClick: (hit) => hooks.onSpellClick?.(hit) }),
      ReadMarks.configure({ onClick: (hit) => hooks.onReadClick?.(hit) }),
      Placeholder.configure({ placeholder: 'Paste your article here, or start writing…' }),
    ],
    editorProps: {
      attributes: {
        class: 'ed-content',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Article content',
        // The site's own spelling check draws the underlines (US + UK, custom words).
        spellcheck: 'false',
      },
      transformPastedHTML(html) {
        const out = cleanPastedHtml(html);
        if (out.droppedImages)
          hooks.notify(
            `${out.droppedImages} image${out.droppedImages === 1 ? ' was' : 's were'} too large or unsafe and weren’t kept.`,
          );
        if (out.titleCandidate) setTimeout(() => hooks.onTitleCandidate(out.titleCandidate), 0);
        return out.html;
      },
      handlePaste(view, event) {
        const dt = event.clipboardData;
        if (!dt) return false;
        const html = dt.getData('text/html');
        if (!html && dt.files?.length && insertImageFiles(dt.files, editor)) return true;
        const text = dt.getData('text/plain');
        if (!html && text && detectInput(text).kind === 'markdown') {
          const root = markdownToDom(text, document);
          editor.commands.insertContent(root.innerHTML);
          return true;
        }
        return false;
      },
      handleDrop(view, event, _slice, moved) {
        if (moved || !event.dataTransfer?.files?.length) return false;
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
        return insertImageFiles(event.dataTransfer.files, editor, coords?.pos);
      },
    },
    onUpdate: () => hooks.onUpdate(),
  });
  return editor;
}

/** Turn the first paragraph with this text into the H1 ("Make this your H1?"). */
export function makeH1(editor, text) {
  let target = null;
  editor.state.doc.descendants((node, pos) => {
    if (target !== null) return false;
    if (node.type.name === 'paragraph' && node.textContent.replace(/\s+/g, ' ').trim() === text)
      target = pos;
    return !node.isTextblock;
  });
  if (target === null) return false;
  return editor
    .chain()
    .focus()
    .setTextSelection(target + 1)
    .setNode('heading', { level: 1 })
    .run();
}

/** Does the document already have an H1? */
export function hasH1(editor) {
  let found = false;
  editor.state.doc.descendants((node) => {
    if (node.type.name === 'heading' && node.attrs.level === 1) found = true;
    return !found;
  });
  return found;
}
