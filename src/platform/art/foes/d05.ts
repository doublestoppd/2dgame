// Buried Citadel: machines that nobody has switched off.
import { hash, K, type Pix } from '../draw';
import { daze, GOLD, limb, thin, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

const COPPER = tone('#c8743a');
const SAND = tone('#d8b878');
const BRASS = tone('#c08a3e');
const STEEL = tone('#4a4450');
const TURQ = '#6fe0d8';
const SPARK = '#ffe066';
const PORCELAIN = tone('#d8d0c8');
const WIRE = tone('#c4703a');
const INK = tone('#34304a');
const SOFT = tone('#7ad0f0');
const COIL = tone('#b8783c');
const PEDESTAL = tone('#8a90a0');
const BLOCK = tone('#c9a86a');
const FACE = tone('#8a4a34');
const DUST = '#cfc0a0';

/** The big key that stands out of its back; `k`: 0 broad, 1 on its edge, 2 aslant. */
function key(p: Pix, x: number, y: number, k: number): void {
  p.rect(x, y + 3, 2, 5, BRASS.d);
  if (k === 1) { p.rect(x, y - 3, 2, 6, BRASS.l); p.px(x + 1, y - 1, BRASS.d); return; }
  const s = k === 2 ? 2 : 0;
  for (const e of [-1, 1]) {
    p.ell(x + 1 + e * 3.4, y + e * s * 0.6, 3, 2.9, GOLD);
    p.ell(x + 1.2 + e * 3.4, y + 0.4 + e * s * 0.6, 2.4, 2.2, BRASS.b);
    p.ell(x + 1 + e * 3.4, y + e * s * 0.6, 1.2, 1.2, STEEL.dd);
  }
  p.rect(x, y - 1, 2, 4, BRASS.b);
}
/** The lean jackal from the side. */
function jackal(p: Pix, q: string): void | (() => void) {
  if (q === 'down') {
    // Run down: head on the floor, one ear hanging, the key still.
    p.ball(19, 24, 8.4, 3.8, BRASS.b, BRASS.d, BRASS.l);
    p.poly([12, 22, 6, 22, 0, 26, 1, 28, 11, 28], BRASS.b);
    p.rect(1, 26, 8, 1, BRASS.d);
    p.poly([9, 22, 9, 15, 12, 21], BRASS.d);
    p.poly([6, 22, 1, 20, 7, 24], BRASS.l);
    limb(p, [[24, 26], [30, 27]], STEEL.l, STEEL.b);
    limb(p, [[14, 27], [9, 28]], STEEL.l, STEEL.b);
    key(p, 19, 13, 0);
    return () => { p.rect(5, 24, 2, 1, K); p.px(3, 29, SPARK); p.px(13, 12, '#8f8790'); p.px(12, 9, '#8f8790'); p.px(14, 7, '#8f8790'); };
  }
  if (q === 'sit' || q === 'scratch') {
    p.poly([11, 14, 17, 11, 25, 22, 24, 28, 13, 28], BRASS.b);
    p.poly([17, 13, 25, 22, 24, 28, 19, 28], BRASS.d);
    p.line(14, 15, 16, 26, BRASS.l);
    p.rect(11, 17, 2, 11, STEEL.l);
    p.rect(12, 17, 1, 11, STEEL.b);
    if (q === 'scratch') limb(p, [[21, 22], [18, 15], [14, 7]], STEEL.l, STEEL.b);
    p.poly([24, 26, 30, 24, 31, 26, 24, 28], BRASS.d);
    key(p, 23, 11, q === 'scratch' ? 1 : 0);
    const t = q === 'scratch' ? 1 : 0;
    p.poly([14, 7 + t, 8, 8 + t, 2, 12 + t, 3, 14 + t, 10, 14 + t, 14, 16], BRASS.b);
    p.rect(3, 13 + t, 7, 1, BRASS.d);
    p.poly([9, 8 + t, 9, 0 + t, 12, 7 + t], BRASS.l);
    p.poly([12, 8 + t, 14, 1 + t, 15, 9 + t], BRASS.d);
    return () => { if (t) p.rect(6, 11, 2, 1, K); else p.rect(6, 10, 2, 2, TURQ); p.px(2, 12 + t, K); if (t) { p.rect(17, 27, 2, 1, GOLD); p.px(16, 5, WHITE); } };
  }
  const rush = q.startsWith('rush');
  const wind = q.startsWith('wind');
  const bite = q === 'bite' || q === 'snap';
  const y = wind ? 4 : rush ? 2 : q === 'hurt' ? 3 : 0;
  const hx = rush ? -1 : q === 'snap' ? -2 : wind ? 3 : 0;
  const hy = y + (wind ? 2 : rush ? 3 : q === 'bite' ? -2 : q === 'snap' ? 2 : 0);
  // Legs: thin rods with a joint.
  const r = q === 'rush' ? [-6, -4, 6, 8] : q === 'rush2' ? [3, 5, -5, -3] : q === 'walk' ? [-2, 2, 2, -1] : wind ? [-3, 0, 2, 4] : [0, 1, 0, 2];
  [[13, 0], [16, 1], [22, 2], [25, 3]].forEach(([x, i]) => {
    const s = r[i!]!;
    const far = i! % 2 === 1;
    const lift = rush ? 3 : 0;
    limb(p, [[x!, 17 + y], [x! + s * 0.5 + (i! > 1 ? 2 : -1), 22 + y * 0.5], [x! + s, 28 - lift]], far ? STEEL.b : STEEL.l, far ? STEEL.d : STEEL.b);
  });
  // Belly narrow, chest deep, three plates.
  p.poly([10, 12 + y, 25, 11 + y, 28, 14 + y, 26, 18 + y, 18, 17 + y, 11, 20 + y], BRASS.b);
  p.poly([11, 17 + y, 18, 15 + y, 27, 16 + y, 26, 18 + y, 18, 17 + y, 11, 20 + y], BRASS.d);
  p.line(16, 12 + y, 17, 17 + y, BRASS.dd);
  p.line(21, 12 + y, 22, 16 + y, BRASS.dd);
  p.rect(11, 12 + y, 4, 1, BRASS.ll);
  p.rect(18, 12 + y, 2, 1, BRASS.ll);
  limb(p, rush ? [[27, 13 + y], [33, 10 + y]] : [[27, 13 + y], [31, 9 + y], [32, 5 + y]], STEEL.l, STEEL.b);
  key(p, 18, 4 + y - (rush ? 1 : 0), q === 'rest' || q === 'wind' || q === 'rush' ? 0 : q === 'wind2' || q === 'hurt' ? 2 : 1);
  // Neck and the long head.
  p.poly([9 + hx, 10 + hy, 14, 11 + y, 14, 18 + y, 10 + hx, 15 + hy], BRASS.b);
  if (bite) {
    const o = q === 'bite' ? 4 : 1;
    p.poly([12 + hx, 6 + hy, 6 + hx, 6 + hy, 0 + hx, 8 + hy - o * 0.5, 1 + hx, 10 + hy - o * 0.5, 8 + hx, 11 + hy, 13 + hx, 13 + hy], BRASS.b);
    p.poly([9 + hx, 11 + hy, 1 + hx, 11 + hy + o, 3 + hx, 13 + hy + o, 11 + hx, 14 + hy], BRASS.d);
  } else {
    p.poly([12 + hx, 6 + hy, 6 + hx, 7 + hy, 0 + hx, 11 + hy, 1 + hx, 13 + hy, 9 + hx, 13 + hy, 13 + hx, 12 + hy], BRASS.b);
    p.rect(1 + hx, 12 + hy, 8, 1, BRASS.d);
  }
  const ear = rush || q === 'hurt' ? 5 : 0;
  p.poly([8 + hx, 7 + hy, 8 + hx + ear, hy - (ear ? -3 : 1), 11 + hx + ear * 0.4, 6 + hy], BRASS.l);
  p.poly([11 + hx, 7 + hy, 12 + hx + ear, hy + (ear ? 5 : 0), 14 + hx, 8 + hy], BRASS.d);
  return () => {
    if (q === 'hurt') p.rect(5 + hx, 9 + hy, 3, 1, K);
    else { p.rect(5 + hx, 8 + hy, 2, 2, wind || rush ? WHITE : TURQ); p.px(5 + hx, 8 + hy, WHITE); }
    p.px(0 + hx, 11 + hy, K);
    if (bite) for (const x of [2, 4, 6]) { p.px(x + hx, 10 + hy - (q === 'bite' ? 1 : 0), WHITE); p.px(x + hx, 12 + hy + (q === 'bite' ? 1 : -1), WHITE); }
    if (wind) { const a = q === 'wind' ? 0 : 1; p.px(12 - a, 3, WHITE); p.px(26 + a, 3, WHITE); p.px(13, 11 + a, SPARK); p.px(27, 7 + a, SPARK); p.rect(27, 28, 4, 1, DUST); }
    if (rush) for (const [x, yy] of [[29, 27], [31, 24], [26, 28]] as const) p.rect(x, yy, 3, 1, DUST);
    if (q === 'snap') { p.px(0, 6 + y, WHITE); p.px(1, 16 + y, WHITE); }
  };
}
/** Seen from in front, or from behind: narrow, tall ears, the key over it. */
function jackalNarrow(p: Pix, q: string): () => void {
  const back = q.startsWith('back');
  const wind = q.endsWith('wind');
  const go = q.endsWith('attack');
  const s = q.endsWith('walk') ? 1 : go ? 2 : 0;
  const y = wind ? 4 : go ? 2 : 0;
  key(p, 16, 4 + y, wind ? 2 : go ? 1 : 0);
  for (const [x, l] of [[12, s], [20, -s]] as const) { p.rect(x, 18 + y, 2, 10 - y - Math.max(0, l), STEEL.l); p.rect(x + 1, 18 + y, 1, 10 - y - Math.max(0, l), STEEL.b); }
  if (wind) { p.rect(9, 26, 3, 2, STEEL.b); p.rect(22, 26, 3, 2, STEEL.b); }
  p.poly([12, 12 + y, 22, 12 + y, 22, 20 + y, 19, 22 + y, 15, 22 + y, 12, 20 + y], BRASS.b);
  p.poly([19, 12 + y, 22, 12 + y, 22, 20 + y, 19, 22 + y], BRASS.d);
  p.rect(13, 13 + y, 2, 4, BRASS.l);
  if (back) {
    p.line(17, 14 + y, 17, 20 + y, BRASS.dd);
    p.poly([11, 11 + y, 11, 5 + y, 14, 10 + y], BRASS.d);
    p.poly([23, 11 + y, 23, 5 + y, 20, 10 + y], BRASS.dd);
    limb(p, [[17, 18 + y], [19, 23 + y], [18, 27]], STEEL.l, STEEL.b);
    return () => { if (go) { p.rect(6, 28, 4, 1, DUST); p.rect(24, 27, 4, 1, DUST); } if (wind) { p.px(9, 6, WHITE); p.px(25, 6, WHITE); } };
  }
  const h = y + (wind ? 3 : go ? 3 : 0);
  p.poly([11, 11 + h, 9, 3 + h, 14, 9 + h], BRASS.l);
  p.poly([23, 11 + h, 25, 3 + h, 20, 9 + h], BRASS.d);
  p.poly([11, 9 + h, 23, 9 + h, 21, 16 + h, 18.5, 21 + h, 15.5, 21 + h, 13, 16 + h], BRASS.b);
  p.poly([19, 9 + h, 23, 9 + h, 21, 16 + h, 18.5, 21 + h, 18, 21 + h], BRASS.d);
  p.rect(13, 9 + h, 5, 1, BRASS.ll);
  return () => {
    const c = wind || go ? WHITE : TURQ;
    p.rect(13, 12 + h, 2, 2, c); p.rect(19, 12 + h, 2, 2, c);
    p.rect(16, 19 + h, 2, 1, K);
    if (go) { p.rect(14, 17 + h, 6, 1, K); p.px(15, 18 + h, WHITE); p.px(18, 18 + h, WHITE); p.rect(6, 28, 4, 1, DUST); p.rect(24, 27, 4, 1, DUST); }
    if (wind) { p.px(9, 5, WHITE); p.px(25, 5, WHITE); }
  };
}

/** One of three quite different bolts: the points from the cap to the floor. */
const ZIGS: readonly (readonly (readonly [number, number])[])[] = [
  [[12, 6], [16, 11], [9, 14], [13, 20]],
  [[12, 6], [7, 11], [15, 15], [11, 20]],
  [[12, 6], [14, 9], [8, 12], [16, 16], [12, 20]],
];
function bolt(p: Pix, pts: readonly (readonly [number, number])[], w: number, c: string): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = pts[i]!;
    const [x, y] = pts[i + 1]!;
    for (let k = 0; k < w; k++) { p.line(a + k - (w >> 1), b, x + k - (w >> 1), y, c); p.line(a + k - (w >> 1), b + 1, x + k - (w >> 1), y + 1, c); }
  }
}
function cap(p: Pix, x: number, y: number): void {
  p.ell(x, y + 1, 4.4, 2.6, PORCELAIN.b);
  p.rect(x - 4, y + 2, 8, 1, PORCELAIN.d);
  p.rect(x - 2, y - 3, 4, 2, PORCELAIN.b);
  p.rect(x - 3, y - 1, 3, 1, '#ffffff');
  p.px(x + 1, y - 3, PORCELAIN.d);
}

/** Seven windings round (16, 13), the `hot` one shining; seen from the side. */
function windings(p: Pix, hot: number): void {
  p.ell(18, 14, 11, 7.4, WIRE.dd);
  for (let i = 0; i < 7; i++) {
    const x = 8 + i * 3;
    const h = [4.4, 6, 7, 7.6, 7.2, 6.2, 4.6][i]!;
    const c = i === hot ? '#fff0b8' : i % 2 ? WIRE.b : WIRE.l;
    for (let y = -h; y < h - 1; y++) {
      const u = Math.round(x + (1 - (y / h) ** 2) * 1.2);
      p.rect(u, 14 + y, 2, 1, i === hot ? c : y > h * 0.45 ? WIRE.d : y < -h * 0.5 ? WIRE.ll : c);
    }
  }
}
/** The two flat mandibles, like the ends of a plug. */
function prongs(p: Pix, x: number, y: number, open: number): void {
  p.rect(x - 7, y - 2 - open, 8, 2, PEDESTAL.l);
  p.rect(x - 7, y - 1 - open, 8, 1, PEDESTAL.d);
  p.rect(x - 7, y + 2 + open, 8, 2, PEDESTAL.b);
  p.rect(x - 7, y + 3 + open, 8, 1, PEDESTAL.d);
}

export const FOES: FoePainter[] = [
  {
    // Half of a pair. The other half stands over there.
    id: 'd05_sand_mite', w: 20, h: 28, shadow: 6,
    poses: ['rest', 'walk', 'look', 'wind', 'attack', 'attack2', 'stamp', 'stomp', 'search', 'grounded', 'hurt'],
    paint(p, q) {
      const x = 10;
      const dy = q === 'walk' ? -1 : q === 'stamp' ? -2 : q === 'stomp' || q === 'hurt' ? 2 : q === 'grounded' ? 1 : 0;
      const lean = q === 'wind' ? 1 : 0;
      const foot = q === 'stamp' ? 8 : q === 'walk' ? 2 : 0;
      // Three thin legs; one of them stamps.
      p.line(x - 2, 20 + dy, x - 4, 26, SAND.dd);
      p.line(x, 20 + dy, x, 26, SAND.dd);
      if (q === 'stamp') { p.line(x + 3, 19, x + 8, 17, SAND.dd); p.rect(x + 7, 14, 2, 4, SAND.d); }
      else { p.line(x + 2, 20 + dy, x + 4, 26 - foot, SAND.dd); p.rect(x + 3, 26 - foot, 3, 1, SAND.dd); }
      p.rect(x - 5, 26, 3, 1, SAND.dd);
      p.poly([x - 3, 7 + dy, x + 3, 7 + dy, x + 5, 21 + dy, x - 5, 21 + dy], SAND.b);
      p.poly([x - 3, 7 + dy, x - 1, 7 + dy, x - 2, 21 + dy, x - 5, 21 + dy], SAND.l);
      p.poly([x + 1, 7 + dy, x + 3, 7 + dy, x + 5, 21 + dy, x + 2, 21 + dy], SAND.d);
      for (const y of [16, 18]) p.rect(x - 5, y + dy, 10, 1, COPPER.b);
      p.rect(x - 1 + lean, 2 + dy, 2, 5, COPPER.b);
      const ball = q === 'attack' || q === 'attack2' || q === 'wind' ? '#ffd48a' : COPPER.b;
      p.ell(x + lean, 3 + dy, 2.8, 2.6, ball);
      p.px(x + lean, 5 + dy, COPPER.d);
      p.px(x + 1 + lean, 4 + dy, COPPER.d);
      p.px(x - 2 + lean, 2 + dy, WHITE);
      return () => {
        p.rect(x - 3, 9 + dy, 6, 5, K);
        if (q === 'grounded' || q === 'hurt') { p.rect(x - 2, 11 + dy, 4, 1, '#a8843e'); if (q === 'grounded') { p.px(x, 0, '#6b5f66'); p.px(x + 1, 1, '#6b5f66'); p.px(x - 2, 1, '#8f8790'); } }
        else {
          const e = q === 'look' ? 1 : q === 'search' ? -2 : 0;
          const big = q === 'stamp' || q === 'stomp' || q === 'search';
          p.rect(x - 1 + e, 10 + dy, big ? 3 : 2, 3, SPARK);
          p.px(x - 1 + e, 10 + dy, WHITE);
          if (q === 'stamp' || q === 'stomp') p.line(x - 3, 9 + dy, x + 2, 10 + dy, K);
        }
        const sparks = q === 'wind' ? [[3, 1], [16, 3], [5, 6]] : q === 'attack' ? [[2, 3], [17, 1], [15, 6], [4, 0]] : q === 'attack2' ? [[4, 5], [16, 5], [1, 1], [14, 0]] : [];
        for (const [u, v] of sparks) { p.px(u!, v!, SPARK); p.px(u! + 1, v!, WHITE); }
        if (q === 'stomp') for (const [u, v] of [[1, 25], [3, 23], [16, 25], [18, 23], [9, 27]] as const) { p.px(u, v, SPARK); p.px(u + 1, v - 1, WHITE); }
        if (q === 'search') { p.px(3, 6, WHITE); p.px(1, 4, WHITE); }
      };
    },
  },
  {
    id: 'd05_dune_skitter', w: 34, h: 30, shadow: 11,
    poses: ['rest', 'walk', 'sit', 'scratch', 'wind', 'wind2', 'rush', 'rush2', 'bite', 'snap', 'down', 'hurt', 'front', 'front_walk', 'front_wind', 'front_attack', 'back', 'back_walk', 'back_wind', 'back_attack'],
    paint: (p, q) => (q.startsWith('front') || q.startsWith('back') ? jackalNarrow(p, q) : jackal(p, q)),
  },
  {
    // A bolt of lightning that has learned to walk.
    id: 'd05_spark_wisp', w: 24, h: 30, shadow: 5,
    poses: ['rest', 'zig1', 'zig2', 'wind', 'cast', 'gone', 'full', 'stick', 'bald', 'bald2', 'hurt'],
    paint(p, q) {
      const i = q === 'zig1' || q === 'bald2' ? 1 : q === 'zig2' || q === 'hurt' ? 2 : 0;
      const z = ZIGS[i]!;
      const [fx, fy] = z[z.length - 1]!;
      const bald = q === 'bald' || q === 'bald2' || q === 'hurt';
      if (q === 'stick') {
        // Frozen: a crooked gray stick with a cap.
        const g = tone('#8f9aa8');
        bolt(p, z, 2, g.b);
        p.line(fx, fy, fx - 4, 28, g.b);
        p.line(fx, fy, fx + 4, 28, g.d);
        p.line(12, 13, 6, 11, g.b);
        p.line(13, 14, 19, 16, g.d);
        cap(p, 12, 5);
        return () => { p.px(10, 9, WHITE); p.px(14, 18, WHITE); p.rect(10, 11, 1, 1, K); p.rect(13, 11, 1, 1, K); };
      }
      const dark = q === 'gone';
      const c = dark ? '#a8843e' : q === 'full' ? '#ffffff' : SPARK;
      const up = q === 'wind' || q === 'full';
      bolt(p, z, dark ? 2 : q === 'full' ? 6 : 4, c);
      // Two forks for legs, two for arms.
      const s = i === 1 ? 1 : 0;
      bolt(p, [[fx, fy], [fx - 3, 24], [fx - 2 - s * 2, 28]], 2, dark ? '#6a4a2a' : '#e09a2a');
      bolt(p, [[fx, fy], [fx + 3, 23], [fx + 2 + s * 2, 28]], 2, dark ? '#6a4a2a' : '#e09a2a');
      const arm = up ? [[[9, 12], [4, 9], [5, 2]], [[15, 12], [20, 9], [19, 2]]] : q === 'cast' ? [[[9, 13], [3, 15], [1, 22]], [[15, 13], [21, 15], [22, 22]]] : [[[9, 13], [4, 14 + s * 3], [2, 17 - s * 4]], [[15, 13], [20, 14 - s * 2], [22, 18 - s * 5]]];
      for (const a of arm) bolt(p, a as [number, number][], 2, dark ? '#6a4a2a' : '#e09a2a');
      if (!bald) cap(p, 12, 5);
      return () => {
        // The white core, and in it two dark eyes, set too close.
        if (!dark) thin(p, z.map(([x, y]) => [x, y + (y < 8 ? 3 : 0)] as const), WHITE, true);
        const [ex, ey] = [i === 1 ? 9 : 12, bald ? 9 : 10];
        if (q === 'hurt') { p.rect(ex - 2, ey, 2, 1, K); p.rect(ex + 1, ey, 2, 1, K); }
        else { p.rect(ex - 2, ey, 1, 2, K); p.rect(ex + 1, ey, 1, 2, K); }
        if (up) { for (const [x, y] of [[5, 1], [19, 1], [1, 6], [22, 6]] as const) { p.px(x, y, WHITE); p.px(x + 1, y, '#ffffff'); } }
        if (q === 'cast') for (const [x, y] of [[1, 24], [22, 24], [4, 28], [19, 28]] as const) { p.px(x, y, WHITE); p.px(x + 1, y - 1, SPARK); }
        if (bald) { p.px(11, 3, SPARK); p.px(13, 2, SPARK); p.px(12, 4, WHITE); }
        if (dark) { p.px(5, 20, SPARK); p.px(18, 6, SPARK); }
      };
    },
  },
  {
    // Its shell is a coil. What it hums at comes to it.
    id: 'd05_shellback', w: 34, h: 26, shadow: 12, bare: true,
    poses: ['rest', 'walk', 'nails', 'hum', 'hum2', 'hum3', 'wind', 'snap', 'run', 'run2', 'stunned', 'hurt', 'front', 'front_walk', 'front_wind', 'front_attack', 'back', 'back_walk', 'back_wind', 'back_attack'],
    paint(p, q, bare) {
      if (q.startsWith('front') || q.startsWith('back')) {
        const back = q.startsWith('back');
        const wind = q.endsWith('wind');
        const go = q.endsWith('attack');
        const s = q.endsWith('walk') || go ? 1 : 0;
        for (const e of [-1, 1]) for (const [y, l] of [[15, 0], [18, 1], [21, 0]] as const) { const o = (l === s ? 1 : 0); limb(p, [[17 + e * 8 - (e < 0 ? 1 : 0), y], [17 + e * 13 - (e < 0 ? 1 : 0), y - 2 + o], [17 + e * 14 - (e < 0 ? 1 : 0), y + 3]], INK.l, INK.b); }
        if (bare) {
          p.ball(17, 15, 8, 7.4, SOFT.b, SOFT.d, SOFT.ll);
          for (const [x, y] of [[4, 6], [27, 5], [7, 2], [24, 1]] as const) { p.poly([x, y, x + 5, y + 1, x + 4, y + 3, x, y + 2], WIRE.b); p.rect(x, y, 3, 1, WIRE.l); }
        } else {
          // From the end one sees the windings one inside the other.
          p.ell(17, 13, 10.4, 9.6, WIRE.d);
          p.ell(16.6, 12.6, 9.4, 8.6, WIRE.b);
          p.ell(16.6, 12.6, 8, 7.2, WIRE.dd);
          p.ell(16.6, 12.6, 7, 6.2, wind ? '#fff0b8' : WIRE.l);
          p.ell(16.6, 12.6, 5.4, 4.8, WIRE.dd);
          p.ell(16.6, 12.6, 4.4, 3.8, WIRE.b);
          p.ell(16.6, 12.6, 2.6, 2.2, INK.d);
          p.px(10, 7, WIRE.ll); p.px(11, 6, WIRE.ll); p.px(12, 5, WIRE.ll);
        }
        if (back) return () => { p.rect(15, 21, 4, 2, INK.b); if (go) { p.rect(3, 24, 4, 1, DUST); p.rect(27, 24, 4, 1, DUST); } };
        p.ball(17, 17, 5.4, 4.4, INK.b, INK.d, INK.l);
        const o = wind ? 4 : go ? 0 : 2;
        for (const e of [-1, 1]) { p.rect(16 + e * (o + 1) + (e < 0 ? -1 : 0), 19, 2, 6, PEDESTAL.l); p.rect(17 + e * (o + 1) + (e < 0 ? -1 : 0), 19, 1, 6, PEDESTAL.d); }
        return () => { p.rect(13, 15, 2, 2, SPARK); p.rect(19, 15, 2, 2, SPARK); if (wind) { p.line(14, 24, 20, 22, SPARK); p.px(17, 23, '#ffffff'); p.px(16, 24, '#ffffff'); } if (go) { p.rect(3, 24, 4, 1, DUST); p.rect(27, 24, 4, 1, DUST); } };
      }
      const run = q === 'run' ? 2 : q === 'run2' ? -2 : q === 'walk' ? 1 : 0;
      const y = q === 'hurt' || q === 'stunned' ? 1 : 0;
      for (const [x, i] of [[11, 0], [16, 1], [22, 0], [27, 1]] as const) { const s = i ? run : -run; limb(p, [[x, 18], [x - 2 + s, 21], [x - 1 + s * 1.5, 24]], i ? INK.b : INK.l, i ? INK.d : INK.b); }
      if (bare) {
        // The windings have sprung apart like a loose spring; below them a soft blue back.
        p.ball(18, 16, 9.4, 5.4, SOFT.b, SOFT.d, SOFT.ll);
        p.px(13, 17, SOFT.d); p.px(19, 15, SOFT.d); p.px(23, 17, SOFT.d);
        for (const [x, h, t] of [[8, 9, -4], [14, 12, -2], [20, 12, 2], [26, 9, 5]] as const) { p.line(x + 1, 13, x + t, 13 - h, WIRE.d); p.line(x + 2, 13, x + t + 1, 13 - h, WIRE.b); p.line(x + t + 1, 13 - h, x + t + 4, 14 - h, WIRE.l); p.line(x + t + 4, 14 - h, x + 4, 14, WIRE.d); }
      } else windings(p, q === 'hum' ? 6 : q === 'hum2' ? 3 : q === 'hum3' ? 0 : -1);
      p.ball(8, 16 + y, 4.6, 4.2, INK.b, INK.d, INK.l);
      prongs(p, 6, 16 + y, q === 'wind' ? 3 : q === 'snap' ? -1 : q.startsWith('hum') ? 1 : 0);
      if (q !== 'hurt' && q !== 'stunned') { p.line(8, 12, 6, 7, INK.l); p.line(6, 7, 3, 6, INK.l); }
      return () => {
        if (q === 'hurt') p.rect(6, 15 + y, 3, 1, K);
        else if (q === 'stunned') { daze(p, 6, 14); p.px(3, 8, GOLD); p.px(9, 6, GOLD); p.px(14, 3, WHITE); }
        else { p.rect(6, 14, 2, 2, SPARK); p.px(6, 14, '#ffffff'); }
        if (q === 'wind') { p.line(0, 13, 1, 16, SPARK); p.line(1, 16, 0, 18, SPARK); p.px(2, 15, '#ffffff'); p.px(2, 17, '#ffffff'); }
        if (q === 'snap') { for (const [x, v] of [[0, 11], [2, 9], [0, 21], [3, 22]] as const) { p.px(x, v, SPARK); p.px(x + 1, v, '#ffffff'); } }
        if (q.startsWith('hum')) for (const [x, v] of [[2, 10], [0, 16], [2, 22]] as const) p.rect(x + (q === 'hum2' ? 1 : 0), v, 3, 1, '#8ff0ff');
        if (q === 'nails') for (const [x, v] of [[1, 21], [3, 22], [5, 21]] as const) { p.rect(x, v, 1, 3, PEDESTAL.l); p.px(x, v, '#ffffff'); }
        if (q.startsWith('run')) { p.rect(29, 24, 4, 1, DUST); p.rect(31, 21, 3, 1, DUST); }
      };
    },
  },
  {
    // A coil on a stone foot; a bronze face slides up and down it.
    id: 'd05_relay_turret', w: 26, h: 38, shadow: 9, bare: true,
    poses: ['rest', 'mid', 'up', 'lit', 'ring', 'cast', 'hurt'],
    paint(p, q, bare) {
      const lit = q === 'lit' || q === 'ring' || q === 'cast';
      // The foot, three steps.
      p.rect(3, 31, 20, 6, PEDESTAL.b);
      p.rect(3, 31, 20, 1, PEDESTAL.l);
      p.rect(17, 32, 6, 5, PEDESTAL.d);
      p.rect(6, 27, 14, 4, PEDESTAL.b);
      p.rect(6, 27, 14, 1, PEDESTAL.ll);
      p.rect(15, 28, 5, 3, PEDESTAL.d);
      // The coil: windings one over the other.
      for (let i = 0; i < 9; i++) {
        const y = 7 + i * 2.3;
        const w = 4 + (i > 6 ? 1 : 0);
        const hot = lit && !bare && i >= (q === 'lit' ? 4 : 0);
        p.rect(13 - w, y, w * 2, 2, bare ? STEEL.b : hot ? '#fff0b8' : i % 2 ? COIL.b : COIL.l);
        p.rect(13 + w - 3, y, 3, 2, bare ? STEEL.d : hot ? SPARK : COIL.d);
        p.px(13 - w, y, bare ? STEEL.l : COIL.ll);
      }
      p.ell(13, 5, 3.4, 3.4, bare ? STEEL.b : lit ? '#8ff0ff' : COIL.b);
      p.px(11, 3, bare ? STEEL.l : '#ffffff');
      // The face: a broad bronze ring, cheeks out to both sides.
      const y = bare ? 24 : q === 'rest' ? 23 : q === 'mid' ? 18 : q === 'lit' ? 13 : q === 'hurt' ? 21 : 11;
      p.ell(13, y, 10.4, 5.6, COIL.d);
      p.ell(12.6, y - 0.6, 9.8, 4.8, COIL.b);
      p.rect(5, y - 4, 9, 1, COIL.ll);
      p.poly([2, y - 2, 0, y - 6, 5, y - 4], COIL.b);
      p.poly([24, y - 2, 26, y - 6, 21, y - 4], COIL.d);
      if (y > 20 && !bare) { p.rect(6, 27, 14, 1, PEDESTAL.ll); p.rect(6, 28, 9, 2, PEDESTAL.b); p.rect(15, 28, 5, 2, PEDESTAL.d); }
      return () => {
        if (bare || q === 'hurt') { daze(p, 7, y - 2); daze(p, 16, y - 2); p.rect(11, y + 2, 4, 1, K); if (bare) { p.px(9, 1, '#8f8790'); p.px(15, 0, '#8f8790'); p.px(12, 1, '#6b5f66'); } }
        else if (q === 'rest') { p.rect(6, y - 1, 5, 1, K); p.rect(15, y - 1, 5, 1, K); }
        else {
          p.rect(6, y - 2, 5, 3, K); p.rect(15, y - 2, 5, 3, K);
          p.rect(7, y - 1, 3, 2, lit ? '#8ff0ff' : GOLD); p.rect(16, y - 1, 3, 2, lit ? '#8ff0ff' : GOLD);
          p.px(8, y, K); p.px(17, y, K);
          if (q === 'cast' || q === 'ring') p.ell(13, y + 3, 2.4, 1.6, K); else p.rect(11, y + 2, 4, 1, K);
        }
        if (lit && !bare) for (const [u, v] of q === 'lit' ? [[6, 26], [19, 24], [5, 20]] as const : [[8, 1], [18, 2], [5, 5], [20, 7]] as const) { p.px(u, v, '#8ff0ff'); p.px(u + 1, v - 1, '#ffffff'); }
      };
    },
  },
  {
    // Two pillars, a beam, and a block on a screw. Where the space is empty is where he should not be.
    id: 'd05_citadel_golem', w: 40, h: 38, shadow: 15,
    poses: ['rest', 'walk', 'brick', 'up', 'up2', 'press', 'push', 'kick', 'apart', 'clap', 'shield', 'hurt'],
    paint(p, q) {
      const c = BLOCK;
      const step = q === 'walk' ? 2 : 0;
      const out = q === 'apart' ? 3 : q === 'clap' ? -3 : q === 'hurt' ? 1 : 0;
      const top = q === 'hurt' ? 2 : 0;
      const by = q === 'up' ? 4 : q === 'up2' ? 3 : q === 'press' ? 22 : q === 'shield' ? 21 : q === 'apart' || q === 'clap' ? 9 : q === 'hurt' ? 16 : 13;
      // The screw.
      for (let y = 5 + top; y < by + 3; y++) { p.rect(18, y, 4, 1, y % 2 ? STEEL.l : STEEL.b); p.px(21, y, STEEL.d); }
      // Pillars: legs and arms at once.
      const pillar = (x: number, lift: number, dark: boolean): void => {
        p.rect(x, 8 + top, 8, 27 - lift - top, c.b);
        p.rect(x, 8 + top, 2, 27 - lift - top, c.l);
        p.rect(x + 6, 8 + top, 2, 27 - lift - top, c.d);
        p.rect(x - 1, 31 - lift, 10, 5, c.b);
        p.rect(x - 1, 31 - lift, 10, 1, c.ll);
        p.rect(x + 6, 32 - lift, 3, 4, c.d);
        p.rect(x, 17, 8, 1, c.d);
        p.rect(x, 25, 8, 1, c.d);
        for (const y of [12, 21]) { p.rect(x + 3, y, 2, 2, dark ? c.dd : c.d); }
      };
      pillar(4 - out, step, false);
      pillar(28 + out, q === 'push' ? 5 : step ? 0 : 0, true);
      // The beam.
      p.rect(3, 3 + top, 34, 6, c.b);
      p.rect(3, 3 + top, 34, 1, c.ll);
      p.rect(3, 8 + top, 34, 1, c.dd);
      p.rect(30, 4 + top, 7, 4, c.d);
      p.rect(15, 1 + top, 10, 3, STEEL.b);
      p.rect(15, 1 + top, 10, 1, STEEL.l);
      for (const x of [7, 12, 26, 32]) p.rect(x, 5 + top, 2, 2, TURQ);
      // The block with the face.
      p.rect(12, by, 16, 13, FACE.b);
      p.rect(12, by, 16, 1, FACE.ll);
      p.rect(12, by, 2, 13, FACE.l);
      p.rect(25, by, 3, 13, FACE.d);
      p.rect(12, by + 11, 16, 2, FACE.dd);
      return () => {
        const e = by + 4;
        const angry = q === 'up' || q === 'up2' || q === 'press' || q === 'push' || q === 'kick' || q === 'apart' || q === 'clap';
        if (q === 'hurt') { p.rect(15, e, 4, 1, K); p.rect(21, e, 4, 1, K); p.rect(17, e + 4, 6, 1, K); }
        else {
          p.rect(15, e - 1, 4, 3, K); p.rect(21, e - 1, 4, 3, K);
          p.rect(16, e, 2, 2, angry ? '#ffe08a' : TURQ); p.rect(22, e, 2, 2, angry ? '#ffe08a' : TURQ);
          if (angry) { p.line(15, e - 2, 18, e - 1, K); p.line(24, e - 2, 21, e - 1, K); }
          p.rect(16, e + 4, 8, 2, K);
          for (const x of [17, 19, 21, 23]) p.px(x, e + 4, WHITE);
        }
        if (q === 'up' || q === 'up2') { for (const y of [22, 27, 32]) { p.px(14, y + (q === 'up2' ? 2 : 0), DUST); p.px(25, y - 1 + (q === 'up2' ? 2 : 0), DUST); } }
        if (q === 'press') { p.rect(9, 36, 6, 1, DUST); p.rect(25, 36, 6, 1, DUST); p.px(12, 34, WHITE); p.px(28, 34, WHITE); }
        if (q === 'push' || q === 'brick') { p.rect(14, 30, 12, 7, K); p.rect(15, 31, 10, 5, c.b); p.rect(15, 31, 10, 1, c.ll); p.rect(22, 32, 3, 4, c.d); }
        if (q === 'clap') { p.line(16, 25, 13, 23, WHITE); p.line(24, 25, 27, 23, WHITE); p.line(20, 24, 20, 28, WHITE); }
        if (q === 'apart') { p.line(13, 26, 16, 26, DUST); p.line(24, 26, 27, 26, DUST); }
      };
    },
  },
];
export const THINGS: ThingPainter[] = [
  // A twin without the other one throws the coil off its own head.
  { id: 'twin_coil', w: 13, h: 10, frames: 2, paint(p, f) { p.ell(6.5, 5, 5, 3.6, '#c8743a'); p.ell(6.5, 5, 2, 1.4, '#4a2a22'); for (let i = 0; i < 3; i++) p.line(3 + i * 3 + f, 2, 2 + i * 3 + f, 8, '#8a4a26'); p.px(4, 2, '#f0c890'); return () => { p.px(f ? 11 : 1, 4, SPARK); p.px(f ? 12 : 0, 5, WHITE); }; } },
  { id: 'spark_cap', w: 12, h: 9, frames: 2, paint(p, f) { cap(p, 6 + f, 4); } },
  {
    // What a spark leaves on the floor where it stood.
    id: 'scorch', w: 24, h: 16, frames: 2, rim: false,
    paint(p, f) {
      p.ell(12, 9, 8, 4.6, '#4a3a34');
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + f * 0.45;
        const r = 5 + hash(i, f, 5) * 4;
        thin(p, [[12 + Math.cos(a) * 2, 9 + Math.sin(a) * 1.4], [12 + Math.cos(a + 0.3) * r * 0.6, 9 + Math.sin(a + 0.3) * r * 0.36], [12 + Math.cos(a) * r, 9 + Math.sin(a) * r * 0.6]], i % 2 ? SPARK : '#e09a2a', true);
      }
      p.ell(12, 9, 2, 1.4, WHITE);
    },
  },
  {
    id: 'brick', w: 14, h: 11, frames: 2,
    paint(p, f) {
      p.rect(1, 2, 12, 8, BLOCK.b); p.rect(1, 2, 12, 2, BLOCK.l); p.rect(10, 4, 3, 6, BLOCK.d); p.rect(1, 9, 12, 1, BLOCK.dd); p.rect(4, 5, 4, 2, TURQ);
      // (Under ice.)
      if (f) { p.rect(1, 2, 12, 2, '#e3ffff'); p.rect(1, 4, 2, 5, '#bfe8ff'); p.rect(11, 4, 2, 6, '#8fc4dc'); p.rect(1, 9, 12, 1, '#8fc4dc'); p.px(4, 4, WHITE); p.px(5, 5, WHITE); p.px(9, 7, '#bfe8ff'); p.px(10, 6, '#bfe8ff'); }
    },
  },
  {
    // It runs into the floor.
    id: 'last_spark', w: 20, h: 12, frames: 2, rim: false,
    paint(p, f) {
      thin(p, f ? [[0, 8], [5, 4], [8, 8], [13, 3], [16, 7], [19, 5]] : [[0, 4], [4, 8], [9, 4], [12, 9], [16, 5], [19, 8]], '#e09a2a', true);
      thin(p, f ? [[1, 7], [5, 3], [8, 7], [13, 2], [16, 6]] : [[1, 5], [4, 7], [9, 3], [12, 8], [16, 4]], '#fff8e0', true);
      p.rect(f ? 12 : 8, f ? 2 : 3, 2, 2, SPARK);
    },
  },
  {
    // The insulators pop off, one after the other.
    id: 'insulators', w: 20, h: 12, frames: 2,
    paint(p, f) { for (const [x, y] of f ? [[4, 6], [10, 8], [16, 5]] as const : [[4, 8], [10, 5], [16, 8]] as const) { p.ell(x, y, 2.6, 2.2, COPPER.b); p.px(x - 1, y - 1, WHITE); p.rect(x - 2, y + 2, 4, 1, SAND.d); } },
  },
  { id: 'jackal_key', w: 14, h: 14, frames: 2, paint: (p, f) => key(p, 6, 4, f) },
  {
    // All seven windings, let out over the floor.
    id: 'coil_wire', w: 30, h: 12, frames: 1,
    paint(p) {
      for (let i = 0; i < 5; i++) { const x = 5 + i * 5; for (let k = 0; k < 24; k++) { const t = (k / 24) * Math.PI * 2; p.px(x + Math.cos(t) * 3.4, 6 + Math.sin(t) * 2.8, k > 12 ? WIRE.l : WIRE.d); } }
      p.line(27, 7, 29, 10, WIRE.b);
    },
  },
  {
    id: 'warden_face', w: 26, h: 12, frames: 1,
    paint(p) { p.ell(13, 6, 10, 4.6, COIL.d); p.ell(12.6, 5.4, 9.4, 4, COIL.b); p.rect(6, 2, 8, 1, COIL.ll); return () => { p.rect(7, 5, 4, 1, K); p.rect(15, 5, 4, 1, K); p.rect(11, 8, 4, 1, K); }; },
  },
  { id: 'last_brick', w: 14, h: 11, frames: 1, paint(p) { p.rect(1, 2, 12, 8, BLOCK.b); p.rect(1, 2, 12, 2, BLOCK.ll); p.rect(10, 4, 3, 6, BLOCK.d); p.rect(1, 9, 12, 1, BLOCK.dd); return () => { p.px(5, 5, K); p.px(8, 5, K); p.rect(5, 7, 4, 1, K); }; } },
];
