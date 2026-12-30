// The ancient tablet of a miniboss room (src/game/tablet.ts), 3 cells wide and 2 deep; the slab rises over the wall behind
// it. Choose its cell so that it stands against a wall, is in the picture from the hero's first step into the room, clear
// of the hearts (left) and the counters (right) in the corners, and leaves no nook beside it: no way in that is only one
// cell wide and ends behind it. Cells are counted in the room, its wall ring included (0, 0 = corner).
import type { MapBuilder } from './builder';
import { CELL_H, CELL_W } from './dungeon';

export interface Tablet { spell: string; /** The miniboss: its entity id, and the flag it leaves behind when it falls. */ boss: string; flag: string; /** Grid cell of the room's top left corner. */ room: readonly [number, number]; at: readonly [number, number] }

export function tablet(b: MapBuilder, o: Tablet): void {
  b.ent('tablet', o.room[0] * CELL_W + o.at[0], o.room[1] * CELL_H + o.at[1], { spell: o.spell, flag: o.flag, boss: o.boss }, 'tablet', 3, 2);
}
