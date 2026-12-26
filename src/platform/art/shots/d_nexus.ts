// D4, the light at the middle of the broken world, and the eight pieces of land that hang on it by threads.
// Settings: `state` 'failing' or 'held'; `lit` 0 to 8, the sockets of the wand that have flared, each one a thread.

import type { Look } from '../../../game/cinema/types';
import { along, dots, hash, mix, noise, type Ramp, type Sheet } from './kit';
import { isle, type Land } from './c_props';
import { HEART, veilSky } from './c_veil';
import { clean, dome, model, pen, piece } from './d_tools';
import { between, stage, type Brush, type Env, type LiveLayer, type Layer, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const SUN = { x: 80, y: 50 };
const litOf = (k: Look): number => (k.state === 'held' ? 8 : Number(k.lit ?? 0));
/** When the thread of island `i` was lit (seconds ago), or -1. */
const age = (e: Env, i: number): number => (e.look.state === 'held' ? 99 : i < litOf(e.look) ? (i === litOf(e.look) - 1 ? Math.min(99, e.since('lit')) : 99) : -1);

interface Isle { x: number; y: number; w: number; d: number; tilt: number; slack?: true; seed: number; drop: number }
/** In the order in which they are caught. */
const ISLES: readonly Isle[] = [
  { x: 28, y: 22, w: 38, d: 17, tilt: 0.24, seed: 3, drop: 3 },
  { x: 71, y: 12, w: 22, d: 10, tilt: -0.2, seed: 8, drop: 2 },
  { x: 120, y: 19, w: 32, d: 14, tilt: -0.3, slack: true, seed: 5, drop: 5 },
  { x: 148, y: 46, w: 32, d: 18, tilt: 0.2, seed: 12, drop: 3 },
  { x: 14, y: 58, w: 32, d: 18, tilt: -0.24, seed: 6, drop: 3 },
  { x: 143, y: 84, w: 42, d: 20, tilt: 0.34, slack: true, seed: 9, drop: 6 },
  { x: 17, y: 92, w: 28, d: 13, tilt: 0.2, seed: 14, drop: 3 },
  { x: 108, y: 78, w: 18, d: 9, tilt: -0.24, seed: 17, drop: 2 },
];
/** Far land is two steps dimmer, so that the sun stays the lightest thing. */
const FARLAND: Land = { ground: ['#251a38', '#392a4e', '#523f6e', '#6f5890'], rock: ['#130e1f', '#1c142c', '#281d3c', '#372a4e'], under: '#355f6e', rim: '#8772a4' };
const LAND: Land = { ground: ['#33244a', '#54396a', '#7d62a2', '#b39ad0'], rock: ['#150f22', '#241a36', '#34264a', '#4c3a66'], under: '#4f8f9a', rim: '#b39ad0' };
const rise = (e: Env, i: number): number => { const a = age(e, i); return a < 0 ? 0 : between(a, 0.1, 0.9); };
const spot = (e: Env, i: number): [number, number] => { const o = ISLES[i]!; return [o.x, o.y + Math.round(o.drop * (1 - rise(e, i))) + (age(e, i) < 0 && !e.calm ? (Math.floor(e.loop * 1.4 + i * 1.7) % 3 === 0 ? 1 : 0) : 0)]; };

function island(p: Sheet, f: number, o: Isle): void {
  // f: how far it has come level, 0 to 2. It turns its near side to the light as it does.
  const lit = f === 2;
  isle(p, p.w / 2, 12, o.w, o.d, lit ? { ...LAND, ground: ['#4a3458', '#6a4e7c', '#a07aa0', '#e4bca4'], rim: '#ffe9c0' } : o.slack || o.w < 30 || o.y < 30 ? FARLAND : LAND, o.seed, o.tilt * (1 - f / 2));
  // A roof or two on the bigger ones: a lit window is one pixel, and enough.
  if (o.w > 28) for (const [dx, h] of [[-5, 4], [4, 3]] as const) {
    const y = Math.round(12 + dx * o.tilt * (1 - f / 2)) - 1, x = Math.round(p.w / 2 + dx);
    p.rect(x - 2, y - h, 5, h + 1, '#2c2140'); p.poly([x - 3, y - h + 1, x + 0.5, y - h - 3, x + 4, y - h + 1], lit ? '#5c4470' : '#3c2d52'); if (lit || !o.slack) p.px(x, y - h + 1, '#ffc46a');
  }
}

/** A thread from the light to the land: loose and dark, or drawn tight and shining. */
function thread(b: Brush, e: Env, i: number): void {
  const o = ISLES[i]!, a = age(e, i), [x1, y1] = spot(e, i);
  const k = a < 0 ? 0 : between(a, 0, 0.45);
  const sag = (o.slack ? (i === 5 ? 15 : 30) : 7) * (1 - k);
  const flare = a >= 0 && a < 0.7 ? 1 - a / 0.7 : 0;
  const n = Math.max(Math.abs(x1 - SUN.x), Math.abs(y1 - SUN.y));
  let last = SUN.y;
  for (let j = 0; j <= n; j++) {
    const u = j / n, x = Math.round(SUN.x + (x1 - SUN.x) * u);
    let y = SUN.y + (y1 - SUN.y) * u + Math.sin(u * Math.PI) * sag;
    if (a >= 0 && a < 1.1 && !e.calm) y += Math.sin(u * Math.PI * 3 + a * 40) * Math.exp(-a * 5) * 2.4;
    y = Math.round(y);
    if (Math.abs(x - SUN.x) + Math.abs(y - SUN.y) < 9) { last = y; continue; }
    // Slack ones are worn through in one place.
    if (a < 0 && o.slack && u > 0.62 && u < 0.76) { last = y; continue; }
    const h = Math.max(1, Math.abs(y - last)), top = Math.min(y, last);
    // A bead of light runs out along it when it is caught.
    const bead = a >= 0 && a < 0.6 && Math.abs(u - a / 0.45) < 0.07;
    const col = a < 0 ? (o.slack ? '#a796b8' : (j + Math.floor(e.loop * 5)) % 9 < 5 ? '#8f74ac' : '#5a4070') : bead ? '#ffffff' : flare > 0.35 ? '#fff2c8' : (j - Math.floor(e.loop * 9)) % 13 === 0 ? '#fff2c8' : '#e0c070';
    b.rect(x, top, 1, h, col);
    if (a >= 0 && (flare > 0.2 || j % 2 === 0)) b.rect(x, top + h, 1, 1, '#8a6a7a', 0.7);
    last = y;
  }
}

const sunny = (e: Env): number => { const n = litOf(e.look); return e.look.state === 'held' ? 1 : (n / 8) * 0.9; };
/** The wand, a forearm long: eight sockets one over the other with wood between them, and the clear tip. */
const WAND = { x: 55, y: 106, tx: 61, ty: 79 } as const;
const socket = (i: number): [number, number] => { const u = 0.24 + i * 0.097; return [Math.round(WAND.x + (WAND.tx - WAND.x) * u), Math.round(WAND.y + (WAND.ty - WAND.y) * u)]; };
function wand(p: Sheet, lit: number): void {
  const o = (v: number, i: number): number => v + (i % 2 ? Y : X), w = WAND;
  piece(p, (s) => { s.stroke([w.x, w.y, (w.x + w.tx) / 2, (w.y + w.ty) / 2, w.tx, w.ty].map(o), [3.6, 4, 3.4], '#8f6a42'); s.rim('#bd9a68', -1, 0, 1); s.rim('#5b4030', 1, 0, 1); }, '#0a0711');
  for (let i = 0; i < 8; i++) { const [x, y] = socket(i); p.rect(x - 1 + X, y + Y, 2, 2, i < lit ? '#9cf4f8' : '#2a1c26'); }
  piece(p, (s) => { s.blob([w.tx - 2, w.ty, w.tx + 0.6, w.ty - 5, w.tx + 2.6, w.ty].map(o), lit ? '#65e0e8' : '#1f6a78'); if (lit) s.px(w.tx + X, w.ty - 2 + Y, '#ffffff'); }, '#0a0711');
}
const RIMS = ['#7a5f94', '#c89c94', '#ffd8a0'] as const;
/** Three people seen from behind, dark against the light. f: how strong it is, 0 to 2; 3 the dog looks up; 4 an ear turns, the cape lifts. */
function backs(p: Sheet, step: number): void {
  const f = Math.min(2, step), up = step > 2 ? 1 : 0, stir = step === 4;
  const rim = RIMS[f]!, soft = mix(rim, '#2a1e3c', 0.55);
  const o = (v: number, i: number): number => v + (i % 2 ? Y : X);
  // The broken edge we stand on.
  for (let x = 0; x < W; x++) { const t = Math.round(135 + noise(x, 1, 13, 5) * 5 - Math.sin((x - X) * 0.022) * 3) + Y; p.rect(x, t, 1, H, '#0d0916'); p.px(x, t, hash(x, 2, 5) > 0.3 ? soft : '#241a36'); }
  const edge = (s: Sheet): void => { s.rim(soft, -1, -1, 2); if (f === 2) s.rim(mix(rim, '#8a4a50', 0.45), 0, -1, 2); s.rim(rim, 0, -1, 1); };
  // Vaelkor in the middle, without the crown: cape, plates, a cropped head.
  piece(p, (s) => {
    s.blob([75, 98, 80, 94, 92, 94, 98, 98, 104, 116, stir ? 111 : 108, 144, stir ? 66 : 64, 144, 68, 116].map(o), '#1e1530');
    s.map((x, y, c) => { const u = (x - X - 86) / (y - Y - 78); return Math.sin(u * 16) > 0.7 ? '#2b1e38' : Math.sin(u * 16) < -0.8 ? '#140d22' : c; });
    s.poly([72, 126, 80, 127, 79.4, 135, 71, 134].map(o), '#573d6b');
    s.rim(soft, -1, 0, 1); s.rim(soft, 1, 0, 1);
  }, '#0a0711');
  for (const m of [-1, 1]) piece(p, (s) => { const c = pen(s, 86 + X, 0 + Y, 1, 0, 0, 0, m < 0); c.blob([5, 95, 10, 91.4, 16, 93, 20, 98, 20, 103, 14, 103, 7, 100], '#3a2848'); model(s, c, (x, y) => 6 * dome(x, y, 12, 102, 11, 11), [0, -1, 0.35], ['#1c1428', '#2b1e38', '#4c365f', '#74538e'], { base: -0.05 }); s.rim(rim, 0, -1, 1); }, '#0a0711');
  piece(p, (s) => {
    // The nape and two ears; hair cropped above them.
    s.blob([82.6, 84, 89.4, 84, 89.8, 91, 91, 96, 86, 97.6, 81, 96, 82.2, 91].map(o), '#40335a'); s.stroke([82.6, 89, 82.4, 92, 81.8, 95].map(o), [0.8, 0.9, 0.6], '#6a5a8c');
    s.blob([77.6, 81, 79.6, 80, 80, 86, 78.4, 86].map(o), '#7a689c'); s.blob([94.4, 81, 92.4, 80, 92, 86, 93.6, 86].map(o), '#584b70');
    s.blob([79.4, 80, 80.4, 75, 86, 72.4, 91.6, 75, 92.6, 80, 92, 86, 89.6, 89.6, 86, 88.4, 82.4, 89.6, 80, 86].map(o), '#17121f');
    s.rim(rim, 0, -1, 1, (_x, y) => y > 78 + Y); s.stroke([82, 77, 84, 75, 87, 74.4].map(o), [0.6, 1.2, 0.5], '#3a3344');
  }, '#0a0711');
  // The dog on the right, sitting: an ear that hangs, an ear that stands, and a tail.
  const h = (v: number, i: number): number => o(v, i) - (i % 2 ? up : 0);
  piece(p, (s) => {
    // Narrow at the neck, wide at the haunches; the tail along the ground.
    s.stroke([128, 141, 137, 141.4, 143, 138.6, 145, 134].map(o), [4.4, 4.4, 3.6, 1.4], '#2c1c26');
    s.blob([112.4, 119, 123.6, 119, 125.4, 125, 128.6, 131, 131, 138, 129, 145, 107, 145, 105, 138, 107, 131, 110.6, 125].map(o), '#2c1c26');
    s.stroke([111, 145, 110, 139, 112.6, 134].map(o), [0.6, 1.4, 0.4], '#1c1119'); s.stroke([125, 145, 126, 139, 123.4, 134].map(o), [0.6, 1.4, 0.4], '#1c1119');
    s.rim(rim, 1, 0, 1, (x, y) => y > 132 + Y || x < 118 + X); edge(s);
  }, '#0a0711');
  piece(p, (s) => { s.rect(112 + X, 121 + Y, 12, 2, '#8c343c'); }, null);
  // Skull and nape in one, hair up on top. From behind the ear that stands is on the right; it turns when the cape lifts.
  piece(p, (s) => { const e = stir ? 1.6 : 0; s.poly([119, 111, 121, 104, 125 + e, 96.4, 126.6 + e, 95.4, 128 + e, 97, 128 + e * 0.8, 104, 126, 116].map(h), '#4a2f30'); s.stroke([124.6, 110, 126 + e * 0.6, 103, 126.8 + e, 98].map(h), [1.6, 1.8, 0.6], '#2c1c26'); edge(s); }, '#0a0711');
  piece(p, (s) => { for (const x of [115.6, 118, 120.4]) s.stroke([x, 109, x + (x - 118) * 0.5, 103.4 - (x === 118 ? 1.4 : 0)].map(h), [2.6, 0.6], '#3a2630'); s.blob([109.4, 113, 111.6, 108, 118, 106, 124.4, 108, 126.6, 113, 125.4, 118.6, 122.6, 122, 113.4, 122, 110.6, 118.6].map(h), '#3a2630'); edge(s); }, '#0a0711');
  piece(p, (s) => { const c = pen(s, 118 + X, Y - up, 1, 0, 0, 0, true); c.blob([4, 107.4, 9, 105.8, 13.6, 109, 16.6, 116, 16, 122.4, 12.8, 123.4, 11, 118, 8.4, 112], '#1a0f17'); edge(s); }, '#0a0711');
  const ho = (v: number, i: number): number => v + (i % 2 ? Y : X - 9);
  // The hero on the left, arm up.
  piece(p, (s) => {
    s.blob([42, 119, 47, 116, 57, 116, 62, 120, 63, 144, 40, 144].map(ho), '#16242e');
    edge(s);
  }, '#0a0711');
  piece(p, (s) => { s.stroke([59, 121, 65, 114, 66.4, 105].map(ho), [7, 6, 4.4], '#1c303a'); edge(s); }, '#0a0711');
  piece(p, (s) => { s.blob([44, 108, 60, 108, 59, 116, 45, 116].map(ho), '#241620'); edge(s); }, '#0a0711');
  piece(p, (s) => { const c = pen(s, 43 + X, 108 + Y, 1, -0.05); c.ell(0, 0, 17, 3.6, '#3c3230'); s.rim(rim, 0, -1, 1); s.rim(soft, -1, 0, 1); }, '#0a0711');
  piece(p, (s) => { const c = pen(s, 43 + X, 108 + Y, 1, -0.05); c.blob([-8.6, 0.6, -8.4, -6, -4, -9.6, 4, -9.6, 8.4, -6, 8.6, 0.6, 0, 2], '#4a3e38'); c.blob([-8.8, -2.6, 0, -1.2, 8.8, -2.6, 8.8, 0.8, 0, 2.2, -8.8, 0.8], '#1f161c'); s.rim(rim, 0, -1, 1); s.rim(soft, -1, 0, 1); }, '#0a0711');
  clean(p, 1);
}

const isles: (Layer | LiveLayer)[] = ISLES.map((o, i) => ({
  name: `isle${i}`, size: [56, 44] as const, at: [0, 0] as const, by: [], frames: 3, frame: (e: Env) => Math.round(rise(e, i) * 2),
  move: (e: Env) => { const [x, y] = spot(e, i); return [x - 28, y - 12] as const; },
  paint: (p: Sheet, f: number) => island(p, f, o),
}));

export const SHOTS: readonly Shot[] = [{
  id: 'd4_nexus', size: [W, H], ground: '#171029',
  layers: [
    { name: 'sky', by: [], push: [-2, 0], paint: (p) => veilSky(p, X + SUN.x - HEART.x, Y + SUN.y - HEART.y) },
    {
      // The warmth that comes back into the sky, one step for every two threads.
      name: 'warm', by: [], frames: 4, frame: (e) => Math.min(3, Math.floor(litOf(e.look) / 2) - 1), show: (e) => litOf(e.look) >= 2, push: [-2, 0],
      paint: (p, f) => { const r: Ramp = ['#5a4070', '#8a5f86', '#c08a86', '#ecc08c']; const s = 26 + f * 13; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot((x - X - SUN.x) / (s * 1.5), (y - Y - SUN.y) / s); if (d < 1) { const c = along(r, (1 - d) * 1.1 - 0.12 + (noise(x, y * 2.6, 26, 9) - 0.5) * 0.3, x, y, 0.12); if (d < 0.95 || dots(x, y, 0.5)) p.px(x, y, c); } } },
    },
    { name: 'threads', live: (b, e) => { for (let i = 0; i < 8; i++) if (ISLES[i]!.y < 60) thread(b, e, i); } },
    ...isles.filter((_, i) => ISLES[i]!.y < 60),
    { name: 'threads2', live: (b, e) => { for (let i = 0; i < 8; i++) if (ISLES[i]!.y >= 60) thread(b, e, i); } },
    ...isles.filter((_, i) => ISLES[i]!.y >= 60),
    {
      name: 'light', live: (b, e) => {
        const n = sunny(e), weak = 1 - n;
        const beat = e.calm ? 0 : Math.sin(e.loop * 5) * Math.sin(e.loop * 2.3) * weak;
        const r = Math.round(5 + n * 4 + beat * 1.6), { x, y } = SUN;
        b.pool(x, y, r * 1.9, n > 0.3 ? '#ffd68a' : '#c0a4b4', 0.8);
        for (let j = -r; j <= r; j++) { const h = Math.round(Math.sqrt(r * r - j * j)); b.rect(x - h, y + j, h * 2 + 1, 1, '#ffd68a'); }
        const q = Math.max(2, r - 2); for (let j = -q; j <= q; j++) { const h = Math.round(Math.sqrt(q * q - j * j)); b.rect(x - h, y + j, h * 2 + 1, 1, '#fff2c8'); }
        // Its rays: eight, short, no two alike, longer as the threads catch.
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.26, l = 2 + n * (2 + 3 * hash(i, 1, 13)); for (let j = 0; j < l; j++) b.px(x + Math.cos(a) * (r + 3 + j), y + Math.sin(a) * (r + 3 + j), '#fff2c8'); }
      },
    },
    {
      name: 'sparks', live: (b, e) => { b.motes(16, 31, 5, (k, d) => ({ x: d(1) * 160, y: 120 - k * 90 * (0.5 + d(2)), color: litOf(e.look) > 5 ? '#ffe9b8' : '#74538e', alpha: Math.sin(k * Math.PI) })); },
    },
    { name: 'wand', by: [], frames: 9, frame: (e) => litOf(e.look), push: [2, 0], paint: (p, f) => { wand(p, f); p.blob([52, 102, 56, 100, 60, 102, 59.4, 107.4, 54, 108].map((v, i) => v + (i % 2 ? Y : X)), '#5c4038'); p.curve([53 + X, 102 + Y, 56 + X, 100.6 + Y, 59 + X, 102 + Y], '#c09a78'); } },
    {
      name: 'flare', push: [2, 0], live: (b, e) => {
        const n = litOf(e.look), t = e.since('lit');
        if (n < 1 || e.look.state === 'held') return;
        b.pool(WAND.tx, WAND.ty - 3, 5 + n * 0.5, '#65e0e8', 0.38);
        if (t < 0.35) { const [x, y] = socket(n - 1), l = Math.round(6 * (1 - t / 0.35)); b.rect(x - l, y, l * 2 + 1, 1, '#e3ffff'); b.rect(x, y - l, 1, l * 2 + 1, '#e3ffff'); }
      },
    },
    { name: 'backs', by: [], frames: 5, frame: (e) => { if (litOf(e.look) < 8) return stage(sunny(e), 0.25, 0.7); const t = e.loop % 3.6; return t > 1.4 && t < 2.3 ? 4 : 3; }, push: [2, 0], paint: backs },
  ],
  states: { failing: { state: 'failing' }, half: { state: 'failing', lit: 4 }, held: { state: 'held' } },
}];
