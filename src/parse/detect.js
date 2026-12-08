// Input detection (SPEC 6.1).
const HTML_TAG =
  /<\/?(p|div|span|h[1-6]|ul|ol|li|a|img|strong|em|b|i|br|hr|table|tr|td|th|article|main|section|header|footer|nav|body|html|blockquote|pre|code|figure|iframe|video)\b[^>]*>/i;
const FULL_PAGE = /<!doctype\s|<html[\s>]|<head[\s>]|<title[\s>]|<meta\s/i;
const MARKDOWN =
  /^(#{1,6}\s|\s*[-*+]\s|\s*\d+[.)]\s|>\s|```)|\[[^\]\n]+\]\([^)\s]+\)|!\[[^\]\n]*\]\([^)\s]+\)|^\|.+\|\s*$/m;

/**
 * @param {string} raw
 * @returns {{kind: 'html'|'markdown'|'text'|'empty', fullPage: boolean}}
 */
export function detectInput(raw) {
  const s = String(raw || '');
  if (!s.trim()) return { kind: 'empty', fullPage: false };
  if (HTML_TAG.test(s) || FULL_PAGE.test(s)) return { kind: 'html', fullPage: FULL_PAGE.test(s) };
  if (MARKDOWN.test(s)) return { kind: 'markdown', fullPage: false };
  return { kind: 'text', fullPage: false };
}
