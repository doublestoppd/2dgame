// Settlement art: buildings, structures, furniture and interior shells.
// Painters here OVERRIDE the plain ones in tiles.ts for the same ids (see the
// Object.assign at the end of tiles.ts) and add "variant" sprites that depend
// on what stands next to a tile: `buildingVariant(id, neighbour)` maps a tile
// id to the sprite id to draw (roof edges, wall corners, connected fences...).
// Variant sprite ids look like `roof_red~a`; they are never stored in maps.

import type { GameMap, LayerName } from '../../core/mapFormat';
import { K, Pix, darken, hash, lighten, mix } from './draw';

export type BuildingPainter = (p: Pix, frame: number) => void;
export const BUILDING_PAINTERS: Record<string, BuildingPainter> = {};
/** Frame counts for sprites that animate but are not (or cannot be) listed with `frames` in the tileset. */
export const BUILDING_FRAMES: Record<string, number> = {};
const B = BUILDING_PAINTERS;

/** Neighbour lookup: tile id, null for an empty cell, undefined outside the map. */
export type Neighbour = (dx: number, dy: number, layer?: LayerName) => string | null | undefined;
const VARIANT = new Map<string, (nb: Neighbour) => string>();

/** Sprite id to draw for tile `id` given its neighbours on the same layer. Cheap: one Map lookup for plain tiles. */
export function buildingVariant(id: string, nb: Neighbour): string {
  const f = VARIANT.get(id);
  return f ? f(nb) : id;
}

let curMap: GameMap | null = null, curLayer: LayerName = 'objects', curX = 0, curY = 0;
const mapNeighbour: Neighbour = (dx, dy, layer) => {
  const m = curMap!, x = curX + dx, y = curY + dy;
  if (x < 0 || y < 0 || x >= m.width || y >= m.height) return undefined;
  const ref = m.layers[layer ?? curLayer][y * m.width + x];
  return ref ? (m.palette[ref - 1] ?? null) : null;
};
/** The same for a cell of a map (what the tile renderer calls). */
export function buildingVariantAt(id: string, map: GameMap, layer: LayerName, x: number, y: number): string {
  const f = VARIANT.get(id);
  if (!f) return id;
  curMap = map; curLayer = layer; curX = x; curY = y;
  return f(mapNeighbour);
}

/** Another file decides which sprite a tile gets from the map around it (see joined.ts). */
export function joinBy(id: string, pick: (map: GameMap, x: number, y: number, layer: LayerName) => string): void {
  VARIANT.set(id, () => (curMap ? pick(curMap, curX, curY, curLayer) : id));
}

const L = 1, R = 2, U = 4, D = 8;
const W = '#b58a5a', WD = '#8f6a42', WDD = '#6b4a2f', WL = '#d2a877', WK = '#4f3622';
const S = '#99958b', SD = '#7f7b72', SDD = '#41434a', SL = '#c9bca1', SM = '#5e5c5a';
const CREAM = '#f4efd0', RED = '#c4493e', REDD = '#8f2f33', GOLD = '#e0c070', FIRE = '#f1a64e', FIREL = '#f9d77a', EMB = '#c4693e';
const SH = 'rgba(21,15,31,0.32)';
const DARK = '#17121c';

function variants(id: string, n: number, paint: (p: Pix, m: number, f: number) => void, pick: (nb: Neighbour) => number, base: number, frames = 0): void {
  const names: string[] = [];
  for (let m = 0; m < n; m++) {
    const v = `${id}~${m.toString(36)}`;
    names.push(v);
    B[v] = (p, f) => paint(p, m, f);
    if (frames) BUILDING_FRAMES[v] = frames;
  }
  B[id] = (p, f) => paint(p, base, f);
  if (frames) BUILDING_FRAMES[id] = frames;
  VARIANT.set(id, (nb) => names[pick(nb)] ?? id);
}
const inSet = (s: ReadonlySet<string>, v: string | null | undefined): boolean => typeof v === 'string' && s.has(v);
function mask4(nb: Neighbour, s: ReadonlySet<string>): number {
  return (inSet(s, nb(-1, 0)) ? L : 0) | (inSet(s, nb(1, 0)) ? R : 0) | (inSet(s, nb(0, -1)) ? U : 0) | (inSet(s, nb(0, 1)) ? D : 0);
}
/** Outline, then a soft shadow down-right of whatever touches the ground. */
function ground(p: Pix): void {
  p.outline();
  for (let y = 12; y < 16; y++)
    for (let x = 15; x > 0; x--)
      if (p.get(x, y) == null) {
        const a = p.get(x - 1, y), b = p.get(x - 1, y - 1);
        if ((a != null && a !== SH) || (b != null && b !== SH && y > 13)) p.px(x, y, SH);
      }
}
const obj = (fn: BuildingPainter): BuildingPainter => (p, f) => {
  fn(p, f);
  ground(p);
};
/** Plain outline without a ground shadow (things that hang or lie flat). */
const flat = (fn: BuildingPainter): BuildingPainter => (p, f) => {
  fn(p, f);
  p.outline();
};
/** Paint one big picture and cut it into 16x16 tiles. */
function sheet(w: number, h: number, frames: number, paint: (p: Pix, f: number) => void): (tx: number, ty: number) => BuildingPainter {
  const cache: (Pix | undefined)[] = [];
  return (tx, ty) => (p, f) => {
    const fr = ((f % frames) + frames) % frames;
    let s = cache[fr];
    if (!s) {
      s = new Pix(w, h);
      paint(s, fr);
      cache[fr] = s;
    }
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.d[y * 16 + x] = s.get(tx * 16 + x, ty * 16 + y);
  };
}
function shade(p: Pix, x: number, y: number, w: number, h: number, t: number): void {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) {
      const c = p.get(i, j);
      if (c && c[0] === '#') p.px(i, j, t >= 0 ? darken(c, t) : lighten(c, -t));
    }
}

// ================================================================ roofs
type RoofKind = 'clay' | 'slate' | 'slab' | 'thatch' | 'leaf' | 'snow' | 'flat' | 'iron';
interface Roof { k: RoofKind; b: string; d: string; l: string }
const ROOFS: Record<string, Roof> = {
  roof_red: { k: 'clay', b: '#b8493c', d: '#7a2f33', l: '#d9735a' },
  roof_blue: { k: 'slate', b: '#4a6fa5', d: '#2f456e', l: '#75a0cd' },
  roof_stone: { k: 'slab', b: '#716c7c', d: '#45414f', l: '#9d97a8' },
  roof_thatch: { k: 'thatch', b: '#d2b25e', d: '#8a6d33', l: '#ecd68a' },
  roof_leaf: { k: 'leaf', b: '#4a8a55', d: '#203e35', l: '#7fb86a' },
  roof_sand: { k: 'flat', b: '#d9a860', d: '#9a6a42', l: '#f1d69b' },
  roof_ember: { k: 'iron', b: '#604650', d: '#2a1f29', l: '#86687a' },
  roof_snow: { k: 'snow', b: '#d9e8ef', d: '#a6c8db', l: '#ffffff' },
};
export const ROOF_IDS = Object.keys(ROOFS);

function shingles(p: Pix, r: Roof, tw: number, round: boolean, look: number): void {
  for (let row = 0; row < 4; row++) {
    const y = row * 4, off = row % 2 ? tw / 2 : 0;
    for (let x = 0; x < 16; x++) {
      const col = Math.floor((x + 16 - off) / tw) % (16 / tw);
      const t = hash(col + look * 5, row, 70);
      const base = t < 0.2 ? mix(r.b, r.d, 0.22) : t > 0.8 ? mix(r.b, r.l, 0.3) : r.b;
      p.px(x, y, r.d);
      p.px(x, y + 1, mix(base, r.d, 0.3));
      p.px(x, y + 2, base);
      p.px(x, y + 3, round ? mix(base, r.l, 0.6) : mix(base, r.l, 0.25));
      if ((x + 16 - off) % tw === 0) {
        p.px(x, y + 2, mix(r.b, r.d, 0.6));
        p.px(x, y + 3, r.d);
        if (round) p.px(x, y + 1, mix(r.b, r.d, 0.5));
      } else if ((x + 16 - off) % tw === tw - 1) p.px(x, y + 3, round ? base : mix(base, r.d, 0.3));
    }
  }
}
function roofBody(p: Pix, r: Roof, look: number): void {
  switch (r.k) {
    case 'clay': shingles(p, r, 4, true, look); break;
    case 'slate': shingles(p, r, 8, false, look); for (const [x, y] of [[3, 2], [11, 6], [6, 10], [14, 14]] as const) if (hash(x, look, 71) < 0.5) p.px(x, y, r.l); break;
    case 'slab': {
      // split stone, laid like scales: no two of a width, each row over the one below, the lower edge lit
      for (let row = 0; row < 4; row++) {
        const y = row * 4, cuts = [[0, 6, 11], [3, 8, 14], [1, 7, 12], [4, 9, 15]][(row + look) % 4]!;
        for (let i = 0; i < 3; i++) {
          const x0 = cuts[i]!, w = ((cuts[(i + 1) % 3]! - x0 + 16) % 16) || 16, t = hash(i, row + look * 4, 74), c = t < 0.3 ? mix(r.b, r.d, 0.35) : t > 0.72 ? mix(r.b, r.l, 0.35) : r.b;
          for (let k = 0; k < w; k++) { const x = (x0 + k) % 16; p.px(x, y, mix(c, r.d, 0.75)); p.px(x, y + 1, mix(c, r.d, 0.2)); p.px(x, y + 2, c); p.px(x, y + 3, mix(c, r.l, 0.5)); }
          p.rect(x0, y + 1, 1, 3, mix(r.d, K, 0.15)); p.px((x0 + 1) % 16, y + 3, c); p.px((x0 + w - 1) % 16, y + 3, mix(c, r.d, 0.3));
        }
      }
      break;
    }
    case 'thatch':
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const h = hash(x + look * 16, (y + (x % 2)) >> 2, 72);
        p.px(x, y, h < 0.28 ? mix(r.b, r.d, 0.45) : h > 0.78 ? r.l : r.b);
      }
      for (const y of [5, 11]) for (let x = 0; x < 16; x++) { const j = hash(x + look * 16, y, 73) < 0.45 ? 1 : 0; p.px(x, y + j, r.d); p.px(x, y + j + 1, mix(r.b, r.d, 0.5)); p.px(x, y + j - 1, r.l); }
      break;
    case 'iron':
      p.fill(r.b);
      p.speckle(mix(r.b, r.d, 0.4), 0.08, 78);
      for (const y of [0, 8]) { p.rect(0, y, 16, 1, r.d); p.rect(0, y + 1, 16, 1, r.l); }
      for (const [x, y] of [[7, 1], [15, 1], [3, 9], [11, 9]] as const) { p.rect(x, y, 1, 7, r.d); p.px((x + 1) % 16, y + 1, r.l); p.px((x + 15) % 16, y + 1, '#8e8696'); p.px((x + 15) % 16, y + 6, r.d); p.px((x + 2) % 16, y + 6, r.d); p.px((x + 2) % 16, y + 1, '#8e8696'); }
      if (look > 5) { p.rect(4, 11, 5, 3, r.d); p.rect(5, 12, 3, 1, EMB); p.px(6, 12, FIREL); p.rect(4, 11, 5, 1, '#8e8696'); } // glowing vent
      break;
    case 'snow':
      p.fill(r.b);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        // long soft drifts (period 16 both ways so tiles join)
        const v = Math.sin(((x + y * 2) * Math.PI) / 8) + 0.6 * Math.cos(((y * 2 - x) * Math.PI) / 8);
        if (v > 1.2) p.px(x, y, r.l); else if (v < -1.25 && (x + y) % 2 === 0) p.px(x, y, mix(r.b, r.d, 0.4));
      }
      // the shingle courses still show under the snow: a soft blue fold every 8px, broken here and there
      for (const y of [6, 14]) for (let x = 0; x < 16; x++) {
        if (hash((x + y) >> 2, y + look * 16, 79) < 0.62) continue;
        const h = hash((x + y) >> 1, y + look * 16, 80);
        p.px(x, y, mix(r.b, r.d, h < 0.55 ? 0.75 : 0.5)); p.px(x, y + 1, r.l);
      }
      break;
    case 'leaf':
      p.fill(mix(r.b, r.d, 0.55));
      for (const [x, y, rr] of [[3, 3, 3.4], [11, 2, 3.2], [7, 8, 3.6], [14, 9, 3], [1, 11, 3], [9, 14, 3.2], [15, 15, 2.4], [0, 0, 2]] as const) {
        p.ball(x, y, rr, rr * 0.8, r.b, mix(r.b, r.d, 0.6), r.l);
        p.ball(x - 16, y, rr, rr * 0.8, r.b, mix(r.b, r.d, 0.6), r.l); p.ball(x, y - 16, rr, rr * 0.8, r.b, mix(r.b, r.d, 0.6), r.l); p.ball(x + 16, y, rr, rr * 0.8, r.b, mix(r.b, r.d, 0.6), r.l);
      }
      break;
    case 'flat': break;
  }
}
function paintFlatRoof(p: Pix, r: Roof, m: number, look: number): void {
  // adobe terrace seen from above: packed floor inside a pale parapet
  const floor = mix(r.b, r.d, 0.18);
  p.fill(floor);
  p.speckle(mix(floor, r.d, 0.25), 0.07, 81); p.speckle(mix(floor, r.l, 0.4), 0.04, 82);
  for (const y of [5, 12]) p.dither(0, y, 16, 1, mix(floor, r.d, 0.2), y);
  const rim = '#f1d69b', rimD = '#c89858', rimL = '#fbeec4';
  if (!(m & U)) { p.rect(0, 0, 16, 1, K); p.rect(0, 1, 16, 2, rim); p.rect(0, 1, 16, 1, rimL); p.rect(0, 3, 16, 1, rimD); p.rect(0, 4, 16, 1, mix(floor, r.d, 0.45)); }
  if (!(m & D)) { p.rect(0, 10, 16, 1, rimL); p.rect(0, 11, 16, 3, rim); p.rect(0, 14, 16, 1, rimD); p.rect(0, 15, 16, 1, mix(rimD, K, 0.45)); }
  if (!(m & L)) { p.rect(0, 0, 1, 16, K); p.rect(1, m & U ? 0 : 1, 2, 16, rim); p.rect(1, m & U ? 0 : 1, 1, 16, rimL); p.rect(3, m & U ? 0 : 3, 1, m & D ? 16 : 8, rimD); if (!(m & D)) { p.rect(1, 14, 3, 1, rimD); p.rect(1, 15, 3, 1, mix(rimD, K, 0.45)); } }
  if (!(m & R)) { p.rect(15, 0, 1, 16, K); p.rect(13, m & U ? 0 : 1, 2, 16, rim); p.rect(12, m & U ? 0 : 4, 1, m & D ? 16 : 6, mix(floor, r.d, 0.45)); p.rect(14, m & U ? 0 : 2, 1, 16, rimD); if (!(m & D)) { p.rect(12, 14, 3, 1, rimD); p.rect(12, 15, 3, 1, mix(rimD, K, 0.45)); } }
  if (!(m & U)) { if (!(m & L)) { p.px(0, 0, null); p.px(1, 0, K); p.px(0, 1, K); } if (!(m & R)) { p.px(15, 0, null); p.px(14, 0, K); p.px(15, 1, K); } }
  // terrace life: one thing here and there, never the same beside itself
  if ((m & (L | R)) !== (L | R)) return;
  const y = m & U ? 0 : 5, sh = mix(floor, r.d, 0.5);
  if (look === 1) { p.rect(3, y + 2, 10, 6, '#b8493c'); p.rect(3, y + 2, 10, 1, GOLD); p.rect(3, y + 7, 10, 1, GOLD); p.dither(4, y + 4, 8, 2, '#d9735a'); p.rect(3, y + 8, 10, 1, sh); }
  else if (look === 2) { p.ell(5, y + 4, 2.2, 2.2, '#b8694a'); p.px(4, y + 3, '#e09a70'); p.px(5, y + 4, DARK); p.ell(10.5, y + 5, 1.7, 1.7, '#a35a48'); p.px(10, y + 4, '#e09a70'); p.rect(6, y + 6, 2, 1, sh); p.rect(11, y + 7, 2, 1, sh); }
  else if (look === 3) {
    // the way up: a hatch with the top of a ladder
    p.rect(4, y, 8, 9, '#9a6a42'); p.rect(4, y, 8, 1, '#c99a58'); p.rect(5, y + 1, 6, 7, '#2a2028'); p.rect(6, y + 2, 1, 6, '#c99a58'); p.rect(9, y + 2, 1, 6, '#8f6a42'); for (const i of [3, 5]) p.rect(7, y + i, 2, 1, '#c99a58'); p.rect(12, y + 1, 1, 9, sh); p.rect(5, y + 9, 8, 1, sh);
  } else if (look === 4) { p.rect(1, y + 1, 1, 7, '#6b4a2f'); p.rect(14, y + 1, 1, 7, '#6b4a2f'); for (let x = 1; x < 15; x++) p.px(x, y + 2 + (x > 4 && x < 11 ? 1 : 0), CREAM); p.rect(3, y + 3, 3, 4, '#2f8f8a'); p.rect(7, y + 4, 3, 3, CREAM); p.rect(11, y + 3, 2, 4, '#c4693e'); p.rect(3, y + 8, 10, 1, sh); }
}
export function paintRoof(p: Pix, id: string, m: number, look = 0): void {
  const r = ROOFS[id] ?? ROOFS.roof_red!;
  if (r.k === 'flat') { paintFlatRoof(p, r, m, look); return; }
  roofBody(p, r, look);
  const top = !(m & U), bot = !(m & D), lft = !(m & L), rgt = !(m & R);
  if (r.k === 'leaf') {
    // living canopy: lantern fruit, ragged silhouette on the open sides
    if (top) shade(p, 0, 0, 16, 9, -0.1);
    if (bot) shade(p, 0, 9, 16, 7, 0.1);
    if (m & U || !bot) { p.px(5, 9, FIRE); p.px(5, 8, FIREL); p.px(4, 9, EMB); p.px(12, 4, FIRE); p.px(12, 3, FIREL); }
    else { p.px(9, 6, FIRE); p.px(9, 5, FIREL); p.px(8, 6, EMB); }
    if (bot) { for (let x = 0; x < 16; x++) { const j = hash(x >> 1, 3, 84) < 0.5 ? 1 : 0; p.px(x, 15, K); if (j) p.px(x, 14, r.d); else p.px(x, 14, mix(r.b, r.d, 0.5)); } }
    const cut = (x: number, y: number): void => { p.px(x, y, null); };
    if (top) for (let x = 0; x < 16; x++) { const d = hash(x >> 1, 1, 85) < 0.5 ? 1 : 0; for (let y = 0; y < d; y++) cut(x, y); p.px(x, d, K); p.px(x, d + 1, r.l); }
    if (lft) for (let y = 0; y < 16; y++) { const d = hash(y >> 1, 2, 86) < 0.5 ? 1 : 0; for (let x = 0; x < d; x++) cut(x, y); p.px(d, y, K); if (p.get(d + 1, y) !== K) p.px(d + 1, y, r.l); }
    if (rgt) for (let y = 0; y < 16; y++) { const d = hash(y >> 1, 4, 87) < 0.5 ? 1 : 0; for (let x = 0; x < d; x++) cut(15 - x, y); p.px(15 - d, y, K); if (p.get(14 - d, y) !== K) p.px(14 - d, y, r.d); }
    const corner = (cx: number, cy: number, sx: number, sy: number): void => { for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const x = cx + sx * i, y = cy + sy * j, d = (5.5 - i) * (5.5 - i) + (5.5 - j) * (5.5 - j); if (d > 30) cut(x, y); else if (d > 21) p.px(x, y, K); } };
    if (top && lft) corner(0, 0, 1, 1);
    if (top && rgt) corner(15, 0, -1, 1);
    if (bot && lft) { p.px(0, 15, null); p.px(1, 15, null); p.px(0, 14, null); p.px(1, 14, K); p.px(2, 15, K); }
    if (bot && rgt) { p.px(15, 15, null); p.px(14, 15, null); p.px(15, 14, null); p.px(14, 14, K); p.px(13, 15, K); }
    return;
  }
  // light: upper slope catches the sun, the right end falls into shade
  if (top) shade(p, 0, 0, 16, 8, -0.1);
  if (bot && r.k !== 'snow') { shade(p, 0, top ? 9 : 4, 16, 16, 0.07); shade(p, 0, 10, 16, 6, 0.07); }
  if (rgt) { shade(p, 9, 0, 7, 16, 0.12); shade(p, 12, 0, 4, 16, 0.1); }
  if (lft) shade(p, 0, 0, 5, 16, -0.08);
  const cap = r.k === 'snow' ? '#ffffff' : r.k === 'iron' ? '#8e8696' : lighten(r.b, 0.38);
  if (top) {
    p.rect(0, 0, 16, 1, K);
    if (r.k === 'snow') { p.rect(0, 1, 16, 2, r.b); p.rect(0, 3, 16, 2, cap); p.rect(0, 5, 16, 1, mix(r.b, r.d, 0.45)); for (let x = 0; x < 16; x++) if (hash(x >> 1, look, 83) < 0.4) p.px(x, 5, cap); }
    else {
      // a strip of the far slope, then the ridge with its row of caps
      const far = mix(r.b, r.d, 0.55);
      p.rect(0, 1, 16, 2, far); for (let x = 1; x < 16; x += 4) p.px(x, 2, r.d);
      p.rect(0, 3, 16, 1, cap); p.rect(0, 4, 16, 1, mix(r.b, r.l, 0.6)); p.rect(0, 5, 16, 1, r.d);
      if (r.k === 'thatch') for (let x = 0; x < 16; x++) { p.px(x, 3 + (x % 2), '#a8843c'); p.px(x, 5, x % 4 === 1 ? '#6b4a2f' : r.d); }
      else for (let x = 3; x < 16; x += 4) { p.px(x, 3, mix(r.b, r.d, 0.3)); p.px(x, 4, r.d); }
    }
  }
  if (bot) {
    if (r.k === 'snow') { p.rect(0, 11, 16, 2, '#ffffff'); p.rect(0, 13, 16, 1, r.b); p.rect(0, 14, 16, 1, r.d); for (let x = 0; x < 16; x++) if (hash(x >> 1, 5, 88) < 0.4) { p.px(x, 13, '#ffffff'); p.px(x, 14, r.b); } p.rect(0, 15, 16, 1, '#3d4a63'); }
    else if (r.k === 'thatch') { p.rect(0, 13, 16, 1, r.l); for (let x = 0; x < 16; x++) { p.px(x, 14, x % 3 === 0 ? r.d : mix(r.b, r.d, 0.35)); p.px(x, 15, x % 3 === 1 ? '#6b5428' : K); } }
    else if (r.k === 'iron') { p.rect(0, 12, 16, 1, '#8e8696'); p.rect(0, 13, 16, 1, r.b); p.rect(0, 14, 16, 1, r.d); p.rect(0, 15, 16, 1, K); for (let x = 2; x < 16; x += 5) p.px(x, 13, '#8e8696'); }
    else { p.rect(0, 14, 16, 1, mix(r.d, K, 0.35)); p.rect(0, 15, 16, 1, K); for (let x = 0; x < 16; x++) if (p.get(x, 13) !== r.d) p.px(x, 13, mix(r.b, r.l, 0.75)); }
  }
  const board = r.k === 'snow' ? '#ffffff' : r.k === 'thatch' ? r.l : r.k === 'iron' ? '#6e6478' : lighten(r.b, 0.3);
  const boardD = r.k === 'snow' ? r.d : mix(r.d, K, 0.25);
  if (lft) { p.rect(0, 0, 1, 16, K); p.rect(1, top ? 1 : 0, 2, bot ? 15 - (top ? 1 : 0) : 16, board); p.rect(2, top ? 2 : 0, 1, bot ? 13 - (top ? 2 : 0) : 16, mix(board, r.b, 0.5)); p.rect(3, top ? 3 : 0, 1, bot ? 12 - (top ? 3 : 0) : 16, r.d); }
  if (rgt) { p.rect(15, 0, 1, 16, K); p.rect(13, top ? 1 : 0, 2, bot ? 15 - (top ? 1 : 0) : 16, boardD); p.rect(13, top ? 2 : 0, 1, bot ? 13 - (top ? 2 : 0) : 16, mix(boardD, r.b, 0.4)); }
  if (top && lft) { p.px(0, 0, null); p.px(1, 0, null); p.px(0, 1, null); p.px(1, 1, K); p.px(2, 0, K); p.px(0, 2, K); }
  if (top && rgt) { p.px(15, 0, null); p.px(14, 0, null); p.px(15, 1, null); p.px(14, 1, K); p.px(13, 0, K); p.px(15, 2, K); }
  if (bot) { if (lft) p.px(0, 15, K); if (rgt) p.px(15, 15, K); }
}
for (const id of ROOF_IDS) B[id] = (p) => paintRoof(p, id, L | R | U | D);

// ================================================================ outside walls
const STYLES = ['wood', 'stone', 'sand', 'leaf', 'reed', 'ember', 'log', 'house'] as const;
type Style = (typeof STYLES)[number];
const WALL_STYLE: Record<string, Style> = { wall_wood: 'wood', wall_stone: 'stone', wall_sand: 'sand', wall_leaf: 'leaf', wall_reed: 'reed', wall_ember: 'ember', wall_log: 'log', house_wall: 'house' };
const WALLISH = new Set(['wall_wood', 'wall_stone', 'wall_sand', 'wall_leaf', 'wall_reed', 'wall_ember', 'wall_log', 'window_wood', 'window_stone', 'door_tile']);

function courses(p: Pix, base: string, mortar: string, light: string, seed: number): void {
  p.fill(base);
  for (let row = 0; row < 4; row++) {
    const y = row * 4, off = row % 2 ? 4 : 0;
    for (let b = 0; b < 2; b++) {
      const t = hash(b, row, seed), x0 = (off + b * 8) % 16;
      const c = t < 0.25 ? mix(base, mortar, 0.22) : t > 0.75 ? mix(base, light, 0.35) : base;
      for (let i = 0; i < 8; i++) { p.px((x0 + i) % 16, y, mix(c, light, 0.45)); p.px((x0 + i) % 16, y + 1, c); p.px((x0 + i) % 16, y + 2, c); }
      p.rect((x0 + 7) % 16, y, 1, 3, mortar);
    }
    p.rect(0, y + 3, 16, 1, mortar);
  }
  p.speckle(mix(base, mortar, 0.3), 0.04, seed + 1, true);
}
function wallBody(p: Pix, s: Style, m: number): void {
  switch (s) {
    case 'wood':
      if (m & U) {
        // lower storey: board-and-batten
        p.fill('#a8743f');
        for (let x = 0; x < 16; x += 4) { p.rect(x, 0, 1, 16, '#c4955a'); p.rect(x + 3, 0, 1, 16, '#80533e'); }
        for (const [x, y] of [[1, 6], [9, 10], [6, 3], [13, 8]] as const) p.px(x, y, '#80533e');
      } else {
        p.fill('#ead9a8'); p.speckle('#dcc892', 0.1, 61); p.speckle(CREAM, 0.05, 62);
        p.rect(0, 0, 16, 2, '#8a5a38'); p.rect(0, 2, 16, 1, '#5a3a26');
        if (m & D) { p.rect(0, 12, 16, 3, '#8a5a38'); p.rect(0, 12, 16, 1, '#a8743f'); p.rect(0, 15, 16, 1, '#5a3a26'); p.px(4, 13, '#5a3a26'); p.px(12, 13, '#5a3a26'); }
      }
      break;
    case 'stone': courses(p, '#a39f95', '#6a6763', '#c9bca1', 63); break;
    case 'sand':
      p.fill('#e4bd7c'); p.speckle('#d5aa66', 0.08, 67); p.speckle('#f1d69b', 0.05, 68);
      p.line(2, 6, 5, 7, '#c99a58'); p.line(10, 10, 13, 10, '#c99a58'); p.px(12, 5, '#f1d69b'); p.px(13, 5, '#f1d69b');
      break;
    case 'leaf':
      p.fill('#7a5a3c');
      for (let x = 0; x < 16; x++) { const h = hash(x, 0, 64); if (h < 0.3) p.rect(x, 0, 1, 16, '#5f432c'); else if (h > 0.75) p.rect(x, 0, 1, 16, '#967250'); }
      for (const [x, y] of [[3, 5], [11, 9]] as const) { p.rect(x, y, 2, 3, '#4a3322'); p.px(x, y, '#5f432c'); p.px(x + 2, y + 1, '#967250'); }
      for (const [x, y] of [[6, 3], [12, 12]] as const) { p.px(x, y, '#4a8a55'); p.px(x + 1, y, '#7fb86a'); p.px(x, y + 1, '#37694a'); p.px(x + 1, y + 1, '#4a8a55'); }
      break;
    case 'reed':
      for (let x = 0; x < 16; x++) { const h = hash(x >> 1, 0, 69); p.rect(x, 0, 1, 16, x % 2 ? '#6e6a3a' : h < 0.4 ? '#a89c58' : h > 0.8 ? '#8fa05c' : '#9a8c4c'); }
      for (const y of [4, 10]) { p.rect(0, y, 16, 1, '#6b4a2f'); for (let x = 1; x < 16; x += 4) p.px(x, y, '#b58a5a'); p.dither(0, y + 1, 16, 1, '#5e5a32'); }
      break;
    case 'ember':
      courses(p, '#4a4050', '#221f29', '#6e6478', 65);
      p.rect(0, 7, 16, 2, '#5e5c6a'); p.rect(0, 7, 16, 1, '#8e8c9a'); p.rect(0, 9, 16, 1, '#221f29');
      for (let x = 2; x < 16; x += 4) p.px(x, 8, '#b8b6c4');
      p.px(5, 13, EMB); p.px(6, 13, FIRE);
      break;
    case 'log':
      for (let y = 0; y < 16; y += 4) {
        p.rect(0, y, 16, 1, '#c09868'); p.rect(0, y + 1, 16, 1, '#a57a52'); p.rect(0, y + 2, 16, 1, '#8f6a42'); p.rect(0, y + 3, 16, 1, '#4f3622');
        const kx = (y * 3 + 5) % 14; p.px(kx, y + 1, '#6b4a2f'); p.px(kx + 1, y + 1, '#6b4a2f'); p.px((kx + 7) % 15, y + 2, '#a57a52');
      }
      break;
    case 'house': break;
  }
}
function paintWall(p: Pix, s: Style, m: number): void {
  wallBody(p, s, m);
  const top = !(m & U), bot = !(m & D), lft = !(m & L), rgt = !(m & R);
  if (top) {
    // tucked under the eave
    shade(p, 0, 0, 16, 2, 0.42); shade(p, 0, 2, 16, 1, 0.2);
    if (s === 'sand') for (let x = 2; x < 16; x += 5) { p.rect(x, 3, 2, 2, '#6b4a2f'); p.px(x, 3, '#b58a5a'); p.px(x + 1, 5, '#b98a50'); p.px(x + 2, 5, '#b98a50'); }
    if (s === 'log') for (const [x, n] of [[2, 3], [5, 2], [9, 4], [12, 2], [14, 3]] as const) { p.rect(x, 0, 1, n, '#dff1f6'); p.px(x, n, '#a6c8db'); p.px(x, 0, '#ffffff'); }
    if (s === 'reed') for (let x = 0; x < 16; x++) if (hash(x, 7, 90) < 0.55) { p.px(x, 0, '#b08f44'); if (hash(x, 8, 90) < 0.5) p.px(x, 1, '#8a6d33'); }
    if (s === 'leaf') for (const [x, n] of [[1, 2], [5, 4], [9, 2], [12, 5], [14, 1]] as const) { p.rect(x, 0, 1, n, '#37694a'); p.px(x, n, n > 3 ? FIRE : '#7fb86a'); if (n > 3) p.px(x, n - 1, FIREL); }
    if (s === 'stone') { p.rect(0, 3, 16, 1, '#c9bca1'); }
  }
  if (bot) {
    switch (s) {
      case 'wood': p.rect(0, 12, 16, 3, '#8a867c'); p.rect(0, 12, 16, 1, '#b3ab9a'); for (let x = 3; x < 16; x += 5) p.rect(x, 13, 1, 2, SM); p.rect(0, 15, 16, 1, K); break;
      case 'stone': p.rect(0, 11, 16, 4, '#8a867c'); p.rect(0, 11, 16, 1, '#c9bca1'); p.rect(0, 14, 16, 1, SM); for (const x of [5, 13]) p.rect(x, 12, 1, 2, SM); p.rect(0, 15, 16, 1, K); break;
      case 'sand': p.dither(0, 11, 16, 1, '#cfa462'); p.rect(0, 12, 16, 3, '#cfa462'); p.dither(0, 13, 16, 1, '#b98a50'); p.rect(0, 14, 16, 1, '#b98a50'); p.rect(0, 15, 16, 1, mix('#80533e', K, 0.4)); break;
      case 'leaf': p.rect(0, 15, 16, 1, K); for (const [x, w] of [[0, 3], [6, 4], [12, 4]] as const) { p.rect(x, 13, w, 2, '#5f432c'); p.rect(x, 13, w, 1, '#967250'); p.px(x + w, 14, '#5f432c'); } p.px(4, 14, '#4a8a55'); p.px(10, 14, '#7fb86a'); break;
      case 'reed':
        // raised on stilts: the planking shows between the legs
        p.rect(0, 10, 16, 2, '#6b4a2f'); p.rect(0, 10, 16, 1, '#8f6a42'); p.rect(0, 12, 16, 4, null);
        p.rect(0, 12, 16, 2, SH); for (const x of [2, 10]) { p.rect(x, 12, 3, 4, '#5a4632'); p.rect(x, 12, 1, 4, '#8f6a42'); p.rect(x - 1, 15, 5, 1, K); }
        break;
      case 'ember': p.rect(0, 11, 16, 4, '#352f3b'); p.rect(0, 11, 16, 1, '#6e6478'); for (const x of [3, 11]) p.rect(x, 12, 1, 3, '#17141b'); p.rect(6, 13, 3, 1, EMB); p.px(7, 13, FIRE); p.rect(0, 15, 16, 1, K); break;
      case 'log': p.rect(0, 15, 16, 1, K); for (let x = 0; x < 16; x++) { const h = 1 + (hash(x >> 1, 9, 91) < 0.5 ? 1 : 0) + (hash(x >> 2, 10, 91) < 0.4 ? 1 : 0); p.rect(x, 15 - h, 1, h, '#e4f0f2'); p.px(x, 15 - h, '#ffffff'); } p.dither(0, 14, 16, 1, '#c5dce8'); break;
      case 'house': break;
    }
  }
  const post: Record<Style, [string, string, string]> = {
    wood: ['#a8743f', '#8a5a38', '#5a3a26'], stone: ['#c9bca1', '#b3ab9a', '#6a6763'], sand: ['#f1d69b', '#e4bd7c', '#b98a50'], leaf: ['#967250', '#6b4a32', '#4a3322'],
    reed: ['#e0c878', '#c9a94e', '#8a6d33'], ember: ['#8e8c9a', '#5e5c6a', '#33313b'], log: ['#d2a877', '#a57a52', '#6b4a2f'], house: [W, WD, WDD],
  };
  const [pl, pm, pd] = post[s];
  const y1 = bot && s === 'reed' ? 12 : 16;
  const ends = (x0: number, lit: boolean): void => {
    if (s === 'log') {
      // notched corner: the end grain of the crossing logs
      for (let y = 0; y < 16; y += 4) { p.rect(x0, y, 3, 3, lit ? '#d2a877' : '#b58a5a'); p.px(x0 + 1, y + 1, '#8f6a42'); p.rect(x0, y + 3, 3, 1, '#4f3622'); p.px(x0, y, lit ? '#ecd0a4' : '#d2a877'); }
      if (bot) { p.rect(x0, 13, 3, 2, '#e4f0f2'); p.rect(x0, 13, 3, 1, '#ffffff'); }
      return;
    }
    if (s === 'stone') { for (let y = 0; y < (bot ? 11 : 16); y += 4) { const w = (y / 4) % 2 ? 3 : 5; const x = lit ? x0 : x0 + 3 - w; p.rect(x, y, w, 3, lit ? '#d6cbb2' : '#b3ab9a'); p.rect(x, y, w, 1, lit ? '#e6dcc4' : '#c9bca1'); p.px(lit ? x + w : x - 1, y + 1, '#6a6763'); p.px(lit ? x + w : x - 1, y + 2, '#6a6763'); } return; }
    if (s === 'sand') { shade(p, x0, 0, 3, y1, lit ? -0.25 : 0.14); return; }
    if (s === 'leaf') { shade(p, x0, 0, 3, y1, lit ? -0.18 : 0.3); return; }
    p.rect(x0, 0, 3, y1, pm); p.rect(lit ? x0 : x0 + 2, 0, 1, y1, lit ? pl : pd); p.rect(lit ? x0 + 2 : x0, 0, 1, y1, lit ? pd : pm);
    if (s === 'reed') for (let y = 3; y < y1; y += 5) p.rect(x0, y, 3, 1, pd);
    if (s === 'ember') for (let y = 2; y < y1; y += 5) p.px(x0 + 1, y, '#b8b6c4');
    if (s === 'wood' && bot) { p.rect(x0, 12, 3, 3, '#99958b'); p.rect(x0, 12, 3, 1, '#c9bca1'); }
    if (top) shade(p, x0, 0, 3, 2, 0.35);
  };
  if (lft) { ends(1, true); p.rect(0, 0, 1, y1, K); if (s === 'sand' && bot) { p.px(0, 15, null); p.px(1, 15, K); } }
  if (rgt) { ends(12, false); p.rect(15, 0, 1, y1, K); if (s === 'sand' && bot) { p.px(15, 15, null); p.px(14, 15, K); } }
  if (!lft && !rgt && s === 'wood' && !(m & U)) { p.rect(0, 3, 1, bot ? 9 : 9, '#8a5a38'); }
}
const WALL_IDS = ['wall_wood', 'wall_stone', 'wall_sand', 'wall_leaf', 'wall_reed', 'wall_ember', 'wall_log'];
for (const id of WALL_IDS) variants(id, 16, (p, m) => paintWall(p, WALL_STYLE[id]!, m), (nb) => mask4(nb, WALLISH), L | R);

// ================================================================ interior shell (house theme)
const DL = 16, DR = 32;
const HOUSEISH = new Set(['house_wall', 'window_wood', 'window_stone', 'door_tile']);
const houseish = (v: string | null | undefined): boolean => v === undefined || inSet(HOUSEISH, v);
function houseMask(nb: Neighbour): number {
  return (houseish(nb(-1, 0)) ? L : 0) | (houseish(nb(1, 0)) ? R : 0) | (houseish(nb(0, -1)) ? U : 0) | (houseish(nb(0, 1)) ? D : 0) | (houseish(nb(-1, 1)) ? DL : 0) | (houseish(nb(1, 1)) ? DR : 0);
}
const CAP = '#3f3138', CAPL = '#6e5a52', CAPD = '#241c24';
function paintHouseWall(p: Pix, m: number): void {
  p.fill(CAP);
  p.speckle(mix(CAP, CAPD, 0.4), 0.05, 40);
  const face = !(m & D);
  if (!(m & U)) { p.rect(0, 0, 16, 1, CAPL); }
  if (!(m & L)) { p.rect(0, 0, 1, 16, CAPL); }
  if (!(m & R)) { p.rect(15, 0, 1, 16, CAPD); p.rect(14, 0, 1, 16, mix(CAP, CAPD, 0.6)); }
  if (!face) {
    if (m & R && !(m & DR)) p.rect(15, 4, 1, 12, CAPD);
    if (m & L && !(m & DL)) p.rect(0, 4, 1, 12, CAPL);
    return;
  }
  // the wall that faces the room: plaster over a wainscot, skirting at the floor
  p.rect(0, 3, 16, 1, CAPD);
  p.rect(0, 4, 16, 7, '#e9dab0'); p.rect(0, 4, 16, 1, '#b9a67c'); p.dither(0, 5, 16, 1, '#d2c092');
  p.speckle('#dccb9c', 0.07, 41, false);
  p.rect(0, 0, 16, 3, CAP); if (!(m & U)) p.rect(0, 0, 16, 1, CAPL);
  p.rect(0, 3, 16, 1, CAPD);
  p.rect(0, 4, 16, 1, '#b9a67c');
  p.rect(0, 10, 16, 1, '#c9a070'); p.rect(0, 11, 16, 4, '#a5774a'); p.rect(0, 11, 16, 1, '#8a5f3a');
  for (let x = 3; x < 16; x += 4) p.rect(x, 12, 1, 3, '#8a5f3a');
  for (let x = 0; x < 16; x += 4) p.rect(x, 12, 1, 3, '#b98a5a');
  p.rect(0, 15, 16, 1, '#4a3024');
  if (!(m & L)) { p.rect(0, 0, 1, 16, CAPL); }
  if (!(m & R)) { p.rect(15, 0, 1, 16, CAPD); }
  if (m & L && m & DL) { shade(p, 0, 4, 1, 12, 0.25); } // meets the side wall: corner shade
  if (m & R && m & DR) { shade(p, 14, 4, 2, 12, 0.14); }
}
variants('house_wall', 64, paintHouseWall, houseMask, L | R | U);

function planks(p: Pix, base: string, dark: string, light: string, seed: number): void {
  p.fill(base);
  for (let row = 0; row < 4; row++) {
    const y = row * 4;
    const t = hash(row, 0, seed);
    const c = t < 0.3 ? mix(base, dark, 0.18) : t > 0.7 ? mix(base, light, 0.22) : base;
    p.rect(0, y, 16, 3, c); p.rect(0, y, 16, 1, mix(c, light, 0.35)); p.rect(0, y + 3, 16, 1, mix(base, dark, 0.75));
    const j = [5, 13, 2, 9][row]!;
    p.rect(j, y, 1, 3, mix(base, dark, 0.75)); p.px((j + 1) % 16, y + 1, mix(c, dark, 0.3)); p.px((j + 15) % 16, y + 1, mix(c, light, 0.5));
    p.px((j + 7) % 16, y + 2, mix(c, dark, 0.25)); p.px((j + 8) % 16, y + 2, mix(c, dark, 0.25));
  }
}
/** Room floors darken under the north wall and beside the west wall (bit 1 / bit 2). */
function roomFloor(id: string, paint: (p: Pix) => void): void {
  variants(id, 4, (p, m) => {
    paint(p);
    if (m & 1) { shade(p, 0, 0, 16, 2, 0.3); for (let x = 0; x < 16; x++) if (x % 2 === 0) shade(p, x, 2, 1, 1, 0.3); }
    if (m & 2) { shade(p, 0, m & 1 ? 2 : 0, 1, 16, 0.24); }
  }, (nb) => (inSet(HOUSEISH, nb(0, -1, 'objects')) ? 1 : 0) | (inSet(HOUSEISH, nb(-1, 0, 'objects')) ? 2 : 0), 0);
}
roomFloor('wood_floor', (p) => planks(p, '#b98f5e', '#7d5a38', '#d8b282', 12));
roomFloor('house_floor', (p) => {
  // warm terracotta paving
  const b = '#c98a5c', d = '#96593d', l = '#e0a878';
  p.fill(b);
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
    const x = tx * 8, y = ty * 8, t = hash(tx, ty, 14);
    const c = t < 0.35 ? mix(b, d, 0.16) : t > 0.7 ? mix(b, l, 0.25) : b;
    p.rect(x, y, 7, 7, c); p.rect(x, y, 7, 1, mix(c, l, 0.5)); p.rect(x, y, 1, 7, mix(c, l, 0.3)); p.rect(x + 7, y, 1, 8, d); p.rect(x, y + 7, 8, 1, d);
  }
});
roomFloor('house_floor2', (p) => {
  // woven rush matting
  const a = '#b9a55e', d = '#a08f4e', l = '#c8b56e';
  p.fill(a);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const cell = (Math.floor(x / 4) + Math.floor(y / 4)) % 2;
    if (cell ? x % 4 === 3 : y % 4 === 3) p.px(x, y, d);
    else if (cell ? x % 4 === 0 : y % 4 === 0) p.px(x, y, l);
    else if (cell ? x % 2 === 0 : y % 2 === 0) p.px(x, y, mix(a, d, 0.4));
  }
});
const RUGISH = new Set(['rug']);
const CARPETISH = new Set(['carpet']);
function paintCarpet(p: Pix, m: number): void {
  const b = '#a8453c', d = '#8a3534', l = '#c05a48';
  p.fill(b);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x + y) % 4 === 0) p.px(x, y, d); else if ((x - y + 16) % 4 === 0 && (x + y) % 2 === 1) p.px(x, y, l);
  p.px(7, 7, GOLD); p.px(8, 8, GOLD); p.px(8, 7, '#f1d69b'); p.px(7, 8, '#b98a3a');
  const edge = (h: boolean, at: number, lit: boolean): void => {
    for (let i = 0; i < 16; i++) {
      const px = (a: number, c: string): void => (h ? p.px(i, a, c) : p.px(a, i, c));
      px(at, lit ? '#d9735a' : '#6e2a2e'); px(at + (at ? -1 : 1), b); px(at + (at ? -2 : 2), GOLD); px(at + (at ? -3 : 3), b);
    }
  };
  if (!(m & U)) edge(true, 0, true);
  if (!(m & D)) edge(true, 15, false);
  if (!(m & L)) edge(false, 0, true);
  if (!(m & R)) edge(false, 15, false);
}
variants('carpet', 16, paintCarpet, (nb) => mask4(nb, CARPETISH), L | R | U | D);
function paintRug(p: Pix, m: number): void {
  const b = '#2f6f8f', d = '#255a78', l = '#4a8fb0';
  const x0 = m & L ? 0 : 2, x1 = m & R ? 16 : 14, y0 = m & U ? 0 : 2, y1 = m & D ? 16 : 14;
  p.rect(x0, y0, x1 - x0, y1 - y0, b); p.dither(x0, y0, x1 - x0, y1 - y0, d);
  if (!(m & U)) { p.rect(x0, y0, x1 - x0, 1, GOLD); p.rect(x0, y0 + 2, x1 - x0, 1, CREAM); }
  if (!(m & D)) { p.rect(x0, y1 - 1, x1 - x0, 1, '#b98a3a'); p.rect(x0, y1 - 3, x1 - x0, 1, CREAM); }
  if (!(m & L)) { p.rect(x0, y0, 1, y1 - y0, GOLD); for (let y = y0 + 1; y < y1; y += 2) p.px(x0 - 1, y, CREAM); }
  if (!(m & R)) { p.rect(x1 - 1, y0, 1, y1 - y0, '#b98a3a'); for (let y = y0 + 1; y < y1; y += 2) p.px(x1, y, CREAM); }
  p.poly([8, 5, 11, 8, 8, 11, 5, 8], RED); p.px(7, 7, GOLD); p.px(8, 8, GOLD); p.px(8, 7, '#e59a7a'); p.px(7, 8, REDD);
  if (m & L) { p.px(0, 7, l); p.px(0, 8, l); p.px(1, 8, CREAM); p.px(1, 7, CREAM); }
  if (m & R) { p.px(15, 7, l); p.px(15, 8, l); p.px(14, 8, CREAM); p.px(14, 7, CREAM); }
}
variants('rug', 16, paintRug, (nb) => mask4(nb, RUGISH), 0);

// ================================================================ windows, doors, chimneys
function styleOf(nb: Neighbour, fallback: Style): Style {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1], [0, -1]] as const) {
    const v = nb(dx, dy);
    const s = typeof v === 'string' ? WALL_STYLE[v] : undefined;
    if (s) return s;
  }
  return fallback;
}
function paintWindow(p: Pix, s: Style): void {
  const glassLit = (x: number, y: number, w: number, h: number): void => { p.rect(x, y, w, h, FIREL); p.rect(x, y + Math.ceil(h / 2), w, Math.floor(h / 2), FIRE); p.px(x, y, '#fff3c4'); };
  switch (s) {
    case 'wood': {
      p.rect(4, 3, 9, 9, '#6b4a2f'); p.rect(4, 3, 9, 1, '#a8743f'); glassLit(5, 4, 7, 7); p.rect(8, 4, 1, 7, '#6b4a2f'); p.rect(5, 7, 7, 1, '#6b4a2f');
      for (const x of [2, 13]) { p.rect(x, 3, 2, 9, '#3d7a6a'); p.rect(x, 3, 2, 1, '#5fa08a'); p.rect(x, 7, 2, 1, '#2a5a52'); p.rect(x, 11, 2, 1, '#2a5a52'); }
      p.rect(3, 11, 11, 3, '#8a5a38'); p.rect(3, 11, 11, 1, '#4a8a55'); p.rect(3, 14, 11, 1, '#5a3a26');
      for (const [x, c] of [[4, RED], [7, FIREL], [10, '#e0668a'], [12, RED]] as const) { p.px(x, 10, c); p.px(x + 1, 11, '#7fb86a'); }
      break;
    }
    case 'log': {
      p.rect(3, 3, 10, 10, '#4f3622'); p.rect(3, 3, 10, 1, '#8f6a42'); glassLit(4, 4, 8, 7); p.rect(7, 4, 2, 7, '#4f3622'); p.rect(4, 7, 8, 1, '#4f3622');
      p.px(4, 4, '#dff1f6'); p.px(5, 4, '#dff1f6'); p.px(4, 5, '#dff1f6'); p.px(11, 10, '#dff1f6'); p.px(10, 10, '#dff1f6'); p.px(11, 9, '#dff1f6');
      p.rect(2, 11, 12, 2, '#e4f0f2'); p.rect(3, 10, 4, 1, '#ffffff'); p.rect(9, 10, 3, 1, '#ffffff'); p.rect(2, 13, 12, 1, '#a6c8db');
      for (const x of [1, 13]) { p.rect(x, 3, 2, 8, '#a8453c'); p.rect(x, 3, 2, 1, '#d9735a'); p.rect(x, 6, 2, 1, '#7a2f33'); }
      break;
    }
    case 'reed': {
      p.rect(3, 3, 10, 10, '#8a6d33'); p.rect(3, 3, 10, 1, '#e0c878'); p.rect(4, 4, 8, 8, '#2a2531');
      p.rect(4, 4, 8, 4, '#cdbb72'); for (let y = 4; y < 8; y += 2) p.rect(4, y + 1, 8, 1, '#8f8046'); p.rect(4, 8, 8, 1, '#6b4a2f'); p.px(8, 9, '#b58a5a'); p.px(8, 10, '#b58a5a');
      p.rect(4, 10, 8, 2, '#4a3a3a'); p.px(5, 10, FIRE); p.px(6, 11, EMB);
      p.rect(2, 13, 12, 1, '#e0c878'); p.rect(2, 14, 12, 1, '#6b4a2f');
      break;
    }
    case 'stone': {
      p.rect(3, 3, 10, 10, '#6a6763'); p.rect(4, 2, 8, 1, '#6a6763');
      p.rect(3, 3, 10, 1, '#d6cbb2'); p.rect(4, 2, 8, 1, '#e6dcc4'); p.rect(7, 1, 2, 2, '#e6dcc4'); p.px(7, 3, '#b3ab9a'); p.px(8, 3, '#b3ab9a');
      p.rect(4, 4, 8, 8, '#284b73'); p.rect(4, 4, 8, 4, '#3f7ea8'); p.px(4, 4, '#6a6763'); p.px(11, 4, '#6a6763');
      p.line(5, 9, 8, 6, '#abdcd8'); p.px(10, 10, FIREL); p.px(9, 10, FIRE); p.px(10, 9, FIRE);
      p.rect(7, 4, 2, 8, '#55534f'); p.rect(4, 8, 8, 1, '#55534f');
      p.rect(2, 12, 12, 2, '#d6cbb2'); p.rect(2, 12, 12, 1, '#e6dcc4'); p.rect(2, 14, 12, 1, '#55534f'); p.px(3, 11, '#6f9f52'); p.px(4, 11, '#4a8348');
      break;
    }
    case 'sand': {
      for (let x = 2; x < 14; x++) { const c = Math.floor((x - 2) / 2) % 2 ? CREAM : '#2f8f8a'; p.rect(x, 1, 1, 3, c); p.px(x, 4, x % 2 ? darken(c, 0.3) : c); }
      p.rect(2, 0, 12, 1, '#6b4a2f'); p.rect(2, 5, 12, 1, 'rgba(21,15,31,0.25)');
      p.rect(4, 6, 8, 7, '#9a6a42'); p.rect(5, 5, 6, 1, '#9a6a42'); p.rect(5, 7, 6, 6, '#2a3a52'); p.rect(6, 6, 4, 1, '#2a3a52'); p.rect(5, 7, 6, 2, '#3f6a8a');
      p.rect(8, 6, 1, 7, '#b98a50'); p.rect(5, 9, 6, 1, '#b98a50'); p.px(6, 11, FIRE);
      p.rect(3, 13, 10, 1, '#f1d69b'); p.rect(3, 14, 10, 1, '#b98a50');
      break;
    }
    case 'ember': {
      for (const [x, y] of [[3, 4], [12, 4], [3, 12], [12, 12], [2, 8], [13, 8]] as const) p.px(x, y, EMB);
      p.rect(4, 3, 8, 10, '#33313b'); p.rect(4, 3, 8, 1, '#8e8c9a'); p.rect(5, 4, 6, 8, EMB); p.rect(5, 6, 6, 5, FIRE); p.rect(6, 8, 4, 3, FIREL);
      p.rect(7, 4, 1, 8, '#33313b'); p.rect(9, 4, 1, 8, '#33313b'); p.rect(5, 7, 6, 1, '#33313b');
      p.rect(3, 13, 10, 1, '#8e8c9a'); p.rect(3, 14, 10, 1, '#221f29'); p.px(4, 3, '#b8b6c4'); p.px(11, 3, '#b8b6c4');
      break;
    }
    case 'leaf': {
      p.ell(8, 8, 4.6, 4.6, '#4a3322'); p.ell(8, 8, 3.4, 3.4, FIRE); p.ell(7.5, 7.5, 2, 2, FIREL); p.rect(8, 5, 1, 7, '#4a3322'); p.rect(5, 8, 7, 1, '#4a3322');
      p.px(4, 4, '#7fb86a'); p.px(5, 3, '#4a8a55'); p.px(11, 12, '#7fb86a'); p.px(12, 12, '#4a8a55');
      break;
    }
    case 'house': {
      // seen from inside: daylight, curtains, a deep sill
      p.rect(2, 3, 12, 10, '#6b4a2f'); p.rect(2, 3, 12, 1, '#a5774a');
      p.rect(3, 4, 10, 8, '#9ad8ee'); p.rect(3, 4, 10, 3, '#c8ecf6'); p.rect(5, 5, 3, 1, '#ffffff'); p.rect(9, 7, 3, 1, '#ffffff'); p.rect(3, 10, 10, 2, '#8cc86e'); p.px(6, 9, '#8cc86e'); p.px(7, 9, '#8cc86e');
      p.rect(8, 4, 1, 8, '#6b4a2f'); p.rect(3, 8, 10, 1, '#6b4a2f');
      for (const x of [3, 11]) { p.rect(x, 4, 2, 7, RED); p.rect(x, 4, 1, 7, '#e0735a'); }
      p.px(4, 10, '#9ad8ee'); p.px(11, 10, '#8cc86e'); p.px(4, 7, REDD); p.px(11, 7, REDD);
      p.rect(1, 12, 14, 2, '#c9a070'); p.rect(1, 12, 14, 1, '#e6c898'); p.rect(1, 14, 14, 1, '#4a3024');
      break;
    }
  }
}
function wallOrFace(p: Pix, s: Style, m: number): void {
  if (s === 'house') paintHouseWall(p, (m & 15) | DL | DR);
  else paintWall(p, s, m);
}
/** Lays down only the columns `cols` of a picture, side by side, away from the corner post of the house: to the left (-1) or to the right (1) of the cell. */
export function narrow(p: Pix, q: Pix, cols: readonly number[], side: number): void {
  cols.forEach((x, i) => { for (let y = 0; y < 16; y++) { const c = q.get(x, y); if (c != null) p.px(side < 0 ? i : 16 - cols.length + i, y, c); } });
}
for (const [id, def] of [['window_wood', 'wood'], ['window_stone', 'stone']] as const) {
  variants(id, STYLES.length * 16, (p, i) => {
    const s = STYLES[i >> 4]!;
    wallOrFace(p, s, i & 15);
    // beside the corner post there is room for a narrower one: whole, with both its shutters, but thinner panes
    const cols = s === 'wood' ? [2, 3, 4, 6, 7, 8, 9, 10, 12, 13, 14] : s === 'log' ? [1, 2, 3, 5, 6, 7, 9, 10, 12, 13, 14] : s === 'stone' ? [2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13] : null;
    const side = !cols ? 0 : !(i & R) && i & L ? -1 : !(i & L) && i & R ? 1 : 0;
    if (!cols || !side) return paintWindow(p, s);
    const q = new Pix(16, 16);
    paintWindow(q, s);
    narrow(p, q, cols, side);
  }, (nb) => {
    const s = styleOf(nb, def);
    return STYLES.indexOf(s) * 16 + (s === 'house' ? houseMask(nb) & 15 : mask4(nb, WALLISH));
  }, STYLES.indexOf(def) * 16 + (L | R));
}
function paintDoor(p: Pix, s: Style | 'plain', m: number): void {
  if (s === 'house') {
    // way out, seen from inside: threshold and daylight spilling in
    paintHouseWall(p, (m & 15) | D | DL | DR);
    p.rect(2, 0, 12, 16, '#7d5a38'); p.rect(2, 0, 12, 1, '#4a3024');
    for (let y = 1; y < 16; y++) p.rect(2, y, 12, 1, mix('#c9a070', '#f4e8c0', Math.min(1, y / 11)));
    p.rect(2, 1, 12, 1, '#8a5f3a'); p.rect(4, 12, 8, 3, '#fff8dc'); p.dither(3, 10, 10, 2, '#fff8dc');
    p.rect(1, 0, 1, 16, CAPD); p.rect(14, 0, 1, 16, CAPD); p.rect(2, 0, 1, 16, '#5a3f2a'); p.rect(13, 0, 1, 16, '#5a3f2a');
    return;
  }
  if (s === 'plain') { p.fill(DARK); } else paintWall(p, s, m);
  const fr: Record<string, [string, string, string]> = {
    plain: [WL, WD, WK], wood: ['#c4955a', '#8a5a38', '#5a3a26'], stone: ['#e6dcc4', '#b3ab9a', '#6a6763'], sand: ['#f8e6b8', '#dba968', '#9a6a42'], leaf: ['#967250', '#6b4a32', '#3a281c'],
    reed: ['#e0c878', '#c9a94e', '#8a6d33'], ember: ['#8e8c9a', '#5e5c6a', '#221f29'], log: ['#d2a877', '#a57a52', '#4f3622'],
  };
  const [l, c, d] = fr[s]!;
  const arch = s === 'stone' || s === 'sand' || s === 'leaf';
  // frame
  p.rect(2, arch ? 2 : 1, 12, 14, c); p.rect(2, arch ? 2 : 1, 1, 14, l); p.rect(13, arch ? 2 : 1, 1, 14, d);
  if (arch) { p.rect(3, 1, 10, 1, c); p.rect(4, 0, 8, 1, l); p.rect(3, 1, 10, 1, l); p.px(2, 2, null); p.px(13, 2, null); wallPatch(p, 2, 2); wallPatch(p, 13, 2); p.rect(7, 0, 2, 2, s === 'leaf' ? FIRE : l); if (s === 'leaf') p.px(7, 0, FIREL); }
  else { p.rect(1, 0, 14, 2, c); p.rect(1, 0, 14, 1, l); p.rect(1, 2, 14, 1, d); }
  // dark inside
  const inside = s === 'ember' ? '#3a1c1e' : DARK;
  p.rect(4, arch ? 3 : 3, 8, 13, inside); if (arch) { p.px(4, 3, c); p.px(11, 3, c); p.rect(5, 2, 6, 1, inside); }
  p.rect(4, 3 + (arch ? 1 : 0), 8, 1, '#000000');
  p.rect(4, 12, 8, 2, s === 'ember' ? '#7a2f2a' : '#3a2f3a'); p.dither(4, 11, 8, 1, s === 'ember' ? '#7a2f2a' : '#3a2f3a'); p.rect(5, 13, 6, 1, s === 'ember' ? EMB : '#5a4a50');
  if (s === 'ember') { p.px(6, 9, EMB); p.px(9, 7, FIRE); p.px(7, 10, FIRE); }
  if (s === 'wood' || s === 'log' || s === 'plain') { p.rect(4, 4, 2, 10, '#8a5a38'); p.rect(4, 4, 1, 10, '#a8743f'); p.px(5, 9, GOLD); p.rect(4, 6, 2, 1, '#5a3a26'); p.rect(4, 11, 2, 1, '#5a3a26'); }
  if (s === 'sand') for (let x = 4; x < 12; x++) { const n = 3 + (hash(x, 1, 93) * 3 | 0); for (let y = 0; y < n; y++) p.px(x, 4 + y, [RED, '#2f8f8a', GOLD][(x + y) % 3]!); }
  if (s === 'reed') { p.rect(4, 3, 8, 3, '#cdbb72'); p.rect(4, 4, 8, 1, '#8f8046'); p.rect(4, 6, 8, 1, '#6b4a2f'); }
  // step
  const st = s === 'log' ? '#e4f0f2' : s === 'ember' ? '#5e5c6a' : s === 'reed' ? '#8f6a42' : s === 'leaf' ? '#6b4a32' : '#b3ab9a';
  p.rect(3, 14, 10, 1, lighten(st, 0.3)); p.rect(3, 15, 10, 1, darken(st, 0.35));
  p.px(2, 15, K); p.px(13, 15, K);
}
/** Keeps the arch corners showing the wall behind (best effort: reuse the pixel to the side). */
function wallPatch(p: Pix, x: number, y: number): void {
  const c = p.get(x < 8 ? x - 1 : x + 1, y);
  if (c) p.px(x, y, c);
}
const DOOR_STYLES = [...STYLES, 'plain'] as const;
variants('door_tile', DOOR_STYLES.length * 16, (p, i) => paintDoor(p, DOOR_STYLES[i >> 4]!, i & 15), (nb) => {
  const l = nb(-1, 0), r = nb(1, 0);
  const s = (typeof l === 'string' && WALL_STYLE[l]) || (typeof r === 'string' && WALL_STYLE[r]) || null;
  if (!s) return 8 * 16;
  return STYLES.indexOf(s) * 16 + (s === 'house' ? houseMask(nb) & 15 : mask4(nb, WALLISH));
}, 8 * 16);

/** A stack that stands in the slope: flashing at its foot, a cap with a dark mouth, thin smoke that drifts off and fades. */
export function paintChimney(p: Pix, rid: string | null, m: number, look: number, f: number): void {
  const k = rid ? ROOFS[rid]!.k : 'clay';
  if (rid) paintRoof(p, rid, m & 15, look > 5 ? 0 : look);
  const stone = k === 'slab' || k === 'slate', iron = k === 'iron';
  const b = iron ? '#5e5c6a' : stone ? '#99958b' : '#a35a48', d = iron ? '#33313b' : stone ? '#5e5c5a' : '#6e3a33', l = iron ? '#8e8c9a' : stone ? '#c9bca1' : '#c47a60';
  if (rid) for (let i = 0; i < 6; i++) p.rect(11, 9 + i, 1 + Math.min(i, 3), 1, mix(ROOFS[rid]!.d, K, 0.3));
  p.rect(4, 7, 8, 8, K);
  p.rect(5, 8, 6, 6, b); p.rect(5, 8, 1, 6, l); p.rect(9, 8, 2, 6, d);
  if (!iron) for (let y = 9; y < 14; y += 2) { p.rect(5, y, 6, 1, d); p.px(y % 4 === 1 ? 7 : 8, y + 1, d); }
  else { p.rect(5, 10, 6, 1, '#8e8c9a'); p.px(6, 12, FIRE); p.px(7, 12, EMB); }
  // the foot: lead or snow laid against the slope
  if (rid) { p.rect(3, 14, 10, 1, k === 'snow' ? '#ffffff' : mix(ROOFS[rid]!.d, '#8e8c9a', 0.45)); p.rect(3, 15, 10, 1, mix(ROOFS[rid]!.d, K, 0.35)); } else p.rect(4, 14, 8, 1, d);
  p.rect(3, 4, 10, 4, K); p.rect(4, 5, 8, 1, k === 'snow' ? '#ffffff' : stone || iron ? l : '#c9bca1'); p.rect(4, 6, 8, 1, k === 'snow' ? '#c5dce8' : stone || iron ? b : '#8a867c'); p.rect(4, 7, 8, 1, mix(d, K, 0.3));
  p.rect(6, 4, 4, 1, iron ? EMB : '#0f0c14'); p.rect(6, 5, 4, 1, iron ? '#7a4a3a' : '#2a2228');
  // smoke: one puff leaves the mouth while the last one thins out to the right
  const sm = iron ? '#6e6478' : k === 'snow' ? '#9aa9ba' : '#e8eef0', a = ['d0', 'a0', '60', '28'];
  for (let i = 0; i < 2; i++) {
    const t = ((f & 3) + i * 4) / 8, x = 7 + t * 5 + Math.sin(t * 5) * 0.8, y = 3 - t * 3.6, c = sm + a[Math.min(3, Math.floor(t * 4))]!;
    p.rect(Math.round(x), Math.round(y), 2, 1, c); p.px(Math.round(x) + (t < 0.5 ? 0 : 1), Math.round(y) - 1, c); if (t > 0.3 && t < 0.8) p.px(Math.round(x) + 2, Math.round(y) - 1, c);
  }
}
B.chimney = (p, f) => paintChimney(p, null, 0, 0, f);
BUILDING_FRAMES.chimney = 4;

// ================================================================ structures
// (Fences, walls of field stone and carts join up in joined.ts.)
B.fence = (p) => {
  for (const y of [6, 10]) { p.rect(0, y, 16, 2, W); p.rect(0, y, 16, 1, WL); p.rect(0, y + 2, 16, 1, WDD); }
  for (const x of [1, 12]) { p.rect(x, 3, 3, 12, WD); p.rect(x, 3, 1, 12, W); p.rect(x, 2, 3, 1, WL); }
  ground(p);
};
/** How a wall of field stone ends on one side: it goes on, a dressed end, or it has come down. */
export type WallEnd = 'on' | 'end' | 'down';
export interface Masonry { m: number; ruin: boolean; west: WallEnd; east: WallEnd; /** The neighbour on that side shows its face while this one runs on to the south. */ cornerW: boolean; cornerE: boolean; look: number }
export function paintMasonry(p: Pix, o: Masonry): void {
  const { m, ruin, look } = o;
  const b = ruin ? '#7c8275' : '#8a867c', mo = ruin ? '#3f4540' : SDD, li = ruin ? '#9aa08f' : '#a8a499', capc = ruin ? '#a4aa98' : '#b8b3a6';
  courses(p, b, mo, li, (ruin ? 95 : 94) + look * 7);
  const top = !(m & U), bot = !(m & D);
  if (!bot) {
    // wall runs on below: we look down on its top
    p.fill(capc); p.speckle(mix(capc, mo, 0.25), 0.08, 96 + look);
    for (const y of [3, 11]) { p.rect(0, y, 16, 1, mix(capc, mo, 0.45)); p.rect(0, y + 1, 16, 1, lighten(capc, 0.25)); }
    const j = look * 2; p.rect(5 + j, 4, 1, 7, mix(capc, mo, 0.45)); p.rect(3, 12, 1, 4, mix(capc, mo, 0.45)); p.rect(12 - j, 0, 1, 3, mix(capc, mo, 0.45));
    if (o.cornerW) { p.rect(0, 6, 1, 10, K); p.rect(1, 6, 1, 10, lighten(capc, 0.35)); }
    if (o.cornerE) { p.rect(15, 6, 1, 10, K); shade(p, 13, 6, 2, 10, 0.18); }
  } else {
    p.rect(0, 0, 16, 6, capc); p.rect(0, 0, 16, 1, lighten(capc, 0.35)); p.rect(0, 5, 16, 1, mix(capc, mo, 0.5)); p.rect(0, 6, 16, 1, mo);
    for (const x of [[5, 12], [3, 10], [7, 14]][look % 3]!) { p.rect(x, 1, 1, 4, mix(capc, mo, 0.4)); p.px(x + 1, 1, lighten(capc, 0.45)); }
    p.rect(0, 14, 16, 1, mix(b, mo, 0.6)); p.rect(0, 15, 16, 1, K);
  }
  if (top) p.rect(0, 0, 16, 1, K);
  if (top) p.rect(0, 1, 16, 1, lighten(capc, 0.35));
  const q = lighten(b, 0.32), qd = mix(b, mo, 0.35);
  if (o.west !== 'on') {
    if (bot && o.west === 'end') for (let y = 7; y < 14; y += 4) { const w = y === 7 ? 5 : 3; p.rect(1, y, w, 3, q); p.rect(1, y, w, 1, lighten(b, 0.55)); p.rect(1 + w, y, 1, 3, mo); p.rect(1, y + 3, w, 1, mo); }
    p.rect(0, 0, 1, 16, K); p.rect(1, 1, 1, bot ? 5 : 15, lighten(capc, 0.35));
    if (top) { p.px(0, 0, null); p.px(1, 1, K); }
  }
  if (o.east !== 'on') {
    if (bot && o.east === 'end') for (let y = 7; y < 14; y += 4) { const w = y === 7 ? 3 : 5; p.rect(15 - w, y, w, 3, qd); p.rect(15 - w, y, w, 1, b); p.rect(14 - w, y, 1, 3, mo); p.rect(15 - w, y + 3, w, 1, mo); }
    p.rect(15, 0, 1, 16, K); shade(p, 13, 1, 2, bot ? 14 : 15, 0.18);
    if (top) { p.px(15, 0, null); p.px(14, 1, K); }
  }
  if (ruin) {
    if (look !== 1) { const x = look ? 5 : 10; p.line(x, 6, x - 2, 10, '#2c302d'); p.line(x - 2, 10, x - 1, 14, '#2c302d'); }
    for (const [x, y] of [[[1, 2], [13, 3], [4, 9]], [[9, 1], [3, 12], [12, 10]], [[5, 3], [11, 8], [1, 11]]][look % 3]!) { p.px(x!, y!, '#6f9f52'); p.px(x! + 1, y!, '#4a8348'); p.px(x!, y! + 1, '#4a8348'); }
    if (top) {
      // broken crown
      const notch = (x0: number, w: number, depth: number): void => { for (let i = 0; i < w; i++) { const dd = Math.max(1, depth - Math.abs(i - (w >> 1))); p.rect(x0 + i, 0, 1, dd, null); p.px(x0 + i, dd, K); } };
      if (look !== 1) notch(look ? 3 : 8, 5 + (look >> 1), 3 + (look >> 1)); else notch(11, 4, 2);
    }
  }
  // come down: the courses step off, the stones lie at the foot
  const fall = (at: (i: number) => number, lit: boolean): void => {
    const h = [16, 16, 13, 12, 9, 8, 4, 3, 1];
    for (let i = 0; i < h.length; i++) { const x = at(i), t = h[i]!; for (let y = 0; y < t; y++) p.px(x, y, null); if (t < 16) { p.px(x, t, K); if (t < 14) p.px(x, t + 1, lighten(li, 0.2)); for (let y = t + 1; y < 16; y++) if (i === 2) p.px(x, y, K); } }
    for (const [i, y, w, hh] of [[0, 12, 3, 2], [4, 6, 3, 2]] as const) {
      const x = Math.min(at(i), at(i + w - 1));
      p.rect(x - 1 < 0 ? 0 : x - 1, y - 1, w + 2, hh + 2, K); p.rect(x, y, w, hh, b); p.rect(x, y, w, 1, lighten(li, 0.3)); p.px(lit ? x + w - 1 : x + w - 1, y + 1, qd);
    }
    p.px(at(1), 15, '#6f9f52'); p.px(at(5), 15, '#6f9f52'); p.px(at(5), 14, '#8cc070'); p.px(at(3), 15, '#4a8348');
  };
  if (bot && o.west === 'down') fall((i) => i, false);
  if (bot && o.east === 'down') fall((i) => 15 - i, true);
}
for (const id of ['stone_wall', 'ruin_wall']) B[id] = (p) => paintMasonry(p, { m: L | R, ruin: id === 'ruin_wall', west: 'on', east: 'on', cornerW: false, cornerE: false, look: 0 });

B.pillar = obj((p) => {
  p.rect(3, 1, 10, 2, SL); p.rect(3, 1, 10, 1, '#e6dcc4'); p.rect(4, 3, 8, 1, SD); p.rect(12, 1, 1, 2, SD);
  p.rect(5, 4, 6, 9, S); p.rect(5, 4, 1, 9, SL); p.rect(7, 4, 1, 9, '#b3ab9a'); p.rect(9, 4, 2, 9, SD); p.rect(5, 4, 6, 1, SM);
  p.rect(4, 12, 8, 1, SL); p.rect(3, 13, 10, 2, S); p.rect(3, 13, 10, 1, SL); p.rect(11, 13, 2, 2, SD); p.rect(3, 15, 10, 1, SDD);
});
B.statue = obj((p) => {
  p.rect(3, 12, 10, 3, S); p.rect(3, 12, 10, 1, SL); p.rect(11, 12, 2, 3, SD); p.rect(3, 15, 10, 1, SDD); p.rect(6, 13, 4, 1, SM);
  // robed watcher with a raised lantern
  p.poly([5, 12, 6, 5, 10, 5, 11, 12], S); p.rect(9, 6, 2, 6, SD); p.rect(6, 6, 1, 6, SL);
  p.rect(6, 1, 4, 4, '#a8a499'); p.rect(6, 1, 4, 1, SL); p.rect(9, 2, 1, 3, SD); p.rect(7, 3, 2, 1, SM); p.px(5, 2, S); p.px(10, 2, SD); p.rect(5, 3, 1, 2, S);
  p.rect(11, 5, 2, 1, S); p.rect(12, 2, 1, 3, SL); p.rect(12, 0, 1, 2, '#b3ab9a'); p.px(12, 1, '#abdcd8'); p.rect(5, 8, 6, 1, SM);
});
B.monument = obj((p) => {
  p.poly([8, 0, 11, 3, 11, 13, 5, 13, 5, 3], S); p.poly([8, 0, 8, 13, 5, 13, 5, 3], '#a8a499'); p.rect(10, 3, 1, 10, SD); p.line(8, 0, 5, 3, SL); p.rect(5, 3, 1, 10, SL);
  p.rect(3, 13, 10, 2, S); p.rect(3, 13, 10, 1, SL); p.rect(11, 13, 2, 2, SD); p.rect(3, 15, 10, 1, SDD);
  p.rect(7, 5, 2, 1, '#8fe0e0'); p.px(7, 6, '#65b7bc'); p.rect(7, 7, 2, 1, '#65b7bc'); p.px(8, 8, '#65b7bc'); p.rect(7, 9, 2, 1, '#3b9aa3'); p.px(7, 11, '#3b9aa3');
});
B.well = obj((p) => {
  p.rect(2, 3, 2, 8, WD); p.rect(12, 3, 2, 8, WDD); p.rect(2, 3, 1, 8, W);
  p.poly([8, 0, 15, 4, 1, 4], REDD); p.poly([8, 0, 8, 4, 1, 4], RED); p.rect(1, 3, 14, 1, '#7a2f33'); p.line(7, 0, 2, 3, '#e0735a');
  p.rect(4, 5, 8, 1, WK); p.rect(8, 6, 1, 3, '#e6d5a1'); p.rect(7, 8, 3, 2, WD); p.rect(7, 8, 3, 1, WL);
  p.ell(8, 10.5, 6.6, 3.2, S); p.ell(8, 10, 4.8, 2, '#284b73'); p.rect(6, 10, 3, 1, '#75b8cd'); p.rect(7, 8, 3, 2, WD); p.rect(7, 8, 3, 1, WL);
  p.rect(2, 11, 12, 3, S); p.rect(2, 11, 12, 1, SL); p.rect(11, 12, 3, 2, SD); p.rect(2, 14, 12, 1, SDD);
  for (const x of [5, 9]) p.rect(x, 12, 1, 2, SD); p.px(3, 13, '#6f9f52');
});
B.tomb = obj((p) => {
  p.rect(4, 4, 8, 10, S); p.rect(5, 2, 6, 2, S); p.rect(6, 1, 4, 1, S); p.rect(6, 1, 4, 1, SL); p.px(5, 2, SL); p.rect(4, 4, 1, 10, SL); p.rect(10, 3, 2, 11, SD);
  p.rect(7, 5, 2, 5, SM); p.rect(6, 6, 4, 1, SM); p.rect(6, 11, 4, 1, SD); p.px(5, 12, SD);
  p.rect(3, 14, 10, 1, '#6b5a45'); p.px(2, 14, '#6f9f52'); p.px(13, 14, '#6f9f52'); p.px(3, 13, '#6f9f52'); p.px(4, 13, '#4a8348'); p.px(11, 4, '#6f9f52');
});
B.sign_post = obj((p) => {
  p.rect(7, 10, 2, 5, WDD); p.rect(7, 10, 1, 5, WD);
  p.rect(2, 2, 12, 8, W); p.rect(2, 9, 12, 1, WDD); p.rect(2, 2, 12, 1, WL); p.rect(2, 2, 1, 8, WL); p.rect(13, 3, 1, 7, WD);
  p.rect(4, 4, 8, 1, WK); p.rect(4, 6, 6, 1, WK); p.rect(4, 8, 3, 1, mix(W, WK, 0.5)); p.px(3, 3, '#c8c6d4'); p.px(12, 3, '#c8c6d4');
});
const STALLISH = new Set(['stall']);
function paintStall(p: Pix, m: number): void {
  for (let x = 0; x < 16; x++) {
    const c = Math.floor(x / 2) % 2 ? CREAM : RED;
    p.rect(x, 1, 1, 5, c); p.px(x, 1, lighten(c, 0.3)); p.px(x, 5, darken(c, 0.22));
    if (Math.floor(x / 2) % 2 === 0) p.px(x, 6, REDD); else if (x % 2) p.px(x, 6, '#c9bca1');
  }
  p.rect(0, 0, 16, 1, WDD);
  if (!(m & L)) p.rect(1, 6, 1, 5, WD);
  if (!(m & R)) p.rect(14, 6, 1, 5, WDD);
  p.rect(0, 7, 16, 1, 'rgba(21,15,31,0.3)');
  p.rect(0, 10, 16, 5, W); p.rect(0, 10, 16, 1, WL); p.rect(0, 12, 16, 1, WD); p.rect(0, 15, 16, 1, WK);
  for (let x = 4; x < 16; x += 6) p.rect(x, 13, 1, 2, WD);
  if (m & L && !(m & R)) { p.rect(2, 8, 4, 2, '#a7bd72'); p.px(2, 8, '#c2d98a'); p.rect(8, 7, 2, 3, '#b8694a'); p.px(8, 7, '#e09a70'); p.rect(11, 8, 3, 2, GOLD); }
  else if (m & R && !(m & L)) { p.rect(3, 8, 2, 2, '#e59a3a'); p.rect(6, 8, 2, 2, RED); p.px(3, 8, FIREL); p.px(6, 8, '#e59a7a'); p.rect(10, 7, 3, 3, '#75b8cd'); p.px(10, 7, '#e3f6f0'); }
  else { p.rect(3, 8, 2, 2, '#e59a3a'); p.rect(6, 8, 2, 2, '#6f9f52'); p.px(3, 8, FIREL); p.rect(10, 7, 3, 3, '#75b8cd'); p.px(10, 7, '#e3f6f0'); }
}
variants('stall', 4, (p, m) => { paintStall(p, m); ground(p); }, (nb) => mask4(nb, STALLISH) & 3, 0);
B.anvil = obj((p) => {
  const a = '#5e5c6a', l = '#a8a6b4', d = '#33313b';
  p.rect(4, 10, 8, 5, WD); p.rect(4, 10, 8, 1, WL); p.rect(4, 11, 1, 4, W); p.rect(10, 11, 2, 4, WDD); p.rect(6, 12, 1, 3, WDD);
  p.rect(3, 4, 11, 3, a); p.rect(3, 4, 11, 1, l); p.rect(0, 5, 3, 1, a); p.px(1, 4, l); p.rect(5, 7, 6, 1, d); p.rect(6, 8, 4, 2, a); p.rect(9, 8, 1, 2, d); p.rect(12, 6, 2, 1, d);
  p.px(13, 4, '#e3e1ee');
});
const BRIDGE_H = new Set(['bridge', 'bridge_worn', 'bridge_tip_w', 'bridge_tip_e']);
const BRIDGE_V = new Set(['bridge_v', 'bridge_tip_n', 'bridge_tip_s']);
/** `m`: which neighbours carry the planks on; `torn`: L or R set where the bridge breaks off over the drop. What lies below shows through. */
function paintBridge(p: Pix, m: number, torn: number, vert: boolean): void {
  const P = new Pix(16, 16);
  // painted for the left-right bridge, then turned for the up-down one
  const base = '#b08a5c', dk = '#7d5a38', li = '#d0aa7a', top = !(m & U), bot = !(m & D), y1 = bot ? 13 : 16;
  for (let x = 0; x < 16; x += 4) { const c = hash(x, 0, 97) < 0.4 ? mix(base, dk, 0.15) : hash(x, 1, 97) > 0.6 ? mix(base, li, 0.2) : base; P.rect(x, 0, 3, y1, c); P.rect(x, 0, 1, y1, mix(c, li, 0.4)); P.rect(x + 3, 0, 1, y1, dk); }
  for (const [x, y] of [[1, 5], [9, 10], [5, 9], [13, 5]] as const) P.px(x, y, dk);
  const post = (x: number, y: number, w: number, h: number): void => { P.rect(x, y, w, h, WD); P.rect(x, y, w, 1, WL); P.rect(x, y, 1, h, W); P.rect(x + w - 1, y + 1, 1, h - 1, WDD); P.px(x + (w >> 1), y + 2, GOLD); };
  if (top) { P.rect(0, 0, 16, 1, K); P.rect(0, 1, 16, 2, WDD); P.rect(0, 1, 16, 1, W); P.rect(0, 3, 16, 1, mix(base, '#150f1f', 0.35)); for (const x of [3, 11]) post(x, 0, 3, 4); }
  if (bot) { P.rect(0, 11, 16, 2, WDD); P.rect(0, 11, 16, 1, W); P.rect(0, 13, 16, 1, K); P.rect(0, 14, 16, 2, 'rgba(21,15,31,0.42)'); for (const x of [3, 11]) { post(x, 9, 3, 5); P.rect(x, 14, 3, 1, '#3a2c26'); } }
  for (const s of [L, R]) {
    if (m & s) continue;
    const at = (x: number): number => (s === L ? x : 15 - x);
    if (torn & s) {
      // boards of unequal length, split at the tip; the rails have gone with the rest
      for (let y = 0; y < 16; y++) {
        const board = Math.floor(y / 3), len = 1 + Math.floor(hash(board, s, 98) * 4) + (y % 3 === 1 ? 0 : 1 + Math.floor(hash(y, s, 99) * 2));
        for (let x = 0; x < len; x++) P.px(at(x), y, null);
        if (y < y1 && P.get(at(len), y) != null) { P.px(at(len), y, y % 3 === 1 ? li : WDD); P.px(at(len + 1), y, y % 3 === 1 ? mix(base, li, 0.5) : dk); }
      }
      continue;
    }
    // the first plank lies half under earth on a sill; a stout post holds each rail
    for (let y = 0; y < y1; y++) { P.px(at(0), y, hash(y >> 1, s, 100) < 0.6 ? null : dk); P.px(at(1), y, WDD); P.px(at(2), y, li); }
    for (const x of [3, 11]) if (at(x) < 8 === (s === L)) { /* the rail post gives way to the stout one */ if (top) P.rect(x, 3, 3, 1, mix(base, '#150f1f', 0.35)); }
    const x0 = s === L ? 0 : 12;
    if (top) { P.rect(x0, 0, 4, 6, K); P.rect(x0, 0, 4, 5, WD); P.rect(x0, 0, 4, 2, WL); P.rect(x0, 2, 1, 3, W); P.rect(x0 + 3, 2, 1, 3, WDD); P.rect(x0, 3, 4, 1, GOLD); }
    if (bot) { P.rect(x0, 8, 4, 8, K); P.rect(x0, 8, 4, 7, WD); P.rect(x0, 8, 4, 2, WL); P.rect(x0, 10, 1, 5, W); P.rect(x0 + 3, 10, 1, 5, WDD); P.rect(x0, 12, 4, 1, GOLD); }
  }
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, vert ? P.get(y, x) : P.get(x, y));
}
const DROP = new Set(['water', 'current', 'void', 'pit', 'lava', 'blackwater']);
/** Neighbours as the left-right bridge sees them, and 16 or 32 more where it ends in the air. */
function bridgeEnds(nb: Neighbour, s: ReadonlySet<string>, vert: boolean): number {
  const k = mask4(nb, s), m = vert ? (k & U ? L : 0) | (k & D ? R : 0) | (k & L ? U : 0) | (k & R ? D : 0) : k;
  if (curMap?.kind !== 'overworld') return m;
  const open = (d: number): boolean => { const x = vert ? 0 : d, y = vert ? d : 0; return inSet(DROP, nb(x, y, 'ground')) && !nb(x, y, 'objects'); };
  return m | (!(m & L) && open(-1) ? 16 : 0) | (!(m & R) && open(1) ? 32 : 0);
}
/** Two beams and what still clings to them, seen as if it grew from the left edge; the other sides are turned. */
function paintTip(p: Pix, side: 'n' | 's' | 'w' | 'e', v: number): void {
  const P = new Pix(16, 16), n = v === 1 ? 2 : 1;
  for (const [y, len] of ([[[2, 9], [11, 13]], [[2, 12], [11, 6]], [[2, 5], [11, 8]]] as const)[v]!) {
    P.rect(0, y, len, 3, WDD); P.rect(0, y, len, 1, WD); P.px(len, y + 1, WL); P.px(len + 1, y + 1, WD); P.rect(0, y + 3, len - 1, 1, K);
  }
  [[[0, 0, 15], [4, 1, 11]], [[0, 0, 15], [4, 5, 14]], [[0, 3, 15]]][v]!.forEach(([x, a, b]) => {
    P.rect(x!, a!, 3, b! - a!, '#b08a5c'); P.rect(x!, a!, 1, b! - a!, '#d0aa7a'); P.rect(x! + 3, a!, 1, b! - a!, K);
    P.px(x! + 1, a! - 1, '#d0aa7a'); P.px(x!, b!, '#d0aa7a'); P.px(x! + 2, b!, WDD); P.px(x! + 1, a! + 4, '#7d5a38');
  });
  // a torn rope
  if (v < 2) for (const [x, y] of [[9, 5], [10, 6], [10, 7], [9, 8]] as const) P.px(n > 1 ? x + 2 : x, y, '#cdb98a');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, side === 'w' ? P.get(x, y) : side === 'e' ? P.get(15 - x, y) : side === 'n' ? P.get(y, x) : P.get(15 - y, x));
}
for (const s of ['n', 's', 'w', 'e'] as const) variants(`bridge_tip_${s}`, 3, (p, m) => paintTip(p, s, m), () => (curX * 2 + curY) % 3, 0);
variants('bridge', 64, (p, m) => paintBridge(p, m & 15, m >> 4, false), (nb) => bridgeEnds(nb, BRIDGE_H, false), L | R);
variants('bridge_v', 64, (p, m) => paintBridge(p, m & 15, m >> 4, true), (nb) => bridgeEnds(nb, BRIDGE_V, true), L | R);
B.dock = (p) => {
  planks(p, '#a08460', '#6e5840', '#c0a47e', 98);
  p.rect(0, 12, 16, 1, '#6e5840'); p.rect(0, 13, 16, 1, K); p.rect(0, 14, 16, 2, '#2a4766'); p.dither(0, 15, 16, 1, '#3f6a94');
  for (const x of [1, 12]) { p.rect(x, 9, 3, 7, '#5a4632'); p.rect(x, 9, 3, 1, '#c0a47e'); p.rect(x, 10, 1, 6, '#7a6248'); p.px(x + 1, 12, '#e6d5a1'); }
};
B.stairs = (p) => {
  for (let i = 0; i < 4; i++) { const y = i * 4, c = mix('#d6ccb4', '#a8a499', i / 4); p.rect(0, y, 16, 3, c); p.rect(0, y, 16, 1, '#f0e6cc'); p.rect(0, y + 3, 16, 1, '#6a6763'); p.px(4 + i * 3, y + 1, mix(c, SD, 0.4)); }
  p.rect(0, 0, 2, 16, S); p.rect(0, 0, 1, 16, SL); p.rect(14, 0, 2, 16, SD); p.rect(15, 0, 1, 16, SM); p.rect(2, 0, 1, 16, 'rgba(21,15,31,0.2)');
};
B.stairs_down = (p) => {
  p.fill('#120f17');
  for (let i = 0; i < 4; i++) {
    const y = i * 4, c = mix('#a8a499', '#1c1824', i / 3.3);
    p.rect(2 + i, y, 12 - i * 2, 3, c); p.rect(2 + i, y, 12 - i * 2, 1, lighten(c, 0.25)); p.rect(2 + i, y + 3, 12 - i * 2, 1, darken(c, 0.5));
  }
  p.rect(0, 0, 2, 16, S); p.rect(0, 0, 1, 16, SL); p.rect(14, 0, 2, 16, SD); p.rect(0, 0, 16, 1, SL); p.rect(1, 1, 1, 15, SDD); p.rect(14, 1, 1, 15, SDD);
};
B.cave_entrance = (p) => {
  const b = '#6e6660', d = '#2a2523', l = '#99958b';
  p.fill(d);
  for (const [x, y, rx, ry] of [[2, 3, 3.4, 3.6], [8, 1.5, 4, 2.6], [14, 3.5, 3.2, 3.8], [1, 10, 2.6, 4], [15, 10.5, 2.6, 4], [0.5, 15, 2.4, 2], [15.5, 15, 2.4, 2]] as const) p.ball(x, y, rx, ry, b, mix(b, d, 0.55), l);
  p.rect(0, 0, 16, 1, lighten(b, 0.3));
  p.rect(4, 6, 8, 10, '#0f0c14'); p.rect(5, 4, 6, 2, '#0f0c14'); p.rect(6, 3, 4, 1, '#0f0c14'); p.rect(3, 9, 1, 7, '#0f0c14'); p.rect(12, 9, 1, 7, '#0f0c14');
  p.rect(5, 14, 6, 2, '#2b2531'); p.dither(4, 13, 8, 1, '#2b2531'); p.px(6, 4, '#1c1824'); p.px(5, 6, '#1c1824');
  p.px(4, 5, d); p.px(11, 5, d);
};
B.gate_open = obj((p) => {
  for (const x of [0, 12]) {
    p.rect(x, 3, 4, 12, S); p.rect(x, 3, 1, 12, SL); p.rect(x + 3, 3, 1, 12, SD); p.rect(x, 2, 4, 1, SL); p.rect(x + 1, 0, 2, 2, SL); p.px(x + 2, 1, SD); p.rect(x, 15, 4, 1, SDD);
    p.rect(x, 7, 4, 1, SM); p.rect(x, 11, 4, 1, SM);
  }
  for (const x of [4, 11]) { p.rect(x, 4, 1, 10, '#5e5c6a'); p.px(x, 3, GOLD); p.px(x, 6, '#33313b'); p.px(x, 11, '#33313b'); }
});

// ================================================================ furniture
const TABLEISH = new Set(['table']);
function paintTable(p: Pix, m: number): void {
  const x0 = m & L ? 0 : 1, x1 = m & R ? 16 : 15, y0 = m & U ? 0 : 3, y1 = m & D ? 16 : 10;
  p.rect(x0, y0, x1 - x0, y1 - y0, W);
  for (let y = y0 + 3; y < y1; y += 4) p.rect(x0, y, x1 - x0, 1, mix(W, WD, 0.5));
  if (!(m & U)) p.rect(x0, y0, x1 - x0, 1, WL);
  if (!(m & L)) p.rect(x0, y0, 1, y1 - y0, WL);
  if (!(m & R)) p.rect(x1 - 1, y0 + 1, 1, y1 - y0 - 1, WD);
  if (!(m & D)) {
    p.rect(x0, 10, x1 - x0, 2, WD); p.rect(x0, 12, x1 - x0, 1, WDD);
    if (!(m & L)) { p.rect(2, 13, 2, 2, WDD); p.px(2, 13, WD); }
    if (!(m & R)) { p.rect(12, 13, 2, 2, WK); }
  }
  // table setting depends on the seat
  const k = m & 15;
  if (k === 0 || k === (R | D) || k === R) { p.ell(6, 6, 2.6, 2.1, CREAM); p.ell(6, 6, 1.4, 1, '#e59a3a'); p.px(5, 5, '#ffffff'); p.rect(11, 5, 2, 3, '#8a867c'); p.px(11, 5, '#c9bca1'); }
  else if (k === (L | D) || k === L) { p.rect(6, 4, 2, 4, '#e6d5a1'); p.px(6, 3, FIRE); p.px(6, 2, FIREL); p.rect(5, 8, 4, 1, '#b98a3a'); p.ell(11, 7, 2, 1.6, '#a35a48'); p.px(10, 6, '#e09a70'); }
  else if (k === (R | U) || k === U) { p.rect(4, 3, 6, 5, CREAM); p.rect(4, 3, 6, 1, '#ffffff'); p.rect(5, 5, 4, 1, '#99958b'); p.rect(5, 6, 3, 1, '#99958b'); }
  else if (k === (L | U)) { p.ell(8, 4, 2.6, 2.1, '#6f9f52'); p.px(7, 3, '#c2d98a'); p.px(9, 4, RED); p.px(7, 5, RED); }
  else { p.ell(8, 7, 2.4, 2, CREAM); p.px(7, 6, '#ffffff'); }
}
variants('table', 16, (p, m) => { paintTable(p, m); ground(p); }, (nb) => mask4(nb, TABLEISH), 0);
B.bed = obj((p) => {
  p.rect(2, 0, 12, 3, WD); p.rect(2, 0, 12, 1, WL); p.rect(3, 1, 10, 1, W); p.rect(13, 1, 1, 14, WDD); p.rect(2, 3, 1, 12, WD);
  p.rect(3, 3, 10, 4, '#e6e0cc'); p.rect(4, 3, 8, 3, CREAM); p.rect(4, 3, 8, 1, '#ffffff'); p.px(5, 5, '#d6ccb4'); p.px(10, 4, '#d6ccb4'); p.rect(3, 6, 10, 1, '#b3ab9a');
  p.rect(3, 7, 10, 2, CREAM); p.rect(3, 8, 10, 1, '#d6ccb4');
  p.rect(3, 9, 10, 5, '#4a6fa5'); p.rect(3, 9, 10, 1, '#75a0cd'); p.rect(10, 10, 3, 4, '#3a5a8a');
  for (let x = 3; x < 10; x++) if ((x + 1) % 3 === 0) { p.px(x, 11, '#3a5a8a'); p.px(x, 13, '#3a5a8a'); } p.rect(3, 12, 7, 1, '#5f86bd');
  p.rect(2, 14, 12, 1, W); p.rect(2, 15, 12, 1, WDD);
});
B.shelf = obj((p) => {
  p.rect(1, 1, 14, 14, WD); p.rect(1, 1, 14, 1, WL); p.rect(1, 2, 1, 13, W); p.rect(14, 2, 1, 13, WDD);
  p.rect(2, 2, 12, 5, '#3f2c20'); p.rect(2, 8, 12, 5, '#3f2c20'); p.rect(1, 7, 14, 1, W); p.rect(1, 13, 14, 1, W); p.rect(1, 14, 14, 1, WD); p.rect(1, 15, 14, 1, WDD);
  p.rect(3, 4, 2, 3, RED); p.px(3, 4, '#e59a7a'); p.rect(3, 3, 2, 1, '#e6d5a1'); p.rect(6, 3, 3, 4, '#75b8cd'); p.px(6, 3, '#e3f6f0'); p.rect(7, 2, 1, 1, WD); p.rect(10, 5, 3, 2, GOLD); p.px(10, 5, '#f8e6b8');
  p.rect(3, 10, 3, 3, '#a7bd72'); p.px(3, 10, '#c2d98a'); p.rect(7, 11, 2, 2, CREAM); p.rect(10, 9, 2, 4, '#74538e'); p.px(10, 9, '#b07fd0'); p.px(12, 12, '#b8694a');
});
const COUNTERISH = new Set(['counter']);
function paintCounter(p: Pix, m: number): void {
  const x0 = 0, x1 = 16;
  const top = '#d8b282', topL = '#ecd0a4';
  if (m & D) { p.rect(1, 0, 14, 16, top); p.rect(1, 0, 1, 16, topL); p.rect(13, 0, 2, 16, W); if (!(m & U)) { p.rect(1, 2, 14, 1, topL); p.rect(1, 0, 14, 2, null); } return; }
  p.rect(x0, m & U ? 0 : 2, x1 - x0, m & U ? 8 : 6, top); if (!(m & U)) p.rect(x0, 2, x1 - x0, 1, topL); p.rect(x0, 7, x1 - x0, 1, W);
  p.rect(x0, 8, x1 - x0, 7, WD); p.rect(x0, 8, x1 - x0, 1, WDD); p.rect(x0, 15, x1 - x0, 1, WK);
  for (let x = 1; x < 16; x += 5) { p.rect(x, 10, 4, 4, mix(WD, W, 0.4)); p.rect(x, 10, 4, 1, W); p.rect(x + 3, 11, 1, 3, WDD); }
  if (!(m & L)) { p.rect(0, 2, 1, 6, topL); p.rect(0, 8, 1, 7, W); }
  if (!(m & R)) { p.rect(15, 3, 1, 5, W); p.rect(15, 8, 1, 8, WK); }
  if ((m & 3) === R || (m & 3) === 0) { p.rect(3, 3, 4, 3, '#8a867c'); p.rect(3, 3, 4, 1, '#c9bca1'); p.px(4, 4, GOLD); p.px(5, 4, GOLD); }
  else if ((m & 3) === L) { p.rect(9, 1, 3, 5, '#75b8cd'); p.px(9, 1, '#e3f6f0'); p.rect(10, 0, 1, 1, WD); p.rect(4, 4, 3, 2, CREAM); }
  else { p.rect(6, 4, 5, 2, CREAM); p.rect(6, 4, 5, 1, '#ffffff'); p.px(8, 5, '#99958b'); }
}
variants('counter', 16, (p, m) => { paintCounter(p, m); ground(p); }, (nb) => mask4(nb, COUNTERISH), 0);
B.barrel = obj((p) => {
  p.rect(3, 4, 10, 10, W); p.rect(4, 14, 8, 1, WD); p.rect(2, 6, 1, 6, W); p.rect(13, 6, 1, 6, WD);
  p.ell(8, 4, 5, 2.4, WD); p.ell(8, 4, 4, 1.5, WL); p.rect(6, 4, 4, 1, W); p.px(8, 3, WD);
  p.rect(3, 5, 1, 9, WL); p.rect(11, 6, 2, 8, WD); for (const x of [6, 9]) p.rect(x, 7, 1, 7, WD);
  for (const y of [7, 11]) { p.rect(2, y, 12, 1, '#5e5c6a'); p.px(3, y, '#b8b6c4'); p.px(4, y, '#8e8c9a'); p.px(13, y, '#33313b'); }
});
B.crate = obj((p) => {
  p.rect(2, 2, 12, 5, WL); p.rect(2, 2, 12, 1, '#ecd0a4'); p.rect(2, 7, 12, 7, W); p.rect(2, 7, 12, 1, WDD); p.rect(2, 14, 12, 1, WDD);
  p.rect(2, 8, 2, 6, WD); p.rect(12, 8, 2, 6, WDD); p.line(4, 8, 11, 13, WD); p.line(11, 8, 4, 13, WD); p.rect(4, 4, 8, 1, W); p.rect(7, 2, 1, 5, W);
  for (const [x, y] of [[3, 3], [12, 3], [3, 9], [12, 9], [3, 12], [12, 12]] as const) p.px(x, y, '#5e5c6a');
});
B.pot = obj((p) => {
  p.ball(8, 10, 5, 4.6, '#b8694a', '#7a3f33', '#e09a70'); p.rect(5, 4, 6, 2, '#b8694a'); p.rect(5, 4, 6, 1, '#e09a70'); p.rect(6, 5, 4, 1, DARK); p.rect(10, 4, 1, 2, '#7a3f33');
  p.rect(4, 9, 8, 1, '#f1d69b'); for (let x = 4; x < 12; x += 2) p.px(x, 10, '#f1d69b'); p.px(3, 9, '#f1d69b'); p.px(12, 9, '#c89858');
});
B.fireplace = (p, f) => {
  courses(p, '#8a867c', SDD, '#a8a499', 99);
  p.rect(0, 0, 16, 3, '#c9bca1'); p.rect(0, 0, 16, 1, '#e6dcc4'); p.rect(0, 3, 16, 1, SM); p.rect(0, 15, 16, 1, K);
  p.rect(3, 7, 10, 9, '#17141b'); p.rect(4, 6, 8, 1, '#17141b'); p.rect(2, 7, 1, 9, '#b3ab9a'); p.rect(13, 7, 1, 9, SM);
  p.rect(3, 14, 10, 2, '#2b2228'); p.rect(4, 14, 8, 1, WDD); p.rect(5, 13, 6, 1, WK); p.px(4, 14, WD);
  if (f % 2 === 0) { p.poly([4, 14, 6, 9, 8, 12, 9, 7, 12, 14], EMB); p.poly([6, 14, 8, 10, 10, 14], FIRE); p.px(8, 12, FIREL); p.px(7, 13, FIREL); p.px(11, 8, FIRE); }
  else { p.poly([4, 14, 7, 8, 8, 11, 10, 9, 12, 14], EMB); p.poly([6, 14, 7, 11, 9, 12, 10, 14], FIRE); p.px(7, 12, FIREL); p.px(8, 13, FIREL); p.px(5, 8, FIRE); }
  p.rect(5, 1, 2, 1, GOLD); p.rect(10, 1, 1, 1, RED); p.px(10, 0, '#e09a70');
};
BUILDING_FRAMES.fireplace = 2;
B.bookshelf = obj((p) => {
  p.rect(1, 0, 14, 15, WD); p.rect(1, 0, 14, 1, WL); p.rect(1, 1, 1, 14, W); p.rect(14, 1, 1, 14, WDD); p.rect(1, 15, 14, 1, WDD);
  for (const y0 of [1, 8]) {
    p.rect(2, y0, 12, 6, '#33261c');
    let x = 2;
    for (let i = 0; x < 14; i++) {
      const w = 1 + Math.floor(hash(i, y0, 73) * 2), h = 4 + Math.floor(hash(i, y0, 74) * 2.2);
      const c = [RED, '#4a6fa5', '#5f9a4e', GOLD, '#74538e', CREAM][Math.floor(hash(i, y0, 75) * 6)]!;
      p.rect(x, y0 + 6 - h, Math.min(w, 14 - x), h, c); p.px(x, y0 + 6 - h, lighten(c, 0.4)); p.px(x, y0 + 4, darken(c, 0.3));
      x += w;
    }
    p.rect(1, y0 + 6, 14, 1, W);
  }
});
B.machine = obj((p) => {
  const b = '#b8862f', bd = '#7a5522', bl = '#f1d69b';
  p.rect(1, 3, 14, 11, '#5e5c6a'); p.rect(1, 3, 14, 1, '#a8a6b4'); p.rect(1, 4, 1, 10, '#8e8c9a'); p.rect(1, 13, 14, 2, '#33313b'); p.rect(13, 4, 2, 9, '#45434f');
  p.ell(5.5, 8, 3, 3, b); p.ell(5.5, 8, 1.2, 1.2, bd); p.px(5, 5, bl); p.px(3, 8, bl); p.px(8, 8, bd); p.px(5, 10, bd); p.px(3, 6, bd); p.px(7, 10, bd);
  p.rect(10, 5, 3, 2, '#17141b'); p.px(10, 5, '#65e0e8'); p.px(12, 6, FIRE); p.rect(10, 9, 3, 3, b); p.rect(10, 9, 3, 1, bl); p.px(11, 10, bd);
  p.rect(3, 0, 2, 3, b); p.rect(3, 0, 2, 1, bl); p.rect(9, 1, 5, 2, bd); p.rect(9, 1, 5, 1, b);
  for (const [x, y] of [[2, 12], [12, 12], [9, 4]] as const) p.px(x, y, '#b8b6c4');
});

// ================================================================ NEW town props (objects layer, solid unless noted)
B.lantern_post = obj((p, f) => {
  p.rect(7, 6, 2, 9, '#45434f'); p.rect(7, 6, 1, 9, '#8e8c9a'); p.rect(5, 14, 6, 1, '#33313b'); p.rect(6, 13, 4, 1, '#5e5c6a');
  p.rect(5, 1, 6, 5, '#33313b'); p.rect(6, 0, 4, 1, '#5e5c6a'); p.rect(6, 2, 4, 3, f % 2 ? FIRE : FIREL); p.px(7, 3, f % 2 ? FIREL : '#fff3c4'); p.px(8, f % 2 ? 2 : 4, FIRE); p.rect(8, 2, 1, 3, f % 2 ? EMB : FIRE);
});
B.bench = obj((p) => {
  p.rect(1, 4, 14, 3, W); p.rect(1, 4, 14, 1, WL); p.rect(1, 6, 14, 1, WD); p.rect(2, 7, 1, 2, WDD); p.rect(13, 7, 1, 2, WDD);
  p.rect(1, 9, 14, 3, WL); p.rect(1, 9, 14, 1, '#ecd0a4'); p.rect(1, 11, 14, 1, W); p.rect(1, 12, 14, 1, WDD); p.rect(2, 13, 2, 2, WDD); p.rect(12, 13, 2, 2, WK); p.rect(7, 4, 1, 3, WD);
});
B.cart = obj((p) => {
  p.rect(1, 4, 13, 6, W); p.rect(1, 4, 13, 1, WL); p.rect(1, 9, 13, 1, WDD); for (const x of [4, 8, 11]) p.rect(x, 5, 1, 4, WD); p.rect(14, 6, 2, 1, WDD);
  p.rect(2, 2, 4, 2, '#d2b25e'); p.rect(6, 1, 5, 3, '#ecd68a'); p.rect(10, 2, 3, 2, '#d2b25e'); p.px(7, 1, '#f8e6b8'); p.px(4, 3, '#b08f44');
  for (const x of [4.5, 11]) { p.ell(x, 12, 2.6, 2.6, WK); p.ell(x, 12, 1.5, 1.5, WD); p.px(Math.floor(x), 12, GOLD); }
});
B.woodpile = obj((p) => {
  for (const [x, y] of [[2, 10], [6, 10], [10, 10], [4, 6], [8, 6], [6, 2]] as const) { p.ell(x + 2, y + 2, 2.4, 2.4, WD); p.ell(x + 2, y + 2, 1.5, 1.5, WL); p.px(x + 2, y + 2, W); p.px(x + 1, y + 1, '#ecd0a4'); }
  p.rect(2, 14, 12, 1, WK);
});
B.scarecrow = obj((p) => {
  p.rect(7, 4, 2, 11, WDD); p.rect(2, 6, 12, 1, WDD);
  p.rect(4, 6, 8, 5, '#a8453c'); p.rect(4, 6, 8, 1, '#d9735a'); p.rect(10, 7, 2, 4, '#7a2f33'); p.rect(1, 6, 3, 2, '#d2b25e'); p.rect(12, 6, 3, 2, '#b08f44'); p.px(6, 9, GOLD); p.px(5, 11, '#d2b25e'); p.px(9, 11, '#d2b25e'); p.px(7, 11, '#d2b25e');
  p.rect(6, 2, 4, 4, '#e6d5a1'); p.px(7, 3, K); p.px(9, 3, K); p.rect(7, 5, 2, 1, '#8f6a42'); p.rect(4, 1, 8, 1, '#8a6d33'); p.rect(6, 0, 4, 1, '#b08f44');
});
function goods(p: Pix, cols: readonly string[], fish: boolean): void {
  p.rect(1, 6, 14, 8, W); p.rect(1, 6, 14, 1, WL); p.rect(1, 13, 14, 1, WDD); p.rect(1, 14, 14, 1, WK); for (const x of [5, 10]) p.rect(x, 8, 1, 5, WD); p.rect(1, 7, 1, 6, WL); p.rect(14, 7, 1, 6, WDD);
  p.rect(2, 4, 12, 3, WK);
  if (fish) { for (const [x, y] of [[2, 3], [7, 2], [4, 5], [9, 4]] as const) { p.rect(x, y, 5, 2, cols[0]!); p.rect(x, y, 4, 1, cols[1]!); p.px(x + 5, y, cols[2]!); p.px(x + 5, y + 1, cols[2]!); p.px(x + 1, y, K); } }
  else for (let i = 0; i < 9; i++) { const x = 2 + (i % 5) * 2.4 + (i > 4 ? 1.2 : 0), y = i > 4 ? 2.5 : 4.5; const c = cols[i % cols.length]!; p.ell(x + 1, y + 1, 1.5, 1.5, c); p.px(Math.floor(x), Math.floor(y), lighten(c, 0.5)); }
}
B.market_crate_fruit = obj((p) => goods(p, [RED, '#e59a3a', '#a7bd72'], false));
B.market_crate_fish = obj((p) => goods(p, ['#75a0cd', '#c5e2ec', '#4a6fa5'], true));
B.hay_bale = obj((p) => {
  p.rect(1, 5, 14, 9, '#d2b25e'); p.rect(1, 5, 14, 1, '#ecd68a'); p.rect(1, 13, 14, 1, '#8a6d33'); p.rect(12, 6, 3, 7, '#b08f44');
  for (let y = 6; y < 13; y++) for (let x = 2; x < 14; x++) if (hash(x, y >> 1, 101) < 0.25) p.px(x, y, '#b08f44'); else if (hash(x, y >> 1, 102) < 0.15) p.px(x, y, '#f8e6b8');
  for (const x of [5, 10]) { p.rect(x, 5, 1, 9, '#8a6d33'); } p.px(0, 12, '#d2b25e'); p.px(15, 9, '#d2b25e'); p.px(3, 4, '#ecd68a'); p.px(11, 4, '#ecd68a');
});
B.sack = obj((p) => {
  p.ball(6, 11, 4.5, 3.8, '#d6c49a', '#9a8660', CREAM); p.rect(5, 5, 3, 3, '#d6c49a'); p.rect(4, 4, 5, 1, '#b9a67c'); p.rect(5, 6, 3, 1, '#8f6a42');
  p.ball(11.5, 12, 3.4, 2.8, '#c9b488', '#8f7a56', '#e6d5a1'); p.rect(11, 8, 2, 2, '#c9b488'); p.rect(11, 9, 2, 1, '#8f6a42'); p.px(5, 11, '#b9a67c'); p.px(6, 12, '#b9a67c');
});
B.trough = obj((p) => {
  p.rect(1, 7, 14, 6, WD); p.rect(1, 7, 14, 1, WL); p.rect(2, 8, 12, 3, '#3f7ea8'); p.rect(2, 8, 12, 1, '#284b73'); p.rect(4, 9, 3, 1, '#abdcd8'); p.px(10, 10, '#abdcd8');
  p.rect(1, 12, 14, 1, WDD); p.rect(2, 13, 2, 2, WDD); p.rect(12, 13, 2, 2, WK); p.rect(14, 8, 1, 4, WDD); p.px(7, 11, WDD);
});
B.beehive = obj((p) => {
  for (const [y, w] of [[3, 6], [5, 8], [7, 10], [9, 10], [11, 8]] as const) { const x = 8 - w / 2; p.rect(x, y, w, 2, '#e0b85a'); p.rect(x, y, w, 1, '#f8e6b8'); p.rect(x + w - 2, y, 2, 2, '#b08f44'); p.rect(x, y + 1, w, 1, '#c9a04a'); }
  p.rect(6, 2, 4, 1, '#f8e6b8'); p.rect(7, 10, 2, 2, DARK); p.rect(3, 13, 10, 2, WD); p.rect(3, 13, 10, 1, WL); p.px(12, 4, K); p.px(13, 3, GOLD); p.px(2, 7, GOLD); p.px(1, 6, K);
});
B.dock_post = obj((p) => {
  p.rect(6, 3, 4, 12, '#6e5840'); p.rect(6, 3, 1, 12, '#a08460'); p.rect(9, 4, 1, 11, '#4a3a2c'); p.ell(8, 3, 2.2, 1.4, '#c0a47e'); p.px(8, 3, '#6e5840');
  for (const y of [7, 9]) { p.rect(5, y, 6, 1, '#e6d5a1'); p.px(10, y, '#b9a67c'); } p.px(11, 10, '#e6d5a1'); p.px(12, 11, '#e6d5a1'); p.px(12, 12, '#b9a67c');
});
const boat = sheet(32, 16, 1, (p) => {
  p.poly([1, 6, 31, 6, 28, 13, 5, 13], WD); p.poly([2, 6, 30, 6, 28, 9, 4, 9], W); p.rect(1, 5, 30, 1, WL); p.rect(5, 13, 23, 1, WK);
  p.poly([4, 7, 28, 7, 26, 11, 6, 11], '#6b4a2f'); p.rect(6, 11, 20, 1, WK);
  for (const x of [10, 20]) { p.rect(x, 7, 3, 4, WL); p.rect(x, 7, 3, 1, '#ecd0a4'); }
  p.line(3, 4, 15, 9, '#c9bca1'); p.line(2, 4, 3, 4, WD); p.rect(14, 9, 3, 2, '#e6dcc4');
  p.rect(24, 8, 3, 2, '#b8694a'); p.px(24, 8, '#e09a70'); p.px(1, 6, WL);
  p.outline();
  for (let x = 4; x < 29; x++) if (p.get(x, 15) == null) p.px(x, 15, x % 3 ? 'rgba(21,15,31,0.3)' : '#abdcd8');
});
B.boat_l = boat(0, 0);
B.boat_r = boat(1, 0);
const mill = sheet(32, 48, 2, (p, f) => {
  // tower
  p.poly([9, 46, 11, 14, 21, 14, 23, 46], '#e6d5a1'); p.poly([17, 14, 21, 14, 23, 46, 18, 46], '#c9b488'); p.poly([9, 46, 11, 14, 12, 14, 10, 46], CREAM);
  for (const y of [22, 30, 38]) { p.rect(10, y, 13, 1, '#b9a67c'); }
  p.poly([8, 15, 16, 5, 24, 15], REDD); p.poly([8, 15, 16, 5, 16, 15], RED); p.line(15, 6, 9, 14, '#e0735a'); p.rect(8, 15, 16, 1, '#6e2a2e');
  p.rect(13, 37, 6, 9, WDD); p.rect(14, 38, 4, 8, DARK); p.rect(13, 36, 6, 1, WL); p.rect(14, 38, 1, 8, WD); p.rect(14, 26, 4, 4, '#284b73'); p.rect(14, 26, 4, 1, WD); p.px(15, 27, '#abdcd8'); p.rect(13, 30, 6, 1, WL);
  p.rect(7, 46, 18, 1, '#8a867c'); p.rect(7, 47, 18, 1, SDD);
  // sails: four lattice arms about the hub; upright cross, then turned an eighth
  const cx = 16, cy = 14;
  const cloth = (x: number, y: number, i: number, j: number): void => p.px(x, y, (i % 3 === 2 || j === 0) ? '#b9a67c' : j === 3 ? '#d6c49a' : CREAM);
  for (let a = 0; a < 4; a++) {
    // unit vectors along the arm (ax, ay) and across it (bx, by)
    const [ax, ay] = [[0, -1], [1, 0], [0, 1], [-1, 0]][a] as [number, number];
    const bx = -ay, by = ax;
    if (f === 0) {
      for (let t = 1; t <= 13; t++) p.px(cx + ax * t, cy + ay * t, WK);
      for (let t = 4; t <= 13; t++) for (let j = 0; j < 4; j++) cloth(cx + ax * t + bx * (j + 1), cy + ay * t + by * (j + 1), t, j);
    } else {
      const dx = ax + bx, dy = ay + by; // diagonal
      for (let t = 1; t <= 10; t++) { p.px(cx + dx * t, cy + dy * t, WK); p.px(cx + dx * t + bx, cy + dy * t + by, WK); }
      for (let t = 3; t <= 10; t++) for (let j = 0; j < 4; j++) { const x = cx + dx * t - ax * (j + 1) + bx, y = cy + dy * t - ay * (j + 1) + by; cloth(x, y, t, j); cloth(x + bx, y + by, t, j); }
    }
  }
  p.ell(cx, cy, 1.8, 1.8, WDD); p.px(cx - 1, cy - 1, GOLD);
  p.outline();
});
for (const [n, tx, ty] of [['windmill_tl', 0, 0], ['windmill_tr', 1, 0], ['windmill_ml', 0, 1], ['windmill_mr', 1, 1], ['windmill_bl', 0, 2], ['windmill_br', 1, 2]] as const) B[n] = mill(tx, ty);
// --- lie flat, walkable
B.fishing_net = (p) => {
  for (let y = 2; y < 14; y++) for (let x = 2; x < 14; x++) { const dx = x - 7.5, dy = y - 7.5; if (dx * dx + dy * dy > 38) continue; if ((x + y) % 3 === 0 || (x - y + 30) % 3 === 0) p.px(x, y, (x + y) % 2 ? '#d6c49a' : '#9a8660'); }
  for (const [x, y] of [[2, 6], [13, 9], [6, 13], [9, 2]] as const) { p.rect(x, y, 2, 2, '#b8694a'); p.px(x, y, '#e09a70'); }
  p.px(5, 5, '#75a0cd'); p.px(6, 5, '#c5e2ec');
};
B.doormat = (p) => {
  p.rect(2, 5, 12, 7, '#a08460'); p.rect(2, 5, 12, 1, '#c0a47e'); p.rect(2, 11, 12, 1, '#6e5840'); p.dither(3, 6, 10, 5, '#8a6d48');
  p.rect(4, 7, 8, 1, '#5f9a4e'); p.rect(4, 9, 8, 1, '#5f9a4e'); for (let y = 5; y < 12; y += 2) { p.px(1, y, '#c0a47e'); p.px(14, y, '#8a6d48'); }
};
B.rug_round = (p) => {
  p.ell(8, 8, 7, 6, '#8a3534'); p.ell(8, 8, 6, 5, '#a8453c'); p.ell(8, 8, 4.4, 3.6, GOLD); p.ell(8, 8, 3.6, 2.8, '#2f6f8f'); p.ell(8, 8, 1.6, 1.2, CREAM);
  for (const [x, y] of [[3, 5], [12, 5], [3, 10], [12, 10], [8, 3], [8, 12]] as const) p.px(x, y, '#e59a7a');
};
B.flower_bed = (p) => {
  p.rect(1, 3, 14, 11, '#6b4a2f'); p.dither(1, 3, 14, 11, '#5a3a26'); p.rect(1, 3, 14, 1, '#8f6a42'); p.rect(1, 13, 14, 1, WK);
  for (const [x, y, c] of [[3, 5, RED], [7, 4, FIREL], [11, 6, '#e0668a'], [5, 9, '#e0668a'], [9, 10, RED], [13, 10, FIREL], [2, 11, FIREL]] as const) { p.px(x, y, c); p.px(x + 1, y, lighten(c, 0.3)); p.px(x, y + 1, '#5f9a4e'); p.px(x + 1, y + 1, '#37694a'); p.px(x - 1, y + 1, '#7fb86a'); }
};

// ================================================================ NEW overlays (foreground layer, walkable)
function awning(p: Pix, a: string, ad: string): void {
  for (let x = 0; x < 16; x++) {
    const c = Math.floor(x / 2) % 2 ? CREAM : a;
    p.rect(x, 2, 1, 7, c); p.px(x, 2, lighten(c, 0.35)); p.px(x, 8, darken(c, 0.2));
    if (Math.floor(x / 2) % 2 === 0) { p.px(x, 9, ad); if (x % 2 === 0) p.px(x, 10, ad); } else p.px(x, 9, '#c9bca1');
  }
  p.rect(0, 1, 16, 1, WDD); p.rect(0, 0, 16, 1, K);
  for (let x = 0; x < 16; x++) if (p.get(x, 10) == null) p.px(x, 10, K); else p.px(x, 11, K);
  p.rect(0, 12, 16, 2, 'rgba(21,15,31,0.28)');
}
B.awning_red = (p) => awning(p, RED, REDD);
B.awning_blue = (p) => awning(p, '#4a6fa5', '#2f456e');
B.flower_box = flat((p) => {
  p.rect(2, 11, 12, 3, '#8a5a38'); p.rect(2, 11, 12, 1, '#a8743f'); p.rect(2, 14, 12, 1, '#5a3a26');
  for (const [x, c] of [[3, RED], [6, FIREL], [9, '#e0668a'], [12, RED]] as const) { p.px(x, 9, c); p.px(x, 10, '#5f9a4e'); p.px(x + 1, 10, '#7fb86a'); p.px(x - 1, 10, '#37694a'); }
});
B.well_roof = flat((p) => {
  p.poly([8, 3, 16, 10, 0, 10], REDD); p.poly([8, 3, 8, 10, 0, 10], RED); p.line(7, 4, 1, 9, '#e0735a'); p.rect(0, 10, 16, 1, '#6e2a2e');
  for (const y of [6, 8]) for (let x = 2; x < 14; x += 3) if (p.get(x, y)) p.px(x, y, '#7a2f33');
  p.rect(2, 11, 2, 5, WD); p.rect(12, 11, 2, 5, WDD); p.rect(2, 11, 1, 5, W); p.rect(7, 1, 2, 2, GOLD); p.px(7, 1, '#f8e6b8');
});
B.weathervane = flat((p) => {
  p.rect(7, 5, 1, 11, '#45434f'); p.rect(4, 8, 7, 1, '#5e5c6a'); p.px(3, 8, GOLD); p.px(11, 8, GOLD);
  p.poly([3, 3, 10, 3, 12, 5, 10, 6, 3, 6], GOLD); p.rect(3, 3, 7, 1, '#f8e6b8'); p.px(2, 2, GOLD); p.px(2, 6, '#b98a3a'); p.px(1, 1, GOLD); p.px(10, 4, K); p.rect(5, 6, 4, 1, '#b98a3a'); p.px(7, 15, '#33313b');
});
B.banner_town = flat((p) => {
  p.rect(2, 0, 12, 1, WDD); p.px(1, 0, GOLD); p.px(14, 0, GOLD);
  p.poly([3, 1, 13, 1, 13, 12, 8, 9, 3, 12], '#2f6f8f'); p.rect(3, 1, 10, 1, '#4a8fb0'); p.rect(11, 2, 2, 9, '#255a78'); p.rect(3, 2, 1, 10, GOLD); p.rect(12, 2, 1, 9, '#b98a3a');
  p.poly([8, 3, 10, 5, 8, 7, 6, 5], GOLD); p.px(8, 5, CREAM); p.px(7, 4, '#f8e6b8');
});
B.laundry_line = flat((p) => {
  for (let x = 0; x < 16; x++) p.px(x, 3 + Math.round(Math.sin((x / 15) * Math.PI) * 1.6), '#e6d5a1');
  p.rect(2, 5, 4, 6, CREAM); p.rect(2, 5, 4, 1, '#ffffff'); p.rect(5, 6, 1, 5, '#d6ccb4'); p.px(2, 4, WD); p.px(5, 4, WD);
  p.rect(7, 5, 3, 4, RED); p.rect(7, 5, 3, 1, '#e0735a'); p.px(6, 6, RED); p.px(10, 6, RED); p.px(8, 4, WD);
  p.rect(11, 5, 3, 7, '#4a6fa5'); p.rect(11, 5, 3, 1, '#75a0cd'); p.rect(12, 9, 1, 3, null); p.px(11, 4, WD); p.px(13, 4, WD);
});
function signboard(p: Pix, icon: (p: Pix) => void): void {
  p.rect(1, 1, 14, 1, '#45434f'); p.px(1, 0, '#5e5c6a'); p.px(1, 2, '#45434f'); p.px(4, 2, '#8e8c9a'); p.px(11, 2, '#8e8c9a');
  p.rect(2, 3, 12, 10, W); p.rect(2, 3, 12, 1, WL); p.rect(2, 3, 1, 10, WL); p.rect(13, 4, 1, 9, WD); p.rect(2, 12, 12, 1, WDD);
  p.rect(3, 4, 10, 8, '#ead9a8');
  icon(p);
}
B.signboard_shop = flat((p) => signboard(p, (q) => { q.rect(5, 7, 6, 4, '#b8694a'); q.rect(5, 7, 6, 1, '#e09a70'); q.rect(6, 5, 4, 1, WDD); q.px(6, 6, WDD); q.px(9, 6, WDD); q.px(8, 9, GOLD); }));
B.signboard_inn = flat((p) => signboard(p, (q) => { q.rect(4, 8, 8, 3, '#4a6fa5'); q.rect(4, 8, 8, 1, '#75a0cd'); q.rect(4, 6, 3, 2, CREAM); q.rect(4, 5, 1, 6, WDD); q.rect(11, 7, 1, 4, WDD); q.px(10, 5, GOLD); q.px(9, 6, GOLD); q.px(10, 6, '#f8e6b8'); }));
B.signboard_smith = flat((p) => signboard(p, (q) => { q.rect(4, 6, 8, 2, '#5e5c6a'); q.rect(4, 6, 8, 1, '#a8a6b4'); q.px(3, 7, '#5e5c6a'); q.rect(7, 8, 3, 1, '#33313b'); q.rect(6, 9, 5, 2, '#5e5c6a'); q.px(10, 5, FIRE); q.px(11, 4, FIREL); }));
B.wall_painting = flat((p) => {
  p.rect(3, 4, 10, 8, '#b98a3a'); p.rect(3, 4, 10, 1, '#f1d69b'); p.rect(12, 5, 1, 7, '#8a6428'); p.rect(4, 5, 8, 6, '#8fd0e8');
  p.rect(4, 9, 8, 2, '#5f9a4e'); p.poly([5, 9, 8, 6, 11, 9], '#7c8799'); p.px(8, 6, '#ffffff'); p.px(10, 6, FIREL); p.px(5, 10, '#7fb86a'); p.px(8, 3, '#45434f');
});
B.clock = flat((p, f) => {
  p.rect(5, 2, 6, 12, WD); p.rect(5, 2, 6, 1, WL); p.rect(5, 3, 1, 11, W); p.rect(10, 3, 1, 11, WDD); p.rect(6, 1, 4, 1, WDD);
  p.ell(8, 5, 2.4, 2.4, CREAM); p.px(8, 5, K); p.px(8, 4, K); p.px(9, 5, K);
  p.rect(7, 8, 2, 5, '#33261c'); p.px(f % 2 ? 7 : 8, 11, GOLD); p.px(f % 2 ? 7 : 8, 10, '#b98a3a'); p.px(f % 2 ? 7 : 8, 9, '#b98a3a');
});
B.hanging_herbs = flat((p) => {
  p.rect(1, 3, 14, 1, WDD); p.rect(1, 3, 14, 1, WD);
  for (const [x, c, l] of [[3, '#5f9a4e', '#a7bd72'], [7, '#8a6d33', '#d2b25e'], [11, '#74538e', '#b07fd0']] as const) { p.px(x, 4, '#e6d5a1'); p.rect(x - 1, 5, 3, 5, c); p.px(x - 1, 5, l); p.px(x, 7, l); p.px(x + 1, 9, l); p.px(x, 10, c); p.px(x - 1, 10, c); p.px(x + 1, 11, c); }
  p.rect(13, 4, 1, 2, '#e6d5a1'); p.rect(13, 6, 2, 3, CREAM); p.px(13, 6, '#ffffff');
});
B.bar_shelf = flat((p) => {
  p.rect(1, 4, 14, 9, '#3f2c20'); p.rect(1, 3, 14, 1, WL); p.rect(1, 8, 14, 1, W); p.rect(1, 13, 14, 1, W); p.rect(1, 14, 14, 1, WDD); p.rect(1, 4, 1, 9, WD); p.rect(14, 4, 1, 9, WDD);
  const bottle = (x: number, y: number, c: string): void => { p.rect(x, y + 1, 2, 3, c); p.px(x, y, c); p.px(x, y + 1, lighten(c, 0.5)); };
  bottle(3, 4, '#5f9a4e'); bottle(6, 4, RED); bottle(9, 4, GOLD); bottle(12, 4, '#75b8cd');
  bottle(2, 9, '#74538e'); bottle(5, 9, '#75b8cd'); p.rect(8, 10, 3, 3, CREAM); p.rect(8, 10, 3, 1, '#ffffff'); p.px(11, 11, CREAM); bottle(12, 9, '#b8694a');
});
B.mounted_fish = flat((p) => {
  p.ell(8, 8, 6.5, 4, WD); p.ell(8, 8, 5.5, 3, W); p.rect(3, 5, 10, 1, WL);
  p.poly([3, 8, 6, 6, 11, 6, 12, 8, 11, 10, 6, 10], '#4a82ad'); p.rect(6, 6, 5, 1, '#abdcd8'); p.rect(6, 9, 5, 1, '#c5e2ec'); p.px(13, 6, '#4a82ad'); p.px(13, 10, '#4a82ad'); p.px(13, 7, '#284b73'); p.px(13, 9, '#284b73'); p.px(12, 8, '#284b73'); p.px(4, 7, K); p.px(8, 5, '#284b73');
});

// ================================================================ NEW furniture (objects layer, solid)
B.chair = obj((p) => {
  p.rect(4, 1, 8, 6, WD); p.rect(4, 1, 8, 1, WL); p.rect(5, 3, 6, 3, '#3f2c20'); p.rect(7, 3, 2, 3, WD); p.rect(4, 2, 1, 5, W); p.rect(11, 2, 1, 5, WDD);
  p.rect(3, 7, 10, 4, W); p.rect(3, 7, 10, 1, WL); p.rect(4, 8, 8, 2, '#a8453c'); p.rect(4, 8, 8, 1, '#d9735a'); p.rect(3, 11, 10, 1, WDD); p.rect(4, 12, 2, 3, WDD); p.rect(10, 12, 2, 3, WK);
});
B.stool = obj((p) => {
  p.ell(8, 8, 4.6, 2.8, W); p.ell(8, 7.5, 3.6, 1.8, WL); p.px(8, 7, W); p.rect(4, 9, 8, 2, WD); p.rect(4, 11, 2, 4, WDD); p.rect(10, 11, 2, 4, WK); p.rect(7, 11, 2, 3, WDD); p.rect(6, 12, 4, 1, WD);
});
B.cupboard = obj((p) => {
  p.rect(1, 0, 14, 15, WD); p.rect(1, 0, 14, 1, WL); p.rect(1, 1, 1, 14, W); p.rect(14, 1, 1, 14, WDD); p.rect(1, 15, 14, 1, WK);
  for (const x of [2, 8]) { p.rect(x, 2, 6, 6, W); p.rect(x, 2, 6, 1, WL); p.rect(x + 1, 3, 4, 4, mix(W, WD, 0.5)); p.rect(x, 9, 6, 5, W); p.rect(x, 9, 6, 1, WL); p.rect(x + 5, 3, 1, 5, WD); }
  p.px(7, 5, GOLD); p.px(8, 5, GOLD); p.rect(4, 11, 2, 1, GOLD); p.rect(10, 11, 2, 1, GOLD); p.rect(1, 8, 14, 1, WDD);
});
B.wardrobe = obj((p) => {
  p.rect(2, 0, 12, 15, '#7a5234'); p.rect(2, 0, 12, 1, '#c9a070'); p.rect(1, 0, 14, 1, '#a5774a'); p.rect(2, 1, 1, 14, '#a5774a'); p.rect(13, 1, 1, 14, '#4a3024'); p.rect(2, 15, 12, 1, WK);
  for (const x of [3, 8]) { p.rect(x, 2, 5, 11, '#8a5f3a'); p.rect(x, 2, 5, 1, '#b98a5a'); p.rect(x + 1, 4, 3, 7, '#7a5234'); p.rect(x + 1, 4, 3, 1, '#4a3024'); }
  p.px(7, 8, GOLD); p.px(8, 8, GOLD); p.rect(3, 13, 10, 1, '#4a3024');
});
B.plant_pot = obj((p) => {
  p.rect(5, 10, 6, 4, '#b8694a'); p.rect(4, 9, 8, 2, '#c47a55'); p.rect(4, 9, 8, 1, '#e09a70'); p.rect(9, 11, 2, 3, '#7a3f33'); p.rect(6, 14, 4, 1, '#7a3f33');
  p.ball(8, 5, 4.4, 4, '#4a8a55', '#203e35', '#7fb86a'); p.ball(4.5, 6.5, 2.4, 2.2, '#4a8a55', '#203e35', '#7fb86a'); p.ball(11.5, 6, 2.4, 2.4, '#4a8a55', '#203e35', '#7fb86a');
  p.px(6, 3, '#e0668a'); p.px(10, 5, FIREL); p.px(8, 7, '#e0668a');
});
B.loom = obj((p) => {
  p.rect(1, 1, 2, 14, WD); p.rect(13, 1, 2, 14, WDD); p.rect(1, 1, 1, 14, W); p.rect(1, 1, 14, 2, W); p.rect(1, 1, 14, 1, WL); p.rect(1, 12, 14, 2, WD); p.rect(1, 12, 14, 1, W);
  for (let x = 3; x < 13; x++) p.rect(x, 3, 1, 9, x % 2 ? CREAM : '#d6ccb4');
  p.rect(3, 7, 10, 5, RED); for (let x = 3; x < 13; x += 2) p.px(x, 8, GOLD); p.rect(3, 10, 10, 1, '#2f6f8f'); p.rect(3, 7, 10, 1, '#e0735a'); p.rect(4, 5, 6, 1, WDD); p.px(10, 5, GOLD);
});
B.forge_fire = (p, f) => {
  courses(p, '#5e5a62', '#221f29', '#8a8490', 103);
  p.rect(0, 0, 16, 1, K); p.rect(0, 1, 16, 2, '#8a8490'); p.rect(0, 1, 16, 1, '#b8b6c4'); p.rect(0, 3, 16, 1, '#33313b'); p.rect(0, 15, 16, 1, K); p.rect(0, 0, 1, 16, K); p.rect(15, 0, 1, 16, K);
  p.rect(3, 5, 10, 9, '#1c1418'); p.rect(4, 4, 8, 1, '#1c1418');
  p.rect(3, 11, 10, 3, '#7a2f2a'); p.rect(4, 12, 8, 2, EMB); for (let x = 4; x < 12; x++) if ((x + f) % 2) p.px(x, 12, FIRE); p.rect(6, 13, 4, 1, f % 2 ? FIREL : FIRE);
  if (f % 2 === 0) { p.poly([5, 11, 7, 7, 8, 9, 10, 6, 11, 11], FIRE); p.poly([7, 11, 8, 9, 9, 11], FIREL); p.px(6, 6, EMB); p.px(11, 5, FIRE); }
  else { p.poly([5, 11, 6, 8, 8, 10, 9, 6, 11, 11], FIRE); p.poly([7, 11, 9, 9, 10, 11], FIREL); p.px(10, 5, EMB); p.px(5, 6, FIRE); }
  for (const x of [2, 13]) p.px(x, 8, '#b8b6c4');
};
B.bellows = obj((p) => {
  // big forge bellows lying on a stand, nozzle to the right
  p.rect(3, 12, 2, 3, WDD); p.rect(10, 12, 2, 3, WK); p.rect(2, 11, 11, 1, WD);
  p.poly([1, 3, 10, 5, 10, 10, 1, 11], '#7a4a3a'); p.poly([1, 3, 10, 5, 10, 6, 1, 5], WL); p.poly([1, 9, 10, 9, 10, 10, 1, 11], WD);
  for (const x of [3, 5, 7]) p.rect(x, 5, 1, 5, '#5a3028'); p.rect(1, 5, 9, 1, '#a8644a');
  p.rect(10, 6, 2, 3, WD); p.rect(12, 7, 3, 1, '#5e5c6a'); p.px(12, 6, '#a8a6b4'); p.px(15, 7, '#33313b'); p.rect(0, 2, 2, 2, WDD); p.px(9, 5, GOLD); p.px(9, 9, GOLD);
});
B.cauldron = obj((p, f) => {
  p.rect(2, 13, 2, 2, '#33313b'); p.rect(12, 13, 2, 2, '#221f29');
  p.ball(8, 9.5, 6, 4.8, '#45434f', '#221f29', '#8e8c9a'); p.rect(2, 5, 12, 2, '#5e5c6a'); p.rect(2, 5, 12, 1, '#a8a6b4'); p.rect(3, 6, 10, 1, '#5f9a4e'); p.rect(4, 6, 3, 1, '#a7bd72');
  if (f % 2 === 0) { p.px(6, 4, '#a7bd72'); p.px(10, 5, '#c2d98a'); p.px(9, 2, '#e8eef0'); p.px(8, 1, '#b8c8d0'); p.px(11, 6, '#a7bd72'); }
  else { p.px(7, 5, '#c2d98a'); p.px(11, 4, '#a7bd72'); p.px(8, 3, '#e8eef0'); p.px(9, 1, '#b8c8d0'); p.px(5, 6, '#c2d98a'); }
});
B.weapon_rack = obj((p) => {
  p.rect(1, 6, 14, 2, WD); p.rect(1, 6, 14, 1, WL); p.rect(1, 12, 14, 2, WD); p.rect(1, 12, 14, 1, W); p.rect(1, 8, 2, 7, WDD); p.rect(13, 8, 2, 7, WK); p.rect(1, 15, 14, 1, WK);
  // sword, axe, spear leaning in the rack
  p.rect(4, 1, 1, 8, '#c8c6d4'); p.px(4, 0, '#ffffff'); p.rect(3, 9, 3, 1, GOLD); p.rect(4, 10, 1, 2, WDD);
  p.rect(8, 2, 1, 10, WD); p.rect(9, 1, 2, 4, '#8e8c9a'); p.px(9, 1, '#e3e1ee'); p.px(11, 2, '#8e8c9a'); p.px(11, 3, '#5e5c6a');
  p.rect(12, 3, 1, 9, WDD); p.px(12, 0, '#e3e1ee'); p.rect(12, 1, 1, 2, '#c8c6d4');
});
B.washtub = obj((p) => {
  p.ell(8, 9, 6.5, 4.5, WD); p.ell(8, 8, 5.4, 3.2, '#75b8cd'); p.ell(7, 7.5, 2.4, 1.2, '#e3f6f0'); p.px(10, 9, '#ffffff'); p.px(5, 9, '#abdcd8');
  p.rect(2, 9, 12, 4, W); p.rect(2, 9, 1, 4, WL); p.rect(11, 9, 3, 4, WD); p.rect(3, 13, 10, 1, WDD); for (const x of [5, 8]) p.rect(x, 10, 1, 3, WD); p.rect(2, 11, 12, 1, '#5e5c6a'); p.px(3, 11, '#b8b6c4');
});
const bed2 = sheet(32, 16, 1, (p) => {
  p.rect(1, 0, 30, 3, WD); p.rect(1, 0, 30, 1, WL); p.rect(2, 1, 28, 1, W); p.rect(1, 3, 1, 12, WD); p.rect(30, 1, 1, 14, WDD);
  for (const x of [3, 17]) { p.rect(x, 3, 12, 4, '#e6e0cc'); p.rect(x + 1, 3, 10, 3, CREAM); p.rect(x + 1, 3, 10, 1, '#ffffff'); p.px(x + 3, 5, '#d6ccb4'); p.rect(x, 6, 12, 1, '#b3ab9a'); }
  p.rect(2, 7, 28, 2, CREAM); p.rect(2, 8, 28, 1, '#d6ccb4');
  p.rect(2, 9, 28, 5, '#a8453c'); p.rect(2, 9, 28, 1, '#d9735a'); p.rect(26, 10, 4, 4, '#8a3534');
  for (let x = 4; x < 28; x += 4) { p.px(x, 11, GOLD); p.px(x + 2, 13, '#e59a7a'); }
  p.rect(1, 14, 30, 1, W); p.rect(1, 15, 30, 1, WDD);
  ground(p);
});
B.bed_double_l = bed2(0, 0);
B.bed_double_r = bed2(1, 0);
