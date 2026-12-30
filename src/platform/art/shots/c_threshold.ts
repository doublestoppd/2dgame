// C4, the threshold: one gateway, one camera, three moments long ago. `meeting`: two peoples swap a lamp and a cap.
// `shut`: the same place, later. `mending`: a man in a small cap, a chisel in his belt and a wand full of stones in his
// hand, has a foot over the sill when somebody takes his arm; then the doors go shut behind him. `candle`: the same
// doors two hundred years on, an old man in a blue hat before them, and what he does when they open; `hand` is the
// second half of that, after he has run.

import type { Look } from '../../../game/cinema/types';
import { along, dots, hash, INK, mix, noise, RAMPS, Sheet, type Ramp } from './kit';
import { between, circle, type Env, type Layer, type Shot } from './shot';
import { crag, cut, ring, wand } from './c_props';
import { child, grown, headSide, lord, type Dress, type Grown, type Lord } from './c_people';

const W = 176, H = 152, X = 8, Y = 4;
/** The ring on the screen: middle, outer radius, thickness. The threshold is its lowest inner point. */
const RING = { x: 82, y: 56, r: 43, t: 10 };
const SILL = 92;
type State = 'meeting' | 'shut' | 'mending' | 'dark' | 'candle' | 'open';
/** (`dark` is `mending` with the doors shut; `open` is `candle` with the light of the other side on the steps.) */
const stateOf = (k: Look): State => (k.state === 'hand' ? 'candle' : ['shut', 'mending', 'dark', 'candle', 'open'].includes(String(k.state)) ? k.state as State : 'meeting');
const old = (s: State): boolean => s === 'shut' || s === 'candle' || s === 'open';
const spills = (s: State): boolean => s === 'mending' || s === 'open';

interface Day { sky: Ramp; hill: Ramp; field: Ramp; stone: Ramp; notch: string; path: Ramp }
const NIGHT: Day = { sky: ['#0f1830', '#1a2744', '#2a3a58', '#435470', '#6b7488'], hill: ['#22324c', '#2b3c56', '#1a2740'], field: ['#122028', '#1c3036', '#2b4444', '#47605a'], stone: ['#1f2130', '#3b3e50', '#626576', '#9a9aa6'], notch: '#8f7468', path: ['#28343c', '#3a4850', '#526068'] };
const DUSK: Day = { sky: ['#232a4a', '#3a3c5e', '#5a4f70', '#8a6a78', '#c08a78'], hill: ['#3a4058', '#4a4c62', '#2c3450'], field: ['#1c2c30', '#28403c', '#3a564a', '#587058'], stone: ['#26262f', '#454754', '#6b6c7a', '#9c9aa2'], notch: '#5a5460', path: ['#34403c', '#465248', '#566252'] };
const DAY: Record<State, Day> = {
  meeting: { sky: ['#8cbcc6', '#abd0cb', '#cfe0c4', '#f0e4b4', '#fff2c8'], hill: ['#8fab92', '#a9bf98', '#7f9f78'], field: ['#4f7f4a', '#7ba552', '#a5c46e', '#d3d98e'], stone: ['#5e5349', '#96866c', '#cdbd98', '#f4e8c4'], notch: '#c08a5a', path: ['#a98a5c', '#d3b98a', '#ecd9a8'] },
  shut: { sky: ['#4a566a', '#5f6d7c', '#79868c', '#959d98', '#aeb0a2'], hill: ['#5f7070', '#6f7f78', '#54645f'], field: ['#2a4139', '#385343', '#4a644b', '#627759'], stone: ['#34343a', '#55575a', '#7b7d7a', '#a3a398'], notch: '#3c3a40', path: ['#4a5245', '#5b6450', '#6b745a'] },
  mending: NIGHT, dark: NIGHT, candle: DUSK, open: DUSK,
};

/** The lamp's light, only on stone that it can reach: the step, the foot of the doors, the ring beside it. Two steps, the outer one broken up. */
function glow(p: Sheet): void {
  p.map((x, y, c) => {
    if (c === INK || c === '#17181e') return undefined;
    const step = y >= SILL + Y, q = Math.hypot((x - 104) / (step ? 1.9 : 1), (y - (step ? 97 : 95)) * (step ? 1 : 0.8)), far = (x + y) & 1 ? 13 : 11.4;
    return q < 7 ? mix(c, '#ffcf80', 0.5) : q < far ? mix(c, '#d99a58', 0.3) : undefined;
  });
}
/** The light of the other world lies in one wedge on the steps and down the path. */
function spill(p: Sheet): void {
  p.map((x, y, c) => { if (y < SILL + Y) return undefined; const j = y - SILL - Y + (y > SILL + Y + 20 ? [0, 9, 13, 4][(x & 1) * 2 + (y & 1)]! : 0), k = j < 9 ? 0.55 : j < 19 ? 0.4 : j < 36 ? 0.26 : j < 50 ? 0.12 : 0; return k && Math.abs(x - 98 + j * 0.16) < 24 - j * 0.24 ? mix(c, '#f0b080', k) : undefined; });
}

function ours(p: Sheet, _f: number, look: Look): void {
  const s = stateOf(look), d = DAY[s];
  for (let y = 0; y < 86; y++) for (let x = 0; x < W; x++) p.px(x, y, along(d.sky, y / 84 + (noise(x, 1, 40, 7) - 0.5) * 0.12, x, y, 0.08));
  if (s === 'mending' || s === 'dark') for (let i = 0; i < 40; i++) p.px(hash(i, 1, 9) * W, hash(i, 2, 9) * 60, i % 5 ? '#6b7488' : '#e8ecf0');
  else { p.cloud(24, 30, 44, 12, [mix(d.sky[1]!, '#7d8fa0', 0.2), d.sky[2]!, d.sky[4]!], 4); p.cloud(158, 40, 52, 14, [mix(d.sky[1]!, '#7d8fa0', 0.2), d.sky[2]!, d.sky[4]!], 6); p.cloud(140, 14, 30, 7, [d.sky[1]!, d.sky[2]!, d.sky[4]!], 8); }
  // Hills; on ours stand the slim towers of the builders.
  for (let x = 0; x < W; x++) {
    const a = 70 - Math.sin(x * 0.03 + 0.6) * 8 - noise(x, 1, 20, 11) * 5, b = 79 - Math.sin(x * 0.045 + 2.4) * 5 - noise(x, 4, 14, 12) * 4;
    p.rect(x, a, 1, 90 - a, d.hill[0]!); p.px(x, a, d.hill[1]!); p.rect(x, b, 1, 92 - b, d.hill[2]!); p.px(x, b, mix(d.hill[2]!, d.sky[4]!, 0.3));
  }
  for (const [x, h, w, kind] of [[10, 36, 5, 0], [24, 22, 9, 1], [2, 17, 5, 2]] as const) {
    // One slim with a gallery, one broad under a dome, one low with a flat top.
    const c = mix(d.stone[2]!, d.hill[1]!, 0.35), e = mix(d.stone[1]!, d.hill[0]!, 0.35), foot = 76, top = foot - h, m = x + w / 2;
    p.rect(x, top, w, h, c); p.rect(x + w - 2, top, 2, h, e);
    if (kind === 0) { p.rect(x - 1, top + 5, w + 2, 2, c); p.poly([x, top, m, top - 9, x + w, top], c); p.poly([m, top - 9, x + w, top, m + 0.6, top], e); }
    else if (kind === 1) { p.ell(m, top, w * 0.62, 5, c); p.rect(m - 0.5, top - 8, 1, 4, e); p.rect(x - 1, top, w + 2, 1, e); p.rect(x + 3, foot - 7, 3, 7, e); }
    else for (let i = 0; i < 3; i++) p.rect(x - 1 + i * 3, top - 2, 2, 3, c);
    if (!old(s)) { p.rect(x + 1, top + 8, 1, 2, '#ffd68a'); p.rect(x + (kind === 1 ? 5 : 1), top + 14, 1, 2, '#ffd68a'); }
  }
  for (let y = 86; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, along(d.field, 0.92 - (y - 86) / 74 + (noise(x, y * 3, 34, 13) - 0.5) * 0.24, x, y, 0.06));
  for (let i = 0; i < 44; i++) { const x = hash(i, 1, 15) * W, y = 90 + hash(i, 2, 15) * 56, q = 2 + (y - 88) * 0.09; p.stroke([x, y, x + 1, y - q, x + 2, y - q * 1.6], [1.4, 1, 0.4], d.field[i % 3 ? 2 : 3]!); }
  // The path up to it, in two tones, worn by feet; or grown over from both sides.
  for (let y = 112; y < H; y++) {
    const j = y - 112, w = (old(s) ? 14 : 22) + j * 0.55, c = 90 - j * 0.42, l = Math.round(c - w + (noise(1, y, 5, 17) - 0.5) * 9), q = Math.round(c + w + (noise(2, y, 5, 18) - 0.5) * 9);
    for (let x = l; x < q; x++) p.px(x, y, x < l + 2 || x > q - 3 ? d.path[0]! : Math.abs(x - c + (noise(3, y, 6, 19) - 0.5) * 12) < w * 0.5 ? d.path[2]! : d.path[1]!);
  }
  if (!old(s)) for (const [x, y, w] of [[70, 122, 5], [98, 127, 6], [62, 137, 7], [90, 143, 6]] as const) { p.rect(x, y, w, 2, d.path[1]!); p.rect(x, y + 2, w, 1, d.path[0]!); }
  if (spills(s)) spill(p);
  if (s === 'meeting') for (let i = 0; i < 16; i++) { const x = hash(i, 5, 19) * W, y = 100 + hash(i, 6, 19) * 44; if (Math.abs(x - 80) < 30) continue; p.rect(x, y, 2, 2, i % 3 === 0 ? '#e0776a' : '#fff2c8'); p.px(x, y + 2, d.field[0]!); }
}

/** What is on the other side. */
function theirs(p: Sheet, _f: number, look: Look): void {
  const s = stateOf(look);
  if (s === 'shut') return;
  if (s !== 'meeting') {
    const cx = 111, cy = 50;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, along(['#171029', '#2a1d3e', '#443052', '#65487e'], (1 - Math.min(1, Math.hypot((x - cx) / 52, (y - cy) / 44))) * 1.05, x, y, 0.05));
    // Somebody has put a lamp out, on a pole before the houses.
    p.ell(cx + 0.5, cy + 0.5, 12, 11.4, '#7d5670'); p.ell(cx + 0.5, cy + 0.5, 8, 7.6, '#c07f5c');
    // What is left: three pieces, and nothing at all between them.
    const L = { top: ['#2a1d38', '#3a2848', '#4f3a60'], rock: ['#0f0a1a', '#1a1228', '#2c1f3c'], rim: '#e0a890' } as const;
    crag(p, 83, 101, 36, 1.8, 11, L, 21, 0.1); crag(p, 121, 135, 38, 1.4, 8, L, 24, -0.12); crag(p, 92, 126, 77, 2.6, 17, L, 22, 0.05);
    p.rect(cx, cy + 4, 1, 22, '#0f0a1a'); p.rect(cx - 3, cy - 4, 7, 9, '#0f0a1a'); p.poly([cx - 4, cy - 4, cx + 0.5, cy - 8, cx + 5, cy - 4], '#0f0a1a'); p.rect(cx - 2, cy - 3, 5, 7, '#ffd68a'); p.rect(cx - 1, cy - 2, 3, 5, '#fff8e0');
    for (const [x, h] of [[100, 7], [116, 9]] as const) { p.rect(x - 1, 75 - h, 6, h + 1, '#0f0a1a'); p.poly([x - 2.4, 75 - h, x + 2, 71 - h, x + 6.4, 75 - h], '#0f0a1a'); p.rect(x + 1, 71, 2, 2, '#ffd68a'); }
    p.line(80, 26, 76, 40, '#8f7bb8'); p.line(76, 40, 84, 49, '#8f7bb8'); p.line(76, 40, 66, 44, '#74538e');
    return;
  }
  // Whole: a blue and violet sky with two pale moons' worth of light, terraced hills, a river, their tall houses.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, along(['#4a4a92', '#6a62ac', '#8f82c4', '#bda8d8', '#e6cfe4'], (y - 10) / 58 + (noise(x, 1, 26, 23) - 0.5) * 0.1, x, y, 0.08));
  p.ell(78, 40, 5, 5, '#f4e8f4'); p.ell(79.5, 41, 3.4, 3.4, '#dccbe8');
  for (let x = 40; x < 140; x++) {
    const a = 60 - Math.sin(x * 0.07 + 1) * 7, b = 72 - Math.sin(x * 0.06 + 3.6) * 6, c = 84 + Math.sin(x * 0.08) * 2;
    p.rect(x, a, 1, 60, '#7a86ac'); p.px(x, a, '#a3b0c8'); p.rect(x, b, 1, 60, '#5f8f94'); p.px(x, b, '#9fd0c0'); if (Math.floor(b) % 3 === 0) p.px(x, b + 5, '#7fb4a8'); p.rect(x, c, 1, 60, '#4f7f7a'); p.px(x, c, '#8fd0b0');
  }
  // The river, one slow bend after another down to the threshold.
  p.stroke([92, 74, 97, 78, 90, 83, 88, 88, 93, 97], [1.6, 3, 4.4, 7, 12], '#8fc4d6'); p.stroke([92.6, 74, 97.4, 78, 91, 83, 89.4, 88, 94, 97], [0.4, 1.4, 2.2, 3.4, 6], '#c4e8ee');
  for (const [x, y, h] of [[62, 70, 17], [68, 71, 12], [114, 67, 20], [120, 69, 14], [106, 70, 10]] as const) { p.rect(x, y - h, 4, h, '#54508a'); p.rect(x, y - h, 1, h, '#8f86bc'); p.poly([x - 1, y - h, x + 2, y - h - 6, x + 5, y - h], '#3f3c72'); p.rect(x + 2, y - h + 4, 1, 2, '#fff2c8'); p.rect(x + 2, y - h + 9, 1, 2, '#fff2c8'); }
}

/** Two stone leaves, closed, with a seam that no light comes through; or only the one on the left (-1) or right (1). */
function leaves(p: Sheet, d: Day, cx: number, cy: number, side: -1 | 0 | 1): void {
  const [k, dk, m] = d.stone as [string, string, string], inner = RING.r - RING.t + 1;
  for (let y = -inner; y <= inner; y++) for (let x = -inner; x <= inner; x++) {
    if (Math.hypot(x + 0.5, y + 0.5) > inner || (side && (x < 0) !== (side < 0))) continue;
    const q = Math.hypot(x + 0.5, y + 0.5) / inner, band = Math.abs(q - 0.66) < 0.05;
    const tone = 1.3 - (x + y) / 80 + (noise(x + 50, y + 50, 6, 27) - 0.5) * 1.1;
    p.px(cx + x, cy + y, x === 0 || x === -1 ? '#17181e' : x === 1 || band ? k : tone > 1.9 ? m : tone > 0.7 ? dk : mix(dk, k, 0.6));
  }
}

function gate(p: Sheet, _f: number, look: Look): void {
  const s = stateOf(look), d = DAY[s], cx = RING.x + X, cy = RING.y + Y;
  const [k, dk, m, l] = d.stone as [string, string, string, string];
  if (s === 'shut') {
    leaves(p, d, cx, cy, 0);
    // One bar across both, in two brackets.
    p.rect(cx - 21, cy + 9, 42, 7, '#17181e'); p.rect(cx - 20, cy + 10, 40, 5, '#5b4a44'); p.rect(cx - 20, cy + 10, 40, 1, '#94806c'); p.rect(cx - 20, cy + 14, 40, 1, '#3a3032');
    for (const q of [-14, 10]) { p.rect(cx + q, cy + 7, 5, 11, '#17181e'); p.rect(cx + q + 1, cy + 8, 3, 9, m); p.rect(cx + q + 1, cy + 8, 1, 9, l); p.rect(cx + q + 1, cy + 12, 3, 1, k); }
  }
  // Two steps, wide and worn.
  const slab = (x: number, y: number, w: number, h: number): void => {
    p.rect(x - 1, y, w + 2, h + 1, INK); p.rect(x, y, w, h, dk);
    for (let i = 0; i < w; i++) { p.rect(x + i, y, 1, 4, hash(i >> 2, y, 29) < 0.2 ? m : l); p.px(x + i, y + 4, m); if (hash(Math.floor(i / 9), y, 30) < 0.5 && i % 9 === 0) p.rect(x + i, y + 4, 1, h - 4, k); }
    p.rect(x, y + h - 1, w, 1, k);
  };
  slab(cx - 50, SILL + Y + 9, 100, 10); 
  ring(p, cx, cy, RING.r, RING.t, d.stone, d.notch, 31);
  // (Its outline, and the shade of the ring on its own inner side.)
  for (let a = 0; a < 720; a++) { const q = (a / 720) * Math.PI * 2; for (const r of [RING.r + 0.4, RING.r - RING.t - 0.5]) p.px(Math.floor(cx + Math.cos(q) * r), Math.floor(cy + Math.sin(q) * r), r > 40 ? mix(k, INK, 0.6) : INK); }
  slab(cx - 36, SILL + Y, 72, 9);
  if (spills(s)) spill(p);
  if (old(s)) {
    // Ivy up the left side, grass out of every joint.
    const iv = ['#22382f', '#34523c', '#54754a'];
    for (let i = 0; i < 150; i++) {
      const u = hash(i, 1, 33) ** 1.5, a = Math.PI * (0.78 + u * 0.62), r = RING.r - 5 + (hash(i, 2, 33) - 0.5) * 15 * (1.15 - u);
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      p.ell(x, y, 2.6, 2.2, iv[0]!); p.ell(x - 0.3, y - 0.4, 2, 1.6, iv[1]!); if (i % 2) p.rect(x - 1, y - 1, 2, 1, iv[2]!);
    }
    if (s === 'shut') glow(p);
    // Weeds in four stands, with bare stone between them; those by the lamp have its light on their tips.
    for (const [n, [at, low, many]] of ([[-47, 1, 9], [-22, 0, 8], [32, 0, 7], [48, 1, 9]] as const).entries()) for (let i = 0; i < many; i++) {
      const x = cx + at + (hash(i, n, 35) - 0.5) * 13, y = SILL + Y + (low ? 20 : 10), h = 6 + hash(i, n, 36) * 8, q = hash(i, n, 37) < 0.5 ? -1 : 1, near = s === 'shut' && Math.abs(x - 106) < 16;
      p.stroke([x, y + 1, x + q, y - h * 0.6, x + q * 3, y - h], [1.9, 1.3, 0.5], d.field[1 + (i % 2)]!); if (near) p.rect(x + q * 2, y - h, 2, 2, '#e0b070');
    }
  }
}

// ----------------------------------------------------------------- people
const PALE: Dress = { cloth: ['#9a7f64', '#d3c0a0', '#f0e6cc'], belt: '#7a4f3a', skin: RAMPS.skin, hair: '#6b4226', human: true };
const COPPER: Dress = { cloth: ['#7a4f3a', '#c08a5a', '#e0b080'], belt: '#5b3a30', skin: RAMPS.skin, hair: '#402923', human: true };
const CAP: Ramp = ['#7a4f3a', '#c08a5a', '#e8b880'];
const TEAL: Dress = { cloth: ['#2f5a72', '#4a86a0', '#86bccb'], belt: '#e0c070', hair: '#1f1a2c' };
/** The lamp: a small house of blue metal with a warm flame in it, hung on a ring wide enough for a hand. Its foot is at y. */
function lamp(p: Sheet, x: number, y: number, f = 0): void {
  p.rect(x - 2, y - 13, 4, 1, '#54508a'); p.rect(x - 3, y - 12, 1, 3, '#54508a'); p.rect(x + 2, y - 12, 1, 3, '#54508a'); p.poly([x - 5, y - 6, x, y - 10, x + 5, y - 6], '#6a8fb0'); p.rect(x - 4, y - 7, 8, 1, '#a9cbdc');
  p.rect(x - 3, y - 6, 6, 6, '#f0a850'); p.rect(x - 2, y - 5, 4, 5, '#ffd68a'); p.rect(x - 1 + (f === 1 ? 1 : 0), y - (f === 2 ? 3 : 4), 2, f === 2 ? 2 : 3, '#fff8e0'); p.rect(x - 4, y - 1, 8, 2, '#54508a'); p.rect(x - 4, y - 6, 1, 6, '#3f3c72'); p.rect(x + 3, y - 6, 1, 6, '#3f3c72');
}
/** A fist round something. */
const fist = (p: Sheet, x: number, y: number, violet: boolean): void => { const k = violet ? RAMPS.violetSkin : RAMPS.skin; p.rect(x - 2, y - 1, 4, 3, k[2]!); p.rect(x - 2, y - 1, 3, 1, k[3]!); p.px(x + 1, y + 1, k[1]!); };
/** The cap in a hand, tipped so that one looks into it. */
const cap = (p: Sheet, x: number, y: number): void => {
  p.blob([x - 5, y - 1, x - 4.4, y - 6, x, y - 9, x + 4.4, y - 6, x + 5, y - 1], CAP[1]!); p.stroke([x - 1.6, y - 7, x + 1.6, y - 7], [1.6, 1.6], CAP[2]!);
  p.ell(x, y - 0.6, 6, 2.8, mix(CAP[0]!, INK, 0.25)); p.ell(x, y - 0.2, 4.6, 1.9, '#20161c'); p.stroke([x - 5, y - 2, x, y - 3.4, x + 5, y - 2], [1, 1, 1], CAP[2]!);
};
/** Lamplight from below on two chins: skin only. */
const underlit = (p: Sheet, x: number, y: number, skin: Ramp): void => p.map((a, b, c) => (skin.includes(c) && Math.hypot(a - x, b - y) < 15 ? mix(c, '#ffd68a', 0.34) : undefined));

type A2 = NonNullable<Grown['arms']>;
interface Draw { arms: A2; nod?: number; cap?: boolean; eye?: Grown['eye']; mouth?: Grown['mouth']; hold?: (p: Sheet) => void }
/** His drawings and hers. Sheet: 60 wide, feet at (30, 58). */
const HIS: readonly Draw[] = [
  { arms: [[4, -23, 6, -16], [2, -23, 5, -16]], nod: 1, cap: true },
  { arms: [[6, -23, 8, -17], [-1, -23, 0, -16]], nod: 0, cap: true },
  { arms: [[4, -23, 6, -16], [7.8, -30, 14, -38]], nod: -2, cap: true, mouth: 'smile', hold: (p) => { underlit(p, 46, 28, RAMPS.skin); fist(p, 43, 23, false); } },
  { arms: [[4, -23, 6, -16], [7, -22, 12, -24]], nod: 3, cap: true, eye: 'down', mouth: 'smile', hold: (p) => { lamp(p, 43, 48); fist(p, 43, 37, false); } },
  // The cap comes off: his elbow stands out in front of him.
  { arms: [[5, -20, 9, -19], [12, -33, 8, -44]], nod: -1, cap: true, hold: (p) => { lamp(p, 41, 53); fist(p, 41, 41, false); fist(p, 37, 17, false); } },
  { arms: [[4, -20, 8, -18], [9, -29, 16, -31]], nod: -3, cap: false, mouth: 'smile', hold: (p) => { lamp(p, 39, 54); fist(p, 39, 42, false); cap(p, 48, 29); fist(p, 45, 30, false); } },
  { arms: [[4, -23, 6, -16], [6, -21, 10, -21]], nod: -5, cap: false, mouth: 'smile', hold: (p) => { lamp(p, 41, 50); fist(p, 41, 39, false); } },
];
const HERS: readonly Draw[] = [
  { arms: [[6, -23, 9, -18], [4, -23, 9, -20]], nod: 2, hold: (p) => { lamp(p, 41, 48); fist(p, 41, 37, true); } },
  { arms: [[4, -23, 6, -16], [8, -30, 11.6, -35]], nod: 3, mouth: 'smile', hold: (p) => { underlit(p, 45, 28, RAMPS.violetSkin); lamp(p, 46, 37); fist(p, 42, 23, true); } },
  { arms: [[6, -23, 9, -18], [4, -22, 8, -17]], nod: 2, mouth: 'smile' },
  { arms: [[5, -23, 8, -17], [9, -30, 15, -33]], nod: 3, eye: 'wide', hold: (p) => { cap(p, 49, 27); fist(p, 46, 27, true); } },
  { arms: [[5, -23, 8, -17], [13, -36, 7, -47]], nod: 1, cap: true, eye: 'glad', mouth: 'smile', hold: (p) => fist(p, 37, 9, true) },
  { arms: [[6, -23, 9, -18], [4, -22, 8, -17]], nod: -2, cap: true, eye: 'glad', mouth: 'smile' },
  { arms: [[6, -23, 9, -18], [4, -22, 8, -17]], nod: 3, cap: true, eye: 'glad', mouth: 'smile' },
];
const T = { step: 2, out: 3.1, given: 3.8, off: 4.5, offer: 4.9, taken: 5.4, on: 5.8, nod: 6.7 };
const him = (e: Env): number => { const t = e.t; return t < T.step ? 0 : t < T.out ? Math.floor(t * 5) % 2 : t < T.given - 0.3 ? 0 : t < T.given ? 2 : t < T.off ? 3 : t < T.offer ? 4 : t < T.taken ? 5 : 6; };
const her = (e: Env): number => { const t = e.t; return t < T.out ? 0 : t < T.given ? 1 : t < T.taken ? 2 : t < T.on ? 3 : t < T.on + 0.4 ? 4 : t > T.nod && t < T.nod + 0.7 ? 6 : 5; };
const only = (...s: State[]) => (e: Env): boolean => s.includes(stateOf(e.look));

const person = (name: string, at: readonly [number, number], state: State, draw: (p: Sheet, f: number) => void, more: Partial<Layer> = {}): Layer => ({ name, size: [60, 62], at: [at[0] - 30, at[1] - 58], by: [], show: only(state), paint: draw, ...more });

/** An Aetherian who turns to tell his mother, she, and a child behind her skirt, who ends by coming out to wave. */
function family(p: Sheet, f: number): void {
  cut(p, (s) => grown(s, 17, 57, { dress: { ...COPPER, cap: ['#9a7f64', '#d3c0a0', '#f0e6cc'] }, k: 0.8, nod: f ? 1 : 3, mouth: 'smile' }), INK, f === 0, 17);
  const kid = (): void => cut(p, (s) => child(s, f === 2 ? 45 : 39, 61, 0.72, { hip: [0, -14], neck: [f === 2 ? 1 : 2, -25], legs: [[-2, -7, -2, 0], [2, -7, 2, 0]], arms: [[f === 2 ? 7 : 3, f === 2 ? -27 : -18, f === 2 ? 9 : 4, f === 2 ? -35 : -13], [-2, -18, -3, -12]], nod: -2, eye: 'wide', mouth: f === 2 ? 'smile' : 'o' }, { ...COPPER, patch: undefined as unknown as string }));
  if (f < 2) kid();
  cut(p, (s) => grown(s, 29, 60, { dress: { ...PALE, cloth: ['#5f7280', '#93a7ae', '#c9d6d4'], hair: '#8a8a8a' }, k: 0.78, bent: 3, nod: 1, shawl: '#c4786a', mouth: 'smile', eye: f ? 'glad' : 'open' }));
  if (f === 2) kid();
}
/** One of theirs, who has come through on small feet and stands on our step. */
function visitor(p: Sheet, f: number): void {
  cut(p, (s) => child(s, 20, 42, 0.78, { hip: [0, -14], neck: [0, -25], legs: [[-2, -7, -2, 0], [2, -7, 2, 0]], arms: [[-1, -18, 0, -12], f ? [9, -26, f === 1 ? 11 : 15, f === 1 ? -36 : -33] : [2, -18, 3, -12]], nod: f ? -2 : 2, eye: f ? 'glad' : 'open', mouth: f ? 'smile' : 'flat' }, { cloth: ['#8268b4', '#b09ad8', '#dccff0'], belt: '#4a4a92', hair: '#2b2040' }), INK, true, 20);
}

// Mending: a foot goes out over the sill; somebody comes up behind him, and it is taken back.
// (In between a look at what he has in his belt, from close up: `belt` to `led`.)
const M = { lift: 1.9, hand: 3.2, back: 3.8, belt: 4.5, led: 7.1, go: 7.2, shut: 8.1, closed: 9.3 };
const CLOAK: Dress = { cloth: ['#4a3a40', '#8d6f5c', '#c9a27c'], skin: ['#5e4a4c', '#8f6e60', '#c99a78', '#f0c9a0'], hair: '#5b4a44', human: true, belt: '#3a2a26', cap: ['#5b3a34', '#8f5a48', '#c98a68'] };
/** Tools of a man who cuts letters: a chisel stuck through the belt. */
const chisel = (p: Sheet, x: number, y: number): void => { p.stroke([x, y - 6, x + 1, y - 1], [3.4, 3.4], INK); p.stroke([x, y - 6, x + 1, y - 1], [1.8, 1.8], '#bd9a68'); p.stroke([x + 1, y, x + 3, y + 7], [3.4, 3], INK); p.stroke([x + 1, y, x + 3, y + 7], [1.6, 1.4], '#c8d0d8'); };
/** The same from close up: the front of his coat, the broad belt, and the chisel through it, white dust on all three. */
function belted(p: Sheet): void {
  const C = CLOAK.cloth as [string, string, string], w = p.w, h = p.h;
  p.rect(0, 0, w, h, C[1]);
  // Folds hang from the shoulder to the belt, and spread again under it.
  for (const [x, wd, tone] of [[-4, 26, '#6b5450'], [30, 9, '#a88468'], [48, 12, '#6b5450'], [96, 8, '#6b5450'], [124, 12, C[2]], [146, 9, '#6b5450'], [168, 14, C[0]]] as const) {
    p.stroke([x, -4, x + (88 - x) * 0.12, 34, x + (88 - x) * 0.2, 66], [wd, wd * 0.8, wd * 0.4], tone);
    p.stroke([x + (88 - x) * 0.2, 84, x + (88 - x) * 0.06, 120, x - (88 - x) * 0.1, h + 6], [wd * 0.4, wd * 0.9, wd * 1.2], tone);
  }
  p.poly([0, 0, 13, 0, 24, 70, 12, h, 0, h], C[0]);
  // The belt.
  p.poly([0, 66, w, 60, w, 82, 0, 88], INK); p.poly([0, 68, w, 62, w, 80, 0, 86], '#5b4034'); p.poly([0, 68, w, 62, w, 65, 0, 71], '#8a6450'); p.poly([0, 82, w, 76, w, 80, 0, 86], CLOAK.belt!);
  for (let x = 6; x < w; x += 9) { const y = Math.round(72 - (x / w) * 6); p.rect(x, y, 4, 1, '#c9a27c'); }
  // The chisel: a beech handle, its end beaten flat and split, an iron ring, a long blade with a bright edge.
  const at = (u: number, v: number): [number, number] => [62 + u * 0.88 - v * 0.47, 14 + u * 0.47 * 2 + v * 0.44];
  const bar = (u0: number, u1: number, a: number, b: number, c: string, grow = 0): void => { p.poly([...at(u0, -a), ...at(u1, -a - grow), ...at(u1, b + grow), ...at(u0, b)], c); };
  bar(-2, 38, 11, 11, INK); bar(36, 99, 8, 8, INK, 2.5);
  bar(0, 34, 8.4, 8.4, '#bd9a68'); bar(0, 34, 8.4, -3, '#e8cc98'); bar(0, 34, -4, 8.4, '#8f6a42');
  bar(-1, 4, 10, 10, '#d8bc8c'); bar(-1, 1, 10, 10, '#f4e2bc'); bar(8, 20, 0.6, 0.8, '#6f5030'); bar(14, 30, -3, 4, '#6f5030');
  bar(33, 38, 9.6, 9.6, '#565463'); bar(33, 38, 9.6, -5, '#a5a5b6');
  bar(39, 90, 5.4, 5.4, '#8fa0b0', 2.4); bar(39, 90, 5.4, -1.5, '#dfe9f2', 2.4); bar(39, 90, -3, 5.4, '#5c6c80', 2.4);
  bar(88, 97, 7.6, 7.6, '#f4fbff', 0.4); bar(88, 90, 7.6, 7.6, '#7a8a9c', 0);
  // The belt goes over the middle of it.
  p.poly([72, 61, 116, 58, 118, 82, 74, 85], INK); p.poly([73, 63, 115, 60, 117, 80, 75, 83], '#6b4c3c'); p.poly([73, 63, 115, 60, 115.5, 63, 73.5, 66], '#9c745c'); p.poly([75, 79, 117, 76, 117, 80, 75, 83], CLOAK.belt!);
  for (let x = 78; x < 114; x += 9) p.rect(x, Math.round(68 - (x - 78) * 0.07), 4, 1, '#e0bc94');
  // Dust of the stone he cuts.
  for (let i = 0; i < 90; i++) { const x = hash(i, 1, 57) * w, y = 40 + hash(i, 2, 57) * 110; if (hash(i, 3, 57) < 0.4 + (y - 40) / 220) p.rect(x, y, hash(i, 4, 57) < 0.3 ? 2 : 1, 1, i % 3 ? '#d8ccb8' : '#f4efe0'); }
  // The night at one side, the lamps behind the ring at the other.
  p.map((x, y, c) => (x < 34 && dots(x, y, (34 - x) / 40) ? mix(c, '#1d2b4a', 0.62) : x > 140 && dots(x, y, (x - 140) / 60) ? mix(c, '#ffd8a0', 0.5) : undefined));
}
const warmRim = (p: Sheet, left = false): void => p.map((x, y, c) => (c !== INK && p.get(x + (left ? -1 : 1), y) === INK && p.get(x + (left ? -2 : 2), y) == null ? mix(c, '#ffd8a0', 0.6) : undefined));
function mender(p: Sheet, f: number): void {
  // f 0: standing; 1: a foot out over the sill; 2: held, looking round; 3, 4: led away.
  const C = CLOAK.cloth as [string, string, string], K = CLOAK.skin as unknown as [string, string, string, string];
  const staff = (x: number, y: number, tx: number, ty: number): void => { wand(p, x, y, tx, ty, 2.6, 8); cut(p, (s) => s.ell(x + (tx - x) * 0.24, y + (ty - y) * 0.24, 2.4, 2, K[2])); };
  if (f === 1) {
    cut(p, (s) => {
      // All his weight is on the back foot; the other hangs over the sill, not put down.
      s.stroke([28, 42, 26, 50, 26, 57], [7, 6, 5], '#3a2c34'); s.poly([22, 55, 28, 55, 32, 57, 32, 59, 22, 59], '#33262a');
      s.stroke([32, 41, 43, 42, 47, 47], [7.4, 6.4, 5], '#4a3a40'); s.poly([43, 46, 48, 44.6, 55, 42, 56.6, 44, 47, 51, 43.6, 50.6], '#33262a'); s.stroke([45, 50.6, 48, 50, 56, 44.6], [1.2, 1.6, 1.2], '#a88468');
      s.poly([29, 25, 35, 25, 38, 31, 37, 40, 43, 44, 41, 48, 35, 46, 32, 51, 21, 57, 24, 42, 25, 31], C[1]); s.poly([29, 25, 31, 25, 28, 42, 27, 53, 21, 57, 24, 42, 25, 31], C[0]); s.poly([34, 26, 35, 25, 38, 31, 37, 40, 43, 44, 42, 46, 35, 41], C[2]);
      s.stroke([25, 40, 37, 39], [1.8, 1.8], CLOAK.belt!);
      headSide(s, 33, 25, 0.86, 1, CLOAK, 'open');
    });
    chisel(p, 29, 41); cut(p, (s) => s.stroke([33, 30, 38, 33, 43, 32], [5, 5, 4], C[2])); staff(41, 38, 52, 10);
  } else if (f === 0 || f === 2) {
    cut(p, (s) => grown(s, 30, 58, { dress: CLOAK, k: 1.02, nod: f ? -2 : 1, arms: [[6, -21, 12, -18], [5, -20, 10, -17]] }), INK, f === 2, 30);
    chisel(p, f ? 33 : 26, 41); cut(p, (s) => s.stroke(f ? [31, 30, 34, 38, 38, 44] : [33, 30, 37, 36, 42, 37], [5, 5, 4], C[2]));
    if (f) staff(36, 50, 45, 20); else staff(41, 44, 49, 14);
  } else {
    cut(p, (s) => {
      const b = f === 3 ? 0 : -1;
      for (const [leg, tone] of (f === 3 ? [[[29, 46, 25, 52, 21, 56], '#3a2c34'], [[31, 46, 37, 51, 38, 57], '#4a3a40']] : [[[31, 46, 33, 51, 31, 54], '#3a2c34'], [[29, 46, 30, 52, 29, 57], '#4a3a40']]) as [number[], string][]) { s.stroke(leg, [6, 5, 4.4], tone); const x = leg[4]!, y = leg[5]!; s.poly([x - 2, y - 1, x + 3, y - 1, x + 6, y + 1, x + 6, y + 2, x - 2, y + 2], '#33262a'); }
      s.poly([27, 25 + b, 33, 25 + b, 37.6, 30 + b, 37, 40, 38, 49, 24, 50 + (f === 3 ? 0 : 1), 24, 40, 24, 30 + b], C[1]); s.poly([27, 25 + b, 29, 25 + b, 27.4, 38, 28, 50, 24, 50, 24, 40, 24, 30 + b], C[0]); s.poly([34, 27 + b, 37.6, 30 + b, 37, 40, 38, 49, 36, 49, 35, 39], C[2]);
      s.stroke([24, 41 + b, 37, 40 + b], [1.8, 1.8], CLOAK.belt!); headSide(s, 35, 27 + b, 0.86, 5, CLOAK, 'down');
    });
    const b = f === 3 ? 0 : -1;
    chisel(p, 28, 42 + b); cut(p, (s) => s.stroke([31, 30 + b, 33, 36 + b, 36, 41 + b], [5, 4.6, 4], C[2])); staff(32, 40 + b, 50, 50 + b);
    const g = p.d.slice(); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) p.px(x, y, x < 60 ? g[y * p.w + 59 - x] ?? null : null);
  }
  warmRim(p);
}
/** One of the others, in a long pale coat: comes up, takes him by the arm, walks him off. */
function fetcher(p: Sheet, f: number): void {
  cut(p, (s) => grown(s, 30, 58, { dress: { ...COPPER, belt: '#7a4f3a' }, k: 1.02, nod: f === 1 ? 2 : 1, bent: f === 1 ? 2 : 0, arms: f === 1 ? [[7, -26, 13, -26], [8, -25, 16, -25]] : [[5, -23, 7, -17], [f === 3 ? -4 : 4, -23, f === 3 ? -11 : 7, f === 3 ? -20 : -17]] }), INK, f > 1, 30);
  warmRim(p);
}

// Candle: the doors slide apart and somebody very tall has to duck to get out.
const Q = { seam: 1.1, open: 1.6, wide: 3.1, out: 3.5, up: 4.5, hand: 5, drop: 5.2, run: 5.6, gone: 6.5, down: 8.6, turn: 9.2, leaf: 10 };
const later = (e: Env): number => e.t + (e.look.state === 'hand' ? 5.8 : 0);
const BLUE: Dress = { cloth: ['#28306a', '#3d4a8c', '#6a77b4'], belt: '#e0c070', skin: RAMPS.skin, hair: '#c8c8cc', human: true, beard: ['#92909a', '#bebdc0', '#f0f0ee'] };
/** The blue hat, its tip bent back. */
const hat = (p: Sheet, x: number, y: number): void => cut(p, (s) => { s.poly([x - 6, y, x - 3, y - 8, x - 4, y - 14, x - 9, y - 16, x - 2, y - 17, x + 3, y - 10, x + 7, y], '#3d4a8c'); s.poly([x - 6, y, x - 3, y - 8, x - 4, y - 14, x - 1, y - 14, x - 1, y], '#28306a'); s.rect(x - 6, y - 3, 14, 2, '#e0c070'); s.rect(x - 11, y - 1, 24, 2, '#5562a2'); s.rect(x - 11, y, 24, 1, '#28306a'); });
const taper = (p: Sheet, x: number, y: number, on: boolean): void => { p.rect(x - 2, y - 9, 5, 10, INK); p.rect(x - 1, y - 8, 3, 9, '#5a8ae0'); p.rect(x - 1, y - 8, 1, 9, '#9cc0ff'); if (on) { p.rect(x - 1, y - 12, 3, 4, '#ffb45a'); p.rect(x, y - 13, 1, 4, '#fff2c8'); } };
function oldMan(p: Sheet, f: number): void {
  // Drawn looking right, shown looking left. 0, 1: the wand to the doors, a flicker; 2: back on his heels; 3: hands up; 4, 5: running.
  if (f < 4) {
    const g: Grown = f < 2 ? { dress: BLUE, k: 0.86, bent: 1, arms: [[7, -24, 12, -26], [6, -22, 11, -21]] } : { dress: BLUE, k: 0.86, bent: -3, nod: -4, eye: 'wide', mouth: 'o', arms: f === 2 ? [[4, -28, 8, -34], [4, -24, 9, -26]] : [[5, -29, 10, -36], [4, -30, 7, -39]] };
    cut(p, (s) => grown(s, 30, 58, g)); hat(p, f < 2 ? 32 : 27, f < 2 ? 21 : 22);
    if (f < 2) { wand(p, 38, 38, 56, 25, 2.2, 0); taper(p, 42, 41, true); if (f) p.px(43, 26, '#ffd68a'); fist(p, 42, 41, false); } else if (f === 2) { wand(p, 34, 34, 42, 12, 2.2, 0); taper(p, 40, 36, true); fist(p, 40, 36, false); } else wand(p, 36, 30, 32, 8, 2.2, 0);
  } else {
    const b = f === 4 ? 0 : -2, c = BLUE.cloth;
    cut(p, (s) => {
      for (const l of f === 4 ? [[28, 46, 21, 49, 15, 47], [31, 46, 38, 49, 42, 56]] : [[29, 46, 27, 52, 22, 56], [30, 46, 34, 51, 30, 55]]) { s.stroke(l, [5, 4.4, 4], '#e8b88a'); s.poly([l[4]! - 1, l[5]! - 1, l[4]! + 5, l[5]!, l[4]! + 5, l[5]! + 3, l[4]! - 2, l[5]! + 3], '#5b4030'); }
      s.poly([30, 27 + b, 37, 28 + b, 39, 36 + b, 36, 48 + b, 18, 50 + b, 23, 40 + b, 26, 32 + b], c[1]!); s.poly([30, 27 + b, 32, 28 + b, 28, 40 + b, 25, 50 + b, 18, 50 + b, 23, 40 + b, 26, 32 + b], c[0]!); s.stroke([24, 41 + b, 38, 40 + b], [1.6, 1.6], '#e0c070');
      s.stroke([34, 31 + b, 41, 33 + b, 46, 28 + b], [4.6, 4.4, 4], c[2]!); s.ell(47, 27 + b, 2, 2, '#e8b88a'); headSide(s, 37, 28 + b, 0.8, 3, BLUE, 'wide', 'o');
    });
    wand(p, 24, 30 + b, 12, 12 + b, 2.2, 0); hat(p, 36, 20 + b);
  }
}
const TALL: readonly Lord[] = [
  { lean: 15, nod: 5, eye: 'down', arm: [8, -36, 14, -34] }, { lean: 7, nod: 3 }, { nod: 2, eye: 'down' }, { nod: 3, eye: 'down', lean: 3, arm: [10, -36, 21, -32], open: true },
  { nod: 1 }, { nod: -1, arm: [10, -38, 19, -42], back: true }, { nod: -1, arm: [10, -38, 20, -43], open: true, back: true },
];
const tallF = (t: number): number => (t < Q.up - 0.35 ? 0 : t < Q.up ? 1 : t < Q.hand ? 2 : t < Q.down ? 3 : t < Q.turn ? 4 : t < Q.leaf ? 5 : 6);
/** How far the doors stand open: 0 shut, 1 out of sight. */
const ajar = (e: Env): number => (stateOf(e.look) === 'candle' ? between(later(e), Q.open, Q.wide) : 1 - between(e.t, M.shut, M.closed));
/** The same ground a second time, for when the light on it comes or goes. */
const lit = (name: string, paint: Layer['paint']): Layer[] => [
  { name: `${name}_dark`, by: [], paint: (p, f) => paint(p, f, { state: 'dark' }), show: (e) => (stateOf(e.look) === 'mending' && e.t > M.shut ? between(e.t, M.shut, M.closed) : false) },
  { name: `${name}_open`, by: [], paint: (p, f) => paint(p, f, { state: 'open' }), show: (e) => (stateOf(e.look) === 'candle' && later(e) > Q.open ? between(later(e), Q.open + 0.2, Q.wide) : false) },
];
export const THRESHOLD: Shot = {
  id: 'c4_threshold', size: [W, H], ground: '#1d2b4a',
  layers: [
    { name: 'ours', paint: ours },
    ...lit('ours', ours),
    { name: 'theirs', paint: theirs, mask: () => circle(RING.x, RING.y, RING.r - RING.t + 1), show: (e) => stateOf(e.look) !== 'shut' && (stateOf(e.look) !== 'candle' || later(e) > Q.open), push: [2, 0] },
    { name: 'river', show: only('meeting'), live: (b, e) => { for (let i = 0; i < 3; i++) { const k = (e.loop * 0.16 + i / 3) % 1; b.rect([82, 88, 80][i]! + Math.sin(k * 6) * 2, 74 + k * 14, 3, 1, '#f4fbfa'); } } },
    { name: 'gate', paint: gate },
    ...lit('gate', gate),
    ...([-1, 1] as const).map((side): Layer => ({
      name: side < 0 ? 'leaf_l' : 'leaf_r', paint: (p, _f, look) => leaves(p, DAY[stateOf(look)], RING.x + X, RING.y + Y, side), mask: () => circle(RING.x, RING.y, RING.r - RING.t + 0.6),
      show: (e) => stateOf(e.look) === 'candle' || (stateOf(e.look) === 'mending' && e.t > M.shut), move: (e) => [Math.round(side * 34 * ajar(e)), 0],
    })),
    { name: 'seam', show: (e) => stateOf(e.look) === 'candle' && later(e) > Q.seam && later(e) < Q.wide, live: (b, e) => { const k = between(later(e), Q.seam, Q.seam + 0.35), w = Math.round(34 * ajar(e)); for (const x of [-1, 1]) b.rect(RING.x + x * w - 1, RING.y - 31 * k, 2, 62 * k, '#c77dff'); b.motes(18, 5, 0.9, (q, d) => ({ x: RING.x - 32 + d(1) * 64, y: 26 + d(2) * 16 + q * q * 56, color: d(3) < 0.5 ? '#8a8a98' : '#b8b4bc', size: d(4) < 0.4 ? 2 : 1 })); } },
    { name: 'family', size: [64, 68], at: [-4, 51], by: [], frames: 3, frame: (e) => (e.t < 3.2 ? 0 : e.t < 6.3 ? 1 : 2), paint: family, show: only('meeting') },
    person('woman', [104, 96], 'meeting', (p, f) => { const h = HERS[f]!; cut(p, (s) => { grown(s, 30, 58, { dress: h.cap ? { ...TEAL, cap: CAP, capK: 0.72 } : TEAL, k: 1.02, nod: h.nod ?? 0, eye: h.eye ?? 'open', mouth: h.mouth ?? 'flat', arms: h.arms }); h.hold?.(s); }, INK, true, 30); }, { frames: 7, frame: her, move: (e) => [Math.round(-6 * between(e.t, T.step, T.out)), 0] }),
    person('man', [52, 97], 'meeting', (p, f) => { const h = HIS[f]!; cut(p, (s) => { grown(s, 30, 58, { dress: h.cap ? { ...PALE, cap: CAP } : PALE, k: 0.86, nod: h.nod ?? 0, eye: h.eye ?? 'open', mouth: h.mouth ?? 'flat', arms: h.arms.map((a) => a.map((v) => v * 1.04)) as unknown as A2 }); h.hold?.(s); }); }, { frames: 7, frame: him, move: (e) => { const k = between(e.t, T.step, T.out); return [Math.round(12 * k), k > 0.05 && k < 0.95 ? -(Math.floor(e.t * 5) % 2) : 0]; } }),
    { name: 'visitor', size: [40, 46], at: [104, 59], by: [], frames: 3, frame: (e) => (e.t < 5.7 ? 0 : 1 + (Math.floor((e.t - 5.7) * 4) % 2)), paint: visitor, show: only('meeting') },
    {
      name: 'sway', size: [34, 34], at: [120, 88], by: [], frames: 3, fps: 1.6, order: [0, 1, 2, 1], show: only('shut'),
      paint: (p, f) => { const c = DAY.shut.field; for (let i = 0; i < 9; i++) { const x = 9 + hash(i, 4, 41) * 14, h = 14 + hash(i, 5, 41) * 12, q = (hash(i, 6, 41) - 0.4) * 6 + f * 1.4; p.stroke([x, 32, x + q * 0.3, 32 - h * 0.6, x + q, 32 - h], [2, 1.5, 0.6], c[1 + (i % 3)]!); if (i % 3 === 0) p.rect(x + q - 1, 30 - h, 2, 3, c[3]!); } },
    },
    { name: 'lamp', size: [16, 18], at: [88, 80], by: [], frames: 3, frame: (e) => (e.calm ? 0 : [0, 0, 1, 0, 2, 0, 0, 1][Math.floor(e.loop * 5) % 8]!), paint: (p, f) => cut(p, (s) => lamp(s, 8, 15, f)), show: only('shut') },
    person('mender', [66, 95], 'mending', mender, {
      size: [72, 62], frames: 5, frame: (e) => (e.t >= M.go ? 3 + (Math.floor((e.t - M.go) * 4) % 2) : e.t >= M.back ? 2 : e.t >= M.lift ? 1 : 0),
      move: (e) => { const t = Math.max(0, e.t - M.go); return [Math.round(-4 * between(e.t, M.back - 0.1, M.back + 0.2) - t * 38), Math.round(9 * between(t, 0.2, 0.34) + 9 * between(t, 0.62, 0.76))]; },
    }),
    person('fetcher', [44, 95], 'mending', fetcher, {
      frames: 4, frame: (e) => (e.t < M.hand ? 0 : e.t < M.go - 0.2 ? 1 : e.t < M.go + 0.2 ? 2 : 3), show: (e) => stateOf(e.look) === 'mending' && e.t > 2.2,
      move: (e) => { const t = Math.max(0, e.t - M.go), k = between(e.t, 2.2, M.hand); return [Math.round(-56 * (1 - k) - 4 * between(e.t, M.back - 0.1, M.back + 0.2) - t * 38), Math.round(18 * (1 - between(k, 0.35, 0.8)) + 9 * between(t, 0, 0.1) + 9 * between(t, 0.3, 0.42)) - (k > 0 && k < 1 ? Math.floor(e.t * 6) % 2 : 0)]; },
    }),
    {
      name: 'tall', size: [96, 96], at: [38, 0], by: [], frames: TALL.length, frame: (e) => tallF(later(e)), show: (e) => stateOf(e.look) === 'candle' && later(e) > Q.out,
      paint: (p, f) => cut(p, (s) => lord(s, 48, 92, 1, TALL[f]!), INK, f > 4, 48), mask: (e) => (later(e) < Q.up ? circle(RING.x, RING.y + 4, 44) : circle(80, 72, 200)),
      move: (e) => { const t = later(e); return [Math.round(-22 + 20 * between(t, Q.out, Q.up) - 12 * between(t, Q.turn, Q.turn + 0.5)), 4 + (t < Q.up && !e.calm ? Math.floor(t * 5) % 2 : 0)]; },
    },
    { name: 'leaf', show: (e) => stateOf(e.look) === 'candle' && later(e) > Q.leaf, live: (b, e) => { const y = Math.round(Math.sin(e.loop * 4) * 0.6); b.rect(46, 53 + y, 4, 3, '#7fa05c'); b.rect(47, 52 + y, 2, 1, '#a8c47a'); b.px(48, 56 + y, '#34523c'); } },
    { name: 'candlelight', show: (e) => stateOf(e.look) === 'candle' && later(e) < Q.drop, live: (b, e) => { const near = later(e) < Q.out + 0.2; b.pool(near ? 110 : 117, near ? 64 : 60, 15, '#d99a58', 0.45); } },
    person('old_man', [122, 98], 'candle', (p, f) => { const s = new Sheet(p.w, p.h); oldMan(s, f); p.lay(s, 0, 0, f < 4); }, {
      frames: 6, frame: (e) => { const t = later(e); return t < Q.out + 0.2 ? (Math.floor(e.loop * 5) % 5 === 0 ? 1 : 0) : t < Q.drop ? 2 : t < Q.run ? 3 : 4 + (Math.floor(t * 8) % 2); },
      show: (e) => stateOf(e.look) === 'candle' && later(e) < Q.gone, move: (e) => { const t = later(e); return [Math.round(5 * between(t, Q.out + 0.2, Q.out + 0.6) + Math.max(0, t - Q.run) * 72), Math.round(16 * between(t, Q.run, Q.run + 0.3))]; },
    }),
    { name: 'candle', show: (e) => stateOf(e.look) === 'candle', live: (b, e) => {
      const t = later(e); if (t < Q.drop) return;
      // It falls, rolls down one step and goes out.
      const k = Math.min(1, (t - Q.drop) / 0.4), r = between(t, Q.drop + 0.4, Q.drop + 1), y = 76 + k * k * 23 + r * 11, x = 117 - r * 9;
      if (k < 1) { b.rect(x - 1, y - 8, 3, 8, '#5a8ae0'); b.rect(x, y - 11, 1, 3, '#ffd68a'); } else { b.rect(x - 5, y - 1, 10, 4, INK); b.rect(x - 4, y, 8, 2, '#5a8ae0'); b.rect(x - 4, y, 8, 1, '#9cc0ff'); }
      if (r >= 1 && t < Q.drop + 3) b.motes(3, 9, 1.6, (q, d) => ({ x: x - 6 + Math.sin(q * 6 + d(1) * 6) * 1.5, y: y - q * 16, color: '#8a8a98' }));
    } },
    { name: 'front', frames: 2, fps: 1.2, paint: (p, f, look) => { const s = stateOf(look), d = DAY[s]; for (let i = 0; i < 38; i++) { const u = hash(i, 1, 51), x = u < 0.5 ? u * 66 - 6 : W + 6 - (u - 0.5) * 100, tall = (old(s) ? 24 : 15) * (0.5 + 0.5 * hash(i, 2, 51)); p.stroke([x, H, x + 1, H - tall * 0.6, x + 3 + f + hash(i, 3, 51) * 3, H - tall], [2.6, 2, 0.5], i % 3 ? mix(d.field[0]!, INK, 0.35) : d.field[0]!); } } },
    { name: 'motes', show: only('meeting', 'shut'), live: (b, e) => { const m = stateOf(e.look) === 'meeting'; b.motes(m ? 4 : 3, 53, 7, (k, d) => ({ x: d(1) * 160 + k * 14, y: 8 + d(2) * 30 - Math.sin(k * 6) * 5, color: m ? '#fff8e0' : '#a3a398' })); } },
    { name: 'belt', paint: belted, by: [], show: (e) => stateOf(e.look) === 'mending' && e.t >= M.belt && e.t < M.led, push: [-3, 1] },
  ],
  states: { meeting: { state: 'meeting' }, shut: { state: 'shut' }, mending: { state: 'mending' }, candle: { state: 'candle' }, hand: { state: 'hand' } },
};
export const SHOTS: readonly Shot[] = [THRESHOLD];
