// The sickness as pixels: one screen at a time, in the pixels of the map, so
// that no line breaks at a tile or a screen. Numbers in, numbers out: no DOM.

import { hash } from '../art/draw';
import { flora } from './flora';
import { isShut, LIE } from './land';
import { STEP, type Net } from './net';
import { grain, ink, noise, SH, SN, SW } from './tone';
import { INK, strainOf, type Strain } from './strains';

const RIM = ink(INK.rim), DEEP = ink(INK.deep), BODY = ink(INK.body), BACK = ink(INK.back), SHINE = ink(INK.shine);
const VEIN = ink(INK.vein), VEIN2 = ink(INK.vein2), SHADE = ink('#150b1c', 110);
const DROWNED = ink('#24113f', 130), DROWNED2 = ink('#210d38', 200);
// Scum on water: a pale lip, two darks, a sheen that runs in rings.
const FILM = [ink('#8d6bb0', 190), ink('#2a2148', 214), ink('#2c1f46', 206), ink('#5d4180', 206), ink('#38285c', 214)] as const;

export interface Sheet {
  /** Under everything that stands / over walls, rock and trunks / over the crowns. Null: nothing there. */
  floor: Uint32Array; high: Uint32Array | null; crown: Uint32Array | null;
  /** By place in the beat: x, y, layer, how bright it may get (0 a vein in the floor, 1 a thin arm, 2 a thick one, 3 its soft side, 4 under water). */
  beat: Int16Array[];
  /** How far from the gateway each pixel is along the arms (the order in which it dies), and whose it is. */
  when: Uint16Array;
  whose: Uint8Array;
  /** Haze: 1 where it may lie. */
  air: Uint8Array | null;
  /** How sick the sickest place is, and all of it on average. */
  worst: number;
  mean: number;
  /** Which gateways have a part in it (bit n = gateway n). */
  has: number;
  /** Arms painted (0 = clean ground). */
  arms: number;
}
export const BEAT = 128;

// ---------------------------------------------------------------- one screen
interface Tones { soil: number; soil2: number; s: Strain; own: number; own2: number; keys: Record<string, number> }
const tones = new Map<string, Tones>();
/** The bruise is laid on thinner where the ground is dark already. */
function toneOf(who: number, dark: boolean): Tones {
  const key = `${who}${dark}`;
  let t = tones.get(key);
  if (!t) {
    const s = strainOf(who), k = dark ? 0.6 : 1, own = ink(s.own[0]), own2 = ink(s.own[1]);
    tones.set(key, (t = { s, soil: ink(dark ? '#6a3a86' : '#4f1a72', Math.round(s.soil[0] * k)), soil2: ink(dark ? '#4a2068' : '#371054', Math.round(s.soil[1] * k)), own, own2, keys: { k: RIM, d: DEEP, b: BODY, a: BACK, s: SHINE, e: ink(INK.ember), g: ink(INK.glow), p: ink(INK.spark), 1: own, 2: own2 } }));
  }
  return t;
}
const WATER = /^(water|shallows)$/;
const DARK_GROUND = /^(ash|obsidian|marsh|d03_floor|d07_floor|d06_floor|cave_floor|void|hollow)/;

/** Paint the screen whose upper left pixel is (x0, y0). `open`: gateways that are not shut (bit n = gateway n). */
export function* paintSheet(net: Net, open: number, x0: number, y0: number): Generator<void, Sheet> {
  const w = SW, h = SH, n = SN, { land, px, py, next, flow, sick, lie, dist, rise, who } = net, map = land.map, t = noise();
  const z = new Float32Array(n), way = new Float32Array(n), rad = new Float32Array(n), core = new Float32Array(n).fill(9), lift = new Uint8Array(n), ill = new Float32Array(n), whose = new Uint8Array(n);
  const cw = w / 16 + 4, ch = h / 16 + 4, bx0 = (x0 >> 4) - 2, by0 = (y0 >> 4) - 2;
  const kinds = new Uint8Array(cw * ch), tight = new Uint8Array(cw * ch);
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const u = i + bx0, v = j + by0; kinds[j * cw + i] = u < 0 || v < 0 || u >= map.width || v >= map.height ? LIE.never : land.lie[v * map.width + u]!; }
  // bit 1: something it must leave alone beside this cell; bit 2: it is that itself
  for (let j = 1; j < ch - 1; j++) for (let i = 1; i < cw - 1; i++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (isShut(kinds[(j + b) * cw + i + a]!)) tight[j * cw + i]! |= a || b ? 1 : 2;
  const cellOf = (x: number, y: number): number => (((y + y0) >> 4) - by0) * cw + ((x + x0) >> 4) - bx0;
  /** Room to the nearest cell it must not touch, up to 9 pixels. */
  const room = (x: number, y: number): number => {
    const q = cellOf(x, y), g = tight[q]!;
    if (g === 0) return 9;
    if (g & 2) return 0;
    let d = 9;
    const gx = ((x + x0) >> 4) * 16 - x0, gy = ((y + y0) >> 4) * 16 - y0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ((a || b) && isShut(kinds[q + b * cw + a]!)) d = Math.min(d, Math.hypot(a < 0 ? x - gx : a > 0 ? gx + 16 - x : 0, b < 0 ? y - gy : b > 0 ? gy + 16 - y : 0));
    return d;
  };
  const dab = (x: number, y: number, r0: number, d: number, s: number, up: number, o: number): void => {
    if (x < -5 || y < -5 || x >= w + 5 || y >= h + 5) return;
    // it thins out and stops short of what it must leave alone
    const r = Math.min(r0, room(x, y) * 0.6 - 0.9);
    if (r < 0.3) return;
    const rr = r * r, most = Math.max(rr, 0.504);
    const ax = Math.max(0, Math.floor(x - r)), bx = Math.min(w - 1, Math.ceil(x + r)), ay = Math.max(0, Math.floor(y - r)), by = Math.min(h - 1, Math.ceil(y + r));
    for (let j = ay; j <= by; j++) for (let i = ax; i <= bx; i++) {
      const u = i + 0.5 - x, v = j + 0.5 - y, qq = u * u + v * v, k = j * w + i;
      if (qq >= most) continue;
      const q = Math.sqrt(qq), e = Math.max(0.3, Math.sqrt(Math.max(0, rr - qq)));
      if (q < core[k]!) core[k] = q;
      if (e > z[k]!) { z[k] = e; way[k] = d; rad[k] = r; lift[k] = up; ill[k] = s; whose[k] = o; }
    }
  };
  const R = (k: number): number => {
    const f = Math.sqrt(Math.max(0, flow[k]! - 1)), s = strainOf(who[k]!);
    if (!rise[k]) return Math.min(1.7, 0.6 + f * 0.13);
    const r = Math.min(3.7, 0.75 + f * 0.36) * s.thick * (0.68 + 0.32 * sick[k]!);
    return s.knots > 0 && hash(k % net.w, (k / net.w) | 0, 75) < s.knots ? r + 1.1 : r;
  };
  let arms = 0, has = 0;
  const sprigs: number[] = [];
  const i0 = Math.max(1, Math.floor(x0 / STEP) - 3), i1 = Math.min(net.w - 2, Math.ceil((x0 + w) / STEP) + 3), j0 = Math.max(1, Math.floor(y0 / STEP) - 3), j1 = Math.min(net.h - 2, Math.ceil((y0 + h) / STEP) + 3);
  const draw = (j: number): void => {
    for (let i = i0; i <= i1; i++) {
      const k = j * net.w + i, q = next[k]!, o = who[k]!;
      if (flow[k]! <= 0 || q < 0 || !((open >> o) & 1)) continue;
      arms++; has |= 1 << o;
      // from the middle of the way that comes in, bent over the knot, to the middle of the way on
      const X = px[k]! - x0, Y = py[k]! - y0, ex = (X + px[q]! - x0) / 2, ey = (Y + py[q]! - y0) / 2, rk = R(k), r1 = (rk + R(q)) / 2, dk = dist[k]!, de = (dk + dist[q]!) / 2, s = sick[k]!, up = rise[k]!;
      const bend = (ax: number, ay: number, r0: number, d0: number): void => {
        const m = Math.max(3, Math.ceil(Math.hypot(ex - ax, ey - ay)));
        for (let g = 0; g <= m; g++) { const u = g / m, v = 1 - u; dab(v * v * ax + 2 * u * v * X + u * u * ex, v * v * ay + 2 * u * v * Y + u * u * ey, r0 + (r1 - r0) * u, d0 + (de - d0) * u, s, up, o); }
      };
      let any = false;
      if (net.kids[k]) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const c = k + b * net.w + a;
        if ((a || b) && next[c] === k && flow[c]! > 0) { any = true; bend((X + px[c]! - x0) / 2, (Y + py[c]! - y0) / 2, (rk + R(c)) / 2, (dk + dist[c]!) / 2); }
      }
      if (!any) bend(X, Y, 0.35, dk);
      const st = strainOf(o);
      if (up && rk > 1 && rk < 3.4 && st.sprigs.length > 0 && hash(i, j, 83) < st.sprig * (0.35 + s * 0.65) && lie[k] !== LIE.mouth) sprigs.push(X, Y, rk, i, j, o, dk);
    }
  };
  for (let j = j0; j <= j1; j++) { draw(j); if ((j - j0) & 1) yield; }
  // How far each point of the ground is from the nearest arm (the sicker the wider): two sweeps. With it goes the order of dying.
  const far = new Float32Array(n).fill(99), when = new Uint16Array(n);
  if (arms > 0) {
    const seeds = (): void => { for (let k = 0; k < n; k++) if (z[k]! > 0) { far[k] = (1 - ill[k]!) * 5 - rad[k]! * 0.6; when[k] = way[k]!; } };
    seeds();
    const least = (k: number, q: number, by: number): void => { const v = far[q]! + by; if (v < far[k]!) { far[k] = v; when[k] = when[q]!; whose[k] = whose[q]!; } };
    const down = (y: number): void => { for (let x = 0; x < w; x++) { const k = y * w + x; if (x > 0) least(k, k - 1, 1); if (y > 0) { least(k, k - w, 1); if (x > 0) least(k, k - w - 1, 1.41); if (x < w - 1) least(k, k - w + 1, 1.41); } } };
    const back = (y: number): void => { for (let x = w - 1; x >= 0; x--) { const k = y * w + x; if (x < w - 1) least(k, k + 1, 1); if (y < h - 1) { least(k, k + w, 1); if (x < w - 1) least(k, k + w + 1, 1.41); if (x > 0) least(k, k + w - 1, 1.41); } } };
    for (let y = 0; y < h; y++) { down(y); if (y % 36 === 35) yield; }
    for (let y = h - 1; y >= 0; y--) { back(y); if (y % 36 === 0) yield; }
  }

  const floor = new Uint32Array(n), high = new Uint32Array(n), crown = new Uint32Array(n);
  const spots: number[][] = Array.from({ length: BEAT }, () => []);
  const zz = (k: number): number => (lift[k] ? z[k]! : 0);
  // By cell: how sick, whether the ground is dark.
  const at = (u: number, v: number): number => (u < 0 || v < 0 || u >= map.width || v >= map.height ? 0 : (open >> net.whose[v * map.width + u]!) & 1 ? net.ill[v * map.width + u]! : 0);
  /** The same between the middles of the cells. */
  const illAt = (X: number, Y: number): number => { const a = (X + 8) / 16 - 1, b = (Y + 8) / 16 - 1, i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  let highs = 0, worst = 0, sum = 0;
  const cell = (cx: number, cy: number): void => {
      const tx = (x0 >> 4) + cx, ty = (y0 >> 4) + cy, kind = kinds[(cy + 2) * cw + cx + 2]!, own = at(tx, ty);
      worst = Math.max(worst, own); sum += own;
      if (own > 0) has |= 1 << net.whose[ty * map.width + tx]!;
      if (isShut(kind)) return;
      const g = map.layers.ground[ty * map.width + tx]!, dark = DARK_GROUND.test(g ? (map.palette[g - 1] ?? '') : 'void'), near = tight[(cy + 2) * cw + cx + 2]! !== 0;
      const wall = kind === LIE.climb || kind === LIE.mouth, wet = kind === LIE.wet;
      const wetCell = own > 0.12 && (wet || (kind === LIE.climb && land.wild && WATER.test(g ? (map.palette[g - 1] ?? '') : ''))); // (and behind a front that stands in the water)
      // The shore keeps its line of foam: sides and corners of this cell where dry land begins.
      const dry: number[] = [];
      if (wetCell) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const X = tx + a, Y = ty + b, q = X < 0 || Y < 0 || X >= map.width || Y >= map.height ? 0 : map.layers.ground[Y * map.width + X]!;
        if (q && !WATER.test(map.palette[q - 1] ?? '')) dry.push(a, b);
      }
      const shore = (x: number, y: number): number => {
        let d = 9;
        for (let i = 0; i < dry.length; i += 2) { const a = dry[i]!, b = dry[i + 1]!; d = Math.min(d, Math.hypot(a < 0 ? x - cx * 16 + 1 : a > 0 ? cx * 16 + 16 - x : 0, b < 0 ? y - cy * 16 + 1 : b > 0 ? cy * 16 + 16 - y : 0)); }
        return d;
      };
      for (let y = cy * 16; y < cy * 16 + 16; y++) for (let x = cx * 16; x < cx * 16 + 16; x++) {
        const k = y * w + x, v = z[k]!, X = x + x0, Y = y + y0;
        if (wetCell) {
          const f = illAt(X, Y) * 1.12 - 0.5 + (grain(t.n16, X, Y) - 0.5) * 0.9 + (grain(t.n8, X, Y) - 0.5) * 0.5;
          if (f > 0 && (dry.length === 0 || shore(x, y) > 3.2 + grain(t.n4, X + 3, Y) * 2.6) && (!near || room(x, y) > 1.5 + Math.max(0, grain(t.n8, X + 11, Y + 5) - 0.25) * 13)) { // (torn round what it must leave free, not cut square)
            const q = grain(t.n16, X + 31, Y + 9) * 0.65 + grain(t.n8, X, Y) * 0.35, ring = Math.abs(((q * 7 + f * 1.4) % 1) - 0.5);
            floor[k] = f < 0.045 ? FILM[0] : f < 0.11 ? FILM[1] : ring < 0.055 ? FILM[3] : ring < 0.1 ? FILM[4] : FILM[2];
          }
        }
        if (v === 0 && far[k]! > 10.9) continue;
        // (the way in stays open; its fingers just reach round the frame)
        let gap = false;
        for (const [mx, my] of net.mouths) { const a = Math.abs(X + 0.5 - mx), b = my - 14 - Y; if (a < 12 && Y < my + 16 && b < 12 && a * a + (b > 0 ? b * b * 1.2 : 0) < (9.4 - grain(t.n4, X * 2, Y * 2) * 2.6) ** 2) gap = true; }
        if (gap) continue;
        const o = toneOf(whose[k]!, dark), touch = o.s.touch, to = wall ? high : floor;
        if (wet) { if (v > 0 && (rad[k]! < 1.3 || core[k]! < rad[k]! * 0.75)) floor[k] = v > 1.2 ? DROWNED2 : DROWNED; }
        else if (v > 0 && lift[k]) {
          const le = x > 0 ? zz(k - 1) : v, ri = x < w - 1 ? zz(k + 1) : v, ab = y > 0 ? zz(k - w) : v, be = y < h - 1 ? zz(k + w) : v;
          const lx = le - ri, ly = ab - be, li = -(lx + ly * 1.3), r = rad[k]!, low = !ri || !be, one = grain(t.one, X >> 1, Y >> 1);
          let c = r < 1 ? (low && r > 0.8 ? DEEP : BODY) : low || li < -1.1 ? DEEP : li > 0.45 ? BACK : BODY;
          if (r > 1.7) {
            if (li > 1.35 && one < 0.55) c = SHINE;
            // rings, like something that has been swallowing
            else if (c === BODY && (way[k]! + core[k]! * 0.8) % 11 < 1.2) c = DEEP;
          }
          if (touch === 'rime') { if (ly < 0 && !ab && one < 0.72) c = one < 0.5 ? o.own : o.own2; }
          else if (touch === 'glass') { if (c === SHINE && (X + Y) % 5 < 2) c = o.own; else if (c === BODY && r > 1.4 && Math.abs(grain(t.n4, X, Y) - 0.5) < 0.035) c = o.own2; }
          // (bark: furrows along the arm)
          else if (touch === 'moss') { if (r > 1.5 && c === BODY && Math.abs(core[k]! - r * 0.42) < 0.42 && grain(t.n8, X * 2, Y * 2) < 0.55) c = DEEP; else if (c === BACK && !ab && grain(t.n4, X, Y) > 0.72) c = o.own2; }
          else if (touch === 'slime') { if (c === SHINE) c = o.own; else if (low && r > 1.4 && one < 0.4) c = o.own2; }
          else if (touch === 'dry') { if (c === SHINE || (c === BACK && one < 0.3)) c = o.own; else if (c === BODY && (way[k]! | 0) % 7 === 0) c = o.own2; }
          else if (touch === 'bloat') { if (r > 2.6 && c === SHINE) c = o.own; else if (r > 2.4 && c === BACK && one < 0.18) c = o.own2; }
          to[k] = c;
        } else if (v > 0) to[k] = rad[k]! > 1.1 && core[k]! < 0.9 ? VEIN2 : VEIN;
        else {
          const up = y > 0 ? zz(k - w) : 0;
          if (up > 0.8 || (x > 0 && zz(k - 1) > 0.8) || (x < w - 1 && zz(k + 1) > 0.8) || (y < h - 1 && zz(k + w) > 0.8)) { if (!near || room(x, y) > 0.9) to[k] = RIM; }
          else if (y > 1 && (zz(k - w * 2) > 1.2 || (x > 0 && zz(k - w * 2 - 1) > 1.6))) { if (!near || room(x, y) > 0.9) to[k] = SHADE; }
          else if (!wall && !wet && (!near || room(x, y) > 0.9 + grain(t.n4, X + 40, Y + 9) * 7.5)) {
            // the bruise: two flat tones with torn edges
            const e = far[k]! + (grain(t.n4, X, Y) * 0.6 + grain(t.n8, X, Y) * 0.4 - 0.5) * 9;
            if (e < 1.6) to[k] = o.soil2; else if (e < 6.4) to[k] = o.soil;
          }
        }
        if (wall && to[k]) highs++;
        if (v > 0) {
          const b = Math.floor(way[k]!) % BEAT, side = wall ? 1 : 0;
          if (core[k]! < 0.72) spots[b]!.push(x, y, side, wet ? 4 : !lift[k] ? 0 : rad[k]! > 1.5 ? 2 : 1);
          else if (lift[k] && !wet && rad[k]! > 2 && core[k]! < 1.8) spots[b]!.push(x, y, side, 3);
        }
      }
  };
  for (let cy = 0; cy < h / 16; cy++) for (let cx = 0; cx < w / 16; cx++) { cell(cx, cy); if (cx === 4 || cx === 9) yield; }
  // d08: whole bands of it stand a pixel or two beside themselves
  for (const to of [floor, high]) for (let y = 0; y < h; y++) {
    const off = [0, 0, 1, 0, -1, 0, 0, 2][Math.floor(hash(Math.floor((y + y0) / 5), 3, 88) * 8)]!;
    if (off === 0) continue;
    const row = to.slice(y * w, y * w + w);
    for (let x = 0; x < w; x++) { const k = y * w + x, q = x - off; if (whose[k]! !== 8 || q < 0 || q >= w || strainOf(whose[k]!).touch !== 'split') continue; const b = kinds[cellOf(x, y)]!; if (!isShut(b) && room(x, y) > 2.5 && b === kinds[cellOf(q, y)]) to[k] = row[q]!; }
  }
  // Small things that grow on the arms.
  for (let q = 0; q < sprigs.length; q += 7) {
    const [X, Y, r, i, j, o, d] = sprigs.slice(q, q + 7) as [number, number, number, number, number, number, number], s = strainOf(o), rows = s.sprigs[Math.floor(hash(i, j, 84) * s.sprigs.length)]!, keys = toneOf(o, false).keys, flip = hash(i, j, 85) < 0.5;
    const wide = rows[0]!.length, sx = Math.round(X - wide / 2), sy = Math.round(Y - r * 0.4) - rows.length + 1;
    const fits = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && !isShut(kinds[cellOf(x, y)]!) && kinds[cellOf(x, y)] !== LIE.mouth && room(x, y) > 1.5;
    // (A sprig on the border of a screen would be cut: none there.)
    if (sx < 0 || sy < 0 || sx + wide >= w || sy + rows.length >= h || !fits(sx, sy) || !fits(sx + wide, sy + rows.length)) continue;
    rows.forEach((row, v) => { for (let u = 0; u < wide; u++) { const c = keys[row[flip ? wide - 1 - u : u]!]; if (c === undefined) continue; const x = sx + u, y = sy + v, k = y * w + x, b = kinds[cellOf(x, y)]!; if (b === LIE.climb) { high[k] = c; highs++; } else floor[k] = c; when[k] = d; whose[k] = o; } });
  }
  yield;
  // Leaves: every tree and bush here is laid over itself once more, sick.
  let leaves = false;
  if (land.wild && worst > 0.1) {
    for (const part of flora(net, open, x0, y0, high, crown, when, whose)) { if (part) leaves = true; yield; }
  }
  // Haze.
  let air: Uint8Array | null = null;
  if (worst > 0.42) {
    air = new Uint8Array(n);
    let any = 0;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
      const X = x + x0, Y = y + y0, s = illAt(X, Y);
      if (s < 0.4 || s * 1.1 * strainOf(net.whose[(Y >> 4) * map.width + (X >> 4)]!).haze < 0.42 + (grain(t.n16, X, Y) * 0.7 + grain(t.n8, X, Y) * 0.3) * 0.62) continue;
      const k = y * w + x; any++;
      air[k] = air[k + 1] = air[k + w] = air[k + w + 1] = 1;
    }
    if (any < 40) air = null;
  }
  return { floor, high: highs > 0 || leaves ? high : null, crown: leaves ? crown : null, beat: spots.map((s) => Int16Array.from(s)), when, whose, air, worst, mean: sum / 90, has, arms };
}

// ---------------------------------------------------------------- the beat
/** The light in it at step `at` (0..BEAT-1), written into two clear pictures; `was` holds the points of the last step and is wiped first. */
const LONG = 30, LIGHT = [INK.ember, INK.glow, INK.spark, '#46337a'].map((c) => ink(c));
export function paintBeat(s: Sheet, at: number, layers: readonly [Uint32Array, Uint32Array], was: number[], soft: boolean): void {
  for (let i = 0; i < was.length; i += 2) layers[was[i + 1]! as 0 | 1][was[i]!] = 0;
  was.length = 0;
  for (let i = 0; i < LONG; i++) {
    const b = s.beat[(((i - at) % BEAT) + BEAT) % BEAT]!, m = Math.min(i, LONG - 1 - i);
    for (let q = 0; q < b.length; q += 4) {
      const top = b[q + 3]!, c = top === 4 ? (m > 3 ? 3 : -1) : top === 0 ? (m > 3 ? 0 : -1) : top === 3 ? (m > 6 ? 0 : -1) : soft ? 0 : Math.min(top, m > 10 ? 2 : m > 3 ? 1 : 0);
      if (c < 0) continue;
      const k = b[q + 1]! * SW + b[q]!, l = b[q + 2]! as 0 | 1;
      layers[l][k] = LIGHT[c]!;
      was.push(k, l);
    }
  }
}

// ---------------------------------------------------------------- the dying
/** How long the dying takes to run over one place, in pixels of way. */
export const DYING = 130;
const DRY = INK.dry.map((c) => ink(c));
const DUST = ink('#5c4e54', 0);
/**
 * One layer as it dies: `front` runs outward from the gateway (in pixels of way). First it goes grey and dry, then it
 * falls to flakes, thinnest first, then there is nothing. Only what belongs to the gateways in `dead` dies.
 */
export function wither(src: Uint32Array, s: Sheet, dead: number, front: number, x0: number, y0: number, out: Uint32Array): void {
  const t = noise(), { when, whose } = s;
  for (let y = 0, k = 0; y < SH; y++) for (let x = 0; x < SW; x++, k++) {
    const v = src[k]!;
    out[k] = v;
    if (v === 0 || !((dead >> whose[k]!) & 1)) continue;
    const X = x + x0, Y = y + y0, u = (front - when[k]!) / DYING + (grain(t.n4, X, Y) - 0.5) * 0.3;
    if (u <= 0) continue;
    // it breaks up in flakes of two pixels, not in dust
    if (u > 0.3 && grain(t.one, X >> 1, Y >> 1) * 0.6 + grain(t.one, X, Y) * 0.15 < (u - 0.3) * 1.1) { out[k] = 0; continue; }
    const a = v >>> 24;
    if (a < 250) { if (u > 0.15) out[k] = (DUST | ((a >> 1) << 24)) >>> 0; continue; }
    if (u < 0.12 && grain(t.one, X + 7, Y) > u * 8) continue;
    const l = (v & 255) + ((v >> 8) & 255) + ((v >> 16) & 255);
    out[k] = DRY[l > 330 ? 0 : l > 240 ? 1 : l > 130 ? 2 : 3]!;
  }
}
/** The first and the last step of the front that changes anything here. */
export function span(s: Sheet, dead: number): [number, number] {
  let a = Infinity, b = 0;
  for (let k = 0; k < SN; k += 3) if ((dead >> s.whose[k]!) & 1 && (s.floor[k] || s.high?.[k] || s.crown?.[k])) { const v = s.when[k]!; if (v < a) a = v; if (v > b) b = v; }
  return a === Infinity ? [0, 0] : [a - DYING * 0.15, b + DYING * 1.35];
}
