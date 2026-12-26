// Small things that never hold still, or only until the wind comes: washing on
// a line, ribbons and rags on their poles, a flag, fires, the gears in the
// walls, the winding wheel of the mines.
//
// The tile under such a thing shows only what stands still (the pole, the
// hearth, the wall). What moves is painted here, in as many pictures as the
// movement needs, and laid over it by src/platform/stirring.ts. What hangs in
// the wind swings like a weight on a spring: a gust pushes it out, it swings
// back and comes to rest.

import type { LayerName } from '../../core/mapFormat';
import { hash, K, Pix } from './draw';
import { isWallish } from './tiles_dungeon';

/** How something is moving at this moment. */
export interface Sway {
  /** How far the wind has it: 0 at rest, about 1 in a gust, a little below 0 on the way back. */
  a: number;
  v: number;
  /** Its own clock in seconds: faster in the wind, still while its machine stands. */
  run: number;
  /** The time of the game when it was last looked at. */
  t: number;
}
export interface Stir {
  readonly w: number;
  readonly h: number;
  /** How many pictures there are; each is painted when it is first wanted. */
  readonly n: number;
  paint(p: Pix, f: number): void;
  /** Which of them shows now. `seed` (0 to 1) is another for each place. */
  pick(s: Sway, seed: number): number;
  /** Over whoever walks behind it (else he passes in front). */
  readonly over?: boolean;
  /** How much faster its clock runs in a gust. */
  readonly hurry?: number;
  /** It stands still until this has happened. */
  readonly once?: string;
}
/** One of them on the map: `x`, `y` in pixels from the cell it belongs to. */
export interface Put { stir: Stir; x: number; y: number; seed: number; /** Where the wind is asked, from the same cell. */ wind: readonly [number, number] }
type Look = (layer: LayerName, dx: number, dy: number) => string;

const cap = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const wrap = (v: number, n: number): number => ((Math.floor(v) % n) + n) % n;

// ---------------------------------------------------------------- washing
const CREAM = '#f4efd0', RED = '#c4493e';
/** Each paints itself with its upper left corner at x, y and says how wide it is. */
export const CLOTHES: readonly ((p: Pix, x: number, y: number) => number)[] = [
  (p, x, y) => { p.rect(x, y, 5, 7, CREAM); p.rect(x, y, 5, 1, '#ffffff'); p.rect(x + 4, y + 1, 1, 6, '#d6ccb4'); p.px(x + 1, y + 4, '#e6dcc4'); return 5; }, // a sheet
  (p, x, y) => { p.rect(x, y, 6, 2, RED); p.rect(x + 1, y, 4, 6, RED); p.rect(x + 1, y, 4, 1, '#e0735a'); p.rect(x + 4, y + 2, 1, 4, '#8f2f33'); p.px(x + 2, y, null); p.px(x + 3, y, null); return 6; }, // a shirt
  (p, x, y) => { p.rect(x, y, 4, 7, '#4a6fa5'); p.rect(x, y, 4, 1, '#75a0cd'); p.rect(x + 1, y + 3, 2, 4, null); p.px(x + 3, y + 5, '#2f456e'); return 4; }, // trousers
  (p, x, y) => { for (const i of [0, 3]) { p.rect(x + i, y, 2, 4, '#e0c070'); p.px(x + i, y, '#f8e6b8'); p.px(x + i + 1, y + 4, '#b98a3a'); } return 5; }, // socks
  (p, x, y) => { p.poly([x + 1, y, x + 4, y, x + 6, y + 7, x - 0.4, y + 7], '#6f9f7a'); p.rect(x + 1, y, 3, 1, '#a5cfa8'); p.rect(x, y + 6, 6, 1, '#4a7a5a'); return 6; }, // a dress
];
/** Leaning back by one, at rest, and out by one, two, three pixels at the hem. */
const LEANS = 5;
const level = (a: number): number => cap(Math.round(a * 2.6), -1, 3);
const cloths: Stir[] = CLOTHES.map((hang) => ({
  w: 16, h: 13, n: LEANS,
  paint(p, f) {
    const q = new Pix(16, 13), out = f - 1;
    hang(q, 3, 1);
    // each row hangs from the one above: further out the lower it is, and a little higher for it
    for (let y = 1; y < 13; y++) for (let x = 0; x < 16; x++) { const c = q.get(x, y); if (c !== null) p.px(x + Math.round((out * (y - 1)) / 6), out > 1 && y > 5 ? y - 1 : y, c); }
    p.outline();
  },
  pick: (s) => level(s.a) + 1,
}));
const POLE = '#d2a877', POLED = '#b58a5a';
const sag = (m: number) => (x: number): number => (m === 4 ? 2 : m & 4 ? (Math.abs(x - 8) / 8) * 1.5 + 2 : 2 + Math.round(2 * Math.sin((((m & 1 ? 1 : 0) + x / 16) / (1 + (m & 1 ? 1 : 0) + (m & 2 ? 1 : 0))) * Math.PI)));
/** The line itself, and the bar from which a cloth or two on a single pole hang. (m: bit 1, 2 it goes on to the left, right; 4 a pole stands here.) */
const lines: Stir[] = Array.from({ length: 8 }, (_, m) => ({
  w: 16, h: 16, n: 1, pick: () => 0,
  paint(p) {
    if (m === 4) { p.rect(1, 2, 14, 1, POLE); p.px(14, 2, POLED); p.outline(); return; }
    // one line that sags over its whole length; both ends reach the poles
    for (let i = 0; i < 16; i++) p.px(i, Math.round(sag(m)(i)), '#f1e4b8');
  },
}));
function washing(at: Look, tx: number, ty: number): Put[] {
  const line = (dx: number): boolean => at('foreground', dx, 0) === 'laundry_line';
  const m = (line(-1) ? 1 : 0) | (line(1) ? 2 : 0) | (at('objects', 0, 0) === 'dock_post' ? 4 : 0), look = (tx + ty * 3) % 5, out: Put[] = [];
  let x = m & 4 ? 1 : 2;
  for (let i = 0; x < 13 && i < 3; i++) {
    const k = (look + i * 2) % 5, y = Math.round(sag(m)(x + 2)) + 1;
    // (Asked further apart than they hang: the wind takes one after the other.)
    out.push({ stir: cloths[k]!, x: x - 3, y: y - 1, seed: hash(tx * 3 + i, ty, 731), wind: [x * 2.2, 8] });
    x += CLOTHES[k]!(new Pix(16, 16), 0, 0) + 1;
  }
  out.push({ stir: lines[m]!, x: 0, y: 0, seed: 0, wind: [8, 8] });
  return out;
}

// ---------------------------------------------------------------- a string of little flags
export const PENNONS: Stir = {
  w: 20, h: 16, n: LEANS * 2,
  pick: (s) => { const l = level(s.a); return (l + 1) * 2 + (l > 1 && Math.floor(s.run * 9) % 2 ? 1 : 0); },
  paint(p, f) {
    const out = (f >> 1) - 1, flick = f & 1;
    // tied at both ends; the belly of it goes with the wind
    const y = (x: number): number => 5 + Math.round(Math.sin(Math.PI * (x / 15) ** (1 - out * 0.13)) * (out > 2 ? 1.5 : 2));
    for (let x = 0; x < 16; x++) p.px(x, y(x), '#fff6e0');
    for (const [x, c, d] of [[4, '#c4493e', '#8f2f33'], [11, '#4a8db5', '#2f6f8f']] as const) {
      const top = y(x) + 1;
      if (out < 2) { p.rect(x - 1, top, 3, 1, c); p.rect(x - 1 + (out < 0 ? -1 : 0), top + 1, 3, 1, c); p.px(x + out, top + 2, c); continue; }
      // blown out along the string
      p.rect(x - 1, top, 3, 1, c); p.rect(x, top + 1, 3, 1, c);
      if (out === 2) { p.px(x + 2, top + 2, c); p.px(x + 2 + flick, top + 1 + flick, d); } else { p.px(x + 2, top, c); p.px(x + 3, top + 1 - flick, c); p.px(x + 4, top + 1 - flick, d); }
    }
  },
};

// ---------------------------------------------------------------- cloth that is tied at one end
/** Pictures in one wave through a cloth, for each of three strengths of the wind. */
const WAVE = 8;
const gusty = (s: Sway): number => cap(Math.round(s.a * 2.2), 0, 2);
const flying = (perSecond: number) => (s: Sway, seed: number): number => gusty(s) * WAVE + wrap(s.run * perSecond * WAVE + seed * WAVE, WAVE);
/** Where the cloth is, `i` pixels from the knot: it sinks in calm air, is drawn out in the wind, and the wave runs away from the knot. */
const wave = (i: number, f: number, amp: readonly number[], sink: readonly number[], k: number, ph = 0): number => { const s = Math.floor(f / WAVE), a = k * i - ((f % WAVE) / WAVE) * Math.PI * 2 + ph; return Math.sin(a) * amp[s]! * Math.min(1, i / 4) + i * sink[s]!; };
const rising = (i: number, f: number, k: number, ph = 0): number => Math.cos(k * i - ((f % WAVE) / WAVE) * Math.PI * 2 + ph);

/** The long ribbon of the wayside pole. */
export const RIBBON: Stir = {
  w: 24, h: 16, n: WAVE * 3, hurry: 1.4, pick: flying(0.85),
  paint(p, f) {
    const s = Math.floor(f / WAVE), long = [12, 14, 16][s]!;
    const q = new Pix(24, 16);
    for (let i = 0; i < long; i++) {
      const y = Math.round(3.2 + wave(i, f, [1.3, 1.4, 1.1], [0.34, 0.14, 0.02], 0.55));
      q.rect(5 + i, y, 1, i === long - 1 ? 1 : 2, rising(i, f, 0.55) > 0 ? '#62aecb' : '#2f6f8f');
    }
    // the short end hangs from the knot
    for (let y = 5; y < 12; y++) q.rect(5 + Math.round(((y - 5) * [0.1, 0.3, 0.55][s]!) + (y > 8 ? Math.sin((f % WAVE) * 0.785) * 0.55 : 0)), y, y > 10 ? 1 : 2, 1, y > 7 ? '#2f6f8f' : '#3f7f9f');
    q.outline('#1b2f42');
    q.d.forEach((c, i) => { if (c !== null) p.d[i] = c; });
    p.rect(2, 3, 4, 2, '#d9a441'); p.rect(2, 3, 3, 1, '#f6dc8c');
  },
};

/** The strips of cloth on the two poles of the salt road; pole and cloth stand in two cells, one above the other. */
const strip = (p: Pix, f: number, x0: number, y0: number, n: number, h: number, [c, d, l]: readonly [string, string, string], ph: number, sink: number): void => {
  const q = new Pix(p.w, p.h), s = Math.floor(f / WAVE);
  for (let i = 0; i < n + s; i++) {
    const t = i / (n + s), y = y0 + Math.round(wave(i, f, [1.1, 1.4, 1.1], [sink, sink * 0.5, 0.02], 0.7, ph)), k = Math.max(1, Math.round(h * (1 - t * 0.55))), up = rising(i, f, 0.7, ph) > -0.25;
    for (let j = 0; j < k; j++) q.px(x0 + i, y + j, j === 0 ? l : up ? c : d);
  }
  q.rect(x0 - 3, y0, 4, 2, d);
  q.outline('#231d26');
  q.d.forEach((v, i) => { if (v !== null) p.d[i] = v; });
};
const RED_RAG = ['#c4693e', '#8a4329', '#ec9c6c'] as const, BLUE_RAG = ['#4f8fb0', '#2f5f7c', '#9fd0de'] as const, PALE_RAG = ['#e6d9b4', '#b3a27c', '#fbf4dc'] as const;
export const RAGS: Record<string, (p: Pix, f: number) => void> = {
  rag_pole: (p, f) => { strip(p, f, 5, 15, 8, 2, RED_RAG, 2, 0.4); strip(p, f, 5, 9, 11, 3, BLUE_RAG, 1, 0.32); strip(p, f, 5, 4, 9, 3, PALE_RAG, 0, 0.26); },
  rag_pole_b: (p, f) => {
    strip(p, f, 6, 8, 9, 3, RED_RAG, 0, 0.6);
    // the stump of a pale one
    const lean = [0, 1, 1][Math.floor(f / WAVE)]!, q = new Pix(p.w, p.h);
    for (let i = 0; i < 3 + lean; i++) q.rect(7 + i, 15 + (lean ? i >> 1 : i), 1, Math.max(1, 3 - i), i ? '#b3a27c' : '#e6d9b4');
    q.rect(4, 15, 4, 2, '#b3a27c');
    q.outline('#231d26');
    q.d.forEach((v, i) => { if (v !== null) p.d[i] = v; });
  },
};
const ragged = (pole: string, up: boolean): Stir => ({
  w: 24, h: 16, n: WAVE * 3, hurry: 1.6, over: up, pick: flying(pole === 'rag_pole' ? 0.7 : 0.6),
  paint(p, f) { const q = new Pix(24, 32); RAGS[pole]!(q, f); for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) p.px(x, y, q.get(x, y + (up ? 0 : 16))); },
});

/** The flag of the ship in the ice, still tied to what is left of the mast. */
const FLAG: Stir = {
  w: 26, h: 22, n: WAVE * 3, hurry: 1.3, over: true, pick: flying(0.55),
  paint(p, f) {
    const s = Math.floor(f / WAVE), k = 0.42, y = (i: number): number => Math.round(3 + wave(i, f, [1.5, 1.5, 1.2], [0.24, 0.12, 0.02], k));
    for (let i = 0; i < 18 + s; i++) {
      const h = i > 14 + s ? 4 : i > 10 ? 8 : 9, lit = rising(i, f, k);
      for (let j = 0; j < h; j++) p.px(1 + i, y(i) + j, j === 0 ? '#7fb6cc' : lit > 0.3 ? '#3f86a8' : lit > -0.4 ? '#2f6f92' : '#24587a');
      // the star on it goes up and down with the cloth
      if (i === 6) { p.px(1 + i, y(i) + 2, '#f3d27a'); p.px(1 + i, y(i) + 4, '#d9a94e'); }
      if (i > 4 && i < 8) p.px(1 + i, y(i) + 3, '#f3d27a');
      if (i === 13) p.px(1 + i, y(i) + h - 1, null);
      if (i === 17 + s) p.px(1 + i, y(i) + 3, null);
    }
    p.outline('#1d2f45');
  },
};

// ---------------------------------------------------------------- fires
export const FLAMES = 6;
/** In no even order, and never the same twice running. */
const LICK = [0, 1, 2, 4, 5, 0, 2, 3, 4, 5, 1, 2, 3, 5, 0, 1, 3, 4, 0, 2, 5, 1, 4, 3] as const;
const licking = (perSecond: number) => (s: Sway, seed: number): number => LICK[wrap(s.run * perSecond * (0.9 + seed * 0.2) + seed * 24, LICK.length)]!;
/** Tongues of flame [middle, height, half width, own beat] over a bed at `base`. */
function flames(p: Pix, f: number, base: number, tongues: readonly (readonly [number, number, number, number])[], inside: (x: number, y: number) => boolean): void {
  const a = (f / FLAMES) * Math.PI * 2;
  for (let y = 0; y < base; y++) for (let x = 0; x < 16; x++) {
    if (!inside(x, y)) continue;
    let m = -1;
    for (const [cx, hi, w, ph] of tongues) {
      const t = (base - y - 0.5) / (hi + Math.sin(a + ph) * 1.4);
      if (t < 0 || t > 1) continue;
      const half = w * (t < 0.3 ? 0.85 + t * 0.5 : (1 - (t - 0.3) / 0.7) ** 0.8);
      m = Math.max(m, 1 - Math.abs(x + 0.5 - cx - Math.sin(t * 3 - a + ph) * 1.2 * t) / Math.max(0.6, half) - t * 0.2);
    }
    if (m > 0) p.px(x, y, m > 0.62 && y > base - 5 ? '#f9d77a' : m > 0.28 ? '#f1a64e' : '#c4693e');
  }
}
export const HEARTH: Stir = {
  w: 16, h: 16, n: FLAMES, pick: licking(7),
  paint(p, f) {
    flames(p, f, 14, [[6, 4.6, 2, 0.4], [8.2, 6.6, 2.5, 2.6], [10.4, 4.8, 2, 4.4]], (x, y) => x > 3 && x < 12 && y > 6);
    if (f % 3 === 1) p.px(f > 2 ? 6 : 10, 7, '#f1a64e');
    // the logs glow where the flame stands on them
    for (let x = 5; x < 11; x++) if ((x * 5 + f * 3) % 7 < 3) p.px(x, 14, x % 2 ? '#f1a64e' : '#c4693e');
  },
};
export const FORGE: Stir = {
  w: 16, h: 16, n: FLAMES, pick: licking(8),
  paint(p, f) {
    p.rect(3, 11, 10, 3, '#7a2f2a'); p.rect(4, 12, 8, 2, '#c4693e');
    for (let x = 4; x < 12; x++) { const h = (x * 7 + f * 5) % 9; if (h < 5) p.px(x, 12, h < 2 ? '#f9d77a' : '#f1a64e'); if ((x * 3 + f * 4) % 7 < 3) p.px(x, 13, '#f1a64e'); }
    flames(p, f, 12, [[5.8, 4, 1.7, 1.2], [8, 6.4, 2.2, 3.6], [10.3, 4.8, 1.8, 5.4]], (x, y) => x > 3 && x < 12 && y > 4);
    if (f % 2) p.px([5, 9, 11][f >> 1]!, 5, '#f1a64e');
  },
};
/** One hole in the charcoal stack: it breathes, slowly. */
const EMBER: Stir = {
  w: 2, h: 2, n: 4,
  pick: (s, seed) => Math.round((0.5 + 0.5 * Math.sin(s.run * (0.9 + seed * 0.5) + seed * 6.3)) * 3),
  paint(p, f) { p.rect(0, 0, 2, 2, ['#a8432a', '#d9582f', '#ee7a34', '#ff9a3c'][f]!); p.px(0, 0, ['#d9582f', '#f1953e', '#ffbe5c', '#ffd97a'][f]!); },
};

// ---------------------------------------------------------------- wheels
/** Pictures from one tooth of a gear to the next (six teeth, and a hole behind every second one). */
export const TOOTH = 7;
const BRONZE = '#b07a2a', BRONZEL = '#e8c070', BRONZED = '#7d561f';
export const GEAR: Stir = {
  w: 16, h: 16, n: TOOTH * 2,
  // (once round in 9 seconds)
  pick: (s, seed) => wrap((s.run / 9) * TOOTH * 6 + seed * TOOTH * 2, TOOTH * 2),
  paint(p, f) {
    const cx = 8, cy = 9, turn = (f / (TOOTH * 6)) * Math.PI * 2;
    const q = new Pix(16, 16);
    for (let y = 3; y < 16; y++) for (let x = 1; x < 15; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx) - turn;
      // each tooth a small block, as broad as it is long
      let tooth = false;
      for (let i = 0; i < 6 && !tooth; i++) { const u = a - (i * Math.PI) / 3; tooth = Math.cos(u) > 0 && Math.abs(Math.sin(u) * r) < 1.25 && Math.cos(u) * r < 5.9; }
      if (r < 4.1 || tooth) q.px(x, y, r < 1.2 ? K : r > 4.1 ? (dx + dy < 0 ? BRONZEL : BRONZE) : dx + dy > 3 ? BRONZED : dx + dy < -2 ? BRONZEL : BRONZE);
    }
    for (let i = 0; i < 3; i++) { const a = turn + (i * Math.PI * 2) / 3; q.px(cx + Math.cos(a) * 2.8, cy + Math.sin(a) * 2.8, '#3a2712'); }
    q.outline('#241a1c');
    // (the course of light stone over the face stays as it is)
    q.d.forEach((c, i) => { if (c !== null && i >= 48) p.d[i] = c; });
  },
};
/** Pictures from one light spoke of the winding wheel to the next light one: a quarter turn. */
export const SPOKES = 24;
/** How far the winding wheel has turned (in turns): it winds the rope up, slows down, and lets it out again. */
export const winding = (run: number): number => (1.4 * Math.asin(0.96 * Math.sin((run * Math.PI) / 20))) / Math.asin(0.96);
const SEALED = 'restored.d03';
export const WHEEL: Stir = {
  w: 24, h: 24, n: SPOKES, once: SEALED,
  pick: (s) => wrap(winding(s.run) * 4 * SPOKES + 0.5, SPOKES),
  paint(p, f) {
    const turn = 0.2 + (f / (SPOKES * 4)) * Math.PI * 2;
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
      const dx = x + 0.5 - 12, dy = y + 0.5 - 12, r = Math.hypot(dx, dy);
      if (r > 8.3) { if (r < 10) p.px(x, y, r < 9.1 ? '#5a5361' : dx + dy < 0 ? '#b3aab0' : '#837a86'); continue; }
      for (let i = 0; i < 4; i++) {
        // one pixel to the row or to the column, whichever way it leans
        const a = turn + (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
        if (Math.abs(dy * c - dx * s) <= Math.max(Math.abs(c), Math.abs(s)) / 2) p.px(x, y, i % 2 ? '#a79eaa' : '#6b6474');
      }
    }
    p.ell(12, 12, 2, 2, '#efc561');
    p.outline('#1f1a24');
  },
};
const ROPE: Stir = {
  w: 1, h: 21, n: 4, once: SEALED,
  pick: (s) => wrap(winding(s.run) * Math.PI * 2 * 4.7, 4),
  paint(p, f) { for (let y = 0; y < 21; y++) p.px(0, y, ['#efe0b4', '#d9c79a', '#a58a5a', '#c4ae7c'][(y + f) % 4]!); },
};

// ---------------------------------------------------------------- where they are
const one = (stir: Stir, x = 0, y = 0, wind: readonly [number, number] = [8, 8]) => (_: Look, tx: number, ty: number): Put[] => [{ stir, x, y, seed: hash(tx, ty, 733), wind }];
/** Both halves of a pole must agree, so the upper one asks for the cell below. */
const half = (pole: string, up: boolean) => { const stir = ragged(pole, up); return (_: Look, tx: number, ty: number): Put[] => [{ stir, x: 0, y: 0, seed: hash(tx, ty + (up ? 1 : 0), 733), wind: [8, up ? 16 : 0] }]; };
/** By the tile it hangs on. */
export const STIRS: Readonly<Record<string, (at: Look, tx: number, ty: number) => Put[]>> = {
  laundry_line: washing,
  kite_string: (_, tx, ty) => [{ stir: PENNONS, x: 0, y: 0, seed: hash(tx, ty, 733), wind: [8, 8] }],
  ribbon_pole: one(RIBBON),
  rag_pole: half('rag_pole', false), rag_top: half('rag_pole', true),
  rag_pole_b: half('rag_pole_b', false), rag_top_b: half('rag_pole_b', true),
  hull_40: one(FLAG, 12, 2),
  fireplace: one(HEARTH), forge_fire: one(FORGE),
  kiln_01: (_, tx, ty) => ([[8, 6], [15, 10], [23, 5], [12, 1]] as const).map(([x, y], i) => ({ stir: EMBER, x, y, seed: hash(tx + i, ty, 737), wind: [8, 8] })),
  // (only where the wall shows its face)
  wall_gear: (at, tx, ty) => (/^#/.test(at('objects', 0, 1)) || isWallish(at('objects', 0, 1)) ? [] : one(GEAR)(at, tx, ty)),
  front_d03_80: () => [{ stir: WHEEL, x: -10, y: 2, seed: 0, wind: [8, 8] }, { stir: ROPE, x: 2, y: 23, seed: 0, wind: [8, 8] }],
};
