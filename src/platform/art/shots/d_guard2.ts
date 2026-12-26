// The guardians' entrances, second half: Living Engine, the Unseen, Severed Titan, Veilkeeper. See d_guard1.ts.

import { dots, hash, noise, type Ramp, type Sheet } from './kit';
import { pen, piece, type Pen } from './d_tools';
import { between, stage, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const INK = '#120d18';
const go = (e: Env, from = 0.5, to = 0.9): number => between(e.t, from, to);
const o = (v: number, i: number): number => v + (i % 2 ? Y : X);
const scr = (s: Sheet): Pen => pen(s, X, Y, 1);

// ------------------------------------------------------ D12, Living Engine
const BRASS: Ramp = ['#33241c', '#6b4c2e', '#a97d42', '#d9b065', '#fbe6a8'];
const CORD: Ramp = ['#2c1a40', '#55327a', '#8b5fb0', '#c39ae0'];
/** The bars are the ribs of a chest. Between the third and the fourth is the widest gap, and it gets wider. */
const RIB = [27, 47, 67, 103, 123] as const;
function ribs(p: Sheet, bent: number): void {
  RIB.forEach((x, i) => {
    const b = (x - 75) * 0.12, k = i === 3 ? bent * 2 : i === 2 ? -bent * 2 : 0;
    piece(p, (s) => {
      s.stroke([x - b, 24, x + b + k * 0.5, 48, x + b * 1.6 + k, 72, x + b + k * 0.5, 96, x - b, 120].map(o), [8, 7, 6.6, 7, 8], BRASS[2]!);
      s.rim(BRASS[1]!, 1, 0, 3); s.rim(BRASS[3]!, -1, 0, 2); s.rim(BRASS[4]!, -1, 0, 1, (_x, y) => y < 50 + Y || y > 74 + Y);
    }, INK);
  });
}
const EYE = { x: 86, y: 70 } as const;
/** What lives behind them: one dark hunched back, a brow, and an eye. f 0 asleep, 1 a slit, 2 open and elsewhere, 3 on us. */
function dweller(p: Sheet, f: number): void {
  p.rect(0, 0, W, H, '#0d0812');
  const c = scr(p), dark = '#1c1229', low = f ? 0 : 12;
  piece(p, (s) => {
    s.blob([26, 124, 30, 92, 44, 66 + low, 64, 50 + low, 86, 45 + low, 108, 51 + low, 122, 68 + low, 130, 96, 134, 124].map(o), dark);
    // Folds of it, no lighter than they must be.
    s.inside((q) => { for (const [x, y] of [[40, 104], [54, 84], [118, 88], [126, 108]] as const) q.stroke([x - 12, y + 12, x, y, x + 14, y + 6].map(o), [2, 5, 1], '#261838'); });
    if (f) s.rim(CORD[2]!, 0, -1, 2, (x) => Math.abs(x - X - 86) > 30); if (!f) s.rim('#241733', 0, -1, 1);
  }, null);
  if (!f) return;
  const { x, y } = EYE, h = f === 1 ? 3 : 11;
  c.ell(x, y, 13, h + 2, '#0d0812');
  c.ell(x, y, 11.4, h, '#2f95a6'); c.ell(x, y + 0.6, 10.2, h - 1.4, '#65d6e0');
  if (f > 1) {
    const d = f === 2 ? 4 : 0;
    c.blob([x - 9, y + 3, x, y + 5, x + 9, y + 3, x + 6, y + 8, x, y + 10, x - 6, y + 8], '#c8fafa');
    c.ell(x + d, y + 0.4, 3.4, 7.6, '#0d0812'); c.dot(x - 6.6 + d * 0.5, y - 6, '#ffffff', 3, 3);
  }
  // The brow, heavy, down over the top of it.
  c.blob([x - 15, y - (f === 1 ? 1 : 5), x - 9, y - (f === 1 ? 6 : 13), x, y - (f === 1 ? 7 : 15), x + 9, y - (f === 1 ? 6 : 13), x + 15, y - (f === 1 ? 1 : 5), x + 7, y - (f === 1 ? 2 : 8.4), x, y - (f === 1 ? 2.6 : 9.4), x - 7, y - (f === 1 ? 2 : 8.4)], CORD[2]!);
  c.stroke([x - 10, y - (f === 1 ? 5 : 11.6), x, y - (f === 1 ? 6 : 13.6), x + 9, y - (f === 1 ? 5 : 11.6)], [0.6, 1.6, 0.6], CORD[3]!);
}
/** Two hands, each round a bar from outside: a wrist behind it, three fingers in front. f 1 they pull the bars apart. */
function grip(p: Sheet, f: number): void {
  for (const [bar, m, y] of [[2, -1, 76], [3, 1, 80]] as const) {
    const x = RIB[bar]! + (RIB[bar]! - 75) * 0.19 + m * f * 2;
    for (let i = 0; i < 3; i++) piece(p, (s) => {
      const c = scr(s), fy = y + i * 6 + (i === 1 ? -0.4 : 0);
      c.stroke([x + m * 9, fy + 1.4 - i * 0.6, x + m * 4, fy - 0.6, x - m * 3, fy - 0.4, x - m * 6.4, fy + 1.4], [5, 5, 4.6, 3], CORD[2]!);
      s.rim(CORD[1]!, 0, 1, 1); s.rim(CORD[3]!, 0, -1, 1);
      c.dot(x - m * 6 - 1, fy + 0.4, '#efd8ff', 2, 1);
    }, INK);
    piece(p, (s) => { scr(s).stroke([x + m * 8, y + 1, x + m * 10.6, y + 7, x + m * 9.4, y + 14, x + m * 6, y + 30], [5, 8, 9, 8], CORD[1]!); s.rim(CORD[2]!, m, -1, 2); }, INK);
  }
}
/** The plates round it: broad and plain, each with one hard slanting light; a gauge that the picture's edge cuts; pipes. */
function shell(p: Sheet): void {
  const plate = (pts: number[], base: number, hi: number[] | null): void => piece(p, (s) => { s.poly(pts.map(o), BRASS[base]!); if (hi) s.inside((q) => q.poly(hi.map(o), BRASS[base + 1]!)); s.rim(BRASS[Math.min(4, base + 2)]!, -1, -1, 1); s.rim(BRASS[Math.max(0, base - 1)]!, 1, 1, 2); }, INK);
  plate([-10, -6, 170, -6, 170, 36, 118, 42, 75, 44, 32, 42, -10, 36], 1, null);
  plate([-10, 150, 170, 150, 170, 112, 118, 107, 75, 105, 32, 107, -10, 112], 1, null);
  // Seams and rivets, above and below.
  for (const y of [18, 124]) { p.rect(X - 8, y + Y, W, 1, BRASS[0]!); p.rect(X - 8, y + 1 + Y, W, 1, BRASS[2]!); for (let x = 8; x < 160; x += 18) { p.rect(x + X, y + 5 + Y, 3, 3, BRASS[0]!); p.rect(x + X, y + 5 + Y, 2, 2, BRASS[3]!); } }
  plate([-10, 24, 18, 30, 24, 70, 18, 112, -10, 118], 2, [-10, 60, 24, 36, 24, 50, -10, 78]);
  plate([170, 24, 134, 30, 128, 70, 134, 112, 170, 118], 1, null);
  // Pipe and cylinder on the right.
  piece(p, (s) => { scr(s).stroke([176, 98, 152, 98, 141, 94, 139, 82, 139, 40, 143, 24], [10, 10, 11, 10, 10, 10], BRASS[2]!); s.rim(BRASS[1]!, 1, 1, 3); s.rim(BRASS[4]!, -1, -1, 2); for (const y of [52, 78]) { s.rect(133 + X, y + Y, 13, 4, BRASS[3]!); s.rect(133 + X, y + 3 + Y, 13, 1, BRASS[0]!); } }, INK);
}
const beat = (e: Env): number => (e.t < 0.62 ? 0 : (e.loop * 3) % 1 < 0.5 ? 4 : 0);
const ENGINE: Shot = {
  id: 'guardian:d05_living_engine', size: [W, H], ground: '#0d0812', accent: '#65d6e0',
  layers: [
    { name: 'dweller', by: [], frames: 4, frame: (e) => stage(e.t, 0.5, 0.6, 1.02), paint: dweller, push: [4, 0], move: (e) => [0, e.t < 0.62 ? 0 : beat(e) / 4] },
    { name: 'ribs', by: [], frames: 3, frame: (e) => stage(e.t, 0.88, 0.96), paint: ribs, push: [5, 0], move: (e) => [!e.calm && e.t > 0.86 && e.t < 1.1 ? Math.floor(e.t * 20) % 2 : 0, 0] },
    { name: 'grip', by: [], frames: 3, frame: (e) => stage(e.t, 0.88, 0.96), show: (e) => e.t > 0.74, paint: grip, push: [5, 0] },
    { name: 'shell', by: [], paint: shell, push: [5, 0] },
    {
      name: 'works', push: [5, 0], live: (b, e) => {
        // The piston, four pixels on every beat.
        const y = beat(e);
        b.rect(150, 26, 14, 34, INK); b.rect(151, 26, 12, 33, BRASS[1]!); b.rect(151, 26, 3, 33, BRASS[3]!); b.rect(161, 26, 2, 33, BRASS[0]!);
        b.rect(153, 60, 8, 14 + y, INK); b.rect(154, 60, 6, 13 + y, '#a8a2b4'); b.rect(154, 60, 2, 13 + y, '#f0ecf4'); b.rect(149, 73 + y, 16, 7, INK); b.rect(150, 74 + y, 14, 5, BRASS[2]!); b.rect(150, 74 + y, 14, 1, BRASS[4]!);
        // The gauge: only its needle is awake at first.
        const k = go(e, 0.56, 0.7), cx = 0, cy = 72;
        for (let j = -21; j <= 21; j++) { const h = Math.round(Math.sqrt(441 - j * j)); b.rect(cx, cy + j, h + 1, 1, INK); if (Math.abs(j) < 20) b.rect(cx, cy + j, Math.round(Math.sqrt(400 - j * j)), 1, BRASS[3]!); if (Math.abs(j) < 17) b.rect(cx, cy + j, Math.round(Math.sqrt(289 - j * j)), 1, k > 0.5 ? '#fff2cc' : '#b8a684'); }
        for (let i = 0; i < 6; i++) { const a = -1.3 + i * 0.52; for (const r of [13, 14]) b.px(cx + Math.cos(a) * r, cy + Math.sin(a) * r, '#4a3426'); }
        const a = 1.1 - k * 2.2 + (e.calm ? 0 : Math.sin(e.loop * (k ? 25 : 40)) * (k ? 0.12 : 0.07)); for (let i = 0; i < 13; i++) b.rect(Math.round(cx + Math.cos(a) * i), Math.round(cy + Math.sin(a) * i), 2, 2, '#b03a2c'); b.rect(0, cy - 2, 3, 5, INK);
        // Five lamps that light one after another as it touches them.
        for (let i = 0; i < 5; i++) { const on = e.t > 0.74 + i * 0.07, x = 40 + i * 17, ly = 27 + Math.round(Math.abs(i - 2) * -0.6); b.rect(x, 37 + ly - 27, 8, 5, INK); b.rect(x + 1, 38 + ly - 27, 6, 3, on ? '#65d6e0' : '#2c3a40'); if (on) b.rect(x + 2, 38 + ly - 27, 3, 1, '#e8ffff'); }
        if (e.t > 0.62) b.motes(5, 7, 0.9, (q, d) => ({ x: 146 + (d(2) - 0.5) * 8, y: 50 - q * 20 + d(3) * 8, color: '#d8d0c4', size: q > 0.4 ? 3 : 2, alpha: 0.6 * (1 - q) }));
      },
    },
  ],
};

// ---------------------------------------------------------- D13, the Unseen
/** Five candles on the sill of a wide low arch. When they are out it turns out what the arch was. */
const CANDLES = [[26, 13], [52, 10], [80, 14], [108, 9], [134, 12]] as const;
const outAt = (i: number): number => 0.1 + i * 0.12;
const ARCH = { x: 80, y: 88, rx: 62, ry: 46 } as const;
const inArch = (x: number, y: number, more = 0): boolean => y < ARCH.y + more * 0.3 && ((x - ARCH.x) / (ARCH.rx + more)) ** 2 + ((y - ARCH.y) / (ARCH.ry + more)) ** 2 < 1;
function crypt(p: Sheet, lit: number): void {
  const S: Ramp = ['#0d0a14', '#191424', '#2a2236', '#46364a', '#6e4f50'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const sx = x - X + 0.5, sy = y - Y + 0.5;
    if (inArch(sx, sy)) { p.px(x, y, '#07050c'); continue; }
    // One pool of light for each candle still burning, in three plain steps.
    let near = 9;
    for (let i = 5 - lit; i < 5; i++) near = Math.min(near, Math.hypot((sx - CANDLES[i]![0]) / 30, (sy - 82) / 30));
    let v = near < 0.62 ? 4 : near < 1.05 ? 3 : near < 1.6 ? 2 : 1;
    if (near < 1.6 && dots(x, y, 0.5) && (near > 1.52 || (near < 1.05 && near > 0.99) || (near < 0.62 && near > 0.58))) v--;
    const ring = inArch(sx, sy, 15), a = Math.atan2(sy - ARCH.y, sx - ARCH.x);
    if (sy > ARCH.y) { if (sy > ARCH.y + 6) v = Math.max(0, v - 2); else if (sy < ARCH.y + 1) v = Math.min(4, v + 1); }
    // The stones of the arch, standing all round it like lashes.
    else if (ring) { const u = (a + Math.PI) / Math.PI * 13; if (Math.abs(u - Math.round(u)) < 0.07) v = 0; else if (Math.round(u - 0.5) % 2) v = Math.max(1, v); else v = Math.min(4, v + 1); }
    else { const row = Math.floor(sy / 11), col = (sx + (row & 1) * 11) / 22; v = Math.max(0, v - 1); if (Math.floor(sy) % 11 === 0 || Math.abs(col - Math.round(col)) < 0.03) v = Math.max(0, v - 1); }
    p.px(x, y, S[v]!);
  }
}
/** The eye. Its upper lid is the arch, its lower lid the sill. f 0 a crack, 1 half, 2 open, 3 the pupil has closed on us. */
function unseen(p: Sheet, f: number): void {
  const cx = 80, cy = 71, rise = [0.1, 0.55, 1, 1][f]!;
  const top = (x: number): number => { const u = (x - cx) / 60; return u * u >= 1 ? 99 : 87 - 43 * rise * Math.sqrt(1 - u * u) ** 1.15; };
  const low = (x: number): number => { const u = (x - cx) / 60; return u * u >= 1 ? 0 : 88 + 9 * Math.min(1, rise + 0.2) * (1 - u * u); };
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    const sx = x - X + 0.5, sy = y - Y + 0.5, t = top(sx), b = low(sx);
    if (sy < t - 0.5 || sy > b) {
      // The lid, coming up into the arch: three heavy folds, thick to thin.
      if (f < 3 && inArch(sx, sy) && sy < t) p.px(x, y, sy > t - 2 ? '#07050c' : sy > t - 8 ? '#3a2f5c' : sy > t - 10 ? '#191424' : sy > t - 15 ? '#2a2140' : '#120e1c');
      continue;
    }
    // The ball: grey violet, in shadow under the lid and in both corners.
    const side = Math.abs(sx - cx) / 60;
    p.px(x, y, sy < t + 1.6 || sy > b - 1 ? '#07050c' : sy < t + 7 + side * 7 ? '#6e6288' : side > 0.8 + (sy - 74) * 0.006 ? '#8c80a4' : '#bdb2ca');
    const dx = sx - cx, dy = sy - cy, d = Math.hypot(dx, dy);
    if (d < 24 && sy >= t + 1.6 && sy <= b - 1) {
      const a = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2) * 10, n = Math.round(a) % 10, spoke = Math.abs(a - Math.round(a) + (hash(n, 3, 71) - 0.5) * 0.24) < 0.09 + hash(n, 1, 71) * 0.14 + (1 - d / 24) * 0.12 && d < 13 + hash(n, 2, 71) * 9;
      p.px(x, y, d > 21 ? '#241a3a' : sy < t + 7 ? (spoke ? '#5a8c90' : '#3f3068') : spoke ? '#a8f0dc' : d > 14 ? '#6a50a8' : '#5bb4a8');
      const w = f === 3 ? 3.6 : 9, h = f === 3 ? 15 : 13;
      if ((dx / w) ** 2 + (dy / h) ** 2 < 1) p.px(x, y, '#07050c');
    }
  }
  if (f > 1) { p.rect(cx - 13 + X, cy - 13 + Y, 6, 6, '#f3fff9'); p.rect(cx - 12 + X, cy - 14 + Y, 4, 8, '#f3fff9'); p.rect(cx + 9 + X, cy + 9 + Y, 3, 2, '#d8f4ec'); }
}
const UNSEEN: Shot = {
  id: 'guardian:d06_the_unseen', size: [W, H], ground: '#0b0912', accent: '#8fd0c2',
  layers: [
    { name: 'crypt', by: [], frames: 6, frame: (e) => 5 - stage(e.t, ...CANDLES.map((_, i) => outAt(i))), paint: crypt },
    { name: 'eye', by: [], frames: 4, frame: (e) => stage(e.t, 1.08, 1.2, 1.45), show: (e) => e.t > 1, paint: unseen },
    {
      name: 'candles', live: (b, e) => CANDLES.forEach(([x, h], i) => {
        const y = 100, on = e.t < outAt(i);
        b.rect(x - 4, y - h - 1, 8, h + 1, '#07050c'); b.rect(x - 3, y - h, 6, h, on ? '#f0dcb0' : '#221a30'); b.rect(x + 1, y - h, 2, h, on ? '#b08c70' : '#171222'); b.rect(x - 7, y, 14, 2, '#07050c');
        if (on) {
          // Two soft steps of halo, a flame of its own shape.
          const s = Math.floor(e.loop * 6 + i * 1.7) % 2, fy = y - h - 5, tall = [7, 5, 8, 5, 6][i]!;
          for (let j = -7; j <= 7; j++) { const w = Math.round(Math.sqrt(52 - j * j)); b.rect(x - w, fy + j, w * 2 + 1, 1, '#4a2c2c'); }
          for (let j = -5; j <= 5; j++) { const w = Math.round(Math.sqrt(27 - j * j)); b.rect(x - w, fy + j, w * 2 + 1, 1, '#8c4c34'); }
          b.rect(x - 2, fy - 1, 4, 5, '#ffb05c'); b.rect(x - 1 + (i % 2 ? -s : s), fy - tall + 3, 2, tall, '#ffd68a'); b.rect(x - 1, fy + 1, 2, 3, '#fff6dc');
        } else { const k = e.t - outAt(i); if (k < 0.8) for (let j = 0; j < 16; j++) b.rect(x - 1 + Math.round(Math.sin(j * 0.42 - k * 9) * (0.6 + j * 0.2)), y - h - 3 - j - k * 14, j < 10 ? 2 : 1, 1, '#6a5f7c', (1 - k / 0.8) * (1 - j / 18)); }
      }),
    },
  ],
};

// ------------------------------------------------------- D14, Severed Titan
const IRON: Ramp = ['#1c1820', '#3a353f', '#5f5966', '#8c8693', '#c4becb'];
const helmPen = (p: Sheet): Pen => pen(p, 86 + X, 70 + Y, 1, -0.13);
/** The slit, narrow and straight, sharp at its far end. In the helmet's own measures. */
const SLIT = [-60, -4, -50, -8, 40, -7, 66, -2, 42, 4, -50, 6];
/** A helmet the size of a chapel, fallen on the stones: dome and crest, a guard for the nose, plates for the cheeks, and the torn edge of the neck. */
function helm(p: Sheet): void {
  const c = (s: Sheet) => helmPen(s);
  // The crest, a fin along the top.
  piece(p, (s) => { c(s).poly([-44, -34, -34, -58, -8, -72, 26, -72, 54, -56, 70, -30, 60, -22, 40, -44, 0, -52, -30, -36], IRON[1]!); s.inside((q) => { for (let i = 0; i < 6; i++) c(q).poly([-34 + i * 17, -76, -30 + i * 17, -76, -20 + i * 15, -30, -24 + i * 15, -30], IRON[0]!); }); s.rim(IRON[3]!, -1, -1, 1); }, INK);
  piece(p, (s) => {
    c(s).poly([-68, 10, -68, -14, -56, -36, -34, -51, -4, -57, 28, -52, 54, -36, 70, -12, 72, 12, 66, 24, 60, 50, 46, 44, 38, 56, 22, 46, 8, 54, -12, 60, -30, 46, -44, 52, -58, 40, -64, 24], IRON[2]!);
    s.inside((q) => {
      const d = c(q);
      // Facets: four greys and nothing between them.
      d.poly([-70, -12, -56, -36, -34, -51, -30, -51, -34, -12], IRON[4]!); d.poly([-34, -52, -4, -58, 6, -56, -10, -12, -34, -12], IRON[3]!);
      d.poly([30, -53, 54, -37, 72, -12, 74, 12, 40, -12], IRON[1]!); d.poly([54, -36, 72, -12, 74, 12, 66, 24, 60, -10], IRON[0]!);
      // Brow: one thick lit bevel over the slit, one dark one under it.
      d.poly([-72, -5, -52, -15, 42, -14, 74, -4, 66, -2, 40, -7, -50, -8, -60, -4], IRON[4]!); d.poly([-72, -2, -60, -4, -50, 6, 42, 4, 66, -2, 74, 0, 46, 11, -52, 13], IRON[0]!);
      // Cheek plates; in the right one, holes to breathe through.
      d.poly([-68, 6, -52, 13, -28, 12, -30, 64, -70, 64], IRON[3]!); d.poly([-12, 12, 46, 11, 38, 64, -12, 64], IRON[2]!); d.poly([46, 11, 74, 0, 66, 64, 38, 64], IRON[1]!);
      for (const [u, v] of [[8, 20], [19, 19], [30, 18], [12, 28], [23, 27], [34, 26]] as const) { d.poly([u, v, u + 6, v - 0.6, u + 6, v + 3.4, u, v + 4], INK); d.poly([u, v + 4, u + 6, v + 3.4, u + 6, v + 4.6, u, v + 5.2], IRON[3]!); }
      // Four rivets, two long stains, one old cut.
      for (const [u, v] of [[-44, -20], [20, -20], [50, -17], [-46, 22]] as const) { d.ell(u, v, 2.4, 2.4, IRON[0]!); d.dot(u - 1.4, v - 1.4, IRON[4]!, 2, 2); }
      d.stroke([20, -17, 20.6, -12, 21, -8], [2, 2, 0.6], '#7a4a36'); d.stroke([-46, 25, -45, 36, -44, 48], [2.4, 2, 0.6], '#7a4a36');
      d.poly([10, -58, 16, -57, 9, -38, 13, -26, 6, -36], INK); d.stroke([17, -56, 10.6, -38], [1, 1], IRON[4]!);
    });
  }, INK);
  scr(p); helmPen(p).poly(SLIT, '#0d0a10');
}
/** The guard over the nose, in front of whatever burns behind it. f 1: its edges catch the light. */
function guard(p: Sheet, f: number): void {
  piece(p, (s) => { const c = helmPen(s); c.poly([-31, -30, -23, -36, -13, -31, -12, 14, -16, 32, -22, 38, -28, 32, -32, 14], IRON[3]!); s.inside((q) => { const d = helmPen(q); d.poly([-22, -40, -10, -40, -10, 40, -22, 40], IRON[1]!); if (f) { d.poly([-33, -8, -30, -8, -30, 7, -33, 7], '#f1783a'); d.poly([-14, -8, -10, -8, -10, 6, -14, 6], '#ffc06a'); } }); s.rim(IRON[4]!, -1, -1, 1, (_x, y) => f > 0 && y > 60 + Y && y < 82 + Y); }, INK);
}
/** Fire in the slit. 0 to 8 it runs from end to end, a hot head and a dark red tail; 9 to 13 its brightest place slides along and stops, low, at us. */
function fire(p: Sheet, f: number): void {
  const c = helmPen(p), head = -62 + Math.min(8, f) * 16.5, look = f < 9 ? 999 : 46 - (f - 9) * 8;
  c.poly(SLIT, '#ff00ff');
  p.map((x, y, k) => {
    if (k !== '#ff00ff') return undefined;
    const [u, v] = c.back(x + 0.5, y + 0.5);
    if (u > head) return '#0d0a10';
    const coal = noise(u, v * 2, 7, 31), mid = Math.abs(v + 0.8) - coal * 2;
    if (Math.hypot((u - look) / 11, (v - 1) / 4.6) < 1) return Math.hypot((u - look) / 8, (v - 1.4) / 3) < 1 ? '#fffaf0' : '#ffd890';
    if (f < 9 && head - u < 7) return '#fff3d6';
    if (f < 9 && head - u < 30) return mid < 2.4 ? '#ffc06a' : '#f1783a';
    return mid < 0.6 ? '#ffc06a' : mid < 3.4 ? '#f1783a' : '#a8371e';
  });
  // Solid light on what is near it: the lower bevel.
  const lit = Math.min(head, 60);
  if (lit > -50) c.stroke([-52, 7, (-52 + lit) / 2, 6.4, lit, lit > 40 ? 3.6 : 5.4], [1.4, 1.8, 1], '#f1783a');
}
/** What lies in front: blocks, and for the size of it a flight of steps and two broken pillars no taller than its nose. f 1 lit. */
function stones(p: Sheet, f: number): void {
  const edge = f ? '#f1783a' : IRON[3]!;
  for (const [x, y, w, k] of [[-2, 104, 26, 0], [34, 108, 22, 1], [66, 110, 26, 0], [98, 108, 20, 1]] as const) piece(p, (s) => { s.poly([x - w / 2, 150, x - w / 2 + 2, y + 2, x - 2, y - 4, x + w / 2 - 3, y - 1, x + w / 2, 150].map(o), IRON[k]!); s.rim(edge, 0, -1, 1, (_x, v) => v > y + 5 + Y); }, INK);
  piece(p, (s) => { for (let i = 0; i < 5; i++) s.rect(116 + i * 5 + X, 104 - i * 3 + Y, 60, 40, i % 2 ? '#2c2731' : IRON[1]!); for (let i = 0; i < 5; i++) s.rect(116 + i * 5 + X, 104 - i * 3 + Y, 5, 1, edge); }, INK);
  for (const [x, y, h] of [[143, 92, 17], [154, 92, 10]] as const) piece(p, (s) => { s.rect(x - 1 + X, y - 2 + Y, 7, 3, IRON[2]!); s.rect(x + X, y - h + Y, 5, h, IRON[2]!); s.rect(x + X, y - h + Y, 1, h, IRON[f ? 3 : 4]!); s.rect(x + 1 + X, y - h + Y, 3, 1, edge); s.rect(x + 3 + X, y - h + Y, 2, h, IRON[1]!); s.px(x + X, y - h + Y, null); }, INK);
  // A street lamp on the steps, as tall as a man and a half: that is how big the rest is.
  p.rect(121 + X, 90 + Y, 1, 14, INK); p.rect(120 + X, 103 + Y, 3, 1, INK); p.rect(119 + X, 86 + Y, 5, 5, INK); p.rect(120 + X, 87 + Y, 3, 3, '#ffd890'); p.rect(121 + X, 85 + Y, 1, 1, INK);
}
const burn = (e: Env): number => (e.t < 1.05 ? Math.min(8, Math.floor((e.t - 0.5) / 0.05)) : 9 + Math.min(4, Math.floor((e.t - 1.05) / 0.07)));
const TITAN: Shot = {
  id: 'guardian:d07_severed_titan', size: [W, H], ground: '#1c1820', accent: '#f1783a',
  layers: [
    { name: 'back', push: [-8, 0], paint: (p) => { p.rect(0, 0, W, H, '#33495a'); p.rect(0, 60 + Y, W, H, '#43535c'); for (const [x, y, w] of [[-8, 50, 18], [14, 64, 12], [132, 56, 14], [150, 40, 30]] as const) p.rect(x + X, y + Y, w, 100, '#283642'); } },
    { name: 'helm', by: [], paint: (p) => helm(p), push: [4, 0] },
    { name: 'fire', by: [], frames: 14, frame: burn, push: [4, 0], show: (e) => e.t > 0.5, paint: fire },
    { name: 'guard', by: [], frames: 2, frame: (e) => stage(e.t, 0.66), push: [4, 0], paint: guard },
    { name: 'stones', by: [], frames: 2, frame: (e) => stage(e.t, 0.82), push: [8, 0], paint: stones },
    {
      // Four small birds had been sitting on it.
      name: 'birds', push: [4, 0], live: (b, e) => { const t = e.t - 0.56; for (let i = 0; i < 4; i++) { const u = Math.max(0, t - i * 0.05), x = 96 + i * 7 + u * (34 + i * 9), y = [48, 47, 46, 46][i]! - u * (26 + i * 7) - (u ? 2 : 0), up = u > 0 && Math.floor(e.t * (e.calm ? 5 : 10) + i) % 2 === 0; b.rect(x, y, 2, 2, INK); if (u) { b.rect(x - 2, y + (up ? -2 : 1), 2, 1, INK); b.rect(x + 2, y + (up ? -2 : 1), 2, 1, INK); } } },
    },
    { name: 'embers', push: [4, 0], live: (b, e) => { if (e.t > 0.7) b.motes(7, 9, 1.1, (q, d) => ({ x: 30 + d(1) * 110 + Math.sin(q * 6 + d(2) * 6) * 4, y: 66 - q * 40, color: q < 0.5 ? '#ffc06a' : '#f1783a', size: 2, alpha: 1 - q })); } },
  ],
};

// ---------------------------------------------------------- D15, Veilkeeper
const RIM: Ramp = ['#17111f', '#2a2234', '#443052', '#6e6480', '#d0c4dc'];
const CX = 80, CY = 70, R = 52, IN = 39;
type Hue = 'grey' | 'teal' | 'gold';
const HALL: Record<Hue, Ramp> = { grey: ['#120e1a', '#1c1628', '#282036', '#352c48'], teal: ['#1f5058', '#3a8088', '#65b7bc', '#c8f4ec'], gold: ['#2a1f1a', '#40301e', '#5c4522', '#8a6a2c'] };
/** The same hall in one world's colours or the other's: a far wall, floor and ceiling, clean lines that run to one point. */
function room(p: Sheet, hue: Hue): void {
  const r = HALL[hue], c = scr(p);
  p.rect(0, 0, W, H, r[1]!); p.poly([-20, 160, 62, 80, 98, 80, 180, 160].map(o), r[2]!); p.poly([-20, -20, 62, 58, 98, 58, 180, -20].map(o), r[0]!);
  c.poly([62, 58, 98, 58, 98, 80, 62, 80], r[3]!); c.poly([74, 80, 74, 66, 77, 62, 83, 62, 86, 66, 86, 80], r[0]!);
  for (const x of [-60, -20, 20, 60]) p.line(Math.round(80 + x * 0.3) + X, 80 + Y, Math.round(80 + x * 2) + X, 160 + Y, r[1]!);
  for (const y of [84, 91, 103, 124]) { const w = (y - 69) * 1.62; p.rect(Math.round(80 - w) + X, y + Y, Math.round(w * 2), 1, r[1]!); }
  // One window on each side, so that the two are plainly the same place.
  for (const m of [-1, 1]) c.poly([80 + m * 28, 54, 80 + m * 34, 50, 80 + m * 34, 74, 80 + m * 28, 73], r[3]!);
}
/** The ring: dark iron, hammered flat in sixteen places, eight notches, one bright edge. */
function hoop(p: Sheet, hue: number): void {
  // Its inside takes the light of whatever it holds: 0 teal, 1 gold, 2 nothing.
  const near = ['#8fe0dc', '#ffe08a', RIM[1]!][hue]!, soft = ['#3f6c78', '#8a6838', RIM[1]!][hue]!;
  const CHIP = [[0.35, 53, 5], [2.05, 53, 6], [3.5, 54, 5], [4.55, 53, 7]] as const;
  piece(p, (s) => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - X - CX, dy = y + 0.5 - Y - CY, d = Math.hypot(dx, dy);
      if (d < IN || d > R) continue;
      const g = Math.atan2(dy, dx), a = ((g + Math.PI) / (Math.PI * 2)) * 16, i = Math.floor(a), k = ((i + 0.5) / 16) * Math.PI * 2 - Math.PI;
      const lit = -Math.cos(k + 0.9), v = d > R - 2 ? (lit > 0.2 ? 4 : 0) : lit > 0.55 ? 3 : lit > -0.1 ? 2 : 1;
      s.px(x, y, d < IN + 1.6 ? near : d < IN + 4 ? soft : RIM[v]!);
      if (Math.abs(a - i) * d < 1.2 && d > IN + 1.6) s.px(x, y, RIM[0]!);
      if (i % 2 === 0 && Math.abs(a - i - 0.5) < 0.16 && d > R - 6) s.px(x, y, null);
      // Pieces broken out of it, and one crack right through, upper right.
      if (CHIP.some(([b, r, w]) => Math.hypot(dx - Math.cos(b) * r, (dy - Math.sin(b) * r) * 1.3) < w)) s.px(x, y, null);
      const crack = -0.86 + (d > 47 ? 0.07 : d > 43 ? 0 : -0.05);
      if (Math.abs(g - crack) * d < 1.1) s.px(x, y, INK);
    }
  }, INK);
}
/** The eye behind the room. f 0 open, 1 half, 2 shut; gold turns its pupil on its corner. */
function keeper(p: Sheet, f: number, gold: boolean): void {
  const I: Ramp = gold ? ['#6a4218', '#b8842c', '#ffd84e', '#fff6c0'] : ['#1c4a52', '#3a8088', '#65c4c8', '#d0fbf2'];
  const open = [1, 0.42, 0][f]!;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x + 0.5 - X - CX, dy = y + 0.5 - Y - CY, d = Math.hypot(dx, dy);
    if (d >= IN + 1) continue;
    const arc = Math.sqrt(Math.max(0, 1 - (dx / (IN + 1)) ** 2)) * (IN + 1), top = -arc * open + (1 - open) * 7, low = open ? arc * (0.3 + 0.7 * open) : top;
    if (dy < top || dy > Math.max(low, top)) {
      // Lids of the ring's own iron, in two plain halves.
      p.px(x, y, dy < top ? (dy > top - 2 ? INK : dy > top - 6 ? RIM[3]! : dx < 6 - dy * 0.3 ? RIM[2]! : RIM[1]!) : dy < Math.max(low, top) + 1.4 ? INK : RIM[1]!);
      continue;
    }
    if (d > 26) p.px(x, y, dy < -arc + 9 + dx * 0.12 ? '#8f849c' : Math.hypot(dx + 9, dy + 9) > 40 ? '#a89eac' : '#d8d2d0');
    else if (d > 23.4) p.px(x, y, INK);
    else {
      const a = ((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 12 + (gold ? 0.5 : 0), w = Math.floor(a) % 12;
      const sq = gold ? (Math.abs(dx) + Math.abs(dy)) * 0.7071 : Math.max(Math.abs(dx), Math.abs(dy));
      p.px(x, y, sq < 8.4 ? INK : sq < 10 ? I[0]! : I[w % 3 === 0 ? 0 : w % 3 === 1 ? 2 : 1]!);
      if (sq >= 10 && d > 19 && dy > 6 && w % 3 === 1) p.px(x, y, I[3]!);
    }
  }
  if (f === 0) { p.rect(CX + X - 17, CY + Y - 17, 7, 5, '#ffffff'); p.rect(CX + X - 17, CY + Y - 17, 4, 8, '#ffffff'); p.rect(CX + X + 13, CY + Y + 13, 3, 3, '#ffffff'); }
}
/** A lid closes over the room, and opens on an eye; it shuts once more, and is another. */
const shutter = (e: Env): number => { const t = e.t; return t < 0.46 ? 1 : t < 0.56 ? 2 : t < 0.63 ? 1 : t < 1.0 ? 0 : t < 1.06 ? 1 : t < 1.15 ? 2 : t < 1.21 ? 1 : 0; };
const isGold = (e: Env): boolean => e.t > 1.1;
const KEEPER: Shot = {
  id: 'guardian:d08_veilkeeper', size: [W, H], ground: '#120e1a', accent: '#65b7bc',
  layers: [
    { name: 'room', by: [], paint: (p) => room(p, 'grey'), push: [-8, 0] },
    // (And last of all the room itself turns, like an echo.)
    { name: 'echo', by: [], paint: (p) => room(p, 'gold'), push: [-8, 0], show: (e) => e.t > 1.36 },
    { name: 'other', by: [], paint: (p) => room(p, 'teal'), push: [6, 0], show: (e) => e.t < 0.56, mask: (e) => { const x = CX + Math.round(2 * e.k), r = IN + 1; return (y) => { const d = (y + 0.5 - CY) / r; return d * d >= 1 ? null : [Math.round(x - r * Math.sqrt(1 - d * d)), Math.round(x + r * Math.sqrt(1 - d * d))]; }; } },
    // The first lid, over the room only.
    { name: 'lid', by: [], frames: 2, frame: (e) => stage(e.t, 0.46), show: (e) => e.t > 0.39 && e.t < 0.56, push: [2, 0], paint: (p, f) => { keeper(p, f + 1, false); if (!f) p.map((x, y) => { const dx = x + 0.5 - X - CX, dy = y + 0.5 - Y - CY, arc = Math.sqrt(Math.max(0, 1 - (dx / (IN + 1)) ** 2)) * (IN + 1); return dy > -arc * 0.42 + 4 && dy < arc * 0.71 ? null : undefined; }); } },
    ...[false, true].map((gold) => ({ name: gold ? 'gold' : 'teal', by: [], frames: 3, frame: shutter, push: [2, 0] as const, show: (e: Env) => e.t >= 0.56 && isGold(e) === gold, paint: (p: Sheet, f: number) => keeper(p, f, gold) })),
    { name: 'hoop', by: [], frames: 3, frame: (e) => (shutter(e) === 2 ? 2 : isGold(e) ? 1 : 0), paint: hoop, push: [2, 0] },
    {
      name: 'shards', live: (b, e) => {
        // Four cubes of four sizes, always outside the ring; when it blinks they are thrown outward and drift back.
        const u = e.t - 1.12, kick = u < 0 ? 0 : Math.min(1, u / 0.08) * Math.exp(-Math.max(0, u - 0.08) * 3) * 9;
        const gold = e.t > 1.24;
        for (const [i, x0, y0, s] of [[0, 14, 50, 7], [1, 21, 90, 3], [2, 146, 88, 5], [3, 140, 45, 2]] as const) { const x = x0 + Math.round(Math.sin(e.loop * 1.6 + i * 1.7) * 2 + (x0 < 80 ? -kick : kick)), y = y0 + Math.round(Math.cos(e.loop * 2.1 + i * 1.3) * 3); b.rect(x - s - 1, y - s - 1, s * 2 + 2, s * 2 + 2, INK); b.rect(x - s, y - s, s * 2, s * 2, gold ? '#e8b840' : '#4fa4ac'); b.rect(x - s, y - s, s * 2, 2, gold ? '#fff6c0' : '#d0fbf2'); b.rect(x + s - 3, y - s + 2, 3, s * 2 - 2, gold ? '#8a5f20' : '#2a6870'); }
      },
    },
  ],
};

export const SHOTS: readonly Shot[] = [ENGINE, UNSEEN, TITAN, KEEPER];
