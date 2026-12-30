// The gift of Gale. Without a word it has to say: everything loose goes with it, and now it goes where you point.
//
//   0      draft    air whistles through the cuts of the sign, from left to right
//   out    gust     it bursts out of the stone and hits him: he slides back, his hat is gone; with it come leaves from outside
//   round  round    the wind races round the room along its walls, a train of leaves and his hat behind it
//   whirl  whirl    it closes in on him: a funnel; he is off his feet and turns in it like a top
//   fold   in       he points his wand up, and the whole funnel runs into its tip
//   into   still    and it is still. Leaves sink to the floor all over the room; the last thing to come down is his hat, on his head
//
// It is the only gift that never stands: every line is one long stroke that has come out of the stone and ends in the wand.

import { PLAYER } from '../../../core/config';
import { hash, Pix } from '../../art/draw';
import { HERO_LOOK, paintHumanoid, type Look } from '../../art/creatures';
import { LOOKS } from '../../../game/data';
import { OBJECTS } from '../../art/objects';
import { SIGN } from '../../art/tabletsign';
import { type Fx, type Point } from '../core';
import { RAMPS } from '../palette';
import type { Spray } from '../particles';
import { defineFx } from '../sprites';
import { cinematic, type Stage } from './stage';
import { foldIn, given, glow } from './tools';

const W = '#ffffff', L = '#d2f5dc', M = '#8fd8a8', D = '#4f9a72';

// --------------------------------------------------------------- pictures
/** Him without his hat: standing (four ways, two beats each) and with the wand up; and the hat by itself, seen from four sides. */
const lookOf = (hat: boolean): Look => { const l = LOOKS.hero ?? HERO_LOOK; return hat ? l : { ...l, hat: undefined }; };
const figure = (hat: boolean, f: number): Pix => { const p = new Pix(16, 16); paintHumanoid(p, lookOf(hat), f); return p; };
defineFx('gift:bare', 16, 16, 9, (p, f) => {
  if (f < 8) { const q = figure(false, f); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, q.get(x, y) ?? null); return; }
  // (The pose of the raised wand stands one pixel lower: whatever in it is hat becomes hair.)
  const pose = new Pix(16, 16), hatted = figure(true, 0), bare = figure(false, 0);
  OBJECTS['hero:hold']!.paint(pose, 0);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const c = pose.get(x, y), was = hatted.get(x, y - 1), now = bare.get(x, y - 1);
    p.px(x, y, c === was && was !== now ? now ?? null : c ?? null);
  }
});
defineFx('gift:hat', 16, 12, 4, (p, f) => {
  const way = [0, 2, 1, 3][f]! * 2, hatted = figure(true, way), bare = figure(false, way);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 16; x++) if (hatted.get(x, y) !== bare.get(x, y) && hatted.get(x, y)) p.px(x, y + 2, hatted.get(x, y));
});
/** A leaf that turns over as it flies: three colours, four pictures each. */
const LEAF = [['#eef7b0', '#b4d468', '#6f9a48'], ['#fff0b0', '#f0b850', '#b87a38'], ['#d8f0b8', '#86c07a', '#4a8458']] as const;
defineFx('gift:leaf', 7, 6, 12, (p, f) => {
  const [l, m, d] = LEAF[Math.floor(f / 4)]!;
  const rows = [['..lm...', '.lmmd..', 'llmmmd.', '.mmddd.', '...d...'], ['.......', '.llmm..', 'lmmmmdd', '..ddd..'], ['...lm..', '..lmmd.', '..lmmd.', '...md..', '....d..'], ['....ll.', '..lmmd.', '.lmmd..', '.mmd...', 'd......']][f % 4]!;
  p.stamp(rows, { l, m, d }, 0, 0);
});
/** The same leaf lying on the floor. */
defineFx('gift:lying', 5, 3, 3, (p, f) => { const [l, m, d] = LEAF[f]!; p.stamp(['.lm..', 'lmmmd', '..dd.'], { l, m, d }, 0, 0); });

/** A piece of a stroke, `w` thick, laid down in as few bars as there are steps in it (`line` puts down every pixel by itself). */
function bar(ctx: CanvasRenderingContext2D, ax: number, ay: number, bx: number, by: number, w: number): void {
  const x0 = Math.round(ax), y0 = Math.round(ay), dx = Math.round(bx) - x0, dy = Math.round(by) - y0, flat = Math.abs(dx) >= Math.abs(dy);
  const n = Math.min(Math.abs(dx), Math.abs(dy)) + 1, long = (flat ? dx : dy) / n, side = Math.sign(flat ? dy : dx), o = (w - 1) >> 1;
  for (let i = 0; i < n; i++) {
    const a = Math.round((flat ? x0 : y0) + long * i), b = Math.round((flat ? x0 : y0) + long * (i + 1)), lo = Math.min(a, b) - o, len = Math.abs(b - a) + w, at = (flat ? y0 : x0) + side * i - o;
    if (flat) ctx.fillRect(lo, at, len, w);
    else ctx.fillRect(at, lo, w, len);
  }
}

// ------------------------------------------------------------- the way of the wind
const smooth = (k: number): number => k * k * (3 - 2 * k);
const clamp = (k: number): number => Math.max(0, Math.min(1, k));
let room = { x: 0, y: 0, a: 60, b: 44 };
/** Pixels from the stone to the far wall, and round the room for every radian. */
let drop = 90;
const ROUND = 58, BEND = 24;
/**
 * The one long way it takes, in pixels from the sign: down through him to the wall, round the room, and closer and closer
 * about him. `lane`: how far beside the middle of the stream.
 */
function wayOf(s: Stage, u: number, lane: number): Point {
  const x0 = s.sign.x + lane * 2.1, wideA = room.a - lane, deepB = room.b - lane;
  // Where the fall meets the wall, and the angle at which the round begins: a bend of BEND pixels lies between the two.
  const X = Math.max(-0.9, Math.min(0.9, (x0 - BEND - room.x) / wideA)), low = Math.pow(1 - X * X * X * X, 0.25), wall = room.y + low * deepB, top = s.sign.y + 4, fall = wall - BEND - top;
  if (u < fall) { const k = u / fall; return { x: s.sign.x + lane * (0.9 + 1.2 * k) + Math.sin(u * 0.09 + lane) * 2.5 * k * (1 - k) * 4, y: top + u }; }
  if (u < fall + BEND * 1.5) { const k = (u - fall) / (BEND * 1.5); return { x: x0 - BEND * k * k, y: wall - BEND * (1 - k) * (1 - k) }; }
  const turn = (u - fall - BEND * 1.5) / ROUND, a = Math.atan2(low, X) + turn;
  // (A room is not round: the corners are pushed out.)
  const c = Math.cos(a), n = Math.sin(a), corner = 1 / Math.pow(c * c * c * c + n * n * n * n, 0.25);
  const near = smooth(clamp((turn - 4.4) / 3.4)), wide = 1 - near * 0.62, bulge = corner * (1 - near) + near;
  return {
    x: room.x + (s.hero.x - room.x) * near + c * bulge * wideA * wide,
    y: room.y + (s.hero.y - 14 - room.y) * near + n * bulge * deepB * (wide - near * 0.12),
  };
}
/** How far the head of the wind has come. */
function headOf(s: Stage, late = 0): number {
  const t = s.t - s.at('out') - late, fall = s.at('round') - s.at('out');
  if (t <= 0) return 0;
  if (t < fall) return drop * Math.pow(t / fall, 1.25);
  return drop + (t - fall) * 8.4;
}
/** The streams: how far beside the middle, how late, how long. */
const STREAMS = [[0, 0, 120], [-7, 2, 96], [7, 3, 104], [-3, 9, 84], [11, 8, 70], [4, 15, 78]] as const;
const way: Point[] = Array.from({ length: 30 }, () => ({ x: 0, y: 0 }));
function drawStreams(ctx: CanvasRenderingContext2D, s: Stage, cx: number, cy: number): void {
  const gone = clamp((s.t - s.at('whirl') - 6) / 26);
  if (s.t < s.at('out') || gone >= 1) return;
  STREAMS.forEach(([lane, late, len], i) => {
    const head = headOf(s, late), tail = Math.max(0, head - len * (1 - gone));
    // (Broad behind its head, thin at both ends, with a dark edge below, so that it is a thing of its own on a pale floor.)
    let n = 0;
    for (let u = head; u > tail && n < way.length - 1; u -= 5) { const q = wayOf(s, u, lane), p = way[n++]!; p.x = q.x - cx; p.y = q.y - cy; }
    for (const under of [true, false]) for (let m = 1; m < n; m++) {
      const k = (m * 5) / len, p = way[m - 1]!, q = way[m]!, w = k < 0.06 ? 1 : k < 0.4 ? (i < 3 ? 3 : 2) : k < 0.7 && i < 3 ? 2 : 1, low = under ? 1 : 0;
      if (under && w < 2) continue;
      ctx.fillStyle = under ? D : k < 0.3 ? W : k < 0.6 ? L : M;
      bar(ctx, p.x, p.y + low, q.x, q.y + low, w);
    }
  });
}

// ----------------------------------------------------------------- the funnel
const TALL = 54, STRANDS = 2, TURNS = 5;
/** Its half width at a height, right now: wide as the room at first, then close; and drawn into the wand at the last. */
function funnel(s: Stage, z: number): number {
  const close = smooth(clamp((s.t - s.at('whirl')) / 30));
  return (11 + z * 0.42) * (1 + (1 - close) * 1.7);
}
const spin = (s: Stage): number => { const t = Math.max(0, s.t - s.at('whirl')); return t * 0.16 + t * t * 0.0011; };
/** A point of it on its way into the wand: from below upwards. */
function drawn(s: Stage, p: Point, z: number): Point {
  const f = s.part('fold', 'into'), k = smooth(clamp(f * 1.9 - (z / TALL) * 0.55));
  return { x: p.x + (s.tip.x - p.x) * k, y: p.y + (s.tip.y - p.y) * k };
}
function drawFunnel(ctx: CanvasRenderingContext2D, s: Stage, cx: number, cy: number, front: boolean): void {
  const up = clamp((s.t - s.at('whirl')) / 34), f = s.part('fold', 'into');
  if (up <= 0 || f >= 1) return;
  const turn = spin(s), body = s.hero.y - 4 + him(s).y;
  // Two bands of air that wind up it, thick in front of him and thin behind, torn here and there; the tears run round.
  for (let i = 0; i < STRANDS; i++) {
    let last: Point | null = null;
    for (let a = 0; a < TURNS * Math.PI * 2;) {
      const z = (a / (TURNS * Math.PI * 2)) * TALL, r = funnel(s, z), at = a + turn + i * Math.PI, n = Math.sin(at);
      a += 5.5 / r;
      if (z > TALL * up) break;
      const tear = Math.sin(a * 1.3 - s.t * 0.21 + i * 2) + Math.sin(a * 0.53 + s.t * 0.13) * 0.6;
      if (n >= 0 !== front || tear < -0.55) { last = null; continue; }
      const p = drawn(s, { x: s.hero.x + Math.cos(at) * r, y: s.hero.y + n * r * 0.34 - z }, z);
      if (last) {
        // (Where the bands cross him they are one thin thread: that he is lifted and turns is what this is about.)
        const over = front && Math.abs(p.x - s.hero.x) < 9 && p.y > body - 11 && p.y < body + 9, near = front && !over ? n : 0;
        if (over && (z > 34 || i > 0)) { last = p; continue; }
        if (near > 0.35) { ctx.fillStyle = D; bar(ctx, last.x - cx, last.y - cy + 1, p.x - cx, p.y - cy + 1, 2); }
        ctx.fillStyle = over ? M : front ? (near > 0.55 && tear > 0.3 ? W : near > 0.25 ? L : M) : D;
        bar(ctx, last.x - cx, last.y - cy, p.x - cx, p.y - cy, near > 0.35 && tear > 0 ? 2 : 1);
      }
      last = p;
    }
  }
}

// ------------------------------------------------------------------ what flies in it
interface Flyer { lane: number; late: number; z: number; out: number; way: number; kind: number; to: Point; fall: number }
let leaves: Flyer[] = [];
let landed = new Set<Flyer>();
/** Where a leaf is, and whether it is in front of him; null: not yet there, or lying. */
function leafAt(s: Stage, o: Flyer): (Point & { front: boolean }) | null {
  const u = headOf(s, o.late), whirl = s.at('whirl') + 4 + o.late * 0.4, into = s.at('into');
  if (u <= 4) return null;
  const orbit = (t: number): Point & { front: boolean } => {
    const a = o.way + t * (0.13 + (1 - o.z / TALL) * 0.05) * (o.kind === 1 ? 1.15 : 1), r = funnel(s, o.z) + o.out;
    return { x: s.hero.x + Math.cos(a) * r, y: s.hero.y + Math.sin(a) * r * 0.36 - o.z + Math.sin(t * 0.2 + o.way) * 2, front: Math.sin(a) > 0 };
  };
  if (s.t < whirl) { const p = wayOf(s, u, o.lane); return { ...p, x: p.x + Math.sin(s.t * 0.4 + o.way) * 2, y: p.y + Math.cos(s.t * 0.33 + o.way) * 2, front: true }; }
  if (s.t < into) {
    const p = orbit(s.t), k = smooth(clamp((s.t - whirl) / 22));
    if (k >= 1) return p;
    const q = wayOf(s, headOf(s, o.late), o.lane);
    return { x: q.x + (p.x - q.x) * k, y: q.y + (p.y - q.y) * k, front: p.front };
  }
  // Nothing drives it any more: out of its round, and down, from side to side.
  const p = orbit(into), k = (s.t - into) / o.fall;
  if (k >= 1) return null;
  const e = 1 - Math.pow(1 - k, 2.2);
  return { x: p.x + (o.to.x - p.x) * e + Math.sin(k * 9 + o.way) * 7 * (1 - k) * Math.min(1, k * 4), y: p.y + (o.to.y - p.y) * (k * 0.75 + e * 0.25) + Math.abs(Math.sin(k * 9 + o.way)) * -3 * (1 - k), front: true };
}
function drawLeaves(ctx: CanvasRenderingContext2D, s: Stage, cx: number, cy: number, front: boolean): void {
  for (let i = 0; i < leaves.length; i++) {
    const o = leaves[i]!, p = leafAt(s, o);
    if (p && p.front === front) s.fx.cell(ctx, 'gift:leaf', o.kind * 4 + (Math.floor(s.t * (s.t < s.at('into') ? 0.28 : 0.13) + i) & 3), p.x, p.y, 0, 0, cx, cy);
  }
}

// ------------------------------------------------------------------ he himself
const LAND = 7;
/** Off his feet: how high, how far pushed back, which way he looks (a frame of 'gift:bare'), and has he his hat? (Skipped or cut off he has it at once.) */
function him(s: Stage): { x: number; y: number; frame: number; hat: boolean } {
  const hit = s.at('out') + 7, whirl = s.at('whirl'), fold = s.at('fold'), into = s.at('into');
  const back = s.t < hit ? 0 : 7 * (1 - Math.pow(1 - clamp((s.t - hit) / 14), 3)) * (1 - smooth(clamp((s.t - whirl) / 24)));
  const up = smooth(clamp((s.t - whirl - 8) / 34)) * 13 + (s.t > whirl + 20 ? Math.sin(s.t * 0.15) * 1.5 : 0), down = smooth(clamp((s.t - into - 4) / 24));
  const t = Math.max(0, s.t - whirl), round = Math.floor(t * 0.06 + t * t * 0.0034);
  // (While the wind is on its way round the room he turns after his hat.)
  const late = s.at('out') + 24, w = wayOf(s, headOf(s, 5), 1), dx = w.x - s.hero.x, dy = w.y - s.hero.y;
  const look = s.t < late ? 1 : Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 3) : dy < 0 ? 1 : 0;
  const frame = s.t >= fold ? 8 : s.t < whirl + 6 ? look * 2 + (s.t >= hit && s.t < late ? (s.t >> 2) & 1 : 0) : [1, 3, 0, 2][round & 3]! * 2;
  return { x: s.t >= hit && s.t < whirl && !s.calm ? (s.t >> 2) & 1 : 0, y: back - up * (1 - down), frame, hat: s.t < hit + 3 || s.t >= s.at('end') - LAND || s.tablet.state !== 'gift' };
}
/** His hat: off his head, into the round, high up; and at the end from side to side down to where it belongs. */
function hatAt(s: Stage): Point & { turn: number } {
  const off = s.at('out') + 10, into = s.at('into'), t = s.t, h = him(s), head = { x: s.hero.x + h.x, y: s.hero.y - 11 + h.y };
  const high = (at: number): Point => { const a = at * 0.17 + 0.6; return { x: s.hero.x + Math.cos(a) * 30, y: s.hero.y - 46 + Math.sin(a) * 10 }; };
  if (t < into) {
    const k = clamp((t - off) / 12), u = headOf(s, 5), whirl = s.at('whirl') + 6, w = wayOf(s, u, 1), q = smooth(clamp((t - whirl) / 24)), o = high(t);
    const p = { x: w.x + (o.x - w.x) * q, y: w.y - 10 + (o.y - w.y + 10) * q };
    return { x: head.x + (p.x - head.x) * k, y: head.y + (p.y - head.y) * k - Math.sin(k * Math.PI) * 12, turn: Math.floor(t * 0.2) & 3 };
  }
  const k = clamp((t - into) / (s.at('end') - LAND - into)), o = high(into), e = smooth(k);
  return { x: o.x + (head.x - o.x) * e + Math.sin(k * Math.PI * 3) * 13 * (1 - k), y: o.y - 6 * Math.sin(k * Math.PI) + (head.y - o.y) * k * k * (2 - k), turn: k > 0.75 ? 0 : Math.floor(k * 9) & 3 };
}

// ----------------------------------------------------------------------- motes
const WISP: Spray = { ramp: RAMPS.gale, shape: 'streak', speed: [150, 260], spread: 0.3, z: [2, 9], drag: 0.1, life: [10, 20], size: [10, 3], jitter: 8, layer: 'over' };
const DUST: Spray = { ramp: RAMPS.dust, shape: 'puff', speed: [20, 70], spread: 0.6, up: [4, 20], grav: -4, drag: 0.1, life: [18, 34], size: [5, 1.4], jitter: 6 };

cinematic('gale', {
  dusk: '#6a8a96',
  begin(s) {
    const r = s.g.room, x0 = r ? r.x + 16 : s.hero.x - 64, y0 = r ? r.y + 16 : s.hero.y - 50, x1 = r ? r.x + r.w - 16 : x0 + 128, y1 = r ? r.y + r.h - 16 : y0 + 112;
    const cam = s.g.cam, left = Math.max(x0, cam.x), right = Math.min(x1, cam.x + 160), top = Math.max(y0, cam.y), low = Math.min(y1, cam.y + 144);
    room = { x: (left + right) / 2, y: (top + low) / 2 + 2, a: (right - left) / 2 - 10, b: (low - top) / 2 - 9 };
    drop = room.y + room.b - s.sign.y - 4;
    landed = new Set();
    leaves = Array.from({ length: 34 }, (_, i) => {
      const h = (n: number): number => hash(i, n, 12);
      let to = { x: s.hero.x, y: s.hero.y };
      for (let n = 0; n < 9; n++) { to = { x: left + 6 + h(20 + n) * (right - left - 12), y: top + 14 + h(40 + n) * (low - top - 20) }; if (s.ground(to.x, to.y) === 0 && Math.hypot(to.x - s.hero.x, to.y - s.hero.y) > 12) break; }
      return { lane: -9 + h(1) * 20, late: 1 + h(2) * 22, z: 3 + h(3) * TALL, out: h(4) * 12 - 3, way: h(5) * 6.28, kind: i % 3, to, fall: 26 + h(6) * 34 };
    });
  },
  step(s, fx: Fx) {
    const { sign, hero, foot } = s, hit = s.at('out') + 7;
    const h = him(s);
    if (s.t < s.at('out') && s.every(3)) fx.spray({ ...WISP, speed: [60, 120], size: [6, 2], jitter: 9 }, 1, sign.x - 6, sign.y + 2, 1, 0.1);
    if (s.hit('out')) {
      glow(s, fx, sign.x, sign.y + 14, 60, 88, '#c8f5d8', s.at('whirl') - s.at('out'), { hold: 0.6 });
      fx.spray(WISP, 14, foot.x, foot.y - 14, 0, 1);
      fx.ring(sign.x, sign.y, 6, 34, 14, RAMPS.gale, { thick: 3, flat: 0.95, layer: 'over' });
      for (let i = 0; i < 3; i++) { let y = sign.y + 6 - i * 16; const end = hero.y + 34; fx.play('bow', sign.x, y, { every: 4, turn: 1, layer: 'over', delay: i * 5, at: () => { y += 6; return y > end ? null : { x: sign.x, y }; } }); }
    }
    if (s.hit('out', 7)) {
      fx.spray(DUST, 8, hero.x, hero.y, 0, 1);
      glow(s, fx, hero.x, hero.y - 8, 36, 36, '#eef8f2', s.at('end') - s.t + 10, { hold: 1 });
    }
    if (s.t > hit && s.t < hit + 14 && s.every(3)) fx.spray({ ...DUST, speed: [10, 30] }, 2, hero.x, hero.y + h.y, 0, -1);
    // Along the walls it takes the dust with it.
    if (s.t > s.at('round') && s.t < s.at('whirl') + 14 && s.every(2)) {
      const u = headOf(s), p = wayOf(s, u, -2), q = wayOf(s, u + 6, -2);
      fx.spray(DUST, 1, p.x, p.y + 4, q.x - p.x, q.y - p.y);
      fx.spray(WISP, 1, p.x, p.y, q.x - p.x, q.y - p.y);
    }
    if (s.hit('whirl', 8)) {
      glow(s, fx, hero.x, hero.y - 12, 72, 72, '#b0f0c8', s.at('into') - s.t, { hold: 1 });
      glow(s, fx, hero.x, hero.y - 16, 28, 28, '#f4fff8', s.at('into') - s.t, { hold: 1 });
    }
    if (s.t > s.at('whirl') + 12 && s.t < s.at('fold') + 10 && s.every(4)) { const a = fx.rr(0, 6.28); fx.spray({ ...DUST, speed: [30, 60], spread: 0.1 }, 1, hero.x + Math.cos(a) * 14, hero.y + 2 + Math.sin(a) * 6, -Math.sin(a), Math.cos(a)); }
    // He stands in for himself from the moment his hat is off.
    s.tip.x = hero.x + (s.t >= s.at('fold') ? h.x : 0);
    s.tip.y = hero.y - 20 + h.y;
    if (!h.hat) fx.gone = fx.now + 2;
    if (s.during('fold', 'into')) foldIn(s, fx, 30);
    if (s.hit('into')) given(s, fx);
    for (const o of leaves) if (s.t >= s.at('into') + o.fall && !landed.has(o)) { landed.add(o); fx.decal('gift:lying', o.to.x, o.to.y, 500 + Math.round(o.way * 50), { frame: o.kind }); }
    // And on it is.
    if (s.hit('end', -LAND)) { fx.heroMove(8, (t) => ({ h: t < 4 ? -2 : 0 })); }
  },
  floor(ctx, s, cx, cy) {
    // (His shadow, while he is off the floor.)
    const h = him(s);
    if (h.y < -2) { ctx.fillStyle = 'rgba(16,24,30,0.4)'; const x = Math.round(s.hero.x - cx), y = Math.round(s.hero.y - cy); ctx.fillRect(x - 4, y - 1, 8, 3); ctx.fillRect(x - 5, y, 10, 1); }
  },
  mid(ctx, s, cx, cy) {
    const h = him(s);
    if (h.hat) return;
    drawFunnel(ctx, s, cx, cy, false);
    drawLeaves(ctx, s, cx, cy, false);
    s.fx.cell(ctx, 'gift:bare', h.frame, s.hero.x - 5 - PLAYER.hitboxOffsetX + 8 + h.x, s.hero.y - 8 - PLAYER.hitboxOffsetY + 8 + Math.round(h.y), 0, 0, cx, cy);
  },
  over(ctx, s, cx, cy) {
    // The sign: light that runs along its strokes the way the wind goes.
    if (s.t < s.at('into')) {
      const x0 = Math.round(s.corner.x + SIGN.x - cx), y0 = Math.round(s.corner.y + SIGN.y - cy), wind = s.t * (s.t < s.at('out') ? 0.5 + s.t * 0.012 : 1.1);
      for (const [ink, from, to] of [[M, 0, 6], [L, 6, 11], [W, 11, 17]] as const) {
        ctx.fillStyle = ink;
        for (const c of s.signs.cells) { const k = (((c.x - wind + (c.y >> 2) * 3) % 16) + 16) % 16; if (k >= from && k < to) ctx.fillRect(x0 + c.x, y0 + c.y, 1, 1); }
      }
    }
    drawStreams(ctx, s, cx, cy);
    drawFunnel(ctx, s, cx, cy, true);
    drawLeaves(ctx, s, cx, cy, true);
    if (!him(s).hat) { const p = hatAt(s); s.fx.cell(ctx, 'gift:hat', p.turn, p.x, p.y, 0, 0, cx, cy); }
  },
});
