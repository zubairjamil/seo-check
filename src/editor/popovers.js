import { NodeSelection } from '@tiptap/pm/state';
import { el, clear } from '../ui/dom.js';

/**
 * Alt-text popover: click an image to edit its alt text (SPEC 5.1).
 * Shows the file name and "Alt text missing".
 */
export function setupImagePopover(editor, host) {
  const panel = el('div', {
    class: 'popover',
    role: 'dialog',
    'aria-label': 'Image details',
    hidden: true,
  });
  host.appendChild(panel);
  let pos = null;

  const close = () => {
    panel.hidden = true;
    pos = null;
  };

  const open = (at) => {
    const node = editor.state.doc.nodeAt(at);
    if (!node || node.type.name !== 'image') return;
    pos = at;
    clear(panel);
    const name =
      node.attrs.filename ||
      (node.attrs.src || '').split(/[?#]/)[0].split('/').pop() ||
      'Embedded image';
    const alt = el('input', {
      type: 'text',
      id: 'alt-input',
      value: node.attrs.alt || '',
      placeholder: 'Describe the image in a short phrase',
      maxlength: '300',
    });
    const decorative = el('input', {
      type: 'checkbox',
      id: 'alt-decorative',
      checked: Boolean(node.attrs.decorative),
    });
    const status = el('p', { class: 'popover__status', 'aria-live': 'polite' });
    const update = () => {
      const missing = !decorative.checked && !alt.value.trim();
      status.textContent = missing
        ? '⚠ Alt text missing'
        : alt.value.length > 125
          ? `⚠ ${alt.value.length} characters: keep it under 125`
          : '✓ Looks good';
      status.dataset.state = missing || alt.value.length > 125 ? 'warn' : 'good';
    };
    const save = () => {
      if (pos === null) return;
      const tr = editor.state.tr.setNodeMarkup(pos, undefined, {
        ...node.attrs,
        alt: alt.value.trim(),
        decorative: decorative.checked && !alt.value.trim(),
      });
      editor.view.dispatch(tr);
      close();
      editor.commands.focus();
    };
    alt.addEventListener('input', update);
    decorative.addEventListener('change', update);
    alt.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') save();
      if (e.key === 'Escape') close();
    });
    panel.append(
      el('p', { class: 'popover__title' }, 'Image details'),
      el('p', { class: 'popover__file' }, 'File: ', el('code', {}, name)),
      el('label', { for: 'alt-input' }, 'Alt text'),
      alt,
      el('label', { class: 'check' }, decorative, ' Decorative image (no alt text needed)'),
      status,
      el(
        'div',
        { class: 'popover__actions' },
        el('button', { type: 'button', class: 'btn btn--ghost', onclick: close }, 'Cancel'),
        el('button', { type: 'button', class: 'btn btn--primary', onclick: save }, 'Save'),
      ),
    );
    update();
    const dom = editor.view.nodeDOM(at);
    const rect = dom?.getBoundingClientRect?.();
    const hostRect = host.getBoundingClientRect();
    panel.style.top = `${Math.max(8, (rect ? rect.bottom : hostRect.top + 40) - hostRect.top + 8)}px`;
    panel.hidden = false;
    alt.focus();
  };

  editor.view.dom.addEventListener('click', (e) => {
    const wrap = e.target.closest?.('.ed-image');
    if (!wrap) return;
    const at = editor.view.posAtDOM(wrap, 0);
    const resolved = editor.state.doc.nodeAt(at)?.type.name === 'image' ? at : at - 1;
    editor.view.dispatch(
      editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, resolved)),
    );
    open(resolved);
  });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && !panel.hidden && close());
  return { open, close };
}

/** Link popover: add, edit or remove a link on the selection. */
export function setupLinkPrompt(editor, host) {
  const panel = el('div', {
    class: 'popover popover--link',
    role: 'dialog',
    'aria-label': 'Link',
    hidden: true,
  });
  host.appendChild(panel);
  const open = () => {
    clear(panel);
    const current = editor.getAttributes('link').href || '';
    const input = el('input', {
      type: 'url',
      id: 'link-input',
      value: current,
      placeholder: 'https://… or /page',
    });
    const apply = () => {
      const href = input.value.trim();
      const chain = editor.chain().focus().extendMarkRange('link');
      (href ? chain.setLink({ href }) : chain.unsetLink()).run();
      panel.hidden = true;
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') apply();
      if (e.key === 'Escape') panel.hidden = true;
    });
    panel.append(
      el('label', { for: 'link-input' }, 'Link address'),
      input,
      el(
        'div',
        { class: 'popover__actions' },
        current
          ? el(
              'button',
              {
                type: 'button',
                class: 'btn btn--ghost',
                onclick: () => {
                  editor.chain().focus().extendMarkRange('link').unsetLink().run();
                  panel.hidden = true;
                },
              },
              'Remove link',
            )
          : null,
        el('button', { type: 'button', class: 'btn btn--primary', onclick: apply }, 'Apply'),
      ),
    );
    panel.style.top = '56px';
    panel.hidden = false;
    input.focus();
  };
  return { open };
}

/**
 * Spelling popover: click an underlined word to see suggestions, replace it,
 * or add it to "my words".
 * @param {{suggestionsFor: (word: string) => string[], onAdd: (word: string) => void}} hooks
 */
export function setupSpellPopover(editor, host, hooks) {
  const panel = el('div', {
    class: 'popover popover--spell',
    role: 'dialog',
    'aria-label': 'Spelling',
    hidden: true,
  });
  host.appendChild(panel);
  const close = () => {
    panel.hidden = true;
  };

  const open = ({ from, to, word }) => {
    clear(panel);
    const replace = (text) => {
      // Keep the capital letter the user typed.
      const out = /^[A-Z]/.test(word) ? text[0].toUpperCase() + text.slice(1) : text;
      editor.chain().focus().insertContentAt({ from, to }, out).run();
      close();
    };
    const suggestions = hooks.suggestionsFor(word).slice(0, 3);
    panel.append(
      el('p', { class: 'popover__title' }, `“${word}” isn’t recognised`),
      suggestions.length
        ? el(
            'div',
            { class: 'popover__suggest' },
            ...suggestions.map((s) =>
              el(
                'button',
                { type: 'button', class: 'btn btn--small', onclick: () => replace(s) },
                s,
              ),
            ),
          )
        : el('p', { class: 'popover__file' }, 'No suggestions.'),
      el(
        'div',
        { class: 'popover__actions' },
        el(
          'button',
          { type: 'button', class: 'btn btn--ghost btn--small', onclick: close },
          'Close',
        ),
        el(
          'button',
          {
            type: 'button',
            class: 'btn btn--ghost btn--small',
            onclick: () => {
              hooks.onAdd(word);
              close();
            },
          },
          'Add to my words',
        ),
      ),
    );
    const hostRect = host.getBoundingClientRect();
    let bottom = hostRect.top + 40;
    try {
      bottom = editor.view.coordsAtPos(from).bottom;
    } catch {
      /* no layout (tests) */
    }
    panel.style.top = `${Math.max(8, bottom - hostRect.top + 6)}px`;
    panel.hidden = false;
  };

  document.addEventListener('keydown', (e) => e.key === 'Escape' && !panel.hidden && close());
  document.addEventListener('mousedown', (e) => {
    if (!panel.hidden && !panel.contains(e.target) && !e.target.closest?.('.spell-err')) close();
  });
  return { open, close };
}

/** Readability popover: click a marked sentence to see what is wrong and how to fix it. */
export function setupReadPopover(editor, host) {
  const panel = el('div', {
    class: 'popover popover--spell',
    role: 'dialog',
    'aria-label': 'Readability',
    hidden: true,
  });
  host.appendChild(panel);
  const close = () => {
    panel.hidden = true;
  };
  const open = ({ from, title, tip, source, onShowCheck }) => {
    clear(panel);
    panel.append(
      el('p', { class: 'popover__title' }, title),
      el('p', { class: 'popover__file' }, tip),
      source
        ? el(
            'a',
            { href: source, target: '_blank', rel: 'noopener noreferrer', class: 'popover__ref' },
            'Why it matters ↗',
          )
        : null,
      el(
        'div',
        { class: 'popover__actions' },
        onShowCheck
          ? el(
              'button',
              {
                type: 'button',
                class: 'btn btn--ghost btn--small',
                onclick: () => {
                  close();
                  onShowCheck();
                },
              },
              'See the check',
            )
          : null,
        el(
          'button',
          { type: 'button', class: 'btn btn--ghost btn--small', onclick: close },
          'Got it',
        ),
      ),
    );
    const hostRect = host.getBoundingClientRect();
    let bottom = hostRect.top + 40;
    try {
      bottom = editor.view.coordsAtPos(from).bottom;
    } catch {
      /* no layout (tests) */
    }
    panel.style.top = `${Math.max(8, bottom - hostRect.top + 6)}px`;
    panel.hidden = false;
  };
  document.addEventListener('keydown', (e) => e.key === 'Escape' && !panel.hidden && close());
  document.addEventListener('mousedown', (e) => {
    if (!panel.hidden && !panel.contains(e.target) && !e.target.closest?.('.read-mark')) close();
  });
  return { open, close };
}
