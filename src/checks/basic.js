import { good, warn, bad, skip, fmt, quote, where } from './helpers.js';
import { isStopword } from '../lang/en/stopwords.js';
import { stemmer } from 'stemmer';
import { tokenize } from '../text/words.js';

const GROUP = 'Basic SEO';
const HALF_EMPTY_TITLE = /^\s*[|\-–—:·•»]+\s*\S/;

export const basicChecks = [
  {
    id: 'title-present',
    label: 'SEO title exists',
    tier: 'critical',
    evidence: 'google',
    source: 'title',
    run: ({ inputs }) => {
      const t = inputs.title;
      if (!t)
        return bad(
          'No SEO title.',
          'Add a title that describes this page. Google shows it as the headline in search results.',
        );
      if (HALF_EMPTY_TITLE.test(t)) {
        return bad(
          `The title starts with a separator: ${quote(t)}. Part of it is missing.`,
          'Write the page’s own title before the site name.',
        );
      }
      return good('The page has an SEO title.');
    },
  },
  {
    id: 'kw-in-title',
    label: 'Focus keyword in the SEO title',
    tier: 'critical',
    evidence: 'best-practice',
    source: 'rankmath',
    needsKeyword: true,
    run: ({ inputs, keyword }) => {
      if (!inputs.title)
        return bad(
          'There is no SEO title to check.',
          'Add a title that contains your focus keyword.',
        );
      if (keyword.exactCount(inputs.title) > 0)
        return good('The focus keyword is in the SEO title.');
      if (keyword.forms(inputs.title).count > 0)
        return good('A form of the focus keyword is in the SEO title.');
      return bad(
        'The focus keyword is not in the SEO title.',
        `Use “${keyword.keyword}” in your title, ideally near the start.`,
      );
    },
  },
  {
    id: 'meta-present',
    label: 'Meta description exists',
    tier: 'important',
    evidence: 'google',
    source: 'snippet',
    run: ({ inputs }) =>
      inputs.metaDescription
        ? good('The page has a meta description.')
        : bad(
            'No meta description, so Google will write its own snippet from your text.',
            'Write a short, specific summary of the page that would make someone click.',
          ),
  },
  {
    id: 'kw-in-meta',
    label: 'Focus keyword in the meta description',
    tier: 'important',
    evidence: 'best-practice',
    source: 'snippet',
    needsKeyword: true,
    run: ({ inputs, keyword }) => {
      if (!inputs.metaDescription) return skip('Add a meta description first.');
      if (
        keyword.exactCount(inputs.metaDescription) > 0 ||
        keyword.forms(inputs.metaDescription).count > 0
      ) {
        return good('The focus keyword is in the meta description.');
      }
      return bad(
        'The focus keyword is not in the meta description.',
        `Mention “${keyword.keyword}” naturally. Google bolds words that match the search.`,
      );
    },
  },
  {
    id: 'kw-in-url',
    label: 'Focus keyword in the URL',
    tier: 'recommended',
    evidence: 'best-practice',
    source: 'starter',
    needsKeyword: true,
    run: ({ url, keyword, language }) => {
      if (!url) return skip('Add the page URL to run this check.');
      let path = url.pathname;
      try {
        path = decodeURIComponent(path);
      } catch {
        /* keep the raw path */
      }
      const slugText = path.replace(/[-_/.+]+/g, ' ');
      const withoutStop = keyword.words.filter((w) => !isStop(w, language));
      const significant = withoutStop.length ? withoutStop : keyword.words;
      const found = significant.filter((w) => wordIn(slugText, w, language));
      if (found.length === significant.length) return good('The URL contains the focus keyword.');
      if (found.length > 0) {
        const missing = significant.filter((w) => !found.includes(w));
        return warn(
          `The URL has part of the focus keyword. Missing: ${missing.join(', ')}.`,
          'Use a short slug with the main words of your keyword. Google says this has only a small effect, so don’t change the URL of a published page just for this.',
        );
      }
      return bad(
        'The URL does not contain the focus keyword.',
        'For a new page, use a short slug with the keyword’s main words. Don’t change the URL of a published page just for this.',
      );
    },
  },
  {
    id: 'kw-first-10',
    label: 'Focus keyword at the beginning of the content',
    tier: 'important',
    evidence: 'best-practice',
    source: 'rankmath',
    needsKeyword: true,
    run: ({ keyword, text }) => {
      if (!text.wordCount) return bad('There is no content yet.', 'Add your content.');
      return keyword.forms(text.lead.text).count > 0
        ? good(`The focus keyword appears in the first ${fmt(text.lead.words)} words.`)
        : bad(
            `The focus keyword is not in the first ${fmt(text.lead.words)} words.`,
            'Use the focus keyword in your introduction so readers and search engines see the topic straight away.',
          );
    },
  },
  {
    id: 'kw-in-content',
    label: 'Keywords in the content',
    tier: 'critical',
    evidence: 'best-practice',
    source: 'rankmath',
    needsKeyword: true,
    run: ({ keyword, secondary, text, keywordUses, quality }) => {
      if (keywordUses === 0)
        return bad(
          'The focus keyword is not in the content.',
          `Use “${keyword.keyword}” in your text where it fits naturally.`,
        );
      const missing = secondary.filter(
        (m) => !text.proseBlocks.some(({ block }) => m.forms(block.proseText).count > 0),
      );
      const base = `The focus keyword appears ${keywordUses} time${keywordUses === 1 ? '' : 's'}.`;
      if (quality?.active && quality.spelling?.unknownRate > 0.15)
        return warn(
          `${base} Text appears to be broken; keyword checks may be unreliable.`,
          'Fix the spelling first, then check the keywords again.',
        );
      // Missing secondary keywords are reported but never lower the score (Rank Math behaviour).
      if (missing.length) {
        return good(
          `${base} Secondary keyword${missing.length === 1 ? '' : 's'} not used: ${missing.map((m) => `“${m.keyword}”`).join(', ')}.`,
          { note: true },
        );
      }
      return good(secondary.length ? `${base} All secondary keywords are used.` : base);
    },
  },
  {
    id: 'content-length',
    label: 'Content length',
    tier: 'recommended',
    evidence: 'best-practice',
    source: 'helpful',
    run: ({ text, preset, inputs }) => {
      const words = text.wordCount;
      const note =
        'Google has no preferred word count; this target is a guide for this kind of content.';
      if (inputs.benchmark) {
        const ratio = words / inputs.benchmark;
        const msg = `${fmt(words)} words, ${Math.round(ratio * 100)}% of the top results’ average (${fmt(inputs.benchmark)}).`;
        if (ratio >= 0.9) return good(msg);
        if (ratio >= 0.6)
          return warn(msg, `Cover the topic as fully as the top results do. ${note}`, {
            value: words,
          });
        return bad(
          msg,
          `The top results are much longer. Check what they cover that you don’t. ${note}`,
          { value: words },
        );
      }
      const msg = `${fmt(words)} words. Target for a ${preset.label.toLowerCase()}${preset.pillar ? ' in pillar mode' : ''}: ${fmt(preset.words)}+.`;
      if (words >= preset.words) return good(msg, { value: words });
      if (words >= preset.lower)
        return warn(msg, `Add depth where readers need it, not filler. ${note}`, { value: words });
      return bad(msg, `This is short for this kind of page. ${note}`, { value: words });
    },
  },
  {
    id: 'h1',
    label: 'One H1 heading',
    tier: 'important',
    evidence: 'best-practice',
    source: 'title',
    run: ({ content, inputs }) => {
      const h1s = content.headings.filter((h) => h.level === 1);
      const count = h1s.length || inputs.pageH1.length;
      if (count === 1) return good('There is exactly one H1.');
      if (count === 0)
        return bad(
          'There is no H1.',
          'Add one H1 with the page’s main title. Google uses it to understand the page.',
        );
      return warn(
        `There are ${count} H1 headings.`,
        'Keep one H1 for the main title and use H2 for sections, so the main title is clear.',
        {
          items: h1s.map((h) => where(h, 'H1')),
        },
      );
    },
  },
].map((c) => ({ ...c, group: GROUP, score: 'seo' }));

function isStop(word, language) {
  return language.isEnglish && isStopword(word);
}

/** Is a keyword word present in the slug (stemmed for English, ±2 letters otherwise)? */
function wordIn(slugText, word, language) {
  const tokens = tokenize(slugText).map((t) => t.lower);
  if (language.isEnglish) {
    const s = stemmer(word);
    return tokens.some((t) => stemmer(t) === s);
  }
  return tokens.some(
    (t) =>
      t === word ||
      (Math.min(t.length, word.length) >= 3 &&
        (t.startsWith(word) || word.startsWith(t)) &&
        Math.abs(t.length - word.length) <= 2),
  );
}
