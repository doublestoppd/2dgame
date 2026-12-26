// Animals that graze on a patch of their own (src/game/grazers.ts): they live,
// they stay where they belong, and nobody is ever held up by one.

import { describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import { GRAZER_DIRS, GRAZER_FRAMES, GRAZER_KINDS, GRAZER_POSES as POSE } from '../src/core/grazers';
import { TERRAIN, type GameMap } from '../src/core/mapFormat';
import { screenOrigin } from '../src/core/world';
import { startleSheep } from '../src/game/critters';
import { grazes, isLight, MANNERS } from '../src/game/grazers';
import { PERCHER_POSES, type PercherKind } from '../src/core/perchers';
import { perches } from '../src/game/perchers';
import type { Actor } from '../src/game/types';
import { Pix, type SpriteDef } from '../src/platform/art/draw';
import { registerFlock } from '../src/platform/art/flock';
import { registerPerched } from '../src/platform/art/perched';
import { DIR_VEC, openMap, shippedMaps, sim, type Dir, type Sim } from './helpers';

const MAPS = shippedMaps();
const flock = (s: Sim, room?: string): Actor[] => s.g.actors.filter((a) => grazes(a) && !a.off && (room === undefined || a.room === room));
/** The screens they live on, with where the hero comes in: [screen, x, y]. */
const FIELDS = [['F9', 1, 7], ['G10', 7, 5], ['G11', 7, 4], ['F10', 1, 6]] as const;
function visit(id: string, x: number, y: number): Sim {
  const s = sim(MAPS, 'overworld', 'start');
  const o = screenOrigin(id);
  s.place(o.x + x, o.y + y);
  s.step(20);
  s.skipText();
  return s;
}
/** A field with a hedge round it, or whatever `rows` say ('#': no way through, 'e': a ewe). */
function field(rows: string[]): GameMap {
  const m = openMap(rows[0]!.length, rows.length, 1, 1);
  rows.forEach((row, y) => [...row].forEach((c, x) => {
    if (c === '#') m.collision[y * m.width + x] = TERRAIN.solid;
    if (c === 'e') m.entities.push({ id: `e${x}_${y}`, type: 'critter', x, y, w: 1, h: 1, props: { kind: 'ewe' } });
  }));
  return m;
}
const cells = (a: Actor): [number, number][] => [[a.x, a.y], [a.x + a.w - 0.01, a.y], [a.x, a.y + a.h - 0.01], [a.x + a.w - 0.01, a.y + a.h - 0.01]].map(([x, y]) => [Math.floor(x! / TILE), Math.floor(y! / TILE)]);

describe('grazing animals of the world', () => {
  it('are nowhere only painted any more', () => {
    for (const m of MAPS.values()) expect(JSON.stringify(m.palette), m.id).not.toMatch(/"(sheep|hen|hen_white|mallard|mallard_hen|gull|heron)"/);
    const ids = MAPS.get('overworld')!.entities.filter((e) => (GRAZER_KINDS as readonly string[]).includes(String(e.props.kind)));
    expect(ids.length).toBe(FIELDS.reduce((n, [id]) => n + flock(visit(id, 1, 5), id).length, 0));
    expect(ids.length).toBe(3 + 1 + 2 + 2);
  });

  it.each(FIELDS)('live: two minutes on %s', { timeout: 60000 }, (id, x, y) => {
    const s = visit(id, x, y);
    const all = flock(s, id);
    const o = screenOrigin(id);
    const seen = new Map(all.map((a) => [a, { poses: new Set<number>(), ground: 0, still: 0, x: a.x, y: a.y }]));
    const bad = new Set<string>();
    for (let i = 0; i < 7200; i++) {
      s.step(1);
      for (const a of all) {
        const w = seen.get(a)!;
        w.poses.add(a.frame % GRAZER_FRAMES);
        const d = Math.hypot(a.x - w.x, a.y - w.y);
        w.ground += d;
        if (d === 0) w.still++;
        [w.x, w.y] = [a.x, a.y];
        for (const [tx, ty] of cells(a)) {
          const water = MANNERS[a.props.kind as keyof typeof MANNERS].on === 'water';
          if (s.g.terrain(tx, ty) !== (water ? TERRAIN.deep : TERRAIN.floor)) bad.add(`${a.id} in ${tx - o.x},${ty - o.y}`);
          if (tx < o.x || ty < o.y || tx >= o.x + 10 || ty >= o.y + 9) bad.add(`${a.id} has left`);
        }
      }
    }
    expect([...bad]).toEqual([]);
    for (const [a, w] of seen) {
      expect(w.ground, a.id).toBeGreaterThan(30);
      // (A calm picture: they stand far more than they walk.)
      expect(w.still / 7200, a.id).toBeGreaterThan(0.6);
      for (const p of [POSE.eat, POSE.eat + 1, POSE.chew, POSE.stand, POSE.walk, POSE.walk + 1, POSE.walk + 2, POSE.walk + 3]) expect(w.poses.has(p), `${a.id} ${p}`).toBe(true);
      expect(Math.hypot(a.x - a.homeX, a.y - a.homeY), a.id).toBeLessThan(60);
    }
  });

  it('play the same way every time', () => {
    const at = (): string => { const s = visit('F9', 1, 7); s.step(1800); return flock(s, 'F9').map((a) => `${a.x} ${a.y} ${a.frame}`).join(); };
    expect(at()).toBe(at());
  });

  it('are back on their places when he comes again', () => {
    const s = visit('F9', 1, 7);
    s.step(2400);
    const all = flock(s, 'F9');
    expect(all.some((a) => a.x !== a.homeX || a.y !== a.homeY)).toBe(true);
    const o = screenOrigin('F10');
    s.place(o.x + 1, o.y + 2);
    s.step(60);
    expect(s.g.room?.id).toBe('F10');
    // (and as long as he is away they are in nobody's way)
    for (const a of all) expect([a.x, a.y, a.solid]).toEqual([a.homeX, a.homeY, false]);
    s.place(screenOrigin('F9').x + 1, screenOrigin('F9').y + 7);
    s.step(60);
    expect(all.every((a) => a.solid)).toBe(true);
  });
});

describe('a grazing animal and the hero', () => {
  const OPEN = ['###########', ...Array.from({ length: 7 }, (_, y) => `#....${y === 3 ? 'e' : '.'}....#`), '###########'];
  it.each(['up', 'down', 'left', 'right'] as Dir[])('steps aside when he walks at her, going %s', (dir) => {
    const s = sim(field(OPEN));
    const a = flock(s)[0]!;
    const v = DIR_VEC[dir];
    s.place(5 - v.x * 3, 4 - v.y * 3);
    s.step(150, v);
    // Past her, to the far side.
    const [px, py] = [s.g.p.x + PLAYER.hitboxW / 2, s.g.p.y + PLAYER.hitboxH / 2];
    expect((px - 5.5 * TILE) * v.x + (py - 4.5 * TILE) * v.y).toBeGreaterThan(TILE);
    expect(a.x !== a.homeX || a.y !== a.homeY).toBe(true);
  });

  it('lets him through where there is no room to step aside', () => {
    const s = sim(field(['#########', '#...e..##', '#########']));
    s.step(140, { x: 1, y: 0 });
    expect(s.g.p.x).toBeGreaterThan(5 * TILE);
    // and is solid again when he has gone by
    s.step(60, { x: 1, y: 0 });
    s.step(60);
    const a = flock(s)[0]!;
    expect(a.solid || Math.abs(a.x - s.g.p.x) < 14).toBe(true);
  });

  it.each([[6, 6], [4, 4], [6, 3], [4, 8], [10, 10]])('lets him through a lane one wide when he only taps: %i pictures on, %i off', (on, off) => {
    const s = sim(field(['####################', '#...e..............#', '####################']));
    for (let n = 0; n < 1500; n++) s.step(1, { x: n % (on + off) < on ? 1 : 0, y: 0 });
    expect(s.g.p.x).toBeGreaterThan(8 * TILE);
  });

  it('cannot wall him in, even a dozen of them', () => {
    const s = sim(field(['#######', '#.eee.#', '#eeeee#', '#eeee.#', '#######']));
    const { p } = s.g;
    for (const [dir, n] of [['down', 150], ['right', 260], ['up', 200], ['left', 260]] as [Dir, number][]) s.step(n, DIR_VEC[dir]);
    expect(Math.hypot(p.x / TILE - 1, p.y / TILE - 1)).toBeLessThan(1.2);
  });

  it('may be where he arrives, and does not hold him', () => {
    const s = sim(field(['#####', '#e..#', '#...#', '#####']));
    expect(flock(s)[0]!.solid).toBe(false);
    s.step(90, { x: 1, y: 0 });
    expect(s.g.p.x).toBeGreaterThan(2.5 * TILE);
  });

  it('answers when she is spoken to, and jumps and runs when the dog barks', () => {
    const s = sim(field(OPEN));
    const a = flock(s)[0]!;
    s.place(3, 4);
    s.g.p.facing = 'right';
    s.step(20, { x: 1, y: 0 });
    s.g.sfx.length = 0;
    startleSheep(s.g);
    const from = [a.x, a.y];
    expect(a.d.hop).toBe(s.g.time);
    s.step(90);
    expect(Math.hypot(a.x - from[0]!, a.y - from[1]!)).toBeGreaterThan(12);
    // Spoken to, she looks up and says something.
    s.step(400);
    const below = a.y < 5 * TILE;
    s.g.p.x = a.x;
    s.g.p.y = below ? a.y + a.h + 1 : a.y - PLAYER.hitboxH - 1;
    s.g.p.facing = below ? 'up' : 'down';
    s.g.sfx.length = 0;
    s.step(1, { x: 0, y: 0 }, ['interact']);
    const baa = s.g.sfx.includes('baa');
    s.step(1);
    expect(baa || s.g.sfx.includes('baa')).toBe(true);
    expect(a.frame % GRAZER_FRAMES).toBe(POSE.look);
  });
});

describe('the pictures of a grazing animal', () => {
  const reg: Record<string, SpriteDef> = {};
  registerFlock(reg);
  it.each([...GRAZER_KINDS])('%s: three sides, and every pose can be told from the others', (kind) => {
    const def = reg[`critter:${kind}`]!;
    expect(def.frames).toBe(GRAZER_FRAMES * GRAZER_DIRS.length);
    const shot = (f: number): string => { const p = new Pix(def.w, def.h); def.paint(p, f); let t = ''; for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) t += `${p.get(x, y)};`; return t; };
    for (let v = 0; v < GRAZER_DIRS.length; v++) {
      const [stand, walk1, , walk3, , eat, bite, , look] = Array.from({ length: GRAZER_FRAMES }, (_, i) => shot(v * GRAZER_FRAMES + i));
      expect(new Set([stand, walk1, walk3, eat, look]).size, GRAZER_DIRS[v]).toBeGreaterThanOrEqual(v === 1 ? 4 : 5);
      expect(bite).not.toBe(eat);
    }
  });
});

describe('hens and ducks', () => {
  it('are never in the way, and run when he comes', () => {
    const m = field(['###########', ...Array.from({ length: 7 }, () => '#.........#'), '###########']);
    m.entities.push({ id: 'h', type: 'critter', x: 5, y: 4, w: 1, h: 1, props: { kind: 'hen' } });
    const s = sim(m);
    const a = flock(s)[0]!;
    expect(isLight(a)).toBe(true);
    s.place(2, 4);
    let near = Infinity;
    for (let i = 0; i < 60; i++) { s.step(1, { x: 1, y: 0 }); expect(a.solid).toBe(false); near = Math.min(near, Math.hypot(a.x - s.g.p.x, a.y - s.g.p.y)); }
    expect(Math.hypot(a.x - a.homeX, a.y - a.homeY)).toBeGreaterThan(12);
    expect(near).toBeLessThan(40);
  });

  it('get past him where he has cornered them, and he walks as if nobody were there', () => {
    const rows = ['#########', '#.......#', '#########'];
    const way = (hens: number[]): number => {
      const m = field(rows);
      for (const x of hens) m.entities.push({ id: `h${x}`, type: 'critter', x, y: 1, w: 1, h: 1, props: { kind: 'hen_white' } });
      const s = sim(m);
      s.step(70, { x: 1, y: 0 });
      return s.g.p.x;
    };
    expect(way([3, 5, 7])).toBe(way([]));
  });

  it('the duck stays near her drake, both off the fishing place and on the water', { timeout: 60000 }, () => {
    const s = visit('F10', 1, 6);
    const [drake, duck] = ['mallard', 'mallard_hen'].map((k) => flock(s, 'F10').find((a) => a.props.kind === k)!) as [Actor, Actor];
    const o = screenOrigin('F10');
    let apart = 0;
    for (let i = 0; i < 3600; i++) {
      s.step(1);
      if (Math.hypot(drake.x - duck.x, drake.y - duck.y) > 34) apart++;
      for (const a of [drake, duck]) expect(a.x + a.w > (o.x + 5) * TILE && a.y + a.h > (o.y + 3) * TILE).toBe(false);
    }
    expect(apart / 3600).toBeLessThan(0.15);
  });
});

describe('animals that keep to one spot', () => {
  const SEATS = [['G10', 7, 5, 2], ['G12', 7, 3, 2], ['H12', 7, 4, 2], ['J9', 1, 5, 1], ['A9', 4, 6, 1]] as const;
  it.each(SEATS)('sit still for the most part, and do every one of their small things: %s', { timeout: 60000 }, (id, x, y, n) => {
    const s = visit(id, x, y);
    // (Nobody fights here while we look on.)
    for (const e of s.g.actors) if (e.type === 'enemy') e.remove = true;
    const all = s.g.actors.filter((a) => perches(a) && a.room === id);
    expect(all.length).toBe(n);
    const seen = new Map(all.map((a) => [a, new Map<number, number>()]));
    for (let i = 0; i < 9000; i++) {
      s.step(1);
      for (const a of all) {
        const w = seen.get(a)!;
        w.set(a.frame, (w.get(a.frame) ?? 0) + 1);
        expect(a.solid).toBe(false);
        expect(Math.abs(a.x - a.homeX)).toBeLessThanOrEqual(12);
        expect(a.y).toBe(a.homeY);
      }
    }
    for (const [a, w] of seen) {
      const names = PERCHER_POSES[a.props.kind as PercherKind] as readonly string[];
      expect(w.get(0)! / 9000, a.id).toBeGreaterThan(0.45);
      // (A fuss is only made about somebody.)
      for (const [i, p] of names.entries()) if (!/^(wings|flap|fly)/.test(p)) expect(w.has(i), `${a.id} ${p}`).toBe(true);
    }
    // and not in step with each other
    if (n === 2) expect(all[0]!.frame === all[1]!.frame && [...seen.get(all[0]!)!.values()].join() === [...seen.get(all[1]!)!.values()].join()).toBe(false);
  });

  it('the gull on the sand flies off, and is back at the next visit', () => {
    const s = visit('H12', 5, 4);
    const a = s.g.actors.find((o) => o.id === 'h12_gull')!;
    s.step(90, { x: -1, y: 0 });
    expect(a.d.away).toBe(true);
    const o = screenOrigin('G12');
    s.place(o.x + 5, o.y + 3);
    s.step(60);
    expect(s.g.room?.id).toBe('G12');
    expect([a.x, a.y, a.d.away, a.layer]).toEqual([a.homeX, a.homeY, undefined, 'main']);
  });

  it('the seals and herons sit where nobody can walk', () => {
    const m = MAPS.get('overworld')!;
    for (const e of m.entities) if (/^(seal|heron)/.test(String(e.props.kind))) expect(m.collision[(e.y + e.h - 1) * m.width + e.x], e.id).toBe(TERRAIN.solid);
  });

  it('every pose has a picture of its own', () => {
    const reg: Record<string, SpriteDef> = {};
    registerPerched(reg);
    for (const [kind, poses] of Object.entries(PERCHER_POSES)) {
      const def = reg[`critter:${kind}`]!;
      expect(def.frames).toBe(poses.length);
      const shots = poses.map((_, f) => { const p = new Pix(def.w, def.h); def.paint(p, f); return p.d.join(); });
      expect(new Set(shots).size, kind).toBe(poses.length);
    }
  });
});
