// What a guardian's anger does to its room, for good: the light goes one step
// towards its colour, traces of it lie along the walls, and something drifts
// all one way in the outer third of the picture. None of it comes near the
// middle, where the fight is.

import { VIEW_H, VIEW_W } from '../../../core/config';
import type { Game } from '../../../game/game';
import type { Actor } from '../../../game/types';
import type { Pix } from '../../art/draw';

import { paint, type Fx } from '../core';
import { inkOf, type Ramp } from '../palette';
import { BAYER, defineFx } from '../sprites';

/** What drifts: a picture of 4 frames in the colours of a ramp. */
export type AirPic = 'leaf' | 'petal' | 'flake' | 'ember' | 'drop' | 'grit' | 'glint' | 'spark' | 'gust' | 'puff' | 'scrap';
/** What lies there: 3 variants. */
export type Trace = 'leaves' | 'petals' | 'puddle' | 'sand' | 'shards' | 'streaks' | 'scorch' | 'oil' | 'scraps' | 'eyes' | 'seam' | 'rubble' | 'roots' | 'scales' | 'frost' | 'glass' | 'ash' | 'tiles';
export interface Anger {
  /** The floor is multiplied by this, once per stage. */
  tint: string;
  trace: Trace;
  air: AirPic;
  /** Across the picture above and below the fight, or down (up) at its sides. */
  way: 'across' | 'down' | 'up';
  /** Pixels a second. */
  speed: number;
}

const shades = (r: Ramp): [string, string, string] => [inkOf(r[Math.min(1, r.length - 1)]!), inkOf(r[Math.min(2, r.length - 1)]!), inkOf(r[r.length - 1]!)];

// ------------------------------------------------------------------- pictures
const AIR: Record<AirPic, (p: Pix, f: number, c: [string, string, string]) => void> = {
  leaf(p, f, [a, b, c]) {
    if (f % 2 === 0) {
      p.rect(2, 3, 4, 2, b);
      p.rect(2, 3, 3, 1, a);
      p.px(f ? 1 : 6, f ? 5 : 2, c);
      p.rect(3, 5, 3, 1, c);
    } else {
      p.rect(3, 2, 2, 4, b);
      p.rect(f === 1 ? 3 : 4, 2, 1, 3, a);
      p.px(f === 1 ? 5 : 2, 6, c);
    }
  },
  petal(p, f, [a, b, c]) {
    p.rect(2, 3, f % 2 ? 3 : 4, 2, b);
    p.rect(3, f % 2 ? 2 : 3, 2, f % 2 ? 4 : 1, a);
    p.px(f < 2 ? 5 : 2, 5, c);
  },
  flake(p, f, [a, b, c]) {
    p.rect(3, 2, 2, 4, b);
    p.rect(2, 3, 4, 2, b);
    p.rect(3, 3, 2, 2, f % 2 ? '#ffffff' : a);
    p.px(5, 5, c);
  },
  ember(p, f, [a, b, c]) {
    p.rect(3, 3, 2, 2, f % 2 ? a : b);
    p.px(3 + (f & 1), 5, b);
    p.px(3 + ((f >> 1) & 1), 6, c);
  },
  drop(p, _f, [a, b, c]) {
    p.rect(3, 0, 1, 4, c);
    p.rect(3, 4, 2, 3, b);
    p.px(3, 4, a);
  },
  grit(p, f, [a, b, c]) {
    p.rect(2, 2, 3 + (f & 1), 3, b);
    p.rect(2, 2, 2, 1, a);
    p.rect(2, 5, 3 + (f & 1), 1, c);
  },
  glint(p, f, [a, b]) {
    const l = [1, 2, 3, 2][f]!;
    p.rect(4 - l, 4, l * 2 + 1, 1, b);
    p.rect(4, 4 - l, 1, l * 2 + 1, b);
    p.px(4, 4, '#ffffff');
    p.px(4, 3, a);
  },
  spark(p, f, [a, b]) {
    const at = f & 1 ? [[3, 1], [4, 2], [3, 3], [4, 4], [5, 5]] : [[5, 1], [4, 2], [4, 3], [3, 4], [3, 5]];
    at.forEach(([x, y], i) => p.rect(x!, y!, i % 2 ? 2 : 1, 1, i % 2 ? b : a));
  },
  gust(p, f, [a, b, c]) {
    for (let x = 0; x < 9; x++) p.px(x, 3 + ((x + f) >> 2) % 2, x > 5 ? a : x > 2 ? b : c);
    if (f % 2) p.rect(2, 6, 4, 1, c);
  },
  puff(p, f, [a, b, c]) {
    p.ell(4.5, 4.5, 2.4 + (f & 1) * 0.6, 2.4, b);
    p.rect(3, 3, 2, 1, a);
    p.rect(4, 6, 2, 1, c);
  },
  scrap(p, f, [a, b, c]) {
    for (let i = 0; i < 5; i++) p.rect(2 + i, 3 + Math.round(Math.sin((i + f * 2) * 1.1)), 1, 2, i < 2 ? a : b);
    p.px(6, 5 + (f & 1), c);
  },
};
export function airPic(kind: AirPic, r: Ramp): string {
  const id = `air:${kind}:${r.join()}`;
  if (!made.has(id)) {
    made.add(id);
    defineFx(id, 9, 9, 4, (p, f) => AIR[kind](p, f, shades(r)));
  }
  return id;
}
const made = new Set<string>();
const spot = (p: Pix, x: number, y: number, rx: number, ry: number, c: string, holes: number): void => {
  for (let j = Math.floor(y - ry); j <= y + ry; j++) for (let i = Math.floor(x - rx); i <= x + rx; i++) {
    const d = ((i + 0.5 - x) / rx) ** 2 + ((j + 0.5 - y) / ry) ** 2;
    if (d <= 1 && (d < 0.35 || BAYER[((j + 8) % 4) * 4 + ((i + 8) % 4)]! >= holes)) p.px(i, j, c);
  }
};
const bit = (p: Pix, x: number, y: number, w: number, h: number, a: string, b: string): void => {
  p.rect(x, y, w, h, a);
  p.rect(x, y + h, w, 1, b);
};
const TRACE: Record<Trace, (p: Pix, f: number, c: [string, string, string]) => void> = {
  leaves(p, f, [a, b, c]) {
    [[3, 4], [10, 2], [14, 8], [7, 9], [18, 5]].forEach(([x, y], i) => {
      if ((i + f) % 5 === 4) return;
      bit(p, x!, y!, i % 2 ? 4 : 3, 2, i % 3 ? b : a, c);
      p.px(x! - 1, y! + 1, c);
    });
  },
  petals(p, f, [a, b, c]) {
    [[4, 3], [9, 7], [15, 4], [18, 9]].forEach(([x, y], i) => {
      if ((i + f) % 4 === 3) return;
      bit(p, x!, y!, 3, 2, b, c);
      p.rect(x!, y!, 2, 1, a);
    });
  },
  // (A thin film of wet, not a pool: nobody could take it for deep water.)
  puddle(p, f) {
    spot(p, 12, 7, 9 - f, 3.6, '#6f9fc0', 5);
    p.rect(8, 6, 4, 1, '#c8e4ee');
    p.rect(13, 8, 3, 1, '#c8e4ee');
  },
  sand(p, f, [a, b]) {
    spot(p, 12, 8, 11 - f, 4, b, 8);
    spot(p, 11, 7, 7, 2.4, a, 5);
  },
  shards(p, f, [a, b, c]) {
    [[5, 9, 5], [11, 10, 8], [16, 9, 4]].forEach(([x, y, h], i) => {
      const n = h! - ((i + f) % 3);
      for (let j = 0; j < n; j++) {
        const w = j < n - 2 ? 2 : 1;
        p.rect(x! - (i === 0 ? j >> 2 : 0) + (i === 2 ? j >> 2 : 0), y! - j, w, 1, j % 3 ? b : a);
        p.px(x! + w, y! - j, c);
      }
    });
  },
  streaks(p, f, [, b, c]) {
    for (let i = 0; i < 4; i++) for (let x = 0; x < 16 - i * 2; x++) if ((x + i) % 7 < 5) p.px(3 + x + f, 2 + i * 3 + Math.round(Math.sin(x * 0.3 + i) * 1), i % 2 ? c : b);
  },
  scorch(p, f) {
    spot(p, 12, 6, 8 - f, 3.4, '#7a5236', 7);
    spot(p, 11, 6, 3, 1.4, '#54382c', 4);
  },
  oil(p, f) {
    spot(p, 11, 7, 7 - f, 2.8, '#7a5236', 7);
    spot(p, 16, 9, 3.4, 1.6, '#7a5236', 5);
    p.rect(8, 6, 3, 1, '#c99a68');
  },
  scraps(p, f, [a, b, c]) {
    for (let i = 0; i < 3; i++) for (let x = 0; x < 9 - i; x++) p.rect(2 + i * 6 + x * (i + f === 2 ? 1 : 1), 4 + i * 2 + Math.round(Math.sin(x * 0.7 + f) * 1.4), 1, 2, x < 3 ? a : x > 6 ? c : b);
  },
  eyes(p, f, [, b, c]) {
    for (const [x, y] of [[4, 4], [13 + f, 8]] as const) {
      for (let i = 0; i < 7; i++) p.px(x + i, y + Math.round(Math.sin((i / 6) * Math.PI) * 2), b);
      for (const i of [1, 3, 5]) p.px(x + i, y + 3, c);
    }
  },
  seam(p, f) {
    let y = 5;
    for (let x = 1; x < 23; x++) {
      if (x % 4 === 0) y += (x * 7 + f * 5) % 3 - 1;
      p.px(x, y, '#9a4a86');
      p.px(x, y + 1, '#2c1430');
      p.px(x, y + 2, '#3f8a86');
    }
  },
  rubble(p, f, [a, b, c]) {
    [[3, 5, 5, 3], [11, 3, 4, 3], [15, 8, 6, 3], [8, 9, 3, 2]].forEach(([x, y, w, h], i) => {
      if ((i + f) % 4 === 3) return;
      bit(p, x!, y!, w!, h!, b, c);
      p.rect(x!, y!, w! - 1, 1, a);
    });
  },
  roots(p, f, [a, , c]) {
    for (let i = 0; i < 3; i++) for (let x = 0; x < 15; x++) {
      const y = 2 + i * 4 + Math.round(Math.sin(x * 0.45 + i * 2 + f) * 1.5);
      p.rect(3 + x + i, y, 1, x < 9 ? 2 : 1, c);
      if (x < 11) p.px(3 + x + i, y, a);
    }
  },
  scales(p, f, [a, b, c]) {
    spot(p, 12, 6, 10, 4.5, c, 13);
    spot(p, 11 + f, 6, 7, 3, b, 12);
    spot(p, 12, 6, 4, 2, a, 12);
  },
  frost(p, f, [a, b]) {
    spot(p, 12, 6, 10 - f, 5, b, 9);
    for (let i = 0; i < 5; i++) for (let q = 1; q < 7; q++) {
      const x = 12 + Math.round(Math.cos(i * 1.257 + f) * q * 1.4);
      const y = 6 + Math.round(Math.sin(i * 1.257 + f) * q * 0.7);
      p.px(x, y, '#ffffff');
      if (q % 3 === 2) p.px(x + 1, y - 1, a);
    }
  },
  glass(p, f, [a, b, c]) {
    [[4, 4], [9, 8], [14, 3], [18, 8]].forEach(([x, y], i) => {
      if ((i + f) % 4 === 0) return;
      for (let j = 0; j < 4; j++) p.rect(x! + (i % 2 ? j : 0), y! + j, 4 - j, 1, j ? b : a);
      p.px(x!, y! + 4, c);
    });
  },
  ash(p, f) {
    spot(p, 12, 6, 10 - f, 4.6, '#4a424c', 9);
    spot(p, 11, 6, 5, 2.6, '#332d38', 5);
    p.px(9 + f * 2, 6, '#a8603a');
  },
  tiles(p, f) {
    // A slab that has sprung: broken across, one corner lifted by two pixels.
    for (let x = 0; x < 16; x++) {
      const y = 3 + Math.round(x * 0.35 + Math.sin(x * 1.3 + f * 2) * 1.2);
      p.px(3 + x, y, '#5a4a80');
      p.px(3 + x, y + 1, '#e8dcf8');
    }
    for (let i = 0; i < 5; i++) p.px(9 + f * 2 + (i >> 1), 7 + i, '#5a4a80');
    p.rect(f === 1 ? 14 : 3, 2, 5, 1, '#e8dcf8');
    p.rect(f === 1 ? 14 : 3, 3, 5, 1, '#5a4a80');
  },
};
function tracePic(kind: Trace, r: Ramp): string {
  const id = `trace:${kind}:${r.join()}`;
  if (!made.has(id)) {
    made.add(id);
    defineFx(id, 24, 13, 3, (p, f) => TRACE[kind](p, f, shades(r)));
  }
  return id;
}

// ------------------------------------------------------------------- the state of the room
interface Mark { x: number; y: number; f: number; at: number }
interface State { a: Actor; anger: Anger; ramp: Ramp; stage: number; since: number; marks: Mark[] }
const states = new WeakMap<Fx, State>();

/** The room of guardian `a` changes for good (again, with every further stage). */
export function changeRoom(fx: Fx, g: Game, a: Actor, anger: Anger, r: Ramp, stage: number): void {
  let s = states.get(fx);
  if (!s || s.a !== a) states.set(fx, (s = { a, anger, ramp: r, stage: 0, since: 0, marks: [] }));
  if (stage <= s.stage) return;
  s.stage = Math.min(3, stage);
  s.since = fx.now;
  // Traces along the foot of the walls, never in the middle.
  const box = g.room ?? { x: 0, y: 0, w: g.map.width * 16, h: g.map.height * 16 };
  for (let tries = 0, n = 0; tries < 80 && n < 9 && s.marks.length < 27; tries++) {
    const x = box.x + fx.rr(20, box.w - 20);
    const y = box.y + fx.rr(20, box.h - 16);
    if (fx.ground(x, y) !== 0 || Math.hypot(x - a.homeX - a.w / 2, y - a.homeY - a.h / 2) < 44) continue;
    if (![[-22, 0], [22, 0], [0, -20], [0, 18]].some(([ox, oy]) => fx.ground(x + ox!, y + oy!) !== 0)) continue;
    if (fx.ground(x - 10, y) !== 0 || fx.ground(x + 10, y) !== 0 || fx.ground(x, y + 5) !== 0 || fx.ground(x, y - 5) !== 0) continue;
    if (s.marks.some((m) => Math.abs(m.x - x) < 22 && Math.abs(m.y - y) < 12)) continue;
    s.marks.push({ x, y, f: n % 3, at: fx.now + 10 + n * 6 });
    n++;
  }
}
/** The light of the room, for the picture under everybody. Two flat steps a stage, over one second. */
paint('floor', (ctx, cx, cy, fx, g) => {
  const s = states.get(fx);
  if (!s || (g.boss !== s.a && !s.a.dead)) return;
  // When it has fallen the room lets go of it.
  if (s.a.dead) {
    s.since = Math.max(s.since, 0);
    if (s.stage > 0 && fx.now % 40 === 0) s.stage--;
    if (s.stage <= 0 && s.marks.length === 0) return void states.delete(fx);
    if (fx.now % 6 === 0) s.marks.pop();
  }
  if (s.stage > 0) {
    const k = Math.min(1, Math.ceil((fx.now - s.since) / 20) / 3);
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.3 * (s.stage - 1 + k);
    ctx.fillStyle = s.anger.tint;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  const id = tracePic(s.anger.trace, s.ramp);
  for (const m of s.marks) if (fx.now >= m.at) fx.cell(ctx, id, m.f, m.x, m.y, 0, Math.max(0, 4 - ((fx.now - m.at) >> 2)), cx, cy);
});
const PIECES = 12;
paint('mid', (ctx, cx, cy, fx, g) => {
  const s = states.get(fx);
  if (!s || s.stage <= 0 || s.a.dead || g.boss !== s.a || fx.level === 0) return;
  const { way, speed, air } = s.anger;
  const id = airPic(air, s.ramp);
  const n = Math.min(PIECES, fx.many(6 + s.stage * 3));
  for (let i = 0; i < n; i++) {
    // Each keeps to its own row (column) at the rim and comes round again.
    const v = speed * (0.8 + ((i * 7) % 5) * 0.1);
    const run = fx.now * (v / 60) + i * 61.8;
    const side = i % 2;
    const lane = (i * 11) % 24;
    const sway = Math.sin(fx.now * 0.05 + i * 1.7) * 4;
    let x: number;
    let y: number;
    if (way === 'across') {
      x = ((((run - cx) % 184) + 184) % 184) - 12;
      y = (side ? 24 + lane * 0.9 : 114 + lane) + sway;
    } else {
      const down = (((run - cy) % 160) + 160) % 160;
      y = way === 'down' ? down - 8 : VIEW_H + 8 - down;
      x = (side ? 5 + lane : 131 + lane) + sway * (air === 'drop' ? 0 : 1);
    }
    const f = air === 'gust' || air === 'drop' ? i & 3 : ((fx.now + i * 9) >> 3) & 3;
    fx.cell(ctx, id, f, x, y, 0, 0, 0, 0);
  }
});
