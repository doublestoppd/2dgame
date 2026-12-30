// D07 Shattered Fortress: loads, every room can be entered, the critical
// path works with the real mechanics, both bosses behave, nothing re-grants.

import { describe, expect, it } from 'vitest';
import { TILE } from '../src/core/config';
import type { GameMap } from '../src/core/mapFormat';
import { isDungeonComplete, relicCount } from '../src/core/progression';
import '../src/game/bosses/d07_rift_knight';
import '../src/game/bosses/d07_severed_titan';
import { DUNGEONS, ENEMIES } from '../src/game/data';
import type { Actor, Hit } from '../src/game/types';
import { shippedMaps, sim, takeTablet, type Sim } from './helpers';

const FLOORS = ['d07_f1', 'd07_f2', 'd07_f3'];
const maps = shippedMaps();
type Dir = 'up' | 'down' | 'left' | 'right';
const MELEE: Hit = { dmg: 5, kx: 0, ky: 0, spell: null, kind: 'melee' };

/** World tile of interior cell (rx, ry) of the room at grid cell (cx, cy). */
const at = (cx: number, cy: number, rx: number, ry: number): [number, number] => [cx * 10 + 1 + rx, cy * 9 + 1 + ry];
const tileOf = (w: Sim): [number, number] => [Math.floor((w.g.p.x + 5) / TILE), Math.floor((w.g.p.y + 4) / TILE)];
const keys = (w: Sim): number => w.g.save.keys.d07 ?? 0;

function put(w: Sim, pos: [number, number], facing: Dir = 'down'): void {
  w.place(pos[0], pos[1]);
  w.g.p.facing = facing;
  w.g.p.kx = w.g.p.ky = 0;
  w.g.p.inv = 0;
  w.step(2);
  // Let the camera finish sliding into the room (the game pauses meanwhile).
  for (let i = 0; i < 60 && w.g.slide; i++) w.step(1);
  w.place(pos[0], pos[1]);
  w.g.p.facing = facing;
  w.g.p.kx = w.g.p.ky = 0;
}
/** Lean on a block until it has slid to the given tile. */
function push(w: Sim, id: string, dir: { x: number; y: number }, to: [number, number]): void {
  const b = w.g.actor(id);
  if (!b) throw new Error(`no block ${id}`);
  for (let i = 0; i < 240 && !(Number(b.d.tx) === to[0] * TILE && Number(b.d.ty) === to[1] * TILE); i++) w.step(1, dir);
  w.step(20);
  expect([Math.round(b.x / TILE), Math.round(b.y / TILE)]).toEqual(to);
}
function use(w: Sim, pos: [number, number], facing: Dir): void {
  put(w, pos, facing);
  w.press('interact');
  w.skipText();
  w.step(2);
}
function cast(w: Sim, spell: string, pos: [number, number], facing: Dir): void {
  put(w, pos, facing);
  w.g.save.spell = spell;
  w.g.p.cd = {};
  w.g.p.facing = facing;
  w.press('spell');
}
function actor(w: Sim, id: string): Actor {
  const a = w.g.actor(id);
  if (!a) throw new Error(`no actor ${id}`);
  return a;
}
function clearRoom(w: Sim): void {
  for (const a of w.g.actors) if (a.type === 'enemy' && !a.dead && a.room === w.g.room?.id) w.g.damage(a, 999);
}
function climb(w: Sim, spawnTile: [number, number], dir: -1 | 1, target: string): void {
  put(w, spawnTile, 'down');
  for (let i = 0; i < 200 && w.g.map.id !== target; i++) w.step(1, { x: 0, y: dir });
  w.step(30);
  expect(w.g.map.id).toBe(target);
}

describe('D07 Shattered Fortress', () => {
  it('ships three floors with the required contents', () => {
    let keyDoors = 0;
    let keyItems = 0;
    let rooms = 0;
    const items: string[] = [];
    for (const id of FLOORS) {
      const m = maps.get(id) as GameMap;
      expect(m, id).toBeDefined();
      expect(m.properties.dungeon).toBe('d07');
      for (const e of m.entities) {
        if (e.type === 'room') rooms++;
        if (e.type === 'door' && e.props.lock === 'key') keyDoors++;
        if ((e.type === 'chest' || e.type === 'pickup') && e.props.item === 'key') keyItems++;
        if (e.type === 'chest') {
          items.push(String(e.props.item));
          // Key items are never gated by Revelation.
          if (['key', 'bosskey', 'map', 'compass'].includes(String(e.props.item))) expect(e.props.hidden === true).toBe(false);
        }
        if (e.type === 'enemy') expect(ENEMIES[String(e.props.kind)], String(e.props.kind)).toBeDefined();
        // Nothing here may depend on the sibling spell.
        expect(JSON.stringify(e.props)).not.toMatch(/(rift|echo)"/);
      }
    }
    expect(keyDoors).toBe(6);
    expect(keyItems).toBe(keyDoors);
    expect(rooms).toBeGreaterThanOrEqual(18);
    expect(rooms).toBeLessThanOrEqual(26);
    for (const need of ['bosskey', 'map', 'compass', 'fragment', 'ring:nimble']) expect(items.filter((i) => i === need).length, need).toBe(1);
    const all = FLOORS.flatMap((id) => (maps.get(id) as GameMap).entities);
    expect(all.filter((e) => e.type === 'tablet').map((e) => e.props.spell)).toEqual(['blink']);
    expect(items.some((i) => i.startsWith('spell:'))).toBe(false);
    expect(all.filter((e) => e.type === 'boss' && e.props.dungeon === 'd07' && e.props.flag === 'd07.boss').length).toBe(1);
    expect(all.filter((e) => e.type === 'boss' && !e.props.dungeon).length).toBe(1);
    expect(all.filter((e) => e.type === 'relic' && e.props.dungeon === 'd07').length).toBe(1);
    expect(all.filter((e) => e.type === 'rest').length).toBe(1);
    // What is told here is told by things that stand about. (Which, and how: tests/things.test.ts.)
    expect(all.filter((e) => e.type === 'sign').map((e) => e.id).sort()).toEqual(['thing_d07_letters', 'thing_d07_names']);
    expect((maps.get('d07_f1') as GameMap).entities.some((e) => e.type === 'spawn' && e.id === 'entrance')).toBe(true);
  });

  it('every room of every floor can be entered', () => {
    for (const id of FLOORS) {
      const m = maps.get(id) as GameMap;
      const w = sim(maps, id, id === 'd07_f1' ? 'entrance' : id === 'd07_f2' ? 'down_a' : 'down_b');
      for (const r of m.entities.filter((e) => e.type === 'room')) {
        let spot: [number, number] | null = null;
        for (let y = r.y + 1; y < r.y + r.h - 1 && !spot; y++) {
          for (let x = r.x + 1; x < r.x + r.w - 1 && !spot; x++) {
            if (m.collision[y * m.width + x] === 0 && !m.entities.some((e) => e.type !== 'room' && e.x <= x && x < e.x + e.w && e.y <= y && y < e.y + e.h)) spot = [x, y];
          }
        }
        expect(spot, `${id} ${r.id}`).not.toBeNull();
        if (w.g.mode !== 'play') w.g.respawn();
        w.g.save.hp = 6;
        w.place(spot![0], spot![1]);
        w.step(60);
        w.skipText();
        expect(w.g.map.id).toBe(id);
      }
    }
  });

  it('blink crosses exactly two tiles of pit and never a wall or door', () => {
    const w = sim(maps, 'd07_f2', 'down_a');
    // Broken Bridge: two pit tiles between the entry strip and the platform.
    cast(w, 'blink', at(0, 0, 5, 6), 'up');
    expect(tileOf(w)).toEqual(at(0, 0, 5, 3));
    // Rampart Landing: the locked door north of the hub stops it.
    put(w, at(1, 2, 4, 1), 'up');
    cast(w, 'blink', at(1, 2, 4, 1), 'up');
    expect(tileOf(w)[1]).toBeGreaterThanOrEqual(at(1, 2, 4, 0)[1]);
    // Magma Span without power: the far platform is not there, nowhere to land.
    cast(w, 'blink', at(1, 0, 7, 3), 'right');
    expect(tileOf(w)).toEqual(at(1, 0, 7, 3));
  });

  it('critical path, bosses, relic and re-entry', () => {
    const w = sim(maps, 'd07_f1', 'entrance');
    const g = w.g;
    expect(g.dungeonId).toBe('d07');
    const safe = (): void => {
      g.save.hp = 6;
      expect(keys(w)).toBeGreaterThanOrEqual(0);
    };

    // ---- 1F: Barracks (shutters + key 1)
    put(w, at(0, 1, 4, 3));
    w.step(60);
    safe();
    expect(actor(w, 'r0_1_door_e').solid).toBe(true);
    clearRoom(w);
    w.step(5);
    expect(actor(w, 'r0_1_door_e').solid).toBe(false);
    use(w, at(0, 1, 6, 5), 'up');
    expect(keys(w)).toBe(1);

    // ---- Armory: push the block left, then down twice onto the plate (key 2)
    put(w, at(0, 0, 3, 3), 'left');
    expect(actor(w, 'f1_arm_gate').solid).toBe(true);
    push(w, 'r0_0_block_1', { x: -1, y: 0 }, at(0, 0, 1, 3));
    put(w, at(0, 0, 1, 2), 'down');
    push(w, 'r0_0_block_1', { x: 0, y: 1 }, at(0, 0, 1, 4));
    push(w, 'r0_0_block_1', { x: 0, y: 1 }, at(0, 0, 1, 5));
    expect(g.flag('t.f1_arm')).toBe(true);
    // (The door waits for the light to run to it from the plate.)
    w.step(45);
    expect(actor(w, 'f1_arm_gate').solid).toBe(false);
    use(w, at(0, 0, 4, 0), 'right');
    expect(keys(w)).toBe(2);

    // ---- Cinder Cellar: wand bolt across the slag hits the switch (map)
    put(w, at(0, 2, 3, 2), 'left');
    expect(actor(w, 'f1_cellar_gate').solid).toBe(true);
    g.p.cd = {};
    w.press('ranged');
    w.step(40);
    expect(g.flag('t.f1_sw')).toBe(true);
    expect(actor(w, 'f1_cellar_gate').solid).toBe(false);
    use(w, at(0, 2, 6, 6), 'up');
    expect(g.flag('dmap.d07')).toBe(true);

    // ---- Muster Hall: both key doors, east wing first (compass)
    safe();
    use(w, at(1, 1, 7, 3), 'right');
    expect(keys(w)).toBe(1);
    expect(actor(w, 'r1_1_door_e').solid).toBe(false);
    use(w, at(2, 0, 3, 2), 'up');
    expect(g.flag('compass.d07')).toBe(true);
    use(w, at(1, 1, 4, 0), 'up');
    expect(keys(w)).toBe(0);
    expect(actor(w, 'r1_1_door_n').solid).toBe(false);
    safe();
    climb(w, at(1, 0, 3, 1), -1, 'd07_f2');

    // ---- 2F: Counterweight Vault, Telekinesis pulls the weight onto the plate (key 3)
    expect(actor(w, 'f2_cw_gate').solid).toBe(true);
    cast(w, 'telekinesis', at(0, 2, 0, 5), 'right');
    w.step(60);
    expect(g.flag('t.f2_cw')).toBe(true);
    use(w, at(0, 2, 2, 1), 'up');
    expect(keys(w)).toBe(1);
    use(w, at(1, 2, 4, 0), 'up');
    expect(keys(w)).toBe(0);
    expect(actor(w, 'r1_2_door_n').solid).toBe(false);

    // ---- Knight's Hall: armoured except while it recovers from its slash
    put(w, at(1, 1, 4, 6), 'up');
    const knight = actor(w, 'rift_knight');
    w.step(60);
    safe();
    expect(g.boss).toBe(knight);
    expect(actor(w, 'r1_1_door_w').solid).toBe(true);
    const k0 = knight.hp;
    g.hitActor(knight, MELEE);
    g.hitActor(knight, { dmg: 4, kx: 0, ky: 0, spell: 'lightning', kind: 'spell' });
    expect(knight.hp).toBe(k0);
    let seenSlash = false;
    const stood = { x: g.p.x, y: g.p.y };
    for (let i = 0; i < 6000 && !knight.dead; i++) {
      w.step(1);
      g.save.hp = 6;
      if (g.mode !== 'play') throw new Error('died to the knight');
      if (knight.state === 'slash') seenSlash = true;
      if (knight.state === 'recover' && knight.inv <= 0) g.hitActor(knight, MELEE);
      // The fight is four openings long now: keep the hero where he stood, or the knockback of that many cuts walks him out of the room.
      g.p.x = stood.x;
      g.p.y = stood.y;
      g.p.kx = g.p.ky = 0;
    }
    expect(seenSlash).toBe(true);
    expect(knight.dead).toBe(true);
    expect(g.flag('d07.knight')).toBe(true);
    w.skipText();
    w.step(5);
    expect(actor(w, 'r1_1_door_w').solid).toBe(false);

    // ---- The tablet, then the Thin Place: the teaching gap
    expect(g.save.progress.spells).not.toContain('blink');
    takeTablet(w, 'blink');
    expect(g.save.progress.spells).toContain('blink');
    cast(w, 'blink', at(0, 1, 4, 3), 'up');
    expect(tileOf(w)).toEqual(at(0, 1, 4, 0));

    // ---- Broken Bridge: two 2-tile gaps (key 4)
    cast(w, 'blink', at(0, 0, 5, 6), 'up');
    expect(tileOf(w)).toEqual(at(0, 0, 5, 3));
    cast(w, 'blink', at(0, 0, 5, 0), 'left');
    expect(tileOf(w)).toEqual(at(0, 0, 2, 0));
    use(w, at(0, 0, 1, 0), 'left');
    expect(keys(w)).toBe(1);
    cast(w, 'blink', at(0, 0, 2, 1), 'right');
    expect(tileOf(w)).toEqual(at(0, 0, 5, 1));
    safe();

    // ---- Magma Span: barrier, lava, Lightning-powered platform (key 5)
    expect(g.actor('f2_barrier')).toBeDefined();
    cast(w, 'blink', at(1, 0, 0, 3), 'right');
    w.step(3);
    expect(g.actor('f2_barrier')).toBeUndefined();
    expect(g.flag('gone.d07_f2.f2_barrier')).toBe(true);
    cast(w, 'blink', at(1, 0, 3, 3), 'right');
    expect(tileOf(w)).toEqual(at(1, 0, 6, 3));
    cast(w, 'lightning', at(1, 0, 6, 1), 'right');
    w.step(2);
    expect(g.flag('t.f2_pa')).toBe(true);
    cast(w, 'blink', at(1, 0, 7, 3), 'right');
    expect(tileOf(w)).toEqual(at(1, 0, 10, 3));
    cast(w, 'blink', at(1, 0, 11, 3), 'right');
    expect(tileOf(w)).toEqual(at(1, 0, 14, 3));
    use(w, at(1, 0, 17, 3), 'down');
    expect(keys(w)).toBe(2);
    // The platform fades on its own, and the east conduit brings it back.
    put(w, at(1, 0, 16, 3), 'up');
    clearRoom(w);
    for (let i = 0; i < 420; i++) {
      w.step(1);
      g.save.hp = 6;
    }
    expect(g.flag('t.f2_pa')).toBe(false);
    cast(w, 'lightning', at(1, 0, 16, 3), 'up');
    w.step(2);
    expect(g.flag('t.f2_pb')).toBe(true);
    cast(w, 'blink', at(1, 0, 14, 3), 'left');
    expect(tileOf(w)).toEqual(at(1, 0, 11, 3));
    safe();

    // ---- Signal Room (optional key door): shortcut switch + hidden ring
    use(w, at(1, 0, 14, 6), 'down');
    expect(keys(w)).toBe(1);
    put(w, at(2, 1, 2, 3), 'right');
    clearRoom(w);
    g.p.cd = {};
    w.press('melee');
    w.step(5);
    expect(g.flag('d07.f2_short')).toBe(true);
    expect(actor(w, 'f2_ring').off).toBe(true);
    cast(w, 'revelation', at(2, 1, 6, 4), 'up');
    w.step(3);
    expect(actor(w, 'f2_ring').off).toBe(false);
    use(w, at(2, 1, 6, 4), 'up');
    expect(g.save.rings).toContain('nimble');
    put(w, at(2, 2, 4, 1), 'up');
    clearRoom(w);
    w.step(5);
    expect(actor(w, 'r2_2_door_n').solid).toBe(false);

    // ---- Upper Landing
    use(w, at(1, 0, 17, 3), 'right');
    expect(keys(w)).toBe(0);
    expect(actor(w, 'r1_0_door_e').solid).toBe(false);
    safe();
    climb(w, at(3, 0, 4, 1), -1, 'd07_f3');

    // ---- 3F: Collapsing Gallery, Gale wakes the lift, two blinks
    cast(w, 'blink', at(2, 3, 1, 3), 'right');
    expect(tileOf(w)).toEqual(at(2, 3, 1, 3));
    put(w, at(2, 3, 1, 3), 'right');
    clearRoom(w);
    cast(w, 'gale', at(2, 3, 1, 4), 'down');
    w.step(2);
    expect(g.flag('t.f3_ta')).toBe(true);
    cast(w, 'blink', at(2, 3, 1, 3), 'right');
    expect(tileOf(w)).toEqual(at(2, 3, 4, 3));
    cast(w, 'blink', tileOf(w), 'up');
    expect(tileOf(w)).toEqual(at(2, 3, 4, 0));
    cast(w, 'gale', at(2, 3, 4, 0), 'left');
    w.step(2);
    expect(g.flag('t.f3_tb')).toBe(true);
    safe();

    // ---- Ember Shrine: Blink over the lava, Flame both beacons
    put(w, at(2, 2, 3, 3), 'up');
    clearRoom(w);
    expect(actor(w, 'r2_2_door_w').solid).toBe(true);
    cast(w, 'flame', at(2, 2, 0, 3), 'up');
    cast(w, 'flame', at(2, 2, 1, 3), 'up');
    w.step(2);
    expect(g.flag('t.f3_beacons')).toBe(false);
    cast(w, 'blink', at(2, 2, 3, 3), 'up');
    expect(tileOf(w)).toEqual(at(2, 2, 3, 0));
    cast(w, 'flame', at(2, 2, 1, 0), 'left');
    expect(g.flag('t.f3_beacons')).toBe(false);
    cast(w, 'flame', at(2, 2, 6, 0), 'right');
    w.step(3);
    expect(g.flag('t.f3_beacons')).toBe(true);
    expect(actor(w, 'r2_2_door_w').solid).toBe(false);

    // ---- Hall of the Severed: shortcut switch + rest
    put(w, at(1, 2, 4, 4), 'right');
    expect(actor(w, 'r1_3_door_n').solid).toBe(true);
    g.p.cd = {};
    w.press('melee');
    w.step(5);
    expect(g.flag('d07.keep_gate')).toBe(true);
    expect(actor(w, 'r1_3_door_n').solid).toBe(false);
    g.save.hp = 3;
    use(w, at(1, 2, 2, 3), 'up');
    expect(g.save.hp).toBe(6);

    // ---- Blade Gallery: Frost the blade, Blink onto the ledge (key 6)
    put(w, at(0, 2, 4, 3), 'left');
    clearRoom(w);
    const blade = actor(w, 'f3_blade');
    cast(w, 'frost', at(0, 2, 4, 0), 'left');
    w.step(40);
    expect(blade.frozen).toBeGreaterThan(0);
    g.save.hp = 6;
    cast(w, 'blink', at(0, 2, 4, 0), 'left');
    expect(tileOf(w)).toEqual(at(0, 2, 1, 0));
    w.step(10);
    expect(g.save.hp).toBe(6);
    w.press('interact');
    w.skipText();
    expect(keys(w)).toBe(1);
    safe();
    use(w, at(0, 2, 4, 0), 'up');
    expect(keys(w)).toBe(0);
    expect(actor(w, 'r0_2_door_n').solid).toBe(false);

    // ---- Warden's Vault: gateway key
    put(w, at(0, 1, 3, 4), 'up');
    clearRoom(w);
    expect(actor(w, 'f3_vault_crusher').d.on).toBe(true);
    g.save.hp = 6;
    cast(w, 'blink', at(0, 1, 3, 4), 'up');
    expect(tileOf(w)).toEqual(at(0, 1, 3, 1));
    w.step(10);
    expect(g.save.hp).toBe(6);
    w.press('interact');
    w.skipText();
    expect(g.flag('bosskey.d07')).toBe(true);
    // Frost stills the crusher for the walk back.
    cast(w, 'frost', at(0, 1, 3, 1), 'down');
    w.step(5);
    expect(actor(w, 'f3_vault_crusher').frozen).toBeGreaterThan(0);
    safe();
    use(w, at(1, 2, 4, 0), 'up');
    expect(actor(w, 'r1_2_door_n').solid).toBe(false);

    // ---- Severed Titan
    put(w, at(1, 0, 4, 14), 'up');
    const titan = actor(w, 'severed_titan');
    for (let i = 0; i < 120 && titan.state !== 'idle'; i++) w.step(1);
    expect(g.boss).toBe(titan);
    expect(titan.state).toBe('idle');
    const t0 = titan.hp;
    // No damage from the front, from behind on foot, or from any older spell.
    g.hitActor(titan, MELEE);
    g.hitActor(titan, { dmg: 4, kx: 0, ky: 0, spell: 'lightning', kind: 'spell' });
    g.hitActor(titan, { dmg: 3, kx: 0, ky: 0, spell: 'flame', kind: 'spell' });
    g.p.x = titan.x + 8;
    g.p.y = titan.y - 14;
    g.hitActor(titan, MELEE);
    expect(titan.hp).toBe(t0);
    expect(titan.state).not.toBe('open');

    const relicsBefore = relicCount(DUNGEONS, g.save.progress);
    let openings = 0;
    let lowest = titan.hp;
    for (let round = 0; round < 60 && !titan.dead; round++) {
      // Wait until it is tracking the hero again, standing just in front of it.
      for (let i = 0; i < 900 && !titan.dead; i++) {
        g.save.hp = 6;
        g.p.x = titan.x + 8;
        g.p.y = titan.y + 26 + 6;
        g.p.kx = g.p.ky = 0;
        w.step(1);
        if (titan.state === 'idle' && titan.facing === 'down' && g.time >= Number(titan.d.seal)) break;
      }
      g.p.x = titan.x + 8;
      g.p.y = titan.y + 26 + 6;
      g.save.spell = 'blink';
      g.p.cd = {};
      g.p.facing = 'up';
      const before = titan.hp;
      w.press('spell');
      if (titan.state !== 'open') continue;
      openings++;
      expect(g.p.y).toBeLessThan(titan.y);
      for (let i = 0; i < 400 && titan.state === 'open' && !titan.dead; i++) {
        g.save.hp = 6;
        if (titan.inv <= 0 && i % 21 === 0) g.hitActor(titan, MELEE);
        w.step(1);
      }
      expect(titan.hp).toBeLessThan(before);
      // One opening never takes it past the next threshold.
      if (!titan.dead) expect(before - titan.hp).toBeLessThanOrEqual(20);
      lowest = Math.min(lowest, titan.hp);
    }
    expect(titan.dead).toBe(true);
    expect(openings).toBeGreaterThanOrEqual(3);
    expect(g.flag('d07.boss')).toBe(true);
    expect(g.flag('restored.d07')).toBe(false); // not before the stone is in the wand
    w.skipText();
    w.step(10);
    expect(isDungeonComplete(g.save.progress, 'd07')).toBe(false);
    put(w, at(1, 0, 0, 11));
    w.step(5);
    w.skipText();
    expect(g.flag('restored.d07')).toBe(true);
    expect(isDungeonComplete(g.save.progress, 'd07')).toBe(true);
    expect(relicCount(DUNGEONS, g.save.progress)).toBe(relicsBefore + 1);
    expect(keys(w)).toBe(0);

    // ---- Re-entry grants nothing twice
    const snap = JSON.stringify({ k: g.save.keys, r: g.save.rings, f: g.save.fragments, c: g.save.crowns, p: g.save.progress });
    g.enterMap('d07_f3', 'down_b');
    w.step(5);
    expect(g.actor('severed_titan')).toBeUndefined();
    expect(actor(w, 'r1_2_door_n').solid).toBe(false);
    expect(actor(w, 'r1_3_door_n').solid).toBe(false);
    expect(actor(w, 'f3_bosskey').frame).toBe(1);
    use(w, at(0, 1, 3, 1), 'up');
    use(w, at(0, 2, 0, 1), 'up');
    put(w, at(1, 0, 14, 13));
    w.step(30);
    w.skipText();
    g.enterMap('d07_f2', 'down_a');
    w.step(5);
    expect(g.actor('rift_knight')).toBeUndefined();
    expect(g.actor('f2_barrier')).toBeUndefined();
    expect(actor(w, 'tablet').state).toBe('spent');
    use(w, at(0, 2, 2, 1), 'up');
    use(w, at(1, 0, 17, 3), 'down');
    expect(actor(w, 'r1_2_door_n').solid).toBe(false);
    g.enterMap('d07_f1', 'entrance');
    w.step(5);
    use(w, at(0, 1, 6, 5), 'up');
    expect(actor(w, 'r1_1_door_n').solid).toBe(false);
    expect(JSON.stringify({ k: g.save.keys, r: g.save.rings, f: g.save.fragments, c: g.save.crowns, p: g.save.progress })).toBe(snap);
  });

  it('optional heart fragment needs Blink (Sundered Cell)', () => {
    const w = sim(maps, 'd07_f1', 'entrance');
    cast(w, 'blink', at(2, 1, 4, 3), 'right');
    expect(tileOf(w)).toEqual(at(2, 1, 7, 3));
    cast(w, 'blink', at(3, 1, 0, 3), 'right');
    expect(tileOf(w)).toEqual(at(3, 1, 3, 3));
    w.press('interact');
    w.skipText();
    expect(w.g.save.fragments).toBe(1);
    cast(w, 'blink', at(3, 1, 3, 3), 'left');
    expect(tileOf(w)).toEqual(at(3, 1, 0, 3));
  });

  it('boss AIs run for 30 s against a hero who stands still', () => {
    const cases: [string, string, string, [number, number]][] = [
      ['d07_f2', 'down_a', 'rift_knight', at(1, 1, 4, 5)],
      ['d07_f3', 'down_b', 'severed_titan', at(1, 0, 9, 9)],
    ];
    for (const [map, spawn, id, pos] of cases) {
      const w = sim(maps, map, spawn);
      const g = w.g;
      w.place(pos[0], pos[1]);
      const boss = actor(w, id);
      let low = g.save.hp;
      let died = false;
      for (let f = 0; f < 1800; f++) {
        w.step(1);
        low = Math.min(low, g.save.hp);
        if (g.mode !== 'play') {
          died = true;
          break;
        }
        if (f === 180) expect(g.save.hp, `${id} at 3 s`).toBeGreaterThan(0);
        if (f < 180) expect(died).toBe(false);
      }
      expect(boss.hp, id).toBe(boss.maxHp);
      expect(low < 6 || died, `${id} can hurt`).toBe(true);
    }
  });
});
