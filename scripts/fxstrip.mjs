// Dev only: filmstrips of effects as PNG files.
//   node scripts/fxstrip.mjs <out dir> <scene,scene,...|all> [every=2] [from=] [cells=] [cols=8] [scale=4] [rows=before,after] [full=1]
// Needs Playwright somewhere on the machine (not a dependency of the game).
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

let playwright;
for (const base of [import.meta.url, '/', '/usr/lib/node_modules/', '/opt/node22/lib/node_modules/']) {
  try {
    playwright = createRequire(base)('playwright');
    break;
  } catch { /* next place */ }
}
if (!playwright) throw new Error('Playwright was not found');
const [out = 'fxstrips', names = 'all', ...rest] = process.argv.slice(2);
const o = Object.fromEntries(rest.map((r) => r.split('=')).map(([k, v]) => [k, k === 'rows' ? v : Number(v)]));
if (o.full !== undefined) o.full = !!o.full;
mkdirSync(out, { recursive: true });
const server = await createServer({ root: resolve(import.meta.dirname, '..'), logLevel: 'error', server: { port: 0 } });
await server.listen();
const browser = await playwright.chromium.launch();
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
  await page.goto(`http://localhost:${server.httpServer.address().port}/fxcheck.html?quiet`);
  await page.waitForFunction(() => window.fxStrip);
  const list = names === 'all' ? await page.evaluate(() => window.fxNames()) : names.split(',');
  for (const n of list) {
    const url = await page.evaluate(([a, b]) => window.fxStrip(a, b), [n, o]);
    const file = resolve(out, `${n}.png`);
    writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
    console.log(file);
  }
} finally {
  await browser.close();
  await server.close();
}
