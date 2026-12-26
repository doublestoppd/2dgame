// The living world: every place has an entry, the lists of what is in view are
// right, and none of it ever touches the game.
import { describe, expect, it } from 'vitest';
import { pushEvent } from '../src/game/fx/events';
import { REGION_IDS, regionOf } from '../src/game/fx/regions';
import type { Game } from '../src/game/game';
import { AIR, airOf, moodNow, setMood, setSky } from '../src/platform/fx/ambience';
import { Fx } from '../src/platform/fx/core';
import '../src/platform/fx/world/index';
import { nearby, sight } from '../src/platform/fx/world/scan';
import { setRain, setSandstorm } from '../src/platform/fx/world/sky';
import { LIFE } from '../src/platform/fx/world/tables';
import { isWet } from '../src/platform/fx/world/scan';
import { shippedMaps, sim } from './helpers';

const maps = shippedMaps();
const at = (id: string, spawn?: string): Game => sim(maps, id, spawn ?? maps.get(id)!.entities.find((e) => e.type === 'spawn')!.id).g;
const state = (g: Game): string => JSON.stringify([g.save, g.flags.size, g.mode, g.phase, g.time, g.p.x, g.p.y, g.cam, g.actors.map((a) => [a.type, a.x, a.y, a.hp, a.state, a.dead, a.off, a.frame, Object.keys(a.d).length]), g.shots.length, g.fx.length, [...g.ice], g.feel.tick]);

describe('the living world', () => {
  it('knows every region', () => {
    for (const r of REGION_IDS) {
      expect(LIFE[r], r).toBeDefined();
      expect(AIR[r], r).toBeDefined();
    }
  });
  it('is quiet: no place carries more than a few things of its own', () => {
    for (const r of REGION_IDS) expect(LIFE[r].drifts ?? 0, r).toBeLessThanOrEqual(34);
  });
  it('sorts what is in view', () => {
    const g = at('overworld', 'start');
    let wet = 0;
    let meadow = 0;
    for (let sy = 0; sy < 12; sy++) for (let sx = 0; sx < 16; sx++) {
      g.p.x = sx * 160 + 80;
      g.p.y = sy * 144 + 72;
      g.cam.x = sx * 160;
      g.cam.y = sy * 144;
      const s = sight(g);
      expect(s.region).toBe(regionOf(g));
      for (const c of s.shore) {
        expect(isWet(g.terrain(c.tx, c.ty))).toBe(true);
        expect(isWet(g.terrain(c.tx, c.ty - 1))).toBe(false);
      }
      for (const c of s.open) expect(g.terrain(c.tx, c.ty)).toBe(0);
      wet += s.wet.length;
      meadow += s.meadow.length;
    }
    expect(wet).toBeGreaterThan(500);
    expect(meadow).toBeGreaterThan(50);
  });
  it('never touches the game, nor its dice', () => {
    for (const [id, spawn] of [['overworld', 'start'], ['d02_f1'], ['d03_f1'], ['cave_07'], ['wb_home'], ['veil']] as const) {
      const g = at(id, spawn);
      const was = state(g);
      const twin = at(id, spawn);
      const fx = new Fx();
      g.events = [];
      for (const n of ['step', 'slam', 'tap', 'cast', 'swim', 'splash', 'dry', 'hopland'] as const) pushEvent(g, n, g.p.x, g.p.y, { who: 'hero', mat: n === 'step' ? 'snow' : 'water', kind: 'gale', dx: 1 });
      const events = g.events;
      g.events = null;
      for (let i = 0; i < 700; i++) fx.step(g, i % 50 === 0 ? events : []);
      expect(state(g), id).toBe(was);
      expect(g.rand(), id).toBe(twin.rand());
    }
  });
});

describe('weather and rooms', () => {
  it('neither storm nor sandstorm touches the game', () => {
    for (const night of ['storm', 'sand'] as const) {
      const g = at('overworld', 'start');
      const twin = at('overworld', 'start');
      const was = state(g);
      const fx = new Fx();
      if (night === 'storm') {
        setMood('storm');
        setRain(true);
      } else setSandstorm(true);
      for (let i = 0; i < 700; i++) fx.step(g, []);
      setMood(null);
      setRain(false);
      setSandstorm(false);
      expect(state(g), night).toBe(was);
      expect(g.rand(), night).toBe(twin.rand());
    }
  });
  it('sees the cells of its own room only, in every room', () => {
    // (Rooms are measured in pixels, cells in tiles.)
    const g = at('d06_f1');
    expect(g.rooms.some((r) => r.x > 0)).toBe(true);
    for (const r of g.rooms) {
      g.room = r;
      g.cam.x = r.x;
      g.cam.y = r.y;
      const s = sight(g);
      const cells = [...s.open, ...s.hard, ...s.fires];
      expect(cells.length, r.id).toBeGreaterThan(0);
      for (const c of cells) expect(c.x >= r.x && c.y >= r.y && c.x < r.x + r.w && c.y < r.y + r.h, r.id).toBe(true);
    }
  });
  it('keeps every actor in the picture in the short list', () => {
    const g = at('overworld', 'start');
    const short = nearby(g);
    for (const a of g.actors) if (a.x < g.cam.x + 160 && a.x + a.w > g.cam.x && a.y < g.cam.y + 144 && a.y + a.h > g.cam.y) expect(short).toContain(a);
    expect(short.length).toBeLessThan(g.actors.length);
  });
});

describe('the light of the day', () => {
  it('ends in an evening, and comes and goes in steps', () => {
    const g = at('overworld', 'start');
    setMood(null);
    setSky('#ffffff');
    g.save.playtime = 60;
    airOf(g);
    expect(moodNow()).toBe('day');
    const noon = airOf(g).tint;
    g.save.playtime = 1200;
    expect(airOf(g).tint).toBe(noon);
    expect(moodNow()).toBe('evening');
    const seen = new Set<string>();
    for (let i = 0; i < 80; i++) {
      g.feel.tick++;
      seen.add(airOf(g).tint);
    }
    expect(seen.size).toBeGreaterThan(3);
    expect(airOf(g).tint).not.toBe(noon);
    // It never gets dark by itself: play stays readable at any hour.
    for (let t = 0; t < 3600; t += 30) {
      g.save.playtime = t;
      airOf(g);
      expect(moodNow()).not.toBe('night');
    }
  });
});
