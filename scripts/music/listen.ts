// Builds the listening page: one HTML file with the game's own music engine and every piece in it.
//   npx tsx scripts/music/listen.ts dist/music/listen.html

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { build } from 'esbuild';

const out = resolve(process.argv[2] ?? 'dist/music/listen.html');
const here = import.meta.dirname;
const js = await build({ entryPoints: [resolve(here, 'listen_page.ts')], bundle: true, write: false, format: 'iife', target: 'es2020', minify: true, charset: 'utf8' });
const page = readFileSync(resolve(here, 'listen.html'), 'utf8');
const code = js.outputFiles[0]!.text.replace(/<\/script/g, '<\\/script');
mkdirSync(dirname(out), { recursive: true });
const html = page.replace('/*SCRIPT*/', () => code);
writeFileSync(out, html);
console.log(`${out}: ${Math.round(html.length / 1024)} KB`);
