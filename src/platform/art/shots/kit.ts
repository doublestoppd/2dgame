// The drawing kit for shots: a sheet of pixels with the tools a painter of large pixel pictures wants (smooth shapes,
// tapering strokes, dithered skies, water, cloud, fur, cloth, rim light), and the ramps and light grades of the
// storyboard. Everything lands on whole pixels, and the same call always gives the same picture.

import { Pix, darken, hash, lighten, mix } from '../draw';

export { darken, hash, lighten, mix };

/** Outline of people and near things. Far things have none. */
export const INK = '#1f1a24';

// -------------------------------------------------------------- colours
/** Dark to light. */
export const RAMPS = {
  lakeDawn: ['#0f1830', '#1d2b4a', '#2f4868', '#4a6a86', '#7fa0b8'],
  lakeDay: ['#2f5f8a', '#4a82ad', '#75b8cd', '#b8e0dc', '#f2fbf6'],
  lakeEvening: ['#33305c', '#6a4a72', '#c4693e', '#f1a64e', '#ffe0a0'],
  grass: ['#37694a', '#5f9a4a', '#8db45c', '#a5c46e', '#d3e0a0'],
  hills: ['#5c7a86', '#86a3a0'],
  breach: ['#120a20', '#231338', '#4b2a78', '#8b4fc9', '#c77dff', '#f4e8ff'],
  soul: ['#101a3a', '#2c4c94', '#5b8fe0', '#8ab4ff', '#dcecff'],
  stone: ['#1f6a78', '#65e0e8', '#e3ffff'],
  veilSky: ['#171029', '#2c2438', '#443052', '#74538e'],
  veilGround: ['#3a2848', '#5a4070', '#9a86c0'],
  veilLife: ['#65b7bc', '#7be8e8'],
  hearth: ['#7a3d24', '#d98a3a', '#ffd68a', '#fff2c8'],
  wood: ['#5b4030', '#8f6a42', '#bd9a68'],
  // The cast, deep to light.
  skin: ['#94745f', '#be9675', '#e8b88a', '#efcba4'],
  oldSkin: ['#8f7063', '#b79079', '#e0b090', '#e9c5a8'],
  violetSkin: ['#584b70', '#726290', '#9a86c0', '#c0b1cc'],
  hair: ['#402923', '#513324', '#6b4226', '#9a7c62'],
  shirt: ['#294556', '#315a6b', '#3d7a8c', '#7ba2a7'],
  trousers: ['#2a2123', '#352926', '#4a3b2a', '#776a58'],
  straw: ['#7e7260', '#a79a7a', '#e6d5a1', '#f0e2ba'],
  // The dog: his coat, his cream muzzle and paws, his one dark ear (the colours of ../dog.ts, and a light or a dark more).
  tan: ['#7d5440', '#aa7550', '#d6995f', '#e9bf90'],
  cream: ['#a0846a', '#cfae84', '#f6e3bc', '#fff2d4'],
  ear: ['#3e221f', '#522f26', '#754530', '#96644a'],
  beard: ['#8f8d94', '#bebdc0', '#e8e8e8', '#f4efe4'],
  robe: ['#292d56', '#31386b', '#3d4a8c', '#777ea5'],
  gold: ['#a38b58', '#e0c070', '#f0dba8'],
  armour: ['#4c365f', '#5c4272', '#74538e', '#ac94af'],
  cape: ['#24192f', '#2b1e38', '#3a2848', '#615166'],
  collar: ['#903835', '#c4493e', '#d67d6f'],
} as const satisfies Record<string, readonly string[]>;
export type Ramp = readonly string[];

/** The light a whole shot stands in: every colour goes `amount` of the way to the tint. `edge` is its rim light. */
export const GRADES = {
  morning: { tint: '#fff2c8', amount: 0, edge: '#fff2c8' },
  predawn: { tint: '#1d2b4a', amount: 0.55, edge: '#7fa0b8' },
  violet: { tint: '#3b2160', amount: 0.45, edge: '#c77dff' },
  soul: { tint: '#101a3a', amount: 0.6, edge: '#8ab4ff' },
  veil: { tint: '#443052', amount: 0.35, edge: '#65b7bc' },
  evening: { tint: '#c4693e', amount: 0.22, edge: '#ffd68a' },
} as const;
export type GradeId = keyof typeof GRADES;
/** One colour, or a whole ramp, in that light. */
export const graded = (c: string, g: GradeId): string => mix(c, GRADES[g].tint, GRADES[g].amount);
export const gradedRamp = (r: Ramp, g: GradeId): string[] => r.map((c) => graded(c, g));

// ------------------------------------------------------------- dither
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** The 4 x 4 ordered pattern: true where a mixture of strength `v` (0..1) shows its second colour. */
export const dots = (x: number, y: number, v: number): boolean => v * 16 > BAYER[(y & 3) * 4 + (x & 3)]! + 0.5;
/** Colour `v` (0..1) of the way along a ramp, the steps between its colours broken up with dots. `soft` 0..1 is how wide the dotted part is. */
export function along(r: Ramp, v: number, x: number, y: number, soft = 0.6): string {
  const f = Math.max(0, Math.min(1, v)) * (r.length - 1);
  const i = Math.min(r.length - 2, Math.floor(f));
  if (r.length < 2) return r[0]!;
  const k = (f - i - 0.5) / Math.max(0.01, soft) + 0.5;
  return dots(x, y, Math.max(0, Math.min(1, k))) ? r[i + 1]! : r[i]!;
}
/** Seeded dice for a drawing: dice(i) is always the same number for the same i. */
export const dice = (seed: number) => (i: number): number => hash(i, seed, 5);
/** Smooth noise 0..1, about `size` pixels from hill to hill. */
export function noise(x: number, y: number, size: number, seed: number): number {
  const u = x / size, v = y / size;
  const i = Math.floor(u), j = Math.floor(v);
  const s = (t: number): number => t * t * (3 - 2 * t);
  const a = s(u - i), b = s(v - j);
  const top = hash(i, j, seed) * (1 - a) + hash(i + 1, j, seed) * a;
  const low = hash(i, j + 1, seed) * (1 - a) + hash(i + 1, j + 1, seed) * a;
  return top * (1 - b) + low * b;
}

/** Points of a smooth line through `pts` ([x0, y0, x1, y1, ...]). `closed` joins the ends. */
export function smooth(pts: readonly number[], closed = false, per = 8): number[] {
  const n = pts.length / 2;
  const at = (i: number): [number, number] => {
    const k = closed ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i));
    return [pts[k * 2]!, pts[k * 2 + 1]!];
  };
  const out: number[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let j = 0; j < per; j++) {
      const t = j / per;
      for (const q of [0, 1] as const) out.push(0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t));
    }
  }
  if (!closed) out.push(...at(n - 1));
  return out;
}

export class Sheet extends Pix {
  /** The same as Pix.poly, but only looks at the part of the sheet the shape can reach. */
  override poly(pts: number[], c: string): void {
    const n = pts.length / 2;
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) { lo = Math.min(lo, pts[i * 2 + 1]!); hi = Math.max(hi, pts[i * 2 + 1]!); }
    const cross: number[] = [];
    for (let y = Math.max(0, Math.floor(lo)); y < Math.min(this.h, Math.ceil(hi)); y++) {
      const py = y + 0.5;
      cross.length = 0;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const yi = pts[i * 2 + 1]!, yj = pts[j * 2 + 1]!;
        if (yi > py !== yj > py) cross.push(((pts[j * 2]! - pts[i * 2]!) * (py - yi)) / (yj - yi) + pts[i * 2]!);
      }
      cross.sort((a, b) => a - b);
      for (let k = 0; k + 1 < cross.length; k += 2) for (let x = Math.max(0, Math.ceil(cross[k]! - 0.5)); x + 0.5 < cross[k + 1]! && x < this.w; x++) this.d[y * this.w + x] = c;
    }
  }
  /** A filled shape with smooth sides through the points. */
  blob(pts: readonly number[], c: string): void { this.poly(smooth(pts, true), c); }
  /** A stroke that swells and thins: widths along its length, evenly spread ([1, 4, 1] is a leaf). */
  stroke(pts: readonly number[], widths: readonly number[], c: string): void {
    const p = smooth(pts);
    const n = p.length / 2;
    const l: number[] = [], r: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      const dx = p[b * 2]! - p[a * 2]!, dy = p[b * 2 + 1]! - p[a * 2 + 1]!;
      const len = Math.hypot(dx, dy) || 1;
      const f = (i / (n - 1)) * (widths.length - 1);
      const j = Math.min(widths.length - 2, Math.floor(f));
      const w = (widths.length < 2 ? widths[0]! : widths[j]! + (widths[j + 1]! - widths[j]!) * (f - j)) / 2;
      l.push(p[i * 2]! - (dy / len) * w, p[i * 2 + 1]! + (dx / len) * w);
      r.unshift(p[i * 2]! + (dy / len) * w, p[i * 2 + 1]! - (dx / len) * w);
    }
    this.poly([...l, ...r], c);
    // (Where it is thinner than a pixel the shape would break up; the line through its middle never does.)
    this.curve(pts, c, true);
  }
  /** A clean one-pixel line through the points: no doubled corners. `fine` leaves out nothing even at the very ends. */
  curve(pts: readonly number[], c: string, _fine = false): void {
    const p = smooth(pts, false, 14);
    const q: [number, number][] = [];
    for (let i = 0; i < p.length; i += 2) {
      const x = Math.floor(p[i]!), y = Math.floor(p[i + 1]!);
      const last = q[q.length - 1];
      if (last && last[0] === x && last[1] === y) continue;
      if (last && Math.abs(last[0] - x) + Math.abs(last[1] - y) > 1 && Math.max(Math.abs(last[0] - x), Math.abs(last[1] - y)) > 1) {
        const n = Math.max(Math.abs(last[0] - x), Math.abs(last[1] - y));
        for (let k = 1; k < n; k++) q.push([Math.round(last[0] + ((x - last[0]) * k) / n), Math.round(last[1] + ((y - last[1]) * k) / n)]);
      }
      q.push([x, y]);
    }
    for (let i = 1; i < q.length - 1; i++) {
      const [a, b, d] = [q[i - 1]!, q[i]!, q[i + 1]!];
      if (Math.abs(a[0] - d[0]) === 1 && Math.abs(a[1] - d[1]) === 1 && (a[0] === b[0] || a[1] === b[1]) && (d[0] === b[0] || d[1] === b[1])) q.splice(i, 1);
    }
    for (const [x, y] of q) this.px(x, y, c);
  }

  // ------------------------------------------------------------ sky, light
  /** A dithered blend down (or, with `side`, across) a rectangle. The first colour of the ramp is at the top (left). */
  blend(x: number, y: number, w: number, h: number, r: Ramp, soft = 0.7, side = false): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, along(r, side ? i / Math.max(1, w - 1) : j / Math.max(1, h - 1), x + i, y + j, soft));
  }
  /** A round glow over what is there: rings of dots of `c`, thickest in the middle. `only` keeps to painted pixels. */
  glow(cx: number, cy: number, rx: number, ry: number, c: string, level = 1, only = false): void {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
      if (d < 1 && dots(x, y, level * (1 - d)) && (!only || this.get(x, y))) this.px(x, y, c);
    }
  }
  /** Every colour goes `amount` of the way to a tint (all of the sheet, or where `where` says). */
  tint(c: string, amount: number, where?: (x: number, y: number) => boolean): void {
    const memo = new Map<string, string>();
    this.map((x, y, o) => {
      if (where && !where(x, y)) return undefined;
      let v = memo.get(o);
      if (!v) memo.set(o, (v = mix(o, c, amount)));
      return v;
    });
  }
  grade(g: GradeId): void { if (GRADES[g].amount > 0) this.tint(GRADES[g].tint, GRADES[g].amount); }
  /** Everything painted so far in one flat colour. */
  silhouette(c: string): void { this.map(() => c); }

  // ------------------------------------------------------------- edges
  /**
   * Light along the edges that face it: painted pixels with nothing painted (or, with `over`, only something as dark
   * as that) `width` pixels towards (dx, dy) take colour `c`. rim('#7fa0b8', -1, -1) lights upper left edges.
   */
  rim(c: string, dx: number, dy: number, width = 1, skip: (x: number, y: number, c: string) => boolean = () => false): void {
    const src = this.d.slice();
    const bare = (x: number, y: number): boolean => x < 0 || y < 0 || x >= this.w || y >= this.h ? false : src[y * this.w + x] == null;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const o = src[y * this.w + x];
      if (o == null || skip(x, y, o)) continue;
      for (let k = 1; k <= width; k++) if (bare(x + dx * k, y + dy * k) || (dx !== 0 && dy !== 0 && (bare(x + dx * k, y) || bare(x, y + dy * k)))) { this.d[y * this.w + x] = c; break; }
    }
  }
  /** Paint through a stencil: whatever `draw` paints is kept only where this sheet already had paint (and `where` agrees). */
  inside(draw: (s: Sheet) => void, where: (x: number, y: number, c: string) => boolean = () => true): void {
    const t = new Sheet(this.w, this.h);
    draw(t);
    for (let i = 0; i < t.d.length; i++) if (t.d[i] != null && this.d[i] != null && where(i % this.w, Math.floor(i / this.w), this.d[i]!)) this.d[i] = t.d[i]!;
  }
  /** Lay another sheet over this one. */
  lay(o: Pix, x = 0, y = 0, flip = false): void {
    for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) { const c = o.get(flip ? o.w - 1 - i : i, j); if (c) this.px(x + i, y + j, c); }
  }
  /** Take away single pixels that touch nothing of their own colour (their place is filled from beside them). */
  tidy(): void {
    const src = this.d.slice();
    const at = (x: number, y: number): string | null => (x < 0 || y < 0 || x >= this.w || y >= this.h ? null : src[y * this.w + x]!);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = at(x, y);
      if (c == null) continue;
      let same = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((i || j) && at(x + i, y + j) === c) same++;
      if (same === 0) this.d[y * this.w + x] = at(x - 1, y) ?? at(x + 1, y) ?? at(x, y - 1) ?? c;
    }
  }

  // ------------------------------------------------------------ surfaces
  /** Slanting lines of `c` over the painted pixels `where` picks: shade with a hand in it. gap 2 is dense, 4 is light. */
  hatch(c: string, where: (x: number, y: number, c: string) => boolean, gap = 3, slope: 1 | -1 = 1): void {
    this.map((x, y, o) => ((((x + slope * y) % gap) + gap) % gap === 0 && where(x, y, o) ? c : undefined));
  }
  /** Hanging cloth: folds fall from the top edge and open towards the hem; light, base and shade follow each other across it. */
  cloth(pts: readonly number[], r: Ramp, folds: number, seed = 1, sway = 0): void {
    const t = new Sheet(this.w, this.h);
    t.blob(pts, r[1]!);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]!); x1 = Math.max(x1, pts[i]!); y0 = Math.min(y0, pts[i + 1]!); y1 = Math.max(y1, pts[i + 1]!); }
    t.map((x, y) => {
      const v = (y - y0) / Math.max(1, y1 - y0);
      const u = (x - x0 - sway * v * v) / Math.max(1, x1 - x0);
      const w = Math.sin((u * folds + hash(Math.floor(u * folds), seed, 3) * 0.4) * Math.PI * 2 + v * 0.8) * (0.35 + 0.65 * v);
      return w > 0.55 ? (r[2] ?? r[1]!) : w < -0.4 ? r[0]! : undefined;
    });
    this.lay(t);
  }
  /**
   * Fur, hair or grass: `n` tapering strokes inside a region, painted dark ones first. `flow` gives the direction
   * in radians and the length at a point; leave out points by returning null.
   */
  fur(n: number, seed: number, where: readonly [number, number, number, number], flow: (x: number, y: number) => readonly [number, number] | null, r: Ramp, width = 1.6): void {
    const [x0, y0, w, h] = where;
    const list = Array.from({ length: n }, (_, i) => ({ x: x0 + hash(i, 1, seed) * w, y: y0 + hash(i, 2, seed) * h, tone: hash(i, 3, seed), bend: hash(i, 4, seed) - 0.5 }));
    list.sort((a, b) => a.tone - b.tone);
    for (const s of list) {
      const f = flow(s.x, s.y);
      if (!f) continue;
      const a = f[0] + s.bend * 0.5, a2 = a + s.bend * 0.6;
      const mx = s.x + Math.cos(a) * f[1] * 0.5, my = s.y + Math.sin(a) * f[1] * 0.5;
      this.stroke([s.x, s.y, mx, my, mx + Math.cos(a2) * f[1] * 0.5, my + Math.sin(a2) * f[1] * 0.5], [width, width * 0.8, 0.2], r[Math.min(r.length - 1, Math.floor(s.tone * r.length))]!);
    }
  }
  /** Blades of grass standing on a line, leaning by `lean` pixels; taller ones in front and darker at the foot. */
  grass(x: number, w: number, y: number, tall: number, r: Ramp, seed: number, lean = 0): void {
    for (let i = 0; i < w * 0.9; i++) {
      const gx = x + hash(i, 6, seed) * w, h = tall * (0.45 + 0.55 * hash(i, 7, seed)), b = lean + (hash(i, 8, seed) - 0.5) * tall * 0.5;
      this.stroke([gx, y + 1, gx + b * 0.3, y - h * 0.55, gx + b, y - h], [1.8, 1.2, 0.2], r[Math.min(r.length - 1, Math.floor((i / (w * 0.9)) * r.length))]!);
    }
  }
  /**
   * Open water between two rows, seen from the shore: short flat strokes that grow longer and further apart towards
   * the front. `f` of `n` drawings makes a loop in which the strokes breathe in length instead of jumping about.
   */
  water(y0: number, y1: number, r: Ramp, seed: number, f = 0, n = 3, amount = 1): void {
    const h = y1 - y0;
    for (let y = y0; y < y1; y++) {
      const v = (y - y0) / h;
      const gap = 1 + Math.floor(v * 3.2);
      if ((y - y0) % gap !== 0) continue;
      const count = Math.round((this.w / (10 + v * 34)) * amount * 1.6);
      for (let i = 0; i < count; i++) {
        const cx = hash(i, y, seed) * this.w;
        const beat = Math.sin((f / n + hash(i, y, seed + 1)) * Math.PI * 2);
        const len = (2 + v * 15 * (0.4 + hash(i, y, seed + 2))) * (0.75 + 0.35 * beat);
        const c = r[Math.min(r.length - 1, Math.floor(hash(i, y, seed + 3) * r.length))]!;
        this.rect(Math.round(cx - len / 2), y, Math.max(1, Math.round(len)), 1, c);
      }
    }
  }
  /** A flat-bottomed cloud: lit above, shaded below. The ramp goes from shade to light. */
  cloud(cx: number, cy: number, w: number, h: number, r: Ramp, seed: number): void {
    const t = new Sheet(this.w, this.h);
    const n = Math.max(3, Math.round(w / 9));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const big = Math.sin(u * Math.PI) * (0.6 + 0.4 * hash(i, 1, seed));
      t.ell(cx - w / 2 + u * w, cy - big * h * 0.35, w / n * 0.95 + 1, Math.max(1.5, big * h * 0.62), r[1] ?? r[0]!);
    }
    t.map((_x, y) => (y >= cy + 1 ? null : undefined));
    t.map((x, y) => (t.get(x, y - 1) == null || t.get(x, y - 2) == null ? r[r.length - 1]! : y > cy - h * 0.28 ? r[0]! : undefined));
    this.lay(t);
  }
}
