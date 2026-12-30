// The lure: a creature that can see his echo goes for the echo; one he has just
// hurt comes for him for four seconds. Guardians are drawn for a little while.

import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/game/data';
import { BOSSES } from '../src/game/bossapi';
import '../src/game/bosses/index';
import { ANGER, BOSS_LURE, mark } from '../src/game/echo';
import { SHIELD_TURN } from '../src/game/shield';
import type { Actor } from '../src/game/types';
import { act, cast, put, start, stop } from './echo_kit';
import { openMap, type Sim } from './helpers';

/** One of each way of going about it that has eyes for him. */
const KINDS: Record<string, string> = { chase: 'bog_slime', lunge: 'sand_skitter', charger: 'field_beetle', shoot: 'd03_drift_eye', turret: 'd02_spitter', burst: 'd01_sporeling', heavy: 'stone_golem', erratic: 'dusk_bat' };

/** The echo stands at (10, 4), he at (10, 16), the creature halfway between them. */
function between(kind: string): { s: Sim; a: Actor } {
  const m = openMap();
  const id = put(m, 'enemy', 10, 10, { kind });
  const s = start(m, 10, 8);
  s.g.save.hp = 6;
  cast(s);
  s.place(10, 12);
  const a = act(s, id);
  a.hp = 500;
  a.inv = 0;
  // (Awake, whatever it pretends to be before a fight.)
  Object.assign(a.d, { saw: true, met: true, mask: false, asleep: false, hid: false, under: false });
  return { s, a };
}
const at = (s: Sim, a: Actor): boolean => mark(a, s.g).echo;

describe('creatures', () => {
  it('there is a creature for each way of going about it', () => {
    for (const [ai, kind] of Object.entries(KINDS)) expect(ENEMIES[kind]!.ai, kind).toBe(ai);
    const all = new Set(Object.values(ENEMIES).map((e) => e.ai));
    for (const ai of all) expect([...Object.keys(KINDS), 'wander', 'ambush'], ai).toContain(ai);
  });
  it.each(Object.entries(KINDS))('%s: turns to the echo, comes for him for four seconds after a blow, and turns back', (_ai, kind) => {
    const { s, a } = between(kind);
    a.stun = 0;
    s.step(2);
    expect(at(s, a)).toBe(true);
    s.g.hitActor(a, { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'hero' });
    expect(at(s, a)).toBe(false);
    a.stun = 99;
    s.step(Math.round((ANGER - 0.1) * 60));
    expect(at(s, a)).toBe(false);
    s.step(12);
    expect(at(s, a)).toBe(true);
  });
  it.each(['chase', 'lunge', 'charger', 'burst', 'heavy'])('%s: really goes there', (ai) => {
    const { s, a } = between(KINDS[ai]!);
    // (He has got away to the side.)
    s.place(17, 17);
    let near = Infinity;
    // (Some stop short of it and do their worst from there. It is made to last: what they do to it is asked in echo_harm.)
    for (let i = 0; i < 420; i++) { s.g.save.hp = 6; s.g.echo!.hp = 9; s.step(1); near = Math.min(near, Math.hypot(a.x + a.w / 2 - s.g.echo!.x - 5, a.y + a.h / 2 - s.g.echo!.y - 4)); }
    expect(near).toBeLessThan(30);
  });
  it.each(['shoot', 'turret'])('%s: aims at the echo', (ai) => {
    const { s, a } = between(KINDS[ai]!);
    let shot = false;
    for (let i = 0; i < 400 && !shot; i++) {
      s.g.save.hp = 6;
      const n = s.g.shots.length;
      s.step(1);
      if (s.g.shots.length <= n) continue;
      // (The middle of them, when it looses several at once.)
      const b = s.g.shots.slice(n).reduce((sum, o) => ({ vx: sum.vx + o.vx, vy: sum.vy + o.vy }), { vx: 0, vy: 0 });
      const e = s.g.echo!;
      const want = Math.atan2(e.y + 4 - a.y - a.h / 2, e.x + 5 - a.x - a.w / 2);
      expect(Math.cos(Math.atan2(b.vy, b.vx) - want)).toBeGreaterThan(0.97);
      shot = true;
    }
    expect(shot).toBe(true);
  });
  it('blows of the echo anger nobody; bolts and spells of his do', () => {
    const { s, a } = between('stone_golem');
    s.g.hitActor(a, { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'echo' });
    expect(at(s, a)).toBe(true);
    a.inv = 0;
    s.g.hitActor(a, { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'ranged' });
    expect(at(s, a)).toBe(false);
    s.g.time += ANGER;
    a.inv = 0;
    s.g.hitActor(a, { dmg: 1, kx: 0, ky: 0, spell: 'frost', kind: 'spell' });
    expect(at(s, a)).toBe(false);
  });
  it('only as far as it can see, and only in its own room', () => {
    const { s, a } = between('stone_golem');
    s.g.echo!.y = a.y - (a.def!.sight ?? 80) - 20;
    expect(at(s, a)).toBe(false);
    s.g.echo!.y = a.y - 30;
    expect(at(s, a)).toBe(true);
    s.g.echo!.room = 'elsewhere';
    expect(at(s, a)).toBe(false);
  });
  it('what lies in wait wakes for him alone, then it can be led like any other', () => {
    const m = openMap();
    const id = put(m, 'enemy', 10, 8, { kind: 'sand_lurker' });
    const s = start(m, 10, 10);
    s.place(10, 9);
    s.g.p.inv = 9;
    const a = act(s, id);
    a.d.hid = true;
    s.g.echo = null;
    s.place(10, 10);
    cast(s);
    s.place(3, 3);
    a.d.hid = true;
    a.state = 'idle';
    s.step(200);
    expect(a.d.hid).toBe(true);
    s.place(10, 9);
    s.step(3);
    expect(a.d.hid).toBe(false);
    s.place(3, 3);
    expect(at(s, a)).toBe(true);
  });
  it('small animals keep running from him, not from it', () => {
    const m = openMap();
    const id = put(m, 'critter', 10, 8, { kind: 'crab' });
    const s = start(m, 10, 10);
    s.place(3, 3);
    const a = act(s, id);
    s.g.echo = { x: a.x + 14, y: a.y, facing: 'down', room: null, t: 0, raft: null, raftFrom: null, swing: 0, hp: 9, maxHp: 9, inv: 0, poison: 0, hitX: 0, hitY: 0 };
    const from = [a.x, a.y];
    s.step(20);
    expect(Math.hypot(a.x - from[0]!, a.y - from[1]!)).toBeLessThan(14);
  });
  it('a heavy slam on the echo does not reach him sixty pixels away, and does when he is in it', () => {
    for (const [away, hurt] of [[60, false], [12, true]] as const) {
      const { s, a } = between('stone_golem');
      s.g.echo!.y = a.y - 14;
      s.g.p.x = a.x + a.w / 2 + away - 5;
      s.g.p.y = a.y + 3;
      s.g.p.inv = 0;
      s.g.save.hp = 6;
      let slam = false;
      for (let i = 0; i < 200 && !slam; i++) {
        s.g.p.grace = s.g.p.inv = 0;
        // (Only the slam counts here, not its touch.)
        if (a.state !== 'windup' || a.t < 0.65) s.g.p.inv = 1;
        s.step(1);
        slam = a.state === 'rest';
      }
      expect(slam).toBe(true);
      expect(s.g.save.hp < 6, `${away} px`).toBe(hurt);
    }
  });
});

describe('the shield', () => {
  ENEMIES.test_shield = { ...ENEMIES.d08_shield_sentinel!, fallsIn: false, speed: 0, ai: 'chase', sight: 200 };
  const guarded = (): { s: Sim; a: Actor } => {
    const m = openMap();
    const id = put(m, 'enemy', 10, 10, { kind: 'test_shield' });
    const s = start(m, 10, 12);
    s.step(60);
    return { s, a: act(s, id) };
  };
  it('rings off from the front and the sides, and lets a blow from behind through', () => {
    const { s, a } = guarded();
    s.g.p.facing = 'up';
    expect(a.facing).toBe('down');
    const blow = (kx: number, ky: number, more = {}): number => { a.inv = 0; const hp = a.hp; s.g.hitActor(a, { dmg: 1, kx, ky, spell: null, kind: 'melee', by: 'echo', ...more }); return hp - a.hp; };
    expect(blow(0, -140)).toBe(0);
    expect(blow(140, 0)).toBe(0);
    expect(blow(-140, 0)).toBe(0);
    expect(blow(0, 140)).toBeGreaterThan(0);
    // Bolt and spells as well; only the stun of Lightning gets through.
    expect(blow(0, -140, { kind: 'ranged', by: undefined })).toBe(0);
    for (const spell of ['flame', 'frost', 'gale', 'telekinesis']) expect(blow(0, -140, { kind: 'spell', by: undefined, spell }), spell).toBe(0);
    a.stun = 0;
    expect(blow(0, -140, { kind: 'spell', by: undefined, spell: 'lightning' })).toBe(0);
    expect(a.stun).toBeGreaterThan(0.5);
  });
  it('turns slowly: not at once, but within its time', () => {
    const { s, a } = guarded();
    s.place(10, 8);
    s.step(Math.round(SHIELD_TURN * 60) - 6);
    expect(a.facing).toBe('down');
    s.step(12);
    expect(a.facing).toBe('up');
  });
  it('faces the echo, so he can walk round and strike; then it turns, and the echo stands behind it', () => {
    const { s, a } = guarded();
    a.hp = 50;
    s.place(10, 11);
    s.g.p.facing = 'up';
    cast(s);
    s.place(10, 9);
    s.g.p.facing = 'down';
    s.step(60);
    expect(a.facing).toBe('down');
    s.step(1, stop, ['melee']);
    const once = 50 - a.hp;
    expect(once).toBeGreaterThan(0);
    // Hurt, it comes for him: now his own blow rings off, and the one of the echo lands.
    // (A blow it has begun it ends first, the way it was turned.)
    for (let i = 0; i < 240 && a.facing !== 'up'; i++) { s.step(1); s.g.p.inv = 9; }
    expect(a.facing).toBe('up');
    a.inv = 0;
    s.step(1, stop, ['melee']);
    expect(50 - a.hp).toBe(2 * once);
  });
});

describe('guardians that were not made for it', () => {
  it('no guardian forgets to say when it is something else', () => {
    for (const [id, b] of Object.entries(BOSSES)) if (b.echo !== undefined && typeof b.echo !== 'function') expect(['lure', 'always', 'ignore'], id).toContain(b.echo);
  });
  it('one is drawn for three seconds and the rest of its move, then sees through every echo for ten', () => {
    const m = openMap(30, 30, 15, 24);
    const id = put(m, 'boss', 15, 12, { boss: 'd03_crystal_colossus', flag: 'x.b' });
    const s = start(m, 15, 22);
    s.g.cheats.invincible = true;
    const b = act(s, id);
    s.step(200);
    s.skipText();
    b.state = 'idle';
    b.t = 0;
    cast(s);
    s.place(20, 20);
    s.step(2);
    expect(at(s, b)).toBe(true);
    let t = 0;
    while (at(s, b) && t < 600) { s.step(1); t++; }
    expect(t / 60).toBeGreaterThanOrEqual(BOSS_LURE.time - 0.1);
    expect(t / 60).toBeLessThanOrEqual(BOSS_LURE.time + BOSS_LURE.finish + 0.1);
    // It knows this one now, for as long as it stands.
    let drawn = 0;
    for (let i = 0; i < (BOSS_LURE.wary + 5) * 60; i++) { s.step(1); if (at(s, b)) drawn++; }
    expect(drawn, 'the old one').toBe(0);
    cast(s);
    s.step(2);
    expect(at(s, b), 'a new one').toBe(true);
    while (at(s, b)) s.step(1);
    // And one that he leaves while it is wary does nothing for the rest of the ten seconds.
    cast(s);
    s.place(12, 22);
    for (let i = 0; i < (BOSS_LURE.wary - 0.5) * 60; i++) { s.step(1); if (at(s, b)) drawn++; }
    expect(drawn, 'too soon').toBe(0);
  });
});
