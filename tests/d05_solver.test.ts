// D05 Buried Citadel: an independent STATIC solver over the built map JSON.
// It knows nothing about the walkthrough: it floods both floors cell by cell
// and explores every order in which the player could open key doors and earn
// permanent progress, proving the dungeon cannot softlock.
//
// Model (deliberately conservative):
//  - A state is { opened key doors, permanent facts }. Facts are permanent
//    flags (d05.lift ...), items that gate things (spell:lightning, bosskey),
//    removed obstacles and beaten bosses. Small keys are collected as soon as
//    their chest can be reached (that never hurts).
//  - Inside a state, temporary `t.` flags are closed over: a flag counts when
//    a device that sets it can be operated from a reachable cell with a spell
//    the player owns (timing itself is covered by the real walkthrough test).
//  - Pits and lava block (Blink: gaps of up to 3 tiles), `current` needs
//    Frost, heavy blocks need Telekinesis, hidden things need Revelation,
//    obstacles need their weak spell, crushers and
//    blades need Frost, key doors need to be opened, the boss door needs the
//    boss key, cond doors and patches need their condition, shutters need
//    the room's guardian beaten.

import { describe, expect, it } from 'vitest';
import type { GameMap, MapEntity } from '../src/core/mapFormat';
import { TERRAIN } from '../src/core/mapFormat';
import { evalCond } from '../src/game/cond';
import enemies from '../src/content/enemies/d05.json';
import { shippedMaps, tabletFoot } from './helpers';

const maps = shippedMaps();
const FLOORS = ['d05_f1', 'd05_f2'] as const;
const DUNGEON = 'd05';
const SPELL = 'lightning';
const SIBLING = 'revelation';
const EARLIER = ['flame', 'frost', 'telekinesis', 'gale'];
const LATER = ['blink', 'echo'];
/** What it takes to beat each boss, beyond standing in its room. */
const BOSS_NEEDS: Record<string, { spell?: string; flags?: string[] }> = {
  d05_arc_sentinel: {},
  d05_living_engine: { spell: SPELL, flags: ['t.d05_core1', 't.d05_core2', 't.d05_core3', 't.d05_core4'] },
};
const SOLID_TYPES = new Set(['tablet', 'chest', 'sign', 'conduit', 'turbine', 'rest', 'torch', 'switch', 'npc', 'waystone']);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

interface State {
  doors: Set<string>;
  facts: Set<string>;
}
interface Reach {
  cells: Set<number>;
  temp: Set<string>;
  /** Facts that could be earned from here (not yet in the state). */
  gains: Set<string>;
  keyChests: Set<string>;
  chests: Set<string>;
  keyDoors: Set<string>;
  exit: boolean;
  relic: boolean;
}
/** Numeric cell id: floor index, y, x. */
const ck = (m: string, x: number, y: number): number => (m === 'd05_f1' ? 0 : 1000000) + (y + 1) * 1000 + (x + 1);
const unck = (c: number): [string, number, number] => [c >= 1000000 ? 'd05_f2' : 'd05_f1', (c % 1000) - 1, Math.floor((c % 1000000) / 1000) - 1];
const ek = (m: string, e: MapEntity): string => `${m}/${e.id}`;
const covers = (e: MapEntity, x: number, y: number): boolean => x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h;
const floorMap = (id: string): GameMap => maps.get(id) as GameMap;
const keyDoorsAll = FLOORS.flatMap((id) => floorMap(id).entities.filter((e) => e.type === 'door' && (e.props.lock ?? 'key') === 'key').map((e) => ek(id, e)));
const keyChestsAll = FLOORS.flatMap((id) => floorMap(id).entities.filter((e) => (e.type === 'chest' || e.type === 'pickup') && e.props.item === 'key').map((e) => ek(id, e)));
/** Entities by cell (rooms excluded), so cell queries do not scan the map. */
const INDEX = new Map<number, MapEntity[]>();
for (const id of FLOORS) {
  for (const e of floorMap(id).entities) {
    if (e.type === 'room') continue;
    for (let y = e.y; y < e.y + Math.max(1, e.h); y++) {
      for (let x = e.x; x < e.x + Math.max(1, e.w); x++) {
        const k = ck(id, x, y);
        const list = INDEX.get(k);
        if (list) list.push(e);
        else INDEX.set(k, [e]);
      }
    }
  }
}
const NONE: MapEntity[] = [];
const at = (m: string, x: number, y: number): MapEntity[] => INDEX.get(ck(m, x, y)) ?? NONE;
/** (The tablet counts as one of them.) */
const chestsAll = FLOORS.flatMap((id) => floorMap(id).entities.filter((e) => e.type === 'chest' || e.type === 'pickup' || e.type === 'tablet').map((e) => ek(id, e)));

class Solver {
  constructor(readonly owned: readonly string[], readonly canLearn: boolean) {}

  private spellMemo = new WeakMap<State, Set<string>>();
  spells(st: State): Set<string> {
    const hit = this.spellMemo.get(st);
    if (hit) return hit;
    const s = new Set(this.owned);
    this.spellMemo.set(st, s);
    if (st.facts.has(`spell:${SPELL}`)) s.add(SPELL);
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
  present(m: string, e: MapEntity, st: State, temp: Set<string>): boolean {
    const sp = this.spells(st);
    if (e.props.hidden === true && !sp.has('revelation')) return false;
    if (e.type !== 'door' && e.type !== 'patch' && e.type !== 'transition' && !this.cond(e.props.cond, st, temp)) return false;
    if (e.type === 'obstacle' && st.facts.has(`gone:${ek(m, e)}`)) return false;
    if (e.type === 'boss' && st.facts.has(String(e.props.flag))) return false;
    return true;
  }

  roomOf(m: string, x: number, y: number): MapEntity | undefined {
    return floorMap(m).entities.find((e) => e.type === 'room' && covers(e, x, y));
  }

  doorOpen(m: string, e: MapEntity, st: State, temp: Set<string>): boolean {
    const lock = String(e.props.lock ?? 'key');
    if (lock === 'key') return st.doors.has(ek(m, e));
    if (lock === 'boss') return st.facts.has('bosskey');
    if (lock === 'cond') return this.cond(e.props.cond, st, temp);
    // Shutter: everything hostile in its room must be beatable / beaten.
    const room = this.roomOf(m, e.x, e.y);
    const sp = this.spells(st);
    for (const o of floorMap(m).entities) {
      if (!room || !covers(room, o.x, o.y)) continue;
      if (o.type === 'boss' && !st.facts.has(String(o.props.flag))) return false;
      if (o.type === 'enemy') {
        const def = (enemies as unknown as Record<string, { armor?: string; ghost?: boolean }>)[String(o.props.kind)];
        if (!def) return false;
        if (def.armor && !sp.has(def.armor)) return false;
        if (def.ghost && !sp.has('revelation')) return false;
      }
    }
    return true;
  }

  /** Terrain kind of a cell with patches applied. */
  terrain(m: string, x: number, y: number, st: State, temp: Set<string>): number {
    const map = floorMap(m);
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) return TERRAIN.solid;
    for (const e of at(m, x, y)) {
      if (e.type !== 'patch') continue;
      if (e.props.hidden === true && !this.spells(st).has('revelation')) continue;
      if (this.cond(e.props.cond, st, temp)) return Number(e.props.terrain ?? 0);
    }
    return map.collision[y * map.width + x]!;
  }

  /** Something solid stands on this cell (blocks walking, bolts and blinks). */
  solidAt(m: string, x: number, y: number, st: State, temp: Set<string>, forWalk: boolean): boolean {
    const sp = this.spells(st);
    for (const e of at(m, x, y)) {
      if (!this.present(m, e, st, temp)) continue;
      if (SOLID_TYPES.has(e.type)) return true;
      if (e.type === 'door' && !this.doorOpen(m, e, st, temp)) return true;
      if (e.type === 'obstacle' && !(forWalk && sp.has(String(e.props.weak ?? 'flame')))) return true;
      if (e.type === 'block' && (!forWalk || (e.props.heavy === true && !sp.has('telekinesis')))) return true;
      if (e.type === 'boss' && e.props.dungeon) return true;
      if (forWalk && e.type === 'mechanism' && String(e.props.kind ?? 'jet') !== 'jet' && !sp.has('frost')) return true;
    }
    return false;
  }

  walkable(m: string, x: number, y: number, st: State, temp: Set<string>): boolean {
    const k = this.terrain(m, x, y, st, temp);
    if (k === TERRAIN.solid || k === TERRAIN.pit || k === TERRAIN.lava) return false;
    if (k === TERRAIN.current && !this.spells(st).has('frost')) return false;
    return !this.solidAt(m, x, y, st, temp, true);
  }

  flood(from: number[], st: State, temp: Set<string>): Set<number> {
    const seen = new Set<number>(from);
    const queue = [...from];
    const blink = this.spells(st).has('blink');
    const push = (m: string, x: number, y: number): void => {
      const k = ck(m, x, y);
      if (seen.has(k)) return;
      seen.add(k);
      queue.push(k);
    };
    while (queue.length > 0) {
      const cur = queue.pop()!;
      const [m, x, y] = unck(cur);
      for (const [dx, dy] of DIRS) {
        if (this.walkable(m, x + dx, y + dy, st, temp)) push(m, x + dx, y + dy);
        if (!blink) continue;
        for (let d = 1; d <= 3; d++) {
          const bx = x + dx * d;
          const by = y + dy * d;
          if (this.terrain(m, bx, by, st, temp) === TERRAIN.solid || this.solidAt(m, bx, by, st, temp, false)) break;
          if (this.walkable(m, bx, by, st, temp)) push(m, bx, by);
        }
      }
      for (const e of at(m, x, y)) {
        if (e.type !== 'transition' || !this.cond(e.props.cond, st, temp)) continue;
        const target = String(e.props.targetMap);
        if (!(FLOORS as readonly string[]).includes(target)) continue;
        const sp = floorMap(target).entities.find((o) => o.type === 'spawn' && o.id === e.props.targetSpawn);
        expect(sp, `${m} ${e.id} -> ${target}/${String(e.props.targetSpawn)}`).toBeDefined();
        push(target, sp!.x, sp!.y);
      }
    }
    return seen;
  }

  /** Can a bolt / gust / frost shot from a reachable cell arrive at (x, y)? */
  inLine(m: string, x: number, y: number, range: number, cells: Set<number>, st: State, temp: Set<string>): boolean {
    for (const [dx, dy] of DIRS) {
      for (let d = 1; d <= range; d++) {
        const cx = x + dx * d;
        const cy = y + dy * d;
        if (this.terrain(m, cx, cy, st, temp) === TERRAIN.solid) break;
        if (cells.has(ck(m, cx, cy))) return true;
        if (this.solidAt(m, cx, cy, st, temp, false)) break;
      }
    }
    return false;
  }

  /** Everything reachable from `from` in this state, t. flags closed over. */
  reach(from: number[], st: State): Reach {
    const sp = this.spells(st);
    const temp = new Set<string>();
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
      for (const m of FLOORS) {
        for (const e of floorMap(m).entities) {
          if (!this.present(m, e, st, temp)) continue;
          const flag = String(e.props.flag ?? '');
          const near = DIRS.some(([dx, dy]) => cells.has(ck(m, e.x + dx, e.y + dy)));
          if (e.type === 'conduit' && sp.has('lightning') && this.inLine(m, e.x, e.y, 5, cells, st, temp)) produce(flag);
          if (e.type === 'turbine' && sp.has('gale') && this.inLine(m, e.x, e.y, 3, cells, st, temp)) produce(flag);
          if (e.type === 'torch' && sp.has('flame') && this.inLine(m, e.x, e.y, 2, cells, st, temp)) produce(flag);
          if (e.type === 'switch' && near) produce(flag);
          if (e.type === 'mechanism' && sp.has('frost')) {
            let hit = false;
            for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) hit ||= cells.has(ck(m, x, y)) || this.inLine(m, x, y, 4, cells, st, temp);
            if (hit) produce(flag);
          }
          if (e.type === 'plate') {
            const stood = cells.has(ck(m, e.x, e.y));
            // (The echo he leaves on it holds it down, and the way he goes then stays open.)
            let held = stood && sp.has('echo') && e.props.blockOnly !== true;
            const room = this.roomOf(m, e.x, e.y);
            for (const b of floorMap(m).entities) {
              if (b.type !== 'block' || !room || !covers(room, b.x, b.y)) continue;
              const heavy = b.props.heavy === true;
              if (heavy && !sp.has('telekinesis')) continue;
              const blockNear = DIRS.some(([dx, dy]) => cells.has(ck(m, b.x + dx, b.y + dy)));
              // Pushed along the floor, or flung in a straight line over gaps.
              if (!heavy && stood && blockNear) held = true;
              if (sp.has('telekinesis') && blockNear && (b.x === e.x || b.y === e.y)) {
                let clear = true;
                const n = Math.max(Math.abs(b.x - e.x), Math.abs(b.y - e.y));
                for (let d = 1; d <= n; d++) {
                  const x = b.x + Math.sign(e.x - b.x) * d;
                  const y = b.y + Math.sign(e.y - b.y) * d;
                  if (this.terrain(m, x, y, st, temp) === TERRAIN.solid || this.solidAt(m, x, y, st, temp, false)) clear = false;
                }
                if (clear && n <= 6) held = true;
              }
            }
            if (held || (stood && e.props.latch === true)) produce(flag);
          }
          if (e.type === 'obstacle' && sp.has(String(e.props.weak ?? 'flame')) && (near || this.inLine(m, e.x, e.y, 2, cells, st, temp)) && e.props.respawn !== true) gains.add(`gone:${ek(m, e)}`);
          if (e.type === 'chest' || e.type === 'pickup') {
            const got = e.type === 'chest' ? near : cells.has(ck(m, e.x, e.y));
            const item = String(e.props.item);
            if (got && item === `spell:${SPELL}` && this.canLearn && !st.facts.has(item)) gains.add(item);
            if (got && item === 'bosskey' && !st.facts.has('bosskey')) gains.add('bosskey');
          }
          if (e.type === 'tablet' && this.canLearn && st.facts.has(String(e.props.flag)) && !st.facts.has(`spell:${String(e.props.spell)}`) && tabletFoot(e).some(([x, y]) => cells.has(ck(m, x, y)))) gains.add(`spell:${String(e.props.spell)}`);
          if (e.type === 'boss') {
            const need = BOSS_NEEDS[String(e.props.boss)];
            expect(need, `unknown boss ${String(e.props.boss)}`).toBeDefined();
            const room = this.roomOf(m, e.x, e.y);
            let inRoom = false;
            if (room) for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) inRoom ||= cells.has(ck(m, x, y));
            if (inRoom && (!need!.spell || sp.has(need!.spell)) && (need!.flags ?? []).every((f) => temp.has(f))) gains.add(String(e.props.flag));
          }
        }
      }
      if (!grew) break;
    }
    const out: Reach = { cells, temp, gains, keyChests: new Set(), chests: new Set(), keyDoors: new Set(), exit: false, relic: false };
    for (const m of FLOORS) {
      for (const e of floorMap(m).entities) {
        const near = DIRS.some(([dx, dy]) => cells.has(ck(m, e.x + dx, e.y + dy)));
        const on = cells.has(ck(m, e.x, e.y));
        if ((e.type === 'chest' || e.type === 'pickup') && this.present(m, e, st, temp) && (e.type === 'chest' ? near : on)) {
          out.chests.add(ek(m, e));
          if (e.props.item === 'key') out.keyChests.add(ek(m, e));
        }
        if (e.type === 'tablet' && this.present(m, e, st, temp) && st.facts.has(String(e.props.flag)) && tabletFoot(e).some(([x, y]) => cells.has(ck(m, x, y)))) out.chests.add(ek(m, e));
        if (e.type === 'door' && (e.props.lock ?? 'key') === 'key' && near) out.keyDoors.add(ek(m, e));
        if (e.type === 'transition' && on && !(FLOORS as readonly string[]).includes(String(e.props.targetMap))) out.exit = true;
        if (e.type === 'relic' && e.props.dungeon === DUNGEON && on && st.facts.has(`${DUNGEON}.boss`)) out.relic = true;
      }
    }
    return out;
  }

  entrance(): number[] {
    const sp = floorMap('d05_f1').entities.find((e) => e.type === 'spawn' && e.id === 'entrance')!;
    return [ck('d05_f1', sp.x, sp.y)];
  }
}

interface Explored {
  states: number;
  terminals: { st: State; r: Reach }[];
  maxFacts: Set<string>;
  everChests: Set<string>;
  /** Fewest keys ever in hand in a state that still had a closed key door. */
  minSpare: number;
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
  const out: Explored = { states: 0, terminals: [], maxFacts: new Set(), everChests: new Set(), minSpare: 99, stuck: [], traps: [] };
  const seen = new Set<string>();
  const sig = (st: State): string => `${[...st.doors].sort().join(',')}|${[...st.facts].sort().join(',')}`;
  const start = sv.entrance();
  const visit = (st: State): void => {
    const id = sig(st);
    if (seen.has(id)) return;
    seen.add(id);
    out.states++;
    const r = sv.reach(start, st);
    for (const f of st.facts) out.maxFacts.add(f);
    for (const c of r.chests) out.everChests.add(c);
    const spare = r.keyChests.size - st.doors.size;
    expect(spare, `keys in hand can never be negative (${id})`).toBeGreaterThanOrEqual(0);
    const closed = [...r.keyDoors].filter((d) => !st.doors.has(d));
    if (st.doors.size < keyDoorsAll.length) out.minSpare = Math.min(out.minSpare, spare);
    const moves: State[] = [];
    for (const g of r.gains) moves.push({ doors: st.doors, facts: new Set([...st.facts, g]) });
    if (spare > 0) for (const d of closed) moves.push({ doors: new Set([...st.doors, d]), facts: st.facts });
    if (checkTraps) {
      // From wherever the player stands, with every temporary flag cleared
      // (as after the timers ran out), the entrance must be reachable again.
      const done = new Set<number>();
      for (const c of r.cells) {
        if (done.has(c)) continue;
        const local = sv.flood([c], st, new Set());
        for (const x of local) done.add(x);
        if (local.has(start[0]!)) continue;
        // Earning permanent progress on the way out is allowed (it only adds).
        let cur = st;
        let free = false;
        for (let i = 0; i < 20 && !free; i++) {
          const back = sv.reach([c], cur);
          free = back.cells.has(start[0]!);
          if (back.gains.size === 0) break;
          cur = { doors: cur.doors, facts: new Set([...cur.facts, ...back.gains]) };
        }
        if (!free) out.traps.push(`${unck(c).join(',')} in state ${id}`);
      }
    }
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

const bossRoomReached = (r: Reach): boolean => {
  const boss = floorMap('d05_f2').entities.find((e) => e.type === 'boss' && e.props.dungeon === DUNGEON)!;
  const room = floorMap('d05_f2').entities.find((e) => e.type === 'room' && covers(e, boss.x, boss.y))!;
  for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) if (r.cells.has(ck('d05_f2', x, y))) return true;
  return false;
};

describe('d05 static solver', () => {
  it('sanity: the model sees the dungeon the brief describes', () => {
    expect(keyDoorsAll.length).toBe(5);
    expect(keyChestsAll.length).toBe(5);
    const all = FLOORS.flatMap((id) => floorMap(id).entities);
    for (const e of all) if (e.type === 'enemy') expect(Object.keys(enemies), `enemy kind ${String(e.props.kind)}`).toContain(String(e.props.kind));
    for (const e of all) if (e.type === 'boss') expect(Object.keys(BOSS_NEEDS)).toContain(String(e.props.boss));
    // With no spells at all the citadel cannot be finished (the solver is not vacuous).
    const none = explore(new Solver([], false), false);
    expect(none.maxFacts.has('d05.boss')).toBe(false);
  });

  it('(a) the miniboss and the tablet are reachable without Lightning, Revelation or later spells', () => {
    const sv = new Solver(EARLIER, false);
    const ex = explore(sv, false);
    expect(ex.maxFacts.has('d05.mini'), 'miniboss can be fought and beaten').toBe(true);
    expect(ex.everChests.has('d05_f1/tablet'), 'tablet').toBe(true);
    // ... and without the spell nothing past it opens: no lift, no floor 2, no boss.
    expect(ex.maxFacts.has('d05.lift')).toBe(false);
    expect(ex.maxFacts.has('d05.boss')).toBe(false);
    for (const t of ex.terminals) {
      expect([...t.r.cells].some((c) => unck(c)[0] === 'd05_f2'), 'floor 2 without the spell').toBe(false);
      expect(t.r.relic).toBe(false);
    }
  });

  it('(b)(c) every order of doors and progress ends at the relic; keys never run out', () => {
    for (const owned of [EARLIER, [...EARLIER, SIBLING], [...EARLIER, SIBLING, ...LATER]]) {
      const ex = explore(new Solver(owned, true), !owned.includes('blink'));
      expect(ex.stuck, `stuck states with ${owned.join('+')}`).toEqual([]);
      expect(ex.terminals.length).toBeGreaterThan(0);
      for (const t of ex.terminals) {
        expect(t.st.doors.size, 'all key doors opened').toBe(keyDoorsAll.length);
        expect(t.st.facts.has('d05.boss')).toBe(true);
        expect(t.st.facts.has('bosskey')).toBe(true);
        expect(bossRoomReached(t.r)).toBe(true);
        expect(t.r.relic, 'relic reachable').toBe(true);
        expect(t.r.exit, 'way out reachable').toBe(true);
      }
      expect(ex.states).toBeGreaterThan(20);
    }
  });

  it('(b) the sibling spell changes nothing: same rooms, same chests with and without Revelation', () => {
    const a = explore(new Solver(EARLIER, true), false);
    const b = explore(new Solver([...EARLIER, SIBLING], true), false);
    expect([...a.everChests].sort()).toEqual([...b.everChests].sort());
    expect(a.terminals[0]!.r.cells.size).toBe(b.terminals[0]!.r.cells.size);
  });

  it('(d) every chest is reachable (allowed spells + Lightning, and with all eight)', () => {
    for (const owned of [EARLIER, [...EARLIER, SIBLING, ...LATER]]) {
      const ex = explore(new Solver(owned, true), false);
      for (const t of ex.terminals) expect([...t.r.chests].sort(), owned.join('+')).toEqual([...chestsAll].sort());
    }
  });

  it('(e) no one-way traps: from every reachable cell in every state the entrance can be reached again', () => {
    for (const owned of [EARLIER, [...EARLIER, SIBLING], [...EARLIER, SIBLING, 'echo']]) {
      const ex = explore(new Solver(owned, true), true);
      expect(ex.traps.slice(0, 10), owned.join('+')).toEqual([]);
    }
  });

  it('the solver is not blind: sabotaged maps are caught', () => {
    const f2 = floorMap('d05_f2');
    const ent = (id: string): MapEntity => f2.entities.find((e) => e.id === id)!;
    // 1. An engine gate that is always open lets K3/K4 be spent on the Vault
    //    and one feeder door, leaving K5 behind the other: a key softlock.
    const gate = ent('r1_1_door_n');
    const cond = gate.props.cond;
    gate.props.cond = '';
    const a = explore(new Solver(EARLIER, true), false, true);
    gate.props.cond = cond;
    expect(a.stuck.length, 'key softlock detected').toBeGreaterThan(0);
    // 2. A south feeder that does not lock the span strands the player
    //    across the Storm Turbine pit (the turbine is on the far bank).
    const span = ent('bridge_storm');
    const spanCond = span.props.cond;
    span.props.cond = 't.d05_st';
    const b = explore(new Solver(EARLIER, true), true, true);
    span.props.cond = spanCond;
    expect(b.traps.length, 'one-way trap detected').toBeGreaterThan(0);
    // 3. A hidden tablet would need the sibling spell.
    const chest = floorMap('d05_f1').entities.find((e) => e.id === 'tablet')!;
    chest.props.hidden = true;
    const c = explore(new Solver(EARLIER, true), false, true);
    delete chest.props.hidden;
    expect(c.maxFacts.has('d05.boss'), 'sibling requirement detected').toBe(false);
  });

  it('each earlier spell the design claims to need is really needed, and Flame is not', () => {
    const done = (owned: string[]): boolean => explore(new Solver(owned, true), false).maxFacts.has('d05.boss');
    expect(done(['frost', 'telekinesis', 'gale']), 'without Flame').toBe(true);
    expect(done(['flame', 'telekinesis', 'gale']), 'without Frost').toBe(false);
    expect(done(['flame', 'frost', 'gale']), 'without Telekinesis').toBe(false);
    expect(done(['flame', 'frost', 'telekinesis']), 'without Gale').toBe(false);
  });
});
