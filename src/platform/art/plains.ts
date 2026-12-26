// Pictures of region 3, the crossroads and the plains: the great mill, sheep, a
// hare, white water (more of them in fields.ts). Large pictures are painted whole and cut into tiles <name>_<column><row>
// (sizes in src/core/tileset.ts, PLAINS_PICTURES).

import { PLAINS_PICTURES } from '../../core/tileset';
import { groundShadow, rim } from './creatures';
import { hash, K, Pix } from './draw';
import { growth } from './growth';
import { OBJECTS } from './objects';
import { birchFoot } from './fields';
import { TILE_PAINTERS as T, TILE_VARIANTS } from './tiles';
import { paintMasonry } from './tiles_buildings';

const WOOD = '#a5784c', WOODL = '#d2a877', WOODD = '#6b4a2f', WOODK = '#46301f';
const CREAM = '#f8eccc', LIME = '#e6d5a1', LIMED = '#c9b488', LIMEK = '#9f8a62';
const ROCK = '#99958b', ROCKL = '#c4bfae', ROCKD = '#6f6b66', ROCKK = '#4a4748';

function large(name: string, paint: (p: Pix, f: number) => void): void {
  const [, w, h, frames = 1] = PLAINS_PICTURES.find(([id]) => id === name)!;
  const whole = Array.from({ length: frames }, (_, f) => { const p = new Pix(w * 16, h * 16); paint(p, f); return p; });
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    T[`${name}_${i}${j}`] = (p, f) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, whole[f % frames]!.get(i * 16 + x, j * 16 + y)); };
  }
}
const shade = (p: Pix, x: number, y: number, w: number): void => { for (let i = 0; i < w; i++) if (p.get(x + i, y) === null) p.px(x + i, y, 'rgba(21,15,31,0.28)'); };

// ---------------------------------------------------------------- the great mill
large('mill', (p, f) => {
  // a stout tower on a stone foot
  p.poly([17, 60, 22, 24, 42, 24, 47, 60], LIME);
  for (let y = 24; y < 60; y++) {
    const l = Math.round(22 - ((y - 24) * 5) / 36), r = Math.round(42 + ((y - 24) * 5) / 36);
    p.rect(l, y, 2, 1, CREAM);
    p.rect(r - 9, y, 9, 1, LIMED);
    p.rect(r - 3, y, 3, 1, LIMEK);
    if (y % 6 === 0) for (let x = l + 2; x < r - 2; x++) if (hash(x >> 2, y, 5) < 0.45) p.px(x, y, LIMED);
  }
  p.rect(16, 57, 32, 5, ROCK); p.rect(16, 57, 32, 1, ROCKL); p.rect(16, 61, 32, 1, ROCKK); for (const x of [22, 30, 38, 44]) p.rect(x, 58, 1, 3, ROCKD);
  // the cap
  p.poly([19, 25, 32, 6, 45, 25], '#8c3a34'); p.poly([19, 25, 32, 6, 33, 25], '#b8493c'); p.line(31, 8, 21, 23, '#e0735a'); p.rect(19, 25, 26, 2, '#5e2a2c');
  for (const y of [13, 18, 22]) for (let x = 20; x < 44; x++) if (p.get(x, y) !== null && x % 3 === 0) p.px(x, y, '#6e2f2e');
  // door and windows
  p.rect(27, 46, 11, 12, WOODK); p.rect(28, 47, 9, 11, WOODD); p.rect(32, 47, 1, 11, WOODK); p.rect(28, 47, 1, 11, WOOD); p.rect(26, 45, 13, 1, WOODL); p.px(35, 52, '#e0c070');
  p.rect(21, 58, 23, 1, ROCKL);
  for (const [x, y] of [[23, 34], [38, 34], [30, 38]] as const) { p.rect(x, y, 4, 5, WOODK); p.rect(x + 1, y + 1, 2, 3, '#4a6fa5'); p.px(x + 1, y + 1, '#abdcd8'); }
  // Three sails; of the fourth only a splintered spar is left.
  const [cx, cy] = [32, 23];
  for (let a = 0; a < 4; a++) {
    const an = (Math.PI / 2) * a + (f ? Math.PI / 4 : 0.12);
    const [ax, ay] = [Math.sin(an), -Math.cos(an)];
    const [bx, by] = [-ay, ax];
    const gone = a === 1;
    if (!gone) for (let t = 6; t <= 20; t += 0.5) for (let j = 1.5; j <= 7.5; j += 0.5) {
      const edge = j >= 7 || t >= 19.5 || Math.round(t) % 5 === 2;
      p.px(cx + ax * t + bx * j, cy + ay * t + by * j, edge ? '#a8895c' : j > 5 ? '#e0cfa4' : CREAM);
    }
    for (let t = 0; t <= (gone ? 9 : 20); t += 0.5) { p.px(cx + ax * t, cy + ay * t, WOODD); p.px(cx + ax * t + bx, cy + ay * t + by, WOODK); }
    if (gone) p.px(cx + ax * 10 + bx * 2, cy + ay * 10 + by * 2, WOODL);
  }
  p.ell(cx, cy, 2.6, 2.6, WOODK); p.rect(cx - 1, cy - 1, 2, 2, '#e0c070');
  p.outline();
  shade(p, 18, 63, 34);
});

// The sail that is missing up there.
large('sail', (p) => {
  // it lies on its spar: a lattice of laths, half of its cloth still on it, one corner torn loose
  const at = (t: number, j: number): [number, number] => [3 + t * 0.97 - j * 0.24, 28 - t * 0.27 - j * 0.93];
  for (let t = 5; t <= 26; t += 0.4) for (let j = 1.5; j <= 13; j += 0.4) {
    const [x, y] = at(t, j), torn = t > 17 + Math.sin(j * 0.9) * 1.6 || (t < 10 && j > 9 + Math.sin(t) * 1.2), lath = Math.abs(j - 7) < 0.45 || j > 12.4 || Math.abs((t - 5) % 7) < 0.55 || t > 25.4;
    if (lath) p.px(x, y, j > 12.4 || t > 25.4 ? WOODL : '#a8895c');
    else if (!torn) p.px(x, y, j > 9 ? '#fbf6e2' : (t - 5) % 7 > 5.6 ? '#d5c69e' : j < 3 ? '#e0cfa4' : CREAM);
  }
  for (let t = -1; t <= 28; t += 0.4) { const [x, y] = at(t, 0.6); p.px(x, y - 1, WOODL); p.px(x, y, WOODD); p.px(x, y + 1, WOODK); }
  // the loose corner has blown over the spar
  p.poly([17, 23, 24, 21, 26, 26, 22, 25, 20, 28], CREAM); p.line(18, 23, 24, 21, '#fbf6e2'); p.line(20, 27, 25, 25, '#c9b98e');
  p.outline();
  shade(p, 4, 30, 24);
});

// ---------------------------------------------------------------- white water
T.foam = (p, f, v = 0) => {
  const y = v === 1 ? 9 : 6;
  for (let i = 0; i < 3; i++) {
    const o = (f * 2 + i * 5) % 8, yy = y + (i - 1) * 4;
    for (let x = 0; x < 13 - i * 2; x++) { const h = x < 3 ? 2 : 1; p.rect((x + o) % 16, yy + Math.round(Math.sin((x + o) * 0.9)), 1, h, x % 5 === 4 ? '#abdcd8' : '#f4fffb'); }
  }
  for (let i = 0; i < 5; i++) p.px((hash(i, v, 81) * 16 + f * 3) % 16, hash(i, v, 82) * 16, '#ffffff');
};
TILE_VARIANTS.foam = 2;
// ---------------------------------------------------------------- creatures that belong to the toys
T.sheep = (p, _f, v = 0) => {
  for (const x of [4, 6, 10, 12]) p.rect(x, 12, 1, 3, '#3b3640');
  for (const [x, y, r] of [[5, 8, 3.4], [9, 7, 3.7], [12, 9, 3], [8, 10, 3.6]] as const) p.ball(x, y, r, r * 0.85, '#f1ede0', '#c4bba6', '#ffffff');
  p.ell(3, 8, 2.1, 2.6, '#4a4048'); p.px(2, 7, '#ffffff'); p.px(1, 6, '#4a4048'); p.px(5, 6, '#4a4048'); p.px(2, 5, '#f1ede0'); p.px(3, 5, '#f1ede0');
  if (v === 1) p.mirror();
  p.outline();
  shade(p, 2, 15, 12);
};
TILE_VARIANTS.sheep = 2;
T.hare = (p) => {
  // on top of the wall, in its corner: the wall is drawn with him and goes on up and to the right
  paintMasonry(p, { m: 6, ruin: false, west: 'end', east: 'on', cornerW: false, cornerE: false, look: 1 });
  const q = new Pix(16, 16);
  q.ell(8.5, 10, 4, 3.8, '#b98d5c'); q.ell(5.5, 6.5, 2.4, 2.2, '#b98d5c'); q.rect(5, 0, 1, 5, '#b98d5c'); q.rect(7, 1, 1, 5, '#8f6a42'); q.px(5, 0, '#4a3a2c'); q.px(7, 1, '#4a3a2c');
  q.px(4, 6, K); q.ell(8, 11, 2, 2, '#e6cfa0'); q.rect(12, 10, 2, 2, '#f8eccc'); q.rect(5, 13, 6, 1, '#8f6a42'); q.px(3, 7, '#f1a6b4');
  q.outline();
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = q.get(x, y); if (c) p.px(x, y, c); }
};

// ---------------------------------------------------------------- field things
T.ruts = (p) => { for (let y = 0; y < 16; y++) for (const x of [0, 13]) { const w = hash(y >> 2, x, 91) < 0.4 ? 1 : 0; p.rect(x + w, y, 2, 1, '#c4aa74'); p.px(x + w + 2, y, '#efe0b4'); } for (const [x, y] of [[6, 4], [8, 11]] as const) { p.px(x, y, '#7fae58'); p.px(x + 1, y - 1, '#a5c46e'); p.px(x + 2, y, '#7fae58'); } };
T.kite_string = (p) => { for (let x = 0; x < 16; x++) p.px(x, 5 + Math.round(Math.sin((Math.PI * x) / 15) * 2), '#fff6e0'); for (const [x, y, c] of [[4, 8, '#c4493e'], [11, 8, '#4a8db5']] as const) { p.rect(x - 1, y, 3, 2, c); p.px(x, y + 2, c); } };

// ---------------------------------------------------------------- what the wand knocks apart, each with its own look
type Paint = (p: Pix) => void;
const brush = (look: string, paint: Paint): void => { OBJECTS[`obstacle:brush:${look}`] = { w: 16, h: 16, frames: 1, paint: (p) => { paint(p); rim(p); groundShadow(p, 8, 7); } }; };
OBJECTS['obstacle:brush:sheaf'] = { w: 16, h: 16, frames: 1, paint: (p) => T.sheaf_grey!(p, 0) };
brush('hollow', (p) => birchFoot(p, true));
for (const look of ['drift', 'weeds']) OBJECTS[`obstacle:brush:${look}`] = { w: 16, h: 16, frames: 1, paint: (p) => { const q = growth(`obstacle:brush:${look}`, 1, 1, 2); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, q.get(x + 4, y + 8)); } };

