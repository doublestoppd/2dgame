// Pods and eyes: they sit on walls, rock and trunks where an arm runs, never
// on a floor. Pods breathe, and shrink shut when the hero comes near. Eyes
// open as he comes, look at him, and shut before he can touch them: nothing
// here wants a hit, and nothing here answers one.

import { hash, Pix } from '../art/draw';
import { isShut, LIE, objectAt, TREES } from './land';
import type { Net } from './net';
import { INK, strainOf, type Strain } from './strains';

export interface Nest { eye: boolean; /** Foot of a pod, middle of an eye, in map pixels. */ x: number; y: number; look: number; big: boolean; who: number; when: number }

/** How much a cell wants to carry one, 0 = not at all. */
function wants(net: Net, x: number, y: number): number {
  const { land } = net, { map } = land, W = map.width, i = y * W + x;
  if (x < 1 || y < (land.wild ? 1 : 0) || x >= W - 1 || y >= map.height - 1) return 0;
  const kind = land.lie[i]!, s = net.ill[i]!;
  if ((kind !== LIE.climb && kind !== LIE.under) || s < 0.34) return 0;
  // on bare rock, a plain wall or a trunk, with an arm on it or at its foot
  const o = objectAt(map, x, y);
  if (kind === LIE.under && !(land.wild && TREES.test(o))) return 0;
  if (/banner|niche|shelf|front_/.test(o) && !/^front_/.test(o)) return 0;
  for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const q = i + v * W + u; if (land.dear[q] || land.clean[q] || isShut(land.lie[q]!) || land.lie[q] === LIE.mouth) return 0; }
  let fed = false;
  for (let b = 0; b < 3; b++) for (let a = 0; a < 2; a++) if (net.flow[(y * 2 + b) * net.w + x * 2 + a]! > 0) fed = true;
  if (!fed) return 0;
  const open = land.lie[i + W] === LIE.open, beside = land.lie[i + 1] === LIE.open || land.lie[i - 1] === LIE.open;
  if (!open && !beside) return 0;
  const h = hash(x, y, 931);
  return h < (s - 0.22) * (s >= 1 && !land.wild ? 1.2 : 0.8) * strainOf(net.whose[i]!).nests ? 1 - h : 0;
}
/** All of one screen. A nest is the strongest of its neighbourhood, so two never crowd each other. */
export function nestsOf(net: Net, open: number, x0: number, y0: number): Nest[] {
  const out: Nest[] = [], W = net.land.map.width, tx = x0 >> 4, ty = y0 >> 4;
  for (let y = ty; y < ty + 9; y++) for (let x = tx; x < tx + 10; x++) {
    const v = wants(net, x, y), i = y * W + x, who = v > 0 ? net.whose[i]! : 0;
    if (v <= 0 || !((open >> who) & 1)) continue;
    let top = true;
    for (let j = -2; j <= 2 && top; j++) for (let k = -2; k <= 2; k++) if ((j || k) && wants(net, x + k, y + j) > v) { top = false; break; }
    if (!top) continue;
    const s = strainOf(who), l = Math.floor(hash(x, y, 932) * 97), below = net.land.lie[i + W] === LIE.open, wall = net.land.lie[i] === LIE.climb, ill = net.ill[i]!;
    const eye = wall && ill > 0.5 && hash(x, y, 933) < s.eyes, when = Math.min(...[0, 1, 2, 3].map((q) => net.dist[(y * 2 + (q >> 1)) * net.w + x * 2 + (q & 1)]!));
    const side = wall ? 0 : net.land.lie[i + 1] === LIE.open ? 4 : net.land.lie[i - 1] === LIE.open ? -4 : 0;
    out.push({ eye, x: eye ? x * 16 + 6 + (l % 5) : x * 16 + 8 + side, y: eye ? y * 16 + 7 : y * 16 + (below ? 15 : 13), look: l, big: ill > 0.8 && l % 5 < 2, who, when: when === Infinity ? 0 : when });
  }
  return out;
}

// ---------------------------------------------------------------- pictures
export const POD_W = 22, POD_H = 22, EYE_W = 20, EYE_H = 16;
const NESTS: readonly (readonly (readonly [number, number, number])[])[] = [
  [[14.5, 17, 3], [8.5, 20, 5.2], [16.5, 20.4, 3.4]],
  [[7, 17.4, 3.4], [13.5, 20, 5.8], [5.4, 20.6, 2.6]],
  [[11, 17, 4], [6.4, 20, 3.8], [15.6, 20.2, 4.4]],
  [[11, 20, 6.4], [17.6, 20.6, 2.6]],
  [[8, 20, 3.4], [14, 20.4, 3]],
];
/** One pod, foot at (cx, by): a skin with ribs, a seam that opens when it swells. */
function pod(p: Pix, cx: number, by: number, r: number, swell: number, s: Strain, seam: number): void {
  const q = new Pix(p.w, p.h), h = r * 1.25 + swell * 0.6, w = r + swell * 0.5, cy = by - h + 0.5, rim = s.touch === 'moss' || s.touch === '' ? INK.shine : s.own[0];
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const ny = (y + 0.5 - cy) / h, nx = (x + 0.5 - cx) / (w * (1 - 0.34 * Math.max(0, -ny) - 0.1 * Math.max(0, ny - 0.5)));
    const d = nx * nx + ny * ny;
    if (d > 1) continue;
    // (d03: cut in faces like a stone; d02: the ribs fan out from the foot like a shell's)
    const hard = s.touch === 'ore', fx = hard ? Math.round(nx * 1.6) / 1.6 : nx, fy = hard ? Math.round((ny + nx * 0.4) * 1.5) / 1.5 : ny;
    const l = -fx * 0.7 - fy * 0.75, rib = hard ? 1 : s.touch === 'slime' ? Math.abs(((Math.atan2(nx, 1.25 - ny) * 3.4 + 9.5) % 1) - 0.5) * 0.8 : Math.abs((((nx / Math.sqrt(Math.max(0.1, 1 - ny * ny))) * 2.2 + 9.5) % 1) - 0.5);
    q.px(x, y, l > 0.62 && r > 3 ? rim : l > 0.22 ? INK.back : l > -0.35 ? (rib < 0.13 && r > 3.5 ? INK.deep : INK.body) : INK.deep);
  }
  const n = Math.round(h * (seam > 0 ? 1.15 : 0.7)), x0 = Math.round(cx - 0.5), y0 = Math.round(cy - h * 0.62);
  if (r > 3) for (let i = 0; i < n; i++) {
    const x = x0 + (i % 5 === 2 ? 1 : 0), c = i / n;
    q.px(x, y0 + i, seam === 0 ? INK.rim : c > 0.12 && c < 0.85 ? (seam > 1 && c > 0.3 && c < 0.65 ? INK.spark : INK.glow) : INK.rim);
    if (seam > 0 && c > 0.2 && c < 0.75) { q.px(x + 1, y0 + i, seam > 1 ? INK.glow : INK.ember); if (seam > 1 && c > 0.3 && c < 0.6) q.px(x - 1, y0 + i, INK.ember); }
  }
  q.outline(INK.rim);
  q.d.forEach((c, i) => { if (c !== null) p.d[i] = c; });
}
/** Frames: 0 rest, 1 swollen, 2 shrunk back and shut. */
export function paintPods(p: Pix, look: number, frame: number, s: Strain): void {
  const set = NESTS[look % NESTS.length]!;
  // the foot of it: a skirt of small roots
  for (const [cx, by, r] of set) for (let i = -Math.ceil(r + 2); i <= r + 2; i++) if (hash(i + look * 9, by | 0, 911) < 0.75) p.px(cx + i, by + (Math.abs(i) > r ? 1 : 0), hash(i, look, 912) < 0.4 ? INK.body : INK.rim);
  set.forEach(([cx, by, r], i) => pod(p, cx, by, frame === 2 ? r * 0.74 : r, frame === 1 && i !== 0 ? 1 : 0, s, frame === 2 ? 0 : r > 5 ? 1 + frame : 1));
}
/** An eye in a lump of root. `open` 0..3, gaze -1..1 each way. */
export function paintEye(p: Pix, open: number, gx: number, gy: number, big: boolean, s: Strain, seed: number): void {
  const cx = 10, cy = 8, rx = big ? 8.4 : 6.2, ry = big ? 6.6 : 5, rim = s.touch === 'moss' || s.touch === '' ? INK.shine : s.own[0];
  const q = new Pix(EYE_W, EYE_H);
  for (let y = 0; y < EYE_H; y++) for (let x = 0; x < EYE_W; x++) {
    const u = Math.atan2(y + 0.5 - cy, x + 0.5 - cx), lump = 1 + 0.1 * Math.sin(u * 5 + seed) + 0.06 * Math.sin(u * 9 + seed * 2);
    const nx = (x + 0.5 - cx) / (rx * lump), ny = (y + 0.5 - cy) / (ry * lump);
    if (nx * nx + ny * ny > 1) continue;
    const l = -nx * 0.6 - ny * 0.8;
    q.px(x, y, l > 0.66 ? rim : l > 0.2 ? INK.back : l > -0.4 ? INK.body : INK.deep);
  }
  const bx = big ? 6 : 4.3, by = [0.55, big ? 1.7 : 1.3, big ? 3.2 : 2.4, big ? 4.2 : 3.2][open]!;
  for (let y = 0; y < EYE_H; y++) for (let x = 0; x < EYE_W; x++) {
    const nx = (x + 0.5 - cx) / bx, dy = y + 0.5 - cy - 0.2, lim = by * (1 - Math.abs(nx) ** 1.9);
    if (Math.abs(nx) > 1 || Math.abs(dy) > lim + 0.9) continue;
    if (Math.abs(dy) > lim || open === 0) { q.px(x, y, INK.rim); continue; }
    const ix = x + 0.5 - cx - gx * (big ? 2 : 1.3), iy = dy - gy * (big ? 1.4 : 0.9), ir = big ? 2.7 : 2.1, di = Math.hypot(ix, iy);
    q.px(x, y, di < ir ? (Math.abs(ix) < 0.6 ? INK.rim : di > ir - 0.9 ? INK.ember : INK.glow) : dy < -lim + 1.2 ? INK.boneDark : INK.bone);
  }
  if (open > 1) q.px(cx + gx * (big ? 2 : 1.3) - 1.5, cy - 1 + gy, INK.spark);
  q.outline(INK.rim);
  q.d.forEach((c, i) => { if (c !== null) p.d[i] = c; });
}
/** What a nest shows: an eye's lid (0 shut to 3 open) or a pod's frame, for somebody `far` pixels away. */
export function moodOf(o: Nest, far: number, time: number): number {
  if (!o.eye) return far < 32 ? 2 : Math.sin(time * 1.1 + o.look * 1.9 + o.x) > 0.35 ? 1 : 0;
  if ((time * 0.31 + o.look * 0.37) % 1 < 0.04) return 0;
  return far < 24 ? 0 : far < 30 ? 1 : far < 76 ? 3 : far < 86 ? 2 : far < 94 ? 1 : 0;
}
