// The body of a creature as a picture to work with: whole, cut into pieces,
// or thinned out. A guardian that draws itself is asked to do so once more,
// onto a sheet of our own, so its pieces are really its pieces.

import { BOSSES } from '../../../game/bossapi';
import type { Game } from '../../../game/game';
import { lookOf } from '../../../game/looks';
import type { Actor, Draw } from '../../../game/types';
import { drawSprite, spriteSize } from '../../art';
import { inkOf, type Ramp } from '../palette';
import { BAYER } from '../sprites';
import { bodyAt } from '../effects/strike';

export type Pic = HTMLCanvasElement;
/** A picture and where its top-left corner stands on the map. `foot` = the floor under it. */
export interface Body { img: Pic; x: number; y: number; w: number; h: number; foot: number; key: string }

function sheet(w: number, h: number): CanvasRenderingContext2D {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c.getContext('2d', { willReadFrequently: true })!;
}
/** The newest `cap` things made, by name. */
function keep<T>(m: Map<string, T>, key: string, cap: number, make: () => T): T {
  let v = m.get(key);
  if (v === undefined) {
    if (m.size >= cap) m.delete(m.keys().next().value!);
    m.set(key, (v = make()));
  }
  return v;
}

const HOLLOW = new Set(['d03_burrower', 'd08_betweenwalker', 'd08_veilkeeper']);
export interface Drawn { id: string; frame: number; x: number; y: number; flip: boolean }
/** What a guardian would draw of itself right now, warnings and wards left out. `alive`: as if it still stood. */
export function poseOf(a: Actor, g: Game, time = g.time): Drawn[] {
  const own = BOSSES[String(a.props.boss ?? '')]?.draw;
  const s = spriteSize(a.sprite);
  const plain: Drawn = { id: a.sprite, frame: a.frame, x: a.x + a.w / 2 - s.w / 2, y: a.y + a.h / 2 - s.h / 2, flip: false };
  if (!own) return [plain];
  const out: Drawn[] = [];
  const d: Draw = { time, rect: () => {}, text: () => {}, sprite: (id, frame, x, y, o) => { if (id === a.sprite) out.push({ id, frame, x, y, flip: o?.flip ?? false }); } };
  // (A shade of the actor that has not fallen: the real one is never touched.)
  own(Object.create(a, { dead: { value: false, writable: true }, flash: { value: 0, writable: true } }) as Actor, g, d);
  // (An outline, a mound: the body itself is another picture.)
  const last = out[out.length - 1];
  if (last && last.frame === 2 && HOLLOW.has(String(a.props.boss))) last.frame = 0;
  // (Under water only its shape is seen: here it is always the beast itself.)
  if (last && a.props.boss === 'd02_abyssal_maw') last.frame = Math.max(1, last.frame);
  // Among several alike the last is the true one.
  if (!last && plain.frame === 2) plain.frame = 0;
  return last ? [last] : [plain];
}

const pics = new Map<string, Pic>();
export function bodyOf(a: Actor, g: Game): Body {
  let p: Drawn;
  if (a.type === 'boss') p = poseOf(a, g)[0]!;
  else {
    const b = bodyAt(a);
    p = { id: lookOf(a, g)?.id ?? a.sprite, frame: a.frame, x: b.x, y: b.y, flip: b.flip };
  }
  const s = spriteSize(p.id);
  const key = `${p.id}|${p.frame}|${p.flip}`;
  const img = keep(pics, key, 32, () => {
    const c = sheet(s.w, s.h);
    drawSprite(c, p.id, p.frame, 0, 0, { flip: p.flip });
    // (Without the shadow painted under its feet: that must not turn over with it.)
    const d = c.getImageData(0, 0, s.w, s.h);
    for (let i = 3; i < d.data.length; i += 4) if (d.data[i]! < 128) d.data[i] = 0;
    c.putImageData(d, 0, 0);
    return c.canvas;
  });
  return { img, x: Math.round(p.x), y: Math.round(p.y), w: s.w, h: s.h, foot: Math.round(Math.max(a.y + a.h, p.y + s.h * 0.8)), key };
}

const inked = new Map<string, Pic>();
/** The body's outline in one colour. */
export function inkedBody(b: Body, color: string): Pic {
  return keep(inked, `${b.key}|${color}`, 48, () => {
    const c = sheet(b.w, b.h);
    c.drawImage(b.img, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color;
    c.fillRect(0, 0, b.w, b.h);
    return c.canvas;
  });
}

const toned = new Map<string, Pic>();
/** The body in the shades of one ramp, light and dark where they were: turned to ice, to coal. */
export function tonedBody(b: Body, r: Ramp): Body {
  const key = `${b.key}|=${r.join()}`;
  const img = keep(toned, key, 24, () => {
    const c = sheet(b.w, b.h);
    c.drawImage(b.img, 0, 0);
    const d = c.getImageData(0, 0, b.w, b.h);
    const rgb = r.map((i) => parseInt(inkOf(i).slice(1), 16));
    for (let i = 0; i < d.data.length; i += 4) {
      if (d.data[i + 3] === 0) continue;
      const lum = (d.data[i]! * 0.3 + d.data[i + 1]! * 0.55 + d.data[i + 2]! * 0.15) / 255;
      const n = rgb[Math.max(0, Math.min(rgb.length - 1, Math.floor((1 - Math.min(1, lum * 1.25)) * rgb.length)))]!;
      d.data[i] = (n >> 16) & 255;
      d.data[i + 1] = (n >> 8) & 255;
      d.data[i + 2] = n & 255;
    }
    c.putImageData(d, 0, 0);
    return c.canvas;
  });
  return { ...b, img, key };
}

/** How a body comes apart: lumps, two halves down the middle, two halves along a slant, or a suit of armour (0 helmet, 1 and 2 plates, 3 boots). */
export type Cut = 'lumps' | 'halves' | 'slant' | 'armour';
/** A piece; (ox, oy) is its middle inside the body, `id` which one it is. */
export interface Piece { img: Pic; ox: number; oy: number; w: number; h: number; id: number }
const cuts = new Map<string, Piece[]>();
/** The body in about `n` pieces. `edge`: the colour of the fresh break. */
export function piecesOf(b: Body, cut: Cut, n: number, edge: string | null): Piece[] {
  return keep(cuts, `${b.key}|${cut}|${n}|${edge ?? ''}`, 40, () => {
    const { w, h } = b;
    const c = sheet(w, h);
    c.drawImage(b.img, 0, 0);
    const from = c.getImageData(0, 0, w, h).data;
    // Seeds on a loose grid, so that the pieces are of a size.
    const cols = Math.max(1, Math.round(Math.sqrt((n * w) / h)));
    const rows = Math.max(1, Math.ceil(n / cols));
    const seeds: [number, number][] = [];
    for (let i = 0; i < cols * rows; i++) seeds.push([(((i % cols) + 0.5 + ((i * 7) % 5 - 2) * 0.13) * w) / cols, ((Math.floor(i / cols) + 0.5 + ((i * 3) % 5 - 2) * 0.13) * h) / rows]);
    let top = h;
    let bottom = 0;
    for (let i = 0; i < w * h; i++) {
      if (from[i * 4 + 3]! < 128) continue;
      top = Math.min(top, Math.floor(i / w));
      bottom = Math.floor(i / w);
    }
    // (Split wood shows a broad pale face, everything else a thin edge.)
    const wide = cut === 'halves' ? 2 : 1;
    const of = (x: number, y: number): number => {
      if (cut === 'halves') return x + ((y >> 1) % 3) - 1 < w / 2 ? 0 : 1;
      if (cut === 'slant') return x - w / 2 + (y - h / 2) * 0.9 < 0 ? 0 : 1;
      if (cut === 'armour') return y < top + (bottom - top) * 0.36 ? 0 : y > top + (bottom - top) * 0.8 ? 3 : x < w / 2 ? 1 : 2;
      let best = 0;
      let near = 1e9;
      seeds.forEach(([sx, sy], i) => {
        const d = (x - sx) ** 2 + (y - sy) ** 2;
        if (d < near) {
          near = d;
          best = i;
        }
      });
      return best;
    };
    const box = new Map<number, [number, number, number, number]>();
    const own = new Int16Array(w * h).fill(-1);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (from[(y * w + x) * 4 + 3]! < 128) continue;
        const i = of(x, y);
        own[y * w + x] = i;
        const q = box.get(i);
        if (!q) box.set(i, [x, y, x, y]);
        else {
          q[0] = Math.min(q[0], x);
          q[1] = Math.min(q[1], y);
          q[2] = Math.max(q[2], x);
          q[3] = Math.max(q[3], y);
        }
      }
    }
    const rgb = edge ? parseInt(edge.slice(1), 16) : 0;
    const out: Piece[] = [];
    for (const [i, [x0, y0, x1, y1]] of box) {
      const pw = x1 - x0 + 1;
      const ph = y1 - y0 + 1;
      const s = sheet(pw, ph);
      const img = s.createImageData(pw, ph);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          if (own[y * w + x] !== i) continue;
          const f = (y * w + x) * 4;
          const t = ((y - y0) * pw + x - x0) * 4;
          const right = x + wide < w ? own[y * w + x + wide]! : -1;
          const left = wide > 1 && x >= wide ? own[y * w + x - wide]! : -1;
          const below = y + 1 < h ? own[(y + 1) * w + x]! : -1;
          const broken = edge !== null && ((right >= 0 && right !== i) || (left >= 0 && left !== i) || (below >= 0 && below !== i));
          img.data[t] = broken ? (rgb >> 16) & 255 : from[f]!;
          img.data[t + 1] = broken ? (rgb >> 8) & 255 : from[f + 1]!;
          img.data[t + 2] = broken ? rgb & 255 : from[f + 2]!;
          img.data[t + 3] = 255;
        }
      }
      s.putImageData(img, 0, 0);
      out.push({ img: s.canvas, ox: x0 + pw / 2, oy: y0 + ph / 2, w: pw, h: ph, id: i });
    }
    return out;
  });
}

const thins = new WeakMap<Pic, Pic[]>();
export const THINS = 4;
/** The picture with ever more holes in it: 0 whole, THINS gone. */
export function thinned(img: Pic, step: number): Pic | null {
  if (step <= 0) return img;
  if (step >= THINS) return null;
  let l = thins.get(img);
  if (!l) thins.set(img, (l = []));
  if (!l[step]) {
    const c = sheet(img.width, img.height);
    c.drawImage(img, 0, 0);
    for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) if (BAYER[(y % 4) * 4 + (x % 4)]! < (step * 16) / THINS) c.clearRect(x, y, 1, 1);
    l[step] = c.canvas;
  }
  return l[step]!;
}
