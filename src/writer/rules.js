// The writing rules for the AI writer, built from the SAME values the checker
// uses (content-type presets, pixel widths, thresholds), each with the
// reference the check links to, so the writer and the checker can't drift apart.
import { PRESETS } from '../presets.js';
import { SOURCES } from '../checks/registry.js';
import { TITLE_MAX_PX, DESCRIPTION_MAX_PX_MOBILE } from '../text/pixels.js';

const ref = (key) => SOURCES[key];

/** Rules for one content type, as [rule, reference] pairs. */
export function writerRules(type) {
  const p = PRESETS[type] || PRESETS.blog;
  return [
    // Basic SEO
    [
      `SEO title: include the focus keyword, near the start; at most about 55 characters (fits ${TITLE_MAX_PX}px in Google); no year unless it is the current year; do not repeat the keyword.`,
      ref('title'),
    ],
    [
      `Meta description: 120–150 characters (fits ${DESCRIPTION_MAX_PX_MOBILE}px on mobile), includes the focus keyword, specific and worth clicking.`,
      ref('snippet'),
    ],
    [
      'URL slug: short, lowercase, words joined by hyphens, contains the focus keyword, no stopwords.',
      ref('starter'),
    ],
    [
      'Exactly one H1 (the article title, with the focus keyword). Use H2 for sections and H3 for sub-sections; never skip a level; no empty headings.',
      ref('title'),
    ],
    [
      'Use the focus keyword in the first 10% of the article, ideally in the first sentence.',
      ref('rankmath'),
    ],
    [
      'Use the focus keyword naturally: about 1–1.5% of words, never above 2.5%. Never stuff it.',
      ref('spam'),
    ],
    [`Length: about ${p.words} words (never under ${p.lower}).`, ref('helpful')],
    [
      'Put the focus keyword (or a close form) in some H2/H3 headings, but in no more than 75% of them.',
      ref('rankmath'),
    ],
    ['Cover the related terms the writer lists, naturally.', ref('starter')],
    // Readability
    [
      `Paragraphs: at most ${p.paragraphMax} words each; most should be 2–4 sentences.`,
      ref('rankmath'),
    ],
    [
      'Sentences: at most 20 words; no more than a quarter of sentences may be longer.',
      ref('rankmath'),
    ],
    ['A subheading at least every 300 words.', ref('rankmath')],
    ['Plain words and short sentences (Flesch reading ease 60 or more).', ref('rankmath')],
    ['Active voice: at most 10% of sentences in the passive voice.', ref('rankmath')],
    [
      'Transition words (however, for example, as a result, because, so) in at least 30% of sentences.',
      ref('rankmath'),
    ],
    ['Never start three sentences in a row with the same word.', ref('rankmath')],
    [
      'Include at least one bulleted or numbered list, or a table with header cells.',
      ref('rankmath'),
    ],
    ...(p.words >= 1500
      ? [['Start with a short table of contents (a list of the H2s).', ref('rankmath')]]
      : []),
    // Answer readiness
    [
      'Right after the H1, answer the main question directly in one 40–60 word paragraph that includes the focus keyword.',
      ref('rankmath'),
    ],
    ['Write most H2s as questions readers ask.', ref('rankmath')],
    // Links
    [
      'Link only to URLs the writer provided. Internal links: use the writer’s own pages with descriptive anchor text (never “click here” or “read more”). External links: only to sources the writer provided. Never invent URLs.',
      ref('links'),
    ],
    // Quality and trust
    [
      'Correct US or UK English spelling, consistent throughout. Natural, full sentences: never a list of keywords.',
      ref('helpful'),
    ],
    [
      'Helpful, people-first content: use the writer’s notes and experience. Do not invent statistics, studies, quotes, prices or personal stories. If a fact would need a source the writer did not give, state it generally or leave it out.',
      ref('helpful'),
    ],
  ];
}
