import { good, warn, bad, quote, listUpTo, classifyLink, where } from './helpers.js';

const GROUP = 'Links and media';

// Lighthouse's own list (Google evidence) plus common phrases (best practice).
export const LIGHTHOUSE_GENERIC = [
  'click here',
  'click this',
  'go',
  'here',
  'this',
  'start',
  'right here',
  'more',
  'learn more',
];
export const EXTRA_GENERIC = [
  'read more',
  'continue',
  'continue reading',
  'click',
  'link',
  'this link',
  'this page',
  'see more',
  'find out more',
];
const GENERIC = new Set([...LIGHTHOUSE_GENERIC, ...EXTRA_GENERIC]);

const normalise = (t) =>
  t
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^[\s"'“”‘’(«»>›→.…:-]+|[\s"'“”‘’)«»<‹←.…:!-]+$/g, '');
const CAMERA_NAME = /^(img|image|dsc|dscn|dcim|pxl|photo|pic|wp-image|picture)[\s_-]*[\d_-]*$/i;
const TOOL_PREFIX =
  /^(screenshot|screen shot|captura|pasted-image|whatsapp image|untitled|unnamed)/i;
const HASH_OR_NUMBER = /^([0-9a-f]{12,}|[\d\s_-]+)$/i;

/** Is the image file name non-descriptive? */
export function isBadFilename(name) {
  const base = name.replace(/\.[a-z0-9]{2,5}$/i, '').trim();
  return !base || CAMERA_NAME.test(base) || TOOL_PREFIX.test(base) || HASH_OR_NUMBER.test(base);
}

export const linkChecks = [
  {
    id: 'crawlable-links',
    label: 'Links Google can follow',
    tier: 'important',
    evidence: 'google',
    source: 'links',
    appliesTo: (a) => a.links.length > 0,
    skipMsg: 'No links in the content.',
    run: ({ links, url }) => {
      const broken = links.filter((l) => classifyLink(l.href, url) === 'uncrawlable');
      if (!broken.length) return good('Every link has a real address.');
      return bad(
        `${broken.length} link${broken.length === 1 ? ' has' : 's have'} no real address (empty, “#” or javascript:): ${listUpTo(broken.map((l) => quote(l.text || '(no text)', 30)))}.`,
        'Give each link a real URL in its href. Google can only follow <a> links with an href.',
        {
          items: broken.map((l) => where(l, 'No real address')),
        },
      );
    },
  },
  {
    id: 'link-text',
    label: 'Descriptive link text',
    tier: 'recommended',
    evidence: 'google',
    source: 'linktext',
    appliesTo: (a) => a.links.length > 0,
    skipMsg: 'No links in the content.',
    run: ({ links }) => {
      const flagged = links.filter((l) => {
        const t = normalise(l.text || '');
        return !t || GENERIC.has(t) || /^(https?:\/\/|www\.)\S+$/.test(t);
      });
      if (!flagged.length) return good('All link text describes where the link goes.');
      const names = flagged.map((l) => (l.text.trim() ? quote(l.text, 40) : '(empty)'));
      return warn(
        `${flagged.length} link${flagged.length === 1 ? ' has' : 's have'} generic, empty or URL-only text: ${listUpTo(names)}.`,
        'Say where the link goes: “our running shoe guide” instead of “click here”.',
        {
          items: flagged.map((l) => where(l, 'Generic link text')),
        },
      );
    },
  },
  {
    id: 'image-alt',
    label: 'Images have alt text',
    tier: 'important',
    evidence: 'google',
    source: 'images',
    appliesTo: (a) => a.images.length > 0,
    skipMsg: 'No images in the content.',
    run: ({ images }) => {
      const missing = images.filter((i) => !i.decorative && !(i.alt && i.alt.trim()));
      if (!missing.length)
        return good(
          `All ${images.length} image${images.length === 1 ? ' has' : 's have'} alt text.`,
        );
      return bad(
        `${missing.length} of ${images.length} image${images.length === 1 ? '' : 's'} ${missing.length === 1 ? 'has' : 'have'} no alt text.`,
        'Describe each image in a short phrase. Google and screen readers use alt text to understand images.',
        {
          items: missing.map((i) => where(i, 'Alt text missing')),
        },
      );
    },
  },
  {
    id: 'alt-length',
    label: 'Alt text 125 characters or fewer',
    tier: 'tip',
    evidence: 'best-practice',
    source: 'images',
    appliesTo: (a) => a.images.some((i) => i.alt),
    skipMsg: 'No alt text to check.',
    run: ({ images }) => {
      const long = images.filter((i) => i.alt && i.alt.length > 125);
      return long.length
        ? warn(
            `${long.length} alt text${long.length === 1 ? ' is' : 's are'} over 125 characters.`,
            'Keep alt text short; screen readers may cut long text.',
            { items: long.map((i) => where(i, 'Long alt text')) },
          )
        : good('All alt text is 125 characters or fewer.');
    },
  },
  {
    id: 'image-filename',
    label: 'Descriptive image file names',
    tier: 'tip',
    evidence: 'google',
    source: 'images',
    appliesTo: (a) => a.images.some((i) => i.filename),
    skipMsg: 'No image file names to check.',
    run: ({ images }) => {
      const named = images.filter((i) => i.filename);
      const flagged = named.filter((i) => isBadFilename(i.filename));
      return flagged.length
        ? warn(
            `${flagged.length} image${flagged.length === 1 ? ' has' : 's have'} a non-descriptive file name: ${listUpTo(flagged.map((i) => i.filename))}.`,
            'Rename image files to describe them, e.g. “blue-trail-running-shoe.jpg”, before uploading.',
            { items: flagged.map((i) => where(i, 'File name')) },
          )
        : good('Image file names are descriptive.');
    },
  },
].map((c) => ({ ...c, group: GROUP, score: 'seo' }));
