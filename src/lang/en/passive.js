import { tokenize } from '../../text/words.js';

// Passive voice: a form of "to be" (or "get"), optionally followed by up to two
// adverbs, then a past participle. Our own heuristic and participle list.
const BE = new Set([
  'am',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  "isn't",
  "aren't",
  "wasn't",
  "weren't",
  'get',
  'gets',
  'got',
  'gotten',
  'getting',
]);

const IRREGULAR = new Set(
  `arisen awoken borne born beaten become begun bent bet bid bitten bled blown broken bred
  brought built burnt bought caught chosen clung come cost crept cut dealt dug done drawn
  dreamt drunk driven eaten fallen fed felt fought found fled flung flown forbidden forgotten
  forgiven frozen given gone ground grown hung had heard hidden hit held hurt kept knelt known
  laid led leant leapt learnt left lent let lain lit lost made meant met paid proven put quit
  read ridden rung risen run said seen sought sold sent set shaken shed shone shot shown shut
  sung sunk sat slain slept slid slung slit spoken sped spent spilt spun spat split spread
  sprung stood stolen stuck stung stunk struck strung sworn swept swollen swum swung taken
  taught torn told thought thrown thrust trodden understood undertaken upset woken worn woven
  wept won wound written withdrawn overcome overtaken overseen rebuilt rewritten`.split(/\s+/),
);

// -ed words that are usually adjectives, not participles, after "be".
const ED_ADJECTIVES = new Set([
  'tired',
  'interested',
  'excited',
  'bored',
  'worried',
  'pleased',
  'surprised',
  'scared',
  'confused',
  'married',
  'used',
  'supposed',
  'concerned',
  'involved',
  'related',
  'based',
  'need',
  'red',
  'bed',
  'shed',
  'sled',
  'feed',
  'seed',
  'speed',
  'indeed',
  'hundred',
]);

function isParticiple(word) {
  if (IRREGULAR.has(word)) return true;
  return word.length > 3 && word.endsWith('ed') && !ED_ADJECTIVES.has(word);
}

/** True when the sentence contains a passive construction. */
export function isPassive(sentence) {
  const words = tokenize(sentence).map((t) => t.lower);
  for (let i = 0; i < words.length; i++) {
    if (!BE.has(words[i])) continue;
    for (let j = i + 1; j <= i + 3 && j < words.length; j++) {
      if (isParticiple(words[j])) return true;
      if (!words[j].endsWith('ly') && words[j] !== 'not') break;
    }
  }
  return false;
}
