// Hens and ducks, seen from three sides (left is right, turned over), in the
// poses of src/core/grazers.ts. The hens are 16 x 16 with their feet on the
// lowest row; the ducks are 24 x 16, which leaves room for what they do to the
// water round them.

import { GRAZER_POSES as POSE } from '../../core/grazers';
import { Pix } from './draw';

type View = 'down' | 'up' | 'right';
const OUT = '#1f1a24';

// ---------------------------------------------------------------- hens
export interface Plumes { b: string; l: string; d: string }
export const HEN_BROWN: Plumes = { b: '#d98a4a', l: '#f0b070', d: '#a35a30' };
export const HEN_WHITE: Plumes = { b: '#efe6d2', l: '#ffffff', d: '#c2b49a' };
const COMB = '#c4493e', BEAK = '#e0a040', LEG = '#e0a040', LEGD = '#a8743a';

/** Two thin legs: feet at these columns, one of them perhaps in the air. */
function legs(p: Pix, near: number, far: number, up: 'near' | 'far' | null): void {
  p.px(8, 14, LEGD); if (up !== 'far') p.px(far, 15, LEGD);
  p.px(7, 14, LEG); if (up !== 'near') p.px(near, 15, LEG);
}
const headSide = (p: Pix, c: Plumes, x: number, y: number): void => {
  p.rect(x, y, 3, 4, c.b); p.px(x, y, c.l); p.rect(x, y - 2, 3, 2, COMB); p.px(x + 1, y - 2, null);
  p.px(x + 2, y + 1, OUT); p.px(x + 3, y + 2, BEAK); p.px(x + 2, y + 3, COMB);
};
export const hen = (c: Plumes) => (p: Pix, view: View, f: number): void => {
  const step = f >= POSE.walk && f < POSE.eat ? f - POSE.walk : null;
  const pecks = f === POSE.eat + 1, eats = f === POSE.eat || pecks, scratch = f === POSE.chew, fright = f === POSE.start;
  if (view === 'right') {
    if (step !== null) legs(p, [5, 7, 9, 8][step]!, [10, 9, 6, 7][step]!, step === 1 ? 'near' : step === 3 ? 'far' : null);
    else if (scratch) { legs(p, 7, 9, 'far'); p.px(5, 14, LEGD); p.px(4, 15, LEGD); p.px(6, 13, LEGD); }
    else if (fright) { p.px(6, 14, LEG); p.px(5, 15, LEG); p.px(9, 14, LEGD); p.px(8, 15, LEGD); }
    else { p.rect(7, 14, 1, 2, LEG); p.rect(9, 14, 1, 2, LEGD); }
    // the body: tail up behind, breast in front; it tips forward when she eats
    const t = eats || scratch ? 1 : 0;
    p.poly([2 + t, 7 - t, 4 + t, 5 - t, 6, 8 - t, 11, 8 + t, 12, 11, 10, 14, 5, 14, 3, 11], c.b);
    p.px(3 + t, 6 - t, c.d); p.px(3 + t, 7 - t, c.d);
    p.rect(6, 9, 4, 1, c.l); p.rect(6, 11, 4, 1, c.d); p.px(5, 13, c.d); p.px(10, 12, c.l);
    if (fright) { p.poly([4, 9, 3, 3, 6, 1, 9, 4, 10, 9], c.l); p.line(5, 3, 6, 8, c.d); p.line(7, 3, 8, 8, c.d); p.px(3, 3, c.d); headSide(p, c, 10, 4); return; }
    if (pecks) { p.rect(10, 8, 2, 3, c.b); p.rect(11, 10, 3, 4, c.b); p.rect(12, 9, 2, 1, COMB); p.px(14, 11, COMB); p.px(12, 12, OUT); p.px(14, 14, BEAK); p.px(13, 14, BEAK); return; }
    if (eats || scratch) { p.rect(10, 7, 2, 3, c.b); p.rect(11, 8, 3, 4, c.b); p.px(11, 7, c.l); p.rect(12, 6, 2, 2, COMB); p.px(13, 10, OUT); p.px(14, 11, BEAK); p.px(13, 12, COMB); return; }
    if (f === POSE.look) { p.rect(9, 5, 4, 4, c.b); p.px(9, 5, c.l); p.rect(10, 3, 2, 2, COMB); p.px(9, 6, OUT); p.px(12, 6, OUT); p.rect(10, 7, 2, 1, BEAK); p.rect(10, 8, 2, 1, COMB); return; }
    // (On the move the head goes before, and waits for the body.)
    headSide(p, c, step === null ? 10 : step % 2 ? 10 : 11, step === null || step % 2 ? 5 : 6);
    return;
  }
  const lift = (at: number): boolean => step === at || (scratch && at === 1);
  if (!lift(1)) p.rect(6, 14, 1, fright ? 1 : 2, LEG); else p.px(6, 14, LEG);
  if (!lift(3)) p.rect(9, 14, 1, 2, LEGD); else p.px(9, 14, LEGD);
  const sway = step === 0 ? -1 : step === 2 ? 1 : 0;
  if (fright) for (const s of [0, 1]) { p.poly(s ? [11, 9, 15, 3, 13, 11] : [5, 9, 1, 3, 3, 11], c.l); p.px(s ? 13 : 2, 6, c.d); }
  if (view === 'down') {
    p.rect(7, 5, 2, 2, c.d); // the tail behind
    p.ell(8, 10.4, 4, 3.8, c.b); p.rect(4, 10, 1, 2, c.d); p.rect(11, 10, 1, 2, c.d); p.rect(6, 12, 4, 1, c.l); p.rect(6, 13, 4, 1, c.d);
    const y = pecks ? 10 : eats || scratch ? 8 : step === null ? 4 : 5, x = 6 + sway;
    p.rect(x, y, 4, 4, c.b); p.px(x, y, c.l); p.rect(x + 1, y - 2, 2, 2, COMB); p.px(x, y + 1, OUT); p.px(x + 3, y + 1, OUT); p.rect(x + 1, y + 2, 2, 1, BEAK); p.rect(x + 1, y + 3, 2, 1, pecks ? BEAK : COMB);
    if (f === POSE.look) { p.px(x, y + 1, c.b); p.px(x + 3, y + 1, c.b); p.rect(x + 3, y + 2, 2, 1, BEAK); p.rect(x + 1, y + 2, 2, 1, c.b); p.px(x + 2, y + 1, OUT); p.px(x + 1, y + 3, c.b); }
    return;
  }
  // From behind: the head, then the back, and the tail over both.
  if (!eats) { const x = 6 + sway + (f === POSE.look ? 1 : 0), y = scratch ? 5 : 3; p.rect(x, y, 4, 5, c.b); p.rect(x + 1, y - 2, 2, 2, COMB); if (f === POSE.look) { p.px(x + 4, y + 2, BEAK); p.px(x + 3, y + 1, OUT); } }
  p.ell(8, 10.4, 4, 3.8, c.b); p.rect(4, 9, 1, 3, c.d); p.rect(11, 9, 1, 3, c.d); p.rect(5, 8, 1, 2, c.l);
  const up = pecks ? 2 : eats ? 1 : 0;
  p.poly([5, 11, 6, 7 - up, 10, 7 - up, 11, 11, 8, 13], c.l); p.rect(7, 8 - up, 1, 4, c.d); p.rect(9, 8 - up, 1, 3, c.d); p.rect(6, 13, 4, 1, c.d);
};

// ---------------------------------------------------------------- ducks
export interface Coat { back: string; wing: string; dark: string; head: string; shine: string; ring: string | null }
export const DRAKE: Coat = { back: '#a99b86', wing: '#cfc4ac', dark: '#6f6456', head: '#3f7a4e', shine: '#7fbe78', ring: '#ffffff' };
export const DUCK: Coat = { back: '#96714a', wing: '#c39a68', dark: '#64472f', head: '#8a6440', shine: '#b98f5c', ring: null };
const BILL = '#f1a64e', BILLD = '#b0703a', FOAM = '#f0fbf6', FOAMD = '#a9d6e8', RING = '#8fc4da';
/** The row the water stands at. */
const LINE = 13;

/** A thin ring on the water round a place on its line, open in places. */
function ripple(o: Pix, x: number, rx: number, ry: number, phase: number): void {
  for (let a = 0; a < 72; a++) {
    const t = (a / 72) * 6.283;
    if (Math.sin(t) > -0.35 && Math.abs(Math.cos(t * 2 + phase)) > 0.3) o.px(x + Math.cos(t) * rx, LINE + Math.sin(t) * ry, RING);
  }
}
/** Two arms that run out behind a swimmer. */
function wake(o: Pix, view: View, k: number): void {
  for (let i = 0; i < 5; i++) {
    const c = (i + k) % 4 === 0 ? null : i < 2 ? FOAM : i < 4 ? FOAMD : RING;
    if (c === null) continue;
    if (view === 'right') { const x = 6 - i - (k % 2 ? 1 : 0); o.px(x, LINE - 1 - (i >> 1), c); o.px(x, LINE + (i >> 1), c); if (i > 1) o.px(x - 1, LINE + (i >> 1), c); }
    else if (view === 'down') { o.px(7 - (i >> 1), LINE - 2 - i, c); o.px(17 + (i >> 1), LINE - 2 - i, c); }
    else { o.px(7 - i, LINE + (i >> 1), c); o.px(17 + i, LINE + (i >> 1), c); }
  }
}
export const duck = (c: Coat) => (p: Pix, view: View, f: number): void => {
  const step = f >= POSE.walk && f < POSE.eat ? f - POSE.walk : null;
  const eats = f === POSE.eat || f === POSE.eat + 1, wags = f === POSE.eat + 1, fright = f === POSE.start, look = f === POSE.look;
  const dip = f === POSE.chew || (step !== null && step % 2 === 1) ? 1 : 0;
  const q = new Pix(24, 16);
  if (eats) {
    // Dabbling: the breast sinks, the tail lifts, and the head is under the water at the end of a bent neck.
    const s = wags ? 1 : 0;
    q.poly([4, 6 - s, 7, 8, 12, 8, 14, 10, 14, 14, 8, 14, 5, 11], c.back); q.px(4, 6 - s, c.dark); q.px(4, 7 - s, c.dark); q.rect(5, 7, 1, 2, c.wing);
    q.rect(7, 9, 5, 2, c.wing); q.rect(9, 11, 4, 1, c.dark);
    q.rect(13, 7 + s, 2, 3, c.ring ?? c.head); q.rect(15, 6 + s, 3, 2, c.head); q.rect(18, 7 + s, 2, 3, c.head); q.rect(18, 10, 3, 4, c.head); q.rect(15, 6 + s, 3, 1, c.shine); q.px(19, 7 + s, c.shine);
  } else if (view === 'right') {
    q.poly([6, 7, 9, 9, 14, 8, 17, 9, 17, 12, 15, 14, 9, 14, 7, 12], c.back); q.rect(9, 9, 5, 2, c.wing); q.rect(8, 9, 2, 1, c.wing); q.rect(10, 11, 4, 1, c.dark); q.px(6, 7, c.dark); q.rect(8, 13, 8, 1, c.dark);
    const x = step === 1 || step === 2 ? 15 : 14;
    if (fright) { q.poly([8, 10, 5, 3, 7, 1, 11, 4, 13, 9], c.wing); q.line(6, 3, 9, 9, c.dark); q.line(8, 3, 11, 9, c.back); q.px(5, 3, c.dark); }
    q.rect(x, 4, 4, 4, c.head); q.px(x, 4, null); q.rect(x + 1, 4, 2, 1, c.shine);
    if (look) { q.px(x, 6, OUT); q.px(x + 3, 6, OUT); q.rect(x + 1, 7, 2, 1, BILL); q.rect(x, 8, 4, 1, c.ring ?? c.head); }
    else { q.rect(x + 1, 8, 3, 1, c.ring ?? c.head); q.px(x + 2, 5, OUT); q.rect(x + 4, 6, 2, 1, BILL); q.px(x + 4, 7, BILLD); }
  } else {
    if (fright) for (const s of [0, 1]) { q.poly(s ? [15, 10, 20, 3, 21, 6, 17, 12] : [9, 10, 4, 3, 3, 6, 7, 12], c.wing); q.line(s ? 16 : 7, 9, s ? 20 : 3, 5, c.dark); }
    if (view === 'down') q.rect(11, 6, 2, 3, c.dark);
    else { q.rect(10, 2, 4, 4, c.head); q.rect(10, 2, 3, 1, c.shine); q.rect(11, 6, 2, 2, c.ring ?? c.dark); if (look) { q.px(14, 4, BILL); q.px(13, 3, OUT); } }
    q.ell(12, 10.6, 5, 3.6, c.back); q.rect(7, 9, 2, 3, c.wing); q.rect(15, 9, 2, 3, c.wing); q.rect(8, 12, 2, 1, c.dark); q.rect(14, 12, 2, 1, c.dark);
    if (view === 'down') {
      const y = step === 1 || step === 2 ? 5 : 4;
      q.rect(10, 11, 4, 1, c.wing); q.rect(10, y, 4, 4, c.head); q.rect(11, y, 2, 1, c.shine); q.rect(10, y + 4, 4, 1, c.ring ?? c.head);
      if (look) { q.px(12, y + 1, OUT); q.rect(14, y + 2, 2, 1, BILL); } else { q.px(10, y + 1, OUT); q.px(13, y + 1, OUT); q.rect(11, y + 2, 2, 2, BILL); q.px(11, y + 3, BILLD); q.px(12, y + 3, BILLD); }
    } else { q.rect(9, 9, 6, 1, c.wing); q.rect(10, 10, 4, 2, c.back); q.rect(11, 11, 2, 3, c.dark); q.px(11, 10, c.wing); q.px(12, 10, c.wing); }
  }
  q.outline(OUT);
  const o = new Pix(24, 16);
  if (eats) ripple(o, 19, wags ? 4.4 : 3, wags ? 2 : 1.4, wags ? 1.5 : 0);
  else if (step === null) ripple(o, 12, fright ? 9.4 : 8.4 + dip * 0.9, 2.3, dip);
  else wake(o, view, step);
  // What is under the water is not seen; the ducks ride a pixel up and down.
  const low = step === null ? dip : 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) { const v = q.get(x, y); if (v && y + low < LINE) o.px(x, y + low, v); }
  let from = 24, to = 0;
  for (let x = 0; x < 24; x++) if (q.get(x, LINE - 1 - low)) { from = Math.min(from, x); to = x; }
  for (let x = from; x <= to; x++) o.px(x, LINE, (x + f) % 4 === 0 ? FOAM : (x + f) % 4 === 2 && step === null ? RING : FOAMD);
  if (fright) for (const [x, y] of [[5, 11], [19, 11], [3, 13], [21, 12]] as const) o.px(x, y, FOAM);
  o.d.forEach((v, i) => { if (v) p.d[i] = v; });
};
