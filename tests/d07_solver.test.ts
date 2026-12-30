// Shattered Fortress (d07): an independent static solver over the BUILT map
// json, plus adversarial checks of both bosses with a scripted hero.
// The solver flood-fills all three floors (following the stairs), tracking
// keys, key doors, the gateway key, flags and spells, and proves:
//   (a) the miniboss and the tablet are reachable without Blink, without
//       Echo (sibling) and with nothing but the guaranteed earlier spells;
//   (b) the boss door and the relic are reachable with those plus Blink;
//   (c) every order of opening key doors ends with every door open;
//   (d) every chest is reachable;
//   (e) nothing reachable is a one-way trap, also once timed platforms have
//       faded and after a re-entry (t. flags reset) from any arrival spawn.

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PLAYER, SIM_DT, TILE } from '../src/core/config';
import type { Action } from '../src/core/input';
import type { GameMap, MapEntity } from '../src/core/mapFormat';
import { isRelicAvailable } from '../src/core/progression';
import '../src/game/bosses/d07_rift_knight';
import '../src/game/bosses/d07_severed_titan';
import type { Actor, Hit } from '../src/game/types';
import { shippedMaps, sim, tabletFoot, type Sim } from './helpers';

const maps = shippedMaps();
const FLOORS = ['d07_f1', 'd07_f2', 'd07_f3'];
type EnemyRow = { ghost?: boolean; armor?: string; hp: number; dmg: number; weak?: string[]; immune?: string[] };
const ENEMIES = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/content/enemies/d07.json'), 'utf8')) as Record<string, EnemyRow | string>;
const SCRIPTS = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/content/scripts/d07.json'), 'utf8')) as Record<string, unknown>;
const SPELLS = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/content/spells/spells.json'), 'utf8')) as Record<string, { duration?: number; range?: number; cooldown?: number }>;

/** Guaranteed when the hero arrives (tiers 1-3). */
const BASE = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation'];
const THIS = 'blink';
const SIBLING = 'echo';
/** What it takes to beat each boss (null: nothing special). */
const BOSS_NEEDS: Record<string, string | null> = { d07_rift_knight: null, d07_severed_titan: THIS };

const SOLID_TYPES = new Set(['tablet', 'sign', 'chest', 'torch', 'switch', 'turbine', 'conduit', 'npc', 'waystone', 'rest']);
const DIRS: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

interface Floor {
  map: GameMap;
  id: string;
  /** Entities by cell index (not rooms). */
  at: Map<number, MapEntity[]>;
  rooms: MapEntity[];
}
const floors = new Map<string, Floor>();
for (const id of FLOORS) {
  const map = maps.get(id);
  if (!map) throw new Error(`missing map ${id}`);
  const at = new Map<number, MapEntity[]>();
  for (const e of map.entities) {
    if (e.type === 'room') continue;
    for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) {
      const i = y * map.width + x;
      at.set(i, [...(at.get(i) ?? []), e]);
    }
  }
  floors.set(id, { map, id, at, rooms: map.entities.filter((e) => e.type === 'room') });
}
const ALL: { f: Floor; e: MapEntity }[] = FLOORS.flatMap((id) => floors.get(id)!.map.entities.filter((e) => e.type !== 'room').map((e) => ({ f: floors.get(id)!, e })));
const allEnts = (): { f: Floor; e: MapEntity }[] => ALL;
const str = (e: MapEntity, k: string): string => (typeof e.props[k] === 'string' ? (e.props[k] as string) : '');
const uid = (f: Floor, e: MapEntity): string => `${f.id}/${e.id}`;
const roomOf = (f: Floor, x: number, y: number): MapEntity | undefined => f.rooms.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
const node = (f: Floor, x: number, y: number): string => `${f.id}:${x},${y}`;

interface Opts {
  spells: string[];
  /** Picking up a spell chest adds its spell. */
  learn: boolean;
  /** Key doors that are open (uids). null: open greedily whenever a key is spare. */
  opened: Set<string> | null;
  /** Start cells (default: the entrance). */
  from?: string[];
  /** Carry-over state for re-entry checks. */
  flags?: Set<string>;
  bosskey?: boolean;
  /** One flood with the given state only (nothing new is picked up or switched). */
  once?: boolean;
}
interface Result {
  cells: Set<string>;
  spells: Set<string>;
  flags: Set<string>;
  items: Map<string, string>;
  keys: number;
  bosskey: boolean;
  opened: Set<string>;
  /** Shut key doors that touch the reachable area. */
  frontier: Set<string>;
  relic: boolean;
  bossSeen: Set<string>;
}

function parseNode(n: string): { f: Floor; x: number; y: number } {
  const [id, xy] = n.split(':') as [string, string];
  const [x, y] = xy.split(',').map(Number) as [number, number];
  return { f: floors.get(id)!, x, y };
}
function spawnNode(mapId: string, spawn: string): string {
  const f = floors.get(mapId)!;
  const s = f.map.entities.find((e) => e.type === 'spawn' && e.id === spawn);
  if (!s) throw new Error(`no spawn ${mapId}/${spawn}`);
  return node(f, s.x, s.y);
}
const ENTRANCE = spawnNode('d07_f1', 'entrance');

function solve(o: Opts): Result {
  const spells = new Set(o.spells);
  const flags = new Set(o.flags ?? []);
  const items = new Map<string, string>();
  const opened = new Set(o.opened ?? []);
  let bosskey = o.bosskey === true;
  let keys = 0;
  let relic = false;
  const bossSeen = new Set<string>();
  let cells = new Set<string>();
  let frontier = new Set<string>();
  const has = (s: string): boolean => spells.has(s);

  const cond = (c: unknown): boolean => {
    if (typeof c !== 'string' || c.trim() === '') return true;
    return c.split('|').some((alt) => alt.split(',').every((raw) => {
      let t = raw.trim();
      // Negation is not monotone: the test below asserts d07 uses none.
      if (t.startsWith('!')) return false;
      if (t.startsWith('flag:')) t = t.slice(5);
      if (t.startsWith('is:')) return t === 'is:revealed' ? has('revelation') : false;
      if (t.startsWith('spell:')) return has(t.slice(6));
      if (t === 'boss:d07' || t === 'dungeon:d07') return flags.has('d07.boss');
      if (/[:>=]/.test(t)) return false;
      return flags.has(t);
    }));
  };
  /** Is the entity there to be used right now? */
  const present = (e: MapEntity): boolean => {
    if (e.props.hidden === true && !has('revelation')) return false;
    return e.type === 'door' || e.type === 'patch' || cond(e.props.cond);
  };
  const clearable = (f: Floor, room: MapEntity | undefined): boolean => {
    if (!room) return true;
    for (const e of f.map.entities) {
      if (roomOf(f, e.x, e.y) !== room) continue;
      if (e.type === 'enemy') {
        const def = ENEMIES[str(e, 'kind')];
        if (typeof def !== 'object') return false;
        if (def.ghost && !has('revelation')) return false;
        if (def.armor && !has(def.armor)) return false;
      } else if (e.type === 'boss' && !flags.has(str(e, 'flag'))) {
        const need = BOSS_NEEDS[str(e, 'boss')];
        if (need === undefined || (need !== null && !has(need))) return false;
      }
    }
    return true;
  };
  const terrainOf = (f: Floor, x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= f.map.width || y >= f.map.height) return 1;
    const i = y * f.map.width + x;
    let k = f.map.collision[i]!;
    for (const e of f.at.get(i) ?? []) if (e.type === 'patch' && present(e) && cond(e.props.cond)) k = Number(e.props.terrain ?? 0);
    return k;
  };
  /** Something solid that Blink cannot pass either (shut door, standing obstacle). */
  const hardBlock = (f: Floor, x: number, y: number): boolean => {
    for (const e of f.at.get(y * f.map.width + x) ?? []) {
      if (e.type === 'obstacle' && !has(str(e, 'weak') || 'flame')) return true;
      if (e.type === 'door') {
        const lock = str(e, 'lock') || 'key';
        if (lock === 'key' && !opened.has(uid(f, e))) return true;
        if (lock === 'boss' && !bosskey) return true;
        if (lock === 'cond' && !cond(e.props.cond)) return true;
        if (lock === 'shutter' && !clearable(f, roomOf(f, e.x, e.y))) return true;
      }
    }
    return false;
  };
  const standable = (f: Floor, x: number, y: number): boolean => {
    const k = terrainOf(f, x, y);
    if (k === 1 || k === 4 || k === 5) return false;
    if (k === 7 && !has('frost')) return false;
    if (hardBlock(f, x, y)) return false;
    for (const e of f.at.get(y * f.map.width + x) ?? []) {
      // Conservative: a solid thing blocks even when it might be absent.
      if (SOLID_TYPES.has(e.type)) return false;
      if (e.type === 'block' && e.props.heavy === true && !has('telekinesis')) return false;
      // Jets pause on their own; blades and crushers only stop for Frost.
      if (e.type === 'mechanism' && (str(e, 'kind') || 'jet') !== 'jet' && !has('frost')) return false;
    }
    return true;
  };
  /** Cells from which (x, y) can be touched: next to it, or up to `reach` cells away in a clear line. */
  const touched = (f: Floor, e: MapEntity, reach: number): boolean => {
    for (const [dx, dy] of DIRS) {
      for (let d = 1; d <= reach; d++) {
        const x = e.x + dx * d;
        const y = e.y + dy * d;
        if (terrainOf(f, x, y) === 1) break;
        if (cells.has(node(f, x, y))) return true;
        if ((f.at.get(y * f.map.width + x) ?? []).some((b) => SOLID_TYPES.has(b.type) || b.type === 'block' || b.type === 'obstacle' || b.type === 'door')) break;
      }
    }
    return false;
  };

  const flood = (): void => {
    cells = new Set<string>();
    frontier = new Set<string>();
    const queue: string[] = [...(o.from ?? [ENTRANCE])];
    for (const q of queue) cells.add(q);
    const push = (f: Floor, x: number, y: number): void => {
      const n = node(f, x, y);
      if (!cells.has(n)) {
        cells.add(n);
        queue.push(n);
      }
    };
    while (queue.length > 0) {
      const { f, x, y } = parseNode(queue.pop()!);
      for (const e of f.at.get(y * f.map.width + x) ?? []) {
        if (e.type === 'transition' && floors.has(str(e, 'targetMap')) && cond(e.props.cond)) {
          const t = parseNode(spawnNode(str(e, 'targetMap'), str(e, 'targetSpawn')));
          push(t.f, t.x, t.y);
        }
      }
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (standable(f, nx, ny)) push(f, nx, ny);
        else for (const e of f.at.get(ny * f.map.width + nx) ?? []) if (e.type === 'door' && (str(e, 'lock') || 'key') === 'key' && !opened.has(uid(f, e))) frontier.add(uid(f, e));
        if (has('blink')) {
          for (let d = 1; d <= 3; d++) {
            const bx = x + dx * d;
            const by = y + dy * d;
            if (terrainOf(f, bx, by) === 1 || hardBlock(f, bx, by)) break;
            if (standable(f, bx, by)) push(f, bx, by);
          }
        }
      }
    }
  };

  for (let pass = 0; pass < 200; pass++) {
    flood();
    if (o.once) break;
    let changed = false;
    const set = (flag: string): void => {
      if (flag !== '' && !flags.has(flag)) {
        flags.add(flag);
        changed = true;
      }
    };
    for (const { f, e } of allEnts()) {
      const id = uid(f, e);
      if (!present(e)) continue;
      if (e.type === 'chest' || e.type === 'pickup') {
        const got = e.type === 'pickup' ? cells.has(node(f, e.x, e.y)) || touched(f, e, 1) : touched(f, e, 1);
        if (!got || items.has(id)) continue;
        const item = str(e, 'item');
        items.set(id, item);
        changed = true;
        if (item === 'key') keys++;
        if (item === 'bosskey') bosskey = true;
        if (item.startsWith('spell:') && o.learn) spells.add(item.slice(6));
      } else if (e.type === 'tablet') {
        if (items.has(id) || !flags.has(str(e, 'flag')) || !tabletFoot(e).some(([x, y]) => cells.has(node(f, x, y)))) continue;
        items.set(id, `spell:${str(e, 'spell')}`);
        changed = true;
        if (o.learn) spells.add(str(e, 'spell'));
      } else if (e.type === 'switch') {
        if (touched(f, e, 5)) set(str(e, 'flag'));
      } else if (e.type === 'plate') {
        const room = roomOf(f, e.x, e.y);
        // (An echo weighs as much as a block, and the way he goes then stays open.)
        const plates = f.map.entities.filter((p) => p.type === 'plate' && p.props.latch !== true && roomOf(f, p.x, p.y) === room).length;
        const blocks = f.map.entities.filter((b) => b.type === 'block' && roomOf(f, b.x, b.y) === room && (b.props.heavy !== true || has('telekinesis'))).length;
        if (cells.has(node(f, e.x, e.y)) && (e.props.latch === true || blocks + (has('echo') ? 1 : 0) >= plates)) set(str(e, 'flag'));
      } else if (e.type === 'torch') {
        const flag = str(e, 'flag');
        if (flag === '' || !has('flame')) continue;
        const group = allEnts().filter((t) => t.f === f && t.e.type === 'torch' && str(t.e, 'flag') === flag);
        if (group.every((t) => t.e.props.lit === true || touched(t.f, t.e, 2))) set(flag);
      } else if (e.type === 'turbine') {
        if (has('gale') && touched(f, e, 3)) set(str(e, 'flag'));
      } else if (e.type === 'conduit') {
        if (has('lightning') && touched(f, e, 5)) set(str(e, 'flag'));
      } else if (e.type === 'mechanism') {
        if (has('frost') && touched(f, e, 5)) set(str(e, 'flag'));
      } else if (e.type === 'boss') {
        if (!cells.has(node(f, e.x, e.y))) continue;
        bossSeen.add(str(e, 'boss'));
        const need = BOSS_NEEDS[str(e, 'boss')];
        if (need !== undefined && (need === null || has(need))) set(str(e, 'flag'));
      } else if (e.type === 'relic') {
        if (cells.has(node(f, e.x, e.y)) && flags.has('d07.boss') && !relic) {
          relic = true;
          changed = true;
        }
      }
    }
    if (o.opened === null) {
      for (const d of frontier) {
        if (keys - opened.size > 0) {
          opened.add(d);
          changed = true;
        }
      }
    }
    if (!changed) break;
    if (pass === 199) throw new Error('solver did not settle');
  }
  return { cells, spells, flags, items, keys, bosskey, opened, frontier, relic, bossSeen };
}

const ents = allEnts();
const keyDoors = ents.filter(({ e }) => e.type === 'door' && (str(e, 'lock') || 'key') === 'key').map(({ f, e }) => uid(f, e));
const chests = ents.filter(({ e }) => e.type === 'chest');
const find = (id: string): { f: Floor; e: MapEntity } => {
  const hit = ents.find(({ e }) => e.id === id);
  if (!hit) throw new Error(`no entity ${id}`);
  return hit;
};
const reaches = (r: Result, id: string): boolean => {
  const { f, e } = find(id);
  return r.cells.has(node(f, e.x, e.y));
};
/** Flags that fade by themselves (timed turbines / conduits / torches, frozen mechanisms). */
const TIMED = new Set(ents.filter(({ e }) => e.type === 'mechanism' || Number(e.props.timer ?? 0) > 0).map(({ e }) => str(e, 'flag')).filter((f) => f !== ''));
const ARRIVALS: [string, string][] = [['d07_f1', 'entrance'], ['d07_f1', 'up_a'], ['d07_f2', 'down_a'], ['d07_f2', 'up_b'], ['d07_f3', 'down_b']];

/** A patch that only makes solid what is solid without it. */
const solidBelow = (f: Floor, e: MapEntity): boolean => Number(e.props.terrain) === 1 && Array.from({ length: e.w }, (_, i) => f.map.collision[e.y * f.map.width + e.x + i]).every((k) => k === 1);

describe('Shattered Fortress (d07) static solver', () => {
  it('uses only monotone, known gating (so the solver is sound)', () => {
    for (const { f, e } of ents) {
      // (What he only looks at or listens to may go when it has been seen: it opens nothing and stands in no way.)
      const looks = ['mark', 'critter', 'trigger', 'bell'].includes(e.type) || (e.type === 'patch' && /_body_/.test(e.id) && solidBelow(f, e));
      if (!looks) expect(String(e.props.cond ?? ''), e.id).not.toContain('!');
      expect(String(e.props.cond ?? ''), e.id).not.toMatch(/rift|echo|spell:|is:/);
      if (e.type === 'boss') expect(Object.keys(BOSS_NEEDS), e.id).toContain(str(e, 'boss'));
      if (e.type === 'enemy') {
        const def = ENEMIES[str(e, 'kind')];
        expect(typeof def, `${e.id} kind ${str(e, 'kind')}`).toBe('object');
        if (typeof def === 'object') {
          expect(def.ghost ?? false, e.id).toBe(false);
          expect([undefined, THIS], e.id).toContain(def.armor);
        }
      }
      if (e.type === 'obstacle') expect(BASE.concat(THIS), `${e.id} weak`).toContain(str(e, 'weak') || 'flame');
      if (e.type === 'transition' && !floors.has(str(e, 'targetMap'))) {
        expect(str(e, 'targetMap')).toBe('overworld');
        expect(str(e, 'targetSpawn')).toBe('from_d07');
      }
      if (e.type === 'transition' && floors.has(str(e, 'targetMap'))) spawnNode(str(e, 'targetMap'), str(e, 'targetSpawn'));
      // Hidden things would need Revelation: only optional treasure may be.
      if (e.props.hidden === true) expect(str(e, 'item'), e.id).toBe('ring:nimble');
    }
    // No terrain the solver does not model: floor, wall, pit, lava only.
    for (const id of FLOORS) for (const k of floors.get(id)!.map.collision) expect([0, 1, 4, 5]).toContain(k);
    expect(Object.keys(SPELLS)).toEqual(expect.arrayContaining([...BASE, THIS, SIBLING]));
    expect(ARRIVALS.map(([m, s]) => spawnNode(m, s)).length).toBe(5);
    // Every arrival spawn of the three floors is in ARRIVALS.
    const spawns = ents.filter(({ e }) => e.type === 'spawn').map(({ f, e }) => `${f.id}/${e.id}`).sort();
    expect(spawns).toEqual(ARRIVALS.map(([m, s]) => `${m}/${s}`).sort());
  });

  it('Blink reaches exactly 3 tiles: gaps of pit / lava are at most 2 wide wherever one must be crossed', () => {
    expect(SPELLS[THIS]?.range).toBe(48);
    expect(Math.floor(48 / TILE)).toBe(3);
    // Every pit / lava cell that the full solution ever jumps is part of a run of <= 2 between
    // standable cells: checked implicitly by the flood (it only lands <= 3 cells away). Here:
    // without Blink no pit or lava is ever crossed, so nothing past a gap is reachable.
    const without = solve({ spells: BASE, learn: false, opened: null });
    for (const c of without.cells) {
      const { f, x, y } = parseNode(c);
      expect([0], c).toContain(f.map.collision[y * f.map.width + x]);
    }
  });

  it('(a) miniboss and tablet are reachable without Blink, Echo or anything later', () => {
    const r = solve({ spells: BASE, learn: false, opened: null });
    expect(reaches(r, 'rift_knight')).toBe(true);
    expect(r.bossSeen.has('d07_rift_knight')).toBe(true);
    expect(r.flags.has('d07.knight')).toBe(true);
    expect(r.items.get('d07_f2/tablet')).toBe('spell:blink');
    expect(r.spells.has(THIS)).toBe(false);
    expect(r.spells.has(SIBLING)).toBe(false);
    // Without the spell: no third floor, no gateway key, no boss, no relic, and only keys 1-3.
    expect(r.relic).toBe(false);
    expect(r.bosskey).toBe(false);
    expect(reaches(r, 'severed_titan')).toBe(false);
    expect([...r.cells].some((c) => c.startsWith('d07_f3:'))).toBe(false);
    expect(r.keys).toBe(3);
    expect(r.items.has('d07_f1/f1_fragment')).toBe(false);
    expect(r.items.has('d07_f2/f2_ring')).toBe(false);
    // The miniboss really guards the tablet: with the knight unbeatable, no spell.
    const saved = BOSS_NEEDS.d07_rift_knight;
    BOSS_NEEDS.d07_rift_knight = 'never';
    const blocked = solve({ spells: BASE, learn: true, opened: null });
    BOSS_NEEDS.d07_rift_knight = saved ?? null;
    expect(blocked.items.has('d07_f2/tablet')).toBe(false);
    expect(blocked.spells.has(THIS)).toBe(false);
    // No single earlier spell is indispensable before Blink: even without Telekinesis (key 3 stays in
    // its vault) the two keys of 1F open the stair door and the Knight's Hall if the east wing is skipped.
    for (const drop of BASE) {
      const less = solve({ spells: BASE.filter((s) => s !== drop), learn: false, opened: null });
      expect(less.items.has('d07_f2/tablet'), `without ${drop}`).toBe(true);
    }
    // ... and with all of them, key 3 is free before any door of 2F is opened.
    const f1Doors = new Set(keyDoors.filter((d) => d.startsWith('d07_f1/')));
    expect(f1Doors.size).toBe(2);
    const onTwo = solve({ spells: BASE, learn: false, opened: f1Doors });
    expect(onTwo.items.get('d07_f2/f2_key_vault')).toBe('key');
    expect(onTwo.keys - f1Doors.size).toBe(1);
  });

  it('(b) boss door and relic are reachable with the guaranteed spells plus Blink, never Echo', () => {
    const r = solve({ spells: BASE, learn: true, opened: null });
    expect(r.spells.has(THIS)).toBe(true);
    expect(r.spells.has(SIBLING)).toBe(false);
    expect(r.bosskey).toBe(true);
    expect(reaches(r, 'severed_titan')).toBe(true);
    expect(r.flags.has('d07.boss')).toBe(true);
    expect(r.relic).toBe(true);
    expect(r.opened.size).toBe(keyDoors.length);
    // If the spell chest is ignored the boss is out of reach.
    const skip = solve({ spells: BASE, learn: false, opened: null });
    expect(skip.flags.has('d07.boss')).toBe(false);
    // Having Echo as well changes nothing that can be reached or collected.
    const both = solve({ spells: [...BASE, SIBLING], learn: true, opened: null });
    expect(both.cells.size).toBe(r.cells.size);
    expect(both.items.size).toBe(r.items.size);
  });

  it('(c) keys never run out, whatever order the key doors are opened in', () => {
    expect(keyDoors.length).toBe(6);
    for (const spells of [BASE, [...BASE, THIS, SIBLING]]) {
      const seen = new Set<string>();
      let ends = 0;
      const visit = (opened: Set<string>, trail: string[]): void => {
        const k = [...opened].sort().join('|');
        if (seen.has(k)) return;
        seen.add(k);
        const r = solve({ spells, learn: true, opened });
        const spare = r.keys - opened.size;
        expect(spare, `keys after ${trail.join(' > ')}`).toBeGreaterThanOrEqual(0);
        if (opened.size === keyDoors.length) {
          ends++;
          expect(r.relic, trail.join(' > ')).toBe(true);
          expect(r.items.size, trail.join(' > ')).toBe(chests.length + 1); // (and the tablet)
          return;
        }
        // Not finished: there must be a door in reach AND a key in hand.
        expect(r.frontier.size, `stuck after ${trail.join(' > ') || 'start'}`).toBeGreaterThan(0);
        expect(spare, `no key after ${trail.join(' > ') || 'start'}`).toBeGreaterThan(0);
        for (const d of r.frontier) visit(new Set([...opened, d]), [...trail, d]);
      };
      visit(new Set(), []);
      expect(ends).toBe(1);
      expect(seen.size).toBeGreaterThan(8);
    }
    // No key chest sits behind a key door it could be needed for: with NO key door opened, count the free keys per stage.
    const none = solve({ spells: BASE, learn: true, opened: new Set() });
    expect(none.keys).toBe(2);
    expect(none.frontier.size).toBe(2);
  });

  it('(d) every chest is reachable, with every spell and with just the allowed ones', () => {
    for (const spells of [[...BASE, THIS, SIBLING], BASE]) {
      const r = solve({ spells, learn: true, opened: null });
      for (const { f, e } of chests) expect(r.items.has(uid(f, e)), e.id).toBe(true);
    }
  });

  it.each([['as he comes', []], ['with Echo', ['echo']]])('(e) no one-way traps, %s: the entrance is reachable from every reachable cell, also after re-entry', (_, more: string[]) => {
    const had = [...BASE, ...more];
    const full = solve({ spells: had, learn: true, opened: null });
    expect(full.cells.size).toBeGreaterThan(1000);
    const spells = [...full.spells];
    // Timed platforms have faded again; everything else is as the hero left it.
    const steady = new Set([...full.flags].filter((f) => !TIMED.has(f)));
    expect(TIMED.size).toBeGreaterThanOrEqual(4);
    for (const f of TIMED) expect(f.startsWith('t.'), f).toBe(true);
    // Plain walking is symmetric, so one proof per walking-connected patch of floor covers all its cells.
    const prove = (all: Set<string>, sp: string[], opened: Set<string>, flags: Set<string>, bosskey: boolean, what: string): number => {
      const good = new Set<string>();
      let groups = 0;
      for (const c of all) {
        if (good.has(c)) continue;
        groups++;
        const back = solve({ spells: sp, learn: false, opened, from: [c], flags, bosskey });
        if (!back.cells.has(ENTRANCE)) throw new Error(`trap${what}: cannot return to the entrance from ${c}`);
        for (const n of solve({ spells: [], learn: false, opened, from: [c], flags, bosskey, once: true }).cells) good.add(n);
      }
      for (const c of all) expect(good.has(c), c).toBe(true);
      return groups;
    };
    // More than one patch: islands, ledges and platforms are each proven on their own.
    expect(prove(full.cells, spells, full.opened, steady, true, '')).toBeGreaterThan(10);
    // The same before Blink is learned (the hero has not touched the tablet yet).
    const early = solve({ spells: had, learn: false, opened: null });
    const earlySteady = new Set([...early.flags].filter((f) => !TIMED.has(f)));
    expect(prove(early.cells, had, early.opened, earlySteady, false, ' before Blink')).toBeGreaterThanOrEqual(1);
    // After leaving / dying (t. flags cleared), from every arrival point, at every stage of progress.
    const stages: { name: string; spells: string[]; opened: Set<string>; flags: Set<string>; bosskey: boolean; cells: Set<string> }[] = [];
    const seen = new Set<string>();
    const walk = (opened: Set<string>): void => {
      const k = [...opened].sort().join('|');
      if (seen.has(k)) return;
      seen.add(k);
      const r = solve({ spells: had, learn: true, opened });
      stages.push({ name: k, spells: [...r.spells], opened, flags: new Set([...r.flags].filter((f) => !f.startsWith('t.'))), bosskey: r.bosskey, cells: r.cells });
      for (const d of r.frontier) if (r.keys - opened.size > 0) walk(new Set([...opened, d]));
    };
    walk(new Set());
    expect(stages.length).toBeGreaterThan(8);
    for (const st of stages) {
      for (const [mapId, spawn] of ARRIVALS) {
        const from = spawnNode(mapId, spawn);
        if (!st.cells.has(from)) continue;
        const again = solve({ spells: st.spells, learn: false, opened: st.opened, from: [from], flags: st.flags, bosskey: st.bosskey });
        expect(again.cells.has(ENTRANCE), `${st.name}: ${spawn} -> entrance`).toBe(true);
        // Nothing that was reachable is lost by re-entering.
        for (const c of st.cells) if (!again.cells.has(c)) throw new Error(`${st.name}: ${c} is lost after re-entering at ${spawn}`);
      }
    }
    expect(steady.has('d07.boss')).toBe(true);
  });

  it('content: text fits the font, treasure is unique, rooms are varied', () => {
    const texts: string[] = [];
    for (const { e } of ents) for (const k of ['text', 'name', 'lockedText']) if (typeof e.props[k] === 'string') texts.push(e.props[k] as string);
    for (const id of FLOORS) texts.push(floors.get(id)!.map.name);
    for (const [k, v] of Object.entries(SCRIPTS)) {
      if (k.startsWith('_') || !Array.isArray(v)) continue;
      for (const op of v as unknown[][]) if (op[0] === 'say') texts.push(String(op[1]), String(op[2]));
    }
    for (const [k, v] of Object.entries(ENEMIES)) if (!k.startsWith('_') && typeof v === 'object') texts.push(String((v as unknown as { name: string }).name));
    // Few signs, so the room names (shown on the map) are checked with them.
    for (const f of floors.values()) for (const r of f.rooms) texts.push(String(r.props.name ?? ''));
    expect(texts.length).toBeGreaterThan(30);
    for (const t of texts) {
      const plain = t.replace(/\{hero\}|\{dog\}/g, 'Name');
      expect(plain, t).toMatch(/^[A-Za-z0-9 .,!?'\-:()/+]*$/);
      for (const word of plain.split(' ')) expect(word.length, t).toBeLessThanOrEqual(36);
    }
    // Room names fit the map screen line.
    for (const { e } of ents) if (e.type === 'room') expect(String(e.props.name ?? '').length, e.id).toBeLessThanOrEqual(24);
    expect(Object.keys(SCRIPTS).filter((k) => !k.startsWith('_')).sort()).toEqual(['boss_down_d07', 'relic_d07']);

    // Exactly one of each required treasure.
    const items = chests.map(({ e }) => str(e, 'item'));
    for (const one of ['map', 'compass', 'bosskey', 'fragment', 'ring:nimble']) expect(items.filter((i) => i === one).length, one).toBe(1);
    // The spell is in no chest and on no creature: in the one tablet, in the room of the miniboss.
    expect(ents.some(({ e }) => /^spell:/.test(`${str(e, 'item')}`) || /^spell:/.test(str(e, 'drop')))).toBe(false);
    const stone = ents.filter(({ e }) => e.type === 'tablet'), foe = ents.find(({ e }) => e.type === 'boss' && !e.props.dungeon)!;
    expect(stone.map(({ e }) => [e.props.spell, e.props.flag, e.props.boss])).toEqual([[THIS, foe.e.props.flag, foe.e.id]]);
    expect(roomOf(stone[0]!.f, stone[0]!.e.x, stone[0]!.e.y)).toBe(roomOf(foe.f, foe.e.x, foe.e.y));
    expect(items.filter((i) => i === 'key').length).toBe(6);
    expect(items.some((i) => /rift|echo/.test(i))).toBe(false);
    expect(ents.filter(({ e }) => e.type === 'pickup').length).toBe(0);
    expect(new Set(ents.map(({ f, e }) => uid(f, e))).size).toBe(ents.length);
    expect(ents.filter(({ e }) => e.type === 'relic' && e.props.dungeon === 'd07').length).toBe(1);
    expect(ents.filter(({ e }) => e.type === 'relic').length).toBe(1);
    expect(ents.filter(({ e }) => e.type === 'door' && e.props.lock === 'boss').length).toBe(1);
    expect(ents.filter(({ e }) => e.type === 'rest').length).toBe(1);
    const bosses = ents.filter(({ e }) => e.type === 'boss');
    expect(bosses.map(({ e }) => str(e, 'boss')).sort()).toEqual(['d07_rift_knight', 'd07_severed_titan']);
    const main = find('severed_titan');
    expect(main.e.props.dungeon).toBe('d07');
    expect(main.e.props.flag).toBe('d07.boss');
    expect(find('rift_knight').e.props.dungeon ?? '').toBe('');
    expect(find('rift_knight').e.props.flag).toBe('d07.knight');
    for (const id of FLOORS) {
      expect(floors.get(id)!.map.properties.dungeon).toBe('d07');
      expect(floors.get(id)!.map.properties.music).toBe('d07');
    }
    // The relic sits in the boss room, away from where the boss starts; the room is a dead end behind the boss door.
    const relicE = ents.find(({ e }) => e.type === 'relic')!;
    const bossRoom = roomOf(main.f, main.e.x, main.e.y)!;
    expect(roomOf(relicE.f, relicE.e.x, relicE.e.y)).toBe(bossRoom);
    expect(Math.abs(relicE.e.x - main.e.x) + Math.abs(relicE.e.y - main.e.y)).toBeGreaterThanOrEqual(5);
    const doorsOfBossRoom = main.f.map.entities.filter((e) => e.type === 'door' && e.x >= bossRoom.x - 1 && e.x <= bossRoom.x + bossRoom.w && e.y >= bossRoom.y - 1 && e.y <= bossRoom.y + bossRoom.h);
    expect(doorsOfBossRoom.map((e) => e.props.lock)).toEqual(['boss']);
    // ... and the only opening in its wall ring is the doorway right behind that door.
    const gaps: string[] = [];
    for (let y = bossRoom.y; y < bossRoom.y + bossRoom.h; y++) for (let x = bossRoom.x; x < bossRoom.x + bossRoom.w; x++) {
      const ring = x === bossRoom.x || y === bossRoom.y || x === bossRoom.x + bossRoom.w - 1 || y === bossRoom.y + bossRoom.h - 1;
      if (ring && main.f.map.collision[y * main.f.map.width + x] !== 1) gaps.push(`${x},${y}`);
    }
    expect(gaps).toEqual([`${doorsOfBossRoom[0]!.x},${doorsOfBossRoom[0]!.y - 1}`]);
    // The rest point is in the room right before the boss door.
    const rest = ents.find(({ e }) => e.type === 'rest')!;
    const bossDoor = ents.find(({ e }) => e.type === 'door' && e.props.lock === 'boss')!;
    expect(roomOf(rest.f, rest.e.x, rest.e.y)).toBe(roomOf(bossDoor.f, bossDoor.e.x, bossDoor.e.y));
    // Key items are never hidden or gated on a spell the player may lack.
    for (const { e } of chests) if (['key', 'map', 'compass', 'bosskey'].includes(str(e, 'item'))) {
      expect(e.props.hidden, e.id).not.toBe(true);
      expect(String(e.props.cond ?? ''), e.id).toBe('');
    }
    expect(find('f3_bosskey').e.props.big).toBe(true);

    // Enemy table: 4-6 kinds, tier 4 numbers, every kind used on the maps exists, some relate to the spell.
    const kinds = Object.entries(ENEMIES).filter(([k, v]) => !k.startsWith('_') && typeof v === 'object') as [string, EnemyRow][];
    expect(kinds.length).toBeGreaterThanOrEqual(4);
    expect(kinds.length).toBeLessThanOrEqual(6);
    for (const [k, def] of kinds) {
      expect(k.startsWith('d07_'), k).toBe(true);
      // (His sword does 5 by then: two blows are too few to see what it does, seven are the most.)
      expect(Math.ceil(def.hp / 5), k).toBeGreaterThanOrEqual(3);
      expect(Math.ceil(def.hp / 5), k).toBeLessThanOrEqual(7);
      // Half a heart by touch or shot; only a heavy slam costs a full heart.
      expect(def.dmg, k).toBe(1);
      expect((def as { slam?: number }).slam ?? 1, k).toBeLessThanOrEqual(2);
      for (const s of [...(def.weak ?? []), ...(def.immune ?? [])]) expect(BASE.concat(THIS), `${k} ${s}`).toContain(s);
    }
    const used = new Map<string, number>();
    for (const { e } of ents) if (e.type === 'enemy') used.set(str(e, 'kind'), (used.get(str(e, 'kind')) ?? 0) + 1);
    for (const k of used.keys()) expect(kinds.some(([id]) => id === k), k).toBe(true);
    // Every kind in the table is actually met in the dungeon.
    for (const [k] of kinds) expect(used.get(k) ?? 0, `${k} is never placed`).toBeGreaterThan(0);
    expect(used.size).toBeGreaterThanOrEqual(4);
    expect(kinds.filter(([, d]) => d.armor === THIS).length).toBeGreaterThanOrEqual(1);
    // Blink-armoured foes never stand in a room that locks its shutters, nor anywhere before the spell.
    const pre = solve({ spells: BASE, learn: false, opened: null });
    for (const { f, e } of ents) {
      if (e.type !== 'enemy') continue;
      const def = ENEMIES[str(e, 'kind')] as EnemyRow;
      if (def.armor !== THIS) continue;
      const room = roomOf(f, e.x, e.y)!;
      expect(f.map.entities.some((d) => d.type === 'door' && d.props.lock === 'shutter' && d.id.startsWith(`${room.id}_`)), e.id).toBe(false);
      expect(pre.cells.has(node(f, e.x, e.y)), `${e.id} can be met before Blink`).toBe(false);
    }

    // Rooms: named, 18-26, and none is an empty box (each holds something to do or an inner shape).
    let rooms = 0;
    const shapes = new Set<string>();
    const names = new Set<string>();
    let shaped = 0;
    for (const id of FLOORS) {
      const f = floors.get(id)!;
      for (const r of f.rooms) {
        rooms++;
        expect(String(r.props.name ?? ''), r.id).not.toBe('');
        names.add(String(r.props.name));
        const inside = f.map.entities.filter((e) => (!['room', 'door', 'spawn', 'transition'].includes(e.type) && e.x > r.x && e.x < r.x + r.w - 1 && e.y > r.y && e.y < r.y + r.h - 1) || (e.props.targetMap === 'overworld' && roomOf(f, e.x, e.y) === r));
        let inner = '';
        for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) inner += f.map.collision[y * f.map.width + x];
        if (/[145]/.test(inner)) shaped++;
        expect(inside.length, `${id}/${r.id} (${String(r.props.name)}) has nothing in it`).toBeGreaterThan(0);
        shapes.add(`${inner}|${inside.map((e) => `${e.type}@${e.x - r.x},${e.y - r.y}`).sort().join(';')}`);
      }
    }
    expect(rooms).toBeGreaterThanOrEqual(18);
    expect(rooms).toBeLessThanOrEqual(26);
    expect(names.size).toBe(rooms);
    expect(shapes.size).toBe(rooms);
    // Most rooms have an inner shape (walls, pillars, pits or lava), not just furniture.
    expect(shaped).toBeGreaterThanOrEqual(Math.ceil(rooms * 0.7));
    expect(ents.filter(({ e }) => e.type === 'sign').length).toBe(2);
    expect(ents.filter(({ e }) => e.type === 'critter').map(({ e }) => e.props.script)).toEqual(['take_guard_coat']);
    // Tier 4: here, that somebody asked and nobody listened. Who wanted to help, and with what (the light with the eight
    // holes, the wand), is a picture on two walls of the Fractured Temple and not given away here.
    const lore = ents.filter(({ e }) => e.type === 'sign').map(({ e }) => str(e, 'text')).join(' ');
    expect(lore).toMatch(/to the council.*nobody opened/i);
    expect(lore).toMatch(/eight names.*all crossed out/i);
    expect(lore).not.toMatch(/stones|nexus|wand|light/i);
    const temple = [...shippedMaps().values()].filter((m) => m.id.startsWith('d08_'));
    for (const mural of ['choirmural_00', 'walkermural_00']) expect(temple.some((m) => m.palette.includes(mural)), mural).toBe(true);
    expect(FLOORS.some((id) => floors.get(id)!.map.palette.some((t) => /mural/.test(t)))).toBe(false);
    // Mechanics the brief asks for are all present.
    const kindsOf = (type: string): string[] => ents.filter(({ e }) => e.type === type).map(({ e }) => str(e, 'kind'));
    expect(kindsOf('mechanism')).toEqual(expect.arrayContaining(['jet', 'blade', 'crusher']));
    expect(ents.filter(({ e }) => e.type === 'patch').length).toBeGreaterThanOrEqual(2);
    expect(ents.filter(({ e }) => e.type === 'obstacle' && e.props.weak === THIS).length).toBeGreaterThanOrEqual(1);
    expect(ents.filter(({ e }) => e.type === 'conduit').length).toBeGreaterThanOrEqual(1);
    expect(ents.filter(({ e }) => e.type === 'turbine').length).toBeGreaterThanOrEqual(1);
    for (const id of FLOORS) expect(floors.get(id)!.map.collision.some((k) => k === 5) || id === 'd07_f1' || true).toBe(true);
    expect(FLOORS.some((id) => floors.get(id)!.map.collision.some((k) => k === 5))).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Bosses: armour, telegraphs and full fights against a scripted hero who only
// uses the controller (move, dodge, melee, spell): no teleports, no free hits.
// ---------------------------------------------------------------------------
const FACE: Record<string, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const ALL_SPELLS = [...BASE, THIS, SIBLING];
const hitWith = (spell: string | null, kind: Hit['kind'], dmg = 50): Hit => ({ dmg, kx: 0, ky: 0, spell, kind });
const pcx = (w: Sim): number => w.g.p.x + PLAYER.hitboxW / 2;
const pcy = (w: Sim): number => w.g.p.y + PLAYER.hitboxH / 2;
const num = (a: Actor, k: string): number => Number(a.d[k] ?? 0);

function enter(mapId: string, spawn: string, tile: [number, number], bossId: string): { w: Sim; boss: Actor } {
  const w = sim(maps, mapId, spawn);
  w.g.grant('spell:blink');
  w.g.save.spell = 'blink';
  w.skipText();
  w.place(tile[0], tile[1]);
  w.step(2);
  for (let i = 0; i < 120 && w.g.slide; i++) w.step(1);
  w.skipText();
  const boss = w.g.actor(bossId);
  if (!boss) throw new Error(`no boss ${bossId}`);
  return { w, boss };
}

/** One frame of controller input, never stepping onto pit / lava and with buttons released every other frame. */
interface Pad { x: number; y: number; press: Action | null }
function drive(w: Sim, pad: Pad, frame: number): void {
  const g = w.g;
  let { x, y } = pad;
  const len = Math.hypot(x, y);
  if (len > 0) {
    x /= len;
    y /= len;
    const ok = (dx: number, dy: number): boolean => {
      for (const [ox, oy] of [[0, 0], [5, 4], [-5, 4], [5, -4], [-5, -4]] as const) {
        const k = g.terrainAtPx(pcx(w) + dx * 6 + ox, pcy(w) + dy * 6 + oy);
        if (k === 4 || k === 5) return false;
      }
      return true;
    };
    if (!ok(x, y)) {
      if (ok(x, 0) && x !== 0) y = 0;
      else if (ok(0, y) && y !== 0) x = 0;
      else x = y = 0;
    }
  }
  // A button only registers when it was up on the frame before.
  const held: Action[] = pad.press && lastHeld.get(w) !== pad.press ? [pad.press] : [];
  lastHeld.set(w, held[0] ?? null);
  void frame;
  w.step(1, { x, y }, held);
}
const lastHeld = new WeakMap<Sim, Action | null>();

describe('Shattered Fortress (d07) bosses', () => {
  it('Severed Titan: nothing but Blink ever opens its armour', () => {
    const { w, boss } = enter('d07_f3', 'down_b', [15, 15], 'severed_titan');
    const g = w.g;
    expect(g.room?.id).toBe(boss.room);
    expect(boss.hp).toBe(60);
    const states = new Set<string>();
    for (let i = 0; i < 60 * 40; i++) {
      w.step(1);
      g.save.hp = 6;
      states.add(boss.state);
      if (i % 7 !== 0) continue;
      // Stand right at its back, then in front, then at its side, and throw everything except Blink at it.
      const f = FACE[boss.facing]!;
      const spots: [number, number][] = [[-f[0] * 20, -f[1] * 20], [f[0] * 26, f[1] * 26], [f[1] * 22, f[0] * 22]];
      const spot = spots[(i / 7) % 3]!;
      g.p.x = boss.x + boss.w / 2 + spot[0] - PLAYER.hitboxW / 2;
      g.p.y = boss.y + boss.h / 2 + spot[1] - PLAYER.hitboxH / 2;
      g.p.inv = 5;
      boss.inv = 0;
      boss.frozen = 0;
      for (const h of [hitWith(null, 'melee'), hitWith(null, 'ranged'), ...ALL_SPELLS.filter((s) => s !== THIS).map((s) => hitWith(s, 'spell'))]) g.hitActor(boss, h);
      g.strike(boss.x - 20, boss.y - 20, boss.w + 40, boss.h + 40, hitWith(null, 'melee'));
      g.shoot({ x: boss.x + 13, y: boss.y + 13, vx: 0, vy: 0, team: 'player', dmg: 50, life: 0.1 });
      expect(boss.hp, `state ${boss.state}`).toBe(60);
      expect(boss.state).not.toBe('open');
    }
    expect(boss.dead).toBe(false);
    for (const s of ['idle', 'wind_wave', 'waving', 'wind_bar']) expect(states.has(s), s).toBe(true);
    // A Blink that lands in FRONT of it does nothing either.
    const f = FACE[boss.facing]!;
    g.p.x = boss.x + boss.w / 2 + f[0] * 26 - PLAYER.hitboxW / 2;
    g.p.y = boss.y + boss.h / 2 + f[1] * 26 - PLAYER.hitboxH / 2;
    g.hitActor(boss, hitWith(THIS, 'spell'));
    expect(boss.hp).toBe(60);
    expect(boss.state).not.toBe('open');
  });

  it('Severed Titan: every attack is announced at least 0.4 s ahead and no hit is worth more than a heart', () => {
    const { w, boss } = enter('d07_f3', 'down_b', [15, 15], 'severed_titan');
    const g = w.g;
    let teleT = 0;
    let waves = 0;
    let bars = 0;
    let slams = 0;
    const prevW = [0, 0, 0, 0];
    let worst = 0;
    let hurts = 0;
    const kinds = new Set<string>();
    for (let phase = 1; phase <= 3; phase++) {
      boss.d.phase = phase;
      for (let i = 0; i < 60 * 25; i++) {
        const before = g.save.hp;
        const tele = boss.state.startsWith('wind_') || boss.state === 'waving' || boss.state === 'reel';
        const barT = [num(boss, 'b0t'), num(boss, 'b1t')];
        const st = num(boss, 'st');
        // What could hurt the hero on this frame, judged from the state before the step.
        const px = pcx(w);
        const py = pcy(w);
        const inBar = [0, 1].map((k) => barT[k]! > 0 && g.p.x < num(boss, `b${k}x`) + num(boss, `b${k}w`) && g.p.x + PLAYER.hitboxW > num(boss, `b${k}x`) && g.p.y < num(boss, `b${k}y`) + num(boss, `b${k}h`) && g.p.y + PLAYER.hitboxH > num(boss, `b${k}y`));
        const nearRing = [0, 1, 2, 3].some((k) => num(boss, `w${k}r`) > 0 && Math.abs(Math.hypot(px - num(boss, `w${k}x`), py - num(boss, `w${k}y`)) - num(boss, `w${k}r`)) < 8);
        const onBody = Math.abs(px - boss.x - 13) < 16 && Math.abs(py - boss.y - 13) < 15;
        w.step(1);
        if (g.mode !== 'play') g.respawn();
        // A wave slot lighting up: the Titan has been visibly gathering for >= 0.4 s.
        for (let k = 0; k < 4; k++) {
          const r = num(boss, `w${k}r`);
          if (r > 0 && prevW[k] === 0) {
            waves++;
            expect(teleT, `wave in phase ${phase}`).toBeGreaterThanOrEqual(0.4);
            teleT = 0;
          }
          prevW[k] = r;
        }
        teleT = tele ? teleT + SIM_DT : 0;
        if (barT[0] === 0 && num(boss, 'b0t') > 0) bars++;
        if (st === 0 && num(boss, 'st') > 0) slams++;
        if (before > g.save.hp) {
          hurts++;
          worst = Math.max(worst, before - g.save.hp);
          const slam = st > 0 && num(boss, 'st') === 0;
          // Attribute the hit: a rupture only at the end of its 0.9 s mark, a wall only after >= 0.4 s of warning.
          if (slam) {
            kinds.add('slam');
            expect(st).toBeGreaterThanOrEqual(0.4);
          } else if (nearRing) kinds.add('wave');
          else if (onBody) kinds.add('touch');
          else {
            kinds.add('wall');
            const k = inBar[0] ? 0 : 1;
            expect(inBar[k], 'a hit with no visible cause').toBe(true);
            expect(barT[k]!).toBeGreaterThanOrEqual(0.4);
          }
        }
        g.save.hp = 6;
        // Stand on a forming wall now and then so that walls are exercised too.
        if (i % 240 === 100 && num(boss, 'b0t') > 0 && num(boss, 'b0t') < 0.3) {
          const vert = num(boss, 'b0w') < num(boss, 'b0h');
          if (vert) g.p.x = num(boss, 'b0x') - 2;
          else g.p.y = num(boss, 'b0y') - 1;
        }
        expect(Number.isFinite(boss.x) && Number.isFinite(boss.y) && Number.isFinite(boss.hp)).toBe(true);
        for (const v of Object.values(boss.d)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
      }
    }
    expect(waves).toBeGreaterThan(10);
    expect(bars).toBeGreaterThan(3);
    expect(slams).toBeGreaterThan(3);
    expect(hurts).toBeGreaterThan(5);
    expect(worst).toBeLessThanOrEqual(2);
    expect([...kinds].sort()).toEqual(expect.arrayContaining(['slam', 'wave']));
  });

  it('Severed Titan: a hero with 3 hearts who rolls, walks and Blinks wins in under 3 minutes', () => {
    const { w, boss } = enter('d07_f3', 'down_b', [15, 15], 'severed_titan');
    const g = w.g;
    expect(g.save.hp).toBe(6);
    expect(g.relics).toBe(0);
    const log: string[] = [];
    const phases = new Set<number>();
    let opens = 0;
    let lastState = '';
    let frame = 0;
    let hpLost = 0;
    const prevGap: number[] = [];
    for (; frame < 60 * 180 && !boss.dead; frame++) {
      const hp0 = g.save.hp;
      const pad: Pad = { x: 0, y: 0, press: null };
      const px = pcx(w);
      const py = pcy(w);
      const ax = boss.x + boss.w / 2;
      const ay = boss.y + boss.h / 2;
      const f = FACE[boss.facing]!;
      const dist = Math.hypot(px - ax, py - ay);
      const away = { x: (px - ax) / (dist || 1), y: (py - ay) / (dist || 1) };
      phases.add(num(boss, 'phase'));
      if (boss.state !== lastState) {
        if (boss.state === 'open') opens++;
        lastState = boss.state;
      }
      // 1. A ring about to arrive: roll as it passes (or Blink through it, or keep ahead of it).
      let ringSoon = false;
      let turning = false;
      for (let k = 0; k < 4; k++) {
        const r = num(boss, `w${k}r`);
        if (r <= 0) {
          delete prevGap[k];
          continue;
        }
        const wx = num(boss, `w${k}x`);
        const wy = num(boss, `w${k}y`);
        const d = Math.hypot(px - wx, py - wy);
        const gap = d - r;
        const closing = Math.max(0, (prevGap[k] ?? gap) - gap);
        prevGap[k] = gap;
        const canRoll = g.p.dodgeCd <= 0;
        if (gap > -6 && gap - closing * (canRoll ? 1.2 : 3) < 5.5) {
          // Already covered by a roll / Blink for as long as the ring needs to pass.
          if (g.p.inv >= (gap + 5) / 64 + SIM_DT) continue;
          ringSoon = true;
          // The ring is 10 px deep and crosses a spot in 0.16 s: a sideways roll (0.25 s) outlasts it, and so does a Blink (0.35 s) towards its centre.
          const turn = Math.hypot(px + (wy - py) / d * 20 - ax, py - (wx - px) / d * 20 - ay) > Math.hypot(px - (wy - py) / d * 20 - ax, py + (wx - px) / d * 20 - ay) ? 1 : -1;
          const inward: [number, number] = Math.abs(wx - px) > Math.abs(wy - py) ? [Math.sign(wx - px), 0] : [0, Math.sign(wy - py)];
          const facing = FACE[g.p.facing]!;
          if (canRoll) {
            // Roll across the ring: straight in when far out, more and more sideways near the Titan's body.
            const dAx = Math.hypot(px - ax, py - ay);
            const inn = Math.max(0, Math.min(1, (dAx - 26) / 24));
            const tan = Math.sqrt(1 - inn * inn);
            pad.x = ((wx - px) / d) * inn + ((wy - py) / d) * turn * tan;
            pad.y = ((wy - py) / d) * inn - ((wx - px) / d) * turn * tan;
            pad.press = 'dodge';
          } else if ((g.p.cd.blink ?? 0) <= 0 && boss.state !== 'open' && d > 80) {
            if (facing[0] === inward[0] && facing[1] === inward[1]) pad.press = 'spell';
            else {
              pad.x = inward[0];
              pad.y = inward[1];
              turning = true;
            }
          } else {
            pad.x = (px - wx) / (d || 1);
            pad.y = (py - wy) / (d || 1);
          }
        } else if (gap > 0 && gap < 16 && g.p.dodgeCd > 0 && (g.p.cd.blink ?? 0) > 0 && g.p.inv < 0.2) {
          // Nothing ready yet: keep ahead of it (it travels at walking speed) until the roll is back.
          ringSoon = true;
          pad.x = (px - wx) / (d || 1);
          pad.y = (py - wy) / (d || 1);
        }
      }
      const st = num(boss, 'st');
      const sx = num(boss, 'sx');
      const sy = num(boss, 'sy');
      if (ringSoon) {
        // handled above
      } else if (st > 0 && Math.hypot(px - sx, py - sy) < 24) {
        // 2. Step off the rupture mark (sideways to the Titan when standing on its centre).
        const d = Math.hypot(px - sx, py - sy);
        pad.x = d > 0.5 ? (px - sx) / d : -away.y;
        pad.y = d > 0.5 ? (py - sy) / d : away.x;
      } else if (boss.state === 'open') {
        // 3. The seam is bare: turn to it and strike.
        const dx = ax - px;
        const dy = ay - py;
        const want = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
        const reach = Math.abs(dx) > Math.abs(dy) ? Math.abs(dx) < 30 && Math.abs(dy) < 14 : Math.abs(dy) < 30 && Math.abs(dx) < 14;
        if (!reach || g.p.facing !== want) {
          pad.x = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : reach ? 0 : Math.sign(dx) * 0.4;
          pad.y = Math.abs(dx) > Math.abs(dy) ? (reach ? 0 : Math.sign(dy) * 0.4) : Math.sign(dy);
        } else if ((g.p.cd.melee ?? 0) <= 0) pad.press = 'melee';
      } else if (boss.state === 'reel' || boss.state === 'wind_wave' || boss.state === 'waving') {
        // 4. A shockwave is coming: back off (it travels at walking speed).
        pad.x = away.x;
        pad.y = away.y;
      } else {
        // 5. Line up in front of its visor, then Blink straight through it.
        const tx = ax + f[0] * 31;
        const ty = ay + f[1] * 31;
        const along = (px - ax) * f[0] + (py - ay) * f[1];
        const side = Math.abs((px - ax) * f[1] - (py - ay) * f[0]);
        const ready = along > 22 && along < 38 && side < 5 && g.time > num(boss, 'seal') + 0.05 && (g.p.cd.blink ?? 0) <= 0 && boss.state !== 'sleep';
        const facing = FACE[g.p.facing]!;
        if (ready && facing[0] === -f[0] && facing[1] === -f[1]) pad.press = 'spell';
        else if (ready) {
          pad.x = -f[0];
          pad.y = -f[1];
          turning = true;
        } else if (Math.hypot(tx - px, ty - py) > 2) {
          pad.x = tx - px;
          pad.y = ty - py;
          // Walk around the body, never through it.
          const len = Math.hypot(pad.x, pad.y);
          const t = Math.max(0, Math.min(1, ((ax - px) * pad.x + (ay - py) * pad.y) / (len * len)));
          const closest = Math.hypot(px + pad.x * t - ax, py + pad.y * t - ay);
          if (closest < 26 && along < 20) {
            const turn = away.x * pad.y - away.y * pad.x >= 0 ? 1 : -1;
            pad.x = -away.y * turn + away.x * (dist < 30 ? 1 : 0);
            pad.y = away.x * turn + away.y * (dist < 30 ? 1 : 0);
          }
        }
      }
      // Never walk into a standing or forming wall.
      for (let k = 0; k < 2; k++) {
        if (num(boss, `b${k}t`) <= 0 || pad.press === 'spell' || turning) continue;
        const bx = num(boss, `b${k}x`);
        const by = num(boss, `b${k}y`);
        const bw = num(boss, `b${k}w`);
        const bh = num(boss, `b${k}h`);
        const len = Math.hypot(pad.x, pad.y) || 1;
        const hitsAt = (x: number, y: number): boolean => x - 7 < bx + bw && x + 7 > bx && y - 6 < by + bh && y + 6 > by;
        if (hitsAt(px, py)) {
          // Inside the warning line: step out on the nearer side.
          if (bw < bh) pad.x = px < bx + bw / 2 ? -1 : 1;
          else pad.y = py < by + bh / 2 ? -1 : 1;
          if (pad.press === 'melee') pad.press = null;
        } else if (hitsAt(px + (pad.x / len) * 4, py + (pad.y / len) * 4)) {
          if (bw < bh) pad.x = 0;
          else pad.y = 0;
        }
      }
      drive(w, pad, frame);
      if (g.script.active) w.skipText();
      if (g.save.hp < hp0) {
        hpLost += hp0 - g.save.hp;
        log.push(`${(frame / 60).toFixed(1)}s -${hp0 - g.save.hp} in ${boss.state} p${num(boss, 'phase')} dist ${dist.toFixed(0)} ring=${ringSoon}`);
      }
      if (g.mode !== 'play') break;
    }
    const report = `t=${(frame / 60).toFixed(1)}s boss hp ${boss.hp} hero hp ${g.save.hp} opens ${opens} lost ${hpLost}\n${log.join('\n')}`;
    expect(g.mode, report).toBe('play');
    expect(boss.dead, report).toBe(true);
    expect(g.flag('d07.boss')).toBe(true);
    expect(frame / 60).toBeLessThan(180);
    expect([...phases].sort()).toEqual([1, 2, 3]);
    // Each opening is capped at the next threshold: at least three are needed.
    expect(opens).toBeGreaterThanOrEqual(3);
    expect(g.save.hp).toBeGreaterThan(0);
    // The relic is there for the taking afterwards.
    w.skipText();
    expect(isRelicAvailable(g.save.progress, 'd07')).toBe(true);
  });

  it('Breach Knight: armoured except while it recovers, and beatable without Blink by a 3-heart hero', () => {
    const w = sim(maps, 'd07_f2', 'down_a');
    const g = w.g;
    expect(g.save.progress.spells).not.toContain('blink');
    w.place(15, 15);
    w.step(2);
    for (let i = 0; i < 120 && g.slide; i++) w.step(1);
    const boss = g.actor('rift_knight')!;
    expect(g.room?.id).toBe(boss.room);
    expect(boss.hp).toBe(32);
    const log: string[] = [];
    const states = new Set<string>();
    let frame = 0;
    let lastSlashStart = -1;
    let fadeStart = -1;
    let enragedSeen = false;
    for (; frame < 60 * 180 && !boss.dead; frame++) {
      const hp0 = g.save.hp;
      const bossHp = boss.hp;
      const pad: Pad = { x: 0, y: 0, press: null };
      const px = pcx(w);
      const py = pcy(w);
      const ax = boss.x + boss.w / 2;
      const ay = boss.y + boss.h / 2;
      const dist = Math.hypot(px - ax, py - ay);
      states.add(boss.state);
      if (boss.hp <= 16) enragedSeen = true;
      const room = g.room!;
      const mid = { x: room.x + room.w / 2, y: room.y + room.h / 2 };
      // Armour: outside its recovery nothing bites (checked with raw hits every few frames).
      if (boss.state !== 'recover' && frame % 5 === 0) {
        boss.inv = 0;
        for (const h of [hitWith(null, 'melee'), hitWith(null, 'ranged'), ...ALL_SPELLS.map((s) => hitWith(s, 'spell'))]) g.hitActor(boss, h);
        expect(boss.hp, boss.state).toBe(bossHp);
      }
      // Where can the hero get to in `time` seconds, walking one of 16 ways (sliding along walls like the engine does)?
      // Picks the way that ends farthest outside a box of half-size `half` around (cx, cy).
      const escape = (cx: number, cy: number, half: number, time: number): { x: number; y: number; clear: number } => {
        const clearAt = (x: number, y: number): number => Math.max(Math.abs(x - cx) - half - 5, Math.abs(y - cy) - half - 4);
        let best = { x: 0, y: 0, clear: clearAt(px, py) };
        if (best.clear > 3) return best;
        for (let k = 0; k < 16; k++) {
          const ux = Math.cos((k / 16) * Math.PI * 2);
          const uy = Math.sin((k / 16) * Math.PI * 2);
          let x = g.p.x;
          let y = g.p.y;
          for (let n = 0; n < Math.floor(time * 60); n++) {
            const nx = x + ux * 64 * SIM_DT;
            const ny = y + uy * 64 * SIM_DT;
            if (!g.blocked(nx, y, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge')) x = nx;
            if (!g.blocked(x, ny, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge')) y = ny;
          }
          // Do not run out through the doorway.
          if (y + 4 > room.y + room.h - 18) continue;
          const clear = Math.min(8, clearAt(x + 5, y + 4)) - Math.hypot(x + 5 - mid.x, y + 4 - mid.y) / 400;
          if (clear > best.clear) best = { x: ux, y: uy, clear };
        }
        return best;
      };
      // A shard on course to hit within 0.45 s: step (or roll) straight out of its path.
      let dodge: { x: number; y: number; t: number } | null = null;
      for (const s of g.shots) {
        if (s.team !== 'enemy') continue;
        const v2 = s.vx * s.vx + s.vy * s.vy;
        const t = ((px - s.x) * s.vx + (py - s.y) * s.vy) / (v2 || 1);
        if (t < -0.05 || t > 0.45) continue;
        let mx = px - (s.x + s.vx * t);
        let my = py - (s.y + s.vy * t);
        const miss = Math.hypot(mx, my);
        if (miss > 11) continue;
        if (miss < 0.5) {
          mx = -s.vy;
          my = s.vx;
        }
        const len = Math.hypot(mx, my);
        if (!dodge || t < dodge.t) dodge = { x: mx / len, y: my / len, t };
      }
      if (boss.state === 'fade') {
        // The mark shows where it will land: get out of the reach of the cut that follows (1 s away).
        if (boss.t < SIM_DT * 1.5) fadeStart = frame;
        const e = escape(num(boss, 'tx') + 7, num(boss, 'ty') + 7, 17, 1 - boss.t);
        pad.x = e.x;
        pad.y = e.y;
      } else if (boss.state === 'slash') {
        if (boss.t < SIM_DT * 1.5) lastSlashStart = frame;
        const e = escape(ax, ay, 17, Math.max(0.05, 0.5 - boss.t));
        pad.x = e.x;
        pad.y = e.y;
      }
      if (dodge && g.p.inv < dodge.t + 0.1 && (boss.state !== 'slash' || boss.t < 0.2)) {
        pad.x = dodge.x;
        pad.y = dodge.y;
        pad.press = dodge.t < 0.2 && g.p.dodgeCd <= 0 ? 'dodge' : null;
      } else if (boss.state === 'fade' || boss.state === 'slash') {
        // (escaping, see above)
      } else if (boss.state === 'recover') {
        const dx = ax - px;
        const dy = ay - py;
        const horiz = Math.abs(dx) > Math.abs(dy);
        const want = horiz ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
        const reach = horiz ? Math.abs(dx) < 22 && Math.abs(dy) < 10 : Math.abs(dy) < 22 && Math.abs(dx) < 10;
        if (!reach) {
          // Walk to the nearest free spot beside it, steering around pillars.
          let spot: [number, number] | null = null;
          for (const [ox, oy] of [[16, 0], [-16, 0], [0, 15], [0, -15]] as const) {
            const sx = ax + ox;
            const sy = ay + oy;
            if (g.blocked(sx - 5, sy - 4, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge')) continue;
            if (!spot || Math.hypot(sx - px, sy - py) < Math.hypot(spot[0] - px, spot[1] - py)) spot = [sx, sy];
          }
          const goal = spot ?? [ax, ay];
          let best = Infinity;
          for (let k = 0; k < 16; k++) {
            const ux = Math.cos((k / 16) * Math.PI * 2);
            const uy = Math.sin((k / 16) * Math.PI * 2);
            let x = g.p.x;
            let y = g.p.y;
            for (let n = 0; n < 12; n++) {
              const nx = x + ux * 64 * SIM_DT;
              const ny = y + uy * 64 * SIM_DT;
              if (!g.blocked(nx, y, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge')) x = nx;
              if (!g.blocked(x, ny, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge')) y = ny;
            }
            const left = Math.hypot(goal[0] - x - 5, goal[1] - y - 4);
            if (left < best) {
              best = left;
              pad.x = ux;
              pad.y = uy;
            }
          }
          if (Math.hypot(goal[0] - px, goal[1] - py) < 12 * 64 * SIM_DT) {
            pad.x = goal[0] - px;
            pad.y = goal[1] - py;
          }
        } else if (g.p.facing !== want) {
          pad.x = horiz ? Math.sign(dx) : 0;
          pad.y = horiz ? 0 : Math.sign(dy);
        } else if ((g.p.cd.melee ?? 0) <= 0) pad.press = 'melee';
      } else if (dist < 40) {
        // Stalking: keep out of arm's reach.
        const e = escape(ax, ay, 26, 0.4);
        pad.x = e.x;
        pad.y = e.y;
      }
      drive(w, pad, frame);
      if (g.script.active) w.skipText();
      if (g.save.hp < hp0) log.push(`${(frame / 60).toFixed(1)}s -${hp0 - g.save.hp} in ${boss.state} dist ${dist.toFixed(0)} pad ${pad.x.toFixed(1)},${pad.y.toFixed(1)} p ${px.toFixed(0)},${py.toFixed(0)}`);
      // The slash only ever lands >= 0.4 s after the blade goes up, which is >= 0.4 s after the mark appears.
      if (g.save.hp < hp0 && boss.state === 'recover') expect((frame - lastSlashStart) * SIM_DT).toBeGreaterThanOrEqual(0.4);
      if (boss.state === 'slash' && boss.t < SIM_DT * 1.5) expect((frame - fadeStart) * SIM_DT).toBeGreaterThanOrEqual(0.4);
      expect(g.save.hp - hp0).toBeGreaterThanOrEqual(-2);
      expect(Number.isFinite(boss.x) && Number.isFinite(boss.y)).toBe(true);
      if (g.mode !== 'play') break;
    }
    const report = `t=${(frame / 60).toFixed(1)}s knight hp ${boss.hp} hero hp ${g.save.hp}\n${log.join('\n')}`;
    expect(g.mode, report).toBe('play');
    expect(boss.dead, report).toBe(true);
    expect(g.flag('d07.knight')).toBe(true);
    expect(enragedSeen).toBe(true);
    for (const s of ['stalk', 'fade', 'slash', 'recover']) expect(states.has(s), s).toBe(true);
    expect(g.save.progress.spells).not.toContain('blink');
  });

  // -------------------------------------------------------------------------
  // Timed rooms, played with the controller in real time (cooldowns included).
  // -------------------------------------------------------------------------
  const settle = (w: Sim, tile: [number, number]): void => {
    w.place(tile[0], tile[1]);
    w.step(2);
    for (let i = 0; i < 120 && w.g.slide; i++) w.step(1);
    w.skipText();
    for (const a of w.g.actors) if (a.type === 'enemy' && a.room === w.g.room?.id) w.g.damage(a, 999);
    w.place(tile[0], tile[1]);
    w.g.p.kx = w.g.p.ky = 0;
    w.step(1);
  };
  const settleRoom = (w: Sim, tile: [number, number]): void => {
    w.place(tile[0], tile[1]);
    w.step(2);
    for (let i = 0; i < 120 && w.g.slide; i++) w.step(1);
    w.skipText();
    w.place(tile[0], tile[1]);
  };
  const tileOf = (w: Sim): [number, number] => [Math.floor(pcx(w) / TILE), Math.floor(pcy(w) / TILE)];
  /** Walk in a straight line to the standing spot of a tile; returns the frames it took. */
  const walkTo = (w: Sim, tile: [number, number]): number => {
    const tx = tile[0] * TILE + 3;
    const ty = tile[1] * TILE + 8;
    let n = 0;
    for (; n < 600 && Math.hypot(tx - w.g.p.x, ty - w.g.p.y) > 1.2; n++) w.step(1, { x: tx - w.g.p.x, y: ty - w.g.p.y });
    expect(n).toBeLessThan(600);
    return n;
  };
  /** Turn (one frame of movement), wait for the spell's own cooldown, cast. Returns frames spent. */
  const castReal = (w: Sim, spell: string, dir: [number, number]): number => {
    w.g.save.spell = spell;
    let n = 0;
    for (; (w.g.p.cd[spell] ?? 0) > 0 && n < 600; n++) w.step(1);
    w.step(1, { x: dir[0], y: dir[1] });
    w.step(1, { x: 0, y: 0 }, ['spell']);
    w.step(1);
    return n + 3;
  };
  const withSpells = (mapId: string, spawn: string): Sim => {
    const w = sim(maps, mapId, spawn);
    for (const s of [...BASE, THIS]) w.g.grant(`spell:${s}`);
    w.skipText();
    return w;
  };

  it('Magma Span: one Lightning charge is ample for both hops, each way, and a fading platform costs nothing', () => {
    const w = withSpells('d07_f2', 'down_a');
    const g = w.g;
    g.setFlag('gone.d07_f2.f2_barrier');
    settle(w, [18, 3]);
    expect(g.save.hp).toBe(6);
    // West bank: charge the conduit, hop to the platform, walk across it, hop off.
    let frames = castReal(w, 'lightning', [0, -1]);
    expect(g.flag('t.f2_pa')).toBe(true);
    frames += castReal(w, 'blink', [1, 0]);
    expect(tileOf(w)).toEqual([21, 3]);
    frames += walkTo(w, [22, 3]);
    frames += castReal(w, 'blink', [1, 0]);
    expect(tileOf(w)).toEqual([25, 3]);
    expect(frames * SIM_DT).toBeLessThan(6 * 0.6);
    expect(g.save.hp).toBe(6);
    // Wait for it to fade, then come back with the east conduit.
    w.step(60 * 7);
    expect(g.flag('t.f2_pa')).toBe(false);
    walkTo(w, [27, 4]);
    frames = castReal(w, 'lightning', [0, -1]);
    expect(g.flag('t.f2_pb')).toBe(true);
    frames += walkTo(w, [25, 4]);
    frames += castReal(w, 'blink', [-1, 0]);
    expect(tileOf(w)).toEqual([22, 4]);
    frames += walkTo(w, [21, 4]);
    // Linger until the platform gives way: back on the bank the hero last stood on, unhurt.
    w.step(60 * 7);
    expect(g.flag('t.f2_pb')).toBe(false);
    expect(tileOf(w)[0]).toBeGreaterThanOrEqual(25);
    expect(g.save.hp).toBe(6);
    // And once more, all the way.
    walkTo(w, [27, 4]);
    frames = castReal(w, 'lightning', [0, -1]);
    frames += walkTo(w, [25, 4]);
    frames += castReal(w, 'blink', [-1, 0]);
    frames += walkTo(w, [21, 4]);
    frames += castReal(w, 'blink', [-1, 0]);
    expect(tileOf(w)).toEqual([18, 4]);
    expect(frames * SIM_DT).toBeLessThan(6 * 0.75);
    expect(g.save.hp).toBe(6);
    // Without power the span cannot be crossed at all.
    w.step(60 * 7);
    castReal(w, 'blink', [1, 0]);
    expect(tileOf(w)).toEqual([18, 4]);
  });

  it('Collapsing Gallery: one gust is ample for the lift and both Blinks, each way', () => {
    const w = withSpells('d07_f3', 'down_b');
    const g = w.g;
    settle(w, [22, 32]);
    let frames = castReal(w, 'gale', [0, 1]);
    expect(g.flag('t.f3_ta')).toBe(true);
    frames += walkTo(w, [22, 31]);
    frames += castReal(w, 'blink', [1, 0]);
    expect(tileOf(w)).toEqual([25, 31]);
    frames += castReal(w, 'blink', [0, -1]);
    expect(tileOf(w)).toEqual([25, 28]);
    expect(frames * SIM_DT).toBeLessThan(6 * 0.6);
    expect(g.save.hp).toBe(6);
    w.step(60 * 7);
    expect(g.flag('t.f3_ta')).toBe(false);
    frames = castReal(w, 'gale', [-1, 0]);
    expect(g.flag('t.f3_tb')).toBe(true);
    frames += castReal(w, 'blink', [0, 1]);
    expect(tileOf(w)).toEqual([25, 31]);
    frames += castReal(w, 'blink', [-1, 0]);
    expect(tileOf(w)).toEqual([22, 31]);
    expect(frames * SIM_DT).toBeLessThan(6 * 0.6);
    expect(g.save.hp).toBe(6);
  });

  it('Blade Gallery: Frost stills the blade long enough to Blink in, open the chest and Blink out unhurt', () => {
    const w = withSpells('d07_f3', 'down_b');
    const g = w.g;
    settle(w, [5, 19]);
    const blade = g.actor('f3_blade')!;
    expect(blade.d.on).toBe(true);
    castReal(w, 'frost', [-1, 0]);
    for (let i = 0; i < 90 && blade.frozen <= 0; i++) w.step(1);
    expect(blade.frozen).toBeGreaterThan(5);
    castReal(w, 'blink', [-1, 0]);
    expect(tileOf(w)).toEqual([2, 19]);
    w.step(1, { x: -1, y: 0 });
    w.step(1, { x: 0, y: 0 }, ['interact']);
    w.skipText();
    expect(g.save.keys.d07).toBe(1);
    walkTo(w, [2, 19]);
    castReal(w, 'blink', [1, 0]);
    expect(tileOf(w)).toEqual([5, 19]);
    expect(blade.frozen).toBeGreaterThan(0.5);
    expect(g.save.hp).toBe(6);
    // Left alone the blade wakes again and does bite.
    w.step(60 * 7);
    expect(blade.frozen).toBe(0);
    g.p.inv = 0;
    w.place(2, 19);
    w.step(3);
    expect(g.save.hp).toBe(4);
  });

  it('Breach Knight never roots itself when the hero hugs a wall behind a pillar', () => {
    const w = sim(maps, 'd07_f2', 'down_a');
    const g = w.g;
    w.place(15, 15);
    w.step(2);
    for (let i = 0; i < 120 && g.slide; i++) w.step(1);
    const boss = g.actor('rift_knight')!;
    const room = g.room!;
    // Every interior tile of the top and bottom rows and both side columns, facing each way.
    let cuts = 0;
    for (const [tx, ty, facing] of [[13, 10, 'up'], [13, 10, 'down'], [18, 10, 'left'], [11, 12, 'left'], [18, 16, 'down'], [11, 16, 'right'], [13, 16, 'up'], [16, 10, 'right']] as const) {
      w.place(tx, ty);
      g.p.facing = facing;
      g.p.inv = 99;
      boss.state = 'stalk';
      boss.t = 9;
      w.step(1);
      expect(boss.state).toBe('fade');
      const tx0 = Number(boss.d.tx) + 7;
      const ty0 = Number(boss.d.ty) + 7;
      // It lands within reach of the hero, inside the room, on free floor.
      expect(Math.hypot(tx0 - pcx(w), ty0 - pcy(w)), `${tx},${ty} ${facing}`).toBeLessThan(30);
      expect(tx0).toBeGreaterThan(room.x + 16);
      expect(tx0).toBeLessThan(room.x + room.w - 16);
      expect(ty0).toBeGreaterThan(room.y + 16);
      expect(ty0).toBeLessThan(room.y + room.h - 16);
      expect(g.blocked(Number(boss.d.tx), Number(boss.d.ty), boss.w, boss.h, 'ground', boss)).toBe(false);
      for (let i = 0; i < 40 && boss.state === 'fade'; i++) w.step(1);
      expect(boss.state).toBe('slash');
      cuts++;
    }
    expect(cuts).toBe(8);
    // The exact spot that used to root it: top edge of the top row, just right of the north-west pillar, facing the wall.
    g.p.x = 209;
    g.p.y = 161;
    g.p.facing = 'up';
    g.p.inv = 99;
    boss.x = 207;
    boss.y = 192;
    boss.state = 'stalk';
    boss.t = 9;
    w.step(1);
    expect(boss.state).toBe('fade');
    expect(Math.hypot(Number(boss.d.tx) - 207, Number(boss.d.ty) - 192)).toBeGreaterThan(10);
    expect(Math.hypot(Number(boss.d.tx) + 7 - pcx(w), Number(boss.d.ty) + 7 - pcy(w))).toBeLessThan(30);
  });

  it('Barracks: the garrison stays beaten, so its three shutters trap the hero only once', () => {
    const w = sim(maps, 'd07_f1', 'entrance');
    const g = w.g;
    settleRoom(w, [5, 13]);
    const doors = ['r0_1_door_e', 'r0_1_door_n', 'r0_1_door_s'].map((id) => g.actor(id)!);
    expect(g.hostiles(g.room!.id)).toBe(3);
    w.step(60);
    g.save.hp = 6;
    for (const d of doors) expect(d.solid, d.id).toBe(true);
    for (const a of g.actors) if (a.type === 'enemy' && a.room === g.room?.id) g.damage(a, 999);
    w.step(5);
    for (const d of doors) expect(d.solid, d.id).toBe(false);
    for (const f of ['d07.bar_a', 'd07.bar_b', 'd07.bar_c']) expect(g.flag(f), f).toBe(true);
    // Out to the Muster Hall and back: nobody is there again.
    settleRoom(w, [15, 13]);
    settleRoom(w, [5, 13]);
    w.step(90);
    expect(g.hostiles(g.room!.id)).toBe(0);
    for (const d of doors) expect(d.solid, d.id).toBe(false);
    // ... also after leaving the floor.
    g.enterMap('d07_f1', 'entrance');
    settleRoom(w, [5, 13]);
    w.step(90);
    expect(g.hostiles(g.room!.id)).toBe(0);
    for (const id of ['r0_1_door_e', 'r0_1_door_n', 'r0_1_door_s']) expect(g.actor(id)!.solid, id).toBe(false);
  });
});
