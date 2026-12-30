// What the air is full of: cloud shadows, slanting light, rain, snow, sand,
// ash, mist. Fields of a fixed size that wrap around the view, so nothing is
// born or thrown away, and all of it stays put when the camera slides.

import { TILE, VIEW_H, VIEW_W } from '../../../core/config';
import type { Game } from '../../../game/game';
import { townOf } from '../../../game/fx/regions';
import { openingActive } from '../../../game/opening';
import { hash } from '../../art/draw';
import { moodNow, setSky } from '../ambience';
import { always, on, paint, QUALITY, type Fx } from '../core';
import { ramp, stuff } from '../palette';
import type { Spray } from '../particles';
import { BAYER, defineFx } from '../sprites';
import { type Cell, inView, IS, isWet, kindAt, mod, nearby, quiet, sight } from './scan';
import { DROP } from './steps';
import type { Drift } from './tables';
import { setGale, windAt } from './wind';

const share = (fx: Fx, n: number): number => Math.ceil(n * QUALITY[fx.level]!.share);

// ----------------------------------------------------------- cloud shadows
let clouds: HTMLCanvasElement[] | null = null;
/** Large flat shapes with a ragged, stepped rim. */
function cloudShapes(): HTMLCanvasElement[] {
  return (clouds ??= [0, 1, 2].map((n) => {
    const c = document.createElement('canvas');
    c.width = 132;
    c.height = 74;
    const x = c.getContext('2d')!;
    x.fillStyle = '#1c2a4a';
    const lobes = Array.from({ length: 6 }, (_, i) => ({ x: 26 + i * 16, y: 38 + (hash(i, n, 5) - 0.5) * 26, r: 15 + hash(i, n, 6) * 12 }));
    for (let py = 0; py < 74; py += 2) for (let px = 0; px < 132; px += 2) {
      const k = Math.min(...lobes.map((l) => Math.hypot(px - l.x, (py - l.y) * 1.35) / l.r));
      if (k < 0.86 || (k < 1.02 && BAYER[((py >> 1) % 4) * 4 + ((px >> 1) % 4)]! < 8)) x.fillRect(px, py, 2, 2);
    }
    return c;
  }));
}
paint('over', (ctx, cx, cy, fx, g) => {
  const s = sight(g);
  if (!s.life.clouds || fx.level < 1 || raining > 0.3 || moodNow() === 'night') return;
  ctx.globalAlpha = 0.13;
  for (let i = 0; i < 2; i++) {
    const x = Math.round(mod(fx.now * 0.16 + i * 236 - cx, 470) - 150);
    const y = Math.round(mod(i * 113 + 30 - cy, 288) - 90);
    if (x < VIEW_W && y < VIEW_H) ctx.drawImage(cloudShapes()[mod(i + Math.floor(cx / 160), 3)]!, x, y);
  }
  ctx.globalAlpha = 1;
});

// ---------------------------------------------------------- slanting light
let beam: HTMLCanvasElement | null = null;
function beams(): HTMLCanvasElement {
  if (beam) return beam;
  beam = document.createElement('canvas');
  beam.width = 96;
  beam.height = 100;
  const x = beam.getContext('2d')!;
  x.fillStyle = '#f4f0b0';
  // Two bands of different breadth, thinning out towards the ground.
  for (let y = 0; y < 100; y++) for (let px = 0; px < 96; px++) {
    const u = px + y * 0.55;
    const inOne = u > 58 && u < 76;
    const inTwo = u > 82 && u < 89;
    if (!inOne && !inTwo) continue;
    if (y > 64 && BAYER[(y % 4) * 4 + (px % 4)]! / 16 < (y - 64) / 36) continue;
    x.fillRect(px, y, 1, 1);
  }
  return beam;
}
// On the ground, under the trees and everybody. (Indoors the light may fall over all of it: it comes from above.)
const shafts = (where: 'floor' | 'over') => (ctx: CanvasRenderingContext2D, cx: number, _cy: number, fx: Fx, g: Game): void => {
  const s = sight(g);
  const dawn = moodNow() === 'dawn' && s.out;
  if ((!s.life.shafts && !dawn) || (where === 'floor') !== s.out || fx.level < 1 || g.room?.dark || raining > 0 || moodNow() === 'night') return;
  // Each shaft opens and closes in its own time, in three steps.
  for (let i = 0; i < 2; i++) {
    const k = Math.sin(fx.now * 0.006 + i * 2.4);
    if (k < -0.3) continue;
    ctx.globalAlpha = k < 0 ? 0.08 : k < 0.45 ? 0.15 : 0.21;
    ctx.drawImage(beams(), Math.round(mod(i * 84 + 74 - cx, 160) - 34), -6);
  }
  ctx.globalAlpha = 1;
};
paint('floor', shafts('floor'));
paint('over', shafts('over'));

// -------------------------------------------------------------------- rain
let raining = 0;
let shower = false;
let next = 1500;
let where = '';
export const rainNow = (): number => raining;
/** Some showers are storms: slanting rain, no pause in the wind, and light far away. */
let storm = false;
const stormy = (): boolean => (storm && raining > 0) || moodNow() === 'storm';
/** For the preview: rain at once. */
export function setRain(on: boolean): void {
  shower = on;
  raining = on ? 1 : 0;
  next = 100000;
}
always((fx, g) => {
  const s = sight(g);
  const odds = s.life.rain ?? 0;
  // (Scenes have the weather they were written with: it clears for them, and no lightning strikes over a picture.)
  const scene = g.cinema.bare;
  const dry = odds === 0 || openingActive(g) || scene;
  if (s.region !== where) {
    // (Marsh: it may well be raining there when he arrives.)
    where = s.region;
    if (odds >= 0.3 && !shower) next = Math.min(next, 500);
  }
  // (And no shower begins in the middle of a talk.)
  if (g.script.staged && !shower) next = Math.max(next, 120);
  if (--next <= 0) {
    shower = !shower && odds > 0;
    storm = shower && fx.r() < 0.25;
    next = shower ? fx.rr(2400, 4200) : fx.rr(2400, 4200) * (1 / Math.max(0.1, odds) - 1);
  }
  const want = shower && !dry ? 1 : 0;
  raining = !s.out ? 0 : want > raining ? Math.min(1, raining + 0.006) : scene && g.cinema.covers(g) ? 0 : Math.max(0, raining - (scene ? 0.03 : 0.006));
  // (moodNow() 'storm' has its own tint.)
  const wet = raining > 0.66 ? (storm ? 3 : 2) : raining > 0.33 ? 2 : raining > 0 ? 1 : 0;
  setSky(blowing > 0.6 ? '#f8e6c4' : blowing > 0.2 ? '#fcf0dc' : moodNow() === 'storm' ? '#ffffff' : ['#ffffff', '#e4eaf2', '#bccada', '#acbad2'][wet]!);
  setGale(blowing > 0 ? 1.7 : stormy() && s.out ? 1.1 : 0);
  if (!scene && stormy() && raining > 0.5 && s.out && fx.now % 560 === 200) fx.flash('#b8c8e8', 0.2, 9);
});
const DROPS = 54;
const FALL = 15;
const PERIOD = 27;
/** Where drop `i` lands this time round, in the picture. */
function landing(i: number, turn: number, cx: number, cy: number): [number, number] {
  return [mod(hash(i, turn, 41) * 176 - cx, 176) - 8, mod(hash(i, turn, 42) * 160 - cy, 160) - 8];
}
paint('floor', (ctx, cx, cy, fx, g) => {
  if (raining <= 0) return;
  const n = share(fx, DROPS * raining);
  for (let i = 0; i < n; i++) {
    const at = fx.now + i * 11;
    const t = at % PERIOD;
    if (t < FALL) continue;
    const [fx0, fy0] = landing(i, Math.floor(at / PERIOD), cx, cy);
    const x = Math.round(fx0);
    const y = Math.round(fy0);
    const k = t - FALL;
    if (isWet(g.terrainAtPx(x + cx, y + cy))) {
      ctx.fillStyle = k < 6 ? '#e3ffff' : '#9fd0de';
      const r = 1 + (k >> 2);
      ctx.fillRect(x - r, y - 1, r * 2 + 1, 1);
      ctx.fillRect(x - r - 1, y, 1, 1);
      ctx.fillRect(x + r + 1, y, 1, 1);
      ctx.fillRect(x - r, y + 1, r * 2 + 1, 1);
      ctx.fillStyle = '#4a82ad';
    } else if (k < 6) {
      ctx.fillStyle = '#dbe8f0';
      ctx.fillRect(x, y, 1, 1);
      if (k > 1) {
        ctx.fillRect(x - 2, y - 1, 1, 1);
        ctx.fillRect(x + 2, y - 2, 1, 1);
      }
    }
  }
});
paint('over', (ctx, cx, cy, fx) => {
  if (raining <= 0) return;
  const n = share(fx, DROPS * raining);
  const hard = stormy();
  ctx.fillStyle = '#dcecf8';
  for (let i = 0; i < n; i++) {
    const at = fx.now + i * 11;
    const t = at % PERIOD;
    if (t >= FALL) continue;
    const [x, y] = landing(i, Math.floor(at / PERIOD), cx, cy);
    const up = (FALL - t) * (hard ? 9 : 7);
    const px = Math.round(x + up * (hard ? -0.62 : 0.28));
    const py = Math.round(y - up);
    ctx.fillRect(px, py - 3, 1, 3);
    ctx.fillRect(px + (hard ? -2 : 1), py - 6, 1, 3);
    if (hard) ctx.fillRect(px - 1, py - 4, 1, 3);
  }
});

// ----------------------------------------------------------------- puddles
/** Where rain stands: up to five hollows of bare ground on each screen, found in the same order every time. */
let hollows: { x: number; y: number }[] = [];
let hollowStamp = -1;
let soak = 0;
defineFx('world:puddle', 19, 10, 6, (p, f) => {
  const r = [2, 3.5, 5, 6.5, 8, 9][f]!;
  for (let y = 0; y < 10; y++) for (let x = 0; x < 19; x++) {
    const k = Math.hypot(x - 9 + Math.sin(y * 1.3) * 0.8, (y - 4.5) * 1.9) / r;
    if (k > 1.02 || (k > 0.88 && BAYER[(y % 4) * 4 + (x % 4)]! < 8)) continue;
    p.px(x, y, k > 0.78 && y > 4 ? '#4f7390' : k > 0.72 ? '#5d86a4' : '#7fabc6');
  }
  if (f > 1) p.rect(6, 3, 4, 1, '#dcf0f6');
  if (f > 3) p.rect(11, 5, 3, 1, '#b4d6e4');
});
always((_fx, g) => {
  const s = sight(g);
  soak = raining > 0.4 && s.out ? Math.min(1, soak + 1 / 700) : Math.max(0, soak - 1 / 1200);
  if (hollowStamp === s.stamp) return;
  hollowStamp = s.stamp;
  // (While the picture slides they stay as they are.)
  if (Math.abs(g.cam.x % 1) > 0.01 || Math.abs(g.cam.y % 1) > 0.01) return;
  const list: Cell[] = s.hard.length > 5 ? s.hard : s.region === 'snow' || s.region === 'desert' ? [] : s.open.filter((c) => !(kindAt(s, c.x, c.y) & (IS.meadow | IS.reeds)));
  hollows = [];
  for (const c of [...list].sort((p, q) => p.h - q.h)) {
    if (hollows.length >= 5) break;
    if (hollows.every((o) => Math.hypot(o.x - c.x - 8, o.y - c.y - 8) > 28)) hollows.push({ x: c.x + 8, y: c.y + 9 });
  }
});
const puddleAt = (x: number, y: number): boolean => {
  for (let i = 0; i < hollows.length; i++) if (deep(i) > 1 && Math.abs(hollows[i]!.x - x) < 8 && Math.abs(hollows[i]!.y - y) < 5) return true;
  return false;
};
/** How far the i-th of them has filled: -1 dry, 0 to 5. */
const deep = (i: number): number => Math.min(5 - (i & 1), Math.floor(soak * 9 - i * 0.6) - 1);
paint('floor', (ctx, cx, cy, fx, g) => {
  if (soak <= 0 || !sight(g).out) return;
  hollows.forEach((o, i) => {
    const f = deep(i);
    if (f >= 0) fx.cell(ctx, 'world:puddle', f, o.x, o.y, 0, 0, cx, cy);
  });
});
const PLASH: Spray = { ...DROP, speed: [16, 40], up: [30, 58], life: [18, 26], size: [2, 1] };
const RINGS = ramp('#ffffff', '#cfeef0', '#9fd0de');
always((fx, g) => {
  if (soak <= 0.15 || raining <= 0.3 || fx.now % 9 !== 0 || !sight(g).out || hollows.length === 0) return;
  const i = Math.floor(fx.r() * hollows.length);
  const o = hollows[i]!;
  if (deep(i) > 1) fx.ring(o.x + fx.rr(-5, 5), o.y + fx.rr(-2, 2), 1, 4, 14, RINGS, { flat: 0.5, layer: 'floor' });
});
on('step', (e, fx) => {
  if (soak <= 0 || (e.who !== 'hero' && e.who !== 'dog') || !puddleAt(e.x, e.y)) return;
  fx.ring(e.x, e.y, 3, 10, 18, RINGS, { flat: 0.5, layer: 'floor' });
  fx.spray(PLASH, 5, e.x, e.y);
});

// --------------------------------------------------- ground that came loose
/** A piece of the ground itself: turf on top, a tapering root of earth below. It turns slowly. */
defineFx('world:lump', 15, 14, 4, (p, f) => {
  const w = [13, 11, 9, 11][f]!;
  const x = (15 - w) >> 1;
  p.rect(x + 1, 0, w - 2, 1, '#c2b0f0');
  p.rect(x, 1, w, 2, '#9a86cc');
  p.rect(x, 3, w, 1, '#5f4c86');
  for (let j = 0; j < 8; j++) {
    const n = Math.max(1, Math.round(w - 2 - j * (w - 2) / 8 - (j % 3 === 2 ? 1 : 0)));
    const at = x + 1 + ((w - 2 - n) >> 1) + (f === 1 ? 1 : f === 3 ? -1 : 0);
    p.rect(at, 4 + j, n, 1, j < 2 ? '#6a4f5e' : j < 5 ? '#4f3a4a' : '#382a3a');
    if (j % 3 === 1 && n > 3) p.px(at + 1 + ((f + j) % (n - 2)), 4 + j, '#8f7280');
  }
  p.rect(x + 2 + f, 0, 2, 1, '#65d0c8');
});
paint('floor', (ctx, cx, cy, fx, g) => {
  const s = sight(g);
  if (s.life.drift !== 'rift' || s.voids.length < 6) return;
  // Over the void and nowhere else: one here, one there, bobbing out of step.
  let n = 0;
  for (const c of s.voids) {
    if (c.h > 0.14 || n >= 4 || !inView(c, cx, cy)) continue;
    if (kindAt(s, c.x + 8, c.y + 24) !== 0 || kindAt(s, c.x + 8, c.y - 8) !== 0 || kindAt(s, c.x - 8, c.y + 8) !== 0 || kindAt(s, c.x + 24, c.y + 8) !== 0) continue;
    n++;
    const t = fx.now + c.h * 9000;
    const y = c.y + 8 + Math.sin(t * 0.02) * 3;
    fx.cell(ctx, 'world:lump', Math.floor(t / 70) & 3, c.x + 8, y, 0, 0, cx, cy);
    // A crumb falls off now and then.
    const k = t % 210;
    if (k < 40) {
      ctx.fillStyle = '#6a4f5e';
      ctx.fillRect(Math.round(c.x + 7 - cx), Math.round(y + 6 + k * k * 0.016 - cy), k < 26 ? 2 : 1, k < 26 ? 2 : 1);
    }
  }
});

// ------------------------------------------- what hangs and falls in the air
interface Mote { x: number; y: number; v: number; s: number }
const motes: Mote[] = Array.from({ length: 34 }, (_, i) => ({ x: hash(i, 1, 9) * 184, y: hash(i, 2, 9) * 168, v: 0.7 + hash(i, 3, 9) * 0.6, s: hash(i, 4, 9) }));
const DRIFT: Record<Drift, { vx: number; vy: number; sway: number; wind: number; mid?: boolean }> = {
  snow: { vx: 0.12, vy: 0.42, sway: 5, wind: 1.7 }, ash: { vx: 0.1, vy: 0.2, sway: 6, wind: 0 }, rift: { vx: 0, vy: -0.16, sway: 3, wind: 0 },
  spore: { vx: 0.06, vy: -0.05, sway: 7, wind: 0.4, mid: true }, cinder: { vx: 0.08, vy: -0.45, sway: 4, wind: 0 },
};
always((_fx, g) => {
  const d = sight(g).life.drift;
  if (!d) return;
  const k = DRIFT[d];
  for (const m of motes) {
    const w = k.wind > 0 ? windAt(g.cam.x + mod(m.x - g.cam.x, 184) - 12, g.cam.y + mod(m.y - g.cam.y, 168) - 12) * k.wind : 0;
    m.x += (k.vx + w) * m.v;
    m.y += (k.vy - w * 0.1) * m.v;
  }
});
function field(ctx: CanvasRenderingContext2D, cx: number, cy: number, fx: Fx, g: Game, mid: boolean): void {
  const life = sight(g).life;
  const d = life.drift;
  if (!d || (DRIFT[d].mid === true) !== mid || (g.room?.dark && !mid)) return;
  const n = share(fx, (life.drifts ?? 8) * (quiet(g) ? 0.5 : 1) * (d === 'rift' ? 0.6 : 1));
  for (let i = 0; i < n; i++) {
    const m = motes[i]!;
    const x = Math.round(mod(m.x + Math.sin(fx.now * 0.02 + m.s * 40) * DRIFT[d].sway - cx, 184) - 12);
    const y = Math.round(mod(m.y - cy, 168) - 12);
    const t = (fx.now + m.s * 700) % 160;
    switch (d) {
      case 'snow': {
        const big = m.s > 0.55;
        // (Its own bit of shade, or nobody would see it on white ground.)
        ctx.fillStyle = '#b4cbdf';
        ctx.fillRect(x + (big ? 1 : 0), y + (big ? 2 : 1), 2, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, big ? 3 : 2, big ? 2 : 1);
        if (big) ctx.fillRect(x + 1, y - 1, 1, 4);
        break;
      }
      case 'ash':
        if (m.s < 0.22) {
          // One in five still glows, and goes up instead.
          const up = Math.round(mod(-m.y * 1.4 - cy, 168) - 12);
          ctx.fillStyle = '#5a2a28';
          ctx.fillRect(x - 1, up, 4, 2);
          ctx.fillStyle = t < 80 ? '#f1783a' : t < 110 ? '#ffd68a' : '#c8502c';
          ctx.fillRect(x, up, 2, 1);
        } else {
          // Flakes that rock on their way down: broadside, then on edge.
          const big = m.s > 0.62;
          const edge = ((fx.now + m.s * 700) >> 4) & 1;
          ctx.fillStyle = '#2a2431';
          ctx.fillRect(x, y + (big && !edge ? 2 : 1), big ? 3 : 2, 1);
          ctx.fillStyle = big ? '#c4bac2' : '#948b96';
          ctx.fillRect(x, y, big ? (edge ? 3 : 2) : edge ? 2 : 1, big && !edge ? 2 : 1);
        }
        break;
      case 'cinder':
        ctx.fillStyle = t < 60 ? '#ffd68a' : t < 120 ? '#f1783a' : '#a83a24';
        ctx.fillRect(x, y, 1, t < 60 ? 2 : 1);
        break;
      case 'rift': {
        // Splinters, always two together: one violet, one teal, a little out of step.
        const wide = m.s > 0.6 ? 3 : 2;
        for (let k = 0; k < 2; k++) {
          const px = x + (k ? 5 : 0);
          const py = y + (k ? 2 + Math.round(Math.sin(fx.now * 0.03 + m.s * 30) * 2) : 0);
          ctx.fillStyle = '#2a2040';
          ctx.fillRect(px, py + 1, wide, 2);
          ctx.fillStyle = k ? '#9a5ad8' : '#2fa8a4';
          ctx.fillRect(px, py, wide, 2);
          ctx.fillStyle = k ? '#e6ccff' : '#c4fff2';
          ctx.fillRect(px, py, wide - 1, 1);
        }
        break;
      }
      default:
        if (t > 110) break;
        ctx.fillStyle = '#dff0a8';
        ctx.fillRect(x, y, 1, 1);
        if (t > 30 && t < 80) {
          ctx.fillRect(x - 1, y, 3, 1);
          ctx.fillRect(x, y - 1, 1, 3);
        }
    }
  }
}
paint('mid', (ctx, cx, cy, fx, g) => field(ctx, cx, cy, fx, g, true));
paint('over', (ctx, cx, cy, fx, g) => field(ctx, cx, cy, fx, g, false));

// --------------------------------------------------------------- blown sand
// Low ribbons that snake over the sand, grains between them. Once in a few
// minutes a storm: the same, dense and fast, and the whole air is yellow.
let blowing = 0;
let sands = false;
let until = 5200;
/** For the preview. */
export function setSandstorm(on: boolean): void {
  sands = on;
  blowing = on ? 1 : 0;
  until = on ? 600 : 100000;
}
always((fx, g) => {
  const s = sight(g);
  const here = s.region === 'desert' && s.sand.length > 12 && !quiet(g);
  if (here && --until <= 0) {
    sands = !sands;
    until = sands ? 600 : fx.rr(9000, 14000);
  }
  const want = here && sands ? 1 : 0;
  blowing = want > blowing ? Math.min(1, blowing + 0.012) : Math.max(0, blowing - 0.012);
  if (blowing > 0.4 && fx.now % 4 === 0) {
    // Off the crests, and off the side of him that faces it.
    const c = s.sand[Math.floor(fx.r() * s.sand.length)];
    if (c) fx.bits.spray(HOP, 2, c.x + fx.rr(0, 16), c.y + fx.rr(4, 14), 1, 0);
    if (fx.now % 12 === 0) fx.bits.spray(HOP, 1, fx.heroX + 4, fx.heroY - fx.rr(2, 14), 1, 0);
  }
});
const HOP: Spray = { ramp: stuff('sand'), speed: [90, 150], spread: 0.2, up: [10, 40], grav: 90, drag: 0.8, life: [16, 30], size: [2, 1], layer: 'floor' };
/** One stroke of sand: thin and broken at both ends. */
function stroke(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, light: boolean): void {
  ctx.fillStyle = light ? '#ffeebc' : '#f0cc88';
  ctx.fillRect(x, y, len, 1);
  ctx.fillStyle = '#e6bd78';
  ctx.fillRect(x - 3, y, 2, 1);
  ctx.fillRect(x + len, y, 2, 1);
  ctx.fillRect(x + len + 3, y, 1, 1);
}
paint('floor', (ctx, cx, cy, fx, g) => {
  const s = sight(g);
  if (s.region !== 'desert' || s.sand.length === 0) return;
  const full = blowing > 0;
  if (full) {
    // The ground is lost in it; whoever stands there is not (this lies under them).
    ctx.globalAlpha = Math.ceil(blowing * 4) * 0.08;
    ctx.fillStyle = '#ecc98c';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.globalAlpha = 1;
  }
  const bands = full ? 14 : 5;
  const per = share(fx, full ? 11 : 8);
  for (let b = 0; b < bands; b++) {
    const y0 = mod(hash(b, 8, 13) * 160 + b * 31 - cy, 156) - 4;
    const v = (full ? 4.2 : 2.4) + hash(b, 9, 13);
    for (let i = 0; i < per; i++) {
      const h = hash(i, b, 14);
      const x = mod(i * (208 / per) + h * 9 + fx.now * v - cx, 208) - 24;
      const wx = x + cx;
      const y = y0 + Math.sin(wx * 0.05 + b * 2 + fx.now * 0.01) * 5 + h * 3;
      if (!full && !(kindAt(s, wx, y + cy) & IS.sand)) continue;
      const w = Math.max(blowing, b === 0 ? 0.35 : 0, windAt(wx, y + cy) * 1.1);
      if (w < 0.15) continue;
      const px = Math.round(x);
      const py = Math.round(y);
      if (h < 0.3) {
        ctx.fillStyle = '#fff4d0';
        ctx.fillRect(px, py - 1, 1, 1);
        ctx.fillRect(px + 5, py + 1, 1, 1);
      } else stroke(ctx, px, py, Math.round(3 + w * (full ? 15 : 6) * h), full || h > 0.6);
    }
  }
});
// Heat: the ground glares in short strokes that waver upwards. The picture itself is never bent, walls stand straight.
paint('floor', (ctx, cx, cy, fx, g) => {
  const s = sight(g);
  const hot = s.life.heat && blowing === 0 && raining === 0 && moodNow() === 'day';
  if ((!hot && s.lava.length === 0) || fx.level < 1) return;
  const glare = (list: readonly Cell[], most: number, color: string): void => {
    let n = 0;
    for (const c of list) {
      const t = (fx.now + c.h * 2600) % 520;
      if (t > 90 || n >= most || !inView(c, cx, cy)) continue;
      n++;
      const up = t * 0.09;
      const long = t < 20 || t > 70 ? 3 : 7;
      ctx.fillStyle = color;
      for (let k = 0; k < 2; k++) for (let j = 0; j < long; j++) {
        if ((j + k + (t >> 3)) % 4 === 3) continue;
        ctx.fillRect(Math.round(c.x - cx) + 4 + k * 5 + Math.round(Math.sin((j - t * 0.16) * 0.9 + k)), Math.round(c.y - cy + 10 - k * 2 - up) - j, 1, 1);
      }
    }
  };
  if (hot) glare(s.sand, 6, '#fff0c4');
  glare(s.lava, 4, '#ffe08a');
});

// -------------------------------------------------------------------- mist
for (const color of ['#a9bcae', '#98a0cc', '#f4dfe0']) {
  // A low bank with a ragged rim, and its denser heart.
  defineFx(`world:mist${color}`, 112, 26, 2, (p, f) => {
    const lobes = [0, 1, 2, 3, 4, 5].map((i) => ({ x: 18 + i * 15, y: 14 + (hash(i, 3, 17) - 0.5) * 7, r: 13 + hash(i, 4, 17) * 9 }));
    for (let y = 0; y < 26; y += 2) for (let x = 0; x < 112; x += 2) {
      const k = Math.min(...lobes.map((l) => Math.hypot(x - l.x, (y - l.y) * 2.1) / l.r)) * (f ? 1.7 : 1);
      if (k < 0.8 || (k < 1 && BAYER[((y >> 1) % 4) * 4 + ((x >> 1) % 4)]! < 8)) p.rect(x, y, 2, 2, color);
    }
  });
}
/** Where mist may lie: over floor, not over walls, pits or bad ground, and not close to a fire. One path per view. */
let mistAt: { stamp: number; lit: number; path: Path2D } = { stamp: -1, lit: -1, path: null as unknown as Path2D };
function misty(g: Game): Path2D {
  const s = sight(g);
  const fires: [number, number][] = [];
  if (!s.out) for (const a of nearby(g)) if (a.type === 'torch' && a.d.lit === true && !a.off) fires.push([a.x + 8, a.y + 8]);
  if (mistAt.stamp === s.stamp && mistAt.lit === fires.length) return mistAt.path;
  const path = new Path2D();
  const x0 = Math.floor(g.cam.x / TILE) - 1;
  const y0 = Math.floor(g.cam.y / TILE) - 1;
  // (Half tiles, so that the edge around a fire is not a staircase of whole ones.)
  for (let y = y0 * 2; y < y0 * 2 + 24; y++) {
    let from = -1;
    for (let x = x0 * 2; x <= x0 * 2 + 26; x++) {
      const px = x * 8 + 4;
      const py = y * 8 + 4;
      const k = kindAt(s, px, py);
      const ok = x < x0 * 2 + 26 && (s.out ? !(k & IS.murk) : (k & IS.floor) !== 0) && fires.every(([fx0, fy0]) => Math.hypot(px - fx0, py - fy0) > 34);
      if (ok && from < 0) from = x;
      if (!ok && from >= 0) {
        path.rect(from * 8, y * 8, (x - from) * 8, 8);
        from = -1;
      }
    }
  }
  mistAt = { stamp: s.stamp, lit: fires.length, path };
  return path;
}
paint('floor', (ctx, cx, cy, fx, g) => {
  const s = sight(g);
  const dawn = moodNow() === 'dawn' && s.out && raining === 0;
  const color = s.life.mist ?? (dawn ? '#f4dfe0' : '');
  if (color === '' || (townOf(g) !== '' && !dawn)) return;
  const n = fx.level > 1 ? (s.out ? 5 : 4) : 2;
  ctx.save();
  if (!dawn) {
    ctx.translate(-Math.round(cx), -Math.round(cy));
    ctx.clip(misty(g));
    ctx.translate(Math.round(cx), Math.round(cy));
  }
  for (let i = 0; i < n; i++) {
    const v = i % 2 ? 0.1 : -0.07;
    const x = cx + mod(i * 131 + fx.now * v - cx, 290) - 64;
    const y = cy + mod(i * 47 + 20 - cy, 170) - 12;
    ctx.globalAlpha = s.out ? 0.24 : 0.2;
    for (let f = 0; f < 2; f++) fx.cell(ctx, `world:mist${color}`, f, x, y, 0, 0, cx, cy);
  }
  ctx.restore();
});

// ------------------------------------------------ light thrown up by water
paint('floor', (ctx, cx, cy, fx, g) => {
  if (!sight(g).life.caustics || fx.level < 1 || g.room?.dark) return;
  // (They move slowly: the lines are laid out anew every fifth frame, in map pixels.)
  const lines = g.map === rippleMap && fx.now - rippleAt < 5 && fx.now >= rippleAt && Math.abs(cx - rippleX) + Math.abs(cy - rippleY) < 1 ? ripple! : lay(fx, g, cx, cy);
  ctx.save();
  ctx.translate(-Math.round(cx), -Math.round(cy));
  ctx.fillStyle = '#e3ffff';
  ctx.globalAlpha = 0.5;
  ctx.fill(lines);
  ctx.restore();
});
let ripple: Path2D | null = null;
let rippleMap: unknown = null;
let rippleAt = -99;
let rippleX = 0;
let rippleY = 0;
function lay(fx: Fx, g: Game, cx: number, cy: number): Path2D {
  const path = new Path2D();
  const t = fx.now * 0.016;
  const ox = Math.round(cx);
  const oy = Math.round(cy);
  // Two families of slow waves; where they cross, the net shows.
  for (let j = 0; j < 8; j++) {
    const s = j & 1 ? 1 : -1;
    for (let x = 0; x < VIEW_W; x += 4) {
      const wx = x + ox;
      // Broken where it is darkest.
      if (Math.sin(wx * 0.03 + j * 2.1 + t * 0.6) < -0.35) continue;
      const y = Math.round(mod(j * 21 - oy + Math.sin(wx * 0.055 * s + t + j * 1.7) * 9 + Math.sin(wx * 0.12 - t * 0.7 + j) * 4, 168) - 12) + oy;
      if (fx.ground(wx, y) === 1 || fx.ground(wx + 3, y + 1) === 1) continue;
      path.rect(wx, y, 4, Math.sin(wx * 0.05 + j + t) > 0.5 ? 2 : 1);
    }
  }
  [ripple, rippleMap, rippleAt, rippleX, rippleY] = [path, g.map, fx.now, cx, cy];
  return path;
}
