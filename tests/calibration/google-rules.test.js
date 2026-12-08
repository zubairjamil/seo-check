import { describe, it, expect } from 'vitest';
import rules from './google-rules.json' with { type: 'json' };

// Phase 1: the reference itself is well-formed. Phase 3 adds a test that every
// check in the registry obeys the constraints of the rules that apply to it.
describe('Google calibration reference', () => {
  it('every rule cites a known source and quotes it', () => {
    for (const rule of rules.rules) {
      expect(rules.sources[rule.source], rule.id).toMatch(/^https:\/\//);
      expect(rule.quote.length, rule.id).toBeGreaterThan(20);
    }
  });
  it('rule ids are unique', () => {
    const ids = rules.rules.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
