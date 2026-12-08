import { syllable } from 'syllable';
import { flesch } from 'flesch';
import { good, warn, bad, fmt, quote, where } from './helpers.js';
import { tokenize } from '../text/words.js';
import { TRANSITION_WORDS } from '../lang/en/transitions.js';
import { isPassive } from '../lang/en/passive.js';

const GROUP = 'Content readability';
const ENGLISH_ONLY = (a) => a.language.isEnglish;
const englishSkip = (a) => `Not available for ${a.language.name} yet.`;

const TRANSITIONS_SINGLE = new Set(TRANSITION_WORDS.filter((t) => !t.includes(' ')));
const TRANSITIONS_MULTI = TRANSITION_WORDS.filter((t) => t.includes(' '));

/** Table of contents: a TOC block, or 3+ in-page links to heading ids. */
export function hasToc(a) {
  if (a.content.tocBlocks > 0) return true;
  const ids = new Set(a.content.headings.map((h) => h.id).filter(Boolean));
  const anchors = a.content.links.filter(
    (l) => l.href && l.href.startsWith('#') && ids.has(l.href.slice(1)),
  );
  return anchors.length >= 3;
}

export function hasTransition(sentence) {
  const words = tokenize(sentence).map((t) => t.lower);
  if (words.some((w) => TRANSITIONS_SINGLE.has(w))) return true;
  const joined = ` ${words.join(' ')} `;
  return TRANSITIONS_MULTI.some((t) => joined.includes(` ${t} `));
}

export const readabilityChecks = [
  {
    id: 'toc',
    label: 'Table of contents',
    tier: (a) => (a.preset.pillar ? 'important' : 'recommended'),
    evidence: 'best-practice',
    source: 'rankmath',
    appliesTo: (a) => a.preset.pillar || a.text.wordCount > 1500 || hasToc(a),
    skipMsg: 'Only needed for content over 1,500 words or pillar content.',
    run: (a) => {
      if (hasToc(a)) return good('The content has a table of contents.');
      if (a.preset.pillar)
        return bad(
          'Pillar content without a table of contents.',
          'Add a table of contents linking to your H2 sections.',
        );
      return warn(
        `No table of contents in ${fmt(a.text.wordCount)} words.`,
        'Add a table of contents so readers can jump to the section they need.',
      );
    },
  },
  {
    id: 'short-paragraphs',
    label: 'Short paragraphs',
    tier: 'important',
    evidence: 'best-practice',
    source: 'rankmath',
    appliesTo: (a) => a.text.paragraphs.length > 0,
    skipMsg: 'No paragraphs yet.',
    run: ({ text, preset }) => {
      const long = text.paragraphs.filter((p) => p.words > preset.paragraphMax);
      const items = long.map((p) => where(p.block, `${p.words} words`));
      if (!long.length) return good(`No paragraph is over ${preset.paragraphMax} words.`);
      const first = `The first starts ${quote(long[0].text, 50)} (${long[0].words} words).`;
      const msg = `${long.length} paragraph${long.length === 1 ? ' is' : 's are'} over ${preset.paragraphMax} words. ${first}`;
      const tip = 'Split long paragraphs. Short ones are easier to read, especially on phones.';
      return long.length <= 2 ? warn(msg, tip, { items }) : bad(msg, tip, { items });
    },
  },
  {
    id: 'media',
    label: 'Images and videos',
    tier: 'recommended',
    evidence: 'best-practice',
    source: 'rankmath',
    run: ({ media, preset, text }) => {
      const msg = `${media} image${media === 1 ? '' : 's'} or video${media === 1 ? '' : 's'}; target ${preset.media}.`;
      if (media >= preset.media) return good(msg);
      if (media === 0 && text.wordCount > 300)
        return bad(msg, 'Add images, screenshots or a video that help explain the content.');
      return warn(msg, 'Add media where it helps the reader understand.');
    },
  },
  {
    id: 'subheading-distribution',
    label: 'Subheadings every 300 words',
    tier: 'important',
    evidence: 'best-practice',
    source: 'rankmath',
    run: ({ text }) => {
      const hasSubs = text.sections.some((s) => s.heading);
      if (!hasSubs) {
        return text.wordCount > 300
          ? bad(
              `No subheadings in ${fmt(text.wordCount)} words.`,
              'Break the text into sections with H2 subheadings.',
            )
          : good('The text is short enough not to need subheadings.');
      }
      const long = text.sections.filter((s) => s.words > 300);
      if (!long.length) return good('No section is longer than 300 words.');
      const name = long[0].heading ? quote(long[0].heading.text, 50) : 'the introduction';
      return warn(
        `${long.length} section${long.length === 1 ? ' is' : 's are'} over 300 words, starting with ${name} (${long[0].words} words).`,
        'Add a subheading to split long sections.',
        {
          items: long.filter((s) => s.heading).map((s) => where(s.heading, `${s.words} words`)),
        },
      );
    },
  },
  {
    id: 'sentence-length',
    label: 'Sentence length',
    tier: 'recommended',
    evidence: 'best-practice',
    source: 'rankmath',
    appliesTo: (a) => a.text.sentences.length > 0,
    skipMsg: 'No sentences yet.',
    run: ({ text }) => {
      const long = text.sentences.filter((s) => s.words > 20);
      const share = (long.length / text.sentences.length) * 100;
      const msg = `${Math.round(share)}% of sentences are over 20 words.`;
      const tip = 'Shorten or split long sentences.';
      const items = long.slice(0, 50).map((s) => where(s.block, `${s.words} words`));
      if (share <= 25) return good(msg, { value: share });
      if (share <= 35) return warn(msg, tip, { value: share, items });
      return bad(msg, tip, { value: share, items });
    },
  },
  {
    id: 'flesch',
    label: 'Flesch reading ease',
    tier: 'recommended',
    evidence: 'best-practice',
    source: 'rankmath',
    appliesTo: (a) => ENGLISH_ONLY(a) && a.text.sentences.length > 0,
    skipMsg: (a) => (ENGLISH_ONLY(a) ? 'No sentences yet.' : englishSkip(a)),
    run: ({ text }) => {
      let words = 0;
      let syllables = 0;
      for (const s of text.sentences) {
        for (const t of tokenize(s.text)) {
          words++;
          syllables += syllable(t.word);
        }
      }
      const score =
        Math.round(
          flesch({ sentence: text.sentences.length, word: words, syllable: syllables }) * 10,
        ) / 10;
      const msg = `Flesch reading ease: ${score}.`;
      const tip = 'Use shorter sentences and simpler words.';
      if (score >= 60) return good(`${msg} Easy to read.`, { value: score });
      if (score >= 30) return warn(`${msg} Fairly difficult.`, tip, { value: score });
      return bad(`${msg} Very difficult.`, tip, { value: score });
    },
  },
  {
    id: 'passive-voice',
    label: 'Passive voice',
    tier: 'tip',
    evidence: 'best-practice',
    source: 'rankmath',
    appliesTo: (a) => ENGLISH_ONLY(a) && a.text.sentences.length > 0,
    skipMsg: (a) => (ENGLISH_ONLY(a) ? 'No sentences yet.' : englishSkip(a)),
    run: ({ text }) => {
      const passive = text.sentences.filter((s) => isPassive(s.text));
      const share = (passive.length / text.sentences.length) * 100;
      const msg = `${Math.round(share)}% of sentences use the passive voice.`;
      const tip = 'Say who does what: “We tested the shoes” instead of “The shoes were tested”.';
      const items = passive.slice(0, 50).map((s) => where(s.block, 'Passive'));
      if (share <= 10) return good(msg, { value: share });
      if (share <= 15) return warn(msg, tip, { value: share, items });
      return bad(msg, tip, { value: share, items });
    },
  },
  {
    id: 'transition-words',
    label: 'Transition words',
    tier: 'tip',
    evidence: 'best-practice',
    source: 'rankmath',
    appliesTo: (a) => ENGLISH_ONLY(a) && a.text.sentences.length > 0,
    skipMsg: (a) => (ENGLISH_ONLY(a) ? 'No sentences yet.' : englishSkip(a)),
    run: ({ text }) => {
      const share =
        (text.sentences.filter((s) => hasTransition(s.text)).length / text.sentences.length) * 100;
      const msg = `${Math.round(share)}% of sentences contain a transition word.`;
      const tip = 'Link ideas with words like “however”, “for example” or “as a result”.';
      if (share >= 30) return good(msg, { value: share });
      if (share >= 20) return warn(msg, tip, { value: share });
      return bad(msg, tip, { value: share });
    },
  },
  {
    id: 'sentence-starts',
    label: 'Varied sentence starts',
    tier: 'tip',
    evidence: 'best-practice',
    source: 'rankmath',
    appliesTo: (a) => a.text.sentences.length > 0,
    skipMsg: 'No sentences yet.',
    run: ({ text }) => {
      let best = { len: 0 };
      let run = { word: null, len: 0, start: 0 };
      text.sentences.forEach((s, i) => {
        const first = tokenize(s.text)[0]?.lower || null;
        run =
          first && first === run.word
            ? { ...run, len: run.len + 1 }
            : { word: first, len: 1, start: i };
        if (run.len > best.len) best = { ...run };
      });
      if (best.len < 3) return good('No three sentences in a row start with the same word.');
      const s = text.sentences[best.start];
      return warn(
        `${best.len} sentences in a row start with “${best.word}”.`,
        'Vary how your sentences begin.',
        { items: [where(s.block, 'Repeated start')] },
      );
    },
  },
  {
    id: 'lists',
    label: 'Lists or tables',
    tier: 'tip',
    evidence: 'best-practice',
    source: 'rankmath',
    appliesTo: (a) => a.text.wordCount > 500,
    skipMsg: 'Only checked for text over 500 words.',
    run: ({ content }) =>
      content.lists + content.tables.length > 0
        ? good('The content uses lists or tables.')
        : warn(
            'No lists or tables.',
            'Use a list or table for steps, options or comparisons. They’re easier to scan.',
          ),
  },
].map((c) => ({ ...c, group: GROUP, score: 'readability' }));
