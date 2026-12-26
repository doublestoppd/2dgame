// Pictures of region 3, the crossroads and the plains: the great mill, the
// standing stones, a trunk wide enough to walk through, sheep, a hare, white
// water. Large pictures are painted whole and cut into tiles <name>_<column><row>
// (sizes in src/core/tileset.ts, PLAINS_PICTURES).

import { PLAINS_PICTURES } from '../../core/tileset';
import { groundShadow, rim } from './creatures';
import { hash, K, Pix } from './draw';
import { OBJECTS } from './objects';
import { TILE_PAINTERS as T, TILE_TOPS, TILE_VARIANTS } from './tiles';

const WOOD = '#a5784c', WOODL = '#d2a877', WOODD = '#6b4a2f', WOODK = '#46301f';
const CREAM = '#f8eccc', LIME = '#e6d5a1', LIMED = '#c9b488', LIMEK = '#9f8a62';
const ROCK = '#99958b', ROCKL = '#c4bfae', ROCKD = '#6f6b66', ROCKK = '#4a4748';

function large(name: string, paint: (p: Pix, f: number) => void): void {
  const [, w, h, frames = 1] = PLAINS_PICTURES.find(([id]) => id === name)!;
  const whole = Array.from({ length: frames }, (_, f) => { const p = new Pix(w * 16, h * 16); paint(p, f); return p; });
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    T[`${name}_${i}${j}`] = (p, f) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, whole[f % frames]!.get(i * 16 + x, j * 16 + y)); };
  }
}
const shade = (p: Pix, x: number, y: number, w: number): void => { for (let i = 0; i < w; i++) if (p.get(x + i, y) === null) p.px(x + i, y, 'rgba(21,15,31,0.28)'); };

// ---------------------------------------------------------------- the great mill
large('mill', (p, f) => {
  // a stout tower on a stone foot
  p.poly([17, 60, 22, 24, 42, 24, 47, 60], LIME);
  for (let y = 24; y < 60; y++) {
    const l = Math.round(22 - ((y - 24) * 5) / 36), r = Math.round(42 + ((y - 24) * 5) / 36);
    p.rect(l, y, 2, 1, CREAM);
    p.rect(r - 9, y, 9, 1, LIMED);
    p.rect(r - 3, y, 3, 1, LIMEK);
    if (y % 6 === 0) for (let x = l + 2; x < r - 2; x++) if (hash(x >> 2, y, 5) < 0.45) p.px(x, y, LIMED);
  }
  p.rect(16, 57, 32, 5, ROCK); p.rect(16, 57, 32, 1, ROCKL); p.rect(16, 61, 32, 1, ROCKK); for (const x of [22, 30, 38, 44]) p.rect(x, 58, 1, 3, ROCKD);
  // the cap
  p.poly([19, 25, 32, 6, 45, 25], '#8c3a34'); p.poly([19, 25, 32, 6, 33, 25], '#b8493c'); p.line(31, 8, 21, 23, '#e0735a'); p.rect(19, 25, 26, 2, '#5e2a2c');
  for (const y of [13, 18, 22]) for (let x = 20; x < 44; x++) if (p.get(x, y) !== null && x % 3 === 0) p.px(x, y, '#6e2f2e');
  // door and windows
  p.rect(27, 46, 11, 12, WOODK); p.rect(28, 47, 9, 11, WOODD); p.rect(32, 47, 1, 11, WOODK); p.rect(28, 47, 1, 11, WOOD); p.rect(26, 45, 13, 1, WOODL); p.px(35, 52, '#e0c070');
  p.rect(21, 58, 23, 1, ROCKL);
  for (const [x, y] of [[23, 34], [38, 34], [30, 38]] as const) { p.rect(x, y, 4, 5, WOODK); p.rect(x + 1, y + 1, 2, 3, '#4a6fa5'); p.px(x + 1, y + 1, '#abdcd8'); }
  // Three sails; of the fourth only a splintered spar is left.
  const [cx, cy] = [32, 23];
  for (let a = 0; a < 4; a++) {
    const an = (Math.PI / 2) * a + (f ? Math.PI / 4 : 0.12);
    const [ax, ay] = [Math.sin(an), -Math.cos(an)];
    const [bx, by] = [-ay, ax];
    const gone = a === 1;
    if (!gone) for (let t = 7; t <= 23; t += 0.5) for (let j = 1.5; j <= 7.5; j += 0.5) {
      const edge = j >= 7 || t >= 22.5 || Math.round(t) % 5 === 2;
      p.px(cx + ax * t + bx * j, cy + ay * t + by * j, edge ? '#a8895c' : j > 5 ? '#e0cfa4' : CREAM);
    }
    for (let t = 0; t <= (gone ? 9 : 23); t += 0.5) { p.px(cx + ax * t, cy + ay * t, WOODD); p.px(cx + ax * t + bx, cy + ay * t + by, WOODK); }
    if (gone) p.px(cx + ax * 10 + bx * 2, cy + ay * 10 + by * 2, WOODL);
  }
  p.ell(cx, cy, 2.6, 2.6, WOODK); p.rect(cx - 1, cy - 1, 2, 2, '#e0c070');
  p.outline();
  shade(p, 18, 63, 34);
});

// The sail that is missing up there.
large('sail', (p) => {
  for (let t = 0; t <= 27; t += 0.5) {
    const x = 2 + t, y = 12.5 - t * 0.28;
    if (t > 7 && !(t > 17 && t < 19)) for (let j = 1.5; j <= 7; j += 0.5) if (!(t > 12 && t < 16 && j > 3.5) && !(t > 24 && j > 5)) p.px(x - j * 0.25, y - j, j >= 6.5 || Math.round(t) % 5 === 2 ? '#a8895c' : CREAM);
    p.px(x, y, WOODD); p.px(x, y + 1, WOODK);
  }
  p.outline();
  shade(p, 4, 14, 22);
});

// ---------------------------------------------------------------- a water wheel, stopped, two paddles gone
large('wheel', (p) => {
  const [cx, cy] = [16, 16];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    const a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx);
    const broken = a > 0.15 && a < 0.75;
    if (d < 12.2 && d > 9.6 && !broken) p.px(x, y, d > 11.2 ? WOODD : y < cy ? WOODL : WOOD);
    else if (d < 2.8) p.px(x, y, d < 1.5 ? '#c9bca1' : WOODK);
    else if (d <= 9.8) { const s = ((a + Math.PI * 2) % (Math.PI / 4)) * d; if (s < 1.7) p.px(x, y, s < 0.8 ? WOODL : WOODD); }
  }
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI / 6) * i + 0.1;
    if (i === 1 || i === 2) continue;
    for (let t = 11.5; t < 15.4; t += 0.5) for (let s = -1.2; s <= 1.2; s += 0.6) p.px(cx + Math.cos(a) * t - Math.sin(a) * s, cy + Math.sin(a) * t + Math.cos(a) * s, s < 0 ? WOODL : WOODD);
  }
  for (const [x, y] of [[5, 22], [8, 26], [20, 28], [7, 9]] as const) { p.px(x, y, '#6fa857'); p.px(x + 1, y, '#4f8048'); }
  p.outline();
  for (let x = 3; x < 30; x++) if (x % 5 < 3) p.px(x, 31, '#e3f6f0');
});

// ---------------------------------------------------------------- a cart: one wheel off, one corner on the road (Hazel's is full of turnips)
const brokenCart = (turnips: boolean) => (p: Pix): void => {
  const wheel = (cx: number, cy: number, r: number): void => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
      if (d > r) continue;
      if (d > r - 1.35) p.px(x, y, dx + dy < 0 ? WOODL : WOOD);
      else if (d < 1.2) p.px(x, y, '#c9bca1');
      else p.px(x, y, Math.abs(dx) < 0.6 || Math.abs(dy) < 0.6 ? WOODL : '#3a2a26');
    }
  };
  // the load inside, then the near side of the box, sunk at the left where the wheel is missing
  const turnip = (x: number, y: number): void => { if (!turnips) return; p.rect(x, y, 4, 3, '#f4ead6'); p.rect(x, y, 4, 1, '#b45fa0'); p.px(x + 3, y + 1, '#d9b3cf'); p.px(x + 1, y - 1, '#6fa857'); p.px(x + 2, y - 2, '#8fcf6a'); };
  turnip(3, 5); turnip(8, 3); turnip(13, 2);
  p.poly([1, 8, 18, 4, 19, 8, 3, 13], WOOD);
  p.line(1, 8, 18, 4, WOODL);
  p.line(2, 11, 19, 6, WOODD); p.line(3, 13, 19, 7, WOODK);
  for (const [x, y] of [[5, 7], [11, 6], [17, 4]] as const) p.line(x, y, x + 1, y + 4, WOODK);
  // the shaft, pointing at the sky
  p.line(18, 5, 22, 1, WOODL); p.line(18, 6, 23, 1, WOODD);
  wheel(14.5, 10.5, 4.6);
  // the bare end of the axle, and the wheel that was on it
  p.rect(4, 10, 2, 2, '#c9bca1');
  wheel(26, 9.5, 5.6);
  turnip(6, 12); turnip(18, 12);
  p.outline();
  shade(p, 2, 15, 29);
};
large('cart_down', brokenCart(false));
large('cart_turnips', brokenCart(true));
// ---------------------------------------------------------------- a patched sail hung out between two posts, dripping
large('washing', (p, f) => {
  for (const x of [1, 44]) { p.rect(x, 1, 3, 14, WOOD); p.rect(x, 1, 1, 14, WOODL); p.rect(x + 2, 1, 1, 14, WOODK); }
  p.line(3, 2, 45, 2, '#e6d5a1');
  for (let x = 4; x < 44; x++) {
    // It hangs in soft folds, longer in the middle.
    const h = 11 + Math.round(Math.sin(((x - 4) / 39) * Math.PI) * 1.6), fold = Math.sin(x * 0.55);
    for (let y = 2; y < h; y++) p.px(x, y, fold > 0.6 ? '#ffffff' : fold < -0.55 ? LIMED : CREAM);
    p.px(x, h, LIMEK);
  }
  // his patches: one square, one that used to be a sock
  p.rect(10, 5, 6, 5, '#c4553f'); for (const x of [10, 12, 14]) { p.px(x, 4, WOODK); p.px(x + 1, 10, WOODK); }
  p.rect(29, 4, 3, 6, '#4a6fa5'); p.rect(29, 8, 6, 2, '#4a6fa5'); p.rect(29, 5, 3, 1, '#e6d5a1'); p.rect(29, 7, 3, 1, '#e6d5a1');
  for (const x of [8, 18, 28, 38]) p.rect(x, 1, 2, 3, WOODD);
  p.outline();
  for (const [x, y] of f ? [[13, 14], [33, 15]] as const : [[22, 14], [40, 14]] as const) p.px(x, y, '#8fd0e8');
  shade(p, 4, 15, 40);
});
const fish = (p: Pix, x: number, y: number, flip: boolean): void => p.stamp(flip ? ['..bbb..', 'tbBBBb.', '.bwwwkb', 't.bbb..'] : ['..bbb..', '.bBBBbt', 'bkwwwb.', '..bbb.t'], { b: '#5f8fb5', B: '#9cc6dc', w: '#e3f1f2', k: K, t: '#3f6a92' }, x, y);
T.fish_loose = (p, _f, v = 0) => {
  if (v === 1) { fish(p, 1, 3, true); fish(p, 7, 9, false); } else if (v === 2) fish(p, 5, 6, true); else { fish(p, 7, 2, false); fish(p, 2, 8, true); }
  p.outline('#33475c');
};
TILE_VARIANTS.fish_loose = 3;

// ---------------------------------------------------------------- standing stones: rough, leaning, taller than a man
const menhir = (lit: boolean): Pix => {
  const p = new Pix(16, 32);
  p.poly([2, 30, 2, 14, 4, 6, 7, 3, 11, 4, 13, 9, 14, 20, 14, 30], ROCK);
  for (let y = 3; y < 30; y++) for (let x = 1; x < 15; x++) {
    if (p.get(x, y) === null) continue;
    const n = hash(x >> 1, y >> 2, 71);
    if (x > 10) p.px(x, y, n < 0.3 ? ROCKK : ROCKD); else if (x < 5 || y < 6) p.px(x, y, n < 0.65 ? ROCKL : ROCK); else if (n < 0.14) p.px(x, y, ROCKD);
  }
  p.line(8, 4, 7, 9, ROCKD); p.line(7, 9, 9, 12, ROCKD);
  const cut = lit ? '#8ff0ea' : ROCKK, core = lit ? '#e6fffb' : '#5e5a58';
  p.ell(7.5, 17, 3.4, 3.4, cut); p.ell(7.5, 17, 2, 2, lit ? '#3f9aa3' : ROCK); p.rect(7, 16, 1, 2, core); p.rect(7, 21, 1, 5, cut); p.px(6, 23, cut); p.px(8, 23, cut);
  for (const [x, y] of [[2, 28], [3, 29], [5, 28], [11, 29], [12, 28], [4, 27]] as const) p.px(x, y, '#6fa857');
  p.outline();
  for (let x = 1; x < 16; x++) if (p.get(x, 31) === null || x > 14) p.px(x, 31, 'rgba(21,15,31,0.3)');
  return p;
};
const [stone, stoneLit] = [menhir(false), menhir(true)];
const cut = (src: Pix, oy: number) => (p: Pix): void => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, src.get(x, y + oy)); };
T.menhir = cut(stone, 16);
T.menhir_lit = cut(stoneLit, 16);
T.menhir_top = cut(stone, 0);

// ---------------------------------------------------------------- the birch among the oaks
const birch = (hollow: boolean): Pix => {
  const p = new Pix(16, 32);
  p.rect(5, 17, 6, 14, '#f1ede0'); p.rect(9, 17, 2, 14, '#c9c4b8'); p.px(4, 30, '#f1ede0'); p.px(11, 30, '#c9c4b8'); p.px(3, 31, '#d8d2c4');
  for (const [x, y, w] of [[5, 20, 2], [8, 22, 3], [5, 25, 1], [9, 27, 2], [6, 29, 2]] as const) p.rect(x, y, w, 1, '#3b3640');
  const L = ['#7a9a4a', '#a9c45c', '#d6e07e', '#f3efa8'] as const;
  for (const [cx, cy, r] of [[8, 5, 4.4], [4.6, 9, 3.7], [11.4, 9, 3.7], [8, 11, 5], [4.6, 14.5, 3.6], [11.4, 14.5, 3.6], [8, 16, 4]] as const)
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const nx = (x + 0.5 - cx) / r, ny = (y + 0.5 - cy) / r;
      if (nx * nx + ny * ny > 1) continue;
      const lit = -(nx * 0.55 + ny * 0.85) + (hash(x, y, 31) - 0.5) * 0.6;
      p.px(x, y, lit > 0.55 ? L[3] : lit > 0 ? L[2] : lit > -0.6 ? L[1] : L[0]);
    }
  if (hollow) { p.ell(7.6, 25, 2.4, 3.6, K); p.px(6, 22, '#8a7f74'); p.px(9, 28, '#8a7f74'); }
  p.outline('#3a3a30');
  return p;
};
const young = birch(true);
T.birch = cut(young, 16);
T.birch_canopy = cut(young, 0);
TILE_TOPS.birch = 'birch_canopy';

// ---------------------------------------------------------------- one trunk, lying down
const bark = (p: Pix, y0: number, y1: number, light: number, seed: number): void => {
  for (let y = y0; y <= y1; y++) for (let x = 0; x < 16; x++) {
    const u = (y - y0) / Math.max(1, y1 - y0) + light;
    const n = hash((x + seed * 3) >> 2, y, seed);
    p.px(x, y, n < 0.13 ? WOODK : u < 0.25 ? (n > 0.6 ? WOODL : WOOD) : u < 0.7 ? (n > 0.8 ? WOODL : '#8a6240') : u < 1.1 ? (n > 0.8 ? '#8a6240' : WOODD) : (n > 0.7 ? WOODD : WOODK));
  }
};
const knots = (p: Pix, v: number): void => { if (v === 1) { p.ell(8, 9, 2.6, 1.8, WOODK); p.ell(8, 9, 1.4, 0.9, '#8a6240'); } if (v === 2) for (const [x, y] of [[3, 6], [4, 6], [5, 7], [10, 5], [11, 5], [12, 6]] as const) { p.px(x, y, '#6fa857'); p.px(x, y - 1, '#a5dc84'); } };
T.trunk = (p, _f, v = 0) => { bark(p, 4, 15, 0, 41 + v); p.rect(0, 4, 16, 1, '#9ccf7a'); for (let x = 0; x < 16; x++) if (hash(x >> 1, v, 44) < 0.5) p.px(x, 5, '#6fa857'); p.rect(0, 3, 16, 1, K); knots(p, v); };
T.trunk_top = (p, _f, v = 0) => { bark(p, 0, 15, 0.35, 51 + v); knots(p, v); };
T.trunk_low = (p, _f, v = 0) => { bark(p, 0, 11, 0.7, 61 + v); p.rect(0, 12, 16, 1, K); for (let x = 0; x < 16; x++) if (hash(x, v, 64) < 0.75) p.px(x, 13, 'rgba(21,15,31,0.35)'); };
for (const id of ['trunk', 'trunk_top', 'trunk_low']) TILE_VARIANTS[id] = 3;
/** The sawn end, three tiles high: a ring of pale wood round the dark. */
const trunkEnd = (row: number, flip: boolean) => (p: Pix): void => {
  const q = new Pix(16, 48);
  const rows: [string, number][] = [['trunk', 0], ['trunk_top', 1], ['trunk_low', 2]];
  for (const [id, n] of rows) { const b = new Pix(16, 16); T[id]!(b, 0, 0); for (let y = 0; y < 16; y++) for (let x = 7; x < 16; x++) q.px(x, n * 16 + y, b.get(x, y)); }
  q.ell(7, 24, 6.5, 20.5, K); q.ell(7, 24, 5.8, 19.6, '#d9b684'); q.ell(7.4, 24, 5, 17.6, '#b9905c'); q.ell(7.5, 24, 4.6, 16.4, '#e6cfa0'); q.ell(7.8, 24, 4, 14.2, WOODK); q.ell(8.4, 24.5, 3.3, 13, '#17100e');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(flip ? 15 - x : x, y, q.get(x, y + row * 16));
};
T.trunk_in = (p) => { p.fill('#2c1f18'); for (let i = 0; i < 16; i++) p.px(hash(i, 1, 66) * 16, 5 + hash(i, 2, 66) * 10, i % 3 ? '#46301f' : '#6b4a2f'); p.dither(0, 0, 16, 4, '#17100e'); };
for (const [side, flip] of [['w', false], ['e', true]] as const) { T[`trunk_n${side}`] = trunkEnd(0, flip); T[`trunk_hole_${side}`] = trunkEnd(1, flip); T[`trunk_s${side}`] = trunkEnd(2, flip); }

// ---------------------------------------------------------------- water and the bridge
T.foam = (p, f, v = 0) => {
  const y = v === 1 ? 9 : 6;
  for (let i = 0; i < 3; i++) {
    const o = (f * 2 + i * 5) % 8, yy = y + (i - 1) * 4;
    for (let x = 0; x < 13 - i * 2; x++) { const h = x < 3 ? 2 : 1; p.rect((x + o) % 16, yy + Math.round(Math.sin((x + o) * 0.9)), 1, h, x % 5 === 4 ? '#abdcd8' : '#f4fffb'); }
  }
  for (let i = 0; i < 5; i++) p.px((hash(i, v, 81) * 16 + f * 3) % 16, hash(i, v, 82) * 16, '#ffffff');
};
TILE_VARIANTS.foam = 2;
T.parapet = (p) => {
  p.rect(0, 7, 16, 9, ROCK); p.rect(0, 7, 16, 2, ROCKL); p.rect(0, 6, 16, 1, K); p.rect(0, 9, 16, 1, ROCKD); p.rect(0, 15, 16, 1, ROCKK);
  p.rect(4, 10, 1, 5, ROCKD); p.rect(11, 10, 1, 5, ROCKD); p.rect(0, 12, 4, 1, ROCKD); p.rect(5, 12, 6, 1, '#8a867c');
  p.rect(6, 4, 4, 4, ROCKL); p.rect(6, 7, 4, 1, ROCKD); p.rect(6, 3, 4, 1, K); p.rect(5, 4, 1, 3, K); p.rect(10, 4, 1, 3, K);
};
T.arch = (p) => {
  p.rect(0, 0, 16, 16, ROCK); p.rect(0, 0, 16, 3, ROCKL); p.rect(0, 3, 16, 1, ROCKK); p.rect(0, 4, 2, 12, ROCKL); p.rect(14, 4, 2, 12, ROCKD);
  p.ell(8, 12, 6.4, 7, ROCKD); p.ell(8, 13, 5.4, 6.4, '#1b2a3e'); p.rect(3, 13, 10, 3, '#24466b');
  for (const x of [4, 8, 10]) p.px(x, 14, '#4a82ad');
  p.px(7, 6, ROCKL); p.px(8, 6, ROCKL);
};

// ---------------------------------------------------------------- creatures that belong to the toys
T.sheep = (p, _f, v = 0) => {
  for (const x of [4, 6, 10, 12]) p.rect(x, 12, 1, 3, '#3b3640');
  for (const [x, y, r] of [[5, 8, 3.4], [9, 7, 3.7], [12, 9, 3], [8, 10, 3.6]] as const) p.ball(x, y, r, r * 0.85, '#f1ede0', '#c4bba6', '#ffffff');
  p.ell(3, 8, 2.1, 2.6, '#4a4048'); p.px(2, 7, '#ffffff'); p.px(1, 6, '#4a4048'); p.px(5, 6, '#4a4048'); p.px(2, 5, '#f1ede0'); p.px(3, 5, '#f1ede0');
  if (v === 1) p.mirror();
  p.outline();
  shade(p, 2, 15, 12);
};
TILE_VARIANTS.sheep = 2;
T.hare = (p) => {
  // on top of the wall: the wall is drawn with him
  T.stone_wall!(p, 0, 0);
  const q = new Pix(16, 16);
  q.ell(8.5, 10, 4, 3.8, '#b98d5c'); q.ell(5.5, 6.5, 2.4, 2.2, '#b98d5c'); q.rect(5, 0, 1, 5, '#b98d5c'); q.rect(7, 1, 1, 5, '#8f6a42'); q.px(5, 0, '#4a3a2c'); q.px(7, 1, '#4a3a2c');
  q.px(4, 6, K); q.ell(8, 11, 2, 2, '#e6cfa0'); q.rect(12, 10, 2, 2, '#f8eccc'); q.rect(5, 13, 6, 1, '#8f6a42'); q.px(3, 7, '#f1a6b4');
  q.outline();
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = q.get(x, y); if (c) p.px(x, y, c); }
};

// ---------------------------------------------------------------- field things
T.turnip = (p, _f, v = 0) => {
  for (const [x, y] of [[4, v ? 7 : 6], [11, v ? 6 : 8]] as const) {
    p.ell(x + 0.5, y + 4.5, 3, 2.8, '#f1e4d8'); p.rect(x - 2, y + 2, 5, 2, '#b0628e'); p.px(x - 1, y + 2, '#d893b4'); p.px(x, y + 7, '#c9bca1');
    for (const d of [-3, -1, 1, 3]) { p.line(x, y + 1, x + d, y - 3 + Math.abs(d), d < 0 ? '#8cc070' : '#4f8f4a'); p.px(x + d, y - 4 + Math.abs(d), '#5f9a4e'); }
  }
  p.outline();
};
TILE_VARIANTS.turnip = 2;
T.turnip_giant = (p) => {
  p.ball(8, 10, 7, 5.6, '#f1e4d8', '#c9b0a4', '#ffffff'); for (let x = 1; x < 15; x++) for (let y = 4; y < 9; y++) if (p.get(x, y) && y < 8 + (x % 2)) p.px(x, y, x < 6 ? '#d893b4' : x > 11 ? '#8a4a72' : '#b0628e');
  for (const [d, c] of [[-5, '#5f9a4e'], [-2, '#8cc070'], [1, '#6fa857'], [4, '#4f8f4a']] as const) { p.line(8, 5, 8 + d, 1, c); p.line(9, 5, 9 + d, 1, c); p.px(8 + d, 0, '#8cc070'); }
  p.outline();
};
T.ruts = (p) => { for (let y = 0; y < 16; y++) for (const x of [0, 13]) { const w = hash(y >> 2, x, 91) < 0.4 ? 1 : 0; p.rect(x + w, y, 2, 1, '#c4aa74'); p.px(x + w + 2, y, '#efe0b4'); } for (const [x, y] of [[6, 4], [8, 11]] as const) { p.px(x, y, '#7fae58'); p.px(x + 1, y - 1, '#a5c46e'); p.px(x + 2, y, '#7fae58'); } };
T.roots_hang = (p) => { for (const [x, n, d] of [[2, 8, 1], [5, 11, -1], [8, 6, 1], [11, 10, 1], [14, 7, -1]] as const) for (let i = 0; i < n; i++) p.px(x + (i % 4 === 3 ? d : 0) + Math.floor(i / 5) * d, i, i < n / 2 ? WOODD : WOOD); };
T.kite_string = (p) => { for (let x = 0; x < 16; x++) p.px(x, 5 + Math.round(Math.sin((Math.PI * x) / 15) * 2), '#fff6e0'); for (const [x, y, c] of [[4, 8, '#c4493e'], [11, 8, '#4a8db5']] as const) { p.rect(x - 1, y, 3, 2, c); p.px(x, y + 2, c); } };

// ---------------------------------------------------------------- what the wand knocks apart, each with its own look
type Paint = (p: Pix) => void;
const brush = (look: string, paint: Paint): void => { OBJECTS[`obstacle:brush:${look}`] = { w: 16, h: 16, frames: 1, paint: (p) => { paint(p); rim(p); groundShadow(p, 8, 7); } }; };
brush('sheaf', (p) => {
  // a bale gone grey, its cord burst, straw standing out of it
  p.rect(1, 6, 14, 8, '#a88c52'); p.rect(1, 6, 14, 1, '#cdb478'); p.rect(1, 13, 14, 1, '#66522e');
  for (let y = 7; y < 13; y++) for (let x = 2; x < 14; x++) { const n = hash(x, y >> 1, 101); if (n < 0.3) p.px(x, y, '#80683a'); else if (n > 0.85) p.px(x, y, '#d8c48c'); }
  for (const [x, y, d] of [[3, 6, -2], [6, 6, -1], [8, 6, 1], [11, 6, 2], [13, 7, 2]] as const) { p.line(x, y, x + d, y - 4, '#d8c48c'); p.px(x + d, y - 5, '#f1e0a8'); }
  p.line(5, 7, 4, 12, '#5a4a30'); p.line(4, 12, 7, 14, '#5a4a30'); p.px(10, 9, '#6fa857'); p.px(11, 8, '#8cc070');
});
brush('drift', (p) => {
  const g = '#a89a84', l = '#d8ccb4', d = '#6f6456';
  for (const [x0, y0, x1, y1] of [[1, 13, 14, 11], [2, 10, 13, 14], [3, 12, 12, 5], [1, 8, 13, 9], [4, 4, 10, 12], [14, 5, 6, 10]] as const) { p.line(x0, y0, x1, y1, l); p.line(x0, y0 + 1, x1, y1 + 1, g); p.line(x0, y0 + 2, x1, y1 + 2, d); }
  p.px(6, 6, '#6fa857'); p.px(7, 7, '#4f8048'); p.px(12, 9, '#6fa857');
});
brush('hollow', (p) => {
  // the lower trunk with bark grown over the hole
  p.rect(5, 1, 6, 14, '#f1ede0'); p.rect(9, 1, 2, 14, '#c9c4b8'); p.rect(4, 13, 8, 2, '#d8d2c4');
  p.ell(7.5, 8.5, 2.6, 3.8, '#8a7f74'); p.line(6, 6, 9, 11, '#3b3640'); p.line(9, 6, 6, 11, '#3b3640'); p.line(7, 5, 7, 12, '#c9bca1');
});
brush('weeds', (p) => {
  p.rect(0, 9, 16, 5, ROCKD); p.rect(0, 9, 16, 1, ROCKL); p.rect(5, 10, 1, 4, ROCKK); p.rect(11, 10, 1, 4, ROCKK);
  for (const [x, y] of [[2, 5], [5, 3], [8, 5], [11, 2], [13, 6], [4, 9], [9, 10], [12, 11]] as const) { p.ell(x, y, 2, 1.7, '#8fbf5e'); p.px(x, y - 1, '#d3e59a'); p.px(x + 1, y + 1, '#4f8048'); }
  for (const [x, y] of [[3, 7], [10, 6], [7, 8]] as const) { p.rect(x, y, 2, 2, '#ffffff'); p.px(x, y, '#f1a6b4'); }
});
