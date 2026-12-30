// The optional caves: things under hats and rocks, things that hang, a stone that sings, and his own shadow.
import { body, HERO_LOOK } from '../creatures';
import { hash, K, type Pix } from '../draw';
import { daze, moved, tone, WHITE, type FoePainter, type ThingPainter, type Tone } from './kit';
import { bareCrab, lump } from './south';

// --------------------------------------------------------- mushroom slime
const MOSS = tone('#6f9a66');
const CAP = tone('#c0764a');
const GILL = '#f0e0c0';
function toadstool(p: Pix, x: number, y: number, w: number, h: number, up: number): void {
  p.rect(x - 2, y - up, 4, up + 2, GILL);
  p.rect(x + 1, y - up, 1, up + 2, '#cbb890');
  p.poly([x - w, y - up, x - w * 0.7, y - up - h * 0.7, x - w * 0.2, y - up - h, x + w * 0.4, y - up - h, x + w * 0.8, y - up - h * 0.6, x + w, y - up], CAP.b);
  p.poly([x - w * 0.8, y - up - 1, x - w * 0.6, y - up - h * 0.7, x - w * 0.1, y - up - h, x, y - up - h * 0.6], CAP.l);
  p.poly([x + w * 0.4, y - up, x + w * 0.5, y - up - h * 0.8, x + w * 0.9, y - up - h * 0.5, x + w, y - up], CAP.d);
  p.rect(x - w + 1, y - up, w * 2 - 2, 1, GILL);
  for (const [u, v] of [[-0.5, 0.45], [0.05, 0.75], [0.45, 0.35]] as const) p.rect(x + u * w, y - up - h * v, 2, 1, WHITE);
}
function shroom(p: Pix, q: string): () => void {
  const face = lump(p, q === 'cap' || q === 'cap2' ? 'rest' : q === 'bald' ? 'rest' : q === 'puff' ? 'flat' : q, MOSS, MOSS.l, null, 5);
  if (q !== 'bald' && q !== 'hurt') {
    const [w, h, up, y] = q === 'cap' ? [7, 7, 2, 10] : q === 'cap2' ? [7.6, 8, 3, 10] : q === 'puff' ? [6.4, 3, 0, 14] : q === 'flat' ? [7, 4, 1, 14] : q === 'hop' ? [6.6, 5, 1, 7] : q === 'walk' ? [7, 5.4, 1, 11] : [7, 5.4, 1, 10];
    toadstool(p, 8, y, w, h, up);
  } else if (q === 'hurt') { p.poly([0, 6, 3, 1, 9, 2, 12, 6], CAP.b); p.rect(1, 6, 11, 1, GILL); p.px(4, 3, WHITE); }
  return () => { face(); if (q === 'puff') for (const [x, y] of [[1, 6], [14, 6], [8, 3], [4, 8], [12, 9]] as const) p.px(x, y, GILL); };
}

// ------------------------------------------------------------- grub train
const GRUB = tone('#d8b88a');
const HEAD = tone('#a8543a');
function train(p: Pix, q: string): () => void {
  const wind = q === 'wind' || q === 'wind2';
  const down = q === 'down';
  const front = q === 'split' || q === 'split2';
  const rump = q === 'rump' || q === 'rump2';
  const up = q === 'wind2' ? 1 : 0;
  const seg = (x: number, y: number, r: number, last: boolean): void => {
    for (const s of [-2, 2]) { p.px(x + s, y + r, HEAD.d); p.px(x + s, y + r + 1, HEAD.dd); }
    p.ball(x, y, r, r, GRUB.b, GRUB.d, GRUB.l);
    p.rect(x - 1, y - r + 1, 2, 1, HEAD.b);
    if (last) { p.px(x + r, y - 1, HEAD.b); p.px(x + r + 1, y - 2, HEAD.b); }
  };
  const n = front ? 2 : 5;
  const odd = q === 'walk' || q === 'split2' || q === 'rump2';
  for (let i = n - 1; i >= (rump ? 2 : 0); i--) {
    const wave = odd ? (i % 2 ? -2 : 0) : wind ? [-5 - up, -4, -1, 0, 0][i]! : q === 'hurt' ? [2, -2, 1, -1, 0][i]! : i % 2 ? 0 : -1;
    const x = (wind ? 15 : q === 'attack' ? 12 : 16) + i * (wind ? 5.4 : q === 'attack' ? 5 : 6.6) - (rump ? 8 : 0);
    seg(x, 11 + wave, 4.6 - i * 0.35, i === 4);
  }
  if (rump) return () => { for (const [x, y] of [[17, 8], [16, 11], [18, 13]] as const) p.px(x, y, '#c8e890'); };
  const hx = wind ? 11 - up : q === 'attack' ? 6 : down ? 7 : 8;
  const hy = wind ? 6 - up : down ? 12 : q === 'hurt' ? 11 : 10;
  p.ball(hx, hy, 5.4, 5, HEAD.b, HEAD.d, HEAD.l);
  const o = q === 'attack' ? 0 : wind ? 2 : 1;
  p.poly([hx - 4, hy + 1, hx - 7, hy + 2 - o, hx - 6, hy + 4, hx - 2, hy + 4], '#f0dcb0');
  if (!down) { p.line(hx - 1, hy - 5, hx - 4, hy - 7, HEAD.d); p.line(hx + 2, hy - 5, hx + 1, hy - 8, HEAD.d); }
  return () => {
    if (down || q === 'hurt') { daze(p, hx - 4, hy - 2); daze(p, hx, hy - 2); }
    else { p.rect(hx - 3, hy - 2, 2, 2, WHITE); p.px(hx - 3, hy - 1, K); p.rect(hx + 1, hy - 2, 2, 2, WHITE); p.px(hx + 1, hy - 1, K); }
    if (down) for (const [x, y] of [[0, 16], [2, 8], [12, 4], [14, 16]] as const) p.rect(x, y, 2, 1, '#c9bca1');
    if (front) for (const [x, y] of [[28, 9], [27, 12], [29, 14]] as const) p.px(x, y, '#c8e890');
  };
}

// ------------------------------------------------------------ whistler bat
const FUR = tone('#5a5270');
const EAR = '#f0b0c0';
function whistler(p: Pix, q: string): () => void {
  if (q === 'sleep' || q === 'sleep2') {
    // Upside down, in its own ears.
    const o = q === 'sleep2' ? 1 : 0;
    p.poly([14, 1, 18, 5, 19 + o, 12, 14, 19, 9 - o, 12, 10, 5], FUR.b);
    p.poly([14, 1, 18, 5, 19 + o, 12, 14, 19, 14, 9], FUR.d);
    p.line(12, 4, 11, 12, FUR.l);
    p.rect(12, 0, 1, 2, FUR.dd); p.rect(15, 0, 1, 2, FUR.dd);
    return () => { p.line(14, 6, 14, 18, FUR.dd); p.px(13, 15 + o, EAR); p.px(15, 15 + o, EAR); };
  }
  const back = q === 'wind' || q === 'wind2' ? 5 : q === 'swoop' ? 6 : 0;
  const drop = q === 'fallen' ? 1 : 0;
  const y = q === 'fallen' ? 15 : q === 'walk' ? 13 : 14;
  // Two ears like open shells, taller than all the rest.
  for (const s of [-1, 1]) {
    const X = (n: number): number => 14 + s * n;
    const tip = drop ? 9 : q === 'hurt' ? 4 : q === 'whistle' || q === 'whistle2' ? 0 : back;
    const out = drop ? 13 : back ? 11 : q.startsWith('whistle') ? 6 : 8;
    p.poly([X(1), y - 3, X(2), y - 8 + tip * 0.4, X(out), tip, X(out + 2), tip + 5, X(6), y - 1], FUR.b);
    p.poly([X(3), y - 4, X(3.4), y - 7 + tip * 0.4, X(out), tip + 2, X(out + 0.6), tip + 5, X(5), y - 2], EAR);
    // Little ragged wings below.
    const lift = q === 'walk' ? -3 : back ? -4 : q === 'swoop' ? 1 : 0;
    p.poly([X(3), y, X(9), y - 2 + lift, X(12), y + 1 + lift, X(9), y + 2 + lift, X(8), y + 4, X(5), y + 3], s < 0 ? FUR.b : FUR.d);
  }
  p.ball(14, y, 4.4, 4, FUR.b, FUR.d, FUR.l);
  return () => {
    if (q === 'fallen' || q === 'hurt') { daze(p, 11, y - 2); daze(p, 15, y - 2); p.rect(13, y + 2, 2, 1, K); return; }
    for (const x of [12, 15]) { p.px(x, y - 1, '#ffe8a0'); p.px(x, y, K); }
    if (q === 'whistle' || q === 'whistle2') { p.ell(14, y + 2, 2, 2, K); p.px(13, y + 2, '#c4506a'); const o = q === 'whistle2' ? 1 : 0; for (const s of [-1, 1]) { p.px(14 + s * (12 + o), y - 2, '#ffe8a0'); p.px(14 + s * (12 + o), y + 1, '#ffe8a0'); } }
    else if (q === 'swoop' || back) { p.rect(12, y + 2, 4, 1, K); p.px(12, y + 3, WHITE); p.px(15, y + 3, WHITE); }
    else p.rect(13, y + 2, 2, 1, K);
  };
}

// ------------------------------------------------------------- rock crab
const ROCK = tone('#8f887c');
const PINK = tone('#d98a86');
const LILAC = tone('#9a6f98');
function rock(p: Pix, x: number, y: number): void {
  p.poly([x, y + 12, x + 1, y + 5, x + 4, y + 1, x + 16, y, x + 19, y + 4, x + 20, y + 12], ROCK.b);
  p.poly([x + 13, y + 1, x + 16, y, x + 19, y + 4, x + 20, y + 12, x + 12, y + 12, x + 15, y + 6], ROCK.d);
  p.poly([x + 1, y + 6, x + 4, y + 1, x + 15, y, x + 14, y + 2, x + 5, y + 3, x + 3, y + 8], ROCK.l);
  p.line(x + 8, y + 3, x + 10, y + 7, ROCK.dd);
  p.line(x + 10, y + 7, x + 8, y + 10, ROCK.dd);
  for (const [u, v] of [[4, 9], [6, 7], [15, 8]] as const) { p.rect(x + u, y + v, 2, 2, '#d8cdb0'); p.px(x + u + 1, y + v + 1, ROCK.dd); }
}
function bigClaw(p: Pix, x: number, y: number, s: number, open: boolean): void {
  p.ell(x + 0.5, y + 0.5, 2.9, 2.6, LILAC.b);
  p.px(x - 1, y - 1, LILAC.ll);
  p.poly([x - 1, y - 1, x - 2 - (open ? 1 : 0), y - 5, x, y - 3], LILAC.b);
  p.poly([x + 1, y - 1, x + 3 + (open ? 1 : 0), y - 5, x + 1, y - 3], LILAC.d);
  void s;
}
function crab(p: Pix, q: string): () => void {
  if (q.startsWith('bare')) return bareCrab(moved(p, 3, 4), 9, 14, PINK, q === 'bare2' ? 1 : 0, q === 'bare_hurt' ? 'up' : 'down');
  if (q === 'shut' || q === 'hidden') { rock(p, 2, 7); return () => { if (q === 'shut') { p.px(9, 18, WHITE); p.px(13, 18, WHITE); } else { p.px(5, 19, LILAC.d); p.px(18, 19, LILAC.d); } }; }
  const w = q === 'walk' ? 1 : 0;
  const lift = q === 'lift' ? 1 : q === 'lift2' ? 0 : -1;
  if (lift >= 0) {
    // The house held up over its head in both claws.
    rock(p, 2, lift);
    p.ball(12, 16.4, 6, 3.2, LILAC.b, LILAC.d, LILAC.l);
    p.line(5, 15, 3, 11 + lift, LILAC.b); p.line(6, 15, 4, 11 + lift, LILAC.d); p.line(18, 15, 20, 11 + lift, LILAC.b); p.line(19, 15, 21, 11 + lift, LILAC.d);
    return () => { for (const x of [6, 9, 15, 18]) p.px(x, 19, LILAC.dd); for (const x of [9, 13]) { p.rect(x, 14, 2, 2, WHITE); p.px(x + 1, 15, K); } p.rect(10, 18, 4, 1, K); };
  }
  for (const x of [4 - w, 7 + w, 16 - w, 19 + w]) { p.line(x, 16, x + (x < 12 ? -1 : 1), 19, LILAC.d); }
  p.rect(5, 14, 14, 4, LILAC.b);
  p.rect(5, 17, 14, 1, LILAC.d);
  rock(p, 2, q === 'hurt' ? 3 : q === 'walk' ? 1 : 2);
  const up = q === 'wind' ? 7 : q === 'wind2' ? 6 : q === 'attack' ? 12 : 15;
  bigClaw(p, q === 'attack' ? 2 : 3, up, -1, q !== 'rest' && q !== 'walk');
  bigClaw(p, q === 'attack' ? 19 : 20, up, 1, q !== 'rest' && q !== 'walk');
  return () => { for (const x of [9, 13]) if (q === 'hurt') { p.line(x, 15, x + 1, 16, K); } else { p.rect(x, 14, 2, 3, WHITE); p.px(x + (q === 'attack' ? 0 : 1), 15, K); } p.rect(10, 18, 4, 1, K); };
}

// ----------------------------------------------------------- icicle bat
const ICE = tone('#bfe0ea');
const ICE2 = '#52789a';
const NIGHT = tone('#4a6a90');
function icicle(p: Pix, q: string): () => void {
  if (q === 'hidden' || q === 'creak' || q === 'creak2' || q === 'fall') {
    const o = q === 'creak' ? -1 : q === 'creak2' ? 1 : 0;
    const y = q === 'fall' ? 1 : 0;
    p.poly([6 + o, y, 15 + o, y, 14 + o, 7 + y, 12 + o * 0.5, 15 + y, 11, 21, 9 + o * 0.5, 14 + y, 7 + o, 7 + y], ICE.b);
    p.poly([12 + o, y, 15 + o, y, 14 + o, 7 + y, 12, 15 + y, 11, 21], ICE2);
    p.line(8 + o, 1 + y, 9 + o, 10 + y, '#ffffff');
    return () => { for (const x of [9, 12]) { p.px(x + o, 6 + y, K); if (o) p.px(x + o, 7 + y, '#ffd25a'); } if (q === 'fall') { p.px(6, 0, '#ffffff'); p.px(15, 1, '#ffffff'); } if (o) { p.px(4, 2, WHITE); p.px(17, 1, WHITE); p.px(5, 5, WHITE); } };
  }
  if (q === 'stuck') {
    p.poly([7, 4, 15, 4, 14, 11, 12, 19, 10, 19, 8, 11], ICE.b);
    p.poly([12, 4, 15, 4, 14, 11, 12, 19, 11, 19], ICE2);
    p.line(9, 5, 9, 12, '#ffffff');
    return () => { for (const x of [9, 12]) { p.px(x, 9, K); p.px(x + 1, 9, K); } for (const [x, y] of [[6, 20], [8, 19], [14, 20], [16, 19], [4, 18], [18, 17]] as const) p.px(x, y, '#ffffff'); p.rect(7, 20, 9, 1, '#75b8dc'); };
  }
  const wet = q.startsWith('wet');
  const t = wet ? NIGHT : ICE;
  const up = q === 'walk' || q === 'wet2' ? 5 : q === 'wind' ? -2 : q === 'wind2' ? 2 : q === 'hurt' ? 6 : 0;
  const s0 = wet ? 0.72 : 1;
  for (const s of [-1, 1]) {
    const X = (n: number): number => 11 + s * n * s0;
    p.poly([X(1), 9, X(9), 4 + up, X(10.5), 10 + up * 0.6, X(7), 12, X(5), 16, X(1), 13], s < 0 ? t.b : wet ? t.d : ICE.d);
    if (!wet) { p.poly([X(9), 4 + up, X(10.5), up, X(10.5), 6 + up], '#ffffff'); p.line(X(3), 9, X(8), 6 + up, '#ffffff'); }
  }
  p.poly([8, 7, 11, 5, 14, 7, 14, 11, 11, wet ? 15 : 20, 8, 11], t.b);
  p.poly([11, 5, 14, 7, 14, 11, 11, wet ? 15 : 20], wet ? t.d : ICE2);
  return () => {
    if (q === 'hurt') { daze(p, 8, 7); daze(p, 12, 7); return; }
    for (const x of [9, 12]) { p.px(x, 8, wet ? '#ffffff' : K); p.px(x, 9, K); }
    if (q.startsWith('wind')) for (const [x, y] of [[2, 14], [6, 18], [16, 18], [20, 14], [3, 3], [19, 3]] as const) p.px(x, y, '#ffffff');
    if (wet) { p.px(6, 17, '#75b8dc'); p.px(15, 18, '#75b8dc'); p.rect(10, 11, 2, 1, K); }
  };
}

// ---------------------------------------------------------- singing geode
const STONE = tone('#7a7482');
const CRY = tone('#7fcfc8');
const LIT = '#e8fff8';
function geode(p: Pix, q: string): () => void {
  const n = q === 'lit' ? 1 : q === 'lit2' ? 2 : q === 'lit3' ? 3 : q === 'sing' || q === 'sing2' ? 9 : 0;
  const out = q === 'crack' ? 1 : q === 'crack2' ? 2 : 0;
  p.ell(11, 12, 10, 5.6, STONE.b);
  p.rect(3, 6, 16, 5, null);
  p.ell(11, 10.6, 8, 2.6, STONE.dd);
  const shard = (x: number, w: number, top: number, i: number): void => {
    const on = n === 9 || n === i;
    const h = out >= i || out === 2 && i === 3 ? top + 4 : top - (on ? 1 : 0);
    p.poly([x, 12, x - w, h + 4, x - w + 2, h, x + w - 1, h + 3, x + w, 12], on ? LIT : CRY.b);
    p.poly([x + 1, 12, x + 1, h + 2, x + w - 1, h + 3, x + w, 12], on ? '#9fe0d8' : CRY.d);
    if (!on) p.line(x - w + 1, h + 4, x - 1, h + 1, CRY.ll);
  };
  shard(5.5, 2.4, 4, 1); shard(16.5, 2.6, 5, 3); shard(11, 3.4, 1, 2);
  p.ell(11, 14.4, 10, 3.4, STONE.b);
  p.poly([2, 13, 6, 12, 9, 13, 5, 16], STONE.l);
  p.poly([14, 13, 21, 12, 20, 16, 14, 17], STONE.d);
  return () => {
    for (const x of [7, 13]) if (q === 'hurt') { p.line(x, 13, x + 2, 15, K); p.line(x + 2, 13, x, 15, K); } else if (n) { p.rect(x, 14, 3, 1, K); p.px(x + 1, 13, K); } else { p.rect(x, 13, 2, 2, WHITE); p.px(x + 1, 14, K); }
    if (n) p.ell(11.5, 16, 1.4, 1.2, K);
    if (n === 9) for (const [x, y] of q === 'sing' ? [[1, 4], [20, 3], [3, 1], [18, 0]] as const : [[0, 2], [21, 5], [4, 0], [16, 1]] as const) p.px(x, y, LIT);
    if (out) for (const [x, y] of [[4, 5], [10, 3], [12, 5]] as const) p.px(x, y, K);
  };
}

// -------------------------------------------------------------- his shadow
const NIGHTFALL = '#2a2448';
const RIM = '#6a60a0';
const BRIM = '#d8ccff';
function shade(p: Pix, q: string): () => void {
  if (q === 'puddle' || q === 'puddle2') {
    const o = q === 'puddle2' ? 1 : 0;
    p.ell(8, 14, 7 + o * 0.6, 2.8, NIGHTFALL);
    p.rect(3, 9 + o, 10, 1, BRIM); p.rect(5, 7 + o, 6, 2, NIGHTFALL);
    return () => { p.px(5, 13, '#b5e48c'); p.px(10, 13 + o, '#b5e48c'); };
  }
  const dir = q.startsWith('front') ? 'down' as const : q.startsWith('back') ? 'up' as const : 'side' as const;
  const pose = q.replace(/^(front|back)_?/, '');
  const oy = 2;
  body(moved(p, 0, oy), HERO_LOOK, dir, pose === 'walk' ? 1 : 0);
  const sit = q === 'hidden' ? 3 : 0;
  if (sit) { for (let y = p.h - 1; y >= 0; y--) for (let x = 0; x < p.w; x++) p.d[y * p.w + x] = y >= sit && y - sit < p.h - 6 ? p.d[(y - sit) * p.w + x]! : null; }
  p.map((x, y, c) => (c === null ? undefined : hash(x, y, 3) < 0.03 ? RIM : NIGHTFALL));
  // The brim of his hat is all the light it has.
  const by = 5 + oy - 2 + sit;
  p.rect(2, by, 12, 1, BRIM);
  p.rect(5, by - 3, 4, 1, RIM);
  // And its left edge catches what there is.
  for (let y = by + 1; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.get(x, y)) { p.px(x, y, RIM); break; }
  const arm = pose === 'wind' ? 1 : pose === 'attack' ? 2 : 0;
  if (arm) {
    if (dir === 'side') { if (arm === 1) { p.poly([6, 12, 1, 7, 0, 1, 2, 0, 4, 4, 7, 9], NIGHTFALL); p.px(3, 1, RIM); p.px(0, 1, RIM); p.px(1, 3, RIM); } else { p.poly([5, 10, 0, 9, 0, 13, 5, 13], NIGHTFALL); p.rect(0, 9, 3, 1, RIM); } }
    else for (const x of [2, 13]) if (arm === 1) { p.rect(x, 2, 2, 10, NIGHTFALL); p.px(x, 1, RIM); } else p.rect(x - (x < 8 ? 1 : 0), dir === 'down' ? 12 : 4, 3, 5, NIGHTFALL);
  }
  return () => {
    const y = 8 + sit;
    if (q === 'hurt') { p.px(4, y, WHITE); p.px(6, y + 1, WHITE); p.px(2, 15, RIM); p.px(13, 12, RIM); return; }
    if (dir === 'down') { p.px(6, y, '#d6ff9e'); p.px(9, y, '#d6ff9e'); p.px(6, y + 1, '#8fc46a'); p.px(9, y + 1, '#8fc46a'); }
    else if (dir === 'side') { p.rect(4, y, 2, 1, '#d6ff9e'); p.px(5, y + 1, '#8fc46a'); }
  };
}

export const FOES: FoePainter[] = [
  { id: 'moss_slime', w: 16, h: 20, shadow: 7, noShadow: ['hop'], poses: ['rest', 'walk', 'flat', 'hop', 'cap', 'cap2', 'puff', 'bald', 'hurt'], paint: shroom },
  { id: 'tunnel_beetle', w: 52, h: 18, shadow: 17, noShadow: ['rump', 'rump2', 'split', 'split2'], poses: ['rest', 'walk', 'wind', 'wind2', 'down', 'attack', 'split', 'split2', 'rump', 'rump2', 'hurt'], paint: train },
  { id: 'roost_bat', w: 28, h: 20, shadow: 0, poses: ['rest', 'walk', 'sleep', 'sleep2', 'wind', 'wind2', 'swoop', 'whistle', 'whistle2', 'fallen', 'hurt'], paint: whistler },
  { id: 'rock_crab', w: 24, h: 20, shadow: 9, poses: ['rest', 'walk', 'hidden', 'shut', 'wind', 'wind2', 'attack', 'lift', 'lift2', 'bare', 'bare2', 'bare_hurt', 'hurt'], paint: crab },
  { id: 'rime_bat', w: 22, h: 22, shadow: 0, poses: ['rest', 'walk', 'hidden', 'creak', 'creak2', 'fall', 'stuck', 'wind', 'wind2', 'wet', 'wet2', 'hurt'], paint: icicle },
  { id: 'glass_shard', w: 22, h: 18, shadow: 9, poses: ['rest', 'lit', 'lit2', 'lit3', 'sing', 'sing2', 'crack', 'crack2', 'hurt'], paint: geode },
  { id: 'gloom_shade', w: 16, h: 18, shadow: 5, noShadow: ['puddle', 'puddle2'], poses: ['rest', 'walk', 'wind', 'attack', 'front', 'front_walk', 'front_wind', 'front_attack', 'back', 'back_walk', 'back_wind', 'back_attack', 'hidden', 'puddle', 'puddle2', 'hurt'], paint: shade },
];
const small = (t: Tone, p: Pix): void => { p.poly([1, 6, 4, 1, 7, 6], t.b); p.poly([8, 7, 12, 2, 15, 7], t.d); };
export const THINGS: ThingPainter[] = [
  { id: 'toadcap', w: 14, h: 13, frames: 2, paint: (p, f) => { toadstool(p, 7, 9, 5.4, 5, 1); return () => { p.px(5, 10, K); p.px(8, 10, K); p.px(5 - f, 12, GILL); p.px(8 + f, 12, GILL); p.px(5, 11, GILL); p.px(8, 11, GILL); }; } },
  { id: 'grub_bits', w: 22, h: 8, frames: 1, paint: (p) => { for (const [x, r] of [[4, 3], [11, 2.6], [18, 2.2]] as const) p.ball(x, 5, r, r, GRUB.b, GRUB.d, GRUB.l); } },
  { id: 'bat_ears', w: 24, h: 11, frames: 1, paint: (p) => { p.ball(12, 7, 4, 2.6, FUR.b, FUR.d, FUR.l); for (const s of [-1, 1]) { p.poly([12 + s, 4, 12 + s * 6, 2, 12 + s * 11, 7, 12 + s * 8, 10, 12 + s * 3, 8], s < 0 ? FUR.b : FUR.d); p.poly([12 + s * 4, 5, 12 + s * 7, 4, 12 + s * 9, 7, 12 + s * 6, 8], EAR); } } },
  { id: 'house', w: 22, h: 14, frames: 1, paint: (p) => rock(p, 1, 0) },
  { id: 'half_rocks', w: 18, h: 8, frames: 1, paint: (p) => small(ROCK, p) },
  { id: 'wet_bat', w: 12, h: 8, frames: 2, paint: (p, f) => { p.ell(6, 5, 2.4, 2, NIGHT.b); for (const s of [-1, 1]) p.line(6 + s * 2, 4, 6 + s * 5, f ? 1 : 6, NIGHT.d); } },
  { id: 'crystal_bits', w: 16, h: 8, frames: 1, paint: (p) => small(CRY, p) },
  { id: 'flat_shade', w: 18, h: 9, frames: 1, rim: false, paint: (p) => { p.ell(9, 5, 8, 3, NIGHTFALL); p.ell(5, 5, 2.6, 2.4, NIGHTFALL); p.line(2, 3, 8, 2, '#8a7fb0'); } },
];

