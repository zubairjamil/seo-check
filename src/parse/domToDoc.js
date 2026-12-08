// DOM element → editor document JSON (same node names as the Tiptap schema).
// Runs on the main thread (needs a DOM). Used for full pages from the Source
// tab and in tests, so web pages and editor content share one analysis path.

const SKIP = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEMPLATE',
  'SVG',
  'CANVAS',
  'FORM',
  'BUTTON',
  'INPUT',
  'SELECT',
  'TEXTAREA',
  'OBJECT',
  'EMBED',
  'HEAD',
  'META',
  'LINK',
  'TITLE',
]);
const INLINE = new Set([
  'A',
  'ABBR',
  'B',
  'BDI',
  'BDO',
  'CITE',
  'CODE',
  'DATA',
  'DFN',
  'EM',
  'I',
  'KBD',
  'MARK',
  'Q',
  'S',
  'SAMP',
  'SMALL',
  'SPAN',
  'STRONG',
  'SUB',
  'SUP',
  'TIME',
  'U',
  'VAR',
  'BR',
  'IMG',
  'WBR',
  'FONT',
  'DEL',
  'INS',
  'LABEL',
  'PICTURE',
]);
const TOC_HINT = /(^|[\s_-])(toc|ez-toc|rank-math-toc|lwptoc|table-of-contents)([\s_-]|$)/i;
const SAFE_HREF = /^(https?:|mailto:|tel:|\/|\.|#|[^:]*$)/i;

/** Video providers recognised for videoEmbed nodes. */
export function videoProvider(url) {
  if (/youtube(-nocookie)?\.com|youtu\.be/i.test(url)) return 'youtube';
  if (/vimeo\.com/i.test(url)) return 'vimeo';
  return null;
}

/**
 * @param {Element} root
 * @returns {{type: 'doc', content: object[]}}
 */
export function domToDoc(root) {
  return { type: 'doc', content: blocksOf(root, false) };
}

function isTocElement(el) {
  return TOC_HINT.test(el.id || '') || TOC_HINT.test(el.getAttribute?.('class') || '');
}

function blocksOf(parent, pre) {
  const out = [];
  let inlineRun = [];
  const flush = () => {
    const content = trimInline(inlineRun);
    if (content.length) out.push({ type: 'paragraph', content });
    inlineRun = [];
  };

  for (const node of parent.childNodes) {
    if (node.nodeType === 3) {
      inlineRun.push(...inlineOf(node, [], pre));
      continue;
    }
    if (node.nodeType !== 1 || SKIP.has(node.tagName)) continue;
    if (INLINE.has(node.tagName)) {
      inlineRun.push(...inlineOf(node, [], pre));
      continue;
    }
    flush();
    out.push(...blockOf(node));
  }
  flush();
  return out;
}

function blockOf(el) {
  const tag = el.tagName;
  const heading = /^H([1-6])$/.exec(tag);
  if (heading) {
    const node = { type: 'heading', attrs: { level: Number(heading[1]), id: el.id || null } };
    const content = trimInline(inlineChildren(el, [], false));
    if (content.length) node.content = content;
    return [node];
  }
  if (tag === 'P') {
    const content = trimInline(inlineChildren(el, [], false));
    return [content.length ? { type: 'paragraph', content } : { type: 'paragraph' }];
  }
  if (tag === 'UL' || tag === 'OL') {
    const items = [...el.children]
      .filter((c) => c.tagName === 'LI')
      .map((li) => {
        const content = blocksOf(li, false);
        return { type: 'listItem', content: content.length ? content : [{ type: 'paragraph' }] };
      });
    if (!items.length) return [];
    const list = { type: tag === 'UL' ? 'bulletList' : 'orderedList', content: items };
    return isTocElement(el) ? [{ type: 'tocBlock', content: [list] }] : [list];
  }
  if (tag === 'BLOCKQUOTE') {
    const content = blocksOf(el, false);
    return content.length ? [{ type: 'blockquote', content }] : [];
  }
  if (tag === 'PRE') {
    const text = el.textContent || '';
    return [
      text ? { type: 'codeBlock', content: [{ type: 'text', text }] } : { type: 'codeBlock' },
    ];
  }
  if (tag === 'HR') return [{ type: 'horizontalRule' }];
  if (tag === 'TABLE') return tableOf(el);
  if (tag === 'IFRAME' || tag === 'VIDEO') {
    const src = el.getAttribute('src') || el.querySelector?.('source')?.getAttribute('src') || '';
    const provider = tag === 'VIDEO' ? 'video' : videoProvider(src);
    return provider ? [{ type: 'videoEmbed', attrs: { provider, url: src } }] : [];
  }
  const content = blocksOf(el, false);
  if (isTocElement(el) && content.length) return [{ type: 'tocBlock', content }];
  return content;
}

function tableOf(table) {
  const rows = [...table.querySelectorAll('tr')]
    .filter((tr) => tr.closest('table') === table)
    .map((tr) => ({
      type: 'tableRow',
      content: [...tr.children]
        .filter((c) => c.tagName === 'TD' || c.tagName === 'TH')
        .map((cell) => {
          const content = blocksOf(cell, false);
          return {
            type: cell.tagName === 'TH' ? 'tableHeader' : 'tableCell',
            content: content.length ? content : [{ type: 'paragraph' }],
          };
        }),
    }))
    .filter((r) => r.content.length);
  return rows.length ? [{ type: 'table', content: rows }] : [];
}

function inlineChildren(el, marks, pre) {
  const out = [];
  for (const child of el.childNodes) out.push(...inlineOf(child, marks, pre));
  return out;
}

function inlineOf(node, marks, pre) {
  if (node.nodeType === 3) {
    const text = pre ? node.nodeValue : node.nodeValue.replace(/\s+/g, ' ');
    return text ? [withMarks({ type: 'text', text }, marks)] : [];
  }
  if (node.nodeType !== 1 || SKIP.has(node.tagName)) return [];
  const tag = node.tagName;
  if (tag === 'BR') return [{ type: 'hardBreak' }];
  if (tag === 'IMG') {
    const attrs = {
      src: node.getAttribute('src') || '',
      alt: node.hasAttribute('alt') ? node.getAttribute('alt') : null,
      title: node.getAttribute('title') || null,
      width: node.getAttribute('width') || null,
      height: node.getAttribute('height') || null,
    };
    if (attrs.alt === '' && /presentation|none/i.test(node.getAttribute('role') || '')) {
      attrs.decorative = true;
    }
    return [{ type: 'image', attrs }];
  }
  let next = marks;
  if (tag === 'A') {
    const raw = node.getAttribute('href');
    const href = raw === null ? null : raw.trim();
    const attrs = {
      href: href !== null && SAFE_HREF.test(href) ? href : href === null ? null : '',
      rel: node.getAttribute('rel') || null,
      target: node.getAttribute('target') || null,
    };
    next = [...marks, { type: 'link', attrs }];
  } else if (tag === 'B' || tag === 'STRONG') next = [...marks, { type: 'bold' }];
  else if (tag === 'I' || tag === 'EM') next = [...marks, { type: 'italic' }];
  else if (tag === 'CODE') next = [...marks, { type: 'code' }];
  // Block elements nested in inline context (rare, invalid HTML): flatten.
  return inlineChildren(node, next, pre);
}

function withMarks(node, marks) {
  return marks.length ? { ...node, marks } : node;
}

/** Trim leading/trailing whitespace of an inline run and merge equal neighbours. */
function trimInline(nodes) {
  const out = [];
  for (const n of nodes) {
    const prev = out[out.length - 1];
    if (prev && prev.type === 'text' && n.type === 'text' && sameMarks(prev.marks, n.marks)) {
      prev.text = (prev.text + n.text).replace(/ {2,}/g, ' ');
    } else out.push(n.type === 'text' ? { ...n } : n);
  }
  if (out[0]?.type === 'text') out[0].text = out[0].text.replace(/^\s+/, '');
  const last = out[out.length - 1];
  if (last?.type === 'text') last.text = last.text.replace(/\s+$/, '');
  return out.filter((n) => n.type !== 'text' || n.text);
}

function sameMarks(a = [], b = []) {
  return JSON.stringify(a) === JSON.stringify(b);
}
