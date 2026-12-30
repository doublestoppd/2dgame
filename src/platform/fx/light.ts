// Light. Two ways to lay it over the picture:
//
// Where it is light, tint and lamps go on in one pass as an "overlay": grey
// leaves a pixel alone, a warm patch makes what is under it richer and
// brighter, a tint colours the middle tones. White stays white and black
// stays black in it, so faces, hats, the white blink before a blow and the
// flames themselves are never dulled by the air of a place.
//
// Where it is dark, the picture is multiplied by a small light map first:
// only the pools are left. Everywhere a pool is three flat steps with a
// dithered rim, and the strongest light on a pixel wins.

import { VIEW_H, VIEW_W } from '../../core/config';
import { onLost } from '../lost';
import { BAYER } from './sprites';

/** round: a ball of light. floor: lies flat on the ground. fall: comes out of a window and falls down and out. */
export type Pool = 'round' | 'floor' | 'fall';
export interface Light {
  x: number;
  y: number;
  r: number;
  color: string;
  /** 0..1: how much of it shows on top of the picture (a glow), besides lighting the dark. */
  glow: number;
  pool: Pool;
}

const stamps = new Map<string, HTMLCanvasElement>();
/** How often everything that was painted has been lost: a light map from before is made again. */
let losses = 0;
onLost(() => { stamps.clear(); losses++; });
const BANDS = 3;
const rgb = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);

/** 0 to 1: how much of the light of a pool of radius `r` arrives (dx, dy) from its middle. */
function reach(pool: Pool, dx: number, dy: number, r: number): number {
  if (pool === 'floor') return 1 - Math.sqrt(dx * dx + dy * dy * 2.25) / (r + 0.5);
  if (pool === 'fall') {
    // Hardly anything above the sill; below it, it widens.
    if (dy < -r * 0.3) return 0;
    return 1 - Math.hypot(dx * (dy < 0 ? 1.7 : 1.25), dy < 0 ? dy * 1.6 : dy) / (r + 0.5);
  }
  return 1 - Math.sqrt(dx * dx + dy * dy) / (r + 0.5);
}
/** Which of the flat steps a pixel lies on; their edges are broken up by a narrow dithered rim. */
function step(v: number, x: number, y: number): number {
  if (v <= 0) return 0;
  const q = Math.min(1, v * 1.25) * BANDS;
  const low = Math.floor(q);
  const rim = (q - low - 0.68) / 0.32;
  return Math.min(BANDS, low + (rim > 0 && BAYER[(y % 4) * 4 + (x % 4)]! / 16 < rim ? 1 : 0));
}
/** The steps of a pool, once per shape and size: colours are laid on it afterwards. */
const maps = new Map<string, Uint8Array>();
function steps(pool: Pool, r: number): Uint8Array {
  const key = pool + r;
  let m = maps.get(key);
  if (!m) {
    const size = r * 2 + 1;
    m = new Uint8Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) m[y * size + x] = step(reach(pool, x - r, y - r, r), x, y);
    maps.set(key, m);
  }
  return m;
}
type Shade = readonly number[] | null;
const pack = (p: Shade | undefined): number => (p ? (((p[3] ?? 255) << 24) | (p[2]! << 16) | (p[1]! << 8) | p[0]!) >>> 0 : 0);
/** A square picture, made once: each pixel is one of a few shades, by number. */
function painted(key: string, size: number, shades: readonly Shade[], which: (i: number) => number): HTMLCanvasElement {
  if (stamps.size > 640) stamps.clear();
  const m = document.createElement('canvas');
  m.width = m.height = size;
  const c = m.getContext('2d')!;
  const img = c.createImageData(size, size);
  const px = new Uint32Array(img.data.buffer);
  const table = shades.map(pack);
  for (let i = 0; i < px.length; i++) px[i] = table[which(i)]!;
  c.putImageData(img, 0, 0);
  stamps.set(key, m);
  return m;
}
/** For a dark room: the colour itself, thinner step by step. */
const soft = (l: Light): HTMLCanvasElement => {
  const key = `${l.pool}|${l.r}|${l.color}`;
  const known = stamps.get(key);
  if (known) return known;
  const m = steps(l.pool, l.r);
  const w = [0, 1, 2, 3].map((n) => (n === 0 ? null : [...rgb(l.color).map((v) => Math.round(v * 255)), Math.round((n / BANDS) * 255)]));
  return painted(key, l.r * 2 + 1, w, (i) => m[i]!);
};
/** What a light of this colour does to a mid grey at full strength: up where the colour is strong, down where it is weak. */
function warm(color: string): number[] {
  const c = rgb(color);
  const hi = Math.max(...c);
  const lo = Math.min(...c);
  const mid = lo + (hi - lo) * 0.38;
  // (Gold, taken at its word, turns grass lime green: lamplight on leaves is amber, so its green hardly counts.)
  if (c[0] === hi && c[2] === lo && c[1]! > mid) return [0.95, 0.12 + 0.2 * c[1]!, -0.5];
  return c.map((v) => (hi - lo < 0.15 ? 0.6 : v >= mid ? 0.25 + ((v - mid) / (hi - mid)) * 0.75 : ((v - mid) / (mid - lo)) * 0.55));
}
const GAINS = 8;
const GREY = pack([128, 128, 128]);
/** The steps of a pool for the overlay, at one of a few strengths. */
const shades = (color: string, gain: number): Shade[] => [0, 0.3, 0.64, 1].map((k) => (k === 0 ? null : warm(color).map((v) => Math.round(128 + 127 * v * (gain / GAINS) * k))));
const warms = new Map<string, readonly number[]>();
/** The same as numbers. */
function warmed(color: string, gain: number): readonly number[] {
  const key = color + gain;
  let list = warms.get(key);
  if (!list) {
    if (warms.size > 300) warms.clear();
    // (As a picture holds it: 0 to 255.)
    warms.set(key, (list = shades(color, gain).map((p) => pack(p?.map((v) => Math.max(0, Math.min(255, v)))))));
  }
  return list;
}
/** A pool that stands alone, for the overlay. */
const flat = (l: Light, gain: number): HTMLCanvasElement => {
  const key = `${l.pool}|${l.r}|${l.color}|${gain}`;
  const known = stamps.get(key);
  if (known) return known;
  const m = steps(l.pool, l.r);
  return painted(key, l.r * 2 + 1, shades(l.color, gain), (i) => m[i]!);
};
/** A cell of something that burns, and how far its light runs out over the ground beside it. */
const RUN = 11;
const bank = (color: string, band: number, beat: number): HTMLCanvasElement => {
  const key = `bank|${color}|${band}|${beat}`;
  const known = stamps.get(key);
  if (known) return known;
  const w = warm(color).map((v) => Math.round(128 + 127 * v * [0, 0.4, 0.7, 0.95][band]!));
  const size = 16 + RUN * 2;
  const far = [0, RUN - beat, 7 - beat, 3][band]!;
  return painted(key, size, [null, w], (i) => {
    const x = i % size;
    const y = Math.floor(i / size);
    const d = Math.hypot(Math.max(0, RUN - x, x - RUN - 15), Math.max(0, RUN - y, y - RUN - 15));
    return d <= far - 2 || (d <= far && BAYER[(y % 4) * 4 + (x % 4)]! / 16 < (far - d) / 2) ? 1 : 0;
  });
};

/** How strongly the overlay answers the `glow` numbers of ambience.ts. */
const PUSH = 3.4;
const gainOf = (l: Light, strength: number): number => Math.min(GAINS, Math.round(l.glow * strength * PUSH * GAINS));

const tones = new Map<string, number>();
/** A colour as a number. */
function tone(color: string): number {
  let t = tones.get(color);
  if (t === undefined) tones.set(color, (t = parseInt(color.slice(1), 16)));
  return t;
}

/** The lights a picture was made of, six values each. */
interface Made { of: string; n: number; v: unknown[] }

export class LightMap {
  private canvas: CanvasRenderingContext2D | null = null;
  private list: Light[] = [];
  private n = 0;
  private met: Light[] = [];
  private cells: { x: number; y: number; color: string }[] = [];
  /** The banks as one picture, made again only when they change. */
  private banked: { ctx: CanvasRenderingContext2D | null; key: string } = { ctx: null, key: '' };
  /** Two sizes, taken in turn, make the banks breathe. */
  beat = 0;
  limit = 40;

  begin(): void {
    this.n = 0;
  }
  /** Add a light for this frame. The first ones added win when there are too many. */
  add(x: number, y: number, r: number, color: string, glow: number, pool: Pool = 'round'): void {
    if (this.n >= this.limit) return;
    let l = this.list[this.n];
    if (!l) this.list.push((l = { x: 0, y: 0, r: 0, color: '', glow: 0, pool }));
    this.n++;
    l.x = x;
    l.y = y;
    // Whole even radii: few stamps, and a flicker is a step.
    l.r = Math.max(2, Math.round(r / 2) * 2);
    l.color = color;
    l.glow = glow;
    l.pool = pool;
  }
  /** Whole cells that burn (lava): the same list until they change. */
  banks(cells: { x: number; y: number; color: string }[]): void {
    this.cells = cells;
  }
  get count(): number {
    return this.n;
  }

  /** `ambient`: colour the unlit world is tinted with ('#ffffff' = plain day). `strength`: how far lights glow here. */
  draw(ctx: CanvasRenderingContext2D, cx: number, cy: number, ambient: string, strength: number): void {
    const bright = kind(ambient);
    if (this.since !== losses) { this.since = losses; this.dusk.of = this.gleam.of = this.banked.key = '?'; this.joinedKey = -1; }
    if (bright < 2) {
      const c = (this.canvas ??= buffer());
      // (Most of the time nothing about the light has changed since the last picture: the same map is laid over it.)
      if (this.asBefore(this.dusk, ambient, cx, cy)) { /* as it is */ }
      else if (bright === 0) {
        fill(c, ambient, 0, 0, VIEW_W, VIEW_H);
        // (The strongest light on each pixel counts: lamps keep their colour where their pools meet.)
        c.globalCompositeOperation = 'lighten';
        for (let i = 0; i < this.n; i++) this.put(c, soft(this.list[i]!), this.list[i]!, cx, cy);
      } else {
        // A night out of doors: every pool replaces the blue, or the two would make grey.
        const f = (this.night ??= new Field(c));
        f.clear(pack(rgb(ambient).map((v) => Math.round(v * 255))));
        for (let i = 0; i < this.n; i++) {
          const l = this.list[i]!;
          if (l.glow > 0 && this.near(l, cx, cy)) f.pool(l.pool, l.r, Math.round(l.x - cx), Math.round(l.y - cy), nightly(ambient, l.color));
        }
        f.show();
      }
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(c.canvas, 0, 0);
    }
    if (bright === 0) this.glowInTheDark(ctx, (this.shine ??= buffer()), cx, cy, strength);
    else this.overlay(ctx, cx, cy, bright === 2 ? ambient : '#ffffff', bright === 2 ? strength : strength * 0.4);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private since = losses;
  private shine: CanvasRenderingContext2D | null = null;
  /** What the light map of a night or a dark room was made of, and its glow. */
  private dusk: Made = { of: '', n: 0, v: [] };
  private gleam: Made = { of: '', n: 0, v: [] };
  /** Light maps made (for tests). */
  made = 0;
  /** Are these the lights that `m` was made of? If not they are noted, and the caller has to make it again. */
  private asBefore(m: Made, of: string, cx: number, cy: number): boolean {
    let same = m.of === of && m.n === this.n, i = 0;
    const v = m.v, put = (x: unknown): void => { if (v[i] !== x) { v[i] = x; same = false; } i++; };
    m.of = of;
    m.n = this.n;
    for (let q = 0; q < this.n; q++) { const l = this.list[q]!; put(Math.round(l.x - cx)); put(Math.round(l.y - cy)); put(l.r); put(l.color); put(l.pool); put(l.glow); }
    if (!same) this.made++;
    return same;
  }

  private overlay(ctx: CanvasRenderingContext2D, cx: number, cy: number, ambient: string, strength: number): void {
    ctx.globalCompositeOperation = 'overlay';
    if (ambient !== '#ffffff') {
      ctx.fillStyle = half(ambient);
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (strength <= 0) return;
    if (this.cells.length > 0) ctx.drawImage(this.bankPicture(cx, cy), Math.round(Math.floor(cx / 16) * 16 - cx) - 16, Math.round(Math.floor(cy / 16) * 16 - cy) - 16);
    // A pool that stands alone goes straight onto the picture. Only where pools meet are they put together first,
    // so that ten flames side by side are no brighter than one.
    const seen = this.seen;
    const met = this.met;
    seen.length = met.length = 0;
    for (let i = 0; i < this.n; i++) if (this.list[i]!.glow > 0 && this.near(this.list[i]!, cx, cy)) seen.push(this.list[i]!);
    // (Lamps stand still: the same picture serves until one of them flickers. `sum` tells them apart.)
    let sum = this.n * 31 + strength;
    for (const l of seen) {
      const gain = gainOf(l, strength);
      if (gain <= 0) continue;
      let alone = true;
      for (const o of seen) {
        if (o === l) continue;
        const dx = o.x - l.x;
        const dy = o.y - l.y;
        const r = o.r + l.r;
        if (dx * dx + dy * dy < r * r) {
          alone = false;
          break;
        }
      }
      if (alone) this.put(ctx, flat(l, gain), l, cx, cy);
      else {
        met.push(l);
        sum = (sum * 16807 + Math.round(l.x - cx) * 7919 + Math.round(l.y - cy) * 104729 + l.r * 611953 + gain * 15485863 + tone(l.color)) % 2147483647;
      }
    }
    if (met.length === 0) return;
    const [x0, y0, w, h] = this.bounds(met, cx, cy);
    if (w <= 0 || h <= 0) return;
    const joined = (this.joined ??= buffer());
    if (sum !== this.joinedKey) {
      this.joinedKey = sum;
      this.join(joined, met, cx, cy, strength);
    }
    ctx.drawImage(joined.canvas, x0, y0, w, h, x0, y0, w, h);
  }
  private seen: Light[] = [];
  private joined: CanvasRenderingContext2D | null = null;
  private joinedKey = -1;
  private night: Field | null = null;
  private day: Field | null = null;
  private join(c: CanvasRenderingContext2D, met: readonly Light[], cx: number, cy: number, strength: number): void {
    const f = (this.day ??= new Field(c));
    f.clear(GREY);
    for (const l of met) f.pool(l.pool, l.r, Math.round(l.x - cx), Math.round(l.y - cy), warmed(l.color, gainOf(l, strength)));
    f.show();
  }

  private bankPicture(cx: number, cy: number): HTMLCanvasElement {
    const tx = Math.floor(cx / 16) * 16;
    const ty = Math.floor(cy / 16) * 16;
    const key = `${tx}|${ty}|${this.beat}|${this.cells.length}|${this.cells[0]!.x}|${this.cells[0]!.y}`;
    const b = this.banked;
    if (b.key === key) return b.ctx!.canvas;
    b.key = key;
    if (!b.ctx) {
      b.ctx = buffer();
      b.ctx.canvas.width = VIEW_W + 48;
      b.ctx.canvas.height = VIEW_H + 48;
    }
    b.ctx.clearRect(0, 0, VIEW_W + 48, VIEW_H + 48);
    for (let n = 1; n <= BANDS; n++) for (const l of this.cells) b.ctx.drawImage(bank(l.color, n, this.beat), l.x - tx + 16 - RUN, l.y - ty + 16 - RUN);
    return b.ctx.canvas;
  }

  private glowInTheDark(ctx: CanvasRenderingContext2D, c: CanvasRenderingContext2D, cx: number, cy: number, strength: number): void {
    const [x0, y0, w, h] = this.bounds(this.list.slice(0, this.n), cx, cy);
    if (strength <= 0 || w <= 0 || h <= 0) return;
    if (!this.asBefore(this.gleam, '', cx, cy)) {
      fill(c, '#000000', 0, 0, VIEW_W, VIEW_H);
      c.globalCompositeOperation = 'lighten';
      for (let i = 0; i < this.n; i++) {
        const l = this.list[i]!;
        if (l.glow <= 0) continue;
        c.globalAlpha = Math.min(1, l.glow);
        this.put(c, soft(l), l, cx, cy);
      }
      c.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(1, strength);
    ctx.drawImage(c.canvas, x0, y0, w, h, x0, y0, w, h);
  }

  /** The part of the picture that any glowing light touches: x, y, width, height. */
  private bounds(list: readonly Light[], cx: number, cy: number): [number, number, number, number] {
    let x0 = VIEW_W;
    let y0 = VIEW_H;
    let x1 = 0;
    let y1 = 0;
    for (const l of list) {
      if (l.glow <= 0) continue;
      x0 = Math.min(x0, l.x - cx - l.r - 1);
      y0 = Math.min(y0, l.y - cy - l.r - 1);
      x1 = Math.max(x1, l.x - cx + l.r + 2);
      y1 = Math.max(y1, l.y - cy + l.r + 2);
    }
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(0, Math.floor(y0));
    return [x0, y0, Math.min(VIEW_W, Math.ceil(x1)) - x0, Math.min(VIEW_H, Math.ceil(y1)) - y0];
  }
  private near(l: Light, cx: number, cy: number): boolean {
    return l.x + l.r >= cx && l.y + l.r >= cy && l.x - l.r <= cx + VIEW_W && l.y - l.r <= cy + VIEW_H;
  }
  private put(c: CanvasRenderingContext2D, m: HTMLCanvasElement, l: Light, cx: number, cy: number): void {
    if (this.near(l, cx, cy)) c.drawImage(m, Math.round(l.x - cx) - l.r, Math.round(l.y - cy) - l.r);
  }
}

/** What is left of the night in each step of a pool, as one number a pixel: the colour of the lamp, a little less of it further out. */
const nights = new Map<string, readonly number[]>();
function nightly(ambient: string, color: string): readonly number[] {
  const key = ambient + color;
  let list = nights.get(key);
  if (!list) {
    if (nights.size > 300) nights.clear();
    const a = rgb(ambient), c = rgb(color);
    nights.set(key, (list = [0, 1, 2, 3].map((band) => band === 0 ? 0 : pack(c.map((v, i) => {
      const full = 0.35 + 0.65 * v;
      return Math.round(255 * (band === 3 ? full : full * [0, 0.68, 0.86][band]! + a[i]! * [0, 0.1, 0.04][band]!));
    })))));
  }
  return list;
}

/** A light map written pixel by pixel: where pools meet the stronger step wins, and of two alike the later light. Pools that grow and shrink (every effect does) need no stamps of their own here. */
class Field {
  private img: ImageData;
  private px: Uint32Array;
  private best = new Uint8Array(VIEW_W * VIEW_H);
  constructor(private c: CanvasRenderingContext2D) {
    this.img = c.createImageData(VIEW_W, VIEW_H);
    this.px = new Uint32Array(this.img.data.buffer);
  }
  clear(ground: number): void {
    this.px.fill(ground);
    this.best.fill(0);
  }
  /** `x`, `y`: the middle of the pool on the picture. `colors`: of its steps. */
  pool(pool: Pool, r: number, x: number, y: number, colors: readonly number[]): void {
    const m = steps(pool, r), size = r * 2 + 1, { px, best } = this;
    const x0 = Math.max(0, x - r), x1 = Math.min(VIEW_W - 1, x + r), y1 = Math.min(VIEW_H - 1, y + r);
    for (let v = Math.max(0, y - r); v <= y1; v++) for (let u = x0, i = (v - y + r) * size + x0 - x + r, k = v * VIEW_W + x0; u <= x1; u++, i++, k++) {
      const s = m[i]!;
      if (s > 0 && s >= best[k]!) { best[k] = s; px[k] = colors[s]!; }
    }
  }
  show(): void {
    this.c.putImageData(this.img, 0, 0);
  }
}

/** A picture the size of the view to work in. */
export function buffer(): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  c.width = VIEW_W;
  c.height = VIEW_H;
  return c.getContext('2d')!;
}
function fill(c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): void {
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
const halves = new Map<string, string>();
/** A tint as the overlay wants it: half of it, so that white means "leave it alone". */
function half(color: string): string {
  let h = halves.get(color);
  if (!h) {
    if (halves.size > 300) halves.clear();
    halves.set(color, (h = `rgb(${rgb(color).map((v) => Math.round(v * 128)).join(',')})`));
  }
  return h;
}
const known = new Map<string, number>();
/** 0: a dark room. 1: a night. 2: only a tint. */
function kind(color: string): number {
  let b = known.get(color);
  if (b === undefined) {
    const least = Math.min(...rgb(color));
    known.set(color, (b = least >= 0.6 ? 2 : least > 0.25 ? 1 : 0));
  }
  return b;
}
