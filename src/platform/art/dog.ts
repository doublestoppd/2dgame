// How the dog moves and rests, in the fur of paintDog (art/creatures.ts).
// Facings in the usual order: down, up, left, right (right is left, mirrored).
//   dog:trot dog:run       4 frames a facing: one full round of his legs
//   dog:sit dog:lie        2 frames a facing: the tail beats, he breathes
//   dog:wag dog:shake      2 frames a facing

import { type Dir, DOG, dogPal, groundShadow, rim } from './creatures';
import { hash, lighten, Pix, type SpriteDef } from './draw';

const P = dogPal();
const t = P.t!, d = P.d!, c = P.c!, E = P.E!;
/** A paw of the far side: cream in the shade. */
const cd = '#cfae84';

const HEAD_DOWN = DOG.down!.slice(2, 9), HEAD_UP = DOG.up!.slice(2, 9), HEAD_SIDE = DOG.side!.slice(3, 9).map((r, i) => (i < 5 ? r : r.slice(0, 7)));

/** Head and trunk without legs or tail, moved down by `oy`. */
function trunk(p: Pix, dir: Dir, oy: number): void {
  const rows = dir === 'down' ? DOG.down! : dir === 'up' ? DOG.up! : DOG.side!;
  p.stamp(rows, P, 0, oy);
  const hi = lighten(P.e!, 0.25);
  if (dir === 'side') {
    for (const [x, y] of [[12, 5], [12, 6], [10, 7], [11, 6]] as const) p.px(x, y + oy, E);
    p.px(9, 4 + oy, hi);
  } else {
    p.rect(12, 4 + oy, 2, 3, E);
    p.px(2, 3 + oy, hi);
  }
}

/** The tail, held high from the side, behind the hip from the front, over the back from behind. */
function tail(p: Pix, dir: Dir, oy: number, swing: 0 | 1): void {
  if (dir === 'side') {
    if (swing) { p.px(14, 8 + oy, t); p.px(15, 7 + oy, t); p.px(15, 6 + oy, c); }
    else { p.px(14, 8 + oy, t); p.px(14, 7 + oy, t); p.px(14, 6 + oy, t); p.px(14, 5 + oy, c); }
  } else if (dir === 'down') {
    p.px(12, 11 + oy, t);
    if (swing) { p.px(13, 11 + oy, t); p.px(14, 10 + oy, c); } else { p.px(13, 10 + oy, t); p.px(13, 9 + oy, c); }
  } else {
    const x = swing ? 8 : 7;
    p.rect(x, 10 + oy, 1, 2, d); p.px(x, 9 + oy, c); p.px(swing ? 9 : 6, 8 + oy, c); p.px(x, 10 + oy, t);
  }
}

/** Scruffy fur. */
const fur = (p: Pix): void => p.map((x, y, col) => (col === t && hash(x, y, 90) < 0.1 ? P.T! : undefined));

function trot(p: Pix, dir: Dir, f: number): void {
  // On the beat (0 and 2) his weight comes down, between (1 and 3) he floats a pixel higher.
  const oy = f % 2 === 0 ? 1 : 0;
  trunk(p, dir, oy);
  tail(p, dir, oy, f < 2 ? 0 : 1);
  if (dir === 'side') {
    if (f === 0) { // near fore and far hind reach out
      p.px(4, 13, t); p.rect(2, 14, 3, 1, c); p.px(8, 14, d);
      p.px(10, 14, cd); p.px(9, 14, d); p.px(13, 14, d); p.rect(14, 14, 2, 1, c);
    } else if (f === 1) {
      p.rect(5, 13, 2, 1, t); p.rect(5, 14, 2, 1, c); p.px(8, 13, cd);
      p.px(10, 13, d); p.rect(9, 14, 2, 1, cd); p.rect(12, 13, 2, 1, c);
    } else if (f === 2) { // and now the other pair
      p.px(4, 14, d); p.px(3, 14, cd); p.rect(7, 14, 2, 1, c);
      p.rect(10, 14, 2, 1, c); p.px(12, 14, t); p.px(14, 14, d);
    } else {
      p.rect(4, 13, 2, 1, c); p.px(8, 13, d); p.rect(7, 14, 2, 1, cd);
      p.rect(12, 13, 2, 1, d); p.rect(11, 14, 3, 1, c); p.px(10, 13, cd);
    }
    return;
  }
  const near = dir === 'down' ? c : t, far = dir === 'down' ? c : d;
  if (oy === 1) {
    // one paw forward, the other off the ground
    if (f === 0) { p.rect(4, 14, 2, 1, near); p.px(10, 14, d); }
    else { p.rect(10, 14, 2, 1, far); p.px(5, 14, d); }
  } else if (f === 1) {
    p.rect(4, 13, 2, 1, t); p.rect(4, 14, 2, 1, near); p.rect(10, 13, 2, 1, dir === 'down' ? cd : d);
  } else {
    p.rect(10, 13, 2, 1, d); p.rect(10, 14, 2, 1, far); p.rect(4, 13, 2, 1, dir === 'down' ? cd : t);
  }
}

function run(p: Pix, dir: Dir, f: number): void {
  // Gathered, pushing off, flying, landing.
  const oy = [1, 0, -1, 0][f]!;
  trunk(p, dir, oy);
  if (dir === 'side') {
    // The ear streams behind him and the tail lies level.
    p.rect(13, 5 + oy, 1, 2, f === 2 ? P.e! : null);
    p.px(15, 9 + oy, t); p.px(15, 8 + oy, c);
    if (f === 0) { p.rect(6, 14, 2, 1, c); p.px(8, 14, cd); p.px(10, 14, d); p.rect(9, 14, 1, 1, c); p.px(12, 13, null); }
    else if (f === 1) { p.px(4, 12, t); p.rect(2, 13, 2, 1, c); p.px(5, 13, d); p.rect(13, 13, 1, 1, d); p.rect(13, 14, 2, 1, c); p.px(12, 13, d); }
    else if (f === 2) { p.px(4, 10, t); p.rect(3, 11, 2, 1, t); p.rect(0, 11, 3, 1, c); p.rect(2, 12, 2, 1, cd); p.rect(14, 11, 1, 1, d); p.rect(14, 12, 2, 1, c); p.rect(12, 12, 2, 1, cd); }
    else { p.px(4, 13, t); p.rect(3, 14, 2, 1, c); p.px(6, 13, d); p.px(6, 14, cd); p.rect(10, 13, 2, 1, c); p.px(12, 13, d); }
    return;
  }
  const near = dir === 'down' ? c : t, far = dir === 'down' ? c : d;
  tail(p, dir, oy, f < 2 ? 0 : 1);
  // Seen from the front the ears fly up as he comes down, and flap down as he rises.
  if (f === 2 || f === 3) {
    p.rect(2, 7 + oy, 2, 2, null); p.rect(12, 7 + oy, 2, 2, null);
    p.rect(1, 4 + oy, 1, 2, P.e!); p.rect(14, 4 + oy, 1, 2, E);
  }
  if (f === 0) { p.rect(5, 14, 2, 1, near); p.rect(9, 14, 2, 1, far); }
  else if (f === 1) { p.rect(4, 13, 2, 2, t); p.rect(10, 13, 2, 2, d); p.rect(4, 14, 2, 1, near); p.rect(10, 14, 2, 1, far); }
  else if (f === 2) { p.rect(4, 12, 2, 1, near); p.rect(10, 12, 2, 1, far); }
  else { p.rect(3, 13, 2, 1, t); p.rect(11, 13, 2, 1, d); p.rect(3, 14, 2, 1, near); p.rect(11, 14, 2, 1, far); }
}

const SIT_SIDE = [
  '.....tcggTtt....',
  '.....tccttttt...',
  '.....tcctttttd..',
  '.....tct.ttttdd.',
  '.....tt.tttttdd.',
  '....ccc.cccctdt.',
];
const SIT_UP = [
  '.....rrrrrr.....',
  '....tTttttdd....',
  '...tTttttttdd...',
  '..tTtttttttddd..',
  '..ttttttttttdd..',
  '..tttttttttddd..',
  '...cc.tttd.cc...',
];
/** Sitting with his back to us; `head` moves the head down. */
export function sitBack(p: Pix, s: number, head = 0): void {
  p.stamp(SIT_UP, P, 0, 8);
  p.stamp(HEAD_UP, P, 0, 1 + head);
  p.rect(12, 3 + head, 2, 3, E);
  if (s) { p.px(9, 13, d); p.rect(10, 14, 2, 1, t); p.px(12, 14, c); } else { p.px(6, 13, d); p.rect(4, 14, 2, 1, t); p.px(3, 14, c); }
}
function sit(p: Pix, dir: Dir, s: number): void {
  if (dir === 'side') {
    p.stamp(SIT_SIDE, P, 0, 9);
    if (s) { p.px(14, 13, t); p.px(15, 12, c); } else p.px(15, 14, c);
    p.stamp(HEAD_SIDE, P, 1, 3);
    p.rect(6, 9, 5, 1, P.r!);
  } else if (dir === 'down') {
    p.stamp(DOG.sit!, P);
    p.rect(12, 3, 2, 3, E); p.px(2, 2, lighten(P.e!, 0.25));
    if (s) { p.px(14, 13, t); p.px(15, 12, c); } else { p.px(14, 12, t); p.px(15, 11, t); p.px(15, 10, c); }
  } else sitBack(p, s);
}

const LIE_SIDE = [
  '....TTtt........',
  '...Ttttee.......',
  '...tktteeee.....',
  '.cctktteeerTTtt.',
  'ncccttteeettttTt',
  '.cccccttrtttttdd',
  '.cccccccttcccctc',
];
function lie(p: Pix, dir: Dir, s: number): void {
  if (dir === 'side') {
    // Chin on his paws; every other breath the eye is shut.
    p.stamp(LIE_SIDE, P, 0, 8);
    p.px(9, 12, E); p.px(10, 10, E);
    if (s) { p.px(4, 10, t); p.px(4, 11, d); p.px(3, 11, d); p.px(12, 11, t); p.px(13, 10, P.T!); p.px(12, 10, t); }
  } else if (dir === 'down') {
    p.ball(8, 9, 5.4, 4, t, d, P.T!);
    p.rect(3, 13, 3, 2, c); p.rect(10, 13, 3, 2, c);
    p.stamp(HEAD_DOWN, P, 0, 7);
    p.rect(12, 9, 2, 3, E);
    if (s) { p.px(5, 10, t); p.px(10, 10, t); p.px(5, 11, d); p.px(10, 11, d); }
  } else {
    p.stamp(HEAD_UP, P, 0, 3);
    p.ball(8, 12, 6, 3.4, t, d, P.T!);
    p.rect(5, 9, 6, 1, P.r!); p.rect(12, 5, 2, 3, E);
    p.rect(s ? 9 : 6, 13, 1, 2, d); p.px(s ? 10 : 5, 14, c);
  }
}

function wag(p: Pix, dir: Dir, s: number): void {
  trunk(p, dir, 0);
  if (dir === 'side') {
    p.rect(6, 13, 2, 1, t); p.rect(5, 14, 3, 1, c); p.px(8, 13, d);
    p.rect(12, 13, 2, 1, d); p.rect(11, 14, 3, 1, c); p.px(10, 13, d);
  } else {
    p.rect(4, 13, 2, 1, t); p.rect(10, 13, 2, 1, d);
    p.rect(4, 14, 2, 1, dir === 'down' ? c : t); p.rect(10, 14, 2, 1, dir === 'down' ? c : d);
  }
  if (dir !== 'side') return tail(p, dir, 0, s ? 1 : 0);
  // From the side it goes the whole way: straight up like a flag, and down behind him.
  if (s) { p.rect(13, 9, 2, 1, t); p.px(15, 10, t); p.px(15, 11, c); }
  else { p.rect(14, 5, 1, 4, t); p.rect(14, 3, 1, 2, c); }
}

function shake(p: Pix, dir: Dir, s: number): void {
  // Feet planted, everything above them thrown from side to side.
  const q = new Pix(16, 16);
  trunk(q, dir, 1);
  const k = s ? 1 : -1;
  if (dir !== 'side') { p.rect(3, 14, 3, 1, dir === 'down' ? c : t); p.rect(10, 14, 3, 1, dir === 'down' ? c : d); }
  else { p.rect(4, 14, 3, 1, c); p.px(8, 14, d); p.rect(11, 14, 3, 1, c); p.px(10, 14, d); }
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = q.get(x, y); if (v) p.px(x + (y < 9 ? k : 0), y, v); }
  if (dir !== 'side') { p.rect(s ? 14 : 1, 4, 1, 3, s ? E : P.e!); p.px(s ? 15 : 0, 4, s ? E : P.e!); }
  else { p.px(s ? 14 : 10, 3, P.e!); p.px(s ? 14 : 9, 4, P.e!); }
}

type Paint = (p: Pix, dir: Dir, f: number) => void;
const sheet = (per: number, half: number, paint: Paint, side = half + 2): SpriteDef => ({
  w: 16, h: 16, frames: per * 4,
  paint: (p, frame) => {
    const k = Math.floor(frame / per) % 4;
    const dir: Dir = k === 0 ? 'down' : k === 1 ? 'up' : 'side';
    paint(p, dir, frame % per);
    fur(p);
    if (k === 3) p.mirror();
    rim(p);
    groundShadow(p, 8, dir === 'side' ? side : half);
  },
});

export function registerDog(reg: Record<string, SpriteDef>): void {
  reg['dog:trot'] = sheet(4, 5, trot);
  reg['dog:run'] = sheet(4, 5, run);
  reg['dog:sit'] = sheet(2, 6, sit);
  reg['dog:lie'] = sheet(2, 6, lie, 8);
  reg['dog:wag'] = sheet(2, 5, wag);
  reg['dog:shake'] = sheet(2, 5, shake);
}
