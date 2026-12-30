// Plays one scene by itself: what is said, in order, and pictures of it if you like.
//
//   npx tsx scripts/scene.ts quarrel --stones=d01,d02,d03,d04,d06 --at=overworld:36:85
//   npx tsx scripts/scene.ts story_tier_1 --stones=2 --at=K8:5:5 --pics=/tmp/pics
//   npx tsx scripts/scene.ts dog_talk --stones=4 --flags=seen.lab,!seen.quarrel --pick=2,1
//
//   --stones=   a number (that many, in the usual order) or the dungeons he has finished, with a comma between them
//   --at=       <map>:<x>:<y> in tiles of the map, or <screen>:<x>:<y> in tiles of the screen (default K8:5:5)
//   --flags=    set these before it begins; with "!" in front: clear them
//   --pick=     the answers to its questions, counted from 1, in order (default: always the first)
//   --pics=     a folder: one picture for every page of text and every letter, played in the real page
//
// The scene is started where he stands, whatever its own conditions say. The maps are the generated ones: "npm run build:maps" first.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { build, createServer } from 'vite';
import type { GameMap } from '../src/core/mapFormat';

const root = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const opt = (name: string): string => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
const list = (name: string): string[] => opt(name).split(',').filter(Boolean);
const id = args.find((a) => !a.startsWith('--')) ?? '';
const fail = (why: string): never => { console.error(why); process.exit(1); };

// The game loads its content the way vite does, so vite loads it here as well.
const vite = await createServer({ root, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
const load = <T>(path: string): Promise<T> => vite.ssrLoadModule(path) as Promise<T>;
const { parseMap } = await load<typeof import('../src/core/mapFormat')>('/src/core/mapFormat.ts');
const { Game } = await load<typeof import('../src/game/game')>('/src/game/game.ts');
const { DUNGEONS, SCRIPTS } = await load<typeof import('../src/game/data')>('/src/game/data.ts');
const { completeDungeon, giveVest, storyUpTo } = await load<typeof import('../src/game/debug')>('/src/game/debug.ts');
const { InputTracker } = await load<typeof import('../src/core/input')>('/src/core/input.ts');
await vite.close();
if (!SCRIPTS[id]) fail(`there is no script "${id}"\nusage: npx tsx scripts/scene.ts <script> [--stones=] [--at=] [--flags=] [--pick=] [--pics=]`);

const maps = new Map<string, GameMap>();
for (const f of readdirSync(join(root, 'public/maps'))) {
  if (!f.endsWith('.json')) continue;
  const m = parseMap(readFileSync(join(root, 'public/maps', f), 'utf8')).map;
  if (!m) continue;
  maps.set(m.id, m);
}
const [where, tx, ty] = (opt('at') || 'K8:5:5').split(':');
const screen = /^([A-P])(\d+)$/.exec(where!);
const map = screen ? 'overworld' : where!;
if (!maps.has(map)) fail(`there is no map "${map}"`);
const at = { x: Number(tx ?? 5) + (screen ? (screen[1]!.charCodeAt(0) - 65) * 10 : 0), y: Number(ty ?? 5) + (screen ? (Number(screen[2]) - 1) * 9 : 0) };

const g = new Game(maps, { startMap: map, startSpawn: '', playtest: true });
g.newGame('Finn', 'Biscuit');
g.ui.open('none');
const stones = opt('stones');
const done = /^\d+$/.test(stones) ? DUNGEONS.slice(0, Number(stones)).map((d) => d.id) : list('stones');
for (const f of ['has_wand', 'opening_done', 'intro_done', 'intro.done']) g.setFlag(f);
if (done.length > 0) giveVest(g);
for (const d of done) {
  completeDungeon(g, d);
  g.setFlag(`seen.after_${d}`);
}
for (const { tier } of DUNGEONS) if (DUNGEONS.every((d) => d.tier !== tier || done.includes(d.id))) g.setFlag(`seen.story_tier_${tier}`);
storyUpTo(g);
for (const f of list('flags')) g.setFlag(f.replace('!', ''), !f.startsWith('!'));
g.save.map = map;
g.save.spawn = '';
g.mode = 'play';
const save = g.snapshot();
const picks = list('pick').map(Number);

// ---- what is said
{
  const input = new InputTracker();
  const step = (held: string[] = []): void => {
    input.update({ move: { x: 0, y: 0 }, held: new Set(held) as never });
    g.update(1 / 60, input);
  };
  g.p.x = at.x * 16 + 3;
  g.p.y = at.y * 16 + 8;
  for (let i = 0; i < 20; i++) step();
  g.script.abort(g);
  const before = new Set(g.flags);
  g.run(id);
  let last: unknown = null;
  let page = -1;
  let asked = 0;
  for (let i = 0; i < 60 * 600 && (g.script.active || g.fade || g.cinema.active); i++) {
    const dl = g.script.dialog;
    if (dl && (dl !== last || dl.page !== page)) {
      const text = dl.pages[dl.page]?.join(' ') ?? '';
      if (dl !== last || text !== '') console.log(`${dl.letter ? '[letter]' : dl.speaker || '-'}: ${text}`);
      if (dl.options) {
        const n = Math.min(dl.options.length, Math.max(1, picks[asked++] ?? 1)) - 1;
        console.log(`   ${dl.options.map((o, k) => (k === n ? `[${o}]` : o)).join(' / ')}`);
        dl.index = n;
      }
      last = dl;
      page = dl.page;
    }
    if (dl?.options) dl.index = Math.min(dl.options.length, Math.max(1, picks[asked - 1] ?? 1)) - 1;
    step(i % 8 === 0 ? ['interact'] : []);
  }
  if (g.script.active) console.log('... and it does not come to an end within ten minutes');
  const set = [...g.flags].filter((f) => !before.has(f)), gone = [...before].filter((f) => !g.flags.has(f));
  console.log(`\nset: ${set.join(', ') || 'nothing'}${gone.length > 0 ? `   cleared: ${gone.join(', ')}` : ''}`);
}

// ---- what it looks like
const out = opt('pics');
if (out !== '') {
  mkdirSync(out, { recursive: true });
  const dist = join(tmpdir(), `.scene-${process.pid}`);
  await build({ root, logLevel: 'error', build: { outDir: dist, emptyOutDir: true, minify: false } });
  const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => {
    const path = decodeURIComponent((req.url ?? '/').split('?')[0]!);
    const file = join(dist, path === '/' ? 'index.html' : path);
    if (!file.startsWith(dist) || !existsSync(file)) return void res.writeHead(404).end();
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  interface Page { on(e: string, f: (x: { message: string }) => void): void; goto(u: string): Promise<unknown>; waitForFunction(f: string): Promise<unknown>; evaluate<T>(f: string): Promise<T> }
  const { chromium } = createRequire('/')('playwright') as { chromium: { launch(): Promise<{ newPage(): Promise<Page>; close(): Promise<void> }> } };
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.log(`page: ${e.message}`));
    await page.goto(`http://127.0.0.1:${(server.address() as { port: number }).port}/`);
    await page.waitForFunction('window.__eoa && window.__eoa.game && window.__eoa.game.maps.size > 0');
    // The page's own clock stands still from here on: every frame is counted out, and drawn when a picture is due.
    await page.evaluate(`(() => {
      const g = window.g = window.__eoa.game, S = window.S = { upd: g.update.bind(g), input: null, n: 0, last: null, page: -1, asked: 0, picks: ${JSON.stringify(picks)} };
      if (g.cinema.front) g.cinema.skip(g);
      g.loadGame(${JSON.stringify(save)});
      g.ui.open('none'); g.ui.filmed = false; g.cinema.held = null; g.cinema.frontHeld = false; g.script.abort(g);
      g.enterMap(${JSON.stringify(map)}, ''); g.p.x = ${at.x * 16 + 3}; g.p.y = ${at.y * 16 + 8};
      g.update = (dt, i) => { S.input = i; if (S.n > 0) { S.n--; i.update({ move: { x: 0, y: 0 }, held: new Set() }); S.upd(dt, i); } };
      S.n = 30;
    })()`);
    await page.waitForFunction('S.n === 0');
    await page.evaluate(`g.script.abort(g); g.ui.open('none'); g.run(${JSON.stringify(id)})`);
    for (let n = 0; n < 200; n++) {
      // On to the next page of text that is written out, or to the end.
      const more = await page.evaluate<boolean>(`(() => {
        const step = (held) => { S.input.update({ move: { x: 0, y: 0 }, held: new Set(held) }); S.upd(1 / 60, S.input); };
        for (let i = 0; i < 60 * 120; i++) {
          const d = g.script.dialog;
          if (!g.script.active && !g.fade && !g.cinema.active) return false;
          if (d && (d !== S.last || d.page !== S.page)) {
            S.last = d; S.page = d.page;
            if (d.options) S.now = Math.min(d.options.length, Math.max(1, S.picks[S.asked++] || 1)) - 1;
            for (let k = 0; k < 30; k++) step([]);
            d.shown = 9999;
            if (d.options) d.index = S.now;
            return true;
          }
          if (d && d.options) d.index = S.now;
          step(i % 8 === 7 ? ['interact'] : []);
        }
        return false;
      })()`);
      if (!more) break;
      const url = await page.evaluate<string>(`new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(document.getElementById('game').toDataURL('image/png')))))`);
      writeFileSync(join(out, `${id}_${String(n + 1).padStart(2, '0')}.png`), Buffer.from(url.split(',')[1]!, 'base64'));
    }
    console.log(`pictures: ${out}`);
  } finally {
    await browser.close();
    server.close();
  }
}
process.exit(0);
