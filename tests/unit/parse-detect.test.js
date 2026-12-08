import { describe, it, expect } from 'vitest';
import { detectInput } from '../../src/parse/detect.js';

describe('detectInput', () => {
  it('empty', () => expect(detectInput('  ').kind).toBe('empty'));
  it('HTML fragment', () =>
    expect(detectInput('<p>Hello</p>')).toEqual({ kind: 'html', fullPage: false }));
  it('full page', () => {
    expect(detectInput('<!DOCTYPE html><html><head><title>x</title></head></html>').fullPage).toBe(
      true,
    );
    expect(detectInput('<meta name="description" content="x"><p>a</p>').fullPage).toBe(true);
  });
  it('Markdown', () => {
    expect(detectInput('# Title\n\nText').kind).toBe('markdown');
    expect(detectInput('- one\n- two').kind).toBe('markdown');
    expect(detectInput('See [docs](https://x.com)').kind).toBe('markdown');
    expect(detectInput('| a | b |').kind).toBe('markdown');
  });
  it('plain text', () => expect(detectInput('Just words.\n\nMore words.').kind).toBe('text'));
  it('a "<" in prose is not HTML', () => expect(detectInput('3 < 5 and 7 > 2').kind).toBe('text'));
});
