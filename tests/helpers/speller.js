import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createSpeller, parseWordList } from '../../src/quality/spell.js';

// Node version of the worker's speller: same dictionaries, read from disk.
const read = (p) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
let cached;
export function nodeSpeller() {
  cached ??= createSpeller({
    dictionaries: [
      {
        aff: read('../../node_modules/dictionary-en/index.aff'),
        dic: read('../../node_modules/dictionary-en/index.dic'),
      },
      {
        aff: read('../../node_modules/dictionary-en-gb/index.aff'),
        dic: read('../../node_modules/dictionary-en-gb/index.dic'),
      },
    ],
    words: parseWordList(read('../../src/lang/en/custom-words.txt')),
  });
  return cached;
}
