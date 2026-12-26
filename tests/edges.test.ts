// Water and drops have an edge the hero can hang over: his box may stand half on it when he is hit, rolls or lands
// there. Nothing that happens to him in that moment may carry him into a wall.

import { describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import { TERRAIN, type GameMap } from '../src/core/mapFormat';
import type { Game } from '../src/game/game';
import { shippedMaps, sim } from './helpers';

const MAPS = shippedMaps();
const SOLID = (k: number): boolean => k === TERRAIN.solid;
const WAYS = [...Array(16).keys()].map((i) => ({ x: Math.cos((i / 16) * 2 * Math.PI), y: Math.sin((i / 16) * 2 * Math.PI) }));

/** The tiles of solid ground the box is in by more than a hair. */
function inWall(g: Game, x: number, y: number): boolean {
  for (const [px, py] of [[0.1, 0.1], [PLAYER.hitboxW - 0.1, 0.1], [0.1, PLAYER.hitboxH - 0.1], [PLAYER.hitboxW - 0.1, PLAYER.hitboxH - 0.1]] as const) if (SOLID(g.terrain(Math.floor((x + px) / TILE), Math.floor((y + py) / TILE)))) return true;
  return false;
}
function floors(map: GameMap): [number, number][] {
  const out: [number, number][] = [];
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= map.width || y >= map.height ? TERRAIN.solid : map.collision[y * map.width + x]!);
  for (let y = 1; y < map.height - 1; y++) {
    for (let x = 1; x < map.width - 1; x++) {
      if (at(x, y) !== TERRAIN.floor) continue;
      const near = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dy]) => at(x + dx!, y + dy!));
      // Beside water or a drop, and a wall near enough to be carried into.
      if (near.some((k) => k === TERRAIN.deep || k === TERRAIN.pit) && near.some(SOLID)) out.push([x, y]);
    }
  }
  return out;
}

describe('the edge of water and of a drop', () => {
  for (const [id, vest] of [['overworld', false], ['d01_f1', false], ['d02_f1', true], ['d03_f1', true]] as const) {
    it(`never carries him through a wall (${id}, ${vest ? 'with' : 'without'} the vest)`, () => {
      const map = MAPS.get(id)!;
      const s = sim(MAPS, id, map.entities.find((e) => e.type === 'spawn')!.id);
      const g = s.g;
      g.setFlag('has_vest', vest);
      // (Only the ground counts here; four hundred things that stand about would only make it slow.)
      g.actors = [];
      const cells = floors(map);
      expect(cells.length).toBeGreaterThan(0);
      const bad: string[] = [];
      let hung = 0;
      // (The overworld has a great many: every other one will do, from another one for each way he leans.)
      const every = id === 'overworld' ? 2 : 1;
      for (const [n, [tx, ty]] of cells.entries()) {
        for (const [wi, w] of WAYS.entries()) {
          if ((n + wi) % every !== 0) continue;
          // Hanging over the edge as far as he ever does: half his box.
          for (const reach of [0, 0.5]) {
            const x = tx * TILE + (TILE - PLAYER.hitboxW) / 2 + w.x * (reach * PLAYER.hitboxW + 3);
            const y = ty * TILE + (TILE - PLAYER.hitboxH) / 2 + w.y * (reach * PLAYER.hitboxH + 4);
            if (inWall(g, x, y)) continue;
            if (g.blocked(x, y, PLAYER.hitboxW, PLAYER.hitboxH, 'player', null)) hung++;
            // A roll and a blow, any way: the box is moved like the player and like somebody thrown.
            for (const v of WAYS) {
              const o = { x, y, w: PLAYER.hitboxW, h: PLAYER.hitboxH };
              for (let i = 0; i < 12; i++) g.move(o, v.x * 3.4, v.y * 3.4, 'player');
              if (inWall(g, o.x, o.y) && bad.length < 10) bad.push(`from ${(x / TILE).toFixed(2)},${(y / TILE).toFixed(2)} to ${(o.x / TILE).toFixed(2)},${(o.y / TILE).toFixed(2)}`);
            }
          }
        }
      }
      expect(bad).toEqual([]);
      expect(hung).toBeGreaterThan(0);
    });
  }

  it('is where a real roll and a real blow leave him in a free place', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const g = s.g;
    g.setFlag('has_vest', false);
    const all = floors(MAPS.get('overworld')!);
    const bad: string[] = [];
    for (let n = 0; n < all.length; n += 23) {
      const [tx, ty] = all[n]!;
      for (let i = 0; i < 16; i += 2) {
        for (const how of ['roll', 'blow'] as const) {
          if (g.map.id !== 'overworld' || g.script.active || g.p.dead) return;
          g.save.hp = 6;
          s.place(tx, ty);
          s.step(2);
          const v = WAYS[(i + (n % 2)) % 16]!;
          if (how === 'roll') for (let k = 0; k < 24; k++) s.step(1, v, k === 1 ? ['dodge'] : []);
          else {
            g.hurt(1, g.p.x - v.x * 20, g.p.y - v.y * 20);
            s.step(30);
          }
          if (inWall(g, g.p.x, g.p.y) && !g.p.dead) bad.push(`${how} from ${tx},${ty}`);
          s.step(40);
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('holds for bodies too: whoever stands in somebody can get out, but not through a hedge', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const g = s.g;
    const brush = g.actor('gate_brush_h9e')!;
    const man = g.spawn('npc', brush.x - TILE + 1, brush.y + 4, { name: 'x' }, 'in_the_way');
    man.solid = true;
    const o = { x: man.x + 3, y: man.y + 1, w: PLAYER.hitboxW, h: PLAYER.hitboxH };
    expect(g.blocked(o.x, o.y, o.w, o.h, 'player', null)).toBe(true);
    for (let i = 0; i < 40; i++) g.move(o, 2, 0, 'player');
    expect(o.x + o.w).toBeLessThanOrEqual(brush.x + 0.01);
    for (let i = 0; i < 40; i++) g.move(o, -2, 0, 'player');
    expect(o.x + o.w).toBeLessThan(man.x);
  });
});
