// Small animals that mind their own business until somebody comes near:
// birds that fly up, butterflies on the flowers, dragonflies over the reeds,
// fireflies in the dark. None of them can be touched, and none of them comes
// near a fight.

import { TILE, VIEW_H, VIEW_W } from '../../../core/config';
import { getTileId } from '../../../core/mapFormat';
import type { Game } from '../../../game/game';
import { moodNow } from '../ambience';
import { always, on, paint, type Fx } from '../core';
import { ramp } from '../palette';
import type { Spray } from '../particles';
import { defineFx } from '../sprites';
import { type Cell, nearby, pick, quiet, sight } from './scan';
import { rainNow } from './sky';
import type { Bird, Flyer } from './tables';

const K = '#33302f';
// ------------------------------------------------------------------- birds
const COATS: Record<Bird, { b: string; w: string; l: string; k: string }> = {
  sparrow: { b: '#9a6a42', w: '#6b4630', l: '#f0dfc0', k: '#e8a04a' },
  finch: { b: '#8a8f86', w: '#565f66', l: '#f0d878', k: '#e8a04a' },
  robin: { b: '#7a6a62', w: '#54484a', l: '#e4703e', k: '#54484a' },
  gull: { b: '#ffffff', w: '#a9b8c6', l: '#ffffff', k: '#f0a840' },
};
/** 0, 1 stand and look up; 2 pecks; 3, 4 wings up and down. Facing right. */
const POSES = [
  ['.....kk..', '....kbbk.', '.kkkbbbko', 'kwwwbllk.', '.kwwllk..', '..kkkk...', '...k.k...'],
  ['.........', '.....kk..', '.kkkkbbk.', 'kwwwbbbko', '.kwwllk..', '..kkkk...', '...k.k...'],
  ['.........', '.kk......', 'kwwkkk...', '.kwwbbkk.', '..kbllbbk', '...kkkbk.', '...k.k.o.'],
  ['..kk.....', '..kwwk...', '..kwwwkk.', 'kkbwwbbko', '.kbllllk.', '..kkkkk..', '.........'],
  ['.........', '......kk.', 'kkbbbbbko', '.kwwwllk.', '.kwwwkk..', '..kwk....', '...k.....'],
];
for (const [name, c] of Object.entries(COATS)) for (const flip of [false, true]) defineFx(`world:${name}${flip ? '<' : ''}`, 9, 7, POSES.length, (p, f) => p.stamp(POSES[f]!, { k: K, b: c.b, w: c.w, l: c.l, o: c.k }, 0, 0, flip));

interface Hopper { kind: Bird; x: number; y: number; z: number; vx: number; vy: number; left: boolean; t: number; pose: number; up: number }
const birds: Hopper[] = [];
interface Wing { kind: Flyer; x: number; y: number; z: number; a: number; v: number; t: number; rest: number; hue: number; /** The bed it belongs to. */ hx: number; hy: number }
const wings: Wing[] = [];
let map: unknown = null;
let camX = -999;
let camY = -999;
let stillFor = 0;

/** Somebody or something loud: whatever sits near takes off, one a moment after the other. */
function startle(x: number, y: number, r: number): void {
  let n = 0;
  for (const b of birds) if (b.up < 0 && Math.hypot(b.x - x, b.y - y) < r) b.up = 1 + n++ * 5;
}
on(['cast', 'slam', 'hit', 'kill'], (e) => startle(e.x, e.y, 80));
on(['tap', 'swing', 'dodge'], (e) => startle(e.x, e.y, 46));

function takeOff(b: Hopper, fx: Fx): void {
  const away = Math.sign(b.x - fx.heroX) || (fx.r() < 0.5 ? -1 : 1);
  b.up = 0;
  b.left = away < 0;
  b.vx = away * fx.rr(1.1, 1.6);
  b.vy = fx.rr(-0.7, -0.2);
  fx.bits.spray(FLUFF, 1, b.x, b.y - 4);
}
const FLUFF: Spray = { ramp: ramp('#ffffff', '#e0d8c8'), shape: 'leaf', speed: [4, 14], z: [4, 6], up: [10, 18], grav: 26, drag: 0.3, life: [40, 60], sway: 2 };

/** A place where they would sit: open floor, away from the hero and from every creature. */
function perch(g: Game, fx: Fx, list: readonly Cell[], far: number): Cell | null {
  for (let i = 0; i < 12; i++) {
    const c = pick(list, fx.r());
    if (!c || c.x < g.cam.x + TILE || c.y < g.cam.y + TILE || c.x > g.cam.x + VIEW_W - 2 * TILE || c.y > g.cam.y + VIEW_H - 2 * TILE) continue;
    // (Free ground: not on a rail, not in the crown of a tree.)
    if (![[0, 1], [0, -1], [1, 0], [-1, 0]].every(([x, y]) => list.some((o) => o.tx === c.tx + x! && o.ty === c.ty + y!))) continue;
    if ((getTileId(g.map, 'foreground', c.tx, c.ty) ?? '') !== '' || (getTileId(g.map, 'foreground', c.tx, c.ty - 1) ?? '') !== '') continue;
    if (Math.hypot(c.x + 8 - fx.heroX, c.y + 8 - fx.heroY) < far) continue;
    if (nearby(g).some((a) => !a.off && !a.remove && a.type !== 'patch' && a.type !== 'trigger' && Math.abs(a.x + a.w / 2 - c.x - 8) < 22 && Math.abs(a.y + a.h / 2 - c.y - 8) < 22)) continue;
    return c;
  }
  return null;
}
/** Is this tile (number in the palette) anywhere in the picture? */
function inSight(g: Game, id: number): boolean {
  const m = g.map;
  const x0 = Math.max(0, Math.floor(g.cam.x / TILE));
  const y0 = Math.max(0, Math.floor(g.cam.y / TILE));
  for (let y = y0; y < Math.min(m.height, y0 + 10); y++) for (let x = x0; x < Math.min(m.width, x0 + 11); x++) if (m.layers.objects[y * m.width + x] === id || m.layers.foreground[y * m.width + x] === id) return true;
  return false;
}
/** A new screen has come to rest: who lives here? */
function settle(g: Game, fx: Fx): void {
  birds.length = wings.length = 0;
  const s = sight(g);
  if (quiet(g) || !s.out || fx.level === 0) return;
  const foes = nearby(g).some((a) => a.type === 'enemy' && !a.dead && !a.off && fx.seen(a.x, a.y, 0));
  if (s.life.birds && rainNow() === 0 && moodNow() !== 'night' && s.open.length > 12 && fx.r() < (foes ? 0.35 : 0.75)) {
    // (Where one of the big gulls stands, small ones would look like its chicks.)
    const gulls = (s.life.birds === 'gull' || (s.region === 'willow' && s.sand.length > 12)) && !g.map.palette.some((id, n) => id === 'gull' && s.open.length > 0 && inSight(g, n + 1));
    const c = perch(g, fx, gulls && s.sand.length > 4 ? s.sand : s.open, 60);
    if (c) for (let i = 0; i < (foes ? 1 : 2 + Math.floor(fx.r() * 2)); i++) birds.push({ kind: gulls ? 'gull' : s.life.birds === 'gull' ? 'sparrow' : s.life.birds, x: c.x + 8 + (i - 1) * 11 + fx.rr(-2, 2), y: c.y + 8 + fx.rr(-6, 6), z: 0, vx: 0, vy: 0, left: fx.r() < 0.5, t: Math.floor(fx.rr(0, 60)), pose: 0, up: -1 });
  }
  if (s.life.flyers && rainNow() === 0 && moodNow() !== 'night') {
    const by = s.life.flyers === 'dragonfly' ? s.plants : s.flowers.length > 0 ? s.flowers : s.life.flyers === 'moth' ? s.open : [];
    const n = by.length === 0 ? 0 : by.length > 3 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const c = pick(by, fx.r())!;
      wings.push({ kind: s.life.flyers, x: c.x + 8, y: c.y + 8, z: 6, a: fx.rr(0, 6), v: 0.35, t: 0, rest: 0, hue: Math.floor(fx.r() * 3), hx: c.x + 8, hy: c.y + 8 });
    }
  }
}

always((fx, g) => {
  if (map !== g.map) {
    map = g.map;
    camX = -999;
    stillFor = 0;
    birds.length = wings.length = 0;
  }
  if (Math.abs(g.cam.x - camX) + Math.abs(g.cam.y - camY) > 90) {
    // (Wait until the picture has stopped sliding.)
    if (++stillFor > 2 && Math.abs(g.cam.x - lastX) + Math.abs(g.cam.y - lastY) < 0.5) {
      camX = g.cam.x;
      camY = g.cam.y;
      settle(g, fx);
    }
  } else stillFor = 0;
  lastX = g.cam.x;
  lastY = g.cam.y;
  if (birds.length > 0) {
    startle(fx.heroX, fx.heroY, g.p.moving ? 42 : 26);
    if (g.dog) startle(g.dog.x + 6, g.dog.y + 6, 24);
    for (const a of nearby(g)) if (a.type === 'enemy' && !a.off && !a.dead) startle(a.x + a.w / 2, a.y + a.h / 2, 20);
  }
  for (let i = 0; i < birds.length; i++) {
    const b = birds[i]!;
    b.t++;
    if (b.up > 0 && --b.up === 0) takeOff(b, fx);
    if (b.up === 0) {
      b.z += b.z < 12 ? 1.5 : 1;
      b.x += b.vx;
      b.y += b.vy;
      b.pose = (b.t >> 2) & 1 ? 3 : 4;
      if (!fx.seen(b.x, b.y - b.z, 12)) birds.splice(i--, 1);
      continue;
    }
    // On the ground: look, peck twice, hop on.
    const beat = b.t % 150;
    b.pose = (beat > 40 && beat < 48) || (beat > 56 && beat < 64) ? 2 : beat > 100 ? 1 : 0;
    if (beat === 120 && fx.r() < 0.6) {
      b.left = fx.r() < 0.5;
      const to = b.x + (b.left ? -5 : 5);
      if (fx.ground(to, b.y) === 0) b.vx = b.left ? -0.7 : 0.7;
    }
    if (beat > 120 && beat < 128) {
      b.x += b.vx;
      b.z = beat < 124 ? beat - 120 : 128 - beat;
    } else {
      b.vx = 0;
      b.z = 0;
    }
  }
  // Rain comes, or the night: the birds leave one by one, the butterflies settle and are gone.
  if (rainNow() > 0.15 || moodNow() === 'night') {
    if (birds.length > 0 && fx.now % 14 === 0) {
      const b = birds.find((o) => o.up < 0);
      if (b) b.up = 1;
    }
    for (let i = 0; i < wings.length; i++) {
      const w = wings[i]!;
      if (w.kind === 'moth') continue;
      if (w.hue < 90) {
        w.hue += 90;
        w.rest = 50 + i * 30;
      } else if (w.rest <= 1) wings.splice(i--, 1);
    }
  }
  for (const w of wings) flutter(w, fx, g);
});
let lastX = 0;
let lastY = 0;

function flutter(w: Wing, fx: Fx, g: Game): void {
  w.t++;
  const near = Math.hypot(w.x - fx.heroX, w.y - fx.heroY);
  if (near < 20 && w.v < 1) {
    // Up and away from him.
    w.rest = 0;
    w.v = 1.1;
    w.a = Math.atan2(w.y - fx.heroY, w.x - fx.heroX) + fx.rr(-0.6, 0.6);
  }
  if (w.rest > 0) {
    w.rest--;
    w.z = Math.max(3, w.z - 0.4);
    return;
  }
  const dart = w.kind === 'dragonfly';
  if (dart) {
    // Hangs in the air, then is somewhere else.
    if (w.t % 90 === 0) {
      w.a = fx.rr(0, 6.28);
      w.v = 2.2;
    }
    w.v = Math.max(0.04, w.v * 0.92);
  } else {
    if (w.t % 14 === 0) w.a += fx.rr(-1, 1);
    w.v = Math.max(0.35, w.v - 0.012);
  }
  // A butterfly keeps to its bed; none of them flies in front of a creature.
  if (w.kind === 'butterfly' && Math.hypot(w.x - w.hx, w.y - w.hy) > 32) w.a = Math.atan2(w.hy - w.y, w.hx - w.x) + fx.rr(-0.5, 0.5);
  for (const a of nearby(g)) {
    if (a.type !== 'enemy' || a.off || a.dead || Math.abs(a.x + 6 - w.x) > 22 || Math.abs(a.y + 4 - w.y) > 22) continue;
    w.a = Math.atan2(w.y - a.y - 4, w.x - a.x - 6);
    w.v = Math.max(w.v, 0.9);
  }
  // Keep to the picture.
  const mx = g.cam.x + VIEW_W / 2;
  const my = g.cam.y + VIEW_H / 2;
  if (Math.abs(w.x - mx) > 66 || Math.abs(w.y - my) > 56) w.a = Math.atan2(my - w.y, mx - w.x) + fx.rr(-0.4, 0.4);
  w.x += Math.cos(w.a) * w.v;
  w.y += Math.sin(w.a) * w.v * 0.8;
  w.z = 8 + Math.sin(w.t * (dart ? 0.05 : 0.19)) * (dart ? 1 : 3);
  if (!dart && w.v < 0.4 && w.t % 60 === 0) {
    const c = sight(g).flowers.find((o) => Math.abs(o.x + 8 - w.x) < 14 && Math.abs(o.y + 8 - w.y) < 14);
    if (c && fx.r() < 0.7) {
      w.x = c.x + 8;
      w.y = c.y + 9;
      w.rest = 120 + fx.r() * 120;
    }
  }
}

const HUES = [['#f6f0dc', '#cfc6b4'], ['#ffd866', '#d9923c'], ['#9fc8f4', '#5a8ac8']] as const;
defineFx('world:butterfly', 5, 5, 9, (p, f) => {
  const [a, b] = HUES[Math.floor(f / 3)]!;
  const k = f % 3;
  // Wings flat, half way, shut.
  const w = k === 0 ? 2 : 1;
  for (const s of [-1, 1]) {
    p.rect(s < 0 ? 2 - w : 3, k === 2 ? 0 : 1, w, 2, a);
    if (k < 2) p.rect(s < 0 ? 1 : 3, 3, 1, 1, b);
  }
  p.rect(2, 1, 1, 3, K);
});
defineFx('world:moth', 7, 6, 3, (p, f) => {
  const w = [3, 2, 1][f]!;
  p.rect(3 - w, 0, w, 3, '#d9c8ff');
  p.rect(4, 0, w, 3, '#9fe8e0');
  p.rect(4 - w, 3, Math.max(1, w - 1), 2, '#8a78b8');
  p.rect(4, 3, Math.max(1, w - 1), 2, '#4aa0a8');
  p.rect(3, 1, 1, 4, '#2a2040');
});
for (const flip of [false, true]) defineFx(`world:dragonfly${flip ? '<' : ''}`, 9, 5, 2, (p, f) => p.stamp(f ? ['..ww.ww..', '...w.w...', 'bbbbbbbgg', '.........', '.........'] : ['.........', '...ww....', 'bbbbbbbgg', '...ww....', '..w..w...'], { b: '#3a8fb8', g: '#1f4f70', w: '#e3ffff' }, 0, 0, flip));

paint('floor', (ctx, cx, cy) => {
  // Their shadows; a bird on the ground has one under its feet.
  ctx.fillStyle = '#1f1a24';
  ctx.globalAlpha = 0.28;
  for (const b of birds) ctx.fillRect(Math.round(b.x - cx) - 2, Math.round(b.y - cy) + 1, b.z > 24 ? 3 : 5, 1);
  for (const w of wings) if (w.rest <= 0) ctx.fillRect(Math.round(w.x - cx) - 1, Math.round(w.y - cy) + 2, 2, 1);
  ctx.globalAlpha = 1;
});
paint('floor', (ctx, cx, cy, fx) => {
  for (const b of birds) if (b.up !== 0) fx.cell(ctx, `world:${b.kind}${b.left ? '<' : ''}`, b.pose, b.x, b.y - 2 - b.z, 0, 0, cx, cy);
});
paint('over', (ctx, cx, cy, fx, g) => {
  for (const b of birds) if (b.up === 0) fx.cell(ctx, `world:${b.kind}${b.left ? '<' : ''}`, b.pose, b.x, b.y - 2 - b.z, 0, 0, cx, cy);
  for (const w of wings) {
    const beat = w.rest > 0 ? (w.rest % 60 < 30 ? 0 : 2) : [0, 1, 2, 1][(w.t >> 2) & 3]!;
    if (w.kind === 'dragonfly') fx.cell(ctx, `world:dragonfly${Math.cos(w.a) < 0 ? '<' : ''}`, (w.t >> 1) & 1, w.x, w.y - w.z, 0, 0, cx, cy);
    else fx.cell(ctx, `world:${w.kind}`, w.kind === 'moth' ? beat : (w.hue % 90) * 3 + beat, w.x, w.y - w.z, 0, 0, cx, cy);
  }
  glow(ctx, cx, cy, fx, g);
});

// --------------------------------------------------------------- fireflies
interface Fly { x: number; y: number; a: number; s: number }
const flies: Fly[] = [];
always((fx, g) => {
  const s = sight(g);
  const late = moodNow() === 'evening' || moodNow() === 'night';
  const want = s.life.fireflies === 'always' || (s.life.fireflies === 'late' && late) ? (rainNow() > 0 ? (late ? 2 : 0) : [3, 5, 7, 8][fx.level]!) : 0;
  while (flies.length > want) flies.pop();
  while (flies.length < want) flies.push({ x: g.cam.x + fx.rr(8, VIEW_W - 8), y: g.cam.y + fx.rr(20, VIEW_H - 14), a: fx.rr(0, 6.28), s: Math.floor(fx.rr(0, 150)) });
  for (const f of flies) {
    if ((fx.now + f.s) % 20 === 0) f.a += fx.rr(-0.9, 0.9);
    f.x += Math.cos(f.a) * 0.22;
    f.y += Math.sin(f.a) * 0.16;
    if (!fx.seen(f.x, f.y, 6)) {
      // Another one, somewhere else, when the hero has walked on.
      f.x = g.cam.x + fx.rr(8, VIEW_W - 8);
      f.y = g.cam.y + fx.rr(20, VIEW_H - 14);
    }
    if ((fx.now + f.s) % 150 === 20) fx.light(f.x, f.y, 8, 4, '#c8f078', 60, { at: () => f, hold: 0.5 });
  }
});
function glow(ctx: CanvasRenderingContext2D, cx: number, cy: number, fx: Fx, _g: Game): void {
  for (const f of flies) {
    const t = (fx.now + f.s) % 150;
    const x = Math.round(f.x - cx);
    const y = Math.round(f.y - cy);
    if (t < 14 || t > 88) continue;
    const full = t > 22 && t < 66;
    ctx.fillStyle = full ? '#9cc84a' : '#6f8f3a';
    if (full) {
      ctx.fillRect(x - 1, y, 4, 2);
      ctx.fillRect(x, y - 1, 2, 4);
    }
    ctx.fillStyle = full ? '#f6ffc0' : '#c8f078';
    ctx.fillRect(x, y, full ? 2 : 1, full ? 2 : 1);
  }
}

/** For the preview: birds there and there, now. */
export function release(kind: Bird, spots: readonly (readonly [number, number])[]): void {
  birds.length = 0;
  for (const [x, y] of spots) birds.push({ kind, x, y, z: 0, vx: 0, vy: 0, left: x % 2 === 0, t: x % 90, pose: 0, up: -1 });
}
