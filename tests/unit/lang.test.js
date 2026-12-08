import { describe, it, expect } from 'vitest';
import { detectLanguage, scriptCounts } from '../../src/lang/detect.js';
import { isStopword } from '../../src/lang/en/stopwords.js';

describe('language detection', () => {
  it('override wins', () => {
    expect(detectLanguage('Hello there', { override: 'ur', htmlLang: 'en' })).toMatchObject({
      code: 'ur',
      source: 'override',
      isEnglish: false,
    });
  });
  it('"auto" override is ignored', () => {
    expect(detectLanguage('This is the text', { override: 'auto' }).source).toBe('stopwords');
  });
  it('html lang comes next, region stripped', () => {
    expect(detectLanguage('یہ', { htmlLang: 'en-GB' })).toMatchObject({
      code: 'en',
      source: 'html-lang',
    });
  });
  it('detects English by stopwords', () => {
    expect(detectLanguage('This is a guide to the best running shoes for you.')).toMatchObject({
      code: 'en',
      isEnglish: true,
    });
  });
  it('Latin text without English stopwords is not English', () => {
    expect(detectLanguage('Zapatillas baratas rápidas cómodas ligeras').code).toBe('und');
  });
  it('detects Urdu, Arabic, Persian and Hindi by script', () => {
    expect(detectLanguage('یہ ایک اچھا مضمون ہے').code).toBe('ur');
    expect(detectLanguage('هذا مقال جيد جدا').code).toBe('ar');
    expect(detectLanguage('این یک مقاله خوب است گفت').code).toBe('fa');
    expect(detectLanguage('यह एक अच्छा लेख है').code).toBe('hi');
  });
  it('mixed text follows the dominant script', () => {
    expect(detectLanguage('SEO یہ ایک بہت اچھا مضمون ہے اور مفید ہے').code).toBe('ur');
  });
  it('other scripts are "und"', () => {
    expect(detectLanguage('これは日本語の文章です').code).toBe('und');
  });
  it('empty text defaults to English', () => {
    expect(detectLanguage('').source).toBe('default');
    expect(detectLanguage('123 456').source).toBe('default');
  });
  it('counts scripts', () => {
    expect(scriptCounts('ab یہ')).toMatchObject({ latin: 2, arabic: 2 });
  });
  it('stopwords', () => {
    expect(isStopword('The')).toBe(true);
    expect(isStopword('don’t')).toBe(true);
    expect(isStopword('shoes')).toBe(false);
  });
});
