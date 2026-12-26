// The scenes of the spells for the preview (dev only).

import { TERRAIN } from '../../../core/mapFormat';
import { effects } from '../hooks';
import type { Stage } from '../preview';
import type { Scene } from '../scenes';
import { pressAt } from '../sceneTools';

const spell = (id: string, more: Partial<Scene> = {}): Scene => ({
  foe: 'meadow_slime', from: 3, cells: 24, ...more,
  setup(s) {
    s.g.save.spell = id;
    more.setup?.(s);
  },
  run(s, t) {
    s.g.save.hp = 6;
    if (t < 5) for (const a of s.g.actors) if (a.type === 'enemy') a.stun = 1;
    pressAt(s, t, 5, 'spell');
    more.run?.(s, t);
  },
});
const last = (s: Stage): void => {
  s.foe.hp = 1;
};
const plain: Partial<Scene> = { foe: undefined as never };
const wide: Partial<Scene> = { crop: [160, 144], from: 5, cells: 16 };
const thing = (type: string, x: number, y: number, props: Record<string, unknown> = {}): NonNullable<Scene['things']>[number] => ({ type, x, y, props });
const more = (...at: [number, number][]): NonNullable<Scene['things']> => at.map(([x, y]) => thing('enemy', x, y, { kind: 'moss_slime' }));

/** A pond from (4, 3) to (8, 5). */
const pond = (s: Stage): void => {
  const m = s.g.map;
  if (!m.palette.includes('water')) m.palette.push('water');
  for (let y = 3; y < 6; y++) for (let x = 4; x < 9; x++) {
    m.layers.ground[y * m.width + x] = m.palette.indexOf('water') + 1;
    m.collision[y * m.width + x] = TERRAIN.deep;
  }
};
const sturdy = (s: Stage): void => {
  s.foe.hp = 99;
};
const long: Partial<Scene> = { ...plain, crop: [112, 64], focus: (s) => ({ x: s.g.p.x + 46, y: s.g.p.y }) };
const stone: Partial<Scene> = { ground: 'stone_floor', wall: 'wall_stone' };
const snow: Partial<Scene> = { ground: 'snow', wall: 'wall_stone' };
const heavy = [thing('block', 5, 4, { heavy: true })];
const roots = [thing('obstacle', 5, 4, { kind: 'roots', weak: 'flame' })];
const wrong = (id: string, things: Scene['things'], m: Partial<Scene> = {}): Scene => spell(id, { ...plain, things, cells: 24, ...m });
const living = (id: string, m: Partial<Scene> = {}): Scene => spell(id, { foe: 'moss_slime', setup: sturdy, crop: [112, 80], cells: 32, focus: (s) => ({ x: s.g.p.x + 30, y: s.g.p.y }), ...m });
/** An event by itself, on the creature at (5, 4): what shrugs a spell off, or loses its coat. */
const told = (name: 'resist' | 'bare', kind: string, foe = 'moss_slime', mat = 'slime'): Scene => ({
  foe, from: 3, cells: 16,
  run(s, t) {
    s.g.save.hp = 6;
    s.foe.stun = 1;
    if (t !== 5) return;
    const a = s.foe;
    effects.of(s.g).step(s.g, [{ name, kind, tick: s.g.feel.tick, x: name === 'bare' ? a.x + a.w / 2 : a.x + 1, y: a.y + a.h / 2 - 2, dx: 1, dy: 0, power: 1, mat: mat as never, need: '', who: 'foe', actor: a, tx: a.x, ty: a.y, path: null }]);
  },
});

export const SPELLBOOK: Record<string, Scene> = {
  frost: spell('frost', { ...plain, crop: [112, 64], focus: (s) => ({ x: s.g.p.x + 46, y: s.g.p.y }) }),
  frost_hit: spell('frost', { cells: 24 }),
  frost_thaw: spell('frost', { from: 140, cells: 32 }),
  frost_kill: spell('frost', { setup: last, cells: 32 }),
  tk_foe: spell('telekinesis', { foe: 'moss_slime', cells: 32 }),
  tk_kill: spell('telekinesis', { setup: last, cells: 32 }),
  tk_block: spell('telekinesis', { ...plain, ground: 'stone_floor', wall: 'wall_stone', things: [thing('block', 6, 4, { heavy: true })], cells: 32, crop: [96, 64] }),
  tk_rubble: spell('telekinesis', { ...plain, things: [thing('obstacle', 5, 4, { kind: 'rubble', weak: 'telekinesis' })], cells: 32 }),
  tk_none: spell('telekinesis', { ...plain, cells: 16 }),
  gale: spell('gale', { ...plain, crop: [96, 72], focus: (s) => ({ x: s.g.p.x + 36, y: s.g.p.y }) }),
  gale_up: spell('gale', { ...plain, facing: 'up', crop: [72, 96], focus: (s) => ({ x: s.g.p.x + 5, y: s.g.p.y - 22 }) }),
  gale_hit: spell('gale', { crop: [112, 72], focus: (s) => ({ x: s.g.p.x + 44, y: s.g.p.y }) }),
  gale_kill: spell('gale', { setup: last, crop: [112, 72], focus: (s) => ({ x: s.g.p.x + 44, y: s.g.p.y }) }),
  gale_wrong: spell('gale', { ...plain, things: [thing('block', 5, 4, { heavy: true })], cells: 16 }),
  gale_vane: spell('gale', { ...plain, ground: 'stone_floor', wall: 'wall_stone', things: [thing('turbine', 5, 4, { flag: 't.x' })] }),
  bolt_foe: spell('lightning', { foe: 'moss_slime', things: more([7, 3], [7, 5]), crop: [112, 80], focus: (s) => ({ x: s.g.p.x + 44, y: s.g.p.y }) }),
  bolt_kill: spell('lightning', { setup: last, cells: 40 }),
  bolt_none: spell('lightning', { ...plain, crop: [112, 64], focus: (s) => ({ x: s.g.p.x + 46, y: s.g.p.y }) }),
  bolt_wrong: spell('lightning', { ...plain, things: [thing('obstacle', 5, 4, { kind: 'roots', weak: 'flame' })], cells: 16 }),
  see: spell('revelation', { ...plain, ...wide, things: [thing('patch', 6, 2, { cond: 'is:revealed', tile: 'bridge', terrain: 0 }), thing('patch', 7, 2, { cond: 'is:revealed', tile: 'bridge', terrain: 0 }), thing('chest', 2, 6, { cond: 'is:revealed', item: 'crowns:5' }), thing('obstacle', 7, 6, { kind: 'barrier', weak: 'revelation' })], cells: 28 }),
  see_real: spell('revelation', { ...plain, ...wide, map: { id: 'd06_f1', spawn: 'entrance', at: [14, 8] }, cells: 24 }),
  blink: spell('blink', { ...plain, crop: [96, 56], focus: () => ({ x: 79, y: 72 }) }),
  blink_none: spell('blink', { ...plain, setup: (s) => s.place(3, 4), things: [thing('obstacle', 4, 4, { kind: 'roots', weak: 'flame' })], cells: 16, focus: (s) => ({ x: s.g.p.x, y: s.g.p.y }) }),
  echo: spell('echo', { ...plain, crop: [64, 56], from: 3, cells: 24, focus: (s) => ({ x: s.g.p.x, y: s.g.p.y }) }),
  echo_strike: { foe: 'moss_slime', at: [6, 4], from: 28, cells: 24, crop: [112, 64], focus: () => ({ x: 88, y: 70 }), setup(s) { sturdy(s); s.g.save.spell = 'echo'; s.place(5, 4); }, run(s, t) { s.g.save.hp = 6; s.foe.stun = 1; pressAt(s, t, 5, 'spell'); if (t === 24) (s.place(7, 4), (s.g.p.facing = 'left')); pressAt(s, t, 30, 'melee'); } },
  echo_recast: { ...plain, from: 40, cells: 24, crop: [112, 64], focus: () => ({ x: 80, y: 70 }), setup(s) { s.g.save.spell = 'echo'; s.place(3, 4); }, run(s, t) { s.g.save.hp = 6; pressAt(s, t, 5, 'spell'); if (t === 30) (s.place(7, 4), (s.g.p.facing = 'left')); if (t === 40) s.g.p.cd.echo = 0; pressAt(s, t, 42, 'spell'); } },
  echo_bells: { ...plain, from: 28, cells: 32, crop: [112, 64], focus: () => ({ x: 88, y: 60 }), things: [thing('bell', 4, 3, { set: 't.q' }), thing('bell', 7, 3, { set: 't.q' })], setup(s) { s.g.save.spell = 'echo'; (s.place(4, 4), (s.g.p.facing = 'up')); }, run(s, t) { pressAt(s, t, 5, 'spell'); if (t === 24) (s.place(7, 4), (s.g.p.facing = 'up')); pressAt(s, t, 30, 'melee'); } },
  shot: { foe: 'meadow_slime', at: [7, 4], from: 5, cells: 24, crop: [112, 64], focus: (s) => ({ x: s.g.p.x + 46, y: s.g.p.y }), run: (s, t) => { s.g.save.hp = 6; s.foe.stun = 1; pressAt(s, t, 5, 'ranged'); } },
  not_yet: spell('flame', { ...plain, setup: (s) => { s.g.p.cd.flame = 5; }, cells: 16 }),
  // On things: the right one, the wrong one.
  flame_live: living('flame'),
  flame_torch: spell('flame', { ...plain, ...stone, things: [thing('torch', 5, 4, { flag: 't.q' })], cells: 32 }),
  flame_ice: spell('flame', { ...plain, things: [thing('obstacle', 5, 4, { kind: 'ice', weak: 'flame' })], cells: 32 }),
  flame_lake: spell('frost', { ...long, setup: pond, from: 118, cells: 32, run: (s, t) => { if (t === 115) s.g.save.spell = 'flame'; pressAt(s, t, 120, 'spell'); } }),
  flame_wrong: wrong('flame', heavy),
  frost_live: living('frost'),
  frost_lake: spell('frost', { ...long, setup: pond, cells: 32 }),
  frost_snow: spell('frost', { ...long, ...snow }),
  frost_snowhit: spell('frost', { ...snow, setup: sturdy }),
  frost_wrong: wrong('frost', roots),
  frost_wrong2: wrong('frost', heavy),
  frost_torch: wrong('frost', [thing('torch', 5, 4, { lit: true })], stone),
  tk_live: living('telekinesis'),
  tk_wrong: wrong('telekinesis', roots),
  tk_heart: spell('telekinesis', { ...plain, setup: (s) => { s.g.save.hp = 2; }, things: [thing('pickup', 6, 4, { item: 'heart' })], cells: 24, run: (s) => { s.g.save.hp = Math.min(s.g.save.hp, 4); } }),
  gale_live: living('gale'),
  gale_snow: spell('gale', { ...long, ...snow }),
  gale_roots: wrong('gale', roots),
  gale_raft: spell('gale', { ...plain, setup: (s) => { pond(s); s.g.p.x = 83; s.g.p.y = 68; }, things: [thing('raft', 5, 4)], crop: [112, 72], cells: 32, focus: () => ({ x: 100, y: 72 }) }),
  bolt_live: living('lightning'),
  bolt_near: living('lightning', { setup: (s) => { sturdy(s); s.foe.x = 72; } }),
  bolt_block: wrong('lightning', heavy),
  bolt_gate: spell('lightning', { ...plain, things: [thing('obstacle', 5, 4, { kind: 'barrier', weak: 'lightning' })], cells: 32 }),
  bolt_dark: { map: { id: 'd03_f1', spawn: 'down_a', at: [12, 11] }, facing: 'right', from: 3, cells: 16, crop: [160, 144], run: (s, t) => { s.g.save.spell = 'lightning'; s.g.save.hp = 6; pressAt(s, t, 5, 'spell'); } },
  see_none: spell('revelation', { ...plain, ...wide, from: 3, cells: 32 }),
  see_end: spell('revelation', { ...plain, crop: [160, 144], from: 236, cells: 64, things: [thing('patch', 6, 2, { cond: 'is:revealed', tile: 'bridge', terrain: 0 }), thing('chest', 2, 6, { cond: 'is:revealed', item: 'crowns:5' })] }),
  blink_gate: spell('blink', { ...plain, things: [thing('obstacle', 4, 4, { kind: 'barrier', weak: 'blink' })], cells: 24 }),
};
for (const id of ['flame', 'frost', 'telekinesis', 'gale', 'lightning']) SPELLBOOK[`shrug_${id}`] = told('resist', id);
SPELLBOOK.bare = told('bare', 'flame', 'moss_slime', 'bark');
SPELLBOOK.bare_shell = told('bare', 'gale', 'd04_storm_husk', 'metal');
