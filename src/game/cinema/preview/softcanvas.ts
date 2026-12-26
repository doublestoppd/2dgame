// A small software canvas: enough of the 2D canvas for the whole renderer (pictures, field and interface) to run in
// plain Node. The contact sheets and the picture tests use it, so nobody needs a browser to look at a shot.
// Whole-pixel work only: translate, whole-number scale, clip rectangles, the few blend modes the game uses.

type Rgba = [number, number, number, number];
const NAMED: Record<string, Rgba> = { black: [0, 0, 0, 255], white: [255, 255, 255, 255], transparent: [0, 0, 0, 0], red: [255, 0, 0, 255] };
const colors = new Map<string, Rgba>();

export function parseColor(s: string): Rgba {
  let c = colors.get(s);
  if (c) return c;
  if (s[0] === '#') {
    const h = s.length === 4 ? [...s.slice(1)].map((x) => x + x).join('') : s.slice(1);
    c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(h.length === 8 ? parseInt(h.slice(6), 16) : 255) as Rgba;
  } else if (NAMED[s]) c = NAMED[s]!;
  else {
    const m = /rgba?\(([^)]+)\)/.exec(s);
    if (!m) throw new Error(`softcanvas: colour "${s}"`);
    const v = m[1]!.split(',').map(Number);
    c = [v[0]!, v[1]!, v[2]!, Math.round((v[3] ?? 1) * 255)];
  }
  colors.set(s, c);
  return c;
}

interface State { a: number; op: string; fill: string | SoftPattern; tx: number; ty: number; sx: number; sy: number; clip: [number, number, number, number] | null }
export interface SoftPattern { image: SoftCanvas }

export class SoftContext {
  globalAlpha = 1;
  globalCompositeOperation = 'source-over';
  fillStyle: string | SoftPattern = '#000000';
  strokeStyle = '#000000';
  lineWidth = 1;
  imageSmoothingEnabled = false;
  private tx = 0; private ty = 0; private sx = 1; private sy = 1;
  private clipTo: [number, number, number, number] | null = null;
  private path: [number, number, number, number] | null = null;
  private stack: State[] = [];
  constructor(readonly canvas: SoftCanvas) {}

  save(): void { this.stack.push({ a: this.globalAlpha, op: this.globalCompositeOperation, fill: this.fillStyle, tx: this.tx, ty: this.ty, sx: this.sx, sy: this.sy, clip: this.clipTo }); }
  restore(): void {
    const s = this.stack.pop();
    if (s) { this.globalAlpha = s.a; this.globalCompositeOperation = s.op; this.fillStyle = s.fill; this.tx = s.tx; this.ty = s.ty; this.sx = s.sx; this.sy = s.sy; this.clipTo = s.clip; }
  }
  setTransform(a: number, _b: number, _c: number, d: number, e: number, f: number): void { this.sx = a; this.sy = d; this.tx = e; this.ty = f; }
  translate(x: number, y: number): void { this.tx += x * this.sx; this.ty += y * this.sy; }
  scale(x: number, y: number): void { this.sx *= x; this.sy *= y; }
  beginPath(): void { this.path = null; }
  rect(x: number, y: number, w: number, h: number): void { this.path = this.box(x, y, w, h); }
  clip(): void {
    const p = this.path;
    const c = this.clipTo;
    if (p) this.clipTo = c ? [Math.max(p[0], c[0]), Math.max(p[1], c[1]), Math.min(p[2], c[2]), Math.min(p[3], c[3])] : p;
  }
  private box(x: number, y: number, w: number, h: number): [number, number, number, number] {
    const x0 = Math.round(x * this.sx + this.tx), y0 = Math.round(y * this.sy + this.ty), x1 = Math.round((x + w) * this.sx + this.tx), y1 = Math.round((y + h) * this.sy + this.ty);
    return [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
  }
  createPattern(image: SoftCanvas): SoftPattern { return { image }; }
  createImageData(w: number, h: number): { width: number; height: number; data: Uint8ClampedArray } { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; }
  getImageData(x: number, y: number, w: number, h: number): { width: number; height: number; data: Uint8ClampedArray } {
    const out = this.createImageData(w, h);
    const c = this.canvas;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (x + i < 0 || y + j < 0 || x + i >= c.width || y + j >= c.height) continue;
      const s = ((y + j) * c.width + x + i) * 4;
      for (let k = 0; k < 4; k++) out.data[(j * w + i) * 4 + k] = c.data[s + k]!;
    }
    return out;
  }
  putImageData(img: { width: number; height: number; data: Uint8ClampedArray }, x: number, y: number): void {
    const c = this.canvas;
    for (let j = 0; j < img.height; j++) for (let i = 0; i < img.width; i++) {
      if (x + i < 0 || y + j < 0 || x + i >= c.width || y + j >= c.height) continue;
      const s = ((y + j) * c.width + x + i) * 4;
      for (let k = 0; k < 4; k++) c.data[s + k] = img.data[(j * img.width + i) * 4 + k]!;
    }
  }

  private bounds(b: [number, number, number, number]): [number, number, number, number] {
    const c = this.clipTo ?? [0, 0, this.canvas.width, this.canvas.height];
    return [Math.max(b[0], c[0], 0), Math.max(b[1], c[1], 0), Math.min(b[2], c[2], this.canvas.width), Math.min(b[3], c[3], this.canvas.height)];
  }
  private put(i: number, r: number, g: number, b: number, a: number): void {
    const d = this.canvas.data;
    const da = d[i + 3]!;
    switch (this.globalCompositeOperation) {
      case 'copy': d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a; return;
      case 'destination-in': d[i + 3] = (da * a) / 255; return;
      case 'destination-out': d[i + 3] = (da * (255 - a)) / 255; return;
      case 'source-in': d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = (a * da) / 255; return;
      case 'source-atop': { const k = a / 255; d[i] = d[i]! + (r - d[i]!) * k; d[i + 1] = d[i + 1]! + (g - d[i + 1]!) * k; d[i + 2] = d[i + 2]! + (b - d[i + 2]!) * k; return; }
      case 'source-over': break;
      case 'multiply': case 'screen': case 'overlay': case 'lighter': {
        // Mixed with what lies below, as the canvas standard has it (the ground is opaque wherever the game uses these).
        const how = this.globalCompositeOperation;
        const mix = (top: number, under: number): number => how === 'multiply' ? (top * under) / 255
          : how === 'screen' ? top + under - (top * under) / 255
          : how === 'lighter' ? Math.min(255, top + under)
          : under < 128 ? (2 * top * under) / 255 : 255 - (2 * (255 - top) * (255 - under)) / 255;
        const u = da / 255;
        r += (mix(r, d[i]!) - r) * u; g += (mix(g, d[i + 1]!) - g) * u; b += (mix(b, d[i + 2]!) - b) * u;
        break;
      }
      default: throw new Error(`softcanvas: blend "${this.globalCompositeOperation}"`);
    }
    if (a === 0) return;
    if (a === 255) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; return; }
    const oa = a + (da * (255 - a)) / 255;
    const k = a / oa;
    d[i] = d[i]! + (r - d[i]!) * k; d[i + 1] = d[i + 1]! + (g - d[i + 1]!) * k; d[i + 2] = d[i + 2]! + (b - d[i + 2]!) * k; d[i + 3] = oa;
  }
  clearRect(x: number, y: number, w: number, h: number): void {
    const [x0, y0, x1, y1] = this.bounds(this.box(x, y, w, h));
    for (let j = y0; j < y1; j++) if (x1 > x0) this.canvas.data.fill(0, (j * this.canvas.width + x0) * 4, (j * this.canvas.width + x1) * 4);
  }
  fillRect(x: number, y: number, w: number, h: number): void {
    const [x0, y0, x1, y1] = this.bounds(this.box(x, y, w, h));
    const W = this.canvas.width;
    const f = this.fillStyle;
    if (typeof f === 'string') {
      const [r, g, b, a0] = parseColor(f);
      const a = a0 * this.globalAlpha;
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) this.put((j * W + i) * 4, r, g, b, a);
      return;
    }
    const p = f.image;
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
      const s = ((j % p.height) * p.width + (i % p.width)) * 4;
      this.put((j * W + i) * 4, p.data[s]!, p.data[s + 1]!, p.data[s + 2]!, p.data[s + 3]! * this.globalAlpha);
    }
  }
  drawImage(src: SoftCanvas, ...v: number[]): void {
    const [sx, sy, sw, sh, dx, dy, dw, dh] = v.length === 2 ? [0, 0, src.width, src.height, v[0]!, v[1]!, src.width, src.height] : v.length === 4 ? [0, 0, src.width, src.height, ...v] as number[] : v;
    // (Drawing a canvas onto itself reads the picture as it was.)
    const from = src === this.canvas ? src.data.slice() : src.data;
    const b = this.box(dx!, dy!, dw!, dh!);
    const [x0, y0, x1, y1] = this.bounds(b);
    const kx = sw! / (b[2] - b[0]), ky = sh! / (b[3] - b[1]);
    const flip = this.sx * dw! < 0;
    if (this.globalCompositeOperation === 'copy') this.clearRectRaw();
    for (let j = y0; j < y1; j++) {
      const v0 = Math.floor(sy! + (j + 0.5 - b[1]) * ky);
      if (v0 < 0 || v0 >= src.height) { if (this.globalCompositeOperation === 'destination-in') for (let i = x0; i < x1; i++) this.canvas.data[(j * this.canvas.width + i) * 4 + 3] = 0; continue; }
      for (let i = x0; i < x1; i++) {
        const u = Math.floor(sx! + (flip ? b[2] - i - 0.5 : i + 0.5 - b[0]) * kx);
        if (u < 0 || u >= src.width) continue;
        const s = (v0 * src.width + u) * 4;
        const a = from[s + 3]!;
        if (a === 0 && this.globalCompositeOperation === 'source-over') continue;
        this.put((j * this.canvas.width + i) * 4, from[s]!, from[s + 1]!, from[s + 2]!, a * this.globalAlpha);
      }
    }
  }
  private clearRectRaw(): void { this.canvas.data.fill(0); }
}

export class SoftCanvas {
  data = new Uint8ClampedArray(0);
  private w = 300; private h = 150;
  private ctx: SoftContext | null = null;
  style: Record<string, string> = {};
  constructor(w = 300, h = 150) { this.w = w; this.h = h; this.reset(); }
  private reset(): void { this.data = new Uint8ClampedArray(this.w * this.h * 4); }
  get width(): number { return this.w; }
  set width(v: number) { this.w = Math.max(0, Math.floor(v)); this.reset(); }
  get height(): number { return this.h; }
  set height(v: number) { this.h = Math.max(0, Math.floor(v)); this.reset(); }
  getContext(_kind = '2d'): SoftContext { return (this.ctx ??= new SoftContext(this)); }
  /** '#rrggbb' at a pixel, or null where nothing is painted. */
  at(x: number, y: number): string | null {
    const i = (y * this.w + x) * 4;
    return this.data[i + 3] === 0 ? null : `#${[0, 1, 2].map((k) => this.data[i + k]!.toString(16).padStart(2, '0')).join('')}`;
  }
  /** Average brightness 0..1 (linear light is not needed for spotting jumps). */
  level(): number {
    let sum = 0;
    for (let i = 0; i < this.data.length; i += 4) sum += this.data[i]! * 0.2126 + this.data[i + 1]! * 0.7152 + this.data[i + 2]! * 0.0722;
    return sum / (this.w * this.h) / 255;
  }
}

/** Give this process a `document` that makes software canvases. */
export function installSoftCanvas(): void {
  const g = globalThis as { document?: unknown };
  if (g.document) return;
  g.document = { hidden: false, createElement: (tag: string) => { if (tag !== 'canvas') throw new Error(`softcanvas: <${tag}>`); return new SoftCanvas(); }, addEventListener: () => undefined };
}
