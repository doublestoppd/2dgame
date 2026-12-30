// Interactive objects, icons, HUD glyphs, projectiles, FX and the title emblem.
//
// Light comes from the top-left; free-standing objects get the same soft-lit
// outline and ground shadow as creatures. Glows are painted after the outline
// as translucent pixels so that they never thicken a silhouette.

import { groundShadow, rim } from './creatures';
import { registerCarried } from './carried';
import { registerCritters } from './critters';
import { registerDog } from './dog';
import { registerDogFace } from './dogface';
import { registerEchoArt } from './echoart';
import { registerPoses } from './poses';
import { registerSpellArt } from './spellart';
import { K, Pix, type Pal, type SpriteDef, darken, lighten } from './draw';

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
// ---------------------------------------------------------------- push block, fire (what spells work on is in spellart.ts)
/**
 * A block that hands can move, and the only stone of its kind: warm and pale where walls and stubs are grey, free of
 * the floor all round, and with two hollows worn into the front by all who have pushed it.
 */
function block(p: Pix, f: number): void {
  // How far it has gone down into the floor: 0, or a third, two thirds, nearly all, all of it.
  const down = [0, 0, 4, 8, 11, 16][f]!;
  if (f >= 2) { p.rect(1, 13, 14, 2, '#241d2c'); if (down >= 16) { p.rect(1, 12, 14, 1, 'rgba(36,29,44,0.4)'); return; } }
  const q = new Pix(16, 16);
  const c = '#d9c39a', l = '#efe0bd', ll = '#fff6de', d = '#b1946a', dd = '#7c6247', k = '#4a392f';
  // the top: one flat slab, its edges worn round, a crack in one corner
  q.rect(1, 2, 14, 8, l); q.rect(2, 1, 12, 1, ll); q.rect(1, 2, 1, 8, ll); q.rect(14, 2, 1, 8, d); q.rect(2, 9, 12, 1, ll);
  q.rect(3, 3, 11, 5, c); q.rect(3, 3, 4, 1, l); q.px(3, 4, l); q.rect(9, 7, 4, 1, l);
  q.px(10, 2, d); q.px(10, 3, d); q.px(11, 4, dd); q.px(12, 4, d); q.px(12, 5, d); q.px(5, 6, d); q.px(6, 6, d); q.px(4, 5, ll);
  // the front, and two hollows for the hands
  q.rect(1, 10, 14, 5, d); q.rect(1, 10, 14, 1, c); q.rect(1, 14, 14, 1, dd); q.rect(14, 11, 1, 4, dd);
  for (const x of [3, 10]) { q.rect(x, 12, 3, 1, dd); q.rect(x, 11, 3, 1, k); q.rect(x, 13, 3, 1, c); }
  q.px(1, 14, k); q.px(14, 14, k); q.px(7, 14, d); q.px(8, 12, dd); q.px(7, 13, c);
  for (let y = 0; y + down < 15; y++) for (let x = 0; x < 16; x++) { const o = q.get(x, y); if (o) p.px(x, y + down, o); }
}
// 0 at rest, 1 on a plate that is down (light round its foot), 2-5 going down into the floor.
def('block', 6, (p, f) => block(p, f), 16, 16, true, (p, f) => {
  if (f === 1) { for (const [x, y, w, h] of [[1, 15, 14, 1], [0, 12, 1, 3], [15, 12, 1, 3]] as const) p.rect(x, y, w, h, '#fff3d2'); }
  else if (f === 0) p.rect(2, 15, 13, 1, 'rgba(21,15,31,0.5)');
});
function flame(p: Pix, cx: number, by: number, f: number, s = 1): void {
  const t = f % 2 ? 1 : -1;
  p.poly([cx - 3 * s, by, cx - 2.6 * s, by - 3 * s, cx + t, by - 7.4 * s, cx + 2.6 * s, by - 3 * s, cx + 3 * s, by], '#c4493e');
  p.poly([cx - 2 * s, by, cx - 1.6 * s, by - 2.5 * s, cx + t * 0.5, by - 5.4 * s, cx + 1.6 * s, by - 2 * s, cx + 2 * s, by], '#f1a64e');
  p.poly([cx - 1, by, cx - 1, by - 1.5 * s, cx - t * 0.5, by - 3.4 * s, cx + 1, by - 1.5 * s, cx + 1, by], '#f9d77a');
  p.px(cx - (t > 0 ? 1 : 0), by - 1, '#fff8e0');
  p.px(cx - t * 2 - (t > 0 ? 1 : 0), by - 6 * s, '#f1a64e');
}
// ---------------------------------------------------------------- obstacles
// (It drips: ice that is thinking about being water. Under a flame it sinks into its own puddle.)
def('obstacle:ice', 5, (p, f) => {
  if (f >= 2) {
    const top = [0, 0, 4, 8, 12][f]!;
    p.ell(8, 14, 5 + f * 0.6, 1.8, '#75b8cd');
    if (f < 4) {
      p.poly([4, top + 1, 11, top, 13, top + 3, 14, 15, 2, 15, 2, top + 4], ICE);
      p.poly([4, top + 1, 11, top, 12, top + 3, 3, top + 4], ICEL);
      p.line(3, top + 4, 12, top + 3, '#ffffff');
      p.rect(2, 14, 12, 1, ICED);
    }
    p.px(5, 14, '#ffffff'); p.px(11, 14, ICEL);
    return;
  }
  p.poly([3, 1, 12, 0, 15, 4, 15, 15, 1, 15, 1, 5], ICE); p.poly([3, 1, 12, 0, 13, 4, 2, 5], ICEL); p.poly([13, 4, 15, 4, 15, 15, 12, 15], ICED);
  p.line(2, 5, 13, 4, '#ffffff'); p.line(4, 7, 7, 12, '#ffffff'); p.line(5, 7, 8, 12, ICEL); p.line(10, 6, 11, 10, ICEL); p.rect(1, 14, 14, 1, ICED);
  p.rect(2, 6, 1, 7, ICEL); p.px(4, 2, '#ffffff'); p.px(5, 2, '#ffffff'); p.px(9, 13, ICED); p.px(10, 12, ICED); p.px(6, 9, '#ffffff');
  if (f === 1) { p.rect(13, 9, 1, 3, '#ffffff'); p.rect(4, 11, 1, 2, '#ffffff'); p.px(13, 12, '#75b8cd'); } else { p.rect(13, 5, 1, 2, '#ffffff'); }
}, 16, 16, true, (p) => { twinkle(p, 12, 2, '#ffffff'); });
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
// ---------------------------------------------------------------- world objects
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
  halo(p, 8, 7.5, 7.4, '123,224,138', 0.26);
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
  halo(p, 8, 8, 7.4, '249,190,90', 0.26);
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
// What people ask to have brought: the coat out of the fortress, and the small things of the towns.
const CP: Pal = { ...QP, a: '#5a5c6c', A: '#7e8090', q: '#aeb0be', f: '#d8dae2', h: '#a8642c', H: '#d0843c', t: '#e8b060', u: '#5f8a3c', U: '#93bd58', j: '#c4dede', J: '#86aab4' };
icon('icon:item_guard_coat', CP, [
  '......ff......',
  '....ffAAff....',
  '..fqqqAAAAaa..',
  'fqqqqqAAAAAaaa',
  'fqA.qkkkkA.aaa',
  'fqA.qk..kA.aaa',
  'qAA.qk..kA..aa',
  'ff..qkkkkA..ff',
  '....qqAAAA....',
  '....qqAaAA....',
  '...qqAAaAAa...',
  '...qqAAaAAa...',
  '...aaaaaaaa...',
]);
icon('icon:item_iron_hoops', CP, [
  '....iiiiii....',
  '.iii......iii.',
  'wI..........iZ',
  'wII........iiZ',
  '.wwIIIIIiiiiZ.',
  '...IIIIiiZZ...',
  '..............',
  '....iiiiii....',
  '.iii......iii.',
  'wI..........iZ',
  'wII........iiZ',
  '.wwIIIIIiiiiZ.',
  '...IIIIiiZZ...',
]);
icon('icon:item_soup_jar', CP, [
  '..RRrrrr..',
  '..rrrrrD..',
  '...jjJJ...',
  '..wjjjJJ..',
  '.wjjjjjjJ.',
  '.wHtHHHhJ.',
  '.wHHHUHhJ.',
  '.jHrHHHhJ.',
  '.jHHHtHhJ.',
  '..JhhhhJ..',
]);
icon('icon:item_oilskin_lantern', CP, [
  '....ii....',
  '...i..i...',
  '..NnnnnZ..',
  '..yyoyho..',
  '.wyyoyohh.',
  '.yywwyohh.',
  '.yywwyohh.',
  '.yyyoyohh.',
  '..yyoyho..',
  '..NnnnnZ..',
  '....n.....',
]);
icon('icon:item_winter_jar', CP, [
  '..pppppP..',
  '.pppPppPP.',
  '..nnnnnn..',
  '..wVVvvJ..',
  '.wVVVvvvJ.',
  '.wppppppJ.',
  '.wpzzzzpJ.',
  '.wppppppJ.',
  '.jVvvvvvJ.',
  '..JvvvvJ..',
]);
icon('icon:item_reeds', CP, [
  '..h....h....',
  '.Hh.H.Hh..h.',
  '.Hh.Hh.Hh.Hh',
  '.Uh.Hh.HU.Hh',
  '..U.Uh.Uu.U.',
  '..Uu.U.Uu.U.',
  '...UuUuUuU..',
  '...pppppP...',
  '...PPPPPn...',
  '...UuUuUu...',
  '..Uu.Uu.Uu..',
  '..U..Uu..u..',
]);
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
// Enemy ice (Frost Wisp, Hailer): a pale lump, unlike the hero's star-shaped Frost bolt.
shot('shot:ice', '#ffffff', '#bfe9ee', '#6fb7c9', '#2f5f73', 'rock');
shot('shot:spore', '#e6f4a0', '#8cc070', '#4a8a55', '#23452f', 'puff');
shot('shot:fire', '#fff0b0', '#f1a64e', '#d8503c', '#6e1f24', 'flame');
shot('shot:rock', SL, S, '#5e5c5a', K, 'rock');
shot('shot:void', CY, '#2a1d38', '#74538e', '#d9a8f4', 'orb');
// What the creatures of the fortress, the temple and the Veil send: each its own thing.
def('shot:page', 2, (p, f) => { // (a leaf out of the hymnal, tumbling)
  if (f) p.poly([1, 5, 6, 1, 9, 4, 4, 9], '#fffaf0'); else p.poly([1, 2, 8, 3, 9, 7, 2, 7], '#fffaf0');
  p.outline('#8a4a6a');
  if (f) { p.line(4, 4, 6, 6, '#8a4a6a'); p.px(3, 6, '#b39c78'); } else { p.rect(3, 4, 4, 1, '#8a4a6a'); p.rect(4, 6, 4, 1, '#b39c78'); }
}, 10, 10, false);
def('shot:seed', 2, (p, f) => { // (brown, with a sprout that waves)
  p.ell(5, 6.4, 2.8, 2.2, '#9a6a3c'); p.rect(3, 5, 2, 1, '#dcb07a'); p.rect(5, 2, 1, 3, '#7fc46a'); p.rect(f ? 6 : 3, f ? 1 : 2, 2, 1, '#c8e88a');
  p.outline('#3a2418');
}, 10, 10, false);
def('shot:spine', 2, (p, f) => { // (a barbed needle; it turns as it flies)
  if (f) { p.line(2, 8, 7, 3, '#b694cc'); p.line(6, 2, 8, 2, '#ffffff'); p.line(8, 2, 8, 4, '#ffffff'); p.px(7, 3, '#ffffff'); } else { p.line(1, 5, 8, 5, '#b694cc'); p.line(6, 3, 8, 5, '#ffffff'); p.line(6, 7, 8, 5, '#ffffff'); }
  p.outline('#2a1c40');
}, 10, 10, false);
def('shot:spark', 2, (p, f) => { // (gold, from the tip of the pole)
  if (f) { p.line(2, 2, 7, 7, GOLD); p.line(7, 2, 2, 7, GOLD); } else { p.rect(4, 1, 2, 8, GOLD); p.rect(1, 4, 8, 2, GOLD); }
  p.rect(3, 3, 4, 4, '#fff6c0'); p.outline('#7a3a18'); p.rect(4, 4, 2, 2, '#ffffff');
}, 10, 10, false);
def('shot:lamp', 2, (p, f) => { // (the light alone, without its lamp)
  p.ell(5, 5, 3.4, 3.4, '#f0b040'); p.ell(5, 5, 2.4 - f * 0.4, 2.4 - f * 0.4, '#fff0a0'); p.outline('#4a4668'); p.rect(4, 4, 2, 2, '#ffffff'); p.px(f ? 1 : 8, f ? 2 : 1, '#ffe08a');
}, 10, 10, false);
def('shot:gaze', 2, (p, f) => { // (somebody's look: white, turquoise, a pupil)
  p.ell(5, 5, 3.6, 2.8, '#f4fffc'); p.ell(5, 5, 1.9, 1.9, '#1fb0a0'); p.outline('#1c2c48'); p.rect(4 + f, 4, 1, 2, '#10202c'); p.px(3, 3, '#ffffff');
}, 10, 10, false);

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

registerPoses(OBJECTS);
registerDog(OBJECTS);
registerDogFace(OBJECTS);
registerCritters(OBJECTS);
registerCarried(OBJECTS); // what the people of the story carry
registerSpellArt(OBJECTS); // everything a spell works on
registerEchoArt(OBJECTS); // ... and what Echo works on

export const OBJECT_IDS = Object.keys(OBJECTS);
