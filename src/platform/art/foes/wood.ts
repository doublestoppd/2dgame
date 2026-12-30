// Creatures of the Elderwood: each of them looks like a piece of the wood until it moves.
import { hash, K, type Pix } from '../draw';
import { daze, GOLD, mirror, thin, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

// --------------------------------------------------------------- bark moth
const BARK = tone('#7a6652');
const EYESPOT = '#f0e2b8';
function moth(p: Pix, q: string): () => void {
  if (q === 'sleep' || q === 'sleep2') {
    // Shut: a flake of bark, hung on the trunk by its tip.
    const o = q === 'sleep2' ? 1 : 0;
    p.poly([14, 3, 21 + o, 15, 20 + o, 19, 17, 16, 14, 19, 11, 16, 8 - o, 19, 7 - o, 15], BARK.b);
    p.poly([14, 3, 21 + o, 15, 20 + o, 19, 17, 16, 15, 18], BARK.d);
    p.line(12, 7, 9 - o, 14, BARK.l);
    p.rect(14, 5, 1, 12, BARK.dd);
    for (const [x, y] of [[11, 13], [17, 12], [18, 15], [10, 16]] as const) p.px(x, y, BARK.dd);
    p.ell(14, 5, 2, 2, BARK.l);
    return () => { p.px(13, 5, K); p.px(15, 5, K); };
  }
  // lift: how high the tips are; the lower wings hang.
  const lift = { rest: 0, walk: 6, wind: -4, wind2: -4, swoop: 2, swoop2: 5, dizzy: 9, hurt: 8 }[q] ?? 0;
  const spread = q === 'swoop' || q === 'swoop2' ? -3 : q.startsWith('wind') ? 1 : 0;
  const cy = q === 'dizzy' ? 12 : 9;
  for (const s of [-1, 1]) {
    const X = (n: number): number => 14 + s * n;
    p.poly([X(1), cy - 3, X(10), cy - 6 + lift, X(13 + spread), cy - 3 + lift, X(12 + spread), cy + 3 + lift * 0.7, X(9), cy + 2 + lift * 0.5, X(7), cy + 5 + lift * 0.4, X(1), cy + 3], s < 0 ? BARK.b : BARK.d);
    if (q !== 'dizzy' && q !== 'hurt') p.poly([X(1), cy, X(8), cy + 4 + lift * 0.3, X(8), cy + 9, X(6), cy + 7, X(4), cy + 9, X(1), cy + 5], s < 0 ? BARK.d : BARK.dd);
    p.line(X(2), cy - 3, X(9), cy - 5 + lift, s < 0 ? BARK.l : BARK.b);
    p.px(X(11), cy + 1 + lift * 0.7, BARK.dd);
    p.px(X(6), cy + 2 + lift * 0.4, BARK.dd);
  }
  p.ball(14, cy + 1, 2.6, 5.4, '#a8927a', '#6b5844', WHITE);
  p.ell(14, cy - 3, 2.4, 2, '#8f7a62');
  p.line(13, cy - 5, 10, cy - 8, BARK.dd);
  p.line(15, cy - 5, 18, cy - 8, BARK.dd);
  return () => {
    if (q.startsWith('wind')) {
      // The two great eyes stare.
      for (const s of [-1, 1]) {
        const x = Math.round(14 + s * 8.5);
        p.ell(x, cy - 3 + (q === 'wind2' ? -0.5 : 0), 3.2, 3.2, EYESPOT);
        p.ell(x, cy - 3, q === 'wind2' ? 2 : 1.5, q === 'wind2' ? 2 : 1.5, '#d98a3a');
        p.px(x - 1, cy - 4, K); p.px(x, cy - 4, K); p.px(x - 1, cy - 3, K); p.px(x, cy - 3, K);
      }
    } else if (q === 'rest' || q === 'walk') for (const s of [-1, 1]) { const x = Math.round(14 + s * 8 - (s > 0 ? 1 : 0)); p.rect(x, cy - 3 + lift * 0.6, 2, 2, EYESPOT); p.px(x, cy - 2 + lift * 0.6, '#d98a3a'); }
    if (q === 'dizzy' || q === 'hurt') { p.px(12, cy - 3, K); p.px(15, cy - 3, K); if (q === 'dizzy') { p.px(8, 3, GOLD); p.px(14, 1, GOLD); p.px(19, 3, GOLD); } } else { p.px(12, cy - 3, GOLD); p.px(15, cy - 3, GOLD); }
  };
}

// ------------------------------------------------------------- bramble hog
const THORN = tone('#6a4a38');
const NOSE = tone('#e79a92');
/** Thorns, bent backwards, over the round of a back. */
function bristles(p: Pix, cx: number, cy: number, rx: number, ry: number, from: number, to: number, long: number, bend: number): void {
  for (let i = 0; i <= 10; i++) {
    const a = from + ((to - from) * i) / 10;
    const [u, v] = [Math.cos(a), Math.sin(a)];
    const [x, y] = [cx + u * (rx - 0.5), cy + v * (ry - 0.5)];
    const n = long + (i % 2);
    thin(p, [[Math.round(x), Math.round(y)], [Math.round(x + u * n + bend), Math.round(y + v * n * 0.9)]], i % 2 ? THORN.l : THORN.d);
  }
}
function hog(p: Pix, q: string): () => void {
  if (q === 'hoglet' || q === 'hoglet2') {
    const o = q === 'hoglet2' ? 1 : 0;
    p.ball(13, 11, 3.6, 3, THORN.b, THORN.dd, THORN.l);
    bristles(p, 13, 11, 3.6, 3, Math.PI * 1.1, Math.PI * 2, 1, 0.6);
    p.rect(8, 12, 3, 2, NOSE.b);
    p.px(11 + o, 14, NOSE.d); p.px(15 - o, 14, NOSE.d);
    return () => { p.px(7, 12, '#4a2a34'); p.px(10, 11, K); p.px(14, 9, '#7a9a4a'); };
  }
  if (q.startsWith('curl') || q === 'dizzy') {
    const n = Number(q[4] ?? 0);
    const a = (n * Math.PI) / 2;
    p.ball(12, 10, 6, 5.6, THORN.b, THORN.dd, THORN.l);
    bristles(p, 12, 10, 6, 5.6, a, a + Math.PI * 1.82, 1, 0);
    return () => {
      if (q === 'dizzy') { p.ell(8, 11, 2, 2, NOSE.b); p.rect(5, 12, 3, 2, NOSE.b); p.px(5, 12, K); daze(p, 7, 9); p.px(4, 3, GOLD); p.px(10, 1, GOLD); p.px(17, 3, GOLD); return; }
      // The leaf goes round with it.
      const [x, y] = [12 + Math.cos(a) * 3.4, 10 + Math.sin(a) * 3.2];
      p.rect(x - 1, y - 1, 3, 2, '#7a9a4a');
      p.px(x - 1, y - 1, '#a8c86a');
      p.px(12 - Math.cos(a) * 3, 10 - Math.sin(a) * 3, '#b03a48');
    };
  }
  const bare = q.startsWith('bare');
  const step = q === 'walk' || q === 'bare2' ? 1 : 0;
  const up = q === 'bristle' || q === 'bristle2';
  const y = q === 'hurt' ? 2 : 0;
  for (const [x, s] of [[8, -step], [11, step], [15, -step], [18, step]] as const) p.rect(x + s, 13, 2, 2, NOSE.d);
  if (bare) {
    p.ball(14, 10, 6, 4, NOSE.b, NOSE.d, NOSE.ll);
    p.px(20, 9, NOSE.d);
    p.px(21, 8, NOSE.d);
  } else {
    p.ball(14, 9 + y, 6.6, 5 - y * 0.5, THORN.b, THORN.dd, THORN.l);
    bristles(p, 14, 9 + y, 6.6, 5 - y * 0.5, Math.PI * 1.02, Math.PI * 2.05, up ? (q === 'bristle2' ? 4 : 3) : 2, up ? 0 : 1.6);
  }
  // The long nose, nearly on the ground.
  const ny = q === 'sniff' ? 12 : q === 'hurt' ? 11 : up ? 9 : 10;
  p.poly([9, ny - 3, 5, ny - 1, 1, ny + 1, 1, ny + 3, 5, ny + 3, 10, ny + 3], NOSE.b);
  p.line(4, ny + 2, 9, ny + 2, NOSE.d);
  return () => {
    p.rect(0, ny + 1, 2, 2, '#4a2a34');
    if (q === 'hurt') p.rect(6, ny - 1, 2, 1, K); else { p.px(6, ny - 1, K); p.px(6, ny, K); p.px(7, ny - 1, WHITE); }
    if (bare) { p.px(8, ny + 1, '#d9606a'); return; }
    p.rect(13, 6 + y, 3, 2, '#7a9a4a');
    p.px(13, 6 + y, '#a8c86a');
    p.px(18, 8 + y, '#b03a48');
    p.px(17, 7 + y, '#d97a80');
    if (up) for (const [x, v] of [[5, 5], [11, 0], [20, 2]] as const) p.px(x, v, WHITE);
  };
}

// -------------------------------------------------------------- stump toad
const WOOD = tone('#8a6440');
const CUT = tone('#dcb47c');
const TOAD = tone('#b3a04c');
const CAP = tone('#4fc3b8');
function toad(p: Pix, q: string): void | (() => void) {
  const x0 = 6;
  // The tongue, piece by piece: lying, standing, and its tip.
  if (q === 'lick_h') { p.rect(9, 9, 8, 2, '#e8788a'); p.rect(9, 10, 8, 1, '#b04a66'); return; }
  if (q === 'lick_v') { p.rect(12, 6, 2, 8, '#e8788a'); p.rect(13, 6, 1, 8, '#b04a66'); return; }
  if (q === 'lick_tip') { p.ell(13, 10, 3, 2.8, '#e8788a'); p.px(14, 12, '#b04a66'); return () => p.px(12, 9, WHITE); }
  const hid = q === 'hidden' || q === 'hidden2';
  const dy = q === 'walk' ? -2 : q === 'wind' ? 1 : q === 'crouch' ? 3 : q === 'leap' ? -2 : q === 'hurt' ? 2 : 0;
  if (!hid) {
    p.ball(x0 + 7, 14 + dy * 0.6, 9.4, 4.6 - (q === 'crouch' ? 1 : 0), TOAD.b, TOAD.d, TOAD.l);
    if (q === 'leap') for (const s of [-1, 1]) { p.line(x0 + 7 + s * 7, 15, x0 + 7 + s * 9, 19, TOAD.d); p.rect(x0 + 6 + s * 9, 19, 3, 1, TOAD.l); }
    else for (const x of [x0 - 3, x0 + 13]) { p.ell(x + 2, 17.4, 3, 1.8, TOAD.d); p.px(x, 18, TOAD.l); p.px(x + 2, 18, TOAD.l); }
    if (q !== 'back') p.rect(x0 + 1, 15 + dy * 0.6, 12, 2, q.startsWith('wind') ? '#f0e0a0' : TOAD.l);
    // The throat fills.
    if (q === 'wind') p.ball(x0 + 7, 16, 5, 2.6, '#f0e0a0', '#c8b070', WHITE);
    if (q === 'wind2') p.ball(x0 + 7, 15.6, 7, 3.4, '#f0e0a0', '#c8b070', WHITE);
  }
  const y = hid ? 6 : 3 + dy;
  const h = hid ? 11 : 8;
  p.rect(x0 + 1, y + 2, 12, h, WOOD.b);
  p.rect(x0 + 1, y + 2, 3, h, WOOD.l);
  p.rect(x0 + 10, y + 2, 3, h, WOOD.d);
  for (const x of [5, 8]) p.rect(x0 + x, y + 5, 1, 5, WOOD.dd);
  p.poly([x0 + 1, y + 9, x0 - 1, y + 12, x0 + 4, y + 11], WOOD.b);
  p.poly([x0 + 13, y + 9, x0 + 15, y + 12, x0 + 10, y + 11], WOOD.d);
  p.ell(x0 + 7, y + 2, 6.2, 2.2, CUT.b);
  p.ell(x0 + 7, y + 2, 3.8, 1.3, CUT.d);
  p.ell(x0 + 7, y + 2, 2.2, 0.8, CUT.l);
  p.rect(x0 + 11, y - 1, 1, 3, CUT.l);
  p.ell(x0 + 11.5, y - 1, 2.4, 1.4, CAP.b);
  p.px(x0 + 10, y - 2, CAP.ll);
  const ey = 11 + dy;
  if (!hid && q !== 'back') for (const x of [x0 + 1, x0 + 10]) p.ball(x + 1.5, ey + 0.5, 2.4, 2.2, TOAD.b, TOAD.d, TOAD.l);
  return () => {
    if (q === 'hidden2') { for (const x of [x0 + 3, x0 + 9]) { p.rect(x, y + 7, 2, 1, GOLD); p.px(x + 1, y + 7, K); } return; }
    if (hid || q === 'back') return;
    for (const x of [x0 + 1, x0 + 10]) {
      if (q === 'hurt') { p.rect(x + 1, ey + 1, 2, 1, K); continue; }
      p.rect(x + 1, ey, 2, 2, GOLD);
      const down = q === 'crouch' ? 0 : 1;
      p.px(x + 1, ey + down, K);
      p.px(x + 2, ey + down, K);
    }
    const my = Math.min(18, 15 + Math.max(0, dy));
    p.rect(x0 + 2, my, 10, 1, K);
    if (q === 'attack') p.rect(x0 + 4, 15, 6, 3, K);
    if (q === 'knot') { p.rect(x0 + 5, 15, 4, 2, '#e8788a'); p.px(x0 + 4, 14, '#e8788a'); p.px(x0 + 9, 14, '#e8788a'); p.px(x0 + 6, 17, '#b04a66'); p.px(x0 + 7, 16, '#b04a66'); p.px(x0 + 8, 18, '#e8788a'); p.px(x0 + 5, 18, '#e8788a'); }
  };
}

// ------------------------------------------------------------ twig strider
const TWIG = tone('#9a7448');
const LEAF = tone('#7fb35a');
function strider(p: Pix, q: string): () => void {
  if (q === 'hidden' || q === 'hidden2') {
    const o = q === 'hidden2' ? 1 : 0;
    p.rect(13, 4, 2, 25, TWIG.b);
    p.rect(14, 4, 1, 25, TWIG.d);
    p.ell(7 + o, 5, 2.6, 1.6, LEAF.b);
    p.ell(21 + o, 9, 2.6, 1.6, LEAF.d);
    p.ell(18 + o, 2.6, 2, 1.4, LEAF.b);
    p.px(6 + o, 4, LEAF.l);
    return () => {
      thin(p, [[12, 12], [8, 7]], TWIG.d);
      thin(p, [[15, 16], [20, 10]], TWIG.dd);
      thin(p, [[15, 8], [17, 4]], TWIG.dd);
      if (o) { p.px(13, 7, GOLD); p.px(14, 7, K); }
    };
  }
  if (q === 'tipped') {
    // On its side, legs in the air.
    p.poly([4, 24, 6, 22, 23, 24, 23, 27, 5, 27], TWIG.b);
    p.line(6, 23, 22, 25, TWIG.l);
    p.rect(1, 23, 5, 4, TWIG.b);
    p.ell(24, 25, 2.2, 1.6, LEAF.b);
    return () => {
      for (const [x, d] of [[9, -4], [12, 3], [16, -2], [20, 4]] as const) for (const k of [0, 1]) thin(p, [[x + k, 23], [x + d + k, 16], [x + d * 2 + k, 9]], k ? TWIG.b : K);
      daze(p, 2, 23);
    };
  }
  // A body like a snapped branch, held aslant; the legs are twigs and stay thin.
  const low = q === 'peck' || q === 'kneel';
  const dy = q === 'wind' || q === 'wind2' ? -1 : q === 'attack' ? 4 : low ? 7 : q === 'walk' ? 1 : q === 'hurt' ? 3 : 0;
  const w = q === 'walk' ? 2 : 0;
  const rear = q.startsWith('wind') ? -3 : q === 'attack' ? 4 : low ? 9 : q === 'lean' || q === 'lean2' ? -1 : 0;
  const Y = Math.min(20, dy + rear);
  p.poly([5, 7 + Y, 7, 5 + Y, 24, 15 + dy * 0.5, 24, 18 + dy * 0.5, 21, 18 + dy * 0.5], TWIG.b);
  p.line(7, 6 + Y, 23, Math.round(15 + dy * 0.5), TWIG.l);
  p.line(6, 8 + Y, 22, Math.round(17 + dy * 0.5), TWIG.d);
  const hy = Y + (q === 'lean' ? 2 : q === 'lean2' ? 3 : 0);
  p.rect(2, 4 + hy, 5, 4, TWIG.b);
  p.rect(2, 4 + hy, 4, 1, TWIG.l);
  p.rect(3, 7 + hy, 4, 1, TWIG.d);
  p.ell(25, 14 + dy * 0.5, 2.2, 1.6, LEAF.b);
  p.ell(18, 9 + dy * 0.7 + Y * 0.2, 2.4, 1.4, LEAF.l);
  return () => {
    const y0 = Math.round(10 + dy + rear * 0.6);
    const h = dy * 0.5;
    const up = q === 'wind2' ? -1 : 0;
    type L = (readonly [number, number])[];
    const legs: L[] = [
      [[20, 16 + h], [25, 9 + h], [26 - w, 28]], [[15, 13 + h], [19, 5 + h], [21 + w, 28]], [[17, 14 + h], [13, 8 + h], [12 - w, 28]],
      q.startsWith('wind') ? [[9, y0], [5, 12 + up], [0, 3 + up]] : q === 'attack' ? [[9, y0], [4, 9], [2, 28]] : low ? [[9, y0], [4, 14], [1, 28]] : [[9, y0], [5, 3 + dy], [5 + w, 28]],
      q.startsWith('wind') ? [[10, y0], [8, 14 + up], [3, 9 + up]] : low ? [[10, y0], [10, 14], [8, 28]] : [[10, y0], [9, 4 + dy], [8 - w, 27]],
    ];
    legs.forEach((l, i) => {
      thin(p, l, i < 2 ? TWIG.dd : '#4a3324', i > 2);
      thin(p, l.map(([x, y]) => [x + 1, y] as const), i < 2 ? K : TWIG.b);
    });
    thin(p, [[2, 3 + hy], [0, Math.max(0, hy)]], TWIG.dd);
    thin(p, [[4, 3 + hy], [6, Math.max(0, hy)]], TWIG.dd);
    if (q === 'hurt') p.rect(2, 6 + hy, 3, 1, K); else { p.rect(3, 5 + hy, 2, 2, GOLD); p.px(q.startsWith('lean') ? 3 : 3, 6 + hy, K); }
    if (q === 'peck') { p.poly([2, 7 + hy, 0, 10 + hy, 4, 8 + hy], TWIG.dd); for (const [x, y] of [[0, 28], [5, 28], [7, 27]] as const) p.px(x, y, '#d9b98a'); }
    if (q.startsWith('wind')) { p.px(0, 2 + up, WHITE); p.px(1, 3 + up, WHITE); }
    if (q === 'attack') for (const [x, y] of [[0, 26], [5, 27], [4, 25], [10, 28]] as const) p.px(x, y, '#d9b98a');
  };
}

export const FOES: FoePainter[] = [
  { id: 'dusk_bat', w: 28, h: 20, shadow: 0, poses: ['rest', 'walk', 'sleep', 'sleep2', 'wind', 'wind2', 'swoop', 'swoop2', 'dizzy', 'hurt'], paint: moth },
  { id: 'bramble_hog', w: 24, h: 16, shadow: 8, noShadow: ['hoglet', 'hoglet2'], poses: ['rest', 'walk', 'sniff', 'curl0', 'curl1', 'curl2', 'curl3', 'dizzy', 'bristle', 'bristle2', 'bare', 'bare2', 'hurt', 'hoglet', 'hoglet2'], paint: hog },
  { id: 'stump_toad', w: 26, h: 20, shadow: 9, noShadow: ['lick_h', 'lick_v', 'lick_tip'], poses: ['rest', 'walk', 'hidden', 'hidden2', 'wind', 'wind2', 'attack', 'crouch', 'leap', 'knot', 'back', 'hurt', 'lick_h', 'lick_v', 'lick_tip'], paint: toad },
  { id: 'twig_strider', w: 28, h: 30, shadow: 9, poses: ['rest', 'walk', 'hidden', 'hidden2', 'wind', 'wind2', 'attack', 'lean', 'lean2', 'peck', 'kneel', 'tipped', 'hurt'], paint: strider },
];
export const THINGS: ThingPainter[] = [
  { id: 'bark_flake', w: 16, h: 9, frames: 2, paint: (p, f) => { p.poly(f ? [1, 3, 5, 1, 7, 6, 3, 7] : [0, 4, 4, 1, 7, 5, 3, 8], BARK.b); p.poly(f ? [9, 6, 13, 3, 15, 6, 11, 8] : [9, 4, 13, 1, 15, 5, 11, 8], BARK.d); } },
  { id: 'hoglet', w: 24, h: 16, frames: 4, paint: (p, f) => { const q = f < 2 ? p : mirror(p); return hog(q, f % 2 ? 'hoglet2' : 'hoglet'); } },
  { id: 'thorns', w: 14, h: 6, frames: 1, paint: (p) => { for (const [x, y, d] of [[2, 4, 1], [5, 2, -1], [8, 4, 1], [11, 3, -1]] as const) p.line(x, y, x + 2, y - d, THORN.b); p.rect(6, 4, 2, 1, '#7a9a4a'); } },
  { id: 'stump', w: 18, h: 13, frames: 1, paint: (p) => { p.rect(3, 3, 12, 8, WOOD.b); p.rect(3, 3, 3, 8, WOOD.l); p.rect(12, 3, 3, 8, WOOD.d); p.ell(9, 3, 6.2, 2.2, CUT.b); p.ell(9, 3, 3.8, 1.2, CUT.d); p.px(8, 7, WOOD.dd); p.px(8, 8, WOOD.dd); } },
  { id: 'twigs', w: 22, h: 8, frames: 1, paint: (p) => { for (let i = 0; i < 8; i++) { const x = 2 + i * 2.4; const n = hash(i, 1, 4) * 4 - 2; p.line(Math.round(x), 6 - (i % 3), Math.round(x + 4), Math.round(4 + n), i % 2 ? TWIG.b : TWIG.d); } p.ell(17, 4, 2, 1.4, LEAF.b); } },
];
