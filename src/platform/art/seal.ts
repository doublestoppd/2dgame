// The end of a dungeon: the stone, the seal it hangs in, the plate under it, the ring in the floor that leads out, and
// the light of the wand, which grows with every stone. (What they do: src/game/bossend.ts.)

import type { Facing } from '../../core/movement';
import { rim } from './creatures';
import { darken, hash, K, lighten, Pix } from './draw';
import { OBJECTS } from './objects';

type Paint = (p: Pix, f: number) => void;
function def(id: string, frames: number, w: number, h: number, paint: Paint, outline = false, post?: Paint): void {
  OBJECTS[id] = { w, h, frames, paint: (p, f) => { paint(p, f); if (outline) rim(p); post?.(p, f); } };
}

/** The bands of each seal, in the colour of its dungeon. The chains are the violet of the gateways everywhere. */
export const SEAL_INK: Record<string, string> = {
  d01: '#a6d65c', d02: '#58c0ee', d03: '#f08ad0', d04: '#f4e27a', d05: '#f2a648', d06: '#b9c6f2', d07: '#f4694a', d08: '#f2ecff',
};
const V = { l: '#f0c8ff', m: '#c77dff', d: '#7a3cb0', k: '#3b1a63' };

// ---------------------------------------------------------------- the stone
// 0 behind the seal: dull; 1, 2 free: bright, breathing; 3 white
def('aetherstone', 4, 16, 20, (p, f) => {
  const base = f === 0 ? '#3c9c86' : '#4fd8b0', l = lighten(base, f === 0 ? 0.3 : 0.55), ll = f === 0 ? '#a6e0cc' : '#e8fff6', d = darken(base, 0.35), dd = darken(base, 0.55);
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
    for (let y = 0; y < 44; y++) for (let x = 0; x < 48; x++) { const q = Math.hypot((x - CX) / 13, (y - CY) / 15); if (q < 1 && ((x + y) & 1) === 0 && (q < 0.75 || ((x >> 1) + y) % 3 === f % 3)) p.px(x, y, 'rgba(122,60,176,0.62)'); }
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
/** Every stone makes it brighter, for good: a spark at first, a star with the third, rays with the sixth, gold with all eight. */
export function drawWandLight(d: Pen, stones: number, facing: Facing, out: boolean, step: number, x: number, y: number, time: number): void {
  if (stones <= 0) return;
  const [ox, oy] = (out ? TIP : BELT)[facing];
  const X = x + ox, Y = y + oy - (out ? 0 : step);
  const ink = stones >= 8 ? '#ffe9a8' : '#65e0e8', beat = Math.floor(time * (out ? 14 : 3)) % 2;
  if (!out) {
    // At rest: the tip looks out from his side. Its arms grow with the third and the sixth stone, and it winks.
    const r = (stones >= 6 ? 3 : stones >= 3 ? 2 : 1) + (stones >= 2 && Math.floor(time * 3) % (stones >= 6 ? 4 : 8) === 0 ? 1 : 0);
    d.rect(X - 1, Y - 1, 3, 3, K);
    d.rect(X - r, Y, r * 2 + 1, 1, ink); d.rect(X, Y - r, 1, r * 2 + 1, ink);
    if (stones >= 4) { d.rect(X - 1, Y, 3, 1, '#ffffff'); d.rect(X, Y - 1, 1, 3, '#ffffff'); }
    if (stones >= 7) d.rect(X - 1, Y - 1, 3, 3, '#e3ffff');
    d.rect(X, Y, 1, 1, '#ffffff');
    return;
  }
  const n = 1 + Math.ceil(stones / 2) + beat;
  d.rect(X - n, Y, n * 2 + 1, 1, ink); d.rect(X, Y - n, 1, n * 2 + 1, ink);
  if (stones >= 3) d.rect(X - 1, Y - 1, 3, 3, '#e3ffff');
  if (stones >= 6) for (const [i, j] of [[-2, -2], [2, -2], [-2, 2], [2, 2]] as const) d.rect(X + i, Y + j, 1, 1, ink);
  d.rect(X, Y, 1, 1, '#ffffff');
}
