// The marsh: a lamp that has a mouth, a frog on stilts, and what both of them eat.
import { K, type Pix } from '../draw';
import { daze, GOLD, thin, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

const MUD = '#6b6048';
const MUD2 = '#8a7f62';

// ------------------------------------------------------------ bog lantern
const HIDE = tone('#5c6a4c');
const LAMP = '#b8f0a8';
const LAMP2 = '#f4ffd8';
const GUM = '#a8505c';
/** The lamp on its bent stalk. (x, y) is the light, (bx, by) where the stalk grows. */
function lamp(p: Pix, bx: number, by: number, x: number, y: number, on: boolean): () => void {
  p.ell(x + 0.5, y + 0.5, 2.9, 2.9, on ? LAMP : HIDE.dd);
  return () => {
    const top = Math.max(1, Math.min(by, y) - 4);
    thin(p, [[bx, by], [bx - 1, top + 2], [bx - 4, top], [x + 1, top], [x, y - 3]], HIDE.dd, true);
    thin(p, [[bx + 1, by], [bx, top + 2], [bx - 3, top + 1]], HIDE.d);
    if (on) { p.rect(x - 1, y - 1, 2, 2, LAMP2); p.px(x + 1, y + 2, '#7ac88a'); for (const [u, v] of [[-4, 0], [4, 1], [0, 4]] as const) p.px(x + u, y + v, '#8fd89a'); }
    else p.px(x, y, HIDE.d);
  };
}
const teeth = (p: Pix, x0: number, y: number, n: number, down: boolean): void => { for (let i = 0; i < n; i++) { const h = i % 3 === 1 ? 3 : 2; p.rect(x0 + i * 3, down ? y : y - h + 1, 1, h, WHITE); p.px(x0 + i * 3 + 1, y, WHITE); } };
function lantern(p: Pix, q: string): void | (() => void) {
  const dark = q.startsWith('dark');
  if (q === 'hidden' || q === 'hidden2' || q === 'bulge' || q === 'bulge2') {
    const o = q === 'hidden2' ? 1 : 0;
    const b = q === 'bulge' ? 1 : q === 'bulge2' ? 2 : 0;
    if (b) { p.ell(14, 20, 9 + b, 2.4 + b * 0.6, MUD); p.ell(12, 19, 6, 1.4, MUD2); p.px(7, 18, HIDE.l); p.px(19, 18, HIDE.d); }
    else p.ell(14, 21, 4, 1.4, MUD);
    const l = lamp(p, 14, 20, 6 + (b ? 0 : o), 9 + o + b, true);
    return () => { l(); if (b) { p.px(9, 18, K); p.px(16, 18, K); for (const x of [4, 22, 25]) p.px(x, 18 - b, MUD2); } };
  }
  if (q === 'ripple') { p.ell(13, 20, 8, 2.6, MUD); p.ell(12, 19.6, 5.4, 1.4, MUD2); return () => { p.px(6, 17, MUD2); p.px(17, 16, MUD2); p.px(20, 18, WHITE); }; }
  const open = q === 'wind' || q === 'stuck' ? 6 : q === 'wave' ? 4 : q === 'snap' ? -1 : 1;
  const walk = q === 'walk' || q === 'dark2' ? 1 : 0;
  const y = q === 'hurt' ? 15 : 14 - (open > 3 ? 1 : 0) + walk;
  // The upper lip goes up, the lower stays in the mud.
  p.ell(14, y + 3, 11, 5 + open * 0.3, HIDE.b);
  p.poly([3, y + 2, 14, y - 4 - open * 0.4, 26, y + 1, 26, y + 5, 3, y + 5], HIDE.b);
  p.poly([5, y + 1, 13, y - 3 - open * 0.4, 16, y - 2 - open * 0.4, 9, y + 3], HIDE.l);
  p.poly([20, y, 26, y + 2, 26, 22, 17, 22], HIDE.d);
  p.rect(2, 21, 24, 2, MUD);
  if (open >= 2) {
    p.ell(12.5, y + 5, 9.4, 2.4 + open * 0.55, '#3a1c24');
    p.ell(13, y + 6.4 + open * 0.2, 6, 1.2 + open * 0.2, GUM);
  } else p.rect(3, y + 4, 18, open < 0 ? 1 : 2, '#3a1c24');
  const l = lamp(p, 15, y - 3, q === 'wind' ? 3 : q === 'snap' ? 9 : 5 + walk, q === 'snap' ? 5 : 6 + walk, !dark && q !== 'burst');
  return () => {
    l();
    if (open >= 2) { teeth(p, 5, Math.round(y + 3 - open * 0.4), 6, true); teeth(p, 6, Math.round(y + 7 + open * 0.4), 5, false); }
    else teeth(p, 4, y + 4, 6, true);
    for (const x of [7, 19]) if (q === 'hurt') daze(p, x, y - 1); else { p.rect(x, y - (x > 10 ? 1 : 0), 2, 2, GOLD); p.px(x, y + 1 - (x > 10 ? 1 : 0), K); }
    if (q === 'snap') for (const [x, v] of [[1, 16], [25, 15], [3, 12], [22, 12]] as const) p.rect(x, v, 2, 1, MUD2);
    if (q === 'stuck') for (const x of [3, 10, 18, 24]) p.px(x, 21, '#c9f1f7');
    p.rect(2, 23, 24, 1, MUD2);
  };
}

// ---------------------------------------------------------- stilt croaker
const FROG = tone('#8aa04a');
const BELLY = '#e8dfa0';
const WART = '#d9783e';
function croaker(p: Pix, q: string): () => void {
  const y = q === 'hidden' ? 23 : q === 'wind' || q === 'wind2' ? 14 : q === 'leap' ? 6 : q === 'low' ? 16 : q === 'hurt' ? 11 : q === 'tipped' ? 21 : 8;
  const leg = (x: number, kx: number, ky: number, fx: number, fy: number, c: string): void => { p.line(x, y + 2, kx, ky, c); p.line(kx, ky, fx, fy, c); p.px(fx - 1, fy, c); p.px(fx + 1, fy, c); };
  if (q === 'tipped') { leg(8, 3, 14, 6, 5, FROG.d); leg(16, 21, 13, 17, 3, FROG.dd); }
  else if (q === 'leap') { leg(8, 4, 16, 7, 26, FROG.d); leg(16, 20, 16, 17, 26, FROG.dd); }
  else if (q !== 'hidden') {
    const w = q === 'walk' ? 2 : 0;
    const fold = q.startsWith('wind') || q === 'low';
    leg(8, fold ? 1 : 3, Math.min(26, y + 8), 5 - w, 28 - w, FROG.d);
    leg(16, fold ? 22 : 20, Math.min(26, y + 8), 18 + w, 28, FROG.dd);
    if (fold) { p.px(1, y + 7, FROG.l); p.px(22, y + 7, FROG.d); }
  }
  p.ball(12, y, 7, 4.6, FROG.b, FROG.d, FROG.l);
  p.rect(7, y + 1, 10, 2, BELLY);
  p.rect(8, y + 3, 8, 1, BELLY);
  if (q !== 'hidden') for (const [x, yy] of [[14, -3], [16, -1], [11, -3]] as const) p.px(x, y + yy, WART);
  p.ball(7.5, y - 4, 2.4, 2.4, FROG.b, FROG.d, FROG.l);
  p.ball(16.5, y - 4, 2.4, 2.4, FROG.b, FROG.d, FROG.l);
  if (q === 'wind') p.ball(12, y + 4.6, 6, 4.4, BELLY, '#c8a860', WHITE);
  if (q === 'wind2') p.ball(12, y + 5, 7.4, 5.4, BELLY, '#c8a860', WHITE);
  if (q === 'swallow') { p.ball(5.5, y + 1, 3.6, 3.2, FROG.b, FROG.d, FROG.l); p.ball(18.5, y + 1, 3.6, 3.2, FROG.b, FROG.d, FROG.l); }
  if (q === 'spit' || q === 'attack') p.ell(12, y + 2, 4.5, 2.6, '#8f3440');
  return () => {
    for (const x of [7, 16]) {
      if (q === 'hurt' || q === 'tipped') { daze(p, x - 1, y - 5); continue; }
      if (q === 'swallow') { p.rect(x - 1, y - 4, 3, 1, K); continue; }
      p.rect(x - 1, y - 5, 3, 3, GOLD);
      p.rect(x - 1, y - 4, 3, 1, K);
    }
    p.rect(7, y, 10, 1, FROG.dd);
    if (q === 'hidden') { p.rect(1, 27, 22, 3, null); p.rect(3, 27, 18, 1, MUD2); p.rect(6, 28, 12, 1, '#5f5a48'); }
    if (q === 'spit') { p.ell(12, y + 2.4, 2.4, 1.9, '#8f8c86'); p.px(11, y + 1, '#c9c4b2'); p.rect(9, y + 4, 6, 1, '#e8788a'); }
    if (q === 'attack') { p.rect(10, y + 3, 4, 1, '#e8788a'); p.px(12, y + 6, '#c0b48c'); }
  };
}

// ------------------------------------------------------------- gnat cloud
/** Fourteen of them; with each blow a third is gone. */
const LOOSE: readonly (readonly [number, number])[] = [[12, 9], [6, 5], [17, 4], [4, 11], [20, 9], [9, 13], [15, 13], [11, 3], [2, 7], [22, 5], [8, 8], [16, 9], [13, 16], [19, 14]];
const TIGHT: readonly (readonly [number, number])[] = [[12, 9], [10, 7], [14, 7], [9, 9], [15, 9], [10, 11], [14, 11], [12, 6], [8, 8], [16, 10], [11, 9], [13, 10], [12, 12], [11, 11]];
function gnats(p: Pix, q: string, n: number): () => void {
  const at: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    let [x, y] = q.startsWith('ball') ? TIGHT[i]! : LOOSE[i]!;
    if (q === 'walk') { x += (i % 3) - 1; y += ((i * 2) % 3) - 1; }
    if (q === 'ball2') { x += i % 2 ? 1 : -1; }
    if (q === 'needle') { x = 1 + ((i * 21) / Math.max(1, n - 1)); y = 9 + (i % 3) - 1; }
    if (q === 'haze') { x = Math.round(12 + (x - 12) * 1.15); y = Math.round(11 + (y - 9) * 0.6); }
    if (q === 'hurt') { x = Math.round(12 + (x - 12) * 1.2); y = Math.round(9 + (y - 9) * 1.2); }
    at.push([Math.max(1, Math.min(21, Math.round(x))), Math.max(1, Math.min(15, Math.round(y)))]);
  }
  for (const [x, y] of at) p.rect(x, y, 2, 2, '#3a3040');
  return () => {
    at.forEach(([x, y], i) => {
      const up = (i + (q === 'walk' || q === 'ball2' ? 1 : 0)) % 2;
      p.px(x - 1, y - up, '#e4ecd4');
      p.px(x + 2, y - up, '#e4ecd4');
      if (q !== 'hurt' && i % 3 === 0) p.px(x, y, '#f0a040');
    });
    if (q.startsWith('ball')) for (const [x, y] of [[7, 6], [17, 6], [6, 10], [18, 11], [9, 14], [15, 14], [12, 3]] as const) p.px(x, y, '#f4f8e4');
  };
}
const GNATS = ['rest', 'walk', 'ball', 'ball2', 'needle', 'haze', 'hurt'];

export const FOES: FoePainter[] = [
  { id: 'bog_slime', w: 26, h: 24, shadow: 0, poses: ['rest', 'walk', 'hidden', 'hidden2', 'bulge', 'bulge2', 'wind', 'wave', 'snap', 'stuck', 'burst', 'dark', 'dark2', 'ripple', 'hurt'], paint: lantern },
  { id: 'stilt_croaker', w: 24, h: 30, shadow: 6, noShadow: ['hidden'], poses: ['rest', 'walk', 'hidden', 'wind', 'wind2', 'attack', 'spit', 'leap', 'low', 'swallow', 'tipped', 'hurt'], paint: croaker },
  { id: 'gnat_cloud', w: 24, h: 18, shadow: 0, poses: [...GNATS, ...GNATS.map((q) => `few_${q}`), ...GNATS.map((q) => `last_${q}`)], paint: (p, q) => gnats(p, q.replace(/^(few|last)_/, ''), q.startsWith('few') ? 9 : q.startsWith('last') ? 5 : 14) },
];
export const THINGS: ThingPainter[] = [
  { id: 'tripod', w: 16, h: 9, frames: 1, paint: (p) => { p.line(1, 7, 8, 2, FROG.d); p.line(14, 7, 7, 2, FROG.dd); p.line(7, 2, 8, 8, FROG.b); p.ell(8, 3, 2.4, 1.8, FROG.b); } },
  { id: 'gnat', w: 5, h: 4, frames: 2, rim: false, paint: (p, f) => { p.rect(2, 2, 1, 1, K); p.px(1, 1 + f, '#e4ecd4'); p.px(3, 1 + f, '#e4ecd4'); } },
  { id: 'dead_lamp', w: 8, h: 8, frames: 2, paint: (p, f) => { p.ell(4, 4.5, 2.9, 2.6, f ? HIDE.dd : LAMP); return () => { if (!f) p.rect(3, 3, 2, 2, LAMP2); }; } },
];
