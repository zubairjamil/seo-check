import { readFileSync } from 'node:fs';
import { describe, it, expect, beforeAll } from 'vitest';
import { analyze } from '../../src/analyze.js';
import { buildContext } from '../../src/checks/context.js';
import { computeQuality, qualityCaps } from '../../src/quality/quality.js';
import { createGrammar } from '../../src/quality/grammar.js';
import { nodeSpeller } from '../helpers/speller.js';

// Writing quality (spelling, natural sentences, grammar).
const speller = nodeSpeller();
const para = (text) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
const doc = (...texts) => ({ type: 'doc', content: texts.map(para) });
const repeat = (text, n) => {
  const w = text.replace(/\.$/, '').split(' ');
  return Array.from({ length: n }, (_, i) => w[i % w.length]).join(' ') + '.';
};
const FILLER =
  ' The team will review the notes and share them with you in the morning so that we can plan the next steps together and keep the work on track for this week and the next one too.';
const unknownIn = (sentence, inputs = {}) => {
  const ctx = buildContext(
    doc(sentence + FILLER + FILLER),
    { language: 'en', ...inputs },
    { speller },
  );
  return computeQuality(ctx, { speller }).spelling.unknown;
};
const statusOf = (a, id) => a.checks.find((c) => c.id === id).status;

const GOOD_ARTICLE = [
  'Cold brew coffee is one of the easiest drinks you can make at home. You only need coarse coffee grounds, cold water, a large jar and a little patience. Because the coffee never touches hot water, the result tastes smooth and less bitter than a regular cup.',
  'Start by measuring one part coffee to four parts water. Stir the grounds gently so that every bit is wet, then cover the jar and leave it in the fridge for twelve to eighteen hours. A longer steep gives a stronger flavour, so taste it as you go and stop when you like it.',
  'When the coffee is ready, pour it through a fine strainer or a paper filter. This step takes a few minutes, but it keeps the drink clear and free of grit. What you have now is a concentrate, which means you should mix it with water or milk before you drink it.',
  'Most people use one part concentrate to one part water, although you can adjust the ratio to suit your taste. The concentrate keeps for about two weeks in a sealed bottle in the fridge. That makes it a handy way to have good coffee ready on busy mornings.',
  'If your cold brew tastes weak, use more coffee or let it steep for longer. If it tastes sour, the grounds may be too fine or the water may have been too warm. Small changes make a big difference, so change one thing at a time and keep notes on what works for you.',
];

describe('spelling (nspell, US + UK)', () => {
  it('finds typos and suggests corrections', () => {
    const u = unknownIn('Cold brew cofee is smoth and less bitterr.');
    expect(u.map((x) => x.word)).toEqual(['cofee', 'smoth', 'bitterr']);
    const all = u.flatMap((x) => x.suggestions);
    expect(all).toEqual(expect.arrayContaining(['coffee', 'smooth', 'bitter']));
  });
  it('accepts UK spelling', () => {
    expect(unknownIn('The colour of the coffee is optimised.')).toEqual([]);
  });
  it('accepts US spelling', () => {
    expect(unknownIn('The color of the coffee is optimized.')).toEqual([]);
  });
  it('never flags words of the focus keyword', () => {
    const u = unknownIn('We love the brewzilla grinder for coffee.', {
      keyword: 'brewzilla grinder',
    });
    expect(u.map((x) => x.word)).not.toContain('brewzilla');
  });
  it('skips brands, numbers, ALL-CAPS and custom web words', () => {
    expect(unknownIn('We use WordPress, SaaS tools and the iPhone15 at NASA.')).toEqual([]);
  });
  it('skips URLs, emails, mentions, hashtags and file names; curly apostrophes are fine', () => {
    expect(
      unknownIn(
        'Don’t email me at a.b@example.com, see https://example.com/page, photo.jpg, #seo or @bob.',
      ),
    ).toEqual([]);
  });
  it('words added with "Add to my words" stop being flagged', () => {
    const text = repeat('Blorp fnark zib wex qorm plint', 60);
    speller.setUserWords(['blorp', 'fnark', 'zib', 'wex', 'qorm', 'plint']);
    const a = analyze(doc(text), { language: 'en' }, { speller });
    speller.setUserWords([]);
    expect(statusOf(a, 'spelling')).toBe('good');
  });
});

describe('caps on the Readability score', () => {
  it('broken text: spelling bad, Readability capped at 20, spelling first in Fix these first', () => {
    const a = analyze(
      doc(repeat('Blorp fnark zib wex qorm plint', 60)),
      { language: 'en' },
      { speller },
    );
    expect(statusOf(a, 'spelling')).toBe('bad');
    expect(a.scores.readability.value).toBeLessThanOrEqual(20);
    expect(a.scores.readability.cap).toMatchObject({ max: 20, check: 'spelling' });
    expect(a.fixFirst[0].id).toBe('spelling');
  });
  it('real-word salad: natural-sentences bad, Readability at most 50', () => {
    const salad = repeat(
      'Coffee blue running quickly table jump green window happy river bright music chair cloud orange dance',
      60,
    );
    const a = analyze(doc(salad), { language: 'en' }, { speller });
    expect(statusOf(a, 'natural-sentences')).toBe('bad');
    expect(a.scores.readability.value).toBeLessThanOrEqual(50);
  });
  it('a well-written article: all checks good, no cap, Readability close to before', () => {
    const d = doc(...GOOD_ARTICLE);
    const before = analyze(d, { language: 'en' });
    const after = analyze(d, { language: 'en' }, { speller });
    expect(statusOf(after, 'spelling')).toBe('good');
    expect(statusOf(after, 'natural-sentences')).toBe('good');
    expect(after.scores.readability.cap).toBeNull();
    // The two new passing checks lift a good article a little (see the report for the numbers).
    expect(after.scores.readability.value).toBeGreaterThanOrEqual(before.scores.readability.value);
    expect(after.scores.readability.value - before.scores.readability.value).toBeLessThanOrEqual(8);
  });
  it('broken text also warns on the keyword check (SEO), without capping it', () => {
    const a = analyze(
      doc('Coffee ' + repeat('Blorp fnark zib wex qorm plint coffee', 60)),
      {
        language: 'en',
        keyword: 'coffee',
      },
      { speller },
    );
    const kw = a.checks.find((c) => c.id === 'kw-in-content');
    expect(kw.status).toBe('warn');
    expect(kw.msg).toMatch(/Text appears to be broken/);
  });
  it('the lowest cap wins', () => {
    const caps = qualityCaps({
      active: true,
      spelling: { unknownRate: 0.08 },
      natural: { wholeRatio: 0.1, flagged: [1, 2, 3] },
    });
    expect(caps.map((c) => c.max)).toEqual([50, 50, 60]);
  });
});

describe('when the checks are skipped', () => {
  it('Urdu: all three skipped, no cap', () => {
    const a = analyze(
      doc('یہ ایک بہت اچھا مضمون ہے جو آپ کی مدد کرے گا۔ '.repeat(10)),
      {},
      { speller },
    );
    for (const id of ['spelling', 'natural-sentences', 'grammar'])
      expect(statusOf(a, id)).toBe('skip');
    expect(a.scores.readability.cap).toBeNull();
  });
  it('fewer than 50 words: typos still listed (warning, no cap); other checks skipped', () => {
    const a = analyze(doc('Cold brew cofee is smoth.'), { language: 'en' }, { speller });
    const spelling = a.checks.find((c) => c.id === 'spelling');
    expect(spelling.status).toBe('warn');
    expect(spelling.msg).toContain('cofee');
    expect(spelling.details.unknown.map((u) => u.word)).toEqual(['cofee', 'smoth']);
    expect(statusOf(a, 'natural-sentences')).toBe('skip');
    expect(statusOf(a, 'grammar')).toBe('skip');
    expect(a.scores.readability.cap).toBeFalsy();
    // Typos always get a place in "Fix these first", even among bigger SEO fixes.
    expect(a.fixFirst.map((f) => f.id)).toContain('spelling');
    expect(a.fixFirst).toHaveLength(5);
    const clean = analyze(doc('Cold brew coffee is smooth.'), { language: 'en' }, { speller });
    expect(statusOf(clean, 'spelling')).toBe('good');
  });
});

describe('spelling switched off', () => {
  it('spelling is skipped as "off"; natural sentences still run; no spelling cap', () => {
    const broken = doc(repeat('Blorp fnark zib wex qorm plint', 60));
    const a = analyze(broken, { language: 'en' }, { speller, spelling: false });
    const s = a.checks.find((c) => c.id === 'spelling');
    expect(s.status).toBe('skip');
    expect(s.msg).toBe('Spelling check is off.');
    expect(statusOf(a, 'natural-sentences')).not.toBe('skip');
    expect(a.scores.readability.cap?.check).not.toBe('spelling');
  });
});

describe('grammar (Harper)', () => {
  const grammar = createGrammar();
  beforeAll(async () => {
    await grammar.load(
      readFileSync(
        new URL('../../node_modules/harper.js/dist/harper_wasm_slim_bg.wasm', import.meta.url),
      ),
    );
  }, 30_000);
  it('reports grammar issues, and no spelling issue for these words', async () => {
    const d = doc('You should of used a hour of time.' + FILLER + FILLER);
    const first = analyze(d, { language: 'en' }, { speller, grammar });
    expect(first.checks.find((c) => c.id === 'grammar').msg).toBe('Checking grammar…');
    await grammar.lint(first.quality.grammarSource, first.quality.dialect);
    const a = analyze(d, { language: 'en' }, { speller, grammar });
    const g = a.checks.find((c) => c.id === 'grammar');
    expect(g.details.issues.length).toBeGreaterThanOrEqual(2);
    expect(g.details.issues.map((i) => i.suggestion)).toEqual(
      expect.arrayContaining(['should have', 'an']),
    );
    expect(statusOf(a, 'spelling')).toBe('good');
  });
  it('typos are reported by spelling only, never twice', async () => {
    const d = doc('Cold brew cofee is smoth and less bitterr.' + FILLER + FILLER);
    const first = analyze(d, { language: 'en' }, { speller, grammar });
    await grammar.lint(first.quality.grammarSource, first.quality.dialect);
    const a = analyze(d, { language: 'en' }, { speller, grammar });
    const problems = a.checks.find((c) => c.id === 'grammar').details.issues.map((i) => i.problem);
    expect(problems.join(' ')).not.toMatch(/cofee|smoth|bitterr/);
  });
});
