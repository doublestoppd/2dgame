import { defineConfig } from 'vitest/config';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * The scripts and styles carry a hash in their names, the maps do not: their
 * stamp goes into the page, so that an open tab also notices a release in
 * which only maps have changed (src/platform/fresh.ts).
 */
function mapStamp(): string {
  const dir = resolve(import.meta.dirname, 'public/maps');
  const h = createHash('sha256');
  for (const f of readdirSync(dir).sort()) h.update(f).update(readFileSync(resolve(dir, f)));
  return h.digest('hex').slice(0, 12);
}

// base './' makes every asset URL relative, so the build works unchanged at
// https://<user>.github.io/<repo>/ (GitHub Pages project site), at a custom
// domain root, or from any other sub-path.
export default defineConfig({
  plugins: [{ name: 'map-stamp', apply: 'build', transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'maps', content: mapStamp() }, injectTo: 'head' }] }],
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
