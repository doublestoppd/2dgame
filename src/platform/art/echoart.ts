// The pictures of Echo that are not part of the wheel of spells: the echo of the
// hero, and the things his echo works on.
//
//   echo:hero, echo:cast   the hero in light (18 x 18, 8 frames as hum:hero, one pixel larger all round)
//   echo:hero:1 .. 3       the same with less and less light in it: it drains from the hat down (echo:cast too)
//   echo:halo              the light round the two of them while he still stands in it (20 x 20)
//   bell                   0 rest, 1-2 swings, 3-4 hums along, 5 under its hood, 6 a glint
//   hand                   0-1 open, 2 struck, 3 pulled back
//   stoneguard             0 down, 1 up, 2 left, 3 right; + 4 with its eyes lit
//   line_bell:<mask>           the painted line from the bells to what they open
//   en:<id> (faceShield)   0-1 toward us, 2-3 away from us, 4-5 to the right
// Its sign is two of the same figure, one full, one an outline.

import { ENEMIES } from '../../game/data';
import { groundShadow, paintEnemy, rim } from './creatures';
import { Pix, type SpriteDef, darken, lighten, mix } from './draw';

/** Night blue, candle ivory, white. */
export const ECHO_INK = ['#27407e', '#ffe9b0', '#ffffff'] as const;
const [BLUE, IVORY, WHITE] = ECHO_INK;
const IVORYD = '#d9b878';
const S = '#99958b', SD = '#7f7b72', SDD = '#41434a', SL = '#c9bca1', SLL = '#e6dcc4';
const BR = '#b8863c', BRD = '#6f4a24', BRL = '#f0cf7e';
const IRON = '#5e5c6a', IROND = '#33313b', IRONL = '#a8a6b4';
type Paint = (p: Pix, f: number) => void;

const LUM = (hex: string): number => { const n = parseInt(hex.slice(1), 16); return (((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; };

/** The blue half of him: coat, trousers. */
const COAT = '#a9c0f2', LEGS = '#6f8cd8', DEEP = '#3a55a0';
/** The figure on `src` (16 x 16) as an echo on `out` (18 x 18): a line of night blue all round him, hat, face and hands in ivory, his clothes in pale blue. */
export function echoed(src: Pix, out: Pix): void {
  const solid = (x: number, y: number): boolean => src.get(x, y)?.length === 7;
  for (let y = -1; y < 17; y++) for (let x = -1; x < 17; x++) {
    if (!solid(x, y)) {
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) out.px(x + 1, y + 1, BLUE);
      continue;
    }
    const c = src.get(x, y)!;
    const n = parseInt(c.slice(1), 16);
    const [r, b, l] = [n >> 16, n & 255, LUM(c)];
    const dark = l < 0.17 ? BLUE : l > 0.62 ? WHITE : l > 0.36 ? COAT : l > 0.24 ? LEGS : DEEP;
    const warm = l > 0.8 ? WHITE : l > 0.55 ? IVORY : l > 0.4 ? IVORYD : l > 0.17 ? IVORYD : BLUE;
    out.px(x + 1, y + 1, b >= r - 6 ? dark : warm);
  }
}

/** Up to which row (of 18) the light has drained out of an echo that is worn so far: hat, chest, all but the boots. */
const DRY = [0, 7, 10, 14];
/** Pale glass where the light has gone: his lines, with gaps in them, and a haze that still tells hat and face from coat. */
const [GLASS, HAZE] = ['#6f8cd8', ['rgba(255,255,255,0.55)', 'rgba(111,140,216,0.42)']] as const;
/** The light runs out of an echo from the top: above a broken edge only its outline is left, and that has gaps. */
export function drained(p: Pix, wear: number): void {
  const edge = (x: number): number => DRY[wear]! + [0, 1, 2, 1, -1, 0, 1, -1, -2, -1, 0, 2, 1, 0, -1, 1, 0, 1][x]!;
  const was = Array.from({ length: 18 }, (_, y) => Array.from({ length: 18 }, (_v, x) => p.get(x, y)));
  for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
    const c = was[y]![x];
    if (!c) continue;
    if (y < edge(x)) {
      const line = c === BLUE && (!was[y - 1]?.[x] || !was[y + 1]?.[x] || !was[y]![x - 1] || !was[y]![x + 1]);
      if (!line) p.px(x, y, c === BLUE || c === DEEP ? GLASS : HAZE[c === WHITE || c === IVORY || c === IVORYD ? 0 : 1]);
      else if ((x * 5 + y * 3) % 11 < wear) p.px(x, y, null);
      else p.px(x, y, GLASS);
    } else if (y === edge(x) && c !== BLUE) p.px(x, y, WHITE);
  }
  // Cracks of light run on down from the edge.
  for (const [x0, way] of [[6, 1], [12, -1]].slice(0, wear) as [number, number][]) for (let k = 1; k < 5; k++) {
    const [x, y] = [x0 + (k >> 1) * way, edge(x0) + k];
    if (was[y]?.[x] && was[y]![x] !== BLUE) p.px(x, y, BLUE);
  }
}

/** The line of light that is left round him while he stands where his echo stands. */
export function haloed(src: Pix, out: Pix): void {
  const solid = (x: number, y: number): boolean => src.get(x, y)?.length === 7;
  const near = (x: number, y: number, r: number): boolean => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.abs(i) + Math.abs(j) <= r && solid(x + i, y + j)) return true; return false; };
  for (let y = -2; y < 18; y++) for (let x = -2; x < 18; x++) if (!solid(x, y) && near(x, y, 2)) out.px(x + 2, y + 2, near(x, y, 1) ? WHITE : IVORY);
}

const BODY = ['..###..', '.#####.', '#######', '.#####.', '.#####.', '..###..', '.#####.', '#######', '#######', '.#####.', '.##.##.', '.##.##.'];
/** The sign of Echo: one figure full, one an outline, side by side with their feet on `foot`. */
export function twoOfHim(p: Pix, x: number, foot: number, lift = 0): void {
  const one = (x0: number, y0: number, full: boolean): void => {
    const on = (i: number, j: number): boolean => BODY[j]?.[i] === '#';
    for (let j = 0; j < BODY.length; j++) for (let i = 0; i < 7; i++) {
      if (!on(i, j)) continue;
      const edge = !on(i - 1, j) || !on(i + 1, j) || !on(i, j - 1) || !on(i, j + 1);
      p.px(x0 + i, y0 + j, full ? (j < 2 && i < 4 ? WHITE : i > 4 ? IVORYD : IVORY) : edge ? IVORY : BLUE);
    }
  };
  one(x, foot - 12, true);
  one(x + 8, foot - 12 - lift, false);
}

/** A small bell with its crown at (x, y): for the door. */
function smallBell(p: Pix, x: number, y: number, lit: boolean): void {
  p.rect(x + 1, y, 2, 1, BRL); p.rect(x, y + 1, 4, 3, lit ? IVORY : BR); p.px(x, y + 1, lit ? WHITE : BRL); p.rect(x, y + 3, 4, 1, IVORY); p.rect(x - 1, y + 4, 6, 1, lit ? WHITE : BRD); p.px(x + 1, y + 5, lit ? WHITE : BRL);
}
/** The emblem of a door that waits for two bells struck as one. */
export const bellEmblem: Paint = (p, f) => {
  const lit = f === 2;
  smallBell(p, 3, 4, lit); smallBell(p, 9, 4, lit);
  p.rect(4, 11, 8, 1, lit ? IVORY : BLUE); p.px(8, 12, lit ? WHITE : BLUE); p.px(7, 12, lit ? WHITE : BLUE);
};

type Hung = 'frame' | 'post' | 'wall';
const POST = '#7d5a3a', POSTL = '#a87d50', POSTD = '#523824';
function bell(p: Pix, f: number, hung: Hung = 'frame'): void {
  // the frame it hangs in: two posts and a beam of stone
  if (hung === 'post') {
    // one post of wood with an arm, and a rope worn thin
    p.rect(2, 1, 2, 14, POST); p.rect(2, 1, 1, 14, POSTL); p.rect(3, 4, 1, 11, POSTD); p.rect(2, 1, 11, 2, POST); p.rect(2, 1, 11, 1, POSTL); p.px(4, 3, POSTD); p.rect(1, 14, 4, 1, POSTD);
  } else if (hung === 'wall') {
    // an iron bracket out of the wall
    p.rect(3, 1, 10, 1, IRONL); p.rect(3, 2, 10, 1, IROND); p.px(3, 3, IRON); p.px(12, 3, IRON);
  } else {
  p.rect(1, 1, 14, 2, S); p.rect(1, 1, 14, 1, SLL); p.rect(1, 3, 2, 12, S); p.rect(13, 3, 2, 12, SD); p.px(1, 3, SL);
  for (let y = 3; y < 14; y++) p.px(1, y, SL);
  p.rect(0, 14, 4, 1, SD); p.rect(12, 14, 4, 1, SDD);
  }
  if (f === 5) {
    // a hood of iron let down over it
    p.rect(4, 3, 8, 9, IRON); p.rect(4, 3, 8, 1, IRONL); p.rect(4, 4, 1, 8, IRONL); p.rect(11, 4, 1, 8, IROND); p.rect(4, 11, 8, 1, IROND);
    p.rect(7, 5, 2, 5, IROND); p.px(5, 5, '#ececf4'); p.px(10, 10, IRONL);
    return;
  }
  const lean = f === 1 ? -2 : f === 2 ? 2 : 0;
  const hum = f === 3 || f === 4;
  const at = (y: number): number => Math.round((lean * (y - 3)) / 9);
  // (The old one by a stone has gone green.)
  const [hi, mid, lo] = hung === 'wall' ? ['#a8d8b4', '#5f9c84', '#35604f'] : [BRL, BR, BRD];
  if (hung === 'post') { p.rect(8 + Math.round(lean * 0.8), 13, 1, 3, POSTL); p.px(8 + lean, 15, POST); }
  p.rect(7, 3, 2, 1, lo);
  const rows: readonly [number, number][] = [[4, 2], [5, 4], [6, 6], [7, 6], [8, 6], [9, 6], [10, 8], [11, 8]];
  for (const [y, w] of rows) {
    const x = 8 - w / 2 + at(y);
    p.rect(x, y, w, 1, y === 10 ? hi : y === 11 ? lo : mid);
    p.px(x, y, y === 11 ? lo : hi);
    if (y > 4 && y < 10) p.px(x + 1, y, hi);
    p.px(x + w - 1, y, lo);
    // the band round it carries the colours of its spell
    if (y === 8 && hung === 'frame') { p.rect(x, y, w, 1, hum || lean ? IVORY : BLUE); p.px(x + 1, y, hum || lean ? WHITE : IVORY); p.px(x + w - 2, y, IVORY); }
  }
  p.rect(7 - Math.sign(lean) + at(12), 12, 2, 1, hi);
  if (f === 6) { p.px(6, 5, WHITE); p.px(5, 6, WHITE); p.px(6, 6, WHITE); p.px(7, 6, WHITE); p.px(6, 7, WHITE); }
}

function hand(p: Pix, f: number): void {
  // a gauntlet that hangs in the air, its palm to us, two rings of his light round the wrist
  const A = '#a486c6', AL = '#e6d6f6', AD = '#5f4482';
  const back = f === 3, hit = f === 2;
  const o = f === 1 ? 1 : back ? -3 : hit ? 2 : 0;
  const skin = hit ? IVORY : A, hi = hit ? WHITE : AL, lo = hit ? IVORYD : AD;
  if (back) {
    // drawn up into a fist
    p.rect(4, 7 + o, 8, 7, skin); p.rect(4, 7 + o, 8, 1, hi); p.rect(4, 7 + o, 1, 7, hi); p.rect(11, 8 + o, 1, 6, lo); p.rect(4, 13 + o, 8, 1, lo);
    for (const x of [6, 8, 10]) p.rect(x, 8 + o, 1, 3, lo);
  } else {
    for (const [x, y, h] of [[3, 5, 6], [6, 3, 8], [9, 3, 8], [12, 6, 5]] as const) { p.rect(x, y + o, 2, h, skin); p.rect(x, y + o, 1, h, hi); p.px(x + 1, y + h - 1 + o, lo); }
    p.rect(3, 10 + o, 11, 5, skin); p.rect(3, 10 + o, 11, 1, hi); p.rect(12, 11 + o, 2, 4, lo); p.rect(4, 14 + o, 9, 1, lo);
    p.rect(1, 9 + o, 2, 4, skin); p.px(1, 9 + o, hi);
    p.rect(6, 11 + o, 4, 3, BLUE); p.rect(7, 11 + o, 2, 2, IVORY); p.px(7, 11 + o, WHITE);
  }
  p.rect(5, 16 + o, 6, 1, IVORY); p.rect(5, 17 + o, 6, 1, BLUE); p.rect(6, 18 + o, 4, 2, lo); p.rect(6, 20 + o, 4, 1, BLUE);
}

function guard(p: Pix, f: number): void {
  const dir = f & 3, lit = f >= 4;
  // a stone man to the waist on a sledge that runs in the groove
  p.rect(1, 13, 14, 2, IRON); p.rect(1, 13, 14, 1, IRONL); p.rect(12, 14, 3, 1, IROND);
  p.rect(3, 8, 10, 5, S); p.rect(3, 8, 10, 1, SLL); p.rect(3, 9, 1, 4, SL); p.rect(12, 9, 1, 4, SDD); p.rect(4, 12, 9, 1, SD);
  p.rect(2, 9, 2, 4, SL); p.rect(12, 9, 2, 4, SD); p.rect(2, 9, 1, 3, SLL);
  if (dir !== 1) { p.rect(7, 9, 2, 4, SD); p.px(7, 9, SDD); p.px(8, 9, SDD); }
  // the head turns
  const hx = dir === 2 ? 3 : dir === 3 ? 5 : 4;
  p.rect(hx, 1, 8, 7, SL); p.rect(hx, 1, 8, 1, SLL); p.rect(hx, 2, 1, 5, SLL); p.rect(hx + 7, 2, 1, 6, SD); p.rect(hx + 1, 7, 6, 1, SDD);
  p.rect(hx, 2, 8, 1, S);
  const eye = (x: number): void => { p.rect(x, 4, 2, 2, lit ? IVORY : BLUE); p.px(x, 4, lit ? WHITE : IVORY); };
  if (dir === 1) { p.rect(hx + 2, 3, 4, 4, S); p.rect(hx + 3, 3, 1, 4, SD); return; }
  p.rect(hx + (dir === 3 ? 2 : 0), 3, dir === 0 ? 8 : 6, 3, SDD);
  if (dir === 0) { eye(hx + 1); eye(hx + 5); p.rect(hx + 3, 6, 2, 1, SD); }
  else if (dir === 2) { eye(hx); eye(hx + 3); p.rect(hx - 1, 5, 1, 2, SL); }
  else { eye(hx + 3); eye(hx + 6); p.rect(hx + 8, 5, 1, 2, SD); }
}

/** The tall shield on a creature 16 or 24 across. `side`: 0 toward us, 1 away from us, 2 to the right. */
export function paintShield(p: Pix, side: number, step: number): void {
  const k = p.w / 16, o = step ? 1 : 0;
  const n = new Pix(p.w, p.h);
  const plate = (x: number, y: number, w: number, h: number): void => {
    n.rect(x, y, w, h, IVORY); n.rect(x, y + h - 1, w, 1, BLUE); n.rect(x + w - 1, y, 1, h, BLUE); n.px(x, y, WHITE);
    n.rect(x + 1, y + 1, w - 2, h - 2, IRON);
    if (w > 4) { n.rect(x + 1, y + 1, w - 2, 1, IRONL); n.rect(x + 1, y + 1, 1, h - 2, IRONL); n.rect(x + 2, y + (h >> 1), w - 4, 1, BLUE); n.rect(x + (w >> 1), y + 3, 1, h - 6, BLUE); }
  };
  if (side === 0) plate(Math.round(3 * k), Math.round(6 * k) + o, Math.round(9 * k), Math.round(9 * k));
  else if (side === 2) plate(Math.round(11 * k), Math.round(4 * k) + o, Math.round(4 * k), Math.round(11 * k));
  else {
    // only its rim is seen past the shoulders
    const under = p.d.slice();
    plate(Math.round(1 * k), Math.round(3 * k) + o, Math.round(14 * k), Math.round(8 * k));
    for (let i = 0; i < under.length; i++) if (under[i] != null) n.d[i] = null;
    for (let i = 0; i < under.length; i++) if (n.d[i]) p.d[i] = n.d[i]!;
    return;
  }
  rim(n);
  for (let i = 0; i < n.d.length; i++) if (n.d[i]) p.d[i] = n.d[i]!;
}

/** A cart with one wheel off the ground (`down`: it lies on its side and leaves the way free). */
export function handcart(p: Pix, down: boolean): void {
  const W = '#b58a5a', WD = '#8f6a42', WDD = '#5a3c26', WL = '#d2a877';
  if (!down) {
    p.rect(1, 4, 14, 7, W); p.rect(1, 4, 14, 1, WL); p.rect(1, 10, 14, 1, WDD); p.rect(1, 7, 14, 1, WD); p.rect(1, 4, 1, 7, WL); p.rect(14, 4, 1, 7, WDD);
    p.ell(5, 12, 3, 3, WDD); p.ell(5, 12, 1.2, 1.2, WL); p.ell(12, 12, 3, 3, WDD); p.ell(12, 12, 1.2, 1.2, WL);
  } else {
    // on its side against the upper edge: whoever comes walks past under it
    p.rect(1, 0, 14, 5, WD); p.rect(1, 0, 14, 1, WL); p.rect(1, 4, 14, 1, WDD); for (const x of [4, 8, 12]) p.rect(x, 1, 1, 3, WDD);
    p.ell(3, 5, 2, 2, WDD); p.px(3, 5, WL); p.ell(12, 5, 2, 2, WDD); p.px(12, 5, WL);
  }
  rim(p);
  if (!down) groundShadow(p, 8, 7);
}

export function registerEchoArt(reg: Record<string, SpriteDef>): void {
  const def = (id: string, frames: number, paint: Paint, outline = true, post?: Paint, w = 16, h = 16): void => {
    reg[id] = { w, h, frames, paint: (p, f) => { paint(p, f); if (outline) rim(p); post?.(p, f); } };
  };
  const RING = [[1, 6], [14, 9], [0, 10], [15, 5]] as const;
  def('d02_bell', 7, (p, f) => bell(p, f, 'post'), true, (p) => groundShadow(p, 8, 4));
  def('gate_bell', 7, (p, f) => bell(p, f, 'wall'));
  def('bell', 7, bell, true, (p, f) => {
    groundShadow(p, 8, 7);
    if (f === 3 || f === 4) for (const [i, [x, y]] of RING.entries()) if (i % 2 === f - 3) { p.px(x, y, IVORY); p.px(x, y + 1, IVORY); }
  });
  def('hand', 4, hand, true, (p, f) => { if (f !== 2) return; for (const [x, y] of [[1, 3], [14, 2], [15, 9], [0, 14]] as const) p.px(x, y, WHITE); }, 16, 24);
  def('stoneguard', 8, guard);
  // `line_bell:<mask>`: 1 up, 2 right, 4 down, 8 left. 0 dry paint, 1-4 light runs along it.
  for (let mask = 1; mask < 16; mask++) def(`line_bell:${mask}`, 5, (p, f) => {
    // (One pixel, dotted: found by whoever looks for it.)
    for (const [b, dx, dy] of [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]] as const) if (mask & b) for (let i = 0; i < 8; i++) {
      const x = dx ? (dx > 0 ? 8 + i : 7 - i) : 7, y = dy ? (dy > 0 ? 8 + i : 7 - i) : 7;
      const n = dx < 0 || dy < 0 ? 7 - i : 8 + i, near = ((n - (f - 1) * 4 + 64) % 16) < 4;
      if (f > 0) p.px(x, y, near ? WHITE : IVORYD);
      else if (n % 4 < 2) p.px(x, y, BLUE);
    }
    if (mask === 1 || mask === 2 || mask === 4 || mask === 8) p.rect(6, 6, 3, 3, f === 0 ? BLUE : IVORY);
  }, false);
  // The light at the feet of an echo.
  def('echo:pool', 1, (p) => { for (let y = 0; y < 6; y++) for (let x = 0; x < 16; x++) { const k = Math.hypot((x + 0.5 - 8) / 8, (y + 0.5 - 3) / 3); if (k < 0.72 || (k < 1 && (x + y) % 2 === 0)) p.px(x, y, k < 0.5 ? 'rgba(255,233,176,0.6)' : 'rgba(255,233,176,0.34)'); } }, false, undefined, 16, 6);
  // A way that stays: four pegs hold the ends of the planks. `h`/`v` by the way it runs.
  const peg = (p: Pix, x: number, y: number): void => { p.rect(x, y, 2, 3, IROND); p.rect(x, y, 2, 2, IVORY); p.px(x, y, WHITE); p.px(x + 1, y + 1, IVORYD); };
  def('kept:h', 2, (p, f) => { peg(p, f ? 13 : 1, 1); peg(p, f ? 13 : 1, 12); }, false);
  def('kept:v', 2, (p, f) => { peg(p, 1, f ? 12 : 1); peg(p, 13, f ? 12 : 1); }, false);
  for (const [id, e] of Object.entries(ENEMIES)) {
    if (!e.faceShield) continue;
    const n = !!e.size && (e.size[0] > 16 || e.size[1] > 16) ? 24 : 16;
    const colors = e.colors ?? (['#65b7bc', '#2f4a5c', '#e8e4d8'] as const);
    const body = (p: Pix, f: number): void => paintEnemy(p, e.body ?? 'knight', colors, f & 1);
    reg[`en:${id}`] = { w: n, h: n, frames: 6, paint: (p, f) => { body(p, f); paintShield(p, f >> 1, f & 1); } };
    reg[`en:${id}:bare`] = { w: n, h: n, frames: 6, paint: body };
  }
}

// ------------------------------------------------------------------- the rail
/** The groove a stone guard runs in: a slot in a frame of the room's own stone. `m`: 1 up, 2 right, 4 down, 8 left goes on. */
export function paintRail(p: Pix, f: string, fd: string, fl: string, m: number): void {
  const B = '#0e0b14', lip = lighten(f, 0.18), low = darken(fd, 0.25);
  const along = (m & 10) !== 0 || (m & 5) === 0;
  p.fill(mix(f, fd, 0.35));
  const slab = (x: number, y: number, w: number, h: number): void => {
    p.rect(x, y, w, h, B);
    // lit edge below and right, the shadow of the near lip above and left
    p.rect(x, y - 1, w, 1, low); p.rect(x - 1, y, 1, h, low); p.rect(x, y + h, w, 1, mix(fl, lip, 0.5)); p.rect(x + w, y, 1, h, lip);
  };
  if (along) {
    const x0 = m & 8 ? 0 : 3, x1 = m & 2 ? 16 : 13;
    slab(x0, 4, x1 - x0, 8);
    p.rect(x0, 7, x1 - x0, 1, IRONL); p.rect(x0, 8, x1 - x0, 1, IROND);
    p.rect(0, 0, 16, 1, fl); p.rect(0, 15, 16, 1, low); if (!(m & 8)) p.rect(0, 0, 1, 16, fl); if (!(m & 2)) p.rect(15, 0, 1, 16, low);
    if (m & 8) { p.rect(0, 4, 1, 8, B); p.px(0, 7, IRONL); p.px(0, 8, IROND); }
    for (let x = 3; x < 16; x += 8) p.px(x, 13, fd);
  } else {
    const y0 = m & 1 ? 0 : 3, y1 = m & 4 ? 16 : 13;
    slab(4, y0, 8, y1 - y0);
    p.rect(7, y0, 1, y1 - y0, IRONL); p.rect(8, y0, 1, y1 - y0, IROND);
    p.rect(0, 0, 1, 16, fl); p.rect(15, 0, 1, 16, low); if (!(m & 1)) p.rect(0, 0, 16, 1, fl); if (!(m & 4)) p.rect(0, 15, 16, 1, low);
    if (m & 1) { p.rect(4, 0, 8, 1, B); p.px(7, 0, IRONL); p.px(8, 0, IROND); }
  }
}
