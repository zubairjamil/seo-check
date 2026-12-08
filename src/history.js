// Local keyword history (SPEC 7.2 kw-history), main thread only. "On this device only".
const KEY = 'seo-checker:keyword-history';

const norm = (k) =>
  String(k || '')
    .toLocaleLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

function read(storage) {
  try {
    const data = JSON.parse(storage.getItem(KEY) || '{}');
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

/** Date (ISO) this keyword was last analysed on this device, or null. */
export function keywordSeenOn(keyword, storage = globalThis.localStorage) {
  if (!storage || !norm(keyword)) return null;
  return read(storage)[norm(keyword)] || null;
}

/** Record that a keyword was analysed now. Returns the previous date, if any. */
export function rememberKeyword(keyword, storage = globalThis.localStorage, now = new Date()) {
  const k = norm(keyword);
  if (!storage || !k) return null;
  const data = read(storage);
  const previous = data[k] || null;
  data[k] = now.toISOString();
  try {
    storage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage full or blocked: history is optional.
  }
  return previous;
}

export function clearKeywordHistory(storage = globalThis.localStorage) {
  try {
    storage?.removeItem(KEY);
  } catch {
    // ignore
  }
}
