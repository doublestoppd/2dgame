// A3, the window, from outside: Nell, up before anybody, putting a loaf on the sill to cool. She follows the picture's
// clock: she sets it down at 0.6 s, blows on her fingers from 1.6 s, looks out at the weather from 2.7 s.

import { at, nell } from './cast';
import { pen, piece } from './d_tools';
import { along, dots, hash, INK, lighten, mix, noise, Sheet } from './kit';
import { stage, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
/** The opening in the wall. */
const L = 70, R = 138, T = 18, B = 90;

function room(p: Sheet, f: number): void {
  // Firelight from the right, out of sight: the wall behind her goes from gold to brown.
  for (let y = T + Y - 6; y < B + Y + 4; y++) for (let x = L + X - 6; x < R + X + 6; x++) p.px(x, y, along(['#7a3d24', '#a85f2c', '#d98a3a', '#f0b060', '#ffd68a', '#fff2c8'], 1.02 + f * 0.035 - Math.hypot((x - X - 142) / 96, (y - Y - 66) / 78), x, y, 0.25));
  const o = (x: number, y: number, w: number, h: number, c: string): void => p.rect(x + X, y + Y, w, h, c);
  // A beam, a shelf with jars, a ladle and a pan on their hooks.
  o(L - 4, T, 80, 5, '#5b3420'); o(L - 4, T + 5, 80, 1, '#8f5a2e');
  o(73, 40, 21, 2, '#6b3c22');
  for (const [x, h, c] of [[75, 7, '#9a4a34'], [81, 9, '#c98a48'], [88, 6, '#7a8a5a']] as const) { o(x, 40 - h, 5, h, c); o(x, 40 - h, 1, h, lighten(c, 0.25)); o(x, 39 - h, 5, 1, '#f6e3bc'); }
  o(130, 24, 1, 8, '#5b3420'); p.ell(131 + X, 36 + Y, 5, 5, '#8a4a2a'); p.ell(130 + X, 35 + Y, 3, 3, '#b8683a');
}

const LOAF = { x: 82, y: B - 12 };
/** 0 holding the loaf, 1 lowering it, 2 down, 3 one hand on its way up, 4 blowing on her fingers, 5 looking out. */
const LIFT = [-6, -3, 0, 0, 0, 0] as const;
const KN = 0.92, NX = 80 + X, NY = 25 + Y;
function woman(p: Sheet, f: number): void {
  const oy = NY + [2, 1, 1, 0, 0, 0][f]!, ox = NX;
  piece(p, (s) => {
    // A knot of hair on the crown, before the rest.
    const q = pen(s, ox, oy, KN);
    q.ell(33, 8.6, 6.4, 5, '#8a8a8a'); q.ell(31.6, 7.4, 3.4, 2.2, '#afada6'); q.stroke([28, 12, 33, 13.4, 38, 12], [0.8, 1.2, 0.8], '#504d55');
    const body = new Sheet(p.w, p.h);
    nell(at(body, ox, oy, KN));
    s.poly([ox + 8, oy + 56, ox + 52, oy + 56, ox + 53, oy + 76, ox + 7, oy + 76], '#a04a5a'); s.lay(body);
    // Strands, drawn back towards the knot.
    for (const l of [[19, 27, 21, 19, 28, 12.6], [25, 23, 28, 17, 31.4, 12.6], [46, 28, 43.6, 19, 37, 12.8]]) q.curve(l, '#67656a');
    // The apron.
    s.inside((t) => { const b = pen(t, ox, oy, KN); b.poly([21, 76, 24, 61, 32, 62, 40, 61, 44, 76], '#f6e3bc'); b.poly([37, 61.6, 40, 61, 44, 76, 38, 76], '#dcc9a8'); });
    if (f === 5) for (const x of [26, 38]) {
      // Eyes open for once: she looks up past us at the sky.
      q.ell(x, 35.4, 3.4, 3, '#e8b88a'); q.stroke([x - 1, 34, x - 1.2, 36.6], [2.4, 2.2], INK); q.dot(x - 1.8, 33.6, '#fff8e0'); q.stroke([x - 4, 31, x + 4.6, 30.6], [3, 3], '#e8b88a'); q.curve([x - 3, 30.6, x, 29.4, x + 2.8, 30.6], '#8a8a8a');
    }
    if (f === 4) {
      // Cheeks full of air, a very small mouth.
      q.ell(32, 44.4, 6, 2.6, '#e8b88a'); q.ell(23.6, 42.4, 3.4, 2.6, '#e39a80'); q.ell(40.4, 42.4, 3, 2.6, '#d98f76'); q.dot(30.8, 43.8, '#8f5a50', 2, 2);
    }
    // The fire is behind her right shoulder, the blue morning in front.
    s.map((x, _y, c) => { const u = (x - ox) / KN; return u < 19 ? mix(c, '#4a4a78', 0.2) : u > 43 ? mix(c, '#ffd68a', 0.22) : undefined; });
  }, INK);
}

const SK = ['#a87a60', '#cf9e78', '#ecc098', '#fbdcb4'] as const;
/** Sleeves and hands, in front of the loaf. A hand is a mitten: thumb on top, three fingers below. */
function hands(p: Sheet, f: number): void {
  const a = (s: Sheet): ReturnType<typeof pen> => pen(s, X, Y, 1);
  const sleeve = (q: number[], w: number[]): void => piece(p, (s) => { a(s).stroke(q, w, '#a04a5a'); a(s).ell(q[2]!, q[3]!, 4, 3.6, '#a04a5a'); s.inside((t) => a(t).stroke(q.map((v, i) => v + (i % 2 ? -1.6 : -0.6)), w.map((v) => v * 0.45), '#be8185')); const n = q.length, c = a(s); c.ell(q[n - 2]!, q[n - 1]!, 3.6, 3.4, '#f6e3bc');
    // (A stroke that turns sharply leaves a hole at the elbow.)
    for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) if (!s.get(x, y) && [1, 2, 3].some((k) => s.get(x - k, y)) && [1, 2, 3].some((k) => s.get(x + k, y)) && [1, 2, 3].some((k) => s.get(x, y - k)) && [1, 2, 3].some((k) => s.get(x, y + k))) s.px(x, y, '#a04a5a');
  }, INK);
  /** Holding or resting: `m` 1 for the hand at the left end of the loaf, -1 at the right. */
  const hold = (x: number, y: number, m: number, flour: boolean): void => piece(p, (s) => {
    const c = pen(s, x + X, y + Y, 1, 0, 0, 0, m < 0);
    c.blob([-5, 0, -3, -4, 1, -4.6, 4.4, -2.4, 5, 1.6, 3.6, 4, -2, 4.2, -5, 2.6], SK[2]);
    c.stroke([-1, -3, 2.4, -5.4, 6, -5], [3.4, 3.2, 2.6], SK[2]);
    c.curve([0, -2, 3, -3.4, 5.6, -3.4], SK[0]);
    c.dot(2, 0.4, SK[0], 1, 1); c.stroke([1.4, 0, 4.6, 0], [0.8, 0.8], SK[0]); c.stroke([0.8, 2.4, 4.2, 2.4], [0.8, 0.8], SK[0]);
    if (flour) { c.blob([-3.6, -2.6, 0, -3.4, 0.4, 0, -3, 1.4], '#fff8e8'); }
  }, INK);
  const y = LOAF.y + LIFT[f]!;
  const lx = LOAF.x - 4, rx = LOAF.x + 27;
  if (f < 3) {
    sleeve([88, 78, 78, 84, 71, y + 8], [9, 8.4, 6.6]); hold(lx, y + 8, 1, false);
    sleeve([124, 77, 126, 85, 115, y + 9], [9, 8.6, 6.8]); hold(rx + 1, y + 8, -1, true);
  } else {
    sleeve([88, 78, 78, 83, 72, 86], [9, 8.4, 6.6]); hold(lx, 85, 1, false);
    if (f === 5) { sleeve([124, 77, 129, 84, 123, 87], [9, 8.6, 6.8]); hold(116, 86, -1, true); return; }
    const [hx, hy] = f === 3 ? [109, 80] : [110, 74.4];
    sleeve([125, 78, 129, 88, hx + 11, hy + 8], [9, 9, 6.8]);
    // The palm turned up, the fingers together, before her mouth.
    piece(p, (s) => {
      const c = pen(s, hx + X, hy + Y, 1);
      c.blob([9.6, 7.4, 3, 4.8, -2, 2, -6.4, -0.6, -7, -3, -4.4, -3.4, 0, -1.4, 3, -1.6, 5, -4.4, 7.4, -4, 7.8, 0, 12, 3], SK[2]);
      c.stroke([-5, -1.6, 0, 0.8, 4, 1.4], [0.8, 0.8, 0.8], SK[0]); c.stroke([-2, 1.4, 3, 3.6, 7, 5], [1.4, 1.4, 1.2], SK[1]);
      c.blob([4, -2.4, 7, -2.6, 7, 1, 4.6, 1], '#fff8e8');
    }, INK);
  }
}

/** Flat blue plaster and timber, the frame, the shutters, the sill with its pots; the light that gets out. */
function wall(p: Sheet): void {
  const c = ['#0f1830', '#152140', '#1d2b4a', '#273a5a', '#33496a'];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = 0.52 - y / 330 - Math.abs(x - 60) / 420 + (noise(x, y, 15, 5) - 0.5) * 0.35;
    p.px(x, y, along(c, v, x, y, 0.35));
  }
  const o = (x: number, y: number, w: number, h: number, col: string): void => p.rect(x + X, y + Y, w, h, col);
  // Timber: a beam over the window, a post on the left, a brace.
  for (const [x, y, w, h] of [[-8, 4, 176, 8], [30, 12, 8, 140]] as const) { o(x, y, w, h, '#101a30'); o(x, y, w > h ? w : 1, w > h ? 1 : h, '#4a6a86'); for (let i = 0; i < 26; i++) { const a = hash(i, x + 9, 3), b = hash(i, y, 4); if (w > h) o(x + a * w, y + 2 + b * (h - 3), 5 + a * 9, 1, '#1a2742'); else o(x + 2 + a * (w - 3), y + b * h, 1, 5 + a * 9, '#1a2742'); } }
  p.poly([-8 + X, 86 + Y, 30 + X, 44 + Y, 30 + X, 53 + Y, -8 + X, 96 + Y], '#101a30'); p.line(-8 + X, 86 + Y, 30 + X, 44 + Y, '#3a5674');
  // Where the plaster has come away: bricks.
  for (let i = 0; i < 9; i++) { const x = 6 + (i % 3) * 8 + (Math.floor(i / 3) % 2) * 4, y = 108 + Math.floor(i / 3) * 5; if (hash(i, 1, 8) < 0.8) { o(x, y, 7, 4, '#1a2742'); o(x, y, 7, 1, '#2f4868'); } }
  // Light spilling down over the wall: it thins into dots downward and at both sides, and the brace and the plaster show through.
  for (let y = B + 7; y < 124; y++) for (let x = 34; x < 150; x++) {
    const d = y - B - 7, l = L - 2 - d * 0.75, q = R - 4 - d * 0.35, side = Math.min(1, (x - l) / 11, (q - x) / 11);
    if (side <= 0) continue;
    const v = 1.35 * Math.min(1, side * 1.1) - d / 21 + (noise(x, y, 9, 11) - 0.5) * 0.3;
    if (dots(x + X, y + Y, v)) p.px(x + X, y + Y, v > 0.95 ? '#4f3a3e' : '#33304a');
  }
  // Shutters, folded back.
  for (const [x, lit] of [[L - 27, false], [R + 7, true]] as const) {
    piece(p, (s) => {
      s.rect(x + X, T + Y - 1, 20, B - T + 1, '#25476a');
      for (let i = 0; i < 9; i++) { s.rect(x + X + 3, T + Y + 5 + i * 7, 14, 1, '#16304c'); s.rect(x + X + 3, T + Y + 6 + i * 7, 14, 3, '#325a7e'); }
      s.rect(x + X, T + Y - 1, 1, B - T + 1, '#4a7a9a');
      const e = lit ? x : x + 18;
      s.rect(e + X, T + Y - 1, 2, B - T + 1, '#e0a058'); s.rect((lit ? e + 2 : e - 1) + X, T + Y - 1, 1, B - T + 1, '#8a6a5a');
      s.poly([x + X + 10, T + Y + 30, x + X + 13, T + Y + 33, x + X + 10, T + Y + 38, x + X + 7, T + Y + 33], '#0f1830');
    }, '#0a1122');
  }
  for (let y = T; y < B; y++) for (let x = L; x < R; x++) p.d[(y + Y) * W + x + X] = null;
}

function frame(p: Sheet): void {
  const o = (x: number, y: number, w: number, h: number, col: string): void => p.rect(x + X, y + Y, w, h, col);
  o(L - 5, T - 5, R - L + 10, 5, '#3a2c34'); o(L - 5, T - 5, R - L + 10, 1, '#6a7a92'); o(L, T - 1, R - L, 1, '#d98a3a');
  o(L - 5, T, 5, B - T, '#3a2c34'); o(L - 5, T, 1, B - T, '#6a7a92'); o(L - 1, T, 1, B - T, '#ffd68a');
  o(R, T, 5, B - T, '#4a3230'); o(R, T, 1, B - T, '#c07a3a');
  // A short curtain, tied to the side, flowers on it.
  for (const [a, b, m] of [[L, L + 13, 1], [R - 13, R, -1]] as const) piece(p, (s) => {
    s.poly(m > 0 ? [a + X, T + Y, b + 6 + X, T + Y, b - 2 + X, T + 14 + Y, a + 4 + X, T + 30 + Y, a + X, T + 34 + Y] : [b + X, T + Y, a - 6 + X, T + Y, a + 2 + X, T + 14 + Y, b - 4 + X, T + 30 + Y, b + X, T + 34 + Y], '#f0dcb0');
    s.map((x, y) => (Math.sin((x - (m > 0 ? a : b) - X) * (1.1 - (y - T - Y) * 0.012)) > 0.45 ? '#d8b684' : (x * 3 + y * 5) % 23 === 0 ? '#c4695a' : undefined));
  }, '#7a4a30');
  // The sill, and the pots that live on it.
  o(L - 14, B, R - L + 28, 7, '#4a3a3c'); o(L - 14, B, R - L + 28, 2, '#e8b070'); o(L - 14, B, 12, 2, '#8a7a7a'); o(R + 4, B, 10, 2, '#8a7a7a'); o(L - 14, B + 6, R - L + 28, 1, '#0a1122');
}

function pots(p: Sheet, f: number): void {
  const pot = (x: number, w: number, h: number, seed: number, flower: string | null): void => {
    piece(p, (s) => { s.poly([x + X, B - h + Y, x + w + X, B - h + Y, x + w - 1.5 + X, B + Y, x + 1.5 + X, B + Y], '#6a3c34'); s.rect(x - 1 + X, B - h + Y, w + 2, 2, '#8a5040'); s.rect(x + (x < 100 ? w - 2 : 0) + X, B - h + Y, 2, h, '#d98a4a'); }, INK);
    for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.1, l = 6 + hash(i, 1, seed) * 6, ex = x + w / 2 + Math.sin(a) * l * 1.1 + (f - 1) * 0.5, ey = B - h - Math.cos(a) * l; p.stroke([x + w / 2 + X, B - h + Y, (x + w / 2 + ex) / 2 + X, ey + 3 + Y, ex + X, ey + Y], [1, 2.4, 0.4], i % 3 === 0 ? '#5f8a5a' : i % 3 === 1 ? '#2f5a50' : '#234a48'); if (flower && i % 3 === 1) { p.rect(Math.round(ex + X) - 1, Math.round(ey + Y) - 1, 3, 2, flower); p.px(Math.round(ex + X), Math.round(ey + Y) - 1, '#ffd68a'); } }
  };
  pot(L - 13, 9, 8, 3, '#c4695a'); pot(R + 1, 9, 8, 7, '#d8a0b8');
}

function loaf(p: Sheet): void {
  piece(p, (s) => {
    s.blob([1, 10, 1.6, 5.4, 6, 2.4, 12, 1.2, 19, 2, 23.6, 5.4, 24.6, 10, 21, 12.6, 5, 12.6], '#c98242');
    s.inside((t) => { t.blob([3, 6, 7, 2.6, 13, 1, 20, 3.4, 18, 6, 9, 6], '#e8b064'); t.blob([1, 10.4, 7, 11, 18, 11, 25, 9.4, 23, 14, 4, 14], '#8f5228'); });
    for (const q of [6, 11.4, 16.8]) s.stroke([q, 7, q + 2.4, 4.4, q + 4.6, 2.8], [0.8, 1.8, 0.6], '#fbe2b0');
  }, INK);
}

const act = (e: Env): number => stage(e.t, 0.35, 0.6, 1.4, 1.62, 2.7);
export const SHOTS: readonly Shot[] = [{
  id: 'a3_window', size: [W, H], ground: '#0f1830',
  layers: [
    // Fire: the light on the wall behind her breathes.
    { name: 'room', paint: room, frames: 3, fps: 3, order: [1, 0, 1, 2, 1, 2, 0], push: [1, 0] },
    { name: 'nell', paint: woman, frames: 6, frame: act, by: [], mask: () => (y) => (y >= T ? [L, R + 1] : null), move: (e) => [0, stage((e.loop / 3) % 1, 0.5)] },
    { name: 'wall', paint: wall },
    { name: 'frame', paint: frame },
    // (It lands, and gives by one pixel.)
    { name: 'loaf', size: [27, 15], at: [LOAF.x, LOAF.y - 1], paint: loaf, by: [], move: (e) => [0, LIFT[act(e)]! - (e.t > 0.68 && e.t < 0.78 ? 1 : 0)] },
    { name: 'pots', paint: pots, frames: 2, fps: 1.2 },
    { name: 'hands', paint: hands, frames: 6, frame: act, by: [], mask: () => (y) => (y >= T && y < B ? [L - 3, R + 1] : null) },
    {
      name: 'steam',
      live: (b, e) => {
        // Two threads, from the loaf and nowhere else, clear of her face.
        const y0 = LOAF.y + LIFT[act(e)]! - 2;
        for (const [x, tall, s] of [[85, 17, 0], [89, 10, 2]] as const) for (let j = 0; j < tall; j++) {
          const v = j / tall;
          b.rect(x + Math.sin(e.loop * 1.9 - j * 0.42 + s) * (0.6 + v * 1.8), y0 - j, v < 0.45 ? 2 : 1, 1, '#fff6dc', 0.85 - v * 0.7);
        }
      },
    },
    { name: 'breath', show: (e) => act(e) === 4, live: (b, e) => { for (const at of [1.75, 2.25]) for (let i = 0; i < 5; i++) { const k = e.t - at - i * 0.05; if (k > 0 && k < 0.42) b.rect(101 - k * 26 - i, 69 + (i % 3) - k * 4, 2, 1, '#fffaea', 0.9 - k * 1.9); } } },
  ],
  states: { window: {} },
}];
