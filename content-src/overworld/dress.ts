// Set dressing for the overworld: the last pass of content-src/maps/overworld.ts.
//
// Everything here is decoration only. The pass may
//   * lay walkable decor on a bare, walkable cell            (floorDeco)
//   * swap one walkable decor tile for another               (reFloor)
//   * swap one solid object for another solid object         (swap)
//   * hang an overlay in the foreground over a SOLID cell    (over)
//   * change walkable ground into other walkable ground      (reGround)
// and nothing else, so the collision layer and the entity list of the map are
// exactly what they were before the pass ran. `dress` checks that itself at
// the end and throws when a single cell differs.
//
// Placement is deterministic (position hashes and smooth noise). Decor keeps
// away from doors, signs, chests, people, spell gates and puzzle nooks, and
// the roads stay clean.

import { tileTerrain } from '../../src/core/tileset';
import { hash } from '../lib/builder';
import type { ReachEntity } from './reach';
import type { TownPlan } from './towns';

export interface DressFlags { RESV: number; LOCK: number; ROAD: number; WALL: number; GATE: number; WET: number; TOWN: number }
export interface DressFeature { kind: string; x: number; y: number; r: string; seed: number }
export interface DressDungeon { id: string; dx: number; dy: number; hw: number; ht: number }

export interface DressInput {
  W: number;
  H: number;
  G: string[];
  O: (string | null)[];
  FG: (string | null)[];
  reg: readonly string[];
  flag: Uint8Array;
  F: DressFlags;
  /** 1 where the scatter pass put the object of the cell. */
  scat: Uint8Array;
  ents: readonly ReachEntity[];
  towns: readonly TownPlan[];
  dungeons: readonly DressDungeon[];
  /** Lone waystone plazas: centre and radius. */
  plazas: readonly (readonly [number, number, number])[];
  features: readonly DressFeature[];
  terr: (i: number) => number;
}

const FLOOR = 0;
const SOLID = 1;
const CANOPY: Record<string, string> = { tree: 'tree_canopy', pine: 'pine_canopy', snow_pine: 'snow_canopy', veil_tree: 'veil_canopy' };
const CLIFFS = new Set(['cliff', 'cliff_snow']);
const TREES = new Set(['tree', 'pine', 'snow_pine', 'swamp_tree', 'veil_tree', 'dead_tree', 'palm']);
const SIGN_OF: Record<string, string> = { store: 'signboard_shop', shop: 'signboard_shop', boatshop: 'signboard_shop', market: 'signboard_shop', tackle: 'mounted_fish', inn: 'signboard_inn', forge: 'signboard_smith' };

/** Smooth value noise in 0..1. */
function vn(x: number, y: number, scale: number, seed: number): number {
  const fx = x / scale;
  const fy = y / scale;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

export function dress(inp: DressInput): void {
  const { W, H, G, O, FG, reg, flag, F, scat, ents, terr } = inp;
  const N = W * H;
  const ix = (x: number, y: number): number => y * W + x;
  const inb = (x: number, y: number): boolean => x >= 1 && y >= 1 && x < W - 1 && y < H - 1;
  const before = new Uint8Array(N);
  for (let i = 0; i < N; i++) before[i] = terr(i);

  // ------------------------------------------------------------ keep-clear map
  // 1 = holds an entity, 2 = beside something the player uses or must read.
  const keep = new Uint8Array(N);
  const mark = (x: number, y: number, v: number): void => {
    if (inb(x, y)) keep[ix(x, y)] = Math.max(keep[ix(x, y)]!, v);
  };
  for (const e of ents) {
    if (e.type === 'poi') continue;
    mark(e.x, e.y, 1);
    if (e.type === 'spawn' || e.type === 'enemy' || e.type === 'patch' || e.type === 'waystone') continue;
    const r = e.type === 'obstacle' ? 2 : 1;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (r > 1 || dx === 0 || dy === 0) mark(e.x + dx, e.y + dy, 2);
    // the walk up to a door stays bare
    if (e.type === 'transition') for (let k = 1; k <= 3; k++) mark(e.x, e.y + k, 2);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!(flag[ix(x, y)]! & F.GATE)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) mark(x + dx, y + dy, 2);
  }

  // ------------------------------------------------------------------ helpers
  interface FloorOpt { road?: boolean; lock?: boolean }
  /** Walkable decor on a bare walkable cell. */
  function floorDeco(x: number, y: number, tile: string, opt: FloorOpt = {}): boolean {
    if (!inb(x, y)) return false;
    const i = ix(x, y);
    const f = flag[i]!;
    if (O[i] !== null || keep[i] || terr(i) !== FLOOR || tileTerrain(tile) !== FLOOR) return false;
    if (f & (F.GATE | F.WALL) || (f & F.LOCK && !opt.lock) || (f & F.ROAD && !opt.road)) return false;
    O[i] = tile;
    return true;
  }
  /** One walkable decor tile for another. */
  function reFloor(x: number, y: number, from: string, tile: string): boolean {
    const i = ix(x, y);
    if (!inb(x, y) || O[i] !== from || keep[i] === 1 || tileTerrain(from) !== FLOOR || tileTerrain(tile) !== FLOOR) return false;
    O[i] = tile;
    return true;
  }
  /** One solid object for another. Trees lose the canopy the map gave them. */
  function swap(x: number, y: number, tile: string, from?: string | readonly string[]): boolean {
    if (!inb(x, y)) return false;
    const i = ix(x, y);
    const old = O[i];
    if (old === null || old === undefined || keep[i] === 1 || tileTerrain(old) !== SOLID || tileTerrain(tile) !== SOLID || terr(i) !== SOLID) return false;
    if (from !== undefined && (typeof from === 'string' ? old !== from : !from.includes(old))) return false;
    const canopy = CANOPY[old];
    if (canopy && FG[i - W] === canopy) FG[i - W] = null;
    O[i] = tile;
    return true;
  }
  /** A foreground overlay, only ever over a solid cell (it can hide nothing that matters). */
  function over(x: number, y: number, tile: string): boolean {
    if (!inb(x, y)) return false;
    const i = ix(x, y);
    if (FG[i] !== null || terr(i) !== SOLID || keep[i] === 1) return false;
    FG[i] = tile;
    return true;
  }
  /** Walkable ground into other walkable ground (grass into a field). */
  function reGround(x: number, y: number, tile: string): boolean {
    if (!inb(x, y)) return false;
    const i = ix(x, y);
    if (flag[i]! & (F.ROAD | F.LOCK | F.GATE | F.WALL | F.WET | F.TOWN) || keep[i]) return false;
    if (tileTerrain(G[i]!) !== FLOOR || tileTerrain(tile) !== FLOOR) return false;
    G[i] = tile;
    return true;
  }
  const objAt = (x: number, y: number): string | null => (inb(x, y) ? O[ix(x, y)]! : null);
  const nearObj = (x: number, y: number, r: number, test: (o: string) => boolean): boolean => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const o = objAt(x + dx, y + dy);
      if (o !== null && test(o)) return true;
    }
    return false;
  };
  const nearGround = (x: number, y: number, r: number, test: (g: string) => boolean): boolean => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (inb(x + dx, y + dy) && test(G[ix(x + dx, y + dy)]!)) return true;
    return false;
  };
  const nearFlag = (x: number, y: number, r: number, bits: number): boolean => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (inb(x + dx, y + dy) && flag[ix(x + dx, y + dy)]! & bits) return true;
    return false;
  };
  const pickOf = <T>(list: readonly T[], h: number): T => list[Math.min(list.length - 1, Math.floor(h * list.length))]!;
  const FLOWERS = ['flower_red', 'flower_blue', 'flower_white'] as const;
  /** One flower colour to a patch, so meadows read as drifts and not as confetti. */
  const flowerAt = (x: number, y: number): string => pickOf(FLOWERS, vn(x, y, 11, 131) * 0.999);
  const WATERY = new Set(['water', 'shallows', 'current']);

  // ------------------------------------------------------------- 1. settlements
  for (const t of inp.towns) dressTown(t);

  function dressTown(t: TownPlan): void {
    const ax = (x: number): number => t.ox + x;
    const ay = (y: number): number => t.oy + y;
    const style = t.id;
    let vane = false;
    for (const [place, x, y, w, h] of t.buildings) {
      const wallRows = h >= 4 ? 2 : 1;
      const doorX = x + Math.floor(w / 2);
      const doorY = y + h - 1;
      const sign = SIGN_OF[place];
      const isHouse = place === 'home' || place === 'house1' || place === 'elder';
      if (sign) over(ax(doorX + 1), ay(doorY), sign);
      // the head of the settlement flies its banner
      if (place === 'elder' || place === 'hall' || place === 'sage') {
        over(ax(doorX - 1), ay(doorY), 'banner_town');
        over(ax(doorX + 1), ay(doorY), 'banner_town');
      }
      // flower boxes under the windows of homes
      if (t.window && wallRows === 2 && (style === 'willowbrook' || style === 'stillwater' || style === 'reedbank') && (isHouse || place === 'inn')) {
        for (let xx = 0; xx < w; xx++) if (O[ix(ax(x + xx), ay(doorY - 1))] === t.window) over(ax(x + xx), ay(doorY - 1), 'flower_box');
      }
      // washing day at the plain houses
      if (place === 'house1' && (style === 'willowbrook' || style === 'reedbank' || style === 'sunwell' || style === 'stillwater')) over(ax(doorX - 1), ay(doorY), 'laundry_line');
      if (style === 'leafhollow' || (style === 'reedbank' && place !== 'house1')) over(ax(doorX - (place === 'elder' ? 2 : 1)), ay(doorY), 'hanging_herbs');
      // striped shade over the shop fronts of the trading towns
      if ((style === 'sunwell' || style === 'stillwater') && (place === 'market' || place === 'shop')) {
        const a = style === 'sunwell' ? 'awning_red' : 'awning_blue';
        for (const dx of [-2, 2, 3, -3]) if (Math.abs(dx) <= Math.floor(w / 2) && doorX + dx < x + w) over(ax(doorX + dx), ay(doorY), a);
      }
      if (!vane && (place === 'elder' || place === 'hall' || place === 'inn' || place === 'market')) vane = over(ax(x + 1), ay(y), 'weathervane');
    }
    for (const [fx, fy, fw, fh] of t.fields ?? []) {
      for (let y = fy; y < fy + fh; y++) for (let x = fx; x < fx + fw; x++) if (O[ix(ax(x), ay(y))] === null) reGround(ax(x), ay(y), 'farm');
    }
    for (const [layer, tile, x, y] of t.extras ?? []) {
      const ok = layer === 'floor' ? floorDeco(ax(x), ay(y), tile, { road: true }) : layer === 'over' ? over(ax(x), ay(y), tile) : swap(ax(x), ay(y), tile);
      if (!ok) throw new Error(`town ${t.id}: cannot dress ${x},${y} with ${tile} (${layer})`);
    }
    // lantern fruit in the trees of the Sylvan village
    if (style === 'leafhollow') {
      for (let y = -3; y < t.h + 3; y++) for (let x = -3; x < t.w + 3; x++) if (O[ix(ax(x), ay(y))] === 'tree' && hash(ax(x), ay(y), 143) < 0.22) over(ax(x), ay(y), 'lantern_hang');
    }
  }

  // fields: every bare furrow grows something, one crop to a strip
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (G[ix(x, y)] !== 'farm') continue;
    floorDeco(x, y, ['crop_ripe', 'crop_young', 'crop_sprout'][y % 3]!, { road: true });
  }

  // ------------------------------------------------------------- 2. waystones
  // The motif: every waystone stands between two glowing runes; out in the
  // wild its plaza is lit by a pair of lanterns on the side the road arrives.
  for (const e of ents) {
    if (e.type !== 'waystone') continue;
    // beside the stone; a step higher where a signpost already stands beside it
    for (const dy of [0, -1, 1]) {
      const free = (x: number): boolean => O[ix(x, e.y + dy)] === null && !keep[ix(x, e.y + dy)] && terr(ix(x, e.y + dy)) === FLOOR;
      if (!free(e.x - 1) || !free(e.x + 1)) continue;
      floorDeco(e.x - 1, e.y + dy, 'floor_rune', { road: true });
      floorDeco(e.x + 1, e.y + dy, 'floor_rune', { road: true });
      break;
    }
  }
  for (const [cx, cy, r] of inp.plazas) {
    swap(cx - r, cy + r, 'lantern_post', 'pillar');
    swap(cx + r, cy + r, 'lantern_post', 'pillar');
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      const edge = Math.max(Math.abs(x - cx), Math.abs(y - cy)) === r;
      const h = hash(x, y, 151);
      if (edge && h < 0.16) floorDeco(x, y, h < 0.08 ? 'floor_moss' : 'floor_crack', { road: true });
    }
  }

  // --------------------------------------------------------- 3. dungeon fronts
  const FRONT: Record<string, { a: string; b: string; apron: readonly string[] }> = {
    d01: { a: 'wall_roots', b: 'wall_moss', apron: ['root_floor', 'vine_floor', 'floor_moss', 'floor_leaves'] },
    d02: { a: 'wall_waterfall', b: 'wall_pipe', apron: ['puddle', 'floor_crack', 'puddle', 'floor_moss'] },
    d03: { a: 'wall_ore_vein', b: 'wall_gear', apron: ['floor_rubble', 'floor_crack', 'floor_crack2'] },
    d04: { a: 'wall_window_slit', b: 'wall_icicles', apron: ['floor_frost', 'floor_crack', 'floor_frost'] },
    d05: { a: 'wall_plaque', b: 'wall_crack', apron: ['floor_sand_drift', 'floor_crack', 'floor_sand_drift'] },
    d06: { a: 'wall_skull_shelf', b: 'wall_niche', apron: ['bone_pile_small', 'floor_crack2', 'floor_moss'] },
    d07: { a: 'wall_magma_crack', b: 'wall_grate', apron: ['floor_scorch', 'floor_crack', 'floor_rubble'] },
    d08: { a: 'wall_rift_seam', b: 'wall_crystal', apron: ['floor_crack2', 'floor_crack'] },
  };
  for (const d of inp.dungeons) {
    const fr = FRONT[d.id]!;
    const wall = `${d.id}_wall`;
    // the face row: torches beside the door, banners, then the mark of what waits inside
    for (const side of [-1, 1]) {
      swap(d.dx + side, d.dy, 'wall_torch_bracket', wall);
      if (d.hw === 2) swap(d.dx + side * 2, d.dy, fr.a, wall);
      else {
        swap(d.dx + side * 2, d.dy, d.hw >= 4 ? fr.b : 'wall_banner', wall);
        swap(d.dx + side * 3, d.dy, d.hw >= 4 ? 'wall_banner' : fr.a, wall);
        if (d.hw >= 4) swap(d.dx + side * 4, d.dy, fr.a, wall);
      }
    }
    // worn paving in front, never on the walk to the door
    for (let y = d.dy + 1; y <= d.dy + 3; y++) for (let x = d.dx - d.hw; x <= d.dx + d.hw; x++) {
      if (x === d.dx) continue;
      const h = hash(x, y, 161);
      if (h < 0.3) floorDeco(x, y, pickOf(fr.apron, h / 0.3), { road: true });
    }
  }

  // ------------------------------------------------------------- 4. landmarks
  for (const f of inp.features) dressFeature(f);

  function dressFeature(f: DressFeature): void {
    const { x, y, seed } = f;
    const cx = x + 3;
    const cy = y + 3;
    const hs = (k: number): number => hash(x + k, y, seed + 300);
    /** Decor on a ring of free cells around the centre. */
    const ring = (r0: number, r1: number, p: number, tiles: readonly string[], sd: number): void => {
      for (let yy = cy - r1; yy <= cy + r1; yy++) for (let xx = cx - r1; xx <= cx + r1; xx++) {
        const d = Math.hypot(xx - cx, yy - cy);
        const h = hash(xx, yy, seed + sd);
        if (d >= r0 && d <= r1 && h < p) floorDeco(xx, yy, pickOf(tiles, h / p));
      }
    };
    const each = (r: number, fn: (xx: number, yy: number) => void): void => {
      for (let yy = cy - r; yy <= cy + r; yy++) for (let xx = cx - r; xx <= cx + r; xx++) fn(xx, yy);
    };
    switch (f.kind) {
      case 'farm':
        swap(x + 6, y, 'hay_bale', 'fence');
        swap(x + 6, y + 4, hs(1) < 0.5 ? 'hay_bale' : 'pumpkin', 'fence');
        swap(x, y + 2, 'scarecrow', 'fence');
        if (hs(2) < 0.6) swap(x, y, 'sunflower', 'fence');
        break;
      case 'grove':
        each(3, (xx, yy) => {
          reFloor(xx, yy, 'flower', flowerAt(x, y));
        });
        ring(0, 3.4, 0.16, ['fern', 'clover', 'grass_tuft'], 1);
        break;
      case 'pond':
        each(4, (xx, yy) => {
          if (hash(xx, yy, seed + 2) < 0.7) reFloor(xx, yy, 'reeds', 'cattail');
        });
        ring(2.6, 4, 0.2, ['grass_tuft', 'pebbles', 'flower_white', 'clover'], 3);
        break;
      case 'bigtree':
        floorDeco(cx + 1, cy + 1, 'toadstools');
        floorDeco(cx - 1, cy, 'fern');
        floorDeco(cx + 2, cy + 1, 'clover');
        floorDeco(cx - 1, cy + 2, 'flower_white');
        floorDeco(cx + 1, cy + 2, 'flower_white');
        break;
      case 'statues':
        floorDeco(cx - 1, cy, 'flower_bed');
        floorDeco(cx + 1, cy, 'flower_bed');
        floorDeco(cx, cy, 'candle_cluster');
        floorDeco(cx - 1, cy + 1, 'floor_crack', { road: true });
        floorDeco(cx + 2, cy + 1, 'floor_moss', { road: true });
        break;
      case 'monument':
        floorDeco(cx - 1, cy, 'candle_cluster');
        floorDeco(cx + 1, cy, 'candle_cluster');
        floorDeco(cx - 1, cy + 2, 'flower_bed');
        floorDeco(cx + 1, cy + 2, 'flower_bed');
        floorDeco(cx - 2, cy + 1, 'floor_moss');
        floorDeco(cx + 2, cy, 'floor_crack');
        break;
      case 'circle': {
        const spots = [[-2, -1], [0, -2], [2, -1], [-2, 1], [2, 1], [0, 2]] as const;
        const a = Math.floor(hs(1) * 6);
        swap(cx + spots[a]![0], cy + spots[a]![1], 'broken_pillar', 'pillar');
        const b = (a + 2 + Math.floor(hs(2) * 3)) % 6;
        swap(cx + spots[b]![0], cy + spots[b]![1], 'broken_pillar', 'pillar');
        floorDeco(cx, cy, 'floor_moss');
        floorDeco(cx + 1, cy, 'floor_crack');
        floorDeco(cx, cy - 1, 'floor_leaves');
        ring(1.4, 3, 0.14, ['pebbles', 'grass_tuft', 'fern'], 4);
        break;
      }
      case 'ruin':
        for (let yy = 0; yy <= 4; yy++) for (let xx = 0; xx <= 5; xx++) {
          const h = hash(x + xx, y + yy, seed + 5);
          const edge = xx === 0 || yy === 0 || xx === 5 || yy === 4;
          if (edge) {
            if (h < 0.4) swap(x + xx, y + yy, 'vine_wall', 'ruin_wall');
            else if (h < 0.52) swap(x + xx, y + yy, 'broken_pillar', 'ruin_wall');
            else if (h > 0.84) floorDeco(x + xx, y + yy, 'floor_rubble');
          } else if (h < 0.36) floorDeco(x + xx, y + yy, pickOf(['floor_crack', 'floor_moss', 'floor_crack2', 'floor_leaves'], h / 0.36));
        }
        swap(x + 2, y + 2, 'urn', 'pot');
        break;
      case 'glade':
        each(3, (xx, yy) => {
          reFloor(xx, yy, 'mushroom', 'toadstools');
          reFloor(xx, yy, 'flower', flowerAt(x, y));
        });
        ring(1, 3, 0.2, ['fern', 'clover', 'flower_white'], 6);
        break;
      case 'icepond':
        swap(cx + 3, cy + 1, 'ice_shard', 'snow_rock');
        ring(3, 4.2, 0.22, ['snow_drift'], 7);
        break;
      case 'pines':
        ring(0, 3.6, 0.14, f.r === 'N' ? ['snow_drift'] : ['fern', 'pebbles', 'grass_tuft'], 8);
        break;
      case 'crag':
        ring(1.5, 3.4, 0.2, f.r === 'N' ? ['snow_drift', 'pebbles'] : ['pebbles', 'floor_rubble', 'cracked_earth'], 9);
        break;
      case 'boulders':
        if (f.r !== 'V' && f.r !== 'X') swap(x + 2, y + 1, f.r === 'D' ? 'bones_big' : f.r === 'N' ? 'ice_shard' : 'moss_rock');
        ring(0, 3, 0.18, ['pebbles', 'cracked_earth'], 10);
        break;
      case 'oasis':
        ring(1.8, 3.6, 0.5, ['oasis_grass', 'oasis_grass', 'flower_white'], 11);
        break;
      case 'bones':
        // a bone field: the great ribs stand where the rocks stood
        swap(x + 4, y + 1, 'bones_big', 'rock');
        each(7, (xx, yy) => {
          if (scat[ix(xx, yy)] && hash(xx, yy, seed + 12) < 0.8) swap(xx, yy, 'bones_big', ['rock', 'cactus', 'lava_rock']);
        });
        ring(0, 3.6, 0.26, ['cracked_earth', 'bone_pile_small', 'bone_pile_small'], 13);
        break;
      case 'dunes':
        ring(2.6, 4, 0.2, ['sand_ripple', 'pebbles'], 14);
        break;
      case 'poison':
        ring(2.4, 4, 0.2, ['mud_puddle', 'toadstools', 'fern'], 15);
        break;
      case 'swamp':
        each(4, (xx, yy) => {
          reFloor(xx, yy, 'reeds', 'cattail');
        });
        ring(3, 4.2, 0.2, ['mud_puddle', 'fern'], 16);
        break;
      case 'lavapool':
        swap(cx + 3, cy + 1, 'lava_vent', 'lava_rock');
        ring(1.6, 3.6, 0.2, ['ember_bloom', 'floor_scorch', 'ash_pile'], 17);
        break;
      case 'spires':
        swap(cx + 1, cy, 'lava_vent', 'lava_rock');
        ring(0, 3.4, 0.2, ['ash_pile', 'ember_bloom', 'cracked_earth'], 18);
        break;
      case 'crystals':
        // a crystal grove: one shard of the rift itself among them, lit by veil flowers
        swap(cx + 1, cy, 'rift_shard', 'crystal');
        ring(0, 3.2, 0.3, ['veil_bloom', 'mushroom_glow', 'veil_bloom'], 19);
        break;
      case 'voidpit':
        ring(2, 3.8, 0.2, ['cracked_earth', 'veil_bloom'], 20);
        break;
      case 'veilgrove':
        ring(0, 3.4, 0.22, ['veil_bloom', 'mushroom_glow'], 21);
        break;
      default:
        break;
    }
  }

  // ------------------------------------------------------------ 5. waterfalls
  // Where a cliff wall drops straight into open water (the source of the woodland
  // brook is one), the high ground drains over it.
  {
    const placed: (readonly [number, number])[] = [];
    for (let y = 6; y < H - 10; y++) for (let x = 6; x < W - 6; x++) {
      const i = ix(x, y);
      if (!CLIFFS.has(O[i] ?? '') || O[i - W] !== null || tileTerrain(G[i - W]!) !== FLOOR || !(flag[i]! & F.WALL)) continue;
      let k = 0;
      while (k < 6 && CLIFFS.has(O[i + k * W] ?? '') && !keep[i + k * W]) k++;
      if (k < 2 || k > 5) continue;
      const foot = i + k * W;
      if (O[foot] !== null || !WATERY.has(G[foot]!) || !WATERY.has(G[foot + W]!) || nearFlag(x, y, 4, F.GATE)) continue;
      if (placed.some(([px, py]) => (px !== x - 1 || py !== y) && Math.abs(px - x) < 16 && Math.abs(py - y) < 12)) continue;
      for (let j = 0; j < k; j++) swap(x, y + j, j === k - 1 ? 'waterfall_bottom' : 'waterfall_top');
      placed.push([x, y]);
    }
  }

  // ------------------------------------------------ 6. the wild, region by region
  for (let y = 4; y < H - 4; y++) {
    for (let x = 4; x < W - 4; x++) {
      const i = ix(x, y);
      const r = reg[i]!;
      const o = O[i];
      const g = G[i]!;
      const h = hash(x, y, 171);
      const h2 = hash(x, y, 172);
      if (o !== null) {
        // --- variety among what already stands there (same footing, different look)
        if (o === 'flower') reFloor(x, y, 'flower', flowerAt(x, y));
        else if (o === 'reeds') {
          if (h < 0.34) reFloor(x, y, 'reeds', 'cattail');
          else if (h < 0.5) reFloor(x, y, 'reeds', 'tall_reeds');
        } else if (o === 'mushroom' && (r === 'F' || r === 'M') && h < 0.5) reFloor(x, y, 'mushroom', 'toadstools');
        else if (scat[i]) {
          if (o === 'bush' && h < 0.3) swap(x, y, 'berry_bush');
          else if (o === 'bush' && r === 'F' && h < 0.42) swap(x, y, 'thorn_bush');
          else if (o === 'stump' && h < 0.5) swap(x, y, 'fallen_log');
          else if (o === 'ruin_wall') swap(x, y, r === 'X' ? (h < 0.6 ? 'broken_pillar' : 'ruin_wall') : h < 0.75 ? 'vine_wall' : 'broken_pillar');
          else if (o === 'snow_rock' && h < 0.3) swap(x, y, 'ice_shard');
          else if (o === 'rock' && (r === 'H' || r === 'P') && h < 0.25) swap(x, y, 'moss_rock');
          else if (o === 'rock' && r === 'D' && h < 0.5) swap(x, y, 'bones_big');
          else if (o === 'dead_tree' && r === 'M' && h < 0.4) swap(x, y, 'thorn_bush');
          else if (o === 'dead_tree' && (r === 'H' || r === 'V') && h < 0.35) swap(x, y, 'dead_bush');
          else if (o === 'cactus' && h < 0.14) swap(x, y, 'dead_bush');
          else if (o === 'lava_rock' && h < 0.16) swap(x, y, 'lava_vent');
          else if (o === 'crystal' && h < 0.2) swap(x, y, 'rift_shard');
        }
        continue;
      }
      // --- ground cover: drifts and clusters with open ground between them
      if (flag[i]! & (F.ROAD | F.LOCK | F.TOWN | F.WALL | F.GATE) || keep[i] || tileTerrain(g) !== FLOOR) continue;
      const cA = vn(x, y, 6, 181);
      const cB = vn(x, y, 7, 182);
      const cC = vn(x, y, 5, 183);
      const byTree = nearObj(x, y, 1, (q) => TREES.has(q));
      const byRoad = nearFlag(x, y, 1, F.ROAD);
      let d: string | null = null;
      const beach = g === 'sand' && r !== 'D';
      if (beach) {
        if (h < 0.035) d = 'shells';
        else if (h < 0.047) d = 'starfish';
        else if (h < 0.06) d = 'driftwood';
        else if (cA > 0.66 && h2 < 0.3) d = 'sand_ripple';
      } else if (r === 'S' || r === 'l') {
        if (g === 'grass' || g === 'grass_flowers') {
          if (cB > 0.72 && h2 < 0.26) d = h < 0.6 ? flowerAt(x, y) : 'clover';
          else if (cA > 0.68 && h2 < 0.3) d = 'grass_tuft';
          else if (cC > 0.74 && h2 < 0.3) d = 'clover';
          else if (byTree && h < 0.1) d = 'fern';
          else if (byRoad && h < 0.05) d = 'pebbles';
        }
      } else if (r === 'P') {
        if (g === 'plains' || g === 'grass' || g === 'grass_flowers') {
          if (cB > 0.72 && h2 < 0.2) d = h < 0.6 ? flowerAt(x, y) : h < 0.85 ? 'grass_tuft' : 'clover';
          else if (cA > 0.7 && h2 < 0.3) d = 'grass_tuft';
          else if (byRoad && h < 0.06) d = 'pebbles';
          else if (h < 0.006) d = 'pebbles';
        }
      } else if (r === 'F') {
        if (g === 'grass' || g === 'grass_flowers') {
          if (cA > 0.62 && h2 < 0.34) d = 'fern';
          else if (byTree && h < 0.07) d = 'toadstools';
          else if (byTree && h < 0.16) d = 'floor_leaves';
          else if (cC > 0.72 && h2 < 0.3) d = 'clover';
          else if (cB > 0.76 && h2 < 0.3) d = flowerAt(x, y);
        }
      } else if (r === 'N') {
        if (g === 'snow') {
          if (cA > 0.64 && h2 < 0.3) d = 'snow_drift';
          else if (byTree && h < 0.08) d = 'snow_drift';
          else if (h < 0.006) d = 'pebbles';
        }
      } else if (r === 'H') {
        if (g === 'highland') {
          if (cA > 0.7 && h2 < 0.2) d = 'pebbles';
          else if (cB > 0.74 && h2 < 0.26) d = 'cracked_earth';
          else if (cC > 0.76 && h2 < 0.3) d = 'grass_tuft';
          else if (nearObj(x, y, 1, (q) => q === 'cliff' || q === 'boulder') && h < 0.07) d = 'floor_rubble';
        }
      } else if (r === 'D') {
        if (g === 'sand' || g === 'dune') {
          if (nearGround(x, y, 2, (q) => q === 'water' || q === 'shallows') && h < 0.4) d = 'oasis_grass';
          else if (g === 'sand' && cA > 0.64 && h2 < 0.34) d = 'sand_ripple';
          else if (g === 'sand' && cB > 0.74 && h2 < 0.34) d = 'cracked_earth';
          else if (h < 0.008) d = 'pebbles';
        }
      } else if (r === 'M') {
        if (g === 'marsh' || g === 'marsh_grass') {
          if (cA > 0.7 && h2 < 0.22) d = 'mud_puddle';
          else if (cB > 0.7 && h2 < 0.2) d = 'fern';
          else if (byTree && h < 0.08) d = 'toadstools';
        }
      } else if (r === 'V') {
        if (g === 'ash' || g === 'obsidian') {
          if (nearGround(x, y, 1, (q) => q === 'lava') && h < 0.16) d = 'ember_bloom';
          else if (g === 'ash' && cA > 0.68 && h2 < 0.28) d = 'ash_pile';
          else if (cB > 0.72 && h2 < 0.32) d = 'cracked_earth';
          else if (h < 0.008) d = 'floor_scorch';
        }
      } else if (r === 'X') {
        if (g === 'veil_ground' || g === 'veil_grass') {
          if (nearObj(x, y, 1, (q) => q === 'crystal' || q === 'veil_tree' || q === 'rift_shard') && h < 0.1) d = h2 < 0.6 ? 'mushroom_glow' : 'veil_bloom';
          else if (cA > 0.76 && h2 < 0.2) d = 'veil_bloom';
          else if (cB > 0.72 && h2 < 0.3) d = 'cracked_earth';
        }
      }
      if (d !== null) floorDeco(x, y, d);
    }
  }

  // ----------------------------------------------------------------- the proof
  for (let i = 0; i < N; i++) {
    if (terr(i) !== before[i]) throw new Error(`dressing changed the footing at ${i % W},${Math.floor(i / W)}: ${before[i]} -> ${terr(i)} (${O[i]})`);
  }
}
