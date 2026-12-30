// The plates of the screens round the hero (plates.ts), painted in the time a
// frame leaves over: the side he is nearest to first, in a dungeon the corners
// as well (a large room moves two ways at once), and the place behind a door he
// is close to. When the picture slides on, everything is there.

import { VIEW_H, VIEW_W } from '../core/config';
import type { GameMap } from '../core/mapFormat';
import type { Game } from '../game/game';
import { plateReady, platesAhead } from './plates';

interface Door { x: number; y: number; map: GameMap; tx: number; ty: number }
const doors = new WeakMap<GameMap, Door[]>();
/** The ways out of a map, and the screen on which each of them arrives. */
export function doorsOf(g: Game): readonly Door[] {
  let list = doors.get(g.map);
  if (list) return list;
  doors.set(g.map, (list = []));
  for (const e of g.map.entities) {
    // (The ring in the floor of the last room lifts him to the front door.)
    const [map, spawn] = e.type === 'transition' ? [String(e.props.targetMap ?? ''), String(e.props.targetSpawn ?? '')] : e.type === 'wayring' ? ['overworld', `from_${String(e.props.dungeon ?? '')}`] : ['', ''];
    const to = map ? g.maps.get(map) : undefined, at = to?.entities.find((o) => o.id === spawn);
    if (to && at) list.push({ x: e.x * 16, y: e.y * 16, map: to, tx: Math.floor((at.x * 16) / VIEW_W) * VIEW_W, ty: Math.floor((at.y * 16) / VIEW_H) * VIEW_H });
  }
  return list;
}

const SIDES = [[0, -1, 'up'], [0, 1, 'down'], [1, 0, 'right'], [-1, 0, 'left']] as const, CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;
const far = [0, 0, 0, 0];
/** The next screen that is not painted yet, or null. Those that are are kept from being thrown out. */
export function nextPlate(g: Game): { map: GameMap; x: number; y: number } | null {
  const map = g.map, cx = Math.round(g.cam.x / VIEW_W) * VIEW_W, cy = Math.round(g.cam.y / VIEW_H) * VIEW_H, u = g.p.x + 5 - cx, v = g.p.y + 4 - cy;
  const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < map.width * 16 && y < map.height * 16;
  far[0] = v; far[1] = VIEW_H - v; far[2] = VIEW_W - u; far[3] = u;
  let best = -1, least = Infinity;
  for (let i = 0; i < 4; i++) {
    const s = SIDES[i]!, x = cx + s[0] * VIEW_W, y = cy + s[1] * VIEW_H, d = far[i]! - (g.p.facing === s[2] ? 60 : 0);
    if (inside(x, y) && !plateReady(map, x, y) && d < least) { least = d; best = i; }
  }
  if (best >= 0) return { map, x: cx + SIDES[best]![0] * VIEW_W, y: cy + SIDES[best]![1] * VIEW_H };
  if (map.kind !== 'overworld') for (const [a, b] of CORNERS) { const x = cx + a * VIEW_W, y = cy + b * VIEW_H; if (inside(x, y) && !plateReady(map, x, y)) return { map, x, y }; }
  // (Only the nearest door: what is wanted at one moment must fit into what is kept.)
  let door: Door | null = null, near = VIEW_W;
  for (const o of doorsOf(g)) { const d = Math.max(Math.abs(o.x - g.p.x), Math.abs(o.y - g.p.y)); if (d < near) { near = d; door = o; } }
  return door && !plateReady(door.map, door.tx, door.ty) ? { map: door.map, x: door.tx, y: door.ty } : null;
}

let job: Generator<void, void> | null = null, jobMap: GameMap | null = null;
/** Paint ahead for at most `ms`; returns the milliseconds it took. Nothing while the picture slides: that time belongs to the slide. */
export function preparePlates(g: Game, ms: number): number {
  if (g.slide || typeof document === 'undefined') return 0;
  const t0 = performance.now();
  if (jobMap !== g.map) { job = null; jobMap = g.map; }
  while (performance.now() - t0 < ms) {
    if (!job) {
      const n = nextPlate(g);
      if (!n) break;
      job = platesAhead(n.map, n.x, n.y, () => g.time);
    }
    if (job.next().done) job = null;
  }
  return performance.now() - t0;
}
