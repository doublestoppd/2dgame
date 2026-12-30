// D02 Sunken Palace: an independent STATIC solver over the built map JSON.
// It knows nothing about the walkthrough test: it floods the floor cell by
// cell and explores every order in which the player could open key doors and
// earn permanent progress, proving the palace cannot softlock.
//
// Model:
//  - A STATE is { opened key doors, permanent facts }. Facts are permanent
//    flags (d02.sentinel, d02.vault_gate, d02.boss) and the gateway key.
//    Small keys are collected as soon as their chest can be touched.
//  - Inside a state the solver searches NODES (cell, temporary flags, on-ice).
//    Temporary `t.` flags are tracked exactly, because here they are not
//    monotone: the pump crystals TOGGLE one flag that dries one channel and
//    floods another, so "everything switched on" is not the best case.
//      switch     hit from a neighbouring cell or by a wand bolt in a straight
//                 line (5 cells): toggles its flag (`once`: sets it)
//      plate      latches its flag when stepped on
//      mechanism  a Frost bolt sets its flag; the flag may also expire at any
//                 moment (it is a 6 s timer)
//  - Terrain: solid, pits and lava block. Deep water is swum (no casting
//    while swimming). `current` is entered only on ice: a Frost bolt cast
//    from a cell where the hero STANDS freezes up to 5 water cells in a
//    straight line, and the hero can cast again from the ice.
//  - Blades and crushers need Frost to pass, key doors must be opened, the
//    boss door needs the gateway key, cond doors and patches follow their
//    condition, shutters need everything hostile in their room beatable.
//  - When footing vanishes (ice melts, a channel floods, a gate shuts) the
//    hero is moved the way the engine does it: back to a bank.
//  - Timing (ice lasts 8 s, the pump 6 s) is not modelled here; the real
//    walkthrough in d02.test.ts and the timed runs in d02_fight.test.ts do.

import { describe, expect, it } from 'vitest';
import type { GameMap, MapEntity } from '../src/core/mapFormat';
import { TERRAIN } from '../src/core/mapFormat';
import { evalCond } from '../src/game/cond';
import enemies from '../src/content/enemies/d02.json';
import { shippedMaps, tabletFoot } from './helpers';

const maps = shippedMaps();
const MAP = 'd02_f1';
const DUNGEON = 'd02';
const SPELL = 'frost';
const SIBLING = 'flame';
const LATER = ['telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'];
const MINI_FLAG = 'd02.sentinel';
const BOSS_FLAG = 'd02.boss';
/** What it takes to beat each boss, beyond standing in its room. */
const BOSS_NEEDS: Record<string, { spell?: string }> = {
  d02_sentinel: {},
  d02_abyssal_maw: { spell: SPELL },
};
const SOLID_TYPES = new Set(['tablet', 'chest', 'sign', 'rest', 'torch', 'switch', 'npc', 'waystone', 'block', 'obstacle', 'bell']);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const BOLT = 5;

const map = maps.get(MAP) as GameMap;
const W = map.width;
const H = map.height;
const ents = map.entities;
const ci = (x: number, y: number): number => y * W + x;
const cx = (c: number): number => c % W;
const cy = (c: number): number => Math.floor(c / W);
const inMap = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H;
const covers = (e: MapEntity, x: number, y: number): boolean => x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h;
const INDEX = new Map<number, MapEntity[]>();
for (const e of ents) {
  if (e.type === 'room') continue;
  for (let y = e.y; y < e.y + Math.max(1, e.h); y++) {
    for (let x = e.x; x < e.x + Math.max(1, e.w); x++) {
      const list = INDEX.get(ci(x, y));
      if (list) list.push(e);
      else INDEX.set(ci(x, y), [e]);
    }
  }
}
const NONE: MapEntity[] = [];
const at = (x: number, y: number): MapEntity[] => (inMap(x, y) ? INDEX.get(ci(x, y)) ?? NONE : NONE);
const rooms = ents.filter((e) => e.type === 'room');
const roomOf = (x: number, y: number): MapEntity | undefined => rooms.find((r) => covers(r, x, y));
const keyDoorsAll = ents.filter((e) => e.type === 'door' && (e.props.lock ?? 'key') === 'key').map((e) => e.id);
const keyChestsAll = ents.filter((e) => (e.type === 'chest' || e.type === 'pickup') && e.props.item === 'key').map((e) => e.id);
const chestsAll = ents.filter((e) => e.type === 'chest' || e.type === 'pickup').map((e) => e.id);
/** Every temporary flag a device can set, as a bit. */
const TFLAGS = [...new Set(ents.filter((e) => ['switch', 'plate', 'mechanism'].includes(e.type)).map((e) => String(e.props.flag ?? '')).filter((f) => f.startsWith('t.')))].sort();
const bitOf = (flag: string): number => 1 << TFLAGS.indexOf(flag);
const MASKS = 1 << TFLAGS.length;
const entrance = ents.find((e) => e.type === 'spawn' && e.id === 'entrance')!;
const START = ci(entrance.x, entrance.y);

interface State {
  doors: Set<string>;
  facts: Set<string>;
}
interface Reach {
  /** Node ids: ((cell * MASKS) + mask) * 2 + ice. */
  nodes: Set<number>;
  edges: Map<number, number[]>;
  cells: Set<number>;
  gains: Set<string>;
  keyChests: Set<string>;
  chests: Set<string>;
  keyDoors: Set<string>;
  exit: boolean;
  relic: boolean;
}
const nid = (c: number, mask: number, ice: number): number => (c * MASKS + mask) * 2 + ice;
const nCell = (n: number): number => Math.floor(n / 2 / MASKS);
const nMask = (n: number): number => Math.floor(n / 2) % MASKS;
const nIce = (n: number): number => n % 2;
const show = (n: number): string => `${cx(nCell(n))},${cy(nCell(n))}[${TFLAGS.filter((f) => nMask(n) & bitOf(f)).join('+')}]`;

class Solver {
  constructor(readonly owned: readonly string[], readonly canLearn: boolean) {}

  spells(st: State): Set<string> {
    return this.cache(st).spells;
  }

  private spellsNow(st: State): Set<string> {
    const s = new Set(this.owned);
    // (The Sentinel hands over nothing: its fall wakes the tablet, and the tablet gives Frost to whoever touches it.)
    if (this.canLearn && st.facts.has(`spell:${SPELL}`)) s.add(SPELL);
    return s;
  }

  cond(expr: unknown, st: State, mask: number): boolean {
    if (typeof expr !== 'string' || expr === '') return true;
    const sp = this.spells(st);
    if (expr.includes('!')) throw new Error(`negated condition "${expr}" is not modelled`);
    return evalCond(expr, {
      flag: (n) => st.facts.has(n) || (TFLAGS.includes(n) && (mask & bitOf(n)) !== 0),
      value: () => 0,
      has: (kind, id) => (kind === 'spell' ? sp.has(id) : kind === 'boss' || kind === 'dungeon' ? st.facts.has(BOSS_FLAG) && id === DUNGEON : false),
      quest: () => '',
    });
  }

  present(e: MapEntity, st: State, mask: number): boolean {
    const sp = this.spells(st);
    if (e.props.hidden === true && !sp.has('revelation')) return false;
    if (e.type !== 'door' && e.type !== 'patch' && e.type !== 'transition' && !this.cond(e.props.cond, st, mask)) return false;
    if (e.type === 'boss' && st.facts.has(String(e.props.flag))) return false;
    return true;
  }

  doorOpen(e: MapEntity, st: State, mask: number): boolean {
    const lock = String(e.props.lock ?? 'key');
    if (lock === 'key') return st.doors.has(e.id);
    if (lock === 'boss') return st.facts.has('bosskey');
    if (lock === 'cond') return this.cond(e.props.cond, st, mask);
    // Shutter: everything hostile in its room must be beatable / beaten.
    const room = roomOf(e.x, e.y);
    const sp = this.spells(st);
    for (const o of ents) {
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

  /** Terrain kind of a cell with patches applied (later patches win, as in the engine). */
  terrain(x: number, y: number, st: State, mask: number): number {
    if (!inMap(x, y)) return TERRAIN.solid;
    let k = map.collision[ci(x, y)]!;
    for (const e of at(x, y)) {
      if (e.type !== 'patch') continue;
      if (e.props.hidden === true && !this.spells(st).has('revelation')) continue;
      if (this.cond(e.props.cond, st, mask)) k = Number(e.props.terrain ?? 0);
    }
    return k;
  }

  /** Something solid stands on this cell (stops walking; `forWalk` false: stops bolts). */
  solidAt(x: number, y: number, st: State, mask: number, forWalk: boolean): boolean {
    const sp = this.spells(st);
    for (const e of at(x, y)) {
      if (!this.present(e, st, mask)) continue;
      if (SOLID_TYPES.has(e.type)) return true;
      if (e.type === 'door' && !this.doorOpen(e, st, mask)) return true;
      if (forWalk && e.type === 'mechanism' && String(e.props.kind ?? 'jet') !== 'jet' && !sp.has('frost')) return true;
    }
    return false;
  }

  private memo = new WeakMap<State, { foot: Map<number, 0 | 1 | 2 | 3>; bolt: Map<number, boolean>; spells: Set<string> }>();
  private cache(st: State): { foot: Map<number, 0 | 1 | 2 | 3>; bolt: Map<number, boolean>; spells: Set<string> } {
    let m = this.memo.get(st);
    if (!m) {
      m = { foot: new Map(), bolt: new Map(), spells: this.spellsNow(st) };
      this.memo.set(st, m);
    }
    return m;
  }

  /** Does a bolt stop on this cell (wall or solid thing)? */
  stops(x: number, y: number, st: State, mask: number): boolean {
    if (!inMap(x, y)) return true;
    const m = this.cache(st).bolt;
    const key = ci(x, y) * MASKS + mask;
    let v = m.get(key);
    if (v === undefined) {
      v = this.terrain(x, y, st, mask) === TERRAIN.solid || this.solidAt(x, y, st, mask, false);
      m.set(key, v);
    }
    return v;
  }

  /** 0 = cannot be there, 1 = stands, 2 = swims, 3 = only on ice (current). */
  footing(x: number, y: number, st: State, mask: number): 0 | 1 | 2 | 3 {
    if (!inMap(x, y)) return 0;
    const m = this.cache(st).foot;
    const key = ci(x, y) * MASKS + mask;
    let v = m.get(key);
    if (v === undefined) {
      v = this.footingNow(x, y, st, mask);
      m.set(key, v);
    }
    return v;
  }

  private footingNow(x: number, y: number, st: State, mask: number): 0 | 1 | 2 | 3 {
    const k = this.terrain(x, y, st, mask);
    if (k === TERRAIN.solid || k === TERRAIN.pit || k === TERRAIN.lava) return 0;
    if (this.solidAt(x, y, st, mask, true)) return 0;
    if (k === TERRAIN.deep) return 2;
    if (k === TERRAIN.current) return 3;
    return 1;
  }

  /** Flags latched by stepping on a cell. */
  stepMask(x: number, y: number, st: State, mask: number): number {
    let m = mask;
    for (const e of at(x, y)) {
      if (e.type !== 'plate' || !this.present(e, st, mask)) continue;
      if (e.props.latch !== true) throw new Error(`plate ${e.id} does not latch: not modelled`);
      const f = String(e.props.flag ?? '');
      if (TFLAGS.includes(f)) m |= bitOf(f);
    }
    return m;
  }

  /** Can a bolt from (x, y) fly straight to the target cell? Returns true when it arrives. */
  boltReaches(x: number, y: number, tx: number, ty: number, st: State, mask: number): boolean {
    if (x !== tx && y !== ty) return false;
    const n = Math.abs(tx - x) + Math.abs(ty - y);
    if (n === 0 || n > BOLT) return false;
    const dx = Math.sign(tx - x);
    const dy = Math.sign(ty - y);
    for (let d = 1; d < n; d++) {
      if (this.stops(x + dx * d, y + dy * d, st, mask)) return false;
    }
    return this.terrain(tx, ty, st, mask) !== TERRAIN.solid || at(tx, ty).some((e) => e.type === 'mechanism');
  }

  /**
   * Where the hero ends up when the cell under them stops being standable:
   * the engine puts them on the last safe ground, i.e. some plain bank joined
   * to this cell by soft footing (water, ice, patches). A shut gate pushes
   * them out to a neighbour instead.
   */
  displaced(c: number, st: State, oldMask: number, mask: number): number[] {
    const out: number[] = [];
    const k = this.terrain(cx(c), cy(c), st, mask);
    if (k !== TERRAIN.solid && this.solidAt(cx(c), cy(c), st, mask, true) && k !== TERRAIN.current) {
      for (const [dx, dy] of DIRS) if (this.footing(cx(c) + dx, cy(c) + dy, st, mask) === 1) out.push(ci(cx(c) + dx, cy(c) + dy));
      return out;
    }
    const safe = (x: number, y: number): boolean => {
      if (!inMap(x, y)) return false;
      const b = map.collision[ci(x, y)]!;
      return (b === TERRAIN.floor || b === TERRAIN.shallow) && !at(x, y).some((e) => e.type === 'patch');
    };
    const seen = new Set<number>([c]);
    const queue = [c];
    while (queue.length > 0) {
      const cur = queue.pop()!;
      for (const [dx, dy] of DIRS) {
        const x = cx(cur) + dx;
        const y = cy(cur) + dy;
        const n = ci(x, y);
        if (!inMap(x, y) || seen.has(n)) continue;
        seen.add(n);
        // Footing the hero could have used to get here, before the change.
        if (this.footing(x, y, st, oldMask) === 0) continue;
        if (safe(x, y)) {
          if (this.footing(x, y, st, mask) === 1) out.push(n);
        } else queue.push(n);
      }
    }
    return out;
  }

  /** Everything reachable from the given nodes in this state. */
  reach(from: number[], st: State): Reach {
    const sp = this.spells(st);
    const frost = sp.has('frost');
    const out: Reach = { nodes: new Set(from), edges: new Map(), cells: new Set(), gains: new Set(), keyChests: new Set(), chests: new Set(), keyDoors: new Set(), exit: false, relic: false };
    const queue = [...from];
    const devices = ents.filter((e) => e.type === 'switch' || e.type === 'mechanism');
    const timers = devices.filter((e) => e.type === 'mechanism' && TFLAGS.includes(String(e.props.flag ?? ''))).map((e) => bitOf(String(e.props.flag)));
    while (queue.length > 0) {
      const cur = queue.pop()!;
      const c = nCell(cur);
      const mask = nMask(cur);
      const x = cx(c);
      const y = cy(c);
      const foot = this.footing(x, y, st, mask);
      const stands = foot === 1 || nIce(cur) === 1;
      const next: number[] = [];
      out.edges.set(cur, next);
      const push = (n: number): void => {
        next.push(n);
        if (out.nodes.has(n)) return;
        out.nodes.add(n);
        queue.push(n);
      };
      /** Change the temporary flags while standing on cell c. */
      const retime = (m2: number): void => {
        const f2 = this.footing(x, y, st, m2);
        if (f2 === 1 || f2 === 2) push(nid(c, m2, f2 === 2 ? nIce(cur) : 0));
        else for (const b of this.displaced(c, st, mask, m2)) push(nid(b, this.stepMask(cx(b), cy(b), st, m2), 0));
      };
      // Walk / swim to a neighbour.
      for (const [dx, dy] of DIRS) {
        const f = this.footing(x + dx, y + dy, st, mask);
        if (f === 1 || f === 2) push(nid(ci(x + dx, y + dy), this.stepMask(x + dx, y + dy, st, mask), 0));
      }
      // Ice gives way: over deep water the hero swims on, over a current they are put back.
      if (nIce(cur) === 1) {
        if (foot === 2) push(nid(c, mask, 0));
        else for (const b of this.displaced(c, st, mask, mask)) push(nid(b, this.stepMask(cx(b), cy(b), st, mask), 0));
      }
      // A timed mechanism flag can run out at any moment.
      for (const bit of timers) if (mask & bit) retime(mask & ~bit);
      if (stands) {
        // Frost: a straight line of ice over water, as far as the bolt flies.
        if (frost) {
          for (const [dx, dy] of DIRS) {
            for (let d = 1; d <= BOLT; d++) {
              const qx = x + dx * d;
              const qy = y + dy * d;
              if (this.stops(qx, qy, st, mask)) break;
              const f = this.footing(qx, qy, st, mask);
              if (f === 0) break;
              if (f === 2 || f === 3) push(nid(ci(qx, qy), mask, 1));
            }
          }
        }
        // Devices: crystals by blade or bolt, mechanisms by Frost.
        for (const e of devices) {
          if (!this.present(e, st, mask)) continue;
          const flag = String(e.props.flag ?? '');
          if (flag === '') continue;
          if (e.type === 'switch') {
            const near = Math.abs(e.x - x) + Math.abs(e.y - y) === 1;
            if (!near && !this.boltReaches(x, y, e.x, e.y, st, mask)) continue;
            if (TFLAGS.includes(flag)) retime(e.props.once === true ? mask | bitOf(flag) : mask ^ bitOf(flag));
            else {
              if (e.props.once !== true) throw new Error(`switch ${e.id} toggles a permanent flag: not modelled`);
              if (!st.facts.has(flag)) out.gains.add(flag);
            }
          } else if (frost && TFLAGS.includes(flag)) {
            let hit = false;
            for (let my = e.y; my < e.y + e.h; my++) for (let mx = e.x; mx < e.x + e.w; mx++) hit ||= (mx === x && my === y) || this.boltReaches(x, y, mx, my, st, mask);
            if (hit) retime(mask | bitOf(flag));
          }
        }
      }
    }
    for (const n of out.nodes) out.cells.add(nCell(n));
    const near = (e: MapEntity): boolean => DIRS.some(([dx, dy]) => inMap(e.x + dx, e.y + dy) && out.cells.has(ci(e.x + dx, e.y + dy)));
    // What a mask-independent look at the reached cells yields.
    for (const e of ents) {
      const on = out.cells.has(ci(e.x, e.y));
      if (e.type === 'chest' || e.type === 'pickup') {
        if (e.props.hidden === true && !sp.has('revelation')) continue;
        if (typeof e.props.cond === 'string' && e.props.cond !== '') throw new Error(`conditional chest ${e.id} is not modelled`);
        if (!(e.type === 'chest' ? near(e) : on)) continue;
        out.chests.add(e.id);
        if (e.props.item === 'key') out.keyChests.add(e.id);
        if (e.props.item === 'bosskey' && !st.facts.has('bosskey')) out.gains.add('bosskey');
      }
      if (e.type === 'door' && (e.props.lock ?? 'key') === 'key' && near(e)) out.keyDoors.add(e.id);
      // One stroke, and what the bell opens stays open.
      if (e.type === 'bell' && near(e) && !st.facts.has(String(e.props.flag))) out.gains.add(String(e.props.flag));
      if (e.type === 'transition' && on && String(e.props.targetMap) !== MAP) out.exit = true;
      if (e.type === 'relic' && e.props.dungeon === DUNGEON && on && st.facts.has(BOSS_FLAG)) out.relic = true;
      if (e.type === 'tablet' && st.facts.has(String(e.props.flag)) && !st.facts.has(`spell:${String(e.props.spell)}`) && tabletFoot(e).some(([x, y]) => out.cells.has(ci(x, y)))) out.gains.add(`spell:${String(e.props.spell)}`);
      if (e.type === 'boss' && !st.facts.has(String(e.props.flag))) {
        const need = BOSS_NEEDS[String(e.props.boss)];
        expect(need, `unknown boss ${String(e.props.boss)}`).toBeDefined();
        const room = roomOf(e.x, e.y);
        let inRoom = false;
        if (room) for (let ry = room.y; ry < room.y + room.h; ry++) for (let rx = room.x; rx < room.x + room.w; rx++) inRoom ||= out.cells.has(ci(rx, ry));
        if (inRoom && (!need!.spell || sp.has(need!.spell))) out.gains.add(String(e.props.flag));
      }
    }
    return out;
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
  /** Door-opening steps seen: "doors already open|door opened". */
  steps: Set<string>;
}

/** Every complete order of key doors that the explored steps allow. */
function orders(ex: Explored): string[] {
  const out: string[] = [];
  const walk = (open: string[]): void => {
    if (open.length === keyDoorsAll.length) out.push(open.join('>'));
    for (const d of keyDoorsAll) if (!open.includes(d) && ex.steps.has(`${[...open].sort().join(',')}|${d}`)) walk([...open, d]);
  };
  walk([]);
  return out.sort();
}

const memo = new Map<string, Explored>();
/** DFS over every order of opening key doors and earning permanent facts (memoised on the untouched map). */
function explore(sv: Solver, checkTraps: boolean, fresh = false): Explored {
  const key = `${sv.owned.join('+')}|${String(sv.canLearn)}`;
  const hit = memo.get(`${key}|true`) ?? memo.get(`${key}|${String(checkTraps)}`);
  if (hit && !fresh) return hit;
  const t0 = Date.now();
  const res = exploreNow(sv, checkTraps);
  if (process.env.D02_SHOW) console.log(`explore ${key} traps ${String(checkTraps)}: ${res.states} states, ${Date.now() - t0} ms`);
  if (!fresh) memo.set(`${key}|${String(checkTraps)}`, res);
  return res;
}
function exploreNow(sv: Solver, checkTraps: boolean): Explored {
  const out: Explored = { states: 0, terminals: [], maxFacts: new Set(), everChests: new Set(), everCells: new Set(), stuck: [], traps: [], steps: new Set() };
  const seen = new Set<string>();
  const sig = (st: State): string => `${[...st.doors].sort().join(',')}|${[...st.facts].sort().join(',')}`;
  const start = [nid(START, 0, 0)];
  const visit = (st: State): void => {
    const id = sig(st);
    if (seen.has(id)) return;
    seen.add(id);
    out.states++;
    const r = sv.reach(start, st);
    for (const f of st.facts) out.maxFacts.add(f);
    for (const c of r.chests) out.everChests.add(c);
    for (const c of r.cells) out.everCells.add(c);
    const spare = r.keyChests.size - st.doors.size;
    expect(spare, `keys in hand can never be negative (${id})`).toBeGreaterThanOrEqual(0);
    const closed = [...r.keyDoors].filter((d) => !st.doors.has(d));
    const moves: State[] = [];
    for (const g of r.gains) moves.push({ doors: st.doors, facts: new Set([...st.facts, g]) });
    if (spare > 0) {
      for (const d of closed) {
        out.steps.add(`${[...st.doors].sort().join(',')}|${d}`);
        moves.push({ doors: new Set([...st.doors, d]), facts: st.facts });
      }
    }
    if (checkTraps) {
      // Reverse search: which reached nodes can walk back to the entrance?
      const back = new Map<number, number[]>();
      for (const [a, list] of r.edges) for (const b of list) (back.get(b) ?? back.set(b, []).get(b)!).push(a);
      const home = new Set<number>();
      const queue: number[] = [];
      for (const n of r.nodes) if (nCell(n) === START) (home.add(n), queue.push(n));
      while (queue.length > 0) for (const a of back.get(queue.pop()!) ?? []) if (!home.has(a)) (home.add(a), queue.push(a));
      for (const n of r.nodes) {
        if (home.has(n) || out.traps.length >= 10) continue;
        // Earning permanent progress on the way out is allowed (it only adds).
        let cur = st;
        let free = false;
        for (let i = 0; i < 10 && !free; i++) {
          const b = sv.reach([n], cur);
          free = b.cells.has(START);
          if (b.gains.size === 0) break;
          cur = { doors: cur.doors, facts: new Set([...cur.facts, ...b.gains]) };
        }
        if (!free) out.traps.push(`${show(n)} in state ${id}`);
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

const roomCells = (e: MapEntity): number[] => {
  const room = roomOf(e.x, e.y)!;
  const out: number[] = [];
  for (let y = room.y; y < room.y + room.h; y++) for (let x = room.x; x < room.x + room.w; x++) out.push(ci(x, y));
  return out;
};
const mini = ents.find((e) => e.type === 'boss' && !e.props.dungeon)!;
const boss = ents.find((e) => e.type === 'boss' && e.props.dungeon === DUNGEON)!;
const ent = (id: string): MapEntity => {
  const e = ents.find((o) => o.id === id);
  if (!e) throw new Error(`no entity ${id}`);
  return e;
};
/** Run a check on a temporarily sabotaged map. */
function sabotaged<T>(change: () => () => void, run: () => T): T {
  const undo = change();
  try {
    return run();
  } finally {
    undo();
  }
}

describe('d02 static solver', () => {
  it('sanity: the model sees the dungeon the brief describes', () => {
    expect(maps.has('d02_f2'), 'one floor only').toBe(false);
    expect(keyDoorsAll.length).toBe(3);
    expect(keyChestsAll.length).toBe(3);
    expect(TFLAGS).toEqual(['t.d02_gate_w', 't.d02_pump', 't.d02_sluice', 't.d02_valve']);
    for (const e of ents) if (e.type === 'enemy') expect(Object.keys(enemies), `enemy kind ${String(e.props.kind)}`).toContain(String(e.props.kind));
    for (const e of ents) if (e.type === 'boss') expect(Object.keys(BOSS_NEEDS)).toContain(String(e.props.boss));
    expect(mini.props.drop).toBeUndefined();
    const tablet = ents.filter((e) => e.type === 'tablet');
    expect(tablet.map((e) => [e.props.spell, e.props.flag, e.props.boss])).toEqual([[SPELL, MINI_FLAG, mini.id]]);
    expect(roomOf(tablet[0]!.x, tablet[0]!.y)).toBe(roomOf(mini.x, mini.y));
    expect(mini.props.flag).toBe(MINI_FLAG);
    expect(boss.props.flag).toBe(BOSS_FLAG);
    const items = ents.filter((e) => e.type === 'chest' || e.type === 'pickup').map((e) => String(e.props.item)).sort();
    expect(items).toEqual(['bosskey', 'compass', 'crowns:30', 'fragment', 'key', 'key', 'key', 'map', 'ring:tides']);
    // With no way to learn Frost the palace cannot be finished (the solver is not vacuous).
    const none = explore(new Solver([SIBLING, ...LATER], false), false);
    expect(none.maxFacts.has(BOSS_FLAG)).toBe(false);
    expect(none.maxFacts.has('bosskey')).toBe(false);
  });

  it('nothing on the map reacts to Flame or to a later spell', () => {
    // No entity type or prop that another spell could operate exists here, so
    // owning Flame (the sibling) or anything later cannot open or close a path.
    const foreign = ents.filter((e) => ['obstacle', 'torch', 'turbine', 'conduit', 'raft', 'block'].includes(e.type) || e.props.hidden === true || e.props.weak !== undefined);
    expect(foreign.map((e) => e.id)).toEqual([]);
    for (const e of ents) {
      const cond = String(e.props.cond ?? '');
      expect(cond.includes('spell:'), `${e.id} cond ${cond}`).toBe(false);
    }
    for (const [id, def] of Object.entries(enemies as unknown as Record<string, { armor?: string; ghost?: boolean }>)) {
      if (id.startsWith('_')) continue;
      expect(def.armor === undefined || def.armor === SPELL, `${id} armour`).toBe(true);
      expect(def.ghost === true, `${id}`).toBe(false);
    }
    // Lava, pits and poison (the terrains other spells deal with) are absent too.
    for (const k of map.collision) expect([TERRAIN.floor, TERRAIN.solid, TERRAIN.deep, TERRAIN.shallow, TERRAIN.current]).toContain(k);
  });

  it('(a) the Sentinel, and with it Frost, is reachable with no spell at all', () => {
    const ex = explore(new Solver([], false), false);
    expect(ex.maxFacts.has(MINI_FLAG), 'miniboss can be reached and beaten').toBe(true);
    // Without Frost nothing past it opens: no third key, no gateway key, no boss.
    expect(ex.maxFacts.has('bosskey')).toBe(false);
    expect(ex.maxFacts.has('d02.vault_gate')).toBe(false);
    expect(ex.maxFacts.has(BOSS_FLAG)).toBe(false);
    expect(ex.everChests.has('chest_key_c')).toBe(false);
    for (const c of roomCells(boss)) expect(ex.everCells.has(c), 'boss room without Frost').toBe(false);
    // Both early keys and the map / compass are plain-wand rewards.
    for (const id of ['chest_key_a', 'chest_key_b', 'chest_map', 'chest_compass']) expect(ex.everChests.has(id), id).toBe(true);
    // The optional treasures are the Frost rewards.
    for (const id of ['frag_gallery', 'chest_ring']) expect(ex.everChests.has(id), id).toBe(false);
    // Flame and later spells do not get anyone further than no spell does.
    const more = explore(new Solver([SIBLING, ...LATER], false), false);
    expect([...more.everCells].sort()).toEqual([...ex.everCells].sort());
  });

  it('(b)(c) every order of doors and progress ends at the relic; a closed door always has a key', () => {
    for (const owned of [[], [SIBLING], [SIBLING, ...LATER]]) {
      const ex = explore(new Solver(owned, true), false);
      expect(ex.stuck, `stuck states with ${owned.join('+') || 'no spells'}`).toEqual([]);
      expect(ex.terminals.length).toBeGreaterThan(0);
      for (const t of ex.terminals) {
        expect(t.st.doors.size, 'all key doors opened').toBe(keyDoorsAll.length);
        expect(t.st.facts.has(BOSS_FLAG)).toBe(true);
        expect(t.st.facts.has('bosskey')).toBe(true);
        expect(roomCells(boss).some((c) => t.r.cells.has(c)), 'boss room').toBe(true);
        expect(t.r.relic, 'relic reachable').toBe(true);
        expect(t.r.exit, 'way out reachable').toBe(true);
      }
      expect(ex.states).toBeGreaterThan(20);
      // The DFS really tried different door orders (A = Cistern east, B = Cistern north, C = Blade Gallery).
      expect(orders(ex)).toEqual([
        'r2_2_door_e>r2_2_door_n>r1_1_door_w',
        'r2_2_door_n>r1_1_door_w>r2_2_door_e',
        'r2_2_door_n>r2_2_door_e>r1_1_door_w',
      ]);
    }
  });

  it('(b) the sibling spell changes nothing: same cells, same chests with and without Flame', () => {
    const a = explore(new Solver([], true), false);
    const b = explore(new Solver([SIBLING], true), false);
    expect([...a.everChests].sort()).toEqual([...b.everChests].sort());
    expect([...a.everCells].sort()).toEqual([...b.everCells].sort());
    expect(a.states).toBe(b.states);
  });

  it('(d) every chest and pickup is reachable (Frost alone, and with all eight spells)', () => {
    for (const owned of [[], [SIBLING, ...LATER]]) {
      const ex = explore(new Solver(owned, true), false);
      for (const t of ex.terminals) expect([...t.r.chests].sort(), owned.join('+')).toEqual([...chestsAll].sort());
    }
  });

  it('(e) no one-way traps: from every reachable cell in every state the entrance can be reached again', () => {
    for (const owned of [[], [SIBLING], [SIBLING, 'echo']]) {
      for (const learn of [false, true]) {
        const ex = explore(new Solver(owned, learn), true);
        expect(ex.traps.slice(0, 10), `${owned.join('+')} learn ${String(learn)}`).toEqual([]);
      }
    }
  });

  it('every floor cell of every room is used: nothing walkable is cut off', () => {
    const ex = explore(new Solver([], true), false);
    const dead: string[] = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const k = map.collision[ci(x, y)]!;
        if (k === TERRAIN.solid || ex.everCells.has(ci(x, y))) continue;
        if (at(x, y).some((e) => SOLID_TYPES.has(e.type) || e.type === 'door')) continue;
        dead.push(`${x},${y}`);
      }
    }
    expect(dead).toEqual([]);
  });

  it('the solver is not blind: sabotaged maps are caught', () => {
    // 1. Without the Vault shortcut, spending key C on the Blade Gallery door
    //    before the Cistern east door leaves key B locked away for good.
    const a = sabotaged(() => {
      const sw = ent('sw_vault');
      const flag = sw.props.flag;
      sw.props.flag = 'd02.nothing';
      return () => void (sw.props.flag = flag);
    }, () => explore(new Solver([], true), false, true));
    expect(a.stuck.length, 'key softlock detected').toBeGreaterThan(0);
    // 2. A plate that does not hold the inner gate strands whoever walks west
    //    through it: the pump that opens it is on the east side only.
    const b = sabotaged(() => {
      const gate = ent('gate_inner');
      const cond = gate.props.cond;
      gate.props.cond = 't.d02_valve';
      return () => void (gate.props.cond = cond);
    }, () => explore(new Solver([], true), true, true));
    expect(b.traps.length, 'one-way trap detected').toBeGreaterThan(0);
    // 3. A lower pump channel that always runs: key B cannot be had before
    //    Frost, so the intended first route (east wing) dead-ends.
    const c = sabotaged(() => {
      const patch = ent('patch_pump_flood');
      const cond = patch.props.cond;
      patch.props.cond = '';
      return () => void (patch.props.cond = cond);
    }, () => explore(new Solver([], false), false, true));
    expect(c.everChests.has('chest_key_b'), 'broken pump detected').toBe(false);
    // 4. A hidden gateway key would need a later spell.
    const d = sabotaged(() => {
      const chest = ent('chest_bosskey');
      chest.props.hidden = true;
      return () => void delete chest.props.hidden;
    }, () => explore(new Solver([SIBLING], true), false, true));
    expect(d.maxFacts.has(BOSS_FLAG), 'later-spell requirement detected').toBe(false);
    // 5. A Sentinel that kept its spell: nothing past the Court can be done.
    const e = explore(new Solver([SIBLING, ...LATER], false), false);
    expect(e.maxFacts.has('bosskey')).toBe(false);
    // And the untouched map is still fine afterwards.
    expect(explore(new Solver([], true), true).traps).toEqual([]);
  });
});
