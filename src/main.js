import AnalyzerWorker from './worker.js?worker&inline';
import './styles.css';
import { createEditor, makeH1, hasH1 } from './editor/setup.js';
import { createToolbar } from './editor/toolbar.js';
import { showHighlights, clearHighlights } from './editor/highlight.js';
import {
  showSpellMarks,
  clearSpellMarks,
  showReadMarks,
  clearReadMarks,
} from './editor/spellmarks.js';
import { MARK_KINDS } from './quality/marks.js';
import {
  setupImagePopover,
  setupLinkPrompt,
  setupSpellPopover,
  setupReadPopover,
} from './editor/popovers.js';
import { cleanPastedHtml } from './editor/pasteClean.js';
import { renderReport } from './report/render.js';
import { reportToText } from './report/text.js';
import { el, $, clear } from './ui/dom.js';
import {
  saveDraft,
  loadDraft,
  clearDraft,
  clearAllData,
  loadUserWords,
  saveUserWords,
  getFlag,
  setFlag,
} from './storage.js';
import { rememberKeyword, clearKeywordHistory } from './history.js';
import { detectInput } from './parse/detect.js';
import { markdownToDom, plainTextToDom } from './parse/markdown.js';
import { extractMainContent } from './parse/mainContent.js';
import { extractHead } from './parse/head.js';
import { countWords } from './text/words.js';
import {
  textWidth,
  TITLE_FONT_PX,
  TITLE_MAX_PX,
  DESCRIPTION_FONT_PX,
  DESCRIPTION_MAX_PX_DESKTOP,
} from './text/pixels.js';
import { SAMPLE_DOC, SAMPLE_INPUTS } from './sample.js';

const FIELDS = [
  'keyword',
  'contentType',
  'pillar',
  'secondary',
  'relatedTerms',
  'benchmark',
  'title',
  'metaDescription',
  'url',
  'language',
];
const MAX_WORDS = 50000;
const ANALYZE_DELAY = 300;
const SAVE_DELAY = 2000;

// ---------- state ----------
const ui = {
  filter: 'all',
  collapsed: new Set(),
  // Phones see the mobile Google preview first; a tap on a tab overrides it.
  preview: matchMedia('(max-width: 900px)').matches ? 'mobile' : 'desktop',
  previewAuto: true,
  history: null,
  onChange: () => render(),
  onCopy,
  onExport,
  onClearHistory,
  onShowWhere,
  onAddWord,
  onManageWords,
  onEnableGrammar,
};
const session = {
  keywordSeen: new Map(),
  pageH1: [],
  htmlLang: '',
  lastAnalysis: null,
  sourceDoc: null,
  userWords: loadUserWords(),
  grammarOn: getFlag('grammar'),
  // The visitor allowed the 8 MB download once: from then on the switch just
  // turns grammar on and off, without asking again.
  grammarAllowed: getFlag('grammar-allowed') || getFlag('grammar'),
  spellingOn: !getFlag('spelling-off'),
  readMarksOn: !getFlag('read-marks-off'),
};
let analyzeTimer = 0;
let dictionaryTimer = 0;
let saveTimer = 0;
let requestId = 0;

// ---------- worker ----------
const worker = new AnalyzerWorker();
worker.onmessage = ({ data }) => {
  if (data.type === 'grammar-state') return;
  if (data.id !== requestId) return; // a newer request is on its way
  clearTimeout(dictionaryTimer);
  session.pending = false;
  if (!data.ok) {
    notify(`Analysis error: ${data.error}`);
    return;
  }
  session.lastAnalysis = data.analysis;
  document.body.dataset.analysed = String(data.id);
  render();
};

// ---------- inputs ----------
const field = (name) => document.getElementById(name);

function readInputs() {
  const out = {};
  for (const name of FIELDS) {
    const f = field(name);
    out[name] = f.type === 'checkbox' ? f.checked : f.value;
  }
  out.language = 'en'; // the checker is English-only
  return out;
}

function writeInputs(values = {}) {
  for (const name of FIELDS) {
    if (!(name in values)) continue;
    const f = field(name);
    if (f.type === 'checkbox') f.checked = Boolean(values[name]);
    else f.value = values[name] ?? '';
  }
  updatePixelBars();
}

function keywordHistoryFor(keyword) {
  const k = keyword.trim().toLowerCase();
  if (!k) return null;
  if (!session.keywordSeen.has(k)) session.keywordSeen.set(k, rememberKeyword(k));
  return session.keywordSeen.get(k);
}

function updatePixelBars() {
  bar('title', field('title').value, TITLE_FONT_PX, TITLE_MAX_PX, 285);
  bar('meta', field('metaDescription').value, DESCRIPTION_FONT_PX, DESCRIPTION_MAX_PX_DESKTOP, 400);
}

function bar(id, text, font, max, min) {
  const w = Math.round(textWidth(text, font));
  const state = !text ? 'empty' : w > max ? 'over' : w < min ? 'short' : 'ok';
  const fill = $(`#${id}-bar span`);
  fill.style.width = `${Math.min(100, (w / max) * 100)}%`;
  $(`#${id}-bar`).dataset.state = state;
  const words = { empty: 'Empty', over: 'will be cut off', short: 'short', ok: 'fits' };
  $(`#${id}-bar-text`).textContent = text ? `${w} / ${max} px · ${words[state]}` : '';
}

// ---------- analysis ----------
function trimToWords(doc, max) {
  let used = 0;
  const content = [];
  for (const node of doc.content || []) {
    if (used >= max) break;
    content.push(node);
    used += countWords(JSON.stringify(node).replace(/"type":"[^"]*"|"attrs":\{[^}]*\}/g, ' '));
  }
  return { ...doc, content };
}

function scheduleAnalysis() {
  session.pending = true;
  clearTimeout(analyzeTimer);
  analyzeTimer = setTimeout(runAnalysis, ANALYZE_DELAY);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, SAVE_DELAY);
}

function runAnalysis() {
  session.pending = true;
  const inputs = readInputs();
  let doc = editor.getJSON();
  const words = countWords(editor.getText({ blockSeparator: '\n' }));
  $('#wordcount').textContent = `${words.toLocaleString('en-US')} word${words === 1 ? '' : 's'}`;
  if (words > MAX_WORDS) {
    doc = trimToWords(doc, MAX_WORDS);
    notify(
      `This text has ${words.toLocaleString('en-US')} words. Only the first ${MAX_WORDS.toLocaleString('en-US')} are analysed.`,
    );
  }
  ui.history = null;
  const seen = keywordHistoryFor(inputs.keyword);
  if (seen)
    ui.history = new Date(seen).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  requestId++;
  if (requestId === 1)
    dictionaryTimer = setTimeout(() => {
      const loading = $('.report__loading');
      if (loading) loading.textContent = 'Loading dictionary…';
    }, 500);
  worker.postMessage({
    id: requestId,
    userWords: session.userWords,
    grammar: session.grammarOn,
    spelling: session.spellingOn,
    doc,
    inputs: {
      ...inputs,
      pageH1: session.pageH1,
      htmlLang: session.htmlLang,
      keywordSeenOn: seen,
      now: new Date().toISOString(),
    },
  });
}

function render() {
  if (!session.lastAnalysis) return;
  const a = session.lastAnalysis;
  renderReportInPlace(a);
  updateSpellMarks();
  // No words yet: the report shows the welcome card, so nothing else may show
  // a score either (an empty article still computes e.g. Readability 80).
  const shownScores = a.stats.words
    ? a.scores
    : {
        ...a.scores,
        seo: { ...a.scores.seo, value: null },
        readability: { ...a.scores.readability, value: null },
      };
  announceScores(shownScores);
  updateMobileBar(shownScores);
}

// Re-render the report without moving the page: keep the sidebar's and the
// window's scroll position, and keep focus on the control that was clicked.
function renderReportInPlace(a) {
  const root = $('#report');
  const aside = $('.app__right');
  const asideTop = aside.scrollTop;
  const pageY = window.scrollY;
  const focusKey = document.activeElement?.closest?.('#report')
    ? document.activeElement.dataset.focusKey
    : null;
  root.style.minHeight = `${root.offsetHeight}px`;
  renderReport(root, a, ui);
  root.style.minHeight = '';
  if (focusKey)
    root.querySelector(`[data-focus-key="${focusKey}"]`)?.focus({ preventScroll: true });
  aside.scrollTop = asideTop;
  if (window.scrollY !== pageY) window.scrollTo({ top: pageY, behavior: 'instant' });
}

// Follow the screen size for the Google preview until the user picks a tab.
matchMedia('(max-width: 900px)').addEventListener('change', (e) => {
  if (!ui.previewAuto) return;
  ui.preview = e.matches ? 'mobile' : 'desktop';
  render();
});

// ---------- mobile score bar ----------
// On small screens the report sits below the editor; this bar keeps both
// scores in view and jumps between the editor and the report.
function updateMobileBar(scores) {
  for (const key of ['seo', 'readability']) {
    const s = scores[key];
    const node = document.querySelector(`[data-mb="${key}"]`);
    if (!node) continue;
    const off = s.gated || s.value === null || s.value === undefined;
    node.querySelector('b').textContent = off ? '–' : String(s.value);
    node.dataset.band = off ? 'none' : s.band;
  }
}
let reportInView = false;
const jump = $('#mobile-jump');
if (jump) {
  const aside = $('.app__right');
  const setJump = () => {
    jump.textContent = reportInView ? 'Back to editor' : 'View report';
  };
  if ('IntersectionObserver' in window)
    new IntersectionObserver(
      ([entry]) => {
        reportInView = entry.isIntersecting;
        setJump();
      },
      { threshold: 0.15 },
    ).observe(aside);
  jump.addEventListener('click', () => {
    const target = reportInView ? $('.editor-card') : aside;
    target.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });
  });
}

// ---------- screen-reader announcements ----------
// One live region that is never re-created, updated only once typing pauses,
// so screen readers hear the new scores without a message per keystroke.
const BAND_WORDS = { good: 'good', 'needs-work': 'needs work', poor: 'poor' };
let announceTimer = 0;
let lastAnnounced = '';
function announceScores(scores) {
  const part = (name, s) =>
    s.gated || s.value === null || s.value === undefined
      ? `${name} score not shown yet`
      : `${name} score ${s.value} out of 100, ${BAND_WORDS[s.band] || s.band}`;
  const text = `${part('SEO', scores.seo)}. ${part('Readability', scores.readability)}.`;
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    if (text === lastAnnounced) return;
    lastAnnounced = text;
    $('#announcer').textContent = text;
  }, 1500);
}

// ---------- notices ----------
let noticeTimer = 0;
function notify(message, action) {
  const box = $('#notice');
  clear(box);
  box.append(el('span', {}, message));
  if (action)
    box.append(
      el(
        'button',
        {
          type: 'button',
          class: 'btn btn--small btn--primary',
          onclick: () => {
            action.run();
            box.hidden = true;
          },
        },
        action.label,
      ),
    );
  box.append(
    el(
      'button',
      {
        type: 'button',
        class: 'notice__close',
        'aria-label': 'Dismiss',
        onclick: () => (box.hidden = true),
      },
      '×',
    ),
  );
  box.hidden = false;
  clearTimeout(noticeTimer);
  if (!action) noticeTimer = setTimeout(() => (box.hidden = true), 8000);
}

// ---------- autosave ----------
function saveNow() {
  const result = saveDraft({
    doc: editor.getJSON(),
    inputs: readInputs(),
    pageH1: session.pageH1,
    htmlLang: session.htmlLang,
  });
  const text = {
    saved: 'Draft saved on this device',
    'saved-without-images': 'Draft saved. Images weren’t saved (too large).',
    failed: 'Couldn’t save the draft on this device',
  };
  $('#savestate').textContent = text[result];
  if (result !== 'failed') showDeviceNote();
}

// ---------- device storage note (shown once, the first time something is saved) ----------
function showDeviceNote() {
  const note = $('#device-note');
  if (!note || !note.hidden || getFlag('device-note-seen')) return;
  note.hidden = false;
}
$('#device-note-ok')?.addEventListener('click', () => {
  setFlag('device-note-seen', true);
  $('#device-note').hidden = true;
});

// ---------- writing quality: my words and grammar ----------
/** Unknown words from the last analysis (empty when the spelling check is off). */
function unknownWords() {
  const check = session.lastAnalysis?.checks.find((c) => c.id === 'spelling');
  return check?.details?.kind === 'spelling' ? check.details.unknown : [];
}

/** Red underlines in the editor for the words the spelling check flags. */
function updateSpellMarks() {
  if (session.spellingOn) showSpellMarks(editor, unknownWords());
  else clearSpellMarks(editor);
  if (session.readMarksOn) showReadMarks(editor, session.lastAnalysis?.marks || []);
  else clearReadMarks(editor);
  const legend = $('#read-legend');
  legend.hidden = !session.readMarksOn && !session.spellingOn;
  for (const li of legend.children)
    li.hidden = li.querySelector('.spell-err') ? !session.spellingOn : !session.readMarksOn;
}

function reanalyze() {
  clearTimeout(analyzeTimer);
  runAnalysis();
}

function onAddWord(word) {
  session.userWords = saveUserWords([...session.userWords, word]);
  notify(`“${word}” added to your words. It won’t be flagged again on this device.`, {
    label: 'Manage my words',
    run: onManageWords,
  });
  reanalyze();
}

function onManageWords() {
  const list = el('ul', { class: 'words-list' });
  const dialog = el(
    'dialog',
    { class: 'words-dialog', 'aria-labelledby': 'words-h' },
    el('h2', { id: 'words-h' }, 'My words'),
    el(
      'p',
      { class: 'hint' },
      'Words you added are never flagged as spelling mistakes. They are saved only on this device.',
    ),
    list,
    el(
      'div',
      { class: 'popover__actions' },
      el(
        'button',
        { type: 'button', class: 'btn btn--primary', onclick: () => dialog.close() },
        'Done',
      ),
    ),
  );
  const fill = () => {
    clear(list);
    if (!session.userWords.length)
      list.append(
        el(
          'li',
          { class: 'words-list__empty' },
          'No words yet. Use “Add to my words” in the Spelling check.',
        ),
      );
    for (const w of session.userWords)
      list.append(
        el(
          'li',
          {},
          el('span', {}, w),
          el(
            'button',
            {
              type: 'button',
              class: 'btn btn--ghost btn--small',
              'aria-label': `Remove ${w}`,
              onclick: () => {
                session.userWords = saveUserWords(session.userWords.filter((x) => x !== w));
                fill();
                reanalyze();
              },
            },
            'Remove',
          ),
        ),
      );
  };
  fill();
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}

// The grammar engine (Harper, 20 MB) is downloaded only when the user asks for
// it, from this site. Offline (file://) it comes from the sidecar script that
// ships next to index.html. Same-origin, plain file names: nothing for content
// blockers to match.
const GRAMMAR_FILE = 'grammar-engine-3.2.0';
let grammarRequested = false;

async function grammarBytes() {
  if (location.protocol === 'file:') {
    await new Promise((resolve, reject) => {
      const script = el('script', { src: `${GRAMMAR_FILE}.js` });
      script.addEventListener('load', resolve, { once: true });
      script.addEventListener('error', reject, { once: true });
      document.head.append(script);
    });
    const b64 = globalThis.__grammarEngine;
    delete globalThis.__grammarEngine;
    if (!b64) throw new Error('Grammar engine file is missing');
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }
  const res = await fetch(new URL(`${GRAMMAR_FILE}.wasm`, location.href));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.arrayBuffer();
}

async function startGrammar() {
  if (grammarRequested) return;
  grammarRequested = true;
  try {
    const bytes = await grammarBytes();
    worker.postMessage({ type: 'grammar-engine', bytes }, [bytes]);
  } catch {
    grammarRequested = false;
    worker.postMessage({ type: 'grammar-blocked' });
  }
}

/** Turning grammar on downloads 8 MB, so the visitor must allow it first. */
function askGrammarDownload() {
  return new Promise((resolve) => {
    const finish = (allowed) => {
      dialog.close();
      dialog.remove();
      resolve(allowed);
    };
    const dialog = el(
      'dialog',
      { class: 'words-dialog', 'aria-labelledby': 'grammar-ask-h' },
      el('h2', { id: 'grammar-ask-h' }, 'Download the grammar checker?'),
      el(
        'p',
        {},
        'The grammar check needs a one-time 8 MB download from this site. It then runs in your browser: your text is never sent anywhere.',
      ),
      el(
        'div',
        { class: 'words-dialog__actions' },
        el(
          'button',
          { type: 'button', class: 'btn btn--ghost', onclick: () => finish(false) },
          'Not now',
        ),
        el(
          'button',
          {
            type: 'button',
            class: 'btn btn--primary',
            id: 'grammar-allow',
            onclick: () => finish(true),
          },
          'Allow download',
        ),
      ),
    );
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      finish(false);
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

/** True when the grammar file is already in this browser (or on disk offline). */
async function grammarFileCached() {
  if (location.protocol === 'file:') return true; // the offline copy ships with it
  try {
    const res = await fetch(new URL(`${GRAMMAR_FILE}.wasm`, location.href), {
      cache: 'only-if-cached',
      mode: 'same-origin',
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function onEnableGrammar() {
  // Ask only the first time: not when it was allowed before, the engine is
  // already loaded, or the file is already in the browser's cache.
  const known = session.grammarAllowed || grammarRequested || (await grammarFileCached());
  if (!known && !(await askGrammarDownload())) {
    syncSwitches(); // stays unchecked
    return;
  }
  session.grammarAllowed = true;
  setFlag('grammar-allowed', true);
  session.grammarOn = true;
  setFlag('grammar', true);
  syncSwitches();
  reanalyze();
  startGrammar();
}
if (session.grammarOn) startGrammar();

// ---------- spelling and grammar switches ----------
function syncSwitches() {
  $('#read-switch').checked = session.readMarksOn;
  $('#spell-switch').checked = session.spellingOn;
  $('#grammar-switch').checked = session.grammarOn;
}
$('#spell-switch').addEventListener('change', (e) => {
  session.spellingOn = e.target.checked;
  setFlag('spelling-off', !session.spellingOn);
  reanalyze();
});
$('#read-switch').addEventListener('change', (e) => {
  session.readMarksOn = e.target.checked;
  setFlag('read-marks-off', !session.readMarksOn);
  updateSpellMarks();
});
// Recheck all: run every check again on the current text and settings.
$('#recheck').addEventListener('click', () => {
  hideHighlights();
  reanalyze();
  notify('Rechecked: spelling, readability and SEO are up to date.');
});
$('#grammar-switch').addEventListener('change', (e) => {
  if (e.target.checked) return onEnableGrammar();
  session.grammarOn = false;
  setFlag('grammar', false);
  reanalyze();
});
syncSwitches();

// ---------- report actions ----------
async function onCopy() {
  if (!session.lastAnalysis) return;
  const text = reportToText(session.lastAnalysis);
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = el('textarea', { class: 'sr-only' });
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  notify('Report copied. Paste it into an email or document.');
}

function onExport() {
  if (!session.lastAnalysis) return;
  const blob = new Blob([JSON.stringify(session.lastAnalysis, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const slug = (session.lastAnalysis.inputs.keyword || 'report')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const a = el('a', { href: url, download: `seo-report-${slug || 'report'}.json` });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- show me where ----------
const shown = { id: null, index: 0 };
function onShowWhere(check) {
  // Several items can point at the same place (for example two long sentences in
  // one paragraph): highlight and count each place once.
  const seen = new Set();
  const items = (check.items || []).filter((i) => {
    const key = `${i.from}:${i.to}`;
    return seen.has(key) ? false : seen.add(key);
  });
  if (!items.length) return;
  // Clicking again moves to the next place.
  shown.index = shown.id === check.id ? (shown.index + 1) % items.length : 0;
  shown.id = check.id;
  showTab('editor');
  const count = showHighlights(editor, items, shown.index);
  if (!count) {
    notify('That place has changed since the last check. Edit a little and try again.');
    return;
  }
  const where = items[shown.index].label ? ` (${items[shown.index].label})` : '';
  const message =
    items.length > 1
      ? `“${check.label}”: place ${shown.index + 1} of ${items.length}${where}. Click “Show me where” again for the next one.`
      : `“${check.label}”: highlighted in the editor${where}.`;
  notify(message, { label: 'Clear highlights', run: hideHighlights });
}
function hideHighlights() {
  clearHighlights(editor);
  shown.id = null;
}

function onClearHistory() {
  clearKeywordHistory();
  session.keywordSeen.clear();
  ui.history = null;
  notify('Keyword history cleared.');
  render();
}

// ---------- source tab ----------
function showTab(which) {
  const editorTab = which === 'editor';
  $('#tab-editor').setAttribute('aria-selected', String(editorTab));
  $('#tab-source').setAttribute('aria-selected', String(!editorTab));
  $('#pane-editor').hidden = !editorTab;
  $('#pane-source').hidden = editorTab;
  if (!editorTab) $('#source').value = editor.getHTML();
}

function importSource(raw, { wholePage = false } = {}) {
  const kind = detectInput(raw);
  session.pageH1 = [];
  session.htmlLang = '';
  let html = '';
  if (kind.kind === 'html' && kind.fullPage) {
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    session.sourceDoc = raw;
    const head = extractHead(doc);
    if (!field('title').value && head.title) field('title').value = head.title;
    if (!field('metaDescription').value && head.metaDescription)
      field('metaDescription').value = head.metaDescription;
    if (!field('url').value && head.url) field('url').value = head.url;
    session.htmlLang = head.htmlLang;
    const main = wholePage
      ? { root: doc.body, source: 'whole page', pageH1: [] }
      : extractMainContent(doc);
    session.pageH1 = main.pageH1;
    html = main.root.innerHTML;
    const from = {
      article: '<article>',
      main: '<main>',
      readability: 'Reader View',
      body: 'the page body',
      'whole page': 'the whole page',
    }[main.source];
    const words = countWords(main.root.textContent || '');
    notify(
      `Analysing ${wholePage ? 'the whole page' : 'main content'}: ${words.toLocaleString('en-US')} words (from ${from}).`,
      {
        label: wholePage ? 'Main content only' : 'Analyse whole page',
        run: () => importSource(raw, { wholePage: !wholePage }),
      },
    );
  } else if (kind.kind === 'html') html = raw;
  else if (kind.kind === 'markdown') html = markdownToDom(raw, document).innerHTML;
  else if (kind.kind === 'text') html = plainTextToDom(raw, document).innerHTML;
  const cleaned = cleanPastedHtml(html);
  editor.commands.setContent(cleaned.html, { emitUpdate: true });
  updatePixelBars();
  showTab('editor');
  scheduleAnalysis();
}

// ---------- boot ----------
const editor = createEditor($('#editor'), {
  onUpdate: scheduleAnalysis,
  notify,
  onTitleCandidate: (text) => {
    if (hasH1(editor)) return;
    notify(
      `Your document has no H1. Make “${text.length > 60 ? text.slice(0, 59) + '…' : text}” your H1?`,
      {
        label: 'Make it H1',
        run: () => makeH1(editor, text),
      },
    );
  },
  onImageInserted: (pos) => setTimeout(() => popover.open(pos), 50),
  onSpellClick: (hit) => spellPopover.open(hit),
  onReadClick: ({ from, mark }) => {
    // Same rule and reference as the check it belongs to.
    const check = session.lastAnalysis?.checks.find((c) => c.id === mark.check);
    readPopover.open({
      from,
      title: mark.label,
      tip: MARK_KINDS[mark.kind]?.tip || '',
      source: check?.source,
      onShowCheck: check
        ? () => {
            const row = document.getElementById(`check-${check.id}`);
            row?.closest('details')?.setAttribute('open', '');
            row?.scrollIntoView({ block: 'center' });
          }
        : null,
    });
  },
});
const readPopover = setupReadPopover(editor, $('.editor-card'));
const spellPopover = setupSpellPopover(editor, $('.editor-card'), {
  suggestionsFor: (word) =>
    unknownWords().find((u) => u.word.toLowerCase() === word.toLowerCase())?.suggestions || [],
  onAdd: onAddWord,
});
const popover = setupImagePopover(editor, $('.editor-card'));
const linkPrompt = setupLinkPrompt(editor, $('.editor-card'));
createToolbar($('#toolbar'), editor, { onLink: () => linkPrompt.open() });

for (const name of FIELDS) {
  field(name).addEventListener('input', () => {
    if (name === 'title' || name === 'metaDescription') updatePixelBars();
    scheduleAnalysis();
  });
  field(name).addEventListener('change', scheduleAnalysis);
}

$('#tab-editor').addEventListener('click', () => showTab('editor'));
$('#tab-source').addEventListener('click', () => showTab('source'));
$('#apply-source').addEventListener('click', () => importSource($('#source').value));
function loadSample() {
  writeInputs(SAMPLE_INPUTS);
  session.pageH1 = [];
  editor.commands.setContent(SAMPLE_DOC, { emitUpdate: true });
  scheduleAnalysis();
}
ui.onLoadSample = loadSample;
$('#load-sample').addEventListener('click', loadSample);
$('#start-new').addEventListener('click', () => {
  editor.commands.clearContent(true);
  writeInputs(
    Object.fromEntries(
      FIELDS.map((f) => [
        f,
        f === 'contentType' ? 'blog' : f === 'language' ? 'en' : f === 'pillar' ? false : '',
      ]),
    ),
  );
  session.pageH1 = [];
  session.htmlLang = '';
  clearDraft();
  $('#savestate').textContent = '';
  scheduleAnalysis();
  editor.commands.focus();
});
$('#clear-data').addEventListener('click', () => {
  clearAllData();
  session.keywordSeen.clear();
  session.userWords = [];
  session.grammarOn = false;
  session.grammarAllowed = false;
  session.spellingOn = true;
  session.readMarksOn = true;
  syncSwitches();
  reanalyze();
  notify(
    'Your saved draft, settings, keyword history and word list were removed from this browser.',
  );
});

const draft = loadDraft();
if (draft) {
  writeInputs(draft.inputs);
  session.pageH1 = draft.pageH1 || [];
  session.htmlLang = draft.htmlLang || '';
  editor.commands.setContent(draft.doc, { emitUpdate: false });
  if (draft.imagesNotSaved)
    notify('Your draft was restored, but images weren’t saved (too large).');
  else $('#savestate').textContent = 'Draft restored';
}
updatePixelBars();
runAnalysis();

// For tests and debugging (no content leaves the page).
window.__seo = {
  editor,
  get analysis() {
    return session.lastAnalysis;
  },
  /** True while an edit is waiting for its analysis. */
  get pending() {
    return session.pending;
  },
};
