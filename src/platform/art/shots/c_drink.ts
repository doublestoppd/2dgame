// C1, the wand drinks a gateway. `stones` is how many sockets are lit when it is over (the newest comes on last, at
// LIT seconds); `dungeon` 1 to 8 gives the light of the room.

import type { Look } from '../../../game/cinema/types';
import { along, hash, INK, mix, noise, RAMPS, type Ramp, type Sheet } from './kit';
import { between, stage, type Env, type LiveLayer, type Shot } from './shot';
import { cut, ring, socketAt, wand } from './c_props';

const W = 176, H = 152, X = 8, Y = 4;
export const LIT = 3.7;
const EMPTY = 3.3;
const RINGC = { x: 92, y: 56, r: 79, t: 19 };
const HAND = { x: 27, y: 113 }, TIP = { x: 109, y: 39 };
const ROOMS = ['#3f6b4a', '#2f6a92', '#6a5a78', '#7fa8bc', '#a8824a', '#4a5a50', '#9a4a34', '#6b5a94'];
const room = (k: Look): string => ROOMS[Math.max(1, Math.min(8, Number(k.dungeon ?? k.stones ?? 1))) - 1]!;
const stones = (k: Look): number => Math.max(1, Math.min(8, Number(k.stones ?? 1)));

/** The top of the light still standing in the ring: it runs out like a bath. */
const level = (e: Env): number => -30 + 160 * between(e.t, 0.35, EMPTY) ** 1.15;

function wall(p: Sheet, _f: number, look: Look): void {
  const c = room(look), r: Ramp = [mix(c, '#0c0a14', 0.86), mix(c, '#0c0a14', 0.76), mix(c, '#0c0a14', 0.64)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = Math.floor(y / 17), i = Math.floor((x + (j % 2) * 15) / 30); p.px(x, y, y % 17 === 0 || (x + (j % 2) * 15) % 30 === 0 ? r[0]! : along(r, 0.35 + hash(i, j, 3) * 0.4 + (noise(x, y, 14, 5) - 0.5) * 0.3, x, y, 0.06)); }
}
function light(p: Sheet, f: number): void {
  // Violet, brightest in the middle, running down in long curtains.
  const cx = RINGC.x + X, cy = RINGC.y + Y;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const q = Math.hypot(x - cx, y - cy) / (RINGC.r - RINGC.t), v = noise(x + Math.sin(y * 0.05) * 5, y * 0.22 - f * 2.4, 7, 9);
    p.px(x, y, along([RAMPS.breach[1], RAMPS.breach[2], RAMPS.breach[3], RAMPS.breach[4], RAMPS.breach[5]], 0.78 - q * 0.5 + (v - 0.5) * 0.62, x, y, 0.07));
  }
}
function stone(p: Sheet, _f: number, look: Look): void {
  const c = room(look), s: Ramp = ['#2a2830', '#56535a', '#8d8880', '#c9c2b2'].map((v) => mix(v, c, 0.34));
  ring(p, RINGC.x + X, RINGC.y + Y, RINGC.r, RINGC.t, s, mix('#17141c', c, 0.2), 41);
  const cx = RINGC.x + X, cy = RINGC.y + Y;
  for (let a = 0; a < 1400; a++) { const q = (a / 1400) * 6.2832; for (const r of [RINGC.r, RINGC.r - RINGC.t - 0.5]) p.px(Math.floor(cx + Math.cos(q) * r), Math.floor(cy + Math.sin(q) * r), INK); }
}
/** The light of the ring on its own inner edge, while there is any. */
function lip(p: Sheet): void {
  const cx = RINGC.x + X, cy = RINGC.y + Y, r = RINGC.r - RINGC.t;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - r; if (q >= 0 && q < 5) p.px(x, y, q < 1.5 ? '#f4e8ff' : q < 3 ? '#c77dff' : '#6a3a9c'); }
}

/** What is left on it afterwards: a thin line, cold light for a moment, then violet going out. */
function cooling(p: Sheet, f: number): void {
  const cx = RINGC.x + X, cy = RINGC.y + Y, r = RINGC.r - RINGC.t;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) - r; if (q >= 0 && q < 2) p.px(x, y, f === 1 ? '#65b7bc' : q < 1 ? '#8b4fc9' : '#4b2a78'); }
}

/** Threads out of the ring into the tip. Each one starts on the inner edge and bends in, no two the same way. */
const MANY = 9, SETS = 3;
const ends = (n: number): number => 2.35 + n * 0.42;
function threadAt(i: number, k: number): [number, number] {
  const a = (i / MANY) * 6.283 + 0.25 + hash(i, 1, 51) * 0.3, r = RINGC.r - RINGC.t + 2, x0 = RINGC.x + Math.cos(a) * r, y0 = RINGC.y + Math.sin(a) * r;
  const mx = (x0 + TIP.x) / 2 + (hash(i, 3, 51) - 0.5) * 22, my = (y0 + TIP.y) / 2 + 12 + hash(i, 4, 51) * 14, u = 1 - k;
  return [u * u * x0 + 2 * u * k * mx + k * k * TIP.x, u * u * y0 + 2 * u * k * my + k * k * TIP.y];
}
/** f 0: thick; 1: thinner; 2: a hair. Then it is gone. */
function threads(p: Sheet, f: number, set: number): void {
  for (let i = set; i < MANY; i += SETS) {
    const pts = Array.from({ length: 15 }, (_, k) => { const [x, y] = threadAt(i, k / 14); return [x + X, y + Y]; }).flat();
    if (f < 2) p.stroke(pts, pts.filter((_v, k) => k % 2 === 0).map((_v, k) => (f ? 2.2 : 3.6 - k * 0.1)), '#8b4fc9');
    p.curve(pts, f < 2 ? '#f4e8ff' : '#c77dff');
  }
}
const dashes: LiveLayer = {
  name: 'dashes', push: [-1, 0],
  live: (b, e) => {
    for (let i = 0; i < MANY; i++) {
      const n = i % SETS; if (e.t < 0.45 + n * 0.3 || e.t > ends(n)) continue;
      const k = (e.t * 0.95 + hash(i, 2, 51)) % 1;
      for (let q = 0; q < 12; q++) { const [x, y] = threadAt(i, Math.min(1, k + q * 0.009)), w = q < 5 ? 1 : q < 9 ? 2 : 3; b.rect(x - (w >> 1), y - (w >> 1), w, w, k > 0.6 ? '#a5f2f0' : '#ffffff'); }
    }
  },
};

/** From along the wand (`d`, up towards the tip) and across it (`v`, down to the right) to the sheet. */
const L = (...q: number[]): number[] => q.map((_n, i) => { const d = q[i - (i % 2)]!, v = q[i - (i % 2) + 1]!; return i % 2 ? HAND.y + Y - 0.67 * d + 0.742 * v : HAND.x + X + 0.742 * d + 0.67 * v; });
const flesh = (look: Look): string[] => { const c = room(look); return ['#8a5a48', '#c08a68', '#e8b88a', '#f8dcb4'].map((v) => mix(v, c, 0.1)); };
function hand(p: Sheet, _f: number, look: Look): void {
  const S = flesh(look), T = RAMPS.shirt.map((v) => mix(v, room(look), 0.14));
  // The sleeve comes in from the left, its cuff turned back once.
  cut(p, (s) => {
    s.poly([-4, 84, 14, 95, 20, 116, 10, 132, -4, 136], T[1]!); s.poly([-4, 84, 14, 95, 15, 100, -4, 94], T[3]!); s.poly([-4, 118, 16, 118, 10, 132, -4, 136], T[0]!); s.stroke([-2, 104, 6, 107, 11, 114], [1.6, 2, 1], T[0]!);
    s.poly([9, 90, 17, 90, 26, 112, 19, 126, 11, 128], T[2]!); s.poly([9, 90, 17, 90, 20, 98, 12, 99], T[3]!); s.poly([15, 114, 25, 110, 26, 112, 19, 126, 11, 128], T[1]!);
  });
  // The back of the hand, behind the wand.
  cut(p, (s) => { s.poly(L(-13, -7, -13, -18, -6, -23, 6, -21, 15, -14, 18, -4, -10, 2), S[2]!); s.poly(L(-13, -7, -13, -18, -9, -20, -8, -8, -8, 0, -10, 2), S[1]!); s.poly(L(-6, -23, 6, -21, 15, -14, 13, -12, 4, -17, -6, -19), S[3]!); });
}
/** Where the newest stone sits, on the screen. */
const jewel = (k: Look): [number, number] => { const u = socketAt(stones(k) - 1); return [HAND.x - 12 + (TIP.x + 15 - HAND.x) * u, HAND.y + 11 + (TIP.y - 14 - HAND.y) * u]; };
/** Wood close to the new stone is lit in the wood's own colours. */
const glint = (p: Sheet, look: Look): void => { const [jx, jy] = jewel(look), W0 = RAMPS.wood as readonly string[]; p.map((x, y, c) => { const i = W0.indexOf(c), q = Math.hypot(x - X - jx, y - Y - jy); return i >= 0 && i < 2 && q < 7.4 ? W0[i + 1] : undefined; }); };
/** Stones in their sockets: a dark setting, the stone, a glint. The newest is the largest. */
const setStones = (p: Sheet, look: Look, n: number): void => {
  for (let i = 0; i < n; i++) {
    const [jx, jy] = jewel({ stones: i + 1 }), x = Math.round(jx) + X, y = Math.round(jy) + Y, r = n === stones(look) && i === n - 1 ? 3 : 2;
    p.rect(x - r, y - r + 1, r * 2 + 1, r * 2 - 1, INK); p.rect(x - r + 1, y - r, r * 2 - 1, r * 2 + 1, INK);
    p.rect(x - r + 1, y - r + 1, r * 2 - 1, r * 2 - 1, '#65e0e8'); p.rect(x - r + 1, y - r + 1, r > 2 ? 3 : 2, r > 2 ? 2 : 1, '#e3ffff'); if (r > 2) { p.px(x - r + 1, y, '#e3ffff'); p.rect(x, y + 2, 3, 1, '#2f9aa8'); }
  }
};
function fingers(p: Sheet, f: number, look: Look): void {
  const S = flesh(look);
  // Four fingers round the wood. Each is its own block with a knuckle that stands up at the back; they step in length.
  const line = mix(S[0]!, INK, 0.6);
  for (let i = 3; i >= 0; i--) {
    const a = [5.6, -1, -7.2, -12.8][i]!, w = [6.9, 6.8, 6.4, 5.8][i]!, e = [9, 12.4, 11.4, 8][i]!, k = [-13, -15, -14.4, -12][i]!, b = a + w;
    cut(p, (s) => {
      s.poly(L(a, k + 4, a + 1.6, k + 0.8, a + w / 2, k, b - 1.4, k + 0.8, b, k + 4, b, e - 3, b - 1.6, e, a + 1.8, e, a, e - 3), S[2]!);
      s.poly(L(a + 1, k + 4.4, a + 2, k + 1.4, a + w / 2, k + 0.6, b - 1.6, k + 1.4, b - 0.8, k + 4.4, b - 1.8, k + 6.6, a + 2, k + 6.6), S[3]!);
      s.poly(L(a, k + 7.4, b, k + 7.4, b, k + 9, a, k + 9), S[1]!);
      s.poly(L(a, 4, b, 3, b, e - 3, b - 1.6, e, a + 1.8, e, a, e - 3), S[1]!);
      s.poly(L(a + 0.4, e - 3.4, b - 0.4, e - 4, b - 1.6, e, a + 1.8, e), S[0]!);
    }, line);
  }
  // The thumb comes over the wood in front of the first finger, bent once; its nail looks at us.
  cut(p, (s) => {
    s.poly(L(2, -14, 9, -17, 16, -15, 20, -8, 20, 3, 18, 7.4, 14.6, 7.4, 13, 4, 13, -5, 10, -9, 3, -8), S[2]!); s.poly(L(3, -13.4, 9, -16, 15.4, -14, 19, -7.6, 19, 1, 17, 1, 16.6, -7, 13.6, -11.6, 8, -13, 3.4, -11), S[3]!); s.poly(L(3, -8, 10, -9, 13, -5, 13, 4, 14.4, 4, 14.4, -5.6, 11, -10.6, 3, -10), S[1]!);
    s.poly(L(18.6, 2, 18.6, 5.6, 17, 7, 15.4, 5.6, 15.4, 2, 17, 1), '#fbe6cc'); s.poly(L(15.4, 5.6, 17, 7, 18.6, 5.6, 17, 6), S[1]!);
  }, line);
  p.outline(INK);
  if (f === 1) { const edge = p.d.slice(); for (let y = 1; y < p.h; y++) for (let x = 26; x < 58; x++) if (edge[y * p.w + x] != null && edge[(y - 1) * p.w + x] == null) p.px(x, y, '#a5f2f0'); }
}
/** The light at the tip in two flat steps and four short rays, 0 (small) to 3. */
function halo(p: Sheet, f: number): void {
  const x = 23, y = 24, r = [9, 9, 10, 12][f]!, n = [0, 15, 20, 23][f]!;
  p.ell(x, y, r, r, f ? '#3a7f98' : '#1f4a5a'); if (f) p.ell(x, y, r * 0.62, r * 0.62, '#65e0e8');
  if (n) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) p.poly([x + b * 1.6, y + a * 1.6, x + a * n, y + b * n, x - b * 1.6, y - a * 1.6], '#a5f2f0');
}
const sparks: LiveLayer = {
  name: 'tip',
  live: (b, e) => {
    const click = e.t - LIT;
    if (e.t < EMPTY && e.t > 0.4) b.motes(6, 3, 0.8, (k, d) => { const a = d(1) * 6.28, r = (1 - k) * (22 + d(2) * 14); return { x: TIP.x + Math.cos(a) * r, y: TIP.y + Math.sin(a) * r, color: k > 0.5 ? '#e3ffff' : '#c77dff', size: 2 }; });
    if (click > 0 && click < 0.5) {
      // The new socket: one large clean star that draws in to the stone.
      const [jx, jy] = jewel(e.look), x = Math.round(jx), y = Math.round(jy), s = click < 0.1 ? 7 : click < 0.32 ? 10 : 6;
      b.rect(x - s, y, s * 2 + 1, 1, '#e3ffff'); b.rect(x, y - s, 1, s * 2 + 1, '#e3ffff'); b.rect(x - (s >> 1), y - 1, s + 1, 3, '#e3ffff'); b.rect(x - 1, y - (s >> 1), 3, s + 1, '#e3ffff'); b.rect(x - 2, y - 2, 5, 5, '#ffffff');
    }
  },
};
const inner = (e: Env, from: number) => (y: number): readonly [number, number] | null => {
  const d = y + 0.5 - RINGC.y, r = RINGC.r - RINGC.t;
  // The surface of what is left is not quite level.
  if (y < from + Math.sin(y * 0.7 + e.loop * 3) || Math.abs(d) >= r) return null;
  const h = Math.sqrt(r * r - d * d);
  return [Math.round(RINGC.x - h), Math.round(RINGC.x + h)];
};

export const DRINK: Shot = {
  id: 'c1_drink', size: [W, H], ground: '#120a20',
  layers: [
    { name: 'wall', paint: wall, by: ['dungeon', 'stones'] },
    { name: 'light', paint: light, by: [], frames: 4, fps: 7, mask: (e) => inner(e, level(e)), show: (e) => e.t < EMPTY },
    { name: 'surface', show: (e) => level(e) > 0 && e.t < EMPTY, live: (b, e) => { const l = Math.round(level(e)), s = inner(e, -99)(l); if (s) { for (let x = s[0]; x < s[1]; x += 4) b.rect(x, l + Math.round(Math.sin(x * 0.12 + e.loop * 5) * 1.4), 4, 2, '#f4e8ff'); } } },
    { name: 'stone', paint: stone, by: ['dungeon', 'stones'], push: [-2, 0] },
    { name: 'lip', paint: lip, by: [], push: [-2, 0], mask: (e) => (y) => (y >= level(e) ? [-20, 200] : null), show: (e) => e.t < EMPTY },
    { name: 'cooling', paint: cooling, by: [], push: [-2, 0], frames: 2, frame: (e) => (e.t >= LIT && e.t < LIT + 0.4 ? 1 : 0), show: (e) => e.t >= EMPTY },
    ...([0, 1, 2] as const).map((n) => ({ name: `threads${n}`, by: [], frames: 3, frame: (e: Env) => (e.t < 0.35 + n * 0.3 ? 2 : stage(e.t, ends(n), ends(n) + 0.12)), paint: (p: Sheet, f: number) => threads(p, f, n), show: (e: Env) => e.t >= 0.25 + n * 0.3 && e.t < ends(n) + 0.24 })),
    dashes,
    { name: 'halo', by: [], size: [48, 48], at: [TIP.x - 24, TIP.y - 24], frames: 4, frame: (e: Env) => (e.t >= LIT ? 0 : e.t >= EMPTY ? 1 : e.t < 0.5 ? 0 : e.t < 1.1 ? 1 : e.calm ? 2 : 2 + (Math.floor(e.t * 3) % 2)), paint: halo, push: [3, -2] },
    { name: 'palm', paint: hand, by: ['dungeon', 'stones'], push: [3, -2] },
    { name: 'wand', by: ['stones'], frames: 2, frame: (e) => (e.t >= LIT ? 1 : 0), paint: (p, f, look) => { const [w0, w1, w2] = RAMPS.wood; cut(p, (s) => { s.poly(L(-24, -4.4, -10, -4.4, -10, 4.4, -24, 4.4), w0); s.poly(L(-24, -4.4, -10, -4.4, -10, 0.6, -24, 0.6), w1); s.poly(L(-24, -4.4, -10, -4.4, -10, -2.6, -24, -2.6), w2); s.poly(L(-25, -4.8, -21, -4.8, -21, 4.8, -25, 4.8), RAMPS.gold[1]); }); wand(p, HAND.x + X - 12, HAND.y + Y + 11, TIP.x + X + 3, TIP.y + Y - 3, 4.6, 0); if (f) glint(p, look); setStones(p, look, stones(look) - 1 + f); }, push: [3, -2] },
    { name: 'fingers', frames: 2, frame: (e) => (e.t >= LIT && e.t < LIT + 0.5 ? 1 : 0), paint: (p, f, look) => cut(p, (t) => fingers(t, f, look), null), by: ['dungeon', 'stones'], push: [3, -2] },
    { ...sparks, push: [3, -2] },
  ],
  states: { first: { stones: 1, dungeon: 1 }, second: { stones: 2, dungeon: 2 }, seventh: { stones: 7, dungeon: 7 } },
};
export const SHOTS: readonly Shot[] = [DRINK];
