// A2, the village asleep. `lamp` 0 to 3 brings up the one window; `star` false puts out the last star. State `evening`
// is the end of the day at the end of the story: the window lit, two going home up the path.

import type { Look } from '../../../game/cinema/types';
import { along, dots, hash, mix, noise, Sheet, type Ramp } from './kit';
import { type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
interface Light { sky: Ramp; hill: string; roof: Ramp; wall: Ramp; edge: string; ground: Ramp; near: string; path: string; glass: string }
const LIGHT: Record<string, Light> = {
  predawn: {
    sky: ['#0f1830', '#15213e', '#1d2b4a', '#27395a', '#2f4868', '#3d5977'], hill: '#1a2742', roof: ['#0d1428', '#141f3a', '#1d2b4a', '#2b3f60'], wall: ['#101a32', '#192643', '#223353'], edge: '#5a7b96',
    ground: ['#0d1428', '#12203a', '#182a44', '#20364e'], near: '#0a0f1e', path: '#2a4058', glass: '#0d1428',
  },
  evening: {
    sky: ['#33305c', '#4b3a68', '#6a4a72', '#a85c4a', '#d8803f', '#f1a64e'], hill: '#4a3654', roof: ['#2a2140', '#46304a', '#6e4448', '#a86848'], wall: ['#46303f', '#644244', '#80584a'], edge: '#ffd68a',
    ground: ['#2a2844', '#3a3a48', '#55523f', '#7a7040'], near: '#1c1a32', path: '#94693f', glass: '#3a2440',
  },
};
const lit = (k: Look): Light => LIGHT[String(k.state ?? 'predawn')] ?? LIGHT.predawn!;
/** The window: the only warm thing. */
const WIN = { x: 106, y: 80 };
const HEARTH = ['', '#7a3d24', '#d98a3a', '#ffd68a'];
const lampOf = (k: Look): number => (k.state === 'evening' ? 3 : Number(k.lamp ?? 0));

function sky(p: Sheet, _f: number, k: Look): void {
  const c = lit(k);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, along(c.sky, 1.02 - Math.hypot((x - 150) / 210, (y - 92) / 96) + (noise(x, y * 5, 44, 17) - 0.5) * 0.12, x, y, 0.42));
  for (let i = 0; i < 26; i++) { const x = Math.floor(hash(i, 1, 73) * W), y = Math.floor(hash(i, 2, 73) ** 1.4 * 46); if (k.state !== 'evening') p.px(x, y, i % 3 ? '#4a6a86' : '#7fa0b8'); }
  // The far shore, and a wood.
  for (let x = 0; x < W; x++) { const h = 9 + Math.sin(x * 0.05) * 5 + noise(x, 1, 12, 5) * 7 + (hash(x, 1, 5) < 0.4 ? 2 : 0); p.rect(x, Math.round(76 - h) + Y, 1, 80, c.hill); }
}

interface House { x: number; w: number; ridge: number; eave: number; foot: number; gable: number }
/** From the back to the front, down the slope from the upper left to the lower right. */
const HOUSES: readonly House[] = [
  { x: 60, w: 42, ridge: 48, eave: 62, foot: 80, gable: 15 },
  { x: 136, w: 44, ridge: 66, eave: 79, foot: 98, gable: 14 },
  { x: -14, w: 66, ridge: 26, eave: 56, foot: 88, gable: 24 },
  { x: 88, w: 50, ridge: 52, eave: 73, foot: 97, gable: 19 },
  { x: 20, w: 56, ridge: 58, eave: 80, foot: 108, gable: 21 },
];
function house(p: Sheet, h: House, c: Light, n: number, lamp: number): void {
  const x = h.x + X, r = h.ridge + Y, e = h.eave + Y, f = h.foot + Y, g = h.gable;
  // Gable end on the left, long side running right.
  p.poly([x + 2, e, x + g / 2, r + 2, x + g - 1, e, x + g - 1, f, x + 2, f], c.wall[2]!);
  p.rect(x + g - 1, e - 2, h.w - g - 2, f - e + 2, c.wall[1]!);
  p.rect(x + g - 1, e, h.w - g - 2, 3, c.wall[0]!);
  // Timbers.
  p.rect(x + 2, e, 1, f - e, c.wall[0]!); p.rect(x + g - 1, e, 1, f - e, c.wall[0]!); p.rect(x + 2, e + 1, g - 3, 1, c.wall[0]!); p.line(x + 3, f - 1, x + g / 2, e + 1, c.wall[0]!); p.line(x + g - 2, f - 1, x + g / 2, e + 1, c.wall[0]!);
  // The roof sags a little: nobody here is rich.
  const ridge = (u: number): number => r + Math.sin(u * Math.PI) * 1.6, eave = (u: number): number => e + 1 + Math.sin(u * Math.PI) * 1.2;
  for (let i = 0; i <= h.w - g / 2; i++) {
    const u = i / (h.w - g / 2);
    const x0 = x + g / 2 + i, top = ridge(u);
    for (let y = Math.round(top); y < eave(u) + 1; y++) {
      const v = (y - top) / (eave(u) - top), xx = Math.round(x0 + v * (g / 2 + 1) * (1 - u * 0.15));
      const row = Math.floor(v * 7), t = hash(Math.floor((xx + row * 3) / 5), row, n);
      // Tiles are drawn on the nearest roofs only; the middle ones keep every other row, fainter; the far ones are flat.
      const seam = v * 7 - row > 0.72, tile = n === 2 ? (seam ? c.roof[0]! : c.roof[t < 0.12 ? 1 : t > 0.93 ? 3 : 2]!) : n > 2 ? (seam && row % 2 && t > 0.2 ? c.roof[1]! : t > 0.95 && !seam ? c.roof[3]! : c.roof[2]!) : v > 0.86 ? c.roof[0]! : c.roof[1]!;
      p.px(xx, y, tile); p.px(xx + 1, y, tile);
    }
    p.px(Math.round(x0), Math.round(top), c.edge);
    p.px(Math.round(x0), Math.round(top) + 1, c.roof[3]!);
  }
  // The near verge, light along it.
  p.stroke([x - 1, e + 2, x + g / 2, r], [2.4, 2], c.roof[1]!); p.stroke([x + g / 2, r, x + g + 1, e + 2], [2.4, 2.4], c.roof[0]!); p.curve([x - 1, e + 1, x + g / 2, r - 1], c.edge);
  // Chimney.
  const cx = x + h.w * 0.62;
  p.rect(cx, r - 8, 6, 11, c.wall[1]!); p.rect(cx, r - 8, 2, 11, c.wall[2]!); p.rect(cx - 1, r - 9, 8, 2, c.roof[0]!); p.rect(cx - 1, r - 9, 8, 1, c.edge);
  // Dark windows, a door.
  const pane = (wx: number, wy: number): void => { p.rect(wx - 1, wy - 1, 8, 8, c.wall[0]!); p.rect(wx, wy, 6, 6, c.glass); p.px(wx + 1, wy + 1, c.sky[4]!); p.px(wx + 2, wy + 1, c.sky[4]!); };
  if (n === 3) {
    const q = HEARTH[lamp] || c.glass;
    p.rect(WIN.x + X - 1, WIN.y + Y - 1, 10, 9, c.wall[0]!); p.rect(WIN.x + X, WIN.y + Y, 8, 7, q);
    if (lamp > 1) { p.rect(WIN.x + X + 1, WIN.y + Y + 1, 6, 4, lamp > 2 ? '#fff2c8' : '#ffd68a'); }
    const bar = lamp === 1 ? '#3a2028' : lamp ? '#7a3d24' : c.wall[0]!; p.rect(WIN.x + X + 4, WIN.y + Y, 1, 7, bar); p.rect(WIN.x + X, WIN.y + Y + 3, 8, 1, bar);
    p.rect(WIN.x + X + 16, WIN.y + Y - 1, 8, f - WIN.y - Y + 1, c.wall[0]!); p.rect(WIN.x + X + 17, WIN.y + Y, 6, f - WIN.y - Y, c.roof[1]!); p.px(WIN.x + X + 21, WIN.y + Y + 8, c.edge);
  } else { pane(x + g + 5, e + 7); if (h.w > 50) pane(x + g + 21, e + 7); p.rect(x + Math.round(g / 2) - 2, e + 5, 4, 5, c.glass); }
}

function village(p: Sheet, _f: number, k: Look): void {
  const c = lit(k), lamp = lampOf(k);
  // The slope they stand on, and the path that winds down past the window.
  for (let x = 0; x < W; x++) { const top = 74 + (x - X) * 0.13 + noise(x, 1, 14, 3) * 3; for (let y = Math.round(top) + Y; y < H; y++) p.px(x, y, along(c.ground, 0.95 - (y - top - Y) / 70 + (noise(x, y * 2, 12, 6) - 0.5) * 0.35, x, y, 0.4)); }
  const path = (v: number): [number, number] => [112 + X - v * 44 + Math.sin(v * 5.2) * 13, 3 + v * 20];
  HOUSES.forEach((h, n) => house(p, h, c, n, n === 3 ? lamp : 0));
  for (let y = 97; y < 140; y++) {
    const v = (y - 97) / 43, [cx, w] = path(v);
    for (let x = Math.round(cx - w); x < cx + w; x++) if (dots(x, y + Y, 1.3 - Math.abs(x - cx) / w)) p.px(x, y + Y, hash(Math.floor(x / 3), y, 9) < 0.16 ? c.ground[1]! : v > 0.6 ? mix(c.path, c.ground[0]!, 0.35) : c.path);
  }
  if (!lamp) return;
  const wx = WIN.x + X, wy = WIN.y + Y;
  // Its light on the path: one soft patch that leans the way the path goes, amber in the middle, frayed into dots.
  if (k.state !== 'evening') for (let y = 97; y < 110; y++) {
    const [cx, w] = path((y - 97) / 43);
    for (let x = Math.round(cx - w - 9); x < cx + w + 9; x++) {
      const v = 1.5 - Math.hypot((x - cx) / (w + 4), (y - 101) / 6) * 1.3;
      if (hash(x >> 2, y >> 1, 12) > 0.08 && dots(x, y + Y, v)) p.px(x, y + Y, v > 1 && lamp > 1 ? mix('#d98a3a', c.path, 0.4) : mix('#7a3d24', c.path, 0.35));
    }
  }
  // And on the wall: two warm pixels round the frame, a few dots after them; one line down the edge of the door.
  if (lamp > 1) for (let y = -6; y < 13; y++) for (let x = -6; x < 14; x++) {
    const d = Math.hypot(x < 0 ? -x : Math.max(0, x - 7), y < 0 ? -y : Math.max(0, y - 6)), a = wx + x, b = wy + y, o = p.get(a, b);
    if (d > 0 && o && (d < 2.4 || (d < 5.4 && dots(a, b, (5.6 - d) / 7)))) p.px(a, b, mix(o, d < 2.4 ? '#8a4526' : '#b0643a', d < 1.5 ? 0.9 : d < 2.4 ? 0.66 : 0.34));
  }
  if (lamp > 1) p.rect(wx + 16, wy + 1, 1, 11, mix(c.wall[0]!, '#d98a3a', 0.42));
}

function fence(p: Sheet, f: number, k: Look): void {
  const c = lit(k), warm = lampOf(k) > 1;
  for (let x = 0; x < W; x++) p.rect(x, 126 + Y + Math.round(noise(x, 2, 20, 8) * 5), 1, 50, c.near);
  for (const [x0, x1] of [[-6, 56], [118, 182]] as const) {
    p.stroke([x0, 116 + Y, (x0 + x1) / 2, 118 + Y, x1, 115 + Y], [3, 3, 3], c.near); p.stroke([x0, 125 + Y, (x0 + x1) / 2, 126 + Y, x1, 124 + Y], [3, 3, 3], c.near);
    p.curve([x0, 114.4 + Y, (x0 + x1) / 2, 116.4 + Y, x1, 113.4 + Y], mix(c.edge, c.near, 0.5));
    for (let x = x0 + 6; x <= x1; x += 14) { const t = 107 + hash(x, 1, 3) * 3 + Y; p.rect(x, t, 5, 40, c.near); p.rect(x, t, 5, 1, warm && x > 118 && x < 134 ? '#d98a3a' : c.edge); p.rect(x, t, 1, 12, mix(c.edge, c.near, 0.55)); }
  }
  for (let i = 0; i < 70; i++) { const x = hash(i, 1, 19) * W, h = 5 + hash(i, 2, 19) * 11; p.stroke([x, 131 + Y, x + 1, 131 + Y - h * 0.5, x + 2 + (f - 0.5) * 1.6 + (hash(i, 3, 19) - 0.5) * 5, 131 + Y - h], [2, 1.4, 0.3], i % 5 === 0 ? mix(c.edge, c.near, 0.75) : c.near); }
  // A cat on a post, who is awake.
  const cx = 53 + X, cy = 108 + Y, coat = mix(c.near, '#000000', 0.25);
  const cat = new Sheet(p.w, p.h);
  cat.blob([cx, cy, cx + 1, cy - 6, cx + 3, cy - 9, cx + 7, cy - 7, cx + 8, cy], coat); cat.ell(cx + 2.4, cy - 10, 2.8, 2.4, coat); cat.rect(cx, cy - 14, 1, 3, coat); cat.rect(cx + 4, cy - 14, 1, 3, coat);
  cat.stroke([cx + 7, cy - 1, cx + 10, cy + 3, cx + 9 + f, cy + 8], [2, 1.6, 1], coat);
  // (A cool line on ears and back, so that he stands off the dark.)
  const src = cat.d.slice();
  for (let y = cy - 15; y < cy - 1; y++) for (let x = cx + 1; x < cx + 14; x++) if (src[y * p.w + x] && !src[y * p.w + x + 1] && !src[(y - 1) * p.w + x]) cat.px(x, y, warm && y > cy - 9 ? '#d98a3a' : c.edge);
  p.lay(cat);
}

const TAN = '#d6995f', TAN_D = '#aa7550', TAN_L = '#e9bf90', EAR = '#522f26', EAR_L = '#754530', CREAM = '#fbedce';
/** Two going home, seen from behind and a little from the side: a hat, and a dog with his tail up. `f` is the step. */
function hero(p: Sheet, f: number): void {
  const o = (x: number, y: number, w: number, h: number, c: string): void => p.rect(x, y, w, h, c), a = f ? 1 : 0;
  // Legs in a full stride.
  o(5 - a, 21, 3, 5, '#352926'); o(4 - a * 2, 25, 3, 3, '#2a2123'); o(9 + a, 21, 3, 4, '#4a3b2a'); o(10 + a * 2, 24, 3, 3, '#2a2123');
  // Shirt, arms, the light on his right.
  o(4, 13, 9, 9, '#3d7a8c'); o(4, 13, 2, 9, '#294556'); o(12, 13, 1, 9, '#e8b070'); o(2 + a, 14, 2, 7, '#315a6b'); o(13 - a, 14, 2, 7, '#7ba2a7'); o(2 + a, 21, 2, 2, '#be9675'); o(13 - a, 21, 2, 2, '#efcba4');
  o(4, 21, 9, 1, '#2a2123');
  // Hair, then the wide hat.
  o(5, 9, 7, 5, '#513324'); o(6, 13, 5, 1, '#402923');
  o(0, 7, 17, 3, '#e6d5a1'); o(1, 9, 15, 1, '#7e7260'); o(0, 8, 3, 1, '#a79a7a'); o(12, 7, 5, 1, '#fff0c0'); o(4, 2, 9, 5, '#e6d5a1'); o(5, 1, 7, 1, '#f0e2ba'); o(4, 5, 9, 2, '#7e7260'); o(11, 2, 2, 3, '#fff0c0');
}
function dog(p: Sheet, f: number): void {
  const T = 4, o = (x: number, y: number, w: number, h: number, c: string): void => p.rect(x, y + T, w, h, c), q = (...v: number[]): number[] => v.map((n, i) => n + (i % 2 ? T : 0)), a = f & 1, w = f > 1 ? 1 : 0;
  // His head turned back and up to the one in the hat: muzzle and nose on that side, the tan ear up on the far side, the dark one hanging on the near.
  o(10, -3, 1, 6, TAN_L); o(11, -2, 1, 5, TAN_D); o(12, -1, 1, 3, TAN); o(13, 0, 1, 2, TAN);
  p.ell(12.4, 6 + T, 4, 3.9, TAN); o(11, 2, 3, 1, TAN_L);
  p.poly(q(8.4, 3.6, 6.4, 2.6, 5, 3.6, 5.6, 6, 8, 7.6, 10.4, 8.4, 10, 6), CREAM); o(4, 2, 2, 2, '#2a2123'); o(6, 6, 3, 1, '#cfae84'); o(10, 4, 1, 2, '#2a2123');
  o(13, 3, 3, 1, EAR_L); o(13, 4, 4, 2, EAR_L); o(14, 6, 3, 4, EAR); o(14, 5, 1, 4, EAR_L); o(15, 10, 1, 1, EAR);
  o(8, 10, 6, 2, '#c4493e');
  // Far legs, near legs, ground between them.
  o(7 + a, 17, 2, 4, TAN_D); o(16 - a, 16, 2, 4, TAN_D); o(7 + a, 20, 2, 1, '#c5b499'); o(16 - a, 19, 2, 1, '#c5b499');
  p.blob(q(1, 14, 3.4, 11.6, 9, 11, 15.4, 11, 18, 13, 17.4, 16.4, 12, 17.4, 5, 18, 1.4, 17), TAN); o(5, 11, 10, 1, TAN_L); o(4, 17, 12, 1, TAN_D);
  o(2 - a, 17, 3, 4, TAN); o(12 + a, 17, 3, 4, TAN); o(2 - a, 20, 3, 2, CREAM); o(12 + a, 20, 3, 2, CREAM);
  // The tail stands up behind in a curve, its tip cream.
  p.stroke(q(2.6, 13.6, 0.8, 11.4, 1 + w, 9), [2.4, 2.2, 1.8], TAN_D); o(w, 7, 2, 2, CREAM);
}
function shadow(p: Sheet): void { for (let y = 0; y < 7; y++) p.rect(10 - y * 1.6, y, 9 + (y < 5 ? 1 : 0), 1, '#4c3636'); }
/** They come up the path together, and get no smaller: it is not far. */
const walk = (e: Env): number => Math.min(1, e.t / 8);
const step = (e: Env): number => Math.floor(e.loop * 2.6) % 2;

/** The light of the evening on somebody: warmer, darker, and one bright edge towards the sun. */
const evening = (draw: (p: Sheet, f: number) => void) => (p: Sheet, f: number): void => {
  draw(p, f);
  p.map((_x, _y, c) => mix(c, '#7a3f3a', 0.36));
  p.rim('#ffc87c', 1, 0, 1, (x, y) => y > p.h - 8 || x < p.w * 0.52);
};

export const SHOTS: readonly Shot[] = [{
  id: 'a2_village', size: [W, H], ground: '#0f1830',
  layers: [
    { name: 'sky', paint: sky, push: [2, 0] },
    { name: 'star', push: [2, 0], show: (e) => e.look.state !== 'evening' && e.look.star !== false, live: (b, e) => { const x = 128, y = 24, big = Math.sin(e.loop * 2.4) > 0.2; if (big) { b.rect(x - 1, y, 3, 1, '#5a7b96'); b.rect(x, y - 1, 1, 3, '#5a7b96'); } b.px(x, y, '#b8cfdc'); } },
    {
      name: 'smoke', push: [0, 0],
      live: (b, e) => {
        // One hearth still warm from the night, and, once her window is lit, hers.
        const from: [number, number, number][] = [[-14 + 66 * 0.62 + 3, 16, 0]];
        if (lampOf(e.look) > 1) from.push([88 + 50 * 0.62 + 3, 42, 9]);
        for (const [x, y, s] of from) for (let i = 0; i < 27; i++) {
          // One thread that curls more the higher it is.
          const k = i / 27, x1 = x + k * k * 13 + Math.sin(k * 8 - e.loop * 1.3 + s) * (0.4 + k * 3);
          b.rect(Math.round(x1), y - i, k < 0.25 ? 2 : k < 0.7 ? 3 : 2, 1, e.look.state === 'evening' ? '#c08a78' : '#4a6a86', 0.7 * (1 - k));
        }
      },
    },
    { name: 'village', paint: village, by: ['state', 'lamp'], push: [0, 0] },
    { name: 'shadow_a', size: [20, 7], at: [62, 114], by: [], show: (e) => e.look.state === 'evening', paint: shadow, move: (e) => [walk(e) * 9, -walk(e) * 7] },
    { name: 'shadow_b', size: [20, 7], at: [87, 115], by: [], show: (e) => e.look.state === 'evening', paint: shadow, move: (e) => [walk(e) * 9, -walk(e) * 7] },
    { name: 'hat', size: [17, 28], at: [68, 88], by: [], frames: 2, frame: step, show: (e) => e.look.state === 'evening', paint: evening(hero), move: (e) => [walk(e) * 9, -walk(e) * 7 - step(e)] },
    { name: 'tail', size: [20, 28], at: [91, 90], by: [], frames: 4, frame: (e) => step(e) + 2 * (Math.floor(e.loop * (e.calm ? 3 : 5)) % 2), show: (e) => e.look.state === 'evening', paint: evening(dog), move: (e) => [walk(e) * 9, -walk(e) * 7] },
    { name: 'near', paint: fence, by: ['state', 'lamp'], frames: 2, fps: 0.8, push: [-7, 0] },
  ],
  states: { predawn: {}, lit: { lamp: 3, star: false }, evening: { state: 'evening' } },
}];
