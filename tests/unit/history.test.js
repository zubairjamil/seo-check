import { describe, it, expect } from 'vitest';
import { keywordSeenOn, rememberKeyword, clearKeywordHistory } from '../../src/history.js';

const memory = () => {
  const m = new Map();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, v),
    removeItem: (k) => m.delete(k),
  };
};

describe('keyword history (this device only)', () => {
  it('remembers keywords case-insensitively', () => {
    const s = memory();
    expect(rememberKeyword('Running  Shoes', s, new Date('2026-12-03T00:00:00Z'))).toBeNull();
    expect(keywordSeenOn('running shoes', s)).toBe('2026-12-03T00:00:00.000Z');
    expect(rememberKeyword('running shoes', s)).toBe('2026-12-03T00:00:00.000Z');
  });
  it('handles empty keywords, missing or broken storage', () => {
    expect(keywordSeenOn('', memory())).toBeNull();
    expect(keywordSeenOn('x', null)).toBeNull();
    expect(rememberKeyword('', memory())).toBeNull();
    const broken = {
      getItem: () => '{bad json',
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => {
        throw new Error('x');
      },
    };
    expect(keywordSeenOn('x', broken)).toBeNull();
    expect(rememberKeyword('x', broken)).toBeNull();
    expect(() => clearKeywordHistory(broken)).not.toThrow();
  });
  it('clears', () => {
    const s = memory();
    rememberKeyword('a', s);
    clearKeywordHistory(s);
    expect(keywordSeenOn('a', s)).toBeNull();
  });
});
