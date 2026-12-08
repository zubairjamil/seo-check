// Content-type targets (SPEC 5). `lower` is the word count below which
// content-length is bad; for types without one in the spec it is 50% of the target.
export const PRESETS = {
  blog: {
    label: 'Blog post',
    words: 1000,
    lower: 600,
    paragraphMax: 120,
    media: 4,
    titleCtr: true,
    numberInTitle: true,
  },
  pillar: {
    label: 'Pillar / guide',
    words: 2000,
    lower: 1200,
    paragraphMax: 120,
    media: 6,
    titleCtr: true,
    numberInTitle: true,
  },
  product: {
    label: 'Product page',
    words: 200,
    lower: 100,
    paragraphMax: 80,
    media: 3,
    titleCtr: false,
    numberInTitle: false,
  },
  landing: {
    label: 'Landing page',
    words: 400,
    lower: 200,
    paragraphMax: 80,
    media: 2,
    titleCtr: true,
    numberInTitle: false,
  },
  news: {
    label: 'News article',
    words: 400,
    lower: 200,
    paragraphMax: 80,
    media: 1,
    titleCtr: true,
    numberInTitle: false,
  },
};

export const CONTENT_TYPES = Object.keys(PRESETS);

/**
 * Preset for the inputs. Pillar mode raises the word-count and media targets
 * to the pillar preset (SPEC 5: "Raises the word-count target and requires a TOC").
 */
export function presetFor(contentType, pillar = false) {
  const base = PRESETS[contentType] || PRESETS.blog;
  if (!pillar || contentType === 'pillar')
    return { ...base, pillar: contentType === 'pillar' || pillar };
  const p = PRESETS.pillar;
  return {
    ...base,
    words: Math.max(base.words, p.words),
    lower: Math.max(base.lower, p.lower),
    media: Math.max(base.media, p.media),
    pillar: true,
  };
}
