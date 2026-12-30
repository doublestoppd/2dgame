// Hollow Crypt (d06): an independent static solver over the BUILT map json.
// It flood-fills both floors (following the stairs), tracking keys, key doors,
// the gateway key, flags and spells, and proves:
//   (a) the miniboss and the tablet are reachable without Revelation,
//       without Lightning (sibling) and without any later spell;
//   (b) the boss door and the relic are reachable with the guaranteed spells
//       plus Revelation;
//   (c) every order of opening key doors ends with every door open;
//   (d) every chest is reachable;
//   (e) nothing reachable is a one-way trap, also after a re-entry (t. flags
//       reset, mist back) from any arrival spawn.
// Plus content checks: text, enemy kinds, unique treasure, room variety.

import wayOut from '../src/content/scripts/d01.json';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { GameMap, MapEntity } from '../src/core/mapFormat';
import { shippedMaps, tabletFoot } from './helpers';

const maps = shippedMaps();
const FLOORS = ['d06_f1', 'd06_f2'];
const ENEMIES = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/content/enemies/d06.json'), 'utf8')) as Record<string, { ghost?: boolean; armor?: string; hp?: number; dmg?: number } | string>;
const SCRIPTS = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/content/scripts/d06.json'), 'utf8')) as Record<string, unknown>;
const STORY = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/content/scripts/story.json'), 'utf8')) as Record<string, unknown>;
const SPELLS = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/content/spells/spells.json'), 'utf8')) as Record<string, { duration?: number; range?: number }>;

const BASE = ['flame', 'frost', 'telekinesis', 'gale'];
const THIS = 'revelation';
const SIBLING = 'lightning';
const LATER = ['blink', 'echo'];
/** What it takes to beat each boss (null: nothing special). */
const BOSS_NEEDS: Record<string, string | null> = { d06_faceless_keeper: null, d06_the_unseen: THIS };

const SOLID_TYPES = new Set(['tablet', 'sign', 'chest', 'torch', 'switch', 'turbine', 'conduit', 'npc', 'waystone', 'rest', 'bell']);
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
const ENTRANCE = spawnNode('d06_f1', 'entrance');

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
      // Negation is not monotone: the test below asserts d06 uses none.
      if (t.startsWith('!')) return false;
      if (t.startsWith('flag:')) t = t.slice(5);
      if (t.startsWith('is:')) return t === 'is:revealed' ? has(THIS) : false;
      if (t.startsWith('spell:')) return has(t.slice(6));
      if (t === 'boss:d06' || t === 'dungeon:d06') return flags.has('d06.boss');
      if (/[:>=]/.test(t)) return false;
      return flags.has(t);
    }));
  };
  /** Is the entity there to be used right now? */
  const present = (e: MapEntity): boolean => {
    if (e.props.hidden === true && !has(THIS)) return false;
    return e.type === 'door' || e.type === 'patch' || cond(e.props.cond);
  };
  const clearable = (f: Floor, room: MapEntity | undefined): boolean => {
    if (!room) return true;
    for (const e of f.map.entities) {
      if (roomOf(f, e.x, e.y) !== room) continue;
      if (e.type === 'enemy') {
        const def = ENEMIES[str(e, 'kind')];
        if (typeof def !== 'object') return false;
        if (def.ghost && !has(THIS)) return false;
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
      if (e.type === 'mechanism' && !has('frost')) return false;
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
      } else if (e.type === 'bell') {
        // One is his, one is the echo's: he has to be able to stand at both.
        const all = allEnts().filter((t) => t.f === f && t.e.type === 'bell' && t.e.props.set === e.props.set);
        if (has('echo') && all.length === 2 && all.every((t) => touched(t.f, t.e, 1))) set(str(e, 'set'));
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
        if (cells.has(node(f, e.x, e.y)) && flags.has('d06.boss') && !relic) {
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
/** The chest between the two bells is for whoever comes back with Echo; the way through never needs it. */
const LATE_CHEST = 'bell_chest';
const chests = ents.filter(({ e }) => e.type === 'chest' && e.id !== LATE_CHEST);
const find = (id: string): { f: Floor; e: MapEntity } => {
  const hit = ents.find(({ e }) => e.id === id);
  if (!hit) throw new Error(`no entity ${id}`);
  return hit;
};
const reaches = (r: Result, id: string): boolean => {
  const { f, e } = find(id);
  return r.cells.has(node(f, e.x, e.y));
};

/** Try every order of opening key doors; report every state that cannot go on. */
function everyOrder(spells: string[]): { problems: string[]; states: number; ends: number } {
  const seen = new Set<string>();
  const problems: string[] = [];
  let states = 0;
  let ends = 0;
  const visit = (opened: Set<string>, trail: string[]): void => {
    const k = [...opened].sort().join('|');
    if (seen.has(k)) return;
    seen.add(k);
    states++;
    const r = solve({ spells, learn: true, opened });
    const spare = r.keys - opened.size;
    const where = trail.join(' > ') || 'start';
    if (opened.size === keyDoors.length) {
      ends++;
      if (!r.relic) problems.push(`no relic after ${where}`);
      if (chests.some(({ f, e }) => !r.items.has(uid(f, e)))) problems.push(`chest out of reach after ${where}`);
      return;
    }
    // Not finished: there must be a door in reach AND a key in hand.
    if (r.frontier.size === 0) problems.push(`stuck after ${where}`);
    else if (spare <= 0) problems.push(`no key after ${where}`);
    else for (const d of r.frontier) visit(new Set([...opened, d]), [...trail, d]);
  };
  visit(new Set(), []);
  return { problems, states, ends };
}

/** A patch that only makes solid what is solid without it. */
const solidBelow = (f: Floor, e: MapEntity): boolean => Number(e.props.terrain) === 1 && Array.from({ length: e.w }, (_, i) => f.map.collision[e.y * f.map.width + e.x + i]).every((k) => k === 1);

describe('Hollow Crypt (d06) static solver', () => {
  it('uses only monotone, known gating (so the solver is sound)', () => {
    for (const { f, e } of ents) {
      // (What he only looks at or listens to may go when it has been seen: it opens nothing and stands in no way.)
      const looks = ['mark', 'critter', 'trigger', 'bell'].includes(e.type) || (e.type === 'patch' && /_body_/.test(e.id) && solidBelow(f, e));
      if (!looks) expect(String(e.props.cond ?? ''), e.id).not.toContain('!');
      if (e.type === 'boss') expect(Object.keys(BOSS_NEEDS), e.id).toContain(str(e, 'boss'));
      if (e.type === 'enemy') expect(typeof ENEMIES[str(e, 'kind')], `${e.id} kind ${str(e, 'kind')}`).toBe('object');
      if (e.type === 'obstacle') expect(BASE.concat(THIS), `${e.id} weak`).toContain(str(e, 'weak') || 'flame');
      if (e.type === 'transition' && !floors.has(str(e, 'targetMap'))) expect(str(e, 'targetMap')).toBe('overworld');
    }
    // No terrain the guaranteed spells cannot deal with.
    for (const id of FLOORS) for (const k of floors.get(id)!.map.collision) expect([0, 1, 4]).toContain(k);
  });

  it('(a) miniboss and tablet are reachable without Revelation, Lightning or later spells', () => {
    const r = solve({ spells: BASE, learn: false, opened: null });
    expect(reaches(r, 'keeper')).toBe(true);
    expect(r.bossSeen.has('d06_faceless_keeper')).toBe(true);
    expect(r.flags.has('d06.keeper')).toBe(true);
    expect(r.items.get('d06_f1/tablet')).toBe('spell:revelation');
    // Without the spell the second floor's far side, the boss and the relic stay out of reach.
    expect(r.spells.has(THIS)).toBe(false);
    expect(r.relic).toBe(false);
    expect(r.bosskey).toBe(false);
    expect(reaches(r, 'unseen')).toBe(false);
    // And each guaranteed spell that gates the way to the miniboss is really needed
    // only if it is one the player is sure to own: none of them is the sibling.
    expect(r.spells.has(SIBLING)).toBe(false);
  });

  it('(b) boss door and relic are reachable with the guaranteed spells plus Revelation', () => {
    const r = solve({ spells: BASE, learn: true, opened: null });
    expect(r.spells.has(THIS)).toBe(true);
    expect(r.spells.has(SIBLING)).toBe(false);
    for (const s of LATER) expect(r.spells.has(s)).toBe(false);
    expect(r.bosskey).toBe(true);
    expect(reaches(r, 'unseen')).toBe(true);
    expect(r.flags.has('d06.boss')).toBe(true);
    expect(r.relic).toBe(true);
    expect(r.opened.size).toBe(keyDoors.length);
    // The boss cannot be reached, let alone beaten, if the tablet is ignored.
    const skip = solve({ spells: BASE, learn: false, opened: null });
    expect(skip.flags.has('d06.boss')).toBe(false);
  });

  it('(c) keys never run out, whatever order the key doors are opened in', () => {
    expect(keyDoors.length).toBe(5);
    for (const spells of [BASE, [...BASE, SIBLING], [...BASE, SIBLING, THIS, ...LATER]]) {
      const r = everyOrder(spells);
      expect(r.problems).toEqual([]);
      expect(r.ends).toBe(1);
      expect(r.states).toBeGreaterThan(5);
    }
  });

  it('the solver itself notices broken dungeons (self-check by sabotage)', () => {
    // No Gale: the mist bars the way to the miniboss. No Flame: no gateway key.
    const noGale = solve({ spells: BASE.filter((s) => s !== 'gale'), learn: true, opened: null });
    expect(reaches(noGale, 'keeper')).toBe(false);
    expect(noGale.relic).toBe(false);
    const noFlame = solve({ spells: BASE.filter((s) => s !== 'flame'), learn: true, opened: null });
    expect(noFlame.bosskey).toBe(false);
    expect(noFlame.items.has('d06_f1/compass_chest')).toBe(false);
    const noFrost = solve({ spells: BASE.filter((s) => s !== 'frost'), learn: true, opened: null });
    expect(noFrost.items.has('d06_f1/k2')).toBe(false);
    // A key that is missing, or that sits behind a door which may eat the key for it, is reported.
    const k1 = find('k1').e;
    k1.props.item = 'crowns:5';
    expect(everyOrder(BASE).problems.length).toBeGreaterThan(0);
    k1.props.item = 'key';
    const k3 = find('k3').e;
    const vault = find('compass_chest').e;
    const home = [k3.x, k3.y];
    const f1 = floors.get('d06_f1')!;
    const move = (e: MapEntity, x: number, y: number): void => {
      const from = e.y * f1.map.width + e.x;
      f1.at.set(from, (f1.at.get(from) ?? []).filter((o) => o !== e));
      e.x = x;
      e.y = y;
      f1.at.set(y * f1.map.width + x, [...(f1.at.get(y * f1.map.width + x) ?? []), e]);
    };
    move(k3, vault.x + 1, vault.y);
    const bad = everyOrder(BASE);
    expect(bad.problems.some((p) => p.startsWith('stuck') || p.startsWith('no key'))).toBe(true);
    move(k3, home[0]!, home[1]!);
    expect(everyOrder(BASE).problems).toEqual([]);
  });

  it('(d) every chest is reachable, with every spell and with just the allowed ones', () => {
    for (const spells of [[...BASE, SIBLING, THIS, ...LATER], BASE]) {
      const r = solve({ spells, learn: true, opened: null });
      for (const { f, e } of chests) expect(r.items.has(uid(f, e)), e.id).toBe(true);
      const late = find(LATE_CHEST);
      expect(r.items.has(uid(late.f, late.e)), 'the bells want Echo').toBe(spells.includes('echo'));
    }
  });

  it.each([['as he comes', []], ['with Echo', ['echo']]])('(e) no one-way traps, %s: the entrance is reachable from every reachable cell, also after re-entry', (_, more: string[]) => {
    const had = [...BASE, ...more];
    const full = solve({ spells: had, learn: true, opened: null });
    expect(full.cells.size).toBeGreaterThan(900);
    const spells = [...full.spells];
    const perm = new Set([...full.flags].filter((f) => !f.startsWith('t.')));
    // From every reachable cell, keeping what has been done so far.
    let checked = 0;
    for (const c of full.cells) {
      const back = solve({ spells, learn: false, opened: full.opened, from: [c], flags: full.flags, bosskey: true, once: true });
      if (!back.cells.has(ENTRANCE)) throw new Error(`trap: cannot return to the entrance from ${c}`);
      checked++;
    }
    expect(checked).toBe(full.cells.size);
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
    expect(stages.length).toBeGreaterThan(5);
    for (const st of stages) {
      for (const [mapId, spawn] of [['d06_f1', 'entrance'], ['d06_f1', 'f1_down'], ['d06_f2', 'f2_up']] as const) {
        const from = spawnNode(mapId, spawn);
        if (!st.cells.has(from)) continue;
        const again = solve({ spells: st.spells, learn: false, opened: st.opened, from: [from], flags: st.flags, bosskey: st.bosskey });
        expect(again.cells.has(ENTRANCE), `${st.name}: ${spawn} -> entrance`).toBe(true);
        // Nothing that was reachable is lost by re-entering.
        for (const c of st.cells) if (!again.cells.has(c)) throw new Error(`${st.name}: ${c} is lost after re-entering at ${spawn}`);
      }
    }
    expect(perm.has('d06.boss')).toBe(true);
  });

  it('hidden walkways are short, touch safe ground at both ends, and fit well inside one cast', () => {
    const duration = SPELLS[THIS]?.duration ?? 0;
    expect(duration).toBeGreaterThanOrEqual(4);
    let groups = 0;
    for (const id of FLOORS) {
      const f = floors.get(id)!;
      const patchCells = new Set<number>();
      for (const e of f.map.entities) {
        if (e.type !== 'patch' || !String(e.props.cond ?? '').includes('is:revealed')) continue;
        for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) {
          patchCells.add(y * f.map.width + x);
          expect(f.map.collision[y * f.map.width + x], `${e.id} must lie over a pit`).toBe(4);
        }
      }
      const done = new Set<number>();
      for (const start of patchCells) {
        if (done.has(start)) continue;
        groups++;
        const group: number[] = [];
        const q = [start];
        done.add(start);
        const banks = new Set<number>();
        while (q.length > 0) {
          const i = q.pop()!;
          group.push(i);
          const x = i % f.map.width;
          const y = Math.floor(i / f.map.width);
          for (const [dx, dy] of DIRS) {
            const j = (y + dy) * f.map.width + x + dx;
            if (patchCells.has(j)) {
              if (!done.has(j)) {
                done.add(j);
                q.push(j);
              }
            } else if (f.map.collision[j] === 0 && !(f.at.get(j) ?? []).some((e) => SOLID_TYPES.has(e.type))) banks.add(j);
          }
        }
        expect(banks.size, `${id} walkway at ${start}`).toBeGreaterThanOrEqual(2);
        // 4 tiles a second: a leg must take at most a third of the cast.
        expect(group.length / 4, `${id} walkway at ${start}`).toBeLessThanOrEqual(duration / 3);
      }
    }
    expect(groups).toBeGreaterThanOrEqual(4);
  });

  it('content: text fits the font, treasure is unique, rooms are varied', () => {
    const texts: string[] = [];
    for (const { e } of ents) for (const k of ['text', 'name', 'lockedText']) if (typeof e.props[k] === 'string') texts.push(e.props[k] as string);
    for (const [k, v] of Object.entries(SCRIPTS)) {
      if (k.startsWith('_') || !Array.isArray(v)) continue;
      for (const op of v as unknown[][]) if (op[0] === 'say') texts.push(String(op[1]), String(op[2]));
    }
    // The notebook in the laboratory is part of the crypt, line by line.
    for (const op of STORY.lab_notebook as unknown[][]) if (op[0] === 'letter') texts.push(...String(op[1]).split('\n').filter((l) => l !== ''));
    // The question of the ring in the floor (one for all dungeons) is asked here as well.
    for (const op of wayOut.way_out as unknown[][]) if (op[0] === 'choice') texts.push(String(op[1]), ...(op[2] as [string, string][]).map((o) => o[0]));
    // Few signs, so the room names (shown on the map) are checked with them.
    for (const f of floors.values()) for (const r of f.rooms) texts.push(String(r.props.name ?? ''));
    expect(texts.length).toBeGreaterThan(30);
    for (const t of texts) {
      const plain = t.replace(/\{hero\}|\{dog\}/g, 'Name');
      expect(plain, t).toMatch(/^[A-Za-z0-9 .,!?'\-:()/+]*$/);
      for (const word of plain.split(' ')) expect(word.length, t).toBeLessThanOrEqual(36);
    }
    // Exactly one of each required treasure.
    const items = chests.map(({ e }) => str(e, 'item'));
    for (const one of ['map', 'compass', 'bosskey', 'fragment', 'ring:shadows']) expect(items.filter((i) => i === one).length, one).toBe(1);
    // The spell is in no chest and on no creature: in the one tablet, in the room of the miniboss.
    expect(ents.some(({ e }) => /^spell:/.test(`${str(e, 'item')}`) || /^spell:/.test(str(e, 'drop')))).toBe(false);
    const stone = ents.filter(({ e }) => e.type === 'tablet'), foe = ents.find(({ e }) => e.type === 'boss' && !e.props.dungeon)!;
    expect(stone.map(({ e }) => [e.props.spell, e.props.flag, e.props.boss])).toEqual([[THIS, foe.e.props.flag, foe.e.id]]);
    expect(roomOf(stone[0]!.f, stone[0]!.e.x, stone[0]!.e.y)).toBe(roomOf(foe.f, foe.e.x, foe.e.y));
    expect(items.filter((i) => i === 'key').length).toBe(5);
    expect(items.some((i) => /lightning|blink|rift|echo/.test(i))).toBe(false);
    expect(ents.filter(({ e }) => e.type === 'relic' && e.props.dungeon === 'd06').length).toBe(1);
    expect(ents.filter(({ e }) => e.type === 'relic').length).toBe(1);
    expect(ents.filter(({ e }) => e.type === 'door' && e.props.lock === 'boss').length).toBe(1);
    expect(ents.filter(({ e }) => e.type === 'rest').length).toBe(1);
    const bosses = ents.filter(({ e }) => e.type === 'boss');
    expect(bosses.map(({ e }) => str(e, 'boss')).sort()).toEqual(['d06_faceless_keeper', 'd06_the_unseen']);
    const main = find('unseen');
    expect(main.e.props.dungeon).toBe('d06');
    expect(main.e.props.flag).toBe('d06.boss');
    expect(find('keeper').e.props.dungeon ?? '').toBe('');
    // The relic sits in the boss room, away from where the boss starts; the room is a dead end behind the boss door.
    const relicE = ents.find(({ e }) => e.type === 'relic')!;
    const bossRoom = roomOf(main.f, main.e.x, main.e.y)!;
    expect(roomOf(relicE.f, relicE.e.x, relicE.e.y)).toBe(bossRoom);
    expect(Math.abs(relicE.e.x - main.e.x) + Math.abs(relicE.e.y - main.e.y)).toBeGreaterThanOrEqual(5);
    const doorsOfBossRoom = main.f.map.entities.filter((e) => e.type === 'door' && e.x >= bossRoom.x - 1 && e.x <= bossRoom.x + bossRoom.w && e.y >= bossRoom.y - 1 && e.y <= bossRoom.y + bossRoom.h);
    expect(doorsOfBossRoom.map((e) => e.props.lock)).toEqual(['boss']);
    // Key items are never hidden or gated on a spell the player may lack.
    for (const { e } of chests) if (['key', 'map', 'compass', 'bosskey'].includes(str(e, 'item'))) expect(e.props.hidden, e.id).not.toBe(true);

    // Enemy table: 4-6 kinds, tier 3 numbers, every kind used on the maps exists, at least two relate to the spell.
    const kinds = Object.entries(ENEMIES).filter(([k, v]) => !k.startsWith('_') && typeof v === 'object') as [string, { ghost?: boolean; armor?: string; hp: number; dmg: number }][];
    expect(kinds.length).toBeGreaterThanOrEqual(4);
    expect(kinds.length).toBeLessThanOrEqual(6);
    for (const [k] of kinds) expect(k.startsWith('d06_'), k).toBe(true);
    const used = new Set(ents.filter(({ e }) => e.type === 'enemy').map(({ e }) => str(e, 'kind')));
    for (const k of used) {
      const def = kinds.find(([id]) => id === k)?.[1];
      expect(def, k).toBeDefined();
      // (Four to nine blows of a Strike, which is 4.5 by now for whoever has all five relics.)
      expect(Math.ceil(def!.hp / 4.5), k).toBeGreaterThanOrEqual(4);
      expect(Math.ceil(def!.hp / 4.5), k).toBeLessThanOrEqual(9);
      expect(def!.dmg, k).toBe(1); // half a heart by touch since the late-game damage pass
    }
    expect(used.size).toBeGreaterThanOrEqual(4);
    expect(kinds.filter(([, d]) => d.ghost === true || d.armor === THIS).length).toBeGreaterThanOrEqual(2);

    // Rooms: named, 16-22, and none is an empty box (each holds something to do or an inner shape).
    let rooms = 0;
    const shapes = new Set<string>();
    for (const id of FLOORS) {
      const f = floors.get(id)!;
      for (const r of f.rooms) {
        rooms++;
        expect(String(r.props.name ?? ''), r.id).not.toBe('');
        const inside = f.map.entities.filter((e) => e.type !== 'room' && e.type !== 'door' && e.type !== 'spawn' && e.x > r.x && e.x < r.x + r.w - 1 && e.y > r.y && (e.y < r.y + r.h - 1 || e.props.targetMap === 'overworld'));
        let inner = '';
        for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) inner += f.map.collision[y * f.map.width + x];
        const purposeful = inside.filter((e) => !(e.type === 'torch' && e.props.lit === true));
        expect(purposeful.length, `${id}/${r.id} (${String(r.props.name)}) has nothing in it`).toBeGreaterThan(0);
        shapes.add(`${inner}|${inside.map((e) => `${e.type}@${e.x - r.x},${e.y - r.y}`).sort().join(';')}`);
      }
    }
    expect(rooms).toBeGreaterThanOrEqual(16);
    expect(rooms).toBeLessThanOrEqual(22);
    expect(shapes.size).toBe(rooms);
    // The bowl of the two names, the graves of the two alphabets, and the notebook nobody gets by without.
    expect(new Set(ents.filter(({ e }) => e.type === 'sign').map(({ e }) => str(e, 'text'))).size).toBe(2);
    expect(ents.some(({ e }) => e.type === 'sign' && /Patch.*Ansel/.test(str(e, 'text')))).toBe(true);
    expect(ents.some(({ e }) => e.type === 'critter' && e.props.script === 'lab_notebook')).toBe(true);
    expect(ents.filter(({ e }) => e.type === 'trigger').map(({ e }) => [e.props.script, e.props.cond])).toContainEqual(['lab_door', '!seen.lab']);
    expect(FLOORS.map((id) => floors.get(id)!.rooms.filter((r) => r.props.dark === true).length).reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(1);
  });
});
