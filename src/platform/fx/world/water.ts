// Water answers: rings where somebody wades, a wake behind a swimmer, the
// bank and whoever stands on it upside down along the shore, fish that dart
// off, glitter in the sun, bubbles in the mire.

import { PLAYER, TILE } from '../../../core/config';
import { cellIndex, getTileId, inBounds, TERRAIN } from '../../../core/mapFormat';
import type { Facing } from '../../../core/movement';
import type { Game } from '../../../game/game';
import { drawSprite, spriteSize } from '../../art';
import { isTree } from '../../art/trees';
import { isFallTile } from '../../art/water';
import { dogView } from '../../dogview';
import { drawLayer } from '../../renderer';
import { always, on, paint, type Fx } from '../core';
import { RAMPS, ramp, stuff } from '../palette';
import type { Spray } from '../particles';
import { defineFx } from '../sprites';
import { type Cell, inView, isWet, nearby, pick, sight } from './scan';
import { DROP } from './steps';

// ----------------------------------------------------- wading and swimming
const RING = ramp('#ffffff', '#cfeef0', '#9fd0de');
const small: Spray = { ...DROP, speed: [10, 26], up: [22, 40], size: [1, 1], life: [14, 20] };
on('step', (e, fx) => {
  if (e.mat !== 'shallow' && e.mat !== 'water' && e.mat !== 'poison') return;
  if (e.kind === 'swim' || e.who === 'dog') {
    // A wake: two short arms, left and right of the way he goes.
    fx.ring(e.x - e.dx * 5, e.y - e.dy * 4, 2, 8, 24, RING, { flat: 0.45, layer: 'floor' });
    if (e.who === 'hero') fx.bits.spray(small, 1, e.x - e.dx * 4 - e.dy * 5, e.y - e.dy * 3, -e.dx, -e.dy);
    return;
  }
  // Around both feet, and a second one a beat later.
  const r = e.mat === 'poison' ? stuff('poison') : RING;
  const wide = e.who === 'hero' ? 12 : 9;
  fx.ring(e.x, e.y + 1, 4, wide, 18, r, { flat: 0.42, layer: 'floor' });
  if (e.who === 'hero') fx.later(9, () => fx.ring(e.x, e.y + 1, 3, wide - 3, 14, r, { flat: 0.42, layer: 'floor' }));
  fx.bits.spray(small, 2, e.x, e.y, e.dx, e.dy);
});
// He stands in it, not on it: the water closes over his soles, with a bright line around his shins.
const WADE: Record<string, readonly [string, string, string]> = { pond: ['#4c6472', '#37505e', '#a8c4cc'], shallows: ['#75b8cd', '#5a9cba', '#e3ffff'], blackwater: ['#2c3a3a', '#1f2a2c', '#8fa89a'], poison: ['#7a4a90', '#5a3468', '#e8c8f0'], foam: ['#9fd0de', '#75b8cd', '#ffffff'], current: ['#5f9fc4', '#4a82ad', '#e3ffff'] };
for (const [id, [body, dark, light]] of Object.entries(WADE)) defineFx(`world:wade_${id}`, 14, 5, 2, (p, f) => {
  p.rect(2, 1, 10, 3, body);
  p.rect(3, 4, 8, 1, dark);
  p.rect(f ? 1 : 2, 1, 2, 1, light);
  p.rect(f ? 11 : 10, 1, 2, 1, light);
  p.rect(f ? 0 : 1, 2, 1, 1, light);
  p.rect(f ? 13 : 12, 2, 1, 1, light);
  p.rect(f ? 5 : 4, 1, 4, 1, light);
});
paint('mid', (ctx, cx, cy, fx, g) => {
  const p = g.p;
  if (p.hidden || p.dead || p.swim || p.hop || p.fallT > 0 || p.dodgeT > 0) return;
  const k = g.terrainAtPx(p.x + 5, p.y + 6);
  if (k !== TERRAIN.shallow && k !== TERRAIN.poison && k !== TERRAIN.current) return;
  const under = getTileId(g.map, 'ground', Math.floor((p.x + 5) / TILE), Math.floor((p.y + 6) / TILE)) ?? '';
  const id = k === TERRAIN.poison ? 'poison' : k === TERRAIN.current ? 'current' : under.endsWith('_pond') ? 'pond' : under;
  fx.cell(ctx, `world:wade_${WADE[id] ? id : 'shallows'}`, (fx.now >> 4) & 1, p.x + 5, p.y + 6.5, 0, 0, cx, cy);
});
/** In with a splash: a crown of drops, then two rings. */
defineFx('world:crown', 22, 16, 4, (p, f) => {
  const c = 11;
  const arc = (r: number, h: number, w: number, col: string): void => {
    for (let i = -r; i <= r; i++) {
      const k = Math.abs(i) / r;
      const tall = Math.round(h * (0.45 + 0.55 * k));
      if (f > 1 && (i + 40) % 3 === 0) continue;
      p.rect(c + i, 14 - tall, w, f > 1 ? Math.max(1, tall >> 1) : tall, col);
    }
  };
  if (f === 0) { arc(4, 6, 1, '#9fd0de'); arc(3, 5, 1, '#ffffff'); }
  if (f === 1) {
    // (Open in the middle, so that his hat is seen going down.)
    for (let i = -7; i <= 7; i++) if (Math.abs(i) > 2) p.rect(c + i, 14 - Math.abs(i) - 4, 1, Math.abs(i) + 4, '#9fd0de');
    for (const x of [-5, -4, 4, 5]) p.rect(c + x, 6, 1, 8, '#ffffff'); }
  if (f === 2) arc(8, 12, 1, '#e3ffff');
  if (f === 3) for (const [x, y] of [[2, 5], [19, 4], [5, 2], [16, 3]] as const) p.rect(x, y, 2, 2, '#cfeef0');
});
on(['swim', 'splash'], (e, fx) => {
  if (e.kind === 'current') {
    fx.ring(e.x, e.y, 2, 10, 20, RING, { flat: 0.5, layer: 'floor' });
    fx.spray(small, 5, e.x, e.y);
    return;
  }
  const big = e.who === 'hero' || e.kind === 'sink';
  if (big) fx.play('world:crown', e.x, e.y - 3, { every: 4 });
  fx.ring(e.x, e.y + 2, 3, big ? 16 : 9, 28, RING, { flat: 0.5, thick: big ? 3 : 1, layer: 'floor' });
  if (big) fx.ring(e.x, e.y + 2, 1, 10, 40, RING, { flat: 0.5, layer: 'floor' });
  fx.spray(DROP, big ? 7 : 3, e.x, e.y);
  scare(e.x, e.y, 60);
});
on('dry', (e, fx) => {
  // Out again: he drips.
  fx.spray(small, e.who === 'dog' ? 8 : 5, e.x, e.y - 6);
});
on('hopland', (e, fx, g) => {
  if (isWet(g.terrainAtPx(e.x, e.y))) fx.ring(e.x, e.y, 2, 12, 24, RING, { flat: 0.5, layer: 'floor' });
});

// ------------------------------------------------------------- reflections
const DEEP = [38, 84, 134] as const;
/** How far up the bank is looked at, and how much of it the water can show. */
const UP = TILE * 2;
const DOWN = TILE * 2;
const still = new Map<string, HTMLCanvasElement | null>();
/** The same by the cell itself, for as long as the view does not move on. */
const seen = new WeakMap<Cell, HTMLCanvasElement | null>();
const canvas = (w: number, h: number): CanvasRenderingContext2D => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.imageSmoothingEnabled = false;
  return x;
};
/** Turn what `c` shows (w x h) into its reflection, in place: the same picture, darker and bluer, and whole. */
function sink(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = `rgba(${DEEP.join()},0.5)`;
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'source-over';
}
/** The water sways it from side to side, two rows at a time; no row is ever left out. */
const ROWS = 2;
const swing = (fx: Fx, y: number): number => Math.round(Math.sin(fx.now * 0.05 + y * 0.55) * 1.1);
/** Open water at this cell: nothing stands in it, and it is not frozen. */
const open = (g: Game, tx: number, ty: number): boolean => {
  if (!inBounds(g.map, tx, ty)) return false;
  const i = cellIndex(g.map, tx, ty);
  return isWet(g.terrain(tx, ty)) && !g.ice.has(i) && !g.map.layers.objects[i];
};
const isWetGround = (id: string): boolean => /^(water|shallows|current|blackwater|poison)$/.test(id);
/** Water by its colour (bank, grass, snow and foam lie in front of a reflection). */
const blue = (d: Uint8ClampedArray, i: number): boolean => d[i + 3]! > 0 && d[i + 2]! > d[i]! + 4 && d[i + 2]! >= d[i + 1]! - 14 && d[i]! + d[i + 1]! + d[i + 2]! < 530;
/**
 * What stands on the bank above this water cell, upside down (null: nothing
 * does): with its whole outline, but without what stands further back, and on
 * as much of the water as lies free.
 */
function bank(g: Game, c: Cell): HTMLCanvasElement | null {
  const had = seen.get(c);
  if (had !== undefined) return had;
  const key = `${g.map.id}|${g.flagVer}|${c.tx}|${c.ty}`;
  let r = still.get(key);
  if (r === undefined) {
    if (still.size > 160) still.clear();
    still.set(key, (r = paintBank(g, c)));
  }
  seen.set(c, r);
  return r;
}
function paintBank(g: Game, c: Cell): HTMLCanvasElement | null {
  const m = g.map;
  const above = cellIndex(m, c.tx, c.ty - 1);
  if (!m.layers.objects[above] || m.collision[above] !== TERRAIN.solid || !open(g, c.tx, c.ty)) return null;
  const at = (layer: 'ground' | 'objects' | 'foreground', up: number): string => (c.ty >= up ? (getTileId(m, layer, c.tx, c.ty - up) ?? '') : '');
  const id = at('objects', 1);
  // (Falling water has no picture of itself, and a wheel that turns would leave a still one.)
  if (isFallTile(id) || id.startsWith('watermill_')) return null;
  const kin = (s: string): string => s.replace(/_\d\d$/, '');
  const tree = isTree(id);
  const same = !tree && kin(at('objects', 2)) === kin(id);
  const tall = tree || same || at('foreground', 2) !== '' ? TILE * 2 : TILE;
  const bathes = isWetGround(at('ground', 1));
  const up = canvas(TILE, UP);
  const high = { originX: c.x, originY: c.y - UP, scale: 1, width: TILE - 1, height: UP - 1 };
  drawLayer(up, m, 'objects', high, 0);
  drawLayer(up, m, 'foreground', high, 0);
  // The water with everything that already lies over it, one pixel wider on both sides for the swaying.
  const w = TILE + 2;
  const low = canvas(w, DOWN);
  const wide = { originX: c.x - 1, originY: c.y, scale: 1, width: w - 1, height: DOWN - 1 };
  drawLayer(low, m, 'ground', wide, 0);
  drawLayer(low, m, 'objects', wide, 0);
  drawLayer(low, m, 'foreground', wide, 0);
  const from = up.getImageData(0, 0, TILE, UP).data;
  const under = low.getImageData(0, 0, w, DOWN).data;
  const o = canvas(TILE, DOWN);
  const out = o.createImageData(TILE, DOWN);
  const deep = open(g, c.tx, c.ty + 1) ? DOWN : TILE;
  let any = false;
  // (Foam round the foot of a thing in the water belongs to the water.)
  const solid = (x: number, j: number): boolean => {
    const a = ((UP - 1 - j) * TILE + x) * 4;
    return from[a + 3]! > 120 && !(bathes && j < 9 && from[a + 2]! > from[a]! + 24 && from[a + 1]! > from[a]! + 12);
  };
  const row = (j: number): boolean => Array.from({ length: TILE }, (_, x) => solid(x, j)).some(Boolean);
  // A cliff or a house front has no top to show: the water under it stays plain.
  if (same && Array.from({ length: TILE }, (_, x) => solid(x, tall - 1) && solid(x, tall - 4)).filter(Boolean).length > 11) return null;
  // What ends well above the edge of its tile hangs from there, not from the edge.
  let foot = 0;
  while (foot < TILE && !row(foot)) foot++;
  const lift = foot >= 6 ? foot * 2 : 0;
  for (let x = 0; x < TILE; x++) {
    for (let j = 0; j < Math.min(tall - lift, deep); j++) {
      if (!solid(x, j + lift)) continue;
      const u = (j * w + x + 1) * 4;
      if (!blue(under, u) || !blue(under, u - 4) || !blue(under, u + 4)) continue;
      const a = ((UP - 1 - j - lift) * TILE + x) * 4;
      const b = (j * TILE + x) * 4;
      for (let k = 0; k < 3; k++) out.data[b + k] = (from[a + k]! * 0.42 + under[u + k]! * 0.33 + DEEP[k]! * 0.25) | 0;
      out.data[b + 3] = 255;
      any = true;
    }
  }
  if (!any) return null;
  o.putImageData(out, 0, 0);
  return o.canvas;
}

const DIR: Record<Facing, number> = { down: 0, up: 1, left: 2, right: 3 };
const men = new Map<string, HTMLCanvasElement>();
/** Somebody at the water's edge: his picture hangs from his feet, broken by the ripples. */
function mirror(ctx: CanvasRenderingContext2D, g: Game, fx: Fx, sprite: string, frame: number, flip: boolean, x: number, bottom: number, cx: number, cy: number): void {
  const { w, h } = spriteSize(sprite);
  if (w > 32 || h > 32) return;
  const mx = x + w / 2;
  if (!isWet(g.terrainAtPx(mx, bottom + 4)) && !isWet(g.terrainAtPx(mx, bottom + 10))) return;
  const key = `${sprite}|${frame}|${flip}`;
  let pic = men.get(key);
  if (!pic) {
    if (men.size > 90) men.clear();
    const c = canvas(32, 32);
    c.setTransform(1, 0, 0, -1, 0, h);
    drawSprite(c, sprite, frame, 0, 0, { flip });
    c.setTransform(1, 0, 0, 1, 0, 0);
    sink(c, 32, 32);
    men.set(key, (pic = c.canvas));
  }
  const x0 = Math.round(x);
  const y0 = Math.round(bottom);
  for (let j = 0; j < h; j += ROWS) {
    const wave = j === 0 ? 0 : swing(fx, y0 + j);
    const ty = Math.floor((y0 + j + 1) / TILE);
    // (Cut where the water ends, to the pixel: from one tile's edge to the next.)
    for (let i = 0; i < w; ) {
      const tx = Math.floor((x0 + i) / TILE);
      const n = Math.min(w, (tx + 1) * TILE - x0) - i;
      if (open(g, tx, ty)) ctx.drawImage(pic, i, j, n, ROWS, Math.round(x0 - cx) + i + wave, Math.round(y0 - cy) + j, n, ROWS);
      i += n;
    }
  }
}
paint('floor', (ctx, cx, cy, fx, g) => {
  const s = sight(g);
  if (s.shore.length === 0) return;
  if (fx.level > 0 && s.out) {
    for (const c of s.shore) {
      if (!inView(c, cx, cy, TILE)) continue;
      const pic = bank(g, c);
      if (!pic) continue;
      const x = Math.round(c.x - cx);
      const y = Math.round(c.y - cy);
      if (!open(g, c.tx, c.ty)) continue;
      const deep = open(g, c.tx, c.ty + 1) ? DOWN : TILE;
      for (let j = 0; j < deep; j += ROWS) ctx.drawImage(pic, 0, j, TILE, ROWS, x + swing(fx, c.y + j), y + j, TILE, ROWS);
    }
  }
  const p = g.p;
  if (!p.hidden && !p.dead && !p.swim && !p.hop && p.fallT <= 0 && !isWet(g.terrainAtPx(p.x + 5, p.y + 6))) mirror(ctx, g, fx, p.dodgeT > 0 ? 'hero:roll' : 'hum:hero', DIR[p.facing] * 2 + (p.moving ? Math.floor(p.anim / PLAYER.animFrameTime) % 2 : 0), false, p.x - PLAYER.hitboxOffsetX, p.y - PLAYER.hitboxOffsetY + 16, cx, cy);
  const him = isWet(g.terrainAtPx((g.dog?.x ?? 0) + 6, (g.dog?.y ?? 0) + 4)) ? null : dogView(g);
  // (In the air his picture is as far below the ground as he is above it.)
  if (him) mirror(ctx, g, fx, him.id, him.frame, false, him.x, g.dog!.py * 2 + 16 - him.y - spriteSize(him.id).h, cx, cy);
  if (fx.level < 2) return;
  for (const a of nearby(g)) {
    if (a.type !== 'npc' || a.off || a.remove || a.sprite === '' || !fx.seen(a.x, a.y, 8)) continue;
    mirror(ctx, g, fx, a.sprite, DIR[a.facing] * 2 + (a.d.step ? Math.floor(g.time * 6) % 2 : 0), false, a.x + a.w / 2 - 8, a.y + a.h, cx, cy);
  }
});

// ----------------------------------------------------------------- glitter
paint('floor', (ctx, cx, cy, fx, g) => {
  const s = sight(g);
  if (!s.out || s.deep.length === 0 || s.region === 'marsh' || fx.level === 0) return;
  // Three strokes per cell, each lit for a moment in its own time.
  ctx.fillStyle = '#e3ffff';
  for (const c of s.deep) {
    if (!inView(c, cx, cy)) continue;
    const t = (fx.now + c.h * 900) % 300;
    if (t > 26) continue;
    const x = Math.round(c.x - cx) + 2 + Math.floor(c.h * 9);
    const y = Math.round(c.y - cy) + 2 + Math.floor(((c.h * 53) % 1) * 11);
    const w = t < 5 || t > 20 ? 1 : 3;
    ctx.fillRect(x - (w >> 1), y, w, 1);
    if (t > 8 && t < 17) ctx.fillRect(x + 4, y + 2, 2, 1);
  }
});

// -------------------------------------------------------------------- fish
defineFx('world:fish', 14, 7, 2, (p, f) => {
  const c = '#2b5480';
  p.ell(8, 3.5, 5, 2.5, c);
  p.rect(2, 3, 2, 1, c);
  if (f === 0) { p.rect(0, 1, 2, 2, c); p.rect(1, 3, 1, 2, c); } else { p.rect(0, 4, 2, 2, c); p.rect(1, 2, 1, 2, c); }
});
interface Fish { x: number; y: number; tx: number; ty: number; v: number; dir: number; rest: number }
const shoal: Fish[] = [];
let pond: unknown = null;
let pondAt = -1;
export function scare(x: number, y: number, r: number): void {
  for (const f of shoal) {
    if (Math.hypot(f.x - x, f.y - y) > r) continue;
    f.rest = 0;
    f.v = 1.7;
  }
}
on(['cast', 'slam'], (e) => scare(e.x, e.y, 70));
on('tap', (e) => scare(e.x, e.y, 40));
always((fx, g) => {
  const s = sight(g);
  const here = Math.round(g.cam.x / 40) * 1000 + Math.round(g.cam.y / 40);
  if (pond !== g.map || pondAt !== here) {
    if (pond !== g.map) shoal.length = 0;
    pond = g.map;
    pondAt = here;
    for (let i = 0; i < shoal.length; i++) if (!fx.seen(shoal[i]!.x, shoal[i]!.y, 40)) shoal.splice(i--, 1);
    const want = s.deep.length > 45 ? 3 : s.deep.length > 18 ? 2 : s.deep.length > 7 ? 1 : 0;
    while (shoal.length < want) {
      const c = pick(s.deep, fx.r())!;
      shoal.push({ x: c.x + 8, y: c.y + 8, tx: c.x + 8, ty: c.y + 8, v: 0.25, dir: 0, rest: fx.rr(0, 90) });
    }
  }
  for (const f of shoal) {
    if (Math.hypot(f.x - fx.heroX, f.y - fx.heroY) < 26 && f.v < 1) scare(f.x, f.y, 4);
    if (f.rest > 0) {
      f.rest--;
      continue;
    }
    const dx = f.tx - f.x;
    const dy = f.ty - f.y;
    const far = Math.hypot(dx, dy);
    if (far < 1.5) {
      // Along one row or column at a time, through deep water only.
      const flee = f.v > 0.6;
      const ways = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).filter(([x, y]) => g.terrainAtPx(f.x + x * TILE, f.y + y * TILE) === TERRAIN.deep);
      const away = flee ? ways.filter(([x, y]) => x * (f.x - fx.heroX) + y * (f.y - fx.heroY) > 0) : ways;
      const w = pick(away.length > 0 ? away : ways, fx.r());
      f.v = flee ? Math.max(0.25, f.v - 0.35) : 0.25;
      if (!w) {
        f.rest = 60;
        continue;
      }
      f.tx = f.x + w[0] * TILE;
      f.ty = f.y + w[1] * TILE;
      f.dir = w[0] > 0 ? 0 : w[0] < 0 ? 2 : w[1] > 0 ? 1 : 3;
      if (!flee && fx.r() < 0.35) f.rest = fx.rr(40, 160);
      if (!flee && fx.r() < 0.05) fx.ring(f.x, f.y, 1, 8, 34, RING, { flat: 0.5, layer: 'floor' });
      continue;
    }
    f.x += (dx / far) * Math.min(far, f.v);
    f.y += (dy / far) * Math.min(far, f.v);
  }
});
paint('floor', (ctx, cx, cy, fx) => {
  for (const f of shoal) if (fx.ground(f.x, f.y) === 2) fx.cell(ctx, 'world:fish', (fx.now >> (f.v > 0.6 ? 1 : 4)) & 1, f.x, f.y, f.dir, 0, cx, cy);
});

// ------------------------------------------------------- mire, lava, falls
function bubble(id: string, dark: string, mid: string, light: string): void {
  // It swells, stands a while with a bright rim, bursts into a ring.
  defineFx(id, 13, 11, 9, (p, f) => {
    if (f < 6) {
      const r = [1.6, 2.6, 3.6, 4.3, 4.3, 4.5][f]!;
      p.ell(6.5, 6, r + 1, r * 0.85 + 0.9, dark);
      p.ell(6.5, 5.8, r, r * 0.82, light);
      p.ell(6.5, 6.4, r - 0.8, r * 0.7 - 0.4, mid);
      if (f > 1) p.rect(4, 3, 2, 1, '#ffffff');
    } else {
      const w = [5, 6, 6][f - 6]!;
      for (let a = 0; a < 24; a++) if (f < 8 || a % 3 === 0) p.px(Math.round(6 + Math.cos((a / 24) * 6.283) * w), Math.round(6 + Math.sin((a / 24) * 6.283) * w * 0.55), f === 6 ? light : mid);
      if (f === 6) for (const [x, y] of [[2, 1], [10, 1], [6, 0]] as const) p.px(x, y, light);
    }
  });
}
bubble('world:bog', '#1a201c', '#5f7f52', '#d2e8a4');
bubble('world:bane', '#3a2048', '#a86ab8', '#f0d0f8');
bubble('world:melt', '#a83a24', '#f1a64e', '#fff2c8');
const SPIT: Spray = { ramp: RAMPS.ember, speed: [6, 18], up: [40, 74], grav: 170, life: [24, 38], size: [2, 1], land: 'die', layer: 'over' };
always((fx, g) => {
  const s = sight(g);
  const c = s.bubbling.length > 0 && fx.now % 22 === 0 && fx.r() < Math.min(0.85, 0.08 * s.bubbling.length) ? pick(s.bubbling, fx.r()) : null;
  if (c) fx.play(c.id === 'poison' ? 'world:bane' : 'world:bog', c.x + fx.rr(4, 12), c.y + fx.rr(5, 12), { every: 6, layer: 'floor' });
  const l = s.lava.length > 0 && fx.r() < Math.min(0.05, 0.004 * s.lava.length) ? pick(s.lava, fx.r()) : null;
  if (l) {
    const x = l.x + fx.rr(4, 12);
    const y = l.y + fx.rr(5, 12);
    fx.play('world:melt', x, y, { every: 6, layer: 'floor' });
    fx.later(36, () => {
      fx.bits.spray(SPIT, 3, x, y);
      fx.light(x, y, 24, 10, '#ff9a4a', 16);
    });
  }
  // A thin fall in a cave only sheds drops.
  const f = s.falls.length > 0 && fx.now % 9 === 0 ? pick(s.falls, fx.r()) : null;
  if (f) fx.bits.spray(f.id === 'wall_waterfall' ? DRIP : SPUME, f.id === 'wall_waterfall' ? 1 : 2, f.x + (f.id === 'wall_waterfall' ? fx.rr(5, 11) : fx.rr(1, 15)), f.y + (f.id === 'wall_waterfall' ? 15 : 14));
});
const DRIP: Spray = { ...DROP, speed: [6, 16], up: [14, 28], size: [1, 1], life: [10, 16] };
const SPUME: Spray = { ramp: ramp('#ffffff', '#e3ffff', '#c3e6ea'), shape: 'puff', speed: [5, 16], up: [16, 34], grav: 60, drag: 0.4, life: [18, 30], size: [2, 1] };
// A big fall lands in a rolling band of foam: lumps that swell and sink, each in its own time, and mist drifting off them.
defineFx('world:foam', 9, 6, 4, (p, f) => {
  const [w, h] = ([[4, 2], [7, 4], [9, 5], [7, 3]] as const)[f]!;
  const x = (9 - w) >> 1;
  const y = 6 - h;
  p.rect(x + 1, y, w - 2, h, '#ffffff');
  p.rect(x, y + 1, w, Math.max(1, h - 1), '#ffffff');
  p.rect(x + 1, 5, w - 2, 1, '#b8dce8');
  if (h > 3) p.rect(x + w - 3, y + 1, 2, 1, '#dff2f6');
});
paint('mid', (ctx, cx, cy, fx, g) => {
  if (g.screens) return; // out of doors the fall is painted with its foam (src/platform/art/water.ts)
  for (const c of sight(g).falls) {
    if (c.id === 'wall_waterfall' || !inView(c, cx, cy)) continue;
    for (let i = 0; i < 4; i++) {
      const t = fx.now * 0.045 + ((c.h * 37 + i * 1.9) % 7);
      fx.cell(ctx, 'world:foam', Math.floor(t) & 3, c.x + 2 + i * 4 + Math.sin(t * 0.8) * 1.5, c.y + 17 + (i & 1) * 2, 0, 0, cx, cy);
    }
  }
});
