// Sick leaves. The trees and small plants of a screen are laid over themselves
// once more, in the colours of the sickness, on the sheets that lie over them:
// so nothing of the living picture is touched, and when the sheet falls to
// flakes the green is there under it.

import type { Pix } from '../art/draw';
import { hash, Pix as Picture } from '../art/draw';
import { tileInfo, variantAt } from '../art/autotile';
import { propLook } from '../art/props';
import { inMass, standsIn } from '../art/terrain';
import { TILE_PAINTERS } from '../art/tiles';
import { buildingVariantAt } from '../art/tiles_buildings';
import { treeAt, TREE_H, TREE_W, TREE_X } from '../art/trees';
import type { Net } from './net';
import { grain, ink, noise, SH, SW } from './tone';
import { strainOf } from './strains';

/** Small plants that sicken too (one cell each, nothing over their heads). */
const PLANTS = /^(bush|snow_bush|berry_bush|fern|grass_tuft|flower_(red|blue|white)|clover)$/;

/** A bed of reeds is one plant over many cells: it sickens in patches, not cell by cell. */
const REEDS = /^(tall_reeds|cattail|reeds)$/;

const bits = new WeakMap<Pix, Uint32Array>();
/** The same picture as bytes. */
export function packed(p: Pix): Uint32Array {
  let r = bits.get(p);
  if (!r) { r = new Uint32Array(p.d.length); for (let i = 0; i < r.length; i++) { const c = p.d[i]; if (c && c[0] === '#') r[i] = ink(c, c.length === 9 ? parseInt(c.slice(7), 16) : 255); } bits.set(p, r); }
  return r;
}
const plants = new Map<string, Uint32Array>();
function plant(id: string, v: number): Uint32Array {
  const key = `${id}~${v}`;
  let r = plants.get(key);
  if (!r) { const p = new Picture(16, 16); TILE_PAINTERS[id]?.(p, 0, v); plants.set(key, (r = packed(p))); }
  return r;
}
const leaves = new Map<number, Uint32Array>();
const leafOf = (who: number): Uint32Array => { let r = leaves.get(who); if (!r) leaves.set(who, (r = Uint32Array.from(strainOf(who).leaf.map((c) => ink(c))))); return r; };
const half = (a: number, b: number, k: number): number => { const f = (s: number): number => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k) << s; return (0xff000000 | f(0) | f(8) | f(16)) >>> 0; };
const WOOD = ink('#3a2438'), TIRED = ink('#7a6a4a');

/** One pixel of a plant, by how sick it is: 1 spotted, 2 sick through and through, 3 thin as well. */
function sick(c: number, level: number, n: number, low: number, leaf: Uint32Array): number {
  const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255, l = r * 0.3 + g * 0.55 + b * 0.15;
  if (r > g * 1.08) return half(c, WOOD, level === 1 ? 0.25 : 0.55);
  if (level === 1 && n + low * 0.22 < 0.6) return half(c, TIRED, 0.26);
  const k = l < 42 ? 0 : l < 66 ? 1 : l < 92 ? 2 : l < 124 ? 3 : l < 165 ? 4 : 5;
  return level === 3 && n > 0.6 ? leaf[k > 2 ? 1 : 0]! : leaf[k]!;
}
export const levelAt = (s: number, x: number, y: number): number => { const t = s + (hash(x, y, 961) - 0.5) * 0.24; return t < 0.3 ? 0 : t < 0.62 ? 1 : t < 0.88 ? 2 : 3; };

/** Yields after every row of cells; true when something was painted. */
export function* flora(net: Net, open: number, x0: number, y0: number, high: Uint32Array, crown: Uint32Array, when: Uint16Array, whose: Uint8Array): Generator<boolean> {
  const map = net.land.map, W = map.width, t = noise(), tx0 = x0 >> 4, ty0 = y0 >> 4;
  const lay = (src: Uint32Array, w: number, from: number, to: number, X: number, Y: number, out: Uint32Array, level: number, who: number, shift: number): boolean => {
    const leaf = leafOf(who);
    let any = false;
    for (let y = Math.max(from, -Y); y < to && y + Y < SH; y++) for (let x = Math.max(0, -X); x < w && x + X < SW; x++) {
      const c = src[y * w + x]!;
      if (c >>> 24 < 250) continue;
      const k = (y + Y) * SW + x + X;
      // (A healthy one in front of a sick one, or of an arm: it covers it.)
      if (level === 0) { out[k] = 0; continue; }
      out[k] = sick(c, level, grain(t.n8, x + shift * 29, y + shift * 13) * 0.6 + grain(t.n16, x + shift * 29, y + shift * 13) * 0.4, y / to, leaf);
      whose[k] = who; any = true;
      if (when[k] === 0) when[k] = 1;
    }
    return any;
  };
  const illOf = (u: number, v: number): number => { const q = Math.max(0, Math.min(map.height - 1, v)) * W + Math.max(0, Math.min(W - 1, u)); return (open >> net.whose[q]!) & 1 ? net.ill[q]! : 0; };
  const bed = (id: string, tx: number, ty: number, who: number): boolean => {
    const s: number[] = [];
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s.push(illOf(tx + a, ty + b));
    if (Math.max(...s) < 0.2) return false;
    const src = plant(buildingVariantAt(id, map, 'objects', tx, ty), 0), leaf = leafOf(who);
    let any = false;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const c = src[y * 16 + x]!;
      if (c >>> 24 < 250) continue;
      const X = tx * 16 + x, Y = ty * 16 + y, a = (x + 8) >> 4, b = (y + 8) >> 4, u = ((x + 8) & 15) / 16, v = ((y + 8) & 15) / 16, q = b * 3 + a;
      const l = (s[q]! * (1 - u) + s[q + 1]! * u) * (1 - v) + (s[q + 3]! * (1 - u) + s[q + 4]! * u) * v + (grain(t.n16, X + 90, Y + 17) - 0.5) * 0.75 + (grain(t.n4, X * 2, Y) - 0.5) * 0.3;
      if (l < 0.47) continue;
      const k = (Y - y0) * SW + X - x0;
      high[k] = sick(c, 2, 0, 0, leaf);
      whose[k] = who; any = true;
      if (when[k] === 0) when[k] = 1;
    }
    return any;
  };
  for (let ty = Math.max(0, ty0 - 1); ty <= Math.min(map.height - 1, ty0 + 10); ty++) {
    let any = false;
    for (let tx = Math.max(0, tx0 - 1); tx <= Math.min(W - 1, tx0 + 10); tx++) {
      const i = ty * W + tx, r = map.layers.objects[i];
      if (!r) continue;
      const whom = net.whose[i]!, level = (open >> whom) & 1 ? levelAt(net.ill[i]!, tx, ty) : 0, id = map.palette[r - 1] ?? '';
      const tree = treeAt(map, tx, ty), X = tx * 16 - x0, Y = ty * 16 - y0;
      if (tree) {
        const src = packed(tree.pix), dx = X + tree.dx - TREE_X, dy = Y + tree.dy - 16, tied = map.layers.foreground[i];
        const l = tied && map.palette[tied - 1] === 'ribbon' ? 0 : level;
        // (One that stands in water keeps the ring round its trunk.)
        any = lay(src, TREE_W, 16 - tree.dy, tree.wet ? 25 : TREE_H, dx, tree.wet ? Y - 16 : dy, high, l, whom, (tx + ty) % 3) || any;
        if (tree.tall) any = lay(src, TREE_W, 0, 16 - tree.dy, dx, dy, crown, l, whom, (tx + ty) % 3) || any;
      } else if (REEDS.test(id)) {
        if (tx >= tx0 && ty >= ty0 && tx < tx0 + 10 && ty < ty0 + 9 && !net.land.dear[i] && !net.land.clean[i]) any = bed(id, tx, ty, whom) || any;
        if (tx % 4 === 3) yield any; // (each is a picture of its own, painted here for the first time)
      } else if (level > 0 && PLANTS.test(id) && !net.land.dear[i] && !inMass(map, tx, ty) && !standsIn(map, tx, ty, id)) {
        const look = propLook(id, map, 'objects', tx, ty);
        any = lay(plant(id, look >= 0 ? look : variantAt(tileInfo(id), tx, ty)), 16, 0, 16, X, Y, high, level, whom, (tx + ty) % 3) || any;
      }
    }
    yield any;
  }
}
