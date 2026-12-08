import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained dist/index.html that works offline by double-click.
// The worker is imported with `?worker&inline`, so it is bundled into the page
// and started from a blob: URL (file:// pages cannot load worker files).
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    reportCompressedSize: true,
  },
  // Classic (IIFE) worker: Chrome refuses module workers from blob: URLs on file:// pages.
  worker: { format: 'iife' },
});
