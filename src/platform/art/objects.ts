// Interactive objects, icons, HUD glyphs, projectiles, FX and the title emblem.

import { K, Pix, type Pal, type SpriteDef, darken, hash, lighten, mix } from './draw';

export const OBJECTS: Record<string, SpriteDef> = {};
type Paint = (p: Pix, f: number) => void;
function def(id: string, frames: number, paint: Paint, w = 16, h = 16, outline = true): void {
  OBJECTS[id] = { w, h, frames, paint: outline ? (p, f) => { paint(p, f); p.outline(); } : paint };
}

const W = '#b58a5a', WD = '#8f6a42', WDD = '#6b4a2f', WL = '#d2a877';
const S = '#99958b', SD = '#7f7b72', SDD = '#41434a', SL = '#c9bca1';
const GOLD = '#e0c070', GOLDD = '#a8842f', GOLDL = '#f8e6a0';
const IRON = '#5e5c6a', IROND = '#33313b', IRONL = '#a8a6b4';
const CY = '#65e0e8', CYD = '#3b9aa3', CYL = '#d8fbfb';
const ICE = '#a6c8db', ICEL = '#e0eef0', ICED = '#5d85ad';

// ---------------------------------------------------------------- chests & relic
function chest(p: Pix, open: boolean, body: string, trim: string, big: boolean): void {
  const x = big ? 1 : 2, w = big ? 14 : 12, bd = darken(body, 0.3), bl = lighten(body, 0.3), td = darken(trim, 0.3);
  const top = big ? 3 : 5;
  if (open) {
    p.rect(x, top - 2, w, 3, bd); p.rect(x, top - 2, w, 1, body); p.rect(x, top + 1, w, 3, '#17141b'); p.rect(x + 1, top + 3, w - 2, 1, '#3a2f2a');
    p.px(x + 3, top + 2, GOLDL); p.px(x + 6, top + 3, GOLD); p.px(x + w - 4, top + 2, GOLDL);
  } else {
    p.rect(x, top, w, 4, bl); p.rect(x, top, w, 1, lighten(bl, 0.3)); p.rect(x, top + 3, w, 1, body);
  }
  p.rect(x, top + 4, w, 14 - top - 4, body); p.rect(x, top + 4, w, 1, td); p.rect(x, 13, w, 1, bd);
  for (const bx of [x + 1, x + w - 3]) { p.rect(bx, open ? top + 4 : top, 2, 14 - top - (open ? 4 : 0), trim); p.rect(bx + 1, open ? top + 4 : top, 1, 14 - top - (open ? 4 : 0), td); }
  p.rect(7, top + 4, 2, 3, open ? td : trim); if (!open) { p.px(7, top + 5, K); p.px(8, top + 4, lighten(trim, 0.4)); }
  if (big) { p.rect(7, open ? 1 : 4, 2, 2, '#c4493e'); p.px(7, open ? 1 : 4, '#f1a6b4'); p.rect(x, 9, w, 1, trim); p.rect(x, 12, w, 1, td); }
}
def('chest', 2, (p, f) => chest(p, f === 1, '#a8743f', GOLD, false));
def('bigchest', 2, (p, f) => chest(p, f === 1, '#74538e', GOLD, true));
function gem(p: Pix, cx: number, cy: number, c: string): void {
  p.poly([cx, cy - 3, cx + 3, cy, cx, cy + 4, cx - 3, cy], c);
  p.poly([cx, cy - 3, cx, cy + 4, cx - 3, cy], lighten(c, 0.45)); p.poly([cx, cy, cx + 3, cy, cx, cy + 4], darken(c, 0.3));
  p.px(cx - 1, cy - 1, '#ffffff');
}
def('relic', 2, (p, f) => {
  p.rect(3, 9, 10, 2, SL); p.rect(3, 10, 10, 1, S); p.rect(5, 11, 6, 2, S); p.rect(9, 11, 2, 2, SD); p.rect(5, 11, 1, 2, SL);
  p.rect(3, 13, 10, 2, S); p.rect(3, 13, 10, 1, SL); p.rect(3, 14, 10, 1, SD); p.rect(6, 9, 4, 1, SDD);
  if (f) { gem(p, 8, 4, '#4fd8b0'); p.px(3, 3, CYL); p.px(13, 5, CYL); p.px(12, 1, '#4fd8b0'); p.px(4, 7, '#4fd8b0'); }
});

// ---------------------------------------------------------------- doors
function doorFrame(p: Pix, c: string): void {
  // open doorway: only the jamb corners remain so the passage reads as clear
  for (const x of [0, 14]) { p.rect(x, 0, 2, 3, c); p.rect(x, 0, 2, 1, lighten(c, 0.3)); p.rect(x, 13, 2, 3, darken(c, 0.3)); }
}
def('door:key', 2, (p, f) => {
  if (f) return doorFrame(p, WD);
  p.rect(0, 0, 16, 16, WD); p.rect(0, 0, 16, 1, WL); p.rect(0, 15, 16, 1, '#4f3622');
  for (let x = 1; x < 15; x += 5) { p.rect(x, 1, 4, 14, W); p.rect(x, 1, 1, 14, WL); p.rect(x + 3, 1, 1, 14, WD); }
  p.rect(0, 3, 16, 2, IRON); p.rect(0, 3, 16, 1, IRONL); p.rect(0, 11, 16, 2, IRON); p.rect(0, 11, 16, 1, IRONL);
  p.rect(6, 6, 4, 5, GOLD); p.rect(6, 6, 4, 1, GOLDL); p.rect(6, 10, 4, 1, GOLDD); p.rect(7, 7, 2, 2, K); p.px(8, 9, K);
}, 16, 16, false);
def('door:boss', 2, (p, f) => {
  if (f) return doorFrame(p, '#74538e');
  p.rect(0, 0, 16, 16, '#3a2848'); p.rect(1, 1, 14, 14, '#5a4070'); p.rect(1, 1, 14, 1, '#8f6fae'); p.rect(7, 1, 2, 14, '#33233f');
  p.rect(0, 0, 16, 1, GOLD); p.rect(0, 15, 16, 1, GOLDD); p.rect(0, 0, 1, 16, GOLD); p.rect(15, 0, 1, 16, GOLDD);
  for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]] as const) p.px(x, y, GOLDL);
  p.poly([3, 4, 6, 4, 6, 6, 3, 6], '#c4493e'); p.poly([10, 4, 13, 4, 13, 6, 10, 6], '#c4493e'); p.px(4, 5, K); p.px(11, 5, K);
  p.rect(5, 7, 6, 6, GOLD); p.rect(5, 7, 6, 1, GOLDL); p.rect(5, 12, 6, 1, GOLDD); p.rect(6, 5, 1, 2, GOLD); p.rect(9, 5, 1, 2, GOLD); p.rect(6, 4, 4, 1, GOLD);
  p.rect(7, 8, 2, 2, K); p.rect(7, 10, 2, 2, K); p.px(7, 11, GOLD);
}, 16, 16, false);
def('door:shutter', 2, (p, f) => {
  if (f) { for (let x = 1; x < 16; x += 3) { p.rect(x, 0, 2, 2, IRON); p.px(x, 1, IROND); } return; }
  p.rect(0, 0, 16, 2, IRON); p.rect(0, 0, 16, 1, IRONL); p.rect(0, 14, 16, 2, IROND); p.rect(0, 7, 16, 2, IRON); p.rect(0, 7, 16, 1, IRONL);
  for (let x = 1; x < 16; x += 3) { p.rect(x, 1, 2, 14, IRON); p.rect(x, 1, 1, 14, IRONL); p.px(x, 15, IROND); p.px(x + 1, 14, IROND); }
}, 16, 16, false);
def('door:cond', 2, (p, f) => {
  if (f) return doorFrame(p, '#56698a');
  p.rect(0, 0, 16, 16, '#56698a'); p.rect(0, 0, 16, 1, '#a6c8db'); p.rect(0, 0, 1, 16, '#8fa3b8'); p.rect(15, 0, 1, 16, '#394f70'); p.rect(0, 14, 16, 2, '#394f70');
  p.speckle('#4d5f80', 0.1, 100, true);
  p.ell(8, 7.5, 4.6, 4.6, CYD); p.ell(8, 7.5, 3.4, 3.4, '#56698a'); p.rect(7, 3, 2, 9, CY); p.rect(5, 7, 6, 1, CY); p.px(8, 7, CYL); p.px(7, 4, CYL);
  p.px(2, 2, CY); p.px(13, 2, CY); p.px(2, 12, CYD); p.px(13, 12, CYD);
}, 16, 16, false);

// ---------------------------------------------------------------- switches, blocks, torch
def('switch', 2, (p, f) => {
  const c = f ? '#f1a64e' : '#4a8db5';
  p.rect(3, 11, 10, 3, S); p.rect(3, 11, 10, 1, SL); p.rect(3, 13, 10, 1, SD); p.rect(5, 10, 6, 1, SD);
  gem(p, 8, 6, c); p.px(8, 2, lighten(c, 0.5));
  if (f) { p.px(3, 4, '#f9d77a'); p.px(13, 6, '#f9d77a'); p.px(12, 2, '#f1a64e'); }
});
def('plate', 2, (p, f) => {
  if (f) { p.rect(2, 3, 12, 11, SD); p.rect(3, 4, 10, 9, '#8a867c'); p.rect(2, 3, 12, 1, SDD); p.rect(2, 3, 1, 11, SDD); p.rect(6, 7, 4, 3, SD); p.px(7, 8, '#f1a64e'); p.px(8, 8, '#f1a64e'); }
  else { p.rect(2, 2, 12, 10, SL); p.rect(3, 3, 10, 8, S); p.rect(2, 2, 12, 1, '#e6dcc4'); p.rect(2, 12, 12, 2, SD); p.rect(2, 13, 12, 1, SDD); p.rect(6, 5, 4, 4, SD); p.rect(7, 6, 2, 2, '#4a8db5'); }
}, 16, 16, false);
function block(p: Pix, base: string, rune?: string): void {
  const l = lighten(base, 0.3), d = darken(base, 0.3), dd = darken(base, 0.55);
  p.rect(1, 1, 14, 9, l); p.rect(2, 2, 12, 7, base); p.rect(1, 1, 14, 1, lighten(l, 0.3)); p.rect(1, 10, 14, 5, d); p.rect(1, 10, 14, 1, dd); p.rect(1, 14, 14, 1, dd);
  p.speckle(d, 0.06, 101, true);
  p.rect(3, 3, 10, 1, d); p.rect(3, 7, 10, 1, l); p.rect(3, 3, 1, 5, d); p.rect(12, 3, 1, 5, l);
  if (rune) { p.rect(7, 4, 2, 3, rune); p.px(6, 5, rune); p.px(9, 5, rune); p.px(7, 4, lighten(rune, 0.5)); p.rect(4, 12, 2, 1, rune); p.rect(10, 12, 2, 1, rune); }
  else { p.px(5, 12, l); p.px(10, 12, l); }
}
def('block', 1, (p) => block(p, '#99958b'));
def('block_heavy', 1, (p) => block(p, '#4d4760', CY));
function flame(p: Pix, cx: number, by: number, f: number, s = 1): void {
  const t = f % 2 ? 1 : -1;
  p.poly([cx - 3 * s, by, cx - 2.5 * s, by - 3 * s, cx + t, by - 7 * s, cx + 2.5 * s, by - 3 * s, cx + 3 * s, by], '#c4493e');
  p.poly([cx - 2 * s, by, cx - 1.5 * s, by - 2.5 * s, cx + t * 0.5, by - 5 * s, cx + 1.5 * s, by - 2 * s, cx + 2 * s, by], '#f1a64e');
  p.poly([cx - 1, by, cx, by - 2.5 * s, cx + 1, by], '#f9d77a');
  p.px(cx - t * 2, by - 6 * s, '#f1a64e');
}
def('torch', 3, (p, f) => {
  p.rect(7, 9, 2, 5, IRON); p.rect(7, 9, 1, 5, IRONL); p.rect(5, 14, 6, 1, IROND); p.rect(6, 13, 4, 1, IRON);
  p.rect(4, 7, 8, 2, IRON); p.rect(4, 7, 8, 1, IRONL); p.rect(5, 9, 6, 1, IROND);
  if (f) flame(p, 8, 7, f); else { p.rect(5, 6, 6, 1, '#3a3440'); p.px(7, 5, '#5e5866'); }
});

// ---------------------------------------------------------------- obstacles
def('obstacle:roots', 1, (p) => {
  const r = '#6b4a2f', rl = '#9a7350', rd = '#3f2b1c';
  for (const [x0, y0, x1, y1, x2, y2] of [[1, 15, 4, 6, 8, 1], [5, 15, 9, 9, 13, 2], [10, 15, 12, 10, 15, 7], [14, 15, 6, 11, 1, 4], [8, 15, 7, 12, 3, 12]] as const) {
    p.line(x0, y0, x1, y1, r); p.line(x1, y1, x2, y2, r); p.line(x0 + 1, y0, x1 + 1, y1, rd); p.line(x1 + 1, y1, x2 + 1, y2, rd); p.line(x0, y0 - 1, x1, y1 - 1, rl);
  }
  for (const [x, y] of [[4, 5], [12, 4], [8, 9], [2, 10]] as const) { p.px(x, y, '#5f9a4e'); p.px(x + 1, y - 1, '#a7bd72'); }
  p.px(9, 2, '#74538e'); p.px(14, 8, '#74538e');
});
def('obstacle:ice', 1, (p) => {
  p.poly([3, 1, 12, 0, 15, 4, 15, 15, 1, 15, 1, 5], ICE); p.poly([3, 1, 12, 0, 13, 4, 2, 5], ICEL); p.poly([13, 4, 15, 4, 15, 15, 12, 15], ICED);
  p.line(2, 5, 13, 4, '#ffffff'); p.line(4, 7, 7, 12, '#ffffff'); p.line(5, 7, 8, 12, ICEL); p.line(10, 6, 11, 10, ICEL); p.rect(1, 14, 14, 1, ICED);
  p.px(4, 2, '#ffffff'); p.px(9, 13, ICED);
});
def('obstacle:fog', 1, (p) => {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const v = Math.sin(x * 0.8 + y * 0.3) + Math.cos(y * 0.9 - x * 0.2) + hash(x, y, 102) * 0.8;
    const edge = Math.min(x, y, 15 - x, 15 - y);
    if (v > 0.9 && edge > 0) p.px(x, y, '#e8ecf0'); else if (v > 0.1 && (x + y) % 2 === 0) p.px(x, y, '#b8c4d0'); else if (v > -0.6 && x % 2 === 0 && y % 2 === 0) p.px(x, y, '#8fa0b4');
  }
}, 16, 16, false);
def('obstacle:rubble', 1, (p) => {
  for (const [x, y, rx, ry, c] of [[5, 11, 4, 3.4, S], [11, 11.5, 3.6, 3, '#8a867c'], [8, 7, 3.6, 3, SL], [3.5, 6.5, 2, 1.8, '#8a867c'], [12.5, 6, 1.8, 1.6, S]] as const)
    p.ball(x, y, rx, ry, c, darken(c, 0.35), lighten(c, 0.3));
  p.px(7, 13, SDD); p.px(9, 10, SDD); p.px(2, 13, SD);
});
def('obstacle:web', 1, (p) => {
  const w = '#e8ecf0', d = '#a8b4c0';
  for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15], [8, 0], [8, 15], [0, 8], [15, 8]] as const) p.line(8, 8, x, y, w);
  for (const r of [3, 6]) { const pts: [number, number][] = [[8, 8 - r], [8 + r, 8 - r + 1], [8 + r, 8], [8 + r - 1, 8 + r], [8, 8 + r], [8 - r, 8 + r - 1], [8 - r, 8], [8 - r + 1, 8 - r]]; for (let i = 0; i < 8; i++) p.line(pts[i]![0], pts[i]![1], pts[(i + 1) % 8]![0], pts[(i + 1) % 8]![1], d); }
  p.px(8, 8, '#ffffff');
}, 16, 16, false);
def('obstacle:barrier', 1, (p) => {
  const a = '#74538e', l = '#b07fd0', d = '#443052';
  for (const [x, top, w] of [[0, 3, 4], [3, 0, 5], [8, 2, 4], [11, 5, 5]] as const) {
    p.poly([x, top + 3, x + w / 2, top, x + w, top + 3, x + w, 15, x, 15], a);
    p.poly([x, top + 3, x + w / 2, top, x + w / 2, 15, x, 15], l); p.rect(x + w - 1, top + 3, 1, 12, d);
    p.line(x + 1, top + 4, x + 1, 13, '#e3c8f4');
  }
  p.px(5, 2, CYL); p.px(13, 8, CY); p.px(2, 9, CY); p.px(9, 11, CYL); p.rect(0, 15, 16, 1, d);
});

// ---------------------------------------------------------------- machinery
def('turbine', 3, (p, f) => {
  p.ell(8, 8, 7, 7, IRON); p.ell(8, 8, 6, 6, IROND); p.ell(8, 8, 5.4, 5.4, '#26242e');
  const bl = '#b8862f', bll = '#f1d69b';
  if (f % 2 === 0) { p.poly([7, 2, 10, 3, 9, 8, 7, 8], bl); p.poly([14, 7, 13, 10, 8, 9, 8, 7], bl); p.poly([9, 14, 6, 13, 7, 8, 9, 8], bl); p.poly([2, 9, 3, 6, 8, 7, 8, 9], bl); p.line(7, 3, 7, 7, bll); p.line(13, 7, 9, 7, bll); }
  else { p.poly([11, 2, 13, 5, 9, 8, 7, 7], bl); p.poly([14, 11, 11, 13, 8, 9, 9, 7], bl); p.poly([5, 14, 3, 11, 7, 8, 9, 9], bl); p.poly([2, 5, 5, 3, 8, 7, 7, 9], bl); p.line(11, 3, 8, 7, bll); p.line(13, 11, 9, 8, bll); }
  if (f === 2) { p.px(3, 3, CYL); p.px(12, 12, CYL); p.px(12, 3, IRONL); p.px(3, 12, IRONL); }
  p.ell(8, 8, 1.6, 1.6, IRONL); p.px(8, 8, IROND);
});
def('conduit', 3, (p, f) => {
  const g = f === 0 ? '#2f4f5a' : f === 1 ? CY : CYL;
  p.rect(2, 3, 12, 11, IRON); p.rect(2, 3, 12, 1, IRONL); p.rect(2, 13, 12, 1, IROND); p.rect(12, 4, 2, 9, '#45434f');
  p.rect(0, 7, 2, 3, '#b8862f'); p.rect(14, 7, 2, 3, '#7a5522'); p.rect(7, 1, 3, 2, '#b8862f'); p.px(7, 1, '#f1d69b');
  p.rect(5, 5, 6, 7, K); gem(p, 8, 8, f === 0 ? '#2f4f5a' : CYD); if (f) { p.rect(7, 6, 2, 5, g); p.px(8, 8, '#ffffff'); }
  for (const [x, y] of [[3, 4], [12, 4], [3, 12], [12, 12]] as const) p.px(x, y, f ? g : IRONL);
  if (f === 2) { p.px(4, 8, CY); p.px(11, 7, CY); p.px(8, 0, CYL); }
});
function frost(p: Pix): void {
  p.map((x, y, c) => (c === K ? undefined : hash(x, y, 103) < 0.07 ? '#ffffff' : mix(c, (x + y) % 7 < 2 ? ICEL : ICE, 0.72)));
  p.line(3, 12, 6, 9, '#ffffff'); p.px(11, 4, '#ffffff');
}
def('mech:jet', 4, (p, f) => {
  p.rect(1, 1, 14, 14, IRON); p.rect(1, 1, 14, 1, IRONL); p.rect(1, 14, 14, 1, IROND); p.rect(1, 1, 1, 14, IRONL); p.rect(14, 1, 1, 14, IROND);
  p.ell(8, 8, 5, 5, IROND); p.ell(8, 8, 4, 4, '#17141b');
  for (const [x, y] of [[2, 2], [13, 2], [2, 13], [13, 13]] as const) p.px(x, y, '#b8862f');
  if (f === 1 || f === 2) {
    p.ell(8, 8, 4.4, 4.4, '#c4493e'); p.ell(8, 8, 3.2 - (f - 1) * 0.6, 3.2 - (f - 1) * 0.6, '#f1a64e'); p.ell(8, 8, 1.6, 1.6, '#f9d77a');
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + f * 0.5; p.px(8 + Math.cos(a) * 5.4, 8 + Math.sin(a) * 5.4, '#f1a64e'); }
  } else { p.rect(6, 7, 5, 1, IRON); p.rect(7, 5, 1, 6, IRON); p.rect(9, 5, 1, 6, IRON); }
  if (f === 3) frost(p);
}, 16, 16, false);
def('mech:blade', 4, (p, f) => {
  const n = 8, a0 = f === 2 ? Math.PI / 8 : 0;
  const pts: number[] = [];
  for (let i = 0; i < n * 2; i++) { const a = a0 + (i * Math.PI) / n, r = i % 2 ? 5 : 7.4; pts.push(8 + Math.cos(a) * r, 8 + Math.sin(a) * r); }
  p.poly(pts, IRONL); p.ell(8, 8, 5.2, 5.2, IRON); p.ell(8, 8, 4, 4, '#8e8c9a'); p.ell(8, 8, 2, 2, IROND); p.px(8, 8, GOLD); p.px(7, 7, GOLD);
  p.line(5, 5, 6, 4, '#ffffff'); p.px(4, 6, '#ffffff');
  if (f === 1 || f === 2) { p.px(f === 1 ? 11 : 10, f === 1 ? 5 : 11, '#ffffff'); p.px(f === 1 ? 5 : 11, f === 1 ? 10 : 5, IRONL); }
  if (f === 3) frost(p);
});
def('mech:crusher', 4, (p, f) => {
  const dy = f === 2 ? 1 : 0;
  p.rect(1, 1 + dy, 14, 11, IRON); p.rect(1, 1 + dy, 14, 1, IRONL); p.rect(1, 1 + dy, 1, 11, IRONL); p.rect(13, 2 + dy, 2, 10, '#45434f'); p.rect(1, 11 + dy, 14, 1, IROND);
  p.rect(3, 3 + dy, 10, 6, IROND); p.rect(4, 4 + dy, 8, 4, '#26242e');
  const eye = f === 0 ? IRON : f === 3 ? ICEL : '#e05050';
  p.rect(5, 5 + dy, 2, 2, eye); p.rect(9, 5 + dy, 2, 2, eye); if (f === 1 || f === 2) { p.px(5, 5 + dy, '#ffb0a0'); p.px(9, 5 + dy, '#ffb0a0'); }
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
    p.rect(0, y + 1, 1, 1, '#e6d5a1'); p.rect(15, y + 1, 1, 1, WD); p.px(5 + i * 2, y + 1, WD);
  }
  for (const x of [3, 12]) { p.rect(x, 2, 1, 12, '#e6d5a1'); p.rect(x + 1, 2, 1, 12, '#b9a570'); }
});
def('waystone', 2, (p, f) => {
  const g = f ? '#7be08a' : '#5e5c5a', gl = f ? '#d8ffd0' : SD;
  p.poly([5, 1, 11, 1, 13, 4, 13, 14, 3, 14, 3, 4], f ? '#a3a89a' : S); p.poly([5, 1, 8, 1, 8, 14, 3, 14, 3, 4], f ? '#b8beae' : '#a8a499'); p.rect(12, 4, 1, 10, SD);
  p.rect(2, 14, 12, 1, SD); p.rect(5, 1, 6, 1, SL);
  p.ell(8, 7, 3.6, 3.6, g); p.ell(8, 7, 2.3, 2.3, f ? '#3d6a4c' : S); p.px(8, 7, gl); p.px(8, 6, g); p.px(8, 8, g);
  p.rect(7, 11, 2, 1, g); p.px(5, 12, g); p.px(10, 12, g);
  if (f) { p.px(2, 3, '#7be08a'); p.px(14, 6, '#d8ffd0'); p.px(1, 9, '#d8ffd0'); p.px(13, 1, '#7be08a'); p.px(8, 4, gl); }
  else { p.px(4, 13, '#6f9f52'); p.px(5, 13, '#6f9f52'); p.px(11, 3, SD); }
});
def('fishing', 2, (p, f) => {
  const ring = (rx: number, ry: number, c: string): void => {
    for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; if (f && a % 5 === 0) continue; p.px(8 + Math.cos(t) * rx, 8.5 + Math.sin(t) * ry, c); }
  };
  if (f) { ring(6.5, 4, '#abdcd8'); ring(3, 1.8, '#e3f6f0'); p.px(8, 8, '#ffffff'); }
  else { ring(4.6, 2.8, '#e3f6f0'); ring(1.6, 0.9, '#ffffff'); p.px(3, 5, '#abdcd8'); p.px(12, 12, '#abdcd8'); }
}, 16, 16, false);
def('rest', 2, (p, f) => {
  for (const [x, y] of [[2, 11], [4, 13], [8, 14], [12, 13], [13, 11]] as const) { p.rect(x, y, 2, 2, S); p.px(x, y, SL); p.px(x + 1, y + 1, SDD); }
  p.line(4, 12, 11, 9, WDD); p.line(4, 11, 11, 8, W); p.line(12, 12, 5, 9, WDD); p.line(12, 11, 5, 8, WD);
  flame(p, 8, 10, f + 1, 1.15);
  p.px(f ? 5 : 11, f ? 3 : 2, '#f9d77a'); p.px(f ? 10 : 6, 5, '#f1a64e');
});

// ---------------------------------------------------------------- icons (16x16)
function icon(id: string, pal: Pal, rows: string[], frames = 1, after?: Paint): void {
  def(id, frames, (p, f) => { p.stamp(rows, pal, Math.floor((16 - rows[0]!.length) / 2), Math.floor((16 - rows.length) / 2)); after?.(p, f); });
}
const GP: Pal = { g: GOLD, l: GOLDL, d: GOLDD, k: K, r: '#c4493e', R: '#f1a6b4', w: '#ffffff', c: CY, C: CYD, i: IRON, I: IRONL, p: '#f4efd0', P: '#c9bca1', b: '#4a8db5', B: '#abdcd8', v: '#74538e', V: '#b07fd0', o: '#f1a64e', y: '#f9d77a', n: WD, N: WL, e: '#4fd8b0', E: '#b8f4e0', s: S, S: SL, x: '#e04fb0' };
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
  '...lggg...',
  '.lggggggd.',
  '.gg.g.g.d.',
  'lgg.....gd',
  'lggl...ggd',
  'lggglggggd',
  '.ggdddddd.',
  '.dggggggd.',
  '...dddd...',
]);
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
icon('icon:heal', GP, [
  '.RR..rr.',
  'RwRrrrrr',
  'RRrrrrrr',
  'rrrrrrrr',
  '.rrrrrr.',
  '..rrrr..',
  '...rr...',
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
icon('icon:item', GP, [
  '..nNn..',
  '..InI..',
  '..I.I..',
  '.I...I.',
  'I.w...I',
  'IrRrrrI',
  'IrRrrrI',
  'Irrrrri',
  '.Irrri.',
  '..iii..',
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
  '....V.......',
  '...VVV..V...',
  '....V..VVV..',
  '....V...V...',
  '..SSSSSS....',
  '.SSSSSSs....',
  '.ssssssss.V.',
  '.ssssssss...',
  '.ssssssss...',
  '............',
  '..v.vv.v....',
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
  '.........w..',
  '........cwc.',
  '.......wwwww',
  '..c.c...cwc.',
  '.c.......w..',
  '....c.c.....',
  '.CC.........',
  'CccC.c......',
  'CccC........',
  '.CC.........',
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
const HEART = ['.kk.kk..', 'kRrkrrk.', 'krrrrrk.', 'krrrrrk.', '.krrrk..', '..krk...', '...k....', '........'];
def('heart', 3, (p, f) => {
  p.stamp(HEART, { k: K, r: f === 2 ? '#4a4050' : '#d8433f', R: f === 2 ? '#5e5468' : '#ffb0a0' });
  if (f === 1) p.map((x, _y, c) => (x >= 4 && c !== K ? (c === '#ffb0a0' ? '#5e5468' : '#4a4050') : undefined));
}, 8, 8, false);
def('crown', 1, (p) => p.stamp(['.kkkkk..', 'klgggdk.', 'kgldggk.', 'kgldggk.', 'kgldggk.', 'kdgggdk.', '.kkkkk..', '........'], { k: K, g: GOLD, l: GOLDL, d: GOLDD }), 8, 8, false);
def('keyicon', 1, (p) => p.stamp(['.kkk....', 'klggk...', 'kg.gk...', 'klggkkk.', '.kkgggdk', '..kkgkgk', '....kkkk', '........'], { k: K, g: GOLD, l: GOLDL, d: GOLDD }), 8, 8, false);

// ---------------------------------------------------------------- shots (8x8, 2 frames)
function shot(id: string, core: string, mid: string, rim: string, style: 'orb' | 'star' | 'flame' | 'rock' | 'puff'): void {
  def(id, 2, (p, f) => {
    if (style === 'star') {
      if (f) { p.line(1, 1, 6, 6, rim); p.line(6, 1, 1, 6, rim); p.rect(3, 2, 2, 4, mid); p.rect(2, 3, 4, 2, mid); }
      else { p.rect(3, 0, 2, 8, rim); p.rect(0, 3, 8, 2, rim); p.rect(2, 2, 4, 4, mid); }
      p.rect(3, 3, 2, 2, core);
    } else if (style === 'flame') {
      p.ell(4, 4.5, 3, 3, rim); p.ell(4, 5, 2, 2, mid); p.px(f ? 5 : 2, 1, rim); p.px(f ? 2 : 5, 0, mid); p.px(f ? 4 : 3, 1, rim); p.rect(3, 4, 2, 2, core);
    } else if (style === 'rock') {
      p.ell(4, 4, 3, 3, mid); p.rect(f ? 4 : 2, f ? 2 : 4, 2, 2, core); p.rect(f ? 2 : 4, f ? 5 : 5, 2, 1, rim); p.px(f ? 5 : 2, f ? 5 : 2, rim);
    } else if (style === 'puff') {
      p.ell(4, 4, 2.6, 2.6, mid); p.px(f ? 1 : 0, f ? 1 : 4, rim); p.px(f ? 6 : 7, f ? 6 : 3, rim); p.px(f ? 6 : 4, f ? 1 : 0, rim); p.px(f ? 1 : 3, f ? 6 : 7, rim); p.rect(3, 3, 2, 2, core); p.px(5, 5, rim);
    } else {
      p.ell(4, 4, 3 + f * 0.5, 3 + f * 0.5, rim); p.ell(4, 4, 2.2, 2.2, mid); p.rect(f ? 3 : 2, f ? 2 : 3, 2, 2, core);
    }
    if (style === 'rock' || style === 'puff') p.outline();
  }, 8, 8, false);
}
shot('shot:bolt', '#ffffff', CYL, CY, 'star');
shot('shot:orb', '#ffe0e8', '#e0668a', '#8f2f55', 'orb');
shot('shot:frost', '#ffffff', ICEL, '#75a0cd', 'star');
shot('shot:spore', '#e6f4a0', '#8cc070', '#4a8a55', 'puff');
shot('shot:fire', '#fff0b0', '#f1a64e', '#c4493e', 'flame');
shot('shot:rock', SL, S, '#5e5c5a', 'rock');
shot('shot:void', CY, '#2a1d38', '#74538e', 'orb');

// ---------------------------------------------------------------- wand slash arcs
for (const [dir, rot] of [['right', 0], ['down', 1], ['left', 2], ['up', 3]] as const) {
  def(`slash:${dir}`, 2, (p, f) => {
    // crescent = disc minus a disc shifted backwards; frame 1 is the thin fading trail
    const back = f ? 1.3 : 2.8;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      let dx = x + 0.5 - 8, dy = y + 0.5 - 8;
      for (let i = 0; i < rot; i++) [dx, dy] = [dy, -dx];
      const r = Math.sqrt(dx * dx + dy * dy), r2 = Math.sqrt((dx + back) * (dx + back) + dy * dy);
      if (r > 7.6 || r2 < 7.6 || dx < -1) continue;
      if (f && (x + y) % 2 === 0 && r < 7) continue;
      p.px(x, y, r > 6.6 ? '#ffffff' : r > 5.6 ? CYL : CY);
    }
  }, 16, 16, false);
}

// ---------------------------------------------------------------- title emblem (128x32)
def('title_logo', 1, (p) => {
  const cx = 64, cy = 14;
  // distant silhouettes: pines on the left, peaks on the right
  for (let i = 0; i < 6; i++) { const x = 10 + i * 6 + Math.floor(hash(i, 0, 110) * 3), h = 7 + Math.floor(hash(i, 1, 110) * 7); p.poly([x, 25 - h, x + 4, 25, x - 4, 25], i % 2 ? '#203e35' : '#37694a'); p.line(x - 1, 25 - h + 2, x - 3, 24, '#5f9a4e'); }
  for (const [x, h, c] of [[92, 13, '#56698a'], [104, 17, '#394f70'], [116, 10, '#56698a']] as const) { p.poly([x, 25 - h, x + 11, 25, x - 11, 25], c); p.poly([x, 25 - h, x + 3, 25 - h + 4, x - 1, 25 - h + 3, x - 3, 25 - h + 5], '#e0eef0'); }
  // water
  for (let y = 25; y < 32; y++) for (let x = 4; x < 124; x++) {
    const edge = Math.min(x - 4, 123 - x) + (31 - y) * 2;
    if (edge < 12 && hash(x, y, 111) > edge / 12) continue;
    p.px(x, y, (x + y * 3 + Math.floor(hash(x >> 2, y, 112) * 3)) % 9 < 3 ? '#75b8cd' : y === 25 ? '#abdcd8' : '#3f7ea8');
  }
  // gateway ring
  for (let y = 0; y < 30; y++) for (let x = cx - 16; x < cx + 16; x++) {
    const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) * 1.05, r = Math.sqrt(dx * dx + dy * dy);
    if (r < 9.5) {
      const sw = Math.sin(Math.atan2(dy, dx) * 2 + r * 0.7);
      p.px(x, y, r > 8.4 ? '#1f1528' : sw > 0.55 ? '#65b7bc' : sw > -0.2 ? '#443052' : '#33233f');
    } else if (r < 13.5) {
      const seg = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 12);
      const edge = (((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 12) % 1 < 0.12;
      p.px(x, y, edge ? '#41434a' : r > 12.5 ? (dy < 0 ? '#e6dcc4' : '#5e5c5a') : r < 10.4 ? '#7f7b72' : seg % 2 ? '#99958b' : '#a8a499');
    }
  }
  for (const [x, y, c] of [[cx - 3, cy - 4, '#ffffff'], [cx + 4, cy + 2, '#e3f6f0'], [cx - 5, cy + 3, '#c08fe0'], [cx + 1, cy - 1, '#ffffff'], [cx + 2, cy + 6, '#65e0e8']] as const) p.px(x, y, c);
  for (let i = 0; i < 12; i += 3) { const a = (i / 12) * Math.PI * 2 + 0.26; p.px(cx + Math.cos(a) * 11.5, cy + Math.sin(a) * 11.5 / 1.05, '#65e0e8'); }
  // ring reflection
  for (let x = cx - 12; x < cx + 12; x++) for (let y = 28; y < 32; y++) if ((x + y) % 2 === 0 && Math.abs(x - cx) < 12 - (y - 28) * 2) p.px(x, y, y === 28 ? '#c9bca1' : '#74538e');
  // wand crossing the ring
  p.line(cx - 22, 29, cx - 9, 16, '#6b4a2f'); p.line(cx - 21, 29, cx - 8, 16, '#b58a5a'); p.line(cx - 20, 29, cx - 8, 17, '#4f3622');
  p.rect(cx - 9, 14, 3, 3, '#e0c070'); p.px(cx - 9, 14, '#f8e6a0');
  for (const [dx, dy] of [[0, -3], [0, 3], [-3, 0], [3, 0], [0, -2], [0, 2], [-2, 0], [2, 0], [0, 0], [-1, -1], [1, 1], [1, -1], [-1, 1], [0, -4], [4, 0]] as const) p.px(cx - 6 + dx, 12 + dy, Math.abs(dx) + Math.abs(dy) > 2 ? '#65e0e8' : '#ffffff');
  // stars
  for (let i = 0; i < 16; i++) { const x = 6 + Math.floor(hash(i, 2, 113) * 116), y = 1 + Math.floor(hash(i, 3, 113) * 9); if (Math.abs(x - cx) > 17 && !p.get(x, y)) p.px(x, y, i % 3 ? '#e0eef0' : '#65b7bc'); }
}, 128, 32, false);

export const OBJECT_IDS = Object.keys(OBJECTS);
