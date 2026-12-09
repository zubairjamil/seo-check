import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { readFileSync } from 'node:fs';

// pluralize (used by syllable) is a UMD file that only sets module.exports when a
// global `require` function exists. Inside the bundled worker there is none, so it
// would attach itself to the global object and syllable would import nothing.
// This patch makes it always take the CommonJS branch.
const pluralizeUmdFix = {
  name: 'pluralize-umd-fix',
  enforce: 'pre',
  transform(code, id) {
    if (!/[\\/]pluralize[\\/]pluralize\.js$/.test(id)) return null;
    const patched = code.replace("typeof require === 'function' && ", '');
    if (patched === code) this.error('pluralize-umd-fix: pattern not found');
    return { code: patched, map: null };
  },
};

// The tool's own SEO (SPEC 10). Absolute URLs need the live address, so set
// SITE_URL when building for the web, e.g. SITE_URL=https://example.com/ npm run build.
// Without it, the offline build gets the parts that need no address.
// Must match GRAMMAR_FILE in src/main.js (the version keeps the long cache safe).
const GRAMMAR_FILE = `grammar-engine-${JSON.parse(readFileSync('node_modules/harper.js/package.json', 'utf8')).version}`;
const TITLE = 'Free SEO Checker – Rank Math-Style Content Analysis';
const DESCRIPTION =
  'Free SEO checker: paste your article to get SEO and readability scores and the top fixes, based on Google’s guidelines. Runs in your browser.';

const HTACCESS = `# For Apache / LiteSpeed hosts such as Hostinger. Other hosts ignore this file.

RewriteEngine On

# Always use HTTPS
RewriteCond %{HTTPS} !=on
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

# File types: the grammar engine (WASM) and the licence list (Markdown, shown as text)
AddType application/wasm .wasm
AddType text/plain .md
AddDefaultCharset utf-8

# Compress text files and the grammar engine (20 MB → about 8 MB on the wire)
<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/plain text/xml application/xml application/wasm application/javascript
</IfModule>

# Caching: always check for a new version of the page; keep the image a week
<IfModule mod_headers.c>
  <FilesMatch "\\.html$">
    Header set Cache-Control "no-cache"
  </FilesMatch>
  <FilesMatch "\\.(jpg|png|webp)$">
    Header set Cache-Control "public, max-age=604800"
  </FilesMatch>
  # The grammar engine's name carries its version, so browsers keep it for a year
  <FilesMatch "^grammar-engine-.*\\.(wasm|js)$">
    Header set Cache-Control "public, max-age=31536000, immutable"
  </FilesMatch>

  # Security headers
  Header always set X-Content-Type-Options "nosniff"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
  Header always set X-Frame-Options "SAMEORIGIN"
  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=()"
</IfModule>
`;

function seoHead() {
  const raw = process.env.SITE_URL?.trim();
  const site = raw ? new URL(raw).href.replace(/\/?$/, '/') : null;
  const tag = (name, attrs) => ({ tag: name, attrs, injectTo: 'head' });
  const app = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Free SEO Checker',
    description: DESCRIPTION,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Any (runs in the browser)',
    browserRequirements: 'Requires JavaScript',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    ...(site && { url: site, image: `${site}og-image.jpg` }),
  };
  const crumbs = site && {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Free SEO Checker', item: site }],
  };
  // JSON in a <script type="application/ld+json"> must not contain "</".
  const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
  return {
    name: 'seo-head',
    transformIndexHtml() {
      const tags = [
        tag('meta', { name: 'robots', content: 'index, follow, max-image-preview:large' }),
        tag('meta', { property: 'og:type', content: 'website' }),
        tag('meta', { property: 'og:site_name', content: 'Free SEO Checker' }),
        tag('meta', { property: 'og:title', content: TITLE }),
        tag('meta', { property: 'og:description', content: DESCRIPTION }),
        tag('meta', { name: 'twitter:card', content: 'summary_large_image' }),
        {
          tag: 'script',
          attrs: { type: 'application/ld+json' },
          children: json(app),
          injectTo: 'head',
        },
      ];
      if (site)
        tags.push(
          tag('link', { rel: 'canonical', href: site }),
          tag('meta', { property: 'og:url', content: site }),
          tag('meta', { property: 'og:image', content: `${site}og-image.jpg` }),
          tag('meta', { property: 'og:image:width', content: '1200' }),
          tag('meta', { property: 'og:image:height', content: '630' }),
          tag('meta', {
            property: 'og:image:alt',
            content: 'Free SEO Checker with SEO and readability scores',
          }),
          tag('meta', { name: 'twitter:image', content: `${site}og-image.jpg` }),
          {
            tag: 'script',
            attrs: { type: 'application/ld+json' },
            children: json(crumbs),
            injectTo: 'head',
          },
        );
      return tags;
    },
    generateBundle() {
      const robots = [
        'User-agent: *',
        'Allow: /',
        ...(site ? ['', `Sitemap: ${site}sitemap.xml`] : []),
      ];
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots.join('\n') + '\n' });
      // Licences (linked from the footer) and the on-demand grammar engine: the
      // .wasm for the web, and the same bytes as a script for file:// (offline),
      // where pages can't fetch files but can load a script next to them.
      this.emitFile({
        type: 'asset',
        fileName: 'THIRD_PARTY_LICENSES.md',
        source: readFileSync('THIRD_PARTY_LICENSES.md'),
      });
      const wasm = readFileSync('node_modules/harper.js/dist/harper_wasm_slim_bg.wasm');
      this.emitFile({ type: 'asset', fileName: `${GRAMMAR_FILE}.wasm`, source: wasm });
      this.emitFile({
        type: 'asset',
        fileName: `${GRAMMAR_FILE}.js`,
        source: `globalThis.__grammarEngine=${JSON.stringify(wasm.toString('base64'))};\n`,
      });
      // GitHub Pages reads the custom domain from a CNAME file.
      if (site && !/\.github\.io$/.test(new URL(site).hostname))
        this.emitFile({ type: 'asset', fileName: 'CNAME', source: `${new URL(site).hostname}\n` });
      // .htaccess for Apache/LiteSpeed hosts (Hostinger and similar); others ignore it.
      // With SITE_URL, any other address that serves these files (for example
      // saasnudge.com/seo/ when a subdomain folder sits inside the main site)
      // redirects to the one canonical address.
      const canonicalRedirect = site
        ? [
            '',
            '# Only one address for this page',
            `RewriteCond %{HTTP_HOST} !^${new URL(site).hostname.replace(/\./g, '\\.')}$ [NC]`,
            `RewriteRule ^ ${site} [L,R=301]`,
          ].join('\n')
        : '';
      this.emitFile({
        type: 'asset',
        fileName: '.htaccess',
        source: HTACCESS.replace(
          '# Always use HTTPS',
          `${canonicalRedirect.trim() ? canonicalRedirect.trimStart() + '\n\n' : ''}# Always use HTTPS`,
        ),
      });
      if (site)
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${site}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n</urlset>\n`,
        });
    },
  };
}

// The single-file plugin inlines the whole app script into <head>, so the browser
// would have to download all of it before drawing any text. Moving it to the end
// of <body> lets the page render first (module scripts run after parsing anyway).
const scriptToBodyEnd = {
  name: 'script-to-body-end',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle['index.html'];
    if (!html || typeof html.source !== 'string') return;
    const src = html.source;
    const start = src.indexOf('<script type="module"');
    const end = start === -1 ? -1 : src.indexOf('</script>', start) + '</script>'.length;
    const head = src.indexOf('</head>');
    if (start === -1 || start > head) return;
    const script = src.slice(start, end);
    const rest = src.slice(0, start) + src.slice(end);
    html.source = rest.replace('</body>', `${script}\n</body>`);
  },
};

// One self-contained dist/index.html that works offline by double-click.
// The worker is imported with `?worker&inline`, so it is bundled into the page
// and started from a blob: URL (file:// pages cannot load worker files).
export default defineConfig({
  base: './',
  plugins: [pluralizeUmdFix, seoHead(), viteSingleFile(), scriptToBodyEnd],
  build: {
    target: 'es2022',
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    reportCompressedSize: true,
  },
  // Classic (IIFE) worker: Chrome refuses module workers from blob: URLs on file:// pages.
  worker: { format: 'iife', plugins: () => [pluralizeUmdFix] },
});
