// The two things every boss hall needs for its end (src/game/bossend.ts): the stone in its seal, on the floor cell in
// front of the wall it hangs at, and the ring that leads out, 2 x 2 cells. Choose the stone's cell so that it is in the
// picture when the hero walks in and nothing in the fight needs that cell; the ring so that it is in the picture from
// the stone, clear of the line to the door. Cells are counted in the room, its wall ring included (0, 0 = corner).
import type { MapBuilder } from './builder';
import { CELL_H, CELL_W } from './dungeon';

export interface BossEnd { dungeon: string; /** Grid cell of the hall's top left corner. */ room: readonly [number, number]; stone: readonly [number, number]; wall: 'n' | 'e' | 'w'; ring: readonly [number, number]; id?: string }

export function bossEnd(b: MapBuilder, o: BossEnd): void {
  const x = o.room[0] * CELL_W;
  const y = o.room[1] * CELL_H;
  b.ent('relic', x + o.stone[0], y + o.stone[1], { dungeon: o.dungeon, wall: o.wall }, o.id ?? 'relic');
  b.ent('wayring', x + o.ring[0], y + o.ring[1], { dungeon: o.dungeon }, 'wayring', 2, 2);
}
