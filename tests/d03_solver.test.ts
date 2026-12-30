// D03 Forgotten Mines: an independent STATIC solver over the built map JSON.
// It knows nothing about the walkthrough test. The mines are a dungeon of
// weights and plates, so unlike the other dungeon solvers this one tracks
// the exact position of every block.
//
// Two levels:
//  - A DUNGEON state is { opened key doors, permanent facts }. Facts are
//    permanent flags (d03.hoist ...), the boss key, the spell, burnt roots
//    and beaten bosses. Every order of opening doors and earning facts is
//    explored (DFS with memo). Small keys count as soon as their chest can
//    be reached.
//  - Inside a dungeon state a VISIT is searched exactly: a node is
//    { floor, the player's walk region, the cell of every block on the
//    floor, latched t. flags and lit torches }. Moves: push a plain block one
//    cell, shove any block away with Telekinesis (6 cells, floating over
//    pits), pull it closer from 2..6 cells away, take stairs (the floor that
//    is entered starts fresh: blocks home, t. flags cleared, as in the game).
//    Lighting torches and weighting latched plates (by a block; by the hero
//    too unless the plate is `blockOnly`) only ever open things
//    (no negated conditions, no patch that turns solid - both asserted), so
//    they are applied eagerly.
//
// Rules of the model (from src/game): pits and lava are not walkable, a
// `current` needs Frost, chests / signs / torches / switches / rest points /
// closed doors / roots / blocks are solid, plain blocks rest only on floor,
// heavy blocks move only by Telekinesis, a non-latched plate counts only
// while a block sits on it, shutters open when the room's creatures can be
// beaten with the spells in hand, the boss door needs the boss key, Blink
// crosses gaps of up to 3 tiles.
//
// Limits that keep the search small (the engine lets Telekinesis carry a
// block through a doorway and on across the whole floor):
//  - Blocks of two DIFFERENT rooms are never displaced during the same visit,
//    and in the main search a block stays inside its own room. Both only
//    remove player options, so every "reachable" claim stays true.
//  - The trap check (e) covers every situation of that main search in every
//    dungeon state; where the way out needs a block sent through a doorway
//    it follows the block out. Situations where the player has already
//    dragged a weight out of its room are covered for the END state only
//    (one roaming block at a time, about 54 000 situations): see the
//    "dragged out of its room" test. Two blocks roaming at once is not searched.
//  - Dying (which also puts the hero back at the door) is never counted as
//    a way out.

import { describe, expect, it } from 'vitest';
import type { GameMap, MapEntity } from '../src/core/mapFormat';
import { TERRAIN } from '../src/core/mapFormat';
import { evalCond } from '../src/game/cond';
import enemies from '../src/content/enemies/d03.json';
import { shippedMaps, tabletFoot } from './helpers';

const maps = shippedMaps();
const FLOOR_IDS = ['d03_f1', 'd03_f2'];
const DUNGEON = 'd03';
const SPELL = 'telekinesis';
const SIBLING = 'gale';
const EARLIER = ['flame', 'frost'];
const LATER = ['lightning', 'revelation', 'blink', 'echo'];
/** What it takes to beat each boss, beyond standing in its room. */
const BOSS_NEEDS: Record<string, string | null> = { d03_burrower: null, d03_crystal_colossus: SPELL };
const SOLID_TYPES = new Set(['tablet', 'chest', 'sign', 'torch', 'switch', 'rest', 'npc', 'waystone', 'conduit', 'turbine']);
const KNOWN_TYPES = new Set([...SOLID_TYPES, 'room', 'spawn', 'transition', 'pickup', 'relic', 'wayring', 'door', 'plate', 'block', 'obstacle', 'patch', 'enemy', 'boss', 'trigger', 'keepsake', 'critter']);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const W = 30;

interface Floor {
  i: number;
  id: string;
  map: GameMap;
  ents: MapEntity[];
  at: Map<number, MapEntity[]>;
  rooms: MapEntity[];
  blocks: MapEntity[];
  home: number[];
  /** Home room index of each block. */
  blockRoom: number[];
}
const covers = (e: MapEntity, x: number, y: number): boolean => x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h;
const floors: Floor[] = FLOOR_IDS.map((id, i) => {
  const map = maps.get(id);
  if (!map) throw new Error(`missing map ${id} (run npm run build:maps)`);
  if (map.width !== W) throw new Error(`${id}: the solver expects floors ${W} tiles wide`);
  const ents = map.entities.filter((e) => e.type !== 'room');
  const rooms = map.entities.filter((e) => e.type === 'room');
  const at = new Map<number, MapEntity[]>();
  for (const e of ents) {
    for (let y = e.y; y < e.y + Math.max(1, e.h); y++) {
      for (let x = e.x; x < e.x + Math.max(1, e.w); x++) at.set(y * W + x, [...(at.get(y * W + x) ?? []), e]);
    }
  }
  const blocks = ents.filter((e) => e.type === 'block');
  return { i, id, map, ents, at, rooms, blocks, home: blocks.map((b) => b.y * W + b.x), blockRoom: blocks.map((b) => rooms.findIndex((r) => covers(r, b.x, b.y))) };
});
const uid = (f: Floor, e: MapEntity): string => `${f.id}/${e.id}`;
const ALL = floors.flatMap((f) => f.ents.map((e) => ({ f, e })));
const keyDoorsAll = ALL.filter(({ e }) => e.type === 'door' && (e.props.lock ?? 'key') === 'key').map(({ f, e }) => uid(f, e));
const keyChestsAll = ALL.filter(({ e }) => (e.type === 'chest' || e.type === 'pickup') && e.props.item === 'key').map(({ f, e }) => uid(f, e));
const chestsAll = ALL.filter(({ e }) => e.type === 'chest' || e.type === 'pickup').map(({ f, e }) => uid(f, e));
const ENTRANCE = ((): number => {
  const sp = floors[0]!.ents.find((e) => e.type === 'spawn' && e.id === 'entrance');
  if (!sp) throw new Error('no entrance spawn');
  return sp.y * W + sp.x;
})();
const BOSS_ROOM = ((): { fi: number; x: number; y: number; w: number; h: number } => {
  const hit = ALL.find(({ e }) => e.type === 'boss' && e.props.dungeon === DUNGEON);
  const room = hit?.f.rooms.find((r) => covers(r, hit.e.x, hit.e.y));
  if (!hit || !room) throw new Error('no boss room');
  return { fi: hit.f.i, x: room.x, y: room.y, w: room.w, h: room.h };
})();
type EnemyRow = { armor?: string; ghost?: boolean };
const ENEMIES = enemies as unknown as Record<string, EnemyRow | string>;

/** Dungeon-level state. */
interface DState {
  doors: Set<string>;
  facts: Set<string>;
  sig: string;
}
const mkState = (doors: Set<string>, facts: Set<string>): DState => ({ doors, facts, sig: `${[...doors].sort().join(',')}|${[...facts].sort().join(',')}` });

/** One exact situation inside a visit. */
interface Micro {
  fi: number;
  cell: number;
  blocks: number[];
  temp: string[];
}
interface Node {
  key: string;
  ms: Micro;
  region: Uint8Array;
  /** The situations one move away, and (once resolved) their keys. */
  next: Micro[];
  succ: string[];
  gains: Set<string>;
  chests: Set<string>;
  keyDoors: Set<string>;
  home: boolean;
  relic: boolean;
  bossRoom: boolean;
}
interface Grid {
  /** 1 = the player can stand here (blocks not yet considered). */
  walk: Uint8Array;
  /** 1 = stops bolts, sight lines and sliding blocks. */
  wall: Uint8Array;
  /** 1 = a block may come to rest here. */
  rest: Uint8Array;
  /** Entities that are in the world and matter to the search. */
  ents: MapEntity[];
}
// (People, words, scenes and keepsakes open nothing. Where a person stands is checked in tests/things.test.ts.)
const INERT = new Set(['spawn', 'sign', 'enemy', 'rest', 'npc', 'waystone', 'patch', 'block', 'trigger', 'keepsake', 'critter']);

class Solver {
  private grids = new WeakMap<DState, Map<string, Grid>>();
  private queue = new Int32Array(W * 64);
  private sigs = new WeakMap<DState, string[]>();
  private locals = new Map<string, Local>();
  private spellSets = new Map<string, Set<string>>();
  /** Blocks that could be taken out of their room. */
  escapes = new Set<string>();
  /** `roam`: also follow ONE block at a time out of its room (expensive). */
  constructor(readonly owned: readonly string[], readonly canLearn: boolean, readonly roam = false) {}

  spells(st: DState): Set<string> {
    let s = this.spellSets.get(st.sig);
    if (!s) {
      s = new Set(this.owned);
      if (st.facts.has(`spell:${SPELL}`)) s.add(SPELL);
      this.spellSets.set(st.sig, s);
    }
    return s;
  }

  cond(expr: unknown, st: DState, active: Set<string>): boolean {
    if (typeof expr !== 'string' || expr === '') return true;
    if (expr.includes('!')) throw new Error(`negated condition "${expr}" breaks the monotone model`);
    const sp = this.spells(st);
    return evalCond(expr, {
      flag: (n) => st.facts.has(n) || active.has(n),
      value: () => 0,
      has: (kind, id) => (kind === 'spell' ? sp.has(id) : kind === 'boss' || kind === 'dungeon' ? st.facts.has(`${kind}:${id}`) : false),
      quest: () => '',
    });
  }

  present(f: Floor, e: MapEntity, st: DState, active: Set<string>): boolean {
    // (A person who will leave one day is in the way for good here: the worst case.)
    if (e.type === 'npc') return true;
    if (['trigger', 'keepsake', 'critter'].includes(e.type)) return false;
    if (e.type !== 'door' && e.type !== 'patch' && e.type !== 'transition' && !this.cond(e.props.cond, st, active)) return false;
    if (e.type === 'obstacle' && st.facts.has(`gone:${uid(f, e)}`)) return false;
    if (e.type === 'boss' && st.facts.has(String(e.props.flag))) return false;
    return true;
  }

  doorOpen(f: Floor, e: MapEntity, st: DState, active: Set<string>): boolean {
    const lock = String(e.props.lock ?? 'key');
    if (lock === 'key') return st.doors.has(uid(f, e));
    if (lock === 'boss') return st.facts.has('bosskey');
    if (lock === 'cond') return this.cond(e.props.cond, st, active);
    if (lock !== 'shutter') throw new Error(`unknown lock ${lock}`);
    // Shutter: every creature of its room must be beatable.
    const room = f.rooms.find((r) => covers(r, e.x, e.y));
    const sp = this.spells(st);
    for (const o of f.ents) {
      if (!room || !covers(room, o.x, o.y)) continue;
      if (o.type === 'boss' && !st.facts.has(String(o.props.flag))) return false;
      if (o.type !== 'enemy') continue;
      const def = ENEMIES[String(o.props.kind)];
      if (!def || typeof def === 'string') return false;
      if (def.armor && !sp.has(def.armor)) return false;
      if (def.ghost && !sp.has('revelation')) return false;
    }
    return true;
  }

  grid(f: Floor, st: DState, active: Set<string>): Grid {
    let mine = this.grids.get(st);
    if (!mine) {
      mine = new Map();
      this.grids.set(st, mine);
    }
    const key = `${f.i}#${[...active].sort().join(',')}`;
    const hit = mine.get(key);
    if (hit) return hit;
    const n = W * f.map.height;
    const g: Grid = { walk: new Uint8Array(n), wall: new Uint8Array(n), rest: new Uint8Array(n), ents: f.ents.filter((e) => !INERT.has(e.type) && this.present(f, e, st, active)) };
    const frost = this.spells(st).has('frost');
    for (let c = 0; c < n; c++) {
      let k = f.map.collision[c]!;
      let solid = false;
      for (const e of f.at.get(c) ?? []) {
        if (e.type === 'patch') {
          if (this.cond(e.props.cond, st, active)) k = Number(e.props.terrain ?? 0);
          continue;
        }
        if (e.type === 'block' || !this.present(f, e, st, active)) continue;
        if (SOLID_TYPES.has(e.type) || e.type === 'obstacle') solid = true;
        if (e.type === 'door' && !this.doorOpen(f, e, st, active)) solid = true;
      }
      const noStand = k === TERRAIN.solid || k === TERRAIN.pit || k === TERRAIN.lava || (k === TERRAIN.current && !frost);
      g.walk[c] = !noStand && !solid ? 1 : 0;
      g.wall[c] = k === TERRAIN.solid || solid ? 1 : 0;
      g.rest[c] = (k === TERRAIN.floor || k === TERRAIN.ice) && !solid ? 1 : 0;
    }
    mine.set(key, g);
    return g;
  }

  /** Flags that hold right now: latched ones, complete torch sets, weighted plates. */
  active(f: Floor, blocks: number[], temp: string[]): Set<string> {
    const out = new Set<string>();
    const torchFlags = new Map<string, boolean>();
    for (const t of temp) if (!t.startsWith('lit:')) out.add(t);
    for (const e of f.ents) {
      if (e.type === 'torch' && typeof e.props.flag === 'string') {
        const lit = e.props.lit === true || temp.includes(`lit:${e.id}`);
        torchFlags.set(e.props.flag, (torchFlags.get(e.props.flag) ?? true) && lit);
      }
      if (e.type === 'plate' && typeof e.props.flag === 'string' && e.props.flag.startsWith('t.') && blocks.includes(e.y * W + e.x)) out.add(e.props.flag);
    }
    for (const [flag, all] of torchFlags) if (all && flag.startsWith('t.')) out.add(flag);
    return out;
  }

  flood(f: Floor, g: Grid, blocks: number[], from: number, blink: boolean): Uint8Array {
    const n = W * f.map.height;
    const seen = new Uint8Array(n);
    const isBlock = new Uint8Array(n);
    for (const b of blocks) isBlock[b] = 1;
    if (g.walk[from] !== 1 || isBlock[from] === 1) return seen;
    seen[from] = 1;
    const queue = this.queue;
    let top = 0;
    queue[top++] = from;
    const reach = blink ? 3 : 1;
    while (top > 0) {
      const c = queue[--top]!;
      const x = c % W;
      const y = (c - x) / W;
      for (const [dx, dy] of DIRS) {
        for (let d = 1; d <= reach; d++) {
          const nx = x + dx * d;
          const ny = y + dy * d;
          if (nx < 0 || ny < 0 || nx >= W || ny >= f.map.height) break;
          const nc = ny * W + nx;
          if (g.wall[nc] === 1 || isBlock[nc] === 1) break;
          if (g.walk[nc] === 1 && seen[nc] === 0) {
            seen[nc] = 1;
            queue[top++] = nc;
          }
        }
      }
    }
    return seen;
  }

  /** Can something flying straight from a reachable cell arrive at (x, y)? */
  inLine(f: Floor, g: Grid, blocks: number[], region: Uint8Array, x: number, y: number, range: number): boolean {
    for (const [dx, dy] of DIRS) {
      for (let d = 1; d <= range; d++) {
        const cx = x + dx * d;
        const cy = y + dy * d;
        if (cx < 0 || cy < 0 || cx >= W || cy >= f.map.height) break;
        const c = cy * W + cx;
        if (g.wall[c] === 1 || blocks.includes(c)) break;
        if (region[c] === 1) return true;
      }
    }
    return false;
  }

  /** Where a block starting at `from` comes to rest (engine: slideBlock). */
  slide(f: Floor, g: Grid, blocks: number[], from: number, dx: number, dy: number, cells: number, float: boolean): number {
    let x = from % W;
    let y = (from - x) / W;
    let rest = from;
    for (let i = 0; i < cells; i++) {
      x += dx;
      y += dy;
      if (x < 0 || y < 0 || x >= W || y >= f.map.height) break;
      const c = y * W + x;
      if (g.wall[c] === 1 || blocks.includes(c)) break;
      if (g.rest[c] === 1) rest = c;
      else if (!float) break;
    }
    return rest;
  }

  /** Close a situation over everything that only opens things, and list its moves. */
  node(ms: Micro, st: DState): Node {
    const f = floors[ms.fi]!;
    const sp = this.spells(st);
    const temp = [...ms.temp];
    const gains = new Set<string>();
    let g!: Grid;
    let region!: Uint8Array;
    let active!: Set<string>;
    const produce = (flag: string): boolean => {
      if (flag === '') return false;
      if (!flag.startsWith('t.')) {
        if (!st.facts.has(flag)) gains.add(flag);
        return false;
      }
      if (temp.includes(flag)) return false;
      temp.push(flag);
      return true;
    };
    const near = (e: MapEntity): boolean => DIRS.some(([dx, dy]) => region[(e.y + dy) * W + e.x + dx] === 1);
    for (let round = 0; round < 30; round++) {
      active = this.active(f, ms.blocks, temp);
      g = this.grid(f, st, active);
      region = this.flood(f, g, ms.blocks, ms.cell, sp.has('blink'));
      let grew = false;
      for (const e of g.ents) {
        const flag = String(e.props.flag ?? '');
        if (e.type === 'torch' && e.props.lit !== true && !temp.includes(`lit:${e.id}`) && sp.has('flame') && this.inLine(f, g, ms.blocks, region, e.x, e.y, 2)) {
          temp.push(`lit:${e.id}`);
          grew = true;
        }
        // A `blockOnly` plate ignores the hero's weight: only a block latches it.
        if (e.type === 'plate' && e.props.latch === true && ((e.props.blockOnly !== true && region[e.y * W + e.x] === 1) || ms.blocks.includes(e.y * W + e.x))) grew = produce(flag) || grew;
        // The echo he leaves on a plate holds it down, and the way he goes then stays open.
        if (e.type === 'plate' && e.props.latch !== true && e.props.blockOnly !== true && sp.has('echo') && region[e.y * W + e.x] === 1) grew = produce(flag) || grew;
        // Melee from the next cell, or a wand shot down a clear line.
        if (e.type === 'switch' && (near(e) || this.inLine(f, g, ms.blocks, region, e.x, e.y, 5))) grew = produce(flag) || grew;
        if (e.type === 'conduit' && sp.has('lightning') && this.inLine(f, g, ms.blocks, region, e.x, e.y, 5)) grew = produce(flag) || grew;
        if (e.type === 'turbine' && sp.has('gale') && this.inLine(f, g, ms.blocks, region, e.x, e.y, 3)) grew = produce(flag) || grew;
      }
      if (!grew) break;
    }
    temp.sort();
    let min = -1;
    for (let c = 0; c < region.length && min < 0; c++) if (region[c] === 1) min = c;
    const key = `${ms.fi}|${min}|${ms.blocks.join(',')}|${temp.join(',')}`;
    const out: Node = { key, ms: { fi: ms.fi, cell: ms.cell, blocks: ms.blocks, temp }, region, next: [], succ: [], gains, chests: new Set(), keyDoors: new Set(), home: false, relic: false, bossRoom: false };
    if (min < 0) return out;
    if (f.i === 0 && region[ENTRANCE] === 1) out.home = true;
    if (f.i === BOSS_ROOM.fi) for (let y = BOSS_ROOM.y + 1; y < BOSS_ROOM.y + BOSS_ROOM.h - 1; y++) for (let x = BOSS_ROOM.x + 1; x < BOSS_ROOM.x + BOSS_ROOM.w - 1; x++) out.bossRoom ||= region[y * W + x] === 1;

    for (const e of g.ents) {
      const on = region[e.y * W + e.x] === 1;
      if (e.type === 'obstacle' && e.props.respawn !== true) {
        const weak = String(e.props.weak ?? 'flame');
        if (sp.has(weak) && (near(e) || this.inLine(f, g, ms.blocks, region, e.x, e.y, weak === 'flame' ? 2 : 4))) gains.add(`gone:${uid(f, e)}`);
      }
      if (e.type === 'chest' || e.type === 'pickup') {
        // A pickup is walked onto, or yanked across a gap with Telekinesis.
        const got = e.type === 'chest' ? near(e) : on || (sp.has('telekinesis') && this.inLine(f, g, ms.blocks, region, e.x, e.y, 5));
        if (!got) continue;
        out.chests.add(uid(f, e));
        const item = String(e.props.item);
        if (item === 'bosskey' && !st.facts.has('bosskey')) gains.add('bosskey');
        if (item === `spell:${SPELL}` && this.canLearn && !st.facts.has(item)) gains.add(item);
      }
      if (e.type === 'tablet' && this.canLearn && st.facts.has(String(e.props.flag)) && !st.facts.has(`spell:${String(e.props.spell)}`) && tabletFoot(e).some(([x, y]) => region[y * W + x] === 1)) gains.add(`spell:${String(e.props.spell)}`);
      if (e.type === 'door' && (e.props.lock ?? 'key') === 'key' && near(e)) out.keyDoors.add(uid(f, e));
      if (e.type === 'relic' && e.props.dungeon === DUNGEON && on && st.facts.has(`${DUNGEON}.boss`)) out.relic = true;
      if (e.type === 'boss') {
        const need = BOSS_NEEDS[String(e.props.boss)];
        if (need === undefined) throw new Error(`unknown boss ${String(e.props.boss)}`);
        const room = f.rooms.find((r) => covers(r, e.x, e.y));
        let inRoom = false;
        if (room) for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) inRoom ||= region[y * W + x] === 1;
        if (inRoom && (need === null || sp.has(need))) gains.add(String(e.props.flag));
      }
      if (e.type === 'transition' && on && this.cond(e.props.cond, st, active)) {
        const ti = FLOOR_IDS.indexOf(String(e.props.targetMap));
        if (ti < 0) {
          out.home = true;
          continue;
        }
        const tf = floors[ti]!;
        const spawn = tf.ents.find((o) => o.type === 'spawn' && o.id === e.props.targetSpawn);
        if (!spawn) throw new Error(`${uid(f, e)}: no spawn ${String(e.props.targetSpawn)} on ${tf.id}`);
        out.next.push({ fi: ti, cell: spawn.y * W + spawn.x, blocks: tf.home, temp: [] });
      }
    }

    // Block moves.
    const tk = sp.has('telekinesis');
    const displacedRooms = new Set<number>();
    ms.blocks.forEach((b, i) => {
      if (b !== f.home[i]) displacedRooms.add(f.blockRoom[i]!);
    });
    const dedupe = new Set<string>();
    const inHome = (i: number, c: number): boolean => {
      const room = f.rooms[f.blockRoom[i]!]!;
      const x = c % W;
      const y = (c - x) / W;
      return x > room.x && x < room.x + room.w - 1 && y > room.y && y < room.y + room.h - 1;
    };
    const moved = (i: number, to: number, player: number): void => {
      if (to === ms.blocks[i]) return;
      if (!inHome(i, to)) {
        // Dragged out through a doorway.
        this.escapes.add(uid(f, f.blocks[i]!));
        if (!this.roam || ms.blocks.some((b, j) => j !== i && !inHome(j, b))) return;
      }
      const id = `${i},${to},${player}`;
      if (dedupe.has(id)) return;
      dedupe.add(id);
      const blocks = [...ms.blocks];
      blocks[i] = to;
      out.next.push({ fi: ms.fi, cell: player, blocks, temp });
    };
    ms.blocks.forEach((b, i) => {
      if ([...displacedRooms].some((r) => r !== f.blockRoom[i])) return;
      const heavy = f.blocks[i]!.props.heavy === true;
      const bx = b % W;
      const by = (b - bx) / W;
      const others = ms.blocks.filter((_, j) => j !== i);
      for (const [dx, dy] of DIRS) {
        // (dx, dy) points from the block towards the player.
        const p1 = (by + dy) * W + bx + dx;
        if (region[p1] === 1) {
          if (!heavy) moved(i, this.slide(f, g, others, b, -dx, -dy, 1, false), p1);
          if (tk) moved(i, this.slide(f, g, others, b, -dx, -dy, 6, true), p1);
        }
        if (!tk) continue;
        for (let k = 2; k <= 6; k++) {
          const gap = (by + dy * (k - 1)) * W + bx + dx * (k - 1);
          if (g.wall[gap] === 1 || others.includes(gap)) break;
          const px = bx + dx * k;
          const py = by + dy * k;
          if (px < 0 || py < 0 || px >= W || py >= f.map.height) break;
          const p = py * W + px;
          if (region[p] !== 1) continue;
          // Standing a little nearer or farther inside the cell changes the pull by one.
          for (const n of [k - 1, k - 2]) if (n >= 1) moved(i, this.slide(f, g, others, b, dx, dy, n, true), p);
        }
      }
    });
    return out;
  }

  /** The part of a dungeon state this floor can notice (so its searches are shared between states). */
  floorSig(st: DState, f: Floor): string {
    let mine = this.sigs.get(st);
    if (!mine) {
      mine = [];
      this.sigs.set(st, mine);
    }
    let sig = mine[f.i];
    if (sig === undefined) {
      const text = FLOOR_TEXT[f.i]!;
      const facts = [...st.facts].filter((x) => x.startsWith('spell:') || (x.startsWith('gone:') ? x.startsWith(`gone:${f.id}/`) : x === 'bosskey' ? text.includes('"boss"') || text.includes('bosskey') : text.includes(`"${x}"`) || text.includes(x)));
      sig = `${f.i}#${[...st.doors].filter((d) => d.startsWith(`${f.id}/`)).sort().join(',')}#${facts.sort().join(',')}`;
      mine[f.i] = sig;
    }
    return sig;
  }

  /** Everything reachable on ONE floor from a situation; stairs are recorded, not taken. */
  private searchFloor(st: DState, from: Micro): Local {
    const nodes = new Map<string, Node>();
    const alias = new Map<string, string>();
    // Moves that put the same blocks in the same place share their floods.
    const groups = new Map<string, { region: Uint8Array; q: string }[]>();
    const resolve = (m: Micro): Node | string => {
      const bk = m.blocks.join(',');
      const gk = `${bk}|${m.temp.join(',')}`;
      let group = groups.get(gk);
      if (!group) {
        group = [];
        groups.set(gk, group);
      }
      let q = group.find((x) => x.region[m.cell] === 1)?.q;
      if (q === undefined) {
        const f = floors[m.fi]!;
        const region = this.flood(f, this.grid(f, st, this.active(f, m.blocks, m.temp)), m.blocks, m.cell, this.spells(st).has('blink'));
        let min = -1;
        for (let c = 0; c < region.length && min < 0; c++) if (region[c] === 1) min = c;
        q = `${m.fi}|${min}|${gk}`;
        if (min >= 0) group.push({ region, q });
      }
      const known = alias.get(q);
      if (known !== undefined) return known;
      const n = this.node(m, st);
      alias.set(q, n.key);
      return n;
    };
    const first = this.node(from, st);
    const stack: Node[] = [first];
    while (stack.length > 0) {
      const n = stack.pop()!;
      if (nodes.has(n.key)) continue;
      nodes.set(n.key, n);
      if (nodes.size > 200000) throw new Error('visit search exploded');
      for (const m of n.next) {
        if (m.fi !== n.ms.fi) continue;
        const r = resolve(m);
        const k = typeof r === 'string' ? r : r.key;
        if (k.split('|')[1] === '-1') throw new Error(`a block move left the player inside something: ${JSON.stringify(m)}`);
        n.succ.push(k);
        if (typeof r !== 'string' && !nodes.has(k)) stack.push(r);
      }
    }
    return { start: first.key, nodes };
  }

  /** Floor search from an arrival point (blocks home, no t. flags): cached. */
  arrival(st: DState, fi: number, cell: number): Local {
    const key = `${this.floorSig(st, floors[fi]!)}@${cell}`;
    let hit = this.locals.get(key);
    if (!hit) {
      hit = this.searchFloor(st, { fi, cell, blocks: floors[fi]!.home, temp: [] });
      this.locals.set(key, hit);
    }
    return hit;
  }

  /** Every situation reachable in this dungeon state, across both floors. */
  visit(st: DState, from: Micro | null): Visit {
    const out: Visit = { nodes: new Map(), cross: [] };
    const done = new Set<string>();
    const todo: { fi: number; cell: number; fromKey: string | null }[] = [];
    const take = (l: Local): void => {
      for (const n of l.nodes.values()) {
        const had = out.nodes.has(n.key);
        if (!had) out.nodes.set(n.key, n);
        if (had) continue;
        for (const m of n.next) if (m.fi !== n.ms.fi) todo.push({ fi: m.fi, cell: m.cell, fromKey: n.key });
      }
    };
    if (from) take(this.searchFloor(st, from));
    else todo.push({ fi: 0, cell: ENTRANCE, fromKey: null });
    while (todo.length > 0) {
      const t = todo.pop()!;
      const l = this.arrival(st, t.fi, t.cell);
      if (t.fromKey !== null) out.cross.push([t.fromKey, l.start]);
      const id = `${t.fi}@${t.cell}`;
      if (done.has(id)) continue;
      done.add(id);
      take(l);
    }
    return out;
  }
}

interface Local {
  start: string;
  nodes: Map<string, Node>;
}
interface Visit {
  nodes: Map<string, Node>;
  /** Stairs: [from node, the fresh node on the other floor]. */
  cross: [string, string][];
}
const FLOOR_TEXT = floors.map((f) => JSON.stringify(f.ents));

const withFact = (sv: Solver, st: DState, gains: Iterable<string>): DState => {
  const facts = new Set(st.facts);
  for (const g of gains) {
    // (The miniboss hands over nothing: the spell is taken from the tablet its fall has woken.)
    if (g.startsWith('spell:') && !sv.canLearn) continue;
    facts.add(g);
  }
  return mkState(st.doors, facts);
};
const describeNode = (n: Node): string => {
  const f = floors[n.ms.fi]!;
  const c = (v: number): string => `${v % W},${Math.floor(v / W)}`;
  const moved = n.ms.blocks.map((b, i) => (b === f.home[i] ? '' : `${f.blocks[i]!.id}@${c(b)}`)).filter((s) => s !== '');
  return `${f.id} player ${c(n.ms.cell)} blocks[${moved.join(' ')}] temp[${n.ms.temp.join(' ')}]`;
};

interface Summary {
  nodes: number;
  gains: Set<string>;
  chests: Set<string>;
  keyDoors: Set<string>;
  relic: boolean;
  bossRoom: boolean;
  floor2: boolean;
  traps: string[];
  /** Cells any block can ever occupy, per block uid. */
  blockCells: Map<string, Set<number>>;
}

/**
 * Breadth-first from one situation, this time following a block out of its
 * room too, until a situation already known to be fine (or the entrance) turns up.
 */
function roamsFree(rv: Solver, st: DState, from: Micro, ok: Set<string> | null): boolean {
  const seen = new Set<string>();
  let layer = [rv.node(from, st)];
  for (let n = 0; layer.length > 0 && n < 20000; ) {
    const next: Node[] = [];
    for (const cur of layer) {
      if (seen.has(cur.key)) continue;
      seen.add(cur.key);
      n++;
      if (cur.home || ok?.has(cur.key)) return true;
      for (const m of cur.next) next.push(rv.node(m, st));
    }
    layer = next;
  }
  return false;
}

function summarize(sv: Solver, rv: Solver, st: DState, checkTraps: boolean): Summary {
  const v = sv.visit(st, null);
  const nodes = v.nodes;
  const out: Summary = { nodes: nodes.size, gains: new Set(), chests: new Set(), keyDoors: new Set(), relic: false, bossRoom: false, floor2: false, traps: [], blockCells: new Map() };
  for (const n of nodes.values()) {
    for (const g of n.gains) out.gains.add(g);
    for (const c of n.chests) out.chests.add(c);
    for (const d of n.keyDoors) out.keyDoors.add(d);
    out.relic ||= n.relic;
    out.bossRoom ||= n.bossRoom;
    out.floor2 ||= n.ms.fi === 1;
    const f = floors[n.ms.fi]!;
    n.ms.blocks.forEach((b, i) => {
      const id = uid(f, f.blocks[i]!);
      if (!out.blockCells.has(id)) out.blockCells.set(id, new Set());
      out.blockCells.get(id)!.add(b);
    });
  }
  if (!checkTraps) return out;
  // Backward closure from the situations that can walk out of the entrance.
  const pred = new Map<string, string[]>();
  const link = (from: string, to: string): void => {
    const l = pred.get(to);
    if (l) l.push(from);
    else pred.set(to, [from]);
  };
  for (const n of nodes.values()) for (const s of n.succ) link(n.key, s);
  for (const [from, to] of v.cross) link(from, to);
  const ok = new Set<string>();
  const stack = [...nodes.values()].filter((n) => n.home).map((n) => n.key);
  while (stack.length > 0) {
    const k = stack.pop()!;
    if (ok.has(k)) continue;
    ok.add(k);
    for (const p of pred.get(k) ?? []) if (!ok.has(p)) stack.push(p);
  }
  for (const n of nodes.values()) {
    if (ok.has(n.key)) continue;
    // Not from here while every weight stays in its room: the way out may be
    // to send one through a doorway.
    if (roamsFree(rv, st, n.ms, ok)) continue;
    // Still not. Earning permanent progress on the way out is allowed (it
    // only ever adds): carry on from this very situation.
    let cur = st;
    let free = false;
    for (let i = 0; i < 12 && !free; i++) {
      const local = sv.visit(cur, n.ms);
      const gains = new Set<string>();
      for (const m of local.nodes.values()) {
        free ||= m.home;
        for (const g of m.gains) gains.add(g);
      }
      if (gains.size === 0) break;
      cur = withFact(sv, cur, gains);
      free ||= roamsFree(rv, cur, n.ms, null);
    }
    if (!free) out.traps.push(`${describeNode(n)} in state ${st.sig}`);
  }
  return out;
}

interface Explored {
  states: number;
  microNodes: number;
  terminals: { st: DState; s: Summary }[];
  maxFacts: Set<string>;
  everChests: Set<string>;
  everFloor2: boolean;
  stuck: string[];
  traps: string[];
  blockCells: Map<string, Set<number>>;
}

const memo = new Map<string, Explored>();
/** DFS over every order of opening key doors and earning permanent facts. */
function explore(owned: readonly string[], canLearn: boolean, checkTraps: boolean, fresh = false): Explored {
  const key = `${owned.join('+')}|${String(canLearn)}`;
  const hit = memo.get(`${key}|true`) ?? memo.get(`${key}|${String(checkTraps)}`);
  if (hit && !fresh) return hit;
  const sv = new Solver(owned, canLearn);
  const rv = new Solver(owned, canLearn, true);
  const out: Explored = { states: 0, microNodes: 0, terminals: [], maxFacts: new Set(), everChests: new Set(), everFloor2: false, stuck: [], traps: [], blockCells: new Map() };
  const seen = new Set<string>();
  const keyNow = new Set(ALL.filter(({ e }) => (e.type === 'chest' || e.type === 'pickup') && e.props.item === 'key').map(({ f, e }) => uid(f, e)));
  const go = (st: DState): void => {
    if (seen.has(st.sig)) return;
    seen.add(st.sig);
    out.states++;
    const s = summarize(sv, rv, st, checkTraps);
    out.microNodes += s.nodes;
    out.traps.push(...s.traps);
    out.everFloor2 ||= s.floor2;
    for (const f of st.facts) out.maxFacts.add(f);
    for (const c of s.chests) out.everChests.add(c);
    for (const [id, cells] of s.blockCells) {
      if (!out.blockCells.has(id)) out.blockCells.set(id, new Set());
      for (const c of cells) out.blockCells.get(id)!.add(c);
    }
    const keys = [...s.chests].filter((c) => keyNow.has(c)).length;
    const spare = keys - st.doors.size;
    expect(spare, `keys in hand can never be negative (${st.sig})`).toBeGreaterThanOrEqual(0);
    const closed = [...s.keyDoors].filter((d) => !st.doors.has(d));
    const moves: DState[] = [];
    for (const g of s.gains) moves.push(withFact(sv, st, [g]));
    if (spare > 0) for (const d of closed) moves.push(mkState(new Set([...st.doors, d]), st.facts));
    if (moves.length === 0) {
      out.terminals.push({ st, s });
      if (st.doors.size < keyDoorsAll.length) out.stuck.push(`${st.sig} (spare keys ${spare}, doors in reach ${closed.join(' ')})`);
      return;
    }
    for (const m of moves) go(m);
  };
  go(mkState(new Set(), new Set()));
  if (!fresh) memo.set(`${key}|${String(checkTraps)}`, out);
  return out;
}


describe('d03 static solver', () => {
  it('sanity: the model understands everything on both floors', { timeout: 300000 }, () => {
    expect(keyDoorsAll.length).toBe(4);
    expect(keyChestsAll.length).toBe(4);
    for (const { f, e } of ALL) {
      expect(KNOWN_TYPES.has(e.type), `${uid(f, e)}: type ${e.type} is not modelled`).toBe(true);
      expect(e.props.hidden === true, `${uid(f, e)}: hidden things are not modelled`).toBe(false);
      if (e.type === 'enemy') expect(Object.keys(ENEMIES), `enemy kind ${String(e.props.kind)}`).toContain(String(e.props.kind));
      if (e.type === 'boss') expect(Object.keys(BOSS_NEEDS)).toContain(String(e.props.boss));
      if (e.type === 'switch') expect(e.props.once, `${uid(f, e)}: toggle switches are not modelled`).toBe(true);
      if (e.type === 'torch') expect(Number(e.props.timer ?? 0), `${uid(f, e)}: timed torches are not modelled`).toBe(0);
      if (e.type === 'patch') expect(Number(e.props.terrain ?? 0), `${uid(f, e)}: a patch may only open ground`).toBe(TERRAIN.floor);
    }
    // With no spells at all the mines cannot be finished (the solver is not vacuous).
    const none = explore([], true, false);
    expect(none.maxFacts.has('d03.boss')).toBe(false);
  });

  it('(a) the miniboss falls and Telekinesis is won without Telekinesis, Gale or any later spell', { timeout: 300000 }, () => {
    const ex = explore(EARLIER, false, false);
    expect(ex.maxFacts.has('d03.burrower'), 'miniboss can be reached and beaten').toBe(true);
    // ... and without the spell nothing past it opens.
    expect(ex.maxFacts.has('d03.hoist')).toBe(false);
    expect(ex.maxFacts.has('bosskey')).toBe(false);
    expect(ex.maxFacts.has('d03.boss')).toBe(false);
    expect(ex.everFloor2, 'floor 2 without the spell').toBe(false);
    for (const id of ['d03_f1/ring_chest', 'd03_f2/fragment', 'd03_f2/key3', 'd03_f2/key4']) expect(ex.everChests.has(id), id).toBe(false);
    expect(ex.stuck.length, 'two doors stay shut for good without the spell').toBeGreaterThan(0);
    const learn = explore(EARLIER, true, false);
    expect(learn.maxFacts.has(`spell:${SPELL}`)).toBe(true);
  });

  it('(b)(c) every order of doors and progress ends at the relic; keys never run out', { timeout: 300000 }, () => {
    for (const owned of [EARLIER, [...EARLIER, SIBLING], [...EARLIER, SIBLING, ...LATER]]) {
      const ex = explore(owned, true, false);
      expect(ex.stuck, `stuck states with ${owned.join('+')}`).toEqual([]);
      expect(ex.terminals.length).toBeGreaterThan(0);
      for (const t of ex.terminals) {
        expect(t.st.doors.size, 'all key doors opened').toBe(keyDoorsAll.length);
        expect(t.st.facts.has('d03.boss')).toBe(true);
        expect(t.st.facts.has('bosskey')).toBe(true);
        expect(t.s.bossRoom, 'boss room').toBe(true);
        expect(t.s.relic, 'relic reachable').toBe(true);
      }
      expect(ex.states).toBeGreaterThan(20);
    }
  });

  it('(b) the sibling spell changes nothing: same chests, same states with and without Gale', { timeout: 300000 }, () => {
    const a = explore(EARLIER, true, false);
    const b = explore([...EARLIER, SIBLING], true, false);
    expect([...a.everChests].sort()).toEqual([...b.everChests].sort());
    expect(a.states).toBe(b.states);
    expect(a.microNodes).toBe(b.microNodes);
  });

  it('(d) every chest and pickup is reachable (allowed spells + Telekinesis, and with all eight)', { timeout: 300000 }, () => {
    for (const owned of [EARLIER, [...EARLIER, SIBLING, ...LATER]]) {
      const ex = explore(owned, true, false);
      for (const t of ex.terminals) expect([...t.s.chests].sort(), owned.join('+')).toEqual([...chestsAll].sort());
    }
  });

  it('(e) no one-way traps: from every situation in every state the entrance can be reached again', { timeout: 300000 }, () => {
    for (const owned of [EARLIER, [...EARLIER, SIBLING], ['flame'], [...EARLIER, SIBLING, 'echo']]) {
      const ex = explore(owned, true, true);
      expect(ex.traps.slice(0, 10), owned.join('+')).toEqual([]);
      expect(ex.microNodes).toBeGreaterThan(200);
    }
  });

  it('a weight dragged out of its room never plugs the way (one roaming block at a time, end state)', { timeout: 300000 }, () => {
    const ex = explore(EARLIER, true, false);
    const end = ex.terminals[0]!.st;
    const rv = new Solver(EARLIER, true, true);
    const t0 = Date.now();
    const s = summarize(rv, rv, end, true);
    console.log(`[d03 solver] roaming: ${s.nodes} situations in ${Date.now() - t0} ms, escapes ${[...rv.escapes].join(' ')}`);
    expect(s.traps.slice(0, 10)).toEqual([]);
  });

  it('the solver is not blind: sabotaged maps are caught', { timeout: 300000 }, () => {
    const ent = (floor: number, id: string): MapEntity => {
      const e = floors[floor]!.map.entities.find((o) => o.id === id);
      if (!e) throw new Error(`no entity ${id}`);
      return e;
    };
    // 1. The Cart Shed as first built: an unlatched plate. Come back with
    //    Telekinesis, cross, pull the block off the plate from the far side:
    //    the plank is gone and no pull or shove can put the block back.
    const plate = ent(0, 'shed_plate');
    plate.props.latch = false;
    const a = explore(EARLIER, true, true, true);
    plate.props.latch = true;
    expect(a.traps.length, 'one-way trap detected').toBeGreaterThan(0);
    expect(a.traps[0]).toContain('d03_f1');
    // 2. A miners' gate that is always open lets the third key be spent on
    //    the Vault while the fourth key sits behind the other door.
    const gate = ent(1, 'r1_2_door_w');
    const cond = gate.props.cond;
    gate.props.cond = '';
    const b = explore(EARLIER, true, false, true);
    gate.props.cond = cond;
    expect(b.stuck.length, 'key softlock detected').toBeGreaterThan(0);
    // 3. A hoist that needs the sibling spell.
    const hoist = ent(0, 'hoist_plate');
    hoist.props.cond = 'spell:gale';
    const c = explore(EARLIER, true, false, true);
    delete hoist.props.cond;
    expect(c.maxFacts.has('d03.boss'), 'sibling requirement detected').toBe(false);
    // 4. The second key behind a heavy block: the spell would be needed to win the spell.
    const k2 = ent(0, 'key2');
    const ring = ent(0, 'ring_chest');
    [k2.props.item, ring.props.item] = [ring.props.item!, k2.props.item!];
    const e = explore(EARLIER, true, false, true);
    [k2.props.item, ring.props.item] = [ring.props.item, k2.props.item];
    expect(e.maxFacts.has('d03.burrower'), 'spell-before-spell detected').toBe(false);
    // And the real map is back as it was.
    expect([plate.props.latch, gate.props.cond, hoist.props.cond, k2.props.item, ring.props.item]).toEqual([true, 'd03.gate', undefined, 'key', 'ring:stability']);
  });

  it('each earlier spell: Flame is needed (the lamps), Frost only for the shortcut', { timeout: 300000 }, () => {
    const done = (owned: string[]): boolean => explore(owned, true, false).maxFacts.has('d03.boss');
    expect(done(['flame']), 'without Frost').toBe(true);
    expect(done(['frost']), 'without Flame').toBe(false);
    expect(explore(EARLIER, true, false).maxFacts.has('d03.shortcut')).toBe(true);
  });
});

