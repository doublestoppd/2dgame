// The gift of Blink. Without a word it has to say: here, and then there, with nothing in between.
//
//   0      here, there   the light in the stone changes places between its two lozenges, and back, and again
//   out    out           both leap from the stone: one lies down under his feet, the other in a far corner of the hall
//   leap0  the leaps     he folds up to a line, the line to a point, the point is there; left, right, before the stone,
//    ...                 behind: each leap sooner than the last. The light goes with him; the shape he was stays
//   whole  the figure    the four he has been stand at the corners of one great lozenge: its sides close
//   leap4  home          and he is back in the middle of it, where he never left
//   fold   fold          it closes on him in jumps, and those he was catch up one by one, into the wand

import { PLAYER } from '../../../core/config';
import { drawSprite } from '../../art';
import { dye } from '../spells/tools';
import type { Point } from '../core';
import { inkOf, RAMPS } from '../palette';
import type { Spray } from '../particles';
import { cinematic, type Stage } from './stage';
import { alive, foldIn, given, glow, spent } from './tools';

const [W, L, M, D, DD] = RAMPS.blink.map(inkOf) as [string, string, string, string, string];
const LIGHT = '#8ff0ff';
/** The great lozenge: its two half widths, and how far its middle lies before his feet (behind him stands the stone). */
const WIDE = 47, DEEP = 30, LOW = 3;
/** Where the leaps lead, and which way he looks there: left, right, down, up, home. */
const GOES = [{ x: -1, y: 0, face: 4 }, { x: 1, y: 0, face: 6 }, { x: 0, y: 1, face: 0 }, { x: 0, y: -1, face: 2 }, { x: 0, y: 0, face: 2 }] as const;
const HOME = 4;
/** Widths of a body of 16 pixels as it folds up (two frames each) and opens (one frame each). */
const SHUT = [16, 10, 5, 2, 1] as const, OPEN = [1, 3, 8, 14, 19, 17] as const;
/** Frame of every leap in which he opens again at the other end: the later, the quicker, so that he is still seen everywhere. */
const THERE = [12, 11, 9, 8, 10] as const;

export const leapTo = (hero: Point, n: number): Point => (n < 0 || n >= HOME ? hero : { x: hero.x + GOES[n]!.x * WIDE, y: hero.y + LOW + GOES[n]!.y * DEEP });
const spot = (s: Stage, n: number): Point => leapTo(s.hero, n);
/** The leap he is in or has made last (-1: none yet), and its frame. */
function leapOf(s: Stage): { n: number; t: number } {
  for (let n = HOME; n >= 0; n--) if (s.t >= s.at(`leap${n}`)) return { n, t: s.t - s.at(`leap${n}`) };
  return { n: -1, t: 0 };
}
/** Where he is right now. */
function here(s: Stage): Point {
  const l = leapOf(s);
  return spot(s, l.t < (THERE[l.n] ?? 0) - 3 ? l.n - 1 : l.n);
}
const left = (p: Point): number => Math.round(p.x) - 5 - PLAYER.hitboxOffsetX;
const top = (p: Point): number => Math.round(p.y) - 8 - PLAYER.hitboxOffsetY;

// --------------------------------------------------------------- pictures
/** Those he was: himself in four blues with a bright rim, and holes in him from the feet up, as if he were running out. */
const INKS = [[W, W, L, L, M], [L, M, M, D, DD]] as const;
const shells = new Map<string, HTMLCanvasElement>();
function shell(face: number, shade: 0 | 1): HTMLCanvasElement {
  const key = `${face}|${shade}`;
  let c = shells.get(key);
  if (c) return c;
  const body = dye('hero:raise', face + 1, false, INKS[shade]);
  const from = body.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, 16, 16).data;
  const on = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < 16 && y < 16 && from[(y * 16 + x) * 4 + 3]! > 0;
  c = document.createElement('canvas');
  c.width = c.height = 18;
  const o = c.getContext('2d')!;
  o.drawImage(body, 1, 1);
  for (let y = -1; y < 17; y++) for (let x = -1; x < 17; x++) {
    if (on(x, y)) { if (y > 10 && (x + y) % 2 === 0) o.clearRect(x + 1, y + 1, 1, 1); continue; }
    if (!on(x - 1, y) && !on(x + 1, y) && !on(x, y - 1) && !on(x, y + 1)) continue;
    o.fillStyle = shade === 0 ? W : L;
    o.fillRect(x + 1, y + 1, 1, 1);
  }
  shells.set(key, c);
  return c;
}
/** A lozenge of lines round (x, y), `r` wide and `h` deep; `k` of every side is drawn, from its corners to its middle. */
function lozenge(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, h: number, k: number, thick: number, gaps: boolean): void {
  const half = Math.round(r * Math.min(1, k) * 0.5);
  for (let i = 0; i <= r; i++) {
    if (i > half && i < r - half) continue;
    if (gaps && i % 4 === 3) continue;
    const j = Math.round((i / r) * h);
    for (const [a, b] of [[r - i, j], [r - i, -j], [i - r, j], [i - r, -j]] as const) ctx.fillRect(x + a, y + b, 1, thick);
  }
}

const CHIP: Spray = { ramp: RAMPS.blink, shape: 'cross', speed: [20, 74], up: [4, 26], z: [2, 10], grav: 0, drag: 0.04, life: [12, 26], size: [3, 1], layer: 'over' };
const HANG: Spray = { ramp: RAMPS.blink, shape: 'dot', speed: [0, 3], up: [4, 12], grav: -2, life: [20, 40], size: [1, 1], jitter: 6, layer: 'over' };

/** Lozenges from one place to another, near to far: the way a point goes that is nowhere in between. */
function skip(s: Stage, a: Point, b: Point, delay: number, over: number, up = 3): void {
  const n = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 11));
  for (let i = 1; i < n; i++) s.fx.play('loz', a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n - up, { every: 2, delay: delay + Math.round((i / n) * over), layer: 'over' });
}

/** Which of the two lozenges of the sign holds the light before it leaves: 0 the lower, 1 the upper. Four times it changes (twice, and slowly, with "Reduce flashing"). */
const TICKS = [1, 10, 19, 26], CALM = [1, 19];
const ticks = (s: Stage): number[] => (s.calm ? CALM : TICKS);
const holds = (s: Stage): number => ticks(s).filter((t) => s.t >= t).length % 2;
const MID = [{ x: 7, y: 17 }, { x: 20, y: 6.5 }] as const;

/** The great lozenge on the floor: a dark line under a bright one. It closes in four jumps, never gliding; at the last he stands before it. */
function great(ctx: CanvasRenderingContext2D, s: Stage, cx: number, cy: number): void {
  if (s.t < s.at('whole') || s.t >= s.at('into')) return;
  const f = s.part('fold', 'into'), step = f <= 0 ? 0 : Math.min(3, Math.floor(f * 4)), size = [1, 0.72, 0.46, 0.22][step]!;
  const k = (s.t - s.at('whole')) / 9, x = Math.round(s.hero.x - cx), y = Math.round(s.hero.y + LOW * size - cy);
  const r = Math.round(WIDE * size), h = Math.round(DEEP * size);
  ctx.fillStyle = D;
  lozenge(ctx, x, y + 1, r, h, k, 2, false);
  ctx.fillStyle = s.t < s.at('whole') + 14 || (f > 0 && (f * 4) % 1 < 0.4) ? W : L;
  lozenge(ctx, x, y, r, h, k, 1, false);
  ctx.fillStyle = M;
  if (r > 14) lozenge(ctx, x, y, r - 6, h - 4, k - 0.4, 1, true);
}

cinematic('blink', {
  dusk: '#5a5c80',
  begin(s, fx) {
    // The light goes where he goes, and is not on the way.
    glow(s, fx, s.hero.x, s.hero.y - 4, 48, 48, LIGHT, 400, { at: () => (s.t > 2 && (!alive(s) || s.t >= s.at('into')) ? null : s.t < s.at('out') ? s.cut(MID[holds(s) as 0 | 1]) : { x: here(s).x, y: here(s).y - 4 }), hold: 1 });
  },
  step(s, fx) {
    const { hero } = s;
    // ---- here, there
    for (const t of ticks(s)) if (s.was < t && s.t >= t) {
      const h = holds(s) as 0 | 1, p = s.cut(MID[h]);
      fx.play('loz', p.x, p.y, { every: 2, layer: 'over' });
      skip(s, s.cut(MID[(1 - h) as 0 | 1]), p, 0, 3, 0);
    }
    // ---- out of the stone
    if (s.hit('out')) {
      const lower = s.cut(MID[0]), upper = s.cut(MID[1]);
      fx.spray(CHIP, 8, s.sign.x, s.sign.y);
      skip(s, lower, hero, 0, 8);
      skip(s, upper, spot(s, 0), 6, 10);
    }
    if (s.hit('out', 9)) {
      fx.play('lozmark', hero.x, hero.y, { every: 3, layer: 'floor' });
      fx.jolt(0, 1, 1);
    }
    if (s.hit('out', 17)) {
      const p = spot(s, 0);
      fx.play('lozmark', p.x, p.y, { every: 4, layer: 'floor' });
      glow(s, fx, p.x, p.y, 30, 12, LIGHT, 26);
      fx.spray(HANG, 4, p.x, p.y);
    }
    // ---- the leaps
    const home = s.at('leap4') + THERE[HOME];
    if (s.t >= s.at('leap0') && s.t < home + OPEN.length) fx.gone = fx.now + 2;
    for (let n = 0; n <= HOME; n++) {
      const a = spot(s, n - 1), b = spot(s, n);
      if (s.hit(`leap${n}`)) {
        skip(s, a, b, 3, THERE[n]! - 6);
        fx.play('lozmark', a.x, a.y, { every: 3, layer: 'floor' });
        if (n === 0) fx.split(2, 8);
      }
      if (!s.hit(`leap${n}`, THERE[n]!)) continue;
      fx.play('lozmark', b.x, b.y, { every: 3, layer: 'floor' });
      fx.spray(CHIP, n === HOME ? 14 : 9, b.x, b.y - 3);
      if (n !== HOME) continue;
      fx.split(3, 10);
      fx.warp(hero.x, hero.y - 6, 6, 44, 18, 2);
      glow(s, fx, hero.x, hero.y - 2, 64, 40, '#c4fbff', s.at('into') - s.t, { hold: 0.35 });
      fx.heroMove(12, (t) => ({ y: t < 4 ? -1 : 0 }));
    }
    // ---- one great lozenge, and he in the middle
    if (s.during('leap4', 'fold') && s.every(5)) {
      const p = spot(s, Math.floor(fx.rr(0, 4)));
      fx.spray(HANG, 1, p.x, p.y - 6);
    }
    // ---- into the wand: those he was, in the order in which he was them
    for (let n = 0; n < HOME; n++) if (s.hit('fold', 1 + n * 7)) skip(s, { x: spot(s, n).x, y: spot(s, n).y - 5 }, s.tip, 3, 6, 0);
    if (s.during('fold', 'into')) foldIn(s, fx, 26);
    if (s.hit('into')) {
      given(s, fx);
      fx.play('lozmark', hero.x, hero.y, { every: 4, layer: 'floor' });
    }
  },
  floor(ctx, s, cx, cy) {
    if (s.part('fold', 'into') >= 0.5) great(ctx, s, cx, cy);
  },
  mid(ctx, s, cx, cy) {
    // Himself, while he is not where he stands.
    const l = leapOf(s);
    // (To the very frame in which the game draws him again.)
    if (l.n < 0 || s.fx.now >= s.fx.gone) return;
    const a = spot(s, l.n - 1), b = spot(s, l.n), was = l.n === 0 ? 2 : GOES[l.n - 1]!.face;
    if (l.t < SHUT.length * 2) {
      const w = SHUT[l.t >> 1]!, grow: [number, number] = [w - 16, Math.round((16 - w) * 0.8)];
      drawSprite(ctx, 'hero:raise', was + 1, left(a) - cx, top(a) - cy, { tint: l.t < 2 ? W : l.t < 6 ? L : M, grow });
    }
    const u = l.t - THERE[l.n]!;
    if (u < 0) return;
    const x = left(b) - cx, y = top(b) - cy, face = GOES[l.n]!.face;
    if (u < OPEN.length) drawSprite(ctx, 'hero:raise', face + 1, x, y, { tint: u < 4 ? W : L, grow: [OPEN[u]! - 16, u < 3 ? 9 - u * 3 : 0] });
    else drawSprite(ctx, 'hero:raise', face + 1, x, y);
  },
  over(ctx, s, cx, cy) {
    if (s.part('fold', 'into') < 0.5) great(ctx, s, cx, cy);
    // The stone: where the light is not, the channel is dark.
    const x0 = s.cut({ x: 0, y: 0 }).x - cx, y0 = s.cut({ x: 0, y: 0 }).y - cy;
    if (!spent(s)) {
      const h = s.t < 1 ? -1 : s.t < s.at('out') ? holds(s) : 2;
      for (const c of s.signs.cells) {
        // (The dot between the two belongs to neither.)
        const of = c.y < 12 ? (c.x > 13 ? 1 : c.x > 9 && c.y < 13 ? 2 : 0) : 0;
        if (h < 0) break;
        ctx.fillStyle = h === 2 ? DD : of === h ? ((c.x + c.y) % 2 === 0 ? W : L) : DD;
        ctx.fillRect(Math.round(x0 + c.x), Math.round(y0 + c.y), 1, 1);
      }
      // (Where there are only dots it is whole for as long as the light is there.)
      if (h === 0) for (let i = -5; i <= 5; i++) { ctx.fillStyle = i % 2 ? L : W; ctx.fillRect(Math.round(x0 + 7 - (5 - Math.abs(i))), Math.round(y0 + 16.5 + i), 11 - Math.abs(i) * 2, 1); }
    }
    // Those he was. (Not the first: there he comes home to.)
    for (let n = 0; n < HOME; n++) {
      const born = s.at(`leap${n + 1}`) + 6, dies = s.at('fold') + 1 + n * 7;
      if (s.t < born || s.t >= dies + 8) continue;
      const p = spot(s, n), u = s.t - dies, age = s.t - born;
      const c = shell(GOES[n]!.face, u >= 0 ? 0 : age < 8 ? 0 : s.t >= s.at('whole') && s.t < s.at('whole') + 16 ? 0 : 1);
      if (u < 0) { ctx.drawImage(c, left(p) - 1 - cx, top(p) - 1 - cy); continue; }
      const w = SHUT[Math.min(4, 1 + (u >> 1))]!;
      ctx.drawImage(c, Math.round(p.x - cx - w / 2), top(p) - 1 - u - cy, w, 18 + u);
    }
  },
});
