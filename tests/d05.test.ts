// D05 Buried Citadel: loading, room entry, a critical-path walkthrough that
// uses the real mechanics at every gate, boss behaviour and key counts.

import { describe, expect, it } from 'vitest';
import '../src/game/bosses/d05_arc_sentinel';
import { D05_CORE_FLAGS } from '../src/game/bosses/d05_living_engine';
import { TERRAIN, type GameMap } from '../src/core/mapFormat';
import { acquireSpell, hasSpell, isDungeonComplete, isRelicAvailable } from '../src/core/progression';
import type { Actor, Hit } from '../src/game/types';
import d05Scripts from '../src/content/scripts/d05.json';
import { shippedMaps, sim, takeTablet, type Sim } from './helpers';

const maps = shippedMaps();
const FLOORS = ['d05_f1', 'd05_f2'] as const;
const melee: Hit = { dmg: 4, kx: 0, ky: 0, spell: null, kind: 'melee' };
const zap: Hit = { dmg: 0, kx: 0, ky: 0, spell: 'lightning', kind: 'spell' };
type Dir = 'up' | 'down' | 'left' | 'right';

function start(mapId: string, spawn: string): Sim {
  const s = sim(maps, mapId, spawn);
  for (const sp of ['flame', 'frost', 'telekinesis', 'gale']) s.g.save.progress = acquireSpell(s.g.save.progress, sp);
  return s;
}
/** Interior cell (c, r) of the room at grid cell (cx, cy) -> tile coords. */
const cell = (cx: number, cy: number, c: number, r: number): [number, number] => [cx * 10 + 1 + c, cy * 9 + 1 + r];
function stand(s: Sim, t: [number, number], facing: Dir, settle = 30): void {
  s.g.save.hp = 6;
  s.place(t[0], t[1]);
  s.step(settle);
  s.g.save.hp = 6;
  s.place(t[0], t[1]);
  s.g.p.kx = s.g.p.ky = 0;
  s.g.p.facing = facing;
}
function use(s: Sim, t: [number, number], facing: Dir): void {
  stand(s, t, facing);
  s.press('interact');
  s.skipText();
}
function cast(s: Sim, spell: string, t: [number, number], facing: Dir, settle = 30): void {
  stand(s, t, facing, settle);
  s.g.save.spell = spell;
  s.g.p.cd = {};
  s.press('spell');
}
function clearRoom(s: Sim): void {
  for (const a of s.g.actors) if (a.type === 'enemy' && !a.dead && a.room === s.g.room?.id) s.g.damage(a, 99);
  s.g.shots = [];
}
const actor = (s: Sim, id: string): Actor => {
  const a = s.g.actor(id);
  if (!a) throw new Error(`no actor ${id}`);
  return a;
};
const keys = (s: Sim): number => s.g.save.keys.d05 ?? 0;

describe('d05 Buried Citadel', () => {
  it('has both floors, and every room can be entered', () => {
    let rooms = 0;
    for (const id of FLOORS) {
      const map = maps.get(id) as GameMap;
      expect(map, id).toBeDefined();
      const s = start(id, id === 'd05_f1' ? 'entrance' : 'f2_lift');
      for (const r of map.entities.filter((e) => e.type === 'room')) {
        let spot: [number, number] | null = null;
        for (let y = r.y + 1; y < r.y + r.h - 1 && !spot; y++) {
          for (let x = r.x + 1; x < r.x + r.w - 1 && !spot; x++) {
            const free = map.collision[y * map.width + x] === TERRAIN.floor && !map.entities.some((e) => e.type !== 'room' && x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h);
            if (free) spot = [x, y];
          }
        }
        expect(spot, `${id} ${r.id} has floor`).not.toBeNull();
        s.g.save.hp = 6;
        s.place(spot![0], spot![1]);
        s.step(60);
        expect(s.g.room?.id, `${id} ${r.id}`).toBe(r.id);
        expect(String(r.props.name ?? '')).not.toBe('');
        rooms++;
      }
    }
    expect(rooms).toBe(22);
  });

  it('has as many key doors as small keys, and all the required items', () => {
    const ents = FLOORS.flatMap((id) => (maps.get(id) as GameMap).entities);
    const doors = ents.filter((e) => e.type === 'door' && e.props.lock === 'key').length;
    const smallKeys = ents.filter((e) => (e.type === 'chest' || e.type === 'pickup') && e.props.item === 'key').length;
    expect(doors).toBe(5);
    expect(smallKeys).toBe(doors);
    const items = ents.filter((e) => e.type === 'chest').map((e) => String(e.props.item));
    for (const need of ['map', 'compass', 'bosskey', 'fragment', 'ring:vigor']) expect(items.filter((i) => i === need).length, need).toBe(1);
    expect(ents.filter((e) => e.type === 'door' && e.props.lock === 'boss').length).toBe(1);
    expect(ents.filter((e) => e.type === 'tablet').map((e) => e.props.spell)).toEqual(['lightning']);
    expect(items.some((i) => i.startsWith('spell:'))).toBe(false);
    expect(ents.filter((e) => e.type === 'rest').length).toBe(1);
    expect(ents.filter((e) => e.type === 'relic' && e.props.dungeon === 'd05').length).toBe(1);
    // What is told here is told by things that stand about. (Which, and how: tests/things.test.ts.)
    expect(ents.filter((e) => e.type === 'sign').map((e) => e.id).sort()).toEqual(['thing_d05_bags', 'thing_d05_switch']);
    // Nothing needs the sibling spell or a later one.
    for (const e of ents) {
      expect(e.props.hidden === true, e.id).toBe(false);
      if (e.type === 'obstacle') expect(['flame', 'frost', 'telekinesis', 'gale', 'lightning']).toContain(e.props.weak);
    }
  });

  it('is connected on foot: every chest, door, relay and room can be walked to', () => {
    const blockers = new Set(['chest', 'sign', 'conduit', 'turbine', 'rest', 'block', 'torch', 'switch', 'npc']);
    for (const id of FLOORS) {
      const map = maps.get(id) as GameMap;
      const ents = map.entities;
      const covers = (e: { x: number; y: number; w: number; h: number }, x: number, y: number): boolean => x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h;
      const walk = (x: number, y: number): boolean => {
        if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
        const k = map.collision[y * map.width + x];
        const ground = k === TERRAIN.floor || k === TERRAIN.shallow || k === TERRAIN.ice || k === TERRAIN.current || ents.some((e) => e.type === 'patch' && covers(e, x, y));
        return ground && !ents.some((e) => blockers.has(e.type) && covers(e, x, y));
      };
      const sp = ents.find((e) => e.type === 'spawn' && e.id === (id === 'd05_f1' ? 'entrance' : 'f2_lift'))!;
      const seen = new Set<number>([sp.y * map.width + sp.x]);
      const queue: [number, number][] = [[sp.x, sp.y]];
      while (queue.length > 0) {
        const [x, y] = queue.pop()!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const i = (y + dy) * map.width + x + dx;
          if (seen.has(i) || !walk(x + dx, y + dy)) continue;
          seen.add(i);
          queue.push([x + dx, y + dy]);
        }
      }
      const at = (x: number, y: number): boolean => seen.has(y * map.width + x);
      for (const e of ents) {
        if (blockers.has(e.type)) expect(at(e.x + 1, e.y) || at(e.x - 1, e.y) || at(e.x, e.y + 1) || at(e.x, e.y - 1), `${id} ${e.id} can be reached`).toBe(true);
        else if (['door', 'relic', 'transition', 'boss', 'spawn', 'enemy', 'obstacle'].includes(e.type) || (e.type === 'plate' && e.props.flag !== 't.d05_cplate' && e.props.flag !== 't.d05_cw')) expect(at(e.x, e.y), `${id} ${e.id} can be reached`).toBe(true);
        // The Counterweight Room plate lies at the closed end of the block's slot: only the block reaches it, and the block can be walked to.
        else if (e.type === 'plate' && e.props.flag === 't.d05_cw') expect(ents.some((b) => b.type === 'block' && b.y === e.y && b.x === e.x + 1 && at(b.x + 1, b.y)), `${id} ${e.id} has its block beside it`).toBe(true);
        else if (e.type === 'room') {
          let any = false;
          for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) any ||= at(x, y);
          expect(any, `${id} room ${e.id}`).toBe(true);
        }
      }
    }
  });

  it('only uses text the pixel font can draw', () => {
    const ok = /^[A-Za-z0-9 .,!?'\-:()/+]+$/;
    for (const id of FLOORS) {
      for (const e of (maps.get(id) as GameMap).entities) {
        for (const k of ['text', 'lockedText', 'name']) if (typeof e.props[k] === 'string' && e.props[k] !== '') expect(ok.test(String(e.props[k])), `${e.id}: ${String(e.props[k])}`).toBe(true);
      }
    }
    for (const steps of Object.values(d05Scripts)) {
      if (!Array.isArray(steps)) continue;
      for (const st of steps as unknown[][]) if (st[0] === 'say') expect(ok.test(String(st[2])), String(st[2])).toBe(true);
    }
  });

  it('can be played from the gate to the relic with the real mechanics', () => {
    const s = start('d05_f1', 'entrance');
    const g = s.g;
    let minKeys = 0;
    const track = (): void => {
      minKeys = Math.min(minKeys, keys(s));
    };
    expect(g.dungeonId).toBe('d05');

    // --- Counterweight Room: push the block onto the plate (real pushing).
    stand(s, cell(1, 2, 5, 5), 'left');
    clearRoom(s);
    expect(actor(s, 'r1_2_door_w').solid).toBe(true);
    for (let i = 0; i < 400 && !g.flag('t.d05_cw'); i++) s.step(1, { x: -1, y: 0 });
    expect(g.flag('t.d05_cw')).toBe(true);
    s.step(20);
    expect(g.flag('t.d05_cw')).toBe(true);
    // (The door waits for the light to run to it from the plate.)
    s.step(45);
    expect(actor(s, 'r1_2_door_w').solid).toBe(false);
    use(s, cell(0, 2, 2, 4), 'up');
    expect(keys(s)).toBe(1);

    // --- Guard Post: the shutter opens when the guards fall. Map Room.
    stand(s, cell(3, 2, 1, 3), 'right', 60);
    expect(actor(s, 'r3_2_door_e').solid).toBe(true);
    clearRoom(s);
    s.step(10);
    expect(actor(s, 'r3_2_door_e').solid).toBe(false);
    use(s, cell(4, 2, 5, 3), 'right');
    expect(keys(s)).toBe(2);
    use(s, cell(4, 2, 3, 2), 'up');
    expect(g.flags.has('dmap.d05')).toBe(true);

    // --- D1: Copper Hall north.
    stand(s, cell(2, 2, 4, 0), 'up');
    clearRoom(s);
    expect(actor(s, 'r2_2_door_n').solid).toBe(true);
    use(s, cell(2, 2, 4, 0), 'up');
    s.step(5);
    expect(actor(s, 'r2_2_door_n').solid).toBe(false);
    expect(keys(s)).toBe(1);
    track();

    // --- Turbine Gallery: Gale spins the turbine, the bridge appears.
    const gb = cell(2, 1, 2, 3);
    stand(s, cell(2, 1, 5, 1), 'right');
    clearRoom(s);
    expect(g.terrain(gb[0], gb[1])).toBe(TERRAIN.pit);
    cast(s, 'gale', cell(2, 1, 5, 1), 'right', 5);
    s.step(3);
    expect(g.flag('t.d05_tg')).toBe(true);
    expect(g.terrain(gb[0], gb[1])).toBe(TERRAIN.floor);
    expect(g.terrain(gb[0] + 1, gb[1])).toBe(TERRAIN.floor);

    // --- Frozen Works: Frost stops the crusher. D2.
    stand(s, cell(1, 1, 4, 3), 'up');
    clearRoom(s);
    expect(actor(s, 'crusher_works').frozen).toBe(0);
    cast(s, 'frost', cell(1, 1, 4, 3), 'up', 5);
    s.step(25);
    expect(actor(s, 'crusher_works').frozen).toBeGreaterThan(0);
    s.place(...cell(1, 1, 4, 1));
    s.step(5);
    expect(g.save.hp).toBe(6);
    use(s, cell(1, 1, 4, 0), 'up');
    s.step(5);
    expect(actor(s, 'r1_1_door_n').solid).toBe(false);
    expect(keys(s)).toBe(0);
    track();

    // --- Coolant Sump: Frost makes a path over the current. Compass.
    const ice = cell(0, 1, 4, 3);
    cast(s, 'frost', cell(0, 1, 5, 3), 'left');
    s.step(25);
    expect(g.terrain(ice[0], ice[1])).toBe(TERRAIN.ice);
    expect(g.terrain(ice[0] - 1, ice[1])).toBe(TERRAIN.ice);
    use(s, cell(0, 1, 2, 3), 'left');
    expect(g.flags.has('compass.d05')).toBe(true);

    // --- Arc Sentinel: armoured until it vents.
    stand(s, cell(1, 0, 4, 5), 'up', 100);
    const mini = actor(s, 'arc_sentinel');
    expect(g.boss).toBe(mini);
    expect(mini.state).not.toBe('sleep');
    expect(actor(s, 'r1_0_door_e').solid).toBe(true);
    for (let round = 0; round < 12 && !mini.dead; round++) {
      // One vent is worth a quarter of its health at most: after that it braces until the vent is over.
      for (let i = 0; i < 240 && g.bossBraced(mini); i++) {
        g.save.hp = 6;
        s.step(1);
      }
      mini.inv = 0;
      const before = mini.hp;
      if (mini.state !== 'vent') {
        g.hitActor(mini, melee);
        g.hitActor(mini, { ...melee, kind: 'ranged' });
        expect(mini.hp).toBe(before);
      }
      for (let i = 0; i < 900 && mini.state !== 'vent'; i++) {
        g.save.hp = 6;
        s.step(1);
      }
      expect(mini.state).toBe('vent');
      for (let i = 0; i < 4 && mini.state === 'vent' && !mini.dead; i++) {
        mini.inv = 0;
        expect(g.hitActor(mini, melee)).toBe(true);
        s.step(20);
      }
      expect(mini.hp).toBeLessThan(before);
    }
    expect(mini.dead).toBe(true);
    expect(g.flag('d05.mini')).toBe(true);
    s.skipText();
    s.step(10);
    expect(actor(s, 'r1_0_door_e').solid).toBe(false);
    expect(hasSpell(g.save.progress, 'lightning')).toBe(false);
    takeTablet(s, 'lightning');
    expect(actor(s, 'r1_0_door_e').solid).toBe(false);

    // --- Silent Coil: the first relay.
    stand(s, cell(2, 0, 1, 2), 'up');
    expect(hasSpell(g.save.progress, 'lightning')).toBe(true);
    expect(actor(s, 'r2_0_door_e').solid).toBe(true);
    cast(s, 'lightning', cell(2, 0, 4, 1), 'right');
    s.step(3);
    expect(g.flag('t.d05_teach')).toBe(true);
    expect(actor(s, 'r2_0_door_e').solid).toBe(false);

    // --- Platform Shaft: dead platform, relay, barrier, fragment, ride down.
    expect(actor(s, 'r2_0_door_s').solid).toBe(true);
    stand(s, cell(3, 0, 5, 3), 'right');
    s.step(30, { x: 1, y: 0 });
    s.skipText();
    s.step(30);
    expect(g.map.id).toBe('d05_f1');
    cast(s, 'lightning', cell(3, 0, 5, 1), 'right');
    s.step(3);
    expect(g.flag('d05.lift')).toBe(true);
    expect(actor(s, 'r2_0_door_s').solid).toBe(false);
    cast(s, 'lightning', cell(3, 0, 4, 3), 'down');
    s.step(3);
    expect(g.flags.has('gone.d05_f1.barrier_battery')).toBe(true);
    use(s, cell(3, 0, 2, 6), 'left');
    expect(g.save.fragments).toBe(1);
    stand(s, cell(3, 0, 4, 3), 'right');
    for (let i = 0; i < 90 && g.map.id === 'd05_f1'; i++) s.step(1, { x: 1, y: 0 });
    // Still holding the same way on arrival must not carry you back up.
    s.step(60, { x: 1, y: 0 });
    expect(g.map.id).toBe('d05_f2');
    expect(g.save.spawn).toBe('f2_lift');

    // --- Platform Landing: copper shells need Lightning first.
    const shell = g.actors.find((a) => a.type === 'enemy' && a.props.kind === 'd05_shellback' && a.room === g.room?.id);
    expect(shell).toBeDefined();
    g.hitActor(shell!, melee);
    expect(shell!.hp).toBe(shell!.maxHp);
    g.hitActor(shell!, zap);
    shell!.inv = 0;
    g.hitActor(shell!, melee);
    expect(shell!.hp).toBeLessThan(shell!.maxHp);
    clearRoom(s);

    // --- Bridge Circuit: timed bridge. K3.
    const bb = cell(2, 1, 5, 3);
    stand(s, cell(2, 1, 7, 2), 'up');
    clearRoom(s);
    expect(g.terrain(bb[0], bb[1])).toBe(TERRAIN.pit);
    cast(s, 'lightning', cell(2, 1, 7, 2), 'up', 5);
    s.step(3);
    expect(g.flag('t.d05_br')).toBe(true);
    expect(g.terrain(bb[0], bb[1])).toBe(TERRAIN.floor);
    expect(g.terrain(bb[0] + 1, bb[1])).toBe(TERRAIN.floor);
    use(s, cell(2, 1, 1, 2), 'up');
    expect(keys(s)).toBe(1);
    s.step(6.5 * 60);
    expect(g.flag('t.d05_br')).toBe(false);
    expect(g.terrain(bb[0], bb[1])).toBe(TERRAIN.pit);

    // --- Regulator Room: Frost, then Lightning. K4.
    stand(s, cell(2, 2, 3, 1), 'left');
    clearRoom(s);
    expect(actor(s, 'gate_reg').solid).toBe(true);
    cast(s, 'lightning', cell(2, 2, 5, 1), 'right', 5);
    s.step(3);
    expect(g.flag('t.d05_regp')).toBe(true);
    expect(actor(s, 'gate_reg').solid).toBe(true);
    cast(s, 'frost', cell(2, 2, 3, 1), 'left', 5);
    s.step(25);
    expect(g.flag('t.d05_reg')).toBe(true);
    expect(actor(s, 'gate_reg').solid).toBe(false);
    s.place(...cell(2, 2, 4, 4));
    s.step(5);
    expect(g.flag('t.d05_regin')).toBe(true);
    use(s, cell(2, 2, 2, 5), 'left');
    expect(keys(s)).toBe(2);
    s.step(8 * 60);
    expect(actor(s, 'gate_reg').solid).toBe(false);

    // --- Main Bus: D3 and D4; the engine gate is still shut.
    stand(s, cell(1, 1, 0, 3), 'left');
    clearRoom(s);
    use(s, cell(1, 1, 0, 3), 'left');
    expect(keys(s)).toBe(1);
    track();
    use(s, cell(1, 1, 4, 6), 'down');
    expect(keys(s)).toBe(0);
    track();
    s.step(5);
    expect(actor(s, 'r1_1_door_w').solid).toBe(false);
    expect(actor(s, 'r1_1_door_s').solid).toBe(false);
    expect(actor(s, 'r1_1_door_n').solid).toBe(true);

    // --- Conductor Room: Telekinesis hurls the slug onto the plate.
    stand(s, cell(0, 1, 0, 5), 'right');
    clearRoom(s);
    expect(actor(s, 'gate_cond').solid).toBe(true);
    cast(s, 'lightning', cell(0, 1, 4, 0), 'right', 5);
    s.step(3);
    expect(g.flag('d05.bus_w')).toBe(false);
    cast(s, 'telekinesis', cell(0, 1, 0, 5), 'right', 5);
    s.step(60);
    expect(g.flag('t.d05_cplate')).toBe(true);
    expect(actor(s, 'gate_cond').solid).toBe(false);
    cast(s, 'lightning', cell(0, 1, 4, 0), 'right', 5);
    s.step(3);
    expect(g.flag('d05.bus_w')).toBe(true);

    // --- Twin Coil Cache (optional): two timed relays, real cooldown.
    cast(s, 'lightning', cell(0, 2, 4, 1), 'left');
    s.step(3);
    expect(g.flag('t.d05_ta')).toBe(true);
    expect(actor(s, 'gate_twin').solid).toBe(true);
    s.step(92);
    g.p.facing = 'right';
    expect(g.p.cd.lightning ?? 0).toBe(0);
    s.press('spell');
    s.step(3);
    expect(g.flag('t.d05_ta') && g.flag('t.d05_tb')).toBe(true);
    expect(actor(s, 'gate_twin').solid).toBe(false);
    s.place(...cell(0, 2, 4, 4));
    s.step(5);
    use(s, cell(0, 2, 3, 5), 'left');
    expect(g.save.rings).toContain('vigor');
    s.step(4 * 60);
    expect(g.flag('t.d05_ta')).toBe(false);
    expect(actor(s, 'gate_twin').solid).toBe(false);

    // --- Storm Turbine: Gale holds the span, the feeder locks it. K5.
    const sb = cell(1, 2, 4, 3);
    stand(s, cell(1, 2, 2, 1), 'left');
    clearRoom(s);
    expect(g.terrain(sb[0], sb[1])).toBe(TERRAIN.pit);
    cast(s, 'gale', cell(1, 2, 2, 1), 'left', 5);
    s.step(3);
    expect(g.flag('t.d05_st')).toBe(true);
    expect(g.terrain(sb[0], sb[1])).toBe(TERRAIN.floor);
    expect(g.terrain(sb[0], sb[1] + 1)).toBe(TERRAIN.floor);
    use(s, cell(1, 2, 2, 6), 'left');
    expect(keys(s)).toBe(1);
    cast(s, 'lightning', cell(1, 2, 5, 6), 'right', 5);
    s.step(3);
    expect(g.flag('d05.bus_s')).toBe(true);
    s.step(6 * 60);
    expect(g.flag('t.d05_st')).toBe(false);
    expect(g.terrain(sb[0], sb[1])).toBe(TERRAIN.floor);
    expect(actor(s, 'r1_1_door_n').solid).toBe(false);

    // --- Rest Junction: D5, rest. Vault: gateway key. Boss door.
    use(s, cell(1, 0, 0, 3), 'left');
    expect(keys(s)).toBe(0);
    track();
    g.save.hp = 2;
    s.place(...cell(1, 0, 6, 2));
    g.p.facing = 'up';
    s.press('interact');
    s.skipText();
    expect(g.save.hp).toBe(6);
    stand(s, cell(0, 0, 2, 4), 'up');
    clearRoom(s);
    expect(actor(s, 'r1_0_door_e').solid).toBe(true);
    use(s, cell(1, 0, 7, 3), 'right');
    expect(actor(s, 'r1_0_door_e').solid).toBe(true);
    use(s, cell(0, 0, 2, 4), 'up');
    expect(g.flags.has('bosskey.d05')).toBe(true);
    use(s, cell(1, 0, 7, 3), 'right');
    s.step(5);
    expect(actor(s, 'r1_0_door_e').solid).toBe(false);

    // --- Engine Core.
    stand(s, cell(2, 0, 1, 3), 'right', 100);
    const boss = actor(s, 'living_engine');
    expect(g.boss).toBe(boss);
    expect(boss.state).not.toBe('sleep');
    expect(isRelicAvailable(g.save.progress, 'd05')).toBe(false);
    const spots: [[number, number], Dir][] = [
      [cell(2, 0, 3, 1), 'up'],
      [cell(2, 0, 3, 5), 'down'],
      [cell(2, 0, 14, 1), 'up'],
      [cell(2, 0, 14, 5), 'down'],
    ];
    const immune = (): void => {
      const before = boss.hp;
      boss.inv = 0;
      g.hitActor(boss, melee);
      g.hitActor(boss, { ...melee, kind: 'ranged', dmg: 1 });
      g.hitActor(boss, { ...zap, dmg: 6 });
      for (const sp of ['flame', 'frost', 'telekinesis', 'gale']) g.hitActor(boss, { ...zap, dmg: 5, spell: sp });
      expect(boss.hp).toBe(before);
      boss.inv = 0;
    };
    for (let phase = 1; phase <= 3; phase++) {
      expect(boss.d.phase).toBe(phase);
      for (let i = 0; i < 300 && boss.state !== 'idle'; i++) {
        g.save.hp = 6;
        s.step(1);
      }
      immune();
      // One conduit too few is never enough.
      for (let n = 0; n <= phase; n++) {
        const [t, dir] = spots[n]!;
        if (n === phase) {
          for (let i = 0; i < 30; i++) {
            g.save.hp = 6;
            s.step(1);
          }
          expect(boss.state).not.toBe('open');
          expect(boss.state).not.toBe('overload');
          immune();
        }
        cast(s, 'lightning', t, dir, 2);
        expect(g.flag(D05_CORE_FLAGS[n]!), `core ${n + 1}`).toBe(true);
      }
      for (let i = 0; i < 400 && boss.state !== 'open'; i++) {
        g.save.hp = 6;
        s.step(1);
      }
      expect(boss.state).toBe('open');
      expect(D05_CORE_FLAGS.some((f) => g.flag(f))).toBe(false);
      const before = boss.hp;
      boss.inv = 0;
      g.hitActor(boss, melee);
      expect(boss.hp).toBe(before - 4);
      if (phase < 3) {
        // A single exposure can never take more than a third.
        boss.inv = 0;
        g.hitActor(boss, { ...melee, dmg: 100 });
        expect(boss.hp).toBe((48 * (3 - phase)) / 3);
        s.step(2);
        expect(boss.state).toBe('purge');
        immune();
      } else {
        for (let i = 0; i < 40 && !boss.dead; i++) {
          expect(boss.state).toBe('open');
          g.damage(boss, 4);
          s.step(5);
        }
      }
    }
    expect(boss.dead).toBe(true);
    s.skipText();
    expect(g.flag('d05.boss')).toBe(true);
    expect(g.flag('restored.d05')).toBe(false); // not before the stone is in the wand
    expect(isRelicAvailable(g.save.progress, 'd05')).toBe(true);
    expect(isDungeonComplete(g.save.progress, 'd05')).toBe(false);
    s.place(...cell(2, 0, 0, 1));
    s.step(10);
    s.skipText();
    expect(g.flag('restored.d05')).toBe(true);
    expect(isDungeonComplete(g.save.progress, 'd05')).toBe(true);
    expect(g.relics).toBe(1);
    expect(minKeys).toBe(0);
    expect(keys(s)).toBe(0);

    // --- Coming back grants nothing twice.
    const crowns = g.save.crowns;
    g.enterMap('d05_f2', 'f2_lift');
    s.step(5);
    expect(g.actor('living_engine')).toBeUndefined();
    expect(actor(s, 'chest_bosskey').frame).toBe(1);
    expect(actor(s, 'r1_0_door_e').solid).toBe(false);
    expect(actor(s, 'r1_1_door_n').solid).toBe(false);
    use(s, cell(2, 1, 1, 2), 'up');
    use(s, cell(2, 0, 16, 4), 'up');
    stand(s, cell(2, 0, 0, 1), 'up', 60);
    s.skipText();
    expect(g.boss).toBeNull();
    expect(keys(s)).toBe(0);
    expect(g.relics).toBe(1);
    g.enterMap('d05_f1', 'entrance');
    s.step(5);
    expect(g.actor('arc_sentinel')).toBeUndefined();
    expect(g.actor('barrier_battery')).toBeUndefined();
    expect(actor(s, 'tablet').state).toBe('spent');
    expect(actor(s, 'r2_2_door_n').solid).toBe(false);
    expect(actor(s, 'r1_1_door_n').solid).toBe(false);
    expect(actor(s, 'r2_0_door_s').solid).toBe(false);
    use(s, cell(0, 2, 2, 4), 'up');
    use(s, cell(3, 0, 2, 6), 'left');
    expect(keys(s)).toBe(0);
    expect(g.save.fragments).toBe(1);
    expect(g.save.crowns).toBe(crowns);
    expect(g.save.progress.spells.filter((x) => x === 'lightning').length).toBe(1);
    // The lift still runs.
    stand(s, cell(3, 0, 4, 3), 'right');
    for (let i = 0; i < 90 && g.map.id === 'd05_f1'; i++) s.step(1, { x: 1, y: 0 });
    // Still holding the same way on arrival must not carry you back up.
    s.step(60, { x: 1, y: 0 });
    expect(g.map.id).toBe('d05_f2');
  });

  it('bosses fight a player who stands still without errors or instant death', () => {
    for (const [mapId, spawn, at, id] of [
      ['d05_f1', 'entrance', cell(1, 0, 4, 5), 'arc_sentinel'],
      ['d05_f2', 'f2_lift', cell(2, 0, 1, 3), 'living_engine'],
    ] as const) {
      const s = start(mapId, spawn);
      const g = s.g;
      s.place(at[0], at[1]);
      s.step(180);
      expect(g.actor(id)?.state, id).not.toBe('sleep');
      expect(g.mode, id).toBe('play');
      expect(g.save.hp, id).toBeGreaterThan(0);
      let hurt = false;
      for (let i = 0; i < 27 * 60; i++) {
        s.step(1);
        if (g.save.hp < 6 || g.mode !== 'play') hurt = true;
      }
      expect(hurt, `${id} can hurt`).toBe(true);
      expect(g.actor(id)?.hp, id).toBe(g.actor(id)?.maxHp);
    }
  });
});
