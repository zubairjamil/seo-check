# Free SEO Content Checker

A free, browser-only on-page SEO analyzer. Paste an article and get an SEO score,
a Readability score and a ranked list of fixes. Nothing leaves the browser.

Full specification: [SPEC.md](SPEC.md). Rules are calibrated against Google's own
documentation: [tests/calibration/google-rules.json](tests/calibration/google-rules.json).

## Commands

| Command                    | What it does                                                                                                                 |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `npm install`              | Install dependencies                                                                                                         |
| `npm run dev`              | Local dev server                                                                                                             |
| `npm run build`            | Build `dist/`: `index.html` works offline by double-click; keep `grammar-engine-*` next to it for the optional grammar check |
| `npm test`                 | Unit tests (Vitest)                                                                                                          |
| `npm run test:coverage`    | Unit tests with coverage (90% lines required on parse/, text/, checks/, score.js)                                            |
| `npm run test:e2e`         | Build, then browser tests (Playwright) on `dist/index.html` via `file://`                                                    |
| `npm run test:calibration` | Checks the rule engine against Google's documented rules                                                                     |
| `npm run lint`             | ESLint, including the security bans (no innerHTML, eval, document.write…)                                                    |

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173, reloads as you edit
npm run build      # dist/index.html: double-click it, works offline
```

## Deploy (Hostinger)

The live site is https://seo.saasnudge.com/, served from Hostinger. GitHub is
only used for version control (no CI, no deploy).

1. Build for the live address: `SITE_URL=https://seo.saasnudge.com/ npm run build`.
   With `SITE_URL` the build adds the canonical link, Open Graph data,
   breadcrumbs and `sitemap.xml`.
2. Copy `index.html`, `.htaccess`, `og-image.jpg`, `robots.txt`, `sitemap.xml`,
   `THIRD_PARTY_LICENSES.md` and `grammar-engine-*.wasm` from `dist/` to the
   site folder, and `dist/writer/index.html` to `writer/index.html`.
   (`grammar-engine-*.js` is only for the offline copy.)
3. Test the live site: `npm run check:live`.

## AI writer (`/writer/`)

A second page that writes articles to the checker's rules. Each visitor brings
their own key (Anthropic, Google Gemini, OpenAI, or any OpenAI-compatible API);
requests go straight from their browser to that provider, so the site has no
server code and no AI cost. Flow: brief → plan (editable) → draft → check with
the same analysis worker → up to two automatic revisions for failing checks →
open in the checker. The rules come from `src/writer/rules.js`, built from the
same presets and thresholds as the checks. Claude calls use the official
`@anthropic-ai/sdk` (browser mode).

## Writing quality

Spelling (nspell with the US and UK dictionaries plus `src/lang/en/custom-words.txt`),
natural sentences (function-word ratio) and grammar (Harper, loaded only when the
user clicks _Check grammar_) run in the analysis worker and count towards
Readability, with caps for broken text. On the web the grammar engine is
`grammar-engine-<version>.wasm`; offline it is the `.js` file of the same name.
Licences: [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## Calibration

- `tests/calibration/google-rules.json`: each rule quoted from Google's
  documentation, with the result the checks must give.
- `tests/calibration/rankmath/`: real posts compared with Rank Math. See its
  [README](tests/calibration/rankmath/README.md) for how to record a post, and
  [KNOWN_DIFFERENCES.md](KNOWN_DIFFERENCES.md) for where we disagree on purpose.

## Sample report

`node scripts/sample-report.mjs` prints the full report for the built-in sample
article. A copy is in [docs/sample-report.md](docs/sample-report.md).

## Adding a paste fixture

Open `tools/clipboard-capture.html` in a browser, paste from the editor you want
to support (Google Docs, Word, Notion…) and save the HTML into
`tests/fixtures/paste/` with an `.expected.json` next to it (heading, list, link
and image counts). The unit tests and the browser tests pick it up automatically.

## How to add a check

1. Add an object to the right group file in `src/checks/` (for example
   `additional.js`) with `id`, `label`, `tier`, `evidence`, `source` and a
   `run(context)` that returns `good(msg)`, `warn(msg, tip)` or `bad(msg, tip)`.
   Use `needsKeyword: true` or `appliesTo` to skip it when it doesn't apply.
2. Add tests for each threshold edge in `tests/unit/checks-*.test.js`.
3. If Google's documentation covers it, add the quote and the expectation to
   `tests/calibration/google-rules.json`.

The UI never needs to change: it renders whatever the registry returns.

## Build status

- [x] Phase 1: setup
- [x] Phase 2: text and parsing
- [x] Phase 3: checks and scoring
- [x] Phase 4: interface
- [x] Phase 5: polish (v1.0 complete)
