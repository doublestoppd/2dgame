// The gift of Telekinesis. Without a word it has to say: what is heavy becomes light, and goes where you want it.
//
//   0      stir     pebbles jump on the floor; the block in the sign begins to hang
//   out    crack    two strands wind from the stone to his wand; cracks of light run through the floor
//   show   rise     whole pieces of the floor come up, each with what stands on it, and he on one of them; they drift round him
//   order  order    at once they stop, and hang round him evenly like a crown: he holds them
//   fold   back     each goes back over the hole it left, and the light that carries it goes into the wand
//   into   down     nothing holds them any more: they drop into their places, he too, and the floor is whole
//
// The pieces are cut out of the floor as it lies there (once, from the picture of the room), so it works in any room.

import { VIEW_H, VIEW_W } from '../../../core/config';
import { drawSprite } from '../../art';
import { hash } from '../../art/draw';
import { SIGN } from '../../art/tabletsign';
import { line, type Fx, type Point } from '../core';
import { inkOf, ramp, RAMPS, stuff } from '../palette';
import type { Spray } from '../particles';
import { floorAt } from '../../../game/fx/materials';
import { cinematic, type Stage, type Thing } from './stage';
import { foldIn, given, glow } from './tools';

const V = RAMPS.telekinesis.map((i) => inkOf(i)) as [string, string, string, string, string];
const GLOW = '#b58af0';

// ------------------------------------------------------------------ the pieces
interface Clod {
  /** Its middle on the floor (map pixels), half widths, and how thick it is. */
  x: number; y: number; rx: number; ry: number; deep: number;
  /** How high it goes; the frame it tears loose; where it hangs in the crown (radians). */
  high: number; from: number; slot: number;
  /** Frames after the spell is in the wand until it is let go: from the outside in, he last of all. */
  drop: number;
  /** What stands on it. */
  on: Thing | null;
  /** Its picture and the hole it leaves; the line the crack takes. */
  pic: HTMLCanvasElement | null; hole: HTMLCanvasElement | null; crack: Point[];
}
let clods: Clod[] = [];
/** Pebbles: where they lie, how high they go, and their turn. */
let stones: { x: number; y: number; high: number; from: number; big: boolean }[] = [];
let colours: readonly string[] = [];
const smooth = (k: number): number => k * k * (3 - 2 * k);
const clamp = (k: number): number => Math.max(0, Math.min(1, k));

/** Is this pixel (from its middle) part of the piece? A round one with broken edges. */
const within = (c: Clod, dx: number, dy: number): boolean => {
  const a = Math.atan2(dy / c.ry, dx / c.rx), n = c.x * 0.7 + c.y;
  return Math.hypot(dx / c.rx, dy / c.ry) < 0.93 + (hash(c.x, 1, 5) * 0.09) * Math.sin(a * 2 + n * 3) + (0.02 + hash(c.y, 2, 5) * 0.08) * Math.sin(a * 3 + n) + 0.05 * Math.sin(a * 5 + n * 2) + 0.04 * Math.sin(a * 9 + n);
};
/** The floor of the room without anybody on it, taken once; and the tiles that are lifted off it, filled with the floor beside them. */
let bare: { ctx: CanvasRenderingContext2D; d: Uint8ClampedArray } | null = null;
function takeFloor(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
  const c = document.createElement('canvas');
  c.width = VIEW_W;
  c.height = VIEW_H;
  const own = c.getContext('2d', { willReadFrequently: true })!;
  own.drawImage(ctx.canvas, 0, 0);
  for (const o of clods) if (o.on) { const x = Math.round(o.on.x - 8 - cx), y = Math.round(o.on.y - 8 - cy); own.drawImage(ctx.canvas, x - 16, y, 16, 16, x, y, 16, 16); }
  bare = { ctx: own, d: own.getImageData(0, 0, VIEW_W, VIEW_H).data };
}
/** Cut one piece out of it: its picture, seen a little from above, and the hole it leaves. */
function cut(o: Clod, cx: number, cy: number): void {
  const { d } = bare!, w = o.rx * 2 + 6, h = o.ry * 2 + 6, mx = w >> 1, my = h >> 1, left = Math.round(o.x - cx) - mx, top = Math.round(o.y - cy) - my;
  // (Written as numbers and laid down once: a thousand squares of one pixel each held up the picture.)
  const make = (H: number): { ctx: CanvasRenderingContext2D; img: ImageData; put: (x: number, y: number, r: number, g: number, b: number) => void; dot: (x: number, y: number, c: string) => void } => {
    const k = document.createElement('canvas');
    k.width = w;
    k.height = H;
    const ctx = k.getContext('2d')!, img = ctx.createImageData(w, H), a = img.data;
    const put = (x: number, y: number, r: number, g: number, b: number): void => { if (y >= H) return; const i = (y * w + x) * 4; a[i] = r; a[i + 1] = g; a[i + 2] = b; a[i + 3] = 255; };
    return { ctx, img, put, dot: (x, y, c) => { const n = parseInt(c.slice(1), 16); put(x, y, n >> 16, (n >> 8) & 255, n & 255); } };
  };
  const pic = make(h + o.deep + 4), hole = make(h);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    if (!within(o, x - mx, y - my)) continue;
    const X = Math.max(0, Math.min(VIEW_W - 1, left + x)), Y = Math.max(0, Math.min(VIEW_H - 1, top + y)), i = (Y * VIEW_W + X) * 4;
    // (Lit from the side of the stone: the far rim of it shines.)
    const rim = !within(o, x - mx, y - my - 1) || (!within(o, x - mx - 1, y - my) && y < my) || (!within(o, x - mx + 1, y - my) && y < my), up = rim ? 0.62 : 0.12 * (1 - y / h);
    const tone = (v: number, to: number): number => Math.round(v * 1.04 + (to - v) * up);
    pic.put(x, y, tone(d[i]!, 240), tone(d[i + 1]!, 224), tone(d[i + 2]!, 255));
    // The hole: the near wall of it is not seen, the far one is; then only the dark, with a glow deep down.
    const far = !within(o, x - mx, y - my - 1) ? 0 : !within(o, x - mx, y - my - 2) ? 1 : !within(o, x - mx, y - my - 4) ? 2 : 3, deep = Math.hypot((x - mx) / o.rx, (y - my - 1) / o.ry);
    hole.dot(x, y, far === 0 ? V[1] : far === 1 ? '#8a5f78' : far === 2 ? '#543a58' : deep < 0.3 ? V[2] : deep < 0.55 ? ((x + y) % 2 ? V[2] : V[3]) : deep < 0.75 && (x + y) % 2 ? V[3] : '#23142e');
    if (within(o, x - mx, y - my + 1)) continue;
    // Its broken side, as deep as it is thick, ragged below and lit from below.
    const edge = (x - mx) / o.rx, n = Math.max(2, Math.round(o.deep * (1 - edge * edge * 0.75) + hash(x >> 1, o.rx, 2) * 4 - 1.5));
    for (let k = 1; k <= n; k++) {
      pic.dot(x, y + k, k === n ? (x % 3 ? V[2] : V[1]) : k === n - 1 ? V[3] : k === 1 ? '#8a5c4c' : hash(x >> 1, k, 3) < 0.22 ? '#7a5046' : k < n * 0.5 ? '#5a3a34' : '#40292c');
    }
  }
  for (const c of [pic, hole]) c.ctx.putImageData(c.img, 0, 0);
  o.pic = pic.ctx.canvas;
  o.hole = hole.ctx.canvas;
}

/** Where a piece is right now: its middle on the floor, how high over it, and how far it is lit. */
function place(s: Stage, c: Clod): { x: number; y: number; z: number } {
  const age = s.t - c.from;
  if (age <= 0) return { x: c.x, y: c.y, z: 0 };
  const own = c === clods[0], { hero } = s;
  // Up: it sticks, gives, comes, and swings a little over its height.
  const u = clamp(age / 46), up = u < 0.12 ? u * 0.6 : 0.07 + 0.93 * (1 - Math.pow(1 - (u - 0.12) / 0.88, 3));
  const bob = Math.sin(s.t * 0.07 + c.slot * 2) * 1.6 * u;
  const o = s.part('order', 'order') + clamp((s.t - s.at('order')) / 9), order = 1 - Math.pow(1 - Math.min(1, o), 3);
  const back = smooth(clamp((s.t - s.at('fold')) / (s.at('into') - s.at('fold') - 3)));
  let z = (c.high * up + bob) * (1 - order) + (own ? 17 : 27) * order;
  let x = c.x, y = c.y;
  if (!own) {
    // Round him, slowly, all of them the same way.
    const dx = c.x - hero.x, dy = (c.y - hero.y) / 0.62, turn = smooth(clamp(age / Math.max(1, s.at('order') - c.from))) * 0.85;
    const drift = { x: hero.x + dx * Math.cos(turn) - dy * Math.sin(turn), y: hero.y + (dx * Math.sin(turn) + dy * Math.cos(turn)) * 0.62 };
    const crown = { x: hero.x + Math.cos(c.slot) * 50, y: hero.y + 1 + Math.sin(c.slot) * 29 };
    const h = order * (1 - back), k = (1 - order) * (1 - back);
    x = c.x * back + crown.x * h + drift.x * k;
    y = c.y * back + crown.y * h + drift.y * k;
  }
  // Nothing holds it. (He comes last: for a moment he still stands in the air.)
  const fall = s.t - s.at('into') - c.drop;
  if (fall > 0) z = Math.max(0, z - 0.46 * fall * fall);
  return { x, y, z };
}

function drawHoles(ctx: CanvasRenderingContext2D, s: Stage, cx: number, cy: number): void {
  for (const c of clods) {
    if (s.t < c.from || !c.hole || (s.t > s.at('into') && place(s, c).z <= 0)) continue;
    // (Where something stood on it there is only floor.)
    if (c.on && bare) { const x = Math.round(c.on.x - 8 - cx), y = Math.round(c.on.y - 8 - cy); ctx.drawImage(bare.ctx.canvas, x, y, 16, 16, x, y, 16, 16); }
    ctx.drawImage(c.hole, Math.round(c.x - cx) - (c.hole.width >> 1), Math.round(c.y - cy) - (c.hole.height >> 1));
  }
}
function drawClod(ctx: CanvasRenderingContext2D, s: Stage, c: Clod, cx: number, cy: number): void {
  if (s.t < c.from || !c.pic || !c.hole) return;
  const p = place(s, c);
  if (p.z <= 0 && s.t > s.at('into')) return;
  const x = Math.round(p.x - cx), y = Math.round(p.y - cy), z = Math.round(p.z), held = s.t < s.at('into');
  // Its shadow, and the three short lines that carry it.
  if (z > 2) {
    ctx.fillStyle = 'rgba(16,8,26,0.5)';
    const w = Math.round(c.rx * (0.9 - z * 0.008));
    for (let j = -2; j <= 2; j++) { const k = Math.round(w * Math.sqrt(1 - (j * j) / 7)); ctx.fillRect(x - k, y + 2 + j, k * 2, 1); }
  }
  if (held && z > 7) for (const i of [-1, 0, 1]) {
    const px = x + Math.round(i * c.rx * 0.6), foot = y + 2 - Math.abs(i), len = Math.min(z - 4, 5 + ((s.t >> 3) + i + c.rx) % 3 * 2);
    ctx.fillStyle = V[i === 0 ? 1 : 2];
    ctx.fillRect(px, foot - len, 1, len);
  }
  const shake = s.t - c.from < 6 && !s.calm ? (s.t >> 1) % 2 : 0;
  // (While it is still half in its hole, no more of its side is seen than is out.)
  const tall = Math.min(c.pic.height, c.hole.height - 3 + z);
  ctx.drawImage(c.pic, 0, 0, c.pic.width, tall, x - (c.hole.width >> 1) + shake, y - z - (c.hole.height >> 1), c.pic.width, tall);
  if (c.on) drawSprite(ctx, c.on.name, 0, Math.round(p.x + c.on.x - c.x - 8 - cx) + shake, Math.round(p.y + c.on.y - c.y - 8 - cy) - z);
}
/** The pebbles: up one after the other; in the crown they are a belt about him; let go, they rain. */
function drawStones(ctx: CanvasRenderingContext2D, s: Stage, cx: number, cy: number, front: boolean): void {
  if (s.t >= s.at('into')) return;
  const order = clamp((s.t - s.at('order')) / 12), f = s.part('fold', 'into');
  for (let i = 0; i < stones.length; i++) {
    const o = stones[i]!;
    // Before anything comes up they jump where they lie.
    const age = s.t - o.from;
    let z = age < 0 ? Math.max(0, Math.sin((s.t + i * 7) * 0.42) * 3 * s.part('', 'show')) : o.high * (1 - Math.pow(1 - clamp(age / 60), 2)) + Math.sin(s.t * 0.06 + i) * 1.5;
    const turn = Math.max(0, age) * 0.012, dx = o.x - s.hero.x, dy = (o.y - s.hero.y) / 0.62;
    let x = s.hero.x + dx * Math.cos(turn) - dy * Math.sin(turn), y = s.hero.y + (dx * Math.sin(turn) + dy * Math.cos(turn)) * 0.62;
    if (order > 0) {
      const a = (i / stones.length) * Math.PI * 2 + (s.t - s.at('order')) * 0.035, k = 1 - Math.pow(1 - order, 3), r = 25 * (1 - f * f * 0.4);
      x += (s.hero.x + Math.cos(a) * r - x) * k;
      y += (s.hero.y + Math.sin(a) * r * 0.5 - y) * k;
      z += (21 - z) * k;
    }
    if (y >= s.hero.y !== front) continue;
    const X = Math.round(x - cx), Y = Math.round(y - z - cy), w = o.big ? 3 : 2;
    ctx.fillStyle = colours[i % 2]!;
    ctx.fillRect(X, Y, w, w);
    ctx.fillStyle = V[z > 3 ? 2 : 4];
    ctx.fillRect(X, Y + w - 1, w, 1);
  }
}

/** How high he is. (He stands on a piece himself.) */
const lift = (s: Stage): number => Math.round(place(s, clods[0]!).z);

/** Two strands that wind round each other. */
function strands(ctx: CanvasRenderingContext2D, a: Point, b: Point, from: number, to: number, wide: number, t: number, cx: number, cy: number): void {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, n = Math.max(4, Math.round(len / 1.3));
  for (const side of [-1, 1]) for (let i = 0; i <= n; i++) {
    const u = i / n;
    if (u < from || u > to) continue;
    const ph = u * (len / 11) * Math.PI - t * 0.3, w = Math.sin(ph) * wide * Math.sin(Math.PI * Math.min(1, Math.min(u, 1 - u) * 3 + 0.12) * 0.5) * side, near = Math.cos(ph) * side > 0;
    ctx.fillStyle = Math.sin(u * 9 - t * 0.5) > 0.6 ? '#ffffff' : near ? V[1] : V[3];
    ctx.fillRect(Math.round(a.x + dx * u - (dy / len) * w - cx), Math.round(a.y + dy * u + (dx / len) * w - cy), near ? 2 : 1, near ? 2 : 1);
  }
}

// ----------------------------------------------------------------------- motes
const CRUMB: Spray = { ramp: stuff('dirt'), shape: 'chip', speed: [2, 12], z: [4, 10], grav: 260, life: [18, 34], size: [2.4, 1], bounce: 0.3 };
const THUD: Spray = { ramp: ramp('#cfc0a0', '#b5a688', '#8f8068', '#6b5f52'), shape: 'puff', speed: [20, 64], up: [2, 14], grav: -4, drag: 0.05, life: [16, 34], size: [4.4, 1.2], jitter: 5, layer: 'over' };
const PUFF: Spray = { ramp: RAMPS.dust, shape: 'puff', speed: [14, 46], up: [4, 16], grav: -4, drag: 0.08, life: [18, 36], size: [5, 1.4], jitter: 3 };
const RISE: Spray = { ramp: RAMPS.telekinesis, shape: 'dot', speed: [0, 4], up: [18, 44], grav: -4, drag: 0.6, life: [24, 46], size: [2, 1], jitter: 4, layer: 'over' };

/** Which way it lies from him, from straight behind him round to there again: 0 to 1. (With the turn it will have made by then.) */
const turnOf = (c: Point, hero: Point): number => { const a = (Math.atan2((c.y - hero.y) / 0.62, c.x - hero.x) + 0.6 + Math.PI / 2) / (Math.PI * 2); return a - Math.floor(a); };

cinematic('telekinesis', {
  dusk: '#5f5288',
  begin(s, fx: Fx) {
    const { hero } = s;
    colours = stuff(floorAt(s.g, hero.x, hero.y + 2)).map((i) => inkOf(i));
    /** Floor under all of it (what stands on it may be as solid as it likes), clear of the stone, and in the picture. */
    const free = (x: number, y: number, rx: number, ry: number, own: Thing | null): boolean =>
      [[0, 0], [-rx, 0], [rx, 0], [0, -ry], [0, ry + 1]].every(([a, b]) => s.ground(x + a!, y + b!) === 0 || (own !== null && Math.abs(x + a! - own.x) <= 8 && Math.abs(y + b! - own.y) <= 8)) && !(Math.abs(x - s.foot.x) < 25 + rx && y - ry < s.foot.y + 1) && s.fx.seen(x, y, -rx);
    // His own piece first; then those with something on them; then bare floor.
    clods = [];
    bare = null;
    const add = (x: number, y: number, rx: number, ry: number, deep: number, on: Thing | null): void => {
      if (clods.length > 7 || !free(x, y, rx, ry, on) || clods.some((o) => Math.abs(o.x - x) < o.rx + rx && Math.abs(o.y - y) < o.ry + ry)) return;
      clods.push({ x, y, rx, ry, deep, on, high: 0, from: 0, slot: 0, drop: 0, pic: null, hole: null, crack: [] });
    };
    add(hero.x, hero.y - 1, 16, 9, 11, null);
    for (const o of s.things) if (!o.actor && /stalag|rubble|pot|crystal|rock|boulder/.test(o.name) && Math.hypot(o.x - hero.x, o.y - hero.y) < 76) for (const rx of [12, 9]) add(o.x, o.y + 4, rx, 7, 9, o);
    for (const [x, y, rx, ry] of [[-33, 17, 15, 9], [36, 13, 13, 8], [-52, -14, 14, 8], [40, -18, 12, 7], [-12, 35, 14, 8], [-74, 14, 13, 9], [18, 33, 12, 7], [-52, 36, 12, 7]] as const) add(hero.x + x, hero.y + y, rx, ry, 9, null);
    const far = [...clods].sort((p, q) => Math.hypot(p.x - hero.x, p.y - hero.y) - Math.hypot(q.x - hero.x, q.y - hero.y));
    far.forEach((c, i) => {
      // (He goes up in the middle of it, when the first ones hang already.)
      c.from = s.at('show') + (i === 0 ? 14 : (i - 1) * 5);
      c.high = i === 0 ? 16 : 19 + hash(i, 1, 9) * 13;
      c.drop = 1 + (i === 0 ? far.length : far.length - 1 - i) * 3;
    });
    // The crown: each takes the nearest place, so that none has to cross another.
    const ring = clods.slice(1);
    // (Counted from straight behind him; that place stays empty: there is the stone.)
    ring.sort((p, q) => turnOf(p, hero) - turnOf(q, hero)).forEach((c, i) => { c.slot = (i / ring.length) * Math.PI * 2 - Math.PI / 2 + Math.PI / ring.length; });
    for (const c of clods) for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2 + c.x;
      let r = 0.6;
      while (r < 1.3 && within(c, Math.cos(a) * c.rx * r, Math.sin(a) * c.ry * r)) r += 0.04;
      c.crack.push({ x: c.x + Math.cos(a) * c.rx * r, y: c.y + Math.sin(a) * c.ry * r });
    }
    stones = Array.from({ length: 26 }, (_, i) => {
      const a = hash(i, 1, 6) * Math.PI * 2, r = 18 + hash(i, 2, 6) * 56;
      return { x: hero.x + Math.cos(a) * r, y: hero.y + Math.sin(a) * r * 0.6, high: 8 + hash(i, 3, 6) * 40, from: s.at('out') + Math.floor(hash(i, 4, 6) * 40), big: i % 4 === 0 };
    }).filter((o) => s.ground(o.x, o.y) === 0 && !(Math.abs(o.x - s.foot.x) < 28 && o.y < s.foot.y + 2));
    void fx;
  },
  step(s, fx) {
    const { hero, sign } = s, z = lift(s);
    s.tip.y = hero.y - 20 - z;
    if (s.t >= clods[0]!.from && s.t < s.at('into')) fx.heroMove(3, () => ({ y: -z }));
    if (s.hit('', 2)) glow(s, fx, sign.x, sign.y + 6, 40, 56, GLOW, s.at('show'), { hold: 0.8 });
    if (s.hit('out')) {
      fx.jolt(0, -1, 1);
      glow(s, fx, hero.x, hero.y, 40, 72, GLOW, s.at('show') - s.at('out') + 20, { hold: 0.9 });
    }
    if (s.hit('show', 8)) {
      glow(s, fx, hero.x - 20, hero.y, 88, 88, GLOW, s.at('into') - s.at('show') - 8, { hold: 1 });
      glow(s, fx, hero.x, hero.y - 14, 36, 36, '#f2e8ff', s.at('into') - s.at('show') + 26, { hold: 1 });
      glow(s, fx, hero.x + 34, hero.y + 6, 56, 56, GLOW, s.at('into') - s.at('show') - 8, { hold: 1 });
    }
    for (const c of clods) {
      if (s.was < c.from && s.t >= c.from) { fx.spray(PUFF, 4, c.x, c.y + c.ry - 2); fx.spray(RISE, 3, c.x, c.y); }
      // Earth trickles from it for a while.
      const age = s.t - c.from;
      if (age > 4 && age < 50 && s.every(7)) { const p = place(s, c); fx.spray({ ...CRUMB, z: [Math.max(1, p.z - 6), p.z + 1] }, 1, p.x + fx.rr(-c.rx, c.rx) * 0.7, p.y + c.ry * 0.5); }
    }
    if (s.during('show', 'fold') && s.every(5)) { const c = clods[Math.floor(fx.rr(0, clods.length))]!; if (s.t > c.from) fx.spray(RISE, 1, c.x + fx.rr(-8, 8), c.y); }
    if (s.hit('order')) {
      fx.warp(hero.x, hero.y - 10, 60, 12, 14, 2);
    }
    if (s.during('fold', 'into')) foldIn(s, fx, 40);
    if (s.hit('into')) {
      // (No flash: the eye has to see them fall.)
      given(s, fx, { flash: false });
      fx.heroMove(3, () => ({ y: -z }));
      for (const o of stones) fx.spray({ ramp: stuff(floorAt(s.g, hero.x, hero.y + 2)), shape: 'chip', speed: [4, 30], z: [18, 23], grav: 420, life: [30, 60], size: [o.big ? 3 : 2, 2], bounce: 0.4 }, 1, hero.x + fx.rr(-24, 24), hero.y + fx.rr(-12, 12));
    }
    if (s.t > s.at('into')) {
      if (z > 0) fx.heroMove(3, () => ({ y: -z }));
      for (const c of clods) {
        if (c.high === 0 || place(s, c).z > 0) continue;
        // It is home.
        c.high = 0;
        c.from = 1e6;
        for (const side of [-1, 1]) fx.spray({ ...THUD, spread: 0.7 }, c === clods[0] ? 8 : 5, c.x + side * c.rx * 0.8, c.y + c.ry * 0.4, side, 0.25);
        fx.spray(CRUMB, 3, c.x, c.y);
        fx.decal('dent', c.x, c.y + 1, 260);
        if (c !== clods[0]) continue;
        fx.ring(hero.x, hero.y, 10, 62, 20, RAMPS.dust, { thick: 3, flat: 0.6, layer: 'floor' });
        fx.heroMove(12, (t) => ({ h: t < 4 ? -4 : t < 7 ? 2 : 0, w: t < 4 ? 3 : t < 7 ? -1 : 0 }));
      }
    }
  },
  floor(ctx, s, cx, cy) {
    if (!bare) takeFloor(ctx, cx, cy);
    // (One a frame, long before they are needed.)
    const next = clods.find((c) => !c.pic);
    if (next) cut(next, cx, cy);
    drawHoles(ctx, s, cx, cy);
    drawClod(ctx, s, clods[0]!, cx, cy);
  },
  // (What hangs in the air is drawn above the dusk: it is lit, and the floor under it is not. None of them is ever behind him.)
  over(ctx, s, cx, cy) {
    drawStones(ctx, s, cx, cy, false);
    for (const c of clods.slice(1).sort((p, q) => place(s, p).y - place(s, q).y)) drawClod(ctx, s, c, cx, cy);
    drawStones(ctx, s, cx, cy, true);
    const { hero } = s, out = s.at('out'), show = s.at('show'), into = s.at('into');
    // The block in the sign hangs too, and comes down with the others.
    const h = s.t >= into ? 0 : Math.round(1.6 + Math.min(1, s.t / 40) * 1.4 + Math.sin(s.t * 0.09) * 1.2), x0 = Math.round(s.corner.x + SIGN.x - cx), y0 = Math.round(s.corner.y + SIGN.y - cy);
    if (s.t < into) for (const pass of [0, 1]) {
      ctx.fillStyle = pass ? (s.t > s.at('fold') ? V[1] : V[0]) : '#2a1c3c';
      for (const c of s.signs.cells) if (c.y <= 16) ctx.fillRect(x0 + c.x, y0 + c.y - pass * h, 1, 1);
    }
    // The hand that reaches out of the stone for his wand.
    const tip = s.t < s.at('fold') ? { x: hero.x + 6, y: hero.y - 15 - lift(s) } : s.tip;
    if (s.t > out && s.t < show + 16) strands(ctx, s.sign, tip, clamp((s.t - show + 4) / 18), clamp((s.t - out) / 14), 5, s.t, cx, cy);
    // The cracks: light that runs round every piece before it comes up.
    for (const c of clods) {
      const from = c.from - 26;
      if (s.t < from || s.t > c.from) continue;
      const n = c.crack.length, k = Math.ceil(clamp((s.t - from) / 20) * n);
      for (let i = 0; i < k; i++) {
        const a = c.crack[i]!, b = c.crack[(i + 1) % n]!;
        ctx.fillStyle = k < n && i > k - 5 ? '#ffffff' : s.t > c.from - 4 ? V[0] : V[1];
        line(ctx, a.x - cx, a.y - cy, b.x - cx, b.y - cy);
      }
    }
    // He holds them: a thread to each.
    const since = s.t - s.at('order');
    if (since > 2 && s.t < s.at('fold') + 14) for (const c of clods.slice(1)) {
      const p = place(s, c), k = clamp((since - 2) / 7), off = clamp((s.t - s.at('fold')) / 14);
      // Out of the tip of the wand, in a bow that hangs a little; a bead of light runs along it.
      const a = tip, b = { x: p.x, y: p.y - p.z + 2 }, n = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
      for (let i = 4; i <= n; i++) {
        const u = i / n;
        if (u > k || u < off) continue;
        const bead = Math.abs(((s.t * 0.022 + c.slot) % 1) - u) < 0.06;
        ctx.fillStyle = bead ? '#ffffff' : V[i % 3 ? 1 : 2];
        ctx.fillRect(Math.round(a.x + (b.x - a.x) * u - cx), Math.round(a.y + (b.y - a.y) * u + Math.sin(u * Math.PI) * 5 - cy), 1, bead ? 2 : 1);
      }
    }
  },
});
