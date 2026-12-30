// C8, the Shattered Veil: the widest picture in the game. A broken wheel of islands leans across a cracked sky and
// goes on falling. It is dark, cold and huge; then one sees fields, two smoking roofs and a line of washing.
// States: `falling`, and `steady` after the light has been mended: nothing sinks, and the light has turned warm.

import type { Look } from '../../../game/cinema/types';
import { along, hash, INK, mix, noise, type Ramp, type Sheet } from './kit';
import { between, stage, type Env, type Layer, type LiveLayer, type Shot } from './shot';
import { crag, cut, type Rock } from './c_props';

const W = 208, H = 160, X = 24, Y = 8;
/** The heart of the wheel, where the light comes from (screen pixels). */
export const HEART = { x: 112, y: 46 };
const steady = (k: Look): boolean => k.state === 'steady';
/** Pixels fallen so far, for a piece that sinks `rate` pixels a second. */
const sink = (e: Env, rate: number): number => (steady(e.look) ? 0 : Math.floor(e.t * rate));

/** The sky with its great light, the wreck of the wheel seen as a pale band, and the cracks. */
export function veilSky(p: Sheet, ox: number, oy: number, warm = false): void {
  // Five flat tones, joined by one thin row of dots each.
  const ramp: Ramp = warm ? ['#150e26', '#251a36', '#3d2b4e', '#5e4468', '#8f6a80'] : ['#0f0a1d', '#1b132d', '#2e2242', '#49345f', '#6d5088'];
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const dx = x - ox - HEART.x, dy = y - oy - HEART.y;
    // A band of light that leans like the wheel, brightest at its heart.
    const a = dx * 0.93 + dy * 0.37, b = dy * 0.93 - dx * 0.37;
    const d = Math.hypot(a / 150, b / 60) + (noise(a, b * 4, 46, 17) - 0.5) * 0.12;
    p.px(x, y, along(ramp, (1 - Math.min(1, Math.max(0, d))) ** 1.15, x, y, 0.09));
  }
  const heart = (rx: number, ry: number, c: string): void => {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if (Math.hypot(x / (rx + 0.5), y / (ry + 0.5)) < 1) p.px(ox + HEART.x + x + Math.round(y * 0.6), oy + HEART.y + y + Math.round(x * 0.22), c);
  };
  heart(15, 8, warm ? '#c08f7c' : '#8d72ad'); heart(9, 5, warm ? '#f0c98a' : '#b7a1d2'); heart(4, 3, warm ? '#fff2c8' : '#efe6f8');
  // Cracks: straight pieces with hard corners, thin, running out from the upper right.
  const crack = (pts: number[], c: string, c2: string): void => {
    for (let i = 0; i + 3 < pts.length; i += 2) {
      p.line(pts[i]! + ox, pts[i + 1]! + oy + 1, pts[i + 2]! + ox, pts[i + 3]! + oy + 1, c2);
      p.line(pts[i]! + ox, pts[i + 1]! + oy, pts[i + 2]! + ox, pts[i + 3]! + oy, c);
    }
  };
  const c = warm ? '#74538e' : '#a58fcb', dim = warm ? '#443052' : '#6a4f86';
  crack([214, -20, 176, 4, 168, 17, 146, 22, 139, 33], c, '#0f0a1d');
  crack([168, 17, 163, 34, 171, 46], dim, '#171029');
  crack([146, 22, 130, 14, 122, -6], dim, '#171029');
  crack([-40, 8, -8, 13, 4, 5, 26, 12, 34, 23], dim, '#171029');
  crack([4, 5, 9, -14], dim, '#171029');
}
const stars = (p: Sheet): void => { for (let i = 0; i < 26; i++) { const x = hash(i, 1, 21) * W, y = hash(i, 2, 21) * 74; if (Math.hypot((x - X - HEART.x) / 80, (y - Y - HEART.y) / 38) > 1) p.px(x, y, i % 5 === 0 ? '#c0b1cc' : '#5a4070'); } };

// ------------------------------------------------------------ the pieces
const HAZE = '#5b4376';
/** Three values: near, middle, far. In `steady` the edge that looks at the light turns gold. */
const STUFF = (k: number): Rock => { const m = (c: string): string => mix(c, HAZE, k); return { top: [m('#443052'), m('#5f4a78'), m('#7a6396')], rock: [m('#1a1128'), m('#2a1d3c'), m('#43315a')], rim: m('#b7a4d6'), under: m('#65b7bc') }; };
const GOLD = '#f0c98a';
const warmEdge = (p: Sheet): void => p.rim(GOLD, 0, -1, 1, (x, y) => p.get(x, y + 1) == null || noise(x, y >> 2, 6, 77) > 0.56);
/** One of the wheel: (x, y) is the middle of its top on the screen. */
function piece(name: string, x: number, y: number, w: number, d: number, k: number, seed: number, rate: number, tilt: number, extra?: (p: Sheet, cx: number, top: number) => void): Layer {
  const sw = w + 12, top = 16;
  return {
    name, size: [sw, d + 30], at: [Math.round(x - sw / 2), y - top], push: [2 + (1 - k) * 5, 0], move: (e) => [0, sink(e, rate)],
    paint: (p, _f, look) => { crag(p, 6, 6 + w, top, Math.max(1.6, w * 0.085), d, STUFF(k), seed, steady(look) ? tilt * 0.2 : tilt); extra?.(p, sw / 2, top); if (steady(look)) warmEdge(p); },
  };
}
const spire = (dx: number, h: number, k: number) => (p: Sheet, cx: number, top: number): void => { const c = mix('#2a1d3c', HAZE, k), l = mix('#7a6396', HAZE, k); p.rect(cx + dx, top - h, 3, h, c); p.rect(cx + dx, top - h, 1, h, l); p.poly([cx + dx - 1, top - h, cx + dx + 1.5, top - h - 5, cx + dx + 4, top - h], c); };

// ------------------------------------------------- the island people live on
/** Sheet = screen + (16, 0). */
const HX = 16;
const HOME = STUFF(0.06);
/** The ground under a thing at `x` of the screen. */
const g = (x: number): number => 82 + 0.05 * (x - 34);
function field(p: Sheet, x: number, y: number, w: number, h: number, a: string, b: string, lit = ''): void {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.px(HX + x + i - j, Math.round(y + 0.05 * i) + j, j === h - 1 ? '#2f5f6c' : i % 3 === 0 ? b : a);
  if (lit) p.line(HX + x, Math.round(y) - 1, HX + x + w - 1, Math.round(y + 0.05 * w) - 1, lit);
}
function hut(p: Sheet, x: number, y: number, w: number, h: number, warm: boolean): void {
  cut(p, (s) => {
    s.rect(HX + x, y - h, w, h, '#54406c'); s.rect(HX + x, y - h, 2, h, '#8b76b0');
    s.poly([HX + x - 2, y - h + 0.6, HX + x + w / 2, y - h - 5, HX + x + w + 2, y - h + 0.6], '#3d2c54'); s.poly([HX + x - 2, y - h + 0.6, HX + x + w / 2, y - h - 5, HX + x + w / 2 + 1, y - h - 3.4, HX + x + 0.6, y - h + 0.6], '#8b76b0');
    s.rect(HX + x + w - 2, y - h - 5, 2, 4, '#54406c');
  }, '#120b1e');
  p.rect(HX + x + Math.floor(w / 2) - (w > 6 ? 1 : 0), y - 4, 2, 3, warm ? '#ffe9b0' : '#ffc56e');
}
function home(p: Sheet, _f: number, look: Look): void {
  const calm = steady(look);
  crag(p, HX - 14, HX + 84, 86, 9, 58, HOME, 14, 0.05);
  field(p, 20, g(20) + 5, 15, 5, '#3f8f98', '#7be8e8', '#a5f2e2'); field(p, 40, g(40) + 7, 13, 4, '#4a5f80', '#6f86a4');
  p.curve([HX + 6, g(6) + 2, HX + 30, g(30) + 3, HX + 58, g(58) + 2, HX + 78, g(78) + 3], '#b7a4d6');
  hut(p, 2, Math.round(g(6)) + 1, 8, 7, calm); hut(p, 17, Math.round(g(20)) - 1, 6, 5, calm);
  // A bare tree over the edge.
  p.stroke([HX - 6, 88, HX - 7, 78, HX - 3, 68], [2.6, 1.8, 0.6], '#120b1e'); p.curve([HX - 7, 78, HX - 11, 72], '#120b1e');
  if (calm) warmEdge(p);
  // Two posts for the line of washing.
  for (const x of [36, 66]) { p.rect(HX + x, Math.round(g(x)) - 14, 2, 16, '#120b1e'); p.rect(HX + x, Math.round(g(x)) - 14, 1, 15, '#8b76b0'); }
}
/** Two sheets, a red shirt, a towel: the one warm thing out here. The wind has them all one way. */
function washing(p: Sheet, f: number, look: Look): void {
  const calm = steady(look), y0 = Math.round(g(36)) - 13, line = (x: number): number => y0 + Math.round(Math.sin(((x - 37) / 29) * Math.PI) * 3 + (x - 37) * 0.05);
  for (let x = 37; x < 67; x++) p.px(HX + x, line(x), '#d9cdea');
  const hang = (x: number, w: number, h: number, c: string, l: string, d: string): void => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const b = calm ? 0 : Math.round((j / h) ** 1.4 * (2 + f)), lift = calm ? 0 : Math.round((i / w) * (j / h) * 2); p.px(HX + x + i + b, line(x + i) + 1 + j - lift, i === 0 ? l : i === w - 1 || j === h - 1 ? d : c); }
  };
  hang(39, 6, 8, '#f6e3bc', '#fff4dc', '#cdb9ae'); hang(47, 4, 7, '#f6e3bc', '#fff4dc', '#cdb9ae'); hang(53, 4, 5, '#d0503f', '#e8806c', '#903835'); hang(59, 4, 6, '#a9dadd', '#d9f4ee', '#5f9aa6');
}

/** The end of the island, with a house on it where a light is on. */
const GOES = 5.7;
function lastHouse(p: Sheet, _f: number, look: Look): void {
  const x = (v: number): number => v - 76;
  crag(p, x(82), x(107), 24, 4, 34, HOME, 23, 0.06);
  const calm = steady(look), wall = x(90);
  cut(p, (s) => { s.rect(wall, 13, 9, 10, '#54406c'); s.rect(wall, 13, 2, 10, '#8b76b0'); s.poly([wall - 2, 14, wall + 4.5, 6, wall + 11, 14], '#3d2c54'); s.poly([wall - 2, 14, wall + 4.5, 6, wall + 5.4, 8, wall + 1, 14], '#8b76b0'); }, '#120b1e');
  p.rect(wall + 4, 16, 3, 4, '#ffd68a'); p.rect(wall + 4, 16, 2, 2, '#fff6d8');
  // A bit of fence that goes nowhere.
  for (let i = 0; i < 2; i++) p.rect(x(102) + i * 3, 20 + i, 1, 5, '#b7a4d6'); p.rect(x(100), 22, 7, 1, '#b7a4d6');
  if (calm) { warmEdge(p); p.rect(0, 22, x(88), 2, '#bd9a68'); p.rect(0, 24, x(88), 1, INK); for (let i = 1; i < x(88); i += 4) p.rect(i, 22, 1, 2, '#8f6a42'); }
}
/** The corner of a field that breaks off first. */
function corner(p: Sheet, _f: number, look: Look): void {
  crag(p, 2, 24, 8, 3.4, 12, HOME, 45, 0.06);
  for (let j = 0; j < 5; j++) for (let i = 0; i < 13; i++) p.px(8 + i - j, 5 + j, i % 3 === 0 ? '#7be8e8' : '#3f8f98');
  if (steady(look)) warmEdge(p);
}

/** One island rolling over as it falls: always the same piece, with its field and the stump of a house, tipped further each time. */
const TIP = [0.08, 0.5, 1.05, 1.75];
function turning(p: Sheet, f: number, look: Look): void {
  const a = steady(look) ? 0 : TIP[f]!, c = Math.cos(a), n = Math.sin(a), r = (pts: number[]): number[] => pts.map((_v, i) => { const u = pts[i - (i % 2)]!, v = pts[i - (i % 2) + 1]!; return i % 2 ? 19 + u * n + v * c : 19 + u * c - v * n; });
  // Roots: a long one off the middle, a short one, a broken shoulder.
  p.poly(r([-13, -3, 13, -3, 11, 3, 7, 5, 5, 10, 1, 14, -3, 8, -7, 7, -10, 2]), '#33254a');
  p.poly(r([-13, -3, -5, -2, -4, 5, -5, 8, -7, 7, -10, 2]), '#54406c'); p.poly(r([-3, -2, 2, -2, 2, 7, 1, 14, -3, 8]), '#4a3760'); p.poly(r([8, -2, 13, -3, 11, 3, 7, 5, 5, 10, 6, 3]), '#1f1530');
  // The top, uneven, seen less and less.
  const deep = [3.6, 3, 2, 0][f]! + (steady(look) ? 0.4 : 0);
  p.poly(r([-14, -4, -9, -4 - deep, 1, -4.6 - deep, 10, -4 - deep * 0.8, 14, -4, 9, -2, -1, -1.4, -9, -2]), '#8b76b0'); p.poly(r([-14, -4, -9, -2, -1, -1.4, 9, -2, 14, -4, 8, -3.6, -2, -3, -9, -3.4]), '#5f4a78');
  if (deep > 1) p.poly(r([-6, -3.6 - deep * 0.7, 3, -4 - deep * 0.8, 5, -3.8, -5, -3.6]), '#4a9198');
  p.poly(r([5, -5, 5, -10, 7, -11, 7, -9, 9, -9.4, 9, -4.6]), '#3d2c54'); p.poly(r([5, -5, 5, -10, 6, -10.6, 6, -5]), '#b7a4d6');
  p.outline('#160e24'); if (steady(look)) warmEdge(p);
}

// ------------------------------------------------------------------ near
/** A spur of rock with the light on its edge; it drops away before them. */
const SPUR = [104, 137, 107, 127, 116, 122, 124, 121, 141, 120, 150, 117, 158, 118, 170, 112];
function spur(p: Sheet, _f: number, look: Look): void {
  const q = SPUR.map((v, i) => v + (i % 2 ? Y : X - 6)), top = (x: number): number => { for (let i = 0; i + 3 < q.length; i += 2) if (x >= q[i]! && x < q[i + 2]!) return q[i + 1]! + ((q[i + 3]! - q[i + 1]!) * (x - q[i]!)) / (q[i + 2]! - q[i]!); return 999; };
  p.poly([...q, W + 20, H + 9, 118 + X, H + 9, 108 + X, 146 + Y], '#0d0819');
  p.poly([98 + X, 137 + Y, 101 + X, 127 + Y, 110 + X, 122 + Y, 111 + X, 130 + Y, 107 + X, 146 + Y, 102 + X, 146 + Y], '#21172f');
  for (let x = 98 + X; x < W; x++) { const y = Math.round(top(x)); if (y < H) { p.px(x, y, steady(look) ? GOLD : '#a492cc'); p.px(x, y + 1, '#3a2c50'); } }
  for (const [x, l] of [[147, 9], [150, 13], [154, 8], [157, 12]] as const) p.stroke([x + X, top(x + X) + 1, x + X - 1, top(x + X) - l * 0.6, x + X - 4, top(x + X) - l], [1.8, 1.4, 0.6], '#0d0819');
}
/** The colour of this place over them, and one line of its light on their upper edges. */
const dusk = (s: Sheet): void => { s.tint('#443052', 0.38); s.rim('#c9b8e4', -1, -1, 1); };
/** A straw hat and a dog (his dark ear on the left, blown out; the tan one stands), from behind, looking at it. The wind comes from the right. */
function two(p: Sheet, f: number): void {
  const st = ['#7e7260', '#c0ae88', '#f0e2ba'] as const, sh = ['#1d3542', '#315a6b', '#5f94a4'] as const, tan = ['#5e4638', '#aa7550', '#d6995f'] as const, ear = '#5f3a2a';
  cut(p, (s) => {
    s.rect(8, 23, 3, 5, '#2a2123'); s.rect(13, 23, 3, 5, '#2a2123');
    s.poly([7, 12, 16, 12, 18, 23, 6, 23], sh[1]); s.poly([7, 12, 9, 12, 9, 23, 6, 23], sh[2]); s.poly([14, 12, 16, 12, 18, 23, 15, 23], sh[0]); s.rect(5, 14, 2, 7, sh[2]); s.rect(17, 14, 2, 7, sh[0]);
    s.rect(8, 9, 8, 4, '#513324');
    s.ell(12, 8, 11, 2.6, st[0]); s.ell(12, 7.2, 11, 2.2, st[1]); s.ell(9, 6.8, 7, 1.4, st[2]); s.poly([7, 7, 8, 2.6, 10, 1.4, 14, 1.4, 16, 2.6, 17, 7], st[1]); s.poly([7, 7, 8, 2.6, 10, 1.4, 11.6, 1.4, 10, 7], st[2]); s.rect(7, 6, 10, 1, st[0]);
    dusk(s);
  });
  cut(p, (s) => {
    // He sits: a round back, a round head, one ear lifted by the wind, one standing, a tail with a cream tip.
    s.blob([26, 28, 25, 21, 28, 16, 33, 16, 36, 21, 36, 28], tan[1]); s.blob([26, 28, 25.4, 21, 28, 17, 30, 17, 28, 28], tan[2]); s.stroke([35, 27, 39, 26, 42 + f, 22 - f * 2], [3, 3, 2], tan[1]); s.ell(42 + f, 21.6 - f * 2, 1.6, 1.6, '#f6e3bc');
    s.poly([31, 11, 33.4, 5.4, 35, 3, 36.4, 4.4, 36.4, 9, 35.2, 13], tan[2]); s.stroke([34, 10, 35.4, 6], [1.2, 0.8], tan[1]);
    s.ell(30.6, 12.4, 4.8, 4.6, tan[1]); s.ell(29.4, 11.2, 3, 2.8, tan[2]); s.rect(27, 16, 8, 2, '#c4493e');
    s.stroke([27, 10, 24 - f, 13 - f * 2, 22 - f, 16 - f * 3], [3, 4, 3], ear);
    dusk(s);
  });
}
/** After it is over: two people of the place, looking at a light that has stopped falling. */
function neighbours(p: Sheet): void {
  const one = (x: number, y: number, h: number, c: readonly [string, string, string], hair: string): void => cut(p, (s) => {
    s.poly([x - 3, y - h + 7, x + 3, y - h + 7, x + 5, y, x - 5, y], c[1]); s.poly([x + 1, y - h + 7, x + 3, y - h + 7, x + 5, y, x + 2, y], c[0]); s.poly([x - 3, y - h + 7, x - 1.6, y - h + 7, x - 3, y, x - 5, y], c[2]);
    s.ell(x, y - h + 4, 3.6, 4.2, hair); s.rect(x - 2, y - h + 1, 3, 1, mix(hair, '#ffd890', 0.35));
  });
  one(14, 28, 27, ['#28505e', '#3f7f88', '#8fd0c2'], '#2b2040'); one(27, 28, 18, ['#8f6236', '#c98f48', '#ffd890'], '#3a2c4c');
  p.stroke([18, 17, 22, 18, 25, 17], [2.4, 2.4, 2], '#3f7f88');
}

/** Smoke: one tapering strand, bent over by the wind, or straight up when there is none. */
const smoke = (x: number, y: number, n: number): LiveLayer => ({
  name: `smoke${n}`, push: [6, 0], move: (e) => [0, sink(e, 0.3)],
  live: (b, e) => {
    const calm = steady(e.look);
    for (let i = 0; i < 26; i++) {
      const k = i / 26, w = k < 0.15 ? 2 : k < 0.6 ? 3 : k < 0.85 ? 2 : 1;
      b.rect(x + (calm ? Math.sin(k * 5 - e.loop * 1.2 + n) * 1.4 : -(k ** 1.5) * 22 + Math.sin(k * 7 - e.loop * 2.6 + n) * 1.6), y - i, w, 1, calm ? (k < 0.5 ? '#ffe9c4' : '#c9a0a0') : k < 0.4 ? '#d9cdea' : k < 0.75 ? '#a58fcb' : '#6f5a8c');
    }
  },
});
const drop = (e: Env): number => (steady(e.look) ? 0 : Math.max(0, e.t - GOES));

/** While everything falls the great light is a step dimmer than a lit window. */
const DIM: Record<string, string> = { '#efe6f8': '#b7a1d2', '#b7a1d2': '#9a80bb', '#8d72ad': '#7c629c' };
/** What the house takes with it: torn pieces, each falling a little behind. */
const SHARDS: readonly (readonly [number, number, readonly number[]])[] = [[90, 0.1, [0, 3, 6, 0, 8, 5, 3, 7]], [98, 0.2, [0, 0, 5, 2, 4, 6]], [83, 0.28, [1, 5, 4, 0, 6, 4]], [104, 0.36, [0, 2, 4, 0, 5, 5, 1, 5]]];

export const VEIL: Shot = {
  id: 'c8_veil', size: [W, H], ground: '#0f0a1d',
  layers: [
    { name: 'sky', paint: (p, _f, k) => { veilSky(p, X, Y, steady(k)); stars(p); if (!steady(k)) p.map((_x, _y, c) => DIM[c]); }, push: [1, 0] },
    // The wheel: from the upper left down to its heart, and out of it to the lower right. Far ones small and pale.
    piece('w1', 98, 42, 10, 5, 0.62, 33, 0.35, 0.1), piece('w2', 78, 35, 14, 7, 0.55, 32, 0.5, 0.14, spire(-1, 5, 0.55)), piece('w3', 127, 55, 12, 6, 0.6, 34, 0.7, 0.2),
    piece('w4', 53, 27, 22, 12, 0.42, 31, 0.45, 0.16, spire(3, 8, 0.42)), piece('w5', 157, 82, 32, 17, 0.36, 36, 1.3, 0.24, spire(-8, 9, 0.36)),
    piece('w6', 16, 18, 42, 24, 0.24, 35, 0.6, 0.12, (p, cx, top) => { spire(-9, 13, 0.24)(p, cx, top); spire(-2, 8, 0.24)(p, cx, top); }),
    { name: 'turning', size: [38, 38], at: [118, 40], push: [4, 0], frames: 4, frame: (e) => (steady(e.look) ? 0 : stage(e.t, 1.5, 3.3, 5.2)), move: (e) => [0, sink(e, 1.1)], paint: turning },
    {
      name: 'crumbs', push: [4, 0], show: (e) => !steady(e.look),
      live: (b) => b.motes(9, 8, 6, (k, d) => ({ x: 128 + d(1) * 40 - k * 3, y: 62 + d(2) * 22 + k * k * 74, color: d(3) < 0.5 ? '#43315a' : '#7a6396', size: 2 + Math.floor(d(4) * 2) })),
    },
    ...SHARDS.map(([x, late, pts], i): Layer => ({ name: `shard${i}`, size: [12, 12], at: [x, 90], by: [], push: [6, 0], show: (e) => drop(e) > late, paint: (p) => { p.poly(pts.map((v) => v + 1), '#54406c'); p.rim('#a58fcb', -1, -1, 1); }, move: (e) => { const t = Math.max(0, drop(e) - late); return [Math.round((x - 94) * t * 0.6), Math.round(t * 5 + t * t * 15)]; } })),
    { name: 'trail', push: [6, 0], show: (e) => drop(e) > 0, live: (b, e) => { const t = drop(e); for (let i = 0; i < 9; i++) { const s = t - i * 0.13; if (s > 0) b.rect(93 + (i % 3) * 3, 92 + (t - s) ** 2 * 17 + s * 3, 1, 3, s > 0.8 ? '#43315a' : '#7a6396'); } } },
    {
      // The house at the end lets go of us, its light still on, and slides away without a sound.
      name: 'gone', size: [40, 64], at: [76, 62], push: [6, 0], paint: lastHouse,
      move: (e) => { const t = drop(e); return steady(e.look) ? [5, 4] : [Math.round(between(e.t, GOES - 0.5, GOES) * 2 - t * 2), sink(e, 0.3) + Math.round(between(e.t, GOES - 0.5, GOES) * 2 + t * t * 17)]; },
    },
    { name: 'home', size: [108, 160], at: [-HX, 0], paint: home, push: [6, 0], move: (e) => [0, sink(e, 0.3)] },
    {
      name: 'corner', size: [28, 26], at: [56, 86], paint: corner, push: [6, 0],
      move: (e) => { if (steady(e.look)) return [0, 0]; const t = Math.max(0, e.t - 4.3); return [Math.round(between(e.t, 3, 3.2) * 2 + t * 1.5), sink(e, 0.3) + Math.round(between(e.t, 3, 3.2) * 3 + t * t * 13)]; },
    },
    { name: 'washing', size: [108, 160], at: [-HX, 0], paint: washing, push: [6, 0], frames: 2, fps: 3, move: (e) => [0, sink(e, 0.3)] },
    smoke(8, 70, 2), smoke(21, 72, 5),
    { name: 'dust', live: (b, e) => b.motes(9, 4, 9, (k, d) => ({ x: d(1) * 190 + (steady(e.look) ? 0 : -k * 40), y: d(2) * 150 - 10 + (steady(e.look) ? -k * 8 : k * 20), color: steady(e.look) ? '#c08f7c' : '#7a6396', size: 1 })) },
    { name: 'spur', paint: spur, push: [7, 0] },
    { name: 'two', size: [48, 32], at: [108, 93], paint: two, frames: 2, fps: 2.4, by: [], push: [7, 0], show: (e) => !steady(e.look) },
    { name: 'neighbours', size: [36, 32], at: [110, 93], paint: neighbours, by: [], push: [7, 0], show: (e) => steady(e.look) },
  ],
  states: { falling: { state: 'falling' }, steady: { state: 'steady' } },
};
export const SHOTS: readonly Shot[] = [VEIL];
