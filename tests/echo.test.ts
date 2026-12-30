// Echo, the eighth spell: where it can stand, what takes it away, what it
// presses, how it strikes with him, and the ways that stay open behind him.

import type { Actor } from '../src/game/types';
import { describe, expect, it } from 'vitest';
import { TILE } from '../src/core/config';
import { TERRAIN } from '../src/core/mapFormat';
import { isKept, updateEcho } from '../src/game/echo';
import { act, cast, ground, heard, put, room, start, stop } from './echo_kit';
import { openMap, sim, type Sim } from './helpers';

describe('casting', () => {
  it('leaves an echo on his exact pixel, facing as he does, and he walks on after a quarter of a second', () => {
    const s = start();
    s.g.p.x += 3.25;
    s.g.p.y -= 2.5;
    s.g.p.facing = 'left';
    const at = [s.g.p.x, s.g.p.y];
    cast(s);
    expect([s.g.echo!.x, s.g.echo!.y, s.g.echo!.facing]).toEqual([...at, 'left']);
    s.step(14);
    s.step(12, { x: 1, y: 0 });
    expect(s.g.p.x).toBeGreaterThan(at[0]! + 5);
    expect([s.g.echo!.x, s.g.echo!.y, s.g.echo!.facing]).toEqual([...at, 'left']);
    expect(s.g.p.cd.echo).toBeGreaterThan(0);
    expect(s.g.p.cd.echo).toBeLessThanOrEqual(1);
  });
  it('there is one at a time: a second cast takes the first away', () => {
    const s = start();
    const ev = heard(s);
    cast(s);
    const first = s.g.echo;
    s.place(12, 10);
    cast(s);
    expect(s.g.echo).not.toBe(first);
    expect(s.g.echo!.x).toBe(s.g.p.x);
    expect(ev.filter((e) => e.name === 'echo_gone').map((e) => e.kind)).toEqual(['recast']);
    expect(ev.filter((e) => e.name === 'echo_cast').length).toBe(2);
  });
  it('has no clock: where nothing hurts it, it stands for as long as he likes', () => {
    const s = start();
    cast(s);
    s.step(60 * 120);
    expect(s.g.echo).not.toBeNull();
  });
  it('not while swimming, falling, rolling, hopping, thrown or in a scene: a dull tick, and no cooldown', () => {
    const spoil: [string, (s: Sim) => void][] = [
      ['swimming', (s) => { ground(s.g.map, TERRAIN.deep, 9, 9, 3, 3); s.step(1); expect(s.g.p.swim).toBe(true); }], ['falling', (s) => { s.g.p.fallT = 0.3; }], ['rolling', (s) => { s.g.p.dodgeT = 0.2; }],
      ['hopping', (s) => { s.g.p.hop = { t: 0.2 } as never; }], ['thrown', (s) => { s.g.p.kx = 80; }], ['a scene', (s) => { s.g.run([['wait', 1]]); }],
    ];
    for (const [why, how] of spoil) {
      const s = start();
      how(s);
      s.press('spell');
      expect(s.g.echo, why).toBeNull();
      expect(s.g.p.cd.echo ?? 0, why).toBe(0);
    }
  });
  it('not where he could not stand himself, but on ice, shallows and poison', () => {
    for (const [kind, ok] of [[TERRAIN.floor, true], [TERRAIN.shallow, true], [TERRAIN.ice, true], [TERRAIN.poison, true], [TERRAIN.pit, false], [TERRAIN.lava, false], [TERRAIN.deep, false], [TERRAIN.current, false]] as const) {
      const s = start();
      ground(s.g.map, kind, 10, 10);
      s.press('spell');
      expect(s.g.echo !== null, `terrain ${kind}`).toBe(ok);
    }
  });
});

describe('what takes it away', () => {
  it('leaving the room, and leaving the map', () => {
    const m = openMap(24, 12, 4, 5);
    room(m, 'r1', 0, 0, 10, 9);
    room(m, 'r2', 10, 0, 10, 9);
    const s = start(m, 8, 5);
    const ev = heard(s);
    cast(s);
    s.step(90, { x: 1, y: 0 });
    expect(s.g.room!.id).toBe('r2');
    expect(s.g.echo).toBeNull();
    expect(ev.find((e) => e.name === 'echo_gone')!.kind).toBe('left');
    cast(s);
    expect(s.g.echo).not.toBeNull();
    s.g.enterMap('test', 's');
    expect(s.g.echo).toBeNull();
  });
  it('his own end', () => {
    const s = start();
    cast(s);
    s.g.save.hp = 1;
    s.g.p.inv = 0;
    s.g.p.grace = 0;
    s.g.hurt(50, 0, 0);
    expect(s.g.p.dead).toBe(true);
    expect(s.g.echo).toBeNull();
  });
  it('the ground under it: melted ice, a bridge that goes', () => {
    const m = openMap();
    ground(m, TERRAIN.pit, 10, 12);
    put(m, 'patch', 10, 12, { cond: 'plain', tile: 'bridge', terrain: TERRAIN.floor });
    const s = start(m);
    s.g.setFlag('plain');
    s.step(1);
    s.place(10, 12);
    const ev = heard(s);
    cast(s);
    expect(s.g.echo).not.toBeNull();
    s.place(10, 9);
    s.g.setFlag('plain', false);
    s.step(2);
    expect(s.g.echo).toBeNull();
    expect(ev.find((e) => e.name === 'echo_gone')!.kind).toBe('ground');

    const t = start();
    ground(t.g.map, TERRAIN.deep, 10, 10);
    t.g.ice.set(10 * 20 + 10, t.g.time + 1);
    t.g.p.swim = false;
    cast(t);
    expect(t.g.echo, 'on ice').not.toBeNull();
    t.place(12, 10);
    t.step(90);
    expect(t.g.echo, 'melted').toBeNull();
  });
  it('a gate that would shut on it: the gate shuts, the echo is gone', () => {
    const m = openMap();
    const door = put(m, 'door', 10, 8, { lock: 'cond', cond: 'open' });
    const s = start(m);
    s.g.setFlag('open');
    s.step(2);
    expect(act(s, door).solid).toBe(false);
    s.place(10, 8);
    cast(s);
    s.place(10, 11);
    s.g.setFlag('open', false);
    s.step(3);
    expect(act(s, door).solid).toBe(true);
    expect(s.g.echo).toBeNull();
  });
});

describe('its body', () => {
  // (Until it had health the rule was that nothing hurts it. What does is in echo_harm.test.ts.)
  it('nothing moves it and nobody bumps into it, not even while it is hurt', () => {
    const m = openMap();
    put(m, 'enemy', 13, 10, { kind: 'bog_slime' });
    const s = start(m);
    cast(s);
    s.place(4, 4);
    s.g.echo!.hp = 9;
    const at = [s.g.echo!.x, s.g.echo!.y];
    s.g.shoot({ x: s.g.echo!.x + 5, y: s.g.echo!.y - 30, vx: 0, vy: 80, dmg: 3, kind: 'orb', reflect: true, life: 3 });
    const shot = s.g.shots[0]!;
    s.step(60);
    // The shot has hurt it and gone no further. It has not moved by a hair.
    expect(shot.dead).toBe(true);
    expect(s.g.echo!.hp).toBe(6);
    expect([s.g.echo!.x, s.g.echo!.y]).toEqual(at);
    for (let i = 0; i < 300; i++) { s.g.echo!.hp = 9; s.step(1); }
    expect([s.g.echo!.x, s.g.echo!.y]).toEqual(at);
    // Nor does he: he walks through it.
    s.place(8, 10);
    s.step(70, { x: 1, y: 0 });
    expect(s.g.p.x).toBeGreaterThan(s.g.echo!.x + 5);
  });
  it('is as heavy as he is: every plate he can press, but not one made for a block', () => {
    const m = openMap();
    const a = put(m, 'plate', 10, 10, { flag: 't.a' });
    const b = put(m, 'plate', 12, 10, { flag: 't.b', blockOnly: true });
    const s = start(m);
    s.step(2);
    expect(s.g.flag('t.a')).toBe(true);
    cast(s);
    s.place(4, 4);
    s.step(30);
    expect(s.g.flag('t.a')).toBe(true);
    expect(act(s, a).frame).toBe(1);
    s.place(12, 10);
    cast(s);
    s.place(4, 4);
    s.step(5);
    expect(s.g.flag('t.a')).toBe(false);
    expect(s.g.flag('t.b')).toBe(false);
    expect(act(s, b).frame).toBe(0);
  });
  it('presses exactly where he would: pixel for pixel', () => {
    const m = openMap();
    put(m, 'plate', 10, 10, { flag: 't.a' });
    for (let dx = -14; dx <= 14; dx += 1) {
      const s = start(m, 10, 10);
      s.g.p.x += dx;
      s.step(2);
      const his = s.g.flag('t.a');
      cast(s);
      s.place(3, 3);
      s.step(2);
      expect(s.g.flag('t.a'), `${dx}`).toBe(his);
    }
  });
  it('stops a sliding block as he does', () => {
    const m = openMap(20, 20, 4, 10);
    ground(m, TERRAIN.ice, 6, 10, 10, 1);
    const id = put(m, 'block', 6, 10, {});
    const s = start(m, 11, 10);
    cast(s);
    s.place(5, 10);
    s.step(200, { x: 1, y: 0 });
    const with_ = act(s, id).x / TILE;
    expect(with_).toBeLessThan(11);
    s.g.echo = null;
    s.step(200, { x: 1, y: 0 });
    expect(act(s, id).x / TILE).toBeGreaterThan(with_);
  });
  it('carries a light in a dark room and lights no torch', () => {
    const m = openMap();
    const id = put(m, 'torch', 10, 9, { flag: 't.f' });
    const s = start(m);
    s.g.p.facing = 'up';
    cast(s);
    s.place(4, 4);
    s.step(60);
    expect(act(s, id).d.lit === true).toBe(false);
  });
  it('spells do nothing to it, and Blink goes through it', () => {
    const s = start(openMap(), 8, 10);
    cast(s);
    const e = s.g.echo;
    s.place(7, 10);
    s.g.p.facing = 'right';
    s.step(20);
    for (const id of ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation']) { cast(s, id); s.step(20); }
    const x = s.g.p.x;
    cast(s, 'blink');
    expect(s.g.p.x).toBeGreaterThan(x + 20);
    expect(s.g.echo).toBe(e);
    expect([e!.x, e!.y]).toEqual([8 * TILE + 3, 10 * TILE + 8]);
  });
});

describe('the raft', () => {
  const lake = (): { s: Sim; raft: string } => {
    const m = openMap(20, 20, 4, 10);
    ground(m, TERRAIN.deep, 6, 10, 10, 1);
    const raft = put(m, 'raft', 6, 10, {});
    return { s: start(m, 6, 10), raft };
  };
  it('carries it, answers to a gust that touches it, and drifts back when the echo goes', () => {
    const { s, raft } = lake();
    cast(s);
    expect(s.g.echo!.raft).toBe(act(s, raft));
    s.place(5, 10);
    s.g.p.facing = 'right';
    s.step(20);
    cast(s, 'gale');
    s.step(60);
    expect(act(s, raft).x).toBeGreaterThan(9 * TILE);
    const at = s.g.echo!;
    expect(at.x - act(s, raft).x).toBeCloseTo(3, 5);
    // Another echo on the shore: the raft lies again where he left the first.
    cast(s);
    s.step(2);
    expect(act(s, raft).x).toBe(6 * TILE);
  });
  it('a gust that does not touch it leaves it alone', () => {
    const { s, raft } = lake();
    cast(s);
    s.place(5, 10);
    s.g.p.facing = 'left';
    s.step(20);
    cast(s, 'gale');
    s.step(60);
    expect(act(s, raft).x).toBe(6 * TILE);
  });
  it('never goes from under his feet', () => {
    const { s, raft } = lake();
    cast(s);
    s.step(20);
    s.g.p.facing = 'right';
    cast(s, 'gale');
    s.step(60);
    const x = act(s, raft).x;
    expect(x).toBeGreaterThan(8 * TILE);
    cast(s);
    s.step(2);
    expect(act(s, raft).x).toBeGreaterThanOrEqual(x);
  });
});

describe('its strike', () => {
  /** The cairn has long been found out: it is no pile of stones any more, and past its first moment. */
  const up = (a: Actor): void => { Object.assign(a.d, { mask: false, risen: true, woke: true, saw: true, soft: 0 }); };
  const duel = (): { s: Sim; a: string; b: string } => {
    const m = openMap();
    const a = put(m, 'enemy', 10, 12, { kind: 'stone_golem' });
    const b = put(m, 'enemy', 5, 12, { kind: 'stone_golem' });
    const s = start(m, 10, 11);
    for (const id of [a, b]) { act(s, id).hp = 99; act(s, id).stun = 99; up(act(s, id)); }
    cast(s);
    s.place(5, 11);
    s.g.p.facing = 'down';
    s.step(20);
    return { s, a, b };
  };
  it('lands in the same tick as his, from its own place, with the same damage', () => {
    const { s, a, b } = duel();
    s.step(1, stop, ['melee']);
    const lost = (id: string): number => 99 - act(s, id).hp;
    expect(lost(a)).toBeGreaterThan(0);
    expect(lost(a)).toBe(lost(b));
  });
  it('goes the way it faces, not the way he does', () => {
    const { s, a, b } = duel();
    s.g.p.facing = 'up';
    s.step(1, stop, ['melee']);
    expect(act(s, b).hp).toBe(99);
    expect(act(s, a).hp).toBeLessThan(99);
  });
  it('copies neither spin nor bolt nor spells nor the roll', () => {
    const { s, a } = duel();
    s.g.p.facing = 'up';
    s.step(1, stop, ['ranged']);
    s.step(30);
    for (const id of ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink']) { cast(s, id); s.step(20); }
    s.press('dodge');
    s.step(40);
    expect(act(s, a).hp).toBe(99);
    // The spin: hold until it is full, let go.
    s.place(5, 11);
    s.step(1, stop, ['melee']);
    const once = act(s, a).hp;
    s.step(120, stop, ['melee']);
    const ev = heard(s);
    s.step(20);
    expect(ev.some((e) => e.name === 'spin')).toBe(true);
    expect(act(s, a).hp).toBe(once);
  });
  it('two blows on one foe count once, and the thing between them is named', () => {
    const m = openMap();
    const id = put(m, 'enemy', 10, 11, { kind: 'stone_golem' });
    const s = start(m, 10, 10);
    act(s, id).hp = 99;
    act(s, id).stun = 99;
    up(act(s, id));
    cast(s);
    s.step(20);
    const alone = (): number => { const h = act(s, id).hp; s.step(1, stop, ['melee']); const d = h - act(s, id).hp; s.step(40); return d; };
    const ev = heard(s);
    const both = alone();
    const said = ev.find((e) => e.name === 'echo_strike')!;
    expect(said.actor?.id).toBe(id);
    s.g.echo = null;
    expect(both).toBe(alone());
  });
  it('pulls one lever once, and two levers in one stroke', () => {
    const m = openMap();
    put(m, 'switch', 10, 12, { flag: 't.one', mode: 'toggle' });
    put(m, 'switch', 5, 12, { flag: 't.two', mode: 'toggle' });
    const s = start(m, 10, 11);
    cast(s);
    s.step(20);
    s.step(1, stop, ['melee']);
    expect(s.g.flag('t.one'), 'both on one lever').toBe(true);
    s.place(5, 11);
    s.step(40);
    s.step(1, stop, ['melee']);
    expect(s.g.flag('t.one')).toBe(false);
    expect(s.g.flag('t.two')).toBe(true);
  });
  it('turns back a shot, as he does', () => {
    const s = start();
    cast(s);
    s.place(3, 3);
    s.step(20);
    const e = s.g.echo!;
    s.g.shoot({ x: e.x + 5, y: e.y + 18, vx: 0, vy: -10, dmg: 1, kind: 'orb', reflect: true, life: 3 });
    s.step(1, stop, ['melee']);
    expect(s.g.shots[0]!.team).toBe('player');
    expect(s.g.shots[0]!.vy).toBeGreaterThan(0);
  });
  it('says a strike happened every time, whether it met something or not', () => {
    const s = start();
    cast(s);
    s.step(20);
    const ev = heard(s);
    s.step(1, stop, ['melee']);
    const [his, its] = [ev.find((e) => e.name === 'swing')!, ev.find((e) => e.name === 'echo_strike')!];
    expect(his.tick).toBe(its.tick);
  });
});

describe('a way he has gone stays open', () => {
  /** Rows 9 to 11 are a pit; a bridge of three pieces at column 10 stands while the plate at (4, 12) is held. */
  const gorge = (cond = 't.p', more: Record<string, string | number | boolean> = {}, terrain: number = TERRAIN.floor): { s: Sim; ids: string[] } => {
    const m = openMap();
    ground(m, TERRAIN.pit, 0, 9, 20, 3);
    const ids = [9, 10, 11].map((y) => put(m, 'patch', 10, y, { cond, tile: 'bridge_v', terrain, ...more }));
    put(m, 'plate', 4, 13, { flag: 't.p' });
    const s = start(m, 4, 13);
    return { s, ids };
  };
  const across = (s: Sim): void => { s.place(10, 13); s.step(2); s.step(80, { x: 0, y: -1 }); };
  it('walked over while an echo stands, it needs its condition no more, all three pieces of it', () => {
    const { s, ids } = gorge();
    cast(s);
    s.place(10, 13);
    s.step(5);
    expect(ids.every((id) => !isKept(s.g, { id }))).toBe(true);
    const ev = heard(s);
    s.step(28, { x: 0, y: -1 });
    expect(ids.map((id) => isKept(s.g, { id }))).toEqual([true, true, true]);
    expect(ev.filter((e) => e.name === 'way_kept').length).toBe(3);
    s.step(60, { x: 0, y: -1 });
    expect(s.g.p.y).toBeLessThan(9 * TILE);
    // A new echo on this side lets the plate go: the bridge lies there all the same.
    cast(s);
    s.step(5);
    expect(s.g.flag('t.p')).toBe(false);
    expect(s.g.terrainAtPx(10 * TILE + 8, 10 * TILE + 8)).toBe(TERRAIN.floor);
    s.step(90, { x: 0, y: 1 });
    expect(s.g.p.y).toBeGreaterThan(12 * TILE);
    // Saved and loaded.
    s.g.enterMap('test', 's');
    expect(s.g.terrainAtPx(10 * TILE + 8, 10 * TILE + 8)).toBe(TERRAIN.floor);
    const saved = JSON.stringify(s.g.snapshot());
    const t = sim(s.g.map);
    expect(t.g.loadGame(saved)).toBe(true);
    for (const id of ids) expect(isKept(t.g, { id }), id).toBe(true);
  });
  it('without an echo nothing changes', () => {
    const { s, ids } = gorge('');
    across(s);
    expect(s.g.p.y).toBeLessThan(9 * TILE);
    expect(ids.some((id) => isKept(s.g, { id }))).toBe(false);
    const u = gorge();
    u.s.g.setFlag('t.p');
    // (Held up by something else than an echo.)
    for (let i = 0; i < 60; i++) { u.s.g.setFlag('t.p'); if (i === 0) u.s.place(10, 11); u.s.step(1); }
    expect(u.ids.some((id) => isKept(u.s.g, { id }))).toBe(false);
  });
  it('only what lasts no longer than his visit: no permanent flag, no spell, no wall', () => {
    for (const [cond, terrain] of [['done', TERRAIN.floor], ['spell:echo', TERRAIN.floor], ['t.p', TERRAIN.solid], ['t.p', TERRAIN.deep]] as const) {
      const { s, ids } = gorge(cond, {}, terrain);
      s.g.setFlag('done');
      cast(s);
      s.place(10, 10);
      updateEcho(s.g, 0);
      expect(ids.some((id) => isKept(s.g, { id })), `${cond} ${terrain}`).toBe(false);
    }
  });
  it('a door as well; and Blink through it counts', () => {
    const m = openMap();
    ground(m, TERRAIN.solid, 0, 9, 20, 1);
    ground(m, TERRAIN.floor, 10, 9);
    const door = put(m, 'door', 10, 9, { lock: 'cond', cond: 't.p' });
    put(m, 'plate', 4, 13, { flag: 't.p' });
    for (const how of ['walk', 'blink']) {
      const s = start(m, 4, 13);
      cast(s);
      s.place(10, 10);
      s.step(40); // (the light in the floor has to get there first)
      expect(act(s, door).solid).toBe(false);
      s.g.p.facing = 'up';
      if (how === 'walk') s.step(40, { x: 0, y: -1 });
      else cast(s, 'blink');
      expect(s.g.p.y, how).toBeLessThan(9 * TILE);
      s.step(3);
      expect(isKept(s.g, { id: door }), how).toBe(true);
      cast(s);
      s.step(40);
      expect(act(s, door).solid, how).toBe(false);
    }
  });
  it('`stays`: open for good as soon as its condition holds, without going in, and without an echo', () => {
    const { s, ids } = gorge('t.p', { stays: true });
    s.step(3);
    expect(ids.every((id) => isKept(s.g, { id }))).toBe(true);
    s.place(4, 15);
    s.step(5);
    expect(s.g.flag('t.p')).toBe(false);
    expect(s.g.terrainAtPx(10 * TILE + 8, 10 * TILE + 8)).toBe(TERRAIN.floor);
  });
});

describe('the rest', () => {
  it('the same input gives the same game', () => {
    const play = (): string => {
      const m = openMap();
      for (const [i, kind] of ['bog_slime', 'dusk_bat', 'sand_skitter', 'field_beetle'].entries()) put(m, 'enemy', 4 + i * 3, 6, { kind });
      const s = start(m);
      for (let i = 0; i < 1500; i++) {
        s.g.save.hp = 6;
        const d = [stop, { x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 }, { x: 0, y: 1 }][(i >> 4) % 5]!;
        s.step(1, d, i % 97 === 0 ? ['spell'] : i % 31 === 0 ? ['melee'] : []);
      }
      return JSON.stringify([s.g.p.x, s.g.p.y, s.g.echo && [s.g.echo.x, s.g.echo.y], s.g.actors.map((a) => [a.x, a.y, a.hp]), s.g.rand()]);
    };
    expect(play()).toBe(play());
  });
  it('is nowhere in the save', () => {
    const s = start();
    cast(s);
    s.step(30);
    s.g.requestSave();
    expect(JSON.stringify(s.g.save)).not.toMatch(/"echo":\{|swing/);
  });
  it('the dog goes to it once', () => {
    const s = start();
    if (!s.g.dog) { s.g.setFlag('has_dog'); s.g.enterMap('test', 's'); s.step(2); }
    if (!s.g.dog) return;
    s.place(10, 10);
    s.g.dog.x = s.g.p.x + 20;
    s.g.dog.y = s.g.p.y;
    cast(s);
    const e = { ...s.g.echo! };
    s.place(14, 10);
    let near = Infinity;
    for (let i = 0; i < 240; i++) { s.step(1); near = Math.min(near, Math.hypot(s.g.dog.x - e.x, s.g.dog.y - e.y)); }
    expect(near).toBeLessThan(20);
    // Then it is with him again.
    s.step(400);
    expect(Math.hypot(s.g.dog.x - s.g.p.x, s.g.dog.y - s.g.p.y)).toBeLessThan(40);
  });
});
