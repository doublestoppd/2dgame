// Every part a move can be made of, every answer and every way to lie in wait,
// tried with a creature that exists only here.
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/game/data';
import { PARTS } from '../src/game/foes/parts';
import { begin, deedsOf, marksOf } from '../src/game/foes/table';
import { heroX, midX, midY } from '../src/game/foes/turns';
import type { Actor, EnemyDef, Hit, MoveDef } from '../src/game/types';
import { arena, enter, foesOf, readRow, watch, type Floor } from './foes_lab';
import type { Sim } from './helpers';

const BASE: EnemyDef = { ...ENEMIES.ledge_ram!, name: 'Trial', view: 'F', size: [12, 12], sprite: 'ledge_ram', voice: undefined, answer: undefined, hp: 6, place: { like: 'near', dist: 30 } } as EnemyDef;
const make = (kind: string, over: Partial<EnemyDef>): void => { ENEMIES[kind] = { ...BASE, ...over } as EnemyDef; };
const MOVES: Record<string, Partial<MoveDef> & { part: string }> = {
  dash: { part: 'dash', far: 60, bounce: 2 },
  trail: { part: 'dash', far: 70, thing: 'ink', step: 12, stick: 1.2 },
  leap: { part: 'arc', far: 60, r: 14 },
  swoop: { part: 'arc', low: true, far: 70, w: 14, air: 0.6 },
  slam: { part: 'area', shape: 'disc', r: 34 },
  stab: { part: 'area', shape: 'lane', r: 44, w: 10 },
  spot: { part: 'area', shape: 'spot', r: 14 },
  ring: { part: 'ring', r: 10, far: 60, speed: 60, gap: 70 },
  line: { part: 'line', n: 6, step: 12, r: 8, time: 0.08 },
  shoot: { part: 'shoot', n: 3, step: 0.3 },
  fan: { part: 'fan', n: 5, arc: 70 },
  star: { part: 'fan', n: 8, arc: 360 },
  lob: { part: 'lob', thing: 'jar', way: 'spot', n: 3, step: 26, air: 0.7 },
  bowl: { part: 'lob', thing: 'jar', way: 'roll', far: 90, speed: 100 },
  boomerang: { part: 'lob', thing: 'jar', way: 'back', far: 60, speed: 100 },
  lay: { part: 'lay', thing: 'ink', r: 16, dmg: 0 },
  wind: { part: 'force', shape: 'wedge', r: 60, arc: 70, push: 50, time: 0.8, dmg: 0 },
  pull: { part: 'force', shape: 'disc', r: 60, push: -45, time: 0.8, dmg: 0 },
  stance: { part: 'hold', time: 1, dmg: 0 },
  pike: { part: 'hold', shape: 'lane', r: 30, w: 8, time: 1 },
  step: { part: 'step', at: 'behind', time: 0.5, r: 14 },
  rise: { part: 'step', at: 'him', time: 0.6, r: 14 },
  link: { part: 'link', far: 120, time: 1.2, w: 6 },
  call: { part: 'friend', r: 90, haste: 1.4, time: 3, dmg: 0 },
};
const move = (id: string): MoveDef => ({ id, when: { near: 100 }, tell: 0.7, pose: 'wind', act: 'attack', open: 1, dmg: 1, ...MOVES[id]! }) as MoveDef;
for (const id of Object.keys(MOVES)) make(`t_${id}`, { moves: [move(id)] });
make('t_bomb', { moves: [{ ...move('slam'), id: 'bomb', part: 'burst', r: 28 } as MoveDef] });
const blow = (kx: number, ky = 0, kind = 'melee', spell: string | null = null): Hit => ({ dmg: 1, kx, ky, kind, spell }) as Hit;
function face(kind: string, d = 34, floor: Floor = 'open', awake = true): { s: Sim; a: Actor } {
  const s = enter(arena([kind], floor, [[10, 5]]));
  s.step(60);
  const a = foesOf(s)[0]!;
  if (awake) {
    Object.assign(a.d, { saw: true, met: true, cool: 99 });
    a.state = 'idle';
  }
  s.g.p.x = midX(a) - d - 5;
  s.g.p.y = midY(a) - 4;
  s.step(1);
  return { s, a };
}
function until(s: Sim, ok: () => boolean, n = 600): boolean {
  for (let i = 0; i < n && !ok(); i++) s.step(1);
  return ok();
}

describe('the parts', () => {
  it('all of them are tried here', () => {
    const tried = new Set([...Object.values(MOVES).map((m) => m.part), 'burst', 'row']);
    expect(Object.keys(PARTS).filter((p) => !tried.has(p))).toEqual([]);
  });
  for (const id of [...Object.keys(MOVES), 'bomb']) {
    it(`${id}: warns, happens, ends, and nothing goes wrong in three rooms`, () => {
      const kind = `t_${id}`;
      expect(readRow(kind)).toEqual([]);
      for (const floor of ['open', 'pillars', 'pits'] as const) for (const plan of ['near', 'walk', 'stand'] as const) {
        const r = watch([kind, kind], plan, floor, 16, 1);
        expect(r.faults, `${floor}, ${plan}`).toEqual([]);
        if (plan === 'near') expect(Object.keys(r.moves)).toEqual([`${kind}.${id}`]);
      }
    });
  }
  const hits = ['dash', 'leap', 'swoop', 'slam', 'stab', 'spot', 'ring', 'line', 'shoot', 'fan', 'lob', 'bowl', 'pike', 'step', 'rise', 'bomb'];
  for (const id of hits) it(`${id}: hurts one who stands there, and shows it before`, () => {
    const { s, a } = face(`t_${id}`, 28);
    const g = s.g;
    g.p.inv = 0;
    const hp = g.save.hp;
    begin(a, g, id);
    let shown = 0;
    for (let i = 0; i < 42; i++) {
      s.step(1);
      if (marksOf(a, g).length > 0) shown++;
    }
    expect(g.save.hp).toBe(hp);
    if (id !== 'shoot') expect(shown).toBeGreaterThan(35);
    until(s, () => g.save.hp < hp, 200);
    expect(g.save.hp).toBe(hp - 1);
  });
  it('the mark of a line is as long as the line', () => {
    const { s, a } = face('t_line', 28);
    begin(a, s.g, 'line');
    s.step(2);
    expect(marksOf(a, s.g)[0]!.shape.r).toBeGreaterThan(65);
  });
  it('a ring has a gap behind it, and is drawn as long as it burns', () => {
    const { s, a } = face('t_ring', 30);
    begin(a, s.g, 'ring');
    until(s, () => a.state === 'strike');
    s.step(4);
    expect(deedsOf(a, s.g)).toHaveLength(1);
    s.g.p.x = midX(a) + 40 - 5;
    const hp = s.g.save.hp;
    until(s, () => a.state === 'rest');
    expect(s.g.save.hp).toBe(hp);
  });
  it('wind pushes him, a pull draws him, a wall between keeps him', () => {
    for (const [id, way] of [['wind', -1], ['pull', 1]] as const) {
      const { s, a } = face(`t_${id}`, 40);
      begin(a, s.g, id);
      until(s, () => a.state === 'strike');
      const x = heroX(s.g);
      until(s, () => a.state === 'rest');
      expect((heroX(s.g) - x) * way, id).toBeGreaterThan(15);
    }
  });
  it('a wire burns between two, and breaks when one is in ice', () => {
    const s = enter(arena(['t_link', 't_link'], 'open', [[7, 5], [12, 5]]));
    s.step(60);
    const [a, b] = foesOf(s) as [Actor, Actor];
    begin(a, s.g, 'link');
    s.step(2);
    expect(a.d.mate).toBe(b.id);
    expect(marksOf(a, s.g)[0]!.shape.r).toBeGreaterThan(60);
    until(s, () => a.state === 'strike');
    b.frozen = 2;
    s.step(2);
    expect(a.state).toBe('rest');
  });
  it('a call makes friends hurry, but not warn for less', () => {
    const s = enter(arena(['t_call', 't_slam'], 'open', [[8, 5], [10, 5]]));
    s.step(60);
    const [a, b] = foesOf(s) as [Actor, Actor];
    begin(a, s.g, 'call');
    until(s, () => Number(b.d.hasteT ?? 0) > 0);
    expect(b.d.haste).toBe(1.4);
    begin(b, s.g, 'slam');
    expect(Number(b.d.tell)).toBeGreaterThanOrEqual(0.7);
  });
  it('a burst takes itself along and hurts others', () => {
    const s = enter(arena(['t_bomb', 'stone_golem'], 'open', [[8, 5], [9, 5]]));
    s.step(5);
    const [a, b] = foesOf(s) as [Actor, Actor];
    const hp = b.hp;
    begin(a, s.g, 'bomb');
    until(s, () => a.dead);
    expect(b.hp).toBe(hp - 2);
  });
});

describe('the answers', () => {
  make('t_hop', { moves: [move('slam')], answer: [{ do: 'hop', to: 'blow' }] });
  make('t_shut', { moves: [move('slam')], answer: [{ do: 'shut', to: 'blow', time: 0.8 }] });
  make('t_flee', { moves: [move('slam')], answer: [{ do: 'flee', to: 'hurt', time: 2 }] });
  make('t_swallow', { moves: [move('slam')], answer: [{ do: 'swallow', to: 'shot' }] });
  it('hops aside from the first blow, not from the next, and never while it warns', () => {
    const { s, a } = face('t_hop', 20);
    const y = a.y;
    s.g.hitActor(a, blow(100));
    expect(a.hp).toBe(6);
    s.step(12);
    expect(Math.abs(a.y - y)).toBeGreaterThan(10);
    s.g.hitActor(a, blow(100));
    expect(a.hp).toBe(5);
    s.step(150);
    a.inv = 0;
    begin(a, s.g, 'slam');
    s.g.hitActor(a, blow(100));
    expect(a.hp).toBe(4);
  });
  it('shuts for a moment, spells ring on it as well, then it is open again', () => {
    const { s, a } = face('t_shut', 20);
    s.g.hitActor(a, blow(100));
    s.g.hitActor(a, blow(100, 0, 'magic', 'flame'));
    expect(a.hp).toBe(6);
    s.step(60);
    s.g.hitActor(a, blow(100));
    expect(a.hp).toBe(5);
  });
  it('runs when it is hurt, and stumbles so that he can catch it', () => {
    const { s, a } = face('t_flee', 20);
    s.g.hitActor(a, blow(100));
    let trips = 0;
    let far = 0;
    for (let i = 0; i < 115; i++) {
      s.step(1);
      if (a.d.trips === true) trips++;
      far = Math.max(far, midX(a) - heroX(s.g));
    }
    expect(trips).toBeGreaterThan(10);
    expect(far).toBeGreaterThan(40);
  });
  it('swallows a shot and spits it back', () => {
    const { s, a } = face('t_swallow', 40);
    s.g.hitActor(a, blow(100, 0, 'ranged'));
    expect(a.hp).toBe(6);
    expect(until(s, () => s.g.shots.some((o) => o.team === 'enemy' && o.vx < 0), 60)).toBe(true);
  });
});

describe('lying in wait', () => {
  for (const start of ['asleep', 'mask', 'under'] as const) {
    make(`t_${start}`, { moves: [move('slam')], life: { start, wake: 26 } });
    it(`${start}: wakes when he comes near, by itself after a while, and cannot be struck while it is not there`, () => {
      const one = face(`t_${start}`, 80, 'open', false);
      one.s.g.p.x = midX(one.a) - 110;
      one.s.step(60);
      expect(one.a.d.met).toBeUndefined();
      expect(one.s.g.strike(one.a.x, one.a.y, 12, 12, blow(1))).toBe(start === 'under' ? 0 : 1);
      const two = face(`t_${start}`, 70, 'open', false);
      two.s.g.p.x = midX(two.a) - 60;
      expect(until(two.s, () => two.a.d.met === true, 300)).toBe(true);
      const three = face(`t_${start}`, 22, 'open', false);
      expect(until(three.s, () => three.a.d.met === true, 30)).toBe(true);
    });
  }
  it('the last one who hides comes out when the others have fallen', () => {
    const s = enter(arena(['t_slam', 't_under'], 'open', [[6, 5], [12, 2]]));
    s.step(60);
    const [a, b] = foesOf(s) as [Actor, Actor];
    expect(b.d.hid).toBe(true);
    s.g.damage(a, 20);
    s.g.p.x = 20;
    expect(until(s, () => b.d.hid === false, 220)).toBe(true);
  });
});
