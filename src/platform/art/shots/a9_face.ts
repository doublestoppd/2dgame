// A9, his face, for the first time: the helm, and under it a man looking into clean water. `state` 'water' is lit from
// below by the lake; 'after' is violet from the side. `down` true: he looks at his own hand and the lids sink.

import type { Look } from '../../../game/cinema/types';
import { clean, dome, hill, model, pen, piece, ridge, type Pen } from './d_tools';
import { along, noise, Sheet, type Ramp } from './kit';
import { between, stage, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const K = 2.12, TURN = -0.13;
/** The head of the model sheet, with the length his face has below the nose: everything under NOSE is drawn out. */
const NOSE = 40.6, LONG = 1.3, OY = 51 + Y;
const down = (v: number): number => (v > NOSE ? NOSE + (v - NOSE) * LONG : v);
const long = (q: readonly number[]): number[] => q.map((v, i) => (i % 2 ? down(v) : v));
const head = (p: Sheet, flip = false): Pen => {
  const a = pen(p, 80 + X, OY, K, TURN, 32, 32, flip);
  return {
    k: a.k, to: (x, y) => a.to(x, down(y)), back: (x, y) => { const [u, v] = a.back(x, y); return [u, v > NOSE ? NOSE + (v - NOSE) / LONG : v]; },
    blob: (q, c) => a.blob(long(q), c), poly: (q, c) => a.poly(long(q), c), stroke: (q, w, c) => a.stroke(long(q), w, c), curve: (q, c) => a.curve(long(q), c),
    ell: (x, y, rx, ry, c) => a.ell(x, down(y), rx, ry, c), dot: (x, y, c, w, h) => a.dot(x, down(y), c, w, h),
  };
};
const after = (k: Look): boolean => k.state === 'after';
/** Seconds since he lowered his eyes to his own hand: on the cue `down`, or by himself after a second. Below 0: not yet. */
const lowered = (e: Env): number => (e.look.down === true ? e.since('down') : after(e.look) && e.look.down !== false ? e.t - 1.1 : -1);

/** Violet where the light does not reach, gold where the lake throws it up. */
const SKIN: Ramp = ['#2a2040', '#453559', '#69567c', '#927d96', '#c4ad97', '#efdca4'];
const SKIN_V: Ramp = ['#1b1230', '#2a1c44', '#412d64', '#62468e', '#9468cc', '#d6a2ff'];
const HELM: Ramp = ['#140e20', '#1f162e', '#302340', '#4c3850', '#7c6350', '#b89c62'];
const HELM_V: Ramp = ['#0e0918', '#181026', '#281a40', '#40286a', '#6c42a4', '#b06af0'];
const GOLD: Ramp = ['#4a3420', '#7a5a2a', '#a8842f', '#e0c070', '#f8e6a0'];
const GOLD_V: Ramp = ['#2a1a34', '#4a3050', '#7a5a68', '#b890a0', '#f0c8ff'];
/** Water throws its light up, the breach from his left. */
const lamp = (k: Look): readonly [number, number, number] => (after(k) ? [1, -0.18, 0.5] : [-0.42, 0.62, 0.72]);

/** The same bones as the face without the crown. */
function face(x: number, y: number): number {
  const m = 32 + Math.abs(x - 32);
  return 15 * dome(x, y, 32, 32.5, 13, 22)
    + 1.9 * ridge(m, y, 34, 30.2, 39.5, 30.8, 2.6) - 2.6 * hill(m, y, 37.6, 34, 4.6, 3.4)
    + 2.0 * hill(m, y, 39.6, 38.6, 4.4, 3.4) - 1.5 * hill(m, y, 38.8, 44.8, 4, 5.4)
    + 3.4 * ridge(x, y, 32, 31, 32, 40, 2.7) + 1.2 * hill(x, y, 32, 40.4, 3.2, 2.4)
    + 0.5 * hill(x, y, 32, 45.4, 6, 3.4) + 1.1 * hill(x, y, 32, 50.2, 4.6, 3.2);
}

function body(p: Sheet, _f: number, look: Look): void {
  const v = after(look), r = v ? HELM_V : HELM, sk = v ? SKIN_V : SKIN;
  piece(p, (s) => {
    const b = pen(s, 80 + X, 56 + Y, K, -0.05, 32, 32);
    b.blob([-14, 92, -14, 68, -4, 58, 10, 53, 20, 47, 44, 47, 56, 55, 70, 62, 78, 73, 80, 92], r[1]!);
    s.map((x, y, c) => (noise(x * 1.2, y * 0.25, 6, 3) > 0.62 ? r[0]! : noise(x * 1.2 + 9, y * 0.25, 7, 8) > 0.72 ? r[2]! : c));
  }, '#0d0914');
  // The neck, mostly shadow under the chin, and the collar.
  piece(p, (s) => {
    const n = pen(s, 80 + X, 56 + Y, K, TURN * 0.6, 32, 32);
    n.blob([24, 44, 40, 44, 40, 54, 44, 61, 32, 67, 20, 61, 24, 54], sk[1]!);
    n.blob([v ? 36 : 35, 46, 41, 46, 41, 56, 44, 61, 38, 64, v ? 37 : 36, 58], sk[v ? 2 : 0]!);
    if (!v) n.blob([20, 60.4, 24.6, 53, 29, 55, 33, 60, 32, 66], sk[3]!);
    n.blob([15, 60, 24, 60, 32, 66, 40, 60, 49, 60, 48, 80, 17, 80], r[1]!);
    n.stroke([18, 60.6, 25, 61, 32, 66.4, 39, 61, 46, 60.6], [1, 1.5, 1.2, 1.5, 1], r[2]!);
  }, '#0d0914');
  for (const side of [0, 1]) piece(p, (s) => {
    const b = pen(s, 80 + X, 56 + Y, K, -0.05, 32, 32, side === 1);
    b.blob([-16, 67, -11, 56.5, 0, 51, 13, 50.5, 20.5, 55, 19, 63, 8, 67, -6, 71], r[2]!);
    // (The pen is turned over for the right shoulder, and so is its light.)
    const l = lamp(look);
    model(s, b, (x, y) => 9 * dome(x, y, 3, 63, 21, 15) + 1.8 * ridge(x, y, -14, 63, 18, 57, 2.2), [side ? -l[0] : l[0], v ? -0.5 : 0.8, 0.7], r, { base: v && !side ? -0.3 : -0.2, gain: 0.95 });
    clean(s);
  }, '#0d0914');
}

/** The part of the face the helm leaves open. */
const OPENING = [23.2, 28, 27, 25.4, 32, 23.8, 37, 25.4, 40.8, 28, 41.6, 36, 41, 44, 40.2, 50, 41.4, 57, 22.6, 57, 23.8, 50, 23, 44, 22.4, 36];

/** The bare skin, in a few large planes. */
function flesh(look: Look): Sheet {
  const v = after(look), sk = v ? SKIN_V : SKIN, f = new Sheet(W, H), b = head(f);
  b.blob([21.6, 22, 26, 17, 38, 17, 42.4, 22, 43, 31, 42, 39, 39.6, 46.5, 35.8, 51.8, 32, 53, 28.2, 51.8, 24.4, 46.5, 22, 39, 21, 31], sk[3]!);
  if (v) {
    // The helm's shadow lies on the brow, and the far cheek turns away.
    model(f, b, face, lamp(look), sk, { base: -0.06, gain: 0.98, shade: (u, w) => (w < 31 ? (w - 31) * 0.03 : 0) - Math.max(0, 30 - u) * 0.012 });
    clean(f, 3);
  } else {
    // The lake is the lamp. Four flat planes, placed by hand: what looks up is dark, what looks down is gold.
    f.inside((t) => {
      const q = head(t);
      q.blob([20, 15, 44, 15, 44, 28.4, 38, 30, 32, 29.4, 26, 30, 20, 28.4], SKIN[2]!);
      q.blob([38.4, 28, 46, 28, 46, 50, 34, 56, 34.6, 51.4, 37.4, 47, 38.4, 42, 37.6, 38], SKIN[2]!);
      // One cheek and the jaw under it, in one sweep to the chin.
      q.blob([20, 40.2, 23.6, 40.4, 27.4, 41.8, 27.8, 44.4, 27.4, 46.8, 29.2, 49, 33, 49.8, 35, 51, 33.6, 56, 20, 56], SKIN[4]!);
      q.blob([21, 45.6, 24.4, 46.6, 26.6, 49.4, 30, 51.2, 33, 51.4, 33, 57, 21, 57], SKIN[5]!);
      // The nose: a straight side in shadow, its underside lit.
      q.poly([32.6, 30, 34.2, 30.6, 34.9, 38.6, 34.6, 40.8, 32.6, 41.2], SKIN[2]!);
      q.poly([30.6, 31, 32.4, 30.6, 32.6, 38.4, 32.4, 40.6, 30, 40.6, 29.8, 39.4], SKIN[4]!);
      q.poly([30.6, 39.6, 33.4, 39.6, 32.8, 41.3, 31, 41.3], SKIN[5]!);
    });
  }
  f.outline('#0d0914');
  return f;
}
function mouthAndNose(c: Pen, look: Look): void {
  const v = after(look), sk = v ? SKIN_V : SKIN;
  if (v) {
    c.stroke([30, 41.4, 31, 42.2, 33, 42.2, 34.1, 41.2], [0.4, 0.8, 0.8, 0.4], sk[1]!);
    c.dot(30.6, 40.8, sk[0]!, 2); c.dot(33, 40.8, sk[0]!, 2);
    c.curve([29.2, 46.7, 32.2, 46.3, 35, 46.6, 36.6, 47.2], '#0d0914');
    c.stroke([31, 48.3, 33, 48.5, 35, 48.1], [0.4, 0.9, 0.4], sk[1]!);
    return;
  }
  c.dot(30, 40.8, sk[1]!, 2); c.dot(33, 40.8, sk[1]!, 2); c.dot(29.2, 40, sk[2]!, 1, 2);
  // One level line, hardly open, and one shadow under the lip. The mouth has nothing to say.
  c.curve([29, 46.2, 32, 45.8, 34, 46, 35, 46.4], '#1c142c'); c.curve([30.8, 46.4, 33.2, 46.4], '#1c142c');
  c.stroke([30.6, 48, 32, 48.2, 33.8, 48], [0.3, 0.8, 0.3], sk[2]!);
}

function skull(p: Sheet, _f: number, look: Look): void {
  const v = after(look), r = v ? HELM_V : HELM, g = v ? GOLD_V : GOLD;
  p.lay(flesh(look));
  const c = head(p);
  mouthAndNose(c, look);

  // The helm: one smooth bell with the face cut out of it, a ridge to each cheek.
  piece(p, (s) => {
    const h = head(s);
    h.blob([16.6, 26, 18, 16, 24, 8.6, 32, 5.6, 40, 8.6, 46, 16, 47.4, 26, 47.4, 40, 44.6, 51, 41, 56, 32, 50, 23, 56, 19.4, 51, 16.6, 40], r[2]!);
    model(s, h, (x, y) => 15 * dome(x, y, 32, 33, 16.4, 28) + 1.6 * ridge(x, y, 32, 6, 32, 22, 2.4), v ? lamp(look) : [-0.5, 0.5, 0.75], r, { base: v ? -0.12 : -0.2, gain: 0.96, shade: (_u, w) => (v ? 0 : (w - 32) * 0.012) });
    clean(s);
    const hole = new Sheet(p.w, p.h);
    head(hole).blob(OPENING, '#000000');
    for (let i = 0; i < s.d.length; i++) if (hole.d[i]) s.d[i] = null;
    // The thickness of the plate, where the light from the water catches it.
    const src = s.d.slice();
    const bare = (x: number, y: number): boolean => hole.get(x, y) != null;
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (src[y * s.w + x] && (bare(x + 1, y) || bare(x - 1, y)) && h.back(x, y)[1] > 31) s.px(x, y, v ? (bare(x - 1, y) ? r[4]! : r[1]!) : bare(x + 1, y) ? r[4]! : r[3]!);
  }, '#0d0914');
  // Horns, cut by the frame.
  for (const side of [false, true]) piece(p, (s) => {
    const h = head(s, side);
    h.blob([21, 17.6, 14, 17.4, 7.4, 12.6, 3.6, 4, 3, -4, 6.4, 3, 10.4, 7.6, 15, 9.8, 22.6, 10.6], '#1f1a24');
    h.stroke([19, 12.2, 13, 11.2, 8, 7, 5.4, 1.6], [0.6, 1.4, 1, 0.3], side && v ? '#9468cc' : '#4a4452');
    h.stroke([18, 15.8, 13, 15.2, 8.4, 11.6], [0.3, 1.2, 0.3], !side && !v ? '#6d6769' : '#2c2632');
    for (const q of [[17.4, 10.6, 16.8, 13.4, 17.6, 16.6], [13.2, 9.6, 11.8, 12.4, 12.4, 15.6], [9.6, 7.4, 7.8, 9.4, 7.8, 12]]) h.curve(q, '#120e16');
  }, '#0d0914');
  // The gold band and its point.
  piece(p, (s) => {
    const h = head(s);
    h.poly([17, 22.4, 24, 20.4, 29.4, 19.2, 32, 10.6, 34.6, 19.2, 40, 20.4, 47, 22.4, 47, 26.6, 40, 24.6, 34.4, 23.4, 32, 25.8, 29.6, 23.4, 24, 24.6, 17, 26.6], g[2]!);
    model(s, h, (x, y) => 12 * dome(x, y, 32, 24, 18, 26) + 1.4 * ridge(x, y, 32, 11, 32, 25, 2) + 0.8 * ridge(x, y, 17, 24.4, 32, 21.4, 2) + 0.8 * ridge(x, y, 47, 24.4, 32, 21.4, 2), lamp(look), g, { base: -0.02, gain: 0.95 });
    clean(s);
    h.blob([32, 19.4, 33.1, 21.4, 32, 23.4, 30.9, 21.4], '#65b7bc'); h.dot(31.6, 20.8, '#e3ffff');
  }, '#0d0914');
  // Behind him the breach is still open: a thread of violet down the far side.
  if (!v) for (let y = 0; y < p.h; y++) for (let x = p.w - 2; x > 0; x--) if (p.get(x, y)) { const [u, w] = c.back(x, y); if (u > 38 && w < 52 && w > 4) { p.px(x, y, '#8b4fc9'); if (w > 10 && w < 40) p.px(x - 1, y, '#6a4096'); } break; }
}

/** 0 open, 1 half shut, 2 shut, 3 looking down, 4 looking down with heavy lids. */
function eyes(p: Sheet, f: number, look: Look): void {
  const v = after(look), sk = v ? SKIN_V : SKIN, c = head(p), dark = v ? '#120b20' : '#1f1730';
  for (const m of [0, 1]) {
    const at = (q: number[]): number[] => q.map((n, i) => (i % 2 || !m ? n : 64 - n));
    const near = v ? m === 1 : m === 0, lid = sk[near ? 3 : 2]!, deep = sk[near ? 2 : 1]!;
    if (f !== 2) c.blob(at([22.9, 34.4, 25, 31.6, 28.6, 31.8, 30.4, 34.8, 28.4, 38, 24.6, 38]), deep);
    const low = 37.7, top = (v ? [33.7, 35.2, 0, 35.2, 36] : [34.7, 36.1, 0, 34.8, 35.5])[f]!;
    if (f === 2) {
      // Shut: one clean line, and the lid above it.
      c.blob(at([23.2, 35, 25, 32.8, 28.4, 32.8, 30, 35, 28.8, 37.4, 26.6, 37.9, 24.4, 37.2]), lid);
      c.stroke(at([23.6, 36.6, 25.2, 37.6, 26.8, 37.9, 28.4, 37.6, 29.8, 36.4]), [0.3, 0.8, 0.9, 0.8, 0.3], dark);
      if (!v) c.curve(at([25, 39, 26.8, 39.4, 28.4, 39]), sk[4]!);
    } else {
      c.blob(at([23.3, 35.9, 25.2, top, 28.2, top, 30, 36.2, 28.2, low, 25.2, low]), v ? (near ? '#e6cfff' : '#4d3e68') : near ? '#e6d8cc' : '#a898b0');
      // The eyes go down to the water, and both to one point.
      const x = (m ? 37.2 : 26.4) - (f >= 3 ? 0.4 : v ? 0 : 0.5), y = f >= 3 ? 37.5 : v ? 35.4 : 36.8;
      const lay = new Sheet(p.w, p.h), q = head(lay);
      q.ell(x, y, 2, 2.1, v && !near ? '#2c5562' : near ? '#65b7bc' : '#549aa4'); q.ell(x, y + 0.1, 1.15, 1.35, '#1a1521');
      const eye = new Sheet(p.w, p.h); head(eye).blob(at([23.3, 35.9, 25.2, top, 28.2, top, 30, 36.2, 28.2, low, 25.2, low]), '#000000');
      for (let i = 0; i < lay.d.length; i++) if (lay.d[i] && eye.d[i]) p.d[i] = lay.d[i]!;
      if (f === 0 || f >= 3) c.dot(x - 1.2, f === 0 ? (v ? y - 1.3 : y - 0.9) : y - 0.9, near || !v ? '#ffffff' : '#8fb4c0', 2, f === 0 ? 2 : 1);
      c.blob(at([23, 35.4, 25, 32.6, 28.4, 32.4, 30.4, 35.6, 28.6, top + 0.2, 26.6, top - 0.2, 24.6, top + 0.3]), lid);
      c.stroke(at([22.9, 36.2, 24.6, top + 0.3, 26.6, top - 0.2, 28.6, top + 0.2, 30.2, 36]), [0.4, 1, 1.1, 1, 0.4], dark);
      c.curve(at([24.2, low + 0.7, 26.8, low + 1.1, 29.2, low + 0.4]), v ? sk[near ? 4 : 1]! : sk[4]!);
      // Wet: the light stands along the lower lid.
      if (!v) { c.curve(at([24.6, low - 0.2, 26.6, low + 0.2, 28.6, low - 0.2]), near ? '#ffffff' : '#e3f4f0'); }
    }
    // Brows that rise in the middle.
    const b = !v && (f === 1 || f === 2) ? 0.5 : 0;
    c.stroke(at([23, 32.6 + b, 25, 31.3 + b, 27.4, 29.9 + b, 29.6, (v ? 28 : 28.5) + b]), [0.4, 1.1, 1.4, 0.7], v && !m ? '#0d0914' : '#1a1521');
  }
}

/** Two thin ripples of light, thrown up by the water, that climb from the chin to under the eyes: on the skin only. */
const RISES = 10;
function bands(p: Sheet, f: number): void {
  const s = flesh({}), c = head(s), gap = 7.6;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const i = SKIN.indexOf(s.get(x, y) ?? '');
    if (i < 1) continue;
    const [u, w] = c.back(x + 0.5, y + 0.5);
    if (u < 22.8 || u > 40 || w < 39.4 || w > 52.4) continue;
    // Never over the nose or the mouth.
    if (Math.abs(u - 32) < 4.8 && w < 49.2) continue;
    const bow = ((u - 31) / 9) ** 2 * 3.4 + Math.sin(u * 0.62 + f * Math.PI * 2 / RISES) * 0.55;
    const v = w + bow + (f / RISES) * gap, at = ((v % gap) + gap) % gap;
    if (at < 0.95 && Math.sin(u * 0.9 + Math.floor(v / gap) * 2.4 + f * 0.63) > -0.55) p.px(x, y, ['', '', '#8b8296', '#b3b3a2', '#f0dfae', '#fff6d2'][i]!);
  }
  clean(p, 1);
}

const breath = (e: Env, lag = 0): number => stage((e.loop / 4.4 + lag) % 1, 0.42);
/** The whole head goes down with his eyes, by three pixels. */
const nod = (e: Env): number => -breath(e, 0.93) + (lowered(e) >= 0 ? Math.round(3 * between(lowered(e), 0.05, 0.7)) : after(e.look) ? 0 : 2);
export const SHOTS: readonly Shot[] = [{
  id: 'a9_face', size: [W, H], ground: '#0d0a14',
  layers: [
    {
      name: 'back', push: [2, 0],
      paint: (p, _f, k) => {
        const r = after(k) ? ['#120c1e', '#1a1230', '#2a1a48', '#432868', '#6c42a4', '#9f62dc'] : ['#1a1634', '#1f1a3c', '#271d48', '#35245a', '#4b2a78', '#6c42a4'];
        // The breach, far behind his shoulder.
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, along(r, 1.02 - Math.hypot((x - W - 4) / 150, (y - 44) / 130), x, y, 0.4));
      },
    },
    { name: 'body', paint: body, push: [-2, 0], move: (e) => [0, -breath(e)] },
    { name: 'head', paint: skull, push: [-3, 0], move: (e) => [0, nod(e)] },
    { name: 'bands', paint: bands, frames: RISES, fps: 3, by: [], show: (e) => !after(e.look), push: [-3, 0], move: (e) => [0, nod(e)] },
    {
      name: 'eyes', paint: eyes, frames: 5, push: [-3, 0], move: (e) => [0, nod(e)],
      frame: (e) => {
        // One blink, slow, when he has looked for three seconds.
        const b = e.t - Number(e.look.blink ?? 3);
        const lid = b > 0 && b < 0.12 ? 1 : b >= 0.12 && b < 0.38 ? 2 : b >= 0.38 && b < 0.56 ? 1 : 0;
        const s = lowered(e);
        if (s >= 0) { return s < 0.12 ? 1 : s < 1 ? 3 : 4; }
        return lid;
      },
    },
  ],
  states: { water: { state: 'water' }, blink: { state: 'water', blink: -0.2 }, after: { state: 'after' }, after_down: { state: 'after', down: true } },
}];
