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

## Build status

- [x] Phase 1: setup
- [x] Phase 2: text and parsing
- [ ] Phase 3: checks and scoring
- [ ] Phase 4: interface
- [ ] Phase 5: polish
