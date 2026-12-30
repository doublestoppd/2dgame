// Whispering Tower (d04): every floor loads, every room can be entered, the
// critical path works with the real mechanics (keys, switches, blocks, Gale
// on turbines / fog / rafts / thrown-back shots, Flame beacons, Frost blades),
// nothing is granted twice, and both bosses behave.

import { describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import { TERRAIN, type GameMap } from '../src/core/mapFormat';
import { hasSpell, isDungeonComplete } from '../src/core/progression';
import '../src/game/bosses/d04_storm_sentinel';
import '../src/game/bosses/d04_tempest_wyrm';
import { ENEMIES, SCRIPTS } from '../src/game/data';
import type { Actor, Hit } from '../src/game/types';
import { shippedMaps, sim, takeTablet, type Sim } from './helpers';

const FLOORS = ['d04_f1', 'd04_f2', 'd04_f3'] as const;
const maps = shippedMaps();
const floor = (id: string): GameMap => maps.get(id) as GameMap;

const MELEE: Hit = { dmg: 3, kx: 0, ky: 0, spell: null, kind: 'melee' };
const WAND: Hit = { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'ranged' };
const FLAME: Hit = { dmg: 3, kx: 0, ky: 0, spell: 'flame', kind: 'spell' };
const FROST: Hit = { dmg: 1, kx: 0, ky: 0, spell: 'frost', kind: 'spell' };
const DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } } as const;
type Dir = keyof typeof DIRS;
type Cell = readonly [number, number];

// Room grid cells (same as content-src/maps/d04.ts).
const F1 = { chart: [0, 0], vane: [1, 0], stair: [2, 0], gauge: [0, 1], storm: [1, 1], dock: [2, 1] } as const;
const F2 = { echo: [0, 0], sentinel: [1, 1], vault: [2, 1], bellows: [0, 2], landing: [1, 2], engine: [2, 2] } as const;
const F3 = { crown: [0, 0], eye: [2, 0], rime: [2, 1], nook: [0, 2], landing: [1, 2], loft: [2, 2] } as const;
/** Absolute tile of interior cell (rx, ry) of a room. */
const T = (cell: Cell, rx: number, ry: number): [number, number] => [cell[0] * 10 + 1 + rx, cell[1] * 9 + 1 + ry];

const actor = (w: Sim, id: string): Actor => {
  const a = w.g.actor(id);
  if (!a) throw new Error(`no actor ${id} on ${w.g.map.id}`);
  return a;
};
const ent = (w: Sim, id: string): { x: number; y: number } => {
  const e = w.g.map.entities.find((o) => o.id === id);
  if (!e) throw new Error(`no entity ${id} on ${w.g.map.id}`);
  return e;
};
const tileOf = (a: { x: number; y: number; w: number; h: number }): [number, number] => [Math.floor((a.x + a.w / 2) / TILE), Math.floor((a.y + a.h / 2) / TILE)];
const playerTile = (w: Sim): [number, number] => tileOf({ x: w.g.p.x, y: w.g.p.y, w: PLAYER.hitboxW, h: PLAYER.hitboxH });
const keys = (w: Sim): number => w.g.save.keys.d04 ?? 0;

/** Stand on a tile and turn to face a direction. */
function stand(w: Sim, at: readonly [number, number], dir: Dir): void {
  w.place(at[0], at[1]);
  w.step(1);
  for (let i = 0; i < 60 && w.g.slide; i++) w.step(1);
  w.place(at[0], at[1]);
  w.g.p.facing = dir;
  w.step(1);
}
/** Stand next to an entity (on the side given), face it and interact. */
function use(w: Sim, id: string, from: Dir): void {
  const e = ent(w, id);
  const d = DIRS[from];
  const face = ({ up: 'down', down: 'up', left: 'right', right: 'left' } as const)[from];
  stand(w, [e.x + d.x, e.y + d.y], face);
  w.press('interact');
  w.skipText();
}
/** Cast a spell for real from a tile, waiting out cooldowns first. */
function cast(w: Sim, spell: string, at: readonly [number, number], dir: Dir): void {
  w.g.save.spell = spell;
  w.step(80);
  stand(w, at, dir);
  w.press('spell');
  w.step(2);
}
/** Walk onto a transition tile and wait for the fade. */
function takeStairs(w: Sim, id: string, toMap: string): void {
  const e = ent(w, id);
  w.place(e.x, e.y);
  for (let i = 0; i < 80 && w.g.map.id !== toMap; i++) w.step(1);
  w.step(30);
  expect(w.g.map.id).toBe(toMap);
}
/** Kill every ordinary enemy of the room the player stands in. */
function clearRoom(w: Sim): void {
  const g = w.g;
  for (const a of g.actors) if (a.type === 'enemy' && a.room === g.room?.id && !a.dead) g.damage(a, 99);
  w.step(2);
}
/** Lean on a block until it has been pushed to the target tile. */
function push(w: Sim, blockId: string, from: readonly [number, number], dir: Dir, to: readonly [number, number]): void {
  const b = actor(w, blockId);
  stand(w, from, dir);
  for (let i = 0; i < 400; i++) {
    if (b.d.moving !== undefined && Math.round(Number(b.d.tx) / TILE) === to[0] && Math.round(Number(b.d.ty) / TILE) === to[1]) break;
    w.step(1, DIRS[dir]);
  }
  w.step(30);
  expect([Math.round(b.x / TILE), Math.round(b.y / TILE)]).toEqual([to[0], to[1]]);
}
function unlock(w: Sim, doorId: string, from: Dir): void {
  const before = keys(w);
  expect(actor(w, doorId).solid).toBe(true);
  use(w, doorId, from);
  w.step(2);
  expect(actor(w, doorId).solid).toBe(false);
  expect(keys(w)).toBe(before - 1);
  expect(keys(w)).toBeGreaterThanOrEqual(0);
}
const face = (w: Sim, a: Actor): Dir => {
  const dx = a.x + a.w / 2 - (w.g.p.x + PLAYER.hitboxW / 2);
  const dy = a.y + a.h / 2 - (w.g.p.y + PLAYER.hitboxH / 2);
  return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
};

/** The Storm Sentinel loop: wait for it to ram a wall, strike while it is dazed. */
function beatSentinel(w: Sim): void {
  const g = w.g;
  const boss = actor(w, 'd04_miniboss');
  stand(w, T(F2.sentinel, 4, 5), 'up');
  for (let i = 0; i < 120 && boss.state === 'sleep'; i++) w.step(1);
  expect(g.boss).toBe(boss);
  // Shielded: nothing gets through.
  for (const h of [MELEE, WAND, FLAME, FROST]) {
    boss.inv = 0;
    g.hitActor(boss, h);
    expect(boss.hp).toBe(boss.maxHp);
  }
  let dazes = 0;
  let last = '';
  for (let i = 0; i < 60 * 90 && !boss.dead; i++) {
    g.save.hp = 6;
    // (It may have rammed him out through the doorway: he walks back in.)
    if (g.room?.id !== boss.room) stand(w, T(F2.sentinel, 4, 5), 'up');
    if (boss.state === 'dazed' && last !== 'dazed') dazes++;
    last = boss.state;
    if (boss.state === 'dazed' && boss.inv <= 0) g.hitActor(boss, MELEE);
    else if (boss.state !== 'dazed' && i % 20 === 0) {
      const hp = boss.hp;
      boss.inv = 0;
      g.hitActor(boss, MELEE);
      expect(boss.hp).toBe(hp);
    }
    w.step(1);
  }
  expect(boss.dead).toBe(true);
  expect(dazes).toBeGreaterThanOrEqual(2);
  w.skipText();
  expect(g.flag('d04.sentinel')).toBe(true);
}

/** The Tempest Wyrm loop: Gale it while it hovers or dives, strike while grounded. */
function beatWyrm(w: Sim): { downs: number } {
  const g = w.g;
  const boss = actor(w, 'd04_boss');
  stand(w, T(F3.crown, 9, 9), 'up');
  for (let i = 0; i < 120 && boss.state === 'sleep'; i++) w.step(1);
  expect(g.boss).toBe(boss);
  // Without Gale: twelve seconds of every other attack do nothing at all.
  g.save.spell = 'flame';
  for (let i = 0; i < 60 * 12; i++) {
    g.save.hp = 6;
    if (i % 7 === 0) {
      boss.inv = 0;
      g.hitActor(boss, [MELEE, WAND, FLAME, FROST][(i / 7) % 4 | 0]!);
    }
    w.step(1);
    expect(boss.state).not.toBe('down');
    expect(boss.state).not.toBe('fall');
  }
  expect(boss.hp).toBe(boss.maxHp);
  // With Gale.
  g.save.spell = 'gale';
  let downs = 0;
  let last = '';
  for (let i = 0; i < 60 * 150 && !boss.dead; i++) {
    g.save.hp = 6;
    if (boss.state === 'down' && last !== 'down') downs++;
    last = boss.state;
    if (boss.state === 'aim' && (g.p.cd.gale ?? 0) <= 0) {
      g.p.facing = face(w, boss);
      w.press('spell');
      continue;
    }
    if (boss.state === 'down' && boss.inv <= 0) g.hitActor(boss, MELEE);
    else if (boss.state !== 'down' && i % 15 === 0) {
      const hp = boss.hp;
      boss.inv = 0;
      g.hitActor(boss, MELEE);
      expect(boss.hp).toBe(hp);
    }
    w.step(1);
  }
  expect(boss.dead).toBe(true);
  return { downs };
}

describe('d04 Whispering Tower', () => {
  it('ships three floors with the required contents', () => {
    const all = FLOORS.flatMap((id) => floor(id).entities.map((e) => ({ ...e, map: id })));
    for (const id of FLOORS) expect(floor(id).properties.dungeon).toBe('d04');
    const rooms = all.filter((e) => e.type === 'room');
    expect(rooms.length).toBeGreaterThanOrEqual(14);
    expect(rooms.length).toBeLessThanOrEqual(18);
    expect(rooms.every((r) => String(r.props.name) !== '')).toBe(true);
    const items = all.filter((e) => e.type === 'chest' || e.type === 'pickup').map((e) => String(e.props.item));
    const doors = all.filter((e) => e.type === 'door').map((e) => String(e.props.lock));
    // (3) as many key doors as keys.
    expect(doors.filter((l) => l === 'key').length).toBe(4);
    expect(items.filter((i) => i === 'key').length).toBe(4);
    expect(doors.filter((l) => l === 'boss').length).toBe(1);
    for (const want of ['bosskey', 'map', 'compass', 'fragment', 'ring:haste']) expect(items.filter((i) => i === want).length).toBe(1);
    expect(all.filter((e) => e.type === 'tablet').map((e) => e.props.spell)).toEqual(['gale']);
    expect(items.some((i) => i.startsWith('spell:'))).toBe(false);
    expect(all.filter((e) => e.type === 'rest').length).toBe(1);
    expect(all.filter((e) => e.type === 'relic' && e.props.dungeon === 'd04').length).toBe(1);
    // What is told here is told by things that stand about. (Which, and how: tests/things.test.ts.)
    expect(all.filter((e) => e.type === 'sign').map((e) => e.id).sort()).toEqual(['thing_d04_hat', 'thing_d04_pins', 'thing_d04_pipe']);
    const bosses = all.filter((e) => e.type === 'boss');
    expect(bosses.map((b) => b.props.boss).sort()).toEqual(['d04_storm_sentinel', 'd04_tempest_wyrm']);
    expect(bosses.find((b) => b.props.boss === 'd04_tempest_wyrm')?.props.dungeon).toBe('d04');
    expect(floor('d04_f1').entities.some((e) => e.type === 'spawn' && e.id === 'entrance')).toBe(true);
    expect(floor('d04_f1').entities.some((e) => e.type === 'transition' && e.props.targetMap === 'overworld' && e.props.targetSpawn === 'from_d04')).toBe(true);
    // Every enemy kind exists and is in the tier 2 range (three to seven blows of a Strike of 3.5); signs fit the font.
    for (const e of all.filter((o) => o.type === 'enemy')) {
      const def = ENEMIES[String(e.props.kind)];
      expect(def, String(e.props.kind)).toBeDefined();
      expect(Math.ceil(def!.hp / 3.5)).toBeGreaterThanOrEqual(3);
      expect(Math.ceil(def!.hp / 3.5)).toBeLessThanOrEqual(7);
      expect(def!.dmg).toBeLessThanOrEqual(2);
    }
    const texts = [...all.filter((e) => e.type === 'sign').map((e) => String(e.props.text)), ...['boss_down_d04', 'relic_d04'].flatMap((id) => (SCRIPTS[id] ?? []).filter((s) => s[0] === 'say').map((s) => String(s[2])))];
    expect(SCRIPTS.boss_down_d04).toBeDefined();
    expect(SCRIPTS.relic_d04).toBeDefined();
    for (const t of texts) expect(t).toMatch(/^[A-Za-z0-9 .,!?'\-:()/+]+$/);
    // Stairs pair up.
    for (const e of all.filter((o) => o.type === 'transition' && String(o.props.targetMap).startsWith('d04_'))) {
      expect(floor(String(e.props.targetMap)).entities.some((o) => o.type === 'spawn' && o.id === e.props.targetSpawn), `${e.map}/${e.id}`).toBe(true);
    }
  });

  it('lets the player stand in every room of every floor', () => {
    let visited = 0;
    for (const id of FLOORS) {
      const m = floor(id);
      const spawn = m.entities.find((e) => e.type === 'spawn')!;
      const w = sim(maps, id, spawn.id);
      for (const r of m.entities.filter((e) => e.type === 'room')) {
        let spot: [number, number] | null = null;
        for (let y = r.y + 1; y < r.y + r.h - 1 && !spot; y++) {
          for (let x = r.x + 1; x < r.x + r.w - 1 && !spot; x++) {
            const free = m.collision[y * m.width + x] === TERRAIN.floor && !m.entities.some((e) => e.type !== 'room' && x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h);
            if (free) spot = [x, y];
          }
        }
        expect(spot, `${id}/${r.id}`).not.toBeNull();
        w.g.save.hp = 6;
        w.place(spot![0], spot![1]);
        w.step(60);
        w.skipText();
        expect(w.g.room?.id, `${id}/${r.id}`).toBe(r.id);
        expect(w.g.flag(`vis.${id}.${r.id}`)).toBe(true);
        visited++;
      }
    }
    expect(visited).toBe(18);
  });

  it('can be played from the door to the Aetherstone', () => {
    const w = sim(maps, 'd04_f1', 'entrance');
    const g = w.g;
    // Tier 1 spells are guaranteed by now.
    g.grant('spell:flame');
    g.grant('spell:frost');
    expect(playerTile(w)).toEqual(T(F1.storm, 4, 6));
    expect(actor(w, 'r1_1_door_e').solid).toBe(true); // wind lock: needs the engine upstairs

    // --- f1: Gauge Room (combat) -> key 1
    stand(w, T(F1.gauge, 6, 3), 'left');
    w.step(50);
    expect(actor(w, 'r0_1_door_e').solid).toBe(true); // shutter while foes live
    clearRoom(w);
    w.step(5);
    expect(actor(w, 'r0_1_door_e').solid).toBe(false);
    use(w, 'd04_key1', 'right');
    expect(keys(w)).toBe(1);

    // --- f1: Vane Gallery (two blocks, two plates) -> Chart Room (map)
    stand(w, T(F1.vane, 4, 5), 'up');
    expect(actor(w, 'r1_0_door_w').solid).toBe(true);
    push(w, 'r1_0_block_1', T(F1.vane, 3, 4), 'up', T(F1.vane, 3, 1));
    push(w, 'r1_0_block_1', T(F1.vane, 4, 1), 'left', T(F1.vane, 1, 1));
    push(w, 'r1_0_block_2', T(F1.vane, 4, 4), 'up', T(F1.vane, 4, 1));
    push(w, 'r1_0_block_2', T(F1.vane, 3, 1), 'right', T(F1.vane, 6, 1));
    w.step(5);
    expect(g.flag('t.vane_a') && g.flag('t.vane_b')).toBe(true);
    expect(actor(w, 'r1_0_door_w').solid).toBe(false);
    use(w, 'd04_map', 'down');
    expect(g.flag('dmap.d04')).toBe(true);

    // --- door 1 -> Stairwell -> f2
    unlock(w, 'r1_0_door_e', 'left');
    takeStairs(w, 'to_f1_up', 'd04_f2');
    expect(playerTile(w)).toEqual(T(F2.landing, 2, 1));

    // --- f2: Bellows Hall. The far switch swaps the two bridges; shoot it with the wand.
    const [ax, ay] = T(F2.bellows, 2, 1);
    const [bx, by] = T(F2.bellows, 2, 5);
    stand(w, T(F2.bellows, 5, 3), 'left');
    clearRoom(w);
    expect(g.terrain(ax, ay)).toBe(TERRAIN.floor);
    expect(g.terrain(bx, by)).toBe(TERRAIN.pit);
    use(w, 'd04_compass', 'right');
    expect(g.flag('compass.d04')).toBe(true);
    stand(w, T(F2.bellows, 4, 1), 'left');
    w.press('ranged');
    w.step(40);
    expect(g.flag('t.bellows')).toBe(true);
    expect(g.terrain(ax, ay)).toBe(TERRAIN.pit);
    expect(g.terrain(bx, by)).toBe(TERRAIN.floor);
    use(w, 'd04_key2', 'right');
    expect(keys(w)).toBe(1);
    // Door 3 is in this room but sealed by fog until Gale is known.
    expect(g.actors.some((a) => a.type === 'obstacle' && !a.remove && tileOf(a).join() === T(F2.bellows, 4, 0).join())).toBe(true);

    // --- door 2 -> Sentinel's Round (miniboss) -> Vault (Gale)
    unlock(w, 'r1_2_door_n', 'down');
    expect(actor(w, 'r1_1_door_e').solid).toBe(true);
    beatSentinel(w);
    w.step(5);
    expect(actor(w, 'r1_1_door_e').solid).toBe(false);
    expect(hasSpell(g.save.progress, 'gale')).toBe(false);
    takeTablet(w, 'gale');
    expect(hasSpell(g.save.progress, 'gale')).toBe(true);
    // Teaching room: one gust clears the fog bank and turns the fan behind it.
    expect(actor(w, 'r2_1_door_s').solid).toBe(true);
    cast(w, 'gale', T(F2.vault, 6, 3), 'down');
    w.step(5);
    expect(g.flag('d04.vault_fan')).toBe(true);
    expect(actor(w, 'r2_1_door_s').solid).toBe(false);
    expect(g.actors.some((a) => a.type === 'obstacle' && !a.remove && tileOf(a).join() === T(F2.vault, 6, 4).join())).toBe(false);

    // --- f2: Squall Engine. Timed fan -> bridge -> the wind lock fan (permanent).
    const [ex, ey] = T(F2.engine, 2, 3);
    stand(w, T(F2.engine, 4, 0), 'down');
    clearRoom(w);
    expect(g.terrain(ex, ey)).toBe(TERRAIN.pit);
    expect(actor(w, 'r2_2_door_w').solid).toBe(true);
    // The wind lock fan cannot be reached from the near side of the pit.
    cast(w, 'gale', T(F2.engine, 4, 5), 'left');
    cast(w, 'gale', T(F2.engine, 4, 6), 'left');
    cast(w, 'gale', T(F2.engine, 4, 4), 'left');
    expect(g.flag('d04.windlock')).toBe(false);
    cast(w, 'gale', T(F2.engine, 4, 1), 'right');
    expect(g.flag('t.engine_fan')).toBe(true);
    expect(g.terrain(ex, ey)).toBe(TERRAIN.floor);
    // Run across for real: down the room and over the bridge.
    stand(w, T(F2.engine, 4, 3), 'left');
    w.step(70, DIRS.left);
    expect(playerTile(w)[0]).toBeLessThanOrEqual(T(F2.engine, 1, 3)[0]);
    w.step(60 * 5);
    expect(g.flag('t.engine_fan')).toBe(false);
    expect(g.terrain(ex, ey)).toBe(TERRAIN.pit);
    cast(w, 'gale', T(F2.engine, 0, 5), 'down');
    expect(g.flag('d04.windlock')).toBe(true);
    w.step(5);
    expect(g.terrain(ex, ey)).toBe(TERRAIN.floor);
    expect(actor(w, 'r2_2_door_w').solid).toBe(false);
    use(w, 'd04_crowns', 'right');

    // --- back down: the wind lock on f1 is open now. Windlass Dock by raft.
    takeStairs(w, 'to_f2_down', 'd04_f1');
    expect(actor(w, 'r1_1_door_e').solid).toBe(false);
    const raft = actor(w, 'd04_dock_raft');
    cast(w, 'gale', T(F1.dock, 2, 3), 'up');
    w.step(60);
    expect(tileOf(raft)).toEqual(T(F1.dock, 2, 1));
    expect(playerTile(w)).toEqual(T(F1.dock, 2, 1));
    use(w, 'd04_fragment', 'left');
    expect(g.save.fragments).toBe(1);
    cast(w, 'gale', T(F1.dock, 2, 1), 'down');
    w.step(60);
    expect(tileOf(raft)).toEqual(T(F1.dock, 2, 4));
    cast(w, 'gale', T(F1.dock, 2, 4), 'right');
    w.step(60);
    expect(tileOf(raft)).toEqual(T(F1.dock, 5, 4));
    expect(playerTile(w)).toEqual(T(F1.dock, 5, 4));
    expect(g.save.hp).toBe(6);
    w.step(20, DIRS.right);
    expect(playerTile(w)[0]).toBeGreaterThanOrEqual(T(F1.dock, 6, 4)[0]);
    use(w, 'd04_key3', 'left');
    expect(keys(w)).toBe(1);
    const [dx, dy] = T(F1.dock, 3, 6);
    expect(g.terrain(dx, dy)).toBe(TERRAIN.pit);
    cast(w, 'gale', T(F1.dock, 6, 0), 'right');
    expect(g.flag('d04.dock_bridge')).toBe(true);
    w.step(3);
    expect(g.terrain(dx, dy)).toBe(TERRAIN.floor);

    // --- f2 again: clear the fog, door 3, Crystal Gallery.
    takeStairs(w, 'to_f1_up', 'd04_f2');
    expect(actor(w, 'r2_2_door_w').solid).toBe(false); // the shortcut stays open
    cast(w, 'gale', T(F2.bellows, 4, 1), 'up');
    w.step(3);
    unlock(w, 'r0_2_door_n', 'down');
    // Stand in line with the far crystal and throw an Storm Eye's shot back at it.
    const [hx, hy] = T(F2.echo, 2, 10);
    expect(g.terrain(hx, hy)).toBe(TERRAIN.pit);
    stand(w, T(F2.echo, 5, 15), 'up');
    // The wand alone cannot reach it.
    w.press('ranged');
    w.step(60);
    expect(g.flag('d04.echo_bridge')).toBe(false);
    g.save.spell = 'gale';
    let thrown = 0;
    for (let i = 0; i < 60 * 40 && !g.flag('d04.echo_bridge'); i++) {
      g.save.hp = 6;
      w.place(...T(F2.echo, 5, 15));
      g.p.facing = 'up';
      const cx = g.p.x + PLAYER.hitboxW / 2;
      const cy = g.p.y + PLAYER.hitboxH / 2;
      const near = g.shots.some((s) => s.team === 'enemy' && Math.abs(s.x - cx) < 9 && cy - s.y > 12 && cy - s.y < 44);
      if (near && (g.p.cd.gale ?? 0) <= 0) {
        w.press('spell');
        thrown++;
      } else w.step(1);
    }
    expect(thrown).toBeGreaterThan(0);
    expect(g.flag('d04.echo_bridge')).toBe(true);
    w.step(3);
    expect(g.terrain(hx, hy)).toBe(TERRAIN.floor);
    stand(w, T(F2.echo, 1, 2), 'left');
    clearRoom(w);
    use(w, 'd04_key4', 'right');
    expect(keys(w)).toBe(1);

    // --- f3
    takeStairs(w, 'to_f2_up', 'd04_f3');
    expect(playerTile(w)).toEqual(T(F3.landing, 2, 1));
    clearRoom(w);

    // Optional: Weathervane Nook (fog, raft, Ring of Haste).
    cast(w, 'gale', T(F3.nook, 7, 3), 'left');
    const nraft = actor(w, 'd04_nook_raft');
    cast(w, 'gale', T(F3.nook, 5, 3), 'left');
    w.step(80);
    expect(tileOf(nraft)).toEqual(T(F3.nook, 1, 3));
    cast(w, 'gale', T(F3.nook, 1, 3), 'up');
    w.step(60);
    expect(tileOf(nraft)).toEqual(T(F3.nook, 1, 1));
    use(w, 'd04_ring', 'right');
    expect(g.save.rings).toContain('haste');
    cast(w, 'gale', T(F3.nook, 1, 1), 'down');
    w.step(90);
    cast(w, 'gale', T(F3.nook, 1, 6), 'right');
    w.step(90);
    expect(tileOf(nraft)).toEqual(T(F3.nook, 5, 6));
    expect(g.save.hp).toBe(6);

    // Beacon Loft: Gale the far fan (timed bridge), Flame all three beacons in time.
    const [lx, ly] = T(F3.loft, 1, 4);
    const [kx, ky] = T(F3.loft, 6, 4);
    stand(w, T(F3.loft, 3, 2), 'down');
    expect(g.terrain(lx, ly)).toBe(TERRAIN.pit);
    // The far beacon cannot be lit from the near side.
    const far = actor(w, 'r2_2_torch_3');
    expect(tileOf(far)).toEqual(T(F3.loft, 3, 6));
    for (const rx of [0, 1, 2, 3, 4, 5]) cast(w, 'flame', T(F3.loft, rx, 3), 'down');
    expect(far.d.lit).toBe(false);
    expect(actor(w, 'r2_2_torch_1').d.lit).toBe(false);
    cast(w, 'gale', T(F3.loft, 0, 3), 'down');
    expect(g.flag('t.loft_fan')).toBe(true);
    expect(g.terrain(lx, ly)).toBe(TERRAIN.floor);
    g.save.spell = 'flame';
    stand(w, T(F3.loft, 2, 6), 'right');
    w.press('spell');
    w.step(2);
    expect(g.flag('d04.beacons')).toBe(false);
    cast(w, 'flame', T(F3.loft, 1, 2), 'up');
    cast(w, 'flame', T(F3.loft, 6, 2), 'up');
    expect(g.flag('d04.beacons')).toBe(true);
    w.step(60 * 9); // beacons burn out, the bridge they raised stays
    expect(g.flag('d04.beacons')).toBe(true);
    expect(g.terrain(kx, ky)).toBe(TERRAIN.floor);
    expect(g.terrain(lx, ly)).toBe(TERRAIN.pit);
    use(w, 'd04_bosskey', 'left');
    expect(g.flag('bosskey.d04')).toBe(true);

    // Door 4 -> Rime Works: the blades cut until Frost stops them.
    unlock(w, 'r2_2_door_n', 'down');
    expect(keys(w)).toBe(0);
    stand(w, T(F3.rime, 4, 5), 'up');
    clearRoom(w);
    const blades = actor(w, 'd04_rime_blades');
    stand(w, T(F3.rime, 1, 4), 'up');
    w.step(55, DIRS.up);
    expect(g.save.hp).toBeLessThan(6); // the blades cut...
    expect(playerTile(w)[1]).toBeGreaterThanOrEqual(T(F3.rime, 1, 3)[1]); // ...and the shutter behind them holds
    stand(w, T(F3.rime, 1, 5), 'up');
    g.save.hp = 6;
    cast(w, 'frost', T(F3.rime, 1, 5), 'up');
    w.step(20);
    expect(blades.frozen).toBeGreaterThan(0);
    expect(g.save.hp).toBe(6);
    w.step(70, DIRS.up);
    expect(g.save.hp).toBe(6);
    expect(playerTile(w)[1]).toBeLessThan(T(F3.rime, 1, 3)[1]);
    expect(actor(w, 'r2_1_door_n').solid).toBe(true);
    cast(w, 'gale', T(F3.rime, 6, 1), 'right');
    expect(g.flag('d04.rime_gate')).toBe(true);
    w.step(3);
    expect(actor(w, 'r2_1_door_n').solid).toBe(false);

    // Eye of the Storm: rest, then the great door.
    g.save.hp = 3;
    use(w, 'd04_rest', 'down');
    expect(g.save.hp).toBe(6);
    expect(actor(w, 'r2_0_door_w').solid).toBe(true);
    use(w, 'r2_0_door_w', 'right');
    w.step(2);
    expect(actor(w, 'r2_0_door_w').solid).toBe(false);

    // --- Tempest Wyrm
    expect(g.save.progress.dungeons.d04?.bossDefeated ?? false).toBe(false);
    const { downs } = beatWyrm(w);
    expect(downs).toBeGreaterThanOrEqual(3);
    w.skipText();
    expect(g.flag('d04.boss')).toBe(true);
    expect(g.flag('restored.d04')).toBe(false); // not before the stone is in the wand
    expect(isDungeonComplete(g.save.progress, 'd04')).toBe(false);
    const relic = ent(w, 'd04_relic');
    w.place(relic.x, relic.y);
    w.step(5);
    w.skipText();
    expect(isDungeonComplete(g.save.progress, 'd04')).toBe(true);
    expect(g.flag('restored.d04')).toBe(true);
    const relics = g.relics;
    expect(relics).toBe(1);
    expect(keys(w)).toBe(0);

    // --- Re-entering grants nothing twice.
    g.enterMap('d04_f3', 'f3_down');
    w.step(5);
    expect(g.actor('d04_boss')).toBeUndefined();
    expect(actor(w, 'd04_bosskey').frame).toBe(1);
    use(w, 'd04_bosskey', 'left');
    use(w, 'd04_ring', 'right');
    expect(g.save.rings.filter((r) => r === 'haste').length).toBe(1);
    expect(actor(w, 'r2_2_door_n').solid).toBe(false);
    expect(actor(w, 'r2_0_door_w').solid).toBe(false);
    w.place(relic.x, relic.y);
    w.step(5);
    w.skipText();
    expect(g.relics).toBe(relics);
    g.enterMap('d04_f2', 'f2_down');
    w.step(5);
    expect(g.actor('d04_miniboss')).toBeUndefined();
    expect(actor(w, 'tablet').state).toBe('spent');
    use(w, 'd04_key2', 'right');
    use(w, 'd04_key4', 'right');
    expect(keys(w)).toBe(0);
    expect(actor(w, 'r1_2_door_n').solid).toBe(false);
    const [qx, qy] = T(F2.echo, 2, 10);
    expect(g.terrain(qx, qy)).toBe(TERRAIN.floor);
    g.enterMap('d04_f1', 'entrance');
    w.step(5);
    use(w, 'd04_key1', 'right');
    use(w, 'd04_key3', 'left');
    use(w, 'd04_fragment', 'left');
    expect(keys(w)).toBe(0);
    expect(g.save.fragments).toBe(1);
    expect(actor(w, 'r1_0_door_e').solid).toBe(false);
    expect(g.terrain(...T(F1.dock, 3, 6))).toBe(TERRAIN.floor);
  });

  it('has no walled-off rooms, treasure or mechanisms', () => {
    // Flood fill from each floor's first spawn with every door, fog bank and
    // bridge open; pits count as crossable only in the rooms that have a raft.
    const stuff = new Set(['chest', 'relic', 'boss', 'transition', 'turbine', 'torch', 'rest', 'sign', 'plate', 'spawn', 'mechanism']);
    for (const id of FLOORS) {
      const m = floor(id);
      const inside = (e: { x: number; y: number; w: number; h: number }, x: number, y: number): boolean => x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h;
      const rooms = m.entities.filter((e) => e.type === 'room');
      const rafts = m.entities.filter((e) => e.type === 'raft');
      const patches = m.entities.filter((e) => e.type === 'patch');
      const solid = m.entities.filter((e) => ['chest', 'turbine', 'torch', 'rest', 'sign', 'switch'].includes(e.type));
      const open = (x: number, y: number): boolean => {
        if (x < 0 || y < 0 || x >= m.width || y >= m.height) return false;
        if (solid.some((e) => inside(e, x, y))) return false;
        const k = m.collision[y * m.width + x];
        if (k === TERRAIN.floor || patches.some((e) => inside(e, x, y))) return true;
        const room = rooms.find((r) => inside(r, x, y));
        return k === TERRAIN.pit && !!room && rafts.some((r) => inside(room, r.x, r.y));
      };
      const spawn = m.entities.find((e) => e.type === 'spawn')!;
      const seen = new Set<number>([spawn.y * m.width + spawn.x]);
      const queue: [number, number][] = [[spawn.x, spawn.y]];
      while (queue.length > 0) {
        const [x, y] = queue.pop()!;
        for (const d of Object.values(DIRS)) {
          const nx = x + d.x;
          const ny = y + d.y;
          if (!open(nx, ny) || seen.has(ny * m.width + nx)) continue;
          seen.add(ny * m.width + nx);
          queue.push([nx, ny]);
        }
      }
      for (const e of m.entities.filter((o) => stuff.has(o.type))) {
        // (What is wider than a cell is looked at from any side of it.)
        const cells = Array.from({ length: e.w * e.h }, (_, i) => [e.x + (i % e.w), e.y + Math.floor(i / e.w)] as const);
        const near = cells.some(([cx, cy]) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([ox, oy]) => seen.has((cy + oy!) * m.width + cx + ox!)));
        expect(near, `${id}/${e.id} (${e.type})`).toBe(true);
      }
    }
  });

  it('Storm Sentinel fights fairly against a hero who stands still', () => {
    const w = sim(maps, 'd04_f2', 'f2_down');
    const g = w.g;
    stand(w, T(F2.sentinel, 4, 5), 'up');
    const boss = actor(w, 'd04_miniboss');
    const states = new Set<string>();
    let hurt = 0;
    for (let i = 0; i < 60 * 30; i++) {
      const hp = g.save.hp;
      w.step(1);
      states.add(boss.state);
      if (g.save.hp < hp) hurt += hp - g.save.hp;
      if (i === 180) expect(g.save.hp).toBeGreaterThan(0);
      if (g.save.hp <= 2) g.save.hp = 6;
      expect(g.mode).toBe('play');
    }
    expect(hurt).toBeGreaterThan(0);
    expect(boss.hp).toBe(boss.maxHp);
    for (const s of ['guard', 'aim', 'rush', 'dazed', 'charge']) expect(states.has(s), s).toBe(true);
  });

  it('Tempest Wyrm fights fairly against a hero who stands still', () => {
    const w = sim(maps, 'd04_f3', 'f3_down');
    const g = w.g;
    stand(w, T(F3.crown, 9, 9), 'up');
    const boss = actor(w, 'd04_boss');
    const states = new Set<string>();
    let hurt = 0;
    let worst = 0;
    for (let i = 0; i < 60 * 30; i++) {
      const hp = g.save.hp;
      w.step(1);
      states.add(boss.state);
      if (g.save.hp < hp) {
        hurt += hp - g.save.hp;
        worst = Math.max(worst, hp - g.save.hp);
      }
      if (i === 180) expect(g.save.hp).toBeGreaterThan(0);
      if (g.save.hp <= 2) g.save.hp = 6;
      expect(g.mode).toBe('play');
    }
    expect(hurt).toBeGreaterThan(0);
    expect(worst).toBeLessThanOrEqual(2);
    expect(boss.hp).toBe(boss.maxHp);
    for (const s of ['circle', 'swoop', 'aim', 'dive']) expect(states.has(s), s).toBe(true);
  });

  it('Tempest Wyrm escalates through three phases and its squalls can be thrown back', () => {
    const w = sim(maps, 'd04_f3', 'f3_down');
    const g = w.g;
    stand(w, T(F3.crown, 9, 9), 'up');
    const boss = actor(w, 'd04_boss');
    for (let i = 0; i < 120 && boss.state === 'sleep'; i++) w.step(1);
    // Phase 2: it spits squall bolts while circling.
    boss.hp = 26;
    let seen = false;
    for (let i = 0; i < 60 * 8 && !seen; i++) {
      g.save.hp = 6;
      w.step(1);
      seen = g.shots.some((s) => s.kind === 'd04_squall' && s.team === 'enemy');
    }
    expect(seen).toBe(true);
    // A bolt thrown back by Gale (now the player's) knocks it out of the sky.
    for (let i = 0; i < 60 * 4 && boss.state !== 'circle'; i++) w.step(1);
    g.shots = [];
    const s = g.shoot({ x: boss.x + boss.w / 2, y: boss.y + boss.h / 2, vx: 0, vy: 0, team: 'player', kind: 'd04_squall', dmg: 2, life: 1 });
    w.step(1);
    expect(s.dead).toBe(true);
    expect(boss.state).toBe('fall');
    expect(boss.hp).toBe(26);
    // Grounded: a huge blow cannot take more than the rest of this third.
    for (let i = 0; i < 60 && boss.state !== 'down'; i++) w.step(1);
    expect(boss.state).toBe('down');
    boss.inv = 0;
    g.hitActor(boss, { ...MELEE, dmg: 40 });
    expect(boss.hp).toBe(14);
    expect(boss.state).toBe('rise');
  });
});
