import { good, warn, skip, quote } from './helpers.js';
import { dominantScript } from './context.js';
import { tokenize } from '../text/words.js';
import { POWER_WORDS } from '../lang/en/power.js';
import { sentimentScore } from '../lang/en/sentiment.js';
import {
  textWidth,
  truncateToWidth,
  TITLE_FONT_PX,
  TITLE_MAX_PX,
  DESCRIPTION_FONT_PX,
  DESCRIPTION_MAX_PX_DESKTOP,
} from '../text/pixels.js';

const GROUP = 'Title readability';
const POWER = new Set(POWER_WORDS);
const hasTitle = (a) => Boolean(a.inputs.title);
const ctrTitle = (a) => hasTitle(a) && a.preset.titleCtr;

export const titleChecks = [
  {
    id: 'kw-title-start',
    label: 'Focus keyword near the start of the title',
    tier: 'recommended',
    evidence: 'best-practice',
    source: 'rankmath',
    needsKeyword: true,
    appliesTo: ctrTitle,
    skipMsg: 'Not checked for this content type, or there is no title.',
    run: ({ inputs, keyword }) => {
      const m = keyword.forms(inputs.title).matches[0];
      if (!m) return skip('The focus keyword is not in the title (see Basic SEO).');
      return m.start <= inputs.title.length * 0.5
        ? good('The focus keyword is in the first half of the title.')
        : warn(
            'The focus keyword is in the second half of the title.',
            'Move it towards the start. Titles can be cut off on small screens.',
          );
    },
  },
  {
    id: 'title-width',
    label: 'Title display width',
    tier: 'recommended',
    evidence: 'google',
    source: 'title',
    appliesTo: hasTitle,
    skipMsg: 'Add an SEO title first.',
    run: ({ inputs }) => {
      const r = truncateToWidth(inputs.title, TITLE_FONT_PX, TITLE_MAX_PX);
      const px = Math.round(r.width);
      if (r.truncated) {
        return warn(
          `The title is about ${px} px wide; Google cuts titles at about ${TITLE_MAX_PX} px on desktop. It shows: ${quote(r.visible, 120)}`,
          'There’s no length limit, but put the important words first or shorten it so it isn’t cut off.',
          { value: px },
        );
      }
      if (r.width < 285) {
        return warn(
          `The title is short (about ${px} px).`,
          'There’s room to make it more descriptive.',
          { value: px },
        );
      }
      return good(`The title fits (about ${px} of ${TITLE_MAX_PX} px).`, { value: px });
    },
  },
  {
    id: 'title-stale-year',
    label: 'No outdated year in the title',
    tier: 'recommended',
    evidence: 'google',
    source: 'title',
    appliesTo: hasTitle,
    skipMsg: 'Add an SEO title first.',
    run: ({ inputs, now }) => {
      const current = now.getFullYear();
      const years = [...inputs.title.matchAll(/(?<!\d)(19[5-9]\d|20\d\d)(?!\d)/g)].map((m) =>
        Number(m[1]),
      );
      const old = years.filter((y) => y < current && y >= current - 30);
      if (!old.length)
        return good(years.length ? `The title’s year is current.` : 'No year in the title.');
      return warn(
        `The title contains ${old.join(', ')}, which is before ${current}.`,
        `If the content has been updated, change the year to ${current}. Google may rewrite titles with outdated dates.`,
      );
    },
  },
  {
    id: 'title-kw-repeat',
    label: 'Focus keyword not repeated in the title',
    tier: 'recommended',
    evidence: 'google',
    source: 'title',
    needsKeyword: true,
    appliesTo: hasTitle,
    skipMsg: 'Add an SEO title first.',
    run: ({ inputs, keyword }) => {
      const n = Math.max(keyword.exactCount(inputs.title), keyword.forms(inputs.title).count);
      return n >= 2
        ? warn(
            `The focus keyword appears ${n} times in the title.`,
            'Use it once. Google says repeating words in the title looks spammy and may rewrite it.',
          )
        : good('The focus keyword is not repeated in the title.');
    },
  },
  {
    id: 'title-script',
    label: 'Title in the same script as the content',
    tier: 'recommended',
    evidence: 'google',
    source: 'title',
    appliesTo: (a) => hasTitle(a) && a.text.wordCount > 0,
    skipMsg: 'Add an SEO title and content first.',
    run: ({ inputs, text }) => {
      const t = dominantScript(inputs.title);
      const c = dominantScript(text.text);
      if (!t || !c || t === c)
        return good('The title uses the same writing system as the content.');
      return warn(
        `The title is in ${t} script but the content is in ${c} script.`,
        'Write the title in the same language and script as the page. Otherwise Google may show a different title.',
      );
    },
  },
  {
    id: 'number-in-title',
    label: 'Number in the title',
    tier: 'tip',
    evidence: 'ctr-heuristic',
    source: 'rankmath',
    appliesTo: (a) => ctrTitle(a) && a.preset.numberInTitle,
    skipMsg: 'Not checked for this content type, or there is no title.',
    run: ({ inputs }) =>
      /\p{N}/u.test(inputs.title)
        ? good('The title contains a number.')
        : warn(
            'The title has no number.',
            'Where it’s honest, a number (“7 ways…”, “in 10 minutes”) can attract clicks.',
          ),
  },
  {
    id: 'power-word',
    label: 'Power word in the title',
    tier: 'tip',
    evidence: 'ctr-heuristic',
    source: 'rankmath',
    appliesTo: (a) => ctrTitle(a) && a.language.isEnglish,
    skipMsg: 'Only checked for English titles on content types that use title tips.',
    run: ({ inputs }) => {
      const found = tokenize(inputs.title)
        .map((t) => t.lower)
        .filter((w) => POWER.has(w));
      return found.length
        ? good(`The title uses a power word: ${found[0]}.`)
        : warn(
            'The title has no power word.',
            'A strong word such as “proven”, “simple” or “complete” can make the result stand out, if it’s true.',
          );
    },
  },
  {
    id: 'title-sentiment',
    label: 'Title sentiment',
    tier: 'tip',
    evidence: 'ctr-heuristic',
    source: 'rankmath',
    appliesTo: (a) => ctrTitle(a) && a.language.isEnglish,
    skipMsg: 'Only checked for English titles on content types that use title tips.',
    run: ({ inputs }) => {
      const score = sentimentScore(tokenize(inputs.title).map((t) => t.lower));
      if (score > 0) return good('The title has a positive tone.');
      if (score < 0) return good('The title has a negative tone, which can also draw attention.');
      return warn(
        'The title is neutral.',
        'A clearly positive or negative word can make the title more compelling.',
      );
    },
  },
  {
    id: 'meta-width',
    label: 'Meta description display width',
    tier: 'recommended',
    evidence: 'google',
    source: 'snippet',
    appliesTo: (a) => Boolean(a.inputs.metaDescription),
    skipMsg: 'Add a meta description first.',
    run: ({ inputs }) => {
      const r = truncateToWidth(
        inputs.metaDescription,
        DESCRIPTION_FONT_PX,
        DESCRIPTION_MAX_PX_DESKTOP,
      );
      const px = Math.round(textWidth(inputs.metaDescription, DESCRIPTION_FONT_PX));
      if (r.truncated) {
        return warn(
          `The description is about ${px} px wide and will be cut at about ${DESCRIPTION_MAX_PX_DESKTOP} px on desktop.`,
          'Google has no length limit, but put the most important part first.',
          { value: px },
        );
      }
      if (px < 400)
        return warn(
          `The description is short (about ${px} px).`,
          'Add a detail that helps someone decide to click.',
          { value: px },
        );
      return good(`The description fits (about ${px} of ${DESCRIPTION_MAX_PX_DESKTOP} px).`, {
        value: px,
      });
    },
  },
].map((c) => ({ ...c, group: GROUP, score: 'seo' }));
