// What stands in the way out of doors, painted as one thing over all its
// tiles: a hedge of dead briars, bracken, a heap of driftwood, and what they
// leave behind. A gate of 4 x 2 tiles is one picture of 4 x 2 tiles, never the
// same tile eight times. It is cut into one piece per tile afterwards, so that
// it can still go tile by tile when it is struck (src/platform/gates.ts).

import { Pix, hash, type SpriteDef } from './draw';

/** How far a picture may reach out of its tiles: to the sides, up, down. */
const SIDE = 4, UP = 8, DOWN = 3;
type Paint = (p: Pix, w: number, h: number, seed: number, f: number) => void;
interface Growth { frames: number; paint: Paint }

const SHADE = 'rgba(31,26,36,0.4)';

/** Coordinates inside a painter: (0,0) is the corner of the first tile. */
const at = (p: Pix, x: number, y: number, c: string | null): void => p.px(Math.round(x) + SIDE, Math.round(y) + UP, c);

/** Points of a bow from (x0,y0) over (cx,cy) to (x1,y1), one per pixel of its way. */
function bow(x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): [number, number][] {
  const n = Math.ceil(Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy));
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const x = Math.round(u * u * x0 + 2 * u * t * cx + t * t * x1), y = Math.round(u * u * y0 + 2 * u * t * cy + t * t * y1);
    const last = out[out.length - 1];
    if (!last || last[0] !== x || last[1] !== y) out.push([x, y]);
  }
  return out;
}

/** A dark line round everything painted, softer on the lit side, and a thin shade on the ground to the right and below. */
function close(p: Pix, ink: string, lit: string): void {
  const src = p.d.slice();
  const has = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < p.w && y < p.h && src[y * p.w + x] != null;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    if (has(x, y)) continue;
    if (has(x - 1, y) || has(x, y - 1)) p.px(x, y, ink);
    else if (has(x + 1, y) || has(x, y + 1)) p.px(x, y, lit);
    else if (has(x - 1, y - 1) || has(x - 2, y - 1) || has(x - 1, y - 2)) p.px(x, y, SHADE);
  }
}

// ---------------------------------------------------------------- dead briars
const STRAW = '#d8b25c', STRAWD = '#9a7234', STRAWL = '#f4e2a0', CHAR = '#2c2024', DEEP = '#4d3626';
const briars: Paint = (p, w, h, seed) => {
  // canes, the far ones first and dark, the near ones pale: each comes out of the ground, bows over the next one and roots again
  interface Cane { y: number; pts: [number, number][]; near: boolean; n: number }
  const canes: Cane[] = [], across = Math.max(2, Math.round(w / 12.5)), rows = Math.max(2, Math.round(h / 8));
  for (let j = 0; j < rows; j++) for (let i = 0; i < across; i++) {
    const n = j * 31 + i, r = (k: number): number => hash(n, k, seed + 17), inset = 1 + Math.floor(r(9) * 4);
    const keep = (x: number): number => Math.max(inset, Math.min(w - 1 - inset, x));
    const y = (h > 16 ? 10 : 7) + (j / (rows - 1)) * (h - (h > 16 ? 13 : 10)) + r(1) * 2 - 1, x = keep(((i + 0.2 + r(2) * 0.6 + (j % 2 ? 0.35 : -0.1)) / across) * w);
    const dir = x < 6 ? 1 : x > w - 6 ? -1 : (i + j) % 2 ? 1 : -1, far = Math.min(w - 4, 17 + r(4) * 13), up = 7 + r(5) * 6;
    const top = Math.max(-2, y - up * 1.6), free = r(6) < 0.36;
    canes.push({ y, n, near: (i + j) % 2 === 0 || rows * across < 7, pts: bow(x, y, keep(x + dir * far * 0.42), top, keep(x + dir * far), free ? Math.max(0, y - up * 0.55) : Math.min(h - 3, y + r(7) * 3)) });
  }
  canes.sort((a, b) => a.y - b.y || (a.near ? 1 : -1));
  for (const c of canes) {
    const r = (k: number): number => hash(c.n, k, seed + 31), [hi, base, lo] = c.near ? [STRAWL, STRAW, STRAWD] : ['#a8834c', '#7d5b36', DEEP], last = c.pts.length - 1;
    // thorns stand off the cane, broad at the foot, now on this side and now on that
    const thorns: [number, number][][] = [];
    for (let i = 3 + Math.floor(r(1) * 2), k = 0; i < last - 1; i += 6, k++) {
      const [x, y] = c.pts[i]!, [ax, ay] = c.pts[Math.max(0, i - 2)]!, [bx, by] = c.pts[Math.min(last, i + 2)]!, l = Math.hypot(bx - ax, by - ay) || 1, s = k % 2 ? 1 : -1;
      const nx = (-(by - ay) / l) * s, ny = ((bx - ax) / l) * s;
      const foot = nx + ny > 0 ? 1 : 0; // the cane is two pixels thick, its second one below or to the right
      thorns.push([1, 2].map((d) => [Math.round(x + nx * (d + foot) - ((bx - ax) / l) * (d - 1) * 0.5), Math.round(y + ny * (d + foot) - ((by - ay) / l) * (d - 1) * 0.5)]));
      const q = c.pts[Math.min(last, i + 1)]!;
      thorns[thorns.length - 1]!.push([Math.round(q[0] + nx * (1 + foot)), Math.round(q[1] + ny * (1 + foot))]);
    }
    const steep = (i: number): boolean => { const a = c.pts[Math.max(0, i - 2)]!, b = c.pts[Math.min(last, i + 2)]!; return Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]); };
    c.pts.forEach(([x, y], i) => { const v = steep(i) ? 1 : 0; for (const [a, b] of [[-1, 0], [0, -1], [1 + v, 0], [0, 2 - v], [1, 1]] as const) at(p, x + a, y + b, CHAR); });
    for (const t of thorns) for (const [x, y] of t) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) at(p, x + a, y + b, CHAR);
    for (const t of thorns) t.forEach(([x, y], k) => at(p, x, y, k === 1 ? (c.near ? '#fff6d8' : '#c9a468') : base));
    c.pts.forEach(([x, y], i) => { const v = steep(i); if (i < last - 1) at(p, v ? x + 1 : x, v ? y : y + 1, lo); at(p, x, y, i % 7 === 5 ? base : i < 2 ? lo : hi); });
  }
  // the shade of the canes on the ground, which shows through between them; nothing leans over the rock beside it
  const src = p.d.slice(), has = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < p.w && y < p.h && src[y * p.w + x] != null;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    if (x < SIDE || x >= SIDE + w || y < UP - 4) { p.px(x, y, null); continue; }
    if (has(x, y) || y < UP + 2) continue;
    let n = 0;
    for (let b = -3; b <= 1; b++) for (let a = -3; a <= 1; a++) if (has(x + a, y + b)) n++;
    if (n > 1) p.px(x, y, n > 5 ? 'rgba(36,24,28,0.6)' : 'rgba(36,24,28,0.36)');
  }
};

// ---------------------------------------------------------------- bracken
const FERN = ['#3f6b3c', '#5c8f46', '#86b655', '#b4d674', '#dcee9c'] as const;
/** One frond: a rib that bows over, and leaflets like the teeth of a comb, shorter to the tip, longer on the lower side. A dark line round it lifts it off the next one. */
function frond(p: Pix, x: number, y: number, dx: number, up: number, size: number, tone: number, sway: number): void {
  const pts = bow(x, y, x + dx * 0.35, y - up * 1.35, x + dx + sway, y - up * 0.45);
  const n = pts.length;
  const flat = Math.abs(dx) >= up * 0.7;
  const tooth = (i: number): number => { const k = i / (n - 1); return k < 0.15 ? 0 : Math.round(size * Math.min(1, k * 3) * Math.min(1, (1 - k) * 1.9 + 0.1)); };
  const each = (i: number, long: number, c: (s: number) => string): void => {
    const [px, py] = pts[i]!;
    // the teeth lean to the tip
    for (let s = -Math.max(0, long - 1); s <= long; s++) { const lean = Math.abs(s) > 1 ? Math.sign(dx) : 0; at(p, flat ? px + lean : px + s, flat ? py + s : py + (Math.abs(s) > 1 ? 1 : 0), c(s)); }
  };
  for (let i = 0; i < n; i++) each(i, tooth(i) + 1, () => FERN[0]);
  for (let i = 0; i < n; i++) if (i % 2 === 0) each(i, tooth(i), (s) => FERN[s < 0 ? tone + 1 : tone]!);
  for (let i = 0; i < n; i++) at(p, pts[i]![0], pts[i]![1], FERN[i < 3 ? 1 : Math.min(4, tone + 1 + (i % 4 === 1 ? 0 : 1))]!);
}
const bracken: Paint = (p, w, h, seed, f) => {
  const sway = f === 0 ? -1 : f === 2 ? 1 : 0;
  // the shade under the leaves
  for (let y = 3; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (Math.hypot(Math.max(0, 5 - x, x - w + 6), Math.max(0, 8 - y, y - h + 6 - 1.5 * Math.sin(x * 0.55 + seed))) < 4 + hash(x >> 1, y >> 1, seed)) at(p, x, y, '#33583a');
  const rows = Math.max(2, Math.round(h / 9)), across = Math.max(1, Math.round(w / 15));
  for (let j = 0; j < rows; j++) for (let i = 0; i < across + (across > 1 ? j % 2 : 0); i++) {
    const r = (k: number): number => hash(i * 7 + j * 31, k, seed + 5);
    const x = Math.max(7, Math.min(w - 8, across === 1 ? 8 + (j % 2 ? 1 : -1) : ((i + (j % 2 ? 0 : 0.5)) / across) * w + r(1) * 4 - 2));
    const y = 11 + (j / (rows - 1)) * (h - 14) + r(2) * 2 - 1;
    const t = r(3) < 0.35 ? 2 : 1, s = r(4) < 0.6 ? sway : 0, big = 0.92 + r(5) * 0.22;
    frond(p, x, y, (r(6) < 0.5 ? -3 : 3), 13 * big, 2, 1, s);
    frond(p, x + 1, y, 9 * big, 9 * big, 3, t, s);
    frond(p, x - 1, y, -9 * big, 10 * big, 3, Math.min(2, t + 1), s);
  }
  close(p, '#24402c', '#335a38');
};

// ---------------------------------------------------------------- driftwood
const drift: Paint = (p, w, h, seed) => {
  // silt the flood left under it
  for (let x = 0; x < w; x++) {
    const high = 3 + 3 * Math.sin((Math.PI * (x + 0.5)) / w) + 1.5 * Math.sin(x * 0.45 + seed);
    for (let y = h - 1 - Math.round(high); y < h - (x < 2 || x > w - 3 ? 2 : 1); y++) at(p, x, y, y === h - 1 - Math.round(high) ? '#9a8a6c' : hash(x >> 1, y, seed) < 0.2 ? '#67583f' : '#7d6c50');
  }
  // logs and branches thrown over each other, the thick ones below
  const n = Math.round((w * h) / 50) + 3;
  for (let i = 0; i < n; i++) {
    const r = (k: number): number => hash(i, k, seed + 41), k = i / (n - 1);
    const thick = k < 0.45 ? 3 : k < 0.8 ? 2 : 1;
    const long = (thick === 3 ? 14 : 11) + r(1) * 7 * Math.min(1.6, w / 22), a = (r(2) - 0.5) * (thick === 3 ? 0.7 : 2) + (i % 2 ? 0.35 : -0.35);
    const cx = long * 0.36 + r(3) * Math.max(1, w - long * 0.72);
    const hump = Math.sin((Math.PI * cx) / w);
    const cy = h - 5 - k * (h - 9) * (0.45 + 0.55 * hump);
    const dx = (Math.cos(a) * long) / 2, dy = (Math.sin(a) * long) / 2;
    const clamp = (v: number): number => Math.max(-2, Math.min(w + 1, v));
    const pts = bow(clamp(cx - dx), cy - dy, cx, cy - r(4) * 3, clamp(cx + dx), Math.min(h - 3, cy + dy));
    for (const [x, y] of pts) for (let j = -1; j <= thick; j++) for (let q = -1; q <= 1; q++) if (j >= 0 && j < thick || q === 0) at(p, x + q, y + j, '#4a4036');
    pts.forEach(([x, y], q) => { for (let j = 0; j < thick; j++) at(p, x, y + j, j === 0 ? (q % 7 === 5 ? '#a89a84' : '#d8ccb4') : j === thick - 1 && thick > 1 ? '#837562' : '#a89a84'); });
    // a sawn or broken end
    if (thick === 3) { const [x, y] = pts[r(5) < 0.5 ? 0 : pts.length - 1]!; at(p, x, y, '#efe6d0'); at(p, x, y + 1, '#c4b59a'); at(p, x, y + 2, '#efe6d0'); }
  }
  for (let i = 0; i < w / 16; i++) { const x = 3 + hash(i, 1, seed + 6) * (w - 7), y = h - 5 - hash(i, 2, seed + 6) * 5; at(p, x, y, '#8cb862'); at(p, x + 1, y, '#6fa857'); at(p, x + 1, y + 1, '#4f8048'); at(p, x + 2, y + 1, '#6fa857'); }
  close(p, '#332c28', '#5a4e42');
};

// ---------------------------------------------------------------- bindweed
/** A curtain of heart-shaped leaves on winding stems, from what is above it down to the ground, with white trumpets. */
const bindweed: Paint = (p, w, h, seed) => {
  for (let y = -5; y < h - 1; y++) for (let x = 0; x < w; x++) if (x > 1.5 + 1.4 * Math.sin(y * 0.6 + seed) && x < w - 2 + 1.4 * Math.sin(y * 0.5 + seed * 2)) at(p, x, y, '#2f5a38');
  for (const x0 of [4, 11]) for (let y = -6; y < h - 1; y++) at(p, x0 + 2 * Math.sin(y * 0.45 + x0), y, '#8a9a4e');
  const leaf = (x: number, y: number, tone: number): void => {
    const c = FERN[tone + 1]!, d = FERN[tone]!, l = FERN[Math.min(4, tone + 2)]!;
    for (const [i, j, q] of [[-2, -1, l], [-1, -1, c], [1, -1, c], [2, -1, d], [-2, 0, l], [-1, 0, l], [0, 0, d], [1, 0, c], [2, 0, d], [-1, 1, c], [0, 1, d], [1, 1, d], [0, 2, d]] as const) at(p, x + i, y + j, q);
    at(p, x - 1, y + 2, '#24482f'); at(p, x + 1, y + 2, '#24482f'); at(p, x, y + 3, '#24482f');
  };
  const n = Math.round((w * (h + 5)) / 24);
  for (let i = 0; i < n; i++) leaf(2.5 + (((i * 0.618 + hash(i, 1, seed) * 0.15) % 1) * (w - 5)), -4 + (i / (n - 1)) * (h - 1), hash(i, 2, seed) < 0.4 ? 2 : 1);
  for (const [x, y] of [[4, -1], [11, 4], [6, 9]] as const) { at(p, x, y - 1, '#ffffff'); at(p, x - 1, y, '#ffffff'); at(p, x, y, '#f6e27a'); at(p, x + 1, y, '#f3dfe6'); at(p, x, y + 1, '#e3c3d2'); }
  close(p, '#1f3a28', '#2f5a38');
};

// ---------------------------------------------------------------- what stays behind
/** Two or three uneven spots to a gate, with the ground whole between them. */
function spots(w: number, h: number, seed: number, room: number): (x: number, y: number) => number {
  const n = Math.max(1, Math.round((w * h) / room));
  const list = Array.from({ length: n }, (_, i) => {
    const r = (k: number): number => hash(i, k, seed + 71);
    const rx = 5 + r(3) * 6;
    return { x: Math.max(rx * 0.9, Math.min(w - rx * 0.9, ((i + 0.5 + (r(1) - 0.5) * 0.7) / n) * w)), y: h * 0.5 + (r(2) - 0.5) * Math.max(3, h - 13), rx, ry: 3 + r(4) * 3.5 };
  });
  return (x, y) => Math.min(...list.map((c) => Math.hypot((x + 0.5 - c.x) / c.rx, (y + 0.5 - c.y) / c.ry))) + (hash(x >> 1, y >> 1, seed) - 0.5) * 0.45;
}
const scorch: Paint = (p, w, h, seed) => {
  const near = spots(w, h, seed, 300);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = near(x, y);
    if (d < 0.62) at(p, x, y, 'rgba(36,27,30,0.5)');
    else if (d < 1) at(p, x, y, 'rgba(52,40,36,0.3)');
    else if (d < 1.25 && hash(x, y, seed + 2) < 0.12) at(p, x, y, 'rgba(52,40,36,0.45)');
    if (d < 0.8 && hash(x, y, seed + 4) < 0.05) { at(p, x, y, '#b9b3ae'); at(p, x + 1, y, '#8a8280'); }
  }
  // a few burnt ends of canes
  for (let i = 0; i < (w * h) / 330; i++) {
    const r = (k: number): number => hash(i, k, seed + 9), x = 2 + r(1) * (w - 8), y = 3 + r(2) * (h - 6);
    if (near(Math.round(x + 2), Math.round(y)) > 1.1) continue;
    for (let j = 0; j < 4; j++) at(p, x + j, y - (r(3) < 0.5 ? j >> 1 : -(j >> 1)), j === 3 ? '#6b4a34' : CHAR);
  }
};
const ash: Paint = (p, w, h, seed) => {
  const near = spots(w, h, seed, 260);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const d = near(x, y), n = hash(x, y, seed + 4);
    if (d < 0.95) at(p, x, y, d < 0.6 ? 'rgba(31,24,28,0.6)' : 'rgba(31,24,28,0.38)');
    if (d < 0.75 && n < 0.13) at(p, x, y, n < 0.06 ? '#a39a92' : '#6d655f');
  }
};
const stubble: Paint = (p, w, h, seed) => {
  const near = spots(w, h, seed, 190);
  // cut stalks stand in tufts; a few cut fronds lie between
  for (let i = 0; i < (w * h) / 26; i++) {
    const x = 1 + Math.floor(hash(i, 1, seed) * (w - 3)), y = 3 + Math.floor(hash(i, 2, seed) * (h - 5)), d = near(x, y);
    if (d > 1.05) continue;
    at(p, x, y, '#5c8f46'); at(p, x, y - 1, '#86b655'); at(p, x, y - 2, i % 3 ? '#dcee9c' : '#f1f3cf'); at(p, x + 1, y + 1, 'rgba(31,46,30,0.35)'); at(p, x, y + 1, '#3f6b3c');
  }
  for (let i = 0; i < Math.max(1, (w * h) / 520); i++) {
    const x = 2 + hash(i, 3, seed) * (w - 11), y = 4 + hash(i, 4, seed) * (h - 7);
    for (let j = 0; j < 7; j++) { at(p, x + j, y + (j >> 2), '#b4d674'); if (j % 2) { at(p, x + j, y - 1 + (j >> 2), '#86b655'); at(p, x + j, y + 1 + (j >> 2), '#5c8f46'); } }
  }
};

export const GROWTH: Readonly<Record<string, Growth>> = {
  'obstacle:roots': { frames: 1, paint: briars },
  'obstacle:brush': { frames: 3, paint: bracken },
  'obstacle:brush:drift': { frames: 1, paint: drift },
  'obstacle:brush:weeds': { frames: 1, paint: bindweed },
  'gate:scorch': { frames: 1, paint: scorch },
  'gate:stubble': { frames: 1, paint: stubble },
  'mark:ash': { frames: 1, paint: ash },
};

const whole = new Map<string, Pix>();
/** The whole picture of `kind` over cols x rows tiles. */
export function growth(kind: string, cols: number, rows: number, seed: number, f = 0): Pix {
  const key = `${kind}|${cols}|${rows}|${seed}|${f}`;
  let p = whole.get(key);
  if (!p) {
    p = new Pix(cols * 16 + SIDE * 2, rows * 16 + UP + DOWN);
    GROWTH[kind]!.paint(p, cols * 16, rows * 16, seed, f);
    whole.set(key, p);
  }
  return p;
}

/** Size of one tile's piece of such a picture, and where it lies against its tile. */
export const PIECE = { w: 16 + SIDE * 2, h: 16 + UP + DOWN, dx: -SIDE, dy: -UP } as const;
/** The piece that belongs to tile (i, j): its own 16 x 16 pixels, and what reaches out of the whole on that side. */
export function growthPiece(p: Pix, kind: string, cols: number, rows: number, seed: number, i: number, j: number, f = 0): void {
  const src = growth(kind, cols, rows, seed, f);
  for (let y = 0; y < PIECE.h; y++) for (let x = 0; x < PIECE.w; x++) {
    if ((x < SIDE && i > 0) || (x >= SIDE + 16 && i < cols - 1) || (y < UP && j > 0) || (y >= UP + 16 && j < rows - 1)) continue;
    p.px(x, y, src.get(i * 16 + x, j * 16 + y));
  }
}
/** The sprite of that piece, registered on first use. Frames as in spellanim.ts: thorns burn from the left in 4 to 7, bracken sways in 0 to 2. */
export function growthSprite(reg: Record<string, SpriteDef>, kind: string, cols: number, rows: number, seed: number, i: number, j: number): string {
  const id = `${kind}#${cols}x${rows}.${seed}.${i}.${j}`;
  if (!reg[id]) {
    const burns = kind === 'obstacle:roots';
    reg[id] = { w: PIECE.w, h: PIECE.h, frames: burns ? 8 : GROWTH[kind]!.frames, paint: (p, f) => { growthPiece(p, kind, cols, rows, seed, i, j, burns ? 0 : f); if (burns && f >= 4) burn(p, f - 4, SIDE, UP); } };
  }
  return id;
}
/** Thorns on fire: the fire crawls from the left (`k` 0 to 3); what it has passed is black and lower. (x0, y0) is the corner of the tile in `p`. */
export function burn(p: Pix, k: number, x0 = 0, y0 = 0): void {
  const edge = [3, 8, 13, 24][k]!;
  p.map((px, py) => {
    const x = px - x0, y = py - y0;
    if (x < edge - 3) return y < 9 || hash(x, y, 5) < 0.25 + k * 0.12 ? null : hash(x, y, 8) < 0.12 ? '#c4552a' : CHAR;
    return x < edge ? (hash(x, y, 9) < 0.5 ? '#f1863a' : CHAR) : undefined;
  });
  const x = [2, 7, 12, 14][k]! + x0, h = k === 3 ? 8 : 13, by = 14 + y0, l = k % 2 ? 1 : -1;
  const fire = (cx: number, t: number, lean: number): void => {
    p.poly([cx - t * 0.4, by, cx - t * 0.36, by - t * 0.4, cx + lean, by - t, cx + t * 0.36, by - t * 0.4, cx + t * 0.4, by], '#b8401f');
    p.poly([cx - t * 0.27, by, cx - t * 0.22, by - t * 0.35, cx + lean * 0.5, by - t * 0.74, cx + t * 0.22, by - t * 0.3, cx + t * 0.27, by], '#f1863a');
    p.poly([cx - t * 0.14, by, cx, by - t * 0.45, cx + t * 0.14, by], '#ffd070');
  };
  fire(x, h, l);
  if (k > 0 && k < 3) fire(x - 4, 7, -l);
}
