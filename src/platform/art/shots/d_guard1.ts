// The guardians' entrances, first half: Hollow Bloom, Abyssal Maw, Crystal Colossus, Tempest Wyrm. Only rows 32 to
// 108 of a picture are seen, for two seconds: the thing fills them, holds still, and at half a second makes one move.

import { hash, noise, type Ramp, type Sheet } from './kit';
import { clean, dome, hill, model, pen, piece, type Pen } from './d_tools';
import { between, stage, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const INK = '#120d18';
/** The one move: 0 before half a second, 1 after 0.9. */
const go = (e: Env, from = 0.5, to = 0.9): number => between(e.t, from, to);
const o = (v: number, i: number): number => v + (i % 2 ? Y : X);

// ------------------------------------------------------ D8, Hollow Bloom
const LEAF: Ramp = ['#21402e', '#37694a', '#5f9a4a', '#93c465'], FLESH: Ramp = ['#4a1c44', '#8c3a78', '#c4589f', '#f09ad0'];
/** One petal of the one flower: it grows from under the picture, `a` turns it about its foot. `open` 0 to 1 shows its inner face. */
function petal(p: Sheet, a: number, l: number, w: number, dark: number, open: number, far = false): void {
  const m = a < 0 ? -1 : 1, g = (i: number): string => LEAF[Math.max(0, i - dark)]!;
  const shape = [0, 4, -w * 0.62, -l * 0.2, -w, -l * 0.5, -w * 0.76, -l * 0.8, -w * 0.2, -l, w * 0.24, -l * 0.98, w * 0.8, -l * 0.78, w, -l * 0.5, w * 0.62, -l * 0.2];
  piece(p, (s) => {
    const c = (q: Sheet) => pen(q, 80 + X, 124 + Y, 1, a, 0, 0, m < 0);
    c(s).blob(shape, open > 0.4 ? FLESH[far ? 1 : 2]! : g(2));
    s.inside((q) => {
      const d = c(q);
      if (open > 0.4) {
        // Its inner face: dark in the throat, three soft veins, and the green edge curling over.
        d.blob([-w * 0.5, 0, -w * 0.6, -l * 0.4, 0, -l * 0.62, w * 0.6, -l * 0.4, w * 0.5, 0], FLESH[far ? 0 : 1]!);
        for (const u of [-0.42, 0, 0.42]) d.stroke([u * w * 0.5, -l * 0.3, u * w * 0.9, -l * 0.6, u * w * 1.1, -l * 0.86], [2.6, 1.8, 0.4], FLESH[far ? 2 : 3]!);
        d.stroke([w * 0.5, -l * 0.12, w * 1.02, -l * 0.5, w * 0.74, -l * 0.84, 0, -l * 1.02], [3, 8, 7, 3], g(2)); d.stroke([w * 0.9, -l * 0.3, w * 1.06, -l * 0.52, w * 0.84, -l * 0.8], [1, 3, 1], g(3));
        return;
      }
      d.blob([w * 0.1, 0, w * 0.2, -l * 0.5, w * 0.1, -l, w * 1.2, -l * 0.9, w * 1.2, 0], g(1)); d.blob([w * 0.62, 0, w * 0.86, -l * 0.5, w * 0.5, -l, w * 1.3, -l, w * 1.3, 0], g(0));
      d.stroke([0, 0, w * 0.06, -l * 0.5, 0, -l * 0.97], [5, 3, 0.8], g(0)); d.stroke([-2, 0, w * 0.06 - 2, -l * 0.5, -1, -l * 0.95], [1.4, 1.2, 0.4], g(3));
      d.stroke([-w * 0.7, -l * 0.3, -w * 0.88, -l * 0.52, -w * 0.62, -l * 0.8], [0.6, 3.4, 0.6], g(3));
      // Wet: two hard lights, no more.
      if (!dark) { d.stroke([-w * 0.5, -l * 0.6, -w * 0.46, -l * 0.7], [2.4, 1.6], '#eefad0'); d.stroke([-w * 0.42, -l * 0.44, -w * 0.4, -l * 0.48], [2, 1.4], '#eefad0'); }
    });
    // Where it is thin its own colour shows through: a red margin.
    if (open <= 0.4) s.rim(FLESH[far ? 0 : 1]!, m, 0, far ? 1 : 2);
  }, INK);
}
/** What is inside: five wide petals round a hollow, thorns all round its rim, and far down in it a light. f 0 opening, 1 open, 2 the thorns have closed on us a little. */
function flower(p: Sheet, f: number): void {
  const cx = 80 + X, cy = 71 + Y, l = f ? 84 : 58;
  for (const [a, k] of [[126, 0], [54, 0], [198, 1], [-18, 1], [-90, 2]] as const) piece(p, (s) => {
    const q = (t: Sheet) => pen(t, cx, cy, 1, ((a + 90) / 180) * Math.PI), w = l * 0.52;
    q(s).blob([-8, -14, -w * 0.8, -l * 0.42, -w, -l * 0.72, -w * 0.5, -l * 0.96, 0, -l * 0.9, w * 0.5, -l * 0.96, w, -l * 0.72, w * 0.8, -l * 0.42, 8, -14], FLESH[2]!);
    s.inside((t) => {
      const d = q(t);
      d.blob([-14, 0, -w * 0.52, -l * 0.42, -w * 0.3, -l * 0.62, 0, -l * 0.52, w * 0.3, -l * 0.62, w * 0.52, -l * 0.42, 14, 0], FLESH[1]!);
      d.stroke([-w * 0.84, -l * 0.5, -w * 0.94, -l * 0.74, -w * 0.5, -l * 0.94], [1, 4, 1], FLESH[3]!); d.stroke([0, -l * 0.4, 0, -l * 0.86], [2, 1], FLESH[1]!);
      // Wet: one hard light on each.
      d.stroke([-w * 0.6, -l * 0.72, -w * 0.5, -l * 0.84], [2.6, 1.8], '#ffe4f4'); d.stroke([-w * 0.66, -l * 0.62, -w * 0.65, -l * 0.65], [2, 1.6], '#ffe4f4');
      // Freckles that lead inward, as on flowers that want something.
      for (const [u, v, r] of [[-0.34, -0.7, 2.2], [0.3, -0.74, 2.6], [-0.14, -0.62, 1.7], [0.14, -0.6, 1.5]] as const) d.ell(u * w, v * l, r, r * 1.3, k === 2 ? '#fff2a8' : '#f6c4a4');
    });
  }, INK);
  const r = [18, 27, 24][f]!;
  piece(p, (s) => { const c = pen(s, cx, cy, 1), pts: number[] = []; for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2, q = r + 4 + (i % 2) * 2; pts.push(Math.cos(a) * q * 1.12, Math.sin(a) * q); } c.blob(pts, FLESH[0]!); }, INK);
  const c = pen(p, cx, cy, 1);
  c.ell(0, 0, r * 1.1, r, '#1d0c1e');
  // The light in the hollow: uneven, wet, not an eye.
  c.blob([-13, 3, -9, -8, 1, -11, 11, -7, 13, 4, 5, 10, -6, 11], '#5e2050'); c.blob([-9, 2, -6, -6, 2, -8, 8, -4, 9, 3, 3, 7, -4, 8], '#d86bb5'); c.blob([-5, 1, -3, -4, 3, -5, 5, 0, 1, 4, -3, 4.4], '#ffe9a0');
  // Thorns of no set: long and short, some leaning, and two places where there is none.
  for (let i = 0; i < 12; i++) {
    if (i === 3 || i === 8) continue;
    const a = (i / 12) * Math.PI * 2 + 0.2 + (hash(i, 1, 61) - 0.5) * 0.2, long = [0, 0.3, 0.06, 0, 0.22, 0.02, 0.34, 0.1, 0, 0.28, 0.04, 0.2][i]!, in_ = r * ([0.78, 0.7, 0.56][f]! - long), t = a + [0.1, 0.5, -0.2, 0, 0.3, 0.1, 0.05, -0.35, 0, 0.42, 0.1, -0.1][i]!;
    piece(p, (s) => { const d = pen(s, cx, cy, 1), at = (g: number, q: number): [number, number] => [Math.cos(g) * q * 1.12, Math.sin(g) * q]; d.poly([...at(a - 0.15, r + 3), ...at(a + 0.02, (r + in_) / 2 + 2), ...at(t, in_), ...at(a + 0.2, (r + in_) / 2 + 1), ...at(a + 0.17, r + 3)], '#f4ead0'); s.rim('#c08aa0', 1, 1, 1); }, '#240a24');
  }
}
const PARTS = [0, 0.2, 0.75, 1.15] as const;
const parted = (e: Env): number => stage(e.t, 0.5, 0.6, 0.72);
const BLOOM: Shot = {
  id: 'guardian:d01_hollow_bloom', size: [W, H], ground: '#0f1717', accent: '#d86bb5',
  layers: [
    { name: 'back', paint: (p) => { p.rect(0, 0, W, H, '#131f1c'); for (const [x, a] of [[10, -0.2], [40, 0.1], [128, -0.1], [160, 0.2]] as const) pen(p, x + X, 150 + Y, 1, a).blob([-20, 0, -26, -70, 0, -150, 26, -70, 20, 0], '#1b2e26'); }, push: [-8, 0] },
    { name: 'flower', by: [], frames: 3, frame: (e) => stage(e.t, 0.68, 1.3), show: (e) => e.t > 0.48, paint: flower, push: [2, 0] },
    { name: 'far', by: [], frames: 4, frame: parted, push: [3, 0], paint: (p, f) => { const k = PARTS[f]!; petal(p, -0.86 - k * 0.7, 100, 36, 1, 0, true); petal(p, 0.86 + k * 0.7, 100, 36, 1, 0, true); } },
    { name: 'doors', by: [], frames: 4, frame: parted, push: [3, 0], paint: (p, f) => { const k = PARTS[f]!; petal(p, -0.3 - k * 1.2, 112 - k * 20, 37, 0, f ? 1 : 0); petal(p, 0.3 + k * 1.2, 112 - k * 20, 37, 0, f ? 1 : 0); } },
    {
      // Threads of slime between the two, that stretch and snap.
      name: 'slime', push: [3, 0], live: (b, e) => {
        const t = e.t - 0.52; if (t < 0 || t > 0.5) return;
        const w = 6 + Math.min(1, t / 0.24) * 40;
        // Two ropes of it, thick at both ends; they part in the middle and are gone.
        for (const [y, end] of [[50, 0.14], [74, 0.2]] as const) for (let x = -w; x <= w; x++) { const u = Math.abs(x / w), gap = t > end ? (t - end) * 9 : 0; if (u < gap) continue; const h = Math.round(2 + u * u * 5 - gap); if (h > 0) { const sag = (1 - u * u) * (4 + t * 26); b.rect(80 + x, y + sag, 1, h + 1, '#c4589f'); b.rect(80 + x, y + sag, 1, 1, '#ffd0ec'); } }
      },
    },
    { name: 'lip', by: [], push: [6, 0], move: (e) => [0, Math.round(go(e, 0.5, 0.78) * 92)], paint: (p) => petal(p, 0.02, 48, 30, 0, 0) },
    { name: 'spores', live: (b, e) => { b.motes(9, 5, 1.6, (k, d) => (e.t < 0.6 ? null : { x: 80 + (d(1) - 0.5) * (30 + k * 120), y: 78 - k * 50 * d(2) + d(3) * 14, color: '#f09ad0', size: 2, alpha: 1 - k })); } },
  ],
};

// -------------------------------------------------------- D9, Abyssal Maw
const HIDE: Ramp = ['#0f1020', '#1c1a3e', '#2b2458', '#3b2f73', '#5a4a9a', '#8474c4'];
const LEVEL = 86;
function maw(p: Sheet, f: number): void {
  piece(p, (s) => {
    const c = pen(s, 80 + X, 0 + Y, 1);
    c.blob([-92, 152, -88, 96, -72, 72, -56, 62, -42, 66, -20, 73, 0, 75, 20, 73, 42, 66, 56, 62, 72, 72, 88, 96, 92, 152], HIDE[3]!);
    model(s, c, (x, y) => 40 * dome(x, y, 0, 132, 98, 74) + 12 * hill(Math.abs(x), y, 56, 76, 26, 22), [-0.3, -1, 0.55], HIDE, { base: -0.12, gain: 1.05, shade: (x, y) => (noise(x, y, 11, 6) - 0.5) * 0.12 });
    clean(s);
    // Rows of cold spots along the brow, as on something from very deep.
    for (const [x, y] of [[-24, 80], [3, 83], [27, 79]] as const) for (const [u, v, w] of [[0, 0, 3], [4, 2, 2], [-4, 2, 2], [1, 4, 2], [7, 0, 1]] as const) { c.dot(x + u, y + v, '#3f9c8c', w, w); if (w > 1) c.dot(x + u, y + v, '#8fe0c8', 1, 1); }
    // The mouth: from one side of him to the other.
    c.blob([-70, 98, -48, 93, -20, 90, 0, 89.4, 20, 90, 48, 93, 70, 98, 60, 124, 30, 140, 0, 144, -30, 140, -60, 124], '#b0305c');
    c.blob([-66, 99.6, -44, 95.4, 0, 92.4, 44, 95.4, 66, 99.6, 54, 122, 0, 139, -54, 122], '#3a0f2a');
    c.blob([-52, 106, 0, 100, 52, 106, 40, 122, 0, 132, -40, 122], '#0d0610');
    // Ten teeth, of no set: two of them far too long.
    for (const [u, l] of [[-59, 7], [-50, 11], [-38, 9], [-23, 24], [-10, 10], [4, 13], [17, 8], [31, 21], [45, 9], [57, 10]] as const) {
      const i = Math.round(u + 70), top = 98.4 - (1 - (u / 68) ** 2) * 6.6;
      s.poly([...c.to(u - 3.6, top), ...c.to(u + 3.6, top), ...c.to(u + (hash(i, 2, 9) - 0.5) * 2, top + l)], '#e8dcc8');
      s.poly([...c.to(u + 0.8, top), ...c.to(u + 3.6, top), ...c.to(u + (hash(i, 2, 9) - 0.5) * 2, top + l)], '#a8948c');
    }
    c.stroke([-71, 98, -48, 92.4, -20, 89.6, 0, 89, 20, 89.6, 48, 92.4, 71, 98], [2, 3.4, 3.4, 3.4, 3.4, 3.4, 2], '#c8406c'); c.curve([-70, 96, -48, 91, -20, 88, 0, 87.6, 20, 88, 48, 91, 70, 96], '#f07a9c');
    // Before he moves there is only something darker than the dark.
    if (!f) s.map((_x, _y, c0) => (c0 === INK ? undefined : '#10132a'));
  }, f ? INK : null);
  // Eyes far apart, each with its own mind for a moment, then both on us.
  for (const m of [-1, 1]) {
    const c = pen(p, 80 + X + m * 56, 80 + Y, 1, m * 0.1);
    c.ell(0, 0.6, 14.4, 11, INK); c.ell(0, 0, 13, 9.6, '#ffe066'); c.blob([-13, 1, -8, -9, 0, -10, 8, -9, 13, 1, 6, -3.4, 0, -4.4, -6, -3.4], '#c89a30');
    c.blob([-7, 5.6, 0, 8.4, 8, 5, 3, 7.4, -3, 7.6], '#fff6c0');
    // f 2: they have come down to us.
    c.ell(-m * (f > 1 ? 4 : 1), f > 1 ? 2.6 : 0.6, 2.6, f > 1 ? 6.6 : 8, '#1a1020'); c.dot(-7, -3, '#ffffff', 3, 3);
    // Heavy lids that slant down to the middle and cut the iris.
    p.inside((s) => pen(s, 80 + X + m * 56, 80 + Y, 1).poly([-m * 17, -14, m * 17, -14, m * 17, -9.6, -m * 15, 0.4], HIDE[f ? (m < 0 ? 4 : 3) : 0]!), (x, y) => Math.hypot((x - 80 - X - m * 56) / 15, (y - 80 - Y) / 12) < 1.04);
    const d = pen(p, 80 + X + m * 56, 80 + Y, 1); d.stroke([-m * 15, 0.6, m * 1, -4.6, m * 15, -8.4], [1.6, 2.4, 1.2], INK);
  }
}
const surface = (e: Env): number => LEVEL + Math.round(Math.sin(e.loop * 1.4) * 0.6);
const MAW: Shot = {
  id: 'guardian:d02_abyssal_maw', size: [W, H], ground: '#0a0d1a', accent: '#ffe066',
  layers: [
    { name: 'back', push: [-8, 0], paint: (p) => { p.blend(0, 0, W, 96, ['#0a0d1a', '#101528', '#182338', '#223650'], 0.7); for (let i = 0; i < 9; i++) { const x = 6 + i * 21, w = 7 + hash(i, 1, 5) * 7; p.blend(x, 20, w, 70, ['#0d1222', '#141d30'], 0.9); p.rect(x, 20, 1, 70, '#26405a'); } p.glow(88, 90, 80, 24, '#2c5a68', 0.7); } },
    { name: 'maw', by: [], frames: 3, frame: (e) => stage(e.t, 0.5, 1.05), paint: maw, move: (e) => [0, 3 - Math.round(38 * go(e, 0.5, 1.0))], push: [4, 0], mask: (e) => (y) => (y < surface(e) + 1 ? [0, 160] : null) },
    // Under the surface only a darkness, and the light of the eyes.
    { name: 'water', by: [], frames: 3, fps: 4, size: [W, 60], at: [-X, LEVEL], paint: (p, f) => { p.blend(0, 0, W, 60, ['#1c3048', '#121c30', '#0a0f1e', '#070a14'], 0.6); for (const [y, n] of [[5, 7], [13, 5], [23, 4], [36, 3]] as const) for (let i = 0; i < n; i++) { const l = 7 + y * 0.4 + hash(i, y, 9) * 10 + Math.sin((f / 3 + hash(i, y, 8)) * 6.28) * 3; p.rect(((i + hash(i, y, 7)) / n) * W, y + (i % 3), l, 1, i % 3 ? '#26405a' : '#3f9c8c'); } p.rect(0, 0, W, 1, '#5a8aa0'); } },
    {
      name: 'light', live: (b, e) => {
        const y = surface(e), up = go(e, 0.5, 1.0);
        for (const m of [-1, 1]) for (let j = 1; j < 16; j += 2) { const w = (12 - j * 0.6) * (0.7 + 0.3 * Math.sin(e.loop * 5 + j)); b.rect(82 + m * 56 - w / 2 + Math.sin(e.loop * 3 + j) * 2, y + j + up * 4, w, 1, j < 6 ? '#ffe066' : '#a88a3a', 0.9 - j * 0.04); }
        // The water runs off him, and the teeth come clear.
        // (Five streams: thin where they leave him, broken into longer and longer drops.)
        const t = e.t - 0.55;
        if (t > 0 && t < 0.75) for (const [x, w, d] of [[15, 3, 0], [38, 2, 0.1], [66, 4, 0.05], [104, 2, 0.14], [145, 3, 0.04]] as const) { const k = t - d; if (k <= 0) continue; const top = y - 40 * up + (x > 50 && x < 120 ? 8 : 0) + Math.max(0, k - 0.3) * 120; for (let j = 0, q = top; j < 6 && q < y; j++) { const l = Math.min(y - q, 2 + j * 1.6), n = Math.max(1, Math.min(w, j)); b.rect(x + (w - n) / 2, q, n, l, j < 2 ? '#a8dce0' : '#5a8aa0'); if (n > 1) b.rect(x + (w - n) / 2, q, 1, l, '#a8dce0'); q += l + 2 + (j % 2); } }
        for (let i = 0; i < 3; i++) { const k = e.t - 0.5 - i * 0.22; if (k > 0) { const w = 60 + k * 110; b.rect(82 - w, y + 2 + k * 12, w * 2, 1, '#8fc8c8', Math.max(0, 0.9 - k)); } }
      },
    },
  ],
};

// --------------------------------------------------- D10, Crystal Colossus
const ROCK: Ramp = ['#17141c', '#2a2630', '#3f3a47', '#5b5563', '#7a7385', '#a39cac'];
const GEM: Ramp = ['#2a1c46', '#4a3470', '#7450b0', '#9d6fe0', '#c8a6f4', '#e9d5ff'];
/** A block of split stone: a many-cornered plate cut into flat faces round a point. */
function block(p: Sheet, pts: readonly number[], cx: number, cy: number, seed: number, dark = 0, r: Ramp = ROCK): void {
  piece(p, (s) => {
    const n = pts.length / 2;
    for (let i = 0; i < n; i++) {
      const [ax, ay, bx, by] = [pts[i * 2]!, pts[i * 2 + 1]!, pts[((i + 1) % n) * 2]!, pts[((i + 1) % n) * 2 + 1]!];
      const nx = (by - ay), ny = -(bx - ax), l = Math.hypot(nx, ny) || 1;
      const side = (nx * ((ax + bx) / 2 - cx) + ny * ((ay + by) / 2 - cy)) < 0 ? -1 : 1;
      const lit = ((nx / l) * -0.55 + (ny / l) * -0.8) * side;
      const tone = 2.3 + lit * 1.9 + (hash(i, 1, seed) - 0.5) * 0.7 - dark;
      const c = r[Math.max(0, Math.min(5, Math.round(tone)))]!;
      s.poly([ax, ay, bx, by, cx, cy].map(o), c);
      s.poly([ax, ay, bx, by, bx + (cx - bx) * 0.22, by + (cy - by) * 0.22, ax + (cx - ax) * 0.22, ay + (cy - ay) * 0.22].map(o), r[Math.max(0, Math.min(5, Math.round(tone + (lit > 0 ? 1 : -1))))]!);
    }
    // The flat face in the middle, chips and a crack.
    const inner = pts.map((v, i) => { const q = i % 2 ? cy : cx; return q + (v - q) * 0.62; });
    s.poly(inner.map(o), r[Math.max(0, Math.min(5, Math.round(2.6 - dark)))]!);
    // A few chipped facets.
    s.inside((q) => { for (let i = 0; i < 4; i++) { const a = hash(i, 5, seed) * 6.28, d = 0.5 + hash(i, 6, seed) * 0.5, x = cx + Math.cos(a) * d * 22 + X, y = cy + Math.sin(a) * d * 20 + Y, w = 3 + hash(i, 7, seed) * 4; q.poly([x - w, y, x + w * 0.4, y - 3, x + w, y + 1.4], r[Math.max(0, Math.min(5, Math.round(1.6 - dark)))]!); q.poly([x - w, y, x + w, y + 1.4, x + w * 0.2, y + 3], r[Math.max(0, Math.min(5, Math.round(3.6 - dark)))]!); } });
    clean(s);
    const k = hash(2, 2, seed) * 6 - 3;
    s.curve([cx + k, cy - 12, cx + k + 3, cy - 3, cx + k - 1, cy + 4, cx + k + 4, cy + 13].map(o), r[0]!);
  }, INK);
}
function crystal(p: Sheet, x: number, y: number, l: number, w: number, a: number): void {
  piece(p, (s) => {
    const c = pen(s, x + X, y + Y, 1, a);
    c.poly([-w, 0, -w * 0.8, -l * 0.7, 0, -l, w * 0.8, -l * 0.7, w, 0], GEM[2]!); c.poly([-w, 0, -w * 0.8, -l * 0.7, 0, -l, -w * 0.15, -l * 0.62, -w * 0.2, 0], GEM[4]!); c.poly([w * 0.35, 0, w * 0.3, -l * 0.62, 0, -l, w * 0.8, -l * 0.7, w, 0], GEM[1]!);
    c.curve([-w * 0.2, 0, -w * 0.15, -l * 0.62, 0, -l], GEM[5]!);
  }, INK);
}
/** The wall that is a shoulder, and the head behind it. f 0 only a wall with two slits, 1 it has moved, 2 the head comes round, 3 it stops, on us. */
function colossus(p: Sheet, f: number): void {
  if (f === 0) {
    block(p, [-30, 160, -26, 10, 70, 6, 82, 60, 74, 160], 30, 78, 3, 0.1);
    block(p, [72, 160, 80, 62, 70, 4, 190, 8, 190, 160], 128, 82, 7, 0.4);
    p.curve([70, 4, 79, 40, 82, 62, 76, 100, 74, 150].map(o), INK); p.curve([71, 4, 80, 40, 83, 62, 77, 100, 75, 150].map(o), ROCK[3]!);
    // Two small lights, far back in the crack.
    for (const [x, y] of [[96, 66], [118, 64]] as const) { p.poly([x - 8, y - 2, x + 8, y - 3, x + 6, y + 5, x - 6, y + 5].map(o), INK); p.poly([x - 4, y, x + 4, y - 0.6, x + 3, y + 3, x - 3, y + 3].map(o), GEM[3]!); p.rect(x - 1 + X, y + 1 + Y, 3, 1, GEM[5]!); p.curve([x - 7, y + 5, x + 6, y + 5].map(o), ROCK[4]!); }
    p.curve([84, 64, 89, 66].map(o), INK); p.curve([103, 67, 111, 65].map(o), INK); p.curve([125, 64, 136, 70, 142, 82].map(o), INK);
    return;
  }
  const hx = [0, 106, 98, 88][f]!, hy = [0, 66, 67, 69][f]!, sq = [0, 0.62, 0.84, 1][f]!;
  // Far shoulder in shadow, neck, head; the near shoulder uncovers them as he turns.
  crystal(p, 142, 84, 34, 7, 0.35); crystal(p, 156, 88, 26, 5, 0.6);
  block(p, [92, 84, 124, 72, 158, 78, 178, 100, 178, 154, 88, 154], 132, 114, 5, 2);
  const hb = (v: number[]): number[] => v.map((q, i) => (i % 2 ? hy + q : hx + q * sq));
  block(p, hb([-30, -20, -20, -36, 8, -40, 26, -32, 31, -12, 28, 16, 16, 30, -14, 31, -28, 14]), hx - 2 * sq, hy - 4, 11, 0.1);
  // Brow and jaw as slabs of their own, and the dark between them where the eyes are.
  block(p, hb([-31, -14, -22, -22, 20, -23, 32, -15, 30, -7, -29, -5]), hx, hy - 14, 13, -0.4);
  block(p, hb([-25, 9, 26, 7, 22, 24, 12, 33, -12, 33, -23, 22]), hx, hy + 20, 17, 0.2);
  const slot = hb([-27, -5, 29, -7, 26, 7, -24, 8]).map(o);
  piece(p, (s) => {
    s.poly(slot, '#0f0b14');
    s.inside((q) => { for (const m of [-1, 1]) {
      const ex = hx + (m * 13 + 1) * sq, big = f === 3;
      q.poly([ex - 9 * sq, hy - 3 + m, ex + 9 * sq, hy - 3 - m, ex + 6 * sq, hy + 6, ex - 6 * sq, hy + 6].map(o), GEM[big ? 1 : 0]!);
      q.poly([ex - 7 * sq, hy - 1 + m * 1.8, ex + 7 * sq, hy - 1 - m * 1.8, ex + 4 * sq, hy + (big ? 4.4 : 3), ex - 4 * sq, hy + (big ? 4.4 : 3)].map(o), GEM[3]!);
      q.poly([ex - 4 * sq, hy + 0.4 + m, ex + 4 * sq, hy + 0.4 - m, ex + 2 * sq, hy + (big ? 3 : 2), ex - 2 * sq, hy + (big ? 3 : 2)].map(o), GEM[5]!);
    } });
  });
  // Their light on his cheekbones: one plane under each.
  if (f > 1) for (const m of [-1, 1]) { const ex = hx + (m * 13 + 1) * sq; p.poly([ex - 8 * sq, hy + 9.4, ex + 8 * sq, hy + 9, ex + 4 * sq, hy + 13, ex - 4 * sq, hy + 13].map(o), GEM[2]!); }
  crystal(p, hx - 9 * sq, hy - 15, 16, 5, -0.2); crystal(p, hx + 12 * sq, hy - 15, 12, 4, 0.3);
  const d = [0, -6, -20, -34][f]!, dn = [0, 6, 10, 13][f]!;
  crystal(p, 26 + d, 60 + dn, 28, 7, -0.35); crystal(p, 46 + d, 50 + dn, 32, 9, -0.05); crystal(p, 64 + d, 52 + dn, 24, 7, 0.3);
  block(p, [-60 + d, 154, -50 + d, 70 + dn, -10 + d, 50 + dn, 40 + d, 40 + dn, 80 + d, 44 + dn, 98 + d, 66 + dn, 104 + d, 104 + dn, 94 + d, 154], 40 + d, 92 + dn, 3, -0.1);
  // Its big faces, and one vein of crystal with light in it.
  const sh = (v: number[]): number[] => v.map((q, i) => (i % 2 ? q + dn + Y : q + d + X));
  p.poly(sh([-6, 66, 40, 60, 24, 154, -30, 154]), ROCK[4]!); p.poly(sh([40, 60, 72, 74, 62, 154, 24, 154]), ROCK[3]!); p.poly(sh([72, 74, 80, 104, 76, 154, 62, 154]), ROCK[2]!);
  for (const [w, c] of [[7, INK], [5, GEM[1]!], [3, GEM[3]!], [1.2, GEM[5]!]] as const) p.poly(sh([58 - w * 0.2, 66 - w * 0.3, 60 + w * 0.6, 80, 51 + w * 0.6, 92, 55 + w * 0.5, 112 + w * 0.3, 47 - w * 0.4, 93, 56 - w * 0.6, 80]), c);
  // One long edge of light on the near shoulder.
  p.poly([-10 + d, 51 + dn, 40 + d, 41 + dn, 80 + d, 45 + dn, 78 + d, 48 + dn, 40 + d, 44 + dn, -8 + d, 55 + dn].map(o), ROCK[5]!);
}
const COLOSSUS: Shot = {
  id: 'guardian:d03_crystal_colossus', size: [W, H], ground: '#120d18', accent: '#9d6fe0',
  layers: [
    { name: 'back', push: [-7, 0], paint: (p) => { p.blend(0, 0, W, H, ['#241c36', '#1c1628', '#120d18'], 0.7); for (let i = 0; i < 26; i++) { const x = hash(i, 1, 4) * W, y = hash(i, 2, 4) * H, r = 5 + hash(i, 3, 4) * 14; p.poly([x - r, y, x - r * 0.3, y - r * 0.8, x + r, y - r * 0.2, x + r * 0.4, y + r * 0.7], i % 3 ? '#1f192c' : '#2a2238'); } } },
    { name: 'giant', by: [], frames: 4, frame: (e) => stage(e.t, 0.5, 0.62, 0.72), paint: colossus, push: [5, 0], move: (e) => [0, !e.calm && e.t > 0.5 && e.t < 0.9 ? (Math.floor(e.t * 24) % 2) : 0] },
    {
      name: 'grit', live: (b, e) => {
        if (e.t < 0.5) return;
        const t = e.t - 0.5;
        for (let i = 0; i < 14; i++) { const v = 20 + hash(i, 1, 6) * 30, x = 40 + hash(i, 2, 6) * 90 + (hash(i, 3, 6) - 0.5) * 40 * t, y = 36 + hash(i, 4, 6) * 26 + v * t + 60 * t * t; b.rect(x, y, i % 3 ? 2 : 4, i % 3 ? 2 : 3, i % 2 ? '#7a7385' : '#5b5563'); }
      },
    },
  ],
};

// ------------------------------------------------------ D11, Tempest Wyrm
const PLUME: Ramp = ['#14262f', '#1f3b49', '#2f5d73', '#417489', '#5a8fa8', '#a8dadc'];
const STORM: Ramp = ['#1b2c3a', '#2a4050', '#3f5d6e', '#6b8b98', '#a9c2c8', '#e0eef0'];
function wing(p: Sheet): void {
  // One wing, longer than the picture: the arm along the top, the long feathers hanging from it.
  const arm = (u: number): [number, number] => [-14 + u * 200, 60 - Math.sin(u * 2.6) * 30 + u * 8];
  for (let row = 0; row < 3; row++) for (let i = 0; i < 14; i++) {
    const u = (i + row * 0.5) / 14, [x, y] = arm(u), l = [86, 52, 26][row]! * (0.75 + 0.35 * Math.sin(u * 3)), lean = 26 - u * 40;
    piece(p, (s) => {
      const c = [PLUME[1]!, PLUME[2]!, PLUME[3]!][row]!;
      s.stroke([x, y - 2, x + lean * 0.35, y + l * 0.55, x + lean, y + l].map(o), [9, 18, 3], c);
      s.rim(PLUME[Math.min(5, row + 3)]!, -1, 0, 1); s.curve([x, y, x + lean * 0.35, y + l * 0.55, x + lean * 0.95, y + l * 0.95].map(o), PLUME[Math.max(0, row)]!);
    }, '#0e1a22');
  }
  piece(p, (s) => { const pts: number[] = []; for (let i = 0; i <= 8; i++) pts.push(...arm(i / 8)); s.stroke(pts.map(o), [16, 14, 12, 11, 12, 13], PLUME[3]!); s.rim(PLUME[5]!, 0, -1, 2); s.rim(PLUME[4]!, -1, -1, 3); s.rim(PLUME[1]!, 0, 1, 3); }, '#0e1a22');
}
/** The head, beak to the left, its scaled neck running off to the right. f 0 stretched, still flying in; 1 there, crest thrown forward; 2 at rest; 3 a blink; 4 the cry; 5 and 6 rest and cry in the light of a bolt. */
function wyrm(p: Sheet, f: number): void {
  const bolt = f > 4, cry = f === 4 || f === 6, k = f === 0 ? 1.25 : 1, drop = cry ? 6 : 0;
  const at = (s: Sheet): Pen => { const c = pen(s, 0, 0, 1); return k === 1 ? c : { ...c, blob: (v, col) => c.blob(v.map((q, i) => (i % 2 ? 78 + (q - 78) * 0.9 : 40 + (q - 40) * k)), col), stroke: (v, w, col) => c.stroke(v.map((q, i) => (i % 2 ? 78 + (q - 78) * 0.9 : 40 + (q - 40) * k)), w, col), poly: (v, col) => c.poly(v.map((q, i) => (i % 2 ? 78 + (q - 78) * 0.9 : 40 + (q - 40) * k)), col), curve: (v, col) => c.curve(v.map((q, i) => (i % 2 ? 78 + (q - 78) * 0.9 : 40 + (q - 40) * k)), col) }; };
  // Neck: rows of broad scales, light above, dark below.
  piece(p, (s) => {
    at(s).blob([92, 50, 112, 38, 146, 32, 190, 34, 240, 40, 240, 132, 186, 128, 140, 118, 108, 108, 90, 96], PLUME[2]!);
    s.inside((q) => {
      const c = at(q);
      c.blob([90, 98, 112, 96, 150, 104, 200, 112, 244, 114, 244, 140, 160, 140, 100, 116], PLUME[1]!); c.blob([100, 40, 146, 30, 200, 32, 244, 38, 244, 56, 190, 50, 146, 50, 110, 56], PLUME[4]!);
      for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) { const x = 124 + i * 13 + (r % 2) * 6.5, y = 50 + r * 11 + i * 0.8; c.curve([x + 8, y - 6, x, y - 3, x - 1, y + 2, x + 7, y + 5], r > 3 ? PLUME[0]! : PLUME[1]!); if (r < 3) c.curve([x + 7, y - 4, x + 2, y - 2], r ? PLUME[3]! : PLUME[5]!); }
    });
  }, INK);
  // Two horns that are feathers, swept back; the crest behind them comes a moment late.
  const whip = f === 1 ? 16 : f === 0 ? -5 : 0;
  for (const [i, c0, c1] of [[2, '#5a8fa8', '#82b6c2'], [1, '#82b6c2', '#a8dadc'], [0, '#a8dadc', '#e0f4f4']] as const) piece(p, (s) => {
    const c = at(s), x = 104 + i * 11, y = 52 - i * 4;
    c.stroke([x, y, x + 24, y - 10 - whip * 0.5, x + 58, y - 14 - whip, x + 92, y - 6 - whip * 1.6], [9, 12, 8, 0.8], c0); c.stroke([x + 4, y - 3, x + 26, y - 13 - whip * 0.5, x + 56, y - 17 - whip], [1, 3, 1], c1);
  }, INK);
  // One true horn, ringed, swept back over them: no bird has that.
  piece(p, (s) => { const c = at(s); c.stroke([106, 54, 124, 42, 146, 35, 172, 36 - whip * 0.3], [13, 11, 7, 0.8], '#cdb98c'); s.rim('#f6e8c0', 0, -1, 2); s.rim('#8a7450', 0, 1, 2); for (const [x, y, l] of [[117, 46, 5], [126, 41.4, 5], [135, 38.6, 4], [144, 36, 3]] as const) c.stroke([x - 1.4, y - l, x + 1.4, y + l], [1, 1], '#8a7450'); }, INK);
  // A pale mask, and the jaw.
  piece(p, (s) => {
    const c = at(s);
    c.blob([84, 90, 100, 92, 124, 92, 122, 102 + drop * 0.5, 104, 108 + drop, 86, 104 + drop], '#5a8fa8'); s.rim('#a8dadc', 0, -1, 1);
  }, INK);
  // Long feathers from behind the cheek, one over the other, that end in points on the scales of the neck.
  for (const [pts, c, l] of [[[112, 88, 130, 99, 148, 102, 170, 114], '#5a8fa8', '#82b6c2'], [[114, 62, 134, 58, 152, 58, 178, 52], '#82b6c2', '#a8dadc'], [[114, 84, 132, 90, 152, 91, 180, 98], '#82b6c2', '#a8dadc'], [[116, 74, 136, 73, 158, 74, 190, 72], '#a8dadc', '#e0f4f4']] as const) piece(p, (s) => { at(s).stroke(pts, [12, 17, 12, 0.6], c); s.rim(l, 0, -1, 2); at(s).stroke([pts[2] - 4, pts[3], pts[4], pts[5], pts[6] - 12, (pts[5] + pts[7]) / 2], [0.8, 1, 0.6], c === '#a8dadc' ? '#82b6c2' : '#417489'); }, INK);
  piece(p, (s) => {
    at(s).blob([72, 66, 86, 52, 106, 47, 122, 51, 132, 60, 136, 71, 134, 82, 127, 91, 116, 97, 104, 97, 84, 94, 74, 84], '#a8dadc');
    s.inside((q) => { const c = at(q); c.blob([80, 88, 104, 86, 122, 82, 122, 100, 90, 104], '#82b6c2'); c.blob([74, 64, 88, 53, 108, 48, 124, 54, 108, 56, 92, 61, 80, 69], '#e0f4f4'); });
  }, INK);
  // The beak: three golds that follow its curve, and a real hook. It opens on the cry.
  if (cry) piece(p, (s) => at(s).blob([92, 86, 70, 88, 56, 92, 62, 98, 90, 104], '#5a1c28'), INK);
  piece(p, (s) => { const c = at(s); c.blob([92, 90 + drop, 74, 91 + drop, 60, 94 + drop, 57, 97 + drop, 68, 101 + drop, 92, 102 + drop], '#a8843c'); s.rim('#ffe066', 0, -1, 1); }, INK);
  piece(p, (s) => {
    at(s).blob([92, 62, 76, 61, 60, 66, 47, 76, 41, 89, 41, 106, 47, 97, 54, 91, 70, 90, 92, 91], '#d0a048');
    s.inside((q) => { const c = at(q); c.stroke([92, 64, 74, 64, 58, 71, 48, 82], [5, 8, 6, 1], '#ffe066'); c.stroke([92, 92, 70, 91, 54, 92, 45, 98, 41, 108], [9, 8, 7, 6, 3], '#8c6630'); });
    at(s).stroke([80, 74, 74, 73, 69, 77], [1, 2.6, 1], '#3a2a18');
  }, INK);
  // The eye: half in the shade of a brow that comes down to the beak, a slit for a pupil.
  const c = at(p);
  c.blob([91, 76, 95, 68, 104, 65.6, 114, 69, 118, 76, 112, 82.6, 102, 84, 95, 81.6], '#142028');
  if (f === 3) c.stroke([93, 76, 104, 80, 116, 76], [1.4, 3, 1.4], '#5a8fa8');
  else { p.inside((q) => { const d = at(q); d.blob([94, 76, 98, 69.6, 104, 68, 112, 71, 115.6, 76, 110, 81, 102, 82, 97, 80], '#ffe066'); d.blob([92, 74, 98, 66, 118, 68, 118, 76, 106, 73.6], '#b88830'); d.blob([102, 66, 105, 66, 105.4, 76, 103.6, 82, 101.6, 76], '#16110f'); d.dot(97 * (k === 1 ? 1 : 1.1), 75, '#ffffff', 2, 2); }, (_x, _y, o0) => o0 === '#142028'); }
  piece(p, (s) => { at(s).blob([84, 73, 92, 66, 102, 61, 114, 61, 126, 66, 116, 68.6, 104, 69, 94, 73, 87, 78], PLUME[3]!); s.rim(PLUME[5]!, 0, -1, 2); }, INK);
  if (bolt) p.rim('#ffffff', -1, -1, 2, (x, y) => p.get(x, y) !== INK || y > 98);
}
/** A length of its body, crossing under the wing in the cloud. */
function coil(p: Sheet): void {
  piece(p, (s) => {
    s.stroke([-10, 100, 26, 86, 66, 90, 104, 108, 150, 112, 190, 96].map(o), [18, 25, 28, 26, 24, 20], PLUME[2]!);
    s.inside((q) => { q.stroke([-10, 108, 26, 95, 66, 100, 104, 118, 150, 121, 190, 104].map(o), [8, 10, 12, 10, 10, 8], PLUME[1]!); q.stroke([-10, 93, 26, 77, 66, 79, 104, 97, 150, 102, 190, 88].map(o), [3, 5, 5, 5, 5, 3], PLUME[4]!); for (let i = 0; i < 17; i++) { const x = i * 11 - 6, y = 92 + Math.sin(i * 0.52 - 1.4) * 9 + i; q.curve([x + 5, y - 11, x, y - 6, x + 1, y, x + 6, y + 4].map(o), PLUME[0]!); } });
  }, '#0e1a22');
}
const WYRM: Shot = {
  id: 'guardian:d04_tempest_wyrm', size: [W, H], ground: '#1b2c3a', accent: '#a8dadc',
  layers: [
    { name: 'back', push: [-6, 0], paint: (p) => { p.blend(0, 0, W, H, ['#2a4050', '#3f5d6e', '#6b8b98', '#8fabb2'], 0.6); for (let i = 0; i < 7; i++) p.cloud(10 + i * 27, 60 + hash(i, 1, 5) * 60, 60, 26, [STORM[1]!, STORM[2]!, STORM[3]!, STORM[4]!].slice(i % 2, 3 + (i % 2)), i + 3); } },
    { name: 'wing', by: [], paint: wing, push: [10, 0], move: (e) => [0, Math.round(Math.sin(e.loop * 2.4) * 2) - 6 * go(e)] },
    { name: 'coil', by: [], paint: coil, push: [6, 0], move: (e) => [0, Math.round(Math.sin(e.loop * 2 + 1) * 2)] },
    { name: 'mist', by: [], size: [320, 40], at: [0, 84], wrap: true, drift: [-60, 0], paint: (p) => { for (let i = 0; i < 12; i++) p.cloud(i * 28 + 10, 22 + hash(i, 2, 5) * 14, 50, 20, [STORM[3]!, STORM[4]!, STORM[5]!], i + 20); } },
    {
      name: 'wyrm', by: [], size: [232, 152], at: [0, -6], show: (e) => e.t > 0.42, paint: wyrm, move: (e) => [170 - 150 * go(e, 0.45, 0.85) - 12 * go(e, 0.85, 2), Math.round(18 * (1 - go(e, 0.45, 0.85)))],
      frames: 7, frame: (e) => { const t = e.t; return t < 0.74 ? 0 : t < 0.88 ? 1 : t < 0.94 ? 5 : t < 1.0 ? 6 : t < 1.3 ? 4 : t >= 1.42 && t < 1.54 ? 3 : 2; },
    },
    { name: 'wind', live: (b, e) => { for (let i = 0; i < 7; i++) { const l = 14 + hash(i, 1, 8) * 30, x = 200 - ((e.loop * (180 + hash(i, 2, 8) * 160) + hash(i, 3, 8) * 260) % 260); b.rect(x, 34 + hash(i, 4, 8) * 72, l, 1, '#e0eef0', 0.55); } } },
  ],
};

export const SHOTS: readonly Shot[] = [BLOOM, MAW, COLOSSUS, WYRM];
