// The creatures of the open country and of the caves: what they do before
// they see him, what they do together, how each answers the spells, what is
// left of them, and that a hero with sword and wand beats every one of them.
import { describe, expect, it } from 'vitest';
import { TERRAIN } from '../src/core/mapFormat';
import { begin } from '../src/game/foes/table';
import { ENEMIES } from '../src/game/data';
import type { Actor } from '../src/game/types';
import { arena, bout, enter, foesOf, watch, type Floor } from './foes_lab';
import { shippedMaps, type Sim } from './helpers';

type Cells = readonly (readonly [number, number])[];
/** He stands in the far corner and is not seen until he says so. */
function pen(kinds: readonly string[], at: Cells, floor: Floor = 'open', x = 1, y = 9): { s: Sim; f: Actor[] } {
  const s = enter(arena(kinds, floor, at));
  s.place(x, y);
  return { s, f: foesOf(s) };
}
/** Steps on; as long as `blind`, nobody notices him. */
function run(s: Sim, seconds: number, each?: () => void, blind = false): void {
  for (let i = 0; i < seconds * 60; i++) {
    if (blind) for (const a of foesOf(s)) Object.assign(a.d, { nearT: 0, saw: false, met: false });
    s.g.save.hp = 6;
    s.step(1);
    each?.();
  }
}
function awake(s: Sim, ...f: Actor[]): void {
  for (const a of f) {
    Object.assign(a.d, { saw: true, met: true, asleep: false, mask: false, hid: false, under: false, show: false, cool: 99, z: 0 });
    a.state = 'idle';
  }
  s.g.p.grace = 0;
}
/** The last blow. (One of ten more than it had left would leave nothing at all.) */
const fell = (s: Sim, a: Actor): void => s.g.damage(a, a.hp);
const cast = (s: Sim, a: Actor, spell: string, dmg = 1): void => { a.inv = 0; s.g.hitActor(a, { dmg, kx: 0, ky: 0, spell, kind: 'spell' }); };
const things = (s: Sim, id: string): Actor[] => s.g.actors.filter((a) => a.type === 'foething' && a.props.thing === id && !a.remove);
const pose = (a: Actor): string => a.def!.poses![a.frame]!;
const gap = (a: Actor, b: Actor): number => Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2);

describe('nobody is there: what they do then', () => {
  it('two Hay Rollers want the same ball', () => {
    const { s, f } = pen(['field_beetle', 'field_beetle'], [[9, 4], [12, 4]]);
    run(s, 6, undefined, true);
    expect(f.filter((a) => a.d.ball === true)).toHaveLength(1);
    expect(gap(f[0]!, f[1]!)).toBeLessThan(40);
    const x = f[0]!.x;
    run(s, 0.8, undefined, true);
    expect(Math.abs(f[0]!.x - x)).toBeGreaterThan(1);
    // Then he comes, and the one that has none makes itself a new one.
    awake(s, ...f);
    run(s, 2.5);
    expect(f.every((a) => a.d.ball === true)).toBe(true);
  });
  it('two Bucket Crabs fence, and nobody is hurt', () => {
    const { s, f } = pen(['bucket_crab', 'bucket_crab'], [[9, 4], [12, 4]]);
    const seen = new Set<string>();
    let rang = 0;
    run(s, 8, () => { for (const a of f) seen.add(pose(a)); rang += s.g.sfx.filter((x) => x === 'tink').length; s.g.sfx.length = 0; }, true);
    for (const p of ['wind', 'attack', 'shut']) expect(seen, p).toContain(p);
    expect(rang).toBeGreaterThan(2);
    expect(f.map((a) => a.hp)).toEqual(f.map((a) => a.maxHp));
  });
  it('a Reed Pike goes round and hunts a small fish, and never leaves the water', () => {
    const { s, f } = pen(['snapper'], [[10, 5]], 'water');
    const a = f[0]!;
    let far = 0;
    let fish = 0;
    run(s, 15, () => {
      far = Math.max(far, Math.hypot(a.x - a.homeX, a.y - a.homeY));
      if (Number(a.d.prey) > 0) fish++;
      expect(s.g.terrainAtPx(a.x + a.w / 2, a.y + a.h / 2)).toBe(TERRAIN.deep);
    }, true);
    expect(far).toBeGreaterThan(12);
    expect(fish).toBeGreaterThan(20);
  });
  it('the young of the Bramble Hog walk behind her, and run when she falls', () => {
    const { s, f } = pen(['bramble_hog'], [[9, 5]]);
    const a = f[0]!;
    const near = (i: number): number => Math.hypot(Number(a.d[`x${i}`]) - a.x - a.w / 2, Number(a.d[`y${i}`]) - a.y - a.h);
    run(s, 4);
    for (const i of [1, 2]) expect(near(i)).toBeLessThan(34);
    fell(s, a);
    expect(things(s, 'hoglet')).toHaveLength(2);
    const x = things(s, 'hoglet').map((t) => t.x);
    run(s, 0.6);
    for (const [i, t] of things(s, 'hoglet').entries()) expect(Math.abs(t.x - x[i]!)).toBeGreaterThan(20);
    run(s, 2);
    expect(things(s, 'hoglet')).toHaveLength(0);
  });
});

describe('what they do to each other', () => {
  it('a crow that runs through Clockheads sends their seeds up', () => {
    const { s, f } = pen(['sheaf_crow', 'clockhead'], [[8, 5], [9, 5]]);
    awake(s, ...f);
    s.place(6, 5);
    begin(f[0]!, s.g, 'snatch');
    run(s, 2.5);
    expect(f[1]!.d.bald).toBe(true);
  });
  it('a Bog Lantern shuts its mouth on gnats, and is soft while it chews', () => {
    const { s, f } = pen(['bog_slime', 'gnat_cloud'], [[9, 5], [10, 5]]);
    awake(s, ...f);
    let open = false;
    run(s, 1.4, () => { open ||= f[0]!.d.sp === 'feast'; });
    expect(open).toBe(true);
    expect(f[0]!.d.sp).toBe('feast');
    expect(f[1]!.hp).toBe(f[1]!.maxHp - 1);
    const hp = f[0]!.hp;
    f[0]!.inv = 0;
    s.g.hitActor(f[0]!, { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'melee' });
    expect(hp - f[0]!.hp).toBe(2);
    run(s, 2);
    expect(f[0]!.state).not.toBe('special');
    // The gnats never die of it.
    run(s, 30);
    expect(f[1]!.dead).toBe(false);
  });
  it('a moth at the lamp is spat out, dizzy', () => {
    const { s, f } = pen(['bog_slime', 'dusk_bat'], [[9, 5], [10, 5]]);
    awake(s, ...f);
    run(s, 0.7);
    expect(f[1]!.stun).toBeGreaterThan(0.5);
    expect(f[1]!.hp).toBe(f[1]!.maxHp);
  });
  it('a Floe Tusker that is woken bellows, and every hare lies flat', () => {
    const { s, f } = pen(['floe_tusker', 'frost_wisp'], [[9, 5], [12, 3]]);
    awake(s, f[1]!);
    f[1]!.d.wall = 0;
    run(s, 0.1);
    expect(f[0]!.d.asleep).toBe(true);
    s.place(7, 5);
    let call = false;
    let duck = false;
    s.g.hitActor(f[0]!, { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'melee' });
    run(s, 3, () => { call ||= f[0]!.d.sp === 'bellow' && f[0]!.state === 'special'; duck ||= f[1]!.d.sp === 'duck' && f[1]!.state === 'special'; });
    expect([call, duck]).toEqual([true, true]);
  });
  it('the net first, the pike only when it lies', () => {
    const { s, f } = pen(['net_skimmer', 'snapper'], [[8, 5], [8, 7]], 'water', 4, 5);
    awake(s, ...f);
    begin(f[0]!, s.g, 'cast');
    let cast_ = -1;
    let bow = -1;
    run(s, 5, () => {
      if (cast_ < 0 && f[0]!.state === 'strike') cast_ = s.g.time;
      if (bow < 0 && cast_ >= 0 && f[1]!.state === 'windup') bow = s.g.time;
    });
    expect(cast_).toBeGreaterThan(0);
    if (bow > 0) expect(bow - cast_).toBeGreaterThan(0.55);
    expect(Number(f[1]!.d.cool)).toBeLessThan(99);
  });
  it('the last small one of three stops short, and then runs or fights quicker', () => {
    for (const kind of ['clockhead', 'runaway_turnip']) {
      const { s, f } = pen([kind, kind, kind], [[8, 3], [9, 5], [10, 7]], 'open', 5, 5);
      awake(s, ...f);
      run(s, 0.2);
      fell(s, f[0]!);
      expect(f[2]!.d.sp).not.toBe('daunt');
      fell(s, f[1]!);
      expect([f[2]!.state, f[2]!.d.sp]).toEqual(['special', 'daunt']);
      run(s, 1.7);
      expect(f[2]!.d.sp === 'flee' || f[2]!.d.brave === true).toBe(true);
      if (ENEMIES[kind]!.timid) expect(f[2]!.d.sp).toBe('flee');
      run(s, 4);
      expect(f[2]!.state === 'special' && f[2]!.d.sp === 'flee').toBe(false);
    }
  });
});

describe('spells', () => {
  it('Telekinesis: the Bramble Hog is a ball of thorns, and hurts what it is thrown at', () => {
    const { s, f } = pen(['bramble_hog', 'clockhead'], [[7, 5], [9, 5]], 'open', 5, 5);
    awake(s, ...f);
    s.g.p.facing = 'right';
    s.g.hitActor(f[0]!, { dmg: 1, kx: 260, ky: 0, spell: 'telekinesis', kind: 'spell' });
    run(s, 0.05);
    expect(pose(f[0]!)).toMatch(/^curl/);
    run(s, 0.7);
    expect(f[1]!.hp).toBeLessThan(f[1]!.maxHp);
  });
  it('Frost on the tongue: the Stump Toad is stuck to the ground', () => {
    const { s, f } = pen(['stump_toad'], [[8, 5]], 'open', 5, 5);
    const a = f[0]!;
    awake(s, a);
    begin(a, s.g, 'tongue');
    for (let i = 0; i < 120 && a.state !== 'strike'; i++) run(s, 1 / 60);
    run(s, 0.12);
    cast(s, a, 'frost', 0);
    expect(a.d.glued).toBe(true);
    const hp = a.hp;
    a.inv = 0;
    s.g.hitActor(a, { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'melee' });
    expect(hp - a.hp).toBeGreaterThanOrEqual(2);
    run(s, 3.3);
    expect(a.d.sp).toBe('knot');
  });
  it('Lightning in the water reaches every fish near by, and him if he swims', () => {
    const { s, f } = pen(['snapper', 'net_skimmer'], [[8, 5], [10, 5]], 'water');
    awake(s, ...f);
    cast(s, f[0]!, 'lightning');
    expect(f[1]!.hp).toBe(f[1]!.maxHp - 1);
  });
  it('Frost on a Reed Pike: a floe that carries him', () => {
    const { s, f } = pen(['snapper'], [[8, 5]], 'water', 5, 5);
    const a = f[0]!;
    awake(s, a);
    cast(s, a, 'frost', 0);
    expect(a.frozen).toBeGreaterThan(5.5);
    expect(s.g.terrainAtPx(a.x + a.w / 2, a.y + a.h / 2)).not.toBe(TERRAIN.deep);
    run(s, 6.5);
    expect(s.g.terrainAtPx(a.x + a.w / 2, a.y + a.h / 2)).toBe(TERRAIN.deep);
  });
  it('Lightning goes through the whole bunch of Whistler Bats', () => {
    const { s, f } = pen(['roost_bat', 'roost_bat', 'roost_bat'], [[7, 3], [9, 3], [11, 3]]);
    awake(s, ...f);
    cast(s, f[0]!, 'lightning');
    for (const a of f.slice(1)) expect(a.hp).toBe(a.maxHp - 1);
  });
  it('Gale under an Icicle Bat: it comes down early and sticks', () => {
    const { s, f } = pen(['rime_bat'], [[8, 5]], 'open', 6, 5);
    const a = f[0]!;
    run(s, 0.05);
    expect(a.d.mask).toBe(true);
    cast(s, a, 'gale', 0);
    run(s, 0.5);
    expect(a.d.z).toBe(0);
    expect(a.stun).toBeGreaterThan(1);
    expect(pose(a)).toBe('stuck');
  });
  it('Frost holds a Rock Crab and a Stilt Croaker for four seconds', () => {
    for (const kind of ['rock_crab', 'stilt_croaker']) {
      const { s, f } = pen([kind], [[8, 5]]);
      awake(s, f[0]!);
      cast(s, f[0]!, 'frost', 0);
      expect(f[0]!.frozen, kind).toBe(4);
    }
  });
  it('Blink: Snags are pulled shut, the Split Stag is whole, the Gloom Twin tries it too', () => {
    const { s, f } = pen(['rift_mite', 'rift_mite'], [[8, 5], [9, 5]]);
    awake(s, ...f);
    cast(s, f[0]!, 'blink', 0);
    for (const a of f) expect(a.stun).toBe(3);
    run(s, 0.1);
    expect(['shut', 'zip']).toContain(pose(f[0]!));
    const two = pen(['veil_shade'], [[8, 5]], 'open', 5, 5);
    awake(two.s, ...two.f);
    cast(two.s, two.f[0]!, 'blink', 0);
    expect(two.f[0]!.d.sp).toBe('calm');
    const three = pen(['gloom_shade'], [[8, 5]], 'open', 4, 5);
    awake(three.s, ...three.f);
    run(three.s, 0.5);
    three.s.g.p.x += 40;
    run(three.s, 0.05);
    expect(three.f[0]!.stun).toBeGreaterThan(1.8);
    expect(three.f[0]!.d.walled).toBe(true);
    // Walking is no blink.
    run(three.s, 3);
    three.s.step(60, { x: 1, y: 0 });
    expect(three.f[0]!.d.walled).toBe(false);
  });
});

describe('what is left of them', () => {
  const LEFT: Record<string, string> = { ledge_ram: 'wool', floe_tusker: 'tusk_slid', sand_skitter: 'dune_shell', rift_mite: 'snag_point', veil_shade: 'stag_bow', roost_bat: 'bat_ears' };
  it.each(Object.entries(LEFT))('%s leaves %s', (kind, thing) => {
    const { s, f } = pen([kind], [[8, 5]]);
    awake(s, f[0]!);
    fell(s, f[0]!);
    expect(things(s, thing)).toHaveLength(1);
    run(s, 3);
    expect(things(s, thing)).toHaveLength(0);
  });
  it('fish and net sink in the water', () => {
    const { s, f } = pen(['snapper', 'net_skimmer'], [[8, 5], [11, 5]], 'water');
    awake(s, ...f);
    for (const a of f) fell(s, a);
    expect(things(s, 'pike_belly')).toHaveLength(1);
    expect(things(s, 'net_sinks')).toHaveLength(1);
  });
  it('the last ball rolls on, harms nobody and falls apart', () => {
    for (const [kind, ball] of [['field_beetle', 'hay_off'], ['sand_skitter', 'dune_off']] as const) {
      const { s, f } = pen([kind], [[8, 5]], 'open', 6, 5);
      const a = f[0]!;
      awake(s, a);
      a.d.ball = true;
      a.facing = 'left';
      fell(s, a);
      const t = things(s, ball)[0]!;
      const x = t.x;
      s.g.save.hp = 6;
      s.g.p.inv = 0;
      s.step(40);
      expect(t.x).toBeLessThan(x - 8);
      expect(s.g.save.hp).toBe(6);
      s.step(120);
      expect(things(s, ball)).toHaveLength(0);
    }
  });
});

describe('every one of them can be beaten', () => {
  // Relics he has when he meets them first.
  const WHEN: Record<string, number> = {
    meadow_slime: 0, field_beetle: 0, bucket_crab: 0, clockhead: 0, runaway_turnip: 0, sheaf_crow: 0, dusk_bat: 0, bramble_hog: 0, stump_toad: 0, twig_strider: 0, moss_slime: 0, tunnel_beetle: 0,
    ledge_ram: 1, stone_golem: 1, stone_dropper: 1, roost_bat: 1, rock_crab: 1, frost_wisp: 2, post_owl: 2, floe_tusker: 2, rime_bat: 2, glass_shard: 2,
    sand_skitter: 3, jar_cobra: 3, glass_tick: 3, sand_lurker: 3, ember_crawler: 4, crucible_snail: 4, cinder_imp: 4, bog_slime: 5, stilt_croaker: 5, gnat_cloud: 5, gloom_shade: 5, rift_mite: 1, veil_shade: 5,
  };
  it.each(Object.entries(WHEN))('%s, with the sword of then', (kind, relics) => {
    const all = [0, 1, 2].map((n) => bout(kind, relics, n));
    expect(all.filter((b) => b.won !== null).length, JSON.stringify(all)).toBeGreaterThanOrEqual(2);
    // Whoever only strikes sees what it can do. (These are small, or run, or are met asleep.)
    if (!['meadow_slime', 'runaway_turnip', 'sheaf_crow', 'twig_strider', 'tunnel_beetle', 'frost_wisp'].includes(kind)) for (const b of all) expect(b.begun, kind).toBeGreaterThan(0);
  });
  it('two that belong together do each other no harm and leave no fault', () => {
    for (const [pair, floor] of [[['bog_slime', 'gnat_cloud', 'dusk_bat'], 'open'], [['sheaf_crow', 'clockhead', 'clockhead'], 'open'], [['snapper', 'net_skimmer'], 'water'], [['floe_tusker', 'frost_wisp'], 'open'], [['field_beetle', 'field_beetle'], 'pillars'], [['bucket_crab', 'bucket_crab'], 'pits'], [['bramble_hog', 'bramble_hog'], 'pits']] as const) for (const plan of ['stand', 'near', 'walk'] as const) expect(watch(pair, plan, floor, 25, 1).faults, `${pair.join('+')} ${plan} ${floor}`).toEqual([]);
  });
});

it('the Coal Juggler of cave 12 stands beside the crystal, not on the way in', () => {
  const m = shippedMaps().get('cave_12')!;
  const j = m.entities.filter((e) => e.type === 'enemy' && e.props.kind === 'cinder_imp');
  expect(j.map((e) => [e.x, e.y])).toContainEqual([15, 6]);
});
