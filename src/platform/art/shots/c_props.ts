// Things the pictures of the gateways and of the Veil share: pieces of broken land, the round stone gateway, the
// wand with its eight sockets, and small people drawn from a few numbers.

import { along, darken, dots, hash, INK, mix, noise, RAMPS, Sheet, type Ramp } from './kit';

// ------------------------------------------------------- pieces of land
export interface Land { ground: Ramp; rock: Ramp; /** Cold light from below, on the hanging tips. */ under?: string; rim?: string }
/** The height of the front edge of a piece of land above its widest line, at `x` from its middle. */
export const brink = (x: number, w: number, thick: number): number => Math.sqrt(Math.max(0, 1 - (x / (w / 2)) ** 2)) * thick;

/**
 * A piece of land hanging in the air: a flat top seen a little from above and rock torn off below it.
 * `cx, top` is the middle of the top, `w` its width, `d` how far the rock hangs, `tilt` rows down for each pixel to the right.
 */
export function isle(p: Sheet, cx: number, top: number, w: number, d: number, c: Land, seed: number, tilt = 0, flat = 0.09): void {
  const half = w / 2, ry = Math.max(1.4, w * flat);
  const cell = Math.max(3, w / 11);
  for (let x = Math.floor(cx - half); x <= cx + half; x++) {
    const o = x + 0.5 - cx, u = o / half;
    if (Math.abs(u) >= 1) continue;
    const ragged = (noise(x, seed, cell * 0.5, seed) - 0.5) * Math.min(3, ry * 0.9);
    const y0 = top + tilt * o, open = Math.sqrt(1 - u * u);
    const back = Math.round(y0 - open * ry * 0.75 + ragged * 0.4), front = Math.round(y0 + open * ry + ragged);
    // The rock: teeth of different lengths under a keel that is never quite in the middle, each with a lit and a shaded side.
    const at = (x + hash(3, seed, 9) * cell) / cell, k = Math.floor(at), v = at - k;
    const tooth = 0.3 + 0.7 * hash(k, 4, seed), point = 1 - Math.abs(v - 0.42) * 1.3;
    const keel = Math.exp(-(((u - (hash(1, 8, seed) - 0.5) * 0.7) / 0.5) ** 2));
    const hang = d * (1 - Math.abs(u) ** 1.7) * (0.12 + 0.88 * keel) * (0.5 + 0.5 * tooth * point);
    const low = Math.round(front + 1 + hang);
    for (let y = front; y <= low; y++) {
      const t = (y - front) / Math.max(1, d);
      // Faces lean and break along level seams, so that the rock is split stone and not a curtain.
      const seam = Math.floor((y - front + noise(x, seed, 9, 4) * 6) / Math.max(5, d * 0.24));
      const q = (((x + (y - front) * 0.45 + hash(seam, 2, seed) * cell) / (cell * (0.8 + 0.5 * hash(seam, 3, seed)))) % 1 + 1) % 1;
      const face = Math.floor((x + (y - front) * 0.45 + hash(seam, 2, seed) * cell) / (cell * (0.8 + 0.5 * hash(seam, 3, seed))));
      let tone = (q < 0.36 ? 2.2 : q < 0.7 ? 1.3 : 0.5) + (hash(face, seam, seed) - 0.5) * 1.3 - t * 1.7;
      if (y - front < 2) tone = 0;
      p.px(x, y, c.rock[Math.max(0, Math.min(c.rock.length - 1, Math.round(tone)))]!);
    }
    if (c.under && hang > 3 && hash(k, 6, seed) > 0.35 && v < 0.7) { p.px(x, low, c.under); if (d > 16 && v < 0.35) p.px(x, low - 1, mix(c.under, c.rock[0]!, 0.55)); }
    for (let y = back; y <= front; y++) p.px(x, y, along(c.ground, 1 - (y - back) / Math.max(1, front - back + 1) * 0.6 - (noise(x, y * 2, 9, seed + 5)) * 0.4, x, y, 0.5));
    p.px(x, back, c.rim ?? c.ground[c.ground.length - 1]!);
    p.px(x, front, c.ground[0]!);
  }
}

/** Colours of a crag: its top (front to back), the rock (dark, front, lit side), the light along its far edge. */
export interface Rock { top: readonly [string, string, string]; rock: readonly [string, string, string]; rim: string; /** Cold light on the hanging tips. */ under?: string }
/**
 * A piece of the broken land in a few large planes: a flat top and long roots of rock, each with a lit side, a front
 * and a side in the dark. `x0` to `x1` is its width, `y` its widest line, `ry` half the depth of the top.
 */
export function crag(p: Sheet, x0: number, x1: number, y: number, ry: number, d: number, c: Rock, seed: number, tilt = 0): void {
  const w = x1 - x0, cx = (x0 + x1) / 2, n = Math.max(2, Math.min(6, Math.round(w / (9 + w * 0.13))));
  const front = (x: number): number => y + tilt * (x - cx) + ry * Math.sqrt(Math.max(0, 1 - ((x - cx) / (w / 2)) ** 2));
  const cuts = Array.from({ length: n + 1 }, (_, i) => (i === 0 ? x0 + 1 : i === n ? x1 - 1 : x0 + (w * (i + (hash(i, 1, seed) - 0.5) * 0.5)) / n));
  const low = (x: number, k: number): number => front(x) + 2 + d * k * Math.max(0.16, 1 - Math.abs((x - cx) / (w / 2) + 0.12) ** 1.5);
  // The shorter roots are behind, the longer in front.
  for (const back of [true, false]) for (let i = 0; i < n; i++) {
    const a = cuts[i]! + (back ? w / n / 2 : 0), b = Math.min(x1 - 1, cuts[i + 1]! + (back ? w / n / 2 : 0)), m = a + (b - a) * 0.42, tip = m + (hash(i, back ? 3 : 2, seed) - 0.4) * (b - a) * 0.7;
    const end = low(m, back ? 0.62 : 0.6 + 0.4 * hash(i, 4, seed)), waist = front(m) + (end - front(m)) * 0.45;
    p.poly([a, front(a), b, front(b), b - (b - a) * 0.16, waist, tip + 1.4, end, tip, end, a + (b - a) * 0.12, waist], c.rock[back ? 0 : 1]);
    if (back) continue;
    p.poly([a, front(a), m, front(m), m + (tip - m) * 0.4, waist, tip, end - 1, a + (b - a) * 0.12, waist], c.rock[2]);
    p.poly([b - (b - a) * 0.24, front(b), b, front(b), b - (b - a) * 0.16, waist, tip + 1.4, end], c.rock[0]);
    if (c.under && d > 10 && hash(i, 6, seed) > 0.3) { p.px(tip, Math.round(end) - 1, c.under); p.px(tip, Math.round(end) - 2, c.under); }
  }
  for (let x = Math.ceil(x0); x < x1; x++) {
    const h = ry * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / (w / 2)) ** 2)), m = y + tilt * (x - cx), t = Math.round(m - h * 0.8), b = Math.round(m + h);
    for (let q = t; q <= b; q++) p.px(x, q, q === t ? c.rim : q > b - 1 ? c.top[0] : q < m - h * 0.2 ? c.top[2] : c.top[1]);
    p.px(x, b + 1, c.rock[0]);
  }
}

/** A loose rock turning in the air: a few flat faces. */
export function tumbling(p: Sheet, cx: number, cy: number, r: number, turn: number, c: Ramp, top: string, seed: number): void {
  const n = 7;
  const pt = (i: number, k: number): [number, number] => {
    const a = turn + (i / n) * Math.PI * 2, q = r * (0.72 + 0.38 * hash(i % n, 1, seed)) * k;
    return [cx + Math.cos(a) * q * 1.15, cy + Math.sin(a) * q * 0.85];
  };
  for (let i = 0; i < n; i++) {
    const a = turn + ((i + 0.5) / n) * Math.PI * 2;
    const lit = -Math.sin(a) * 0.7 - Math.cos(a) * 0.6;
    p.poly([cx, cy, ...pt(i, 1), ...pt(i + 1, 1)], i === 0 || i === 1 ? top : c[Math.max(0, Math.min(c.length - 1, Math.round(1.4 + lit * 1.6)))]!);
  }
}

// ------------------------------------------------------------ the gateway
export const RING_STONE: Ramp = ['#3b3a3f', '#5e5c5a', '#99958b', '#cfc8b8'];
/**
 * A gateway as its builders made it: a thick round ring of eight stones with a carved notch in each. Leaves the
 * middle open. `r` is the outer radius, `t` how thick the ring is.
 */
export function ring(p: Sheet, cx: number, cy: number, r: number, t: number, s: Ramp, notch: string, seed = 3): void {
  const inner = r - t;
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, q = Math.hypot(dx, dy);
    if (q > r || q < inner) continue;
    const a = Math.atan2(dy, dx), v = (q - inner) / t;
    // Light from the upper left on the outside, and on the inner face at the lower right.
    const face = v < 0.24 ? (Math.cos(a - 0.8) * 0.9) : -Math.cos(a - 0.8) * 0.8 * (v > 0.8 ? 1.35 : 0.7);
    let tone = 1.45 + face + (noise(x, y, 4.5, seed) - 0.5) * 1.1;
    const seam = Math.abs(((a / (Math.PI / 4) + 8.5) % 1) - 0.5) * (Math.PI / 4) * q;
    if (seam < 0.75) tone = 0;
    if (v < 0.24 && v > 0.16) tone = Math.min(tone, 0.6);
    p.px(x, y, s[Math.max(0, Math.min(3, Math.round(tone)))]!);
  }
  // A notch in the middle of each stone: a small carved leaf lying along the ring.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8, m = inner + t * 0.62, w = 0.11;
    p.stroke([cx + Math.cos(a - w) * m, cy + Math.sin(a - w) * m, cx + Math.cos(a) * m, cy + Math.sin(a) * m, cx + Math.cos(a + w) * m, cy + Math.sin(a + w) * m], [0.8, Math.max(1.6, t * 0.3), 0.8], notch);
  }
}

// -------------------------------------------------------------- the wand
/** An Aetherstone in its socket: the green it has in the halls (art/seal.ts). The clear tip of the wand stays blue. */
export const GEM = ['#2a8a70', '#4fd8b0', '#e8fff6'] as const;
/** How far along the wand socket `i` (0 to 7) sits. */
export const socketAt = (i: number): number => 0.41 + i * 0.058;
/** Oswin's wand from its butt to its tip. `lit` of the eight sockets along it hold a stone. k is its thickness. */
export function wand(p: Sheet, x0: number, y0: number, x1: number, y1: number, k: number, lit: number, tip = true): void {
  const [w0, w1, w2] = RAMPS.wood;
  const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len;
  // The side that faces the upper left, whichever way it points.
  const s = -uy - ux < 0 ? 1 : -1, nx = -uy * s, ny = ux * s;
  const on = (u: number, v: number): [number, number] => [x0 + ux * len * u + nx * v * k, y0 + uy * len * u + ny * v * k];
  const bar = (a: number, b: number, va: number, vb: number, wa: number, wb: number, c: string): void => p.poly([...on(a, va - wa), ...on(b, vb - wb), ...on(b, vb + wb), ...on(a, va + wa)], c);
  bar(0, 0.93, 0, 0, 1.15, 0.85, INK);
  bar(0.01, 0.92, 0, 0, 0.92, 0.62, w0);
  bar(0.01, 0.92, 0.22, 0.16, 0.66, 0.42, w1);
  bar(0.02, 0.9, 0.62, 0.42, 0.2, 0.16, w2);
  // A turned collar at both ends of the row of sockets.
  for (const u of [0.35, 0.86]) { bar(u - 0.012, u + 0.026, 0, 0, 1.3, 1.25, INK); bar(u - 0.004, u + 0.018, 0.1, 0.1, 1, 0.95, RAMPS.gold[1]); }
  for (let i = 0; i < 8; i++) {
    const [x, y] = on(socketAt(i), 0);
    const r = Math.max(1, k * 0.42);
    p.ell(x, y, r + 0.7, r + 0.7, INK);
    if (i < lit) { p.ell(x, y, r, r, GEM[1]); p.ell(x - r * 0.3, y - r * 0.3, Math.max(0.6, r * 0.5), Math.max(0.6, r * 0.5), GEM[2]); }
    else p.ell(x, y, r, r, '#33262a');
  }
  if (tip) {
    const [x, y] = on(0.965, 0);
    const pts = (g: number): number[] => [...on(0.965 - 0.055 * g, 0), ...on(0.955, 1.15 * g), ...on(0.965 + 0.05 * g, 0), ...on(0.955, -1.15 * g)];
    p.poly(pts(1.35), INK);
    p.poly(pts(1), RAMPS.stone[1]);
    p.poly([...on(0.92, 0), ...on(0.955, 1), ...on(1.0, 0)], RAMPS.stone[2]);
    p.px(x, y, '#ffffff');
  }
}

// ----------------------------------------------------------- small people
/** Fold a shape over: every pair's x mirrored about `cx`. */
export const over = (pts: readonly number[], cx: number): number[] => pts.map((v, i) => (i % 2 ? v : 2 * cx - v));

/** Paint `draw` on a sheet of its own, give it an outline and lay it on `p` (mirrored about x = `cx` when `flip`). */
export function cut(p: Sheet, draw: (s: Sheet) => void, outline: string | null = INK, flip = false, cx = 0): void {
  const t = new Sheet(p.w, p.h);
  draw(t);
  if (outline) t.outline(outline);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const c = t.d[y * p.w + x]; if (c != null) p.px(flip ? 2 * cx - 1 - x : x, y, c); }
}
export const shade = (r: Ramp, by: number): string[] => r.map((c) => darken(c, by));
export { dots };
