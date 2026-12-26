// Shattered Fortress: soldiers of slag, tools and walls that still keep their watch.
import { K, type Pix } from '../draw';
import { daze, GOLD, limb, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

type At = readonly (readonly [number, number])[];
const SLAG = tone('#6e6272');
const HOT = '#e4572e';
const GLOW = '#ffd08a';
const EMBER = '#f1783a';
const SHAFT = tone('#a08468');
const stars = (p: Pix, at: At): void => { for (const [x, y] of at) { p.px(x, y, GOLD); p.px(x + 1, y, WHITE); p.px(x, y + 1, GOLD); } };

// ------------------------------------------------------------- Slag Pike
/** The helmet, a bucket upside down, twice as wide as what carries it. `face`: 0 side, 1 front, 2 none. */
function bucket(p: Pix, x: number, y: number, face: 0 | 1 | 2): void {
  p.poly([x + 1, y, x + 14, y, x + 16, y + 11, x - 1, y + 11], SLAG.b);
  p.poly([x + 1, y, x + 5, y, x + 4, y + 11, x - 1, y + 11], SLAG.l);
  p.poly([x + 11, y, x + 14, y, x + 16, y + 11, x + 12, y + 11], SLAG.d);
  p.rect(x - 2, y + 10, 19, 2, SLAG.d);
  p.rect(x - 2, y + 10, 8, 1, SLAG.ll);
  p.rect(x + 3, y - 1, 9, 1, SLAG.l);
  if (face !== 2) p.rect(face === 0 ? x - 1 : x + 1, y + 5, face === 0 ? 10 : 13, 3, K);
}
/** What cooled last: cracks that still glow. */
const cracks = (p: Pix, at: At, c = HOT): void => { for (const [x, y] of at) { p.px(x, y, c); p.px(x + 1, y + 1, c); } };
/** A pike from its butt to its point. */
function pike(p: Pix, x0: number, y0: number, x1: number, y1: number, hot: boolean): void {
  p.line(x0, y0, x1, y1, SHAFT.b);
  if (Math.abs(x1 - x0) > Math.abs(y1 - y0)) p.line(x0, y0 + 1, x1, y1 + 1, SHAFT.d);
  else p.line(x0 + 1, y0, x1 + 1, y1, SHAFT.d);
  const d = Math.hypot(x1 - x0, y1 - y0);
  const ux = (x1 - x0) / d;
  const uy = (y1 - y0) / d;
  const c = hot ? WHITE : EMBER;
  p.poly([x1 + ux * 9, y1 + uy * 9 + 0.5, x1 - uy * 3.4, y1 + ux * 3.4 + 0.5, x1 - ux * 2, y1 - uy * 2 + 0.5, x1 + uy * 3.4, y1 - ux * 3.4 + 0.5], c);
  p.line(x1, y1, x1 + ux * 5, y1 + uy * 5, hot ? GLOW : WHITE);
}
function pikeSide(p: Pix, q: string): void | (() => void) {
  const bare = q.startsWith('bare');
  const walk = q === 'walk' || q === 'bare2' || q === 'march2' ? 2 : 0;
  const lean = q === 'attack' || q === 'bare_attack' ? -3 : q === 'wind' || q === 'bare_wind' ? 2 : q === 'hurt' || q === 'bare_hurt' ? 2 : 0;
  const low = q === 'brace' ? 3 : q === 'wind' ? 1 : q === 'hurt' || q === 'bare_hurt' ? 2 : 0;
  const x = 21 + lean;
  const y = 5 + low + (walk ? -1 : 0);
  // Two bent legs in shoes of iron.
  const spread = q === 'attack' ? 4 : q === 'brace' ? 3 : 0;
  limb(p, [[30, y + 20], [31 + spread, 29], [32 + spread + walk, 33]], SLAG.d, SLAG.dd);
  limb(p, [[26, y + 20], [24 - spread, 29], [25 - spread - walk, 33]], SLAG.b, SLAG.d);
  p.rect(30 + spread + walk, 33, 6, 2, SLAG.d);
  p.rect(22 - spread - walk, 33, 6, 2, SLAG.l);
  // The thin body: its middle is still warm.
  p.poly([x + 4, y + 11, x + 12, y + 11, 33, y + 22, 25, y + 22], SLAG.b);
  p.poly([x + 9, y + 11, x + 12, y + 11, 33, y + 22, 30, y + 22], SLAG.d);
  if (q === 'rest' || q === 'walk') { limb(p, [[x + 9, y + 13], [18, y + 15]], SLAG.d, SLAG.dd); pike(p, 15, 34, 15, 9 + (walk ? -1 : 0), false); limb(p, [[x + 6, y + 14], [20, y + 20], [15, y + 18]], SLAG.l, SLAG.d); }
  if (q === 'sleep') { limb(p, [[x + 6, y + 14], [20, y + 20], [16, y + 18]], SLAG.l, SLAG.d); pike(p, 19, 34, 12, 10, false); }
  if (q === 'sleep2') { limb(p, [[x + 6, y + 14], [18, y + 18], [12, y + 15]], SLAG.l, SLAG.d); pike(p, 20, 34, 6, 13, false); }
  if (q === 'wind') { pike(p, 54, 24, 16, 24, true); limb(p, [[x + 9, y + 13], [40, 22], [39, 24]], SLAG.d, SLAG.dd); limb(p, [[x + 5, y + 14], [22, 22], [23, 24]], SLAG.l, SLAG.d); }
  if (q === 'attack') { pike(p, 40, 24, 9, 24, false); limb(p, [[x + 9, y + 13], [31, 23]], SLAG.d, SLAG.dd); limb(p, [[x + 5, y + 14], [17, 23]], SLAG.l, SLAG.d); }
  if (q === 'march' || q === 'march2') { pike(p, 46, 23, 12, 23, false); limb(p, [[x + 9, y + 13], [36, 23]], SLAG.d, SLAG.dd); limb(p, [[x + 5, y + 14], [20, 23]], SLAG.l, SLAG.d); }
  if (q === 'brace') { pike(p, 40, 34, 13, 20, true); limb(p, [[x + 9, y + 13], [35, 29]], SLAG.d, SLAG.dd); limb(p, [[x + 5, y + 14], [22, 24]], SLAG.l, SLAG.d); }
  if (q === 'aside') { pike(p, 26, 33, 46, 9, false); limb(p, [[x + 9, y + 13], [36, 20]], SLAG.d, SLAG.dd); limb(p, [[x + 6, y + 14], [31, 27]], SLAG.l, SLAG.d); }
  if (q === 'stunned') { pike(p, 40, 34, 50, 14, false); limb(p, [[x + 6, y + 14], [18, y + 13], [14, y + 16]], SLAG.l, SLAG.d); limb(p, [[x + 10, y + 13], [42, y + 17]], SLAG.d, SLAG.dd); }
  if (q === 'hurt') { pike(p, 44, 33, 14, 14, false); limb(p, [[x + 6, y + 14], [24, 24]], SLAG.l, SLAG.d); }
  if (q === 'bare' || q === 'bare2') { limb(p, [[x + 6, y + 14], [18, y + 17], [16, y + 13]], SLAG.l, SLAG.d); p.ell(16, y + 13, 2.4, 2.2, SLAG.l); limb(p, [[x + 10, y + 13], [36, y + 18]], SLAG.d, SLAG.dd); }
  if (q === 'bare_wind') { limb(p, [[x + 10, y + 13], [41, y + 14], [43, y + 9]], SLAG.d, SLAG.dd); p.ell(43, y + 8, 3.4, 3, EMBER); limb(p, [[x + 6, y + 14], [18, y + 16]], SLAG.l, SLAG.d); }
  if (q === 'bare_attack') { limb(p, [[x + 6, y + 14], [11, y + 16]], SLAG.l, SLAG.d); p.ell(9, y + 16, 3.6, 3.2, EMBER); }
  if (q === 'bare_hurt') { limb(p, [[x + 6, y + 14], [16, y + 10]], SLAG.l, SLAG.d); limb(p, [[x + 10, y + 13], [42, y + 9]], SLAG.d, SLAG.dd); }
  const tip = q === 'sleep' ? 2 : q === 'sleep2' ? 4 : 0;
  const back = q === 'stunned';
  bucket(p, x - tip, y + tip, back ? 2 : 0);
  return () => {
    if (!back) {
      if (tip) p.rect(x - tip, y + tip + 6, 8, 1, '#7a3020');
      else if (q === 'hurt' || q === 'bare_hurt') { p.rect(x, y + 6, 3, 1, HOT); p.rect(x + 5, y + 6, 3, 1, HOT); }
      else { p.rect(x - 1, y + 6, 8, 1, HOT); p.rect(x, y + 6, 3, 1, GLOW); if (q === 'wind' || q === 'bare_wind') p.rect(x - 1, y + 5, 8, 1, HOT); }
    } else { p.px(x + 7, y + 4, K); p.px(x + 7, y + 7, K); stars(p, [[x, 1], [x + 7, 0], [x + 14, 2]]); }
    cracks(p, [[x + 7, y + 13], [28, y + 17], [27, 27]]);
    if (q === 'attack') for (const yy of [20, 28]) p.rect(8, yy, 5, 1, WHITE);
    if (bare && q !== 'bare') p.px(x + 3, y + 14, GLOW);
  };
}
function pikeFace(p: Pix, q: string): () => void {
  // The thrust itself, up or down: longer than he is tall, so it is a picture of its own (see `pieces`).
  if (q === 'pike_down') { pike(p, 28, 0, 28, 26, false); return () => { for (const x of [23, 34]) p.rect(x, 21, 1, 6, WHITE); }; }
  if (q === 'pike_up') { pike(p, 28, 35, 28, 9, false); return () => { for (const x of [23, 34]) p.rect(x, 9, 1, 6, WHITE); }; }
  const back = q.startsWith('back');
  const wind = q.endsWith('wind');
  const hit = q.endsWith('attack');
  const s = q.endsWith('walk') ? 2 : 0;
  const y = 5 + (hit ? 2 : wind ? 1 : 0) - (s ? 1 : 0);
  p.rect(23, 27, 3, 7 - s, SLAG.b);
  p.rect(30, 27, 3, 7, SLAG.d);
  p.rect(21, 33 - s, 6, 2, SLAG.l);
  p.rect(29, 33, 6, 2, SLAG.d);
  p.poly([23, y + 11, 33, y + 11, 32, 28, 24, 28], back ? SLAG.d : SLAG.b);
  if (back) {
    if (wind) pike(p, 40, 35, 40, 15, true);
    else if (hit) { p.rect(35, 6, 1, 18, SHAFT.b); p.rect(36, 6, 1, 18, SHAFT.d); }
    else pike(p, 41, 34, 41, 9 - (s ? 1 : 0), false);
    limb(p, [[24, y + 13], [17, y + 17], [18, y + 21]], SLAG.l, SLAG.d);
    limb(p, [[32, y + 13], [hit ? 39 : 38, y + (hit ? 11 : wind ? 22 : 17)], [hit ? 36 : 40, y + (hit ? 5 : wind ? 24 : 16)]], SLAG.d, SLAG.dd);
    bucket(p, 21, y, 2);
    return () => { p.rect(27, y + 3, 2, 5, SLAG.dd); cracks(p, [[26, 22], [29, 26]]); };
  }
  bucket(p, 21, y, 1);
  if (wind) { limb(p, [[23, y + 13], [18, y + 17], [25, 24]], SLAG.l, SLAG.d); limb(p, [[33, y + 13], [37, y + 17], [31, 24]], SLAG.d, SLAG.dd); pike(p, 39, 3, 29, 24, true); p.ell(31, 21, 2, 2, SLAG.l); }
  else if (hit) { limb(p, [[23, y + 13], [22, 24]], SLAG.l, SLAG.d); limb(p, [[33, y + 13], [34, 24]], SLAG.d, SLAG.dd); p.rect(28, 17, 1, 19, SHAFT.b); p.rect(29, 17, 1, 19, SHAFT.d); p.ell(26, 24, 2, 2, SLAG.l); p.ell(31, 26, 2, 2, SLAG.d); }
  else { pike(p, 14, 34, 14, 9 - (s ? 1 : 0), false); limb(p, [[23, y + 13], [18, y + 18], [15, y + 16]], SLAG.l, SLAG.d); limb(p, [[33, y + 13], [38, y + 17], [37, y + 21]], SLAG.d, SLAG.dd); }
  return () => { p.rect(22, y + 6, 13, 1, HOT); p.rect(24, y + 6, 3, 1, GLOW); p.rect(30, y + 6, 3, 1, GLOW); if (wind) p.rect(22, y + 5, 13, 1, HOT); if (!hit && !wind) cracks(p, [[26, 20], [29, 24]]); };
}

// ----------------------------------------------------------- Flying Tongs
const IRON = tone('#7c7890');
function tongs(p: Pix, q: string): void | (() => void) {
  if (q === 'stuck') {
    // Its jaws in the floor, its handles waving.
    p.poly([12, 26, 9, 21, 13, 14, 16, 14, 13, 21, 15, 26], IRON.l);
    p.poly([18, 26, 21, 21, 17, 14, 14, 14, 17, 21, 15, 26], IRON.d);
    limb(p, [[14, 13], [8, 6], [3, 5]], IRON.l, IRON.d);
    limb(p, [[16, 13], [22, 6], [27, 5]], IRON.b, IRON.dd);
    p.ell(15, 13, 3.6, 3.6, IRON.b);
    return () => { daze(p, 14, 12); stars(p, [[8, 1], [15, 0], [21, 2]]); };
  }
  const coal = q === 'rest' || q === 'walk' || q === 'wind';
  // How far the handles beat, how wide the jaws stand.
  const up = q === 'walk' || q === 'bare2' ? 5 : q === 'gape' ? -3 : q === 'attack' ? -1 : q === 'hurt' ? 7 : 0;
  const wide = q === 'gape' ? 6 : q === 'attack' ? 0 : q === 'bare' ? 4 : q === 'fetch' ? 1 : 2;
  const y = q === 'fetch' ? 13 : q === 'attack' ? 13 : 10;
  const j = y + 11;
  // The far arm, then the near one over it: an X with an eye where they cross.
  limb(p, [[1, y - 6 + up], [6, y - 7 + up], [14, y], [20 + wide, y + 5], [15 + Math.max(1, wide), j]], IRON.b, IRON.dd);
  limb(p, [[29, y - 6 + up], [24, y - 7 + up], [16, y], [10 - wide, y + 5], [15 - Math.max(1, wide), j]], IRON.l, IRON.d);
  p.rect(0, y - 7 + up, 4, 3, IRON.d);
  p.rect(27, y - 7 + up, 4, 3, IRON.d);
  if (coal) p.ball(15.5, j, q === 'wind' ? 5 : 4, q === 'wind' ? 4.6 : 3.8, EMBER, HOT, GLOW);
  p.ell(15.5, y + 0.5, 4, 4, IRON.b);
  return () => {
    p.ell(15.5, y + 0.5, 2.6, 2.6, q === 'hurt' ? IRON.dd : WHITE);
    if (q === 'hurt') { p.rect(14, y, 4, 1, WHITE); return; }
    p.rect(15, y, 2, 2, coal ? HOT : K);
    if (q === 'gape' || q === 'wind') { p.rect(13, y - 2, 6, 1, IRON.dd); }
    if (coal) { p.px(13, j - 1, WHITE); p.px(16, j - 6, GLOW); p.px(18, j - 4, EMBER); }
    if (q === 'gape') for (const x of [8, 22]) { p.px(x, j - 3, WHITE); p.px(x, j - 1, WHITE); }
    if (q === 'attack') { p.rect(7, y - 2, 1, 6, WHITE); p.rect(23, y - 2, 1, 6, WHITE); }
    if (q === 'fetch') { p.px(12, 25, GLOW); p.px(18, 25, EMBER); p.px(15, 23, GLOW); }
  };
}

// -------------------------------------------------------- Marching Banner
function banner(p: Pix, q: string): void | (() => void) {
  const r = tone('#b23c40');
  const g = tone('#c9a04a');
  const k = tone('#6d6470');
  const O = 2; // (the cloth swings out to both sides)
  const dy = q === 'walk' ? -1 : q === 'wind' ? 1 : q === 'raise' ? -4 : q === 'sulk' ? 4 : 0;
  const lx = q === 'attack' ? -3 : q === 'wind' ? 2 : 0;
  const Y = 4 + dy;
  const burnt = q.startsWith('burnt');
  if (q === 'low' || q === 'burnt_wind') {
    // The pole goes down like a lance held in two hands, the gold tip lights.
    p.line(30, 14, 6, 26, k.b);
    p.line(30, 15, 6, 27, k.d);
    p.poly([0, 29, 6, 23, 8, 28], g.l);
    if (burnt) p.poly([14, 15, 28, 8, 30, 14, 22, 20, 18, 17], r.dd);
    else { p.poly([12, 14, 28, 6, 31, 14, 30, 30, 26, 26, 23, 31, 20, 26, 16, 30, 13, 24], r.b); p.poly([24, 8, 28, 6, 31, 14, 30, 30, 27, 27, 26, 14], r.d); p.line(12, 14, 28, 6, g.b); }
    return () => { p.px(1, 28, WHITE); p.px(2, 26, GOLD); p.px(4, 29, GOLD); if (!burnt) { p.poly([15, 16, 19, 17, 15, 19], WHITE); p.poly([25, 13, 21, 16, 25, 17], WHITE); } else { p.px(17, 14, EMBER); p.px(26, 10, GOLD); } };
  }
  p.rect(12 + O, 3 + Y, 2, 27 - Y, k.b);
  p.rect(13 + O, 3 + Y, 1, 27 - Y, k.d);
  const half = q === 'raise' ? 10 : 8;
  p.rect(13 + O - half + lx, 4 + Y, half * 2, 2, g.b);
  p.rect(13 + O - half + lx, 4 + Y, half, 1, g.ll);
  p.poly([12 + O, Y, 14 + O, Y, 15 + O, 3 + Y, 11 + O, 3 + Y], g.l);
  p.poly([11 + O, 30, 15 + O, 30, 13 + O, 34], g.d);
  if (burnt) {
    const s = q === 'burnt2' ? 1 : 0;
    p.poly([6 + O, 6 + Y, 20 + O, 6 + Y, 19 + O, 9 + Y + s, 16 + O, 8 + Y, 14 + O, 11 + Y + s, 11 + O, 8 + Y, 8 + O, 10 + Y], r.dd);
    return () => { p.px(8 + O, 10 + Y, EMBER); p.px(14 + O, 11 + Y + s, GLOW); p.px(19 + O, 9 + Y, EMBER); p.px(11 + O + s, 13 + Y, '#8a7f86'); };
  }
  const b = q === 'attack' ? -8 : q === 'wind' ? 7 : q === 'walk' ? -1 : 0;
  const h = (q === 'attack' ? 17 : q === 'sulk' ? 19 : 23) + Y;
  const w0 = q === 'raise' ? 9 : 7;
  const w1 = q === 'raise' ? 11 : q === 'sulk' ? 5 : 7;
  const m = 13 + O;
  p.poly([m - w0 + lx, 6 + Y, m + w0 + lx, 6 + Y, m + w0 + b, 13 + Y, m + w1 + b * 1.2, h, m + 3 + b * 1.2, h - 4, m + b * 1.2, h + 1, m - 3 + b * 1.2, h - 4, m - w1 + b * 1.2, h - 1, m - w0 + b, 13 + Y], r.b);
  p.poly([m + 3 + lx, 6 + Y, m + w0 + lx, 6 + Y, m + w0 + b, 13 + Y, m + w1 + b * 1.2, h, m + 4 + b * 1.2, h - 3, m + 4 + b, 13 + Y], r.d);
  p.poly([m - w0 + lx, 6 + Y, m - w0 + 3 + lx, 6 + Y, m - w0 + 2 + b, 13 + Y, m - w1 + 1 + b * 1.2, h - 2, m - w1 + b * 1.2, h - 1, m - w0 + b, 13 + Y], r.l);
  p.rect(m - 5 + lx + b * 0.3, 8 + Y, 10, 1, g.b);
  const x = m + Math.round(b * 0.8);
  return () => {
    const e = 12 + Y;
    // Hanging on the wall it is only the arms of the garrison; awake, a face looks out of them.
    if (q === 'hidden') { p.poly([x - 3, e, x, e - 3, x + 3, e, x, e + 4], g.b); return; }
    if (q === 'hurt' || q === 'sulk') { p.rect(x - 4, e, 3, 1, WHITE); p.rect(x + 2, e, 3, 1, WHITE); p.rect(x - 1, e + 4, 3, 1, '#2a1420'); if (q === 'sulk') p.px(x + 4, e + 2, '#9fd3e6'); return; }
    p.poly([x - 4, e - 1, x - 1, e + 1, x - 4, e + 2], WHITE);
    p.poly([x + 4, e - 1, x + 1, e + 1, x + 4, e + 2], WHITE);
    p.poly([x - 3, e + 4, x + 3, e + 4, x, e + (q === 'wind' ? 8 : 6)], '#2a1420');
    if (q === 'raise') { p.ell(x + 0.5, e + 5.5, 2.6, 2.6, '#2a1420'); p.px(m - 1, 0, WHITE); p.px(m - 5, 1, GOLD); p.px(m + 5, 1, GOLD); }
    if (q === 'attack') for (const yy of [13, 17, 21]) p.rect(0, yy, 3, 1, '#f0dcc0');
  };
}

// ------------------------------------------------------------- Wall Guard
const WALL = tone('#9a94a4');
const SKIN = tone('#e0b090');
const SHIRT = tone('#5f8fa0');
/** Joints between the stones. */
function courses(p: Pix, x: number, y: number, w: number, h: number): void {
  for (let r = 4; r < h; r += 5) {
    p.rect(x, y + r, w, 1, WALL.d);
    for (let c = (r / 5) % 2 < 1 ? 5 : 2; c < w; c += 7) p.rect(x + c, y + r - 4, 1, 4, WALL.d);
  }
}
/** The little soldier who carries it. dir: -1 looking left, 0 at us, 1 away from us. */
function carrier(p: Pix, x: number, y: number, dir: -1 | 0 | 1, step: number, arms: 'up' | 'out' | 'down'): void {
  p.rect(x + 1, y + 14, 3, 5 - Math.max(0, step), '#4a4652');
  p.rect(x + 6, y + 14, 3, 5 - Math.max(0, -step), '#383440');
  p.poly([x, y + 7, x + 10, y + 7, x + 9, y + 15, x + 1, y + 15], SHIRT.b);
  p.rect(x, y + 7, 3, 7, SHIRT.l);
  p.rect(x + 7, y + 8, 2, 7, SHIRT.d);
  if (arms === 'up') { p.rect(x - 1, y + 1, 2, 7, SKIN.b); p.rect(x + 9, y + 1, 2, 7, SKIN.d); }
  else if (arms === 'out') { p.rect(x - 5, y + 9, 6, 2, SKIN.b); p.rect(x - 4, y + 12, 6, 2, SKIN.d); }
  else { p.rect(x - 1, y + 8, 2, 6, SKIN.b); p.rect(x + 9, y + 8, 2, 6, SKIN.d); }
  p.ball(x + 5, y + 4, 4.6, 4.4, SKIN.b, SKIN.d, SKIN.l);
  // A red cap too small for him.
  p.poly([x + 1, y + 2, x + 9, y + 2, x + 8, y - 2, x + 2, y - 2], '#a83c3c');
  p.rect(x + 1, y + 1, 8, 1, '#d86a5a');
  if (dir === 1) { p.line(x + 2, y + 7, x + 7, y + 14, '#5a3a2a'); p.line(x + 7, y + 7, x + 2, y + 14, '#5a3a2a'); }
}
const carrierFace = (p: Pix, x: number, y: number, dir: number, scared: boolean): void => {
  if (dir > 0) return;
  const s = dir < 0 ? -2 : 0;
  if (scared) { for (const dx of [2, 6]) { p.rect(x + dx + s, y + 3, 2, 3, WHITE); p.px(x + dx + s, y + 4, K); } p.rect(x + 4 + s, y + 7, 2, 1, K); } else { p.px(x + 3 + s, y + 4, K); p.px(x + 7 + s, y + 4, K); }
  p.px(x + 10, y + 1, '#9fd3e6');
  p.px(x + 11, y + 4, '#9fd3e6');
};
function wallGuard(p: Pix, q: string, bare: boolean): void | (() => void) {
  const view = q.startsWith('front') ? 0 : q.startsWith('back') ? 1 : -1;
  const s = q.endsWith('walk') ? 2 : 0;
  if (q === 'slab' || q === 'slab_back') {
    // The wall as it lies there, seen from above, its battlements away from him.
    const far = q === 'slab' ? 1 : -1;
    const y = far > 0 ? 2 : 7;
    p.rect(2, y, 30, 23, WALL.b);
    for (const x of [2, 14, 26]) p.rect(x, far > 0 ? y + 23 : y - 5, 6, 5, WALL.b);
    courses(p, 2, y, 30, 23);
    p.rect(2, far > 0 ? y : y - 5, 1, 28, WALL.ll);
    p.rect(2, y, 30, 1, WALL.l);
    p.rect(30, y, 2, 23, WALL.d);
    p.rect(16, y + 7, 2, 10, K);
    p.rect(13, y + 11, 8, 2, K);
    return () => { for (const [x, yy] of [[0, 1], [32, 2], [0, 29], [31, 30]] as const) p.rect(x, yy, 2, 1, '#cfc0b0'); };
  }
  if (q === 'front_flat' || q === 'back_flat') {
    // He stands behind it in his shirt and pulls.
    const v = q === 'front_flat' ? 0 : 1;
    carrier(p, 12, 11, v, 0, v ? 'up' : 'out');
    if (!v) { p.rect(21, 20, 5, 2, SKIN.b); p.rect(20, 23, 5, 2, SKIN.d); }
    return () => { carrierFace(p, 12, 11, v, true); for (const x of [9, 25]) p.px(x, 13, '#9fd3e6'); };
  }
  if (bare && q !== 'flat') {
    // Without his wall: he alone, and it lies about him in pieces.
    const run = s || q === 'push' ? 2 : 0;
    p.poly([2, 31, 5, 26, 10, 27, 11, 31], WALL.b);
    p.poly([24, 31, 25, 27, 30, 26, 32, 31], WALL.d);
    p.rect(6, 28, 3, 1, WALL.ll);
    carrier(p, 12, 12 + (q === 'hurt' ? 1 : 0), view as -1 | 0 | 1, run, q === 'hurt' ? 'up' : 'down');
    return () => carrierFace(p, 12, 12 + (q === 'hurt' ? 1 : 0), view, true);
  }
  if (q === 'flat') {
    // The wall lies on its face in front of him; he stands there in his shirt.
    p.poly([0, 24, 24, 24, 26, 31, 1, 31], WALL.b);
    p.poly([0, 24, 24, 24, 25, 26, 0, 26], WALL.l);
    for (const x of [6, 13, 19]) p.line(x, 26, x + 1, 30, WALL.d);
    p.rect(1, 28, 24, 1, WALL.d);
    carrier(p, 22, 12, -1, 0, 'up');
    return () => { carrierFace(p, 22, 12, -1, true); for (const [x, y] of [[1, 20], [8, 21], [16, 20]] as const) p.rect(x, y, 2, 1, '#cfc0b0'); };
  }
  if (view === 0) {
    const y = q === 'front_wind' ? 5 : q === 'front_attack' ? 9 : 7;
    p.rect(8, 27 - s, 5, 5, '#4a4652');
    p.rect(21, 27, 5, 5, '#383440');
    if (q === 'front_attack') { p.rect(10, 0, 3, 9, SKIN.b); p.rect(21, 0, 3, 9, SKIN.d); }
    p.rect(3, y, 28, 21, WALL.b);
    for (const x of [3, 14, 25]) { p.rect(x, y - 5, 6, 5, WALL.b); p.rect(x, y - 5, 6, 1, WALL.ll); p.rect(x + 4, y - 4, 2, 4, WALL.d); }
    courses(p, 3, y, 28, 21);
    p.rect(3, y - 4, 1, 26, WALL.ll);
    p.rect(29, y, 2, 21, WALL.d);
    p.rect(16, y + 6, 2, 10, K);
    p.rect(13, y + 10, 8, 2, K);
    if (q === 'front_wind') { p.rect(2, 26, 3, 3, SKIN.b); p.rect(29, 26, 3, 3, SKIN.d); }
    return () => { p.px(16, y + 9, GOLD); p.px(17, y + 9, GOLD); if (q === 'front_wind') for (const x of [6, 14, 24]) p.rect(x, 31, 3, 1, '#cfc0b0'); if (q === 'front_attack') for (const x of [1, 15, 29]) p.rect(x, 30, 4, 1, '#cfc0b0'); };
  }
  if (view === 1) {
    const y = q === 'back_wind' ? 5 : 7;
    p.rect(3, y, 28, 18, WALL.d);
    for (const x of [3, 14, 25]) { p.rect(x, y - 4, 6, 4, WALL.d); p.rect(x, y - 4, 6, 1, WALL.b); }
    for (const yy of [6, 11, 16]) p.rect(3, y + yy, 28, 1, WALL.dd);
    carrier(p, 12, 12, 1, s, 'up');
    p.rect(9, 12, 3, 2, '#5a3a2a');
    p.rect(22, 12, 3, 2, '#5a3a2a');
    return () => { p.px(23, 14, '#9fd3e6'); p.px(10, 17, '#9fd3e6'); };
  }
  // From the side the wall is a hand thick, and he behind it.
  const lift = q === 'push' ? -3 : 0;
  const lean = q === 'lean' ? -7 : q === 'attack' ? -3 : 0;
  const cx = 14 + (q === 'attack' ? -2 : 0) + (q === 'hurt' ? 2 : 0);
  carrier(p, cx, 12, -1, s || (q === 'attack' ? 2 : 0), 'out');
  if (q === 'polish') p.rect(3, 8, 7, 2, SKIN.b);
  const top = 1 + lift;
  p.poly([4 + lean, top, 10 + lean, top, 10, 29 + lift, 4, 29 + lift], WALL.b);
  p.poly([4 + lean, top, 6 + lean, top, 6, 29 + lift, 4, 29 + lift], WALL.ll);
  p.poly([9 + lean, top, 11 + lean, top, 11, 29 + lift, 9, 29 + lift], WALL.d);
  for (const y of [7, 13, 19, 25]) p.rect(4 + Math.round((lean * (29 - y)) / 28), y + lift, 7, 1, WALL.dd);
  if (q === 'attack') p.rect(3, 27, 9, 2, WALL.b);
  return () => {
    carrierFace(p, cx, 12, -1, q === 'hurt');
    if (q === 'push') { p.rect(2, 30, 3, 1, '#cfc0b0'); p.rect(9, 30, 3, 1, '#cfc0b0'); }
    if (q === 'lean') { p.px(12, 6, WHITE); p.px(14, 4, WHITE); }
    if (q === 'attack') for (const y of [16, 22, 28]) p.rect(26, y, 6, 1, '#cfc0b0');
    if (q === 'polish') { p.rect(1, 6, 3, 5, '#f0dcc0'); p.px(2, 13, WHITE); p.px(1, 15, WHITE); p.px(3, 14, WHITE); }
  };
}

// ------------------------------------------------------------ Mortar Toad
function mortar(p: Pix, q: string): void | (() => void) {
  const i = tone('#6a6a80');
  const b = tone('#b8883e');
  const T = 6;
  if (q === 'crouch') {
    // Pressed flat and wide, its hind legs folded high beside it, its eyes on the spot.
    for (const [x, c, u] of [[4, i.b, i.l], [30, i.d, i.b]] as const) { p.ell(x, 23, 4, 5.4, c); p.ell(x, 21, 2, 2, u); p.rect(x - 4, 28, 8, 2, i.dd); }
    p.ball(17, 25, 12.4, 5.6, i.b, i.dd, i.l);
    p.poly([10, 22, 24, 22, 23, 18, 11, 18], i.b);
    p.rect(9, 15, 16, 3, b.b);
    p.rect(9, 15, 6, 1, b.ll);
    for (const x of [9, 20]) p.rect(x, 29, 5, 2, i.l);
    return () => {
      p.rect(12, 15, 10, 1, K);
      for (const x of [9, 21]) { p.rect(x, 21, 4, 3, K); p.rect(x + 1, 22, 2, 1, GOLD); p.rect(x, 20, 4, 1, i.dd); }
      p.rect(11, 27, 12, 1, K);
    };
  }
  if (q === 'leap') {
    // In the air: one body, its long legs hanging down from it.
    limb(p, [[9, 19], [4, 23], [7, 29]], i.b, i.dd);
    limb(p, [[25, 19], [30, 23], [27, 29]], i.d, i.dd);
    p.rect(3, 28, 6, 2, i.l);
    p.rect(26, 28, 6, 2, i.d);
    limb(p, [[13, 21], [12, 27]], i.l, i.d);
    limb(p, [[21, 21], [22, 27]], i.b, i.dd);
    p.ball(17, 17, 10.4, 6.6, i.b, i.dd, i.l);
    p.poly([11, 13, 23, 13, 22, 7, 12, 7], i.b);
    p.rect(12, 7, 3, 6, i.l);
    p.rect(10, 5, 14, 3, b.b);
    p.rect(10, 5, 5, 1, b.ll);
    p.ell(17, 21, 6, 2.4, '#9a8a80');
    return () => { p.rect(12, 5, 10, 1, K); for (const x of [9, 21]) { p.rect(x, 14, 4, 3, K); p.rect(x + 1, 15, 2, 2, GOLD); } p.rect(12, 19, 10, 1, K); };
  }
  if (q === 'flop') {
    const flat = q === 'flop';
    const y = flat ? 25 : 17;
    for (const [x, c] of [[1, i.b], [23, i.d]] as const) p.poly(flat ? [x, 28, x + 9, 28, x + 9, 31, x, 31] : [x, 31, x + 2, 25, x + 7, 25, x + 9, 31], c);
    p.ball(17, y + 1, flat ? 14 : 10, flat ? 6 : 7.4, i.b, i.dd, i.l);
    p.poly(flat ? [10, y - 3, 24, y - 3, 23, y - 7, 11, y - 7] : [11, y - 3, 23, y - 3, 22, y - 9, 12, y - 9], i.b);
    p.rect(flat ? 9 : 10, y - (flat ? 9 : 11), flat ? 16 : 14, 3, b.b);
    p.rect(flat ? 9 : 10, y - (flat ? 9 : 11), 6, 1, b.ll);
    return () => {
      p.rect(12, y - (flat ? 9 : 11), 10, 1, K);
      for (const x of [9, 21]) { p.rect(x, y - 2, 4, 3, K); p.rect(x + 1, y - 2 + (flat ? 0 : 1), 2, 2, flat ? '#ffffff' : GOLD); }
      if (flat) { p.rect(11, y + 3, 12, 1, K); for (const x of [0, 6, 25, 31]) p.rect(x, 30, 3, 1, '#cfc0b0'); } else { p.rect(9, y - 3, 4, 1, i.dd); p.rect(21, y - 3, 4, 1, i.dd); p.rect(13, y + 5, 8, 1, K); }
    };
  }
  const dy = q === 'walk' ? -2 : q === 'wind' ? 2 : q === 'attack' ? 1 : q === 'hurt' ? 2 : 0;
  const y = 15 + T + dy;
  const X = 3;
  for (const [x, c] of [[4, i.b], [19, i.d]] as const) { p.ell(X + x + 2.5, 27, 3.6, 3.4, c); p.rect(X + x, 29, 6, 2, i.dd); p.px(X + x, 30, b.l); p.px(X + x + 3, 30, b.l); }
  p.ball(X + 14, y + 1, 9.4, 7, i.b, i.dd, i.l);
  // The barrel stands on its back, mouth up; loading, the whole mouth is open.
  p.poly([X + 8, y - 3, X + 20, y - 3, X + 19, y - 9, X + 9, y - 9], i.b);
  p.rect(X + 9, y - 9, 3, 7, i.l);
  p.rect(X + 17, y - 9, 3, 6, i.d);
  p.rect(X + 7, y - 11, 14, 3, b.b);
  p.rect(X + 7, y - 11, 5, 1, b.ll);
  p.rect(X + 16, y - 10, 5, 2, b.d);
  p.rect(X + 8, y - 4, 12, 1, b.b);
  if (q === 'wind') p.ball(X + 14, y + 5, 7, 3.6, '#9a8a80', i.d, '#c0b0a0');
  if (q === 'load' || q === 'load2') limb(p, [[X + 6, y + 6], [X + 1, y + 5], [X + 1, y + (q === 'load' ? 9 : 2)]], i.l, i.d);
  return () => {
    p.rect(X + 9, y - 11, 10, 1, K);
    if (q === 'wind') { p.rect(X + 9, y - 11, 10, 1, EMBER); p.rect(X + 11, y - 13, 6, 2, EMBER); p.rect(X + 12, y - 13, 3, 1, GOLD); }
    for (const x of [7, 17]) {
      p.rect(X + x, y - 1, 4, 3, K);
      if (q === 'hurt') p.rect(X + x, y, 4, 1, GOLD);
      else if (q === 'burst') { p.px(X + x, y - 1, GOLD); p.px(X + x + 2, y - 1, GOLD); p.px(X + x + 1, y, GOLD); p.px(X + x, y + 1, GOLD); p.px(X + x + 2, y + 1, GOLD); }
      else p.rect(X + x + 1, y - (q === 'count' ? 1 : 0), 2, q === 'count' ? 2 : 1, GOLD);
      if (q === 'wind') p.rect(X + x, y - 1, 4, 1, i.dd);
    }
    if (q !== 'load' && q !== 'load2') { p.rect(X + 8, y + 4, 12, 1, K); for (const x of [9, 12, 15, 18]) p.px(X + x, y + 5, b.b); }
    if (q === 'attack') { p.ell(X + 14, 4, 3.8, 3.6, K); p.px(X + 12, 3, '#9a9aac'); p.rect(X + 11, 8, 6, 2, GLOW); p.px(X + 9, 8, EMBER); p.px(X + 18, 8, EMBER); }
    if (q === 'load' || q === 'load2') { p.ell(X + 14, y + 5, 6.4, 3.2, '#5a2630'); p.rect(X + 10, y + 6, 8, 1, '#c8707a'); const by = q === 'load' ? y + 9 : y + 1; p.ell(X + 1, by, 3, 2.8, K); p.px(X, by - 1, '#9a9aac'); }
    if (q === 'burst') { p.line(X + 6, y - 2, X + 10, y + 5, EMBER); p.line(X + 16, y - 8, X + 18, y - 2, EMBER); p.rect(X + 11, y - 13, 6, 2, '#8a7f86'); p.rect(X + 8, y - 16, 4, 2, '#6b5f66'); p.rect(X + 15, y - 18, 4, 3, '#6b5f66'); }
    if (q === 'count') { p.px(X + 2, y + 2, i.ll); p.px(X + 1, y + 3, i.ll); }
  };
}

// --------------------------------------------------------- Drain Gargoyle
const ROCK = tone('#8c8496');
function gargoyle(p: Pix, q: string): void | (() => void) {
  if (q === 'jet' || q === 'jet2') {
    // The slag, from its mouth (27, 6) outward and down to the end of what it burns.
    const s = q === 'jet2' ? 2 : 0;
    p.poly([29, 5, 29, 9, 20, 15, 10, 20 + s, 4, 25, 3, 20 - s, 2, 14 + s, 6, 9, 16, 5], HOT);
    p.poly([28, 6, 28, 8, 18, 12, 9, 18 + s, 5, 22, 5, 17, 8, 11 - s, 17, 7], EMBER);
    p.poly([27, 6, 26, 8, 17, 10, 11, 14 + s, 10, 12, 17, 8], GLOW);
    return () => { for (const [x, y] of [[1, 11], [0, 19], [7, 25], [14, 22], [3, 7]] as const) p.rect(x + (s ? 1 : 0), y - (s ? 1 : 0), 2, 2, (x + s) % 2 ? GLOW : EMBER); p.px(20, 8, WHITE); p.px(12, 12 + s, WHITE); };
  }
  if (q === 'cling' || q === 'land') {
    // Crosswise on the wall: claws in the stone behind it, its head turned back into the room.
    p.poly([20, 5, 26, 1, 31, 4, 30, 10, 33, 13, 24, 15], ROCK.d);
    p.ball(23, 15, 6.4, 7.4, ROCK.b, ROCK.d, ROCK.l);
    limb(p, [[26, 9], [32, 7]], ROCK.d, ROCK.dd);
    limb(p, [[26, 20], [32, 22]], ROCK.d, ROCK.dd);
    limb(p, [[18, 11], [13, 8]], ROCK.b, ROCK.d);
    p.ball(12, 9, 4.8, 4.2, ROCK.b, ROCK.d, ROCK.l);
    p.poly([9, 8, 3, 9, 3, 14, 9, 13], ROCK.b);
    p.poly([12, 6, 13, 1, 16, 6], ROCK.l);
    limb(p, [[24, 21], [21, 26], [16, 26]], ROCK.d, ROCK.dd);
    return () => { p.rect(2, 10, 2, 3, K); p.px(10, 8, GLOW); p.px(11, 8, EMBER); if (q === 'land') { stars(p, [[5, 3], [10, 1]]); p.rect(28, 25, 4, 1, '#cfc0b0'); } };
  }
  if (q === 'attack' || q === 'attack2') {
    // Flat through the air, wings back.
    const f = q === 'attack2' ? 5 : 0;
    p.poly([15, 14, 21, 3 + f, 30, 1 + f * 2, 27, 8 + f, 32, 10 + f, 24, 16], ROCK.d);
    p.poly([15, 14, 21, 3 + f, 30, 1 + f * 2, 22, 7 + f], ROCK.l);
    p.poly([9, 12, 27, 13, 30, 18, 24, 21, 11, 20], ROCK.b);
    p.poly([11, 18, 28, 17, 24, 21, 12, 21], ROCK.d);
    p.ball(8, 14, 5, 4.4, ROCK.b, ROCK.d, ROCK.l);
    p.poly([6, 12, 0, 14, 0, 18, 6, 18], ROCK.b);
    p.poly([9, 11, 13, 6, 13, 12], ROCK.l);
    limb(p, [[12, 20], [6, 23]], ROCK.b, ROCK.d);
    limb(p, [[26, 18], [32, 20]], ROCK.d, ROCK.dd);
    return () => { p.rect(0, 15, 1, 2, K); p.px(6, 13, WHITE); p.px(7, 13, K); for (const x of [3, 5, 7]) p.px(x, 25, WHITE); };
  }
  const low = q === 'wind' ? 4 : q === 'hurt' ? 3 : 0;
  const long = q === 'fill' ? 3 : q === 'spout' ? 4 : 0;
  const hx = 9 - long + (q === 'wind' ? 2 : 0);
  const hy = 9 + low - (q === 'fill' ? 3 : 0) + (q === 'walk' ? 1 : 0);
  // The wing: folded on its back, half open when it is about to leap.
  if (q === 'wind') p.poly([19, 14, 22, 3, 32, 0, 30, 7, 34, 10, 27, 18], ROCK.d);
  else p.poly([18, 14 + low, 23, 1 + low, 25, 6 + low, 29, 3 + low, 29, 9 + low, 34, 9 + low, 30, 19, 24, 20], ROCK.d);
  if (q !== 'wind') { p.line(19, 13 + low, 23, 2 + low, ROCK.l); p.line(24, 14 + low, 29, 4 + low, ROCK.b); p.line(27, 17 + low, 33, 10 + low, ROCK.b); }
  limb(p, [[26, 22], [32, 24], [31, 19]], ROCK.d, ROCK.dd);
  p.ball(22, 17 + low * 0.5, 7.4, 6, ROCK.b, ROCK.d, ROCK.l);
  p.poly([14, 13 + low, 19, 11 + low, 20, 20, 15, 22], ROCK.b);
  const s = q === 'walk' ? 2 : 0;
  p.rect(14 - s, 20, 4, 6, ROCK.b);
  p.rect(23 + s, 21, 5, 5, ROCK.d);
  p.rect(12 - s, 25, 5, 1, ROCK.l);
  p.rect(21 + s, 25, 6, 1, ROCK.d);
  // A long neck, a dog's muzzle with a round hole for a mouth.
  p.poly([hx + 2, hy + 2, hx + 5, hy - 3, 20, 12 + low, 16, 18 + low * 0.5], ROCK.b);
  p.ball(hx, hy, 5, 4.4, ROCK.b, ROCK.d, ROCK.l);
  p.poly([hx - 2, hy - 2, hx - 8, hy - 1, hx - 8, hy + 5, hx - 1, hy + 4], ROCK.b);
  p.rect(hx - 8, hy - 1, 6, 1, ROCK.ll);
  p.poly([hx, hy - 3, hx + 1, hy - 8, hx + 5, hy - 3], ROCK.l);
  p.poly([hx + 3, hy - 3, hx + 6, hy - 7, hx + 7, hy - 1], ROCK.d);
  return () => {
    const hot = q === 'fill' || q === 'spout';
    p.rect(hx - 9, hy + 1, 3, 3, hot ? GLOW : K);
    if (hot) { p.rect(hx - 7, hy - 1, 6, 1, EMBER); p.px(hx - 4, hy + 2, EMBER); p.px(hx + 5, hy + 3, EMBER); p.px(15, 14, EMBER); }
    if (q === 'hidden') { p.rect(hx - 1, hy - 1, 2, 1, ROCK.dd); for (const [x, y] of [[15, 13], [18, 12], [20, 13], [24, 17], [26, 19], [6, 5], [8, 6], [16, 21]] as const) p.rect(x, y, 2, 1, '#7a8a62'); return; }
    if (q === 'hurt') { p.rect(hx - 2, hy - 1, 3, 1, K); return; }
    p.px(hx - 2, hy - 1, GLOW);
    p.px(hx - 1, hy - 1, K);
    if (q === 'lick') { p.rect(hx - 9, hy + 4, 2, 2, '#d8707a'); }
    if (q === 'wind') { p.rect(10, 25, 3, 1, '#cfc0b0'); p.rect(28, 25, 3, 1, '#cfc0b0'); }
    if (q === 'spout') { p.rect(0, hy + 2, Math.max(0, hx - 8), 3, EMBER); p.rect(0, hy + 3, 2, 3, HOT); }
  };
}

export const FOES: FoePainter[] = [
  {
    id: 'd07_slag_crawler', w: 56, h: 36, shadow: 8,
    poses: ['rest', 'walk', 'sleep', 'sleep2', 'wind', 'attack', 'march', 'march2', 'brace', 'aside', 'stunned', 'hurt', 'bare', 'bare2', 'bare_wind', 'bare_attack', 'bare_hurt', 'front', 'front_walk', 'front_wind', 'front_attack', 'back', 'back_walk', 'back_wind', 'back_attack', 'pike_down', 'pike_up'],
    noShadow: ['pike_down', 'pike_up'],
    paint: (p, q) => (/^(front|back|pike)/.test(q) ? pikeFace(p, q) : pikeSide(p, q)),
  },
  { id: 'd07_cinder_bat', w: 31, h: 28, shadow: 6, poses: ['rest', 'walk', 'wind', 'bare', 'bare2', 'gape', 'attack', 'stuck', 'fetch', 'hurt'], paint: tongs },
  { id: 'd07_rift_turret', w: 32, h: 34, shadow: 5, poses: ['rest', 'hidden', 'walk', 'raise', 'wind', 'attack', 'low', 'sulk', 'burnt', 'burnt2', 'burnt_wind', 'hurt'], paint: banner },
  {
    id: 'd07_bastion_guard', w: 34, h: 32, shadow: 12, bare: true,
    poses: ['rest', 'walk', 'polish', 'push', 'attack', 'lean', 'flat', 'hurt', 'front', 'front_walk', 'front_wind', 'front_attack', 'back', 'back_walk', 'back_wind', 'back_attack', 'front_flat', 'back_flat', 'slab', 'slab_back'],
    noShadow: ['slab', 'slab_back'],
    paint: wallGuard,
  },
  { id: 'd07_magma_golem', w: 34, h: 32, shadow: 12, noShadow: ['flop', 'leap'], poses: ['rest', 'walk', 'count', 'wind', 'attack', 'load', 'load2', 'burst', 'leap', 'flop', 'hurt', 'crouch'], paint: mortar },
  { id: 'd07_seam_mite', w: 34, h: 27, shadow: 10, noShadow: ['attack', 'attack2', 'cling', 'land', 'jet', 'jet2'], poses: ['rest', 'walk', 'hidden', 'lick', 'wind', 'attack', 'attack2', 'cling', 'land', 'fill', 'spout', 'hurt', 'jet', 'jet2'], paint: gargoyle },
];

export const THINGS: ThingPainter[] = [
  // The pike, thrown away: its point still glows.
  { id: 'pike', w: 38, h: 9, frames: 2, paint(p, f) { pike(p, 36, 4, 10, 4, f === 1); } },
  { id: 'slag_helm', w: 20, h: 14, frames: 2, paint(p, f) { bucket(p, 2, 1 + f, 2); return () => { p.rect(3, 7 + f, 12, 1, '#7a3020'); }; } },
  {
    id: 'coal', w: 16, h: 14, frames: 2, rim: false,
    paint(p, f) {
      p.ell(8, 11, 7, 2.6, '#4a2420');
      p.ell(8, 10.6, 5, 1.8, HOT);
      p.ball(8, 8, 3.8, 3.4, EMBER, HOT, GLOW);
      p.poly(f ? [5, 7, 7, 1, 9, 5, 11, 2, 11, 8] : [5, 7, 5, 3, 8, 6, 10, 0, 11, 8], GLOW);
      p.px(8, 4, WHITE);
    },
  },
  { id: 'tong_halves', w: 26, h: 10, frames: 1, paint(p) { limb(p, [[1, 7], [6, 3], [12, 5]], IRON.l, IRON.d); limb(p, [[14, 3], [20, 6], [25, 4]], IRON.b, IRON.dd); p.ell(13, 6, 2.6, 2.4, IRON.d); return () => { p.px(12, 5, WHITE); p.px(14, 7, WHITE); }; } },
  {
    id: 'fallen_banner', w: 32, h: 12, frames: 1,
    paint(p) { p.line(1, 9, 30, 4, '#8d8490'); p.line(1, 10, 30, 5, '#4a4450'); p.poly([7, 5, 24, 1, 28, 7, 22, 11, 16, 9, 10, 11, 5, 9], '#b23c40'); p.poly([14, 5, 24, 1, 28, 7, 20, 8], '#7e2c34'); p.poly([7, 5, 14, 3, 13, 5, 7, 8], '#d06a62'); return () => { p.rect(12, 7, 3, 1, WHITE); }; },
  },
  { id: 'ball', w: 13, h: 13, frames: 2, paint(p, f) { p.ball(6.5, 6.5, 5, 5, '#4c4858', '#2a2630', '#9a9aac'); return () => { p.px(f ? 9 : 4, f ? 8 : 4, '#e8e4f0'); }; } },
  { id: 'dud', w: 14, h: 10, frames: 1, paint(p) { p.ball(7, 5, 4.4, 4.2, '#4c4858', '#2a2630', '#9a9aac'); return () => { p.px(3, 1, '#9fd3e6'); p.px(11, 3, '#9fd3e6'); }; } },
  {
    id: 'slag_pool', w: 26, h: 14, frames: 3, rim: false,
    paint(p, f) { const c = f === 2 ? HOT : EMBER; p.ell(13, 7, 11, 5, '#4a2420'); p.ell(12, 7, 9.6 - f, 4 - f * 0.6, c); p.ell(18, 9, 4, 2, c); if (f < 2) { p.ell(11, 6, 5 - f, 1.8, GLOW); p.px(17, 8, WHITE); } },
  },
];
