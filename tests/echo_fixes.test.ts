// What the first players of Echo ran into: a press lost in a knock, a raft that
// jumped, an echo caught in its pose while people talk, a way that a stone held
// open and that stayed for good, a boss that stood and let itself be beaten.

import { describe, expect, it } from 'vitest';
import { TERRAIN } from '../src/core/mapFormat';
import { PLAYER, TILE } from '../src/core/config';
import { isKept } from '../src/game/echo';
import { bossSpots, gotoBoss } from '../src/game/debug';
import '../src/game/bosses';
import { openMap, shippedMaps, sim, type Sim } from './helpers';
import { act, cast, ground, heard, put, room, start } from './echo_kit';

describe('a press of SPELL is not lost', () => {
  it('while a blow throws him: the echo comes as soon as he stands', () => {
    const s = start();
    s.g.p.cd = {};
    s.g.p.inv = s.g.p.grace = 0;
    s.g.hurt(1, s.g.p.x + 20, s.g.p.y);
    expect(Math.abs(s.g.p.kx) + Math.abs(s.g.p.ky)).toBeGreaterThan(8);
    s.press('spell');
    expect(s.g.echo).toBeNull();
    s.step(18);
    expect(s.g.echo).not.toBeNull();
  });
  it('nor while he rolls; and one press is one cast', () => {
    const s = start();
    s.press('dodge');
    s.press('spell');
    s.step(16);
    const e = s.g.echo;
    expect(e).not.toBeNull();
    s.g.p.cd = {};
    s.step(40);
    expect(s.g.echo).toBe(e);
  });
  it('but it does not wait for ever', () => {
    const s = start();
    s.g.p.kx = 400;
    s.press('spell');
    for (let i = 0; i < 40; i++) { s.g.p.kx = 60; s.step(1); }
    s.g.p.kx = 0;
    s.step(20);
    expect(s.g.echo).toBeNull();
  });
});

describe('while people talk', () => {
  it('the echo stands still and shows itself: neither in the pose of the cast nor in a strike', () => {
    const s = start();
    cast(s);
    s.press('melee');
    expect(s.g.echo!.swing).toBeGreaterThan(0);
    s.g.run('d08_miniboss');
    expect(s.g.script.active).toBe(true);
    expect(s.g.echo!.swing).toBe(0);
    expect(s.g.echo!.t).toBeGreaterThan(0.42);
  });
});

/** He stands on the raft `id` of a real map, on the tile where it lies. */
function aboard(map: string, id: string): { s: Sim; raft: ReturnType<typeof act> } {
  const maps = shippedMaps();
  const s = sim(maps, map, maps.get(map)!.entities.find((e) => e.type === 'spawn')!.id);
  s.g.save.progress.spells = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'echo'];
  const e = maps.get(map)!.entities.find((o) => o.id === id)!;
  s.place(e.x, e.y);
  for (const a of s.g.actors) if (a.type === 'enemy') a.off = a.remove = true;
  s.step(60); // (the picture slides over to the room first)
  s.skipText();
  return { s, raft: act(s, id) };
}
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;

describe('the two rafts of the Tempest Spire', () => {
  for (const [map, id] of [['d04_f1', 'd04_dock_raft'], ['d04_f3', 'd04_nook_raft']] as const) {
    /** The way it can sail. */
    const sail = (s: Sim, raft: ReturnType<typeof act>): keyof typeof DIRS => (Object.keys(DIRS) as (keyof typeof DIRS)[]).find((d) => {
      const k = s.g.terrain(Math.round(raft.x / TILE) + DIRS[d][0], Math.round(raft.y / TILE) + DIRS[d][1]);
      return k === TERRAIN.pit || k === TERRAIN.deep;
    })!;
    const onGrid = (raft: ReturnType<typeof act>): void => { expect(raft.x % TILE).toBe(0); expect(raft.y % TILE).toBe(0); };
    const over = (s: Sim, raft: ReturnType<typeof act>, dir: keyof typeof DIRS): void => {
      s.g.p.facing = dir;
      cast(s, 'gale');
      s.step(5);
      for (let i = 0; i < 600 && (raft.d.vx || raft.d.vy); i++) s.step(1);
      onGrid(raft);
    };
    it(`${id}: an echo cast at the dock stays there on the way, and casting again over there leaves the raft with him`, () => {
      const { s, raft } = aboard(map, id);
      const dir = sail(s, raft);
      const from = { x: raft.x, y: raft.y };
      cast(s);
      expect(s.g.echo!.raft).toBe(raft);
      over(s, raft, dir);
      const there = { x: raft.x, y: raft.y };
      expect(there).not.toEqual(from);
      // The echo rode along. Another one, cast on the raft where it lies now.
      cast(s);
      s.step(5);
      expect({ x: raft.x, y: raft.y }).toEqual(there);
      // He steps off to the islet and casts there: still nothing moves.
      const [dx, dy] = DIRS[dir];
      s.g.p.x += dx * TILE;
      s.g.p.y += dy * TILE;
      s.step(3);
      cast(s);
      s.step(5);
      expect({ x: raft.x, y: raft.y }).toEqual(there);
      onGrid(raft);
    });
    it(`${id}: cast under way, it neither stops nor jumps`, () => {
      const { s, raft } = aboard(map, id);
      const dir = sail(s, raft);
      s.g.p.facing = dir;
      cast(s, 'gale');
      s.step(12);
      const x = raft.x + raft.y;
      cast(s);
      expect(s.g.echo).not.toBeNull();
      expect(Math.abs(raft.x + raft.y - x)).toBeLessThan(4);
      s.step(6);
      cast(s);
      for (let i = 0; i < 600 && (raft.d.vx || raft.d.vy); i++) s.step(1);
      onGrid(raft);
      const to = { x: raft.x, y: raft.y };
      cast(s);
      s.step(10);
      expect({ x: raft.x, y: raft.y }).toEqual(to);
    });
  }
  it('sent off with nobody but the echo, it comes back when the echo goes; without anybody it only tugs', () => {
    const m = openMap();
    ground(m, TERRAIN.pit, 6, 10, 6, 1);
    const id = put(m, 'raft', 6, 10, {});
    const s = start(m, 6, 10);
    const raft = act(s, id);
    const gust = (): void => { s.place(5, 10); s.g.p.facing = 'right'; cast(s, 'gale'); s.step(60); };
    const ev = heard(s);
    gust();
    expect(raft.x).toBe(6 * TILE);
    expect(ev.some((e) => e.name === 'feel' && e.kind === 'raft')).toBe(true);
    s.place(6, 10);
    cast(s);
    gust();
    expect(raft.x).toBeGreaterThan(8 * TILE);
    s.step(120);
    cast(s);
    expect(raft.x).toBe(6 * TILE);
  });
  it('cast with one foot on it, the echo stands on it all the same', () => {
    const m = openMap();
    ground(m, TERRAIN.pit, 6, 10, 6, 1);
    const id = put(m, 'raft', 6, 10, {});
    const s = start(m, 5, 10);
    s.g.p.x = 6 * TILE - PLAYER.hitboxW / 2 - 1;
    s.step(1);
    cast(s);
    expect(s.g.echo!.raft).toBe(act(s, id));
    const x = s.g.echo!.x + PLAYER.hitboxW / 2;
    expect(x).toBeGreaterThan(6 * TILE);
    expect(x).toBeLessThan(7 * TILE);
  });
});

describe('a way that a stone holds open', () => {
  const yard = (): { s: Sim; door: string; stone: string } => {
    const m = openMap();
    ground(m, TERRAIN.solid, 0, 9, 20, 1);
    ground(m, TERRAIN.floor, 10, 9);
    const door = put(m, 'door', 10, 9, { lock: 'cond', cond: 't.p' });
    put(m, 'plate', 4, 13, { flag: 't.p' });
    const stone = put(m, 'block', 4, 13, {});
    return { s: start(m, 10, 11), door, stone };
  };
  it('is not kept, for the echo has no part in it', () => {
    const { s, door } = yard();
    cast(s);
    s.step(60);
    expect(act(s, door).solid).toBe(false);
    s.place(10, 9);
    s.step(5);
    expect(isKept(s.g, { id: door })).toBe(false);
  });
  it('is kept as soon as the echo stands there in its stead', () => {
    const { s, door, stone } = yard();
    const b = act(s, stone);
    b.x += 2 * TILE;
    s.place(4, 13);
    s.step(2);
    cast(s);
    s.step(60);
    s.place(10, 9);
    s.step(3);
    expect(isKept(s.g, { id: door })).toBe(true);
  });
});

describe('a boss that cannot walk', () => {
  it('Rootmaw bites the echo at its side away', () => {
    const w = sim(shippedMaps(), 'd01_f1', 'entrance');
    const spot = bossSpots(w.g).find((o) => o.boss === 'opt_rootmaw')!;
    expect(gotoBoss(w.g, spot)).toBe(true);
    w.g.save.progress.spells = ['echo'];
    w.step(5);
    w.skipText();
    const a = w.g.actor(spot.entity)!;
    w.g.p.inv = 60;
    w.g.p.x = a.x + a.w / 2 - 5;
    w.g.p.y = a.y + a.h + 4;
    cast(w);
    expect(w.g.echo).not.toBeNull();
    w.g.p.y = a.y + a.h + 60;
    w.step(60 * 6);
    expect(w.g.echo).toBeNull();
    expect(a.hp).toBe(a.maxHp);
  });
});

describe('a doorway stays free', () => {
  it('whoever carries a tall shield stops short of it', () => {
    const m = openMap();
    room(m, 'r', 2, 2, 10, 9);
    ground(m, TERRAIN.solid, 2, 10, 10, 1);
    ground(m, TERRAIN.floor, 6, 10);
    const id = put(m, 'enemy', 6, 5, { kind: 'd08_shield_sentinel' });
    const s = start(m, 6, 10);
    s.g.p.inv = 1e6;
    let far = 0;
    for (let i = 0; i < 600; i++) {
      s.g.p.x = 6 * TILE + 3;
      s.g.p.y = 10 * TILE + 4;
      s.g.p.kx = s.g.p.ky = 0;
      s.step(1);
      const a = act(s, id);
      far = Math.max(far, Math.floor((a.y + a.h / 2) / TILE));
    }
    expect(far).toBeLessThanOrEqual(8);
    expect(far).toBeGreaterThanOrEqual(7);
  });
});
