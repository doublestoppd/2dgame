// The end of a dungeon: the stone, the seal it hangs in, the plate under it, the ring in the floor that leads out, and
// the light of the wand, which grows with every stone. (What they do: src/game/bossend.ts.)

import type { Facing } from '../../core/movement';
import { rim } from './creatures';
import { darken, hash, K, lighten, mix, Pix } from './draw';
import { OBJECTS } from './objects';

type Paint = (p: Pix, f: number) => void;
function def(id: string, frames: number, w: number, h: number, paint: Paint, outline = false, post?: Paint): void {
  OBJECTS[id] = { w, h, frames, paint: (p, f) => { paint(p, f); if (outline) rim(p); post?.(p, f); } };
}

/** The bands of each seal, in the colour of its dungeon. The chains are the violet of the gateways everywhere. */
export const SEAL_INK: Record<string, string> = {
  d01: '#a6d65c', d02: '#8fe6ff', d03: '#f08ad0', d04: '#f4e27a', d05: '#f2a648', d06: '#e6dcb8', d07: '#f4694a', d08: '#f2ecff',
};
const V = { l: '#f0c8ff', m: '#c77dff', d: '#7a3cb0', k: '#3b1a63' };

// ---------------------------------------------------------------- the stone
// 0 behind the seal: the same green, asleep; 1, 2 free: bright, breathing; 3 white; 4 waking, while the bands crack
def('aetherstone', 5, 16, 20, (p, f) => {
  const base = f === 0 ? '#4a8f7a' : f === 4 ? '#4cb394' : '#4fd8b0', l = lighten(base, f === 0 ? 0.28 : f === 4 ? 0.4 : 0.55), ll = f === 0 ? '#a9d4c2' : f === 4 ? '#c8f0de' : '#e8fff6', d = darken(base, 0.35), dd = darken(base, 0.55);
  if (f === 3) return p.poly([8, 1, 13, 7, 13, 11, 8, 19, 3, 11, 3, 7], '#ffffff');
  p.poly([8, 1, 13, 7, 13, 11, 8, 19, 3, 11, 3, 7], base);
  p.poly([8, 1, 8, 7, 3, 7], l); p.poly([8, 1, 13, 7, 8, 7], base);
  p.poly([3, 7, 8, 7, 8, 19, 3, 11], base); p.poly([8, 7, 13, 7, 13, 11, 8, 19], d); p.poly([10, 7, 13, 7, 13, 11, 9, 18], dd);
  p.rect(4, 7, 8, 1, l); p.rect(4, 8, 2, 3, l); p.rect(5, 5, 2, 2, ll); p.px(7, 3, ll); p.px(5, 8, ll);
}, true, (p, f) => {
  if (f !== 1 && f !== 2) return;
  // Four short rays, longer and shorter in turn.
  const n = f === 1 ? 2 : 1;
  for (let i = 0; i < n; i++) { p.px(1 - i, 9, '#8ff0d0'); p.px(14 + i, 9, '#8ff0d0'); }
  p.px(f === 1 ? 3 : 2, f === 1 ? 2 : 4, '#e8fff6'); p.px(f === 1 ? 13 : 12, f === 1 ? 15 : 2, '#e8fff6');
});

// ---------------------------------------------------------------- the plate it hangs over
// 0 dead, 1, 2 the seal is fed from it
def('sealplate', 3, 24, 12, (p, f) => {
  p.ell(12, 6.4, 11.5, 5.4, K); p.ell(12, 6, 10.5, 4.6, '#7f7b72'); p.ell(12, 5.6, 10, 4, '#99958b'); p.ell(12, 6, 7.6, 2.9, '#41434a'); p.ell(12, 6.3, 6.6, 2.2, f ? V.k : '#5d5a58');
  for (const [x, y] of [[3, 5], [7, 2], [16, 2], [20, 5], [7, 9], [16, 9]] as const) p.px(x, y, f === 0 ? '#41434a' : f === 1 ? V.m : V.l);
  if (f) { p.rect(9, 6, 6, 1, f === 1 ? V.d : V.m); p.rect(10, 7, 4, 1, V.d); }
  p.px(6, 4, '#c9bca1'); p.rect(8, 2, 3, 1, '#c9bca1');
});

// ---------------------------------------------------------------- the gateway in the wall
// A standing ring of eight stones, as in the picture of its closing (shots/c_drink.ts), full of violet light. In a side
// wall it is seen from the side, narrow. 0 empty; 1 to 4 open, its light moving; 5, 6, 7 the last of it runs out.
const ROOM_INK: Record<string, string> = { d01: '#3f6b4a', d02: '#2f6a92', d03: '#6a5a78', d04: '#7fa8bc', d05: '#a8824a', d06: '#4a5a50', d07: '#9a4a34', d08: '#6b5a94' };
function gateway(p: Pix, f: number, room: string, rx: number, ry: number, side: boolean): void {
  const cx = p.w / 2, cy = p.h / 2, tx = side ? 3.6 : 5.5, ty = 5, on = f >= 1 && f <= 4;
  const st = ['#2a2830', '#6b6760', '#a39c8f', '#ddd4c0'].map((c) => mix(c, room, 0.22));
  // (From the side the opening is seen a little past its near rim: it sits off the middle, towards the room.)
  const ix = side ? cx + 0.8 : cx, level = f >= 5 ? cy + ry * (f - 5) * 0.4 : -99;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, q = Math.hypot(dx, dy);
    if (q > 1) continue;
    const ux = (x + 0.5 - ix) / (rx - tx), uy = (y + 0.5 - cy) / (ry - ty), u = Math.hypot(ux, uy);
    if (u >= 1) {
      const a = Math.atan2(dy, dx), seam = Math.abs(((a / (Math.PI / 4) + 8.5) % 1) - 0.5);
      const face = -Math.cos(a - 0.9);
      p.px(x, y, q > 0.93 || seam < (side ? 0.07 : 0.05) ? K : (on || y > level + 8) && f > 0 && u < 1.32 ? V.m : face > 0.35 ? st[3]! : face > -0.45 ? st[2]! : st[1]!);
      continue;
    }
    if (!on && y + 0.5 < level) { p.px(x, y, u > 0.8 && f === 5 ? V.d : '#17121f'); continue; }
    if (f === 0) { p.px(x, y, ux + uy < -0.75 ? '#0e0b14' : '#17121f'); continue; }
    // Curtains of light that run down, white in the middle.
    const wave = Math.sin(x * 1.3 + Math.sin(y * 0.35 + f * 1.571) * 1.6) * 0.16 + ((hash(x, (y - f * 5 + 80) % 20, 91) - 0.5) * 0.2);
    const v = u + wave;
    p.px(x, y, !on && y < level + 1.5 ? '#ffffff' : v < 0.3 ? '#fbeeff' : v < 0.52 ? V.l : v < 0.8 ? V.m : v < 1.02 ? V.d : V.k);
  }
}
for (const [id, room] of Object.entries(ROOM_INK)) {
  def(`gateside:${id}`, 8, 20, 40, (p, f) => gateway(p, f, room, 9.5, 19.5, true));
  def(`gatefront:${id}`, 8, 44, 40, (p, f) => gateway(p, f, room, 21.5, 19.5, false));
}

// ---------------------------------------------------------------- the seal
// 48 x 44, the stone in the middle (24, 21). Three rings of light round it, one of them turning, and four chains.
const CX = 24, CY = 21;
function hoop(p: Pix, rx: number, ry: number, tilt: number, c: string, side: -1 | 1, thick = 1): void {
  const n = Math.ceil((rx + ry) * 5), ca = Math.cos(tilt), sa = Math.sin(tilt);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (Math.sin(a) * side < -0.02) continue;
    const u = Math.cos(a) * rx, v = Math.sin(a) * ry;
    p.rect(Math.round(CX + u * ca - v * sa) - (thick >> 1), Math.round(CY + u * sa + v * ca) - (thick >> 1), thick, thick, c);
  }
}
function chains(p: Pix, f: number, torn: number): void {
  for (const [i, x1, y1] of [[0, 3, 3], [1, 45, 3], [2, 2, 39], [3, 46, 39]] as const) {
    const x0 = CX + (x1 < CX ? -10 : 10), y0 = CY + (y1 < CY ? -9 : 11);
    const n = 6;
    for (let k = 0; k <= n; k++) {
      if (torn > 0 && hash(i, k, 77) < torn * 0.3) continue;
      const q = k / n, x = Math.round(x0 + (x1 - x0) * q), y = Math.round(y0 + (y1 - y0) * q + Math.sin(q * Math.PI) * 2);
      const on = (k + f) % 4 === 0;
      if (k % 2 === 0) { p.rect(x - 2, y - 1, 4, 3, V.k); p.rect(x - 1, y - 1, 3, 2, V.m); p.px(x, y, V.k); p.px(x - 1, y - 1, on ? '#ffffff' : V.l); }
      else { p.rect(x - 1, y - 1, 3, 3, V.k); p.rect(x, y - 1, 1, 2, on ? '#ffffff' : V.d); }
    }
    // The stud it is made fast to.
    p.rect(x1 - 2, y1 - 2, 4, 4, K); p.rect(x1 - 1, y1 - 1, 2, 2, f % 2 ? V.m : V.l);
  }
}
for (const [id, ink] of Object.entries(SEAL_INK)) {
  const dk = darken(ink, 0.45), lt = lighten(ink, 0.6);
  // Behind the stone: chains, the far half of the rings, a haze of violet in dots.
  def(`seal:${id}`, 4, 48, 44, (p, f) => {
    for (let y = 0; y < 44; y++) for (let x = 0; x < 48; x++) { const q = Math.hypot((x - CX) / 13, (y - CY) / 15); if (q < 1 && y < CY + 9 && ((x + y) & 1) === 0 && (q < 0.75 || ((x >> 1) + y) % 3 === f % 3)) p.px(x, y, 'rgba(122,60,176,0.62)'); }
    chains(p, f, 0);
    hoop(p, 13, 5, 0.5, dk, -1); hoop(p, 13, 5, -0.5, dk, -1); hoop(p, 13, 4, 0, V.d, -1);
  });
  // In front of it: the near half of the rings, a lock with a sign. 4, 5, 6: cracks run through it.
  def(`sealfront:${id}`, 7, 48, 44, (p, f) => {
    const c = Math.max(0, f - 3), b = f % 4;
    hoop(p, 12, 15, 0, darken(dk, 0.3), 1, 3); hoop(p, 12, 15, 0, darken(dk, 0.3), -1, 3);
    hoop(p, 13, 6, 0.5, darken(dk, 0.3), 1, 3); hoop(p, 13, 6, -0.5, darken(dk, 0.3), 1, 3);
    hoop(p, 12, 15, 0, ink, 1); hoop(p, 12, 15, 0, ink, -1);
    hoop(p, 13, 6, 0.5, ink, 1); hoop(p, 13, 6, -0.5, ink, 1);
    // A light runs along the bands.
    for (let i = 0; i < 3; i++) { const a = ((b / 4 + i) / 3) * Math.PI * 2; p.rect(Math.round(CX + Math.cos(a) * 12) - 1, Math.round(CY + Math.sin(a) * 15) - 1, 2, 2, '#ffffff'); }
    for (const [x, y] of [[CX, CY - 15], [CX - 12, CY], [CX + 12, CY], [CX, CY + 15]] as const) { p.rect(x - 2, y - 2, 5, 5, K); p.rect(x - 1, y - 1, 3, 3, ink); p.px(x - 1, y - 1, lt); p.px(x + 1, y + 1, dk); }
    if (c === 0) return;
    const cracks: number[][] = [[24, 6, 21, 12, 25, 17, 20, 23], [12, 21, 17, 24, 15, 29, 21, 33], [36, 18, 31, 24, 34, 29, 27, 35]];
    for (const line of cracks.slice(0, c)) for (let i = 0; i + 3 < line.length; i += 2) p.line(line[i]!, line[i + 1]!, line[i + 2]!, line[i + 3]!, '#ffffff');
    if (c > 1) for (let i = 0; i < p.d.length; i++) if (p.d[i] && p.d[i] !== '#ffffff' && hash(i % 48, (i / 48) | 0, 5 + c) < c * 0.1) p.d[i] = c > 2 ? '#ffffff' : null;
  });
  // A shard of a band, a link, a splinter; each turns in two pictures.
  def(`sealbit:${id}`, 6, 7, 7, (p, f) => {
    const t = f % 2;
    if (f < 2) { if (t) p.rect(1, 2, 5, 2, ink); else p.rect(2, 1, 2, 5, ink); p.px(2, 2, lt); }
    else if (f < 4) { p.rect(1, 1, 4, 4, V.m); p.rect(2, 2, 2, 2, t ? V.k : V.d); p.px(1, 1, V.l); }
    else { p.px(3, 2, '#ffffff'); p.px(t ? 2 : 4, 3, ink); p.px(3, 3, ink); }
  }, true);
}

// ---------------------------------------------------------------- the ring that leads out
// The medallion of the halls: 40 x 40. 0 dead stone; 1 to 8 its pieces light up, one after the other; 9, 10 all of it, breathing.
def('wayring', 11, 40, 40, (p, f) => {
  const lit = Math.min(8, f), all = f >= 9;
  for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
    const dx = x - 19.5, dy = y - 19.5, r = Math.hypot(dx, dy);
    if (r > 19.4) continue;
    const a = (Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2), part = Math.floor((a / (Math.PI * 2)) * 8), seg = Math.floor((a / (Math.PI * 2)) * 16);
    const on = part < lit, grit = hash(x, y, 411);
    const star = Math.abs(dx) < 1.2 || Math.abs(dy) < 1.2 || Math.abs(Math.abs(dx) - Math.abs(dy)) < 0.9;
    let c: string;
    if (r > 18.2) c = K;
    // The stone kerb, light from the upper left.
    else if (r > 15.2) c = r > 17.2 ? (dx + dy < 0 ? '#c9bca1' : '#7f7b72') : dx + dy < 0 ? '#99958b' : '#6b675f';
    else if (r > 14.2) c = K;
    // The broad band: bricks of light.
    else if (r > 11.2) c = on ? (seg % 2 ? (all && f === 10 ? '#8ff0d0' : '#4fd8b0') : '#e8fff6') : seg % 2 ? '#5b5b60' : '#77757a';
    else if (r > 10.2) c = on ? '#1c5a50' : '#3a3a42';
    else if (r > 6.4) c = on ? ((seg + (r > 8.3 ? 1 : 0)) % 2 ? '#2a8a78' : '#a8f4dc') : (seg + (r > 8.3 ? 1 : 0)) % 2 ? '#4c4d55' : '#66656c';
    else if (r > 5.4) c = on ? '#1c5a50' : '#3a3a42';
    else if (r > 2.2) c = star ? (lit === 8 ? '#fff6c8' : '#77757a') : lit === 8 ? (all && f === 10 ? '#3fae96' : '#2a8a78') : '#45454d';
    else c = lit === 8 ? '#ffffff' : '#66656c';
    // Notches in the kerb, one for each piece; the cement between the pieces.
    if (r > 15.2 && r <= 17.2 && Math.abs(((a / (Math.PI * 2)) * 8) % 1 - 0.5) < 0.09) c = on ? '#e8fff6' : '#41434a';
    if (!on && grit < 0.12) c = darken(c, 0.2);
    p.px(x, y, c);
  }
  // A crack and some dust while it is dead.
  if (f === 0) { p.line(9, 27, 13, 23, '#33333b'); p.line(13, 23, 14, 19, '#33333b'); p.line(27, 9, 25, 14, '#33333b'); }
});

// ---------------------------------------------------------------- the light of the wand
interface Pen { rect(x: number, y: number, w: number, h: number, color: string, alpha?: number): void }
/** The tip of the wand in a cast or a blow (creatures.ts, hero:cast), and where it shines through at his belt otherwise. */
const TIP: Record<Facing, readonly [number, number]> = { down: [3, 15], up: [13, 3], left: [0, 7], right: [15, 7] };
const BELT: Record<Facing, readonly [number, number]> = { down: [12, 11], up: [3, 11], left: [10, 11], right: [5, 11] };
const MINT = '#65f0cc', PALE = '#e3fff4', GOLD = '#ffe08a';
/** Length of its four arms at rest, by the number of stones. */
const ARMS = [0, 1, 2, 2, 3, 3, 4, 4, 5] as const;
/**
 * Every stone makes it brighter, for good, in the green of the stones: longer arms with the second, fourth and sixth, a
 * bright heart with the third, a second ring of light with the fifth, white arms with the seventh, gold with all eight; and
 * now and then a spark flies up from it, the more stones the more often. `fresh`, 1 to 0: it has just been filled.
 */
export function drawWandLight(d: Pen, stones: number, facing: Facing, out: boolean, step: number, x: number, y: number, time: number, fresh = 0): void {
  if (stones <= 0) return;
  const [ox, oy] = (out ? TIP : BELT)[facing];
  const X = x + ox, Y = y + oy - (out ? 0 : step);
  const ink = stones >= 8 ? GOLD : MINT, beat = Math.floor(time * (out ? 14 : fresh > 0 ? 6 : 2.5)) % 2;
  const star = (n: number, c: string): void => { d.rect(X - n, Y, n * 2 + 1, 1, c); d.rect(X, Y - n, 1, n * 2 + 1, c); };
  const dots = (n: number, c: string): void => { for (const [i, j] of [[-n, -n], [n, -n], [-n, n], [n, n]] as const) d.rect(X + i, Y + j, 1, 1, c); };
  const n = ARMS[Math.min(8, stones)]! + (out ? 1 + beat : beat && stones > 1 ? 1 : 0) + Math.ceil(fresh * 3);
  if (!out) d.rect(X - 1, Y - 1, 3, 3, K);
  star(n, ink);
  if (stones >= 3 || fresh > 0) { d.rect(X - 1, Y - 1, 3, 3, ink); star(1, PALE); }
  if (stones >= 5 || fresh > 0.3) dots(2, ink);
  if (stones >= 7) star(n - 2, PALE);
  if (fresh > 0) dots(3 + beat, PALE);
  d.rect(X, Y, 1, 1, '#ffffff');
  // The spark: up, a little to one side, and out.
  const every = fresh > 0 ? 0.5 : 4.4 - stones * 0.4, t = time % every, k = Math.floor(time / every);
  if (t < 0.5) d.rect(X + ((k * 7) % 5) - 2 + (t > 0.25 ? (k % 2 ? 1 : -1) : 0), Y - 3 - Math.floor(t * 16), 1, 1, t > 0.35 ? ink : PALE);
}
