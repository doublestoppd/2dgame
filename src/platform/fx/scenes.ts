// The scenes the preview plays. Add yours here: a floor, a creature or a few
// things, and what happens at which frame.

import type { Facing } from '../../core/movement';
import { pressAt } from './sceneTools';
import { effects } from './hooks';
import type { Stage } from './preview';
import type { Mood } from './ambience';
import { WORLD_SCENES } from './world/scenes';
import { COMBAT } from './combat/scenes';
import { CROWDS } from './combat/crowds';
import { SPELLBOOK } from './spells/scenes';
import { REWARDS } from './rewards/scenes';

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
  foe: 'meadow_slime', from: 3, cells: 24, ...more,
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
  ...WORLD_SCENES,
  strike: strike('meadow_slime'),
  strike_up: strike('meadow_slime', { facing: 'up', setup: (s) => { s.foe.x = 50; s.foe.y = 52; }, focus: (s) => ({ x: s.g.p.x + 5, y: s.g.p.y - 10 }) }),
  strike_kill: strike('meadow_slime', { setup: last, cells: 24 }),
  flame: spell('flame', { foe: '' }),
  flame_kill: spell('flame', { setup: last, cells: 40 }),
  flame_thorns: spell('flame', { foe: undefined, ground: 'grass', things: [{ type: 'obstacle', x: 5, y: 4, props: { kind: 'roots', weak: 'flame' } }], cells: 40 }),
  // In the real game: a wall of dead roots, dark rooms, lamps at evening, the wire of a coil, a bank of lava.
  gate: spell('flame', { foe: undefined, map: { id: 'overworld', spawn: 'start', at: [34, 23] }, facing: 'up', cells: 32, crop: [128, 104], focus: (s) => ({ x: s.g.p.x + 10, y: s.g.p.y - 20 }) }),
  dark: { map: { id: 'd03_f1', spawn: 'down_a', at: [12, 11] }, facing: 'up', from: 0, cells: 16, crop: [160, 144], run: (s, t) => { s.g.save.spell = 'flame'; s.g.save.hp = 6; if (t === 30) s.hold(0, 0, 'spell'); } },
  evening: { map: { id: 'overworld', spawn: 'start', at: [74, 30] }, mood: 'evening', cells: 4, crop: [160, 144], run: () => {} },
  night: { map: { id: 'overworld', spawn: 'start', at: [74, 30] }, mood: 'night', cells: 4, crop: [160, 144], run: () => {} },
  lava: { map: { id: 'overworld', spawn: 'start', at: [126, 75] }, cells: 4, crop: [160, 144], run: () => {} },
  wire: spell('lightning', { foe: undefined, map: { id: 'd05_f1', spawn: 'entrance', at: [27, 4] }, facing: 'up', cells: 24, crop: [120, 104], focus: (s) => ({ x: s.g.p.x + 5, y: s.g.p.y - 10 }) }),
  // The three ways to bend the picture: a shock ring, two colours out of step, heat.
  bend: {
    foe: 'meadow_slime', at: [6, 4], from: 0, cells: 24, crop: [160, 144],
    run(s, t) {
      s.foe.stun = 1;
      const fx = effects.of(s.g);
      if (t === 2) fx.warp(80, 72, 6, 60, 16, 3);
      if (t === 20) fx.split(4, 10);
      if (t > 32) fx.act(1, () => fx.haze(40, 40, 70, 40));
    },
  },
  // Everything at once: the heavy moment the budget is measured at (scripts/fxstress.mjs).
  stress: {
    foe: 'meadow_slime', at: [4, 4], mood: 'evening', cells: 24, crop: [160, 144],
    things: [[2, 2], [6, 2], [7, 4], [6, 6], [2, 6]].map(([x, y]) => ({ type: 'enemy', x: x!, y: y!, props: { kind: 'moss_slime' } })),
    run(s, t) {
      const g = s.g;
      g.save.hp = 6;
      g.save.spell = 'flame';
      g.p.inv = 1;
      for (const a of g.actors) if (a.type === 'enemy') { a.dead = false; a.hp = Math.max(a.hp, 40); a.stun = 1; }
      if (t % 9 === 0) for (const a of g.actors) if (a.type === 'enemy' && (t / 9 + a.homeX) % 2 < 1) { g.feel.live = true; g.hitActor(a, { dmg: 1, kx: 0, ky: 0, spell: 'flame', kind: 'spell' }); }
      g.p.cd.flame = 0;
      if (t % 26 === 5) s.hold(0, 0, 'spell');
      else if (t % 13 === 0) s.hold(0, 0, 'melee');
    },
  },
  flame_down: spell('flame', { facing: 'down', at: [3, 6], crop: [64, 80], focus: (s) => ({ x: s.g.p.x + 5, y: s.g.p.y + 16 }) }),
};
Object.assign(SCENES, COMBAT);
Object.assign(SCENES, CROWDS);
Object.assign(SCENES, SPELLBOOK);
Object.assign(SCENES, REWARDS);
