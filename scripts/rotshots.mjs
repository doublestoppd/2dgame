// Dev only: pictures of the corruption in the built game (npm run build first).
//   node scripts/rotshots.mjs <out dir> <spec,spec,...> [off=1] [frames=1] [gap=9] [shut=d01] [sealed=d01+d02] [scale=1] [slow=1] [take=1] [emit=slam]
// spec: E4 | E4@4.6 (tile of the screen the hero stands on) | d01_f1/r2_3 | d01_f1/r2_3@5.5
// frames: pictures one after the other, `gap` frames of play apart. shut: that gateway is shut before the first one. take: the boss is down and he touches the stone (take=N: at picture N he steps on the way out). emit: that event of the effects happens where he stands. slow: CPU slowdown; prints costs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { extname, resolve } from 'node:path';
let pw;
try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire('/')('playwright'); }
const [out = 'rotshots', list = 'E4', ...rest] = process.argv.slice(2);
const o = { off: 0, frames: 1, gap: 9, shut: '', sealed: '', scale: 1, slow: 1, settle: 24, take: 0, emit: '', ...Object.fromEntries(rest.map((r) => r.split('='))) };
const root = resolve(import.meta.dirname, '../dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = root + p; if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[extname(f)] ?? 'text/plain' }); r.end(readFileSync(f)); }).listen(0);
const b = await pw.chromium.launch(), page = await (await b.newContext({ viewport: { width: 640, height: 600 } })).newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', e.stack));
if (+o.slow > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +o.slow });
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => window.__eoa?.game);
const wait = (n) => page.evaluate((k) => new Promise((r) => { const f = () => (--k <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
await wait(20);
await page.evaluate(([off, sealed]) => {
  const g = (window.g = window.__eoa.game); window.__eoa.rot.on = !off;
  if (g.cinema.front) g.cinema.skip(g);
  g.newGame('Finn', 'Biscuit'); g.script.abort?.(g);
  for (const f of [...g.flags]) if (f.startsWith('op.')) g.setFlag(f, false);
  g.first = null;
  for (const f of ['has_wand', 'opening_done', 'intro_done', 'intro.done', 'has_vest', 'seen.first_door']) g.setFlag(f);
  for (let i = 1; i < 9; i++) g.setFlag(`seen.story_tier_${i}`);
  for (const d of sealed) { g.setFlag(`restored.${d}`); g.save.progress.dungeons[d] = { bossDefeated: true, riftClosed: true, relicCollected: true }; }
  g.save.settings.music = 0; g.save.settings.sfx = 0; g.setFlag('tips', false);
  const s = g.snapshot(); s.map = 'overworld'; s.spawn = 'start'; s.flags = [...g.flags]; g.cinema.held = null;
  g.loadGame(s); g.ui.open('none'); g.ui.filmed = false; g.cinema.frontHeld = false; g.script.abort?.(g);
  g.goals.update = () => {}; Object.defineProperty(g.cinema, 'bare', { get: () => true, configurable: true });
}, [+o.off, o.sealed.split('+').filter(Boolean)]);
await wait(60);
mkdirSync(out, { recursive: true });
const grab = (name) => page.evaluate((k) => { const a = document.getElementById('game'), c = document.createElement('canvas'); c.width = 160 * k; c.height = 144 * k; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; const t = document.createElement('canvas'); t.width = 160; t.height = 144; const y = t.getContext('2d'); y.imageSmoothingEnabled = false; y.drawImage(a, 0, 0, 160, 144); x.drawImage(t, 0, 0, c.width, c.height); return c.toDataURL('image/png'); }, +o.scale).then((u) => writeFileSync(resolve(out, name), Buffer.from(u.split(',')[1], 'base64')));
for (const spec of list.split(',')) {
  const at = await page.evaluate((s) => {
    const [, m, room, , hx, hy] = /^(?:(\w+_f\d)\/)?(\w+)(@(\d+)\.(\d+))?$/.exec(s), id = m ?? 'overworld', M = g.maps.get(id);
    if (g.map.id !== id) g.enterMap(id, M.entities.find((e) => e.type === 'spawn').id);
    const r = m ? M.entities.find((e) => e.id === room) : { x: (room.charCodeAt(0) - 65) * 10, y: (+room.slice(1) - 1) * 9, w: 10, h: 9 };
    let best = null;
    const ok = (x, y) => { const t = g.terrain(x, y); return (t === 0 || t === 3) && !M.entities.some((e) => ['transition', 'door', 'relic', 'wayring', 'trigger'].includes(e.type) && x >= e.x && y >= e.y && x < e.x + e.w && y < e.y + e.h); };
    if (hx) best = [r.x + +hx, r.y + +hy];
    else for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (ok(x, y) && (!best || Math.hypot(x - r.x - 4.5, y - r.y - 5.5) < Math.hypot(best[0] - r.x - 4.5, best[1] - r.y - 5.5))) best = [x, y];
    if (!best) return '';
    for (const a of g.actors ?? []) if (a.type === 'boss') a.removed = a.dead = true;
    g.p.x = best[0] * 16 + 3; g.p.y = best[1] * 16 + 6; g.p.facing = 'down'; g.p.safeX = g.p.x; g.p.safeY = g.p.y;
    g.room = g.rooms.find((q) => g.p.x >= q.x && g.p.x < q.x + q.w && g.p.y >= q.y && g.p.y < q.y + q.h) ?? null; g.slide = null; g.fade = null; g.snapCamera(); g.save.hp = 12;
    return `${g.map.id} ${best}`;
  }, spec);
  if (!at) { console.log(spec, 'has nowhere to stand'); continue; }
  for (let i = 0; i < 6; i++) { await wait(5); await page.evaluate(() => { if (g.script.active) g.script.abort(g); if (g.ui.screen !== 'none') g.ui.open('none'); if (g.cinema.covers(g)) g.cinema.skip(g); g.save.hp = 12; g.p.inv = 2; }); }
  await wait(+o.settle);
  const cost = [];
  if (o.shut) await page.evaluate((d) => { g.setFlag(`restored.${d}`); if (g.map.kind === 'overworld') { const r = window.__eoa.rot; r.tend(g); r.panels.clear(); r.job = null; r.owed |= 1 << +d.slice(2); r.job = null; r.panels.clear(); } }, o.shut);
  if (+o.take) await page.evaluate(() => { const d = g.map.properties.dungeon; g.save.progress.dungeons[d] = { bossDefeated: true, riftClosed: true, relicCollected: false }; const a = g.actors.find((v) => v.type === 'relic'); delete g.cinema.bare; for (const v of ["1","2","3"]) g.setFlag("seen.story_tier_" + v, false); a.d.seal = "off"; g.p.x = a.x; g.p.y = a.y; });
  if (o.emit) await page.evaluate((k) => g.emit(k, g.p.x, g.p.y, { who: 'enemy' }), o.emit);
  for (let f = 0; f < +o.frames; f++) {
    if (+o.take > 1 && f === +o.take) await page.evaluate(() => { const w = g.actors.find((v) => v.type === 'wayring'); g.p.x = w.x + 11; g.p.y = w.y + 12; });
    if (+o.take > 1 && f === +o.take + 4) { await page.keyboard.press('ArrowUp', { delay: 90 }); await wait(6); await page.keyboard.press('Enter', { delay: 90 }); }
    await grab(`${spec.replace(/[/@]/g, '-')}${+o.frames > 1 ? `_${String(f).padStart(2, '0')}` : ''}.png`); if (+o.frames > 1) await wait(+o.gap);
  }
  for (let i = 0; i < (+o.slow > 1 ? 90 : 0); i++) { await wait(1); cost.push(await page.evaluate(() => window.__eoa.rot.cost.draw)); }
  const c = await page.evaluate(() => ({ ...window.__eoa.rot.cost }));
  console.log(spec, at, cost.length ? `draw ${(cost.reduce((a, v) => a + v, 0) / cost.length).toFixed(2)} ms (max ${Math.max(...cost).toFixed(2)})` : '', `longest screen ${c.paint.toFixed(1)}, net ${c.net.toFixed(1)}, slice ${c.mostWork.toFixed(1)}`);
}
await b.close(); server.close();
