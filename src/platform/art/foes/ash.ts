// The Ash: a newt with a bellows on its back, a snail that carries its own forge, and a juggler.
import { K, type Pix } from '../draw';
import { limb, thin, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

// ----------------------------------------------------------- bellows newt
const CRUST = tone('#76606a');
const COLD = tone('#7a7078');
const GLOW = '#f1853e';
const GLOW2 = '#ffe08a';
function newt(p: Pix, q: string): void | (() => void) {
  const cold = q.startsWith('cold');
  const t = cold ? COLD : CRUST;
  const lit = q === 'lit' || q === 'lit2' || q.startsWith('run') || q.endsWith('_wind') || q.endsWith('_attack');
  const puff = q === 'wind' ? 2 : q === 'wind2' ? 3 : q === 'blow' ? -2 : 0;
  const fire = (x: number, y: number, hot = false): void => { if (!cold) p.px(x, y, hot || lit ? GLOW2 : GLOW); };
  if (q.startsWith('front') || q.startsWith('back')) {
    const back = q.startsWith('back');
    const w = q.endsWith('walk') ? 1 : 0;
    const dn = q.endsWith('attack') ? 1 : 0;
    p.ell(16, 9, 5.6, 5, t.b);
    p.poly([11, 4, 13, 2 - dn, 16, 4, 19, 2 - dn, 21, 4, 20, 8, 12, 8], t.d);
    p.rect(13, 3, 1, 4, t.l); p.rect(18, 3, 1, 4, t.l);
    if (back) { p.poly([14, 11, 18, 11, 17, 15, 15, 15], t.d); }
    else { p.ell(16, 11.5, 6.4, 3.6, t.b); p.poly([10, 11, 13, 8, 17, 8, 15, 11], t.l); }
    return () => {
      for (const s of [-1, 1]) limb(p, [[16 + s * 5, 11], [16 + s * 9, 12 + w * s]], t.d, t.dd);
      fire(14, 6); fire(17, 6); fire(16, 4, true); fire(13, 9); fire(18, 9);
      if (back) { fire(16, 13); return; }
      p.px(12, 11, cold ? K : GLOW2); p.px(20, 11, cold ? K : GLOW2);
      p.rect(13, 14, 7, 1, lit ? GLOW2 : K);
      if (dn) { p.rect(12, 14, 9, 1, GLOW); p.px(10, 15, GLOW2); p.px(22, 15, GLOW2); }
    };
  }
  const w = q === 'walk' || q === 'run2' || q === 'cold2' ? 2 : 0;
  const y = q === 'hurt' ? 1 : 0;
  // Tail, body, head: one low line.
  p.poly([20, 7 + y, 31, 12 - (w ? 1 : 0), 31, 14, 20, 13], t.b);
  p.poly([20, 11, 31, 13, 31, 14, 20, 13], t.d);
  p.poly([8, 7 + y, 13, 6 + y, 21, 6 + y, 23, 9 + y, 22, 13, 9, 13], t.b);
  p.rect(9, 12, 14, 1, t.d);
  // The bellows: three folds that stand up and lie down.
  for (let i = 0; i < 3; i++) {
    const x = 10 + i * 4 - (puff > 1 ? 1 : 0);
    const h = 5 + puff - (i === 2 ? 1 : 0);
    p.poly([x, 8 + y, x + 1, 7 - h + y, x + 4 + (puff > 1 ? 1 : 0), 7 - h + y + 1, x + 4, 8 + y], i % 2 ? t.d : t.b);
    p.rect(x + 1, 7 - h + y, 3, 1, t.l);
  }
  const hy = 8 + y + (q === 'blow' ? -1 : 0);
  p.ell(6, hy + 1, 5.8, 3.8, t.b);
  p.poly([1, hy, 5, hy - 3, 9, hy - 3, 7, hy], t.l);
  p.rect(2, hy + 3, 8, 1, t.d);
  if (q === 'blow') p.poly([0, hy, 4, hy + 1, 4, hy + 4, 1, hy + 5], '#2a1a20');
  return () => {
    for (const [x, d] of [[10, -w], [13, w], [19, -w], [22, w]] as const) limb(p, [[x, 12], [x + (x < 15 ? -2 : 2) + d, 14]], t.d, t.dd);
    for (const x of [13, 17]) { p.line(x, 6 + y, x, 9 + y, cold ? t.dd : lit ? GLOW2 : GLOW); }
    for (const [x, yy] of [[11, 10], [15, 11], [20, 10], [23, 10], [25, 11], [27, 12], [7, 6 + y]] as const) fire(x, yy + (x > 10 ? 0 : 0), x < 14);
    if (lit) { for (const [x, yy] of [[10, 10], [12, 11], [16, 10], [19, 9], [21, 11], [24, 12], [29, 12]] as const) p.px(x, yy, GLOW); if (q !== 'lit') for (const [x, yy] of [[24, 6], [28, 8], [30, 10]] as const) p.px(x, yy, GLOW2); }
    if (cold) { for (const [x, yy] of [[4, 5], [11, 3], [17, 4], [24, 8]] as const) p.px(x, yy, '#c9f1f7'); }
    if (q === 'hurt') { p.px(3, hy, K); p.px(4, hy + 1, K); p.px(5, hy, K); }
    else { p.px(4, hy, cold ? WHITE : GLOW2); p.px(4, hy + 1, K); }
    p.rect(1, hy + 2, 5, 1, lit ? GLOW2 : t.dd);
    if (q === 'blow') { p.px(2, hy + 2, GLOW); p.px(3, hy + 3, GLOW2); }
  };
}

// --------------------------------------------------------- crucible snail
function snail(p: Pix, q: string): () => void {
  const cold = q === 'cold';
  const r = tone(cold ? '#7d8c9e' : '#7a6470');
  const b = tone('#c09070');
  const hot = cold ? '#abdcf0' : '#ff9a3a';
  const hot2 = cold ? '#e3ffff' : GLOW2;
  const shut = q === 'shut' || cold;
  const tip = q === 'attack' ? -2 : q === 'wind' ? 2 : q === 'splash' ? 4 : 0;
  const st = q === 'walk' ? 1 : 0;
  const x = shut ? 15 : 19;
  const y = shut ? 13 : q === 'hurt' ? 11 : 9;
  if (!shut) {
    p.poly([2 + st, 21, 5 + st, 17, 24, 17, 29 - st, 21], b.b);
    p.rect(3, 20, 25, 1, b.d);
    const hy = q === 'hurt' ? 13 : 10;
    p.ball(5, hy, 3.4, 3, b.b, b.d, b.l);
    p.poly([3, hy + 1, 7, hy + 1, 10, 18, 4, 20], b.b);
    p.poly([3, hy + 1, 5, hy + 1, 6, 18, 4, 20], b.l);
  }
  p.ell(x + 0.5, y + 3, 6.4, 6, r.b);
  p.map((u, v, c) => (c === r.b ? (u - x + (v - y) * 1.4 > 6 ? r.dd : u - x + (v - y) > 2 ? r.d : u - x + (v - y) < -5 ? r.l : undefined) : undefined));
  const ty = q === 'splash' ? 1 : 0;
  p.poly([x - 4 + tip, y - 3 + ty, x + 5 + tip, y - 3 + ty, x + 5, y + 1, x - 4, y + 1], r.b);
  p.rect(x - 7 + tip, y - 6 + ty, 15, 3, r.l);
  p.rect(x + 3 + tip, y - 5 + ty, 5, 2, r.d);
  p.rect(x - 5, y + 2, 12, 1, r.dd);
  for (const u of [-4, 0, 4]) p.px(x + u, y + 2, r.ll);
  return () => {
    if (!shut) {
      const e = q === 'hurt' ? 4 : 0;
      thin(p, [[4, 7 + e], [2, 2 + e]], b.dd);
      thin(p, [[6, 7 + e], [8, 2 + e]], b.dd);
      p.rect(1, 1 + e, 2, 2, WHITE); p.rect(8, 1 + e, 2, 2, WHITE);
      p.px(q === 'hurt' ? 2 : 1, 2 + e, K); p.px(q === 'hurt' ? 9 : 8, 2 + e, K);
      if (q === 'wind' || q === 'attack' || q === 'splash') p.rect(2, 11, 2, 2, K); else p.px(3, 12 + (e ? 3 : 0), K);
    }
    p.rect(x - 5 + tip, y - 6 + ty, 11, 1, hot);
    p.rect(x - 2 + tip, y - 6 + ty, 4, 1, hot2);
    if (q === 'wind') { p.rect(x - 3 + tip, y - 8, 9, 2, hot); p.rect(x - 1 + tip, y - 8, 4, 1, hot2); }
    if (q === 'splash') { for (const [u, v] of [[-4, 4], [0, 2], [4, 3]] as const) { p.rect(x + tip + u, v, 2, 2, hot); p.px(x + tip + u, v, hot2); } p.rect(x + tip - 3, y - 7, 8, 2, hot); }
    if (q === 'attack') { p.poly([x - 9, y - 6, x - 5, y - 7, x - 8, y + 2, x - 14, y + 11, x - 17, y + 11], hot); p.line(x - 7, y - 5, x - 13, y + 8, hot2); p.rect(0, 19, 6, 3, hot); p.rect(1, 19, 3, 1, hot2); }
    if (!cold) { p.line(x + 1, y + 4, x + 3, y + 7, hot); p.px(x - 3, y + 5, hot); } else { p.line(x - 2, y - 3, x + 1, y + 1, '#ffffff'); p.line(x + 1, y + 1, x - 1, y + 5, '#ffffff'); }
    if (q === 'walk') p.rect(24, 21, 6, 1, hot);
  };
}

// ----------------------------------------------------------- coal juggler
// Soot with a sheen: its floor is as dark as it is.
const SOOT = tone('#6a6078');
const MITT = tone('#e0d4b4');
const ember = (p: Pix, x: number, y: number): void => { p.rect(x - 1, y - 1, 4, 4, '#e4572e'); p.rect(x, y - 1, 2, 2, '#ffd08a'); p.px(x + 2, y + 2, '#8f2f22'); };
function juggler(p: Pix, q: string): () => void {
  const hurt = q === 'hurt';
  const sulk = q === 'sulk';
  const pick = q === 'pick';
  const hop = q === 'oneleg' || q === 'walk' ? 1 : 0;
  const cy = sulk ? 17 : pick ? 15 : hurt ? 15 : q === 'wind' ? 14 : 13 - hop;
  p.ball(10, cy, 6, 5.6, SOOT.b, SOOT.d, SOOT.l);
  p.ell(7.5, cy - 3.4, 2, 1.2, SOOT.ll);
  for (const [x, y] of [[4, -3], [6, -6], [11, -7], [15, -4], [17, 1], [3, 2]] as const) p.px(x, cy + y, SOOT.b);
  // A singed neckerchief: the one color it owns.
  p.rect(5, cy + 3, 11, 2, '#d8a03c'); p.rect(11, cy + 4, 5, 1, '#9a6a2c');
  const hands: Record<string, [number, number, number, number]> = {
    rest: [1, 9, 16, 11], walk: [1, 11, 16, 8], juggle: [1, 7, 16, 12], wind: [1, 4, 16, 4], throw: [0, 12, 15, 6], throw2: [2, 6, 17, 12],
    empty: [5, 16, 11, 16], empty2: [6, 15, 10, 17], grab: [0, 10, 3, 15], pick: [1, 19, 15, 19], oneleg: [0, 8, 17, 9], sulk: [3, 12, 13, 12], hurt: [0, 5, 17, 5],
  };
  const [lx, ly, rx, ry] = hands[q] ?? hands.rest!;
  return () => {
    const foot = 23;
    if (!sulk) {
      thin(p, [[8, cy + 5], [7, foot - 1]], SOOT.dd); p.rect(5, foot, 3, 1, K);
      if (q === 'oneleg') { thin(p, [[12, cy + 5], [15, cy + 6], [14, cy + 3]], SOOT.dd); } else { thin(p, [[12, cy + 5], [13, foot - 1 - hop]], SOOT.dd); p.rect(12, foot - hop, 3, 1, K); }
    } else { p.rect(3, foot, 5, 1, K); p.rect(12, foot, 5, 1, K); }
    for (const [x, y, s] of [[lx, ly, -1], [rx, ry, 1]] as const) {
      thin(p, [[10 + s * 5, cy], [x + 1, y + 2]], K);
      p.rect(x - 1, y - 1, 5, 6, K); p.rect(x - 2, y, 7, 4, K);
      p.rect(x, y, 3, 4, MITT.b); p.rect(x - 1, y + 1, 5, 2, MITT.b); p.rect(x, y, 2, 1, MITT.ll); p.px(x + 2, y + 3, MITT.d);
    }
    for (const x of [6, 11]) { p.rect(x, cy - 2, 3, 3, WHITE); if (!hurt && !sulk) p.px(x + 1, cy - (q === 'juggle' || q === 'wind' ? 2 : 1), K); }
    if (hurt) for (const x of [6, 11]) { p.line(x, cy - 2, x + 2, cy, K); p.line(x + 2, cy - 2, x, cy, K); }
    if (sulk) { p.rect(6, cy - 2, 3, 2, SOOT.d); p.rect(11, cy - 2, 3, 2, SOOT.d); p.rect(8, cy + 3, 4, 1, K); }
    p.px(6, cy - 4, K); p.px(7, cy - 4, K); p.px(12, cy - 4, K); p.px(13, cy - 4, K);
    if (!sulk) { if (q === 'wind' || q === 'empty' || q === 'empty2' || q === 'grab') p.rect(9, cy + 1, 2, 2, K); else p.rect(9, cy + 2, 3, 1, K); }
    if (q === 'empty2' || q === 'grab') for (const [x, y] of [[8, 13], [13, 14], [3, 9]] as const) p.px(x, y, '#ffd08a');
  };
}

export const FOES: FoePainter[] = [
  { id: 'ember_crawler', w: 32, h: 16, shadow: 11, poses: ['rest', 'walk', 'lit', 'lit2', 'run', 'run2', 'wind', 'wind2', 'blow', 'cold', 'cold2', 'hurt', 'front', 'front_walk', 'front_wind', 'front_attack', 'back', 'back_walk', 'back_wind', 'back_attack'], paint: newt },
  { id: 'crucible_snail', w: 30, h: 22, shadow: 9, poses: ['rest', 'walk', 'wind', 'attack', 'splash', 'shut', 'cold', 'hurt'], paint: snail },
  { id: 'cinder_imp', w: 20, h: 24, shadow: 5, noShadow: ['coal', 'coal2'], poses: ['rest', 'walk', 'juggle', 'wind', 'throw', 'throw2', 'empty', 'empty2', 'grab', 'pick', 'oneleg', 'sulk', 'hurt', 'coal', 'coal2'], paint: (p, q) => {
    if (q.startsWith('coal')) { if (q === 'coal2') { p.rect(8, 18, 4, 4, '#6d6670'); p.px(9, 18, '#9a929c'); } else ember(p, 9, 19); return; }
    return juggler(p, q);
  } },
];
export const THINGS: ThingPainter[] = [
  { id: 'glow_coal', w: 8, h: 8, frames: 2, paint: (p, f) => { ember(p, 3, 3); return () => { if (f) p.px(4, 0, '#ffd08a'); else p.px(2, 1, '#ffd08a'); }; } },
  { id: 'ember_trail', w: 10, h: 9, frames: 2, rim: false, paint: (p, f) => { p.poly([1, 8, 2 + f, 4, 5 - f, 1 + f, 6, 4, 9 - f, 5, 8, 8], '#d8503c'); p.poly([3, 8, 4, 5, 5 + f, 3, 7, 8], '#f1a64e'); p.rect(4, 7, 2, 2, GLOW2); } },
  { id: 'hot_iron', w: 26, h: 16, frames: 2, rim: false, paint: (p, f) => { p.ell(13, 8, 11, 5.6, '#3a2a30'); p.ell(12, 7.4, 9.4, 4.4, '#6e5660'); p.ell(10, 6.4, 5, 2, '#8a707a'); p.ell(22, 12, 2.4, 1.6, '#6e5660'); for (const [x, y] of [[8, 9], [9, 9], [15, 7], [16, 8], [12, 10]] as const) p.px(x + f, y, '#a8483a'); } },
  { id: 'iron_drop', w: 14, h: 10, frames: 2, rim: false, paint: (p, f) => { p.ell(7, 5, 6, 3.6, '#8f3a22'); p.ell(7, 5, 4.8, 2.6, '#f1783a'); p.ell(6 + f, 4.6, 2.4, 1.3, GLOW2); } },
  { id: 'newt_crust', w: 22, h: 9, frames: 1, paint: (p) => { p.poly([1, 7, 4, 3, 9, 4, 10, 8], CRUST.b); p.poly([11, 7, 14, 2, 19, 5, 20, 8], CRUST.d); return () => { p.px(8, 6, GLOW); p.px(13, 6, GLOW); }; } },
  { id: 'pot', w: 17, h: 12, frames: 1, paint: (p) => { const r = tone('#7a6470'); p.ell(10, 6, 6, 5, r.b); p.rect(1, 1, 3, 10, r.l); p.rect(4, 3, 2, 6, r.d); return () => { p.rect(1, 9, 5, 2, '#f1783a'); p.px(2, 10, GLOW2); }; } },
  { id: 'mittens', w: 18, h: 8, frames: 1, paint: (p) => { for (const x of [2, 11]) { p.rect(x, 2, 4, 5, MITT.b); p.rect(x - 1, 3, 5, 3, MITT.b); p.px(x, 2, MITT.ll); } } },
];
