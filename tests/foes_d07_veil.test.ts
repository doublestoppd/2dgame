// What is special to the creatures of the Shattered Fortress, the Fractured Temple and the Shattered Veil.
// (What holds for every creature is in foes_base.test.ts.)
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../src/game/data';
import { shieldDown } from '../src/game/foes/answers';
import { begin, deedsOf, marksOf } from '../src/game/foes/table';
import { within } from '../src/game/foes/shapes';
import { lob, roll } from '../src/game/foes/things';
import { heroX, heroY, midX, midY } from '../src/game/foes/turns';
import type { Actor, Hit } from '../src/game/types';
import type { GameMap } from '../src/core/mapFormat';
import { readFileSync } from 'node:fs';
import { arena, enter, foesOf } from './foes_lab';
import type { Sim } from './helpers';

const hit = (spell: string | null, kx = 0, ky = 0, dmg = 1): Hit => ({ dmg, kx, ky, spell, kind: spell ? 'spell' : 'melee' });
/** One creature awake at (160, 80), the hero `dx`, `dy` from it. */
function face(kind: string, dx = -40, dy = 0, more: string[] = []): { s: Sim; a: Actor; others: Actor[] } {
  const s = enter(arena([kind, ...more]));
  const [a, ...others] = foesOf(s) as [Actor, ...Actor[]];
  for (const o of [a, ...others]) Object.assign(o.d, { saw: true, met: true, mask: false, asleep: false, cool: 99 });
  a.x = 160;
  a.y = 80;
  s.step(1);
  put(s, a, dx, dy);
  return { s, a, others };
}
function put(s: Sim, a: Actor, dx: number, dy: number): void {
  s.g.p.x = midX(a) + dx - 5;
  s.g.p.y = midY(a) + dy - 4;
  s.g.p.inv = s.g.p.grace = 0;
  s.g.save.hp = 6;
}
function until(s: Sim, ok: () => boolean, n = 400): void {
  for (let i = 0; i < n && !ok(); i++) s.step(1);
  expect(ok()).toBe(true);
}
const things = (s: Sim, name: string): Actor[] => s.g.actors.filter((t) => t.type === 'foething' && t.props.thing === name && !t.remove);
/** Does what it does now, or marks now, reach a point at (dx, dy) from its middle? */
const marked = (a: Actor, s: Sim, x: number, y: number): boolean => marksOf(a, s.g).some((m) => within(m.shape, x - m.shape.x, y - m.shape.y));

describe('Shattered Fortress', () => {
  it('Slag Pike: right in front of the iron and beside it he is safe', () => {
    const { s, a } = face('d07_slag_crawler');
    begin(a, s.g, 'thrust');
    s.step(2);
    expect(marked(a, s, midX(a) - 30, midY(a))).toBe(true);
    expect(marked(a, s, midX(a) - 9, midY(a))).toBe(false);
    expect(marked(a, s, midX(a) - 30, midY(a) + 12)).toBe(false);
  });
  it('Slag Pike: struck from the side while it aims it swings round and stands open', () => {
    const { s, a } = face('d07_slag_crawler');
    begin(a, s.g, 'thrust');
    s.step(25);
    a.d.lock = true;
    put(s, a, 0, 18);
    s.g.hitActor(a, hit(null, 0, -100));
    expect(a.d.sp).toBe('aside');
    expect(a.hp).toBe(a.maxHp - 1);
    s.step(60);
    expect(a.state).toBe('special');
  });
  it('Slag Pike: two of them step into one row and march together', () => {
    const { s, a, others } = face('d07_slag_crawler', -50, 0, ['d07_slag_crawler']);
    const b = others[0]!;
    b.x = 178;
    b.y = 104;
    s.step(20);
    begin(a, s.g, 'row');
    s.step(2);
    expect([b.state, b.d.mv]).toEqual(['windup', 'row']);
    until(s, () => a.state === 'strike');
    s.step(3);
    expect(b.state).toBe('strike');
    expect(Math.abs(Math.abs(midY(a) - midY(b)) - 16)).toBeLessThan(3);
    expect(Math.abs(midX(a) - midX(b))).toBeLessThan(4);
    expect([b.d.ax, b.d.ay]).toEqual([a.d.ax, a.d.ay]);
  });
  it('Slag Pike: Frost breaks the pike, Telekinesis takes it away and it runs after it', () => {
    const one = face('d07_slag_crawler');
    one.s.g.hitActor(one.a, hit('frost'));
    expect([one.a.d.naked, one.a.d.form]).toEqual([true, 'bare']);
    const { s, a } = face('d07_slag_crawler', -60);
    s.g.hitActor(a, hit('telekinesis', -180));
    expect(a.d.naked).toBe(true);
    expect(things(s, 'pike').length).toBe(1);
    s.g.p.y -= 40;
    until(s, () => a.d.naked === false, 600);
    expect(things(s, 'pike').length).toBe(0);
  });
  it('Flying Tongs: after the coal it can only snap, and has to fetch a new one', () => {
    const { s, a } = face('d07_cinder_bat', -60);
    begin(a, s.g, 'coal');
    until(s, () => things(s, 'coal').length === 1);
    s.step(1);
    s.g.p.y += 40;
    expect(a.d.empty).toBe(true);
    until(s, () => a.d.sp === 'fetch' && a.state === 'special', 900);
    until(s, () => a.d.empty === false);
  });
  it('Marching Banner: hurries its people, and burnt it cannot any more', () => {
    const { s, a, others } = face('d07_rift_turret', -60, 0, ['d07_slag_crawler']);
    begin(a, s.g, 'forward');
    until(s, () => a.state === 'strike');
    s.step(2);
    expect(others[0]!.d.haste).toBe(1.35);
    a.state = 'idle';
    s.g.hitActor(a, hit('flame'));
    expect(a.d.burnt).toBe(true);
    for (const id of ['forward', 'cloth']) expect(a.def!.moves!.find((m) => m.id === id)!.when!.not).toBe('burnt');
    s.step(40);
    expect(String(a.d.pose)).toMatch(/burnt/);
  });
  it('Marching Banner: the last one left gives itself up, once', () => {
    const { s, a } = face('d07_rift_turret', -60);
    until(s, () => a.state === 'special' && a.d.sp === 'sulk');
    until(s, () => a.state !== 'special');
    s.step(60);
    expect(a.d.sp === 'sulk' && a.state === 'special').toBe(false);
  });
  it('Wall Guard: nothing gets through the wall but Blink; once he has dropped it he stands there in his shirt', () => {
    const { s, a } = face('d07_bastion_guard', -24);
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(a.maxHp);
    begin(a, s.g, 'drop');
    until(s, () => a.state === 'strike');
    expect(s.g.save.hp).toBe(4);
    s.step(10);
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(a.maxHp - 1);
    s.step(110);
    a.inv = 0;
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(a.maxHp - 1);
    s.g.hitActor(a, hit('blink'));
    expect(a.hp).toBeLessThan(a.maxHp - 1);
  });
  it('Mortar Toad: two shots, then it loads with its mouth open: a wand shot goes down there', () => {
    const { s, a } = face('d07_magma_golem', -60);
    for (let i = 0; i < 2; i++) {
      begin(a, s.g, 'lob');
      until(s, () => a.state === 'rest');
    }
    expect(a.d.dry).toBe(true);
    begin(a, s.g, 'load');
    until(s, () => a.state === 'strike');
    s.step(5);
    s.g.hitActor(a, { ...hit(null), kind: 'ranged' });
    expect([a.d.sp, a.d.dry]).toEqual(['burst', false]);
    expect(a.hp).toBeLessThanOrEqual(a.maxHp - 4);
  });
  it('Mortar Toad: Gale sends the ball home, after Frost the next two are duds', () => {
    const { s, a } = face('d07_magma_golem', -60);
    const t = lob(s.g, 'ball', midX(a), midY(a), heroX(s.g), heroY(s.g), 0.9, 70);
    Object.assign(t.d, { dmg: 1, r: 20 });
    s.step(20);
    expect(s.g.hitActor(t, hit(null))).toBe(false);
    s.g.hitActor(t, hit('gale', 200));
    s.step(40);
    expect(a.hp).toBe(a.maxHp - 4);
    expect(s.g.save.hp).toBe(6);
    s.g.hitActor(a, hit('frost'));
    expect(a.d.duds).toBe(2);
  });
  it('Drain Gargoyle: keeps to a wall and gets stuck in the other one', () => {
    const { s, a } = face('d07_seam_mite', -60, 30);
    s.step(170);
    expect(a.x).toBeGreaterThan(200);
    expect(Math.abs(midY(a) - heroY(s.g))).toBeLessThan(6);
    begin(a, s.g, 'leap');
    until(s, () => a.state === 'rest');
    expect(a.d.after).toBe('stunned');
    expect(a.x).toBeLessThan(24);
  });
  it('stands in its rooms as planned', () => {
    const at = (map: string, x: number, y: number): string[] => (JSON.parse(readFileSync(new URL(`../public/maps/${map}.json`, import.meta.url), 'utf8')) as GameMap).entities.filter((e) => e.type === 'enemy' && Math.floor(e.x / 10) === x && Math.floor(e.y / 9) === y).map((e) => String(e.props.kind).slice(4)).sort();
    expect(at('d07_f1', 1, 1)).toEqual(['slag_crawler', 'slag_crawler']);
    expect(at('d07_f1', 0, 1)).toEqual(['rift_turret', 'slag_crawler', 'slag_crawler']);
    expect(at('d07_f1', 0, 2)).toEqual(['seam_mite']);
    expect(at('d07_f2', 2, 2)).toEqual(['magma_golem', 'rift_turret', 'slag_crawler']);
    expect(at('d07_f2', 2, 1)).toEqual(['bastion_guard', 'bastion_guard', 'cinder_bat']);
    expect(at('d07_f2', 3, 0)).toEqual(['seam_mite', 'seam_mite']);
    expect(at('d07_f3', 2, 2)).toEqual(['cinder_bat', 'slag_crawler']);
    expect(at('d07_f3', 0, 1)).toEqual(['bastion_guard', 'bastion_guard', 'rift_turret']);
  });
});

describe('Fractured Temple', () => {
  it('Torn Snag: the halves meet in him, and whole it takes double', () => {
    const { s, a } = face('d08_phase_mite', -34);
    begin(a, s.g, 'meet');
    s.step(30);
    expect(things(s, 'snag_lower').length).toBe(1);
    expect(midX(things(s, 'snag_lower')[0]!)).toBeLessThan(heroX(s.g));
    until(s, () => a.state === 'rest');
    expect(s.g.save.hp).toBe(5);
    expect(things(s, 'snag_lower').length).toBe(0);
    a.inv = 0;
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(a.maxHp - 2);
  });
  it('Torn Snag: "through" comes first, for the guardian calls it', () => expect(ENEMIES.d08_phase_mite!.moves![0]!.id).toBe('through'));
  it('Lamplighter: a lamp shoots once, two at most, and a struck one flies at him', () => {
    const { s, a } = face('d08_veil_acolyte', -60);
    begin(a, s.g, 'hang');
    until(s, () => things(s, 'sky_lamp').length === 1);
    let shots = 0;
    const seen = new Set<unknown>();
    for (let i = 0; i < 150; i++) {
      s.step(1);
      for (const o of s.g.shots) if (o.team === 'enemy' && !seen.has(o)) { seen.add(o); shots++; }
    }
    expect(shots).toBe(1);
    const t = roll(s.g, 'sky_lamp', midX(a) - 30, midY(a), 0, 0, 1);
    s.g.hitActor(t, hit(null, 100));
    until(s, () => a.hp < a.maxHp, 60);
  });
  it('Riftbound Sentinel: the first swing is nothing; the man behind has no armor', () => {
    const { s, a } = face('d08_riftbound_sentinel', -30);
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(a.maxHp);
    begin(a, s.g, 'cut');
    until(s, () => a.d.pose === 'pale');
    expect(s.g.save.hp).toBe(6);
    until(s, () => a.state === 'strike');
    expect(s.g.save.hp).toBe(5);
    s.step(3);
    put(s, a, 24, 0);
    s.step(1);
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(a.maxHp - 1);
  });
  it('Bell Child: safe close by and between the rings; a hand on it, and it is silent', () => {
    const { s, a } = face('d08_echo_wisp', -34);
    begin(a, s.g, 'rings');
    s.step(3);
    expect([8, 21, 34, 47, 60].map((n) => marked(a, s, midX(a) - n, midY(a)))).toEqual([false, true, false, true, false]);
    until(s, () => a.state === 'strike');
    until(s, () => a.state === 'rest');
    expect(s.g.save.hp).toBe(6);
    until(s, () => a.state === 'idle');
    expect(shieldDown(a, s.g)).toBe(false);
    begin(a, s.g, 'rings');
    s.step(4);
    s.g.hitActor(a, hit(null));
    expect([a.d.sp, a.hp]).toEqual(['held', a.maxHp - 1]);
  });
  it('Column Snake: throws its own drums, without them it is bare and goes to fetch them', () => {
    const { s, a } = face('d08_fracture_golem', -60);
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(a.maxHp);
    for (let i = 0; i < 2; i++) {
      s.g.p.y = midY(a) + 40;
      s.g.p.x = midX(a) - 60;
      begin(a, s.g, 'bowl');
      until(s, () => a.state === 'rest');
    }
    expect(a.d.drums).toBe(0);
    s.step(2);
    a.inv = 0;
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(a.maxHp - 1);
    until(s, () => a.d.drums === 1, 900);
  });
  it('Lost Doorway: draws him in, and only on the sill the door hurts; Gale opens it wide', () => {
    const { s, a } = face('d08_gloom_eye', -40);
    begin(a, s.g, 'draught');
    until(s, () => a.state === 'rest');
    expect(s.g.save.hp).toBe(5);
    s.g.hitActor(a, hit('gale', 200, 0, 0));
    expect(a.d.sp).toBe('open');
    a.inv = 0;
    const hp = a.hp;
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(hp - 2);
  });
});

describe('Shattered Veil', () => {
  it('Fold Cranes: three of them close a ring round him that has a gap', () => {
    const { s, a, others } = face('veil_mote', -20, 0, ['veil_mote', 'veil_mote']);
    others.forEach((o, i) => { o.x = 170; o.y = 60 + i * 40; });
    begin(a, s.g, 'round');
    s.step(4);
    expect(others.map((o) => o.d.sp)).toEqual(['round', 'round']);
    until(s, () => a.state === 'strike');
    const wide = deedsOf(a, s.g)[0]!;
    const [gx, gy] = [wide.ax, wide.ay];
    s.step(20);
    expect(deedsOf(a, s.g)[0]!.r).toBeLessThan(wide.r - 8);
    // Out through the gap.
    for (let i = 0; i < 70 && a.state === 'strike'; i++) s.step(1, { x: gx, y: gy });
    expect(s.g.save.hp).toBe(6);
    until(s, () => a.state !== 'strike');
    s.step(2);
    expect(others.every((o) => o.d.sp !== 'round' || o.state !== 'special')).toBe(true);
  });
  it('Fold Crane: struck it is only a sheet for two seconds, and Flame ends it', () => {
    const { s, a } = face('veil_mote');
    s.g.hitActor(a, hit(null, 50));
    expect(a.d.sp).toBe('dead');
    s.step(10);
    expect(String(a.d.pose)).toMatch(/sheet/);
    s.g.hitActor(a, hit('flame'));
    expect(a.dead).toBe(true);
  });
  it('Compass Walker: inside its circle he is safe; on one leg it falls over', () => {
    const { s, a } = face('veil_stalker', -22);
    begin(a, s.g, 'draw');
    s.step(3);
    expect(marked(a, s, midX(a) - 42, midY(a))).toBe(true);
    expect(marked(a, s, midX(a) - 22, midY(a))).toBe(false);
    s.g.hitActor(a, hit(null));
    expect(a.d.sp).toBe('spread');
    a.inv = 0;
    const hp = a.hp;
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(hp - 2);
  });
  it('Loose Hymnal: shuts before the blow, and not again at once', () => {
    const { s, a } = face('veil_wisp', -20);
    s.g.hitActor(a, hit(null));
    expect([a.d.sp, a.hp]).toEqual(['shut', a.maxHp]);
    until(s, () => a.state === 'idle');
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(a.maxHp - 1);
  });
  it('Drifting Garden: burnt it has no seeds, blown about it looks the other way', () => {
    const { s, a } = face('veil_shardling', -60);
    s.g.hitActor(a, hit('flame'));
    s.step(1);
    expect(a.d.burnt).toBe(true);
    s.step(120);
    s.g.hitActor(a, hit('gale', 200));
    expect(a.d.sp).toBe('turned');
  });
  it('Unmoored One: its rope takes it to him, and in its hands he is held', () => {
    const { s, a } = face('veil_lurker', -50);
    begin(a, s.g, 'rope');
    until(s, () => a.state === 'strike');
    until(s, () => a.state === 'rest');
    expect(s.g.save.hp).toBe(5);
    expect(midX(a) - heroX(s.g)).toBeLessThan(24);
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(a.maxHp);
    s.g.revealT = 5;
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(a.maxHp - 1);
  });
  it('Hourglass Walker: when the sand has run out it has to turn, and that is the moment', () => {
    const { s, a } = face('veil_warden', -60);
    s.step(5);
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(a.maxHp);
    until(s, () => a.d.dry === true, 600);
    a.d.cool = 0;
    put(s, a, -60, 0);
    until(s, () => a.d.mv === 'turn' && a.state === 'strike', 600);
    s.step(5);
    s.g.hitActor(a, hit(null));
    expect(a.hp).toBe(a.maxHp - 1);
    expect(a.d.dry).toBe(false);
    s.step(200);
    expect(shieldDown(a, s.g)).toBe(false);
  });
  it('Ruin Tortoise: the light stays where he was half a second before', () => {
    const { s, a } = face('veil_husk', -60);
    begin(a, s.g, 'light');
    s.step(30);
    const x = Number(a.d.tx);
    for (let i = 0; i < 20; i++) s.step(1, { x: 0, y: 1 });
    expect(Number(a.d.tx)).toBe(x);
    until(s, () => a.state === 'strike');
    s.step(10);
    expect(s.g.save.hp).toBe(6);
  });
});
