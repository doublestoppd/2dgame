// Creatures of the mountains.
import { K, type Pix } from '../draw';
import { GOLD, moved, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

const FLEECE = tone('#d8d0be');
const HORN = tone('#a07a4e');
const FACE = tone('#5a5260');
const DARK = '#3a2a2a';
const DUST = '#cfc0a0';
const NOSE = '#e8c8b8';
/** A ringed curl with a dark hollow and a tip that points forward. */
function horn(p: Pix, x: number, y: number, s: number): void {
  p.ell(x, y, 5.6, 5.6, DARK);
  p.ell(x, y, 4.8, 4.8, HORN.b);
  for (let i = 0; i < 11; i++) {
    const a = i * 0.57;
    for (const r of [2.6, 3.4, 4.2]) if (i % 2) p.px(x + Math.cos(a) * r, y + Math.sin(a) * r, HORN.d);
  }
  p.px(x - 3, y - 3, HORN.ll);
  p.px(x - 1, y - 4, HORN.ll);
  p.ell(x, y, 2, 2, DARK);
  p.rect(x - 1, y - 1, 2, 2, HORN.d);
  p.poly([x - 5.6 * s, y + 1, x - 8 * s, y - 1, x - 5 * s, y + 5], HORN.l);
}
const curls = (p: Pix, at: readonly (readonly [number, number])[]): void => { for (const [x, y] of at) { p.px(x, y, FLEECE.d); p.px(x + 1, y, FLEECE.d); p.px(x + 1, y - 1, WHITE); } };
function stars(p: Pix, at: readonly (readonly [number, number])[]): void {
  for (const [x, y] of at) { p.px(x, y, GOLD); p.px(x + 1, y, WHITE); p.px(x, y + 1, GOLD); }
}
/** Seen from in front: `low` = how far the head is down. */
function ramFront(p: Pix, low: number, step: number): () => void {
  p.rect(9, 20 - Math.max(0, step), 3, 5, FACE.b);
  p.rect(18, 20 - Math.max(0, -step), 3, 5, FACE.b);
  p.ball(15, 14, 8.4, 7.4, FLEECE.b, FLEECE.d, WHITE);
  curls(p, [[9, 10], [19, 9], [14, 8], [20, 15], [8, 15]]);
  const y = low;
  p.poly([11, 7 + y, 19, 7 + y, 18, 16 + y, 17, 20 + Math.min(4, y), 13, 20 + Math.min(4, y), 12, 16 + y], FACE.l);
  p.rect(12, 5 + y, 6, 3, FLEECE.b);
  p.rect(13, 17 + Math.min(5, y), 4, 3, NOSE);
  horn(p, 6, 11 + y, 1);
  horn(p, 24, 11 + y, -1);
  return () => {
    p.rect(12, 11 + y, 2, 1, GOLD);
    p.rect(16, 11 + y, 2, 1, GOLD);
    p.px(13, 11 + y, K);
    p.px(16, 11 + y, K);
    if (y < 5) { p.px(14, 18 + y, K); p.px(15, 18 + y, K); }
  };
}
/** Seen from behind: fleece, the short tail, the horns to both sides. */
function ramBack(p: Pix, low: number, step: number): void {
  horn(p, 7, 9 + low, 1);
  horn(p, 23, 9 + low, -1);
  p.rect(12, 5 + low, 6, 4, FLEECE.d);
  p.rect(9, 19 - Math.max(0, step), 3, 6, FACE.d);
  p.rect(18, 19 - Math.max(0, -step), 3, 6, FACE.d);
  p.ball(15, 14, 8.2, 7.2, FLEECE.b, FLEECE.d, WHITE);
  curls(p, [[10, 10], [18, 9], [14, 12], [20, 14], [9, 15], [16, 18]]);
  p.poly([14, 12, 17, 12, 17, 17, 14, 17], FLEECE.l);
  p.rect(14, 17, 3, 1, FLEECE.d);
}

// ----------------------------------------------------------- wayside cairn
const ROCK = tone('#99958b');
const PALE = tone('#b3aa98');
const MOSS = '#6f8a4a';
function stone(p: Pix, x: number, y: number, rx: number, ry: number, t: typeof ROCK, cracks = true): void {
  p.ball(x, y, rx, ry, t.b, t.d, t.l);
  if (cracks) { p.px(x + rx * 0.4, y - ry * 0.2, t.dd); p.px(x + rx * 0.5, y + ry * 0.1, t.dd); p.px(x - rx * 0.5, y + ry * 0.4, t.d); }
}
const bird = (p: Pix, x: number, y: number, asleep: boolean): void => { p.rect(x, y, 4, 2, '#c8743e'); p.rect(x + 1, y - 1, 2, 1, '#c8743e'); p.px(x + 4, y, '#8a4a2a'); p.px(x + 1, y + 1, '#f0dcb0'); p.px(x, y - (asleep ? 0 : 1), '#e8b060'); };
/** Three stones on each other; `a`, `b`, `c` = how far each hangs above its place. */
function cairn(p: Pix, q: string): void | (() => void) {
  if (q === 'heap' || q === 'heap2') {
    const n = q === 'heap2' ? 1 : 0;
    stone(p, 11, 22, 7, 4.4, ROCK);
    stone(p, 4.4, 23.4 - n, 3.6, 3, PALE);
    stone(p, 19, 23.4, 3, 2.4, PALE);
    p.rect(8, 18, 3, 1, MOSS);
    return () => { p.rect(2, 23 - n, 1, 1, K); p.rect(5, 23 - n, 1, 1, K); };
  }
  if (q.startsWith('roll')) {
    const n = Number(q[4]);
    stone(p, 6, 21 - (n === 0 ? 2 : 0), 5, 4.6, ROCK);
    stone(p, 13, 18 - (n === 1 ? 2 : 0), 4.4, 4, PALE);
    stone(p, 19, 22 - (n === 2 ? 2 : 0), 2.8, 2.6, PALE);
    p.px(6 + n, 17 + n, MOSS);
    return () => { p.rect(0, 25, 3, 1, DUST); p.rect(20, 25, 2, 1, DUST); };
  }
  const two = q.startsWith('two');
  const hang = q === 'wind' ? [2, 4, 6] : q === 'wind2' ? [3, 6, 8] : q === 'walk' ? [2, 3, 3] : q === 'slam' ? [0, 1, 4] : q === 'lift' ? [0, 0, 4] : q === 'lift2' ? [0, 0, 7] : [0, 0, 0];
  const squash = q === 'slam2' || q === 'hurt' ? 1 : 0;
  const lean = q === 'two_wind' ? -3 : 0;
  stone(p, 11, 22 - hang[0]! + squash * 0.4, 8.4, 4.6 - squash * 0.4, ROCK);
  p.rect(4, 19 - hang[0]!, 3, 1, MOSS);
  p.px(3, 20 - hang[0]!, MOSS);
  p.px(16, 20 - hang[0]!, MOSS);
  const my = 15 - hang[1]! + squash * 2;
  stone(p, 10.4 + lean, my, 6, 4, PALE);
  if (!two) {
    const ty = 9 - hang[2]! + squash * 3;
    stone(p, 11.6, ty, 4, 2.8, ROCK, false);
    p.px(13, ty - 4, MOSS);
    p.px(14, ty - 4, '#8fa85a');
    if (q === 'hidden' || q === 'snore') bird(p, 8, 5, q === 'hidden');
  }
  return () => {
    const x = 7 + lean;
    if (q === 'hidden' || q === 'snore') { p.rect(x, my, 2, 1, PALE.dd); p.rect(x + 5, my, 2, 1, PALE.dd); if (q === 'snore') { p.px(3, 12, DUST); p.px(1, 10, DUST); p.px(2, 8, DUST); } return; }
    if (q === 'hurt' || q === 'slam2') { p.rect(x, my, 2, 1, K); p.rect(x + 5, my, 2, 1, K); } else for (const u of [x, x + 5]) { p.rect(u, my - 1, 2, 2, K); p.px(u, my - 1, GOLD); }
    if (q === 'slam' || q === 'slam2') for (const [u, v] of [[0, 23], [1, 20], [20, 23], [21, 20]] as const) p.px(u, v, DUST);
  };
}

// ----------------------------------------------------------- stone dropper
const PLUME = tone('#5a4a4e');
const SKIN = tone('#d8a08c');
const RUFF = tone('#efe8dc');
const CRAG = tone('#8f8c86');
const crag = (p: Pix, x: number, y: number, r = 4): void => { p.ball(x, y, r, r * 0.86, CRAG.b, CRAG.d, CRAG.l); p.px(x + 1, y - 1, CRAG.dd); p.px(x + 2, y, CRAG.dd); };
function vulture(p: Pix, q: string): () => void {
  if (q === 'stoop' || q === 'stoop2' || q === 'stuck') {
    // Folded, head first; or already in the ground by its beak.
    const y = q === 'stuck' ? 6 : 3;
    const o = q === 'stoop2' ? 1 : 0;
    p.poly([17, y + 12, 11 - o, y + 3, 9 - o, y - 3, 14, y, 17, y + 2], PLUME.b);
    p.poly([17, y + 12, 23 + o, y + 3, 25 + o, y - 3, 20, y, 17, y + 2], PLUME.d);
    p.ball(17, y + 5, 4, 5.4, PLUME.b, PLUME.dd, PLUME.l);
    p.ball(17, y + 10, 3.4, 1.8, RUFF.b, RUFF.d, WHITE);
    p.ball(17, y + 12.6, 2.4, 2, SKIN.b, SKIN.d, SKIN.l);
    p.poly([15.6, y + 14, 18.4, y + 14, 17, y + 18], '#4a3a34');
    return () => {
      if (q === 'stuck') { p.px(15, y + 12, K); p.px(18, y + 12, K); for (const [u, v] of [[11, 21], [14, 20], [21, 21], [23, 20]] as const) p.rect(u, v, 2, 1, DUST); for (const u of [12, 21]) { p.px(u, 2, SKIN.d); p.px(u, 1, SKIN.d); p.px(u + 1, 0, SKIN.d); } } else { p.px(15, y + 12, GOLD); p.px(18, y + 12, GOLD); }
    };
  }
  const tips = { rest: 0, walk: 6, carry: 0, carry2: 6, wind: -3, wind2: -2, drop: -4, pick: 9, hurt: 8 }[q] ?? 0;
  const ground = q === 'pick';
  const y = ground ? 11 : 7;
  for (const s of [-1, 1]) {
    const X = (n: number): number => 17 + s * n;
    const c = s < 0 ? PLUME.b : PLUME.d;
    p.poly([X(1), y - 2, X(8), y - 5 + tips * 0.4, X(13), y - 4 + tips * 0.8, X(13), y + 1 + tips * 0.8, X(8), y + 3 + tips * 0.3, X(2), y + 4], c);
    // Four fingers at the end of each wing.
    for (let i = 0; i < 4; i++) p.poly([X(11 - i), y - 4 + i * 1.6 + tips * 0.8, X(16.6 - i * 0.8), y - 5 + i * 2.6 + tips, X(11 - i), y - 2 + i * 1.6 + tips * 0.8], i % 2 ? c : s < 0 ? PLUME.l : PLUME.b);
    p.line(X(3), y - 2, X(9), y - 4 + tips * 0.4, s < 0 ? PLUME.ll : PLUME.l);
  }
  p.ball(17, y + 3, 3.8, 5, PLUME.b, PLUME.dd, PLUME.l);
  p.ball(17, y - 1, 3.6, 2, RUFF.b, RUFF.d, WHITE);
  p.ball(17, y - 3.4, 2.4, 2.2, SKIN.b, SKIN.d, SKIN.l);
  p.poly([15.6, y - 3, 18, y - 3, 16.4, y + 1], '#4a3a34');
  const has = q.startsWith('carry') || q.startsWith('wind') || ground;
  if (has) crag(p, 17, ground ? 18.4 : y + 11 + (q === 'wind2' ? 0.6 : 0));
  return () => {
    for (const u of [15, 18]) p.px(u, y - 4, q === 'hurt' ? K : GOLD);
    for (const u of [15, 19]) { p.px(u, y + 8, '#d8a08c'); if (has) p.px(u, y + 9, '#d8a08c'); }
    if (q.startsWith('wind')) { p.px(14, y - 6, K); p.px(20, y - 6, K); p.px(12, y + 11, WHITE); p.px(22, y + 11, WHITE); }
  };
}

export const FOES: FoePainter[] = [
  { id: 'stone_golem', w: 22, h: 33, shadow: 9, poses: ['rest', 'walk', 'hidden', 'snore', 'wind', 'wind2', 'slam', 'slam2', 'lift', 'lift2', 'two', 'two_walk', 'two_wind', 'heap', 'heap2', 'roll0', 'roll1', 'roll2', 'hurt'], paint: (p, q) => cairn(moved(p, 0, 6), q) },
  { id: 'stone_dropper', w: 34, h: 23, shadow: 0, poses: ['rest', 'walk', 'carry', 'carry2', 'wind', 'wind2', 'drop', 'stoop', 'stoop2', 'stuck', 'pick', 'hurt'], paint: vulture },
  {
    id: 'ledge_ram', w: 30, h: 26, shadow: 10,
    poses: ['rest', 'walk', 'graze', 'wind', 'wind2', 'attack', 'attack2', 'hook', 'hook2', 'stunned', 'teeter', 'teeter2', 'hurt', 'front', 'front_walk', 'front_wind', 'front_attack', 'front_attack2', 'front_stunned', 'back', 'back_walk', 'back_wind', 'back_attack', 'back_attack2', 'back_stunned'],
    paint(p, q) {
      if (q.startsWith('front')) {
        const post = ramFront(p, q === 'front_wind' ? 4 : q === 'front_stunned' ? 5 : q.startsWith('front_attack') ? 6 : 0, q === 'front_attack2' ? -2 : q === 'front_walk' || q === 'front_attack' ? 2 : 0);
        return () => { post(); if (q === 'front_wind') { p.rect(4, 24, 3, 1, DUST); p.rect(23, 24, 3, 1, DUST); p.px(12, 24, WHITE); p.px(18, 24, WHITE); } if (q === 'front_stunned') { p.rect(12, 16, 2, 1, K); p.rect(16, 16, 2, 1, K); stars(p, [[8, 2], [14, 0], [20, 3]]); } if (q.startsWith('front_attack')) { p.rect(2, 3, 2, 1, DUST); p.rect(26, 2, 2, 1, DUST); } };
      }
      if (q.startsWith('back')) {
        ramBack(p, q === 'back_wind' ? 3 : q === 'back_stunned' ? 5 : q.startsWith('back_attack') ? -1 : 0, q === 'back_attack2' ? -2 : q === 'back_walk' || q === 'back_attack' ? 2 : 0);
        return () => { if (q === 'back_stunned') stars(p, [[8, 2], [14, 0], [20, 3]]); if (q === 'back_wind') { p.rect(5, 24, 3, 1, DUST); p.rect(22, 24, 3, 1, DUST); } if (q.startsWith('back_attack')) for (const [x, y] of [[6, 24], [13, 25], [22, 24]] as const) p.rect(x, y, 2, 1, DUST); };
      }
      const walk = q === 'walk' ? 2 : 0;
      const run = q === 'attack' ? 3 : q === 'attack2' ? -2 : 0;
      const tip = q === 'teeter' ? 2 : q === 'teeter2' ? -1 : 0;
      const low = q === 'graze' ? 7 : q.startsWith('wind') ? 5 : q === 'attack' ? 4 : q === 'attack2' ? 5 : q === 'stunned' ? 6 : q === 'hook' ? 3 : q === 'hook2' ? -2 : q === 'hurt' ? 2 : tip;
      const side = q === 'hook' ? 2 : q === 'hook2' ? -1 : 0;
      for (const [x, s] of [[12, -walk - run], [16, walk - run], [22, -walk + run], [25, walk + run]] as const) {
        // (Teetering: the front hooves have slid over the edge. Scraping: one foreleg is lifted.)
        const lift = q === 'wind2' && x === 12 ? 3 : tip !== 0 && x < 17 ? 1 - tip : 0;
        const out = tip !== 0 && x < 17 ? -3 : q === 'wind2' && x === 12 ? -2 : 0;
        p.poly([x, 17, x + 3, 17, x + 2 + s + out, 25 - lift, x + s + out, 25 - lift], x === 16 || x === 25 ? FACE.d : FACE.b);
      }
      p.ball(20, 13 - (tip > 0 ? 1 : 0), 8.6, 6.4, FLEECE.b, FLEECE.d, WHITE);
      curls(p, [[16, 10], [19, 8], [23, 11], [18, 14], [25, 14], [21, 17]]);
      p.poly([27, 9 - (tip ? 3 : 0), 29, 8 - (tip ? 4 : 0), 29, 12, 27, 13], FLEECE.d);
      const y = 9 + low;
      const x = side;
      p.poly([14, y - 4, 7 + x, y - 4, 2 + x, y, 1 + x, y + 3, 3 + x, y + 4.5, 9 + x, y + 4, 14, y + 5], FACE.l);
      p.poly([4 + x, y + 1, 1 + x, y + 1, 1 + x, y + 4, 5 + x, y + 4], NOSE);
      p.rect(7 + x, y - 5, 6, 2, FLEECE.b);
      horn(p, 11.5 + x, y + 0.5, 1);
      p.poly([4 + x, y + 4, 7 + x, y + 4, 5 + x, y + 7], FLEECE.b);
      return () => {
        const out = q === 'stunned' || q === 'hurt';
        p.px(4 + x, y - 1, out ? K : GOLD);
        p.px(5 + x, y - 1, K);
        p.px(1 + x, y + 2, K);
        if (tip) { p.rect(3 + x, y - 2, 3, 2, WHITE); p.px(4 + x, y - 1, K); p.rect(6, 25, 2, 1, DUST); p.px(3 + tip, 23, DUST); }
        if (q === 'stunned') { p.px(3, y - 2, K); p.px(5, y, K); stars(p, [[4, 3], [9, 1], [14, 4]]); }
        if (q.startsWith('wind')) { p.px(0, y + 5, WHITE); p.px(0, y + 3, WHITE); p.rect(q === 'wind2' ? 16 : 18, 24, q === 'wind2' ? 4 : 2, 1, DUST); p.rect(28, 24, 2, 1, DUST); }
        if (q.startsWith('attack')) for (const [dx, dy] of [[27, 23], [28, 20], [24, 24]] as const) p.rect(dx, dy, 2, 1, DUST);
        if (q === 'hook2') { p.px(2, 1, WHITE); p.px(4, 0, WHITE); p.px(1, 3, WHITE); }
        if (q === 'graze') { p.rect(1, 24, 1, 1, '#6f9a4a'); p.px(3, 23, '#8db45c'); }
      };
    },
  },
];
export const THINGS: ThingPainter[] = [
  { id: 'cairn_top', w: 11, h: 9, frames: 1, paint: (p) => { stone(p, 5.5, 4.8, 4, 2.8, ROCK, false); p.px(7, 1, MOSS); } },
  { id: 'cairn_bird', w: 9, h: 7, frames: 2, paint: (p, f) => { bird(p, 2, 3, false); p.poly(f ? [3, 3, 1, 0, 6, 3] : [3, 4, 2, 6, 6, 4], '#a85a34'); } },
  { id: 'wool', w: 24, h: 11, frames: 1, paint: (p) => { p.ball(6, 7, 4.6, 3, FLEECE.b, FLEECE.d, WHITE); p.ball(11, 8, 4, 2.4, FLEECE.b, FLEECE.d, WHITE); p.px(5, 5, FLEECE.d); p.px(8, 7, FLEECE.d); horn(p, 18, 6, 1); } },
  { id: 'crag', w: 11, h: 10, frames: 1, paint: (p) => crag(p, 5.5, 5) },
  { id: 'plume', w: 14, h: 7, frames: 2, paint: (p, f) => { p.poly(f ? [1, 5, 4, 1, 7, 2, 4, 5] : [0, 3, 4, 1, 7, 3, 3, 5], PLUME.b); p.poly(f ? [8, 6, 12, 3, 13, 4, 10, 6] : [8, 4, 11, 2, 13, 5, 10, 6], PLUME.l); } },
];
