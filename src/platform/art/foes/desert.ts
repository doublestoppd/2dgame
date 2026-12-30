// The desert: a beetle with a ball of sand, a snake that lives in a jar, and a handful of glass.
import { K, type Pix } from '../draw';
import { daze, thin, tone, WHITE, type FoePainter, type ThingPainter } from './kit';
import { ballOf, ROLLER_POSES, type Roller } from './south';

const DUNE: Roller = { shell: tone('#2f7f8a'), ball: tone('#c89a58'), k: 1.12, straw: false, r: 7, horn: '#1c4850' };

/** The scarab of the dunes: head down, a flat shovel with teeth for a face, and very long hind legs up on the ball. */
const GILD = '#f0c860';
function scarab(p: Pix, q: string): void | (() => void) {
  const b = DUNE.shell;
  const leg = (pts: [number, number][], spine: 1 | -1): void => {
    thin(p, pts.map(([x, y]) => [x + 1, y] as [number, number]), b.dd, true);
    thin(p, pts, b.d, true);
    const [x, y] = pts[1]!;
    p.px(x + spine, y - 1, b.dd); p.px(x + spine, y + 1, b.dd);
  };
  if (q.startsWith('ball')) return ballOf(p, 16, 18, DUNE, Number(q[4]));
  if (q.startsWith('flip')) {
    p.ball(15, 18, 9, 5, '#d8b98a', '#a8804e', '#f0dcb0');
    p.rect(6, 21, 18, 3, b.b); p.rect(6, 23, 18, 2, b.d);
    p.poly([23, 17, 29, 14, 31, 18, 31, 22, 24, 23], b.d);
    return () => {
      const a = q === 'flip2' ? 3 : -2;
      leg([[9, 15], [6 + a, 8], [2 + a, 3]], 1); leg([[13, 14], [13 - a, 7], [11 + a, 2]], 1);
      thin(p, [[18, 14], [20 + a, 9]], b.dd); thin(p, [[22, 15], [25 - a, 10]], b.dd);
      for (const x of [10, 14, 18]) p.line(x, 15, x, 20, '#a8804e');
      daze(p, 26, 17);
    };
  }
  if (q.startsWith('front') || q.startsWith('back')) {
    const back = q.startsWith('back');
    const w = q.endsWith('walk') ? 1 : 0;
    const up = q.endsWith('wind') ? 2 : q.endsWith('attack') ? -2 : 0;
    const y = 14 - (up > 0 ? 1 : 0);
    p.ball(16, y, 7, 7.4, b.b, b.d, b.l);
    p.rect(10, y - 3, 13, 1, GILD); p.rect(9, y + 1, 15, 1, GILD);
    if (back) {
      // Its shovel, seen from above: five teeth like rays.
      p.poly([10, y + 5, 22, y + 5, 24, y + 9, 8, y + 9], b.b);
      p.rect(10, y + 5, 7, 1, b.ll);
      for (const x of [8, 12, 16, 20, 23]) p.rect(x, y + 9, 1, 2, b.l);
    } else p.ell(16, y + 6, 3, 1.6, b.d);
    return () => {
      p.line(16, y - 7, 16, y + (back ? 4 : 7), b.dd);
      for (const [n, d] of [[-1, w], [1, -w]] as const) {
        // From in front: the two hind legs, bowed, longer than all of it.
        if (back) { leg([[16 + n * 6, y + 2], [16 + n * 10, y - 1 + d], [16 + n * 11, y + 9]], 1); leg([[16 + n * 5, y - 4], [16 + n * 10, y - 9 - up], [16 + n * 7, y - 12 - up]], 1); }
        else { leg([[16 + n * 5, y - 2], [16 + n * 13, y - 8 + d + up], [16 + n * 11, y + 7 - up * 2]], 1); leg([[16 + n * 6, y + 3], [16 + n * 10, y + 5 - d], [16 + n * 9, y + 11]], 1); }
      }
      if (back) for (const x of [12, 19]) { p.rect(x, y + 6, 2, 2, WHITE); p.px(x + 1, y + 7, K); }
    };
  }
  const alone = q.startsWith('alone');
  const step = q === 'walk' || q === 'alone2' ? 1 : 0;
  // How far the rump is up: with the ball nearly a handstand, without it flat on its feet.
  const up = alone ? 0 : q === 'wind' ? 6 : q === 'wind2' ? 7 : q === 'attack' ? 3 : q === 'hurt' ? 1 : 5;
  const dx = q === 'alone_attack' ? 2 : q === 'wind' || q === 'wind2' ? 1 : q === 'attack' ? -1 : 0;
  const nod = q === 'alone_wind' ? -3 : 0;
  const rx = 10 + dx;
  const ry = 15 - up;
  p.poly([rx - 2, ry + 2, rx + 1, ry - 4, rx + 6, ry - 5, rx + 14, 13, rx + 14, 19, rx + 8, 21, rx + 1, ry + 7], b.b);
  p.poly([rx - 1, ry, rx + 1, ry - 4, rx + 6, ry - 5, rx + 13, 12, rx + 9, 13, rx + 3, ry], b.l);
  p.poly([rx + 1, ry + 7, rx + 8, 21, rx + 14, 19, rx + 14, 17, rx + 7, 18], b.d);
  thin(p, [[rx + 6, ry - 4], [rx + 4, ry + 1], [rx + 2, ry + 6]], GILD, true);
  thin(p, [[rx + 11, 11 - (up > 4 ? 1 : 0)], [rx + 10, 15], [rx + 8, 20]], GILD, true);
  // The shovel: flat, broad, with teeth.
  const hx = rx + 14;
  const hy = 16 + nod;
  p.poly([hx - 1, hy - 3, hx + 3, hy - 2, hx + 7, hy + 5, hx + 6, hy + 7, hx, hy + 5], b.d);
  p.line(hx, hy - 3, hx + 6, hy + 4, b.ll);
  for (const [x, y] of [[hx + 7, hy + 3], [hx + 7, hy + 6], [hx + 4, hy + 8], [hx + 1, hy + 7]] as const) p.px(x, y, b.l);
  return () => {
    const foot = 25;
    if (q === 'hurt') { leg([[rx + 1, 17], [rx - 4, 12], [rx - 7, 17]], 1); leg([[rx + 5, 19], [rx + 3, 22], [rx + 1, foot]], 1); }
    else if (alone) { leg([[rx + 2, 18], [rx - 4 - step, 11], [rx - 7 + step, foot]], 1); leg([[rx + 6, 20], [rx + 3 + step, 19], [rx + 1 - step, foot]], 1); }
    else {
      const k = q === 'attack' ? -5 : q === 'wind' ? 3 : q === 'wind2' ? 4 : 0;
      leg([[rx + 1, ry + 2], [rx - 3 + k, Math.max(1, ry - 7)], [rx - 8 + k, ry + (q === 'attack' ? 0 : 2) - step]], 1);
      leg([[rx + 2, ry + 6], [rx - 3 + k, ry + 3 + step], [rx - 8 + k, ry + 9 + step]], 1);
    }
    leg([[rx + 11, 20], [rx + 12 - step, 22], [rx + 9 - step, foot]], 1);
    leg([[rx + 14, 19], [rx + 17, 22 + (nod ? -1 : 0)], [rx + 15 + step, foot]], 1);
    if (q === 'hurt') daze(p, hx + 1, hy);
    else { p.rect(hx + 1, hy, 2, 2, WHITE); p.px(hx + 2, hy + 1, K); }
    if (q === 'alone_wind') for (const u of [1, 5]) p.px(rx + 14 + u, foot, DUNE.ball.l);
    if (q === 'wind' || q === 'wind2') { p.rect(28, foot, 3, 1, DUNE.ball.l); p.px(29, foot - (q === 'wind' ? 1 : 2), DUNE.ball.ll); }
  };
}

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
  p.ell(x + 0.5, y + 0.5 - up, up ? 3.6 : 2.9, 2.9, GLASS.b);
  if (up) { p.ell(x + 0.5, y + 3 - up, 2.2, 1.4, GLASS.d); for (const s of [-1, 1]) p.line(x + (s < 0 ? 0 : 1) + s * 3, y + 1 - up, x + (s < 0 ? 0 : 1) + s * 3, y + 3 - up, GLASS.l); }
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
  if (q === 'stand') return bead(p, 14, 14, 4, 0);
  if (q === 'stand2') return bead(p, 14, 14, 5, 1);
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
    if (!q.startsWith('ride')) return scarab(p, q);
    // On top of its ball, arms going.
    const t = q === 'ride2' ? 1 : 0;
    ballOf(p, 16, 18, DUNE, t * 2, 0.4);
    const b = DUNE.shell;
    p.poly([8, 9, 11, 3 + t, 17, 2, 22, 5, 22, 11, 9, 11], b.b);
    p.poly([10, 7, 11, 3 + t, 17, 2, 14, 7], b.l);
    p.poly([21, 4, 25, 5, 30, 11, 28, 13, 21, 11], b.d);
    p.line(22, 4, 29, 10, b.ll);
    p.px(30, 9, b.l); p.px(30, 13, b.l); p.px(27, 14, b.l);
    return () => {
      thin(p, [[14, 2], [13, 6], [11, 10]], GILD, true);
      thin(p, [[19, 3], [19, 7], [17, 11]], GILD, true);
      for (const o of [0, 1]) thin(p, [[10 + o, 5], [5 + o, 1 + t * 2], [2 + o, 7 + t * 3]], o ? b.dd : b.d, true);
      p.px(5, 2 + t * 2, b.dd); p.px(4, 0 + t * 2, b.dd);
      p.line(11, 11, 8, 13, b.dd); p.line(18, 11, 20, 13, b.dd);
      p.rect(23, 7, 2, 2, WHITE); p.px(24, 8, K);
    };
  } },
  { id: 'jar_cobra', w: 26, h: 28, shadow: 7, noShadow: ['neck', 'head'], poses: ['rest', 'walk', 'hidden', 'peek', 'wind', 'wind2', 'attack', 'spit', 'hop', 'broken', 'broken2', 'broken_wind', 'hurt', 'neck', 'head'], paint: cobra },
  { id: 'glass_tick', w: 28, h: 20, shadow: 4, noShadow: ['hidden'], poses: ['rest', 'walk', 'hidden', 'stand', 'stand2', 'pile', 'pile2', 'pile_wind', 'hurt'], paint: ticks },
  { id: 'sand_lurker', w: 32, h: 20, shadow: 0, poses: ['rest', 'pit2', 'pit3', 'hidden', 'open', 'open2', 'shut', 'stuck', 'ridge', 'ridge2', 'foot', 'foot2', 'foot_wind', 'hurt'], paint: lurker },
];
export const THINGS: ThingPainter[] = [
  { id: 'sand_ball', w: 18, h: 18, frames: 3, paint: (p, f) => ballOf(p, 9, 9, DUNE, f) },
  { id: 'dune_off', w: 20, h: 18, frames: 4, paint: (p, f) => { if (f < 3) return ballOf(p, 10, 10, DUNE, f); p.poly([1, 17, 6, 13, 10, 12, 15, 14, 19, 17], SAND.b); p.poly([10, 17, 13, 13, 19, 17], SAND.d); p.rect(6, 13, 4, 1, SAND.l); p.ball(4, 15, 2, 1.6, DUNE.ball.b, DUNE.ball.d, DUNE.ball.l); } },
  { id: 'dune_shell', w: 32, h: 26, frames: 1, paint: (p) => scarab(p, 'flip') },
  { id: 'shards', w: 18, h: 8, frames: 1, paint: (p) => { p.poly([1, 6, 5, 1, 7, 6], CLAY.b); p.poly([8, 7, 11, 2, 14, 6], CLAY.d); p.poly([13, 7, 16, 3, 17, 7], CLAY.l); p.rect(3, 5, 3, 1, BAND); p.rect(10, 5, 2, 1, BAND); } },
  { id: 'glass_bead', w: 7, h: 7, frames: 1, paint: (p) => { p.ell(3.5, 3.5, 2.8, 2.8, GLASS.b); p.rect(4, 4, 2, 2, DEEP); return () => { p.px(2, 2, '#ffffff'); p.px(3, 2, '#ffffff'); }; } },
  { id: 'jaw_shell', w: 14, h: 8, frames: 1, paint: (p) => { p.ball(7, 5, 5.4, 3, JAW.b, JAW.d, JAW.l); p.line(3, 4, 1, 1, JAW.b); p.line(10, 4, 13, 1, JAW.b); } },
];
