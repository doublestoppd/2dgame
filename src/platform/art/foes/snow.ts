// Creatures of the snowfields.
import { hash, K, type Pix } from '../draw';
import { GOLD, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

const SNOW = tone('#dfeaf2');
const BLUE = '#a9c2d6';
const DEEP = '#5f7a98';
// ------------------------------------------------------------- drift hare
const HARE = { b: '#eef4f8', d: BLUE, l: '#ffffff' };
const ears = (p: Pix, x: number, y: number, back: number, len = 9): void => {
  p.poly([x, y, x - 1 + back, y - len, x + 2 + back, y - len + 1, x + 3, y], HARE.b);
  p.poly([x + 3, y, x + 3 + back * 1.3, y - len + 1, x + 6 + back * 1.3, y - len + 3, x + 6, y + 1], BLUE);
  p.poly([x + 1, y, x + 0.4 + back, y - len + 3, x + 1.6 + back, y - len + 3, x + 2.4, y], '#e8a0a0');
  p.rect(x - 1 + back, y - len, 3, 2, K);
  p.rect(x + 3 + back * 1.3, y - len + 1, 3, 2, K);
};
/** The little wall it has packed. */
function wall(p: Pix, low: boolean): void {
  const t = low ? 17 : 13;
  p.poly([1, 22, 2, t + 2, 5, t, 12, t, 18, t + 1, 21, t + 3, 21, 22], SNOW.b);
  p.map((x, y, c) => (c === SNOW.b ? (y > 19 || x > 18 ? BLUE : y < t + 2 && x < 12 ? '#ffffff' : undefined) : undefined));
  for (const [x, y] of [[6, 17], [12, 16], [16, 19], [9, 20]] as const) if (y > t) p.rect(x, y, 3, 1, BLUE);
}
function hare(p: Pix, q: string): () => void {
  if (q === 'hidden' || q === 'hidden2') {
    const o = q === 'hidden2' ? 2 : 0;
    ears(p, 8, 14, o, 10);
    wall(p, false);
    return () => { p.px(4, 16, WHITE); };
  }
  const behind = q.startsWith('wall');
  const pose = behind ? q.slice(5) : q;
  const wet = pose === 'wet';
  const body = wet ? { b: '#b8c4d0', d: DEEP, l: HARE.b } : HARE;
  // Turned round, hind legs drawn up or shot out.
  const turned = pose === 'wind' || pose === 'wind2' || pose === 'kick';
  if (pose === 'dig') {
    p.ball(13, 17, 6, 4.4, body.b, body.d, body.l);
    p.ell(20, 14, 2, 2, '#ffffff');
    ears(p, 5, 17, 5, 7);
    p.ell(6, 19, 4, 3, HARE.b);
    return () => { for (const [x, y] of [[1, 15], [4, 12], [0, 19], [9, 12]] as const) p.rect(x, y, 2, 1, WHITE); p.rect(1, 20, 7, 2, SNOW.b); p.px(4, 18, K); };
  }
  const dy = pose === 'walk' ? -2 : pose === 'hurt' || wet ? 1 : 0;
  const s = turned ? 1 : 0;
  if (turned) {
    p.ball(12, 14, 6.4, 5, body.b, body.d, body.l);
    p.ball(17, 11, 3.6, 3.4, body.b, body.d, body.l);
    ears(p, 17, 9, 3, 7);
    p.ell(8, 9.6, 2.2, 2.2, '#ffffff');
    if (pose === 'kick') { p.poly([8, 14, 0, 11, 0, 14, 8, 18], body.b); p.poly([8, 17, 1, 17, 1, 19, 8, 19], body.d); } else { p.ell(7, 17, 3.6, 3, body.b); p.rect(3, 19, 6, 2, body.d); if (pose === 'wind2') p.rect(3, 15, 3, 3, body.b); }
    p.rect(15, 19, 3, 2, body.d);
  } else {
    p.ball(13, 15 + dy, 7, 5, body.b, body.d, body.l);
    p.ell(20, 13 + dy, 2, 2, '#ffffff');
    p.ball(6, 12 + dy, 4, 3.6, body.b, body.d, body.l);
    const flat = pose === 'push' || pose === 'push2' || pose === 'duck' || pose === 'hurt';
    ears(p, 6, 10 + dy, flat ? 6 : pose === 'walk' ? 4 : wet ? 3 : 1, wet ? 6 : flat ? 6 : 9);
    if (pose === 'walk') { p.poly([14, 17, 21, 19, 20, 21, 12, 19], body.d); p.rect(4, 17, 2, 3, body.b); }
    else { p.poly([10, 18, 17, 18, 18, 21, 9, 21], body.d); p.rect(5, 18, 2, 3, body.b); if (pose.startsWith('push')) p.rect(0, pose === 'push' ? 13 : 14, 5, 2, body.b); }
  }
  if (behind) wall(p, true);
  void s;
  return () => {
    const [ex, ey] = turned ? [18, 10] : [5, 11 + dy];
    if (pose === 'hurt') p.rect(ex - 1, ey, 2, 1, K); else { p.px(ex, ey, K); p.px(ex, ey + 1, K); p.px(ex + 1, ey, WHITE); }
    if (!turned) { p.px(2, 12 + dy, '#e8a0a0'); if (wet) for (const [x, y] of [[4, 18], [9, 21], [16, 20], [1, 15]] as const) p.px(x, y, '#75b8dc'); }
    if (pose === 'wind2') { p.rect(1, 16, 3, 3, WHITE); p.px(0, 14, WHITE); p.px(3, 18, BLUE); }
    if (pose === 'kick') for (const [x, y] of [[2, 9], [4, 20], [1, 21]] as const) p.px(x, y, WHITE);
  };
}

// --------------------------------------------------------------- post owl
const OWL = tone('#e8eef4');
const SHADE = tone('#8fa4bc');
const POST = tone('#7d6b5f');
function owl(p: Pix, q: string): void | (() => void) {
  if (q === 'hidden') {
    p.rect(11, 10, 6, 13, POST.b);
    p.rect(11, 10, 2, 13, POST.l);
    p.rect(15, 10, 2, 13, POST.d);
    p.rect(13, 13, 1, 7, POST.dd);
    p.ell(14, 9, 5, 3.4, OWL.b);
    p.rect(10, 7, 5, 1, WHITE);
    p.rect(11, 11, 6, 1, SHADE.b);
    return;
  }
  const raised = q === 'wind' || q === 'wind2';
  const fly = raised || q === 'attack' || q === 'attack2';
  const y = q.startsWith('attack') ? 3 : raised ? 1 : q === 'walk' ? 1 : q === 'hurt' ? 3 : 0;
  if (raised) {
    const o = q === 'wind2' ? 2 : 0;
    p.poly([10, 10, 1 + o, 1, 0 + o, 8, 4, 14, 10, 16], OWL.b);
    p.poly([18, 10, 27 - o, 1, 28 - o, 8, 24, 14, 18, 16], SHADE.b);
    for (const [x, v] of [[3, 5], [4, 8], [6, 11]] as const) { p.px(x, v, SHADE.b); p.px(x + 1, v + 1, SHADE.b); p.px(27 - x, v, SHADE.d); }
  }
  if (q.startsWith('attack')) {
    const o = q === 'attack2' ? 3 : 0;
    p.poly([10, 8, 0, 10 - o, 2, 14 - o, 10, 15], OWL.b);
    p.poly([18, 8, 28, 10 - o, 26, 14 - o, 18, 15], SHADE.b);
  }
  p.ball(14, 14 + y, 5.6, 7 - (q === 'hurt' ? 1.6 : 0), OWL.b, SHADE.b, '#ffffff');
  for (const [x, v] of [[12, 14], [15, 13], [13, 17], [16, 16], [11, 16]] as const) p.px(x, v + y, SHADE.b);
  p.ball(14, 7 + y, 5.8, 4.8, OWL.b, SHADE.b, '#ffffff');
  p.rect(9, 2 + y, 1, 2, OWL.b);
  p.rect(18, 2 + y, 1, 2, SHADE.b);
  if (!fly) {
    const o = q === 'walk' ? 2 : 0;
    p.poly([9, 11 + y, 7 - o, 19 - o, 10, 20], SHADE.l);
    p.poly([19, 11 + y, 21 + o, 19 - o, 18, 20], SHADE.b);
  }
  const feet = q.startsWith('attack') ? 20 : 21;
  p.rect(11, feet, 2, 2, '#c8963e');
  p.rect(16, feet, 2, 2, '#c8963e');
  if (q.startsWith('attack')) for (const x of [10, 13, 15, 18]) p.px(x, 22, K);
  if (q === 'wetcap') p.rect(10, 3, 8, 2, SHADE.d);
  return () => {
    if (q === 'turned') { p.rect(12, 5, 5, 1, SHADE.b); p.rect(13, 8, 4, 1, SHADE.b); return; }
    if (q === 'peek') { for (const x of [8, 10]) p.px(x, 6, K); }
    for (const x of [10, 15]) {
      if (q === 'hurt' || q === 'dazzled') { p.rect(x, 7 + y, 3, 1, K); continue; }
      p.rect(x, 5 + y, 3, 3, fly ? '#ffb03a' : GOLD);
      p.rect(x + 1, 6 + y, 1, fly ? 1 : 2, K);
    }
    p.px(14, 8 + y, '#c8763e');
    p.px(14, 9 + y, '#c8763e');
    p.px(13, 8 + y, '#e09a3a');
    if (raised) for (const [x, v] of [[7, 18], [21, 17], [5, 21]] as const) p.px(x, v, WHITE);
  };
}

// ------------------------------------------------------------ floe tusker
const HIDE = tone('#7f8fa8');
const ICE = tone('#cfeef8');
const MUZZLE = tone('#c9b8b0');
const rime = (p: Pix, from: number, to: number): void => {
  for (let x = from; x < to; x++) {
    let y = 0;
    while (y < 20 && !p.get(x, y)) y++;
    if (hash(x, 2, 5) < 0.75) p.px(x, y, '#ffffff');
    if (hash(x, 3, 5) < 0.4) p.px(x, y + 1, ICE.b);
  }
};
function tusker(p: Pix, q: string): () => void {
  if (q.startsWith('front') || q === 'back' || q === 'back_walk') {
    const back = q.startsWith('back');
    const up = q === 'front_wind' ? 3 : 0;
    const flat = q === 'front_attack' || q === 'front_stuck' ? 3 : 0;
    const w = q.endsWith('walk') ? 1 : 0;
    p.poly([6, 19 - w, 1, 21, 3, 22, 10, 21], HIDE.d);
    p.poly([28, 19 + w, 33, 21, 31, 22, 24, 21], HIDE.d);
    p.ball(17, 15 + flat * 0.6, 11, 6.6 - flat * 0.5, HIDE.b, HIDE.d, HIDE.l);
    if (back) {
      p.poly([12, 19, 8, 22, 15, 22], HIDE.d);
      p.poly([22, 19, 26, 22, 19, 22], HIDE.d);
      p.ball(17, 9, 6, 4.6, HIDE.b, HIDE.d, HIDE.l);
      rime(p, 9, 25);
      return () => p.line(17, 12, 17, 18, HIDE.d);
    }
    p.ball(17, 9 - up + flat, 7, 6, HIDE.b, HIDE.d, HIDE.l);
    if (up) p.poly([11, 9, 23, 9, 24, 18, 10, 18], HIDE.b);
    rime(p, 10, 25);
    p.ball(14.4, 12 - up + flat, 3, 2.6, MUZZLE.b, MUZZLE.d, MUZZLE.l);
    p.ball(19.6, 12 - up + flat, 3, 2.6, MUZZLE.b, MUZZLE.d, MUZZLE.l);
    const ty = 14 - up + flat;
    for (const x of [12, 20]) p.poly([x, ty, x + 3, ty, x + 2, Math.min(22, ty + 7), x + 1, Math.min(22, ty + 7)], ICE.b);
    return () => {
      for (const x of [13, 20]) { p.px(x, 7 - up + flat, K); p.px(x, 8 - up + flat, K); }
      p.rect(16, 10 - up + flat, 2, 1, K);
      if (q === 'front_attack') { p.rect(1, 20, 3, 1, '#ffffff'); p.rect(30, 19, 3, 1, '#ffffff'); }
      if (q === 'front_stuck') p.rect(10, 21, 14, 1, '#75b8dc');
    };
  }
  if (q === 'roll' || q === 'roll2') {
    // On its side, both flippers in the air.
    const o = q === 'roll2' ? 2 : 0;
    p.ball(18, 16, 13, 5, '#a8b4c8', HIDE.d, HIDE.l);
    p.poly([13, 13, 11 + o, 5, 14 + o, 5, 17, 12], HIDE.d);
    p.poly([22, 13, 23 + o, 6, 26 + o, 7, 26, 13], HIDE.d);
    p.ball(6, 15, 5, 4.6, HIDE.b, HIDE.d, HIDE.l);
    p.ball(4, 17, 3, 2.4, MUZZLE.b, MUZZLE.d, MUZZLE.l);
    p.poly([4, 14, 0, 10, 1, 9, 6, 13], ICE.b);
    p.poly([30, 16, 33, 12, 33, 20], HIDE.d);
    return () => { p.rect(6, 13, 2, 1, K); p.line(12, 17, 26, 17, '#c8d0dc'); if (o) p.rect(9, 21, 18, 1, WHITE); };
  }
  const low = q === 'attack' || q === 'stuck' || q === 'sleep' || q === 'sleep2';
  const nap = q.startsWith('sleep');
  const y = low ? 4 : q === 'wind' ? -2 : q === 'wind2' ? -3 : q === 'walk' ? -1 : q === 'hurt' ? 2 : 0;
  const puff = q === 'sleep2' ? 0.8 : 0;
  // The body: a long low hill.
  p.ball(20, 14 + (low ? 2 : 0) - puff, 11.5, (low ? 5 : 6) + puff, HIDE.b, HIDE.d, HIDE.l);
  p.poly([29, 15, 33, 12, 33, 20, 28, 19], HIDE.d);
  p.line(33, 16, 30, 16, HIDE.dd);
  p.ball(10, 10 + y, 7, 6.4, HIDE.b, HIDE.d, HIDE.l);
  if (q.startsWith('wind')) p.poly([5, 12, 15, 8, 18, 20, 9, 20], HIDE.b);
  p.poly([14, 16, 19, 16, low ? 21 : 13, 20, low ? 25 : 11, 21, 10, 20], HIDE.d);
  for (const [x, v] of [[18, 11], [22, 10], [26, 13], [22, 15]] as const) p.rect(x, v + (low ? 3 : 0), 2, 1, HIDE.d);
  p.ball(6, 11 + y, 4, 3, MUZZLE.b, MUZZLE.d, MUZZLE.l);
  const ty = 12 + y;
  if (q === 'stuck' || nap) { p.rect(2, 15, 2, 6, ICE.b); p.rect(7, 15, 2, 6, ICE.b); } else if (low) p.poly([3, ty, 0, ty + 2, 0, ty + 4, 6, ty + 3], ICE.b);
  else {
    p.poly([2, ty, 5, ty, 3, ty + 8, 2, ty + 8], ICE.b);
    p.poly([7, ty, 10, ty, 8, ty + 8, 7, ty + 8], ICE.b);
    p.px(2, ty + 2, '#ffffff');
    p.px(7, ty + 2, '#ffffff');
  }
  rime(p, 12, 28);
  return () => {
    if (nap || q === 'hurt') p.rect(7, 8 + y, 3, 1, K); else { p.px(8, 7 + y, K); p.px(8, 8 + y, K); p.px(9, 7 + y, WHITE); }
    p.px(4, 9 + y, K);
    p.px(6, 9 + y, K);
    p.px(3, 11 + y, MUZZLE.dd);
    p.px(8, 11 + y, MUZZLE.dd);
    if (q === 'attack') for (const [x, v] of [[31, 21], [28, 20], [1, 20], [33, 19]] as const) p.rect(x, v, 2, 1, '#ffffff');
    if (q === 'stuck') { p.rect(1, 20, 9, 1, '#75b8dc'); p.px(0, 19, '#75b8dc'); p.px(11, 20, '#75b8dc'); }
    if (q.startsWith('wind')) { p.px(1, 6, WHITE); p.px(0, 4, WHITE); if (q === 'wind2') { p.px(0, 8, WHITE); p.px(2, 3, WHITE); } }
    if (q === 'sleep2') { p.px(1, 12, WHITE); p.px(0, 9, WHITE); }
  };
}

function ball(p: Pix, x: number, y: number, r: number): void {
  p.ball(x, y, r, r, HARE.b, BLUE, '#ffffff');
  if (r > 4) { p.px(x + 1, y, BLUE); p.px(x - 2, y + 2, BLUE); }
}
/** Brown paper, string, a red seal. */
function parcel(p: Pix, x: number, y: number): void {
  p.rect(x, y, 10, 8, '#c08a54'); p.rect(x, y, 10, 1, '#e0b47c'); p.rect(x, y, 1, 8, '#e0b47c'); p.rect(x + 7, y + 1, 3, 7, '#8f6038');
  p.rect(x + 4, y, 1, 8, '#f4ead0'); p.rect(x, y + 3, 10, 1, '#f4ead0'); p.rect(x + 4, y + 3, 2, 2, '#b8424a');
}
export const FOES: FoePainter[] = [
  { id: 'frost_wisp', w: 22, h: 22, shadow: 7, poses: ['rest', 'walk', 'hidden', 'hidden2', 'wall_rest', 'wall_wind', 'wall_wind2', 'wall_kick', 'wind', 'wind2', 'kick', 'push', 'push2', 'dig', 'duck', 'wet', 'hurt'], paint: hare },
  { id: 'post_owl', w: 28, h: 24, shadow: 5, poses: ['rest', 'walk', 'hidden', 'turned', 'wind', 'wind2', 'attack', 'attack2', 'dazzled', 'hurt', 'parcel'], noShadow: ['parcel'], paint: (p, q) => (q === 'parcel' ? parcel(p, 9, 14) : owl(p, q)) },
  { id: 'floe_tusker', w: 34, h: 23, shadow: 13, poses: ['rest', 'walk', 'sleep', 'sleep2', 'wind', 'wind2', 'attack', 'stuck', 'roll', 'roll2', 'hurt', 'front', 'front_walk', 'front_wind', 'front_attack', 'front_stuck', 'back', 'back_walk'], paint: tusker },
];
export const THINGS: ThingPainter[] = [
  { id: 'owl_parcel', w: 14, h: 12, frames: 1, paint: (p) => parcel(p, 2, 2) },
  // On its side, eyes shut; it slides, and lies still.
  { id: 'tusk_slid', w: 34, h: 23, frames: 2, paint: (p, f) => { const post = tusker(p, 'roll'); return () => { post(); if (f === 0) { p.rect(30, 21, 4, 1, '#ffffff'); p.rect(26, 22, 5, 1, '#ffffff'); p.px(33, 19, '#ffffff'); } }; } },
  { id: 'snowball', w: 9, h: 9, frames: 1, paint: (p) => ball(p, 4.5, 4.5, 3) },
  { id: 'big_snow', w: 20, h: 20, frames: 6, paint: (p, f) => { const r = 4.6 + Math.floor(f / 2) * 1.8; ball(p, 10, 19 - r, r); const a = f * 1.9; p.rect(10 + Math.cos(a) * r * 0.5, 19 - r + Math.sin(a) * r * 0.5, 2, 1, DEEP); } },
  { id: 'hare_run', w: 16, h: 9, frames: 2, paint: (p, f) => { p.poly([1, 8, 3, 5, 8, 4, 13, 6, 15, 8], SNOW.b); p.rect(4 + f, 1, 2, 4, HARE.b); p.rect(8 + f, 2, 2, 3, BLUE); p.rect(4 + f, 1, 2, 1, K); p.rect(8 + f, 2, 2, 1, K); } },
  { id: 'snow_cap', w: 13, h: 7, frames: 1, paint: (p) => { p.ell(6.5, 4, 5, 2.6, OWL.b); p.rect(3, 2, 4, 1, WHITE); p.rect(3, 5, 7, 1, SHADE.b); } },
];
