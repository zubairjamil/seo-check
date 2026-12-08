import { describe, it, expect } from 'vitest';
import { doc, p, check, status } from '../helpers/doc.js';

const en = doc(p('This is the guide to the best running shoes for you and your feet.'));
const kw = { keyword: 'running shoes' };

describe('kw-title-start', () => {
  it('first half good, second half warn, missing skip', () => {
    expect(status('kw-title-start', en, { ...kw, title: 'Running shoes: the full guide' })).toBe(
      'good',
    );
    expect(
      status('kw-title-start', en, {
        ...kw,
        title: 'The complete and honest guide to running shoes',
      }),
    ).toBe('warn');
    expect(status('kw-title-start', en, { ...kw, title: 'Trainers' })).toBe('skip');
  });
  it('is off for product pages', () => {
    expect(
      status('kw-title-start', en, { ...kw, title: 'Running shoes', contentType: 'product' }),
    ).toBe('skip');
  });
});

describe('title-width (pixel width, never bad)', () => {
  it('580 px fits, wider warns and shows the cut', () => {
    expect(check('title-width', en, { title: '—'.repeat(29) })).toMatchObject({
      status: 'good',
      value: 580,
    });
    const r = check('title-width', en, { title: '—'.repeat(29) + '.' });
    expect(r.status).toBe('warn');
    expect(r.msg).toMatch(/cuts titles/);
  });
  it('short titles warn', () => {
    expect(check('title-width', en, { title: 'Hi' }).msg).toMatch(/short/);
  });
  it('skips without a title', () => expect(status('title-width', en)).toBe('skip'));
});

describe('title-stale-year', () => {
  const s = (title) => status('title-stale-year', en, { title });
  it('earlier year warns; current year, none, or very old numbers are fine', () => {
    expect(s('Best shoes 2025')).toBe('warn');
    expect(s('Best shoes 1999')).toBe('warn');
    expect(s('Best shoes 2026')).toBe('good');
    expect(s('Best shoes')).toBe('good');
    expect(s('Model 1940 restored')).toBe('good');
    expect(s('Part 12025')).toBe('good');
  });
});

describe('title-kw-repeat (Google: no repeated words)', () => {
  it('once good, twice warn', () => {
    expect(status('title-kw-repeat', en, { ...kw, title: 'Running shoes guide' })).toBe('good');
    expect(
      status('title-kw-repeat', en, { ...kw, title: 'Running Shoes: best running shoe picks' }),
    ).toBe('warn');
  });
});

describe('title-script', () => {
  it('same script good, different script warns', () => {
    expect(status('title-script', en, { title: 'Running shoes' })).toBe('good');
    expect(check('title-script', en, { title: 'دوڑنے کے جوتے' }).msg).toMatch(
      /arabic script.*latin/,
    );
    expect(status('title-script', doc(), { title: 'x' })).toBe('skip');
  });
});

describe('number-in-title / power-word / title-sentiment', () => {
  it('number', () => {
    expect(status('number-in-title', en, { title: '7 ways to run' })).toBe('good');
    expect(status('number-in-title', en, { title: 'Ways to run' })).toBe('warn');
    expect(status('number-in-title', en, { title: 'Ways to run', contentType: 'news' })).toBe(
      'skip',
    );
    expect(status('number-in-title', en, { title: 'Ways to run', contentType: 'landing' })).toBe(
      'skip',
    );
  });
  it('power word (English only)', () => {
    expect(check('power-word', en, { title: 'A proven plan' }).msg).toMatch(/proven/);
    expect(status('power-word', en, { title: 'A plan' })).toBe('warn');
    expect(status('power-word', en, { title: 'A plan', language: 'ur' })).toBe('skip');
  });
  it('sentiment', () => {
    expect(status('title-sentiment', en, { title: 'Great shoes' })).toBe('good');
    expect(check('title-sentiment', en, { title: 'Worst shoes' }).msg).toMatch(/negative/);
    expect(status('title-sentiment', en, { title: 'Shoes' })).toBe('warn');
  });
  it('are tips with the CTR badge', () => {
    expect(check('power-word', en, { title: 'x' })).toMatchObject({
      tier: 'tip',
      evidence: 'ctr-heuristic',
    });
  });
});

describe('meta-width (never bad)', () => {
  it('skip, short, fits, cut off', () => {
    expect(status('meta-width', en)).toBe('skip');
    expect(status('meta-width', en, { metaDescription: 'Short one.' })).toBe('warn');
    expect(
      status('meta-width', en, {
        metaDescription: 'A clear summary of the guide to choosing running shoes for every runner.',
      }),
    ).toBe('good');
    expect(check('meta-width', en, { metaDescription: 'word '.repeat(60) }).msg).toMatch(/cut/);
  });
});
