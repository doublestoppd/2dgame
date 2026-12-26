// Which land the hero stands in, for ambience (tints, weather, small life).
// The overworld is a sheet of screens and says so itself: one region digit per
// screen (src/core/world.ts, src/content/regions.json). Two of its eight lands
// hold two moods, desert and ash, marsh and the Veil's Edge. A region never
// changes inside a screen. Indoors the floor tells.

import { TILE } from '../../core/config';
import { getTileId } from '../../core/mapFormat';
import { hasScreens, regionAt, SCREEN_H, SCREEN_W, townAt } from '../../core/world';
import { REGIONS } from '../data';
import type { Game } from '../game';

export const REGION_IDS = [
  'willow', 'woods', 'plains', 'lake', 'mountain', 'snow', 'desert', 'ash', 'marsh', 'temple',
  'house', 'cave', 'icecave', 'd01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08', 'veil',
] as const;
export type RegionId = (typeof REGION_IDS)[number];

const DIGIT: Record<string, RegionId> = { 1: 'willow', 2: 'woods', 3: 'plains', 4: 'lake', 5: 'mountain', 6: 'snow', 7: 'desert', 8: 'marsh' };

/** Ground tile -> the land it speaks for ('' says nothing). */
const LAND: Record<string, RegionId> = {
  sand: 'desert', dune: 'desert', snow: 'snow', snow_path: 'snow', ice: 'snow', marsh: 'marsh', marsh_grass: 'marsh', ash: 'ash', obsidian: 'ash', lava: 'ash', highland: 'mountain',
  veil_ground: 'temple', veil_grass: 'temple', water: 'lake', shallows: 'lake', blackwater: 'marsh', quagmire: 'marsh', moss: 'woods',
};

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
  if (hasScreens(map)) {
    const digit = regionAt(map, tx, ty);
    const base = DIGIT[digit];
    if (!base) return 'plains';
    const col = Math.floor(tx / SCREEN_W);
    const east = REGIONS[digit]?.east;
    if (east) return col >= east.from ? 'temple' : base;
    if (base !== 'desert') return base;
    const votes = vote(g, col * SCREEN_W, Math.floor(ty / SCREEN_H) * SCREEN_H, SCREEN_W, SCREEN_H);
    return (votes.get('ash') ?? 0) > (votes.get('desert') ?? 0) ? 'ash' : 'desert';
  }
  const floor = getTileId(map, 'ground', tx, ty) ?? '';
  if (floor.startsWith('icecave')) return 'icecave';
  if (/^house|wood_floor|carpet|dock_floor|stone_floor/.test(floor)) return 'house';
  if (/^cave|^d\d\d|ruin_floor/.test(floor)) return 'cave';
  // A piece of open country that is a map of its own (the editor's, or an arena of the preview).
  let best: RegionId = 'willow';
  let most = 24;
  for (const [k, n] of vote(g, tx - 7, ty - 6, 15, 13)) if (n >= most) [best, most] = [k, n];
  return best;
}

function vote(g: Game, x0: number, y0: number, w: number, h: number): Map<RegionId, number> {
  const votes = new Map<RegionId, number>();
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const land = LAND[getTileId(g.map, 'ground', x, y) ?? ''];
      if (land) votes.set(land, (votes.get(land) ?? 0) + 1);
    }
  }
  return votes;
}

/** The settlement on whose screens the hero stands ('' out in the country). */
export const townOf = (g: Game): string => (g.map ? townAt(g.map, Math.floor((g.p.x + 5) / TILE), Math.floor((g.p.y + 4) / TILE)) : '');
