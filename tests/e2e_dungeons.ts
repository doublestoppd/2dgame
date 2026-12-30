// The critical path of each dungeon for the end-to-end run (tests/e2e_run.ts).
// Each recipe starts just inside the real entrance and ends on the first
// floor, ready to walk out of the real exit. Positions come from each
// dungeon's own walkthrough test; nothing is imported from those tests.
//
// Real in every recipe (button presses through the normal game code): every
// small key is taken from its chest and spent on its door, the spell is won
// from the miniboss or its chest, the gateway key opens the boss door, the
// rest point before it is used, both bosses are fought through their
// vulnerability loop, the relic is picked up, stairs and lifts are their real
// transitions, and the spells that open gates on the way are really cast.
// Between those points the hero is teleported and kept unhurt, and ordinary
// enemies are removed (see the header of tests/e2e_run.ts). Gates that the
// teleporting passes without solving are named where they are skipped.

import { expect } from 'vitest';
import { TILE } from '../src/core/config';
import { TERRAIN } from '../src/core/mapFormat';
import type { Actor } from '../src/game/types';
import type { Run } from './e2e_run';
import { selectSpell } from './helpers';

type Tile = readonly [number, number];
/** Interior cell (rx, ry) of the room at grid cell (cx, cy). */
const C = (cx: number, cy: number, rx: number, ry: number): Tile => [cx * 10 + 1 + rx, cy * 9 + 1 + ry];

/** Lean on a block from `from` until it lies on `to`, and wait for the light from the plate to reach its door. */
function shove(r: Run, id: string, from: Tile, dir: 'up' | 'down' | 'left' | 'right', to: Tile): void {
  const b = r.actor(id);
  const v = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } }[dir];
  r.go(from, dir, 2);
  for (let i = 0; i < 300 && !(Number(b.d.tx) === to[0] * TILE && Number(b.d.ty) === to[1] * TILE); i++) r.step(1, v);
  r.step(45);
  expect([Math.round(b.x / TILE), Math.round(b.y / TILE)]).toEqual(to);
}

// ---------------------------------------------------------------- d01
function d01(r: Run): void {
  // Fallen Stone: the block fills the passage; push it past the way north.
  shove(r, 'first_block', C(3, 5, 2, 3), 'right', C(3, 5, 5, 3));
  // Rain Court: the block onto the plate, and the door stands open.
  expect(r.actor('r3_4_door_w').solid).toBe(true);
  shove(r, 'rain_block', C(3, 4, 7, 3), 'left', C(3, 4, 4, 3));
  expect(r.actor('r3_4_door_w').solid).toBe(false);
  // Vestibule: strike the crystal with the wand.
  const vest = r.ent('vest_switch');
  r.go([vest.x + 1, vest.y], 'left', 30);
  r.s.press('melee');
  r.step(5);
  expect(r.g.flag('d01.vestibule')).toBe(true);
  expect(r.actor('r2_4_door_n').solid).toBe(false);
  // Great Hall: key A, door north.
  r.chest('chest_key_a');
  expect(r.keys()).toBe(1);
  r.at('key');
  r.unlock('r2_3_door_n');
  // Lantern Walk: a wand shot across the trench lays the bridge.
  const sw = r.ent('lantern_switch');
  r.go([sw.x - 3, sw.y], 'right', 30);
  r.s.press('ranged');
  r.step(40);
  expect(r.g.flag('d01.lantern_bridge')).toBe(true);
  // Warden's Court: the miniboss falls to the plain wand, and its tablet gives Flame.
  expect(r.has('flame')).toBe(false);
  r.fight('warden', { open: (b) => b.state !== 'sleep' });
  r.tablet('flame');
  expect(r.has('flame')).toBe(true);
  r.at('miniboss');
  // Kindling Cell: burn a root, light the lamp (door), burn the shortcut.
  r.castAt('flame', [42, 22], 'right');
  expect(r.g.actor('r4_2_roots_4')).toBeUndefined();
  const lamp = r.ent('kindle_torch');
  r.castAt('flame', [lamp.x, lamp.y + 1], 'up');
  expect(r.g.flag('d01.kindle')).toBe(true);
  r.castAt('flame', [45, 25], 'down');
  expect(r.g.actor('shortcut_roots')).toBeUndefined();
  // Spore Garden: key C. Great Hall: door west.
  r.chest('chest_key_c');
  r.unlock('r2_3_door_w');
  // Thorn Gallery: key B appears when the three thorncrawlers fall.
  r.go([18, 31], 'down', 20);
  expect(r.actor('chest_key_b').off).toBe(true);
  r.clear();
  expect(r.actor('chest_key_b').off).toBe(false);
  r.chest('chest_key_b');
  r.unlock('r1_3_door_n');
  expect(r.keys()).toBe(0);
  // Root Maze: burn a way in, strike the gate crystal.
  r.castAt('flame', [15, 24], 'up');
  r.castAt('flame', [14, 21], 'right');
  r.go([17, 21], 'up', 4);
  r.s.press('melee');
  r.step(5);
  expect(r.g.flag('d01.maze_gate')).toBe(true);
  // Twin Braziers: roots, block on plate, two timed lamps.
  r.castAt('flame', [7, 24], 'left');
  r.pushUntil([7, 24], 'left', 't.brazier_plate');
  r.castAt('flame', [1, 23], 'down');
  r.castAt('flame', [1, 21], 'up');
  expect(r.g.flag('d01.braziers')).toBe(true);
  // Canopy Vault: the gateway key appears when both husks fall.
  r.go([5, 16], 'down', 10);
  expect(r.actor('chest_bosskey').off).toBe(true);
  r.clear();
  r.chest('chest_bosskey');
  expect(r.g.flag('bosskey.d01')).toBe(true);
  // Rest, then the boss door.
  r.rest([r.ent('rest_fire').x, r.ent('rest_fire').y + 1], 'up');
  r.at('rest');
  r.unlock('r1_0_door_s1');
  // Hollow Bloom: only Flame burns its growth open; then the wand bites.
  // Two tiles below the flower: close enough for the fire to reach.
  const openings = r.fight('hollow_bloom', {
    home: [r.ent('hollow_bloom').x, r.ent('hollow_bloom').y + 2],
    wake: 120,
    open: (b) => Number(b.d.open ?? 0) > r.g.time,
    act: () => {
      if ((r.g.p.cd.flame ?? 0) <= 0) {
        r.g.p.facing = 'up';
        r.cast('flame');
      }
      r.step(1);
    },
  });
  expect(openings).toBeGreaterThanOrEqual(2);
  r.relic();
}


// ---------------------------------------------------------------- d02
function d02(r: Run): void {
  // Tide Gate: a bar across the only way in, and a bell with a rope on it.
  expect(r.actor('r2_3_door_n').solid).toBe(true);
  r.go([22, 31], 'up', 5);
  r.s.press('interact');
  r.step(60);
  expect(r.g.flag('d02.bell')).toBe(true);
  expect(r.actor('r2_3_door_n').solid).toBe(false);
  // Barnacle Hall: the shutter holds while foes live; key A.
  r.go(C(1, 2, 6, 3), 'left', 40);
  r.clear();
  r.chest('chest_key_a');
  expect(r.keys()).toBe(1);
  r.at('key');
  // Great Cistern: door east. Sluice Works: shoot the crystal.
  r.unlock('r2_2_door_e');
  r.go(C(3, 2, 2, 3), 'right', 20);
  // (Those who live here come between him and it: they go first.)
  r.clear();
  r.go(C(3, 2, 2, 3), 'right', 10);
  r.s.press('ranged');
  r.step(40);
  expect(r.g.flag('t.d02_sluice')).toBe(true);
  // Pump Room: key B (the pump moves the flood; the hero is put on the far bank).
  r.go(C(4, 2, 2, 1), 'up', 10);
  r.clear();
  r.s.press('melee');
  r.step(25);
  expect(r.g.flag('t.d02_pump')).toBe(true);
  r.chest('chest_key_b');
  // Door north and the Drowned Sentinel: armoured except while it recovers or casts.
  r.unlock('r2_2_door_n');
  expect(r.keys()).toBe(0);
  expect(r.has('frost')).toBe(false);
  r.fight('sentinel', { home: C(2, 1, 4, 5), open: (b) => b.state === 'recover' || b.state === 'cast' });
  r.tablet('frost');
  expect(r.has('frost')).toBe(true);
  r.at('miniboss');
  // Frozen Font: the current blocks; Frost bridges it; walk across for real.
  r.go(C(2, 0, 4, 3), 'right', 10);
  r.step(40, { x: 1, y: 0 });
  expect(r.tile()[0]).toBe(C(2, 0, 4, 3)[0]);
  r.castAt('frost', C(2, 0, 4, 3), 'right', 15);
  expect(r.g.terrain(...(C(2, 0, 5, 3) as [number, number]))).toBe(TERRAIN.ice);
  r.step(60, { x: 1, y: 0 });
  expect(r.tile()[0]).toBeGreaterThan(C(2, 0, 5, 3)[0]);
  // The saw in the way out: it stands still under frost, and he walks through.
  const saw = r.actor('font_blade');
  r.castAt('frost', C(2, 0, 6, 3), 'right', 5);
  expect(saw.frozen).toBeGreaterThan(0);
  r.step(45, { x: 1, y: 0 });
  expect(r.tile()[0]).toBeGreaterThan(C(2, 0, 7, 3)[0]);
  // Rapids: key C. Gateway Vault: the gateway key and the shortcut gate.
  r.go(C(3, 0, 5, 2), 'down', 5);
  r.clear();
  r.chest('chest_key_c');
  r.chest('chest_bosskey');
  expect(r.g.flag('bosskey.d02')).toBe(true);
  r.go(C(4, 0, 6, 6), 'right', 5);
  r.clear();
  r.s.press('melee');
  r.step(20);
  expect(r.g.flag('d02.vault_gate')).toBe(true);
  // Blade Gallery: freeze the pump (gate) and the blades; door west.
  r.go(C(1, 1, 6, 3), 'left', 5);
  r.clear();
  r.castAt('frost', C(1, 1, 6, 6), 'right', 10);
  expect(r.g.flag('t.d02_valve')).toBe(true);
  r.castAt('frost', C(1, 1, 5, 3), 'left', 10);
  expect(r.actor('blades').frozen).toBeGreaterThan(0);
  r.unlock('r1_1_door_w');
  expect(r.keys()).toBe(0);
  // Still Pool: rest, boss door.
  r.rest(C(0, 1, 3, 3), 'up');
  r.at('rest');
  r.unlock('r0_1_door_n');
  // Abyssal Maw: freeze risen tentacles with real Frost bolts; strike the surfaced body.
  const openings = r.fight('maw', {
    home: C(0, 0, 8, 5),
    wake: 30,
    stay: true,
    frames: 60 * 400,
    open: (b) => b.state === 'exposed' || b.state === 'sink',
    act: (b) => {
      const g = r.g;
      if (b.state === 'reach' && (g.p.cd.frost ?? 0) <= 0) {
        const t = g.actors.find((o) => o.type === 'd02_tentacle' && !o.remove && o.state !== 'bubble' && o.frozen <= 0);
        if (t) {
          const dx = Number(t.d.dx);
          const dy = Number(t.d.dy);
          r.s.place(Math.round(t.x / TILE) + dx, Math.round(t.y / TILE) + dy);
          g.p.facing = dx > 0 ? 'left' : dx < 0 ? 'right' : dy > 0 ? 'up' : 'down';
          g.p.kx = g.p.ky = 0;
          r.cast('frost');
          return;
        }
      }
      r.step(1);
    },
  });
  expect(openings).toBeGreaterThanOrEqual(2);
  expect(r.g.actors.some((a) => a.type === 'd02_tentacle' && !a.remove)).toBe(false);
  r.relic();
}

// ---------------------------------------------------------------- d03
function d03(r: Run): void {
  const blockAt = (t: Tile): boolean => r.g.actors.some((a) => a.type === 'block' && Math.round(a.x / TILE) === t[0] && Math.round(a.y / TILE) === t[1]);
  // Cart Shed: push the block onto the plate, key 1.
  r.pushUntil(C(0, 2, 5, 6), 'up', 't.shed');
  r.chest('key1');
  expect(r.keys()).toBe(1);
  r.at('key');
  // Sorting Floor: door north.
  r.go(C(1, 2, 4, 0), 'up', 5);
  r.clear();
  r.unlock('r1_2_door_n');
  // Lamp Gallery: Flame (from tier 1) lights three lamps.
  r.go(C(1, 1, 4, 5), 'up', 5);
  r.clear();
  for (const [c, row, f] of [[1, 0, 'left'], [6, 0, 'right'], [1, 6, 'left']] as const) r.castAt('flame', C(1, 1, c, row), f);
  expect(r.g.flag('t.torch_r1_1')).toBe(true);
  expect(r.actor('r1_1_door_e').solid).toBe(false);
  // Ore Chute: shutter fight, key 2. Door north of the gallery.
  r.go(C(2, 1, 6, 3), 'right', 40);
  r.clear();
  r.chest('key2');
  r.go(C(1, 1, 4, 0), 'up', 5);
  r.clear();
  r.unlock('r1_1_door_n');
  expect(r.keys()).toBe(0);
  // Burrowing Horror: untouchable underground, hurt while it is up.
  expect(r.has('telekinesis')).toBe(false);
  r.fight('burrower', { home: C(0, 0, 14, 5), wake: 20, open: (b) => b.d.under !== true && b.state !== 'sleep' });
  r.tablet('telekinesis');
  expect(r.has('telekinesis')).toBe(true);
  r.at('miniboss');
  // Hoist Room: shove the plug, pull the far block onto the plate; the stairs down.
  r.castAt('telekinesis', C(0, 1, 6, 2), 'down', 45);
  expect(blockAt(C(0, 1, 6, 6))).toBe(true);
  for (let i = 0; i < 3 && !r.g.flag('d03.hoist'); i++) r.castAt('telekinesis', C(0, 1, 6, 4), 'left', 45);
  expect(r.g.flag('d03.hoist')).toBe(true);
  r.stairs('to_down_a', 'd03_f2', 'up_a');
  // Span Works: pull the block over the pit onto the plate, key 3, door west.
  for (let i = 0; i < 3 && !r.g.flag('t.span'); i++) r.castAt('telekinesis', C(2, 3, 6, 0), 'down', 45);
  expect(r.g.flag('t.span')).toBe(true);
  r.chest('key3');
  r.unlock('r2_3_door_w');
  // Crystal Drift, Twin Bridges: one block, two plates; key 4.
  r.go(C(1, 3, 7, 3), 'left', 40);
  r.clear();
  r.go(C(0, 3, 7, 3), 'left', 10);
  r.clear();
  r.castAt('telekinesis', C(0, 3, 7, 3), 'left', 45);
  expect(r.g.flag('t.twin_b')).toBe(true);
  r.castAt('telekinesis', C(0, 3, 0, 3), 'right', 45);
  expect(r.g.flag('t.twin_a')).toBe(true);
  r.go(C(0, 3, 0, 2), 'up', 2);
  r.step(60, { x: 0, y: -1 });
  expect(r.tile()).toEqual(C(0, 3, 0, 0));
  r.chest('key4');
  // Dark Stope: the miners' gate (shortcut) and the door north.
  r.go(C(0, 2, 4, 6), 'up', 10);
  r.clear();
  r.go(C(0, 2, 5, 6), 'right', 10);
  r.s.press('melee');
  r.step(10);
  expect(r.g.flag('d03.gate')).toBe(true);
  r.unlock('r0_2_door_n');
  expect(r.keys()).toBe(0);
  // Assay Vault: the gateway key. Miners' Rest: rest, boss door.
  r.go(C(0, 1, 3, 2), 'up', 10);
  r.clear();
  r.chest('bosskey_chest');
  r.rest(C(1, 2, 3, 4), 'up');
  r.at('rest');
  r.unlock('r1_2_door_n');
  // Crystal Colossus: real Telekinesis casts tear its plates off; the bare core can be hurt.
  let torn = 0;
  const openings = r.fight('colossus', {
    home: C(1, 0, 9, 12),
    wake: 100,
    stay: true,
    open: (b) => Number(b.d.plates) === 0 && b.state !== 'rebuild' && b.state !== 'sleep',
    act: (b) => {
      const g = r.g;
      if (Number(b.d.plates) > 0 && b.state !== 'sleep' && (g.p.cd.telekinesis ?? 0) <= 0) {
        const before = Number(b.d.plates);
        g.p.x = b.x + b.w / 2 - 5;
        // Below it, but never past the south wall into the next room (the fight is long enough now for it to wander that far down).
        const room = g.rooms.find((q) => q.id === b.room)!;
        g.p.y = Math.min(b.y + b.h + 40, room.y + room.h - 2 * 16 - 8);
        g.p.facing = 'up';
        g.p.kx = g.p.ky = 0;
        r.cast('telekinesis');
        if (Number(b.d.plates) < before) torn++;
        return;
      }
      r.step(1);
    },
  });
  expect(openings).toBeGreaterThanOrEqual(2);
  expect(torn).toBeGreaterThanOrEqual(4);
  r.relic();
  if (r.ringNext) return;
  r.stairs('to_up_a', 'd03_f1', 'down_a');
}

// ---------------------------------------------------------------- d04
function d04(r: Run): void {
  const F1 = { gauge: [0, 1], dock: [2, 1] } as const;
  const F2 = { echo: [0, 0], sentinel: [1, 1], vault: [2, 1], bellows: [0, 2], engine: [2, 2] } as const;
  const F3 = { crown: [0, 0], rime: [2, 1], loft: [2, 2] } as const;
  const T = (cell: readonly [number, number], rx: number, ry: number): Tile => C(cell[0], cell[1], rx, ry);
  const tileOfActor = (a: Actor): Tile => [Math.floor((a.x + a.w / 2) / TILE), Math.floor((a.y + a.h / 2) / TILE)];
  // f1: Gauge Room -> key 1 -> door 1 -> stairs.
  r.go(T(F1.gauge, 6, 3), 'left', 50);
  r.clear();
  r.chest('d04_key1');
  expect(r.keys()).toBe(1);
  r.at('key');
  r.unlock('r1_0_door_e');
  r.stairs('to_f1_up', 'd04_f2', 'f2_down');
  // f2: Bellows Hall: a wand shot swaps the bridges; key 2; door 2.
  r.go(T(F2.bellows, 5, 3), 'left', 10);
  r.clear();
  r.go(T(F2.bellows, 4, 1), 'left', 10);
  r.s.press('ranged');
  r.step(40);
  expect(r.g.flag('t.bellows')).toBe(true);
  r.chest('d04_key2');
  r.unlock('r1_2_door_n');
  // Storm Sentinel: shielded until it rams a wall and is dazed.
  r.fight('d04_miniboss', { home: T(F2.sentinel, 4, 5), wake: 60, open: (b) => b.state === 'dazed' });
  expect(r.actor('r1_1_door_e').solid).toBe(false);
  expect(r.has('gale')).toBe(false);
  r.tablet('gale');
  expect(r.has('gale')).toBe(true);
  r.at('miniboss');
  // Vault: one gust clears the fog and turns the fan. Squall Engine: timed bridge, then the wind lock.
  r.castAt('gale', T(F2.vault, 6, 3), 'down', 5);
  expect(r.g.flag('d04.vault_fan')).toBe(true);
  r.go(T(F2.engine, 4, 0), 'down', 5);
  r.clear();
  r.castAt('gale', T(F2.engine, 4, 1), 'right');
  expect(r.g.flag('t.engine_fan')).toBe(true);
  r.go(T(F2.engine, 4, 3), 'left', 2);
  r.step(70, { x: -1, y: 0 });
  expect(r.tile()[0]).toBeLessThanOrEqual(T(F2.engine, 1, 3)[0]);
  r.castAt('gale', T(F2.engine, 0, 5), 'down');
  expect(r.g.flag('d04.windlock')).toBe(true);
  // f1 again: the wind lock is open; ride the raft across the Windlass Dock to key 3.
  r.stairs('to_f2_down', 'd04_f1', 'f1_up');
  expect(r.actor('r1_1_door_e').solid).toBe(false);
  const raft = r.actor('d04_dock_raft');
  r.castAt('gale', T(F1.dock, 2, 3), 'up', 60);
  expect(tileOfActor(raft)).toEqual(T(F1.dock, 2, 1));
  r.castAt('gale', T(F1.dock, 2, 1), 'down', 60);
  expect(tileOfActor(raft)).toEqual(T(F1.dock, 2, 4));
  r.castAt('gale', T(F1.dock, 2, 4), 'right', 60);
  expect(tileOfActor(raft)).toEqual(T(F1.dock, 5, 4));
  expect(r.tile()).toEqual(T(F1.dock, 5, 4));
  r.step(20, { x: 1, y: 0 });
  r.chest('d04_key3');
  r.castAt('gale', T(F1.dock, 6, 0), 'right');
  expect(r.g.flag('d04.dock_bridge')).toBe(true);
  // f2 again: clear the fog, door 3, Crystal Gallery: throw an Storm Eye's shot back at the far crystal.
  r.stairs('to_f1_up', 'd04_f2', 'f2_down');
  r.castAt('gale', T(F2.bellows, 4, 1), 'up');
  r.unlock('r0_2_door_n');
  expect(r.keys()).toBe(0);
  r.go(T(F2.echo, 5, 15), 'up', 10);
  expect(selectSpell(r.s, 'gale')).toBe(true);
  for (let i = 0; i < 60 * 60 && !r.g.flag('d04.echo_bridge'); i++) {
    const g = r.g;
    r.s.place(...(T(F2.echo, 5, 15) as [number, number]));
    g.p.facing = 'up';
    const cx = g.p.x + 5;
    const cy = g.p.y + 4;
    const near = g.shots.some((s) => s.team === 'enemy' && Math.abs(s.x - cx) < 9 && cy - s.y > 12 && cy - s.y < 44);
    if (near && (g.p.cd.gale ?? 0) <= 0) {
      r.safe();
      r.s.press('spell');
    } else r.step(1);
  }
  expect(r.g.flag('d04.echo_bridge')).toBe(true);
  r.go(T(F2.echo, 1, 2), 'left', 5);
  r.clear();
  r.chest('d04_key4');
  r.stairs('to_f2_up', 'd04_f3', 'f3_down');
  // f3: Beacon Loft: Gale the fan (timed bridge), Flame the beacons, the gateway key.
  r.clear();
  r.castAt('gale', T(F3.loft, 0, 3), 'down');
  expect(r.g.flag('t.loft_fan')).toBe(true);
  r.castAt('flame', T(F3.loft, 2, 6), 'right');
  r.castAt('flame', T(F3.loft, 1, 2), 'up');
  r.castAt('flame', T(F3.loft, 6, 2), 'up');
  expect(r.g.flag('d04.beacons')).toBe(true);
  r.chest('d04_bosskey');
  r.unlock('r2_2_door_n');
  expect(r.keys()).toBe(0);
  // Rime Works: Frost stops the blades, Gale opens the gate.
  r.go(T(F3.rime, 4, 5), 'up', 5);
  r.clear();
  r.castAt('frost', T(F3.rime, 1, 5), 'up', 20);
  expect(r.actor('d04_rime_blades').frozen).toBeGreaterThan(0);
  r.castAt('gale', T(F3.rime, 6, 1), 'right');
  expect(r.g.flag('d04.rime_gate')).toBe(true);
  // Eye of the Storm: rest, then the great door.
  const rest = r.ent('d04_rest');
  r.rest([rest.x, rest.y + 1], 'up');
  r.at('rest');
  r.unlock('r2_0_door_w');
  // Tempest Wyrm: Gale it while it aims low, strike while it is grounded.
  const openings = r.fight('d04_boss', {
    home: T(F3.crown, 9, 9),
    wake: 60,
    frames: 60 * 300,
    open: (b) => b.state === 'down',
    act: (b) => {
      const g = r.g;
      if (b.state === 'aim' && (g.p.cd.gale ?? 0) <= 0) {
        const dx = b.x + b.w / 2 - (g.p.x + 5);
        const dy = b.y + b.h / 2 - (g.p.y + 4);
        g.p.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
        r.cast('gale');
        return;
      }
      r.step(1);
    },
  });
  expect(openings).toBeGreaterThanOrEqual(2);
  r.relic('d04_relic');
  if (r.ringNext) return;
  r.stairs('to_f3_down', 'd04_f2', 'f2_up');
  r.stairs('to_f2_down', 'd04_f1', 'f1_up');
}

// ---------------------------------------------------------------- d05
function d05(r: Run): void {
  // f1. Counterweight Room: push the block onto the plate; key in the store behind the gate.
  r.go(C(1, 2, 5, 5), 'left', 10);
  r.clear();
  r.pushUntil(C(1, 2, 5, 5), 'left', 't.d05_cw');
  expect(r.actor('r1_2_door_w').solid).toBe(false);
  r.chest('key_store');
  expect(r.keys()).toBe(1);
  r.at('key');
  // Guard Post / Map Room: second key. Copper Hall: door north.
  r.go(C(3, 2, 1, 3), 'right', 60);
  r.clear();
  r.chest('key_map');
  r.go(C(2, 2, 4, 0), 'up', 5);
  r.clear();
  r.unlock('r2_2_door_n');
  // Turbine Gallery (Gale), Frozen Works (Frost stops the crusher), door north.
  r.go(C(2, 1, 5, 1), 'right', 5);
  r.clear();
  r.castAt('gale', C(2, 1, 5, 1), 'right');
  expect(r.g.flag('t.d05_tg')).toBe(true);
  r.go(C(1, 1, 4, 3), 'up', 5);
  r.clear();
  r.castAt('frost', C(1, 1, 4, 3), 'up', 25);
  expect(r.actor('crusher_works').frozen).toBeGreaterThan(0);
  r.unlock('r1_1_door_n');
  expect(r.keys()).toBe(0);
  // Arc Sentinel: armoured until it vents.
  r.fight('arc_sentinel', { home: C(1, 0, 4, 5), wake: 100, frames: 60 * 300, open: (b) => b.state === 'vent' });
  expect(r.has('lightning')).toBe(false);
  r.tablet('lightning');
  expect(r.has('lightning')).toBe(true);
  r.at('miniboss');
  // Silent Coil: the first relay. Platform Shaft: the dead platform refuses, its relay wakes it.
  r.castAt('lightning', C(2, 0, 4, 1), 'right');
  expect(r.g.flag('t.d05_teach')).toBe(true);
  if (!r.g.flag('d05.lift')) {
    r.go(C(3, 0, 4, 3), 'right', 5);
    for (let i = 0; i < 60 && !r.g.script.active; i++) r.step(1, { x: 1, y: 0 });
    expect(r.read().join(' ')).toMatch(/platform doesn't move/);
    expect(r.g.map.id).toBe('d05_f1');
  }
  r.castAt('lightning', C(3, 0, 5, 1), 'right');
  expect(r.g.flag('d05.lift')).toBe(true);
  r.stairs('to_f1_lift', 'd05_f2', 'f2_lift');
  // f2. Bridge Circuit: timed bridge, key 3.
  r.clear();
  r.go(C(2, 1, 7, 2), 'up', 5);
  r.clear();
  r.castAt('lightning', C(2, 1, 7, 2), 'up');
  expect(r.g.flag('t.d05_br')).toBe(true);
  r.chest('key_bridge');
  // Regulator Room: Lightning, then Frost; key 4.
  r.go(C(2, 2, 3, 1), 'left', 5);
  r.clear();
  r.castAt('lightning', C(2, 2, 5, 1), 'right');
  expect(r.g.flag('t.d05_regp')).toBe(true);
  r.castAt('frost', C(2, 2, 3, 1), 'left', 25);
  expect(r.g.flag('t.d05_reg')).toBe(true);
  expect(r.actor('gate_reg').solid).toBe(false);
  r.chest('key_reg');
  // Main Bus: doors west and south.
  r.go(C(1, 1, 0, 3), 'left', 5);
  r.clear();
  r.unlock('r1_1_door_w');
  r.unlock('r1_1_door_s');
  expect(r.keys()).toBe(0);
  // Conductor Room: Telekinesis hurls the slug onto the plate; the west feeder.
  r.go(C(0, 1, 0, 5), 'right', 5);
  r.clear();
  r.castAt('telekinesis', C(0, 1, 0, 5), 'right', 60);
  expect(r.g.flag('t.d05_cplate')).toBe(true);
  r.castAt('lightning', C(0, 1, 4, 0), 'right');
  expect(r.g.flag('d05.bus_w')).toBe(true);
  // Storm Turbine: Gale holds the span, key 5, the south feeder.
  r.go(C(1, 2, 2, 1), 'left', 5);
  r.clear();
  r.castAt('gale', C(1, 2, 2, 1), 'left');
  expect(r.g.flag('t.d05_st')).toBe(true);
  r.chest('key_storm');
  r.castAt('lightning', C(1, 2, 5, 6), 'right');
  expect(r.g.flag('d05.bus_s')).toBe(true);
  r.step(3);
  expect(r.actor('r1_1_door_n').solid).toBe(false);
  // Rest Junction: door west, rest. Vault: gateway key. Boss door.
  r.unlock('r1_0_door_w');
  expect(r.keys()).toBe(0);
  r.rest(C(1, 0, 6, 2), 'up');
  r.at('rest');
  r.go(C(0, 0, 2, 4), 'up', 5);
  r.clear();
  r.chest('chest_bosskey');
  r.unlock('r1_0_door_e');
  // Living Engine: overload it by waking phase + 1 conduits at once with real Lightning, then strike.
  const spots: [Tile, 'up' | 'down', string][] = [
    [C(2, 0, 3, 1), 'up', 't.d05_core1'],
    [C(2, 0, 3, 5), 'down', 't.d05_core2'],
    [C(2, 0, 14, 1), 'up', 't.d05_core3'],
    [C(2, 0, 14, 5), 'down', 't.d05_core4'],
  ];
  const openings = r.fight('living_engine', {
    home: C(2, 0, 1, 3),
    wake: 100,
    stay: true,
    frames: 60 * 400,
    open: (b) => b.state === 'open',
    act: (b) => {
      const g = r.g;
      const need = Number(b.d.phase) + 1;
      const next = spots.slice(0, need).find(([, , flag]) => !g.flag(flag));
      if (b.state === 'idle' && next && (g.p.cd.lightning ?? 0) <= 0) {
        r.s.place(next[0][0], next[0][1]);
        g.p.facing = next[1];
        g.p.kx = g.p.ky = 0;
        r.cast('lightning');
        return;
      }
      r.step(1);
    },
  });
  expect(openings).toBeGreaterThanOrEqual(3);
  r.relic('relic_d05');
  if (r.ringNext) return;
  r.stairs('to_f2_lift', 'd05_f1', 'f1_lift');
}

// ---------------------------------------------------------------- d06
function d06(r: Run): void {
  // f1. Outer Graves: key 1. Ossuary niche: key 3 (the two-stone puzzle is skipped: teleport). Bone Mill: key 2.
  r.chest('k1');
  expect(r.keys()).toBe(1);
  r.at('key');
  r.go(C(3, 2, 5, 4), 'up', 5);
  r.clear();
  r.chest('k3');
  r.go(C(2, 1, 6, 3), 'down', 5);
  r.clear();
  r.castAt('frost', C(2, 1, 6, 3), 'down', 20);
  expect(r.actor('mill_blade1').frozen).toBeGreaterThan(0);
  r.chest('k2');
  expect(r.keys()).toBe(3);
  // Hall of Names: doors west and north. Fog Gallery: Gale, door east.
  r.go(C(1, 1, 0, 3), 'left', 5);
  r.clear();
  r.unlock('r1_1_door_w');
  r.unlock('r1_1_door_n');
  r.go(C(1, 0, 3, 5), 'up', 5);
  r.clear();
  const fog = r.g.actors.filter((a) => a.type === 'obstacle' && a.room === 'r1_0' && !a.remove).length;
  r.castAt('gale', C(1, 0, 3, 5), 'up');
  expect(r.g.actors.filter((a) => a.type === 'obstacle' && a.room === 'r1_0' && !a.remove).length).toBeLessThan(fog);
  r.unlock('r1_0_door_e');
  expect(r.keys()).toBe(0);
  // Faceless Keeper: cannot be hurt while faded out.
  r.fight('keeper', { home: C(2, 0, 1, 3), wake: 60, open: (b) => b.d.gone !== true && b.state !== 'sleep' });
  expect(r.has('revelation')).toBe(false);
  r.tablet('revelation');
  expect(r.has('revelation')).toBe(true);
  r.at('miniboss');
  // Seeing Shrine: the first hidden walkway (walked for real).
  const plank = C(3, 0, 4, 4);
  r.go(C(3, 0, 4, 3), 'down', 5);
  expect(r.g.terrain(plank[0], plank[1])).toBe(TERRAIN.pit);
  r.cast('revelation');
  r.step(2);
  expect(r.g.terrain(plank[0], plank[1])).toBe(TERRAIN.floor);
  r.step(45, { x: 0, y: 1 });
  expect(r.tile()).toEqual(C(3, 0, 4, 6));
  // Whispering Descent: the shortcut gate, then the stairs.
  r.go(C(3, 1, 1, 3), 'up', 5);
  r.clear();
  r.s.press('melee');
  r.step(3);
  expect(r.g.flag('d06.mill_gate')).toBe(true);
  r.stairs('to_f1_down', 'd06_f2', 'f2_up');
  // f2. Veiled Bridge: one cast shows the way to the middle stone; walk it; key 4.
  r.go(C(1, 0, 14, 5), 'left', 5);
  r.clear();
  r.cast('revelation');
  r.step(15 * 3, { x: -1, y: 0 });
  r.step(15 * 2, { x: 0, y: -1 });
  r.step(15, { x: -1, y: 0 });
  expect(r.tile()).toEqual(C(1, 0, 10, 3));
  expect(r.g.revealT).toBeGreaterThan(0);
  r.chest('k4');
  // Phantom Ward: key 5. Hall of False Faces: Revelation dissolves the false wall; door east.
  r.go(C(0, 1, 4, 1), 'down', 30);
  r.clear();
  r.chest('k5');
  expect(r.keys()).toBe(2);
  r.castAt('revelation', C(1, 1, 1, 1), 'right');
  expect(r.g.flag('gone.d06_f2.hall_false')).toBe(true);
  r.unlock('r1_1_door_e');
  // Mist Reliquary: Gale (fog), Revelation (plank), Flame (two torches) -> the gateway key appears.
  r.go(C(2, 1, 1, 3), 'right', 5);
  r.clear();
  expect(r.actor('bosskey_chest').off).toBe(true);
  r.castAt('gale', C(2, 1, 1, 3), 'right');
  expect(r.g.actor('reliq_fog')).toBeUndefined();
  r.go(C(2, 1, 6, 3), 'down', 2);
  r.cast('revelation');
  r.step(30, { x: 0, y: 1 });
  expect(r.tile()).toEqual(C(2, 1, 6, 5));
  r.cast('flame', 'down');
  r.step(3);
  r.castAt('flame', C(2, 1, 3, 5), 'down');
  expect(r.g.flag('t.torch_r2_1')).toBe(true);
  r.chest('bosskey_chest');
  expect(r.g.flag('bosskey.d06')).toBe(true);
  r.go(C(2, 1, 7, 1), 'up', 2);
  r.s.press('melee');
  r.step(3);
  expect(r.g.flag('d06.reliq_gate')).toBe(true);
  // Door south, the Vigil (rest), the boss door.
  r.unlock('r1_1_door_s');
  expect(r.keys()).toBe(0);
  r.rest(C(1, 2, 2, 3), 'up');
  r.at('rest');
  r.unlock('r1_2_door_e');
  // The Unseen: immune until a fresh Revelation, hurt only while seen.
  const openings = r.fight('unseen', {
    home: C(2, 2, 1, 3),
    wake: 120,
    frames: 60 * 400,
    open: (b) => Number(b.d.open ?? 0) > r.g.time,
    act: () => {
      const g = r.g;
      if ((g.p.cd.revelation ?? 0) <= 0 && g.revealT <= 0) r.cast('revelation');
      else r.step(1);
    },
  });
  expect(openings).toBeGreaterThanOrEqual(2);
  r.relic();
  if (r.ringNext) return;
  r.stairs('to_f2_up', 'd06_f1', 'f1_down');
}

// ---------------------------------------------------------------- d07
function d07(r: Run): void {
  const push = (id: string, from: Tile, dir: 'up' | 'down' | 'left' | 'right', to: Tile): void => shove(r, id, from, dir, to);
  // 1F. Barracks: shutters + key 1.
  r.go(C(0, 1, 4, 3), 'down', 60);
  r.clear();
  r.chest('f1_key_barracks');
  expect(r.keys()).toBe(1);
  r.at('key');
  // Armory: push the block left, then down twice onto the plate; key 2.
  push('r0_0_block_1', C(0, 0, 3, 3), 'left', C(0, 0, 1, 3));
  push('r0_0_block_1', C(0, 0, 1, 2), 'down', C(0, 0, 1, 4));
  push('r0_0_block_1', C(0, 0, 1, 2), 'down', C(0, 0, 1, 5));
  expect(r.g.flag('t.f1_arm')).toBe(true);
  expect(r.actor('f1_arm_gate').solid).toBe(false);
  r.chest('f1_key_armoury');
  // Muster Hall: both key doors, then the stairs.
  r.unlock('r1_1_door_e');
  r.unlock('r1_1_door_n');
  expect(r.keys()).toBe(0);
  r.stairs('to_up_a', 'd07_f2', 'down_a');
  // 2F. Counterweight Vault: Telekinesis pulls the weight onto the plate; key 3; door north.
  r.castAt('telekinesis', C(0, 2, 0, 5), 'right', 60);
  expect(r.g.flag('t.f2_cw')).toBe(true);
  r.chest('f2_key_vault');
  r.unlock('r1_2_door_n');
  // Breach Knight: armoured except while it recovers from its slash.
  r.fight('rift_knight', { home: C(1, 1, 4, 6), wake: 60, frames: 60 * 300, open: (b) => b.state === 'recover' });
  expect(r.has('blink')).toBe(false);
  r.tablet('blink');
  expect(r.has('blink')).toBe(true);
  r.at('miniboss');
  // Thin Place: the teaching gap. Broken Bridge: two gaps; key 4.
  r.castAt('blink', C(0, 1, 4, 3), 'up', 0);
  expect(r.tile()).toEqual(C(0, 1, 4, 0));
  r.castAt('blink', C(0, 0, 5, 6), 'up', 0);
  expect(r.tile()).toEqual(C(0, 0, 5, 3));
  r.castAt('blink', C(0, 0, 5, 0), 'left', 0);
  expect(r.tile()).toEqual(C(0, 0, 2, 0));
  r.chest('f2_key_bridge');
  // Magma Span: the barrier answers to Blink; key 5 (the lava hops are skipped: teleport).
  r.castAt('blink', C(1, 0, 0, 3), 'right');
  expect(r.g.flag('gone.d07_f2.f2_barrier')).toBe(true);
  r.go(C(1, 0, 16, 3), 'up', 5);
  r.clear();
  r.chest('f2_key_span');
  expect(r.keys()).toBe(2);
  // The optional Signal Room door and the door to the Upper Landing; the stairs.
  r.unlock('r1_0_door_s1');
  r.unlock('r1_0_door_e');
  expect(r.keys()).toBe(0);
  r.stairs('to_up_b', 'd07_f3', 'down_b');
  // 3F. Hall of the Severed: shortcut switch + rest.
  r.go(C(1, 2, 4, 4), 'right', 30);
  r.s.press('melee');
  r.step(5);
  expect(r.g.flag('d07.keep_gate')).toBe(true);
  r.rest(C(1, 2, 2, 3), 'up');
  r.at('rest');
  // Blade Gallery: Frost the blade, Blink onto the ledge; key 6; door north.
  r.go(C(0, 2, 4, 3), 'left', 5);
  r.clear();
  r.castAt('frost', C(0, 2, 4, 0), 'left', 40);
  expect(r.actor('f3_blade').frozen).toBeGreaterThan(0);
  r.castAt('blink', C(0, 2, 4, 0), 'left', 0);
  expect(r.tile()).toEqual(C(0, 2, 1, 0));
  r.chest('f3_key_blades');
  r.unlock('r0_2_door_n');
  expect(r.keys()).toBe(0);
  // Warden's Vault: Blink past the crusher to the gateway key. Boss door.
  r.go(C(0, 1, 3, 4), 'up', 5);
  r.clear();
  r.castAt('blink', C(0, 1, 3, 4), 'up', 0);
  expect(r.tile()).toEqual(C(0, 1, 3, 1));
  r.chest('f3_bosskey');
  r.unlock('r1_2_door_n');
  // Severed Titan: stand before it, Blink through it, strike its open back.
  const openings = r.fight('severed_titan', {
    home: C(1, 0, 4, 14),
    wake: 120,
    stay: true,
    frames: 60 * 400,
    open: (b) => b.state === 'open',
    act: (b) => {
      const g = r.g;
      g.p.x = b.x + 8;
      g.p.y = b.y + 26 + 6;
      g.p.kx = g.p.ky = 0;
      if (b.state === 'idle' && b.facing === 'down' && g.time >= Number(b.d.seal ?? 0) && (g.p.cd.blink ?? 0) <= 0) {
        g.p.facing = 'up';
        r.cast('blink');
        return;
      }
      r.step(1);
    },
  });
  expect(openings).toBeGreaterThanOrEqual(2);
  r.relic('d07_relic');
  if (r.ringNext) return;
  r.stairs('to_down_b', 'd07_f2', 'up_b');
  r.stairs('to_down_a', 'd07_f1', 'up_a');
}

// ---------------------------------------------------------------- d08
function d08(r: Run): void {
  const g = r.g;
  /** An echo left on a tile, looking some way, with the real button. */
  const leave = (t: Tile, dir: 'up' | 'down' | 'left' | 'right'): void => {
    // (The light of a plate needs a moment to its door.)
    r.castAt('echo', t, dir, 45);
    expect(g.echo, `an echo stands at ${t.join(',')}`).not.toBeNull();
  };
  const strike = (t: Tile, dir: 'up' | 'down' | 'left' | 'right'): void => {
    r.go(t, dir, 4);
    r.s.press('melee');
    r.step(30);
  };
  const shut = (id: string): boolean => r.actor(id).solid;
  // f1. Split Gallery: push the block onto the plate; key 1; door east.
  r.pushUntil(C(0, 1, 5, 1), 'down', 't.f1_plate');
  r.chest('f1_key_a');
  expect(r.keys()).toBe(1);
  r.at('key');
  // Hall of Answers: the north door is open only while he stands on the plate.
  // (The door waits for the light of the plate, both ways.)
  r.go(C(1, 1, 4, 5), 'up', 45);
  expect(shut('r1_1_door_n')).toBe(false);
  r.go(C(1, 1, 4, 3), 'up', 45);
  expect(shut('r1_1_door_n')).toBe(true);
  r.unlock('r1_1_door_e');
  // Storm Vault: Lightning wakes the conduit and the bridge; key 2; door north.
  r.castAt('lightning', C(3, 1, 3, 3), 'right');
  expect(g.flag('t.f1_storm')).toBe(true);
  r.chest('f1_key_b');
  r.unlock('r2_1_door_n');
  expect(r.keys()).toBe(0);
  // Choirmaster: only to be hurt when its three blows are spent.
  expect(r.has('echo')).toBe(false);
  r.fight('miniboss', { home: C(2, 0, 8, 6), wake: 30, frames: 60 * 300, open: (b) => b.state === 'spent' });
  r.tablet('echo');
  expect(r.has('echo')).toBe(true);
  r.at('miniboss');
  // Back to the Hall of Answers: the echo holds the plate, he walks through, and the door stays open for good.
  leave(C(1, 1, 4, 5), 'up');
  r.go(C(1, 1, 4, 2), 'up', 5);
  expect(shut('r1_1_door_n')).toBe(false);
  r.step(90, { x: 0, y: -1 });
  expect(g.room?.id).toBe('r1_0');
  expect(g.echo).toBeNull();
  r.step(10);
  expect(shut('r1_1_door_n')).toBe(false);
  r.stairs('to_f1_up', 'd08_f2', 'f2_down');
  // f2. The One Across: the statue that follows him stays with his echo; key 3; door north.
  r.go(C(0, 1, 5, 1), 'right', 120);
  expect(shut('f2_gate_x')).toBe(true);
  leave(C(0, 1, 4, 5), 'down');
  r.go(C(0, 1, 5, 1), 'right', 120);
  expect(shut('f2_gate_x')).toBe(false);
  r.chest('f2_key_a');
  r.unlock('r1_2_door_n');
  // Two Bells: one strike of two.
  strike(C(1, 1, 6, 2), 'up');
  expect(g.flag('d08.f2_bells')).toBe(false);
  leave(C(1, 1, 1, 2), 'up');
  strike(C(1, 1, 6, 2), 'up');
  expect(g.flag('d08.f2_bells')).toBe(true);
  expect(shut('r1_1_door_e')).toBe(false);
  // Hold and Ring: the echo on the plate looks at the bell; key 4.
  expect(shut('f2_gate_hold')).toBe(true);
  leave(C(2, 1, 1, 1), 'left');
  expect(shut('f2_gate_hold')).toBe(false);
  strike(C(2, 1, 6, 6), 'up');
  expect(g.flag('d08.f2_ring')).toBe(true);
  r.chest('f2_key_b');
  // Warded Cell.
  r.go(C(2, 0, 4, 6), 'up', 60);
  r.clear();
  for (const f of ['d08.ward1', 'd08.ward2', 'd08.ward3']) expect(g.flag(f)).toBe(true);
  r.unlock('r2_0_door_w');
  expect(r.keys()).toBe(0);
  r.stairs('to_f2_up', 'd08_f3', 'f3_down');
  // f3. The Counterweight: he shoves the stone off its plate, the echo stands in for it, the stone goes to the other one; key 5.
  r.step(60);
  expect(shut('f3_gate_stone')).toBe(false);
  r.castAt('telekinesis', C(0, 1, 1, 0), 'down', 60);
  expect(shut('f3_gate_stone')).toBe(true);
  leave(C(0, 1, 1, 1), 'right');
  expect(shut('f3_gate_stone')).toBe(false);
  r.castAt('telekinesis', C(0, 1, 5, 2), 'left', 90);
  expect(g.flag('t.f3_p')).toBe(true);
  r.chest('f3_key_a');
  r.unlock('r1_2_door_n');
  // The Bearer: the statue is drawn out of the line to the coil.
  r.go(C(1, 1, 4, 3), 'left', 120);
  r.cast('lightning', 'left');
  r.step(3);
  expect(g.flag('d08.f3_power')).toBe(false);
  leave(C(1, 1, 6, 6), 'down');
  r.go(C(1, 1, 4, 3), 'left', 120);
  r.cast('lightning', 'left');
  r.step(3);
  expect(g.flag('d08.f3_power')).toBe(true);
  // Under the Blade: Frost stops the saw for as long as it takes to leave an echo there; key 6.
  r.castAt('frost', C(1, 0, 3, 6), 'up', 30);
  leave(C(1, 0, 3, 4), 'up');
  r.go(C(1, 0, 1, 1), 'up', 5);
  // The saw runs again and cuts the echo to pieces: the way he has gone stays open.
  r.go(C(1, 0, 3, 6), 'up', 60 * 16);
  expect(g.echo).toBeNull();
  expect(shut('f3_gate_blade')).toBe(false);
  r.chest('f3_key_b');
  r.unlock('r2_1_door_n');
  expect(r.keys()).toBe(0);
  // The Last Choir: the echo is lure and hand in the north, he is weight and hand on the plate; the gateway key.
  leave(C(2, 0, 6, 1), 'up');
  r.go(C(2, 0, 4, 5), 'left', 150);
  strike(C(2, 0, 4, 5), 'left');
  expect(g.flag('d08.f3_choir')).toBe(true);
  r.chest('f3_bosskey');
  // Last Vigil: rest, boss door.
  r.rest(C(2, 2, 6, 2), 'up');
  r.at('rest');
  r.unlock('r2_2_door_e');
  // Veilkeeper: an echo draws its look, he strikes its back; in the last stage both strike it at once.
  const home = C(3, 1, 3, 10);
  let echoes = 0;
  const openings = r.fight('boss', {
    home,
    // (A blow turns its look to him for four seconds: prodded all the time it would never look at the echo.)
    prod: 601,
    wake: 90,
    frames: 60 * 400,
    open: (b) => b.state === 'open',
    act: (b) => {
      const p = g.p;
      if (b.state === 'sleep') return r.step(1);
      if (!g.echo) {
        if ((p.cd.echo ?? 0) > 0) return r.step(1);
        r.cast('echo', 'up');
        echoes++;
        return;
      }
      // He stands across from his echo, so that it comes between the two.
      p.y -= 52;
      p.facing = 'down';
      const last = b.hp <= b.maxHp / 3;
      const dx = b.x + b.w / 2 - g.echo.x - 5;
      const dy = b.y + b.h / 2 - g.echo.y - 4;
      const now = last ? (b.state === 'hang' || b.state === 'close') && Math.hypot(dx, dy) < 30 : ['seek', 'ring', 'rest', 'line'].includes(b.state) && b.d.who === 1;
      if (now && b.t > 0.5 && b.inv <= 0 && (p.cd.melee ?? 0) <= 0) {
        // On the side of it that is turned away from the echo.
        const side = Math.abs(dx) > Math.abs(dy);
        p.x = side ? (dx > 0 ? b.x + b.w + 1 : b.x - 11) : b.x + b.w / 2 - 5;
        p.y = side ? b.y + b.h / 2 - 4 : dy > 0 ? b.y + b.h + 1 : b.y - 9;
        p.facing = side ? (dx > 0 ? 'left' : 'right') : dy > 0 ? 'up' : 'down';
        r.s.press('melee');
        return;
      }
      r.step(1);
    },
  });
  expect(openings).toBeGreaterThanOrEqual(3);
  expect(echoes).toBeGreaterThanOrEqual(1);
  r.relic();
  if (r.ringNext) return;
  r.stairs('to_f3_down', 'd08_f2', 'f2_up');
  r.stairs('to_f2_down', 'd08_f1', 'f1_up');
}

export const DUNGEON: Record<string, (r: Run) => void> = { d01, d02, d03, d04, d05, d06, d07, d08 };
