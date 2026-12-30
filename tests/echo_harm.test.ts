// The echo can be destroyed: how much it can take, what hurts it, how it
// breaks, and that nobody is left out who hurts the hero.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PLAYER } from '../src/core/config';
import { acquireSpell } from '../src/core/progression';
import { BOSSES } from '../src/game/bossapi';
import '../src/game/bosses';
import { ENEMIES, SPELLS } from '../src/game/data';
import { bossSpots, gotoBoss } from '../src/game/debug';
import { ECHO_HURT, echoHealth, echoWear } from '../src/game/echo';
import { inBox, inCircle } from '../src/game/harm';
import { act, cast, ground, heard, put, start, stop, TERRAIN } from './echo_kit';
import { openMap, shippedMaps, sim, type Sim } from './helpers';

const mid = (e: { x: number; y: number }): { x: number; y: number } => ({ x: e.x + PLAYER.hitboxW / 2, y: e.y + PLAYER.hitboxH / 2 });
/** An echo with so many half-hearts, and he far away. */
function lone(hp: number, m = openMap(), x = 10, y = 10): Sim {
  const s = start(m, x, y);
  cast(s);
  s.g.echo!.hp = s.g.echo!.maxHp = hp;
  s.place(2, 2);
  s.step(1);
  return s;
}
const orb = (s: Sim, dmg: number, from = 30): void => { const c = mid(s.g.echo!); s.g.shoot({ x: c.x, y: c.y - from, vx: 0, vy: 90, dmg, kind: 'orb', reflect: true, life: 3 }); };
const once = (s: Sim, dmg: number): void => { const c = mid(s.g.echo!); s.g.harm(dmg, { x: c.x - 5, y: c.y }, inCircle(c.x, c.y, 4)); };

describe('how much it can take', () => {
  it('half of his health at the cast, rounded up, in half-hearts; never nothing', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 20].map(echoHealth)).toEqual([1, 1, 2, 2, 3, 3, 4, 10]);
    for (const hp of [6, 5, 3, 1]) {
      const s = start();
      s.g.save.hp = hp;
      cast(s);
      expect([s.g.echo!.hp, s.g.echo!.maxHp], `${hp}`).toEqual([echoHealth(hp), echoHealth(hp)]);
      // From now on it has nothing to do with his.
      s.g.save.hp = 6;
      s.step(5);
      expect(s.g.echo!.hp).toBe(echoHealth(hp));
    }
  });
  it('his rings do nothing for it', () => {
    const s = lone(5);
    s.g.ring = () => 1;
    once(s, 2);
    expect(s.g.echo!.hp).toBe(3);
    expect(s.g.echo!.inv).toBe(ECHO_HURT.pause);
  });
  it('a new cast is a new one, as strong as he is then', () => {
    const s = lone(3);
    once(s, 2);
    expect(s.g.echo!.hp).toBe(1);
    s.g.save.hp = 6;
    cast(s);
    expect(s.g.echo!.hp).toBe(3);
  });
});

describe('what hurts it', () => {
  it('a shot: the same half-hearts, it stops there, and he is not touched; then a second in which nothing hurts it', () => {
    const s = lone(6);
    const ev = heard(s);
    const at = [s.g.echo!.x, s.g.echo!.y];
    orb(s, 2);
    s.step(40);
    expect(s.g.echo!.hp).toBe(4);
    expect(s.g.shots.length).toBe(0);
    expect(s.g.save.hp).toBe(6);
    expect(ev.filter((e) => e.name === 'echo_hurt').map((e) => [e.power, Math.round(e.dy)])).toEqual([[2, 1]]);
    // (It stands where it stood: nothing throws it.)
    expect([s.g.echo!.x, s.g.echo!.y]).toEqual(at);
    orb(s, 2, 12);
    s.step(12);
    expect(s.g.echo!.hp).toBe(4);
    s.step(70);
    orb(s, 1);
    s.step(40);
    expect(s.g.echo!.hp).toBe(3);
  });
  it('in front of him it takes the shot that was meant for him; where they stand in each other the shot takes one of them', () => {
    const s = lone(3);
    s.place(10, 12);
    s.g.p.inv = s.g.p.grace = 0;
    orb(s, 1);
    s.step(80);
    expect([s.g.echo!.hp, s.g.save.hp]).toEqual([2, 6]);
    s.g.p.x = s.g.echo!.x;
    s.g.p.y = s.g.echo!.y;
    s.g.p.inv = s.g.p.grace = 0;
    orb(s, 1);
    s.step(40);
    expect(s.g.echo!.hp + s.g.save.hp).toBe(7);
  });
  it('a blow that takes in both of them hurts both', () => {
    const s = lone(3);
    s.place(11, 10);
    s.g.p.inv = s.g.p.grace = 0;
    const c = mid(s.g.echo!);
    expect(s.g.harm(1, c, inBox(c.x - 20, c.y - 20, 60, 40))).toBe(true);
    expect([s.g.echo!.hp, s.g.save.hp]).toEqual([2, 5]);
  });
  it('a shape of any kind asks for each of them by itself, and is told where each blow comes from (what a creature engine needs)', () => {
    const s = lone(3);
    s.place(14, 10);
    s.g.p.inv = s.g.p.grace = 0;
    const c = mid(s.g.echo!);
    const asked: boolean[] = [];
    // A lane to the right, with a wall behind the echo: he is out of it, the echo is not.
    const lane = (far: number) => (b: { cx: number; cy: number; echo: boolean }): boolean => { asked.push(b.echo); return Math.abs(b.cy - c.y) < 6 && b.cx > c.x - 20 && b.cx < c.x + far; };
    expect(s.g.harm(1, (b) => ({ x: b.cx - 8, y: b.cy }), lane(20))).toBe(false);
    expect(asked).toEqual([false, true]);
    expect([s.g.echo!.hp, s.g.save.hp, s.g.echo!.hitX]).toEqual([2, 6, 1]);
    s.step(61);
    s.g.p.inv = s.g.p.grace = 0;
    expect(s.g.harm(1, (b) => ({ x: b.cx, y: b.cy - 8 }), lane(200))).toBe(true);
    expect([s.g.echo!.hp, s.g.save.hp, s.g.echo!.hitY]).toEqual([1, 5, 1]);
  });
  it.each(['bog_slime', 'sand_skitter', 'field_beetle', 'frost_wisp', 'd02_spitter', 'd01_sporeling', 'stone_golem', 'dusk_bat', 'd08_shield_sentinel', 'd08_wisp', 'veil_shade'])('%s breaks one that is left alone with it', (kind) => {
    const m = openMap();
    const id = put(m, 'enemy', 10, 8, { kind });
    const s = lone(4, m);
    const ev = heard(s);
    act(s, id).hp = 999;
    // (Near enough that it is in the picture, or it would hold still.)
    s.place(13, 8);
    for (let i = 0; i < 60 * 60 && s.g.echo; i++) { s.g.p.inv = 9; s.step(1); }
    expect(s.g.echo, `${kind} (${ENEMIES[kind]!.ai})`).toBeNull();
    expect(ev.filter((e) => e.name === 'echo_gone').map((e) => e.kind)).toEqual(['broken']);
    expect(ev.filter((e) => e.name === 'echo_hurt').length).toBeGreaterThan(0);
    // No faster than he would have died there: a second between two blows.
    const at = [...ev.filter((e) => e.name === 'echo_hurt'), ev.find((e) => e.name === 'echo_gone')!].map((e) => e.tick);
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBeGreaterThanOrEqual(59);
  });
  it.each(['jet', 'blade', 'crusher', 'saw'])('a machine (%s), as long as it runs; stopped by Frost it does nothing', (kind) => {
    const m = openMap();
    const id = put(m, 'mechanism', 9, 10, { kind, damage: 2 }, 3, 1);
    const s = lone(9, m);
    act(s, id).frozen = 3;
    s.step(170);
    expect(s.g.echo!.hp).toBe(9);
    s.step(300);
    expect(s.g.echo?.hp ?? 0).toBeLessThan(9);
    s.step(60 * 20);
    expect(s.g.echo).toBeNull();
  });
  it('poison: a half heart for every second it stands there, and none before the first is over', () => {
    const m = openMap();
    ground(m, TERRAIN.poison, 10, 10);
    const s = lone(3, m);
    s.step(50);
    expect(s.g.echo!.hp).toBe(3);
    s.step(15);
    expect(s.g.echo!.hp).toBe(2);
    s.step(120);
    expect(s.g.echo).toBeNull();
  });
  it('nothing of his own: no strike, no bolt, no spell, no spin', () => {
    const s = lone(1);
    s.place(10, 11);
    s.g.p.facing = 'up';
    s.step(20);
    for (const id of ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation']) { cast(s, id); s.step(20); s.place(10, 11); s.g.p.facing = 'up'; }
    s.step(1, stop, ['ranged']);
    s.step(40);
    s.step(120, stop, ['melee']);
    s.step(60);
    expect(s.g.echo!.hp).toBe(1);
  });
  it('nothing while people talk', () => {
    const s = lone(1);
    s.g.run([['wait', 1]]);
    once(s, 5);
    expect(s.g.echo!.hp).toBe(1);
  });
  it('every guardian: whoever hurts him hurts it', () => {
    const maps = shippedMaps();
    const lines: string[] = [];
    for (const id of Object.keys(BOSSES).filter((b) => !b.startsWith('test'))) {
      const w = sim(maps, 'd01_f1', 'entrance');
      const g = w.g;
      const spot = bossSpots(g).find((b) => b.boss === id)!;
      expect(gotoBoss(g, spot), id).toBe(true);
      g.save.progress = acquireSpell(g.save.progress, 'echo');
      w.step(5);
      w.skipText();
      g.save.spell = 'echo';
      const a = g.actor(spot.entity)!;
      let lost = 0;
      const emit = g.emit.bind(g);
      g.emit = (name, x, y, more) => { if (name === 'echo_hurt') lost += more!.power!; emit(name, x, y, more); };
      const room = g.rooms.find((r) => r.id === a.room);
      for (let f = 0; f < 60 * 90 && lost === 0; f++) {
        g.p.inv = 30;
        g.save.hp = 6;
        // He walks round it and leaves one now and then; it is made to last.
        const an = f / 90;
        w.step(1, { x: Math.cos(an), y: Math.sin(an) }, f % 300 === 100 ? ['spell'] : []);
        if (g.echo) g.echo.hp = g.echo.maxHp = 99;
        void room;
      }
      lines.push(`${id} ${lost}`);
      expect.soft(lost, id).toBeGreaterThan(0);
    }
    console.log(`[echo] guardians: ${lines.join(', ')}`);
  });
});

describe('it breaks', () => {
  it('with its last half heart, in a way of its own, and he waits two seconds for the next', () => {
    const s = lone(3);
    const ev = heard(s);
    const c = mid(s.g.echo!);
    s.g.p.cd = {};
    once(s, 2);
    s.step(61);
    once(s, 2);
    expect(s.g.echo).toBeNull();
    expect(ev.filter((e) => e.name === 'echo_gone').map((e) => e.kind)).toEqual(['broken']);
    // He knows where and when.
    expect(s.g.echoBroke).toMatchObject(c);
    expect(s.g.p.cd.echo).toBe(ECHO_HURT.wait);
    expect(ECHO_HURT.wait).toBeGreaterThan(SPELLS.echo!.cooldown);
    s.g.save.spell = 'echo';
    s.step(60);
    s.press('spell');
    expect(s.g.echo).toBeNull();
    s.step(80);
    s.press('spell');
    expect(s.g.echo).not.toBeNull();
  });
  it('looks more worn from step to step: whole, hurt, half gone, one blow left', () => {
    const at = (hp: number, maxHp: number): number => echoWear({ hp, maxHp });
    expect([10, 9, 6, 5, 2, 1].map((h) => at(h, 10))).toEqual([0, 1, 1, 2, 2, 3]);
    expect([3, 2, 1].map((h) => at(h, 3))).toEqual([0, 1, 3]);
    // The echo of a hero on his last heart looks like what it is.
    expect(at(1, 1)).toBe(3);
  });
  it('whatever it held lets go, and whoever went for it goes for him', () => {
    const m = openMap();
    put(m, 'plate', 10, 10, { flag: 't.a' });
    const s = lone(1, m);
    s.step(2);
    expect(s.g.flag('t.a')).toBe(true);
    once(s, 1);
    s.step(2);
    expect(s.g.flag('t.a')).toBe(false);
  });
});

describe('nobody is forgotten', () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : f.name.endsWith('.ts') ? [join(dir, f.name)] : []));
  const root = join(import.meta.dirname, '..', 'src', 'game');
  // Who may hurt the hero alone: the one place that asks for both, and what his own feet do (falls, poison).
  const ALONE = ['harm.ts', 'player.ts'];
  it('whatever hurts by where one stands calls `harm` or `touch`: no source but two calls `hurt` itself', () => {
    const all = files(root);
    expect(all.length).toBeGreaterThan(50);
    const wrong = all.filter((f) => !ALONE.some((a) => f === join(root, a))).flatMap((f) => readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (/\.hurt\(/.test(l.replace(/\/\/.*|^\s*\*.*/, '')) ? [`${f.slice(root.length + 1)}:${i + 1}`] : [])));
    expect(wrong).toEqual([]);
    // (Those two do it as often as is written here.)
    expect(ALONE.map((f) => readFileSync(join(root, f), 'utf8').match(/^\s*(?!\/\/|\*).*\bg\.hurt\(/gm)?.length)).toEqual([2, 2]);
  });
});
