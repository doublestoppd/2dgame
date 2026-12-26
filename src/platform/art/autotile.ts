// Render-time terrain dressing. Nothing here touches map data: the renderer
// asks, per visible cell, which look of a tile to draw and which small cached
// overlay pieces to lay over it, from the tile ids of the neighbouring cells.
//
//   * variants      - a position hash picks one of a tile's looks (TILE_VARIANTS)
//   * edge blending - ground "families" have a priority; a higher family creeps
//                     over the border of a lower one (grass over path, land
//                     over water with a wet bank and animated foam, snow lips,
//                     crust and glow on lava ...). The piece is drawn on the
//                     LOWER cell only, so every border is drawn exactly once.
//   * contact shade - solid blocks (walls, cliffs, roofs) cast a strip of shade
//                     down-right on the ground; trees, rocks and bushes get a
//                     soft blob under them.
//   * tall trees    - tree ids know their canopy id; lone swamp trees, palms
//                     and dead trees grow their top half without map data.
//
// Every piece is painted once into a small canvas and cached, so the per-frame
// cost is a handful of Map lookups and drawImage calls per visible cell.

import { TERRAIN } from '../../core/terrain';
import { TILE_BY_ID } from '../../core/tileset';
import { Pix, darken, hash, lighten, mix } from './draw';
import { CLIFF_E, CLIFF_N, CLIFF_S, CLIFF_TOP, CLIFF_W, cliffTop, GROUND_BASE, JOINED, TILE_PAINTERS, TILE_TOPS, TILE_VARIANTS } from './tiles';

export type Img = HTMLCanvasElement;

// ---------------------------------------------------------------- pixels -> canvas
const HEX6 = /^#[0-9a-fA-F]{6}$/;
const HEX8 = /^#[0-9a-fA-F]{8}$/;
function toCanvas(frames: Pix[]): Img | null {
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
type Kind = 'land' | 'water' | 'poison' | 'lava' | 'pit' | 'ice';
interface Family {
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
// low -> high priority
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
family(['sky', ...Array.from({ length: 40 }, (_, i) => `vista_${i % 10}${Math.floor(i / 10)}`)].join(' '), 22.5, 'hard', 'ice', { rim: '#9fc6dd', wet: '#9fc6dd' });
family('thaw', 12.5, 'grain', 'land', { rim: '#5f4a3e', wet: '#4a3a33' });
family('hollow', 9, 'grain', 'land', { rim: '#39465f', wet: '#2b3650' });
family('snow_path', 13, 'grain', 'land', { rim: '#a6c8db', wet: '#7fa9c7' });
family('dirt_path', 14, 'grain', 'land', { rim: '#cdb682', wet: '#a8935f' });
family('sand dune', 15, 'grain', 'land', { rim: '#cc9c58', wet: '#b3874c' });
family('ash', 16, 'grain', 'land', { rim: '#3b3742', wet: '#2a2630' });
family('highland', 17, 'grain', 'land', { rim: '#827e75', wet: '#5e5c5a' });
family('veil_ground veil_grass', 18, 'grain', 'land', { rim: '#4a3360', wet: '#33233f' });
family('marsh marsh_grass', 19, 'veg', 'land', { rim: '#5d7658', wet: '#4a5f4a', soft: true });
family('plains', 20, 'veg', 'land', { rim: '#9aa860', wet: '#7a6a3f' });
family('grass grass_flowers', 21, 'veg', 'land', { rim: '#7fae58', wet: '#7a6a3f' });
family('moss', 20.5, 'veg', 'land', { rim: '#587f48', wet: '#5a5a3a' });
family('tallgrass', 22, 'veg', 'land', { rim: '#5a964c', wet: '#6b5d38' });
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
const AUTO_TOP = new Set(['swamp_tree', 'palm', 'dead_tree']);
// [cx, cy, rx, ry] of the ground shade under an object, in tile pixels
const BLOBS: Record<string, readonly [number, number, number, number]> = {
  tree: [9.5, 14, 6.5, 2.4], pine: [9.5, 14.2, 5.5, 2], snow_pine: [9.5, 14.2, 5.5, 2], veil_tree: [9.5, 14, 6.5, 2.4], swamp_tree: [9.5, 14.4, 6.5, 2],
  palm: [10.5, 14.2, 4.5, 1.8], dead_tree: [10, 14.4, 4.5, 1.6], cactus: [9.5, 14.4, 5, 1.8], bush: [9, 14.2, 6.5, 2.2], snow_bush: [9, 14.2, 6.5, 2.2],
  rock: [9, 14.4, 6.5, 2], snow_rock: [9, 14.4, 6.5, 2], lava_rock: [9, 14.4, 6.5, 2], boulder: [9, 14.6, 7.5, 2], crystal: [9, 14.6, 6.5, 1.8], stump: [9, 14.2, 5.5, 2],
  fallen_log: [9, 12.4, 7, 2], ice_shard: [9, 14.6, 6.5, 1.8], dead_bush: [9.5, 14.4, 4, 1.4], thorn_bush: [9, 14.6, 6.5, 2], bones_big: [9, 14.4, 7.5, 1.8],
  hay_bale: [9, 14, 7, 2.2], pumpkin: [9, 14, 6, 2], berry_bush: [9, 14.2, 6.5, 2.2], sunflower: [9.5, 14.6, 3, 1.2], moss_rock: [9, 14.4, 6.5, 2], snowman: [9.5, 14.4, 5.5, 1.8],
  flower: [9.5, 14.4, 2.6, 1.1], mushroom: [9.5, 14.2, 4, 1.3],
};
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
    plain: def?.category === 'ground' && (def.frames ?? 1) === 1 ? 0.46 : 1 / variants,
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
  const h = hash(tx, ty, 911);
  if (h < t.plain) return 0;
  return Math.min(t.variants - 1, 1 + Math.floor(((h - t.plain) / (1 - t.plain)) * (t.variants - 1)));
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
      if (v & CLIFF_TOP) cliffTop(p, id, v);
      else paint(p, f, v);
      pix.push(p);
    }
    const image = toCanvas(pix);
    if (image) r = { image, frames };
  }
  variantCache.set(key, r);
  return r;
}

// ---------------------------------------------------------------- edge pieces
export const N = 1, E = 2, S = 4, W = 8, NE = 16, SE = 32, SW = 64, NW = 128;
/** A corner only matters when neither of its two edges is set. */
export function tidyMask(m: number): number {
  if (m & (N | E)) m &= ~NE;
  if (m & (S | E)) m &= ~SE;
  if (m & (S | W)) m &= ~SW;
  if (m & (N | W)) m &= ~NW;
  return m;
}

const LOOKS = 3;
/** How far the upper family reaches into the cell, per pixel along the border. Ends are fixed so neighbouring cells line up. */
function reach(style: Style, look: number): number[] {
  const w: number[] = [];
  for (let i = 0; i < 16; i++) {
    const s = Math.sin((Math.PI * i * (2 + look)) / 15) * (look % 2 ? -1 : 1);
    if (style === 'veg') {
      const j = i > 1 && i < 14 ? (hash(i, look, 700) < 0.22 ? 1 : hash(i, look, 701) < 0.14 ? -1 : 0) : 0;
      w.push(Math.max(1, Math.round(3 + s * 1.2 + j)));
    } else if (style === 'hard') w.push(0);
    else w.push(2.6 + s * 1.1);
  }
  return w;
}
const REACH: Record<string, number[][]> = {};
function reachOf(style: Style): number[][] {
  return (REACH[style] ??= [0, 1, 2].map((l) => reach(style, l)));
}

const FOAM = '#f0fbf6';
/** Paints the piece for family `o` creeping into a cell of family `u`. Returns false when nothing was drawn. */
function paintEdge(p: Pix, o: Family, u: Family, mask: number, look: number, f: number): boolean {
  const wt = reachOf(u.kind === 'pit' ? 'hard' : o.style)[look % LOOKS]!;
  const w0 = wt[0]!;
  const liquid = o.style === 'liquid';
  const light = u.kind === 'water' ? lighten(u.base, 0.3) : u.base;
  const halo = mix(u.base, GROUND_BASE.shallows!, 0.55);
  const lap = [0, 0.5, 1, 0.5][f & 3]!;
  let any = false;
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const dn = y + 0.5, ds = 15.5 - y, dw = x + 0.5, de = 15.5 - x;
      // signed distance to the creeping edge (negative = covered) and which side it came from
      let e = 99, dir = 0, a = 0;
      const take = (v: number, d: number, along: number): void => { if (v < e) { e = v; dir = d; a = along; } };
      if (mask & N) take(dn - wt[x]!, N, x);
      if (mask & S) take(ds - wt[x]!, S, x);
      if (mask & W) take(dw - wt[y]!, W, y);
      if (mask & E) take(de - wt[y]!, E, y);
      if (mask & NE) take(Math.hypot(de, dn) - w0, NE, x + y);
      if (mask & SE) take(Math.hypot(de, ds) - w0, SE, x - y + 16);
      if (mask & SW) take(Math.hypot(dw, ds) - w0, SW, x + y);
      if (mask & NW) take(Math.hypot(dw, dn) - w0, NW, x - y + 16);
      // fillet where two edges meet so inner corners are round
      const fillet = (d1: number, d2: number, d: number): void => {
        const c = 6;
        // only inside the corner square: further in, the cell is open water / open ground and must stay untouched
        if (d1 >= c || d2 >= c) return;
        take(c - w0 - Math.hypot(c - d1, c - d2), d, x + y);
      };
      if ((mask & N) && (mask & E)) fillet(dn, de, N);
      if ((mask & N) && (mask & W)) fillet(dn, dw, N);
      if ((mask & S) && (mask & E)) fillet(ds, de, S);
      if ((mask & S) && (mask & W)) fillet(ds, dw, S);
      if (e > 6) continue;
      const corner = dir >= NE;
      let c: string | null = null;
      if (liquid) {
        // shallows fading into deep water and the like: a short dithered fringe
        if (e < -0.8) c = o.base;
        else if (e < 0.4) c = mix(o.base, u.base, 0.4);
        else if (e < 1.4 && (x + y) % 2 === 0) c = mix(o.base, u.base, 0.7);
      } else if (u.kind === 'land' || u.kind === 'ice') {
        if (o.style === 'hard') continue;
        if (o.style === 'veg') {
          if (e < -1) c = o.base;
          else if (e < 0) c = o.rim;
          else if (e < 1.3 && hash(x, y, 710 + look) < 0.2) c = o.rim; // stray blades
          else if (e < 1 && (dir === N || dir === W)) c = mix(u.base, '#3a2f3a', 0.1); // the turf's own small shadow
        } else if (o.lip) {
          if (e < -1) c = o.base;
          else if (e < 0) c = o.rim;
          else if (e < 1 && (dir === N || dir === W || dir === NW)) c = mix(u.base, '#2f3a4a', 0.16);
        } else {
          if (e < -0.8) c = o.base;
          else if (e < 0.2) c = (x + y) % 2 === 0 ? o.base : o.rim;
          else if (e < 1.2 && (x + y) % 2 === 0) c = mix(o.base, u.base, 0.45);
        }
        if (u.kind === 'ice' && c === null && e < 1) c = '#f4fffb';
      } else if (u.kind === 'water' || u.kind === 'poison') {
        const hard = o.style === 'hard';
        // the bank facing us (land to the north) shows a taller face
        const bank = hard ? (dir === N ? 3 : dir === W ? 1 : 0) : dir === N ? 2 : 1;
        const g = hard ? e - bank : e; // distance past the waterline
        const foamOn = Math.sin(((a + f * 2) * Math.PI) / 4 + look * 2.1) > -0.25;
        if (hard && corner) {
          if (g < 1 && foamOn && u.kind === 'water') c = light;
        } else if (g < -bank - 1) c = hard ? null : o.base;
        else if (g < -bank) c = hard ? null : o.style === 'veg' ? o.rim : o.base;
        else if (g < 0) c = hard ? (g < -bank + 1 && dir === N ? darken(o.base, 0.28) : darken(o.base, 0.5)) : o.wet;
        else if (o.soft && u.kind === 'water') {
          // marsh sinks into the water: murky band, then a thinning dither and a faint moving glint, no surf
          const murk = mix(o.wet, u.base, 0.45);
          if (g < 1.2) c = murk;
          else if (g < 2.6 + lap * 0.6) c = (x + y) % 2 === 0 ? murk : mix(o.wet, u.base, 0.75);
          else if (g < 4.2 && (x + y * 3) % 4 === 0) c = mix(o.wet, u.base, 0.75);
          else if (g < 5.2 && foamOn && hash(x, y, 720 + look) < 0.12) c = light;
        } else if (u.kind === 'poison') {
          if (g < 1) c = foamOn ? '#c5e078' : '#4c6140';
          else if (g < 2 && (x + y) % 2 === 0) c = '#4c6140';
        } else if (g < lap) c = light;
        else if (g < lap + 1) c = foamOn ? FOAM : light;
        else if (u.base !== GROUND_BASE.shallows) {
          if (g < lap + 2.2) c = halo;
          else if (g < lap + 3.4 && (x + y) % 2 === 0) c = halo;
        } else if (g < lap + 2 && (x + y) % 2 === 0) c = light;
      } else if (u.kind === 'lava') {
        const hard = o.style === 'hard';
        const bank = hard ? (dir === N ? 3 : 0) : 1;
        const g = hard ? e - bank : e;
        if (hard && corner) { if (g < 1) c = '#f1a64e'; }
        else if (g < -bank - 1) c = hard ? null : g < -bank - 2 ? o.base : mix(o.base, '#c4693e', 0.3);
        else if (g < 0) c = hard ? mix(darken(o.base, 0.5), '#c4693e', dir === N && g >= -1 ? 0.35 : 0.1) : '#2a1c20';
        else if (g < 1) c = ['#fbe08a', '#fff3c0', '#fbe08a', '#f1a64e'][f & 3]!;
        else if (g < 2.2 && (x + y + (f >> 1)) % 2 === 0) c = '#f1a64e';
      }
      if (c !== null) { p.px(x, y, c); any = true; }
    }
  return any;
}

/** Does `o` leave a mark on a neighbouring cell of family `u`? */
export function creeps(o: Family, u: Family): boolean {
  if (o.pri <= u.pri) return false;
  if (u.kind === 'pit') return false; // pits and the void draw their own rims (tiles_dungeon.ts)
  if (o.style === 'hard' && (u.kind === 'land' || u.kind === 'ice')) return false;
  return true;
}

const edgeCache = new Map<number, { image: Img; frames: number } | null>();
/** Cached piece for family `o` over family `u` with border mask `mask`; `look` (0..2) varies the outline. */
export function edgeImage(o: Family, u: Family, mask: number, look: number): { image: Img; frames: number } | null {
  const key = ((o.idx * 256 + u.idx) * 256 + mask) * 4 + look;
  let r = edgeCache.get(key);
  if (r !== undefined) return r;
  r = null;
  const frames = !o.style.startsWith('liq') && (u.kind === 'water' || u.kind === 'lava' || u.kind === 'poison') ? 4 : 1;
  const pix: Pix[] = [];
  let any = false;
  for (let f = 0; f < frames; f++) {
    const p = new Pix(16, 16);
    if (paintEdge(p, o, u, mask, look, f)) any = true;
    pix.push(p);
  }
  if (any) {
    const image = toCanvas(pix);
    if (image) r = { image, frames };
  }
  edgeCache.set(key, r);
  return r;
}

// ---------------------------------------------------------------- shade
const SHADE = '#1f1a2440';
const SHADE_SOFT = '#1f1a2422';
const blockCache = new Map<number, Img | null>();
/** Shade on a ground cell from solid blocks to its west (1), north (2) and north-west (4). */
export function blockShade(mask: number): Img | null {
  let r = blockCache.get(mask);
  if (r !== undefined) return r;
  const p = new Pix(16, 16);
  const w = !!(mask & 1), n = !!(mask & 2), nw = !!(mask & 4);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      // light from the top-left: the shade starts a few pixels in unless the block continues round the corner
      const fromW = w && x < 4 && (nw || n || y >= 3 - x * 0.5);
      const fromN = n && y < 4 && (nw || w || x >= 3 - y * 0.5);
      const fromNW = !w && !n && nw && x < 3 && y < 3 && x + y < 3;
      if (!(fromW || fromN || fromNW)) continue;
      const d = Math.min(fromW ? x : 9, fromN ? y : 9, fromNW ? x + y + 1 : 9);
      p.px(x, y, d < 3 ? SHADE : SHADE_SOFT);
    }
  r = toCanvas([p]);
  blockCache.set(mask, r);
  return r;
}
const blobCache = new Map<string, Img | null>();
/** Soft shade under a tree, rock or bush (drawn on the ground before the object). */
export function blobShade(id: string, t: TileInfo): Img | null {
  let r = blobCache.get(id);
  if (r !== undefined) return r;
  r = null;
  if (t.blob) {
    const [cx, cy, rx, ry] = t.blob;
    const p = new Pix(16, 16);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = dx * dx + dy * dy;
        if (d <= 1) p.px(x, y, d < 0.6 ? SHADE : SHADE_SOFT);
      }
    r = toCanvas([p]);
  }
  blobCache.set(id, r);
  return r;
}

// ---------------------------------------------------------------- cliff lips
const lipCache = new Map<number, Img | null>();
/** The ground above a cliff hanging a little over its top edge. */
export function cliffLip(o: Family, look: number): Img | null {
  const key = o.idx * 4 + look;
  let r = lipCache.get(key);
  if (r !== undefined) return r;
  r = null;
  if (o.kind === 'land' && o.style !== 'hard') {
    const p = new Pix(16, 16);
    const wt = reachOf(o.style)[look % LOOKS]!;
    for (let x = 0; x < 16; x++) {
      const h = Math.max(2, Math.round(wt[x]!));
      for (let y = 0; y < h; y++) p.px(x, y, y === h - 1 ? o.rim : y === 0 ? lighten(o.base, 0.18) : o.base);
      p.px(x, h, '#1f1a2470');
      p.px(x, h + 1, '#1f1a2430');
    }
    r = toCanvas([p]);
  }
  lipCache.set(key, r);
  return r;
}

export { CLIFF_E, CLIFF_N, CLIFF_S, CLIFF_TOP, CLIFF_W, JOINED };
export type { Family };
