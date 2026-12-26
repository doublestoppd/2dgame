// Things that run on from cell to cell: boardwalks, reeds, low steps, stairs in
// the rock, fences, rails and the carts on them, mooring posts, washing lines.
//
// Each looks at the cells around it and gets the piece that belongs there: an
// end that is really an end, a corner, a post with the rope tied to the next
// one. A piece is named after all it depends on (`deck~L2w3`), painted the
// first time it is wanted and kept like any other tile.

import type { GameMap, LayerName } from '../../core/mapFormat';
import { K, Pix, darken, hash, lighten, mix } from './draw';
import { inMass, rockOf } from './terrain';
import { propLook } from './props';
import { BUILDING_FRAMES, ROOF_IDS, joinBy, narrow, paintChimney, paintMasonry, paintRoof, type WallEnd } from './tiles_buildings';
import { GROUND_BASE, OVER_ROCK, TILE_PAINTERS as T } from './tiles';

const W = '#b58a5a', WD = '#8f6a42', WDD = '#6b4a2f', WL = '#d2a877', WK = '#4f3622';
const SH = 'rgba(21,15,31,0.32)', SH2 = 'rgba(21,15,31,0.18)';
const CREAM = '#f4efd0', RED = '#c4493e', GOLD = '#e0c070';

// ---------------------------------------------------------------- looking around
let M!: GameMap, X = 0, Y = 0;
/** Tile next to the cell being drawn; null for an empty cell, undefined beyond the map. */
function at(layer: LayerName, dx: number, dy: number): string | null | undefined {
  const x = X + dx, y = Y + dy;
  if (x < 0 || y < 0 || x >= M.width || y >= M.height) return undefined;
  const r = M.layers[layer][y * M.width + x];
  return r ? (M.palette[r - 1] ?? null) : null;
}
const obj = (dx: number, dy: number): string => at('objects', dx, dy) ?? '';
const ground = (dx: number, dy: number): string => at('ground', dx, dy) ?? '';
const fore = (dx: number, dy: number): string => at('foreground', dx, dy) ?? '';
const spot = (seed: number, dx = 0, dy = 0): number => hash(X + dx, Y + dy, seed);
const WET = /^(water|shallows|current|blackwater|poison|quagmire)$/;

/** The sprite `key`; painted when it is asked for the first time. */
function piece(key: string, paint: (p: Pix, f: number) => void, frames = 1): string {
  if (!T[key]) {
    T[key] = paint;
    if (frames > 1) BUILDING_FRAMES[key] = frames;
  }
  return key;
}
function join(ids: string, pick: (id: string, layer: LayerName) => string): void {
  for (const id of ids.split(' ')) joinBy(id, (map, x, y, layer) => { M = map; X = x; Y = y; return pick(id, layer); });
}
/** Soft shade on the ground to the right of and below what is painted, in the rows from `y0` down. */
function cast(p: Pix, y0: number, reach = 2): void {
  const src = p.d.slice();
  for (let y = y0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (src[y * 16 + x] != null) continue;
    for (let k = 1; k <= reach; k++) if (x >= k && src[y * 16 + x - k] != null) { p.px(x, y, k === 1 ? SH : SH2); break; }
  }
}
/** Paint into a field of 3 x 3 cells, then keep the middle one: whatever leans over a border goes on in the next cell. */
function middle(p: Pix, paint: (q: Pix) => void): void {
  const q = new Pix(48, 48);
  paint(q);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = q.get(x + 16, y + 16); if (c != null) p.px(x, y, c); }
}

// ================================================================ boardwalk
const DECK = /^(dock_floor|boards_old)$/;
/** Grass, marsh or snow that grows and drifts over the edge of the boards: shade and light. */
const BLADES: Record<string, readonly [string, string]> = {
  grass: ['#6f9f50', '#a5c46e'], grass_flowers: ['#6f9f50', '#a5c46e'], tallgrass: ['#5a964c', '#8db45c'], plains: ['#8f9d56', '#c3c67c'], marsh: ['#4f6a4c', '#8fa87c'], marsh_grass: ['#4f6a4c', '#8fa87c'],
  moss: ['#587f48', '#8cb070'], snow: ['#cfe2ea', '#ffffff'], snow_path: ['#cfe2ea', '#ffffff'],
};
const jointAt = (look: number, r: number): number => [3, 10, 6, 13][(r + look) % 4]! + (look >> 2), jointed = (look: number, r: number): boolean => hash(r, look, 13) < 0.75;
/** Which look the boards of a cell have: its joints, a splinter, moss. */
const deckLook = (dx: number): number => { const h = spot(21, dx); return h < 0.78 ? Math.floor(h * 3.84) : M.kind === 'interior' ? 5 : h < 0.82 ? 3 : h < 0.9 ? 4 : 5; };
/** `open`: sides where the boards end; `dry`: the ones among them that end on the soil `land`, which then shows between the boards and at their ends. */
function paintDeck(p: Pix, open: number, wet: boolean, look: number, blade: string, dry = 0, land = '', run = 0, planks?: string): void {
  const soil = land && T[land] ? new Pix(16, 16) : null;
  if (soil) T[land]!(soil, 0, 0);
  const base = '#a08460', dark = '#6e5840', light = '#bea27c', gap = wet || /^(marsh|marsh_grass|d03_floor)$/.test(land) ? '#27343e' : soil ? mix(darken(GROUND_BASE[land] ?? soil.get(8, 8) ?? '#4a3a2c', 0.5), '#27343e', 0.72) : '#4a3a2c';
  for (let r = 0; r < 4; r++) {
    const y = r * 4, t = hash(r, 12 + run, 12), c = look === 5 && r === 1 ? '#b59a72' : t < 0.35 ? mix(base, dark, 0.2) : t > 0.75 ? mix(base, light, 0.3) : base;
    // a joint in most rows, never at the same place in the next one; two nails beside it
    const j = jointAt(look, r), cut = jointed(look, r);
    // a board keeps its colour from joint to joint, over as many cells as it is long
    const board = (x: number, w: number, q: string): void => { p.rect(x, y, w, 3, q); p.rect(x, y, w, 1, mix(q, light, 0.6)); p.rect(x, y + 2, w, 1, mix(q, dark, 0.22)); };
    const wood = (k: string): string => (k === '0' ? mix(base, dark, 0.2) : k === '2' ? mix(base, light, 0.3) : base);
    if (planks) { board(0, cut ? j : 16, wood(planks[r * 2]!)); if (cut) board(j, 16 - j, wood(planks[r * 2 + 1]!)); } else board(0, 16, c);
    p.rect(0, y + 3, 16, 1, gap);
    if (cut) { p.rect(j, y, 1, 3, mix(dark, gap, 0.6)); p.px(j - 2, y + 1, dark); p.px(j + 2, y + 1, dark); }
    const g = Math.floor(hash(r, look, 14) * 11);
    p.rect(g, y + 1, 3 + Math.floor(hash(r, look, 15) * 3), 1, mix(c, dark, 0.28));
  }
  if (wet && look !== 1) for (const [x, y] of [[(look * 5 + 2) % 12, look === 2 ? 15 : 7]] as const) { p.rect(x, y, 3, 1, '#4a7fa5'); p.px(x + 3, y, '#35566e'); }
  if (look === 3) { p.rect(9, 8, 3, 3, gap); p.px(8, 9, gap); p.px(12, 8, gap); p.px(9, 8, mix(dark, gap, 0.4)); p.px(12, 10, light); } // a piece has broken out
  if (look === 4) { p.rect(4, 4, 6, 1, mix(base, dark, 0.45)); p.px(5, 5, '#7f9450'); p.px(6, 5, '#7f9450'); p.px(6, 6, '#667a42'); } // worn, with moss
  // where the walk ends: the boards are sawn off along a beam
  // the ends of the boards, no two of a length; over water a dark line closes them off, on land the ground lies open between them
  for (const [bit, x0, s] of [[1, 0, 1], [2, 15, -1]] as const) if (open & bit) for (let r = 0; r < 4; r++) {
    const onLand = (dry & bit) !== 0 && soil !== null, n = onLand ? [1, 3, 0, 2][(r + look + bit) % 4]! : (r + look) % 3 === 0 ? 1 : 0;
    for (let k = 0; k < 4; k++) {
      const y = r * 4 + k;
      for (let i = 0; i < n + 1; i++) { const x = x0 + s * i; p.px(x, y, onLand ? (k === 3 && i > n - 1 ? gap : soil!.get(x, y)) : i < n ? gap : '#3a2c22'); }
      if (onLand && !n) p.px(x0, y, k === 3 ? gap : darken(base, 0.45));
      if (k < 3) p.px(x0 + s * (n + 1), y, bit === 1 ? '#d2b88f' : mix(base, dark, 0.7));
    }
    p.px(x0 + s * (n + 3), r * 4 + 1, '#5a4632');
  }
  if (open & 4) { if (!(dry & 4)) p.rect(0, 0, 16, 1, '#54412f'); p.rect(0, dry & 4 ? 0 : 1, 16, 1, '#cdb38b'); }
  if (open & 8) { if (dry & 8 && soil) p.rect(0, 15, 16, 1, gap); else { p.rect(0, 13, 16, 2, '#7d6346'); p.rect(0, 12, 16, 1, '#c8ad86'); p.rect(0, 15, 16, 1, wet ? '#2b2019' : '#3a2c22'); for (const x of [2, 13]) p.px(x, 13, '#4a3a2c'); } }
  const b = BLADES[blade];
  if (!b) return;
  const snow = blade.startsWith('snow');
  // a few blades lean over the edge (on snow: a thin drift)
  const tuft = (x: number, y: number, h: number): void => { for (let i = 0; i < h; i++) p.px(x, y - i, i === h - 1 ? b[1] : b[0]); };
  if (open & 8) for (let i = 0; i < 4; i++) { const x = Math.floor(hash(i, look, 16) * 15); if (snow) { p.rect(x, 15 - (i & 1), 3, 1 + (i & 1), b[1]); p.px(x + 1, 14 - (i & 1), b[0]); } else { tuft(x, 15, 2 + (i & 1)); p.px(x + 1, 15, b[0]); } }
  for (const [bit, x] of [[1, 0], [2, 15]] as const) if (open & bit) for (let i = 0; i < 3; i++) { const y = 3 + Math.floor(hash(i, look + bit, 17) * 12), s = bit === 1 ? 1 : -1; p.px(x, y, b[0]); p.px(x, y - 1, b[0]); p.px(x + s, y - 1, b[snow ? 1 : 0]); p.px(x + s, y - 2, b[1]); if (snow) p.px(x + 2 * s, y - 1, b[1]); }
}
join('dock_floor', () => {
  // it goes on under a jetty's end, a bridge and the wall of a house on stilts
  const goes = (dx: number, dy: number): boolean => { const g = at('ground', dx, dy); return g === undefined || DECK.test(g ?? '') || /^bridge/.test(g ?? '') || /^(jetty_end|wall_reed|bridge)/.test(obj(dx, dy)); };
  let near = false, by = false, blade = '', land = '', dry = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const g = ground(i, j);
    if (WET.test(g)) { near = true; if ((!i || !j) && !goes(i, j)) by = true; }
    if (BLADES[g] && !(i && j)) blade = g;
    if (M.kind === 'overworld' && g && !(i && j) && !DECK.test(g) && !/^(water|shallows|current|blackwater|poison|quagmire|lava|pit|void|bridge)/.test(g) && !goes(i, j)) { dry |= i < 0 ? 1 : i > 0 ? 2 : j < 0 ? 4 : 8; land = g; }
  }
  // water shows between the boards only where it is under them
  // (a pier that starts from a quay is all pier: its boards look the same from end to end)
  let lake = false;
  if (!near) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (WET.test(ground(i, j))) lake = true;
  const wet = by || ((near || lake) && (!land || land === 'cobble')), run = ((Y % 4) + 4) % 4;
  const open = (goes(-1, 0) ? 0 : 1) | (goes(1, 0) ? 0 : 2) | (goes(0, -1) ? 0 : 4) | (goes(0, 1) ? 0 : 8);
  const look = deckLook(0);
  if (!open) blade = '';
  // tones of the boards in each row, left and right of the joint: a board that comes in from the west brings its own along
  let planks = '';
  for (let r = 0; r < 4; r++) {
    let d = -1;
    while (d > -5 && ground(d, 0) === 'dock_floor' && !jointed(deckLook(d), r)) d--;
    const tone = (dx: number): number => { const t = spot(24 + r, dx); return t < 0.3 ? 0 : t > 0.75 ? 2 : 1; };
    planks += `${tone(d)}${tone(0)}`;
  }
  return piece(`deck~${open}${wet ? 'w' : ''}${look}${blade}r${run}${dry ? `/${dry}${land}` : ''}:${planks}`, (p) => paintDeck(p, open, wet, look, blade, dry, land, run, planks));
});
/** The last boards of a walk, broken off over the bog; the walk lies to the right. */
T.jetty_end = (p) => {
  const q = new Pix(16, 16);
  paintDeck(q, 0, true, 1, '');
  for (let r = 0; r < 4; r++) {
    const x0 = [6, 2, 9, 4][r]!, y = r * 4;
    for (let x = x0; x < 16; x++) for (let k = 0; k < 4; k++) p.px(x, y + k, q.get(x, y + k));
    p.px(x0, y, '#d8bf98'); p.px(x0, y + 1, '#c8ad86'); p.px(x0, y + 2, null); p.px(x0 - 1, y + 1, '#7d6346'); p.px(x0 - 1, y, '#c8ad86');
    p.rect(x0 + 1, y + 3, 15 - x0, 1, '#1d1a1e');
  }
};

// ================================================================ reeds
const REED = /^(tall_reeds|cattail|reeds)$/;
const GREEN = ['#4a7a48', '#5f8a4e', '#7a9a56', '#3d6844'];
/** What grows in a cell: '' nothing, d a bed too thick to walk through, t a loose stand; and its look. */
function reedAt(dx: number, dy: number): string {
  const o = obj(dx, dy), f = fore(dx, dy);
  if (!REED.test(o) && !REED.test(f)) return '';
  return (o === 'tall_reeds' ? 'd' : 't') + Math.floor(spot(31, dx, dy) * 4);
}
interface Stalk { x: number; y: number; h: number; lean: number; c: string; head: boolean }
function stalks(kind: string, west: boolean, east: boolean): Stalk[] {
  const look = Number(kind[1]), out: Stalk[] = [], add = (n: number, y: number, tall: number, seed: number, heads: number): void => {
    for (let i = 0; i < n; i++) {
      const r = (k: number): number => hash(i, look * 7 + k, seed), x = ((i + 0.15 + r(1) * 0.7) * 16) / n;
      // an open side thins out
      if ((!west && x < 1 + r(8) * 3.6) || (!east && x > 14.4 - r(8) * 3.6) || (!west && x < 6 && r(5) < 0.35) || (!east && x > 10 && r(5) < 0.35)) continue;
      const side = !west && x < 5 ? -0.8 : !east && x > 11 ? 0.8 : 0;
      out.push({ x, y: y + Math.round(r(2) * 2), h: tall + Math.round((r(3) - 0.5) * 5) - (side ? Math.round(r(9) * 4) : 0), lean: (r(4) - 0.5) * 5 + side * 2, c: GREEN[Math.floor(r(6) * 4)]!, head: r(7) < heads });
    }
  };
  if (kind[0] === 't' && !west && !east) {
    // a clump by itself: narrow at the foot, the stems spreading as they rise
    const n = 6 + (look & 1);
    for (let i = 0; i < n; i++) {
      const r = (k: number): number => hash(i, look * 7 + k, 205), u = (i + 0.5) / n * 2 - 1 + (r(1) - 0.5) * 0.2, back = i % 2 === 1;
      out.push({ x: 7.5 + u * 3.6, y: back ? 12 : 14, h: Math.round((back ? 9.5 : 11.5) - Math.abs(u) * 3.5 + (r(3) - 0.5) * 2.4), lean: u * 4.6, c: GREEN[Math.floor(r(6) * 3)]!, head: Math.abs(u) < 0.75 && r(7) < 0.55 });
    }
    return out;
  }
  if (kind[0] === 'd') { add(8, 7, 10, 201, 0.2); add(look === 3 ? 6 : 8, 13, 11, 202, 0.34); } else { add(3, 8, 8, 203, 0.4); add(4, 13, 11, 204, 0.6); }
  return out;
}
/** Where a stem at the front of a bed goes into the water: the front is no line, some stand further back, most of all at the ends. */
function footOf(s: Stalk, kind: string, west: boolean, east: boolean): number {
  const look = Number(kind[1]), end = Math.min(west ? 9 : s.x, east ? 9 : 15 - s.x);
  return kind[0] === 't' && !west && !east ? s.y : s.y - Math.round(hash(Math.floor(s.x / 3), look, 38) * 3.6 + Math.max(0, 5 - end) * 0.6);
}
function paintReeds(p: Pix, near: readonly string[], wet: boolean): void {
  const own = near[4]!;
  // the foot stands in water or in wet mud
  const under = !!near[7];
  if (!under) {
    const w = near[3] ? 0 : own[0] === 't' ? 4 : 3, e = near[5] ? 16 : own[0] === 't' ? 12 : 13;
    for (let x = w; x < e; x++) {
      const y = 14 + (hash(x >> 1, Number(own[1]), 35) < 0.4 ? 1 : 0);
      if (!wet) p.rect(x, 11, 1, y - 10, '#2a262a70');
    }
    // on water: every stem goes down into its own dark reflection, a few of them with a ring
    if (wet) for (const s of stalks(own, !!near[3], !!near[5])) {
      const y = footOf(s, own, !!near[3], !!near[5]), x = Math.round(s.x);
      if (s.y < 10 && own[0] === 'd') continue;
      p.rect(x - 1, y, 4, 2, '#23435ca0'); p.rect(x, y + 2, 2, 1 + (x & 1), '#23435c60');
      if (hash(x, Number(own[1]), 36) < 0.3) { p.rect(x - 2, y + 1, 2, 1, '#a9dcda'); p.rect(x + 2, y + 1, 1 + (x & 1), 1, '#c9ebe8'); }
    }
  }
  middle(p, (q) => {
    const list: Stalk[] = [];
    for (const n of [1, 3, 4, 5, 6, 7, 8]) {
      const k = near[n];
      if (!k) continue;
      const ox = (n % 3) * 16, oy = Math.floor(n / 3) * 16;
      // its own neighbours, as far as they are known here
      const west = n % 3 === 0 ? true : !!near[n - 1], east = n % 3 === 2 ? true : !!near[n + 1], above = n < 3 ? true : !!near[n - 3];
      const front = n < 6 && !near[n + 3];
      for (const s0 of stalks(k, west, east)) { const s = front ? { ...s0, y: footOf(s0, k, west, east) } : s0; list.push({ ...s, x: s.x + ox, y: s.y + oy, h: above ? s.h : Math.min(s.h, s.y - 1 - (hash(Math.floor(s.x), n, 37) < 0.5 ? 1 : 0)) }); }
    }
    list.sort((a, b) => a.y - b.y);
    for (const s of list) {
      const tone = (c: string, t: number): string => (t < 0.35 ? darken(c, 0.38 - t * 0.6) : t > 0.82 ? lighten(c, 0.3) : c);
      let lx = 0, ly = 0;
      for (let i = 0; i <= s.h; i++) {
        const t = i / s.h, x = Math.round(s.x + s.lean * t * t), y = s.y - i;
        if (own[0] === 'd') q.px(x + 1, y, '#24382f');
        q.px(x, y, tone(s.c, t)); lx = x; ly = y;
      }
      // a blade that bends away
      const d = s.lean < 0 ? 1 : -1, b = Math.floor(s.h * 0.45);
      const bx = Math.round(s.x);
      q.px(bx + d, s.y - b, '#6f9452'); q.px(bx + d * 2, s.y - b - 1, '#8fae62'); q.px(bx + d * 3, s.y - b - 1, '#a7bd72');
      if (s.head) { q.rect(lx, ly - 1, 2, 4, '#7a4a2a'); q.px(lx, ly - 1, '#b07a46'); q.px(lx, ly, '#95602f'); q.px(lx + 1, ly + 2, '#54321f'); q.px(lx, ly - 2, '#c2d98a'); } else q.px(lx, ly, '#c2d98a');
    }
    q.outline(own[0] === 'd' ? '#24382f' : '#2f4a38');
  });
}
join('tall_reeds cattail reeds', (_id, layer) => {
  // the bed is one picture on the lower layer; its upper half needs none of its own
  if (layer === 'foreground' && REED.test(obj(0, 0))) return piece('reeds~above', () => undefined);
  const near: string[] = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) near.push(reedAt(i, j));
  const wet = WET.test(ground(0, 0));
  return piece(`reeds~${near.map((n) => n || '-').join('')}${wet ? 'w' : ''}`, (p) => paintReeds(p, near, wet));
});

// ================================================================ low steps
// A knee-high step. The line it runs along is drawn first (straight, round a
// corner, or running out into the ground); the turf, the earth face and the
// shade are then laid along it. The face is highest where it looks south and
// catches the light where it looks west.
interface Step { top: string; light: string; face: string; faceD: string; faceL: string; lip?: number; stone?: boolean; cold?: boolean }
const step = (g: string, face: string, faceD: string, faceL: string): Step => ({ top: mix(g, '#4a7a3a', 0.16), light: lighten(g, 0.4), face, faceD, faceL });
const EARTH = ['#a07c56', '#6a4f3c', '#c4a274'] as const, SANDY = ['#b98350', '#8a5c3a', '#dca870'] as const, PEATY = ['#7a5f48', '#4c3a2f', '#9a7c60'] as const;
const GREY: Step = { top: '#b3ada0', light: '#d8d1bf', face: '#7f7a70', faceD: '#55514c', faceL: '#a39d90', stone: true };
const STEPS: Record<string, Step> = {
  grass: step(GROUND_BASE.grass!, ...EARTH), plains: step(GROUND_BASE.plains!, ...EARTH), moss: step(GROUND_BASE.moss!, ...EARTH), marsh: step(GROUND_BASE.marsh!, ...PEATY),
  sand: { top: '#ecc98a', light: '#fbe6b8', face: SANDY[0], faceD: SANDY[1], faceL: SANDY[2] }, dirt_path: { top: '#ecdcae', light: '#fbf1d0', face: EARTH[0], faceD: EARTH[1], faceL: EARTH[2] },
  obsidian: { top: '#5a5264', light: '#8f859b', face: '#393343', faceD: '#1c1821', faceL: '#4a4354', stone: true },
  highland: GREY, ash: { top: '#6a6472', light: '#8d8798', face: '#3d3743', faceD: '#26212b', faceL: '#554e5c', stone: true },
  marble: { top: '#e4dff0', light: '#ffffff', face: '#a99cc4', faceD: '#6f6389', faceL: '#cdc3e0', stone: true },
  snow: { top: '#f1f8f8', light: '#ffffff', face: '#8291a8', faceD: '#566379', faceL: '#b4c2d2', lip: 4, stone: true, cold: true },
};
const STEP_OF: Record<string, string> = {
  grass_flowers: 'grass', tallgrass: 'grass', marsh_grass: 'marsh', dune: 'sand', snow_path: 'snow', ice: 'snow', cobble: 'highland', stone_floor: 'highland', ruin_floor: 'highland', d08_floor: 'marble',
};
/** Along the path: x, y, and how high the step stands there (0..1). */
type Way = (readonly [number, number, number])[];
const LS = 6, LW = 9, LE = 7; // where the brink runs in a cell: row of a south step, column of a west and of an east step
/** A smooth bend from a to b round the corner c. */
function bend(a: readonly [number, number, number], c: readonly [number, number], b: readonly [number, number, number]): Way {
  const out: Way = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1], a[2] + (b[2] - a[2]) * t]); }
  return out;
}
/** The open end of a run, from its last pixel to where it is whole: from (x0, y0) it rises to (x1, y1), slowly at first. */
function dieAway(x0: number, y0: number, x1: number, y1: number): Way {
  const out: Way = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * Math.sin((t * Math.PI) / 2), t * (0.5 + 0.5 * t)]); }
  return out;
}
/** Grass that has closed over the last of a step: a few blades across its thin end. `sx`, `sy`: the way it comes from. */
function overgrow(p: Pix, x: number, y: number, sx: number, sy: number, c: Step, look: number): void {
  if (c.stone) return;
  const dark = darken(c.top, 0.24);
  for (const [k, side, h] of [[1, 0, 2], [4, 1, 2], [6, look === 1 ? 0 : 2, 1]] as const) {
    const bx = Math.round(x + sx * k + (sy ? side * (look === 2 ? -1 : 1) : 0)), by = Math.round(y + sy * k + (sx ? side : 0));
    for (let i = 0; i < h; i++) p.px(bx, by - i, dark);
    p.px(bx, by - h, c.light); p.px(bx + 1, by, dark);
  }
}
function paintStep(p: Pix, way: Way, high: readonly [number, number], c: Step, look: number, ends: readonly [boolean, boolean] = [false, false]): void {
  // `high` is a point on the upper ground, to know which side is which
  const pts: { x: number; y: number; h: number; lx: number; ly: number }[] = [];
  for (let i = 0; i + 1 < way.length; i++) {
    const [x0, y0, h0] = way[i]!, [x1, y1, h1] = way[i + 1]!, n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2)), l = Math.hypot(x1 - x0, y1 - y0) || 1;
    for (let k = 0; k <= n; k++) { const t = k / n; pts.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, h: h0 + (h1 - h0) * t, lx: -(y1 - y0) / l, ly: (x1 - x0) / l }); }
  }
  // (every way runs so that the low ground is on the side of (lx, ly); turn it round if not)
  const near = pts.reduce((a, b) => (Math.hypot(b.x - high[0], b.y - high[1]) < Math.hypot(a.x - high[0], a.y - high[1]) ? b : a));
  const flip = (high[0] - near.x) * near.lx + (high[1] - near.y) * near.ly > 0 ? -1 : 1;
  const lip = c.lip ?? 3;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    let best = pts[0]!, bd = 1e9;
    for (const q of pts) { const d = (q.x - x - 0.5) ** 2 + (q.y - y - 0.5) ** 2; if (d < bd) { bd = d; best = q; } }
    const lx = best.lx * flip, ly = best.ly * flip, side = (x + 0.5 - best.x) * lx + (y + 0.5 - best.y) * ly, h = best.h;
    if (h <= 0.06) continue;
    const s = Math.abs(ly) > Math.abs(lx) ? x : y, off = Math.sqrt(bd);
    if (off > Math.abs(side) + 1.2) continue; // past the end of the line
    const d = side + (hash(s >> 1, look, 11) < 0.4 && s > 0 && s < 15 ? 0.9 : 0);
    const sideways = c.stone && Math.abs(lx) > 0.7, tall = Math.max(0, (3 + 2.4 * Math.max(0, ly) + (sideways ? 2.4 : 0)) * h), up = -(lip - 1) * Math.min(1, h * 1.3);
    if (d < up - 1) continue;
    if (h < 0.3) {
      // the last of it: no more than a line in the turf that gets lighter
      if (d >= 0 && d < 1 + tall) p.px(x, y, d < 1 ? (c.cold ? '#8ea9c2' : darken(c.top, 0.12 + h)) : mix(c.top, d > tall ? c.faceD : c.face, 0.35 + h * 2));
      continue;
    }
    if (d < up) { if (h > 0.6 || ((x + y) & 1) === 0) p.px(x, y, c.light); }
    else if (d < 0) p.px(x, y, c.top);
    else if (d < 1) p.px(x, y, c.cold ? '#8ea9c2' : darken(c.top, 0.42));
    else if (d < 1 + tall) {
      const west = lx < -0.6, east = lx > 0.6, foot = d > tall - 0.4, r = hash(s >> 1, (Math.floor(d) >> 1) + look * 5, 13);
      if (sideways && !foot) {
        // a side of rock seen along its length: two or three slabs that lean on one another, the west side in the light
        const cut = [[4, 13], [7, 17], [2, 10, 18]][look % 3]!, k = s + Math.floor(d) + (d > 3 ? 1 : 0), n = cut.find((q) => q >= k), into = n === undefined ? 9 : n - k;
        p.px(x, y, into === 0 ? darken(c.faceD, 0.2) : east ? (into === 1 ? c.faceD : cut.includes(k - 1) ? c.face : mix(c.face, c.faceD, 0.6)) : cut.includes(k - 1) ? lighten(c.faceL, 0.25) : into === 1 || d > 4 ? mix(c.face, c.faceD, 0.4) : into < 4 ? c.face : c.faceL);
        continue;
      }
      if (c.stone && !foot) {
        // broken rock: leaning blocks, each lit on its upper left
        const cut = [[2, 8, 13], [5, 11], [3, 7, 14], [1, 10], [4, 9, 12], [6, 15]][look]!, k = s + (Math.floor(d) >> 1);
        p.px(x, y, cut.includes(k) ? c.faceD : cut.includes(k - 1) || d < 2 ? c.faceL : east ? mix(c.face, c.faceD, 0.5) : cut.includes(k + 1) ? mix(c.face, c.faceD, 0.45) : c.face);
        continue;
      }
      p.px(x, y, foot ? c.faceD : west ? (r < 0.4 ? c.faceL : mix(c.face, c.faceL, 0.4)) : east ? (r < 0.3 ? c.face : c.faceD) : r < 0.22 ? c.faceL : r > 0.86 ? c.faceD : c.face);
    } else if (d < 2 + tall) p.px(x, y, darken(c.faceD, 0.35));
    else {
      // the shade under it: blue on snow, deeper and shallower along the step, drawn in where the step runs up against something
      const under = d - 2 - tall - Math.max(0, lx + ly) * 1.2 + Math.max(ends[0] ? 4 - s : 0, ends[1] ? s - 11 : 0, 0) * 0.7 + [0, 0, 0.8, 0.8, 0.8, 0, -0.6, -0.6, 0, 0, 0.7, 0.7, 0, -0.5, -0.5, 0][(s + look * 5) & 15]!;
      if (under < 1) p.px(x, y, c.cold ? '#4d74a458' : SH); else if (under < 2 && h > 0.6) p.px(x, y, c.cold ? '#4d74a42e' : SH2);
    }
  }
  // a stone or a root end in the face
  if (look === 1 && way.length === 2 && Math.abs(way[0]![1] - way[1]![1]) < 1) { p.rect(4, LS + 3, 3, 2, c.faceL); p.rect(5, LS + 5, 2, 1, c.faceD); p.px(4, LS + 3, c.light); }
}
const LEDGE = /^ledge_/;
/** The rounded corner between two steps that meet only at a corner (it lies flat, one can stand on it). */
const turn = (dx: number, dy: number): boolean => obj(dx, dy) === 'turf_turn';
/** Something a step can run up against: rock, a wall, stairs, a tree. */
const firm = (dx: number, dy: number): boolean => { const o = obj(dx, dy); return at('objects', dx, dy) === undefined || inMass(M, X + dx, Y + dy) || /^(cliff|wall_|stone_wall|ruin_wall|roof_|d\d\d_|tree|pine|snow_pine|swamp_tree)/.test(o); };
/** A round stone at the end of a step: the step runs on underneath it (see `boulder` below). */
const knob = (dx: number, dy: number): boolean => obj(dx, dy) === 'boulder';
/** The floor of the temple ends over the desert: broken slabs with a lit lip, a face of stone, its shade, and sand blown up against it. */
function slabsOverSand(p: Pix, north: boolean, south: boolean, v: number): void {
  const S = { base: '#d9ac66', light: '#e2b872', hi: '#f1d69b', dark: '#b3874c' };
  const lip = (y: number): number => 7 + [[0, 0, 1, 1, 1, -1, -1, -2, -2, 0, 0, 1, 1, 0, 0, 0], [0, 0, 0, 2, 2, 2, 1, 1, 0, 0, -1, -1, -1, 0, 0, 0], [0, 0, -1, -1, 0, 0, 0, 2, 2, 1, 1, 1, 0, 0, 0, 0]][v]![y]!;
  for (let y = 0; y < 16; y++) {
    const e = lip(y), joint = [5, 11, 8][v] === y, sand = e - 5 + Math.round(Math.sin((y + v * 16) * 0.42) * 1.2);
    for (let x = 0; x < e; x++) {
      const d = e - x; // how far below the brink
      p.px(x, y, x <= sand ? (x === sand ? S.hi : d < 8 && x > sand - 2 ? S.light : hash(x >> 1, y, 47 + v) < 0.07 ? S.light : hash(x, y >> 1, 48 + v) < 0.05 ? S.dark : S.base) : d <= 1 ? '#6f6389' : joint ? '#6f6389' : d === 2 ? '#cdc3e0' : d === 3 ? '#a99cc4' : '#857a9f');
    }
    p.px(e, y, '#ffffff'); p.px(e + 1, y, '#f7f3fc');
    if (joint) { p.px(e, y, '#a99cc4'); p.px(e + 1, y, '#b5abca'); p.px(e + 2, y, '#c3b9d6'); }
  }
  // a chip that fell
  if (v === 1) { p.rect(1, 9, 2, 2, '#b5abca'); p.rect(1, 9, 2, 1, '#f7f3fc'); p.px(3, 10, S.dark); p.px(2, 11, S.dark); }
  if (!north) { p.rect(7, 0, 9, 1, '#ffffff'); }
  if (!south) p.rect(0, 15, 8, 1, S.dark);
}
join('ledge_s ledge_w ledge_e', (id) => {
  const way = id[6]!, is = (d: string, dx: number, dy: number): boolean => LEDGE.test(obj(dx, dy)) && obj(dx, dy)[6] === d;
  const g = ground(0, 0), c = STEPS[g] ? g : (STEP_OF[g] ?? 'grass'), many = STEPS[c]!.stone && way === 's';
  // (broken rock has six looks, three for every other cell: the same stones never lie side by side)
  const look = many ? ((X + Y) & 1) * 3 + Math.floor(spot(41) * 3) : Math.floor(spot(41) * 3), stop = [firm(-1, 0) && !is('s', -1, 0), firm(1, 0) && !is('s', 1, 0)] as const;
  let a: string, b: string;
  if (way === 's') {
    a = is('s', -1, 0) || firm(-1, 0) || knob(-1, 0) || turn(-1, 0) ? '=' : is('w', 0, -1) ? 'u' : is('e', 0, 1) ? 'd' : is('w', -1, -1) ? 'U' : is('e', -1, 1) ? 'D' : '.';
    b = is('s', 1, 0) || firm(1, 0) || knob(1, 0) || turn(1, 0) ? '=' : is('e', 0, -1) ? 'u' : is('w', 0, 1) ? 'd' : is('e', 1, -1) ? 'U' : is('w', 1, 1) ? 'D' : '.';
  } else {
    // in: towards the high ground, where a south step above or below may meet it
    const i = way === 'w' ? 1 : -1;
    a = is(way, 0, -1) || firm(0, -1) || knob(0, -1) || turn(0, -1) || is('s', 0, -1) ? '=' : is('s', -i, -1) ? 'U' : '.';
    b = is(way, 0, 1) || firm(0, 1) || knob(0, 1) || turn(0, 1) || is('s', 0, 1) ? '=' : is('s', i, 1) ? 'D' : '.';
  }
  const from = way !== 's' || a === 'd' || b === 'd' || a === 'u' || b === 'u' ? '' : is('w', 0, 1) ? 'wd' : is('e', 0, 1) ? 'ed' : is('w', 0, -1) ? 'wu' : is('e', 0, -1) ? 'eu' : '';
  if (way === 'w' && c === 'marble' && /^(sand|dune)$/.test(ground(-1, 0))) { const v = Y % 3; return piece(`ledge~wsand${a}${b}${v}`, (p) => slabsOverSand(p, a === '=', b === '=', v)); }
  return piece(`ledge~${way}${a}${b}${c}${look}${way === 's' ? `${stop[0] ? 'l' : ''}${stop[1] ? 'r' : ''}${from}` : ''}`, (p) => {
    const s = STEPS[c]!;
    if (way === 's') {
      const end = (e: string, l: boolean): Way => {
        const x0 = l ? 0 : 16, m = (l ? b : a) === '.' ? (l ? 4 : 12) : 8, // (a thin end takes three quarters of its cell)
          col = l ? (e === 'u' ? LW : LE) : e === 'u' ? LE : LW;
        if (e === '=') return [[x0, LS, 1], [m, LS, 1]];
        if (e === 'u') return bend([col, 0, 1], [col, LS], [l ? 16 : 0, LS, 1]);
        if (e === 'd') return bend([col, 16, 1], [col, LS], [l ? 16 : 0, LS, 1]);
        if (e === 'U') return bend([x0, 0, 0.75], [x0, LS], [m, LS, 1]);
        if (e === 'D') return bend([x0, 16, 0.75], [x0, LS], [m, LS, 1]);
        return dieAway(l ? 0.5 : 15.5, LS + 3, (l ? b : a) === '=' ? (l ? 12 : 4) : 8, LS);
      };
      const l = end(a, true), r = end(b, false).reverse();
      const w: Way = a === '.' && b === '.' ? [...dieAway(0.5, LS + 3, 8, LS), ...dieAway(15.5, LS + 3, 8, LS).reverse()] : a === '=' && b === '=' ? [[0, LS, 1], [16, LS, 1]] : /[ud]/.test(a) ? l : /[ud]/.test(b) ? r : [...l, ...r];
      paintStep(p, w, a === 'd' ? [1, 1] : b === 'd' ? [15, 1] : a === 'u' ? [15, 0] : b === 'u' ? [1, 0] : [8, -20], s, look, stop);
      // a side step that starts under this one, or ends on it, goes on to its foot or to its brink
      if (from) {
        const col = from[0] === 'w' ? LW : LE, y0 = from[1] === 'd' ? LS + 4 : 0, y1 = from[1] === 'd' ? 16 : LS, q = new Pix(16, 16);
        paintStep(q, [[col, y0, 1], [col, y1, 1]], [from[0] === 'w' ? 40 : -24, 8], s, look);
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const own = p.get(x, y), c = q.get(x, y); if (c != null && (own == null || (own.length > 7 && c.length < 8))) p.px(x, y, c); }
      }
      if (a === '.') overgrow(p, 1, LS + 4, 1, 0, s, look);
      if (b === '.') overgrow(p, 14, LS + 4, -1, 0, s, look);
    } else {
      const col = way === 'w' ? LW : LE, out = way === 'w' ? 0 : 16, tip = col + (way === 'w' ? -3 : 3);
      const top: Way = a === '=' ? [[col, 0, 1], [col, b === '.' ? 4 : 8, 1]] : a === 'U' ? bend([out, 0, 0.75], [col, 0], [col, 8, 1]) : dieAway(tip, 0.5, col, b === '=' ? 12 : 8);
      const low: Way = b === '=' ? [[col, a === '.' ? 12 : 8, 1], [col, 16, 1]] : b === 'D' ? bend([col, 8, 1], [col, 16], [16 - out, 16, 0.75]) : dieAway(tip, 15.5, col, a === '=' ? 4 : 8).reverse();
      paintStep(p, a === '=' && b === '=' ? [[col, 0, 1], [col, 16, 1]] : [...top, ...low], [way === 'w' ? 40 : -24, 8], s, look);
      if (a === '.') overgrow(p, tip, 3, 0, 1, s, look);
      if (b === '.') overgrow(p, tip, 14, 0, -1, s, look);
    }
  });
});
join('boulder', (id, layer) => {
  const is = (q: string, dx: number, dy: number): boolean => obj(dx, dy) === `ledge_${q}`;
  const ends = (['w', 'e'] as const).flatMap((q) => [-1, 1].filter((d) => is(q, 0, d)).map((d) => q + (d < 0 ? 'u' : 'd'))).concat([-1, 1].filter((d) => is('s', d, 0)).map((d) => (d < 0 ? 'sl' : 'sr')));
  if (ends.length === 0) return id;
  const g = ground(0, 0), c = STEPS[g] ? g : (STEP_OF[g] ?? 'grass'), look = Math.floor(spot(41) * 3), v = propLook(id, M, layer, X, Y);
  return piece(`boulder~${ends.join('')}${c}${look}_${v}`, (p) => {
    for (const e of ends) {
      const col = e[0] === 'w' ? LW : LE, from = e[1] === 'u' || e[1] === 'l' ? 0 : 16;
      paintStep(p, e[0] === 's' ? [[from, LS, 1], [8, LS, 1]] : [[col, from, 1], [col, 8, 1]], e[0] === 's' ? [8, -20] : [e[0] === 'w' ? 40 : -24, 8], STEPS[c]!, look);
    }
    const q = new Pix(16, 16);
    T.boulder!(q, 0, v);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const o = q.get(x, y), under = p.get(x, y); if (o != null) p.px(x, y, o.length > 7 && under != null && under.length < 8 ? darken(under, 0.3) : o); }
  });
});

join('turf_turn', () => {
  const is = (d: string, dx: number, dy: number): boolean => obj(dx, dy) === `ledge_${d}`;
  const side = is('s', 1, 0) ? 1 : -1, down = is('w', 0, 1) || is('e', 0, 1), col = is('w', 0, down ? 1 : -1) ? LW : LE;
  const g = ground(side, 0), c = STEPS[g] ? g : (STEP_OF[g] ?? 'grass'), look = Math.floor(spot(41) * 3), x1 = side > 0 ? 16 : 0;
  // cut across the corner, so that the ground on its open side stays free
  const way: Way = down ? bend([x1, LS, 1], [col + side * 1.5, LS + 1.5], [col, 16, 1]) : [[col, 0, 1], ...bend([col, 2, 1], [col + side * 1.5, LS - 0.5], [x1, LS, 1])];
  return piece(`turn~${side}${down ? 1 : 0}${col}${c}${look}`, (p) => paintStep(p, way, down ? [8 - side * 7, 1] : [8 + side * 7, 0], STEPS[c]!, look));
});

// ================================================================ stairs cut into the rock
interface Hewn { hi: string; tread: string; tread2: string; riser: string; side: string; sideL: string; sideD: string }
const HEWN: Record<string, Hewn> = {
  cliff: { hi: '#dcd5c2', tread: '#bdb6a4', tread2: '#a39c8c', riser: '#5a544e', side: '#8b8477', sideL: '#cdc5b2', sideD: '#4a453f' },
  cliff_sand: { hi: '#fbe0ae', tread: '#e3b679', tread2: '#cc9558', riser: '#7a4d34', side: '#b98350', sideL: '#f1cd92', sideD: '#6c4233' },
  cliff_dark: { hi: '#9a90a4', tread: '#736979', tread2: '#5d5466', riser: '#231e29', side: '#463d50', sideL: '#7f7487', sideD: '#1a161f' },
  cliff_snow: { hi: '#ffffff', tread: '#dbe7ee', tread2: '#b9cbda', riser: '#566379', side: '#8291a8', sideL: '#d6e3ea', sideD: '#414e66' },
  cliff_bluff: { hi: '#e6dbbd', tread: '#c6b998', tread2: '#a99c80', riser: '#5d5143', side: '#8c7d66', sideL: '#cdbf9f', sideD: '#4a4038' },
  // a few steps of earth held by boards, where a path crosses a low step of turf
  turf: { hi: '#e6cf9c', tread: '#d3b987', tread2: '#bfa271', riser: '#5a3f2a', side: '#8f6a42', sideL: '#c4995f', sideD: '#4f3622' },
};
HEWN.ice = HEWN.cliff_snow!;
const isStair = (dx: number, dy: number): boolean => obj(dx, dy) === 'cliff_stairs';
join('cliff_stairs', () => {
  const low = LEDGE.test(obj(-1, 0)) || LEDGE.test(obj(1, 0)) ? 1 : 0;
  const stoneAt = (j: number): string => {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [-1, -1], [1, -1], [-3, 0], [3, 0]] as const) {
      const r = X + dx >= 0 && Y + dy + j >= 0 && X + dx < M.width && Y + dy + j < M.height ? rockOf(M, X + dx, Y + dy + j) : null;
      if (r) return r;
    }
    return '';
  };
  let stone = stoneAt(0);
  if (!stone) stone = /ash|obsid|d07/.test(ground(0, 1) + ground(0, 0)) ? 'cliff_dark' : /sand|dune/.test(ground(0, 1)) ? 'cliff_sand' : 'cliff';
  if (low) stone = 'turf';
  // which way it climbs: rock at both ends of the run, above and below, means it goes west to east
  let up = -1, down = 1;
  while (isStair(0, up) && up > -9) up--;
  while (isStair(0, down) && down < 9) down++;
  // one flight is hewn from one stone; if it starts in the snow, the snow thins out on its upper steps
  const foot = stone === 'cliff_snow' && down > 1 ? stoneAt(down - 1) : stone, snowed = foot !== '' && foot !== stone ? -up : 0;
  if (snowed) stone = foot;
  const open = (d: number): boolean => { let i = d; while (isStair(i, 0) && Math.abs(i) < 9) i += d; return !firm(i, 0); };
  const across = !low && down - up > 2 && firm(0, up) && firm(0, down) && open(-1) && open(1);
  const m = (isStair(-1, 0) ? 1 : 0) | (isStair(1, 0) ? 2 : 0) | (isStair(0, -1) ? 4 : 0) | (isStair(0, 1) ? 8 : 0), look = Math.floor(spot(43) * 3);
  // (a flight in a low step stands in the earth of that step)
  const g = ground(0, 0) === 'dirt_path' ? ground(LEDGE.test(obj(-1, 0)) ? -1 : 1, 0) : ground(0, 0), turf = low ? (STEPS[g] ? g : (STEP_OF[g] ?? 'grass')) : '';
  return piece(`stair~${across ? 'x' : low ? 'l' : 'v'}${m}${stone}${look}${snowed ? `s${snowed}` : ''}${turf}`, (p) => {
    if (low) { paintStep(p, [[0, LS, 1], [16, LS, 1]], [8, -20], STEPS[turf]!, 0); p.map((x) => (x > 2 && x < 13 ? null : undefined)); }
    paintStair(p, HEWN[stone]!, across, low === 1, m, look);
    if (snowed) for (let i = 0; i < 4; i++) {
      // blown into the corners of the treads
      const k = 1 - ((snowed - 1) * 4 + i) / 7, a = Math.round(7 * k + hash(i, snowed, 46) * 2), b = Math.round(5 * k + hash(i, snowed, 47) * 2);
      if (k <= 0) break;
      for (const [x, w] of [[3, a], [13 - b, b]] as const) { p.rect(x, i * 4, w, 2, '#f4fafa'); p.rect(x + (x === 3 ? 0 : 1), i * 4 + 2, w - 1, 1, '#b9cbda'); }
    }
  });
});
/** A flight that climbs from west to east, cut into the rock: broad treads, each a little lighter than the one before; the walls of the cutting get lower with every step. `k` cells of it lie to the west. */
function paintFlight(p: Pix, c: Hewn, m: number, k: number, look: number): void {
  const xs = [0, 5, 10, 16], up = !(m & 4), down = !(m & 8);
  for (let i = 0; i < 3; i++) {
    const x0 = xs[i]!, x1 = xs[i + 1]!, n = Math.min(5, k * 3 + i), t = mix(darken(c.tread2, 0.14), lighten(c.tread, 0.16), n / 5), lo = mix(t, c.riser, 0.22);
    p.rect(x0, 0, x1 - x0, 16, t);
    // each tread is laid of long stones; the joints never meet
    const j = Math.floor(hash(i + k * 3, look + 5, 46) * 13) + 1;
    p.rect(x0 + 1, j, x1 - x0 - 1, 1, lo); if (j < 14) p.rect(x0 + 1, j + 1, x1 - x0 - 2, 1, lighten(t, 0.12));
    for (let y = 0; y < 16; y++) {
      // the lip of the step: lit where it faces west; trodden back in places
      const back = hash((y + look * 5) >> 2, i + k * 3, 47) < 0.36 ? 1 : 0;
      if (back) p.px(x0, y, lo);
      p.px(x0 + back, y, y % 5 === 4 && back ? t : c.hi);
      // the shade at the foot of the next one
      p.px(x1 - 1, y, c.riser); p.px(x1 - 2, y, mix(t, c.riser, 0.42));
    }
    if (up) {
      const h = 9 - n;
      for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) p.px(x, y, y === 0 ? c.sideL : (x + n * 2 + (y > 3 ? 3 : 0)) % 6 === 0 || y === 4 ? c.sideD : y === 1 || y === 5 ? mix(c.side, c.sideL, 0.5) : c.side);
      p.rect(x0, h, x1 - x0, 1, c.sideD); p.rect(x0, h + 1, x1 - x0, 1, mix(t, c.riser, 0.5));
      p.rect(x1 - 1, Math.max(0, h - 1), 1, 1, c.sideL);
    }
    if (down) {
      const h = 7 - n;
      if (h > 1) { p.rect(x0, 16 - h, x1 - x0, h, c.side); p.rect(x0, 16 - h, x1 - x0, 1, c.sideL); p.rect(x0, 15 - h, x1 - x0, 1, mix(t, c.sideD, 0.6)); p.rect(x1 - 1, 16 - h, 1, h, c.sideD); p.px(x0 + 2, 17 - h, c.sideL); }
      else { p.rect(x0, 14, x1 - x0, 1, c.sideL); p.rect(x0, 15, x1 - x0, 1, c.side); }
    }
  }
}
function paintStair(p: Pix, c: Hewn, across: boolean, low: boolean, m: number, look: number): void {
  if (across) return paintFlight(p, c, m, m & 1 ? 1 : 0, look);
  if (low) {
    // three boards let into the bank, as high as the step beside them
    p.rect(2, 3, 12, 10, c.tread);
    for (const [y, x] of [[3, 3], [6, 2], [9, 2]] as const) { p.rect(x, y, 16 - 2 * x, 1, c.hi); p.rect(x, y + 1, 16 - 2 * x, 1, y > 5 ? c.tread2 : c.tread); p.rect(x, y + 2, 16 - 2 * x, 1, c.riser); }
    p.rect(2, 12, 12, 1, c.tread2); p.rect(2, 13, 12, 1, SH); p.rect(2, 14, 12, 1, SH2);
    for (const x of [1, 13]) { p.rect(x, 3, 2, 9, c.side); p.rect(x, 3, 1, 9, x === 1 ? c.sideL : c.side); p.rect(x + 1, 4, 1, 9, c.sideD); p.rect(x, 2, 2, 1, c.sideL); p.rect(x, 12, 2, 1, c.sideD); }
    p.px(6, 4, '#a5c46e'); p.px(10, 7, '#a98d5f'); p.px(5, 10, '#a98d5f');
    return;
  }
  const q = new Pix(16, 16), first = !(m & 4), last = !(m & 8), left = !(m & 1), right = !(m & 2);
  // a flight that climbs up the screen, four treads a cell
  for (let i = 0; i < 4; i++) {
    const y = i * 4, d = i / 3 * 0.14, t = darken(c.tread, d);
    q.rect(0, y, 16, 1, i === 0 && first ? lighten(c.hi, 0.2) : c.hi); q.rect(0, y + 1, 16, 1, t); q.rect(0, y + 2, 16, 1, darken(c.tread2, d)); q.rect(0, y + 3, 16, 1, c.riser);
    // treads are worn in the middle and chipped at the lip
    const w = 3 + Math.floor(hash(i, look, 44) * 8); q.px(w, y, c.tread2); q.px(w + 1, y, c.tread2); q.px(w + 1, y + 1, c.tread2);
    if (hash(i, look, 45) < 0.4) { q.px(w + 4, y + 2, c.riser); q.px(w + 4, y + 1, c.tread2); }
  }
  // walls of the cutting: stones, light on the left one, the right one in shade
  const wall = (x: number, lit: boolean): void => {
    for (let y = 0; y < 16; y++) {
      const b = (y + (lit ? 0 : 3)) % 6;
      q.px(x, y, lit ? c.sideD : c.side); q.px(x + 1, y, b === 5 ? c.sideD : lit ? c.sideL : c.side); q.px(x + 2, y, b === 5 ? c.sideD : lit ? c.side : c.sideD);
      if (b === 0) q.px(x + 1, y, c.sideL);
    }
    if (lit) for (let y = 0; y < 16; y++) q.px(x + 3, y, mix(q.get(x + 3, y)!, c.sideD, 0.55));
  };
  if (left) wall(0, true);
  if (right) wall(13, false);
  if (last) { q.rect(left ? 3 : 0, 15, 16 - (left ? 3 : 0) - (right ? 3 : 0), 1, c.sideD); if (left) { q.rect(0, 12, 4, 4, c.side); q.rect(0, 12, 4, 1, c.sideL); q.rect(0, 13, 1, 3, c.sideL); q.rect(0, 15, 4, 1, c.sideD); q.px(3, 13, c.sideD); q.px(3, 14, c.sideD); } if (right) { q.rect(12, 12, 4, 4, c.side); q.rect(12, 12, 4, 1, c.sideL); q.rect(15, 13, 1, 3, c.sideD); q.rect(12, 15, 4, 1, c.sideD); } }
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, q.get(x, y));
}

// ================================================================ fences
const FENCE = /^(fence|gate_open)$/;
/** What a rail can be nailed to or run into beside the fence. */
const HOLD = /^(roof_|wall_|window_|door_|bush|berry_bush|tree|pine|snow_pine|cliff|stone_wall|ruin_wall|beans|snow_bush)|_\d\d$/;
function paintFence(p: Pix, m: number, broken: boolean): void {
  const l = m & 1, r = m & 2, u = m & 4, d = m & 8;
  const rail = (x: number, y: number, w: number): void => { p.rect(x, y, w, 2, W); p.rect(x, y, w, 1, WL); };
  if (l) { rail(0, 6, 7); rail(0, 10, 7); }
  if (r && !broken) { rail(9, 6, 7); rail(9, 10, 7); }
  if (broken) {
    // the upper rail holds on one nail, the lower one lies in the grass
    if (r) { rail(9, 6, 7); p.line(9, 11, 15, 14, W); p.line(9, 10, 15, 13, WL); }
    else { p.line(1, 14, 6, 13, W); p.line(1, 13, 6, 12, WL); p.line(10, 6, 14, 12, W); p.line(9, 6, 13, 12, WL); }
  }
  // the post: cap, lit and shaded side
  p.rect(6, 3, 4, 12, WD); p.rect(6, 3, 1, 12, W); p.rect(9, 3, 1, 12, WDD); p.rect(6, 2, 4, 1, WL); p.rect(7, 1, 2, 1, WL); p.rect(6, 14, 4, 1, WDD);
  p.px(7, 6, WDD); p.px(8, 10, WDD);
  // going away from us the rails lie one behind the other: a narrow bar, the posts thicker and higher than it
  if (d) { p.rect(5, 8, 6, 8, null); p.rect(7, 8, 2, 8, WD); p.rect(7, 8, 1, 8, WL); p.rect(7, 8, 2, 1, WDD); if (l) rail(0, 10, 6); if (r) rail(10, 10, 6); }
  if (u) { p.rect(7, 0, 2, 1, WD); p.px(7, 0, W); }
  if (d || u) { p.rect(6, 1, 4, d ? 7 : 13, WD); p.rect(6, 1, 1, d ? 7 : 13, W); p.rect(9, 1, 1, d ? 7 : 13, WDD); p.rect(6, 0, 4, 2, WL); p.rect(6, 0, 3, 1, '#ecd0a0'); p.px(7, 5, WDD); }
  p.outline();
  // no outline across a rail that goes on in the next cell
  if (d) for (const x of [7, 8]) p.px(x, 15, x === 7 ? WL : WD);
  cast(p, d || u ? (u ? 0 : 6) : 12, d || u ? 1 : 2);
}
/** A door nailed shut: two boards across it. */
function paintBoarded(p: Pix): void {
  p.fill('#8a5a38');
  for (let y = 0; y < 16; y += 4) { p.rect(0, y, 16, 1, '#a8743f'); p.rect(0, y + 3, 16, 1, '#5a3a26'); }
  p.rect(0, 0, 16, 2, '#4a3024'); p.rect(0, 0, 1, 16, K); p.rect(0, 15, 16, 1, K);
  p.rect(2, 2, 12, 14, WDD); p.rect(2, 2, 12, 1, WL); p.rect(2, 2, 1, 14, W); p.rect(13, 3, 1, 13, WK); p.rect(4, 4, 8, 12, '#5f4a3a'); for (const x of [6, 9]) p.rect(x, 4, 1, 12, '#3f3028'); p.rect(4, 4, 8, 1, '#2f2420');
  const board = (y0: number, y1: number): void => { for (let x = 1; x < 15; x++) { const y = Math.round(y0 + ((y1 - y0) * (x - 1)) / 13); p.px(x, y, '#d9b684'); p.px(x, y + 1, W); p.px(x, y + 2, W); p.px(x, y + 3, '#3a2a20'); } p.px(2, y0 + 1, K); p.px(13, y1 + 1, K); };
  board(4, 11); board(11, 4);
}
join('fence', () => {
  if (/^(roof_|wall_|window_)/.test(obj(0, -1))) return piece('fence~door', paintBoarded);
  const f = (dx: number, dy: number): boolean => FENCE.test(obj(dx, dy));
  let v = (f(0, -1) ? 4 : 0) | (f(0, 1) ? 8 : 0);
  if (v && !f(-1, 0) && !f(1, 0)) for (const [dy, bit] of [[-1, 4], [1, 8]] as const) if (HOLD.test(obj(0, dy))) v |= bit;
  let m = v | (f(-1, 0) ? 1 : 0) | (f(1, 0) ? 2 : 0);
  // a run ends at a house or in a hedge if there is one
  if (!v || m & 3) { if (HOLD.test(obj(-1, 0)) && (!v || !(m & 2))) m |= 1; if (HOLD.test(obj(1, 0)) && (!v || !(m & 1))) m |= 2; }
  const broken = m === 0;
  return piece(`fence~${m}${broken ? 'b' : ''}`, (p) => paintFence(p, m, broken));
});

// ================================================================ mooring posts and what is tied to them
const BOAT_L = /^boat_l$/, BOAT_R = /^boat_r$/, HANGS = /^(laundry_line|banner_town|kite_string|awning_)/;
const rope = (p: Pix, x0: number, y0: number, x1: number, y1: number, sag: number): void => {
  const n = Math.abs(x1 - x0);
  for (let i = 0; i <= n; i++) { const t = i / n, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag); p.px(x, y, '#e6d5a1'); p.px(x, y + 1, '#8f7a56'); }
};
join('dock_post', () => {
  const post = (dx: number): boolean => /^(dock_post|rope_slack|rope_torn)$/.test(obj(dx, 0)), o = fore(0, 0);
  if (HANGS.test(o) || HANGS.test(fore(-1, 0)) || HANGS.test(fore(1, 0)) || HANGS.test(fore(0, -1))) {
    // a slim pole, taller than what hangs on it; under a cloth it stands at the outer corner
    const e = /^awning_/.test(o) ? (/^awning_/.test(fore(-1, 0)) ? (/^awning_/.test(fore(1, 0)) ? 1 : 2) : 0) : fore(1, 0) === 'kite_string' ? 2 : 1;
    const tie = o === 'laundry_line' ? 0 : (fore(-1, 0) === 'laundry_line' ? 1 : 0) | (fore(1, 0) === 'laundry_line' ? 2 : 0);
    return piece(`post~pole${e}${tie}`, (p) => { const x = [1, 7, 13][e]!; p.rect(x, 1, 2, 14, WD); p.rect(x, 1, 1, 14, WL); p.px(x + 1, 3, WDD); p.rect(x, 0, 2, 1, WL); p.outline(); p.rect(x - 1, 14, 4, 1, WDD); cast(p, 13); if (tie & 1) p.rect(0, 2, x + 1, 1, '#f1e4b8'); if (tie & 2) p.rect(x, 2, 16 - x, 1, '#f1e4b8'); });
  }
  const g = ground(0, 0), wet = WET.test(g) || g === 'lava', deck = DECK.test(g);
  const m = (post(-1) ? 1 : 0) | (post(1) ? 2 : 0) | (BOAT_R.test(obj(-1, 0)) ? 4 : 0) | (BOAT_L.test(obj(1, 0)) ? 8 : 0), look = Math.floor(spot(51) * 3);
  // on land without anything tied to it, it is only a stake
  const kind = wet || deck || m || /cobble|stone/.test(g) ? 'p' : 's';
  return piece(`post~${kind}${m}${look}`, (p) => {
    if (kind === 's') {
      const t = look === 1 ? 1 : 0;
      p.rect(6, 7 + t, 4, 7 - t, WD); p.rect(6, 7 + t, 1, 7 - t, WL); p.rect(9, 7 + t, 1, 7 - t, WDD); p.rect(6, 6 + t, 4, 1, '#e0bd8c'); p.px(8, 6 + t, W); p.px(7, 10, WDD); p.px(8, 12, WDD);
      p.outline(); p.px(5, 14, '#6b5a45'); p.px(10, 14, '#6b5a45'); cast(p, 12);
      return;
    }
    const y0 = 2 + (look === 2 ? 1 : 0), c = '#80664a', cl = '#ad9068', cd = '#4f3e2e';
    p.rect(6, y0, 4, 15 - y0, c); p.rect(6, y0, 1, 15 - y0, cl); p.rect(9, y0, 1, 15 - y0, cd); p.rect(7, y0 + 7, 1, 3, cd);
    p.rect(6, y0 - 1, 4, 2, '#c4a880'); p.rect(7, y0 - 1, 2, 1, '#dcc6a0'); p.px(8, y0, '#94795a');
    // two turns of rope with the wood between them
    for (const y of [y0 + 3, y0 + 5]) { p.rect(5, y, 6, 1, '#d2bb84'); p.px(6, y, '#ece0b4'); p.px(9, y, '#a08a5e'); p.px(10, y, '#8f7a52'); }
    p.outline();
    if (m & 5) rope(p, 5, y0 + 4, 0, 7, m & 1 ? 0.9 : 1.4);
    if (m & 10) rope(p, 10, y0 + 4, 15, 7, m & 2 ? 0.9 : 1.4);
    if (!wet) cast(p, 12);
  });
});
// (The line and what hangs on it move in the wind: stirring.ts lays them over the map.)
join('laundry_line', () => piece('line~still', () => {}));

// ================================================================ rails, and the wagons on them
const TRACK = /^minecart_track_/;
const RAIL = '#9a96a8', RAILL = '#dcd8e6', RAILD = '#3d3a48', TIE = '#7a5a3a', TIEL = '#9a7650', TIED = '#4a3424';
const turned = (p: Pix, paint: (q: Pix) => void): void => { const q = new Pix(16, 16); paint(q); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = q.get(y, x); if (c != null) p.px(x, y, c); } };
/** A straight piece, running left to right. Ends: '' it goes on, b a buffer, r the rails are torn off. */
function paintTrack(p: Pix, a: string, b: string, over: boolean): void {
  const x0 = a === 'r' ? 7 : 0, x1 = b === 'r' ? 9 : 16;
  if (over) { p.rect(0, 5, 16, 2, '#3a2a22'); p.rect(0, 11, 16, 3, '#3a2a22'); p.rect(0, 11, 16, 1, WDD); for (const x of [3, 12]) p.rect(x, 14, 2, 2, '#2c211c'); } // beams of a trestle
  for (const x of [1, 6, 11]) if (x + 1 >= x0 && x + 2 <= x1) { p.rect(x, 2, 3, 12, TIE); p.rect(x, 2, 3, 1, TIEL); p.rect(x + 2, 3, 1, 11, TIED); if (!over) p.rect(x + 1, 14, 3, 1, SH); }
  for (const y of [3, 10]) { p.rect(x0, y, x1 - x0, 1, RAILL); p.rect(x0, y + 1, x1 - x0, 1, RAIL); p.rect(x0, y + 2, x1 - x0, 1, RAILD); }
  const torn = (l: boolean): void => {
    const e = (i: number): number => (l ? 7 - i : 8 + i);
    // one rail bends up, the other hangs down; a tie lies askew
    for (const [i, dy] of [[1, 0], [2, 1], [3, 1], [4, 2]] as const) { p.px(e(i), 3 - dy, RAILL); p.px(e(i), 4 - dy, RAIL); }
    for (const [i, dy] of [[1, 0], [2, 1], [3, 2]] as const) { p.px(e(i), 10 + dy, RAILL); p.px(e(i), 11 + dy, RAIL); p.px(e(i), 12 + dy, RAILD); }
    p.line(e(3), 7, e(6), 13, TIE); p.line(e(4), 7, e(7), 13, TIED);
  };
  if (a === 'r') torn(true);
  if (b === 'r') torn(false);
  const stop = (l: boolean): void => {
    // two short posts and a beam across, with iron on the side that is hit
    const x = l ? 2 : 10;
    p.rect(l ? 0 : 0, 0, 0, 0, null);
    if (l) p.rect(0, 0, 2, 16, null); else p.rect(14, 0, 2, 16, null);
    p.rect(x, 1, 4, 12, WD); p.rect(x, 1, 4, 1, WL); p.rect(l ? x : x + 3, 2, 1, 11, l ? W : WDD); p.rect(l ? x + 3 : x, 2, 1, 11, l ? RAILD : RAILL); p.rect(x, 13, 4, 2, WDD); p.px(x + 1, 4, K); p.px(x + 2, 11, K); p.rect(x + 1, 6, 2, 3, RED); p.rect(x + 1, 6, 2, 1, '#e0735a');
    for (let y = 0; y < 16; y++) for (const xx of [x - 1, x + 4]) if (y >= 1 && y < 15) p.px(xx, y, K);
    p.rect(x, 0, 4, 1, K); p.rect(x, 15, 4, 1, K);
  };
  if (a === 'b') stop(true);
  if (b === 'b') stop(false);
}
/** How a track ends towards (dx, dy). */
function trackEnd(dx: number, dy: number): string {
  const o = at('objects', dx, dy), g = ground(dx, dy);
  if (o === undefined || TRACK.test(o ?? '') || o === 'cart') return '';
  if (/^(pit|void|water|shallows|current)$/.test(g)) return 'r';
  if (o) return /^(door|cave|stairs|cliff_stairs|wall_)/.test(o) || inMass(M, X + dx, Y + dy) ? '' : 'b';
  // (what fell away took the rails of this end along)
  for (let k = 1; k < 4; k++) if (ground(-dx * k, -dy * k) === 'pit') return 'r';
  return spot(61) < 0.35 ? 'r' : 'b';
}
join('minecart_track_h minecart_track_v', (id) => {
  const v = id.endsWith('v'), a = v ? trackEnd(0, -1) : trackEnd(-1, 0), b = v ? trackEnd(0, 1) : trackEnd(1, 0), over = /^(pit|void)$/.test(ground(0, 0));
  if (!a && !b && !over) return id;
  return piece(`${id}~${a || '-'}${b || '-'}${over ? 'o' : ''}`, (p) => (v ? turned(p, (q) => paintTrack(q, a, b, over)) : paintTrack(p, a, b, over)));
});
const IRON = '#6b6876', IRONL = '#a8a5b4', IRONK = '#3d3a48', ORE = '#4a4550', OREL = '#7a7482';
/** A tub of ore, side on (`v` false) or seen along the track. */
function paintTub(p: Pix, v: boolean): void {
  const q = new Pix(16, 16);
  if (!v) {
    q.rect(2, 11, 12, 1, IRONK); 
    q.rect(2, 5, 12, 6, IRON); q.rect(1, 4, 14, 1, IRONL); q.rect(1, 5, 14, 1, IRONK); q.rect(2, 6, 1, 5, IRONL); q.rect(13, 6, 1, 5, '#4f4c5a'); q.rect(2, 10, 12, 1, '#4f4c5a'); for (const x of [5, 10]) { q.rect(x, 6, 1, 5, '#4f4c5a'); q.px(x, 7, IRONL); }
  } else {
    q.rect(3, 12, 2, 3, IRONK); q.rect(11, 12, 2, 3, IRONK);
    q.poly([2, 5, 14, 5, 13, 13, 3, 13], IRON); q.rect(2, 5, 12, 1, IRONL); q.rect(3, 6, 1, 6, IRONL); q.rect(11, 6, 2, 7, '#4f4c5a'); q.rect(4, 12, 8, 1, IRONK); q.rect(6, 9, 4, 2, IRONK); q.px(6, 9, IRONL);
  }
  const y0 = v ? 5 : 4;
  for (let x = 3; x < 13; x++) { const h = [1, 2, 3, 3, 2, 3, 3, 3, 2, 1][x - 3]!; q.rect(x, y0 - h, 1, h, ORE); q.px(x, y0 - h, x < 9 ? OREL : ORE); }
  q.px(6, y0 - 2, GOLD); q.px(10, y0 - 2, GOLD); q.px(11, y0 - 1, '#312d38'); q.px(7, y0 - 1, '#312d38');
  q.outline();
  // two flanged wheels, small and round, standing on the near rail
  if (!v) for (const x of [3, 10]) { q.rect(x, 11, 3, 1, K); q.rect(x, 12, 3, 2, IRON); q.px(x, 12, IRONL); q.px(x + 1, 12, K); q.px(x + 2, 13, IRONK); q.rect(x, 14, 3, 1, K); q.rect(x - 1, 12, 1, 2, K); q.rect(x + 3, 12, 1, 2, K); }
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = q.get(x, y); if (c != null) p.px(x, y, c); }
}
const LOADS: readonly ((p: Pix) => void)[] = [
  (p) => { p.ell(5, 4.4, 3.6, 2.4, '#d2b25e'); p.ell(9.5, 3.8, 3.8, 2.8, '#d2b25e'); p.rect(5, 2, 5, 1, '#ecd68a'); p.px(3, 3, '#ecd68a'); p.px(8, 4, '#a8843c'); p.px(5, 5, '#a8843c'); p.px(11, 4, '#a8843c'); p.px(12, 5, '#a8843c'); }, // hay
  (p) => { p.poly([2, 6, 3, 2, 6, 1, 11, 1, 13, 3, 14, 6], '#c9bca1'); p.rect(4, 2, 7, 1, '#ece2c8'); p.line(6, 2, 5, 5, '#99907c'); p.line(10, 2, 11, 5, '#99907c'); p.rect(2, 4, 12, 1, '#8f6a42'); }, // under a cloth
  (p) => { for (const [x, c] of [[2, '#8f6a42'], [6, '#a57a52'], [10, '#8f6a42']] as const) { p.rect(x, 2, 4, 4, c); p.rect(x, 2, 4, 1, WL); p.rect(x, 4, 4, 1, '#5e5c6a'); } }, // barrels
];
function paintCart(p: Pix, look: number): void {
  const load = LOADS[look % 3]!;
  // a flat bed with a rail along it, the load on top
  const q = new Pix(16, 16); load(q);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = q.get(x, y); if (c != null && x > 1 && x < 13) p.px(x - 1, y, c); }
  p.rect(1, 5, 11, 1, WL); p.rect(1, 6, 11, 2, W); p.rect(1, 8, 11, 1, WDD); for (const x of [1, 6, 11]) { p.rect(x, 4, 1, 4, WL); p.px(x + (x < 11 ? 1 : 0), 7, WD); }
  // the shaft comes down to the ground in front
  p.line(12, 8, 15, 12, W); p.line(12, 7, 15, 11, WL);
  p.outline();
  // two wheels, standing clear of the bed
  for (const x0 of [0, 8]) p.stamp(['..kkk..', '.kllbk.', 'klkbkbk', 'klbhbdk', 'kbkbkdk', '.kbddk.', '..kkk..'], { k: K, l: WL, b: '#a57a4c', d: WD, h: '#e6dfd0' }, x0, 9, false);
  cast(p, 12);
  if (look >= 3) p.mirror();
}
join('cart', () => {
  const t = (dx: number, dy: number, d: string): boolean => obj(dx, dy) === `minecart_track_${d}`;
  const bendy = (dx: number, dy: number, d: string): boolean => /^minecart_track_[ns][ew]$/.test(obj(dx, dy)) && obj(dx, dy).slice(-2).includes(d);
  if (t(0, -1, 'v') || t(0, 1, 'v') || bendy(0, 1, 'n') || bendy(0, -1, 's')) {
    const a = trackEnd(0, -1), b = trackEnd(0, 1);
    return piece(`cart~v${a}${b}`, (p) => { turned(p, (q) => paintTrack(q, a, b, false)); paintTub(p, true); });
  }
  if (t(-1, 0, 'h') || t(1, 0, 'h') || bendy(1, 0, 'w') || bendy(-1, 0, 'e')) {
    const a = trackEnd(-1, 0), b = trackEnd(1, 0);
    return piece(`cart~h${a}${b}`, (p) => { paintTrack(p, a, b, false); paintTub(p, false); });
  }
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (TRACK.test(obj(i, j))) {
    // off the rails: tipped over, the ore spilt
    const f = spot(62) < 0.5;
    return piece(`cart~over${f ? 1 : 0}`, (p) => {
      p.poly([3, 14, 1, 7, 9, 3, 14, 9, 13, 14], IRON); p.poly([1, 7, 9, 3, 11, 5, 3, 10], '#3a3643'); p.line(1, 7, 9, 3, IRONL); p.line(2, 8, 3, 13, IRONL); p.rect(4, 13, 9, 1, IRONK);
      for (const [x, y] of [[13, 5], [14.5, 10.5]] as const) { p.ell(x, y, 1.9, 1.9, IRONK); p.px(x, y, IRONL); }
      p.outline();
      for (const [x, y] of [[0, 12], [2, 14], [5, 14], [0, 15]] as const) { p.rect(x, y, 2, 2, ORE); p.px(x, y, OREL); } p.px(3, 13, GOLD);
      if (f) p.mirror(); cast(p, 13);
    });
  }
  // farm and market carts turn different ways and carry different things
  const look = Math.floor(spot(63) * 6);
  return piece(`cart~${look}`, (p) => paintCart(p, look));
});

// ================================================================ ruts
/** Ruts run out into the snow or the ground where the next cell has none. */
join('rut_v rut_h ruts', (id) => {
  const v = id !== 'rut_h', is = (dx: number, dy: number): boolean => { const o = at('objects', dx, dy); return o === undefined || /^(rut_|ruts$|wreckedsledge|spilled)/.test(o ?? '') || (id === 'rut_v' && o === 'ledge_s'); };
  const a = v ? is(0, -1) : is(-1, 0), b = v ? is(0, 1) : is(1, 0);
  if (a && b) return id;
  return piece(`${id}~${a ? 1 : 0}${b ? 1 : 0}`, (p) => {
    T[id]!(p, 0, 0);
    // (wheel ruts of a sand road grow fainter until the sand has them)
    if (id === 'ruts') { p.map((_x, y, c) => { const d = Math.min(a ? 99 : y, b ? 99 : 15 - y); return d < 14 ? (c.startsWith('#7') || c.startsWith('#a5') ? (d < 6 ? null : c) : mix(GROUND_BASE.dirt_path!, c, Math.max(0, d - 1) / 14)) : undefined; }); return; }
    // the runners grow paler and narrower until the snow lies whole again, one of them a little sooner than the other
    p.map((x, y, c) => {
      const k = v ? y : x, q = v ? x : y, late = q > 8 ? 3 : 0, d = Math.min(a ? 99 : k, b ? 99 : 15 - k) - late;
      if (d > 14) return undefined;
      if (d < 1 || (q > 6 && q < 9 && d < 9) || (d < 5 && c !== '#9fd0e6' && c !== '#5f8bb0') || (d < 3 && c !== '#9fd0e6')) return null;
      return mix(c, '#e6f1f2', Math.min(0.86, (15 - d) / 15));
    });
  });
});

// ================================================================ walls of field stone, with ivy or without
const STONE = /^(stone_wall|ruin_wall|ruin_window|arch_top|vine_wall|hare|sluice_(spout|gear)|wheel_[01]0)$/;
join('stone_wall ruin_wall vine_wall', (id) => {
  if (id === 'vine_wall' && inMass(M, X, Y)) return id; // only leaves over the rock (see the renderer)
  const w = (dx: number, dy: number): boolean => STONE.test(obj(dx, dy)) && !(obj(dx, dy) === 'vine_wall' && inMass(M, X + dx, Y + dy));
  const m = (w(-1, 0) ? 1 : 0) | (w(1, 0) ? 2 : 0) | (w(0, -1) ? 4 : 0) | (w(0, 1) ? 8 : 0), wild = /^(grass|plains|tallgrass|moss|marsh|dirt_path|sand|snow|veil)/.test(ground(0, 0));
  const end = (d: number): WallEnd => {
    if (m & (d < 0 ? 1 : 2)) return 'on';
    const o = at('objects', d, 0);
    // it runs into rock, a grating, a house, and off the map
    if (o === undefined || inMass(M, X + d, Y) || /^(wall_|roof_|window_|gate)/.test(o ?? '')) return m & 8 ? 'end' : 'on';
    // a run of two and more that stops in open country has come down there
    if (!wild || o || m & 12 || !(m & 3)) return 'end';
    // at one of its two ends only
    let x0 = 0;
    while (w(x0 - 1, 0) && x0 > -20) x0--;
    const side = spot(71, x0);
    return (d < 0 ? side < 0.42 : side > 0.58) ? 'down' : 'end';
  };
  const west = end(-1), east = end(1), ruin = id === 'ruin_wall', cw = !!(m & 8 && m & 1 && !w(-1, 1)), ce = !!(m & 8 && m & 2 && !w(1, 1)), look = Math.floor(spot(72) * 3);
  return piece(`wall~${id[0]}${m}${west}${east}${cw ? 1 : 0}${ce ? 1 : 0}${look}`, (p) => {
    paintMasonry(p, { m, ruin, west, east, cornerW: cw, cornerE: ce, look });
    if (id !== 'vine_wall') return;
    const q = new Pix(16, 16);
    T.vine_wall!(q, 0, OVER_ROCK | (look & 1));
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (p.get(x, y) != null && q.get(x, y) != null) p.px(x, y, q.get(x, y));
  });
});
// ================================================================ roofs, chimneys, awnings, window boxes
/** Every house has a roof of its own: only the same roof goes on, and a chimney belongs to the roof it stands in. */
function roofMask(id: string): number {
  const is = (dx: number, dy: number): boolean => { const o = obj(dx, dy); return o === id || fore(dx, dy) === id || (o === 'chimney' && chimneyOf(dx, dy) === id); };
  return (is(-1, 0) ? 1 : 0) | (is(1, 0) ? 2 : 0) | (is(0, -1) ? 4 : 0) | (is(0, 1) ? 8 : 0);
}
function chimneyOf(dx: number, dy: number): string | null {
  for (const [i, j] of [[-1, 0], [1, 0], [0, 1], [0, -1]] as const) { const o = obj(dx + i, dy + j); if (o.startsWith('roof_') && ROOF_IDS.includes(o)) return o; }
  return null;
}
join(ROOF_IDS.join(' '), (id) => {
  const m = roofMask(id);
  // on a terrace things stand on every other cell at most
  const look = id === 'roof_sand' ? ((X + Y) & 1 || spot(81) < 0.35 ? 0 : 1 + ((X + 2 * Y) & 3)) : Math.floor(spot(81) * 8);
  return piece(`${id}~${m}l${look}`, (p) => paintRoof(p, id, m, look));
});
join('chimney', () => {
  const id = chimneyOf(0, 0), m = id ? roofMask(id) : 0, look = Math.floor(spot(81) * 8);
  return piece(`chimney~${id ?? ''}${m}l${look}`, (p, f) => paintChimney(p, id, m, look, f), 4);
});
join('awning_red awning_blue', (id) => {
  const c = id === 'awning_red' ? RED : '#4a6fa5', cd = id === 'awning_red' ? '#8f2f33' : '#2f456e';
  const goes = (d: number): boolean => /^awning_/.test(fore(d, 0)), wall = /^(wall_|window_)/.test(obj(0, 0)), held = (d: number): boolean => /^(wall_|dock_post)/.test(obj(d, 0)) || obj(0, 0) === 'dock_post';
  const m = (goes(-1) ? 1 : 0) | (goes(1) ? 2 : 0), poles = wall ? 0 : (m & 1 || held(-1) ? 0 : 1) | (m & 2 || held(1) ? 0 : 2), look = Math.floor(spot(83) * 3);
  return piece(`awn~${id[7]}${m}${wall ? 'w' : ''}${poles}${look}`, (p) => {
    if (wall) {
      // under it the shutter is up: a dark opening, a counter with goods in the shade
      const x0 = m & 1 ? 0 : 1, x1 = m & 2 ? 16 : 15;
      p.rect(x0, 8, x1 - x0, 6, '#231c26'); p.rect(x0, 13, x1 - x0, 2, W); p.rect(x0, 13, x1 - x0, 1, WL); p.rect(x0, 15, x1 - x0, 1, WDD);
      if (!(m & 1)) p.rect(1, 8, 1, 6, WD);
      if (!(m & 2)) p.rect(14, 8, 1, 6, WDD);
      const g = [['#c98a3a', '#8f4a3a', '#7f9450'], ['#7f9450', '#a8926a', '#4a6f8f'], ['#a8926a', '#c4693e', '#c98a3a']][look]!;
      g.forEach((k, i) => { const x = 3 + i * 4; p.rect(x, 11, 3, 2, k); p.px(x, 11, lighten(k, 0.3)); p.px(x + 1, 10, darken(k, 0.15)); });
    } else {
      p.rect(0, 11, 16, 2, SH); // its shade
      for (const [bit, x] of [[1, 1], [2, 13]] as const) if (poles & bit) { p.rect(x - 1, 3, 4, 13, K); p.rect(x, 3, 2, 12, WD); p.rect(x, 3, 1, 12, WL); }
    }
    for (let x = 0; x < 16; x++) {
      const on = x % 8 < 4, k = on ? c : CREAM, mid = x % 4 === 1 || x % 4 === 2;
      p.rect(x, 1, 1, 8, k); p.px(x, 1, lighten(k, 0.35)); p.px(x, 2, lighten(k, 0.15)); p.rect(x, 7, 1, 1, darken(k, 0.16)); p.px(x, 8, darken(k, 0.28));
      p.px(x, 9, on ? cd : '#cdbf9c'); p.px(x, 10, mid ? (on ? cd : '#cdbf9c') : K); if (mid) p.px(x, 11, K);
    }
    p.rect(0, 0, 16, 1, WDD);
    if (!(m & 1)) { p.rect(0, 0, 1, 10, K); p.px(1, 1, lighten(c, 0.5)); }
    if (!(m & 2)) { p.rect(15, 0, 1, 10, K); for (let y = 1; y < 9; y++) p.px(14, y, darken(p.get(14, y) ?? c, 0.18)); }
  });
});
/** The box under a narrow window beside the corner of the house is as narrow as the window. */
const box = T.flower_box!;
join('flower_box', (id) => {
  if (!/^window_(wood|stone)$/.test(obj(0, 0))) return id;
  const w = (d: number): boolean => /^(wall_|window_|door_)/.test(obj(d, 0)), s = !w(1) && w(-1) ? -1 : !w(-1) && w(1) ? 1 : 0;
  if (!s || /wall_(sand|ember|leaf|reed)/.test(obj(-1, 0) + obj(1, 0))) return id;
  return piece(`flower_box~${s}`, (p) => { const q = new Pix(16, 16); box(q, 0); narrow(p, q, [1, 2, 3, 4, 6, 7, 9, 10, 12, 13, 14], s); });
});
