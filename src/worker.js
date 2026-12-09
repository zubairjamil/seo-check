import { analyze } from './analyze.js';
import { createSpeller, parseWordList } from './quality/spell.js';
import { createGrammar } from './quality/grammar.js';
// Dictionaries are bundled into the page (offline by double-click).
import usAff from '../node_modules/dictionary-en/index.aff?raw';
import usDic from '../node_modules/dictionary-en/index.dic?raw';
import gbAff from '../node_modules/dictionary-en-gb/index.aff?raw';
import gbDic from '../node_modules/dictionary-en-gb/index.dic?raw';
import customWords from './lang/en/custom-words.txt?raw';

// Runs analyze() off the main thread so typing never lags.
//
// Messages in:
//   {id, doc, inputs, userWords, grammar: boolean}
//   {type: 'grammar-engine', bytes: ArrayBuffer} | {type: 'grammar-blocked'}
// Messages out: {id, ok, analysis} (a second one with the same id when grammar
// results arrive), {type: 'grammar-state', state}.

let speller = null;
try {
  speller = createSpeller({
    dictionaries: [
      { aff: usAff, dic: usDic },
      { aff: gbAff, dic: gbDic },
    ],
    words: parseWordList(customWords),
  });
} catch (error) {
  console.error('Dictionary failed to load', error); // spelling checks then show as skipped
}

const grammar = createGrammar();
const GRAMMAR_DELAY = 600;
let latest = null; // last analyze request
let grammarTimer = 0;

function run(req) {
  speller?.setUserWords(req.userWords);
  const spelling = req.spelling !== false;
  const tools = {
    speller: spelling ? speller : null,
    spelling,
    grammar: req.grammar ? grammar : null,
  };
  return analyze(req.doc, req.inputs, tools);
}

function post(req) {
  try {
    const analysis = run(req);
    self.postMessage({ id: req.id, ok: true, analysis });
    scheduleGrammar(req, analysis);
  } catch (error) {
    self.postMessage({ id: req.id, ok: false, error: String(error?.message || error) });
  }
}

/** Grammar runs after typing pauses, then the report updates with the same id. */
function scheduleGrammar(req, analysis) {
  clearTimeout(grammarTimer);
  const source = analysis.quality?.grammarSource;
  if (!req.grammar || grammar.state !== 'ready' || !source || grammar.lookup(source)) return;
  grammarTimer = setTimeout(async () => {
    try {
      await grammar.lint(source, analysis.quality.dialect);
      if (latest === req) post(req);
    } catch (error) {
      console.error('Grammar check failed', error);
    }
  }, GRAMMAR_DELAY);
}

self.onmessage = async (event) => {
  const msg = event.data || {};
  if (msg.type === 'grammar-engine') {
    try {
      await grammar.load(msg.bytes);
    } catch (error) {
      console.error('Grammar engine failed to start', error);
    }
    self.postMessage({ type: 'grammar-state', state: grammar.state });
    if (latest) post(latest);
    return;
  }
  if (msg.type === 'grammar-blocked') {
    grammar.markBlocked();
    self.postMessage({ type: 'grammar-state', state: grammar.state });
    if (latest) post(latest);
    return;
  }
  latest = msg;
  if (msg.grammar) grammar.markLoading();
  post(msg);
};
