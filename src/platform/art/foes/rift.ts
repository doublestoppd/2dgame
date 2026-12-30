// What comes through where the rift leaks: tears with teeth, a stag in two halves, and the three of the first fight.
import { hash, K, type Pix } from '../draw';
import { daze, moved, thin, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

const EDGE = '#c77dff';
const PALE = '#e0c2ff';
const DEEP = '#3b1a63';
const TEAL = '#6fe0cf';

/** A tear with torn edges for a mouth, its middle at (8, y). */
function snag(p: Pix, y: number, w: number, h: number, feet: number | null): void {
  p.poly([8, y - h, 8 + w * 0.6, y - 2, 8 + w, y - 1, 8 + w * 0.7, y + 1, 8 + w * 0.8, y + 3, 9, y + h, 7, y + h - 1, 8 - w * 0.7, y + 3, 8 - w, y, 8 - w * 0.6, y - 1, 8 - w * 0.6, y - 3], EDGE);
  // Light falls out of it along the upper edge: it has to be told from the roots it hangs among.
  p.map((x, v, c) => (c === EDGE && !p.get(x, v - 1) ? PALE : undefined));
  p.poly([8, y - h + 2, 8 + w * 0.6, y, 8 + w * 0.5, y + 2, 8, y + h - 2, 8 - w * 0.6, y + 2, 8 - w * 0.6, y - 1], DEEP);
  if (feet !== null) { p.px(4 - feet, y + 5, EDGE); p.px(3 - feet, y + 6, EDGE); p.px(12 + feet, y + 5, EDGE); p.px(13, y + 6, EDGE); }
}
const eyes = (p: Pix, y: number, angry: boolean): void => {
  p.px(6, y, WHITE); p.px(9, y, WHITE); p.px(6, y + 1, TEAL); p.px(9, y + 1, TEAL);
  if (angry) { p.px(5, y - 1, K); p.px(10, y - 1, K); }
};
const fangs = (p: Pix, y: number): void => { for (const x of [4, 6, 9, 11]) { p.px(x, y - 1, WHITE); p.px(x, y + 2, WHITE); } };
function mite(p: Pix, q: string): () => void {
  if (q === 'shut') { p.rect(7, 1, 2, 11, EDGE); p.line(8, 1, 7, 11, PALE); return () => { p.rect(7, 4, 1, 4, WHITE); }; }
  if (q === 'zip') { p.line(8, 1, 6, 6, PALE); p.line(6, 6, 8, 12, PALE); p.line(9, 2, 10, 6, EDGE); p.line(10, 6, 8, 12, EDGE); p.rect(7, 4, 3, 5, DEEP); return () => { p.px(8, 6, WHITE); p.px(4, 4, PALE); p.px(12, 8, PALE); }; }
  const y = q === 'walk' ? 5 : q === 'hurt' ? 7 : 6;
  if (q === 'attack') snag(p, y, 7, 5, 0);
  else if (q === 'wind') snag(p, y, 3, 6, 0);
  else if (q === 'hurt') snag(p, y, 6, 3.4, 1);
  else snag(p, y, 5, 4.6, q === 'walk' ? 1 : 0);
  return () => {
    p.px(8, y - (q === 'wind' ? 5 : q === 'hurt' ? 2 : 4), PALE);
    if (q === 'attack') { fangs(p, y); p.px(7, y, K); } else if (q === 'hurt') { p.px(5, y, WHITE); p.px(6, y + 1, WHITE); p.px(9, y + 1, WHITE); p.px(10, y, WHITE); } else eyes(p, y, q === 'wind');
  };
}
/** The first one he ever meets: the same tear with a bigger mouth and no feelers. */
function breachMite(p: Pix, q: string): () => void {
  const y = q === 'walk' ? 6 : 7;
  if (q === 'attack') snag(p, y, 7.6, 6.4, null);
  else if (q === 'hurt') snag(p, y + 1, 6, 3.4, null);
  else snag(p, y, 6.6, 5.6, null);
  const wide = q === 'attack' ? 5 : 3.4;
  if (q !== 'hurt') p.ell(8, y + 1.5, wide, q === 'attack' ? 2.6 : 1.6, '#1a0a2e');
  return () => {
    p.px(8, y - 5, PALE);
    if (q === 'hurt') { p.px(5, y + 1, WHITE); p.px(6, y + 2, WHITE); p.px(9, y + 2, WHITE); p.px(10, y + 1, WHITE); return; }
    p.px(6, y - 2, WHITE); p.px(9, y - 2, WHITE); p.px(6, y - 1, TEAL); p.px(9, y - 1, TEAL);
    for (const x of q === 'attack' ? [4, 6, 9, 11] : [5, 7, 8, 10]) { p.px(x, y, WHITE); if (q === 'attack') p.px(x, y + 3, WHITE); }
  };
}
/** Hangs from above on a thread of light. */
function drifter(p: Pix, q: string): () => void {
  const o = q === 'walk' ? 1 : q === 'hurt' ? 2 : 0;
  const y = 11 + o;
  const m = moved(p, 0, 0);
  snag(m, y, q === 'attack' ? 6.4 : 6, q === 'hurt' ? 5 : 6.8, null);
  // Rags below it.
  for (const [x, n] of [[4, 2], [7, 3], [11, 2]] as const) p.rect(x, y + 5, 1, n - (o ? 1 : 0), EDGE);
  const r = q === 'wind' ? 3.6 : q === 'attack' ? 3 : 2.4;
  p.ell(8, y + 2, r, r, q === 'wind' ? '#ffe0f0' : '#1a0a2e');
  if (q === 'wind') p.ell(8, y + 2, 2, 2, '#ffffff');
  if (q === 'attack') p.ell(8, y + 2, 1.8, 1.8, '#f08aa8');
  return () => {
    for (let v = 0; v < y - 6; v++) p.px(q === 'hurt' ? 8 + (v % 2) : 8, v, v % 3 ? PALE : WHITE);
    if (q === 'hurt') { p.px(5, y - 2, WHITE); p.px(6, y - 1, WHITE); p.px(9, y - 1, WHITE); p.px(10, y - 2, WHITE); } else { p.px(6, y - 2, WHITE); p.px(9, y - 2, WHITE); p.px(6, y - 1, TEAL); p.px(9, y - 1, TEAL); }
    if (q === 'rest' || q === 'walk') p.px(8, y + 2, '#e0668a');
  };
}
/** Three tears in the shape of a ram. */
function ram(p: Pix, q: string): () => void {
  // A curl like a snail's shell, of light.
  const horn = (x: number, y: number, s: number): void => { p.ell(x + 2 * s + 0.5, y + 0.5, 3.6, 3.6, DEEP); p.ell(x + 2 * s + 0.5, y + 0.5, 2.9, 2.9, '#f4e8ff'); p.ell(x + 2 * s + 0.5, y + 0.8, 1.5, 1.5, DEEP); p.px(x + 2 * s, y, PALE); p.px(x - s, y + 1, '#f4e8ff'); };
  const tear = (x: number, y: number, w: number, h: number): void => {
    p.poly([x - w, y, x - w * 0.5, y - h, x + 1, y - h * 0.7, x + w * 0.6, y - h, x + w, y - 1, x + w * 0.8, y + h * 0.6, x + w * 0.3, y + h, x - w * 0.4, y + h * 0.7, x - w * 0.8, y + h], EDGE);
    p.poly([x - w * 0.6, y, x, y - h * 0.5, x + w * 0.6, y, x, y + h * 0.6], DEEP);
  };
  if (q.startsWith('front') || q === 'back') {
    const dn = q === 'front_wind' ? 3 : 0;
    tear(13, 7, 5.4, 5);
    if (q === 'back') { tear(13, 10, 6, 6); return () => { p.line(13, 6, 13, 14, PALE); for (const x of [9, 16]) p.rect(x, 15, 2, 3, EDGE); p.px(13, 9, WHITE); }; }
    tear(13, 10 + dn * 0.6, 5, 5);
    return () => {
      horn(9, 7 + dn, -1); horn(16, 7 + dn, 1);
      for (const x of [9, 16]) p.rect(x, 15, 2, 3, EDGE);
      for (const x of [11, 14]) { p.px(x, 9 + dn, WHITE); p.px(x, 10 + dn, TEAL); }
      if (dn) { p.px(5, 17, '#e4dccc'); p.px(20, 17, '#e4dccc'); }
    };
  }
  const stun = q === 'stunned';
  const run = q === 'attack' ? 2 : 0;
  const dn = q === 'wind' ? 3 : run ? 2 : stun ? 2 : 0;
  const w = q === 'walk' ? 1 : 0;
  const push = stun ? 3 : q === 'hurt' ? 2 : 0;
  tear(21 - push + (run ? 1 : 0), 9, 4, 5);
  tear(14 - push * 0.6, 8 + (stun ? 1 : 0), 4, 5.6);
  tear(6.5, 8 + dn, 4.6, 4.8);
  return () => {
    for (const [x, d] of [[11, -w - run], [14, w + run], [19, -w - run], [22, w + run]] as const) { const x0 = Math.round(x - push * 0.6); thin(p, [[x0, 13], [x0 + d, 17]], EDGE, true); p.px(x0 + d + 1, 17, DEEP); }
    if (q === 'wind') { p.px(8, 15, '#e4dccc'); p.px(10, 17, '#e4dccc'); p.px(13, 16, '#e4dccc'); }
    horn(8, 5 + dn, 1);
    if (stun) { daze(p, 4, 9); p.px(6, 1, PALE); p.px(11, 0, WHITE); p.px(2, 3, PALE); return; }
    if (q === 'hurt') { p.px(4, 7, WHITE); p.px(5, 8, WHITE); return; }
    p.px(4, 7 + dn, WHITE); p.px(4, 8 + dn, TEAL); p.px(7, 8 + dn, WHITE);
    for (const x of [10, 17]) p.px(x, 9, PALE);
  };
}

// ------------------------------------------------------------- split stag
const COAT = tone('#b9a4d8');
const ANTLER = tone('#efe6f4');
const T = '#1fb0a0';
const M = '#d0389a';
const X = 18;
function rear(p: Pix, bx: number, by: number, w: number, kick: boolean): void {
  const leg = (x: number, s: number, c: string): void => p.poly([x + bx, 19 + by, x + 3 + bx, 19 + by, x + 2 + s + bx, Math.min(31, 30 + by), x + s + bx, Math.min(31, 30 + by)], c);
  p.poly([X + bx, 13 + by, X + 9 + bx, 13 + by, X + 11 + bx, 17 + by, X + 9 + bx, 21 + by, X + bx, 21 + by, X + 2 + bx, 17 + by], COAT.d);
  p.poly([X + bx, 13 + by, X + 8 + bx, 13 + by, X + 8 + bx, 15 + by, X + 1 + bx, 15 + by], COAT.b);
  if (kick) {
    // Both hind legs out behind it.
    p.poly([X + 7 + bx, 17 + by, X + 10 + bx, 15 + by, X + 17 + bx, 12 + by, X + 17 + bx, 15 + by, X + 9 + bx, 20 + by], COAT.dd);
    p.poly([X + 7 + bx, 19 + by, X + 10 + bx, 18 + by, X + 16 + bx, 19 + by, X + 15 + bx, 22 + by, X + 8 + bx, 21 + by], COAT.d);
    leg(X + 1, 0, COAT.dd);
  } else { leg(X + 3, -w, COAT.dd); leg(X + 6, w, COAT.d); }
  p.poly([X + 9 + bx, 12 + by, X + 12 + bx, 11 + by, X + 11 + bx, 16 + by], ANTLER.b);
}
function fore(p: Pix, fx: number, low: number, w: number): void {
  const leg = (x: number, s: number, c: string): void => p.poly([x + fx, 19, x + 3 + fx, 19, x + 2 + s + fx, 30, x + s + fx, 30], c);
  leg(9, w, COAT.dd); leg(13, -w, COAT.d);
  p.poly([8 + fx, 14, 12 + fx, 12, X + fx, 13, X + 2 + fx, 17, X + fx, 21, 10 + fx, 21], COAT.b);
  p.poly([9 + fx, 13, 13 + fx, 12, X + fx, 13, X + fx, 15, 9 + fx, 16], COAT.l);
  p.poly([8 + fx, 17, 13 + fx, 13, 9 + fx, 6 + low, 5 + fx, 8 + low], COAT.b);
  p.poly([10 + fx, 5 + low, 6 + fx, 4 + low, 1 + fx, 8 + low, 1 + fx, 10 + low, 7 + fx, 10 + low], COAT.b);
  p.poly([9 + fx, 5 + low, 6 + fx, 4 + low, 2 + fx, 8 + low, 7 + fx, 7 + low], COAT.l);
  p.px(1 + fx, 9 + low, COAT.dd);
  p.poly([10 + fx, 6 + low, 14 + fx, 5 + low, 11 + fx, 8 + low], COAT.d);
  const y = 4 + low;
  for (const [x, s, c] of [[8 + fx, 1, ANTLER.b], [7 + fx, -1, ANTLER.l]] as const) {
    p.line(x, y, x + 2 * s, y - 3, c); p.line(x + 2 * s, y - 3, x + s, y - 6, c); p.line(x + 2 * s, y - 3, x + 5 * s, y - 5, c); p.line(x + s, y - 2, x + 4 * s, y - 2, c);
  }
}
const seamF = (p: Pix, e: number): void => { for (let y = 13; y < 21; y++) p.px(e + (y < 17 ? (y - 13) / 2 : (21 - y) / 2), y, T); };
const seamR = (p: Pix, e: number, by: number): void => { for (let y = 13; y < 21; y++) p.px(e + (y < 17 ? (y - 13) / 2 : (21 - y) / 2), y + by, M); };
const face = (p: Pix, fx: number, low: number, q: string): void => {
  if (q === 'hurt') { p.px(5 + fx, 6 + low, K); p.px(6 + fx, 7 + low, K); return; }
  p.px(5 + fx, 6 + low, T); p.px(6 + fx, 6 + low, '#d8fff6');
};
function stag(p: Pix, q: string): () => void {
  if (q.startsWith('hind')) {
    const kick = q === 'hind_kick';
    const m = kick ? 0 : q === 'hind_walk' ? 2 : 0;
    rear(p, -4, 0, m, kick);
    return () => { seamR(p, X - 4, 0); p.px(X - 7, 15, M); p.px(X - 9, 18, M); };
  }
  if (q.startsWith('fore')) {
    const low = q === 'fore_low' ? 4 : 0;
    fore(p, 5, low, q === 'fore_walk' ? 2 : 0);
    return () => { face(p, 5, low, q); seamF(p, X + 5); p.px(X + 9, 14, T); p.px(X + 11, 18, T); };
  }
  const whole = q === 'whole' || q === 'whole2';
  const gap = whole ? 0 : q === 'wide' ? 8 : q === 'attack' ? 6 : q === 'wind' || q === 'kick' ? 1 : 4;
  const off = whole || q === 'wind' ? 0 : q === 'wide' ? 1 : 3;
  const w = q === 'walk' ? 2 : 0;
  const low = q === 'wind' ? 4 : q === 'attack' ? 5 : q === 'whole2' ? 7 : q === 'hurt' ? 3 : 0;
  const fx = q === 'attack' ? -1 : 0;
  rear(p, gap, off, w, q === 'kick');
  fore(p, fx, low, w);
  return () => {
    face(p, fx, low, q);
    if (whole) { p.line(X, 13, X + 1, 21, '#ffffff'); return; }
    seamF(p, X + fx); seamR(p, X + gap, off);
    for (let i = 0; i < 4; i++) { const x = X + fx + 3 + i * Math.max(1, (gap - fx - 3) / 4); if (x < X + gap) p.px(x, 15 + ((i * 3) % 5), i % 2 ? T : M); }
    if (q === 'kick') { p.px(36, 20, '#e4dccc'); p.px(34, 10, '#e4dccc'); }
  };
}

export const FOES: FoePainter[] = [
  { id: 'rift_mite', w: 16, h: 14, shadow: 4, poses: ['rest', 'walk', 'wind', 'attack', 'shut', 'zip', 'hurt'], paint: mite },
  { id: 'veil_shade', w: 38, h: 32, shadow: 13, noShadow: ['fore', 'fore_walk', 'fore_low', 'hind', 'hind_walk', 'hind_kick'], poses: ['rest', 'walk', 'wide', 'wind', 'attack', 'whole', 'whole2', 'kick', 'hurt', 'fore', 'fore_walk', 'fore_low', 'hind', 'hind_walk', 'hind_kick'], paint: stag },
  { id: 'breach_mite', w: 16, h: 14, shadow: 5, poses: ['rest', 'walk', 'attack', 'hurt'], paint: breachMite },
  { id: 'breach_drifter', w: 16, h: 20, shadow: 0, poses: ['rest', 'walk', 'wind', 'attack', 'hurt'], paint: drifter },
  { id: 'breach_ram', w: 26, h: 18, shadow: 9, poses: ['rest', 'walk', 'wind', 'attack', 'stunned', 'front', 'front_wind', 'back', 'hurt'], paint: ram },
];
export const THINGS: ThingPainter[] = [
  // The tear closes to a line, the line to a point.
  { id: 'snag_point', w: 11, h: 14, frames: 4, rim: false, paint: (p, f) => {
    const n = [6, 5, 3, 1][f]!;
    p.poly([5, 7 - n, 7 - (f ? 1 : 0), 7, 5, 7 + n, 4, 7], f > 1 ? PALE : EDGE);
    p.rect(5, 7 - n, 1, n * 2, f > 1 ? '#ffffff' : PALE);
    if (f === 3) { p.rect(3, 7, 5, 1, PALE); p.rect(5, 5, 1, 5, PALE); p.px(5, 7, '#ffffff'); }
  } },
  // One again, and it bows.
  { id: 'stag_bow', w: 38, h: 32, frames: 4, paint: (p, f) => {
    const post = stag(p, f === 0 ? 'whole' : 'whole2');
    return () => { post(); if (f > 1) p.map((x, y, c) => (c && hash(x, y, 9) < (f - 1) * 0.36 ? null : undefined)); };
  } },
];
