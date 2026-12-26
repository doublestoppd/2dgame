// Small maps and small words for the tests about Echo.

import { TERRAIN, type GameMap, type MapEntity } from '../src/core/mapFormat';
import type { FxEvent } from '../src/game/fx/events';
import type { Actor } from '../src/game/types';
import { openMap, sim, type Sim } from './helpers';

type Props = Record<string, string | number | boolean>;
export const put = (m: GameMap, type: string, x: number, y: number, props: Props = {}, w = 1, h = 1): string => {
  const e = { id: `${type}_${m.entities.length}`, type, x, y, w, h, props } as MapEntity;
  m.entities.push(e);
  return e.id;
};
export const ground = (m: GameMap, kind: number, x: number, y: number, w = 1, h = 1): void => {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) m.collision[j * m.width + i] = kind;
};
/** A room of its own of the map: maps with rooms ask who is in which. */
export const room = (m: GameMap, id: string, x: number, y: number, w: number, h: number): void => { put(m, 'room', x, y, {}, w, h); m.entities[m.entities.length - 1]!.id = id; };

export function start(m = openMap(), tx = 10, ty = 10): Sim {
  const s = sim(m);
  s.g.save.progress.spells = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'];
  s.g.save.spell = 'echo';
  s.place(tx, ty);
  s.g.p.facing = 'down';
  s.step(1);
  return s;
}
export const cast = (s: Sim, id = 'echo'): void => { s.g.save.spell = id; s.g.p.cd[id] = 0; s.press('spell'); };
export const stop = { x: 0, y: 0 };
export const act = (s: Sim, id: string): Actor => s.g.actor(id)!;
export const heard = (s: Sim): FxEvent[] => (s.g.events = []);
export { TERRAIN };
