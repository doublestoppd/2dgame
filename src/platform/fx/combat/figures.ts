// The figures that the entrances and the ends of guardians share: what one of
// them comes out of is what it goes back into.

import { defineFx } from '../sprites';
import { inkOf, RAMPS, type Ramp } from '../palette';
import { inkedBody, thinned, type Body } from './body';

type Ctx = CanvasRenderingContext2D;

/** A toothed wheel in 3 steps of its turn. */
defineFx('cog', 15, 15, 3, (p, f) => {
  for (let i = 0; i < 8; i++) {
    const a = ((i + f / 3) / 8) * Math.PI * 2;
    p.ell(7.5 + Math.cos(a) * 6, 7.5 + Math.sin(a) * 6, 1.8, 1.8, '#4a424c');
    p.px(Math.floor(7.5 + Math.cos(a) * 6), Math.floor(7.5 + Math.sin(a) * 6), '#c9a86a');
  }
  p.ell(7.5, 7.5, 5.5, 5.5, '#4a424c');
  p.ell(7.5, 7.5, 4.5, 4.5, '#c9a86a');
  p.ell(7, 7, 3.4, 3.4, '#ffe9b0');
  // Two spokes show how far it has turned.
  for (let q = -4; q <= 4; q++) for (const t of [0, Math.PI / 2]) {
    const a = t + (f / 3) * (Math.PI / 2);
    p.px(Math.round(7 + Math.cos(a) * q), Math.round(7 + Math.sin(a) * q), '#8a6a48');
  }
  p.ell(7.5, 7.5, 1.6, 1.6, '#2c2433');
});
/** A pale mask with nothing behind it: whole, cracked a little, cracked through, in two. */
defineFx('mask', 21, 15, 5, (p, f) => {
  const gap = f < 3 ? 0 : (f - 2) * 2;
  for (const s of [-1, 1]) {
    for (let y = 0; y < 13; y++) {
      const w = Math.round(5 * Math.sqrt(1 - ((y - 5.5) / 7.5) ** 2));
      for (let i = 0; i <= w; i++) p.px(10 + s * i + (s < 0 ? -gap : gap), 1 + y + (s > 0 && gap ? 1 : 0), i === w ? '#5a4a78' : s < 0 ? '#ffffff' : '#e8dcf8');
    }
    p.rect(10 + s * 3 + (s < 0 ? -gap : gap) - 1, 6, 2, 2, '#2c2433');
  }
  if (f === 1 || f === 2) for (let y = 1; y < (f === 1 ? 7 : 14); y++) p.px(10 + (y % 3 === 0 ? 1 : 0), y, '#2c2433');
});
/** A splinter that stands in the floor: tall, middling, small; the last two lean. */
defineFx('spear', 13, 17, 3, (p, f) => {
  const h = [16, 12, 8][f]!;
  const lean = [0, 0.3, -0.35][f]!;
  for (let y = 0; y < h; y++) {
    const k = y / h;
    const w = k < 0.65 ? k * (f === 0 ? 5 : 4) : (1 - k) * 7;
    const at = 6 + (h - y) * lean;
    for (let x = Math.ceil(-w); x <= w; x++) p.px(Math.round(at + x), 16 - h + y, x < -w * 0.3 ? '#ffffff' : x < w * 0.4 ? '#c9f1f7' : '#6a5ab0');
  }
});
defineFx('moth', 11, 9, 2, (p, f) => {
  p.rect(5, 3, 1, 4, '#1f1a24');
  for (const s of [-1, 1]) {
    for (let i = 1; i <= (f ? 2 : 4); i++) {
      const y = f ? 3 - i : 2 + (i >> 1);
      p.rect(5 + s * i, y, 1, f ? 3 : i < 4 ? 3 : 2, '#5b4a6e');
      p.px(5 + s * i, y, '#b8a8cc');
    }
  }
});

/** Pale cloth: a solid band of 3 pixels with a dark side, waving, from (x, y) along (ux, uy). */
export function ribbon(ctx: Ctx, x: number, y: number, ux: number, uy: number, len: number, t: number, i: number, r: Ramp, sway = 4): void {
  const steep = Math.abs(uy) >= Math.abs(ux);
  const [lit, deep] = i % 2 ? [inkOf(r[1]!), inkOf(r[2]!)] : [inkOf(r[2]!), inkOf(r[r.length - 1]!)];
  for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass ? lit : deep;
    for (let s = 0; s < len; s++) {
      const w = Math.sin(s * 0.2 - t * 0.17 + i * 1.3) * sway * Math.min(1, s / 10);
      const px = Math.round(x + ux * s + (steep ? w : 0));
      const py = Math.round(y + uy * s + (steep ? 0 : w));
      // Its end is cut slanting.
      const n = s > len - 3 ? len - s : 3;
      if (steep) ctx.fillRect(px + (pass ? 0 : 1), py, n, 1);
      else ctx.fillRect(px, py + (pass ? 0 : 1), 1, n);
    }
  }
}

/** Roots from both sides that bend over and take hold of a body. `up` 0 to 1. */
export function grip(ctx: Ctx, x: number, foot: number, wide: number, high: number, up: number, t: number): void {
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1;
    const row = i >> 1;
    const x0 = x + s * (wide * 0.62 + row * 2);
    const len = Math.round((high * (0.95 - row * 0.25) + wide * 0.55) * up);
    for (const [c, o] of [['#2a2320', 1], ['#7a5a3e', 0]] as const) {
      ctx.fillStyle = c;
      for (let q = 0; q < len; q++) {
        // Straight up first, then over the body and down on it.
        const rise = high * (0.8 - row * 0.24);
        const k = Math.max(0, q - rise * 0.7);
        const px = x0 - s * k * 0.95 + s * Math.sin(q * 0.35 + i) * 1.2;
        const py = foot + row * 2 - Math.min(q, rise * 0.7 + Math.sin(Math.min(1.6, k * 0.12)) * rise * 0.35) + (up > 0.95 ? Math.round(Math.sin(t * 0.3 + i)) * 0.5 : 0);
        const w = q < len * 0.6 ? 3 : 2;
        ctx.fillRect(Math.round(px) - o, Math.round(py) - o, w + o * 2, 2 + o * 2);
      }
    }
  }
}

const PILLARS = [[-0.78, 0.24, 0.55], [0.8, 0.22, 0.5], [-0.42, 0.3, 0.9], [0.46, 0.3, 0.8], [0.04, 0.34, 1.12]] as const;
/** A block of ice that has grown round a body from its feet up: five great crystals, the body dim inside them. `k` 0 to 1. */
export function iceBlock(ctx: Ctx, b: Body, k: number, cx: number, cy: number): void {
  const half = Math.round(b.w / 2) + 4;
  const mx = Math.round(b.x + b.w / 2 - cx);
  const base = Math.round(b.y + b.h - cy) + 1;
  for (const [at, wide, high] of PILLARS) {
    const w = Math.max(3, Math.round(half * wide));
    const h = Math.round((b.h + 5) * high * k);
    const x0 = mx + Math.round(half * at);
    if (h < 2) continue;
    for (let x = -w; x <= w; x++) {
      // A slanted point: steep on the lit side.
      const top = h - Math.round(x < 0 ? -x * 1.6 : x * 0.9);
      if (top < 1) continue;
      const px = x0 + x;
      ctx.fillStyle = '#2f6a92';
      ctx.fillRect(px, base - top - 1, 1, top + 1);
      if (Math.abs(x) === w) continue;
      ctx.fillStyle = x < -w * 0.35 ? '#e3ffff' : x < w * 0.3 ? '#abdcf0' : '#75b8dc';
      ctx.fillRect(px, base - top, 1, top);
      ctx.fillStyle = '#ffffff';
      if (x <= 0) ctx.fillRect(px, base - top, 1, 2);
      else ctx.fillRect(px, base - top, 1, 1);
    }
  }
  if (k < 0.5) return;
  // What stands in it: a blue shape behind the ice.
  const img = thinned(inkedBody(b, '#3f7fa8'), 2);
  if (img) ctx.drawImage(img, 0, Math.round(b.h * 0.12), b.w, Math.round(b.h * 0.88), Math.round(b.x - cx), Math.round(b.y - cy) + Math.round(b.h * 0.12), b.w, Math.round(b.h * 0.88));
}

/** Part of a body: the rows from y0 to y1, in their place. */
export function rows(ctx: Ctx, img: HTMLCanvasElement, b: Body, y0: number, y1: number, cx: number, cy: number, dx = 0, dy = 0): void {
  const a = Math.max(0, Math.round(y0));
  const n = Math.min(b.h, Math.round(y1)) - a;
  if (n > 0) ctx.drawImage(img, 0, a, b.w, n, Math.round(b.x + dx - cx), Math.round(b.y + a + dy - cy), b.w, n);
}
/** The body as holes let it through: `k` 0 nothing, 1 all of it. */
export function faint(ctx: Ctx, b: Body, k: number, cx: number, cy: number, color: string | null = null, dx = 0, dy = 0): void {
  const img = thinned(color ? inkedBody(b, color) : b.img, Math.round((1 - Math.max(0, Math.min(1, k))) * 4));
  if (img) ctx.drawImage(img, Math.round(b.x + dx - cx), Math.round(b.y + dy - cy));
}
/** A filled oval in whole rows. */
export function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, c: string): void {
  ctx.fillStyle = c;
  const h = Math.round(ry);
  for (let j = -h; j <= h; j++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j / (h + 0.5)) ** 2)));
    if (w > 0) ctx.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2, 1);
  }
}
/** Two eyes, `open` 0 (a line) to 3. */
export function eyes(ctx: Ctx, x: number, y: number, open: number, c: string, apart = 5): void {
  for (const s of [-1, 1]) {
    const px = Math.round(x + s * apart) - 2;
    ctx.fillStyle = '#1f1a24';
    ctx.fillRect(px - 1, Math.round(y) - open - 1, 7, open * 2 + 2);
    ctx.fillStyle = c;
    ctx.fillRect(px, Math.round(y) - open, 5, Math.max(1, open * 2));
    if (open > 1) {
      ctx.fillStyle = '#2c2433';
      ctx.fillRect(px + 2, Math.round(y) - open + 1, 2, open * 2 - 2);
    }
  }
}
/** The colours of the eight stones, in the order they were won. */
export const EIGHT: readonly Ramp[] = [RAMPS.flame, RAMPS.frost, RAMPS.telekinesis, RAMPS.gale, RAMPS.lightning, RAMPS.revelation, RAMPS.blink, RAMPS.riftB];
/** One of them: a cut gem of 7 pixels. `lit` 0 dead and grey, 1 its colour, 2 shining. */
export function stone(ctx: Ctx, x: number, y: number, r: Ramp, lit: number): void {
  const px = Math.round(x);
  const py = Math.round(y);
  const mid = inkOf(r[Math.min(2, r.length - 1)]!);
  const deep = inkOf(r[Math.min(3, r.length - 1)]!);
  const bar = (o: number, c: string, d: string): void => {
    for (let j = -o; j <= o; j++) {
      const w = o - Math.abs(j);
      ctx.fillStyle = c;
      ctx.fillRect(px - w, py + j, w + 1, 1);
      ctx.fillStyle = d;
      ctx.fillRect(px + 1, py + j, w, 1);
    }
  };
  if (lit > 1) {
    ctx.fillStyle = mid;
    ctx.fillRect(px - 7, py, 15, 1);
    ctx.fillRect(px, py - 7, 1, 15);
  }
  bar(4, '#1f1a24', '#1f1a24');
  bar(3, lit ? mid : '#6b6470', lit ? deep : '#4a424c');
  ctx.fillStyle = lit ? '#ffffff' : '#8f8790';
  ctx.fillRect(px - 1, py - 1, lit > 1 ? 3 : 1, lit > 1 ? 2 : 1);
}
