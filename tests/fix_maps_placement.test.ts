// Placement rules found by playtesting: nothing hostile starts beside a way
// in, weight plates need the weight, and a closed gate is drawn in the room
// its puzzle is in.

import { describe, expect, it } from 'vitest';
import { SIM_DT, TILE } from '../src/core/config';
import type { GameMap, MapEntity } from '../src/core/mapFormat';
import { shippedMaps, sim } from './helpers';
import { SCRIPTS } from '../src/game/data';
import { about, byName, days } from './who';

const maps = shippedMaps();
const map = (id: string): GameMap => {
  const m = maps.get(id);
  if (!m) throw new Error(`missing map ${id} (run npm run build:maps)`);
  return m;
};
const ent = (m: GameMap, id: string): MapEntity => {
  const e = m.entities.find((o) => o.id === id);
  if (!e) throw new Error(`${m.id}: no entity ${id}`);
  return e;
};
const roomOf = (m: GameMap, x: number, y: number): MapEntity | undefined => m.entities.find((r) => r.type === 'room' && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
const cheb = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const SECOND = Math.round(1 / SIM_DT);

describe('D03 weight plates', () => {
  const PLATES: [string, string, string][] = [
    ['d03_f1', 'entrance', 'shed_plate'],
    ['d03_f1', 'entrance', 'hoist_plate'],
    ['d03_f2', 'up_a', 'span_plate'],
    ['d03_f2', 'up_a', 'stope_plate'],
  ];
  it.each(PLATES)('%s %s %s: the hero alone does not press it, a block does', (mapId, spawn, plateId) => {
    const plate = ent(map(mapId), plateId);
    expect(plate.props.blockOnly).toBe(true);
    expect(plate.props.latch).toBe(true);
    const flag = String(plate.props.flag);
    const s = sim(maps, mapId, spawn);
    s.place(plate.x, plate.y);
    s.step(20);
    expect(s.g.flag(flag), 'standing on the plate').toBe(false);
    s.place(plate.x + 1, plate.y);
    const block = s.g.actors.find((a) => a.type === 'block' && !a.off);
    if (!block) throw new Error('no block on the floor');
    block.x = plate.x * TILE;
    block.y = plate.y * TILE;
    s.step(3);
    expect(s.g.flag(flag), 'a block on the plate').toBe(true);
    // Latched: it stays down when the weight is taken off again.
    block.x += 3 * TILE;
    s.step(3);
    expect(s.g.flag(flag), 'latched').toBe(true);
  });
});

describe('D06 gates stand in the room they close', () => {
  const m = map('d06_f1');
  it.each([
    ['r2_2_door_e', 'Ossuary', 't.oss1,t.oss2'],
    ['r2_1_door_e', 'Bone Mill', 'd06.mill_gate'],
  ])('%s is on screen from the %s', (doorId, roomName, cond) => {
    const door = ent(m, doorId);
    expect(door.props.cond).toBe(cond);
    expect(roomOf(m, door.x, door.y)?.props.name).toBe(roomName);
    // And the same doorway has no second gate on its far side.
    expect(m.entities.filter((e) => e.type === 'door' && e.y === door.y && Math.abs(e.x - door.x) === 1)).toEqual([]);
  });
});

describe('no enemy starts beside a way in', () => {
  it.each(['Barnacle Hall', 'Rapids', 'Blade Gallery'])('D02 %s: every enemy is at least 3 tiles from each entry tile', (name) => {
    const m = map('d02_f1');
    const room = m.entities.find((r) => r.type === 'room' && r.props.name === name);
    if (!room) throw new Error(`no room ${name}`);
    const inRoom = (e: MapEntity): boolean => roomOf(m, e.x, e.y) === room;
    const W = m.width;
    // Entry tiles: the open cells in the middle of each wall of the room's ring, stepped one cell in.
    const entries: { x: number; y: number }[] = [];
    const midX = room.x + 5;
    const midY = room.y + 4;
    for (const [dx, dy, ix, iy] of [[room.x, midY, 1, 0], [room.x + room.w - 1, midY, -1, 0], [midX, room.y, 0, 1], [midX, room.y + room.h - 1, 0, -1]] as const) {
      if (m.collision[dy * W + dx] !== 1) entries.push({ x: dx + ix, y: dy + iy });
    }
    expect(entries.length).toBeGreaterThan(0);
    const foes = m.entities.filter((e) => e.type === 'enemy' && inRoom(e));
    expect(foes.length).toBeGreaterThan(0);
    for (const f of foes) for (const en of entries) expect(cheb(f, en), `${String(f.props.kind)} at ${f.x},${f.y} vs entry ${en.x},${en.y}`).toBeGreaterThanOrEqual(3);
  });

  it('D02 Rapids: the Reef Spitter is off the east landing and out of range of the east entry', () => {
    const m = map('d02_f1');
    const spitter = m.entities.find((e) => e.type === 'enemy' && e.props.kind === 'd02_spitter' && roomOf(m, e.x, e.y)?.props.name === 'Rapids');
    if (!spitter) throw new Error('no spitter in the Rapids');
    const room = roomOf(m, spitter.x, spitter.y)!;
    const eastEntry = { x: room.x + room.w - 2, y: room.y + 4 };
    expect(spitter.x).not.toBe(eastEntry.x);
    expect(Math.hypot(spitter.x - eastEntry.x, spitter.y - eastEntry.y) * TILE).toBeGreaterThan(80);
  });

  it('caves: no enemy starts within 3 tiles of the door spawn, and the counts are unchanged', () => {
    const counts: Record<string, number> = {};
    for (const [id, m] of maps) {
      if (!/^cave_\d\d$/.test(id)) continue;
      const door = ent(m, 'door');
      const foes = m.entities.filter((e) => e.type === 'enemy');
      counts[id] = foes.length;
      for (const f of foes) expect(cheb(f, door), `${id}: ${String(f.props.kind)} at ${f.x},${f.y}`).toBeGreaterThan(3);
    }
    expect(counts).toEqual({ cave_01: 3, cave_02: 2, cave_03: 2, cave_04: 3, cave_05: 3, cave_06: 2, cave_07: 3, cave_08: 3, cave_09: 4, cave_10: 4, cave_11: 2, cave_12: 3 });
  });

  const FRONTS = ['d01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08'];
  it.each(FRONTS)('overworld: the rift pack of %s keeps 4 tiles from the dungeon landing and out of the lane', (d) => {
    const m = map('overworld');
    const landing = ent(m, `from_${d}`);
    const pack = m.entities.filter((e) => e.type === 'enemy' && e.props.dimensional === d && e.id.startsWith(`${d}_rift_`));
    // (The tower's and the Citadel's are fewer: people camp in front of those.)
    if (d === 'd04' || d === 'd05') expect(pack.length).toBe(d === 'd04' ? 2 : 3);
    else expect(pack.length).toBeGreaterThanOrEqual(4);
    for (const e of pack) {
      expect(Math.hypot(e.x - landing.x, e.y - landing.y), `${e.id} at ${e.x},${e.y}`).toBeGreaterThan(4);
      expect(Math.abs(e.x - landing.x), `${e.id} in the lane`).toBeGreaterThanOrEqual(2);
      expect(m.collision[e.y * m.width + e.x]).toBe(0);
    }
    expect(new Set(pack.map((e) => `${e.x},${e.y}`)).size).toBe(pack.length);
  });

  it.each(['d01', 'd02'])('stepping out of %s and standing still for a second costs nothing', (d) => {
    const s = sim(maps, 'overworld', `from_${d}`);
    const hp = s.g.save.hp;
    s.step(SECOND + 6);
    expect(s.g.save.hp).toBe(hp);
  });
});

describe('outdoor villagers', () => {
  const m = map('overworld');
  const names = m.entities.filter((e) => e.type === 'npc').map((e) => String(e.props.name));
  it('the five renamed villagers', () => {
    for (const n of ['Greta', 'Robin', 'Farmer Hazel', 'Old Yarrow', 'Smith Ulla']) expect(names).toContain(n);
    for (const n of ['Marta', 'Corin', 'Farmer Wenna', 'Elder Yarrow', 'Forgemaster Ulla']) expect(names).not.toContain(n);
    // (One name, one person: whoever has it twice is somewhere else on another day.)
    for (const [name, of] of byName([m])) for (const day of days(of)) expect(about(of, day).length, `${name}, ${day.say}`).toBeLessThanOrEqual(1);
  });
  it('Old Yarrow gives the real way to the Mossy Hollow, and a post marks the far bank', () => {
    const yarrow = m.entities.find((e) => e.type === 'npc' && e.props.name === 'Old Yarrow');
    // While the seed is looked for he tells it, in the course of not telling it.
    const told = SCRIPTS[String(yarrow?.props.script)]!.filter((step) => step[0] === 'say').map((step) => String(step[2]));
    const way = told.filter((t) => /north road/.test(t));
    expect(way).toHaveLength(1);
    expect(way[0]).toMatch(/north road and go over the river\. Then it's west, and then south/);
    // (He may be asked before the hero can swim.)
    expect(told.join(' ')).not.toMatch(/swim/);
    expect(told.join(' ')).not.toContain('to the west of the village');
    expect(ent(m, 'sign_hollow_bank').props.text).toBe('West, then south: the Mossy Hollow.');
  });
});

describe('D01 Ember Walk', () => {
  it('the timed lamps burn as long as the Twin Braziers', () => {
    const m = map('d01_f1');
    const timers = (flag: string): unknown[] => m.entities.filter((e) => e.type === 'torch' && e.props.flag === flag).map((e) => e.props.timer);
    expect(timers('d01.ember').length).toBeGreaterThan(0);
    expect(new Set(timers('d01.ember'))).toEqual(new Set([5]));
    expect(new Set(timers('d01.braziers'))).toEqual(new Set([5]));
  });
});
