// The wire along the floor from a coil to whatever it powers, and the chain from
// a water-driven machine to the door it holds shut. Worked out from
// the map when it is entered (nothing to place by hand): from the coil, over
// plain floor, to every door, bridge or stair whose condition names its flag.

import { TILE } from '../core/config';
import { cellIndex, inBounds, TERRAIN } from '../core/mapFormat';
import type { Game } from './game';
import { flagsOf, flagSet } from './looks';
import type { Actor } from './types';

export interface WireCell { x: number; y: number; mask: number; /** Steps from the coil. */ n: number }
export interface Wire { coil: Actor; flag: string; cells: WireCell[]; /** When the power came on (-1 = it is off, -99 = it was on already). */ at: number }

/** Cells a second that the power runs along a wire. */
export const WIRE_SPEED = 20;
const MAX = 60;
const DIRS = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]] as const;

/**
 * Every wire of the current map; or, for `mechanism`, every drive chain: a saw or a
 * press that keeps a door shut for as long as it runs is chained to that door. For `bell`, a painted line
 * from every bell to whatever its set opens.
 */
export function buildWires(g: Game, source: 'conduit' | 'mechanism' | 'bell' = 'conduit'): Wire[] {
  // (Out of doors the cables are painted into the screens themselves.)
  if (g.screens) return [];
  const coils = g.actors.filter((a) => a.type === source && flagSet(a) !== '');
  if (coils.length === 0) return [];
  const map = g.map;
  const solid = new Set<number>();
  const soft = new Set<number>();
  for (const e of map.entities) {
    if (e.type === 'patch' || e.type === 'mechanism') for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) soft.add(cellIndex(map, x, y));
    // (The painted line of a bell runs on under a door that only waits for something: the threshold is painted too.)
    else if (source === 'bell' && e.type === 'door' && e.props.lock === 'cond') continue;
    else if (['chest', 'sign', 'torch', 'turbine', 'conduit', 'switch', 'obstacle', 'rest', 'relic', 'block', 'plate', 'door', 'transition', 'bell'].includes(e.type)) solid.add(cellIndex(map, e.x, e.y));
  }
  const out: Wire[] = [];
  for (const coil of coils) {
    const flag = flagSet(coil);
    const ends = new Set<number>();
    const goals: Set<number>[] = [];
    for (const e of map.entities) {
      if (!['door', 'patch', 'transition'].includes(e.type) || !flagsOf(e.props.cond).includes(flag)) continue;
      const cells = new Set<number>();
      for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) cells.add(cellIndex(map, x, y));
      goals.push(cells);
      for (const c of cells) ends.add(c);
    }
    if (goals.length === 0) continue;
    const start = cellIndex(map, Math.round(coil.homeX / TILE), Math.round(coil.homeY / TILE));
    // Cheapest way over plain floor; the tiles laid as a line on the floor are followed where there are any.
    const cost = (i: number): number => {
      if (map.collision[i] !== TERRAIN.floor || solid.has(i) || soft.has(i)) return Infinity;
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
      if (i !== start && ends.has(i)) continue;
      const x = i % map.width;
      const y = Math.floor(i / map.width);
      for (const [dx, dy] of DIRS) {
        if (!inBounds(map, x + dx, y + dy)) continue;
        const j = cellIndex(map, x + dx, y + dy);
        const d = dist.get(i)! + (ends.has(j) ? 1 : cost(j));
        if (d > MAX || d >= (dist.get(j) ?? Infinity)) continue;
        dist.set(j, d);
        from.set(j, i);
        if (!open.includes(j)) open.push(j);
      }
    }
    const cells = new Map<number, WireCell>();
    for (const goal of goals) {
      let best = -1;
      for (const c of goal) if (dist.has(c) && (best < 0 || dist.get(c)! < dist.get(best)!)) best = c;
      if (best < 0) continue;
      const path: number[] = [best];
      while (path[0] !== start) path.unshift(from.get(path[0]!)!);
      for (let n = 1; n < path.length; n++) {
        const [i, j] = [path[n - 1]!, path[n]!];
        const [, , here, there] = DIRS.find(([dx, dy]) => i + dx + dy * map.width === j)!;
        for (const [c, bit, at] of [[i, here, n - 1], [j, there, n]] as const) {
          if (c === start || c === best) continue;
          const cell = cells.get(c) ?? { x: c % map.width, y: Math.floor(c / map.width), mask: 0, n: at };
          cell.mask |= bit;
          cells.set(c, cell);
        }
      }
    }
    if (cells.size > 0) out.push({ coil, flag, cells: [...cells.values()], at: g.flag(flag) ? -99 : -1 });
  }
  return out;
}

/** Keep up with the flags (once a frame): power that has just come on (or frost) starts running along it. */
export function watchWires(g: Game): void {
  for (const w of [...g.wires, ...g.chains, ...g.lines]) {
    const on = g.flag(w.flag);
    if (on && w.at === -1) {
      w.at = g.time;
      if (g.events) g.emit('wire', w.coil.x + TILE / 2, w.coil.y + TILE / 2, { kind: g.chains.includes(w) ? 'chain' : g.lines.includes(w) ? 'line' : 'wire', path: [...w.cells].sort((m, n) => m.n - n.n).flatMap((c) => [c.x * TILE + 8, c.y * TILE + 8]), who: 'thing', mat: 'metal', actor: w.coil });
    }
    else if (!on) w.at = -1;
  }
}
