import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TILE_BY_ID } from '../src/core/tileset';
import { Pix } from '../src/platform/art/draw';
import { MILL_STEPS, MILLS, millFrame, millSails, millStep, paintSails, sailWay, STUMP } from '../src/platform/art/mill';
import '../src/platform/art/plains';
import { millsOf, millTower } from '../src/platform/mills';

const world = JSON.parse(readFileSync(new URL('../public/maps/overworld.json', import.meta.url), 'utf8'));
const [great, small] = MILLS as [(typeof MILLS)[0], (typeof MILLS)[0]];

describe('the windmill', () => {
  it('goes round in at least 12 different pictures to the quarter', () => {
    for (const mill of MILLS) {
      const tower = millTower(mill), seen = new Set<string>();
      for (let s = 0; s < MILL_STEPS; s++) seen.add(JSON.stringify(millFrame(mill, tower, millSails(mill, s)).d));
      // the great mill lacks a sail: every step of the whole turn looks different; the small one repeats each quarter
      expect(seen.size).toBeGreaterThanOrEqual(mill.lost === undefined ? 12 : 48);
      const quarter = new Set<string>();
      for (let s = 0; s < MILL_STEPS / 4; s++) quarter.add(JSON.stringify(millFrame(mill, tower, millSails(mill, s)).d));
      expect(quarter.size).toBeGreaterThanOrEqual(12);
    }
  });

  it('keeps every sail equally long and whole at each step, inside the picture', () => {
    for (const mill of MILLS) for (let s = 0; s < MILL_STEPS; s++) {
      // room on every side, so that nothing is cut off unseen
      const wide = { ...mill, w: 80, h: 80, hub: [40, 40] as const }, p = new Pix(80, 80), cut = new Pix(mill.w, mill.h);
      paintSails(p, wide, s);
      paintSails(cut, mill, s);
      const count = (q: Pix): number => q.d.filter((c) => c != null).length;
      expect(count(cut), `step ${s}: cut off at the edge`).toBe(count(p));
      const long: number[] = [], area: number[] = [];
      for (let k = 0; k < 4; k++) {
        const [ax, ay] = sailWay(s, k);
        let far = 0, n = 0;
        for (let y = 0; y < 80; y++) for (let x = 0; x < 80; x++) {
          const dx = x + 0.5 - 40, dy = y + 0.5 - 40, t = dx * ax + dy * ay, j = dy * ax - dx * ay;
          if (p.get(x, y) == null || j < -1 || j > mill.wide || t < mill.from) continue;
          far = Math.max(far, t);
          n++;
        }
        if (k === mill.lost) expect(far).toBeLessThan(STUMP + 2.5);
        else { long.push(far); area.push(n); }
      }
      expect(Math.min(...long), `step ${s}`).toBeGreaterThan(mill.long - 1);
      expect(Math.max(...long), `step ${s}`).toBeLessThanOrEqual(mill.long);
      expect(Math.max(...area) / Math.min(...area), `step ${s}`).toBeLessThan(1.15);
    }
  });

  it('turns steadily one way, never by a jump', () => {
    for (const mill of MILLS) {
      const seen = new Set<number>();
      let last = millStep(mill, 0);
      for (let i = 1; i <= 60 * 40; i++) {
        const now = millStep(mill, i / 60), by = (now - last + MILL_STEPS) % MILL_STEPS;
        expect(by).toBeLessThanOrEqual(1);
        seen.add((last = now));
      }
      expect(seen.size).toBe(MILL_STEPS);
    }
  });

  it('stands on its hill with three sails, its tower still and its walls where they were', () => {
    const at = millsOf(world);
    expect(at.map((m) => [m.mill.tile, m.x / 16, m.y / 16])).toEqual([['mill_00', 54, 72]]);
    expect(great.lost).toBeDefined();
    expect(small.lost).toBeUndefined();
    for (const id of ['mill_00', 'mill_13', 'windmill_tl', 'windmill_br']) expect(TILE_BY_ID.get(id)?.frames ?? 1).toBe(1);
    // one may walk beside the foot, under the sails
    const cell = (x: number, y: number): string | undefined => world.palette[world.layers.objects[(72 + y) * world.width + 50 + x] - 1];
    for (const y of [2, 3]) { expect(cell(4, y)).toBeUndefined(); expect(cell(7, y)).toBeUndefined(); expect(cell(5, y)).toBe(`mill_1${y}`); expect(cell(6, y)).toBe(`mill_2${y}`); }
  });
});
