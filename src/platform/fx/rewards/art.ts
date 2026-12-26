// Pictures of the rewards: light out of a lid, turning rays, coins, the
// heart in four quarters, the sockets of the eight stones, door leaves.

import { Pix } from '../../art/draw';
import { ink, inkOf, RAMPS, ramp, type Ramp } from '../palette';
import { BAYER, defineFx, fxIds } from '../sprites';

export const K = '#1f1a24';
export const STONE = ramp('#ffffff', '#d8fff0', '#8ff0d0', '#4fd8b0', '#2a8a78');
/** Hearts and warmth for light and rings: red is kept for danger, so it stops at rose. */
export const ROSE = ramp('#ffffff', '#ffe0e8', '#ffc2d0', '#ff9db4');
/** Flame for rings: it stops at orange. */
export const AMBER = ramp('#fff6d0', '#ffe2a0', '#ffc46a', '#f1a64e');
export const SKY = ramp('#ffffff', '#dcecff', '#8ab4ff', '#4f78c8', '#2f4a86');

/** The colours of a find: spells in their own, hearts red, the rest gold. */
export function rampOf(spec: string): Ramp {
  const [kind, id = ''] = spec.split(':');
  if (id === 'flame') return AMBER;
  if (kind === 'spell') return (id === 'rift' ? RAMPS.riftA : (RAMPS as Record<string, Ramp>)[id]) ?? RAMPS.gold;
  return kind === 'fragment' || kind === 'heal' ? ROSE : kind === 'keepsake' ? SKY : RAMPS.gold;
}

const at = (x: number, y: number): number => BAYER[(y & 3) * 4 + (x & 3)]! / 16;

/** Eight rays turning about the middle, long and short in turn; see-through by dithering. One cell = a sixteenth of the way to the next pair. */
export const RAYS = 12;
export function raysOf(r: Ramp, size: number): string {
  const id = `rays:${size}:${r.join()}`;
  if (!known.has(id)) {
    known.add(id);
    defineFx(id, size, size, RAYS, (p, f) => {
      const c = size / 2;
      const turn = (f / RAYS) * (Math.PI / 2);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = x + 0.5 - c;
          const dy = y + 0.5 - c;
          const d = Math.hypot(dx, dy) / c;
          const a = (((Math.atan2(dy, dx) - turn) / (Math.PI / 4)) % 2 + 4) % 2;
          const long = a < 1;
          const off = Math.abs((a % 1) - 0.5);
          const end = long ? 1 : 0.68;
          if (d > end || d < 0.16) continue;
          // A wedge: narrow at the heart, wider outwards, thinning at its end.
          if (off > 0.13 + d * 0.13) continue;
          const thin = 0.08 + (d / end) * 0.72;
          if (at(x, y) < thin) continue;
          p.px(x, y, inkOf(r[Math.min(r.length - 1, d < 0.42 ? 1 : 2)]!));
        }
      }
    });
  }
  return id;
}
const known = new Set<string>(fxIds());

/** Light out of an opened lid: a full white fan at once, then taller and thinner, at last a few threads. Stands on its lower edge. */
export const LID_W = 44;
export const LID_H = 34;
export function lidOf(r: Ramp): string {
  const id = `lid:${r.join()}`;
  if (!known.has(id)) {
    known.add(id);
    // height, spread at the top, how much of it is missing
    const F = [[16, 6, 0], [30, 12, 0.12], [34, 15, 0.4], [34, 16, 0.6], [32, 16, 0.75], [28, 15, 0.87]] as const;
    defineFx(id, LID_W, LID_H, F.length, (p, f) => {
      const [h, wide, gone] = F[f]!;
      for (let y = 0; y < h; y++) {
        const u = y / h;
        const half = 6 + wide * u;
        for (let x = 0; x < LID_W; x++) {
          const v = (x + 0.5 - LID_W / 2) / half;
          if (Math.abs(v) > 1) continue;
          // Three shafts with darker gaps between them.
          const gap = Math.abs(((v * 1.5 + 4.5) % 1) - 0.5) > 0.36;
          const thin = gone + u * 0.55 + (gap && f > 0 ? 0.35 : 0) + (Math.abs(v) > 0.86 ? 0.2 : 0);
          if (at(x, y) < thin) continue;
          const c = f === 0 ? (u < 0.7 ? 0 : 1) : u < 0.16 ? 0 : u < 0.55 ? 1 : 2;
          p.px(x, LID_H - 1 - y, inkOf(r[Math.min(r.length - 1, c)]!));
        }
      }
    });
  }
  return id;
}

// A coin turning in the air: full face, half, edge, half.
defineFx('find:coin', 7, 7, 4, (p, f) => {
  const w = [3.5, 2.6, 1.4, 2.6][f]!;
  p.ell(3.5, 3.5, w, 3.5, K);
  if (f === 2) {
    p.rect(3, 1, 1, 5, '#d9983a');
    p.px(3, 1, '#fff2a8');
    return;
  }
  p.ell(3.5, 3.5, w - 1, 2.5, '#ffd25a');
  p.rect(f === 0 ? 2 : 3, 2, 1, 3, '#fff2a8');
  if (f === 0) p.rect(4, 3, 1, 2, '#b8762c');
});

// A glint: a point, a four-pointed star, its tips.
defineFx('find:glint', 11, 11, 5, (p, f) => {
  const arm = (len: number, from: number, c: string): void => {
    for (let i = from; i <= len; i++) for (const [x, y] of [[5 + i, 5], [5 - i, 5], [5, 5 + i], [5, 5 - i]] as const) p.px(x, y, c);
  };
  if (f === 0) arm(1, 0, '#ffffff');
  else if (f === 1) {
    arm(4, 0, '#ffffff');
    p.rect(4, 4, 3, 3, '#ffffff');
  } else if (f === 2) {
    arm(5, 2, '#fff2a8');
    arm(1, 0, '#ffffff');
  } else if (f === 3) arm(3, 0, '#fff2a8');
  else arm(1, 0, '#d9983a');
});
// The same, small, for small things.
defineFx('find:wink', 7, 7, 4, (p, f) => {
  const len = [0, 2, 3, 1][f]!;
  for (let i = 0; i <= len; i++) for (const [x, y] of [[3 + i, 3], [3 - i, 3], [3, 3 + i], [3, 3 - i]] as const) p.px(x, y, f === 2 && i < 2 ? '#fff2a8' : '#ffffff');
});

/** The heart that is found in four pieces: 24 x 22, piece 0 top left, 1 top right, 2 bottom left, 3 bottom right. */
export const HEART_W = 24;
export const HEART_H = 22;
const inHeart = (x: number, y: number): boolean => {
  const u = Math.abs(x + 0.5 - 12);
  const v = y + 0.5;
  if (v < 7) return (u - 5.6) ** 2 + (v - 7) ** 2 * 0.95 < 31;
  return u + (v - 7) * 0.86 < 11.6;
};
const quarterAt = (x: number, y: number): number => (x < 12 ? 0 : 1) + (y < 10 ? 0 : 2);
function heart(p: Pix, has: (q: number) => boolean, rim: boolean): void {
  for (let y = 0; y < HEART_H; y++) {
    for (let x = 0; x < HEART_W; x++) {
      if (!inHeart(x, y)) continue;
      const q = quarterAt(x, y);
      const edge = !inHeart(x - 1, y) || !inHeart(x + 1, y) || !inHeart(x, y - 1) || !inHeart(x, y + 1);
      if (!has(q)) {
        if (rim) p.px(x, y, edge ? '#8a5a6a' : (x + y) % 2 === 0 ? '#3a2430' : '#2a1a26');
        continue;
      }
      const open = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([a, b]) => inHeart(x + a!, y + b!) && !has(quarterAt(x + a!, y + b!)));
      p.px(x, y, edge ? K : open ? '#ffb8a8' : y > 13 || x > 18 ? '#a82a3c' : x < 8 && y > 2 && y < 7 ? (x < 6 && y < 5 ? '#ffffff' : '#ffb8a8') : '#e0463f');
    }
  }
}
/** Frames 0..4: so many quarters are there. */
defineFx('find:heart4', HEART_W, HEART_H, 5, (p, f) => heart(p, (q) => q < f, true));
/** One quarter by itself, in its place. */
defineFx('find:quarter', HEART_W, HEART_H, 4, (p, f) => heart(p, (q) => q === f, false));

/** The same quarter by itself in the middle of a small cell: what lies in a chest is what goes in on the card. */
defineFx('find:piece', 14, 14, 4, (p, f) => {
  const q = new Pix(HEART_W, HEART_H);
  heart(q, (i) => i === f, false);
  const ox = f % 2 ? -11 : 1;
  const oy = f < 2 ? 2 : -9;
  for (let y = 0; y < HEART_H; y++) for (let x = 0; x < HEART_W; x++) {
    const c = q.d[y * HEART_W + x];
    if (c) p.px(x + ox, y + oy, c);
  }
  p.outline(K);
});

/** Crowns lying about: one, two or three small ones, as many as fly off when he takes them. */
defineFx('find:pile', 16, 14, 3, (p, f) => {
  const coin = (x: number, y: number): void => {
    p.ell(x + 3.5, y + 3.5, 3.5, 3.5, K);
    p.ell(x + 3.5, y + 3.5, 2.5, 2.5, '#ffd25a');
    p.rect(x + 2, y + 2, 1, 3, '#fff2a8');
    p.rect(x + 4, y + 3, 1, 2, '#b8762c');
  };
  if (f === 0) coin(5, 6);
  else if (f === 1) {
    coin(2, 5);
    coin(7, 7);
  } else {
    coin(5, 1);
    coin(1, 7);
    coin(8, 7);
  }
});
export const pileOf = (n: number): number => (n < 2 ? 0 : n < 4 ? 1 : 2);

// A small heart, for life that comes back.
defineFx('find:life', 7, 6, 4, (p, f) => {
  const rows = ['.rr.rr.', 'rwrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'];
  if (f < 3) p.stamp(rows, f === 0 ? { r: '#ffe0e8', w: '#ffffff' } : { r: '#ff8fa8', w: '#ffffff' });
  else p.stamp(['.......', '..r.r..', '..rrr..', '...r...'], { r: '#e0466a' });
});

// The eight sockets around the wand: empty, a stone, a stone alight.
defineFx('find:socket', 9, 9, 3, (p, f) => {
  const dia = (r: number, c: string): void => {
    for (let y = -r; y <= r; y++) for (let x = -r + Math.abs(y); x <= r - Math.abs(y); x++) p.px(4 + x, 4 + y, c);
  };
  dia(f === 2 ? 4 : 3, f === 0 ? '#2f5a54' : f === 1 ? K : '#ffffff');
  dia(2, f === 0 ? '#1b1e28' : '#4fd8b0');
  if (f > 0) {
    p.px(3, 4, '#d8fff0');
    p.px(4, 3, '#d8fff0');
    p.px(4, 4, f === 2 ? '#ffffff' : '#8ff0d0');
    p.px(4, 6, '#2a8a78');
    p.px(5, 5, '#2a8a78');
  }
});

// A brass padlock, sprung open: what falls off a door.
defineFx('find:padlock', 9, 10, 2, (p, f) => {
  p.rect(1, 4, 7, 6, K);
  p.rect(2, 5, 5, 4, '#e0a83a');
  p.rect(2, 5, 5, 1, '#fff2a8');
  p.rect(4, 6, 1, 2, K);
  const y = f ? 0 : 1;
  p.rect(2, y, 4, 1, '#c0ccd6');
  p.rect(1, y + 1, 1, 3, '#c0ccd6');
  if (!f) p.rect(6, y + 1, 1, 3, '#8a94a4');
  else p.rect(6, y + 1, 1, 1, '#8a94a4');
});

/** What the dog throws up, by the ground he digs in: light edge, body, dark. */
export const EARTHS = {
  soil: ramp('#b58f62', '#5f452e', '#3a2a20'),
  snow: ramp('#ffffff', '#c4d8e4', '#4a3a34'),
  sand: ramp('#fff0c0', '#c89a5c', '#7a5a3a'),
};
for (const [id, r] of Object.entries(EARTHS)) {
  const [light, mid, dark] = r.map(inkOf) as [string, string, string];
  // The hole at his front paws, wider and deeper.
  defineFx(`find:hole:${id}`, 16, 9, 4, (p, f) => {
    const w = [3, 4.6, 6, 7][f]!;
    p.ell(8, 4.5, w + 1, 1.8 + f * 0.6, mid);
    p.ell(8, 4.8, w, 1.2 + f * 0.6, '#1f1614');
    if (f > 0) p.rect(Math.round(8 - w * 0.6), Math.round(2.6 - f * 0.3), Math.round(w * 1.1), 1, light);
  });
  // The heap behind him.
  defineFx(`find:heap:${id}`, 18, 11, 5, (p, f) => {
    const h = [2, 3.4, 5, 6.6, 8][f]!;
    const w = [3, 4.6, 6, 7.2, 8][f]!;
    for (let y = 0; y < h; y++) {
      const half = w * Math.sqrt((y + 0.7) / h);
      const k = Math.round(half);
      p.rect(9 - k, 10 - h + y + 0.5, k * 2, 1, y < 2 ? light : y > h - 2 ? dark : mid);
    }
    for (let i = 0; i < f + 1; i++) p.px(6 + ((i * 5) % 8), 10 - Math.round(h * 0.4) + (i % 2), i % 2 ? light : dark);
  });
}

/** The dark round a great moment: dithered, open in the middle. Three depths. */
export const DIM_R = 200;
const dims: HTMLCanvasElement[] = [];
/** (Too large for a picture of sprites.ts: it is written straight into the canvas, and made while the lid still moves.) */
export function dimPicture(f: number): HTMLCanvasElement {
  let c = dims[f];
  if (c) return c;
  const open = [70, 56, 46][f]!;
  const most = [0.25, 0.44, 0.56][f]!;
  const size = DIM_R * 2;
  c = dims[f] = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const px = new Uint32Array(img.data.buffer);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dy = (y - DIM_R) * 1.12;
      const d = Math.sqrt((x - DIM_R) * (x - DIM_R) + dy * dy) - open;
      if (d > 0 && at(x, y) < Math.min(most, 0.06 + Math.floor(d / 9) * 0.125)) px[y * size + x] = 0xff220f14;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}
ink(K);
