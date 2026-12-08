import { extractContent } from './parse/extract.js';
import { buildTextModel } from './text/model.js';
import { detectLanguage } from './lang/detect.js';
import { createMatcher } from './text/keyword.js';
import { readingTime } from './text/words.js';

/**
 * analyze(doc, inputs) → Analysis. Pure function: no DOM, no I/O.
 * Phase 2: content, text model, language and keyword statistics.
 * Checks and scores arrive in phase 3.
 * @param {object} doc  editor document as plain JSON (Tiptap/ProseMirror)
 * @param {{keyword?: string, language?: string, htmlLang?: string, url?: string}} inputs
 */
export function analyze(doc, inputs = {}) {
  const content = extractContent(doc);
  const text = buildTextModel(content);
  const language = detectLanguage(text.text, {
    override: inputs.language,
    htmlLang: inputs.htmlLang,
  });
  const matcher = createMatcher(inputs.keyword || '', { isEnglish: language.isEnglish });
  const keywordUses = matcher.isEmpty
    ? 0
    : text.proseBlocks.reduce((n, { block }) => n + matcher.forms(block.proseText).count, 0);

  const links = content.links.filter((l) => !l.inToc);
  return {
    version: 1,
    inputs,
    language,
    stats: {
      words: text.wordCount,
      readingMinutes: readingTime(text.wordCount),
      sentences: text.sentences.length,
      paragraphs: text.paragraphs.length,
      headings: content.headings.length,
      links: links.length,
      images: content.images.length,
      videos: content.videos.length,
      keywordUses,
      keywordDensity: text.wordCount ? (keywordUses / text.wordCount) * 100 : 0,
    },
    checks: [],
    scores: { seo: null, readability: null },
  };
}
