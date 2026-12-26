// Water in motion outdoors: fast water, falls, what they do to the pool below,
// frozen falls and falls of lava. Like the shapes of the land (terrain.ts) all
// of it is worked out in map pixels, from the whole stream and not tile by tile.
//
//   * A stream runs along its longer side (always downhill where it meets a
//     fall). Threads of foam follow its middle, so they bend with the bed.
//   * A column of fall tiles is a fall only where the ground drops beside it:
//     from the brink of the rock down to its foot. Above the brink the stream
//     runs over the plateau; on level ground the same tiles are a sill of
//     stones that the river breaks over.
//   * Below the foot the pool shows mist and rings, below a race the last
//     threads of foam run out into the calm.

import type { GameMap } from '../../core/mapFormat';
import { hash } from './draw';
import { TILE_PAINTERS } from './tiles';
import { type Piece, Sheet, at, blend, inMass, isWild, keep, rockOf, wave } from './terrain';

type C = number;
const WHITE = 0xf0fbf6, PALE = 0xa9d6e8, THREAD = 0x5c9cc0, FAST = 0x3a769f;

// ---------------------------------------------------------------- what is a fall
type Kind = 'water' | 'ice' | 'lava';
const FALLS = /^(waterfall_(top|bottom)|falls_(lip|body|foot|veil|ice|ice_lip|ice_foot))$/;
export const isFallTile = (id: string): boolean => FALLS.test(id);
function kindAt(map: GameMap, x: number, y: number): Kind | null {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return null;
  let id = at(map, 'objects', x, y);
  if (id === null || !FALLS.test(id)) id = at(map, 'foreground', x, y);
  if (id === null || !FALLS.test(id)) return null;
  return id.startsWith('falls_ice') ? 'ice' : at(map, 'ground', x, y) === 'lava' ? 'lava' : 'water';
}
interface Fall { kind: Kind; form: 'drop' | 'sill'; L: number; R: number; top: number; lip: number; foot: number; heads?: Head[][] }
/** The fall that the tile at (x, y) is a part of. */
function fallAt(map: GameMap, x: number, y: number): Fall | null {
  const kind = kindAt(map, x, y);
  if (!kind) return null;
  let x0 = x, x1 = x, a = y, b = y;
  while (kindAt(map, x0 - 1, y) === kind) x0--;
  while (kindAt(map, x1 + 1, y) === kind) x1++;
  while (kindAt(map, x, a - 1) === kind) a--;
  while (kindAt(map, x, b + 1) === kind) b++;
  let wall = -1, flank = kind === 'ice';
  for (let r = a; r <= b; r++) for (const s of [x0 - 1, x1 + 1]) {
    const k = kindAt(map, s, r);
    if (k !== null && k !== kind) flank = true;
    if (k !== null || !inMass(map, s, r)) continue;
    if (rockOf(map, s, r)) flank = true;
    if (wall < 0 && !inMass(map, s, r + 1)) { wall = r; flank = true; }
  }
  return { kind, form: flank ? 'drop' : 'sill', L: x0 * 16, R: x1 * 16 + 16, top: a * 16, lip: wall > a ? wall * 16 - 3 : a * 16 + (kind === 'lava' ? 1 : 5), foot: b * 16 + 16 };
}

// ---------------------------------------------------------------- races
interface Race { vert: boolean; lo: number; mids: number[]; floes: boolean }
const races = new WeakMap<GameMap, Map<number, Race>>();
const isFast = (map: GameMap, x: number, y: number): boolean => x >= 0 && y >= 0 && x < map.width && y < map.height && (at(map, 'ground', x, y) === 'current' || kindAt(map, x, y) === 'water');
/** The whole stretch of fast water a cell belongs to: which way it runs, and where its middle lies in every row (or column). */
function raceAt(map: GameMap, x: number, y: number): Race | null {
  if (!isFast(map, x, y)) return null;
  let known = races.get(map);
  if (!known) races.set(map, (known = new Map()));
  const got = known.get(y * map.width + x);
  if (got) return got;
  const list: [number, number][] = [[x, y]], seen = new Set([y * map.width + x]);
  let falls = false;
  for (let i = 0; i < list.length; i++) {
    const [cx, cy] = list[i]!;
    if (kindAt(map, cx, cy)) falls = true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const n = (cy + dy) * map.width + cx + dx;
      if (!seen.has(n) && isFast(map, cx + dx, cy + dy)) { seen.add(n); list.push([cx + dx, cy + dy]); }
    }
  }
  const xs = list.map((c) => c[0]), ys = list.map((c) => c[1]);
  const vert = falls || Math.max(...ys) - Math.min(...ys) >= Math.max(...xs) - Math.min(...xs);
  const along = vert ? ys : xs, cross = vert ? xs : ys, lo = Math.min(...along), n = Math.max(...along) - lo + 1;
  const sum = Array<number>(n).fill(0), num = Array<number>(n).fill(0);
  along.forEach((q, i) => { sum[q - lo]! += cross[i]! * 16 + 8; num[q - lo]!++; });
  // blue ice drifts only where there is ice about
  const sx = Math.floor(x / 10) * 10, sy = Math.floor(y / 9) * 9;
  let floes = false;
  for (let j = sy; j < Math.min(map.height, sy + 9); j++) for (let i = sx; i < Math.min(map.width, sx + 10); i++) floes ||= at(map, 'ground', i, j) === 'ice' || (/^ice_(shard|spike)$/.test(at(map, 'objects', i, j) ?? '') && at(map, 'ground', i, j) === 'current');
  const race: Race = { vert, lo, mids: sum.map((s, i) => s / (num[i] || 1)), floes };
  for (const [cx, cy] of list) known.set(cy * map.width + cx, race);
  return race;
}
/** Middle of the stream at `along` (pixels), running smoothly from row to row. */
function middle(r: Race, along: number): number {
  const q = along / 16 - 0.5 - r.lo, i = Math.floor(q), t = q - i, m = r.mids, e = m.length - 1;
  const a = m[Math.min(e, Math.max(0, i))]!, b = m[Math.min(e, Math.max(0, i + 1))]!;
  return a + (b - a) * t * t * (3 - 2 * t);
}
/** A thread of foam at this pixel: 0 none, 1 its faint tail, 2 pale, 3 white. Threads are born, race on and break up. */
function thread(along: number, c: number, f: number): number {
  const lane = Math.floor(c / 4), o = c - lane * 4;
  const at0 = hash(lane, 1, 303) * 24;
  for (let k = Math.floor((along - at0) / 24), n = 0; n < 2; n++, k--) {
    if (hash(lane, k, 304) > 0.8) continue;
    const ph = (f + Math.floor(hash(lane, k, 305) * 4)) & 3, from = k * 24 + at0 + hash(lane, k, 306) * 8 + ph * 5, len = [6, 12, 14, 7][ph]!;
    const a = along - from;
    if (a < 0 || a >= len) continue;
    const mid = Math.floor(hash(lane, k, 307) * 3), px = Math.floor(o);
    if (px === mid || (px === mid + 1 && a > len - 4 && a < len - 1 && hash(lane, k, 308) > 0.6)) return a > len - 4 ? 3 : a > len * 0.4 ? 2 : 1;
  }
  return 0;
}
/** Threads do not run ruler-straight: they sway together. */
const sway = (along: number): number => (wave(along / 19, 3, 302) - 0.5) * 5;
/** Boiling white water: loops without a jump because it walks a small circle through the noise. */
const boil = (wx: number, wy: number, f: number, seed: number): number => {
  const cx = [0.35, 0, -0.35, 0][f & 3]!, cy = [0, 0.35, 0, -0.35][f & 3]!;
  return wave(wx / 3.3 + cx, wy / 2.7 + cy, seed) * 0.7 + wave(wx / 6 - cy, wy / 5 + cx, seed + 1) * 0.3;
};
const foamed = (col: C, n: number): C => (n > 0.66 ? WHITE : n > 0.57 ? PALE : n > 0.5 ? THREAD : col);

/** Something the stream breaks over: a stone just under the surface, or a floe. */
interface Snag { x: number; y: number; r: number; floe: boolean; n: number }
function snagsNear(map: GameMap, tx: number, ty: number): Snag[] {
  const out: Snag[] = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const x = tx + i, y = ty + j;
    if (x < 0 || y < 0 || x >= map.width || y >= map.height || at(map, 'ground', x, y) !== 'current' || at(map, 'objects', x, y) !== null) continue;
    const race = raceAt(map, x, y)!, n = hash(x, y, 311);
    if (n > (race.floes ? 0.34 : 0.2)) continue;
    // never two side by side, and clear of the banks
    if (hash(x - 1, y, 311) < n || hash(x, y - 1, 311) < n) continue;
    const l = isFast(map, x - 1, y), r = isFast(map, x + 1, y), u = isFast(map, x, y - 1), d = isFast(map, x, y + 1);
    out.push({ x: x * 16 + 8 + (hash(x, y, 312) - 0.5) * 8 + (l ? 0 : 2) - (r ? 0 : 2), y: y * 16 + 8 + (hash(x, y, 313) - 0.5) * 8 + (u ? 0 : 2) - (d ? 0 : 2), r: 3 + hash(x, y, 314) * (race.floes ? 3.4 : 1.4), floe: race.floes, n: hash(x, y, 315) });
  }
  return out;
}
/** Colour of a snag at this pixel, or -1. */
function snagAt(s: Snag, vert: boolean, wx: number, wy: number, f: number): C {
  const bob = s.floe && (f === 1 || f === 2) ? 1 : 0;
  const dx = wx + 0.5 - s.x, dy = wy + 0.5 - s.y - bob, a = vert ? dy : dx, c = vert ? dx : dy;
  if (s.floe) {
    // a broken plate: a many-cornered outline, a lit top, a thick blue edge below
    const rough = (px: number, py: number): number => { const t = Math.floor(((Math.atan2(py, px) + Math.PI) / (Math.PI * 2)) * 7); return s.r * (0.82 + hash(t, Math.floor(s.n * 99), 316) * 0.42); };
    const top = Math.hypot(dx, dy * 1.5) < rough(dx, dy * 1.5), low = Math.hypot(dx, (dy - 2) * 1.5) < rough(dx, (dy - 2) * 1.5);
    if (top) return Math.hypot(dx + 1, (dy + 1) * 1.5) >= rough(dx + 1, (dy + 1) * 1.5) ? 0xffffff : Math.abs(dx * 0.7 - dy + (s.n - 0.5) * 4) < 0.5 && s.r > 4.4 ? 0xa9d3e6 : 0xd9eff6;
    if (low) return dy > s.r * 0.3 ? 0x5f9fc4 : 0x8fc4dc;
    if (Math.hypot(dx, (dy - 3) * 1.5) < rough(dx, (dy - 3) * 1.5)) return 0x235578;
  } else {
    const d = Math.hypot(dx, dy * 1.45);
    if (d < s.r) return d < s.r * 0.55 && dx + dy < 0 ? 0x5b8ba3 : 0x2c5a7a;
  }
  // white water piles up before it and runs off to both sides in a V
  const front = -s.r * (vert ? 0.75 : 1);
  if (a < 0 && a > front - 2.2) { const q = Math.hypot(c * (vert ? 1 : 1.4), a * (vert ? 1.4 : 1)); if (q >= s.r - 0.2 && q < s.r + 1.3) return WHITE; }
  if (a >= 0 && a < s.r * 2.6 + 3) {
    const arm = Math.abs(Math.abs(c) - s.r * (vert ? 1 : 0.75) - a * 0.32);
    if (arm < 0.6 && (a < s.r || hash(Math.floor(a / 2) - f, c > 0 ? 1 : 0, 317) < 0.62)) return a < s.r * 1.4 ? WHITE : PALE;
  }
  return -1;
}

/** Fast water at a map pixel. */
function fast(r: Race, wx: number, wy: number, f: number): C {
  const along = r.vert ? wy : wx, cross = (r.vert ? wx : wy) - middle(r, along);
  return racing(along, cross + sway(along), wave(cross / 5, along / 23, 301), f);
}
function racing(along: number, c: number, deep: number, f: number): C {
  const t = thread(along, c, f);
  return t === 3 ? WHITE : t === 2 ? PALE : t === 1 ? THREAD : deep > 0.62 ? 0x316a92 : deep < 0.27 ? 0x4583ab : FAST;
}

/** Ground of a cell with fast water, or of calm water beside a race or below a fall; null where nothing stirs it. */
export function movingWater(map: GameMap, tx: number, ty: number, id: string, still: readonly Int32Array[]): Int32Array[] | null {
  if (!isWild(map) || (id !== 'current' && id !== 'water' && id !== 'shallows')) return null;
  let own = id !== 'current' && at(map, 'ground', tx, ty) === 'current' ? null : raceAt(map, tx, ty); // (calm water that reaches into a fast cell)
  const quick = id === 'current' || own !== null;
  let race = own;
  const splashes: Fall[] = [], foams: [number, number][] = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    race ??= raceAt(map, tx + i, ty + j);
    if (at(map, 'objects', tx + i, ty + j) === 'foam') foams.push([(tx + i) * 16 + 8, (ty + j) * 16 + 8]);
    if (j < 1 && at(map, 'objects', tx + i, ty + j) === 'sluice_spout') splashes.push({ kind: 'water', form: 'drop', L: (tx + i) * 16 + 4, R: (tx + i) * 16 + 12, top: 0, lip: 0, foot: (ty + j) * 16 + 17 });
    if (j < 1 && kindAt(map, tx + i, ty + j) === 'water' && kindAt(map, tx + i, ty + j + 1) !== 'water') {
      const fall = fallAt(map, tx + i, ty + j)!;
      if (!splashes.some((s) => s.L === fall.L && s.foot === fall.foot)) splashes.push(fall);
    }
  }
  if (!race && splashes.length === 0) return null;
  if (quick) own = race;
  const snags = quick || race ? snagsNear(map, tx, ty) : [];
  // where a race runs out into this cell: the nearest fast cell upstream
  const vert = race?.vert ?? true;
  const ends = race !== null && !quick;
  const out = [0, 1, 2, 3].map(() => new Int32Array(256));
  // what does not change from frame to frame is worked out once for each line across the stream
  const mids = race ? Array.from({ length: 16 }, (_, i) => middle(race, (vert ? ty : tx) * 16 + i)) : [], sways = race ? Array.from({ length: 16 }, (_, i) => sway((vert ? ty : tx) * 16 + i)) : [];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const wx = tx * 16 + x, wy = ty * 16 + y, line = vert ? y : x, along = vert ? wy : wx, cross = race ? (vert ? wx : wy) - mids[line]! : 0, bent = cross + (sways[line] ?? 0);
    const deep = quick && race ? wave(cross / 5, along / 23, 301) : 0;
    for (let f = 0; f < 4; f++) {
      let c = still[f % still.length]![y * 16 + x]!;
      if (quick && race) c = racing(along, bent, deep, f);
      else if (ends && race) {
        // the last threads trail into the calm, a few of them further than the rest
        const l = race.lo * 16, h = l + race.mids.length * 16;
        const past = along > h ? along - h : along < l ? (l - along) * 3 : reachIn(map, tx, ty, x, y) * 2.4;
        const t = past < 14 ? thread(along, bent, f) : 0;
        if (t > 1 && past < 5 + hash(Math.floor(cross / 4), 7, 318) * 9) c = past < 5 ? (t === 3 ? WHITE : PALE) : blend(c, PALE, 0.6);
      }
      for (const s of snags) { if (Math.abs(wx - s.x) > 22 || Math.abs(wy - s.y) > 22) continue; const q = snagAt(s, vert, wx, wy, f); if (q >= 0) c = q; }
      for (const [fx, fy] of foams) {
        const d = Math.hypot((wx - fx) / 10, (wy - fy) / 8.5);
        if (d < 1.15) c = foamed(c, boil(wx, wy, f, 321) + 0.1 - Math.max(0, d - 0.35) * 0.42);
      }
      for (const s of splashes) c = splash(s, wx, wy, f, c);
      out[f]![y * 16 + x] = c;
    }
  }
  return out;
}
/** The stream comes out from under rock, ice or a wall, and goes under it: how dark it is there (0 to 1), by pixel of the cell; null where it does not. */
export function underRock(map: GameMap, tx: number, ty: number): ((x: number, y: number) => number) | null {
  const race = raceAt(map, tx, ty);
  if (!race) {
    // under the foot of the rock itself
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const r = raceAt(map, tx + dx, ty + dy), i = r ? (r.vert ? ty + dy : tx + dx) : 0;
      if (r && r.vert === (dy !== 0) && i === ((dx || dy) > 0 ? r.lo : r.lo + r.mids.length - 1) && shut(map, tx, ty, r.vert)) return () => 0.72;
    }
    return null;
  }
  const v = race.vert, i = v ? ty : tx, a = i === race.lo && shut(map, v ? tx : tx - 1, v ? ty - 1 : ty, v), b = i === race.lo + race.mids.length - 1 && shut(map, v ? tx : tx + 1, v ? ty + 1 : ty, v);
  if (!a && !b) return null;
  return (x, y) => {
    const q = v ? y : x, k = Math.min(a ? q : 99, b ? 15 - q : 99) + (wave(((v ? tx : ty) * 16 + (v ? x : y)) / 5, 5, 319) - 0.5) * 6;
    return k < 1 ? 0.72 : k < 3 ? 0.5 : k < 5.5 ? 0.3 : k < 8 ? 0.14 : 0;
  };
}
/** Rock, a wall or ice lies there: the stream must pass under it. (Beside a wall it only runs along.) */
function shut(map: GameMap, x: number, y: number, vert: boolean): boolean {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height || kindAt(map, x, y) !== null) return false;
  return rockOf(map, x, y) !== null || at(map, 'ground', x, y) === 'ice' || (vert && /^(stone_wall|wall_)/.test(at(map, 'objects', x, y) ?? ''));
}
/** Pixels from here to the nearest fast cell beside this one. */
function reachIn(map: GameMap, tx: number, ty: number, x: number, y: number): number {
  let d = 99;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && isFast(map, tx + i, ty + j)) d = Math.min(d, Math.hypot(Math.max(i * 16 - x, 0, x - i * 16 - 15), Math.max(j * 16 - y, 0, y - j * 16 - 15)));
  return d;
}

// ---------------------------------------------------------------- the foot of a fall
/** The heads of mist that roll along the foot, the nearest first; each a small cloud with a lit crown. Colour, or -1 outside them. */
function mist(s: Fall, wx: number, wy: number, f: number): C {
  if (wy < s.foot - 13 || wy > s.foot + 11 || wx < s.L - 7 || wx > s.R + 7) return -1;
  s.heads ??= [0, 1, 2, 3].map((q) => headsOf(s, q));
  for (const h of s.heads[f & 3]!) {
    const dx = (wx + 0.5 - h.x) / h.r, dy = (wy + 0.5 - h.y) / (h.r * 0.86);
    if (dx * dx + dy * dy < 1) return dx * 0.6 + dy < -0.28 ? WHITE : dx * 0.6 + dy < 0.42 ? 0xdcf1f1 : 0xb4d9e4;
  }
  return -1;
}
interface Head { x: number; y: number; r: number }
/** Two rows: small heads behind, up on the sheet; larger ones in front, out on the pool. */
function headsOf(s: Fall, f: number): Head[] {
  const n = Math.max(3, Math.round((s.R - s.L) / 5.5)), w = (s.R - s.L - 3) / n, out: Head[] = [];
  for (let row = 1; row >= 0; row--) for (let i = 0; i < n + row; i++) {
    const h = (k: number): number => hash(s.L + i * 3 + row, s.foot, k), beat = [0, 0.6, 1, 0.4][(f + Math.floor(h(334) * 4)) & 3]!;
    out.push({ x: s.L + 1.5 + (i + (row ? 0 : 0.5)) * w + (h(331) - 0.5) * 3, r: (row ? 2.2 : 2.6) + h(332) * 2.2 + beat * 0.7, y: s.foot + (row ? 1.5 : -2.5) + (h(333) - 0.5) * 4 - beat * 0.6 });
  }
  return out;
}
/** Mist of the falls whose foot is near this cell, for the last of the bank between the sheet and the pool. */
export function mistOver(map: GameMap, tx: number, ty: number): ((wx: number, wy: number, f: number) => C) | null {
  const list: Fall[] = [];
  for (let i = -1; i <= 1; i++) {
    const k = kindAt(map, tx + i, ty - 1);
    if (k === null || k === 'ice' || kindAt(map, tx + i, ty) === k || (k === 'lava' && at(map, 'ground', tx, ty) === 'lava')) continue;
    const s = fallAt(map, tx + i, ty - 1)!;
    if (s.form === 'drop' && !list.some((q) => q.L === s.L)) list.push(s);
  }
  return list.length === 0 ? null : (wx, wy, f) => list.reduce((c, s) => (c >= 0 ? c : s.kind === 'lava' ? puddle(s, wx, wy, f) : landing(s, wx, wy, f)), -1);
}
/** Mist, and under it churned water where the edge of the pool would otherwise show. */
function landing(s: Fall, wx: number, wy: number, f: number): C {
  const m = mist(s, wx, wy, f);
  return m >= 0 || wy > s.foot + 5 || wx < s.L + 1 || wx > s.R - 2 ? m : foamed(0x5f9dbf, boil(wx, wy, f, 327) + 0.08);
}
/** Lava that has come down on bare ground: a small glowing pool with a burnt rim. */
function puddle(s: Fall, wx: number, wy: number, f: number): C {
  const d = Math.hypot((wx + 0.5 - (s.L + s.R) / 2) / ((s.R - s.L) / 2 + 4), (wy - s.foot + 1) / 7.5) + (wave(wx / 4, wy / 4, 368) - 0.5) * 0.3;
  if (d > 1.16) return -1;
  if (d > 1.02) return 0x1c1218;
  // crust that has drifted to the rim: flat plates, lit from below by the melt, with a cool upper side
  const mid = (s.L + s.R) / 2, a = Math.atan2(wy - s.foot + 1, wx + 0.5 - mid);
  for (const [t, r, w] of [[0.45, 0.72, 0.34], [1.45, 0.8, 0.3], [2.6, 0.74, 0.36]] as const) {
    const e = Math.hypot((a - t) / w, (d - r) / 0.17);
    if (e < 1) return d < r - 0.04 ? 0x5e2018 : 0x3a1a1c;
    if (e < 1.5) return d < r ? 0xfbe08a : 0xf1a64e;
  }
  const g = d + (f % 2 ? 0.05 : 0);
  return g < 0.34 ? 0xfff3c0 : g < 0.58 ? 0xfbe08a : g < 0.84 ? 0xf1a64e : 0xc4693e;
}
/** The floor behind a fall lies back under the rock: how dark it is `y` pixels from the wall (0 in the light). */
export function hollowAt(map: GameMap, tx: number, ty: number): boolean {
  return /^(cave_floor|hollow)$/.test(at(map, 'ground', tx, ty) ?? '') && ty > 0 && (kindAt(map, tx, ty - 1) !== null || inMass(map, tx, ty - 1) || (/^(cave_floor|hollow)$/.test(at(map, 'ground', tx, ty - 1) ?? '') && hollowAt(map, tx, ty - 1)));
}
function splash(s: Fall, wx: number, wy: number, f: number, col: C): C {
  if (wy > s.foot + 16 || wx < s.L - 12 || wx > s.R + 12) return col;
  if (s.form === 'sill') {
    // only broken water behind the stones
    const d = wy - s.foot;
    return d < 0 || wx < s.L - 2 || wx > s.R + 2 || d > 11 ? col : foamed(col, boil(wx, wy, f, 324) + 0.1 - d * 0.03);
  }
  const m = mist(s, wx, wy, f);
  if (m >= 0) return m;
  const mid = (s.L + s.R) / 2, half = (s.R - s.L) / 2, dy = wy - s.foot, dx = Math.abs(wx + 0.5 - mid) - half * 0.55;
  const e = Math.hypot(Math.max(0, dx) / (half * 0.45 + 9), dy / 15);
  if (e > 1) return col;
  if (e < 0.62) { const c = foamed(col, boil(wx, wy, f, 327) + 0.12 - e * 0.36); if (c !== col) return c; }
  // rings running out
  for (let k = 0; k < 3; k++) {
    const r = 0.42 + k * 0.2 + (f & 3) * 0.05;
    if (r < 1 && Math.abs(e - r) * 13 < 0.55 && wave(wx / 5, wy / 5 + k * 3, 328) > 0.3 + r * 0.22) return blend(col, WHITE, r < 0.7 ? 0.85 : 0.5);
  }
  return col;
}

// ---------------------------------------------------------------- the fall itself
/** Strand of the sheet at `u`: its number, the pixels from its left and to its right edge. */
function strand(u: number, w: number, seed: number): [number, number, number] {
  const edge = (i: number): number => i * w + Math.floor(hash(i, seed, 341) * (w - 0.5));
  const k = Math.floor(u / w), n = u < edge(k) ? k - 1 : k;
  return [n, u - edge(n), edge(n + 1) - 1 - u];
}
type Put = (f: number, x: number, y: number, c: C, a?: number) => void;

function paintDrop(map: GameMap, s: Fall, tx: number, ty: number, veil: boolean, put: Put): void {
  // the curtain before the hollow grows thin from its hem inwards, above and below, so that no straight edge shows
  const veiled = (r: number): boolean => at(map, 'foreground', tx, ty + r) === 'falls_veil';
  const over = veil && veiled(-1) ? 16 : 0, under = veil && veiled(1) ? 16 : 0, hem = (y: number): number => Math.min(y + over, 15 - y + under);
  const mid = (s.L + s.R) / 2, half = (s.R - s.L) / 2, lava = s.kind === 'lava';
  const race = lava ? null : raceAt(map, tx, ty);
  const stoneX = s.L + half * (0.62 + hash(s.L, s.lip, 351) * 0.5), stone = s.R - s.L >= 32 && !lava;
  const dry = !/^(water|shallows|current|lava)$/.test(at(map, 'ground', Math.floor(mid / 16), s.foot / 16) ?? '');
  // lava without a stream above wells up out of a crack
  // (what is built beside the foot of it holds it in)
  const held = (side: number): boolean => at(map, 'objects', side < 0 ? s.L / 16 - 1 : s.R / 16, s.foot / 16 - 1)?.startsWith('front_') === true;
  const heldL = lava && held(-1), heldR = lava && held(1), short = s.foot - s.top <= 32;
  const wells = lava && at(map, 'ground', Math.floor(mid / 16), s.top / 16 - 1) !== 'lava';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const wx = tx * 16 + x, wy = ty * 16 + y, u = (wx + 0.5 - mid) / half;
    const lip = s.lip + 2.4 * (1 - u * u) + (wave(wx / 5, s.lip, 352) - 0.5) * 1.8, v = wy - lip;
    // the bed narrows a little to the brink and spreads again at the foot
    const spread = lava && dry && s.foot - wy < 5 ? 3 : 0, pinch = 1.4 + (v < 0 && v > -9 ? 0.8 : 0) - Math.max(0, 5 - (s.foot - wy)) * 0.3 - spread + (wells ? Math.max(0, 6 - (wy - s.top)) * 0.35 : 0);
    const el = s.L + pinch + (heldL ? spread : 0) + (wave(wy / 5, s.L, 353) - 0.5) * 2.2, er = s.R - pinch - (heldR ? spread : 0) - (wave(wy / 5, s.R, 354) - 0.5) * 2.2;
    const inL = wx + 0.5 - el, inR = er - wx - 0.5, side = Math.min(inL, inR);
    // it comes out of a hole in the rock: a broken upper lip, the dark of the hole, the glow in it
    const mouth = wells ? wy + 0.5 - s.top - (1.5 + 4.5 * u * u + (wave(wx / 3, s.L, 355) - 0.5) * 2) : 9;
    if (mouth < 0) continue;
    for (let f = 0; f < 4; f++) {
      if (mouth < 4.2 && side >= -1) { put(f, x, y, mouth < 1.2 ? 0x16131b : mouth < 2.6 ? 0x2a1418 : 0x7c2f22); continue; }
      const m = lava || s.foot - wy > 12 ? -1 : mist(s, wx, wy, f);
      if (m >= 0) { put(f, x, y, m); continue; }
      if (side < 0) {
        // rock beside it: wet and dark, or lit by the lava
        if (veil) continue;
        if (side > -1) put(f, x, y, lava ? 0x3a1c1c : 0x1d2f42, 235);
        else if (v > 0 && !(lava && s.foot - wy < 7)) put(f, x, y, lava ? 0xd07a3c : 0x1c2c3e, lava ? 105 : 120);
        continue;
      }
      if (lava) { put(f, x, y, molten(s, wx, wy, f, wells && short ? Math.max(2, v) : v, u, side)); continue; }
      if (v < 0 && !veil) {
        // the river draws together, darkens and bends over
        let c = race ? fast(race, wx, wy, f) : FAST;
        if (side < 1) c = 0x2b567a;
        else if (side < 2) c = inL < inR ? 0x6fa9c9 : THREAD;
        if (v > -6 && c !== WHITE) c = blend(c, 0x24557d, 0.25 + (6 + v) * 0.09);
        const sx = wx + 0.5 - stoneX, sy = wy + 0.5 - (s.lip - 0.5);
        if (stone) {
          const d = Math.hypot(sx / 3.6, sy / 2.7);
          if (d < 1) c = sy < -0.9 && sx < 1.4 ? 0xb9b2a1 : sx > 1.6 || sy > 1 ? 0x4a4e58 : 0x7f7b78;
          else if (d < 1.35 && sy < 0.5) c = WHITE;
        }
        put(f, x, y, c);
        continue;
      }
      if (v >= 0 && v < 1.3 && !veil) { put(f, x, y, wave(wx / 3, 9, 355) > 0.42 ? WHITE : 0xc9ebe8); continue; }
      const [n, l, r] = strand(wx + (wave(wy / 14, n0(wx), 356) - 0.5) * 1.4 | 0, 4, 1), tone = hash(n, s.L, 342);
      let c = tone < 0.24 ? 0x4684ae : tone < 0.52 ? 0x5c9cc0 : tone < 0.8 ? 0x74b0cf : 0x93c9de, a = veil ? Math.round(Math.max(tone < 0.24 ? 80 : 165, 255 - hem(y) * 24)) : 255;
      if (l < 1) c = blend(c, 0xc9ebe8, 0.45); else if (r < 1 && l > 1) c = blend(c, 0x2f6790, 0.4);
      // water in the air: long white tears running down each strand
      const q = (((wy - f * 8 + Math.floor(hash(n, 3, 343) * 32)) % 32) + 32) % 32, len = 9 + Math.floor(hash(n, 4, 344) * 9);
      if (tone > 0.3 && q < len && l === (n & 1)) { c = q > len - 3 || q < 3 ? 0xc9ebe8 : WHITE; if (veil) a = Math.max(a, 215); }
      else if (tone > 0.6 && q > 2 && q < len - 3 && l === (n & 1) + 1 && r > 0) { c = 0xdcf1f1; if (veil) a = Math.max(a, 215); }
      if (v < 5 && c !== WHITE && !veil) c = blend(c, 0xc9ebe8, (5 - v) * 0.1);
      const down = s.foot - wy;
      if (down < 9 && c !== WHITE) c = blend(c, 0xdcf1f1, (9 - down) * 0.05);
      if (stone && !veil) {
        // the sheet stays open below the stone for a little
        const gap = Math.abs(wx + 0.5 - stoneX) - (2.4 - v * 0.24);
        if (gap < 0) c = v < 3 ? 0x2b567a : 0x3a769f; else if (gap < 1 && v < 9) c = 0xc9ebe8;
      }
      if (side < 1) c = 0x2f5f84; else if (side < 2 && c !== WHITE) c = blend(c, 0x2f6790, 0.5);
      put(f, x, y, c, a);
    }
  }
}
const n0 = (wx: number): number => Math.floor(wx / 9);

/** Lava coming down: a white-yellow core, orange flanks, plates of crust that drift with it. */
function molten(s: Fall, wx: number, wy: number, f: number, v: number, u: number, side: number): C {
  if (side < 1) return 0x7c2f22;
  let core = Math.abs(u + (wave(wy / 8, s.L, 361) - 0.5) * 0.5);
  const ripple = wave(wx / 3, (wy - [0, 1.5, 3, 1.5][f & 3]!) / 7, 362);
  if (v < 0) core = core * 0.7 + 0.28; // the stream on top has cooled a little
  let c = core < 0.2 + ripple * 0.22 ? 0xfbe08a : core < 0.5 + ripple * 0.3 ? 0xf1a64e : core < 0.9 ? 0xd9823f : 0xb9532f;
  if (Math.abs(v) < 1.4) return core < 0.7 ? 0xfff3c0 : 0xfbe08a;
  const lane = Math.floor((wx - s.L) / 6), from = hash(lane, s.L, 363) * 15;
  for (let k = Math.floor((wy - from) / 15), n = 0; n < 2; n++, k--) {
    if (hash(lane, k, 364) > (v < 0 ? 0.8 : 0.55)) continue;
    const ph = (f + Math.floor(hash(lane, k, 365) * 4)) & 3, cy = k * 15 + from + 4 + ph * 3, cx = s.L + lane * 6 + 1.5 + hash(lane, k, 366) * 3;
    if (cy > s.foot - 5) continue; // (at the foot it is all glow)
    const rx = (v < 0 ? 2 : 1.4) + hash(lane, k, 367) * 1.5, ry = [1.3, 2.6, 2.8, 1.5][ph]!, dx = (wx + 0.5 - cx) / rx, dy = (wy + 0.5 - cy) / ry, d = Math.hypot(dx, dy);
    if (d < 1) return dy < -0.4 ? 0x8a3a28 : 0x5e2018;
    if (d < 1.4 && dy > 0) c = 0xfbe08a;
  }
  const down = s.foot - wy;
  if (down < 5 && core < 0.8 - down * 0.08) c = core < 0.45 ? 0xfff3c0 : 0xfbe08a;
  return c;
}

/** Water that froze in falling: columns grown together from the brink to the foot, here and there a point that hangs free before the next; humps of ice at the foot, or a row of points over a hollow (`hang`). */
function paintIce(s: Fall, tx: number, ty: number, open: boolean, bareL: boolean, bareR: boolean, hang: boolean, put: Put): void {
  const W = 6, T = 27;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const wx = tx * 16 + x, wy = ty * 16 + y, v = wy - s.top, down = s.foot - wy;
    const el = wx + 0.5 - s.L - wave(wy / 5, s.L, 378) * 2.4, er = s.R - wx - 0.5 - wave(wy / 5, s.R, 379) * 2.4;
    if ((bareL && el < 0) || (bareR && er < 0)) continue;
    const [n, l, r] = strand(Math.round(wx + Math.sin(wy / 9 + 1) * 0.9), W, 3), w = l + r + 1, off = Math.abs(l - (w - 1) / 2), g = l / Math.max(1, w - 1);
    // a column: a white edge to the left, a pale front, a blue flank
    const tone = hash(n, 1, 372), body = (dark: number): C => blend(l < 1 ? 0xffffff : g < 0.42 ? (tone > 0.5 ? 0xe4f3f9 : 0xcfe8f3) : g < 0.72 ? 0xb0d6e8 : g < 0.95 ? 0x86b6d4 : 0x5f93ba, 0x3c6b9c, dark);
    const q = v + hash(n, 5, 373) * T, t = Math.floor(q / T), into = q - t * T, free = 6 + hash(n, t, 374) * 8;
    let c: C;
    if (t > 0 && into < free) {
      // the upper piece ends in a point; behind it the next one begins in its shade
      const half = Math.min(w / 2, ((free - into) / 8) * (w / 2) + 0.3);
      c = off < half ? (off > half - 1.1 && g < 0.5 ? 0xffffff : body(0)) : off < half + 0.8 && g > 0.5 ? 0x4a7eae : body(0.42);
    } else c = body(into < free + 3 && t > 0 ? 0.2 : 0);
    const cap = open ? 0 : 4 + wave(wx / 5, s.top, 375) * 4;
    if (v < cap) c = v < cap - 1.6 ? 0xf4fafa : 0xbfd4e2;
    if (hang) {
      const end = 2 + hash(n, 7, 375) * 9, left = down - end;
      if (left < 8) { const half = (left / 8) * (w / 2) + 0.3; if (left <= 0 || off >= half) c = down > 13 - (n & 1) * 3 ? 0x2c4a72 : 0x151a2a; else if (off > half - 1.1 && g < 0.5) c = 0xffffff; }
    } else for (let i = 0; i < 3; i++) {
      // humps where the spray froze
      const cx = s.L + ((i + 0.5) * (s.R - s.L)) / 3 + (hash(i, s.L, 376) - 0.5) * 2, rad = 3.6 + hash(i, s.L, 377) * 2.6, dx = wx + 0.5 - cx, dy = down - 0.5;
      if (Math.hypot(dx, dy) < rad) c = Math.hypot(dx + 1.2, dy - 1.2) > rad - 0.6 && dx < 1 ? 0xffffff : dx > rad * 0.35 ? 0x94c2df : 0xd6ecf5;
    }
    if ((bareL && el < 1) || (bareR && er < 1)) c = 0x5f93ba;
    put(0, x, y, c);
  }
}

/** Level ground: the river draws together, breaks over a low sill of rock and drops a hand's breadth into its lower bed. */
function paintSill(s: Fall, tx: number, ty: number, put: Put): void {
  const row = ty * 16, first = row === s.top, n = Math.max(2, Math.round((s.R - s.L) / 14)), w = (s.R - s.L) / n;
  const lipAt = (wx: number): number => s.top + 3.4 + (wave(wx / 8, s.top, 381) - 0.5) * 5;
  // stones that part the water on the edge
  const list = Array.from({ length: n }, (_, i) => {
    const h = (k: number): number => hash(s.L + i * 7, s.top, k), x = s.L + (i + 0.5) * w + (h(382) - 0.5) * 9;
    return { x, y: lipAt(x) + 1 + h(389) * 3.4, rx: 2 + h(383) * 2.8, ry: 1.9 + h(384) * 1.9, moss: h(385) < 0.45 };
  });
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const wx = tx * 16 + x, wy = row + y, lip = lipAt(wx), v = wy - lip, side = Math.min(wx - s.L, s.R - 1 - wx) - 1 - wave(wy / 4, s.L, 353) * 1.6;
    for (let f = 0; f < 4; f++) {
      let c: C;
      if (side < 0) continue;
      const foot = 8.4 + wave(wx / 4 + f * 0.3, s.top, 388) * 2.6;
      if (!first || v > foot) {
        // churned water at the foot, in rounded heads
        const b = boil(wx, wy, f, 387), low = first ? (v - foot) / 4 : 0.6;
        c = v > 0 && first && v < foot + 1.6 ? WHITE : b > 0.42 + low * 0.2 ? WHITE : b > 0.34 + low * 0.2 ? PALE : THREAD;
      } else if (v < 0) {
        // pale over the shallows, then darker and faster to the edge
        const k = Math.max(0, Math.min(1, 1 + (v + wave(wx / 5, wy / 5, 389) * 2 - 1) / 5.5)), t = thread(wy, wx - s.L, f);
        c = t > 2 ? PALE : blend(0x75b8cd, 0x5f9dbf, k);
      } else if (v < 1.2) c = wave(wx / 3, 9, 355) > 0.3 ? WHITE : 0xc9ebe8;
      else {
        // the sheet: strands of light and dark with white tears in them
        const [q, l, r] = strand(wx, 4, 1), tone = hash(q, s.L, 342), run = (((wy - f * 4 + Math.floor(hash(q, 3, 343) * 16)) % 16) + 16) % 16;
        c = tone < 0.3 ? 0x3a769f : tone < 0.65 ? 0x4f8fb8 : 0x6aa8ca;
        if (l < 1) c = blend(c, 0xc9ebe8, 0.4); else if (r < 1) c = 0x2f6790;
        if (l === (q & 1) && run < 9) c = run < 7 ? WHITE : PALE;
      }
      for (const q of list) {
        const dx = (wx + 0.5 - q.x) / q.rx, dy = (wy + 0.5 - q.y) / q.ry, d = Math.hypot(dx, dy);
        if (d < 1) {
          c = dy > 0.62 ? 0x3a4650 : dx > 0.5 || dy > 0.35 ? 0x6e6b69 : dx + dy < -0.75 ? 0xd6cebb : dy < -0.25 ? 0xb3ab9b : 0x928c82;
          if (q.moss && dy < 0 && dx < 0.55) c = dx + dy < -0.8 ? 0xa7bd72 : 0x6f9f52;
          break;
        }
        // white water piles up behind it; below it the sheet is open and dark
        if (d < 1.42 && dy < 0.2) { c = dy < -0.5 && hash(wx, wy + f, 386) < 0.3 ? PALE : WHITE; break; }
        if (dy > 0 && dy < 2 && Math.abs(dx) < 0.75 - dy * 0.25) { c = 0x2b567a; break; }
      }
      put(f, x, y, c);
    }
  }
}

const kept = new WeakMap<GameMap, Map<number, { sig: number; piece: Piece | null }>>(), keptOver: typeof kept = new WeakMap();
/** The picture of a fall tile where it stands, on the layer it lies on. */
export function fallPiece(map: GameMap, tx: number, ty: number, over: boolean): Piece | null {
  return keep(over ? keptOver : kept, map, tx, ty, (m, x, y) => paintFall(m, x, y, over)?.done() ?? null);
}
function paintFall(m: GameMap, x: number, y: number, over: boolean): Sheet | null {
  const s = fallAt(m, x, y);
  if (!s) return null;
  const sheet = new Sheet(s.kind === 'ice' ? 1 : 4), put: Put = (f, px, py, c, a = 255) => sheet.set(f, px, py, c, a);
  if (s.kind === 'ice') paintIce(s, x, y, rockOf(m, x, Math.floor(s.top / 16) - 1) !== null, !inMass(m, s.L / 16 - 1, y) && kindAt(m, s.L / 16 - 1, y) === null, !inMass(m, s.R / 16, y) && kindAt(m, s.R / 16, y) === null, at(m, 'ground', x, s.foot / 16) === 'hollow', put);
  else if (s.form === 'sill') paintSill(s, x, y, put);
  else paintDrop(m, s, x, y, over, put);
  return sheet;
}

// A fall tile by itself (editor palette, a room of a dungeon): the piece of a narrow fall between two rocks.
const ROW: Record<string, number> = { waterfall_top: 1, falls_lip: 1, falls_ice_lip: 1, waterfall_bottom: 3, falls_foot: 3, falls_ice_foot: 3 };
for (const id of ['waterfall_top', 'waterfall_bottom', 'falls_lip', 'falls_body', 'falls_foot', 'falls_veil', 'falls_ice', 'falls_ice_lip', 'falls_ice_foot']) {
  let one: Sheet | null = null;
  TILE_PAINTERS[id] = (p, f) => {
    if (!one) {
      const none = (): number[] => Array<number>(15).fill(0), objects = [2, 2, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 0, 0, 0];
      one = paintFall({ id: '', kind: 'overworld', width: 3, height: 5, palette: [id, 'cliff'], layers: { ground: none(), objects, foreground: none() } } as unknown as GameMap, 1, ROW[id] ?? 2, id === 'falls_veil');
    }
    if (!one) return;
    for (let i = 0; i < 256; i++) {
      const k = ((i >> 4) * 16 * one.frames + (f % one.frames) * 16 + (i % 16)) * 4, d = one.d;
      if (d[k + 3]) p.px(i % 16, i >> 4, `#${((1 << 24) | (d[k]! << 16) | (d[k + 1]! << 8) | d[k + 2]!).toString(16).slice(1)}${d[k + 3]! < 255 ? d[k + 3]!.toString(16).padStart(2, '0') : ''}`);
    }
  };
}
