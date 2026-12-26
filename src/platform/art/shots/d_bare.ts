// D3, bare: Vaelkor without the crown, close. Settings: `gaze` 'us' lifts his eyes from the floor to us.

import { mix, noise, RAMPS, Sheet, type Ramp } from './kit';
import { clean, dome, model, pen, piece, ridge, type Pen } from './d_tools';
import { between, stage, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
const K = 2.12, TURN = -0.13;
const head = (p: Sheet): Pen => pen(p, 80 + X, 56 + Y, K, TURN, 32, 32);
const SKIN: Ramp = ['#2b2140', '#40325a', '#5a4a78', '#7a689c', '#9a86c0', '#c0b1cc'];
const HAIR: Ramp = ['#0e0b14', '#1a1521', '#2a2333', '#453d52'];

function body(p: Sheet): void {
  head(p);
  piece(p, (s) => {
    // Shoulders and collar: he has slumped, one plate hangs lower than the other.
    const b = pen(s, 80 + X, 56 + Y, K, -0.05, 32, 32);
    b.blob([-14, 90, -13, 70, -4, 59, 10, 54.5, 22, 52, 32, 54, 43, 52, 56, 56, 70, 63, 78, 74, 80, 92], RAMPS.cape[1]);
    s.map((x, y, c) => (noise(x * 1.2, y * 0.25, 6, 3) > 0.62 ? RAMPS.cape[0] : noise(x * 1.2 + 9, y * 0.25, 7, 8) > 0.72 ? RAMPS.cape[2] : c));
  }, '#0f0b16');
  for (const side of [0, 1]) piece(p, (s) => {
    const b = pen(s, 80 + X, 56 + Y, K, -0.05, 32, 32, side === 1);
    const drop = side ? 3.5 : 0;
    b.blob([-16, 66 + drop, -11, 56.5 + drop, 0, 51.5 + drop, 13, 51 + drop, 20.5, 55 + drop, 19, 62 + drop, 8, 66 + drop, -6, 70 + drop], RAMPS.armour[1]);
    model(s, b, (x, y) => 9 * dome(x, y, 3, 63 + drop, 21, 15) + 1.6 * ridge(x, y, -14, 63 + drop, 18, 57 + drop, 2.2), side ? [0.6, -0.9, 0.8] : [-0.7, -1, 0.75], ['#1d1528', '#2f2440', '#4c365f', '#5c4272', '#74538e', '#ac94af'], { base: -0.12, gain: side ? 0.75 : 1.02 });
    clean(s);
    b.curve([-13, 60.5 + drop, 0, 55.5 + drop, 12, 54.8 + drop, 19, 57.4 + drop], side ? '#4c365f' : '#8d74a4');
    // Rivets.
    for (const [x, y] of [[-8, 61.5], [1, 58.4], [10, 57.5]] as const) b.dot(x, y + drop, side ? '#2f2440' : '#ac94af');
  }, '#0f0b16');
  // Neck, with its two cords, and the open collar under it.
  piece(p, (s) => {

    const n = pen(s, 80 + X, 56 + Y, K, TURN * 0.6, 32, 32);
    n.blob([24.8, 44, 39, 44, 39.5, 54, 43, 60, 32, 66, 21, 60, 24.6, 54], SKIN[1]!);
    n.stroke([27, 50, 28.4, 56, 31, 61], [0.6, 1.5, 0.6], SKIN[2]!);
    n.stroke([38.2, 52, 36.4, 57, 33, 61], [0.4, 1, 0.4], SKIN[2]!);
    n.blob([25, 43, 39, 43, 39.4, 51.5, 32, 55.4, 24.8, 51.5], SKIN[0]!);
    n.blob([18, 58.6, 25, 58, 32, 65.4, 39.6, 58, 46, 58.6, 45, 76, 20, 76], '#2a1d38');
    n.ell(32, 69.4, 4.2, 4.2, '#0f0b16'); n.ell(32, 69.4, 3.4, 3.4, '#74538e'); n.ell(32.3, 69.8, 2.7, 2.7, '#2c4a54'); n.blob([30.2, 68.6, 31.4, 67.4, 32.6, 67.6, 31.6, 68.6, 30.8, 69.8], '#65b7bc');
    n.stroke([22, 64, 27, 67.4], [0.8, 0.8], '#615166'); n.stroke([42, 64, 37, 67.4], [0.8, 0.8], '#4c365f');
    n.stroke([20, 58.6, 26, 59.2, 32, 65.4], [1, 1.4, 1], '#615166');
    n.stroke([32, 65.4, 38.6, 59.2, 45, 58.6], [1, 1.3, 1], '#3a2848');
  }, '#0f0b16');
}

function skull(p: Sheet): void {
  const s = new Sheet(p.w, p.h), a = head(s);
  // Ears, small and close.
  a.blob([19.2, 33, 21.5, 31.6, 22.5, 36, 22, 40, 20.2, 39], SKIN[3]!);
  a.blob([44.8, 33, 42.5, 31.6, 41.5, 36, 42, 40, 43.8, 39], SKIN[1]!);
  const f = new Sheet(p.w, p.h), b = head(f);
  b.blob([21.6, 22, 26, 17, 38, 17, 42.4, 22, 43, 31, 42, 39, 39.4, 46.5, 35.6, 51.8, 32, 53, 28.4, 51.8, 24.6, 46.5, 22, 39, 21, 31], SKIN[3]!);
  // Planes, put down one by one: the light comes from the left, and half of him stays out of it.
  f.inside((q) => {
    const d = head(q);
    // Cheek, cheekbone, forehead: each follows the bone under it.
    d.blob([20, 35, 24, 37.4, 28, 39.4, 28.6, 42.6, 27.4, 46, 28.6, 49.6, 31, 53, 27, 51.6, 23.4, 46, 21, 40], SKIN[4]!);
    d.blob([21.8, 37.6, 24.4, 38.2, 27.6, 39.6, 26.8, 41, 24.4, 41.2, 22.4, 40], SKIN[5]!);
    d.blob([20.6, 33, 21, 24, 24, 18, 30, 18, 33, 21, 32.4, 25, 30.4, 28, 26.4, 29.4, 23, 31.6], SKIN[4]!);
    // The far side. Its edge turns with the form: in at the brow and the eye, out over the cheek, round the lip, in under it, out on the chin.
    d.blob([36.4, 18, 46, 20, 47, 38, 42, 52, 34.4, 55, 34.2, 52.4, 35, 50.8, 33.4, 48.8, 35.4, 47, 36, 45, 35.2, 43, 36.4, 40.6, 34.6, 38, 33.4, 34, 34.4, 30, 36, 26], SKIN[1]!);
    d.blob([36.2, 20, 39, 20, 39.4, 25, 37, 28.4, 35, 29, 35.6, 25], SKIN[2]!);
    d.blob([37, 38.6, 39.4, 37.4, 41.6, 38, 40.6, 41, 38.4, 42.2, 37, 40.8], SKIN[2]!);
    // Hollow of the near cheek, chin.
    d.blob([25.4, 43, 27, 42.4, 27.6, 46, 28.4, 49, 26.6, 48], SKIN[3]!);
    d.blob([29.4, 50.4, 31.6, 49.9, 33.4, 51, 31.8, 52.4, 29.8, 51.9], SKIN[4]!);
    // The nose: a narrow light that widens to a round tip, its dark side, and nothing at all between the brows.
    d.blob([33, 33, 34.4, 34.6, 35.2, 38, 36, 40.2, 34.8, 41.8, 33, 41.6, 32.6, 37], SKIN[0]!);
    d.blob([31.4, 33.4, 32.4, 32.4, 33, 34, 33.3, 37.4, 33.9, 39.4, 33.2, 41.2, 31.2, 41.7, 29.6, 41, 29.7, 39.4, 31, 37.6], SKIN[4]!);
    d.blob([31.7, 34.4, 32.5, 34.4, 32.8, 37.6, 33, 39.4, 31.8, 40.5, 30.7, 39.8, 31.5, 37.6], SKIN[5]!);
  });
  clean(f, 3);
  f.rim('#5a4a78', 1, 0, 1, (x, y) => b.back(x, y)[1] < 33 || b.back(x, y)[1] > 45);
  // The faint light of the mark on his own brow.
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    const [u, v] = b.back(x + 0.5, y + 0.5);
    if (f.get(x, y) && Math.hypot((u - 32) / 5, (v - 26.6) / 5.5) < 1 && v < 31) f.px(x, y, mix(f.get(x, y)!, '#65b7bc', Math.hypot((u - 32) / 3, (v - 26.6) / 3.6) < 1 ? 0.2 : 0.1));
  }
  s.lay(f);
  s.outline('#0f0b16');
  // Hair: cropped, pressed flat where the band sat, grey at the temples.
  piece(s, (q) => {
    const h = head(q);
    h.blob([20.2, 34.5, 19.2, 28, 19.8, 21, 23, 14.8, 28, 11.8, 33, 11, 38.4, 12, 42.6, 15.4, 44.8, 21, 45, 28, 43.8, 34.5, 42.4, 30, 41.6, 24.4, 39.6, 20.8, 24.6, 20.8, 22.6, 24.4, 22, 30], HAIR[1]!);
    // It grows forward from the crown of the head: six clumps of six widths, and a clean edge.
    for (const [u, w, l, k] of [[24.2, 4.6, 24.6, -0.6], [28, 5.6, 22.8, -0.8], [32.6, 6.4, 23.6, 0.6], [36.4, 4, 22.2, 0.8], [39.4, 4.4, 24.2, 0.9], [41.4, 3, 26, 0.6]] as const) h.poly([u - w / 2, 19, u + w / 2, 19, u + k + w * 0.12, l, u + k - w * 0.2, l - 0.4], HAIR[1]!);
    // One light on it, one shade down the far side, and a parting or two.
    q.inside((t) => {
      const d = head(t);
      d.blob([23, 19.4, 24.4, 15.6, 28.4, 13, 33.4, 12.6, 30.6, 15, 27.6, 17.4, 25, 20.6], HAIR[3]!); d.blob([24, 18.6, 26, 15.4, 29.6, 13.6, 28.2, 15.6, 26, 18], '#5e546c');
      d.blob([39, 11, 46, 17, 46, 36, 42.6, 34, 42, 24, 40.6, 18], HAIR[0]!);
      for (const [x0, y0, x1, y1] of [[29.4, 16.6, 30, 22], [35, 15.6, 35, 21.6], [38.4, 16.6, 38, 21.8]] as const) d.stroke([x0, y0, (x0 + x1) / 2 + 0.4, (y0 + y1) / 2, x1, y1], [0.3, 0.7, 0.3], HAIR[0]!);
      // Grey at the temples, a plain patch on each side.
      d.poly([19, 26.4, 21.6, 25, 22.8, 26.6, 22.4, 31, 21.6, 35, 19, 35], '#8f8aa0'); d.poly([19, 29, 20.6, 28.4, 21, 35, 19, 35], '#6d6980');
      d.poly([45, 26.4, 42.4, 25, 41.6, 26.8, 42, 31, 42.6, 35, 45, 35], '#57526c');
    });
  });
  p.lay(s);
  const c = head(p);
  // The line the crown has worn into his brow.
  c.curve([23, 24.8, 26, 24.2, 29.4, 24.2], SKIN[3]!); c.curve([36.8, 24.2, 41, 24.8], SKIN[0]!);
  
  // Lines of a long time awake: beside the nose, beside the mouth.
  c.curve([28.8, 40.8, 27, 43, 26.4, 46], SKIN[2]!); c.curve([35.6, 40.8, 37.4, 43, 37.8, 46], SKIN[1]!);
  // The shadow under the nose, and the one nostril that shows, on the dark side.
  c.stroke([29.8, 41.6, 31.4, 42.5, 33.4, 42.4, 34.8, 41.6], [0.4, 1, 1, 0.4], SKIN[1]!);
  c.stroke([33.4, 41, 34.8, 40.8], [0.9, 0.6], '#1a1326');
  // Mouth: one long shut line, nearly level; the far corner a little lower. Tired, no more. One shadow under the lip.
  c.stroke([27.8, 46.5, 30, 46.3, 32, 46.6, 34, 46.4, 36, 47.1], [0.4, 0.7, 0.8, 0.7, 0.4], SKIN[0]!);
  c.stroke([30.6, 48.7, 32, 49, 33.6, 48.7], [0.4, 0.9, 0.4], SKIN[1]!);
  // The mark all his people have.
  c.blob([32, 23.6, 32.9, 25.4, 32, 27.6, 31.1, 25.4], '#4f949e'); c.stroke([32, 24.8, 32, 26.4], [0.5, 0.5], '#7cc8cc');
}

/** 0 eyes on the floor, 1 half shut, 2 shut, 3 looking at us. */
function eyes(p: Sheet, f: number): void {
  const c = head(p);
  for (const m of [0, 1]) {
    const at = (v: number[]): number[] => v.map((q, i) => (i % 2 || !m ? q : 64 - q));
    const lid = m ? SKIN[2]! : SKIN[3]!, dark = SKIN[0]!;
    // Socket and the bruise of a short night under it.
    c.blob(at([22.9, 34.6, 25, 32, 28.4, 32.2, 30.2, 34.8, 28, 36.8, 24.6, 36.8]), m ? '#362a4e' : SKIN[2]!);
    c.curve(at([23.6, 37.7, 26, 38.7, 28.8, 38]), m ? SKIN[0]! : SKIN[1]!);
    const top = [34.9, 35.5, 35.9, 34.4][f]!, low = 36.4;
    if (f !== 2) {
      c.blob(at([23.8, 35.2, 26, top - 0.5, 28.6, top - 0.2, 29.7, 35.6, 27.4, low + 0.2, 25, low]), '#d7cfe0');
      const ey = f === 3 ? 35.3 : 36, ex = f === 3 ? 26.9 : 26.4;
      c.ell(m ? 64 - ex + (f === 3 ? 0.5 : -0.4) : ex, ey, 1.45, f === 1 ? 0.8 : 1.5, '#65b7bc');
      c.ell(m ? 64 - ex + (f === 3 ? 0.5 : -0.4) : ex, ey + 0.1, 0.65, f === 1 ? 0.5 : 0.75, '#1f1a24');
      c.dot((m ? 64 - ex : ex) - 0.9, ey - 1, '#e3ffff');
    }
    // The lid, broad and heavy, and its edge.
    c.blob(at([23.1, 34.8, 25, 32.2, 28.2, 32, 30.1, 34.9, 28.6, top, 26.2, top - 0.3, 24.4, top + 0.5]), lid);
    if (f === 2) c.blob(at([23.1, 34.8, 25, 32.2, 28.2, 32, 30.1, 34.9, 28.6, 36.6, 25, 36.6]), lid);
    else c.stroke(at([23, 35.1, 24.6, top + 0.3, 26.6, top - 0.1, 28.6, top + 0.2, 30.2, 35.4]), [0.4, 0.8, 0.9, 0.8, 0.4], dark);
    if (f === 2) c.stroke(at([23.4, 35.2, 25, 36.3, 27, 36.6, 29, 36.2, 30.2, 35.3]), [0.4, 0.8, 0.9, 0.8, 0.4], dark);
    else c.curve(at([24.8, low + 0.6, 27, low + 0.9, 29.2, low + 0.2]), m ? SKIN[2]! : SKIN[4]!);
    // Brows that rise in the middle.
    c.stroke(at([22.6, 31.7, 25.4, 29.6, 28.2, 28.6, 30.6, 28]), [0.5, 1.5, 1.7, 0.7], '#1a1521');
    c.curve(at([30.5, 29.6, 30.8, 31.2]), SKIN[m ? 1 : 2]!);
  }
}

const breath = (e: Env): number => stage((e.loop / 4.2) % 1, 0.42);
export const SHOTS: readonly Shot[] = [{
  id: 'd3_bare', size: [W, H], ground: '#0d0a14',
  layers: [
    {
      name: 'dark', push: [2, 0],
      paint: (p) => {
        p.rect(0, 0, W, H, '#130e20');
        // What is left of the hall: a pillar or two out of the light.
        p.poly([10, 0, 30, 0, 26, H, 2, H], '#1a1430'); p.poly([10, 0, 14, 0, 8, H, 2, H], '#2a2142');
        p.poly([146, 0, 166, 0, 172, H, 150, H], '#171128');
      },
    },
    { name: 'body', paint: body, push: [-2, 0], move: (e) => [0, -breath(e)] },
    { name: 'head', paint: skull, push: [-3, 0], move: (e) => [0, -stage((e.loop / 4.2 + 0.93) % 1, 0.42) + 1] },
    {
      name: 'eyes', paint: eyes, frames: 4, push: [-3, 0], move: (e) => [0, -stage((e.loop / 4.2 + 0.93) % 1, 0.42) + 1],
      frame: (e) => {
        const b = e.t % 6.4;
        const lid = b > 2 && b < 2.12 ? 1 : b >= 2.12 && b < 2.34 ? 2 : b >= 2.34 && b < 2.5 ? 1 : 0;
        if (lid) return lid;
        return e.look.gaze === 'us' ? (between(e.since('gaze'), 0, 0.16) < 1 ? 1 : 3) : 0;
      },
    },
    // The mark: hardly lit; now and then a pulse goes through it.
    { name: 'mark', live: (b, e) => { const q = (e.loop / 3.4) % 1, v = q < 0.3 ? Math.sin((q / 0.3) * Math.PI) : 0, x = 78 - Math.round(3 * e.k), y = 41 + (1 - stage((e.loop / 4.2 + 0.93) % 1, 0.42)); if (v > 0.1) b.pool(x, y, 6, '#65b7bc', v * 0.35); if (v > 0.6) b.rect(x, y - 1, 1, 3, '#c8f4f0'); } },
  ],
  states: { bare: {}, us: { gaze: 'us' } },
}];
