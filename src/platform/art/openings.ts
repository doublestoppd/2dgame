// Holes in rock and doors in walls: cave mouths, burrows choked with glass, and
// doors nobody opens any more.
//
// A mouth is broken into the rock it lies in: everything round it is left to
// the renderer (terrain.ts paints the cliff behind), a few stones of the same
// rock make the rim, and a strip of trodden floor leads in.

import type { GameMap } from '../../core/mapFormat';
import { toCanvas, type Img } from './autotile';
import { darken, hash, mix, Pix } from './draw';
import { gate, IRON, PALE } from './fronts';
import { rockOf } from './terrain';
import { TILE_PAINTERS } from './tiles';

interface Hole { crack: string; dark: string; base: string; light: string; hi: string; deep: string; floor: string }
const HOLES: Record<string, Hole> = {
  cliff: { hi: '#d6cebb', light: '#a89f8e', base: '#7f786d', dark: '#5a544e', crack: '#38343a', deep: '#120f17', floor: '#5f5a58' },
  cliff_snow: { hi: '#f4fafa', light: '#b4c2d2', base: '#8291a8', dark: '#5c6a83', crack: '#414e66', deep: '#121724', floor: '#5f6f88' },
  cliff_sand: { hi: '#f3d49c', light: '#d9a96c', base: '#b98350', dark: '#8d5c3c', crack: '#6c4233', deep: '#24130f', floor: '#96643f' },
  cliff_dark: { hi: '#8a8096', light: '#5d5466', base: '#40384a', dark: '#2a2530', crack: '#16131b', deep: '#08060b', floor: '#3b3541' },
  cliff_bluff: { hi: '#dccfae', light: '#b3a387', base: '#8c7d66', dark: '#64574a', crack: '#3d3533', deep: '#140f10', floor: '#6d5f4e' },
  ice: { hi: '#ffffff', light: '#c3e3f1', base: '#94c2df', dark: '#6796c4', crack: '#4a78ab', deep: '#10203c', floor: '#5a8cb8' },
};
/** Half the width of the hole at a row, wandering a little; less than 0 above its head. */
const RIGHT = [-1, -1, -1, 0.6, 2.4, 3.4, 4, 4.4, 4.4, 4.8, 4.8, 5, 5, 5.4, 5.4, 5.8], LEFT = [-1, -1, -1, 1.8, 3.2, 3.8, 4.4, 4.4, 4.8, 4.6, 5, 5.2, 5, 5.4, 5.8, 5.8];
/** The stones of the rim: middle and half axes. */
const RIM = [[2.6, 13.4, 2, 2.4], [2, 9, 1.9, 2.3], [3.6, 5, 2.3, 2], [7.6, 2.8, 2.6, 1.8], [12, 4.4, 2.2, 2], [13.8, 8.6, 1.8, 2.2], [13.4, 13.2, 2, 2.5]] as const;

function mouth(p: Pix, c: Hole, kind: string, timber: boolean): void {
  if (!timber) for (const [cx, cy, rx, ry] of RIM) {
    const q = new Pix(16, 16);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d = Math.abs(nx) ** 2.6 + Math.abs(ny) ** 2.6;
      if (d <= 1) q.px(x, y, -nx * 0.6 - ny * 0.9 > 0.42 ? c.hi : nx * 0.7 + ny * 0.6 > 0.5 ? c.dark : -nx - ny > -0.1 ? c.light : c.base);
    }
    q.outline(c.crack);
    q.d.forEach((v, i) => { if (v !== null) p.d[i] = v; });
  }
  const span = timber ? 0.4 : 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const u = x + 0.5 - 7.8, w = u < 0 ? LEFT[y]! : RIGHT[y]!;
    if (w < 0 || Math.abs(u) > w - span) continue;
    const inner = w - span - Math.abs(u);
    // the inside: the left wall in the dark, the right one with a breath of light on it, the floor running in
    let v = c.deep;
    if (y > 11) v = mix(c.floor, c.deep, y > 14 ? 0 : y > 13 ? 0.25 : y > 12 ? 0.55 : 0.78);
    if (inner < 1.2) v = u < 0 ? darken(c.dark, 0.55) : mix(c.dark, c.deep, y < 6 ? 0.8 : 0.35);
    else if (kind === 'ice' && y <= 11) v = mix(c.crack, c.deep, 0.35 + Math.abs(y - 9) * 0.02 + (inner < 2.4 ? 0 : 0.35));
    p.px(x, y, v);
  }
  if (kind === 'ice') for (const [x, y, n] of [[4, 5, 4], [6, 4, 3], [8, 3, 5], [10, 4, 2], [11, 5, 4]] as const) for (let i = 0; i < n; i++) p.px(x, y + i, i === 0 ? '#ffffff' : i < n - 1 ? '#dff1f8' : '#96c2e0');
  if (timber) {
    // props and a lintel: this one was dug by hand
    for (const [x, s] of [[1, 1], [12, -1]] as const) for (let y = 4; y < 16; y++) { const k = x + (s > 0 ? (y < 9 ? 1 : 0) : y < 9 ? 0 : 1) - 0; p.rect(k, y, 3, 1, '#80624a'); p.px(k, y, '#c9ae8e'); p.px(k + 2, y, '#4a3527'); p.px(k - 1, y, '#241a16'); p.px(k + 3, y, '#241a16'); }
    p.rect(0, 1, 16, 5, '#241a16'); p.rect(1, 2, 14, 3, '#8f7053'); p.rect(1, 2, 14, 1, '#c9ae8e'); p.rect(1, 4, 14, 1, '#5c4433'); p.px(3, 3, '#3a2a22'); p.px(12, 3, '#3a2a22');
  }
}
/** Glass the hole was melted through: it grows in from the edges and leaves a dark gap nobody fits through. */
function glazed(p: Pix, seed: number): void {
  const shards: readonly (readonly [number, number, number, number, number])[] = seed % 2 ? [[4, 16, 5, 6, 3], [8, 16, 7.4, 8, 3.4], [12, 16, 10.6, 5, 3], [4.6, 4, 6.6, 10, 2.2], [11, 4, 9.6, 9, 2]] : [[3.6, 16, 5.4, 8, 3], [7.4, 16, 8.6, 5.6, 3], [12, 16, 11, 8, 3], [6.4, 3, 7.4, 8, 2.4], [11.4, 5, 9.4, 11, 2]];
  for (const [bx, by, tx, ty, w] of shards) {
    const q = new Pix(16, 16);
    q.poly([bx - w / 2 - 0.4, by, bx + w / 2 + 0.4, by, tx + 0.5, ty, tx - 0.5, ty], '#b9a35a');
    const s = Math.sign(by - ty);
    q.map((x, y) => { const k = (y + 0.5 - ty) / (by - ty), mid = tx + (bx - tx) * k; return Math.abs(y + 0.5 - ty) < 1.2 && s > 0 ? '#fffbe0' : x + 0.5 < mid - 0.3 ? '#e9dc9a' : x + 0.5 < mid + 0.6 ? '#b4b062' : '#6d8a58'; });
    q.outline('#3a3a24');
    q.d.forEach((v, i) => { if (v !== null) p.d[i] = v; });
  }
}
const images = new Map<string, Img | null>();
/** The mouth on a cell of rock: laid over the cliff that terrain.ts has painted there. */
export function mouthImage(map: GameMap, tx: number, ty: number, id: string): Img | null {
  let kind = 'cliff';
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1]] as const) { if (tx + dx < 0 || ty + dy < 0 || tx + dx >= map.width) continue; const r = rockOf(map, tx + dx, ty + dy); if (r) { kind = r; break; } }
  const below = ty + 1 < map.height ? map.palette[(map.layers.ground[(ty + 1) * map.width + tx] ?? 0) - 1] : undefined;
  const timber = kind === 'cliff_dark' && below === 'highland', seed = Math.floor(hash(tx, ty, 251) * 2);
  const key = `${kind}${timber ? '+' : ''}${id === 'cave_shut' ? `*${seed}` : ''}`;
  let r = images.get(key);
  if (r === undefined) {
    const p = new Pix(16, 16);
    mouth(p, HOLES[kind] ?? HOLES.cliff!, kind, timber);
    if (id === 'cave_shut') glazed(p, seed);
    images.set(key, (r = toCanvas([p])));
  }
  return r;
}
/** A doorway in the wall of a dungeon that stands in the open; the wall itself is painted first. */
export function wallDoor(theme: string): Img | null {
  let r = images.get(theme);
  if (r === undefined) {
    const p = new Pix(16, 16);
    gate(p, 8, 4, 16, 5, theme === 'd08' ? PALE : IRON, { frame: 2 });
    images.set(theme, (r = toCanvas([p])));
  }
  return r;
}

// a mouth without a map: what the palette of the editor shows
TILE_PAINTERS.cave_shut = (p) => { p.fill('#b98350'); mouth(p, HOLES.cliff_sand!, 'cliff_sand', false); glazed(p, 1); };
/** A door that is shut for good: planks nailed over it, a stone jamb to either side. */
TILE_PAINTERS.door_shut = (p) => {
  p.fill('#5c4433');
  for (let x = 2; x < 14; x++) for (let y = 2; y < 16; y++) p.px(x, y, (x - 2) % 4 === 3 ? '#3a2a22' : (x - 2) % 4 === 0 ? '#8a6a4e' : '#6b5140');
  p.rect(0, 0, 16, 2, '#a89f8e'); p.rect(0, 0, 16, 1, '#d6cebb'); p.rect(0, 2, 2, 14, '#a89f8e'); p.rect(0, 2, 1, 14, '#d6cebb'); p.rect(14, 2, 2, 14, '#7f786d'); p.rect(2, 2, 12, 1, '#241a16'); p.rect(2, 3, 1, 13, '#241a16'); p.rect(13, 3, 1, 13, '#3a2a22'); p.rect(0, 15, 16, 1, '#38343a');
  for (const [y0, y1] of [[5, 7], [12, 10]] as const) for (let x = 0; x < 16; x++) { const y = Math.round(y0 + ((y1 - y0) * x) / 15); p.px(x, y - 2, '#241a16'); p.px(x, y - 1, '#d9b98c'); p.px(x, y, '#b08a60'); p.px(x, y + 1, '#8a6846'); p.px(x, y + 2, '#241a16'); if (x === 2 || x === 13) p.px(x, y, '#3a3542'); }
};
/** Where many feet have gone in and out: the ground a little lighter, two or three marks. */
TILE_PAINTERS.trodden = (p) => {
  for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) {
    const d = Math.abs(x + 0.5 - 8) / (6 - y * 0.18) + y / 15 + (hash(x >> 1, y >> 1, 252) - 0.5) * 0.35;
    if (d < 0.62) p.px(x, y, '#fff1cf38'); else if (d < 0.95) p.px(x, y, '#fff1cf1c');
  }
  for (const [x, y] of [[6, 3], [9, 6], [6, 9]] as const) { p.rect(x, y, 2, 1, '#1f1a2438'); p.px(x, y + 1, '#1f1a2424'); }
};
