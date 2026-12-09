import { basicChecks } from './basic.js';
import { additionalChecks } from './additional.js';
import { titleChecks } from './title.js';
import { readabilityChecks } from './readability.js';
import { linkChecks } from './links.js';
import { answerChecks } from './answer.js';
import { a11yChecks } from './a11y.js';
import { qualityChecks } from './quality.js';
import { NO_KEYWORD } from './helpers.js';

/**
 * @typedef {{
 *   id: string, label: string, group: string,
 *   score: 'seo'|'readability'|'technical'|'a11y',
 *   tier: 'critical'|'important'|'recommended'|'tip' | ((a: object) => string),
 *   evidence: 'google'|'best-practice'|'ctr-heuristic',
 *   source: string, needsKeyword?: boolean,
 *   appliesTo?: (a: object) => boolean, skipMsg?: string | ((a: object) => string),
 *   run: (a: object) => {status: 'good'|'warn'|'bad'|'skip', msg: string, tip?: string,
 *     value?: number, items?: {from: number, to: number, label: string}[], evidence?: string}
 * }} CheckDef
 */

export const GROUPS = [
  'Basic SEO',
  'Additional',
  'Title readability',
  'Content readability',
  'Writing quality',
  'Links and media',
  'Answer readiness',
  'Accessibility',
];

/** @type {CheckDef[]} in catalogue order */
export const CHECKS = [
  ...basicChecks,
  ...additionalChecks,
  ...titleChecks,
  ...readabilityChecks,
  ...qualityChecks,
  ...linkChecks,
  ...answerChecks,
  ...a11yChecks,
];

export const SOURCES = {
  starter: 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide',
  snippet: 'https://developers.google.com/search/docs/appearance/snippet',
  title: 'https://developers.google.com/search/docs/appearance/title-link',
  linktext: 'https://developer.chrome.com/docs/lighthouse/seo/link-text',
  images: 'https://developers.google.com/search/docs/appearance/google-images',
  spam: 'https://developers.google.com/search/docs/essentials/spam-policies',
  helpful: 'https://developers.google.com/search/docs/fundamentals/creating-helpful-content',
  links: 'https://developers.google.com/search/docs/crawling-indexing/links-crawlable',
  rankmath: 'https://rankmath.com/kb/score-100-in-tests/',
};

export const WEIGHTS = { critical: 5, important: 3, recommended: 2, tip: 0.5 };

/** Run every check against the analysis context, in catalogue order. */
export function runChecks(ctx, checks = CHECKS) {
  return checks.map((def) => {
    const tier = typeof def.tier === 'function' ? def.tier(ctx) : def.tier;
    const base = {
      id: def.id,
      label: def.label,
      group: def.group,
      score: def.score,
      tier,
      weight: WEIGHTS[tier],
      evidence: def.evidence,
      source: SOURCES[def.source] || '',
    };
    let result;
    if (def.needsKeyword && !ctx.keyword) result = { status: 'skip', msg: NO_KEYWORD };
    else if (def.appliesTo && !def.appliesTo(ctx)) {
      const msg =
        typeof def.skipMsg === 'function' ? def.skipMsg(ctx) : def.skipMsg || 'Not applicable.';
      result = { status: 'skip', msg };
    } else {
      try {
        result = def.run(ctx);
      } catch (error) {
        result = {
          status: 'skip',
          msg: 'This check could not run on this content.',
          error: String(error?.message || error),
        };
      }
    }
    return { ...base, ...result, evidence: result.evidence || def.evidence };
  });
}
