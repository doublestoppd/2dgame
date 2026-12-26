// Fractured Temple: what lived here lives on in pieces, and has got used to it.
import { hash, K, type Pix } from '../draw';
import { daze, GOLD, limb, thin, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

type At = readonly (readonly [number, number])[];
const stars = (p: Pix, at: At): void => { for (const [x, y] of at) { p.px(x, y, GOLD); p.px(x + 1, y, WHITE); p.px(x, y + 1, GOLD); } };
const LILAC = '#d9c8ff';

// ------------------------------------------------------------- Torn Snag
const TEAR = tone('#4c58c8');
/** The upper half: a dome of torn cloth with the eye, teeth along its lower edge. */
function upperJaw(p: Pix, x: number, y: number): void {
  p.poly([x - 8, y + 8, x - 7, y + 3, x - 3, y, x + 2, y - 1, x + 6, y + 2, x + 8, y + 8, x + 5, y + 6, x + 3, y + 9, x + 1, y + 6, x - 1, y + 9, x - 3, y + 6, x - 5, y + 9, x - 6, y + 6], TEAR.b);
  p.poly([x - 7, y + 4, x - 3, y, x + 2, y - 1, x, y + 2, x - 5, y + 5], TEAR.l);
}
function lowerJaw(p: Pix, x: number, y: number, step: number): void {
  p.poly([x - 7, y, x - 5, y + 2, x - 3, y - 1, x - 1, y + 2, x + 1, y - 1, x + 3, y + 2, x + 5, y - 1, x + 7, y, x + 5, y + 5, x - 5, y + 5], TEAR.b);
  p.rect(x - 4, y + 3, 9, 2, TEAR.d);
  p.rect(x - 5 - step, y + 5, 3, 2, TEAR.d);
  p.rect(x + 3 + step, y + 5, 3, 2, TEAR.d);
}
const snagEye = (p: Pix, x: number, y: number, c = '#7fe0e0'): void => { p.rect(x - 3, y + 2, 6, 3, WHITE); p.rect(x - 1, y + 2, 2, 3, c); p.px(x - 1, y + 3, K); };
function tornSnag(p: Pix, q: string): void | (() => void) {
  if (q === 'whole') {
    // Shut on itself: one piece, with a scar that shines.
    upperJaw(p, 12, 6);
    p.poly([4, 13, 20, 13, 18, 18, 6, 18], TEAR.b);
    p.rect(6, 17, 3, 3, TEAR.d);
    p.rect(15, 17, 3, 3, TEAR.d);
    return () => { snagEye(p, 12, 6); thin(p, [[4, 14], [7, 13], [10, 15], [13, 13], [16, 15], [20, 13]], WHITE, true); thin(p, [[4, 15], [7, 14], [10, 16], [13, 14], [16, 16], [20, 14]], '#7fe0e0', true); };
  }
  if (q === 'line') { p.poly([11, 1, 13, 1, 14, 10, 13, 19, 11, 19, 10, 10], TEAR.l); return () => { p.line(12, 2, 12, 18, WHITE); }; }
  const lean = q === 'wind' ? 2 : q === 'wave' ? -1 : 0;
  const up = q === 'wind' ? 0 : q === 'walk' ? 0 : q === 'hurt' ? 3 : 1;
  upperJaw(p, 12 - lean, up);
  if (q !== 'upper') lowerJaw(p, 12 + lean, q === 'hurt' ? 13 : 14, q === 'walk' ? 1 : 0);
  return () => {
    const x = 12 - lean;
    if (q === 'hurt') p.rect(x - 3, up + 3, 6, 1, WHITE);
    else if (q === 'wave') { snagEye(p, x, up); p.px(3, 12, TEAR.l); p.px(2, 11, TEAR.l); }
    else snagEye(p, x, up, q === 'wind' ? '#ffd25a' : undefined);
    // Threads pull between the halves; nothing is in the gap.
    if (q !== 'upper') for (const [a, b] of [[-5, 0], [0, 1], [5, 0]] as const) for (let y = up + 9; y < 14; y++) if ((y + b) % 2 === 0) p.px(12 + a + ((y * 2) % 3) - 1, y, q === 'wind' ? WHITE : LILAC);
  };
}

// ------------------------------------------------------------ Lamplighter
const COAT = tone('#4a4668');
function lamp(p: Pix, x: number, y: number, lit = true): void {
  p.rect(x - 2, y - 1, 5, 1, '#6a5a3a');
  p.rect(x - 2, y, 5, 5, lit ? '#ffe08a' : '#6a6478');
  p.rect(x - 1, y, 2, 4, lit ? '#fff8d8' : '#8a84a0');
  p.rect(x - 1, y + 5, 3, 1, '#6a5a3a');
}
function lamplighter(p: Pix, q: string): void | (() => void) {
  const s = q === 'walk' ? 2 : 0;
  const l = q === 'sweep' ? -2 : q === 'back' ? 2 : q === 'hurt' ? 2 : 0;
  const y = 7 + (s ? -1 : 0) + (q === 'hurt' ? 2 : 0);
  const pole = (x0: number, y0: number, x1: number, y1: number): void => { p.line(x0, y0, x1, y1, '#8a6a48'); p.line(x0, y0 + 1, x1, y1 + 1, '#5a4232'); };
  if (q === 'rest' || q === 'walk' || q === 'hurt') { pole(38, y + 19, 7, y + 3); p.line(6, y + 3, 6, y + 5, K); }
  if (q === 'back') pole(12, y + 21, 40, y + 3);
  // Two thin legs, a narrow coat, wider at the hem.
  p.rect(19 - s, 34, 3, 5, COAT.dd);
  p.rect(25 + s, 34, 3, 5, COAT.d);
  p.poly([20 + l, y + 14, 27 + l, y + 14, 30, 35, 16, 35], COAT.b);
  p.poly([20 + l, y + 14, 22 + l, y + 14, 20, 35, 16, 35], COAT.l);
  p.poly([25 + l, y + 14, 27 + l, y + 14, 30, 35, 26, 35], COAT.d);
  // A high collar, and over it, on nothing, a tall hat.
  p.poly([18 + l, y + 11, 29 + l, y + 11, 27 + l, y + 16, 20 + l, y + 16], COAT.d);
  p.rect(20 + l, y - 5, 8, 11, COAT.b);
  p.rect(20 + l, y - 5, 2, 11, COAT.l);
  p.rect(26 + l, y - 5, 2, 11, COAT.d);
  p.rect(16 + l, y + 5, 16, 2, COAT.b);
  p.rect(16 + l, y + 5, 6, 1, COAT.ll);
  p.rect(20 + l, y + 2, 8, 2, '#8a3a5a');
  p.rect(20 + l, y + 7, 7, 4, '#15122a');
  if (q === 'lift') { pole(17, 34, 11, 6); limb(p, [[21, y + 16], [14, y + 14], [14, y + 9]], COAT.l, COAT.d); lamp(p, 10, 1); }
  else if (q === 'hang') { pole(30, y + 20, 5, y + 1); limb(p, [[21, y + 16], [14, y + 10]], COAT.l, COAT.d); }
  else if (q === 'back') { limb(p, [[24, y + 16], [31, y + 10]], COAT.l, COAT.d); lamp(p, 38, y + 5); }
  else if (q === 'sweep') { pole(26, y + 18, 4, y + 25); limb(p, [[20, y + 16], [14, y + 21]], COAT.l, COAT.d); lamp(p, 4, y + 26); }
  else { limb(p, [[21, y + 16], [17, y + 20], [19, y + 11]], COAT.l, COAT.d); lamp(p, 6, y + 5, q !== 'hurt'); }
  return () => {
    if (q === 'hurt') return;
    // The lamp lights the hat from below. There is no face.
    if (q !== 'back') { p.rect(17 + l, y + 6, 6, 1, '#ffe08a'); p.px(20 + l, y + 10, '#ffe08a'); }
    if (q === 'sweep') { thin(p, [[34, y + 6], [22, y + 2], [10, y + 8]], '#fff8d8'); thin(p, [[8, y + 11], [3, y + 18]], '#ffe08a'); }
    if (q === 'lift') for (const [x, yy] of [[5, 2], [15, 1], [6, 7]] as const) p.px(x, yy, WHITE);
  };
}

// ----------------------------------------------------- Riftbound Sentinel
const STEEL = tone('#8c98b8');
const GREY = tone('#6a5a86');
const LIGHT = '#b48ae0';
type Arm = 'rest' | 'up' | 'cut' | 'run';
/** The empty suit. `open`: it has lost its hold, one looks into it. */
function suit(p: Pix, x: number, y: number, arm: Arm, step: number, view: -1 | 0 | 1, open: boolean): void {
  p.rect(x + 2 - step, y + 19, 4, 7, STEEL.b);
  p.rect(x + 8 + step, y + 19, 4, 7, STEEL.d);
  p.rect(x + 1 - step, y + 25, 5, 1, STEEL.l);
  p.poly([x + 1, y + 10, x + 13, y + 10, x + 11, y + 20, x + 3, y + 20], STEEL.b);
  p.poly([x + 1, y + 10, x + 5, y + 10, x + 5, y + 20, x + 3, y + 20], STEEL.l);
  p.poly([x + 10, y + 10, x + 13, y + 10, x + 11, y + 20, x + 9, y + 20], STEEL.d);
  p.ell(x + 1.5, y + 11.5, 2.8, 2.8, STEEL.l);
  p.ell(x + 12.5, y + 11.5, 2.8, 2.8, STEEL.d);
  // A tall crest over a shut visor.
  p.poly([x + 7, y - 6, x + 13, y - 4, x + 15, y + 5, x + 11, y + 3, x + 6, y + 1], '#5a3a86');
  p.poly([x + 7, y - 6, x + 11, y - 5, x + 10, y, x + 6, y + 1], '#7e58b0');
  p.poly([x + 3, y + 1, x + 7, y - 1, x + 11, y + 1, x + 12, y + 9, x + 2, y + 9], STEEL.b);
  p.poly([x + 3, y + 1, x + 7, y - 1, x + 6, y + 9, x + 2, y + 9], STEEL.l);
  if (open) { p.rect(x + 4, y + 3, 6, 5, K); p.rect(x + 5, y + 12, 5, 6, K); }
  const sw = (x0: number, y0: number, x1: number, y1: number): void => { p.line(x0, y0, x1, y1, '#eef2ff'); p.line(x0 + 1, y0, x1 + 1, y1, STEEL.d); };
  if (view === 1) { if (arm === 'up') sw(x + 13, y + 10, x + 13, y - 5); else if (arm === 'cut') sw(x + 7, y + 4, x + 7, y - 6); else sw(x + 14, y + 14, x + 15, y + 4); return; }
  if (arm === 'rest') { limb(p, [[x + 1, y + 12], [x - 1, y + 17]], STEEL.l, STEEL.d); sw(x - 2, y + 17, x - 4, y + 5); }
  if (arm === 'up') { limb(p, [[x + 12, y + 11], [x + 15, y + 6], [x + 13, y + 2]], STEEL.b, STEEL.d); sw(x + 13, y + 1, x + 21, y - 6); }
  if (arm === 'cut') { limb(p, [[x + 1, y + 12], [x - 3, y + 15]], STEEL.l, STEEL.d); sw(x - 4, y + 15, x - (view === 0 ? 1 : 13), y + (view === 0 ? 27 : 19)); }
  if (arm === 'run') { limb(p, [[x + 1, y + 12], [x - 3, y + 13]], STEEL.l, STEEL.d); sw(x - 4, y + 13, x - 14, y + 12); }
}
/** The man who once wore it, a moment behind: no face, nothing in his hand. */
function wearer(p: Pix, x: number, y: number, arm: Arm, step: number, bright: boolean): void {
  const c = bright ? tone('#a58ad0') : GREY;
  p.rect(x + 1 - step, y + 17, 3, 7, c.d);
  p.rect(x + 6 + step, y + 17, 3, 7, c.dd);
  p.poly([x, y + 8, x + 10, y + 8, x + 9, y + 18, x + 1, y + 18], c.b);
  p.rect(x, y + 8, 2, 8, c.l);
  p.ball(x + 5, y + 4, 3.8, 4.4, c.l, c.b, c.ll);
  if (arm === 'rest') limb(p, [[x + 1, y + 10], [x - 2, y + 15]], c.l, c.d);
  if (arm === 'up') limb(p, [[x + 9, y + 9], [x + 12, y + 5], [x + 10, y + 1]], c.l, c.d);
  if (arm === 'cut' || arm === 'run') limb(p, [[x + 1, y + 10], [x - 5, y + (arm === 'cut' ? 14 : 11)]], c.l, c.d);
}
function sentinel(p: Pix, q: string, bare: boolean): void | (() => void) {
  const view = q.startsWith('front') ? 0 : q.startsWith('back') ? 1 : -1;
  const n = view < 0 ? q : q.includes('_') ? q.slice(q.indexOf('_') + 1) : 'rest';
  const step = n === 'walk' ? 2 : n === 'attack2' ? 2 : 0;
  // The suit is ahead of the man: it has swung when he still lifts his arm.
  const a: Arm = n === 'wind' ? 'up' : n === 'pale' || n === 'attack' ? 'cut' : n === 'apart' || n === 'attack2' ? 'run' : 'rest';
  const b: Arm = n === 'attack' ? 'cut' : n === 'wind' || n === 'pale' ? 'up' : n === 'attack2' ? 'run' : 'rest';
  const dy = n === 'hurt' ? 1 : 0;
  if (view < 0) {
    const far = n === 'apart' ? 6 : n === 'attack2' ? 4 : 0;
    wearer(p, 32 - (n === 'attack' ? 3 : 0), 12 + dy, b, -step, bare);
    suit(p, 15 - far - (n === 'attack' || n === 'pale' ? 2 : 0), 9 + dy, a, step, -1, bare);
    return () => {
      const x0 = 30 - far;
      for (const [y, c] of [[14, LIGHT], [21, '#eef2ff'], [28, LIGHT]] as const) for (let x = x0; x < 33; x++) if (!p.get(x, y + (x % 3 === 0 ? 1 : 0)) || x % 2 === 0) p.px(x, y + (x % 3 === 0 ? 1 : 0), c);
      if (!bare) p.rect(17 - far - (n === 'attack' || n === 'pale' ? 2 : 0), 13 + dy, 6, 1, K);
      if (n === 'pale') { thin(p, [[2, 12], [5, 20], [3, 28]], '#eef2ff'); p.px(8, 32, LIGHT); }
      if (n === 'attack') { thin(p, [[0, 10], [4, 19], [1, 30]], WHITE, true); thin(p, [[1, 10], [5, 19], [2, 30]], WHITE, true); }
      if (bare) stars(p, [[34, 4], [42, 6]]);
      if (n === 'hurt') p.rect(35, 16, 5, 1, K);
    };
  }
  // From in front the suit hides him but for his head; from behind one sees his back, and the crest beyond.
  if (view === 0) { wearer(p, 26, 5 + dy, b, -step, bare); suit(p, 17, 9 + dy, a, step, 0, bare); }
  else { suit(p, 17, 7 + dy, a, step, 1, bare); wearer(p, 19 + (n === 'attack2' ? 1 : 0), 12 + dy, b, -step, bare); }
  return () => {
    if (view === 0 && !bare) { p.rect(20, 13 + dy, 8, 1, K); p.rect(23, 12 + dy, 2, 5, K); }
    if (n === 'pale') { p.px(12, 34, '#eef2ff'); p.px(14, 33, LIGHT); p.px(33, 33, LIGHT); }
    if (n === 'attack' && view === 0) { thin(p, [[8, 26], [14, 33], [24, 34], [32, 30]], WHITE, true); }
    if (n === 'attack' && view === 1) thin(p, [[10, 10], [16, 3], [26, 1], [36, 7]], WHITE, true);
    for (const y of [20, 25]) for (const x of [16, 31]) p.px(x, y, LIGHT);
  };
}

// ------------------------------------------------------------- Bell Child
const BRONZE = tone('#a87c3c');
function bell(p: Pix, q: string, bare: boolean): void | (() => void) {
  const lean = q === 'far' ? 6 : q === 'ring' ? -5 : q === 'walk' ? 2 : q === 'dash' ? -4 : 0;
  const y = 3 + (q === 'held' || q === 'hurt' ? 2 : 0);
  // The clapper hangs out below like two legs.
  const cx = 14 - lean * 0.7;
  const long = bare || q === 'far' ? 3 : 0;
  p.rect(cx - 3, y + 16, 2, 5 + long, '#5a5a6c');
  p.rect(cx + 1, y + 16, 2, 5 + long, '#4a4858');
  p.rect(cx - 5, y + 20 + long, 4, 2, '#8a8a9c');
  p.rect(cx + 1, y + 20 + long, 4, 2, '#6a6a7c');
  const T = 14 + lean;
  p.rect(T - 2, y - 2, 4, 3, BRONZE.d);
  p.poly([T - 4, y, T + 4, y, T + 6, y + 4, 14 + lean * 0.3 + 7, y + 11, 24, y + 16, 24, y + 18, 4, y + 18, 4, y + 16, 14 + lean * 0.3 - 7, y + 11, T - 6, y + 4], BRONZE.b);
  p.poly([T - 4, y, T - 1, y, T - 3, y + 5, 9 + lean * 0.3, y + 12, 7, y + 17, 4, y + 17, 4, y + 16, 14 + lean * 0.3 - 7, y + 11, T - 6, y + 4], BRONZE.ll);
  p.poly([T + 2, y, T + 4, y, T + 6, y + 4, 14 + lean * 0.3 + 7, y + 11, 24, y + 16, 24, y + 18, 19, y + 18, 18 + lean * 0.3, y + 11, T + 3, y + 5], BRONZE.d);
  p.rect(4, y + 15, 20, 1, BRONZE.dd);
  p.rect(4, y + 16, 9, 1, BRONZE.ll);
  return () => {
    const x = Math.round(14 + lean * 0.5);
    // A face, scratched in by a child, and the dent it got for it.
    p.px(17 + Math.round(lean * 0.4), y + 11, BRONZE.dd); p.px(18 + Math.round(lean * 0.4), y + 12, BRONZE.dd); p.px(18 + Math.round(lean * 0.4), y + 11, BRONZE.dd);
    if (q === 'hurt' || q === 'held') { p.rect(x - 5, y + 7, 3, 1, K); p.rect(x + 1, y + 7, 3, 1, K); p.rect(x - 2, y + 11, 3, 2, K); }
    else {
      p.rect(x - 4, y + 5, 2, 3, K); p.rect(x + 1, y + 5, 2, 3, K);
      if (q === 'giggle') { p.rect(x - 4, y + 6, 2, 1, BRONZE.b); p.rect(x + 1, y + 6, 2, 1, BRONZE.b); }
      if (q === 'ring') p.ell(x - 0.5, y + 11, 3, 2.4, K);
      else { p.px(x - 4, y + 10, K); p.rect(x - 3, y + 11, 5, 1, K); p.px(x + 2, y + 10, K); }
    }
    if (q === 'ring') for (const [a, b] of [[1, 6], [0, 10], [26, 6], [27, 10]] as const) p.rect(a, b, 1, 3, WHITE);
    if (bare) { p.line(x + 2, y + 2, x + 4, y + 7, K); p.px(x + 5, y + 8, K); p.rect(Math.round(cx) - 5, y + 21 + long, 9, 1, WHITE); p.px(2, y + 20, LIGHT); p.px(25, y + 21, LIGHT); }
    if (q === 'held') stars(p, [[5, 1], [13, 0], [20, 1]]);
  };
}

// ----------------------------------------------------------- Column Snake
const DRUM = tone('#b3a488');
const CORE = '#8a6ad0';
/** One fluted drum, its face to us. */
function drum(p: Pix, x: number, y: number, w = 8, h = 11): void {
  p.rect(x, y, w, h, DRUM.b);
  for (let i = 0; i < w; i += 2) p.rect(x, y + 1 + Math.round((i * (h - 2)) / w), w, 1, i === 0 ? DRUM.ll : i < w / 2 ? DRUM.l : DRUM.d);
  p.rect(x, y + h - 1, w, 1, DRUM.dd);
  p.rect(x, y, 1, h, DRUM.l);
  p.rect(x + w - 1, y, 1, h, DRUM.d);
}
/** The capital: its two scrolls are its eyes. */
function capital(p: Pix, x: number, y: number): void {
  p.rect(x - 1, y - 2, 13, 3, DRUM.l);
  p.rect(x - 1, y - 2, 13, 1, DRUM.ll);
  p.poly([x, y + 1, x + 11, y + 1, x + 10, y + 11, x + 2, y + 11], DRUM.b);
  p.ell(x + 1.5, y + 4, 4, 4, DRUM.l);
  p.ell(x + 9.5, y + 4, 4, 4, DRUM.b);
}
const scrolls = (p: Pix, x: number, y: number, c: string): void => { for (const dx of [1, 9]) { p.rect(x + dx - 1, y + 2, 4, 4, DRUM.dd); p.rect(x + dx, y + 3, 2, 2, c); } };
function columnSnake(p: Pix, q: string, bare: boolean): void | (() => void) {
  if (q === 'pillar' || q === 'rise') {
    // Upright it is a column again.
    const s = q === 'rise' ? 2 : 0;
    for (let i = 0; i < 5; i++) { const x = 37 - Math.round((s * (4 - i)) / 2); p.rect(x, 12 + i * 7, 11, 7, DRUM.b); p.rect(x, 12 + i * 7, 2, 7, DRUM.ll); p.rect(x + 4, 12 + i * 7, 1, 7, DRUM.d); p.rect(x + 7, 12 + i * 7, 1, 7, DRUM.d); p.rect(x + 9, 12 + i * 7, 2, 7, DRUM.d); }
    p.rect(35, 44, 15, 3, DRUM.d);
    capital(p, 36 - s - (q === 'rise' ? 1 : 0), 2);
    return () => { for (let i = 1; i < 5; i++) p.rect(37 - Math.round((s * (4 - i)) / 2), 12 + i * 7, 11, 1, q === 'rise' ? (bare ? DRUM.dd : LILAC) : DRUM.dd); scrolls(p, 36 - s - (q === 'rise' ? 1 : 0), 2, q === 'rise' ? '#ffd25a' : DRUM.d); if (q === 'rise') { p.px(30, 40, WHITE); p.px(53, 38, WHITE); } };
  }
  if (q === 'fall') {
    // Full length on the floor.
    for (let i = 0; i < 5; i++) drum(p, 13 + i * 7, 36, 8, 11);
    capital(p, 1, 35);
    return () => { for (let i = 0; i < 5; i++) p.rect(13 + i * 7, 37, 1, 9, bare ? DRUM.dd : LILAC); scrolls(p, 1, 35, '#ffd25a'); for (const [x, y] of [[0, 31], [8, 30], [20, 32], [32, 31], [48, 44], [50, 40]] as const) p.rect(x, y, 3, 1, '#e8e2f0'); };
  }
  if (bare || q === 'stunned') {
    // The light has gone out of its joints: they lie about, the head looks for them.
    const h = q === 'walk' ? 1 : 0;
    drum(p, 34, 35 - h, 8, 11);
    p.poly([45, 47, 45, 39, 55, 37, 57, 44], DRUM.d);
    p.poly([45, 41, 55, 37, 57, 41, 46, 44], DRUM.b);
    drum(p, 60, 36 + h, 8, 11);
    capital(p, 21, 33 + (q === 'hurt' ? 1 : 0) - h);
    return () => { if (q === 'hurt' || q === 'stunned') daze(p, 25, 38); else scrolls(p, 21, 33 - h, '#e8c070'); p.px(43, 44, DRUM.dd); p.px(58, 45, DRUM.dd); };
  }
  const n = q.startsWith('five') ? 4 : 5;
  const w = q === 'walk' || q === 'five2' ? 1 : 0;
  const shove = q === 'bowl' ? 3 : 0;
  const x0 = 20 - (q === 'hurt' ? -2 : 0);
  const at = (i: number): [number, number] => [x0 + 12 + i * 8 - shove, 36 - Math.round((1 + Math.sin(i * 1.7 + w * 1.6)) * 1.6)];
  for (let i = n - 1; i >= 0; i--) drum(p, ...at(i));
  // The last one drags.
  p.poly([x0 + 12 + n * 8 - shove, 42, x0 + 18 + n * 8 - shove, 46, x0 + 12 + n * 8 - shove, 47], DRUM.d);
  const hy = q === 'bowl' ? 28 : 32 - w;
  capital(p, x0, hy);
  if (q === 'bowl') { p.ball(12, 40, 6.6, 6.6, DRUM.b, DRUM.d, DRUM.ll); }
  return () => {
    for (let i = 0; i < n; i++) { const [x, y] = at(i); p.rect(x, y + 1, 1, 9, CORE); p.px(x, y + 4, LILAC); }
    if (q === 'hurt') daze(p, x0 + 4, hy + 5);
    else scrolls(p, x0, hy, q === 'bowl' ? '#ffd25a' : '#e8c070');
    if (q === 'bowl') { p.ell(12, 40, 2.4, 2.4, DRUM.d); p.px(3, 46, WHITE); p.px(20, 46, WHITE); }
  };
}

// ----------------------------------------------------------- Lost Doorway
function doorway(p: Pix, q: string): void | (() => void) {
  const s = tone('#9076bc');
  const T = '#1fb0a0';
  const M = '#d0389a';
  const dy = q === 'walk' ? -1 : 0;
  const w = q === 'walk' ? 1 : 0;
  const sp = q === 'attack' ? 2 : 0;
  p.rect(3 - sp + 1, 9 + dy, 6, 19 - w, s.b); p.rect(4 - sp, 9 + dy, 2, 19 - w, s.l); p.rect(20 + sp, 9, 6, 19, s.b); p.rect(24 + sp, 9, 2, 19, s.d);
  p.poly([3 - sp, 10 + dy, 6, 3 + dy, 15, 0 + dy, 24, 3, 27 + sp, 10, 20 + sp, 11, 18, 7, 15, 6 + dy, 12, 7 + dy, 10 - sp, 11 + dy], s.b);
  p.poly([3 - sp, 10 + dy, 6, 3 + dy, 15, 0 + dy, 15, 2 + dy, 8, 5 + dy, 5 - sp, 10 + dy], s.ll);
  p.rect(2 - sp + 1, 27 - w, 8, 3, s.d); p.rect(19 + sp, 27, 8, 3, s.dd);
  for (const y of [14, 20]) { p.rect(4 - sp, y + dy, 6, 1, s.dd); p.rect(20 + sp, y, 6, 1, s.dd); }
  p.rect(13, 0 + dy, 4, 5, s.ll); p.px(14, 2 + dy, T); p.px(15, 3 + dy, M);
  const shut = q === 'shut' || q === 'hurt';
  if (shut) { p.rect(10, 8, 10, 21, '#8a5f4a'); p.rect(10, 8, 2, 21, '#b08066'); p.rect(15, 8, 1, 21, '#4a3030'); for (const y of [12, 18, 24]) p.rect(11, y, 8, 1, '#4a3030'); }
  else {
    for (let y = 6 + dy; y < 29; y++) for (let x = 10 - sp; x < 20 + sp; x++) if (!p.get(x, y)) p.px(x, y, hash(x, y, 4) < 0.07 ? '#8a78b8' : y > 20 ? '#2a1c48' : '#1c1330');
    // Both wings of the door stand open against the posts.
    if (q === 'attack' || q === 'open') { p.poly([10 - sp, 7, 5 - sp, 9, 5 - sp, 31, 10 - sp, 28], '#8a5f4a'); p.poly([20 + sp, 7, 25 + sp, 9, 25 + sp, 31, 20 + sp, 28], '#6a4436'); }
    if (q === 'crack') { p.rect(10, 8, 3, 21, '#8a5f4a'); p.rect(17, 8, 3, 21, '#6a4436'); }
  }
  return () => {
    if (shut) { p.px(13, 18, GOLD); if (q === 'hurt') { p.rect(12, 15, 2, 1, K); p.rect(17, 15, 2, 1, K); } else p.rect(16, 19, 3, 1, K); return; }
    if (q === 'hidden') return;
    const y = 14 + dy;
    const wide = q === 'wind' ? 1 : 0;
    if (q === 'crack') { p.rect(13, y - 1, 4, 3, WHITE); p.rect(14, y - 1, 2, 3, T); return; }
    if (q === 'open') { p.ell(15, y, 4.4, 2.4, WHITE); p.px(12, y - 1, K); p.px(17, y, K); stars(p, [[8, 4], [15, 2], [21, 4]]); return; }
    p.ell(15, y, 4.4, 2.6 + wide, WHITE); p.ell(15, y, 1.8, 2.2, q === 'wind' ? M : T); p.px(15, y, K); p.px(14, y, K);
    if (q === 'attack') for (const [a, b, x2, y2] of [[12, 21, 4, 30], [15, 21, 15, 31], [18, 21, 26, 30]] as const) { for (let i = 0; i < 5; i++) p.px(a + ((x2 - a) * i) / 5, b + ((y2 - b) * i) / 5, i % 2 ? LILAC : WHITE); }
    if (q === 'wind') { p.rect(10, 19, 2, 9, '#ffe08a'); p.rect(18, 19, 2, 9, '#ffe08a'); p.rect(12, 26, 6, 2, '#ffe08a'); }
    if (q === 'draw') { for (const [x, yy] of [[2, 24], [6, 29], [24, 29], [27, 23], [15, 30]] as const) p.rect(x, yy, 2, 1, WHITE); p.ell(15, 23, 3, 3, K); }
    p.line(10 - sp, 24, 10 - sp, 28, T); p.line(19 + sp, 24, 19 + sp, 28, M);
  };
}

const VIEW = ['', '_walk', '_wind', '_pale', '_attack', '_apart', '_attack2'];
export const FOES: FoePainter[] = [
  { id: 'd08_phase_mite', w: 24, h: 22, shadow: 6, noShadow: ['line'], poses: ['rest', 'walk', 'wave', 'wind', 'upper', 'whole', 'line', 'hurt'], paint: tornSnag },
  { id: 'd08_veil_acolyte', w: 44, h: 40, shadow: 8, poses: ['rest', 'walk', 'lift', 'hang', 'back', 'sweep', 'hurt'], paint: lamplighter },
  {
    id: 'd08_riftbound_sentinel', w: 48, h: 36, shadow: 14, bare: true,
    poses: ['rest', 'walk', 'wind', 'pale', 'attack', 'apart', 'attack2', 'hurt', ...VIEW.map((v) => `front${v}`), ...VIEW.map((v) => `back${v}`)],
    paint: sentinel,
  },
  { id: 'd08_echo_wisp', w: 28, h: 30, shadow: 6, bare: true, poses: ['rest', 'walk', 'giggle', 'far', 'ring', 'dash', 'held', 'hurt'], paint: bell },
  { id: 'd08_fracture_golem', w: 84, h: 48, shadow: 20, bare: true, noShadow: ['pillar', 'rise'], poses: ['rest', 'walk', 'pillar', 'bowl', 'rise', 'fall', 'five', 'five2', 'hurt', 'stunned'], paint: columnSnake },
  { id: 'd08_gloom_eye', w: 30, h: 32, shadow: 9, poses: ['rest', 'hidden', 'crack', 'walk', 'wind', 'draw', 'attack', 'open', 'shut', 'hurt'], paint: doorway },
];
export const THINGS: ThingPainter[] = [
  { id: 'snag_lower', w: 20, h: 12, frames: 2, paint(p, f) { lowerJaw(p, 10, 3, f); return () => { p.px(6, 2, LILAC); p.px(12, 1, LILAC); }; } },
  { id: 'sky_lamp', w: 13, h: 20, frames: 4, paint(p, f) { lamp(p, 6, 5, f < 3); p.line(6, 1, 6, 3, '#6a5a3a'); return () => { if (f === 1 || f === 3) { p.px(1, 6, WHITE); p.px(11, 6, WHITE); p.px(6, 13, GOLD); } if (f === 2) { p.rect(3, 4, 7, 7, '#ffffff'); p.px(1, 7, GOLD); p.px(11, 7, GOLD); p.px(6, 2, GOLD); } }; } },
  { id: 'drum', w: 17, h: 15, frames: 4, paint(p, f) { p.ball(8.5, 7.5, 6.6, 6.4, DRUM.b, DRUM.d, DRUM.ll); return () => { p.ell(8.5, 7.5, 2.6, 2.6, DRUM.d); const a = [[8, 2], [13, 7], [8, 12], [3, 7]][f]!; p.rect(a[0]!, a[1]!, 2, 2, DRUM.dd); p.px(8, 7, CORE); }; } },
  { id: 'tall_hat', w: 18, h: 14, frames: 2, paint(p, f) { p.rect(5 + f, 1, 8, 10, COAT.b); p.rect(5 + f, 1, 2, 10, COAT.l); p.rect(5 + f, 8, 8, 2, '#8a3a5a'); p.rect(1 + f, 11, 15, 2, COAT.b); p.rect(1 + f, 11, 6, 1, COAT.ll); } },
];
