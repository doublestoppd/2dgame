// Animals that keep to one spot, in the poses of src/core/perchers.ts. Each of
// them stands on the lowest row of its picture. The seals lie on the rocks of
// south.ts ("sealrock1", "sealrock2") and are painted to fit them, pixel for
// pixel: a picture of 32 x 32 over the same four cells.

import { GRAZER_POSES } from '../../core/grazers';
import { PERCHER_POSES, type PercherKind, type PoseOf } from '../../core/perchers';
import { groundShadow, rim } from './creatures';
import type { Pix, SpriteDef } from './draw';
import { hen, HEN_WHITE } from './fowl';
import { limb, piece, type Tone } from './south';

const OUT = '#1f1a24';

// ---------------------------------------------------------------- the hen on the post
const whiteHen = hen(HEN_WHITE);
function henPerch(p: Pix, pose: PoseOf<'hen_perch'>): void {
  if (pose === 'flap1') return whiteHen(p, 'right', GRAZER_POSES.start);
  if (pose === 'flap2') {
    // the wings on their way down
    whiteHen(p, 'right', GRAZER_POSES.stand);
    p.poly([4, 9, 10, 9, 9, 12, 5, 15, 3, 13], HEN_WHITE.l); p.line(5, 11, 4, 13, HEN_WHITE.d); p.line(7, 11, 6, 14, HEN_WHITE.d);
    return;
  }
  whiteHen(p, 'right', pose === 'front' ? GRAZER_POSES.look : pose === 'shift' ? GRAZER_POSES.walk + 1 : GRAZER_POSES.stand);
  if (pose === 'back') {
    // the head over the shoulder
    p.rect(8, 2, 6, 7, null); p.rect(8, 5, 3, 4, HEN_WHITE.b); p.px(10, 5, HEN_WHITE.l); p.rect(8, 3, 3, 2, '#c4493e'); p.px(9, 3, null);
    p.px(8, 6, OUT); p.px(7, 7, '#e0a040'); p.px(8, 8, '#c4493e'); p.rect(10, 8, 1, 1, HEN_WHITE.b);
  }
}

// ---------------------------------------------------------------- seals
const GREY: Tone = { deep: '#3c3a46', dark: '#5a5866', base: '#7d7c88', light: '#a5a6ac', hi: '#d5d8d4' };
function seal(p: Pix, pose: PoseOf<'seal'>): void {
  const c = GREY;
  piece(p, (q) => {
    if (pose === 'up') limb(q, [28, 13, 23, 17, 16, 17, 11, 13, 10, 7], 3, 3.4, c);
    else limb(q, [28, 13, 23, 17, 16, 17, 11, 13, 10, 8], 3, 3.6, c);
    limb(q, pose === 'tail' ? [28, 14, 31, 15] : [28, 13, 30, 9], 1.6, 1.3, c);
    if (pose === 'up') {
      // the nose to the sky
      q.ell(9.5, 6, 3.8, 3.4, c.base); q.rect(8, 3, 4, 1, c.hi); q.poly([5, 2, 7, 1, 10, 4, 6, 7], c.light); q.px(6, 1, c.deep); q.px(8, 5, OUT); q.px(6, 4, c.dark); q.px(7, 6, c.dark);
    } else if (pose === 'front') {
      q.ell(10, 7, 4.2, 3.8, c.base); q.rect(8, 4, 4, 1, c.hi); q.rect(8, 8, 4, 2, c.light); q.rect(9, 8, 2, 1, OUT); q.px(7, 6, OUT); q.px(12, 6, OUT); q.px(7, 9, c.dark); q.px(12, 9, c.dark);
    } else {
      const shut = pose === 'blink' || pose.startsWith('scratch');
      q.ell(9.5, 7, 4, 3.6, c.base); q.rect(7, 4, 4, 1, c.hi); q.rect(5, 8, 4, 2, c.light); q.px(5, 8, OUT); for (const x of [8, 11]) q.px(x, 6, shut ? c.dark : OUT);
      if (shut) { q.px(8, 7, c.deep); q.px(11, 7, c.deep); }
    }
    for (const [x, y] of [[17, 15], [21, 16], [14, 18]] as const) q.px(x, y, c.dark);
    q.line(16, 19, 23, 19, c.deep);
    if (pose === 'scratch1' || pose === 'scratch2') {
      // one flipper goes up to the neck, the other holds
      q.poly([12, 17, 16, 17, 14, 21, 10, 22], c.deep);
      const y = pose === 'scratch1' ? 8 : 11;
      q.poly([15, 18, 19, 17, 18, y + 3, 15, y, 13, y + 1], c.dark); q.line(14, y + 1, 16, 16, c.hi); q.line(15, y + 1, 18, 15, c.light); q.line(13, y + 2, 14, 16, c.deep);
    } else { q.poly([12, 16, 16, 16, 15, 21, 10, 22], c.dark); q.line(12, 16, 10, 21, c.light); }
  });
}
const SAND: Tone = { deep: '#6b5a50', dark: '#94806c', base: '#c0ab90', light: '#dccbae', hi: '#f8eed4' };
function sealPup(p: Pix, pose: PoseOf<'seal_pup'>): void {
  const c = SAND, curl = pose === 'curl';
  piece(p, (q) => {
    limb(q, curl ? [5, 11, 9, 17, 17, 18, 23, 15] : [5, 14, 10, 18, 17, 18, 23, 16], 1.6, 3.6, c);
    const y = curl ? 14 : 15;
    q.ell(23.5, y, 3.6, 3.4, c.light);
    if (pose === 'front') { q.px(22, y, OUT); q.px(25, y, OUT); q.rect(23, y + 1, 2, 1, OUT); q.px(23, y + 2, c.dark); q.px(24, y + 2, c.dark); }
    else { q.px(25, y + 1, OUT); for (const x of [23, 26]) q.px(x, y - 1, pose === 'blink' || curl ? c.dark : OUT); }
    // the flipper in the air: at rest it lies on the belly's side
    limb(q, pose === 'wave1' ? [16, 17, 14, 11] : pose === 'wave2' ? [16, 17, 19, 11] : curl ? [16, 17, 20, 14] : [16, 17, 18, 12], 1.6, 1.2, c);
    if (curl) { q.px(4, 9, c.base); q.px(6, 9, c.base); }
    else if (pose === 'tail') { q.px(4, 11, c.base); q.px(3, 12, c.base); q.px(5, 12, c.base); q.px(4, 12, c.base); }
    else { q.px(4, 13, c.base); q.px(4, 16, c.base); }
  });
}

// ---------------------------------------------------------------- herons
const [H0, H1, H2, H3, BK] = ['#e8edf0', '#b9c4d0', '#8f9db0', '#5e6b82', '#26232c'];
/** On one leg, the other drawn up; the neck bent, the bill pointing down at something before its feet. 24 x 24. */
function heron(p: Pix, pose: PoseOf<'heron_fisher'>, wades: boolean): void {
  const at = (dx: number, dy: number, c: string): void => p.px(dx + 4, dy + 8, c);
  const box = (x: number, y: number, w: number, h: number, c: string): void => p.rect(x + 4, y + 8, w, h, c);
  const poly = (pts: number[], c: string): void => p.poly(pts.map((v, i) => v + (i % 2 ? 8 : 4)), c);
  const neck = (pts: readonly (readonly [number, number])[]): void => { for (const [x, y] of pts) { at(x, y, H0); at(x + 1, y, H1); } };
  /** Head and bill as at rest, moved. */
  const down = (dx: number, dy: number): void => {
    box(4 + dx, 1 + dy, 3, 2, H0); at(6 + dx, 1 + dy, BK); at(7 + dx, 1 + dy, BK); at(8 + dx, 2 + dy, BK); at(4 + dx, 2 + dy, BK);
    at(3 + dx, 3 + dy, '#f1c46a'); at(4 + dx, 3 + dy, '#e0a040'); at(2 + dx, 4 + dy, '#f1c46a'); at(3 + dx, 4 + dy, '#c98f4a'); at(2 + dx, 5 + dy, '#e0a040'); at(1 + dx, 6 + dy, '#c98f4a');
  };
  // the body
  p.ell(14.4, 16.4, 4, 2.2, H2); p.ell(13.8, 15.6, 3, 1.3, '#b4c0cf'); poly([11, 7.4, 16, 9.4, 15, 11, 11, 10], H3); at(12, 8, H2);
  const tall = pose === 'up' || pose === 'back' || pose === 'gulp';
  if (tall) {
    neck([[7, 8], [6, 7], [6, 6], [6, 5], [7, 4], [7, 3], [7, 2], [7, 1], [7, 0]]);
    if (pose === 'back') { box(7, -2, 3, 2, H0); at(6, -2, BK); at(7, -2, BK); at(5, -1, BK); at(9, -1, BK); box(10, -1, 4, 1, '#f1c46a'); box(10, 0, 2, 1, '#c98f4a'); }
    else {
      box(5, -2, 3, 2, H0); at(7, -2, BK); at(8, -2, BK); at(9, -1, BK); at(5, -1, BK);
      if (pose === 'up') { box(1, -1, 4, 1, '#f1c46a'); box(3, 0, 2, 1, '#c98f4a'); }
      else { at(4, -2, '#f1c46a'); at(3, -3, '#f1c46a'); at(4, -1, '#c98f4a'); at(2, -4, '#e0a040'); at(1, -4, '#f4fbff'); at(0, -5, '#9fc3d6'); at(2, -5, '#9fc3d6'); }
    }
  } else if (pose === 'low') { neck([[7, 8], [6, 8], [5, 7], [4, 7]]); down(-2, 5); }
  else if (pose === 'stab') {
    neck([[7, 8], [6, 9], [5, 9], [4, 10], [3, 11], [2, 11]]); box(0, 11, 3, 2, H0); at(2, 11, BK); at(3, 11, BK); at(0, 12, BK); at(-1, 13, '#f1c46a'); at(0, 13, '#e0a040'); at(-2, 14, '#e0a040');
  } else { neck([[7, 8], [6, 7], [6, 6], [7, 5], [7, 4], [7, 3], [6, 2]]); down(0, 0); }
  if (pose === 'wings') {
    poly([8, 9, 9, 2, 12, -3, 17, -6, 18, -2, 15, 5, 14, 10], H2); poly([13, 0, 17, -6, 18, -2, 15, 5], H3); poly([9, 8, 10, 2, 12, -2, 13, 2, 12, 8], '#b4c0cf');
  }
  p.outline(OUT);
  // the legs, thin and without a rim
  box(9, 11, 1, 5, '#b07a3c'); at(8, 15, '#b07a3c');
  if (pose === 'foot') { at(8, 11, '#8a5c2e'); at(7, 12, '#8a5c2e'); at(7, 13, '#8a5c2e'); at(6, 14, '#8a5c2e'); }
  else { at(10, 11, '#b07a3c'); at(11, 12, '#8a5c2e'); at(10, 13, '#8a5c2e'); at(10, 15, '#8a5c2e'); }
  if (!wades) return;
  // up to the shins in the water, with a ring round them (and one round the bill)
  p.rect(0, 22, 24, 2, null);
  const ring = (cx: number, r: number): void => { for (let x = -r; x <= r; x++) if (Math.abs(x) !== r - 2) p.px(cx + x, 22 + (Math.abs(x) < r - 1 ? 1 : 0), Math.abs(x) % 3 ? '#a9d6e8' : '#f0fbf6'); };
  ring(13, 5);
  if (pose === 'stab') { ring(3, 3); p.px(1, 19, '#f0fbf6'); p.px(5, 20, '#f0fbf6'); p.px(0, 21, '#a9d6e8'); }
}

// ---------------------------------------------------------------- gulls
/** 24 x 16, looking right. */
function gull(p: Pix, pose: PoseOf<'gull'> | PoseOf<'gull_post'>): void {
  const [W, G, D] = ['#f4f4ee', '#a3adb8', '#33313b'];
  const at = (x: number, y: number, c: string): void => p.px(x + 4, y, c);
  const box = (x: number, y: number, w: number, h: number, c: string): void => p.rect(x + 4, y, w, h, c);
  const poly = (pts: number[], c: string): void => p.poly(pts.map((v, i) => v + (i % 2 ? 0 : 4)), c);
  const up = pose === 'fly1' || pose === 'wings1', wide = pose === 'fly2' || pose === 'wings2', air = pose === 'fly1' || pose === 'fly2';
  poly([3, 9, 6, 7, 11, 7, 12, 10, 10, 13, 6, 13], W); box(7, 12, 4, 1, '#c9cfd2');
  if (up) { poly([4, 9, 3, 4, 0, 0, 5, 1, 9, 5, 9, 9], G); poly([0, 0, 5, 1, 4, 3, 2, 3], D); box(5, 6, 3, 1, '#c6ced6'); at(2, 10, W); at(1, 10, W); }
  else if (wide) { poly([9, 8, 4, 8, -2, 10, -4, 13, 2, 13, 8, 11], G); poly([-2, 10, -4, 13, 0, 13, 1, 10], D); box(3, 9, 5, 1, '#c6ced6'); }
  else { poly([1, 11, 4, 8, 9, 8, 9, 11, 5, 12], G); box(4, 8, 4, 1, '#c6ced6'); at(1, 11, D); at(2, 11, D); at(2, 10, '#5a5966'); }
  const R = '#f1a64e', S = '#c4493e';
  if (pose === 'back' || pose === 'preen') {
    const y = pose === 'preen' ? 5 : 3;
    box(9, y, 3, 4, '#ffffff'); at(10, y + 1, OUT); box(7, y + 2, 2, 1, R);
    if (pose === 'preen') at(6, y + 3, R);
  } else if (pose === 'front') { box(9, 3, 4, 4, '#ffffff'); at(9, 4, OUT); at(12, 4, OUT); box(10, 5, 2, 1, R); at(11, 6, S); }
  else if (pose === 'peck') { box(10, 6, 3, 3, W); box(11, 8, 3, 4, '#ffffff'); at(13, 10, OUT); at(14, 12, R); at(14, 13, R); at(13, 12, S); }
  else if (pose === 'cry') { box(10, 2, 3, 5, '#ffffff'); at(12, 3, OUT); at(13, 3, R); at(14, 2, R); at(13, 5, R); at(14, 6, R); }
  else if (air) { box(11, 5, 4, 3, '#ffffff'); at(14, 6, OUT); box(15, 7, 2, 1, R); }
  else { box(10, 3, 3, 4, '#ffffff'); at(12, 4, OUT); box(13, 5, 2, 1, R); at(14, 6, S); }
  p.outline(OUT);
  // one foot, the other tucked up; both when it walks
  const F = '#e0a040';
  if (air) return;
  if (pose === 'step1') { at(6, 14, F); at(6, 15, F); at(9, 14, F); at(10, 15, F); }
  else if (pose === 'step2') { at(7, 14, F); at(8, 15, F); at(9, 14, F); }
  else { at(8, 13, F); at(8, 14, F); at(8, 15, F); at(9, 15, F); }
}

const PERCHED: { [K in PercherKind]: { w: number; h: number; paint(p: Pix, pose: PoseOf<K>): void } } = {
  hen_perch: { w: 16, h: 16, paint: (p, pose) => { henPerch(p, pose); rim(p); } },
  seal: { w: 32, h: 32, paint: seal },
  seal_pup: { w: 32, h: 32, paint: sealPup },
  heron: { w: 24, h: 24, paint: (p, pose) => heron(p, pose, false) },
  heron_fisher: { w: 24, h: 24, paint: (p, pose) => heron(p, pose, true) },
  gull: { w: 24, h: 16, paint: (p, pose) => { gull(p, pose); if (!pose.startsWith('fly')) groundShadow(p, 11, 4); } },
  gull_post: { w: 24, h: 16, paint: gull },
};

export function registerPerched(reg: Record<string, SpriteDef>): void {
  for (const [kind, { w, h, paint }] of Object.entries(PERCHED)) {
    const poses = PERCHER_POSES[kind as PercherKind];
    reg[`critter:${kind}`] = { w, h, frames: poses.length, paint: (p, f) => (paint as (p: Pix, pose: string) => void)(p, poses[f]!) };
  }
}
