// The end of a guardian. The blow, the room going dark, time crawling while
// what was in it breaks out, a breath of nothing, and the burst: the same
// clock for all. What breaks out depends on what it is made of, and what
// comes after belongs to this one guardian alone.
//
// Frames: 0-5 all stands still, 5-53 slow time, silence from 44 on, 56 the
// flash, 60 it breaks. The gateway of a dungeon opens at about 115, and only
// then the story says its words (src/game/fx/feel.ts, bossDown).

import type { FxEvent } from '../../../game/fx/events';
import type { Game } from '../../../game/game';
import type { Actor } from '../../../game/types';
import { drawSprite } from '../../art';
import { on, line, type Fx, type Point } from '../core';
import { inkOf, RAMPS, ramp, stuff, type Ramp } from '../palette';
import type { Layer, Spray } from '../particles';
import { defineFx } from '../sprites';
import { chips, puffs } from '../effects/strike';
import { ceiling } from './boss';
import { bodyOf, inkedBody, piecesOf, thinned, tonedBody, type Body } from './body';
import { EIGHT, faint, grip, iceBlock, oval, ribbon, rows, stone } from './figures';
import { GUARDS, idOf } from './guards';
import { heap } from './kills';
import { beams, dim, floorLight, inward, jets, putTurned, shatter, splitting, struck, tumble, unravel, type Break } from './parts';

type Ctx = CanvasRenderingContext2D;
/** Everything a signature may need. (x, y) is the middle of the body, `foot` the floor under it. */
interface Scene { b: Body; x: number; y: number; foot: number; r: Ramp; e: FxEvent; a: Actor; g: Game }
type End = (fx: Fx, s: Scene) => void;

const START = 6;
/** From here on nothing moves. */
const QUIET = 44;
const FLASH = 56;
/** The frame in which it breaks. */
export const BURST = 60;

const RISE: Spray = { ramp: RAMPS.white, shape: 'cross', speed: [4, 20], up: [16, 44], grav: -10, drag: 0.4, life: [40, 80], size: [3, 1], jitter: 10, layer: 'over' };
const rising = (r: Ramp): Spray => ({ ...RISE, ramp: r });
const POUR: Spray = { ramp: RAMPS.water, shape: 'dot', speed: [14, 46], up: [20, 60], z: [4, 14], grav: 380, drag: 0.3, life: [24, 44], size: [3, 1.4], land: 'die' };
const PETAL: Spray = { ramp: ramp('#fff4f8', '#f0c8e8', '#c070b8', '#7a4a80'), shape: 'leaf', speed: [10, 34], up: [6, 30], z: [30, 70], grav: 14, drag: 0.3, sway: 7, life: [110, 170], size: [3, 3] };
const LEAF: Spray = { ...PETAL, ramp: stuff('leaves') };
const ASH: Spray = { ramp: RAMPS.ash, shape: 'puff', speed: [4, 18], up: [10, 30], grav: -8, drag: 0.4, sway: 4, life: [50, 90], size: [3, 1], jitter: 10 };
const FLAKE: Spray = { ramp: RAMPS.frost, shape: 'dot', speed: [6, 30], up: [30, 70], grav: 40, drag: 0.3, sway: 5, life: [60, 110], size: [2, 1], jitter: 8 };
const SMOKE: Spray = { ramp: RAMPS.steam, shape: 'puff', speed: [6, 24], up: [14, 34], grav: -8, drag: 0.3, life: [30, 60], size: [5, 1.6] };
const SOOT: Spray = { ramp: RAMPS.soot, shape: 'puff', speed: [3, 12], up: [16, 30], grav: -8, drag: 0.4, sway: 3, life: [44, 74], size: [6, 2], jitter: 5 };
/** The light of the gateways, and its shadow. */
const GLOW = '#c77dff';
const SHADE = '#74538e';

// ------------------------------------------------------------------ tools
/** Drawn (and stepped) from frame `from` on, for `life` frames. */
function show(fx: Fx, from: number, life: number, draw: (ctx: Ctx, cx: number, cy: number, t: number, k: number) => void, layer: Layer = 'mid', step?: (t: number) => void): void {
  fx.act(from + life, step ? (t) => void (t >= from && step(t - from)) : null, (ctx, cx, cy, t) => void (t >= from && draw(ctx, cx, cy, t - from, (t - from) / life)), layer);
}
/** The body goes down into the floor where it stands. */
function sink(fx: Fx, b: Body, from: number, life: number, o: { lean?: number; sway?: number } = {}): void {
  show(fx, from, life, (ctx, cx, cy, t, k) => {
    const down = Math.round(k * k * b.h);
    const h = b.h - down;
    if (h > 0) ctx.drawImage(b.img, 0, 0, b.w, h, Math.round(b.x + Math.sin(t * 0.5) * (o.sway ?? 1) + (o.lean ?? 0) * k - cx), Math.round(b.y + down - cy), b.w, h);
  });
}
/** It bursts into pieces at frame `at`. (They are cut now, while all stands still and nobody can see it take time.) */
function burstAt(fx: Fx, b: Body, at: number, o: Break): void {
  piecesOf(b, o.cut ?? 'lumps', o.n ?? 6, o.edge ?? null);
  fx.later(at, () => shatter(fx, b, o));
}
/** It stands there, whole and still. */
const still = (fx: Fx, b: Body, from: number, life: number, img: HTMLCanvasElement = b.img): void => show(fx, from, life, (ctx, cx, cy) => ctx.drawImage(img, Math.round(b.x - cx), Math.round(b.y - cy)));
/** Something small that is thrown, bounces, rolls on and stays a while. `frame` gets the time and how far it has rolled. */
function toss(fx: Fx, id: string, x: number, y: number, vx: number, up: number, from: number, life: number, o: { vy?: number; slide?: number; frame?: (t: number, way: number) => number } = {}): void {
  let px = x;
  let py = y;
  let z = 10;
  let v = up / 60;
  let s = vx / 60;
  let sy = (o.vy ?? 0) / 60;
  const slide = o.slide ?? 0.8;
  show(fx, from, life, (ctx, cx, cy, t, k) => fx.cell(ctx, id, o.frame?.(t, px - x) ?? 0, px, py - z, 0, k > 0.85 ? Math.min(3, Math.floor((k - 0.85) * 26)) : 0, cx, cy), 'mid', () => {
    if (fx.ground(px + s * 6, py) === 1) s = -s * 0.5;
    if (fx.ground(px, py + sy * 6) === 1) sy = -sy * 0.5;
    px += s;
    py += sy;
    z += v;
    v -= 420 / 3600;
    if (z > 0) return;
    z = 0;
    if (v < -0.8) puffs(fx, 1, px, py + 3);
    v = v < -0.8 ? -v * 0.45 : 0;
    s *= slide;
    sy *= slide;
  });
}
/** Is this spot on the hero, or so near that it would dress him? */
const nearHero = (fx: Fx, x: number, y: number, r = 14): boolean => Math.hypot(x - fx.heroX, y - fx.heroY + 6) < r;

/** A few leaves that have settled. */
defineFx('leaflet', 11, 7, 3, (p, f) => {
  for (const [i, [x, y]] of ([[1, 1], [6, 3], [2, 4]] as const).entries()) {
    if ((i + f) % 3 === 2) continue;
    p.rect(x, y, 4, 2, ['#c2d98a', '#d2a877', '#7f9a4a'][(i + f) % 3]!);
    p.rect(x + 1, y + 2, 3, 1, '#4a5a2a');
    p.px(x - 1, y + 1, '#4a5a2a');
  }
});

// --------------------------------------------------------- one for each guardian
const ENDS: Record<string, End> = {
  // It splits down the middle like a log. One half stands for a moment, thinks about it, and falls as well.
  d01_warden(fx, { b, x, y, foot }) {
    const two = piecesOf(b, 'halves', 2, '#f0d8a8');
    const FALLS = [6, 40];
    show(fx, BURST, 120, (ctx, cx, cy, t, k) => {
      const img0 = k > 0.8 ? Math.floor((k - 0.8) * 20) : 0;
      two.forEach((p, i) => {
        const s = p.id ? 1 : -1;
        const slip = Math.min(1, t / 12);
        const own = Math.max(0, Math.min(1, (t - FALLS[i]!) / 11));
        const bump = t - FALLS[i]! - 11;
        const lift = bump > 0 && bump < 6 ? 2 : 0;
        const img = thinned(p.img, img0);
        if (!img) return;
        const px = b.x + p.ox + s * slip * 7;
        // Leaning, then down on its back: the cut face to the sky.
        if (own < 0.55) {
          for (let row = 0; row < p.h; row += 1) ctx.drawImage(img, 0, row, p.w, 1, Math.round(px - p.w / 2 + s * own * (1 - row / p.h) * p.h * 0.9 - cx), Math.round(b.y + p.oy - p.h / 2 + row + own * own * (1 - row / p.h) * p.h * 0.5 - cy), p.w, 1);
        } else putTurned(ctx, img, px + s * p.h * 0.42 - cx, foot - p.w / 2 - lift - cy, s > 0 ? 1 : 3);
      });
    }, 'mid', (t) => {
      for (const [i, at] of FALLS.entries()) if (t === at + 10) for (let q = 0; q < 3; q++) puffs(fx, 3, x + (two[i]!.id ? 1 : -1) * (10 + q * 7), foot, 0, 1);
    });
    fx.later(BURST, () => {
      chips(fx, 'bark', null, x, y, 0, 0, 2);
      fx.spray(LEAF, 24, x, y);
    });
    // They settle, and stay.
    for (let i = 0; i < 9; i++) {
      const an = i * 2.4;
      const px = x + Math.cos(an) * (12 + i * 3.4);
      const py = foot - 2 + Math.sin(an) * (6 + i * 1.8);
      fx.later(BURST + 40 + i * 6, () => fx.decal('leaflet', px, py, 150));
    }
  },
  // It droops, loses all its petals ... and a green shoot stands there.
  d01_hollow_bloom(fx, { b, x, y, foot, a, g }) {
    const pale = tonedBody(b, ramp('#d8b8b0', '#a87890', '#7a4a68', '#4a3048'));
    show(fx, BURST, 58, (ctx, cx, cy, t, k) => {
      // The head hangs over, lower and lower; its petals keep their shape to the end.
      const drop = k * k;
      for (let row = 0; row < b.h; row++) {
        const up = 1 - row / b.h;
        const src = thinned((row / b.h < k * 1.2 ? pale : b).img, k > 0.86 ? Math.floor((k - 0.86) * 24) : 0);
        if (!src) return;
        const y1 = b.h - (b.h - row) * (1 - drop * 0.72);
        ctx.drawImage(src, 0, row, b.w, 1, Math.round(b.x + Math.sin(k * 1.7) * up * up * 11 + (t % 14 < 2 ? 1 : 0) - cx), Math.round(b.y + y1 - cy), b.w, 1);
      }
    });
    fx.act(BURST + 90, (t) => {
      if (t < BURST) return;
      if (t === BURST) fx.spray({ ...PETAL, speed: [20, 60], z: [4, 20], up: [30, 70] }, 14, x, y);
      // All over the room, from above.
      else if (t % 6 === 0 && t < BURST + 60) fx.spray(PETAL, 2, g.cam.x + fx.rr(12, 148), g.cam.y + fx.rr(40, 130));
    });
    void a;
    show(fx, BURST + 48, 190, (ctx, cx, cy, t, k) => {
      const h = Math.min(11, Math.floor(t / 3));
      const px = Math.round(x - cx);
      const py = Math.round(foot - 4 - cy);
      if (k > 0.93 && t % 4 < 2) return;
      ctx.fillStyle = '#2f5a2a';
      ctx.fillRect(px - 1, py - h, 3, h + 1);
      ctx.fillStyle = '#8db45c';
      ctx.fillRect(px, py - h, 1, h);
      if (t <= 36) return;
      // Two leaves, unfolding upwards.
      const w = Math.min(6, (t - 36) >> 2);
      for (const s of [-1, 1]) {
        for (let i = 0; i < w; i++) {
          const lift = Math.round(Math.sin((i / 6) * 2.6) * 3);
          const lx = px + s * (i + 1);
          ctx.fillStyle = '#2f5a2a';
          ctx.fillRect(lx, py - h - lift - 2, 1, i === w - 1 ? 3 : 5);
          ctx.fillStyle = s < 0 ? '#c8e890' : '#8db45c';
          ctx.fillRect(lx, py - h - lift - 1, 1, i === w - 1 ? 1 : 3);
        }
      }
    }, 'over');
    fx.later(BURST + 86, () => {
      fx.play('glintstar', x, foot - 18, { every: 4, layer: 'over' });
      floorLight(fx, x, foot - 4, 32, 16, '#a8d880', 80);
    });
  },
  // The armour is empty: it tips over, all the water runs out of its neck, and the plates drop into the puddle.
  d02_sentinel(fx, { b, x, y, foot }) {
    const s = x > fx.heroX ? 1 : -1;
    const TIP = 10;
    const RUN = 40;
    const list = piecesOf(b, 'armour', 4, null);
    show(fx, BURST - 4, RUN + 6, (ctx, cx, cy, t) => {
      // It leans forward over its feet.
      const k = Math.min(1, t / TIP);
      for (let row = 0; row < b.h; row++) {
        const up = 1 - row / b.h;
        ctx.drawImage(b.img, 0, row, b.w, 1, Math.round(b.x + s * up * up * b.h * 0.4 * k + (t % 5 === 0 ? 1 : 0) - cx), Math.round(b.y + row + up * up * b.h * 0.12 * k - cy), b.w, 1);
      }
      if (t < TIP || t > RUN) return;
      // One thick stream, mid blue, out of its neck.
      const x0 = x + s * b.h * 0.34;
      const y0 = b.y + b.h * 0.3;
      const len = foot - y0;
      const from = t > RUN - 6 ? ((t - RUN + 6) / 6) * len : 0;
      for (let q = from; q < Math.min(len, (t - TIP) * 5); q++) {
        const px = Math.round(x0 + s * Math.sqrt(q) * 1.6 - cx);
        const py = Math.round(y0 + q - cy);
        const w = 4 - (t > RUN - 10 ? 1 : 0);
        ctx.fillStyle = '#284b73';
        ctx.fillRect(px - w - 1, py, w * 2 + 2, 1);
        ctx.fillStyle = '#4a82ad';
        ctx.fillRect(px - w, py, w * 2, 1);
        ctx.fillStyle = (q - t * 4 + 400) % 11 < 5 ? '#b8e0dc' : '#75b8cd';
        ctx.fillRect(px - w + 1, py, 2, 1);
      }
    }, 'mid', (t) => {
      if (t > TIP + 5 && t < RUN && t % 3 === 0) fx.spray({ ...POUR, z: [0, 3], up: [30, 70] }, 3, x + s * 19, foot);
    });
    pool(fx, x + s * 12, foot, 30, BURST + 10, 150);
    fx.later(BURST + RUN + 2, () => {
      list.forEach((p, i) => {
        // Each plate falls on its own, with a ring in the water.
        const px = b.x + p.ox + s * (p.id === 0 ? 14 : 4);
        const z0 = Math.max(4, foot - (b.y + p.oy));
        show(fx, i * 5, 92, (ctx, cx, cy, t, k) => {
          const z = Math.max(0, z0 - t * t * 0.13);
          const img = thinned(p.img, k > 0.85 ? Math.floor((k - 0.85) * 26) : 0);
          if (img) putTurned(ctx, img, px + (p.id === 1 ? -5 : p.id === 2 ? 5 : 0) - cx, foot - p.h * 0.3 + (p.id === 3 ? 0 : 3) - z - cy, p.id === 0 && t > 12 ? 1 : 0);
        }, 'mid', (t) => {
          if (t !== Math.ceil(Math.sqrt(z0 / 0.13))) return;
          fx.ring(px, foot + 2, 3, 20, 26, RAMPS.water, { flat: 0.45, thick: 2, layer: 'floor' });
          fx.spray(POUR, 4, px, foot);
        });
      });
    });
    void y;
  },
  // It rears up once out of its pool, black and huge. Then the water turns, and has it back.
  d02_abyssal_maw(fx, { b, x, foot }) {
    const mid = foot - 7;
    const UP = 20;
    const TURN = 62;
    show(fx, BURST - 2, UP + TURN, (ctx, cx, cy, t) => {
      // The whirlpool: dark water that runs round and inwards.
      const k = Math.min(1, t / 16) * (t > UP + TURN - 14 ? Math.max(0, (UP + TURN - t) / 14) : 1);
      const px = x - cx;
      const py = mid - cy;
      oval(ctx, px, py, 42 * k, 20 * k, '#284b73');
      oval(ctx, px, py, 28 * k, 13 * k, '#1c3450');
      oval(ctx, px, py + 1, 14 * k, 6 * k, '#101c2c');
      for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 34; i++) {
        const u = i / 34;
        const far = (8 + u * 36) * k;
        const an = arm * 2.094 - u * 3.6 + t * 0.16;
        ctx.fillStyle = u > 0.6 ? '#b8e0dc' : u > 0.3 ? '#75b8cd' : '#4a82ad';
        ctx.fillRect(Math.round(px + Math.cos(an) * far), Math.round(py + Math.sin(an) * far * 0.48), 3, u > 0.5 ? 2 : 1);
      }
    }, 'floor');
    show(fx, BURST - 2, UP + TURN - 14, (ctx, cx, cy, t) => {
      // Up it comes, twice its height out of the water; its arms thrash; and down it goes, turning.
      const rise = t < 8 ? t / 8 : t < UP ? 1 : Math.max(0, 1 - ((t - UP) / (TURN - 20)) ** 1.6);
      const w = Math.round(b.w * 1.25);
      const all = Math.round(b.h * 1.45);
      const h = Math.round(all * rise);
      if (h <= 1) return;
      const turn = t > UP ? Math.sin((t - UP) * 0.35) * 5 : 0;
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
        const root = x + s * (w * 0.36 + i * 9) + turn;
        const len = (30 - i * 8) * rise;
        for (let q = 0; q < len; q++) {
          const bend = Math.sin(q * 0.14 + t * 0.28 * s + i * 2) * q * 0.28 + s * q * 0.3;
          const n = q < len * 0.4 ? 6 : q < len * 0.75 ? 4 : 2;
          ctx.fillStyle = '#141a2c';
          ctx.fillRect(Math.round(root + bend - cx) - 1, Math.round(mid - q - cy), n + 2, 1);
          ctx.fillStyle = q % 6 < 2 ? '#7a68b8' : '#3b2f73';
          ctx.fillRect(Math.round(root + bend - cx), Math.round(mid - q - cy), n, 1);
        }
      }
      ctx.drawImage(b.img, 0, 0, b.w, b.h * (h / all), Math.round(x - w / 2 + turn - cx), Math.round(mid + 4 - h - cy), w, h);
      ctx.fillStyle = '#b8e0dc';
      for (let i = -w * 0.5; i < w * 0.5; i += 4) ctx.fillRect(Math.round(x + i + turn - cx), Math.round(mid + 3 + Math.sin(t * 0.5 + i) - cy), 3, 1);
    }, 'mid', (t) => {
      if (t === 1 || t === 6) fx.spray({ ...POUR, speed: [20, 70], up: [80, 150], z: [0, 4] }, 14, x, mid);
      if (t > UP && t % 7 === 0) fx.spray(POUR, 3, x + fx.rr(-16, 16), mid);
    });
    // And the water gives one deep swallow: a column with a crown on it.
    show(fx, BURST + UP + TURN - 12, 34, (ctx, cx, cy, t) => {
      const h = Math.round(Math.max(0, 46 * Math.sin(Math.min(1, t / 30) * Math.PI)));
      if (h < 2) return;
      const px = Math.round(x - cx);
      const py = Math.round(mid - cy);
      const w = 7 - (t > 20 ? 2 : 0);
      for (let q = 0; q < h; q++) {
        const n = w + (q < 4 ? 4 - q : 0) + (q > h - 7 ? (q - h + 8) >> 1 : 0);
        ctx.fillStyle = '#284b73';
        ctx.fillRect(px - n - 1, py - q, n * 2 + 2, 1);
        ctx.fillStyle = '#4a82ad';
        ctx.fillRect(px - n, py - q, n * 2, 1);
        ctx.fillStyle = (q + t * 3) % 9 < 5 ? '#b8e0dc' : '#75b8cd';
        ctx.fillRect(px - n + 1, py - q, 4, 1);
      }
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px + i * 5 - 1, py - h - 3 + Math.abs(i) * 2, 3, 3);
        ctx.fillStyle = '#b8e0dc';
        ctx.fillRect(px + i * 5 - 1, py - h + Math.abs(i) * 2, 2, 3);
      }
    }, 'mid', (t) => {
      if (t === 16) fx.spray({ ...POUR, speed: [14, 50], up: [90, 160], z: [30, 40] }, 16, x, mid);
      if (t === 26) fx.ring(x, mid, 10, 52, 34, RAMPS.water, { flat: 0.5, thick: 3, layer: 'floor' });
    });
  },
  // The floor it dug through gives way: it scrabbles at the edge, and is gone.
  d03_burrower(fx, { b, x, foot }) {
    const EDGE = 26;
    const mid = foot - 5;
    show(fx, BURST - 4, 150, (ctx, cx, cy, t, k) => {
      const q = Math.min(1, t / 10) * (k > 0.86 ? (1 - k) / 0.14 : 1);
      const rx = b.w * 0.62 * q;
      const px = x - cx;
      const py = mid - cy;
      // A lit rim of broken floor, the wall of the pit, the dark.
      oval(ctx, px, py, rx + 4, rx * 0.56 + 3, '#8a7050');
      oval(ctx, px, py - 1, rx + 3, rx * 0.56 + 2, '#e6c88a');
      for (let i = 0; i < 14; i++) {
        const an = (i / 14) * Math.PI * 2;
        ctx.fillStyle = '#8a7050';
        ctx.fillRect(Math.round(px + Math.cos(an) * (rx + 2)), Math.round(py + Math.sin(an) * (rx * 0.56 + 1)), 1, 3);
      }
      oval(ctx, px, py, rx, rx * 0.56, '#5a4636');
      oval(ctx, px, py + 3 * q, rx - 2, rx * 0.56 - 3, '#1f1a24');
    }, 'floor');
    show(fx, BURST, EDGE + 26, (ctx, cx, cy, t) => {
      const hang = b.h * 0.42;
      if (t < EDGE) {
        // Half of it is in the hole; it paddles, slips, catches itself.
        const down = Math.min(hang, t * 2.2) + (t > 10 ? Math.abs(Math.sin(t * 0.55)) * 3 : 0);
        const w = Math.round(Math.sin(t * 0.9) * 2);
        rowsDown(ctx, b, down, w, mid + 5, cx, cy);
        ctx.fillStyle = '#3a2820';
        for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
          const claw = ((t >> 1) + i + (s > 0 ? 1 : 0)) % 3;
          ctx.fillRect(Math.round(x + s * (b.w * 0.42 + i * 4) - cx) - 2, Math.round(mid - 4 - claw * 2 + i * 3 - cy), 5, 2);
          ctx.fillRect(Math.round(x + s * (b.w * 0.42 + i * 4 + 2) - cx), Math.round(mid - 4 - claw * 2 + i * 3 - cy), 1, 4);
        }
      } else {
        const u = (t - EDGE) / 14;
        rowsDown(ctx, b, hang + u * u * b.h, 0, mid + 5, cx, cy);
      }
    }, 'mid', (t) => {
      if (t < EDGE && t % 4 === 0) {
        const an = fx.rr(0, 6.28);
        chips(fx, 'rock', null, x + Math.cos(an) * b.w * 0.7, mid + Math.sin(an) * b.w * 0.36, -Math.cos(an), -Math.sin(an), 0.5);
      }
      if (t === EDGE + 18) {
        ceiling(fx, fx.g, 6);
        fx.spray({ ...SMOKE, ramp: RAMPS.dust, up: [40, 90], speed: [4, 24], size: [7, 2] }, 14, x, mid);
      }
    });
  },
  // It flies apart, and its splinters stand in the floor around where it was.
  d03_crystal_colossus(fx, { b, x, y, foot }) {
    burstAt(fx, b, BURST, { n: 9, edge: '#a896d8', out: [40, 100], up: [70, 130], spin: 8, life: 60, bounce: 0.4 });
    fx.later(BURST, () => chips(fx, 'crystal', null, x, y, 0, 0, 2.4));
    const at: Point[] = Array.from({ length: 11 }, (_, i) => ({ x: x + Math.cos(i * 0.571 + 0.3) * (26 + ((i * 5) % 7) * 3), y: foot - 6 + Math.sin(i * 0.571 + 0.3) * (16 + ((i * 5) % 7) * 1.8) })).filter((p) => fx.ground(p.x, p.y) === 0 && !nearHero(fx, p.x, p.y, 20));
    at.sort((p, q) => p.y - q.y);
    // (One act for all of them.)
    const from = at.map((_, i) => BURST + 14 + ((i * 5) % 11) * 3);
    fx.act(BURST + 190, (t) => at.forEach((p, i) => {
      if (t === from[i]! + 5) puffs(fx, 2, p.x, p.y + 2);
      if (t === from[i]! + 14 + i * 3) fx.play('tick', p.x, p.y - 9, { every: 3, layer: 'over' });
    }), (ctx, cx, cy, t) => at.forEach((p, i) => {
      const own = t - from[i]!;
      const left = BURST + 188 - (i * 7) % 24 - t;
      if (own >= 0) fx.cell(ctx, 'spear', (i * 2) % 3, p.x, p.y - 6 - Math.max(0, 5 - own) * 14, 0, left > 15 ? 0 : Math.min(4, 4 - Math.floor(left / 4)), cx, cy);
    }));
  },
  // The storm that wore the armour gets out, and takes two of the plates with it.
  d04_storm_sentinel(fx, { b, x, y, foot }) {
    burstAt(fx, b, BURST, { cut: 'lumps', n: 7, edge: null, out: [26, 60], up: [40, 80], spin: 5, life: 80, bounce: 0.4 });
    const list = piecesOf(b, 'lumps', 7, null).slice().sort((p, q) => q.w * q.h - p.w * p.h).slice(0, 2);
    whirl(fx, x, foot, RAMPS.gale, BURST, 86);
    show(fx, BURST + 10, 100, (ctx, cx, cy, t, k) => list.forEach((p, i) => {
      // Up and round with the wind; and when it lets go, down.
      const an = i * Math.PI + t * 0.17;
      const up = t < 62 ? Math.min(34, t * 0.75) : Math.max(0, 34 - (t - 62) ** 2 * 0.16);
      const far = 12 + Math.min(t, 62) * 0.3;
      const img = thinned(p.img, k > 0.88 ? Math.floor((k - 0.88) * 33) : 0);
      if (img) putTurned(ctx, img, x + Math.cos(an) * far - cx, foot - up + Math.sin(an) * far * 0.4 - cy, up > 0 ? t >> 3 : 0);
    }));
    void y;
  },
  // It comes undone into wind that winds round it, one heavy shower falls out of the sky, and then it is light.
  d04_tempest_wyrm(fx, { b, x, foot, g }) {
    unravel(fx, b, 84, { delay: BURST, rise: 16, sway: 14, inks: RAMPS.gale, dx: 1.2 });
    whirl(fx, x, b.y + b.h, RAMPS.gale, BURST - 6, 80, b.h);
    const RAIN = BURST + 56;
    fx.act(RAIN + 44, (t) => {
      if (t < RAIN) return;
      for (let i = 0; i < 2; i++) {
        const px = g.cam.x + fx.rr(4, 156);
        const py = g.cam.y + fx.rr(30, 142);
        if (fx.ground(px, py) !== 1 && t % 2 === 0) fx.ring(px, py, 1, 4, 10, RAMPS.water, { flat: 0.5, layer: 'floor' });
      }
    }, (ctx, cx, cy, t) => {
      if (t < RAIN) return;
      const n = Math.round(84 * Math.min(1, (t - RAIN) / 6, (RAIN + 44 - t) / 8));
      for (let i = 0; i < n; i++) {
        const px = (((i * 61.7 - (t - RAIN) * 1.6) % 168) + 168) % 168;
        const py = ((i * 37.3 + (t - RAIN) * (7 + (i % 3))) % 164) - 14;
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#b8e0f0' : '#4a82ad';
        for (let q = 0; q < 9; q++) ctx.fillRect(Math.round(px - q * -0.22), Math.round(py - q), i % 3 ? 1 : 2, 1);
      }
      void cx;
      void cy;
    }, 'over');
    fx.later(RAIN + 46, () => {
      // Light comes in, slanting, and lies on the wet floor.
      floorLight(fx, x, foot, 56, 40, '#ffe9a8', 110);
      fx.spray({ ...rising(RAMPS.gold), jitter: 40 }, 12, x, foot);
    });
  },
  // All it had stored runs out at once; what is left smokes.
  d05_arc_sentinel(fx, { b, x, y, foot }) {
    fx.act(BURST + 40, (t) => {
      if (t < START + 2 || (t > QUIET && t < BURST) || t % (t < BURST ? Math.max(2, 7 - (t >> 3)) : 3) !== 0) return;
      const an = fx.rr(0, 6.28);
      const r = t < BURST ? 16 + t * 0.7 : fx.rr(36, 74);
      let ex = x + Math.cos(an) * r;
      let ey = y + Math.sin(an) * r * 0.8;
      if (nearHero(fx, ex, ey, 18)) {
        ex = 2 * x - ex;
        ey = 2 * y - ey;
      }
      fx.arc(x + Math.cos(an) * 5, y + Math.sin(an) * 5, ex, ey, 8, RAMPS.lightning, { jag: 7 });
      fx.spray({ ramp: RAMPS.lightning, shape: 'cross', speed: [10, 40], up: [10, 40], grav: 200, life: [10, 20], size: [5, 1] }, 2, ex, ey);
      floorLight(fx, ex, ey, 20, 8, '#d9a43a', 6);
    });
    burstAt(fx, b, BURST, { cut: 'armour', edge: '#2c2433', out: [20, 50], up: [40, 80], spin: 3, life: 110, bounce: 0.4 });
    fx.act(BURST + 104, (t) => {
      if (t > BURST + 22 && t % 7 === 0) fx.spray(SOOT, 2, x + Math.sin(t) * 10, foot - 3);
    });
  },
  // One boiler after the other; the wheels roll away.
  d05_living_engine(fx, { b, x, y, foot }) {
    fx.act(QUIET, (t) => {
      if (t < 10 || (t - 10) % 6 !== 0) return;
      const i = (t - 10) / 6;
      const px = x + Math.cos(i * 2.4) * b.w * 0.3;
      const py = y + Math.sin(i * 2.4) * b.h * 0.28;
      fx.play('impact:gold', px, py, { every: 2, layer: 'over' });
      fx.spray(SMOKE, 4, px, py);
      floorLight(fx, px, foot, 34, 12, '#d9983a', 10);
    });
    burstAt(fx, b, BURST, { n: 9, edge: '#c9a86a', out: [30, 70], up: [60, 120], spin: 4, life: 90, bounce: 0.35 });
    fx.later(BURST, () => fx.spray(SMOKE, 16, x, y));
    ([[-78, -20], [66, 26], [-36, 34], [30, -26]] as const).forEach(([v, vy], i) => toss(fx, 'cog', x + Math.sign(v) * 6, foot - 5, v, 130 - i * 18, BURST + 2 + i * 3, 140, { vy, slide: 0.982, frame: (_t, way) => ((Math.floor(way / 3) % 3) + 3) % 3 }));
  },
  // There was nobody behind the mask.
  d06_faceless_keeper(fx, { b, x, foot }) {
    unravel(fx, b, 44, { delay: BURST, rise: 26, sway: 8, inks: ramp('#a898c8', '#5a4a78', '#2c2433') });
    toss(fx, 'mask', x, foot - 4, 6, 60, BURST, 130, { frame: (t) => (t < 44 ? 0 : t < 50 ? 1 : t < 64 ? 2 : t < 69 ? 3 : 4) });
    fx.later(BURST + 44, () => fx.play('tick', x + 3, foot - 8, { every: 2, layer: 'over' }));
    fx.later(BURST + 64, () => {
      fx.play('glintstar', x + 3, foot - 8, { every: 3, layer: 'over' });
      fx.spray(rising(RAMPS.breach), 6, x, foot - 6);
    });
  },
  // All its images run back into one, one after another; it shows its true face, shuts its eyes, and is blown out.
  d06_the_unseen(fx, { b, x, y, r }) {
    const list = Array.from({ length: 7 }, (_, i) => ({ an: i * 0.8976 + 0.4, at: START + i * 2, home: 26 + i * 4 }));
    fx.act(BURST, (t) => {
      for (const q of list) if (t === q.home) fx.play('tick', x, y, { every: 2 });
    }, (ctx, cx, cy, t) => {
      list.forEach((q, i) => {
        const k = (t - q.at) / (q.home - q.at);
        if (k <= 0 || k >= 1) return;
        const far = 62 * (1 - k ** 3);
        const dx = Math.cos(q.an + k * 0.5) * far;
        const dy = Math.sin(q.an + k * 0.5) * far * 0.7;
        if (nearHero(fx, x + dx, y + dy, 22)) return;
        // Its own likeness, only paler: eyes, mouth and all.
        ctx.drawImage((i % 2 ? tonedBody(b, ramp('#ffffff', '#e0a8d8', '#a0589a', '#5a2f60')) : b).img, Math.round(b.x + dx - cx), Math.round(b.y + dy - cy));
      });
    });
    const HOLDS = 28;
    show(fx, BURST, HOLDS, (ctx, cx, cy, t) => {
      ctx.drawImage(b.img, Math.round(b.x - cx), Math.round(b.y - cy));
      // The lids come down.
      if (t < 13) return;
      for (const q of [7, 13]) {
        const px = Math.round(b.x - cx) + q;
        const py = Math.round(b.y - cy) + 6;
        ctx.fillStyle = '#b79cf0';
        ctx.fillRect(px, py, 4, t < 16 ? 2 : 4);
        ctx.fillStyle = '#1f1a24';
        ctx.fillRect(px, py + (t < 16 ? 2 : 3), 4, 1);
      }
    });
    unravel(fx, b, 44, { delay: BURST + HOLDS, rise: 30, sway: 10, inks: r, dx: 1.6 });
    fx.later(BURST + HOLDS + 10, () => fx.spray(rising(r), 14, x, y));
  },
  // Cut along a slant. The cut is seen first, in the dark; then the two halves slide apart, and there is only light in the armour.
  d07_rift_knight(fx, { b, x, y }) {
    const two = piecesOf(b, 'slant', 2, '#ffffff');
    show(fx, FLASH - 6, 10, (ctx, cx, cy, t) => {
      const l = b.h * 1.1;
      const k = Math.min(1, (t + 1) / 3);
      ctx.fillStyle = '#ffffff';
      line(ctx, x + l * 0.6 - cx, y - l * 0.67 - cy, x + l * 0.6 - l * 1.2 * k - cx, y - l * 0.67 + l * 1.34 * k - cy, t < 6 ? 2 : 1);
    }, 'over');
    fx.later(BURST, () => fx.split(4, 22));
    show(fx, BURST, 66, (ctx, cx, cy, t) => {
      two.forEach((p) => {
        const s = p.id === 0 ? -1 : 1;
        const off = Math.min(1, t / 9) ** 0.6 * 9 + Math.max(0, t - 30) * 0.14;
        const img = thinned(p.img, t < 32 ? 0 : Math.floor((t - 32) / 9));
        if (!img) return;
        const c = p.id === 0 ? GLOW : SHADE;
        const px = b.x + p.ox + s * off - cx;
        const py = b.y + p.oy - s * off * 0.35 - cy;
        // Whole in one colour, light and dark still there.
        const tint = tinted(img, c);
        for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) putTurned(ctx, tint[0], px + ox, py + oy, 0);
        putTurned(ctx, tint[1], px, py, 0);
      });
    });
    fx.later(BURST + 40, () => {
      fx.spray(rising(RAMPS.breach), 8, x - 12, y);
      fx.spray(rising(RAMPS.breach), 8, x + 12, y);
    });
  },
  // The rift let its stones float. For a moment they still do.
  d07_severed_titan(fx, { b, x, foot, g }) {
    const list = piecesOf(b, 'lumps', 10, '#74538e');
    const HANG = 46;
    const place = (p: (typeof list)[number], i: number, t: number): [number, number, number] => {
      const ax = (p.ox - b.w / 2) / b.w;
      const ay = (p.oy - b.h / 2) / b.h;
      const up = Math.min(1, t / 22);
      const drop = t - HANG - (i % 4) * 2;
      let py = b.y + p.oy - (8 + (i % 3) * 5) * up + Math.round(Math.sin(t * 0.12 + i) * 1.5) * up;
      if (drop > 0) py = Math.min(foot - 4 + ay * 12, py + drop * drop * 0.35);
      return [b.x + p.ox + ax * 34 * up, py, drop > 0 ? i % 2 : 0];
    };
    show(fx, BURST, 130, (ctx, cx, cy, t, k) => {
      list.forEach((p, i) => {
        const [px, py, turn] = place(p, i, t);
        const img = thinned(p.img, k > 0.85 ? Math.floor((k - 0.85) * 26) : 0);
        if (!img) return;
        if (t < HANG + 4) {
          // While they hang: the last violet light on their edges.
          const rim = tinted(p.img, '#c77dff')[0];
          for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) putTurned(ctx, rim, px + ox - cx, py + oy - cy, turn);
          if (i % 2 === 0) oval(ctx, px - cx, foot - cy, p.w * 0.4, 1, '#1f1a24');
        }
        putTurned(ctx, img, px - cx, py - cy, turn);
      });
    });
    fx.later(BURST + HANG + 11, () => {
      fx.ring(x, foot - 4, 10, 64, 22, RAMPS.dust, { thick: 6, flat: 0.5, layer: 'floor' });
      for (let i = 0; i < 6; i++) puffs(fx, 4, x + (i - 2.5) * b.w * 0.22, foot - 2, i < 3 ? -1 : 1, 0);
      chips(fx, 'rock', null, x, foot - 4, 0, 0, 3);
      ceiling(fx, g, 10);
    });
  },
  // The master falls in on itself. One copy is left, looks round for it, bows, and goes into his wand.
  d08_choirmaster(fx, { b, x, y, r }) {
    unravel(fx, b, 30, { delay: BURST, rise: 14, sway: 3, inks: r });
    const s = fx.heroX > x ? -1 : 1;
    const half = b.w / 2;
    const at = { x: x + s * 22, y };
    const LOOK = 26, BOW = 54, GO = 72;
    fx.later(BURST + 2, () => fx.sound('cast_echo'));
    show(fx, BURST, GO, (ctx, cx, cy, t) => {
      // It has stepped out of the body before that was gone.
      const out = Math.min(1, t / 16);
      const bow = t >= BOW && t < GO - 4;
      const left = t >= LOOK && t < LOOK + 14 ? true : t >= LOOK + 14 && t < BOW ? false : s > 0;
      drawSprite(ctx, `${b.key.split('|')[0]!}:copy`, bow ? 3 : 0, Math.round(x + (at.x - x) * out - half - cx), Math.round(b.y - cy), { flip: left });
    });
    fx.later(BURST + BOW, () => fx.sound('bell_a'));
    fx.later(BURST + GO, () => {
      fx.sound('echo_streak');
      fx.play('glintstar', at.x, at.y, { every: 2, layer: 'over' });
      fx.act(16, (t) => {
        const k = ((t + 1) / 16) ** 1.4;
        fx.spray({ ...rising(r), up: [2, 10], jitter: 3, life: [16, 30] }, 4, at.x + (fx.heroX - at.x) * k, at.y + (fx.heroY - 6 - at.y) * k);
        if (t === 15) {
          fx.ring(fx.heroX, fx.heroY - 4, 4, 22, 16, r, { thick: 2 });
          fx.light(fx.heroX, fx.heroY, 34, 12, inkOf(r[1]!), 24);
          fx.sound('bell_b');
        }
      });
    });
  },
  // It was only cloth: long ribbons tear loose, the outermost first, and the wind takes them up and away. An eye is left, and shuts.
  d08_veilkeeper(fx, { b, x, y, r }) {
    const N = 9;
    // The order: from the rim of the cloak inwards.
    const order = [0, 8, 1, 7, 2, 6, 3, 5, 4];
    const w = Math.max(b.w, 24);
    show(fx, BURST - 4, 96, (ctx, cx, cy, t) => {
      if (t < 8) faint(ctx, b, 1 - t / 8, cx, cy);
      for (let i = 0; i < N; i++) {
        const go = 10 + order.indexOf(i) * 5;
        const own = t - go;
        const px = b.x + b.w / 2 + ((i - (N - 1) / 2) / N) * w;
        const top = b.y + 3 + Math.abs(i - 4) * 1.5;
        const len = 27 + ((i * 7) % 5) * 3;
        const unroll = Math.min(len, 8 + t * 3);
        if (own < 0) {
          ribbon(ctx, px - 1 - cx, top - cy, (i - 4) * 0.03, 1, unroll, t, i, r, 1.5);
          continue;
        }
        if (own > 44) continue;
        // Loose: its lower end lifts, it lies on the wind, and is carried up to one side.
        const k = own / 44;
        const lie = Math.min(1, own / 14);
        const fly = own * own * 0.045;
        ribbon(ctx, px + fly * 1.1 + own * 0.5 - cx, top - own * 0.9 - fly * 0.35 - cy, 0.2 + lie * 0.8, 1 - lie * 0.85, len * (k > 0.8 ? (1 - k) * 5 : 1), t * 1.4, i, r, 2 + lie * 3);
      }
      // The eye.
      const shut = t < 62 ? 3 : t < 66 ? 2 : t < 70 ? 1 : 0;
      if (t > 12 && t < 84) {
        const px = Math.round(x - cx);
        const py = Math.round(y - 3 - cy);
        oval(ctx, px, py, 8, shut + 1.6, '#241a3a');
        if (shut > 0) {
          oval(ctx, px, py, 6, shut, '#ffffff');
          oval(ctx, px, py, 2.4, Math.min(shut, 2), '#74538e');
          ctx.fillStyle = '#1f1a24';
          ctx.fillRect(px - 1, py - 1, 2, 2);
        } else {
          ctx.fillStyle = '#e8dcf8';
          ctx.fillRect(px - 6, py, 12, 1);
        }
      }
    });
    fx.later(BURST + 82, () => {
      fx.play('tick', x, y - 3, { every: 3, layer: 'over' });
      fx.spray(rising(r), 8, x, y);
    });
  },
  // The roots that carried it close round it and pull it under; a mound of fresh earth is left.
  opt_rootmaw(fx, { b, x, foot }) {
    sink(fx, b, BURST, 42, { sway: 2 });
    show(fx, BURST - 18, 78, (ctx, cx, cy, t, k) => {
      const down = Math.max(0, k - 0.45) / 0.55;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, ctx.canvas.width, Math.round(foot + 5 - cy));
      ctx.clip();
      grip(ctx, x - cx, foot - cy + down * down * b.h * 1.3, b.w, b.h, Math.min(1, t / 16), t);
      ctx.restore();
    });
    show(fx, BURST + 22, 110, (ctx, cx, cy, t, k) => {
      const q = Math.min(1, t / 20) * (k > 0.85 ? (1 - k) / 0.15 : 1);
      oval(ctx, x - cx, foot - 1 - cy, 17 * q, 6 * q, '#3a2f26');
      oval(ctx, x - cx, foot - 3 - cy, 14 * q, 5 * q, '#5f4a36');
      oval(ctx, x - 3 - cx, foot - 5 - cy, 7 * q, 2 * q, '#80603e');
    }, 'floor');
    fx.act(BURST + 50, (t) => {
      if (t < BURST || t % 6) return;
      chips(fx, 'dirt', null, x + fx.rr(-12, 12), foot - 2, 0, 0, 0.8);
      puffs(fx, 2, x + fx.rr(-14, 14), foot);
    });
    fx.later(BURST + 46, () => fx.spray({ ...LEAF, z: [4, 20], up: [20, 50] }, 10, x, foot - 4));
  },
  // It was always many.
  opt_gloomwing(fx, { b, x, y }) {
    const GO = BURST + 6;
    still(fx, b, BURST, 6, tonedBody(b, ramp('#5b4a6e', '#3c3050', '#2c2438')).img);
    const list = Array.from({ length: 16 }, (_, i) => ({ an: i * 0.393 + fx.rr(-0.2, 0.2), v: fx.rr(0.8, 1.6), d: fx.rr(0, 10), turn: i % 3 === 0 ? 1 : 0, up: fx.rr(0.3, 0.7) }));
    show(fx, GO, 110, (ctx, cx, cy, t) => {
      if (t < 8) faint(ctx, tonedBody(b, ramp('#5b4a6e', '#3c3050', '#2c2438')), 1 - t / 8, cx, cy);
      list.forEach((m, i) => {
        const q = Math.max(0, t - m.d);
        // Some go round once first, as moths do.
        const round = m.turn && q < 40 ? q : m.turn ? 40 : 0;
        const far = m.turn ? Math.min(24, q * 1.4) + Math.max(0, q - 40) * m.v : q * m.v;
        const an = m.an + round * 0.157;
        fx.cell(ctx, 'moth', ((t + i * 2) >> 2) % 2, x + Math.cos(an) * far + Math.sin(t * 0.2 + i) * 4, y + Math.sin(an) * far * 0.6 - q * m.up + Math.sin(t * 0.3 + i * 2) * 3, 0, 0, cx, cy);
      });
    }, 'over');
    fx.later(GO, () => fx.spray({ ...ASH, ramp: stuff('fur') }, 14, x, y));
  },
  // On its back, legs in the air; then its shell is only stones.
  opt_cragback(fx, { b, x, foot }) {
    const upside = tonedBody(b, ramp('#99958b', '#77736c', '#544c50', '#2c2433'));
    tumble(fx, b, { dx: 0, dy: 0, delay: BURST, high: 26, air: 26, lie: 34, back: (ctx, px, py, t) => {
      putTurned(ctx, upside.img, px, py - b.h / 2 + 1, 2);
      // A soft belly, and four thick legs that row in the air.
      oval(ctx, px, py - b.h * 0.45, b.w * 0.3, b.h * 0.2, '#544c50');
      oval(ctx, px, py - b.h * 0.45 - 1, b.w * 0.27, b.h * 0.17, '#d8c8b0');
      for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
        const slow = t > 18 ? 0.25 : 0.7;
        const w = Math.sin(t * slow + i * 2 + (s > 0 ? 1.5 : 0)) * 3;
        const x0 = px + s * (b.w * 0.2 + i * 4);
        const y0 = py - b.h * 0.5 + i * 4;
        for (let q = 0; q < 8; q++) {
          ctx.fillStyle = '#2c2433';
          ctx.fillRect(Math.round(x0 + (w * q) / 8 + s * q * 0.3) - 2, Math.round(y0 - q), 5, 1);
          ctx.fillStyle = '#99958b';
          ctx.fillRect(Math.round(x0 + (w * q) / 8 + s * q * 0.3) - 1, Math.round(y0 - q), 3, 1);
        }
      }
    }, bump: (px, py) => {
      fx.ring(px, py - 3, 6, 44, 16, RAMPS.dust, { thick: 5, flat: 0.5, layer: 'floor' });
      for (const s of [-1, 1]) {
        puffs(fx, 6, px + s * 10, py, s, 0);
        chips(fx, 'rock', null, px + s * 12, py, s, 0, 0.8);
      }
      // The dent it makes.
      show(fx, 0, 150, (ctx, cx, cy, _t, k) => {
        if (k > 0.9) return;
        oval(ctx, px - cx, py - 1 - cy, b.w * 0.62, 6, '#3a3230');
        oval(ctx, px - cx, py + 1 - cy, b.w * 0.55, 4, '#4a423e');
      }, 'floor');
    }, end: (px, py) => {
      shatter(fx, { ...upside, x: px - b.w / 2, y: py - b.h, foot: py }, { n: 8, edge: '#b8aca0', out: [10, 36], up: [20, 50], spin: 2, life: 80, bounce: 0.2 });
      puffs(fx, 8, px, py - 3);
    } });
    void x;
    void foot;
  },
  // Its own cold closes over it: a block of ice grows from the floor, stands there in silence, one crack, and it is all in pieces.
  opt_rimefang(fx, { b, x, y, foot }) {
    const GROWN = FLASH - 4;
    const BREAK = BURST + 16;
    show(fx, START, BREAK - START, (ctx, cx, cy, t0) => {
      const t = t0 + START;
      if (t < GROWN) rows(ctx, b.img, b, 0, b.h, cx, cy, t % 7 < 2 && t < 30 ? 1 : 0);
      else ctx.drawImage(b.img, Math.round(b.x - cx), Math.round(b.y - cy));
      iceBlock(ctx, b, Math.min(1, Math.ceil(((t - START) / (GROWN - START)) * 9) / 9), cx, cy);
      if (t > BREAK - 9) {
        ctx.fillStyle = '#1c4660';
        const n = Math.min(b.h + 4, (t - BREAK + 9) * 6);
        for (let i = 0; i < n; i++) ctx.fillRect(Math.round(x + 6 - i * 0.45 + Math.sin(i * 1.7) * 2 - cx), Math.round(b.y - 2 + i - cy), i % 3 ? 1 : 2, 1);
      }
    }, 'mid', (t) => {
      if (t % 9 === 0 && t < GROWN - START) fx.spray({ ...SMOKE, ramp: RAMPS.frost, up: [2, 8], speed: [10, 26] }, 3, x, foot);
    });
    fx.later(BREAK, () => {
      // Pieces of the block itself.
      const ice: Body = { ...b, ...blockOf(b), key: `${b.key}|block` };
      shatter(fx, ice, { n: 7, edge: '#ffffff', out: [30, 80], up: [50, 110], spin: 5, life: 80, bounce: 0.3, onLand: (px, py, i) => i % 2 === 0 && fx.later(6 + i * 4, () => fx.play('tick', px, py - 4, { every: 3, layer: 'over' })) });
      chips(fx, 'ice', null, x, y, 0, 0, 3);
      fx.spray(FLAKE, 26, x, y);
      fx.spray({ ...SMOKE, ramp: RAMPS.frost, size: [7, 2] }, 8, x, foot - 4);
      fx.warp(x, y, 6, 60, 18, 2);
    });
  },
  // Silence. Then one fine sound.
  opt_glass_scarab(fx, { b, x, y }) {
    still(fx, b, BURST, 16, inkedBody(b, '#ffffff'));
    fx.later(BURST + 6, () => fx.play('glintstar', x, y - 4, { every: 3, layer: 'over' }));
    const lie: Point[] = [];
    burstAt(fx, b, BURST + 16, { n: 14, edge: '#ffffff', out: [40, 110], up: [30, 90], spin: 9, life: 90, bounce: 0.5, onLand: (px, py) => void lie.push({ x: px, y: py }) });
    // Then they glint, each in its turn.
    fx.act(BURST + 104, (t) => {
      const i = (t - BURST - 48) / 4;
      if (i >= 0 && i % 1 === 0 && lie[i]) fx.play('tick', lie[i]!.x, lie[i]!.y - 2, { every: 2, layer: 'over' });
    });
    fx.later(BURST + 16, () => fx.spray({ ...rising(ramp('#ffffff', '#c9e6d8', '#8ab8b0', '#5a8a88')), up: [20, 60] }, 14, x, y));
  },
  // Its fire dies. A black figure with glowing seams, very still; then it runs down like sand from the crown, and the crown is left.
  opt_cinderlord(fx, { b, x, foot }) {
    const cold = tonedBody(b, ramp('#4a424c', '#332d38', '#241d28', '#1a1420'));
    const seams = piecesOf(b, 'lumps', 8, '#f1a64e');
    const dim2 = piecesOf(b, 'lumps', 8, '#a8603a');
    const STAND = BURST + 6;
    const RUNS = 62;
    const CROWN = Math.round(b.h * 0.26);
    show(fx, START, STAND - START, (ctx, cx, cy, t0) => {
      const t = t0 + START;
      // It goes black from the feet up.
      const y = b.h * (1 - Math.max(0, Math.min(1, (t - 10) / 30)));
      rows(ctx, b.img, b, 0, y, cx, cy);
      rows(ctx, cold.img, b, y, b.h, cx, cy);
      if (t > 40) edges(ctx, t % 12 < 6 ? seams : dim2, b, cx, cy);
    });
    show(fx, STAND, RUNS, (ctx, cx, cy, t, k) => {
      const top = CROWN + (b.h - CROWN) * k;
      rows(ctx, cold.img, b, top, b.h, cx, cy);
      // Grains that fall down its sides, clear and dark against the floor.
      for (let i = 0; i < 26; i++) {
        const q = ((t + i * 5) % 16) / 16;
        const side = ((i * 37) % 100) / 100 - 0.5;
        const px = Math.round(x + side * b.w * (0.5 + q * 0.7) - cx);
        const py = Math.round(b.y + top + q * q * (foot - b.y - top) - cy);
        ctx.fillStyle = i % 5 === 0 ? '#f1a64e' : i % 2 ? '#332d38' : '#5a525c';
        ctx.fillRect(px, py, i % 3 ? 1 : 2, 2);
      }
      ctx.fillStyle = '#f1a64e';
      for (let i = 0; i < 5; i++) if ((t + i) % 5 > 1) ctx.fillRect(Math.round(x + (i - 2) * b.w * 0.12 - cx), Math.round(b.y + top - cy), 2, 1);
    });
    // The crown rides down on it, and lies askew on the heap.
    show(fx, STAND, RUNS + 120, (ctx, cx, cy, t, k) => {
      const down = Math.min(1, t / RUNS);
      const img = thinned(b.img, k > 0.9 ? Math.floor((k - 0.9) * 40) : 0);
      const y = b.y + (foot - 9 - CROWN + 4 - b.y) * down;
      if (img) ctx.drawImage(img, 0, 0, b.w, CROWN, Math.round(b.x + (down >= 1 ? 2 : 0) - cx), Math.round(y - cy), b.w, CROWN);
    });
    fx.later(STAND + 10, () => heap(fx, x, foot - 1, 14, RUNS + 110, 3, 3.4));
    fx.act(STAND + RUNS, (t) => {
      if (t > STAND && t % 8 === 0) fx.spray(ASH, 2, x, foot - 6);
    });
  },
};

/** The rows of a body that has sunk by `down` into a hole whose near edge is at `lip`. */
function rowsDown(ctx: Ctx, b: Body, down: number, dx: number, lip: number, cx: number, cy: number): void {
  const h = Math.min(b.h, Math.round(lip - b.y - down));
  if (h > 0) ctx.drawImage(b.img, 0, 0, b.w, h, Math.round(b.x + dx - cx), Math.round(b.y + down - cy), b.w, h);
}
/** Only the glowing seams between the pieces of a body: their edge colour is all that is drawn. */
const seamed = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
function edges(ctx: Ctx, list: ReturnType<typeof piecesOf>, b: Body, cx: number, cy: number): void {
  for (const p of list) {
    let m = seamed.get(p.img);
    if (!m) {
      m = document.createElement('canvas');
      m.width = p.w;
      m.height = p.h;
      const c = m.getContext('2d', { willReadFrequently: true })!;
      c.drawImage(p.img, 0, 0);
      const d = c.getImageData(0, 0, p.w, p.h);
      // (The two seam colours: '#f1a64e' and '#a8603a'.)
      for (let i = 0; i < d.data.length; i += 4) if (!((d.data[i] === 0xf1 && d.data[i + 1] === 0xa6) || (d.data[i] === 0xa8 && d.data[i + 1] === 0x60))) d.data[i + 3] = 0;
      c.putImageData(d, 0, 0);
      seamed.set(p.img, m);
    }
    putTurned(ctx, m, b.x + p.ox - cx, b.y + p.oy - cy, 0);
  }
}
/** A picture in one flat colour, and in that colour with its own light and dark kept. */
const tints = new WeakMap<HTMLCanvasElement, Map<string, [HTMLCanvasElement, HTMLCanvasElement]>>();
function tinted(img: HTMLCanvasElement, color: string): [HTMLCanvasElement, HTMLCanvasElement] {
  let m = tints.get(img);
  if (!m) tints.set(img, (m = new Map()));
  let two = m.get(color);
  if (!two) {
    const make = (how: GlobalCompositeOperation, amount: number): HTMLCanvasElement => {
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const k = c.getContext('2d')!;
      k.drawImage(img, 0, 0);
      k.globalCompositeOperation = how;
      k.globalAlpha = amount;
      k.fillStyle = color;
      k.fillRect(0, 0, c.width, c.height);
      return c;
    };
    m.set(color, (two = [make('source-in', 1), make('source-atop', 0.6)]));
  }
  return two;
}
/** The block of ice with the body in it, as one picture to cut up. */
function blockOf(b: Body): { img: HTMLCanvasElement; x: number; y: number; w: number; h: number } {
  const c = document.createElement('canvas');
  c.width = b.w + 14;
  c.height = b.h + 12;
  const k = c.getContext('2d')!;
  k.drawImage(b.img, 7, 11);
  iceBlock(k, b, 1, b.x - 7, b.y - 11);
  return { img: c, x: b.x - 7, y: b.y - 11, w: c.width, h: c.height };
}
/** Water that spreads over the floor, lies there and dries up. */
function pool(fx: Fx, x: number, y: number, wide: number, from: number, life: number): void {
  show(fx, from, life, (ctx, cx, cy, t, k) => {
    const q = Math.min(1, 0.2 + t / 34) * (k > 0.8 ? (1 - k) / 0.2 : 1);
    const lobes = [[0, 0, 1], [-0.55, 0.25, 0.5], [0.6, -0.1, 0.55]] as const;
    for (const [c, less] of [['#284b73', 0], ['#4a82ad', 1]] as const) for (const [ox, oy, s] of lobes) oval(ctx, x + ox * wide * q - cx, y + oy * wide * 0.4 * q - less - cy, Math.max(0, wide * s * q - less * 2), Math.max(0, wide * 0.36 * s * q - less), c);
    ctx.fillStyle = '#b8e0dc';
    for (let i = 0; i < 3; i++) ctx.fillRect(Math.round(x + (i - 1) * wide * 0.4 * q + Math.sin(t * 0.06 + i) * 2 - cx), Math.round(y - 3 + i * 3 - cy), Math.round(7 * q), 1);
  }, 'floor');
}

/** The wind that was in it: a funnel of solid bands, each turning at its own pace, wider towards the top; it wears away from below. */
function whirl(fx: Fx, x: number, foot: number, r: Ramp, from: number, life: number, tall = 30): void {
  const N = 7;
  const [lit, mid, deep] = [inkOf(r[0]!), inkOf(r[1]!), inkOf(r[Math.min(2, r.length - 1)]!)];
  show(fx, from, life, (ctx, cx, cy, t, k) => {
    const open = Math.min(1, t / 10);
    for (let j = 0; j < N; j++) {
      const u = j / (N - 1);
      if (k > 0.6 && u < (k - 0.6) * 2.5) continue;
      const far = (5 + u * 25) * open * (0.8 + k * 0.5);
      const my = foot - 3 - u * tall * open * (1 + k * 0.4);
      const mx = x + Math.sin(t * 0.13 + j * 0.7) * 3;
      const n = Math.ceil(far * 1.9);
      const long = 4.4 - k * 1.6;
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
        const v = i / n;
        const an = j * 1.3 + t * (0.3 - u * 0.1) - v * long;
        const front = Math.sin(an) > 0;
        // (A shade under the front half, so that it shows on any floor.)
        if (pass === 0 && !front) continue;
        const px = Math.round(mx + Math.cos(an) * far - cx);
        const py = Math.round(my + Math.sin(an) * far * 0.36 - cy);
        const w = v < 0.55 ? 3 : v < 0.85 ? 2 : 1;
        ctx.fillStyle = pass === 0 ? '#3f7a62' : front ? (v < 0.3 ? lit : mid) : deep;
        ctx.fillRect(px, pass ? py : py + (front ? w : 1), 3, pass ? (front ? w : 1) : 1);
      }
    }
  }, 'mid');
}

// ------------------------------------------------------------------ Vaelkor
/** He does not die: the ward and all he took break out of him. He stands black before the light, his head thrown back; then eight lights go home, and he is on his knees, and small. */
function freed(fx: Fx, s: Scene): void {
  const { a, g, b } = s;
  const x = b.x + b.w / 2;
  const y = b.y + b.h / 2;
  const foot = b.foot;
  const black = tonedBody(b, ramp('#3a2c58', '#241a3a', '#171029', '#120c1c'));
  const OUT = 46;
  const GONE = 118;
  dim(fx, GONE + 20, 0.78, '#120c1c', 30);
  floorLight(fx, x, foot, 56, 40, '#8a4ac0', OUT - 4, 4);
  // (The figure the story puts in his place waits until this is over.)
  fx.act(GONE + 14, () => {
    for (const o of g.actors) if (o.team !== 'enemy' && Math.abs(o.x + o.w / 2 - x) < 14 && Math.abs(o.y - a.y) < 30 && o.sprite.includes('vaelkor')) fx.hide(o, 3);
  });
  beams(fx, x, y - 4, 4, OUT - 8, '#ffffff', '#c77dff', 5);
  const knee = kneeling(b);
  fx.act(GONE + 14, null, (ctx, cx, cy, t) => {
    if (t < 4) return;
    if (t < OUT + 4) {
      // Lifted off his feet, shaking, his head back.
      const up = Math.min(5, t / 5);
      const o = t % 4 < 2 ? 0 : 1;
      for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1]] as const) faint(ctx, b, 1, cx, cy, '#e0c2ff', o + ox, oy - up);
      ctx.drawImage(black.img, Math.round(b.x + o - cx), Math.round(b.y - up - cy));
    } else {
      const drop = t < OUT + 10 ? 1 : 0;
      ctx.drawImage(drop ? black.img : knee.img, Math.round(b.x - cx), Math.round(b.y - cy) + (drop ? 0 : knee.dy));
    }
  });
  fx.later(OUT, () => {
    fx.sound('burst');
    fx.flash('#e0c2ff', 0.42, 9);
    fx.warp(x, y, 8, 110, 30, 3);
    fx.ring(x, foot - 4, 8, 96, 28, RAMPS.breach, { thick: 6, flat: 0.65, layer: 'floor' });
    // The ward falls like glass.
    fx.spray({ ramp: RAMPS.breach, shape: 'chip', speed: [50, 120], up: [30, 100], grav: 260, drag: 0.3, life: [40, 70], size: [3.4, 1], bounce: 0.4 }, 28, x, y);
    // All eight together: out, once round, and up in one winding stair.
    const at = (i: number, t: number): Point => {
      const an = (i / 8) * Math.PI * 2 + t * 0.05 + Math.max(0, t - 40) * 0.05;
      const far = 36 * Math.min(1, t / 14) * (t > 40 ? Math.max(0.35, 1 - (t - 40) / 40) : 1);
      return { x: x + Math.cos(an) * far, y: y + Math.sin(an) * far * 0.6 - Math.max(0, t - 38) ** 1.5 * 0.3 };
    };
    const LAST = 84;
    EIGHT.forEach((r, i) => {
      let t = 0;
      fx.trail(() => (++t > LAST ? null : at(i, t)), r, 10, { width: 3, layer: 'over' });
    });
    fx.act(LAST, null, (ctx, cx, cy, t) => EIGHT.forEach((r, i) => {
      const p = at(i, t);
      stone(ctx, p.x - cx, p.y - cy, r, t % 10 < 7 ? 2 : 1);
    }), 'over');
    floorLight(fx, x, foot, 40, 24, '#8a6ac0', 88);
  });
}
/** The same man, sunk down: the upper half of him over a spread robe. */
function kneeling(b: Body): { img: HTMLCanvasElement; dy: number } {
  const c = document.createElement('canvas');
  c.width = b.w;
  c.height = b.h;
  const k = c.getContext('2d')!;
  const cut = Math.round(b.h * 0.7);
  k.drawImage(b.img, 0, 0, b.w, cut, 0, b.h - cut, b.w, cut);
  return { img: c, dy: 0 };
}

// ------------------------------------------------------------------ the shared second
type Out = 'light' | 'water' | 'sand' | 'steam' | 'wind' | 'wood' | 'inward' | 'own';
/** What breaks out of it; `quiet`: no shock, no ring, only the flash. `whole`: its own end draws the body from the first frame on. */
const LAST: Record<string, { out: Out; quiet?: boolean; whole?: boolean }> = {
  d01_warden: { out: 'wood' }, d01_hollow_bloom: { out: 'wood', quiet: true }, opt_rootmaw: { out: 'wood' },
  d02_sentinel: { out: 'water', quiet: true }, d02_abyssal_maw: { out: 'water' }, d03_burrower: { out: 'sand' },
  d03_crystal_colossus: { out: 'light' }, d07_severed_titan: { out: 'light' }, opt_glass_scarab: { out: 'light', quiet: true }, opt_cragback: { out: 'light' },
  d04_storm_sentinel: { out: 'wind' }, d04_tempest_wyrm: { out: 'wind', quiet: true },
  d05_arc_sentinel: { out: 'own' }, d05_living_engine: { out: 'steam' }, d07_rift_knight: { out: 'own' },
  d06_faceless_keeper: { out: 'inward', quiet: true }, d06_the_unseen: { out: 'own', quiet: true }, d08_choirmaster: { out: 'own', quiet: true }, d08_veilkeeper: { out: 'inward', quiet: true }, opt_gloomwing: { out: 'inward', quiet: true },
  opt_rimefang: { out: 'own', quiet: true, whole: true }, opt_cinderlord: { out: 'own', quiet: true, whole: true },
};
function breaksOut(fx: Fx, s: Scene, out: Out): void {
  const { b, x, y, r } = s;
  const life = QUIET - START - 4;
  const [bright, tone] = [inkOf(r[0]!), inkOf(r[1]!)];
  if (out === 'light') beams(fx, x, y, START + 2, life, bright, tone, 4);
  else if (out === 'water') jets(fx, b, START + 2, life, RAMPS.water, { n: 5, wet: true, w: 4, speed: 62, up: 74 });
  else if (out === 'sand') jets(fx, b, START + 2, life, stuff('sand'), { n: 6, speed: 40, up: 30, grav: 420, w: 3 });
  else if (out === 'steam') jets(fx, b, START + 6, life - 6, RAMPS.steam, { n: 4, speed: 90, up: 26, grav: -30, w: 3 });
  else if (out === 'wind') jets(fx, b, START + 2, life, RAMPS.gale, { n: 6, speed: 130, up: 20, grav: -30, w: 2 });
  else if (out === 'inward') inward(fx, x, y, START, life, r, b.w * 0.4, 60, 11);
  else if (out === 'wood') {
    // It bursts at the seams, one crack after another: splinters and leaves.
    fx.act(QUIET, (t) => {
      if (t < START + 2 || t % 7 !== 1) return;
      const an = t * 1.7;
      const px = x + Math.cos(an) * b.w * 0.3;
      const py = y + Math.sin(an) * b.h * 0.25;
      fx.spray({ ramp: ramp('#fff0d0', '#e0b880', '#a87748', '#5f4028'), shape: 'streak', speed: [60, 130], spread: 0.6, up: [10, 60], z: [4, 12], grav: 240, drag: 0.3, life: [18, 34], size: [8, 4] }, 6, px, py + 8, Math.cos(an), Math.sin(an));
      fx.spray(s.a.props.boss === 'd01_hollow_bloom' ? { ...PETAL, z: [2, 10], up: [20, 50] } : { ...LEAF, z: [2, 10], up: [20, 50] }, 3, px, py, Math.cos(an), Math.sin(an));
      fx.play('tick', px, py, { every: 2 });
    });
  }
}

export const hasEnd = (id: string): boolean => id === 'vaelkor' || ENDS[id] !== undefined;

on('bossdown', (e, fx, g) => {
  const a = e.actor!;
  const id = idOf(a);
  const b = bodyOf(a, g);
  const s: Scene = { b, x: b.x + b.w / 2, y: b.y + b.h / 2, foot: Math.max(a.y + a.h, b.foot), r: GUARDS[id]?.ramp ?? RAMPS.wand, e, a, g };
  const { x, y, r } = s;
  fx.play('impact:gold', x, y, { every: 3, layer: 'over' });
  if (id === 'vaelkor') return freed(fx, s);
  const last = LAST[id] ?? { out: 'light' as Out };
  const tone = inkOf(r[1]!);
  const deep = inkOf(r[Math.min(2, r.length - 1)]!);
  dim(fx, FLASH + 46, 0.72, '#120c1c', 30);
  struck(fx, b, e.dx, e.dy, START);
  // (Light on the floor behind it, so that a dark body shows in the dark.)
  floorLight(fx, x, s.foot - 2, 40, 32, deep, QUIET, START);
  if (!last.whole) {
    if (last.out === 'inward' || last.out === 'own') show(fx, START, BURST - START, (ctx, cx, cy, t) => rows(ctx, b.img, b, 0, b.h, cx, cy, t < QUIET - START && t % 6 < 2 ? 1 : 0));
    else splitting(fx, b, BURST - START, inkOf(r[0]!), tone, { delay: START, n: 6 });
  }
  breaksOut(fx, s, last.out);
  (ENDS[id] ?? ((f, q) => f.later(BURST, () => shatter(f, q.b, { n: 9, life: 80 }))))(fx, s);
  // (The game's own sound came with the blow; this one comes with the break, after the silence.)
  fx.later(BURST, () => fx.sound(last.out === 'water' ? 'splash' : last.out === 'inward' ? 'portal' : 'burst'));
  fx.later(FLASH, () => {
    fx.flash(tone, last.quiet ? 0.28 : 0.42, last.quiet ? 6 : 8);
    floorLight(fx, x, s.foot - 4, last.quiet ? 48 : 72, 16, deep, 30);
    if (last.quiet) return;
    fx.warp(x, y, 8, 100, 26, 3);
    fx.ring(x, s.foot - 4, 10, 84, 24, r, { thick: 6, flat: 0.6, layer: 'floor' });
    ceiling(fx, g, 6);
  });
});
