import { Node, Extension, mergeAttributes } from '@tiptap/core';
import Image from '@tiptap/extension-image';
import { videoProvider } from '../parse/domToDoc.js';

const MAX_DATA_URL = Math.ceil(2 * 1024 * 1024 * 1.37); // 2 MB of image data, base64-encoded
const SAFE_IMG = /^(https?:|blob:|file:|\/|\.\/|\.\.\/|[^:]+$)/i;
const DATA_IMG = /^data:image\//i;

/** Is an image src allowed in the editor (SPEC 5.1)? */
export function allowedImageSrc(src) {
  if (!src) return false;
  if (DATA_IMG.test(src)) return src.length <= MAX_DATA_URL;
  return SAFE_IMG.test(src.trim());
}

/**
 * Inline images (Google Docs and Word put images inside paragraphs), plus
 * `decorative` and `filename` attributes. file:// and failed images show a
 * placeholder card but still count as images.
 */
export const ImageX = Image.extend({
  inline: true,
  group: 'inline',
  draggable: true,
  addAttributes() {
    return {
      ...this.parent?.(),
      decorative: {
        default: false,
        parseHTML: (el) =>
          el.getAttribute('alt') === '' && /presentation|none/i.test(el.getAttribute('role') || ''),
        renderHTML: (attrs) => (attrs.decorative ? { role: 'presentation' } : {}),
      },
      filename: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-filename'),
        renderHTML: (attrs) => (attrs.filename ? { 'data-filename': attrs.filename } : {}),
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'img[src]',
        getAttrs: (el) => (allowedImageSrc(el.getAttribute('src')) ? null : false),
      },
    ];
  },
  addNodeView() {
    return ({ node }) => {
      const wrap = document.createElement('span');
      wrap.className = 'ed-image';
      wrap.contentEditable = 'false';
      const render = (n) => {
        while (wrap.firstChild) wrap.removeChild(wrap.firstChild);
        const src = n.attrs.src || '';
        const missingAlt = !n.attrs.decorative && !(n.attrs.alt || '').trim();
        wrap.classList.toggle('ed-image--no-alt', missingAlt);
        const placeholder = (why) => {
          const card = document.createElement('span');
          card.className = 'ed-image__placeholder';
          card.textContent = why + (n.attrs.alt ? ` · ${n.attrs.alt}` : '');
          return card;
        };
        if (/^file:/i.test(src))
          wrap.appendChild(placeholder('Image from Word: re-insert to preview'));
        else if (!/^(https?:|data:image\/|blob:)/i.test(src.trim()))
          // A relative or unknown address: don't load it (it could point anywhere
          // on this site). It still counts as an image in the checks.
          wrap.appendChild(placeholder('Image address is incomplete, so it isn’t shown'));
        else {
          const img = document.createElement('img');
          img.src = src;
          img.alt = n.attrs.alt || '';
          img.loading = 'lazy';
          img.decoding = 'async';
          img.referrerPolicy = 'no-referrer';
          // An image without an intrinsic size (an SVG with only a viewBox)
          // collapses to 0 px inside the inline wrapper; give it a width.
          img.addEventListener(
            'load',
            () => {
              if (img.clientWidth === 0) img.style.width = `${img.naturalWidth || 300}px`;
            },
            { once: true },
          );
          img.addEventListener(
            'error',
            () => img.replaceWith(placeholder('Image can’t be shown here')),
            { once: true },
          );
          wrap.appendChild(img);
        }
        if (missingAlt) {
          const badge = document.createElement('span');
          badge.className = 'ed-image__badge';
          badge.textContent = 'Alt text missing';
          wrap.appendChild(badge);
        }
      };
      render(node);
      return {
        dom: wrap,
        update: (updated) => {
          if (updated.type.name !== 'image') return false;
          render(updated);
          return true;
        },
      };
    };
  },
});

/** YouTube, Vimeo or <video>: stored as provider + URL, shown as a card, never as a live iframe. */
export const VideoEmbed = Node.create({
  name: 'videoEmbed',
  group: 'block',
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      provider: {
        default: 'video',
        parseHTML: (el) => el.getAttribute('data-provider') || 'video',
      },
      url: { default: '', parseHTML: (el) => el.getAttribute('data-url') || '' },
    };
  },
  parseHTML() {
    return [
      { tag: 'div[data-video-embed]' },
      {
        tag: 'iframe[src]',
        getAttrs: (el) => {
          const src = el.getAttribute('src');
          const provider = videoProvider(src);
          return provider ? { provider, url: src } : false;
        },
      },
      {
        tag: 'video',
        getAttrs: (el) => ({
          provider: 'video',
          url: el.getAttribute('src') || el.querySelector('source')?.getAttribute('src') || '',
        }),
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes({
        'data-video-embed': '',
        'data-provider': HTMLAttributes.provider,
        'data-url': HTMLAttributes.url,
      }),
    ];
  },
  addNodeView() {
    return ({ node }) => {
      const card = document.createElement('div');
      card.className = 'ed-video';
      card.contentEditable = 'false';
      const label =
        { youtube: 'YouTube video', vimeo: 'Vimeo video' }[node.attrs.provider] || 'Video';
      const title = document.createElement('strong');
      title.textContent = `▶ ${label}`;
      const url = document.createElement('span');
      url.textContent = node.attrs.url;
      card.append(title, url);
      return { dom: card };
    };
  },
});

const TOC_HINT = /(^|[\s_-])(toc|ez-toc|rank-math-toc|lwptoc|table-of-contents)([\s_-]|$)/i;

/** Table-of-contents wrapper: any element whose class or id matches the TOC hint. */
export const TocBlock = Node.create({
  name: 'tocBlock',
  group: 'block',
  content: 'block+',
  defining: true,
  parseHTML() {
    return [
      { tag: '[data-toc]', priority: 60 },
      {
        tag: 'div, nav, section, aside',
        priority: 55,
        getAttrs: (el) =>
          TOC_HINT.test(el.id || '') || TOC_HINT.test(el.getAttribute('class') || '')
            ? null
            : false,
      },
    ];
  },
  renderHTML() {
    return ['div', { 'data-toc': '', class: 'ed-toc' }, 0];
  },
});

/** Keep heading ids (used for table-of-contents links). */
export const HeadingIds = Extension.create({
  name: 'headingIds',
  addGlobalAttributes() {
    return [
      {
        types: ['heading'],
        attributes: {
          id: {
            default: null,
            parseHTML: (el) => el.getAttribute('id') || null,
            renderHTML: (attrs) => (attrs.id ? { id: attrs.id } : {}),
          },
        },
      },
    ];
  },
});
