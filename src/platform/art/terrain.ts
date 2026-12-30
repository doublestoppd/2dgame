// Shapes of the land, painted from whole forms and not tile by tile.
//
// Three pieces are made here for a map cell: its ground (with every shore,
// brink and change of soil that runs through it), its rock (the part of a
// cliff that lies in it) and the shade that falls on it. Each is worked out in
// map pixels from the cells around it: the cells are softened into a smooth
// field, a slow wave is added, and the line where the field crosses the middle
// is the border. So a shore bends round its corners, runs through from cell to
// cell without a seam and never repeats itself.
//
// A piece is painted once and kept until a cell near it changes, so a frame
// costs a look-up and a blit, as with any other tile.

import type { GameMap, LayerName } from '../../core/mapFormat';
import { TILE_BY_ID } from '../../core/tileset';
import { tileInfo, variantAt, type Family, type Img } from './autotile';
import { Pix, hash } from './draw';
import { buildingVariantAt } from './tiles_buildings';
import { dungeonFrames, dungeonVariant } from './tiles_dungeon';
import { TILE_PAINTERS, groundLook } from './tiles';
import { hollowAt, mistOver, movingWater, underRock } from './water';

export interface Piece { image: Img; frames: number }

/** Open country: natural rock at every drop. Indoors and in dungeons floors end in masonry. */
export const isWild = (map: GameMap): boolean => map.kind === 'overworld';

// ---------------------------------------------------------------- colours as numbers
type C = number;
const hex = (s: string): C => parseInt(s.slice(1, 7), 16);
export function blend(a: C, b: C, t: number): C {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const r = (a >> 16) + (((b >> 16) - (a >> 16)) * t), g = ((a >> 8) & 255) + ((((b >> 8) & 255) - ((a >> 8) & 255)) * t), l = (a & 255) + (((b & 255) - (a & 255)) * t);
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(l);
}
const INK = hex('#150f1f'), CREAM = hex('#fff6e0');
const dim = (c: C, t: number): C => blend(c, INK, t);
const lit = (c: C, t: number): C => blend(c, CREAM, t);

/** A strip of frames of one cell, written pixel by pixel. */
export class Sheet {
  readonly d: Uint8ClampedArray;
  any = false;
  constructor(readonly frames: number) {
    this.d = new Uint8ClampedArray(16 * 16 * 4 * frames);
  }
  set(f: number, x: number, y: number, c: C, a = 255): void {
    const i = (y * 16 * this.frames + f * 16 + x) * 4;
    this.d[i] = c >> 16; this.d[i + 1] = (c >> 8) & 255; this.d[i + 2] = c & 255; this.d[i + 3] = a;
    this.any = true;
  }
  done(): Piece | null {
    if (!this.any || typeof document === 'undefined') return null;
    const cv = document.createElement('canvas');
    cv.width = 16 * this.frames;
    cv.height = 16;
    const c = cv.getContext('2d');
    if (!c) return null;
    const img = c.createImageData(cv.width, 16);
    img.data.set(this.d);
    c.putImageData(img, 0, 0);
    return { image: cv, frames: this.frames };
  }
}

// ---------------------------------------------------------------- noise and fields
/** Smooth 0..1 noise on a lattice of whole numbers. */
export function wave(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, seed), b = hash(x0 + 1, y0, seed), c = hash(x0, y0 + 1, seed), d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * u + (c + (d - c) * u - a - (b - a) * u) * v;
}
/** The slow wander of a border, in pixels: about -2.4 .. 2.4 over two tiles, with small bites in it. */
const wander = (wx: number, wy: number, seed: number): number => (wave(wx / 13, wy / 13, seed) - 0.5) * 4.2 + (wave(wx / 4.6, wy / 4.6, seed + 1) - 0.5) * 1.6;

/** Share of a tent of half-width `r` standing on pixel i (-1..16) that falls on the cell before, the own cell, the cell after. */
function tent(r: number): Float64Array[] {
  const area = (u: number): number => (u <= -r ? 0 : u >= r ? 1 : u < 0 ? (1 + u / r) ** 2 / 2 : 1 - (1 - u / r) ** 2 / 2);
  return [-1, 0, 1].map((k) => Float64Array.from({ length: 18 }, (_, i) => area(16 * k + 16 - (i - 0.5)) - area(16 * k - (i - 0.5))));
}
const R_GROUND = 11, R_ROCK = 6.5;
const W_GROUND = tent(R_GROUND), W_ROCK = tent(R_ROCK);
/** Distance to the border from a softened field (0.5 = on it, more = inside). */
function toDist(f: number, r: number): number {
  const a = Math.min(0.5, Math.abs(f - 0.5));
  const d = r * (1 - Math.sqrt(1 - 2 * a));
  return f >= 0.5 ? d : -d;
}
/** Softened field of nine cells (row by row, 1 = in) at pixel (x, y) of the middle one; x and y may be -1..16. */
function soft(o: ArrayLike<number>, w: Float64Array[], x: number, y: number): number {
  const a = w[0]!, b = w[1]!, c = w[2]!, i = x + 1, j = y + 1;
  return (o[0]! * a[i]! + o[1]! * b[i]! + o[2]! * c[i]!) * a[j]! + (o[3]! * a[i]! + o[4]! * b[i]! + o[5]! * c[i]!) * b[j]! + (o[6]! * a[i]! + o[7]! * b[i]! + o[8]! * c[i]!) * c[j]!;
}
/** Distance from pixel (x, y) of the middle cell to neighbour n of nine. */
function boxDist(n: number, x: number, y: number): number {
  const cx = (n % 3) * 16 - 16, cy = Math.floor(n / 3) * 16 - 16, px = x + 0.5, py = y + 0.5;
  return Math.hypot(Math.max(cx - px, 0, px - cx - 16), Math.max(cy - py, 0, py - cy - 16));
}

// ---------------------------------------------------------------- pictures of plain tiles, as numbers
const artCache = new Map<string, Int32Array[]>();
const HEX = /^#[0-9a-fA-F]{6}/;
/** Bare trodden earth of the marsh: nothing in it that shines like a find. */
TILE_PAINTERS.mud = (p, _f, v = 0) => {
  p.fill('#8d6d52');
  for (let i = 0; i < 9; i++) { const x = Math.floor(hash(i, v, 61) * 16), y = Math.floor(hash(i, v, 62) * 16); p.px(x, y, i < 6 ? '#83644a' : '#9a795d'); if (i < 5) p.px((x + 1) % 16, y, '#83644a'); }
  if (v === 1) { p.rect(5, 6, 5, 1, '#6d5240'); p.rect(4, 7, 6, 2, '#765944'); p.px(6, 7, '#8f9a90'); p.px(7, 7, '#7d867c'); p.rect(5, 9, 5, 1, '#9f8064'); }
  if (v === 2) { p.line(4, 10, 11, 8, '#5f4736'); p.px(8, 7, '#5f4736'); p.px(5, 11, '#a58468'); }
  if (v === 3) { for (const [x, y] of [[5, 5], [10, 10]] as const) { p.rect(x, y, 2, 2, '#765944'); p.rect(x, y + 2, 2, 1, '#9f8064'); } }
};
/** The pixels of one look of a ground tile, frame by frame. */
function art(id: string, v: number): Int32Array[] {
  const key = `${id}~${v}`;
  let r = artCache.get(key);
  if (r) return r;
  const n = TILE_BY_ID.get(id)?.frames ?? dungeonFrames(id) ?? 1, paint = TILE_PAINTERS[id];
  r = [];
  for (let f = 0; f < n; f++) {
    const p = new Pix(16, 16);
    if (paint) groundLook(paint, p, f, v);
    const own = hex(tileInfo(id).family?.base ?? '#808080');
    r.push(Int32Array.from(p.d, (c) => (c && HEX.test(c) ? hex(c) : own)));
  }
  artCache.set(key, r);
  return r;
}

// ---------------------------------------------------------------- what stands on a cell
export const at = (map: GameMap, layer: LayerName, x: number, y: number): string | null => {
  const r = map.layers[layer][y * map.width + x];
  return r ? (map.palette[r - 1] ?? null) : null;
};
/** A screen of the overworld is 10 x 9 cells; what lies on another one that is only empty dark is not there at all. */
function beyond(map: GameMap, x: number, y: number, fromX: number, fromY: number): boolean {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return true;
  if (!isWild(map) || (Math.floor(x / 10) === Math.floor(fromX / 10) && Math.floor(y / 9) === Math.floor(fromY / 9))) return false;
  // (the gorge with the melt at its foot runs on to the border of its screen; its wall does not turn a corner there)
  if (overMelt(map, x, y) !== overMelt(map, fromX, fromY)) return true;
  return at(map, 'ground', x, y) === 'void' && at(map, 'objects', x, y) === null;
}
/** A drop with lava right below it. */
const overMelt = (map: GameMap, x: number, y: number): boolean => at(map, 'ground', x, y) === 'pit' && y + 1 < map.height && at(map, 'ground', x, y + 1) === 'lava';
type Rock = 'cliff' | 'cliff_snow' | 'cliff_sand' | 'cliff_dark' | 'cliff_bluff' | 'ice';
const ROCKS: Record<string, Rock> = { cliff: 'cliff', cliff_snow: 'cliff_snow', cliff_sand: 'cliff_sand', cliff_dark: 'cliff_dark', cliff_bluff: 'cliff_bluff' };
/** The rock a cell is made of by its own tile, or null. Blue ice stands as rock outdoors; in its caves it is a wall. */
export function rockOf(map: GameMap, x: number, y: number): Rock | null {
  const id = at(map, 'objects', x, y);
  return id === null ? null : (ROCKS[id] ?? (id === 'icecave_wall' && isWild(map) ? 'ice' : null));
}
const OPENING = /^(cave_entrance|grottomouth_|lavacrack_|cave_shut|cliff_stairs|waterfall_|falls_|wall_waterfall$|vine_wall$)/;
const FALL = /^(waterfall_|falls_(?!veil))/;
const GROWS = /^(tree|pine|snow_pine|dead_tree|palm|swamp_tree|mangrove|bush|snow_bush|rock|snow_rock|moss_rock|lava_rock|boulder|dead_bush|ledge_pine)$/;
/** Is this mouth, stair or fall (one of a row of them) let into rock? */
function letIn(map: GameMap, x: number, y: number): boolean {
  for (const d of [-1, 1]) for (let i = x; i >= 0 && i < map.width; i += d) {
    if (rockOf(map, i, y) || (y > 0 && rockOf(map, i, y - 1))) return true;
    if (!OPENING.test(at(map, 'objects', i, y) ?? '')) break;
  }
  return false;
}
/** Rock, or something let into rock (a mouth, stairs, a fall), or a tree or stone that stands in the line of a wall. */
export function inMass(map: GameMap, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return false;
  if (rockOf(map, x, y)) return true;
  const id = at(map, 'objects', x, y);
  if (id === null) return false;
  if (OPENING.test(id)) return letIn(map, x, y);
  if (!GROWS.test(id)) return false;
  const is = (dx: number, dy: number): boolean => x + dx >= 0 && y + dy >= 0 && x + dx < map.width && y + dy < map.height && (rockOf(map, x + dx, y + dy) !== null || OPENING.test(at(map, 'objects', x + dx, y + dy) ?? ''));
  return (is(-1, 0) && is(1, 0)) || (is(0, -1) && is(0, 1));
}
const isFall = (map: GameMap, x: number, y: number): boolean => FALL.test(at(map, 'objects', x, y) ?? '') || FALL.test(at(map, 'foreground', x, y) ?? '');

// ---------------------------------------------------------------- pieces and when they are stale
interface Kept { sig: number; piece: Piece | null }
const keptGround = new WeakMap<GameMap, Map<number, Kept>>(), keptRock = new WeakMap<GameMap, Map<number, Kept>>(), keptShade = new WeakMap<GameMap, Map<number, Kept>>();
/** Cells kept of each kind: nine screens of them. (They are laid into plates, see plates.ts; the cells themselves are needed only when one is made again, and each is a canvas of its own.) */
export const KEEP = 810;
/** A number for the 5 x 5 cells round (tx, ty): a piece is good as long as it stays the same. */
function signature(map: GameMap, tx: number, ty: number): number {
  const g = map.layers.ground, o = map.layers.objects, w = map.width, h = map.height;
  let s = 17;
  for (let y = ty - 2; y <= ty + 2; y++)
    for (let x = tx - 2; x <= tx + 2; x++) {
      const i = x < 0 || y < 0 || x >= w || y >= h ? -1 : y * w + x;
      s = (Math.imul(s, 31) + (i < 0 ? 977 : g[i]!)) | 0;
      s = (Math.imul(s, 31) + (i < 0 ? 0 : o[i]!)) | 0;
    }
  return s;
}
const lately = new WeakMap<object, GameMap[]>();
export function keep(store: WeakMap<GameMap, Map<number, Kept>>, map: GameMap, tx: number, ty: number, paint: (map: GameMap, tx: number, ty: number) => Piece | null): Piece | null {
  // (Kept: the map he is on, the one behind the next door, and the one he came from. The one that was asked for last stands last.)
  let maps = lately.get(store);
  if (!maps) lately.set(store, (maps = []));
  if (maps[maps.length - 1] !== map) {
    const i = maps.indexOf(map);
    if (i >= 0) maps.splice(i, 1);
    if (maps.push(map) > 3) store.delete(maps.shift()!);
  }
  let m = store.get(map);
  if (!m) store.set(map, (m = new Map()));
  const key = ty * map.width + tx, sig = signature(map, tx, ty);
  const k = m.get(key);
  if (k && k.sig === sig) return k.piece;
  // (The oldest goes.)
  if (k) m.delete(key);
  else if (m.size >= KEEP) m.delete(m.keys().next().value!);
  const piece = paint(map, tx, ty);
  m.set(key, { sig, piece });
  return piece;
}
/** The ground of a cell with all that runs through it, or null when it is one plain thing (use the tile). */
export const groundPiece = (map: GameMap, tx: number, ty: number): Piece | null => keep(keptGround, map, tx, ty, paintGround);
/** The shade that rock, walls and pictures throw on the ground of a cell. */
export const shadePiece = (map: GameMap, tx: number, ty: number): Piece | null => keep(keptShade, map, tx, ty, paintShade);
/** The rock in a cell that belongs to a cliff. */
export const rockPiece = (map: GameMap, tx: number, ty: number): Piece | null => keep(keptRock, map, tx, ty, (m, x, y) => paintRock(m, x, y).done());

// ---------------------------------------------------------------- ground
interface Cell { fam: Family; id: string; liquid: boolean; hard: boolean; rock: boolean; bridge: boolean }
const LIQUID: Record<string, boolean> = { water: true, poison: true, lava: true, pit: true, sky: true };
function rawFamily(map: GameMap, x: number, y: number): [Family, string] | null {
  const id = at(map, 'ground', x, y);
  const f = id ? tileInfo(id).family : null;
  return f ? [f, id!] : null;
}
/** Soil of another country that would only show as a strip of a few pixels along the border of the screen: a meadow at the marsh, sand and grass at the far north-east. */
function foreign(map: GameMap, x: number, y: number, fx: number, fy: number): boolean {
  if (!isWild(map) || (Math.floor(x / 10) === Math.floor(fx / 10) && Math.floor(y / 9) === Math.floor(fy / 9))) return false;
  const own = at(map, 'ground', fx, fy) ?? '', other = at(map, 'ground', x, y) ?? '';
  // (the marsh ends at its east border, column 39: there its water does not show the meadow either)
  if (/^(marsh|quagmire|d03_floor)$/.test(own) || (fx === 39 && x === 40 && fy >= 63 && /water|cliff_dark/.test(own))) return /^(grass|grass_flowers|tallgrass|plains|path|sand)$/.test(other);
  // stones that close the upper or lower side of a screen lie in open water: no strip of the bank behind them
  if (/^reef/.test(at(map, 'objects', fx, fy) ?? '') && Math.floor(y / 9) !== Math.floor(fy / 9)) return !/^(water|shallows|current)$/.test(other);
  // (the open air beside the cornice runs on to the border of its screen, and does not show on the next)
  if (SKY.test(own) || SKY.test(other)) return true;
  // (snow and forest floor end with their screen: no scraps of them on a meadow, and no thread of meadow along the wood)
  if (GREEN.test(own) && (/^(snow|snow_path|ice)$/.test(other) || (GREEN.test(other) && (own === 'moss') !== (other === 'moss')))) return true;
  if (own === 'sand' && GREEN.test(other) && y > fy) return true;
  if (own === 'pit' && /^(water|shallows|current|ice|snow)$/.test(other)) return true;
  if (own === 'void') return y > fy && !/^(void|veil_|d08_)/.test(other);
  return /^d08_/.test(own) && /^(sand|dune|grass|highland)$/.test(other);
}
const GREEN = /^(grass|grass_flowers|tallgrass|moss)$/, SKY = /^(abyss|sky)/;
/** The brook of the woods (screens C3 to C7) winds more than other shores: its bed is a straight row of cells for five screens. */
const winding = (map: GameMap, wx: number, wy: number): number => (!isWild(map) || wx < 320 || wx >= 480 || wy < 288 || wy >= 1000 ? 0 : Math.max(-3.6, Math.min(3.6, (wave(wx / 41, wy / 13, 44) - 0.5) * 13)));
/** What the ground of a cell counts as for its neighbours. Rock that touches water stands in it; a fall is part of the river. */
function cellAt(map: GameMap, x: number, y: number, fx: number, fy: number): Cell | null {
  if (beyond(map, x, y, fx, fy) || foreign(map, x, y, fx, fy)) return null;
  if (y < fy && fy % 9 === 0 && isWild(map) && at(map, 'ground', x, y) === 'lava' && inMass(map, fx, fy)) return null; // (see the pool below)
  const raw = rawFamily(map, x, y);
  if (!raw) return null;
  let [fam, id] = raw;
  const rock = isWild(map) && inMass(map, x, y), pours = isWild(map) && FALL.test(at(map, 'objects', x, y) ?? '');
  if ((rock || pours) && !LIQUID[fam.kind]) {
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) {
      if (beyond(map, x + dx, y + dy, fx, fy) || (inMass(map, x + dx, y + dy) && !pours)) continue;
      const n = rawFamily(map, x + dx, y + dy);
      // (a pool ends on its own screen: its melt does not show behind the rock of the screen below)
      if (n?.[0].kind === 'lava' && dy < 0 && y % 9 === 0 && isWild(map)) continue;
      if (n && (n[0].kind === 'water' || n[0].kind === 'poison' || n[0].kind === 'lava')) { [fam, id] = n; break; }
    }
  }
  const wild = isWild(map);
  // (the ground behind a step that drops into water ends on the line of the step)
  const step = wild && !LIQUID[fam.kind] && id !== 'obsidian' && /^ledge_[we]/.test(at(map, 'objects', x, y) ?? '') && LIQUID[rawFamily(map, x + (/^ledge_w/.test(at(map, 'objects', x, y)!) ? -1 : 1), y)?.[0].kind ?? ''] === true;
  const hard = (fam.style === 'hard' && !(wild && /^(cobble|d07_floor)$/.test(id) && crumbles(map, x, y))) || step || (!wild && MUD.has(id));
  return { fam, id, liquid: !!LIQUID[fam.kind], hard, rock, bridge: false };
}
/** Floors of the marsh that are bare earth outdoors: their edges are soft. */
const MUD = new Set(['d03_floor', 'cave_floor']);

/** Paving that gives way: bare mud, bog, sand or rock lies beside it, so it ends stone by stone and not on a line. */
function crumbles(map: GameMap, x: number, y: number): boolean {
  const soils = x >= 120 && y >= 36 ? /^(sand|ash|obsidian|dirt_path|pit)$/ : /^(highland|sand|dune)$/;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    if (x + i < 0 || x + i >= map.width) continue;
    const g = at(map, 'ground', x + i, y + j) ?? '';
    // (what lies under a house or under the rock is nobody's edge)
    if (/^(quagmire|d03_floor)$/.test(g) || (soils.test(g) && !/^(wall_|roof_|window_|door_|front_|chimney|stone_wall)/.test(at(map, 'objects', x + i, y + j) ?? '') && !inMass(map, x + i, y + j))) return true;
  }
  return false;
}

// Size of the water a cell belongs to: surf breaks only on wide water and beside fast water.
const bodies = new WeakMap<GameMap, Uint8Array>();
function surfAt(map: GameMap, x: number, y: number): boolean {
  if (!isWild(map)) return true;
  let b = bodies.get(map);
  if (!b) {
    const n = map.width * map.height, wet = new Uint8Array(n), out = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const r = map.layers.ground[i], id = r ? map.palette[r - 1]! : '';
      wet[i] = id === 'water' || id === 'shallows' ? 1 : id === 'current' ? 2 : 0;
    }
    const seen = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      if (!wet[i] || seen[i]) continue;
      const list = [i];
      let fast = false, sea = false; // (the sea runs on into the empty dark at the rim of the map, or over its border)
      seen[i] = 1;
      for (let k = 0; k < list.length; k++) {
        const c = list[k]!, cx = c % map.width;
        if (wet[c] === 2) fast = true;
        const down = map.layers.ground[c + map.width];
        if (c >= n - map.width || (down && map.palette[down - 1] === 'void')) sea = true;
        for (const m of [cx > 0 ? c - 1 : -1, cx < map.width - 1 ? c + 1 : -1, c - map.width, c + map.width]) if (m >= 0 && m < n && wet[m] && !seen[m]) { seen[m] = 1; list.push(m); }
      }
      if (fast || sea || list.length >= 60) for (const c of list) out[c] = 1;
    }
    bodies.set(map, (b = out));
  }
  return b[y * map.width + x] === 1;
}

const SHALLOW = hex('#75b8cd'), MIDDLE = hex('#5f9dbf'), DEEP = hex('#4a82ad'), FOAM = hex('#f0fbf6');
const SNOWY = new Set(['snow', 'snow_path', 'ice', 'hollow']);
/** The rims of sand and of a dirt road (autotile.ts), by which the two are known. */
const SANDY = '#cc9c58', ROAD = '#cdb682';
export const isSnowy = (ground: string): boolean => SNOWY.has(ground);

function paintGround(map: GameMap, tx: number, ty: number): Piece | null {
  const wild = isWild(map);
  const here = cellAt(map, tx, ty, tx, ty);
  if (!here) return null;
  const own: Cell = here;
  const c: (Cell | null)[] = [];
  let mixed = false;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      let n = i || j ? cellAt(map, tx + i, ty + j, tx, ty) : own;
      // holes in dungeons have masonry of their own
      if (n && !wild && (n.fam.kind === 'pit') !== (own.fam.kind === 'pit')) n = null;
      n ??= own;
      c.push(n);
      if (n.fam !== own.fam || (n.rock !== own.rock && own.liquid && wild)) mixed = true;
    }
  if (!wild && own.fam.kind === 'pit') return null;
  // rock over water still needs its wet line, and a cell drawn as another ground than it is needs that picture
  const rawId = at(map, 'ground', tx, ty)!;
  const mud = wild && rawId === 'd03_floor';
  const looks = new Map<string, Int32Array[]>();
  /** How a ground lies in this cell: fast water runs along its bed, and stirs the calm beside it. */
  const lookFor = (id: string): Int32Array[] => {
    let l = looks.get(id);
    if (!l) looks.set(id, (l = (wild && movingWater(map, tx, ty, id, art(id, variantAt(tileInfo(id), tx, ty)))) || art(id, 0)));
    return l;
  };
  const stirred = wild && own.fam.kind === 'water' ? movingWater(map, tx, ty, own.id, art(own.id, variantAt(tileInfo(own.id), tx, ty))) : null;
  if (stirred) looks.set(own.id, stirred);
  const cave = wild && hollowAt(map, tx, ty), fog = wild ? mistOver(map, tx, ty) : null;
  const brink = wild && ty % 9 === 0 && ty > 0 && own.fam.style === 'veg' && at(map, 'ground', tx, ty - 1) === 'void' && Array.from({ length: 10 }, (_, i) => at(map, 'ground', tx - (tx % 10) + i, ty - 1)).some((q) => /^veil/.test(q ?? ''));
  if (!mixed && !stirred && own.id === rawId && !mud && !cave && !fog && !brink) return null;
  if (!mixed && own.rock && inMass(map, tx, ty) && !isFall(map, tx, ty) && !own.liquid) return null;

  if (stirred && !mixed && !fog) {
    // the middle of a stream: no bank and no depth to work out
    const whole = new Sheet(stirred.length);
    stirred.forEach((l, f) => l.forEach((q, i) => whole.set(f, i & 15, i >> 4, q)));
    return whole.done();
  }
  const gloom = wild && own.liquid ? underRock(map, tx, ty) : null;
  const deepIn = cave ? (ty > 1 && hollowAt(map, tx, ty - 1) ? 1 : 0) : -1;
  const WX = tx * 16, WY = ty * 16;
  const land = c.map((n) => (n!.liquid ? 0 : 1)), nLand = land.reduce<number>((a, b) => a + b, 0);
  const wet = land.map((v) => 1 - v);
  // the soils and the waters present, highest first
  const levels = (liquid: boolean): { fam: Family; hard: boolean; occ: number[]; near: Cell }[] => {
    const seen = new Map<Family, Cell>();
    for (const n of c) if (n!.liquid === liquid && !seen.has(n!.fam)) seen.set(n!.fam, n!);
    return [...seen.values()].sort((a, b) => b.fam.pri - a.fam.pri).map((n) => ({ fam: n.fam, hard: n.hard, occ: c.map((m) => (m!.liquid === liquid && m!.fam.pri >= n.fam.pri ? 1 : 0)), near: n }));
  };
  const mass = c.map((_, n) => (inMass(map, tx + (n % 3) - 1, ty + Math.floor(n / 3) - 1) ? 1 : 0)), stands = wild && c.some((n) => n!.rock && n!.liquid);
  const falls = c.map((_, n) => mass[n] === 1 && isFall(map, tx + (n % 3) - 1, ty + Math.floor(n / 3) - 1));
  const nearRock = (x: number, y: number): boolean => { let k = -1, d = 99; for (let n = 0; n < 9; n++) if (mass[n]) { const b = boxDist(n, x, y); if (b < d) { d = b; k = n; } } return k >= 0 && !falls[k]; };
  const soils = levels(false), waters = levels(true);
  const kinds = new Set(c.filter((n) => n!.liquid).map((n) => n!.fam.kind));
  const frames = fog || kinds.has('water') || kinds.has('lava') || kinds.has('poison') ? 4 : waters.some((w) => w.fam.kind === 'pit') && c.some((n) => n!.id === 'void') ? 2 : 1;
  const sheet = new Sheet(frames), bends: number[] = [];
  if (kinds.has('pit') || kinds.has('sky')) lookAround(map, tx, ty);
  const torn = [-1, 0, 1].some((j) => [-1, 0, 1].some((i) => tornAt(map, tx + i, ty + j, tx, ty)));
  const ownLook = stirred ?? lookOf(map, tx, ty, own.id === rawId ? rawId : null);
  const surf = own.liquid ? surfAt(map, tx, ty) : c.some((n, i) => n!.liquid && surfAt(map, Math.min(map.width - 1, Math.max(0, tx + (i % 3) - 1)), Math.min(map.height - 1, Math.max(0, ty + Math.floor(i / 3) - 1))));

  /** Colour of a soil or water as it lies there, without any border. */
  const tone = (n: { fam: Family; near: Cell }, i: number, f: number): C => {
    if (n.fam === own.fam && ownLook) return ownLook[f % ownLook.length]![i]!;
    if (wild && n.fam.kind === 'water') { const l = lookFor(n.near.id); return l[f % l.length]![i]!; }
    const a = art(n.near.id === 'd03_floor' && wild ? 'mud' : n.near.id, n.near.id !== own.id && tileInfo(n.near.id).quad ? (tx & 1) + (ty & 1) * 2 : 0);
    return a[f % a.length]![i]!;
  };
  const landDist = (x: number, y: number): [number, boolean] => {
    // built floors end on the straight line of their stones; everything else wanders
    if (own.hard && !own.liquid) {
      let d = 99;
      for (let n = 0; n < 9; n++) if (!land[n]) d = Math.min(d, boxDist(n, x, y));
      return [d, true];
    }
    if (own.liquid) {
      let d = 99, k = -1;
      for (let n = 0; n < 9; n++) if (land[n]) { const b = boxDist(n, x, y) - (c[n]!.hard ? 0.01 : 0); if (b < d) { d = b; k = n; } }
      if (k >= 0 && c[k]!.hard) return [-Math.max(0.5, d), true];
    }
    const wx = WX + x, wy = WY + y;
    const v = soft(land, W_GROUND, x, y);
    return [v < 0.0005 ? -99 : toDist(v, R_GROUND) + 2 + wander(wx, wy, 41) * (kinds.has('poison') ? 1.9 : torn ? TORN : 0.8) + (kinds.has('pit') ? 0 : winding(map, wx, wy)), false];
  };

  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const i = y * 16 + x, wx = WX + x, wy = WY + y;
      let D = 99, built = own.hard;
      if (nLand === 0) D = -99;
      else if (nLand < 9) [D, built] = landDist(x, y);
      if (own.fam.kind !== 'sky' && kinds.has('sky') && !own.liquid) D = Math.max(D, 0.6);
      let gx = 0, gy = 0;
      if (Math.abs(D) < 12) {
        gx = soft(land, W_GROUND, x + 1, y) - soft(land, W_GROUND, x - 1, y);
        gy = soft(land, W_GROUND, x, y + 1) - soft(land, W_GROUND, x, y - 1);
        const l = Math.hypot(gx, gy) || 1;
        gx /= l; gy /= l;
      }
      if (D > 0) {
        let col = soil(x, y, i, wx, wy, D, gx, gy);
        if (brink) {
          // a meadow whose upper edge has been torn off: the dark begins on this screen, not on the line between two
          const side = (n: number): boolean => at(map, 'ground', tx + n, ty - 1) === 'void', up = y - 3 - wander(wx, 0, 41) * 1.1 + (side(-1) ? 0 : Math.max(0, 6 - x)) + (side(1) ? 0 : Math.max(0, x - 9));
          if (up < 0) col = art('void', 0)[0]![i]!; else if (up < 1) col = lit(col, 0.16);
        }
        if (cave && deepIn >= 0) { col = ownLook?.[0]?.[i] ?? col; const v = y + deepIn * 16 + (wave(wx / 4, ty, 176) - 0.5) * 4; col = blend(col, hex('#120f1a'), v < 5 ? 0.86 : v < 10 ? 0.68 : v < 16 ? 0.46 : 0.26); }
        for (let f = 0; f < frames; f++) { const m = fog ? fog(wx, wy, f) : -1; sheet.set(f, x, y, m >= 0 ? m : col); }
        continue;
      }
      // ---- water, and what is drawn on it along the land
      const s = -D;
      let k = waters.length - 1, up = -99;
      if (waters.length > 1) {
        const all = soft(wet, W_GROUND, x, y) || 1;
        for (let n = 0; n < waters.length - 1; n++) {
          // (fast water has no edge: tongues of it run out into the calm, and eddies reach in)
          const eddy = waters[n]!.near.id === 'current' ? (wave(wx / 17, wy / 13, 66) - 0.5) * 15 + (wave(wx / 5, wy / 8, 67) - 0.5) * 5 : 0;
          const d = toDist(soft(waters[n]!.occ, W_GROUND, x, y) / all, R_GROUND) + wander(wx, wy, 60 + waters[n]!.fam.idx) * 1.1 + eddy;
          if (d > 0) { k = n; break; }
          up = Math.max(up, d);
        }
      }
      const w = waters[k]!;
      const near = nearest(c, x, y, (n) => !n.liquid);
      for (let f = 0; f < frames; f++) { const m = fog ? fog(wx, wy, f) : -1; sheet.set(f, x, y, m >= 0 ? m : liquid(w, up, k > 0 ? waters[k - 1]!.fam : null, s, gx, gy, built, near, x, y, i, wx, wy, f)); }
    }
  return sheet.done();

  function soil(x: number, y: number, i: number, wx: number, wy: number, D: number, gx: number, gy: number): C {
    // no snow lies between a wall and the open air under it
    if (own.fam.kind === 'sky' && y < 8) { const r = rockOf(map, tx, ty - 1); if (r) return blend(face(STONES[r], wx, wy, 9), hex('#aecfdc'), 0.08); }
    let k = soils.length - 1, d = 99, upD = -99, upK = -1;
    const dusty = wild && !own.hard && soils.some((q) => q.fam.rim === SANDY) && soils.some((q) => q.fam.rim === ROAD);
    if (soils.length > 1) {
      const all = soft(land, W_GROUND, x, y) || 1;
      for (let n = 0; n < soils.length; n++) {
        const l = soils[n]!;
        if (l.hard) {
          // stone against stone keeps its joint; stone against lower ground is straight
          if (own.hard) { k = soils.findIndex((q) => q.fam === own.fam); d = 99; break; }
          if (own.fam.pri > l.fam.pri) { if (own.liquid) { k = n; break; } }
          continue;
        }
        if (n === soils.length - 1) { k = n; d = 99; break; }
        let v: number;
        if (own.hard && !own.liquid) { v = 99; for (let q = 0; q < 9; q++) if (l.occ[q]) v = Math.min(v, boxDist(q, x, y)); v = reach(l.fam, wx, wy) + 0.4 - v; }
        else if (l.fam === own.fam && soils.slice(n + 1).every((q) => q.hard)) v = 9;
        else v = toDist(soft(l.occ, W_GROUND, x, y) / all, R_GROUND) + reach(l.fam, wx, wy);
        // the paving of the desert towns gives way stone by stone
        if (wx >= 1920 && wy >= 576 && soils[n + 1]!.near.id === 'cobble') v += (hash(Math.floor((wx + (wy & 4 ? 3 : 0)) / 5), wy >> 2, 78) - 0.5) * 5;
        // (a soil that only touches a corner does not run along the seam of two others)
        if (wild && l.fam !== own.fam && !c.some((q, w) => q!.fam === l.fam && boxDist(w, x, y) < 7)) continue;
        // beach and road are trodden into one another: grains, no line
        if (dusty && l.fam.rim === SANDY) v += (wave(wx / 3.2, wy / 2.3, 93) - 0.5) * 6 + (hash(wx, wy, 94) - 0.5) * 3.4;
        if (v > 0 || (!(own.hard && l.fam.rim === '#4a3360') && soils[soils.length - 1]!.near.id !== 'farm' && strewn(l.fam, v, wx, wy, soils[n + 1]?.near.id !== 'obsidian'))) { k = n; d = Math.max(v, 0); if (v <= 0) d = 9; break; }
        if (v > upD) { upD = v; upK = n; }
      }
    }
    const l = soils[k]!;
    // a paving in another cell than the own one shows the stone that lies nearest
    let col = l.hard && l.fam !== own.fam ? art(nearest(c, x, y, (n) => n.hard && !n.liquid)?.id ?? l.near.id, 0)[0]![i]! : tone(l, i, 0);
    const rim = hex(l.fam.rim);
    if (dusty && ((l.fam.rim === SANDY && soils[k + 1]?.fam.rim === ROAD) || (l.fam.rim === ROAD && upK >= 0 && soils[upK]!.fam.rim === SANDY))) {
      if (D > 90) return col;
    } else if (d < 1 && !l.hard) {
      // the edge of what lies on top: dark towards us, lit away from us
      const s = soft(l.occ, W_GROUND, x, y + 1) - soft(l.occ, W_GROUND, x, y - 1), r = soft(l.occ, W_GROUND, x + 1, y) - soft(l.occ, W_GROUND, x - 1, y);
      col = s + r * 0.6 > 0.01 ? (l.fam.lip ? (l.near.id === 'obsidian' ? lit(col, 0.2) : blend(col, 0xffffff, 0.7)) : lit(col, 0.12)) : rim;
    } else if (upK >= 0 && l.fam.kind === 'ice' && !soils[upK]!.fam.lip && upD > -2.4) {
      // frost where ice meets warmer ground
      if (upD > -1.1 || hash(wx >> 1, wy >> 1, 711) < 0.4) col = 0xf4fffb;
    } else if (upK >= 0 && soils[upK]!.near.id === 'glass' && upD > -3.4) {
      // the sand round the glass is scorched and caked
      col = upD > -1.6 || wave(wx / 3, wy / 3, 713) > 0.55 ? blend(col, hex('#6b4a34'), upD > -1.2 ? 0.62 : 0.34) : blend(col, hex('#8d5c3c'), 0.16);
    } else if (upK >= 0 && upD > -1.4) {
      const o = soils[upK]!, s = soft(o.occ, W_GROUND, x, y + 1) - soft(o.occ, W_GROUND, x, y - 1), r = soft(o.occ, W_GROUND, x + 1, y) - soft(o.occ, W_GROUND, x - 1, y);
      if (s + r * 0.6 < -0.01) col = blend(col, o.fam.lip ? hex('#5b7796') : hex('#3a2f3a'), o.fam.style === 'veg' ? 0.16 : 0.12);
      else if (o.fam.style === 'veg' && upD > -1 && hash(wx, wy, 710) < 0.12) col = hex(o.fam.rim);
    }
    if (D > 90 || l.hard || (stands && D < 3 && nearest(c, x, y, (n) => n.liquid)?.rock)) return col; // (under a rock there is no shore)
    return bank(col, l.fam, D, gx, gy, wx, wy);
  }
  /** The last pixels of land before a drop or a shore. */
  function bank(col: C, fam: Family, D: number, gx: number, gy: number, wx: number, wy: number): C {
    const front = gy < -0.35, dark = gx + gy < 0; // land lies north (we see its side) or west
    if (kinds.has('lava')) return D < 1.2 ? blend(col, hex('#2a1c20'), 0.72) : D < 2.6 + wander(wx, wy, 47) * 0.6 && fam.style === 'veg' ? blend(col, hex('#5a4034'), 0.55) : col;
    if (kinds.has('pit') || kinds.has('sky')) {
      if (fam.lip && fam.style !== 'hard') return D < 1 ? 0xffffff : col;
      if (fam.style === 'hard') return D < 1 ? (dark ? dim(col, 0.55) : lit(col, 0.3)) : col;
      return D < 1 ? (dark ? blend(col, hex(fam.wet), 0.55) : lit(col, 0.25)) : col;
    }
    if (fam.style === 'hard' && wx >= 1920 && kinds.has('water')) return col; // (Sunwell's basin has a kerb of its own)
    if (fam.style === 'hard') return D < 1 ? dim(col, 0.5) : D < 2 && dark ? dim(col, 0.2) : col; // broken paving
    if (fam.wet === '#17141b') return D < 1 ? (dark ? hex(fam.wet) : lit(col, 0.2)) : D < 2 && !dark ? lit(col, 0.08) : col; // black glass
    if (fam.lip) return D < 1 ? (front ? hex(fam.rim) : blend(col, 0xffffff, 0.8)) : col;
    if (fam.style === 'veg') return D < 1 ? (dark ? hex(fam.rim) : lit(col, 0.16)) : col;
    // sand and bare earth are wet along the water
    if (!/^#[d-f]/.test(fam.base) && fam.style === 'grain' && !MUD.has(own.id)) return D < 1 ? blend(col, hex(fam.wet), 0.5) : col; // bare rock
    const w = 1.6 + wave(wx / 9, wy / 9, 48) * 1.8;
    return D < w ? blend(col, hex(fam.wet), D < w - 1.1 ? 0.42 : 0.2) : col;
  }

  /** The slow bend of the depth lines, worked out once for all frames of a pixel. */
  function bend(i: number, wx: number, wy: number): number { return (bends[i] ??= wander(wx, wy, 52)); }
  function liquid(w: { fam: Family; near: Cell }, up: number, upFam: Family | null, s: number, gx: number, gy: number, built: boolean, near: Cell | null, x: number, y: number, i: number, wx: number, wy: number, f: number): C {
    const fam = w.fam, kind = fam.kind;
    let col = tone(w, i, f);
    if (kind === 'pit') return drop(map, tx, ty, x, y, w.near.id === 'void', col);
    if (kind === 'sky') return brow(map, tx, ty, x, y, col);
    const lap = [0, 0.7, 1.2, 0.6][f & 3]!, along = wave(wx / 6 + f * 0.35, wy / 6 - f * 0.2, 90);
    // rock that stands in it: a wet dark line and broken foam
    const rock = stands && nearRock(x, y) ? 0.2 - rockEdge(mass, x, y, wx, wy) : 99;
    // how much of the bank faces us
    const face = built ? (gy < -0.5 ? (land[1] ? 3 : 0) : gx < -0.5 && land[3] ? 1 : 0) : gy < -0.3 ? 1.2 + 1.2 * -gy : 0.8;
    if (fam.base === '#2c2b31' && gy < -0.3 && s < 4.6) {
      // cut peat: wet dark layers with the marks of the spade
      if (s < 0.9) return hex('#5f4a35');
      return ((wx % 6) + 6) % 6 === (Math.floor(wx / 6) & 1 ? 1 : 3) && s < 3.8 ? hex('#251a16') : hex(s < 2.4 ? '#4a3527' : '#382820');
    }
    let e = s - face;
    if (built && own.liquid) {
      // each straight side counts for itself, so that the lines meet in the corner
      e = 99;
      const py = y + 0.5, px = x + 0.5, is = (n: number): boolean => c[n] !== null && land[n] === 1 && c[n]!.hard;
      if (is(1)) e = Math.min(e, py - 3); else { if (is(0) && !is(3)) e = Math.min(e, Math.max(py - 3, px)); if (is(2) && !is(5)) e = Math.min(e, Math.max(py - 3, 16 - px)); }
      if (is(3)) e = Math.min(e, px - 1); if (is(5)) e = Math.min(e, 16 - px); if (is(7)) e = Math.min(e, 16 - py);
      if (is(6) && !is(3) && !is(7)) e = Math.min(e, Math.max(px - 1, 16 - py)); if (is(8) && !is(5) && !is(7)) e = Math.min(e, Math.max(16 - px, 16 - py));
      if (e > 50) e = s - face;
    }
    const soil0 = near ? hex(near.fam.base) : col;
    if (kind === 'lava') {
      if (s > 90) return rock < 1 ? hex('#2a1c20') : rock < 2 ? hex('#f1a64e') : col;
      if (e < 0) return built && gy < -0.5 ? blend(dim(soil0, 0.5), hex('#c4693e'), s > 2 ? 0.4 : 0.12) : hex(e < -1 ? '#3a2226' : '#5e2c26');
      if (e < 1) return hex(['#fbe08a', '#fff3c0', '#fbe08a', '#f1a64e'][f & 3]!);
      return e < 2.2 + along * 1.4 ? hex('#f1a64e') : col;
    }
    if (e < 0) {
      if (built) return near?.id === 'dock_floor' || near?.id === 'boards_old' ? (((wx % 8) + 8) % 8 < 2 && s < 3 ? hex('#6e5840') : hex('#2b4a63')) : gy < -0.5 && s < 1 ? dim(soil0, 0.28) : dim(soil0, 0.5);
      const wetC = hex(near?.fam.wet ?? '#5a4a3a');
      return s < 1 && gy < -0.3 ? wetC : dim(wetC, 0.22);
    }
    if (kind === 'poison' && upFam?.kind === 'water' && up > -4.6) {
      // scum thins out towards open water: a bright broken rim, then loose flecks
      const n = wave(wx / 2.6, wy / 2.2, 95);
      if (up > -1.2 + n * 0.5) return hex(w.near.id === 'quagmire' ? '#6b5847' : along > 0.62 ? '#a3b35a' : '#8a9a4c');
      if (up > -2.6 - n) return w.near.id === 'quagmire' ? col : blend(col, hex('#6f7f46'), 0.55);
    }
    if (kind === 'poison') return w.near.id === 'quagmire' ? (e < 1 ? hex('#6b5847') : e < 2.6 + along * 1.4 ? hex('#4a3c33') : col) : e < 1 ? hex('#8a9a4c') : e < 2.4 + along ? dim(col, 0.25) : col;
    if (fam.base === '#2c2b31') return e < 1 ? hex('#5f6466') : col; // black water: one thin wet line
    const shallow = fam.base === '#75b8cd', fast = fam.base === '#3f7ea8';
    const slow = bend(i, wx, wy);
    // where a stream comes out from under the rock it is dark, and no foam lies along the edge
    const g = gloom ? gloom(x, y) : 0;
    if (g > 0) return blend(col, 0x15263c, rock < 1.2 ? 0.85 : g);
    // depth: pale along the land, then the middle tone, then deep
    if (!shallow) {
      const a = surf ? 2 + slow * 0.6 : 0.4 + slow * 0.4, b = Math.min(7.6, surf ? 4.4 + slow * 0.8 : 4 + slow);
      const toShallow = upFam?.base === '#75b8cd' && up > -9 ? -up : 99;
      if (!fast && e < a) col = blend(col, SHALLOW, 0.92);
      else if (e < (fast ? 2.5 + slow * 0.5 : b) || toShallow < 4.6 + slow * 0.6) col = blend(col, fast ? DEEP : MIDDLE, fast ? 0.6 : 0.9);
    }
    if (surf || !wild) {
      if (rock < 1.4) return blend(DEEP, INK, 0.4);
      if (rock < 2.4 + lap * 0.6 && along > 0.4) return FOAM;
      if (rock < 4.4 + lap) col = blend(col, SHALLOW, 0.5);
      if (near?.fam.soft) return e < 1.4 ? blend(hex(near.fam.wet), col, 0.5) : col;
      if (e < lap) return blend(col, hex('#a9dcda'), 0.5);
      if (e < lap + 1.05) return along > 0.36 ? FOAM : blend(col, hex('#c9ebe8'), 0.6);
      if (surf && e > lap + 3.4 && e < lap + 4.4 && along > 0.62) return blend(col, FOAM, 0.5);
      return col;
    }
    // still water: no surf, only a dark wet rim with a thread of sky in it
    if (rock < 1.4) return blend(DEEP, INK, 0.4);
    if (rock < 2.4 && along > 0.5) return blend(col, hex('#c9ebe8'), 0.6);
    if (e < 1) return blend(near?.fam.soft ? hex(near.fam.wet) : dim(DEEP, 0.3), col, 0.25);
    if (e < 2 && gy > 0.3 && along > 0.5) return blend(col, hex('#c9ebe8'), 0.6);
    return col;
  }
}
/** Which picture a plain cell shows, as numbers. */
function lookOf(map: GameMap, tx: number, ty: number, id: string | null): Int32Array[] | null {
  if (!id) return null;
  if (id === 'd03_floor' && isWild(map)) return art('mud', hash(tx, ty, 911) < 0.62 ? 0 : 1 + Math.floor(hash(tx, ty, 912) * 3));
  const sprite = buildingVariantAt(dungeonVariant(id, { map, layer: 'ground', x: tx, y: ty }), map, 'ground', tx, ty);
  return sprite !== id ? art(sprite, 0) : art(id, variantAt(tileInfo(id), tx, ty));
}
function nearest(c: readonly (Cell | null)[], x: number, y: number, want: (n: Cell) => boolean): Cell | null {
  let best: Cell | null = null, d = 99;
  c.forEach((n, i) => { if (n && want(n)) { const b = boxDist(i, x, y); if (b < d) { d = b; best = n; } } });
  return best;
}
/** How far a soil laps over the lower one beside it. */
function reach(f: Family, wx: number, wy: number): number {
  const w = wander(wx, wy, 70 + f.idx);
  if (f.style === 'veg') return 1.4 + w * 0.75 + (hash(wx, wy, 700) < 0.14 ? 0.9 : 0);
  if (f.lip) return 1 + w * 1.25;
  return 0.8 + w * 1.15;
}
const ASH = tileInfo('ash').family!.base;
/** Loose patches of snow, sand, ash and veil growth ahead of their border. */
function strewn(f: Family, d: number, wx: number, wy: number, pale: boolean): boolean {
  if (f.style !== 'grain' || d < -7) return false;
  // ash blows out over the sand in flakes, thick along its border and thin farther out
  if (f.base === ASH && pale && wx >= 1920) return hash(Math.floor((wx + (wy >> 1)) / 3), wy >> 1, 76) < 0.62 + d * 0.085 && wave(wx / 6, wy / 4, 77) > 0.3 - d * 0.035;
  return wave(wx / 3.1, wy / 2.4, 74 + f.idx) > 0.83 - d * 0.02 && hash(Math.floor(wx / 5), Math.floor(wy / 4), 75) < 0.75;
}

// ---------------------------------------------------------------- drops: chasms, the void
/** Is the pixel at map position (wx, wy) land above a drop? */
function overDrop(wx: number, wy: number, fx: number, fy: number): number {
  const cx = Math.floor(wx / 16), cy = Math.floor(wy / 16);
  const k = around[(cy - fy + 2) * 5 + cx - fx + 2]!, o = k.o, own = k.own;
  if (own === 2) return 1;
  const x = wx - cx * 16, y = wy - cy * 16;
  let hardN = 99, below = false;
  if (k.hard) for (let n = 0; n < 9; n++) if (k.v[n] === 2) { const b = boxDist(n, x, y); if (b < hardN) { hardN = b; below = n > 5; } }
  // (chips of rock hang at the sides and under a paving, never loose above its upper edge)
  if (own === 0 && below) return -Math.max(hardN, 0.5);
  if (own === 0 && hardN < 2) return -hardN + (wave(wx / 5, wy / 5, 44) > 0.72 ? 1.2 : 0) - 0.01;
  const f = soft(o, W_GROUND, x, y);
  if (f < 0.02) return -9;
  if (f > 0.98) return 9;
  return toDist(f, R_GROUND) + 2 + wander(wx, wy, 41) * k.torn;
}
/** Where the ground has been torn off (the void, out of doors) its edge is broken; elsewhere it wanders a little. */
const TORN = 2.4;
const tornAt = (map: GameMap, x: number, y: number, fx: number, fy: number): boolean => isWild(map) && !beyond(map, x, y, fx, fy) && at(map, 'ground', x, y) === 'void';
/** What the cells round the one being painted are, for overDrop: worked out once for a piece. */
let around: { own: number; hard: boolean; v: number[]; o: number[]; torn: number }[] = [];
function lookAround(map: GameMap, fx: number, fy: number): void {
  const v: number[] = [], t: boolean[] = [];
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { v.push(dropCell(map, fx + i, fy + j, fx, fy)); t.push(tornAt(map, fx + i, fy + j, fx, fy)); }
  around = [];
  for (let j = 1; j <= 5; j++) for (let i = 1; i <= 5; i++) {
    const nine = [-8, -7, -6, -1, 0, 1, 6, 7, 8].map((d) => v[j * 7 + i + d]!);
    around.push({ own: nine[4]!, hard: nine.includes(2), v: nine, o: nine.map((k) => (k ? 1 : 0)), torn: [-8, -7, -6, -1, 0, 1, 6, 7, 8].some((d) => t[j * 7 + i + d]) ? TORN : 0.8 });
  }
}
/** 0 a drop, 1 ground or rock, 2 a paved floor. */
function dropCell(map: GameMap, x: number, y: number, fx: number, fy: number): number {
  if (beyond(map, x, y, fx, fy)) return 0;
  const n = cellAt(map, x, y, fx, fy);
  return !n || n.fam.kind === 'pit' || n.fam.kind === 'sky' ? 0 : n.hard ? 2 : 1;
}
const VEIL_ROCK: Stone = { hi: hex('#a58bc4'), light: hex('#7a5f98'), base: hex('#553d6e'), dark: hex('#382749'), crack: hex('#1c1229'), top: 0, topD: 0, topL: 0, spot: 0 };
function rockUnder(map: GameMap, x: number, y: number): Stone {
  const r = rockOf(map, x, y);
  if (r) return STONES[r];
  let id = at(map, 'ground', x, y) ?? '';
  // the land hangs a little over into the cell of the drop itself: ask whose land it is
  for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1]] as const) {
    if (id !== '' && !/^(void|pit|abyss)/.test(id)) break;
    if (x + dx >= 0 && x + dx < map.width) id = at(map, 'ground', x + dx, y + dy) ?? '';
  }
  if (map.id.startsWith('veil') && !/^d08/.test(id)) return VEIL_ROCK;
  if (/^(veil|hearth_)/.test(id)) return VEIL_ROCK;
  if (/^d08/.test(id)) return PALE;
  if (SNOWY.has(id)) return STONES.cliff_snow;
  if (/^(sand|dune)$/.test(id)) return STONES.cliff_sand;
  if (/^(ash|obsidian|d05_|d07_)/.test(id)) return STONES.cliff_dark;
  return STONES.cliff;
}
/** Under the last snow: the rock goes down and is lost in the haze, long before the land at its foot. */
function brow(map: GameMap, tx: number, ty: number, x: number, y: number, col: C): C {
  const wx = tx * 16 + x, wy = ty * 16 + y, high = 25 + (wave(wx / 6, 7, 84) - 0.5) * 10;
  for (let v = 1; v <= high; v++) {
    if (overDrop(wx, wy - v, tx, ty) <= 0) continue;
    const st = rockUnder(map, tx, Math.floor((wy - v - 2) / 16));
    const lip = 2 + Math.round(wave(wx / 5, 3, 85) * 2);
    if (v <= lip + 2) return hex(v === lip + 2 ? '#414e66' : v === lip + 1 ? '#7f97b2' : v === lip ? '#b9d0de' : '#ffffff'); // the snow hangs over the edge
    return blend(face(st, wx, wy, v), col, 0.12 + 0.88 * (v / high) ** 1.3);
  }
  for (let v = 1; v <= 3; v++) {
    if (overDrop(wx - v, wy, tx, ty) > 0) return blend(hex('#6f86a0'), col, v * 0.24 - 0.1);
    if (v <= 2 && overDrop(wx + v, wy, tx, ty) > 0) return hex(v === 1 ? '#ffffff' : '#7f97b2');
  }
  return col;
}
function drop(map: GameMap, tx: number, ty: number, x: number, y: number, isVoid: boolean, col: C): C {
  const wx = tx * 16 + x, wy = ty * 16 + y;
  // (a gorge with the melt at its foot is no bottomless one: the whole wall shows, lit from below)
  const melt = !isVoid && overMelt(map, tx, ty);
  // (a slit of one cell shows a narrow rim, and below it the dark: nobody would take it for ground)
  const slit = !isVoid && around[7]!.own !== 0 && around[17]!.own !== 0;
  // (so does a pocket at the side of a chasm)
  const pocket = !isVoid && around[7]!.own !== 0 && ((around[11]!.own === 0 && around[6]!.own === 0) || (around[13]!.own === 0 && around[8]!.own === 0));
  const high = melt ? 24 : slit || pocket ? 4.5 + (wave(wx / 5, ty, 81) - 0.5) * 3 : (isVoid ? 9 : 14) + (wave(wx / 5, ty, 81) - 0.5) * 7;
  for (let v = 1; v <= high; v++) {
    if (overDrop(wx, wy - v, tx, ty) <= 0) continue;
    const st = rockUnder(map, tx, Math.floor((wy - v - 2) / 16));
    if (v === 1) return dim(st.crack, 0.2);
    const c = face(st, wx, wy, v), k = v / high;
    if (melt) { const bright = ((c >> 8) & 255) > 70; return v > 14 ? blend(c, hex(bright ? '#f1a64e' : '#7a2e22'), 0.7) : v > 10 ? blend(c, hex(bright ? '#c4693e' : '#3a1c20'), bright ? 0.6 : 0.4) : blend(c, INK, k < 0.4 ? 0.05 : 0.18); }
    return blend(c, isVoid ? hex('#0b0812') : hex('#0e0b13'), k < 0.35 ? 0.12 : k < 0.68 ? 0.45 : 0.76);
  }
  const thick = 3 + Math.floor(wave(wx, wy / 4, 83) * 2.6);
  for (let v = 1; v <= thick; v++) {
    if (overDrop(wx - v, wy, tx, ty) > 0) return blend(face(rockUnder(map, tx - 1, ty), wx, wy, 6), INK, 0.1 + (v / thick) * 0.62);
    if (v <= 1 + Math.floor(wave(wx / 9, wy / 4, 89) * 4) && overDrop(wx + v, wy, tx, ty) > 0) return blend(rockUnder(map, tx + 1, ty)[v === 1 ? 'light' : 'dark'], INK, 0.3 + v * 0.12);
  }
  if (isVoid) {
    // clods that have come loose, still hanging near the land
    const gx = Math.floor(wx / 12), gy = Math.floor(wy / 12);
    if (hash(gx, gy, 85) < 0.3) {
      const px = gx * 12 + 3 + Math.floor(hash(gx, gy, 86) * 6), py = gy * 12 + 3 + Math.floor(hash(gx, gy, 87) * 6), r = 1.2 + hash(gx, gy, 88) * 1.3;
      const dx = wx + 0.5 - px, dy = (wy + 0.5 - py) * 1.25, d = Math.hypot(dx, dy);
      if (d < r) {
        let by = false;
        for (const [ox, oy] of [[-14, 0], [14, 0], [0, -20], [0, 12], [-9, -9], [9, -9]] as const) by ||= overDrop(wx + ox, wy + oy, tx, ty) > 0;
        if (by) return dy < -0.3 ? VEIL_ROCK.light : dx + dy > 0.6 ? VEIL_ROCK.dark : VEIL_ROCK.base;
      }
    }
    return col;
  }
  return col;
}

// ---------------------------------------------------------------- rock
interface Stone { hi: C; light: C; base: C; dark: C; crack: C; top: C; topD: C; topL: C; spot: C }
const stone9 = (hi: string, light: string, base: string, dark: string, crack: string, top: string, topD: string, topL: string, spot: string): Stone => ({ hi: hex(hi), light: hex(light), base: hex(base), dark: hex(dark), crack: hex(crack), top: hex(top), topD: hex(topD), topL: hex(topL), spot: hex(spot) });
const STONES: Record<Rock, Stone> = {
  cliff: stone9('#d6cebb', '#a89f8e', '#7f786d', '#5a544e', '#38343a', '#b9b2a1', '#a29b8c', '#dcd5c2', '#98a572'),
  cliff_snow: stone9('#f4fafa', '#b4c2d2', '#8291a8', '#5c6a83', '#414e66', '#d6e3ea', '#bfd0dd', '#fbffff', '#ffffff'),
  cliff_sand: stone9('#f3d49c', '#d9a96c', '#b98350', '#8d5c3c', '#6c4233', '#cf9558', '#b98148', '#f1cd92', '#dcae6e'),
  cliff_dark: stone9('#8a8096', '#5d5466', '#40384a', '#2a2530', '#16131b', '#665c6c', '#554c5c', '#8f8496', '#4a4550'),
  cliff_bluff: stone9('#dccfae', '#b3a387', '#8c7d66', '#64574a', '#3d3533', '#b9ae98', '#a49985', '#ded4bb', '#86a657'),
  ice: stone9('#ffffff', '#c3e3f1', '#94c2df', '#6796c4', '#4a78ab', '#cfe6f0', '#b2d3e4', '#ffffff', '#e9f6fa'),
};
const PALE = stone9('#ffffff', '#ddd6ea', '#b5abca', '#857a9f', '#4d4366', '#e8e2f0', '#d0c8de', '#ffffff', '#e8e2f0');
const RANK: Rock[] = ['cliff_snow', 'ice', 'cliff', 'cliff_bluff', 'cliff_sand', 'cliff_dark'];

/** Nearest and second nearest of scattered points: broken blocks with cracks between them. */
interface Block { e: number; dx: number; dy: number; n: number }
function blocks(wx: number, wy: number, w: number, h: number, seed: number, out: Block): void {
  const gx = Math.floor(wx / w), gy = Math.floor(wy / h);
  let a = 99, b = 99;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = gx + i, cy = gy + j;
      const px = (cx + 0.5 + (hash(cx, cy, seed) - 0.5) * 0.85 + (cy & 1 ? 0.25 : -0.25)) * w, py = (cy + 0.5 + (hash(cx, cy, seed + 1) - 0.5) * 0.8) * h;
      const ex = wx + 0.5 - px, ey = wy + 0.5 - py;
      const d = (Math.abs(ex) * 0.85) * (8 / w) + Math.abs(ey) * (8 / h) + 0.4 * Math.max(Math.abs(ex), Math.abs(ey)) + (ex * ey > 0 ? 0.12 * Math.abs(ey) : 0);
      if (d < a) { b = a; a = d; out.dx = ex; out.dy = ey; out.n = hash(cx, cy, seed + 2); } else if (d < b) b = d;
    }
  out.e = b - a;
}
const B1: Block = { e: 0, dx: 0, dy: 0, n: 0 }, B2: Block = { e: 0, dx: 0, dy: 0, n: 0 };
/** A pixel of a rock face at map position (wx, wy), `v` pixels below its upper edge. */
function face(st: Stone, wx: number, wy: number, v: number): C {
  if (st === STONES.cliff_sand) return beds(st, wx, wy, v);
  const dark = st === STONES.cliff_dark;
  if (st === STONES.ice) return prism(st, wx, wy, v);
  if (!dark) return crag(st, wx, wy);
  const w = 6, h = 10;
  blocks(wx, wy, w, h, 131, B1);
  const { e, dx, dy, n } = B1;
  if (e < 1) return dx * 0.6 + dy > 0 ? st.crack : st.dark;
  blocks(wx, wy - 1, w, h, 131, B2);
  const ledge = B2.n !== n || B2.e < 1; // the pixel above is another block: this one catches the light
  const s = dx * 0.75 * (8 / w) + dy * (7 / h);
  if (ledge && dx < w * 0.22) return st.hi;
  const body = n < 0.3 ? blend(st.base, st.dark, 0.25) : n > 0.72 ? blend(st.base, st.light, 0.3) : st.base;
  if (s < -1.7) return blend(st.light, body, 0.15);
  if (s > 2.3) return blend(st.dark, body, 0.2);
  return body;
}
/** Ice: tall leaning prisms, white along their left edge, deeper blue towards the foot. */
function prism(st: Stone, wx: number, wy: number, v: number): C {
  const u = wx + wy * 0.18, k = Math.floor(u / 7), at0 = k * 7 + Math.floor(hash(k, 1, 137) * 3), n = u < at0 ? k - 1 : k;
  const from = n * 7 + Math.floor(hash(n, 1, 137) * 3), to = (n + 1) * 7 + Math.floor(hash(n + 1, 1, 137) * 3), t = (u - from) / (to - from), tone = hash(n, 2, 137);
  if (u - from < 1) return st.hi;
  const body = blend(tone > 0.6 ? st.light : tone > 0.25 ? blend(st.light, st.base, 0.5) : st.base, st.dark, Math.min(0.5, v / 34));
  if (t > 0.74) return blend(body, st.dark, 0.45);
  const slant = Math.floor(hash(n, 3, 137) * 10) + 3;
  return Math.abs(v - slant + (u - from) * 0.8) < 0.6 ? st.hi : v < slant - (u - from) * 0.8 ? blend(body, st.hi, 0.3) : body;
}
/** Broken crag: leaning plates of uneven size, each with a lit edge, a flat front and a dark flank. */
function crag(st: Stone, wx: number, wy: number): C {
  const lean = (x: number, y: number, o: Block): void => blocks(x + y * 0.45, y - x * 0.12, 10.5, 9, 191, o);
  lean(wx, wy, B1);
  const { e, dx, dy, n } = B1;
  if (e < 0.75 && n < 0.8) return dx + dy > -1 ? st.crack : st.dark;
  lean(wx - 1, wy - 1, B2);
  const edge = B2.n !== n, body = n < 0.34 ? blend(st.base, st.dark, 0.3) : n > 0.7 ? blend(st.base, st.light, 0.35) : st.base;
  if (edge && dy < 1) return dx < 1 ? st.hi : st.light;
  // the fold between front and flank runs down at a slant of its own
  const fold = dx + dy * (0.35 + n * 0.5) - (n - 0.4) * 3;
  if (fold > 2.2) return blend(st.dark, body, 0.12);
  if (fold > 1.4 && n > 0.45) return st.light;
  if (dy - dx * 0.3 < -2.2) return blend(st.light, body, 0.25);
  return body;
}
/** Sandstone: beds that wander, thin out and break off, the upper ones jutting over their own shadow. */
function beds(st: Stone, wx: number, wy: number, v: number): C {
  const cleft = wave(wx / 7, 3 + Math.floor(wy / 16), 141);
  const bend = (wave(wx / 15, Math.floor(wy / 16), 142) - 0.5) * 3 + (hash(Math.floor(wx / 5), Math.floor(wy / 16), 143) < 0.3 ? 1 : 0);
  const q = v + bend, b = q < 5 ? 0 : q < 9.5 ? 1 : 2, top = q - [0, 5, 9.5][b]!;
  // clefts run through two beds and lean
  const lean = Math.floor(wx + (wy & 15) * 0.25), cl = hash(Math.floor(lean / 9), Math.floor(wy / 16), 144);
  if (b > 0 && cl < 0.42) {
    const cx = ((lean % 9) + 9) % 9;
    if (cx === 4) return st.crack;
    if (cx === 5) return st.light;
    if (cx === 3 && b === 2) return st.dark;
  }
  if (b > 0 && top < 1.4) return b === 1 ? st.crack : st.dark; // shadow under the bed above
  if (top >= 1.4 && top < 2.5 && b > 0 && cleft > 0.35) return st.light;
  const flat = b === 0 ? st.light : b === 1 ? st.base : blend(st.base, st.dark, 0.35);
  if (b === 0 && q > 3.6) return st.base;
  if (wave(wx / 6, wy / 2, 145) > 0.76) return blend(flat, st.dark, 0.35);
  return flat;
}

/** A pixel of the flat top at map position (wx, wy): broad slabs, a few joints, long calm stretches. */
function topOf(kind: Rock, wx: number, wy: number): C {
  const st = STONES[kind];
  blocks(wx, wy, 23, 19, 151, B1);
  const calm = wave(wx / 17, wy / 17, 152);
  if (kind === 'cliff_snow') {
    // drifts: a lit back, a soft shadow in front, long calm stretches
    if (wave(wx / 14, wy / 12, 154) > 0.46) {
      const r = (y: number): boolean => wave(wx / 13, y / 8, 153) > 0.55;
      if (r(wy) && !r(wy - 1)) return st.topL;
      if (r(wy) && !r(wy + 1)) return st.topD;
    }
    return st.top;
  }
  let c = B1.n < 0.33 ? blend(st.top, st.topD, 0.42) : B1.n > 0.75 ? blend(st.top, st.topL, 0.25) : st.top;
  if (B1.e < 1.5 && calm > 0.52) return B1.dy < 0 ? st.topD : blend(st.topD, st.dark, 0.35);
  if (B1.e < 3 && B1.dx + B1.dy < 0 && calm > 0.52) c = blend(c, st.topL, 0.45);
  // what grows or lies on it
  const g = wave(wx / 8, wy / 6.5, 155), veg = kind === 'cliff_bluff' ? 0.5 : kind === 'cliff' ? 0.78 : kind === 'cliff_sand' ? 0.76 : 0.8;
  if (kind !== 'ice' && g > veg) {
    const f = hash(wx, wy, 156);
    return g < veg + 0.035 ? blend(st.spot, st.topD, 0.45) : f < 0.1 ? lit(st.spot, 0.3) : f > 0.92 ? dim(st.spot, 0.18) : st.spot;
  }
  return c;
}

type Kinds = readonly (Rock | null)[];
/**
 * The kinds of rock round a cell, for kindAt. Where the rock changes with the screen, the change lies wholly in the lower
 * and in the right one of the two: no scraps of the neighbour's rock on the last row and column. `down` and `right` are
 * the same nine cells with the border one cell further on.
 */
interface Rocks { here: Kinds; down: Kinds | null; right: Kinds | null }
function rocksOf(map: GameMap, tx: number, ty: number, kinds: (Rock | null)[], own: Rock, wall: boolean): Rocks {
  if (!isWild(map)) return { here: kinds, down: null, right: null };
  const here = kinds.slice();
  if (ty % 9 === 8) for (let i = 6; i < 9; i++) if (here[i]) here[i] = here[i - 3] ?? own;
  if (tx % 10 === 9) for (let j = 2; j < 9; j += 3) if (here[j]) here[j] = here[j - 1] ?? own;
  // (a face that looks at us is of one stone from the border on: there is no room in it for a change)
  if (wall && ty % 9 === 0) for (const i of [0, 1, 2]) if (here[i]) here[i] = here[i + 3] ?? own;
  if (wall && tx % 10 === 0) for (const j of [0, 3, 6]) if (here[j]) here[j] = here[j + 1] ?? own;
  // (nothing comes over from a corner alone, unless the plateau goes on that way)
  if (ty % 9 === 0 && !here[1]) for (const i of [0, 2]) if (here[i] && !(here[i + 3] && inMass(map, tx + i - 1, ty + 1))) here[i] = own;
  if (tx % 10 === 0 && !here[3]) for (const j of [0, 6]) if (here[j]) here[j] = own;
  // (snow lies on top: no flakes of it in a face of bare rock below)
  if (wall && own !== 'cliff_snow') for (const i of [0, 1, 2]) if (here[i] === 'cliff_snow') here[i] = own;
  // (a ledge of a cell or two on the other side is too little to run on into this rock)
  if (tx % 10 === 0 && (!here[0] || !here[6])) for (const j of [0, 3, 6]) if (here[j]) here[j] = here[j + 1] ?? own;
  if (ty % 9 === 0 && (!here[0] || !here[2])) for (const i of [0, 1, 2]) if (here[i]) here[i] = here[i + 3] ?? own;
  const top = ty % 9 === 0 && ty > 0 && [0, 1, 2].some((n) => here[n] && here[n] !== own), left = tx % 10 === 0 && tx > 0 && [0, 3, 6].some((n) => here[n] && here[n] !== own);
  return { here, down: top ? here.map((k, n) => (n >= 3 && n < 6 ? k && (here[n - 3] ?? here[1] ?? k) : k)) : null, right: left ? here.map((k, n) => (n % 3 === 1 ? k && (here[n - 1] ?? here[3] ?? k) : k)) : null };
}
/** Which rock lies at a pixel: kinds run into one another in tongues and loose patches. */
function kindAt(rocks: Rocks, own: Rock, x: number, y: number, wx: number, wy: number): [Rock, number] {
  const { here: kinds, down, right } = rocks;
  let any = false;
  for (const k of kinds) if (k && k !== own) any = true;
  if (!any) return [own, 99];
  const present = RANK.filter((r) => kinds.includes(r));
  const v = down ? 1 - (y + 0.5) / 16 : 0, h = right ? 1 - (x + 0.5) / 16 : 0;
  const far = (ks: Kinds, r: number): number => toDist(soft(ks.map((k) => (k && RANK.indexOf(k) <= r ? 1 : 0)), W_GROUND, x, y) / (soft(ks.map((k) => (k ? 1 : 0)), W_GROUND, x, y) || 1), R_GROUND);
  let near = 99;
  const drifts = kinds.includes('cliff_sand'); // sandstone ends in connected tongues, without loose flakes
  // blue ice changes to rock along one line, the rock leaning over it: on a face it is steep and broken, on top a drift of snow
  if (kinds.includes('ice') && present.length === 2) {
    const r = RANK.indexOf(present[0]!), d = far(kinds, r) + (present[0] === 'ice' ? -2 : 2) + (wave(wx / 9, wy / 9, 167) - 0.5) * 5 + (wave(wx / 3.4, wy / 3.4, 168) - 0.5) * 2;
    return [present[d > 0 ? 0 : 1]!, Math.abs(d)];
  }
  for (let n = 0; n < present.length - 1; n++) {
    const r = RANK.indexOf(present[n]!);
    const d = far(kinds, r) * Math.max(0, 1 - v - h) + (down && v ? far(down, r) * v : 0) + (right && h ? far(right, r) * h : 0) + (wander(wx, wy, 160 + r) * 1.7 + (wave(wx / (drifts ? 11 : 7), wy / 7, 166) - 0.5) * (drifts ? 9 : 11)) * (1 + 8 * (v * (1 - v) + h * (1 - h)));
    // (nor does it leave loose flakes at the border of a screen)
    if (d > 0 || (d > -8 && !drifts && !down && !right && wave(wx / 3.4, wy / 2.6, 165) > 0.8 - d * 0.02)) return [present[n]!, Math.min(near, Math.abs(d))];
    near = Math.min(near, -d);
  }
  return [present[present.length - 1]!, near];
}

/** Distance from a pixel to the outline of a rock mass (more than 0: inside). */
function rockEdge(mass: readonly number[], x: number, y: number, wx: number, wy: number): number {
  return toDist(soft(mass, W_ROCK, x, y), R_ROCK) - 0.9 + (wave(wx / 5, wy / 5, 173) - 0.5) * 2;
}
const overAir = (map: GameMap, x: number, y: number): boolean => y < map.height && x >= 0 && x < map.width && /^(abyss|sky)/.test(at(map, 'ground', x, y) ?? '');
/** Does the rock of this cell hang over a dark passage? Then nothing of the ground shows between the two. */
const hollowUnder = (map: GameMap, x: number, y: number): boolean => isWild(map) && x >= 0 && x < map.width && y + 1 < map.height && inMass(map, x, y) && hollowAt(map, x, y + 1) && !inMass(map, x, y + 1);
/** Pixels of the top that still show in the cell of the wall when nothing lies behind it. */
const CREST = 5;
export function paintRock(map: GameMap, tx: number, ty: number): Sheet {
  const known: (boolean | undefined)[] = [], masses: (number[] | undefined)[] = [];
  const m = (dx: number, dy: number): boolean => (known[(dy + 2) * 5 + dx + 2] ??= beyond(map, tx + dx, ty + dy, tx, ty) || inMass(map, tx + dx, ty + dy));
  const mass: number[] = [], kinds: (Rock | null)[] = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    // (a wall over the open air goes on down: see brow)
    mass.push(m(i, j) || (j === 1 && m(i, 0) && (overAir(map, tx + i, ty + 1) || hollowUnder(map, tx + i, ty) || (isWild(map) && ty % 9 === 8))) ? 1 : 0);
    kinds.push(beyond(map, tx + i, ty + j, tx, ty) ? null : rockOf(map, tx + i, ty + j));
  }
  const own = kinds[4] ?? kinds.find((k) => k) ?? 'cliff';
  kinds[4] = own;
  // the upright face under the sandstone plateau is dark rock from top to foot: no sand hangs on it
  const faces: Rocks | null = own === 'cliff_dark' && kinds.includes('cliff_sand') ? { here: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => kinds[3 + (n % 3)]!), down: null, right: null } : null;
  /** Does the wall show in this cell of the mass (nothing of it below)? */
  const wall = (dx: number, dy: number): boolean => m(dx, dy) && !m(dx, dy + 1);
  const ownWall = wall(0, 0), under = m(0, 1) && !m(0, 2), rocks = rocksOf(map, tx, ty, kinds, own, ownWall);
  const g = cellAt(map, tx, ty, tx, ty), wet = !!g?.liquid;
  const WX = tx * 16, WY = ty * 16;
  /** Height of the brink above the bottom of row `ty + dy` in the pixel column, seen from that row's top. */
  const brink = (x: number, dy: number): number => {
    const base = (dx: number): number => (m(dx, dy - 1) ? 0 : CREST);
    let b = base(0);
    if (x < 5 && wall(-1, dy)) b += (base(-1) - b) * (0.5 - x / 10);
    if (x > 10 && wall(1, dy)) b += (base(1) - b) * (0.5 - (15 - x) / 10);
    const wx = WX + x, row = ty + dy;
    return Math.round(b + (wave(wx / 9, row * 3.7, 171) - 0.5) * 4.4 + (hash(Math.floor(wx / 4), row, 172) < 0.25 ? 1 : 0));
  };
  const air = overAir(map, tx, ty + 1) || hollowUnder(map, tx, ty);
  const sheet = new Sheet(1);
  // the pictures of the low steps that end at this cell, by side
  const steps: { i: number; j: number; p: Pix }[] = [];
  for (const [i, j, way] of [[-1, 0, 'ledge_s'], [1, 0, 'ledge_s'], [0, -1, 'ledge_w'], [0, -1, 'ledge_e'], [0, 1, 'ledge_w'], [0, 1, 'ledge_e']] as const) {
    if (at(map, 'objects', tx + i, ty + j) !== way || beyond(map, tx + i, ty + j, tx, ty) || !isWild(map)) continue;
    const p = new Pix(16, 16);
    TILE_PAINTERS[buildingVariantAt(way, map, 'objects', tx + i, ty + j)]?.(p, 0, 0);
    steps.push({ i, j, p });
  }
  /** What a step beside this cell shows here if it runs on (its last pixels, turned over): never further than half the cell. */
  function stepBeside(x: number, y: number): C | null {
    for (const { i, j, p } of steps) {
      if ((i < 0 && x > 7) || (i > 0 && x < 8) || (j < 0 && y > 7) || (j > 0 && y < 8)) continue;
      const c = p.get(i ? 15 - x : x, j ? 15 - y : y);
      if (c && HEX.test(c)) return hex(c);
    }
    return null;
  }
  for (let x = 0; x < 16; x++) {
    const b0 = ownWall ? brink(x, 0) : 99, b1 = under ? 16 + brink(x, 1) : 99;
    for (let y = 0; y < 16; y++) {
      const wx = WX + x, wy = WY + y;
      const F = soft(mass, W_ROCK, x, y);
      let gx = soft(mass, W_ROCK, x + 1, y) - soft(mass, W_ROCK, x - 1, y), gy = soft(mass, W_ROCK, x, y + 1) - soft(mass, W_ROCK, x, y - 1);
      const l = Math.hypot(gx, gy);
      if (l > 0.001) { gx /= l; gy /= l; }
      const v = ownWall ? y - b0 : under ? y - b1 : -99; // pixels below the brink
      const inWall = v >= 0;
      let d = rockEdge(mass, x, y, wx, wy);
      if (ownWall) d -= Math.abs(gx) * (y / 16) * 1.6;
      if (F > 0.999) d = 9;
      if (d <= 0) {
        // outside: a low step that runs up to the rock goes on to its outline ...
        const c = stepBeside(x, y);
        if (c !== null) { sheet.set(0, x, y, c); continue; }
        // ... and else only the shade at the foot and on the far side
        if (!wet && g?.fam.kind !== 'sky' && g?.fam.kind !== 'pit') { const k = shadeAt(map, tx, ty, wx, wy, masses); if (k) shadeOn(sheet, x, y, k, SNOWY.has(g?.id ?? '')); }
        continue;
      }
      const [kind, seam] = kindAt(inWall && faces ? faces : rocks, own, x, y, wx, wy), st = STONES[kind];
      let c: C;
      if (inWall) {
        c = face(st, wx, wy, v);
        const h = 16 - (ownWall ? b0 : b1 - 16);
        if (v < 1) c = st.crack;
        else if (v < 2) c = blend(c, st.dark, 0.6);
        if (kind === 'cliff_snow') { const cap = (m(0, -1) || !ownWall ? 3 : 1.2) + wave(wx / 3.5, ty, 174) * 3; if (v < cap) c = v < cap - 1.6 ? st.hi : v < cap - 0.8 ? hex('#dce9ef') : hex('#a9bdd0'); }
        const low = h - v;
        if (ownWall && low < 5 && !air) c = blend(c, st.crack, low < 2.5 ? 0.42 : 0.2);
        if (d < 1) c = st.crack;
        else if (gx < -0.45 && d < 4.2) c = blend(c, st.crack, d < 2.4 ? 0.55 : 0.32);
        else if (gx > 0.45 && d < 2.6) c = blend(c, st.hi, 0.45);
        if (seam < 0.9) c = st.crack;
        // the plateau beside us comes further forward: we stand in its shade
        if (ownWall && !wall(-1, 0) && m(-1, 0) && x < 4) c = blend(c, st.crack, x < 1 ? 0.8 : x < 3 ? 0.42 : 0.22);
        if (ownWall && !wall(1, 0) && m(1, 0) && x > 14) c = st.crack;
      } else {
        c = topOf(kind, wx, wy);
        if (rocks.here.includes('ice') && seam < 2.4) c = kind === 'ice' ? blend(c, STONES.ice.dark, seam < 1.2 ? 0.34 : 0.14) : seam < 1.4 ? st.hi : c;
        const toBrink = -v;
        if (toBrink <= 1) c = st.hi;
        else if (toBrink <= 2 && wave(wx / 4, wy, 175) > 0.38) c = blend(st.topL, c, 0.35);
        // the way the top ends: a raised lit rim behind, a lit side to the left, a dark one to the right
        if (d < 1) c = st.crack;
        else if (kind === 'ice' && Math.abs(gx) > 0.45 && Math.abs(gx) >= Math.abs(gy) * 0.8) {
          // the side of the ice: clear blue, deep in the shade and bright towards the light, a white edge on top of it
          const wide = 5.4 + (wave(wy / 4, tx, 169) - 0.5) * 1.6;
          if (d < wide) c = gx < 0 ? blend(face(st, wx * 0.5, wy, 8), st.crack, d < 2.4 ? 0.62 : 0.4) : blend(face(st, wx * 0.5, wy, 3), st.dark, d < 2 ? 0.45 : 0.16); else if (d < wide + 1.2) c = st.hi;
        }
        else if (gx < -0.45 && Math.abs(gx) >= Math.abs(gy) * 0.8) { if (d < 3.6) c = blend(face(st, wx, wy, 6), st.crack, 0.38); else if (d < 4.6) c = st.topL; }
        else if (gx > 0.45 && Math.abs(gx) >= Math.abs(gy) * 0.8) { if (d < 2.4) c = blend(st.light, st.hi, 0.35); else if (d < 3.4) c = st.topL; }
        else if (gy > 0.3) { if (d < 2.7) c = st.topL; else if (d < 3.7) c = blend(c, st.topD, 0.8); }
        // a wall that ends beside this top
        if (!ownWall && wall(-1, 0) && y > brinkOf(-1)) { if (x < 1) c = st.crack; else if (x < 2.2) c = st.hi; }
        if (!ownWall && wall(1, 0) && y > brinkOf(1)) { if (x > 14) c = st.crack; else if (x > 13) c = st.topL; }
      }
      sheet.set(0, x, y, c);
    }
  }
  if (ownWall && !wet && !air) stones();
  return sheet;

  function brinkOf(dx: number): number { return m(dx, -1) ? 1 : CREST + 1; }
  /** What has come down lies at the foot. */
  function stones(): void {
    const st = STONES[own];
    for (let n = 0; n < 2; n++) {
      if (hash(tx * 2 + n, ty, 181) > 0.5) continue;
      const w = 3 + Math.floor(hash(tx * 2 + n, ty, 182) * 3), px = n * 8 + 1 + Math.floor(hash(tx * 2 + n, ty, 183) * (8 - w)), h = w > 3 ? 3 : 2;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        if ((j === 0 && (i === 0 || i === w - 1)) || px + i > 15) continue;
        sheet.set(0, px + i, 16 - h + j, j === 0 ? st.hi : i === w - 1 || j === h - 1 ? st.dark : i < 2 ? st.light : st.base);
      }
      sheet.set(0, Math.min(15, px + w), 15, st.crack, 130);
    }
  }
}

// ---------------------------------------------------------------- shade
const PICTURE = /_\d\d$/;
/** Solid blocks that stand on the ground and throw a shade: walls and roofs, but no cut pieces of large pictures and no water. */
function blockAt(map: GameMap, x: number, y: number): boolean {
  const id = at(map, 'objects', x, y);
  return id !== null && tileInfo(id).shade === 2 && !PICTURE.test(id) && !FALL.test(id) && !inMass(map, x, y);
}
/** The picture of a wall that has crumbled at one end, or null. */
function brokenWall(map: GameMap, x: number, y: number): string | null {
  const id = at(map, 'objects', x, y);
  if (id !== 'stone_wall' && id !== 'ruin_wall') return null;
  const look = buildingVariantAt(id, map, 'objects', x, y);
  return look.includes('down') ? look : null;
}
const solids = new Map<string, Uint8Array>();
/** Snow or sand heaped against the foot of a picture throws no shade of its own. */
const PALE_FOOT = /^#([c-fC-F][0-9a-fA-F][d-fD-F][0-9a-fA-F][e-fE-F]|dbad68|e6be80|cc9c58|f1d69b|dcae6a)/;
/** Which pixels of a tile's picture are painted. */
function painted(id: string): Uint8Array {
  let r = solids.get(id);
  if (r) return r;
  const p = new Pix(16, 16);
  TILE_PAINTERS[id]?.(p, 0, 0);
  solids.set(id, (r = Uint8Array.from(p.d, (c) => (c && HEX.test(c) && !PALE_FOOT.test(c) ? 1 : 0))));
  return r;
}
/** Foot of a large picture: only its lowest pieces touch the ground. */
function footAt(map: GameMap, x: number, y: number): string | null {
  const id = at(map, 'objects', x, y);
  if (!id || !PICTURE.test(id) || !TILE_BY_ID.get(id)?.terrain) return null;
  const name = id.slice(0, -2), below = at(map, 'objects', x, y + 1);
  return below?.startsWith(name) ? null : id;
}
/** 0 in the light, 1 half shade, 2 shade: looks towards the light (up and to the left) for something solid on this screen. */
function shadeAt(map: GameMap, tx: number, ty: number, wx: number, wy: number, masses: (number[] | undefined)[]): number {
  for (let t = 1; t <= 5; t++) {
    const px = wx - t, py = wy - Math.round(t * 0.8), cx = Math.floor(px / 16), cy = Math.floor(py / 16);
    if (cx < 0 || cy < 0 || (isWild(map) && (Math.floor(cx / 10) !== Math.floor(tx / 10) || Math.floor(cy / 9) !== Math.floor(ty / 9)))) return 0;
    const x = px - cx * 16, y = py - cy * 16;
    const level = t <= 3 ? 2 : 1;
    if (inMass(map, cx, cy)) {
      if (isFall(map, cx, cy)) continue;
      const n = (cy - ty + 1) * 2 + cx - tx + 1;
      let mass = masses[n];
      if (!mass) {
        mass = masses[n] = [];
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) mass.push(beyond(map, cx + i, cy + j, tx, ty) || inMass(map, cx + i, cy + j) ? 1 : 0);
      }
      if (rockEdge(mass, x, y, px, py) > 0) return level;
    } else if (blockAt(map, cx, cy)) {
      // (a wall that has come down throws the shade of what still stands of it)
      const broken = brokenWall(map, cx, cy);
      if (broken ? painted(broken)[y * 16 + x] : cx !== tx || cy !== ty) return level;
    }
    else {
      const foot = t <= 4 ? footAt(map, cx, cy) : null;
      if (foot && painted(foot)[y * 16 + x]) return level;
    }
  }
  return 0;
}
function shadeOn(sheet: Sheet, x: number, y: number, k: number, snow: boolean): void {
  sheet.set(0, x, y, snow ? hex('#4d74a4') : hex('#1f1a24'), snow ? (k > 1 ? 88 : 46) : k > 1 ? 72 : 38);
}
function paintShade(map: GameMap, tx: number, ty: number): Piece | null {
  if (inMass(map, tx, ty)) return null; // rock shades its own foot
  const g = cellAt(map, tx, ty, tx, ty);
  if (!g || g.liquid || isFall(map, tx, ty)) return null;
  let near = false;
  for (const [i, j] of [[-1, 0], [0, -1], [-1, -1], [0, 0]] as const) near ||= inMass(map, tx + i, ty + j) || (i || j ? tx + i >= 0 && ty + j >= 0 && blockAt(map, tx + i, ty + j) : false) || (tx + i >= 0 && ty + j >= 0 && footAt(map, tx + i, ty + j) !== null);
  near ||= blockAt(map, tx, ty) && brokenWall(map, tx, ty) !== null;
  // a boardwalk lies a hand above the ground
  const deck = (i: number, j: number): boolean => /^(dock_floor|boards_old)$/.test(at(map, 'ground', tx + i, ty + j) ?? '');
  const dn = !deck(0, 0) && deck(0, -1);
  if (!near && !dn) return null;
  const sheet = new Sheet(1), snow = SNOWY.has(g.id), masses: (number[] | undefined)[] = [];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const k = Math.max(near ? shadeAt(map, tx, ty, tx * 16 + x, ty * 16 + y, masses) : 0, dn && y < 2 ? 1 : 0);
    if (k) shadeOn(sheet, x, y, k, snow);
  }
  return sheet.done();
}

// ---------------------------------------------------------------- things that stand in water
const wetCache = new Map<string, Piece | null>();
/** Does the thing on this cell stand in water (or in lava)? Then it is drawn sunk in, with a ring round it. */
export function standsIn(map: GameMap, tx: number, ty: number, id: string): 'water' | 'lava' | 'bog' | null {
  const def = TILE_BY_ID.get(id);
  if (!def || def.terrain !== 1 || PICTURE.test(id) || tileInfo(id).shade === 2 || /^ledge|^wall|^roof|^window|^reeds$|^lily_mat|^reef|^ice_spike|^weir|^warm_vent/.test(id)) return null;
  const f = tileInfo(at(map, 'ground', tx, ty) ?? '').family;
  if (!f || inMass(map, tx, ty)) return null;
  return f.kind === 'lava' ? 'lava' : f.kind === 'water' ? (f.base === '#2c2b31' ? 'bog' : 'water') : f.kind === 'poison' ? 'bog' : null;
}
const keptSunk = new WeakMap<GameMap, Map<number, Kept>>();
/** The same on its cell: no foam where the bank runs through it. */
export function sunkAt(map: GameMap, tx: number, ty: number, id: string, v: number, into: 'water' | 'lava' | 'bog'): Piece | null {
  if (into !== 'water' || !isWild(map)) return sunkPiece(id, v, into);
  return keep(keptSunk, map, tx, ty, () => {
    const own = cellAt(map, tx, ty, tx, ty), land: number[] = [];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const n = cellAt(map, tx + i, ty + j, tx, ty) ?? own; land.push(n && !n.liquid && !n.hard ? 1 : 0); }
    if (!land.includes(1)) return sunkPiece(id, v, into);
    return sunkPiece(id, v, into, (x, y) => { const f = soft(land, W_GROUND, x, y); return f >= 0.0005 && toDist(f, R_GROUND) + 3.2 + wander(tx * 16 + x, ty * 16 + y, 41) * 0.8 + winding(map, tx * 16 + x, ty * 16 + y) > 0; });
  });
}
/** The picture of a thing (tile or variant `id`, look `v`) sunk into water or lava; no ring where it is `dry`. */
export function sunkPiece(id: string, v: number, into: 'water' | 'lava' | 'bog', dry?: (x: number, y: number) => boolean): Piece | null {
  const key = `${id}~${v}~${into}`;
  let r = dry ? undefined : wetCache.get(key);
  if (r !== undefined) return r;
  r = null;
  const paint = TILE_PAINTERS[id];
  if (paint) {
    const own = TILE_BY_ID.get(id)?.frames ?? 1, frames = own > 2 ? own : 2, sheet = new Sheet(frames);
    for (let f = 0; f < frames; f++) {
      const p = new Pix(16, 16);
      paint(p, f % own, v);
      const has = (x: number, y: number): boolean => { const c = p.get(x, y); return c != null && HEX.test(c); };
      let foot = 15;
      while (foot > 0 && ![...Array(16).keys()].some((x) => has(x, foot))) foot--;
      const line = Math.min(12, foot - 2);
      for (let y = 0; y <= line; y++) for (let x = 0; x < 16; x++) if (has(x, y)) {
        const c = hex(p.get(x, y)!);
        sheet.set(f, x, y, y > line - 2 ? blend(c, into === 'lava' ? hex('#8a2e1c') : into === 'bog' ? hex('#29241f') : hex('#24445e'), y === line ? 0.55 : 0.32) : c);
      }
      // the ring: a flat ellipse round the waterline, broken, breathing in and out
      let lo = 16, hi = -1;
      for (let x = 0; x < 16; x++) if (has(x, line) || has(x, line - 1)) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
      if (hi < 0) continue;
      const grow = f % 2 ? 0.6 : 0, mid = (lo + hi + 1) / 2, rx = (hi - lo + 1) / 2 + 1.5 + grow, ry = Math.min(2.6, 1.4 + rx * 0.14) + grow * 0.5;
      for (let y = line - 2; y < 16; y++) for (let x = 0; x < 16; x++) {
        if ((y <= line && has(x, y)) || dry?.(x, y)) continue;
        const dx = (x + 0.5 - mid) / rx, dy = (y + 0.5 - line - 0.4) / ry, d = Math.hypot(dx, dy);
        if (d <= 1 && d > 0.72 && dy > -0.75) { if (hash(x + f * 3, y, 231) < 0.78) sheet.set(f, x, y, into === 'lava' ? hex('#fbe08a') : into === 'bog' ? hex('#7d8a80') : FOAM, 235); }
        else if (d <= 0.72 && dy > 0) sheet.set(f, x, y, into === 'lava' ? hex('#5e2018') : into === 'bog' ? hex('#15110f') : hex('#1d3a54'), 110);
      }
    }
    r = sheet.done();
  }
  if (!dry) wetCache.set(key, r);
  return r;
}

// ---------------------------------------------------------------- a rock by itself
// What a patch, the palette of the editor or anybody else shows who asks for a
// cliff tile without a map: one free-standing block.
for (const id of Object.keys(ROCKS)) {
  let one: Sheet | null = null;
  TILE_PAINTERS[id] = (p) => {
    one ??= paintRock({ kind: 'interior', width: 3, height: 3, palette: ['void', id], layers: { ground: Array<number>(9).fill(0), objects: [0, 0, 0, 0, 2, 0, 0, 0, 0], foreground: Array<number>(9).fill(0) } } as unknown as GameMap, 1, 1);
    for (let i = 0; i < 256; i++) if (one.d[i * 4 + 3] === 255) p.px(i % 16, i >> 4, `#${((1 << 24) | (one.d[i * 4]! << 16) | (one.d[i * 4 + 1]! << 8) | one.d[i * 4 + 2]!).toString(16).slice(1)}`);
  };
}
