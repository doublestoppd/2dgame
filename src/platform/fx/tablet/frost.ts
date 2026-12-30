// The gift of Frost. Without a word it has to say: this makes things STOP.
//
//   0      cold     the stone goes white from its edges, his breath shows, snow drifts through the room
//   out    grow     frost runs from its foot over floor and walls in long feathers, quick at first, then slower and slower;
//   show            spires of ice shoot up where it has passed
//   still  still    and it stands. The snow hangs in the air, his breath hangs in the air, nothing is heard
//   lift   flake    the sign itself comes loose from the stone, one great flake, and sways down to him: the only thing that moves
//   fold   break    it touches the wand, and all of it bursts into glitter, from him outwards, and flies into the tip
//   into            it is in; a little rime is left on the floor

import { VIEW_H, VIEW_W } from '../../../core/config';
import { hash, Pix } from '../../art/draw';
import { OBJECTS } from '../../art/objects';
import { SIGN, TABLET_H, TABLET_W } from '../../art/tabletsign';
import type { Fx, Point } from '../core';
import { RAMPS } from '../palette';
import type { Spray } from '../particles';
import { defineFx } from '../sprites';
import { crystal } from '../spells/frost';
import { cinematic, type Stage } from './stage';
import { foldIn, given, glow } from './tools';

const W = '#ffffff', L = '#d8f6ff', M = '#9bd2ec', D = '#5f9fd0', E = '#16305c';
/** The same ice while everything stands still: it sinks into the blue, so that only what moves is bright. */
const DIM = ['#c4e2f4', '#8fbfe2', '#6496c4', '#4672a6', '#27477c'] as const;
const DIMMER = ['#8db4da', '#6490c0', '#4870a4', '#34588a', '#1f3a68'] as const;

// --------------------------------------------------------------- pictures
/** The great flake at one of six turns (a sixth of the way round is the same flake again), in five sizes. */
const TURNS = 6, SIZES = [12, 11, 10, 9, 8] as const;
SIZES.forEach((r, n) => defineFx(`gift:flake${n}`, 29, 29, TURNS, (p, f) => {
  const ray = (a: number, from: number, to: number, x0: number, y0: number, c: string, o: number, q: number): void => {
    for (let i = from; i <= to; i += 0.5) p.px(Math.round(x0 + Math.cos(a) * i) + q, Math.round(y0 + Math.sin(a) * i) + o, c);
  };
  // (A dark line all round it: it must be seen on white.)
  for (const [c, o, q] of [[E, 1, 0], [E, -1, 0], [E, 0, 1], [E, 0, -1], [W, 0, 0]] as const) for (let i = 0; i < 6; i++) {
    const a = ((i + f / TURNS) / 6) * Math.PI * 2 + Math.PI / 6;
    ray(a, 0, r, 14, 14, c, o, q);
    for (const [at, len] of r > 7 ? [[0.45, 0.3], [0.74, 0.26]] as const : [[0.62, 0.34]] as const) for (const side of [-1, 1]) ray(a + side * 1.05, 1, r * len, 14 + Math.cos(a) * r * at, 14 + Math.sin(a) * r * at, c === W ? L : E, o, q);
  }
  p.rect(13, 13, 3, 3, L);
  p.px(14, 14, W);
}));
/** Spires of ice: three groups, each at four heights. They are the great sisters of the crystals of the spell. */
const SPIRES: readonly (readonly [number, number, number, number])[][] = [
  [[6, 15, 3.4, -3], [20, 12, 3, 4], [13, 29, 5.6, 1.5], [9, 8, 2, -3.4]],
  [[7, 20, 4.4, -2.5], [17, 13, 3.4, 3.5], [12, 7, 2, 0.6]],
  [[7, 10, 3, -2], [15, 16, 3.6, 2]],
];
SPIRES.forEach((group, n) => defineFx(`gift:spire${n}`, 28, 34, 6, (p, f) => {
  const k = [0.35, 0.8, 1.12, 1, 1, 1][f]!;
  for (const [x, h, w, lean] of group) crystal(p, x + 0.5, 33, Math.max(3, Math.round(h * k)), w, lean * k, f < 3, f < 4 ? undefined : f === 4 ? DIM : DIMMER);
}));

// --------------------------------------------------------- the frost on the floor
/** Every pixel of it, in the picture (160 x 144): where, what colour, and how far the cold has to run to get there. */
interface Rime { x: number; y: number; shade: number; at: number; off: number }
let rime: Rime[] = [], gone: Rime[] = [];
let farthest = 1;
/** Feathers: a rib that runs on, and at every few pixels a pair of barbs at 60 degrees, which have barbs themselves. */
function feathers(s: Stage, cam: Point): void {
  const at = new Float32Array(VIEW_W * VIEW_H).fill(1e9), tone = new Uint8Array(VIEW_W * VIEW_H);
  const hx = s.hero.x - cam.x, hy = s.hero.y - cam.y, tx = s.corner.x - cam.x, ty = s.corner.y - cam.y;
  /** Not on the stone (it has a coat of its own), and not on him: he stands in a small clear round. */
  const free = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= VIEW_W || y >= VIEW_H) return false;
    if (x >= tx && x < tx + TABLET_W && y >= ty && y < ty + TABLET_H) return false;
    return Math.hypot((x - hx) / 14, (y - hy) / 8) > 1 && Math.hypot((x - hx) / 11, (y - hy + 9) / 13) > 1;
  };
  const put = (x: number, y: number, t: number, shade: number): void => {
    const X = Math.round(x), Y = Math.round(y), i = Y * VIEW_W + X;
    if (free(X, Y) && t < at[i]!) { at[i] = t; tone[i] = shade; }
  };
  const run = (x: number, y: number, a: number, len: number, t0: number, depth: number, seed: number): void => {
    const dx = Math.cos(a), dy = Math.sin(a) * 0.8, gap = depth === 0 ? 7 : 4;
    for (let i = 0; i <= len; i++) {
      const X = x + dx * i, Y = y + dy * i;
      put(X, Y, t0 + i, depth);
      if (depth === 0 && i < len * 0.8) put(X, Y + 1, t0 + i + 1, 1);
      if (depth > 1 || i < gap || i % gap !== 0) continue;
      // (Longest in the first third, down to nothing at the tip.)
      const u = i / len, most = (depth === 0 ? 27 : 9) * (1 - u) * (0.5 + Math.min(1, u * 4) * 0.5) * (0.7 + hash(i, seed, 3) * 0.5);
      if (most > 2) for (const side of [-1, 1]) run(X, Y, a + side * 1.05, Math.min(most, len * 0.5), t0 + i, depth + 1, seed * 3 + i + side);
    }
  };
  const fx = s.foot.x - cam.x, fy = s.foot.y - cam.y + 1;
  // Out of the foot of the stone, like the ribs of a fan ...
  [[0.08, 70], [0.42, 112], [1.02, 118], [1.57, 84], [2.12, 118], [2.72, 118], [3.06, 130]].forEach(([a, len], i) => run(fx + Math.cos(a!) * 18, fy + Math.sin(a!) * 2, a!, len!, 0, 0, i + 1));
  // ... up the wall beside it, and later from the rims of the picture inwards, as on a window.
  run(tx - 1, ty + 40, -2.3, 60, 14, 0, 11);
  run(tx + TABLET_W, ty + 40, -0.85, 40, 14, 0, 12);
  [[0, 0, 0.7], [VIEW_W - 1, 0, 2.5], [0, VIEW_H - 1, -0.75], [VIEW_W - 1, VIEW_H - 1, -2.4], [0, 74, 0.1], [84, VIEW_H - 1, -1.75], [VIEW_W - 1, 84, 3.3], [40, VIEW_H - 1, -1.3], [124, VIEW_H - 1, -1.4]].forEach(([x, y, a], i) => run(x!, y!, a!, 40 + (i % 3) * 8, 74, 0, i + 20));
  // A breath of rime along every feather.
  const list: Rime[] = [];
  farthest = 1;
  for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) {
    let t = at[y * VIEW_W + x]!, shade = tone[y * VIEW_W + x]!;
    if (t > 1e8) {
      if ((x + y) % 2 || !free(x, y)) continue;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < VIEW_W && Y < VIEW_H) t = Math.min(t, at[Y * VIEW_W + X]! + 5); }
      if (t > 1e8) continue;
      shade = 3;
    }
    farthest = Math.max(farthest, t);
    list.push({ x, y, shade, at: t, off: Math.hypot(x - hx, (y - hy) * 1.2) + hash(x, y, 5) * 14 });
  }
  rime = list.sort((p, q) => p.at - q.at);
  gone = [...list].sort((p, q) => p.off - q.off);
}
/** The picture of it: kept as plain numbers and handed over whole, which costs the same whether ten pixels are new or a thousand. */
let sheet: { ctx: CanvasRenderingContext2D; img: ImageData; px: Uint32Array } | null = null;
let drawn = 0, taken = 0, dimmed = 0;
const [LIT, SUNK, DEEP] = [[W, L, M, D], DIM, DIMMER].map((l) => l.map((c) => { const n = parseInt(c.slice(1), 16); return (0xff000000 | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0; })) as [number[], number[], number[]];
const dimOf = (s: Stage): number => (s.t < s.at('still') + 4 || s.t >= s.at('fold') ? 0 : s.t < s.at('lift') ? 1 : 2);
/** How far the cold has come: quick, slower, and then it stands. */
const reach = (s: Stage): number => { const k = s.part('out', 'still'); return (1 - (1 - k) * (1 - k)) * (farthest + 1); };
function floorOfIce(ctx: CanvasRenderingContext2D, s: Stage): void {
  if (s.t < s.at('out') || rime.length === 0) return;
  if (!sheet) {
    const c = document.createElement('canvas');
    c.width = VIEW_W;
    c.height = VIEW_H;
    const to = c.getContext('2d')!, img = to.createImageData(VIEW_W, VIEW_H);
    sheet = { ctx: to, img, px: new Uint32Array(img.data.buffer) };
  }
  const { px } = sheet;
  let fresh = false;
  if (drawn === 0) { px.fill(0); fresh = true; }
  // (Two steps down as it all goes quiet, and bright again as it breaks.)
  const dim = dimOf(s);
  if (dim !== dimmed) { dimmed = dim; drawn = 0; fresh = true; }
  const inks = [LIT, SUNK, DEEP][dimmed]!;
  for (const far = reach(s); drawn < rime.length && rime[drawn]!.at <= far; drawn++) { const o = rime[drawn]!; px[o.y * VIEW_W + o.x] = inks[o.shade]!; fresh = true; }
  const back = s.t < s.at('fold') ? 0 : (s.t - s.at('fold')) * 7;
  for (; taken < gone.length && gone[taken]!.off < back; taken++) { px[gone[taken]!.y * VIEW_W + gone[taken]!.x] = 0; fresh = true; }
  if (fresh) sheet.ctx.putImageData(sheet.img, 0, 0);
  if (taken < gone.length) ctx.drawImage(sheet.ctx.canvas, 0, 0);
  if (back === 0) return;
  // The crest of the break: what has just come off leaps up, white, and is glitter.
  for (const c of [W, L]) {
    ctx.fillStyle = c;
    for (let i = taken - 1 - (taken % 9); i > 0; i -= 9) {
      const o = gone[i]!, age = (back - o.off) / 7;
      if (age > 11) break;
      if ((age < 5 || i % 2 === 0) !== (c === W)) continue;
      const y = o.y - Math.round(age * (1 + (i % 5) * 0.45));
      if (i % 5 < 2 && age < 7) { ctx.fillRect(o.x - 1, y, 3, 1); ctx.fillRect(o.x, y - 1, 1, 3); } else ctx.fillRect(o.x, y, i % 4 ? 1 : 2, i % 4 ? 1 : 2);
    }
  }
}

// ---------------------------------------------------------------- what hangs in the air
/** The time the snow knows: it stops with everything else, and goes on when all of it breaks. */
const worldTime = (s: Stage): number => Math.min(s.t, s.at('still'));
const SNOW = 46;
function snowAt(s: Stage, i: number): Point {
  const t = worldTime(s), v = 0.35 + hash(i, 2, 7) * 0.4;
  return { x: ((hash(i, 1, 7) * VIEW_W + Math.sin(t * 0.05 + i) * 5 - t * 0.22) % VIEW_W + VIEW_W) % VIEW_W, y: (hash(i, 3, 7) * VIEW_H + t * v) % VIEW_H };
}
let spires: { x: number; y: number; n: number; from: number }[] = [];
/** The way of the great flake: out of the stone, and down in three swings, each narrower. */
function flakeAt(s: Stage): Point & { size: number; turn: number } {
  const k = s.part('lift', 'fold'), q = k * k * (3 - 2 * k);
  const swing = Math.sin(k * Math.PI * 3) * 21 * (1 - k) * Math.min(1, k * 5);
  return {
    x: s.sign.x + (s.tip.x - s.sign.x) * q + swing,
    // (It rises a little at the end of every swing.)
    y: s.sign.y - 1 + (s.tip.y - s.sign.y + 1) * q - Math.abs(swing) * 0.22 - Math.sin(Math.min(1, k * 4) * Math.PI) * 2,
    size: Math.min(4, Math.floor(k * 5.2)), turn: Math.floor(k * 26 + swing * 0.12 + 600) % TURNS,
  };
}

// ----------------------------------------------------------------- motes
const SHARD: Spray = { ramp: RAMPS.frost, shape: 'chip', speed: [20, 90], up: [30, 100], z: [2, 20], grav: 380, drag: 0.25, life: [22, 44], size: [3, 1], bounce: 0.5 };
const GLINT: Spray = { ramp: RAMPS.frost, shape: 'cross', speed: [4, 26], up: [6, 30], grav: 20, drag: 0.2, life: [14, 34], size: [5, 1], jitter: 6, layer: 'over' };
const DUST: Spray = { ramp: RAMPS.frost, shape: 'dot', speed: [3, 20], up: [2, 18], grav: 14, drag: 0.4, life: [20, 46], size: [2, 1], jitter: 8, layer: 'over' };
const COLD = '#a9dcff';
let cam: Point = { x: 0, y: 0 };

cinematic('frost', {
  dusk: '#6478b4',
  begin(s) {
    cam = { x: s.g.cam.x, y: s.g.cam.y };
    drawn = taken = dimmed = 0;
    feathers(s, cam);
    // Where they stand: beside the stone, in the corners, and round him at a distance; never before him or on a wall.
    const { hero } = s;
    spires = ([[-31, -13, 0], [29, -8, 1], [-44, 15, 1], [38, 20, 0], [-17, 27, 2], [14, 31, 2], [-72, -20, 1], [-84, 8, 0], [-63, 36, 2]] as const)
      .map(([x, y, n]) => ({ x: hero.x + x, y: hero.y + y, n, from: 0 }))
      .filter((o) => s.ground(o.x, o.y) === 0 && s.ground(o.x - 9, o.y) !== 1 && s.ground(o.x + 9, o.y) !== 1);
    for (const o of spires) {
      const k = Math.min(1, Math.hypot(o.x - s.foot.x, o.y - s.foot.y) / farthest);
      o.from = Math.round(s.at('out') + (1 - Math.sqrt(1 - k)) * (s.at('still') - s.at('out'))) + 3;
    }
  },
  step(s, fx: Fx) {
    const { sign, hero, foot } = s;
    if (s.hit('', 2)) glow(s, fx, sign.x, sign.y + 8, 40, 72, COLD, s.at('out') + 10, { hold: 0.6 });
    if (s.hit('out')) {
      glow(s, fx, foot.x, foot.y + 6, 60, 120, COLD, s.at('still') - s.at('out') + 6, { hold: 0.7 });
      glow(s, fx, hero.x, hero.y - 6, 32, 32, '#d8e8f8', s.at('fold') - s.at('out'), { hold: 1 });
      fx.spray(SHARD, 8, foot.x, foot.y, 0, 1);
      fx.jolt(0, 1, 1);
    }
    for (const o of spires) if (s.was < o.from && s.t >= o.from) fx.spray(SHARD, 3, o.x, o.y - 6);
    if (s.hit('lift')) glow(s, fx, sign.x, sign.y, 56, 56, COLD, s.at('fold') - s.at('lift'), { hold: 1, at: () => (s.t < s.at('fold') ? flakeAt(s) : null) });
    if (s.hit('fold')) {
      fx.flash(COLD, 0.28, 8);
      fx.play('impact:frost', s.tip.x, s.tip.y, { every: 3, layer: 'over' });
      glow(s, fx, hero.x, hero.y - 6, 72, 130, '#dff4ff', 40, { hold: 0.4 });
      fx.warp(hero.x, hero.y - 6, 8, 100, 24, 2);
    }
    // It breaks from him outwards.
    if (s.t >= s.at('fold') && s.t < s.at('into')) {
      const back = (s.t - s.at('fold')) * 7;
      for (const o of spires) { const d = Math.hypot(o.x - hero.x, (o.y - hero.y) * 1.2); if (back >= d && back - 7 * (s.t - s.was) < d) { fx.spray(SHARD, o.n === 0 ? 9 : 5, o.x, o.y - 8); fx.spray(GLINT, 2, o.x, o.y - 12); } }
      if (back < 170) for (let i = 0; i < 3; i++) { const o = gone[Math.floor(Math.min(gone.length - 1, taken + fx.rr(0, 260)))]; if (o) fx.spray(i ? DUST : GLINT, 1, cam.x + o.x, cam.y + o.y); }
      foldIn(s, fx, 46);
    }
    if (s.hit('into')) {
      given(s, fx);
      for (const [x, y] of [[-20, 4], [17, 9], [-6, 17], [24, -8], [-30, -9]] as const) fx.decal('rime', hero.x + x, hero.y + y, 300);
      fx.spray(GLINT, 6, s.tip.x, s.tip.y);
    }
  },
  over(ctx, s, cx, cy) {
    const { fx } = s, fold = s.at('fold');
        const x0 = Math.round(s.corner.x - cx), y0 = Math.round(s.corner.y - cy);
    if (s.t < s.at('into')) coat(ctx, s, x0, y0);
    floorOfIce(ctx, s);
    for (const o of spires) {
      const age = s.t - o.from;
      if (age < 0 || (s.t > fold && (s.t - fold) * 7 > Math.hypot(o.x - s.hero.x, (o.y - s.hero.y) * 1.2))) continue;
      fx.cell(ctx, `gift:spire${o.n}`, dimOf(s) > 0 ? 3 + dimOf(s) : Math.min(3, Math.floor(age / 3)), o.x, o.y - 16, 0, 0, cx, cy);
    }
    // The snow. (Once it all breaks, every flake of it goes into the wand.)
    const f = s.part('fold', 'into'), pull = f * f;
    if (s.t < s.at('into')) for (let i = 0; i < SNOW; i++) {
      if (s.t < i * 0.8) break;
      const p = snowAt(s, i), a = pull * 3;
      const dx = p.x - (s.tip.x - cx), dy = p.y - (s.tip.y - cy);
      const x = Math.round(s.tip.x - cx + (dx * Math.cos(a) - dy * Math.sin(a)) * (1 - pull)), y = Math.round(s.tip.y - cy + (dx * Math.sin(a) + dy * Math.cos(a)) * (1 - pull));
      ctx.fillStyle = i % 3 ? L : W;
      if (i % 4 === 0) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } else ctx.fillRect(x, y, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1);
    }
    // His breath: three small clouds, the last of which never gets away.
    if (s.t < fold) {
      const t = worldTime(s);
      for (const from of [14, 48, 88]) {
        const k = (t - from) / 30;
        if (k < 0 || k > 1) continue;
        ctx.fillStyle = k < 0.5 ? L : M;
        const x = Math.round(s.hero.x + 5 + k * 7 - cx), y = Math.round(s.hero.y - 12 - k * 6 - cy), r = 1 + Math.round(k * 2);
        ctx.fillRect(x, y, r + 1, r); ctx.fillRect(x + r + 1, y - r, r, r); if (r > 1) ctx.fillRect(x + 1, y - r - 1, r, 1);
      }
    }
    if (s.t >= s.at('lift') && s.t < fold) {
      const p = flakeAt(s);
      fx.cell(ctx, `gift:flake${p.size}`, p.turn, p.x, p.y, 0, 0, cx, cy);
    }
  },
});

/** Rime on the stone: it creeps in from the rim of the slab in six steps. */
defineFx('gift:coat', TABLET_W, TABLET_H, 6, (p, f) => {
  const stone = new Pix(TABLET_W, TABLET_H);
  OBJECTS['tablet:frost']!.paint(stone, 1);
  const in_ = (x: number, y: number): number => {
    for (let r = 1; r < 9; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.abs(i) + Math.abs(j) <= r && !stone.get(x + i, y + j) && y + j < TABLET_H) return r;
    return 9;
  };
  for (let y = 0; y < TABLET_H; y++) for (let x = 0; x < TABLET_W; x++) {
    if (!stone.get(x, y)) continue;
    const d = in_(x, y), h = hash(x, y, 4), ledge = y > 32 && !stone.get(x, y - 1) ? 1 : 0;
    if (d > 1.5 + f * 1.1 - h * 2.5 && !(ledge && f > 2)) continue;
    if (d > 2 && h > 1.05 - d * 0.1) continue;
    p.px(x, y, d < 2 ? W : d < 4 ? (h < 0.6 ? L : M) : (x + y) % 2 ? M : D);
  }
});
function coat(ctx: CanvasRenderingContext2D, s: Stage, x0: number, y0: number): void {
  if (s.t < s.at('fold')) s.fx.cell(ctx, 'gift:coat', Math.min(5, Math.floor(s.part('', 'out') * 6)), x0 + TABLET_W / 2, y0 + TABLET_H / 2, 0, 0, 0, 0);
  // The sign: white, and dark once its flake is gone.
  const left = s.t >= s.at('lift');
  ctx.fillStyle = left ? '#1b335a' : W;
  if (left || s.t > 6) for (const c of s.signs.cells) if (left || c.at < (s.t - 6) / 20) ctx.fillRect(x0 + SIGN.x + c.x, y0 + SIGN.y + c.y, 1, 1);
}
