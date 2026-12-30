// D01 Overgrown Sanctuary: an independent STATIC solver over the built map
// JSON. It knows nothing about the walkthrough: it floods the floor cell by
// cell and explores every order in which the player could open key doors and
// earn permanent progress, proving the dungeon cannot softlock.
//
// Model (deliberately conservative):
//  - A state is { opened key doors, permanent facts }. Facts are permanent
//    flags (d01.vestibule, d01.thorn1 ...), the boss key, removed obstacles
//    and beaten bosses. Flame is known once the Warden has fallen (it drops
//    the spell). Small keys are collected as soon as their chest can be
//    reached (that never hurts).
//  - Inside a state, temporary `t.` flags are closed over: a flag counts when
//    a device that sets it can be operated from a reachable cell with what
//    the player owns (timing itself is covered by the walkthrough test).
//  - Pits block (Blink: gaps of up to 3 tiles), obstacles need their weak
//    spell, heavy blocks need Telekinesis, hidden things need Revelation,
//    key doors need to be opened, the boss door
//    needs the boss key, cond doors and patches need their condition.
//    Shutters let the hero in and open again once everything hostile in the
//    room can be beaten with the spells in hand.
//  - Switches answer to a melee blow from the next cell or to a wand shot
//    along a clear line of up to 5 tiles (shots fly over pits, not through
//    solid things). Lamps need Flame from at most 2 tiles.

import { describe, expect, it } from 'vitest';
import type { GameMap, MapEntity } from '../src/core/mapFormat';
import { TERRAIN } from '../src/core/mapFormat';
import { getTileId } from '../src/core/mapFormat';
import { evalCond } from '../src/game/cond';
import { wrapText } from '../src/platform/pixelFont';
import enemies from '../src/content/enemies/d01.json';
import { shippedMaps, tabletFoot } from './helpers';

const maps = shippedMaps();
const FLOOR = 'd01_f1';
const DUNGEON = 'd01';
const SPELL = 'flame';
const SIBLING = 'frost';
const LATER = ['telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'];
/** What it takes to beat each boss, beyond standing in its room. */
const BOSS_NEEDS: Record<string, { spell?: string }> = {
  d01_warden: {},
  d01_hollow_bloom: { spell: SPELL },
};
/** Flag of the miniboss that wakes the tablet with the spell. */
const SPELL_FLAG = 'd01.warden';
const SOLID_TYPES = new Set(['tablet', 'chest', 'sign', 'conduit', 'turbine', 'rest', 'torch', 'switch', 'npc', 'waystone']);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
type EnemyInfo = { armor?: string; ghost?: boolean };
const ENEMY = enemies as unknown as Record<string, EnemyInfo>;

interface State {
  doors: Set<string>;
  facts: Set<string>;
}
interface Reach {
  cells: Set<number>;
  temp: Set<string>;
  /** t. flags kept by a block resting on a plate: they hold while the hero is away. */
  held: Set<string>;
  /** Facts that could be earned from here (not yet in the state). */
  gains: Set<string>;
  keyChests: Set<string>;
  chests: Set<string>;
  keyDoors: Set<string>;
  exit: boolean;
  relic: boolean;
}
const map: GameMap = maps.get(FLOOR) as GameMap;
const ck = (x: number, y: number): number => (y + 1) * 1000 + (x + 1);
const unck = (c: number): [number, number] => [(c % 1000) - 1, Math.floor(c / 1000) - 1];
const covers = (e: MapEntity, x: number, y: number): boolean => x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h;
const keyDoorsAll = map.entities.filter((e) => e.type === 'door' && (e.props.lock ?? 'key') === 'key').map((e) => e.id);
const keyChestsAll = map.entities.filter((e) => (e.type === 'chest' || e.type === 'pickup') && e.props.item === 'key').map((e) => e.id);
const chestsAll = map.entities.filter((e) => e.type === 'chest' || e.type === 'pickup').map((e) => e.id);
const rooms = map.entities.filter((e) => e.type === 'room');
const roomOf = (x: number, y: number): MapEntity | undefined => rooms.find((e) => covers(e, x, y));
/** Entities by cell (rooms excluded), so cell queries do not scan the map. */
const INDEX = new Map<number, MapEntity[]>();
for (const e of map.entities) {
  if (e.type === 'room') continue;
  for (let y = e.y; y < e.y + Math.max(1, e.h); y++) {
    for (let x = e.x; x < e.x + Math.max(1, e.w); x++) {
      const list = INDEX.get(ck(x, y));
      if (list) list.push(e);
      else INDEX.set(ck(x, y), [e]);
    }
  }
}
const NONE: MapEntity[] = [];
const NO_TEMP: Set<string> = new Set<string>();
/** Creatures sharing a room with a (shutter) door. */
const hostileMemo = new Map<string, MapEntity[]>();
function hostilesOf(door: MapEntity): MapEntity[] {
  let list = hostileMemo.get(door.id);
  if (!list) {
    const room = roomOf(door.x, door.y);
    list = map.entities.filter((o) => room !== undefined && covers(room, o.x, o.y) && (o.type === 'boss' || o.type === 'enemy'));
    hostileMemo.set(door.id, list);
  }
  return list;
}
/**
 * Facts that only ever add footing or loot and gate no choice (burnt roots,
 * beaten guards): earned greedily, in one fixed order, so the search branches
 * only on key doors and on the flags that open or close ways.
 */
const enemyFlags = new Set(map.entities.filter((e) => e.type === 'enemy' && typeof e.props.flag === 'string').map((e) => String(e.props.flag)));
const minor = (fact: string): boolean => fact.startsWith('gone:') || enemyFlags.has(fact);
const at = (x: number, y: number): MapEntity[] => INDEX.get(ck(x, y)) ?? NONE;

class Solver {
  constructor(readonly owned: readonly string[], readonly canLearn: boolean) {}

  private spellMemo = new WeakMap<State, Set<string>>();
  spells(st: State): Set<string> {
    const hit = this.spellMemo.get(st);
    if (hit) return hit;
    const s = new Set(this.owned);
    this.spellMemo.set(st, s);
    if (this.canLearn && st.facts.has(`spell:${SPELL}`)) s.add(SPELL);
    return s;
  }

  cond(expr: unknown, st: State, temp: Set<string>): boolean {
    if (typeof expr !== 'string' || expr === '') return true;
    const sp = this.spells(st);
    if (expr.includes('!')) throw new Error(`negated condition "${expr}" breaks the monotone model`);
    return evalCond(expr, {
      flag: (n) => st.facts.has(n) || temp.has(n),
      value: () => 0,
      has: (kind, id) => (kind === 'spell' ? sp.has(id) : kind === 'boss' || kind === 'dungeon' ? st.facts.has(`${kind}:${id}`) : false),
      quest: () => '',
    });
  }

  /** Is the entity in the world at all in this state? */
  present(e: MapEntity, st: State, temp: Set<string>): boolean {
    const sp = this.spells(st);
    if (e.props.hidden === true && !sp.has('revelation')) return false;
    if (e.type !== 'door' && e.type !== 'patch' && e.type !== 'transition' && !this.cond(e.props.cond, st, temp)) return false;
    if (e.type === 'obstacle' && st.facts.has(`gone:${e.id}`)) return false;
    if ((e.type === 'boss' || e.type === 'enemy') && typeof e.props.flag === 'string' && st.facts.has(e.props.flag)) return false;
    return true;
  }

  /** Can this creature be beaten with the spells in hand? */
  beatable(e: MapEntity, sp: Set<string>): boolean {
    if (e.type === 'boss') {
      const need = BOSS_NEEDS[String(e.props.boss)];
      return need !== undefined && (!need.spell || sp.has(need.spell));
    }
    const def = ENEMY[String(e.props.kind)];
    if (!def) return false;
    if (def.armor && !sp.has(def.armor)) return false;
    if (def.ghost && !sp.has('revelation')) return false;
    return true;
  }

  doorOpen(e: MapEntity, st: State, temp: Set<string>): boolean {
    const lock = String(e.props.lock ?? 'key');
    if (lock === 'key') return st.doors.has(e.id);
    if (lock === 'boss') return st.facts.has('bosskey');
    if (lock === 'cond') return this.cond(e.props.cond, st, temp);
    // Shutter: open on the way in; it opens again once the room is cleared,
    // so everything hostile in it must be beaten or beatable.
    const sp = this.spells(st);
    for (const o of hostilesOf(e)) {
      if (!this.present(o, st, temp)) continue;
      if (!this.beatable(o, sp)) return false;
    }
    return true;
  }

  /** Terrain kind of a cell with patches applied. */
  terrain(x: number, y: number, st: State, temp: Set<string>): number {
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) return TERRAIN.solid;
    for (const e of at(x, y)) {
      if (e.type !== 'patch') continue;
      if (e.props.hidden === true && !this.spells(st).has('revelation')) continue;
      if (this.cond(e.props.cond, st, temp)) return Number(e.props.terrain ?? 0);
    }
    return map.collision[y * map.width + x]!;
  }

  /** Something solid stands on this cell (blocks walking, shots and blinks). */
  solidAt(x: number, y: number, st: State, temp: Set<string>, forWalk: boolean): boolean {
    const sp = this.spells(st);
    for (const e of at(x, y)) {
      if (!this.present(e, st, temp)) continue;
      if (SOLID_TYPES.has(e.type)) return true;
      if (e.type === 'door' && !this.doorOpen(e, st, temp)) return true;
      if (e.type === 'obstacle' && !(forWalk && sp.has(String(e.props.weak ?? 'flame')))) return true;
      if (e.type === 'block' && (!forWalk || (e.props.heavy === true && !sp.has('telekinesis')))) return true;
      if (e.type === 'boss' && e.props.dungeon) return true;
      if (forWalk && e.type === 'mechanism' && String(e.props.kind ?? 'jet') !== 'jet' && !sp.has('frost')) return true;
    }
    return false;
  }

  walkable(x: number, y: number, st: State, temp: Set<string>): boolean {
    const k = this.terrain(x, y, st, temp);
    if (k === TERRAIN.solid || k === TERRAIN.pit || k === TERRAIN.lava) return false;
    if (k === TERRAIN.current && !this.spells(st).has('frost')) return false;
    return !this.solidAt(x, y, st, temp, true);
  }

  flood(from: number[], st: State, temp: Set<string>): Set<number> {
    const seen = new Set<number>(from);
    const queue = [...from];
    const blink = this.spells(st).has('blink');
    const push = (x: number, y: number): void => {
      const k = ck(x, y);
      if (seen.has(k)) return;
      seen.add(k);
      queue.push(k);
    };
    while (queue.length > 0) {
      const [x, y] = unck(queue.pop()!);
      for (const [dx, dy] of DIRS) {
        if (this.walkable(x + dx, y + dy, st, temp)) push(x + dx, y + dy);
        if (!blink) continue;
        for (let d = 1; d <= 3; d++) {
          const bx = x + dx * d;
          const by = y + dy * d;
          if (this.terrain(bx, by, st, temp) === TERRAIN.solid || this.solidAt(bx, by, st, temp, false)) break;
          if (this.walkable(bx, by, st, temp)) push(bx, by);
        }
      }
    }
    return seen;
  }

  /** Can a shot / burst from a reachable cell arrive at (x, y)? */
  inLine(x: number, y: number, range: number, cells: Set<number>, st: State, temp: Set<string>): boolean {
    for (const [dx, dy] of DIRS) {
      for (let d = 1; d <= range; d++) {
        const cx = x + dx * d;
        const cy = y + dy * d;
        if (this.terrain(cx, cy, st, temp) === TERRAIN.solid) break;
        if (cells.has(ck(cx, cy))) return true;
        if (this.solidAt(cx, cy, st, temp, false)) break;
      }
    }
    return false;
  }

  /** Everything reachable from `from` in this state, t. flags closed over. */
  reach(from: number[], st: State, base: Set<string> = NO_TEMP): Reach {
    const sp = this.spells(st);
    const temp = new Set<string>(base);
    const heldFlags = new Set<string>();
    let cells = new Set<number>();
    const gains = new Set<string>();
    for (let round = 0; round < 40; round++) {
      cells = this.flood(from, st, temp);
      let grew = false;
      const produce = (flag: string): void => {
        if (flag === '') return;
        if (flag.startsWith('t.')) {
          if (!temp.has(flag)) grew = true;
          temp.add(flag);
        } else if (!st.facts.has(flag)) gains.add(flag);
      };
      const roomReached = (e: MapEntity): boolean => {
        const room = roomOf(e.x, e.y);
        if (!room) return false;
        for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) if (cells.has(ck(x, y))) return true;
        return false;
      };
      for (const e of map.entities) {
        if (e.type === 'room' || !this.present(e, st, temp)) continue;
        const flag = String(e.props.flag ?? '');
        const near = DIRS.some(([dx, dy]) => cells.has(ck(e.x + dx, e.y + dy)));
        if (e.type === 'torch' && sp.has('flame') && this.inLine(e.x, e.y, 2, cells, st, temp)) produce(flag);
        if (e.type === 'conduit' && sp.has('lightning') && this.inLine(e.x, e.y, 5, cells, st, temp)) produce(flag);
        if (e.type === 'turbine' && sp.has('gale') && this.inLine(e.x, e.y, 3, cells, st, temp)) produce(flag);
        if (e.type === 'switch' && (near || this.inLine(e.x, e.y, 5, cells, st, temp))) produce(flag);
        if (e.type === 'trigger' && typeof e.props.once === 'string') {
          let on = false;
          for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) on ||= cells.has(ck(x, y));
          if (on) produce(e.props.once);
        }
        if (e.type === 'plate') {
          const stood = cells.has(ck(e.x, e.y));
          // (The echo he leaves on it holds it down, and the way he goes then stays open.)
          let held = stood && sp.has('echo') && e.props.blockOnly !== true;
          const room = roomOf(e.x, e.y);
          for (const b of map.entities) {
            if (b.type !== 'block' || !room || !covers(room, b.x, b.y)) continue;
            const heavy = b.props.heavy === true;
            if (heavy && !sp.has('telekinesis')) continue;
            const blockNear = DIRS.some(([dx, dy]) => cells.has(ck(b.x + dx, b.y + dy)));
            // Pushed along the floor (the real push is in the walkthrough test).
            if (!heavy && stood && blockNear) held = true;
          }
          if (held || (stood && e.props.latch === true)) produce(flag);
          if (held && flag.startsWith('t.')) heldFlags.add(flag);
        }
        if (e.type === 'obstacle' && sp.has(String(e.props.weak ?? 'flame')) && (near || this.inLine(e.x, e.y, 2, cells, st, temp)) && e.props.respawn !== true) gains.add(`gone:${e.id}`);
        if ((e.type === 'chest' || e.type === 'pickup') && e.props.item === 'bosskey') {
          if ((e.type === 'chest' ? near : cells.has(ck(e.x, e.y))) && !st.facts.has('bosskey')) gains.add('bosskey');
        }
        if (e.type === 'enemy' && flag !== '' && roomReached(e) && this.beatable(e, sp)) produce(flag);
        // The tablet: once the miniboss is down, whoever stands before it can take the spell.
        if (e.type === 'tablet' && st.facts.has(String(e.props.flag)) && !st.facts.has(`spell:${String(e.props.spell)}`) && tabletFoot(e).some(([x, y]) => cells.has(ck(x, y)))) gains.add(`spell:${String(e.props.spell)}`);
        if (e.type === 'boss') {
          expect(BOSS_NEEDS[String(e.props.boss)], `unknown boss ${String(e.props.boss)}`).toBeDefined();
          if (roomReached(e) && this.beatable(e, sp)) produce(flag);
        }
      }
      if (!grew) break;
    }
    const out: Reach = { cells, temp, held: heldFlags, gains, keyChests: new Set(), chests: new Set(), keyDoors: new Set(), exit: false, relic: false };
    for (const e of map.entities) {
      const near = DIRS.some(([dx, dy]) => cells.has(ck(e.x + dx, e.y + dy)));
      const on = cells.has(ck(e.x, e.y));
      if ((e.type === 'chest' || e.type === 'pickup') && this.present(e, st, temp) && (e.type === 'chest' ? near : on)) {
        out.chests.add(e.id);
        if (e.props.item === 'key') out.keyChests.add(e.id);
      }
      if (e.type === 'door' && (e.props.lock ?? 'key') === 'key' && near) out.keyDoors.add(e.id);
      if (e.type === 'transition' && on && e.props.targetMap !== FLOOR) out.exit = true;
      if (e.type === 'relic' && e.props.dungeon === DUNGEON && on && st.facts.has(`${DUNGEON}.boss`)) out.relic = true;
    }
    return out;
  }

  entrance(): number[] {
    const sp = map.entities.find((e) => e.type === 'spawn' && e.id === 'entrance')!;
    return [ck(sp.x, sp.y)];
  }
}

interface Explored {
  states: number;
  terminals: { st: State; r: Reach }[];
  maxFacts: Set<string>;
  everChests: Set<string>;
  everCells: Set<number>;
  stuck: string[];
  traps: string[];
}

const memo = new Map<string, Explored>();
/** DFS over every order of opening key doors and earning permanent facts. */
function explore(sv: Solver, checkTraps: boolean, fresh = false): Explored {
  const key = `${sv.owned.join('+')}|${String(sv.canLearn)}`;
  const hit = memo.get(`${key}|true`) ?? memo.get(`${key}|${String(checkTraps)}`);
  if (hit && !fresh) return hit;
  const res = exploreNow(sv, checkTraps);
  if (!fresh) memo.set(`${key}|${String(checkTraps)}`, res);
  return res;
}
function exploreNow(sv: Solver, checkTraps: boolean): Explored {
  const out: Explored = { states: 0, terminals: [], maxFacts: new Set(), everChests: new Set(), everCells: new Set(), stuck: [], traps: [] };
  const seen = new Set<string>();
  const settled = new Set<string>();
  const sig = (st: State): string => `${[...st.doors].sort().join(',')}|${[...st.facts].sort().join(',')}`;
  const start = sv.entrance();
  /** From `c`, with only the temporary flags in `keep` still standing, can the entrance be reached again? */
  const wayOut = (c: number, st: State, keep: Set<string>): boolean => {
    // Earning permanent progress on the way out is allowed (it only adds).
    let cur = st;
    for (let i = 0; i < 20; i++) {
      const back = sv.reach([c], cur, keep);
      if (back.cells.has(start[0]!)) return true;
      if (back.gains.size === 0) return false;
      cur = { doors: cur.doors, facts: new Set([...cur.facts, ...back.gains]) };
    }
    return false;
  };
  const trapCheck = (st: State, r: Reach): void => {
    // Nothing in this dungeon moves a block but the hero, so a plate with a
    // block on it keeps its flag. Every other temporary flag is taken to be
    // gone (timers run out, switches flipped back): from wherever the hero
    // stands the entrance must be reachable again.
    const done = new Set<number>();
    for (const c of r.cells) {
      if (done.has(c)) continue;
      // A doorway or plank that exists only while a t. flag holds is not a
      // place to be left standing: start from cells that stay solid ground.
      if (!sv.walkable(...unck(c), st, r.held)) continue;
      const local = sv.flood([c], st, r.held);
      for (const x of local) done.add(x);
      if (local.has(start[0]!)) continue;
      if (!wayOut(c, st, r.held)) out.traps.push(`${unck(c).join(',')} in state ${sig(st)}`);
    }
    // ... and the hero may shove a block off its plate again: standing next
    // to that plate with its flag gone must not be a trap either.
    for (const f of r.held) {
      const keep = new Set([...r.held].filter((x) => x !== f));
      for (const e of map.entities) {
        if (e.type !== 'plate' || e.props.flag !== f) continue;
        for (const [dx, dy] of DIRS) {
          const c = ck(e.x + dx, e.y + dy);
          if (!r.cells.has(c) || !sv.walkable(e.x + dx, e.y + dy, st, keep)) continue;
          if (!wayOut(c, st, keep)) out.traps.push(`${unck(c).join(',')} beside plate ${e.id} in state ${sig(st)}`);
        }
      }
    }
  };
  const visit = (st: State): void => {
    let id = sig(st);
    if (seen.has(id)) return;
    seen.add(id);
    let r = sv.reach(start, st);
    for (;;) {
      // Burnt roots change no footing in this model (with Flame in hand a
      // root cell already counts as passable): take them all at once. Beaten
      // guards one at a time, each intermediate state trap-checked.
      const burnt = [...r.gains].filter((f) => f.startsWith('gone:'));
      const small = burnt.length > 0 ? burnt : [...r.gains].filter(minor).sort().slice(0, 1);
      if (small.length === 0) break;
      if (checkTraps && burnt.length === 0) trapCheck(st, r);
      st = { doors: st.doors, facts: new Set([...st.facts, ...small]) };
      r = sv.reach(start, st);
    }
    id = sig(st);
    // Two paths may saturate into the same state.
    if (settled.has(id)) return;
    settled.add(id);
    out.states++;
    for (const f of st.facts) out.maxFacts.add(f);
    for (const c of r.chests) out.everChests.add(c);
    for (const c of r.cells) out.everCells.add(c);
    const spare = r.keyChests.size - st.doors.size;
    expect(spare, `keys in hand can never be negative (${id})`).toBeGreaterThanOrEqual(0);
    const closed = [...r.keyDoors].filter((d) => !st.doors.has(d));
    const moves: State[] = [];
    for (const g of r.gains) moves.push({ doors: st.doors, facts: new Set([...st.facts, g]) });
    if (spare > 0) for (const d of closed) moves.push({ doors: new Set([...st.doors, d]), facts: st.facts });
    if (checkTraps) trapCheck(st, r);
    if (moves.length === 0) {
      out.terminals.push({ st, r });
      if (st.doors.size < keyDoorsAll.length) out.stuck.push(`${id} (spare keys ${spare}, doors in reach ${closed.join(' ')})`);
      return;
    }
    for (const n of moves) visit(n);
  };
  visit({ doors: new Set(), facts: new Set() });
  return out;
}

const bossEnt = map.entities.find((e) => e.type === 'boss' && e.props.dungeon === DUNGEON)!;
const bossRoom = roomOf(bossEnt.x, bossEnt.y)!;
const inBossRoom = (cells: Set<number>): boolean => {
  for (let y = bossRoom.y; y < bossRoom.y + bossRoom.h; y++) for (let x = bossRoom.x; x < bossRoom.x + bossRoom.w; x++) if (cells.has(ck(x, y))) return true;
  return false;
};

describe('d01 static solver', () => {
  it('sanity: the model sees the dungeon the brief describes', () => {
    expect(keyDoorsAll.length).toBe(3);
    expect(keyChestsAll.length).toBe(3);
    expect(map.entities.filter((e) => e.type === 'door' && e.props.lock === 'boss').length).toBe(1);
    for (const e of map.entities) if (e.type === 'enemy') expect(Object.keys(ENEMY), `enemy kind ${String(e.props.kind)}`).toContain(String(e.props.kind));
    for (const e of map.entities) if (e.type === 'boss') expect(Object.keys(BOSS_NEEDS)).toContain(String(e.props.boss));
    // The Warden hands out nothing; its fall wakes the tablet, which stands in the same room.
    const warden = map.entities.find((e) => e.type === 'boss' && e.props.boss === 'd01_warden')!;
    expect(warden.props.flag).toBe(SPELL_FLAG);
    expect(warden.props.drop).toBeUndefined();
    const tablet = map.entities.filter((e) => e.type === 'tablet');
    expect(tablet.map((e) => [e.props.spell, e.props.flag, e.props.boss])).toEqual([[SPELL, SPELL_FLAG, warden.id]]);
    expect(roomOf(tablet[0]!.x, tablet[0]!.y)).toBe(roomOf(warden.x, warden.y));
    expect(warden.props.dungeon).toBeUndefined();
    // The relic lies inside the boss room, a dead end behind the boss door.
    const relic = map.entities.find((e) => e.type === 'relic')!;
    expect(covers(bossRoom, relic.x, relic.y)).toBe(true);
    // Never able to learn Flame: the sanctuary cannot be finished (the solver is not vacuous).
    const none = explore(new Solver([], false), false);
    expect(none.maxFacts.has('d01.boss')).toBe(false);
  });

  it('(a) the Warden can be beaten, and the tablet of Flame touched, with no spell at all', () => {
    const ex = explore(new Solver([], false), false);
    expect(ex.maxFacts.has(SPELL_FLAG), 'miniboss can be fought and beaten').toBe(true);
    expect(ex.maxFacts.has(`spell:${SPELL}`), 'the tablet can be touched').toBe(true);
    // All three keys and doors work without the spell too.
    expect(ex.stuck).toEqual([]);
    for (const t of ex.terminals) expect(t.st.doors.size).toBe(keyDoorsAll.length);
    // ... and without Flame the boss key wing, the boss and the relic stay shut.
    expect(ex.maxFacts.has('bosskey')).toBe(false);
    expect(ex.maxFacts.has('d01.braziers')).toBe(false);
    expect(ex.maxFacts.has('d01.kindle')).toBe(false);
    expect(ex.maxFacts.has('d01.boss')).toBe(false);
    expect(inBossRoom(ex.everCells), 'boss room without the boss key').toBe(false);
    for (const t of ex.terminals) expect(t.r.relic).toBe(false);
    // Later spells and the sibling do not stand in for Flame either.
    const cheat = explore(new Solver([SIBLING, ...LATER.filter((s) => s !== 'blink')], false), false);
    expect(cheat.maxFacts.has('d01.boss')).toBe(false);
  });

  it('(b)(c) every order of doors and progress ends at the relic; keys never run out', () => {
    for (const owned of [[], [SIBLING], [SIBLING, ...LATER]]) {
      const ex = explore(new Solver(owned, true), !owned.includes('blink'));
      expect(ex.stuck, `stuck states with ${owned.join('+') || 'nothing'}`).toEqual([]);
      expect(ex.terminals.length).toBeGreaterThan(0);
      for (const t of ex.terminals) {
        expect(t.st.doors.size, 'all key doors opened').toBe(keyDoorsAll.length);
        expect(t.st.facts.has('d01.boss')).toBe(true);
        expect(t.st.facts.has('bosskey')).toBe(true);
        expect(inBossRoom(t.r.cells)).toBe(true);
        expect(t.r.relic, 'relic reachable').toBe(true);
        expect(t.r.exit, 'way out reachable').toBe(true);
      }
      expect(ex.states).toBeGreaterThan(20);
    }
  });

  it('(b) the sibling spell changes nothing: same cells, same chests with and without Frost', () => {
    const a = explore(new Solver([], true), false);
    const b = explore(new Solver([SIBLING], true), false);
    expect([...a.everChests].sort()).toEqual([...b.everChests].sort());
    expect(a.terminals[0]!.r.cells.size).toBe(b.terminals[0]!.r.cells.size);
    expect([...a.maxFacts].sort()).toEqual([...b.maxFacts].sort());
  });

  it('(d) every chest is reachable (Flame alone, and with all eight spells)', () => {
    for (const owned of [[], [SIBLING, ...LATER]]) {
      const ex = explore(new Solver(owned, true), false);
      for (const t of ex.terminals) expect([...t.r.chests].sort(), owned.join('+')).toEqual([...chestsAll].sort());
    }
    expect(chestsAll.length).toBe(9);
  });

  it('(e) no one-way traps: from every reachable cell in every state the entrance can be reached again', () => {
    for (const owned of [[], [SIBLING], [SIBLING, 'echo']]) {
      const ex = explore(new Solver(owned, true), true);
      expect(ex.traps.slice(0, 10), owned.join('+')).toEqual([]);
    }
  });

  it('every walkable cell of every room is reached by the end (no sealed pockets)', () => {
    const ex = explore(new Solver([], true), false);
    const end = ex.terminals[0]!;
    const sv = new Solver([], true);
    const sealed: string[] = [];
    for (const room of rooms) {
      for (let y = room.y; y < room.y + room.h; y++) {
        for (let x = room.x; x < room.x + room.w; x++) {
          if (sv.walkable(x, y, end.st, end.r.temp) && !end.r.cells.has(ck(x, y))) sealed.push(`${x},${y} (${String(room.props.name)})`);
        }
      }
    }
    expect(sealed).toEqual([]);
  });

  it('the solver is not blind: sabotaged maps are caught', () => {
    const ent = (id: string): MapEntity => map.entities.find((e) => e.id === id)!;
    // 1. If the Spore Garden key needed Flame, a player who spent the Great
    //    Hall key on the west door and the Gallery key on the Root Maze
    //    could never reach the Warden: a key softlock.
    const keyC = ent('chest_key_c');
    keyC.props.cond = 'spell:flame';
    const a = explore(new Solver([], true), false, true);
    delete keyC.props.cond;
    expect(a.stuck.length, 'key softlock detected').toBeGreaterThan(0);
    // 2. If the Ember Walk lamps only raised their bridge while they burn
    //    (a t. flag on a 4 s timer), the hero would be stranded by the ring
    //    chest: the lamps are on the near bank.
    const lamps = map.entities.filter((e) => e.type === 'torch' && e.props.flag === 'd01.ember');
    expect(lamps.length).toBe(2);
    const span = ent('ember_bridge');
    for (const l of lamps) l.props.flag = 't.ember';
    span.props.cond = 't.ember';
    const b = explore(new Solver([], true), true, true);
    for (const l of lamps) l.props.flag = 'd01.ember';
    span.props.cond = 'd01.ember';
    expect(b.traps.length, 'one-way trap detected').toBeGreaterThan(0);
    expect(b.traps[0]).toMatch(/^4\d,1[01] /);
    // 3. A lamp door that also asked for Frost would need the sibling spell.
    const door = ent('r0_2_door_n');
    const cond = door.props.cond;
    door.props.cond = `${String(cond)},spell:frost`;
    const c = explore(new Solver([], true), false, true);
    door.props.cond = cond;
    expect(c.maxFacts.has('d01.boss'), 'sibling requirement detected').toBe(false);
    // 4. A boss key chest only Revelation shows would need a later spell.
    const chest = ent('chest_bosskey');
    chest.props.hidden = true;
    const d = explore(new Solver([SIBLING], true), false, true);
    delete chest.props.hidden;
    expect(d.maxFacts.has('d01.boss'), 'later-spell requirement detected').toBe(false);
    // And the untouched map is still fine.
    expect(explore(new Solver([], true), false, true).stuck).toEqual([]);
  });
});

describe('d01 rooms, read one by one', () => {
  const inside = (room: MapEntity): MapEntity[] => map.entities.filter((e) => e.type !== 'room' && e.type !== 'door' && e.type !== 'spawn' && e.type !== 'transition' && covers(room, e.x, e.y));

  it('no room is an empty box, and the first rooms are gentle', () => {
    for (const room of rooms) expect(inside(room).length, String(room.props.name)).toBeGreaterThan(0);
    const named = (n: string): MapEntity => rooms.find((r) => r.props.name === n)!;
    const foes = (n: string): string[] => inside(named(n)).filter((e) => e.type === 'enemy').map((e) => String(e.props.kind));
    // Root Gate: two slow 2-HP mosslings and the how-to-fight carving.
    expect(foes('Root Gate')).toEqual(['d01_mossling', 'd01_mossling']);
    expect(foes('Mossy Vestibule')).toEqual([]);
    expect(foes('Great Hall')).toEqual([]);
    expect(foes('Stone Cellar')).toEqual([]);
    // The rooms that teach (rest, lesson) hold nothing hostile.
    expect(foes('Lantern Walk')).toEqual([]);
    expect(foes('Kindling Cell')).toEqual([]);
    // Tier 1 numbers: 2-5 HP, 1 damage.
    for (const def of Object.values(enemies as unknown as Record<string, { hp?: number; dmg?: number }>)) {
      if (typeof def !== 'object' || def.hp === undefined) continue;
      expect(def.hp).toBeGreaterThanOrEqual(2);
      expect(def.hp).toBeLessThanOrEqual(5);
      expect(def.dmg).toBe(1);
    }
  });

  it('things can be seen and read: a picture of its own under each, 36-column lines, only letters the font has', () => {
    const signs = map.entities.filter((e) => e.type === 'sign');
    expect(signs.length).toBe(2);
    for (const s of signs) {
      // A sign entity draws nothing by itself.
      const own = getTileId(map, 'objects', s.x, s.y);
      expect(own !== null && own !== 'sign_post', `${s.id} has its picture`).toBe(true);
      expect(own, s.id).toMatch(/_\d\d$/);
      const text = String(s.props.text);
      expect(text).toMatch(/^[A-Za-z0-9 .,!?'\-:()/+]+$/);
      const lines = wrapText(text, 36);
      for (const l of lines) expect(l.length, `"${l}"`).toBeLessThanOrEqual(36);
      // Two pages at most: an inscription, not a lecture.
      expect(lines.length, text).toBeLessThanOrEqual(6);
      // Readable: some open floor next to it.
      const cells = Array.from({ length: s.w * s.h }, (_, i) => [s.x + (i % s.w), s.y + Math.floor(i / s.w)] as const);
      expect(cells.some(([x, y]) => DIRS.some(([dx, dy]) => map.collision[(y + dy) * map.width + x + dx] === TERRAIN.floor)), `${s.id} can be faced`).toBe(true);
    }
  });

  it('nothing solid stands in a doorway or right inside one', () => {
    const body = new Set(['chest', 'sign', 'torch', 'switch', 'rest', 'block', 'obstacle', 'boss', 'relic', 'enemy', 'plate', 'tablet']);
    for (const d of map.entities.filter((e) => e.type === 'door')) {
      for (const [dx, dy] of [[0, 0], ...DIRS]) {
        const x = d.x + dx;
        const y = d.y + dy;
        // (Beside the door, in the wall itself, hangs a picture.)
        const wall = map.collision[(y - 1) * map.width + x] !== TERRAIN.floor && map.collision[(y + 1) * map.width + x] === TERRAIN.floor && dx !== 0 && map.collision[(d.y + 1) * map.width + d.x] === TERRAIN.floor && map.collision[(d.y - 1) * map.width + d.x] === TERRAIN.floor;
        for (const e of at(x, y)) if (e !== d && !(wall && e.type === 'sign')) expect(body.has(e.type), `${e.id} at ${x},${y} by ${d.id}`).toBe(false);
      }
    }
    // The shortcut roots are the one plug that sits in a doorway on purpose.
    const plug = map.entities.find((e) => e.id === 'shortcut_roots')!;
    expect(map.entities.some((e) => e.type === 'door' && Math.abs(e.x - plug.x) + Math.abs(e.y - plug.y) <= 1)).toBe(false);
    // Chests, signs and lamps never sit on wall or pit cells.
    for (const e of map.entities) {
      if (!['chest', 'torch', 'switch', 'rest', 'relic'].includes(e.type)) continue;
      // The gateway-key chest appears mid-fight, so it stands on a plinth: a
      // solid cell with open floor on all four sides (never a wall or a pit).
      if (e.id === 'chest_bosskey') {
        const ref = map.layers.objects[e.y * map.width + e.x]!;
        expect(map.palette[ref - 1], `${e.id} stands on a plinth`).toBe('pillar_base');
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) expect(map.collision[(e.y + dy) * map.width + e.x + dx], `${e.id} open at ${dx},${dy}`).toBe(TERRAIN.floor);
        continue;
      }
      expect(map.collision[e.y * map.width + e.x], `${e.id} stands on floor`).toBe(TERRAIN.floor);
    }
  });

  it('both bosses start where the hero can see them from the door', () => {
    const VIEW_W = 10;
    const VIEW_H = 9;
    for (const [bossId, doorId, step] of [['warden', 'r3_1_door_w1', [1, 0]], ['hollow_bloom', 'r1_0_door_s1', [0, -1]]] as const) {
      const boss = map.entities.find((e) => e.id === bossId)!;
      const door = map.entities.find((e) => e.id === doorId)!;
      const room = roomOf(boss.x, boss.y)!;
      // The camera centres on the hero and stops at the room's edges.
      const px = door.x + step[0];
      const py = door.y + step[1];
      const cx = Math.max(room.x, Math.min(room.x + room.w - VIEW_W, px + 0.5 - VIEW_W / 2));
      const cy = Math.max(room.y, Math.min(room.y + room.h - VIEW_H, py + 0.5 - VIEW_H / 2));
      expect(boss.x >= cx + 1 && boss.x + 1 <= cx + VIEW_W - 1, `${bossId} in view (x)`).toBe(true);
      expect(boss.y >= cy + 1 && boss.y + 1 <= cy + VIEW_H - 1, `${bossId} in view (y)`).toBe(true);
      // ... and not on top of the hero.
      expect(Math.hypot(boss.x - px, boss.y - py)).toBeGreaterThanOrEqual(4);
    }
  });
});
