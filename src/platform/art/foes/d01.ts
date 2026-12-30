// Overgrown Sanctuary: its creatures and what they leave.
import { K, type Pix } from '../draw';
import { eye, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

const MOSS = '#6f9a4a';
const MOSSD = '#3a5a34';
const MOSSL = '#a8c86a';
const MOSSH = '#cfe39a';
const SKIN = '#e8b098';
const SKIND = '#b57a6c';
const DUST = '#c9bca1';

/** A big bare foot, seen from in front; (x, y) = its upper left corner. */
function foot(p: Pix, x: number, y: number, lift = 0): void {
  p.rect(x + 1, y - lift - 2, 2, 2, SKIND);
  p.rect(x, y - lift, 5, 2, SKIN);
  p.px(x + 1, y - lift + 1, SKIND);
  p.px(x + 3, y - lift + 1, SKIND);
}
/** A sole with its toes: it lies on its back. */
function sole(p: Pix, x: number, y: number): void {
  p.rect(x, y, 4, 4, SKIN);
  p.rect(x + 1, y + 2, 2, 2, SKIND);
  for (const i of [0, 2]) p.px(x + i, y - 1, SKIN);
}
/** The one leaf on its head, on a stalk: up like a feather, lying to one side, or nodding. */
function leaf(p: Pix, x: number, y: number, q: 'up' | 'side' | 'nod'): void {
  p.line(x, y, x, y - 2, MOSSD);
  if (q === 'up') { p.poly([x - 1, y - 6, x + 1, y - 7, x + 3, y - 5, x + 1, y - 2, x - 1, y - 3], MOSSL); p.line(x, y - 3, x + 1, y - 6, MOSSD); }
  else if (q === 'side') { p.poly([x, y - 3, x + 3, y - 4, x + 7, y - 2, x + 4, y, x + 1, y - 1], MOSSL); p.line(x + 1, y - 2, x + 5, y - 2, MOSSD); }
  else { p.poly([x, y - 3, x + 2, y - 5, x + 5, y - 5, x + 5, y - 3, x + 3, y - 1, x + 1, y - 1], MOSSL); p.line(x + 1, y - 2, x + 4, y - 4, MOSSD); }
}
/** The shaggy tuft, w x h round (cx, cy): hair hangs over a dark gap, out of which it looks. `face` = the row of the gap, -1: none. */
function tuft(p: Pix, cx: number, cy: number, w: number, h: number, face: number): void {
  const top = cy - h;
  p.ell(cx, cy, w, h, MOSS);
  // The underside, ragged.
  for (let x = Math.ceil(cx - w); x < cx + w; x++) for (let y = Math.floor(cy); y < cy + h + 2; y++) {
    if (p.get(x, y) !== MOSS) continue;
    if (y > cy + h * 0.45 + ((x * 5) % 3) * 0.6) p.px(x, y, '#507a40');
  }
  for (let x = Math.ceil(cx - w) + 1; x < cx + w - 1; x += 3) { const y = cy + h * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / w) ** 2)); p.rect(x, Math.floor(y), 1, 2, '#507a40'); }
  // Wild ends to both sides.
  for (const [dy, n] of [[-1, 1], [2, 1]] as const) { p.px(cx - w - n + 0.5, cy + dy, MOSS); p.px(cx + w + n - 1, cy + dy, '#507a40'); }
  // The light cap, its fringe in locks of different length.
  for (let x = Math.ceil(cx - w); x < cx + w; x++) for (let y = Math.floor(top); y < cy; y++) {
    if (p.get(x, y) !== MOSS) continue;
    if (y < top + h * 0.62 + [1, 2, 0, 2, 1][(x + 5) % 5]! * 0.8 - Math.max(0, x - cx) * 0.25) p.px(x, y, MOSSL);
  }
  for (const [dx, dy] of [[-0.45, 0.34], [-0.2, 0.2], [-0.55, 0.62]] as const) { p.px(cx + dx * w, top + dy * h, MOSSH); p.px(cx + dx * w + 1, top + dy * h, MOSSH); }
  for (const [dx, dy] of [[0.5, 0.75], [0.15, 0.8]] as const) p.px(cx + dx * w, top + dy * h, MOSS);
  if (face >= 0) for (let x = Math.ceil(cx - w * 0.72); x < cx + w * 0.72 - 0.5; x++) { p.rect(x, face, 1, 3, MOSSD); if (x % 3 === 1) p.px(x, face, MOSSL); }
}

// ------------------------------------------------------------- Thorncrawler
const T = { b: '#5f8a3a', d: '#2f4a26', l: '#96b850', belly: '#f0e0a0', thorn: '#b0363c', tip: '#f0a890' };
type P2 = readonly [number, number];
/** Points along a smooth line through `pts`. */
function along(pts: readonly P2[], step = 0.1): P2[] {
  const out: P2[] = [];
  const at = (i: number): P2 => pts[Math.max(0, Math.min(pts.length - 1, i))]!;
  for (let i = 0; i + 1 < pts.length; i++) for (let t = 0; t < 1; t += step) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const f = (k: 0 | 1): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
    out.push([f(0), f(1)]);
  }
  out.push(at(pts.length - 1));
  return out;
}
/** A soft body along a line, lit from the upper left, with rings; `belly` = its under side is pale, on that side of the line. */
function worm(p: Pix, pts: readonly P2[], r: number, belly = 0): void {
  const l = along(pts);
  for (const [x, y] of l) p.ell(x, y, r, r, T.d);
  for (const [x, y] of l) p.ell(x - 0.4, y - 0.5, r - 0.6, r - 0.6, T.b);
  l.forEach(([x, y], i) => {
    const [u, v] = l[Math.min(l.length - 1, i + 1)]!;
    const [q, w] = l[Math.max(0, i - 1)]!;
    const d = Math.hypot(u - q, v - w) || 1;
    if (belly) for (const n of [r - 0.6, r - 1.6]) p.px(x + ((v - w) / d) * n * belly, y - ((u - q) / d) * n * belly, T.belly);
  });
  l.forEach(([x, y], i) => { if (i % 3 === 0) p.px(x - r * 0.35, y - r * 0.55, T.l); });
  for (let i = 5; i < l.length - 3; i += 7) p.line(l[i]![0], l[i]![1] - r * 0.4, l[i]![0], l[i]![1] + r * 0.7, T.d);
}
/** A red thorn at (x, y), pointing along (dx, dy). */
function thorn(p: Pix, x: number, y: number, dx: number, dy: number, n = 3): void {
  p.px(x - dy * 0.9, y + dx * 0.9, T.thorn);
  for (let i = 0; i <= n; i++) p.px(x + dx * i, y + dy * i, i >= n ? T.tip : T.thorn);
}
/** Thorns on the outer side of the line. */
function thorns(p: Pix, pts: readonly P2[], r: number, n: number, side: 1 | -1, long = 3): void {
  const l = along(pts);
  for (let k = 0; k < n; k++) {
    const i = Math.round(((k + 0.7) / (n + 0.4)) * (l.length - 1));
    const [x, y] = l[i]!;
    const [u, v] = l[Math.min(l.length - 1, i + 2)]!;
    const [q, w] = l[Math.max(0, i - 2)]!;
    const d = Math.hypot(u - q, v - w) || 1;
    const nx = ((v - w) / d) * side;
    const ny = (-(u - q) / d) * side;
    thorn(p, x + nx * (r - 0.5), y + ny * (r - 0.5), nx, ny, long);
  }
}
/** Its round head with a yellow cheek, looking left. */
function wormHead(p: Pix, x: number, y: number): void { p.ball(x, y, 3.4, 3.2, T.b, T.d, T.l); p.px(x - 3, y + 1, T.belly); p.px(x - 2, y + 2, T.belly); }
const stubs = (p: Pix, xs: readonly number[], y: number): void => { for (const x of xs) { p.rect(x, y, 2, 2, T.belly); p.px(x + 1, y + 1, '#c8a860'); } };

// ---------------------------------------------------------------- Pod Drummer
const POD = tone('#7fae48');
const DRUM = tone('#b8664a');
const SKINP = '#f0dcb0';

// ------------------------------------------------------------------- Snapvine
const VINE = tone('#4f7a3e');
const LIP = '#8fb45a';
const MAW = '#a83a50';
const TOOTH = '#f0e8c8';
/** The slab it has broken through, with the knot of its root; the foot line is y. */
function slab(p: Pix, x: number, y: number, up = 0): void {
  p.poly([x - 13, y - 2, x - 9, y - 7, x - 2, y - 6 - up, x - 4, y - 1], '#a8a08c');
  p.poly([x - 9, y - 7, x - 2, y - 6 - up, x - 3, y - 5 - up, x - 9, y - 6], '#d8d0b8');
  p.poly([x + 2, y - 5 - up, x + 10, y - 7, x + 13, y - 2, x + 4, y - 1], '#8a8474');
  p.poly([x + 2, y - 5 - up, x + 10, y - 7, x + 10, y - 6, x + 2, y - 4 - up], '#b8b09c');
  p.ball(x, y - 4, 5.4, 4.2, VINE.b, VINE.d, LIP);
  p.line(x - 4, y - 2, x - 8, y - 1, VINE.d);
  p.line(x + 4, y - 2, x + 8, y - 1, VINE.d);
  p.px(x - 2, y - 5, VINE.dd); p.px(x + 2, y - 3, VINE.dd); p.px(x, y - 6, LIP);
}
const link = (p: Pix, x: number, y: number, r = 2.7): void => { p.ball(x, y, r, r, VINE.b, VINE.d, LIP); };
/** The pitcher flower, looking left, middle of its cup at (x, y): `gape` = how far the lid is open. */
function bloom(p: Pix, x: number, y: number, gape: number, bite = false): void {
  // The cup, its throat and the lower row of teeth.
  p.poly([x - 7, y - 1, x + 5, y - 3, x + 7, y, x + 4, y + 5, x - 3, y + 5], VINE.b);
  p.poly([x - 4, y + 3, x + 6, y + 1, x + 4, y + 5, x - 3, y + 5], VINE.d);
  p.poly([x - 7, y - 1, x - 4, y - 1, x - 2, y + 3, x - 4, y + 3], LIP);
  if (gape > 0) {
    p.poly([x - 7, y - 1, x + 5, y - 3, x + 6, y - 3 - gape * 0.4, x - 5, y - 2 - gape], MAW);
    p.poly([x - 4, y - 1, x + 4, y - 3, x + 4, y - 2 - gape * 0.4], '#6e1f38');
  }
  // The lid, with a crest.
  const h = y - 2 - gape;
  p.poly([x - 8, h + 1, x - 6, h - 3, x + 1, h - 4 + gape * 0.3, x + 7, y - 3, x + 5, y - 1 - gape * 0.2], MAW);
  p.poly([x - 7, h - 0, x - 6, h - 3, x + 1, h - 4 + gape * 0.3, x + 3, h - 2 + gape * 0.4, x - 3, h - 1], '#cf6070');
  p.px(x - 5, h - 2, '#f0c8a0'); p.px(x - 2, h - 2, '#f0c8a0'); p.px(x + 1, h - 2 + gape * 0.3, '#f0c8a0');
  if (gape > 1) for (const i of [0, 3, 6]) { p.px(x - 6 + i, y - 2 - i * 0.15, TOOTH); p.px(x - 6 + i, y - 3 - i * 0.15, TOOTH); p.px(x - 6 + i, h + 1 + i * 0.3, TOOTH); p.px(x - 6 + i, h + 2 + i * 0.3, TOOTH); }
  if (bite) for (const i of [0, 2, 4, 6, 8]) p.px(x - 7 + i, y - 1 - i * 0.2, TOOTH);
}

// --------------------------------------------------------------- Husk Sentinel
const BARK = tone('#d2a95c');
const SPROUT = tone('#6fae5a');
const CHAR = '#4a2f22';
const GLOW = '#f1783a';
/** What sat inside: a thin green shoot, all elbows. */
function shoot(p: Pix, q: string): () => void {
  const g = SPROUT;
  if (q === 'lie' || q === 'front_lie' || q === 'back_lie') {
    if (q === 'lie') { p.line(34, 24, 18, 25, g.d); p.line(34, 27, 18, 26, g.d); p.ball(16, 25, 5, 3.2, g.b, g.d, g.l); p.ball(6, 25, 4.4, 3.8, g.b, g.d, g.ll); p.poly([5, 22, 0, 19, 1, 23], g.l); p.line(14, 27, 9, 29, g.b); }
    else if (q === 'front_lie') { p.line(16, 0, 17, 10, g.d); p.line(20, 0, 19, 10, g.d); p.ball(18, 13, 3.4, 5, g.b, g.d, g.l); p.ball(18, 23, 4.8, 4.2, g.b, g.d, g.ll); p.line(15, 12, 9, 16, g.b); p.line(21, 12, 27, 16, g.d); p.poly([18, 27, 14, 30, 17, 30], g.l); }
    else { p.line(16, 29, 17, 20, g.d); p.line(20, 29, 19, 20, g.d); p.ball(18, 16, 3.4, 5, g.b, g.d, g.l); p.ball(18, 7, 4.8, 4.2, g.b, g.d, g.l); p.line(15, 15, 9, 11, g.b); p.line(21, 15, 27, 11, g.d); p.poly([18, 4, 13, 0, 17, 0], g.l); }
    return () => { if (q === 'lie') { p.px(4, 24, K); p.px(6, 26, K); p.px(4, 26, K); p.px(6, 24, K); p.px(5, 25, K); } else if (q === 'front_lie') { p.rect(15, 23, 2, 1, K); p.rect(20, 23, 2, 1, K); p.px(18, 25, K); } };
  }
  const lean = q === 'wind' ? 3 : q === 'attack' ? -4 : 0;
  const s = q === 'walk' ? 2 : 0;
  const y = q === 'hurt' ? 3 : q === 'walk' ? -1 : 0;
  const x = 18 + lean;
  p.line(17, 20, 14 - s, 28, g.d); p.line(20, 20, 23 + s, 28, g.d); p.rect(13 - s, 28, 3, 1, g.d); p.rect(22 + s, 28, 3, 1, g.d);
  p.ball(18 + lean * 0.4, 18 + y, 3.4, 4.6, g.b, g.d, g.l);
  if (q === 'sweep_wind') { p.line(20, 16, 27, 12, g.b); p.line(27, 12, 32, 5, g.b); p.line(20, 17, 27, 13, g.d); p.poly([32, 5, 35, 1, 29, 2], g.l); p.line(15, 16, 10, 19, g.d); }
  else if (q === 'sweep') { p.line(15, 17, 8, 20, g.b); p.line(8, 20, 2, 25, g.b); p.line(15, 18, 8, 21, g.d); p.poly([2, 25, 0, 28, 6, 27], g.l); p.line(21, 16, 27, 14, g.d); }
  else { p.line(15, 16, 9, q === 'wind' ? 9 : 19, g.b); p.line(21, 16, 27, q === 'wind' ? 7 : 13, g.d); }
  p.ball(x, 10 + y, 5, q === 'hurt' ? 3.6 : 4.6, g.b, g.d, g.ll);
  p.poly([x, 7 + y, x - 5, 4 + y, x - 2, 1 + y], g.l); p.poly([x + 1, 7 + y, x + 6, 3 + y, x + 3, 1 + y], g.d);
  return () => {
    if (q === 'hurt') { p.rect(x - 3, 12, 2, 1, K); p.rect(x + 2, 12, 2, 1, K); }
    else for (const e of [x - 3, x + 1]) { p.rect(e, 9 + y, 2, 3, WHITE); p.px(e + (q.startsWith('sweep') ? 0 : 1), 11 + y, K); }
    p.rect(x - 1, 14 + y, 2, 1, K);
    if (q === 'rest') for (const [u, v] of [[7, 28], [27, 28], [29, 29]] as const) p.rect(u, v, 2, 1, CHAR);
  };
}
/** The hollow trunk, a split for a visor; (x, y) moves the upper part. */
function trunk(p: Pix, lean: number, y: number): void {
  const s = BARK;
  p.poly([11 + lean, 8 + y, 14 + lean, 5 + y, 16 + lean, 7 + y, 19 + lean, 3 + y, 21 + lean, 6 + y, 24 + lean, 5 + y, 25 + lean, 9 + y, 26, 25, 22, 26, 18, 25, 13, 27, 10, 25], s.b);
  p.poly([11 + lean, 8 + y, 14 + lean, 5 + y, 14, 25, 10, 25], s.l);
  p.poly([22 + lean, 6 + y, 25 + lean, 9 + y, 26, 25, 22, 26], s.d);
  for (const [x, a, b] of [[13, 10, 22], [16, 17, 25], [20, 16, 24], [23, 11, 20]] as const) p.line(x + lean, a + y, x, b, x < 19 ? s.d : s.dd);
  for (const [x, v] of [[14, 5], [19, 3], [19, 4], [21, 6], [24, 5], [11, 8], [20, 5]] as const) p.px(x + lean, v + y, CHAR);
  p.px(13, 26, CHAR); p.px(24, 25, CHAR);
}
function husk(p: Pix, q: string): () => void {
  const s = BARK;
  if (q === 'feet') { p.poly([11, 24, 16, 23, 16, 30, 10, 30], s.dd); p.poly([20, 23, 25, 24, 26, 30, 20, 30], s.dd); p.rect(12, 23, 4, 2, s.b); p.rect(20, 23, 4, 2, s.d); return () => { for (const [x, y] of [[8, 28], [28, 28], [17, 29]] as const) p.px(x, y, DUST); }; }
  if (q === 'lie') {
    p.poly([1, 21, 4, 18, 33, 18, 35, 22, 34, 28, 5, 29, 0, 26], s.b); p.poly([4, 18, 33, 18, 34, 20, 3, 21], s.ll); p.poly([1, 25, 34, 24, 34, 28, 5, 29], s.d);
    p.line(12, 22, 24, 22, s.d); p.line(16, 25, 30, 25, s.dd); p.line(20, 19, 29, 19, s.b);
    for (const [x, y] of [[0, 23], [0, 26], [2, 19], [1, 21]] as const) p.px(x, y, CHAR);
    p.poly([14, 18, 17, 18, 13, 13, 10, 14], s.b); p.rect(10, 13, 2, 2, CHAR); p.ell(34, 23, 1.6, 4, CHAR);
    return () => { p.rect(6, 21, 3, 6, K); p.px(7, 22, SPROUT.ll); p.px(7, 25, SPROUT.ll); for (const x of [3, 12, 22, 31]) p.rect(x, 29, 2, 1, DUST); };
  }
  if (q === 'front_lie' || q === 'back_lie') {
    const f = q === 'front_lie';
    p.poly([11, 1, 25, 1, 27, 24, 24, 29, 12, 29, 9, 24], s.b); p.poly([11, 1, 14, 1, 13, 28, 12, 29, 9, 24], s.l); p.poly([22, 1, 25, 1, 27, 24, 24, 29, 22, 28], s.d);
    for (const [x, a, b] of [[16, 3, 14], [19, 2, 10], [21, 6, 17]] as const) p.line(x, a, x, b, s.d);
    p.poly([9, 12, 5, 15, 5, 22, 8, 20], s.b); p.poly([27, 12, 31, 15, 31, 22, 28, 20], s.d);
    if (!f) { for (const [x, y] of [[12, 1], [16, 0], [20, 1], [24, 1]] as const) p.rect(x, y, 1, 2, CHAR); return () => { for (const x of [8, 26]) p.rect(x, 28, 3, 1, DUST); }; }
    for (const [x, y] of [[12, 29], [16, 29], [20, 29], [24, 28]] as const) p.px(x, y, CHAR);
    return () => { p.rect(14, 21, 8, 3, K); p.rect(17, 24, 2, 2, K); p.px(15, 22, SPROUT.ll); p.px(20, 22, SPROUT.ll); };
  }
  const hid = q === 'hidden';
  const y = q === 'walk' ? -1 : q === 'hurt' ? 2 : 0;
  const lean = q === 'wind' ? 4 : q === 'sweep_wind' ? 2 : q === 'sweep' ? -2 : q === 'hurt' ? 1 : q === 'attack' ? -4 : 0;
  if (!hid) { const w = q === 'walk' ? 1 : 0; p.rect(12 - w, 24, 4, 5 - w, s.dd); p.rect(20 + w, 24, 4, 5, s.dd); }
  trunk(p, lean, y);
  if (q === 'wind') { p.poly([12, 16, 14, 18, 8, 24, 5, 22], s.b); p.poly([28, 12, 30, 15, 34, 9, 33, 6], s.d); p.rect(5, 22, 3, 2, CHAR); p.rect(32, 5, 3, 2, CHAR); }
  else if (q === 'attack') { p.poly([6, 14, 9, 14, 4, 5, 1, 6], s.b); p.poly([22, 13, 25, 13, 24, 4, 20, 4], s.d); }
  else if (q === 'sweep_wind') { p.poly([26, 13, 28, 18, 35, 12, 35, 3, 31, 4, 31, 10], s.d); p.rect(31, 2, 4, 3, CHAR); p.poly([10, 14, 13, 14, 12, 21, 8, 23], s.b); }
  else if (q === 'sweep') { p.poly([9, 13, 12, 17, 4, 24, 0, 28, 0, 22, 4, 17], s.b); p.rect(0, 26, 4, 2, CHAR); p.poly([25, 14, 28, 14, 31, 19, 29, 22], s.d); }
  else if (!hid) { const h = q === 'hurt' ? -3 : 0; p.poly([8, 13 + y, 11, 13 + y, 10, 22 + h, 7, 24 + h, 6, 20 + h], s.b); p.poly([25, 13 + y, 28, 13 + y, 30, 20 + h, 29, 24 + h, 26, 22 + h], s.d); }
  return () => {
    const x = 15 + lean;
    p.rect(x, 11 + y, 6, 3, K); p.rect(x + 2, 14 + y, 2, 2, K);
    if (hid) return;
    if (q === 'hurt') { p.rect(x, 12 + y, 2, 1, SPROUT.b); p.rect(x + 4, 12 + y, 2, 1, SPROUT.b); return; }
    p.rect(x, 12 + y, 2, 1, SPROUT.ll); p.rect(x + 4, 12 + y, 2, 1, SPROUT.ll);
    p.px(x + 7, 4 + y, GLOW); p.px(x - 5, 6 + y, GLOW);
    // A bird that lived in the arm.
    if (q === 'sweep_wind') { p.rect(27, 1, 3, 2, '#5fa0c8'); p.px(26, 1, GLOW); p.px(30, 0, '#9fd0e8'); p.px(28, 1, K); }
  };
}

export const FOES: FoePainter[] = [
  {
    id: 'd01_mossling', w: 16, h: 18, shadow: 5, noShadow: ['bump'],
    poses: ['rest', 'walk', 'back', 'step', 'bump', 'sit', 'dead', 'peek', 'hurt'],
    paint(p, q) {
      if (q === 'dead' || q === 'peek') {
        // On its back: a flat cushion, both soles up in the air, the leaf lying beside it.
        tuft(p, 8, 13, 6.6, 3.6, -1);
        sole(p, 2, q === 'peek' ? 7 : 5);
        sole(p, 10, 5);
        return () => {
          if (q === 'peek') { p.rect(6, 11, 4, 3, WHITE); p.rect(8, 12, 2, 2, K); p.rect(6, 10, 4, 1, MOSSD); }
          else { p.rect(4, 12, 3, 1, K); p.rect(9, 12, 3, 1, K); p.px(8, 14, SKIND); }
        };
      }
      if (q === 'back') {
        // It sits where it fell, feet stretched out in front, and does not know where it is.
        tuft(p, 8, 10, 6.4, 5, 9);
        leaf(p, 8, 5, 'side');
        sole(p, 1, 13);
        sole(p, 11, 13);
        return () => { for (const x of [4, 9]) { p.px(x, 9, WHITE); p.px(x + 2, 9, WHITE); p.px(x + 1, 10, WHITE); p.px(x, 11, WHITE); p.px(x + 2, 11, WHITE); } };
      }
      if (q === 'bump') {
        // Head first, both feet off the ground behind it.
        p.rect(2, 3, 5, 2, SKIN); p.rect(3, 5, 2, 2, SKIND);
        p.rect(9, 2, 5, 2, SKIN); p.rect(10, 4, 2, 3, SKIND);
        tuft(p, 8, 11, 6.4, 5, 12);
        return () => { p.rect(4, 13, 3, 1, WHITE); p.rect(9, 13, 3, 1, WHITE); p.px(1, 7, MOSSL); p.px(14, 6, MOSSL); p.px(0, 10, MOSSL); };
      }
      const tall = q === 'step' || q === 'sit';
      const y = q === 'walk' ? 9 : q === 'hurt' ? 11 : tall ? 10 : 10;
      foot(p, 2, 15, q === 'step' ? 2 : 0);
      foot(p, 9, 15, q === 'walk' ? 2 : 0);
      tuft(p, 8, y, q === 'hurt' ? 6.8 : 6, q === 'hurt' ? 3.6 : 5, y - 1);
      leaf(p, q === 'walk' ? 7 : 8, y - 4, tall ? 'up' : q === 'hurt' ? 'side' : 'nod');
      return () => {
        const e = y - 1;
        if (q === 'hurt') { for (const x of [4, 9]) { p.px(x, e, WHITE); p.px(x + 1, e + 1, WHITE); p.px(x + 2, e, WHITE); } return; }
        // Two glints under the fringe; before it runs they are wide open.
        for (const x of [5, 9]) {
          if (tall) { p.rect(x - 1, e - 1, 3, 4, WHITE); p.rect(x, e + 1, 1, 2, K); }
          else { p.rect(x, e, 2, 2, WHITE); p.px(x + 1, e + 1, K); }
        }
        if (q === 'step') { p.rect(1, 17, 2, 1, DUST); p.rect(14, 17, 2, 1, DUST); }
      };
    },
  },
  {
    // An inchworm in the shape of a bridge, thorns along its back.
    id: 'd01_thorncrawler', w: 44, h: 20, shadow: 9, noShadow: ['fall'],
    poses: ['rest', 'walk', 'munch', 'arch', 'stretch', 'rear', 'fall', 'ring', 'back', 'back2', 'hurt'],
    paint(p, q) {
      if (q === 'ring') {
        p.ell(22, 12, 6.6, 6.4, T.d); p.ell(21.6, 11.6, 5.8, 5.6, T.b); p.ell(22, 12, 2.6, 2.4, T.d);
        for (let i = 0; i < 11; i++) { const a = i * 0.571; const [c, s] = [Math.cos(a), Math.sin(a)]; thorn(p, 22 + c * 6, 12 + s * 5.8, c, s, 2.4); p.line(22 + c * 3, 12 + s * 3, 22 + c * 5, 12 + s * 5, T.d); }
        for (const [x, y] of [[18, 8], [20, 7], [17, 10]] as const) p.px(x, y, T.l);
        return;
      }
      if (q === 'back' || q === 'back2') {
        const k = q === 'back2' ? 1 : 0;
        const l = [[10, 14], [15, 16], [22, 16.4], [29, 16], [34, 14]] as const;
        worm(p, l, 3, 0);
        p.poly([12, 13, 32, 13, 31, 16, 13, 16], T.belly);
        for (const x of [15, 19, 23, 27, 31]) { p.px(x, 14, '#c8a860'); p.px(x, 15, '#c8a860'); }
        [[14, -1], [17, 1], [27, -1], [30, 1]].forEach(([x, s], i) => { const d = (i + k) % 2 ? 1 : -1; p.line(x!, 12, x! + s! * d, 9, T.belly); p.px(x! + s! * d, 8, '#c8a860'); });
        wormHead(p, 9, 14);
        return () => { p.px(7, 12, K); p.px(9, 14, K); p.px(9, 12, K); p.px(7, 14, K); p.px(8, 13, K); for (const [x, y] of [[4, 6 - k], [10, 4 + k], [15, 5 - k]] as const) { p.px(x, y, '#ffd25a'); p.px(x + 1, y, WHITE); } };
      }
      if (q === 'rear') {
        // Upright on its hind feet, the pale belly to him.
        const l = [[31, 16], [29, 12], [27, 7], [22, 4], [17, 6]] as const;
        worm(p, l, 2.8, 1); thorns(p, l, 2.8, 5, -1);
        wormHead(p, 16, 8); stubs(p, [28, 32], 17); p.rect(20, 8, 2, 2, T.belly); p.rect(22, 11, 2, 1, T.belly);
        return () => { eye(p, 14, 7); p.rect(14, 10, 3, 2, K); p.px(14, 11, WHITE); };
      }
      if (q === 'fall') {
        const l = [[33, 15], [27, 12.5], [18, 12], [9, 13], [4, 15]] as const;
        worm(p, l, 2.8); thorns(p, l, 3, 6, 1, 3);
        wormHead(p, 4, 15); stubs(p, [31, 34], 17);
        return () => { p.rect(2, 14, 2, 1, K); for (const [x, y] of [[0, 18], [7, 18], [13, 18], [20, 18]] as const) p.rect(x, y, 2, 1, DUST); };
      }
      if (q === 'stretch') {
        const l = [[4, 15], [13, 14.4], [22, 14.6], [31, 15], [37, 15]] as const;
        worm(p, l, 2.5); thorns(p, l, 2.5, 5, 1, 2); wormHead(p, 4, 14); stubs(p, [7, 34], 17);
        return () => { eye(p, 2, 13); for (const [x, y] of [[40, 13], [41, 16], [39, 10]] as const) p.rect(x, y, 3, 1, DUST); };
      }
      const high = q === 'arch' ? 4.4 : q === 'walk' ? 7 : q === 'hurt' ? 13 : 10.5;
      const w = q === 'arch' ? 5 : q === 'walk' ? 8 : q === 'hurt' ? 12 : 11;
      const l = q === 'hurt' ? [[11, 15], [15, 12], [20, 15], [26, 12], [32, 15]] as const : [[22 - w, 15.4], [22 - w * 0.75, high + 4], [22, high], [22 + w * 0.75, high + 4], [22 + w, 15.4]] as const;
      worm(p, l, 2.6); thorns(p, l, 2.6, 5, 1, q === 'hurt' ? 1 : 3);
      const hx = 22 - w - 2 + (q === 'munch' ? -1 : 0);
      wormHead(p, hx, q === 'munch' ? 15 : 14); stubs(p, [22 - w + 1, 22 + w - 1], 17);
      return () => {
        if (q === 'hurt') { p.rect(hx - 2, 13, 2, 1, K); return; }
        eye(p, hx - 2, q === 'munch' ? 14 : 13);
        if (q === 'munch') { p.poly([hx - 8, 17, hx - 3, 15, hx - 3, 18], T.l); p.px(hx - 4, 14, T.l); }
        if (q === 'arch') { p.rect(hx - 1, 12, 2, 1, K); p.rect(30, 18, 3, 1, DUST); }
      };
    },
  },
  {
    // A seed pod with sticks and a drum.
    id: 'd01_sporeling', w: 22, h: 22, shadow: 7,
    poses: ['rest', 'walk', 'wind', 'attack', 'flee', 'flee2', 'shut', 'dizzy', 'hurt'],
    paint(p, q) {
      const g = POD;
      const r = DRUM;
      const runs = q === 'flee' || q === 'flee2';
      const dy = q === 'walk' || q === 'flee2' ? -1 : q === 'hurt' ? 2 : q === 'shut' ? 2 : 0;
      const up = q === 'wind';
      const s = q === 'walk' || q === 'flee' ? 2 : q === 'flee2' ? -2 : 0;
      p.rect(8 - s, 18, 2, 3, g.dd); p.rect(12 + s, 18, 2, 3, g.dd);
      p.ball(11, 9 + dy, up ? 6.2 : 5.4, q === 'hurt' ? 4.4 : 5.6, g.b, g.d, g.l);
      if (q === 'shut') {
        // Both leaves pulled down over its face.
        p.poly([11, 4, 4, 8, 3, 16, 8, 17, 11, 12], g.l); p.poly([11, 4, 18, 8, 19, 16, 14, 17, 11, 12], g.d); p.line(11, 5, 7, 14, g.d); p.line(11, 5, 15, 14, g.dd); p.px(11, 3, g.b);
      } else {
        const f = q === 'dizzy' ? 3 : up ? -1 : 0;
        p.poly([11, 5 + dy, 5, 4 + dy + f, 3, 1 + dy + f, 9, 1 + dy], g.l); p.poly([11, 5 + dy, 16, 4 + dy, 19, 1 + dy - f, 13, 0 + dy], g.d); p.px(11, 1 + dy, g.b);
        p.rect(8, 13 + dy, 6, 4, g.d);
      }
      const stick = (a: number, b: number, x: number, y: number): void => { p.line(a, b, x, y, '#efdcb0'); p.px(x, y, '#ffffff'); p.px(x + (x < 11 ? 1 : -1), y, '#ffffff'); };
      if (up) { p.px(5, 11, g.b); p.px(4, 10, g.b); p.px(17, 11, g.d); p.px(18, 10, g.d); stick(4, 9, 2, 5); stick(18, 9, 20, 5); }
      else if (q === 'attack') { p.rect(4, 13, 3, 1, g.b); p.rect(15, 13, 3, 1, g.d); stick(4, 13, 7, 15); stick(18, 13, 15, 15); }
      else if (runs) { p.line(6, 11, 2, 7, g.b); p.line(16, 11, 20, 7, g.d); }
      else if (q === 'dizzy' || q === 'hurt') { p.line(6, 12, 2, 14, g.b); p.line(16, 12, 20, 14, g.d); }
      else if (q !== 'shut') { p.rect(4, 12, 3, 1, g.b); p.rect(16, 11, 2, 1, g.d); stick(4, 12, 6, 15); stick(18, 11, 20, 8); }
      if (!runs) {
        p.rect(5, 16, 12, 4, r.b); p.rect(5, 16, 3, 4, r.l); p.rect(14, 16, 3, 4, r.d); p.ell(11, 16, 6.2, 1.8, SKINP);
        for (let x = 6; x < 16; x += 3) { p.px(x, 18, SKINP); p.px(x + 1, 19, r.dd); }
      }
      return () => {
        if (q === 'shut') { p.px(9, 13, K); p.px(13, 13, K); return; }
        if (q === 'dizzy' || q === 'hurt') { for (const x of [8, 12]) { p.px(x, 9 + dy, K); p.px(x + 1, 10 + dy, K); p.px(x, 11 + dy, K); } p.rect(10, 13 + dy, 2, 1, K); if (q === 'dizzy') for (const [x, y] of [[2, 5], [19, 4], [16, 7], [4, 9]] as const) { p.px(x, y, '#d9c2f0'); p.px(x + 1, y, WHITE); } return; }
        if (runs) { p.rect(8, 9 + dy, 2, 3, WHITE); p.rect(12, 9 + dy, 2, 3, WHITE); p.px(9, 10 + dy, K); p.px(12, 10 + dy, K); p.rect(10, 13 + dy, 2, 2, K); return; }
        eye(p, 8, 9 + dy); eye(p, 12, 9 + dy);
        if (up) { p.px(8, 8 + dy, K); p.px(13, 8 + dy, K); p.rect(9, 12, 4, 2, K); } else p.rect(10, 12 + dy, 2, 1, K);
        if (q === 'attack') { p.rect(8, 9, 2, 2, g.b); p.rect(12, 9, 2, 2, g.b); p.rect(8, 10, 2, 1, K); p.rect(12, 10, 2, 1, K); for (const [x, y] of [[1, 14], [20, 14], [2, 17], [19, 17], [0, 18], [21, 18]] as const) p.px(x, y, WHITE); }
      };
    },
  },
  {
    // A pitcher flower on a neck of links; the neck is put together while it moves (cast/d01.ts).
    id: 'd01_vine_stalker', w: 36, h: 28, shadow: 0,
    poses: ['rest', 'root', 'link', 'head', 'wind', 'wind2', 'snap', 'stuck', 'low', 'hurt'],
    paint(p, q) {
      if (q === 'rest') {
        slab(p, 20, 27); for (const [x, y] of [[21, 19], [23, 15], [22, 11], [18, 8]] as const) link(p, x, y); bloom(p, 11, 8, 0);
        return;
      }
      if (q === 'root' || q === 'hurt') { slab(p, 18, 27, q === 'hurt' ? 2 : 0); return; }
      if (q === 'link') { link(p, 18, 25); return; }
      bloom(p, 18, q === 'wind' || q === 'wind2' ? 22 : 22, q === 'wind' ? 6 : q === 'wind2' ? 8 : q === 'snap' ? 3 : 0, q === 'stuck' || q === 'low');
      return () => {
        if (q === 'stuck') { for (const [x, y] of [[8, 26], [11, 27], [26, 27], [15, 27]] as const) p.rect(x, y, 2, 1, DUST); p.px(19, 17, WHITE); p.px(17, 18, WHITE); }
        if (q === 'wind' || q === 'wind2') p.px(13, 27, '#d8f0a0');
      };
    },
  },
  {
    // A hollow trunk with somebody in it.
    id: 'd01_husk', w: 36, h: 30, shadow: 9, bare: true, noShadow: ['lie', 'front_lie', 'back_lie'],
    poses: ['rest', 'walk', 'hidden', 'wind', 'attack', 'sweep_wind', 'sweep', 'feet', 'lie', 'front_lie', 'back_lie', 'hurt'],
    paint(p, q, bare) {
      if (!bare) return husk(p, q);
      if (q === 'feet') { p.line(16, 20, 14, 28, SPROUT.d); p.line(20, 20, 22, 28, SPROUT.d); p.rect(12, 28, 4, 1, SPROUT.d); p.rect(21, 28, 4, 1, SPROUT.d); return; }
      return shoot(p, q === 'hidden' ? 'rest' : q);
    },
  },
];
export const THINGS: ThingPainter[] = [
  // Two bare feet that run off without the rest.
  {
    id: 'moss_feet', w: 14, h: 8, frames: 2,
    paint(p, f) { foot(p, 1, 5, f ? 2 : 0); foot(p, 8, 5, f ? 0 : 2); },
  },
  // The flower of a Snapvine where it can be struck. (Its picture is drawn with the vine.)
  { id: 'vine_head', w: 14, h: 12, frames: 1, rim: false, paint() {} },
  // What is left of a neck.
  { id: 'vine_links', w: 26, h: 10, frames: 1, paint(p) { for (const [x, y] of [[4, 7], [10, 5], [15, 7], [21, 6]] as const) link(p, x, y, 2.4); } },
  // Six red thorns in a row.
  { id: 'worm_thorns', w: 24, h: 6, frames: 1, paint(p) { for (let i = 0; i < 6; i++) thorn(p, 2 + i * 4, 4, 0.4, -0.9, 2.4); } },
  // The leaf hat of a drummer rolls off.
  { id: 'pod_cap', w: 16, h: 10, frames: 4, paint(p, f) { const u = f % 2 ? 1 : 0; p.poly([8, 6 + u, 2, 5, 0, 1 + u, 6, 2], POD.l); p.poly([8, 6 + u, 14, 5, 15, 1 + u, 9, 1], POD.d); p.ball(8, 7, 3, 2, POD.b, POD.d, POD.l); } },
  // One chip of bark, white with frost along its break.
  { id: 'husk_chip', w: 12, h: 9, frames: 1, paint(p) { p.poly([2, 6, 4, 2, 9, 3, 10, 7], BARK.b); p.line(4, 2, 8, 3, BARK.ll); p.line(3, 6, 9, 7, BARK.d); p.px(4, 3, WHITE); p.px(5, 4, '#bfe9ee'); p.px(7, 5, WHITE); } },
  // Logs, one with a green shoot.
  { id: 'husk_logs', w: 30, h: 14, frames: 1, paint(p) { for (const [x, y, n] of [[2, 8, 14], [14, 5, 13], [9, 10, 16]] as const) { p.rect(x, y, n, 4, BARK.b); p.rect(x, y, n, 1, BARK.ll); p.rect(x, y + 3, n, 1, BARK.d); p.ell(x + n - 0.5, y + 2, 1.6, 2, BARK.dd); } p.line(20, 5, 20, 2, SPROUT.d); p.poly([20, 2, 17, 0, 17, 2], SPROUT.l); p.px(22, 1, SPROUT.b); p.px(21, 2, SPROUT.b); } },
];
