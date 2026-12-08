import { describe, it, expect } from 'vitest';
import { textWidth, truncateToWidth, TITLE_FONT_PX, TITLE_MAX_PX } from '../../src/text/pixels.js';

describe('pixels', () => {
  it('uses Arial advance widths', () => {
    // "a" = 556/1000 em; at 20 px = 11.12 px
    expect(textWidth('a', 20)).toBeCloseTo(11.12);
    expect(textWidth('W', 20)).toBeCloseTo(18.88);
    expect(textWidth('il', 10)).toBeCloseTo(4.44);
  });
  it('accented letters use the base width', () => {
    expect(textWidth('é', 20)).toBeCloseTo(textWidth('e', 20));
  });
  it('CJK characters are full width', () => {
    expect(textWidth('漢', 20)).toBe(20);
  });
  it('combining marks are zero width', () => {
    expect(textWidth('é', 20)).toBeCloseTo(textWidth('e', 20));
  });
  it('handles empty text', () => {
    expect(textWidth('', 20)).toBe(0);
    expect(textWidth(null, 20)).toBe(0);
  });
  it('does not truncate text that fits', () => {
    const r = truncateToWidth('Short title', TITLE_FONT_PX, TITLE_MAX_PX);
    expect(r.truncated).toBe(false);
    expect(r.visible).toBe('Short title');
  });
  it('truncates at a word boundary with an ellipsis', () => {
    const long = 'The ultimate guide to choosing running shoes for every kind of runner in 2026';
    const r = truncateToWidth(long, TITLE_FONT_PX, TITLE_MAX_PX);
    expect(r.truncated).toBe(true);
    expect(r.visible.endsWith('...')).toBe(true);
    expect(textWidth(r.visible, TITLE_FONT_PX)).toBeLessThanOrEqual(TITLE_MAX_PX);
    expect(long.startsWith(r.visible.slice(0, -3))).toBe(true);
  });
  it('580 px fits, just over does not', () => {
    // 'm' at 20 px = 16.66 px; 34 of them = 566.44, 35 = 583.1
    expect(truncateToWidth('m'.repeat(34), 20, 580).truncated).toBe(false);
    expect(truncateToWidth('m'.repeat(35), 20, 580).truncated).toBe(true);
  });
});
