// Draws the screens of a region with the game's own renderer.
//
//   npx tsx scripts/preview.ts south              every screen of the region
//   npx tsx scripts/preview.ts south H10 J10      only these
//   npx tsx scripts/preview.ts all                the whole overworld on one sheet, small
//   npx tsx scripts/preview.ts K8 --after=restored.d01,has_vest    with flags set
//   --check                                       only the builder's findings, no pictures
//   --out=<folder>                                where the pictures go
//
// The builder's errors and hints for these screens are printed either way, and
// a screen with mistakes is still drawn. Pictures: <region>.png and <ID>.png.

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { serializeMap } from '../src/core/mapFormat';
import { ATLAS, composeWorld, isScreen, report, type Region } from '../content-src/world/compose';

const root = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const opt = (name: string): string | undefined => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const words = args.filter((a) => !a.startsWith('--'));
const out = resolve(opt('out') ?? process.env.SHEETS ?? join(tmpdir(), 'sheets'));

// Each region file by itself: somebody else's half-typed file must not stop you.
const REGIONS: Record<string, Region> = {};
for (const f of readdirSync(join(root, 'content-src/world/regions')).filter((x) => x.endsWith('.ts') && x !== 'index.ts').sort()) {
  const name = f.replace('.ts', '');
  try {
    REGIONS[name] = ((await import(`../content-src/world/regions/${name}.ts`)) as { default: Region }).default;
  } catch (e) {
    console.log(`regions/${f} cannot be read and is left out: ${(e as Error).message.split('\n')[0]}`);
  }
}
const region = words.find((w) => REGIONS[w]);
const only = words.map((w) => w.toUpperCase()).filter(isScreen);
const everything = words.includes('all');
if (!region && only.length === 0 && !everything) {
  console.log(`usage: npx tsx scripts/preview.ts <${Object.keys(REGIONS).join('|')}|all> [screen ids] [--check] [--after=flag,flag] [--out=folder]`);
  process.exit(1);
}
const byPlace = (a: string, b: string): number => Number(a.slice(1)) - Number(b.slice(1)) || a.localeCompare(b);
const ids = (only.length > 0 ? only : Object.keys(ATLAS).filter((id) => everything || ATLAS[id]!.region === REGIONS[region!]!.region)).sort(byPlace);

const world = composeWorld(Object.values(REGIONS));
const mine = world.problems.filter((p) => ids.includes(p.screen) || !isScreen(p.screen));
if (mine.length > 0) console.log(report(mine));
const errors = mine.filter((p) => !p.warning).length;
console.log(`${ids.length} screens, ${ids.filter((i) => world.standIns.includes(i)).length} still stand-ins, ${errors} errors, ${mine.length - errors} hints`);
if (args.includes('--check')) process.exit(errors > 0 ? 1 : 0);

// ---- bundle the page and paint
// One browser at a time on this machine: wait for whoever is painting.
const temp = tmpdir();
const lock = join(temp, '.preview-lock');
for (let n = 0; ; n++) {
  try {
    mkdirSync(lock);
    break;
  } catch {
    if (n === 0) console.log('waiting for another preview to finish...');
    try {
      if (Date.now() - statSync(lock).mtimeMs > 60000) rmSync(lock, { recursive: true, force: true });
    } catch { /* it has just gone */ }
    await new Promise((r) => setTimeout(r, 300));
  }
}
// Not under node_modules: that folder may be a link into another checkout.
const work = join(temp, `.preview-${process.pid}`);
const tidy = (): void => {
  rmSync(work, { recursive: true, force: true });
  rmSync(lock, { recursive: true, force: true });
};
process.on('exit', tidy);
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => process.exit(1));
const { build } = await import('vite');
await build({ root: join(root, 'scripts'), base: './', logLevel: 'error', publicDir: false, configFile: false, build: { outDir: work, emptyOutDir: true, minify: false, rollupOptions: { input: join(root, 'scripts/preview.html') } } });
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const file = join(work, decodeURIComponent((req.url ?? '/').split('?')[0]!));
  if (!file.startsWith(work) || !existsSync(file)) return void res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
const port = (server.address() as { port: number }).port;
interface Page { on(e: string, f: (x: { message: string }) => void): void; goto(u: string): Promise<unknown>; waitForFunction(f: string): Promise<unknown>; evaluate<T>(f: string): Promise<T> }
interface Browser { newPage(): Promise<Page>; close(): Promise<void> }
let chromium: { launch(): Promise<Browser> };
try {
  ({ chromium } = createRequire('/')('playwright') as { chromium: typeof chromium });
} catch {
  ({ chromium } = createRequire(join(root, 'package.json'))('playwright') as { chromium: typeof chromium });
}
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log(`page: ${e.message}`));
  await page.goto(`http://127.0.0.1:${port}/preview.html`);
  await page.waitForFunction('window.preview');
  const shots = ids.map((id) => ({ id, name: ATLAS[id]!.name, standIn: world.standIns.includes(id) }));
  const flags = (opt('after') ?? '').split(',').filter(Boolean);
  const o = { flags, scale: everything ? 1 : 3, map: everything, cols: everything ? 16 : Math.min(4, ids.length) };
  const made = await page.evaluate<{ sheet: string; single: Record<string, string> }>(`window.preview(${JSON.stringify(serializeMap(world.map))}, ${JSON.stringify(shots)}, ${JSON.stringify(o)})`);
  mkdirSync(out, { recursive: true });
  const save = (name: string, url: string): void => writeFileSync(join(out, `${name}.png`), Buffer.from(url.split(',')[1]!, 'base64'));
  const sheet = everything ? 'all' : only.length > 0 ? 'picked' : region!;
  save(sheet, made.sheet);
  if (!everything) for (const [id, url] of Object.entries(made.single)) save(id, url);
  console.log(join(out, `${sheet}.png`));
} finally {
  await browser.close();
  server.close();
}
