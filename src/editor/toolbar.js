import { el } from '../ui/dom.js';

/** Small formatting toolbar (SPEC 5.1). */
export function createToolbar(container, editor, { onLink }) {
  const buttons = [
    {
      label: 'P',
      title: 'Paragraph',
      run: (c) => c.setParagraph(),
      active: () => editor.isActive('paragraph'),
    },
    {
      label: 'H1',
      title: 'Heading 1',
      run: (c) => c.toggleHeading({ level: 1 }),
      active: () => editor.isActive('heading', { level: 1 }),
    },
    {
      label: 'H2',
      title: 'Heading 2',
      run: (c) => c.toggleHeading({ level: 2 }),
      active: () => editor.isActive('heading', { level: 2 }),
    },
    {
      label: 'H3',
      title: 'Heading 3',
      run: (c) => c.toggleHeading({ level: 3 }),
      active: () => editor.isActive('heading', { level: 3 }),
    },
    'sep',
    {
      label: 'B',
      title: 'Bold',
      cls: 'tb-bold',
      run: (c) => c.toggleBold(),
      active: () => editor.isActive('bold'),
    },
    {
      label: 'I',
      title: 'Italic',
      cls: 'tb-italic',
      run: (c) => c.toggleItalic(),
      active: () => editor.isActive('italic'),
    },
    {
      label: '•',
      title: 'Bulleted list',
      run: (c) => c.toggleBulletList(),
      active: () => editor.isActive('bulletList'),
    },
    {
      label: '1.',
      title: 'Numbered list',
      run: (c) => c.toggleOrderedList(),
      active: () => editor.isActive('orderedList'),
    },
    { label: '🔗', title: 'Link', run: null, active: () => editor.isActive('link') },
    'sep',
    { label: '↶', title: 'Undo', run: (c) => c.undo() },
    { label: '↷', title: 'Redo', run: (c) => c.redo() },
    { label: 'Clear', title: 'Clear formatting', run: (c) => c.unsetAllMarks().clearNodes() },
  ];
  const nodes = [];
  for (const b of buttons) {
    if (b === 'sep') {
      container.appendChild(el('span', { class: 'tb-sep', 'aria-hidden': 'true' }));
      continue;
    }
    const btn = el('button', {
      type: 'button',
      class: `tb-btn ${b.cls || ''}`,
      title: b.title,
      'aria-label': spokenName(b),
      'aria-pressed': b.active ? 'false' : null,
      onmousedown: (e) => e.preventDefault(),
      onclick: () => (b.run ? b.run(editor.chain().focus()).run() : onLink()),
      text: b.label,
    });
    container.appendChild(btn);
    nodes.push([btn, b]);
  }
  const refresh = () => {
    for (const [btn, b] of nodes)
      if (b.active) btn.setAttribute('aria-pressed', String(Boolean(b.active())));
  };
  editor.on('selectionUpdate', refresh);
  editor.on('transaction', refresh);
  refresh();
}

// Spoken names start with the visible text (WCAG 2.5.3 Label in Name), so voice
// users can say "click H1". Symbols (•, ↶) just use the description.
function spokenName({ label, title }) {
  if (!/^[A-Za-z0-9]+\.?$/.test(label)) return title;
  if (title.toLowerCase().startsWith(label.toLowerCase())) return title;
  return label.endsWith('.') ? `${label} ${title}` : `${label}, ${title}`;
}
