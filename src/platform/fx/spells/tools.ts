// What the spells share: bodies in one spell's colours, bodies in pieces, the
// order in which a wide thing is reached tile by tile.

import { TILE } from '../../../core/config';
import { spentAt } from '../../../game/behaviors';
import type { FxEvent } from '../../../game/fx/events';
import { FACE, type Game } from '../../../game/game';
import type { Actor } from '../../../game/types';
import { drawSprite, spriteSize } from '../../art';
import type { Fx } from '../core';
import type { Layer } from '../particles';
import type { Pix } from '../../art/draw';
import { BAYER, defineFx } from '../sprites';

/** The wand's tip for a spell cast from the middle of the hero. */
export const tipOf = (e: FxEvent): { x: number; y: number } => ({ x: e.x + e.dx * 10, y: e.y + e.dy * 8 - 3 });
export const gap = (e: FxEvent): number => Math.hypot(e.tx - e.x, e.ty - e.y);

// ------------------------------------------------------------- a body in other colours
const dyed = new Map<string, HTMLCanvasElement>();
/** One frame of a sprite with its light and dark taken from `inks` (light first): ice, char, the two worlds of Rift. */
export function dye(sprite: string, frame: number, flip: boolean, inks: readonly string[]): HTMLCanvasElement {
  const key = `${sprite}|${frame}|${flip}|${inks.join()}`;
  let c = dyed.get(key);
  if (c) return c;
  const { w, h } = spriteSize(sprite);
  c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  drawSprite(ctx, sprite, frame, 0, 0, { flip });
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const rgb = inks.map((k) => parseInt(k.slice(1), 16));
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3]! < 90) {
      d[i + 3] = 0;
      continue;
    }
    const lum = (d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11) / 255;
    const n = rgb[Math.max(0, Math.min(rgb.length - 1, Math.floor((1 - lum * 1.15) * rgb.length)))]!;
    d[i] = (n >> 16) & 255;
    d[i + 1] = (n >> 8) & 255;
    d[i + 2] = n & 255;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  if (dyed.size > 60) dyed.delete(dyed.keys().next().value!);
  dyed.set(key, c);
  return c;
}

// ------------------------------------------------------------------- a body in pieces
interface Bit { sx: number; sy: number; w: number; h: number; x: number; y: number; z: number; vx: number; vy: number; vz: number; end: number }
export interface Break {
  /** Pieces across and down. */
  cut: readonly [number, number];
  /** Pixels a second along (dx, dy), and to all sides. */
  along: number;
  around: number;
  up: readonly [number, number];
  grav?: number;
  life: number;
  delay?: number;
  layer?: Layer;
  /** How far above the ground it hangs. */
  over?: number;
}
/** `img`, standing with its top left at (x, y), flies apart; the pieces bounce once and are gone one by one. */
export function shatter(fx: Fx, img: HTMLCanvasElement, x: number, y: number, dx: number, dy: number, o: Break): void {
  const [nx, ny] = o.cut;
  const bits: Bit[] = [];
  const foot = y + img.height - 1 + (o.over ?? 0);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const sx = Math.round((i * img.width) / nx);
      const sy = Math.round((j * img.height) / ny);
      const w = Math.round(((i + 1) * img.width) / nx) - sx;
      const h = Math.round(((j + 1) * img.height) / ny) - sy;
      const a = Math.atan2((j + 0.5) / ny - 0.5, (i + 0.5) / nx - 0.5) + fx.rr(-0.4, 0.4);
      const v = o.around * fx.rr(0.6, 1.2);
      const g = o.along * fx.rr(0.5, 1.1);
      bits.push({ sx, sy, w, h, x: x + sx, y: foot, z: foot - y - sy - h + 1, vx: (Math.cos(a) * v + dx * g) / 60, vy: (Math.sin(a) * v * 0.5 + dy * g) / 60, vz: fx.rr(o.up[0], o.up[1]) / 60, end: o.life * fx.rr(0.6, 1) });
    }
  }
  const grav = (o.grav ?? 420) / 3600;
  const wait = o.delay ?? 0;
  fx.act(o.life + wait, (t) => {
    if (t < wait) return;
    for (const b of bits) {
      if (b.z <= 0 && b.vz <= 0) continue;
      b.x += b.vx;
      b.y += b.vy;
      b.vz -= grav;
      b.z += b.vz;
      if (b.z > 0) continue;
      b.z = 0;
      b.vz = b.vz < -1.2 ? -b.vz * 0.35 : 0;
      b.vx *= 0.5;
      b.vy *= 0.5;
    }
  }, (ctx, cx, cy, t0) => {
    const t = t0 - wait;
    if (t < 0) return;
    for (const b of bits) {
      if (t > b.end) continue;
      // Its last frames: only the middle of the piece is left.
      const s = t > b.end - 5 ? 1 : 0;
      if (b.w <= s * 2 || b.h <= s * 2) continue;
      ctx.drawImage(img, b.sx + s, b.sy + s, b.w - s * 2, b.h - s * 2, Math.round(b.x - cx) + s, Math.round(b.y - b.z - b.h - cy) + 1 + s, b.w - s * 2, b.h - s * 2);
    }
  }, o.layer ?? 'mid');
}

/** The moment each tile of a cleared thing goes (the same order as src/platform/gates.ts). */
export function tilesOf(fx: Fx, a: Actor, how: string): { x: number; y: number; at: number }[] {
  const list: { x: number; y: number; at: number }[] = [];
  for (let y = a.y; y < a.y + a.h; y += TILE) {
    for (let x = a.x; x < a.x + a.w; x += TILE) {
      const steps = (Math.abs(x + 8 - fx.heroX) + Math.abs(y + 8 - fx.heroY + 4) - 16) / TILE;
      list.push({ x: x + 8, y: y + 12, at: Math.max(0, Math.round(spentAt(how, steps) * 60)) });
    }
  }
  return list;
}
/** Do something for each tile as its turn comes. */
export function sweep(fx: Fx, a: Actor, how: string, fn: (x: number, y: number, n: number) => void): void {
  const list = tilesOf(fx, a, how);
  let last = 0;
  for (const t of list) last = Math.max(last, t.at);
  fx.act(last + 2, (t) => {
    list.forEach((s, n) => {
      if (s.at === t) fn(s.x, s.y, n);
    });
  });
}

// --------------------------------------------------------------- what is in the way
/** Which way the hero looks. (Things that refuse a spell do not say where it came from.) */
export const aimOf = (e: FxEvent, g: Game): { x: number; y: number } => (e.dx === 0 && e.dy === 0 ? FACE[g.p.facing] : { x: e.dx, y: e.dy });
/** How far a cast gets before a thing that did not give stops it: from the middle of the hero to its near side, or Infinity. */
export function stopAt(g: Game, e: FxEvent, far: number): number {
  for (let d = 7; d <= far; d += 1) {
    const x = e.x + e.dx * d;
    const y = e.y + e.dy * d;
    for (const a of g.actors) if (a.solid && !a.off && !a.dead && !a.remove && a.team !== 'enemy' && x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h) return d;
  }
  return Infinity;
}

/** The one sign all creatures share when a spell does nothing to them: they shake it off, and something on them catches the light. */
defineFx('unhurt', 7, 7, 4, (p, f) => {
  const r = [1, 3, 2, 1][f]!;
  for (let i = 0; i <= r; i++) for (const [x, y] of [[i, 0], [-i, 0], [0, i], [0, -i]] as const) p.px(3 + x, 3 + y, i < 2 ? '#ffffff' : '#fff2a8');
});
export function shrug(fx: Fx, a: Actor | null, wait = 0, up = 0): void {
  if (!a || a.dead) return;
  fx.pose(a, 11, (t) => ({ x: t < 2 ? 0 : t < 9 ? ((t >> 1) % 2 ? 1 : -1) : 0, y: t < 4 ? -up : 0, h: up > 0 && t > 3 && t < 7 ? -2 : 0 }), wait);
  fx.later(wait + 8, () => fx.play('unhurt', a.x + a.w / 2 - 4, a.y + a.h - 13, { every: 3, layer: 'over' }));
}

// ------------------------------------------------------------- a picture that comes
const partly = new Map<string, HTMLCanvasElement>();
/** Steps in which a sprite comes in out of the air. */
export const COME = 4;
/** One frame of a sprite with only a share of its pixels there (step 0 .. COME - 1: the last nearly whole). */
export function partOf(sprite: string, frame: number, step: number): HTMLCanvasElement {
  const key = `${sprite}|${frame}|${step}`;
  let c = partly.get(key);
  if (c) return c;
  const { w, h } = spriteSize(sprite);
  c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  drawSprite(ctx, sprite, frame, 0, 0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (BAYER[(y % 4) * 4 + (x % 4)]! >= ((step + 1) * 16) / (COME + 1)) ctx.clearRect(x, y, 1, 1);
  if (partly.size > 40) partly.delete(partly.keys().next().value!);
  partly.set(key, c);
  return c;
}

// ------------------------------------------------------------------ stars of impact
/** One arm of a star from (16, 16): `turn` in degrees (0 = along the blow), from `a` to `b` pixels, `w` wide at its root and pointed; `bend` curves it, `kink` breaks it. */
export function arm(p: Pix, turn: number, a: number, b: number, w: number, color: string, bend = 0, kink = 0): void {
  const r = (turn * Math.PI) / 180;
  for (let i = a; i <= b; i += 0.5) {
    const k = i / (b + 0.01);
    const off = bend * k * k + (kink ? Math.abs((((i / 5) % 2) + 2) % 2 - 1) * kink - kink / 2 : 0);
    const h = (w * (1 - k)) / 2;
    for (let o = -h; o <= h; o += 0.5) p.px(Math.round(16 + Math.cos(r) * i - Math.sin(r) * (off + o)), Math.round(16 + Math.sin(r) * i + Math.cos(r) * (off + o)), color);
  }
}
