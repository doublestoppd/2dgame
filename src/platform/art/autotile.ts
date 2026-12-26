// Facts about tiles that the renderer asks for, and the small pieces it lays
// over them. Nothing here touches map data.
//
//   * families      - which grounds belong together and which lies on top
//                     (terrain.ts paints the borders between them)
//   * variants      - a position hash picks one of a tile's looks (TILE_VARIANTS)
//   * blobs         - trees, rocks and bushes get a soft blob of shade
//   * tall trees    - tree ids know their canopy id; lone swamp trees, palms
//                     and dead trees grow their top half without map data
//
// Every piece is painted once into a small canvas and cached.

import { TERRAIN } from '../../core/terrain';
import { TILE_BY_ID } from '../../core/tileset';
import { Pix, darken, hash, mix } from './draw';
import { GROUND_BASE, JOINED, QUADS, SHIFTS, groundLook, TILE_PAINTERS, TILE_TOPS, TILE_VARIANTS } from './tiles';

export type Img = HTMLCanvasElement;

// ---------------------------------------------------------------- pixels -> canvas
const HEX6 = /^#[0-9a-fA-F]{6}$/;
const HEX8 = /^#[0-9a-fA-F]{8}$/;
export function toCanvas(frames: Pix[]): Img | null {
  if (typeof document === 'undefined' || frames.length === 0) return null;
  const w = frames[0]!.w, h = frames[0]!.h;
  const cv = document.createElement('canvas');
  cv.width = w * frames.length;
  cv.height = h;
  const c = cv.getContext('2d');
  if (!c) return null;
  const img = c.createImageData(cv.width, h);
  const odd: [number, number, string][] = [];
  frames.forEach((p, f) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const col = p.d[y * w + x];
        if (col == null) continue;
        const i = (y * cv.width + f * w + x) * 4;
        if (HEX6.test(col) || HEX8.test(col)) {
          const n = parseInt(col.slice(1, 7), 16);
          img.data[i] = (n >> 16) & 255;
          img.data[i + 1] = (n >> 8) & 255;
          img.data[i + 2] = n & 255;
          img.data[i + 3] = col.length === 9 ? parseInt(col.slice(7), 16) : 255;
        } else odd.push([f * w + x, y, col]);
      }
  });
  c.putImageData(img, 0, 0);
  for (const [x, y, col] of odd) {
    c.fillStyle = col;
    c.fillRect(x, y, 1, 1);
  }
  return cv;
}

// ---------------------------------------------------------------- tile facts
type Style = 'veg' | 'grain' | 'hard' | 'liquid';
type Kind = 'land' | 'water' | 'poison' | 'lava' | 'pit' | 'ice' | 'sky';
export interface Family {
  idx: number;
  /** Higher creeps over lower; equal never blend. */
  pri: number;
  style: Style;
  kind: Kind;
  base: string;
  /** Edge shade of the family itself (grass rim, snow lip). */
  rim: string;
  /** Where it meets water: wet sand, dark earth. */
  wet: string;
  /** Crisp lip instead of a dithered fringe. */
  lip: boolean;
  /** Sinks into water without a foam line (marsh). */
  soft?: boolean;
}
const FAMILIES: Family[] = [];
const FAMILY_OF = new Map<string, Family>();
function family(ids: string, pri: number, style: Style, kind: Kind, o: { rim?: string; wet?: string; lip?: boolean; soft?: boolean } = {}): void {
  const list = ids.split(' ');
  const base = GROUND_BASE[list[0]!] ?? '#808080';
  const f: Family = { idx: FAMILIES.length, pri, style, kind, base, rim: o.rim ?? mix(base, '#3a2f3a', 0.22), wet: o.wet ?? mix(base, '#2f3a4a', 0.4), lip: o.lip ?? false, soft: o.soft ?? false };
  FAMILIES.push(f);
  for (const id of list) FAMILY_OF.set(id, f);
}
// low -> high priority: a higher one laps over the border of a lower one
family('void', 1, 'liquid', 'pit');
family('pit', 2, 'liquid', 'pit');
family('lava', 3, 'liquid', 'lava');
family('poison', 4, 'liquid', 'poison');
family('quagmire', 4.2, 'liquid', 'poison');
family('blackwater', 4.4, 'liquid', 'water');
family('water', 5, 'liquid', 'water');
family('current', 6, 'liquid', 'water');
family('shallows', 7, 'liquid', 'water');
family('ice', 8, 'grain', 'ice', { rim: '#f4fffb', wet: '#8fbcd4', lip: true });
const HARD_PRI = 10; // paved and built floors: every such id is its own family at this priority
family('obsidian', 11, 'grain', 'land', { rim: '#1f1b26', wet: '#17141b', lip: true });
family('farm', 12, 'grain', 'land', { rim: '#74502f', wet: '#5a3d27' });
family(['sky', ...Array.from({ length: 90 }, (_, i) => `abyss_${i % 10}${Math.floor(i / 10)}`)].join(' '), 22.5, 'hard', 'sky', { rim: '#9fc6dd', wet: '#9fc6dd' });
family('thaw', 12.5, 'grain', 'land', { rim: '#5f4a3e', wet: '#4a3a33' });
family('d03_floor', 12.7, 'grain', 'land', { rim: '#5a4230', wet: '#4a3a2c', soft: true });
family('cave_floor', 12.6, 'grain', 'land', { rim: '#4a4550', wet: '#35313d' });
family('hollow', 9, 'grain', 'land', { rim: '#39465f', wet: '#2b3650' });
family('snow_path', 13, 'grain', 'land', { rim: '#a6c8db', wet: '#7fa9c7' });
family('dirt_path', 14, 'grain', 'land', { rim: '#cdb682', wet: '#a8935f' });
family('sand dune', 15, 'grain', 'land', { rim: '#cc9c58', wet: '#b3874c' });
family('glass', 15.5, 'grain', 'land', { rim: '#4f6b4c', wet: '#3f5a48' }); // fused sand, a crust on the sand round it
family('ash', 16, 'grain', 'land', { rim: '#3b3742', wet: '#2a2630' });
family('highland', 17, 'grain', 'land', { rim: '#827e75', wet: '#5e5c5a' });
family('veil_ground veil_grass', 18, 'grain', 'land', { rim: '#4a3360', wet: '#33233f' });
family('marsh marsh_grass', 19, 'veg', 'land', { rim: '#5d7658', wet: '#4a5f4a', soft: true });
family('plains', 20, 'veg', 'land', { rim: '#9aa860', wet: '#7a6a3f' });
family('grass grass_flowers', 21, 'veg', 'land', { rim: '#7fae58', wet: '#7a6a3f' });
family('moss', 20.5, 'veg', 'land', { rim: '#587f48', wet: '#5a5a3a' });
family('tallgrass', 22, 'veg', 'land', { rim: '#5a964c', wet: '#6b5d38' });
family('dock_floor boards_old', 24, 'hard', 'land', { lip: true }); // boards lie on top of whatever grows beside them
family('snow', 23, 'grain', 'land', { rim: '#bcd6e2', wet: '#8fb4cc', lip: true });

/** Most common colour a painter lays down (the tile's base colour). */
function modeColour(id: string): string {
  const paint = TILE_PAINTERS[id];
  if (!paint) return '#808080';
  const p = new Pix(16, 16);
  paint(p, 0, 0);
  const n = new Map<string, number>();
  let best = '#808080', bestN = 0;
  for (const c of p.d) {
    if (c == null || !HEX6.test(c)) continue;
    const k = (n.get(c) ?? 0) + 1;
    n.set(c, k);
    if (k > bestN) { bestN = k; best = c; }
  }
  return best;
}
function familyFor(id: string): Family | null {
  const known = FAMILY_OF.get(id);
  if (known) return known;
  // (A puddle lies in its floor: no shore, no foam.)
  if (id.endsWith('_pond')) return familyFor(id.replace('_pond', '_floor'));
  const def = TILE_BY_ID.get(id);
  if (!def || def.category !== 'ground') return null;
  const byTerrain: Record<number, string> = { [TERRAIN.deep]: 'water', [TERRAIN.shallow]: 'shallows', [TERRAIN.current]: 'current', [TERRAIN.poison]: 'poison', [TERRAIN.lava]: 'lava', [TERRAIN.pit]: 'pit', [TERRAIN.ice]: 'ice' };
  const like = byTerrain[def.terrain];
  let f = like ? FAMILY_OF.get(like)! : null;
  if (!f && FAMILIES.length < 250) {
    const base = modeColour(id);
    f = { idx: FAMILIES.length, pri: HARD_PRI, style: 'hard', kind: 'land', base, rim: darken(base, 0.3), wet: darken(base, 0.5), lip: true };
    FAMILIES.push(f);
  }
  if (f) FAMILY_OF.set(id, f);
  return f;
}

/** 0 none, 1 soft blob under the object, 2 solid block that shades its right and lower neighbours. */
type Shade = 0 | 1 | 2;
export interface TileInfo {
  family: Family | null;
  variants: number;
  /** Chance of the plain look 0 (the rest share what is left). */
  plain: number;
  /** Four looks that make one large pattern (see QUADS). */
  quad: boolean;
  /** A bog: here and there an islet of moss or a ring of scum, over the pattern of four (six looks, see quagmire and poison). */
  tufts: boolean;
  /** Its looks may be moved a little (natural ground with something on it). */
  moves: boolean;
  /** Canopy id of a tree; `auto` trees grow it even where the map has none. */
  top: string | null;
  auto: boolean;
  /** Canopies take their variant from the tree one cell below. */
  canopy: boolean;
  cliff: boolean;
  nature: boolean;
  shade: Shade;
  blob: readonly [number, number, number, number] | null;
}
const AUTO_TOP = new Set(['swamp_tree', 'palm', 'dead_tree', 'mangrove']);
// [cx, cy, rx, ry] of the ground shade under an object, in tile pixels
const BLOBS: Record<string, readonly [number, number, number, number]> = {
  tree: [9.5, 14, 6.5, 2.4], pine: [9.5, 14.2, 5.5, 2], snow_pine: [9.5, 14.2, 5.5, 2], veil_tree: [9.5, 14, 6.5, 2.4], swamp_tree: [9.5, 14.4, 6.5, 2],
  palm: [10.5, 14.2, 4.5, 1.8], mangrove: [8.5, 14.2, 7, 2], dead_tree: [10, 14.4, 4.5, 1.6], cactus: [9.5, 14.4, 5, 1.8], bush: [9, 14.2, 6.5, 2.2], snow_bush: [9, 14.2, 6.5, 2.2],
  rock: [9, 14.4, 6.5, 2], snow_rock: [9, 14.4, 6.5, 2], lava_rock: [9, 14.4, 6.5, 2], boulder: [9, 14.6, 7.5, 2], crystal: [9, 14.6, 6.5, 1.8], stump: [9, 14.2, 5.5, 2],
  fallen_log: [9, 12.4, 7, 2], ice_shard: [9, 14.6, 6.5, 1.8], dead_bush: [9.5, 14.4, 4, 1.4], thorn_bush: [9, 14.6, 6.5, 2], bones_big: [9, 14.4, 7.5, 1.8],
  hay_bale: [9, 14, 7, 2.2], pumpkin: [9, 14, 6, 2], berry_bush: [9, 14.2, 6.5, 2.2], sunflower: [9.5, 14.6, 3, 1.2], moss_rock: [9, 14.4, 6.5, 2], snowman: [9.5, 14.4, 5.5, 1.8],
  flower: [9.5, 14.4, 2.6, 1.1], mushroom: [9.5, 14.2, 4, 1.3],
};
/** Grounds that are bare but for a mark now and then. */
const SCATTERED = new Set(['grass', 'plains', 'dirt_path', 'sand', 'snow', 'marsh', 'highland', 'ash', 'veil_ground', 'moss']);
const INFO = new Map<string, TileInfo>();
export function tileInfo(id: string): TileInfo {
  let t = INFO.get(id);
  if (t) return t;
  const def = TILE_BY_ID.get(id);
  const variants = TILE_VARIANTS[id] ?? 1;
  const top = TILE_TOPS[id] ?? null;
  let shade: Shade = BLOBS[id] ? 1 : 0;
  if (!shade && def && def.category === 'objects' && def.terrain === TERRAIN.solid) {
    // fully painted solid tiles are blocks (walls, cliffs, roofs)
    const paint = TILE_PAINTERS[id];
    if (paint) {
      const p = new Pix(16, 16);
      paint(p, 0, 0);
      if (p.d.every((c) => c != null)) shade = 2;
    }
  }
  t = {
    family: familyFor(id),
    variants,
    plain: def?.category === 'ground' && (def.frames ?? 1) === 1 ? (SCATTERED.has(id) ? 0.7 : 0.46) : 1 / variants,
    quad: QUADS.has(id),
    tufts: id === 'quagmire' || id === 'poison',
    moves: SCATTERED.has(id),
    top,
    auto: AUTO_TOP.has(id),
    canopy: Object.values(TILE_TOPS).includes(id),
    cliff: id.startsWith('cliff') && id !== 'cliff_stairs',
    nature: def?.group === 'nature' || def?.group === 'decor',
    shade,
    blob: BLOBS[id] ?? null,
  };
  INFO.set(id, t);
  return t;
}

/** Which of a tile's looks belongs at this cell. */
export function variantAt(t: TileInfo, tx: number, ty: number): number {
  if (t.variants <= 1) return 0;
  if (t.quad) return (tx & 1) + (ty & 1) * 2 + (t.tufts && hash(tx, ty, 915) < 0.24 ? 4 + 4 * Math.floor(hash(tx, ty, 916) * 6) : 0);
  const h = hash(tx, ty, 911);
  if (h < t.plain) return 0;
  const v = Math.min(t.variants - 1, 1 + Math.floor(((h - t.plain) / (1 - t.plain)) * (t.variants - 1)));
  // tufts and stones do not stand in the same spot of every tile
  return t.moves ? v + 8 * Math.floor(hash(tx, ty, 912) * SHIFTS.length) : v;
}

const variantCache = new Map<string, { image: Img; frames: number } | null>();
/** Image for look `v` of tile `id` (frames side by side), or null when there is none (use the plain tile). */
export function variantImage(id: string, v: number): { image: Img; frames: number } | null {
  const key = `${id}~${v}`;
  let r = variantCache.get(key);
  if (r !== undefined) return r;
  r = null;
  const paint = TILE_PAINTERS[id];
  if (paint) {
    const frames = TILE_BY_ID.get(id)?.frames ?? 1;
    const pix: Pix[] = [];
    for (let f = 0; f < frames; f++) {
      const p = new Pix(16, 16);
      if (tileInfo(id).moves) groundLook(paint, p, f, v);
      else paint(p, f, v);
      pix.push(p);
    }
    const image = toCanvas(pix);
    if (image) r = { image, frames };
  }
  variantCache.set(key, r);
  return r;
}

// ---------------------------------------------------------------- shade
const blobCache = new Map<string, Img | null>();
/** Soft shade under a tree, rock or bush (drawn on the ground before the object). */
export function blobShade(id: string, t: TileInfo, snow = false): Img | null {
  const key = snow ? `${id}*` : id;
  let r = blobCache.get(key);
  if (r !== undefined) return r;
  r = null;
  if (t.blob) {
    const [cx, cy, rx, ry] = t.blob;
    const p = new Pix(16, 16);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy;
        if (d <= 1) p.px(x, y, snow ? (d < 0.6 ? '#4d74a458' : '#4d74a42e') : d < 0.6 ? '#1f1a2440' : '#1f1a2422');
      }
    r = toCanvas([p]);
  }
  blobCache.set(key, r);
  return r;
}

export { JOINED };
