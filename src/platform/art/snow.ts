// Pictures of the north: snow-lipped steps and crags, whale bones, the ice
// cutters' gear, the frozen falls, wind-bent trees, the tower's shadow and the
// far land seen from the cornice. Big things are painted once and cut into tiles.

import { Pix, darken, hash, lighten, mix } from './draw';
import { CLIFF_E, CLIFF_N, CLIFF_S, CLIFF_W, GROUND_BASE, TILE_PAINTERS as T, TILE_VARIANTS } from './tiles';

const INK = '#2c3a52';
const SNOW = '#e6f1f2', SNOWL = '#ffffff', SNOWM = '#cfe2ea', SNOWD = '#a6c8db';
const ICE = '#a9d3e6', ICEL = '#e4f6fa', ICED = '#6fa3c6', ICEDD = '#3f6f9c';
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
T.ledge_s_snow = (p, _f, v = 0) => {
  for (let x = 0; x < 16; x++) {
    const lip = 6 + Math.round(Math.sin((x + v * 5) * Math.PI / 4) * 0.9);
    p.rect(x, 2, 1, lip - 2, SNOW); p.px(x, 1, SNOWM); p.px(x, 2, SNOWL);
    p.px(x, lip - 1, SNOWM); p.px(x, lip, SNOWD);
    p.rect(x, lip + 1, 1, 11 - lip, hash(x >> 1, v, 313) < 0.3 ? '#8ea2ba' : '#73869f');
    p.px(x, lip + 1, '#566781');
    p.px(x, 11, '#566781'); p.px(x, 12, INK);
    p.px(x, 13, 'rgba(44,58,82,0.30)'); if ((x + v) % 2 === 0) p.px(x, 14, 'rgba(44,58,82,0.24)');
  }
  for (const x of v ? [3, 10] : [6, 13]) { p.rect(x, 8, 1, 3, '#566781'); p.px(x + 1, 9, '#b3c4d6'); }
  for (const x of v ? [7, 13] : [2, 10]) { p.rect(x, 6, 1, 4, ICEL); p.px(x, 10, ICE); }
};
const sideSnow = (flip: boolean) => (p: Pix, _f: number, v = 0): void => {
  for (let y = 0; y < 16; y++) {
    const n = Math.round(Math.sin((y + v * 5) * Math.PI / 4) * 0.9);
    p.rect(9 - n, y, 4 + n, 1, SNOW); p.px(13, y, SNOWM); p.px(12, y, SNOWL); p.px(8 - n, y, SNOWD);
    p.rect(5, y, 3 - n, 1, hash(y >> 1, v, 323) < 0.3 ? '#73869f' : '#566781');
    p.px(4, y, INK); p.px(3, y, 'rgba(44,58,82,0.30)'); if ((y + v) % 2 === 0) p.px(2, y, 'rgba(44,58,82,0.24)');
  }
  if (flip) p.mirror();
};
T.ledge_w_snow = sideSnow(false);
T.ledge_e_snow = sideSnow(true);
for (const id of ['ledge_s_snow', 'ledge_w_snow', 'ledge_e_snow']) TILE_VARIANTS[id] = 2;

// ---------------------------------------------------------------- the crag
// Broad broken blocks with snow lying on every step, a thick cap on top and
// drift against the foot.
T.cliff_snow = (p, _f, v = 0) => {
  const k = v & 15, B = '#8291a8', L = '#b4c2d2', D = '#5c6a83', X = '#414e66';
  // Broken faces round a few points (the same ones in every look near the edge, so the rock runs on
  // from tile to tile): each lit from the upper left, with snow caught on its upper shoulder.
  const pts: readonly (readonly [number, number])[] = [[2, 3], [9, 1.5], [14.5, 6], [6, k ? 7 : 8.5], [1.5, 11], [11, k ? 12.5 : 11], [6, 14.5]];
  const face = (x: number, y: number): { i: number; e: number; dx: number; dy: number } => {
    let a = 99, b = 99, i = 0, dx = 0, dy = 0;
    pts.forEach(([qx, qy], n) => {
      for (const ox of [-16, 0, 16]) for (const oy of [-16, 0, 16]) {
        const ex = x - qx - ox, ey = y - qy - oy, d = Math.abs(ex) * 0.8 + Math.abs(ey) + 0.35 * Math.max(Math.abs(ex), Math.abs(ey)) + ex * 0.12;
        if (d < a) { b = a; a = d; i = n; dx = ex; dy = ey; } else if (d < b) b = d;
      }
    });
    return { i, e: b - a, dx, dy };
  };
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const { i, e, dx, dy } = face(x, y);
    const up = face(x, y - 1).i !== i, up2 = up || face(x, y - 2).i !== i;
    const tone = mix(B, i % 3 === 0 ? L : D, i % 3 === 2 ? 0.05 : 0.22);
    let c = dx + dy * 0.7 > 1.6 ? mix(tone, D, 0.6) : dx + dy < -2.4 ? mix(tone, L, 0.5) : tone;
    if (e < 0.9) c = dx + dy > 0 ? X : D;
    if (i !== 3 && i !== 5 && dx < 2.5 && dy < 0) { if (up) c = SNOW; else if (up2) c = SNOWM; }
    p.px(x, y, c);
  }
  if (!(v & CLIFF_W)) p.rect(0, 0, 1, 16, L);
  if (!(v & CLIFF_E)) { p.rect(15, 0, 1, 16, X); p.map((x, _y, c) => (x === 14 ? darken(c, 0.2) : undefined)); }
  if (!(v & CLIFF_S)) for (let x = 0; x < 16; x++) {
    const h = 2 + Math.round(1.3 + 1.3 * Math.sin((x + k * 3) * Math.PI / 8));
    p.rect(x, 16 - h, 1, h, SNOW); p.px(x, 16 - h, SNOWL); p.px(x, 15, SNOWD); if (h > 3) p.px(x, 14, SNOWM);
  }
  if (!(v & CLIFF_N)) for (let x = 0; x < 16; x++) {
    const h = 5 + Math.round(1.2 * Math.sin((x + k * 5) * Math.PI / 4));
    p.rect(x, 0, 1, h, SNOW); p.px(x, 0, SNOWL); p.px(x, h - 1, SNOWM); p.px(x, h, SNOWD); p.px(x, h + 1, X);
  }
};

// ---------------------------------------------------------------- the whale
const rib = (h: number) => (p: Pix): void => {
  const y = h - 4, s = h / 48;
  limb(p, [[8, y, 2.6], [5, y - 12 * s, 2.4], [4, y - 22 * s, 2], [6, y - 32 * s, 1.6], [11, y - 41 * s, 0.8]], BONE, SNOWL, BONED);
  p.outline('#55503f');
  for (let x = 1; x < 15; x++) { const d = Math.round(3 * Math.sin((x - 0.5) * Math.PI / 14)); p.rect(x, h - d, 1, d, x > 10 ? SNOWM : SNOW); if (d) p.px(x, h - d, SNOWL); }
};
cut('rib', 1, 3, rib(48));
cut('riblet', 1, 2, rib(32));
T.rib_stump = (p) => {
  limb(p, [[8, 13, 2.6], [7, 7, 2.4], [6.6, 5, 2]], BONE, SNOWL, BONED); p.px(5, 4, BONE); p.px(8, 3, BONED); p.px(8, 4, BONED);
  p.outline('#55503f'); p.rect(3, 13, 10, 3, SNOW); p.rect(4, 12, 8, 1, SNOWL); p.rect(3, 15, 10, 1, SNOWM);
};
T.rib_fallen = (p) => {
  limb(p, [[1, 11, 1], [6, 7, 1.8], [12, 7, 2], [15, 9, 1.8]], BONE, SNOWL, BONED); p.outline('#55503f'); p.rect(2, 13, 9, 1, SNOWM);
};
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
T.sky_cloud = (p) => {
  for (const [x, y, rx, ry] of [[5, 10, 4, 2.4], [10, 9, 4.4, 3.2], [7.5, 7.5, 3, 2.4]] as const) p.ell(x, y, rx, ry, '#dcecf2');
  p.rect(1, 11, 14, 1, '#c4dde8'); p.rect(3, 12, 9, 1, '#b2d2e2');
};
// The whole land, small and hazy: hills, woods, the lake, somebody's smoke.
cut('vista', 10, 4, (p) => {
  for (let y = 0; y < 64; y++) for (let x = 0; x < 160; x++) {
    const t = Math.min(1, y / 34), step = Math.floor(t * 5 + ((x + y) % 2) * 0.5) / 5;
    p.px(x, y, mix('#9fc6dd', '#d3e4e2', Math.min(1, step)));
  }
  const ridge = (y0: number, a: number, s: number, c: string, top: string): void => {
    for (let x = 0; x < 160; x++) {
      const y = Math.round(y0 + a * Math.sin(x / 13 + s) + a * 0.5 * Math.sin(x / 5.3 + s * 2));
      p.rect(x, y, 1, 64 - y, c); p.px(x, y, top);
    }
  };
  ridge(33, 3, 1, '#b4cfd3', '#cfe0df');
  ridge(39, 2.4, 3, '#a3c3bb', '#c0d6c8');
  ridge(45, 2, 5, '#97b99f', '#b9d0ab');
  // the lake and its river
  p.ell(74, 50, 22, 3.4, '#8fbcd4'); p.ell(72, 49.4, 18, 1.8, '#c3dfe8');
  for (let y = 51; y < 64; y++) { const x = Math.round(58 + 5 * Math.sin(y / 3.2)); p.rect(x, y, 2, 1, '#8fbcd4'); }
  for (let i = 0; i < 190; i++) {
    const x = Math.floor(hash(i, 1, 361) * 160), y = 42 + Math.floor(hash(i, 2, 361) * 21);
    if (p.get(x, y) === '#8fbcd4' || p.get(x, y) === '#c3dfe8' || Math.sin(x / 9 + y / 6) < -0.1) continue;
    p.px(x, y, '#7da48e'); p.px(x + 1, y, '#6b9484'); p.px(x, y - 1, '#9fc0a0');
  }
  for (const [x, y] of [[24, 55], [28, 56], [21, 57]] as const) { p.rect(x, y, 3, 2, '#e3d9c4'); p.rect(x, y - 1, 3, 1, '#b57a62'); }
  for (let y = 0; y < 22; y++) { const x = Math.round(26 + 2 * Math.sin(y / 3.5) + y * 0.25); p.px(x, 53 - y, y % 5 ? '#eef3ea' : '#d9e6dc'); if (y > 8) p.px(x + 1, 53 - y, '#dbe7e0'); }
});

// ---------------------------------------------------------------- shadows on snow and under ice
const DUSK = 'rgba(38,48,98,0.42)';
// The tower lies on the snow: a leaning shaft, its parapet with teeth, and the spire.
cut('towershade', 5, 8, (p) => {
  p.poly([32, 0, 80, 0, 56, 72, 8, 72], DUSK);
  p.poly([2, 72, 62, 72, 59, 84, 0, 84], DUSK);
  for (const x of [1, 14, 27, 40, 51]) p.poly([x, 84, x + 8, 84, x + 7, 89, x - 1, 89], DUSK);
  p.poly([15, 89, 47, 89, 25, 125], DUSK);
  for (const x of [8, 21, 34]) p.rect(x + 1, 84, 6, 5, null);
  p.poly([16, 84, 48, 84, 47, 89, 15, 89], DUSK);
});
T.shade = (p) => p.fill(DUSK);
cut('undership', 5, 2, (p) => {
  const c = 'rgba(28,64,112,0.55)', d = 'rgba(18,44,88,0.68)';
  p.poly([4, 16, 14, 8, 32, 4, 48, 7, 62, 13, 72, 4, 77, 6, 71, 16, 78, 27, 71, 28, 62, 20, 46, 25, 30, 27, 13, 23], c);
  p.poly([28, 25, 38, 24, 34, 31, 29, 31], c); p.poly([34, 5, 46, 7, 48, 1, 42, 0], c);
  p.poly([10, 15, 30, 9, 60, 15, 30, 20], d);
  p.rect(10, 13, 2, 2, 'rgba(228,246,250,0.75)');
});

// ---------------------------------------------------------------- the ice cutters
T.ice_hole = (p) => {
  p.rect(0, 0, 16, 16, '#d8eef3'); p.rect(2, 2, 12, 12, null);
  p.rect(1, 1, 14, 1, SNOWL); p.rect(1, 1, 1, 14, SNOWL); p.rect(2, 2, 12, 3, ICED); p.rect(2, 2, 12, 1, ICE); p.rect(2, 4, 12, 1, ICEDD);
  p.rect(2, 5, 1, 9, ICED); p.rect(13, 5, 1, 9, ICE); p.rect(3, 13, 11, 1, '#f4fffb');
};
T.saw_h = (p) => { p.rect(0, 8, 16, 1, ICED); p.rect(0, 9, 16, 1, SNOWL); for (let x = 1; x < 16; x += 4) p.px(x, 7, SNOWL); };
T.saw_v = (p) => { p.rect(8, 0, 1, 16, ICED); p.rect(9, 0, 1, 16, SNOWL); for (let y = 1; y < 16; y += 4) p.px(7, y, SNOWL); };
function cube(p: Pix, x: number, y: number, w: number, h: number, d = 4): void {
  p.rect(x, y, w, d, ICEL); p.rect(x, y + d, w, h - d, ICE); p.rect(x + w - 3, y + d, 3, h - d, ICED); p.rect(x, y + h - 1, w, 1, ICED);
  p.rect(x, y, w, 1, SNOWL); p.rect(x, y + d, w, 1, '#c9e8f2');
  p.line(x + 2, y + h - 3, x + 5, y + d + 2, SNOWL);
}
T.ice_cube = (p) => { cube(p, 1, 2, 13, 12, 5); p.outline(INK); p.rect(2, 15, 13, 1, SNOWD); };
T.ice_bits = (p) => { cube(p, 1, 7, 6, 7, 3); p.poly([9, 13, 11, 6, 15, 9, 14, 14], ICE); p.line(11, 7, 14, 9, SNOWL); p.poly([5, 4, 9, 2, 9, 5], ICEL); p.outline(INK); };
T.ice_saw = (p) => {
  cube(p, 1, 6, 13, 9, 4);
  p.outline(INK);
  p.poly([7, 1, 10, 1, 12, 11, 8, 11], '#a8b0bc'); p.line(7, 2, 8, 10, '#e4e9ee'); for (let y = 2; y < 11; y += 2) p.px(11, y, '#5e6674');
  p.rect(5, 0, 7, 2, WOOD); p.rect(5, 0, 7, 1, WOODL); p.rect(5, 2, 7, 1, WOODD);
};
cut('sledge', 2, 1, (p) => {
  cube(p, 7, 0, 10, 9, 3); cube(p, 18, 1, 10, 8, 3);
  p.rect(4, 9, 26, 2, WOOD); p.rect(4, 9, 26, 1, WOODL); for (const x of [8, 17, 26]) p.rect(x, 11, 2, 3, WOODD);
  p.rect(4, 13, 26, 2, WOODD); p.rect(4, 13, 26, 1, '#cfd6de'); p.rect(2, 11, 2, 3, WOODD); p.rect(1, 8, 2, 4, WOODD); p.px(1, 8, WOODL); p.px(2, 12, '#cfd6de');
  p.outline('#2f241f');
});
cut('sledge_over', 2, 2, (p) => {
  // on its side: the slats face us, one runner in the air, one in the snow
  p.poly([3, 27, 8, 11, 29, 9, 27, 26], WOOD);
  for (const t of [0.1, 0.4, 0.7]) { p.line(Math.round(3 + 22 * t + 1), 26, Math.round(8 + 21 * t + 1), 11, WOODD); p.line(Math.round(3 + 22 * t + 2), 26, Math.round(8 + 21 * t + 2), 11, WOODL); }
  p.rect(6, 14, 22, 2, WOODD); p.rect(5, 21, 22, 2, WOODD); p.rect(6, 14, 22, 1, WOODL); p.rect(5, 21, 22, 1, WOODL);
  limb(p, [[30, 8, 1.4], [8, 9, 1.4], [3, 6, 1.2], [2, 2, 0.8]], '#8f6a42', '#cfd6de', WOODD);
  limb(p, [[29, 27, 1.4], [4, 28, 1.4], [1, 26, 1]], '#8f6a42', '#cfd6de', WOODD);
  p.outline('#2f241f');
  for (let x = 2; x < 31; x++) { const d = Math.round(2 + Math.sin(x / 3)); p.rect(x, 32 - d, 1, d, SNOW); p.px(x, 32 - d, SNOWL); }
});
T.rope_cut = (p) => { limb(p, [[0, 10, 0.5], [4, 12, 0.5], [8, 9, 0.5], [12, 11, 0.5]], '#c9a878', '#e6cfa4', '#8f6a42'); p.px(13, 10, '#e6cfa4'); p.px(13, 12, '#e6cfa4'); p.px(14, 9, '#8f6a42'); for (let x = 1; x < 12; x++) if (p.get(x, 13) == null && p.get(x, 12)) p.px(x, 13, SNOWD); };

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

// ---------------------------------------------------------------- frozen falls
const strand = (p: Pix, f: number, y0: number, y1: number): void => {
  for (let x = 0; x < 16; x++) {
    const h = hash(x, 1, 371), ph = Math.floor(hash(x, 2, 371) * 16);
    const c = h < 0.25 ? '#4a82ad' : h < 0.6 ? '#6fa9c9' : h < 0.85 ? '#8fc4dc' : '#bfe2ec';
    for (let y = y0; y < y1; y++) { const q = (y - f * 4 + ph + 64) % 16; p.px(x, y, q < 4 && h > 0.2 ? '#eafaf8' : q < 6 ? lighten(c, 0.25) : c); }
  }
};
T.falls_body = (p, f) => strand(p, f, 0, 16);
T.falls_lip = (p, f) => { strand(p, f, 0, 16); p.rect(0, 0, 16, 5, '#75b8cd'); for (let x = 0; x < 16; x++) { p.px(x, 5 + ((x >> 1) % 2), '#eafaf8'); p.px(x, 4, '#c3e6ea'); if ((x + f * 2) % 7 < 3) p.px(x, 2, '#a9dcda'); } };
T.falls_foot = (p, f) => { strand(p, f, 0, 10); p.rect(0, 10, 16, 6, '#75b8cd'); for (let x = 0; x < 16; x++) { const h = 3 + Math.round(1.6 * Math.sin((x * 3 + f * 5) / 2)); p.rect(x, 10 - h + 2, 1, h + 1, '#f4fffb'); p.px(x, 12, '#c3e6ea'); if ((x + f * 3) % 6 === 0) p.px(x, 14, '#eafaf8'); } };
// what he sees of it when he is behind it
T.falls_veil = (p, f) => { strand(p, f, 0, 16); p.map((x, y, c) => ((x + (y >> 2)) % 4 === 1 ? null : `rgba(${parseInt(c.slice(1, 3), 16)},${parseInt(c.slice(3, 5), 16)},${parseInt(c.slice(5, 7), 16)},0.5)`)); };
const organ = (p: Pix, y0: number, tips: boolean): void => {
  // columns of ice, thick and thin, each lit from the left
  const xs = [0, 5, 8, 13, 16];
  for (let i = 0; i < 4; i++) {
    const x = xs[i]!, w = xs[i + 1]! - x, end = tips ? 9 + Math.floor(hash(i, 3, 381) * 5) : 16;
    for (let y = y0; y < end; y++) {
      const thin = tips && y > end - 5 ? Math.ceil((end - y) / 5 * w) : w;
      p.rect(x, y, thin, 1, i % 2 ? '#a9d3e6' : '#bfe0ee'); p.px(x, y, SNOWL); if (thin > 2) p.px(x + thin - 1, y, '#5f93ba'); if (thin > 3) p.px(x + thin - 2, y, '#86b6d2');
    }
    p.px(x + 1, 3 + i * 3, SNOWL);
  }
};
T.falls_ice = (p) => organ(p, 0, false);
T.falls_ice_lip = (p) => { organ(p, 0, false); for (let x = 0; x < 16; x++) { const h = 6 + Math.round(Math.sin(x * Math.PI / 4)); p.rect(x, 0, 1, h, SNOW); p.px(x, 0, SNOWL); p.px(x, h, SNOWD); } };
T.falls_ice_foot = (p) => { organ(p, 0, false); for (let x = 0; x < 16; x++) { const h = 4 + Math.round(1.6 * Math.sin(x / 2.4)); p.rect(x, 16 - h, 1, h, SNOW); p.px(x, 16 - h, SNOWL); p.px(x, 15, SNOWM); } };
T.icicle_row = (p) => organ(p, 0, true);
T.hollow = (p) => {
  p.fill('#4a5a78'); p.speckle('#5a6c8c', 0.16, 391); p.speckle('#39465f', 0.12, 392);
  for (const [x, y, w] of [[2, 4, 5], [9, 9, 5], [4, 13, 4]] as const) { p.rect(x, y, w, 1, '#6f84a6'); p.rect(x + 1, y + 1, w, 1, '#39465f'); }
};
GROUND_BASE.hollow = '#4a5a78';
T.mist = (p) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = Math.hypot((x - 7.5) / 8, (y - 7.5) / 8) + 0.25 * hash(x >> 1, y >> 1, 401);
    if (d < 1.05) p.px(x, y, `rgba(206,218,232,${d < 0.6 ? 0.85 : (x + y) % 2 ? 0.7 : 0.4})`);
  }
};
T.rope_line = (p) => {
  // a stake, a slack rope that goes on to the east, a ribbon that hangs from it
  p.rect(3, 3, 2, 11, WOOD); p.rect(3, 3, 1, 11, WOODL); p.outline('#2f241f'); p.rect(2, 2, 4, 2, SNOW); p.rect(2, 14, 5, 1, SNOWD);
  for (let x = 5; x < 16; x++) { const y = 5 + Math.round(3.4 * Math.sin((x - 5) * Math.PI / 14)); p.px(x, y, '#d9b884'); p.px(x, y + 1, '#7a5a3a'); }
  p.rect(9, 9, 2, 4, '#c4493e'); p.px(9, 9, '#e58074'); p.px(10, 13, '#c4493e'); p.px(9, 10, '#e58074');
};

// ---------------------------------------------------------------- bent by the wind
const bentPine = (p: Pix): void => {
  limb(p, [[6, 30, 1.6], [8, 24, 1.4], [13, 16, 1]], '#8f6a42', '#b58a5a', '#5f452e');
  // each tier is blown out to the right of the last
  for (const [x, y, w, h] of [[11, 24, 17, 8], [14, 18, 16, 8], [18, 12, 13, 7], [22, 7, 10, 6]] as const) {
    p.poly([x - 8, y - 1, x - 4, y - h, x + w - 8, y - h + 3, x + w - 1, y + 1, x + 2, y + 2], '#2f5d50');
    p.poly([x - 6, y - 2, x - 4, y - h, x + w - 9, y - h + 3, x + w - 6, y - h + 5, x, y - h + 3], '#f4fbfb');
    p.line(x - 6, y - 1, x + 1, y + 1, '#1f463f'); p.line(x + 1, y + 1, x + w - 3, y + 1, '#1f463f'); p.line(x - 3, y - h + 3, x + w - 8, y - h + 5, '#4f8a72');
  }
  p.outline('#17302c');
  p.rect(2, 30, 10, 2, SNOW); p.rect(3, 29, 7, 1, SNOWL); p.rect(3, 31, 9, 1, SNOWM);
};
const bentDead = (p: Pix): void => {
  const c = '#a89884', l = '#d3c6b0', d = '#5f5348';
  limb(p, [[6, 30, 2.4], [7, 22, 2], [12, 14, 1.6], [20, 9, 1.1], [30, 7, 0.6]], c, l, d);
  limb(p, [[7, 22, 1], [13, 21, 0.8], [20, 18, 0.6], [27, 18, 0.5]], c, l, d);
  limb(p, [[11, 15, 1], [13, 8, 0.8], [20, 3, 0.5]], c, l, d); limb(p, [[18, 10, 0.7], [23, 13, 0.5], [28, 13, 0.5]], c, l, d);
  limb(p, [[20, 3, 0.5], [27, 2, 0.5]], c, l, d);
  p.outline('#2f2a2c'); p.rect(2, 30, 10, 2, SNOW); p.rect(3, 31, 9, 1, SNOWM);
};
const mirrored = (f: (p: Pix) => void) => (p: Pix): void => { f(p); p.mirror(); };
cut('bentpine', 2, 2, bentPine); cut('bentpinew', 2, 2, mirrored(bentPine));
cut('bentdead', 2, 2, bentDead); cut('bentdeadw', 2, 2, mirrored(bentDead));
cut('ribbon', 2, 1, (p, f) => {
  for (let x = 0; x < 31; x++) {
    const a = x / 31, y = 4 + a * 6 + Math.sin(x / 4 - f * Math.PI / 2) * (0.6 + a * 2);
    const w = x > 27 ? 1 : 3, up = Math.cos(x / 4 - f * Math.PI / 2) > 0;
    p.rect(x, Math.round(y), 1, w, up ? '#d65a4a' : '#a83a3c'); p.px(x, Math.round(y), up ? '#f0968a' : '#d65a4a');
    if (x % 9 === 4) p.px(x, Math.round(y) + 1, '#f6d76a');
  }
  p.outline('#4a1f2a');
});

// ---------------------------------------------------------------- standing stones
const menhir = (lean: number, carved: boolean) => (p: Pix): void => {
  const L = lean;
  p.poly([2, 30, 3 + L, 6, 6 + L, 1, 11 + L, 3, 13 + L, 9, 14, 30], '#8d8a94');
  p.poly([9, 30, 10 + L, 8, 11 + L, 3, 13 + L, 9, 14, 30], '#5e5c6a');
  p.poly([2, 30, 3 + L, 6, 5 + L, 4, 5, 30], '#b9b6bd');
  p.line(7, 14, 8, 20, '#5e5c6a'); p.line(6 + L, 9, 8 + L, 11, '#6d6a78');
  if (carved) { for (const [x, y] of [[6, 13], [7, 12], [8, 12], [9, 13], [9, 14], [8, 15], [7, 15], [6, 17], [7, 18], [8, 18], [9, 17]] as const) { p.px(x + Math.round(L / 2), y, '#403d4c'); p.px(x + 1 + Math.round(L / 2), y + 1, '#c9c6cd'); } }
  p.outline('#26232f');
  // the weather comes from the north-west: snow plastered on that side
  for (let y = 2; y < 27; y++) { const t = (30 - y) / 28, x = Math.round(2 + L * t); const w = 2 + Math.round(1.4 * Math.sin(y / 2.6)) + (y < 6 ? 2 : 0); p.rect(x, y, Math.max(1, w), 1, SNOW); p.px(x, y, SNOWL); }
  p.rect(5 + L, 1, 6, 2, SNOW); p.rect(5 + L, 0, 5, 1, SNOWL);
  for (let x = 0; x < 16; x++) { const d = Math.round(1 + 2.4 * Math.sin((x + 0.5) * Math.PI / 16)); p.rect(x, 32 - d, 1, d, x > 11 ? SNOWM : SNOW); }
};
cut('menhira', 1, 2, menhir(2, false)); cut('menhirb', 1, 2, menhir(1, true)); cut('menhirc', 1, 2, menhir(-1, false));

// ---------------------------------------------------------------- Frostwick's fire
GROUND_BASE.thaw = '#7a5f4b';
T.thaw = (p, _f, v = 0) => { p.fill('#7a5f4b'); p.speckle('#6c5342', 0.14, 411 + v); p.speckle('#8d705a', 0.06, 412 + v); if (v === 1) { p.ell(9, 9, 4, 2, '#5b4a44'); p.rect(7, 8, 3, 1, '#a9c0cc'); } if (v === 2) { p.rect(4, 6, 2, 1, '#b0a090'); p.rect(4, 7, 2, 1, '#54433a'); p.rect(10, 12, 2, 1, '#b0a090'); } };
TILE_VARIANTS.thaw = 3;
cut('bonfire', 2, 2, (p, f) => {
  const s = [0, 1, 0, -1][f & 3]!, r = [0, 1, 2, 1][f & 3]!;
  // smoke, then three tongues over crossed logs
  for (let i = 0; i < 5; i++) p.ell(18 + 3 * Math.sin(i * 1.3 + f * 1.57), 1 + i * 2.2, 2.6 - i * 0.2, 1.8, 'rgba(120,122,140,0.45)');
  p.poly([3, 30, 4, 20, 7, 14 - r, 10, 19, 12 + s, 6 - r, 17 + s, 3 + r, 20, 14, 24, 10 + r, 28, 20, 29, 30], '#d9482c');
  p.poly([6, 30, 7, 21, 10, 20, 14 + s, 9 + r, 18, 16, 22, 15 + r, 26, 23, 26, 30], '#f1953e');
  p.poly([10, 30, 12, 22, 16 - s, 14 + r, 20, 21, 22, 30], '#f9d77a'); p.poly([13, 30, 16, 20 + r, 19, 30], '#fff6d0');
  p.outline('#7a2a24');
});
cut('smoke', 2, 1, (p, f) => { for (let i = 0; i < 6; i++) { const y = 15 - i * 2.6; p.ell(18 + 3.4 * Math.sin(i * 0.9 - f * 1.57), y, 2.4 + i * 0.3, 1.7, i > 3 ? 'rgba(150,152,168,0.28)' : 'rgba(120,122,140,0.42)'); } });
T.smoke_thin = (p, f) => { for (let i = 0; i < 6; i++) p.ell(8 + 2.6 * Math.sin(i * 0.9 - f * 1.57), 15 - i * 2.6, 1.8 + i * 0.3, 1.6, i > 3 ? 'rgba(120,124,144,0.30)' : 'rgba(110,114,134,0.5)'); };
T.snow_dog = (p) => {
  // built sitting up; the side towards the fire has slumped
  p.ell(8, 11.5, 5, 3.8, SNOW); p.ell(8, 6, 3.6, 3.4, SNOW); p.poly([4, 4, 5, 0, 7, 3], SNOW); p.poly([9, 3, 12, 1, 11, 5], SNOWM);
  p.rect(10, 6, 3, 3, SNOWM); p.rect(3, 6, 3, 3, SNOW); p.rect(2, 7, 2, 2, SNOW);
  p.map((x, y, c) => (x > 9 ? SNOWM : x > 11 || y > 13 ? SNOWD : c));
  p.outline('#4d6a88');
  p.px(6, 5, '#1f1a24'); p.px(9, 5, '#1f1a24'); p.rect(2, 7, 1, 1, '#1f1a24'); p.rect(5, 9, 6, 1, '#c4493e'); p.px(10, 10, '#c4493e');
  p.rect(11, 14, 5, 1, '#8fc4dc'); p.rect(10, 15, 6, 1, '#75b8cd'); p.px(13, 11, '#8fc4dc');
};
T.bridge_worn = (p) => {
  T.bridge!(p, 0);
  p.rect(6, 2, 4, 11, '#23405e'); p.rect(6, 2, 4, 2, '#15263c'); p.px(7, 8, '#6fa9c9'); p.px(8, 8, '#6fa9c9'); p.px(8, 11, '#4a82ad');
  p.rect(5, 2, 1, 11, WOODD); p.rect(10, 2, 1, 11, WOODL); p.px(9, 3, WOODL); p.px(8, 12, WOOD); p.px(7, 13, WOOD);
  p.rect(5, 0, 5, 2, null); p.px(5, 1, WOODD); p.px(9, 0, WOODL);
};

// ---------------------------------------------------------------- the cabin in the drift
T.skylight = (p) => {
  p.rect(0, 0, 16, 16, SNOW); p.rect(1, 1, 14, 13, WOODD); p.rect(1, 1, 14, 1, WOODL); p.rect(1, 1, 1, 13, WOOD);
  p.rect(3, 3, 10, 9, '#2e2530'); p.ell(8, 8, 4.6, 3.6, '#8a4f2e'); p.ell(8, 8.4, 3, 2.2, '#e59a3a');
  // the glass that is left
  p.poly([3, 3, 8, 3, 3, 8], '#cfeaf2'); p.line(3, 7, 7, 3, SNOWL); p.poly([13, 12, 13, 8, 10, 12], '#a9d3e6'); p.poly([13, 3, 13, 5, 11, 3], '#cfeaf2');
  p.rect(0, 14, 16, 2, SNOW); p.rect(0, 15, 16, 1, SNOWD); p.rect(3, 0, 6, 1, SNOWL);
};
T.dug_door = (p) => {
  p.fill('#8b5a35'); p.rect(3, 0, 10, 12, '#241d2a'); p.rect(3, 0, 10, 1, WOODD); p.rect(2, 0, 1, 12, WOODL); p.rect(13, 0, 1, 12, WOODD);
  // walls of cut snow on both sides and a trodden sill
  p.poly([0, 4, 3, 7, 4, 12, 0, 16], SNOW); p.poly([16, 3, 13, 7, 12, 12, 16, 16], SNOWM); p.line(0, 3, 3, 7, SNOWL); p.line(15, 3, 13, 7, SNOWL);
  p.rect(0, 12, 16, 4, SNOW); p.rect(4, 11, 8, 2, SNOWM); p.rect(4, 13, 8, 1, SNOWD); p.rect(0, 15, 16, 1, SNOWD);
};
T.drift_bank = (p, _f, v = 0) => {
  for (let x = 0; x < 16; x++) {
    const h = 9 + Math.round(2 * Math.sin((x + v * 6) * Math.PI / 8));
    p.rect(x, 16 - h, 1, h, SNOW); p.px(x, 16 - h, SNOWL); p.px(x, 17 - h, SNOWL); p.px(x, 14, SNOWM); p.px(x, 15, SNOWD);
  }
};
TILE_VARIANTS.drift_bank = 1;
T.lit_slit = (p, f) => { p.ell(8, 8, 4, 6, f ? 'rgba(199,125,255,0.30)' : 'rgba(199,125,255,0.20)'); p.rect(7, 4, 3, 8, '#7a4fb0'); p.rect(7, 4, 2, 8, f ? '#f0d8ff' : '#dcb4ff'); p.px(8, 3, '#b07fd0'); };

// ---------------------------------------------------------------- the glacier's toy
const CR = '#2f628c', CRL = '#f4fffb';
const crack = (...pts: readonly (readonly [number, number])[]) => (p: Pix): void => {
  for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i]!, pts[i + 1]!]; p.line(a[0] + 1, a[1], b[0] + 1, b[1], CRL); p.line(a[0], a[1], b[0], b[1], CR); }
};
T.crack_v = crack([8, 0], [5, 4], [9, 8], [6, 12], [8, 15]);
T.crack_v2 = (p) => { crack([8, 0], [10, 3], [7, 7], [11, 11], [8, 15])(p); crack([7, 7], [3, 9], [1, 13])(p); };
T.crack_ne = crack([8, 0], [6, 4], [10, 7], [15, 8]);
T.crack_sw = crack([0, 8], [4, 6], [6, 11], [8, 15]);
T.crack_tip = crack([8, 0], [10, 4], [8, 7]);
T.crack_foot = crack([7, 9], [6, 12], [8, 15]);
T.snow_mark = (p) => {
  // a ring of little stones somebody laid out
  for (const [x, y] of [[7, 3], [11, 5], [12, 9], [9, 12], [5, 12], [2, 9], [3, 5]] as const) { p.rect(x, y, 2, 2, '#8d9bb0'); p.px(x, y, '#d8e2ec'); p.rect(x, y + 2, 2, 1, SNOWD); }
};
