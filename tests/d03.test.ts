// D03 - Forgotten Mines: loads, every room can be entered, and the critical
// path works with the real mechanics (keys, plates, blocks, torches, spells,
// miniboss, boss, relic), including re-entry.

import { describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import type { GameMap } from '../src/core/mapFormat';
import { hasSpell, isDungeonComplete } from '../src/core/progression';
import '../src/game/bosses';
import type { Actor, Hit } from '../src/game/types';
import { shippedMaps, sim, takeTablet, type Sim } from './helpers';

const maps = shippedMaps();
const F1 = 'd03_f1';
const F2 = 'd03_f2';
const MELEE: Hit = { dmg: 2, kx: 0, ky: 0, spell: null, kind: 'melee' };
const TK: Hit = { dmg: 0, kx: 0, ky: 0, spell: 'telekinesis', kind: 'spell' };

/** Interior (col,row) of the room at grid cell (cx,cy) -> map tile. */
const cell = (cx: number, cy: number, c: number, r: number): [number, number] => [cx * 10 + 1 + c, cy * 9 + 1 + r];

function tools(s: Sim) {
  const g = s.g;
  const tile = (): [number, number] => [Math.floor((g.p.x + PLAYER.hitboxW / 2) / TILE), Math.floor((g.p.y + PLAYER.hitboxH / 2) / TILE)];
  const t = {
    tile,
    heal: (): void => {
      g.save.hp = 6;
    },
    /** Stand on a tile, facing a direction, and let the room settle. */
    stand(pos: [number, number], facing: 'up' | 'down' | 'left' | 'right' = 'down', frames = 30): void {
      s.place(pos[0], pos[1]);
      g.p.facing = facing;
      g.p.kx = g.p.ky = 0;
      s.step(frames);
      for (let i = 0; i < 60 && g.slide; i++) s.step(1);
      s.step(3);
      t.heal();
      s.place(pos[0], pos[1]);
      g.p.facing = facing;
      g.p.kx = g.p.ky = 0;
    },
    /** Defeat the ordinary enemies of the current room (they are all vulnerable). */
    clear(): void {
      for (const a of g.actors) if (a.type === 'enemy' && a.room === g.room?.id && !a.dead) g.kill(a);
      s.step(5);
      t.heal();
    },
    actor(id: string): Actor {
      const a = g.actor(id);
      if (!a) throw new Error(`no actor ${id}`);
      return a;
    },
    blockAt(pos: [number, number]): Actor | undefined {
      return g.actors.find((a) => a.type === 'block' && Math.round(a.x / TILE) === pos[0] && Math.round(a.y / TILE) === pos[1]);
    },
    cast(spell: string): void {
      g.save.spell = spell;
      g.p.cd = {};
      s.press('spell');
      s.step(45);
      s.skipText();
    },
    use(): void {
      s.press('interact');
      s.skipText();
      s.step(2);
    },
    walk(x: number, y: number, frames: number): void {
      s.step(frames, { x, y });
    },
    keys: (): number => g.save.keys.d03 ?? 0,
  };
  return t;
}

const roomsOf = (m: GameMap) => m.entities.filter((e) => e.type === 'room');

describe('D03 Forgotten Mines', () => {
  it('has both floors, 14-18 named rooms and the required contents', () => {
    const f1 = maps.get(F1)!;
    const f2 = maps.get(F2)!;
    expect(f1).toBeTruthy();
    expect(f2).toBeTruthy();
    const rooms = [...roomsOf(f1), ...roomsOf(f2)];
    expect(rooms.length).toBeGreaterThanOrEqual(14);
    expect(rooms.length).toBeLessThanOrEqual(18);
    expect(rooms.every((r) => String(r.props.name) !== '')).toBe(true);
    const all = [...f1.entities, ...f2.entities];
    const items = all.filter((e) => e.type === 'chest' || e.type === 'pickup').map((e) => String(e.props.item));
    for (const need of ['bosskey', 'map', 'compass', 'fragment', 'ring:stability']) expect(items).toContain(need);
    // (3) as many key doors as keys.
    const keyDoors = all.filter((e) => e.type === 'door' && e.props.lock === 'key').length;
    expect(keyDoors).toBe(4);
    expect(items.filter((i) => i === 'key').length).toBe(keyDoors);
    expect(all.filter((e) => e.type === 'door' && e.props.lock === 'boss').length).toBe(1);
    // What is told here is told by things that stand about. (Which, and how: tests/things.test.ts.)
    expect(all.filter((e) => e.type === 'sign').map((e) => e.id).sort()).toEqual(['beam_name', 'thing_d03_notice']);
    expect(all.filter((e) => e.type === 'rest').length).toBe(1);
    expect(all.some((e) => e.type === 'relic' && e.props.dungeon === 'd03')).toBe(true);
    expect(all.some((e) => e.type === 'tablet' && e.props.spell === 'telekinesis')).toBe(true);
    expect(all.some((e) => String(e.props.drop ?? '').startsWith('spell:'))).toBe(false);
    expect(f1.entities.some((e) => e.id === 'entrance' && e.type === 'spawn')).toBe(true);
    // Nothing here may lean on the sibling spell or a later one.
    for (const e of all) {
      expect(['gale', 'lightning', 'revelation', 'blink', 'echo']).not.toContain(String(e.props.weak ?? ''));
      expect(e.props.hidden === true).toBe(false);
      expect(['turbine', 'conduit', 'raft']).not.toContain(e.type);
    }
  });

  it('every room can be entered', () => {
    for (const id of [F1, F2]) {
      const s = sim(maps, id, id === F1 ? 'entrance' : 'up_a');
      const g = s.g;
      const m = maps.get(id)!;
      for (const r of roomsOf(m)) {
        let spot: [number, number] | null = null;
        for (let y = r.y + 1; y < r.y + r.h - 1 && !spot; y++) {
          for (let x = r.x + 1; x < r.x + r.w - 1 && !spot; x++) {
            const free = m.collision[y * m.width + x] === 0 && !m.entities.some((e) => e.type !== 'room' && x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h);
            if (free) spot = [x, y];
          }
        }
        expect(spot, `${id} ${r.id} has open floor`).not.toBeNull();
        g.save.hp = 6;
        s.place(spot![0], spot![1]);
        s.step(60);
        expect(g.map.id).toBe(id);
        expect(g.room?.id).toBe(r.id);
        expect(g.mode).toBe('play');
      }
    }
  });

  it('critical path: keys, puzzles, miniboss, spell, boss, relic, re-entry', () => {
    const s = sim(maps, F1, 'entrance');
    const g = s.g;
    const t = tools(s);
    expect(g.dungeonId).toBe('d03');
    expect(g.room?.name).toBe('The Adit');

    // ---- Cart Shed: push the block onto the plate, cross the plank, key 1.
    t.stand(cell(0, 2, 5, 6), 'up', 5);
    const plateTile = cell(0, 2, 5, 1);
    for (let i = 0; i < 400 && !t.blockAt(plateTile); i++) s.step(1, { x: 0, y: -1 });
    s.step(20);
    expect(t.blockAt(plateTile)).toBeTruthy();
    expect(g.flag('t.shed')).toBe(true);
    t.stand(cell(0, 2, 3, 3), 'left', 2);
    t.walk(-1, 0, 50);
    expect(t.tile()[0]).toBeLessThanOrEqual(cell(0, 2, 1, 3)[0]);
    expect(g.save.hp).toBe(6);
    g.p.facing = 'left';
    t.use();
    expect(t.keys()).toBe(1);

    // ---- D1: Sorting Floor north door.
    t.stand(cell(1, 2, 4, 0), 'up');
    t.clear();
    t.stand(cell(1, 2, 4, 0), 'up', 2);
    expect(t.actor('r1_2_door_n').solid).toBe(true);
    t.use();
    expect(t.keys()).toBe(0);
    expect(t.actor('r1_2_door_n').solid).toBe(false);

    // ---- Lamp Gallery: light three lamps with Flame, take the map.
    t.stand(cell(1, 1, 4, 5), 'up');
    t.clear();
    expect(g.room?.dark).toBe(true);
    expect(t.actor('r1_1_door_e').solid).toBe(true);
    for (const [c, r, f] of [[1, 0, 'left'], [6, 0, 'right'], [1, 6, 'left']] as const) {
      t.stand(cell(1, 1, c, r), f, 2);
      t.cast('flame');
    }
    expect(g.flag('t.torch_r1_1')).toBe(true);
    expect(t.actor('r1_1_door_e').solid).toBe(false);
    t.stand(cell(1, 1, 2, 3), 'left', 2);
    t.use();
    expect(g.flags.has('dmap.d03')).toBe(true);

    // ---- Ore Chute: shutter fight, key 2.
    t.stand(cell(2, 1, 6, 3), 'right', 60);
    expect(g.hostiles(g.room!.id)).toBeGreaterThan(0);
    expect(t.actor('r2_1_door_w').solid).toBe(true);
    t.clear();
    expect(t.actor('r2_1_door_w').solid).toBe(false);
    t.stand(cell(2, 1, 6, 3), 'right', 2);
    t.use();
    expect(t.keys()).toBe(1);

    // ---- D2 and the Burrowing Horror.
    t.stand(cell(1, 1, 4, 0), 'up', 5);
    t.clear();
    t.stand(cell(1, 1, 4, 0), 'up', 2);
    t.use();
    expect(t.keys()).toBe(0);
    expect(t.actor('r1_1_door_n').solid).toBe(false);
    expect(hasSpell(g.save.progress, 'telekinesis')).toBe(false);
    t.stand(cell(0, 0, 14, 5), 'up', 20);
    const worm = t.actor('burrower');
    expect(g.boss).toBe(worm);
    expect(worm.d.under).toBe(true);
    g.hitActor(worm, MELEE);
    expect(worm.hp).toBe(worm.maxHp);
    expect(t.actor('r0_0_door_s0').solid).toBe(true);
    for (let i = 0; i < 4000 && !worm.dead; i++) {
      s.step(1);
      t.heal();
      if (worm.state === 'up' && worm.inv <= 0) {
        expect(worm.d.under).toBe(false);
        g.hitActor(worm, MELEE);
      }
    }
    expect(worm.dead).toBe(true);
    s.skipText();
    s.step(5);
    expect(g.flags.has('d03.burrower')).toBe(true);
    expect(hasSpell(g.save.progress, 'telekinesis')).toBe(false);
    takeTablet(s, 'telekinesis');
    expect(hasSpell(g.save.progress, 'telekinesis')).toBe(true);
    expect(t.actor('r0_0_door_s0').solid).toBe(false);

    // ---- Hoist Room: shove the plug, pull the far block onto the plate.
    t.stand(cell(0, 1, 6, 2), 'down', 10);
    expect(t.blockAt(cell(0, 1, 6, 3))).toBeTruthy();
    t.cast('telekinesis');
    expect(t.blockAt(cell(0, 1, 6, 3))).toBeUndefined();
    expect(t.blockAt(cell(0, 1, 6, 6))).toBeTruthy();
    t.stand(cell(0, 1, 6, 4), 'left', 2);
    for (let i = 0; i < 3 && !g.flag('d03.hoist'); i++) t.cast('telekinesis');
    expect(t.blockAt(cell(0, 1, 5, 4))).toBeTruthy();
    expect(g.flags.has('d03.hoist')).toBe(true);
    t.stand(cell(0, 1, 4, 5), 'left', 2);
    t.walk(-1, 0, 60);
    expect(t.tile()).toEqual(cell(0, 1, 0, 5));
    expect(g.save.hp).toBe(6);
    t.walk(0, 1, 60);
    expect(g.map.id).toBe(F2);
    expect(g.save.spawn).toBe('up_a');

    // ---- Crystal Landing: compass, and yank the fragment over the pit.
    t.stand(cell(2, 2, 5, 5), 'right', 5);
    t.use();
    expect(g.flags.has('compass.d03')).toBe(true);
    t.stand(cell(2, 2, 2, 1), 'right', 2);
    t.cast('telekinesis');
    expect(g.save.fragments).toBe(1);

    // ---- Span Works: pull the block across the pit onto the plate, key 3.
    t.stand(cell(2, 3, 6, 0), 'down', 10);
    expect(g.flag('t.span')).toBe(false);
    for (let i = 0; i < 3 && !g.flag('t.span'); i++) t.cast('telekinesis');
    expect(g.flag('t.span'), JSON.stringify([g.room?.id, g.p.x, g.p.y, g.p.facing, g.mode, g.script.active, t.actor('span_block').x / 16, t.actor('span_block').y / 16])).toBe(true);
    t.stand(cell(2, 3, 3, 2), 'down', 2);
    t.walk(0, 1, 60);
    expect(t.tile()[1]).toBeGreaterThanOrEqual(cell(2, 3, 3, 5)[1]);
    expect(g.save.hp).toBe(6);
    t.stand(cell(2, 3, 1, 5), 'left', 2);
    t.use();
    expect(t.keys()).toBe(1);
    t.stand(cell(2, 3, 0, 3), 'left', 2);
    t.use();
    expect(t.keys()).toBe(0);
    expect(t.actor('r2_3_door_w').solid).toBe(false);

    // ---- Crystal Drift: platebacks shrug off the wand until Telekinesis.
    t.stand(cell(1, 3, 7, 3), 'left', 60);
    expect(t.actor('r1_3_door_w').solid).toBe(true);
    const plateback = g.actors.find((a) => a.props.kind === 'd03_plateback' && a.room === g.room?.id)!;
    g.hitActor(plateback, MELEE);
    expect(plateback.hp).toBe(plateback.maxHp);
    g.hitActor(plateback, TK);
    plateback.inv = 0;
    g.hitActor(plateback, MELEE);
    expect(plateback.hp).toBe(plateback.maxHp - 2);
    t.clear();
    expect(t.actor('r1_3_door_w').solid).toBe(false);

    // ---- Twin Bridges: one block, two plates. Bridge A -> key 4, bridge B -> on.
    t.stand(cell(0, 3, 7, 3), 'left', 10);
    t.clear();
    t.stand(cell(0, 3, 7, 3), 'left', 2);
    t.cast('telekinesis');
    expect(g.flag('t.twin_b')).toBe(true);
    expect(g.flag('t.twin_a')).toBe(false);
    t.stand(cell(0, 3, 0, 3), 'right', 2);
    t.cast('telekinesis');
    expect(g.flag('t.twin_a')).toBe(true);
    expect(g.flag('t.twin_b')).toBe(false);
    t.stand(cell(0, 3, 0, 2), 'up', 2);
    t.walk(0, -1, 60);
    expect(t.tile()).toEqual(cell(0, 3, 0, 0));
    expect(g.save.hp).toBe(6);
    g.p.facing = 'right';
    t.use();
    expect(t.keys()).toBe(1);
    t.stand(cell(0, 3, 7, 3), 'left', 2);
    t.cast('telekinesis');
    expect(g.flag('t.twin_b')).toBe(true);
    t.stand(cell(0, 3, 7, 2), 'up', 2);
    t.walk(0, -1, 60);
    expect(t.tile()).toEqual(cell(0, 3, 7, 0));
    expect(g.save.hp).toBe(6);

    // ---- Dark Stope: Flame (lamps + roots) combined with Telekinesis.
    t.stand(cell(0, 2, 4, 6), 'up', 10);
    t.clear();
    t.stand(cell(0, 2, 5, 6), 'right', 20);
    s.press('melee');
    s.step(10);
    expect(g.flags.has('d03.gate')).toBe(true);
    t.stand(cell(0, 2, 6, 4), 'left', 2);
    t.cast('telekinesis');
    expect(t.blockAt(cell(0, 2, 0, 4)), 'roots shield the block').toBeTruthy();
    t.stand(cell(0, 2, 3, 4), 'left', 2);
    t.cast('flame');
    expect(g.actor('stope_roots')).toBeUndefined();
    t.stand(cell(0, 2, 6, 4), 'left', 2);
    for (let i = 0; i < 3 && !g.flag('t.stope'); i++) t.cast('telekinesis');
    expect(g.flag('t.stope')).toBe(true);
    const span = cell(0, 2, 4, 1);
    expect(g.terrain(span[0], span[1])).not.toBe(0);
    t.stand(cell(0, 2, 1, 2), 'left', 2);
    t.cast('flame');
    t.stand(cell(0, 2, 6, 2), 'right', 2);
    t.cast('flame');
    expect(g.flag('t.torch_r0_2')).toBe(true);
    expect(g.terrain(span[0], span[1])).toBe(0);
    t.stand(cell(0, 2, 4, 2), 'up', 2);
    // Up to the door, and no longer: leaning on it would turn the key.
    t.walk(0, -1, 34);
    expect(t.tile()).toEqual(cell(0, 2, 4, 0));
    expect(g.save.hp).toBe(6);
    g.p.facing = 'up';
    t.use();
    expect(t.keys()).toBe(0);
    expect(t.actor('r0_2_door_n').solid).toBe(false);

    // ---- Assay Vault: the gateway key.
    t.stand(cell(0, 1, 3, 2), 'up', 10);
    t.clear();
    t.stand(cell(0, 1, 3, 2), 'up', 2);
    t.use();
    expect(g.flags.has('bosskey.d03')).toBe(true);

    // ---- Miners' Rest: gate open, rest, boss door.
    t.stand(cell(1, 2, 0, 3), 'left', 10);
    expect(t.actor('r1_2_door_w').solid).toBe(false);
    g.save.hp = 3;
    t.stand(cell(1, 2, 3, 4), 'up', 0);
    t.use();
    expect(g.save.hp).toBe(6);
    t.stand(cell(1, 2, 4, 0), 'up', 2);
    expect(t.actor('r1_2_door_n').solid).toBe(true);
    t.use();
    expect(t.actor('r1_2_door_n').solid).toBe(false);

    // ---- Crystal Colossus.
    t.stand(cell(1, 0, 9, 12), 'up', 100);
    const boss = t.actor('colossus');
    expect(g.boss).toBe(boss);
    expect(Number(boss.d.plates)).toBe(2);
    for (const hit of [MELEE, { ...MELEE, kind: 'ranged' as const, dmg: 1 }, { ...MELEE, kind: 'spell' as const, spell: 'flame', dmg: 3 }, { ...MELEE, kind: 'spell' as const, spell: 'frost', dmg: 1 }]) {
      boss.inv = 0;
      g.hitActor(boss, hit);
      expect(boss.hp).toBe(boss.maxHp);
    }
    // A real cast, facing it, tears one plate off.
    g.p.x = boss.x + boss.w / 2 - PLAYER.hitboxW / 2;
    g.p.y = boss.y + boss.h + 40;
    g.p.facing = 'up';
    g.save.spell = 'telekinesis';
    g.p.cd = {};
    s.press('spell');
    expect(Number(boss.d.plates)).toBe(1);
    expect(boss.hp).toBe(boss.maxHp);
    let cycles = 0;
    let maxPlates = 0;
    for (let i = 0; i < 20000 && !boss.dead; i++) {
      s.step(1);
      t.heal();
      if (g.mode !== 'play') break;
      const plates = Number(boss.d.plates);
      maxPlates = Math.max(maxPlates, plates);
      if (boss.state === 'core') {
        expect(plates).toBe(0);
        if (boss.inv <= 0) g.hitActor(boss, MELEE);
      } else if (plates > 0 && boss.state !== 'sleep' && i % 48 === 0) {
        const before = boss.hp;
        boss.inv = 0;
        g.hitActor(boss, MELEE);
        expect(boss.hp).toBe(before);
        g.hitActor(boss, TK);
        if (Number(boss.d.plates) === 0) cycles++;
      }
    }
    expect(boss.dead).toBe(true);
    expect(cycles).toBeGreaterThanOrEqual(2);
    expect(maxPlates).toBe(4);
    s.skipText();
    s.step(5);
    expect(g.flags.has('d03.boss')).toBe(true);
    expect(g.flags.has('restored.d03')).toBe(false); // not before the stone is in the wand
    expect(isDungeonComplete(g.save.progress, 'd03')).toBe(false);

    // ---- The relic.
    const relic = maps.get(F2)!.entities.find((e) => e.id === 'relic')!;
    s.place(relic.x, relic.y);
    s.step(5);
    s.skipText();
    s.step(5);
    expect(isDungeonComplete(g.save.progress, 'd03')).toBe(true);
    expect(g.flags.has('restored.d03')).toBe(true);
    expect(g.relics).toBe(1);
    expect(t.keys()).toBe(0);

    // ---- Re-entry grants nothing twice.
    const crowns = g.save.crowns;
    g.enterMap(F2, 'up_b');
    s.step(5);
    expect(g.room?.name).toBe("Miners' Rest");
    expect(g.actor('colossus')).toBeUndefined();
    expect(t.actor('bosskey_chest').frame).toBe(1);
    expect(t.actor('key3').frame).toBe(1);
    expect(t.actor('key4').frame).toBe(1);
    expect(g.actor('fragment')).toBeUndefined();
    expect(t.actor('r1_2_door_n').solid).toBe(false);
    expect(t.actor('r2_3_door_w').solid).toBe(false);
    t.stand(cell(0, 1, 3, 2), 'up', 10);
    t.clear();
    t.stand(cell(0, 1, 3, 2), 'up', 2);
    t.use();
    s.place(relic.x, relic.y);
    s.step(10);
    s.skipText();
    expect(g.relics).toBe(1);
    expect(g.save.fragments).toBe(1);
    expect(t.keys()).toBe(0);
    expect(g.save.crowns).toBe(crowns);

    // ---- Shortcut: stairs from the Rest, switch, freeze the Cut with Frost.
    t.stand(cell(1, 2, 6, 3), 'up', 2);
    t.walk(0, -1, 60);
    s.step(20);
    expect(g.map.id).toBe(F1);
    expect(g.room?.name).toBe('Flooded Cut');
    expect(g.actor('burrower')).toBeUndefined();
    t.stand(cell(2, 3, 6, 4), 'down', 20);
    s.press('melee');
    s.step(10);
    expect(g.flags.has('d03.shortcut')).toBe(true);
    t.stand(cell(2, 3, 5, 3), 'left', 2);
    t.walk(-1, 0, 40);
    expect(t.tile()[0]).toBe(cell(2, 3, 5, 3)[0]);
    g.p.facing = 'left';
    g.save.spell = 'frost';
    g.p.cd = {};
    s.press('spell');
    s.step(20);
    t.walk(-1, 0, 130);
    expect(g.room?.name).toBe('The Adit');
    expect(g.save.hp).toBe(6);

    // ---- Optional: Ring of Stability behind a heavy plug.
    t.stand(cell(2, 2, 2, 3), 'right', 10);
    t.clear();
    t.stand(cell(2, 2, 2, 3), 'right', 2);
    t.cast('telekinesis');
    expect(t.blockAt(cell(2, 2, 3, 3))).toBeUndefined();
    t.stand(cell(2, 2, 6, 2), 'up', 2);
    t.use();
    expect(g.save.rings).toContain('stability');
    expect(t.keys()).toBe(0);
  });

  it('heavy blocks ignore pushing, and the Burrow stays shut without the spell', () => {
    const s = sim(maps, F1, 'entrance');
    const g = s.g;
    const t = tools(s);
    t.stand(cell(0, 1, 6, 2), 'down', 2);
    t.walk(0, 1, 90);
    expect(t.blockAt(cell(0, 1, 6, 3))).toBeTruthy();
    expect(g.flags.has('d03.hoist')).toBe(false);
    const bridge = cell(0, 1, 2, 5);
    expect(g.terrain(bridge[0], bridge[1])).not.toBe(0);
  });

  it('both bosses fight fairly against a player who stands still', () => {
    for (const [map, spawn, pos, id] of [[F1, 'entrance', cell(0, 0, 14, 5), 'burrower'], [F2, 'up_a', cell(1, 0, 4, 14), 'colossus']] as const) {
      const s = sim(maps, map, spawn);
      const g = s.g;
      g.save.hp = 6;
      s.place(pos[0], pos[1]);
      let hurt = false;
      for (let f = 0; f < 1800; f++) {
        s.step(1);
        if (g.save.hp < 6 || g.mode !== 'play') hurt = true;
        if (f === 180) {
          expect(g.mode, `${id} after 3 s`).toBe('play');
          expect(g.save.hp).toBeGreaterThan(0);
          expect(g.boss?.id).toBe(id);
        }
      }
      expect(hurt, `${id} can hurt`).toBe(true);
    }
  });
});
