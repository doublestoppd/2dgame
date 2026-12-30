// Sunken Palace: its creatures and what they leave.
import { K, type Pix } from '../draw';
import { limb, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

const CLAY = tone('#f0ece0');
const CLAYD = '#b9c4cc';
const BLUE = '#3f6fae';
const O = tone('#e07a5a');
/** The jar standing, its foot at the bottom of the picture. */
function jar(p: Pix, x = 12, y = 10): void {
  p.ball(x, y + 7, 7, 6, CLAY.b, CLAYD, '#ffffff');
  p.rect(x - 3, y - 1, 6, 4, CLAY.b);
  p.rect(x + 1, y - 1, 2, 4, CLAYD);
  p.rect(x - 4, y - 2, 8, 1, CLAY.b);
  p.rect(x - 3, y + 12, 7, 1, CLAYD);
  for (let i = -6; i < 6; i++) {
    p.px(x + i, y + 5, BLUE);
    if (i % 3 !== 0) p.px(x + i, y + 9, BLUE);
    if ((i + 6) % 3 === 1) { p.px(x + i, y + 7, BLUE); p.px(x + i, y + 6, BLUE); }
  }
  p.line(x + 3, y + 1, x + 5, y + 4, '#8f9aa8');
}
/** The jar on its side, its mouth to the left; the band of waves turns with it. */
function lying(p: Pix, turn: number): void {
  p.ball(14, 16, 7.4, 6, CLAY.b, CLAYD, '#ffffff');
  p.rect(4, 13, 5, 6, CLAY.b);
  p.rect(4, 17, 5, 2, CLAYD);
  p.rect(3, 12, 1, 8, CLAY.b);
  p.rect(21, 13, 1, 6, CLAYD);
  for (let y = 10; y < 22; y++) {
    p.px(12, y, BLUE);
    if ((y + turn * 2) % 4 < 2) { p.px(16, y, BLUE); p.px(15, y, BLUE); }
  }
}
const face = (p: Pix, x: number, y: number): void => { for (const dx of [0, 4]) { p.rect(x + dx, y, 2, 2, WHITE); p.px(x + dx + 1, y + 1, K); } };

// ---------------------------------------------------------------- Brine Slime
const B = { b: '#4a90a8', d: '#235068', dd: '#1a3a50', l: '#8cd0d8', foam: '#f0fbf4' };
/** A puddle with a light rim, its foot line at the bottom of the picture. */
function puddle(p: Pix, x: number, y: number, rx: number, ry: number): void {
  p.ell(x, y, rx, ry, B.l);
  p.ell(x + 0.4, y + 0.5, rx - 1.2, ry - 0.9, B.b);
  p.ell(x + 1.5, y + 1, rx * 0.6, ry * 0.45, B.d);
}
const wets = (p: Pix, x: number, y: number, look = 1, shut = false): void => { for (const dx of [0, 5]) { if (shut) { p.rect(x + dx, y + 1, 3, 1, K); continue; } p.rect(x + dx, y, 3, 3, B.foam); p.rect(x + dx + look, y + 1, 1, 2, K); } };

// ----------------------------------------------------------------- Spout Carp
const C = { b: '#8ba092', d: '#5a6c62', dd: '#3c4a46', l: '#bccbb6', moss: '#6a8f4a', mossl: '#94b45c', br: '#c9964a', brl: '#f0cd84', wet: '#e8fbff', w: '#6fb0c0' };
/** The stone fish from the side, looking left; the middle of its body at (24 + dx, y). */
function carp(p: Pix, y: number, o: { fat?: number; dx?: number; ice?: boolean; gape?: number; tail?: number } = {}): void {
  const x = 24 + (o.dx ?? 0);
  const fat = o.fat ?? 0;
  const t = o.tail ?? 0;
  // Tail with a broken tip, back fin, belly fin.
  p.poly([x + 8, y - 2, x + 13, y - 7 + t, x + 16, y - 6 + t, x + 13, y - 1, x + 15, y + 5 + t, x + 12, y + 6 + t, x + 8, y + 3], C.d);
  p.line(x + 10, y - 2, x + 14, y - 5 + t, C.b);
  p.poly([x - 4, y - 5 - fat, x + 1, y - 10 - fat, x + 6, y - 8, x + 7, y - 3], C.d);
  for (const i of [0, 3]) p.line(x - 1 + i, y - 5, x + 1 + i, y - 9 + (i ? 1 : 0), C.b);
  p.ball(x, y, 10.4, 6.4 + fat, C.b, C.d, C.l);
  // Three rows of carved scales.
  for (const [r, n] of [[-3, 3], [0, 4], [3, 3]] as const) for (let i = 0; i < n; i++) { const u = x - 1 + i * 3 + (r ? 1 : 0); p.px(u, y + r, C.d); p.px(u - 1, y + r + 1, C.d); p.px(u, y + r + 2, C.dd); }
  // Moss on its back.
  for (const [u, v] of [[-3, -6], [-2, -6], [3, -5], [4, -5], [5, -4], [-1, -5]] as const) p.px(x + u, y + v - fat, u % 2 ? C.moss : C.mossl);
  p.line(x - 4, y - 4, x - 3, y + 4, C.dd);
  // Lips like the end of a pipe, with a bronze ring.
  const g = o.gape ?? 0;
  p.rect(x - 14, y - 2 - g, 4, 5 + g * 2, C.br);
  p.rect(x - 14, y - 2 - g, 4, 1, C.brl);
  p.rect(x - 14, y - 1 - g, 1, 3 + g * 2, C.dd);
}
const ripples = (p: Pix, xs: readonly (readonly [number, number, number])[]): void => { for (const [x, y, n] of xs) p.rect(x, y, n, 1, C.wet); };

// -------------------------------------------------------------- Harpoon Urchin
const U = { b: '#a4608e', d: '#7c4672', dd: '#4a2648', l: '#dca0c0', white: '#fff4f4', gold: '#ffd070' };
/** The middle of its ball. */
const [UX, UY] = [20, 17] as const;
/** A round thing full of needles. `aim` = where its three barbed ones point, `far` = how far they stand out; `len` = how far the others do. */
function urchin(p: Pix, len: number, aim: number | null, swing = 0, far = 15, flat = false): void {
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6 + swing + 0.26;
    // (Where the three point, the small ones make room.)
    if (aim !== null && Math.cos(a - aim) > 0.72) continue;
    const n = len * [1, 0.72, 0.9, 0.62][i % 4]!;
    const [c, s] = [Math.cos(a), Math.sin(a) * 0.92];
    p.line(UX + c * 5, UY + s * 5, UX + c * (6 + n), UY + s * (6 + n), i % 3 ? U.b : U.l);
    p.px(UX + c * (6 + n), UY + s * (6 + n), U.l);
  }
  if (aim !== null) for (const k of [-0.62, 0, 0.62]) {
    const [c, s] = [Math.cos(aim + k), Math.sin(aim + k) * 0.94];
    p.line(UX + c * 5, UY + s * 5, UX + c * far, UY + s * far, U.l);
    for (const [u, v] of [[far, 0], [far - 1, 0], [far - 2, 1.3], [far - 2, -1.3], [far - 2, 0]] as const) p.px(Math.round(UX + c * u - s * v), Math.round(UY + s * u + c * v), U.white);
  }
  p.ball(UX, UY + (flat ? 1 : 0), 6.8, flat ? 5.8 : 6.4, U.b, U.dd, U.l);
}
/** Its one small worried eye. */
function worry(p: Pix, dx = 0, dy = 0, shut = false): void {
  const [x, y] = [UX - 2, UY - 2];
  if (shut) { p.rect(x, y + 2, 4, 1, K); p.px(x - 1, y, U.white); return; }
  p.rect(x, y, 4, 4, U.gold); p.rect(x + 1 + dx, y + 1 + dy, 2, 2, K); p.px(x, y, WHITE);
  p.line(x - 1, y - 1, x + 1, y - 2, K); p.px(x + 4, y - 1, K);
}

// ------------------------------------------------------------- Fountain Bearer
const ST = tone('#e6e2d4');
const CR = tone('#4f7fa0');
const WA = ['#ffffff', '#e3ffff', '#75b8cd', '#4a82ad'] as const;
/** A stone crab with a playing fountain on its back. Dry (its coat gone) nothing hides it any more. */
function bearer(p: Pix, q: string, dry: boolean): () => void {
  const up = q === 'stamp' || q === 'wind';
  const dy = q === 'walk' ? -1 : up ? -2 : q === 'attack' ? 2 : q === 'hurt' ? 2 : 0;
  const tip = q === 'tilt' ? -3 : q === 'spill' ? -5 : 0;
  const y = 19 + dy;
  const s = q === 'walk' ? 1 : 0;
  // Four pairs of legs; for the stamp the front ones go up.
  for (const x of [11, 13, 20, 22]) { const front = up && (x === 11 || x === 22); const o = x < 17 ? -1 : 1; if (front) { p.line(x, y + 2, x + o * 5, y - 1, CR.d); p.line(x + o * 5, y - 1, x + o * 6, y + 3, CR.b); } else p.line(x, y + 4, x + o - (x % 2 ? s : -s), 28, CR.d); }
  p.ball(17, y + 1, 7.4, 4.6, CR.b, CR.d, CR.l);
  p.ell(8.5, y + 4, 2.8, 2.4, CR.b); p.ell(25.5, y + 4, 2.8, 2.4, CR.d); p.px(7, y + 3, CR.ll); p.px(8, y + 5, CR.dd); p.px(25, y + 5, CR.dd);
  // Pillar, basin, spout; the basin leans when it spills.
  p.rect(15, 11 + dy, 4, 6, ST.d); p.rect(15, 11 + dy, 2, 6, ST.b);
  const l = tip < 0 ? -tip : 0;
  const by = 8 + dy;
  p.poly([6 + tip, by + l * 0.9, 28 + tip, by - l * 0.4, 21 + tip * 0.4, by + 4, 13 + tip * 0.4, by + 4], ST.b);
  p.poly([20 + tip, by, 28 + tip, by - l * 0.4, 21 + tip * 0.4, by + 4, 18 + tip * 0.4, by + 4], ST.d);
  p.line(5 + tip, by - 1 + l * 0.9, 28 + tip, by - 1 - l * 0.4, ST.ll); p.line(5 + tip, by + l * 0.9, 28 + tip, by - l * 0.4, ST.b);
  p.rect(15 + tip, 3 + dy, 4, 4, ST.b); p.rect(18 + tip, 3 + dy, 1, 4, ST.d); p.rect(14 + tip, 3 + dy, 6, 1, ST.ll);
  for (const x of [13, 17, 21]) p.px(x + tip * 0.6, by + 2, '#d8a84a');
  if (dry) { p.line(11, by - 1, 13, by + 2, ST.dd); p.line(13, by + 2, 12, by + 3, ST.dd); p.px(23, by, ST.dd); p.px(22, by + 1, ST.dd); }
  return () => {
    const hurt = q === 'hurt';
    for (const x of [13, 19]) { if (hurt) { p.rect(x, y + 1, 2, 1, K); continue; } p.rect(x, y - (dry ? 1 : 0), 2, 2 + (dry ? 1 : 0), WHITE); p.px(x + (q === 'tilt' || q === 'spill' ? 0 : 1), y + 1, K); }
    p.rect(dry ? 16 : 15, y + 3, dry ? 2 : 4, dry ? 2 : 1, CR.dd);
    if (dry) { for (const [x, v] of [[4, 27], [28, 26], [10, 28], [24, 28]] as const) p.rect(x, v, 2, 1, '#d8f4fa'); return; }
    // The water: a full basin and a curtain that runs down on both sides of it.
    p.line(7 + tip, by - 1 + l * 0.8, 26 + tip, by - 1 - l * 0.3, WA[2]);
    const k0 = q === 'walk' ? 1 : q === 'wind' ? 2 : 0;
    for (let x = 3; x < 31; x++) {
      if (x > 7 && x < 26) continue;
      if (tip && x > 25) continue;
      const k = (x + k0) % 3;
      for (let v = by + 1 + (x < 5 || x > 28 ? 5 : 0); v < 28; v++) p.px(x, v, (v + k * 2) % 5 === 3 ? WA[3] : k === 0 ? WA[1] : (v + x) % 6 === 0 ? WA[0] : WA[2]);
    }
    p.rect(2, 28, 7, 1, WA[2]); if (!tip) p.rect(25, 28, 7, 1, WA[2]);
    if (up) { p.rect(15, 0, 4, 2, WA[2]); p.rect(16, 0, 2, 3, WA[1]); for (const [x, v] of [[12, 1], [21, 0], [10, 3], [23, 3]] as const) p.px(x, v, WA[0]); }
    if (q === 'attack') for (const [x, v] of [[1, 24], [0, 20], [32, 24], [33, 20], [3, 18], [30, 18], [12, 2], [22, 2], [9, 4], [25, 4]] as const) p.rect(x, v, 1, 2, WA[0]);
    if (q === 'tilt') { for (const [x, v] of [[2, 11], [1, 14], [3, 13]] as const) p.px(x, v, WA[0]); }
    if (q === 'spill') { p.poly([0, 14, 6, 10, 9, 13, 7, 28, 0, 28], WA[2]); p.line(1, 15, 1, 27, WA[0]); p.line(4, 13, 4, 27, WA[1]); }
  };
}

// ------------------------------------------------------------- Chandelier Jelly
const J = tone('#a99be0');
const GD = tone('#d8a84a');
const CANDLES = [[3, 9], [7, 11], [20, 11], [24, 9]] as const;
function jelly(p: Pix, q: string): () => void {
  const lit = q !== 'dark' && q !== 'fall';
  const wind = q === 'wind';
  const y = q === 'walk' ? 1 : q === 'fall' ? 5 : 2;
  const wide = q === 'attack' ? 3 : q === 'walk' ? -1 : wind ? -1.6 : 0;
  // Strings of glass beads: they hang, draw together for the blow and fly out in it.
  for (const [x, n] of [[7, 6], [10, 9], [14, 11], [18, 9], [21, 6]] as const) for (let i = 0; i < n + (wind ? 3 : 0); i++) p.px(x + (x - 14) * wide * i * 0.03 + (wind ? 0 : Math.sin(i * 0.9 + x) * 0.8), y + 12 + i, i % 3 === 2 ? '#ffffff' : i % 3 ? J.l : J.b);
  p.ball(14, y + 7, 7.6 + wide * 0.4, q === 'hurt' ? 4.6 : 6, lit ? J.b : J.d, J.dd, lit ? J.ll : J.b);
  p.rect(6, y + 11, 16, 2, GD.b); p.rect(6, y + 11, 6, 1, GD.ll); p.rect(16, y + 12, 6, 1, GD.d); p.rect(13, y - 1, 2, 3, GD.b);
  const up = wind ? 2 : q === 'hurt' ? -1 : 0;
  for (const [x, v] of CANDLES) { p.rect(x, y + v + 2 - up, 2, 1, GD.b); p.rect(x, y + v - 1 - up, 2, 3, '#f4ecd8'); }
  p.line(5, y + 11, 7, y + 12, GD.d); p.line(23, y + 11, 21, y + 12, GD.d);
  return () => {
    const e = y + 7;
    if (q === 'hurt') { for (const x of [10, 16]) p.rect(x, e, 2, 1, K); p.rect(13, e + 2, 2, 1, K); }
    else if (lit) { for (const x of [11, 16]) p.rect(x, e, 1, 2, K); if (wind) { p.px(10, e - 1, K); p.px(17, e - 1, K); } }
    else { p.rect(10, e + 1, 2, 1, WHITE); p.rect(16, e + 1, 2, 1, WHITE); }
    for (const [x, v] of CANDLES) {
      const t = y + v - 2 - up;
      if (!lit) { p.px(x, t, '#6b5f66'); p.px(x + 1, t - 1, '#8a7f86'); continue; }
      p.rect(x, t - 1, 2, 2, wind ? '#ffffff' : '#ffe08a'); p.px(x + (q === 'walk' ? 1 : 0), t - 2, '#f1a64e');
      if (wind) { p.px(x - 1, t - 1, '#ffd25a'); p.px(x + 2, t - 1, '#ffd25a'); p.px(x, t - 3, '#ffd25a'); }
    }
    if (q === 'attack') for (const [x, v] of [[1, 23], [6, 26], [21, 26], [26, 23]] as const) { p.rect(x, v - 1, 2, 2, '#ffe08a'); p.px(x, v - 2, '#f1783a'); }
  };
}

export const FOES: FoePainter[] = [
  {
    id: 'd02_tidecrawler', w: 24, h: 24, shadow: 6,
    poses: ['rest', 'walk', 'wind', 'attack', 'hidden', 'peek', 'drum', 'roll', 'roll2', 'dizzy', 'hurt', 'bare', 'bare2', 'bare_wind', 'bare_attack', 'bare_hurt'],
    paint(p, q) {
      const y = 10;
      if (q.startsWith('bare')) {
        // Out of its jar: a soft head on six short arms.
        const up = q === 'bare_wind' ? -1 : 0;
        const wide = q === 'bare_attack' ? 1.7 : q === 'bare2' ? 0.7 : 1;
        for (const [x, s] of [[6, -3], [9, -1], [14, 1], [17, 3]] as const) {
          if (q === 'bare_wind' && Math.abs(s) === 3) limb(p, [[x, 14], [x + s, 9], [x + s * 0.7, 4]], O.b, O.d);
          else limb(p, [[x, 15], [x + s * wide, 18], [x + s * 1.6 * wide, 21 - (q === 'bare2' && s % 3 === 0 ? 2 : 0)]], O.b, O.d);
        }
        p.ball(12, 11 + up + (q === 'bare_hurt' ? 3 : 0), 6 + (q === 'bare_hurt' ? 1 : 0), q === 'bare_hurt' ? 4.6 : 6.4, O.b, O.d, O.l);
        return () => {
          if (q === 'bare_hurt') { for (const x of [8, 14]) { p.rect(x, 14, 3, 1, K); } p.rect(11, 17, 3, 2, K); return; }
          p.rect(9, 11 + up, 2, 3, WHITE); p.rect(14, 11 + up, 2, 3, WHITE); p.px(10, 13 + up, K); p.px(14, 13 + up, K);
          if (q === 'bare_attack') p.rect(11, 15, 3, 2, K);
          else p.rect(11, 16 + up, 3, 1, K);
        };
      }
      if (q === 'roll' || q === 'roll2' || q === 'dizzy') {
        const t = q === 'roll2' ? 1 : 0;
        lying(p, t);
        if (q === 'dizzy') { limb(p, [[5, 15], [1, 17], [2, 21]], O.b, O.d); limb(p, [[5, 17], [4, 21], [7, 22]], O.b, O.d); p.ball(5, 14, 3, 3, O.b, O.d, O.l); }
        return () => {
          if (q === 'dizzy') { p.px(3, 13, K); p.px(5, 13, K); p.px(4, 14, K); for (const [x, yy] of [[2, 7], [7, 5], [12, 6]] as const) { p.px(x, yy, '#ffd25a'); p.px(x + 1, yy, WHITE); } return; }
          // Only the eyes in the dark of its mouth.
          p.rect(4, 14, 3, 4, K); p.px(5, 14 + t * 2, WHITE); p.px(5, 16 - t * 2, WHITE);
        };
      }
      const jy = q === 'hurt' ? y + 1 : y;
      if (q === 'rest' || q === 'walk' || q === 'drum') {
        const w = q === 'walk' ? 1 : 0;
        p.ball(12, 5 + w, 4.6, 4.2, O.b, O.d, O.l);
        if (q === 'drum') { limb(p, [[8, 8], [4, 9], [4, 14], [6, 16]], O.b, O.d); limb(p, [[16, 8], [21, 7], [20, 3]], O.b, O.d); }
        else { limb(p, [[8, 8], [4, 9 + w], [3 - w, 12 + w], [5 - w * 2, 13 + w * 5]], O.b, O.d); limb(p, [[16, 8], [20, 8 + w], [21 + w, 5 + w * 7]], O.b, O.d); }
        p.rect(9, 7, 6, 3, O.b);
      } else if (q === 'wind') {
        p.ball(12, 5, 5.4, 4.6, O.l, O.b, '#ffd8c0');
        limb(p, [[8, 8], [4, 5], [5, 2]], O.b, O.d);
        limb(p, [[16, 8], [20, 5], [19, 2]], O.b, O.d);
      } else if (q === 'attack') {
        p.ball(12, 6, 4.4, 3.6, O.b, O.d, O.l);
        limb(p, [[8, 9], [3, 13], [1, 19]], O.b, O.d);
        limb(p, [[16, 9], [21, 13], [22, 19]], O.b, O.d);
      } else if (q === 'peek') p.ball(12, 7, 4.4, 3.2, O.b, O.d, O.l);
      else if (q === 'hurt') { p.ball(12, 7, 5.4, 2.8, O.b, O.d, O.l); limb(p, [[7, 9], [3, 6], [1, 7]], O.b, O.d); limb(p, [[17, 9], [21, 6], [22, 7]], O.b, O.d); }
      jar(p, 12, jy);
      if (q === 'rest' || q === 'attack' || q === 'walk') { limb(p, [[10, 9], [9, 12], [10, 15]], O.l, O.d); limb(p, [[14, 9], [15, 12]], O.b, O.d); }
      return () => {
        if (q === 'hidden') { p.rect(9, y - 2, 6, 1, K); return; }
        if (q === 'hurt') { for (const x of [9, 13]) { p.rect(x, 6, 2, 1, K); } p.rect(11, 8, 2, 1, K); return; }
        const e = q === 'peek' ? 5 : q === 'walk' ? 6 : 5;
        face(p, 9, e);
        if (q === 'peek') { p.px(8, 8, '#ffd8c0'); p.px(15, 8, '#ffd8c0'); }
        if (q === 'wind') { p.px(11, 8, K); p.px(12, 8, K); }
        if (q === 'attack') p.rect(11, 8, 2, 2, K);
        if (q === 'rest') { p.px(3, 13, '#ffd8c0'); p.px(21, 6, '#ffd8c0'); }
      };
    },
  },
  {
    // A puddle that is not one.
    id: 'd02_puddle', w: 30, h: 24, shadow: 0,
    poses: ['rest', 'blink', 'walk', 'aside', 'rings', 'rings2', 'up', 'clap', 'slump', 'ice', 'hurt'],
    paint(p, q) {
      if (q === 'up') {
        // One curling wave, like a comma: foam on the crest, its eyes in the hollow.
        puddle(p, 15, 20, 9, 3);
        p.poly([9, 21, 24, 21, 24, 12, 22, 5, 16, 1, 9, 2, 5, 6, 10, 6, 14, 9, 14, 14, 11, 18], B.b);
        p.poly([20, 21, 24, 21, 24, 12, 22, 5, 17, 2, 20, 8, 21, 14], B.d);
        p.poly([10, 3, 16, 2, 20, 6, 21, 11, 18, 7, 14, 5, 9, 5], B.l);
        p.rect(4, 6, 3, 2, B.foam); p.rect(6, 4, 3, 2, B.foam); p.rect(9, 2, 4, 2, B.foam); p.rect(13, 1, 3, 1, B.foam); p.px(4, 9, B.foam);
        return () => { p.rect(13, 11, 3, 3, B.foam); p.rect(18, 10, 3, 3, B.foam); p.rect(13, 12, 1, 2, K); p.rect(18, 11, 1, 2, K); p.line(12, 10, 15, 10, K); p.line(18, 9, 21, 8, K); };
      }
      if (q === 'clap') {
        p.ell(15, 20, 14, 3.4, B.b); p.ell(15, 21, 9, 1.8, B.d);
        for (const [x, h] of [[2, 6], [6, 10], [11, 6], [18, 7], [23, 10], [27, 5]] as const) { p.line(x, 19, x + (x < 15 ? -1 : 1), 19 - h, B.l); p.px(x + (x < 15 ? -1 : 1), 18 - h, B.foam); p.px(x + (x < 15 ? -2 : 2), 20 - h, B.foam); }
        for (let x = 2; x < 28; x += 3) p.rect(x, 17 + (x % 2), 2, 1, B.foam);
        return () => wets(p, 11, 17, 1, true);
      }
      if (q === 'slump') {
        // Out of breath: a heap of water that has not run down yet.
        p.ball(15, 17, 9, 6, B.b, B.d, B.l); p.rect(5, 21, 20, 2, B.b); p.rect(8, 22, 15, 1, B.d);
        for (const [x, y] of [[6, 18], [23, 17], [10, 12], [20, 13]] as const) p.rect(x, y, 1, 3, B.l);
        return () => { for (const x of [10, 17]) { p.rect(x, 15, 3, 3, B.foam); p.rect(x, 15, 3, 1, B.d); p.px(x + 1, 17, K); } p.rect(14, 19, 2, 2, B.dd); };
      }
      if (q === 'ice') {
        p.poly([4, 19, 10, 15, 21, 14, 27, 18, 24, 23, 7, 23], '#cfeef4'); p.poly([4, 19, 10, 15, 21, 14, 20, 17, 9, 18], '#ffffff'); p.poly([24, 23, 27, 18, 20, 20, 7, 23], '#8cc4d8');
        return () => { wets(p, 11, 17, 1); p.line(18, 15, 21, 19, '#75b8dc'); p.line(21, 19, 19, 22, '#75b8dc'); };
      }
      if (q === 'walk') { p.poly([1, 21, 8, 18, 22, 17, 29, 19, 27, 22, 9, 23], B.l); p.poly([4, 21, 9, 19, 22, 18, 27, 20, 25, 22, 9, 22], B.b); p.rect(14, 21, 9, 1, B.d); return () => { wets(p, 7, 17, 0); for (const [x, y] of [[27, 16], [24, 15], [28, 23]] as const) p.rect(x, y, 2, 1, B.foam); }; }
      if (q === 'rings' || q === 'rings2') {
        puddle(p, 15, 20, 9.5, 3);
        return () => {
          for (const [rx, ry] of q === 'rings' ? [[11.5, 4.6]] : [[14, 6.4], [10, 3.8]]) for (let a = 0; a < 40; a++) { const t = (a * Math.PI) / 20; if (a % 5 !== 4) p.px(15 + Math.cos(t) * rx!, 18.5 + Math.sin(t) * ry! * 0.75, B.foam); }
          wets(p, 11, 17, 1); p.line(10, 16, 13, 17, K); p.line(16, 17, 19, 16, K);
        };
      }
      if (q === 'aside') {
        // Quite flat, and only its eyes stand out at the edge: that way it will go.
        puddle(p, 16, 21, 12, 2);
        return () => { for (const x of [3, 9]) { p.rect(x, 16, 3, 4, B.foam); p.rect(x, 17, 1, 2, K); p.rect(x, 20, 3, 1, B.l); } };
      }
      puddle(p, 15, 20, q === 'hurt' ? 11.5 : 9.5, q === 'hurt' ? 2.6 : 3);
      return () => { p.rect(8, 19, 2, 1, B.foam); if (q === 'hurt') { p.px(10, 18, K); p.px(12, 18, K); p.px(11, 19, K); p.px(16, 18, K); p.px(18, 18, K); p.px(17, 19, K); for (const [x, y] of [[3, 16], [26, 15], [8, 14], [21, 13]] as const) p.rect(x, y, 1, 2, B.l); } else wets(p, 11, 17, 1, q === 'blink'); };
    },
  },
  {
    // A carved fish off a fountain; only its eye and its lips are wet and alive.
    id: 'd02_snapjaw', w: 48, h: 24, shadow: 0,
    poses: ['rest', 'walk', 'fin', 'play', 'fill', 'fill2', 'spout', 'gulp', 'stone', 'ice', 'hurt', 'jet', 'jet2'],
    paint(p, q) {
      if (q === 'jet' || q === 'jet2') {
        const k = q === 'jet2' ? 2 : 0;
        for (let x = 0; x < 48; x++) { p.rect(x, 10 + ((x + k * 3) % 9 < 3 ? 1 : 0), 1, 7, C.w); p.px(x, 13, (x + k * 2) % 5 ? C.wet : C.w); p.px(x, 11 + ((x + k) % 4), C.wet); }
        return () => { for (let x = 1 + k; x < 47; x += 6) { p.px(x, 8, C.wet); p.px(x + 3, 18, C.wet); } };
      }
      if (q === 'fin') {
        p.poly([20, 19, 23, 12, 29, 10, 30, 19], C.d); p.line(23, 18, 26, 12, C.b); p.line(26, 18, 29, 12, C.b); p.px(24, 13, C.mossl); p.px(25, 12, C.moss);
        return () => { ripples(p, [[14, 19, 5], [30, 19, 6], [11, 21, 4], [34, 21, 5], [20, 22, 9]]); };
      }
      const y = q === 'gulp' ? 9 : q === 'hurt' ? 13 : q === 'walk' ? 12 : 12;
      carp(p, y, { fat: q === 'fill' ? 1 : q === 'fill2' ? 2 : q === 'spout' ? -0.6 : 0, gape: q === 'gulp' ? 2 : q === 'spout' ? 1 : q === 'fill' || q === 'fill2' ? -1 : 0, tail: q === 'walk' ? 2 : 0, dx: q === 'spout' ? 2 : q === 'gulp' ? -3 : 0 });
      const x = 24 + (q === 'spout' ? 2 : q === 'gulp' ? -3 : 0);
      return () => {
        if (q === 'stone') { p.rect(x - 8, y - 2, 3, 3, C.d); p.line(x - 2, y - 5, x + 1, y + 1, C.dd); return; }
        if (q === 'hurt') { p.rect(x - 8, y - 1, 3, 1, K); return; }
        p.rect(x - 8, y - 3, 3, 4, C.wet); p.rect(x - (q === 'play' ? 7 : 8), y - 2, 2, 2, K);
        if (q === 'fill' || q === 'fill2') { p.line(x - 9, y - 4, x - 5, y - 5, K); p.px(x - 14, y + 3, C.wet); p.px(x - 14, y + (q === 'fill2' ? 7 : 5), C.wet); p.px(x - 6, y + 3, '#e0a0a0'); p.px(x - 7, y + 3, '#e0a0a0'); }
        if (q === 'play') { for (const [u, v] of [[-15, -3], [-16, -5], [-17, -6], [-18, -6], [-19, -5], [-20, -3], [-21, 0], [-21, 2]] as const) p.px(x + u, y + v, C.wet); }
        if (q === 'gulp') { p.rect(x - 14, y - 2, 3, 5, '#2a2030'); for (const v of [-3, 3]) for (const u of [-14, -12]) p.px(x + u, y + v, WHITE); ripples(p, [[9, 20, 5], [33, 20, 7], [16, 22, 12]]); }
        if (q === 'ice') { p.poly([1, y - 3, x - 13, y - 3, x - 13, y + 4, 4, y + 3], '#cfeef4'); p.line(2, y - 3, x - 14, y - 3, '#ffffff'); p.line(5, y + 2, x - 14, y + 3, '#8cc4d8'); }
        if (q === 'spout') { p.rect(1, y - 2, x - 15, 5, C.w); p.rect(1, y, x - 15, 2, C.wet); }
      };
    },
  },
  {
    // Twelve needles and a worry.
    id: 'd02_spitter', w: 40, h: 32, shadow: 7, noShadow: ['wind_d', 'spikes'],
    poses: ['rest', 'wave', 'wave2', 'wind', 'wind_r', 'wind_u', 'wind_d', 'bald', 'bald2', 'bristle', 'spikes', 'rolled', 'hurt'],
    paint(p, q) {
      const aim = q === 'wind' ? Math.PI : q === 'wind_r' ? 0 : q === 'wind_u' ? -Math.PI / 2 : q === 'wind_d' ? Math.PI / 2 : null;
      if (q === 'bald' || q === 'bald2') {
        // A bun with stumps, very ashamed.
        for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5; p.rect(UX + Math.cos(a) * 7 - 0.5, 20 + Math.sin(a) * 6.6 - 0.5, q === 'bald2' ? 2 : 1, 1, U.l); }
        p.ball(UX, 21, 7, 6.4, '#cc8cb4', U.b, '#f0c8dc');
        return () => { p.rect(17, 19, 5, 4, WHITE); p.rect(19, 21, 2, 2, K); p.line(16, 17, 19, 16, K); p.line(21, 16, 23, 18, K); p.px(25, 18, '#d8f4fa'); p.px(25, 19, '#d8f4fa'); p.rect(17, 24, 2, 1, '#e0a0a0'); };
      }
      if (q === 'bristle') {
        // All of them laid down flat, like the fur of a cat before the jump.
        p.ball(UX, 22, 10, 6.4, U.b, U.dd, U.l);
        for (let i = 0; i < 9; i++) { const x = 12 + i * 2; p.line(x, 18 + Math.abs(i - 4) * 0.7, x + (i < 4 ? -2 : i > 4 ? 2 : 0), 27, U.d); p.px(x + (i < 4 ? -2 : i > 4 ? 2 : 0), 27, U.white); }
        return () => { p.rect(17, 19, 6, 3, U.gold); p.rect(19, 20, 2, 2, K); p.line(16, 18, 19, 19, K); p.line(21, 19, 24, 18, K); };
      }
      if (q === 'spikes') {
        for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; const [c, s] = [Math.cos(a), Math.sin(a) * 0.86]; p.line(UX + c * 5, UY + s * 5, UX + c * 16.5, UY + s * 16, i % 2 ? U.b : U.l); p.px(UX + c * 16.5, UY + s * 16, U.white); p.px(UX + c * 15.5, UY + s * 15, U.white); }
        p.ball(UX, UY, 5.6, 5.4, U.b, U.dd, U.l);
        return () => { p.rect(17, 15, 6, 4, WHITE); p.rect(19, 16, 2, 2, K); };
      }
      if (q === 'rolled') { urchin(p, 5, null, 0.6, 0, true); return () => { for (const [x, y] of [[17, 16], [19, 16], [18, 17], [17, 18], [19, 18]] as const) p.px(x, y, U.gold); p.px(11, 4, '#ffd25a'); p.px(27, 3, '#ffd25a'); }; }
      urchin(p, q === 'hurt' ? 4 : aim === null ? 7 : 4.6, aim ?? (q === 'hurt' ? null : -Math.PI / 2 + (q === 'wave' ? 0.24 : q === 'wave2' ? -0.24 : 0)), q === 'wave' ? 0.2 : q === 'wave2' ? -0.2 : 0, aim === null ? 13 : q === 'wind_u' ? 16 : q === 'wind_d' ? 14 : 18);
      return () => {
        if (q === 'hurt') return worry(p, 0, 0, true);
        worry(p, q === 'wind' ? -1 : q === 'wind_r' ? 1 : 0, q === 'wind_u' ? -1 : q === 'wind_d' ? 1 : 0);
        if (aim !== null) p.rect(UX - 1, UY + 3, 2, 1, K);
      };
    },
  },
  {
    // A crab with a fountain on its back: the curtain of water round it is its coat.
    id: 'd02_shellback', w: 34, h: 30, shadow: 9, bare: true,
    poses: ['rest', 'walk', 'tilt', 'spill', 'wind', 'attack', 'hurt', 'wave', 'wave2'],
    paint(p, q, bare) {
      if (q === 'wave' || q === 'wave2') {
        const k = q === 'wave2' ? 1 : 0;
        p.poly([0, 29, 2, 20 + k, 7, 17, 14, 19, 22, 18 + k, 30, 21, 34, 25, 34, 29], WA[2]); p.poly([4, 29, 10, 25, 24, 24, 34, 28, 34, 29], WA[3]);
        for (const [x, y] of [[1, 20], [3, 18], [6, 16], [10, 18], [16, 18], [21, 17], [27, 20]] as const) p.rect(x, y + k, 3, 2, WA[0]);
        return () => { for (const [x, y] of [[2, 15], [8, 13], [19, 14]] as const) p.px(x + k * 2, y, WA[1]); };
      }
      return bearer(p, q, bare);
    },
  },
  {
    // It hangs where a chandelier once hung.
    id: 'd02_jelly', w: 28, h: 30, shadow: 6,
    poses: ['rest', 'walk', 'wind', 'attack', 'dark', 'fall', 'hurt'],
    paint: (p, q) => jelly(p, q),
  },
];
export const THINGS: ThingPainter[] = [
  // A puddle of ink: it creeps outwards, with a violet shine, and dries from the edge.
  {
    id: 'ink', w: 40, h: 26, frames: 3, rim: false,
    paint(p, f) {
      for (const [x, y, r] of [[20, 13, 9], [11, 11, 5], [29, 15, 6], [14, 18, 5], [26, 8, 5]] as const) p.ell(x, y, r + f * 0.6, r * 0.66 + f * 0.4, '#1f1a34');
      for (const [x, y, r] of [[20, 13, 7], [12, 11, 3], [28, 15, 4]] as const) p.ell(x, y, r, r * 0.6, '#2f2a50');
      for (const [x, y] of [[15, 9], [16, 9], [24, 12], [11, 10], [27, 14], [18, 16]] as const) p.px(x + f, y, '#6a5ab0');
      p.px(5 - f, 7, '#1f1a34'); p.px(36, 19 + f, '#1f1a34'); p.px(33, 5, '#1f1a34');
    },
  },
  // Its jar, empty, still rocking.
  { id: 'jar', w: 18, h: 20, frames: 4, paint(p, f) { const s = [0, 1, 0, -1][f]!; jar(p, 9 + s, 5); return () => { p.rect(6 + s, 3, 6, 1, K); }; } },
  { id: 'jar_shards', w: 18, h: 9, frames: 1, paint(p) { p.poly([1, 7, 4, 2, 7, 7], CLAY.b); p.poly([8, 8, 10, 4, 14, 6, 13, 8], CLAYD); p.rect(14, 5, 3, 3, CLAY.b); p.px(4, 5, BLUE); p.px(5, 5, BLUE); p.px(11, 6, BLUE); p.px(15, 6, BLUE); } },
  // What is left of them: a drying patch; needles like a star; a basin that plays on; four candles.
  { id: 'wet_patch', w: 24, h: 10, frames: 3, rim: false, paint(p, f) { p.ell(12, 5, 11 - f * 2.5, 4 - f * 0.9, B.d); p.ell(11, 4.5, 8 - f * 2.5, 2.4 - f * 0.6, B.b); p.rect(6 + f, 3, 3, 1, B.l); } },
  { id: 'needles', w: 34, h: 24, frames: 1, paint(p) { for (let i = 0; i < 9; i++) { const a = (i * Math.PI) / 4.5; const [c, s] = [Math.cos(a), Math.sin(a) * 0.7]; p.line(17 + c * 8, 12 + s * 8, 17 + c * 14, 12 + s * 14, i % 2 ? U.b : U.l); p.px(17 + c * 14, 12 + s * 14, U.white); } } },
  { id: 'basin', w: 26, h: 20, frames: 2, paint(p, f) { p.poly([2, 10, 24, 10, 17, 17, 9, 17], ST.b); p.poly([15, 10, 24, 10, 17, 17, 13, 17], ST.d); p.rect(1, 9, 24, 2, ST.ll); p.rect(11, 5, 4, 4, ST.b); return () => { p.rect(3, 9, 20, 1, WA[2]); p.rect(12, f ? 1 : 2, 2, 4, WA[1]); for (const [x, y] of f ? [[9, 3], [16, 3], [8, 6], [17, 6]] : [[10, 2], [15, 2], [9, 5], [16, 5]]) p.px(x!, y!, WA[0]); }; } },
  { id: 'candles', w: 26, h: 12, frames: 4, paint(p, f) { p.rect(3, 9, 20, 2, GD.b); p.rect(3, 9, 8, 1, GD.ll); for (const x of [4, 9, 15, 20]) p.rect(x, 6, 2, 3, '#f4ecd8'); return () => { [4, 9, 15, 20].forEach((x, i) => { if (i >= f + (f === 3 ? 1 : 0)) { p.rect(x, 4, 2, 2, '#ffe08a'); p.px(x, 3, '#f1a64e'); } else p.px(x, 4, '#8a7f86'); }); }; } },
  { id: 'fish_stone', w: 30, h: 14, frames: 1, paint(p) { p.ball(13, 8, 9, 5, C.d, C.dd, C.b); p.poly([21, 8, 27, 3, 27, 12], C.dd); p.rect(3, 6, 3, 4, C.br); return () => { p.rect(8, 6, 2, 2, C.dd); p.rect(2, 12, 24, 1, C.wet); }; } },
];
