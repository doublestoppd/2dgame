// The desert: a beetle with a ball of sand, a snake that lives in a jar, and a handful of glass.
import { K, type Pix } from '../draw';
import { thin, tone, WHITE, type FoePainter, type ThingPainter } from './kit';
import { ballOf, roller, ROLLER_POSES, type Roller } from './south';

const DUNE: Roller = { shell: tone('#2f7f8a'), ball: tone('#c89a58'), k: 1.12, straw: false, r: 7, horn: '#1c4850' };

// -------------------------------------------------------------- jar cobra
const CLAY = tone('#c8743e');
const SCALE = tone('#d8b04a');
const BAND = '#3f9a94';
const MARK = '#a8483a';
function neck(p: Pix, pts: readonly (readonly [number, number])[]): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x1, y1] = pts[i]!;
    const [x2, y2] = pts[i + 1]!;
    for (let k = 0; k <= 8; k++) {
      const x = x1 + ((x2 - x1) * k) / 8;
      const y = y1 + ((y2 - y1) * k) / 8;
      p.rect(x, y, 3, 2, SCALE.b);
      p.px(x, y, SCALE.l);
      p.px(x + 2, y + 1, SCALE.d);
    }
  }
}
function hood(p: Pix, x: number, y: number, wide: boolean): void {
  if (wide) {
    p.poly([x + 2, y - 2, x + 8, y + 3, x + 7, y + 8, x + 3, y + 10, x, y + 8, x - 3, y + 8, x - 4, y + 3], SCALE.b);
    p.poly([x + 4, y, x + 8, y + 3, x + 7, y + 8, x + 4, y + 9], SCALE.d);
    for (const yy of [4, 6, 8]) p.rect(x + 1, y + yy, 3, 1, '#f4e8b0');
    for (const yy of [4, 5]) { p.px(x - 2, y + yy, MARK); p.px(x + 6, y + yy, MARK); }
  }
  p.rect(x, y - 2, 5, 5, SCALE.b);
  p.rect(x, y - 2, 4, 1, SCALE.ll);
  p.rect(x + 4, y - 1, 1, 4, SCALE.d);
}
function jar(p: Pix, x0: number, y: number): void {
  p.ball(x0 + 5, y + 6, 6.4, 5.8, CLAY.b, CLAY.d, CLAY.l);
  p.rect(x0 + 1, y, 8, 2, CLAY.b);
  p.rect(x0 + 1, y, 8, 1, CLAY.ll);
  p.rect(x0, y + 5, 11, 2, BAND);
  for (let x = 0; x < 5; x++) p.px(x0 + x * 2 + 1, y + 5 + (x % 2), '#f0dcb0');
  p.line(x0 + 9, y + 7, x0 + 7, y + 10, CLAY.dd);
}
function cobra(p: Pix, q: string): void | (() => void) {
  const x0 = 9;
  if (q === 'neck') { p.rect(9, 20, 7, 3, SCALE.b); p.rect(9, 20, 7, 1, SCALE.l); p.rect(9, 22, 7, 1, SCALE.d); return; }
  if (q === 'head') {
    p.poly([5, 21, 12, 17, 17, 18, 17, 24, 12, 25], SCALE.b);
    p.poly([6, 21, 12, 17, 16, 18], SCALE.ll);
    p.poly([7, 23, 13, 23, 13, 26, 9, 26], '#8f3440');
    return () => { p.px(11, 19, K); p.px(12, 19, MARK); p.px(8, 23, WHITE); p.px(11, 23, WHITE); p.px(9, 25, WHITE); };
  }
  if (q.startsWith('broken')) {
    // Without its jar: long, thin and very much on the ground.
    const o = q === 'broken2' ? 1 : -1;
    const up = q === 'broken_wind' ? 6 : 0;
    const Y = 24;
    neck(p, [[22, Y], [18, Y - 2 + o], [14, Y + o * 0.6], [10, Y - 2 - o], [6, Y - 1], [4, Y - 4 - up]]);
    p.px(25, Y + 1, SCALE.d);
    hood(p, 3, Y - 7 - up, up > 0);
    const y = Y - 7 - up;
    return () => { p.px(3, y, K); p.px(6, y, K); if (up) { p.rect(3, y + 2, 4, 1, K); p.px(3, y + 3, WHITE); p.px(6, y + 3, WHITE); } else p.px(2, y + 2, '#d9603e'); };
  }
  const jy = q === 'hop' ? 13 : 15;
  let hx = x0 + 3;
  let hy = 6;
  const slip = q === 'hurt' ? 2 : 0;
  if (q === 'peek' || q === 'hop') { hy = jy - 4; hood(p, hx, hy, false); p.rect(hx + 1, hy + 2, 3, 4, SCALE.d); }
  else if (q === 'rest' || q === 'walk') { neck(p, [[x0 + 4, jy], [x0 + (q === 'walk' ? 3 : 5), 12], [x0 + 4, 9]]); hy = 4; hood(p, hx, hy, true); }
  else if (q === 'hurt') { neck(p, [[x0 + 4, jy], [x0 + 9, 12], [x0 + 11, 11]]); hx = x0 + 10; hy = 9 + slip; hood(p, hx, hy, false); }
  else if (q === 'wind' || q === 'wind2') { neck(p, [[x0 + 4, jy], [x0 + 8, 13], [x0 + 8, 9]]); hx = x0 + (q === 'wind2' ? 8 : 6); hy = 3; hood(p, hx, hy, true); }
  else if (q === 'spit') {
    neck(p, [[x0 + 4, jy], [x0 + 5, 11], [x0 + 3, 8]]);
    hx = x0 + 2; hy = 4;
    hood(p, hx, hy, false);
    p.ball(hx + 2, hy + 3, 5, 3.4, SCALE.b, SCALE.d, '#c8e890');
  } else if (q === 'attack') { neck(p, [[x0 + 4, jy], [x0 + 2, 13], [x0 - 4, 17], [1, 21]]); }
  jar(p, x0, jy);
  return () => {
    if (q === 'hidden') { p.rect(x0 + 2, jy, 6, 1, K); return; }
    if (q === 'attack') return;
    if (q === 'hurt') { p.px(hx, hy, K); p.px(hx + 3, hy, K); p.px(hx + 1, hy + 1, K); return; }
    p.px(hx, hy, K);
    p.px(hx + 3, hy, K);
    if (q === 'rest') { p.px(hx + 1, hy + 3, '#d9603e'); p.px(hx + 1, hy + 4, '#d9603e'); }
    if (q.startsWith('wind')) { p.px(hx, hy, '#d9603e'); p.px(hx + 3, hy, '#d9603e'); p.rect(hx, hy + 2, 4, 1, K); p.px(hx, hy + 3, WHITE); p.px(hx + 3, hy + 3, WHITE); }
    if (q === 'spit') p.rect(hx + 1, hy + 3, 2, 2, K);
    if (q === 'hop') { p.px(x0 - 2, 25, '#b8925a'); p.px(x0 + 12, 25, '#b8925a'); }
  };
}

// ------------------------------------------------------------ glass ticks
const GLASS = tone('#c8f0ea');
const DEEP = '#5aa0a8';
const DARK = '#2b5560';
function bead(p: Pix, x: number, y: number, up: number, step: number): () => void {
  p.ell(x + 0.5, y + 0.5 - up, 2.9, 2.9, GLASS.b);
  p.rect(x + 1, y + 1 - up, 2, 2, DEEP);
  p.px(x, y + 2 - up, DEEP);
  return () => {
    for (const s of [-1, 1]) {
      thin(p, [[x + s * 2, y + 1 - up], [x + s * 4 + step * s, y + 1 - up * 0.5], [x + s * 4, y + 4]], DARK);
      p.px(x + s * 2, y + 4, DARK);
    }
    p.px(x - 1, y - 1 - up, '#ffffff');
    p.px(x, y - 1 - up, '#ffffff');
    p.px(x + 1, y + 1 - up, K);
    p.px(x - 1, y + 1 - up, K);
  };
}
function ticks(p: Pix, q: string): void | (() => void) {
  if (q === 'hidden') { p.ell(14, 17, 3.4, 2, DEEP); return () => { p.px(13, 16, '#ffffff'); p.px(14, 16, '#ffffff'); p.px(13, 15, '#ffffff'); }; }
  if (q === 'rest') return bead(p, 14, 14, 0, 0);
  if (q === 'walk') return bead(p, 14, 13, 0, 1);
  if (q === 'stand') return bead(p, 14, 14, 6, 0);
  if (q === 'stand2') return bead(p, 14, 14, 7, 1);
  if (q === 'hurt') { p.ell(14, 15, 4.4, 2, GLASS.b); p.rect(13, 15, 4, 2, DEEP); return () => { for (const [x, y] of [[8, 10], [19, 9], [14, 7], [10, 16]] as const) p.px(x, y, '#ffffff'); p.px(12, 14, K); p.px(16, 14, K); }; }
  // On top of each other: a beetle of five beads.
  const run = q === 'pile2' ? 1 : 0;
  const rear = q === 'pile_wind' ? 3 : 0;
  for (const [x, y] of [[19, 13], [14, 14], [9, 14 - rear], [16, 8], [11, 8 - rear]] as const) {
    p.ell(x + 0.5, y + 0.5, 3.6, 3.4, GLASS.b);
    p.ell(x + 1.5, y + 1.8, 2, 1.8, DEEP);
  }
  p.poly([6, 13 - rear, 1, 10 - rear, 2, 15 - rear, 6, 17 - rear], GLASS.l);
  return () => {
    for (const x of [8, 13, 18]) { p.line(x, 16, x - 2 + run, 19, DARK); p.line(x + 3, 16, x + 4 - run, 19, DARK); }
    for (const [x, y] of [[18, 11], [13, 12], [8, 12 - rear], [15, 6], [10, 6 - rear]] as const) { p.px(x, y, '#ffffff'); p.px(x + 1, y, '#ffffff'); }
    p.px(6, 14 - rear, K); p.px(6, 15 - rear, K); p.px(9, 14 - rear, K); p.px(9, 15 - rear, K);
  };
}

// ------------------------------------------------------------ funnel jaw
const SAND = tone('#c9a05a');
const JAW = tone('#8a4a32');
function funnel(p: Pix, turn: number, wide: number): void {
  p.ell(16, 11, 15.6 * wide, 8.6 * wide, SAND.l);
  p.map((x, y, c) => {
    if (!c) return undefined;
    const dx = (x + 0.5 - 16) / 15.6 / wide;
    const dy = (y + 0.5 - 11) / 8.6 / wide;
    const r = Math.hypot(dx, dy);
    const a = (Math.atan2(dy, dx) / Math.PI + 1) / 2;
    const w = (r * 3.2 + a + turn / 3) % 1;
    if (r < 0.24) return '#4a3018';
    if (r < 0.42) return SAND.dd;
    return w < 0.4 ? SAND.d : w < 0.62 ? SAND.b : dy < 0 ? SAND.b : SAND.ll;
  });
}
function tongs(p: Pix, open: number, up: number): void {
  for (const s of [-1, 1]) {
    const X = (n: number): number => 16 + s * n;
    p.line(X(1), 12 - up, X(3 + open), 8 - up, JAW.b);
    p.line(X(1), 11 - up, X(3 + open), 7 - up, JAW.l);
    p.line(X(3 + open), 8 - up, X(2 + open), 3 - up, JAW.b);
    p.line(X(4 + open), 8 - up, X(3 + open), 3 - up, s < 0 ? JAW.l : JAW.d);
    p.px(X(1 + open), 2 - up, WHITE);
    p.px(X(2 + open), 5 - up, WHITE);
  }
}
function lurker(p: Pix, q: string): void | (() => void) {
  if (q === 'hidden') { p.ell(16, 12, 7, 3.4, SAND.d); p.ell(16, 12, 4, 1.8, SAND.dd); p.px(12, 8, SAND.ll); p.px(20, 7, SAND.ll); return; }
  if (q === 'ridge' || q === 'ridge2') {
    const o = q === 'ridge2' ? 1 : 0;
    // Something runs along under the sand.
    for (const [x, r] of [[24, 3], [18 + o, 4], [11, 5.4]] as const) { p.ell(x, 14, r + 1.5, r * 0.72, SAND.d); p.ell(x - 0.6, 13.6, r, r * 0.56, SAND.b); p.ell(x - 1.6, 12.8, r * 0.56, r * 0.3, SAND.ll); }
    for (const [x, y] of [[4, 11], [7 + o * 2, 7], [14, 8 - o]] as const) p.px(x, y, SAND.ll);
    return;
  }
  if (q.startsWith('foot') || q === 'hurt') {
    // Out in the open: a little round bug behind jaws that are too big for it.
    const w = q === 'foot2' ? 1 : 0;
    p.ball(16, 13, 6, 4.6, JAW.b, JAW.d, JAW.l);
    p.rect(12, 10, 8, 1, JAW.dd);
    p.rect(13, 13, 6, 1, JAW.dd);
    if (q === 'hurt') { p.line(10, 9, 5, 5, JAW.l); p.line(10, 8, 5, 4, JAW.b); p.line(22, 9, 27, 5, JAW.l); p.line(22, 8, 27, 4, JAW.b); }
    else tongs(p, q === 'foot_wind' ? 3 : 0, q === 'foot_wind' ? 1 : -1);
    return () => {
      for (const s of [-1, 1]) for (const y of [12, 15]) thin(p, [[16 + s * 6, y], [16 + s * (9 - w), y - 1], [16 + s * (10 + w), y + 3]], JAW.dd);
      if (q === 'hurt') { p.px(13, 12, K); p.px(18, 12, K); } else { p.px(13, 11, WHITE); p.px(18, 11, WHITE); p.px(13, 12, K); p.px(18, 12, K); }
    };
  }
  const n = q === 'pit2' ? 1 : q === 'pit3' ? 2 : 0;
  funnel(p, n, 1);
  tongs(p, q === 'open' ? 4 : q === 'open2' ? 5 : q === 'shut' ? -2 : q === 'stuck' ? 4 : 1, q === 'shut' ? 2 : 0);
  return () => {
    p.px(15, 12, WHITE); p.px(17, 12, WHITE);
    if (q === 'shut') for (const [x, y] of [[8, 4], [24, 4], [12, 1], [21, 2], [6, 8]] as const) p.rect(x, y, 2, 1, SAND.ll);
    if (q === 'stuck') for (const x of [11, 15, 19]) p.px(x, 13, '#ffffff');
  };
}

export const FOES: FoePainter[] = [
  { id: 'sand_skitter', w: 32, h: 26, shadow: 9, noShadow: ['ball0', 'ball1', 'ball2'], poses: [...ROLLER_POSES, 'ride', 'ride2'], paint: (p, q) => {
    if (!q.startsWith('ride')) return roller(p, q, DUNE);
    // On top of its ball, arms going.
    const t = q === 'ride2' ? 1 : 0;
    ballOf(p, 16, 18, DUNE, t * 2, 0.4);
    const b = DUNE.shell;
    p.poly([9, 10, 12, 3 + t, 18, 2, 22, 6, 22, 11], b.b);
    p.poly([11, 7, 13, 3 + t, 18, 2, 15, 6], b.l);
    p.poly([19, 5, 25, 7, 24, 11, 20, 11], b.d);
    p.poly([24, 7, 28, 4, 26, 10], DUNE.horn);
    return () => {
      thin(p, [[11, 5], [7, 2 + t * 3], [4, 3 + t * 4]], b.dd);
      thin(p, [[14, 3], [12, 0], [9, 1 - t]], b.dd);
      p.line(12, 10, 10, 12, b.dd); p.line(18, 10, 19, 12, b.dd);
      p.px(23, 7, WHITE); p.px(23, 8, K);
    };
  } },
  { id: 'jar_cobra', w: 26, h: 28, shadow: 7, noShadow: ['neck', 'head'], poses: ['rest', 'walk', 'hidden', 'peek', 'wind', 'wind2', 'attack', 'spit', 'hop', 'broken', 'broken2', 'broken_wind', 'hurt', 'neck', 'head'], paint: cobra },
  { id: 'glass_tick', w: 28, h: 20, shadow: 4, noShadow: ['hidden'], poses: ['rest', 'walk', 'hidden', 'stand', 'stand2', 'pile', 'pile2', 'pile_wind', 'hurt'], paint: ticks },
  { id: 'sand_lurker', w: 32, h: 20, shadow: 0, poses: ['rest', 'pit2', 'pit3', 'hidden', 'open', 'open2', 'shut', 'stuck', 'ridge', 'ridge2', 'foot', 'foot2', 'foot_wind', 'hurt'], paint: lurker },
];
export const THINGS: ThingPainter[] = [
  { id: 'sand_ball', w: 18, h: 18, frames: 3, paint: (p, f) => ballOf(p, 9, 9, DUNE, f) },
  { id: 'dune_off', w: 20, h: 18, frames: 4, paint: (p, f) => { if (f < 3) return ballOf(p, 10, 10, DUNE, f); p.poly([1, 17, 6, 13, 10, 12, 15, 14, 19, 17], SAND.b); p.poly([10, 17, 13, 13, 19, 17], SAND.d); p.rect(6, 13, 4, 1, SAND.l); p.ball(4, 15, 2, 1.6, DUNE.ball.b, DUNE.ball.d, DUNE.ball.l); } },
  { id: 'dune_shell', w: 32, h: 26, frames: 1, paint: (p) => roller(p, 'flip', DUNE) },
  { id: 'shards', w: 18, h: 8, frames: 1, paint: (p) => { p.poly([1, 6, 5, 1, 7, 6], CLAY.b); p.poly([8, 7, 11, 2, 14, 6], CLAY.d); p.poly([13, 7, 16, 3, 17, 7], CLAY.l); p.rect(3, 5, 3, 1, BAND); p.rect(10, 5, 2, 1, BAND); } },
  { id: 'glass_bead', w: 7, h: 7, frames: 1, paint: (p) => { p.ell(3.5, 3.5, 2.8, 2.8, GLASS.b); p.rect(4, 4, 2, 2, DEEP); return () => { p.px(2, 2, '#ffffff'); p.px(3, 2, '#ffffff'); }; } },
  { id: 'jaw_shell', w: 14, h: 8, frames: 1, paint: (p) => { p.ball(7, 5, 5.4, 3, JAW.b, JAW.d, JAW.l); p.line(3, 4, 1, 1, JAW.b); p.line(10, 4, 13, 1, JAW.b); } },
];
