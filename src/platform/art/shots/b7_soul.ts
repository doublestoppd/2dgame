// B7, the soul: two faces in profile, an old man's and a dog's, and a small light that hangs between them.
// Settings: `at` where the light is, in the order it travels: 'chest', 'air', 'dog', gone in; and for the ending with
// `release` true (evening, nobody lying in the grass) 'dog', 'hat', 'sky'.

import type { Look } from '../../../game/cinema/types';
import { area, disc, lightFrom, off, piece } from './b_flesh';
import { along, graded, gradedRamp, hash, mix, noise, RAMPS, Sheet, type GradeId, type Ramp } from './kit';
import { between, stage, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const o = (...pts: number[]): number[] => off(pts, X, Y);
const S = RAMPS.soul;
const gradeOf = (k: Look): GradeId => (k.release === true ? 'evening' : 'soul');
/** Where it waits (screen pixels). */
const PLACE: Record<string, readonly [number, number]> = { chest: [92, 80], air: [78, 58], dog: [113, 47], hat: [87, 84], sky: [96, -30] };
/** Where it hangs when it has just left him, clear of his brow. */
const LIFT = [88, 36] as const;
const BEFORE: Record<string, string> = { air: 'chest', dog: 'air', hat: 'dog', sky: 'hat' };

/** Evening over the lake: three broad quiet bands, the far shore, the last light lying on the water, and a few reeds. */
function evening(p: Sheet): void {
  p.blend(0, 0, W, 96, ['#33264a', '#4a3358', '#6a4668', '#a45a58', '#d9793f', '#f1a64e'], 0.26);
  for (const [x, y, w] of [[8, 26, 62], [40, 30, 44], [66, 52, 40], [-6, 56, 46]] as const) p.stroke([x, y, x + w / 2, y - 1, x + w, y], [0.6, 3, 0.6], y < 40 ? '#5a3d62' : '#c4693e');
  for (let x = 0; x < W; x++) p.rect(x, Math.round(88 - noise(x, 2, 38, 5) * 7), 1, 12, '#4a3350');
  p.rect(0, 91, W, 30, '#c4693e'); p.rect(0, 91, W, 1, '#ffd68a');
  for (const [x, y, w] of [[34, 94, 62], [48, 97, 40], [30, 100, 70], [54, 103, 30], [40, 106, 54], [0, 98, 18], [104, 96, 30], [6, 105, 22]] as const) p.rect(x, y, w, 1, y % 2 ? '#f1a64e' : '#ffd68a');
  p.blob([-10, 116, 30, 111, 70, 113, 110, 108, 190, 104, 190, 170, -10, 170], '#2a1a34');
  for (const [x, h, b] of [[10, 20, 3], [15, 28, -3], [21, 17, 5], [48, 14, 4], [90, 24, -4], [96, 38, 3], [101, 28, 6], [107, 46, -2], [112, 34, 4]] as const) p.stroke([x, 122, x + b * 0.3, 118 - h * 0.6, x + b, 116 - h], [3.4, 2.6, 0.5], '#2a1a34');
}
function back(p: Sheet, _f: number, k: Look): void {
  if (k.release === true) return evening(p);
  const r = ['#060a18', '#0a1124', '#101a3a', '#16244c', '#1d3160'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // Darkness with a clearing in it, where the light will hang.
    const d = Math.hypot((x - X - 78) / 92, (y - Y - 58) / 66);
    p.px(x, y, along(r, 0.84 - d * 0.8 + (noise(x, y * 1.4, 34, 3) - 0.5) * 0.1, x, y, 0.16));
  }
  // Tall grass standing behind, only as shapes; it grows together into one dark below.
  for (let i = 0; i < 26; i++) { const x = hash(i, 1, 4) * W, h = 4 + hash(i, 2, 4) * 9, l = (hash(i, 4, 4) - 0.5) * 18; p.stroke([x, 126, x + l * 0.2, 118 - h * 0.5, x + l, 112 - h], [5, 3, 0.5], r[1]!); }
  p.blob([-10, 112, 40, 106, 90, 110, 190, 104, 190, 170, -10, 170], r[1]!);
  for (let i = 0; i < 16; i++) { const x = hash(i, 1, 5) * W, h = 8 + hash(i, 2, 5) * 14, l = (hash(i, 4, 5) - 0.5) * 14; p.stroke([x, 156, x + l * 0.2, 140 - h * 0.4, x + l, 132 - h], [8, 5, 0.5], r[2]!); }
}

/** Oswin in the grass, his head on a tussock, his face to the sky. f 0: the light still in him; 1: lit by it; 2: it has gone from him. */
function lying(p: Sheet, f: number): void {
  const DARK = '#060a18';
  const g = (r: Ramp, a: number): string[] => r.map((c) => (f === 2 ? mix(mix(c, '#101a3a', a + 0.06), '#39404e', 0.5) : mix(c, '#101a3a', a)));
  const sk = g(RAMPS.oldSkin, 0.42), hr = g(RAMPS.beard, 0.46), rb = g(RAMPS.robe, 0.4), gd = g(RAMPS.gold, 0.4);
  const t = new Sheet(W, H);
  // Chest and near shoulder, one long hill of robe that goes off behind the hero.
  piece(t, (q) => {
    q.blob(o(46, 112, 52, 101, 62, 95, 78, 91, 96, 91, 114, 95, 132, 103, 152, 116, 156, 156, 40, 156), rb[2]!);
    area(q, o(40, 122, 60, 113, 84, 112, 110, 116, 160, 130, 160, 160, 36, 160), () => rb[1]);
    area(q, o(76, 90, 98, 89, 118, 95, 128, 102, 104, 98, 84, 97), () => rb[3]);
    // The sleeve of the arm that lies on his chest.
    q.blob(o(56, 118, 60, 107, 72, 104, 88, 104, 101, 98, 107, 104, 104, 113, 88, 121, 70, 128), rb[2]!);
    area(q, o(54, 122, 70, 118, 90, 114, 106, 106, 106, 116, 88, 126, 66, 132), () => rb[0]);
    q.stroke(o(58, 110, 71, 104.5, 87, 104, 100, 98.5), [1, 1.6, 1.6, 1], rb[3]!);
    q.stroke(o(100.5, 97, 105, 102, 105, 111), [3.4, 3.6, 3], gd[1]!); q.stroke(o(102, 98, 106.4, 104, 106, 111), [1, 1, 1], gd[0]!);
    // Collar.
    q.stroke(o(45, 112, 50, 104, 58, 98), [4, 4.4, 4], gd[1]!); q.stroke(o(47, 113, 52, 105, 60, 99.4), [1.4, 1.4, 1.4], gd[0]!);
  }, DARK);
  // The inked hand, open on his heart.
  piece(t, (q) => {
    q.blob(o(103, 98, 108, 94.6, 114, 94.6, 117, 99, 114, 104, 106, 106), sk[2]!); area(q, o(100, 102, 112, 101, 118, 100, 114, 108, 102, 108), () => sk[1]);
    for (const [i, [x, y]] of ([[124, 98], [125.4, 101.6], [124, 105], [120, 107.6]] as const).entries()) { q.stroke(o(112, 96.6 + i * 2.4, 118, 95.6 + i * 3, x, y), [3.6, 3.4, 2.4], sk[i === 3 ? 1 : 2]!); if (i > 0) q.curve(o(112, 95.4 + i * 2.5, 118, 94 + i * 3.1, x - 1, y - 2.2), sk[0]!); }
    q.stroke(o(107, 95, 111, 91.6, 115.6, 91), [3.4, 3.2, 2.4], sk[2]!); q.ell(X + 115, Y + 91.4, 1.6, 1.2, mix(sk[1]!, '#1d2450', 0.7)); q.ell(X + 123.4, Y + 98.2, 1.6, 1.4, mix(sk[1]!, '#1d2450', 0.7));
  }, DARK);
  // The head, flat on its back: three clear shapes in a row, brow, nose, beard; and dark between beard and hair.
  const blush = f === 2 ? '#6e5a62' : '#c06a62', pink = mix(sk[2]!, blush, 0.42), dim = hr[1]!;
  piece(t, (q) => {
    // Hair on the grass, two long soft locks.
    q.blob(o(18, 86, 10, 88, 3, 95, -4, 104, -14, 112, 2, 110, 12, 107, 8, 114, 18, 113, 27, 108, 30, 102, 24, 96), hr[2]!);
    area(q, o(14, 100, 4, 104, -16, 114, 20, 120, 34, 104, 24, 100), () => dim); q.stroke(o(14, 91, 6, 97, -2, 106), [1, 2.4, 0.6], hr[3]!);
  }, DARK);
  piece(t, (q) => {
    // Forehead, face, jaw.
    q.blob(o(12, 97, 13, 88, 18, 81, 26, 77.6, 34, 80, 40, 84, 46, 90, 45, 99, 38, 105, 28, 105, 18, 103), sk[2]!);
    area(q, o(8, 98, 20, 97, 32, 99, 48, 92, 48, 110, 8, 110), () => sk[1]); area(q, o(14, 90, 18, 81, 27, 76, 26, 82, 19, 87), () => sk[3]);
    // Hair round the back of the skull, and the ear well behind the eye.
    q.blob(o(12, 90, 18, 92, 21, 98, 25, 104, 18, 107, 9, 102, 9, 94), hr[2]!); area(q, o(8, 99, 16, 98, 28, 104, 18, 110, 6, 106), () => dim);
    q.blob(o(20, 91, 24.6, 90, 27, 93.6, 25, 98.6, 21, 98), sk[2]!); q.stroke(o(22.4, 92.6, 25, 94, 23, 96.6), [1, 1.2, 1], sk[0]!);
  }, DARK);
  piece(t, (q) => {
    // The beard: one white hill over his chest, three long soft ends.
    q.blob(o(41, 84, 50, 82, 60, 85, 72, 92, 84, 100, 96, 111, 82, 106, 74, 104, 80, 114, 66, 107, 58, 104, 57, 111, 47, 105, 40, 97, 39, 89), hr[2]!);
    area(q, o(38, 94, 50, 97, 66, 101, 80, 106, 100, 114, 78, 120, 40, 116), () => dim); q.stroke(o(46, 91, 60, 95, 76, 103), [1, 2, 0.6], dim); q.stroke(o(52, 87, 64, 90, 76, 97), [1, 2, 0.6], hr[3]!);
  }, DARK);
  // Where it grows out of the cheek there is shade, and no line.
  area(t, o(34, 82, 43, 82, 43, 98, 46, 108, 38, 108, 34, 98), (_x, _y, c) => (c === DARK ? sk[1] : undefined));
  // Nose: a round ball that stands up against the light. Moustache under it, brow on the other side of it.
  piece(t, (q) => { q.blob(o(33, 82, 35, 75, 39, 71, 44, 72, 46, 77, 43, 83, 38, 85), pink); area(q, o(40, 76, 48, 74, 46, 84, 38, 88, 37, 83), () => mix(sk[1]!, blush, 0.3)); q.ell(X + 39, Y + 74.6, 1.8, 1.8, mix(pink, '#fff0e4', 0.35)); }, DARK);
  t.blob(o(42, 83, 46, 79, 52, 80, 58, 85, 50, 87, 42, 92, 38, 91), hr[3]!); t.stroke(o(40, 92, 47, 88.6, 57, 86), [1, 1.6, 0.8], hr[0]!);
  t.blob(o(20, 80, 24, 74.6, 30, 73, 34, 76, 34, 80, 29, 81, 23, 83), hr[3]!); t.stroke(o(22, 83, 29, 81.6, 34, 80.4), [1, 1.6, 1], hr[1]!);
  if (f === 1) lightFrom(t, X + 78, Y + 56, 82, S[4], S[3]);
  if (f === 0) lightFrom(t, X + PLACE.chest![0], Y + PLACE.chest![1], 58, S[4], S[3]);
  // The closed eye: one round line (last, or the light would break it up).
  t.stroke(o(27, 86, 29, 89, 33, 89.4, 35.6, 87), [1, 1.8, 1.8, 1], '#120d14');
  p.lay(t);
}

/** So much lower than where he was first drawn, so that he has the short neck of a dog that sits. */
const LOW = 10;
/** The dog, from the side, looking down into the light. f 0 curious, 1 ears up, lit; 2 the light is in him; 3 eyes shut; 4 eyes shut, lit by what has left him; 5, 6 it has just gone in: his eye still dark, then a dim ring; 7 (evening) awake, brown, looking after it. */
function dog(p: Sheet, drawing: number, k: Look): void {
  const f = drawing === 5 || drawing === 6 ? 2 : drawing === 7 ? 0 : drawing, glow = drawing === 2 ? 2 : drawing === 6 ? 1 : 0;
  const g = (r: Ramp): string[] => gradedRamp(r, gradeOf(k));
  const tn = g(RAMPS.tan), cr = g(RAMPS.cream), er = g(RAMPS.ear), rd = g(RAMPS.collar);
  const dark = k.release === true ? '#2a1a26' : '#060a18';
  // Drawn level, as in b6, then made smaller and turned nose down.
  const a = -0.36, z = 0.62, ca = Math.cos(a) * z, sa = Math.sin(a) * z;
  const T = (...pts: number[]): number[] => { const out: number[] = []; for (let i = 0; i < pts.length; i += 2) { const x = pts[i]! - 66, y = pts[i + 1]! - 76; out.push(100 + x * ca - y * sa + X, 58 + LOW + x * sa + y * ca + Y); } return out; };
  const t = new Sheet(W, H);
  piece(t, (q) => {
    // A short neck, the chest swelling forward under the collar, the shoulder, and the back going off to the right.
    q.blob(o(120, 54, 136, 38, 154, 36, 190, 58, 192, 160, 104, 160, 102, 124, 101, 108, 104, 95, 111, 86, 117, 78, 118, 66), tn[2]!);
    area(q, o(136, 50, 190, 40, 196, 160, 150, 160, 141, 128, 139, 104, 134, 90), () => tn[1]); area(q, o(158, 60, 196, 50, 196, 160, 168, 160, 158, 100), () => tn[0]);
    // The shoulder catches the light once more.
    area(q, o(126, 100, 134, 90, 146, 90, 152, 100, 148, 116, 132, 122, 125, 112), () => tn[2]);
    q.blob(o(113, 86, 122, 84, 127, 96, 126, 112, 122, 160, 98, 160, 99, 112, 103, 96), cr[1]!); area(q, o(108, 86, 116, 86, 119, 98, 116, 118, 113, 160, 92, 160, 96, 104), () => cr[2]);
    q.stroke(o(113, 73, 122, 80.5, 137, 79.5, 152, 68), [6, 7, 7, 6], rd[1]!); q.stroke(o(114, 75.4, 123, 83, 138, 82, 153, 70), [2, 2, 2, 2], rd[0]!);
    q.ell(X + 118, Y + 85, 3.4, 3.4, graded('#a8842f', gradeOf(k))); q.ell(X + 117.6, Y + 84.6, 2.6, 2.6, graded('#f6d76a', gradeOf(k)));
  }, dark);
  // His other ear, the tan one, stands up on the far side; it stretches when he listens.
  const st = f === 1 || f === 2 ? 4 : 0;
  piece(t, (q) => {
    q.poly(T(112, 50, 108, 32, 108 - st, 16 - st, 109 - st, 7 - st, 112 - st, 5 - st, 117 - st, 8 - st, 130, 22, 140, 38, 130, 52), tn[2]!);
    q.poly(T(117, 48, 113.6, 32, 113 - st, 15 - st, 121, 22, 131, 38, 126, 50), tn[1]!); q.poly(T(119, 48, 117, 34, 117 - st * 0.6, 24 - st * 0.6, 122, 30, 127, 42, 126, 50), tn[0]!);
  }, dark);
  piece(t, (q) => {
    q.blob(T(66, 74, 72, 69, 84, 65, 97, 61, 105, 54, 111, 44, 123, 36, 140, 33, 158, 38, 168, 54, 168, 84, 154, 104, 132, 110, 110, 107, 92, 102, 79, 96, 72, 89, 68, 82), tn[2]!);
    area(q, T(100, 58, 112, 42, 126, 34, 146, 34, 140, 44, 122, 48, 112, 60, 104, 66), () => tn[3]);
    area(q, T(120, 88, 134, 76, 176, 58, 176, 118, 106, 118, 110, 98), () => tn[1]);
    area(q, T(56, 74, 70, 62, 84, 58, 93, 61, 99, 68, 105, 77, 111, 88, 111, 100, 102, 109, 84, 109, 60, 96), () => cr[2]);
    area(q, T(74, 88, 86, 95, 102, 96, 116, 88, 118, 110, 80, 110, 66, 92), () => cr[1]);
    q.stroke(T(142, 40, 143, 28, 138, 20), [8, 5, 0.6], tn[3]!); q.stroke(T(151, 40, 156, 30, 155, 23), [8, 5, 0.6], tn[1]!);
    q.curve(T(76, 85, 80, 90, 90, 93, 101, 95, 110, 95), er[0]!);
  }, dark);
  piece(t, (q) => { q.blob(T(62, 74, 67, 68, 76, 66, 84, 70, 84, 77, 78, 83, 70, 85, 64, 81), graded('#2a1f26', gradeOf(k))); area(q, T(66, 71, 72, 68, 79, 68, 74, 73), () => mix(graded('#7c6f78', gradeOf(k)), S[3], f === 1 ? 0.6 : 0.1)); }, dark);
  // The eye looks down along his nose, into it.
  const [ex, ey] = T(113, 62) as [number, number];
  const lid = graded('#2a1f26', gradeOf(k));
  if (f >= 3) { t.blob([ex - 5, ey, ex, ey - 4, ex + 5, ey, ex, ey + 3], tn[2]!); t.curve([ex - 5, ey, ex - 1, ey + 2.4, ex + 4, ey + 1], lid); } else {
    t.blob([ex - 6, ey + 1, ex - 1, ey - 5, ex + 5, ey - 2, ex + 4, ey + 4, ex - 2, ey + 5], tn[0]!);
    t.ell(ex - 0.6, ey + 0.4, 4.4, 4.4, '#120d14');
    // (An iris with a pupil in it and one glint, or it would be a lamp and not an eye.)
    if (glow || drawing === 7) { t.ell(ex - 0.6, ey + 0.4, 3.5, 3.5, drawing === 7 ? '#7a4a2c' : glow === 2 ? S[2] : S[1]); if (glow === 2) t.rect(Math.floor(ex) - 2, Math.floor(ey) + 2, 3, 1, S[3]); t.rect(Math.floor(ex) - 2, Math.floor(ey) - 1, 3, 3, '#120d14'); t.rect(Math.floor(ex) - 3, Math.floor(ey) - 2, 2, 2, drawing === 7 ? '#fff2c8' : glow === 2 ? '#f4f9ff' : S[3]); }
    else { t.rect(ex - 3, ey - 1, 2, 2, f === 1 ? S[4] : '#8a90ae'); if (f === 1) t.px(ex + 1, ey + 2, S[3]); }
    t.blob([ex - 5, ey - 6, ex - 1, ey - 8, ex + 3, ey - 7, ex, ey - 5], tn[3]!);
  }
  // Ears: hanging, then lifted forward 4 pixels.
  const u = f === 1 || f === 2 ? 1 : 0, ear = new Sheet(W, H);
  piece(ear, (q) => {
    q.blob(u ? o(132, 24, 139, 17, 149, 18, 158, 28, 161, 42, 155, 53, 145, 53, 138, 44, 133, 34) : o(131, 27, 139, 22, 149, 26, 157, 40, 159, 58, 152, 68, 143, 66, 137, 54, 132, 40), er[2]!);
    area(q, u ? o(144, 14, 164, 24, 166, 56, 148, 58, 150, 38) : o(146, 22, 162, 36, 164, 70, 148, 72, 149, 48), () => er[1]);
    for (let i = 0; i < 7; i++) { const x = 137 + i * 3; q.curve(u ? o(x, 24 + i, x + 3, 36, x + 2, 48 - Math.abs(i - 3)) : o(x, 30 + i * 2, x + 3, 46, x + 3, 60 - Math.abs(i - 3)), i % 2 ? er[1]! : i < 3 ? er[3]! : er[0]!); }
  }, dark);
  t.lay(ear, 0, LOW + (glow === 2 ? -4 : 0));
  if (f === 1) lightFrom(t, X + 78, Y + 58, 86, S[4], S[3]);
  // Once it is in him it goes on shining a little, on his nose and his breast.
  if (f === 2) lightFrom(t, X + 90, Y + 60, 70, S[3], S[2], 0.5);
  if (f === 4) lightFrom(t, X + LIFT[0], Y + LIFT[1], 56, S[4], S[3], 0.36);
  p.lay(t);
}

/** Somebody in a straw hat, kneeling, with his back to us; and the grass he kneels in. All dark, with one line of light. */
function near(p: Sheet, f: number, k: Look): void {
  const ev = k.release === true, d = ev ? '#1a1020' : '#04060f', m = ev ? '#35203a' : '#0b1430', e = ev ? '#ffd68a' : S[2];
  const lit = (draw: (q: Sheet) => void): void => { const t = new Sheet(W, H); draw(t); t.rim(e, 0, -1, 1, (x) => x > X + 158); if (f) t.rim(S[3], 0, -1, 2, (x) => x > X + 128); p.lay(t); };
  (((draw: (q: Sheet) => void): void => { const t = new Sheet(W, H); draw(t); p.lay(t); }))((q) => { q.blob(o(94, 170, 100, 142, 110, 127, 126, 119, 150, 118, 176, 124, 190, 164), d); });
  // Hair between hat and collar.
  p.blob(o(125, 114, 164, 114, 163, 124, 157, 130, 132, 130, 126, 124), d); p.stroke(o(127, 126, 144, 129, 162, 126), [1, 1.6, 1], m);
  lit((q) => { q.blob(o(123, 114, 124, 103, 130, 95, 143, 92, 157, 95, 164, 104, 165, 114), d); });
  p.stroke(o(124, 109, 144, 112, 165, 109), [4, 4, 4], m);
  lit((q) => { q.blob(o(102, 116, 122, 112, 144, 113.4, 168, 112, 188, 116, 166, 121, 144, 122.4, 120, 121), d); });
  // In the evening nobody lies before him: he sits in the grass up to his elbows.
  if (ev) p.blob(o(84, 150, 90, 130, 98, 119, 110, 115, 130, 116, 134, 150), d);
  if (ev) for (let i = 0; i < 17; i++) { const x = 88 + i * 2.6, h = 25 + hash(i, 5, 12) * 9; p.stroke([x, H + 2, x + 1, H - h * 0.55, x + (hash(i, 6, 12) - 0.5) * 9, H - h], [9, 6, 0.5], i % 4 === 1 ? m : d); }
  for (let i = 0; i < 40; i++) { const x = hash(i, 1, 12) * W, h = 10 + hash(i, 2, 12) * 16; p.stroke([x, H + 2, x + 1, H - h * 0.6, x + (hash(i, 3, 12) - 0.5) * 12, H - h], [7, 6, 0.5], hash(i, 4, 12) > 0.35 ? d : m); }
}

const where = (e: Env): string => String(e.look.at ?? 'chest');
/** Seconds since the light set off for where it is now. */
const gone = (e: Env): number => (e.since('at') > 1e5 ? 99 : e.since('at'));
const LEN: Record<string, number> = { air: 1.7, dog: 0.9, hat: 1.6, sky: 2.2 };
function soul(e: Env): readonly [number, number] {
  const at = where(e), from = BEFORE[at], up = between(e.t, 0.3, 1.35);
  const b = at === 'dog' && e.look.release === true ? ([108 + (LIFT[0] - 108) * up, 46 + (LIFT[1] - 46) * up] as const) : PLACE[at] ?? PLACE.chest!;
  if (!from || gone(e) > 90) return b;
  const a = at === 'hat' ? LIFT : PLACE[from]!, k = between(gone(e), 0, LEN[at] ?? 1);
  // Never straight: it swings out to one side, like something light in water.
  const swing = Math.sin(k * Math.PI) * (at === 'air' ? -9 : at === 'hat' ? -8 : 6);
  return [a[0] + (b[0] - a[0]) * k + swing, a[1] + (b[1] - a[1]) * k - (at === 'dog' ? Math.sin(k * Math.PI) * 8 : 0)];
}
const inside = (e: Env): boolean => e.look.release !== true && where(e) === 'dog' && gone(e) > 0.9;

export const SOUL: Shot = {
  id: 'b7_soul', size: [W, H], ground: '#060a18',
  layers: [
    { name: 'back', paint: back, by: ['release'], push: [1, 0] },
    {
      // Its light in the air, in flat steps, behind them both.
      name: 'halo',
      live: (b, e) => {
        if (inside(e)) return;
        const [sx, sy] = soul(e), x = Math.round(sx), y = Math.round(sy), n = stage((e.loop / 1.6) % 1, 0.5);
        if (e.look.release === true) { disc(b, x, y, 21 + n, '#4c5490', undefined, 5); disc(b, x, y, 13 + n, '#5b7fcf', undefined, 3); return; }
        if (where(e) === 'chest') { disc(b, x, y, 21 + n, '#1d3a78', undefined, 5); return; }
        disc(b, x, y, 33 + n, '#1a3470', undefined, 6); disc(b, x, y, 20 + n, S[1], undefined, 4);
      },
    },
    { name: 'dog', paint: dog, frames: 8, by: ['release'], push: [-2, 0], move: (e) => [0, stage((e.loop / 3) % 1, 0.5)],
      frame: (e) => (e.look.release === true ? (where(e) !== 'dog' ? (gone(e) > 1.15 ? 7 : 3) : e.t < 0.75 ? 2 : 4) : inside(e) ? (gone(e) < 1.25 ? 5 : gone(e) < 1.6 ? 6 : 2) : where(e) === 'chest' || (where(e) === 'air' && gone(e) < 0.8) ? 0 : 1) },
    { name: 'lying', paint: lying, frames: 3, by: [], push: [2, 0], show: (e) => e.look.release !== true,
      frame: (e) => (where(e) === 'chest' || (where(e) === 'air' && gone(e) < 0.7) ? 0 : where(e) === 'air' || (where(e) === 'dog' && gone(e) < 0.4) ? 1 : 2) },
    { name: 'near', paint: near, frames: 2, frame: (e) => (e.look.release === true && where(e) === 'hat' && gone(e) > 1 ? 1 : 0), by: ['release'], push: [5, 0] },
    {
      name: 'soul',
      live: (b, e) => {
        if (inside(e)) return;
        const [sx, sy] = soul(e), x = Math.round(sx), y = Math.round(sy) + stage((e.loop / 1.3) % 1, 0.5);
        const r = where(e) === 'chest' ? 5 : 7;
        disc(b, x, y, r, S[2]); disc(b, x, y, r - 1, S[3]); disc(b, x, y, r - 3, S[4]); disc(b, x, y, r - 4, '#ffffff');
        b.motes(5, 3, 2.2, (k, d) => ({ x: x + (d(1) - 0.5) * 12 + Math.sin(k * 5 + d(2) * 6) * 2, y: y + 8 + k * 14, color: k < 0.5 ? S[3] : S[2] }));
      },
    },
  ],
  states: { chest: { at: 'chest' }, air: { at: 'air' }, dog: { at: 'dog' }, release: { release: true, at: 'dog' }, brim: { release: true, at: 'hat' } },
};
export const SHOTS: readonly Shot[] = [SOUL];
