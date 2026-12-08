// Result builders and small helpers shared by the checks.
export const good = (msg, extra = {}) => ({ status: 'good', msg, ...extra });
export const warn = (msg, tip, extra = {}) => ({ status: 'warn', msg, tip, ...extra });
export const bad = (msg, tip, extra = {}) => ({ status: 'bad', msg, tip, ...extra });
export const skip = (msg) => ({ status: 'skip', msg });

export const NO_KEYWORD = 'Add a focus keyword to run this check.';

export const fmt = (n) => Math.round(n).toLocaleString('en-US');
export const pct = (n) => `${Math.round(n * 100) / 100}%`;

/** Quote and shorten text for messages. */
export function quote(text, max = 60) {
  const t = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  return `“${t.length > max ? t.slice(0, max - 1) + '…' : t}”`;
}

/** List up to n items for a message. */
export function listUpTo(items, n = 5) {
  const shown = items.slice(0, n).join(', ');
  return items.length > n ? `${shown} and ${items.length - n} more` : shown;
}

/** Strip "www." for host comparison. */
const bareHost = (h) => h.toLowerCase().replace(/^www\./, '');

/**
 * Classify a link href.
 * @returns {'uncrawlable'|'anchor'|'other'|'internal'|'external'}
 */
export function classifyLink(href, pageUrl) {
  if (href === null || href === undefined) return 'uncrawlable';
  const h = String(href).trim();
  if (!h || h === '#' || /^javascript:/i.test(h)) return 'uncrawlable';
  if (h.startsWith('#')) return 'anchor';
  if (/^(mailto|tel|sms|ftp):/i.test(h)) return 'other';
  if (!/^([a-z][a-z0-9+.-]*:)?\/\//i.test(h)) return 'internal';
  try {
    const u = new URL(h.startsWith('//') ? `https:${h}` : h);
    if (pageUrl && bareHost(u.hostname) === bareHost(pageUrl.hostname)) return 'internal';
    return 'external';
  } catch {
    return 'uncrawlable';
  }
}

/** Highlight item for "Show me where". */
export const where = (node, label) => ({ from: node.from, to: node.to, label });
