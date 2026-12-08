// Editor document (ProseMirror/Tiptap JSON) → content model. Pure: no DOM.
// Every block, link and image carries its ProseMirror position (from/to) so the
// UI can highlight it in the editor ("Show me where", SPEC 5.1).

const TEXTBLOCKS = new Set(['paragraph', 'heading', 'codeBlock']);
const LEAF_SIZE_ONE = new Set(['image', 'hardBreak', 'horizontalRule', 'videoEmbed']);

/**
 * @typedef {{textStart: number, pmStart: number, length: number}} Segment
 * @typedef {{kind: 'heading'|'paragraph'|'listItem'|'quote'|'tableCell'|'code',
 *   level?: number, id?: string|null, text: string, proseText: string,
 *   from: number, to: number, segments: Segment[], inToc: boolean,
 *   imageCount: number}} Block
 */

/** Size of a node in ProseMirror positions. */
export function nodeSize(node) {
  if (!node) return 0;
  if (node.type === 'text') return (node.text || '').length;
  if (LEAF_SIZE_ONE.has(node.type) && !node.content) return 1;
  let size = 2;
  for (const child of node.content || []) size += nodeSize(child);
  return size;
}

/**
 * Build the content model from an editor document.
 * @param {{type: 'doc', content?: object[]}} doc
 */
export function extractContent(doc) {
  const model = {
    blocks: /** @type {Block[]} */ ([]),
    headings: [],
    images: [],
    videos: [],
    links: [],
    lists: 0,
    tables: [],
    tocBlocks: 0,
  };
  let pos = 0;
  for (const child of doc?.content || []) {
    visit(child, pos, { inList: false, inQuote: false, inTable: false, inToc: false }, model);
    pos += nodeSize(child);
  }
  model.links = mergeLinks(model.links);
  return model;
}

function visit(node, from, ctx, model) {
  const type = node.type;
  if (TEXTBLOCKS.has(type)) return visitTextblock(node, from, ctx, model);

  if (type === 'image') {
    model.images.push(imageRecord(node, from, ctx));
    return;
  }
  if (type === 'videoEmbed') {
    model.videos.push({
      provider: node.attrs?.provider || 'video',
      url: node.attrs?.url || '',
      from,
      to: from + 1,
    });
    return;
  }

  const next = { ...ctx };
  if (type === 'bulletList' || type === 'orderedList') {
    if (!ctx.inToc) model.lists++;
    next.inList = true;
  } else if (type === 'blockquote') next.inQuote = true;
  else if (type === 'table') {
    model.tables.push({
      hasHeader: containsType(node, 'tableHeader'),
      from,
      to: from + nodeSize(node),
    });
    next.inTable = true;
  } else if (type === 'tocBlock') {
    model.tocBlocks++;
    next.inToc = true;
  }

  let pos = from + 1;
  for (const child of node.content || []) {
    visit(child, pos, next, model);
    pos += nodeSize(child);
  }
}

function containsType(node, type) {
  if (node.type === type) return true;
  return (node.content || []).some((c) => containsType(c, type));
}

function blockKind(node, ctx) {
  if (node.type === 'heading') return 'heading';
  if (node.type === 'codeBlock') return 'code';
  if (ctx.inTable) return 'tableCell';
  if (ctx.inList) return 'listItem';
  if (ctx.inQuote) return 'quote';
  return 'paragraph';
}

function visitTextblock(node, from, ctx, model) {
  let text = '';
  let proseText = '';
  let pm = from + 1;
  const segments = [];
  let imageCount = 0;

  for (const inline of node.content || []) {
    if (inline.type === 'text') {
      const value = inline.text || '';
      const marks = inline.marks || [];
      segments.push({ textStart: text.length, pmStart: pm, length: value.length });
      const isCode = marks.some((m) => m.type === 'code');
      const link = marks.find((m) => m.type === 'link');
      if (link) {
        model.links.push({
          href: link.attrs?.href ?? null,
          rel: link.attrs?.rel || '',
          target: link.attrs?.target || '',
          text: value,
          from: pm,
          to: pm + value.length,
          inToc: ctx.inToc,
        });
      }
      text += value;
      proseText += isCode ? ' '.repeat(value.length) : value;
      pm += value.length;
    } else if (inline.type === 'hardBreak') {
      segments.push({ textStart: text.length, pmStart: pm, length: 1 });
      text += '\n';
      proseText += '\n';
      pm += 1;
    } else if (inline.type === 'image') {
      model.images.push(imageRecord(inline, pm, ctx));
      imageCount++;
      pm += 1;
    } else {
      pm += nodeSize(inline);
    }
  }

  const block = {
    kind: blockKind(node, ctx),
    text,
    proseText: node.type === 'codeBlock' ? '' : proseText,
    from,
    to: from + nodeSize(node),
    segments,
    inToc: ctx.inToc,
    imageCount,
  };
  if (node.type === 'heading') {
    block.level = Number(node.attrs?.level) || 2;
    block.id = node.attrs?.id || null;
    model.headings.push({
      level: block.level,
      id: block.id,
      text: text.trim(),
      from,
      to: block.to,
    });
  }
  model.blocks.push(block);
}

function imageRecord(node, from, ctx) {
  const a = node.attrs || {};
  const src = a.src || '';
  return {
    src,
    alt: a.alt ?? null,
    title: a.title || '',
    width: a.width ?? null,
    height: a.height ?? null,
    decorative: a.decorative === true,
    filename: a.filename || fileNameOf(src),
    from,
    to: from + 1,
    inToc: ctx.inToc,
  };
}

/** File name from an image URL ('' for data: and blob: URLs). */
export function fileNameOf(src) {
  if (!src || /^(data|blob):/i.test(src)) return '';
  const path = src.split(/[?#]/)[0];
  const name = path.slice(path.lastIndexOf('/') + 1);
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/** Adjacent text nodes with the same link mark form one link. */
function mergeLinks(links) {
  const out = [];
  for (const link of links) {
    const prev = out[out.length - 1];
    if (prev && prev.to === link.from && prev.href === link.href) {
      prev.text += link.text;
      prev.to = link.to;
    } else out.push({ ...link });
  }
  return out;
}

/** Map a character offset inside a block's text to a ProseMirror position. */
export function offsetToPos(block, offset) {
  for (const seg of block.segments) {
    if (offset >= seg.textStart && offset <= seg.textStart + seg.length) {
      return seg.pmStart + (offset - seg.textStart);
    }
  }
  return block.from + 1;
}
