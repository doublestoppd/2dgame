// A5, the dog, who knows before we do. Settings: `mood` 'calm', 'alert' (ears up) or 'growl'; `violet` true lets a line
// of light that has no business in a morning creep down his ear.

import type { Look } from '../../../game/cinema/types';
import { clean, dome, hill, model, pen, piece, ridge, type Pen } from './d_tools';
import { along, hash, mix, noise, RAMPS, Sheet, type Ramp } from './kit';
import { between, stage, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const K = 1.95;
const INK = '#1f1a24';
/** Calm, up by two when he listens, and down between the shoulders when he means it. */
const head = (p: Sheet, m = 0): Pen => pen(p, 82 + X, [64, 62, 68][m]! + Y, K, [-0.02, 0.045, -0.05][m]!, 32, 30);
const TAN: Ramp = ['#6a4738', '#8c6145', '#b27c50', '#d6995f', '#e9bf90', '#f5d8b2'];
const CREAM: Ramp = ['#918475', '#b8a68e', '#dcc9a8', '#f6e3bc', '#fbedce', '#fffaea'];
const EAR: Ramp = [RAMPS.ear[0], RAMPS.ear[1], '#643a2b', RAMPS.ear[2], RAMPS.ear[3]];

const mood = (k: Look): number => (k.mood === 'growl' ? 2 : k.mood === 'alert' ? 1 : 0);
/** His left ear, the dark one (right of the picture), in each mood: it hangs, swings out when he listens, and goes back. */
const HANGS = [
  [38, 12, 43, 7.6, 49.6, 7, 55.6, 11, 60.6, 20, 63, 31, 62, 42, 57.4, 47, 53, 42, 50.6, 32, 48, 23, 43, 17],
  [38, 11, 43, 5.4, 50, 3.4, 57, 6, 63, 14, 66.6, 25, 66, 35, 61, 38.6, 56, 33, 52, 24, 48, 18, 43, 15],
  [41, 15, 46, 11, 52.6, 11.6, 59.6, 16, 65.4, 24, 67.6, 32.6, 65, 38, 60, 36.6, 55, 31, 50.4, 26, 46, 22],
];
/** His right ear, the tan one: it stands, stretches when he listens, and lies flat to the side when he growls. */
const STANDS = [
  [12, 27, 10.4, 15, 8.6, 6, 8.6, 1.6, 10.4, 0.2, 14.4, 2, 21, 7.6, 27, 14, 21, 25],
  [12, 27, 9.8, 14, 8.4, 5, 8.8, 1.8, 11, 0.5, 15, 1.8, 22, 7.4, 27.4, 13, 21, 25],
  [18, 12, 10, 10.4, 2, 12.6, -1.6, 15, -0.6, 17.6, 4, 21, 12, 26, 18, 26],
];
/** The inside of it, with the edge of the flap left light. */
const HOLLOW = [[14.6, 25, 13, 13, 11.8, 6, 16.4, 8.8, 21.4, 14, 19, 25], [14.8, 25, 12.6, 12, 11.8, 4.6, 16.4, 7.6, 21.6, 13, 19, 25], [15, 14.6, 8, 13.6, 2.6, 15.6, 6, 18.8, 13, 22, 17, 23]];
function stands(p: Sheet, m: number): void {
  piece(p, (s) => {
    head(s, m).poly(STANDS[m]!, TAN[3]!);
    s.inside((t) => { const b = head(t, m), h = HOLLOW[m]!; b.poly(h, TAN[1]!); b.poly(h.map((v, i) => { const c = h.reduce((a, q, k) => a + (k % 2 === i % 2 ? q : 0), 0) / (h.length / 2); return c + (v - c) * 0.6 + (i % 2 ? 1.6 : 0.8); }), '#8a5548'); });
    s.inside((t) => { const b = head(t, m); if (m === 2) b.stroke([17, 12.8, 9, 11.4, 1.6, 13.8], [1, 1.4, 1], TAN[4]!); else b.stroke([11.6, 22, 10.2 + m * 0.8, 12, 9.4 + m * 0.2, 3 - m], [1, 1.5, 1], TAN[4]!); });
    clean(s);
  }, INK);
}
function hangs(p: Sheet, m: number): void {
  const pts = HANGS[m]!;
  piece(p, (s) => {
    const a = head(s, m);
    a.blob(pts, EAR[3]!);
    // Soft leather and short hair: folded at the root, it catches the light there and turns away from it below.
    model(s, a, (x, y) => (m === 0 ? 7 * dome(x, y, 53, 28, 14, 24) : m === 1 ? 7 * dome(x, y, 54, 21, 17, 22) : 6 * dome(x, y, 54, 24, 17, 16)) + noise(x * 1.3, y * 0.4, 5, 4) * 1.2, [-0.6, -0.8, 0.7], EAR, { base: -0.02, gain: 0.92 });
    clean(s);
  }, INK);
}

function body(p: Sheet, _f: number, look: Look): void {
  const m = mood(look);
  piece(p, (s) => {
    const a = head(s, m);
    a.blob([13, 90, 10, 72, 15, 56, 22, 45, 44, 44, 54, 54, 66, 66, 74, 90], TAN[2]!);
    // The hair along his neck stands up in one dark ridge out of the line of the back. (Spikes made a hedgehog of him.)
    const hackles = [38, 47, 44, 41.6, 52, 38.4, 60, 39.6, 67, 45, 72, 53, 75.4, 63, 76, 74, 70, 84, 58, 62, 46, 54];
    if (m === 2) a.blob(hackles, TAN[2]!);
    model(s, a, (x, y) => 20 * dome(x, y, 36, 76, 34, 40) + noise(x, y * 0.5, 7, 8) * 1.4, [-0.7, -0.6, 0.7], TAN, { base: -0.1, gain: 0.95 });
    if (m === 2) s.inside((t) => { const b = head(t, m); b.blob(hackles, TAN[0]!); for (const [x, y, d] of [[48, 42, 0], [55, 41, 1], [62, 43.4, 2], [67.6, 49, 3], [71.4, 57, 4]] as const) b.stroke([x, y, x + 0.6, y + 5 + d * 0.4, x - 1.4, y + 10 + d * 0.6], [0.4, 1.7, 0.3], TAN[1]!); });
    s.inside((t) => head(t, m).blob([16, 90, 15, 70, 20, 58, 30, 55, 38, 60, 41, 74, 40, 90], CREAM[3]!));
    s.inside((t) => { const b = head(t, m); for (let i = 0; i < 9; i++) { const x = 15 + hash(i, 1, 7) * 27, y = 60 + hash(i, 2, 7) * 14; b.stroke([x, y, x + 0.6, y + 3, x + (hash(i, 3, 7) - 0.5) * 3, y + 6], [0.4, 1.4, 0.2], CREAM[i % 3 === 0 ? 2 : i % 3 === 1 ? 4 : 3]!); } });
    clean(s);
  }, INK);
  // The collar and its tag.
  piece(p, (s) => {
    const a = head(s, m), r = RAMPS.collar;
    a.poly([16, 48, 49, 47, 52, 53, 42, 57.4, 30, 58.6, 20, 57, 14.4, 53], r[1]);
    a.poly([40, 48, 49, 47, 52, 53, 42, 57.4, 38, 58], r[0]); a.stroke([16, 53, 24, 55.6, 32, 56], [0.8, 1, 0.8], r[2]);
  }, INK);
  piece(p, (s) => { const a = head(s, m); a.ell(28, 61, 3.8, 3.8, '#e0b040'); a.ell(27.6, 60.6, 3, 3, '#f6d76a'); a.dot(26, 58.8, '#fffaea', 3, 2); }, INK);
}

function skull(p: Sheet, _f: number, look: Look): void {
  const m = mood(look), g = m === 2;
  stands(p, m);
  if (g) hangs(p, m);
  piece(p, (s) => {
    const a = head(s, m);
    // An untidy tuft on the crown.
    for (const q of m === 1 ? [[28.6, 12, 27, 7, 25.4, 4.6, 23.8, 4], [32, 12, 32, 5, 33.4, 2, 35.4, 1.2], [35.6, 12, 37, 7.4, 38.8, 5.8, 40.4, 5.8]] : [[28, 12, 26, 7.4, 23, 5.4, 21, 5.8], [32, 12, 32, 6, 33.6, 3, 35.8, 2.2], [36, 12, 38, 8, 40.4, 6.8, 42.4, 7.2]]) a.stroke(q, [6.4, 5, 3, 0.3], TAN[3]!);
    a.blob([13, 27, 14.6, 16, 22, 9.4, 32, 7.4, 42, 9.4, 49.6, 16, 51.6, 27, 50.4, 38, 45, 46, 37, 50, 27, 50.6, 18.6, 47, 13.6, 38], TAN[3]!);
    const h = (x: number, y: number): number => 17 * dome(x, y, 32, 28, 20.5, 24) + 8 * dome(x, y, 27, 41, 13.6, 11)
      + 2.4 * hill(x, y, 22, 18, 7, 5) + 2.4 * hill(x, y, 38, 18, 8, 5) - 2.2 * hill(x, y, 20.6, 25, 5, 5) - 2.2 * hill(x, y, 38, 25, 5.6, 5)
      + (g ? 2.4 * ridge(x, y, 16, 19, 27, 24, 2.6) + 2.4 * ridge(x, y, 44, 18.4, 30, 24, 2.8) : 0) + noise(x * 1.4, y * 0.7, 6, 12) * 0.8;
    const l = [-0.75, -0.8, 0.8] as const;
    model(s, a, h, l, TAN, { base: -0.04, gain: 0.98 });
    const cream = new Sheet(p.w, p.h), c = head(cream, m);
    c.blob([13.4, 42, 15.6, 35.6, 20.4, 31.4, 24.6, 27.6, 28.6, 25.6, 32.4, 27.6, 36.4, 31.6, 41, 36, 43, 42, 40, 48, 32, 51.6, 22, 51.6, 16, 48], CREAM[3]!);
    model(cream, c, h, l, CREAM.slice(1), { base: 0.1, gain: 0.95 });
    s.inside((t) => t.lay(cream));
    clean(s);
    // (Between the two brows the skin is smooth.)
    if (g) s.inside((t) => { const b = head(t, m); b.ell(25.8, 21, 3.6, 3, TAN[4]!); b.ell(30.6, 19.6, 4.2, 2.8, TAN[4]!); });
    // His cheek in the shade: one curve with two nicks in the fur, and a darker one along the jaw. A thin edge under it.
    s.inside((t) => {
      const b = head(t, m);
      b.poly([54, 18, 49, 20, 46.4, 24, 45, 28.4, 44.6, 32, 46, 33.2, 43.8, 36.4, 43, 38.6, 44.2, 40, 41.4, 44, 38, 50, 44, 51, 55, 40], TAN[1]!);
      b.blob([55, 27, 51, 29, 49, 34, 47.4, 39, 44.4, 44, 41, 49, 44, 53, 56, 44], TAN[0]!);
      b.stroke([19.6, 48.4, 26, 50.8, 33, 50.6, 39.6, 48.2], [0.5, 1.3, 1.3, 0.5], CREAM[0]!);
      for (const x of [22, 28.6, 37]) b.stroke([x, 10, x + (x - 31) * 0.05, 13, x + (x - 31) * 0.12, 16], [0.2, 1, 0.2], TAN[x > 30 ? 2 : 3]!);
    });
  }, INK);
  if (!g) hangs(p, m);
}

/** 0 calm, 1 alert, 2 a growl, 3 the same with the lip higher, 4 a blink. */
function face(p: Sheet, f: number): void {
  const g = f === 2 || f === 3, up = f === 1, a = head(p, g ? 2 : f === 1 ? 1 : 0), dark = '#4f332c';
  // Eyes: dark and round, wet, a warm brown at the bottom. When he has noticed something they go to the right.
  for (const [x0, y, rx, ry, s] of [[20.4, 25.6, 2.7, 3.7, -1], [37.8, 25.4, 3.2, 4, 1]] as const) {
    if (f === 4) { a.stroke([x0 - rx, y + 0.6, x0, y + 1.8, x0 + rx, y + 0.6], [0.6, 1, 0.6], INK); continue; }
    a.ell(x0, y, rx + 0.5, ry + 0.5, TAN[1]!);
    if (up) { a.ell(x0, y - 0.2, rx + 0.5, ry + 0.4, INK); a.ell(x0 - 0.1, y, rx, ry - 0.1, '#d8c8b0'); }
    // Listening, the whole eye goes over to where it will happen: a clean pale corner is left on the other side.
    const x = x0 + (up ? 1.1 : 0);
    a.ell(x, y, up ? rx - 0.5 : rx, ry, INK);
    a.ell(x + 0.2, y + ry * 0.45, rx * 0.62, ry * 0.36, '#5b3420');
    if (g) {
      // Lids half down, a little lower towards the nose: afraid, and staying.
      a.blob([x - 4.4, y - 3, x - 2, y - 5, x + 2, y - 5, x + 4.4, y - 3, x + 4, y + (s < 0 ? -0.4 : -1.8), x, y - 1.2, x - 4, y + (s < 0 ? -1.8 : -0.4)], TAN[s < 0 ? 3 : 2]!);
      a.stroke([x - 3.8, y + (s < 0 ? -1.8 : -0.2), x, y - 1.2, x + 3.8, y + (s < 0 ? -0.2 : -1.8)], [0.5, 0.9, 0.5], '#3a2a2a');
      a.stroke(s < 0 ? [x - 3.4, y - 4.6, x, y - 4.8, x + 3.6, y - 3] : [x - 3.6, y - 3, x, y - 4.8, x + 3.4, y - 4.8], [0.5, 1.6, 0.8], TAN[s < 0 ? 5 : 3]!);
      a.dot(x - 1.4, y - 0.4, '#fffaea', 3, 2); a.dot(x + rx * 0.3, y + ry * 0.5, '#c98a48', 2, 1);
    } else {
      if (up) a.dot(x + rx * 0.05, y - ry * 0.66, '#fffaea', 3, 3); else a.dot(x - rx * 0.62, y - ry * 0.66, '#fffaea', 3, 3);
      a.dot(x + rx * (up ? -0.3 : 0.3), y + ry * 0.4, '#c98a48', 2, 1);
      const [b, c] = up ? (s < 0 ? [-2.6, -4.8] : [-4.8, -2.6]) : [-2.4, -2.6];
      a.stroke([x0 - 2.4, y - ry + b, x0, y - ry - (up ? 4.6 : 3.6), x0 + 2.6, y - ry + c], [0.5, 1.6, 0.5], TAN[5]!);
    }
  }
  // Two folds across the nose, where the lip pulls at it.
  if (g) for (const y of [27.4, 29.4]) a.stroke([25, y + 0.8, 28, y, 32, y + 0.6], [0.4, 0.9, 0.4], CREAM[1]!);
  // Nose.
  a.blob([21.4, 33.4, 24, 31, 28, 30.6, 31.8, 31.2, 34, 33.6, 32.4, 36.8, 28.4, 38.8, 24, 37], '#2a1f26');
  a.stroke([23.8, 33, 26.4, 32, 29, 32.2], [0.6, 1.3, 0.5], '#7c6f78'); a.dot(24.4, 32.4, '#d8d0d8', 2, 1);
  a.ell(24.6, 35.8, 0.9, 0.7, '#120d14'); a.ell(31.4, 35.8, 0.9, 0.7, '#120d14');
  a.stroke([28, 38.4, 27.8, 42], [0.7, 0.7], dark);
  if (up) a.stroke([23.6, 42.3, 26, 42.7, 27.8, 42.6, 29.6, 42.7, 32, 42.1], [0.6, 0.9, 0.9, 0.9, 0.6], dark);
  else if (!g) {
    a.stroke([27.8, 42, 24, 44.6, 20, 43.4, 18, 41.4], [0.8, 1, 0.9, 0.4], dark);
    a.stroke([27.8, 42, 32, 44.8, 36.6, 43.4, 38.8, 40.8], [0.8, 1, 0.9, 0.4], dark);
    a.curve([24, 47.4, 28, 48.2, 32, 47.4], CREAM[2]!);
  } else {
    const u = f === 3 ? 1 : 0;
    // Shut on one side; on the side where the light is, the lip goes up and there are two teeth.
    a.stroke([27.8, 42.4, 23.6, 44, 19.4, 44], [0.8, 0.9, 0.4], dark);
    a.blob([27.8, 42, 31, 41 - u, 35, 39.6 - u, 39, 39.4 - u, 40.4, 41.6, 37.6, 44.2, 32, 44.8, 28, 44], '#3a1720');
    a.poly([30, 41.2 - u, 32, 40.8 - u, 31.2, 43.6 - u * 0.4], '#fffaea'); a.poly([34.6, 40 - u, 37.6, 39.8 - u, 36.4, 45 - u * 0.4], '#fffaea');
    a.stroke([27.8, 41.6, 31, 40.4 - u, 35, 38.9 - u, 39, 38.8 - u, 41, 41.2], [0.7, 1.2, 1.4, 1.2, 0.5], CREAM[3]!);
    a.stroke([28.4, 45, 32, 45.8, 37, 45, 39.6, 43], [0.5, 1.1, 1.1, 0.4], CREAM[2]!);
  }
  // Whisker spots.
  for (const [x, y] of [[19.6, 38.6], [21.6, 40], [35.6, 38.8], [33.8, 40]] as const) if (!g || x < 30) a.dot(x, y, CREAM[0]!);
}

/** Only the line of light: pixels of the dog that face right and up with nothing behind them. */
function rim(p: Sheet, _f: number, look: Look): void {
  const s = new Sheet(p.w, p.h);
  body(s, 0, look); skull(s, 0, look);
  const c = head(s, mood(look));
  for (let y = 1; y < p.h; y++) for (let x = 60; x < p.w - 2; x++) {
    if (!s.get(x, y) || (s.get(x + 1, y) && s.get(x, y - 1) && s.get(x + 1, y - 1))) continue;
    // One pixel, on what faces right: not the crown, not his left side.
    const [u, w] = c.back(x, y);
    if (u > 45 && w > 12 && (!s.get(x + 1, y) || w > 27)) p.px(x, y, w < 30 && u < 60 ? '#f4e8ff' : '#c77dff');
  }
}

const shiver = (e: Env): number => (mood(e.look) === 2 && !e.calm && e.since('mood') > 0.25 ? Math.floor(e.t * 10) % 2 : 0);
const breath = (e: Env): number => (mood(e.look) === 1 ? 0 : 1) * stage((e.loop / (mood(e.look) === 2 ? 1.6 : 2.8)) % 1, 0.5);
export const SHOTS: readonly Shot[] = [{
  id: 'a5_growl', size: [W, H], ground: '#a4ccd4',
  layers: [
    {
      name: 'morning', by: ['violet'], push: [2, 0],
      paint: (p, _f, k) => {
        // The bright day behind him, out of focus: sky, far hills, the lake, the green of the bank.
        const v = k.violet === true, c = (h: string): string => (v ? mix(h, '#6a5a9c', 0.32) : h);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const hill_ = 62 + Math.sin(x * 0.03 + 1) * 8 - x * 0.05 + (noise(x, 1, 20, 6) - 0.5) * 6;
          if (y < hill_) p.px(x, y, along(['#a4ccd4', '#bedbd6', '#dbe9d8', '#f6f0d4'].map(c), 0.1 + (y / 70) * 0.8, x, y, 0.2));
          else if (y < 82) p.px(x, y, along(['#7fa89c', '#a3bbae'].map(c), (y - hill_) / 22, x, y, 0.6));
          else if (y < 112) p.px(x, y, along(['#b8e0dc', '#96cdd5', '#75b8cd', '#5d9fc0'].map(c), (y - 82) / 30 + (noise(x * 0.4, y * 2, 9, 5) - 0.5) * 0.4, x, y, 0.5));
          else p.px(x, y, along(['#8db45c', '#5f9a4a', '#37694a'].map(c), (y - 112) / 30 + (noise(x, y, 14, 8) - 0.5) * 0.5, x, y, 0.5));
        }
        for (let i = 0; i < 9; i++) p.ell(hash(i, 1, 4) * W, 84 + hash(i, 2, 4) * 22, 5 + hash(i, 3, 4) * 6, 1.4, c('#f2fbf6'));
      },
    },
    { name: 'body', paint: body, by: ['mood'], push: [-1, 0], move: (e) => [0, breath(e)] },
    { name: 'head', paint: skull, by: ['mood'], push: [-2, 0], move: (e) => [shiver(e), -breath(e)] },
    {
      name: 'face', paint: face, frames: 5, by: [], push: [-2, 0], move: (e) => [shiver(e), -breath(e)],
      frame: (e) => { const m = mood(e.look); if (m === 2) return e.calm ? 2 : 2 + (stage((e.loop * 1.3) % 1, 0.55)); return m === 0 && e.loop % 3.7 > 3.55 ? 4 : m; },
    },
    {
      name: 'rim', paint: rim, by: ['mood'], push: [-2, 0], move: (e) => [shiver(e), -breath(e)], show: (e) => e.look.violet === true, soft: 2,
      mask: (e) => { const y = 6 + between(e.since('violet') > 1e5 ? 9 : e.since('violet'), 0, 1.6) * 150; return (r) => (r < y ? [0, 160] : null); },
    },
    {
      name: 'grass', by: ['violet'], push: [-7, 0], frames: 2, fps: 1.5,
      paint: (p, f, k) => {
        const r = ['#1f4236', '#2a5a40', '#37694a', '#5f9a4a'].map((c) => (k.violet === true ? mix(c, '#3b2160', 0.35) : c));
        p.grass(-4, W + 8, H + 2, 24, r, 14, 2 + f * 1.4);
        p.grass(-4, 40, H + 2, 52, r, 15, 5 + f * 2); p.grass(152, 34, H + 2, 58, r, 16, -3 + f * 2);
      },
    },
  ],
  states: { calm: {}, alert: { mood: 'alert' }, growl: { mood: 'growl', violet: true } },
}];
