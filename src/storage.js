// Draft autosave (SPEC 5.1): document + inputs in localStorage, always in try/catch.
const DRAFT_KEY = 'seo-checker:draft';
const PREFS_KEY = 'seo-checker:prefs';

function stripDataImages(node) {
  if (!node || typeof node !== 'object') return node;
  if (node.type === 'image' && /^data:/i.test(node.attrs?.src || '')) {
    return { ...node, attrs: { ...node.attrs, src: '', unsaved: true } };
  }
  return node.content ? { ...node, content: node.content.map(stripDataImages) } : node;
}

/**
 * Save the draft. Returns 'saved', 'saved-without-images' or 'failed'.
 * @param {{doc: object, inputs: object}} draft
 */
export function saveDraft(draft, storage = globalThis.localStorage) {
  const payload = { ...draft, savedAt: new Date().toISOString() };
  try {
    storage.setItem(DRAFT_KEY, JSON.stringify(payload));
    return 'saved';
  } catch {
    try {
      storage.setItem(
        DRAFT_KEY,
        JSON.stringify({ ...payload, doc: stripDataImages(payload.doc), imagesNotSaved: true }),
      );
      return 'saved-without-images';
    } catch {
      return 'failed';
    }
  }
}

export function loadDraft(storage = globalThis.localStorage) {
  try {
    const d = JSON.parse(storage.getItem(DRAFT_KEY) || 'null');
    return d && typeof d === 'object' && d.doc ? d : null;
  } catch {
    return null;
  }
}

export function clearDraft(storage = globalThis.localStorage) {
  try {
    storage.removeItem(DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

export function loadPrefs(storage = globalThis.localStorage) {
  try {
    return JSON.parse(storage.getItem(PREFS_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

export function savePrefs(prefs, storage = globalThis.localStorage) {
  try {
    storage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

/** "Clear my data": draft, prefs and keyword history. */
export function clearAllData(storage = globalThis.localStorage) {
  try {
    for (const key of Object.keys(storage))
      if (key.startsWith('seo-checker:')) storage.removeItem(key);
  } catch {
    /* ignore */
  }
}
