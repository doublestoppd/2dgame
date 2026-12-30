// Pictures of places as they look in the game, with its light: rooms of dungeons, houses, screens of the world.
//
//   npx tsx scripts/room.ts d02_f1:25:31 wb_home:5:6 L4:5:6 --out=/tmp/pics
//   npx tsx scripts/room.ts d02_f1:24:31 --out=/tmp/pics --add=/tmp/try.json --run="ACT('bell').d.rung = g.time" --frames=1,12,30
//
//   <map>:<x>:<y>   where he stands, in tiles of the map, or <screen>:<x>:<y> in tiles of the screen
//   --stones=       a number, or the dungeons he has finished, with a comma between them
//   --flags=        set these; with "!" in front: clear them
//   --add=          a JSON file, to try something before it is in a map: { "<map>": { "tiles": [["objects", x, y, "id"]], "ents": [{ "type", "x", "y", ... }] } }
//   --run=          JavaScript run once he stands there (g is the game, ACT(id) finds an actor)
//   --frames=       take a picture after so many steps, sixty a second (default 30; several with a comma)
//   --empty         without him, the dog and creatures
//   --hud           with tips and the name of the place (else the picture is taken when they are gone)
//
// The maps are the generated ones: "npm run build:maps" first.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { shot, withPage } from './page';

const root = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const opt = (name: string): string => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
const places = args.filter((a) => !a.startsWith('--'));
if (places.length === 0) {
  console.error('usage: npx tsx scripts/room.ts <map>:<x>:<y> ... [--stones=] [--flags=] [--add=] [--run=] [--frames=] [--empty] [--hud] [--out=]');
  process.exit(1);
}
const out = resolve(opt('out') || 'pics');
mkdirSync(out, { recursive: true });
const stones = /^\d+$/.test(opt('stones')) ? Array.from({ length: Number(opt('stones')) }, (_, i) => `d0${i + 1}`) : opt('stones').split(',').filter(Boolean);
const add = opt('add') === '' ? {} : (JSON.parse(readFileSync(opt('add'), 'utf8')) as object);
const hud = args.includes('--hud');
const frames = (opt('frames') || '30').split(',').map(Number);

await withPage(root, async (page) => {
  await page.evaluate(`(() => {
    const g = window.g = window.__eoa.game, S = window.S = { upd: g.update.bind(g), n: 0 };
    window.ACT = (id) => g.actors.find((a) => a.id === id);
    if (g.cinema.front) g.cinema.skip(g);
    g.newGame('Finn', 'Biscuit'); g.script.abort(g);
    for (const f of [...g.flags]) if (f.startsWith('op.')) g.setFlag(f, false);
    g.first = null;
    for (const f of ['has_wand', 'opening_done', 'intro_done', 'intro.done']) g.setFlag(f);
    const done = ${JSON.stringify(stones)};
    if (done.length) { g.setFlag('has_vest'); g.save.items.cork_vest = 1; }
    for (const d of done) { g.save.progress.dungeons[d] = { bossDefeated: true, riftClosed: true, relicCollected: true }; g.setFlag('restored.' + d); g.setFlag('seen.after_' + d); }
    for (const f of ${JSON.stringify(opt('flags').split(',').filter(Boolean))}) g.setFlag(f.replace('!', ''), f[0] !== '!');
    for (const [id, more] of Object.entries(${JSON.stringify(add)})) {
      const m = g.maps.get(id);
      for (const [layer, x, y, tile] of more.tiles || []) { let n = m.palette.indexOf(tile); if (tile && n < 0) n = m.palette.push(tile) - 1; m.layers[layer][y * m.width + x] = tile ? n + 1 : 0; }
      for (const e of more.ents || []) m.entities.push({ id: 'try_' + m.entities.length, w: 1, h: 1, props: {}, ...e });
    }
    ${hud ? '' : "g.setFlag('tips', false);"}
    const save = g.snapshot(); g.loadGame(save); g.ui.open('none'); g.ui.filmed = false; g.cinema.held = null; g.cinema.frontHeld = false; g.script.abort(g);
    g.update = (dt, i) => { if (S.n > 0) { S.n--; i.update({ move: { x: 0, y: 0 }, held: new Set() }); S.upd(dt, i); } };
  })()`);
  for (const place of places) {
    const [where, x = '5', y = '5'] = place.split(':');
    const screen = /^([A-P])(\d+)$/.exec(where!);
    const map = screen ? 'overworld' : where!;
    const tx = Number(x) + (screen ? (screen[1]!.charCodeAt(0) - 65) * 10 : 0), ty = Number(y) + (screen ? (Number(screen[2]) - 1) * 9 : 0);
    await page.evaluate(`(() => {
      g.cheats.invincible = true;
      g.enterMap(${JSON.stringify(map)}, ''); g.p.x = ${tx * 16 + 3}; g.p.y = ${ty * 16 + 8}; g.p.safeX = g.p.x; g.p.safeY = g.p.y;
      S.n = ${hud ? 40 : 200};
    })()`);
    await page.waitForFunction('S.n === 0');
    await page.evaluate(`(() => { g.script.abort(g); g.ui.open('none'); ${args.includes('--empty') ? "g.p.hidden = true; g.dog = null; g.actors = g.actors.filter((a) => a.type !== 'enemy');" : ''} S.n = 6; })()`);
    await page.waitForFunction('S.n === 0');
    if (opt('run') !== '') await page.evaluate(`(() => { ${opt('run')} })()`);
    let past = 0;
    for (const f of frames) {
      await page.evaluate(`void (S.n = ${Math.max(0, f - past)})`);
      await page.waitForFunction('S.n === 0');
      past = f;
      const file = join(out, `${place.replaceAll(':', '_')}${frames.length > 1 ? `_${f}` : ''}.png`);
      writeFileSync(file, await shot(page));
      console.log(file);
    }
  }
});
process.exit(0);
