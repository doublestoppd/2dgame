// Which land the hero stands in, for ambience (tints, weather, small life).
// Works on the map of today, where the ground itself tells the region, and on
// the sheet of screens of the new overworld, whose map property `screens`
// holds one digit per 10 x 9 screen (see ow/ATLAS.md: 1 Willowbrook, 2 woods,
// 3 plains, 4 lake, 5 mountains, 6 snow, 7 desert and ash, 8 marsh and temple).

import { TILE } from '../../core/config';
import { getTileId } from '../../core/mapFormat';
import type { Game } from '../game';

export const REGION_IDS = [
  'willow', 'woods', 'plains', 'lake', 'mountain', 'snow', 'desert', 'ash', 'marsh', 'temple',
  'house', 'cave', 'icecave', 'd01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08', 'veil',
] as const;
export type RegionId = (typeof REGION_IDS)[number];

const DIGIT: Record<string, RegionId> = { 1: 'willow', 2: 'woods', 3: 'plains', 4: 'lake', 5: 'mountain', 6: 'snow', 7: 'desert', 8: 'marsh' };
const SCREEN_W = 10;
const SCREEN_H = 9;

/** Ground tile -> the land it speaks for ('' says nothing). */
const LAND: Record<string, RegionId> = {
  sand: 'desert', dune: 'desert', snow: 'snow', snow_path: 'snow', ice: 'snow', marsh: 'marsh', marsh_grass: 'marsh', ash: 'ash', obsidian: 'ash', lava: 'ash', highland: 'mountain',
  veil_ground: 'temple', veil_grass: 'temple', water: 'lake', shallows: 'lake',
};
const TREES = new Set(['tree', 'pine', 'swamp_tree', 'fern', 'toadstools', 'fallen_log']);

interface Memo { map: unknown; cell: number; id: RegionId }
const memo = new WeakMap<Game, Memo>();

/** The region around the hero. */
export function regionOf(g: Game): RegionId {
  const tx = Math.floor((g.p.x + 5) / TILE);
  const ty = Math.floor((g.p.y + 4) / TILE);
  const cell = Math.floor(ty / 3) * 1000 + Math.floor(tx / 3);
  const m = memo.get(g);
  if (m && m.map === g.map && m.cell === cell) return m.id;
  const id = regionAtTile(g, tx, ty);
  memo.set(g, { map: g.map, cell, id });
  return id;
}

export function regionAtTile(g: Game, tx: number, ty: number): RegionId {
  const map = g.map;
  const d = g.dungeonId;
  if (d !== '') return (REGION_IDS as readonly string[]).includes(d) ? (d as RegionId) : 'cave';
  if (map.id.startsWith('veil')) return 'veil';
  const screens = map.properties.screens;
  const sheet = typeof screens === 'string' && screens !== '';
  if (map.properties.world !== true && !sheet) {
    const floor = getTileId(map, 'ground', tx, ty) ?? '';
    if (floor.startsWith('icecave')) return 'icecave';
    if (/^house|wood_floor|carpet/.test(floor)) return 'house';
    if (/^cave|^d\d\d/.test(floor)) return 'cave';
  }
  let base: RegionId | null = null;
  if (sheet) {
    const c = screens[Math.floor(ty / SCREEN_H) * Math.floor(map.width / SCREEN_W) + Math.floor(tx / SCREEN_W)] ?? '';
    base = DIGIT[c] ?? null;
    // Two of the eight lands hold two moods: there the ground decides.
    if (base && base !== 'desert' && base !== 'marsh') return base;
  }
  const votes = new Map<RegionId, number>();
  let trees = 0;
  for (let y = ty - 6; y <= ty + 6; y++) {
    for (let x = tx - 7; x <= tx + 7; x++) {
      const land = LAND[getTileId(map, 'ground', x, y) ?? ''];
      if (land) votes.set(land, (votes.get(land) ?? 0) + 1);
      if (TREES.has(getTileId(map, 'objects', x, y) ?? '')) trees++;
    }
  }
  if (base === 'desert') return (votes.get('ash') ?? 0) > (votes.get('desert') ?? 0) ? 'ash' : 'desert';
  if (base === 'marsh') return (votes.get('temple') ?? 0) > (votes.get('marsh') ?? 0) ? 'temple' : 'marsh';
  let best: RegionId | null = null;
  for (const [k, n] of votes) if (n >= 45 && (best === null || n > votes.get(best)!)) best = k;
  if (best) return best;
  if (map.properties.world !== true) return 'house';
  if (trees >= 26) return 'woods';
  // Meadows: Willowbrook's own, or the plains further out.
  const home = map.entities.find((e) => e.id === 'start');
  return home && Math.hypot(home.x - tx, home.y - ty) < 34 ? 'willow' : 'plains';
}
