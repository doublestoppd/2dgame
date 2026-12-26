// B5, the wand: it lies in the wet grass, and there is no sound at all. Colour has gone out of the world and comes
// back slowly. Settings: `tip` 3 to 0, the light in it; `warm` true, the morning returns; `hat` true, his hat comes down.

import { along, dots, hash, INK, mix, noise, RAMPS, Sheet, smooth, type Ramp } from './kit';
import { area, disc, off, piece } from './b_flesh';
import { between, stage, type Env, type Layer, type LiveLayer, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const o = (...pts: number[]): number[] => off(pts, X, Y);
const G = ['#16302f', '#1f4238', '#2b5842', '#37694a', '#5f9a4a', '#8db45c', '#d3e0a0'] as const;

/** What is left when the colour has gone: values only, a little blue. */
function drain(p: Sheet): void {
  const memo = new Map<string, string>();
  p.map((_x, _y, c) => {
    let v = memo.get(c);
    if (!v) {
      const n = parseInt(c.slice(1), 16), l = (((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255;
      v = l < 0.45 ? mix('#10131f', '#5c6880', l / 0.45) : mix('#5c6880', '#dfe4ee', (l - 0.45) / 0.55);
      memo.set(c, mix(c, v, 0.9));
      v = memo.get(c)!;
    }
    return v;
  });
}

function far(p: Sheet): void {
  // Sky, the lake as a bright bar, the far shore: all out of focus, all level.
  p.blend(0, 0, W, 34, ['#9cc4cc', '#b8dcd8', '#dcecd8', '#f2f4dc'], 0.5);
  for (let x = 0; x < W; x++) {
    const h = 22 + noise(x, 4, 40, 5) * 9;
    for (let y = Math.floor(h); y < 34; y++) p.px(x, y, dots(x, y, (y - h) / 3) ? '#86a3a0' : '#a5bfb6');
  }
  p.blend(0, 34, W, 14, ['#b8e0dc', '#8cc4d0', '#75b8cd'], 0.6);
  // The bank behind, rounded, darkening towards us.
  for (let x = 0; x < W; x++) {
    const h = 40 + noise(x, 9, 26, 7) * 5 - Math.sin((x / W) * 3) * 3;
    for (let y = Math.floor(h); y < H; y++) p.px(x, y, along([G[5], G[4], G[3], G[2], G[1], G[0]], (y - h) / 46 + (noise(x, y * 1.6, 15, 8) - 0.5) * 0.3, x, y, 0.35));
  }
  // Soft clumps, no single blades yet.
  for (let i = 0; i < 16; i++) {
    const y = 52 + hash(i, 1, 13) * 14, x = ((i + hash(i, 2, 13)) / 16) * W, t = 6 + (y - 44) * 0.3;
    p.stroke([x, y + t, x + 1, y, x + (hash(i, 3, 13) - 0.4) * 8, y - t], [7, 6, 0.8], y < 60 ? G[3] : G[2]);
  }
}
/** His hat, a little out of focus and half a step back in the haze: it must not win over the wand. It leans, and has sunk in. */
function hat(p: Sheet, f: number): void {
  const haze = (r: Ramp): string[] => r.map((c) => mix(c, '#5f8f6a', 0.36));
  const r = haze(RAMPS.robe), g = haze(RAMPS.gold), s = f === 1 ? 2 : 0, ca = Math.cos(0.2) * 0.82, sa = Math.sin(0.2) * 0.82;
  const h = (...q: number[]): number[] => q.map((v, i) => { const x = (i % 2 ? q[i - 1]! : v) - 50, y = (i % 2 ? v : q[i + 1]!) - 62; return i % 2 ? 66 + x * sa + y * ca + Y : 46 + x * ca - y * sa + X; });
  p.blob(h(3, 62 + s, 20, 55 + s, 50, 53 + s, 80, 55 + s, 97, 62, 84, 69, 48, 72, 14, 69), r[0]!);
  p.blob(h(5, 61 + s, 22, 55 + s, 50, 53 + s, 78, 55 + s, 94, 60, 76, 64, 46, 66, 18, 65), r[1]!);
  // The cone, bent over: its tip hangs down to the right.
  p.blob(h(28, 58 + s, 32, 42 + s, 38, 26 + s * 2, 48, 12 + s * 2, 62, 5 + s * 2, 78, 8 + s * 2, 91, 20 + s * 2, 95, 31 + s * 2, 84, 23 + s * 2, 73, 22 + s, 68, 32 + s, 70, 46 + s, 73, 59 + s, 48, 62), r[2]!);
  area(p, h(62, 0, 80, 2, 102, 34, 84, 30, 74, 28, 72, 40, 78, 62, 58, 62, 60, 40, 56, 22), (_x, _y, c) => (c === r[2] ? r[1] : undefined));
  p.stroke(h(28, 57 + s, 48, 61 + s, 72, 57 + s), [5, 6, 5], g[0]!); p.stroke(h(29, 56 + s, 42, 59.6 + s, 54, 60 + s), [4, 4.6, 4], g[1]!);
  p.ell(...(h(60, 59.6 + s) as [number, number]), 2.2, 2.2, mix(RAMPS.collar[1], '#5f8f6a', 0.36));
  // It sits in the grass, not on it (once it is down).
  if (f < 2) for (const [x, t, l, c] of [[4, 17, -5, 3], [14, 12, 4, 2], [24, 19, 6, 4], [33, 12, -4, 2], [45, 15, 5, 3], [56, 11, -4, 2], [66, 18, 7, 4], [77, 13, -5, 3], [88, 19, 5, 3], [98, 14, 5, 2]] as const) p.stroke(o(x, 86, x + l * 0.3, 80 - t * 0.4, x + l, 78 - t), [7, 5, 0.6], G[c]!);
}

/** Grass one can count, with an edge of light on the left of each blade. */
function blade(p: Sheet, x: number, y: number, h: number, lean: number, w: number, c: string, light: string): void {
  p.stroke(o(x, y, x + lean * 0.25, y - h * 0.55, x + lean, y - h), [w, w * 0.8, 0.3], c);
  p.curve(o(x + lean * 0.05 - w * 0.3, y - h * 0.24, x + lean * 0.25 - w * 0.3, y - h * 0.55, x + lean * 0.8, y - h * 0.86), light);
}
/** The middle grass stands in a few tufts, with quiet dark between them. */
const TUFTS = [[6, 104, 30], [44, 102, 20], [92, 94, 24], [122, 90, 38], [150, 88, 46], [168, 88, 34]] as const;
function behind(p: Sheet, f: number): void {
  p.blob(o(-20, 92, 30, 90, 70, 86, 110, 80, 180, 72, 180, 160, -20, 160), G[1]);
  for (const [n, [x, y, h]] of TUFTS.entries()) for (const [i, [dx, l, k]] of ([[-9, -15, 0.7], [8, 17, 0.72], [-5, -7, 0.92], [5, 10, 1], [0, 2, 0.84]] as const).entries())
    blade(p, x + dx, y + 4, h * k, l * (0.7 + hash(n, 1, 21) * 0.5) + f * 2, 5, [G[1], G[2], G[2], G[3], G[3]][i]!, [G[2], G[2], G[3], G[4], G[4]][i]!);
  p.blob(o(-20, 106, 40, 99, 110, 89, 180, 82, 180, 160, -20, 160), G[1]);
}
/** The line of the wand: a grown branch, not a rod, so it is bent a little. Its thickness goes from 11 to 5. */
const LINE = smooth(o(17, 105, 38, 92.6, 62, 82, 88, 71, 110, 58.6, 128, 47), false, 12);
const THICK = [10, 11, 9.4, 8.2, 6.8, 5.4] as const;
/** A place on it: `u` 0 to 1 along, `v` across in half thicknesses (minus is the side of the sky). */
function on(u: number, v = 0): [number, number] {
  const n = LINE.length / 2 - 1, i = Math.max(1, Math.min(n - 1, Math.round(u * n))), dx = LINE[i * 2 + 2]! - LINE[i * 2 - 2]!, dy = LINE[i * 2 + 3]! - LINE[i * 2 - 1]!, l = Math.hypot(dx, dy) || 1;
  const f = u * (THICK.length - 1), j = Math.min(THICK.length - 2, Math.floor(f)), w = (THICK[j]! + (THICK[j + 1]! - THICK[j]!) * (f - j)) / 2;
  return [LINE[i * 2]! - (dy / l) * v * w, LINE[i * 2 + 1]! + (dx / l) * v * w];
}
const run = (v: number, from: number, to: number): number[] => { const q: number[] = []; for (let i = 0; i <= 8; i++) q.push(...on(from + ((to - from) * i) / 8, v)); return q; };
function stick(p: Sheet): void {
  const [w0, w1, w2] = RAMPS.wood, [g0, g1, g2] = RAMPS.gold;
  // The place it has pressed for itself in the grass.
  p.stroke(o(12, 114, 40, 101, 80, 84, 118, 63), [8, 13, 12, 5], G[0]);
  // Crystal: a slim stone standing in two claws of metal; the same shape whether it shines or not.
  piece(p, (q) => {
    q.poly(o(121, 53, 124, 45, 131, 36, 138.6, 32, 137, 40, 132, 48), '#3f7f8c'); q.poly(o(125.4, 44, 131, 36, 138.6, 32, 131.4, 42), '#a8cdd0'); q.line(X + 127, Y + 47, X + 137, Y + 34, '#6fb0b8');
  });
  piece(p, (q) => {
    q.stroke(LINE.filter((_v, i) => Math.floor(i / 2) % 6 === 0), THICK, w1);
    // A round knob for the heel of the hand, and a knot where a twig was once.
    q.ell(...(on(0.015) as [number, number]), 6.2, 6.2, w1); q.ell(...(on(0.285, -0.5) as [number, number]), 5, 4, w1);
    q.inside((t) => {
      t.stroke(run(0.62, 0, 1), [4.4, 4.6, 3.6, 2.4], w0); t.stroke(run(-0.6, 0.02, 0.98), [2.4, 3, 2.4, 1.6], w2);
      t.ell(...(on(0, 0.9) as [number, number]), 4, 3, w0); t.ell(...(on(0.02, -0.7) as [number, number]), 2.4, 2, w2);
      t.ell(...(on(0.285, -0.5) as [number, number]), 2.4, 1.8, w0); t.stroke(run(0.05, 0.08, 0.24), [1, 1.2, 0.6], w0); t.stroke(run(0.2, 0.31, 0.38), [1, 1], w0);
    });
  });
  // Eight settings in a row, each a ring of metal round a dull, empty bed: something belongs in there.
  for (let i = 0; i < 8; i++) {
    const [x, y] = on(0.41 + i * 0.061).map(Math.floor) as [number, number];
    p.rect(x - 1, y - 2, 3, 5, INK); p.rect(x - 2, y - 1, 5, 3, INK);
    p.rect(x - 1, y - 1, 3, 3, g0); p.rect(x - 1, y - 1, 2, 1, g2); p.rect(x, y, 2, 2, '#2f3a54'); p.px(x + 1, y + 1, '#5c6f8c');
  }
  // The claws.
  piece(p, (q) => { q.stroke(o(122, 52, 125, 45, 130, 40), [3, 2.6, 1.4], g1); q.stroke(o(123, 53, 130, 49, 134.6, 42), [3, 2.6, 1.4], g0); q.stroke(o(120.6, 48.6, 124.4, 53.4), [3.4, 3.4], g1); });
}
function front(p: Sheet, f: number): void {
  // Blades that lie over the wand, bent by it; then the dark ones nearest to us.
  for (const [x, y, h, l, t] of [[20, 152, 72, -8, 3], [27, 152, 60, 15, 4], [45, 152, 82, 12, 3], [51, 152, 62, -9, 4], [92, 152, 90, -12, 3], [98, 152, 70, 14, 4], [124, 152, 80, 16, 3], [4, 152, 58, -8, 4], [146, 152, 84, -9, 3], [154, 152, 66, 12, 4]] as const) blade(p, x, y, h, l + f * 2, 4.6, t === 4 ? G[4] : G[3], t === 4 ? G[5] : G[4]);
  for (let i = 0; i < 44; i++) {
    const x = -10 + hash(i, 1, 23) * 182, h = 18 + hash(i, 2, 23) * 26 - x * 0.02, t = Math.floor(hash(i, 4, 23) * 3);
    p.stroke(o(x, 150, x + 2 + f, 148 - h * 0.6, x + (hash(i, 3, 23) - 0.4) * 22 + f * 2, 148 - h), [8, 6, 0.6], ['#0f2427', G[0], G[1]][t]!);
  }
  p.tidy();
}
/** Dew: a point of light, or two. */
const DEW = [[45, 81, 2], [29, 91, 1], [88, 83, 1], [114, 78, 2], [133, 85, 1], [14, 94, 2], [71, 97, 1]] as const;
function dew(p: Sheet): void {
  for (const [x, y, r] of DEW) { p.rect(x + X, y + Y, r, r, '#f2fbf6'); if (r === 2) p.px(x + X + 1, y + Y + 1, '#a9c4c8'); }
}

const warm = (e: Env): number => (e.look.warm !== true ? 0 : between(e.since('warm'), 0, 1.6));
const down = (e: Env): number => (e.since('hat') > 1e5 ? 9 : e.since('hat'));
/** Each layer twice: without colour below, and in the morning's colours, which come through in dots. */
const twice = (l: Layer): Layer[] => {
  const shown = l.show ?? ((): boolean => true);
  const both = (e: Env): number => Number(shown(e));
  return [
    { ...l, by: [], paint: (p, f, k) => { l.paint(p, f, k); drain(p); }, show: (e) => (warm(e) < 1 ? both(e) > 0 : false) },
    { ...l, name: `${l.name} in colour`, by: [], show: (e) => (both(e) > 0 ? warm(e) : false) },
  ];
};
// The grass stirs once, when the hat has come down, and is still again.
const sway = (e: Env): number => { const t = e.look.hat === true ? down(e) - 0.75 : -1; return t > 0 && t < 1.2 ? [1, 2, 1, 0][Math.floor(t / 0.3)]! : 0; };
const fall = (e: Env): readonly [number, number] => {
  const t = Math.min(0.9, down(e)), k = t / 0.9;
  return [Math.round(Math.sin(k * 5.2) * 7 * (1 - k)), Math.round(-92 * (1 - k ** 1.35))];
};
const glow: LiveLayer = {
  name: 'tip', push: [2, 0],
  live: (b, e) => {
    const n = Math.max(0, Math.min(3, Number(e.look.tip ?? 0)));
    if (n === 0) return;
    const m = stage((e.loop / 0.9) % 1, 0.5), x = 132, y = 40;
    if (n === 1) { b.rect(x - 1, y, 3, 1, '#ffffff'); b.rect(x, y - 1 - m, 1, 3 + m * 2, '#ffffff'); return; }
    // A solid heart and two flat rings.
    if (n === 3) disc(b, x, y, 18 + m, RAMPS.soul[2], 0.4, 5);
    disc(b, x, y, n === 3 ? 11 : 8 + m, RAMPS.soul[3], 0.5, 3); disc(b, x, y, n === 3 ? 6 : 3, RAMPS.soul[4]); disc(b, x, y, n === 3 ? 4 : 2, '#ffffff');
  },
};

export const WAND: Shot = {
  id: 'b5_wand', size: [W, H], ground: '#161c28',
  layers: [
    ...twice({ name: 'far', paint: far, push: [1, 0] }),
    ...twice({ name: 'hat', paint: hat, frames: 3, frame: (e) => (down(e) < 0.86 ? 2 : down(e) < 1.05 ? 1 : 0), show: (e) => e.look.hat === true, move: fall, push: [1, 0] }),
    ...twice({ name: 'behind', paint: behind, frames: 3, frame: sway, push: [2, 0] }),
    ...twice({ name: 'stick', paint: stick, push: [2, 0] }),
    glow,
    ...twice({ name: 'front', paint: front, frames: 3, frame: sway, push: [4, 0] }),
    { name: 'dew', paint: dew, push: [3, 0] },
    // Now and then one drop runs together under the wand, and falls: nothing else moves.
    { name: 'drop', push: [2, 0], live: (b, e) => { const t = (e.loop + 0.9) % 2.6; if (t < 0.9) b.rect(82, 78, 1, t > 0.5 ? 2 : 1, '#f2fbf6'); else if (t < 1.16) b.rect(82, 78 + (t - 0.9) ** 2 * 420, 1, 3, '#f2fbf6'); else if (t < 1.4) { b.rect(80, 105, 1, 1, '#f2fbf6'); b.rect(84, 104, 1, 1, '#f2fbf6'); } } },
  ],
  states: { lit: { tip: 3 }, dying: { tip: 1 }, out: { tip: 0, hat: true }, morning: { tip: 0, warm: true, hat: true } },
};
export const SHOTS: readonly Shot[] = [WAND];
