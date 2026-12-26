// Interactive objects, icons, HUD glyphs, projectiles, FX and the title emblem.
//
// Light comes from the top-left; free-standing objects get the same soft-lit
// outline and ground shadow as creatures. Glows are painted after the outline
// as translucent pixels so that they never thicken a silhouette.

import { groundShadow, rim } from './creatures';
import { K, Pix, type Pal, type SpriteDef, darken, hash, lighten, mix } from './draw';

export const OBJECTS: Record<string, SpriteDef> = {};
type Paint = (p: Pix, f: number) => void;
/** `post` runs after the outline (glows, sparks, shadows). */
function def(id: string, frames: number, paint: Paint, w = 16, h = 16, outline = true, post?: Paint): void {
  OBJECTS[id] = {
    w, h, frames,
    paint: (p, f) => {
      paint(p, f);
      if (outline) rim(p);
      post?.(p, f);
    },
  };
}

const W = '#b58a5a', WD = '#8f6a42', WDD = '#6b4a2f', WL = '#d2a877';
const S = '#99958b', SD = '#7f7b72', SDD = '#41434a', SL = '#c9bca1';
const GOLD = '#e0c070', GOLDD = '#a8842f', GOLDL = '#f8e6a0';
const IRON = '#5e5c6a', IROND = '#33313b', IRONL = '#a8a6b4';
const CY = '#65e0e8', CYD = '#3b9aa3', CYL = '#d8fbfb';
const ICE = '#a6c8db', ICEL = '#e0eef0', ICED = '#5d85ad';

/** A soft glow in the empty pixels around (cx,cy): `rgb` is "r,g,b". */
function halo(p: Pix, cx: number, cy: number, r: number, rgb: string, a = 0.3): void {
  for (let y = Math.floor(cy - r); y <= cy + r; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= p.w || y >= p.h || p.get(x, y) != null) continue;
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
      if (d <= 0.62) p.px(x, y, `rgba(${rgb},${a})`);
      else if (d <= 1 && (x + y) % 2 === 0) p.px(x, y, `rgba(${rgb},${a * 0.75})`);
    }
}
/** A four-point twinkle. */
function twinkle(p: Pix, x: number, y: number, c: string, big = false): void {
  p.px(x, y, '#ffffff');
  if (big) { p.px(x - 1, y, c); p.px(x + 1, y, c); p.px(x, y - 1, c); p.px(x, y + 1, c); }
}

// ---------------------------------------------------------------- chests & relic
function chest(p: Pix, open: boolean, body: string, trim: string, big: boolean): void {
  const x = big ? 1 : 2, w = big ? 14 : 12, top = big ? 3 : 5;
  const bd = darken(body, 0.3), bdd = darken(body, 0.55), bl = lighten(body, 0.3), bll = lighten(body, 0.5), td = darken(trim, 0.3), tl = lighten(trim, 0.45);
  const straps = [x + 1, x + w - 3];
  // box
  p.rect(x, top + 4, w, 14 - top - 4, body); p.rect(x, top + 4, 1, 13 - top - 4, bl); p.rect(x + w - 1, top + 4, 1, 14 - top - 4, bd); p.rect(x, 13, w, 1, bd);
  for (let i = x + 4; i < x + w - 3; i += 3) p.rect(i, top + 5, 1, 13 - top - 5, bd);
  if (open) {
    // lid thrown back: we look into its lining, and into the box
    p.rect(x, top - 3, w, 4, bd); p.rect(x, top - 3, w, 1, trim); p.rect(x, top - 3, 1, 4, trim); p.rect(x + w - 1, top - 3, 1, 4, td); p.rect(x + 1, top - 2, w - 2, 1, bdd);
    p.rect(x, top + 1, w, 3, '#17141b'); p.rect(x + 1, top + 3, w - 2, 1, GOLDD);
    for (let i = x + 2; i < x + w - 2; i += 2) p.px(i, top + 2 + (i % 4 === 0 ? 0 : 1), GOLD);
    p.px(x + 3, top + 2, GOLDL); p.px(x + w - 5, top + 2, GOLDL); p.px(x + 6, top + 3, GOLDL);
    p.rect(x, top + 4, w, 1, td);
  } else {
    // domed lid
    p.rect(x + 1, top, w - 2, 1, bll); p.rect(x, top + 1, w, 3, bl); p.rect(x, top + 1, w, 1, bll); p.rect(x, top + 3, w, 1, body); p.rect(x + w - 1, top + 1, 1, 3, body);
    p.rect(x, top + 4, w, 1, bdd);
    p.px(x + 4, top + 1, '#ffffff'); p.px(x + 5, top + 1, '#ffffff'); p.px(x + 4, top + 2, bll);
  }
  for (const bx of straps) {
    const y0 = open ? top + 4 : top;
    p.rect(bx, y0, 2, 14 - y0, trim); p.rect(bx + 1, y0, 1, 14 - y0, td); p.px(bx, y0, tl); p.px(bx, 12, tl);
    if (open) { p.rect(bx, top - 3, 2, 4, trim); p.px(bx + 1, top - 1, td); }
  }
  // lock plate
  if (open) { p.rect(7, top + 4, 2, 2, td); }
  else { p.rect(6, top + 3, 4, 4, trim); p.rect(6, top + 3, 4, 1, tl); p.rect(6, top + 6, 4, 1, td); p.rect(7, top + 4, 2, 1, K); p.px(7, top + 5, K); }
  if (big) {
    p.rect(x, 10, w, 1, trim); p.px(x, 10, tl); p.rect(x, 12, w, 1, td);
    if (!open) { p.rect(7, top + 1, 2, 2, '#c4493e'); p.px(7, top + 1, '#f6b0b0'); p.px(x + 1, top + 1, tl); }
    else { p.rect(7, top - 3, 2, 2, '#c4493e'); p.px(7, top - 3, '#f6b0b0'); }
  }
}
function chestPost(big: boolean): Paint {
  return (p, f) => {
    groundShadow(p, 8, big ? 8 : 7);
    if (!f) return;
    halo(p, 8, big ? 4 : 6, big ? 6 : 5, '248,230,160', 0.26);
    twinkle(p, big ? 4 : 5, big ? 0 : 1, GOLDL, true); twinkle(p, 11, big ? 2 : 3, GOLDL);
  };
}
def('chest', 2, (p, f) => chest(p, f === 1, '#a8743f', GOLD, false), 16, 16, true, chestPost(false));
def('bigchest', 2, (p, f) => chest(p, f === 1, '#74538e', GOLD, true), 16, 16, true, chestPost(true));
function gem(p: Pix, cx: number, cy: number, c: string, tall = 4): void {
  p.poly([cx, cy - 3, cx + 3, cy, cx, cy + tall, cx - 3, cy], c);
  p.poly([cx, cy - 3, cx, cy + tall, cx - 3, cy], lighten(c, 0.45)); p.poly([cx, cy, cx + 3, cy, cx, cy + tall], darken(c, 0.3));
  p.poly([cx - 3, cy, cx, cy - 3, cx, cy], lighten(c, 0.7));
  p.px(cx - 1, cy - 1, '#ffffff');
}
def('relic', 2, (p, f) => {
  // stepped pedestal with a carved socket
  p.rect(4, 9, 8, 2, SL); p.rect(4, 10, 8, 1, S); p.rect(11, 9, 1, 2, SD); p.rect(4, 9, 8, 1, '#e6dcc4');
  p.rect(5, 11, 6, 2, S); p.rect(9, 11, 2, 2, SD); p.rect(5, 11, 1, 2, SL); p.px(7, 12, SDD); p.px(8, 11, SDD);
  p.rect(3, 13, 10, 2, S); p.rect(3, 13, 10, 1, SL); p.rect(3, 14, 10, 1, SD); p.rect(11, 13, 2, 2, SD); p.px(3, 13, '#e6dcc4');
  p.rect(6, 9, 4, 1, SDD); if (f) { p.px(7, 9, '#4fd8b0'); p.px(8, 9, '#b8f4e0'); }
  if (f) gem(p, 8, 4, '#4fd8b0');
}, 16, 16, true, (p, f) => {
  groundShadow(p, 8, 6);
  if (!f) return;
  halo(p, 8, 4.5, 6.5, '120,240,200', 0.3);
  twinkle(p, 3, 2, CYL, true); twinkle(p, 13, 6, CYL); twinkle(p, 12, 1, '#b8f4e0');
});

// ---------------------------------------------------------------- doors
function doorFrame(p: Pix, c: string): void {
  // open doorway: only the jamb corners remain so the passage reads as clear
  for (const x of [0, 14]) { p.rect(x, 0, 2, 3, c); p.rect(x, 0, 2, 1, lighten(c, 0.3)); p.px(x, 1, lighten(c, 0.3)); p.rect(x, 13, 2, 3, darken(c, 0.3)); p.rect(x, 15, 2, 1, darken(c, 0.55)); }
}
def('door:key', 2, (p, f) => {
  if (f) return doorFrame(p, WD);
  // stout planks, iron straps, a brass padlock
  p.rect(0, 0, 16, 16, WD); p.rect(0, 0, 16, 1, WL); p.rect(0, 15, 16, 1, '#4f3622'); p.rect(15, 0, 1, 16, WDD);
  for (let x = 1; x < 15; x += 5) { p.rect(x, 1, 4, 14, W); p.rect(x, 1, 1, 14, WL); p.rect(x + 3, 1, 1, 14, WD); p.px(x + 1, 5 + (x % 3), WD); p.px(x + 2, 10 - (x % 4), WD); }
  for (const y of [2, 12]) { p.rect(0, y, 16, 2, IRON); p.rect(0, y, 16, 1, IRONL); for (const x of [2, 7, 12]) { p.px(x, y, '#e8e8f0'); p.px(x + 1, y + 1, IROND); } }
  // padlock: iron shackle, brass body, keyhole
  p.rect(6, 4, 4, 1, IRONL); p.rect(5, 5, 1, 3, IRONL); p.rect(10, 5, 1, 3, IRON); p.rect(6, 5, 4, 2, WDD);
  p.rect(4, 7, 8, 5, GOLD); p.rect(4, 7, 8, 1, GOLDL); p.rect(4, 7, 1, 4, GOLDL); p.rect(11, 8, 1, 4, GOLDD); p.rect(4, 11, 8, 1, GOLDD);
  p.rect(7, 8, 2, 2, K); p.rect(7, 10, 1, 1, K); p.px(8, 8, '#3a3440');
  p.rect(3, 7, 1, 5, WDD); p.rect(12, 7, 1, 5, WDD); p.rect(4, 12, 8, 1, WDD);
}, 16, 16, false);
def('door:boss', 2, (p, f) => {
  if (f) return doorFrame(p, '#74538e');
  // a dark slab in a gold frame, sealed by a horned mask with a keyhole for a mouth
  const v = '#5a4070', vd = '#3a2848', vl = '#8f6fae';
  p.rect(0, 0, 16, 16, vd); p.rect(1, 1, 14, 14, v); p.rect(1, 1, 14, 1, vl); p.rect(1, 1, 1, 13, vl); p.rect(14, 2, 1, 13, vd); p.rect(7, 1, 2, 14, '#33233f'); p.px(7, 1, vd);
  p.rect(0, 0, 16, 1, GOLD); p.rect(0, 15, 16, 1, GOLDD); p.rect(0, 0, 1, 16, GOLD); p.rect(15, 0, 1, 16, GOLDD); p.px(0, 0, GOLDL);
  for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]] as const) { p.px(x, y, GOLDL); p.px(x, y + (y < 8 ? 1 : -1), GOLDD); }
  // horns
  p.px(3, 3, GOLDL); p.px(3, 4, GOLD); p.px(4, 5, GOLD); p.px(4, 4, GOLD); p.px(12, 3, GOLD); p.px(12, 4, GOLD); p.px(11, 5, GOLDD); p.px(11, 4, GOLD);
  // mask
  p.rect(4, 6, 8, 6, GOLD); p.rect(5, 5, 6, 1, GOLD); p.rect(5, 12, 6, 1, GOLDD); p.rect(6, 13, 4, 1, GOLDD); p.rect(5, 5, 5, 1, GOLDL); p.rect(4, 6, 1, 4, GOLDL); p.rect(11, 7, 1, 5, GOLDD);
  p.rect(5, 7, 2, 2, K); p.rect(9, 7, 2, 2, K); p.px(5, 7, '#ff5a4a'); p.px(6, 8, '#c4493e'); p.px(9, 7, '#ff5a4a'); p.px(10, 8, '#c4493e');
  p.rect(7, 9, 2, 2, K); p.rect(7, 11, 2, 1, K); p.px(7, 12, K);
}, 16, 16, false);
def('door:shutter', 2, (p, f) => {
  // portcullis: when open only the housing and the spike tips remain at the lintel
  p.rect(0, 0, 16, 2, IRON); p.rect(0, 0, 16, 1, IRONL); p.rect(0, 2, 16, 1, IROND);
  for (const x of [1, 14]) { p.px(x, 0, '#e8e8f0'); p.px(x, 1, IROND); }
  if (f) { for (let x = 1; x < 16; x += 3) { p.rect(x, 2, 2, 1, IRON); p.px(x, 3, IRONL); p.px(x + 1, 3, IROND); } return; }
  for (let x = 1; x < 16; x += 3) { p.rect(x, 2, 2, 12, IRON); p.rect(x, 2, 1, 12, IRONL); p.px(x, 14, IRON); p.px(x + 1, 14, IROND); p.px(x, 15, IROND); }
  for (const y of [6, 11]) { p.rect(0, y, 16, 1, IRONL); p.rect(0, y + 1, 16, 1, IROND); for (let x = 1; x < 16; x += 3) { p.px(x, y, '#e8e8f0'); p.px(x + 1, y + 1, IRON); } }
}, 16, 16, false);
def('door:cond', 2, (p, f) => {
  if (f) return doorFrame(p, '#56698a');
  // a sealed slab: a watching rune that waits for some condition to be met
  const b = '#56698a', bd = '#394f70', bl = '#8fa3b8';
  p.rect(0, 0, 16, 16, b); p.rect(0, 0, 16, 1, '#a6c8db'); p.rect(0, 0, 1, 16, bl); p.rect(15, 0, 1, 16, bd); p.rect(0, 14, 16, 2, bd); p.rect(1, 13, 14, 1, '#4d5f80');
  p.speckle('#4d5f80', 0.08, 100, true);
  p.rect(2, 2, 12, 1, bd); p.rect(2, 2, 1, 11, bd); p.rect(13, 3, 1, 10, bl); p.rect(3, 12, 11, 1, bl);
  p.ell(8, 7.5, 4.6, 4.6, CYD); p.ell(8, 7.5, 3.5, 3.5, '#2f3f5c');
  // eye rune
  p.rect(5, 7, 6, 1, CY); p.rect(6, 6, 4, 1, CY); p.rect(6, 8, 4, 1, CY); p.rect(7, 6, 2, 3, CYL); p.px(7, 7, '#ffffff'); p.px(8, 7, '#2f3f5c');
  p.px(8, 4, CY); p.px(8, 10, CY); p.px(7, 11, CYD);
  for (const [x, y] of [[3, 3], [12, 3], [3, 11], [12, 11]] as const) p.px(x, y, CY);
}, 16, 16, false);

// ---------------------------------------------------------------- switches, blocks, torch
def('switch', 2, (p, f) => {
  const c = f ? '#f1a64e' : '#4a7fb5';
  p.rect(3, 12, 10, 2, S); p.rect(3, 12, 10, 1, SL); p.rect(11, 12, 2, 2, SD); p.rect(3, 14, 10, 1, SD); p.px(3, 12, '#e6dcc4');
  p.rect(5, 10, 6, 2, SD); p.rect(5, 10, 5, 1, S); p.px(5, 10, SL);
  gem(p, 8, 5, c, 5);
  if (!f) { p.px(9, 6, darken(c, 0.5)); p.px(8, 8, darken(c, 0.5)); }
}, 16, 16, true, (p, f) => {
  groundShadow(p, 8, 6);
  if (!f) return;
  halo(p, 8, 5.5, 6, '249,215,122', 0.34);
  twinkle(p, 3, 3, '#f9d77a', true); twinkle(p, 13, 7, '#f9d77a'); twinkle(p, 12, 1, '#f1a64e');
});
def('plate', 2, (p, f) => {
  if (f) {
    // pressed flush with the floor, its eye lit
    p.rect(2, 3, 12, 11, SD); p.rect(3, 4, 10, 9, '#8a867c'); p.rect(2, 3, 12, 1, SDD); p.rect(2, 3, 1, 11, SDD); p.rect(3, 13, 11, 1, S); p.rect(13, 4, 1, 9, S);
    p.rect(6, 7, 4, 3, SDD); p.rect(7, 8, 2, 1, '#f9d77a'); p.px(6, 8, '#f1a64e'); p.px(9, 8, '#f1a64e');
  } else {
    // raised: bright top, a dark step below it
    p.rect(2, 2, 12, 10, SL); p.rect(3, 3, 10, 8, S); p.rect(2, 2, 12, 1, '#e6dcc4'); p.rect(2, 2, 1, 10, '#e6dcc4'); p.rect(13, 3, 1, 9, SD); p.rect(3, 11, 11, 1, SD);
    p.rect(2, 12, 12, 2, SD); p.rect(2, 13, 12, 1, SDD); p.rect(3, 14, 12, 1, 'rgba(21,15,31,0.3)');
    p.rect(6, 5, 4, 4, SD); p.rect(6, 5, 4, 1, SDD); p.rect(7, 6, 2, 2, '#4a7fb5'); p.px(7, 6, '#abdcd8');
    for (const [x, y] of [[4, 4], [11, 4], [4, 9], [11, 9]] as const) p.px(x, y, SD);
  }
}, 16, 16, false);
function block(p: Pix, base: string, heavy: boolean): void {
  const l = lighten(base, 0.3), ll = lighten(base, 0.55), d = darken(base, 0.3), dd = darken(base, 0.55);
  // top face, then the front face below it
  p.rect(1, 1, 14, 9, l); p.rect(2, 2, 12, 7, base); p.rect(1, 1, 14, 1, ll); p.rect(1, 1, 1, 9, ll); p.rect(14, 2, 1, 8, base);
  p.rect(1, 10, 14, 5, d); p.rect(1, 10, 14, 1, dd); p.rect(1, 14, 14, 1, dd); p.rect(1, 11, 1, 3, base); p.rect(14, 11, 1, 4, dd);
  p.speckle(d, 0.05, 101, true);
  if (heavy) {
    // iron corner plates with rivets, a deep rune, and a banded front: this one will not budge by hand
    for (const [x, y] of [[1, 1], [11, 1], [1, 6], [11, 6]] as const) { p.rect(x, y, 4, 4, IRON); p.rect(x, y, 4, 1, IRONL); p.rect(x, y + 3, 4, 1, IROND); p.px(x + 1, y + 1, '#e8e8f0'); p.px(x + 2, y + 2, IROND); }
    p.rect(6, 3, 4, 5, dd); p.rect(7, 3, 2, 5, CY); p.rect(6, 5, 4, 1, CY); p.px(7, 3, CYL); p.px(7, 5, '#ffffff'); p.px(8, 7, CYD);
    for (const x of [2, 7, 12]) { p.rect(x, 10, 2, 5, IRON); p.rect(x, 10, 1, 5, IRONL); p.px(x, 12, '#e8e8f0'); p.px(x + 1, 14, IROND); }
    p.rect(1, 13, 14, 1, IROND);
  } else {
    // a bevelled panel with a carved diamond
    p.rect(3, 3, 10, 1, d); p.rect(3, 3, 1, 5, d); p.rect(3, 7, 10, 1, ll); p.rect(12, 3, 1, 5, ll);
    p.px(7, 4, d); p.px(8, 4, d); p.px(6, 5, d); p.px(9, 5, l); p.px(7, 6, l); p.px(8, 6, l); p.px(7, 5, dd); p.px(8, 5, dd);
    p.px(4, 12, l); p.px(11, 12, l); p.px(6, 13, dd); p.px(9, 11, dd); p.px(10, 12, dd);
  }
}
def('block', 1, (p) => block(p, '#99958b', false));
def('block_heavy', 1, (p) => block(p, '#4d4760', true));
function flame(p: Pix, cx: number, by: number, f: number, s = 1): void {
  const t = f % 2 ? 1 : -1;
  p.poly([cx - 3 * s, by, cx - 2.6 * s, by - 3 * s, cx + t, by - 7.4 * s, cx + 2.6 * s, by - 3 * s, cx + 3 * s, by], '#c4493e');
  p.poly([cx - 2 * s, by, cx - 1.6 * s, by - 2.5 * s, cx + t * 0.5, by - 5.4 * s, cx + 1.6 * s, by - 2 * s, cx + 2 * s, by], '#f1a64e');
  p.poly([cx - 1, by, cx - 1, by - 1.5 * s, cx - t * 0.5, by - 3.4 * s, cx + 1, by - 1.5 * s, cx + 1, by], '#f9d77a');
  p.px(cx - (t > 0 ? 1 : 0), by - 1, '#fff8e0');
  p.px(cx - t * 2 - (t > 0 ? 1 : 0), by - 6 * s, '#f1a64e');
}
def('torch', 3, (p, f) => {
  // an iron brazier on a foot
  p.rect(7, 10, 2, 4, IRON); p.rect(7, 10, 1, 4, IRONL); p.rect(5, 14, 6, 1, IROND); p.rect(6, 13, 4, 1, IRON); p.px(6, 13, IRONL);
  p.rect(4, 7, 8, 2, IRON); p.rect(4, 7, 8, 1, IRONL); p.rect(10, 8, 2, 1, IROND); p.rect(5, 9, 6, 1, IROND); p.px(4, 7, '#e8e8f0'); p.rect(3, 6, 10, 1, IRON); p.px(3, 6, IRONL);
  if (f) { flame(p, 8, 6, f); p.px(5, 6, '#c4493e'); p.px(10, 6, '#f1a64e'); }
  else { p.rect(5, 5, 6, 1, '#3a3440'); p.px(6, 4, '#5e5866'); p.px(9, 5, '#5e5866'); p.px(8, 4, '#3a3440'); }
}, 16, 16, true, (p, f) => {
  groundShadow(p, 8, 5);
  if (!f) return;
  halo(p, 8, 3.5, 6.5, '249,190,90', 0.3);
  p.px(f === 1 ? 4 : 12, f === 1 ? 1 : 2, '#f9d77a');
});

// ---------------------------------------------------------------- obstacles
def('obstacle:roots', 1, (p) => {
  // a dry tangle of roots and thorns: tinder for a flame
  const r = '#7a5433', rl = '#b08455', rd = '#4a321f';
  p.rect(1, 13, 14, 2, rd); p.rect(2, 13, 11, 1, r);
  for (const [x0, y0, x1, y1, x2, y2] of [[1, 14, 4, 6, 8, 1], [5, 14, 9, 8, 13, 2], [10, 14, 12, 10, 14, 6], [14, 14, 7, 10, 1, 4], [8, 14, 6, 11, 2, 11]] as const) {
    p.line(x0, y0, x1, y1, r); p.line(x1, y1, x2, y2, r); p.line(x0 + 1, y0, x1 + 1, y1, rd); p.line(x1 + 1, y1, x2 + 1, y2, rd); p.line(x0, y0 - 1, x1, y1 - 1, rl); p.line(x1, y1 - 1, x2, y2 - 1 < 1 ? 1 : y2 - 1, rl);
  }
  // thorns and the last dry leaves
  for (const [x, y] of [[3, 8], [11, 5], [6, 3], [13, 11]] as const) p.px(x, y, '#e6d5a1');
  for (const [x, y] of [[4, 4], [12, 3], [9, 10], [2, 9]] as const) { p.px(x, y, '#c98f4e'); p.px(x + 1, y - 1, '#e0b060'); }
});
def('obstacle:ice', 1, (p) => {
  p.poly([3, 1, 12, 0, 15, 4, 15, 15, 1, 15, 1, 5], ICE); p.poly([3, 1, 12, 0, 13, 4, 2, 5], ICEL); p.poly([13, 4, 15, 4, 15, 15, 12, 15], ICED);
  p.line(2, 5, 13, 4, '#ffffff'); p.line(4, 7, 7, 12, '#ffffff'); p.line(5, 7, 8, 12, ICEL); p.line(10, 6, 11, 10, ICEL); p.rect(1, 14, 14, 1, ICED);
  p.rect(2, 6, 1, 7, ICEL); p.px(4, 2, '#ffffff'); p.px(5, 2, '#ffffff'); p.px(9, 13, ICED); p.px(10, 12, ICED); p.px(6, 9, '#ffffff');
}, 16, 16, true, (p) => { twinkle(p, 12, 2, '#ffffff'); });
def('obstacle:fog', 1, (p) => {
  // rolling banks of mist with curling edges: something a wind could scatter
  const a = 'rgba(232,238,244,0.9)', b = 'rgba(190,202,216,0.85)', c = 'rgba(150,166,188,0.6)';
  for (const [cx, cy, rx, ry] of [[5, 11, 5, 3.4], [11, 10.5, 4.6, 3.6], [8, 6, 5.4, 3.8], [3.6, 6, 3, 2.4], [12.6, 4.6, 2.8, 2.2]] as const) {
    p.ell(cx + 0.6, cy + 0.8, rx, ry, c); p.ell(cx, cy, rx, ry, b); p.ell(cx - 0.5, cy - 0.7, rx - 1, ry - 1, a);
  }
  // curls
  for (const [x, y] of [[6, 7], [7, 8], [8, 8], [9, 7], [9, 6], [3, 11], [4, 12], [5, 12], [11, 11], [12, 12], [13, 11]] as const) p.px(x, y, b);
  p.px(8, 6, c); p.px(4, 11, c); p.px(12, 11, c);
  p.map((x, y, col) => (col === c && (x + y) % 2 === 0 ? null : undefined));
  // a cool shadow under each bank, so the mist still shows on snow and pale stone
  const src = p.d.slice();
  for (let y = 1; y < 16; y++) for (let x = 1; x < 16; x++) if (src[y * 16 + x] == null && (src[(y - 1) * 16 + x] != null || src[y * 16 + x - 1] != null)) p.px(x, y, 'rgba(70,90,125,0.5)');
}, 16, 16, false);
def('obstacle:rubble', 1, (p) => {
  for (const [x, y, rx, ry, c] of [[5, 11, 4, 3.4, S], [11, 11.5, 3.6, 3, '#8a867c'], [8, 7, 3.8, 3.2, SL], [3.5, 6.5, 2, 1.8, '#8a867c'], [12.5, 6, 1.8, 1.6, S]] as const)
    p.ball(x, y, rx, ry, c, darken(c, 0.35), lighten(c, 0.3));
  p.px(7, 13, SDD); p.px(9, 10, SDD); p.px(2, 13, SD); p.line(7, 5, 9, 8, SD); p.px(6, 6, '#e6dcc4'); p.px(3, 10, '#e6dcc4'); p.rect(1, 14, 14, 1, SDD);
}, 16, 16, true, (p) => { p.px(1, 3, '#b07fd0'); p.px(14, 2, '#b07fd0'); p.px(8, 1, '#e3c8f4'); });
def('obstacle:web', 1, (p) => {
  const w = '#f2f5f8', d = '#b4c0cc';
  for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15], [8, 0], [8, 15], [0, 8], [15, 8]] as const) p.line(8, 8, x, y, w);
  for (const r of [3, 6]) { const pts: [number, number][] = [[8, 8 - r], [8 + r, 8 - r + 1], [8 + r, 8], [8 + r - 1, 8 + r], [8, 8 + r], [8 - r, 8 + r - 1], [8 - r, 8], [8 - r + 1, 8 - r]]; for (let i = 0; i < 8; i++) p.line(pts[i]![0], pts[i]![1], pts[(i + 1) % 8]![0], pts[(i + 1) % 8]![1], d); }
  p.px(8, 8, '#ffffff'); p.px(5, 5, '#ffffff'); p.px(12, 9, CYL); p.px(4, 11, CYL);
  // a faint dark backing keeps the threads readable on pale floors
  const src = p.d.slice();
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (src[y * 16 + x] == null && (src[y * 16 + x - 1] != null || src[y * 16 + x + 1] != null || src[(y - 1) * 16 + x] != null || src[(y + 1) * 16 + x] != null)) p.px(x, y, 'rgba(31,26,36,0.4)');
}, 16, 16, false);
def('obstacle:barrier', 1, (p) => {
  // violet crystal from the far side of the rift
  const a = '#74538e', l = '#b07fd0', d = '#443052';
  for (const [x, top, w] of [[0, 3, 4], [3, 0, 5], [8, 2, 4], [11, 5, 5]] as const) {
    p.poly([x, top + 3, x + w / 2, top, x + w, top + 3, x + w, 15, x, 15], a);
    p.poly([x, top + 3, x + w / 2, top, x + w / 2, 15, x, 15], l); p.rect(x + w - 1, top + 3, 1, 12, d);
    p.line(x + 1, top + 4, x + 1, 13, '#e3c8f4');
  }
  p.px(5, 2, CYL); p.px(13, 8, CY); p.px(2, 9, CY); p.px(9, 11, CYL); p.rect(0, 15, 16, 1, d); p.px(4, 1, '#ffffff');
});

// ---------------------------------------------------------------- machinery
def('turbine', 3, (p, f) => {
  p.ell(8, 8, 7, 7, IRON); p.ell(8, 8, 6, 6, IROND); p.ell(8, 8, 5.4, 5.4, '#26242e');
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; if (Math.sin(a) + Math.cos(a) < -0.6) p.px(8 + Math.cos(a) * 6.6, 8 + Math.sin(a) * 6.6, IRONL); }
  const bl = '#b8862f', bll = '#f1d69b';
  if (f % 2 === 0) { p.poly([7, 2, 10, 3, 9, 8, 7, 8], bl); p.poly([14, 7, 13, 10, 8, 9, 8, 7], bl); p.poly([9, 14, 6, 13, 7, 8, 9, 8], bl); p.poly([2, 9, 3, 6, 8, 7, 8, 9], bl); p.line(7, 3, 7, 7, bll); p.line(13, 7, 9, 7, bll); p.line(3, 7, 6, 7, bll); }
  else { p.poly([11, 2, 13, 5, 9, 8, 7, 7], bl); p.poly([14, 11, 11, 13, 8, 9, 9, 7], bl); p.poly([5, 14, 3, 11, 7, 8, 9, 9], bl); p.poly([2, 5, 5, 3, 8, 7, 7, 9], bl); p.line(11, 3, 8, 7, bll); p.line(13, 11, 9, 8, bll); p.line(3, 5, 7, 7, bll); }
  if (f === 2) { p.px(3, 3, CYL); p.px(12, 12, CYL); p.px(12, 3, IRONL); p.px(3, 12, IRONL); }
  p.ell(8, 8, 1.6, 1.6, IRONL); p.px(8, 8, IROND); p.px(7, 7, '#ffffff');
});
def('conduit', 3, (p, f) => {
  const g = f === 0 ? '#2f4f5a' : f === 1 ? CY : CYL;
  p.rect(2, 3, 12, 11, IRON); p.rect(2, 3, 12, 1, IRONL); p.rect(2, 3, 1, 10, IRONL); p.rect(2, 13, 12, 1, IROND); p.rect(12, 4, 2, 9, '#45434f');
  p.rect(0, 7, 2, 3, '#b8862f'); p.px(0, 7, '#f1d69b'); p.rect(14, 7, 2, 3, '#7a5522'); p.rect(7, 1, 3, 2, '#b8862f'); p.px(7, 1, '#f1d69b');
  p.rect(5, 5, 6, 7, K); gem(p, 8, 8, f === 0 ? '#2f4f5a' : CYD); if (f) { p.rect(7, 6, 2, 5, g); p.px(8, 8, '#ffffff'); }
  for (const [x, y] of [[3, 4], [12, 4], [3, 12], [12, 12]] as const) p.px(x, y, f ? g : IRONL);
  if (f === 2) { p.px(4, 8, CY); p.px(11, 7, CY); }
}, 16, 16, true, (p, f) => { if (f === 2) { p.px(8, 0, CYL); p.px(4, 1, CY); p.px(12, 2, CY); } });
function frost(p: Pix): void {
  p.map((x, y, c) => (c === K ? undefined : hash(x, y, 103) < 0.07 ? '#ffffff' : mix(c, (x + y) % 7 < 2 ? ICEL : ICE, 0.72)));
  p.line(3, 12, 6, 9, '#ffffff'); p.px(11, 4, '#ffffff');
}
def('mech:jet', 4, (p, f) => {
  p.rect(1, 1, 14, 14, IRON); p.rect(1, 1, 14, 1, IRONL); p.rect(1, 14, 14, 1, IROND); p.rect(1, 1, 1, 14, IRONL); p.rect(14, 1, 1, 14, IROND);
  p.ell(8, 8, 5, 5, IROND); p.ell(8, 8, 4, 4, '#17141b');
  for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]] as const) p.px(x, y, '#b8862f');
  if (f === 1 || f === 2) {
    p.ell(8, 8, 4.4, 4.4, '#c4493e'); p.ell(8, 8, 3.2 - (f - 1) * 0.6, 3.2 - (f - 1) * 0.6, '#f1a64e'); p.ell(8, 8, 1.6, 1.6, '#f9d77a'); p.px(7, 7, '#fff8e0');
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + f * 0.5; p.px(8 + Math.cos(a) * 5.4, 8 + Math.sin(a) * 5.4, '#f1a64e'); }
  } else { p.rect(6, 7, 5, 1, IRON); p.rect(7, 5, 1, 6, IRON); p.rect(9, 5, 1, 6, IRON); p.px(6, 5, IRON); }
  if (f === 3) frost(p);
}, 16, 16, false);
def('mech:blade', 4, (p, f) => {
  const n = 8, a0 = f === 2 ? Math.PI / 8 : 0;
  const pts: number[] = [];
  for (let i = 0; i < n * 2; i++) { const a = a0 + (i * Math.PI) / n, r = i % 2 ? 5 : 7.4; pts.push(8 + Math.cos(a) * r, 8 + Math.sin(a) * r); }
  p.poly(pts, IRONL); p.ell(8, 8, 5.2, 5.2, IRON); p.ell(8, 8, 4, 4, '#8e8c9a'); p.ell(8, 8, 2, 2, IROND); p.px(8, 8, GOLD); p.px(7, 7, GOLD);
  p.line(5, 5, 6, 4, '#ffffff'); p.px(4, 6, '#ffffff'); p.px(10, 11, IROND); p.px(11, 10, IROND);
  if (f === 1 || f === 2) { p.px(f === 1 ? 11 : 10, f === 1 ? 5 : 11, '#ffffff'); p.px(f === 1 ? 5 : 11, f === 1 ? 10 : 5, IRONL); }
  if (f === 3) frost(p);
});
def('mech:crusher', 4, (p, f) => {
  const dy = f === 2 ? 1 : 0;
  p.rect(1, 1 + dy, 14, 11, IRON); p.rect(1, 1 + dy, 14, 1, IRONL); p.rect(1, 1 + dy, 1, 11, IRONL); p.rect(13, 2 + dy, 2, 10, '#45434f'); p.rect(1, 11 + dy, 14, 1, IROND);
  p.rect(3, 3 + dy, 10, 6, IROND); p.rect(4, 4 + dy, 8, 4, '#26242e');
  const eye = f === 0 ? IRON : f === 3 ? ICEL : '#e05050';
  p.rect(5, 5 + dy, 2, 2, eye); p.rect(9, 5 + dy, 2, 2, eye); if (f === 1 || f === 2) { p.px(5, 5 + dy, '#ffb0a0'); p.px(9, 5 + dy, '#ffb0a0'); p.rect(4, 4 + dy, 3, 1, IROND); p.rect(9, 4 + dy, 3, 1, IROND); }
  for (let x = 1; x < 15; x += 3) p.poly([x, 12 + dy, x + 3, 12 + dy, x + 1.5, 15 + dy], IRONL);
  for (let x = 2; x < 15; x += 3) p.px(x + 1, 12 + dy, IROND);
  for (const [x, y] of [[2, 2], [13, 2]] as const) p.px(x, y + dy, '#b8862f');
  if (f === 3) frost(p);
});

// ---------------------------------------------------------------- world objects
def('raft', 1, (p) => {
  for (let i = 0; i < 4; i++) {
    const y = 2 + i * 3;
    p.rect(0, y, 16, 3, i % 2 ? '#a57a52' : W); p.rect(0, y, 16, 1, WL); p.rect(0, y + 2, 16, 1, WDD);
    p.rect(0, y + 1, 1, 1, '#e6d5a1'); p.rect(15, y + 1, 1, 1, WD); p.px(5 + i * 2, y + 1, WD); p.px(10 - i, y + 1, WD);
  }
  for (const x of [3, 12]) { p.rect(x, 2, 1, 12, '#e6d5a1'); p.rect(x + 1, 2, 1, 12, '#b9a570'); for (let y = 3; y < 14; y += 3) p.px(x, y, '#b9a570'); }
});
def('waystone', 2, (p, f) => {
  const g = f ? '#7be08a' : '#4f8a6a', gl = f ? '#d8ffd0' : '#8fd0a0';
  p.poly([5, 1, 11, 1, 13, 4, 13, 14, 3, 14, 3, 4], f ? '#a3a89a' : S); p.poly([5, 1, 8, 1, 8, 14, 3, 14, 3, 4], f ? '#b8beae' : '#a8a499'); p.rect(12, 4, 1, 10, SD);
  p.rect(2, 14, 12, 1, SD); p.rect(5, 1, 6, 1, SL); p.rect(3, 4, 1, 9, SL);
  p.ell(8, 7, 3.6, 3.6, g); p.ell(8, 7, 2.3, 2.3, f ? '#3d6a4c' : S); p.px(8, 7, gl); p.px(8, 6, g); p.px(8, 8, g); p.px(7, 7, g);
  p.rect(7, 11, 2, 1, g); p.px(5, 12, g); p.px(10, 12, g);
  if (f) p.px(8, 4, gl);
  else { p.px(4, 13, '#6f9f52'); p.px(5, 13, '#6f9f52'); p.px(4, 12, '#8cc070'); p.px(11, 3, SD); p.px(10, 10, SD); }
}, 16, 16, true, (p, f) => {
  groundShadow(p, 8, 7);
  if (!f) return;
  halo(p, 8, 7, 8.5, '123,224,138', 0.26);
  twinkle(p, 1, 3, '#d8ffd0', true); twinkle(p, 14, 6, '#d8ffd0'); twinkle(p, 14, 0, '#7be08a');
});
def('fishing', 2, (p, f) => {
  const ring = (rx: number, ry: number, c: string): void => {
    for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; if (f && a % 5 === 0) continue; p.px(8 + Math.cos(t) * rx, 8.5 + Math.sin(t) * ry, c); }
  };
  if (f) { ring(6.5, 4, '#abdcd8'); ring(3, 1.8, '#e3f6f0'); p.px(8, 8, '#ffffff'); }
  else { ring(4.6, 2.8, '#e3f6f0'); ring(1.6, 0.9, '#ffffff'); p.px(3, 5, '#abdcd8'); p.px(12, 12, '#abdcd8'); }
}, 16, 16, false);
def('rest', 2, (p, f) => {
  // ring of stones, crossed logs, a fire that leans from side to side
  for (const [x, y] of [[1, 11], [3, 13], [7, 14], [11, 13], [13, 11]] as const) { p.rect(x, y, 2, 2, S); p.px(x, y, SL); p.px(x + 1, y + 1, SDD); }
  p.line(3, 12, 11, 9, WDD); p.line(3, 11, 11, 8, W); p.line(12, 12, 4, 9, WDD); p.line(12, 11, 4, 8, WD); p.px(3, 11, WL); p.px(12, 11, WL);
  flame(p, 8, 10, f + 1, 1.15);
}, 16, 16, true, (p, f) => {
  halo(p, 8, 6, 7.5, '249,190,90', 0.3);
  p.px(f ? 5 : 11, f ? 2 : 1, '#f9d77a'); p.px(f ? 11 : 4, 4, '#f1a64e');
});

// ---------------------------------------------------------------- icons (16x16)
function icon(id: string, pal: Pal, rows: string[], frames = 1, after?: Paint): void {
  def(id, frames, (p, f) => { p.stamp(rows, pal, Math.floor((16 - rows[0]!.length) / 2), Math.floor((16 - rows.length) / 2)); after?.(p, f); });
}
const GP: Pal = { g: GOLD, l: GOLDL, d: GOLDD, k: K, r: '#c4493e', R: '#f1a6b4', w: '#ffffff', c: CY, C: CYD, i: IRON, I: IRONL, p: '#f4efd0', P: '#c9bca1', b: '#4a8db5', B: '#abdcd8', v: '#74538e', V: '#b07fd0', o: '#f1a64e', y: '#f9d77a', n: WD, N: WL, e: '#4fd8b0', E: '#b8f4e0', s: S, S: SL, x: '#e04fb0', z: SD, Z: SDD, D: '#8c2f3a', m: '#3a2848', W: '#e3c8f4', O: '#c4493e' };
icon('icon:key', GP, [
  '.lgg......',
  'lg..g.....',
  'g....g....',
  'g....g....',
  '.g..gd....',
  '..ggdg....',
  '.....lg...',
  '......lg..',
  '.......lgg',
  '......gdgd',
  '.......g.g',
]);
icon('icon:bosskey', GP, [
  'l.l...l.l.',
  'lgggrgggd.',
  '.g.rRr.g..',
  '.gg.r.gg..',
  '..ggggd...',
  '....lg....',
  '....lg....',
  '....lggd..',
  '....lg....',
  '....lggg..',
  '....lg.d..',
  '....dd....',
]);
icon('icon:map', GP, [
  '.pppppppppp.',
  'pPp.pppp.pPp',
  '.ppppnpppp..',
  '.pp.nppprp..',
  '.ppnpp.rpr..',
  '.pppn.pprp..',
  '.pbbpnppppp.',
  '.pbppnnnppp.',
  'pPpppppppPp.',
  '.PPPPPPPPP..',
]);
icon('icon:compass', GP, [
  '...lggg....',
  '..gppppg...',
  '.gpppprpd..',
  'lppppRrppd.',
  'gpppRrpppd.',
  'gpppikpppd.',
  'gppiIppppd.',
  '.gpippppd..',
  '..gppppd...',
  '...dddd....',
]);
icon('icon:crowns', GP, [
  '...llggg...',
  '.llgggggdd.',
  '.lgggggggd.',
  'lgdggdggdgd',
  'lgddgdgddgd',
  'lgdddddddgd',
  'lgdddddddgd',
  'lgggggggggd',
  '.lgggggggd.',
  '.ggggggddd.',
  '...ddddd...',
], 1, (p) => { p.px(4, 4, '#ffffff'); p.px(5, 3, '#ffffff'); });
icon('icon:fragment', GP, [
  '.RRr......',
  'RwRrr.....',
  'RRrrr.....',
  'rrrrr.....',
  '.rrrr.....',
  '..rrr.....',
  '...rr.....',
  '....r.....',
], 1, (p) => { for (const [x, y] of [[8, 4], [9, 4], [10, 5], [11, 6], [11, 7], [10, 8], [9, 9], [8, 10], [8, 11]] as const) if ((x + y) % 2 === 0) p.px(x, y, '#7a3040'); });
// A life heart lying on the ground (enemy drops, `heal:` pickups).
icon('icon:heart', GP, [
  '.RRr..rrr.',
  'RwRrrrrrrD',
  'RRrrrrrrrD',
  'rrrrrrrrrD',
  'rrrrrrrrDD',
  '.rrrrrrDD.',
  '..rrrrDD..',
  '...rrDD...',
  '....DD....',
]);
// Red Tonic: a round flask, corked, not quite full.
icon('icon:heal', GP, [
  '....nn....',
  '....Nn....',
  '...kwBk...',
  '....BB....',
  '...kBBk...',
  '..kBwBBk..',
  '.kBwBBBBk.',
  '.kRRRrrrk.',
  '.kRwrrrDk.',
  '.krrrrrDk.',
  '..krrDDk..',
  '...kkkk...',
]);
// Golden Tonic: a tall square bottle with a wax seal and a label.
icon('icon:item_tonic_gold', GP, [
  '...vv...',
  '..vVvv..',
  '..kwyk..',
  '..kygk..',
  '.kyyggk.',
  'kwyyggdk',
  'kwyggggk',
  'kppppPPk',
  'kpvVvpPk',
  'kppppPPk',
  'kwygggdk',
  'kyyggddk',
  '.kkkkkk.',
]);
icon('icon:ring', GP, [
  '...cc...',
  '..cwCc..',
  '..CccC..',
  '.lggggd.',
  'lg....gd',
  'g......d',
  'g......d',
  'lg....gd',
  '.lggggd.',
  '..dddd..',
]);
icon('icon:spell', GP, [
  '.......w....',
  '.....c.w.c..',
  '......cwc...',
  '....wwwwwww.',
  '......cwc...',
  '.....cNw.c..',
  '....Nn.w....',
  '...Nn.......',
  '..Nn........',
  '.Nn.........',
  'gn..........',
  'd...........',
]);
// Any item that is not a tonic: a paper parcel tied with twine.
icon('icon:item', GP, [
  '..nn.nn...',
  '...nnn....',
  'kkkknkkkkk',
  'kppPnppPPk',
  'kppPnpPPPk',
  'knnnnnnnnk',
  'kpPPnPPPPk',
  'kpPPnPPPPk',
  'kPPPnPPPPk',
  'kkkkkkkkkk',
]);
// Quest items and bait: one small picture each (`icon:item_<item id>`), so
// the bag does not read as a row of identical parcels.
const QP: Pal = { ...GP, G: '#4f9a52', H: '#a5dc84' };
icon('icon:item_warm_pie', QP, [
  '...w..w...',
  '..w..w....',
  '...w..w...',
  '.yoyoyoyo.',
  'yooooooooy',
  'oyoooyoooo',
  'nnnnnnnnnn',
  '.nNNNNNNn.',
  '..nnnnnn..',
]);
// The treasures of the great landmarks.
icon('icon:item_spyglass', QP, [
  '......dgg.',
  '....nndgg.',
  '...nNNndg.',
  '...nNNNn..',
  '..nnNNn...',
  '.dgnnn....',
  '.dlgn.....',
  'dlgg......',
  'cBgd......',
  '.cc.......',
]);
icon('icon:item_acorn_whistle', QP, [
  '....n.....',
  '...nn..pp.',
  '.nNNNNn..p',
  'nNnNnNnn.p',
  'nnNnNnnn.p',
  '.yyooood.p',
  '.yooood.p.',
  '.oookkdp..',
  '..oood....',
  '...dd.....',
]);
icon('icon:item_cork_float', QP, [
  '....i.....',
  '....i.....',
  '...rrr....',
  '..rRrrD...',
  '..rrrrD...',
  '..wwwwp...',
  '..NNNNn...',
  '...NNn....',
  '....i.....',
  '....i.....',
]);
icon('icon:item_seal_boots', QP, [
  '.ZzZ......',
  '.zSz......',
  '.zSz.ZzZ..',
  '.zsz.zSz..',
  '.zssZzSz..',
  'zsssZzsz..',
  'ZZZZZzssZ.',
  '....zsssZ.',
  '....ZZZZZ.',
]);
icon('icon:item_owl_feather', QP, [
  '.......Nn.',
  '......NNn.',
  '.....Npnn.',
  '....NNwn..',
  '...NnwNn..',
  '...NwNn...',
  '..NwnN....',
  '..wNn.....',
  '.w........',
  'w.........',
]);
icon('icon:item_weathervane', QP, [
  '...gg.....',
  '..ggggg.g.',
  '.lgg.gggg.',
  '..gg.ggg..',
  '...gggg...',
  '....ii....',
  '.r..ii....',
  'rrrriiiii.',
  '.r..ii....',
  '....ii....',
]);
icon('icon:item_oak_heart', QP, [
  '..nn.nn...',
  '.nNNnNNn..',
  'nNnnNnnNn.',
  'nNnNNNnNn.',
  'nNnnNnnNn.',
  '.nNnnnNn.G',
  '..nNNNn.GH',
  '...nNnGGH.',
  '....n.G...',
]);
icon('icon:item_farm_quilt', QP, [
  'rrwwbbyyrr',
  'rrwwbbyyrr',
  'wwbbyyrrww',
  'wwbbyyrrww',
  'bbyyrrwwbb',
  'bbyyrrwwbb',
  'yyrrwwbbyy',
  'yyrrwwbbyy',
  '.w.w.w.w.w',
]);
icon('icon:item_miner_helmet', QP, [
  '...yy.....',
  '...lw.....',
  '..dggdo...',
  '.oyoooood.',
  '.oyoooodd.',
  'oyooooookd',
  'ooooookood',
  'ddddddddDD',
]);
icon('icon:item_glow_jar', QP, [
  '..nnnn....',
  '..NNNn....',
  '.ccccCC...',
  'cv.y..vC..',
  'c.y.H.yC..',
  'cH.ly..C..',
  'c.yly.HC..',
  'c..y.y.C..',
  '.cCCCCC...',
]);
icon('icon:item_smoked_fish', QP, [
  '..oooo...n',
  '.oyyooo.nn',
  'okoyoooonn',
  'oooooooonn',
  '.oyoooo.nn',
  '..oooo...n',
]);
icon('icon:item_ironwood', QP, [
  '.......nn.',
  '......nNNn',
  '.....nNnNn',
  '....nNnNn.',
  '...nNnNn..',
  '..nNnNn...',
  '.nNnNn....',
  'nNnNn.....',
  'nNNn......',
  '.nn.......',
]);
icon('icon:item_heartseed', QP, [
  '....HH....',
  '...HG.....',
  '....G.....',
  '..rr.rr...',
  '.rRrrrrD..',
  '.rRrrrrD..',
  '.rrrrrDD..',
  '..rrrDD...',
  '...rDD....',
  '....D.....',
]);
icon('icon:item_letter_brakka', QP, [
  'PppppppppP',
  'pPppppppPp',
  'ppPppppPpp',
  'pppPrrPppp',
  'ppprRrDppp',
  'ppprrDDppp',
  'pppppppppp',
  'PPPPPPPPPP',
]);
icon('icon:item_invite', QP, [
  'gggggggggg',
  'gppppppppd',
  'gpPPyPPPpd',
  'gpplygpppd',
  'gpPPgPPPpd',
  'gppppppppd',
  'gddddddddd',
]);
icon('icon:item_starmetal', QP, [
  '....SS....',
  '..SSSsss..',
  '.SsBwsssz.',
  'SssswBsszz',
  'SsBssssszz',
  'sszssBwzzz',
  '.szzssszz.',
  '..zzzzzz..',
], 1, (p) => { p.px(12, 3, '#ffffff'); p.px(3, 12, '#abdcd8'); });
icon('icon:item_stove_plate', QP, [
  '..IIIIII..',
  '.IIiiiiii.',
  'IIiiiiiiiz',
  'Iiikkkkiiz',
  'IiikIikiiz',
  'Iiikkkkiiz',
  'Iiiiiiiizz',
  '.iiiiizzz.',
  '..zzzzzz..',
]);
icon('icon:item_oswin_letter', QP, [
  '.pp.......',
  'pPppppppp.',
  'pPpppppppP',
  '.ppVVppppP',
  '.pVvvVpppP',
  '.ppvvppppP',
  'pPpppppppP',
  'pPppppppp.',
  '.pp.......',
]);
icon('icon:item_reed_filter', QP, [
  'G.H.G.H.G.',
  'G.H.G.H.G.',
  'GHGHGHGHG.',
  'GHGHGHGHG.',
  'nNnnnnnNn.',
  'GHGHGHGHG.',
  'GHGHGHGHG.',
  'GHGHGHGHG.',
  'G.H.G.H.G.',
]);
icon('icon:item_frostcap', QP, [
  '...BBBB...',
  '..BwBBBb..',
  '.BBBBwBbb.',
  'BBwBBBbbbb',
  'BbBbbbbbbC',
  '.CCCppCCC.',
  '....pP....',
  '....pP....',
  '...ppPP...',
]);
icon('icon:item_soul_lantern', QP, [
  '...iIIi...',
  '..i....i..',
  '..iIIIIi..',
  '..EEeeee..',
  '..EEwEee..',
  '..EwwEee..',
  '..EEEeee..',
  '..iIIIIi..',
  '...zzzz...',
], 1, (p) => { p.px(3, 6, '#b8f4e0'); p.px(12, 9, '#4fd8b0'); });
icon('icon:item_glacier_shard', QP, [
  '....wB....',
  '...wBBb...',
  '...wBBb...',
  '..wBBbbb..',
  '..wBBbbb..',
  '.wBBBbbbC.',
  '.wBBbbbCC.',
  '..BBbbCC..',
  '...BbCC...',
  '....CC....',
], 1, (p) => { p.px(13, 4, '#ffffff'); });
icon('icon:item_bait', QP, [
  '......II..',
  '.....I..I.',
  '.....I....',
  '.....I....',
  '.RR..I....',
  'R..R.I..I.',
  'r..RRRII..',
  '.r....r...',
  '..rrrr....',
]);
icon('icon:relic', GP, [
  '....E.....',
  '...EEe....',
  '..EwEee...',
  '.EEEEeee..',
  'EEEEEeeeC.',
  '.EEEeeeC..',
  '..EEeeC...',
  '...EeC....',
  '....C.....',
], 1, (p) => { p.px(3, 3, CYL); p.px(13, 5, CYL); p.px(12, 12, '#4fd8b0'); });
icon('icon:locked', GP, [
  '..IIII..',
  '.I....i.',
  '.I....i.',
  '.I....i.',
  'lggggggd',
  'lgggkggd',
  'lggkkkgd',
  'lgggkggd',
  'lgggkggd',
  '.dddddd.',
]);
icon('icon:spell_flame', GP, [
  '.....r....',
  '....rr....',
  '...rror...',
  '..rroor.r.',
  '.rrooorrr.',
  '.rooyoorr.',
  'rrooyyoor.',
  'rooyyyoor.',
  'rooywyoor.',
  '.rooyoor..',
  '..rrrrr...',
]);
icon('icon:spell_frost', GP, [
  '.....w.....',
  '...B.w.B...',
  '.B..BwB..B.',
  '..B..w..B..',
  '...BBwBB...',
  'wwwwwcwwwww',
  '...BBwBB...',
  '..B..w..B..',
  '.B..BwB..B.',
  '...B.w.B...',
  '.....w.....',
]);
icon('icon:spell_telekinesis', GP, [
  '....SSSSSSS...',
  '.V..SsssssZ...',
  'VVV.SszzssZ.V.',
  '.V..SszSssZVVV',
  '.V..SsssssZ.V.',
  '....SsssssZ.V.',
  '....ZZZZZZZ...',
  '..............',
  '.....W...W....',
  '......W.W.....',
  '....mmmmmmm...',
  '.....mmmmm....',
]);
icon('icon:spell_gale', GP, [
  '...BBBB.....',
  '..B....B....',
  '.......B....',
  'wwwwwwB.....',
  '............',
  'BBBBBBBBB...',
  '.........B..',
  'wwwww....B..',
  '.....w..B...',
  '.....w......',
  '....w.......',
]);
icon('icon:spell_lightning', GP, [
  '.....yyy.',
  '....yyo..',
  '...yyo...',
  '..yyo....',
  '.yyyyyy..',
  '...yyo...',
  '..yyo....',
  '.yyo.....',
  '.yo......',
  'yo.......',
]);
icon('icon:spell_revelation', GP, [
  '.....y......',
  '..y..y..y...',
  '............',
  '...pppppp...',
  '.ppwcCCcpp..',
  'ppwcCkkCcpp.',
  '.ppcCkkCpp..',
  '...pppppp...',
  '............',
  '..y..y..y...',
]);
icon('icon:spell_blink', GP, [
  '.........w...',
  '.........w...',
  '........cwc..',
  '......wwwwwww',
  '........cwc..',
  '.....c...w...',
  '....c....w...',
  '.C.C.........',
  'C...C.c......',
  '.....c.......',
  'C...C........',
  '.C.C.........',
]);
icon('icon:spell_rift', GP, [
  '....vv....',
  '...vxxv...',
  '..vxkxv...',
  '..vxkkxv..',
  '.vxkkkxv.c',
  '.vxkkkxv..',
  'c.vxkkxv..',
  '..vxkxv...',
  '...vxxv...',
  '....vv....',
], 1, (p) => { p.px(3, 4, CY); p.px(12, 11, CY); p.px(8, 7, '#ffd0f0'); });

// ---------------------------------------------------------------- HUD (8x8)
const HEART = ['.kk.kk..', 'kRrkrrk.', 'kRrrrdk.', 'krrrrdk.', '.krrdk..', '..kdk...', '...k....', '........'];
def('heart', 3, (p, f) => {
  const full: Pal = { k: K, r: '#e0463f', R: '#ffb8a8', d: '#a82a3c' };
  // An empty heart is an outline: a pale rim round a dark middle, so it reads on any wall or floor.
  const empty: Pal = { k: '#b9b3cf', r: '#1b1824', R: '#1b1824', d: '#1b1824' };
  p.stamp(HEART, f === 2 ? empty : full);
  if (f === 1) { const e = new Pix(8, 8); e.stamp(HEART, empty); for (let y = 0; y < 8; y++) for (let x = 4; x < 8; x++) { const c = e.get(x, y); if (c) p.px(x, y, c); } p.px(3, 4, '#a82a3c'); }
}, 8, 8, false);
def('crown', 1, (p) => p.stamp(['..kkkk..', '.klggdk.', 'klgddgdk', 'kgdggdgk', 'kgdggdgk', 'kggddgdk', '.kdggdk.', '..kkkk..'], { k: K, g: GOLD, l: GOLDL, d: GOLDD }), 8, 8, false);
def('keyicon', 1, (p) => p.stamp(['.kkk....', 'klggk...', 'kg.gk...', 'klggkkk.', '.kkgggdk', '..kkgkgk', '....kkkk', '........'], { k: K, g: GOLD, l: GOLDL, d: GOLDD }), 8, 8, false);

// ---------------------------------------------------------------- shots (8x8, 2 frames)
// Every shot wears a thin edge in a colour of its own, so that pale bolts show on snow and dark ones in the Veil.
function shot(id: string, core: string, mid: string, rimC: string, edge: string, style: 'orb' | 'star' | 'flame' | 'rock' | 'puff'): void {
  def(id, 2, (p, f) => {
    if (style === 'star') {
      if (f) { p.line(1, 1, 6, 6, rimC); p.line(6, 1, 1, 6, rimC); p.rect(3, 2, 2, 4, mid); p.rect(2, 3, 4, 2, mid); }
      else { p.rect(3, 1, 2, 6, rimC); p.rect(1, 3, 6, 2, rimC); p.rect(2, 2, 4, 4, mid); p.px(2, 2, rimC); p.px(5, 5, rimC); }
      p.rect(3, 3, 2, 2, core);
    } else if (style === 'flame') {
      // a teardrop that leans one way, then the other
      p.ell(4, 4.8, 2.4, 2.2, rimC); p.rect(f ? 4 : 3, 1, 1, 2, rimC); p.px(f ? 3 : 4, 2, rimC); p.px(f ? 5 : 2, 1, mid);
      p.ell(4, 5, 1.6, 1.5, mid); p.rect(3, 5, 2, 1, core); p.px(f ? 4 : 3, 4, core);
    } else if (style === 'rock') {
      p.ell(4, 4, 2.6, 2.6, mid); p.rect(f ? 4 : 2, f ? 2 : 3, 2, 2, core); p.rect(f ? 2 : 4, 5, 2, 1, rimC); p.px(f ? 5 : 2, f ? 4 : 2, rimC);
    } else if (style === 'puff') {
      p.ell(3.6, 4.4, 2.1, 2.1, mid); p.ell(5, 3, 1.5, 1.5, f ? mid : rimC); p.rect(3, 4, 2, 1, core); p.px(f ? 3 : 2, 3, core); p.px(4, 5, rimC); p.px(5, f ? 5 : 4, rimC);
    } else {
      p.ell(4, 4, 2.6, 2.6, rimC); p.ell(4, 4, 1.8 - f * 0.3, 1.8 - f * 0.3, mid); p.rect(f ? 3 : 2, f ? 2 : 3, 2, 2, core); p.px(f ? 5 : 4, f ? 4 : 5, mid);
    }
    p.outline(edge);
    if (style === 'puff') { p.px(f ? 0 : 7, f ? 1 : 2, mid); p.px(f ? 7 : 0, f ? 6 : 6, mid); }
  }, 8, 8, false);
}
shot('shot:bolt', '#ffffff', CYL, CY, '#1f6f86', 'star');
shot('shot:orb', '#ffe0e8', '#e0668a', '#a83a62', '#4a1830', 'orb');
shot('shot:frost', '#ffffff', ICEL, '#75a0cd', '#35527a', 'star');
// Enemy ice (Frost Wisp, Hailer): a pale lump, unlike the hero's star-shaped Frost bolt.
shot('shot:ice', '#ffffff', '#bfe9ee', '#6fb7c9', '#2f5f73', 'rock');
shot('shot:spore', '#e6f4a0', '#8cc070', '#4a8a55', '#23452f', 'puff');
shot('shot:fire', '#fff0b0', '#f1a64e', '#d8503c', '#6e1f24', 'flame');
shot('shot:rock', SL, S, '#5e5c5a', K, 'rock');
shot('shot:void', CY, '#2a1d38', '#74538e', '#d9a8f4', 'orb');

// ---------------------------------------------------------------- wand slash arcs
for (const [dir, rot] of [['right', 0], ['down', 1], ['left', 2], ['up', 3]] as const) {
  def(`slash:${dir}`, 2, (p, f) => {
    // A crescent = disc minus a disc shifted backwards. Frame 0 is the full bright sweep; frame 1 is its
    // thinner afterglow, the trailing horn already breaking up. A deep blue inner edge keeps it readable on snow.
    const back = f ? 1.5 : 3;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      let dx = x + 0.5 - 8, dy = y + 0.5 - 8;
      for (let i = 0; i < rot; i++) [dx, dy] = [dy, -dx];
      const r = Math.hypot(dx, dy), r2 = Math.hypot(dx + back, dy);
      if (r > 7.5 || r2 < 7.5 || dx < -0.5) continue;
      const inner = r2 - 7.5;
      if (f) {
        if (dy < -2 && (x + y) % 2 === 0) continue;
        if (dy < -5) continue;
        p.px(x, y, inner < 0.9 ? '#3f7ea8' : r > 6.6 ? (dy > 2 ? '#ffffff' : CYL) : CY);
      } else p.px(x, y, inner < 0.8 ? '#3f7ea8' : r > 6.5 ? '#ffffff' : r > 5.4 ? CYL : CY);
    }
  }, 16, 16, false);
}

// ---------------------------------------------------------------- title wordmark (128x32)
// Hand-drawn capitals: a thin left stroke, a heavy right one, small flared feet.
const BIG: Record<string, string[]> = {
  A: ['....##....', '...####...', '...####...', '..##.###..', '..##.###..', '..##..###.', '.##...###.', '.##...###.', '.########.', '.########.', '##.....###', '##.....###', '##.....###', '###...####'],
  L: ['###......', '###......', '###......', '###......', '###......', '###......', '###......', '###......', '###......', '###......', '###.....#', '###....##', '#########', '#########'],
  D: ['#######...', '########..', '###..####.', '###...###.', '###....###', '###....###', '###....###', '###....###', '###....###', '###....###', '###...###.', '###..####.', '########..', '#######...'],
  E: ['#########', '#########', '###.....#', '###......', '###......', '###...#..', '#######..', '#######..', '###...#..', '###......', '###......', '###.....#', '#########', '#########'],
  R: ['#######...', '########..', '###..####.', '###...###.', '###...###.', '###..####.', '########..', '#######...', '###.###...', '###..###..', '###..###..', '###...###.', '###...###.', '###....###'],
  M: ['###......###', '####....####', '####....####', '#####..#####', '#####..#####', '###.####.###', '###.####.###', '###..##..###', '###..##..###', '###......###', '###......###', '###......###', '###......###', '###......###'],
};
const SMALL: Record<string, string[]> = {
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  C: ['.####', '#....', '#....', '#....', '#....', '#....', '.####'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
};
def('title_logo', 1, (p) => {
  const ink = '#1f1528', shade = '#3a2848';
  // ---- "ECHOES OF": small, wide-spaced, in pale lake-light, between two rules
  const word = 'ECHOES OF';
  let sx = 34;
  const smallAt: [number, string][] = [];
  for (const ch of word) { if (ch === ' ') { sx += 5; continue; } smallAt.push([sx, ch]); sx += 7; }
  for (const [x, ch] of smallAt) p.stamp(SMALL[ch]!, { '#': shade }, x + 1, 3);
  for (const [x, ch] of smallAt) { p.stamp(SMALL[ch]!, { '#': '#abdcd8' }, x, 2); p.stamp(SMALL[ch]!.slice(0, 3), { '#': CYL }, x, 2); }
  for (const [x0, x1] of [[10, 29], [99, 118]] as const) { p.rect(x0, 5, x1 - x0, 1, '#547e9f'); p.rect(x0 + 3, 6, x1 - x0 - 6, 1, shade); }
  for (const x of [8, 119]) { p.px(x, 5, CYL); p.px(x - 1, 5, CY); p.px(x + 1, 5, CY); p.px(x, 4, CY); p.px(x, 6, CY); }
  // ---- "ALDERMERE": big gold capitals on a gently bouncing baseline
  const big = new Pix(128, 32);
  const name = 'ALDERMERE';
  const bounce = [0, 1, 0, -1, 0, 1, 0, -1, 0];
  let x = 12;
  const top = 11;
  for (let i = 0; i < name.length; i++) {
    const g = BIG[name[i]!]!;
    big.stamp(g, { '#': GOLD }, x, top + bounce[i]!);
    x += g[0]!.length + 2;
  }
  // gold that runs from pale at the cap to amber at the foot, with a lit left edge and a dark right one
  const src = big.d.slice();
  const has = (px: number, py: number): boolean => px >= 0 && py >= 0 && px < 128 && py < 32 && src[py * 128 + px] != null;
  big.map((px, py) => {
    const t = py - top;
    let c = t < 3 ? GOLDL : t < 7 ? '#f0d078' : t < 11 ? GOLD : '#c9953c';
    if (!has(px - 1, py) || !has(px, py - 1)) c = t < 7 ? '#fff8e0' : GOLDL;
    if (!has(px + 1, py) || !has(px, py + 1)) c = t < 5 ? '#c9953c' : GOLDD;
    return c;
  });
  // drop shadow (down-right), then the ink outline, then the letters
  for (let py = 0; py < 32; py++) for (let px = 0; px < 128; px++) if (has(px, py)) { p.px(px + 2, py + 2, shade); p.px(px + 1, py + 2, shade); p.px(px + 2, py + 1, shade); }
  for (let py = 0; py < 32; py++) for (let px = 0; px < 128; px++) if (has(px, py)) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const) p.px(px + ox, py + oy, ink);
  for (let py = 0; py < 32; py++) for (let px = 0; px < 128; px++) { const c = big.d[py * 128 + px]; if (c) p.px(px, py, c); }
  // ---- the echo: the letters' feet mirrored in still water, breaking up with depth
  for (let k = 0; k < 4; k++) {
    const y = 28 + k, sy = 25 - k * 2;
    for (let px = 6; px < 122; px++) {
      const wob = px + (k % 2 ? 1 : -1);
      if (has(wob, sy) || has(wob, sy + 1)) { if (k < 2 || (px + k) % 2 === 0) p.px(px, y, k === 0 ? '#c9a85a' : k === 1 ? '#7f8f7a' : k === 2 ? '#4f93b5' : '#3f7ea8'); }
      else if (k === 0 && (px * 7 + 3) % 11 < 2) p.px(px, y, '#2f5f86');
      else if (k === 2 && (px * 5 + 1) % 13 < 2) p.px(px, y, '#2f5f86');
    }
  }
  // ---- sparkles: one bright star off the A, small glints on the caps
  for (const [dx, dy] of [[0, 0], [0, -1], [0, 1], [-1, 0], [1, 0], [0, -2], [0, 2], [-2, 0], [2, 0]] as const) p.px(8 + dx, 12 + dy, Math.abs(dx) + Math.abs(dy) > 1 ? CY : '#ffffff');
  p.px(120, 16, '#ffffff'); p.px(119, 16, CY); p.px(121, 16, CY); p.px(120, 15, CY); p.px(120, 17, CY);
  p.px(4, 20, CY); p.px(124, 23, CYL); p.px(124, 10, CY);
}, 128, 32, false);

export const OBJECT_IDS = Object.keys(OBJECTS);
