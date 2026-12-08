# Free SEO Content Checker

A free, browser-only on-page SEO analyzer. Paste an article and get an SEO score,
a Readability score and a ranked list of fixes. Nothing leaves the browser.

Full specification: [SPEC.md](SPEC.md). Rules are calibrated against Google's own
documentation: [tests/calibration/google-rules.json](tests/calibration/google-rules.json).

## Commands

| Command                    | What it does                                                                      |
| -------------------------- | --------------------------------------------------------------------------------- |
| `npm install`              | Install dependencies                                                              |
| `npm run dev`              | Local dev server                                                                  |
| `npm run build`            | Build one self-contained `dist/index.html` (works offline by double-click)        |
| `npm test`                 | Unit tests (Vitest)                                                               |
| `npm run test:coverage`    | Unit tests with coverage (90% lines required on parse/, text/, checks/, score.js) |
| `npm run test:e2e`         | Build, then browser tests (Playwright) on `dist/index.html` via `file://`         |
| `npm run test:calibration` | Checks the rule engine against Google's documented rules                          |
| `npm run lint`             | ESLint, including the security bans (no innerHTML, eval, document.write…)         |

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
- [ ] Phase 5: polish
