// The scenes of finds, doors and the interface for the preview (dev only).

import { FEEL } from '../../../game/fx/feel';
import type { Scene } from '../scenes';
import type { Stage } from '../preview';
import { within } from '../combat/scenes';

type Thing = NonNullable<Scene['things']>[number];
const WIDE: [number, number] = [160, 144];
/** Something at (5, 4), the hero below it, and Interact at frame 5. */
const touch = (thing: Thing, more: Partial<Scene> = {}): Scene => ({
  things: [thing], ground: 'd01_floor', wall: 'd01_wall', facing: 'up', from: 4, cells: 32, crop: WIDE, ...more,
  setup(s) {
    s.place(5, 5);
    s.g.save.hp = s.g.save.hp || 6;
    more.setup?.(s);
  },
  run(s, t) {
    if (t === 5) s.hold(0, 0, 'interact');
    more.run?.(s, t);
  },
});
const chest = (item: string, more: Partial<Scene> = {}, big = false): Scene => touch({ type: 'chest', x: 5, y: 4, props: { item, ...(big ? { big: true } : {}) } }, more);
/** He walks right onto something at (5, 4). */
const walk = (thing: Thing, { still = false, ...more }: Partial<Scene> & { still?: boolean } = {}): Scene => ({
  things: [thing], facing: 'right', from: 2, cells: 24, crop: WIDE, ...more,
  setup(s) {
    s.place(4, 4);
    more.setup?.(s);
  },
  run(s, t) {
    if (t < 12 && !still) s.hold(1, 0);
    more.run?.(s, t);
  },
});
/** A place in the real game with a guardian that falls at frame 5 (`kill`), or anything else to do there. */
const real = (id: string, spawn: string, at: [number, number], more: Partial<Scene> & { kill?: string } = {}): Scene => ({
  map: { id, spawn, at }, from: 4, cells: 40, crop: WIDE, facing: 'up', ...more,
  setup(s) {
    for (const f of ['boss', 'hollow', 'intro']) s.g.flags.add(f);
    more.setup?.(s);
  },
  run(s, t) {
    s.g.p.grace = 9;
    if (more.kill && t === 5) within(s, () => {
      const a = s.g.actors.find((o) => o.id === more.kill)!;
      a.hp = 0;
      s.g.kill(a);
    });
    more.run?.(s, t);
  },
});
const press = (s: Stage, t: number, ...at: number[]): void => {
  if (at.includes(t)) s.hold(0, 0, 'interact');
};
const open = (s: Stage, screen: string, arg = ''): void => (s.g.ui.open as (a: string, b: string) => void)(screen, arg);

export const REWARDS: Record<string, Scene> = {
  chest_key: chest('item:potion'),
  chest_crowns: chest('crowns:50'),
  chest_big: chest('ring:haste', {}, true),
  chest_fragment: chest('fragment', { setup: (s) => { s.g.save.fragments = 1; } }),
  heart_whole: chest('fragment', { setup: (s) => { s.g.save.fragments = 3; s.g.save.hp = 3; }, cells: 40 }),
  drop_crowns: { foe: 'meadow_slime', at: [4, 4], from: 5, cells: 24, crop: [80, 64], setup: (s) => { s.foe.hp = 1; s.foe.x = 65; }, run: (s, t) => { if (t < 5) s.foe.stun = 1; if (t === 5) s.hold(0, 0, 'melee'); const d = s.g.actors.find((a) => a.type === 'drop'); if (d) d.props.item = 'crowns:2'; } },
  take_crowns: walk({ type: 'drop', x: 5, y: 4, props: { item: 'crowns:5' } }, { crop: WIDE }),
  take_heart: walk({ type: 'drop', x: 5, y: 4, props: { item: 'heal:2' } }, { setup: (s) => { s.g.save.hp = 3; }, crop: WIDE }),
  take_purse: walk({ type: 'pickup', x: 5, y: 4, props: { item: 'crowns:30' } }),
  keepsake: walk({ type: 'pickup', x: 5, y: 4, props: { item: 'keepsake:keep_03' } }),
  dig: { dog: true, things: [{ type: 'dig', x: 5, y: 4, props: { item: 'crowns:20' } }], from: 6, cells: 40, crop: [96, 72], setup: (s) => { s.place(4, 4); if (s.g.dog) { s.g.dog.x = 82; s.g.dog.y = 66; s.g.dog.facing = 'left'; } }, run: (s, t) => { if (t === 5) { const a = s.g.actors.find((o) => o.type === 'dig')!; a.state = 'dig'; a.t = 0; if (s.g.dog) s.g.dog.dig = { x: a.x + 12, y: a.y + 2, there: false, t: 0, face: 'left' }; } } },
  door_key: touch({ type: 'door', x: 5, y: 4, props: { lock: 'key' } }, { setup: (s) => { s.g.save.keys[s.g.dungeonId] = 1; }, crop: [80, 64], cells: 40, focus: () => ({ x: 88, y: 72 }) }),
  door_boss: touch({ type: 'door', x: 5, y: 4, props: { lock: 'boss' } }, { setup: (s) => s.g.flags.add(`bosskey.${s.g.dungeonId}`), crop: [80, 64], cells: 32, focus: () => ({ x: 88, y: 72 }) }),
  door_cond: walk({ type: 'door', x: 5, y: 4, props: { lock: 'cond', cond: 'x.go' } }, {
    things: [{ type: 'door', x: 5, y: 4, props: { lock: 'cond', cond: 'x.go' } }, { type: 'torch', x: 2, y: 7, props: { flag: 'x.go' } }], ground: 'd01_floor', wall: 'd01_wall', facing: 'up', still: true, setup: (s) => s.place(5, 6), run: (s, t) => { const l = s.g.actors.find((a) => a.type === 'torch')!; if (t === 12) l.d.lit = true; if (t === 62) l.d.lit = false; s.g.setFlag('x.go', t >= 12 && t < 62); }, crop: [80, 64], cells: 40, focus: () => ({ x: 88, y: 72 }) }),
  secret_chest: touch({ type: 'chest', x: 5, y: 4, props: { item: 'key', cond: 'x.go' } }, { run: (s, t) => { if (t === 6) s.g.setFlag('x.go'); }, crop: [80, 64], cells: 24, focus: () => ({ x: 88, y: 66 }) }),
  secret_key: touch({ type: 'pickup', x: 5, y: 4, props: { item: 'key', cond: 'x.go' } }, { run: (s, t) => { if (t === 6) s.g.setFlag('x.go'); }, crop: [80, 64], cells: 16, focus: () => ({ x: 88, y: 66 }) }),
  secret_bridge: real('d01_f1', 'entrance', [29, 23], { facing: 'left', cells: 24, setup: (s) => { s.g.setFlag('d01.lantern_bridge', false); }, run: (s, t) => { if (t === 5) s.g.setFlag('d01.lantern_bridge'); } }),
  door_side: real('d01_f1', 'entrance', [21, 31], { facing: 'left', cells: 40, setup: (s) => { s.g.save.keys.d01 = 1; }, run: (s, t) => press(s, t, 5) }),
  // The whole end of a guardian in its own room; what a guardian of the way holds; the stone.
  won_stone: real('d01_f1', 'entrance', [25, 13], { kill: 'hollow_bloom', cells: 60, run: (s, t) => press(s, t, 275) }),
  won_edge: real('d03_f2', 'up_a', [18, 8], { kill: 'colossus', cells: 60, run: (s, t) => press(s, t, 275) }),
  won_spell: real('d01_f1', 'entrance', [36, 23], { kill: 'warden', cells: 60, run: (s, t) => press(s, t, 230, 260) }),
  waystone: { things: [{ type: 'waystone', x: 5, y: 4, props: { name: 'Willowbrook' } }], from: 4, cells: 32, crop: WIDE, facing: 'up', setup: (s) => s.place(5, 5), run: (s, t) => press(s, t, 5) },
  // The same with "Reduce flashing" on.
  calm_chest: chest('ring:haste', { setup: (s) => { s.g.save.settings.reduceFlash = true; } }, true),
  calm_spell: real('d01_f1', 'entrance', [36, 23], { kill: 'warden', cells: 60, setup: (s) => { s.g.save.settings.reduceFlash = true; } }),
  // Closing a card: the thing goes where it lives.
  key_home: touch({ type: 'chest', x: 5, y: 4, props: { item: 'key' } }, { from: 122, cells: 32, run: (s, t) => press(s, t, 5, 130) }),
  pay: { from: 4, cells: 20, crop: WIDE, setup: (s) => { s.g.save.crowns = 60; }, run: (s, t) => { if (t === 6) s.g.save.crowns = 25; } },
  wheel: { from: 4, cells: 32, crop: WIDE, setup: (s) => { s.g.save.progress.spells = ['flame', 'frost', 'gale']; s.g.save.spell = 'flame'; }, run: (s, t) => { if (t === 5) s.g.ui.open('wheel'); if (t === 24) { s.g.save.spell = 'gale'; s.g.ui.open('none'); s.g.mode = 'play'; } } },
  gateway: {
    ground: 'd03_floor', wall: 'd03_wall', from: 70, cells: 56, crop: WIDE,
    setup: (s) => s.place(5, 4),
    run(s, t) {
      if (t === 5) within(s, () => {
        s.g.feel.stop(5);
        s.g.feel.slow(48, 0.25);
        s.g.emit('gateway', 88, 60, { kind: 'd03', mat: 'rift', power: 3 });
        s.g.run([['wait', FEEL.bossDown.hush], ['fx', 'shake'], ['wait', 0.9], ['fx', 'flash'], ['wait', 0.75], ['say', '', 'The gateway closes.']]);
      });
    },
  },
  relic: {
    ground: 'd03_floor', wall: 'd03_wall', from: 4, cells: 48, crop: WIDE, facing: 'up',
    setup: (s) => {
      s.place(5, 5);
      for (const d of ['d01', 'd02', 'd03']) { s.g.save.progress.dungeons[d] = { ...s.g.save.progress.dungeons[d]!, bossDefeated: true, riftClosed: true, relicCollected: d !== 'd03' } as never; }
    },
    run(s, t) {
      if (t === 5) within(s, () => s.g.takeRelic('d03'));
    },
  },
  hearts: {
    from: 4, cells: 48, crop: [80, 36], focus: (s) => ({ x: s.g.cam.x + 40, y: s.g.cam.y + 18 }),
    setup: (s) => { s.g.save.hp = 6; },
    run(s, t) {
      if (t === 6) s.g.save.hp = 5;
      if (t === 26) s.g.save.hp = 2;
      if (t === 74) s.g.save.hp = 6;
    },
  },
  choose: { from: 4, cells: 24, crop: [100, 144], focus: () => ({ x: 50, y: 72 }), setup: (s) => { s.g.save.progress.spells = ['flame', 'frost']; s.g.save.spell = 'flame'; }, run: (s, t) => { if (t === 6) s.g.save.spell = 'frost'; } },
  fish: {
    from: 0, cells: 60, crop: WIDE, setup: (s) => { open(s, 'fishing', 'lake'); },
    run(s, t) {
      const f = s.g.ui.fish;
      if (t === 2) f.bite = 0.5;
      if (f.state === 'bite' && f.t > 0.3) s.hold(0, 0, 'interact');
    },
  },
  menu: { from: 4, cells: 24, crop: WIDE, run: (s, t) => { if (t === 5) open(s, 'pause'); if (t === 22) open(s, 'items'); if (t === 36) s.g.ui.open('none'); } },
};
for (const id of ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'rift']) REWARDS[`learn_${id}`] = chest(`spell:${id}`, { cells: 32, setup: (s) => { s.g.save.progress.spells = []; s.g.save.spell = null as never; s.g.save.hp = 6; } }, true);
