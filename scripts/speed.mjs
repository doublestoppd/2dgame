// Dev only: how smooth the built game runs on a slow phone (npm run build first).
//   node scripts/speed.mjs [slow=4,6] [frames=300] [only=E4,boss] [edges=1] [places=1] [dist=dist] [out=table.md] [json=raw.json] [profile=dir]
//   node scripts/speed.mjs pictures=<dir> [dist=dist] [only=...]      the same places frame by frame on a clock of its own, to compare two builds
//   node scripts/speed.mjs compare=<dir>,<dir>
//   node scripts/speed.mjs count=60 [only=...]                      what is drawn in one picture, by who asks for it (build with --minify false)
//   node scripts/speed.mjs bench=900 [rounds=5] [rate=4] [profile=dir]                   the same clock, that many pictures without a pause: milliseconds for one, at full speed (little noise: for work on the causes)
// Every place is played in the real page of a phone (touch deck, 390 x 844), the hero walking to and fro.
//   code    milliseconds in the game's own frame function: steps, painting, interface
//   whole   the same and what the browser does after it on this thread (here it also fills the pixels, which a phone leaves to its graphics chip)
//   quality the step of the effects at the end; it is held at `quality=3` unless `quality=auto`, or two builds would not draw the same
//   hold    at an edge: from the frame in which the hero steps over it to the first in which the picture moves
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { extname, resolve } from 'node:path';
let pw;
try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/')('playwright'); }
const o = { quality: 3, slow: '4,6', frames: 300, only: '', edges: 1, places: 1, dist: resolve(import.meta.dirname, '../dist'), out: '', json: '', pictures: '', bench: 0, rounds: 1, rate: 1, worst: 0, count: 0, without: '', lab: '', memory: 0, top: 30, compare: '', profile: '', ...Object.fromEntries(process.argv.slice(2).map((r) => { const i = r.indexOf('='); return [r.slice(0, i), r.slice(i + 1)]; })) };

// What to look at: name, how to get there, what is shut already.
const ALL = 'd01+d02+d03+d04+d05+d06+d07+d08';
const PLACES = [
  { name: 'E4 woods, gate d01', at: 'E4' },
  { name: 'E4 sealed', at: 'E4', sealed: ALL },
  { name: 'H1 mountains, gate d04', at: 'H1' },
  { name: 'M4 snow, gate d03', at: 'M4' },
  { name: 'P4 edge of the Veil, gate d08', at: 'P4' },
  { name: 'P6 desert, gate d05', at: 'P6' },
  { name: 'J8 lake, gate d02', at: 'J8' },
  { name: 'D10 marsh, gate d06', at: 'D10' },
  { name: 'P10 ash, gate d07', at: 'P10' },
  { name: 'P10 sealed', at: 'P10', sealed: ALL },
  { name: 'village Willowbrook', place: 'Start' },
  { name: 'dungeon d01 r2_3', room: 'd01_f1/r2_3' },
  { name: 'dungeon d06 r1_0', room: 'd06_f1/r1_0' },
  { name: 'dungeon d08 r1_1', room: 'd08_f1/r1_1' },
  { name: 'boss Hollow Bloom (d01)', boss: 'd01_f1/hollow_bloom' },
  { name: 'boss Living Engine (d05)', boss: 'd05_f2/living_engine' },
  { name: 'boss Veilkeeper (d08)', boss: 'd08_f3/boss' },
  { name: 'boss Vaelkor (citadel)', boss: 'veil_citadel/vaelkor' },
  { name: 'gift Telekinesis', gift: 'd03_f1/burrower', frames: 290 },
  { name: 'gift Gale', gift: 'd04_f2/d04_miniboss', frames: 290 },
  { name: 'opening, on the shore', opening: 1, frames: 600 },
  { name: 'the Veil', place: 'The Shattered Veil' },
  { name: 'pause menu over E4', at: 'E4', menu: 'pause' },
];
// Only when they are named: for the comparison of pictures (light in dark rooms, the other gifts).
const MORE = [
  { name: 'dark cave_10', room: 'cave_10/r1_0' },
  { name: 'dark d03_f1', room: 'd03_f1/r1_1' },
  { name: 'dark d03_f2', room: 'd03_f2/r0_2' },
  { name: 'dark d06_f1', room: 'd06_f1/r0_1' },
  { name: 'dark d06_f2', room: 'd06_f2/r2_1' },
  { name: 'gift Frost', gift: 'd02_f1/sentinel', frames: 290 },
  { name: 'gift Flame', gift: 'd01_f1/warden', frames: 290 },
  { name: 'gift Lightning', gift: 'd05_f1/arc_sentinel', frames: 290 },
  { name: 'gift Revelation', gift: 'd06_f1/keeper', frames: 290 },
  { name: 'gift Blink', gift: 'd07_f2/rift_knight', frames: 290 },
  { name: 'gift Echo', gift: 'd08_f1/miniboss', frames: 290 },
];
// Over the edge: `into` from the screen on that side of it. `cold`: he comes there by a warp (from far away, nothing of it is painted) and walks straight on.
const EDGES = ['E4', 'H1', 'M4', 'P4', 'P6', 'J8', 'D10', 'P10'];

if (o.compare) { await compare(...o.compare.split(',')); process.exit(0); }

const root = resolve(o.dist), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = root + p; if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[extname(f)] ?? 'text/plain' }); r.end(readFileSync(f)); }).listen(0);
const browser = await pw.chromium.launch();

/** A page of its own for every place: nothing is warm from the one before. */
async function open(clock) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGE ERROR', e.stack));
  await page.addInitScript((clock) => {
    const raf = window.requestAnimationFrame.bind(window), T = performance.now.bind(performance);
    if (clock) {
      // A clock of our own: every picture is one sixtieth of a second, however long it took, and work ahead is always finished.
      let now = 1000, seed = 7; window.__T = T;
      performance.now = () => now; Date.now = () => 1.7e12 + now;
      Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const list = []; window.__tick = (n) => { for (; n > 0; n--) { now += 1000 / 60; for (const f of list.splice(0)) f(now); } };
      window.requestAnimationFrame = (f) => list.push(f);
      return;
    }
    const L = (window.__log = { on: false, f: [] }), ch = new MessageChannel(), open = [];
    ch.port1.onmessage = () => { const e = open.shift(); if (e) e.whole = T() - e.at; };
    window.__raf = raf;
    // (The loop of the game is the function that asks for itself again; everything else that waits for a picture is this script.)
    let loop = null, prev = null;
    window.requestAnimationFrame = (f) => { if (!loop && f === prev) loop = f; prev = f; return f !== loop ? raf(f) : raf((t) => {
      const at = T(); f(t); const code = T() - at;
      if (!L.on) return;
      const g = window.g, e = { at, code, whole: code, slide: g?.slide ? g.slide.t : -1, time: g?.time ?? 0, lv: 0 }; L.f.push(e); open.push(e); ch.port2.postMessage(0);
    }); };
  }, clock);
  await page.goto(`http://localhost:${server.address().port}/?touch=1`);
  await page.waitForFunction(() => window.__eoa?.game, null, { polling: 50 }); // (not once per picture: that clock may be ours)
  const cdp = await ctx.newCDPSession(page);
  return { page, cdp, close: () => ctx.close(), wait: (n) => (clock ? page.evaluate((k) => window.__tick(k), n) : page.evaluate((k) => new Promise((r) => { const f = () => (--k <= 0 ? r() : __raf(f)); __raf(f); }), n)) };
}
async function begin({ page, wait }, p) {
  await wait(20);
  await page.evaluate(([sealed, opening]) => {
    const g = (window.g = window.__eoa.game);
    if (g.cinema.front) g.cinema.skip(g);
    g.newGame('Finn', 'Biscuit');
    g.save.settings.music = 0; g.save.settings.sfx = 0;
    if (opening) { g.ui.screen = 'none'; g.ui.open('none'); return; }
    g.script.abort?.(g);
    for (const f of [...g.flags]) if (f.startsWith('op.')) g.setFlag(f, false);
    g.first = null;
    for (const f of ['has_wand', 'opening_done', 'intro_done', 'intro.done', 'has_vest', 'seen.first_door']) g.setFlag(f);
    for (let i = 1; i < 9; i++) g.setFlag(`seen.story_tier_${i}`);
    for (const d of sealed) { g.setFlag(`restored.${d}`); g.setFlag(`seen.after_${d}`); g.save.progress.dungeons[d] = { bossDefeated: true, riftClosed: true, relicCollected: true }; }
    g.save.items.cork_vest = 1;
    const s = g.snapshot(); s.map = 'overworld'; s.spawn = 'start'; s.flags = [...g.flags]; g.cinema.held = null;
    g.loadGame(s); g.ui.open('none'); g.ui.filmed = false; g.cinema.frontHeld = false; g.script.abort?.(g);
    g.goals.update = () => {}; g.cheats.invincible = true;
  }, [(p.sealed ?? '').split('+').filter(Boolean), !!p.opening]);
  if (o.quality !== 'auto' && !(await page.evaluate((q) => { const e = window.__eoa.effects; if (e) e.quality.fixed = e.quality.level = q; return !!e; }, +o.quality)) && !told) { told = true; console.log('(this build does not show its quality: it is not held)'); }
  await wait(10);
}
let told = false;
const calm = async ({ page, wait }, n = 5) => { for (let i = 0; i < n; i++) { await wait(5); await page.evaluate(() => { if (g.script.active) g.script.abort(g); if (g.ui.screen !== 'none') g.ui.open('none'); if (g.cinema.covers(g)) g.cinema.skip(g); g.save.hp = 12; }); } };
/** Everything that has to be painted ahead is ready. */
const ready = async ({ page, wait }) => { for (let i = 0; i < 80; i++) { if (await page.evaluate(() => { const r = window.__eoa.rot; return !r.job && !r.netJob && i_ok(r); function i_ok(r) { return !r.held; } })) return; await wait(4); } };
/** Go there. The debug menu's own ways for fights and places. */
async function go(P, p) {
  const { page, wait } = P;
  if (p.opening) return;
  if (p.at || p.room) await page.evaluate((s) => {
    const [, m, room] = /^(?:(\w+)\/)?(\w+)$/.exec(s), id = m ?? 'overworld', M = g.maps.get(id);
    if (g.map.id !== id) g.enterMap(id, M.entities.find((e) => e.type === 'spawn').id);
    const r = m ? M.entities.find((e) => e.id === room) : { x: (room.charCodeAt(0) - 65) * 10, y: (+room.slice(1) - 1) * 9, w: 10, h: 9 };
    let best = null;
    const ok = (x, y) => { const t = g.terrain(x, y); return (t === 0 || t === 3) && !M.entities.some((e) => ['transition', 'door', 'relic', 'wayring', 'trigger'].includes(e.type) && x >= e.x && y >= e.y && x < e.x + e.w && y < e.y + e.h); };
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (ok(x, y) && (!best || Math.hypot(x - r.x - 4.5, y - r.y - 5.5) < Math.hypot(best[0] - r.x - 4.5, best[1] - r.y - 5.5))) best = [x, y];
    window.put(best[0] * 16 + 3, best[1] * 16 + 6);
  }, p.at ?? p.room);
  else await page.evaluate(([tab, name]) => {
    g.ui.enter ? g.ui.enter(g, 'debug', tab) : g.ui.open('debug', tab);
    const M = tab === 'bosses' && g.maps.get(name.split('/')[0]), items = g.ui.items, list = [];
    if (tab === 'bosses') { const want = M.entities.find((e) => e.id === name.split('/')[1]); window.wantBoss = want; for (const it of items) list.push(it); }
    else list.push(items.find((i) => i.label.startsWith(name)));
    for (const it of list) { if (!it?.act || it.label === 'BACK') continue; if (tab === 'bosses') { g.ui.enter(g, 'debug', tab); g.ui.items.find((q) => q.label === it.label)?.act(); const b = g.map.id === name.split('/')[0] && g.actor(name.split('/')[1]); if (b && (g.rooms.length === 0 || b.room === g.room?.id)) break; } else it.act(); }
    g.goals.update = () => {}; g.cheats.invincible = true; g.save.settings.music = 0; g.save.settings.sfx = 0;
  }, p.place ? ['places', p.place] : ['bosses', p.boss ?? p.gift]);
  await calm(P);
  if (p.gift) {
    // It is down, its light has run into the stone, and he touches it.
    await page.evaluate(() => { const t = g.actors.find((a) => a.type === 'tablet'); for (const a of g.actors) if (a.type === 'boss') { a.dead = a.remove = true; } g.boss = null; g.setFlag(String(t.props.flag)); });
    for (let i = 0; i < 60 && !(await page.evaluate(() => g.actors.find((a) => a.type === 'tablet').state === 'charged' && !g.script.active)); i++) await wait(10);
    await page.evaluate(() => { const t = g.actors.find((a) => a.type === 'tablet'); window.put(t.x + t.w / 2 - 5, t.y + t.h + 34); g.p.facing = 'up'; });
    await wait(10);
  }
}
const put = ({ page }) => page.evaluate(() => { window.put = (x, y) => { g.p.x = x; g.p.y = y; g.p.facing = 'down'; g.p.safeX = x; g.p.safeY = y; g.room = g.rooms.find((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h) ?? null; g.slide = null; g.fade = null; g.snapCamera(); g.save.hp = 12; }; });
const touchTablet = ({ page }) => page.evaluate(() => { const t = g.actors.find((a) => a.type === 'tablet'); t.d.felt = -9; window.gifted = true; let ok = false; for (const m of [() => window.__eoa.tablet?.(g)]) ok ||= m(); if (!ok) { g.p.y = t.y + t.h + 1; g.p.x = t.x + t.w / 2 - 5; g.p.facing = 'up'; } });
const KEYS = ['ArrowLeft', 'ArrowRight'];
async function walk(page, on) { if (on) { let i = 0; const w = { stop: false }; w.done = (async () => { while (!w.stop) { const k = KEYS[i++ % 2]; await page.keyboard.down(k); await new Promise((r) => setTimeout(r, 450)); await page.keyboard.up(k); } })(); return w; } return null; }

const pc = (a, q) => a[Math.min(a.length - 1, Math.floor(a.length * q))] ?? 0;
const stats = (list) => { const s = [...list].sort((a, b) => a - b); return { med: pc(s, 0.5), p95: pc(s, 0.95), max: s.at(-1) ?? 0 }; };
const rows = [], edges = [];
const wanted = (n) => !o.only || o.only.split(',').some((w) => n.toLowerCase().includes(w.toLowerCase()));

if (+o.memory) { await memory(); await browser.close(); server.close(); process.exit(0); }
if (o.lab) { const P = await open(true), p = [...PLACES, ...MORE].find((q) => wanted(q.name)); await begin(P, p); await put(P); await go(P, p); await P.wait(200); console.log(await P.page.evaluate(readFileSync(o.lab, 'utf8'))); await browser.close(); server.close(); process.exit(0); }
if (o.without) { await without(o.without.split(',')); await browser.close(); server.close(); process.exit(0); }
if (+o.count) { await count(+o.count); await browser.close(); server.close(); process.exit(0); }
if (+o.bench) { await bench(+o.bench); await browser.close(); server.close(); process.exit(0); }
if (o.pictures) { await pictures(o.pictures); await browser.close(); server.close(); process.exit(0); }

/** Where the two screens join on open ground, from whichever side there is. */
function wayInto(page, into) { return page.evaluate((s) => {
      const X = (s.charCodeAt(0) - 65) * 10, Y = (+s.slice(1) - 1) * 9, M = g.map, ok = (x, y) => x >= 0 && y >= 0 && x < M.width && y < M.height && g.terrain(x, y) !== 1;
      for (const [key, line] of [['ArrowUp', (i) => [X + i, Y + 8, 0, 1]], ['ArrowDown', (i) => [X + i, Y, 0, -1]], ['ArrowRight', (i) => [X, Y + i, -1, 0]], ['ArrowLeft', (i) => [X + 9, Y + i, 1, 0]]]) for (const i of [4, 5, 3, 6, 2, 7, 1, 8]) { const [x, y, a, b] = line(i); if (a && i > 7) continue; if (ok(x, y) && ok(x + a, y + b) && ok(x + 2 * a, y + 2 * b)) return { key, x: x + a * 2, y: y + b * 2, a, b }; }
      return null;
    }, into); }
for (const slow of String(o.slow).split(',').map(Number)) {
  if (+o.places) for (const p of (o.only ? [...PLACES, ...MORE] : PLACES).filter((q) => wanted(q.name))) {
    const P = await open(false), { page, cdp, wait } = P;
    await begin(P, p); await put(P); await go(P, p);
    if (!p.gift && !p.opening) { await wait(40); await ready(P); }
    if (p.menu) { await page.evaluate((m) => g.ui.open(m), p.menu); await wait(10); }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
    if (o.profile) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 250 }); }
    if (p.gift) { await touchTablet(P); await page.keyboard.down('Enter'); await wait(4); await page.keyboard.up('Enter'); }
    else if (!p.opening) await wait(50);
    if (o.profile) await cdp.send('Profiler.start');
    const w = await walk(page, !p.gift && !p.opening && !p.menu);
    await page.evaluate(() => { __log.f.length = 0; __log.on = true; });
    // (Seconds of play, not pictures: a slow machine draws fewer of them.)
    await wait(p.frames ? Math.round(p.frames / Math.max(1, slow / 3)) : +o.frames);
    const r = await page.evaluate(() => { __log.on = false; return { f: __log.f.slice(1, -1), lv: window.__eoa.effects?.quality.level ?? -1, state: `${g.map?.id} ${g.script.active} ${g.boss?.state ?? ''}` }; });
    if (w) { w.stop = true; await w.done; }
    if (o.profile) { const { profile } = await cdp.send('Profiler.stop'); mkdirSync(o.profile, { recursive: true }); writeFileSync(resolve(o.profile, `${p.name.replace(/\W+/g, '_')}_${slow}.cpuprofile`), JSON.stringify(profile)); }
    const row = { place: p.name, slow, n: r.f.length, code: stats(r.f.map((e) => e.code)), whole: stats(r.f.map((e) => e.whole)), gap: stats(r.f.slice(1).map((e, i) => e.at - r.f[i].at)), state: `${r.state} quality ${r.lv}` };
    rows.push(row); print(row);
    await P.close();
  }
  if (+o.edges) for (const into of EDGES.filter(wanted)) for (const cold of [false, true]) {
    const P = await open(false), { page, cdp, wait } = P;
    await begin(P, {}); await put(P); await calm(P, 2);
    const way = await wayInto(page, into);
    if (!way) { console.log(into, 'has no open edge'); await P.close(); continue; }
    await page.evaluate((w) => { g.cheats.noclip = true; put(w.x * 16 + 3, w.y * 16 + 6); }, way);
    // (Cold: back to where he began, far from here, so that all of it is let go; only the net of the world is there.)
    if (cold) await page.evaluate(() => { const r = window.__eoa.rot; put(35 * 16, 80 * 16); r.panels.clear(); r.job = null; window.__eoa.chill?.(); });
    else { await wait(10); await calm(P, 1); await ready(P); await wait(20); await ready(P); await wait(200); }
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
    await page.evaluate(([w, cold]) => {
      if (cold) { const r = window.__eoa.rot; r.panels.clear(); r.job = null; window.__eoa.chill?.(); }
      g.cheats.noclip = true; put(w.x * 16 + 3, w.y * 16 + 6); __log.f.length = 0; __log.on = true;
    }, [way, cold]);
    // (Cold: he has just come in, his own screen is painted first, and he walks straight on.)
    await page.keyboard.down(way.key);
    await page.waitForFunction(() => g.slide && g.slide.dx !== undefined, null, { timeout: 20000, polling: 'raf' }).catch(() => {});
    await page.waitForFunction(() => !g.slide, null, { timeout: 20000, polling: 'raf' }).catch(() => {});
    await wait(20); await page.keyboard.up(way.key);
    const f = await page.evaluate(() => { __log.on = false; return __log.f; });
    const i = f.findIndex((e, q) => e.slide >= 0 && (q === 0 || f[q - 1].slide < 0)), j = f.findIndex((e, q) => q > i && e.slide > f[i].slide), end = f.findIndex((e, q) => q > i && e.slide < 0), part = f.slice(i, end + 15);
    const row = { into, slow, cold, hold: i < 0 || j < 0 ? -1 : f[j].at + f[j].code - f[i].at - f[i].code, longest: Math.max(...part.map((e) => e.code)), code: stats(part.map((e) => e.code)) };
    edges.push(row); console.log(`x${slow} edge into ${into}${cold ? ' cold' : ''}: hold ${row.hold.toFixed(0)} ms, longest frame ${row.longest.toFixed(1)}, median ${row.code.med.toFixed(1)}`);
    await P.close();
  }
}
await browser.close(); server.close();
const n1 = (v) => v.toFixed(1), md = [];
for (const slow of [...new Set([...rows, ...edges].map((r) => r.slow))]) {
  md.push(`### ${slow} times slower\n`, '| place | code: median | p95 | worst | whole: median | p95 | worst |', '|---|---|---|---|---|---|---|');
  for (const r of rows.filter((q) => q.slow === slow)) md.push(`| ${r.place} | ${n1(r.code.med)} | ${n1(r.code.p95)} | ${n1(r.code.max)} | ${n1(r.whole.med)} | ${n1(r.whole.p95)} | ${n1(r.whole.max)} |`);
  md.push('', '| over the edge into | hold | longest frame | hold, nothing ready | longest frame |', '|---|---|---|---|---|');
  for (const into of [...new Set(edges.map((e) => e.into))]) { const a = edges.find((e) => e.into === into && e.slow === slow && !e.cold), b = edges.find((e) => e.into === into && e.slow === slow && e.cold); if (a && b) md.push(`| ${into} | ${a.hold.toFixed(0)} | ${n1(a.longest)} | ${b.hold.toFixed(0)} | ${n1(b.longest)} |`); }
  md.push('');
}
if (o.out) writeFileSync(o.out, md.join('\n')); else console.log(md.join('\n'));
if (o.json) writeFileSync(o.json, JSON.stringify({ rows, edges }));
function print(r) { console.log(`x${r.slow} ${r.place.padEnd(32)} code ${r.code.med.toFixed(1)} / ${r.code.p95.toFixed(1)} / ${r.code.max.toFixed(1)}   whole ${r.whole.med.toFixed(1)} / ${r.whole.p95.toFixed(1)} / ${r.whole.max.toFixed(1)}   between pictures ${r.gap.med.toFixed(1)} / ${r.gap.p95.toFixed(1)}   (${r.n}, ${r.state})`); }

async function without(list) {
  const P = await open(true), p = [...PLACES, ...MORE].find((q) => wanted(q.name));
  await begin(P, p); await put(P); await go(P, p); await P.wait(200);
  for (let round = 0; round < 3; round++) for (const what of ['', ...list]) {
    const m = await P.page.evaluate((w) => { const r = __eoa.rot, was = {}; for (const k of w.split('+').filter(Boolean)) { was[k] = r[k]; r[k] = () => {}; } const a = __T(); __tick(400); const t = (__T() - a) / 400; for (const k in was) delete r[k]; return t; }, what);
    console.log(what || 'whole', m.toFixed(3));
  }
}
async function bench(n) {
  for (const p of (o.only ? [...PLACES, ...MORE] : PLACES).filter((q) => wanted(q.name))) {
    let r = null, slowest = [];
    for (let round = 0; round < +o.rounds; round++) {
    const P = await open(true), { page, cdp } = P;
    await begin(P, p); await put(P); await go(P, p); await P.wait(200);
    if (p.menu) await page.evaluate((m) => g.ui.open(m), p.menu);
    if (p.gift) { await touchTablet(P); await page.keyboard.down('Enter'); await P.wait(4); await page.keyboard.up('Enter'); n = 260; }
    if (o.profile) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
    if (+o.rate > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +o.rate });
    slowest = [];
    const one = await page.evaluate(([n, look, walks]) => {
      const t = [], make = document.createElement.bind(document), key = (kind, code) => window.dispatchEvent(new KeyboardEvent(kind, { code, key: code, bubbles: true })); window.__made = [];
      if (look) document.createElement = (x) => { const c = make(x); if (x === 'canvas') __made.push([t.length, new Error().stack.split('\n').slice(2, 7).map((l) => /at (?:new )?([\w$.]+)/.exec(l)?.[1] ?? '?').join(' < ')]); return c; };
      const ways = ['ArrowLeft', 'ArrowRight'];
      for (let i = 0; i < n; i++) { if (walks && i % 27 === 0) { key('keyup', ways[(i / 27 + 1) % 2]); key('keydown', ways[(i / 27) % 2]); } const a = __T(); __tick(1); t.push(__T() - a); }
      document.createElement = make; return t;
    }, [n, +o.worst > 0, !p.gift && !p.opening && !p.menu && !o.profile]);
    // (The same pictures every time: of each the quickest round counts, the rest is what else the machine was doing.)
    r = r ? r.map((v, i) => Math.min(v, one[i])) : one;
    if (+o.worst) for (const [i, t] of r.map((t, i) => [i, t]).sort((a, b) => b[1] - a[1]).slice(0, +o.worst)) slowest.push(`  picture ${i}: ${t.toFixed(1)} ms, new canvases: ${(await page.evaluate((i) => __made.filter((m) => m[0] === i).map((m) => m[1]), i)).join('; ') || 'none'}`);
    if (o.profile) { const { profile } = await cdp.send('Profiler.stop'); mkdirSync(o.profile, { recursive: true }); writeFileSync(resolve(o.profile, `${p.name.replace(/\W+/g, '_')}.cpuprofile`), JSON.stringify(profile)); }
    await P.close();
    }
    const s = stats(r); rows.push({ place: p.name, rate: +o.rate, med: s.med, p95: s.p95, max: s.max, over: r.filter((v) => v > 1000 / 60).length / r.length });
    console.log(p.name.padEnd(32), `median ${s.med.toFixed(2)}  mean ${(r.reduce((a, v) => a + v, 0) / n).toFixed(2)}  95% ${s.p95.toFixed(2)}  worst ${s.max.toFixed(2)}`); if (slowest.length) console.log(slowest.join('\n'));
  }
  if (o.json) writeFileSync(o.json, JSON.stringify({ rows }));
}
/** Every call to a canvas during `n` pictures, by kind and by the functions that made it. */
async function count(n) {
  for (const p of (o.only ? [...PLACES, ...MORE] : PLACES).filter((q) => wanted(q.name))) {
    const P = await open(true), { page } = P;
    await begin(P, p); await put(P); await go(P, p); await P.wait(200);
    if (p.menu) await page.evaluate((m) => g.ui.open(m), p.menu);
    if (p.gift) { await touchTablet(P); await page.keyboard.down('Enter'); await P.wait(4); await page.keyboard.up('Enter'); await P.wait(120); }
    const r = await page.evaluate((n) => {
      const by = {}, all = {}, C = CanvasRenderingContext2D.prototype, was = {};
      for (const k of ['drawImage', 'fillRect', 'clearRect', 'save', 'getImageData', 'putImageData', 'createPattern', 'createImageData', 'createLinearGradient', 'createRadialGradient']) {
        was[k] = C[k];
        C[k] = function (...a) {
          const at = new Error().stack.split('\n').slice(2, 6).map((l) => /at (?:new )?([\w$.]+)/.exec(l)?.[1] ?? '?').join(' < ');
          all[k] = (all[k] ?? 0) + 1; by[`${k} ${at}`] = (by[`${k} ${at}`] ?? 0) + 1;
          return was[k].apply(this, a);
        };
      }
      Error.stackTraceLimit = 8; __tick(n); Object.assign(C, was);
      return { all, by };
    }, n);
    console.log(p.name, Object.entries(r.all).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join('  '));
    for (const [k, v] of Object.entries(r.by).sort((a, b) => b[1] - a[1]).slice(0, +o.top)) console.log(`  ${(v / n).toFixed(2).padStart(7)} ${k}`);
    await P.close();
  }
}
/** All pictures that are held in memory while he walks over the whole world and through every dungeon. */
async function memory() {
  const P = await open(true), { page, cdp } = P;
  await page.evaluate(() => { const make = document.createElement.bind(document); window.__all = []; document.createElement = (x) => { const c = make(x); if (x === 'canvas') __all.push([new WeakRef(c), new Error().stack.split('\n').slice(2, 5).map((l) => /at (?:new )?([\w$.]+)/.exec(l)?.[1] ?? '?').join(' < ')]); return c; }; });
  await begin(P, {}); await put(P); await calm(P);
  const say = async (what) => {
    await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(50); await cdp.send('HeapProfiler.collectGarbage');
    const r = await page.evaluate(() => { let n = 0, b = 0; const by = {}, many = {}; for (const [w, at] of __all) { const c = w.deref(); if (c) { n++; b += c.width * c.height * 4; by[at] = (by[at] ?? 0) + c.width * c.height * 4; many[at] = (many[at] ?? 0) + 1; } } return { n, mb: b / 1e6, by: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `    ${(v / 1e6).toFixed(1)} MB, ${many[k]} ${k}`).concat(Object.entries(many).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `    ${v} times ${k}`)) }; }), heap = (await cdp.send('Runtime.getHeapUsage'));
    console.log(what.padEnd(26), `${r.n} pictures, ${r.mb.toFixed(1)} MB;  numbers and code ${(heap.usedSize / 1e6).toFixed(0)} MB, buffers ${((heap.backingStorageSize ?? 0) / 1e6).toFixed(0)} MB`); return r.by;
  };
  await say('at the start');
  let by; const maps = await page.evaluate(() => [...g.maps.values()].filter((m) => m.id === 'overworld' || m.kind === 'dungeon').map((m) => [m.id, m.width, m.height]));
  for (const [id, w, h] of maps) {
    await page.evaluate((id) => { if (g.map.id !== id) g.enterMap(id, g.maps.get(id).entities.find((e) => e.type === 'spawn').id); }, id); await calm(P, 1);
    for (let y = 4; y < h; y += 9) for (let x = 5; x < w; x += 10) await page.evaluate(([x, y]) => { put(x * 16, y * 16); __tick(2); if (g.script.active) g.script.abort(g); if (g.ui.screen !== 'none') g.ui.open('none'); }, [x, y]);
    if (id === 'overworld' || id === maps.at(-1)[0]) by = await say(id);
  }
  await P.wait(1000); by = await say('and a while later');
  console.log(by.join('\n')); await P.close();
}
/** Every place on a clock of its own; one picture in six, for four seconds of play, and the way over the edges. */
async function pictures(dir) {
  mkdirSync(dir, { recursive: true });
  const shot = async (P, name) => writeFileSync(resolve(dir, `${name}.png`), Buffer.from((await P.page.evaluate(() => document.getElementById('game').toDataURL('image/png'))).split(',')[1], 'base64'));
  for (const p of (o.only ? [...PLACES, ...MORE] : PLACES).filter((q) => wanted(q.name))) {
    const P = await open(true), name = p.name.replace(/\W+/g, '_');
    await begin(P, p); await put(P); await go(P, p); await P.wait(30);
    if (p.menu) await P.page.evaluate((m) => g.ui.open(m), p.menu);
    if (p.gift) { await touchTablet(P); await P.page.keyboard.down('Enter'); await P.wait(4); await P.page.keyboard.up('Enter'); }
    for (let i = 0; i < 40; i++) {
      if (!p.gift && !p.opening && !p.menu) { if (i % 10 === 0) await P.page.keyboard.down(KEYS[(i / 10) % 2]); if (i % 10 === 5) await P.page.keyboard.up(KEYS[((i - 5) / 10) % 2]); }
      await P.wait(p.gift ? 7 : p.opening ? 23 : 6); await shot(P, `${name}_${String(i).padStart(2, '0')}`);
    }
    console.log(p.name, await P.page.evaluate(() => `${g.map?.id} ${g.script.active} ${g.time.toFixed(3)} ${g.p.x.toFixed(2)},${g.p.y.toFixed(2)}`)); await P.close();
  }
  // Every picture of the way over an edge.
  for (const into of EDGES.filter(wanted)) {
    const P = await open(true), { page, wait } = P;
    await begin(P, {}); await put(P); await calm(P, 2);
    const way = await wayInto(page, into);
    await page.evaluate((w) => { g.cheats.noclip = true; put(w.x * 16 + 3, w.y * 16 + 6); }, way);
    await wait(10); await calm(P, 1); await wait(60);
    await page.keyboard.down(way.key);
    for (let i = 0; i < 120 && !(await page.evaluate(() => !!g.slide)); i++) await wait(1);
    for (let i = 0; i < 30; i++) { await wait(1); await shot(P, `edge_${into}_${String(i).padStart(2, '0')}`); }
    await page.keyboard.up(way.key); console.log('edge into', into, way.key); await P.close();
  }
}
async function compare(a, b) {
  const br = await pw.chromium.launch(), page = await br.newPage(), names = readdirSync(a).filter((f) => f.endsWith('.png')); let same = 0; const by = new Map();
  for (const f of names) {
    if (!existsSync(resolve(b, f))) { console.log(f, 'is missing'); continue; }
    const A = readFileSync(resolve(a, f)), B = readFileSync(resolve(b, f));
    if (A.equals(B)) { same++; continue; }
    const [n, most, box] = await page.evaluate(async ([x, y]) => { const px = async (u) => { const i = new Image(); i.src = `data:image/png;base64,${u}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const t = c.getContext('2d'); t.drawImage(i, 0, 0); return t.getImageData(0, 0, c.width, c.height); }; const p = await px(x), q = await px(y); let n = 0, m = 0, bx = [999, 999, 0, 0]; for (let i = 0; i < p.data.length; i += 4) { const d = Math.max(...[0, 1, 2].map((k) => Math.abs(p.data[i + k] - q.data[i + k]))); if (d) { n++; m = Math.max(m, d); const X = (i / 4) % p.width, Y = Math.floor(i / 4 / p.width); bx = [Math.min(bx[0], X), Math.min(bx[1], Y), Math.max(bx[2], X), Math.max(bx[3], Y)]; } } return [n, m, bx]; }, [A.toString('base64'), B.toString('base64')]);
    if (n === 0) { same++; continue; }
    const k = f.replace(/_\d+\.png$/, ''); by.set(k, [...(by.get(k) ?? []), `${f.slice(-6, -4)}: ${n} px, at most ${most}, in ${box}`]);
  }
  console.log(`${same} of ${names.length} pictures are the same`); for (const [k, v] of by) console.log(`${k}\n  ${v.join('\n  ')}`);
  await br.close();
}
