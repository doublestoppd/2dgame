// B6, the nose: an old hand comes down, shaking, and a dog puts his nose under it, as dogs do.
// Settings: `touch` 0 (apart), 1 (he has found the hand), 2 (the hand lies still on him).

import type { Look } from '../../../game/cinema/types';
import { area, finger, off, piece } from './b_flesh';
import { dots, hash, INK, mix, RAMPS, Sheet } from './kit';
import { between, stage, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const o = (...pts: number[]): number[] => off(pts, X, Y);

/** Morning behind them, far out of focus. */
function meadow(p: Sheet): void {
  // The lake lies behind, and a far shore with two round trees on it.
  p.fill('#e6ecc4');
  p.blob([-20, 16, 40, 14, 90, 17, 130, 13, 196, 15, 196, 40, -20, 40], '#a9c8a4'); p.ell(70, 12, 12, 9, '#a9c8a4'); p.ell(84, 14, 9, 7, '#a9c8a4');
  p.rect(0, 22, W, 12, '#c2e4dc'); p.rect(0, 22, W, 1, '#e8f6ec'); for (const [x, y, w] of [[8, 26, 34], [60, 28, 26], [96, 25, 30], [30, 31, 40]] as const) p.rect(x, y, w, 1, '#e8f6ec');
  p.blob([-20, 40, 30, 33, 80, 34, 130, 29, 196, 30, 196, 170, -20, 170], '#9cc46a');
  p.blob([-20, 62, 40, 58, 100, 50, 150, 52, 196, 44, 196, 170, -20, 170], '#6fa656'); p.blob([-20, 92, 50, 86, 110, 78, 196, 62, 196, 170, -20, 170], '#4a8049');
  p.blob([-20, 120, 60, 114, 130, 118, 196, 108, 196, 170, -20, 170], '#2f5f47');
  // Their borders are soft: two rows of dots, and no more.
  const src = p.d.slice();
  for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) { const u = src[(y - 1) * W + x]!, u2 = src[Math.max(0, y - 2) * W + x]!, c = src[y * W + x]!; if ((u !== c || u2 !== c) && ((x + y) & 1)) p.px(x, y, u2); }
}
function blades(p: Sheet, f: number): void {
  for (let i = 0; i < 64; i++) {
    const x = hash(i, 1, 9) * W, h = (13 + hash(i, 2, 9) * 20) * (x > 108 ? 0.55 : 1), b = (hash(i, 3, 9) - 0.5) * 12 + f * 1.6;
    p.stroke([x, H, x + b * 0.3, H - h * 0.6, x + b, H - h], [4, 3, 0.4], ['#1c3a37', '#24483f', '#2b5243', '#37694a'][Math.floor(hash(i, 4, 9) * 4)]!);
  }
}

const TAN = RAMPS.tan, CREAM = RAMPS.cream, EAR = RAMPS.ear;
/** The dog's head from the side, looking left and a little up. f: 0 looking, 1 eye closing, 2 closed. */
function dog(p: Sheet, f: number): void {
  piece(p, (s) => {
    // Neck and chest behind the head.
    s.blob(o(126, 60, 190, 40, 196, 160, 116, 160, 122, 118, 118, 96), TAN[2]);
    area(s, o(112, 92, 150, 104, 200, 88, 200, 160, 100, 160), () => TAN[1]);
    s.blob(o(110, 128, 122, 118, 134, 126, 138, 160, 104, 160), CREAM[2]);
    // Collar and tag.
    s.stroke(o(112, 104, 128, 116, 150, 118, 178, 108), [8, 10, 10, 10], RAMPS.collar[1]);
    s.stroke(o(113, 107, 128, 119, 150, 121, 178, 111), [2, 3, 3, 3], RAMPS.collar[0]);
    s.stroke(o(116, 103, 130, 112, 146, 114), [1, 1.5, 1], RAMPS.collar[2]);
    s.ell(X + 121, Y + 121, 5, 5, '#a8842f'); s.ell(X + 120.5, Y + 120.5, 4.2, 4.2, '#f6d76a'); s.rect(X + 118, Y + 118, 2, 2, '#fff8e0');
  }, INK);
  // His other ear, the tan one, stands up on the far side.
  piece(p, (s) => {
    s.poly(o(112, 48, 110, 34, 111, 20, 113, 13, 116, 11.6, 120, 14, 129, 25, 137, 38, 130, 50), TAN[2]);
    s.poly(o(117, 46, 114.6, 33, 115, 20.6, 121, 25, 129, 37, 126, 48), TAN[1]); s.poly(o(119, 46, 117.4, 34, 117.6, 27, 122, 31, 127, 40, 126, 48), TAN[0]);
    s.stroke(o(112.6, 42, 111.8, 30, 113, 17), [1.4, 2, 1.4], TAN[3]);
  }, INK);
  piece(p, (s) => {
    s.blob(o(66, 74, 72, 69, 84, 65, 97, 61, 105, 54, 111, 44, 123, 36, 140, 33, 158, 38, 168, 54, 168, 84, 154, 104, 132, 110, 110, 107, 92, 102, 79, 96, 72, 89, 68, 82), TAN[2]);
    // Big light from the upper left: top of the muzzle, brow, crown.
    area(s, o(100, 58, 112, 42, 126, 34, 146, 34, 140, 44, 122, 48, 112, 60, 104, 66), () => TAN[3]);
    area(s, o(118, 86, 132, 74, 172, 60, 172, 116, 104, 116, 108, 98), (x, y) => (dots(x, y, (y - 84 - (150 - x) * 0.2) / 9) ? TAN[1] : undefined));
    // The cream muzzle ends below the eye; the forehead is tan down to it.
    area(s, o(56, 74, 70, 62, 84, 59, 93, 62, 98, 69, 104, 78, 110, 88, 110, 98, 102, 107, 84, 107, 60, 96), () => CREAM[2]);
    area(s, o(72, 68, 82, 63, 91, 62.6, 95, 67, 90, 70, 80, 73), () => CREAM[3]);
    area(s, o(74, 88, 86, 95, 102, 96, 116, 88, 118, 108, 80, 108, 66, 92), () => CREAM[1]);
    area(s, o(84, 99, 100, 101, 114, 97, 116, 110, 84, 108), () => CREAM[0]);
    // Short hair: strokes that lie back along the head.
    s.inside((t) => {
      for (let i = 0; i < 190; i++) {
        const x = 74 + hash(i, 1, 31) * 92, y = 38 + hash(i, 2, 31) * 68;
        if (Math.hypot(x - 113, (y - 61) * 1.1) < 11) continue;
        const cream = s.get(x + X, y + Y), k = (CREAM as readonly string[]).indexOf(cream ?? ''), m = (TAN as readonly string[]).indexOf(cream ?? '');
        const a = x < 104 ? 0.12 : 0.5 + (y - 60) * 0.012, l = 4 + hash(i, 3, 31) * 5;
        const c = k >= 0 ? CREAM[Math.max(0, Math.min(3, k + (hash(i, 4, 31) > 0.62 ? 1 : -1)))]! : m >= 0 ? TAN[Math.max(0, Math.min(3, m + (hash(i, 4, 31) > 0.55 ? 1 : -1)))]! : null;
        if (c && !(k >= 0 && hash(i, 5, 31) > 0.45)) t.stroke(o(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l), [1.2, 1.4, 0.3], c);
      }
    });
    // Tuft on the crown.
    s.stroke(o(149, 41, 152, 33, 157, 29), [11, 7, 0.8], TAN[1]); s.stroke(o(142, 41, 142, 31, 138, 24), [12, 8, 0.8], TAN[3]); s.stroke(o(143, 39, 145, 32, 142, 27), [4, 4, 0.6], TAN[2]);
    // Mouth, a shade under it, whisker roots.
    s.curve(o(76, 84, 79, 90, 88, 94, 99, 94, 109, 88, 112, 83), EAR[1]);
    s.curve(o(80, 92, 88, 95, 98, 95), EAR[0]);
    for (const [x, y] of [[88, 80], [94, 84], [96, 77], [101, 82], [90, 87]] as const) s.rect(X + x, Y + y, 1, 1, CREAM[0]);
    // Eye: dark, wet, turned up to the hand.
    const ex = X + 113, ey = Y + 61;
    if (f < 2) {
      s.blob([ex - 9, ey + 2, ex - 4, ey - 6, ex + 4, ey - 6, ex + 9, ey + 1, ex + 4, ey + 6, ex - 4, ey + 6], TAN[0]);
      s.blob([ex - 7, ey + 1, ex - 3, ey - 4.5 + f * 2.5, ex + 3, ey - 4.5 + f * 2.5, ex + 6.5, ey + 1, ex + 3, ey + 4.5, ex - 3, ey + 4.5], '#2a1f26');
      area(s, [ex - 5, ey + 1, ex, ey - 1, ex + 4, ey + 2, ex, ey + 5], () => '#5b3420');
      if (f === 0) { s.rect(ex - 4, ey - 3, 3, 3, '#fff8e0'); s.rect(ex + 1, ey + 2, 2, 1, '#c98a48'); } else s.rect(ex - 4, ey, 2, 1, '#fff8e0');
      s.curve([ex - 9, ey + 2, ex - 4, ey - 6 + f * 3, ex + 4, ey - 6 + f * 3, ex + 9, ey + 2], '#2a1f26');
    } else { s.stroke([ex - 8, ey, ex - 3, ey + 4, ex + 3, ey + 4, ex + 8, ey], [1, 2, 2, 1], '#2a1f26'); s.curve([ex - 6, ey - 3, ex - 1, ey - 5, ex + 5, ey - 4], TAN[1]); }
    // The light spot over it, which makes a dog look as though he understood.
    s.blob(o(108, 51, 113, 46, 120, 47, 121, 51, 114, 53), TAN[3]);
  });
  // The nose.
  piece(p, (s) => {
    s.blob(o(63, 74, 67, 69, 75, 67, 82, 70, 83, 76, 78, 82, 71, 84, 65, 80), RAMPS.cape[0]);
    area(s, o(65, 73, 70, 69, 78, 69, 78, 72, 70, 74), () => '#5c4f5a'); area(s, o(67, 72, 70, 70, 75, 70, 73, 72), () => '#b7a9b4');
    area(s, o(68, 76, 73, 75, 76, 79, 72, 81), () => '#0f0a12'); area(s, o(63, 76, 65, 76, 66, 79, 64, 80), () => '#0f0a12');
  }, '#150f1a');
  // The ear, hung forward to listen.
  piece(p, (s) => {
    s.blob(o(136, 44, 146, 38, 158, 42, 167, 58, 172, 84, 169, 108, 158, 119, 146, 114, 139, 100, 136, 80, 132, 60), EAR[2]);
    area(s, o(150, 52, 164, 50, 178, 80, 172, 122, 150, 122, 154, 100), () => EAR[1]);
    s.stroke(o(142, 50, 141, 68, 146, 88), [1, 3.4, 0.8], EAR[3]); s.stroke(o(149, 46, 150, 66, 153, 84), [1, 3, 0.8], EAR[3]); s.stroke(o(160, 62, 163, 84, 158, 104), [1, 3.6, 0.8], EAR[0]);
  });
}

const SKIN = RAMPS.oldSkin, ROBE = RAMPS.robe, INKBLUE = '#31386b';
/** The hand from the left, thumb towards us. f 0 reaching; 1 on his nose, pushed a little open; 2 come to rest, curled over him; 3 as 0, with the thumb away. */
function hand(out: Sheet, f: number): void {
  const p = new Sheet(W, H);
  const d = [0, -2, 3, 0][f]!, c = [0, -1, 3, 1][f]!;
  // The thumb is behind the muzzle as soon as there is something to hold.
  if (f === 0) finger(p, { pts: o(38, 61, 50, 68, 60, 72, 70, 71), w: [11, 8, 8, 6, 5], joints: [0.62], nail: 1, stain: INKBLUE }, SKIN);
  // Far fingers: little, ring, middle.
  finger(p, { pts: o(56, 46, 70, 44 + d * 0.3, 80, 47 + d * 0.6, 86, 51 + c), w: [7, 6.4, 5.6, 4], joints: [0.5], nail: 1 }, SKIN);
  finger(p, { pts: o(56, 49, 73, 46 + d * 0.3, 86, 50 + d * 0.6, 94, 56 + c), w: [8, 6.4, 7.2, 5.4, 5.8, 4.2], joints: [0.48, 0.78], nail: 1 }, SKIN);
  finger(p, { pts: o(55, 52, 73, 50 + d * 0.3, 87, 55 + d * 0.6, 95, 62 + c), w: [8.4, 6.6, 7.6, 5.6, 6, 4.4], joints: [0.46, 0.76], nail: 1 }, SKIN);
  piece(p, (s) => {
    // Wrist and back of the hand: two knuckles stand up out of the line of it.
    s.blob(o(8, 47, 26, 46, 38, 43, 46, 41, 50, 40.6, 54, 42.6, 58, 42.4, 63, 45.6, 65, 50, 66, 56, 60, 65, 46, 69, 30, 67, 8, 67), SKIN[2]);
    area(s, o(12, 60, 32, 61, 48, 62, 68, 56, 66, 74, 8, 74), () => SKIN[1]);
    area(s, o(28, 46, 40, 42, 50, 40, 55, 42, 62, 44, 60, 47, 48, 47, 36, 50), () => SKIN[3]);
    s.stroke(o(51, 45, 56, 46.4, 60, 46), [1, 1.6, 1], SKIN[1]); s.stroke(o(55, 51, 60, 52, 64, 51.4), [1, 1.6, 1], SKIN[1]);
    // Two veins, old and blue.
    const vein = mix(SKIN[1], '#5f6f9a', 0.4); s.stroke(o(28, 53, 36, 51.6, 44, 53), [1.4, 2, 1.4], vein); s.stroke(o(30, 58, 40, 57.6, 49, 57), [1.4, 2, 1.4], vein);
  });
  // The first finger stands a little apart from the others.
  finger(p, { pts: o(55, 57, 71, 58.6 + d * 0.3, 83, 64.6 + d * 0.5, 89, 73 + c * 0.6), w: [9.6, 7.4, 8.4, 6.2, 6.8, 5], joints: [0.44, 0.74], nail: 1, stain: INKBLUE }, SKIN);
  // Where fingers grow out of the hand there is no line.
  area(p, o(32, 56, 44, 57, 49, 64, 40, 67, 31, 64), (_x, _y, k) => (k === INK ? SKIN[1] : undefined));
  area(p, o(50, 45, 58, 45, 62, 50, 63, 57, 59, 65, 51, 63), (x, y, k) => (k === INK && p.get(x, y - 3) !== null && x < X + 62 ? SKIN[y > Y + 57 ? 1 : 2] : undefined));
  // Black is for the outside only: between two fingers there is skin in shade.
  const src = p.d.slice();
  for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) {
    if (src[y * W + x] !== INK) continue;
    let open = false;
    for (let j = -2; j <= 2 && !open; j++) for (let i = -2; i <= 2; i++) if (src[(y + j) * W + x + i] == null) { open = true; break; }
    if (!open) p.px(x, y, SKIN[0]);
  }
  // Two knuckles where the fingers begin.
  for (const [x, y] of [[57, 46], [59, 53]] as const) { p.ell(X + x, Y + y, 2.6, 1.8, SKIN[3]); p.line(X + x + 2, Y + y + 2, X + x + 4, Y + y + 1, SKIN[1]); }
  // Sleeve: wide, heavy, gold at the hem, frayed at one place.
  piece(p, (s) => {
    s.blob(o(-14, 30, 10, 34, 27, 38, 31, 52, 30, 74, 22, 88, 4, 96, -14, 98), ROBE[2]);
    area(s, o(-14, 60, 10, 66, 34, 58, 34, 100, -14, 104), () => ROBE[1]);
    area(s, o(-14, 32, 8, 35, 22, 39, 12, 46, -14, 48), () => ROBE[3]);
    s.stroke(o(-10, 58, 6, 62, 14, 74, 12, 90), [1, 3, 3, 2], ROBE[0]); s.stroke(o(-10, 44, 10, 47, 20, 56), [1, 2, 1], ROBE[1]);
    s.stroke(o(24, 38, 29, 52, 28, 72, 20, 88), [5, 6, 6, 5], RAMPS.gold[1]);
    s.stroke(o(22, 40, 26, 52, 25, 70, 18, 86), [1.4, 1.6, 1.6, 1], RAMPS.gold[0]); s.stroke(o(27, 41, 31, 54, 30, 66), [1, 1.6, 1], RAMPS.gold[2]);
  });
  p.curve(o(27, 76, 31, 80, 30, 85), RAMPS.gold[1]); p.curve(o(25, 80, 27, 86, 25, 90), RAMPS.gold[0]);
  out.lay(p);
}

const touch = (k: Look): number => Number(k.touch ?? 0);
/** 0 apart, 1 together, with the two pushes a dog gives. */
const near = (e: Env): number => {
  if (touch(e.look) === 0) return 0;
  const t = e.since('touch') > 1e5 ? 9 : e.since('touch');
  return touch(e.look) >= 2 ? 1 : between(t, 0, 0.35);
};
const nudge = (e: Env): number => {
  if (touch(e.look) !== 1) return 0;
  const t = e.since('touch') > 1e5 ? 9 : e.since('touch');
  return between(t, 0.35, 0.5) - between(t, 0.75, 0.95) + between(t, 1.15, 1.3) - between(t, 1.6, 1.9);
};
/** The hand comes to rest: a little lower and further out, so that the fingers lie along his muzzle. */
const settle = (e: Env): number => (touch(e.look) < 2 ? 0 : between(e.since('touch') > 1e5 ? 9 : e.since('touch'), 0, 0.5));
const breath = (e: Env): number => stage((e.loop / 2.8) % 1, 0.5);

export const NOSE: Shot = {
  id: 'b6_nose', size: [W, H], ground: '#24483f',
  layers: [
    { name: 'meadow', paint: meadow, push: [1, 0] },
    { name: 'seeds', live: (b) => b.motes(9, 5, 7, (k, d) => ({ x: 6 + d(1) * 150 + k * 14, y: 78 - k * 60 * d(2), color: d(3) > 0.5 ? '#fff2c8' : '#d3e0a0' })) },
    { name: 'dog', paint: dog, frames: 3, frame: (e) => (touch(e.look) >= 2 ? stage(e.since('touch') > 1e5 ? 9 : e.since('touch'), 0.5, 0.7) : e.t % 3.7 > 3.55 ? 2 : 0), push: [-3, 0],
      move: (e) => [18 - near(e) * 17 - nudge(e) * 3, 6 - near(e) * 4 - nudge(e) * 3 + breath(e)] },
    // The hand's shadow on his muzzle.
    { name: 'shade', paint: (p) => { p.blob(o(80, 68, 88, 64, 97, 61, 104, 58, 106, 64, 101, 71, 93, 78, 85, 76), TAN[1]); area(p, o(56, 74, 70, 62, 84, 59, 93, 62, 98, 69, 104, 78, 110, 88, 70, 100), () => CREAM[1]); }, show: (e) => near(e) > 0.9, push: [-3, 0], move: (e) => [1 - nudge(e) * 3, 2 - nudge(e) * 3 + breath(e)] },
    { name: 'hand', paint: hand, frames: 4, frame: (e) => (touch(e.look) === 0 ? 0 : touch(e.look) === 1 ? (nudge(e) > 0.5 ? 1 : near(e) > 0.5 ? 3 : 0) : 2), push: [2, 1],
      move: (e) => [-9 * (1 - between(e.t, 0, 1.4)) + near(e) * 2 - settle(e) * 2, -4 + settle(e) * 3 - 7 * (1 - between(e.t, 0, 1.4)) + near(e) * 3 - nudge(e) * 3 + (!e.calm && touch(e.look) === 0 ? Math.floor(e.t * 8) % 2 : 0)] },
    { name: 'blades', paint: blades, frames: 3, fps: 2, order: [0, 1, 2, 1], push: [6, 0] },
  ],
  states: { apart: { touch: 0 }, push: { touch: 1 }, rest: { touch: 2 } },
};
export const SHOTS: readonly Shot[] = [NOSE];
