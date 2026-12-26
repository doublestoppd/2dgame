import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

// base './' makes every asset URL relative, so the build works unchanged at
// https://<user>.github.io/<repo>/ (GitHub Pages project site), at a custom
// domain root, or from any other sub-path.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        game: resolve(import.meta.dirname, 'index.html'),
        editor: resolve(import.meta.dirname, 'editor.html'),
      },
    },
  },
  test: {
    // Solver and scripted-fight tests are slow on busy machines.
    testTimeout: 240000,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
