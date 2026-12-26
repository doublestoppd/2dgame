// Humanoids (player, NPCs), the dog, and procedural enemy bodies.
//
// House style: light comes from the top-left. Every body gets a 1px dark
// outline whose lit (top-left) edge is softened towards the colour it borders,
// and a thin ground shadow under its feet (fliers cast theirs a little apart).

import { K, Pix, darken, hash, lighten, mix } from './draw';

export interface Look {
  species?: string;
  skin?: string;
  hair?: string;
  coat?: string;
  legs?: string;
  hat?: string;
  hatColor?: string;
  /** The wizard without his wand in hand (poses draw it where it is needed). */
  emptyHanded?: boolean;
}

export const HERO_LOOK: Look = { species: 'human', skin: '#f0c8a0', hair: '#6b4a2f', coat: '#2f6f8f', legs: '#3b3350', hat: 'straw', hatColor: '#e0c070' };

export type Dir = 'down' | 'up' | 'side';

const SHADOW = 'rgba(21,15,31,0.34)';
const GOLD = '#e0c070';
const GLINT = '#fff8e0';
const isHex = (c: string | null): c is string => c != null && c.length === 7 && c[0] === '#';

/** Outline everything painted so far; outline pixels on the lit top-left side take a softer, tinted dark. */
export function rim(p: Pix, soft = 0.62): void {
  const src = p.d.slice();
  const at = (x: number, y: number): string | null => (x < 0 || y < 0 || x >= p.w || y >= p.h ? null : src[y * p.w + x]!);
  p.outline();
  for (let y = 0; y < p.h; y++)
    for (let x = 0; x < p.w; x++) {
      const i = y * p.w + x;
      if (src[i] != null || p.d[i] == null) continue;
      if (at(x - 1, y) != null || at(x, y - 1) != null) continue;
      const n = at(x, y + 1) ?? at(x + 1, y);
      if (isHex(n)) p.d[i] = darken(n, soft);
    }
}

/** A soft dark strip on the ground row `y`, between cx-hw and cx+hw, only where nothing is painted. */
export function groundShadow(p: Pix, cx: number, hw: number, y = p.h - 1): void {
  for (let x = Math.ceil(cx - hw); x < cx + hw; x++) if (p.get(x, y) == null) p.px(x, y, SHADOW);
}

/** Draws with a vertical offset (the walk bob). */
interface Pen {
  r(x: number, y: number, w: number, h: number, c: string | null): void;
  d(x: number, y: number, c: string | null): void;
}
const pen = (p: Pix, oy: number): Pen => ({
  r: (x, y, w, h, c) => p.rect(x, y + oy, w, h, c),
  d: (x, y, c) => p.px(x, y + oy, c),
});

// ---------------------------------------------------------------- humanoids
/** Frame order: down0 down1 up0 up1 left0 left1 right0 right1. Frame 0 stands, frame 1 is the stride (body dips 1px). */
export function paintHumanoid(p: Pix, look: Look, frame: number): void {
  const d = Math.floor(frame / 2) % 4;
  const step = frame % 2;
  const dir: Dir = d === 0 ? 'down' : d === 1 ? 'up' : 'side';
  body(p, look, dir, step);
  if (d === 3) p.mirror();
  rim(p);
  groundShadow(p, 8, look.species === 'cairn' || look.species === 'vaelkor' ? 6 : 5);
}

/** The bare figure without outline or shadow; art/poses.ts bends it into the acting poses. */
export function body(p: Pix, look: Look, dir: Dir, step: number): void {
  switch (look.species) {
    case 'sylvan': sylvan(p, look, dir, step); break;
    case 'cairn': cairn(p, look, dir, step); break;
    case 'veil': veil(p, look, dir, step); break;
    case 'wizard': wizard(p, look, dir, step, look.emptyHanded === true); break;
    case 'vaelkor': vaelkor(p, look, dir, step); break;
    default: human(p, look, dir, step);
  }
}

/** A stable 0..3 pick from a look's colours, so that villagers differ in more than their palette. */
function variety(L: Look): number {
  const s = `${L.hair ?? ''}${L.coat ?? ''}${L.skin ?? ''}`;
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % 4;
}

/** Hats sit on a head whose hair starts at row 2 and whose face spans x 4..11. */
function hatOn(u: Pen, hat: string, hc: string, dir: Dir, skin: string): void {
  const hd = darken(hc, 0.3), hdd = darken(hc, 0.5), hl = lighten(hc, 0.4);
  if (hat === 'straw') {
    // domed crown with a band, and a wide brim that shades the brow
    u.r(6, 0, 4, 1, hc); u.r(5, 1, 6, 2, hc); u.r(6, 0, 2, 1, hl); u.d(5, 1, hl); u.r(9, 1, 2, 1, hd);
    u.r(5, 2, 6, 1, hdd);
    u.r(2, 3, 12, 1, hc); u.r(2, 3, 5, 1, hl); u.r(11, 3, 3, 1, hd);
    u.r(3, 4, 10, 1, hd);
    if (dir !== 'up') { u.d(dir === 'side' ? 4 : 7, 1, hl); }
    else u.r(6, 4, 4, 1, hdd);
  } else if (hat === 'hood') {
    u.r(5, 1, 6, 1, hc); u.r(4, 2, 8, 2, hc); u.r(5, 1, 3, 1, hl); u.d(4, 2, hl);
    if (dir === 'down') {
      u.r(3, 3, 1, 5, hc); u.r(12, 3, 1, 5, hd); u.d(3, 3, hl);
      u.r(4, 4, 1, 4, hd); u.r(11, 4, 1, 4, hdd); u.r(5, 4, 6, 1, hd);
      u.r(4, 8, 8, 1, hc); u.r(6, 8, 4, 1, skin); u.r(9, 8, 3, 1, hd);
    } else if (dir === 'up') {
      u.r(3, 3, 10, 5, hc); u.r(3, 3, 1, 4, hl); u.r(11, 4, 2, 4, hd); u.r(4, 8, 8, 1, hd);
      u.r(7, 7, 2, 3, hd); u.d(7, 7, hc); u.r(7, 9, 2, 1, hdd);
    } else {
      u.r(6, 2, 7, 6, hc); u.r(5, 2, 1, 2, hc); u.r(6, 4, 1, 4, hd); u.r(7, 8, 5, 1, hd); u.r(11, 4, 2, 4, hd);
      u.d(12, 2, null); u.d(13, 4, hc); u.d(13, 5, hd); u.d(6, 2, hl); u.d(7, 2, hl);
    }
  } else if (hat === 'cap') {
    u.r(5, 1, 6, 1, hc); u.r(4, 2, 8, 2, hc); u.r(5, 1, 3, 1, hl); u.d(4, 2, hl); u.r(10, 2, 2, 2, hd);
    if (dir === 'down') { u.r(4, 4, 8, 1, hd); u.r(5, 5, 6, 1, hdd); u.d(7, 1, hdd); u.d(8, 1, hdd); }
    else if (dir === 'side') { u.r(1, 4, 6, 1, hd); u.r(1, 4, 2, 1, hdd); u.r(4, 3, 8, 1, hc); u.r(9, 3, 3, 1, hd); }
    else { u.r(4, 3, 8, 1, hd); u.r(7, 3, 2, 1, hdd); }
  } else if (hat === 'point') {
    // a tall cone whose tip flops to one side
    u.r(9, 0, 2, 1, hc); u.r(7, 0, 2, 1, hc); u.r(6, 1, 4, 1, hc); u.r(5, 2, 6, 1, hc); u.d(7, 0, hl); u.d(6, 1, hl); u.d(5, 2, hl); u.d(10, 0, hd); u.d(9, 1, hd); u.d(10, 2, hd);
    u.r(2, 3, 12, 1, hc); u.r(2, 3, 4, 1, hl); u.r(3, 4, 10, 1, hd);
    if (dir !== 'up') { u.r(5, 2, 6, 1, hdd); u.d(dir === 'side' ? 6 : 8, 2, '#f6d76a'); }
  } else if (hat === 'crown') {
    u.r(4, 2, 8, 2, hc); u.r(4, 3, 8, 1, hd); u.d(4, 1, hc); u.d(7, 1, hc); u.d(8, 1, hc); u.d(11, 1, hc); u.d(4, 2, hl); u.d(5, 2, hl); u.d(7, 0, hl);
    if (dir !== 'up') { u.d(dir === 'side' ? 5 : 6, 2, '#c4493e'); u.d(9, 2, '#65b7bc'); }
  }
}

function human(p: Pix, L: Look, dir: Dir, step: number): void {
  const skin = L.skin ?? '#f0c8a0', hair = L.hair ?? '#6b4a2f', coat = L.coat ?? '#5f7f4e', legs = L.legs ?? '#3b3350';
  const hat = L.hat ?? 'none', hc = L.hatColor ?? '#e0c070';
  const coatD = darken(coat, 0.3), coatL = lighten(coat, 0.32), skinD = darken(skin, 0.2), hairL = lighten(hair, 0.32), hairD = darken(hair, 0.3);
  const shoe = darken(legs, 0.4), blush = mix(skin, '#e0705e', 0.45);
  const u = pen(p, step);
  const style = hat === 'none' || hat === 'cap' || hat === 'crown' ? variety(L) : 0;

  // ---- legs
  if (dir === 'side') {
    if (step) { p.rect(4, 14, 3, 1, shoe); p.rect(9, 14, 3, 1, shoe); p.px(5, 13, legs); p.px(11, 13, legs); p.px(6, 14, legs); p.px(9, 14, legs); }
    else { p.rect(6, 13, 4, 1, legs); p.rect(5, 14, 5, 1, shoe); p.px(9, 14, legs); }
  } else if (step) {
    // one foot planted, the other lifted out of sight
    const fx = dir === 'down' ? 5 : 9;
    p.rect(fx, 14, 2, 1, shoe);
    p.px(dir === 'down' ? 9 : 6, 14, legs);
  } else {
    p.rect(5, 13, 2, 1, legs); p.rect(9, 13, 2, 1, legs); p.rect(5, 14, 2, 1, shoe); p.rect(9, 14, 2, 1, shoe);
  }

  // ---- torso and arms
  if (dir === 'side') {
    u.r(6, 9, 5, 4, coat); u.r(6, 12, 5, 1, coatD); u.r(10, 9, 1, 3, coatD);
    if (step) {
      // far arm swings back, near arm forward
      u.r(11, 10, 1, 2, coatD); u.d(11, 12, skinD);
      u.r(5, 10, 2, 2, coatL); u.d(4, 11, coatL); u.d(4, 12, skin);
    } else { u.r(7, 9, 2, 3, coatL); u.d(8, 11, coat); u.r(7, 12, 2, 1, skin); }
  } else {
    u.r(5, 9, 6, 4, coat); u.r(5, 9, 1, 3, coatL); u.r(10, 9, 1, 4, coatD); u.r(5, 12, 5, 1, coatD);
    const la = step ? 1 : 0;
    // arms: the left one swings forward (longer) on the stride, the right one back
    u.r(4, 9, 1, 3 + la, dir === 'down' ? coatL : coat); u.d(4, 12 + la, skin);
    u.r(11, 9, 1, 3 - la, coatD); u.d(11, 12 - la, skinD);
    if (dir === 'down') { u.d(7, 9, coatL); u.d(8, 9, coatL); u.d(7, 10, coatD); u.d(7, 11, coatD); u.d(8, 11, coatL); }
    else { u.r(6, 9, 4, 1, coatD); u.d(8, 10, coatD); u.d(8, 11, coatD); }
  }

  // ---- head
  u.r(4, 3, 8, 6, skin); u.d(4, 8, null); u.d(11, 8, null);
  u.r(5, 2, 6, 1, hair); u.r(4, 3, 8, 1, hair);
  if (dir === 'down') {
    u.r(11, 5, 1, 3, skinD); u.d(10, 8, skinD);
    u.d(4, 4, hair); u.d(5, 4, hair); u.d(10, 4, hair); u.d(11, 4, hair); u.d(7, 4, hair);
    u.r(6, 5, 1, 2, K); u.r(9, 5, 1, 2, K);
    u.d(5, 7, blush); u.d(10, 7, blush);
    u.d(6, 2, hairL); u.d(7, 2, hairL); u.d(5, 3, hairL); u.d(10, 3, hairD); u.d(11, 4, hairD);
    if (style === 1) { u.r(3, 4, 1, 4, hair); u.r(12, 4, 1, 4, hairD); u.d(4, 5, hair); u.d(11, 5, hairD); u.d(3, 4, hairL); }
    else if (style === 2) { u.d(6, 1, hair); u.d(8, 1, hair); u.d(9, 1, hairD); u.d(8, 4, hair); }
    else if (style === 3) { u.r(7, 0, 2, 2, hair); u.d(7, 0, hairL); u.d(6, 4, hair); }
  } else if (dir === 'up') {
    u.r(4, 3, 8, 5, hair); u.r(5, 8, 6, 1, skinD);
    u.r(6, 2, 2, 1, hairL); u.r(5, 3, 2, 1, hairL); u.r(10, 4, 2, 4, hairD); u.r(5, 7, 6, 1, hairD); u.d(7, 5, hairD);
    if (style === 1) { u.r(3, 4, 1, 5, hair); u.r(12, 4, 1, 5, hairD); u.r(4, 8, 8, 1, hairD); u.r(5, 9, 6, 1, hairD); u.d(3, 4, hairL); }
    else if (style === 2) { u.d(6, 1, hair); u.d(8, 1, hair); u.d(9, 1, hairD); }
    else if (style === 3) { u.r(7, 0, 2, 2, hair); u.d(7, 0, hairL); }
  } else {
    u.d(3, 6, skin); u.d(4, 8, skinD); u.d(5, 8, skinD);
    u.r(7, 4, 5, 2, hair); u.r(9, 6, 3, 2, hair); u.d(5, 4, hair); u.d(6, 4, hair);
    u.r(5, 5, 1, 2, K); u.d(4, 7, blush); u.d(8, 6, skinD);
    u.d(6, 2, hairL); u.d(7, 2, hairL); u.d(5, 3, hairL); u.r(10, 5, 2, 3, hairD); u.d(11, 4, hairD);
    if (style === 1) { u.r(9, 8, 3, 1, hair); u.r(10, 9, 2, 1, hairD); u.r(12, 5, 1, 4, hairD); }
    else if (style === 2) { u.d(7, 1, hair); u.d(9, 1, hair); u.d(10, 1, hairD); }
    else if (style === 3) { u.r(11, 2, 2, 2, hair); u.d(11, 2, hairL); u.d(12, 3, hairD); }
  }
  hatOn(u, hat, hc, dir, skin);
  if (hat === 'straw' && dir === 'down') { u.d(4, 4, darken(hc, 0.3)); u.d(11, 4, darken(hc, 0.3)); }
}

function sylvan(p: Pix, L: Look, dir: Dir, step: number): void {
  // seedling folk: a big bud of a head under two leaves, a bark kilt, twig limbs
  const leaf = L.skin ?? '#8cc070', sprout = L.hair ?? '#4a8a55', bark = L.coat ?? '#8f6a42', legs = L.legs ?? '#6b4a2f';
  const leafD = darken(leaf, 0.24), leafL = lighten(leaf, 0.4), sl = lighten(sprout, 0.4), sd = darken(sprout, 0.3), barkD = darken(bark, 0.3);
  const u = pen(p, step);
  // twig legs with root toes
  if (step) { p.px(dir === 'up' ? 9 : 6, 14, legs); p.px(dir === 'up' ? 10 : 5, 14, legs); if (dir === 'side') p.px(10, 14, legs); }
  else { p.rect(6, 13, 1, 2, legs); p.rect(9, 13, 1, 2, legs); p.px(5, 14, legs); p.px(dir === 'side' ? 8 : 10, 14, legs); }
  // bark kilt
  u.r(6, 10, 4, 3, bark); u.r(5, 12, 6, 1, barkD); u.d(5, 12, bark); u.d(6, 10, lighten(bark, 0.3)); u.r(9, 10, 1, 2, barkD);
  // twig arms
  if (dir === 'side') { u.d(step ? 5 : 7, 11, bark); u.d(step ? 4 : 7, 12, legs); }
  else { u.d(4, step ? 12 : 11, bark); u.d(11, step ? 10 : 11, barkD); u.d(5, 11, bark); u.d(10, 11, barkD); }
  // head bud
  u.r(4, 4, 8, 6, leaf); u.r(5, 3, 6, 1, leaf); u.r(5, 10, 6, 1, leafD); u.r(3, 5, 1, 4, leaf); u.r(12, 5, 1, 4, leafD);
  u.r(11, 6, 1, 4, leafD); u.r(9, 9, 2, 1, leafD); u.d(4, 9, leafD); u.r(5, 4, 2, 1, leafL); u.d(4, 5, leafL); u.d(5, 3, leafL);
  // a pair of leaves on a short stem
  u.r(7, 2, 2, 1, sd);
  u.r(3, 1, 4, 1, sprout); u.r(4, 0, 2, 1, sprout); u.d(4, 0, sl); u.d(3, 1, sl); u.d(6, 1, sd);
  u.r(9, 1, 4, 1, sl); u.r(10, 0, 2, 1, sl); u.d(9, 1, sprout); u.d(12, 1, sprout);
  if (L.hat === 'crown') { u.d(7, 3, '#f1a6b4'); u.d(8, 3, '#f6d76a'); u.d(9, 3, '#f1a6b4'); }
  const pink = '#f1a6b4', eye = '#243524';
  if (dir === 'down') { u.r(6, 6, 1, 2, eye); u.r(9, 6, 1, 2, eye); u.d(5, 8, pink); u.d(10, 8, pink); u.d(7, 8, leafD); u.d(8, 8, leafD); }
  else if (dir === 'side') { u.r(5, 6, 1, 2, eye); u.d(4, 8, pink); u.d(9, 5, leafD); u.d(10, 6, leafD); u.d(11, 7, leafD); u.d(10, 8, leafD); }
  else { u.r(8, 4, 1, 6, leafD); u.d(7, 6, leafD); u.d(6, 5, leafD); u.d(9, 7, leafD); u.d(10, 6, leafD); }
}

function cairn(p: Pix, L: Look, dir: Dir, step: number): void {
  // stacked-stone folk: a boulder of a body, a smaller head stone, a pebble on top, fists like rocks
  const st = L.skin ?? '#99958b', moss = L.hair ?? '#6f9f52', sash = L.coat ?? '#a8453c', legs = L.legs ?? '#5e5c5a';
  const sd = darken(st, 0.28), sdd = darken(st, 0.5), sl = lighten(st, 0.38), sashD = darken(sash, 0.3), mossL = lighten(moss, 0.35);
  const u = pen(p, step);
  if (step) { p.rect(dir === 'up' ? 9 : 4, 14, 3, 1, legs); p.px(dir === 'up' ? 5 : 10, 14, darken(legs, 0.3)); }
  else { p.rect(4, 13, 3, 2, legs); p.rect(9, 13, 3, 2, legs); p.rect(4, 14, 3, 1, darken(legs, 0.3)); p.rect(9, 14, 3, 1, darken(legs, 0.3)); }
  // body boulder
  u.r(4, 7, 8, 6, st); u.d(4, 7, null); u.d(11, 7, null);
  u.r(5, 7, 5, 1, sl); u.r(4, 8, 1, 2, sl); u.r(10, 8, 2, 4, sd); u.r(4, 12, 8, 1, sd); u.d(11, 12, sdd);
  u.r(4, 10, 8, 1, sash); u.r(4, 11, 8, 1, sashD); u.d(4, 10, lighten(sash, 0.3));
  // fists
  const sw = step ? 1 : 0;
  if (dir === 'side') { u.r(5 - sw * 2, 9 + sw, 3, 3, st); u.r(5 - sw * 2, 9 + sw, 3, 1, sl); u.r(5 - sw * 2, 11 + sw, 3, 1, sd); }
  else {
    u.r(1, 9 + sw, 2, 3, st); u.r(1, 9 + sw, 2, 1, sl); u.d(2, 11 + sw, sd);
    u.r(13, 10 - sw, 2, 3, sd); u.r(13, 10 - sw, 2, 1, st); u.d(14, 12 - sw, sdd);
  }
  // head stone
  const hx = dir === 'side' ? 4 : 5;
  u.r(hx, 2, 6, 5, st); u.d(hx, 2, null); u.d(hx + 5, 2, null);
  u.r(hx + 1, 2, 4, 1, sl); u.r(hx, 3, 1, 3, sl); u.r(hx + 5, 3, 1, 4, sd); u.r(hx + 1, 6, 4, 1, sd);
  // pebble and moss cap
  u.r(hx + 2, 1, 2, 1, sd); u.d(hx + 2, 1, st); u.r(hx, 1, 2, 1, moss); u.d(hx, 1, mossL); u.d(hx + 4, 1, moss); u.d(hx, 2, moss);
  const amber = '#f6d76a';
  if (dir === 'down') {
    u.r(5, 4, 2, 2, sdd); u.r(9, 4, 2, 2, sdd); u.d(6, 4, amber); u.d(9, 4, amber); u.d(6, 5, '#d9a23a'); u.d(9, 5, '#d9a23a');
    u.r(7, 10, 2, 2, GOLD); u.d(7, 10, '#f8e6a0'); u.d(8, 11, '#a8842f'); u.d(9, 8, sd); u.d(5, 8, sl);
  } else if (dir === 'side') {
    u.r(4, 4, 2, 2, sdd); u.d(4, 4, amber); u.d(4, 5, '#d9a23a'); u.d(3, 5, st); u.d(8, 3, sd); u.d(8, 4, sd); u.d(7, 5, sd);
  } else {
    u.r(5, 1, 5, 1, moss); u.d(6, 2, moss); u.d(9, 2, mossL); u.d(7, 3, sd); u.d(7, 4, sd); u.d(8, 5, sd);
    u.d(6, 8, sd); u.d(7, 9, sd); u.d(10, 8, sdd); u.d(4, 8, moss); u.d(5, 8, mossL);
  }
}

function veil(p: Pix, L: Look, dir: Dir, step: number): void {
  // tall and slender: a long head, a narrow robe that reaches the ground, glowing eyes
  const skin = L.skin ?? '#9a7fc0', glow = L.hair ?? '#7be8e8', robe = L.coat ?? '#443052', legs = L.legs ?? '#33233f';
  const sd = darken(skin, 0.3), sl = lighten(skin, 0.38), rd = darken(robe, 0.35), rl = lighten(robe, 0.25), gl = '#e3ffff';
  const hat = L.hat ?? 'none', hc = L.hatColor ?? '#e0c070';
  const u = pen(p, step);
  const hy = hat === 'none' ? 0 : 2; // hats push the long head down into the shoulders
  // robe: narrow at the shoulders, flared and tattered at the hem
  u.r(6, 8, 4, 5, robe); u.r(5, 11, 6, 2, robe); p.rect(5, 13, 6, 2, robe); p.rect(4, 14, 8, 1, rd);
  p.px(step ? 4 : 11, 14, null); p.px(step ? 7 : 8, 14, null); p.px(step ? 10 : 5, 14, legs);
  u.r(9, 8, 1, 5, rd); p.rect(10, 12, 1, 2, rd); u.d(6, 8, rl); u.d(6, 9, rl); u.d(5, 11, rl);
  if (dir === 'down') { u.r(8, 9, 1, 3, glow); u.d(7, 9, glow); u.d(8, 9, gl); p.px(7, 13, glow); }
  if (dir === 'up') { u.d(7, 10, glow); u.d(8, 11, glow); }
  // long arms
  if (dir !== 'side') { u.r(5, 8, 1, step ? 3 : 4, sl); u.r(10, 8, 1, step ? 4 : 3, sd); u.d(5, 8, robe); u.d(10, 8, rd); }
  else { u.r(step ? 6 : 7, 9, 1, 3, sl); u.d(step ? 5 : 7, 12, sl); }
  // head
  u.r(5, 2 + hy, 6, 5 - hy, skin); u.r(6, 1 + hy, 4, 1, skin); u.r(6, 7, 4, 1, skin);
  u.r(6, 1 + hy, 2, 1, sl); u.r(5, 2 + hy, 1, 2, sl); u.r(10, 3 + hy, 1, 4 - hy, sd); u.d(9, 7, sd);
  const ey = 4 + (hy ? 1 : 0);
  if (dir === 'down') { u.r(6, ey, 1, 2, glow); u.r(9, ey, 1, 2, glow); u.d(6, ey, gl); u.d(9, ey, gl); if (!hy) { u.d(7, 2, glow); u.d(8, 2, gl); } }
  else if (dir === 'side') {
    u.r(5, ey, 1, 2, glow); u.d(5, ey, gl); u.d(4, 6, skin);
    if (!hy) { u.d(7, 2, glow); u.d(9, 3, sd); u.d(9, 5, glow); }
  } else { u.r(7, 3 + hy, 2, 4 - hy, sd); if (!hy) { u.d(7, 3, glow); u.d(8, 5, glow); } }
  if (hat === 'hood') {
    const hd = darken(hc, 0.3), hl = lighten(hc, 0.4);
    u.r(6, 1, 4, 1, hc); u.r(5, 2, 6, 2, hc); u.d(6, 1, hl); u.d(5, 2, hl);
    if (dir === 'up') { u.r(4, 3, 8, 5, hc); u.r(10, 4, 2, 4, hd); u.r(5, 8, 6, 1, hd); }
    else if (dir === 'side') { u.r(7, 2, 5, 6, hc); u.r(7, 4, 1, 4, hd); u.r(10, 4, 2, 4, hd); u.r(8, 8, 3, 1, hd); }
    else { u.r(4, 3, 1, 5, hc); u.r(11, 3, 1, 5, hd); u.r(5, 4, 6, 1, hd); u.r(5, 8, 6, 1, hc); u.r(7, 8, 2, 1, skin); }
  } else if (hat !== 'none') hatOn(u, hat, hc, dir, skin);
}

function wizard(p: Pix, L: Look, dir: Dir, step: number, emptyHanded = false): void {
  const skin = L.skin ?? '#f0c8a0', beard = L.hair ?? '#e8e4da', robe = L.coat ?? '#5a4a9a', hc = L.hatColor ?? robe;
  const rd = darken(robe, 0.3), rl = lighten(robe, 0.3), hd = darken(hc, 0.3), hl = lighten(hc, 0.38), bd = darken(beard, 0.2), wood = '#8f6a42';
  const u = pen(p, step);
  // long robe with a gold hem; the hem swings on the stride
  u.r(5, 9, 6, 3, robe); p.rect(4, 12, 8, 3, robe); p.rect(4, 14, 8, 1, rd); u.r(10, 9, 1, 4, rd); p.rect(11, 12, 1, 2, rd); u.d(5, 9, rl); u.d(5, 10, rl); p.px(4, 12, rl);
  p.rect(4, 13, 8, 1, GOLD); p.px(4, 13, '#f8e6a0'); p.px(11, 13, '#a8842f');
  p.px(step ? 4 : 11, 14, null); p.px(step ? 7 : 8, 14, K);
  // a short wand with a small lit tip, held low in the far hand
  const wand = (x: number): void => { u.r(x, 8, 1, 4, wood); u.d(x, 11, darken(wood, 0.3)); u.d(x, 7, '#e3ffff'); u.d(x, 6, '#65e0e8'); };
  if (!emptyHanded) wand(dir === 'down' ? 13 : dir === 'up' ? 2 : 3);
  if (dir !== 'side') { u.r(4, 9, 1, 3, robe); u.r(11, 9, 1, 3, rd); u.d(dir === 'down' ? 12 : 3, 10, robe); u.d(dir === 'down' ? 12 : 3, 11, skin); u.d(dir === 'down' ? 4 : 11, step ? 11 : 12, skin); }
  else { u.r(5, 10, 2, 1, rl); u.d(4, 10, skin); u.d(6, 9, rl); }
  // head and beard
  u.r(4, 4, 8, 5, skin); u.d(4, 8, null); u.d(11, 8, null);
  if (dir === 'down') {
    u.r(6, 5, 1, 2, K); u.r(9, 5, 1, 2, K); u.r(5, 4, 2, 1, beard); u.r(9, 4, 2, 1, beard);
    u.r(4, 7, 8, 2, beard); u.r(5, 9, 6, 1, beard); u.r(6, 10, 4, 1, beard); u.r(7, 11, 2, 1, bd);
    u.d(7, 7, skin); u.d(8, 7, skin); u.d(10, 8, bd); u.d(10, 9, bd); u.d(9, 10, bd); u.d(7, 8, bd);
  } else if (dir === 'up') {
    u.r(4, 4, 8, 4, beard); u.r(5, 8, 6, 1, bd); u.d(7, 6, bd); u.d(9, 5, bd); u.r(10, 5, 2, 3, bd);
  } else {
    u.r(5, 5, 1, 2, K); u.d(3, 6, skin); u.r(8, 4, 4, 4, beard); u.r(4, 7, 4, 2, beard); u.r(4, 9, 3, 2, beard); u.d(5, 11, bd); u.d(4, 7, skin); u.r(10, 5, 2, 3, bd); u.d(6, 10, bd);
  }
  // pointed hat: wide brim, gold band, the tip bent over
  u.r(3, 3, 10, 1, hc); u.r(2, 4, 12, 1, hd); u.r(2, 4, 3, 1, hc); u.r(5, 2, 6, 1, hc); u.r(6, 1, 4, 1, hc); u.r(7, 0, 4, 1, hc);
  u.d(10, 0, hd); u.d(9, 1, hd); u.d(10, 2, hd); u.d(7, 0, hl); u.d(6, 1, hl); u.d(5, 2, hl); u.d(3, 3, hl);
  u.r(5, 3, 6, 1, GOLD); u.d(5, 3, '#f8e6a0');
  if (dir !== 'up') u.d(dir === 'side' ? 6 : 8, 3, '#c4493e');
}

function vaelkor(p: Pix, L: Look, dir: Dir, step: number): void {
  // imposing: horned helm, broad pauldrons, a cape that fills the frame, a cold glow in visor and chest
  const arm = L.coat ?? '#74538e', glow = L.skin ?? '#65e0e8', horn = L.hair ?? '#e0d8c8', legs = L.legs ?? '#33233f';
  const ad = darken(arm, 0.25), al = lighten(arm, 0.4), cape = '#3a2848', capeD = '#231730', capeL = '#573d6b', helm = darken(arm, 0.42), gl = '#e3ffff';
  const u = pen(p, 0);
  const sw = step ? 1 : 0;
  // greaves: he does not bob, he strides
  if (dir === 'side') { p.rect(step ? 4 : 6, 13, 3, 2, legs); p.rect(step ? 9 : 7, 13, 3, 2, darken(legs, 0.3)); p.px(step ? 4 : 6, 13, al); }
  else { p.rect(5, 13, 2, 2 - (dir === 'down' ? sw : 0), legs); p.rect(9, 13, 2, 2 - (dir === 'down' ? 0 : sw), legs); p.px(5, 13, ad); p.px(9, 13, ad); }
  // cape
  if (dir === 'up') {
    u.r(3, 7, 10, 7, cape); u.r(2, 10, 12, 4, cape); u.r(2, 14, 12, 1, capeD); u.r(11, 8, 2, 6, capeD); u.r(3, 8, 1, 5, capeL);
    u.r(7, 9, 1, 5, capeD); u.d(5, 11, capeL); u.d(5, 12, capeL); u.d(sw ? 2 : 13, 14, null); u.d(sw ? 6 : 9, 14, null);
  } else if (dir === 'down') {
    u.r(2, 8, 2, 6, cape); u.r(12, 8, 2, 6, capeD); u.r(1, 11, 1, 3, cape); u.r(14, 11, 1, 3, capeD); u.d(2, 9, capeL); u.d(sw ? 1 : 14, 13, null);
  } else { u.r(9, 7, 4, 7, cape); u.r(11, 9, 3, 5, capeD); u.r(10, 14, 4, 1, capeD); u.d(sw ? 13 : 10, 14, null); u.d(9, 8, capeL); u.d(9, 9, capeL); }
  if (dir !== 'up') {
    u.r(5, 9, 6, 4, ad); u.r(5, 12, 6, 1, helm);
    if (dir === 'down') { u.r(5, 9, 6, 1, arm); u.r(7, 10, 2, 2, glow); u.d(7, 10, gl); u.d(6, 10, arm); u.d(9, 11, helm); u.d(4, 10 + sw, ad); u.d(4, 11 + sw, glow); u.d(11, 10 - sw + 1, helm); }
    else { u.r(6, 9, 3, 4, arm); u.d(6, 9, al); u.r(step ? 5 : 7, 10, 2, 2, ad); u.d(step ? 4 : 7, 12, glow); }
  }
  // pauldrons
  if (dir === 'side') { u.r(5, 7, 5, 2, arm); u.r(5, 7, 4, 1, al); u.d(9, 8, ad); }
  else { u.r(2, 7, 12, 2, arm); u.r(2, 7, 5, 1, al); u.r(10, 8, 4, 1, ad); u.d(2, 9, arm); u.d(13, 9, ad); u.r(7, 7, 2, 2, dir === 'up' ? cape : helm); u.d(2, 7, null); u.d(13, 7, null); }
  // helm and horned crown
  u.r(5, 2, 6, 5, helm); u.r(5, 2, 6, 1, GOLD); u.d(5, 2, '#f8e6a0'); u.d(5, 3, arm); u.d(6, 3, arm); u.d(5, 4, arm);
  if (dir === 'down') { u.r(6, 4, 4, 1, glow); u.d(6, 4, gl); u.d(7, 4, helm); u.d(8, 4, helm); u.r(7, 5, 2, 2, ad); u.d(7, 1, GOLD); u.d(8, 1, GOLD); }
  else if (dir === 'side') { u.r(5, 4, 2, 1, glow); u.d(5, 4, gl); u.d(5, 5, ad); u.d(5, 6, ad); u.d(7, 1, GOLD); u.r(9, 3, 2, 4, darken(helm, 0.25)); }
  else { u.r(7, 3, 2, 4, ad); u.d(8, 1, GOLD); u.d(7, 1, GOLD); u.r(9, 3, 2, 4, darken(helm, 0.25)); }
  const hl = lighten(horn, 0.35), hd = darken(horn, 0.3);
  if (dir === 'side') { u.d(8, 2, hd); u.d(9, 1, horn); u.d(10, 0, hl); u.d(11, 0, horn); u.d(6, 1, horn); u.d(5, 0, hl); }
  else { u.d(4, 3, hd); u.d(3, 2, horn); u.d(3, 1, horn); u.d(2, 0, hl); u.d(3, 0, hl); u.d(11, 3, hd); u.d(12, 2, horn); u.d(12, 1, horn); u.d(13, 0, horn); u.d(12, 0, hl); }
}

// ---------------------------------------------------------------- hero-only poses
export const HERO_POSES = ['swim', 'swimvest', 'roll', 'cast'] as const;

/** Extra poses for the player's look, 8 frames each in the humanoid order (facing * 2 + flicker). */
export function paintHeroPose(p: Pix, look: Look, pose: string, frame: number): void {
  const d = Math.floor(frame / 2) % 4;
  const step = frame % 2;
  const dir: Dir = d === 0 ? 'down' : d === 1 ? 'up' : 'side';
  const coat = look.coat ?? '#2f6f8f', skin = look.skin ?? '#f0c8a0', hc = look.hatColor ?? '#e0c070', legs = look.legs ?? '#3b3350';
  const coatL = lighten(coat, 0.32), coatD = darken(coat, 0.3);
  if (pose === 'swim' || pose === 'swimvest') {
    // head and shoulders above the water, arms paddling, rings spreading around the chest
    body(p, look, dir, 0);
    p.rect(0, 12, 16, 4, null);
    for (let x = 0; x < 16; x++) if (p.get(x, 11) && (x < 5 || x > 10)) p.px(x, 11, null);
    if (dir === 'side') { p.rect(step ? 2 : 3, 10, 3, 1, coatL); p.px(step ? 1 : 2, step ? 10 : 11, skin); }
    else { p.rect(2, step ? 10 : 11, 2, 1, coatL); p.px(step ? 1 : 2, step ? 10 : 11, skin); p.rect(12, step ? 11 : 10, 2, 1, coat); p.px(step ? 13 : 14, step ? 11 : 10, skin); }
    if (pose === 'swimvest') {
      // the vest: rows of pale corks round his chest, and a red strap
      for (let x = 5; x < 11; x++) for (let y = 9; y < 12; y++) if (p.get(x, y)) p.px(x, y, y === 9 ? '#c4493e' : (x + (y === 11 ? 1 : 0)) % 2 ? '#e6c48c' : '#b8844a');
    }
    if (d === 3) p.mirror();
    rim(p);
    p.rect(0, 12, 16, 4, null);
    const foam = '#f2fbf6', wave = '#abdcd8';
    for (let x = 3; x < 13; x++) if ((x + step) % 4 !== 0) p.px(x, 12, x > 4 && x < 11 ? foam : wave);
    for (let x = 1; x < 15; x++) if ((x + step * 2) % 5 < 3) p.px(x, 13 + (x < 4 || x > 11 ? -1 : 0) + (x > 5 && x < 10 ? 1 : 0), wave);
    p.px(step ? 0 : 15, 11, foam); p.px(step ? 14 : 1, 10, foam);
    return;
  }
  if (pose === 'roll') {
    // tucked into a ball, hat and boots trading places, with speed lines trailing behind
    const hl = lighten(hc, 0.4), hd = darken(hc, 0.3), shoe = darken(legs, 0.4);
    const o = dir === 'up' ? -2 : 0;
    p.ball(8, 9.5 + o, 4.6, 4.4, coat, coatD, coatL);
    if (step) { p.ell(9.6, 11.2 + o, 2.7, 2.1, hc); p.rect(8, 12 + o, 4, 1, hd); p.px(8, 10 + o, hl); p.rect(4, 6 + o, 3, 2, shoe); p.px(4, 6 + o, legs); p.px(11, 8 + o, skin); p.px(12, 9 + o, skin); }
    else { p.ell(6.4, 7.6 + o, 2.7, 2.1, hc); p.rect(4, 8 + o, 4, 1, hd); p.px(5, 6 + o, hl); p.px(6, 6 + o, hl); p.rect(9, 12 + o, 3, 2, shoe); p.px(11, 12 + o, legs); p.px(4, 10 + o, skin); p.px(4, 11 + o, skin); }
    rim(p);
    groundShadow(p, 8, 5);
    // speed lines trail behind the ball: to the right when rolling left, above when rolling down, below when rolling up
    for (const [i, len, c] of [[0, 3, '#ffffff'], [1, 2, coatL], [2, 3, '#ffffff']] as const) {
      const wob = i === 1 ? 0 : step;
      for (let n = 0; n < len; n++) {
        if (dir === 'side') p.px(13 + n + (i === 1 ? 1 : 0), 6 + i * 3 + (i === 0 ? wob : i === 2 ? -wob : 0), c);
        else if (dir === 'down') p.px(5 + i * 3, 3 - n - (i === 1 ? 1 : 0) + wob, c);
        else p.px(5 + i * 3, 13 + n + (i === 1 ? 1 : 0) - wob, c);
      }
    }
    if (d === 3) p.mirror();
    return;
  }
  // cast: the wand arm thrust out the way he faces, a spark at its tip
  body(p, look, dir, 0);
  const wood = '#8f6a42', spark = '#65e0e8';
  let tx = 0, ty = 0;
  if (dir === 'down') { p.rect(4, 9, 1, 4, coatL); p.px(4, 13, skin); p.px(3, 13, wood); p.px(3, 14, wood); p.px(11, 12, null); p.px(11, 11, skin); tx = 3; ty = 15; }
  else if (dir === 'up') { p.rect(11, 9, 1, 3, null); p.px(11, 12, null); p.rect(12, 7, 1, 3, coat); p.px(12, 6, skin); p.px(13, 5, wood); p.px(13, 4, wood); tx = 13; ty = 3; }
  else { p.rect(7, 9, 2, 4, coat); p.rect(3, 10, 4, 1, coatL); p.px(2, 10, skin); p.px(1, 9, wood); p.px(0, 8, wood); tx = 0; ty = 7; }
  if (d === 3) { p.mirror(); tx = 15 - tx; }
  rim(p);
  groundShadow(p, 8, 5);
  p.px(tx, ty, '#ffffff');
  if (step) { p.px(tx - 1, ty, spark); p.px(tx + 1, ty, spark); p.px(tx, ty - 1, spark); p.px(tx, ty + 1, spark); }
  else { p.px(tx - 1, ty - 1, spark); p.px(tx + 1, ty + 1, spark); p.px(tx + 1, ty - 1, spark); p.px(tx - 1, ty + 1, spark); }
}

// ---------------------------------------------------------------- dog
// t tan, T light tan, d dark tan, c cream, e ear, k eye, n nose, r collar, g tag, p tongue
export const DOG: Record<string, string[]> = {
  down: [
    '',
    '',
    '...eeTTttttee...',
    '..eetTttttttee..',
    '..eettttttttee..',
    '..eetkttttktee..',
    '..eetkcnnckdee..',
    '...etccccccde...',
    '....tccppccd....',
    '....rrrrrrrr....',
    '....tTcggctd....',
    '....ttccccdd....',
    '....ttccccdd....',
  ],
  up: [
    '',
    '',
    '...eeTTttttee...',
    '..eetTttttttee..',
    '..eettttttttee..',
    '..eettttttdtee..',
    '..eetttttddtee..',
    '...ettttddde....',
    '.....rrrrrr.....',
    '.....Ttttdd.....',
    '....tTtttddd....',
    '....ttttttdd....',
    '....ttttttdd....',
  ],
  side: [
    '',
    '',
    '',
    '....TTttt.......',
    '...Tttttteee....',
    '...tkttteeeee...',
    '.cctkttteeeee...',
    'nccctttttee.....',
    '.cccctttrrtttt..',
    '...ctttrrtTTttt.',
    '.....tttttttttt.',
    '.....tccctttttd.',
    '.....tcccctttdd.',
  ],
  sit: [
    '',
    '...eeTTttttee...',
    '..eetTttttttee..',
    '..eettttttttee..',
    '..eetkttttktee..',
    '..eetkcnnckdee..',
    '...etccccccde...',
    '....tccppccd....',
    '....rrrrrrrr....',
    '...tTtcggctdd...',
    '..tTttccccttdd..',
    '..ttttccccttdd..',
    '..tttccttccddd..',
    '..tt.cc..cc.dd..',
    '..cc.cc..cc.cc..',
  ],
};
/** Fur colours of the dog, shared with his acting poses. */
export function dogPal(): Record<string, string> {
  const tan = '#d9a066', ear = '#8a5a3a';
  return { t: tan, T: lighten(tan, 0.35), d: darken(tan, 0.22), c: '#f6e3bc', e: ear, k: K, n: '#2a1f26', r: '#c4493e', g: '#f6d76a', p: '#f1909c', E: darken(ear, 0.3), w: '#ffffff' };
}
/** Frames 0-7 as humanoids, 8 = sitting facing down. */
export function paintDog(p: Pix, frame: number): void {
  const tan = '#d9a066', cream = '#f6e3bc', ear = '#8a5a3a', td = darken(tan, 0.22), tl = lighten(tan, 0.35), earD = darken(ear, 0.3);
  const pal = { t: tan, T: tl, d: td, c: cream, e: ear, k: K, n: '#2a1f26', r: '#c4493e', g: '#f6d76a', p: '#f1909c' };
  const f = frame % 9;
  const d = Math.floor(f / 2), step = f % 2;
  if (f === 8) {
    p.stamp(DOG.sit!, pal);
    // tail curled out to the side, ear shading, eye glints
    p.px(14, 12, tan); p.px(15, 11, tan); p.px(15, 10, cream);
    p.rect(12, 3, 2, 3, earD); p.px(2, 2, lighten(ear, 0.25));
  } else if (d === 0) {
    p.stamp(DOG.down!, pal, 0, step);
    p.rect(12, 4 + step, 2, 3, earD); p.px(2, 3 + step, lighten(ear, 0.25));
    // paws: both planted, or one lifted on the stride
    if (step) { p.rect(4, 14, 2, 1, cream); p.px(10, 14, td); p.px(11, 14, td); }
    else { p.rect(4, 13, 2, 1, tan); p.rect(10, 13, 2, 1, td); p.rect(4, 14, 2, 1, cream); p.rect(10, 14, 2, 1, cream); }
    // wagging tail behind the hip
    p.px(12, 11 + step, tan); p.px(13, step ? 11 : 10, tan); p.px(step ? 14 : 13, step ? 10 : 9, cream);
  } else if (d === 1) {
    p.stamp(DOG.up!, pal, 0, step);
    p.rect(12, 4 + step, 2, 3, earD); p.px(2, 3 + step, lighten(ear, 0.25));
    if (step) { p.rect(10, 14, 2, 1, td); p.px(4, 14, tan); p.px(5, 14, tan); }
    else { p.rect(4, 13, 2, 2, tan); p.rect(10, 13, 2, 2, td); }
    // tail up over the back, swishing from side to side
    const tx = step ? 8 : 7;
    p.rect(tx, 10 + step, 1, 2, td); p.px(tx, 9 + step, cream); p.px(step ? 9 : 6, 8 + step, cream); p.px(tx, 10 + step, tan);
  } else {
    p.stamp(DOG.side!, pal, 0, step);
    p.px(12, 5 + step, earD); p.px(12, 6 + step, earD); p.px(10, 7 + step, earD); p.px(11, 6 + step, earD); p.px(9, 4 + step, lighten(ear, 0.25));
    // tail held high, wagging
    if (step) { p.px(14, 9, tan); p.px(14, 8, tan); p.px(15, 7, tan); p.px(15, 6, cream); }
    else { p.px(14, 8, tan); p.px(15, 7, tan); p.px(15, 6, cream); }
    if (step) {
      // trot: front paw reaches out, hind paw kicks back, the other pair gathers under the belly
      p.px(5, 14, tan); p.rect(3, 14, 2, 1, cream); p.px(8, 14, td);
      p.px(13, 14, td); p.rect(14, 14, 1, 1, cream); p.px(10, 14, td);
    } else {
      p.rect(6, 13, 2, 1, tan); p.rect(5, 14, 3, 1, cream); p.px(8, 13, td);
      p.rect(12, 13, 2, 1, td); p.rect(11, 14, 3, 1, cream); p.px(10, 13, darken(td, 0.2));
    }
  }
  // scruffy fur
  p.map((x, y, c) => (c === tan && hash(x, y, 90) < 0.1 ? tl : undefined));
  if (d === 3 && f !== 8) p.mirror();
  rim(p);
  groundShadow(p, 8, f === 8 || d < 2 ? 5 : 7);
}

// ---------------------------------------------------------------- enemies
export const ENEMY_BODIES = ['blob', 'crawler', 'floater', 'plant', 'knight', 'bat', 'mite', 'wisp', 'golem', 'fish', 'serpent', 'eye', 'shade', 'beetle', 'spider', 'crystal', 'turret'] as const;

function lum(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11;
}

/**
 * Two frames per body. `colors` = [base, shade, accent]. Bodies are drawn in a
 * 16-unit space; 24px variants scale the masses by 1.5 and then add details of
 * their own (crests, plates, extra eyes) at native resolution, so a big one is
 * a different beast, not a magnified one. Side-on bodies face right.
 */
export function paintEnemy(p: Pix, body: string, colors: readonly [string, string, string], f: number): void {
  const [m, d, l] = colors;
  const k = p.w / 16;
  const big = k > 1;
  const r = (v: number): number => Math.round(v * k);
  const ml = lighten(m, 0.35), dd = darken(d, 0.35), hot = mix(l, '#ffffff', 0.55);
  const E = (cx: number, cy: number, rx: number, ry: number, c: string): void => p.ell(cx * k, cy * k, rx * k, ry * k, c);
  const B = (cx: number, cy: number, rx: number, ry: number, base = m, dark = d, light = ml): void => p.ball(cx * k, cy * k, rx * k, ry * k, base, dark, light);
  const R = (x: number, y: number, w: number, h: number, c: string | null): void => p.rect(r(x), r(y), Math.max(1, r(w)), Math.max(1, r(h)), c);
  const D = (x: number, y: number, c: string): void => p.rect(r(x), r(y), big ? 2 : 1, big ? 2 : 1, c);
  const Ln = (x0: number, y0: number, x1: number, y1: number, c: string): void => {
    p.line(r(x0), r(y0), r(x1), r(y1), c);
    if (big) p.line(r(x0) + 1, r(y0), r(x1) + 1, r(y1), c);
  };
  const P = (pts: number[], c: string): void => p.poly(pts.map((v) => v * k), c);
  const eyeC = lum(m) < 95 ? hot : K;
  /** A dark eye with a glint (or a glowing one on dark bodies). */
  const eye = (x: number, y: number, w = 1, h = 2, c = eyeC): void => {
    R(x, y, w, h, c);
    if (c === K && (big || w > 1)) p.px(r(x), r(y), '#ffffff');
  };
  /** Things drawn after the outline: thin legs, sparks, glows that must stay crisp. */
  const post: (() => void)[] = [];
  let shadowHalf = 5, floating = false;

  switch (body) {
    case 'crawler': {
      // armoured grub: a spiked dome of plates over a small dark head, six scuttling legs
      for (let i = 0; i < 3; i++) {
        const y = 8 + i * 2, w = (i + f) % 2;
        R(1 - w * 0.6, y + w * 0.6, 2.6, 1, d); R(12.4 + w * 0.6, y + (1 - w) * 0.6, 2.6, 1, d);
      }
      P([4.4, 4.6, 5.6, 1.4, 7, 3.6], l); P([7, 3.2, 8, 0.4, 9, 3.2], l); P([9, 3.6, 10.4, 1.4, 11.6, 4.6], l);
      B(8, 8, 5.6, 5);
      for (const by of [5.8, 9]) { Ln(3, by + 1.6, 5.4, by, d); Ln(5.4, by, 10.6, by, d); Ln(10.6, by, 13, by + 1.6, d); }
      D(5, 4, ml); D(6, 7.4, ml); D(5.4, 10.6, ml);
      E(8, 12.6, 3, 2, d); R(5.6, 12, 4.8, 0.8, dd);
      R(6.2, 12.4, 1.2, 1.2, hot); R(8.8, 12.4, 1.2, 1.2, hot);
      R(6, 14, 1, 1, dd); R(9.2, 14, 1, 1, dd);
      if (big) { for (const x of [5, 9, 14, 18]) { p.px(x, 6, l); p.px(x, 14, l); } p.rect(8, 21, 2, 2, l); p.rect(14, 21, 2, 2, l); p.rect(11, 10, 2, 1, hot); p.rect(11, 15, 2, 1, hot); }
      shadowHalf = 6;
      break;
    }
    case 'floater': {
      // jelly: a domed bell with a scalloped rim, trailing tentacles that curl in and out
      floating = true;
      const by = f ? 0.8 : 0;
      B(8, 6 + by, 5.6, f ? 4.2 : 4.8);
      R(2, 9.6 + by, 12, 3, null);
      for (const [i, tx] of [4.4, 6.8, 9.2, 11.6].entries()) {
        for (let y = 9.4; y <= (f ? 13 : 14.2) - (i % 2) * 0.8; y += 1 / k) {
          const cx = tx + Math.sin((y + i * 1.7 + f * 2.2) * 1.2) * 0.9;
          R(cx, y + by, 0.9, 0.8, y > 12 ? d : i % 2 ? m : mix(m, d, 0.5));
        }
      }
      R(2.8, 8.6 + by, 10.4, 1, d); for (const x of [3, 5.4, 7.6, 9.8, 12]) R(x, 9.4 + by, 1.2, 0.8, d);
      D(5.2, 3 + by, hot); D(9.6, 2.6 + by, l); D(11, 4.6 + by, l); D(7.4, 2 + by, l);
      eye(5.6, 5.2 + by, 1.4, 2.2, K); eye(9.2, 5.2 + by, 1.4, 2.2, K);
      R(7.4, 7.6 + by, 1.4, 0.7, dd);
      if (big) { p.rect(6, 3, 3, 1, hot); p.rect(5, 4, 1, 2, hot); for (const x of [6, 10, 14, 17]) p.px(x, 13 + (f ? 1 : 0), l); p.rect(11, 12 + (f ? 1 : 0), 2, 1, K); }
      break;
    }
    case 'plant': {
      // snapper: a toothy bulb on a bent stalk, a collar of petals, broad leaves at the root
      P([0.8, 13.4, 6.8, 11.2, 8, 14.2, 3, 15.4], d); P([15.2, 13.4, 9.2, 11.2, 8, 14.2, 13, 15.4], d);
      Ln(2.6, 13.8, 6, 12.6, l); Ln(13.4, 13.8, 10, 12.6, l);
      R(7.2, 8, 1.8, 6, d); R(7.2, 8, 0.8, 6, mix(d, l, 0.45));
      const hy = 5.4 - f * 0.6;
      // petals behind the head
      P([2, hy - 1, 4.4, hy - 3.4, 5.4, hy], l); P([14, hy - 1, 11.6, hy - 3.4, 10.6, hy], l); P([3.4, hy + 3.6, 2, hy + 1, 5.4, hy + 1.4], l); P([12.6, hy + 3.6, 14, hy + 1, 10.6, hy + 1.4], l);
      B(8, hy, 4.8, 4.2);
      D(5.4, hy - 2.6, ml); D(10.2, hy - 1.8, d); D(9, hy - 3.2, d);
      if (f) {
        E(8, hy + 0.8, 3, 2.3, K); R(6, hy + 1.2, 4, 1.2, '#b03a48');
        for (const x of [5.6, 7.2, 8.8, 10]) R(x, hy - 1, 0.8, 1, GLINT);
        for (const x of [6.4, 8, 9.4]) R(x, hy + 2.2, 0.8, 0.9, GLINT);
      } else {
        R(4.6, hy + 0.8, 6.8, 1, K);
        for (const x of [5.4, 7, 8.6, 10]) R(x, hy + 0.2, 0.8, 0.8, GLINT);
        for (const x of [6.2, 7.8, 9.4]) R(x, hy + 1.6, 0.8, 0.8, GLINT);
      }
      eye(5.6, hy - 2, 1, 1.4); eye(9.6, hy - 2, 1, 1.4);
      if (big) { p.rect(3, 19, 2, 1, hot); p.rect(19, 19, 2, 1, hot); p.px(11, 14, l); p.px(13, 17, l); p.rect(10, 1, 4, 1, l); p.px(11, 0, l); p.px(12, 0, l); }
      shadowHalf = 7;
      break;
    }
    case 'knight': {
      // armoured sentry: plumed helm with a lit visor, shield forward, blade bobbing at the shoulder
      const st = f ? 1 : 0;
      R(5.4, 12, 2.2, 3 - st, d); R(8.6, 12, 2.2, 2 + st, d); R(5.4, 14 - st, 2.2, 1, dd); R(8.6, 13 + st, 2.2, 1, dd);
      R(5, 7, 6, 5, m); R(5, 7, 6, 1, ml); R(5, 8, 1, 3, ml); R(9.6, 8, 1.4, 4, d); R(5, 11, 6, 1, d); R(7, 9, 2, 1, l);
      // pauldrons
      R(4, 6.6, 2.4, 1.8, ml); R(9.8, 6.6, 2.4, 1.8, m); R(10.6, 7.4, 1.6, 1, d);
      // helm
      R(5.2, 2, 5.6, 5, m); R(5.8, 1.4, 4.4, 1, m); R(5.8, 1.4, 2.4, 1, ml); R(5.2, 2.4, 1, 3, ml); R(9.8, 2.6, 1, 4.4, d);
      R(5.6, 4, 4.8, 1.3, K); R(6.2, 4.1, 1.1, 1, hot); R(8.6, 4.1, 1.1, 1, hot); R(7.5, 5.3, 1, 1.7, d);
      // plume
      R(7.2, 0, 1.6, 1.6, l); R(8.6, 0.4, 1.8, 1, l); R(10, 1, 1, 1.2, mix(l, d, 0.4));
      // shield
      P([0.8, 7, 5.6, 7, 5.6, 11.6, 3.2, 14, 0.8, 11.6], ml); P([1.8, 8, 4.6, 8, 4.6, 11.2, 3.2, 12.6, 1.8, 11.2], m); P([3.2, 8, 4.6, 8, 4.6, 11.2, 3.2, 12.6], d);
      R(2.7, 8.8, 1, 2.8, l); R(2, 9.6, 2.4, 0.9, l);
      // sword
      R(12.2, 2.4 + st, 1.1, 7.2, '#eef0f6'); R(12.9, 3.4 + st, 0.6, 6, '#a8a6b4'); R(11.2, 9.6 + st, 3.1, 1, l); R(12.2, 10.6 + st, 1.1, 1.6, dd);
      if (big) { p.rect(10, 0, 5, 1, l); p.rect(8, 15, 8, 1, l); p.rect(9, 18, 1, 1, hot); p.rect(14, 18, 1, 1, hot); p.px(4, 13, hot); p.px(18, 2, '#ffffff'); p.rect(6, 9, 2, 1, hot); p.rect(15, 9, 2, 1, d); }
      shadowHalf = 6;
      break;
    }
    case 'bat': {
      // wings thrown up, then swept down; ragged trailing edge, big ears, lantern eyes
      floating = true;
      const by = f ? 0.8 : 0;
      if (f) {
        P([6.5, 7.6, 2.4, 7.6, 0.4, 13.4, 2.2, 11.6, 3.4, 13, 4.6, 11.4, 6.5, 11.4], m); P([9.5, 7.6, 13.6, 7.6, 15.6, 13.4, 13.8, 11.6, 12.6, 13, 11.4, 11.4, 9.5, 11.4], m);
        Ln(6, 8.2, 1.4, 11.6, d); Ln(10, 8.2, 14.4, 11.6, d); Ln(4.4, 8.2, 3.4, 11.6, d); Ln(11.6, 8.2, 12.4, 11.6, d);
      } else {
        P([6.5, 8.4, 2.6, 1.6, 0.4, 7.8, 2, 6.4, 3.2, 8.8, 4.4, 7.6, 6.5, 10.6], m); P([9.5, 8.4, 13.4, 1.6, 15.6, 7.8, 14, 6.4, 12.8, 8.8, 11.6, 7.6, 9.5, 10.6], m);
        Ln(6, 8.4, 2.8, 3, d); Ln(10, 8.4, 13.2, 3, d); Ln(4.6, 7, 3.4, 4.6, ml); Ln(11.2, 7, 12.4, 4.6, ml);
      }
      P([5.4, 3.4 + by, 7.2, 6.4 + by, 5.2, 7.4 + by], m); P([10.6, 3.4 + by, 8.8, 6.4 + by, 10.8, 7.4 + by], m);
      D(5.8, 5.2 + by, l); D(9.8, 5.2 + by, l);
      B(8, 8.6 + by, 3, 3.2);
      const ec = lum(m) < 150 ? '#ffd766' : K;
      R(6.4, 7.4 + by, 1.2, 1.6, ec); R(8.6, 7.4 + by, 1.2, 1.6, ec); if (ec !== K) { D(6.4, 8 + by, K); D(8.8, 8 + by, K); }
      R(7, 10 + by, 0.8, 1.2, GLINT); R(8.4, 10 + by, 0.8, 1.2, GLINT);
      if (big) { p.rect(11, 9 + (f ? 1 : 0), 2, 1, l); p.px(1, f ? 17 : 9, l); p.px(22, f ? 17 : 9, l); p.rect(10, 19, 4, 1, d); p.px(11, 20, d); p.px(12, 20, d); p.px(8, 4 + (f ? 1 : 0), hot); p.px(15, 4 + (f ? 1 : 0), hot); }
      break;
    }
    case 'mite': {
      // a round little bug: split shell, feelers with bright tips, a hop between frames
      const hop = f ? -1 : 0, sp = f ? 1 : 0;
      for (const [i, y] of [7.6, 9.6, 11.4].entries()) {
        const lift = (i + f) % 2 ? 0.8 : 0;
        post.push(() => { Ln(4.4, y + hop, 2.4 - sp, y + 1 - lift + hop * 0.5, dd); Ln(11.4, y + hop, 13.4 + sp, y + 1 - lift + hop * 0.5, dd); });
      }
      Ln(6.6, 6.4 + hop, 5 - sp, 3.4 + hop, d); Ln(9.2, 6.4 + hop, 10.8 + sp, 3.4 + hop, d);
      D(5 - sp, 3 + hop, hot); D(10.8 + sp, 3 + hop, hot);
      B(8, 9.4 + hop, 4, 3.5);
      R(7.6, 6.4 + hop, 0.8, 3, d); D(5.6, 7.2 + hop, ml); D(10, 8 + hop, d);
      // face under the shell rim
      R(5, 10.4 + hop, 6, 1.6, d);
      R(5.6, 10.2 + hop, 1.6, 1.8, eyeC === K ? GLINT : hot); R(8.8, 10.2 + hop, 1.6, 1.8, eyeC === K ? GLINT : hot);
      D(6.4, 10.8 + hop, K); D(9, 10.8 + hop, K);
      if (big) { p.rect(11, 8 + hop, 2, 1, l); p.px(8, 12 + hop, l); p.px(15, 12 + hop, l); p.rect(10, 20 + hop, 1, 2, dd); p.rect(13, 20 + hop, 1, 2, dd); p.px(6, 13 + hop, hot); }
      shadowHalf = 4;
      break;
    }
    case 'wisp': {
      // a living flame: licking tip, bright heart, cinders flung off to either side
      floating = true;
      const t = f ? 1.8 : -1.6;
      P([3.4, 10, 4.6, 6, 8 + t, 0.8, 11.4, 6, 12.6, 10], m);
      E(8, 10, 4.7, 4.2, m);
      P([2.6, 5.6 + f, 3.6, 3 + f, 4.4, 6.4 + f], d); P([12.6, 3.6 - f, 13.4, 6.4 - f, 11.6, 6.6 - f], d);
      P([5.4, 9, 8 + t * 0.6, 3.8, 10.6, 9], ml); E(8, 10.4, 3.2, 3, l); P([6.2, 9, 8 + t * 0.4, 5.6, 9.8, 9], l);
      E(8, 11.4, 1.7, 1.5, GLINT);
      R(6.2, 9, 1.1, 2, K); R(8.8, 9, 1.1, 2, K);
      for (let x = 4; x < 12; x++) if (hash(x, f, 92) < 0.4) R(x, 13.6, 1, 0.8, d);
      post.push(() => { D(f ? 2 : 13, f ? 9 : 2, l); D(f ? 13.4 : 1.6, f ? 1.4 : 11, hot); });
      if (big) { p.rect(11, 20, 2, 1, '#ffffff'); p.px(7, 12, GLINT); p.px(16, 11, GLINT); p.rect(9, 17, 1, 1, K); p.rect(14, 17, 1, 1, K); p.rect(10, 19, 4, 1, K); p.px(11, 20, hot); }
      break;
    }
    case 'golem': {
      // a brute of piled stone: boulder shoulders, a small sunk head with one lit eye, fists that pound in turn
      if (!big) {
        // at 16px the brute is cut from four plain blocks so that head, arms and chest stay apart
        const a = f ? 1 : 0;
        p.rect(5, 13, 2, 2, d); p.rect(9, 13, 2, 2, d); p.rect(5, 14, 2, 1, dd); p.rect(9, 14, 2, 1, dd);
        p.rect(4, 6, 8, 7, m); p.rect(4, 6, 7, 1, ml); p.rect(4, 7, 1, 4, ml); p.rect(10, 7, 2, 6, d); p.rect(5, 12, 5, 1, d);
        p.rect(7, 8, 2, 3, l); p.rect(6, 9, 4, 1, l); p.px(7, 9, hot); p.px(8, 9, hot);
        p.rect(5, 1, 6, 5, m); p.rect(5, 1, 5, 1, ml); p.px(5, 2, ml); p.rect(10, 2, 1, 4, d); p.rect(6, 5, 4, 1, d);
        p.rect(6, 3, 4, 1, K); p.px(6, 3, hot); p.px(9, 3, hot);
        p.rect(1, 6 + a, 2, 7, m); p.rect(1, 6 + a, 2, 1, ml); p.rect(1, 7 + a, 1, 3, ml); p.rect(1, 12 + a, 2, 1, d); p.px(2, 11 + a, d);
        p.rect(13, 7 - a, 2, 7, d); p.rect(13, 7 - a, 2, 1, m); p.px(13, 8 - a, m); p.rect(13, 13 - a, 2, 1, dd);
        shadowHalf = 7;
        break;
      }
      R(4.6, 12, 2.6, 3, d); R(8.8, 12, 2.6, 3, d); R(4.6, 14, 2.6, 1, dd); R(8.8, 14, 2.6, 1, dd);
      P([4.6, 5, 11.4, 5, 10.8, 13, 5.2, 13], m); R(5, 5, 6, 1, ml); R(4.8, 6, 1, 5, ml); R(9.8, 6, 1.4, 7, d); R(5.4, 12, 5.4, 1, d);
      R(6, 1.6, 4, 4, m); R(6, 1.6, 3, 1, ml); R(9, 2.6, 1, 3, d); R(6.2, 3.2, 3.6, 1.2, K); R(6.8, 3.3, 2.2, 1, hot);
      B(2.8, 6.2, 2.5, 2.3); B(13.2, 6.2, 2.5, 2.3);
      const a = f ? 1 : 0;
      R(1, 8 + a, 2.2, 4, m); R(1, 8 + a, 1, 4, ml); R(0.6, 11 + a, 3, 2.6, m); R(0.6, 11 + a, 1, 2, ml); R(0.6, 13 + a, 3, 0.8, d);
      R(12.8, 9 - a, 2.2, 4, m); R(14, 9 - a, 1, 4, d); R(12.4, 12 - a, 3, 2.6, m); R(12.4, 12 - a, 3, 0.8, ml); R(12.4, 14 - a, 3, 0.8, d);
      // glowing rune and cracks
      R(7.4, 7, 1.2, 3.2, l); R(6.4, 8, 3.2, 1, l); D(7.6, 8, hot);
      Ln(5.6, 10.6, 6.6, 12, d); D(9, 6.6, d);
      if (big) { p.rect(5, 6, 3, 1, l); p.px(6, 7, l); p.rect(17, 7, 2, 1, d); p.rect(9, 1, 6, 1, d); p.px(10, 0, l); p.px(13, 0, l); p.rect(3, 18 + a, 2, 1, hot); p.rect(19, 19 - a, 2, 1, hot); p.px(8, 17, l); p.px(15, 12, l); }
      shadowHalf = 7;
      break;
    }
    case 'fish': {
      // snapping fish seen side-on, heading right: lashing tail, spiny back, jaw that gapes
      const w = f ? 1.6 : 0;
      P([4.6, 8.6, 0.6, 4.6 + w, 2.4, 8.6, 0.6, 12.6 - w], d); Ln(1.4, 6 + w, 3.4, 8, m); Ln(1.4, 11.2 - w, 3.4, 9.2, m);
      P([5.6, 5.8, 7.6, 2.2, 9, 4.4, 10.4, 3, 11, 5.8], d); P([7, 11.4, 8.4, 13.8, 10, 11.2], d);
      B(8.6, 8.6, 5.4, 3.7);
      R(5.6, 10.2, 6, 1, l); R(6.6, 11.2, 4, 0.8, l);
      R(5.8, 7, 0.8, 3, d); R(7.6, 6.6, 0.8, 3.4, d); D(8.6, 5.8, ml);
      R(10.6, 6.6, 2.2, 2.2, GLINT); R(11.4, 7.2, 1.2, 1.4, K);
      if (f) { R(11.6, 9.6, 2.6, 1.8, K); R(12, 9.6, 0.8, 0.8, GLINT); R(13.2, 9.6, 0.8, 0.8, GLINT); R(12.6, 10.8, 0.8, 0.7, GLINT); }
      else { R(11.8, 10, 2.2, 0.8, K); R(12.6, 9.4, 0.8, 0.7, GLINT); }
      R(9.4, 9, 1.2, 1.6, d);
      if (big) { for (const x of [9, 12, 15]) p.px(x, 3, l); p.rect(8, 12, 1, 3, l); p.rect(11, 11, 1, 4, l); p.px(20, 9, '#ffffff'); p.rect(5, 12, 2, 1, hot); }
      shadowHalf = 6;
      break;
    }
    case 'serpent': {
      // a hooded snake risen from its coils; it sways and tastes the air
      B(8, 12.2, 6.2, 2.8);
      E(8, 10.8, 4.6, 2.3, d); E(8, 10.4, 4.2, 2, m); R(5.2, 9.6, 5, 0.8, ml);
      for (const x of [3.4, 6, 10, 12.4]) R(x, 12.6, 1, 1.4, d);
      const s = f ? 0.9 : -0.5;
      R(6.6 + s * 0.5, 6, 3, 4.6, m); R(6.6 + s * 0.5, 6, 1, 4.6, ml); R(8.8 + s * 0.5, 6.4, 0.9, 4, d);
      for (let y = 7; y < 10.4; y += 1.6) R(7.4 + s * 0.5, y, 1.5, 0.7, l);
      // hood
      E(8 + s, 4.6, 4.6, 3.2, d); E(8 + s, 4.4, 3.8, 2.8, m); R(4.6 + s, 3.4, 1, 2, l); R(10.6 + s, 3.4, 1, 2, l);
      B(8 + s, 3.6, 2.8, 2.6);
      R(6.4 + s, 3, 1.1, 1.6, '#f6d76a'); R(8.8 + s, 3, 1.1, 1.6, '#f6d76a'); R(6.6 + s, 3.4, 0.7, 1, K); R(9, 3.4 + 0, 0.7, 1, K);
      R(7.6 + s, 5.8, 1, f ? 2.2 : 1.2, '#e05050'); if (f) { R(6.8 + s, 7.8, 0.8, 0.8, '#e05050'); R(8.6 + s, 7.8, 0.8, 0.8, '#e05050'); }
      if (big) { p.rect(11 + (f ? 1 : 0), 3, 2, 1, hot); p.px(4, 17, l); p.px(9, 19, l); p.px(15, 19, l); p.px(20, 17, l); p.rect(11 + (f ? 1 : 0), 1, 2, 1, l); }
      shadowHalf = 7;
      break;
    }
    case 'eye': {
      // a watching eye: heavy lid that droops, a pupil that tightens, trailing nerves
      floating = true;
      const w = f ? 1 : 0;
      Ln(5, 12.4, 4 - w, 14.6, d); Ln(8, 13, 8 + w, 15, d); Ln(11, 12.4, 12 + w, 14.6, d);
      B(8, 7.4, 6.4, 5.8);
      E(8, 7.8, 4.9, 4.2, '#f6f1e6'); P([3.2, 9, 5, 11.4, 8, 12, 11, 11.4, 12.8, 9, 11, 10.6, 8, 11.2, 5, 10.6], '#d9cdbd');
      D(4, 8.6, '#e0908a'); D(11.6, 6.4, '#e0908a'); D(11, 9.6, '#e0908a');
      E(8, 8, f ? 2.4 : 2.8, 2.8, l); E(8, 8, f ? 1 : 1.5, f ? 2 : 1.6, K); D(6.6, 6.4, '#ffffff');
      // upper lid
      P([2.4, 5.6, 8, 1.2, 13.6, 5.6, 13.6, 3.6 + w * 2.4, 8, 3 + w * 2.6, 2.4, 3.6 + w * 2.4], m); R(4, 3.2, 3, 0.8, ml);
      if (f) R(3.4, 6, 9.2, 0.8, d);
      if (big) { p.px(5, 2, l); p.px(11, 0, l); p.px(18, 2, l); p.rect(8, 18, 1, 2, d); p.rect(15, 18, 1, 2, d); p.px(12, 12, '#ffffff'); p.rect(10, 13, 1, 1, hot); }
      break;
    }
    case 'shade': {
      // a hooded wraith: empty cowl with two lights in it, clawed sleeves, a hem that frays into nothing
      floating = true;
      const w = f ? 1 : 0;
      P([8, 0.8, 11.6, 3.4, 12.8, 9, 14 - w, 13.6, 11.6, 12.6, 10, 15 - w, 8, 13, 6, 15 - (1 - w), 4.4, 12.6, 2 + w, 13.6, 3.2, 9, 4.4, 3.4], m);
      P([8, 1.8, 5, 4.2, 4, 10, 5.4, 6.6, 8, 3.2], ml);
      P([11, 5, 12.4, 9, 13.2 - w, 13, 11.4, 11.6], d); Ln(8.6, 9.4, 9, 12.4, d); Ln(6, 10, 5.6, 12, d);
      E(8, 5.9, 3.1, 2.6, d); E(8, 6.1, 2.5, 1.9, K);
      R(6.2, 5.4, 1.3, 1.4, l); R(8.7, 5.4, 1.3, 1.4, l); D(6.2, 5.4, hot); D(8.8, 5.4, hot);
      // sleeves and claws
      R(1.4 + w, 8, 2.2, 1.6, m); R(12.6 - w, 8, 2.2, 1.6, d);
      post.push(() => { D(1 + w, 9.6, l); D(2.4 + w, 10, l); D(14 - w, 9.6, l); D(12.8 - w, 10, l); });
      if (big) { p.rect(11, 0, 2, 1, l); p.px(9, 13, l); p.px(14, 13, l); p.rect(11, 14, 2, 1, hot); p.rect(11, 16, 2, 1, l); p.px(7, 17, d); p.px(16, 18, dd); }
      break;
    }
    case 'beetle': {
      // stag beetle: glossy split shell, a dark head below it, pincers that open and shut
      const w = f ? 1 : 0;
      for (const [i, y] of [5.4, 8.4, 11].entries()) {
        const lift = (i + f) % 2 ? 1 : 0;
        post.push(() => { Ln(3.4, y, 1.2, y - 1 + lift, dd); Ln(1.2, y - 1 + lift, 0.4, y + 0.6 + lift, dd); Ln(12.4, y, 14.6, y - lift, dd); Ln(14.6, y - lift, 15.4, y + 1.6 - lift, dd); });
      }
      E(8, 12, 3.1, 2.4, d); R(6.4, 12, 1.2, 1.2, hot); R(8.6, 12, 1.2, 1.2, hot);
      // pincers
      P([5.4, 13, 3.4 - w, 15.4, 5 - w, 16, 6.6, 14], l); P([10.6, 13, 12.6 + w, 15.4, 11 + w, 16, 9.4, 14], l);
      B(8, 6.8, 5.6, 5.4);
      R(7.6, 2, 0.9, 10, d); R(4.4, 4, 1.2, 3, ml); R(5.6, 3, 1.6, 1, ml); D(10, 4, ml);
      R(3.4, 9.4, 9.2, 0.8, d); D(5.4, 8, l); D(10, 8, l); D(4.6, 6.2, l); D(10.8, 6.2, l);
      if (big) { p.rect(11, 1, 2, 2, l); p.px(10, 0, l); p.px(13, 0, l); p.rect(6, 9, 1, 3, hot); p.px(7, 8, hot); p.rect(10, 5, 1, 1, '#ffffff'); p.rect(9, 20, 1, 1, K); p.rect(14, 20, 1, 1, K); }
      shadowHalf = 6;
      break;
    }
    case 'spider': {
      // fat marked abdomen above a small eyed head, eight jointed legs stepping in pairs
      for (let i = 0; i < 4; i++) {
        const w = (i + f) % 2;
        const ky = 3 + i * 2.5 - w * 0.8, kx = 2.6 + (i === 0 || i === 3 ? 1 : 0), fy = ky + (i < 2 ? -1.6 : 3.2) + w * 0.4, fx = kx - 1.8;
        const hip = 8.6 + i * 0.6;
        post.push(() => {
          Ln(5.6, hip, kx, ky, dd); Ln(kx, ky, fx, fy, dd); Ln(10.4, hip, 16 - kx, ky, dd); Ln(16 - kx, ky, 16 - fx, fy, dd);
          D(kx, ky, d); D(15 - kx, ky, d);
        });
      }
      B(8, 5.6, 4.2, 4);
      // hourglass mark
      if (big) { R(7, 3.4, 2, 1, l); R(7.5, 4.4, 1, 1.4, l); R(7, 5.8, 2, 1, l); }
      else { p.rect(7, 3, 2, 1, l); p.rect(6, 4, 4, 1, l); p.rect(7, 5, 2, 2, l); p.rect(7, 4, 2, 1, hot); }
      D(5.4, 3.4, ml);
      B(8, 11.2, 3, 2.6, m, d, ml);
      const ec = lum(m) < 150 ? '#ff6a5a' : K;
      if (big) { R(6.2, 10.6, 1.2, 1.2, ec); R(8.8, 10.6, 1.2, 1.2, ec); R(7.5, 10, 1, 0.8, ec); D(6, 12, ec); D(9.8, 12, ec); R(6.6, 13.4, 0.9, 1.4, GLINT); R(8.6, 13.4, 0.9, 1.4, GLINT); }
      else { p.rect(6, 11, 1, 2, ec); p.rect(9, 11, 1, 2, ec); p.px(7, 13, GLINT); p.px(8, 13, GLINT); }
      if (big) { p.px(8, 4, l); p.px(15, 4, l); p.rect(11, 2, 2, 1, l); p.px(9, 8, d); p.px(14, 9, d); p.rect(11, 10, 2, 1, hot); p.px(12, 18, '#ffffff'); }
      shadowHalf = 6;
      break;
    }
    case 'crystal': {
      // three shards hung in the air around a watching core; they breathe in and out
      floating = true;
      const b = f ? 1 : 0;
      // two small shards keep their distance from the core, so the three never fuse into one blob
      P([2.4, 5.4 - b, 4, 8.4 - b, 2.4, 11.4 - b, 0.8, 8.4 - b], m); P([2.4, 5.4 - b, 2.4, 11.4 - b, 0.8, 8.4 - b], ml);
      P([13.6, 6.4 - b, 15.2, 9.4 - b, 13.6, 12.4 - b, 12, 9.4 - b], d); P([13.6, 6.4 - b, 13.6, 12.4 - b, 12, 9.4 - b], m);
      P([8, 0.6 + b, 11, 6 + b, 8, 13.4 + b, 5, 6 + b], m); P([8, 0.6 + b, 8, 13.4 + b, 5, 6 + b], ml); P([8, 6 + b, 11, 6 + b, 8, 13.4 + b], d);
      P([8, 0.6 + b, 11, 6 + b, 8, 6 + b], mix(m, l, 0.5)); R(5.6, 5.6 + b, 4.8, 0.8, mix(l, '#ffffff', 0.5));
      D(6.4, 3.6 + b, '#ffffff'); D(1.6, 7.6 - b, '#ffffff');
      R(7, 7 + b, 2, 2, K); D(7, 7 + b, hot);
      post.push(() => { p.px(r(f ? 13.4 : 1.4), r(f ? 2.4 : 3), '#ffffff'); p.px(r(f ? 2 : 13.6), r(f ? 13 : 13.4), l); });
      if (big) { p.rect(11, 3 + b, 1, 2, '#ffffff'); p.px(10, 15 + b, l); p.px(14, 12 + b, hot); p.px(4, 9 - b, hot); p.px(20, 11 - b, l); }
      shadowHalf = f ? 3 : 4;
      break;
    }
    case 'turret': {
      // a carved totem: lidded stone eyes, a muzzle that opens and glows before it spits
      R(2.4, 13, 11.2, 2.2, d); R(2.4, 13, 11.2, 0.8, m); R(2.4, 13, 1, 0.8, ml);
      R(4, 3.4, 8, 10, m); R(4, 3.4, 1, 10, ml); R(10.6, 3.4, 1.4, 10, d);
      R(3, 1.2, 10, 2.6, m); R(3, 1.2, 10, 0.8, ml); R(3, 3.2, 10, 0.7, d); R(11.6, 1.8, 1.4, 1.6, d);
      R(4, 8.2, 8, 0.7, d); D(5, 9.2, ml);
      R(5, 4.8, 2.4, 2.2, K); R(8.6, 4.8, 2.4, 2.2, K); R(5.6, 5.4, 1.2, 1.2, f ? GLINT : l); R(9.2, 5.4, 1.2, 1.2, f ? GLINT : l);
      R(5, 4.2, 2.4, 0.7, d); R(8.6, 4.2, 2.4, 0.7, d);
      if (f) { R(5.6, 9.4, 4.8, 3.2, K); R(6.6, 10, 2.8, 2, l); R(7.4, 10.6, 1.2, 0.9, GLINT); R(5.6, 9.4, 1, 0.8, GLINT); R(9.4, 9.4, 1, 0.8, GLINT); }
      else { R(6.2, 10, 3.6, 2, K); R(7.2, 10.6, 1.6, 0.9, l); }
      R(1.4, 5 + f, 1.6, 2.6, d); R(13, 5 + f, 1.6, 2.6, d); R(1.4, 5 + f, 1.6, 0.8, m);
      R(7, 0.2, 2, 1, l);
      if (big) { p.rect(6, 2, 2, 1, l); p.rect(16, 2, 2, 1, l); p.px(7, 16, l); p.px(16, 16, l); p.rect(4, 21, 16, 1, dd); p.px(9, 13, d); p.px(14, 13, d); p.rect(11, 1, 2, 1, hot); }
      shadowHalf = 7;
      break;
    }
    default: {
      // blob: tall and wobbling, then squashed wide; a wet gleam and a contented face
      const cy = 9.6 + f * 1, rx = 5.4 + f * 1.1, ry = 4.6 - f * 1;
      B(8, cy, rx, ry);
      R(8 - rx + 1.6, 13.2, rx * 2 - 3.2, 1, d);
      R(4.4 - f * 0.6, 7 + f * 1.8, 2, 1, hot); R(4.2 - f * 0.6, 8 + f * 1.8, 1, 1, hot);
      D(10.6, 7.6 + f * 1.6, ml); D(11.4, 10 + f * 0.6, l);
      if (f) { R(5.4, 10.4, 1.6, 1, eyeC); R(9, 10.4, 1.6, 1, eyeC); }
      else { eye(6, 8.8); eye(9.2, 8.8); }
      R(7.2, 11.6 + f * 0.2, 1.8, 0.8, dd); D(6.6, 11 + f * 0.4, dd); D(9, 11 + f * 0.4, dd);
      if (big) { const t = f ? 2 : 0; p.rect(8, 6 + t, 2, 2, m); p.rect(11, 4 + t, 2, 3, m); p.rect(15, 6 + t, 2, 2, m); p.px(11, 4 + t, hot); p.rect(10, 18, 4, 1, GLINT); p.px(11, 19, GLINT); p.px(13, 19, GLINT); p.px(16, 15, l); p.px(15, 17, l); }
      shadowHalf = 6;
    }
  }
  rim(p);
  for (const fn of post) fn();
  groundShadow(p, p.w / 2, shadowHalf * k * (floating ? 0.7 : 1));
}
