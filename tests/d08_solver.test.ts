// D08 Fractured Temple: an independent STATIC solver over the built map JSON.
// It never runs the game. It searches the exact puzzle state of each floor:
//   (player cell, rift phase, "standing on ice carried across a shift",
//    position of the floor's block, latched / conduit flags, opened doors,
//    whether Rift is known)
// and links the floors through their stairs. Rules mirror the engine:
//   * pits, lava and solid cells are never walkable; `current` only with Frost
//     (the frozen cell stays ice through a shift for a few steps);
//   * `patch` entities change terrain while their condition holds;
//   * chests, signs, conduits, rest points, closed doors and blocks are solid;
//   * Rift fizzles when the caster would stand in something solid or over a
//     pit (unless standing on ice);
//   * a plain block is pushed one cell onto floor; any block is pulled /
//     shoved by Telekinesis along a clear line (floats over gaps, rests on
//     floor); heavy blocks move ONLY that way;
//   * plates are held by the player or a present block (latch = stays);
//   * conduits need Lightning along a clear line of at most 6 cells;
//   * obstacles need their `weak` spell, hidden things need Revelation;
//   * phase-b things exist only after a shift; shutters need every enemy of
//     the room to be killable (riftShield = Rift, armour = its spell);
//   * Blink is modelled (jump up to 3 cells over gaps) but only used to show
//     that it is never needed.
// Not modelled: enemies as obstacles, timing, falls (a fall puts the player
// back on ground they already stood on) and death (respawn at the entry).
// Run `npm run build:maps` first (reads public/maps).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseMap, TERRAIN, type GameMap, type MapEntity } from '../src/core/mapFormat';
import { evalCond } from '../src/game/cond';
import { ENEMIES } from '../src/game/data';

const FLOORS = ['d08_f1', 'd08_f2', 'd08_f3'] as const;
const EARLIER = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation'];
const THIS = 'rift';
const SIBLING = 'blink';
const CARRY = 4; // carry 3 = just shifted on ice, two more ice steps allowed
const NB = 64; // distinct block positions per floor the search may see
const REACH = 6; // cells a Telekinesis / Lightning line reaches (96 px)
const DX = [1, -1, 0, 0];
const DY = [0, 0, 1, -1];

const SOLID_TYPES = new Set(['chest', 'sign', 'conduit', 'rest']);
const KNOWN_TYPES = new Set([...SOLID_TYPES, 'room', 'spawn', 'enemy', 'boss', 'relic', 'wayring', 'patch', 'plate', 'block', 'door', 'obstacle', 'transition']);

interface Door { id: string; cell: number; lock: string; cond: string; bit: number; room: string }
interface Model {
  id: string;
  map: GameMap;
  W: number;
  H: number;
  N: number;
  /** Compressed index of every cell that is not solid rock in every configuration. */
  pcOf: Int32Array;
  cellOf: number[];
  patches: { cells: number[]; cond: string; terrain: number }[];
  solids: { cell: number; phase: string; hidden: boolean }[];
  obstacles: { cell: number; phase: string; weak: string }[];
  doors: Door[];
  doorAt: Int32Array;
  block: { cell: number; heavy: boolean; phase: string } | null;
  plates: { cell: number; flag: string; latch: boolean; bit: number; derived: number }[];
  conduits: { cell: number; flag: string; bit: number }[];
  conduitAt: Int32Array;
  chests: { id: string; cell: number; item: string; phase: string; hidden: boolean }[];
  transitions: { id: string; target: string; spawn: string; cond: string }[];
  transAt: Int32Array;
  spawns: Map<string, number>;
  roomOf: (cell: number) => string;
  roomNeeds: Map<string, string[]>;
  minibossRoom: string;
  bossRoom: string;
  relicCell: number;
  /** Per cell: 1 = miniboss room, 2 = boss room, 3 = boss room next to the relic. */
  zone: Uint8Array;
  /** Bit layout: stored flags, then key doors, then the boss door, then Rift. */
  flagNames: string[];
  riftBit: number;
  nbits: number;
  NP: number;
}

function loadFloor(id: string): GameMap {
  const r = parseMap(readFileSync(resolve(import.meta.dirname, '../public/maps', `${id}.json`), 'utf8'));
  if (!r.map) throw new Error(`${id}: ${r.issues.map((i) => i.message).join(' ')}`);
  return r.map;
}

function buildModel(map: GameMap): Model {
  const W = map.width;
  const H = map.height;
  const N = W * H;
  const at = (e: MapEntity): number => e.y * W + e.x;
  const str = (e: MapEntity, k: string): string => String(e.props[k] ?? '');
  const rooms = map.entities.filter((e) => e.type === 'room');
  const roomOf = (cell: number): string => {
    const x = cell % W;
    const y = Math.floor(cell / W);
    return rooms.find((r) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h)?.id ?? '';
  };
  const m: Model = {
    id: map.id, map, W, H, N, pcOf: new Int32Array(N).fill(-1), cellOf: [], patches: [], solids: [], obstacles: [], doors: [], doorAt: new Int32Array(N).fill(-1),
    block: null, plates: [], conduits: [], conduitAt: new Int32Array(N).fill(-1), chests: [], transitions: [], transAt: new Int32Array(N).fill(-1), spawns: new Map(),
    roomOf, roomNeeds: new Map(), minibossRoom: '', bossRoom: '', relicCell: -1, zone: new Uint8Array(N), flagNames: [], riftBit: 0, nbits: 0, NP: 0,
  };
  const flagBit = (name: string): number => {
    let i = m.flagNames.indexOf(name);
    if (i < 0) i = m.flagNames.push(name) - 1;
    return i;
  };
  let derived = 0;
  for (const e of map.entities) {
    if (!KNOWN_TYPES.has(e.type)) throw new Error(`${map.id}: the solver does not model entity type "${e.type}" (${e.id})`);
    const phase = str(e, 'phase');
    const hidden = e.props.hidden === true;
    // A second wave is part of the same fight: it waits for one foe of its own room, who waits for nothing.
    const wave = e.type === 'enemy' && map.entities.some((o) => o.type === 'enemy' && str(o, 'flag') !== '' && str(o, 'flag') === str(e, 'cond') && str(o, 'cond') === '' && roomOf(at(o)) === roomOf(at(e)));
    if (!wave && e.type !== 'patch' && e.type !== 'door' && e.type !== 'transition' && str(e, 'cond') !== '') throw new Error(`${map.id}: cond on ${e.type} ${e.id} is not modelled`);
    switch (e.type) {
      case 'patch': {
        const cells: number[] = [];
        for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) cells.push(y * W + x);
        const cond = [str(e, 'cond'), phase ? `phase:${phase}` : ''].filter((s) => s !== '').join(',');
        m.patches.push({ cells, cond, terrain: Number(e.props.terrain ?? 0) });
        break;
      }
      case 'chest':
        m.chests.push({ id: e.id, cell: at(e), item: str(e, 'item'), phase, hidden });
        m.solids.push({ cell: at(e), phase, hidden });
        break;
      case 'sign': case 'rest':
        m.solids.push({ cell: at(e), phase, hidden });
        break;
      case 'conduit':
        if (Number(e.props.timer ?? 0) > 0) throw new Error(`${map.id}: timed conduit ${e.id} is not modelled`);
        if (phase !== '' || hidden) throw new Error(`${map.id}: phased conduit ${e.id} is not modelled`);
        m.conduitAt[at(e)] = m.conduits.push({ cell: at(e), flag: str(e, 'flag'), bit: flagBit(str(e, 'flag')) }) - 1;
        m.solids.push({ cell: at(e), phase, hidden });
        break;
      case 'obstacle':
        if (hidden) throw new Error(`${map.id}: hidden obstacle ${e.id} is not modelled`);
        m.obstacles.push({ cell: at(e), phase, weak: str(e, 'weak') || 'flame' });
        break;
      case 'door':
        m.doorAt[at(e)] = m.doors.push({ id: e.id, cell: at(e), lock: str(e, 'lock') || 'key', cond: str(e, 'cond'), bit: -1, room: e.id.replace(/_door_.*$/, '') }) - 1;
        break;
      case 'block':
        if (m.block) throw new Error(`${map.id}: the solver models one block per floor`);
        if (hidden) throw new Error(`${map.id}: hidden block is not modelled`);
        m.block = { cell: at(e), heavy: e.props.heavy === true, phase };
        break;
      case 'plate':
        if (phase !== '' || hidden) throw new Error(`${map.id}: phased plate ${e.id} is not modelled`);
        if (e.props.latch === true) m.plates.push({ cell: at(e), flag: str(e, 'flag'), latch: true, bit: flagBit(str(e, 'flag')), derived: -1 });
        else m.plates.push({ cell: at(e), flag: str(e, 'flag'), latch: false, bit: -1, derived: derived++ });
        break;
      case 'transition':
        for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) m.transAt[y * W + x] = m.transitions.length;
        m.transitions.push({ id: e.id, target: str(e, 'targetMap'), spawn: str(e, 'targetSpawn'), cond: str(e, 'cond') });
        break;
      case 'spawn':
        m.spawns.set(e.id, at(e));
        break;
      case 'enemy': {
        const def = ENEMIES[str(e, 'kind')];
        if (!def) throw new Error(`${map.id}: unknown enemy kind ${str(e, 'kind')}`);
        const need = m.roomNeeds.get(roomOf(at(e))) ?? [];
        if (def.riftShield) need.push(THIS);
        if (def.armor) need.push(def.armor);
        if (def.ghost) need.push('revelation');
        m.roomNeeds.set(roomOf(at(e)), need);
        break;
      }
      case 'boss':
        if (str(e, 'dungeon') !== '') m.bossRoom = roomOf(at(e));
        else if (str(e, 'drop') === `spell:${THIS}`) m.minibossRoom = roomOf(at(e));
        break;
      case 'relic':
        m.relicCell = at(e);
        break;
      default:
    }
  }
  let bit = m.flagNames.length;
  for (const d of m.doors) if (d.lock === 'key' || d.lock === 'boss') d.bit = bit++;
  m.riftBit = bit++;
  m.nbits = bit;
  const open = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (map.collision[i] !== TERRAIN.solid) open[i] = 1;
  for (const p of m.patches) for (const c of p.cells) open[c] = 1;
  for (let i = 0; i < N; i++) if (open[i]) m.pcOf[i] = m.cellOf.push(i) - 1;
  m.NP = m.cellOf.length;
  for (let i = 0; i < N; i++) {
    const room = roomOf(i);
    if (room === '') continue;
    if (room === m.minibossRoom) m.zone[i] = 1;
    else if (room === m.bossRoom) m.zone[i] = Math.abs((m.relicCell % W) - (i % W)) + Math.abs(Math.floor(m.relicCell / W) - Math.floor(i / W)) <= 1 ? 3 : 2;
  }
  return m;
}

interface Opts {
  spells: Set<string>;
  /** Trap search: key and boss doors may be opened at any time. */
  allowOpen: boolean;
  /** The miniboss hands over Rift. */
  allowAcquire: boolean;
}

interface Exit { trans: string; target: string; spawn: string; rift: boolean; perm: string[]; doorBits: number; back: string; keep: number }
interface Result {
  facts: Set<string>;
  exits: Map<string, Exit>;
  /** Door-bit combinations seen anywhere (trap search). */
  doorCombos: Set<number>;
  count: number;
  /** States (described) from which no `goal` transition can be reached. */
  stuck: string[];
  stuckCount: number;
}

const walk = (t: number): boolean => t === TERRAIN.floor || t === TERRAIN.shallow || t === TERRAIN.deep || t === TERRAIN.ice || t === TERRAIN.poison;

/** Exhaustive search of one floor from the given packed start states. */
function explore(m: Model, starts: { spawn: string; bits: number }[], o: Opts, goal: ((target: string) => boolean) | null = null): Result {
  const { W, H, N, NP } = m;
  const size = (1 << m.nbits) * NP * 2 * CARRY * NB;
  if (size > 2 ** 31 - 1) throw new Error(`${m.id}: state space too large`);
  const seen = new Uint8Array((size >> 3) + 1);
  let queue = new Int32Array(1 << 16);
  let qn = 0;
  const blkCells: number[] = m.block ? [m.block.cell] : [0];
  const blkIdx = new Map<number, number>([[blkCells[0]!, 0]]);
  const blockIdx = (cell: number): number => {
    let i = blkIdx.get(cell);
    if (i === undefined) {
      i = blkCells.push(cell) - 1;
      if (i >= NB) throw new Error(`${m.id}: the block can reach more than ${NB} cells: ${blkCells.map((c) => `${c % W},${Math.floor(c / W)}`).join(' ')}`);
      blkIdx.set(cell, i);
    }
    return i;
  };
  const frost = o.spells.has('frost');
  const flagMask = (1 << m.flagNames.length) - 1;
  const doorMask = ((1 << m.riftBit) - 1) & ~flagMask;
  const latches = m.plates.filter((p) => p.latch);
  const loose = m.plates.filter((p) => !p.latch);
  const blockIn = (ph: number): boolean => m.block !== null && (m.block.phase === '' || m.block.phase === (ph ? 'b' : 'a'));
  const derivedOf = (cell: number, ph: number, blk: number): number => {
    let d = 0;
    for (const p of loose) if (cell === p.cell || (blockIn(ph) && blk === p.cell)) d |= 1 << p.derived;
    return d;
  };
  const hasSpell = (id: string, bits: number): boolean => o.spells.has(id) || (id === THIS && (bits & (1 << m.riftBit)) !== 0);

  interface Cfg { terr: Uint8Array; pass: Uint8Array; occ: Uint8Array }
  const cfgs = new Map<number, Cfg>();
  const cfg = (bits: number, ph: number, derived: number): Cfg => {
    const key = ((bits << loose.length) | derived) * 2 + ph;
    let c = cfgs.get(key);
    if (c) return c;
    const phase = ph ? 'b' : 'a';
    const ctx = {
      flag: (n: string): boolean => {
        const i = m.flagNames.indexOf(n);
        if (i >= 0) return (bits & (1 << i)) !== 0;
        const p = loose.find((q) => q.flag === n);
        return p ? (derived & (1 << p.derived)) !== 0 : false;
      },
      value: (): number => 0,
      has: (kind: string, id: string): boolean => (kind === 'phase' ? id === phase : kind === 'spell' ? hasSpell(id, bits) : false),
      quest: (): string => '',
    };
    const terr = Uint8Array.from(m.map.collision);
    for (const p of m.patches) if (evalCond(p.cond, ctx)) for (const cell of p.cells) terr[cell] = p.terrain;
    const pass = new Uint8Array(N).fill(1);
    const occ = new Uint8Array(N);
    for (const s of m.solids) {
      if (s.hidden || (s.phase !== '' && s.phase !== phase)) continue;
      pass[s.cell] = 0;
      occ[s.cell] = 1;
    }
    for (const ob of m.obstacles) {
      if (ob.phase !== '' && ob.phase !== phase) continue;
      occ[ob.cell] = 1;
      if (!hasSpell(ob.weak, bits)) pass[ob.cell] = 0;
    }
    for (const d of m.doors) {
      let isOpen: boolean;
      if (d.bit >= 0) isOpen = (bits & (1 << d.bit)) !== 0;
      else if (d.lock === 'cond') isOpen = evalCond(d.cond, ctx);
      else isOpen = (m.roomNeeds.get(d.room) ?? []).every((s) => hasSpell(s, bits)); // shutter
      if (!isOpen) {
        pass[d.cell] = 0;
        occ[d.cell] = 1;
      }
    }
    c = { terr, pass, occ };
    cfgs.set(key, c);
    return c;
  };

  // Facts that depend only on where the player stands.
  const facts = new Set<string>();
  const factAt: string[][][] = [[], []];
  for (let ph = 0; ph < 2; ph++) {
    const phase = ph ? 'b' : 'a';
    const list: string[][] = (factAt[ph] = Array.from({ length: N }, () => []));
    const around = (cell: number, fact: string): void => {
      for (let d = 0; d < 4; d++) {
        const x = (cell % W) + DX[d]!;
        const y = Math.floor(cell / W) + DY[d]!;
        if (x >= 0 && y >= 0 && x < W && y < H) list[y * W + x]!.push(fact);
      }
    };
    for (const c of m.chests) if ((c.phase === '' || c.phase === phase) && (!c.hidden || o.spells.has('revelation'))) around(c.cell, `chest:${c.id}`);
    for (const d of m.doors) if (d.bit >= 0) around(d.cell, `${d.lock}door:${d.id}`);
  }
  const exits = new Map<string, Exit>();
  const doorCombos = new Set<number>();

  const pack = (bits: number, cell: number, ph: number, carry: number, blk: number): number => (((bits * NP + m.pcOf[cell]!) * 2 + ph) * CARRY + carry) * NB + blockIdx(blk);
  let out: number[] = [];
  const emit = (bits: number, cell: number, ph: number, carry: number, blk: number): void => {
    for (const p of latches) if (cell === p.cell || (blockIn(ph) && blk === p.cell)) bits |= 1 << p.bit;
    out.push(pack(bits, cell, ph, carry, blk));
  };

  /** Successors of a state into `out`; returns the transition index when the state is an exit. */
  const expand = (s: number, record: boolean): number => {
    out = [];
    const bi = s % NB;
    let r = (s - bi) / NB;
    const carry = r % CARRY;
    r = (r - carry) / CARRY;
    const ph = r % 2;
    r = (r - ph) / 2;
    const pc = r % NP;
    const bits = (r - pc) / NP;
    const cell = m.cellOf[pc]!;
    const blk = blkCells[bi]!;
    const x = cell % W;
    const y = (cell - x) / W;
    const c = cfg(bits, ph, derivedOf(cell, ph, blk));
    const rift = hasSpell(THIS, bits);
    const hasBlock = blockIn(ph);
    if (record) {
      doorCombos.add(bits & doorMask);
      for (const f of factAt[ph]![cell]!) facts.add(f);
      const zone = m.zone[cell]!;
      if (zone === 1 && !rift) facts.add('miniboss_without_spell');
      if (zone >= 2) facts.add('boss_room');
      // The relic appears when the boss falls, and the boss cannot fall without Rift.
      if (zone === 3 && rift) facts.add('relic');
    }
    const ti = m.transAt[cell]!;
    if (ti >= 0) {
      const t = m.transitions[ti]!;
      if (t.cond !== '') throw new Error(`${m.id}: conditional transition ${t.id} is not modelled`);
      if (record) {
        const perm = m.flagNames.filter((n, i) => !n.startsWith('t.') && (bits & (1 << i)) !== 0);
        const keep = m.flagNames.reduce((acc, n, i) => (n.startsWith('t.') ? acc & ~(1 << i) : acc), bits);
        const e: Exit = { trans: t.id, target: t.target, spawn: t.spawn, rift, perm, doorBits: bits & doorMask, back: t.id.replace(/^to_/, ''), keep };
        exits.set(`${t.id}|${rift}|${perm.join(',')}|${e.doorBits}`, e);
      }
      return ti;
    }
    for (let d = 0; d < 4; d++) {
      const dx = DX[d]!;
      const dy = DY[d]!;
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const n = ny * W + nx;
      const blockHere = hasBlock && blk === n;
      // Walk.
      if (!blockHere && c.pass[n]) {
        const t = c.terr[n]!;
        if (walk(t) || (t === TERRAIN.current && frost)) emit(bits, n, ph, 0, blk);
        else if (carry > 1 && t !== TERRAIN.solid && cfg(bits, 1 - ph, derivedOf(n, 1 - ph, blk)).terr[n] === TERRAIN.current) emit(bits, n, ph, carry - 1, blk);
      }
      // Push a plain block one cell.
      if (blockHere && !m.block!.heavy && carry === 0) {
        const bx = nx + dx;
        const by = ny + dy;
        if (bx >= 0 && by >= 0 && bx < W && by < H) {
          const b = by * W + bx;
          const t = c.terr[b]!;
          if ((t === TERRAIN.floor || t === TERRAIN.ice) && !c.occ[b]) emit(bits, cell, ph, carry, b);
        }
      }
      // Open a locked door (trap search only).
      const di = m.doorAt[n]!;
      if (o.allowOpen && di >= 0 && m.doors[di]!.bit >= 0 && (bits & (1 << m.doors[di]!.bit)) === 0) emit(bits | (1 << m.doors[di]!.bit), cell, ph, carry, blk);
      // Lines: Telekinesis on the block, Lightning on a conduit.
      const tk = hasBlock && o.spells.has('telekinesis');
      const bolt = m.conduits.length > 0 && o.spells.has('lightning');
      if (tk || bolt) {
        let lx = x;
        let ly = y;
        for (let k = 1; k <= REACH; k++) {
          lx += dx;
          ly += dy;
          if (lx < 0 || ly < 0 || lx >= W || ly >= H) break;
          const q = ly * W + lx;
          if (c.terr[q] === TERRAIN.solid) break;
          if (hasBlock && blk === q) {
            if (tk) {
              const slide = (sx: number, sy: number, cells: number): void => {
                let tx = lx;
                let ty = ly;
                let rest = q;
                for (let i = 0; i < cells; i++) {
                  tx += sx;
                  ty += sy;
                  if (tx < 0 || ty < 0 || tx >= W || ty >= H) break;
                  const u = ty * W + tx;
                  const t = c.terr[u]!;
                  if (t === TERRAIN.solid || u === cell || c.occ[u]) break;
                  if (t === TERRAIN.floor || t === TERRAIN.ice) rest = u;
                }
                if (rest !== q) emit(bits, cell, ph, carry, rest);
              };
              if (k === 1) slide(dx, dy, 6);
              else {
                slide(-dx, -dy, k - 1);
                if (k > 2) slide(-dx, -dy, k - 2);
              }
            }
            break;
          }
          const ci = m.conduitAt[q]!;
          if (ci >= 0) {
            if (bolt) emit(bits | (1 << m.conduits[ci]!.bit), cell, ph, carry, blk);
            break;
          }
          if (c.occ[q]) break;
        }
      }
      // Blink (sibling spell): only ever enabled to show it changes nothing needed.
      if (o.spells.has(SIBLING) && carry === 0) {
        let lx = x;
        let ly = y;
        for (let k = 1; k <= 3; k++) {
          lx += dx;
          ly += dy;
          if (lx < 0 || ly < 0 || lx >= W || ly >= H) break;
          const q = ly * W + lx;
          if (c.terr[q] === TERRAIN.solid || m.doorAt[q]! >= 0 && c.occ[q] || m.obstacles.some((ob) => ob.cell === q && c.occ[q])) break;
          if (walk(c.terr[q]!) && c.pass[q] && !c.occ[q] && !(hasBlock && blk === q)) emit(bits, q, ph, 0, blk);
        }
      }
    }
    // Rift: flip the phase unless the caster would be inside something.
    if (rift) {
      const p2 = 1 - ph;
      const c2 = cfg(bits, p2, derivedOf(cell, p2, blk));
      const t2 = c2.terr[cell]!;
      const onIce = carry > 0 || c.terr[cell] === TERRAIN.current;
      if (!c2.occ[cell] && !(blockIn(p2) && blk === cell)) {
        if (walk(t2)) emit(bits, cell, p2, 0, blk);
        else if (onIce) emit(bits, cell, p2, t2 === TERRAIN.current ? 0 : CARRY - 1, blk);
      }
    }
    // The miniboss carries the spell.
    if (o.allowAcquire && !rift && m.zone[cell] === 1) emit(bits | (1 << m.riftBit), cell, ph, carry, blk);
    return -1;
  };

  const push = (s: number): void => {
    if (seen[s >> 3]! & (1 << (s & 7))) return;
    seen[s >> 3]! |= 1 << (s & 7);
    if (qn === queue.length) {
      const bigger = new Int32Array(queue.length * 2);
      bigger.set(queue);
      queue = bigger;
    }
    queue[qn++] = s;
  };
  for (const st of starts) {
    const cell = m.spawns.get(st.spawn);
    if (cell === undefined) throw new Error(`${m.id}: no spawn ${st.spawn}`);
    out = [];
    emit(st.bits, cell, 0, 0, blkCells[0]!);
    push(out[0]!);
  }
  for (let qi = 0; qi < qn; qi++) {
    expand(queue[qi]!, true);
    for (const n of out) push(n);
  }

  const stuck: string[] = [];
  let stuckCount = 0;
  if (goal) {
    // Backward closure by sweeps: a state is good when it is a goal exit or has a good successor.
    const good = new Uint8Array(seen.length);
    const isGood = (s: number): boolean => (good[s >> 3]! & (1 << (s & 7))) !== 0;
    const tempMask = m.flagNames.reduce((acc, n, i) => (n.startsWith('t.') ? acc | (1 << i) : acc), 0);
    const visit = (s: number): boolean => {
      if (isGood(s)) return false;
      const ti = expand(s, false);
      if (ti >= 0 && !goal(m.transitions[ti]!.target)) {
        // Stairs away from the exit: the round trip (proved on the other floor)
        // brings the player back beside these stairs with the floor reset.
        const back = m.spawns.get(m.transitions[ti]!.id.replace(/^to_/, ''));
        if (back === undefined) throw new Error(`${m.id}: no return spawn for ${m.transitions[ti]!.id}`);
        const bits = Math.floor(s / (NB * CARRY * 2 * NP)) & ~tempMask;
        out = [];
        emit(bits, back, 0, 0, blkCells[0]!);
      }
      if (ti >= 0 && goal(m.transitions[ti]!.target) ? true : out.some(isGood)) {
        good[s >> 3]! |= 1 << (s & 7);
        return true;
      }
      return false;
    };
    for (let changed = true, pass = 0; changed; pass++) {
      changed = false;
      if (pass % 2 === 0) for (let i = qn - 1; i >= 0; i--) changed = visit(queue[i]!) || changed;
      else for (let i = 0; i < qn; i++) changed = visit(queue[i]!) || changed;
    }
    for (let i = 0; i < qn; i++) {
      const s = queue[i]!;
      if (isGood(s)) continue;
      stuckCount++;
      if (stuck.length < 12) {
        const bi = s % NB;
        let r = (s - bi) / NB;
        const carry = r % CARRY;
        r = (r - carry) / CARRY;
        const ph = r % 2;
        r = (r - ph) / 2;
        const pc = r % NP;
        const bits = (r - pc) / NP;
        const cell = m.cellOf[pc]!;
        const b = blkCells[bi]!;
        stuck.push(`${m.id} player ${cell % W},${Math.floor(cell / W)} (${m.roomOf(cell)}) phase ${ph ? 'b' : 'a'} carry ${carry} block ${b % W},${Math.floor(b / W)} bits ${bits.toString(2)}`);
      }
    }
  }
  return { facts, exits, doorCombos, count: qn, stuck, stuckCount };
}

// ------------------------------------------------------------ whole dungeon
const models = new Map<string, Model>();
const model = (id: string): Model => {
  let m = models.get(id);
  if (!m) models.set(id, (m = buildModel(loadFloor(id))));
  return m;
};
const allDoors = (lock: string): string[] => FLOORS.flatMap((f) => model(f).doors.filter((d) => d.lock === lock).map((d) => `${f}:${d.id}`));
const allChests = (): { key: string; item: string }[] => FLOORS.flatMap((f) => model(f).chests.map((c) => ({ key: `${f}:chest:${c.id}`, item: c.item })));

interface Entry { floor: string; spawn: string; rift: boolean; perm: string[] }
const entryKey = (e: Entry): string => `${e.floor}|${e.spawn}|${e.rift}|${e.perm.join(',')}`;

function startBits(m: Model, e: Entry, open: (doorKey: string) => boolean): number {
  let bits = 0;
  m.flagNames.forEach((n, i) => {
    if (e.perm.includes(n)) bits |= 1 << i;
  });
  for (const d of m.doors) if (d.bit >= 0 && open(`${m.id}:${d.id}`)) bits |= 1 << d.bit;
  if (e.rift) bits |= 1 << m.riftBit;
  return bits;
}

/** Everything reachable with a FIXED set of open doors (floors linked by their stairs). */
const floorMemo = new Map<string, Result>();
const reachMemo = new Map<string, { facts: Set<string>; entries: Entry[]; states: number }>();
function reach(spells: Set<string>, open: Set<string>, acquire: boolean): { facts: Set<string>; entries: Entry[]; states: number } {
  const memoKey = `${[...spells].sort().join(',')}|${[...open].sort().join(',')}|${acquire}`;
  const hit = reachMemo.get(memoKey);
  if (hit) return hit;
  const facts = new Set<string>();
  const entries = new Map<string, Entry>();
  const first: Entry = { floor: 'd08_f1', spawn: 'entrance', rift: spells.has(THIS), perm: [] };
  entries.set(entryKey(first), first);
  let states = 0;
  const done = new Map<string, number>();
  for (let grew = true; grew; ) {
    grew = false;
    for (const f of FLOORS) {
      const m = model(f);
      const mine = [...entries.values()].filter((e) => e.floor === f);
      if (mine.length === 0 || done.get(f) === mine.length) continue;
      done.set(f, mine.length);
      // A floor's result depends only on its own starts, so door sets that differ elsewhere share it.
      const from = mine.map((e) => ({ spawn: e.spawn, bits: startBits(m, e, (k) => open.has(k)) }));
      const floorKey = `${f}|${[...spells].sort().join(',')}|${acquire}|${from.map((x) => `${x.spawn}:${x.bits}`).sort().join(' ')}`;
      let r = floorMemo.get(floorKey);
      if (!r) floorMemo.set(floorKey, (r = explore(m, from, { spells, allowOpen: false, allowAcquire: acquire })));
      states += r.count;
      for (const x of r.facts) facts.add(x.includes(':') ? `${f}:${x}` : x);
      for (const x of r.exits.values()) {
        // Leaving the temple and coming back in is always possible.
        const e: Entry = x.target.startsWith('d08_') ? { floor: x.target, spawn: x.spawn, rift: x.rift, perm: x.perm } : { floor: 'd08_f1', spawn: 'entrance', rift: x.rift, perm: x.perm };
        if (!x.target.startsWith('d08_')) facts.add('left_and_returned');
        if (!entries.has(entryKey(e))) {
          entries.set(entryKey(e), e);
          grew = true;
        }
      }
    }
  }
  const res = { facts, entries: [...entries.values()], states };
  reachMemo.set(memoKey, res);
  return res;
}

/** `reach` with the boss door opened as soon as the gateway key can be taken. */
function reachAll(spells: Set<string>, open: Set<string>, acquire: boolean): ReturnType<typeof reach> {
  const r = reach(spells, open, acquire);
  const bosskey = allChests().find((c) => c.item === 'bosskey');
  if (!bosskey || !r.facts.has(bosskey.key)) return r;
  const more = reach(spells, new Set([...open, ...allDoors('boss')]), acquire);
  return { facts: more.facts, entries: [...r.entries, ...more.entries], states: r.states + more.states };
}

const keyChests = (): string[] => allChests().filter((c) => c.item === 'key').map((c) => c.key);
const touched = (facts: Set<string>, door: string): boolean => {
  const [floor, id] = door.split(':');
  return facts.has(`${floor}:keydoor:${id}`);
};

interface Proof { orders: number; deadEnds: string[]; final: Set<string>; entries: Map<string, { e: Entry; open: Set<string> }> }

/** Try EVERY order of opening key doors; a dead end is a door set with doors left and no usable key. */
function everyOrder(spells: Set<string>, acquire: boolean): Proof {
  const doors = allDoors('key');
  const memo = new Map<string, Set<string>>();
  const deadEnds: string[] = [];
  const entries = new Map<string, { e: Entry; open: Set<string> }>();
  let final = new Set<string>();
  const visit = (open: Set<string>): void => {
    const key = [...open].sort().join(' ');
    if (memo.has(key)) return;
    const r = reachAll(spells, open, acquire);
    memo.set(key, r.facts);
    for (const e of r.entries) entries.set(`${entryKey(e)}|${key}`, { e, open });
    if (open.size === doors.length) {
      final = r.facts;
      return;
    }
    const keysHeld = keyChests().filter((k) => r.facts.has(k)).length - open.size;
    const next = doors.filter((d) => !open.has(d) && touched(r.facts, d));
    if (keysHeld <= 0 || next.length === 0) {
      deadEnds.push(`open [${key}] keys in hand ${keysHeld}, doors in reach [${next.join(' ')}]`);
      return;
    }
    for (const d of next) visit(new Set([...open, d]));
  };
  visit(new Set());
  return { orders: memo.size, deadEnds, final, entries };
}

const set = (...s: string[]): Set<string> => new Set(s);
const without = (id: string): Set<string> => new Set(EARLIER.filter((s) => s !== id));

/** One play-through that opens whatever can be opened; the union of everything seen. */
function greedy(spells: Set<string>, acquire: boolean): { facts: Set<string>; open: Set<string>; floors: Set<string> } {
  const facts = new Set<string>();
  const floors = new Set<string>();
  const open = new Set<string>();
  for (let grew = true; grew; ) {
    grew = false;
    const r = reachAll(spells, open, acquire);
    for (const f of r.facts) facts.add(f);
    for (const e of r.entries) floors.add(e.floor);
    const held = keyChests().filter((k) => r.facts.has(k)).length - open.size;
    const d = allDoors('key').find((x) => !open.has(x) && touched(r.facts, x));
    if (held > 0 && d) {
      open.add(d);
      grew = true;
    }
  }
  return { facts, open, floors };
}

const SLOW = 120000;

describe('D08 static solver', () => {
  it('finds the expected inventory of locks and treasure', () => {
    expect(allDoors('key').length).toBe(6);
    expect(keyChests().length).toBe(6);
    expect(allDoors('boss').length).toBe(1);
    for (const item of ['bosskey', 'map', 'compass', 'fragment', 'ring:protection']) expect(allChests().filter((c) => c.item === item).length, item).toBe(1);
    expect(FLOORS.map((f) => model(f).minibossRoom).filter((r) => r !== '').length).toBe(1);
    expect(model('d08_f3').bossRoom).not.toBe('');
    expect(model('d08_f3').relicCell).toBeGreaterThan(0);
    // The solver refuses entity types it does not model, so loading is itself a check.
    for (const f of FLOORS) expect(model(f).NP).toBeGreaterThan(200);
  });

  it('(a) the miniboss is reached without Rift, without Blink; nothing past it opens without Rift', () => {
    const r = greedy(set(...EARLIER), false);
    expect(r.facts.has('miniboss_without_spell')).toBe(true);
    // Without the spell: no third floor, no gateway key, no boss room, no relic, and only three doors open.
    expect(r.floors.has('d08_f2')).toBe(true);
    expect(r.floors.has('d08_f3')).toBe(false);
    expect(r.open.size).toBe(3);
    expect(r.facts.has('d08_f3:chest:f3_bosskey')).toBe(false);
    expect(r.facts.has('boss_room')).toBe(false);
    expect(r.facts.has('relic')).toBe(false);
    // With no spells at all the miniboss is NOT reachable: the earlier spells are needed on the way.
    expect(greedy(set(), false).facts.has('miniboss_without_spell')).toBe(false);
  }, SLOW);

  it('(b)+(c) every order of opening doors works out; boss door, gateway key and relic need no Blink', () => {
    const p = everyOrder(set(...EARLIER), true);
    expect(p.deadEnds).toEqual([]);
    expect(p.orders).toBeGreaterThanOrEqual(7);
    expect(p.final.has('miniboss_without_spell')).toBe(true);
    expect(p.final.has('d08_f3:chest:f3_bosskey')).toBe(true);
    expect(p.final.has('d08_f3:bossdoor:r2_2_door_e')).toBe(true);
    expect(p.final.has('boss_room')).toBe(true);
    expect(p.final.has('relic')).toBe(true);
    expect(p.final.has('left_and_returned')).toBe(true);
    console.log(`[d08 solver] door sets explored: ${p.orders}, dead ends: ${p.deadEnds.length}`);
  }, SLOW);

  it('(d) every chest can be opened (allowed spells + Rift), and Blink changes nothing', () => {
    const p = everyOrder(set(...EARLIER), true);
    for (const c of allChests()) expect(p.final.has(c.key), c.key).toBe(true);
    const q = greedy(set(...EARLIER, SIBLING), true);
    for (const c of allChests()) expect(q.facts.has(c.key), c.key).toBe(true);
    expect(q.open.size).toBe(6);
    // Blink alone (no Rift from the miniboss) still does not get past the Rift seal.
    const b = greedy(set(...EARLIER, SIBLING), false);
    expect(b.floors.has('d08_f3')).toBe(false);
    expect(b.facts.has('relic')).toBe(false);
  }, SLOW);

  it('earlier spells are really used: each one gates something', () => {
    const report: Record<string, { relic: boolean; missing: string[] }> = {};
    for (const s of EARLIER) {
      const r = greedy(without(s), true);
      report[s] = { relic: r.facts.has('relic'), missing: allChests().filter((c) => !r.facts.has(c.key)).map((c) => c.key.replace(/^.*:/, '')) };
    }
    console.log(`[d08 solver] without each earlier spell: ${JSON.stringify(report)}`);
    for (const s of ['frost', 'telekinesis', 'lightning']) expect(report[s]!.relic, `relic without ${s}`).toBe(false);
    expect(report.flame).toEqual({ relic: true, missing: ['f2_fragment'] });
    expect(report.revelation).toEqual({ relic: true, missing: ['f3_ring'] });
    expect(report.gale).toEqual({ relic: true, missing: [] });
  }, SLOW);

  it('(e) no traps: from every reachable state of every floor the way down and out stays open', () => {
    const spells = set(...EARLIER);
    // Entries: every arrival the door-order search produced, plus the closure
    // under "doors may be opened at any time" (a superset of real play).
    const starts = new Map<string, Map<string, { spawn: string; bits: number }>>(FLOORS.map((f) => [f, new Map()]));
    const add = (f: string, spawn: string, bits: number): boolean => {
      const k = `${spawn}|${bits}`;
      const mine = starts.get(f)!;
      if (mine.has(k)) return false;
      mine.set(k, { spawn, bits });
      return true;
    };
    const p = everyOrder(spells, true);
    for (const { e, open } of p.entries.values()) add(e.floor, e.spawn, startBits(model(e.floor), e, (k) => open.has(k)));
    const combos = new Map<string, Set<number>>(FLOORS.map((f) => [f, new Set([0])]));
    const down: Record<string, (t: string) => boolean> = {
      d08_f1: (t) => !t.startsWith('d08_'),
      d08_f2: (t) => t === 'd08_f1',
      d08_f3: (t) => t === 'd08_f2',
    };
    const last = new Map<string, { starts: number; count: number; stuck: string[]; stuckCount: number; exits: Exit[] }>();
    for (let grew = true; grew; ) {
      grew = false;
      for (const f of FLOORS) {
        const m = model(f);
        const mine = [...starts.get(f)!.values()];
        if (mine.length === 0) continue;
        let r = last.get(f);
        if (!r || r.starts !== mine.length) {
          const x = explore(m, mine, { spells, allowOpen: true, allowAcquire: true }, down[f]!);
          for (const c of x.doorCombos) combos.get(f)!.add(c);
          r = { starts: mine.length, count: x.count, stuck: x.stuck, stuckCount: x.stuckCount, exits: [...x.exits.values()] };
          last.set(f, r);
        }
        for (const x of r.exits) {
          // Coming back through the same stairs later, with this floor reset.
          if (m.spawns.has(x.back)) grew = add(f, x.back, x.keep) || grew;
          const tf = x.target.startsWith('d08_') ? x.target : 'd08_f1';
          const ts = x.target.startsWith('d08_') ? x.spawn : 'entrance';
          const tm = model(tf);
          for (const doorBits of combos.get(tf)!) {
            let bits = doorBits;
            tm.flagNames.forEach((n, i) => {
              if (x.perm.includes(n)) bits |= 1 << i;
            });
            if (x.rift) bits |= 1 << tm.riftBit;
            grew = add(tf, ts, bits) || grew;
          }
        }
      }
    }
    const per = FLOORS.map((f) => `${f} ${last.get(f)!.count} states / ${last.get(f)!.stuckCount} stuck`);
    console.log(`[d08 solver] trap search: ${per.join(', ')}`);
    for (const f of FLOORS) {
      expect(last.get(f)!.stuck, f).toEqual([]);
      expect(last.get(f)!.stuckCount, f).toBe(0);
      expect(last.get(f)!.count, f).toBeGreaterThan(1000);
    }
  }, SLOW);
});
