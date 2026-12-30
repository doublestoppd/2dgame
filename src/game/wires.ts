// The wire along the floor from a coil to whatever it powers, the chain from a
// water-driven machine to the door it holds shut, and the line from every
// plate, crystal, torch and wind wheel to what it works. Worked out from the map
// when it is entered (nothing to place by hand): over plain floor, and
// unseen across pits, lava and water, to every door, bridge or stair whose
// condition names its flag.

import { TILE } from '../core/config';
import { cellIndex, inBounds, TERRAIN } from '../core/mapFormat';
import type { Game } from './game';
import { flagsOf, flagSet, FROZEN, timeLeft, WARN } from './looks';
import type { Actor } from './types';

export interface WireCell { x: number; y: number; mask: number; /** Steps from the coil. */ n: number; /** A pit, lava or water is here: it is not drawn. */ over: boolean; /** The other wires that run through here to a door that wants them all, and how far along theirs this cell is. */ joint?: { w: Wire; n: number }[] }
export interface Wire {
  coil: Actor;
  flag: string;
  cells: WireCell[];
  /** When the power came on (-1 = it is off, -99 = it was on already). */
  at: number;
  /** When it last went off (-99 = long ago). */
  off: number;
  /** What it feeds (entity ids), and how many steps away. */
  ends: { id: string; n: number }[];
  /** The cell furthest from the coil. */
  far: number;
  /** It was let run down (it had a time limit): nothing is left in it to drain. */
  spent: boolean;
}

/** Cells a second that the power runs along a wire. */
export const WIRE_SPEED = 20;
/** Cells a second that the light runs along a line, out and back again. */
export const LINE_SPEED = 26;
const MAX = 60;
/** Cables go further. */
const FAR = 90;
/** Where nothing can be laid on the ground: it goes on beyond, and what lies between is not drawn. */
const GAPS: ReadonlySet<number> = new Set([TERRAIN.pit, TERRAIN.lava, TERRAIN.deep, TERRAIN.current, TERRAIN.shallow, TERRAIN.poison]);
/** What has a line cut into the floor. */
const LINED = ['plate', 'switch', 'torch', 'turbine', 'bell'] as const;
type Source = 'conduit' | 'mechanism' | (typeof LINED)[number];
const DIRS = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]] as const;

/** What a thing waits for; of a bell, what lifts its hood. */
const waitsFor = (e: { type: string; props: Record<string, unknown> }): string => String((e.type === 'bell' ? e.props.cover : e.props.cond) ?? '');

/**
 * Every wire of the current map; or, for `mechanism`, every drive chain: a saw or a
 * press that keeps a door shut for as long as it runs is chained to that door; or, for
 * a plate, bell, crystal, torch or wind wheel, the line cut into the floor from it to what it works.
 */
export function buildWires(g: Game, source: Source = 'conduit'): Wire[] {
  // (Out of doors the cables are painted into the screens themselves.)
  if (g.screens) return [];
  const coils = g.actors.filter((a) => a.type === source && flagSet(a) !== '' && a.props.lit !== true);
  if (coils.length === 0) return [];
  const map = g.map;
  const solid = new Set<number>();
  const soft = new Set<number>();
  const hidden = new Set<number>();
  for (const e of map.entities) {
    // (A drive chain goes on under the next machine.)
    if (e.type === 'mechanism' && source === 'mechanism') continue;
    if (e.type === 'patch' || e.type === 'mechanism') for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) soft.add(cellIndex(map, x, y));
    // (The painted line of a bell runs on under a door that only waits for something: the threshold is painted too.)
    else if (source === 'bell' && e.type === 'door' && e.props.lock === 'cond') continue;
    // (A groove in the floor runs on under a block, and under fog, roots and whatever else will be gone one day.)
    else if (e.type === 'block' && source === 'plate') continue;
    // (A cable runs on under a door into the next room: whoever finds the door sees where to look.)
    else if ((e.type === 'obstacle' && source !== 'mechanism') || (e.type === 'door' && source === 'conduit')) hidden.add(cellIndex(map, e.x, e.y));
    else if (['chest', 'sign', 'torch', 'turbine', 'conduit', 'switch', 'obstacle', 'rest', 'relic', 'block', 'plate', 'door', 'transition', 'bell'].includes(e.type)) solid.add(cellIndex(map, e.x, e.y));
  }
  const out: Wire[] = [];
  for (const coil of coils) {
    const flag = flagSet(coil);
    const ends = new Set<number>();
    const goals: { id: string; at: Set<number> }[] = [];
    // (A bar goes up on a chain that hangs there to be seen: nothing is painted on the floor for it as well.)
    let chained = false;
    // The line of a crystal, a torch or a wheel stays in its room: it is there to be seen as a whole.
    const home = source === 'switch' || source === 'torch' || source === 'turbine' ? g.rooms.find((o) => o.id === coil.room) : undefined;
    const here = (x: number, y: number): boolean => !home || (x * TILE >= home.x - TILE && x * TILE <= home.x + home.w && y * TILE >= home.y - TILE && y * TILE <= home.y + home.h);
    for (const e of map.entities) {
      // (A chest that is not there yet: the line ends on the bare spot where it will stand.)
      // (A bell under a hood shows what the hood waits for.)
      if (!['door', 'patch', 'transition', 'bell', ...(home ? ['chest'] : [])].includes(e.type) || !flagsOf(waitsFor(e)).includes(flag) || !here(e.x, e.y)) continue;
      const cells = new Set<number>();
      for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) cells.add(cellIndex(map, x, y));
      goals.push({ id: e.id, at: cells });
      if (e.type === 'door' && e.props.look === 'bar') chained = true;
      for (const c of cells) ends.add(c);
    }
    if (goals.length === 0) continue;
    const start = cellIndex(map, Math.round(coil.homeX / TILE), Math.round(coil.homeY / TILE));
    // Cheapest way over plain floor; the tiles laid as a line on the floor are followed where there are any.
    const cost = (i: number): number => {
      // (Under another bridge, or a wall that is not always there, only when there is no other way.)
      if (solid.has(i) || (soft.has(i) && (source === 'mechanism' || map.collision[i] === TERRAIN.solid))) return Infinity;
      if (soft.has(i)) return 12;
      if (hidden.has(i)) return 4;
      if (GAPS.has(map.collision[i] ?? 0) && source !== 'mechanism') return 6;
      if (map.collision[i] !== TERRAIN.floor) return Infinity;
      const tile = map.palette[(map.layers.ground[i] ?? 0) - 1] ?? '';
      return (tile.endsWith('_floor2') ? 1 : 2) + (map.layers.objects[i] ? 4 : 0);
    };
    const dist = new Map<number, number>([[start, 0]]);
    const from = new Map<number, number>();
    const open: number[] = [start];
    while (open.length > 0) {
      let k = 0;
      for (let i = 1; i < open.length; i++) if (dist.get(open[i]!)! < dist.get(open[k]!)!) k = i;
      const i = open.splice(k, 1)[0]!;
      // (A goal is where a wire ends, never a way through.)
      // (But a crystal that works two pieces of ground shows both: its line goes on from the first.)
      const beyond = i !== start && ends.has(i);
      if (beyond && !(source === 'switch' && soft.has(i))) continue;
      const x = i % map.width;
      const y = Math.floor(i / map.width);
      for (const [dx, dy] of DIRS) {
        if (!inBounds(map, x + dx, y + dy) || !here(x + dx, y + dy)) continue;
        const j = cellIndex(map, x + dx, y + dy);
        const d = dist.get(i)! + (beyond ? 14 : 0) + (ends.has(j) ? 1 : cost(j));
        if (d > (source === 'conduit' || source === 'bell' ? FAR : MAX) || d >= (dist.get(j) ?? Infinity)) continue;
        dist.set(j, d);
        from.set(j, i);
        if (!open.includes(j)) open.push(j);
      }
    }
    const cells = new Map<number, WireCell>();
    const fed: Wire['ends'] = [];
    for (const { id, at: goal } of goals) {
      let best = -1;
      for (const c of goal) if (dist.has(c) && (best < 0 || dist.get(c)! < dist.get(best)!)) best = c;
      if (best < 0) continue;
      const path: number[] = [best];
      while (path[0] !== start) path.unshift(from.get(path[0]!)!);
      fed.push({ id, n: path.length - 1 });
      for (let n = 1; n < path.length; n++) {
        const [i, j] = [path[n - 1]!, path[n]!];
        const [, , here, there] = DIRS.find(([dx, dy]) => i + dx + dy * map.width === j)!;
        for (const [c, bit, at] of [[i, here, n - 1], [j, there, n]] as const) {
          if (c === start || c === best) continue;
          const cell = cells.get(c) ?? { x: c % map.width, y: Math.floor(c / map.width), mask: 0, n: at, over: chained || GAPS.has(map.collision[c] ?? 0) };
          cell.mask |= bit;
          cells.set(c, cell);
        }
      }
    }
    if (cells.size > 0) out.push({ coil, flag, cells: [...cells.values()], at: powered(g, coil) ? -99 : -1, off: -99, ends: fed, far: Math.max(...[...cells.values()].map((c) => c.n)), spent: false });
  }
  return joinUp(g, out);
}

/** Something lies on the floor there now (a bridge, a wall that comes and goes): what runs under it is not seen. */
export const covered = (g: Game, c: WireCell): boolean => g.patch.has(cellIndex(g.map, c.x, c.y));

/** All the lines of the current map: plates, crystals, torches, wind wheels. */
export function buildLines(g: Game): Wire[] {
  return joinUp(g, LINED.flatMap((k) => buildWires(g, k)));
}

/** Where wires meet on the way to a door that wants all of them, no light goes on from there before every one has power. */
function joinUp(g: Game, all: Wire[]): Wire[] {
  const conds = new Map(g.map.entities.map((e) => [e.id, waitsFor(e)]));
  // ("a,b|c" wants a and b, or c alone.)
  const both = (cond: string, a: string, b: string): boolean => a === b || cond.split('|').some((alt) => flagsOf(alt).includes(a) && flagsOf(alt).includes(b));
  for (const w of all) for (const o of all) {
    // (Several torches with one flag: all of them have to burn. Two coils with one flag: either will do.)
    if (o === w || (o.flag === w.flag && o.coil.type !== 'torch')) continue;
    const met = w.ends.filter((e) => o.ends.some((i) => i.id === e.id));
    if (met.length === 0 || !met.every((e) => both(conds.get(e.id) ?? '', w.flag, o.flag))) continue;
    for (const c of w.cells) {
      const there = o.cells.find((i) => i.x === c.x && i.y === c.y);
      // (Where the other one goes on somewhere else, it is only crossed.)
      if (there && !c.joint?.some((i) => i.w === o)) (c.joint ??= []).push({ w: o, n: there.n });
    }
  }
  return all;
}

/**
 * How much is left of a device that runs for a while only, from 1 to 0. Its wire says so from the first moment:
 * the light draws back along it, from the far end to the thing itself.
 */
export function shareLeft(a: Actor): number {
  const all = a.type === 'mechanism' ? FROZEN : Number(a.props.timer ?? 0);
  const left = timeLeft(a);
  // (Nothing counts here: it has no limit, or another device keeps the flag up, or it has done its work for good.)
  if (all <= 0 || left <= 0 || left === Infinity || kept(a)) return 1;
  return Math.min(1, left / all);
}

/** Its work is done, and stays done whatever becomes of it. */
const kept = (a: Actor): boolean => a.d.kept === true;

/** Is the thing at the start of a line doing its part? (Of several torches each lights its own line, long before the door has enough.) */
const powered = (g: Game, a: Actor): boolean => (a.type === 'torch' ? a.d.lit === true || kept(a) : g.flag(flagSet(a)));

/** Keep up with the flags (once a frame): power that has just come on (or frost) starts running along it. */
export function watchWires(g: Game): void {
  for (const w of g.lines) {
    const on = powered(g, w.coil);
    if (on === (w.at !== -1)) continue;
    // (Stepped off and on again at once: the light turns round where it is.)
    if (on) w.at = g.time;
    else {
      w.off = g.time;
      w.at = -1;
      w.spent = Number(w.coil.props.timer ?? 0) > 0;
    }
    if (on && g.events) g.emit('wire', w.coil.x + TILE / 2, w.coil.y + TILE / 2, { kind: 'line', path: [...w.cells].sort((m, n) => m.n - n.n).flatMap((c) => [c.x * TILE + 8, c.y * TILE + 8]), who: 'thing', mat: 'stone', actor: w.coil });
  }
  for (const w of [...g.wires, ...g.chains]) {
    const on = g.flag(w.flag);
    if (on && w.at === -1) {
      w.at = g.time;
      if (g.events) g.emit('wire', w.coil.x + TILE / 2, w.coil.y + TILE / 2, { kind: g.chains.includes(w) ? 'chain' : 'wire', path: w.cells.flatMap((c) => [c.x * TILE + 8, c.y * TILE + 8]), who: 'thing', mat: 'metal', actor: w.coil });
    }
    else if (!on) w.at = -1;
  }
}

/** A line whose thing is about to stop flickers, as the thing itself does. */
export function lineWarns(w: Wire): boolean {
  const left = timeLeft(w.coil);
  return left > 0 && left < WARN;
}

/** Is this cell of a line alight? The light runs out from the thing at its start, and drains away from there as well. */
export function lineLit(g: Game, w: Wire, c: WireCell): boolean {
  if (w.at === -1) return !w.spent && !c.joint && g.time - w.off < c.n / LINE_SPEED;
  return g.time - w.at >= c.n / LINE_SPEED && holds(g, w, c, LINE_SPEED);
}

/** The same for a wire from a coil, or the chain from a machine. */
export const wireLive = (g: Game, w: Wire, c: WireCell): boolean => w.at !== -1 && g.time - w.at >= c.n / WIRE_SPEED && holds(g, w, c, WIRE_SPEED);

/** Its light has not drawn back past this cell yet, and nothing it has to wait for here is missing. */
const holds = (g: Game, w: Wire, c: WireCell, speed: number): boolean =>
  c.n <= Math.ceil(w.far * shareLeft(w.coil)) && !c.joint?.some((o) => o.w.at === -1 || g.time - o.w.at < o.n / speed || o.n > Math.ceil(o.w.far * shareLeft(o.w.coil)));

/** The light of a plate is still on its way to this door: it neither opens nor shuts before it gets there. */
export function lineRuns(g: Game, a: Actor): boolean {
  for (const w of g.lines) {
    if (w.coil.type !== 'plate') continue;
    const end = w.ends.find((e) => e.id === a.id);
    // (The flag has turned in this very frame, and the light has not set out yet.)
    if (end && (g.flag(w.flag) !== (w.at !== -1) || g.time - Math.max(w.at, w.off) < end.n / LINE_SPEED)) return true;
  }
  return false;
}

/**
 * Seconds until the light of a crystal, a torch or a wheel gets to this door. It is open for the rules at once, for
 * nobody should wait for a crystal; the picture of it opens when the light arrives.
 */
export function lineLag(g: Game, a: Actor): number {
  if (g.cues.glance) return 0;
  let lag = 0;
  for (const w of g.lines) {
    const end = w.coil.type === 'plate' ? undefined : w.ends.find((e) => e.id === a.id);
    if (end && powered(g, w.coil)) lag = Math.max(lag, end.n / LINE_SPEED - (w.at === -1 ? 0 : g.time - w.at));
  }
  return lag;
}

/**
 * What a plate works without its line getting there (a wall lies between), as places in pixels: the
 * light leaps across to them (see fx/effects/blocks.ts). Bridges that hang on one another count once.
 */
export function leaps(g: Game, plate: Actor): { x: number; y: number }[] {
  const flag = String(plate.props.flag ?? '');
  const line = g.lines.find((w) => w.coil === plate);
  const works = g.map.entities.filter((e) => ['door', 'patch', 'transition'].includes(e.type) && flagsOf(e.props.cond).includes(flag));
  const near = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean => a.x < b.x + b.w + 1 && b.x < a.x + a.w + 1 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1 && (a.x < b.x + b.w && b.x < a.x + a.w || a.y < b.y + b.h && b.y < a.y + a.h);
  // Served already: at the end of the line, right against the plate, or against something that is.
  const lit = works.filter((e) => line?.ends.some((o) => o.id === e.id) || near(e, { x: plate.homeX / TILE, y: plate.homeY / TILE, w: 1, h: 1 }));
  const out: { x: number; y: number }[] = [];
  const spread = (): void => {
    for (let more = true; more; ) {
      more = false;
      for (const e of works) if (!lit.includes(e) && lit.some((o) => near(e, o))) more = lit.push(e) > 0;
    }
  };
  spread();
  for (const e of works) {
    if (lit.includes(e)) continue;
    out.push({ x: (e.x + e.w / 2) * TILE, y: (e.y + e.h / 2) * TILE });
    lit.push(e);
    spread();
  }
  return out;
}
