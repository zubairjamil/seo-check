import { tokenize } from './words.js';
import { splitSentences } from './sentences.js';

// Text model (SPEC 6.4) built from the content model.

const SENTENCE_KINDS = new Set(['paragraph', 'listItem', 'quote']);
const PARAGRAPH_KINDS = new Set(['paragraph', 'quote']);

/**
 * @param {ReturnType<import('../parse/extract.js').extractContent>} content
 */
export function buildTextModel(content) {
  const blocks = content.blocks.filter((b) => !b.inToc && b.kind !== 'code');
  const counted = blocks.map((b) => ({ block: b, tokens: tokenize(b.proseText) }));
  const wordCount = counted.reduce((n, c) => n + c.tokens.length, 0);

  const sentences = [];
  const paragraphs = [];
  for (const { block, tokens } of counted) {
    if (SENTENCE_KINDS.has(block.kind)) {
      for (const s of splitSentences(block.proseText)) {
        sentences.push({ ...s, words: tokenize(s.text).length, block });
      }
    }
    if (PARAGRAPH_KINDS.has(block.kind) && tokens.length > 0) {
      paragraphs.push({ block, words: tokens.length, text: block.text });
    }
  }

  // Sections between consecutive H2–H6; the intro has heading null.
  const sections = [];
  let current = { heading: null, words: 0, from: 0 };
  for (const { block, tokens } of counted) {
    if (block.kind === 'heading' && block.level >= 2) {
      sections.push(current);
      current = { heading: block, words: 0, from: block.from };
    } else if (block.kind !== 'heading') current.words += tokens.length;
  }
  sections.push(current);

  return {
    wordCount,
    sentences,
    paragraphs,
    sections: sections.filter((s) => s.heading || s.words > 0),
    proseBlocks: counted,
    lead: leadText(counted, wordCount),
    text: counted.map((c) => c.block.proseText).join('\n'),
  };
}

/** Number of words in the "first 10%" window (SPEC 6.6). */
export function leadWordCount(total) {
  return Math.max(Math.ceil(total * 0.1), Math.min(300, total));
}

function leadText(counted, total) {
  const limit = leadWordCount(total);
  const parts = [];
  let used = 0;
  for (const { block, tokens } of counted) {
    if (used >= limit) break;
    if (!tokens.length) continue;
    const take = Math.min(tokens.length, limit - used);
    parts.push(block.proseText.slice(0, tokens[take - 1].end));
    used += take;
  }
  return { words: used, text: parts.join('\n') };
}
