import { el, svg } from '../ui/dom.js';

const BAND_TEXT = { good: 'Good', 'needs-work': 'Needs work', poor: 'Poor', none: 'Not scored' };
const R = 42;
const C = 2 * Math.PI * R;

/**
 * Score ring (role="img" with a spoken label, SPEC 10).
 * @param {string} name  'SEO' | 'Readability'
 * @param {{value: number|null, band: string, gated?: boolean, capped?: boolean}} score
 */
export function scoreRing(name, score) {
  const gated = score.gated || score.value === null;
  const value = gated ? 0 : score.value;
  const band = gated ? 'none' : score.band;
  const label = gated
    ? `${name} score not shown: ${score.gated ? 'add a focus keyword' : 'add content'}`
    : `${name} score ${value} out of 100, ${BAND_TEXT[band].toLowerCase()}`;
  const ring = svg(
    'svg',
    { viewBox: '0 0 100 100', class: 'ring__svg', 'aria-hidden': 'true' },
    svg('circle', { cx: 50, cy: 50, r: R, class: 'ring__track' }),
    svg('circle', {
      cx: 50,
      cy: 50,
      r: R,
      class: 'ring__bar',
      'stroke-dasharray': `${(C * value) / 100} ${C}`,
      transform: 'rotate(-90 50 50)',
    }),
  );
  return el(
    'div',
    {
      class: `ring ring--${band}`,
      role: 'img',
      'aria-label': label,
      dataset: { score: name.toLowerCase() },
    },
    ring,
    el(
      'div',
      { class: 'ring__center' },
      el('span', { class: 'ring__value' }, gated ? '–' : String(value)),
      el('span', { class: 'ring__max' }, gated ? '' : '/100'),
    ),
    el(
      'div',
      { class: 'ring__label' },
      el('strong', {}, name),
      el(
        'span',
        { class: 'ring__band' },
        gated
          ? score.gated
            ? 'Add a focus keyword'
            : 'Add content'
          : BAND_TEXT[band] + (score.capped ? ' · capped' : ''),
      ),
    ),
  );
}
