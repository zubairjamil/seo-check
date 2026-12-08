import { Readability } from '@mozilla/readability';
import { countWords } from '../text/words.js';

// Main-content extraction for full pages (SPEC 6.2). Main thread only.

const CHROME_SELECTORS = [
  'header',
  'nav',
  'footer',
  'aside',
  'form',
  'script',
  'style',
  'noscript',
  '[role="navigation"]',
  '[role="banner"]',
  '[role="contentinfo"]',
  '[role="complementary"]',
].join(',');
const CHROME_HINT = /(sidebar|menu|comment|related|share|breadcrumb|cookie|newsletter)/i;

function paragraphWords(root) {
  let words = 0;
  for (const p of root.querySelectorAll('p')) words += countWords(p.textContent || '');
  return words;
}

function cleanBody(doc) {
  const body = doc.body.cloneNode(true);
  for (const el of [...body.querySelectorAll(CHROME_SELECTORS)]) el.remove();
  for (const el of [...body.querySelectorAll('[class],[id]')]) {
    if (!body.contains(el)) continue; // already removed with an ancestor
    const hint = `${el.getAttribute('class') || ''} ${el.id || ''}`;
    if (CHROME_HINT.test(hint) && !/^(BODY|MAIN|ARTICLE)$/.test(el.tagName)) el.remove();
  }
  return body;
}

/**
 * Pick the main content of a full page.
 * @param {Document} doc  inert document from DOMParser
 * @returns {{root: Element, source: 'article'|'main'|'readability'|'body', words: number,
 *   pageH1: string[]}}
 */
export function extractMainContent(doc) {
  const pageH1 = [...doc.querySelectorAll('h1')]
    .map((h) => (h.textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const done = (root, source) => ({
    root,
    source,
    words: countWords(root.textContent || ''),
    pageH1,
  });

  const articles = doc.querySelectorAll('article');
  if (articles.length === 1) return done(articles[0], 'article');
  const main = doc.querySelector('main, [role="main"]');
  if (main) return done(main, 'main');

  const pageWords = paragraphWords(doc.body || doc.documentElement);
  try {
    // Readability runs on a copy with menus, sidebars and footers already
    // removed, so it can't mistake a long sidebar for the article.
    const copy = doc.cloneNode(true);
    copy.body.replaceWith(cleanBody(copy));
    const parsed = new Readability(copy).parse();
    const Parser = doc.defaultView?.DOMParser || globalThis.DOMParser;
    if (parsed?.content && Parser) {
      const readable = new Parser().parseFromString(parsed.content, 'text/html').body;
      if (pageWords > 0 && paragraphWords(readable) >= 0.6 * pageWords) {
        return done(readable, 'readability');
      }
    }
  } catch {
    // Readability can throw on unusual documents: fall through to the body.
  }
  return done(cleanBody(doc), 'body');
}
