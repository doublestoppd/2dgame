// Low steps in the ground (the `ledge_*` tiles, src/platform/art/joined.ts):
// where one ends in the open it dies away, where two meet nothing gapes.

import { describe, expect, it } from 'vitest';
import '../src/platform/art';
import { Pix } from '../src/platform/art/draw';
import { buildingVariantAt } from '../src/platform/art/tiles_buildings';
import { inMass, paintRock } from '../src/platform/art/terrain';
import { TILE_PAINTERS } from '../src/platform/art/tiles';
import { shippedMaps } from './helpers';

const map = shippedMaps().get('overworld')!;
const obj = (x: number, y: number): string => map.palette[map.layers.objects[y * map.width + x]! - 1] ?? '';
const paint = (x: number, y: number): Pix => {
  const p = new Pix(16, 16);
  TILE_PAINTERS[buildingVariantAt(obj(x, y), map, 'objects', x, y)]!(p, 0);
  return p;
};
/** Solid pixels (no shade) along one side of a tile, or so many pixels further in. */
const rim = (p: Pix, side: 'n' | 'e' | 's' | 'w', d = 0): number => [...Array(16).keys()].filter((i) => {
  const c = side === 'n' ? p.get(i, d) : side === 's' ? p.get(i, 15 - d) : side === 'w' ? p.get(d, i) : p.get(15 - d, i);
  return c != null && c.length < 8;
}).length;
const cells: { x: number; y: number; id: string }[] = [];
for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (/^ledge_[swe]$/.test(obj(x, y))) cells.push({ x, y, id: obj(x, y) });
const where = (x: number, y: number): string => `${String.fromCharCode(65 + Math.floor(x / 10))}${Math.floor(y / 9) + 1} (${x % 10}, ${y % 9})`;
const STEP = /^(ledge_|turf_turn)/;

describe('low steps', () => {
  it('there are some to look at', () => expect(cells.length).toBeGreaterThan(40));
  it('an open end dies away into the ground', () => {
    const cut: string[] = [];
    let ends = 0;
    for (const { x, y, id } of cells) {
      const along = id === 'ledge_s' ? ([[-1, 0, 'w'], [1, 0, 'e']] as const) : ([[0, -1, 'n'], [0, 1, 's']] as const);
      for (const [dx, dy, side] of along) {
        const next = obj(x + dx, y + dy);
        // (a corner is no end, and neither is a wall, a rock or the edge of a cliff; the broken floor of the temple has its own)
        const around = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => (i || j) && obj(x + i, y + j))).filter((o) => o && STEP.test(o) && o !== id);
        if (next !== '' && !/tuft|flower|pebbles|^rock$|^sail_/.test(next)) continue;
        if (around.length > 0 || /^d08/.test(map.palette[map.layers.ground[y * map.width + x]! - 1] ?? '')) continue;
        ends++;
        const p = paint(x, y), n = [0, 1, 2, 3, 4, 5].map((d) => rim(p, side, d));
        // thin at its last pixels, and no more than half its height a third of a cell further in
        if (n[0]! > 1 || n.reduce((a, b) => a + b) > 22) cut.push(`${where(x, y)} ${side}: ${n}`);
      }
    }
    expect(cut).toEqual([]);
    expect(ends).toBeGreaterThan(5);
  });
  it('a run is closed from cell to cell and round its corners', () => {
    const gaps: string[] = [];
    for (const { x, y } of cells) for (const [dx, dy, a, b] of [[1, 0, 'e', 'w'], [0, 1, 's', 'n']] as const) {
      const here = obj(x, y), next = obj(x + dx, y + dy);
      if (!STEP.test(next) || (dx === 1 ? here !== 'ledge_s' && next !== 'ledge_s' : here === 'ledge_s' && next === 'ledge_s')) continue;
      const m = rim(paint(x, y), a), n = rim(paint(x + dx, y + dy), b);
      if (m < 3 || n < 3) gaps.push(`${where(x, y)} ${here} ${m} | ${next} ${n}`);
    }
    expect(gaps).toEqual([]);
  });
  it('nothing of the ground shows between a step and the rock or the boulder it runs up to', () => {
    const open: string[] = [];
    let rocks = 0, stones = 0;
    for (const { x, y, id } of cells) for (const [dx, dy] of id === 'ledge_s' ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]]) {
      const [nx, ny] = [x + dx!, y + dy!];
      if (Math.floor(nx / 10) !== Math.floor(x / 10) || Math.floor(ny / 9) !== Math.floor(y / 9)) continue;
      const rock = inMass(map, nx, ny) && !/^(cliff_stairs|ledge)/.test(obj(nx, ny));
      if (!rock && obj(nx, ny) !== 'boulder') continue;
      if (rock) rocks++; else stones++;
      const sheet = rock ? paintRock(map, nx, ny) : null, p = rock ? null : paint(nx, ny);
      const solid = (px: number, py: number): boolean => (sheet ? sheet.d[(py * 16 + px) * 4 + 3] === 255 : (p!.get(px, py)?.length ?? 9) < 8);
      // along the face of the step, from the border to the middle of the cell
      for (const at of id === 'ledge_s' ? [6, 8, 10] : id === 'ledge_w' ? [5, 7, 9] : [7, 9, 11]) for (let k = 0; k < 7; k++) {
        const px = dx ? (dx < 0 ? 15 - k : k) : at, py = dy ? (dy < 0 ? 15 - k : k) : at;
        if (!solid(px, py)) open.push(`${where(x, y)} ${id} -> ${obj(nx, ny)} at ${px}, ${py}`);
      }
    }
    expect(open).toEqual([]);
    expect([rocks > 8, stones]).toEqual([true, 2]);
  });
});
