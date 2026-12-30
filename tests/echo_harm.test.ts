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
import { fresh, inBox, inCircle, type Struck } from '../src/game/harm';
import { spellWait } from '../src/game/spells';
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
  it('an attack that lasts strikes each of them once, whoever it meets first: a ring reaches him, then the echo behind him', () => {
    for (const first of ['him', 'echo']) {
      const s = lone(4);
      const c = mid(s.g.echo!);
      s.place(first === 'him' ? 8 : 12, 10);
      s.g.p.inv = s.g.p.grace = 0;
      s.g.save.hp = 6;
      // It grows from the left, slowly enough that the pause after a blow would be over before it is.
      const [x0, me] = [c.x - 60, {} as Struck];
      fresh(me);
      const met: string[] = [];
      for (let i = 0; i < 240; i++) {
        const r = i * 0.5;
        const hp = s.g.echo!.hp;
        if (s.g.harm(1, { x: x0, y: c.y }, (b) => Math.abs(Math.hypot(b.cx - x0, b.cy - c.y) - r) < 20, me)) met.push('him');
        if (s.g.echo!.hp < hp) met.push('echo');
        s.g.p.kx = s.g.p.ky = 0;
        s.step(1);
      }
      expect(met, first).toEqual(first === 'him' ? ['him', 'echo'] : ['echo', 'him']);
      expect([s.g.echo!.hp, s.g.save.hp], first).toEqual([3, 5]);
      // Begun anew it strikes again.
      fresh(me);
      s.g.p.inv = s.g.p.grace = 0;
      s.g.harm(1, c, () => true, me);
      expect([s.g.echo!.hp, s.g.save.hp], first).toEqual([2, 4]);
    }
  });
  it('one he rolls through has not struck him yet', () => {
    const s = lone(4);
    const me: Struck = {};
    s.g.p.dodgeT = 0.1;
    expect(s.g.harm(1, { x: 0, y: 0 }, (b) => !b.echo, me)).toBe(true);
    expect(me.got).not.toBe(true);
    s.g.p.dodgeT = s.g.p.inv = s.g.p.grace = 0;
    s.g.harm(1, { x: 0, y: 0 }, (b) => !b.echo, me);
    expect([me.got, s.g.save.hp]).toEqual([true, 5]);
  });
  it('a blow of 0 (a push, a hold) only says whom it met: no wound, no pause, no sound', () => {
    const s = lone(3);
    s.g.p.inv = s.g.p.grace = s.g.p.kx = s.g.p.ky = 0;
    s.g.sfx.length = 0;
    expect(s.g.harm(0, { x: 0, y: 0 }, () => true)).toBe(true);
    expect([s.g.save.hp, s.g.p.inv, s.g.p.kx, s.g.p.ky, s.g.echo!.hp, s.g.echo!.inv]).toEqual([6, 0, 0, 0, 3, 0]);
    expect([...s.g.sfx]).toEqual([]);
  });
  it('walls of Vaelkor that have bitten him are not spent for his echo', () => {
    const w = sim(shippedMaps(), 'd01_f1', 'entrance');
    const spot = bossSpots(w.g).find((b) => b.boss === 'vaelkor')!;
    expect(gotoBoss(w.g, spot)).toBe(true);
    w.g.save.progress = acquireSpell(w.g.save.progress, 'echo');
    w.step(5);
    w.skipText();
    w.g.setFlag('seen.veil_throne_2'); // (the words at the throne have been said: he stands up)
    w.g.p.cd = {};
    w.g.save.spell = 'echo';
    w.g.save.hp = 6;
    w.step(1, stop, ['spell']);
    const e = w.g.echo!;
    e.hp = e.maxHp = 9;
    const a = w.g.actor(spot.entity)!;
    const c = mid(e);
    // They rise round both: he stands at the edge and is bitten long before they reach the echo.
    Object.assign(a.d, { ph: 4, cgx: c.x, cgy: c.y, cgIn: 6, cgEcho: false, cgBlink: false });
    a.state = 'cage';
    a.t = 0;
    w.g.p.x = e.x + 34;
    w.g.p.y = e.y;
    w.g.p.inv = w.g.p.grace = 0;
    w.step(5);
    expect([w.g.save.hp, e.hp]).toEqual([4, 9]);
    for (let i = 0; i < 200 && a.state === 'cage'; i++) { w.g.p.x = e.x + 60; w.g.p.y = e.y; w.step(1); }
    expect([w.g.save.hp, e.hp]).toEqual([4, 7]);
  });
  it('nothing while people talk', () => {
    const s = lone(1);
    s.g.run([['wait', 1]]);
    once(s, 5);
    expect(s.g.echo!.hp).toBe(1);
  });
  /** What has struck the echo in the test below: the guardian's state at that moment, or `shot`. (The stare of the Veilkeeper, `light`, breaks it at once: tests/d08_fights.) */
  const WAYS: Record<string, string> = {
    d01_hollow_bloom: 'idle roots shot',
    d01_warden: 'charge chargeWind idle rest shot slamWind',
    d02_abyssal_maw: 'reach',
    d02_sentinel: 'lunge shot stalk',
    d03_burrower: 'rumble shot up',
    d03_crystal_colossus: 'rain rest shards shot slam walk',
    d04_storm_sentinel: 'charge guard rush',
    d04_tempest_wyrm: 'dive shot',
    d05_arc_sentinel: 'charge drift shot',
    d05_living_engine: 'idle ring shot surge',
    d06_faceless_keeper: 'aim dash drift shot tired',
    d06_the_unseen: 'cast shift shot veil',
    d07_rift_knight: 'shot slash stalk',
    d07_severed_titan: 'idle waving wind_bar wind_wave',
    d08_choirmaster: 'shot',
    d08_veilkeeper: 'close ring shot',
    opt_cinderlord: 'callWind eruptWind fanWind rest shot walk',
    opt_cragback: 'shot walk wind',
    opt_glass_scarab: 'pause scuttle shot wind wind2',
    opt_gloomwing: 'hover swoop tired wind',
    opt_rimefang: 'dash idle shot wind',
    opt_rootmaw: 'biteWind idle rootWind shot spitWind',
    vaelkor: 'beam cage idle shot tele volley',
  };
  it('every guardian, through all its stages: every kind of attack asks for it as it asks for him, wherever they stand', () => {
    const maps = shippedMaps();
    const seen: Record<string, string> = {};
    for (const id of Object.keys(BOSSES).filter((b) => !b.startsWith('test'))) {
      const w = sim(maps, 'd01_f1', 'entrance');
      const g = w.g;
      const spot = bossSpots(g).find((b) => b.boss === id)!;
      expect(gotoBoss(g, spot), id).toBe(true);
      g.save.progress = acquireSpell(g.save.progress, 'echo');
      w.step(5);
      w.skipText();
      if (id === 'vaelkor') g.setFlag('seen.veil_throne_2'); // (the words at the throne have been said: he stands up)
      g.save.spell = 'echo';
      const a = g.actor(spot.entity)!;
      const room = g.rooms.find((r) => r.id === a.room) ?? { x: a.x - 160, y: a.y - 144, w: 320, h: 288 };
      let lost = 0;
      const emit = g.emit.bind(g);
      let own = false;
      g.emit = (name, x, y, more) => { if (name === 'echo_hurt') { lost += more!.power!; if (!own) met.add('shot'); } emit(name, x, y, more); };
      // Attacks by the state they come from: did one meet the echo, did one ask while it did not meet him, and shots.
      const met = new Set<string>();
      const free = new Set<string>();
      const all = new Set<string>();
      const wrong = new Set<string>();
      const harm = g.harm.bind(g);
      let k = 0;
      g.harm = (dmg, from, meets, once) => {
        const body = (x: number, y: number, echo: boolean) => ({ x, y, w: PLAYER.hitboxW, h: PLAYER.hitboxH, cx: x + PLAYER.hitboxW / 2, cy: y + PLAYER.hitboxH / 2, echo });
        const e = g.echo;
        // (The walls of Vaelkor that are meant for the echo break it when they meet: another test.)
        const spared = a.state === 'cage' && a.d.cgEcho === true;
        if (!spared) {
          all.add(a.state);
          // The same answer for both of them, where the echo stands and at places all over the room.
          const at = [...(e ? [{ x: e.x, y: e.y }] : []), ...Array.from({ length: 6 }, () => { k++; return { x: room.x + ((k * 0.754877) % 1) * room.w, y: room.y + ((k * 0.56984) % 1) * room.h }; })];
          for (const p of at) if (meets(body(p.x, p.y, true)) !== meets(body(p.x, p.y, false))) wrong.add(a.state);
          if (!meets(body(g.p.x, g.p.y, false))) free.add(a.state);
        }
        // (Creatures it has called strike too, with a memory of their own: not twice in one attack.)
        const its = !spared && e !== null && once?.gotEcho !== true && meets(body(e.x, e.y, true));
        if (e) e.inv = 0;
        const hp = e?.hp ?? 0;
        own = true;
        const his = harm(dmg, from, meets, once);
        own = false;
        if (its && !g.script.active && g.mode === 'play' && !g.fade) {
          met.add(a.state);
          if (g.echo && g.echo.hp !== hp - dmg) wrong.add(a.state);
        }
        return his;
      };
      const time = 60 * 280;
      const floor = (x: number, y: number): boolean => g.terrainAtPx(x, y) === TERRAIN.floor && x > room.x + 16 && x < room.x + room.w - 16 && y > room.y + 16 && y < room.y + room.h - 16;
      for (let f = 0; f < time && !a.dead; f++) {
        g.p.inv = 30;
        g.save.hp = 6;
        // From stage to stage.
        const part = Math.floor((f / time) * 4);
        if (a.state !== 'sleep' && f % 60 === 0) {
          a.hp = Math.min(a.hp, Math.max(1, Math.ceil(a.maxHp * [1, 0.7, 0.4, 0.2][part]!)));
          if (id === 'vaelkor') a.d.ph = part + 1;
        }
        // He walks round it and leaves one now and then; it is made to last.
        const an = f / 90;
        w.step(1, { x: Math.cos(an), y: Math.sin(an) }, f % 200 === 100 ? ['spell'] : []);
        if (g.echo) g.echo.hp = g.echo.maxHp = 99;
        // So that every kind of attack has its turn: he keeps near for a while, then far; it stands at the guardian, then with him.
        if (f % 420 === 0) {
          for (let i = 0; i < 16; i++) {
            const [x, y] = [a.x + a.w / 2 + Math.cos(i * 2.4) * (f % 840 ? 34 : 80), a.y + a.h / 2 + Math.sin(i * 2.4) * (f % 840 ? 34 : 80)];
            if (floor(x, y)) { g.p.x = x - PLAYER.hitboxW / 2; g.p.y = y - PLAYER.hitboxH / 2; break; }
          }
        }
        // (His walls, when they are meant for the hero.)
        if (g.echo && a.state === 'cage' && a.d.cgEcho !== true && a.t < 0.05) { g.echo.x = Number(a.d.cgx) - PLAYER.hitboxW / 2; g.echo.y = Number(a.d.cgy) - PLAYER.hitboxH / 2; }
        // (His beams, along his own row and column.)
        else if (g.echo && a.state === 'beam' && a.t < 0.05) g.echo.y = a.y + a.h / 2 - PLAYER.hitboxH / 2;
        else if (g.echo && f % 47 === 0 && a.state !== 'cage') {
          const near = [[g.p.x + 5, g.p.y + 4], [a.x + a.w / 2, a.y + a.h + 4], [a.x - 5, a.y + a.h / 2], [a.x + a.w / 2, a.y + a.h / 2]][(f / 47) % 4]!;
          if (floor(near[0]!, near[1]!)) { g.echo.x = near[0]! - PLAYER.hitboxW / 2; g.echo.y = near[1]! - PLAYER.hitboxH / 2; }
        }
      }
      seen[id] = [...met].sort().join(' ');
      expect.soft([...wrong], id).toEqual([]);
      // None that asks for it only once it has met him.
      expect.soft([...all].filter((x) => !free.has(x)), id).toEqual([]);
      expect.soft(lost, id).toBeGreaterThan(0);
    }
    // (At least these. What is there by contact alone may differ with the way he walks.)
    const missing = Object.entries(WAYS).map(([id, w]) => [id, w.split(' ').filter((x) => !seen[id]?.split(' ').includes(x))]).filter(([, l]) => l!.length > 0);
    expect(missing).toEqual([]);
    expect(Object.keys(seen).sort()).toEqual(Object.keys(WAYS).sort());
  }, 120000);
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
  it('the shade on the spell button: each spell by its own measure, whatever was shown before', () => {
    const s = lone(1);
    once(s, 1);
    expect(spellWait(s.g, 'echo')).toBe(1);
    s.step(60);
    // One of the two seconds after it broke; Blink half over; one that waits for nothing.
    expect(spellWait(s.g, 'echo')).toBeCloseTo(0.5, 1);
    s.g.p.cd.revelation = SPELLS.revelation!.cooldown * 0.75;
    s.g.p.cd.blink = SPELLS.blink!.cooldown / 2;
    expect([spellWait(s.g, 'revelation'), spellWait(s.g, 'blink'), spellWait(s.g, 'flame')]).toEqual([0.75, 0.5, 0]);
    // The next cast has the common wait again.
    s.g.p.cd = {};
    cast(s);
    expect(s.g.p.cdFull.echo).toBe(SPELLS.echo!.cooldown);
    expect(spellWait(s.g, 'echo')).toBeGreaterThan(0.9);
    // With a ring that shortens the wait it is full at first all the same.
    s.g.ring = (id) => (id === 'focus' ? 0.4 : 0);
    cast(s, 'flame');
    expect(s.g.p.cdFull.flame).toBeCloseTo(SPELLS.flame!.cooldown * 0.6);
    expect(spellWait(s.g, 'flame')).toBeGreaterThan(0.8);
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
    // One mark for both of them (`if (a.d.got !== true && meetsHim) ...`) spares whoever comes second: an attack that lasts gives `harm` its memory (a.d) instead.
    const shared = all.flatMap((f) => readFileSync(f, 'utf8').split('\n').flatMap((l, i) => (/\.(got|done|spent) !== true\b.*\b(strikeIn|touching|heroIn|land|harm|touch|hurtHim)\(/.test(l) ? [`${f.slice(root.length + 1)}:${i + 1}`] : [])));
    expect(shared).toEqual([]);
    // (Those two do it as often as is written here.)
    expect(ALONE.map((f) => readFileSync(join(root, f), 'utf8').match(/^\s*(?!\/\/|\*).*\bg\.hurt\(/gm)?.length)).toEqual([2, 2]);
  });
});
