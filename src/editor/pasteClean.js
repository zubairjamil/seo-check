import { videoProvider } from '../parse/domToDoc.js';
import { allowedImageSrc } from './extensions.js';

// Source-specific paste fixes (SPEC 5.1). Runs on the inert document from
// DOMParser before the editor's schema applies the allow-list.

const BULLET_CHARS = /^[\s\u00a0]*([·•▪◦o§\-–*]|\d+[.)]|[a-zA-Z][.)]|[ivxlcIVXLC]+[.)])[\s\u00a0]*/;

/**
 * @param {string} html  clipboard text/html
 * @param {typeof DOMParser} [Parser]
 * @returns {{html: string, titleCandidate: string|null, droppedImages: number, source: string}}
 */
export function cleanPastedHtml(html, Parser = globalThis.DOMParser) {
  const doc = new Parser().parseFromString(String(html || ''), 'text/html');
  const body = doc.body;
  const source = detectSource(html, doc);

  removeJunk(doc);
  unwrapGoogleDocs(body);
  ariaHeadings(body, doc);
  const titleCandidate = findTitleCandidate(body);
  rebuildWordLists(body, doc);
  convertStyleMarks(body, doc);
  fixLinks(body);
  const droppedImages = fixImages(body);
  markVideos(body, doc);
  stripAttributes(body);

  return { html: body.innerHTML, titleCandidate, droppedImages, source };
}

export function detectSource(html, doc) {
  const s = String(html || '');
  if (/docs-internal-guid/.test(s)) return 'google-docs';
  if (/urn:schemas-microsoft-com:office|mso-|class="?Mso/i.test(s)) return 'word';
  if (/class="?notion-|data-block-id/.test(s)) return 'notion';
  if (/medium\.com|graf--|pw-post-body/.test(s)) return 'medium';
  if (doc.querySelector('[class*="wp-"]')) return 'wordpress';
  return 'web';
}

function removeJunk(doc) {
  // Comments (incl. Word's conditional comments), styles, scripts, Office tags.
  const walker = doc.createTreeWalker(doc, 128 /* SHOW_COMMENT */);
  const comments = [];
  while (walker.nextNode()) comments.push(walker.currentNode);
  for (const c of comments) c.remove();
  for (const el of [
    ...doc.querySelectorAll(
      'script, style, meta, link, title, noscript, template, object, embed, form, button, input, select, textarea, svg, math, canvas, audio',
    ),
  ])
    el.remove();
  for (const el of [...doc.body.querySelectorAll('*')]) {
    if (el.tagName.includes(':')) {
      // o:p, v:shape, w:sdt … keep their text/children (v:imagedata handled by fixImages)
      if (/^v:imagedata$/i.test(el.tagName)) continue;
      el.replaceWith(...el.childNodes);
    }
  }
}

function unwrapGoogleDocs(body) {
  for (const b of [...body.querySelectorAll('b[id^="docs-internal-guid"]')])
    b.replaceWith(...b.childNodes);
}

/** Word Online marks headings as <p role="heading" aria-level="N">. */
function ariaHeadings(body, doc) {
  for (const el of [...body.querySelectorAll('[role="heading"][aria-level]')]) {
    const level = Math.min(6, Math.max(1, Number(el.getAttribute('aria-level')) || 2));
    if (/^H[1-6]$/.test(el.tagName)) continue;
    const h = doc.createElement(`h${level}`);
    h.append(...el.childNodes);
    el.replaceWith(h);
  }
}

function fontSizePt(el) {
  const m = /font-size:\s*([\d.]+)(pt|px)/i.exec(el.getAttribute?.('style') || '');
  if (!m) return 0;
  return m[2].toLowerCase() === 'px' ? Number(m[1]) * 0.75 : Number(m[1]);
}

/** Google Docs "Title" style (or Word's MsoTitle) arrives as a big paragraph, not an H1. */
function findTitleCandidate(body) {
  if (body.querySelector('h1')) return null;
  const first = [...body.children].find((c) => (c.textContent || '').trim());
  if (!first || /^H[1-6]$/.test(first.tagName)) return null;
  const sizes = [first, ...first.querySelectorAll('span')].map(fontSizePt);
  const isTitle =
    Math.max(0, ...sizes) >= 20 || /MsoTitle/i.test(first.getAttribute('class') || '');
  return isTitle ? (first.textContent || '').replace(/\s+/g, ' ').trim() : null;
}

/** Word sends lists as paragraphs with mso-list styles and typed bullet characters. */
function rebuildWordLists(container, doc) {
  const isListPara = (el) =>
    el?.tagName === 'P' && /mso-list:\s*l\d+\s+level(\d)/i.test(el.getAttribute('style') || '');
  const levelOf = (el) => Number(/level(\d)/i.exec(el.getAttribute('style'))[1]);
  let el = container.firstElementChild;
  while (el) {
    if (!isListPara(el)) {
      if (el.firstElementChild && !/^(UL|OL|TABLE)$/.test(el.tagName)) rebuildWordLists(el, doc);
      el = el.nextElementSibling;
      continue;
    }
    const run = [];
    for (let cur = el; isListPara(cur); cur = cur.nextElementSibling) run.push(cur);
    const stack = [];
    let root = null;
    for (const para of run) {
      const level = levelOf(para);
      const ordered = /^\d+[.)]|^[a-zA-Z][.)]|^[ivxlc]+[.)]/i.test(stripMarker(para));
      while (stack.length > level) stack.pop();
      while (stack.length < level) {
        const list = doc.createElement(ordered ? 'ol' : 'ul');
        if (!root) root = list;
        else {
          const parent = stack[stack.length - 1];
          (parent.lastElementChild || parent).appendChild(list);
        }
        stack.push(list);
      }
      const li = doc.createElement('li');
      li.append(...para.childNodes);
      stack[stack.length - 1].appendChild(li);
    }
    run[0].before(root);
    for (const para of run) para.remove();
    el = root.nextElementSibling;
  }
}

/** Remove Word's typed bullet ("·", "1.") from the start of a list paragraph; return it. */
function stripMarker(para) {
  // Word wraps the marker in spans styled with mso-list:Ignore.
  const ignore = para.querySelector('[style*="mso-list:Ignore" i], [style*="mso-list: Ignore" i]');
  if (ignore) {
    const text = ignore.textContent || '';
    ignore.remove();
    return text.trim();
  }
  const first = firstTextNode(para);
  if (!first) return '';
  const m = BULLET_CHARS.exec(first.nodeValue);
  if (m) {
    first.nodeValue = first.nodeValue.slice(m[0].length);
    return m[1];
  }
  return '';
}

function firstTextNode(node) {
  for (const child of node.childNodes) {
    if (child.nodeType === 3 && child.nodeValue.trim()) return child;
    if (child.nodeType === 1) {
      const t = firstTextNode(child);
      if (t) return t;
    }
  }
  return null;
}

/** Google Docs marks bold/italic with styles on spans. */
function convertStyleMarks(body, doc) {
  for (const span of [...body.querySelectorAll('span[style]')]) {
    const style = span.getAttribute('style') || '';
    let node = span;
    const bold = /font-weight:\s*(bold|[6-9]00)/i.test(style);
    const italic = /font-style:\s*italic/i.test(style);
    if (!bold && !italic) continue;
    if (italic) {
      const em = doc.createElement('em');
      em.append(...node.childNodes);
      node.appendChild(em);
    }
    if (bold) {
      const strong = doc.createElement('strong');
      strong.append(...node.childNodes);
      node.appendChild(strong);
    }
  }
  // <b style="font-weight:normal"> is not bold.
  for (const b of [
    ...body.querySelectorAll('b[style*="font-weight:normal" i], b[style*="font-weight: normal" i]'),
  ]) {
    b.replaceWith(...b.childNodes);
  }
}

function fixLinks(body) {
  for (const a of [...body.querySelectorAll('a')]) {
    const href = (a.getAttribute('href') || '').trim();
    if (/^\s*(javascript|vbscript|data):/i.test(href)) {
      a.removeAttribute('href');
      continue;
    }
    // Google Docs wraps links: https://www.google.com/url?q=REAL&sa=D…
    const m = /^https?:\/\/(www\.)?google\.[a-z.]+\/url\?(.*)$/i.exec(href);
    if (m) {
      const q = new URLSearchParams(m[2]).get('q');
      if (q) a.setAttribute('href', q);
    }
  }
}

/** Returns how many images were dropped (data: images over 2 MB or unsafe src). */
function fixImages(body) {
  let dropped = 0;
  // Word VML images: <v:imagedata src="file:///…">
  for (const v of [...body.querySelectorAll('*')].filter((e) => /^v:imagedata$/i.test(e.tagName))) {
    const img = body.ownerDocument.createElement('img');
    img.setAttribute('src', v.getAttribute('src') || '');
    img.setAttribute('alt', v.getAttribute('o:title') || v.getAttribute('alt') || '');
    v.replaceWith(img);
  }
  for (const img of [...body.querySelectorAll('img')]) {
    const src = img.getAttribute('src') || '';
    if (!allowedImageSrc(src)) {
      img.remove();
      dropped++;
    }
  }
  return dropped;
}

function markVideos(body, doc) {
  for (const frame of [...body.querySelectorAll('iframe, video')]) {
    const src =
      frame.getAttribute('src') || frame.querySelector('source')?.getAttribute('src') || '';
    const provider = frame.tagName === 'VIDEO' ? 'video' : videoProvider(src);
    if (!provider) {
      frame.remove();
      continue;
    }
    const div = doc.createElement('div');
    div.setAttribute('data-video-embed', '');
    div.setAttribute('data-provider', provider);
    div.setAttribute('data-url', src);
    frame.replaceWith(div);
  }
}

const KEEP_ATTRS = new Set([
  'href',
  'rel',
  'target',
  'src',
  'alt',
  'title',
  'width',
  'height',
  'id',
  'colspan',
  'rowspan',
  'role',
  'data-video-embed',
  'data-provider',
  'data-url',
  'data-toc',
  'data-filename',
]);
const TOC_HINT = /(^|[\s_-])(toc|ez-toc|rank-math-toc|lwptoc|table-of-contents)([\s_-]|$)/i;

function stripAttributes(body) {
  for (const el of body.querySelectorAll('*')) {
    if (TOC_HINT.test(el.getAttribute('class') || '') || TOC_HINT.test(el.id || ''))
      el.setAttribute('data-toc', '');
    for (const attr of [...el.attributes]) {
      if (!KEEP_ATTRS.has(attr.name) || /^on/i.test(attr.name)) el.removeAttribute(attr.name);
    }
    if (el.tagName === 'SPAN' && !el.attributes.length) el.replaceWith(...el.childNodes);
  }
}
