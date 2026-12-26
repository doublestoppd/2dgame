// The light of each place: the tint it lies in, how far lights glow there,
// and everything in it that shines by itself (lamps, lava, crystals, lit
// torches, shots, the breach). Tables first: tune them, not the code.

import { TILE, VIEW_H, VIEW_W } from '../../core/config';
import { cellIndex, inBounds, type LayerName } from '../../core/mapFormat';
import { regionOf, type RegionId } from '../../game/fx/regions';
import type { Game } from '../../game/game';
import type { Fx } from './core';

/** tint: what the picture is multiplied by ('#ffffff' leaves it alone). glow: how much lights add on top of it. */
export interface Air { tint: string; glow: number }
export const AIR: Record<RegionId, Air> = {
  willow: { tint: '#ffffff', glow: 0.3 }, plains: { tint: '#ffffff', glow: 0.3 }, woods: { tint: '#eef4e6', glow: 0.36 }, lake: { tint: '#f4fafe', glow: 0.32 }, mountain: { tint: '#f4f4fa', glow: 0.32 },
  snow: { tint: '#f0f6ff', glow: 0.3 }, desert: { tint: '#fff8e8', glow: 0.26 }, ash: { tint: '#f4e2dc', glow: 0.42 }, marsh: { tint: '#e8f0e4', glow: 0.4 }, temple: { tint: '#eee6fa', glow: 0.42 },
  house: { tint: '#fbf0e0', glow: 0.34 }, cave: { tint: '#d8d4e4', glow: 0.46 }, icecave: { tint: '#dce8f6', glow: 0.4 },
  d01: { tint: '#e2ecd8', glow: 0.46 }, d02: { tint: '#d8e8f0', glow: 0.46 }, d03: { tint: '#dcd4e8', glow: 0.5 }, d04: { tint: '#e4ecf6', glow: 0.42 }, d05: { tint: '#f6ead4', glow: 0.42 }, d06: { tint: '#dadcec', glow: 0.5 },
  d07: { tint: '#f2dcd0', glow: 0.5 }, d08: { tint: '#e2dcf4', glow: 0.5 }, veil: { tint: '#dcd2ee', glow: 0.52 },
};
/** Moods of the day, laid over the tint of the place out of doors. */
export type Mood = 'day' | 'evening' | 'night' | 'storm';
export const MOODS: Record<Mood, Air> = { day: { tint: '#ffffff', glow: 0 }, evening: { tint: '#ffd8b4', glow: 0.2 }, night: { tint: '#8c98cc', glow: 0.35 }, storm: { tint: '#bcc4d4', glow: 0.15 } };
/** A dark room: nothing but its pools of light. */
export const DARK: Air = { tint: '#201b2e', glow: 0.22 };

const INDOORS = new Set<RegionId>(['house', 'cave', 'icecave', 'd01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08', 'veil']);
let mood: Mood = 'day';
export function setMood(m: Mood): void {
  mood = m;
}

const mixed = new Map<string, string>();
function times(a: string, b: string): string {
  if (a === '#ffffff') return b;
  if (b === '#ffffff') return a;
  const key = a + b;
  let c = mixed.get(key);
  if (!c) {
    const ch = (s: string, i: number): number => parseInt(s.slice(i, i + 2), 16);
    c = `#${[1, 3, 5].map((i) => Math.round((ch(a, i) * ch(b, i)) / 255).toString(16).padStart(2, '0')).join('')}`;
    mixed.set(key, c);
  }
  return c;
}

const now: Air = { tint: '#ffffff', glow: 0.3 };
export function airOf(g: Game): Air {
  if (g.room?.dark && g.revealT <= 0) return DARK;
  const id = regionOf(g);
  const a = AIR[id];
  const m = INDOORS.has(id) ? MOODS.day : MOODS[mood];
  now.tint = times(a.tint, m.tint);
  now.glow = a.glow + m.glow;
  return now;
}

// --------------------------------------------------------------- what shines
export interface Shine { color: string; r: number; flicker?: boolean; /** only after dark */ late?: boolean; /** in a field of them, one tile in four is enough */ sparse?: boolean }
export const TILE_LIGHT: Record<string, Shine> = {
  lantern_post: { color: '#ffc870', r: 26, flicker: true }, lantern_hang: { color: '#ffc870', r: 24, flicker: true }, fireplace: { color: '#ff9a4a', r: 32, flicker: true }, forge_fire: { color: '#ff8a3a', r: 34, flicker: true }, cauldron: { color: '#8fe06a', r: 16, flicker: true },
  candle_cluster: { color: '#ffd28a', r: 18, flicker: true }, wall_torch_bracket: { color: '#ffab5a', r: 28, flicker: true }, wall_crystal: { color: '#a48cf0', r: 20 }, wall_magma_crack: { color: '#ff7a3a', r: 20, flicker: true }, magma_vent: { color: '#ff8a3a', r: 22, flicker: true },
  lava_vent: { color: '#ff8a3a', r: 26, flicker: true }, lava: { color: '#ff7a34', r: 24, flicker: true, sparse: true }, mushroom_glow: { color: '#7fe0c8', r: 18 }, crystal: { color: '#8ec8f4', r: 16 }, rift_shard: { color: '#b478f0', r: 22, flicker: true },
  rift_crack: { color: '#b06af0', r: 26, flicker: true }, wall_rift_seam: { color: '#b06af0', r: 24, flicker: true }, corruption: { color: '#8a4ac8', r: 16, sparse: true }, floor_rune: { color: '#8fb8f0', r: 14 }, wall_conduit_node: { color: '#ffe066', r: 16, flicker: true },
  ember_bloom: { color: '#ff9a4a', r: 12 }, veil_bloom: { color: '#c48af4', r: 12 }, wall_window_slit: { color: '#dce8f4', r: 16 }, window_wood: { color: '#ffcf7a', r: 20, late: true }, window_stone: { color: '#ffcf7a', r: 20, late: true }, ore_pile: { color: '#a48cf0', r: 12 },
};
const SHOT_LIGHT: Record<string, Shine> = {
  bolt: { color: '#8fe0ea', r: 14 }, orb: { color: '#e0668a', r: 14 }, frost: { color: '#abdcf0', r: 16 }, ice: { color: '#bfe9ee', r: 12 }, spore: { color: '#a8d070', r: 10 }, fire: { color: '#ff9a4a', r: 18, flicker: true }, rock: { color: '#c0b8a8', r: 10 }, void: { color: '#b06af0', r: 14 },
};
const BODY_LIGHT: Record<string, number> = { wisp: 18, crystal: 14 };
const FIRE = '#ffab5a';

interface Lit { x: number; y: number; s: Shine }
let cache: { map: unknown; tx: number; ty: number; n: number; patches: number; list: Lit[] } = { map: null, tx: -1, ty: -1, n: 0, patches: -1, list: [] };
const LAYERS: LayerName[] = ['ground', 'objects', 'foreground'];

/** Tiles in view that shine. Looked up again only when the camera crosses a tile or a patch changes. */
function tilesLit(g: Game): Lit[] {
  const tx = Math.floor(g.cam.x / TILE);
  const ty = Math.floor(g.cam.y / TILE);
  if (cache.map === g.map && cache.tx === tx && cache.ty === ty && cache.patches === g.flagVer) return cache.list;
  const map = g.map;
  const pal = map.palette.map((id) => TILE_LIGHT[id]);
  const list: Lit[] = [];
  for (let y = ty - 2; y <= ty + 10; y++) {
    for (let x = tx - 2; x <= tx + 11; x++) {
      if (!inBounds(map, x, y)) continue;
      const i = cellIndex(map, x, y);
      const p = g.patch.get(i);
      for (const layer of LAYERS) {
        const s = layer === 'ground' && p && p.tile !== '' ? TILE_LIGHT[p.tile] : pal[map.layers[layer][i]! - 1];
        if (!s || (s.sparse && ((x & 1) !== 0 || (y & 1) !== 0))) continue;
        list.push({ x: x * TILE + 8, y: y * TILE + 8, s });
      }
    }
  }
  cache = { map, tx, ty, n: list.length, patches: g.flagVer, list };
  return list;
}

/** Gather every light of this frame into the light map. */
export function gather(fx: Fx, g: Game): void {
  const L = fx.lights;
  L.begin();
  fx.shine();
  const beat = Math.floor(fx.now / 8);
  const flick = (s: Shine, i: number): number => (s.flicker && (beat * 7 + i * 3) % 5 < 2 ? s.r - 2 : s.r);
  const dark = g.room?.dark === true;
  if (dark && !g.p.hidden) L.add(g.p.x + 5, g.p.y + 2, 48, '#fff2dc', 0);
  let n = 0;
  for (const s of g.shots) {
    const l = SHOT_LIGHT[s.kind] ?? SHOT_LIGHT.orb!;
    if (fx.seen(s.x, s.y)) L.add(s.x, s.y, flick(l, n++), l.color, 0.8);
  }
  for (const a of g.actors) {
    if (a.off || a.remove || a.dead || a.x > g.cam.x + VIEW_W + 40 || a.x + a.w < g.cam.x - 40 || a.y > g.cam.y + VIEW_H + 40 || a.y + a.h < g.cam.y - 40) continue;
    const x = a.x + a.w / 2;
    const y = a.y + a.h / 2;
    n++;
    if (a.burn > 0) L.add(x, y, 20 + ((beat + n) % 2) * 2, FIRE, 0.7);
    switch (a.type) {
      case 'torch': if (a.d.lit === true) L.add(x, y - 4, 38 + ((beat + n) % 3 === 0 ? 2 : 0), FIRE, 0.8); break;
      case 'rest': L.add(x, y, 38 + ((beat + n) % 3 === 0 ? 2 : 0), FIRE, 0.8); break;
      case 'waystone': if (a.frame === 1) L.add(x, y, 24, '#8ecbf4', 0.6); break;
      case 'relic': if (a.d.shown === true) L.add(x, y, 30 + (beat % 4 < 2 ? 2 : 0), '#d8c8ff', 1); break;
      case 'conduit': if (a.frame > 0) L.add(x, y, 20 + ((beat + n) % 2) * 2, '#ffe066', 0.7); break;
      case 'switch': L.add(x, y, 14, a.frame > 0 ? '#ffd25a' : '#7fd6ea', 0.5); break;
      case 'enemy': {
        const r = BODY_LIGHT[a.def?.body ?? ''];
        if (r && a.def && !(a.def.ghost && g.revealT <= 0) && a.d.hid !== true) L.add(x, y, r, a.def.colors[0], 0.4);
        break;
      }
      default: break;
    }
  }
  const late = mood === 'evening' || mood === 'night';
  for (const t of tilesLit(g)) {
    n++;
    if (!t.s.late || late) L.add(t.x, t.y, flick(t.s, n), t.s.color, 0.7);
  }
}
