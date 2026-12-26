// d08: nothing hangs together in the broken temple, and neither does this. An
// arm is snapped across again and again; the pieces stand a pixel or two
// beside each other, the breaks are pale like broken stone, and in the thick
// ones the light that runs through it is all that still joins them.

import { hash } from '../art/draw';
import { INK, STRAINS } from './strains';
import { ink, SH, SN, SW } from './tone';

/** Pixels of way from one possible break to the next (not each of them breaks), and what a piece may be moved by. */
const PIECE = 19;
const MOVES: readonly (readonly [number, number])[] = [[0, 0], [2, 0], [0, 2], [-2, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [0, 0]];
const RIM = ink(INK.rim), GAP = ink(INK.deep, 150), LIGHT = ink(INK.ember), CORE = ink(INK.glow);

export interface Pieces {
  floor: Uint32Array; high: Uint32Array;
  /** Thickness of the arm at a pixel (0 = none), 1 where it stands up, distance to its middle, its way back to the gateway, whose. */
  rad: Float32Array; lift: Uint8Array; core: Float32Array; when: Uint16Array; whose: Uint8Array;
  /** Points of the beat by their place in it: x, y, layer, kind. */
  spots: number[][];
  /** The layer a pixel belongs to (0 floor, 1 high), or -1 where nothing may lie. */
  where: (x: number, y: number) => number;
}

/** By number of a possible break: whether it breaks there, and how the piece after it is moved. */
const cuts = new Map<number, readonly [boolean, number]>();
function cut(i: number): readonly [boolean, number] {
  let c = cuts.get(i);
  if (!c) {
    let j = i;
    while (hash(j, 5, 88) >= 0.66 && i - j < 6) j--;
    cuts.set(i, (c = [hash(i, 5, 88) < 0.66, 1 + ((hash(j, 6, 88) * MOVES.length) | 0)]));
  }
  return c;
}

/** Break everything on this screen that belongs to `who`, a few rows at a time. (x0, y0): its upper left pixel on the map. */
export function* breakUp(p: Pieces, who: number, x0: number, y0: number): Generator<void> {
  const own = ink(STRAINS[who]!.own[0]), own2 = ink(STRAINS[who]!.own[1]), was = [p.floor.slice(), p.high.slice()] as const, to = [p.floor, p.high] as const;
  const move = new Uint8Array(SN), layer = new Int8Array(SN).fill(-1), { rad, lift, core, when, whose } = p;
  const row = (y: number): void => {
    for (let x = 0, k = y * SW; x < SW; x++, k++) {
      if (whose[k] !== who) continue;
      const stands = rad[k]! > 0 && lift[k] === 1;
      if (!stands && was[0][k] !== RIM && was[1][k] !== RIM) continue;
      const at = p.where(x, y);
      if (at < 0) continue;
      const rim = was[at]![k] === RIM;
      if (!stands && !rim) continue;
      layer[k] = at;
      // The cut runs aslant, so the same step gives long pieces one way and short ones the other.
      const s = when[k]! + (x + x0 - (y + y0)) * 0.3 + 4096, i = Math.floor(s / PIECE), t = s - i * PIECE, [split, shift] = cut(i);
      if (split && !rim && t < 4.4 && rad[k]! > 0.95) {
        const thick = rad[k]! > 1.6;
        to[at]![k] = t < 2.7 ? (thick && core[k]! < 0.8 ? CORE : thick && core[k]! < 1.7 ? LIGHT : at === 0 ? GAP : RIM) : t < 3.8 ? own : own2;
      } else if (split && rim && t < 2.7) to[at]![k] = 0;
      else if (MOVES[shift - 1]![0] !== 0 || MOVES[shift - 1]![1] !== 0) move[k] = shift;
    }
  };
  for (let y = 0; y < SH; y++) { row(y); if (y % 16 === 15) yield; }
  // Take the moved pieces up, then lay them down again beside themselves.
  const lay = (): void => {
    for (let k = 0; k < SN; k++) if (move[k]) to[layer[k]!]![k] = 0;
    for (let k = 0; k < SN; k++) {
      if (!move[k]) continue;
      const [a, b] = MOVES[move[k]! - 1]!, x = k % SW, u = x + a, v = ((k / SW) | 0) + b, at = layer[k]!;
      if (u < 0 || v < 0 || u >= SW || v >= SH) continue;
      const q = v * SW + u, c = was[at]![k]!;
      if ((layer[q]! >= 0 ? layer[q] : p.where(u, v)) !== at) continue;
      // (an outline never covers the arm of the next piece)
      if (c === RIM && move[q] !== move[k] && rad[q]! > 0 && lift[q] === 1) continue;
      to[at]![q] = c; when[q] = when[k]!; whose[q] = who;
    }
  };
  lay();
  yield;
  for (const list of p.spots) {
    let n = 0;
    for (let i = 0; i < list.length; i += 4) {
      const x = list[i]!, y = list[i + 1]!, m = move[y * SW + x]!, u = m ? x + MOVES[m - 1]![0] : x, v = m ? y + MOVES[m - 1]![1] : y;
      if (m && (u < 0 || v < 0 || u >= SW || v >= SH || p.where(u, v) !== layer[y * SW + x])) continue;
      list[n] = u; list[n + 1] = v; list[n + 2] = list[i + 2]!; list[n + 3] = list[i + 3]!; n += 4;
    }
    list.length = n;
  }
  yield;
}
