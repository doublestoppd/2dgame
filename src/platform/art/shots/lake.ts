// A1, the lake: the one camera the whole story comes back to. Finished here: `predawn`, with the first light and the
// violet line on the water. The other states (day, breach, evening) add their colours to LIGHT and, where they need
// one, a layer of their own; the drawing stays the same so that the place is always the same place.

import type { Look } from '../../../game/cinema/types';
import { along, dots, hash, mix, noise, RAMPS, Sheet, type Ramp } from './kit';
import { breachSpecks, crackPoints, paintBreach } from './a_breach';
import { between, oval, stage, type Env, type Layer, type LiveLayer, type Shot } from './shot';

/** Layers are 208 x 152 and stand 24 to the left and 4 above the screen: sheet = screen + these. */
const X = 24, Y = 4, W = 208, H = 152;
/** The far shore, the dip in the hills everything looks towards, and the tip of the shingle (screen pixels). */
export const HORIZON = 52;
export const DIP = 104;
export const SPIT = { x: 104, y: 74 };
/** Where the violet line lights: the light of the morning leaves these rows dark. */
const LINE_Y = 84;

interface Light {
  /** Dark (or, by day, deep) to light, light at the dip. */
  sky: Ramp; far: Ramp; near: Ramp; water: Ramp; deep: string; glint: Ramp; land: Ramp; boat: Ramp; edge: string; mist: string;
  /** Cloud body, its underside far from the dip, its underside near it. */
  cloud: readonly [string, string, string];
  /** The shingle, dark to light, and the post, where they are not simply the colour of the land. */
  shingle?: Ramp; post?: Ramp;
}
const L = RAMPS.lakeDawn;
export const LIGHT: Record<string, Light> = {
  predawn: {
    sky: ['#0f1830', '#14203c', '#1d2b4a', '#26395a', '#2f4868', '#3d5977', '#4a6a86'],
    far: ['#2a4060', '#35506f'], near: ['#16233f', '#1d2e4c'],
    water: ['#46647f', '#385471', '#2f4868', '#25395a', '#1d2b4a', '#152140', '#0f1830'], deep: '#132039',
    glint: ['#5a7b96', '#7fa0b8'], land: ['#0a1122', '#0f1830', '#1a2742'], boat: ['#0a0f1e', '#141d33', '#23304a', '#3a4d68'], edge: L[4], mist: '#4a6a86', cloud: ['#22334f', '#3d5977', '#33496a'],
  },
  // An ordinary bright morning.
  day: {
    sky: ['#6ba6c4', '#7ab2ca', '#8dbfd0', '#a4ccd4', '#bedbd6', '#dbe9d8', '#f6f0d4'],
    far: ['#86a3a0', '#a3bbae'], near: ['#4f7a70', '#5f8c7a'],
    water: ['#c4e2da', '#9fd0d4', '#75b8cd', '#5d9fc0', '#4a82ad', '#3a6f9a', '#2f5f8a'], deep: '#3a6f9a',
    glint: ['#a5d8dc', '#f2fbf6'], land: ['#234a3e', '#37694a', '#5f9a4a'], boat: ['#2e2028', '#5b4030', '#8f6a42', '#bd9a68'], edge: '#fff2c8', mist: '#d2e6da',
    cloud: ['#cfe3dc', '#f4f3e2', '#fff8e0'], shingle: ['#5a6a5e', '#a29a7c', '#d8cba4'], post: ['#3a2a26', '#8f6a42', '#d9b880'],
  },
  // The same morning with the sky torn open.
  breach: {
    sky: ['#1a1032', '#231540', '#2f1c54', '#3f2768', '#553484', '#74479f', '#a468c8'],
    far: ['#2f1c54', '#472c70'], near: ['#170d2a', '#231338'],
    water: ['#7c4cae', '#553484', '#3c2566', '#2c1a4e', '#20133a', '#180e2c', '#120a20'], deep: '#120a20',
    glint: ['#8b4fc9', '#e0b4ff'], land: ['#0c0716', '#170d2a', '#2f1c54'], boat: ['#0c0716', '#1c1230', '#33214e', '#5a3c80'], edge: '#c77dff', mist: '#6a4096',
    cloud: ['#1f1238', '#6a4096', '#8b4fc9'],
  },
  evening: {
    sky: ['#33305c', '#48385f', '#6a4a72', '#96574f', '#c4693e', '#f1a64e', '#ffe0a0'],
    far: ['#7a4a5c', '#a85c4a'], near: ['#33284a', '#4a3654'],
    water: ['#f1a64e', '#d07c44', '#a85c4a', '#7d4f62', '#5a4268', '#423660', '#2c2a50'], deep: '#33305c',
    glint: ['#e08c48', '#ffe0a0'], land: ['#1c1a32', '#2c2844', '#5a4658'], boat: ['#14122a', '#30203a', '#6e4238', '#d08a4a'], edge: '#ffd68a', mist: '#d88a58',
    cloud: ['#5a4268', '#e08c48', '#f1a64e'], shingle: ['#33284a', '#6a4a52', '#c08858'], post: ['#241c30', '#7a4a38', '#d08a4a'],
  },
};
const lit = (look: Look): Light => LIGHT[String(look.state ?? 'predawn')] ?? LIGHT.predawn!;
/** First light over the hills, 0 to 3 steps. */
const dawn = (look: Look): number => Number(look.dawn ?? 0);
const WARM = ['#5b6480', '#8b7f8c', '#c4a294', '#f0c9a0'];

/** The far range: a long soft line that comes down to the dip and climbs again. */
const farHill = (x: number): number => {
  const d = Math.abs(x - DIP - 2);
  // (Shoulders, not straight sides: a slow rise, a steeper one, then a rounded top.)
  const up = 17.5 * (1 - Math.exp(-((d / 40) ** 1.7)));
  return HORIZON - 3 - up - (Math.sin(x * 0.075 + 1) * 1.8 + noise(x, 3, 11, 41) * 2.4) * Math.min(1, d / 26);
};
/** The nearer range, darker, open wide at the dip. */
const nearHill = (x: number): number => {
  const d = x < DIP ? (DIP - 17 - x) / 62 : (x - DIP - 26) / 44;
  if (d <= 0) return HORIZON;
  const in_ = Math.min(1, d * 3.2);
  return HORIZON - 11 * Math.min(1, d) ** 0.85 - (Math.sin(x * 0.11) * 1.3 + noise(x, 8, 6, 43) * 2 + 1) * in_;
};

function sky(p: Sheet, look: Look): void {
  const c = lit(look), w = dawn(look);
  const low = HORIZON + Y;
  for (let y = 0; y < low; y++) for (let x = 0; x < W; x++) {
    // Lighter towards the dip, in long level bands rather than an even fade.
    // (Once the sky is torn, the tear is what it is lighter towards.)
    const near = look.state === 'breach' ? Math.hypot((x - X - 113) / 118, (y - Y - 40) / 66) + 0.2 + Math.max(0, y - Y - 38) * 0.012 : Math.hypot((x - X - DIP) / 150, (y - low) / 62);
    const band = (noise(x, y * 5, 46, 17) - 0.5) * 0.12;
    p.px(x, y, along(c.sky, 1.04 - near * 0.98 + band, x, y, 0.42));
  }
  if (look.state === 'evening') {
    // The sun, half down in the dip.
    for (let y = Y + 28; y < low; y++) for (let x = 0; x < W; x++) {
      const near = Math.hypot((x - X - DIP - 2) / 1.35, y - low + 4);
      if (near < 13 || (near < 15 && dots(x, y, (15 - near) / 2))) p.px(x, y, '#ffe0a0');
      else if (near < 21 || (near < 24 && dots(x, y, (24 - near) / 3))) p.px(x, y, near < 18 || dots(x, y, (21 - near) / 3) ? '#f6b862' : '#ee9c4c');
    }
    p.ell(X + DIP + 2, low - 4, 7.5, 7.5, '#fff2c8');
  }
  if (w > 0) for (let y = 18; y < low; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot((x - X - DIP) / (30 + w * 16), (y - low) / (7 + w * 6));
    if (d < 1) { const v = (1 - d) * (0.45 + w * 0.22); if (v > 0.1) p.px(x, y, along([p.get(x, y)!, ...WARM.slice(0, 1 + w)], v * 1.15, x, y, 0.5)); }
  }
}

function stars(p: Sheet, look: Look): void {
  // Few, and never in the empty place above the spit.
  const n = 34 - dawn(look) * 9;
  for (let i = 0; i < n; i++) {
    const x = Math.floor(hash(i, 1, 71) * W), y = Math.floor(hash(i, 2, 71) ** 1.5 * 40) + 1;
    if (Math.abs(x - X - 113) < 15 && y > 16) continue;
    const big = i % 9 === 0;
    p.px(x, y, big ? '#c9dbe6' : i % 3 ? '#4a6a86' : '#7fa0b8');
    if (big) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) p.px(x + a, y + b, '#3d5977');
  }
}

/** Long bars of cloud lying over the hills, lit from below as the light comes. */
function clouds(p: Sheet, look: Look): void {
  const w = dawn(look), c = lit(look);
  const [body, away, close] = c.cloud;
  const predawn = c === LIGHT.predawn;
  const bar = (x: number, y: number, len: number, thick: number, seed: number, dark: string, under: string): void => {
    for (let i = 0; i < len; i++) {
      const u = i / len, t = Math.sin(u * Math.PI) ** 0.6 * thick * (0.55 + 0.45 * noise(i, seed, 7, seed));
      const up = Math.round(t * 0.7), dn = Math.round(t * 0.35);
      if (t < 0.7) { if (dots(x + i, y, 0.5)) p.px(x + i, y, dark); continue; }
      for (let k = -up; k <= dn; k++) p.px(x + i, y + k, dark);
      p.px(x + i, y + dn, under);
    }
  };
  const warm = (k: number): string => (w === 0 ? (k > 0.6 ? close : away) : mix('#3d5977', WARM[w]!, k));
  bar(4, 37, 74, 4.5, 3, body, warm(0.35));
  bar(38, 30, 46, 3, 5, predawn ? '#1f2f4b' : body, predawn ? '#2f4868' : away);
  bar(146, 34, 66, 4, 7, body, warm(0.5));
  bar(116, 43, 40, 2.2, 9, predawn ? '#33496a' : body, warm(0.85));
  bar(66, 45, 34, 1.8, 11, predawn ? '#33496a' : body, warm(0.75));
}

function hills(p: Sheet, look: Look): void {
  const c = lit(look), w = dawn(look);
  const low = HORIZON + Y;
  for (let x = 0; x < W; x++) {
    const s = x - X;
    const top = Math.round(farHill(s)) + Y;
    for (let y = top; y < low; y++) {
      // Mist lies in the valley: the foot of the far range is paler.
      const v = (y - top) / Math.max(1, low - top);
      p.px(x, y, dots(x, y, Math.max(0, v - 0.6) * 1.1) ? mix(c.far[1]!, c.mist, 0.35) : c.far[0]!);
    }
    const reach = Math.abs(s - DIP) / (18 + w * 15);
    if (top < low - 1) p.px(x, top, w > 0 && reach < 1 && dots(x, top, 1.5 - reach * 1.3) ? WARM[Math.max(1, Math.round(w * (1.1 - reach)))]! : c.far[1]!);
  }
  for (let x = 0; x < W; x++) {
    const top = Math.round(nearHill(x - X)) + Y;
    for (let y = top; y < low; y++) p.px(x, y, y > low - 3 && dots(x, y, 0.4) ? c.near[1]! : c.near[0]!);
    // A ragged line of firs, thinning out towards the dip.
    if (top < low - 5 && hash(x, 2, 45) < 0.42) { const h = 1 + Math.floor(hash(x, 3, 45) * 3); p.rect(x, top - h, 1, h, c.near[0]!); if (h > 2) { p.px(x - 1, top - 1, c.near[0]!); p.px(x + 1, top - 1, c.near[0]!); } }
  }
}

/** The water: a mirror of what stands over it, going dark towards us, with a road of light under the dip. */
function water(p: Sheet, f: number, look: Look): void {
  const c = lit(look), w = dawn(look);
  const low = HORIZON + Y;
  for (let y = low; y < H; y++) {
    const v = (y - low) / (H - low);
    for (let x = 0; x < W; x++) p.px(x, y, along(c.water, v * 1.02 + (noise(x, y * 4, 38, 23) - 0.5) * 0.1, x, y, 0.38));
  }
  // The hills upside down, broken into level bars that lie closer together near the shore.
  for (let y = low; y < low + 25; y++) {
    const d = y - low;
    const shift = Math.round(Math.sin(d * 1.7 + (f / 3) * Math.PI * 2) * Math.min(3, d * 0.16));
    for (let x = 0; x < W; x++) {
      const s = x - X + shift;
      const near = low - 1 - (Math.round(nearHill(s)) + Y), far = low - 1 - (Math.round(farHill(s)) + Y);
      const gap = d > 3 && hash(Math.floor((x + d * 3) / 9), y, 31 + f) < d * 0.032;
      if (gap) continue;
      if (d < near * 1.5 && near > 0) p.px(x, y, mix(c.near[0]!, c.water[2]!, 0.28));
      else if (d < far * 1.25) p.px(x, y, mix(c.far[0]!, c.water[2]!, 0.35));
    }
  }
  p.rect(0, low, W, 1, mix(c.mist, c.glint[0]!, 0.5));
  // The road of light. (When the sky is torn there is only one light, and it is not the sun's.)
  if (look.state !== 'breach') for (let y = low + 1; y < H - 14; y++) {
    const v = (y - low) / (H - low);
    if (y > low + 6 && (y - low) % (1 + Math.floor(v * 3.6)) !== 0) continue;
    const wide = 5 + v * 26;
    const n = 2 + Math.floor(v * 2.4);
    for (let i = 0; i < n; i++) {
      const at = (hash(i, y, 61) - 0.5) * 2 * wide * (0.5 + 0.5 * hash(i, y, 62));
      const len = (1.5 + v * 11 * hash(i, y, 63)) * (0.7 + 0.45 * Math.sin((f / 3 + hash(i, y, 64)) * Math.PI * 2));
      if (len < 1) continue;
      const bright = Math.abs(at) < wide * 0.45 && v < 0.55;
      if (look.line !== false && w > 0 && Math.abs(y - Y - LINE_Y) < 6) continue;
      const col = w > 0 && bright && Math.abs(at) < wide * 0.3 ? WARM[Math.max(1, w - (v > 0.25 ? 1 : 0))]! : bright && c !== LIGHT.predawn ? c.glint[1]! : c === LIGHT.predawn && !bright ? c.water[1]! : c.glint[0]!;
      p.rect(Math.round(X + DIP + at - len / 2), y, Math.max(1, Math.round(len)), 1, col);
    }
  }
  // A few quiet strokes elsewhere, so that the rest is water and not cloth.
  for (let y = low + 9; y < H - 6; y += 3) {
    const v = (y - low) / (H - low);
    for (let i = 0; i < 2; i++) {
      // (The morning lies stiller than the rest.)
      if (look.state === 'day' && y > low + 27 && y < low + 60 && (y + i) % 3 === 0) continue;
      const x = hash(i, y, 81) * W, len = (6 + v * 16 * hash(i, y, 82)) * (0.7 + 0.4 * Math.sin((f / 3 + hash(i, y, 83)) * Math.PI * 2));
      p.rect(Math.round(x - len / 2), y, Math.round(len), 1, hash(i, y, 84) < 0.45 ? c.water[Math.max(0, Math.floor(v * 7) - 1)]! : c.deep);
    }
  }
}

function spit(p: Sheet, look: Look): void {
  const c = lit(look), g = c.shingle ?? c.land;
  const y = SPIT.y + Y, tip = SPIT.x + X;
  // A thin tongue of shingle from the right, its shadow in the water, a few reeds near the shore end.
  for (let x = tip; x < W; x++) {
    const u = (x - tip) / (W - tip);
    const up = Math.round(u ** 0.7 * 6 + noise(x, 1, 7, 91) * 1.4), dn = Math.round(Math.min(2, u * 14) + u * 2.5);
    p.rect(x, y - up, 1, up + dn, g[1]!);
    p.px(x, y - up, u < 0.05 ? g[2]! : hash(x, 4, 91) < 0.7 ? c.edge : g[2]!);
    if (hash(x, 5, 91) < 0.35) p.px(x, y - up + 2, g[2]!);
    for (let k = 0; k < 3; k++) if (dots(x, y + dn + k, 0.7 - k * 0.22)) p.px(x, y + dn + k, g[0]!);
  }
  // Reeds in two clumps at the shore end, all leaning the way the night wind left them.
  for (let i = 0; i < 15; i++) {
    const clump = i % 3 === 0 ? 0 : 1, n = Math.floor(i / 3) * (clump ? 2 : 1) + (clump ? i % 3 - 1 : 0);
    const x = clump ? W - 32 + n * 3.1 + hash(i, 1, 93) * 1.5 : W - 56 + n * 3 + hash(i, 1, 93), u = Math.max(0, (x - tip) / (W - tip));
    const h = (clump ? 17 : 10) * (0.55 + 0.45 * hash(i, 2, 93)), foot = y - Math.round(u ** 0.7 * 6);
    const b = 1.5 + h * 0.28, col = i % 4 === 0 && c.shingle ? c.land[1]! : c.land[0]!;
    p.curve([x, foot + 1, x + b * 0.2, foot - h * 0.55, x + b, foot - h], col);
    if (i % 5 === 1) p.rect(Math.round(x + b * 0.8) - 1, Math.round(foot - h) + 1, 2, 3, c.land[0]!);
  }
}

/** The moored boat, bow to the right, a rod left in it. The outline is the picture: it must read as one dark shape. */
function boat(p: Sheet, look: Look): void {
  const c = lit(look);
  const o = (x: number): number => x + X, u = (y: number): number => y + Y;
  // Its image in the water first.
  for (const [x0, x1, y] of [[21, 53, 107], [23, 51, 108], [25, 47, 110], [28, 42, 112], [30, 37, 114]] as const) p.rect(o(x0), u(y), x1 - x0, 1, c.boat[0]!);
  const hull = [15, 92, 18, 101, 23, 107, 49, 107, 56, 100, 61, 89.5, 50, 94, 36, 95.5, 24, 94];
  p.poly(hull.map((v, i) => (i % 2 ? u(v) : o(v))), c.boat[1]!);
  // The inside, seen over the near side: darkest.
  p.poly([17, 92.5, 24, 95, 36, 96.3, 50, 94.8, 58, 91.5, 50, 92, 36, 93, 24, 92.3].map((v, i) => (i % 2 ? u(v) : o(v))), c.boat[0]!);
  // Thwarts, planks, and the line of light along the rail.
  p.poly([28, 93.5, 32, 93.5, 32, 95.5, 28, 95.5].map((v, i) => (i % 2 ? u(v) : o(v))), c.boat[2]!);
  p.poly([42, 93, 46, 93, 46, 95.3, 42, 95.3].map((v, i) => (i % 2 ? u(v) : o(v))), c.boat[2]!);
  p.curve([o(16), u(93), o(24), u(95), o(36), u(96), o(50), u(94), o(61), u(89)], c.boat[3]!);
  p.curve([o(44), u(95), o(52), u(93.4), o(61), u(89)], c.edge);
  // Under the torn sky the whole rail is one line of its light.
  if (look.state === 'breach') { p.curve([o(16), u(93), o(24), u(95), o(36), u(96), o(50), u(94), o(61), u(89)], '#9a5edb'); p.curve([o(34), u(96), o(50), u(94), o(61), u(89)], c.edge); }
  p.curve([o(19), u(99), o(28), u(100.5), o(40), u(100.8), o(52), u(98.5), o(57), u(95.5)], c.boat[2]!);
  p.curve([o(23), u(104), o(32), u(104.4), o(44), u(104.2), o(52), u(102.5)], c.boat[0]!);
  p.rect(o(60), u(88), 2, 3, c.boat[1]!);
  // The rod leans out over the stern, thin against the water, and its line hangs straight.
  p.curve([o(35), u(94), o(26), u(80), o(13), u(65)], c.boat[1]!);
  p.curve([o(36), u(94), o(27), u(80), o(20), u(72)], c.boat[2]!);
  p.rect(o(33), u(90), 2, 3, c.boat[0]!);
}

/** The bank we stand on: grass, the mooring post, the rope. */
function bank(p: Sheet, f: number, look: Look): void {
  const c = lit(look);
  const top = (x: number): number => 131 + Math.sin(x * 0.045 + 2.2) * 3 - Math.max(0, (34 - x) * 0.09) + Math.max(0, (x - 120) * 0.03);
  for (let x = 0; x < W; x++) p.rect(x, Math.round(top(x - X)) + Y, 1, H, c.land[0]!);
  // (The blades stand still at the foot and lean at the tip.)
  const blade = (i: number, col: string, tall: number, seed: number): void => {
    const x = hash(i, 1, seed) * W, clump = noise(x, 1, 15, seed + 2);
    const h = tall * (0.25 + 0.75 * clump) * (0.6 + 0.4 * hash(i, 2, seed)), b = (hash(i, 3, seed) - 0.35) * 7 + (f - 1) * h * 0.05;
    const y = top(x - X) + Y + 2;
    p.stroke([x, y, x + b * 0.25, y - h * 0.55, x + b, y - h], [2, 1.4, 0.4], col);
  };
  for (let i = 0; i < 150; i++) if (noise(hash(i, 1, 101) * W, 5, 22, 7) > 0.52) blade(i, c.land[2]!, 17, 101);
  for (let i = 0; i < 190; i++) blade(i, i % 3 ? c.land[1]! : c.land[0]!, 14, 103);
  for (let x = 0; x < W; x++) p.rect(x, Math.round(top(x - X)) + Y + 3, 1, H, c.land[0]!);
  // The post.
  const px = X + 72, w = c.post ?? [c.land[0]!, c.boat[2]!, c.edge];
  p.rect(px, Y + 106, 6, 30, w[0]!);
  p.rect(px, Y + 106, 1, 26, w[1]!);
  p.rect(px, Y + 105, 6, 1, w[2]!);
  p.rect(px - 1, Y + 110, 8, 1, w[1]!);
  p.rect(px - 1, Y + 112, 8, 1, w[0]!);
  for (let x = px - 1; x < px + 7; x++) p.rect(x, Math.round(top(x - X)) + Y + 2, 1, H, c.land[0]!);
  for (let i = 0; i < 9; i++) p.stroke([px - 3 + i * 1.4, Y + 133, px - 4 + i * 1.6, Y + 128, px - 6 + i * 2 + (f - 1) * 0.6, Y + 123 - hash(i, 9, 3) * 5], [1.8, 1.2, 0.3], c.land[0]!);
}

/** Mist lying on the far water: a strip that goes round, broken into long rags. */
function mist(p: Sheet, look: Look): void {
  const c = lit(look);
  for (let x = 0; x < p.w; x++) for (let y = 0; y < p.h; y++) {
    const loop = Math.min(1, x / 40, (p.w - 1 - x) / 40);
    // Flat rags, thickest along the waterline, each row torn at a place of its own.
    const v = noise(x + y * 7, y * 9, 34, 51) * loop - Math.abs(y - p.h * 0.6) / p.h * 1.15;
    if (v > 0.22 && dots(x, y, Math.min(0.8, (v - 0.22) * 4))) p.px(x, y, v > 0.55 ? mix(c.mist, c.edge, 0.25) : c.mist);
  }
}

const strongest = (e: { look: Look; since(k: string): number }): number => (e.look.line === true ? between(e.since('line'), 0, 0.25) : e.since('line') < 1e5 ? 1 - between(e.since('line'), 0, 0.5) : 0);

// ---------------------------------------------------------- the breach
/** Where it always stands: on the tip of the shingle, in the place that was left empty. */
export const BREACH_AT = { x: 100, y: 20, w: 25, h: 57 };
/** `crack` 1 to 3 runs down the sky in jerks; `open` tears it wide and the violet spreads from its foot. State `breach` is all of it, done. */
const torn = (e: Env): boolean => e.look.state === 'breach' || e.look.open === true;
const tornFor = (e: Env): number => (e.look.state === 'breach' ? 99 : e.look.open === true ? Math.min(99, e.since('open')) : -1);
/** The same layer again in violet, seen inside an oval that runs outward over sky, water and grass alike. */
const violet = (l: Layer): Layer => ({
  ...l, name: `${l.name}_v`,
  paint: (p, f, k) => l.paint(p, f, { ...k, state: 'breach' }),
  show: (e) => e.look.open === true,
  mask: (e) => { const t = tornFor(e); if (t > 1.3) return null; const r = between(t, 0.02, 1.05); return oval(113, 74, 8 + r * 165, 5 + r * 128); },
  soft: 5,
});
/** (A mask that is null hides the layer; once the violet has arrived everywhere the plain twin takes over.) */
const settled = (l: Layer): Layer => ({ ...violet(l), name: `${l.name}_w`, mask: undefined, soft: 0, show: (e) => e.look.open === true && tornFor(e) > 1.3 });
const both = (l: Layer): (Layer | LiveLayer)[] => [l, violet(l), settled(l)];
const pulled = (e: Env): number => { const t = tornFor(e); return t < 0 || t > 50 ? 0 : -3 * between(t, 0.5, 1.5); };

/** How far down it has come after each jerk; and the side cracks: from which jerk on, where, which way, how long. */
const CRACKED = [0, 0.36, 0.67, 1] as const;
const BRANCHES = [[1, 112, 29, -0.85, 0.75, 10], [2, 118, 36, 0.75, 0.9, 13], [3, 108, 62, -0.95, 0.6, 9]] as const;
/** To the right of the crack the sky has slipped: the picture itself is broken. */
const slipped = (l: Layer): Layer => ({
  ...l, name: `${l.name}_slip`, show: (e) => Number(e.look.crack ?? 0) > 0 && !torn(e),
  move: (e) => [0, stage(Number(e.look.crack ?? 0), 1, 3)],
  mask: (e) => {
    const pts = crackPoints(BREACH_AT, CRACKED[Math.min(3, Number(e.look.crack ?? 0))]!), row = new Map(pts.map(([x, y]) => [y, x] as const)), dx = Math.round(3 * e.k), foot = pts[pts.length - 1]![1];
    return (y) => (y > foot || y > HORIZON ? null : [(row.get(y) ?? row.get(pts[0]![1])!) + dx, 160]);
  },
});

const BREACH_LAYERS: readonly (Layer | LiveLayer)[] = [
  {
    // Birds go up from the hills at the first crack, all one way.
    name: 'birds', show: (e) => Number(e.look.crack ?? 0) > 0 || e.look.open === true,
    live: (b, e) => {
      const from = Math.max(0, e.t - Number(e.look.birds ?? 1.5));
      for (let i = 0; i < 9; i++) {
        const x = 78 + hash(i, 1, 5) * 24 - from * (17 + hash(i, 2, 5) * 9), y = 43 - from * (5 + hash(i, 3, 5) * 4) + hash(i, 4, 5) * 6;
        if (from <= 0 || y < 3) continue;
        const up = Math.floor(e.loop * (e.calm ? 3 : 7) + i * 0.6) % 2 === 0, c = tornFor(e) > 0.5 ? '#120a20' : '#2f4a52';
        b.px(x, y, c); b.px(x - 1, y - (up ? 1 : 0), c); b.px(x + 1, y - (up ? 1 : 0), c);
        if (i % 3 === 0) { b.px(x - 2, y - (up ? 2 : -1), c); b.px(x + 2, y - (up ? 2 : -1), c); }
      }
    },
  },
  {
    name: 'crack', push: [3, 0], show: (e) => Number(e.look.crack ?? 0) > 0 || torn(e),
    live: (b, e) => {
      const open = torn(e), n = open ? 3 : Math.min(3, Number(e.look.crack)), pts = crackPoints(BREACH_AT, CRACKED[n]!), old = crackPoints(BREACH_AT, CRACKED[n - 1]!).length;
      const fresh = !open && !e.calm && e.since('crack') < 0.05;
      const last = pts.length - 1;
      pts.forEach(([x, y], i) => {
        // (Once it is open only the tail above it is left.)
        if (open && y > BREACH_AT.y) return;
        if (fresh && i >= old) { b.rect(x - 1, y, 3, 1, '#ffffff'); return; }
        // It thins out upward: dark, no light on it, one row in two at the very end.
        if (open) { if (i > 3 || i % 2) b.rect(x, y, 1, 1, i < 5 ? '#4b2a78' : i < 9 ? '#8b4fc9' : '#e0b4ff'); return; }
        const thick = i < 7 || (n < 3 && last - i < 5) ? 1 : i > 16 && i < last - 8 ? 3 : 2;
        b.rect(x - (thick >> 1), y, thick, 1, '#120a20'); b.rect(x + thick - (thick >> 1), y, 1, 1, '#f4e8ff');
      });
      if (open) return;
      // Fine side cracks, away and down from the corners.
      for (const [need, x, y, dx, dy, len] of BRANCHES) if (n >= need) for (let i = 0; i < len; i++) { const bend = i > len * 0.55 ? 1 : 0; b.rect(x + Math.round(i * dx) + bend * Math.sign(dx), y + Math.round(i * dy), 1, 1, fresh && n === need ? '#ffffff' : '#231338'); }
      // From the second jerk on, the water has it too.
      if (n > 1) for (let i = 0; i < n * 3; i++) b.rect(112 - i * 0.4 + Math.sin(e.loop * 3 + i * 1.3) * 1.2, 81 + i * 2, i % 3 === 1 ? 3 : 2, 1, i < 3 ? '#c77dff' : '#8b4fc9');
    },
  },
  { name: 'tear', push: [3, 0], by: [], frames: 4, frame: (e) => stage(tornFor(e), 0.07, 0.14, 0.24), show: torn, paint: (p, f) => paintBreach(p, { x: BREACH_AT.x + X, y: BREACH_AT.y + Y, w: BREACH_AT.w, h: BREACH_AT.h }, [0.35, 0.65, 1.12, 1][f]!) },
  { name: 'specks', push: [3, 0], show: (e) => tornFor(e) > 0.5, live: (b, e) => breachSpecks(b, e, BREACH_AT, 7) },
  {
    // Its image in the water, and the water running away from its foot.
    name: 'tear_light', push: [3, 0], show: (e) => tornFor(e) > 0.12,
    live: (b, e) => {
      const t = tornFor(e), full = between(t, 0.12, 0.6);
      const sway = (y: number): number => Math.round(Math.sin(e.loop * 2.2 + y * 0.7) * (1 + (y - 80) * 0.03));
      for (let y = 80; y < 80 + full * 44; y += y > 100 ? 3 : 2) {
        const v = (y - 80) / 44, w = (15 - v * 6) * (0.55 + 0.45 * hash(y, 2, 9));
        b.rect(113 - w / 2 + sway(y) - v * 3, y, w, 1, v < 0.3 ? '#c77dff' : v < 0.65 ? '#8b4fc9' : '#5d3591');
        if (v < 0.5) b.rect(113 - w * 0.2 + sway(y), y, w * 0.4, 1, '#f4e8ff');
      }
      for (let i = 0; i < 4; i++) {
        const k = (t - 0.2 - i * 0.45) / 2.2;
        if (k <= 0 || k >= 1) continue;
        const rx = 8 + k * 120, ry = 2 + k * 42;
        for (let a = 0.12; a < Math.PI; a += 0.14) if (hash(Math.round(a * 50), i, 6) > k * 0.7) b.rect(113 + Math.cos(a) * rx - 2, 78 + Math.sin(a) * ry, 3 + k * 4, 1, k < 0.45 ? '#c77dff' : '#8b4fc9');
      }
    },
  },
];

const LAKE_LAYERS: readonly (Layer | LiveLayer)[] = [
    { name: 'sky', paint: (p, _f, k) => sky(p, k), by: ['state', 'dawn'], push: [1, 0] },
    { name: 'stars', paint: (p, _f, k) => stars(p, k), by: ['state', 'dawn'], push: [1, 0], show: (e) => (e.look.state ?? 'predawn') === 'predawn' },
    { name: 'clouds', paint: (p, _f, k) => clouds(p, k), by: ['state', 'dawn'], push: [3, 0] },
    { name: 'hills', paint: (p, _f, k) => hills(p, k), by: ['state', 'dawn'], push: [2, 0] },
    { name: 'water', paint: water, by: ['state', 'dawn', 'line'], frames: 3, fps: 2.2, push: [2, 0] },
    { name: 'mist', size: [320, 9], at: [0, HORIZON - 5], paint: (p, _f, k) => mist(p, k), wrap: true, drift: [-2.5, 0] },
    { name: 'spit', paint: (p, _f, k) => spit(p, k), push: [3, 0] },
    {
      // The violet line on the water at the tip of the spit, with nothing in the sky above it to throw it there.
      name: 'hairline', push: [3, 0],
      live: (b, e) => {
        const v = strongest(e);
        if (v <= 0) return;
        // One row, alone on dark water. It trembles at its ends.
        const x = SPIT.x + 3, y = LINE_Y, half = Math.round(9 * v), a = e.calm ? 0 : Math.round(Math.sin(e.loop * 9) * 1.2), z = e.calm ? 0 : Math.round(Math.sin(e.loop * 7 + 2) * 1.2);
        b.rect(x - half - a, y, half * 2 + a + z, 1, '#c77dff');
        if (half > 5) b.rect(x - 3, y, 6, 1, '#f4e8ff');
        b.rect(x - half * 0.6, y + 2, half * 1.2, 1, '#4b2a78');
      },
    },
    { name: 'boat', paint: (p, _f, k) => boat(p, k), push: [8, 0], move: (e) => [pulled(e), stage((e.loop * 0.42) % 1, 0.5)] },
    {
      // The rope hangs between the bow and the post, whatever the two are doing.
      name: 'rope',
      live: (b, e) => {
        const x0 = 61 + Math.round(8 * e.k + pulled(e)), y0 = 90 + stage((e.loop * 0.42) % 1, 0.5), x1 = 73 + Math.round(15 * e.k), y1 = 111;
        for (let x = x0; x <= x1; x++) {
          const u = (x - x0) / (x1 - x0), y = (v: number): number => Math.round(y0 + (y1 - y0) * Math.sqrt(v) + Math.sin(v * Math.PI) * (5 + pulled(e)));
          const top = y(u), next = y(Math.min(1, (x + 1 - x0) / (x1 - x0)));
          b.rect(x, Math.min(top, next), 1, Math.max(1, Math.abs(next - top)), (tornFor(e) > 0.7 ? LIGHT.breach! : lit(e.look)).boat[3]!);
        }
      },
    },
    { name: 'bank', paint: bank, frames: 3, fps: 1.6, order: [0, 1, 2, 1], push: [15, 0] },
  ];

const SCENERY = (): (Layer | LiveLayer)[] => LAKE_LAYERS.flatMap((l): (Layer | LiveLayer)[] => {
  if (!('paint' in l)) return [l];
  const list = both(l);
  return l.name === 'spit' ? [...list, ...BREACH_LAYERS] : l.name === 'clouds' ? [...list, slipped(LAKE_LAYERS[0] as Layer), slipped(l)] : list;
});

export const LAKE: Shot = {
  id: 'a1_lake',
  size: [W, H],
  ground: '#0f1830',
  layers: SCENERY(),
  states: { predawn: { state: 'predawn' }, first_light: { state: 'predawn', dawn: 3, line: true }, day: { state: 'day' }, crack: { state: 'day', crack: 3 }, breach: { state: 'breach' }, evening: { state: 'evening' } },
};

export const SHOTS: readonly Shot[] = [LAKE];
