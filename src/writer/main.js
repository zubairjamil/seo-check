// AI SEO writer: brief → plan → draft → check with the real checker → fix → hand off.
import AnalyzerWorker from '../worker.js?worker&inline';
import '../styles.css';
import './writer.css';
import { createEditor } from '../editor/setup.js';
import { markdownToDom } from '../parse/markdown.js';
import { saveDraft } from '../storage.js';
import { el, $, clear } from '../ui/dom.js';
import { PROVIDERS, listModels, generate, ProviderError } from './providers.js';
import {
  systemPrompt,
  planPrompt,
  draftPrompt,
  revisePrompt,
  parsePlan,
  parseArticle,
} from './prompts.js';
import {
  textWidth,
  TITLE_FONT_PX,
  TITLE_MAX_PX,
  DESCRIPTION_FONT_PX,
  DESCRIPTION_MAX_PX_MOBILE,
} from '../text/pixels.js';

const SETTINGS_KEY = 'seo-checker:writer:settings';
const KEY_PREFIX = 'seo-checker:writer:key:';
const MAX_REVISIONS = 2;
const PASS = 81;
// Problems the model can't fix by rewriting text (images) or that need the writer's own data.
const NOT_FIXABLE = new Set([
  'media',
  'image-alt',
  'alt-length',
  'image-filenames',
  'kw-in-alt',
  'kw-history',
  'kw-in-url',
  'url-length',
  'grammar',
]);

// ---------- settings and key (key only in this browser) ----------
const settings = (() => {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
  } catch {
    return {};
  }
})();
const saveSettings = () => {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* ignore */
  }
};
function loadKey(provider) {
  try {
    return (
      localStorage.getItem(KEY_PREFIX + provider) ||
      sessionStorage.getItem(KEY_PREFIX + provider) ||
      ''
    );
  } catch {
    return '';
  }
}
function storeKey(provider, key, remember) {
  try {
    localStorage.removeItem(KEY_PREFIX + provider);
    sessionStorage.removeItem(KEY_PREFIX + provider);
    if (key) (remember ? localStorage : sessionStorage).setItem(KEY_PREFIX + provider, key);
  } catch {
    /* ignore */
  }
}

const providerSel = $('#w-provider');
for (const [id, p] of Object.entries(PROVIDERS))
  providerSel.append(el('option', { value: id }, p.label));
providerSel.value = settings.provider || 'anthropic';

function cfg() {
  return {
    provider: providerSel.value,
    key: $('#w-key').value.trim(),
    model: $('#w-model').value.trim(),
    baseUrl: $('#w-base').value.trim(),
  };
}

function showProvider() {
  const id = providerSel.value;
  const p = PROVIDERS[id];
  const key = loadKey(id);
  $('#w-key').value = key;
  $('#w-remember').checked = Boolean(key) && localStorage.getItem(KEY_PREFIX + id) !== null;
  $('#w-base-field').hidden = !p.needsBaseUrl;
  $('#w-base').value = settings.baseUrl || '';
  $('#w-model').value = settings.models?.[id] || p.defaultModel;
  clear($('#w-key-hint'));
  $('#w-key-hint').append(
    p.keyHint + ' ',
    p.keyUrl
      ? el('a', { href: p.keyUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Get a key ↗')
      : '',
  );
  clear($('#w-models'));
  $('#w-model-hint').textContent = '';
  if (key) loadModelList();
}

let modelsFor = '';
async function loadModelList() {
  const c = cfg();
  if (!c.key || (PROVIDERS[c.provider].needsBaseUrl && !c.baseUrl)) return;
  const sig = `${c.provider}|${c.baseUrl}|${c.key.slice(-6)}`;
  if (sig === modelsFor) return;
  modelsFor = sig;
  $('#w-model-hint').textContent = 'Loading models…';
  try {
    const ids = await listModels(c);
    clear($('#w-models'));
    for (const id of ids) $('#w-models').append(el('option', { value: id }));
    if (!$('#w-model').value && ids[0]) $('#w-model').value = ids[0];
    $('#w-model-hint').textContent = `${ids.length} models available with this key.`;
  } catch (error) {
    modelsFor = '';
    $('#w-model-hint').textContent = error.message;
  }
}

providerSel.addEventListener('change', () => {
  settings.provider = providerSel.value;
  saveSettings();
  modelsFor = '';
  showProvider();
});
$('#w-key').addEventListener('change', () => {
  storeKey(providerSel.value, $('#w-key').value.trim(), $('#w-remember').checked);
  loadModelList();
});
$('#w-remember').addEventListener('change', () =>
  storeKey(providerSel.value, $('#w-key').value.trim(), $('#w-remember').checked),
);
$('#w-base').addEventListener('change', () => {
  settings.baseUrl = $('#w-base').value.trim();
  saveSettings();
  loadModelList();
});
$('#w-model').addEventListener('change', () => {
  settings.models = { ...settings.models, [providerSel.value]: $('#w-model').value.trim() };
  saveSettings();
});
$('#w-key-show').addEventListener('click', (e) => {
  const input = $('#w-key');
  input.type = input.type === 'password' ? 'text' : 'password';
  e.target.textContent = input.type === 'password' ? 'Show' : 'Hide';
});
showProvider();

// ---------- notices ----------
function notify(message) {
  const box = $('#notice');
  clear(box);
  box.append(el('span', {}, message));
  box.hidden = false;
  clearTimeout(notify.t);
  notify.t = setTimeout(() => (box.hidden = true), 8000);
}

// ---------- brief ----------
const lines = (s) =>
  s
    .split(/\n+/)
    .map((x) => x.trim())
    .filter((x) => /^https?:\/\//.test(x));
function readBrief() {
  return {
    topic: $('#b-topic').value.trim(),
    keyword: $('#b-keyword').value.trim(),
    contentType: $('#b-type').value,
    dialect: $('#b-dialect').value,
    tone: $('#b-tone').value,
    audience: $('#b-audience').value.trim(),
    notes: $('#b-notes').value.trim(),
    site: $('#b-site').value.trim(),
    related: $('#b-related').value.trim(),
    internal: lines($('#b-internal').value).join('\n'),
    external: lines($('#b-external').value).join('\n'),
  };
}

function ready() {
  const c = cfg();
  if (!c.key) return 'Add your API key first (step 1).';
  if (!c.model) return 'Choose a model (step 1).';
  if (PROVIDERS[c.provider].needsBaseUrl && !c.baseUrl) return 'Add the API address (step 1).';
  return '';
}

// ---------- plan ----------
let brief = null;
let plan = null;

$('#w-brief').addEventListener('submit', (e) => {
  e.preventDefault();
  makePlan();
});
$('#p-replan').addEventListener('click', makePlan);

async function makePlan() {
  const problem = ready();
  if (problem) return notify(problem);
  brief = readBrief();
  const btn = $('#w-plan-btn');
  btn.disabled = true;
  btn.textContent = 'Planning…';
  try {
    const text = await generate(cfg(), {
      system: systemPrompt(brief),
      prompt: planPrompt(brief),
      json: true,
      maxTokens: 8000,
    });
    plan = parsePlan(text);
    showPlan();
  } catch (error) {
    notify(
      error instanceof ProviderError
        ? error.message
        : `The plan couldn’t be read (${error.message}). Try again.`,
    );
  } finally {
    btn.disabled = false;
    btn.textContent = 'Plan the article';
  }
}

function countHints() {
  const t = $('#p-title').value;
  const m = $('#p-meta').value;
  const tw = textWidth(t, TITLE_FONT_PX);
  const mw = textWidth(m, DESCRIPTION_FONT_PX);
  $('#p-title-count').textContent =
    `${t.length} characters · ${Math.round(tw)} of ${TITLE_MAX_PX}px${tw > TITLE_MAX_PX ? ' – too wide' : ''}`;
  $('#p-meta-count').textContent =
    `${m.length} characters · ${Math.round(mw)} of ${DESCRIPTION_MAX_PX_MOBILE}px on mobile${mw > DESCRIPTION_MAX_PX_MOBILE ? ' – may be cut' : ''}`;
}
$('#p-title').addEventListener('input', countHints);
$('#p-meta').addEventListener('input', countHints);

function sectionItem(s = { h2: '', points: [] }) {
  const li = el('li', { class: 'plan-section' });
  const h2 = el('input', {
    class: 'plan-section__h2',
    value: s.h2,
    'aria-label': 'Section heading (H2)',
  });
  const pts = el('textarea', {
    class: 'plan-section__points',
    rows: '2',
    'aria-label': 'What this section covers, one point per line',
  });
  pts.value = s.points.join('\n');
  li.append(
    h2,
    pts,
    el('button', { type: 'button', class: 'linkish', onclick: () => li.remove() }, 'Remove'),
  );
  return li;
}

function showPlan() {
  $('#p-title').value = plan.title;
  $('#p-meta').value = plan.metaDescription;
  $('#p-h1').value = plan.h1;
  $('#p-slug').value = plan.slug;
  const list = $('#p-sections');
  clear(list);
  plan.sections.forEach((s) => list.append(sectionItem(s)));
  countHints();
  $('#w-plan').hidden = false;
  $('#w-plan').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
$('#p-add').addEventListener('click', () => $('#p-sections').append(sectionItem()));

function readPlan() {
  return {
    title: $('#p-title').value.trim(),
    metaDescription: $('#p-meta').value.trim(),
    h1: $('#p-h1').value.trim(),
    slug: $('#p-slug')
      .value.trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, ''),
    sections: [...$('#p-sections').children]
      .map((li) => ({
        h2: li.querySelector('.plan-section__h2').value.trim(),
        points: li
          .querySelector('.plan-section__points')
          .value.split('\n')
          .map((x) => x.trim())
          .filter(Boolean),
      }))
      .filter((s) => s.h2),
  };
}

// ---------- analysis (the same worker the checker uses) ----------
const worker = new AnalyzerWorker();
let reqId = 0;
const waiting = new Map();
worker.onmessage = ({ data }) => {
  if (!data.id || !waiting.has(data.id)) return;
  const { resolve, reject } = waiting.get(data.id);
  waiting.delete(data.id);
  if (data.ok) resolve(data.analysis);
  else reject(new Error(data.error));
};
function analyse(doc, inputs) {
  const id = ++reqId;
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    worker.postMessage({ id, doc, inputs, userWords: [], grammar: false, spelling: true });
  });
}

// Markdown → the editor's document (exactly what the checker would see).
const preview = createEditor($('#w-editor'), {
  onUpdate() {},
  notify,
  onTitleCandidate() {},
  onImageInserted() {},
});
preview.setEditable(false);

function toDoc(markdown) {
  const root = markdownToDom(markdown, document);
  preview.commands.setContent(root.innerHTML, { emitUpdate: false });
  return preview.getJSON();
}

function pageUrl(b, slug) {
  const host =
    b.site ||
    (b.internal.split('\n')[0] ? new URL(b.internal.split('\n')[0]).origin : 'https://example.com');
  return `${host.replace(/\/+$/, '')}/${slug}`;
}

function inputsFor(b, article, slug) {
  return {
    keyword: b.keyword,
    title: article.title,
    metaDescription: article.metaDescription,
    url: pageUrl(b, slug),
    contentType: b.contentType,
    language: 'en',
    relatedTerms: b.related
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
      .join('\n'),
    now: new Date().toISOString(),
  };
}

const fixable = (a, b) =>
  a.checks.filter(
    (c) =>
      (c.status === 'bad' || (c.status === 'warn' && c.tier !== 'tip')) &&
      !NOT_FIXABLE.has(c.id) &&
      !(c.id === 'internal-links' && !b.internal) &&
      !((c.id === 'external-links' || c.id === 'dofollow-external') && !b.external),
  );

// ---------- write ----------
let result = null;
$('#w-write-btn').addEventListener('click', write);
$('#w-again').addEventListener('click', write);

function stepper() {
  const list = $('#w-steps');
  clear(list);
  $('#w-progress').hidden = false;
  return (text, state = 'doing') => {
    const prev = list.lastElementChild;
    if (prev && prev.dataset.state === 'doing') prev.dataset.state = 'done';
    const li = el('li', { dataset: { state } }, text);
    list.append(li);
    return li;
  };
}

async function write() {
  const problem = ready();
  if (problem) return notify(problem);
  if (!brief) brief = readBrief();
  plan = readPlan();
  if (!plan.sections.length) return notify('Add at least one section to the plan.');
  const btn = $('#w-write-btn');
  btn.disabled = true;
  $('#w-result').hidden = true;
  const step = stepper();
  $('#w-progress').scrollIntoView({ behavior: 'smooth', block: 'start' });
  const system = systemPrompt(brief);
  try {
    step(`Writing with ${$('#w-model').value}… (this can take a minute)`);
    let article = parseArticle(await generate(cfg(), { system, prompt: draftPrompt(brief, plan) }));
    article.title ||= plan.title;
    article.metaDescription ||= plan.metaDescription;
    let best = null;
    for (let round = 0; ; round++) {
      step(round ? `Checking the revision (round ${round})…` : 'Checking it against the 50 rules…');
      const analysis = await analyse(toDoc(article.markdown), inputsFor(brief, article, plan.slug));
      const scored = {
        article,
        analysis,
        total: analysis.scores.seo.value + analysis.scores.readability.value,
      };
      if (!best || scored.total > best.total) best = scored;
      const passed = analysis.scores.seo.value >= PASS && analysis.scores.readability.value >= PASS;
      const todo = fixable(analysis, brief);
      if (
        (passed && !todo.some((c) => c.status === 'bad')) ||
        !todo.length ||
        round >= MAX_REVISIONS
      )
        break;
      step(
        `Fixing ${todo.length} problem${todo.length === 1 ? '' : 's'}: ${todo
          .slice(0, 3)
          .map((c) => c.label)
          .join(', ')}${todo.length > 3 ? '…' : ''}`,
      );
      const revised = parseArticle(
        await generate(cfg(), { system, prompt: revisePrompt(brief, article, todo) }),
      );
      article = {
        ...revised,
        title: revised.title || article.title,
        metaDescription: revised.metaDescription || article.metaDescription,
      };
    }
    step('Done.', 'done');
    showResult(best);
  } catch (error) {
    const li = step(
      error instanceof ProviderError ? error.message : `Something went wrong: ${error.message}`,
      'error',
    );
    li.append(' ', el('button', { type: 'button', class: 'linkish', onclick: write }, 'Try again'));
  } finally {
    btn.disabled = false;
  }
}

function scoreBadge(name, s) {
  const tone = s.value >= PASS ? 'good' : s.value > 50 ? 'warn' : 'bad';
  return el(
    'div',
    { class: `result-score result-score--${tone}` },
    el('strong', {}, String(s.value)),
    el('span', {}, name),
  );
}

function showResult(best) {
  result = best;
  const { article, analysis } = best;
  toDoc(article.markdown); // show the best version in the preview
  const sc = $('#w-scores');
  clear(sc);
  sc.append(
    scoreBadge('SEO', analysis.scores.seo),
    scoreBadge('Readability', analysis.scores.readability),
    el(
      'p',
      { class: 'hint' },
      `${analysis.stats.words.toLocaleString('en-US')} words · checked with the same rules as the checker`,
    ),
  );
  const left = analysis.checks.filter((c) => c.status === 'bad' || c.status === 'warn');
  const box = $('#w-left');
  clear(box);
  if (left.length)
    box.append(
      el('p', { class: 'result-left__title' }, `Still to do in the checker (${left.length}):`),
      el(
        'ul',
        { class: 'result-left' },
        ...left.slice(0, 12).map((c) => el('li', {}, el('strong', {}, c.label), ` – ${c.msg}`)),
      ),
    );
  const meta = $('#w-meta');
  clear(meta);
  meta.append(
    el('p', {}, el('strong', {}, 'SEO title: '), article.title),
    el('p', {}, el('strong', {}, 'Meta description: '), article.metaDescription),
    el('p', {}, el('strong', {}, 'URL: '), pageUrl(brief, plan.slug)),
  );
  $('#w-result').hidden = false;
  $('#w-result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------- hand-off ----------
$('#w-open').addEventListener('click', () => {
  if (!result) return;
  const { article } = result;
  const doc = toDoc(article.markdown);
  const inputs = inputsFor(brief, article, plan.slug);
  delete inputs.now;
  saveDraft({
    doc,
    inputs: { pillar: brief.contentType === 'pillar', ...inputs },
    pageH1: [],
    htmlLang: 'en',
  });
  location.href = '../';
});

const fullMarkdown = () =>
  result
    ? `<!-- SEO title: ${result.article.title} -->\n<!-- Meta description: ${result.article.metaDescription} -->\n\n${result.article.markdown}\n`
    : '';
$('#w-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(fullMarkdown());
    notify('Markdown copied.');
  } catch {
    notify('Copy failed: select the text in the preview instead.');
  }
});
$('#w-download').addEventListener('click', () => {
  const blob = new Blob([fullMarkdown()], { type: 'text/markdown' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `${plan.slug || 'article'}.md` });
  document.body.append(a);
  a.click();
  a.remove();
});
