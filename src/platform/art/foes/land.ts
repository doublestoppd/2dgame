// Creatures of the open country, painted for the places they live in.
import { K, type Pix } from '../draw';
import { GOLD, tone, WHITE, type FoePainter } from './kit';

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

export const FOES: FoePainter[] = [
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
