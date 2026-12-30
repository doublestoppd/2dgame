// Regression tests for the last boss play tests: how often Vaelkor attacks
// between openings, the staging of the finale, the choice after a reload, and
// warnings that could not be seen (Veilkeeper, Abyssal Maw, The Unseen ...).

import { describe, expect, it } from 'vitest';
import { TILE } from '../src/core/config';
import { acquireSpell } from '../src/core/progression';
import { inView } from '../src/game/bossapi';
import '../src/game/bosses';
import { tentacles } from '../src/game/bosses/d02_abyssal_maw';
import { VAELKOR, vaelkorOpen, vaelkorPhase } from '../src/game/bosses/vaelkor';
import { SPELL_ORDER } from '../src/game/data';
import { bossSpots, gotoBoss } from '../src/game/debug';
import { Game } from '../src/game/game';
import type { Actor, Draw } from '../src/game/types';
import { BOSSES } from '../src/game/bossapi';
import { sceneOrder } from '../src/platform/order';
import { drive, shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
const bossRoom = (boss: string): { w: Sim; a: Actor } => {
  const w = sim(maps, 'd01_f1', 'entrance');
  const spot = bossSpots(w.g).find((s) => s.boss === boss)!;
  expect(gotoBoss(w.g, spot)).toBe(true);
  for (const id of SPELL_ORDER) w.g.save.progress = acquireSpell(w.g.save.progress, id);
  w.step(5); // the words before the last fight begin
  w.skipText();
  if (boss === 'vaelkor') {
    // He waits until the hero has come up to him, and there are words once more.
    for (let i = 0; i < 200 && !w.g.script.active; i++) w.step(1, { x: 0, y: -1 });
    expect(w.g.flag('seen.veil_throne_2')).toBe(true);
    w.skipText();
    // (The fight begins with the hero on the open floor before the throne, where he can see him wherever he warps.)
    w.g.p.y = 7.5 * TILE;
  }
  return { w, a: w.g.actor(spot.entity)! };
};
const untouchable = (w: Sim, n = 1): void => {
  for (let i = 0; i < n; i++) {
    w.g.p.inv = 30;
    w.step(1);
  }
};

describe('Vaelkor makes his attacks between openings', () => {
  const FIRST = ['flame', 'telekinesis', 'revelation'];
  /** Both hands of light in one strike, whenever they hang there. */
  const strikeHands = (g: Game): void => {
    for (const [id, by] of [['vk_hand_a', 'echo'], ['vk_hand_b', 'hero']] as const) {
      const h = g.actor(id);
      if (h) g.hitActor(h, { dmg: 2, kx: 0, ky: 0, spell: null, kind: 'melee', by });
    }
  };

  it('a player who casts the right spell every frame still meets two attacks before each new opening', () => {
    const { w, a } = bossRoom('vaelkor');
    const g = w.g;
    let attacks = 0;
    let opened = 0;
    let drops = 0;
    let prev = '';
    let wasOpen = false;
    const between: number[] = [];
    const last = g.time;
    for (let f = 0; f < 60 * 240 && !a.dead; f++) {
      const ph = vaelkorPhase(a);
      if (a.state !== 'sleep' && !vaelkorOpen(a, g)) {
        if (ph === 4) strikeHands(g);
        else BOSSES.vaelkor!.spell!(a, g, FIRST[ph - 1]!);
      }
      const open = vaelkorOpen(a, g);
      if (open && !wasOpen) {
        opened++;
        between.push(attacks);
        attacks = 0;
      }
      wasOpen = open;
      if (open) {
        a.inv = 0;
        g.hitActor(a, { dmg: 5, kx: 0, ky: 0, spell: null, kind: 'melee' });
      }
      untouchable(w);
      if (prev === 'tele' && a.state !== 'tele' && a.state !== 'shift') attacks++;
      prev = a.state;
      const n = g.actors.filter((o) => o.type === 'drop' && o.props.item === 'heal:2').length;
      drops = Math.max(drops, n);
    }
    expect(a.dead).toBe(true);
    expect(opened).toBe(8);
    expect(between[0]).toBe(0); // the first ward may be broken at once
    for (const n of between.slice(1)) expect(n, between.join(',')).toBeGreaterThanOrEqual(VAELKOR.attacks);
    // No drawn-out waiting either: about a minute for a player who never misses.
    expect(g.time - last).toBeGreaterThan(45);
    expect(g.time - last).toBeLessThan(110);
    // One heart for each of the three phase changes (nobody picks them up here unless he stands on them).
    expect(drops).toBeLessThanOrEqual(3);
  });

  it('says so when the right spell comes too soon, and never stays shut for good', () => {
    const { w, a } = bossRoom('vaelkor');
    const g = w.g;
    for (let i = 0; i < 300 && a.state !== 'idle'; i++) untouchable(w);
    const flame = (): void => BOSSES.vaelkor!.spell!(a, g, 'flame');
    flame();
    expect(vaelkorOpen(a, g)).toBe(true);
    for (let i = 0; i < 600 && vaelkorOpen(a, g); i++) untouchable(w);
    for (let i = 0; i < 300 && a.state !== 'idle'; i++) untouchable(w);
    g.fx = [];
    flame();
    expect(vaelkorOpen(a, g)).toBe(false);
    expect(g.fx.some((f) => f.text === 'TOO SOON')).toBe(true);
    // Held still (he never attacks), the ward still settles in the end.
    for (let i = 0; i < 60 * (VAELKOR.lockMax + 1); i++) {
      a.t = 0;
      untouchable(w);
    }
    flame();
    expect(vaelkorOpen(a, g)).toBe(true);
  });
});

describe('the finale', () => {
  /** Vaelkor falls at the given place in the throne room; returns the game at the surrender's first line. */
  const fall = (dx: number, dy: number): { w: Sim; a: Actor } => {
    const { w, a } = bossRoom('vaelkor');
    const g = w.g;
    for (let i = 0; i < 300 && a.state !== 'idle'; i++) untouchable(w);
    a.x = a.homeX + dx * TILE;
    a.y = a.homeY + dy * TILE;
    g.p.x = a.x + 2;
    g.p.y = a.y - 6; // on top of him, as in the play test
    a.d.ph = 4;
    a.d.open = g.time + 5;
    a.hp = 1;
    a.inv = 0;
    g.cinema.live = true;
    g.hitActor(a, { dmg: 4, kx: 0, ky: 0, spell: null, kind: 'melee' });
    expect(a.dead).toBe(true);
    // (The first line is said over a picture; at the second one they stand in the room.)
    for (let i = 0; i < 2400 && !/not going to kill you/.test(g.script.dialog?.pages.flat().join(' ') ?? ''); i++) g.script.dialog ? w.press('interact') : w.step(1);
    return { w, a };
  };

  it('stands the hero and the dog in front of the kneeling Vaelkor, facing him, in view, wherever he fell', () => {
    for (const [dx, dy] of [[0, 0], [-5, 3], [5, 3], [0, 6], [-5, 8], [5, 8]] as const) {
      const { w } = fall(dx, dy);
      const g = w.g;
      const v = g.actor('vaelkor_yield')!;
      expect(g.script.dialog?.pages.flat().join(' ')).toMatch(/not going to kill you/);
      expect(g.p.facing).toBe('up');
      expect(g.p.y).toBeGreaterThan(v.y + v.h);
      expect(g.p.y - v.y).toBeLessThan(3 * TILE);
      expect(Math.abs(g.p.x + 5 - v.x - v.w / 2)).toBeLessThan(TILE);
      expect(g.dog!.facing).toBe('up');
      expect(g.dog!.x).toBeGreaterThan(g.p.x + 8);
      expect(g.blocked(g.p.x, g.p.y, 10, 8, 'player'), `${dx},${dy}`).toBe(false);
      for (const y of [v.y, g.p.y, g.dog!.y]) {
        expect(y - g.cam.y).toBeGreaterThan(8);
        expect(y - g.cam.y).toBeLessThanOrEqual(92); // clear of the text box
      }
    }
  });

  /** Run on from a scene, answering with `pick`, noting something at the line that matches. */
  const until = (w: Sim, line: RegExp, pick: number): void => {
    for (let i = 0; i < 6000; i++) {
      const d = w.g.script.dialog;
      if (d && line.test(d.pages.flat().join(' '))) return;
      if (d?.options) w.g.script.choose(w.g, d.index === 0 && /What will you do/.test(d.pages.flat().join(' ')) ? pick : 0);
      else if (d) w.press('interact');
      w.step(1);
    }
    throw new Error(`never said ${String(line)}`);
  };

  it('the blue light leaves the dog after the goodbye, and both endings close at the water', () => {
    for (const pick of [0, 1]) {
      const w = sim(maps, 'overworld', 'from_veil');
      const g = w.g;
      g.setFlag('veil.vaelkor');
      g.setFlag('veil.stabilised');
      w.step(5);
      g.cinema.live = true;
      g.run('veil_choice');
      if (pick === 0) {
        // First Oswin says goodbye; then the light leaves the dog in a picture of its own, and it is the dog the hero calls.
        until(w, /^Bye, /, pick);
        expect(g.cinema.screen(g).pic.shot).not.toBe('b7_soul');
        let light = false;
        for (let i = 0; i < 6000 && !light; i++) {
          light = g.cinema.screen(g).pic.shot === 'b7_soul';
          const d = g.script.dialog;
          if (d?.options) g.script.choose(g, 0);
          else if (d) w.press('interact');
          w.step(1);
        }
        expect(light).toBe(true);
        until(w, /^Dog\?$/, pick);
      }
      until(w, pick === 0 ? /^Woof!$/ : /^Did you want that back\?$/, pick);
      for (let i = 0; i < 1200 && g.cinema.active; i++) g.script.dialog ? w.press('interact') : w.step(1);
      const water = g.map.entities.find((e) => e.id === 'fishing_breach')!;
      expect(Math.hypot(g.p.x + 5 - water.x * TILE - 8, g.p.y + 4 - water.y * TILE - 8)).toBeLessThan(2 * TILE);
      expect(g.p.facing).toBe('up');
      expect(Math.hypot(g.dog!.x - g.p.x, g.dog!.y - g.p.y)).toBeLessThan(24);
    }
  });

  it('a save made at the choice goes straight back to the choice, and an old one from elsewhere too', () => {
    for (const [map, spawn] of [['overworld', 'from_veil'], ['overworld', 'start']] as const) {
      const w = sim(maps, map, spawn);
      w.g.setFlag('veil.vaelkor');
      w.g.setFlag('veil.stabilised');
      const save = w.g.snapshot();
      const g = new Game(maps, { startMap: 'overworld', startSpawn: 'start' });
      expect(g.loadGame(save)).toBe(true);
      g.ui.open('none');
      g.mode = 'play';
      const again = drive(g);
      expect(g.script.active).toBe(true);
      for (let i = 0; i < 4000 && !g.script.dialog?.options; i++) {
        if (g.script.dialog) again.press('interact');
        again.step(1);
      }
      expect(g.script.dialog?.options?.length).toBe(2);
      expect(g.save.spawn).toBe('from_veil');
      // Once the ending has been seen, nothing starts by itself.
      save.flags = [...save.flags, 'ending_seen', 'ending.union'];
      const done = new Game(maps, { startMap: 'overworld', startSpawn: 'start' });
      expect(done.loadGame(save)).toBe(true);
      expect(done.script.active).toBe(false);
    }
  });
});

describe('warnings the player can see', () => {
  const recorder = (): { d: Draw; frames: string[] } => {
    const frames: string[] = [];
    return { frames, d: { rect() {}, sprite(id: string, f: number) { frames.push(`${id.split(':')[2] ?? 'plain'}${f}`); } } as unknown as Draw };
  };

  it('the Veilkeeper has its own picture for each thing it is about to do', () => {
    const { w, a } = bossRoom('d08_veilkeeper');
    const g = w.g;
    const seen: Record<string, Set<string>> = {};
    for (const hp of [72, 48, 24]) {
      a.hp = hp;
      for (let i = 0; i < 60 * 25; i++) {
        untouchable(w);
        if (a.t < 0.05 || a.state === 'sleep') continue; // the picture follows the state one frame later
        const r = recorder();
        BOSSES.d08_veilkeeper!.draw!(a, g, r.d);
        (seen[a.state] ??= new Set()).add(r.frames.at(-1)!);
      }
    }
    // The lid is down only while it draws its shots together or draws off: that is when nothing gets in.
    expect([...seen.gather!]).toEqual(['plain1']);
    expect([...seen.seek!].some((f) => f === 'plain1')).toBe(false);
    expect([...seen.ring!].some((f) => f === 'plain1')).toBe(false);
  });

  it('one opening costs the Veilkeeper no more than its share, and never a stage it has not reached', () => {
    const { w, a } = bossRoom('d08_veilkeeper');
    const g = w.g;
    for (const [from, to] of [[60, 50], [50, 40], [42, 40], [25, 20], [20, 10]] as const) {
      a.hp = from;
      a.state = 'open';
      a.t = 0;
      a.d.for = 3;
      a.d.took = 0;
      for (let i = 0; i < 12; i++) {
        a.inv = 0;
        g.hitActor(a, { dmg: 5, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'hero' });
      }
      expect(a.hp, `from ${from}`).toBe(to);
      expect(a.state).toBe('shut');
    }
  });

  it('a frozen tentacle no longer blinks as if about to slam', () => {
    const { w, a } = bossRoom('d02_abyssal_maw');
    const g = w.g;
    for (let i = 0; i < 1200 && !tentacles(g).some((t) => t.d.tele === true); i++) untouchable(w);
    const t = tentacles(g).find((o) => o.d.tele === true)!;
    expect(a.dead).toBe(false);
    g.hitActor(t, { dmg: 0, kx: 0, ky: 0, spell: 'frost', kind: 'spell' });
    untouchable(w, 2);
    expect(t.frozen).toBeGreaterThan(0);
    expect(t.d.tele).toBe(false);
  });

  it('Revelation always shows The Unseen on the screen', () => {
    for (let seed = 0; seed < 12; seed++) {
      const { w, a } = bossRoom('d06_the_unseen');
      const g = w.g;
      for (let i = 0; i < seed; i++) g.rand();
      for (let i = 0; i < 400 && a.state !== 'veil'; i++) untouchable(w);
      BOSSES.d06_the_unseen!.spell!(a, g, 'revelation');
      expect(a.state).toBe('reel');
      expect(inView(a, g), `seed ${seed}: ${a.x - g.cam.x},${a.y - g.cam.y}`).toBe(true);
      expect(g.blocked(a.x, a.y, a.w, a.h, 'fly', a)).toBe(false);
    }
  });

  it('Cinderlord never calls a crawler into a wall', () => {
    const { w, a } = bossRoom('opt_cinderlord');
    const g = w.g;
    const room = g.rooms.find((r) => r.id === a.room);
    const x0 = room ? room.x : 0;
    const x1 = room ? room.x + room.w : g.map.width * TILE;
    let calls = 0;
    for (let x = x0; x < x1 - a.w; x += 6) {
      if (g.blocked(x, a.homeY, a.w, a.h, 'ground', a)) continue;
      g.actors = g.actors.filter((o) => o.type !== 'enemy' || o.ent !== null);
      const had = new Set(g.actors);
      a.x = x;
      a.y = a.homeY;
      a.state = 'callWind';
      a.t = 0.9;
      untouchable(w);
      const m = g.actors.find((o) => !had.has(o) && o.type === 'enemy');
      if (!m) continue;
      calls++;
      expect(g.blocked(m.x, m.y, m.w, m.h, 'ground', m), `at ${x}`).toBe(false);
    }
    expect(calls).toBeGreaterThan(5);
  });

  it('in a boss fight the dog is drawn behind the hero', () => {
    const { w } = bossRoom('vaelkor');
    const g = w.g;
    untouchable(w, 90);
    expect(g.boss).not.toBeNull();
    g.dog!.x = g.p.x;
    g.dog!.y = g.p.y + 6;
    const order = sceneOrder(g, []);
    expect(order.indexOf('dog')).toBeLessThan(order.indexOf('hero'));
  });
});
