import { el, clear } from '../ui/dom.js';
import { scoreRing } from './rings.js';
import { searchPreview } from './preview.js';

const ICON = { good: '✓', warn: '!', bad: '✕', skip: '–' };
const STATUS_TEXT = { good: 'Passed', warn: 'Warning', bad: 'Failed', skip: 'Skipped' };
const EVIDENCE = {
  google: ['Google', 'In Google’s documentation or Lighthouse'],
  'best-practice': ['Best practice', 'Established SEO best practice'],
  'ctr-heuristic': ['CTR tip', 'Click-through heuristic: can help clicks, not rankings'],
};
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/**
 * Render the report. The UI only renders; all logic lives in analyze().
 * @param {HTMLElement} root
 * @param {object} a  Analysis
 * @param {{filter: 'problems'|'all', preview: 'desktop'|'mobile', history: string|null,
 *   onChange: () => void, onCopy: () => void, onExport: () => void,
 *   onClearHistory: () => void, onShowWhere?: (check: object) => void}} ui
 */
export function renderReport(root, a, ui) {
  clear(root);
  if (!a.stats.words) {
    root.append(welcomeBlock(ui));
    return;
  }
  const blocks = [
    scoresBlock(a, ui),
    finalCheckNote(),
    fixFirstBlock(a, ui),
    statsBlock(a, ui),
    previewBlock(a, ui),
    ui.history
      ? el(
          'p',
          { class: 'history-note' },
          `You analysed “${a.inputs.keyword}” before on this device on ${ui.history}. `,
          el(
            'button',
            { type: 'button', class: 'linkish', onclick: ui.onClearHistory },
            'Clear keyword history',
          ),
        )
      : null,
    controlsBlock(a, ui),
    ...a.groups.map((g) => groupBlock(g, a, ui)),
  ].filter(Boolean); // append() would print a null as the text "null"
  root.append(...blocks);
}

/** Keys of every collapsible section, in page order. */
function sectionKeys(a) {
  return ['fix', 'stats', 'preview', ...a.groups.map((g) => `group-${slug(g.name)}`)];
}

/**
 * A section that can be opened and closed. Its state lives in ui.collapsed, so
 * it survives the re-render that happens on every edit.
 * @param {string} key
 * @param {object} ui
 * @param {Node[]} head  Content of the clickable header (heading first)
 * @param {Node[]} body
 */
function collapsible(key, ui, head, body) {
  const details = el(
    'details',
    {
      class: 'fold',
      open: !ui.collapsed?.has(key),
      dataset: { fold: key },
      ontoggle: (e) => {
        if (!ui.collapsed) return;
        if (e.currentTarget.open) ui.collapsed.delete(key);
        else ui.collapsed.add(key);
        syncFoldAllButton(e.currentTarget.closest('.report'));
      },
    },
    el(
      'summary',
      { class: 'fold__head' },
      ...head,
      el('span', { class: 'fold__chev', 'aria-hidden': 'true' }),
    ),
    el('div', { class: 'fold__body' }, ...body),
  );
  return details;
}

/** Open every closed section that contains the element with this id. */
function reveal(id, ui) {
  const target = document.getElementById(id);
  for (let d = target?.closest('details'); d; d = d.parentElement?.closest('details')) {
    d.open = true;
    ui.collapsed?.delete(d.dataset.fold);
  }
}
const revealLink = (ui) => (e) => reveal(e.currentTarget.getAttribute('href').slice(1), ui);

function syncFoldAllButton(root) {
  const btn = root?.querySelector('#fold-all');
  if (!btn) return;
  const anyOpen = [...root.querySelectorAll('details.fold')].some((d) => d.open);
  btn.textContent = anyOpen ? 'Collapse all' : 'Expand all';
  btn.setAttribute('aria-expanded', String(anyOpen));
}

function welcomeBlock(ui) {
  const steps = [
    [
      'Paste',
      'your article from Google Docs, Word, Notion or a web page. Headings, links and images are kept.',
    ],
    ['Add', 'your focus keyword, SEO title and meta description.'],
    ['Fix', 'the top issues. Both scores update as you type.'],
  ];
  return el(
    'section',
    { class: 'card welcome' },
    el(
      'div',
      { class: 'welcome__art', 'aria-hidden': 'true' },
      el('span', { class: 'welcome__dot welcome__dot--a' }),
      el('span', { class: 'welcome__dot welcome__dot--b' }),
      el('span', { class: 'welcome__dot welcome__dot--c' }),
    ),
    el('h2', {}, 'Your report appears here'),
    el(
      'ol',
      { class: 'welcome__steps' },
      steps.map(([b, t]) => el('li', {}, el('strong', {}, b), ' ', t)),
    ),
    ui.onLoadSample
      ? el(
          'button',
          {
            type: 'button',
            class: 'btn btn--primary',
            id: 'welcome-sample',
            onclick: ui.onLoadSample,
          },
          'Try it with a sample article',
        )
      : null,
    el('p', { class: 'hint' }, 'Everything runs in your browser. Nothing you paste is uploaded.'),
  );
}

function finalCheckNote() {
  return el(
    'div',
    { class: 'report-note', role: 'note', 'aria-label': 'About these scores' },
    el('span', { class: 'report-note__icon', 'aria-hidden': 'true' }, 'i'),
    el(
      'p',
      {},
      el('strong', {}, 'Scored against Google’s guidelines. '),
      'Do your final SEO check inside your website too. Your SEO plugin (such as Rank Math or Yoast) is connected to your site, so it knows your other pages, your data and your goals, and can guide you further.',
    ),
  );
}

const BANDS = [
  { key: 'poor', from: 0, to: 50, label: 'Poor' },
  { key: 'needs-work', from: 51, to: 80, label: 'Needs work' },
  { key: 'good', from: 81, to: 100, label: 'Good' },
];

/** One line on where the score stands and what it takes to reach the next band. */
function nextStep(score) {
  if (score.gated) return 'Add a focus keyword to get this score.';
  if (score.value === null || score.value === undefined) return 'Add content to get this score.';
  if (score.cap)
    return 'Fix the writing-quality issue first: other fixes can’t lift a capped score.';
  if (score.capped) return 'Held at 50 by a failed critical check. Fix it to unlock the rest.';
  const v = score.value;
  if (v >= 100) return 'Perfect score.';
  if (v >= 81) return `In the top band · ${100 - v} pts to a perfect 100`;
  if (v >= 51) return `${81 - v} pts to reach Good`;
  return `${51 - v} pts to reach Needs work`;
}

/** Score card for one score: ring, check counts, band meter and next step. */
function scoreTile(name, key, a) {
  const score = a.scores[key];
  const checks = a.checks.filter((c) => c.score === key && c.status !== 'skip');
  const count = (st) => checks.filter((c) => c.status === st).length;
  const off = score.gated || score.value === null || score.value === undefined;
  const pill = (st, n, word) =>
    el(
      'span',
      { class: `score-tile__count score-tile__count--${st}`, title: `${n} ${word}` },
      el('span', { 'aria-hidden': 'true' }, ICON[st]),
      ` ${n}`,
      el('span', { class: 'sr-only' }, ` ${word}`),
    );
  return el(
    'div',
    { class: `score-tile score-tile--${off ? 'none' : score.band}` },
    score.cap
      ? el(
          'p',
          { class: 'cap-banner', role: 'note' },
          `${name} capped at ${score.cap.max}: ${score.cap.reason}.`,
        )
      : null,
    scoreRing(name, score),
    el(
      'div',
      { class: 'score-tile__counts' },
      pill('good', count('good'), 'passed'),
      pill('warn', count('warn'), 'warnings'),
      pill('bad', count('bad'), 'failed'),
    ),
    el(
      'div',
      { class: 'band-meter', 'aria-hidden': 'true' },
      BANDS.map((b) =>
        el('span', {
          class: `band-meter__seg band-meter__seg--${b.key}${!off && score.band === b.key ? ' is-current' : ''}`,
          style: `flex: ${b.to - b.from + 1}`,
          title: `${b.label}: ${b.from}–${b.to}`,
        }),
      ),
      off
        ? null
        : el('span', {
            class: 'band-meter__mark',
            style: `left: ${Math.min(100, Math.max(0, score.value))}%`,
          }),
    ),
    el('p', { class: 'score-tile__next' }, nextStep(score)),
  );
}

function scoresBlock(a, ui) {
  const n = a.scores.a11y.issues;
  const top = a.fixFirst.find((f) => f.gain > 0);
  const total = a.checks.filter((c) => c.status !== 'skip');
  const passed = total.filter((c) => c.status === 'good').length;
  return el(
    'section',
    { class: 'scores', 'aria-labelledby': 'scores-h' },
    el(
      'div',
      { class: 'scores__head' },
      el('h2', { id: 'scores-h' }, 'Your scores'),
      el('span', { class: 'scores__meta' }, `${passed} of ${total.length} checks passed`),
    ),
    el(
      'div',
      { class: 'scores__tiles' },
      scoreTile('SEO', 'seo', a),
      scoreTile('Readability', 'readability', a),
    ),
    el(
      'div',
      { class: 'scores__foot' },
      top
        ? el(
            'a',
            {
              class: 'scores__next',
              href: `#check-${top.id}`,
              onclick: revealLink(ui),
            },
            el('span', { class: 'scores__next-k' }, 'Biggest win'),
            el('span', { class: 'scores__next-v' }, top.label),
            el(
              'span',
              { class: 'fix__gain' },
              `+${top.gain} ${top.score === 'seo' ? 'SEO' : 'Read'}`,
            ),
          )
        : null,
      el(
        'a',
        {
          class: `a11y-chip${n ? ' a11y-chip--warn' : ''}`,
          href: '#group-accessibility',
          onclick: revealLink(ui),
        },
        el('span', { 'aria-hidden': 'true' }, '♿'),
        ` ${n} accessibility tip${n === 1 ? '' : 's'}`,
      ),
    ),
  );
}

function fixFirstBlock(a, ui) {
  const head = (extra) => [el('h2', { id: 'fix-h' }, 'Fix these first'), extra];
  if (!a.fixFirst.length) {
    return el(
      'section',
      { class: 'card fix fix--done', 'aria-labelledby': 'fix-h' },
      collapsible('fix', ui, head(null), [
        el(
          'p',
          {},
          a.stats.words
            ? '🎉 Nothing important left to fix.'
            : 'Paste or write your article to get started.',
        ),
      ]),
    );
  }
  const count = a.fixFirst.length;
  return el(
    'section',
    { class: 'card fix', 'aria-labelledby': 'fix-h' },
    collapsible('fix', ui, head(el('span', { class: 'fold__count' }, `${count} to fix`)), [
      el(
        'ol',
        { class: 'fix__list' },
        a.fixFirst.map((f) =>
          el(
            'li',
            { class: `fix__item fix__item--${f.status}` },
            el(
              'a',
              { href: `#check-${f.id}`, onclick: revealLink(ui) },
              el('span', { class: 'fix__label' }, f.label),
              f.gain > 0
                ? el(
                    'span',
                    {
                      class: 'fix__gain',
                      title: `Adds about ${f.gain} points to the ${f.score === 'seo' ? 'SEO' : 'Readability'} score`,
                    },
                    `+${f.gain} ${f.score === 'seo' ? 'SEO' : 'Read'}`,
                  )
                : null,
            ),
            el('p', { class: 'fix__tip' }, f.tip || f.msg),
          ),
        ),
      ),
    ]),
  );
}

function statsBlock(a, ui) {
  const s = a.stats;
  const items = [
    ['Words', s.words.toLocaleString('en-US')],
    ['Reading time', `${s.readingMinutes} min`],
    ['Sentences', s.sentences],
    ['Paragraphs', s.paragraphs],
    ['Headings', s.headings],
    ['Links', `${s.internalLinks} in · ${s.externalLinks} out`],
    ['Media', s.media],
    ['Keyword', a.inputs.keyword ? `${s.keywordUses}× · ${s.keywordDensity}%` : '—'],
    ['Language', `${a.language.name}${a.language.source === 'override' ? '' : ' (detected)'}`],
    [
      'Unknown words',
      s.unknownWordsPct === null || s.unknownWordsPct === undefined ? '—' : `${s.unknownWordsPct}%`,
    ],
    [
      'Grammar issues',
      s.grammarIssues === null || s.grammarIssues === undefined ? 'Not checked' : s.grammarIssues,
    ],
  ];
  return el(
    'section',
    { class: 'card stats-card', 'aria-labelledby': 'stats-h' },
    collapsible(
      'stats',
      ui,
      [
        el('h2', { id: 'stats-h' }, 'Content stats'),
        el(
          'span',
          { class: 'fold__count' },
          `${s.words.toLocaleString('en-US')} words · ${s.readingMinutes} min`,
        ),
      ],
      [
        el(
          'dl',
          { class: 'stats' },
          items.map(([k, v]) =>
            el('div', { class: 'stat' }, el('dt', {}, k), el('dd', {}, String(v))),
          ),
        ),
      ],
    ),
  );
}

function previewBlock(a, ui) {
  // Switching device swaps only the preview, so the page never jumps.
  let serp = searchPreview(a, ui.preview);
  const tabs = [];
  const tab = (mode, label) => {
    const t = el(
      'button',
      {
        type: 'button',
        role: 'tab',
        class: 'seg__btn',
        'aria-selected': String(ui.preview === mode),
        dataset: { focusKey: `preview-${mode}` },
        onclick: () => {
          ui.preview = mode;
          ui.previewAuto = false;
          for (const other of tabs) other.setAttribute('aria-selected', String(other === t));
          const next = searchPreview(a, mode);
          serp.replaceWith(next);
          serp = next;
        },
      },
      label,
    );
    tabs.push(t);
    return t;
  };
  return el(
    'section',
    { class: 'card preview', 'aria-labelledby': 'preview-h' },
    collapsible(
      'preview',
      ui,
      [el('h2', { id: 'preview-h' }, 'Google preview')],
      [
        el(
          'div',
          { class: 'seg preview__tabs', role: 'tablist', 'aria-label': 'Preview device' },
          tab('desktop', 'Desktop'),
          tab('mobile', 'Mobile'),
        ),
        serp,
      ],
    ),
  );
}

function controlsBlock(a, ui) {
  const keys = sectionKeys(a);
  const anyOpen = keys.some((k) => !ui.collapsed?.has(k));
  const opt = (value, label) =>
    el(
      'button',
      {
        type: 'button',
        class: 'seg__btn',
        'aria-pressed': String(ui.filter === value),
        dataset: { focusKey: `filter-${value}` },
        onclick: () => {
          ui.filter = value;
          ui.onChange();
        },
      },
      label,
    );
  return el(
    'div',
    { class: 'controls' },
    el(
      'div',
      { class: 'seg', role: 'group', 'aria-label': 'Show checks' },
      opt('problems', 'Problems only'),
      opt('all', 'All checks'),
    ),
    el(
      'button',
      {
        type: 'button',
        class: 'btn btn--ghost controls__fold',
        id: 'fold-all',
        'aria-expanded': String(anyOpen),
        onclick: (e) => {
          const root = e.currentTarget.closest('.report');
          const open = e.currentTarget.getAttribute('aria-expanded') !== 'true';
          for (const d of root.querySelectorAll('details.fold')) d.open = open;
          if (ui.collapsed) {
            ui.collapsed.clear();
            if (!open) keys.forEach((k) => ui.collapsed.add(k));
          }
          syncFoldAllButton(root);
        },
      },
      anyOpen ? 'Collapse all' : 'Expand all',
    ),
    el(
      'div',
      { class: 'controls__export' },
      el(
        'button',
        { type: 'button', class: 'btn btn--ghost', id: 'copy-report', onclick: ui.onCopy },
        'Copy report',
      ),
      el(
        'button',
        { type: 'button', class: 'btn btn--ghost', id: 'export-json', onclick: ui.onExport },
        'Download JSON',
      ),
    ),
  );
}

function groupBlock(g, a, ui) {
  const checks = a.checks.filter((c) => c.group === g.name);
  const shown =
    ui.filter === 'all' ? checks : checks.filter((c) => c.status === 'bad' || c.status === 'warn');
  const tone = g.errors ? 'warn' : 'good';
  return el(
    'section',
    {
      class: `card group group--${tone}`,
      id: `group-${slug(g.name)}`,
      'aria-labelledby': `gh-${slug(g.name)}`,
    },
    collapsible(
      `group-${slug(g.name)}`,
      ui,
      [
        el('h3', { class: 'group__title', id: `gh-${slug(g.name)}` }, g.name),
        el(
          'span',
          { class: `group__summary group__summary--${tone}` },
          g.summary + (g.tips ? ` · ${g.tips} tip${g.tips === 1 ? '' : 's'}` : ''),
        ),
      ],
      [
        shown.length
          ? el(
              'ul',
              { class: 'checks' },
              shown.map((c) => checkItem(c, ui)),
            )
          : el(
              'p',
              { class: 'group__empty' },
              'No problems here. Choose “All checks” to see every result.',
            ),
      ],
    ),
  );
}

function checkItem(c, ui) {
  const [badge, badgeTitle] = EVIDENCE[c.evidence];
  const failed = c.status === 'bad' || c.status === 'warn';
  return el(
    'li',
    { class: `check check--${c.status}`, id: `check-${c.id}`, dataset: { checkId: c.id } },
    el(
      'span',
      { class: 'check__icon', role: 'img', 'aria-label': STATUS_TEXT[c.status] },
      ICON[c.status],
    ),
    el(
      'div',
      { class: 'check__body' },
      el(
        'div',
        { class: 'check__top' },
        el('span', { class: 'check__label' }, c.label),
        el('span', { class: `badge badge--${c.evidence}`, title: badgeTitle }, badge),
        c.tier === 'critical' && failed
          ? el('span', { class: 'badge badge--critical' }, 'Critical')
          : null,
      ),
      el('p', { class: 'check__msg' }, c.msg),
      failed && c.tip ? el('p', { class: 'check__tip' }, el('strong', {}, 'Fix: '), c.tip) : null,
      el(
        'div',
        { class: 'check__links' },
        failed && c.items?.length && ui.onShowWhere
          ? el(
              'button',
              { type: 'button', class: 'linkish', onclick: () => ui.onShowWhere(c) },
              'Show me where',
            )
          : null,
        failed && c.source
          ? el(
              'a',
              { href: c.source, target: '_blank', rel: 'noopener noreferrer', class: 'linkish' },
              'Why it matters ↗',
            )
          : null,
        c.id === 'spelling' && ui.onManageWords
          ? el(
              'button',
              { type: 'button', class: 'linkish', onclick: ui.onManageWords },
              'Manage my words',
            )
          : null,
      ),
      c.action === 'enable-grammar' && ui.onEnableGrammar
        ? el(
            'button',
            {
              type: 'button',
              class: 'btn btn--ghost btn--small check__action',
              onclick: ui.onEnableGrammar,
            },
            /couldn’t load/.test(c.msg) ? 'Try again' : 'Turn on grammar check',
          )
        : null,
      c.details?.kind === 'spelling' && c.details.unknown.length ? spellingList(c, ui) : null,
      c.details?.kind === 'grammar' && c.details.issues.length ? grammarList(c, ui) : null,
    ),
  );
}

/** Expandable list under a check; stays open across live re-renders. */
function subList(c, ui, summary, body) {
  const key = `list-${c.id}`;
  return el(
    'details',
    {
      class: 'sublist',
      open: Boolean(ui.openLists?.has(key)),
      ontoggle: (e) => {
        if (!ui.openLists) ui.openLists = new Set();
        if (e.currentTarget.open) ui.openLists.add(key);
        else ui.openLists.delete(key);
      },
    },
    el('summary', { class: 'sublist__head' }, summary),
    body,
  );
}

const showAt = (ui, id, items) => () => ui.onShowWhere?.({ id, items });

function spellingList(c, ui) {
  const words = c.details.unknown;
  return subList(
    c,
    ui,
    `Show ${words.length} unrecognised word${words.length === 1 ? '' : 's'}`,
    el(
      'ul',
      { class: 'qlist' },
      words.map((u) =>
        el(
          'li',
          { class: 'qlist__row' },
          el(
            'button',
            {
              type: 'button',
              class: 'qlist__word',
              title: 'Show me where',
              onclick: showAt(ui, `spelling:${u.word}`, u.items),
            },
            u.word,
          ),
          u.count > 1 ? el('span', { class: 'qlist__count' }, `×${u.count}`) : null,
          el(
            'span',
            { class: 'qlist__hint' },
            u.suggestions.length ? `→ ${u.suggestions.join(', ')}` : 'no suggestions',
          ),
          ui.onAddWord
            ? el(
                'button',
                {
                  type: 'button',
                  class: 'btn btn--ghost btn--small qlist__add',
                  onclick: () => ui.onAddWord(u.word),
                },
                'Add to my words',
              )
            : null,
        ),
      ),
    ),
  );
}

function grammarList(c, ui) {
  const issues = c.details.issues;
  return subList(
    c,
    ui,
    `Show ${issues.length} grammar issue${issues.length === 1 ? '' : 's'}`,
    el(
      'ul',
      { class: 'qlist' },
      issues.map((g, i) =>
        el(
          'li',
          { class: 'qlist__row qlist__row--grammar' },
          el(
            'button',
            {
              type: 'button',
              class: 'qlist__word',
              title: 'Show me where',
              disabled: !g.item,
              onclick: showAt(ui, `grammar:${i}`, g.item ? [g.item] : []),
            },
            g.problem || '…',
          ),
          g.suggestion ? el('span', { class: 'qlist__fix' }, `→ ${g.suggestion}`) : null,
          el('span', { class: 'qlist__msg' }, g.message),
        ),
      ),
    ),
  );
}
