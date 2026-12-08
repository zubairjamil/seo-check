import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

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

// One self-contained dist/index.html that works offline by double-click.
// The worker is imported with `?worker&inline`, so it is bundled into the page
// and started from a blob: URL (file:// pages cannot load worker files).
export default defineConfig({
  base: './',
  plugins: [pluralizeUmdFix, viteSingleFile()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    reportCompressedSize: true,
  },
  // Classic (IIFE) worker: Chrome refuses module workers from blob: URLs on file:// pages.
  worker: { format: 'iife', plugins: () => [pluralizeUmdFix] },
});
