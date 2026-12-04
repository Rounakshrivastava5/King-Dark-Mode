import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Content script: a single self-contained IIFE file, appended to dist/.
export default defineConfig({
  publicDir: false,
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: false,
    lib: {
      entry: resolve(import.meta.dirname, 'src/content/index.ts'),
      formats: ['iife'],
      name: 'KingDarkMode',
      fileName: () => 'content.js',
    },
  },
});
