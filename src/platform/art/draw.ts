// Tiny software pixel painter used by all procedural art. Works on a plain
// colour grid (no DOM), so art can be built anywhere and blitted later.

export const K = '#1f1a24';

/** Deterministic 0..1 hash. */
export function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Blend two #rrggbb colours. */
export function mix(a: string, b: string, t: number): string {
  if (a[0] !== '#' || a.length !== 7 || b[0] !== '#' || b.length !== 7) return a;
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  const c = (u: number, v: number): number => Math.max(0, Math.min(255, Math.round(u + (v - u) * t)));
  return '#' + ((1 << 24) | (c(r1, r2) << 16) | (c(g1, g2) << 8) | c(b1, b2)).toString(16).slice(1);
}
export const lighten = (c: string, t: number): string => mix(c, '#fff6e0', t);
export const darken = (c: string, t: number): string => mix(c, '#150f1f', t);

export type Pal = Record<string, string>;

export class Pix {
  readonly d: (string | null)[];
  constructor(readonly w: number, readonly h: number) {
    this.d = new Array<string | null>(w * h).fill(null);
  }
  get(x: number, y: number): string | null {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.d[y * this.w + x]!;
  }
  px(x: number, y: number, c: string | null): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.d[y * this.w + x] = c;
  }
  rect(x: number, y: number, w: number, h: number, c: string | null): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
  }
  fill(c: string): void {
    this.d.fill(c);
  }
  /** Sprinkle single pixels; `only` restricts to pixels already painted. */
  speckle(c: string, density: number, seed: number, only = false): void {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) if (hash(x, y, seed) < density && (!only || this.get(x, y))) this.px(x, y, c);
  }
  ell(cx: number, cy: number, rx: number, ry: number, c: string): void {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.px(x, y, c);
      }
  }
  /** Shaded ellipse: darker lower rim, dithered highlight upper-left. */
  ball(cx: number, cy: number, rx: number, ry: number, base: string, dark: string, light: string): void {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        let c = base;
        if (d > 0.62 && dy > -0.15 + dx * 0.3) c = dark;
        else if (dx < 0.05 && dy < -0.15 && d < 0.6 && d > 0.08 && hash(x, y, 7) < 0.7) c = light;
        this.px(x, y, c);
      }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: string): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.px(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
  }
  /** Filled polygon; pts = [x0,y0,x1,y1,...] in pixel-corner coordinates. */
  poly(pts: number[], c: string): void {
    const n = pts.length / 2;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        let inside = false;
        const px = x + 0.5;
        const py = y + 0.5;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const xi = pts[i * 2]!, yi = pts[i * 2 + 1]!, xj = pts[j * 2]!, yj = pts[j * 2 + 1]!;
          if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) this.px(x, y, c);
      }
  }
  /** Dark 1px outline around everything painted so far (4-neighbourhood). */
  outline(c: string = K): void {
    const src = this.d.slice();
    const at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < this.w && y < this.h && src[y * this.w + x] != null;
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) this.d[y * this.w + x] = c;
  }
  /** Stamp ASCII rows; '.' or ' ' or unknown chars are skipped. */
  stamp(rows: string[], pal: Pal, ox = 0, oy = 0, flip = false): void {
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y]!;
      for (let x = 0; x < row.length; x++) {
        const c = pal[row[flip ? row.length - 1 - x : x]!];
        if (c) this.px(ox + x, oy + y, c);
      }
    }
  }
  mirror(): void {
    for (let y = 0; y < this.h; y++) {
      const row = this.d.slice(y * this.w, (y + 1) * this.w).reverse();
      for (let x = 0; x < this.w; x++) this.d[y * this.w + x] = row[x]!;
    }
  }
  /** Recolour painted pixels for which `fn` returns a colour. */
  map(fn: (x: number, y: number, c: string) => string | null | undefined): void {
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const c = this.d[y * this.w + x];
        if (c == null) continue;
        const r = fn(x, y, c);
        if (r !== undefined) this.d[y * this.w + x] = r;
      }
  }
  /** Checkerboard dither of `c` over a rectangle. */
  dither(x: number, y: number, w: number, h: number, c: string, phase = 0): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((x + i + y + j + phase) % 2 === 0) this.px(x + i, y + j, c);
  }
}

export interface SpriteDef {
  w: number;
  h: number;
  frames: number;
  paint(p: Pix, frame: number): void;
}
