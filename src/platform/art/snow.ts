// Small pictures of the north: snow-lipped steps, the whale's skull, blocks of ice,
// sledge tracks, the snow dog. The big ones are in northern.ts, bent trees and bare earth in props.ts.

import { Pix, hash } from './draw';
import { GROUND_BASE, TILE_PAINTERS as T, TILE_VARIANTS } from './tiles';

const INK = '#2c3a52';
const SNOW = '#e6f1f2', SNOWL = '#ffffff', SNOWM = '#cfe2ea', SNOWD = '#a6c8db';
const ICE = '#a9d3e6', ICEL = '#e4f6fa', ICED = '#6fa3c6';
const BONE = '#efe7cf', BONED = '#bdb196', BONEDD = '#8a7f6a';
const WOOD = '#b0814f', WOODD = '#6b4a2f', WOODL = '#d9ae78';

/** Cuts a picture of `w` x `h` tiles into `<name>_<column><row>`. */
function cut(name: string, w: number, h: number, paint: (p: Pix, f: number) => void): void {
  const made = new Map<number, Pix>();
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    T[`${name}_${tx}${ty}`] = (p, f) => {
      let big = made.get(f);
      if (!big) { big = new Pix(w * 16, h * 16); paint(big, f); made.set(f, big); }
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, big.get(tx * 16 + x, ty * 16 + y));
    };
  }
}
/** A tapering stroke through points [x, y, half width]. */
function limb(p: Pix, pts: readonly (readonly [number, number, number])[], c: string, light: string, dark: string): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0, r0] = pts[i]!, [x1, y1, r1] = pts[i + 1]!;
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) || 1;
    for (let k = 0; k <= n; k++) {
      const t = k / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, r = r0 + (r1 - r0) * t;
      const steep = Math.abs(y1 - y0) >= Math.abs(x1 - x0);
      const w = Math.max(1, Math.round(r * 2));
      for (let j = 0; j < w; j++) {
        const tone = j === 0 ? light : j >= w - Math.max(1, Math.floor(w / 3)) && w > 1 ? dark : c;
        if (steep) p.px(Math.round(x - w / 2) + j, Math.round(y), tone);
        else p.px(Math.round(x), Math.round(y - w / 2) + j, tone);
      }
    }
  }
}

// ---------------------------------------------------------------- snow-lipped steps (the renderer picks them on snow)

// ---------------------------------------------------------------- the whale
cut('skull', 3, 2, (p) => {
  // the long beak, the arched brow, one great socket; the lower jaw half in the snow
  limb(p, [[3, 29, 1.4], [14, 28, 1.8], [28, 29, 2.2], [42, 25, 2]], BONED, BONE, BONEDD);
  p.poly([1, 23, 8, 17, 20, 12, 30, 5, 38, 3, 45, 7, 47, 15, 44, 24, 36, 26, 24, 24, 10, 25], BONE);
  p.poly([1, 23, 10, 21, 24, 21, 36, 23, 44, 20, 44, 24, 36, 26, 24, 24, 10, 25], BONED);
  p.poly([8, 17, 20, 12, 30, 5, 38, 3, 41, 4, 31, 8, 21, 14, 9, 18], SNOWL);
  p.ell(37, 14, 5, 4.6, BONEDD); p.ell(37.5, 14.5, 3.8, 3.6, '#2e2a33');
  p.ell(25, 14, 3, 1.6, BONEDD); p.line(12, 20, 22, 18, BONED); p.line(29, 18, 31, 22, BONED);
  p.outline('#55503f');
  for (let x = 0; x < 48; x++) { const d = Math.max(0, Math.round(2 + 1.6 * Math.sin(x / 5))); p.rect(x, 32 - d, 1, d, SNOW); if (d) p.px(x, 32 - d, SNOWL); }
  for (let x = 28; x < 44; x++) if (p.get(x, 4) && hash(x, 1, 351) < 0.8) { p.px(x, 4, SNOW); }
});

// ---------------------------------------------------------------- under the cornice
GROUND_BASE.sky = '#9fc6dd';
T.sky = (p) => p.fill('#9fc6dd');

// ---------------------------------------------------------------- shadows on snow and under ice
const DUSK = 'rgba(38,48,98,0.42)';
T.shade = (p) => p.fill(DUSK);

// ---------------------------------------------------------------- the ice cutters
function cube(p: Pix, x: number, y: number, w: number, h: number, d = 4): void {
  p.rect(x, y, w, d, ICEL); p.rect(x, y + d, w, h - d, ICE); p.rect(x + w - 3, y + d, 3, h - d, ICED); p.rect(x, y + h - 1, w, 1, ICED);
  p.rect(x, y, w, 1, SNOWL); p.rect(x, y + d, w, 1, '#c9e8f2');
  p.line(x + 2, y + h - 3, x + 5, y + d + 2, SNOWL);
}
T.ice_saw = (p) => {
  cube(p, 1, 6, 13, 9, 4);
  p.outline(INK);
  p.poly([7, 1, 10, 1, 12, 11, 8, 11], '#a8b0bc'); p.line(7, 2, 8, 10, '#e4e9ee'); for (let y = 2; y < 11; y += 2) p.px(11, y, '#5e6674');
  p.rect(5, 0, 7, 2, WOOD); p.rect(5, 0, 7, 1, WOODL); p.rect(5, 2, 7, 1, WOODD);
};

// One track of two runners, joined from tile to tile like rails: clear ice with hard edges.
{
  const groove = (p: Pix, x: number, y: number, vert: boolean): void => {
    if (vert) { p.px(x - 1, y, '#86aac4'); p.px(x, y, '#5f8bb0'); p.px(x + 1, y, '#9fd0e6'); p.px(x + 2, y, SNOWL); }
    else { p.px(x, y - 1, '#86aac4'); p.px(x, y, '#5f8bb0'); p.px(x, y + 1, '#9fd0e6'); p.px(x, y + 2, SNOWL); }
  };
  T.rut_v = (p) => { for (let y = 0; y < 16; y++) { groove(p, 4, y, true); groove(p, 11, y, true); if (y % 5 === 2) p.rect(7, y, 2, 1, SNOWD); } };
  T.rut_h = (p) => { for (let x = 0; x < 16; x++) { groove(p, x, 4, false); groove(p, x, 11, false); if (x % 5 === 2) p.rect(x, 7, 1, 2, SNOWD); } };
  // a bend round the corner at (cx, cy)
  const bend = (cx: number, cy: number) => (p: Pix): void => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const r = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      for (const o of [4.5, 11.5]) {
        const e = (cx === 0 ? r : 16 - r) - o, a = cx === 0 ? e : e;
        if (a >= -1.5 && a < 2.5) p.px(x, y, a < -0.5 ? '#86aac4' : a < 0.5 ? '#5f8bb0' : a < 1.5 ? '#9fd0e6' : SNOWL);
      }
    }
  };
  T.rut_ne = bend(16, 0); T.rut_nw = bend(0, 0); T.rut_se = bend(16, 16); T.rut_sw = bend(0, 16);
}

// ---------------------------------------------------------------- icicles (the frozen falls are in water.ts)
/** A row of icicles, thick and thin, each lit from the left. */
T.icicle_row = (p) => {
  const xs = [0, 5, 8, 13, 16];
  for (let i = 0; i < 4; i++) {
    const x = xs[i]!, w = xs[i + 1]! - x, end = 9 + Math.floor(hash(i, 3, 381) * 5);
    for (let y = 0; y < end; y++) {
      const thin = y > end - 5 ? Math.ceil((end - y) / 5 * w) : w;
      p.rect(x, y, thin, 1, i % 2 ? '#a9d3e6' : '#bfe0ee'); p.px(x, y, SNOWL); if (thin > 2) p.px(x + thin - 1, y, '#5f93ba'); if (thin > 3) p.px(x + thin - 2, y, '#86b6d2');
    }
    p.px(x + 1, 3 + i * 3, SNOWL);
  }
};
T.hollow = (p) => {
  p.fill('#4a5a78'); p.speckle('#5a6c8c', 0.16, 391); p.speckle('#39465f', 0.12, 392);
  for (const [x, y, w] of [[2, 4, 5], [9, 9, 5], [4, 13, 4]] as const) { p.rect(x, y, w, 1, '#6f84a6'); p.rect(x + 1, y + 1, w, 1, '#39465f'); }
};
GROUND_BASE.hollow = '#4a5a78';

// ---------------------------------------------------------------- Frostwick's fire
GROUND_BASE.thaw = '#7a5f4b';
TILE_VARIANTS.thaw = 3;
T.snow_dog = (p) => {
  // built sitting up; the side towards the fire has slumped
  p.ell(8, 11.5, 5, 3.8, SNOW); p.ell(8, 6, 3.6, 3.4, SNOW); p.poly([4, 4, 5, 0, 7, 3], SNOW); p.poly([9, 3, 12, 1, 11, 5], SNOWM);
  p.rect(10, 6, 3, 3, SNOWM); p.rect(3, 6, 3, 3, SNOW); p.rect(2, 7, 2, 2, SNOW);
  p.map((x, y, c) => (x > 9 ? SNOWM : x > 11 || y > 13 ? SNOWD : c));
  p.outline('#4d6a88');
  p.px(6, 5, '#1f1a24'); p.px(9, 5, '#1f1a24'); p.rect(2, 7, 1, 1, '#1f1a24'); p.rect(5, 9, 6, 1, '#c4493e'); p.px(10, 10, '#c4493e');
  p.px(13, 14, '#1f1a2448'); p.px(14, 14, '#1f1a2430'); p.px(13, 13, '#1f1a2430');
};
T.bridge_worn = (p) => {
  T.bridge!(p, 0);
  // one plank has gone through: long splinters above and below, the drop between them
  for (let x = 5; x < 11; x++) {
    const a = [6, 4, 5, 7, 4, 5][x - 5]!, b = [9, 10, 8, 9, 10, 8][x - 5]!;
    p.rect(x, a, 1, b - a + 1, null); p.px(x, a - 1, x % 2 ? WOODL : WOODD); p.px(x, b + 1, x % 2 ? WOODD : WOODL);
  }
  p.rect(5, 6, 1, 3, WOODD); p.rect(10, 5, 1, 5, WOODD);
};

// ---------------------------------------------------------------- the tower
