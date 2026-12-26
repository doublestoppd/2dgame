// Light. The world is multiplied by a small light map: the ambient colour of
// the place, with stepped, dithered pools added where something shines. In
// the dark only the pools are left; in a tinted place a lamp gives the true
// colours back. A second pass lets lights glow a little by day as well.

import { VIEW_H, VIEW_W } from '../../core/config';
import { BAYER } from './sprites';

export interface Light {
  x: number;
  y: number;
  r: number;
  color: string;
  /** 0..1: how much of it is added on top of the picture (a glow), besides lighting the dark. */
  glow: number;
}

const stamps = new Map<string, HTMLCanvasElement>();
const BANDS = 3;

/** A pool of light: three flat steps, each edge broken up by a narrow dithered rim. No smooth falloff anywhere. */
function stamp(r: number, color: string): HTMLCanvasElement {
  const key = `${r}|${color}`;
  let m = stamps.get(key);
  if (m) return m;
  if (stamps.size > 220) stamps.clear();
  const size = r * 2 + 1;
  m = document.createElement('canvas');
  m.width = m.height = size;
  const c = m.getContext('2d')!;
  const img = c.createImageData(size, size);
  const n = parseInt(color.slice(1), 16);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = (1 - Math.hypot(x - r, y - r) / (r + 0.5)) * 1.25;
      if (v <= 0) continue;
      const q = Math.min(1, v) * BANDS;
      const low = Math.floor(q);
      const rim = (q - low - 0.72) / 0.28;
      const level = Math.min(BANDS, low + (rim > 0 && BAYER[(y % 4) * 4 + (x % 4)]! / 16 < rim ? 1 : 0));
      if (level === 0) continue;
      const i = (y * size + x) * 4;
      img.data[i] = (n >> 16) & 255;
      img.data[i + 1] = (n >> 8) & 255;
      img.data[i + 2] = n & 255;
      img.data[i + 3] = Math.round((level / BANDS) * 255);
    }
  }
  c.putImageData(img, 0, 0);
  stamps.set(key, m);
  return m;
}

export class LightMap {
  private canvas: HTMLCanvasElement | null = null;
  private list: Light[] = [];
  private n = 0;
  limit = 40;

  begin(): void {
    this.n = 0;
  }
  /** Add a light for this frame. The first ones added win when there are too many. */
  add(x: number, y: number, r: number, color: string, glow: number): void {
    if (this.n >= this.limit) return;
    let l = this.list[this.n];
    if (!l) this.list.push((l = { x: 0, y: 0, r: 0, color: '', glow: 0 }));
    this.n++;
    l.x = x;
    l.y = y;
    // Whole even radii: few stamps, and a flicker is a step.
    l.r = Math.max(2, Math.round(r / 2) * 2);
    l.color = color;
    l.glow = glow;
  }
  get count(): number {
    return this.n;
  }

  /** `ambient`: colour the unlit world is multiplied by ('#ffffff' = plain day). `strength`: how far lights glow here. */
  draw(ctx: CanvasRenderingContext2D, cx: number, cy: number, ambient: string, strength: number): void {
    if (ambient !== '#ffffff') {
      if (!this.canvas) {
        this.canvas = document.createElement('canvas');
        this.canvas.width = VIEW_W;
        this.canvas.height = VIEW_H;
      }
      const c = this.canvas.getContext('2d')!;
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.fillStyle = ambient;
      c.fillRect(0, 0, VIEW_W, VIEW_H);
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.n; i++) this.one(c, this.list[i]!, cx, cy);
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(this.canvas, 0, 0);
    }
    if (strength > 0) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.n; i++) {
        const l = this.list[i]!;
        if (l.glow <= 0) continue;
        ctx.globalAlpha = Math.min(1, l.glow * strength);
        this.one(ctx, l, cx, cy);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  private one(c: CanvasRenderingContext2D, l: Light, cx: number, cy: number): void {
    const x = Math.round(l.x - cx) - l.r;
    const y = Math.round(l.y - cy) - l.r;
    if (x > VIEW_W || y > VIEW_H || x + l.r * 2 < 0 || y + l.r * 2 < 0) return;
    c.drawImage(stamp(l.r, l.color), x, y);
  }
}
