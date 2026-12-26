// C2 and C3: the land from high above, breathing out. Four rings run outward from the closed gateway, and everything
// they pass is well again. C2 is the wood round the Overgrown Sanctuary, C3 the lake over the Sunken Palace.
// The picture is painted twice, sick and well, and the well one is shown through a growing circle.

import { hash, mix, noise, type Ramp, type Sheet } from './kit';
import { between, stage, type Brush, type Env, type Layer, type LiveLayer, type Shape, type Shot } from './shot';

const W = 176, H = 152, X = 8, Y = 4;
/** Middle of the rings on the screen, how far each runs, and when it starts. */
const AT = { x: 80, y: 64 };
const REACH = [0, 17, 36, 62, 126];
export const RINGS = [0.8, 2.0, 3.2, 4.4];
/** How long a ring runs. What is left of the beat is stillness. */
const RUN = 0.72;
/** Seen from above but not straight down: circles are a little flat. */
const FLAT = 0.86;

const lastRing = (t: number): number => stage(t, ...RINGS);
function radius(t: number): number {
  const n = lastRing(t);
  if (n === 0) return 0;
  const k = Math.max(0, Math.min(1, (t - RINGS[n - 1]!) / RUN));
  return REACH[n - 1]! + (REACH[n]! - REACH[n - 1]!) * (1 - (1 - k) ** 2.4);
}
/** The healed ground: an even circle with a small bump for every treetop or wave along its edge. */
const healed = (r: number): Shape | null => (r <= 0 ? null : (y) => {
  const d = (y + 0.5 - AT.y) / (r * FLAT);
  if (d * d >= 1) return null;
  const h = r * Math.sqrt(1 - d * d), b = (y + 99) % 7 < 4 ? 1 : 0;
  return [Math.round(AT.x - h) - b, Math.round(AT.x + h) + b];
});
/** How far behind the front the crowns stand a pixel high. */
const settled = (e: Env): number => { const n = lastRing(e.t); return n ? radius(e.t) - 12 * (1 - between(e.t, RINGS[n - 1]! + RUN * 0.5, RINGS[n - 1]! + RUN + 0.12)) : 0; };
const reach = (e: Env): Shape | null => healed(radius(e.t));
const still = (e: Env): Shape | null => healed(settled(e));
/** The bright front of the ring: three solid pixels while it runs, and gone when it stands. */
const front = (c: readonly [string, string, string]): LiveLayer => ({
  name: 'front',
  live: (b, e) => {
    const n = lastRing(e.t), r = radius(e.t);
    if (n === 0 || r > 125.9) return;
    const wide = 5 * (1 - between(e.t, RINGS[n - 1]! + RUN * 0.4, RINGS[n - 1]! + RUN + 0.2));
    // (Between two rings one thin line of light stays where the last one stopped.)
    if (wide < 1.2) { const o = healed(r + 1), m = healed(r); for (let y = 0; y < 144; y++) { const p = o?.(y), q = m?.(y); if (!p) continue; if (!q) b.rect(p[0], y, p[1] - p[0], 1, c[2]); else { b.rect(p[0], y, Math.max(1, q[0] - p[0]), 1, c[2]); b.rect(q[1], y, Math.max(1, p[1] - q[1]), 1, c[2]); } } return; }
    const edges = [healed(r + 1), healed(r + 1 - wide * 0.45), healed(r + 1 - wide * 0.75), healed(r + 1 - wide)];
    for (let y = 0; y < 144; y++) for (let i = 0; i < 3; i++) {
      const o = edges[i]?.(y), m = edges[i + 1]?.(y);
      if (!o) break;
      if (!m) { b.rect(o[0], y, o[1] - o[0], 1, c[i]!); break; }
      if (m[0] > o[0]) b.rect(o[0], y, m[0] - o[0], 1, c[i]!);
      if (o[1] > m[1]) b.rect(m[1], y, o[1] - m[1], 1, c[i]!);
    }
  },
});
/** Small solid shapes drawn from rows of text, run by run. */
function shape(b: Brush, x: number, y: number, rows: readonly string[], c: string): void {
  rows.forEach((row, j) => { for (const m of row.matchAll(/#+/g)) b.rect(Math.round(x) + m.index, Math.round(y) + j, m[0].length, 1, c); });
}

// ------------------------------------------------------------ the wood
/** The stream runs from the upper left past the clearing and out at the bottom. Sheet pixels. */
const stream = (y: number): number => 32 + y * 0.16 + Math.sin(y * 0.045 + 0.3) * 11;
/** Middle of the village, on the screen. */
const VILLAGE = { x: 124, y: 98 };
/** The road from the clearing to the village and on. */
const ROAD = [AT.x + X + 8, AT.y + Y + 10, 102, 88, 106, 99, 118, 108, 134, 114, 156, 112, 180, 118];
interface Wood { floor: string; clearing: string; edge: string; zones: readonly Ramp[]; water: readonly [string, string, string]; path: string; pathD: string; shadow: string; stone: Ramp }
const SICK: Wood = {
  floor: '#282330', clearing: '#4a443e', edge: '#38323a', shadow: '#1b1723', path: '#5f5344', pathD: '#443b38',
  zones: [['#241f2b', '#332c36', '#433b40', '#55494a'], ['#2a2429', '#40372f', '#544838', '#6d5f48'], ['#322b2c', '#4d4537', '#6a5f4a', '#867a62']],
  water: ['#1b1723', '#3a3448', '#4b4460'], stone: ['#3b3840', '#5e5a5e', '#858078', '#aaa498'],
};
const WELL: Wood = {
  floor: '#234b3b', clearing: '#a5c46e', edge: '#7aa854', shadow: '#1c3d34', path: '#e0cc94', pathD: '#b99f68',
  zones: [['#1f4639', '#2b5b44', '#3b714a', '#558a50'], ['#265440', '#3f7d49', '#62a04c', '#8fbc5c'], ['#33694a', '#5c9b4b', '#8fbe5e', '#d6e6a0']],
  water: ['#1c3d34', '#4a8fbf', '#8fcadb'], stone: ['#6f6c68', '#99958b', '#cfc8b8', '#fff6e0'],
};
interface Tree { x: number; y: number; r: number; zone: number; bare: boolean; i: number }
/** Where the bare trees stand together. Screen pixels and reach. */
const DEAD = [[18, 40, 17], [136, 26, 20], [58, 112, 17], [140, 72, 13], [26, 126, 16]] as const;
const TREES: readonly Tree[] = (() => {
  const out: Tree[] = [];
  for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) {
    const n = j * 20 + i, r = 5.4 + hash(n, 3, 9) * 2.6;
    const x = i * 9.6 - 4 + (hash(n, 1, 9) - 0.5) * 5 + (j % 2) * 4.8, y = j * 8 - 1 + (hash(n, 2, 9) - 0.5) * 4;
    const sx = x - X, sy = y - Y, away = Math.hypot(sx - AT.x, (sy - AT.y) / FLAT), bank = Math.abs(x - stream(y));
    if (away < 23 || Math.hypot((sx - VILLAGE.x) / 28, (sy - VILLAGE.y - 1) / 17) < 1) continue;
    // In two places the crowns reach over the water from both sides, and it shows between them.
    if (bank < ([7, 14].includes(j) ? r - 0.5 : r + 3.4)) continue;
    let road = false;
    for (let k = 0; k + 3 < ROAD.length; k += 2) for (let u = 0; u <= 1; u += 0.2) if (Math.hypot(x - ROAD[k]! - (ROAD[k + 2]! - ROAD[k]!) * u, y - ROAD[k + 1]! - (ROAD[k + 3]! - ROAD[k + 1]!) * u) < r + 1.6) road = true;
    if (road) continue;
    // Three values in large masses: light round the clearing, dark along the water and in the corners.
    const corner = Math.hypot(sx - 80, sy - 72), v = 1.95 - away / 46 - Math.max(0, 24 - bank) / 26 - Math.max(0, corner - 74) / 40 + noise(x, y, 34, 14) * 1.5;
    out.push({ x, y, r, zone: Math.max(0, Math.min(2, Math.round(v))), bare: DEAD.some(([a, b, q]) => Math.hypot(sx - a, (sy - b) * 1.2) < q), i: n });
  }
  return out.sort((a, b) => a.y - b.y);
})();

function crown(p: Sheet, t: Tree, r: Ramp, shadow: string, k: number): void {
  const q = t.r * k, lobes = (g: number, dx: number, dy: number, c: string): void => {
    p.ell(t.x + dx, t.y + dy, q * 0.78 * g, q * 0.7 * g, c);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + hash(t.i, 5, 13) * 6; p.ell(t.x + dx + Math.cos(a) * q * 0.62 * g, t.y + dy + Math.sin(a) * q * 0.54 * g, q * 0.42 * g, q * 0.38 * g, c); }
  };
  lobes(1.05, 2, 3, shadow); lobes(1, 0, 0, r[0]!); lobes(0.8, -0.7, -1, r[1]!); lobes(0.5, -1.4, -2, r[2]!);
  p.rect(Math.round(t.x - q * 0.45), Math.round(t.y - q * 0.55), 3, 1, r[3]!); p.rect(Math.round(t.x - q * 0.45), Math.round(t.y - q * 0.55) + 1, 2, 1, r[3]!);
}
function bareTree(p: Sheet, t: Tree): void {
  const x = Math.round(t.x), y = Math.round(t.y), s = t.i % 2 ? 1 : -1, c = '#8d7f74', d = '#5d5158';
  p.ell(x + 2, y + 3, 4, 1.6, '#1b1723');
  p.line(x, y + 3, x, y - 3, c); p.line(x + 1, y + 3, x + 1, y - 1, d);
  p.line(x, y - 1, x - 3 * s, y - 4, c); p.line(x, y - 3, x + 3 * s, y - 6, c); p.line(x - 3 * s, y - 4, x - 3 * s, y - 6, c); p.line(x + 3 * s, y - 6, x + 5 * s, y - 6, d); p.line(x, y - 3, x, y - 7, d);
}
function wood(p: Sheet, w: Wood, sick: boolean): void {
  p.rect(0, 0, W, H, w.floor);
  for (let y = 0; y < H; y++) { const c = Math.round(stream(y)); p.rect(c - 5, y, 10, 1, w.water[0]); p.rect(c - 3, y, 7, 1, w.water[1]); p.rect(c + 3, y, 1, 1, w.water[2]); }
  // The clearing, the green of the village and the road between.
  const cx = AT.x + X, cy = AT.y + Y, vx = VILLAGE.x + X, vy = VILLAGE.y + Y;
  p.ell(cx + 1, cy + 1, 21, 18, w.edge); p.ell(cx, cy, 19, 16, w.clearing);
  p.blob([vx - 26, vy, vx - 16, vy - 12, vx + 4, vy - 15, vx + 22, vy - 9, vx + 27, vy + 4, vx + 14, vy + 15, vx - 10, vy + 14], w.edge);
  p.blob([vx - 23, vy, vx - 14, vy - 10, vx + 4, vy - 13, vx + 20, vy - 8, vx + 24, vy + 3, vx + 13, vy + 13, vx - 9, vy + 12], w.clearing);
  p.stroke(ROAD.map((v, i) => v + (i % 2)), [5, 5, 5], w.pathD); p.stroke(ROAD, [3.6, 3.6, 3.6], w.path);
  for (const t of TREES) if (sick && t.bare) bareTree(p, t); else {
    // Away from the shrine and the village the lights in the crowns are quieter, so that nothing there calls.
    const z = w.zones[t.zone]!, far = !sick && Math.hypot(t.x - cx - 16, t.y - cy - 12) > 60;
    crown(p, t, far ? [z[0]!, z[1]!, mix(z[1]!, z[2]!, 0.6), mix(z[1]!, z[2]!, 0.95)] : z, w.shadow, sick ? 0.92 : 1);
  }
  // Houses under gabled roofs: a lit slope, a ridge, a dark slope, a strip of wall.
  const [ra, rb, rl] = sick ? ['#6b5550', '#4a3b40', '#83706a'] : ['#e08a50', '#a84f3a', '#ffcf90'], ink = '#241d28', wl = sick ? '#6a605c' : '#f0dfb8';
  const house = (x: number, y: number, a: number, h: number): void => {
    p.rect(x + 2, y + h, a, 5, w.shadow); p.rect(x + a, y + 3, 3, h, w.shadow);
    p.rect(x - 1, y - 1, a + 2, h + 5, ink); p.rect(x, y + h, a, 3, wl); p.rect(x + Math.floor(a / 2) - 1, y + h, 2, 3, ink); if (!sick) p.rect(x + 2, y + h + 1, 1, 1, '#ffd68a');
    p.poly([x + 1, y, x + a - 1, y, x + a, y + h * 0.45, x, y + h * 0.45], ra); p.rect(x, y + Math.round(h * 0.45), a, h - Math.round(h * 0.45), rb); p.rect(x, y + Math.round(h * 0.45) - 1, a, 1, rl);
  };
  const barn = (x: number, y: number, a: number, h: number): void => {
    // This one shows its gable end.
    p.rect(x + a, y + 4, 3, h, w.shadow); p.rect(x - 1, y - 1, a + 2, h + 5, ink); p.rect(x, y, Math.floor(a / 2), h, ra); p.rect(x + Math.floor(a / 2), y, Math.ceil(a / 2), h, rb); p.rect(x + Math.floor(a / 2) - 1, y, 1, h, rl);
    p.poly([x, y + h + 4, x, y + h, x + a / 2, y + h - 4, x + a, y + h, x + a, y + h + 4], wl); p.rect(x + a / 2 - 1, y + h + 1, 2, 3, ink);
  };
  house(vx - 17, vy - 8, 15, 9); barn(vx + 3, vy - 12, 8, 10); house(vx + 8, vy + 1, 11, 7);
  p.rect(vx - 6, vy - 13, 4, 7, ink); p.rect(vx - 5, vy - 12, 2, 5, sick ? '#5a5048' : '#cfc8b8');
  // A garden, in rows.
  for (let i = 0; i < 3; i++) p.rect(vx - 13, vy + 5 + i * 2, 9, 1, sick ? '#3b3535' : '#5f9a4a');
  if (sick) {
    // Three banks of violet mist lie in the hollows, flat and with a clean edge.
    const mist = (pts: number[]): void => { const s = new Uint8Array(W * H); const t = p.d.slice(); p.blob(pts, '#fe00fe'); for (let i = 0; i < s.length; i++) if (p.d[i] === '#fe00fe') { s[i] = 1; } for (let i = 0; i < s.length; i++) if (s[i]) p.d[i] = mix(t[i]!, i >= W && !s[i - W] ? '#a37cc4' : '#6d4a94', i >= W && !s[i - W] ? 0.62 : 0.5); };
    mist([-10, 82, 12, 76, 30, 80, 48, 76, 62, 84, 48, 92, 26, 90, 8, 96, -10, 94]); mist([92, 40, 112, 32, 132, 38, 154, 30, 186, 38, 186, 54, 160, 50, 140, 57, 112, 50]); mist([80, 132, 100, 124, 126, 131, 150, 125, 186, 132, 186, 148, 150, 142, 120, 148, 96, 142]);
  }
  temple(p, cx, cy, w, sick);
}
/** The Sanctuary: a round floor on two steps, eight columns, two of them down, and the gateway in the middle. */
function temple(p: Sheet, cx: number, cy: number, w: Wood, sick: boolean): void {
  const [s0, s1, s2, s3] = w.stone as [string, string, string, string];
  p.ell(cx + 3, cy + 4, 15, 13, sick ? '#28242a' : '#6f9a4e');
  p.ell(cx, cy, 15, 13, '#2a2830'); p.ell(cx, cy, 14, 12, s1); p.ell(cx - 0.6, cy - 0.8, 13, 11, s3); p.ell(cx, cy, 12, 10, s2);
  // The floor is laid in a star; the well of the gateway is dark, and then the light.
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.39; p.line(cx, cy, Math.round(cx + Math.cos(a) * 11), Math.round(cy + Math.sin(a) * 9), s1); }
  p.ell(cx, cy, 6.6, 5.6, s0); p.ell(cx, cy, 5.4, 4.6, '#2a2830'); p.ell(cx, cy, 4, 3.4, sick ? '#8b4fc9' : '#65e0e8'); p.ell(cx - 0.4, cy - 0.4, 2, 1.7, sick ? '#f4e8ff' : '#ffffff');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283, x = Math.round(cx + Math.cos(a) * 11.6), y = Math.round(cy + Math.sin(a) * 9.6);
    // Six columns stand, each with its shadow; one lies on the grass, one is gone.
    if (i === 6) continue;
    if (i === 1) { p.rect(x + 1, y + 3, 9, 4, '#2a2830'); p.rect(x + 2, y + 4, 7, 1, s3); p.rect(x + 2, y + 5, 7, 1, s1); continue; }
    p.rect(x - 1, y - 5, 4, 7, '#2a2830'); p.rect(x, y - 4, 2, 5, s2); p.rect(x, y - 4, 1, 5, s3);
  }
}

const WINGS = [['##...##', '.#####.', '..###..', '...#...'], ['.......', '#######', '.#####.', '...#...'], ['...#...', '.#####.', '#######', '#.....#']] as const;
const birds: LiveLayer = {
  name: 'birds',
  live: (b, e) => {
    const t = e.t - RINGS[2]! - 0.25;
    if (t < 0) return;
    const at = (i: number): [number, number, number] | null => {
      const s = t - [0, 0.12, 0.3, 0.42, 0.55, 0.75, 0.9][i]!;
      if (s < 0) return null;
      // Out of one treetop, each its own way, fast at first, all of them up and to the right.
      const a = -[36, 76, 56, 14, 88, 26, 66][i]! * 0.01745, d = 4 + s * 22 + 9 * (1 - Math.exp(-s * 3));
      return [110 + Math.cos(a) * d, 60 + Math.sin(a) * d, s];
    };
    for (const under of [true, false]) for (let i = 0; i < 7; i++) {
      const q = at(i);
      if (!q) continue;
      const w = WINGS[[0, 1, 2, 1][Math.floor(e.loop * (e.calm ? 3 : 7) + i * 1.7) % 4]!]!;
      if (under) shape(b, q[0] - 3 + 4 + q[2] * 2, q[1] + 4 + q[2] * 4, w, '#1c3d34'); else shape(b, q[0] - 3, q[1] - 2, w, '#fffaf0');
    }
  },
};
const hearth: LiveLayer = {
  name: 'chimney',
  live: (b, e) => {
    const t = e.t - RINGS[2]! - 0.75;
    if (t < 0) return;
    // One curl, thin at the chimney, wider and broken where the wind has it.
    const f = Math.floor(e.loop * (e.calm ? 1.5 : 3)), tall = Math.min(30, Math.round(t * 14));
    for (let i = 0; i < tall; i++) {
      const k = i / 30, w = Math.round(2 + k * 3.4), x = Math.round(VILLAGE.x - 5 + k * k * 15 + Math.sin(i * 0.42 - f * 0.9) * (0.6 + k * 1.8)), gap = k > 0.5 && (i + f) % 5 === 0;
      if (!gap) b.rect(x + (k > 0.6 ? (i + f) % 2 : 0), VILLAGE.y - 14 - i, w - (k > 0.85 ? 2 : 0), 1, k < 0.4 ? '#fbf3dc' : k < 0.72 ? '#dfe6c8' : '#b9d0a4');
    }
  },
};
/** Light on the water, sliding down it in short dashes. */
const flow: LiveLayer = {
  name: 'flow', mask: still,
  live: (b, e) => { for (let i = 0; i < 9; i++) { const y = ((i * 17 + e.loop * 9) % 153) - 4, n = 4 + (i % 3); for (let j = 0; j < n; j++) b.rect(Math.round(stream(y + j + Y)) - X - 1 + (i % 2) * 2, Math.round(y) + j, 1, 1, '#d8f2f2'); } },
};

export const FOREST: Shot = {
  id: 'c2_forest', size: [W, H], ground: '#231d28',
  layers: [
    { name: 'sick', paint: (p) => wood(p, SICK, true), by: [] },
    // The crowns lift by a pixel as the front goes under them, and settle.
    { name: 'well_up', paint: (p) => { wood(p, WELL, false); }, by: [], mask: reach, move: () => [0, -1] },
    { name: 'well', paint: (p) => wood(p, WELL, false), by: [], mask: still },
    flow,
    front(['#fff8dc', '#f3efb0', '#cfe08c']),
    hearth, birds,
  ],
  states: { forest: {} },
};

// ------------------------------------------------------------ the lake
/** How deep it is: 0 at the shore, 1 over the palace. Negative is land. Sheet pixels. */
function depth(x: number, y: number): number {
  const a = x + y * 1.25 - 62 + noise(x, y, 21, 51) * 22, b = (W - x) * 0.9 + (H - y) * 1.5 - 58 + noise(x, y, 23, 53) * 22;
  return Math.min(1, Math.min(a, b) / 66);
}
const BED = ['#255684', '#2e6594', '#3f7fa8', '#64a6c2', '#96d0d8'] as const;
function lake(p: Sheet, sick: boolean): void {
  const grass: Ramp = sick ? ['#33352f', '#4a4a3a', '#5f5f44'] : ['#4a8a4a', '#7fb255', '#a9cb6c'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = depth(x, y);
    if (d < 0) { p.px(x, y, grass[d < -0.3 ? 0 : noise(x, y, 16, 55) > 0.55 ? 2 : 1]!); continue; }
    if (d < 0.05) { p.px(x, y, sick ? '#6a5f4a' : '#f0deae'); continue; }
    if (d < 0.075) { p.px(x, y, sick ? '#4a4a3a' : '#fbfff4'); continue; }
    if (sick) { p.px(x, y, d < 0.2 ? '#3f4d44' : noise(x * 0.7, y * 1.5, 34, 57) > 0.52 ? '#303f40' : '#283437'); continue; }
    // Four clean steps down into the blue.
    p.px(x, y, d < 0.17 ? BED[4] : d < 0.3 ? BED[3] : d < 0.45 ? BED[2] : d < 0.62 ? BED[1] : BED[0]);
  }
  const cx = AT.x + X, cy = AT.y + Y;
  if (sick) {
    // Something violet is the matter in the deep place.
    p.blob([cx - 32, cy + 3, cx - 19, cy - 15, cx + 4, cy - 20, cx + 27, cy - 12, cx + 33, cy + 6, cx + 17, cy + 19, cx - 10, cy + 20], '#3b3354'); p.blob([cx - 19, cy + 1, cx - 9, cy - 11, cx + 9, cy - 11, cx + 19, cy + 1, cx + 8, cy + 12, cx - 9, cy + 11], '#54397a'); p.ell(cx, cy, 6, 4.6, '#7b4fae');
    // Through the murk, one tone up: the edges of three roofs and a wall.
    const dim = '#465a5c';
    for (const [x, y, r, a0, a1] of [[-30, -21, 9, 2.6, 6.2], [30, -21, 9, 3.2, 6.9], [30, 23, 8.4, -0.4, 2.4]] as const) { const q: number[] = []; for (let i = 0; i <= 5; i++) { const a = a0 + ((a1 - a0) * i) / 5; q.push(cx + x + Math.cos(a) * r, cy + y + Math.sin(a) * r * 0.92); } for (let i = 0; i < 5; i++) p.line(Math.round(q[i * 2]!), Math.round(q[i * 2 + 1]!), Math.round(q[i * 2 + 2]!), Math.round(q[i * 2 + 3]!), dim); p.line(cx + x, cy + y - 3, Math.round(q[4]!), Math.round(q[5]!), dim); }
    for (let x = -17; x < 14; x += 5) p.rect(cx + x, cy - 24, 3, 2, dim);
  } else {
    // Weed, in four clumps where the banks go down.
    for (const [bx, by] of [[34, 62], [78, 22], [104, 132], [150, 92]] as const) for (let i = 0; i < 8; i++) { const x = bx + (hash(i, by, 61) - 0.5) * 17, y = by + (hash(i, by, 62) - 0.5) * 8; p.stroke([x, y, x + 2, y - 4, x + 1, y - 8 - hash(i, by, 63) * 3], [2.6, 2, 0.8], i % 2 ? '#2f7a78' : '#4a9a86'); }
  }
  // Bushes on both shores, and reeds in a few stands.
  for (const [x, y, r] of [[4, 6, 9], [20, 4, 7], [3, 24, 7], [172, 146, 10], [156, 150, 7], [174, 128, 7]] as const) crown(p, { x, y, r, zone: 1, bare: false, i: x }, (sick ? SICK : WELL).zones[1]!, sick ? '#28282a' : '#3f7a44', 1);
  for (const [bx, by] of [[44, 12], [12, 42], [120, 148], [162, 116]] as const) for (let i = 0; i < 6; i++) { const x = bx + (i - 2.5) * 2.4, y = by + (hash(i, bx, 69) - 0.5) * 5; p.stroke([x, y + 1, x + 1, y - 5, x + 2, y - 9 - hash(i, bx, 70) * 4], [1.8, 1.4, 0.8], sick ? (i % 2 ? '#5f5344' : '#867a62') : i % 2 ? '#37694a' : '#cfe08c'); }
}

/** The Sunken Palace, whole enough to know what it was. Everything a tone or two from the water over it. */
function palace(p: Sheet): void {
  const cx = AT.x + X, cy = AT.y + Y, sh = '#143459', d = '#2f6390', m = '#5496b6', l = '#8ac4d2', hi = '#cdf0e8';
  // Long shadows first: they say how high it stands.
  const shadow = (x: number, y: number, r: number, len: number): void => p.poly([x - r * 0.7, y + r * 0.7, x + r * 0.7, y - r * 0.7, x + r * 0.7 + len, y - r * 0.4 + len * 0.62, x + len, y + r * 0.7 + len * 0.62], sh);
  for (const [x, y] of [[-30, -21], [30, -21], [30, 23]] as const) shadow(cx + x, cy + y, 8, 17);
  p.poly([cx - 32, cy + 23, cx + 32, cy + 23, cx + 41, cy + 32, cx - 23, cy + 32], sh);
  // The court, paved.
  p.rect(cx - 30, cy - 21, 60, 44, d); for (let i = -2; i <= 2; i++) { p.rect(cx + i * 11, cy - 20, 1, 42, '#2a5b88'); p.rect(cx - 29, cy + i * 9, 58, 1, '#2a5b88'); }
  shadow(cx, cy, 13, 20);
  // Walls with their teeth; the south one has the gate, and one side is breached.
  const wallH = (x0: number, x1: number, y: number): void => { p.rect(x0, y - 3, x1 - x0, 7, sh); p.rect(x0, y - 3, x1 - x0, 4, m); p.rect(x0, y + 1, x1 - x0, 2, d); for (let x = x0; x < x1; x += 4) { p.rect(x, y - 5, 2, 3, l); p.rect(x, y - 1, 2, 1, l); } };
  const wallV = (x: number, y0: number, y1: number): void => { p.rect(x - 2, y0, 6, y1 - y0, sh); p.rect(x - 2, y0, 4, y1 - y0, m); for (let y = y0; y < y1; y += 4) { p.rect(x - 3, y, 2, 2, l); p.rect(x + 1, y, 1, 2, l); } };
  wallH(cx - 24, cx + 24, cy - 21); wallV(cx - 30, cy - 14, cy + 17); wallV(cx + 30, cy - 14, cy - 2); wallV(cx + 30, cy + 11, cy + 17); wallH(cx - 24, cx - 7, cy + 23); wallH(cx + 8, cx + 24, cy + 23);
  const block = (x: number, y: number, w = 4): void => { p.rect(cx + x + 1, cy + y + 1, w, 4, sh); p.rect(cx + x, cy + y, w, 3, m); p.rect(cx + x, cy + y, w, 1, l); };
  block(34, 1, 5); block(28, 5); block(36, 7); block(25, 1, 3);
  // Gate towers, steps, the road leading away.
  for (const s of [-9, 7]) { p.rect(cx + s, cy + 17, 5, 11, sh); p.rect(cx + s, cy + 16, 4, 10, l); p.rect(cx + s, cy + 16, 1, 10, hi); }
  for (let i = 0; i < 4; i++) { p.rect(cx - 5 - i, cy + 27 + i * 3, 11 + i * 2, 2, m); p.rect(cx - 5 - i, cy + 27 + i * 3, 11 + i * 2, 1, l); }
  // Eight-sided roofs, every side its own tone, a ball on top.
  const roof = (x: number, y: number, r: number): void => {
    const c = [d, '#275a86', '#2f6c98', m, l, hi, l, m];
    const pt = (i: number): [number, number] => { const a = (i / 8) * 6.283 + 0.39; return [x + Math.cos(a) * r, y + 1 + Math.sin(a) * r * 0.92]; };
    p.poly(Array.from({ length: 8 }, (_, i) => pt(i)).flatMap(([a, b]) => [x + (a - x) * 1.16, y + 1 + (b - y - 1) * 1.16]), sh);
    for (let i = 0; i < 8; i++) p.poly([x, y - r * 0.35, ...pt(i), ...pt(i + 1)], c[i]!);
    p.rect(Math.round(x) - 1, Math.round(y - r * 0.35) - 2, 2, 3, '#d9f4ee');
  };
  roof(cx - 30, cy - 21, 9); roof(cx + 30, cy - 21, 9); roof(cx + 30, cy + 23, 8.4); roof(cx, cy, 15);
  // The south-west tower has lost its roof.
  p.ell(cx - 30, cy + 23, 9, 8, sh); p.ell(cx - 30, cy + 22.4, 8, 7, m); p.ell(cx - 30.5, cy + 21.8, 7, 6, l); p.ell(cx - 29.6, cy + 23, 5.4, 4.6, '#16375c'); block(-42, 27); block(-36, 33, 5); block(-46, 20, 3); block(-26, 34, 3);
  // The gateway shines at the foot of the great roof, through its broken side.
  p.poly([cx - 5, cy + 4, cx + 5, cy + 4, cx + 7, cy + 13, cx - 7, cy + 13], sh); p.ell(cx, cy + 9, 4.6, 4, '#65e0e8'); p.ell(cx - 0.4, cy + 8.6, 2.4, 2, '#ffffff');
}

/** Rafts of scum. Each drifts by itself until the ring takes it. */
const raft = (n: number, x: number, y: number, w: number, h: number, vx: number): Layer => ({
  name: `raft${n}`, size: [w + 6, h + 6], at: [x, y], by: [], move: (e) => [Math.round(e.t * vx), Math.round(Math.sin(e.loop * 0.6 + n))],
  paint: (p) => {
    // Many small round pads grown together, with holes, ragged at the ends; two dull greens and their shade.
    const many = Math.round((w * h) / 26);
    for (const pass of [0, 1, 2]) for (let i = 0; i < many; i++) {
      const a = hash(i, n, 67) * 6.283, q = Math.sqrt(hash(i, n, 68)) * (0.72 + 0.28 * Math.sin(a * 2 + n)), r = 2 + hash(i, n, 69) * 2.2, x = w / 2 + 3 + Math.cos(a) * w * 0.48 * q, y = h / 2 + 3 + Math.sin(a) * h * 0.46 * q;
      if (pass === 0) p.ell(x + 0.6, y + 1.4, r + 0.4, r * 0.8, '#222e2e');
      else if (pass === 1) p.ell(x, y, r, r * 0.76, i % 3 === 0 ? '#3f5440' : '#5b7a3f');
      else if (i % 3 === 1) p.rect(x - r * 0.4, y - r * 0.36, r > 3 ? 3 : 2, 1, '#718f4a');
    }
  },
});
/** The boat from above: somebody left it out here when the water went bad. */
const BOAT = { x: 34, y: 96 };
const HULL = [2, 10, 9, 4, 20, 2.6, 30, 6, 35, 11, 30, 16, 20, 18.6, 9, 17];
function boatTop(p: Sheet): void {
  p.blob(HULL, '#2a2028');
  p.blob([4, 10, 10, 5.4, 20, 4, 29, 7.4, 33, 11, 29, 14.8, 20, 17, 10, 15.6], '#bd9a68');
  p.blob([6.4, 10.4, 11, 7, 20, 5.8, 28, 8.6, 30.6, 11, 28, 13.6, 20, 15.2, 11, 14], '#5b4030');
  p.blob([8, 11.4, 12, 9, 20, 8, 28, 10, 29, 11.4, 27, 13.2, 20, 14.6, 12, 13.6], '#74543a');
  // Two thwarts to sit on, and the oar.
  for (const x of [13, 22]) { p.rect(x, 5, 4, 12, '#2a2028'); p.rect(x, 5.6, 3, 10.6, '#d9b680'); p.rect(x + 2, 6, 1, 10, '#a8824e'); }
  // The oar hangs in its rowlock, over the side, the blade in the water.
  p.stroke([15, 8, 36, 27], [2.8, 2.8], '#2a2028'); p.stroke([31, 22, 39, 30], [5, 5], '#2a2028'); p.stroke([15, 7.6, 34, 25], [1.2, 1.2], '#e8cf9c'); p.stroke([32, 23, 38, 28.6], [2.8, 3], '#e8cf9c'); p.stroke([33, 25, 37.6, 29.4], [1, 1], '#b8955e');
  p.rect(22, 15, 4, 3, '#2a2028'); p.rect(23, 15, 2, 2, '#9aa6ab');
}
const FISH = [['....####.....#', '..########..##', '#############.', '..########..##', '....####.....#'], ['....####......', '..########.###', '#############.', '..#########.##', '....#####...##']] as const;
const fish: LiveLayer = {
  name: 'fish',
  live: (b, e) => {
    const t = e.t - RINGS[2]! - 0.5;
    if (t < 0) return;
    for (let i = 0; i < 3; i++) {
      // One behind the other through the open water below the gate, all the same way.
      const x = 146 + [0, 20, 27][i]! - t * 15, y = 105 + [0, -8, 6][i]! - Math.sin((150 - x) * 0.04) * 3, s = healed(radius(e.t))?.(Math.round(y));
      if (!s || x < s[0] + 3 || x > s[1] - 16 || depth(x + X + 6, y + Y + 4) < 0.2) continue;
      shape(b, x, y, FISH[Math.floor(e.loop * (e.calm ? 2 : 4) + i * 0.6) % 2]!, '#0f2a4a'); b.rect(Math.round(x) + 3, Math.round(y) + 1, 6, 1, '#64a6c2');
    }
  },
};
export const LAKEBED: Shot = {
  id: 'c3_lakebed', size: [W, H], ground: '#1d2830',
  layers: [
    { name: 'murk', paint: (p) => lake(p, true), by: [] },
    raft(1, 26, 4, 68, 24, 0.6), raft(2, 112, 40, 44, 34, -0.6), raft(3, 62, 104, 70, 24, 0.5),
    { name: 'clear_up', paint: (p) => { lake(p, false); palace(p); }, by: [], mask: reach },
    { name: 'clear', paint: (p) => lake(p, false), by: [], mask: still },
    { name: 'palace', paint: palace, by: [], mask: still, wave: (e) => ({ amp: 1, length: 34, speed: e.calm ? 0.5 : 1.1 }) },
    // The boat's shadow lies far down on the bottom: suddenly it hangs in the air.
    { name: 'shade', size: [44, 24], at: [BOAT.x - 8, BOAT.y + 5], by: [], mask: still, paint: (p) => { p.blob(HULL, '#1b426c'); p.blob([8, 10.6, 13, 7, 20, 6, 28, 8.4, 31, 11, 28, 14, 20, 15.6, 12, 14], '#163a62'); } },
    fish,
    front(['#fffdf0', '#d6f2ec', '#8fcadb']),
    { name: 'mirror', size: [44, 22], at: [BOAT.x - 19, BOAT.y - 2], by: [], show: (e) => between(e.t, RINGS[3]! + 0.3, RINGS[3]! + 0.8), paint: (p) => p.blob(HULL.map((v, i) => (i % 2 ? 8 + (v - 11) * 0.7 : v)), '#4a82ad'), wave: () => ({ amp: 1, length: 9, speed: 1.4 }) },
    { name: 'boat', size: [44, 34], at: [BOAT.x - 19, BOAT.y - 9], by: [], paint: boatTop, move: (e) => { const n = lastRing(e.t), hit = n >= 3 ? between(e.t, RINGS[n - 1]!, RINGS[n - 1]! + 0.15) * (1 - between(e.t, RINGS[n - 1]! + 0.2, RINGS[n - 1]! + 0.9)) : 0; return [0, Math.round(Math.sin(e.loop * 1.4) * 0.6 - hit * 2)]; } },
    // Sun on the water, in one patch.
    { name: 'glints', mask: still, live: (b, e) => { for (const [i, [x, y]] of ([[122, 24], [134, 33], [128, 44], [143, 50]] as const).entries()) { const v = Math.sin(e.loop * 1.3 + i * 1.9); if (v > -0.3) shape(b, x + Math.round(v), y, v > 0.4 ? ['.#####....', '....#####.'] : ['####...', '...####'], i % 2 ? '#8fcadb' : '#d6f2ec'); } } },
  ],
  states: { lake: {} },
};
export const SHOTS: readonly Shot[] = [FOREST, LAKEBED];
