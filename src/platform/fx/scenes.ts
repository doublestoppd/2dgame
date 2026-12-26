// The scenes the preview plays. Add yours here: a floor, a creature or a few
// things, and what happens at which frame.

import type { Facing } from '../../core/movement';
import { pressAt } from './sceneTools';
import type { Stage } from './preview';
import type { Mood } from './ambience';

export interface Scene {
  /** Floor and wall tile of the 10 x 9 arena ('grass' and 'tree' when left out). */
  ground?: string;
  wall?: string;
  /** Enemy kind (content/enemies), and its tile (5, 4). The hero stands at (3, 4). */
  foe?: string;
  at?: [number, number];
  things?: { type: string; x: number; y: number; props?: Record<string, unknown> }[];
  /** Instead of the arena: a place in the real game. */
  map?: { id: string; spawn: string; at: [number, number] };
  mood?: Mood;
  dog?: boolean;
  facing?: Facing;
  setup?(s: Stage): void;
  /** Called before every frame. */
  run(s: Stage, t: number): void;
  /** Middle of the picture, in map pixels. */
  focus?(s: Stage): { x: number; y: number };
  /** Size of a cell in game pixels (80 x 64), first frame shown, number of cells. */
  crop?: [number, number];
  from?: number;
  cells?: number;
}

const strike = (foe: string, more: Partial<Scene> = {}): Scene => ({
  foe, at: [4, 4], from: 3, ...more,
  setup(s) {
    s.place(3, 4);
    s.foe.x = 65;
    more.setup?.(s);
  },
  run(s, t) {
    s.g.save.hp = 6;
    if (t < 5) s.foe.stun = 1;
    pressAt(s, t, 5, 'melee');
  },
});
const last = (s: Stage): void => {
  s.foe.hp = 1;
};
const spell = (id: string, more: Partial<Scene> = {}): Scene => ({
  foe: 'blob_green', from: 3, cells: 24, ...more,
  setup(s) {
    s.g.save.spell = id;
    s.g.save.progress.spells = [...new Set([...s.g.save.progress.spells, id])];
    more.setup?.(s);
  },
  run(s, t) {
    s.g.save.hp = 6;
    if (s.foe && t < 5) s.foe.stun = 1;
    pressAt(s, t, 5, 'spell');
    more.run?.(s, t);
  },
});

export const SCENES: Record<string, Scene> = {
  strike: strike('blob_green'),
  strike_up: strike('blob_green', { facing: 'up', setup: (s) => { s.foe.x = 50; s.foe.y = 52; }, focus: (s) => ({ x: s.g.p.x + 5, y: s.g.p.y - 10 }) }),
  strike_kill: strike('blob_green', { setup: last, cells: 24 }),
  flame: spell('flame', { foe: '' }),
  flame_kill: spell('flame', { setup: last, cells: 40 }),
  flame_thorns: spell('flame', { foe: undefined, ground: 'grass', things: [{ type: 'obstacle', x: 5, y: 4, props: { kind: 'roots', weak: 'flame' } }], cells: 40 }),
  flame_down: spell('flame', { facing: 'down', at: [3, 6], crop: [64, 80], focus: (s) => ({ x: s.g.p.x + 5, y: s.g.p.y + 16 }) }),
};
