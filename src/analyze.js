import { readabilityMarks } from './quality/marks.js';
import { buildContext } from './checks/context.js';
import { runChecks } from './checks/registry.js';
import { scoreAll, groupSummaries, fixFirst } from './score.js';
import { qualityCaps } from './quality/quality.js';
import { readingTime } from './text/words.js';
import { classifyLink } from './checks/helpers.js';

/**
 * analyze(doc, inputs) → Analysis. Pure function: no DOM, no I/O.
 * @param {object} doc  editor document as plain JSON (Tiptap/ProseMirror)
 * @param {object} rawInputs  see normalizeInputs in checks/context.js
 * @param {{speller?: object, grammar?: object}} [tools]  writing-quality engines
 */
export function analyze(doc, rawInputs = {}, tools = {}) {
  const ctx = buildContext(doc, rawInputs, tools);
  const checks = runChecks(ctx);
  const caps = qualityCaps(ctx.quality);
  const q = ctx.quality;
  const kinds = ctx.links.map((l) => classifyLink(l.href, ctx.url));

  return {
    version: 1,
    // Each readability problem with its place, for the editor's marks.
    marks: readabilityMarks(ctx),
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
      unknownWordsPct:
        q.spelling && q.active ? Math.round(q.spelling.unknownRate * 1000) / 10 : null,
      grammarIssues: q.active && q.grammar.state === 'ready' ? q.grammar.issues.length : null,
    },
    quality: {
      active: q.active,
      grammarState: q.active ? q.grammar.state : null,
      grammarSource: q.active ? q.source : null,
      dialect: q.active ? q.spelling?.dialect || 'us' : null,
    },
    // Text Google might use as the snippet when there's no meta description.
    snippet: (ctx.text.paragraphs[0]?.text || '').replace(/\s+/g, ' ').trim().slice(0, 320),
    checks,
    groups: groupSummaries(checks),
    scores: scoreAll(checks, { hasKeyword: Boolean(ctx.keyword), caps }),
    fixFirst: fixFirst(checks, 5, caps),
  };
}
