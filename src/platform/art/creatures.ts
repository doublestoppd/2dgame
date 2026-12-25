// Humanoids (player, NPCs), the dog, and procedural enemy bodies.

import { K, Pix, darken, hash, lighten, mix } from './draw';

export interface Look {
  species?: string;
  skin?: string;
  hair?: string;
  coat?: string;
  legs?: string;
  hat?: string;
  hatColor?: string;
}

export const HERO_LOOK: Look = { species: 'human', skin: '#f0c8a0', hair: '#6b4a2f', coat: '#2f6f8f', legs: '#3b3350', hat: 'straw', hatColor: '#e0c070' };

type Dir = 'down' | 'up' | 'side';

// ---------------------------------------------------------------- humanoids
/** Frame order: down0 down1 up0 up1 left0 left1 right0 right1. */
export function paintHumanoid(p: Pix, look: Look, frame: number): void {
  const d = Math.floor(frame / 2) % 4;
  const step = frame % 2;
  const dir: Dir = d === 0 ? 'down' : d === 1 ? 'up' : 'side';
  switch (look.species) {
    case 'sylvan': sylvan(p, look, dir, step); break;
    case 'cairn': cairn(p, look, dir, step); break;
    case 'veil': veil(p, look, dir, step); break;
    case 'wizard': wizard(p, look, dir, step); break;
    case 'vaelkor': vaelkor(p, look, dir, step); break;
    default: human(p, look, dir, step);
  }
  p.outline();
  if (d === 3) p.mirror();
}

function feet(p: Pix, dir: Dir, step: number, c: string, y = 13, x0 = 5, x1 = 9, w = 2): void {
  const sole = darken(c, 0.35);
  if (dir === 'side') {
    const a = step ? x0 : x0 + 1, b = step ? x1 : x1 - 1;
    p.rect(a, y, w, 2, c); p.rect(b, y, w, step ? 1 : 2, c);
    p.rect(a, y + 1, w, 1, sole); if (!step) p.rect(b, y + 1, w, 1, sole);
  } else {
    p.rect(x0, y, w, step ? 1 : 2, c); p.rect(x1, y, w, 2, c);
    if (!step) p.rect(x0, y + 1, w, 1, sole);
    p.rect(x1, y + 1, w, 1, sole);
  }
}

function human(p: Pix, L: Look, dir: Dir, step: number): void {
  const skin = L.skin ?? '#f0c8a0', hair = L.hair ?? '#6b4a2f', coat = L.coat ?? '#5f7f4e', legs = L.legs ?? '#3b3350';
  const hat = L.hat ?? 'none', hc = L.hatColor ?? '#e0c070';
  const coatD = darken(coat, 0.3), coatL = lighten(coat, 0.3), skinD = darken(skin, 0.2), hairL = lighten(hair, 0.3);
  feet(p, dir, step, legs);
  // torso + arms
  if (dir === 'side') {
    p.rect(5, 9, 6, 4, coat); p.rect(5, 12, 6, 1, coatD); p.rect(9, 9, 2, 3, coatD);
    const ax = step ? 6 : 7;
    p.rect(ax, 9, 2, 3, coatL); p.rect(ax, 12, 2, 1, skin);
  } else {
    p.rect(5, 9, 6, 4, coat); p.rect(5, 12, 6, 1, coatD);
    p.rect(4, 9, 1, 3, coat); p.rect(11, 9, 1, 3, coat);
    p.px(4, step ? 11 : 12, skin); p.px(11, step ? 12 : 11, skin);
    if (dir === 'down') { p.rect(7, 9, 2, 1, coatL); p.rect(7, 10, 2, 2, coatD); p.px(7, 10, coatL); }
    else p.rect(5, 9, 6, 1, coatD);
  }
  // head
  p.rect(4, 3, 8, 6, skin); p.px(4, 8, null); p.px(11, 8, null);
  p.rect(5, 2, 6, 1, hair); p.rect(4, 3, 8, 1, hair);
  if (dir === 'down') {
    p.px(4, 4, hair); p.px(11, 4, hair); p.px(5, 4, hair); p.px(10, 4, hair); p.px(7, 4, hair);
    p.rect(6, 5, 1, 2, K); p.rect(9, 5, 1, 2, K);
    p.px(5, 7, skinD); p.px(10, 7, skinD);
    p.px(6, 2, hairL); p.px(7, 2, hairL);
  } else if (dir === 'up') {
    p.rect(4, 3, 8, 5, hair); p.px(4, 7, null); p.px(11, 7, null); p.px(4, 8, null); p.px(11, 8, null);
    p.rect(5, 8, 6, 1, skinD); p.rect(6, 3, 3, 1, hairL); p.px(4, 7, hair); p.px(11, 7, hair);
  } else {
    p.rect(7, 4, 5, 2, hair); p.rect(9, 6, 3, 2, hair); p.px(5, 4, hair); p.px(6, 4, hair);
    p.rect(5, 5, 1, 2, K); p.px(8, 6, skinD); p.px(6, 2, hairL); p.px(7, 2, hairL); p.px(4, 7, skinD);
  }
  // hats
  const hd = darken(hc, 0.3), hl = lighten(hc, 0.35);
  if (hat === 'straw') {
    p.rect(5, 1, 6, 2, hc); p.rect(6, 1, 3, 1, hl); p.rect(5, 2, 6, 1, hd);
    p.rect(2, 3, 12, 1, hc); p.rect(3, 4, 10, 1, hd);
    if (dir === 'down') { p.rect(5, 4, 6, 1, hd); }
  } else if (hat === 'hood') {
    p.rect(5, 1, 6, 1, hc); p.rect(4, 2, 8, 2, hc); p.rect(5, 1, 3, 1, hl);
    if (dir === 'down') { p.rect(3, 3, 1, 5, hc); p.rect(12, 3, 1, 5, hc); p.rect(4, 4, 1, 4, hd); p.rect(11, 4, 1, 4, hd); p.rect(5, 4, 6, 1, hd); p.rect(4, 8, 8, 1, hc); p.rect(6, 8, 4, 1, skin); }
    else if (dir === 'up') { p.rect(3, 3, 10, 5, hc); p.rect(4, 8, 8, 1, hd); p.rect(7, 2, 1, 6, hd); }
    else { p.rect(6, 2, 7, 6, hc); p.rect(5, 2, 1, 2, hc); p.rect(6, 4, 1, 4, hd); p.rect(7, 8, 5, 1, hd); p.px(12, 2, null); }
  } else if (hat === 'cap') {
    p.rect(5, 1, 6, 1, hc); p.rect(4, 2, 8, 2, hc); p.rect(5, 1, 3, 1, hl);
    if (dir === 'down') p.rect(4, 4, 8, 1, hd);
    else if (dir === 'side') { p.rect(2, 4, 6, 1, hd); p.rect(4, 3, 8, 1, hc); }
    else p.rect(4, 3, 8, 1, hd);
  } else if (hat === 'point') {
    p.rect(7, 0, 2, 1, hc); p.rect(6, 1, 4, 1, hc); p.rect(5, 2, 6, 1, hc); p.px(6, 1, hl); p.px(5, 2, hl);
    p.rect(3, 3, 10, 1, hc); p.rect(3, 4, 10, 1, hd); if (dir !== 'up') p.px(8, 2, '#f6d76a');
  } else if (hat === 'crown') {
    p.rect(4, 2, 8, 2, hc); p.rect(4, 3, 8, 1, hd); p.px(4, 1, hc); p.px(7, 1, hc); p.px(8, 1, hc); p.px(11, 1, hc); p.px(5, 2, hl);
    if (dir !== 'up') { p.px(dir === 'side' ? 5 : 7, 2, '#c4493e'); p.px(dir === 'side' ? 9 : 8, 2, '#65b7bc'); }
  }
}

function sylvan(p: Pix, L: Look, dir: Dir, step: number): void {
  const leaf = L.skin ?? '#8cc070', sprout = L.hair ?? '#4a8a55', bark = L.coat ?? '#8f6a42', legs = L.legs ?? '#6b4a2f';
  feet(p, dir, step, legs, 13, 6, 9, 1);
  p.rect(6, 11, 4, 2, bark); p.rect(6, 12, 4, 1, darken(bark, 0.3)); p.px(7, 11, lighten(bark, 0.3));
  if (dir !== 'side') { p.px(5, step ? 11 : 12, bark); p.px(10, step ? 12 : 11, bark); } else p.px(7, 12, lighten(bark, 0.3));
  p.ball(8, 7.5, 4.6, 4, leaf, darken(leaf, 0.3), lighten(leaf, 0.4));
  // leaf sprout
  p.px(8, 3, sprout); p.px(8, 2, sprout); p.rect(5, 1, 2, 1, sprout); p.px(7, 2, sprout); p.rect(9, 1, 2, 1, lighten(sprout, 0.3)); p.px(11, 2, sprout);
  if (L.hat === 'crown') { p.px(8, 1, '#f1a6b4'); p.px(8, 0, '#f6d76a'); }
  if (dir === 'down') { p.rect(6, 7, 1, 2, K); p.rect(9, 7, 1, 2, K); p.px(5, 9, '#f1a6b4'); p.px(10, 9, '#f1a6b4'); p.px(6, 7, '#2a3a2a'); }
  else if (dir === 'side') { p.rect(5, 7, 1, 2, K); p.px(4, 9, '#f1a6b4'); p.line(9, 5, 11, 8, darken(leaf, 0.2)); }
  else { p.line(8, 4, 8, 10, darken(leaf, 0.25)); p.px(7, 6, darken(leaf, 0.25)); p.px(9, 8, darken(leaf, 0.25)); }
}

function cairn(p: Pix, L: Look, dir: Dir, step: number): void {
  const st = L.skin ?? '#99958b', moss = L.hair ?? '#6f9f52', sash = L.coat ?? '#a8453c', legs = L.legs ?? '#5e5c5a';
  const sd = darken(st, 0.3), sl = lighten(st, 0.35);
  feet(p, dir, step, legs, 13, 4, 9, 3);
  p.rect(3, 7, 10, 6, st); p.rect(2, 8, 1, 4, st); p.rect(13, 8, 1, 4, sd); p.rect(11, 8, 2, 5, sd);
  p.rect(2, step ? 11 : 12, 1, 1, sd); p.rect(13, step ? 12 : 11, 1, 1, K);
  p.rect(3, 10, 10, 2, sash); p.rect(3, 11, 10, 1, darken(sash, 0.3)); if (dir === 'down') p.rect(7, 10, 2, 2, '#e0c070');
  p.rect(4, 2, 8, 6, st); p.rect(4, 2, 8, 1, sl); p.rect(4, 3, 1, 4, sl); p.rect(11, 3, 1, 5, sd);
  p.px(4, 2, null); p.px(11, 2, null);
  p.rect(5, 1, 3, 1, moss); p.px(8, 2, moss); p.px(5, 2, lighten(moss, 0.3)); p.px(10, 1, moss);
  if (dir === 'down') { p.rect(5, 4, 6, 1, sd); p.rect(5, 5, 2, 1, K); p.rect(9, 5, 2, 1, K); p.px(6, 5, '#f6d76a'); p.px(10, 5, '#f6d76a'); p.rect(7, 7, 2, 1, sd); p.px(9, 3, sd); }
  else if (dir === 'side') { p.rect(4, 4, 4, 1, sd); p.rect(4, 5, 2, 1, K); p.px(4, 5, '#f6d76a'); p.px(4, 7, sd); p.line(8, 3, 9, 6, sd); }
  else { p.line(6, 3, 7, 6, sd); p.line(9, 4, 10, 7, sd); p.rect(5, 1, 5, 1, moss); }
}

function veil(p: Pix, L: Look, dir: Dir, step: number): void {
  const skin = L.skin ?? '#9a7fc0', glow = L.hair ?? '#7be8e8', robe = L.coat ?? '#443052', legs = L.legs ?? '#33233f';
  const sd = darken(skin, 0.3), sl = lighten(skin, 0.35);
  feet(p, dir, step, legs, 13, dir === 'side' ? 6 : 6, dir === 'side' ? 9 : 9, 1);
  p.rect(6, 8, 4, 5, robe); p.rect(6, 12, 4, 1, darken(robe, 0.35)); p.rect(5, 12, 1, 1, robe); p.rect(10, 12, 1, 1, robe);
  if (dir === 'down') { p.rect(8, 8, 1, 4, glow); p.px(7, 8, glow); }
  if (dir !== 'side') { p.rect(5, 8, 1, step ? 3 : 4, skin); p.rect(10, 8, 1, step ? 4 : 3, skin); }
  else p.rect(step ? 7 : 8, 9, 1, 3, sl);
  // tall head
  p.rect(5, 2, 6, 5, skin); p.rect(6, 1, 4, 1, skin); p.rect(6, 7, 4, 1, skin); p.rect(6, 1, 2, 1, sl); p.px(5, 2, sl); p.px(5, 3, sl);
  p.rect(10, 3, 1, 4, sd);
  if (dir === 'down') { p.rect(6, 4, 1, 2, glow); p.rect(9, 4, 1, 2, glow); p.px(6, 4, '#e3ffff'); p.px(9, 4, '#e3ffff'); p.px(8, 0, glow); p.px(7, 2, sd); p.px(8, 2, sd); }
  else if (dir === 'side') { p.rect(5, 4, 1, 2, glow); p.px(5, 4, '#e3ffff'); p.px(11, 2, glow); p.px(12, 3, glow); p.px(12, 4, darken(glow, 0.3)); p.px(8, 0, glow); }
  else { p.rect(7, 2, 2, 5, sd); p.px(8, 0, glow); p.px(7, 3, glow); p.px(8, 5, glow); }
}

function wizard(p: Pix, L: Look, dir: Dir, step: number): void {
  const skin = L.skin ?? '#f0c8a0', beard = L.hair ?? '#e8e4da', robe = L.coat ?? '#5a4a9a', hc = L.hatColor ?? robe;
  const rd = darken(robe, 0.3), rl = lighten(robe, 0.3), hd = darken(hc, 0.3), bd = darken(beard, 0.2);
  // robe
  p.rect(5, 9, 6, 3, robe); p.rect(4, 12, 8, 3, robe); p.rect(4, 14, 8, 1, rd); p.rect(10, 9, 1, 5, rd);
  p.px(step ? 4 : 11, 14, null); p.px(step ? 6 : 9, 14, '#e0c070');
  if (dir !== 'side') { p.rect(4, 9, 1, 3, robe); p.rect(11, 9, 1, 3, rd); p.px(4, step ? 11 : 12, skin); p.px(11, step ? 12 : 11, skin); p.rect(5, 12, 6, 1, '#e0c070'); }
  else { p.rect(step ? 6 : 7, 9, 2, 3, rl); p.px(step ? 6 : 7, 12, skin); }
  // head
  p.rect(4, 4, 8, 5, skin); p.px(4, 8, null); p.px(11, 8, null);
  if (dir === 'down') {
    p.rect(6, 5, 1, 2, K); p.rect(9, 5, 1, 2, K); p.rect(5, 4, 2, 1, beard); p.rect(9, 4, 2, 1, beard);
    p.rect(4, 7, 8, 2, beard); p.rect(5, 9, 6, 1, beard); p.rect(6, 10, 4, 1, beard); p.rect(7, 11, 2, 1, bd); p.px(7, 7, skin); p.px(8, 7, skin); p.px(5, 9, bd); p.px(10, 9, bd);
  } else if (dir === 'up') {
    p.rect(4, 4, 8, 4, beard); p.rect(5, 8, 6, 1, bd); p.px(7, 6, bd); p.px(9, 5, bd);
  } else {
    p.rect(5, 5, 1, 2, K); p.rect(8, 4, 4, 4, beard); p.rect(4, 7, 4, 2, beard); p.rect(4, 9, 3, 2, beard); p.px(5, 11, bd); p.px(4, 7, skin); p.px(3, 6, skin);
  }
  // pointed hat
  p.rect(3, 3, 10, 1, hc); p.rect(2, 4, 12, 1, hd); p.rect(5, 2, 6, 1, hc); p.rect(6, 1, 4, 1, hc); p.rect(7, 0, 3, 1, hc); p.px(9, 0, hd); p.px(6, 1, lighten(hc, 0.35)); p.px(5, 2, lighten(hc, 0.35));
  if (dir !== 'up') p.px(8, 2, '#f6d76a');
  p.rect(5, 3, 6, 1, '#e0c070');
}

function vaelkor(p: Pix, L: Look, dir: Dir, step: number): void {
  const arm = L.coat ?? '#74538e', glow = L.skin ?? '#65e0e8', horn = L.hair ?? '#e0d8c8', legs = L.legs ?? '#33233f';
  const ad = darken(arm, 0.22), al = lighten(arm, 0.35), cape = '#3a2848', helm = darken(arm, 0.4);
  feet(p, dir, step, legs, 13, 5, 9, 2);
  // cape
  if (dir === 'up') { p.rect(3, 8, 10, 6, cape); p.rect(3, 13, 10, 1, '#170f20'); p.px(step ? 3 : 12, 13, null); p.rect(7, 9, 1, 5, '#170f20'); }
  else if (dir === 'down') { p.rect(2, 9, 2, 5, cape); p.rect(12, 9, 2, 5, cape); p.px(step ? 2 : 13, 13, null); }
  else { p.rect(9, 8, 4, 6, cape); p.px(12, step ? 13 : 8, null); }
  if (dir !== 'up') {
    p.rect(5, 9, 6, 4, ad); p.rect(5, 12, 6, 1, helm);
    if (dir === 'down') { p.rect(7, 10, 2, 2, glow); p.px(7, 10, '#e3ffff'); p.rect(5, 9, 6, 1, arm); }
    else { p.rect(6, 9, 2, 4, arm); p.px(step ? 6 : 7, 12, glow); }
  }
  // pauldrons
  if (dir === 'side') { p.rect(5, 7, 5, 2, arm); p.rect(5, 7, 5, 1, al); }
  else { p.rect(3, 7, 10, 2, arm); p.rect(3, 7, 10, 1, al); p.px(3, 9, arm); p.px(12, 9, ad); p.rect(7, 7, 2, 2, dir === 'up' ? cape : ad); }
  // helm + horned crown
  p.rect(5, 2, 6, 5, helm); p.rect(5, 2, 6, 1, '#e0c070'); p.px(5, 3, arm); p.px(6, 3, arm);
  if (dir === 'down') { p.rect(6, 4, 4, 1, glow); p.px(7, 4, helm); p.px(8, 4, helm); p.rect(7, 5, 2, 2, ad); p.px(8, 1, '#e0c070'); p.px(7, 1, '#e0c070'); }
  else if (dir === 'side') { p.rect(5, 4, 2, 1, glow); p.px(5, 5, ad); p.px(7, 1, '#e0c070'); }
  else { p.rect(7, 3, 2, 4, ad); p.px(8, 1, '#e0c070'); }
  const hl = lighten(horn, 0.3);
  if (dir === 'side') { p.px(8, 2, horn); p.px(9, 1, horn); p.px(10, 0, hl); p.px(6, 1, horn); p.px(5, 0, hl); }
  else { p.px(4, 3, horn); p.px(3, 2, horn); p.px(3, 1, horn); p.px(4, 0, hl); p.px(11, 3, horn); p.px(12, 2, horn); p.px(12, 1, horn); p.px(11, 0, hl); }
}

// ---------------------------------------------------------------- dog
const DOG: Record<string, string[]> = {
  down: [
    '',
    '',
    '.....tttttt.....',
    '...etttttttte...',
    '..eettttttttee..',
    '..eetkttttktee..',
    '..eettccccttee..',
    '...etccnnccte...',
    '.....cccccc.....',
    '....ttcccctt....',
    '....tttccttt....',
    '....tttccttt....',
    '....tttccttt....',
  ],
  up: [
    '',
    '',
    '.....tttttt.....',
    '...etttttttte...',
    '..eettttttttee..',
    '..eettttttttee..',
    '..eettttttttee..',
    '...etttttttte...',
    '.....tttttt.....',
    '....tttttttt....',
    '....tttttttt....',
    '....tttttttt....',
    '....tttttttt....',
  ],
  side: [
    '',
    '',
    '',
    '...ttt..........',
    '..ttttee........',
    '.tktttee........',
    'ncctttte........',
    '.cccttt.......t.',
    '...ttttttttttt..',
    '...tttttttttttt.',
    '...ttttttttttt..',
    '...tccccccccct..',
  ],
  sit: [
    '',
    '.....tttttt.....',
    '...etttttttte...',
    '..eettttttttee..',
    '..eetkttttktee..',
    '..eettccccttee..',
    '...etccnnccte...',
    '.....cccccc.....',
    '....ttcccctt....',
    '...tttccccttt...',
    '...tttccccttt...',
    '...tttccccttt...',
    '...ttcttttctt...',
    '....cc....cc....',
  ],
};
/** Frames 0-7 as humanoids, 8 = sitting facing down. */
export function paintDog(p: Pix, frame: number): void {
  const tan = '#d9a066', cream = '#f2dcb0', ear = '#8a5a3a', td = darken(tan, 0.25);
  const pal = { t: tan, c: cream, e: ear, k: K, n: K };
  const f = frame % 9;
  const d = Math.floor(f / 2), step = f % 2;
  if (f === 8) {
    p.stamp(DOG.sit!, pal);
    p.px(13, 12, tan); p.px(14, 11, tan); p.px(14, 10, cream);
  } else if (d === 0) {
    p.stamp(DOG.down!, pal);
    p.rect(4, 13, 2, step ? 1 : 2, cream); p.rect(10, 13, 2, step ? 2 : 1, cream);
    p.px(12, 10, tan); p.px(13, step ? 10 : 9, tan);
  } else if (d === 1) {
    p.stamp(DOG.up!, pal);
    p.rect(4, 13, 2, step ? 1 : 2, td); p.rect(10, 13, 2, step ? 2 : 1, td);
    p.rect(step ? 8 : 7, 9, 2, 3, cream); p.px(step ? 9 : 6, 8, cream);
  } else {
    p.stamp(DOG.side!, pal);
    p.px(14, 7, tan); p.px(15, step ? 7 : 6, tan); p.px(15, step ? 6 : 5, cream);
    if (step) { p.rect(3, 12, 2, 2, tan); p.rect(6, 12, 2, 3, td); p.rect(10, 12, 2, 3, td); p.rect(13, 12, 2, 2, tan); p.px(3, 13, cream); p.px(14, 13, cream); }
    else { p.rect(4, 12, 2, 3, tan); p.rect(6, 12, 1, 2, td); p.rect(11, 12, 2, 3, tan); p.rect(10, 12, 1, 2, td); p.rect(4, 14, 2, 1, cream); p.rect(11, 14, 2, 1, cream); }
  }
  // scruffy fur
  p.map((x, y, c) => (c === tan && hash(x, y, 90) < 0.14 ? lighten(tan, 0.3) : c === tan && hash(x, y, 91) < 0.08 ? td : undefined));
  p.outline();
  if (d === 3 && f !== 8) p.mirror();
}

// ---------------------------------------------------------------- enemies
export const ENEMY_BODIES = ['blob', 'crawler', 'floater', 'plant', 'knight', 'bat', 'mite', 'wisp', 'golem', 'fish', 'serpent', 'eye', 'shade', 'beetle', 'spider', 'crystal', 'turret'] as const;

function lum(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11;
}

export function paintEnemy(p: Pix, body: string, colors: readonly [string, string, string], f: number): void {
  const [m, d, l] = colors;
  const k = p.w / 16;
  const r = (v: number): number => Math.round(v * k);
  const E = (cx: number, cy: number, rx: number, ry: number, c: string): void => p.ell(cx * k, cy * k, rx * k, ry * k, c);
  const B = (cx: number, cy: number, rx: number, ry: number, base = m, dark = d, light = l): void => p.ball(cx * k, cy * k, rx * k, ry * k, base, dark, light);
  const R = (x: number, y: number, w: number, h: number, c: string): void => p.rect(r(x), r(y), Math.max(1, r(w)), Math.max(1, r(h)), c);
  const Ln = (x0: number, y0: number, x1: number, y1: number, c: string): void => {
    p.line(r(x0), r(y0), r(x1), r(y1), c);
    if (k > 1) p.line(r(x0) + 1, r(y0), r(x1) + 1, r(y1), c);
  };
  const P = (pts: number[], c: string): void => p.poly(pts.map((v) => v * k), c);
  const eyeC = lum(m) < 95 ? l : K;
  const eyes = (x1: number, x2: number, y: number, c = eyeC): void => { R(x1, y, 1, 2, c); R(x2, y, 1, 2, c); };

  switch (body) {
    case 'crawler': {
      for (let i = 0; i < 3; i++) {
        const y = 7 + i * 2.2, w = (i + f) % 2;
        Ln(3, y, 1, y + 1 + w, d); Ln(13, y, 15, y + 1 + w, d);
        Ln(1, y + 1 + w, 0.5, y + 2 + w, d); Ln(15, y + 1 + w, 15.4, y + 2 + w, d);
      }
      B(8, 9.5, 5.6, 3.6);
      R(5.5, 6.5, 1, 5, d); R(10, 6.5, 1, 5, d); R(7.5, 6, 1, 3, l);
      eyes(6.5, 9, 11);
      Ln(6, 13, 5, 14.5, d); Ln(10, 13, 11, 14.5, d);
      break;
    }
    case 'floater': {
      for (let y = 8; y <= 14; y++) {
        const cx = 8 + Math.sin((y + f * 2.5) * 1.1) * 1.3, w = (15.5 - y) * 0.8;
        R(cx - w / 2, y, w, 1, y > 11 ? d : m);
      }
      B(8, 6, 5, 4.6);
      R(2.5, 6 + f, 1, 2, m); R(12.8, 7 - f, 1, 2, m);
      R(5.5, 5, 2, 2.4, K); R(9, 5, 2, 2.4, K); R(6, 5, 1, 1, l); R(9.5, 5, 1, 1, l);
      R(7.5, 8.5, 1.4, 1, K);
      break;
    }
    case 'plant': {
      P([1, 13.5, 7, 11.5, 8, 14, 3, 15.5], d); P([15, 13.5, 9, 11.5, 8, 14, 13, 15.5], d);
      Ln(3, 14, 6, 13, l); Ln(13, 14, 10, 13, l);
      R(7.2, 8, 1.8, 6, d); R(7.2, 8, 0.8, 6, mix(d, l, 0.4));
      B(8, 5.5 - f * 0.5, 4.8, 4.2);
      if (f) { E(8, 6, 2.4, 2, K); R(6.5, 4.6, 1, 1, '#f4efd0'); R(9, 4.6, 1, 1, '#f4efd0'); R(7.6, 7, 1, 1, '#e05050'); }
      else { R(5, 6.5, 6, 1, K); R(6, 7.2, 1, 1, '#f4efd0'); R(9, 7.2, 1, 1, '#f4efd0'); }
      eyes(5.5, 10, 2.8 - f * 0.5);
      break;
    }
    case 'knight': {
      R(5, 12, 2.4, f ? 2 : 3, d); R(8.8, 12, 2.4, f ? 3 : 2, d);
      R(5, 7, 6, 5, m); R(5, 11, 6, 1, d); R(5, 7, 6, 1, l); R(9.6, 8, 1.4, 3, d);
      R(5, 1.6, 6, 5.4, m); R(5, 1.6, 6, 1, l); R(5, 2.6, 1, 3, l); R(10, 2.6, 1, 4.4, d);
      R(5.6, 4, 4.8, 1.2, K); R(6.4, 4, 1, 1, l); R(8.6, 4, 1, 1, l); R(7.5, 5.2, 1, 1.8, d);
      R(7.4, 0.4, 1.4, 1.4, '#c4493e');
      // shield + sword
      P([1.4, 7, 6, 7, 6, 11.4, 3.7, 13.6, 1.4, 11.4], l); P([2.4, 8, 5, 8, 5, 11, 3.7, 12.3, 2.4, 11], m); R(3.2, 9, 1, 2, l);
      R(12, 3.4 + f, 1, 7, '#e8e8f0'); R(11, 10 + f, 3, 1, d); R(12, 11 + f, 1, 1.4, d);
      break;
    }
    case 'bat': {
      if (f) { P([6.5, 7, 2, 8, 0.4, 13, 2.6, 11.4, 4.4, 12.6, 6.5, 10], m); P([9.5, 7, 14, 8, 15.6, 13, 13.4, 11.4, 11.6, 12.6, 9.5, 10], m); Ln(6, 8, 2, 11, d); Ln(10, 8, 14, 11, d); }
      else { P([6.5, 8, 2.4, 2.4, 0.4, 7.6, 2.6, 6.6, 4.2, 9.4, 6.5, 10], m); P([9.5, 8, 13.6, 2.4, 15.6, 7.6, 13.4, 6.6, 11.8, 9.4, 9.5, 10], m); Ln(6, 8, 2.6, 4, d); Ln(10, 8, 13.4, 4, d); }
      P([5.6, 4, 7, 6, 5.6, 7], m); P([10.4, 4, 9, 6, 10.4, 7], m);
      B(8, 8.4 + f * 0.5, 2.8, 3);
      eyes(6.6, 9, 7.2 + f * 0.5, lum(m) < 140 ? '#f4d060' : K);
      R(7.3, 10 + f * 0.5, 0.7, 1, '#f4efd0'); R(8.4, 10 + f * 0.5, 0.7, 1, '#f4efd0');
      break;
    }
    case 'mite': {
      const w = f ? 1 : 0;
      Ln(5, 8 + w, 3.6, 7 + w, d); Ln(5, 10, 3.6, 11 - w, d); Ln(11, 8 + w, 12.4, 7 + w, d); Ln(11, 10, 12.4, 11 - w, d);
      Ln(7, 6.6, 6 - w, 4.6, d); Ln(9, 6.6, 10 + w, 4.6, d);
      B(8, 9.2, 3, 2.7);
      R(6.6, 9, 1, 1, eyeC); R(9, 9, 1, 1, eyeC); R(7.6, 7, 1, 1, l);
      break;
    }
    case 'wisp': {
      const t = f ? 1.6 : -1.6;
      P([3.6, 10, 5, 6, 8 + t, 1, 11, 6, 12.4, 10], m);
      E(8, 10, 4.6, 4.2, m); P([3, 5 + f, 4, 3 + f, 4.6, 6 + f], d); P([12.4, 4 - f, 13, 6.4 - f, 11.6, 6.4 - f], d);
      E(8, 10.4, 3, 2.9, l); P([6, 9, 8 + t * 0.5, 4.6, 10, 9], l);
      E(8, 11.2, 1.5, 1.4, '#fff8e0');
      eyes(6.6, 9, 9, K);
      for (let x = 4; x < 12; x++) if (hash(x, f, 92) < 0.5) R(x, 13.4, 1, 1, d);
      break;
    }
    case 'golem': {
      R(4, 12, 3.2, 3, d); R(8.8, 12, 3.2, 3, d);
      R(3, 5, 10, 8, m); R(3, 5, 10, 1, l); R(3, 6, 1, 6, l); R(11, 6, 2, 7, d); R(4, 12, 8, 1, d);
      R(0.6, 6 + f, 3, 6.4, m); R(0.6, 6 + f, 3, 1, l); R(0.6, 11 + f, 3, 2, d);
      R(12.4, 7 - f, 3, 6.4, m); R(12.4, 7 - f, 3, 1, l); R(12.4, 12 - f, 3, 2, d);
      R(5.6, 1.4, 5, 4.2, m); R(5.6, 1.4, 5, 1, l); R(9.6, 2.4, 1, 3, d);
      R(6.2, 3.4, 1.4, 1.2, '#f6d76a'); R(8.6, 3.4, 1.4, 1.2, '#f6d76a'); R(6.2, 2.6, 4, 0.7, K);
      Ln(5, 7, 7, 9, d); Ln(7, 9, 6, 11, d); Ln(10, 6.4, 9, 8.4, d); R(7.6, 7, 1.2, 1.2, l);
      break;
    }
    case 'fish': {
      const w = f ? 1.5 : 0;
      P([10.4, 8.5, 15.4, 4.6 + w, 13.6, 8.5, 15.4, 12.4 - w], d);
      P([5, 5.6, 8.4, 2.6, 10.4, 5.8], d); P([6, 11.4, 8, 13.6, 9.4, 11.2], d);
      B(7, 8.5, 5.6, 3.7);
      R(3, 10, 6, 1, l); R(4.4, 11, 4, 0.8, l);
      R(3, 7, 2, 2, '#f4efd0'); R(3, 7.6, 1, 1.2, K); R(1.4, 9.4, 1.6, 0.8, K);
      R(7.4, 7, 0.8, 3, d); R(9.4, 7.4, 0.8, 2.2, d);
      break;
    }
    case 'serpent': {
      B(8, 12, 6.2, 2.9);
      E(8, 10.7, 4.5, 2.3, d); E(8, 10.3, 4.1, 2, m); R(5.4, 9.6, 5, 0.8, l);
      const s = f ? 0.8 : -0.4;
      R(6.6 + s * 0.5, 5.4, 3, 5, m); R(6.6 + s * 0.5, 5.4, 1, 5, l); R(8.8 + s * 0.5, 6, 0.9, 4, d);
      for (let y = 6.4; y < 10; y += 1.7) R(7.4 + s * 0.5, y, 1.5, 0.7, d);
      B(8 + s, 3.9, 3.4, 2.7);
      eyes(6.2 + s, 9 + s, 3.2, '#f6d76a'); R(6.2 + s, 4, 1, 0.8, K); R(9 + s, 4, 1, 0.8, K);
      R(7.6 + s, 6.4, 1, f ? 2.2 : 1.2, '#e05050'); if (f) { R(6.8 + s, 8.4, 0.8, 0.8, '#e05050'); R(8.6 + s, 8.4, 0.8, 0.8, '#e05050'); }
      break;
    }
    case 'eye': {
      const w = f ? 1 : 0;
      Ln(5, 12.6, 4 - w, 15, d); Ln(8, 13.4, 8 + w, 15.4, d); Ln(11, 12.6, 12 + w, 15, d);
      B(8, 7.6, 6.6, 6);
      E(8, 7.8, 4.9, 4.3, '#f4efe6'); R(4, 9.4, 1, 1, '#e0a0a0'); R(11.4, 6, 1, 1, '#e0a0a0');
      const ix = f ? 9 : 7.4;
      E(ix, 8, 2.6, 2.6, d); E(ix, 8, 1.3, 1.5, K); R(ix - 1.6, 6.4, 1, 1, '#ffffff');
      P([3, 4.6, 8, 2.4, 13, 4.6, 13, 3, 8, 1.4, 3, 3], m);
      break;
    }
    case 'shade': {
      const w = f ? 1 : 0;
      P([8, 1, 11.6, 3.6, 12.8, 9, 14.2 - w, 14, 11.4, 12.8, 9.8, 15.2 - w, 8, 13.2, 6.2, 15.2 - (1 - w), 4.6, 12.8, 1.8 + w, 14, 3.2, 9, 4.4, 3.6], m);
      P([8, 2, 4.8, 4.6, 4, 10, 5.4, 6.4, 8, 3.4], mix(m, l, 0.3));
      Ln(11, 6, 12, 11, d); Ln(8.6, 9, 9, 12.4, d);
      E(8, 5.8, 3, 2.5, d); E(8, 6, 2.4, 1.8, K);
      R(6.2, 5.4, 1.2, 1.2, l); R(8.8, 5.4, 1.2, 1.2, l);
      R(1.6 + w, 8.4, 1.6, 1, m); R(13 - w, 8.4, 1.6, 1, m);
      break;
    }
    case 'beetle': {
      const w = f ? 1 : 0;
      Ln(3.4, 6, 1, 4.4 + w, d); Ln(3, 9, 0.6, 9.4 - w, d); Ln(3.4, 11.6, 1.2, 13.4 + w, d);
      Ln(12.4, 6, 14.8, 4.4 + w, d); Ln(12.8, 9, 15.2, 9.4 - w, d); Ln(12.4, 11.6, 14.6, 13.4 + w, d);
      E(8, 12.6, 3, 2.3, d); R(6, 14.2, 1, 1.4, K); R(9, 14.2, 1, 1.4, K); R(6.6, 13, 1, 1, l); R(8.6, 13, 1, 1, l);
      B(8, 7.4, 5.7, 5.6);
      R(7.6, 2.4, 0.9, 10, d); R(4.6, 4.4, 1.2, 2.8, l); R(5.8, 3.4, 1.4, 1, l);
      R(5, 9, 1.2, 1.2, d); R(10, 6, 1.2, 1.2, d); R(10.4, 9.6, 1, 1, d);
      Ln(6.4, 1.8, 5, 0.6, d); Ln(9.4, 1.8, 10.8, 0.6, d);
      break;
    }
    case 'spider': {
      for (let i = 0; i < 4; i++) {
        const w = (i + f) % 2, ky = 2.6 + i * 2.4 + w * 0.6, fy = 5.6 + i * 3 - (i < 2 ? 3 : 0) + w;
        const kx = 3.4 - (i === 1 || i === 2 ? 1 : 0);
        Ln(6.4, 8.6, kx, ky, d); Ln(kx, ky, kx - 2.2, i < 2 ? fy - 2 : fy, d);
        Ln(9.6, 8.6, 16 - kx, ky, d); Ln(16 - kx, ky, 18.2 - kx, i < 2 ? fy - 2 : fy, d);
      }
      B(8, 6, 4, 3.8);
      R(7.5, 4, 1, 3.4, l); R(6.4, 5.2, 3.2, 0.9, l);
      E(8, 11, 2.8, 2.4, m); R(6, 12.6, 0.9, 1.4, d); R(9.2, 12.6, 0.9, 1.4, d);
      const ec = lum(m) < 140 ? '#e05050' : K;
      R(6.2, 10.6, 1, 1, ec); R(8.8, 10.6, 1, 1, ec); R(7.2, 11.6, 0.6, 0.6, ec); R(8.3, 11.6, 0.6, 0.6, ec);
      break;
    }
    case 'crystal': {
      const b = f ? 1 : 0;
      E(8, 14.6, 4 - b, 0.9, 'rgba(0,0,0,0.3)');
      P([3.4, 4.6 - b, 5.4, 8 - b, 3.6, 12 - b, 1.6, 8 - b], m); P([3.4, 4.6 - b, 3.5, 12 - b, 1.6, 8 - b], l);
      P([12.6, 5.6 - b, 14.6, 9 - b, 12.8, 12.4 - b, 11, 9 - b], d); P([12.6, 5.6 - b, 12.7, 12.4 - b, 11, 9 - b], m);
      P([8, 0.6 + b, 11.4, 6 + b, 8, 13 + b, 4.6, 6 + b], m); P([8, 0.6 + b, 8, 13 + b, 4.6, 6 + b], l); P([8, 6 + b, 11.4, 6 + b, 8, 13 + b], d);
      Ln(8, 1.6 + b, 8, 12 + b, mix(l, '#ffffff', 0.5)); R(6.2, 4.4 + b, 1, 1, '#ffffff');
      R(7.4, 6.4 + b, 1.4, 1.4, K); R(7.4, 6.4 + b, 0.7, 0.7, '#ffffff');
      break;
    }
    case 'turret': {
      R(2.6, 13, 10.8, 2.2, d); R(2.6, 13, 10.8, 0.8, m);
      R(4, 3.4, 8, 10, m); R(4, 3.4, 1, 10, l); R(10.6, 3.4, 1.4, 10, d);
      R(3, 1.4, 10, 2.4, m); R(3, 1.4, 10, 0.8, l); R(3, 3.2, 10, 0.7, d);
      R(4, 8.2, 8, 0.7, d);
      R(5, 5, 2.2, 2, K); R(8.8, 5, 2.2, 2, K); R(5.6, 5.6, 1, 1, f ? '#fff8e0' : l); R(9.4, 5.6, 1, 1, f ? '#fff8e0' : l);
      if (f) { R(5.8, 9.4, 4.4, 3, K); R(6.8, 10, 2.4, 1.6, l); R(7.4, 10.4, 1.2, 0.8, '#fff8e0'); }
      else { R(6.4, 10, 3.2, 1.8, K); R(7.4, 10.6, 1.2, 0.8, l); }
      R(1.6, 5 + f, 1.4, 2.4, d); R(13, 5 + f, 1.4, 2.4, d);
      break;
    }
    default: {
      // blob
      B(8, 10 + f * 0.6, 6 + f * 0.7, 4.8 - f * 0.6);
      R(4.6, 7.4 + f, 2, 1, mix(l, '#ffffff', 0.5)); R(4.6, 8.4 + f, 1, 1, mix(l, '#ffffff', 0.5));
      eyes(6, 9.2, 9 + f);
      R(7.4, 11.6 + f * 0.4, 1.4, 0.8, d);
    }
  }
  // crystal's drop shadow must not be outlined
  const shadow: number[] = [];
  p.d.forEach((c, i) => { if (c && c.startsWith('rgba')) { shadow.push(i); p.d[i] = null; } });
  p.outline();
  for (const i of shadow) if (p.d[i] == null) p.d[i] = 'rgba(0,0,0,0.3)';
}
