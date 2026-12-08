import { el } from '../ui/dom.js';
import {
  truncateToWidth,
  TITLE_FONT_PX,
  TITLE_MAX_PX,
  DESCRIPTION_FONT_PX,
  DESCRIPTION_MAX_PX_DESKTOP,
  DESCRIPTION_MAX_PX_MOBILE,
} from '../text/pixels.js';

/** "example.com › blog › post" from a URL. */
export function breadcrumb(url) {
  try {
    const u = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
    const parts = u.pathname
      .split('/')
      .filter(Boolean)
      .map((p) => decodeURIComponent(p).replace(/[-_]+/g, ' '));
    return { site: u.hostname.replace(/^www\./, ''), path: parts.slice(0, 3) };
  } catch {
    return { site: 'example.com', path: [] };
  }
}

/** Desktop / mobile Google result previews (SPEC 5 report #4). */
export function searchPreview(analysis, mode = 'desktop') {
  const { title, metaDescription, url } = analysis.inputs;
  const crumb = breadcrumb(url || 'example.com');
  const desc = metaDescription || analysis.snippet;
  const descMax = mode === 'mobile' ? DESCRIPTION_MAX_PX_MOBILE : DESCRIPTION_MAX_PX_DESKTOP;
  const t =
    mode === 'desktop'
      ? truncateToWidth(title || 'Add an SEO title', TITLE_FONT_PX, TITLE_MAX_PX).visible
      : title || 'Add an SEO title';
  const d = truncateToWidth(
    desc || 'Add a meta description. Without one, Google picks text from your page.',
    DESCRIPTION_FONT_PX,
    descMax,
  ).visible;
  return el(
    'div',
    { class: `serp serp--${mode}` },
    el(
      'div',
      { class: 'serp__site' },
      el(
        'span',
        { class: 'serp__favicon', 'aria-hidden': 'true' },
        crumb.site[0]?.toUpperCase() || 'E',
      ),
      el(
        'span',
        {},
        el('span', { class: 'serp__name' }, crumb.site),
        el('span', { class: 'serp__url' }, [crumb.site, ...crumb.path].join(' › ')),
      ),
    ),
    el('div', { class: `serp__title${title ? '' : ' serp__title--empty'}` }, t),
    el('div', { class: 'serp__desc' }, d),
    !metaDescription && desc
      ? el(
          'p',
          { class: 'serp__note' },
          'No meta description: Google may show text like this from your page.',
        )
      : null,
  );
}
