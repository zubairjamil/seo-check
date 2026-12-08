import { describe, it, expect } from 'vitest';
import { analyze } from '../../src/analyze.js';

describe('analyze (phase 1 stub)', () => {
  it('returns an Analysis object for an empty doc', () => {
    const a = analyze({ type: 'doc', content: [] }, { keyword: 'x' });
    expect(a.version).toBe(1);
    expect(a.checks).toEqual([]);
    expect(a.inputs.keyword).toBe('x');
  });
  it('tolerates a missing doc', () => {
    expect(analyze(undefined).stats.blocks).toBe(0);
  });
});
