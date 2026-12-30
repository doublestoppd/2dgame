// Grass and reeds answer whoever walks through them. Deep grass parts around
// the legs and stays trodden for a moment behind him; blades lie down in rows
// when the wind, a blow or a spell goes over; single plants lean and swing
// back (their cells are laid down again in slices, sheared from the root up).

import { TILE, VIEW_H, VIEW_W } from '../../../core/config';
import type { Game } from '../../../game/game';
import { breachSize } from '../../../game/opening';
import { always, on, paint, type Fx } from '../core';
import { ramp } from '../palette';
import type { Spray } from '../particles';
import { defineFx, fxImage } from '../sprites';
import { type Cell, inView, IS, kindAt, nearby, sight, type Sight } from './scan';
import { frontAt, pushes, windAt, windy } from './wind';

interface Mover { x: number; y: number; w: number; hero: boolean }
const movers: Mover[] = [];
/** The breach, while it is open. */
export let breach: { x: number; y: number; size: number } | null = null;
let breachMap: unknown = null;
let breachAt: { x: number; y: number } | null = null;

always((fx, g) => {
  movers.length = 0;
  // (Lower quality: only the hero and the dog, then the hero alone.)
  const most = [1, 2, 5, 8][fx.level]!;
  const add = (x: number, y: number, w: number, hero = false): void => {
    if (movers.length < most) movers.push({ x, y, w, hero });
  };
  const p = g.p;
  if (!p.hidden && !p.dead && !p.hop && !p.swim) add(p.x + 5, p.y + 6, 10, true);
  if (g.dog) add(g.dog.x + 6, g.dog.y + 5, 10);
  for (const a of nearby(g)) {
    if ((a.type !== 'enemy' && a.type !== 'npc') || a.off || a.dead || a.remove || a.d.hid === true || a.def?.flying || a.def?.swims) continue;
    if (a.x < g.cam.x - 12 || a.x > g.cam.x + 172 || a.y < g.cam.y - 12 || a.y > g.cam.y + 156) continue;
    add(a.x + a.w / 2, a.y + a.h - 2, a.w);
  }
  if (breachMap !== g.map) {
    breachMap = g.map;
    const e = g.map.entities.find((o) => o.id === 'to_veil');
    breachAt = e ? { x: e.x * TILE + 8, y: e.y * TILE + 4 } : null;
  }
  const size = g.map.properties.world === true && breachAt ? breachSize(g) : 0;
  breach = size > 0 && breachAt ? { ...breachAt, size } : null;
});

/** How far a plant rooted here leans, in pixels to the right. */
function lean(x: number, y: number): number {
  let d = windAt(x, y) * 3;
  for (const m of movers) {
    const dx = x - m.x;
    if (Math.abs(dx) < 13 && Math.abs(y - m.y) < 9) d += (dx >= 0 ? 1 : -1) * (1 - Math.abs(dx) / 14) * 4;
  }
  for (const p of pushes) {
    const dx = x - p.x;
    const far = Math.hypot(dx, (y - p.y) * 1.3) / p.r;
    if (far >= 1) continue;
    d += (p.dx !== 0 ? p.dx : dx >= 0 ? 1 : -1) * p.power * (1 - far * 0.6) * Math.cos(p.t * 0.33) * Math.exp(-p.t / 15);
  }
  // Everything near the breach leans towards it.
  if (breach) {
    const far = Math.hypot(x - breach.x, y - breach.y);
    if (far < 76) d += Math.sign(breach.x - x) * Math.min(1, breach.size) * 3 * (1 - far / 90);
  }
  return Math.max(-4, Math.min(4, Math.round(d)));
}
// (On the lower steps of quality deep grass only glints in the wind, see combed.)
const blown = (c: Cell): boolean => windAt(c.x, c.y + 8) > 0.15 || windAt(c.x + 16, c.y + 8) > 0.15;
/** Is anything near enough to this cell to move it? */
function touched(c: Cell): boolean {
  const x = c.x + 8;
  const y = c.y + 8;
  if (breach && Math.abs(x - breach.x) < 90 && Math.abs(y - breach.y) < 90) return true;
  for (const m of movers) if (Math.abs(x - m.x) < (m.hero ? 21 : 17) && Math.abs(y - m.y) < (m.hero ? 17 : 13)) return true;
  for (const p of pushes) if (Math.abs(x - p.x) < p.r + 9 && Math.abs(y - p.y) < p.r + 9) return true;
  return false;
}

const SLICES = [[0, 4, 1], [4, 4, 0.7], [8, 4, 0.35]] as const;
// What a plant looks like at rest, once per cell in view. (Reading the picture
// back every frame would cost more than all the grass.) Taken again now and
// then, and whenever the lists of cells are new. A cell cut by the edge of the
// picture stands still: there is only half of it to keep.
const PER_ROW = 16;
const AGAIN = 40;
let still: CanvasRenderingContext2D | null = null;
const slot = new Map<string, number>();
let stillT = 0;
const moving: { c: Cell; at: number }[] = [];
/** What a scene has laid on the ground: a plant's picture at rest has it in it, so a new one is due when it goes or changes. */
const laidNow = (g: Game): string => {
  let on = '';
  for (const a of g.actors) if (a.type === 'prop' && a.layer === 'floor') on += `${a.sprite}@${a.x},${a.y} `;
  return on;
};
let lying = '';

/** Which cells move now, and where their picture at rest is kept. */
function gather(ctx: CanvasRenderingContext2D, fx: Fx, g: Game, s: Sight, cx: number, cy: number): void {
  moving.length = 0;
  const on = laidNow(g);
  if (s.stamp !== stamp || on !== lying || fx.now - stillT > AGAIN || fx.now < stillT) {
    stamp = s.stamp;
    lying = on;
    stillT = fx.now;
    slot.clear();
  }
  const blows = windy() && fx.level > 1;
  for (const c of s.plants) {
    if (!inView(c, cx, cy) || (!touched(c) && !(blows && blown(c)))) continue;
    const k = `${c.tx},${c.ty}`;
    let at = slot.get(k);
    if (at === undefined) {
      const x = Math.round(c.x - cx);
      const y = Math.round(c.y - cy);
      if (x < 0 || y < 0 || x > VIEW_W - TILE || y > VIEW_H - TILE || slot.size >= PER_ROW * PER_ROW) continue;
      slot.set(k, (at = slot.size));
      if (!still) {
        still = document.createElement('canvas').getContext('2d')!;
        still.canvas.width = still.canvas.height = PER_ROW * TILE;
        still.globalCompositeOperation = 'copy';
      }
      still.save();
      still.beginPath();
      const ax = (at % PER_ROW) * TILE;
      const ay = Math.floor(at / PER_ROW) * TILE;
      still.rect(ax, ay, TILE, TILE);
      still.clip();
      still.drawImage(ctx.canvas, x, y, TILE, TILE, ax, ay, TILE, TILE);
      still.restore();
    }
    moving.push({ c, at });
  }
}
let stamp = -1;

paint('floor', (ctx, cx, cy, fx, g) => {
  const s = sight(g);
  // All pictures at rest are taken before the first plant is moved.
  gather(ctx, fx, g, s, cx, cy);
  const ox = Math.round(-cx);
  const oy = Math.round(-cy);
  for (const { c, at } of moving) {
    const d = lean(c.x + 8, c.y + 13);
    if (d === 0) continue;
    for (const [top, h, k] of SLICES) {
      const o = Math.round(d * k);
      if (o !== 0) ctx.drawImage(still!.canvas, (at % PER_ROW) * TILE, Math.floor(at / PER_ROW) * TILE + top, 16, h, c.x + ox + o, c.y + oy + top, 16, h);
    }
  }
  if (s.meadow.length > 0) trodden(ctx, cx, cy, fx, s);
  const calm = !windy() && breach === null && !pushes.some((p) => p.r >= 16);
  if (calm || !s.out) return;
  combed(ctx, s.meadow, cx, cy, fx, true);
  if (fx.level > 0) combed(ctx, s.turf, cx, cy, fx, false);
});

// ------------------------------------------------------- the way he came
// Three states of a trodden spot: blades lie outward from a dark hollow, are half up again, only the tips still lean.
defineFx('world:trod', 18, 10, 3, (p, f) => {
  const [root, blade, tip] = ['#3c7340', '#5f9a4a', '#d3e894'];
  if (f < 2) for (let y = 3; y < 8; y++) {
    const w = (f === 0 ? [3, 5, 6, 5, 3] : [0, 2, 4, 3, 0])[y - 3]!;
    if (w > 0) p.rect(9 - w, y, w * 2, 1, root);
  }
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const y = 1 + i * 2 + (side > 0 ? 1 : 0);
    const len = [[4, 6, 3, 5], [3, 4, 2, 3], [2, 2, 0, 2]][f]![side < 0 ? i : 3 - i]!;
    const from = f === 0 ? 3 : 4;
    for (let j = 0; j < len; j++) {
      const x = side < 0 ? 8 - from - j : 9 + from + j;
      p.px(x, y - (j < len - 2 && f > 0 ? 1 : 0) + (f === 0 && j > 2 ? 1 : 0), j >= len - 2 ? tip : blade);
    }
  }
});
interface Trod { x: number; y: number; t: number }
const trail: Trod[] = [];
let lastX = 0;
let lastY = 0;
const STAYS = 46;
always((fx, g) => {
  while (trail.length > 0 && fx.now - trail[0]!.t > STAYS) trail.shift();
  if (trail.length > 0 && trail[0]!.t > fx.now) trail.length = 0;
  const m = movers[0];
  if (!m || !m.hero) return;
  if (Math.hypot(m.x - lastX, m.y - lastY) < 5) return;
  lastX = m.x;
  lastY = m.y;
  if (kindAt(sight(g), m.x, m.y) & IS.meadow) trail.push({ x: m.x, y: m.y, t: fx.now });
});
function trodden(ctx: CanvasRenderingContext2D, cx: number, cy: number, fx: Fx, s: Sight): void {
  const spot = (x: number, y: number, f: number): void => {
    // (Each half only where there is grass: no blades on the wall beside it.)
    const x0 = Math.round(x - cx) - 9;
    const y0 = Math.round(y - cy) - 5;
    const img = fxImage('world:trod', f);
    if (!img) return;
    for (let half = 0; half < 2; half++) if (kindAt(s, x + (half ? 6 : -6), y) & IS.meadow) ctx.drawImage(img, half * 9, 0, 9, 10, x0 + half * 9, y0, 9, 10);
  };
  for (const t of trail) {
    const k = (fx.now - t.t) / STAYS;
    spot(t.x, t.y, k < 0.45 ? 0 : k < 0.75 ? 1 : 2);
  }
  for (const m of movers) if (kindAt(s, m.x, m.y) & IS.meadow) spot(m.x, m.y, 0);
}

/** Blades that lie down: the light side of them shows. A gust is a wave of these, thickest at its front. */
const BLADE: Record<string, readonly [string, string]> = { grass: ['#cfe090', '#86b050'], grass_flowers: ['#cfe090', '#86b050'], plains: ['#f4f0ba', '#a8a85c'], highland: ['#d5d0c0', '#7d786c'], tallgrass: ['#e2f2a4', '#3c7340'] };
/** Which way, and how hard, the blades at a point are laid: the wind, a blow or a spell, the breach. */
function laid(x: number, y: number): number {
  let w = windAt(x, y);
  for (const p of pushes) {
    if (p.r < 16 || p.t > 26) continue;
    const dx = x - p.x;
    if (Math.abs(dx) >= p.r || Math.hypot(dx, (y - p.y) * 1.3) >= p.r) continue;
    // Flat for twenty frames, then up again.
    const k = p.t < 20 ? 1 : 0.5;
    w = (p.dx !== 0 ? Math.sign(p.dx) : dx >= 0 ? 1 : -1) * k * Math.min(1.2, p.power / 3);
  }
  if (breach) {
    const far = Math.hypot(x - breach.x, (y - breach.y) * 1.3);
    if (far > 16 && far < 70) w = Math.sign(breach.x - x) * Math.min(1, breach.size) * (0.5 + 0.4 * Math.sin(far * 0.12 + breathing * 0.07));
  }
  return w;
}
let breathing = 0;
function combed(ctx: CanvasRenderingContext2D, cells: readonly Cell[], cx: number, cy: number, fx: Fx, deep: boolean): void {
  breathing = fx.now;
  const most = fx.level > 1 ? 4 : 2;
  for (const c of cells) {
    if (!inView(c, cx, cy)) continue;
    // Nothing moves here? (Asked once for the whole cell, cheapest first.)
    const tear = breach !== null && Math.abs(c.x + 8 - breach.x) < 78 && Math.abs(c.y + 8 - breach.y) < 62;
    if (!tear && windAt(c.x, c.y + 14) === 0 && windAt(c.x + 15, c.y + 2) === 0 && !pushes.some((p) => p.r >= 16 && Math.abs(c.x + 8 - p.x) < p.r + 8 && Math.abs(c.y + 8 - p.y) < p.r + 8)) continue;
    const n = Math.min(most, (deep && !tear ? 3 : 2) + (frontAt(c.x + 8, c.y + 8) ? 2 : 0));
    const [light, dark] = BLADE[c.id] ?? BLADE.grass!;
    for (let i = 0; i < n; i++) {
      const x = c.x + ((c.h * 97 + i * 9) % 13);
      const y = c.y + ((c.h * 61 + i * 5) % 13) + 2;
      const w = laid(x, y);
      const f = Math.abs(w);
      if (f < 0.25) continue;
      const px = Math.round(x - cx);
      const py = Math.round(y - cy);
      const to = w > 0 ? 1 : -1;
      const len = f > 0.75 ? 5 : 3;
      ctx.fillStyle = dark;
      ctx.fillRect(px, py + 1, 1, 1);
      if (deep && f > 0.75) ctx.fillRect(to > 0 ? px + 1 : px - 4, py + 1, 4, 1);
      ctx.fillStyle = light;
      if (f > 0.75) ctx.fillRect(to > 0 ? px + 1 : px - len, py, len, 1);
      else {
        ctx.fillRect(px, py - 1, 1, 1);
        ctx.fillRect(to > 0 ? px + 1 : px - 2, py - 2, 2, 1);
      }
    }
  }
}

// ------------------------------------------------------- feet in the grass
for (const [name, dark, mid, light] of [['grass', '#3c7340', '#5f9a4a', '#cfe090'], ['reed', '#2b4034', '#5f8a4e', '#c2d98a']] as const) {
  defineFx(`world:${name}`, 18, name === 'reed' ? 11 : 9, 3, (p, f) => {
    const h = p.h;
    p.rect(4, h - 2, 10, 1, dark);
    for (let i = 0; i < 8; i++) {
      const x = 2 + i * 2;
      const tall = h - 1 - ((i * 5) % 4) - (i === 0 || i === 7 ? 1 : 0);
      const out = (i < 4 ? -1 : 1) * (i === 0 || i === 7 ? 2 : 1) + (f - 1) * 2;
      for (let j = 0; j < tall; j++) {
        const px = x + Math.round((out * j * j) / (tall * tall));
        p.px(px, h - 1 - j, j >= tall - 1 ? light : j < 2 ? dark : mid);
        if (j < tall - 3) p.px(px + 1, h - 1 - j, i % 2 ? dark : mid);
      }
    }
  });
}
paint('mid', (ctx, cx, cy, fx, g) => {
  const s = sight(g);
  if (s.meadow.length === 0 && s.plants.length === 0) return;
  for (const m of movers) {
    const k = kindAt(s, m.x, m.y);
    const reeds = (k & IS.reeds) !== 0;
    if (!reeds && !(k & IS.meadow)) continue;
    // (Never over the hero when he stands in front of it.)
    if (!m.hero && movers[0]!.hero && movers[0]!.y > m.y && Math.abs(movers[0]!.x - m.x) < 16 && movers[0]!.y - m.y < 24) continue;
    // He is in it to the knee. (A creature shows more of itself than the hero does.)
    const lie = windAt(m.x, m.y) > 0.3 ? 2 : m.hero && g.p.moving && g.p.facing === 'left' ? 2 : m.hero && g.p.moving && g.p.facing === 'right' ? 0 : 1;
    fx.cell(ctx, reeds ? 'world:reed' : 'world:grass', lie, Math.round(m.x), Math.round(m.y) + (reeds ? -2 : -1) + (m.hero ? 0 : 3), 0, 0, cx, cy);
  }
});

/** Seeds and bits of blade, now and then, from deep grass. */
const SEEDS: Spray = { ramp: ramp('#f4efd0', '#cfe090', '#8db45c'), speed: [6, 26], up: [20, 44], grav: 90, drag: 0.4, life: [22, 38], sway: 1 };
on('step', (e, fx: Fx) => {
  if (e.mat === 'tallgrass' && e.who === 'hero' && fx.r() < 0.45) fx.bits.spray(SEEDS, 2, e.x, e.y - 5, e.dx, e.dy);
});
