// What the engine of the creatures promises for all of them, played with the
// sword he has by then: nobody dies before he has shown what he can do, an
// opening holds in ice and in a stun, and what he fetches is his.
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/game/data';
import { openNow, softNow } from '../src/game/foes/answers';
import { begin } from '../src/game/foes/table';
import { lob, roll } from '../src/game/foes/things';
import { heroX, midX, midY } from '../src/game/foes/turns';
import type { Actor, Hit } from '../src/game/types';
import { arena, bout, enter, foesOf, movers } from './foes_lab';
import type { Sim } from './helpers';

const hit = (spell: string | null, kx = 0, ky = 0, dmg = 1): Hit => ({ dmg, kx, ky, spell, kind: spell ? 'spell' : 'melee' });
function face(kind: string, dx = -40): { s: Sim; a: Actor } {
  const s = enter(arena([kind]));
  const a = foesOf(s)[0]!;
  Object.assign(a.d, { saw: true, met: true, mask: false, asleep: false, cool: 99 });
  a.x = 160;
  a.y = 80;
  s.step(1);
  put(s, a, dx);
  return { s, a };
}
function put(s: Sim, a: Actor, dx: number): void {
  s.g.p.x = midX(a) + dx - 5;
  s.g.p.y = midY(a) - 4;
  s.g.p.facing = dx < 0 ? 'right' : 'left';
  s.g.p.inv = s.g.p.grace = 0;
  s.g.save.hp = 6;
}
function until(s: Sim, ok: () => boolean, n = 500): void {
  for (let i = 0; i < n && !ok(); i++) s.step(1);
  expect(ok()).toBe(true);
}
const things = (s: Sim, name: string): Actor[] => s.g.actors.filter((t) => t.type === 'foething' && t.props.thing === name && !t.remove);
/** Relics he has when he first meets the creatures of a place. */
const RELICS: Record<string, number> = { d01: 0, d02: 1, d03: 2, d04: 3, d05: 4, d06: 5, d07: 6, d08: 7, veil: 7 };

const COATS = ['d01_husk', 'd02_shellback', 'd03_plateback', 'd04_storm_husk', 'd05_shellback', 'd05_relay_turret', 'd06_mist_veil', 'd06_wraith'];

describe('A fight with one of them', () => {
  for (const kind of movers().filter((k) => (RELICS[k.split('_')[0]!] ?? -1) >= 0)) {
    it(`${kind}: whoever only strikes sees what it can do, and does it in, if it wears no coat`, () => {
      const relics = RELICS[kind.split('_')[0]!]!;
      const def = ENEMIES[kind]!;
      const all = [0, 1, 2, 3, 4].map((seed) => bout(kind, relics, seed));
      const seen = new Set(all.flatMap((b) => b.moves));
      const blows = Math.ceil(def.hp / (2 + relics * 0.5));
      // (The crane answers the first blow by being a sheet of paper: that is what it does.)
      // (One or two blows and the small ones of the first temple are gone: they come in groups. The tick's answer to the first is a burning keg.)
      const small = blows <= 2;
      if (kind !== 'veil_mote' && kind !== 'd03_tunnel_mite' && !small) for (const b of all) expect(b.begun).toBeGreaterThan(0);
      // (With a coat, or not to be seen: strikes alone do nothing. foes_d01_d03 and foes_d04_d06 have them, with the spell.)
      if (COATS.includes(kind)) return;
      if (blows >= 5) expect([...seen].length).toBeGreaterThanOrEqual(def.moves!.length > 1 && kind !== 'd07_slag_crawler' ? 2 : 1);
      if (def.armor === 'lightning' && kind === 'veil_husk') return;
      for (const b of all) expect(b.won).not.toBeNull();
      const mean = all.reduce((n, b) => n + b.won!, 0) / all.length;
      if (!small) expect(mean).toBeGreaterThan(blows >= 6 ? 3 : blows >= 5 ? 2.2 : 1.4);
      expect(mean).toBeLessThan(45);
    });
  }
  it('three blows without a pause and it leaps out of his reach, and begins its next move there; not in ice, not stunned', () => {
    for (const how of ['free', 'ice', 'stun'] as const) {
      const { s, a } = face('d07_slag_crawler', -18);
      a.hp = a.maxHp = 99;
      for (let i = 0; i < 3; i++) {
        if (how === 'ice') a.frozen = 3;
        if (how === 'stun') a.stun = 1.5;
        a.inv = 0;
        s.g.hitActor(a, hit(null, 60));
        s.step(12);
      }
      expect(a.d.sp === 'away').toBe(how === 'free');
      if (how !== 'free') continue;
      until(s, () => a.state === 'windup', 90);
    }
  });
});

describe('An opening', () => {
  const OPENED: [string, (s: Sim, a: Actor) => void, number][] = [
    ['d07_bastion_guard', (s, a) => { put(s, a, -24); begin(a, s.g, 'drop'); until(s, () => a.state === 'strike'); s.step(3); }, 1],
    ['d08_fracture_golem', (s, a) => { a.d.drums = 0; s.step(2); }, 1],
    ['veil_warden', (s, a) => { begin(a, s.g, 'turn'); until(s, () => a.state === 'strike'); s.step(3); }, 1],
    ['d07_magma_golem', (s, a) => { a.d.dry = true; begin(a, s.g, 'load'); until(s, () => a.state === 'strike'); s.step(3); }, 2],
    ['d08_wisp', (s, a) => { begin(a, s.g, 'rings'); until(s, () => a.state === 'rest'); s.step(1); }, 2],
  ];
  for (const [kind, open, times] of OPENED) for (const how of ['nothing', 'ice', 'stun'] as const) {
    it(`${kind}: holds with ${how} on it`, () => {
      const { s, a } = face(kind, -60);
      open(s, a);
      if (how === 'ice') a.frozen = 3;
      if (how === 'stun') a.stun = 1.5;
      s.step(20);
      a.inv = 0;
      expect(times === 2 ? softNow(a, s.g) : openNow(a, s.g)).toBe(true);
      const hp = a.hp;
      s.g.hitActor(a, hit(null, 60));
      expect(hp - a.hp).toBeCloseTo(times * (how === 'ice' ? 1.5 : 1));
    });
  }
  it('a stunned Shield Sentinel does not turn: he walks round it', () => {
    const { s, a } = face('d08_shield_sentinel', -24);
    a.facing = 'left';
    a.stun = 1.5;
    put(s, a, 20);
    s.step(60);
    s.g.hitActor(a, hit(null, -60));
    expect(a.hp).toBe(a.maxHp - 1);
  });
});

describe('What they throw', () => {
  it('Telekinesis takes a thing out of the air or off the floor: it lies before him, hurts him no more, and his blow sends it off', () => {
    for (const [name, how] of [['coal', 'lie'], ['drum', 'roll'], ['sky_lamp', 'lie']] as const) {
      const { s, a } = face('d08_wisp', -60);
      a.d.cool = 99;
      a.y = 20;
      const x = heroX(s.g) + 40;
      const y = s.g.p.y + 4;
      const t = how === 'roll' ? roll(s.g, name, x, y, -60, 0, 200, a) : lob(s.g, name, x, y, x, y, 0.02, 0);
      s.step(3);
      s.g.save.progress = { ...s.g.save.progress, spells: ['telekinesis'] };
      s.g.save.spell = 'telekinesis';
      s.g.p.cd = {};
      s.g.p.facing = 'right';
      s.press('spell');
      expect([t.state, t.d.mine], name).toEqual(['lie', true]);
      expect(midX(t) - heroX(s.g), name).toBeGreaterThan(6);
      expect(midX(t) - heroX(s.g), name).toBeLessThan(22);
      const shots = s.g.shots.length;
      s.step(80);
      expect([s.g.save.hp, s.g.shots.length], name).toEqual([6, shots]);
      s.g.hitActor(t, hit(null, 100));
      expect(t.state, name).toBe('roll');
      s.step(5);
      expect(s.g.save.hp, name).toBe(6);
    }
  });
  it('a kicked thing is a blow like any other: a coat turns it, but nobody is proof against his own', () => {
    const run = (kind: string, thing: string, by: boolean): number => {
      const { s, a } = face(kind, -60);
      const t = roll(s.g, thing, midX(a) - 26, midY(a), 0, 0, 1, by ? a : null);
      s.g.hitActor(t, hit(null, 100));
      s.step(30);
      return a.maxHp - a.hp;
    };
    expect(run('veil_husk', 'drum', false)).toBe(0);
    expect(run('d08_fracture_golem', 'drum', true)).toBe(8);
    expect(run('d08_veil_acolyte', 'sky_lamp', false)).toBe(5);
  });
  it('Torn Snag: he blinks out of its reach, and it does not follow him with its two halves', () => {
    const { s, a } = face('d08_hum_mite', -34);
    begin(a, s.g, 'meet');
    until(s, () => a.d.lock === true);
    const ox = Number(a.d.ox);
    s.g.p.y += 48;
    until(s, () => a.state === 'rest');
    expect(Number(a.d.ox)).toBe(ox);
    expect(s.g.save.hp).toBe(6);
    expect(things(s, 'snag_lower').length).toBe(0);
  });
});
