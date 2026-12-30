// C7, the bowl: a tin bowl of water put down for a dog. He looks into it and sees himself (both eyes blue); a drop
// falls, and it is Oswin; another, and it is the dog again, one eye blue and one brown. `ground` is the map's floor.

import type { Look } from '../../../game/cinema/types';
import { oswin, at } from './cast';
import { DAY, dogBust, dogHead } from './d_dog';
import { along, hash, INK, mix, noise, RAMPS, Sheet, type Ramp } from './kit';
import { circle, type Env, type Layer, type Shot } from './shot';
import { cut } from './c_props';

const W = 176, H = 152, X = 8, Y = 4;
const CX = 80, CY = 64, R = 58, IN = 51;
/** The two drops, and how long the water takes to settle, in seconds. */
export const DROPS = [1.5, 5.1];
const SETTLE = 0.8;
/** He is sure of himself again, and Oswin shuts his eyes for a moment. */
const SMILES = 7.6, BLINK = 3.7;

const FLOORS: Record<string, { base: Ramp; blades: boolean }> = {
  grass: { base: ['#22493a', '#2c5a41', '#3f7a48', '#6fa552'], blades: true },
  marsh: { base: ['#263e36', '#2f4a3e', '#48684a', '#7a8e58'], blades: true },
  sand: { base: ['#a8865a', '#cfae78', '#e6cc96', '#f4e2b4'], blades: false },
  snow: { base: ['#8fa8bc', '#b8cbd8', '#dfeaf0', '#f8fcff'], blades: false },
};
function floor(p: Sheet, _f: number, look: Look): void {
  const g = FLOORS[String(look.ground ?? 'grass')] ?? FLOORS.grass!;
  const cx = CX + X, cy = CY + Y, mid = mix(g.base[1]!, g.base[2]!, 0.45);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, noise(x, y, 44, 3) * 0.8 + noise(x, y, 14, 4) * 0.2 < 0.5 ? g.base[1]! : mid);
  if (g.blades) for (let i = 0; i < 34; i++) {
    // Tufts: three short blades out of one root.
    const x = hash(i, 1, 7) * W, y = hash(i, 2, 7) * H, c = g.base[2]!;
    p.stroke([x, y, x - 1.6, y - 3, x - 3.6, y - 5], [2, 1.6, 0.6], c); p.stroke([x, y, x + 0.4, y - 4, x, y - 7], [2, 1.6, 0.6], c); p.stroke([x, y, x + 2, y - 3, x + 4, y - 4.6], [2, 1.6, 0.6], c);
  } else for (let i = 0; i < 40; i++) { const x = hash(i, 1, 7) * W, y = hash(i, 2, 7) * H; p.rect(x, y, 3, 2, g.base[0]!); p.rect(x, y, 2, 1, g.base[3]!); }
  // The bowl's shadow falls away from the light.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = Math.hypot(x - cx - 7, y - cy - 9) / (R + 3); if (q < 1) p.px(x, y, mix(p.get(x, y)!, '#141c28', 0.5)); }
}
const TIN: Ramp = ['#3f4650', '#69737c', '#9aa6ab', '#cdd8d8', '#f4faf6'];
/** Its one dent, at the upper right, and how deep it goes in at angle `a`. */
const DENT = -0.62;
const dent = (a: number): number => 5 * Math.exp(-(((a - DENT) / 0.17) ** 2));
function rim(p: Sheet, _f: number, look: Look): void {
  const cx = CX + X, cy = CY + Y;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, a = Math.atan2(dy, dx), k = dent(a), q = Math.hypot(dx, dy);
    // The side of the bowl shows below its edge at the lower right.
    const o = Math.hypot(dx - 3.4, dy - 4.2);
    if (q > R - k && o < R) { p.px(x, y, o > R - 1.2 ? INK : dx > dy * 1.4 ? TIN[1]! : TIN[0]!); continue; }
    if (q > R - k || q < IN - k * 0.7) continue;
    const v = (q - IN + k * 0.7) / (R - IN - k * 0.3), lit = Math.cos(a + 2.35);
    if (q > R - k - 1 || q < IN - k * 0.7 + 1) { p.px(x, y, INK); continue; }
    // A rolled edge in flat steps: bright on the outer side towards the light and on the inner side away from it.
    const tone = k > 2.2 && a > DENT ? 4 : k > 1.2 ? 0.4 : 2 + (v > 0.5 ? lit : -lit) * 1.9;
    p.px(x, y, TIN[Math.max(0, Math.min(4, Math.round(tone)))]!);
  }
  p.rect(cx - 41, cy - 38, 4, 2, '#ffffff');
  // Five clumps of grass stand round it; the near ones cross the edge.
  const g = FLOORS[String(look.ground ?? 'grass')] ?? FLOORS.grass!;
  if (g.blades) for (const [ox, oy, n, tall] of [[-43, 65, 6, 26], [8, 78, 4, 17], [50, 62, 5, 24], [-66, -14, 4, 20], [69, -20, 5, 22]] as const) {
    cut(p, (t) => {
      for (let i = 0; i < n; i++) {
        const u = n < 2 ? 0 : (i / (n - 1)) * 2 - 1, h = tall * (0.62 + 0.38 * hash(i, n, tall)) * (1 - Math.abs(u) * 0.25), x = cx + ox + u * 5, y = cy + oy + Math.abs(u) * 2, tip = x + u * h * 0.5 + 2;
        t.stroke([x, y, x + u * 2, y - h * 0.55, tip, y - h], [4, 3, 0.8], g.base[i % 2 ? 1 : 2]!); t.stroke([x - 0.8, y, x + u * 2 - 0.8, y - h * 0.55, tip - 0.4, y - h], [1.2, 1.2, 0.5], g.base[3]!);
      }
    }, g.base[0]!);
  }
}

// ----------------------------------------------------------- reflections
/** The sky above, upside down behind the face, and the colour of the water over everything. */
function under(p: Sheet): void {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, along(['#4a7f9c', '#6aa3b8', '#8fc4cc', '#b8e0dc'], 0.95 - Math.hypot(x - X - 60, y - Y - 40) / 92, x, y, 0.07));
  p.cloud(56, 38, 40, 12, ['#9fcbd0', '#cbe6e2', '#eef8f4'], 5); p.cloud(130, 52, 34, 9, ['#8fc0c8', '#bcdedc', '#e2f2ee'], 9);
}
/** Water lies over whatever is in it: cooler; the rim throws its shadow in from the light, and the near side is deep. */
function wet(p: Sheet): void {
  p.tint('#4a8aa4', 0.2);
  const memo = new Map<string, string>(), dim = (c: string, k: number): string => { const id = c + k; let v = memo.get(id); if (!v) memo.set(id, (v = mix(c, '#1d3f58', k))); return v; };
  p.map((x, y, c) => {
    const dx = x - CX - X, dy = y - CY - Y, rimmed = Math.hypot(dx - 6, dy - 9) > IN - 1, low = dy + (dx * dx) / 160 + (((x + y) & 1) ? 1.5 : 0);
    return rimmed ? dim(c, 0.4) : low > 40 ? dim(c, 0.36) : low > 27 ? dim(c, 0.18) : undefined;
  });
}
/** The dog, as he sees himself. f 0: both eyes blue; 1: one; 2: and he is sure of it, and his dark ear lifts. */
function dogIn(p: Sheet, f: number): void {
  under(p);
  const t = new Sheet(W, H), at = [CX + X - 2, CY + Y, 1.3, 0] as const;
  dogBust(t, ...at, DAY, INK);
  // The eye on the left of the picture, his right one, stays blue.
  dogHead(t, ...at, DAY, { left: 'blue', right: f === 0 ? 'blue' : 'brown', unsure: f < 2, ears: f === 2 ? [0.6, 1] : [0, 0] }, INK);
  p.lay(t);
  wet(p);
}
function oswinIn(p: Sheet, shut: number): void {
  under(p);
  const K = 1.5, t = new Sheet(W, H), ox = CX + X - 32 * K, oy = CY + Y - 35 * K;
  const u = (x: number): number => ox + x * K, v = (y: number): number => oy + y * K, q = (pts: number[]): number[] => pts.map((n, i) => (i % 2 ? v(n) : u(n)));
  oswin(at(t, ox, oy, K));
  // The robe goes on down past the edge of the bowl.
  t.poly(q([4, 63, 60, 63, 64, 80, 0, 80]), RAMPS.robe[2]); t.poly(q([4, 63, 15, 63, 12, 80, 0, 80]), RAMPS.robe[3]); t.poly(q([48, 63, 60, 63, 64, 80, 50, 80]), RAMPS.robe[1]);
  // The hat is off. Under it: a high bald forehead, thin white hair standing up at the sides.
  t.map((_x, y) => (y < v(30.5) ? null : undefined));
  const [s0, s1, s2, s3] = RAMPS.oldSkin, [b0, b1, b2, b3] = RAMPS.beard;
  // Four or five thick locks a side, out of the temples.
  for (const m of [0, 1]) {
    const side = (pts: number[]): number[] => q(pts.map((n, i) => (m && i % 2 === 0 ? 64 - n : n)));
    t.blob(side([20, 38, 13, 34, 12, 26, 15, 18, 21, 15, 22, 28]), m ? b0 : b1);
    for (const l of [[20, 17, 13, 13, 7, 14], [18, 21, 10, 19, 3.6, 21.6], [18, 26, 9, 26, 3, 30], [18, 31, 10, 32.6, 6, 37]]) { t.stroke(side(l), [9, 7.4, 1], m ? b1 : b2); t.stroke(side(l.map((n, j) => (j % 2 ? n - 1.4 : n))), [1.4, 2, 0.6], m ? b2 : b3); }
  }
  t.blob(q([17, 35, 17, 24, 20, 14, 26, 8.6, 33, 7.6, 40, 9.4, 45, 15, 47, 25, 46.6, 35, 40, 38, 24, 38]), s2);
  t.poly(q([41, 10, 45, 15, 47, 25, 46.6, 35, 41, 38, 43, 26]), s1); t.blob(q([21, 17, 26, 10.6, 32, 9.6, 30, 15, 24, 20]), s3); t.ell(u(27), v(13), 3, 1.8, '#f8e2c8');
  t.curve(q([24, 21, 31, 20, 40, 21.4]), s1); t.curve(q([25, 24.4, 32, 23.6, 39, 24.6]), s1); t.curve(q([28, 17.6, 33, 17, 38, 17.8]), mix(s1, s2, 0.4));
  t.stroke(q([28, 11, 30, 6, 36, 3.4]), [6, 4, 0.8], b2); t.stroke(q([33, 11, 36, 7, 42, 6.4]), [5, 3.4, 0.8], b1);
  // Eyes sunk in tired skin, lids heavy, looking a little down.
  for (const m of [0, 1]) {
    const f = (pts: number[]): number[] => q(pts.map((n, i) => (m && i % 2 === 0 ? 64 - n : n)));
    t.blob(f([20, 34, 22, 31, 27, 30.6, 30, 34, 28, 38.6, 23, 38.6]), s1);
    t.blob(f([21.6, 34.6, 25, 32.6, 29, 34.8, 25.6, 36.6]), '#fff8ea');
    const x = u(m ? 38.6 : 25.6), y = v(34.9); t.ell(x, y, 2.4, 2.6, '#4f86d6'); t.ell(x, y + 0.3, 1.1, 1.3, INK); t.px(x - 2, y - 1, '#ffffff');
    t.blob(f([20.6, 34.2, 22.4, 31.6, 26, 31, 29.8, 34, 26, 33.8]), s2); t.curve(f([20.8, 34.6, 25, 33.6, 29.8, 34.8]), s0);
    t.curve(f([22, 38, 25.4, 39.2, 28.6, 37.8]), s0); t.curve(f([22.4, 40.2, 25.4, 41, 28, 40]), s1); t.curve(f([19.6, 35.6, 17.8, 37.6]), s0);
    if (shut) { t.blob(f([20.6, 34.2, 22.4, 31.6, 26, 31, 29.8, 34, 28.6, 37, 24, 37.4, 21.4, 36.4]), s2); t.curve(f([20.8, 35.6, 25, 37, 29.6, 35.6]), s0); }
    // Brows: bushy, sinking at the outer ends.
    t.stroke(f([18.4, 32, 22, 28.6, 26, 27.4, 30, 28.6]), [2, 5, 5, 2.4], m ? b1 : b2); t.stroke(f([20, 30.4, 23, 27.8, 27, 26.8]), [1, 1.8, 1], b3);
  }
  t.stroke(q([31.4, 29, 30.6, 34]), [1, 1.4], s3); t.stroke(q([34, 30, 34.6, 34]), [1, 1], s1);
  // Ink round the face and robe only; loose white hair has an edge of its own shade.
  const white: readonly string[] = [b1, b2, b3, b0], e = new Sheet(W, H);
  e.lay(t);
  e.outline(INK);
  e.map((x, y, c) => (t.get(x, y) == null && c === INK && y < v(42) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => white.includes(t.get(x + i!, y + j!) ?? '')) ? b0 : undefined));
  p.lay(e);
  wet(p);
}

/** How far the first ring has run after drop `i`: what it has passed over has changed. */
const run = (e: Env, i: number): number => (e.t - DROPS[i]!) * 66;
const ripple = (e: Env): NonNullable<ReturnType<NonNullable<Layer['wave']>>> => {
  let amp = 1;
  for (const d of DROPS) { const s = e.t - d; if (s > 0 && s < SETTLE) amp = Math.max(amp, 2.4 * (1 - s / SETTLE)); }
  return { amp: e.calm ? Math.min(amp, 1) : amp, length: 34, speed: 1.6 };
};
const face = (name: string, paint: Layer['paint'], frames: number, frame: (e: Env) => number, show: Layer['show'], by?: number): Layer => ({ name, by: [], frames, frame, paint, show, mask: (e) => circle(CX, CY, by === undefined ? IN : Math.max(0.5, Math.min(IN, run(e, by)))), wave: ripple });

export const BOWL: Shot = {
  id: 'c7_bowl', size: [W, H], ground: '#37694a',
  layers: [
    { name: 'floor', paint: floor, by: ['ground'] },
    face('dog', (p) => dogIn(p, 0), 1, () => 0, (e) => e.t < DROPS[0]! + SETTLE),
    face('oswin', oswinIn, 2, (e) => (e.t > BLINK && e.t < BLINK + 0.18 ? 1 : 0), (e) => e.t >= DROPS[0]! && e.t < DROPS[1]! + SETTLE, 0),
    face('both', (p, f) => dogIn(p, f + 1), 2, (e) => (e.t >= SMILES ? 1 : 0), (e) => e.t >= DROPS[1]!, 1),
    {
      name: 'rings', live: (b, e) => {
        for (const d of DROPS) {
          const s = e.t - d;
          if (s < -0.35 || s > SETTLE + 0.45) continue;
          if (s < 0) { const y = CY + s * 230; b.rect(CX - 1, y - 2, 3, 4, '#dff4ee'); b.rect(CX, y - 4, 1, 2, '#dff4ee'); b.rect(CX - 1, y - 1, 1, 2, '#ffffff'); continue; }
          // A small crown, then three rings, each in the light on one side and in the shade on the other.
          // A dot; a small oval with two drops thrown up; then the first ring.
          if (s < 0.07) { b.rect(CX - 2, CY - 1, 5, 3, '#eaf8f4'); continue; }
          if (s < 0.2) { b.rect(CX - 3, CY - 2, 7, 1, '#eaf8f4'); b.rect(CX - 5, CY - 1, 11, 2, '#eaf8f4'); b.rect(CX - 3, CY + 1, 7, 1, '#eaf8f4'); b.rect(CX - 2, CY - 1, 5, 2, '#8fc4cc'); const h = Math.round(4 + (s - 0.07) * 40); b.rect(CX - 7, CY - h, 2, 2, '#ffffff'); b.rect(CX + 6, CY - h - 2, 2, 2, '#ffffff'); continue; }
          for (let i = 0; i < 3; i++) {
            const r = (s - i * 0.16) * 66; if (i && r < 14) continue;
            if (r < 3 || r > IN - 1 || s > SETTLE + 0.3) continue;
            const n = Math.ceil(r * 6.4);
            for (let j = 0; j < n; j++) {
              const a = (j / n) * 6.283, lit = Math.cos(a + 2.35);
              // Two long arcs, not a whole circle.
              if (Math.abs(lit) < 0.3) continue;
              b.rect(CX + Math.cos(a) * r, CY + Math.sin(a) * r, 1, i === 0 ? 2 : 1, lit > 0 ? '#eaf8f4' : '#3f7f98');
            }
          }
        }
        // One bow of sky on the water, up by the light.
        const g = Math.round(Math.sin(e.loop * 0.8)), at = -2.35;
        for (let a = -0.42; a <= 0.42; a += 0.012) b.rect(CX + Math.cos(at + a) * 41 + g, CY + Math.sin(at + a) * 41, 1, Math.abs(a) < 0.28 ? 2 : 1, '#e6f4f0');
      },
    },
    { name: 'rim', paint: rim, by: ['ground'] },
  ],
  states: { grass: { ground: 'grass' }, sand: { ground: 'sand' } },
};
export const SHOTS: readonly Shot[] = [BOWL];
