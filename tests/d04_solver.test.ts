// D04 Whispering Tower: an independent STATIC solver over the built map JSON.
// It knows nothing about the walkthrough: it floods the three floors cell by
// cell and explores every order in which the player could open key doors and
// earn permanent progress, proving the tower cannot softlock.
//
// Model (deliberately conservative):
//  - A STATE is { opened key doors, permanent facts }. Facts are permanent
//    flags (d04.windlock ...), `spell:gale`, `bosskey` and beaten bosses.
//    Small keys are collected as soon as their chest can be reached.
//  - Inside a state the player's SITUATION is { floor, config, where they
//    stand }. The config holds what is NOT monotone and resets when a floor
//    is entered: the toggle switch of the Bellows Hall (`t.bellows` swaps two
//    bridges) and the position of each raft. Rafts move exactly as the
//    engine moves them: aboard, with Gale, in a straight line until the next
//    cell is no longer a pit.
//  - Timed `t.` flags (fans, frozen blades) and plates are closed over: a
//    flag counts when a device that sets it can be operated from a reachable
//    cell with a spell the player owns (timing itself is covered by the real
//    walkthrough in d04.test.ts and the timed crossings in d04_fight.test.ts).
//  - Pits block (Blink: gaps of up to 3 tiles), heavy blocks need
//    Telekinesis, hidden things need Revelation,
//    obstacles need their weak spell, blades need Frost, key doors need to be
//    opened, the boss door needs the boss key, cond doors and patches need
//    their condition, shutters need every foe of the room to be beatable.
//  - One-way traps: a node of the situation graph is a connected piece of
//    floor with every timer run out. From every node the player can be in,
//    the way out of the tower (which resets rafts and `t.` flags) must still
//    be reachable, possibly after earning more permanent progress.

import { describe, expect, it } from 'vitest';
import type { GameMap, MapEntity } from '../src/core/mapFormat';
import { TERRAIN } from '../src/core/mapFormat';
import { evalCond } from '../src/game/cond';
import enemies from '../src/content/enemies/d04.json';
import scripts from '../src/content/scripts/d04.json';
import { shippedMaps, tabletFoot } from './helpers';

const maps = shippedMaps();
const FLOORS = ['d04_f1', 'd04_f2', 'd04_f3'] as const;
const DUNGEON = 'd04';
const SPELL = 'gale';
const SIBLING = 'telekinesis';
const EARLIER = ['flame', 'frost'];
const LATER = ['lightning', 'revelation', 'blink', 'echo'];
/** What it takes to beat each boss, beyond standing in its room. */
const BOSS_NEEDS: Record<string, { spell?: string }> = {
  d04_storm_sentinel: {},
  d04_tempest_wyrm: { spell: SPELL },
};
const SOLID_TYPES = new Set(['tablet', 'chest', 'sign', 'conduit', 'turbine', 'rest', 'torch', 'switch', 'npc', 'waystone', 'bell']);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const SAILS = new Set<number>([TERRAIN.pit, TERRAIN.deep, TERRAIN.current, TERRAIN.lava, TERRAIN.poison]);
type EnemyInfo = { armor?: string; ghost?: boolean; shot?: unknown };
const ENEMY = enemies as unknown as Record<string, EnemyInfo>;

interface State {
  doors: Set<string>;
  facts: Set<string>;
}
/** The part of a floor's state that is not monotone (resets on entry). */
interface Cfg {
  on: string[];
  rafts: number[];
}
interface Seed {
  floor: number;
  cfg: Cfg;
  cell: number;
}
interface Node {
  key: string;
  floor: number;
  cfg: Cfg;
  /** Where the player can be with every timer run out. */
  base: Set<number>;
  /** Everything reachable from there using timed devices. */
  region: Set<number>;
  gains: Set<string>;
  chests: Set<string>;
  keyChests: Set<string>;
  keyDoors: Set<string>;
  exit: boolean;
  relic: boolean;
  bossRoom: boolean;
  next: Seed[];
}

const floorMap = (f: number): GameMap => maps.get(FLOORS[f]!) as GameMap;
const ck = (x: number, y: number): number => (y + 1) * 1000 + (x + 1);
const unck = (c: number): [number, number] => [(c % 1000) - 1, Math.floor(c / 1000) - 1];
const ek = (f: number, e: MapEntity): string => `${FLOORS[f]!}/${e.id}`;
const covers = (e: MapEntity, x: number, y: number): boolean => x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h;
const cfgKey = (c: Cfg): string => `${c.on.join('+')}@${c.rafts.join('.')}`;
const ENTS = FLOORS.map((_, f) => floorMap(f).entities.filter((e) => e.type !== 'room'));
const ROOMS = FLOORS.map((_, f) => floorMap(f).entities.filter((e) => e.type === 'room'));
const RAFTS = ENTS.map((list) => list.filter((e) => e.type === 'raft'));
const isToggle = (e: MapEntity): boolean => e.type === 'switch' && String(e.props.flag ?? '').startsWith('t.') && e.props.once !== true;
const TOGGLE_FLAGS = new Set(ENTS.flatMap((list) => list.filter(isToggle).map((e) => String(e.props.flag))));
const keyDoorsAll = FLOORS.flatMap((_, f) => ENTS[f]!.filter((e) => e.type === 'door' && (e.props.lock ?? 'key') === 'key').map((e) => ek(f, e)));
const keyChestsAll = FLOORS.flatMap((_, f) => ENTS[f]!.filter((e) => (e.type === 'chest' || e.type === 'pickup') && e.props.item === 'key').map((e) => ek(f, e)));
/** (The tablet counts as one of them.) */
const chestsAll = FLOORS.flatMap((_, f) => ENTS[f]!.filter((e) => e.type === 'chest' || e.type === 'pickup' || e.type === 'tablet').map((e) => ek(f, e)));
/** Entities by cell, so cell queries do not scan the map. */
const INDEX = FLOORS.map((_, f) => {
  const idx = new Map<number, MapEntity[]>();
  for (const e of ENTS[f]!) {
    for (let y = e.y; y < e.y + Math.max(1, e.h); y++) {
      for (let x = e.x; x < e.x + Math.max(1, e.w); x++) {
        const list = idx.get(ck(x, y));
        if (list) list.push(e);
        else idx.set(ck(x, y), [e]);
      }
    }
  }
  return idx;
});
const NONE: MapEntity[] = [];
const at = (f: number, x: number, y: number): MapEntity[] => INDEX[f]!.get(ck(x, y)) ?? NONE;
const roomOf = (f: number, x: number, y: number): MapEntity | undefined => ROOMS[f]!.find((r) => covers(r, x, y));
const defaultCfg = (f: number): Cfg => ({ on: [], rafts: RAFTS[f]!.map((r) => ck(r.x, r.y)) });
const EMPTY = new Set<string>();

class Solver {
  constructor(readonly owned: readonly string[], readonly canLearn: boolean) {}

  spells(st: State): Set<string> {
    const s = new Set(this.owned);
    if (st.facts.has(`spell:${SPELL}`)) s.add(SPELL);
    return s;
  }
}

/** One state's view of the tower: all queries share its facts and spells. */
class View {
  readonly sp: Set<string>;
  private nodes = new Map<string, Node>();
  private comp = new Map<string, Map<number, number>>();

  constructor(readonly sv: Solver, readonly st: State) {
    this.sp = sv.spells(st);
  }

  cond(expr: unknown, cfg: Cfg, temp: Set<string>): boolean {
    if (typeof expr !== 'string' || expr === '') return true;
    return evalCond(expr, {
      flag: (n) => this.st.facts.has(n) || temp.has(n) || cfg.on.includes(n),
      value: () => 0,
      has: (kind, id) => (kind === 'spell' ? this.sp.has(id) : kind === 'boss' || kind === 'dungeon' ? this.st.facts.has(`${kind}:${id}`) : false),
      quest: () => '',
    });
  }

  /** Is the entity in the world at all right now? */
  present(e: MapEntity, cfg: Cfg, temp: Set<string>): boolean {
    if (e.props.hidden === true && !this.sp.has('revelation')) return false;
    if (e.type !== 'door' && e.type !== 'patch' && e.type !== 'transition' && !this.cond(e.props.cond, cfg, temp)) return false;
    if (e.type === 'boss' && this.st.facts.has(String(e.props.flag))) return false;
    return true;
  }

  doorOpen(f: number, e: MapEntity, cfg: Cfg, temp: Set<string>): boolean {
    const lock = String(e.props.lock ?? 'key');
    if (lock === 'key') return this.st.doors.has(ek(f, e));
    if (lock === 'boss') return this.st.facts.has('bosskey');
    if (lock === 'cond') return this.cond(e.props.cond, cfg, temp);
    // Shutter: everything hostile in its room must be beatable / beaten.
    const room = roomOf(f, e.x, e.y);
    for (const o of ENTS[f]!) {
      if (!room || !covers(room, o.x, o.y)) continue;
      if (o.type === 'boss' && !this.st.facts.has(String(o.props.flag))) return false;
      if (o.type === 'enemy') {
        const def = ENEMY[String(o.props.kind)];
        if (!def) return false;
        if (def.armor && !this.sp.has(def.armor)) return false;
        if (def.ghost && !this.sp.has('revelation')) return false;
      }
    }
    return true;
  }

  /** Terrain kind of a cell with patches applied (the last active patch wins, as in the engine). */
  terrain(f: number, x: number, y: number, cfg: Cfg, temp: Set<string>): number {
    const map = floorMap(f);
    if (x < 0 || y < 0 || x >= map.width || y >= map.height) return TERRAIN.solid;
    let k = map.collision[y * map.width + x]!;
    for (const e of at(f, x, y)) {
      if (e.type !== 'patch') continue;
      if (e.props.hidden === true && !this.sp.has('revelation')) continue;
      if (this.cond(e.props.cond, cfg, temp)) k = Number(e.props.terrain ?? 0);
    }
    return k;
  }

  /** Something solid stands on this cell (blocks walking, shots and blinks). */
  solidAt(f: number, x: number, y: number, cfg: Cfg, temp: Set<string>, forWalk: boolean): boolean {
    for (const e of at(f, x, y)) {
      if (!this.present(e, cfg, temp)) continue;
      if (SOLID_TYPES.has(e.type)) return true;
      if (e.type === 'door' && !this.doorOpen(f, e, cfg, temp)) return true;
      // An obstacle is cleared for good by its weak spell and never comes back.
      if (e.type === 'obstacle' && !(this.sp.has(String(e.props.weak ?? 'flame')) && e.props.respawn !== true)) return true;
      if (e.type === 'block' && (!forWalk || (e.props.heavy === true && !this.sp.has('telekinesis')))) return true;
      if (e.type === 'boss' && e.props.dungeon) return true;
      if (forWalk && e.type === 'mechanism' && String(e.props.kind ?? 'jet') !== 'jet' && !this.sp.has('frost')) return true;
    }
    return false;
  }

  walkable(f: number, x: number, y: number, cfg: Cfg, temp: Set<string>): boolean {
    if (cfg.rafts.includes(ck(x, y))) return true;
    const k = this.terrain(f, x, y, cfg, temp);
    if (k === TERRAIN.solid || k === TERRAIN.pit || k === TERRAIN.lava) return false;
    if (k === TERRAIN.current && !this.sp.has('frost')) return false;
    return !this.solidAt(f, x, y, cfg, temp, true);
  }

  flood(f: number, from: Iterable<number>, cfg: Cfg, temp: Set<string>): Set<number> {
    const seen = new Set<number>(from);
    const queue = [...seen];
    const blink = this.sp.has('blink');
    const push = (x: number, y: number): void => {
      const k = ck(x, y);
      if (seen.has(k)) return;
      seen.add(k);
      queue.push(k);
    };
    while (queue.length > 0) {
      const [x, y] = unck(queue.pop()!);
      for (const [dx, dy] of DIRS) {
        if (this.walkable(f, x + dx, y + dy, cfg, temp)) push(x + dx, y + dy);
        if (!blink) continue;
        for (let d = 1; d <= 3; d++) {
          const bx = x + dx * d;
          const by = y + dy * d;
          if (this.terrain(f, bx, by, cfg, temp) === TERRAIN.solid || this.solidAt(f, bx, by, cfg, temp, false)) break;
          if (this.walkable(f, bx, by, cfg, temp)) push(bx, by);
        }
      }
    }
    return seen;
  }

  /** Cells of `region` from which a straight shot / gust arrives at (x, y). */
  rays(f: number, x: number, y: number, range: number, region: Set<number>, cfg: Cfg, temp: Set<string>): number[] {
    const out: number[] = [];
    for (const [dx, dy] of DIRS) {
      for (let d = 1; d <= range; d++) {
        const cx = x + dx * d;
        const cy = y + dy * d;
        if (this.terrain(f, cx, cy, cfg, temp) === TERRAIN.solid) break;
        if (region.has(ck(cx, cy))) out.push(ck(cx, cy));
        if (this.solidAt(f, cx, cy, cfg, temp, false)) break;
      }
    }
    return out;
  }

  near(e: MapEntity, region: Set<number>): number[] {
    const out: number[] = [];
    for (const [dx, dy] of DIRS) if (region.has(ck(e.x + dx, e.y + dy))) out.push(ck(e.x + dx, e.y + dy));
    return out;
  }

  /** Cells from which a switch can be struck: wand in hand, a wand shot, or a shot thrown back with Gale. */
  switchCells(f: number, e: MapEntity, region: Set<number>, cfg: Cfg, temp: Set<string>): number[] {
    const cells = [...this.near(e, region), ...this.rays(f, e.x, e.y, 5, region, cfg, temp)];
    const room = roomOf(f, e.x, e.y);
    const shooter = ENTS[f]!.some((o) => o.type === 'enemy' && room && covers(room, o.x, o.y) && ENEMY[String(o.props.kind)]?.shot !== undefined);
    if (shooter && this.sp.has('gale')) cells.push(...this.rays(f, e.x, e.y, 10, region, cfg, temp));
    return cells;
  }

  /** Where a raft comes to rest when blown from `from` (engine rule: it sails only over pits and water). */
  slide(f: number, from: number, dx: number, dy: number, cfg: Cfg): number {
    let [x, y] = unck(from);
    while (SAILS.has(this.terrain(f, x + dx, y + dy, cfg, EMPTY))) {
      x += dx;
      y += dy;
    }
    return ck(x, y);
  }

  /** The node (piece of floor with all timers run out) a cell belongs to. */
  nodeAt(seed: Seed): Node | null {
    const { floor: f, cfg } = seed;
    const [sx, sy] = unck(seed.cell);
    if (!this.walkable(f, sx, sy, cfg, EMPTY)) return null;
    const ckey = `${f}|${cfgKey(cfg)}`;
    let reps = this.comp.get(ckey);
    if (!reps) this.comp.set(ckey, (reps = new Map()));
    let rep = reps.get(seed.cell);
    let base: Set<number> | null = null;
    if (rep === undefined) {
      base = this.flood(f, [seed.cell], cfg, EMPTY);
      rep = Math.min(...base);
      for (const c of base) reps.set(c, rep);
    }
    const key = `${ckey}|${rep}`;
    const hit = this.nodes.get(key);
    if (hit) return hit;
    const node = this.build(key, f, cfg, base ?? this.flood(f, [rep], cfg, EMPTY));
    this.nodes.set(key, node);
    return node;
  }

  private build(key: string, f: number, cfg: Cfg, base: Set<number>): Node {
    const sp = this.sp;
    const temp = new Set<string>();
    /** Flags that stay on by themselves once set (a block left on a plate, a fan with no timer). */
    const sustained = new Set<string>();
    let region = base;
    const gains = new Set<string>();
    const toggles = new Map<MapEntity, number[]>();
    for (let round = 0; round < 40; round++) {
      region = round === 0 ? base : this.flood(f, base, cfg, temp);
      let grew = false;
      const produce = (flag: string): void => {
        if (flag === '') return;
        if (flag.startsWith('t.')) {
          if (!temp.has(flag)) grew = true;
          temp.add(flag);
        } else if (!this.st.facts.has(flag)) gains.add(flag);
      };
      for (const e of ENTS[f]!) {
        if (!this.present(e, cfg, temp)) continue;
        const flag = String(e.props.flag ?? '');
        const keep = (): void => {
          if (flag.startsWith('t.') && !cfg.on.includes(flag)) sustained.add(flag);
        };
        if (e.type === 'turbine' && sp.has('gale') && this.rays(f, e.x, e.y, 3, region, cfg, temp).length > 0) {
          produce(flag);
          if (!(Number(e.props.timer ?? 0) > 0)) keep();
        }
        // One bell is his, the other his echo's: he has to be able to stand at both.
        if (e.type === 'bell' && sp.has('echo') && ENTS[f]!.filter((b) => b.type === 'bell' && b.props.set === e.props.set).every((b) => this.near(b, region).length > 0)) produce(String(e.props.set));
        if (e.type === 'conduit' && sp.has('lightning') && this.rays(f, e.x, e.y, 5, region, cfg, temp).length > 0) {
          produce(flag);
          if (!(Number(e.props.timer ?? 0) > 0)) keep();
        }
        if (e.type === 'torch' && sp.has('flame')) {
          // The flag is set only while EVERY torch sharing it burns.
          const all = ENTS[f]!.filter((o) => o.type === 'torch' && String(o.props.flag ?? '') === flag);
          if (all.every((o) => this.rays(f, o.x, o.y, 2, region, cfg, temp).length > 0)) produce(flag);
        }
        if (e.type === 'switch') {
          const cells = this.switchCells(f, e, region, cfg, temp);
          if (cells.length === 0) continue;
          if (isToggle(e)) toggles.set(e, cells);
          else produce(flag);
        }
        if (e.type === 'mechanism' && sp.has('frost')) {
          let hit = false;
          for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) hit ||= region.has(ck(x, y)) || this.rays(f, x, y, 4, region, cfg, temp).length > 0;
          if (hit) produce(flag);
        }
        if (e.type === 'plate') {
          const stood = region.has(ck(e.x, e.y));
          const room = roomOf(f, e.x, e.y);
          // (The echo he leaves on it holds it down, and the way he goes then stays open.)
          let held = stood && sp.has('echo') && e.props.blockOnly !== true;
          for (const b of ENTS[f]!) {
            if (b.type !== 'block' || !room || !covers(room, b.x, b.y)) continue;
            if (b.props.heavy === true && !sp.has('telekinesis')) continue;
            if (stood && this.near(b, region).length > 0) held = true;
          }
          if (held || (stood && e.props.latch === true)) {
            produce(flag);
            keep();
          }
        }
        if (e.type === 'chest' || e.type === 'pickup') {
          const got = e.type === 'chest' ? this.near(e, region).length > 0 : region.has(ck(e.x, e.y));
          const item = String(e.props.item);
          if (got && item === `spell:${SPELL}` && this.sv.canLearn && !this.st.facts.has(item)) gains.add(item);
          if (got && item === 'bosskey' && !this.st.facts.has('bosskey')) gains.add('bosskey');
        }
        if (e.type === 'tablet' && this.sv.canLearn && this.st.facts.has(String(e.props.flag)) && !this.st.facts.has(`spell:${String(e.props.spell)}`) && tabletFoot(e).some(([x, y]) => region.has(ck(x, y)))) gains.add(`spell:${String(e.props.spell)}`);
        if (e.type === 'boss') {
          const need = BOSS_NEEDS[String(e.props.boss)];
          expect(need, `unknown boss ${String(e.props.boss)}`).toBeDefined();
          const room = roomOf(f, e.x, e.y);
          let inRoom = false;
          if (room) for (const c of region) inRoom ||= covers(room, ...unck(c));
          if (inRoom && (!need!.spell || sp.has(need!.spell))) gains.add(String(e.props.flag));
        }
      }
      if (!grew && round > 0) break;
    }
    const node: Node = { key, floor: f, cfg, base, region, gains, chests: new Set(), keyChests: new Set(), keyDoors: new Set(), exit: false, relic: false, bossRoom: false, next: [] };
    for (const e of ENTS[f]!) {
      const near = this.near(e, region).length > 0;
      const on = region.has(ck(e.x, e.y));
      if ((e.type === 'chest' || e.type === 'pickup') && this.present(e, cfg, temp) && (e.type === 'chest' ? near : on)) {
        node.chests.add(ek(f, e));
        if (e.props.item === 'key') node.keyChests.add(ek(f, e));
      }
      if (e.type === 'tablet' && this.present(e, cfg, temp) && this.st.facts.has(String(e.props.flag)) && tabletFoot(e).some(([x, y]) => region.has(ck(x, y)))) node.chests.add(ek(f, e));
      if (e.type === 'door' && (e.props.lock ?? 'key') === 'key' && near) node.keyDoors.add(ek(f, e));
      if (e.type === 'relic' && e.props.dungeon === DUNGEON && on && this.st.facts.has(`${DUNGEON}.boss`)) node.relic = true;
      if (e.type === 'boss' && e.props.dungeon === DUNGEON) {
        const room = roomOf(f, e.x, e.y);
        if (room) for (const c of region) node.bossRoom ||= covers(room, ...unck(c));
      }
      if (e.type === 'transition' && on && this.cond(e.props.cond, cfg, temp)) {
        const target = FLOORS.indexOf(String(e.props.targetMap) as (typeof FLOORS)[number]);
        if (target < 0) node.exit = true;
        else {
          const spawn = ENTS[target]!.find((o) => o.type === 'spawn' && o.id === e.props.targetSpawn);
          expect(spawn, `${FLOORS[f]!} ${e.id} -> ${String(e.props.targetMap)}/${String(e.props.targetSpawn)}`).toBeDefined();
          // Entering a floor resets its rafts and temporary flags.
          node.next.push({ floor: target, cfg: defaultCfg(target), cell: ck(spawn!.x, spawn!.y) });
        }
      }
    }
    // Wherever the timers leave the player standing (what needs no timer stays on).
    const after: Cfg = sustained.size > 0 ? { on: [...cfg.on, ...sustained].sort(), rafts: cfg.rafts } : cfg;
    for (const c of region) if (after !== cfg || !base.has(c)) node.next.push({ floor: f, cfg: after, cell: c });
    // Striking a toggle switch: the player stays where the blow came from.
    for (const [e, cells] of toggles) {
      const flag = String(e.props.flag);
      const on = cfg.on.includes(flag) ? cfg.on.filter((x) => x !== flag) : [...cfg.on, flag].sort();
      for (const c of new Set(cells)) node.next.push({ floor: f, cfg: { on, rafts: cfg.rafts }, cell: c });
    }
    // Sailing a raft with Gale: the player arrives with it.
    if (sp.has('gale')) {
      cfg.rafts.forEach((r, i) => {
        if (!region.has(r)) return;
        for (const [dx, dy] of DIRS) {
          const to = this.slide(f, r, dx, dy, cfg);
          if (to === r || cfg.rafts.includes(to)) continue;
          const rafts = cfg.rafts.slice();
          rafts[i] = to;
          node.next.push({ floor: f, cfg: { on: cfg.on, rafts }, cell: to });
        }
      });
    }
    return node;
  }

  private succ = new Map<Node, Node[]>();
  successors(n: Node): Node[] {
    let out = this.succ.get(n);
    if (out) return out;
    out = [];
    for (const s of n.next) {
      const m = this.nodeAt(s);
      if (m && m !== n && !out.includes(m)) out.push(m);
    }
    this.succ.set(n, out);
    return out;
  }

  /** Every node the player can get to from a starting cell. */
  reach(start: Seed): Node[] {
    const first = this.nodeAt(start);
    if (!first) return [];
    const seen = new Set<Node>([first]);
    const queue = [first];
    for (let q = 0; q < queue.length; q++) {
      for (const m of this.successors(queue[q]!)) {
        if (seen.has(m)) continue;
        seen.add(m);
        queue.push(m);
      }
    }
    return queue;
  }

  entrance(): Seed {
    const sp = ENTS[0]!.find((e) => e.type === 'spawn' && e.id === 'entrance')!;
    return { floor: 0, cfg: defaultCfg(0), cell: ck(sp.x, sp.y) };
  }
}

interface Summary {
  nodes: Node[];
  gains: Set<string>;
  chests: Set<string>;
  keyChests: Set<string>;
  keyDoors: Set<string>;
  exit: boolean;
  relic: boolean;
  bossRoom: boolean;
  /** `floor:cell` of every cell the player can stand on. */
  cells: Set<string>;
}
function summarise(nodes: Node[]): Summary {
  const s: Summary = { nodes, gains: new Set(), chests: new Set(), keyChests: new Set(), keyDoors: new Set(), exit: false, relic: false, bossRoom: false, cells: new Set() };
  for (const n of nodes) {
    for (const x of n.gains) s.gains.add(x);
    for (const x of n.chests) s.chests.add(x);
    for (const x of n.keyChests) s.keyChests.add(x);
    for (const x of n.keyDoors) s.keyDoors.add(x);
    s.exit ||= n.exit;
    s.relic ||= n.relic;
    s.bossRoom ||= n.bossRoom;
    for (const c of n.region) s.cells.add(`${n.floor}:${c}`);
  }
  return s;
}

/** Can the player get out of the tower from this node, earning progress on the way if need be? */
function escapes(sv: Solver, st: State, n: Node): boolean {
  let cur = st;
  let seed: Seed = { floor: n.floor, cfg: n.cfg, cell: Math.min(...n.base) };
  for (let i = 0; i < 20; i++) {
    const r = summarise(new View(sv, cur).reach(seed));
    if (r.exit) return true;
    if (r.gains.size === 0) return false;
    cur = { doors: cur.doors, facts: new Set([...cur.facts, ...r.gains]) };
    seed = { ...seed };
  }
  return false;
}

interface Explored {
  states: number;
  terminals: { st: State; r: Summary }[];
  maxFacts: Set<string>;
  everChests: Set<string>;
  everCells: Set<string>;
  /** Most closed key doors ever within reach at once. */
  maxChoice: number;
  stuck: string[];
  traps: string[];
  nodes: number;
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
  const out: Explored = { states: 0, terminals: [], maxFacts: new Set(), everChests: new Set(), everCells: new Set(), maxChoice: 0, stuck: [], traps: [], nodes: 0 };
  const seen = new Set<string>();
  const sig = (st: State): string => `${[...st.doors].sort().join(',')}|${[...st.facts].sort().join(',')}`;
  const visit = (st: State): void => {
    const id = sig(st);
    if (seen.has(id)) return;
    seen.add(id);
    out.states++;
    const view = new View(sv, st);
    const r = summarise(view.reach(view.entrance()));
    out.nodes += r.nodes.length;
    for (const f of st.facts) out.maxFacts.add(f);
    for (const c of r.chests) out.everChests.add(c);
    for (const c of r.cells) out.everCells.add(c);
    const spare = r.keyChests.size - st.doors.size;
    expect(spare, `keys in hand can never be negative (${id})`).toBeGreaterThanOrEqual(0);
    const closed = [...r.keyDoors].filter((d) => !st.doors.has(d));
    out.maxChoice = Math.max(out.maxChoice, closed.length);
    const moves: State[] = [];
    for (const g of r.gains) moves.push({ doors: st.doors, facts: new Set([...st.facts, g]) });
    if (spare > 0) for (const d of closed) moves.push({ doors: new Set([...st.doors, d]), facts: st.facts });
    if (checkTraps) {
      // Nodes that can walk out as things stand, found backwards from the exit.
      const good = new Set<Node>(r.nodes.filter((n) => n.exit));
      for (let grew = true; grew; ) {
        grew = false;
        for (const n of r.nodes) {
          if (good.has(n) || !view.successors(n).some((m) => good.has(m))) continue;
          good.add(n);
          grew = true;
        }
      }
      for (const n of r.nodes) {
        if (good.has(n) || escapes(sv, st, n)) continue;
        out.traps.push(`${FLOORS[n.floor]!} ${unck(Math.min(...n.base)).join(',')} [${cfgKey(n.cfg)}] in state ${id}`);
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

const ent = (f: number, id: string): MapEntity => {
  const e = ENTS[f]!.find((o) => o.id === id);
  if (!e) throw new Error(`no entity ${id} on ${FLOORS[f]!}`);
  return e;
};

describe('d04 static solver', () => {
  it('sanity: the model sees the tower the brief describes', () => {
    expect(keyDoorsAll.length).toBe(4);
    expect(keyChestsAll.length).toBe(4);
    const all = ENTS.flat();
    for (const e of all) if (e.type === 'enemy') expect(Object.keys(enemies), `enemy kind ${String(e.props.kind)}`).toContain(String(e.props.kind));
    for (const e of all) if (e.type === 'boss') expect(Object.keys(BOSS_NEEDS)).toContain(String(e.props.boss));
    expect(RAFTS.map((r) => r.length)).toEqual([1, 0, 1]);
    expect([...TOGGLE_FLAGS]).toEqual(['t.bellows']);
    // Every negated condition must be one the model treats soundly: a flag
    // nothing ever sets, the explicit toggle, or a flag that REMOVES a solid
    // patch when it comes on (so "on" only ever opens things).
    const set = new Set(all.map((e) => String(e.props.flag ?? '')));
    for (const [f, list] of ENTS.entries()) {
      for (const e of list) {
        for (const term of String(e.props.cond ?? '').split(/[|,]/)) {
          if (!term.trim().startsWith('!')) continue;
          const flag = term.trim().slice(1);
          if (!set.has(flag) || TOGGLE_FLAGS.has(flag)) continue;
          expect(e.type, `${FLOORS[f]!}/${e.id}: "${term}"`).toBe('patch');
          expect(Number(e.props.terrain), `${FLOORS[f]!}/${e.id}: "${term}"`).toBe(TERRAIN.solid);
        }
      }
    }
    // With no spells at all the tower cannot be finished (the solver is not vacuous).
    const none = explore(new Solver([], false), false);
    expect(none.maxFacts.has('d04.boss')).toBe(false);
  });

  it('(a) the miniboss and the tablet of Gale are reachable without Gale, Telekinesis or later spells', () => {
    for (const owned of [[], EARLIER]) {
      const ex = explore(new Solver(owned, false), false);
      expect(ex.maxFacts.has('d04.sentinel'), 'miniboss can be fought and beaten').toBe(true);
      expect(ex.everChests.has('d04_f2/tablet'), 'tablet').toBe(true);
      // ... and without the spell nothing past the Vault opens.
      for (const f of ['d04.vault_fan', 'd04.windlock', 'd04.dock_bridge', 'd04.echo_bridge', 'd04.rime_gate', 'd04.boss', 'bosskey']) expect(ex.maxFacts.has(f), f).toBe(false);
      expect([...ex.everCells].some((c) => c.startsWith('2:')), 'floor 3 without the spell').toBe(false);
      expect(ex.stuck.length, 'the run ends at the Vault with doors still shut').toBeGreaterThan(0);
      for (const t of ex.terminals) {
        expect(t.r.relic).toBe(false);
        expect(t.r.exit, 'but the way out stays open').toBe(true);
        expect(t.st.doors.size).toBe(2);
      }
    }
  });

  it('(b)(c) every order of doors and progress ends at the relic; keys never run out', () => {
    for (const owned of [EARLIER, [...EARLIER, SIBLING], [...EARLIER, SIBLING, ...LATER]]) {
      const ex = explore(new Solver(owned, true), false);
      expect(ex.stuck, `stuck states with ${owned.join('+')}`).toEqual([]);
      expect(ex.terminals.length).toBeGreaterThan(0);
      for (const t of ex.terminals) {
        expect(t.st.doors.size, 'all key doors opened').toBe(keyDoorsAll.length);
        expect(t.st.facts.has('d04.boss')).toBe(true);
        expect(t.st.facts.has('bosskey')).toBe(true);
        expect(t.r.bossRoom).toBe(true);
        expect(t.r.relic, 'relic reachable').toBe(true);
        expect(t.r.exit, 'way out reachable').toBe(true);
      }
      expect(ex.states).toBeGreaterThan(20);
      // The lock graph is strictly linear: never two closed key doors in reach.
      if (!owned.includes('blink')) expect(ex.maxChoice, 'closed key doors in reach at once').toBe(1);
    }
  });

  it('(b) the sibling spell changes nothing: same cells, same chests with and without Telekinesis', () => {
    const a = explore(new Solver(EARLIER, true), false);
    const b = explore(new Solver([...EARLIER, SIBLING], true), false);
    expect([...a.everChests].sort()).toEqual([...b.everChests].sort());
    expect([...a.everCells].sort()).toEqual([...b.everCells].sort());
    expect(a.states).toBe(b.states);
  });

  it('(d) every chest is reachable (allowed spells + Gale, and with all eight)', () => {
    for (const owned of [EARLIER, [...EARLIER, SIBLING, ...LATER]]) {
      const ex = explore(new Solver(owned, true), false);
      // (The one between the two bells is for whoever comes back with Echo.)
      const due = chestsAll.filter((c) => owned.includes('echo') || !c.endsWith('/d04_bell_chest'));
      for (const t of ex.terminals) expect([...t.r.chests].sort(), owned.join('+')).toEqual([...due].sort());
    }
    expect(chestsAll.length).toBe(12);
  });

  it('(e) no one-way traps: from every place in every state the way out can be reached again', () => {
    for (const owned of [EARLIER, [...EARLIER, SIBLING], [...EARLIER, SIBLING, 'echo']]) {
      const ex = explore(new Solver(owned, true), true);
      expect(ex.traps.slice(0, 10), owned.join('+')).toEqual([]);
      expect(ex.nodes).toBeGreaterThan(200);
    }
    // Also before the spell is learned (a player who never touches the tablet).
    expect(explore(new Solver(EARLIER, false), true).traps).toEqual([]);
  });

  it('rafts: every place a raft can be left still lets its rider back to the bank', () => {
    const st: State = { doors: new Set(keyDoorsAll), facts: new Set([`spell:${SPELL}`, 'd04.sentinel', 'd04.vault_fan', 'd04.windlock', 'd04.echo_bridge']) };
    const view = new View(new Solver(EARLIER, true), st);
    const nodes = view.reach(view.entrance());
    for (const f of [0, 2]) {
      const home = defaultCfg(f).rafts[0]!;
      const spots = new Set(nodes.filter((n) => n.floor === f).map((n) => n.cfg.rafts[0]!));
      expect(spots.size, `${FLOORS[f]!}: places the raft can rest`).toBeGreaterThanOrEqual(5);
      expect(spots.has(home)).toBe(true);
    }
    // The treasure islets are reached by raft only.
    const islets = nodes.filter((n) => n.chests.has('d04_f1/d04_fragment') || n.chests.has('d04_f3/d04_ring'));
    expect(islets.length).toBeGreaterThan(0);
    for (const n of islets) expect(cfgKey(n.cfg), 'raft has left its mooring').not.toBe(cfgKey(defaultCfg(n.floor)));
  });

  it('the solver is not blind: sabotaged maps are caught', () => {
    // 1. Without the fog bank in front of door 3, key 2 can be spent on it
    //    instead of door 2, and Gale (behind door 2) is never won.
    const fog = ENTS[1]!.find((e) => e.type === 'obstacle' && e.x === 5 && e.y === 19)!;
    expect(fog).toBeDefined();
    fog.props.cond = 't.d04_absent';
    const a = explore(new Solver(EARLIER, true), false, true);
    delete fog.props.cond;
    expect(a.stuck.length, 'key softlock detected').toBeGreaterThan(0);
    expect(a.maxChoice).toBe(2);
    // 2. A blade shutter that only lifts while the blades are frozen cannot
    //    be reopened from the north (it stops the Frost bolt): a one-way trap.
    const shutter = ent(2, 'd04_rime_shutter');
    const cond = shutter.props.cond;
    shutter.props.cond = '!t.rime_still';
    const b = explore(new Solver(EARLIER, true), true, true);
    shutter.props.cond = cond!;
    expect(b.traps.length, 'one-way trap detected').toBeGreaterThan(0);
    // 3. A timed engine bridge with no permanent fan on the far bank strands the player there.
    const lockFan = ent(1, 'd04_windlock_fan');
    lockFan.props.cond = 't.d04_absent';
    const c = explore(new Solver(EARLIER, true), true, true);
    delete lockFan.props.cond;
    expect(c.traps.length, 'stranded across the engine pit').toBeGreaterThan(0);
    // 4. Heavy blocks in the Vane Gallery would need the sibling spell for the map chest.
    const blocks = ENTS[0]!.filter((e) => e.type === 'block');
    for (const blk of blocks) blk.props.heavy = true;
    const d = explore(new Solver(EARLIER, true), false, true);
    const e = explore(new Solver([...EARLIER, SIBLING], true), false, true);
    for (const blk of blocks) delete blk.props.heavy;
    expect(d.everChests.has('d04_f1/d04_map'), 'sibling requirement detected').toBe(false);
    expect(e.everChests.has('d04_f1/d04_map')).toBe(true);
    // 5. A hidden tablet would need a later spell.
    const chest = ent(1, 'tablet');
    chest.props.hidden = true;
    const h = explore(new Solver(EARLIER, true), false, true);
    delete chest.props.hidden;
    expect(h.maxFacts.has('d04.boss'), 'later-spell requirement detected').toBe(false);
  });

  it('each earlier spell the design claims to need is really needed, and Telekinesis is not', () => {
    const done = (owned: string[]): boolean => explore(new Solver(owned, true), false).maxFacts.has('d04.boss');
    expect(done(['flame', 'frost']), 'Flame + Frost + Gale').toBe(true);
    expect(done(['frost', SIBLING]), 'without Flame (beacons)').toBe(false);
    expect(done(['flame', SIBLING]), 'without Frost (rime blades)').toBe(false);
    expect(explore(new Solver(['flame', 'frost', SIBLING], false), false).maxFacts.has('d04.boss'), 'without Gale').toBe(false);
  });
});

describe('d04 rooms, read one by one', () => {
  const ALLOWED = /^[A-Za-z0-9 .,!?'\-:()/+]+$/;
  const wrap = (text: string): string[] => {
    const lines: string[] = [];
    let cur = '';
    for (const w of text.split(' ')) {
      if (cur !== '' && cur.length + 1 + w.length > 36) {
        lines.push(cur);
        cur = w;
      } else cur = cur === '' ? w : `${cur} ${w}`;
    }
    if (cur !== '') lines.push(cur);
    return lines;
  };

  it('every line of text fits the pixel font: allowed characters, 36 to a line, at most 2 pages a sign', () => {
    const texts: [string, string][] = [];
    for (const [f, list] of ENTS.entries()) for (const e of list) if (e.type === 'sign') texts.push([`${FLOORS[f]!}/${e.id}`, String(e.props.text ?? '')]);
    expect(texts.length, 'things with words').toBe(3);
    for (const [id, steps] of Object.entries(scripts as Record<string, unknown>)) {
      if (id.startsWith('_') || !Array.isArray(steps)) continue;
      for (const st of steps as unknown[][]) if (st[0] === 'say') texts.push([id, String(st[2])]);
    }
    for (const [id, def] of Object.entries(enemies as Record<string, unknown>)) if (!id.startsWith('_')) texts.push([id, String((def as { name: string }).name)]);
    for (const [f, rooms] of ROOMS.entries()) for (const r of rooms) texts.push([`${FLOORS[f]!}/${r.id}`, String(r.props.name ?? '')]);
    for (const [id, text] of texts) {
      expect(text.length, id).toBeGreaterThan(0);
      expect(ALLOWED.test(text), `${id}: "${text}"`).toBe(true);
      const lines = wrap(text);
      for (const l of lines) expect(l.length, `${id}: "${l}"`).toBeLessThanOrEqual(36);
      expect(lines.length, `${id}: ${lines.length} lines`).toBeLessThanOrEqual(6);
    }
    // Room names are shown on the dungeon map: all different, all short.
    const names = ROOMS.flat().map((r) => String(r.props.name));
    expect(new Set(names).size).toBe(names.length);
    expect(names.length).toBe(18);
    for (const n of names) expect(n.length, n).toBeLessThanOrEqual(20);
  });

  it('every thing with words has a picture of its own (a sign entity alone draws nothing)', () => {
    for (const [f, list] of ENTS.entries()) {
      const map = floorMap(f);
      // Layer cells hold palette references: 0 = empty, n = palette[n - 1].
      for (const e of list) if (e.type === 'sign') expect(map.palette[map.layers.objects[e.y * map.width + e.x]! - 1], `${FLOORS[f]!}/${e.id}`).toMatch(/^(dustpipe|pindesk|dusthat)_\d\d$/);
    }
  });

  it('no room is an empty box, and nothing solid or deadly stands in a doorway', () => {
    const PURPOSE = new Set(['chest', 'sign', 'enemy', 'boss', 'switch', 'plate', 'turbine', 'torch', 'mechanism', 'raft', 'rest', 'relic', 'obstacle', 'transition']);
    for (const [f, rooms] of ROOMS.entries()) {
      const map = floorMap(f);
      for (const r of rooms) {
        const inside = ENTS[f]!.filter((e) => covers(r, e.x, e.y) && e.x > r.x && e.y + e.h - 1 > r.y && e.x < r.x + r.w - 1 && e.y < r.y + r.h - 1);
        const kinds = new Set(inside.filter((e) => PURPOSE.has(e.type)).map((e) => e.type));
        expect(kinds.size, `${FLOORS[f]!} ${String(r.props.name)}: ${[...kinds].join(' ')}`).toBeGreaterThanOrEqual(1);
        // Shape: more than bare floor (pillars, pits or furniture).
        let features = inside.filter((e) => e.type !== 'enemy' && e.type !== 'spawn').length;
        for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) if (map.collision[y * map.width + x] !== TERRAIN.floor) features++;
        expect(features, `${FLOORS[f]!} ${String(r.props.name)} features`).toBeGreaterThanOrEqual(2);
      }
      // The two cells inside every opening in a room's wall are free floor
      // (fog banks are gates by design: the one sealing door 3, the Nook's curtain).
      for (const r of rooms) {
        for (let y = r.y; y < r.y + r.h; y++) {
          for (let x = r.x; x < r.x + r.w; x++) {
            const edge = x === r.x || y === r.y || x === r.x + r.w - 1 || y === r.y + r.h - 1;
            if (!edge || map.collision[y * map.width + x] === TERRAIN.solid) continue;
            const dx = x === r.x ? 1 : x === r.x + r.w - 1 ? -1 : 0;
            const dy = dx !== 0 ? 0 : y === r.y ? 1 : -1;
            for (const d of [1, 2]) {
              const cx = x + dx * d;
              const cy = y + dy * d;
              const fog = (e: MapEntity): boolean => e.type === 'obstacle' && e.props.kind === 'fog';
              const here = at(f, cx, cy).filter((e) => SOLID_TYPES.has(e.type) || e.type === 'block' || e.type === 'mechanism' || (e.type === 'obstacle' && !fog(e)) || e.type === 'boss');
              expect(here.map((e) => e.id), `${FLOORS[f]!} ${String(r.props.name)}: doorway ${x},${y} -> ${cx},${cy}`).toEqual([]);
              const k = map.collision[cy * map.width + cx];
              const raft = at(f, cx, cy).some((e) => e.type === 'raft' || e.type === 'patch');
              if (!raft && d === 1) expect(k, `${FLOORS[f]!} ${String(r.props.name)}: floor inside doorway ${x},${y}`).toBe(TERRAIN.floor);
            }
          }
        }
      }
    }
  });

  it('the first room is safe, the spell is taught in a safe room, and the relic lies away from the boss', () => {
    const count = (f: number, name: string, type: string): number => {
      const r = ROOMS[f]!.find((q) => q.props.name === name)!;
      return ENTS[f]!.filter((e) => e.type === type && covers(r, e.x, e.y)).length;
    };
    expect(count(0, 'Storm Door', 'enemy')).toBe(0);
    expect(count(1, 'Anemometer Vault', 'enemy')).toBe(0);
    expect(count(1, 'Anemometer Vault', 'turbine')).toBe(1);
    expect(count(2, 'Eye of the Storm', 'enemy')).toBe(0);
    expect(count(2, 'Eye of the Storm', 'rest')).toBe(1);
    const boss = ent(2, 'd04_boss');
    const relic = ent(2, 'd04_relic');
    expect(Math.hypot(boss.x - relic.x, boss.y - relic.y)).toBeGreaterThanOrEqual(6);
    // Tier 2 creatures: three to seven blows of a Strike of 3.5, damage 1-2, and some of them answer to Gale.
    const defs = Object.entries(enemies as Record<string, unknown>).filter(([id]) => !id.startsWith('_')).map(([, d]) => d as { hp: number; dmg: number; weak?: string[]; armor?: string });
    expect(defs.length).toBeGreaterThanOrEqual(4);
    for (const d of defs) {
      expect(Math.ceil(d.hp / 3.5)).toBeGreaterThanOrEqual(3);
      expect(Math.ceil(d.hp / 3.5)).toBeLessThanOrEqual(7);
      expect(d.dmg).toBeGreaterThanOrEqual(1);
      expect(d.dmg).toBeLessThanOrEqual(2);
    }
    expect(defs.filter((d) => d.weak?.includes('gale') || d.armor === 'gale').length).toBeGreaterThanOrEqual(2);
  });
});
