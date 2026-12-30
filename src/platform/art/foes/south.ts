// Creatures of the south coast and the fields: slimes, rollers, crabs, and three that live in the hay.
import { hash, K, type Pix } from '../draw';
import { daze, eye, GOLD, thin, tone, WHITE, type FoePainter, type ThingPainter, type Tone } from './kit';

// ------------------------------------------------------------------ slimes
/** What a slime has swallowed; its cell decides (cast/land.ts). */
export const MEALS = ['', 'coin', 'snail'] as const;
function meal(p: Pix, x: number, y: number, what: string): void {
  if (what === 'coin') {
    p.rect(x - 1, y - 2, 3, 4, '#d99b2b');
    p.rect(x - 1, y - 2, 2, 3, GOLD);
    p.px(x - 1, y - 2, WHITE);
  } else if (what === 'snail') {
    p.ell(x + 0.5, y, 2.4, 2.2, '#b0764a');
    p.px(x, y - 1, '#f0dcb0');
    p.px(x + 1, y, '#6a3f2c');
    p.rect(x - 2, y + 1, 5, 1, '#e8d8b0');
  } else {
    // A clover flower, stalk and all.
    p.rect(x - 1, y - 2, 3, 2, '#d884b0');
    p.px(x, y - 3, '#d884b0');
    p.px(x - 1, y - 2, '#f6c8de');
    p.px(x + 1, y - 1, '#a85a88');
    p.rect(x, y, 1, 2, '#2f5a34');
  }
}
/** A sagging lump: flat foot, a dent on one shoulder. Returns the eyes, to be painted last. */
export function lump(p: Pix, q: string, t: Tone, light: string, what: string | null, dy = 0): () => void {
  const body: Record<string, number[]> = {
    rest: [1, 14, 1, 10, 2, 7, 4, 6, 6, 6.6, 8, 4.4, 11, 4.4, 14, 7, 15, 10, 15, 14],
    walk: [0, 14, 0, 11, 2, 8, 4, 7.4, 6, 7.6, 8, 5.4, 11, 5.4, 14, 8, 16, 11, 16, 14],
    flat: [0, 14, 0, 11, 3, 9.6, 6, 10, 9, 9, 13, 9.6, 16, 11, 16, 14],
    hop: [4, 13, 2, 9, 3, 5, 5, 3, 7, 3.4, 9, 1.4, 12, 3, 14, 7, 13, 11, 11, 13],
    lean: [3, 14, 0, 10, 0, 6, 2, 4, 4, 4.4, 6, 3, 9, 4, 13, 9, 15, 14],
    full: [2, 14, 0.6, 10, 0.6, 5, 3, 2, 6, 1.6, 8, 1, 12, 2, 15.4, 5, 15.4, 10, 14, 14],
    hurt: [0, 14, 1, 11, 3, 10.4, 4, 8, 7, 9, 9, 7, 12, 9, 13, 11, 16, 12, 16, 14],
  };
  const at = (body[q] ?? body.rest!).map((v, i) => (i % 2 ? v + dy : v + 1));
  p.poly(at, t.b);
  const top = Math.min(...at.filter((_, i) => i % 2));
  p.map((x, y, c) => {
    if (c !== t.b) return undefined;
    if (y >= 12 + dy || (x > 12 && y > top + 5)) return t.d;
    if (x + (y - top) * 1.4 < 8 && hash(x, y, 7) < 0.85) return t.l;
    return undefined;
  });
  const wy = q === 'hop' ? 6.4 : q === 'full' ? 6.4 : q === 'lean' ? 7.6 : q === 'walk' ? 8.8 : 8;
  if (what !== null) {
    const wx = q === 'lean' ? 6 : 9;
    if (q !== 'flat' && q !== 'hurt') {
      p.ell(wx + 0.5, wy + dy, q === 'full' ? 4.2 : 3, q === 'full' ? 4.2 : 2.9, light);
      meal(p, wx, Math.floor(wy + dy), what);
    }
  }
  return () => {
    const y = (q === 'flat' ? 10 : q === 'hop' ? 8 : q === 'lean' ? 9 : q === 'full' ? 10 : q === 'walk' ? 11 : 10) + dy;
    if (q === 'hurt') {
      for (const x of [4, 11]) { p.px(x, 11 + dy, K); p.px(x + 1, 12 + dy, K); p.px(x + 2, 11 + dy, K); }
      return;
    }
    const l = q === 'lean' ? 2 : q === 'hop' ? 5 : 4;
    const r = q === 'lean' ? 9 : q === 'hop' ? 12 : 13;
    for (const x of [l, r]) {
      p.rect(x, y, 2, 2, K);
      // (Squashed flat it looks up, at the place it means to reach.)
      p.px(x, y, WHITE);
      if (q === 'flat') { p.rect(x, y - 1, 2, 2, WHITE); p.px(x, y - 1, K); p.px(x, y + 1, t.dd); p.px(x + 1, y + 1, t.dd); }
    }
    if (q !== 'flat') p.rect(q === 'lean' ? 5 : 9, y + 2, q === 'full' ? 1 : 2, 1, t.dd);
  };
}

// ----------------------------------------------------------------- rollers
export interface Roller { shell: Tone; ball: Tone; /** Size against the big one. */ k: number; straw: boolean; r: number; horn: string }
/** The ball, turned by a third for each picture. */
export function ballOf(p: Pix, x: number, y: number, o: Roller, turn: number, big = 0): void {
  const r = o.r + big;
  p.ball(x, y, r, r, o.ball.b, o.ball.d, o.ball.l);
  if (o.straw) {
    // Wound round and round; a few stalks stick out.
    p.map((u, v, c) => {
      if (Math.hypot(u + 0.5 - x, v + 0.5 - y) > r || (c !== o.ball.b && c !== o.ball.l)) return undefined;
      const a = turn * 1.05;
      const w = (u - x) * Math.sin(a) + (v - y) * Math.cos(a) + Math.sin(u * 0.9 + v * 0.7) * 0.6;
      return Math.abs(Math.round(w)) % 3 === 0 ? o.ball.d : undefined;
    });
    for (let i = 0; i < 4; i++) {
      const a = turn * 0.6 + i * 1.6 + 0.3;
      for (const n of [0.4, 1.3]) p.px(x + Math.cos(a) * (r + n), y + Math.sin(a) * (r + n), n < 1 ? o.ball.b : o.ball.l);
    }
  } else {
    for (let i = 0; i < 6; i++) p.px(x + Math.cos(turn * 0.35 + i * 1.05) * r * 0.55, y + Math.sin(turn * 0.35 + i * 1.05) * r * 0.55, i % 2 ? o.ball.dd : o.ball.ll);
    p.px(x + Math.cos(turn) * r * 0.2, y + Math.sin(turn) * r * 0.2, o.ball.d);
  }
}
export const ROLLER_POSES = [
  'rest', 'walk', 'wind', 'wind2', 'attack', 'alone', 'alone2', 'alone_wind', 'alone_attack', 'flip', 'flip2', 'hurt',
  'front', 'front_walk', 'front_wind', 'front_attack', 'back', 'back_walk', 'back_wind', 'back_attack', 'ball0', 'ball1', 'ball2',
] as const;
/** The beetle itself, seen from the side with its ball to the left of it: it pushes backwards, hind legs up. */
export function roller(p: Pix, q: string, o: Roller): void | (() => void) {
  const b = o.shell;
  const k = o.k;
  const cx = p.w / 2;
  const foot = p.h - 1;
  if (q.startsWith('ball')) return ballOf(p, cx, foot - o.r, o, Number(q[4]));
  const s = (n: number): number => n * k;
  if (q.startsWith('flip')) {
    const w = 7.4 * k;
    p.ball(cx, foot - 5 * k, w, 4.6 * k, '#d8b98a', '#a8804e', '#f0dcb0');
    p.rect(cx - w, foot - 3 * k, w * 2, 3 * k, b.d);
    p.rect(cx + w - 1, foot - 5 * k, 3 * k + 1, 3 * k + 1, b.b);
    return () => {
      const a = q === 'flip2' ? 2 : -1;
      for (const x of [-5, -2, 2, 5]) thin(p, [[cx + x * k, foot - 8 * k], [cx + x * k + a, foot - 10 * k], [cx + x * k + a + (x < 0 ? -1 : 1), foot - 12 * k]], b.dd);
      daze(p, Math.round(cx + w), Math.round(foot - 5 * k));
      p.line(cx - 3 * k, foot - 5 * k, cx + 3 * k, foot - 5 * k, '#a8804e');
    };
  }
  if (q.startsWith('front') || q.startsWith('back')) {
    // In front of it the ball: its back end and the braced legs. From behind: its head.
    const back = q.startsWith('back');
    const dip = q.endsWith('wind') ? 2 : q.endsWith('attack') ? -1 : 0;
    const w = q.endsWith('walk') ? 1 : 0;
    const y = foot - s(7) + dip * 0.5;
    p.ball(cx, y, s(6.6), s(6), b.b, b.d, b.l);
    p.line(cx, y - s(5), cx, y + s(3), b.dd);
    if (back) {
      p.ell(cx, y + s(4.6), s(4), s(2.6), b.d);
      p.poly([cx - 1.5, y + s(4), cx, y + s(0.5), cx + 1.5, y + s(4)], o.horn);
    } else p.rect(cx - s(3), y + s(3), s(6), 1, b.dd);
    return () => {
      for (const [n, d] of [[-1, w], [1, -w]] as const) {
        const up = q.endsWith('wind') ? 3 : q.endsWith('attack') ? -1 : 0;
        for (const yy of [0, 3]) thin(p, [[cx + n * s(6), y + s(yy)], [cx + n * s(9), y + s(yy) - 1 + d], [cx + n * s(9), y + s(yy + 4) - (back ? 0 : up)]], b.dd);
      }
      if (back) for (const x of [cx - s(3), cx + s(2)]) { p.px(x, y + s(5), WHITE); p.px(x, y + s(5) + 1, K); }
    };
  }
  // From the side: head low to the right, hind legs up against the ball.
  const alone = q.startsWith('alone');
  const dive = q.startsWith('wind') ? 2 : q === 'attack' ? 3 : alone ? 0 : q === 'hurt' ? -1 : 1;
  const x = cx - s(7) + (q === 'alone_attack' ? 2 : 0);
  const y = foot - s(9) + (q === 'hurt' ? 2 : q === 'wind2' ? 1 : 0);
  p.poly([x + s(1), y + s(4), x + s(4), y - s(2 + dive), x + s(9), y - s(2 + dive), x + s(12), y + s(2), x + s(11), y + s(6), x + s(2), y + s(7)], b.b);
  p.poly([x + s(3), y - s(1 + dive), x + s(8), y - s(2 + dive), x + s(7), y, x + s(2), y + s(2)], b.l);
  if (k > 0.9) p.line(x + s(3), y + s(5), x + s(10), y, b.dd);
  else p.px(x + s(5), y - s(1), b.ll);
  const down = q === 'alone_wind' ? 2 : q === 'alone_attack' ? -1 : 0;
  p.poly([x + s(9), y + s(1) + down, x + s(14), y + s(3) + down, x + s(14), y + s(6) + down, x + s(9), y + s(7)], b.d);
  p.poly([x + s(13), y + s(3) + down, x + s(16.5), y + s(1) + down - (alone ? 1 : 0), x + s(15), y + s(5) + down], o.horn);
  if (!alone && q !== 'hurt') {
    p.line(x + s(3), y + s(2), x - s(1), y + s(q === 'walk' ? -1 : -3), b.d);
    p.line(x + s(4), y, x + (q === 'attack' ? -3 : 0), y - s(5), b.b);
  }
  return () => {
    const n = q === 'walk' || q === 'alone2' ? 1 : 0;
    for (const u of [3, 6, 10]) p.line(Math.round(x + s(u)), Math.round(y + s(6)), Math.round(x + s(u) + (u === 6 ? -n : n)), foot, b.dd);
    const ex = Math.round(x + s(12));
    const ey = Math.round(y + s(3)) + down;
    if (q === 'hurt') daze(p, ex - 1, ey - 1);
    else { p.px(ex, ey, WHITE); p.px(ex, ey + 1, K); }
    if (q === 'alone_wind') for (const u of [0, 3]) p.px(x + u, foot, o.ball.l);
    if (q === 'wind' || q === 'wind2') { p.rect(x + s(15), foot, 3, 1, o.ball.l); p.px(x + s(16), foot - (q === 'wind' ? 1 : 2), o.ball.ll); }
  };
}
export const HAY: Roller = { shell: tone('#8a5a3c'), ball: tone('#d3aa4c'), k: 0.86, straw: true, r: 5.6, horn: '#4a2f22' };

// ------------------------------------------------------------- bucket crab
const TIN = tone('#8fa6b0');
const CRAB = tone('#d9603e');
export function bucket(p: Pix, x: number, y: number): void {
  p.poly([x + 2, y, x + 10, y, x + 12, y + 10, x, y + 10], TIN.b);
  p.poly([x + 2, y, x + 4, y, x + 3, y + 10, x, y + 10], TIN.l);
  p.poly([x + 8, y, x + 10, y, x + 12, y + 10, x + 9, y + 10], TIN.d);
  p.rect(x + 1, y + 3, 10, 1, TIN.d);
  p.rect(x + 2, y, 8, 1, TIN.ll);
  p.rect(x, y + 9, 12, 1, TIN.d);
  p.rect(x, y + 9, 4, 1, TIN.ll);
  p.px(x + 8, y + 5, '#a8693e');
  p.px(x + 9, y + 6, '#a8693e');
  p.px(x + 8, y + 6, '#c78a4e');
}
function claw(p: Pix, x: number, y: number, open: boolean, s: number, t: Tone): void {
  p.ell(x + 0.5, y + 0.5, 2, 2, t.b);
  p.px(x - 1, y - 1, t.l);
  p.px(x, y + 1, t.d);
  if (!open) return;
  p.px(x, y - 1, null);
  p.px(x, y - 2, null);
  p.px(x + s, y - 2, t.l);
  p.px(x - s, y - 2, t.b);
}
/** The soft thing under the house: a crab seen from in front, eyes on stalks. */
export function bareCrab(p: Pix, x: number, foot: number, t: Tone, step: number, arms: 'down' | 'up'): () => void {
  for (const d of [-5, -3, 3, 5]) p.px(x + d + (d < 0 ? -step : step), foot, t.d);
  p.ball(x, foot - 3.4, 5, 3, t.b, t.d, t.ll);
  for (const s of [-1, 1]) claw(p, x + s * 6.6, foot - (arms === 'up' ? 8 : 3), arms === 'up', 1, t);
  return () => {
    for (const s of [-2, 1]) { p.px(x + s, foot - 7, t.d); p.rect(x + s, foot - 9, 2, 2, WHITE); p.px(x + s + (s > 0 ? 1 : 0), foot - 8, K); }
    p.rect(x - 1, foot - 3, 2, 1, K);
  };
}
function bucketCrab(p: Pix, q: string): void | (() => void) {
  if (q === 'bare' || q === 'bare2' || q === 'bare_hurt') return bareCrab(p, 9, 14, CRAB, q === 'bare2' ? 1 : 0, q === 'bare_hurt' ? 'up' : 'down');
  const shut = q === 'shut';
  const walk = q === 'walk';
  const y = 2 + (shut ? 1 : walk ? -1 : q === 'hurt' ? 1 : 0);
  const sl = walk ? 1 : 0;
  if (!shut) {
    for (const x of walk ? [3, 6, 11, 14] : [4, 6, 11, 13]) { p.px(x, 13, CRAB.d); p.px(x + (x < 9 ? -1 : 1), 14, CRAB.dd); }
    p.rect(5, 10, 8, 4, CRAB.b);
    p.rect(5, 13, 8, 1, CRAB.d);
  }
  bucket(p, 3 + sl * 0, y);
  if (walk) { p.rect(4, y - 1, 8, 1, TIN.ll); p.px(12, y, TIN.d); }
  if (shut) return () => { p.px(7, y + 10, WHITE); p.px(10, y + 10, WHITE); };
  if (q === 'wind' || q === 'wind2') {
    const up = q === 'wind2' ? 1 : 0;
    claw(p, 2, 4 - up, true, 1, CRAB);
    claw(p, 15, 4 - up, true, 1, CRAB);
    for (const x of [3, 14]) { p.px(x, 7, CRAB.d); p.px(x, 9, CRAB.d); }
  } else if (q === 'attack' || q === 'attack2') {
    claw(p, 2, 9, q === 'attack', 1, CRAB);
    claw(p, 5, 13, q === 'attack2', 1, CRAB);
    p.rect(7, 12, 4, 2, CRAB.l);
  } else if (q === 'flick' || q === 'flick2') {
    // One claw deep in the sand, then up with it.
    if (q === 'flick') { p.ell(2, 13.6, 2.4, 1.4, '#d9c08a'); p.line(4, 11, 2, 13, CRAB.b); } else claw(p, 2, 5, true, 1, CRAB);
    claw(p, 15, 11, false, 1, CRAB);
  } else { claw(p, 2, 11, walk, 1, CRAB); claw(p, 15, 11, walk, 1, CRAB); }
  return () => {
    const e = y + 9;
    for (const x of [6, 10]) {
      p.rect(x, e, 2, 2, WHITE);
      if (q === 'hurt') p.rect(x, e, 2, 1, K);
      p.px(x + (q.startsWith('wind') ? 0 : 1), e + 1, K);
    }
    if (q === 'flick') for (const [x, v] of [[0, 11], [5, 12], [1, 9]] as const) p.px(x, v, '#d9c08a');
    if (q === 'flick2') for (const [x, v] of [[0, 1], [4, 0], [1, 9], [0, 12], [4, 2]] as const) p.px(x, v, '#e8d49a');
  };
}

// --------------------------------------------------------------- clockhead
function clockhead(p: Pix, q: string): () => void {
  const g = tone('#6fa04a');
  const f = tone('#e9e6d8');
  const core = tone('#a87a4a');
  const bald = q.startsWith('bald') || q === 'sow' || q === 'sow2';
  const lean = q === 'wind' ? 1 : q === 'wind2' ? 2 : q === 'attack' ? -1 : q === 'nod' ? -1 : 0;
  const big = q === 'wind' ? 0.7 : q === 'wind2' ? 1.5 : 0;
  const low = q === 'sow' ? 5 : q === 'sow2' ? 6 : q === 'hurt' ? 3 : 0;
  const cy = (q === 'walk' ? 8 : 7) + low + (q === 'wind2' ? 1 : 0);
  const cx = 9 + lean;
  const run = q === 'walk' || q === 'bald2';
  p.line(9, 17, cx, cy + 3, g.b);
  p.line(10, 17, cx + 1, cy + 3, g.d);
  p.poly([9, 15, 4, run ? 16 : 17, 3, 19, 8, 18], g.b);
  p.poly([10, 15, 15, run ? 18 : 17, 15, 19, 11, 19], g.d);
  p.px(5, 17, g.l);
  p.px(6, 17, g.l);
  if (q.startsWith('wind')) { p.px(6, 14, g.b); p.px(5, 13, g.l); p.px(13, 14, g.d); p.px(14, 13, g.b); }
  if (bald) p.ball(cx, cy + 2, 3.4, 3.2, core.b, core.d, core.l);
  else {
    p.ell(cx, cy, 6 + big, Math.min(cy, 6 + big * 0.6), f.b);
    p.map((x, y, c) => {
      if (c !== f.b) return undefined;
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const a = Math.atan2(dy, dx);
      const r = Math.hypot(dx, dy);
      if (r > 5.2 + big && Math.round(a * 3.2 + 9) % 2) return null;
      if (q === 'hurt' && r > 3.6 && dx > 1 && dy < 1) return null;
      if (dy > 2.4) return '#c3c4bc';
      if (dx + dy < -4) return '#ffffff';
      return Math.round(a * 5 + 20) % 3 === 0 && r > 3 ? '#cfd0c4' : undefined;
    });
    p.ell(cx, cy + 0.6, 3.1, 2.8, core.b);
    p.px(cx - 2, cy - 1, core.l);
    p.px(cx - 1, cy - 2, core.l);
  }
  return () => {
    const ey = bald ? cy + 1 : cy;
    if (q === 'bald2') for (const [x, y] of [[16, 17], [17, 15], [15, 19]] as const) p.px(x, y, '#cfc0a0');
    if (q === 'sow' || q === 'sow2') {
      // Eyes shut with effort, a green tip on the crown.
      p.rect(cx - 2, ey, 2, 1, K);
      p.rect(cx + 1, ey, 2, 1, K);
      p.px(cx, cy - 2, g.l);
      if (q === 'sow2') { p.px(cx - 1, cy - 3, WHITE); p.px(cx + 1, cy - 3, WHITE); }
      return;
    }
    if (bald) {
      for (const x of [cx - 2, cx + 1]) p.rect(x, ey, 2, 2, WHITE);
      p.px(cx - 1, ey + 1, K);
      p.px(cx + 1, ey + 1, K);
      p.px(cx, ey + 3, K);
      return;
    }
    if (q === 'hurt') { p.rect(cx - 3, ey, 2, 1, K); p.rect(cx + 1, ey, 2, 1, K); return; }
    eye(p, cx - 2, ey);
    eye(p, cx + 1, ey);
    if (q.startsWith('wind')) { p.px(cx - 3, ey + 2, '#e8927a'); p.px(cx + 2, ey + 2, '#e8927a'); }
    if (q === 'attack') {
      p.rect(cx - 1, ey + 2, 2, 2, K);
      for (const [x, y] of [[1, 3], [2, 9], [0, 6], [3, 13]] as const) { p.rect(x, y, 2, 1, '#ffffff'); p.px(x, y + 1, core.b); }
    }
  };
}

// ------------------------------------------------------------------ turnip
function turnip(p: Pix, q: string): void | (() => void) {
  const g = tone('#5f9a4a');
  const v = tone('#a65a92');
  const w = tone('#efe6cc');
  const so = tone('#80603e');
  const leaves = (cx: number, y: number, up: number, sw: number): void => {
    p.poly([cx, y, cx - 5 - sw, y - 3 - up, cx - 3 - sw, y - 6 - up, cx, y - 2], g.b);
    p.poly([cx, y, cx + 5 - sw, y - 2 - up, cx + 4 - sw, y - 6 - up, cx + 1, y - 2], g.d);
    p.poly([cx - 1, y, cx - 2 - sw, y - 7 - up, cx + 1 - sw, y - 7 - up, cx + 1, y], g.l);
    p.line(cx, y, cx - sw, y - 5 - up, g.d);
  };
  if (q === 'hidden') {
    p.ell(8, 15, 5.5, 2, so.b);
    p.rect(4, 14, 3, 1, so.l);
    p.ell(8, 14, 2.6, 1.5, v.b);
    leaves(8, 14, 0, 0);
    return;
  }
  if (q === 'dead' || q === 'peek') {
    p.ball(6, 13, 4.6, 3.6, w.b, w.d, WHITE);
    p.rect(8, 10, 2, 6, v.b);
    p.poly([10, 13, 15, 9, 15, 13], g.b);
    p.poly([10, 13, 15, 16, 12, 16], g.d);
    return () => {
      p.px(4, 14, '#d9603e');
      if (q === 'dead') { p.px(3, 12, K); p.px(5, 12, K); } else { p.rect(2, 11, 2, 2, WHITE); p.px(3, 12, K); p.px(5, 12, K); }
    };
  }
  const sit = q === 'sit' || q === 'hurt';
  const dy = q === 'walk' || q === 'walk2' ? -1 : q === 'attack' ? -2 : q === 'wind' ? 1 : q === 'wind2' ? 2 : sit ? 2 : 0;
  const s = q === 'walk' ? 1 : q === 'walk2' ? -1 : 0;
  const thinner = q === 'wind' ? 0.8 : q === 'wind2' ? 1.4 : 0;
  if (sit) { p.rect(2, 15, 3, 2, w.d); p.rect(11, 15, 3, 2, w.d); } else {
    p.rect(5 - s, 15 + (q === 'attack' ? -1 : 0), 2, 2, w.d);
    p.rect(9 + s, 15 - Math.abs(s), 2, 2, w.d);
  }
  p.ball(8, 11 + dy, 5 + thinner * 0.4, 4.4 - thinner, w.b, w.d, WHITE);
  p.map((x, y, c) => (y < 9.5 + dy + (hash(x, 1, 3) < 0.5 ? 0.6 : 0) && c !== w.d ? (x < 7 ? v.l : v.b) : undefined));
  leaves(8, 8 + dy, q.startsWith('wind') ? -2 : 0, q === 'walk' ? -1 : q === 'walk2' ? 1 : q === 'attack' ? 2 : sit ? -2 : 0);
  return () => {
    if (sit) { for (const x of [5, 9]) p.rect(x, 11 + dy, 2, 1, K); p.px(7, 13 + dy, K); p.px(3, 5, GOLD); p.px(13, 4, GOLD); return; }
    eye(p, 5, 10 + dy);
    eye(p, 9, 10 + dy);
    if (q === 'attack' || q.startsWith('wind')) for (const x of [4, 5, 10, 11]) p.px(x, 9 + dy + (x === 5 || x === 10 ? 0 : -1), K);
    else { p.px(4, 12 + dy, '#e8a0a0'); p.px(11, 12 + dy, '#e8a0a0'); }
    p.px(7, 13 + dy, K);
    p.px(8, 13 + dy, K);
  };
}

// -------------------------------------------------------------- sheaf crow
const STRAW = tone('#dcb45c');
const PLUME = tone('#3a3550');
const BEAK = '#e09a3a';
function sheafCrow(p: Pix, q: string): () => void {
  const legs = (dy: number, a: number): void => {
    p.line(8, 19 + dy, 8 - a, 23, BEAK);
    p.line(11, 19 + dy, 11 + a, 23, BEAK);
    for (const x of [8 - a, 11 + a]) p.rect(x - 1, 24, 3, 1, BEAK);
  };
  if (q.startsWith('bare')) {
    const up = q === 'bare2';
    legs(up ? -1 : 0, up ? 3 : 1);
    if (up) p.poly([12, 12, 19, 4, 18, 11, 12, 17], PLUME.b);
    p.ball(10, 15, 4.6, 5, PLUME.b, PLUME.dd, PLUME.l);
    p.ball(9, 9, 3.4, 3.2, PLUME.b, PLUME.d, PLUME.l);
    p.poly(up ? [13, 15, 19, 14, 14, 19] : [13, 14, 19, 18, 13, 19], PLUME.d);
    p.poly([6, 9, 1, 11, 6, 12], BEAK);
    p.px(9, 5, PLUME.b);
    p.px(11, 5, PLUME.b);
    return () => {
      if (q === 'bare_hurt') { p.rect(7, 8, 2, 1, WHITE); p.px(3, 5, PLUME.l); p.px(15, 6, PLUME.l); p.px(17, 9, PLUME.l); return; }
      p.px(8, 8, WHITE);
      p.px(7, 8, K);
      p.ell(2.5, 13, 1.6, 1.6, GOLD);
      p.px(2, 12, WHITE);
    };
  }
  const hid = q === 'hidden' || q === 'hidden2';
  const dy = hid ? 3 : q === 'walk' ? -1 : q === 'wind' ? 2 : q === 'wind2' ? 1 : q === 'attack' ? -1 : q === 'hurt' ? 2 : 0;
  const lean = q === 'attack' ? -2 : q.startsWith('wind') ? 1 : q === 'hurt' ? 2 : 0;
  if (!hid) legs(dy, q === 'walk' ? 2 : q === 'wind2' ? 2 : 0);
  p.poly([8, 12 + dy, 12, 12 + dy, 16, 21 + dy, 4, 21 + dy], STRAW.b);
  p.poly([10, 12 + dy, 12, 12 + dy, 16, 21 + dy, 12, 21 + dy], STRAW.d);
  p.poly([8, 13 + dy, 12, 13 + dy, 17 + lean, 4 + dy, 3 + lean, 4 + dy], STRAW.b);
  p.poly([11, 13 + dy, 12, 13 + dy, 17 + lean, 4 + dy, 13 + lean, 4 + dy], STRAW.d);
  for (let i = 0; i < 7; i++) {
    const x = 3 + i * 2.2 + lean;
    const y = 2 + dy + (i % 2) + Math.abs(i - 3) * 0.5;
    p.rect(x, y, 2, 3, i < 3 ? STRAW.l : i > 4 ? STRAW.d : STRAW.b);
    p.px(x, y + 1, STRAW.ll);
    p.px(x + 1, y + 2, STRAW.dd);
  }
  for (const x of [6, 9, 13]) p.line(x, 20 + dy, 9 + (x - 9) / 3, 13 + dy, STRAW.dd);
  p.rect(7, 12 + dy, 6, 2, '#a8483a');
  p.rect(7, 12 + dy, 2, 1, '#d97a5a');
  if (q.startsWith('wind') || q === 'attack') {
    const y = q === 'attack' ? 8 : q === 'wind2' ? 3 : 5;
    p.poly([4, 11 + dy, q === 'attack' ? 0 : 1, y, 0, y + 3, 5, 14 + dy], PLUME.b);
    p.poly([15, 11 + dy, 19, y, 20, y + 3, 14, 14 + dy], PLUME.d);
  }
  return () => {
    if (hid) { if (q === 'hidden') { p.px(8, 9 + dy, K); p.px(11, 9 + dy, K); } return; }
    p.rect(6 + lean, 7 + dy, 7, 4, K);
    if (q === 'hurt') { p.rect(7 + lean, 9 + dy, 2, 1, GOLD); p.rect(11 + lean, 9 + dy, 1, 1, GOLD); } else {
      p.rect(7 + lean, 8 + dy, 2, 2, GOLD);
      p.rect(11 + lean, 8 + dy, 1, 2, GOLD);
      p.px(8 + lean, 9 + dy, K);
    }
    p.poly([7 + lean, 10 + dy, 2 + lean + (q === 'attack' ? -1 : 0), 11.5 + dy, 9 + lean, 13 + dy], BEAK);
    p.px(8 + lean, 12 + dy, '#8f6030');
  };
}

const SLIME_POSES = ['rest', 'walk', 'flat', 'hop', 'lean', 'full', 'hurt'];
const GRASS = tone('#6fae5a');
export const FOES: FoePainter[] = [
  {
    id: 'meadow_slime', w: 18, h: 15, shadow: 7,
    poses: MEALS.flatMap((m) => SLIME_POSES.map((q) => (m ? `${m}_${q}` : q))),
    paint(p, q) {
      const [m, pose] = q.includes('_') ? q.split('_') : ['', q];
      return lump(p, pose!, GRASS, '#bfe89a', m!);
    },
  },
  { id: 'field_beetle', w: 24, h: 18, shadow: 6, poses: ROLLER_POSES, paint: (p, q) => roller(p, q, HAY) },
  { id: 'bucket_crab', w: 18, h: 16, shadow: 7, poses: ['rest', 'walk', 'shut', 'wind', 'wind2', 'attack', 'attack2', 'flick', 'flick2', 'bare', 'bare2', 'bare_hurt', 'hurt'], paint: bucketCrab },
  { id: 'clockhead', w: 18, h: 20, shadow: 4, poses: ['rest', 'walk', 'nod', 'wind', 'wind2', 'attack', 'bald', 'bald2', 'sow', 'sow2', 'hurt'], paint: clockhead },
  { id: 'runaway_turnip', w: 16, h: 18, shadow: 4, poses: ['rest', 'walk', 'walk2', 'hidden', 'wind', 'wind2', 'attack', 'sit', 'dead', 'peek', 'hurt'], paint: turnip },
  { id: 'sheaf_crow', w: 20, h: 26, shadow: 6, poses: ['rest', 'walk', 'hidden', 'hidden2', 'wind', 'wind2', 'attack', 'bare', 'bare2', 'bare_hurt', 'hurt'], paint: sheafCrow },
];

const meals = (what: string): ThingPainter => ({ id: `meal_${what || 'daisy'}`, w: 7, h: 7, frames: 1, paint: (p) => meal(p, 3, 4, what) });
export const THINGS: ThingPainter[] = [
  ...MEALS.map(meals),
  { id: 'hay_ball', w: 15, h: 15, frames: 3, paint: (p, f) => ballOf(p, 7.5, 8, HAY, f) },
  // Its last ball rolls on and falls apart.
  { id: 'hay_off', w: 17, h: 15, frames: 4, paint: (p, f) => { if (f < 3) return ballOf(p, 8.5, 8, HAY, f); p.poly([1, 14, 4, 11, 8, 10, 13, 11, 16, 14], HAY.ball.b); p.poly([9, 14, 12, 11, 16, 14], HAY.ball.d); for (const [x, y] of [[2, 9], [7, 7], [12, 8], [5, 12]] as const) p.line(x, y, x + 3, y - 1, HAY.ball.l); } },
  { id: 'bucket', w: 14, h: 13, frames: 2, paint: (p, f) => { if (f === 0) bucket(p, 1, 1); else { p.poly([1, 4, 11, 2, 11, 11, 1, 10], TIN.b); p.poly([1, 7, 11, 8, 11, 11, 1, 10], TIN.d); p.rect(1, 4, 2, 6, TIN.ll); p.ell(11, 6.6, 2, 4.4, TIN.dd); p.rect(4, 4, 1, 7, TIN.d); } } },
  { id: 'crab_dig', w: 10, h: 7, frames: 4, paint: (p, f) => { p.ell(5, 5.4, 4, 1.4, '#d9c08a'); if (f < 3) { p.rect(3, 2 + f, 4, 4 - f, CRAB.b); p.rect(3, 5, 4, 1, CRAB.d); } return () => { if (f < 2) { p.px(3, 1 + f, WHITE); p.px(6, 1 + f, WHITE); } }; } },
  { id: 'seed_stalk', w: 9, h: 9, frames: 1, paint: (p) => { p.poly([4, 5, 0, 7, 1, 9, 4, 8], '#6fa04a'); p.poly([5, 5, 9, 6, 8, 9, 5, 9], '#4f7a3a'); p.rect(4, 2, 1, 5, '#6fa04a'); p.rect(3, 1, 3, 2, '#a87a4a'); } },
  { id: 'turnip_top', w: 12, h: 8, frames: 1, paint: (p) => { p.poly([6, 7, 0, 5, 2, 1, 6, 5], '#5f9a4a'); p.poly([6, 7, 12, 5, 10, 1, 7, 5], '#3f6a3a'); p.poly([5, 7, 5, 0, 7, 0, 7, 7], '#8fb878'); } },
  { id: 'straw', w: 18, h: 8, frames: 1, paint: (p) => { p.poly([1, 7, 4, 3, 13, 2, 17, 7], STRAW.b); p.poly([9, 7, 13, 3, 17, 7], STRAW.d); for (const [x, y] of [[3, 5], [7, 3], [11, 5], [6, 6]] as const) p.rect(x, y, 3, 1, STRAW.ll); p.rect(8, 4, 3, 2, '#a8483a'); } },
  { id: 'crow_feather', w: 9, h: 6, frames: 2, paint: (p, f) => { p.poly(f ? [1, 5, 4, 1, 8, 1, 6, 4] : [0, 3, 4, 1, 9, 3, 4, 5], PLUME.b); p.line(1, 4, 7, 2, PLUME.l); } },
];
