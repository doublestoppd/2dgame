// Creatures of the Great Lake and the rivers.
import { K, type Pix } from '../draw';
import { daze, GOLD, overturned, thin, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

const FOAM = '#b8e0dc';
// --------------------------------------------------------------- reed pike
const PIKE = tone('#5f8a5e');
const BELLY = '#e6dca8';
const FIN = '#c8743e';
function pike(p: Pix, q: string): () => void {
  if (q === 'minnow') {
    // What it is after: a finger of silver, tail up.
    p.poly([13, 16, 16, 14, 20, 16, 16, 18], '#d8e6ea');
    p.poly([19, 16, 22, 13, 22, 19], '#8fb2c0');
    return () => { p.px(14, 15, K); p.px(12, 19, WHITE); p.px(21, 19, FOAM); };
  }
  if (q === 'hidden' || q === 'hidden2') {
    const o = q === 'hidden2' ? 1 : 0;
    p.poly([17, 14, 22, 6 + o, 24, 14], PIKE.d);
    p.poly([18, 14, 21, 8 + o, 22, 14], PIKE.b);
    return () => { p.rect(11 + o, 14, 18 - o * 2, 1, WHITE); p.rect(8 - o, 15, 6, 1, FOAM); p.rect(25 + o, 15, 7, 1, FOAM); };
  }
  const land = q === 'beached' || q === 'beached2';
  const open = q === 'attack' || q === 'leap';
  const up = q === 'walk' ? 1 : 0;
  const y = q === 'attack' ? 7 : q === 'leap' ? 9 : land ? 13 : 8;
  const bend = q === 'wind' ? 3 : q === 'wind2' ? 4 : q === 'beached2' ? -3 : q === 'leap' ? -4 : q === 'hurt' ? 2 : 0;
  for (let x = 8; x < 29; x++) {
    const t = (x - 8) / 21;
    const r = 3.6 - t * t * 2.4;
    const cy = y + Math.round(Math.sin(t * 3 + 0.6) * (bend || 0.6)) + (up && x > 22 ? 1 : 0);
    for (let j = -Math.round(r); j <= Math.round(r); j++) p.px(x, cy + j, j < -r * 0.45 ? PIKE.d : j > r * 0.35 ? BELLY : PIKE.b);
    if (x % 4 === 1 && x < 26) { p.px(x, cy - 1, PIKE.ll); p.px(x + 1, cy, PIKE.l); }
  }
  const ty = y + (bend > 0 ? 2 : bend < 0 ? -1 : 1) + up;
  p.poly([28, ty, 33, ty - 5, 32, ty, 33, ty + 5], PIKE.d);
  p.poly([21, y - 1, 24, y - 6, 27, y - 1], FIN);
  p.poly([15, y + 3, 18, y + 7, 19, y + 3], FIN);
  if (open) {
    p.poly([9, y - 3, 1, y - 5, 0, y - 3, 9, y + 1], PIKE.b);
    p.poly([9, y + 3, 2, y + 6, 1, y + 4, 9, y], BELLY);
    p.poly([9, y - 1, 3, y - 2, 4, y + 3, 9, y + 2], '#8f3440');
  } else {
    p.poly([10, y - 3, 1, y, 1, y + 2, 10, y + 4], PIKE.b);
    p.rect(3, y + 1, 7, 1, PIKE.dd);
    p.poly([9, y + 2, 2, y + 2, 9, y + 4], BELLY);
  }
  return () => {
    if (q === 'hurt') daze(p, 7, y - 2); else { p.rect(8, y - 2, 2, 2, GOLD); p.px(8, y - 1, K); }
    if (land) { p.px(4, 3, FOAM); p.px(12, 5, FOAM); if (q === 'beached2') { p.px(28, 4, FOAM); p.px(2, 6, FOAM); } p.rect(3, y + 1, 2, 2, K); }
    if (open) for (const x of [2, 4, 6]) { p.px(x, y - 2, WHITE); p.px(x + 1, y + 3, WHITE); }
    // Bent like a bow, the water stands up before its head.
    if (q === 'wind' || q === 'wind2') { p.px(3, y - 3, WHITE); p.px(1, y - 2, WHITE); p.px(30, y - 4, WHITE); if (q === 'wind2') { p.px(0, y - 4, WHITE); p.px(32, y - 6, WHITE); } }
  };
}

// ------------------------------------------------------------- net skimmer
const SLATE = tone('#5a7a92');
const THREAD = '#e8e2c8';
const CORK = '#c98a4a';
function skimmer(p: Pix, q: string): () => void {
  const y = q === 'wind' ? 12 : q === 'wind2' ? 13 : q === 'empty' ? 14 : q === 'empty2' ? 15 : q === 'hop' ? 10 : q === 'hurt' ? 15 : q === 'walk' ? 12 : 13;
  p.ball(19, y + 1, 4.6, 3, SLATE.b, SLATE.d, SLATE.ll);
  p.ball(14, y, 3.2, 3, SLATE.b, SLATE.d, SLATE.l);
  p.rect(12, y + 2, 4, 1, THREAD);
  const w = q === 'walk' ? 2 : 0;
  const pull = q.startsWith('empty');
  const legs: (readonly [number, number])[][] = pull
    ? [[[13, y], [8, y - 4], [9, 19]], [[20, y], [25, y - 4], [24, 19]], [[15, y], [12, y - 5], [13, 19]], [[18, y], [21, y - 5], [20, 19]]]
    : [[[13, y], [7 - w, y - 6], [1 + w, 18]], [[20, y], [26 + w, y - 6], [32 - w, 18]], [[14, y], [9 + w, y - 4], [7 + w, 19]], [[19, y], [24 - w, y - 4], [26 - w, 19]]];
  if (q === 'tip') { legs[0] = [[13, y], [6, y - 8], [2, y - 2]]; legs[1] = [[20, y], [27, y - 8], [31, y - 2]]; }
  return () => {
    for (const l of legs) { thin(p, l, SLATE.dd); thin(p, l.map(([a, b]) => [a, b + 1] as const), SLATE.l); }
    // Each foot stands in its own ring of light.
    if (q !== 'hop' && q !== 'tip') for (const l of legs) { const [a, b] = l[2]!; p.rect(a - 1, b + 1, 4, 1, WHITE); p.px(a - 2, b, FOAM); p.px(a + 2, b, FOAM); }
    if (q === 'hurt') { p.rect(11, y, 2, 1, K); p.rect(14, y, 2, 1, K); } else for (const x of [11, 14]) { p.rect(x, y - 1, 2, 2, GOLD); p.px(x, y, K); }
    if (q === 'wind' || q === 'wind2') {
      // The net, held up between the forelegs.
      const u = q === 'wind2' ? 0 : 1;
      for (let i = 0; i < 17; i++) for (let j = 0; j < 7; j++) if ((i + j) % 4 === 0 || (i - j + 8) % 4 === 0 || j === 0 || j === 6) p.px(9 + i, u + j, j === 0 || j === 6 ? '#b8b090' : THREAD);
      p.rect(7, u, 2, 2, CORK); p.rect(26, u, 2, 2, CORK); p.px(7, u, '#f0c080'); p.px(26, u, '#f0c080');
      thin(p, [[8, u + 2], [12, y - 1]], SLATE.dd, true); thin(p, [[26, u + 2], [21, y - 1]], SLATE.dd, true);
    } else if (!pull && q !== 'throw' && q !== 'hurt' && q !== 'tip') {
      // Folded below its chin.
      for (const [a, b] of [[10, 3], [12, 4], [14, 3], [11, 5], [13, 5]] as const) p.px(a, y + b - 1, THREAD);
      p.px(9, y + 2, CORK); p.px(15, y + 3, CORK);
    }
  };
}
function net(p: Pix, x: number, y: number, r: number): void {
  for (let v = -r; v <= r; v++) for (let u = -r * 1.5; u <= r * 1.5; u++) {
    const d = Math.hypot(u / 1.5, v);
    if (d > r) continue;
    if (d > r - 1 || (Math.round(u + v) + 64) % 5 === 0 || (Math.round(u - v) + 64) % 5 === 0) p.px(x + u, y + v, d > r - 1 ? '#b8b090' : THREAD);
  }
  for (const [u, v] of [[-1.4, 0], [1.4, 0], [0, -1], [0, 1]] as const) p.rect(x + u * r - 1, y + v * r - 1, 2, 2, CORK);
}

export const FOES: FoePainter[] = [
  { id: 'snapper', w: 34, h: 20, shadow: 0, poses: ['rest', 'walk', 'hidden', 'hidden2', 'wind', 'wind2', 'attack', 'leap', 'beached', 'beached2', 'hurt', 'minnow'], paint: pike },
  { id: 'net_skimmer', w: 34, h: 22, shadow: 0, poses: ['rest', 'walk', 'wind', 'wind2', 'throw', 'empty', 'empty2', 'hop', 'tip', 'hurt'], paint: skimmer },
];
export const THINGS: ThingPainter[] = [
  { id: 'pike_belly', w: 34, h: 20, frames: 4, paint: (p, f) => {
    const q = overturned(p, 3 + f * 2, 16);
    pike(q, 'rest');
    return () => { p.rect(8, 11 + f * 2, 3, 1, f > 2 ? BELLY : K); p.rect(4 + f, 17, 26 - f * 2, 1, WHITE); p.rect(1 + f * 2, 18, 9, 1, FOAM); p.rect(22, 18, 9 - f * 2, 1, FOAM); };
  } },
  { id: 'net_sinks', w: 36, h: 24, frames: 4, rim: false, paint: (p, f) => { net(p, 18, 12 + f, 9 - f * 2); p.map((_x, y, c) => (c && (y + f) % 4 < f ? null : undefined)); for (const [x, y] of [[8, 9], [27, 14]] as const) { p.rect(x + f, y, 2, 2, CORK); p.px(x + f, y, '#f0c080'); } } },
  { id: 'cast_net', w: 36, h: 24, frames: 1, rim: false, paint: (p) => net(p, 18, 12, 11) },
];
