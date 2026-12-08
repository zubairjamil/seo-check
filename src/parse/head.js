// Head tags of a full page: fills SEO title, meta description and URL when the
// user pastes a whole page into the Source tab (SPEC 5.1).

/** @param {Document} doc */
export function extractHead(doc) {
  const meta = (name) =>
    doc.querySelector(`meta[name="${name}" i]`)?.getAttribute('content')?.trim() || '';
  const prop = (p) =>
    doc.querySelector(`meta[property="${p}" i]`)?.getAttribute('content')?.trim() || '';
  const canonical =
    doc.querySelector('link[rel~="canonical" i]')?.getAttribute('href')?.trim() || '';
  return {
    title: (doc.querySelector('title')?.textContent || '').replace(/\s+/g, ' ').trim(),
    metaDescription: meta('description'),
    canonical,
    url: canonical || prop('og:url'),
    htmlLang: doc.documentElement?.getAttribute('lang') || '',
    robots: meta('robots'),
  };
}
