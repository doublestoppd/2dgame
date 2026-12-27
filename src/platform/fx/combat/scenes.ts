// The scenes of a fight for the preview (dev only).

import type { Scene } from '../scenes';
import type { Stage } from '../preview';
import { pressAt } from '../sceneTools';

/** Do something as if it happened inside the coming frame of play. */
export function within(s: Stage, fn: () => void): void {
  const f = s.g.feel;
  f.live = true;
  f.tick++;
  fn();
  f.tick--;
  f.live = false;
}
const kill = (foe: string, more: Partial<Scene> = {}): Scene => ({
  foe, at: [4, 4], from: 7, cells: 30, ...more,
  setup(s) {
    s.place(3, 4);
    s.foe.hp = 1;
    s.foe.x = 66;
    if (s.foe.def) s.foe.def = { ...s.foe.def, armor: undefined, ghost: false, crowns: 0 } as typeof s.foe.def;
    more.setup?.(s);
  },
  run(s, t) {
    s.g.save.hp = 6;
    if (s.foe && t < 5) s.foe.stun = 1;
    pressAt(s, t, 5, 'melee');
  },
  focus: () => ({ x: 78, y: 70 }),
});
const KILLS: Record<string, string> = {
  slime: 'meadow_slime', jelly: 'd02_jelly', shell: 'field_beetle', bat: 'dusk_bat', plant: 'd01_vine_stalker', husk: 'd01_husk', armour: 'd04_storm_husk', golem: 'stone_golem', shard: 'd03_shardling',
  shade: 'gloom_shade', wisp: 'd05_spark_wisp', mite: 'rift_mite', imp: 'cinder_imp', magma: 'd07_slag_crawler', fish: 'snapper', bone: 'd06_bone_warden', spider: 'sand_skitter', eye: 'd04_echo_eye', mote: 'frost_wisp',
};
export const COMBAT: Record<string, Scene> = {};
for (const [id, foe] of Object.entries(KILLS)) COMBAT[`kill_${id}`] = kill(foe, foe === 'snapper' ? { ground: 'grass' } : {});
// (It comes up out of the ground when somebody is near: only then can it be struck.)
COMBAT.kill_plant = { ...kill('d01_vine_stalker'), from: 84, run(s, t) {
  s.g.save.hp = 6;
  s.g.p.grace = 9;
  if (s.foe && t < 86) { s.foe.x = 66; if (t > 70) s.foe.stun = 1; s.foe.hp = 1; }
  if (t < 86) s.place(3, 4);
  pressAt(s, t, 86, 'melee');
} };
COMBAT.kill_golem_up = kill('stone_golem', { setup: (s) => { s.place(4, 5); s.foe.x = 66; s.foe.y = 66; }, facing: 'up' });
COMBAT.kill_husk_up = kill('d01_husk', { setup: (s) => { s.place(4, 5); s.foe.x = 66; s.foe.y = 66; }, facing: 'up' });
COMBAT.hit_plain = { foe: 'field_beetle', at: [4, 4], from: 4, cells: 12, setup(s) { s.place(3, 4); s.foe.x = 66; s.foe.hp = 9; s.foe.def = { ...s.foe.def!, armor: undefined } as typeof s.foe.def; }, run(s, t) { if (t < 5) s.foe.stun = 1; pressAt(s, t, 5, 'melee'); }, focus: () => ({ x: 78, y: 70 }) };
COMBAT.kill_frozen = kill('meadow_slime', { setup: (s) => { s.foe.frozen = 3; } });

const shot = (s: Stage): void => {
  s.g.p.grace = 0;
  s.g.shoot({ x: s.g.p.x + 17, y: s.g.p.y + 4, vx: -150, vy: 0, dmg: 1, kind: 'orb' });
};
const hero = (more: Partial<Scene>): Scene => ({ foe: 'meadow_slime', at: [7, 4], from: 3, cells: 20, run() {}, ...more });
COMBAT.dodge = hero({ from: 5, run(s, t) { if (s.foe) s.foe.stun = 1; if (t === 5) s.hold(1, 0, 'dodge'); }, setup: (s) => s.place(2.6, 4), crop: [96, 64], focus: () => ({ x: 70, y: 70 }) });
COMBAT.graze = hero({ from: 5, setup: (s) => s.place(2.6, 4), run(s, t) { if (s.foe) s.foe.stun = 1; if (t === 5) s.hold(1, 0, 'dodge'); if (t === 9) within(s, () => s.g.hurt(1, s.g.p.x + 12, s.g.p.y)); }, crop: [96, 64], focus: () => ({ x: 70, y: 70 }) });
COMBAT.hurt = hero({ setup: (s) => s.place(4, 4), run(s, t) { if (s.foe) s.foe.stun = 1; if (t === 4) shot(s); } });
COMBAT.low = hero({ from: 0, cells: 8, crop: [160, 144], run(s) { if (s.foe) s.foe.stun = 1; s.g.save.hp = 1; } });
COMBAT.die = hero({ setup: (s) => s.place(4, 4), cells: 30, crop: [96, 80], run(s, t) { if (s.foe) s.foe.stun = 1; if (t < 4) s.g.save.hp = 1; if (t === 4) shot(s); } });

/** A guardian in the arena; it is woken and kept from doing anything but what the scene wants. */
const guard = (id: string, more: Partial<Scene> & Pick<Scene, 'run'>): Scene => ({
  ground: id.startsWith('d') ? `${id.slice(0, 3)}_floor` : id === 'vaelkor' ? 'd08_floor' : 'cave_floor', wall: id.startsWith('d') ? `${id.slice(0, 3)}_wall` : id === 'vaelkor' ? 'd08_wall' : 'cave_wall', things: [{ type: 'boss', x: 4, y: 3, props: { boss: id } }], crop: [128, 112], from: 4, ...more,
  setup(s) {
    s.place(4, 6);
    more.setup?.(s);
  },
  focus: () => ({ x: 80, y: 68 }),
});
const boss = (s: Stage) => s.g.actors.find((a) => a.type === 'boss')!;
export const GUARD_IDS = ['d01_warden', 'd01_hollow_bloom', 'd02_sentinel', 'd02_abyssal_maw', 'd03_burrower', 'd03_crystal_colossus', 'd04_storm_sentinel', 'd04_tempest_wyrm', 'd05_arc_sentinel', 'd05_living_engine', 'd06_faceless_keeper', 'd06_the_unseen',
  'd07_rift_knight', 'd07_severed_titan', 'd08_choirmaster', 'd08_veilkeeper', 'opt_rootmaw', 'opt_gloomwing', 'opt_cragback', 'opt_rimefang', 'opt_glass_scarab', 'opt_cinderlord', 'vaelkor'] as const;
for (const id of GUARD_IDS) {
  COMBAT[`down_${id}`] = guard(id, { run(s, t) {
    s.g.p.grace = 9;
    if (t === 4) within(s, () => { const a = boss(s); a.hp = 0; s.g.kill(a); });
  } });
  COMBAT[`wake_${id}`] = guard(id, { from: 0, run(s) { s.g.p.grace = 9; } });
}
/** A wind-up of a given state, from its first frame. */
const winds = (id: string, state: string, d: Record<string, unknown> = {}): Scene => guard(id, { from: 2, run(s, t) {
  s.g.p.grace = 9;
  const a = boss(s);
  if (t === 3) { a.state = state; a.t = 0; Object.assign(a.d, d); }
} });
const WINDS: Record<string, readonly [string, string, Record<string, unknown>?]> = {
  warden: ['d01_warden', 'slamWind'], bloom: ['d01_hollow_bloom', 'spiral'], tide: ['d02_sentinel', 'cast'], burrower: ['d03_burrower', 'rumble'], colossus: ['d03_crystal_colossus', 'slam'], storm: ['d04_storm_sentinel', 'charge', { vx: 0, vy: 0 }],
  wyrm: ['d04_tempest_wyrm', 'rise'], arc: ['d05_arc_sentinel', 'charge'], engine: ['d05_living_engine', 'surge'], keeper: ['d06_faceless_keeper', 'aim', { dx: 0, dy: 1 }], knight: ['d07_rift_knight', 'slash', { dx: 0, dy: 1 }], titan: ['d07_severed_titan', 'wind_wave'],
  veilkeeper: ['d08_veilkeeper', 'gather'], choir: ['d08_choirmaster', 'raise'], rootmaw: ['opt_rootmaw', 'rootWind'], gloomwing: ['opt_gloomwing', 'shriek'], cragback: ['opt_cragback', 'wind'], rimefang: ['opt_rimefang', 'wind', { vx: 0, vy: 0 }], scarab: ['opt_glass_scarab', 'wind'], cinderlord: ['opt_cinderlord', 'eruptWind'], vaelkor: ['vaelkor', 'tele', { kind: 'ring', ph: 1 }],
};
for (const [n, [id, state, d]] of Object.entries(WINDS)) COMBAT[`wind_${n}`] = winds(id, state, d ?? {});
for (const id of GUARD_IDS) {
  // It turns: half its health gone, or its next phase.
  COMBAT[`turn_${id}`] = guard(id, { from: 88, run(s, t) {
    s.g.p.grace = 9;
    const a = boss(s);
    if (t !== 90) return;
    a.hp = a.maxHp / 2 - 1;
    if (id === 'vaelkor') Object.assign(a.d, { ph: 2, lock: 1e9 });
    else if ('phase' in a.d) a.d.phase = 2;
    if (id === 'vaelkor') { a.state = 'shift'; a.t = 0; }
  } });
}
// In the real rooms: the last blow, then the gateway and the stone.
const ROOMS: Record<string, [string, string, [number, number]]> = {
  warden: ['d01_f1', 'entrance', [36, 23]], bloom: ['d01_f1', 'entrance', [24, 13]], maw: ['d02_f1', 'entrance', [9, 9]], colossus: ['d03_f2', 'up_a', [20, 11]], titan: ['d07_f3', 'down_b', [20, 10]], vaelkor: ['veil_citadel', 'entrance', [19, 9]],
};
for (const [id, r] of Object.entries(ROOMS)) COMBAT[`room_${id}`] = { map: { id: r[0], spawn: r[1], at: r[2] }, crop: [160, 144], from: 88, cells: 24, run(s, t) {
  s.g.p.grace = 9;
  if (t === 90) within(s, () => { const a = boss(s); a.hp = 0; s.g.kill(a); });
} };
COMBAT.resist = { foe: 'd01_husk', at: [4, 4], from: 5, cells: 10, setup(s) { s.place(3, 4); s.foe.x = 66; s.foe.def = { ...s.foe.def!, armor: 'flame' }; }, run(s, t) { if (t < 5) s.foe.stun = 1; pressAt(s, t, 5, 'melee'); }, focus: () => ({ x: 78, y: 70 }) };
COMBAT.hit_frozen = { foe: 'stone_golem', at: [4, 4], from: 5, cells: 10, setup(s) { s.place(3, 4); s.foe.x = 66; s.foe.frozen = 3; s.foe.hp = 9; }, run(s, t) { pressAt(s, t, 5, 'melee'); }, focus: () => ({ x: 78, y: 70 }) };
