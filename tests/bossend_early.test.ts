// The stone, its seal and the ring in the halls of d02 to d05 (content-src/maps): the fight must not suffer from them.
import { describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import { TERRAIN, type MapEntity } from '../src/core/mapFormat';
import '../src/game/bosses';
import { sealed, stoneAt } from '../src/game/bossend';
import type { Actor } from '../src/game/types';
import { shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
const HALLS = ['d02', 'd03', 'd04', 'd05'].map((id) => {
  const map = [...maps.values()].find((m) => m.entities.some((e) => e.type === 'relic' && e.props.dungeon === id))!;
  const of = (type: string): MapEntity => map.entities.find((e) => e.type === type && e.props.dungeon === id)!;
  const relic = of('relic');
  const room = map.entities.find((e) => e.type === 'room' && relic.x >= e.x && relic.y >= e.y && relic.x < e.x + e.w && relic.y < e.y + e.h)!;
  return { id, map, relic, ring: of('wayring'), room };
});
type Hall = (typeof HALLS)[number];
const enter = (h: Hall): { s: Sim; stone: Actor } => {
  const s = sim(maps, h.map.id, h.map.entities.find((e) => e.type === 'spawn')!.id);
  return { s, stone: s.g.actors.find((a) => a.type === 'relic')! };
};

describe.each(HALLS.map((h) => [h.id, h] as const))('%s', (_id, h) => {
  it('the seal never throws him into water or a pit, from whichever side he comes', () => {
    const { s, stone } = enter(h);
    const { g } = s;
    let pushes = 0;
    g.actors = g.actors.filter((a) => a.type !== 'boss'); // (only the seal is on trial here)
    for (let dy = -14; dy <= 18; dy += 4) for (let dx = -14; dx <= 20; dx += 4) {
      const x = stone.x + dx;
      const y = stone.y + dy;
      const at = (): number => g.terrainAtPx(g.p.x + PLAYER.hitboxW / 2, g.p.y + PLAYER.hitboxH / 2);
      if (g.blocked(x, y, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge') || g.terrainAtPx(x + 5, y + 4) !== TERRAIN.floor) continue;
      s.place(h.relic.x, h.relic.y);
      Object.assign(g.p, { x, y, kx: 0, ky: 0 });
      stone.d.shoved = -9;
      g.sfx.length = 0;
      const hp = g.save.hp;
      s.step(1);
      if (!g.sfx.includes('seal_push')) continue;
      pushes++;
      for (let i = 0; i < 30; i++) {
        s.step(1);
        expect(at(), `from ${dx},${dy}`).toBe(TERRAIN.floor);
      }
      expect(g.save.hp).toBe(hp);
    }
    expect(pushes).toBeGreaterThan(5);
    expect(sealed(stone)).toBe(true);
  });

  it('nothing that the fight needs is hidden behind the seal or under the ring', () => {
    const { stone } = enter(h);
    // The bands of the seal (without its chains) and the round of the ring, in map pixels.
    const m = stoneAt(stone);
    const seal = { x: m.x - 15, y: m.y - 17, w: 30, h: 34 };
    const over = (r: typeof seal, x: number, y: number): boolean => r.x < (x + 1) * TILE && r.x + r.w > x * TILE && r.y < (y + 1) * TILE && r.y + r.h > y * TILE;
    const [rx, ry] = [(h.ring.x + 1) * TILE, (h.ring.y + 1) * TILE];
    const inRing = (x: number, y: number): boolean => Math.hypot(rx - Math.max(x * TILE, Math.min(rx, (x + 1) * TILE)), ry - Math.max(y * TILE, Math.min(ry, (y + 1) * TILE))) < 20;
    for (const e of h.map.entities) if (['conduit', 'boss', 'door', 'turbine', 'plate'].includes(e.type)) {
      expect(over(seal, e.x, e.y), `the seal over ${e.id}`).toBe(false);
      expect(inRing(e.x, e.y), `the ring under ${e.id}`).toBe(false);
    }
    expect(over(seal, h.ring.x, h.ring.y) || over(seal, h.ring.x + 1, h.ring.y + 1)).toBe(false);
    // He can walk past the stone: the cells round it that are not wall are floor, and two of them lie in front of it.
    const at = (x: number, y: number): number => h.map.collision[y * h.map.width + x]!;
    const [ix, iy] = { n: [0, 1], e: [-1, 0], w: [1, 0] }[h.relic.props.wall as 'n' | 'e' | 'w'] as [number, number];
    for (let k = 1; k <= 3; k++) expect(at(h.relic.x + ix * k, h.relic.y + iy * k)).toBe(TERRAIN.floor);
    // It hangs at its wall, not in the open.
    expect(at(h.relic.x - ix, h.relic.y - iy)).toBe(TERRAIN.solid);
  });
});
