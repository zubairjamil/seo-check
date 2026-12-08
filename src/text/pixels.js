// Display-width measurement for search previews (SPEC 5, 7.3).
// Google renders titles in Arial 20 px and descriptions in Arial 14 px. Many
// devices don't have Arial, so we use Arial's published advance widths
// (units per 1000 em, metrically identical to Helvetica) instead of canvas:
// the same text gets the same width on every device, in the worker too.

const ASCII_WIDTHS = {
  ' ': 278,
  '!': 278,
  '"': 355,
  '#': 556,
  $: 556,
  '%': 889,
  '&': 667,
  "'": 191,
  '(': 333,
  ')': 333,
  '*': 389,
  '+': 584,
  ',': 278,
  '-': 333,
  '.': 278,
  '/': 278,
  ':': 278,
  ';': 278,
  '<': 584,
  '=': 584,
  '>': 584,
  '?': 556,
  '@': 1015,
  '[': 278,
  '\\': 278,
  ']': 278,
  '^': 469,
  _: 556,
  '`': 333,
  '{': 334,
  '|': 260,
  '}': 334,
  '~': 584,
  A: 667,
  B: 667,
  C: 722,
  D: 722,
  E: 667,
  F: 611,
  G: 778,
  H: 722,
  I: 278,
  J: 500,
  K: 667,
  L: 556,
  M: 833,
  N: 722,
  O: 778,
  P: 667,
  Q: 778,
  R: 722,
  S: 667,
  T: 611,
  U: 722,
  V: 667,
  W: 944,
  X: 667,
  Y: 667,
  Z: 611,
  a: 556,
  b: 556,
  c: 500,
  d: 556,
  e: 556,
  f: 278,
  g: 556,
  h: 556,
  i: 222,
  j: 222,
  k: 500,
  l: 222,
  m: 833,
  n: 556,
  o: 556,
  p: 556,
  q: 556,
  r: 333,
  s: 500,
  t: 278,
  u: 556,
  v: 500,
  w: 722,
  x: 500,
  y: 500,
  z: 500,
};
for (let d = 0; d <= 9; d++) ASCII_WIDTHS[String(d)] = 556;

const EXTRA_WIDTHS = {
  '–': 556,
  '—': 1000,
  '‘': 222,
  '’': 222,
  '“': 333,
  '”': 333,
  '…': 1000,
  '•': 350,
  '·': 278,
  '«': 556,
  '»': 556,
  '€': 556,
  '£': 556,
  '©': 737,
  '®': 737,
  '™': 1000,
  '°': 400,
  '×': 584,
  '\u00a0': 278,
};

export const TITLE_FONT_PX = 20;
export const DESCRIPTION_FONT_PX = 14;
export const TITLE_MAX_PX = 580;
export const DESCRIPTION_MAX_PX_DESKTOP = 920;
export const DESCRIPTION_MAX_PX_MOBILE = 680;

function charWidth(ch) {
  if (ASCII_WIDTHS[ch] !== undefined) return ASCII_WIDTHS[ch];
  if (EXTRA_WIDTHS[ch] !== undefined) return EXTRA_WIDTHS[ch];
  // Accented Latin letters take the width of their base letter.
  const base = ch.normalize('NFD')[0];
  if (base !== ch && ASCII_WIDTHS[base] !== undefined) return ASCII_WIDTHS[base];
  if (/\p{M}/u.test(ch)) return 0;
  // CJK and other full-width characters.
  if (/[ᄀ-ᅟ⺀-꓏가-힣豈-﫿＀-｠]/u.test(ch)) return 1000;
  return 556; // Arabic, Devanagari and anything else: an average letter.
}

/**
 * Width of a string in pixels at a given font size.
 * @param {string} text
 * @param {number} fontPx
 */
export function textWidth(text, fontPx) {
  let units = 0;
  for (const ch of String(text || '')) units += charWidth(ch);
  return (units * fontPx) / 1000;
}

/**
 * Where text is cut to fit maxPx (with a trailing "..." as Google shows).
 * @returns {{width: number, truncated: boolean, visible: string}}
 */
export function truncateToWidth(text, fontPx, maxPx) {
  const str = String(text || '');
  const width = textWidth(str, fontPx);
  if (width <= maxPx) return { width, truncated: false, visible: str };
  const budget = maxPx - textWidth('...', fontPx);
  let used = 0;
  let cut = 0;
  const chars = [...str];
  for (; cut < chars.length; cut++) {
    const w = (charWidth(chars[cut]) * fontPx) / 1000;
    if (used + w > budget) break;
    used += w;
  }
  // Prefer to break at a word boundary, as Google does.
  let visible = chars.slice(0, cut).join('');
  const lastSpace = visible.lastIndexOf(' ');
  if (lastSpace > visible.length * 0.6) visible = visible.slice(0, lastSpace);
  return { width, truncated: true, visible: visible.trimEnd() + '...' };
}
