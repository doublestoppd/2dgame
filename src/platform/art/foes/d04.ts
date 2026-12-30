// Whispering Tower: what the wind has torn loose, and what has learned to live in it.
import { K, type Pix } from '../draw';
import { daze, GOLD, thin, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

const WIND = '#d2f5dc';
const RED = tone('#c8574a');
const CREAM = tone('#f0d8a8');
const SKY = tone('#4a6a96');
const COPPER = tone('#b87a48');
const VERD = tone('#6fae98');
const IRON = tone('#4a5568');
const COMB = '#c4493e';
const BEAK = '#e0a03a';
const FEATHER = tone('#3a4460');
const THUNDER = tone('#4f5a7a');
const FULL = tone('#343c5c');
const THIN = tone('#c6d2e2');
const ICE = '#bfe8ff';
const SAIL = tone('#d9e2cf');
const MAST = tone('#7a6248');
const TIN = tone('#53627a');
const SEAM = '#74bf92';
const STONE = tone('#8a8fa0');
const BRASS = tone('#c9964a');

/** The kite: a diamond of four patches round (x, y), `sq` squeezes it, `up` turns it on its head. */
function diamond(p: Pix, x: number, y: number, w: number, h: number, up = false): void {
  const s = up ? -1 : 1;
  const top = y - h * 0.82 * s;
  const low = y + h * 1.18 * s;
  p.poly([x, top, x, y, x - w, y], RED.b);
  p.poly([x, top, x + w, y, x, y], CREAM.b);
  p.poly([x - w, y, x, y, x, low], CREAM.b);
  p.poly([x + w, y, x, low, x, y], SKY.b);
  p.poly([x + w * 0.5, y, x + w, y, x, low], SKY.d);
  p.poly([x, top, x - w * 0.55, y - h * 0.32 * s, x - w * 0.2, y - h * 0.32 * s], RED.l);
  p.poly([x + w * 0.45, y - h * 0.4 * s, x + w, y, x + w * 0.4, y], CREAM.d);
  // The crossed sticks press through the cloth.
  p.line(x, Math.min(top, low) + 1, x, Math.max(top, low) - 2, '#a8843e');
  p.line(x - w + 1, y, x + w - 2, y, '#a8843e');
}
const bow = (p: Pix, x: number, y: number, c: string): void => { p.px(x - 2, y - 1, c); p.px(x - 1, y, c); p.px(x + 2, y - 1, c); p.px(x + 1, y, c); p.px(x - 2, y + 1, c); p.px(x + 2, y + 1, c); };
/** The string with its four bows, painted after the outline. */
function tail(p: Pix, pts: readonly (readonly [number, number])[], bows: readonly (readonly [number, number])[]): void {
  thin(p, pts, '#4a3a34', true);
  bows.forEach(([x, y], i) => bow(p, x, y, [RED.b, CREAM.l, '#7fa6d8', RED.l][i % 4]!));
}
/** Two painted eyes that really look. */
function kiteEyes(p: Pix, x: number, y: number, how: 'open' | 'narrow' | 'shut' | 'down'): void {
  for (const s of [-1, 1]) {
    const u = x + (s < 0 ? -5 : 2);
    if (how === 'shut') { p.rect(u, y + 1, 3, 1, K); continue; }
    if (how === 'narrow') { p.rect(u, y, 4, 1, K); p.px(u + (s < 0 ? 0 : 3), y - 1, K); p.rect(u, y + 1, 4, 2, WHITE); p.rect(u + (s < 0 ? 2 : 1), y + 1, 1, 2, K); continue; }
    p.rect(u, y - 1, 4, 4, WHITE);
    p.rect(u, y + 3, 4, 1, K);
    p.rect(u, y - 2, 4, 1, K);
    p.rect(u + (s < 0 ? 2 : 0), y + (how === 'down' ? 1 : 0), 2, 2, K);
  }
}

/** The arrow under the cock's feet: it says where he will go. */
function arrow(p: Pix, y: number, hot: boolean): void {
  p.rect(3, y, 22, 1, IRON.b);
  p.rect(3, y + 1, 22, 1, IRON.d);
  p.poly([0, y + 1, 5, y - 2.5, 5, y + 4.5], hot ? GOLD : IRON.l);
  p.poly([23, y - 2, 27, y - 2, 25, y + 1, 27, y + 4, 23, y + 4], IRON.b);
}
function post(p: Pix): void {
  p.rect(13, 17, 2, 11, IRON.b);
  p.rect(14, 17, 1, 11, IRON.d);
  p.rect(10, 27, 8, 2, IRON.b);
  p.rect(10, 27, 3, 1, IRON.l);
}
/** The cock edge on: from in front or from behind. */
function cockNarrow(p: Pix, q: string): () => void {
  const back = q.startsWith('back');
  const wind = q.endsWith('wind');
  const go = q.endsWith('attack');
  const w = 3;
  const y = go ? 5 : wind ? 1 : 0;
  if (!go) post(p);
  // Wings spread like the arms of a cross when he means it.
  if (wind || go) {
    p.poly([11, 9 + y, 5, 5 + y, 3, 8 + y, 5, 13 + y, 11, 14 + y], COPPER.b);
    p.poly([17, 9 + y, 23, 5 + y, 25, 8 + y, 23, 13 + y, 17, 14 + y], COPPER.d);
    p.line(5, 8 + y, 10, 11 + y, VERD.b);
    p.line(22, 8 + y, 18, 11 + y, VERD.d);
  }
  p.rect(14 - w, 6 + y, w * 2, 12, back ? COPPER.d : COPPER.b);
  p.rect(14 - w, 6 + y, 2, 12, back ? COPPER.b : COPPER.l);
  p.rect(13 + w, 6 + y, 1, 12, back ? COPPER.dd : COPPER.d);
  p.rect(12, 2 + y, 4, 4, COMB);
  p.px(12, 1 + y, COMB);
  p.px(14, 1 + y, COMB);
  if (back) {
    // The tail hides him: three long feathers.
    p.poly([11, 5 + y, 14, 2 + y, 17, 5 + y, 17, 13 + y, 11, 13 + y], COPPER.d);
    p.line(12, 5 + y, 12, 12 + y, VERD.b);
    p.line(14, 3 + y, 14, 12 + y, VERD.l);
    p.line(16, 5 + y, 16, 12 + y, VERD.d);
  } else p.rect(14 - w, 13 + y, w * 2, 2, VERD.b);
  // The arrow, seen from its point (or its feathers).
  const ay = 19 + (go ? 4 : 0);
  p.ell(14, ay + 0.5, wind || go ? 4 : 3, wind || go ? 3.4 : 2.6, back ? IRON.b : wind || go ? GOLD : IRON.l);
  p.rect(13, ay, 2, 1, back ? IRON.d : wind || go ? WHITE : IRON.b);
  return () => {
    if (!back) {
      p.rect(12, 8 + y, 1, 2, K);
      p.rect(15, 8 + y, 1, 2, K);
      p.px(12, 8 + y, WHITE);
      p.px(15, 8 + y, WHITE);
      p.rect(13, 10 + y, 2, 2, BEAK);
      p.px(13, 12 + y, COMB);
    }
    if (go) for (const [x, yy] of [[4, 26], [21, 27], [8, 28]] as const) p.rect(x, yy, 3, 1, WIND);
    if (wind) { p.px(8, 17, WHITE); p.px(20, 17, WHITE); }
  };
}

export const FOES: FoePainter[] = [
  {
    // A child's kite that nobody holds any more.
    id: 'd04_gust_mite', w: 28, h: 36, shadow: 4,
    poses: ['rest', 'fly0', 'fly1', 'tie', 'wind', 'loop', 'low', 'sweep', 'caught', 'knot', 'knot2', 'hurt'], noShadow: ['knot', 'knot2'],
    paint(p, q) {
      // (Its string in his hand is laid out of these.)
      if (q === 'knot' || q === 'knot2') {
        const c = q === 'knot' ? RED : CREAM;
        p.poly([10, 31, 14, 33, 14, 34, 10, 36], c.b);
        p.poly([18, 31, 14, 33, 14, 34, 18, 36], c.d);
        return () => { p.rect(13, 33, 2, 1, WHITE); };
      }
      if (q === 'loop') {
        diamond(p, 14, 14, 11, 11, true);
        return () => { kiteEyes(p, 14, 13, 'narrow'); tail(p, [[14, 2], [19, 1], [24, 4], [26, 10], [26, 17], [24, 24], [21, 28]], [[20, 1], [26, 8], [25, 20], [21, 28]]); p.line(1, 24, 6, 30, WIND); p.line(3, 20, 5, 23, WIND); };
      }
      if (q === 'caught' || q === 'hurt') {
        const y = q === 'caught' ? 22 : 14;
        diamond(p, 14, y, 11, q === 'caught' ? 8 : 9);
        return () => {
          if (q === 'caught') { daze(p, 9, y - 1); daze(p, 16, y - 1); tail(p, [[14, 31], [9, 34], [4, 32], [2, 34]], [[8, 33], [3, 33]]); }
          else { kiteEyes(p, 14, y, 'shut'); p.rect(13, y + 3, 2, 1, K); tail(p, [[14, y + 10], [18, 28], [12, 31], [17, 34]], [[17, 27], [13, 31], [17, 34]]); }
        };
      }
      const low = q === 'low' ? 9 : q === 'sweep' ? 8 : 0;
      const lean = q === 'fly0' ? -1 : q === 'fly1' ? 1 : 0;
      const wind = q === 'wind';
      diamond(p, 14 + lean, 10 + low + (wind ? -1 : 0), wind ? 9 : 11, wind ? 11 : 10);
      return () => {
        kiteEyes(p, 14 + lean, 9 + low + (wind ? -1 : 0), wind || q === 'low' ? 'narrow' : q === 'tie' ? 'down' : 'open');
        if (wind) tail(p, [[14, 22], [14, 35]], [[14, 24], [14, 28], [14, 31], [14, 34]]);
        else if (q === 'low') tail(p, [[14, 31], [18, 33], [23, 32], [26, 28], [25, 23]], [[18, 33], [23, 32], [26, 27], [25, 22]]);
        else if (q === 'sweep') tail(p, [[14, 30], [9, 33], [4, 33], [1, 30]], [[10, 33], [5, 33], [2, 30]]);
        else if (q === 'tie') { tail(p, [[14, 21], [20, 25], [22, 20], [18, 16], [16, 13]], [[20, 25], [22, 20], [17, 15]]); p.px(17, 13, WHITE); }
        else tail(p, [[14 + lean, 21], [17 + lean * 2, 24], [12, 27], [16 - lean * 2, 31], [13 - lean, 34]], [[16 + lean * 2, 24], [12, 27], [16 - lean * 2, 30], [13 - lean, 34]]);
        if (!wind && q !== 'low' && q !== 'sweep') { p.rect(13 + lean, 13, 2, 1, K); p.px(12 + lean, 12, K); p.px(15 + lean, 12, K); }
      };
    },
  },
  {
    // It points at him, clicks, and goes.
    id: 'd04_rime_crawler', w: 28, h: 30, shadow: 5,
    poses: ['rest', 'spin', 'wind', 'attack', 'stuck', 'crow', 'hurt', 'front', 'front_wind', 'front_attack', 'front_stuck', 'back', 'back_wind', 'back_attack', 'back_stuck'],
    paint(p, q) {
      if (q === 'spin') {
        post(p);
        p.rect(12, 6, 4, 11, COPPER.b);
        p.rect(12, 6, 1, 11, COPPER.l);
        p.rect(15, 6, 1, 11, COPPER.d);
        p.rect(13, 2, 2, 4, COMB);
        p.rect(12, 18, 4, 2, IRON.l);
        p.rect(12, 12, 4, 2, VERD.b);
        return () => { p.line(4, 10, 8, 10, WHITE); p.line(20, 8, 24, 8, WHITE); p.line(5, 14, 9, 14, '#a9e6bc'); p.line(19, 13, 23, 13, '#a9e6bc'); };
      }
      if (q.startsWith('front') || q.startsWith('back')) {
        const after = cockNarrow(p, q);
        return () => { after(); if (q.endsWith('stuck')) { p.px(6, 3, GOLD); p.px(20, 1, GOLD); p.px(23, 5, WHITE); } };
      }
      const att = q === 'attack';
      const dy = att ? 6 : q === 'wind' ? 2 : q === 'stuck' ? 3 : q === 'hurt' ? 3 : 0;
      if (!att) post(p);
      arrow(p, 19 + (att ? 5 : 0), att || q === 'wind');
      const y = dy;
      const neck = q === 'crow' ? 3 : 0;
      p.poly([8, 9 + y, 12, 13 + y, 19, 12 + y, 21, 9 + y, 21, 15 + y, 17, 18 + y, 10, 18 + y, 7, 14 + y], COPPER.b);
      // Tail.
      if (q === 'hurt') { p.poly([19, 12 + y, 23, 6 + y, 27, 8 + y, 26, 14 + y, 21, 16 + y], COPPER.d); p.poly([21, 11 + y, 24, 8 + y, 25, 12 + y], VERD.b); }
      else {
        p.poly([19, 12 + y, 20, 2 + y, 24, 1 + y, 27, 5 + y, 25, 11 + y, 21, 16 + y], COPPER.d);
        p.poly([20, 10 + y, 21, 4 + y, 24, 3 + y, 23, 9 + y], VERD.b);
        p.line(24, 5 + y, 23, 12 + y, VERD.d);
      }
      p.poly([11, 13 + y, 18, 13 + y, 16, 16 + y, 12, 16 + y], VERD.b);
      if (q === 'crow') {
        // The neck gets long, the beak points at the sky, a quarter note flat.
        p.poly([7, 15, 6, 6, 10, 5, 12, 13], COPPER.b);
        p.rect(6, 6, 2, 7, COPPER.l);
        p.poly([6, 7, 3, 1, 5, 1, 8, 5], BEAK);
        p.poly([5, 7, 1, 4, 2, 3, 7, 6], BEAK);
        p.poly([8, 6, 9, 2, 11, 4, 13, 3, 11, 8], COMB);
        p.rect(7, 12, 2, 3, COMB);
        return () => { p.rect(8, 6, 2, 1, K); for (const [x, yy] of [[0, 0], [14, 0], [17, 3]] as const) { p.px(x, yy + 1, WHITE); p.px(x + 1, yy, WHITE); } };
      }
      p.poly([6, 5 + y, 10, 4 + y, 13, 13 + y, 8, 14 + y], COPPER.b);
      p.rect(6, 5 + y, 2, 6, COPPER.l);
      p.poly([6, 5 + y, 6, 1 + y, 8, 3 + y, 9, y, 11, 3 + y, 11, 5 + y], COMB);
      p.rect(7, 10 + y - neck, 2, 3, COMB);
      p.poly([6, 6 + y, 2, 8 + y, 6, 9 + y], BEAK);
      if (q === 'wind') p.poly([12, 13 + y, 16, 5 + y, 20, 7 + y, 18, 14 + y], COPPER.l);
      return () => {
        if (q === 'hurt') p.rect(7, 7 + y, 2, 1, K);
        else { p.px(8, 6 + y, WHITE); p.px(7, 6 + y, K); }
        if (att) for (const [x, yy] of [[20, 27], [24, 26], [26, 22]] as const) p.rect(x, yy, 2, 1, WIND);
        if (q === 'stuck') { daze(p, 7, 6 + y); p.px(3, 3, GOLD); p.px(13, 1, GOLD); p.px(16, 4, WHITE); }
      };
    },
  },
  {
    // A bow with an eye.
    id: 'd04_squall_bat', w: 34, h: 22, shadow: 5,
    poses: ['rest', 'beat', 'wind', 'dash', 'turned', 'fall', 'cling', 'hurt'],
    paint(p, q) {
      const f = FEATHER;
      if (q === 'cling') {
        // Folded at the wall: a small dark comma.
        p.poly([13, 3, 18, 2, 21, 6, 20, 14, 17, 21, 15, 14, 12, 9], f.b);
        p.poly([17, 6, 21, 8, 19, 15, 17, 21], f.d);
        p.rect(13, 6, 3, 3, '#f0f0e8');
        p.poly([13, 4, 10, 6, 13, 7], '#d8a040');
        return () => { p.px(14, 4, WHITE); p.px(15, 4, K); };
      }
      if (q === 'fall' || q === 'hurt') {
        const y = q === 'fall' ? 15 : 11;
        p.poly([11, y - 2, 20, y - 2, 24, y + 1, 19, y + 4, 11, y + 3], f.b);
        p.poly([15, y, 6, y - 8, 3, y - 7, 11, y + 2], f.d);
        p.poly([18, y, 27, y - 7, 31, y - 5, 21, y + 2], f.d);
        p.ball(11, y + 1, 3.4, 3.2, f.b, f.d, f.l);
        p.rect(10, y + 3, 5, 1, '#f0f0e8');
        p.poly([8, y, 4, y + 2, 8, y + 3], '#d8a040');
        return () => { daze(p, 9, y); if (q === 'fall') { p.px(6, y - 11, GOLD); p.px(14, y - 9, GOLD); p.px(21, y - 11, WHITE); } };
      }
      const y = 11;
      const back = q === 'dash';
      // Wings: a sickle, twice as long as the body. Up, down, laid back for the run.
      const wing = q === 'rest' ? [[13, 11, 17, 3, 27, 0, 33, 1, 25, 4, 19, 11]] : q === 'beat' ? [[13, 11, 16, 17, 25, 21, 32, 21, 25, 17, 19, 11]] : q === 'wind' ? [[14, 11, 13, 4, 16, 0, 21, 0, 19, 4, 20, 11], [12, 12, 18, 17, 23, 21, 20, 15, 18, 12]] : back ? [[12, 10, 20, 6, 33, 5, 26, 9, 19, 12]] : [[13, 9, 8, 2, 10, 0, 17, 3, 19, 10], [14, 12, 20, 20, 25, 20, 21, 13]];
      wing.forEach((w, i) => { p.poly(w, i ? f.d : f.b); });
      if (q === 'rest') p.line(17, 5, 27, 1, f.l);
      if (q === 'beat') p.line(16, 15, 25, 20, f.d);
      if (back) p.line(20, 7, 31, 5, f.l);
      // Body and forked tail.
      if (q === 'turned') { p.poly([8, 9, 18, 7, 26, 10, 18, 14, 9, 14], '#f0f0e8'); p.poly([9, 12, 18, 12, 24, 11, 18, 15, 10, 15], f.b); p.poly([24, 9, 32, 5, 27, 11, 32, 14], f.d); }
      else {
        p.poly([7, y - 1, 13, y - 3, 21, y - 1, 26, y + 1, 19, y + 3, 10, y + 3], f.b);
        p.poly([24, y, 33, y - 1, 28, y + 1, 32, y + 5, 25, y + 2], f.d);
        p.rect(9, y + 2, 7, 1, '#f0f0e8');
        p.rect(8, y + 1, 4, 1, '#f0f0e8');
        p.px(11, y - 2, f.l);
        p.px(12, y - 2, f.l);
      }
      p.poly([8, y - 1, 3, y + 1, 8, y + 2], '#d8a040');
      return () => {
        p.rect(9, y - 1, 2, 2, WHITE);
        p.px(9, y, K);
        if (q === 'wind' || q === 'turned' || back) p.rect(9, y - 2, 3, 1, K);
        if (q === 'wind') { p.line(27, 5, 32, 4, WIND); p.line(26, 9, 33, 9, WIND); p.line(27, 14, 31, 15, WIND); }
        if (back) { p.line(28, 12, 33, 12, WIND); p.line(27, 2, 32, 2, WIND); }
      };
    },
  },
  {
    // A cross little thundercloud; its weather falls on the floor below it.
    id: 'd04_hailer', w: 30, h: 38, shadow: 6,
    poses: ['rest', 'drift', 'drink', 'full', 'full2', 'hail0', 'hail1', 'thin', 'breath', 'spit', 'snow', 'hurt'],
    paint(p, q) {
      const full = q.startsWith('full');
      const hail = q.startsWith('hail');
      const c = full || hail ? FULL : q === 'thin' ? THIN : q === 'snow' ? tone('#9fb2cc') : THUNDER;
      // (Low enough for the wand; full of weather it climbs, so that there is room for it below.)
      const y = q === 'drift' ? 21 : q === 'drink' ? 24 : full || hail || q === 'snow' ? 9 : 20;
      const big = full ? (q === 'full2' ? 1.24 : 1.14) : q === 'breath' ? 1.2 : q === 'thin' ? 0.7 : q === 'hurt' ? 0.9 : 1;
      const flat = q === 'hurt' ? 0.7 : 1;
      if (q === 'thin') {
        // Nothing but a white wisp with a face that did not expect this.
        for (const [x, dy, r] of [[9, 2, 3.4], [15, 0, 4.6], [21, 2, 3.2]] as const) p.ball(x, y + dy, r, r * 0.7, c.b, c.d, '#ffffff');
        p.poly([23, y + 1, 28, y - 2, 25, y + 3], c.b);
        return () => { p.rect(11, y - 1, 2, 3, K); p.rect(17, y - 1, 2, 3, K); p.px(11, y - 1, WHITE); p.px(17, y - 1, WHITE); p.rect(14, y + 3, 2, 2, K); p.px(5, y + 4, c.d); p.px(26, y + 5, c.d); };
      }
      for (const [x, dy, r] of [[7, 2, 4.4], [23, 2, 4.4], [10.5, -2, 4.8], [19.5, -2.4, 5], [15, 1, 6.4]] as const) p.ball(15 + (x - 15) * big, y + dy * flat, r * big, r * big * 0.86 * flat, c.b, c.d, c.l);
      p.rect(8, y + 5, 14, 1, c.dd);
      return () => {
        const e = y;
        if (q === 'hurt') { p.rect(9, e + 1, 4, 1, K); p.rect(17, e + 1, 4, 1, K); p.rect(13, e + 4, 4, 1, K); return; }
        // The brow: thick, and drawn down to the middle.
        p.line(8, e - 2, 13, e, K);
        p.line(21, e - 2, 16, e, K);
        p.line(8, e - 3, 12, e - 1, K);
        p.line(21, e - 3, 17, e - 1, K);
        const lit = full || hail ? '#ffe08a' : WHITE;
        p.rect(9, e, 3, 2, lit);
        p.rect(18, e, 3, 2, lit);
        p.px(11, e + 1, K);
        p.px(18, e + 1, K);
        if (q === 'breath') { p.ell(15, e + 4, 2.4, 2, K); p.ell(8, e + 4, 2, 1.6, c.ll); p.ell(22, e + 4, 2, 1.6, c.ll); }
        else if (q === 'spit') { p.ell(15, e + 4, 3, 2.2, K); p.rect(14, e + 4, 2, 2, ICE); }
        else { p.rect(12, e + 4, 6, 1, K); p.rect(13, e + 5, 4, 1, c.ll); }
        if (full) for (const [x, yy] of q === 'full' ? [[3, 1], [26, 4], [14, 0]] as const : [[1, 7], [28, 10], [22, 0]] as const) { p.px(x, yy, GOLD); p.px(x + 1, yy + 1, WHITE); p.px(x, yy + 2, GOLD); }
        if (hail) {
          const k = q === 'hail1' ? 6 : 0;
          for (const [x, yy] of [[5, 18], [11, 24], [17, 17], [23, 22], [8, 31], [20, 30], [14, 34], [26, 33]] as const) { const v = 15 + ((yy - 15 + k) % 21); p.rect(x, v, 2, 2, ICE); p.px(x, v, WHITE); p.px(x, v - 2, '#7f96b8'); p.px(x + 1, v + 2, K); }
        }
        if (q === 'snow') for (const [x, yy] of [[6, 18], [12, 25], [18, 19], [24, 27], [9, 33], [19, 33]] as const) { p.px(x, yy, WHITE); p.px(x - 1, yy, ICE); p.px(x + 1, yy, ICE); p.px(x, yy - 1, ICE); p.px(x, yy + 1, ICE); }
        if (q === 'drink') { p.ell(15, 35, 7, 1.6, '#4a82ad'); p.rect(12, 34, 4, 1, '#abdcf0'); }
      };
    },
  },
  {
    // A mast with a lamp for a head. The torn sail is its coat.
    id: 'd04_storm_husk', w: 34, h: 30, shadow: 7, bare: true,
    poses: ['rest', 'walk', 'wind', 'attack', 'throw', 'pull', 'twirl', 'twirl2', 'stamp', 'hurt'],
    paint(p, q, bare) {
      const X = 3;
      const step = q === 'walk' || q === 'stamp';
      const spin = q.startsWith('twirl');
      const dy = step ? -1 : q === 'hurt' ? 2 : 0;
      const sw = q === 'attack' ? -4 : q === 'wind' ? 4 : q === 'walk' ? 2 : 0;
      const mx = 14 + X;
      p.rect(mx - 1, 6 + dy, 2, 21 - dy, MAST.b);
      p.rect(mx, 6 + dy, 1, 21 - dy, MAST.d);
      p.rect(6 + X, 11 + dy, 16, 2, MAST.b);
      p.rect(6 + X, 11 + dy, 9, 1, MAST.l);
      if (spin) { p.line(mx, 25, mx, 29, MAST.d); p.rect(mx - 2, 28, 4, 1, MAST.d); }
      else {
        p.line(mx - 1, 25, mx - 5 - (step ? 1 : 0), 28, MAST.d);
        p.line(mx, 25, mx + 4, 28 - (q === 'stamp' ? 3 : 0), MAST.d);
        p.rect(8 + X, 28, 3, 1, MAST.d);
        p.rect(17 + X, 28 - (q === 'stamp' ? 3 : 0), 3, 1, MAST.d);
      }
      p.ball(mx, 7 + dy, 4, 4, TIN.b, TIN.d, TIN.l);
      p.rect(mx - 2, 2 + dy, 4, 2, TIN.l);
      p.px(mx, 1 + dy, TIN.l);
      if (bare) {
        // In its shirt: a small tin breastplate, two thin arms that do not know what to cover.
        p.poly([mx - 4, 13 + dy, mx + 4, 13 + dy, mx + 3, 20 + dy, mx - 3, 20 + dy], TIN.l);
        p.poly([mx + 1, 13 + dy, mx + 4, 13 + dy, mx + 3, 20 + dy, mx + 1, 20 + dy], TIN.b);
        p.px(mx - 2, 15 + dy, TIN.ll);
        p.px(mx - 1, 17 + dy, TIN.d);
        const up = step || q === 'hurt';
        thin(p, up ? [[8 + X, 12 + dy], [5 + X, 7], [6 + X, 3]] : [[8 + X, 13], [7 + X, 18], [mx - 3, 19]], TIN.b, true);
        thin(p, up ? [[21 + X, 12 + dy], [24 + X, 7], [23 + X, 3]] : [[21 + X, 13], [22 + X, 18], [mx + 2, 19]], TIN.d, true);
      } else if (spin) {
        // Everything flies out flat.
        const s = q === 'twirl' ? 0 : 1;
        p.poly([mx, 11, 33, 13 + s * 3, 30, 19 + s * 2, mx, 22], SAIL.d);
        p.poly([mx, 11, 1, 16 - s * 3, 4, 22 - s * 2, mx, 22], SAIL.b);
        p.poly([mx, 11, 1, 16 - s * 3, 8, 16, mx, 15], SAIL.ll);
        p.poly([mx - 6, 13, mx + 6, 13, mx + 4, 24, mx - 4, 24], SAIL.l);
        p.line(mx - 3, 15, mx + 3, 22, SAIL.d);
        p.rect(mx - 2 + s * 2, 16, 4, 3, SEAM);
      } else {
        const Y = dy + 2;
        p.poly([5 + X, 9 + Y, 23 + X, 9 + Y, 25 + sw + X, 18 + Y, 23 + sw + X, 27, 20 + sw + X, 23, 17 + sw + X, 28, 13 + sw + X, 23, 9 + sw + X, 28, 7 + sw + X, 24, 3 + sw + X, 26, 3 + sw + X, 16 + Y], SAIL.b);
        p.poly([17 + X, 9 + Y, 23 + X, 9 + Y, 25 + sw + X, 18 + Y, 23 + sw + X, 27, 20 + sw + X, 23, 18 + sw + X, 26], SAIL.d);
        p.poly([5 + X, 9 + Y, 9 + X, 9 + Y, 7 + sw + X, 23, 3 + sw + X, 25, 3 + sw + X, 16 + Y], SAIL.ll);
        for (const x of [10, 14, 19]) p.line(x + X, 11 + Y, x + sw * 0.8 + X, 22, SAIL.d);
        p.rect(12 + sw * 0.5 + X, 13 + Y, 4, 3, SEAM);
        if (q === 'throw') { p.line(6 + X, 11, 3, 5, SEAM); p.line(3, 5, 8, 1, SEAM); p.line(8, 1, 13, 1, SEAM); p.line(22 + X, 11 + dy, 28 + X, 14, SEAM); }
        else if (q === 'pull') { p.line(6 + X, 11, 1, 17, SEAM); p.line(1, 17, 1, 26, SEAM); p.line(2, 17, 2, 25, SEAM); p.line(22 + X, 11 + dy, 26 + X, 7, SEAM); }
        else if (q === 'wind') { p.line(22 + X, 11, 29, 4, SEAM); p.line(29, 4, 24, 0, SEAM); p.line(24, 0, 10, 0, SEAM); p.line(6 + X, 11, 6, 8, SEAM); }
        else { p.line(6 + X, 11 + dy, 2 + sw + X, 8, SEAM); p.line(22 + X, 11 + dy, Math.min(30, 26 + sw + X), 7, SEAM); }
      }
      return () => {
        p.rect(mx - 2, 6 + dy, 4, 3, K);
        if (q === 'hurt') p.rect(mx - 2, 7 + dy, 4, 1, '#a8843e');
        else { p.px(mx - 2, 7 + dy, GOLD); p.px(mx + 1, 7 + dy, GOLD); }
        if (bare) { p.rect(mx - 1, 10 + dy, 2, 1, K); p.px(mx - 7, 3, WHITE); p.px(mx + 6, 2, WHITE); p.px(mx - 6, 5, ICE); }
        else if (q === 'attack') for (const [x, y] of [[0, 15], [1, 19], [0, 23]] as const) p.rect(x, y, 4, 1, '#ffffff');
        else if (q === 'wind') { p.line(1, 13, 4, 13, WIND); p.line(0, 17, 4, 17, WIND); }
        else if (q === 'stamp') { p.px(9, 25, '#f1a64e'); p.px(11, 23, '#8f8790'); p.px(10, 21, '#8f8790'); }
        if (spin && !bare) { p.rect(0, 9, 4, 1, WIND); p.rect(29, 26, 4, 1, WIND); p.rect(28, 8, 3, 1, WIND); }
      };
    },
  },
  {
    // A stone face in the floor with a horn for a mouth. It has only ever repeated things.
    id: 'd04_echo_eye', w: 32, h: 28, shadow: 10,
    poses: ['rest', 'listen', 'swell', 'call', 'shut', 'ice', 'hurt'],
    paint(p, q) {
      const c = q === 'ice' ? tone('#9fc4dc') : STONE;
      const puff = q === 'swell' ? 2 : q === 'call' ? -1 : 0;
      // An ear trumpet, for whoever comes in on tiptoe.
      p.line(23, 15, 27, 11, BRASS.b);
      p.line(24, 15, 28, 11, BRASS.d);
      p.poly([24, 8, 31, 14, 31, 4], q === 'listen' ? GOLD : BRASS.b);
      p.poly([28, 9, 31, 14, 31, 4], BRASS.dd);
      // The slab it is cut from, then the face: brow, two round cheeks.
      p.poly([2, 27, 3, 12, 7, 5, 13, 2, 19, 5, 23, 12, 24, 27], c.b);
      p.poly([18, 5, 23, 12, 24, 27, 19, 27, 20, 14], c.d);
      p.poly([3, 14, 7, 5, 13, 2, 14, 4, 8, 7, 5, 14], c.l);
      p.rect(4, 9, 7, 2, c.l);
      p.rect(15, 9, 7, 2, c.b);
      p.rect(4, 11, 7, 1, c.dd);
      p.rect(15, 11, 7, 1, c.dd);
      p.ball(5 - puff * 0.5, 18, 3.6 + puff * 0.7, 3.8 + puff * 0.6, c.b, c.d, c.ll);
      p.ball(21 + puff * 0.5, 18, 3.6 + puff * 0.7, 3.8 + puff * 0.6, c.b, c.d, c.l);
      p.rect(12, 7, 2, 3, c.d);
      p.line(17, 3, 15, 7, c.dd);
      // The horn of brass.
      const shut = q === 'shut' || q === 'hurt';
      const lit = q === 'swell' || q === 'call';
      const r = shut ? 5 : q === 'call' ? 8.6 : 7.4;
      const lip = lit ? GOLD : BRASS.b;
      p.ell(13, 19, r, shut ? 2.6 : r * 0.86, BRASS.dd);
      p.ell(13, 18.6, r - 0.4, shut ? 2.2 : r * 0.84, lip);
      p.ell(13, 18.6, r - 0.6, shut ? 1.6 : r * 0.7, lit ? '#fff0b8' : BRASS.l);
      p.ell(13, 19, r - 1.6, shut ? 0.8 : r * 0.62, BRASS.d);
      if (!shut) p.ell(13, 19.2, r - 2.4, r * 0.5, q === 'ice' ? '#e3ffff' : K);
      return () => {
        // Eyes shut: it listens. (They open for nobody.)
        if (q === 'listen') { p.rect(5, 12, 5, 1, K); p.rect(16, 12, 5, 1, K); p.px(4, 11, K); p.px(21, 11, K); p.line(0, 13, 0, 17, GOLD); p.px(1, 11, GOLD); p.px(22, 2, GOLD); p.px(24, 0, GOLD); p.px(26, 2, WHITE); }
        else if (q === 'hurt') { daze(p, 6, 11); daze(p, 17, 11); }
        else if (q === 'swell' || q === 'call') { p.line(4, 11, 10, 13, K); p.line(21, 11, 15, 13, K); }
        else { p.rect(5, 12, 5, 1, K); p.rect(16, 12, 5, 1, K); }
        if (q === 'ice') { for (const [x, y] of [[6, 22], [13, 25], [18, 23]] as const) { p.rect(x, y, 2, 3, '#e3ffff'); p.px(x, y + 3, WHITE); } p.rect(10, 17, 3, 1, WHITE); }
        if (q === 'call') { p.ell(13, 19.2, 3, 2.4, '#fff0b8'); p.px(1, 24, GOLD); p.px(24, 24, GOLD); }
      };
    },
  },
];
export const THINGS: ThingPainter[] = [
  {
    // Flat on the floor, its eyes shut for good.
    id: 'fallen_kite', w: 30, h: 16, frames: 1,
    paint(p) {
      p.poly([14, 2, 14, 8, 2, 8], RED.b);
      p.poly([14, 2, 26, 8, 14, 8], CREAM.b);
      p.poly([2, 8, 14, 8, 15, 14], CREAM.d);
      p.poly([26, 8, 15, 14, 14, 8], SKY.b);
      p.line(3, 8, 25, 8, '#a8843e');
      p.line(14, 3, 15, 13, '#a8843e');
      return () => { p.rect(8, 6, 3, 1, K); p.rect(17, 6, 3, 1, K); thin(p, [[15, 14], [20, 15], [25, 13], [28, 14]], '#4a3a34', true); bow(p, 25, 13, RED.l); };
    },
  },
  {
    // Three feathers.
    id: 'swift_feathers', w: 24, h: 13, frames: 2,
    paint(p, f) {
      for (const [x, y, s] of (f ? [[4, 4, 1], [12, 8, -1], [18, 3, 1]] : [[4, 6, -1], [11, 7, 1], [18, 4, -1]]) as [number, number, number][]) {
        for (let i = -3; i <= 3; i++) { const v = Math.round(y - (i * s) / 2); p.rect(x + i, v - 1, 1, i > -3 && i < 3 ? 3 : 1, i > 0 ? '#f0f0e8' : FEATHER.l); p.px(x + i, v, i > 1 ? '#c8ccd8' : FEATHER.d); }
      }
    },
  },
  {
    // The face has burst; only the brass is left, and a stump.
    id: 'broken_horn', w: 32, h: 17, frames: 1,
    paint(p) {
      p.poly([2, 16, 4, 9, 9, 6, 12, 10, 16, 7, 20, 11, 25, 10, 27, 16], STONE.b);
      p.poly([16, 7, 20, 11, 25, 10, 27, 16, 18, 16], STONE.d);
      p.line(5, 9, 9, 7, STONE.l);
      p.ell(14, 11, 6, 4, BRASS.dd);
      p.ell(13.6, 10.4, 5.4, 3.4, BRASS.b);
      p.poly([25, 3, 30, 8, 29, 1], BRASS.d);
      return () => { p.ell(13.6, 10.8, 3.6, 2, K); p.line(8, 6, 7, 10, K); p.line(20, 11, 19, 15, K); p.px(10, 8, GOLD); };
    },
  },
  {
    // The arrow turns once more, and points down.
    id: 'vane_arrow', w: 26, h: 14, frames: 2,
    paint(p, f) {
      if (f) { p.rect(4, 7, 18, 2, IRON.b); p.poly([1, 8, 6, 4, 6, 12], IRON.l); p.poly([20, 5, 25, 4, 23, 8, 25, 12, 20, 11], IRON.d); }
      else { p.rect(12, 2, 2, 8, IRON.b); p.poly([13, 13, 9, 8, 17, 8], IRON.l); p.poly([10, 1, 16, 1, 13, 4], IRON.d); }
    },
  },
  {
    id: 'small_rainbow', w: 26, h: 14, frames: 1, rim: false,
    paint(p) {
      [['#e8867a', 12], ['#f2d98a', 10], ['#8fc8e8', 8]].forEach(([c, r]) => { for (let i = 0; i <= 60; i++) { const t = (i / 60) * Math.PI; const x = 13 - Math.cos(t) * (r as number); const y = 13 - Math.sin(t) * (r as number); p.px(x, y, c as string); p.px(x, y + 1, c as string); } });
    },
  },
  {
    // The sail lies over nothing any more.
    id: 'fallen_sail', w: 30, h: 13, frames: 1,
    paint(p) {
      p.poly([1, 9, 6, 4, 13, 6, 18, 2, 25, 5, 29, 9, 24, 12, 15, 10, 7, 12], SAIL.b);
      p.poly([18, 2, 25, 5, 29, 9, 24, 12, 19, 10], SAIL.d);
      p.line(6, 5, 9, 10, SAIL.d);
      p.line(13, 6, 14, 9, SAIL.d);
      p.rect(9, 6, 4, 3, SEAM);
      p.line(1, 9, 4, 6, SAIL.ll);
    },
  },
];
