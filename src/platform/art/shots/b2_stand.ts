// B2, he stands: an old man between them and the light. Seen from behind the dog's ears. Settings: `up` true, the
// wand goes up; `flare` 0 to 2, the light at its tip.

import type { Look } from '../../../game/cinema/types';
import { area, disc, off, piece } from './b_flesh';
import { laid, oswinFeatures, oswinHead } from './b_oswin_head';
import { along, graded, gradedRamp, hash, INK, noise, RAMPS, Sheet } from './kit';
import { between, stage, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const o = (...pts: number[]): number[] => off(pts, X, Y);
const B = RAMPS.breach;
const ROBE = gradedRamp(RAMPS.robe, 'violet'), SKIN = gradedRamp(RAMPS.oldSkin, 'violet'), BEARD = gradedRamp(RAMPS.beard, 'violet'), GOLD = gradedRamp(RAMPS.gold, 'violet');
const EDGE = '#c77dff';

function sky(p: Sheet): void {
  // Torn cloud running out of the light, which stands just off the right edge.
  const r = ['#120a20', '#1b0f2c', '#231338', '#351d56', '#4b2a78', '#6b3aa0', '#8b4fc9'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = 196 - x, dy = y - 74, d = Math.hypot(dx, dy * 1.15), a = Math.atan2(dy, dx);
    const streak = noise(a * 17 + 40, d * 0.028, 1.5, 3) * 0.5 + noise(a * 40 + 90, d * 0.05, 1.5, 4) * 0.22;
    p.px(x, y, along(r, 1.06 - d / 165 + (streak - 0.36) * 0.62, x, y, 0.3));
  }
}
function ground(p: Sheet): void {
  for (let x = 0; x < W; x++) {
    const h = 104 + Y + Math.sin(x * 0.03) * 2 + noise(x, 2, 18, 5) * 3;
    for (let y = Math.floor(h); y < H; y++) p.px(x, y, along([B[2], '#351d56', B[1], '#1b0f2c', B[0]], (y - h) / 26 + (noise(x, y * 2, 12, 6) - 0.5) * 0.3, x, y, 0.4));
  }
  for (let i = 0; i < 90; i++) {
    const x = hash(i, 1, 8) * W, y = 108 + hash(i, 2, 8) * 10 + Y, l = 5 + hash(i, 3, 8) * 7;
    p.stroke([x, y, x - 1, y - l * 0.6, x - 3 - l * 0.4, y - l], [2.4, 1.8, 0.3], hash(i, 4, 8) > 0.66 ? '#6b3aa0' : hash(i, 4, 8) > 0.3 ? B[2] : B[1]);
  }
}

const SHOE = gradedRamp(['#2a1c1c', '#4a2f26', '#6f4a35'], 'violet'), SOCK = gradedRamp(['#8a8580', '#c8c0b0', '#e6dcc4'], 'violet');
/** The light of the breach along every edge of the outline that faces it. */
function edged(p: Sheet, c: string): void {
  const src = p.d.slice();
  for (let y = 0; y < p.h; y++) for (let x = 1; x < p.w - 1; x++) { const i = y * p.w + x; if (src[i] === INK && src[i + 1] == null && src[i - 1] && src[i - 1] !== INK) p.d[i - 1] = c; }
}

/** Robe, beard, hat; the wind out of the light blows all of it to the left. Four drawings. */
function man(out: Sheet, f: number, k: Look): void {
  const p = new Sheet(W, H);
  const s = Math.sin((f / 4) * Math.PI * 2), c = Math.cos((f / 4) * Math.PI * 2);
  // Two thin legs in the stockings and shoes he ran in, planted wide apart. He leans away from it, and does not go.
  for (const [kx, ax] of [[67, 55], [88, 98]] as const) {
    piece(p, (q) => { const m = (kx + ax) / 2 + (ax > kx ? 5 : 1); q.stroke(o(kx, 88, m, 98, ax, 108), [8, 6, 5], SOCK[1]!); q.stroke(o(kx - 2, 88, m - 2, 98, ax - 1.6, 108), [2.4, 2.4, 2], SOCK[0]!); });
    piece(p, (q) => { q.blob(o(ax - 4, 105, ax + 3, 105, ax + 6, 108, ax + 12, 109.6, ax + 12, 113, ax - 5, 113), SHOE[1]!); q.stroke(o(ax - 2, 106, ax + 3, 107, ax + 8, 110), [1.6, 1.6, 1], SHOE[2]!); });
  }
  // The part of the robe that flies.
  piece(p, (q) => {
    q.blob(o(69, 60, 62, 72, 52 + s, 80 + c * 2, 38 + s * 2, 80 + c * 4, 24 + s * 3, 85 + c * 5, 34 + s * 2, 91 + c * 3, 48, 95 + c * 2, 64, 97, 74, 86), ROBE[1]!);
    area(q, o(28, 84 + c * 4, 46, 84 + c * 2, 60, 78, 70, 78, 62, 102, 30, 98), () => ROBE[0]);
    q.stroke(o(24 + s * 3, 85.6 + c * 5, 35 + s * 2, 90 + c * 3, 48, 94 + c * 2, 62, 96), [1.6, 2.6, 2.6, 2.6], GOLD[0]!);
  });
  // The robe itself, stretched tight from knee to knee.
  piece(p, (q) => {
    q.blob(o(71, 56, 79, 54, 87, 57, 90, 66, 90, 76, 97, 84, 101, 95, 91, 98, 79, 94, 66, 98, 53, 101, 56, 88, 63, 74, 66, 63), ROBE[2]!);
    area(q, o(66, 58, 73, 56, 76, 70, 70, 86, 66, 102, 50, 102, 58, 84), () => ROBE[1]);
    area(q, o(84, 55, 92, 60, 95, 76, 106, 98, 91, 100, 88, 84, 86, 70), () => ROBE[3]);
    q.stroke(o(80, 74, 78, 84, 78 + s * 0.6, 93), [1, 2.4, 3], ROBE[1]!); q.stroke(o(75, 75, 69, 86, 65, 96), [1, 2.4, 3], ROBE[0]!);
    q.stroke(o(54, 99.6, 66, 96.4, 78, 92.8, 90, 96.4, 100, 94), [2.4, 2.8, 2.8, 2.8, 2.4], GOLD[1]!); q.stroke(o(58, 99, 67, 96.6, 76, 94), [1, 1.4, 1], GOLD[0]!);
    q.stroke(o(64, 72, 76, 75, 90, 72), [2.6, 3, 2.6], GOLD[0]!); q.stroke(o(79, 74.4, 90, 72), [1.8, 1.8], GOLD[1]!);
  });
  // The other arm, held out low behind him, the hand open: nobody gets past.
  piece(p, (q) => {
    q.blob(o(72, 57, 64, 62, 55, 67, 48, 71, 49, 79 + s, 57, 78, 66, 73, 75, 68), ROBE[2]!); area(q, o(46, 74, 58, 72, 74, 66, 72, 76, 48, 84), () => ROBE[0]);
    q.stroke(o(48.6, 70, 50, 75, 50.6, 79 + s), [2.4, 2.6, 2.4], GOLD[1]!);
  });
  piece(p, (q) => {
    // A fist.
    q.blob(o(49, 70.6, 44, 70, 40.6, 73, 41, 78, 45, 80, 50, 79), SKIN[2]!); area(q, o(48, 76, 38, 76.4, 40, 84, 50, 82), () => SKIN[1]);
    for (const y of [73, 75.4]) q.line(X + 42, Y + Math.round(y), X + 44, Y + Math.round(y), SKIN[0]!);
  });
  // Head: he looks straight into it.
  const Z = 0.66, T = laid(X + 78, Y + 47, 0.04, Z);
  piece(p, (q) => {
    oswinHead(q, T, Z, SKIN, BEARD, [0, 8, 6, 12, 13, 13], '#c0607a');
    // The beard, a white flag.
    q.blob(o(86, 53, 88, 57, 84, 62, 76, 66 + c * 0.6, 65 + s, 68 + c * 1.6, 54 + s * 2, 65 + c * 3, 45 + s * 2, 60 + c * 3, 57 + s, 60 + c * 2, 66, 57, 74, 52, 80, 53), BEARD[2]!);
    area(q, o(86, 59, 78, 63, 66, 64 + c, 52, 60 + c * 2, 46, 70, 66, 76, 86, 68), (_x, _y, k) => (k === BEARD[2] ? BEARD[1] : undefined));
    q.curve(o(80, 57, 71, 61, 60 + s, 62 + c * 2), BEARD[0]!);
    oswinFeatures(q, T, Z, SKIN, BEARD, '#c0607a');
    q.map((_x, y) => (y < Y + 41 ? null : undefined));
  });
  // An eye narrowed under all that brow, which runs down to his nose; and he is shouting.
  p.rect(X + 82, Y + 50, 4, 2, '#f4e8ff'); p.rect(X + 84, Y + 50, 2, 2, '#2f5fb0'); p.stroke(o(80, 47.4, 84, 48.6, 88.6, 50), [2.6, 3, 1.4], BEARD[3]!);
  p.blob(o(86, 57.6, 90, 57, 90.4, 60, 87, 61.4, 84.6, 60), '#1a0f22');
  // Hat: the cone blown over to the left.
  const h = (...q: number[]): number[] => q.map((v, i) => (i % 2 ? 38.4 + (v - 41) * 0.76 + Y : 80 + (v - 82) * 0.78 + X));
  piece(p, (q) => {
    q.blob(h(72, 41, 76, 32, 75, 25, 68, 22, 58 + s, 24 + c, 50 + s * 2, 31 + c * 2, 54 + s, 20 + c, 66, 13, 78, 14, 88, 23, 93, 40, 82, 43), ROBE[2]!);
    area(q, h(72, 42, 76, 30, 72, 22, 50, 30, 54, 16, 70, 16, 80, 24, 80, 42), () => ROBE[1]); area(q, h(80, 13, 90, 22, 96, 42, 88, 42, 86, 28), () => ROBE[3]);
    q.stroke(h(72, 38, 82, 39.6, 94, 37), [3, 3.4, 3], GOLD[1]!); q.stroke(h(72, 38.6, 80, 40), [2, 2], GOLD[0]!); q.rect(X + 82, Y + 35, 2, 3, graded('#c4493e', 'violet'));
  });
  piece(p, (q) => { q.blob(o(58, 43 + c * 0.6, 68, 39, 80, 38.4, 92, 38.4, 100, 40, 92, 42, 80, 42.6, 66, 44.6), ROBE[1]!); area(q, o(86, 35, 104, 37, 104, 44, 90, 42), () => ROBE[3]); });
  edged(p, EDGE);
  if (k.up === true) lamp(p);
  // He leans into it: the higher, the further, up to five pixels.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = p.get(x, y); if (c) out.px(x + Math.max(0, Math.round((100 + Y - y) * 0.08)), y, c); }
}
/** The tip of the wand when it is up. */
const TX = 115, TY = 21;
/** Its cold light lies on every edge near it that looks that way: brim, sleeve, nose, the back of the hand. */
function lamp(p: Sheet): void {
  const src = p.d.slice(), at = (x: number, y: number): string | null => (x < 0 || y < 0 || x >= W || y >= H ? null : src[y * W + x]!);
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (at(x, y) !== INK) continue;
    const dx = TX + X - x, dy = TY + Y - y;
    if (Math.hypot(dx, dy) > 46) continue;
    const sx = Math.sign(dx), sy = Math.sign(dy);
    if (Math.abs(dy) > Math.abs(dx) * 0.4 && at(x, y + sy) == null && at(x, y - sy) && at(x, y - sy) !== INK) p.px(x, y - sy, RAMPS.soul[3]);
    if (Math.abs(dx) > Math.abs(dy) * 0.4 && at(x + sx, y) == null && at(x - sx, y) && at(x - sx, y) !== INK) p.px(x - sx, y, RAMPS.soul[3]);
  }
}

/** The arm with the wand: 0 held out in front, still running; 1 on its way; 2 straight up, clear of the hat. */
function arm(out: Sheet, f: number): void {
  const [sh, el, ha, tip] = ([
    [[87, 60], [102, 69], [112, 65], [131, 55]],
    [[87, 60], [104, 62], [114, 52], [127, 37]],
    [[87, 60], [105, 59], [113, 44], [115, 23]],
  ] as const)[f]!;
  const p = new Sheet(W, H);
  // The same brown wand as in the grass afterwards: thick end in his fist, a gold mount, a slim stone.
  const wx = (u: number): number => ha[0] + (tip[0] - ha[0]) * u, wy = (u: number): number => ha[1] + (tip[1] - ha[1]) * u;
  piece(out, (q) => { q.stroke(o(wx(-0.32), wy(-0.32), wx(0.4), wy(0.4), wx(0.86), wy(0.86)), [3.4, 2.8, 2], '#8a6248'); q.line(...(o(wx(-0.2), wy(-0.2)) as [number, number]), ...(o(wx(0.8), wy(0.8)) as [number, number]), '#c09a78'); q.ell(X + wx(0.84), Y + wy(0.84), 1.6, 1.6, GOLD[1]!); q.stroke(o(wx(0.9), wy(0.9), wx(1.08), wy(1.08)), [2, 1], RAMPS.stone[2]); });
  // A thin bare forearm; the sleeve has slid down to the elbow.
  piece(p, (q) => { q.stroke(o(...el, ...ha), [5, 4], SKIN[2]!); q.stroke(o(el[0] - 1.4, el[1], ha[0] - 1, ha[1]), [1.6, 1.2], SKIN[1]!); });
  piece(p, (q) => { q.ell(ha[0] + X, ha[1] + Y, 3, 3, SKIN[2]!); for (let i = 0; i < 3; i++) q.px(ha[0] + X - 1 + (f === 2 ? 0 : i), ha[1] + Y - 1.5 + i * 1.6, SKIN[1]!); });
  piece(p, (q) => {
    const nx = f === 0 ? 0 : 4.6, ny = f === 0 ? 5.6 : 1;
    q.blob(o(sh[0] - 6, sh[1] - 3, el[0] - nx, el[1] - ny, el[0] + nx, el[1] + ny, sh[0] + 6, sh[1] + 9, sh[0] - 3, sh[1] + 8), ROBE[2]!);
    area(q, o(sh[0] - 8, sh[1] - 4, el[0] - nx - 1, el[1] - ny, el[0] - nx * 0.2, el[1], sh[0], sh[1] + 10, sh[0] - 6, sh[1] + 10), () => ROBE[1]);
    q.stroke(o(el[0] - nx, el[1] - ny, el[0], el[1] + 1, el[0] + nx, el[1] + ny), [2.6, 3, 2.6], GOLD[1]!);
  });
  edged(p, EDGE);
  if (f === 2) lamp(p);
  out.lay(p);
}

/** Ours, seen from behind and nearly black: the dog, one ear hanging (on the left), one standing, and a straw hat. Light only on the side of the breach. */
function near(p: Sheet, f: number): void {
  const d = '#2b1b40', m = '#1c1030', u = f * 4;
  // (Never along an edge that lies nearly level: there the line would fall to pieces.)
  const lit = (draw: (q: Sheet) => void, edge = true): void => { const t = new Sheet(W, H); draw(t); if (edge) t.map((x, y) => (x < W - 4 && t.get(x + 1, y) == null && t.get(x, y + 1) != null && t.get(x - 2, y - 2) != null ? '#000001' : undefined)); t.map((_x, _y, c) => (c === '#000001' ? EDGE : undefined)); t.outline('#0c0616'); p.lay(t); };
  // The ear that stands, behind the skull: it goes up and turns when he listens.
  lit((q) => { q.poly(o(33, 112, 36 + u * 0.2, 101, 42 + u * 0.3, 90 - u * 0.6, 45.4 + u * 0.4, 86.6 - u * 0.7, 48 + u * 0.4, 88.4 - u * 0.7, 48.4 + u * 0.3, 98 - u * 0.4, 46, 114), d); q.poly(o(43, 108, 44.6 + u * 0.3, 98 - u * 0.4, 46 + u * 0.4, 91 - u * 0.7, 47 + u * 0.3, 99 - u * 0.4, 45, 110), m); });
  // Neck and back, collar, head with the tuft on it.
  lit((q) => { q.blob(o(10, 170, 12, 146, 18, 134, 36, 134, 42, 146, 46, 170), d); q.stroke(o(15, 138, 27, 141, 39, 138), [4, 4.4, 4], '#5c2440'); });
  lit((q) => {
    q.blob(o(8, 124, 10, 111, 18, 104, 27, 102.6, 36, 104, 44, 111, 46, 124, 42, 133, 27, 137, 12, 133), d);
    q.stroke(o(24, 107, 22, 100, 17, 96), [6, 4, 0.8], d); q.stroke(o(27, 107, 28, 98, 25, 91), [6, 4, 0.8], d); q.stroke(o(30, 107, 33, 100, 38, 97), [6, 4, 0.8], d);
  });
  // The ear that hangs lifts from the head when he listens.
  lit((q) => { q.blob(o(19, 104, 11, 103 - u * 0.5, 4 - u * 0.4, 110 - u, 0 - u * 0.5, 123 - u, 2 - u * 0.4, 134 - u, 8, 135 - u, 12, 124, 14, 112), '#23143a'); q.stroke(o(17, 105, 10, 105 - u * 0.6, 5 - u * 0.4, 112 - u, 2 - u * 0.4, 124 - u), [0.6, 1.8, 1.8, 0.6], B[2]); }, false);
  // The hat: shoulders, brim, crown and its band.
  lit((q) => { q.blob(o(102, 170, 106, 146, 116, 138, 132, 135, 150, 138, 160, 146, 164, 170), d); });
  lit((q) => { q.blob(o(117, 130, 118, 119, 124, 113, 134, 111, 144, 113, 149, 119, 150, 130), d); });
  p.stroke(o(119, 126, 134, 128, 148, 126), [3.4, 3.4, 3.4], m);
  lit((q) => { q.blob(o(102, 132, 116, 128, 134, 129, 152, 128, 165, 132, 152, 136, 134, 137, 116, 136), d); });
}

const up = (e: Env): number => (e.look.up !== true ? 0 : e.since('up') > 1e5 ? 2 : stage(e.since('up'), 0, 0.14));
/** His knees: one pixel, eight times a second; and he stays. */
const shake = (e: Env): number => (!e.calm && up(e) === 2 && e.since('up') > 0.5 ? Math.floor(e.loop * 8) % 2 : 0);

export const STAND: Shot = {
  id: 'b2_stand', size: [W, H], ground: '#120a20',
  layers: [
    { name: 'sky', paint: sky, push: [-1, 0] },
    { name: 'torn', live: (b) => b.motes(20, 7, 1.3, (k, d) => ({ x: 168 - k * 190, y: 4 + d(1) * 96 + (d(2) - 0.5) * 24 * k, color: d(3) > 0.6 ? '#c77dff' : '#6b3aa0', size: d(3) > 0.85 ? 2 : 1 })) },
    {
      // The only cold light in a violet picture: two flat rings.
      name: 'halo', push: [2, 0],
      live: (b, e) => {
        if (up(e) < 2) return;
        const n = Number(e.look.flare ?? 1), r = [9, 15, 22][n]! + stage((e.loop / 0.5) % 1, 0.5);
        disc(b, TX, TY, r, RAMPS.soul[1], undefined, 5); disc(b, TX, TY, Math.round(r * 0.6), RAMPS.soul[2], undefined, 2);
      },
    },
    { name: 'ground', paint: ground, push: [2, 0] },
    { name: 'arm', paint: arm, frames: 3, frame: up, push: [2, 0], move: (e) => [!e.calm && up(e) === 2 ? Math.floor(e.loop * 8 + 0.5) % 2 : 0, 0] },
    { name: 'man', paint: man, by: ['up'], frames: 4, fps: 8, push: [2, 0], move: (e) => [shake(e), 0] },
    {
      name: 'light', push: [2, 0],
      live: (b, e) => {
        if (up(e) < 2) return;
        const n = Number(e.look.flare ?? 1), r = [5, 8, 13][n]!;
        // A star with four points, and white to the very middle.
        for (let i = -r; i <= r; i++) { const w = Math.max(0, Math.round((1 - Math.abs(i) / r) ** 2.2 * r * 0.42)); b.rect(TX - w, TY + i, w * 2 + 1, 1, '#dcecff'); b.rect(TX + i, TY - w, 1, w * 2 + 1, '#dcecff'); }
        disc(b, TX, TY, 1 + n, '#ffffff');
      },
    },
    { name: 'near', paint: near, frames: 2, frame: (e) => (between(e.t, 0.9, 1) > 0.5 ? 1 : 0), push: [6, 0] },
  ],
  states: { arrives: {}, wand: { up: true, flare: 1 }, flare: { up: true, flare: 2 } },
};
export const SHOTS: readonly Shot[] = [STAND];
