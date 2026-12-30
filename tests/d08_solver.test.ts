// D08 Fractured Temple: an independent STATIC solver over the built map JSON.
// It never runs the game. Every room is searched for itself, over the exact
// state of its puzzle:
//   (hero cell, echo cell and facing, block, raft, flags that stay,
//    ways kept open, statues whose head is turned)
// (He can turn on the spot, so his own facing is tried at every step and not kept.)
// and the rooms are joined through their doorways and stairs. That is enough
// because nothing in this dungeon waits for a thing in another room (checked
// while loading) and because the echo goes when the hero leaves the room.
// Rules mirror the engine (src/game/echo.ts, bells.ts, stoneguard.ts):
//   * pits and solid cells are never walkable; `current` only with Frost;
//   * plates are pressed by the hero, his echo, a statue on its rail or a block
//     (`blockOnly`: by a block alone; `latch`: they stay down);
//   * a door or patch with a `t.` flag in its condition stays open for good
//     once he stands in it while an echo stands (not one that a stone on its
//     plate holds open); a gate that shuts on the echo
//     puts it out;
//   * a statue is level with the echo if there is one, else with the hero; a
//     bolt or a blow of his turns its head to him for a while;
//   * bells of a set ring in one strike, and it takes both hands;
//   * a plain block is pushed one cell; any block is pulled or shoved by
//     Telekinesis along a clear line; an echo or a statue stops it;
//   * Lightning needs a clear line of at most 6 cells to the coil;
//   * Gale blows the raft he stands on, or the one that carries only the echo
//     (through blades only when Frost has stopped them, whoever is aboard).
//   * The echo can break in any state; the raft it was sent off on comes back.
// Two readings of the rules are used. `loose` gives every doubt to the hero
// (a strike reaches a cell to either side and two cells up, a saw can be run
// past): what cannot be done even so cannot be done. `strict` gives him only
// what is plain: what can be done so can be done by anybody. Traps are looked
// for in every state of the loose reading, with ways out from the strict one.
// Not modelled: creatures as obstacles, falls (a fall puts him back where he
// stood), death, and time. (tests/d08.test.ts plays every room in the engine.)
// Run `npm run build:maps` first (reads public/maps).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseMap, TERRAIN, type GameMap, type MapEntity } from '../src/core/mapFormat';
import { evalCond } from '../src/game/cond';
import { ENEMIES } from '../src/game/data';
import { tabletFoot } from './helpers';

const FLOORS = ['d08_f1', 'd08_f2', 'd08_f3'] as const;
const EARLIER = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation'];
const THIS = 'echo';
const SIBLING = 'blink';
/** Cells a line of Telekinesis or Lightning, a bolt, and a gust reach. */
const REACH = { line: 6, bolt: 6, gust: 4 };
const DX = [0, 1, 0, -1]; // up, right, down, left
const DY = [-1, 0, 1, 0];
const NONE = 255;

const SOLID_TYPES = new Set(['tablet', 'chest', 'sign', 'conduit', 'rest', 'bell']);
const KNOWN_TYPES = new Set([...SOLID_TYPES, 'room', 'spawn', 'enemy', 'boss', 'relic', 'patch', 'plate', 'block', 'door', 'transition', 'mechanism', 'raft', 'stoneguard', 'lesson', 'wayring', 'keepsake']);

interface Way { id: string; cells: number[]; cond: string; terrain: number; /** kept.* bit, or -1 */ kept: number; door: boolean }
interface Portal { cell: number; key: string; /** map:id of the door that belongs to this room, if one stands here */ door: string; stairs: { map: string; spawn: string } | null }
interface Room {
  key: string;
  map: string;
  name: string;
  x0: number; y0: number; W: number; H: number;
  terrain: number[];
  solid: Set<number>;
  ways: Way[];
  keyDoors: { cell: number; key: string; lock: string }[];
  shutters: number[];
  plates: { cell: number; flag: string; blockOnly: boolean; latch: boolean }[];
  bells: { cell: number; set: string; cover: string; hidden: boolean }[];
  sets: string[];
  coils: { cell: number; flag: string }[];
  guards: { x: number; a: number; b: number }[];
  blades: Set<number>;
  block: { cell: number; heavy: boolean } | null;
  raft: number;
  /** Flags that stay once set (coils, bells, latched plates), in bit order. */
  stored: string[];
  keptN: number;
  chests: { key: string; cell: number; item: string; hidden: boolean }[];
  portals: Portal[];
  spawns: Map<string, number>;
  needs: string[];
  boss: 'mini' | 'main' | '';
  /** The cells before the tablet. */
  tablet?: number[];
  relic: number;
  /** Does an echo change anything here? */
  live: boolean;
}

const loadFloor = (id: string): GameMap => {
  const r = parseMap(readFileSync(resolve(import.meta.dirname, '../public/maps', `${id}.json`), 'utf8'));
  if (!r.map) throw new Error(`${id}: ${r.issues.map((i) => i.message).join(' ')}`);
  return r.map;
};
const names = (cond: string): string[] => cond.split(/[,|]/).map((t) => t.trim().replace(/^!/, '')).filter((t) => t !== '');

function buildRoom(map: GameMap, r: MapEntity): Room {
  const [W, H, x0, y0] = [r.w, r.h, r.x, r.y];
  const inside = (e: MapEntity): boolean => e.x >= x0 && e.y >= y0 && e.x < x0 + W && e.y < y0 + H;
  const at = (e: MapEntity): number => (e.y - y0) * W + e.x - x0;
  const area = (e: MapEntity): number[] => Array.from({ length: e.w * e.h }, (_, i) => at(e) + (i % e.w) + Math.floor(i / e.w) * W);
  const str = (e: MapEntity, k: string): string => String(e.props[k] ?? '');
  const room: Room = {
    key: `${map.id}:${r.id}`, map: map.id, name: String(r.props.name), x0, y0, W, H, terrain: [], solid: new Set(), ways: [], keyDoors: [], shutters: [], plates: [], bells: [], sets: [], coils: [], guards: [],
    blades: new Set(), block: null, raft: -1, stored: [], keptN: 0, chests: [], portals: [], spawns: new Map(), needs: [], boss: '', relic: -1, live: false,
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) room.terrain.push(map.collision[(y + y0) * map.width + x + x0]!);
  const store = (f: string): void => { if (!room.stored.includes(f)) room.stored.push(f); };
  const mine = map.entities.filter((e) => e.type !== 'room' && inside(e));
  for (const e of mine) {
    if (!KNOWN_TYPES.has(e.type)) throw new Error(`${map.id}: the solver does not model entity type "${e.type}" (${e.id})`);
    // (The next wave of a fight waits for one of the first, in the same room, that waits for nothing: beating them all is still one thing.)
    const wave = e.type === 'enemy' && mine.some((o) => o.type === 'enemy' && str(o, 'flag') !== '' && str(o, 'flag') === str(e, 'cond') && str(o, 'cond') === '');
    // (A keepsake blocks nothing and opens nothing, whenever it lies there.)
    if (!wave && !['patch', 'door', 'keepsake'].includes(e.type) && str(e, 'cond') !== '') throw new Error(`${map.id}: cond on ${e.type} ${e.id} is not modelled`);
    if (e.props.hidden === true && !['bell', 'chest'].includes(e.type)) throw new Error(`${map.id}: hidden ${e.type} ${e.id} is not modelled`);
    if (e.props.stays === true || Number(e.props.timer ?? 0) > 0) throw new Error(`${map.id}: ${e.id} is not modelled`);
    if (SOLID_TYPES.has(e.type) && e.props.hidden !== true) room.solid.add(at(e));
    switch (e.type) {
      case 'patch': room.ways.push({ id: e.id, cells: area(e), cond: str(e, 'cond'), terrain: Number(e.props.terrain ?? 0), kept: -1, door: false }); break;
      case 'door':
        if (str(e, 'lock') === 'cond') room.ways.push({ id: e.id, cells: [at(e)], cond: str(e, 'cond'), terrain: TERRAIN.floor, kept: -1, door: true });
        else if (str(e, 'lock') === 'shutter') room.shutters.push(at(e));
        else room.keyDoors.push({ cell: at(e), key: `${map.id}:${e.id}`, lock: str(e, 'lock') || 'key' });
        break;
      case 'plate':
        room.plates.push({ cell: at(e), flag: str(e, 'flag'), blockOnly: e.props.blockOnly === true, latch: e.props.latch === true });
        if (e.props.latch === true) store(str(e, 'flag'));
        break;
      case 'bell':
        // (The bell of the gateway hangs in the wall, alone, and opens nothing in here.)
        if (e.id === 'gate_bell' && room.terrain[at(e)] === TERRAIN.solid) break;
        room.bells.push({ cell: at(e), set: str(e, 'set'), cover: str(e, 'cover'), hidden: e.props.hidden === true });
        store(str(e, 'set'));
        if (!room.sets.includes(str(e, 'set'))) room.sets.push(str(e, 'set'));
        break;
      case 'conduit': room.coils.push({ cell: at(e), flag: str(e, 'flag') }); store(str(e, 'flag')); break;
      case 'stoneguard':
        if (e.w !== 1) throw new Error(`${map.id}: ${e.id}: only upright rails are modelled`);
        room.guards.push({ x: e.x - x0, a: e.y - y0, b: e.y - y0 + e.h - 1 });
        for (const c of area(e)) if (room.terrain[c] !== TERRAIN.pit) throw new Error(`${map.id}: ${e.id}: somebody could walk on its rail`);
        break;
      case 'mechanism': for (const c of area(e)) room.blades.add(c); break;
      case 'block':
        if (room.block) throw new Error(`${map.id}: one block to a room`);
        room.block = { cell: at(e), heavy: e.props.heavy === true };
        break;
      case 'raft': room.raft = at(e); break;
      case 'chest': room.chests.push({ key: `${map.id}:chest:${e.id}`, cell: at(e), item: str(e, 'item'), hidden: e.props.hidden === true }); break;
      case 'transition':
        if (str(e, 'cond') !== '') throw new Error(`${map.id}: conditional ${e.id}`);
        room.portals.push({ cell: at(e), key: `${map.id}:${e.id}`, door: '', stairs: { map: str(e, 'targetMap'), spawn: str(e, 'targetSpawn') } });
        break;
      case 'spawn': room.spawns.set(e.id, at(e)); break;
      case 'enemy': {
        const def = ENEMIES[str(e, 'kind')];
        if (!def) throw new Error(`${map.id}: unknown enemy kind ${str(e, 'kind')}`);
        // (A shield can be got round without Echo: let its bearer lunge past.)
        if (def.armor) room.needs.push(def.armor);
        if (def.ghost) room.needs.push('revelation');
        break;
      }
      case 'boss': room.boss = str(e, 'dungeon') !== '' ? 'main' : str(e, 'flag') === 'd08.miniboss' ? 'mini' : ''; break;
      case 'tablet':
        if (str(e, 'spell') !== THIS || str(e, 'flag') !== 'd08.miniboss') throw new Error(`${map.id}: ${e.id} is not modelled`);
        for (const c of area(e)) room.solid.add(c);
        room.tablet = tabletFoot(e).map(([x, y]) => (y - y0) * W + (x - x0));
        break;
      case 'relic': room.relic = at(e); break;
      default:
    }
  }
  // Doorways: gaps in the ring of walls.
  for (let c = 0; c < W * H; c++) {
    const [x, y] = [c % W, Math.floor(c / W)];
    if ((x > 0 && y > 0 && x < W - 1 && y < H - 1) || room.terrain[c] === TERRAIN.solid || room.portals.some((p) => p.cell === c)) continue;
    const door = mine.find((e) => e.type === 'door' && at(e) === c);
    room.portals.push({ cell: c, key: `${map.id}:${x + x0},${y + y0}`, door: door ? `${map.id}:${door.id}` : '', stairs: null });
  }
  // Which ways are kept: neighbouring patches with one condition are one bridge.
  const known = new Set([...room.stored, ...room.plates.map((p) => p.flag)]);
  for (const w of room.ways) {
    for (const f of names(w.cond)) if (!known.has(f)) throw new Error(`${map.id}: ${w.id} waits for ${f}, which is not in its own room`);
    if (!names(w.cond).some((f) => f.startsWith('t.')) || w.kept >= 0) continue;
    const all = [w];
    for (const o of all) for (const b of room.ways) {
      if (all.includes(b) || b.door || o.door || b.cond !== o.cond) continue;
      if (b.cells.some((i) => o.cells.some((j) => i - j === 1 || j - i === 1 || Math.abs(i - j) === W))) all.push(b);
    }
    for (const b of all) b.kept = room.keptN;
    room.keptN++;
  }
  for (const b of room.bells) for (const f of names(b.cover)) if (!known.has(f)) throw new Error(`${map.id}: a hood waits for ${f}`);
  room.live = room.plates.length + room.bells.length + room.guards.length > 0 || room.raft >= 0;
  return room;
}

const ROOMS = new Map<string, Room>();
for (const f of FLOORS) {
  const m = loadFloor(f);
  for (const r of m.entities.filter((e) => e.type === 'room')) ROOMS.set(`${f}:${r.id}`, buildRoom(m, r));
}
const roomNamed = (name: string): Room => {
  const r = [...ROOMS.values()].find((o) => o.name === name);
  if (!r) throw new Error(`no room called ${name}`);
  return r;
};
/** Where a doorway leads: the room on the other side and its own doorway cell. */
function beyond(r: Room, p: Portal): { room: Room; cell: number } | null {
  if (p.stairs) {
    const to = [...ROOMS.values()].find((o) => o.map === p.stairs!.map && o.spawns.has(p.stairs!.spawn));
    return to ? { room: to, cell: to.spawns.get(p.stairs.spawn)! } : null;
  }
  const [x, y] = [p.cell % r.W, Math.floor(p.cell / r.W)];
  const [dx, dy] = y === 0 ? [0, -1] : y === r.H - 1 ? [0, 1] : x === 0 ? [-1, 0] : [1, 0];
  const [gx, gy] = [r.x0 + x + dx, r.y0 + y + dy];
  const to = [...ROOMS.values()].find((o) => o.map === r.map && gx >= o.x0 && gy >= o.y0 && gx < o.x0 + o.W && gy < o.y0 + o.H);
  if (!to) throw new Error(`${p.key} leads into the rock`);
  return { room: to, cell: (gy - to.y0) * to.W + gx - to.x0 };
}

// -------------------------------------------------------------- one room
interface State { h: number; e: number; ef: number; /** where the raft lay when he left the echo on it */ er: number; b: number; r: number; st: number; k: number; tu: number }
interface Opts { spells: Set<string>; /** key and boss doors that stand open */ open: Set<string> | 'all'; loose: boolean }
interface Result { facts: Set<string>; portals: Set<number>; count: number; stuck: string[]; lost: string[]; shutOut: string[] }

const memo = new Map<string, Result>();
/** Can this spell do anything in this room? (Only so that no room is searched twice for nothing.) */
function matters(R: Room, spell: string): boolean {
  if (R.needs.includes(spell)) return true;
  switch (spell) {
    case 'flame': return false;
    case 'frost': return R.blades.size > 0 || R.terrain.includes(TERRAIN.current) || R.ways.some((w) => w.terrain === TERRAIN.current);
    case 'telekinesis': return R.block !== null;
    case 'gale': return R.raft >= 0;
    case 'lightning': return R.coils.length > 0;
    case 'revelation': return R.bells.some((b) => b.hidden) || R.chests.some((c) => c.hidden);
    default: return true;
  }
}
/**
 * Every state of a room, entered through `ins` (cells). With `home`: is there a way from every one of them to that
 * cell, and to everything else that can be had here at all?
 */
function explore(R: Room, ins: number[], o: Opts, home = -1): Result {
  const memoKey = [R.key, ins.join(','), [...o.spells].filter((s) => matters(R, s)).sort().join(','), o.open === 'all' ? 'all' : R.keyDoors.filter((d) => (o.open as Set<string>).has(d.key)).map((d) => d.key).join(','), o.loose, home].join('|');
  const old = memo.get(memoKey);
  if (old) return old;
  const { W, H } = R;
  const N = W * H;
  const sp = o.spells;
  const echo = sp.has(THIS) && R.live;
  const flagOf = (st: number, held: Set<string>): ((n: string) => boolean) => (n) => held.has(n) || (R.stored.includes(n) && (st & (1 << R.stored.indexOf(n))) !== 0);
  const evalWith = (cond: string, st: number, held: Set<string>): boolean => evalCond(cond, { flag: flagOf(st, held), value: () => 0, has: () => false, quest: () => '' });
  const guardsAt = (s: State): number[] => R.guards.map((g, i) => {
    const w = s.e === NONE || (s.tu & (1 << i)) !== 0 ? s.h : s.e;
    return Math.max(g.a, Math.min(g.b, Math.floor(w / W))) * W + g.x;
  });
  /** What the plates hold up right now. */
  const heldBy = (s: State, gs: number[]): Set<string> => {
    const out = new Set<string>();
    for (const p of R.plates) if (s.b === p.cell || (!p.blockOnly && (s.h === p.cell || s.e === p.cell || gs.includes(p.cell)))) out.add(p.flag);
    return out;
  };
  /** Held open by the stone alone: its doing, not that of an echo, and nothing is kept. */
  const byStone = (w: Way, b: number): boolean => !w.cond.includes('!') && w.cond.split('|').some((alt) => names(alt).every((f) => R.plates.some((p) => p.flag === f && p.cell === b)));
  interface View { gs: number[]; held: Set<string>; terr: (c: number) => number; shut: (c: number) => boolean; taken: (c: number) => boolean }
  const view = (s: State): View => {
    const gs = guardsAt(s);
    const held = heldBy(s, gs);
    const openWay = new Map<Way, boolean>();
    const on = (w: Way): boolean => {
      let v = openWay.get(w);
      if (v === undefined) openWay.set(w, (v = (w.kept >= 0 && (s.k & (1 << w.kept)) !== 0) || evalWith(w.cond, s.st, held)));
      return v;
    };
    const terr = (c: number): number => {
      if (c === s.r) return TERRAIN.floor;
      for (const w of R.ways) if (!w.door && w.cells.includes(c) && on(w)) return w.terrain;
      return R.terrain[c]!;
    };
    const shut = (c: number): boolean => R.ways.some((w) => w.door && w.cells[0] === c && !on(w)) || R.keyDoors.some((d) => d.cell === c && o.open !== 'all' && !o.open.has(d.key)) || (R.shutters.includes(c) && !R.needs.every((n) => sp.has(n)));
    const taken = (c: number): boolean => R.solid.has(c) || c === s.b || gs.includes(c) || shut(c);
    return { gs, held, terr, shut, taken };
  };
  const dropped = (s: State): State => ({ ...s, e: NONE, ef: 0, er: NONE, tu: 0, r: s.er !== NONE && s.h !== s.r ? s.er : s.r });
  /** Let everything come to rest: latches, kept ways, an echo with nothing under it or a gate upon it. */
  const settle = (s0: State): State => {
    let s = s0;
    for (let i = 0; i < 6; i++) {
      const v = view(s);
      let { st, k } = s;
      for (const f of v.held) if (R.stored.includes(f)) st |= 1 << R.stored.indexOf(f);
      if (s.e !== NONE) for (const w of R.ways) if (w.kept >= 0 && w.cells.includes(s.h) && !byStone(w, s.b) && evalWith(w.cond, st, v.held)) k |= 1 << w.kept;
      let n: State = st === s.st && k === s.k ? s : { ...s, st, k };
      if (n.e !== NONE) {
        const w = view(n);
        const t = w.terr(n.e);
        if (w.shut(n.e) || (t !== TERRAIN.floor && t !== TERRAIN.shallow && t !== TERRAIN.ice)) n = dropped(n);
      }
      if (n === s) break;
      s = n;
    }
    return s;
  };
  const RADIX = [N, 256, 4, 256, 256, 256, 1 << R.stored.length, 1 << R.keptN, 1 << R.guards.length];
  if (RADIX.reduce((a, b) => a * b, 1) > Number.MAX_SAFE_INTEGER) throw new Error(`${R.key}: too many kinds of state`);
  const pack = (s: State): number => [s.h, s.e, s.ef, s.er, s.b, s.r, s.st, s.k, s.tu].reduce((acc, v, i) => acc * RADIX[i]! + v, 0);

  const step = (c: number, d: number): number => {
    const x = (c % W) + DX[d]!;
    const y = Math.floor(c / W) + DY[d]!;
    return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x;
  };
  const facts = new Set<string>();
  const portals = new Set<number>();
  /** Cells one strike touches. */
  const struck = (c: number, d: number, loose: boolean): Set<number> => {
    const out = new Set<number>();
    const q = step(c, d);
    if (q < 0) return out;
    out.add(q);
    if (loose) for (const s of [(d + 1) % 4, (d + 3) % 4]) { out.add(step(q, s)); if (d === 0 && step(q, 0) >= 0) { out.add(step(q, 0)); out.add(step(step(q, 0), s)); } }
    return out;
  };
  type Edge = [State, boolean];
  const expand = (s: State): Edge[] => {
    const v = view(s);
    const out: Edge[] = [];
    const go = (n: State, plain = true): void => { out.push([settle(n), plain]); };
    const walkable = (c: number): 0 | 1 | 2 => {
      if (c < 0 || v.taken(c)) return 0;
      const t = v.terr(c);
      if (t === TERRAIN.current) return sp.has('frost') ? 1 : 0;
      if (t !== TERRAIN.floor && t !== TERRAIN.shallow && t !== TERRAIN.ice) return 0;
      // (A saw can be run past, with luck or a wound.)
      return R.blades.has(c) && c !== s.r && !sp.has('frost') ? 2 : 1;
    };
    // Walk and turn.
    for (let d = 0; d < 4; d++) {
      const n = step(s.h, d);
      const w = walkable(n);
      if (w === 1) go({ ...s, h: n });
      else if (w === 2) go({ ...s, h: n }, false);
      if (n >= 0 && n === s.b && !R.block!.heavy) {
        const b = step(n, d);
        const t = b < 0 ? TERRAIN.solid : v.terr(b);
        if ((t === TERRAIN.floor || t === TERRAIN.ice) && !v.taken(b) && b !== s.e) go({ ...s, b });
      }
    }
    if (s.tu !== 0) go({ ...s, tu: 0 });
    for (let face = 0; face < 4; face++) act(s, v, face, go);
    // His echo can break at any moment (a blade, a creature): that is nothing he can count on, and nowhere may it be a trap.
    if (s.e !== NONE) go(dropped(s), false);
    // Leave, and come back: as it is, or with the whole floor made anew.
    if (R.portals.some((p) => p.cell === s.h)) {
      const away = dropped({ ...s, h: s.h });
      const temp = R.stored.reduce((acc, f, i) => (f.startsWith('t.') ? acc | (1 << i) : acc), 0);
      for (const h of new Set([...ins, s.h])) for (const fresh of [false, true]) {
        const back: State = fresh ? { ...away, h, st: s.st & ~temp, b: R.block?.cell ?? NONE, r: R.raft < 0 ? NONE : R.raft } : { ...away, h };
        if (!view(back).shut(h)) go(back, h === home || ins.includes(h));
      }
    }
    return out;
  };
  /** What he can do on the spot, looking one way. */
  const act = (s: State, v: View, face: number, go: (n: State, plain?: boolean) => void): void => {
    const ray = (reach: number): number[] => {
      const cells: number[] = [];
      for (let k = 0, c = s.h; k < reach; k++) {
        c = step(c, face);
        if (c < 0 || v.terr(c) === TERRAIN.solid) break;
        cells.push(c);
        if (v.taken(c)) break;
      }
      return cells;
    };
    // Cast.
    if (echo && [TERRAIN.floor, TERRAIN.shallow, TERRAIN.ice].some((t) => t === v.terr(s.h))) {
      const d = dropped(s);
      go({ ...d, e: s.h, ef: R.sets.length > 0 ? face : 0, er: s.h === d.r ? d.r : NONE });
    }
    // A bolt at a statue.
    if (s.e !== NONE) for (const c of ray(REACH.bolt)) v.gs.forEach((q, i) => { if (q === c && (s.tu & (1 << i)) === 0) go({ ...s, tu: s.tu | (1 << i) }); });
    // Strike: his hand and that of the echo.
    for (const set of R.sets) {
      const bit = 1 << R.stored.indexOf(set);
      if ((s.st & bit) !== 0 || s.e === NONE) continue;
      const mine = R.bells.filter((b) => b.set === set);
      if (mine.some((b) => (b.hidden && !sp.has('revelation')) || (b.cover !== '' && !evalWith(b.cover, s.st, v.held)))) continue;
      const rings = (loose: boolean): boolean => {
        const his = struck(s.h, face, loose);
        const its = struck(s.e, s.ef, loose);
        return mine.every((b) => his.has(b.cell) || its.has(b.cell)) && mine.some((b) => his.has(b.cell)) && mine.some((b) => its.has(b.cell));
      };
      if (rings(false)) go({ ...s, st: s.st | bit });
      else if (o.loose && rings(true)) go({ ...s, st: s.st | bit }, false);
    }
    // Lightning.
    if (sp.has('lightning')) for (const c of ray(REACH.line)) for (const q of R.coils) if (q.cell === c) go({ ...s, st: s.st | (1 << R.stored.indexOf(q.flag)) });
    // Telekinesis.
    const line = s.b !== NONE && sp.has('telekinesis') ? ray(REACH.line) : [];
    const n = line.indexOf(s.b) + 1;
    if (n > 0) {
      const slide = (d: number, cells: number): void => {
        let rest = s.b;
        for (let i = 0, c = s.b; i < cells; i++) {
          c = step(c, d);
          if (c < 0 || v.terr(c) === TERRAIN.solid || c === s.h || c === s.e || v.taken(c)) break;
          if (v.terr(c) === TERRAIN.floor || v.terr(c) === TERRAIN.ice) rest = c;
        }
        if (rest !== s.b) go({ ...s, b: rest });
      };
      if (n === 1) slide(face, 6);
      else {
        slide((face + 2) % 4, n - 1);
        if (n > 2) slide((face + 2) % 4, n - 2);
      }
    }
    // Gale on the raft.
    if (s.r !== NONE && sp.has('gale') && (s.h === s.r || (s.e === s.r && ray(REACH.gust).includes(s.r)))) {
      let q = s.r;
      let bladed = false;
      for (let c = step(q, face); c >= 0 && R.terrain[c] === TERRAIN.pit; c = step(c, face)) { q = c; bladed ||= R.blades.has(c); }
      const aboard = s.h === s.r;
      if (q !== s.r) go({ ...s, r: q, h: aboard ? q : s.h, e: s.e === s.r ? q : s.e }, !(bladed && !sp.has('frost')));
    }
    // Blink.
    if (sp.has(SIBLING)) {
      let k = s.k;
      for (let i = 0, c = s.h; i < 3; i++) {
        c = step(c, face);
        if (c < 0 || v.terr(c) === TERRAIN.solid || v.shut(c)) break;
        if (s.e !== NONE) for (const w of R.ways) if (w.kept >= 0 && w.cells.includes(c) && !byStone(w, s.b) && evalWith(w.cond, s.st, v.held)) k |= 1 << w.kept;
        const t = v.terr(c);
        if (!v.taken(c) && (t === TERRAIN.floor || t === TERRAIN.shallow || t === TERRAIN.ice)) go({ ...s, h: c, k });
      }
    }
  };

  const seen = new Map<number, number>();
  const list: State[] = [];
  const back: number[][] = [];
  const push = (s: State): number => {
    const key = pack(s);
    let i = seen.get(key);
    if (i === undefined) {
      seen.set(key, (i = list.push(s) - 1));
      back.push([]);
    }
    return i;
  };
  for (const h of ins) {
    const s: State = { h, e: NONE, ef: 0, er: NONE, b: R.block?.cell ?? NONE, r: R.raft < 0 ? NONE : R.raft, st: 0, k: 0, tu: 0 };
    if (!view(s).shut(h)) push(settle(s));
  }
  const has = new Map<string, number[]>();
  const shutOut: string[] = [];
  const say = (s: State): string => `${R.name}: hero ${s.h % W - 1},${Math.floor(s.h / W) - 1} echo ${s.e === NONE ? '-' : `${s.e % W - 1},${Math.floor(s.e / W) - 1} ${'nesw'[s.ef]}`} block ${s.b === NONE ? '-' : `${s.b % W - 1},${Math.floor(s.b / W) - 1}`} raft ${s.r === NONE ? '-' : s.r % W - 1} flags ${s.st.toString(2)} kept ${s.k.toString(2)}`;
  for (let i = 0; i < list.length; i++) {
    const s = list[i]!;
    const mark = (f: string): void => {
      facts.add(f);
      const l = has.get(f);
      if (l) l.push(i);
      else has.set(f, [i]);
    };
    for (const p of R.portals) if (p.cell === s.h) {
      mark(`way:${p.key}`);
      portals.add(p.cell);
      if (view(dropped(s)).shut(s.h) && shutOut.length < 5) shutOut.push(say(s));
    }
    for (let d = 0; d < 4; d++) {
      const c = step(s.h, d);
      for (const q of R.chests) if (q.cell === c && (!q.hidden || sp.has('revelation'))) mark(q.key);
      for (const q of R.keyDoors) if (q.cell === c) mark(`${q.lock}door:${q.key}`);
    }
    if (R.boss === 'mini') mark('miniboss');
    if (R.tablet?.includes(s.h)) mark('tablet');
    if (R.boss === 'main') mark('boss_room');
    if (R.relic >= 0 && sp.has(THIS) && Math.abs((s.h % W) - (R.relic % W)) + Math.abs(Math.floor(s.h / W) - Math.floor(R.relic / W)) <= 1) mark('relic');
    for (const [n, plain] of expand(s)) {
      if (!plain && !o.loose) continue;
      const j = push(n);
      if (plain) back[j]!.push(i);
    }
    if (list.length > 3_000_000) throw new Error(`${R.key}: state space too large`);
  }
  const stuck: string[] = [];
  const lost: string[] = [];
  if (home >= 0) {
    const closure = (from: number[]): Uint8Array => {
      const ok = new Uint8Array(list.length);
      const q = [...from];
      for (const i of q) ok[i] = 1;
      while (q.length > 0) for (const p of back[q.pop()!]!) if (!ok[p]) { ok[p] = 1; q.push(p); }
      return ok;
    };
    const out = closure(list.flatMap((s, i) => (s.h === home ? [i] : [])));
    list.forEach((s, i) => { if (!out[i]) stuck.push(say(s)); });
    for (const [f, where] of has) {
      const ok = closure(where);
      const miss = list.findIndex((_, i) => !ok[i]);
      if (miss >= 0) lost.push(`${f} from ${say(list[miss]!)}`);
    }
  }
  const res = { facts, portals, count: list.length, stuck, lost, shutOut };
  memo.set(memoKey, res);
  return res;
}

// ---------------------------------------------------------- whole dungeon
interface Reach { facts: Set<string>; ins: Map<string, number[]>; /** First doorway of each room: the way back. */ home: Map<string, number>; echo: boolean }
/** Everything reachable with a FIXED set of open key doors. With `acquire` the tablet in the Choirmaster's room gives Echo. */
function reach(spells: Set<string>, open: Set<string>, acquire: boolean, loose: boolean): Reach {
  const first = [...ROOMS.values()].find((r) => r.spawns.has('entrance'))!;
  const ins = new Map<string, number[]>([[first.key, [first.spawns.get('entrance')!]]]);
  const home = new Map<string, number>([[first.key, first.portals.find((p) => p.stairs?.map === 'overworld')!.cell]]);
  let echo = spells.has(THIS);
  let facts = new Set<string>();
  for (let grew = true; grew; ) {
    grew = false;
    facts = new Set<string>();
    for (const [key, cells] of [...ins]) {
      const R = ROOMS.get(key)!;
      const r = explore(R, cells, { spells: echo ? new Set([...spells, THIS]) : spells, open, loose });
      for (const f of r.facts) facts.add(f);
      if (acquire && !echo && r.facts.has('miniboss') && r.facts.has('tablet')) echo = grew = true;
      for (const p of R.portals) {
        if (!r.portals.has(p.cell)) continue;
        const to = beyond(R, p);
        if (!to) { facts.add('left_and_returned'); continue; }
        // (A door on the far side that belongs to the other room and is shut: no way in from here.)
        const lock = to.room.keyDoors.find((d) => d.cell === to.cell);
        if (lock && !open.has(lock.key)) { facts.add(`${lock.lock}door:${lock.key}`); continue; }
        const now = ins.get(to.room.key) ?? [];
        if (now.includes(to.cell)) continue;
        ins.set(to.room.key, [...now, to.cell].sort((a, b) => a - b));
        if (!home.has(to.room.key)) home.set(to.room.key, p.stairs ? (to.room.portals.find((q) => q.stairs?.map === R.map)?.cell ?? -1) : to.cell);
        grew = true;
      }
    }
  }
  return { facts, ins, home, echo };
}

const allDoors = (lock: string): string[] => [...ROOMS.values()].flatMap((r) => r.keyDoors.filter((d) => d.lock === lock).map((d) => d.key));
const allChests = (): { key: string; item: string }[] => [...ROOMS.values()].flatMap((r) => r.chests);
const chestOf = (item: string): string => allChests().find((c) => c.item === item)!.key;
const keyChests = (): string[] => allChests().filter((c) => c.item === 'key').map((c) => c.key);

/** `reach` with the boss door opened as soon as the gateway key can be taken. */
function reachAll(spells: Set<string>, open: Set<string>, acquire: boolean, loose = false): Reach {
  const r = reach(spells, open, acquire, loose);
  return r.facts.has(chestOf('bosskey')) ? reach(spells, new Set([...open, ...allDoors('boss')]), acquire, loose) : r;
}

interface Proof { sets: number; deadEnds: string[]; choices: number; final: Reach }
/** Try EVERY order of opening key doors; a dead end is a door set with doors left and no usable key. */
function everyOrder(spells: Set<string>, acquire: boolean, loose = false): Proof {
  const doors = allDoors('key');
  const done = new Set<string>();
  const deadEnds: string[] = [];
  let choices = 0;
  let final: Reach | null = null;
  const visit = (open: Set<string>): void => {
    const key = [...open].sort().join(' ');
    if (done.has(key)) return;
    done.add(key);
    const r = reachAll(spells, open, acquire, loose);
    if (open.size === doors.length) {
      final = r;
      return;
    }
    const held = keyChests().filter((k) => r.facts.has(k)).length - open.size;
    const next = doors.filter((d) => !open.has(d) && r.facts.has(`keydoor:${d}`));
    choices = Math.max(choices, next.length);
    if (held <= 0 || next.length === 0) {
      deadEnds.push(`open [${key}] keys in hand ${held}, doors in reach [${next.join(' ')}]`);
      return;
    }
    for (const d of next) visit(new Set([...open, d]));
  };
  visit(new Set());
  return { sets: done.size, deadEnds, choices, final: final! };
}
/** One play-through that opens whatever can be opened. */
function greedy(spells: Set<string>, acquire: boolean, loose = false): { facts: Set<string>; open: Set<string>; floors: Set<string> } {
  const open = new Set<string>();
  for (;;) {
    const r = reachAll(spells, open, acquire, loose);
    const held = keyChests().filter((k) => r.facts.has(k)).length - open.size;
    const d = allDoors('key').find((x) => !open.has(x) && r.facts.has(`keydoor:${x}`));
    if (held <= 0 || !d) return { facts: r.facts, open, floors: new Set([...r.ins.keys()].map((k) => k.split(':')[0]!)) };
    open.add(d);
  }
}

const set = (...s: string[]): Set<string> => new Set(s);
const without = (id: string): Set<string> => new Set(EARLIER.filter((s) => s !== id));
const ALL = set(...EARLIER, THIS);
const SLOW = 240000;

describe('D08 static solver', () => {
  it('finds the expected inventory of locks and treasure', () => {
    expect(ROOMS.size).toBe(27);
    expect(allDoors('key').length).toBe(6);
    expect(keyChests().length).toBe(6);
    expect(allDoors('boss').length).toBe(1);
    for (const item of ['bosskey', 'map', 'compass', 'fragment', 'ring:protection']) expect(allChests().filter((c) => c.item === item).length, item).toBe(1);
    expect([...ROOMS.values()].filter((r) => r.boss === 'mini').map((r) => r.key)).toEqual(['d08_f1:r2_0']);
    expect([...ROOMS.values()].filter((r) => r.tablet).map((r) => r.key)).toEqual(['d08_f1:r2_0']);
    expect([...ROOMS.values()].filter((r) => r.boss === 'main').map((r) => r.key)).toEqual(['d08_f3:r3_1']);
    // Five sets of bells, four watching statues, and every one of them in a room of its own kind.
    expect([...ROOMS.values()].flatMap((r) => r.sets).length).toBe(5);
    expect([...ROOMS.values()].flatMap((r) => r.guards).length).toBe(5);
  });

  it('(a) the Choirmaster is reached without Echo, without Blink; nothing past the first floor opens without Echo', () => {
    for (const spells of [set(...EARLIER), set(...EARLIER, SIBLING)]) {
      const r = greedy(spells, false, true);
      expect(r.facts.has('miniboss')).toBe(true);
      expect(r.facts.has('tablet')).toBe(true);
      expect(r.floors).toEqual(new Set(['d08_f1']));
      expect(r.open.size).toBe(2);
      for (const f of [chestOf('bosskey'), 'boss_room', 'relic']) expect(r.facts.has(f), f).toBe(false);
    }
    // And in the plain reading too: no trick is needed to get there.
    expect(greedy(set(...EARLIER), false).facts.has('miniboss')).toBe(true);
    // With no spells at all it is NOT reachable: the earlier spells are needed on the way.
    expect(greedy(set(), false, true).facts.has('miniboss')).toBe(false);
  }, SLOW);

  it('(b)+(c) the keys work out in every order, and strictly one after the other; no Blink needed', () => {
    for (const loose of [false, true]) {
      const p = everyOrder(set(...EARLIER), true, loose);
      expect(p.deadEnds).toEqual([]);
      // Seven door sets for six doors: at any time exactly one locked door can be reached.
      expect(p.sets).toBe(7);
      expect(p.choices).toBe(1);
      for (const f of ['miniboss', chestOf('bosskey'), 'bossdoor:d08_f3:r2_2_door_e', 'boss_room', 'relic', 'left_and_returned']) expect(p.final.facts.has(f), f).toBe(true);
      expect(p.final.ins.size, 'every room is entered').toBe(27);
    }
  }, SLOW);

  it('(d) every chest can be opened, and Blink changes nothing about it', () => {
    const p = everyOrder(set(...EARLIER), true);
    for (const c of allChests()) expect(p.final.facts.has(c.key), c.key).toBe(true);
    const q = everyOrder(set(...EARLIER, SIBLING), true, true);
    expect(q.deadEnds).toEqual([]);
    expect(q.sets).toBe(7);
    for (const c of allChests()) expect(q.final.facts.has(c.key), c.key).toBe(true);
  }, SLOW);

  // Room by room: what is won there, whether it takes Echo even with every trick and Blink, and the earlier spell it goes with.
  const TABLE: [name: string, goal: string, blinkAlone: boolean, partner: string][] = [
    ['Hall of Answers', 'way:d08_f1:15,9', false, ''],
    ['The One Across', 'd08_f2:chest:f2_key_a', false, ''],
    ['Two Bells', 'way:d08_f2:19,13', false, ''],
    ['Hold and Ring', 'd08_f2:chest:f2_key_b', false, ''],
    // (A strong echo gets through the running blades: that is the loose reading. For a weak one Frost has to stop them.)
    ['The Ferry', 'way:d08_f2:35,17', false, 'gale+frost'],
    ['Two Minds', 'd08_f2:chest:f2_fragment', false, ''],
    ['The Counterweight', 'd08_f3:chest:f3_key_a', true, 'telekinesis'],
    ['The Bearer', 'way:d08_f3:19,13', false, 'lightning'],
    ['Under the Blade', 'd08_f3:chest:f3_key_b', false, 'frost'],
    ['The Last Choir', 'd08_f3:chest:f3_bosskey', false, ''],
    ['The Silent Room', 'd08_f3:chest:f3_ring', false, 'revelation'],
  ];
  it.each(TABLE)('%s: solved with Echo, not without', (name, goal, blinkAlone, partner) => {
    const R = roomNamed(name);
    const home = everyOrder(set(...EARLIER), true).final.home.get(R.key)!;
    const won = (spells: Set<string>, loose: boolean): boolean => explore(R, [home], { spells, open: 'all', loose }).facts.has(goal);
    expect(won(ALL, false), 'with Echo, plainly').toBe(true);
    expect(won(set(...EARLIER), true), 'without Echo').toBe(false);
    expect(won(set(...EARLIER, SIBLING), true), 'Blink in its place').toBe(blinkAlone);
    if (partner !== '') {
      const with_ = partner.split('+');
      for (const p of with_) expect(won(new Set([...ALL].filter((s) => s !== p)), false), `without ${p}`).toBe(false);
      // Nothing but these.
      expect(won(set(THIS, ...with_), false), `${partner} and Echo alone`).toBe(true);
      if (name === 'The Ferry') expect([won(set(THIS, 'gale'), true), won(set(...EARLIER.filter((s) => s !== 'gale'), THIS), true)], 'a strong echo; and no wind').toEqual([true, false]);
    } else expect(won(set(THIS), false), 'Echo alone').toBe(true);
  }, SLOW);

  it('earlier spells are really used: each one gates something', () => {
    const report: Record<string, { relic: boolean; missing: string[] }> = {};
    for (const s of EARLIER) {
      const r = greedy(without(s), true);
      report[s] = { relic: r.facts.has('relic'), missing: allChests().filter((c) => !r.facts.has(c.key)).map((c) => c.key.replace(/^.*:/, '')) };
    }
    for (const s of ['frost', 'telekinesis', 'lightning']) expect(report[s]!.relic, `relic without ${s}`).toBe(false);
    expect(report.gale).toEqual({ relic: true, missing: ['f2_fragment'] });
    expect(report.revelation).toEqual({ relic: true, missing: ['f3_ring'] });
    expect(report.flame).toEqual({ relic: true, missing: [] });
  }, SLOW);

  it.each([['with Echo', [...EARLIER, THIS]], ['with Echo and Blink', [...EARLIER, THIS, SIBLING]], ['before Echo', EARLIER]])('(e) no traps, %s: from every state of every room the way back stays open, and so does everything it holds', (_, spells) => {
    const p = everyOrder(set(...EARLIER), true).final;
    let count = 0;
    for (const [key, ins] of p.ins) {
      const R = ROOMS.get(key)!;
      // (Floors 2 and 3 are only ever seen with Echo.)
      if (!spells.includes(THIS) && R.map !== 'd08_f1') continue;
      const r = explore(R, ins, { spells: new Set(spells), open: 'all', loose: true }, p.home.get(key)!);
      count += r.count;
      expect(r.stuck.slice(0, 3), `${R.name}: no way out (${r.stuck.length})`).toEqual([]);
      expect(r.lost.slice(0, 3), `${R.name}: something can be lost for good`).toEqual([]);
      expect(r.shutOut, `${R.name}: a door shuts behind him`).toEqual([]);
    }
    expect(count).toBeGreaterThan(spells.includes(THIS) ? 50000 : 1000);
    console.log(`[d08 solver] ${_}: ${count} states`);
  }, SLOW);
});
