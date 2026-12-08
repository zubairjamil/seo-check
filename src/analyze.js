import { buildContext } from './checks/context.js';
import { runChecks } from './checks/registry.js';
import { scoreAll, groupSummaries, fixFirst } from './score.js';
import { readingTime } from './text/words.js';
import { classifyLink } from './checks/helpers.js';

/**
 * analyze(doc, inputs) → Analysis. Pure function: no DOM, no I/O.
 * @param {object} doc  editor document as plain JSON (Tiptap/ProseMirror)
 * @param {object} rawInputs  see normalizeInputs in checks/context.js
 */
export function analyze(doc, rawInputs = {}) {
  const ctx = buildContext(doc, rawInputs);
  const checks = runChecks(ctx);
  const kinds = ctx.links.map((l) => classifyLink(l.href, ctx.url));

  return {
    version: 1,
    inputs: { ...ctx.inputs, now: ctx.now.toISOString() },
    language: ctx.language,
    preset: ctx.preset,
    stats: {
      words: ctx.text.wordCount,
      readingMinutes: readingTime(ctx.text.wordCount),
      sentences: ctx.text.sentences.length,
      paragraphs: ctx.text.paragraphs.length,
      headings: ctx.content.headings.length,
      links: ctx.links.length,
      internalLinks: kinds.filter((k) => k === 'internal').length,
      externalLinks: kinds.filter((k) => k === 'external').length,
      images: ctx.images.length,
      videos: ctx.content.videos.length,
      media: ctx.media,
      keywordUses: ctx.keywordUses,
      keywordDensity: Math.round(ctx.density * 100) / 100,
    },
    // Text Google might use as the snippet when there's no meta description.
    snippet: (ctx.text.paragraphs[0]?.text || '').replace(/\s+/g, ' ').trim().slice(0, 320),
    checks,
    groups: groupSummaries(checks),
    scores: scoreAll(checks, { hasKeyword: Boolean(ctx.keyword) }),
    fixFirst: fixFirst(checks),
  };
}
