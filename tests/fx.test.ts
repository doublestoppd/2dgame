// The seam between the game and its effects: listeners change nothing, the
// weight of a blow is a fixed count, and everything that matters is announced.
import { describe, expect, it } from 'vitest';
import type { FxEvent } from '../src/game/fx/events';
import { FEEL, Feel } from '../src/game/fx/feel';
import { knownGround } from '../src/game/fx/materials';
import { REGION_IDS, regionAtTile } from '../src/game/fx/regions';
import type { Game } from '../src/game/game';
import { acquireSpell } from '../src/core/progression';
import { TERRAIN } from '../src/core/mapFormat';
import type { Action } from '../src/core/input';
import { shippedMaps, openMap, sim, type Sim } from './helpers';

const maps = shippedMaps();
const still = { x: 0, y: 0 };

/** Everything the game will act on from here. */
function state(g: Game): string {
  return JSON.stringify([g.save, g.flags.size, g.mode, g.echo?.x ?? null, g.p.x, g.p.y, g.p.inv, g.p.dodgeT, g.cam, g.feel.tick, g.rand(), g.actors.map((a) => [a.type, a.x, a.y, a.hp, a.state, a.dead, a.off, a.burn, a.frozen, a.stun]), g.shots.map((s) => [s.kind, s.x, s.y])]);
}
/** A minute of wild but repeatable play. */
function wild(s: Sim, frames: number, listen: boolean, heard: FxEvent[] = []): string {
  if (listen) s.g.events = [];
  let seed = 7;
  const dice = (n: number): number => (seed = (seed * 16807) % 2147483647) % n;
  let move = still;
  let held: Action[] = [];
  const buttons: Action[] = ['melee', 'spell', 'dodge', 'ranged'];
  for (let i = 0; i < frames; i++) {
    if (i % 7 === 0) {
      move = [still, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }][dice(5)]!;
      held = dice(3) === 0 ? [] : [buttons[dice(4)]!];
    }
    s.g.save.hp = 6;
    if (i % 200 === 0) s.g.save.spell = ['flame', 'frost', 'lightning', 'gale', 'echo'][(i / 200) % 5]!;
    s.step(1, move, held);
    if (s.g.events) heard.push(...s.g.events.splice(0));
  }
  return state(s.g);
}
const arena = (): Sim => {
  const m = openMap();
  for (const [i, kind] of ['meadow_slime', 'moss_slime', 'meadow_slime', 'moss_slime'].entries()) m.entities.push({ id: `e${i}`, type: 'enemy', x: 8 + i, y: 8 + (i % 2) * 4, w: 1, h: 1, props: { kind } });
  const s = sim(m);
  for (const id of ['flame', 'frost', 'lightning', 'gale']) s.g.save.progress = acquireSpell(s.g.save.progress, id);
  return s;
};

describe('effects never change the game', () => {
  it('has no listener by itself', () => {
    const s = arena();
    s.step(30);
    expect(s.g.events).toBeNull();
  });
  it('plays the same with and without a listener: arena', () => {
    const heard: FxEvent[] = [];
    expect(wild(arena(), 2400, true, heard)).toBe(wild(arena(), 2400, false));
    const names = new Set(heard.map((e) => e.name));
    for (const n of ['swing', 'hit', 'kill', 'cast', 'step', 'dodge', 'dodgeend'] as const) expect(names, n).toContain(n);
  });
  it('plays the same with and without a listener: the real world and a dungeon', () => {
    for (const [id, spawn] of [['overworld', 'start'], ['d03_f1', 'entrance']] as const) {
      const sp = maps.get(id)!.entities.filter((e) => e.type === 'spawn');
      const at = sp.find((e) => e.id === spawn)?.id ?? sp[0]!.id;
      expect(wild(sim(maps, id, at), 1500, true), id).toBe(wild(sim(maps, id, at), 1500, false));
    }
  });
});

describe('what is announced', () => {
  it('a blow has a place, a direction, a material and a sort', () => {
    const s = arena();
    s.g.events = [];
    const foe = s.g.actors.find((a) => a.type === 'enemy')!;
    for (const a of s.g.actors) if (a !== foe && a.type === 'enemy') a.remove = true;
    foe.hp = foe.maxHp = 50;
    s.place(5, 10);
    s.g.p.facing = 'right';
    foe.x = s.g.p.x + 14;
    foe.y = s.g.p.y;
    foe.stun = 5;
    s.press('melee');
    s.step(10);
    const e = s.g.events.find((o) => o.name === 'hit')!;
    expect(e).toMatchObject({ dx: 1, dy: 0, mat: 'slime', kind: 'melee', who: 'foe' });
    expect(Math.abs(e.x - foe.x)).toBeLessThan(12);
  });
  it('never piles up when nobody drains it', () => {
    const s = arena();
    s.g.events = [];
    for (let i = 0; i < 1000; i++) s.g.emit('step', 0, 0);
    expect(s.g.events.length).toBeLessThanOrEqual(240);
  });
});

describe('the weight of a blow', () => {
  const g = arena().g;
  const feel = (): Feel => Object.assign(new Feel(), { live: true });
  const run = (f: Feel): number => {
    f.tick++;
    return f.step(g, 1 / 60);
  };
  it('stops for a fixed number of frames, never more than five', () => {
    for (const [ask, get] of [[2, 2], [FEEL.strike, 3], [FEEL.guardian, 4], [FEEL.kill, 4], [99, FEEL.maxStop]] as const) {
      const f = feel();
      f.stop(ask);
      let n = 0;
      while (run(f) === 0) n++;
      expect(n).toBe(get);
    }
    expect(FEEL.maxStop).toBeLessThanOrEqual(5);
  });
  it('leaves out a light stop right after another', () => {
    const f = feel();
    f.stop(3);
    while (run(f) === 0);
    f.stop(3);
    expect(f.stopped).toBe(false);
    f.stop(FEEL.kill);
    expect(f.stopped).toBe(true);
  });
  it('slows time for a fixed count and then lets go', () => {
    const f = feel();
    f.slow(10, 0.25);
    let slow = 0;
    for (let i = 0; i < 30; i++) if (run(f) < 1 / 60) slow++;
    expect(slow).toBe(10);
  });
  it('does nothing outside a frame of play', () => {
    const f = new Feel();
    f.stop(3);
    f.slow(10, 0.5);
    expect(f.stopped || f.slowed).toBe(false);
  });
  it('keeps the camera still for those who asked', () => {
    const f = feel();
    f.knock(1, 0, 4, 10);
    g.save.settings.reduceFlash = false;
    expect(f.offset(g).x).not.toBe(0);
    g.save.settings.reduceFlash = true;
    expect(f.offset(g)).toEqual({ x: 0, y: 0 });
    g.save.settings.reduceFlash = false;
  });
});

describe('the world is known', () => {
  it('every ground tile somebody can stand on has a material', () => {
    const unknown = new Set<string>();
    // (Walls, pits and painted backdrops are nobody's floor.)
    for (const m of maps.values()) {
      m.layers.ground.forEach((v, i) => {
        const t = m.collision[i];
        if (v > 0 && t !== TERRAIN.solid && t !== TERRAIN.pit && !knownGround(m.palette[v - 1]!)) unknown.add(m.palette[v - 1]!);
      });
    }
    expect([...unknown]).toEqual([]);
  });
  it('every screen of the overworld has a region, and many are told apart', () => {
    const s = sim(maps, 'overworld', 'start');
    const m = maps.get('overworld')!;
    const seen = new Set<string>();
    for (let y = 4; y < m.height; y += 9) for (let x = 5; x < m.width; x += 10) seen.add(regionAtTile(s.g, x, y));
    for (const r of seen) expect(REGION_IDS as readonly string[]).toContain(r);
    expect(seen.size).toBeGreaterThanOrEqual(7);
  });
});
