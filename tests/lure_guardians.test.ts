// The older guardians against Echo: an echo buys one attack and nothing more.
//  * No blow of the echo hurts one that his own would not.
//  * A fight won with it is at most a third shorter.
//  * None of them leaves its room or stands about for good because of it.

import { describe, expect, it } from 'vitest';
import { PLAYER } from '../src/core/config';
import { acquireSpell } from '../src/core/progression';
import { BOSSES } from '../src/game/bossapi';
import '../src/game/bosses';
import { bossSpots, gotoBoss } from '../src/game/debug';
import type { Actor } from '../src/game/types';
import { shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
function enter(boss: string, seed = 0): { w: Sim; a: Actor } {
  const w = sim(maps, 'd01_f1', 'entrance');
  const spot = bossSpots(w.g).find((s) => s.boss === boss)!;
  expect(gotoBoss(w.g, spot)).toBe(true);
  w.g.save.progress = acquireSpell(w.g.save.progress, 'echo');
  for (let i = 0; i < seed; i++) w.g.rand();
  w.step(5);
  w.skipText();
  for (let i = 0; i < 400 && w.g.actor(spot.entity)!.state === 'sleep'; i++) { w.g.p.inv = 30; w.step(1); }
  return { w, a: w.g.actor(spot.entity)! };
}
const OLD = Object.keys(BOSSES).filter((id) => !id.startsWith('d08_') && !id.startsWith('test'));

/** He stands at it and strikes and strikes, with an echo on its other side or without. Damage done in `seconds`, and the room it kept to. */
function hack(boss: string, echo: boolean, seconds: number, o: { far?: boolean; /** One echo, and never another. */ once?: boolean; force?: { state: string; d?: Record<string, number> } } = {}): { done: number; states: Set<string>; out: number; still: number; casts: number; hp: number; byEcho: number } {
  const { w, a } = enter(boss);
  const g = w.g;
  const room = g.rooms.find((r) => r.id === a.room);
  const states = new Set<string>();
  let out = 0;
  let still = 0;
  let done = 0;
  // What the echo itself does to it. (In his corner the guardian comes to him, and then his own blows land as well.)
  let byEcho = 0;
  const strike = g.strike.bind(g);
  g.strike = (x, y, sw, sh, hit) => {
    const before = a.hp;
    const n = strike(x, y, sw, sh, hit);
    if (hit.by === 'echo') byEcho += Math.max(0, before - a.hp);
    return n;
  };
  let casts = 0;
  let corner: { x: number; y: number } | null = null;
  for (let f = 0; f < seconds * 60; f++) {
    // (The most an echo can have: that of a hero with ten hearts.)
    if (casts > 0 && g.echo && g.echo.t < 0.02) g.echo.hp = g.echo.maxHp = 10;
    if (f % 12 === 0) {
      const side = Math.floor(f / 240) % 2 ? 'left' : 'up';
      const cx = a.x + a.w / 2;
      const cy = a.y + a.h / 2;
      const put = (dx: number, dy: number): void => { g.p.x = cx + dx - PLAYER.hitboxW / 2; g.p.y = cy + dy - PLAYER.hitboxH / 2; g.p.kx = g.p.ky = 0; };
      if (echo && f % 240 === 0 && !(o.once && casts > 0)) {
        if (side === 'up') put(0, -a.h / 2 - 8); else put(-a.w / 2 - 8, 0);
        g.p.facing = side === 'up' ? 'down' : 'right';
        g.p.cd = {};
        g.save.spell = 'echo';
        g.p.inv = 30;
        w.step(1, { x: 0, y: 0 }, ['spell']);
        if (g.echo) casts++;
      }
      if (o.far) {
        // From the far end of the room: only the echo can reach it.
        const r = room ?? { x: 0, y: 0, w: 320, h: 288 };
        corner ??= { x: cx < r.x + r.w / 2 ? r.x + r.w - 30 : r.x + 30, y: cy < r.y + r.h / 2 ? r.y + r.h - 30 : r.y + 30 };
        put(corner.x - cx, corner.y - cy);
      } else if (side === 'up') put(0, a.h / 2 + 8); else put(a.w / 2 + 8, 0);
      g.p.facing = side;
      a.inv = 0;
    }
    g.p.inv = 30;
    if (o.force) {
      Object.assign(a.d, o.force.d);
      if (a.state !== o.force.state) {
        a.state = o.force.state;
        a.t = 0;
      }
    }
    const hp = a.hp;
    w.step(1, { x: 0, y: 0 }, f % 24 === 1 ? ['melee'] : []);
    done += Math.max(0, hp - a.hp);
    a.hp = Math.max(a.hp, hp);
    states.add(a.state);
    still = Math.max(still, a.t);
    if (room) out = Math.max(out, room.x - a.x, room.y - a.y, a.x + a.w - room.x - room.w, a.y + a.h - room.y - room.h);
  }
  return { done, states, out, still, casts, hp: a.maxHp, byEcho };
}

/** Those that no plain blow hurts, and how each stands when the right spell has opened it. (The Maw lies in deep water: no echo can stand in reach of it.) */
const SEALED: Record<string, { state: string; d?: Record<string, number> }> = {
  d01_hollow_bloom: { state: 'idle', d: { open: 99 } }, d02_abyssal_maw: { state: 'exposed' }, d03_crystal_colossus: { state: 'core', d: { plates: 0 } },
  d04_tempest_wyrm: { state: 'down' }, d05_living_engine: { state: 'open' }, d06_the_unseen: { state: 'reel', d: { open: 999, mark: 0 } },
  d07_severed_titan: { state: 'open' }, vaelkor: { state: 'stagger', d: { open: 999, took: 0 } },
};

describe('Echo and the older guardians', () => {
  it('knows them all', () => {
    expect(OLD.length).toBe(21);
  });

  it('a sealed guardian takes nothing from a minute of his blows and the echo\'s, near or far', () => {
    for (const id of Object.keys(SEALED)) {
      expect(hack(id, false, 30).done, id).toBe(0);
      const near = hack(id, true, 60);
      expect(near.done, id).toBe(0);
      expect(hack(id, true, 60, { far: true }).done, `${id}, from afar`).toBe(0);
      if (id !== 'd02_abyssal_maw') expect(near.casts, id).toBeGreaterThan(5);
    }
  });

  it('open, or a guardian any blow can hurt: with an echo at its other side it falls at most a third faster', () => {
    const lines: string[] = [];
    for (const id of OLD) {
      const force = SEALED[id];
      const seconds = force ? 10 : 60;
      const alone = hack(id, false, seconds, { force });
      const both = hack(id, true, seconds, { force });
      if (id !== 'd02_abyssal_maw') expect(alone.done, id).toBeGreaterThan(0);
      expect(both.done, id).toBeLessThanOrEqual(alone.done * (4 / 3));
      expect(hack(id, true, seconds, { force, far: true }).done, `${id}, from afar`).toBeLessThanOrEqual(alone.done * (4 / 3));
      lines.push(`${id} ${alone.done}/${both.done}`);
    }
    console.log(`[lure] damage alone / with an echo: ${lines.join(', ')}`);
  });

  it('one echo left beside it, and he himself keeping out of the way: no fight is won like that, nor two thirds of one', () => {
    const lines: string[] = [];
    for (const id of OLD) {
      const one = hack(id, true, 120, { far: true, once: true });
      lines.push(`${id} ${one.byEcho}/${one.hp}`);
      expect.soft(one.byEcho, id).toBeLessThan((one.hp * 2) / 3);
    }
    console.log(`[lure] two minutes with one echo: ${lines.join(', ')}`);
  });

  it('none leaves its room, and none stands about longer than it would without an echo', () => {
    for (const id of OLD) {
      const alone = hack(id, false, 60);
      const far = hack(id, true, 60, { far: true });
      expect(far.out, id).toBeLessThanOrEqual(Math.max(0, alone.out));
      // (Five seconds at the echo at most, then the way to him.)
      expect(far.still, id).toBeLessThan(alone.still + 8);
      // (The Warden begins nothing while he cannot see it, so this one from near by.)
      const near = hack(id, true, 60);
      for (const st of alone.states) expect(near.states.has(st), `${id} never does ${st} any more`).toBe(true);
    }
  });

  it('what is aimed at the echo hurts nobody far from it, and he is still hurt where he stands in it', () => {
    // Two that measure how near he is before they strike.
    for (const [id, state, after] of [['opt_cragback', 'wind', 2], ['opt_rootmaw', 'biteWind', 2], ['d01_warden', 'slamWind', 2], ['d03_crystal_colossus', 'slam', 2]] as const) {
      for (const inIt of [false, true]) {
        const { w, a } = enter(id);
        const g = w.g;
        const cx = a.x + a.w / 2;
        const cy = a.y + a.h / 2;
        g.p.x = cx - 5;
        g.p.y = cy + a.h / 2 + 6;
        g.save.spell = 'echo';
        w.press('spell');
        expect(g.echo, id).not.toBeNull();
        // The echo is close; he is not (or he is, at its other side). Below it, or beside it where the room ends too soon.
        const below = cy + 82 < g.room!.y + g.room!.h - 16;
        if (!inIt) { g.p.x = below ? cx - 5 : cx - 79; g.p.y = below ? cy + 74 : cy - 4; } else { g.p.x = cx - 5; g.p.y = cy - a.h / 2 - 9; }
        a.state = state;
        a.t = 0;
        g.p.inv = g.p.grace = 0;
        g.save.hp = 6;
        const spot = { x: g.p.x, y: g.p.y };
        for (let i = 0; i < after * 60 && a.state === state; i++) {
          g.p.x = spot.x;
          g.p.y = spot.y;
          w.step(1);
        }
        expect(a.state, id).not.toBe(state);
        if (inIt) expect(g.save.hp, `${id}: he stood in it`).toBeLessThan(6);
        else expect(g.save.hp, `${id}: the echo stood in it`).toBe(6);
      }
    }
  });

  it('the Titan that turned to an echo is not open to him; a Blink behind it is still what opens it', () => {
    const { w, a } = enter('d07_severed_titan');
    const g = w.g;
    g.save.progress = acquireSpell(g.save.progress, 'blink');
    g.p.x = a.x + a.w / 2 - 5;
    g.p.y = a.y + a.h + 24;
    g.save.spell = 'echo';
    w.press('spell');
    g.p.y = a.y - 30;
    g.p.facing = 'down';
    for (let i = 0; i < 60; i++) {
      g.p.inv = 30;
      g.p.y = a.y - 12;
      w.step(1, { x: 0, y: 0 }, i % 24 === 1 ? ['melee'] : []);
    }
    expect(a.facing, 'it looks at the echo').toBe('down');
    expect(a.state).not.toBe('open');
    expect(a.hp).toBe(a.maxHp);
  });
});
