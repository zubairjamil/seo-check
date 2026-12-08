import { describe, it, expect } from 'vitest';
import { analyze } from '../../src/analyze.js';

const p = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });

describe('analyze (phase 2)', () => {
  it('returns stats, language and keyword uses for an editor document', () => {
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'Running shoes guide' }],
        },
        p('This is the guide to the best running shoe for you. Pick running shoes with care.'),
      ],
    };
    const a = analyze(doc, { keyword: 'running shoes' });
    expect(a.language.code).toBe('en');
    expect(a.stats).toMatchObject({
      words: 19,
      sentences: 2,
      paragraphs: 1,
      headings: 1,
      keywordUses: 3,
    });
    expect(a.stats.keywordDensity).toBeCloseTo((3 / 19) * 100);
  });
  it('handles an empty or missing doc', () => {
    expect(analyze(undefined).stats).toMatchObject({ words: 0, keywordUses: 0, keywordDensity: 0 });
  });
  it('uses the language override', () => {
    expect(analyze({ type: 'doc', content: [p('hello')] }, { language: 'ur' }).language.code).toBe(
      'ur',
    );
  });
});
