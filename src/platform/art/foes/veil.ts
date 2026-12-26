// The Shattered Veil: instruments, books, gardens and people that nothing holds down any more.
import { K, type Pix } from '../draw';
import { eye, GOLD, limb, thin, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

type At = readonly (readonly [number, number])[];
const stars = (p: Pix, at: At): void => { for (const [x, y] of at) { p.px(x, y, GOLD); p.px(x + 1, y, WHITE); p.px(x, y + 1, GOLD); } };

// ------------------------------------------------------------- Fold Crane
const PAGE = { l: '#fffaf0', b: '#efe4c4', d: '#b39c78', dd: '#8a7458', ink: '#8a4a6a' };
function crane(p: Pix, q: string): void | (() => void) {
  if (q.startsWith('sheet')) {
    // Only an open page, sailing down.
    const t = q === 'sheet2';
    p.poly(t ? [3, 14, 20, 10, 23, 17, 6, 21] : [3, 10, 20, 14, 23, 21, 6, 17], PAGE.b);
    p.poly(t ? [3, 14, 12, 12, 14, 19, 6, 21] : [3, 10, 12, 12, 14, 19, 6, 17], PAGE.l);
    return () => { for (let i = 0; i < 3; i++) { const y = (t ? 15 : 13) + i * 2; p.line(6 + i, y, 11 + i, y + (t ? -1 : 1), PAGE.ink); p.line(14 + i, y + (t ? -2 : 1), 18 + i, y + (t ? -3 : 2), PAGE.ink); } };
  }
  if (q === 'wind' || q === 'attack' || q === 'stuck') {
    // Folded to a point.
    const y = q === 'wind' ? 8 : 12;
    if (q === 'stuck') { p.poly([3, 22, 12, 6, 20, 1, 17, 11], PAGE.b); p.poly([3, 22, 17, 11, 23, 7, 14, 17], PAGE.d); p.poly([3, 22, 12, 6, 14, 10], PAGE.l); return () => { p.line(13, 8, 17, 5, PAGE.ink); p.px(1, 20, WHITE); p.px(7, 23, WHITE); }; }
    p.poly([0, y + 3, 14, y - 3, 25, y - 5, 18, y + 2], PAGE.l);
    p.poly([0, y + 3, 18, y + 2, 26, y + 6, 13, y + 6], PAGE.d);
    p.poly([14, y - 1, 25, y - 5, 18, y + 3], PAGE.b);
    return () => { p.line(12, y, 17, y - 2, PAGE.ink); p.px(4, y + 2, K); if (q === 'attack') { p.rect(22, y + 9, 4, 1, WHITE); p.rect(20, y - 8, 5, 1, WHITE); } };
  }
  const up = q === 'up' ? -1 : q === 'down' ? 1 : 0;
  const h = q === 'hurt' ? 3 : 0;
  // Far wing, tail, body, neck with its beak, near wing: hard edges, four planes.
  p.poly([14, 13 + h, 16, up < 0 ? 0 : up > 0 ? 9 : 4, 21, 12 + h], PAGE.d);
  p.poly([17, 14 + h, 26, 8 + h, 21, 17 + h], PAGE.b);
  p.poly([7, 13 + h, 21, 12 + h, 17, 19 + h, 11, 18 + h], PAGE.b);
  p.poly([11, 18 + h, 21, 12 + h, 17, 19 + h], PAGE.dd);
  p.poly([8, 16 + h, 3, 6 + h * 2, 6, 5 + h * 2, 11, 14 + h], PAGE.l);
  p.poly([3, 6 + h * 2, 0, 10 + h * 2, 6, 8 + h * 2], PAGE.d);
  if (up < 0) p.poly([10, 14, 13, 0, 21, 3, 17, 14], PAGE.l);
  else if (up > 0) p.poly([10, 13, 17, 12, 22, 22, 13, 23], PAGE.l);
  else p.poly([10, 14 + h, 14, 3 + h * 2, 23, 7 + h * 2, 17, 15 + h], PAGE.l);
  return () => {
    const l = up < 0 ? [[13, 5, 17, 6], [13, 8, 16, 9]] : up > 0 ? [[13, 16, 17, 15], [14, 19, 18, 18]] : [[14, 7 + h, 19, 9 + h], [13, 10 + h, 17, 11 + h]];
    for (const [a, b, c, d] of l as [number, number, number, number][]) p.line(a, b, c, d, PAGE.ink);
    p.px(4, 7 + h * 2, K);
    if (q === 'hurt') p.px(5, 7 + h * 2, K);
  };
}

// --------------------------------------------------------- Compass Walker
const SILVER = tone('#8a94b4');
const BRASS = tone('#b8863c');
/** One leg: silver to the knee, a brass joint, a needle point. */
function leg(p: Pix, x0: number, y0: number, x1: number, y1: number, near: boolean): void {
  const c = near ? SILVER.l : SILVER.d;
  const mx = x0 + (x1 - x0) * 0.55;
  const my = y0 + (y1 - y0) * 0.55;
  p.poly([x0 - 2, y0, x0 + 2, y0, mx + 1.6, my, mx - 1.6, my], c);
  p.line(x0 - 1, y0, mx - 1, my, near ? '#f4f6ff' : SILVER.b);
  p.line(mx, my, x1, y1, near ? SILVER.b : SILVER.dd);
  p.line(mx + 1, my, x1, y1 - 2, near ? SILVER.b : SILVER.dd);
  p.rect(mx - 2, my - 1, 4, 3, near ? BRASS.b : BRASS.d);
  p.px(mx - 2, my - 1, BRASS.ll);
}
function compass(p: Pix, q: string): void | (() => void) {
  const F = 39;
  if (q === 'open' || q === 'hurt2') {
    // Fallen open, flat on the floor like a V.
    leg(p, 20, 33, 1, 27, false);
    leg(p, 20, 34, 39, 28, true);
    p.ball(20, 33, 6, 5, SILVER.b, SILVER.d, '#f4f6ff');
    p.rect(18, 38, 4, 1, BRASS.d);
    return () => { p.rect(17, 31, 6, 4, WHITE); p.px(18, 32, K); p.px(20, 32, K); p.px(19, 33, K); p.px(18, 34, K); p.px(20, 34, K); stars(p, [[11, 21], [19, 19], [27, 21]]); };
  }
  let hx = 20;
  let hy = 10;
  if (q === 'high' || q === 'stab') {
    // One leg planted, the other over his head; then it comes down.
    hx = q === 'high' ? 23 : 18;
    hy = q === 'high' ? 11 : 13;
    leg(p, hx, hy + 3, 27, F, false);
    if (q === 'high') leg(p, hx - 1, hy + 1, 3, 1, true);
    else leg(p, hx - 1, hy + 3, 5, F, true);
  } else if (q === 'plant' || q === 'swing' || q === 'swing2') {
    hy = 11;
    leg(p, 20, hy + 3, 20, F, false);
    leg(p, 20, hy + 3, q === 'swing2' ? 2 : 38, q === 'plant' ? 25 : 29, true);
  } else {
    const s = q === 'walk' ? -5 : q === 'walk2' ? 5 : q === 'hurt' ? 3 : 0;
    hx += q === 'hurt' ? 2 : 0;
    hy += q === 'hurt' ? 4 : q === 'walk' || q === 'walk2' ? -1 : 0;
    leg(p, hx + 1, hy + 3, 32 - s, F - (s < 0 ? 4 : 0), false);
    leg(p, hx - 1, hy + 3, 8 - s, F - (s > 0 ? 4 : 0), true);
  }
  p.rect(hx - 1, hy - 8, 3, 3, BRASS.b);
  p.ball(hx + 0.5, hy, 6.4, 6, SILVER.b, SILVER.d, '#f4f6ff');
  p.rect(hx - 5, hy + 4, 11, 2, BRASS.b);
  p.rect(hx - 5, hy + 4, 5, 1, BRASS.ll);
  return () => {
    p.px(hx, hy - 7, K);
    if (q === 'hurt') { p.rect(hx - 3, hy, 7, 1, K); return; }
    // The hinge is an eye with a lid.
    p.ell(hx + 0.5, hy, 4, 3.2, WHITE);
    p.ell(hx + 0.5, hy, 1.9, 2.2, '#1fa0a8');
    p.px(hx, hy, K);
    p.rect(hx - 3, hy - 3, 7, q === 'note' ? 3 : 1, SILVER.d);
    if (q === 'high') { p.px(1, 4, WHITE); p.px(6, 0, WHITE); }
    if (q === 'stab') for (const [x, y] of [[1, 36], [9, 36], [2, 39], [10, 39]] as const) p.rect(x, y, 2, 1, WHITE);
    if (q === 'plant') { p.rect(16, F - 1, 2, 1, WHITE); p.rect(23, F - 1, 2, 1, WHITE); }
    if (q === 'swing' || q === 'swing2') thin(p, q === 'swing' ? [[38, 33], [30, 37], [22, 39]] : [[2, 33], [10, 37], [18, 39]], WHITE);
  };
}

// ----------------------------------------------------------- Loose Hymnal
const COVER = tone('#9a3a4c');
function hymnal(p: Pix, q: string): void | (() => void) {
  if (q === 'shut' || q === 'hurt') {
    const y = q === 'hurt' ? 11 : 8;
    p.rect(8, y, 17, 14, COVER.b);
    p.rect(8, y, 17, 2, COVER.l);
    p.rect(8, y + 11, 17, 3, COVER.d);
    p.rect(8, y, 3, 14, COVER.d);
    p.rect(22, y + 2, 3, 9, '#f4ecd0');
    p.rect(20, y + 5, 6, 3, GOLD);
    p.rect(13, y + 4, 6, 5, COVER.l);
    return () => { p.rect(15, y + 5, 2, 3, GOLD); p.rect(14, y + 6, 4, 1, GOLD); if (q === 'hurt') { p.rect(12, y - 2, 3, 1, K); p.rect(18, y - 2, 3, 1, K); } else { eye(p, 12, y - 3); eye(p, 18, y - 3); } if (q === 'shut') { p.px(5, y + 3, WHITE); p.px(4, y + 8, WHITE); p.px(28, y + 2, WHITE); p.px(29, y + 8, WHITE); } };
  }
  // Its two halves are its wings. How high they stand:
  const w = q === 'half' || q === 'walk' ? 5 : q === 'gape' ? -7 : q === 'burn' ? 6 : 0;
  const y = q === 'gape' ? 14 : 10;
  const wing = (s: number): void => {
    const X = (n: number): number => 16.5 + n * s;
    const e = y - 4 + w;
    const tip = q === 'gape' ? 9 : 15.5;
    p.poly([X(0), y + 1, X(tip), e, X(tip), e + 12, X(0), y + 13], s < 0 ? COVER.b : COVER.d);
    p.poly([X(0), y - 1, X(tip - 1.5), e - 1, X(tip - 1.5), e + 9, X(0), y + 11], s < 0 ? '#f4ecd0' : '#dccfa8');
  };
  wing(1);
  wing(-1);
  p.rect(16, y - 1, 1, 13, COVER.dd);
  if (q === 'leaf') { p.poly([16, y + 8, 9, y - 9, 13, y - 9, 17, y + 4], '#fffaf0'); p.poly([16, y + 8, 21, y - 10, 25, y - 8, 17, y + 6], '#c8bc98'); p.poly([16, y + 8, 14, y - 10, 18, y - 10, 17, y + 6], '#f4ecd0'); }
  p.line(17, y + 12, 19, y + 17, GOLD);
  return () => {
    // Notes for eyes, a stave of them, some running off the page.
    const e = Math.round(w * 0.5);
    if (q !== 'leaf') for (const [x, d] of [[9, 0], [21, 1]] as const) { p.rect(x, y + 1 + e, 3, 3, K); p.rect(x + 2, y - 2 + e, 1, 4, K); p.px(x, y + 1 + e, WHITE); void d; }
    for (const x of [5, 7, 23, 26]) p.px(x, y + 5 + Math.round(w * 0.7), COVER.b);
    for (const x of [4, 8, 11, 20, 24, 27]) p.px(x, y + 7 + Math.round(w * 0.7) + (x % 3 === 0 ? 1 : 0), K);
    if (q === 'open') { p.px(1, 20, K); p.px(3, 22, K); p.poly([24, y - 7, 31, y - 9, 30, y - 3], '#fffaf0'); p.poly([24, y - 7, 30, y - 3, 26, y - 1], '#c8bc98'); }
    if (q === 'gape') { p.rect(12, y + 5, 9, 4, '#5a1c2c'); p.rect(13, y + 5, 2, 1, WHITE); p.rect(18, y + 5, 2, 1, WHITE); }
    if (q === 'burn') for (const x of [3, 8, 13, 20, 26]) { p.rect(x, y - 2 + (x % 4), 2, 3, '#f1783a'); p.px(x, y - 3 + (x % 4), '#ffd68a'); }
  };
}

// -------------------------------------------------------- Drifting Garden
const EARTH = tone('#7a6048');
const LEAF = tone('#5f9a5e');
const ROOT = tone('#b09478');
function garden(p: Pix, q: string): void | (() => void) {
  const sink = q === 'down' ? 6 : q === 'rake' ? 8 : 0;
  const t = q === 'sway' ? 1 : q === 'hurt' ? 3 : 0;
  const y = 14 + sink;
  const turned = q === 'turned';
  // Roots first; they hang behind the clod.
  const roots = (at: At[]): void => at.forEach((l, i) => { for (let k = 0; k + 1 < l.length; k++) { p.line(l[k]![0], l[k]![1], l[k + 1]![0], l[k + 1]![1], i % 2 ? ROOT.d : ROOT.b); p.line(l[k]![0] + 1, l[k]![1], l[k + 1]![0] + 1, l[k + 1]![1], ROOT.d); } });
  if (q === 'wind' || q === 'shut') roots([[[9, y + 7], [7, y + 14], [15, y + 20]], [[25, y + 7], [27, y + 14], [19, y + 20]], [[13, y + 9], [11, y + 16], [17, y + 22]], [[21, y + 9], [23, y + 16], [16, y + 21]]]);
  else if (q === 'down') roots([[[9, y + 6], [3, y + 10], [1, y + 5]], [[25, y + 6], [31, y + 10], [33, y + 5]], [[13, y + 9], [8, y + 15], [3, y + 14]], [[21, y + 9], [26, y + 15], [31, y + 14]]]);
  else if (q === 'rake') roots([[[9, y + 6], [3, y + 12], [0, y + 16]], [[25, y + 6], [31, y + 12], [33, y + 16]], [[13, y + 9], [9, y + 15], [6, y + 17]], [[21, y + 9], [25, y + 15], [28, y + 17]]]);
  else roots([[[9, y + 7], [6 + t, y + 14], [8 - t, y + 21]], [[25, y + 7], [28 + t, y + 14], [26 - t, y + 20]], [[13, y + 9], [12 + t, y + 17], [13 - t, y + 24]], [[21, y + 9], [22 + t, y + 17], [20 - t, y + 23]]]);
  // The clod, the grass on it.
  p.poly([4, y, 30, y, 27, y + 6, 21, y + 10, 17, y + 13, 13, y + 10, 7, y + 6], EARTH.b);
  p.poly([20, y, 30, y, 27, y + 6, 21, y + 10, 17, y + 13, 17, y + 8], EARTH.d);
  p.rect(3, y - 2, 28, 3, LEAF.b);
  p.rect(3, y - 2, 13, 1, LEAF.l);
  for (const x of [5, 10, 16, 22, 27]) p.px(x, y + 1, LEAF.b);
  // Fence and tree.
  const s = turned ? -1 : 1;
  const X = (n: number): number => (turned ? 33 - n : n);
  for (const x of [5, 9]) p.rect(X(x), y - 6, 1, 5, '#e8e0f0');
  p.line(X(4), y - 5, X(10), y - 5, '#e8e0f0');
  p.line(X(19), y - 2, X(21) + t, y - 7, '#6a4a3a');
  p.line(X(20), y - 2, X(22) + t, y - 7, '#4a3030');
  if (q === 'burnt') { p.line(21, y - 7, 17, y - 11, '#3a2a2e'); p.line(22, y - 7, 26, y - 10, '#3a2a2e'); } else {
    p.ball(X(21) + t * s, y - 9, 8, 4.8, LEAF.b, LEAF.d, '#c8e0a0');
    p.ball(X(16) + t * s, y - 7, 4, 3, LEAF.b, LEAF.d, LEAF.l);
  }
  return () => {
    if (q === 'burnt') { p.rect(16, y - 13, 2, 3, '#f1783a'); p.rect(26, y - 12, 2, 3, '#f1783a'); p.px(21, y - 12, '#ffd68a'); }
    if (!turned) {
      if (q === 'shut' || q === 'hurt') p.rect(14, y + 5, 7, 1, K);
      else { const big = q === 'wind' ? 1 : 0; p.ell(17, y + 5.5, 4.4 + big, 2.6 + big, WHITE); p.ell(17, y + 5.5, 2.2, 2.4, '#ffb838'); p.rect(16, y + 4, 2, 3, K); }
    }
    if (q === 'sway' || q === 'rest') p.px(q === 'sway' ? 30 : 28, q === 'sway' ? 2 : 6, LEAF.l);
    if (q === 'cast') for (const [x, yy] of [[10, y + 16], [24, y + 16], [17, y + 18]] as const) p.px(x, yy, WHITE);
    if (q === 'rake') for (const x of [2, 9, 23, 30]) p.rect(x, 39, 3, 1, '#e8e2f0');
  };
}

// ----------------------------------------------------------- Unmoored One
const LOST = tone('#9db8ea');
const ROPE = tone('#c08a48');
const HAIR = '#2c3460';
function unmoored(p: Pix, q: string): void | (() => void) {
  const y = q === 'reach' ? 2 : q === 'hold' ? 3 : q === 'hurt' ? 2 : q === 'walk' ? 1 : 0;
  // From his foot the rope goes up, comes down again and ends in his own hand.
  const far = (q === 'walk' ? 26 : 24);
  if (q !== 'throw' && q !== 'pull') { const l = [[17, 5 + y], [21, 1], [27, 5], [28, 18], [far, 27 + y]] as At; thin(p, l, ROPE.b); thin(p, l.map(([a, b]) => [a + 1, b] as const), ROPE.d); }
  // Head down: legs, a coat that falls the wrong way with a pale hem.
  p.rect(12, 2 + y, 3, 7, LOST.d);
  p.rect(17, 1 + y, 3, 8, LOST.dd);
  p.rect(11, 1 + y, 4, 2, K);
  p.poly([9, 21 + y, 22, 21 + y, 24, 8 + y, 20, 10 + y, 18, 5 + y, 15, 9 + y, 12, 5 + y, 11, 10 + y, 7, 7 + y], LOST.b);
  p.poly([9, 21 + y, 13, 21 + y, 12, 5 + y, 11, 10 + y, 7, 7 + y], LOST.ll);
  p.poly([19, 21 + y, 22, 21 + y, 24, 8 + y, 20, 10 + y], LOST.d);
  p.rect(15, 10 + y, 1, 10, GOLD);
  const skin = '#f4f6ff';
  const arm = (l: At, near: boolean): void => { limb(p, l, near ? LOST.ll : LOST.b, near ? LOST.b : LOST.d); const [x, v] = l[l.length - 1]!; p.ell(x + 0.5, v + 1, 2.6, 2.4, skin); };
  if (q === 'throw') { arm([[11, 19 + y], [5, 16 + y], [3, 9 + y]], true); arm([[20, 19 + y], [26, 24 + y]], false); p.ell(4, 5 + y, 4, 2.6, ROPE.b); p.ell(4, 5 + y, 2, 1.2, null as unknown as string); }
  else if (q === 'pull') { arm([[11, 19 + y], [5, 23 + y], [2, 25 + y]], true); arm([[20, 19 + y], [12, 25 + y], [5, 27 + y]], false); }
  else if (q === 'reach') { arm([[11, 19 + y], [5, 24 + y], [4, 34]], true); arm([[20, 19 + y], [26, 24 + y], [25, 34]], false); }
  else if (q === 'hold') { arm([[11, 19 + y], [7, 27 + y], [11, 35]], true); arm([[20, 19 + y], [24, 27 + y], [19, 35]], false); }
  else { arm([[11, 19 + y], [7, 23 + y], [q === 'walk' ? 4 : 6, 28 + y]], true); arm([[20, 19 + y], [24, 23 + y], [far, 27 + y]], false); }
  p.ball(15.5, 26 + y, 6, 5.6, skin, '#b4c0e6', '#ffffff');
  // (His hair falls to where the floor is, for everybody but him.)
  p.poly([9, 28 + y, 22, 28 + y, 21, 33 + y, 18, 32 + y, 16, 35 + y, 13, 32 + y, 10, 33 + y], HAIR);
  return () => {
    if (q === 'hurt') { p.rect(11, 26 + y, 3, 1, K); p.rect(17, 26 + y, 3, 1, K); return; }
    p.rect(12, 25 + y, 2, 3, K);
    p.rect(17, 25 + y, 2, 3, K);
    p.rect(14, 22 + y, 3, 1, K);
    if (q === 'throw') thin(p, [[4, 3 + y], [10, 1 + y], [17, 3 + y]], ROPE.l);
  };
}

// ------------------------------------------------------- Hourglass Walker
const PLATE = tone('#6a4636');
const GLASS = tone('#a8ccd8');
const SAND = tone('#dcc88c');
function hourglass(p: Pix, q: string, bare: boolean): void | (() => void) {
  // The plate of brass it holds before itself.
  if (q === 'plate') {
    p.poly([6, 21, 28, 21, 29, 32, 23, 38, 11, 38, 5, 32], BRASS.b);
    p.poly([6, 21, 12, 21, 11, 37, 5, 32], BRASS.l);
    p.poly([24, 21, 28, 21, 29, 32, 23, 38, 22, 38], BRASS.d);
    p.rect(6, 21, 22, 1, BRASS.ll);
    p.ell(17, 29, 3.4, 3.4, BRASS.d);
    p.ell(16.6, 28.6, 2.2, 2.2, BRASS.ll);
    return () => { for (const [x, y] of [[8, 23], [25, 23], [11, 35], [22, 35]] as const) p.px(x, y, BRASS.dd); };
  }
  if (q === 'plate_e') {
    p.poly([15, 14, 18, 16, 20, 24, 18, 35, 15, 38, 13, 26], BRASS.b);
    p.poly([15, 14, 16, 15, 15, 26, 15, 38, 13, 26], BRASS.ll);
    p.poly([18, 16, 20, 24, 18, 35, 17, 26], BRASS.d);
    p.rect(20, 25, 4, 2, BRASS.dd);
    return () => { p.px(16, 19, BRASS.dd); p.px(16, 33, BRASS.dd); };
  }
  const turn = q === 'turn' ? 1 : q === 'turn2' ? 2 : 0;
  if (turn === 1) {
    // Half way round: on its side, legs drawn in.
    p.poly([5, 12, 5, 32, 9, 32, 17, 24, 17, 20, 9, 12], GLASS.b);
    p.poly([29, 12, 29, 32, 25, 32, 17, 24, 17, 20, 25, 12], GLASS.b);
    p.poly([6, 25, 12, 27, 9, 31, 6, 31], SAND.b);
    p.poly([28, 24, 22, 27, 25, 31, 28, 31], SAND.d);
    p.rect(2, 9, 4, 26, PLATE.b);
    p.rect(28, 9, 4, 26, PLATE.d);
    p.rect(6, 10, 22, 1, PLATE.l);
    p.rect(6, 33, 22, 1, PLATE.d);
    return () => { p.rect(8, 13, 1, 9, WHITE); p.rect(24, 13, 1, 6, WHITE); p.rect(16, 21, 2, 3, WHITE); thin(p, [[4, 6], [16, 2], [28, 5]], WHITE); thin(p, [[30, 38], [18, 40]], WHITE); };
  }
  const y = q === 'slam' ? 4 : q === 'hurt' ? 3 : q === 'rise' ? 0 : q === 'walk' ? 1 : 2;
  const tip = q === 'tip' ? -3 : q === 'rise' ? 3 : 0;
  // Four lion's feet of brass.
  const foot = (x: number, up: number, c: { b: string; d: string; l: string }): void => { p.rect(x + 1, y + 29, 3, 8 - up - y, c.b); p.rect(x, 36 - up, 6, 3, c.b); p.rect(x, 36 - up, 3, 1, c.l); p.px(x + 1, 38 - up, K); p.px(x + 3, 38 - up, K); };
  if (turn === 2) for (const x of [5, 13, 21]) { p.rect(x + 1, 0, 3, 4, BRASS.d); p.rect(x, 0, 6, 2, BRASS.b); }
  else {
    const s = q === 'walk' ? 2 : 0;
    foot(9, 0, { b: BRASS.d, d: BRASS.dd, l: BRASS.b });
    foot(20, s, { b: BRASS.d, d: BRASS.dd, l: BRASS.b });
    foot(q === 'rise' ? 1 : 4, q === 'rise' ? 9 : s, BRASS);
    foot(q === 'rise' ? 27 : 25, q === 'rise' ? 7 : 0, BRASS);
  }
  const yy = turn === 2 ? 5 : y;
  // Plates above and below, two posts, the glass.
  p.rect(4 + tip, yy, 26, 4, PLATE.b);
  p.rect(4 + tip, yy, 26, 1, PLATE.ll);
  p.rect(4 + tip, yy + 3, 26, 1, PLATE.d);
  p.poly([7 + tip, yy + 4, 27 + tip, yy + 4, 25 + tip * 0.6, yy + 10, 19 + tip * 0.4, yy + 15, 15 + tip * 0.4, yy + 15, 9 + tip * 0.6, yy + 10], GLASS.b);
  p.poly([15 + tip * 0.4, yy + 15, 19 + tip * 0.4, yy + 15, 25, yy + 20, 27, yy + 26, 7, yy + 26, 9, yy + 20], GLASS.b);
  const full = q === 'empty' ? 0 : q === 'half' || q === 'tip' ? 3 : 6;
  if (full > 0) p.poly([10 + tip * 0.7 + (full < 6 ? 2 : 0), yy + 14 - full, 24 + tip * 0.7 - (full < 6 ? 2 : 0), yy + 14 - full, 18 + tip * 0.4, yy + 15, 16 + tip * 0.4, yy + 15], SAND.b);
  p.poly([8, yy + 26, 17, yy + 18 + full, 26, yy + 26], SAND.b);
  p.poly([17, yy + 18 + full, 26, yy + 26, 19, yy + 26], SAND.d);
  p.line(5 + tip, yy + 4, 5, yy + 26, PLATE.l);
  p.line(28 + tip, yy + 4, 28, yy + 26, PLATE.d);
  p.rect(3, yy + 26, 28, 4, PLATE.b);
  p.rect(3, yy + 26, 28, 1, PLATE.ll);
  p.rect(3, yy + 29, 28, 1, PLATE.d);
  return () => {
    p.line(10 + tip, yy + 5, 10 + tip * 0.8, yy + 9, WHITE);
    p.line(10, yy + 21, 9, yy + 24, WHITE);
    const ex = Math.round(17 + tip * 0.4);
    if (bare) {
      // The sand is out of the way: the small thing in the narrow place sees him coming.
      p.ell(ex, yy + 14.5, 4, 3.4, WHITE);
      p.rect(ex - 1, yy + 13, 2, 3, K);
      thin(p, [[11, yy + 8], [14, yy + 11], [12, yy + 13]], WHITE, true);
      thin(p, [[24, yy + 21], [21, yy + 19]], WHITE, true);
      p.px(ex - 3, yy + 10, GOLD); p.px(ex + 3, yy + 10, GOLD); p.px(ex, yy + 9, GOLD);
      return;
    }
    if (q === 'hurt') p.rect(ex - 2, yy + 14, 4, 1, K);
    else { p.rect(ex - 2, yy + 13, 4, 3, GOLD); p.rect(ex - 1, yy + 13, 2, 3, K); }
    if (full > 0 && turn === 0) p.line(ex, yy + 17, ex, yy + 23, SAND.l);
    if (q === 'tip') { p.ell(8, yy + 10, 3, 2.4, SAND.l); p.px(3, yy + 13, SAND.l); p.px(1, yy + 16, SAND.l); }
    if (q === 'slam') for (const x of [0, 6, 25, 31]) p.rect(x, 38, 3, 1, '#e8e2f0');
  };
}

// --------------------------------------------------------- Ruin Tortoise
function tortoise(p: Pix, q: string, bare: boolean): void | (() => void) {
  const s = tone('#8069a8');
  const g = tone('#4f8a90');
  const st = tone('#d9d0e6');
  const R = 4;
  const hid = q === 'hidden' || q === 'shut';
  const w = q === 'walk' ? 2 : 0;
  const up = q === 'stamp';
  const dy = R + (hid ? 4 : q === 'walk' ? -1 : q === 'wind' ? -2 : q === 'attack' ? 2 : q === 'thump' ? 3 : q === 'hurt' ? 2 : 0);
  // The front of the shell goes up when it rises on its hind legs.
  const k = (x: number): number => (up ? Math.round((26 - x) * -0.28) - 1 : 0);
  const X = 2;
  const hx = X + (bare ? -2 : q === 'attack' ? -2 : q === 'wind' ? 5 : 2);
  const hy = R + (bare ? 25 : up ? 9 : q === 'wind' ? 16 : q === 'thump' ? 24 : 20 + (q === 'attack' ? 3 : 0));
  if (!hid) {
    for (const [x, d] of [[10, -w], [16, w], [25, -w], [30, w]] as const) { const lift = up && x < 20 ? 9 : 0; p.rect(X + x + d, 24 + R - lift, 5, q === 'thump' ? 6 : 6, x === 16 || x === 30 ? g.d : g.b); p.rect(X + x + d, 29 + R - lift, 5, 1, g.ll); }
    p.poly([hx + 5, hy, X + 13, 18 + R + k(8), X + 14, 24 + R + k(8), hx + 5, hy + 5], g.d);
    p.ball(hx + 4, hy + 1, 4.4, 4, g.b, g.d, g.l);
    p.poly([hx, hy + 1, hx - 1, hy + 4, hx + 4, hy + 4], g.d);
    p.poly([X + 35, 24 + R, X + 38, 27 + R, X + 34, 27 + R], g.d);
  }
  const P = (l: number[], c: string): void => p.poly(l.map((n, i) => (i % 2 ? n + dy + k(l[i - 1]!) : n + X)), c);
  P([7, 25, 10, 17, 17, 13, 28, 13, 34, 17, 37, 25], s.b);
  P([7, 25, 10, 17, 17, 13, 20, 13, 14, 18, 12, 25], s.l);
  P([30, 14, 34, 17, 37, 25, 30, 25], s.d);
  for (const [x, y] of [[18, 18], [24, 17], [28, 20], [20, 22], [14, 21]] as const) p.line(X + x, y + dy + k(x), X + x + 3, y + 2 + dy + k(x), s.dd);
  for (let x = 12; x < 34; x++) { p.rect(X + x, 14 + dy + k(x), 1, 2, x < 20 ? '#9a80cc' : '#7a5fae'); }
  // What is left of the temple: a tower with one window, a broken pillar.
  const col = (x: number, y: number, cw: number, h: number): void => { p.rect(X + x, y + dy + k(x), cw, h, st.b); p.rect(X + x, y + dy + k(x), 1, h, WHITE); p.rect(X + x + cw - 1, y + dy + k(x), 1, h, st.d); p.rect(X + x - 1, y + dy + h - 1 + k(x), cw + 2, 1, st.d); };
  col(14, 1, 8, 14);
  for (const x of [13, 17, 21]) p.rect(X + x, -2 + dy + k(17), 2, 3, st.b);
  p.rect(X + 13, 1 + dy + k(17), 10, 1, st.l);
  col(28, 5, 4, 9);
  P([27, 4, 32, 2, 33, 5, 27, 6], st.b);
  P([24, 14, 24, 10, 26, 11, 27, 14], st.d);
  return () => {
    const wx = X + 17;
    const wy = 5 + dy + k(17);
    p.rect(wx - 1, wy - 1, 4, 6, st.dd);
    p.rect(wx, wy, 2, 4, bare || q === 'hidden' ? '#2a1c48' : GOLD);
    if (q === 'lamp') { p.rect(wx - 1, wy - 1, 4, 6, '#fff8d8'); for (const [x, y] of [[-4, -3], [5, -3], [-5, 2], [6, 2], [-3, 6], [4, 6]] as const) p.px(wx + x, wy + y, GOLD); }
    if (hid) { p.rect(X + 8, 28 + R, 4, 1, K); if (q === 'shut') { p.px(X + 9, 27 + R, GOLD); p.px(X + 9, 28 + R, GOLD); } return; }
    if (bare || q === 'hurt') { p.rect(hx + 1, hy, 3, 1, K); if (bare) stars(p, [[1, 18], [6, 16]]); } else { p.rect(hx + 2, hy - 1, 2, 2, WHITE); p.px(hx + 2, hy, K); }
    p.px(hx, hy + 2, K);
    p.rect(hx + 1, hy + 3, 4, 1, g.dd);
    if (q === 'attack') { p.rect(0, hy + 7, 4, 1, WHITE); p.rect(3, hy - 5, 4, 1, WHITE); }
    if (up) { p.rect(X + 8, 28 + R, 2, 2, st.d); p.rect(X + 14, 27 + R, 2, 2, st.d); }
    if (q === 'thump') for (const x of [4, 13, 25, 36]) p.rect(x, 30 + R, 4, 1, '#e8e2f0');
  };
}

export const FOES: FoePainter[] = [
  { id: 'veil_mote', w: 28, h: 28, shadow: 5, noShadow: ['sheet', 'sheet2', 'stuck'], poses: ['rest', 'up', 'down', 'sheet', 'sheet2', 'wind', 'attack', 'stuck', 'hurt'], paint: crane },
  { id: 'veil_stalker', w: 41, h: 41, shadow: 12, poses: ['rest', 'walk', 'walk2', 'note', 'high', 'stab', 'plant', 'swing', 'swing2', 'open', 'hurt'], paint: compass },
  { id: 'veil_wisp', w: 33, h: 30, shadow: 7, poses: ['rest', 'walk', 'half', 'open', 'leaf', 'gape', 'shut', 'burn', 'hurt'], paint: hymnal },
  { id: 'veil_shardling', w: 34, h: 40, shadow: 8, poses: ['rest', 'sway', 'wind', 'cast', 'down', 'rake', 'shut', 'burnt', 'turned', 'hurt'], paint: garden },
  { id: 'veil_lurker', w: 31, h: 40, shadow: 6, poses: ['rest', 'walk', 'throw', 'pull', 'reach', 'hold', 'hurt'], paint: unmoored },
  { id: 'veil_warden', w: 34, h: 41, shadow: 13, bare: true, noShadow: ['plate', 'plate_e'], poses: ['rest', 'walk', 'half', 'empty', 'rise', 'slam', 'tip', 'turn', 'turn2', 'hurt', 'plate', 'plate_e'], paint: hourglass },
  { id: 'veil_husk', w: 42, h: 36, shadow: 15, bare: true, noShadow: ['stamp'], poses: ['rest', 'hidden', 'walk', 'wind', 'attack', 'stamp', 'thump', 'lamp', 'shut', 'hurt'], paint: tortoise },
];
export const THINGS: ThingPainter[] = [
  { id: 'slow_sand', w: 46, h: 26, frames: 3, rim: false, paint(p, f) { p.ell(23, 13, 21, 11, SAND.d); p.ell(22, 12.5, 18, 9, SAND.b); for (let i = 0; i < 26; i++) { const a = i * 2.4 + f * 0.5; const r = 3 + (i % 6) * 2.6; p.px(23 + Math.cos(a) * r * 1.1, 13 + Math.sin(a) * r * 0.55, i % 3 ? SAND.l : SAND.ll); } } },
  // A root comes up beside him, claws the air and goes down again.
  {
    id: 'root', w: 18, h: 20, frames: 4,
    paint(p, f) {
      const h = [8, 15, 14, 6][f]!;
      p.ell(9, 17, 6, 2.2, EARTH.d);
      p.poly([6, 17, 12, 17, 11, 17 - h * 0.6, 13, 17 - h, 8, 17 - h * 0.7], ROOT.b);
      p.poly([10, 17, 12, 17, 11, 17 - h * 0.6, 13, 17 - h, 10, 17 - h * 0.7], ROOT.d);
      if (h > 10) { p.line(7, 11, 3, 7, ROOT.l); p.line(3, 7, 4, 4, ROOT.l); p.line(11, 10, 15, 8, ROOT.d); }
      return () => { for (const [x, y] of [[2, 16], [14, 15], [4, 18], [13, 18]] as const) p.px(x, y - (f % 2), EARTH.l); };
    },
  },
  { id: 'light_spot', w: 32, h: 40, frames: 3, rim: false, paint(p, f) { const w = [9, 13, 6][f]!; p.ell(16, 33, w, w * 0.45, GOLD); p.ell(16, 33, w - 2, w * 0.45 - 1, WHITE); for (let y = 0; y < 33; y++) for (let x = Math.ceil(16 - w * 0.6); x < 16 + w * 0.6; x++) if ((x + y) % 2 === 0) p.px(x, y, x % 4 ? '#ffe9a0' : WHITE); } },
  { id: 'pages', w: 24, h: 20, frames: 3, paint(p, f) { for (const [x, y] of [[3, 12 - f * 2], [11, 8 - f], [16, 14 - f * 3]] as const) p.poly([x, y + 3, x + 5, y, x + 7, y + 2, x + 2, y + 5], PAGE.b); } },
];
