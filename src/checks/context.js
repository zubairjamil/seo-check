import { extractContent } from '../parse/extract.js';
import { buildTextModel } from '../text/model.js';
import { detectLanguage, scriptCounts } from '../lang/detect.js';
import { createMatcher, parseKeywordList } from '../text/keyword.js';
import { presetFor } from '../presets.js';
import { computeQuality } from '../quality/quality.js';

/**
 * Normalise the raw inputs from the UI.
 * @param {object} raw
 */
export function normalizeInputs(raw = {}) {
  const num = Number(raw.benchmark);
  return {
    contentType: raw.contentType || 'blog',
    pillar: Boolean(raw.pillar),
    keyword: String(raw.keyword || '').trim(),
    secondary: Array.isArray(raw.secondary)
      ? raw.secondary.slice(0, 4)
      : parseKeywordList(raw.secondary),
    relatedTerms: String(raw.relatedTerms || '')
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean),
    benchmark: Number.isFinite(num) && num > 0 ? Math.round(num) : null,
    title: String(raw.title || '').trim(),
    metaDescription: String(raw.metaDescription || '').trim(),
    url: String(raw.url || '').trim(),
    language: raw.language || 'auto',
    htmlLang: raw.htmlLang || '',
    pageH1: Array.isArray(raw.pageH1) ? raw.pageH1 : [],
    keywordSeenOn: raw.keywordSeenOn || null,
    now: raw.now ? new Date(raw.now) : new Date(),
  };
}

/** Parse a page URL; null when missing or invalid. */
export function parseUrl(value) {
  if (!value) return null;
  try {
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
    const u = new URL(withScheme);
    return /^https?:$/.test(u.protocol) ? u : null;
  } catch {
    return null;
  }
}

/** Dominant script of a string: 'latin' | 'arabic' | 'devanagari' | 'other' | null. */
export function dominantScript(text) {
  const counts = scriptCounts(text);
  const [name, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return n > 0 ? name : null;
}

/**
 * Everything a check needs, computed once per analysis.
 * @param {object} doc  editor JSON
 * @param {object} rawInputs
 * @param {{speller?: object, grammar?: object}} [tools]  writing-quality engines (worker only)
 */
export function buildContext(doc, rawInputs, tools = {}) {
  const inputs = normalizeInputs(rawInputs);
  const content = extractContent(doc);
  const text = buildTextModel(content);
  const language = detectLanguage(text.text, {
    override: inputs.language,
    htmlLang: inputs.htmlLang,
  });
  const opts = { isEnglish: language.isEnglish };
  const keyword = inputs.keyword ? createMatcher(inputs.keyword, opts) : null;
  const secondary = inputs.secondary.map((k) => createMatcher(k, opts));
  const preset = presetFor(inputs.contentType, inputs.pillar);
  const url = parseUrl(inputs.url);

  const keywordUses = keyword
    ? text.proseBlocks.reduce((n, { block }) => n + keyword.forms(block.proseText).count, 0)
    : 0;

  const links = content.links.filter((l) => !l.inToc);
  const images = content.images.filter((i) => !i.inToc);
  const media = images.length + content.videos.length;

  const ctx = {
    inputs,
    content,
    text,
    language,
    keyword: keyword && !keyword.isEmpty ? keyword : null,
    secondary: secondary.filter((m) => !m.isEmpty),
    preset,
    url,
    links,
    images,
    media,
    keywordUses,
    density: text.wordCount ? (keywordUses / text.wordCount) * 100 : 0,
    now: inputs.now,
  };
  ctx.quality = computeQuality(ctx, tools);
  return ctx;
}
