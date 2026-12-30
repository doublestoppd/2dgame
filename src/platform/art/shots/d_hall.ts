// D1, the end of the citadel: a hall whose back wall is gone. He stands in the hole with his back to us and looks at
// what is left of his world. The throne is empty; somebody has put a spinning wheel and blankets on it.

import { along, dots, hash, noise, type Ramp, type Sheet } from './kit';
import { isle, tumbling } from './c_props';
import { pen, piece } from './d_tools';
import { between, type Env, type Shot } from './shot';

const X = 16, Y = 6, W = 192, H = 156;
/** The point everything runs to. */
const VX = 80, VY = 52;
const FLOOR = 58, FAR = 0.62;
/** x across, y down (floor 58, ceiling above), s the scale at that depth. */
const at = (x: number, y: number, s: number): [number, number] => [VX + x * s + X, VY + y * s + Y];
const STONE: Ramp = ['#0b0814', '#120d1f', '#1c1530', '#2a2044', '#3f3160', '#5f4c88'];
const FLOORY = VY + FLOOR * FAR;
const HOLE = [50, 88, 53, 66, 48, 52, 54, 36, 51, 22, 60, 13, 70, 15, 77, 6, 90, 10, 97, 5, 106, 18, 104, 32, 111, 44, 107, 60, 112, 76, 109, 88];

function wall(p: Sheet): void {
  // Side walls and ceiling run together into the dark.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x - X - VX, dy = y - Y - VY;
    const s = Math.max(Math.abs(dx) / 88, dy > 0 ? dy / FLOOR : -dy / 92, FAR);
    if (dy > 0 && dy / FLOOR >= Math.max(Math.abs(dx) / 88, FAR)) continue;
    const back = s === FAR;
    let v = back ? 0.36 - Math.hypot(dx / 260, dy / 200) : 0.3 - (s - FAR) * 0.2;
    // Courses of stone.
    const wy = dy / s, wz = back ? dx / s : 60 / s;
    const row = Math.floor(wy / 17), col = Math.floor(wz / (back ? 22 : 13) + (row & 1) * 0.5);
    v += (hash(row, col, back ? 7 : dx < 0 ? 8 : 9) - 0.5) * 0.1;
    if (Math.abs(wy / 17 - Math.round(wy / 17)) * 17 * s < 0.5) v -= 0.12;
    p.px(x, y, along(STONE, v, x, y, 0.3));
  }
  // The hole: broken all round, its edge lit from outside.
  const hole = HOLE.map((v, i) => v + (i % 2 ? Y : X));
  p.poly(hole, '#ff00ff');
  const out = p.d.slice();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (out[y * W + x] !== '#ff00ff') {
    const near = [1, 2, 3].find((k) => [[k, 0], [-k, 0], [0, k], [0, -k]].some(([a, b]) => out[(y + b!) * W + x + a!] === '#ff00ff'));
    if (near === 1) p.px(x, y, '#9a86c0'); else if (near === 2) p.px(x, y, '#5a4078'); else if (near === 3 && dots(x, y, 0.6)) p.px(x, y, '#3f3160');
  }
  p.map((_x, _y, c) => (c === '#ff00ff' ? null : undefined));
}

function floor(p: Sheet): void {
  for (let y = Math.round(FLOORY + Y); y < H; y++) for (let x = 0; x < W; x++) {
    const s = (y - Y - VY) / FLOOR, u = (x - X - VX) / s;
    if (Math.abs(u) > 90) continue;
    const z = 70 / s, row = Math.floor(z / 9), col = Math.floor(u / 18 + 0.5);
    // The path of light from the hole, narrowing in strength as it comes to us.
    const path = 1 - Math.abs(u) / (34 + (s - FAR) * 16);
    let v = 0.13 + (hash(row, col, 5) - 0.5) * 0.06 + Math.max(0, path) * (1.05 - (s - FAR) * 0.62) + (path > -0.4 ? 0.05 : 0);
    if (Math.abs(u / 18 + 0.5 - Math.round(u / 18 + 0.5)) * 18 * s < 0.5 || Math.floor((70 / ((y + 1 - Y - VY) / FLOOR)) / 9) !== row) v -= 0.13;
    p.px(x, y, along(['#0b0814', '#17112a', '#2a2044', '#443465', '#6a5594', '#a08cc4'], v, x, y, 0.38));
  }
  // His shadow lies all the way down it: the bell, then the head, and the horns nearest to us.
  const dark = '#17112a', o = (pts: number[]): number[] => pts.map((v, i) => (i % 2 ? v + Y : v + X - (pts[i + 1]! - 88) * 0.26));
  p.poly(o([68, 87, 92, 87, 91, 100, 88, 112, 84.4, 119, 84, 124, 81.6, 126, 78.4, 126, 76, 124, 75.6, 119, 72, 112, 69, 100]), dark);
  for (const m of [-1, 1]) p.poly(o([80 + m * 1, 119, 80 + m * 5.4, 122, 80 + m * 7.6, 134, 80 + m * 3, 126.4, 80, 125]), dark);
  // Grit along the foot of the hole.
  for (let i = 0; i < 34; i++) { const x = 46 + hash(i, 1, 3) * 70, y = FLOORY + 1 + hash(i, 2, 3) * 7; p.rect(x + X, y + Y, 1 + Math.round(hash(i, 3, 3) * 2), 1, i % 3 ? '#1c1530' : '#9a86c0'); }
}

function pillars(p: Sheet): void {
  for (const s of [0.76, 1.02, 1.5]) for (const m of [-1, 1]) if (m > 0 || s > 0.8) piece(p, (q) => {
    const w = 11 * s, [cx, foot] = at(m * 68, FLOOR, s), lean = -m * 7 * s;
    const top = -20;
    q.poly([cx - w / 2, foot, cx + w / 2, foot, cx + w / 2 + lean, top, cx - w / 2 + lean, top], STONE[1]!);
    q.map((x, y) => {
      const u = (x - (cx + lean * (foot - y) / (foot - top))) / (w / 2);
      const inner = -m * u;
      // Fluted: narrow bands, lit on the side that faces the hole.
      const f = Math.sin(u * 9), v = inner * 0.5 + 0.2 + f * 0.14 - (s - 0.76) * 0.42 + (noise(x, y, 9, 4) - 0.5) * 0.12;
      return STONE[Math.max(0, Math.min(5, Math.floor(v * 6)))]!;
    });
    q.rect(Math.round(cx - w * 0.72), Math.round(foot - 5 * s), Math.round(w * 1.44), Math.round(5 * s), STONE[s > 1.2 ? 0 : 2]!);
    q.rect(Math.round(cx - w * 0.72), Math.round(foot - 5 * s), Math.round(w * 1.44), 1, STONE[s > 1.2 ? 2 : 4]!);
    // Chips gone from the inner edge, and a long crack.
    for (let i = 0; i < 5; i++) { const y = hash(i, m + 3, 21) * (foot - 14); const ex = cx + lean * (foot - y) / (foot - top) - m * (w / 2); q.ell(ex, y, 1.4 * s, 2.4 * s, '#00ff00'); }
    q.map((_x, _y, c) => (c === '#00ff00' ? null : undefined));
  }, '#070510');
}

/** The throne, out of the light, put to better use. */
function throne(p: Sheet): void {
  const o = (v: number, i: number): number => v + (i % 2 ? Y : X);
  // Tall, straight and empty: a slab for a back, a seat, two arms. One thin line of light on the side of the hole.
  piece(p, (s) => {
    s.poly([20, 92, 20, 47, 25, 47, 25, 51, 37, 51, 37, 47, 42, 47, 42, 92].map(o), STONE[2]!);
    s.poly([24, 88, 24, 56, 38, 56, 38, 88].map(o), STONE[1]!); s.rect(24 + X, 55 + Y, 14, 1, STONE[0]!);
    s.rect(29 + X, 59 + Y, 4, 4, '#4a3a2c'); s.rect(29 + X, 59 + Y, 3, 1, '#8a7038');
    s.rect(18 + X, 88 + Y, 26, 4, STONE[3]!); s.rect(20 + X, 92 + Y, 22, 11, STONE[1]!);
    s.rect(17 + X, 78 + Y, 4, 11, STONE[2]!); s.rect(41 + X, 78 + Y, 4, 11, STONE[3]!);
    s.rim('#6f5a98', 1, 0, 1);
  }, '#070510');
  // Three blankets, folded and laid flat on the seat: soft, each a little askew, the fold round on the right, the loose ends on the left.
  for (const [y, x, w, sag, c, l] of [[83, 21, 20, 0.6, '#4e4238', '#6a5a46'], [78, 24, 16, 1, '#3c3650', '#565070'], [73.4, 22, 17, 1.4, '#54323e', '#744854']] as const) piece(p, (s) => {
    s.blob([x, y + 1.4, x + 3, y, x + w * 0.5, y + sag, x + w - 2, y - 0.4, x + w, y + 2, x + w - 1, y + 5, x + w * 0.5, y + 5 + sag * 0.6, x + 1, y + 5.4, x - 0.6, y + 3.6].map(o), c);
    s.rim(l, 0, -1, 1); s.curve([x, y + 3.6, x + w * 0.5, y + 3 + sag * 0.6, x + w - 4, y + 2.6].map(o), '#241a2c');
  }, '#070510');
  piece(p, (s) => {
    const cx = 48 + X, cy = 90 + Y;
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; s.px(Math.round(cx + Math.cos(a) * 7.4), Math.round(cy + Math.sin(a) * 7.4), a > 4.2 || a < 1 ? '#9a7450' : '#604838'); }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI + 0.3; s.line(Math.round(cx - Math.cos(a) * 6), Math.round(cy - Math.sin(a) * 6), Math.round(cx + Math.cos(a) * 6), Math.round(cy + Math.sin(a) * 6), '#4e3a34'); }
    s.rect(cx - 1, cy - 1, 2, 2, '#9a7450');
    s.line(cx - 6, cy + 13, cx - 1, cy + 1, '#604838'); s.line(cx + 6, cy + 13, cx + 1, cy + 1, '#604838'); s.line(cx + 5, cy + 8, cx + 10, cy - 3, '#604838');
    s.ell(cx + 10, cy - 5, 2, 3, '#8f7f74');
  }, null);
}

/** Him, from behind: a tall bell with horns, black against the light. f: how far his shoulders have come down. */
function lord(p: Sheet, f: number): void {
  const o = (v: number, i: number): number => v + (i % 2 ? Y : X), d = f;
  piece(p, (s) => {
    s.poly([76, 57, 84, 57, 87.4, 60 + d, 91.4, 64 + d, 92.4, 69 + d, 92.6, 75, 94, 81, 97, 88, 95, 89, 91, 88, 88, 89, 84, 88, 80, 89, 75, 88, 71, 89, 68, 88, 64, 89, 63, 88, 66, 81, 67.4, 75, 67.6, 69 + d, 68.6, 64 + d, 72.6, 60 + d].map(o), '#17101f');
    // Long folds, opening towards the hem; the patch, low on the left; the plates, only as two slopes of light.
    s.inside((q) => {
      for (const [a, b] of [[73.4, 69], [77.4, 75.6], [82, 83], [86.4, 90]] as const) q.poly([a - 0.4, 68 + d, a + 0.6, 68 + d, b + 1.8, 90, b - 1.4, 90].map(o), '#33244a');
      q.poly([67.6, 77, 72.4, 77.6, 71.6, 83, 66, 82.4].map(o), '#6a4e80');
      for (const m of [-1, 1]) q.poly([80 + m * 4, 59 + d, 80 + m * 7.4, 60 + d, 80 + m * 12, 64 + d, 80 + m * 12.6, 69 + d, 80 + m * 9, 65.4 + d].map(o), '#4c365f');
    });
    s.rim('#c0a4d8', 1, 0, 1, (_x, y) => y > 86 + Y); s.rim('#d8c8e4', -1, 0, 1, (_x, y) => y > 86 + Y);
  }, '#0b0814');
  const h = d * 0.5;
  for (const m of [-1, 1]) piece(p, (s) => { const c = pen(s, 80 + X, Y + h, 1, 0, 0, 0, m < 0); c.stroke([3, 53.6, 8, 53.8, 12, 50.4, 13.4, 45, 13, 40], [4.6, 4.4, 3.4, 2, 0.4], '#120d18'); }, '#0b0814');
  piece(p, (s) => {
    s.poly([75.8, 60, 75.2, 53, 77, 49.4, 80, 47.6, 83, 49.4, 84.8, 53, 84.2, 60].map((v, i) => o(v + (i % 2 ? h : 0), i)), '#17101f');
    s.rect(75 + X, Math.round(53 + h) + Y, 10, 2, '#e0c070'); s.rect(82 + X, Math.round(53 + h) + Y, 3, 2, '#a8842f');
  }, '#0b0814');
}

/** The two of us at the near end of the hall, black, each with one unbroken line of the light down the side of the hole. */
function us(p: Sheet): void {
  const o = (v: number, i: number): number => v + (i % 2 ? Y : X), ink = '#08060f', fill = '#14121d', line = '#a893c8';
  /** The first painted pixel of every row, and the tops of `top`. */
  const lit = (s: Sheet, from: number, to: number): void => { for (let y = from + Y; y < to + Y; y++) for (let x = 0; x < W; x++) if (s.get(x, y)) { s.px(x, y, line); break; } };
  piece(p, (s) => {
    // Legs apart, boots, a coat, arms that hang clear of it, then the hat.
    for (const m of [-1, 1]) { s.stroke([100 + m * 2.6, 125, 100 + m * 3.6, 132, 100 + m * 3.8, 139].map(o), [5, 4.6, 4.4], fill); s.blob([100 + m * 4 - 3.4, 137, 100 + m * 4 + 3.4, 137, 100 + m * 4 + 3.8, 141.6, 100 + m * 4 - 3.8, 141.6].map(o), '#0d0b12'); s.stroke([100 + m * 6, 113.6, 100 + m * 9.4, 119, 100 + m * 9.4, 127].map(o), [4.4, 4, 3.4], fill); }
    s.blob([96.6, 109, 103.4, 109, 107.6, 113, 106.4, 119, 106, 127.6, 94, 127.6, 93.6, 119, 92.4, 113].map(o), '#191623');
    s.blob([95.6, 104, 104.4, 104, 104, 110.6, 100, 112, 96, 110.6].map(o), '#0d0b12');
    lit(s, 108, 141);
  }, ink);
  piece(p, (s) => {
    s.blob([84.6, 105.6, 92, 103.6, 100, 103, 108, 103.6, 115.4, 105.6, 108, 107.6, 100, 108.2, 92, 107.6].map(o), '#1f1a24');
    s.blob([92.6, 105, 92.8, 100, 95.4, 96.6, 100, 95.6, 104.6, 96.6, 107.2, 100, 107.4, 105, 100, 106].map(o), '#262030'); s.rect(93 + X, 102 + Y, 15, 2, '#0d0b12');
    s.rim(line, 0, -1, 1, (x) => x > 104 + X); lit(s, 95, 107);
  }, ink);
  // The dog, sitting: a narrow neck, wide haunches, a tail along the ground; one ear hangs clear of his head, the other stands.
  piece(p, (s) => {
    s.stroke([129, 138.6, 137, 139.4, 142, 137, 143, 133].map(o), [3.6, 3.6, 3, 1.2], fill);
    s.blob([121, 119, 127, 119, 128.6, 125, 132.6, 131, 134, 137, 132, 141.4, 116, 141.4, 114, 137, 115.4, 131, 119.4, 125].map(o), '#19131d');
    lit(s, 122, 141);
  }, ink);
  piece(p, (s) => s.rect(120 + X, 121 + Y, 8, 2, '#8c343c'), null);
  // (From behind the ear that stands is on the right.)
  piece(p, (s) => { s.poly([125, 111, 126.6, 105, 130, 98.4, 131.6, 97.6, 132.8, 99, 132.4, 106, 130.6, 115].map(o), '#19131d'); lit(s, 97, 112); }, ink);
  piece(p, (s) => {
    for (const [x, d] of [[121.6, -1.4], [126.4, 1.4], [124, 0.2]] as const) s.stroke([x, 110, x + d * 0.4, 107, x + d, 104.4 - (d === 0.2 ? 1.8 : 0)].map(o), [3.4, 2.4, 0.8], '#19131d');
    s.blob([118, 114, 119, 110, 124, 108, 129, 110, 130, 114, 128.6, 119, 126, 121.4, 122, 121.4, 119.4, 119].map(o), '#19131d');
    s.blob([121, 108.4, 116.4, 107.6, 112, 111.4, 110, 118, 111, 123.4, 113.6, 124.6, 116, 121, 117.4, 115].map(o), '#0f0a12');
    lit(s, 108, 122);
  }, ink);
}

const FALL = 3.1;
export const SHOTS: readonly Shot[] = [{
  id: 'd1_hall', size: [W, H], ground: '#0b0814',
  layers: [
    {
      // The light stands straight behind his head and shoulders: that is where dark and bright meet.
      name: 'sky', by: [], push: [2, 0], paint: (p) => {
        const c = ['#2c2140', '#443052', '#634a80', '#9272b4', '#c8b0dc', '#f0e6f8'], at = [0, 0.3, 0.52, 0.7, 0.82, 0.91];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const dx = (x - X - 80) / 58, dy = (y - Y - 56 - dx * 5) / 62, v = 1 - Math.hypot(dx, dy) + (noise(x, y * 2.4, 22, 5) - 0.5) * 0.13;
          let i = at.length - 1; while (i > 0 && v < at[i]!) i--;
          p.px(x, y, i < 5 && at[i + 1]! - v < 0.022 && dots(x, y, 0.5) ? c[i + 1]! : c[i]!);
        }
      },
    },
    {
      // Pieces of land far off, and one that lets go while he watches.
      name: 'pieces', by: [], size: [W, H], push: [3, 0], paint: (p) => { for (const [x, y, r, s] of [[60, 30, 6, 3], [59, 52, 5, 5], [64, 68, 4, 8], [88, 14, 4, 11]] as const) tumbling(p, x + X, y + Y, r, s, ['#231a36', '#33264a', '#4c3a66', '#6a5488'], '#8f74ac', s); },
      move: (e) => [0, Math.floor(e.t / 2.4)],
    },
    {
      name: 'slide', by: [], size: [44, 40], at: [0, 0], show: (e) => e.t > FALL, paint: (p) => { isle(p, 22, 12, 15, 13, { ground: ['#3a2848', '#5a4070', '#8d79b4'], rock: ['#1e1530', '#2c2140', '#3d2c54', '#523c6c'], under: '#4f8f9a', rim: '#d8c4e4' }, 21, 0.28); p.rect(18, 7, 5, 5, '#1c1530'); p.poly([16.4, 8, 20.5, 3, 24.6, 8], '#3d2c54'); p.px(20, 9, '#ffc46a'); },
      move: (e) => { const t = Math.max(0, e.t - FALL); return [83 - t * 2, -36 + t * 56 + t * t * 8]; },
    },
    { name: 'motes', live: (b) => b.motes(12, 7, 8, (k, d) => ({ x: 52 + d(1) * 56, y: 8 + k * 78, color: d(2) > 0.5 ? '#8f74ac' : '#5a4070', alpha: Math.sin(k * Math.PI) })) },
    { name: 'wall', by: [], push: [0, 0], paint: (p) => wall(p) },
    { name: 'floor', by: [], push: [0, 0], paint: (p) => floor(p) },
    { name: 'lord', by: [], frames: 3, frame: (e) => Math.round(between(e.t, FALL + 1.45, FALL + 2) * 2), paint: lord },
    {
      name: 'hem', live: (b, e) => { const s = Math.sin(e.loop * 1.7) > 0.2 ? 1 : 0; b.rect(61 - s, 88, 4 + s, 1, '#17101f'); b.rect(95, 88, 4 + s, 1, '#17101f'); },
    },
    { name: 'throne', by: [], push: [-2, 0], paint: (p) => throne(p) },
    { name: 'pillars', by: [], push: [0, 0], paint: (p) => pillars(p) },
    { name: 'dust', live: (b) => b.motes(14, 17, 9, (k, d) => ({ x: 46 + d(1) * 70 + Math.sin(k * 6 + d(3) * 6) * 5, y: 40 + d(2) * 80 - k * 12, color: '#a08cc4', alpha: Math.sin(k * Math.PI) * 0.7 })) },
    { name: 'us', by: [], at: [9 - X, -Y], push: [0, -3], move: (e: Env) => [0, 3 - (e.t < 2.2 && Math.floor(e.t * 4) % 2 ? 1 : 0)], paint: (p) => us(p) },
  ],
  states: { hall: {} },
}];
