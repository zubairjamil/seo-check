import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config.js';

// The AI writer page: a second single-file page at dist/writer/index.html
// (served as /writer/). It reuses the main config's plugins and worker set-up,
// without the main page's SEO head and extra files.
const mainOnly = new Set(['seo-head']);
export default defineConfig({
  ...base,
  root: 'writer',
  plugins: base.plugins.filter((p) => !mainOnly.has(p.name)),
  build: mergeConfig(base.build, { outDir: '../dist/writer', emptyOutDir: true }),
});
