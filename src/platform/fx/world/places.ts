// What belongs to one spot of a place: smoke over a chimney, embers over a
// fire, light through a window, a drop from the ceiling, a crystal that
// catches the light, leaves out of a tree that is struck.

import { TILE } from '../../../core/config';
import { getTileId } from '../../../core/mapFormat';
import type { Game } from '../../../game/game';
import { drawTile } from '../../renderer';
import { TREE_H, TREE_W, TREE_X, treeAt } from '../../art/trees';
import { rot } from '../../rot';
import { always, on, paint, type Fx } from '../core';
import { RAMPS, ramp, stuff } from '../palette';
import type { Spray } from '../particles';
import { defineFx } from '../sprites';
import { type Cell, clearCell, inView, nearby, pick, quiet, sight } from './scan';
import { DROP } from './steps';
import { windAt } from './wind';

// ------------------------------------------------------------------- smoke
defineFx('world:smoke', 13, 11, 5, (p, f) => {
  // (It thins out by growing smaller again, not by fading.)
  const r = [2, 3.2, 4.6, 3.6, 2.2][f]!;
  for (let y = 0; y < 11; y++) for (let x = 0; x < 13; x++) {
    const k = Math.hypot(x - 6, (y - 5) * 1.15) / r;
    if (k > 1) continue;
    p.px(x, y, k > 0.72 && y > 4 ? '#8f8a9c' : y < 5 && k < 0.7 ? '#efeaf0' : '#c4becc');
  }
});
// (Behind everybody; and none from a chimney that cannot be seen.)
paint('floor', (ctx, cx, cy, fx, g) => {
  const s = sight(g);
  for (const c of s.smoke) {
    if (!inView(c, cx, cy, -8)) continue;
    // Four puffs on their way, each a little larger and further down the wind.
    for (let i = 3; i >= 0; i--) {
      const k = (((fx.now + c.h * 400) / 190 + i / 4) % 1);
      const lean = k * k * (12 + windAt(c.x, c.y) * 22);
      if (c.id === 'cottage_40') {
        // No room above it: the smoke rolls over the rim and drifts off low along the roof.
        fx.cell(ctx, 'world:smoke', Math.min(4, Math.floor(k * 5)), c.x + 8 + k * 30 + lean * 0.5, c.y + 2 + Math.sin(k * 5 + c.h * 9) * 1.5 + k * 5, 0, 0, cx, cy);
        continue;
      }
      fx.cell(ctx, 'world:smoke', Math.min(4, Math.floor(k * 5)), c.x + 8 + lean + Math.sin(k * 7 + c.h * 9) * 1.5, c.y + 2 - k * 27, 0, 0, cx, cy);
    }
  }
});

// ------------------------------------------------------- embers and steam
const EMBER: Spray = { ramp: RAMPS.ember, speed: [2, 12], up: [18, 42], grav: -8, drag: 0.7, life: [30, 62], sway: 2, layer: 'over' };
/** Every fire crackles in its own time: nothing for a while, then a handful at once. */
function crackle(fx: Fx, x: number, y: number, h: number): void {
  const t = (fx.now + Math.floor(h * 997)) % 96;
  if (t === 0) fx.bits.spray(EMBER, 5, x, y);
  else if (t === 6 || t === 13) fx.bits.spray(EMBER, 2, x, y);
}
always((fx, g) => {
  const s = sight(g);
  for (const c of s.fires) crackle(fx, c.x + 8, c.y + 6, c.h);
  // Torches and camp fires that burn.
  for (const a of nearby(g)) if (!a.off && ((a.type === 'torch' && a.d.lit === true) || a.type === 'rest') && fx.seen(a.x, a.y, 0)) crackle(fx, a.x + a.w / 2, a.y + 2, (a.x * 0.013 + a.y * 0.029) % 1);
});
defineFx('world:steam', 7, 6, 4, (p, f) => {
  const [w, h] = ([[3, 2], [5, 4], [4, 3], [2, 2]] as const)[f]!;
  const x = (7 - w) >> 1;
  const y = (6 - h) >> 1;
  p.rect(x + (w > 3 ? 1 : 0), y, w - (w > 3 ? 2 : 0), h, '#f4fbfc');
  if (h > 2) p.rect(x, y + 1, w, h - 2, '#f4fbfc');
  if (h > 2) p.rect(x + 1, y + h - 1, w - 2, 1, '#b8ccd6');
});
paint('mid', (ctx, cx, cy, fx, g) => {
  for (const c of sight(g).steam) {
    if (!inView(c, cx, cy)) continue;
    // A curl: three puffs, one behind the other on the same winding way.
    for (let i = 0; i < 3; i++) {
      const k = (fx.now / 130 + i * 0.27 + c.h) % 1;
      if (k > 0.8) continue;
      fx.cell(ctx, 'world:steam', Math.floor(k * 5), c.x + 8 + Math.sin(k * 8) * (1 + k * 3), c.y + 3 - k * 19, 0, 0, cx, cy);
    }
  }
});

// ----------------------------------------------------------- window light
let sheet: HTMLCanvasElement | null = null;
/** A window's light on the floor: two slanting panes with the bar between them. */
function pane(): HTMLCanvasElement {
  if (sheet) return sheet;
  sheet = document.createElement('canvas');
  sheet.width = 40;
  sheet.height = 34;
  const c = sheet.getContext('2d')!;
  c.fillStyle = '#fff2c8';
  for (let y = 0; y < 34; y++) {
    const x = Math.round(y * 0.62);
    if (y === 15) continue;
    c.fillRect(x + 1, y, 6, 1);
    c.fillRect(x + 8, y, 6, 1);
  }
  return sheet;
}
paint('over', (ctx, cx, cy, fx, g) => {
  const s = sight(g);
  if (s.out || g.room?.dark) return;
  for (const c of s.windows) {
    if (!inView(c, cx, cy, -4) || c.ty * TILE > g.cam.y + 60) continue;
    const x = Math.round(c.x - cx);
    const y = Math.round(c.y - cy) + 14;
    ctx.globalAlpha = 0.15;
    ctx.drawImage(pane(), x + 1, y);
    ctx.globalAlpha = 1;
    // Dust turning in it.
    ctx.fillStyle = '#fff6d8';
    for (let i = 0; i < 4; i++) {
      const k = (fx.now * 0.0016 + i * 0.27 + c.h) % 1;
      const py = 4 + ((k * 26) | 0);
      if (((fx.now >> 4) + i * 3) % 5 === 0) continue;
      ctx.fillRect(x + Math.round(py * 0.62) + 3 + i * 2 + Math.round(Math.sin(fx.now * 0.02 + i * 2)), y + py, 1, 1);
    }
  }
});

// ------------------------------------------------------- from the ceiling
const PAT: Record<'water' | 'sand' | 'dust', Spray> = {
  water: { ...DROP, speed: [8, 18], up: [18, 34], size: [1, 1], life: [10, 16] },
  sand: { ramp: stuff('sand'), speed: [4, 16], up: [6, 18], grav: 120, drag: 0.3, life: [14, 24] },
  dust: { ramp: stuff('rock'), shape: 'chip', speed: [4, 18], up: [14, 30], grav: 180, bounce: 0.3, life: [24, 40], size: [2, 1] },
};
const CRUMBS: Spray = { ramp: stuff('rock'), speed: [0, 5], z: [40, 62], up: [-20, 0], grav: 150, life: [40, 60], jitter: 6, bounce: 0.15 };
const PEBBLE: Spray = { ramp: stuff('rock'), shape: 'chip', speed: [2, 14], z: [56, 66], up: [-10, 0], grav: 260, life: [64, 90], size: [3, 2], bounce: 0.35 };
const HIGH = 74;
const PLINK = ramp('#ffffff', '#cfe6ee', '#9fc4d4');
always((fx, g) => {
  const s = sight(g);
  const what = s.life.drip;
  if (!what || quiet(g) || fx.now % (what === 'water' ? 38 : 130) !== 0 || fx.r() < 0.3) return;
  // (Water aims for water and for the drawn puddles; sand and dust stay away from plates, wires and chests.)
  const pools = what === 'water' ? (s.wet.length > 0 ? s.wet : s.pools) : [];
  const c = pick(pools.length > 0 && fx.r() < 0.75 ? pools : s.open, fx.r());
  if (!c || !inView(c, g.cam.x, g.cam.y, -4) || !clearCell(g, c)) return;
  const wet = pools.includes(c);
  const x = Math.round(c.x + fx.rr(3, 13));
  const y = Math.round(c.y + fx.rr(5, 13));
  if (what === 'water') {
    fx.act(15, null, (ctx, cx, cy, t) => {
      const up = HIGH * (1 - (t / 14) ** 2);
      ctx.fillStyle = '#b8e0ec';
      ctx.fillRect(Math.round(x - cx), Math.round(y - up - cy) - 3, 1, 4);
    });
    fx.later(15, () => {
      if (wet) fx.ring(x, y, 1, 7, 20, PLINK, { flat: 0.5, layer: 'floor' });
      else fx.act(150, null, (ctx, cx, cy, t) => {
        // On stone it is only a dark spot that dries.
        ctx.fillStyle = '#2c2a38';
        ctx.globalAlpha = 0.5;
        ctx.fillRect(Math.round(x - cx) - 1, Math.round(y - cy), t > 110 ? 2 : 3, t > 60 ? 1 : 2);
        ctx.globalAlpha = 1;
      }, 'floor');
      fx.bits.spray(PAT.water, wet ? 3 : 2, x, y);
    });
    return;
  }
  // The ceiling is old: a stream that runs for a while and leaves a little heap.
  if (what === 'dust') {
    // The rock shifts: a short fall of dust, broad and ragged, with a few pebbles in it.
    fx.act(46, (t) => {
      if (t < 30) fx.bits.spray(CRUMBS, 2, x, y);
      if (t === 8 || t === 17 || t === 23) fx.bits.spray(PEBBLE, 1, x + fx.rr(-5, 5), y);
    });
    return;
  }
  const run = 96;
  const [light, mid, dark] = ['#fff0c0', '#ecc884', '#b8843e'];
  fx.act(run, (t) => {
    if (t > 12 && t < run - 6 && t % 4 === 0) fx.bits.spray(PAT[what], 1, x, y);
  }, (ctx, cx, cy, t) => {
    const top = Math.max(0, (t - run + 14) / 14) ** 2 * HIGH;
    const low = Math.min(1, t / 12) ** 2 * HIGH;
    const px = Math.round(x - cx) - 1;
    const py = Math.round(y - HIGH - cy);
    ctx.fillStyle = mid;
    ctx.fillRect(px, py + top, 2, low - top);
    ctx.fillStyle = light;
    for (let i = Math.floor(top); i < low; i++) if (((i - t * 3) & 7) < 3) ctx.fillRect(px + ((i >> 3) & 1), py + i, 1, 1);
  });
  fx.act(run + 150, null, (ctx, cx, cy, t) => {
    if (t < 12) return;
    const grow = Math.min(3, (t - 12) >> 4);
    const h = t > run + 100 ? Math.max(0, grow - ((t - run - 100) >> 4)) : grow;
    const px = Math.round(x - cx);
    const py = Math.round(y - cy);
    for (let j = 0; j <= h; j++) {
      const w = 2 + (h - j) * 2;
      ctx.fillStyle = j === 0 ? dark : j === h ? light : mid;
      ctx.fillRect(px - w, py - j + 1, w * 2, 1);
    }
  }, 'floor');
});

// ------------------------------------------------------------------ glints
// A short slanting gleam in the stone's own colour. (Upright white stars belong to finds and to Revelation.)
const GLEAM: Record<string, readonly [string, string]> = { ice: ['#f4ffff', '#a8d8f0'], ore: ['#ffe2a0', '#c08a4a'], rift: ['#f0d8ff', '#a86ae0'], crystal: ['#d8f8ff', '#7fc4e8'] };
for (const [id, [light, dim]] of Object.entries(GLEAM)) defineFx(`world:glint_${id}`, 5, 5, 4, (p, f) => {
  const at = [0, 1, 2, 3][f]!;
  p.px(3 - at + 1, at, light);
  if (f < 3) p.px(3 - at, at + 1, f === 1 ? light : dim);
  if (f > 0) p.px(5 - at, at - 1, dim);
});
always((fx, g) => {
  const s = sight(g);
  if (!s.life.glints || s.glints.length === 0 || fx.now % 92 !== 0) return;
  const c = pick(s.glints, fx.r());
  if (!c) return;
  const x = c.x + 8;
  const y = c.y + 8;
  // In the dark only what is lit can gleam.
  if (g.room?.dark && Math.hypot(x - fx.heroX, y - fx.heroY) > 40 && !g.actors.some((a) => a.type === 'torch' && a.d.lit === true && Math.hypot(a.x + 8 - x, a.y + 8 - y) < 34)) return;
  const what = /ice|icicle/.test(c.id) ? 'ice' : /ore/.test(c.id) ? 'ore' : /rift/.test(c.id) ? 'rift' : 'crystal';
  fx.play(`world:glint_${what}`, x + fx.rr(-4, 4), y + fx.rr(-4, 3), { every: 4, layer: 'mid' });
});

// ------------------------------------------------------------------- trees
// A leaf is a little picture of its own: broadside, slanting, on edge.
interface Leaf { x: number; y: number; z: number; vx: number; t: number; seed: number; hue: number; lie: number; wide: number }
const leaves: Leaf[] = [];
let leafMap: unknown = null;
const HUE: readonly (readonly [string, string, string])[] = [['#d8f0a0', '#6fae4c', '#3c7340'], ['#ffe2a0', '#e09a3c', '#8f4f28'], ['#f4efd0', '#c8b884', '#8a7a52'], ['#d8fff6', '#4fc4b8', '#1a6670'], ['#c9a67a', '#7d6b4f', '#4a3a2c'], ['#9a7892', '#5d3f63', '#2c1c36']];
/** A leaf off a tree that an open gateway has made sick. */
const SICK = 5;
HUE.forEach(([light, mid, dark], i) => defineFx(`world:leaf${i}`, 5, 4, 4, (p, f) => {
  if (f === 0) { p.rect(1, 1, 3, 2, mid); p.px(1, 1, light); p.px(4, 2, dark); }
  if (f === 1) { p.rect(1, 1, 2, 1, light); p.rect(2, 2, 2, 1, mid); p.px(4, 3, dark); }
  if (f === 2) { p.rect(1, 2, 3, 1, mid); p.px(4, 2, dark); }
  if (f === 3) { p.rect(2, 1, 2, 1, mid); p.rect(1, 2, 2, 1, light); p.px(0, 3, dark); }
}));
function hueOf(id: string, region: string, byItself: boolean): number {
  if (/^oak/.test(id) || (byItself && region === 'woods')) return 1;
  if (/^dead/.test(id)) return 4;
  if (/^veil/.test(id)) return 3;
  return region === 'plains' || region === 'desert' ? 2 : 0;
}
function drop(fx: Fx, x: number, y: number, z: number, hue: number, wide: number): void {
  if (leaves.length < [6, 10, 16, 22][fx.level]!) leaves.push({ x, y, z, vx: fx.rr(0.02, 0.12), t: 0, seed: fx.rr(0, 6), hue, lie: 0, wide });
}
always((fx, g) => {
  if (leafMap !== g.map) {
    leafMap = g.map;
    leaves.length = 0;
  }
  for (let i = 0; i < leaves.length; i++) {
    const l = leaves[i]!;
    l.t++;
    if (l.z > 0) {
      // Fast on edge, slow broadside: it rocks down.
      l.z -= 0.3 + 0.36 * Math.abs(Math.sin(l.t * 0.05 + l.seed));
      l.x += l.vx + windAt(l.x, l.y) * 0.3;
      if (l.z <= 0) l.lie = fx.ground(l.x, l.y) === 0 ? 70 : 1;
    } else if (--l.lie <= 0) leaves.splice(i--, 1);
  }
});
const drawLeaves = (down: boolean) => (ctx: CanvasRenderingContext2D, cx: number, cy: number, fx: Fx): void => {
  for (const l of leaves) {
    if (l.z <= 0 !== down) continue;
    const a = l.t * 0.05 + l.seed;
    fx.cell(ctx, `world:leaf${l.hue}`, down ? 2 : Math.floor(a / 0.8) & 3, l.x + (down ? 0 : Math.sin(a) * l.wide), l.y - Math.max(0, l.z), 0, down && l.lie < 16 ? 2 : 0, cx, cy);
  }
};
paint('floor', drawLeaves(true));
paint('over', drawLeaves(false));

/** The crown and the trunk of a tree shiver: its cells are drawn once more, a pixel to one side. */
function shiver(fx: Fx, g: Game, c: Cell): void {
  const top = getTileId(g.map, 'foreground', c.tx, c.ty - 1);
  const crown = top !== null && /canopy/.test(top) ? top : null;
  const side = (t: number): number => (t < 6 ? (t >> 1) & 1 ? -1 : 1 : 0);
  const tree = treeAt(g.map, c.tx, c.ty);
  if (tree && !tree.wet) {
    // (its own picture, both halves of it, and what is sick on it moves with it)
    const cut = 16 - tree.dy, x = c.x + tree.dx - TREE_X;
    const half = (top: boolean) => (ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number): void => {
      const o = side(t), h = top ? cut : TREE_H - cut, y = top ? c.y - cut : c.y;
      if (o === 0) return;
      ctx.drawImage(tree.image, 0, top ? 0 : cut, TREE_W, h, Math.round(x - cx) + o, Math.round(y - cy), TREE_W, h);
      rot.shiver(ctx, cx, cy, x, y, TREE_W, h, o, top);
    };
    fx.act(8, null, half(false), 'floor');
    if (tree.tall) fx.act(8, null, half(true), 'over');
    return;
  }
  const cell = (id: string, y: number, top: boolean) => (ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number): void => {
    const o = side(t);
    if (o === 0) return;
    drawTile(ctx, id, 0, Math.round(c.x - cx) + o, Math.round(y - cy), TILE);
    rot.shiver(ctx, cx, cy, c.x, y, TILE, TILE, o, top);
  };
  fx.act(8, null, cell(c.id, c.y, false), 'floor');
  if (crown) fx.act(8, null, cell(crown, c.y - TILE, true), 'over');
}

// Snow on a branch comes down as one heavy lump, and the branch it leaves is dark.
defineFx('world:clump', 11, 8, 2, (p, f) => {
  p.rect(2, 0, 7, 1, '#ffffff');
  p.rect(1, 1, 9, 3, '#ffffff');
  p.rect(f, 3, 11 - f * 2, 2, '#ffffff');
  p.rect(1, 5, 9, 1, '#c4d8ea');
  p.rect(2, 6, 7, 1, '#8fb0cc');
  if (f) p.rect(4, 7, 3, 1, '#8fb0cc');
});
defineFx('world:bough', 12, 7, 1, (p) => {
  p.rect(3, 0, 6, 2, '#2f5f4a');
  p.rect(1, 2, 10, 2, '#24513a');
  p.rect(2, 4, 8, 2, '#1c4032');
  for (const [x, y] of [[4, 1], [8, 3], [3, 3], [6, 5]] as const) p.px(x, y, '#5f9478');
});
const BURST: Spray = { ramp: ramp('#ffffff', '#ffffff', '#cfe0ee', '#94b4d0'), shape: 'puff', speed: [20, 52], up: [24, 54], grav: 190, life: [22, 36], size: [3, 1], land: 'die' };
function unload(fx: Fx, c: Cell): void {
  const x = c.x + 9;
  const top = c.y - 7;
  const floor = c.y + 21;
  fx.act(240, null, (ctx, cx, cy, t) => fx.cell(ctx, 'world:bough', 0, x, top + 1, 0, t > 190 ? Math.floor((t - 190) / 10) : 0, cx, cy), 'over');
  fx.act(19, (t) => {
    if (t < 18) return;
    fx.bits.spray(BURST, fx.many(12), x, floor);
    fx.ring(x, floor, 3, 13, 16, SNOWRING, { flat: 0.45, thick: 2, layer: 'floor' });
  }, (ctx, cx, cy, t) => {
    // Slides first, then falls.
    const k = t < 6 ? t * 0.6 : 3.6 + (t - 6) ** 2 * 0.18;
    fx.cell(ctx, 'world:clump', t > 5 ? 1 : 0, x, Math.min(floor - 3, top + k), 0, 0, cx, cy);
  }, 'over');
}
const SNOWRING = ramp('#ffffff', '#cfe0ee', '#94b4d0');

/** Leaves out of this tree (snow, if it carries any). */
function shake(fx: Fx, g: Game, c: Cell, region: string, n: number): void {
  shiver(fx, g, c);
  if (/^snow_/.test(c.id)) {
    unload(fx, c);
    return;
  }
  const hue = rot.ails(g, c.tx, c.ty) ? SICK : hueOf(c.id, region, false);
  for (let i = 0; i < n; i++) fx.later(Math.floor(i * 2.5), () => drop(fx, c.x + (i % 2 ? fx.rr(12, 24) : fx.rr(-8, 4)), c.y + fx.rr(18, 26), fx.rr(12, 26), hue, 4));
}
on('tap', (e, fx, g) => {
  const s = sight(g);
  for (const c of s.trees) if (e.x >= c.x - 3 && e.x < c.x + 19 && e.y >= c.y - 5 && e.y < c.y + 21) {
    shake(fx, g, c, s.region, 8);
    return;
  }
});
on('slam', (e, fx, g) => {
  const s = sight(g);
  let n = 0;
  for (const c of s.trees) if (n < 6 && Math.hypot(c.x - e.x, c.y - e.y) < 100) n++, shake(fx, g, c, s.region, 2);
});
// One leaf lets go by itself, now and then.
always((fx, g) => {
  const s = sight(g);
  const every = s.life.leaves;
  if (!every || fx.now % every !== 0) return;
  const c = pick(s.trees, fx.r());
  if (c) drop(fx, c.x + 8 + fx.rr(-6, 6), c.y + 22 + fx.rr(0, 8), fx.rr(26, 34), rot.ails(g, c.tx, c.ty) ? SICK : hueOf(c.id, s.region, true), 7);
  else if (!s.out) {
    const o = pick(s.open, fx.r());
    if (o) drop(fx, o.x + 8, o.y + 8, 60, 0, 7);
  }
});

// ------------------------------------------------------------- the wind hall
// d04 breathes through its grates: dust runs out over the floor in front of
// them, fast at first, and the air of a slit in the wall can be seen.
paint('floor', (ctx, cx, cy, fx, g) => {
  const s = sight(g);
  if (s.region !== 'd04' || g.room?.dark) return;
  for (const c of s.vents) {
    if (!inView(c, cx, cy)) continue;
    // Three breaths, one after the other, and a rest.
    const t = (fx.now + Math.floor(c.h * 600)) % 240;
    if (t > 150) continue;
    const wall = c.id !== 'floor_grate';
    const rays = fx.level > 1 ? 9 : 6;
    for (let i = 0; i < rays * 3; i++) {
      const k = (t - Math.floor(i / rays) * 44 - ((i * 5) % 9)) / 48;
      if (k < 0 || k > 1) continue;
      const far = (1 - (1 - k) * (1 - k)) * (wall ? 46 : 30);
      const n = (i % rays) / rays;
      const a = wall ? Math.PI / 2 + (n + 0.5 / rays - 0.5) * 1.2 : (n + (i >= rays ? 0.05 : 0)) * Math.PI * 2;
      const x = c.x + 8 + Math.cos(a) * far + (wall ? 0 : Math.cos(a) * 6);
      const y = c.y + (wall ? 15 : 8) + Math.sin(a) * far * (wall ? 1 : 0.6);
      if (fx.ground(x, y) !== 0) continue;
      const len = k < 0.4 ? 5 : k < 0.75 ? 3 : 1;
      ctx.fillStyle = k < 0.5 ? '#f0f6fc' : '#b4c4d8';
      // (Drawn along the way it goes.)
      for (let j = 0; j < len; j++) ctx.fillRect(Math.round(x - Math.cos(a) * j - cx), Math.round(y - Math.sin(a) * j - cy), 1, 1);
    }
  }
});
