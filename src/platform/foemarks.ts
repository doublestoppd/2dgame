// The marks on the floor before an attack: the shape that will hurt, with a red
// rim, filling up while the warning runs; when it is full, the blow falls.
// Dots, never a half-transparent glaze. Each picture is painted once and kept.
// (The red #ff3b2a is used for this and for nothing else in the whole game.)

import { VIEW_H, VIEW_W } from '../core/config';
import type { Game } from '../game/game';
import { deedsOf, marksOf } from '../game/foes/table';
import { within, type Shape } from '../game/foes/shapes';
import type { Actor } from '../game/types';

export const DANGER = '#ff3b2a';
const EDGE = '#7a1420';
/** Here nothing hurts: a lamp will hang, sand will lie. */
export const MILD = '#ffe08a';
/** In how many steps a mark fills. */
const STEPS = 6;
const MOST = 6;

interface Pic { c: HTMLCanvasElement; ox: number; oy: number }
const pics = new Map<string, Pic>();
const rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

function picture(s: Shape, step: number, color: string): Pic {
  // (Sizes in steps of 2 pixels, directions in 64: so that a mark that follows him needs few pictures.)
  const q = (n: number): number => Math.round(n / 2) * 2;
  const a = (Math.round((Math.atan2(s.ay, s.ax) * 32) / Math.PI) * Math.PI) / 32;
  const t: Shape = { ...s, x: 0, y: 0, ax: Math.cos(a), ay: Math.sin(a), r: q(s.r), w: s.k === 'lane' ? q(s.w) : s.w, r0: q(s.r0) };
  const key = `${t.k}|${a.toFixed(2)}|${t.r}|${t.w.toFixed(2)}|${t.r0}|${step}|${color}`;
  const old = pics.get(key);
  if (old) {
    pics.delete(key);
    pics.set(key, old);
    return old;
  }
  const n = Math.ceil(t.r + (t.k === 'lane' ? t.w / 2 : 0)) + 2;
  const x0 = t.k === 'lane' ? Math.floor(Math.min(0, t.ax * t.r) - t.w / 2 - 2) : -n;
  const y0 = t.k === 'lane' ? Math.floor(Math.min(0, t.ay * t.r) - t.w / 2 - 2) : -n;
  const w = t.k === 'lane' ? Math.ceil(Math.abs(t.ax * t.r) + t.w + 4) : n * 2;
  const h = t.k === 'lane' ? Math.ceil(Math.abs(t.ay * t.r) + t.w + 4) : n * 2;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const cx = c.getContext('2d')!;
  const img = cx.createImageData(w, h);
  const [main, dark] = [rgb(color), rgb(color === DANGER ? EDGE : '#1f1a24')];
  const inside = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (within(t, x + x0 + 0.5, y + y0 + 0.5)) inside[y * w + x] = 1;
  const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && inside[y * w + x] === 1;
  // How far it has filled: along a lane, else from the middle outwards.
  const full = (t.r * step) / STEPS;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let col: [number, number, number] | null = null;
    const whole = at(x - 1, y) && at(x + 1, y) && at(x, y - 1) && at(x, y + 1);
    if (at(x, y)) {
      const dx = x + x0 + 0.5;
      const dy = y + y0 + 0.5;
      const far = t.k === 'lane' ? dx * t.ax + dy * t.ay : Math.sqrt(dx * dx + dy * dy);
      if (!whole) col = main;
      else if (step > 0 && far <= full ? (x + y) % 2 === 0 && (step === STEPS || y % 2 === 0) : (x % 4 === 0 && y % 4 === 0) || (x % 4 === 2 && y % 4 === 2)) col = main;
    } else if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) col = dark;
    if (!col) continue;
    const i = (y * w + x) * 4;
    [img.data[i], img.data[i + 1], img.data[i + 2]] = col;
    img.data[i + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  const p = { c, ox: x0, oy: y0 };
  if (pics.size > 400) pics.delete(pics.keys().next().value!);
  pics.set(key, p);
  return p;
}
function put(ctx: CanvasRenderingContext2D, s: Shape, step: number, color: string, cx: number, cy: number): void {
  const p = picture(s, step, color);
  const x = Math.round(s.x) + p.ox - Math.round(cx);
  const y = Math.round(s.y) + p.oy - Math.round(cy);
  if (x < VIEW_W && y < VIEW_H && x + p.c.width > 0 && y + p.c.height > 0) ctx.drawImage(p.c, x, y);
}

/** All marks of this moment, on the floor, under everybody. */
export function drawMarks(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number, foes: readonly Actor[] = g.actors): void {
  let n = 0;
  for (const a of foes) {
    if (a.off || a.remove || (a.type !== 'enemy' && a.type !== 'foething')) continue;
    if (a.type === 'enemy' && (!a.def?.moves || a.frozen > 0 || a.stun > 0)) continue;
    for (const m of marksOf(a, g)) if (n++ < MOST) put(ctx, m.shape, Math.min(STEPS, Math.floor(m.k * (STEPS + 1))), m.mild ? MILD : DANGER, cx, cy);
    // What lasts (a ring, a wind, a wire) is seen in the creature's own light color.
    // (A wind runs outwards, again and again.)
    for (const s of deedsOf(a, g)) put(ctx, s, s.k === 'wedge' ? 1 + (Math.floor(g.time * 14) % (STEPS - 1)) : STEPS, light(a), cx, cy);
  }
}
const light = (a: Actor): string => a.def?.colors[2] ?? '#ffffff';
