// The spell language: everything a spell works on, and nothing else.
//
// Each spell owns ONE motif, ONE colour and ONE kind of movement. The motif is a
// shape, so it survives without colour:
//   flame        dry straw thorns, charred tips, a rising ember      orange
//   frost        racing or boiling water, white foam, fat steam      water blue
//   telekinesis  hovers above its own shadow, pebbles circle it      violet
//   gale         pinwheel, slack cloth, curls                        pale green
//   lightning    ringed copper coil, zigzag spark, a wire            yellow
//   revelation   dotted outline with four-point sparkles             pink-white
//   blink        a pair of diamonds, one answering the other         cyan
//   echo         two of the same figure, one full, one an outline    night blue / candle ivory
// Things no spell works on must not use any of them.
// (What Echo works on is painted in echoart.ts.)
// How the frames play: spellanim.ts.

import { ENEMIES } from '../../game/data';
import { groundShadow, paintEnemy, rim } from './creatures';
import { ECHO_INK, bellEmblem, twoOfHim } from './echoart';
import { K, Pix, type SpriteDef, darken, hash, lighten, mix } from './draw';
import { growth } from './growth';

export const SPELL_INK = {
  flame: ['#b8401f', '#f1863a', '#ffd070'],
  frost: ['#5d9cc8', '#a9dcef', '#ffffff'],
  telekinesis: ['#5a3a9a', '#a06be8', '#e0c8ff'],
  gale: ['#5fae86', '#a9e6bc', '#efffee'],
  lightning: ['#b8862f', '#f6d72f', '#fffbd0'],
  revelation: ['#d06aa4', '#ffb8d8', '#ffffff'],
  blink: ['#1f8fa8', '#4fe0f0', '#e0ffff'],
  echo: ECHO_INK,
} as const;
type SpellId = keyof typeof SPELL_INK;
/** The two colours of ground that belongs to one world only. */
const TORN = ['#d0389a', '#1fb0a0'] as const;

const IRON = '#5e5c6a', IROND = '#33313b', IRONL = '#a8a6b4';
const COP = '#c4743a', COPD = '#7a4322', COPL = '#f0b078';
const S = '#99958b', SD = '#7f7b72', SDD = '#41434a', SL = '#c9bca1', SLL = '#e6dcc4';
const SH = 'rgba(21,15,31,0.42)', SH2 = 'rgba(21,15,31,0.26)';
const STRAW = '#d8b25c', STRAWD = '#9a7234', STRAWL = '#f4e2a0', CHAR = '#2c2024';
type Paint = (p: Pix, f: number) => void;

// ---------------------------------------------------------------- motifs
/** A zigzag spark with a dark edge, so it reads on any floor. */
function zig(p: Pix, pts: readonly (readonly [number, number])[], hot = true): void {
  const [d, m, l] = SPELL_INK.lightning;
  const cells: [number, number][] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i]!, [x1, y1] = pts[i + 1]!;
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let k = 0; k <= n; k++) cells.push([Math.round(x0 + ((x1 - x0) * k) / n), Math.round(y0 + ((y1 - y0) * k) / n)]);
  }
  for (const [x, y] of cells) for (const [i, j] of [[1, 0], [0, 1]] as const) if (!cells.some(([a, b]) => a === x + i && b === y + j)) p.px(x + i, y + j, hot ? d : COPD);
  for (const [x, y] of cells) p.px(x, y, hot ? l : m);
}
/** A four-point sparkle: the mark of a thing that is not quite there. */
function sparkle(p: Pix, x: number, y: number, r: number): void {
  const [d, m, l] = SPELL_INK.revelation;
  for (let i = 1; i <= r; i++) for (const [dx, dy] of [[i, 0], [-i, 0], [0, i], [0, -i]] as const) p.px(x + dx, y + dy, i === r ? d : m);
  p.px(x, y, l);
}
/** Dotted rectangle outline; `phase` makes the dots walk. */
function dotted(p: Pix, x: number, y: number, w: number, h: number, phase: number, c: string, c2: string): void {
  let n = phase;
  const dot = (a: number, b: number): void => { const k = ((n++ % 3) + 3) % 3; if (k !== 2) p.px(a, b, k ? c : c2); };
  for (let i = 0; i < w; i++) dot(x + i, y);
  for (let j = 1; j < h; j++) dot(x + w - 1, y + j);
  for (let i = w - 2; i >= 0; i--) dot(x + i, y + h - 1);
  for (let j = h - 2; j > 0; j--) dot(x, y + j);
}
/** An open eye, 9 wide: what is hidden gets seen. `shut` = the lid down. */
function eye(p: Pix, cx: number, cy: number, shut = false): void {
  const [d, m, l] = SPELL_INK.revelation;
  if (shut) { p.rect(cx - 4, cy, 9, 1, d); p.rect(cx - 2, cy + 1, 5, 1, m); return; }
  p.rect(cx - 2, cy - 2, 5, 5, l); p.rect(cx - 4, cy, 9, 1, l); p.rect(cx - 3, cy - 1, 7, 3, l);
  p.rect(cx - 2, cy - 3, 5, 1, m); p.px(cx - 3, cy - 2, m); p.px(cx + 3, cy - 2, m); p.px(cx - 4, cy - 1, m); p.px(cx + 4, cy - 1, m);
  p.rect(cx - 1, cy - 1, 3, 3, d); p.px(cx, cy, '#3a1830'); p.px(cx - 1, cy - 1, l);
}
/** A diamond, hollow or full. */
function diamond(p: Pix, cx: number, cy: number, r: number, full: number): void {
  const [d, m, l] = SPELL_INK.blink;
  for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
    const k = Math.abs(x) + Math.abs(y);
    if (k === r + 1) { if (p.get(cx + x, cy + y) == null) p.px(cx + x, cy + y, 'rgba(12,40,52,0.7)'); }
    else if (k === r) p.px(cx + x, cy + y, full > 0 ? l : d);
    else if (k < r) { if (full >= 2) p.px(cx + x, cy + y, k <= 1 ? l : m); else if (full === 1 && k === 0) p.px(cx + x, cy + y, m); }
  }
}
/** Pebbles going round (cx,cy) on a flat ellipse: `back` draws the far half only. */
function pebbles(p: Pix, cx: number, cy: number, rx: number, ry: number, f: number, back: boolean, n = 4, frames = 4): void {
  const [d, m, l] = SPELL_INK.telekinesis;
  for (let i = 0; i < n; i++) {
    const a = ((i + f / frames) / n) * Math.PI * 2 + 0.4;
    if (Math.sin(a) < 0 !== back) continue;
    const x = Math.round(cx + Math.cos(a) * rx - 0.5), y = Math.round(cy + Math.sin(a) * ry);
    p.rect(x, y, 2, 2, m); p.px(x, y, l); p.px(x + 1, y + 1, d);
    if (!back) for (const [i2, j2] of [[-1, 0], [2, 0], [0, -1], [0, 2], [1, -1], [1, 2], [-1, 1], [2, 1]] as const) if (p.get(x + i2, y + j2) == null) p.px(x + i2, y + j2, 'rgba(31,26,36,0.75)');
  }
}
/** A hooked curl of wind, opening to the right. */
function curl(p: Pix, x: number, y: number, len: number, c: string, hook = 1): void {
  for (let i = 0; i < len; i++) p.px(x + i, y, c);
  for (const [i, j] of [[0, -hook], [0, -2 * hook], [-1, -3 * hook], [-2, -3 * hook], [-3, -2 * hook], [-2, -hook]] as const) p.px(x + len + i, y + j, c);
}
function tongue(p: Pix, cx: number, by: number, h: number, lean: number): void {
  const [d, m, l] = SPELL_INK.flame;
  p.poly([cx - h * 0.4, by, cx - h * 0.36, by - h * 0.4, cx + lean, by - h, cx + h * 0.36, by - h * 0.4, cx + h * 0.4, by], d);
  p.poly([cx - h * 0.27, by, cx - h * 0.22, by - h * 0.35, cx + lean * 0.5, by - h * 0.74, cx + h * 0.22, by - h * 0.3, cx + h * 0.27, by], m);
  p.poly([cx - h * 0.14, by, cx, by - h * 0.45, cx + h * 0.14, by], l);
}
/** Whiten what is painted: a glaze of frost with a flake etched in it. */
function frosted(p: Pix, cracks: boolean): void {
  p.map((x, y, c) => (c === K || c.length !== 7 ? undefined : hash(x, y, 103) < 0.08 ? '#ffffff' : mix(c, (x + y) % 7 < 3 ? '#eaf8fb' : '#a9dcef', 0.74)));
  for (const [x, y] of [[8, 5], [8, 6], [8, 7], [8, 9], [8, 10], [8, 11], [5, 8], [6, 8], [7, 8], [9, 8], [10, 8], [11, 8], [6, 6], [10, 10], [6, 10], [10, 6]] as const) p.px(x, y, '#ffffff');
  for (const x of [2, 5, 11, 13]) { p.rect(x, 13, 1, 2 + (x % 2), '#eaf8fb'); }
  if (cracks) for (const [x0, y0, x1, y1] of [[1, 4, 7, 8], [7, 8, 5, 14], [7, 8, 14, 5], [11, 6, 12, 13]] as const) p.line(x0, y0, x1, y1, '#2f5f86');
}

export function registerSpellArt(reg: Record<string, SpriteDef>): void {
  const def = (id: string, frames: number, paint: Paint, outline = true, post?: Paint, w = 16, h = 16): void => {
    reg[id] = { w, h, frames, paint: (p, f) => { paint(p, f); if (outline) rim(p); post?.(p, f); } };
  };

  // ================================================================ FLAME
  // dead briars: the hedge of the overworld (growth.ts), one tile of it
  const thorns = (p: Pix): void => { const q = growth('obstacle:roots', 1, 1, 3); p.map(() => null); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.px(x, y, q.get(x + 4, y + 7)); };
  def('obstacle:roots', 8, (p, f) => {
    thorns(p);
    if (f < 4) return;
    // the fire crawls from the left; what it has passed is black and lower
    const edge = [3, 8, 13, 17][f - 4]!;
    p.map((x, y) => (x < edge - 3 ? (y < 9 || hash(x, y, 5) < 0.25 + (f - 4) * 0.12 ? null : hash(x, y, 8) < 0.12 ? '#c4552a' : CHAR) : x < edge ? (hash(x, y, 9) < 0.5 ? '#f1863a' : CHAR) : undefined));
  }, true, (p, f) => {
    groundShadow(p, 8, 7);
    const [d, m, l] = SPELL_INK.flame;
    if (f < 4) {
      // one ember rides up from a smouldering tip, slowly
      const y = [8, 6, 4, 1][f]!, x = [11, 12, 11, 12][f]!;
      p.px(x, y, l); p.px(x, y + 1, m); p.px(x + 1, y, m);
      p.px(3, 1, f % 2 ? m : d); p.px(0, 5, f % 2 ? d : m);
      return;
    }
    const x = [2, 7, 12, 14][f - 4]!;
    tongue(p, x, 14, f === 7 ? 8 : 13, f % 2 ? 1 : -1); if (f > 4 && f < 7) tongue(p, x - 4, 14, 7, f % 2 ? -1 : 1);
    p.px(x + 2, 1, l); p.px(x - 3, 3, m);
  });
  def('mark:ash', 1, (p) => {
    for (const [x, y, w] of [[4, 6, 6], [2, 8, 11], [3, 10, 11], [5, 12, 7]] as const) p.rect(x, y, w, 2, 'rgba(31,24,28,0.55)');
    for (let i = 0; i < 16; i++) p.px(2 + hash(i, 1, 4) * 12, 6 + hash(i, 2, 4) * 7, hash(i, 3, 4) < 0.4 ? '#8a8078' : CHAR);
  }, false);
  // Nothing in it but soot, and the last of the smoke going up. 0,3,4,5 out; 1,2 burning; 6 guttering.
  def('torch', 7, (p, f) => {
    const lit = f === 1 || f === 2 || f === 6;
    p.rect(7, 11, 2, 3, IRON); p.rect(7, 11, 1, 3, IRONL); p.rect(5, 14, 6, 1, IROND); p.rect(6, 13, 4, 1, IRON);
    p.rect(3, 8, 10, 2, lit ? IRON : '#2b2730'); p.rect(4, 10, 8, 1, IROND); p.rect(3, 8, 10, 1, lit ? IRONL : '#4a4550'); p.rect(2, 7, 12, 1, lit ? IRON : '#3a3440');
    if (!lit) { p.rect(4, 6, 8, 1, '#17131a'); p.rect(5, 5, 5, 1, '#17131a'); p.px(6, 5, '#4a4048'); p.px(9, 6, '#4a4048'); p.px(4, 7, '#17131a'); p.px(10, 7, '#17131a'); p.px(5, 9, '#17131a'); p.px(9, 9, '#17131a'); }
    else tongue(p, 8, 7, f === 6 ? 4 : 9, f === 1 ? 1 : -1);
  }, true, (p, f) => {
    groundShadow(p, 8, 5);
    if (f === 1 || f === 2) { p.px(f === 1 ? 3 : 13, f === 1 ? 2 : 3, '#ffd070'); p.px(f === 1 ? 12 : 4, 5, '#f1863a'); return; }
    if (f === 6) { p.px(9, 1, 'rgba(200,195,205,0.7)'); p.px(8, 2, 'rgba(200,195,205,0.7)'); return; }
    // the thread of smoke sways
    const k = f === 0 ? 0 : f - 2;
    for (let y = 4; y >= 0; y--) { const x = 7 + Math.round(Math.sin((y + k) * 1.57) * 1.2); p.px(x, y, `rgba(225,220,228,${(0.4 + y * 0.12).toFixed(2)})`); p.px(x + 1, y, 'rgba(70,62,78,0.45)'); }
    if (k === 1) p.px(6, 5, '#c4552a');
  });
  def('obstacle:web', 4, (p, f) => {
    const w = f < 2 ? '#f0ead2' : '#c4552a', d = f < 2 ? '#c9b98a' : CHAR;
    for (const [x, y] of [[0, 0], [15, 0], [0, 15], [15, 15], [8, 0], [8, 15], [0, 8], [15, 8]] as const) p.line(8, 8, x, y, w);
    for (const r of [3, 6]) { const q: [number, number][] = [[8, 8 - r], [8 + r, 9 - r], [8 + r, 8], [7 + r, 8 + r], [8, 8 + r], [8 - r, 7 + r], [8 - r, 8], [9 - r, 8 - r]]; for (let i = 0; i < 8; i++) p.line(q[i]![0], q[i]![1], q[(i + 1) % 8]![0], q[(i + 1) % 8]![1], d); }
    for (const [x, y] of [[4, 4], [12, 5], [5, 12]] as const) { const o = f === 1 ? 1 : 0; p.rect(x, y + o, 2, 2, STRAW); p.px(x + 1, y + 1 + o, STRAWD); p.px(x, y + 2 + o, CHAR); } // dry leaves caught in it, trembling
    if (f >= 2) p.map((x) => (x < (f === 2 ? 5 : 11) ? null : undefined));
  }, false, (p, f) => {
    const src = p.d.slice();
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (src[y * 16 + x] == null && (src[y * 16 + x - 1] != null || src[(y - 1) * 16 + x] != null)) p.px(x, y, 'rgba(31,26,36,0.4)');
    if (f < 2) p.px(f ? 13 : 12, f ? 2 : 4, '#f1863a'); else tongue(p, f === 2 ? 5 : 11, 13, 10, f === 2 ? 1 : -1);
  });

  // ================================================================ FROST
  // Racing water caught by the cold: 0,1 the frost creeps in, 2 solid, 3,4 cracking, 5 breaking up.
  def('ice_sheet', 6, (p, f) => {
    const solid = f >= 2;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const r = Math.hypot(x - 7.5, y - 7.5) + hash(x, y, 60) * 3;
      if (!solid && r > (f === 0 ? 5 : 9)) continue;
      if (f === 5 && ((x === 7 || y === 8 || x + y === 14) || hash(x >> 2, y >> 2, 61) < 0.3)) continue;
      p.px(x, y, (x + y) % 9 < 2 ? '#f4fcfd' : (x * 2 + y) % 13 < 3 ? '#b9e2ee' : '#d3eef5');
    }
    if (f >= 1) { for (let i = -5; i <= 5; i++) { p.px(8 + i, 8, '#ffffff'); p.px(8, 8 + i, '#ffffff'); if (Math.abs(i) < 5) { p.px(8 + i, 8 + i, '#ffffff'); p.px(8 + i, 8 - i, '#ffffff'); } } for (const [x, y] of [[6, 4], [10, 4], [6, 12], [10, 12], [4, 6], [4, 10], [12, 6], [12, 10]] as const) p.px(x, y, '#ffffff'); }
    if (solid) { p.rect(0, 15, 16, 1, '#8fc4dc'); p.rect(15, 0, 1, 16, '#8fc4dc'); }
    if (f >= 3) for (const [x0, y0, x1, y1] of [[0, 3, 6, 7], [6, 7, 4, 15], [6, 7, 15, 5], ...(f >= 4 ? [[10, 6, 12, 15], [9, 6, 8, 0], [5, 11, 0, 12]] : [])] as [number, number, number, number][]) { p.line(x0, y0, x1, y1, '#2f6f96'); p.line(x0, y0 + 1, x1, y1 + 1, '#ffffff'); }
  }, false);
  /** A drop with a dark rim: water in the air, never a white fleck. */
  const drop = (p: Pix, x: number, y: number): void => { p.rect(x, y, 2, 2, '#5d9cc8'); p.px(x, y, '#ffffff'); for (const [i, j] of [[-1, 0], [-1, 1], [2, 0], [2, 1], [0, 2], [1, 2], [0, -1], [1, -1]] as const) if (p.get(x + i, y + j) == null) p.px(x + i, y + j, 'rgba(24,52,84,0.8)'); };
  // A pan boiling over: deep water that heaves, blue drops leaping out of it, steam standing straight up, a red glow below.
  const plume = (p: Pix, f: number, n = 5): void => {
    for (let i = 0; i < n; i++) {
      const k = (i / n + f / 4) % 1, r = 1 + k * 2;
      const x = 8 + (i % 2 ? 1 : -1) * (0.6 + k * 2.6), y = 6 - k * 6;
      p.ell(x + 0.7, y + 0.8, r, r * 0.9, k > 0.75 ? 'rgba(98,84,96,0.5)' : '#8d7f8c'); p.ell(x, y, r - 0.4, r * 0.75, k > 0.75 ? 'rgba(250,243,238,0.8)' : '#fbf4ee');
    }
    const [l, r] = [[5, 2, 1, 4], [3, 6, 4, 1]];
    drop(p, f % 2 ? 0 : 1, l![f % 4]!); drop(p, f % 2 ? 14 : 13, r![f % 4]!);
  };
  const HOT = ['#8e1f2c', '#e0394a', '#ff9d8c'] as const;
  const pan = (p: Pix, f: number, on: boolean): void => {
    p.rect(0, 7, 16, 8, IROND); p.rect(0, 7, 16, 1, IRONL); p.rect(0, 8, 1, 6, IRON); p.rect(15, 8, 1, 6, IRON);
    // water on the boil: it domes up, and bubbles swell and burst
    p.rect(1, 8, 14, 5, '#3a769f'); p.rect(1, 12, 14, 1, '#235578');
    if (on) for (let x = 1; x < 15; x++) { const h = (x + f * 2) % 5 < 3 ? 1 : 0; p.rect(x, 7 - h, 1, 2, '#5d9cc8'); p.px(x, 7 - h, '#ffffff'); }
    else p.rect(1, 8, 14, 1, '#5d9cc8');
    for (let i = 0; i < (on ? 5 : 4); i++) {
      const x = 2 + ((i * 5 + f * 3) % 11), y = 9 + ((i + f) % 3);
      if ((i + f) % 2 === 0) { p.px(x + 1, y - 1, '#ffffff'); p.px(x, y, '#ffffff'); p.px(x + 2, y, '#a9dcef'); p.px(x + 1, y + 1, '#a9dcef'); } else p.px(x, y, '#ffffff');
    }
    // the red-hot plate under it, through three slots
    p.rect(1, 13, 14, 1, HOT[0]);
    for (const x of [2, 7, 12]) { p.rect(x - 1, 13, 3, 1, HOT[1]); p.px(x - 1 + ((f + x) % 3), 13, HOT[2]); }
  };
  def('obstacle:steam', 6, (p, f) => { pan(p, f, true); if (f >= 4) { p.rect(5, f === 4 ? 3 : 5, 6, f === 4 ? 6 : 3, '#d3eef5'); frosted(p, false); } }, true, (p, f) => { groundShadow(p, 8, 7); if (f < 4) plume(p, f); });
  def('mech:jet', 7, (p, f) => { pan(p, f > 4 ? f - 2 : f, f !== 0); if (f === 3 || f === 4) { p.rect(4, 5, 4, 3, '#d3eef5'); p.rect(9, 4, 3, 4, '#ffffff'); frosted(p, f === 4); } }, true, (p, f) => {
    if (f === 3 || f === 4) return;
    if (f !== 0) return plume(p, [0, 0, 1, 0, 0, 2, 3][f]!, 6);
    for (const [x, y] of [[5, 5], [6, 4], [10, 4], [9, 3], [10, 2]] as const) { p.px(x, y, '#fbf4ee'); p.px(x + 1, y, 'rgba(98,84,96,0.5)'); }
  });
  // The machines are driven by water: each stands in the same racing stream that `current` is
  // made of, so what stills the stream stills them. `k` runs 0..3, four pixels a step.
  const race = (p: Pix, y0: number, k: number): void => {
    p.rect(0, y0, 16, 16 - y0, '#3a769f'); p.rect(0, y0, 16, 1, '#235578'); p.rect(0, 15, 16, 1, '#5c9cc0');
    for (const [i, y] of [y0 + 1, y0 + 3, y0 + 5].entries()) {
      if (y > 14) continue;
      const x0 = i * 6 + k * 4;
      for (let j = 0; j < 9; j++) p.px((x0 + j) % 16, y, j > 3 ? '#ffffff' : '#7fb6d0');
      for (let j = 0; j < 3; j++) if (y + 1 < 15) p.px((x0 + j + 5) % 16, y + 1, '#cfeaf2');
    }
  };
  /** Where the stream shows from under a machine its corners are worn round, so one alone is a pool and a row is a channel. */
  const worn = (p: Pix): void => { for (const x of [0, 15]) for (const y of [9, 15]) p.px(x, y, null); };
  const run = (f: number): number => [0, 0, 1, 0, 0, 2, 3][f]!;
  def('mech:blade', 7, (p, f) => {
    const k = run(f), a0 = (k * Math.PI) / 16, pts: number[] = [];
    // the saw stands upright, its foot in the stream that turns it
    const saw = new Pix(16, 16);
    for (let i = 0; i < 16; i++) { const a = a0 + (i * Math.PI) / 8, r = i % 2 ? 4.6 : 6.6; pts.push(8 + Math.cos(a) * r, 7 + Math.sin(a) * r); }
    saw.poly(pts, IRONL); saw.ell(8, 7, 4.6, 4.6, IRON); saw.ell(8, 7, 3.4, 3.4, '#8a8894'); saw.ell(8, 7, 1.7, 1.7, IROND); saw.px(7, 6, COPL);
    rim(saw);
    race(p, 9, k);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = saw.get(x, y); if (c && y < 11) p.px(x, y, c); }
    // foam where the teeth bite the water
    if (f !== 3 && f !== 4) for (let x = 2; x < 14; x++) if ((x + k) % 3) p.px(x, 10 + ((x + k) % 2), (x + k) % 4 ? '#ffffff' : '#a9dcef');
    worn(p);
    if (f === 3 || f === 4) frosted(p, f === 4);
  }, false, (p, f) => {
    if (f === 3 || f === 4 || f === 0) return;
    const k = run(f);
    drop(p, [1, 0, 1, 2][k]!, [6, 3, 0, 2][k]!); drop(p, [13, 14, 13, 12][k]!, [1, 4, 7, 0][k]!);
  });
  // A saw that runs up and down its stream (kind "saw"): the stream for itself, tile by tile, and the wheel that rolls in it.
  def('mech:saw', 7, (p, f) => { race(p, 9, run(f)); worn(p); if (f === 3 || f === 4) frosted(p, f === 4); }, false);
  def('saw', 7, (p, f) => {
    const ice = f === 3 || f === 4, a0 = (run(f) * Math.PI) / 16, pts: number[] = [];
    for (let i = 0; i < 16; i++) { const a = a0 + (i * Math.PI) / 8, r = i % 2 ? 5.4 : 7.6; pts.push(8 + Math.cos(a) * r, 8 + Math.sin(a) * r); }
    p.poly(pts, IRONL); p.ell(8, 8, 5.4, 5.4, IRON); p.ell(8, 8, 4, 4, '#8a8894'); p.ell(8, 8, 1.8, 1.8, IROND); p.px(7, 7, COPL);
    rim(p);
    if (ice) frosted(p, f === 4);
  }, false);
  def('mech:crusher', 7, (p, f) => {
    const k = run(f), ice = f === 3 || f === 4, dy = ice ? 1 : [0, 1, 4, 3][k]!;
    // two posts, a heavy block between them, a stream below that it pounds
    race(p, 9, k);
    p.rect(0, 0, 2, 13, IROND); p.rect(0, 0, 1, 13, IRON); p.rect(14, 0, 2, 13, IROND); p.rect(14, 0, 1, 13, IRON);
    p.rect(6, 0, 4, dy + 1, IRONL); p.rect(8, 0, 2, dy + 1, IRON);
    p.rect(2, dy, 12, 8, K); p.rect(3, dy, 10, 7, IRON); p.rect(3, dy, 10, 1, IRONL); p.rect(3, dy + 5, 10, 2, IROND);
    p.px(4, dy + 2, IRONL); p.px(11, dy + 2, IRONL);
    if (ice) return frosted(p, f === 4);
    // water sluicing off it: two broad unbroken falls
    for (const x of [5, 9]) for (let y = dy + 1; y < 10; y++) { p.px(x, y, '#5d9cc8'); p.px(x + 1, y, (y + 16 - k * 2) % 4 < 2 ? '#e8f6fb' : '#7fb6d0'); p.px(x + 2, y, '#3a769f'); }
    // it lands: foam heaped to both sides
    if (dy >= 3) { for (let x = 1; x < 15; x++) if ((x + k) % 4) p.px(x, 11 + (x % 2), '#ffffff'); }
  }, false, (p, f) => {
    if (f === 3 || f === 4 || f === 0) return;
    const k = run(f);
    if (k === 2) { drop(p, 0, 6); drop(p, 14, 5); } else if (k === 3) { drop(p, 0, 3); drop(p, 14, 2); }
  });

  // ================================================================ TELEKINESIS
  // Seven kinds of heavy, and yet it does not touch the ground. 0-3 bob; 4,5 lifted; 6,7 the thump.
  const hover = (p: Pix, f: number, body: (oy: number) => void): void => {
    const oy = f < 4 ? [0, -1, -1, 0][f]! : f < 6 ? -2 : 1;
    const w = f < 4 ? 6 : f < 6 ? 5 : 7;
    p.ell(8, 14.4, w, 1.5, f < 6 ? 'rgba(16,10,26,0.75)' : 'rgba(16,10,26,0.5)');
    if (f < 6) pebbles(p, 7.5, 11, 7, 3.4, f % 4, true);
    const q = new Pix(16, 16);
    const keep = p.d.slice();
    p.d.fill(null); body(oy); rim(p);
    for (let i = 0; i < 256; i++) q.d[i] = p.d[i] ?? keep[i] ?? null;
    for (let i = 0; i < 256; i++) p.d[i] = q.d[i]!;
    if (f < 6) pebbles(p, 7.5, 11, 7, 3.4, f % 4, false);
    else for (const [x, y] of f === 6 ? [[1, 13], [14, 13], [0, 14], [15, 14]] : [[0, 11], [15, 11], [2, 12], [13, 12], [1, 14], [14, 14]]) { p.px(x!, y!, '#d8ccb4'); p.px(x!, y! + 1, SH); }
  };
  const [, V, VL] = SPELL_INK.telekinesis;
  def('block_heavy', 8, (p, f) => hover(p, f, (oy) => {
    const b = '#474256', l = '#6d667e', d = '#2d2938';
    p.rect(2, 2 + oy, 12, 6, l); p.rect(3, 3 + oy, 10, 5, b); p.rect(2, 8 + oy, 12, 4, d);
    // iron straps both ways: nobody pushes this by hand
    for (const x of [3, 11]) { p.rect(x, 2 + oy, 2, 10, IRON); p.rect(x, 2 + oy, 1, 10, IRONL); p.px(x, 9 + oy, '#ececf4'); p.px(x, 3 + oy, '#ececf4'); }
    p.rect(2, 8 + oy, 12, 1, IROND); p.rect(5, 5 + oy, 6, 1, IRON); p.rect(5, 4 + oy, 6, 1, IRONL);
    p.rect(5, 11 + oy, 6, 1, f < 6 ? V : d); p.px(7, 11 + oy, f < 6 ? VL : d); // light under its belly
  }), false);
  def('obstacle:rubble', 7, (p, f) => hover(p, f < 4 ? f : 4, (oy0) => {
    const oy = f < 4 ? oy0 : -2 - (f - 4) * 3;
    const b = '#6a6472', d = '#3f3a4a', l = '#9a94a2';
    p.poly([2, 6 + oy, 4, 2 + oy, 8, 0 + oy, 12, 2 + oy, 14, 7 + oy, 13, 11 + oy, 9, 12 + oy, 4, 12 + oy, 1, 10 + oy], b);
    p.poly([2, 6 + oy, 4, 2 + oy, 8, 0 + oy, 10, 3 + oy, 6, 6 + oy], l); p.poly([14, 7 + oy, 13, 11 + oy, 9, 12 + oy, 4, 12 + oy, 8, 9 + oy], d);
    p.line(8, 2 + oy, 7, 6 + oy, d); p.line(7, 6 + oy, 10, 9 + oy, d); p.line(4, 7 + oy, 7, 6 + oy, d); p.px(5, 3 + oy, '#d8d0dc'); p.px(6, 2 + oy, '#d8d0dc');
    p.rect(5, 11 + oy, 5, 1, V); p.px(7, 11 + oy, VL);
  }), false);

  // ================================================================ GALE
  const [GD, G, GL] = SPELL_INK.gale;
  def('obstacle:fog', 7, (p, f) => {
    // a bank that never sits still: every puff rides its own small circle, and the curls turn with it
    const gone = f >= 4 ? f - 3 : 0, t = (f % 4) * (Math.PI / 2);
    const a = 'rgba(178,140,228,0.95)', b = 'rgba(132,94,194,0.92)', c = 'rgba(74,48,124,0.8)';
    for (const [i, x, y, r] of [[2, 8, 5, 4.6], [3, 3, 5.5, 3.4], [4, 13, 5, 3.4], [0, 4, 11, 4.8], [1, 11.5, 11, 4.8]] as const) {
      const rr = r - gone * 1.1; if (rr <= 0.8) continue;
      const cx = x + Math.cos(t + i * 1.7) * 1.2 + gone * (3 + i), cy = y + Math.sin(t + i * 1.7) * 0.9;
      p.ell(cx + 0.7, cy + 1, rr, rr * 0.78, c); p.ell(cx, cy, rr, rr * 0.78, b); p.ell(cx - 0.5, cy - 0.7, rr - 1, rr * 0.7 - 0.8, a);
    }
    if (!gone) { const s = [0, 1, 2, 1][f]!; curl(p, 1 + s, 7, 9, '#dcc4f8'); curl(p, 4 - s + 1, 13, 7, '#dcc4f8'); }
    else { for (const y of [4, 8, 12]) { p.rect(gone * 2, y, 9 - gone, 1, '#e3ccff'); p.rect(gone * 2 + 2, y + 1, 6, 1, '#845ec2'); } }
  }, false);
  // A pinwheel. 0 rest, 3 / 4 creak a little one way and the other, 1 / 2 spin.
  def('turbine', 5, (p, f) => {
    p.rect(7, 9, 2, 6, '#8f6a42'); p.rect(7, 9, 1, 6, '#b58a5a'); p.rect(4, 14, 8, 1, '#6b4a2f');
    const rot = [0, 0.4, 1.2, 0.22, -0.22][f]!, spin = f === 1 || f === 2;
    for (let y = 0; y < 14; y++) for (let x = 0; x < 16; x++) {
      const dx = x + 0.5 - 8, dy = y + 0.5 - 6.6, r = Math.hypot(dx, dy); if (r > 6.6) continue;
      const a = (((Math.atan2(dy, dx) - rot) / (Math.PI / 2)) % 1 + 1) % 1;
      if (a > 0.62 || r < 1) continue;
      if (r > 6.6 - a * 3.2) continue;
      p.px(x, y, a < 0.14 ? '#ffffff' : a < 0.4 ? '#e4eee0' : spin ? G : GD);
    }
    p.rect(7, 6, 2, 2, IROND); p.px(7, 6, '#ffffff');
  }, true, (p, f) => {
    groundShadow(p, 8, 5);
    if (f === 1 || f === 2) { for (let i = 0; i < 9; i++) { const a = i * 0.34 + f * 1.57; p.px(8 + Math.cos(a) * 7.4, 6.6 + Math.sin(a) * 7.4, i > 5 ? GL : G); } return; }
    // two ribbons hang from the post and stir
    const s = f === 3 ? 1 : f === 4 ? -1 : 0;
    for (const [x, k] of [[9, 1], [6, -1]] as const) for (let i = 0; i < 5; i++) { const px = x + (k > 0 ? 1 : 0) * Math.min(2, i) - (k < 0 ? Math.min(2, i) : 0) + (i > 2 ? s : 0); p.px(px, 9 + i, i % 2 ? G : GL); p.px(px + 1, 9 + i, GD); }
  });
  def('raft', 1, (p) => {
    // four round logs side by side, their sawn ends uneven, held by two cross-poles
    for (const [x, y0, y1] of [[0, 2, 15], [4, 0, 14], [8, 1, 15], [12, 0, 13]] as const) {
      p.rect(x, y0, 4, y1 - y0, '#a57a52'); p.rect(x, y0, 1, y1 - y0, '#d2a877'); p.rect(x + 3, y0, 1, y1 - y0, '#5a3c26');
      p.rect(x, y1 - 2, 4, 2, '#e6d5a1'); p.px(x + 1, y1 - 1, '#a8884e'); p.px(x + 2, y1 - 2, '#a8884e'); p.rect(x + 1, y0 + 4, 1, 3, '#8f6a42');
    }
    for (const y of [3, 10]) { p.rect(0, y, 16, 1, '#c9a06a'); p.rect(0, y + 1, 16, 1, '#5a3c26'); for (const x of [1, 5, 9, 13]) { p.px(x, y, '#f2e8c4'); p.px(x + 1, y + 1, '#f2e8c4'); } }
  });
  // Drawn over the raft at (x, y - 14). 0-2 hanging slack and stirring; 3,4 full, blown to the RIGHT (flip for left).
  def('raft:sail', 5, (p, f) => {
    p.rect(7, 2, 2, 17, '#8f6a42'); p.rect(7, 2, 1, 17, '#d2a877'); p.rect(6, 18, 4, 1, '#6b4a2f');
    const c = '#f2efda', d = '#c9c8ac', dd = '#98a088';
    if (f < 3) {
      // cloth sagging in folds from the yard, its foot loose
      p.rect(2, 3, 12, 1, '#8f6a42');
      const sway = [0, 1, 0][f]!, sag = [0, 1, 2][f]!;
      for (let y = 4; y < 14; y++) { const pinch = Math.round(Math.sin((y - 4) / 3.2) * 1.5), off = y > 8 ? sway : 0; for (let x = 3 + pinch + off; x < 13 - pinch + off; x++) p.px(x, y, (x + (y > 9 ? off : 0)) % 4 === 0 ? dd : (x % 4 === 1 ? d : c)); }
      for (let x = 4; x < 12; x++) p.px(x + sway, 14 + ((x + sag) % 3 === 0 ? 1 : 0), d);
    } else {
      p.rect(6, 3, 5, 1, '#8f6a42');
      for (let y = 4; y < 15; y++) { const b = Math.round(Math.sin(((y - 3.5) / 11) * Math.PI) * (f === 3 ? 6 : 5)); p.rect(8, y, b + 1, 1, c); p.px(8 + b, y, d); p.px(9, y, '#ffffff'); }
      p.rect(9, 9, 4, 1, G);
    }
  }, true, (p, f) => {
    // a ribbon at the masthead
    const n = f < 3 ? 5 : 6; for (let i = 0; i < n; i++) { const x = f < 3 ? 9 + (i > 2 ? [0, 1, 0][f]! : 0) + (i > 0 ? 1 : 0) : 9 + i, y = f < 3 ? 1 + i : 1 + ((i + f) % 2); p.px(x, y, i % 2 ? G : GL); p.px(x, y + 1, GD); }
    if (f >= 3) for (const y of [6, 12]) p.rect(f === 3 ? 0 : 1, y, 5, 1, GL);
  }, 16, 20);

  // ================================================================ LIGHTNING
  const coil = (p: Pix, x: number, y: number, w: number, rings: number, live: boolean): void => {
    p.rect(x + 1, y, w - 2, rings * 2, COPD);
    for (let i = 0; i < rings; i++) { p.rect(x, y + i * 2, w, 1, live ? '#ffe08a' : COP); p.rect(x, y + i * 2, 2, 1, live ? '#ffffff' : COPL); p.px(x + w - 1, y + i * 2, COPD); }
  };
  def('conduit', 6, (p, f) => {
    const live = f === 1 || f === 2, dim = f === 5;
    p.rect(3, 12, 10, 3, IRON); p.rect(3, 12, 10, 1, IRONL); p.rect(3, 14, 10, 1, IROND);
    coil(p, 4, 5, 8, 4, live || dim);
    p.ell(8, 3, 2.6, 2.2, live ? '#fffbd0' : dim ? '#d9b45f' : COP); p.px(7, 2, live ? '#ffffff' : COPL); p.px(9, 4, live ? '#f6d72f' : COPD);
  }, true, (p, f) => {
    groundShadow(p, 8, 6);
    if (f === 1) { zig(p, [[5, 3], [3, 1], [2, 4], [0, 3]]); zig(p, [[11, 3], [13, 5], [13, 2], [15, 1]]); zig(p, [[2, 9], [0, 11]]); }
    if (f === 2) { zig(p, [[5, 2], [3, 4], [2, 1], [0, 1]]); zig(p, [[11, 2], [12, 0], [14, 3], [15, 2]]); zig(p, [[13, 8], [15, 11]]); }
    if (f === 3) zig(p, [[10, 2], [12, 1], [12, 3], [14, 3]], false);
    if (f === 4) zig(p, [[5, 3], [4, 1], [3, 2]], false);
  });
  // Floor wire. `wire:<mask>`: 1 up, 2 right, 4 down, 8 left (add them up). 0 dead, 1-4 the pulse runs, 5 fading.
  for (let mask = 1; mask < 16; mask++) def(`wire:${mask}`, 6, (p, f) => {
    const arms = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]] as const, on = f > 0, dim = f === 5;
    const paint = (r: number, c: string): void => { p.rect(8 - r, 8 - r, r * 2, r * 2, c); for (const [b, dx, dy] of arms) if (mask & b) { if (dx) p.rect(dx > 0 ? 8 : 0, 8 - r, 8, r * 2, c); else p.rect(8 - r, dy > 0 ? 8 : 0, r * 2, 8, c); } };
    paint(2, 'rgba(26,18,26,0.85)'); paint(1, dim ? '#a8842f' : on ? '#f6d72f' : '#6b4532');
    for (const [b, dx, dy] of arms) if (mask & b) for (let i = 0; i < 8; i++) {
      const x = dx ? (dx > 0 ? 8 + i : 7 - i) : 7, y = dy ? (dy > 0 ? 8 + i : 7 - i) : 7;
      if (!on) { if (i % 4 === 2) { p.px(x, y, COP); p.px(x + (dy ? 1 : 0), y + (dx ? 1 : 0), COPL); } continue; }
      // left and up arms run in, right and down arms run out: neighbours line up into one moving pulse
      const at = ((dx < 0 || dy < 0 ? 7 - i : 8 + i) - (f - 1) * 4 + 64) % 16;
      if (!dim && at < 5) { p.px(x, y, '#ffffff'); p.px(x + (dy ? 1 : 0), y + (dx ? 1 : 0), '#ffffff'); if (at === 4 || at === 2) { p.px(x + (dy ? 2 : 0), y + (dx ? 2 : 0), '#fffbd0'); p.px(x - (dy ? 1 : 0), y - (dx ? 1 : 0), '#fffbd0'); } }
    }
    if (mask === 1 || mask === 2 || mask === 4 || mask === 8) { p.ell(8, 8, 3.4, 3.4, IROND); p.ell(8, 8, 2.4, 2.4, on ? (dim ? '#a8842f' : '#f6d72f') : COP); p.px(7, 7, on ? '#ffffff' : COPL); }
  }, false);
  // A drive chain on the floor, from a saw or a press to the door it keeps shut. `chain:<mask>` as for the wire.
  // 0-3 it runs (one strand out, one strand back), 4 stopped under frost, 5 the frost cracks.
  // It keeps to the left of its cells, so that a wire can run into the same door beside it.
  for (let mask = 1; mask < 16; mask++) def(`chain:${mask}`, 6, (p, f) => {
    const ice = f >= 4, k = ice ? 0 : f;
    const h = (mask & 8 ? 0 : 1), w = mask & 2 ? 16 : 7;
    const lay = (x0: number, y0: number, wide: number, high: number, along: boolean): void => {
      p.rect(x0, y0, wide, high, ice ? '#5f8fae' : '#211e28');
      for (let i = 0; i < (along ? wide : high); i++) for (const [o, dir] of [[1, 1], [4, -1]] as const) {
        const at = (((along ? x0 : y0) + i - dir * k) % 4 + 4) % 4;
        if (at === 3) continue; // the gap between two links
        const c = ice ? (at === 0 ? '#ffffff' : '#d3eef5') : at === 1 ? IRONL : IRON;
        if (along) { p.px(x0 + i, y0 + o, c); p.px(x0 + i, y0 + o - 1 + (dir < 0 ? 2 : 0), ice ? '#a9dcef' : IROND); } else { p.px(x0 + o, y0 + i, c); p.px(x0 + o - 1 + (dir < 0 ? 2 : 0), y0 + i, ice ? '#a9dcef' : IROND); }
      }
    };
    if (mask & 1) lay(1, 0, 6, 8, false);
    if (mask & 4) lay(1, 8, 6, 8, false);
    if (mask & 10) lay(h, 5, w - h, 6, true);
    // round a corner it goes over a toothed wheel
    if ((mask & 5) && (mask & 10)) { p.ell(4, 8, 4, 4, ice ? '#ffffff' : '#211e28'); p.ell(4, 8, 3, 3, ice ? '#d3eef5' : IRON); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + (k * Math.PI) / 8; p.px(4 + Math.cos(a) * 2.4, 8 + Math.sin(a) * 2.4, ice ? '#ffffff' : IRONL); } p.px(3, 7, IROND); }
    if (f === 5) { p.line(1, 6, 6, 10, '#2f5f86'); if (mask & 2) p.line(10, 5, 13, 10, '#2f5f86'); }
  }, false);
  def('generator', 4, (p, f) => {
    const live = f >= 2;
    p.rect(1, 25, 30, 5, IRON); p.rect(1, 25, 30, 1, IRONL); p.rect(1, 29, 30, 1, IROND);
    p.rect(3, 9, 26, 16, '#4b4756'); p.rect(3, 9, 26, 1, IRONL); p.rect(3, 9, 1, 16, IRONL); p.rect(27, 10, 2, 15, IROND);
    // the drum between two coils
    p.ell(16, 17, 7, 7, IROND); p.ell(16, 17, 5.6, 5.6, live ? '#3a3020' : '#1d1a24');
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + (f === 3 ? 0.5 : 0); p.line(16, 17, Math.round(16 + Math.cos(a) * 4.6), Math.round(17 + Math.sin(a) * 4.6), live ? '#f6d72f' : COPD); }
    p.ell(16, 17, 1.8, 1.8, live ? '#fffbd0' : COP);
    for (const x of [4, 22]) { coil(p, x, 4, 6, 6, live); p.ell(x + 3, 3, 2.6, 2, live ? '#fffbd0' : COP); }
    for (const x of [5, 9, 21, 25]) { p.px(x, 27, live ? '#f6d72f' : '#1d1a24'); p.px(x + 1, 27, live ? '#fffbd0' : '#1d1a24'); }
  }, true, (p, f) => {
    groundShadow(p, 16, 15);
    if (f === 1) zig(p, [[10, 3], [12, 5], [13, 2]], false);
    if (f >= 2) zig(p, f === 2 ? [[10, 3], [13, 6], [15, 2], [18, 5], [21, 3]] : [[10, 3], [12, 1], [15, 6], [19, 2], [21, 3]]);
  }, 32, 32);
  // A shutter between two dead coils. 0 dead, 1,2 a spark tries to cross and dies; 4-6 it arcs over and the shutter drops.
  def('obstacle:barrier:lightning', 7, (p, f) => {
    const live = f >= 4, drop = f >= 5 ? (f - 4) * 5 : 0;
    for (let y = 4; y + drop < 14; y += 3) { p.rect(3, y + drop, 10, 2, IRON); p.rect(3, y + drop, 10, 1, IRONL); p.rect(3, y + drop + 2, 10, 1, IROND); }
    for (const x of [0, 12]) { p.rect(x, 13, 4, 2, IRON); p.rect(x, 13, 4, 1, IRONL); coil(p, x, 4, 4, 5, live); p.rect(x + 1, 1, 2, 3, live ? '#fffbd0' : COP); p.px(x + 1, 1, live ? '#ffffff' : COPL); }
  }, true, (p, f) => {
    if (f === 1) zig(p, [[3, 2], [5, 3], [6, 1]], false);
    if (f === 2) zig(p, [[12, 2], [10, 1], [9, 3]], false);
    if (f >= 4) zig(p, f % 2 ? [[3, 2], [5, 4], [8, 1], [10, 4], [12, 2]] : [[3, 2], [6, 0], [7, 4], [10, 1], [12, 2]]);
  });

  // ================================================================ REVELATION
  const [, RM, RW] = SPELL_INK.revelation;
  const steps = (p: Pix, x: number, y0: number, y1: number): void => { for (let y = y1; y >= y0; y -= 4) { const s = ((y1 - y) / 4) % 2; p.rect(x + s * 3, y - 2, 2, 3, 'rgba(40,28,44,0.6)'); p.px(x + s * 3, y - 2, 'rgba(40,28,44,0.85)'); } };
  const slab = (p: Pix, hole: (x: number, y: number) => boolean): void => {
    const q = new Pix(16, 16);
    q.rect(1, 0, 14, 14, '#8f8a9a'); q.rect(1, 0, 14, 5, '#b4aec0'); q.rect(1, 0, 14, 1, '#d8d2e0'); q.rect(1, 13, 14, 1, '#4c4658');
    for (const y of [5, 9]) q.rect(1, y, 14, 1, '#6b6578'); for (const [x, y] of [[8, 6], [5, 10], [11, 10], [6, 1], [11, 1]] as const) q.rect(x, y, 1, 3, '#6b6578');
    q.rect(1, 1, 1, 12, '#c4bece'); q.rect(14, 1, 1, 13, '#5c5668');
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = q.get(x, y); if (c && !hole(x, y)) p.px(x, y, c); }
  };
  // A wall that footprints walk straight into. For an instant it is only an outline. 3: gone but for sparkles.
  def('obstacle:barrier:revelation', 4, (p, f) => {
    steps(p, 5, f === 0 ? 14 : 0, 15);
    if (f === 0) { slab(p, () => false); steps(p, 5, 14, 15); }
    if (f === 1) slab(p, (x, y) => (x + y) % 2 === 0 || hash(x, y >> 1, 77) < 0.3);
    if (f === 1 || f === 2) { dotted(p, 1, 0, 14, 14, f, RW, RM); }
  }, false, (p, f) => { if (f === 1) sparkle(p, 13, 2, 2); if (f === 2) { sparkle(p, 2, 3, 2); sparkle(p, 13, 11, 2); } if (f === 3) { sparkle(p, 3, 3, 2); sparkle(p, 12, 6, 2); sparkle(p, 6, 11, 1); } });
  // The hidden thing itself. 0 nothing, 1,2 the flicker, 4,5 there (sparkling edge), 3 half gone.
  const plank = (p: Pix, vert: boolean): void => {
    p.rect(0, 1, 16, 14, '#b58a5a'); for (let x = 0; x < 16; x += 4) { p.rect(x, 1, 1, 14, '#d2a877'); p.rect(x + 3, 1, 1, 14, '#6b4a2f'); } p.rect(0, 1, 16, 1, '#e6c898'); p.rect(0, 14, 16, 1, '#5a3c26'); p.rect(0, 3, 16, 1, '#8f6a42'); p.rect(0, 12, 16, 1, '#8f6a42');
    if (vert) { const s = p.d.slice(); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p.d[y * 16 + x] = s[x * 16 + y]!; }
  };
  for (const vert of [false, true]) def(vert ? 'hidden:bridge_v' : 'hidden:bridge', 6, (p, f) => {
    if (f === 0) return;
    if (f === 4 || f === 5 || f === 3) { plank(p, vert); if (f === 3) p.map((x, y) => ((x + y) % 2 ? null : undefined)); }
    const along = (i: number, k: number): void => { const c = (i + f) % 3 === 0 ? null : (i + f) % 3 === 1 ? RW : RM; if (c) { if (vert) p.px(k, i, c); else p.px(i, k, c); } };
    for (let i = 0; i < 16; i++) { along(i, 1); along(i, 14); }
    if (f === 1 || f === 2) for (let i = 0; i < 16; i++) for (const k of [5, 10]) if ((i + k + f) % 4 === 0) { if (vert) p.px(k, i, 'rgba(255,255,255,0.6)'); else p.px(i, k, 'rgba(255,255,255,0.6)'); }
    if (f === 1) sparkle(p, vert ? 2 : 4, vert ? 4 : 2, 2); if (f === 2) sparkle(p, vert ? 13 : 11, vert ? 11 : 13, 2); if (f === 4) sparkle(p, 3, 3, 1); if (f === 5) sparkle(p, 12, 12, 1);
  }, false);
  // For any other hidden thing (a chest, a stair, a switch): draw this over its tile, and the thing itself at 35% on frame 2.
  def('hidden:spot', 3, (p, f) => { if (f === 0) return; dotted(p, 1, 1, 14, 14, f, RW, RM); sparkle(p, f === 1 ? 13 : 2, f === 1 ? 2 : 13, 2); }, false);
  /** Prints that stop dead at the edge of a gap (walking up). */
  def('hidden:steps', 1, (p) => steps(p, 5, 2, 15), false);

  // ================================================================ BLINK
  const mark = (p: Pix, f: number): void => {
    // cut into the floor, so that it is there even while dark
    diamond(p, 8, 8, 6, f === 0 ? 0 : 1);
    for (const [x, y] of [[8, 0], [8, 15], [0, 8], [15, 8]] as const) p.px(x, y, f >= 2 ? SPELL_INK.blink[2] : SPELL_INK.blink[0]);
    diamond(p, 8, 8, 3, f === 0 ? 0 : f === 1 ? 1 : f === 2 ? 3 : 2);
  };
  def('blink:mark', 4, mark, false);
  const lattice = (p: Pix): void => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const a = (x + y + 1) % 8, b = (x - y + 32) % 8; if (a === 1 || b === 1) p.px(x, y, 'rgba(20,14,26,0.55)'); if (a === 0 || b === 0) p.px(x, y, a === 0 && b === 0 ? '#ffffff' : a === 0 ? IRONL : '#7d7b8a'); }
    p.rect(0, 0, 16, 1, IRONL); p.rect(0, 1, 16, 1, IROND); p.rect(0, 14, 16, 1, IRONL); p.rect(0, 15, 16, 1, IROND); p.rect(0, 0, 1, 16, IRONL); p.rect(15, 0, 1, 16, IROND);
  };
  // Bars you can see through, a mark on the near side (below) and its twin on the far side (above).
  def('obstacle:barrier:blink', 7, (p, f) => {
    if (f === 6) { for (const [x, y] of [[2, 3], [12, 2], [4, 12], [13, 11], [8, 7]] as const) { p.px(x, y, SPELL_INK.blink[2]); p.px(x + 1, y + 1, SPELL_INK.blink[0]); } return; }
    lattice(p);
    if (f >= 4) p.map((x, y) => (hash(x >> 1, y >> 1, 31) < (f - 3) * 0.36 ? null : undefined));
    diamond(p, 8, 13, 2, f === 0 || f === 1 ? 3 : 0); diamond(p, 8, 3, 2, f === 2 || f === 3 ? 3 : 0);
    if (f === 1) p.px(8, 9, SPELL_INK.blink[1]); if (f === 2) p.px(8, 7, SPELL_INK.blink[1]);
  }, false);

  // ================================================================ THE OTHER WORLD (ground and walls that are here or there)
  const [M, T] = TORN;
  /** Paint `src` twice, whole, in magenta and in teal, pulled apart by `k`. */
  const ghosts = (p: Pix, src: Pix, k: number, a = 0.85): void => {
    const tint = (c: string, hex: string, al: number): string => { const n = parseInt(mix(mix('#1a1424', hex, Math.min(1, lumOf(c) * 1.9)), '#ffffff', Math.max(0, lumOf(c) - 0.6)).slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${al.toFixed(2)})`; };
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const l = src.get(x + k, y), r = src.get(x - k, y);
      const torn = p.w / 2 + [0, 1, 2, 1, 0, -1, -2, -1][y % 8]!; // where both lie, the jagged tear decides
      if (l && (!r || x < torn)) p.px(x, y, tint(l, M, a));
      else if (r) p.px(x, y, tint(r, T, a));
    }
  };
  const brick = (): Pix => { const q = new Pix(16, 16); q.rect(2, 1, 12, 13, '#8a7fa3'); q.rect(2, 1, 12, 1, '#c9c0dc'); q.rect(2, 1, 1, 13, '#c9c0dc'); q.rect(2, 13, 12, 1, '#3a3348'); q.rect(13, 2, 1, 12, '#4c4460'); for (const y of [5, 9]) q.rect(3, y, 10, 1, '#5a5070'); for (const [x, y] of [[7, 2], [10, 6], [5, 6], [8, 10]] as const) q.rect(x, y, 1, 3, '#5a5070'); return q; };
  // The stump that is here, the whole wall that is there. 3: the other one is the real one.
  def('rift:wall', 4, (p, f) => {
    const w = brick();
    if (f === 3) { for (let i = 0; i < 256; i++) p.d[i] = w.d[i]!; return; }
    ghosts(p, w, [1, 2, 3][f]!, 0.8);
    for (let x = 2; x < 14; x++) { const h = [4, 5, 3, 2, 3, 5, 6, 4, 2, 3, 4, 3][x - 2]!; for (let y = 14 - h; y < 14; y++) p.px(x, y, y === 14 - h ? '#c9c0dc' : w.get(x, y)); }
  }, false, (p, f) => { if (f === 3) rim(p); p.rect(2, 14, 12, 1, SH); });
  def('rift:ghost_wall', 3, (p, f) => ghosts(p, brick(), [1, 2, 3][f]!, 0.7), false);
  def('rift:ghost_floor', 3, (p, f) => {
    const q = new Pix(16, 16); q.rect(0, 0, 16, 16, '#a89fc0'); q.rect(0, 0, 16, 1, '#e4dcf4'); q.rect(0, 0, 1, 16, '#e4dcf4'); q.rect(0, 15, 16, 1, '#3a3348'); q.rect(15, 0, 1, 16, '#3a3348'); q.line(4, 11, 10, 6, '#6a6080'); ghosts(p, q, [1, 2, 3][f]!, 0.5);
    for (let y = 0; y < 16; y++) if ((y + f) % 4 !== 3) p.px(8 + [0, 1, 2, 1, 0, -1, -2, -1][y % 8]!, y, 'rgba(255,255,255,0.75)');
    for (let x = f % 2; x < 16; x += 3) { p.px(x, 0, 'rgba(255,255,255,0.7)'); p.px(x, 15, 'rgba(255,255,255,0.45)'); }
  }, false);
  def('obstacle:barrier:rift', 5, (p, f) => {
    const w = brick(); const k = f < 3 ? [1, 2, 3][f]! : f === 3 ? 5 : 7;
    ghosts(p, w, k, f < 3 ? 0.9 : 0.6);
    if (f >= 3) return;
    // the two halves have slipped past each other, with nothing in the crack between them
    const slip = [1, 2, 3][f]!;
    p.d.fill(null); ghosts(p, w, k, 0.9);
    for (let y = 0; y < 16; y++) {
      const t = 8 + [0, 1, 2, 1, 0, -1, -2, -1][y % 8]!;
      for (let x = 2; x < 14; x++) { const c = x < t ? w.get(x, y + slip - 1) : w.get(x, y - slip + 1); if (c && Math.abs(x - t) > 1) p.px(x, y, c); }
      if (y > 0 && y < 15) { p.px(t - 1, y, '#ffffff'); p.px(t, y, '#0e0914'); p.px(t + 1, y, '#0e0914'); }
    }
  }, false);

  // A torn door does not stay in its frame: whole copies of it swing out to both sides, over the floor in front of it.
  def('rift:door_ghost', 3, (p, f) => {
    const w = brick(), k = [3, 6, 9][f]!, a = [0.85, 0.7, 0.5][f]!;
    for (const [dx, c] of (f === 1 ? [[k, M], [-k, T]] : [[-k, M], [k, T]]) as [number, string][]) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const v = w.get(x, y); if (!v) continue;
      const edge = !w.get(x - 1, y) || !w.get(x + 1, y) || !w.get(x, y - 1) || !w.get(x, y + 1), l = lumOf(v);
      const n = parseInt(mix(c, edge ? '#ffffff' : '#1a1424', edge ? 0.35 : Math.max(0, 0.75 - l)).slice(1), 16);
      p.px(x + 10 + dx, y + 1, `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`);
    }
  }, false, undefined, 36, 18);

  // ================================================================ DOORS THAT SHOW THEIR LOCK
  // Frame 1 is the open doorway in every one of them.
  const jambs = (p: Pix, c: string): void => { for (const x of [0, 14]) { p.rect(x, 0, 2, 3, c); p.rect(x, 0, 2, 1, lighten(c, 0.3)); p.rect(x, 13, 2, 3, darken(c, 0.3)); p.rect(x, 15, 2, 1, darken(c, 0.55)); } };
  const DB = '#6e6a72', slabDoor = (p: Pix): void => {
    p.rect(0, 0, 16, 16, DB); p.rect(0, 0, 16, 1, '#a8a4aa'); p.rect(0, 0, 1, 16, '#928e96'); p.rect(15, 0, 1, 16, '#46434c'); p.rect(0, 14, 16, 2, '#46434c'); p.rect(7, 13, 2, 3, '#2f2c36'); p.speckle('#625e68', 0.08, 100, true);
    p.rect(2, 1, 12, 12, '#524e58'); p.rect(3, 2, 11, 11, '#7c7882'); p.rect(3, 2, 10, 10, '#5a5660');
  };
  const condDoor = (kind: string, frames: number, emblem: Paint): void => def(`door:cond${kind}`, frames, (p, f) => { if (f === 1) return jambs(p, DB); slabDoor(p); emblem(p, f); }, false);
  const RUBY = (lit: boolean): [string, string, string] => (lit ? ['#ff5a5a', '#ffd0c0', '#c4303a'] : ['#6b2a38', '#9a5560', '#3d1822']);
  const ruby = (p: Pix, cx: number, cy: number, r: number, lit: boolean): void => {
    const [m, l, d] = RUBY(lit);
    p.poly([cx, cy - r - 1, cx + r, cy - 1, cx, cy + r + 2, cx - r, cy - 1], m); p.poly([cx - r, cy - 1, cx, cy - r - 1, cx, cy - 1], l); p.poly([cx, cy - 1, cx + r, cy - 1, cx, cy + r + 2], d); if (lit) p.px(cx - 1, cy - 2, '#ffffff');
  };
  condDoor('', 2, (p) => { p.ell(8, 7, 3.6, 3.6, '#2f2c36'); p.ell(8, 7, 2.4, 2.4, '#46434c'); });
  condDoor(':switch', 3, (p, f) => { p.ell(8, 7, 5, 5, '#2f2c36'); ruby(p, 8, 7, 3, f === 2); if (f === 2) for (const [x, y] of [[4, 3], [12, 4], [11, 11]] as const) p.px(x, y, '#ffd0c0'); });
  // the plate's own square, with the weight that belongs on it hanging above
  condDoor(':plate', 3, (p, f) => { p.rect(4, 8, 8, 3, SL); p.rect(4, 8, 8, 1, SLL); p.rect(4, 11, 8, 1, '#2f2c36'); const y = f === 2 ? 4 : 2; p.rect(6, y, 4, 4, S); p.rect(6, y, 4, 1, SLL); p.rect(9, y + 1, 1, 3, SD); });
  // a brazier in relief: frames 0, 2, 3, 4, 5 = none, a quarter, a half, three quarters, all of them lit
  condDoor(':torch', 6, (p, f) => {
    const n = f < 2 ? 0 : f - 1;
    p.rect(5, 9, 6, 1, S); p.rect(6, 10, 4, 1, SD); p.rect(7, 11, 2, 1, SD);
    const h = [0, 3, 5, 6, 8][n]!;
    p.poly([5, 9, 5.4, 6, 8, 1, 10.6, 6, 11, 9], '#2c262c');
    if (h) tongue(p, 8, 9, h, 0);
  });
  condDoor(':conduit', 3, (p, f) => { const on = f === 2; coil(p, 5, 4, 6, 4, on); p.rect(7, 2, 2, 2, on ? '#fffbd0' : COP); p.rect(7, 12, 2, 4, on ? '#f6d72f' : '#6b4532'); });
  condDoor(':turbine', 3, (p, f) => {
    const rot = f === 2 ? 0.8 : 0;
    for (let y = 2; y < 12; y++) for (let x = 3; x < 13; x++) { const dx = x + 0.5 - 8, dy = y + 0.5 - 7, r = Math.hypot(dx, dy), a = (((Math.atan2(dy, dx) - rot) / (Math.PI / 2)) % 1 + 1) % 1; if (r < 4.9 - a * 2.4 && a < 0.62) p.px(x, y, f === 2 ? (a < 0.2 ? '#ffffff' : G) : a < 0.2 ? SLL : S); }
  });
  condDoor(':mechanism', 3, (p, f) => { const pts: number[] = []; for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, r = i % 2 ? 3.4 : 4.9; pts.push(8 + Math.cos(a) * r, 7 + Math.sin(a) * r); } p.poly(pts, f === 2 ? '#eaf8fb' : S); p.ell(8, 7, 1.8, 1.8, '#2f2c36'); if (f === 2) { p.px(5, 5, '#ffffff'); p.rect(6, 12, 1, 2, '#eaf8fb'); p.rect(10, 12, 1, 3, '#eaf8fb'); } });

  // two bells that want to be struck as one
  condDoor(':bell', 3, bellEmblem);

  // Two locks on one door: the saw at the left, the coil at the right. 0 neither, 3 the saw is still, 4 the coil is live, 2 both.
  condDoor(':mechanism+conduit', 5, (p, f) => {
    const ice = f === 2 || f === 3, on = f === 2 || f === 4, pts: number[] = [];
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, r = i % 2 ? 2.4 : 3.8; pts.push(5 + Math.cos(a) * r, 7 + Math.sin(a) * r); }
    p.poly(pts, ice ? '#ffffff' : SLL); p.ell(5, 7, 1.2, 1.2, ice ? '#5d9cc8' : '#2f2c36'); p.rect(3, 12, 4, 4, ice ? '#d3eef5' : '#211e28');
    coil(p, 9, 4, 5, 4, on); p.rect(11, 2, 2, 2, on ? '#fffbd0' : COP); p.rect(8, 12, 3, 4, on ? '#f6d72f' : '#6b4532');
  });

  // The crystal in the floor switch is the crystal in the door.
  def('switch', 2, (p, f) => {
    p.rect(3, 12, 10, 2, S); p.rect(3, 12, 10, 1, SL); p.rect(11, 12, 2, 2, SD); p.rect(3, 14, 10, 1, SD); p.rect(5, 10, 6, 2, SD); p.rect(5, 10, 5, 1, S);
    ruby(p, 8, 5, 4, f === 1);
  }, true, (p, f) => { groundShadow(p, 8, 6); if (f) for (const [x, y] of [[2, 2], [14, 5], [13, 0], [3, 8]] as const) p.px(x, y, '#ffd0c0'); });
  const plate = (p: Pix, f: number, block: boolean): void => {
    const o = f ? 1 : 0;
    p.rect(2, 2 + o, 12, 10, f ? SD : SL); p.rect(3, 3 + o, 10, 8, f ? '#8a867c' : S); p.rect(2, 2 + o, 12, 1, f ? SDD : SLL); p.rect(2, 2 + o, 1, 10, f ? SDD : SLL);
    if (!f) { p.rect(13, 3, 1, 9, SD); p.rect(3, 11, 11, 1, SD); p.rect(2, 12, 12, 2, SD); p.rect(2, 13, 12, 1, SDD); p.rect(3, 14, 12, 1, SH2); } else p.rect(2, 12, 12, 1, S);
    if (block) { p.rect(4, 4 + o, 8, 6, SDD); p.rect(5, 5 + o, 6, 4, f ? SL : '#6a665f'); p.px(7, 6 + o, SDD); p.px(8, 6 + o, SDD); p.px(7, 7 + o, SDD); p.px(8, 7 + o, SDD); } // the shape of the block's own foot
    else { p.rect(5, 5 + o, 6, 1, SD); p.rect(5, 8 + o, 6, 1, SD); p.px(5, 6 + o, SD); p.px(5, 7 + o, SD); p.px(10, 6 + o, SD); p.px(10, 7 + o, SD); }
  };
  def('plate', 2, (p, f) => plate(p, f, false), false);
  def('plate:block', 2, (p, f) => plate(p, f, true), false);

  // ================================================================ PEDESTALS (16x24, drawn at y - 8)
  // 0-3 the spell floats above its stone, 4 the empty stone. The relief on the front is the icon's shape.
  const motif: Record<SpellId, (p: Pix, y: number, f: number) => void> = {
    flame: (p, y, f) => { tongue(p, 8, y + 4, 9, f % 2 ? 1 : -1); p.px(f % 2 ? 4 : 11, y - 3 - (f % 3), '#ffd070'); },
    frost: (p, y, f) => { flake(p, 8, y, 4 + (f === 2 ? 1 : 0)); },
    telekinesis: (p, y, f) => { pebbles(p, 7.5, y + 1, 5, 2, f, true, 3); p.rect(5, y - 3, 6, 5, '#474256'); p.rect(5, y - 3, 6, 2, '#6d667e'); p.rect(6, y - 3, 1, 5, IRONL); p.rect(9, y - 3, 1, 5, IRONL); pebbles(p, 7.5, y + 1, 5, 2, f, false, 3); },
    gale: (p, y, f) => { curl(p, 1 + (f % 2), y, 9, GL); curl(p, 4 - (f % 2), y + 3, 8, G, 1); },
    lightning: (p, y, f) => { zig(p, f % 2 ? [[10, y - 5], [6, y], [9, y], [5, y + 5]] : [[9, y - 5], [7, y - 1], [10, y], [6, y + 5]]); },
    revelation: (p, y, f) => { dotted(p, 2, y - 5, 13, 11, f, RW, RM); eye(p, 8, y, f === 0); },
    blink: (p, y, f) => { diamond(p, 4, y + 1, 2, f < 2 ? 3 : 0); diamond(p, 12, y - 1, 2, f < 2 ? 0 : 3); },
    echo: (p, y, f) => twoOfHim(p, 0, y + 7, f === 1 || f === 2 ? 1 : 0),
  };
  for (const id of Object.keys(motif) as SpellId[]) {
    const [, m] = SPELL_INK[id];
    def(`pedestal:${id}`, 5, (p, f) => {
      p.rect(3, 13, 10, 3, SL); p.rect(3, 13, 10, 1, SLL); p.rect(4, 16, 8, 5, S); p.rect(10, 16, 2, 5, SD); p.rect(4, 16, 1, 5, SL); p.rect(3, 21, 10, 2, S); p.rect(3, 21, 10, 1, SL); p.rect(3, 22, 10, 1, SD);
      p.rect(5, 14, 6, 1, f < 4 ? m : SDD); p.rect(6, 17, 4, 3, f < 4 ? mix(m, '#41434a', 0.35) : SDD); p.px(6, 17, f < 4 ? '#ffffff' : SD);
    }, true, (p, f) => { groundShadow(p, 8, 6); if (f < 4) motif[id](p, 6 + (f === 1 || f === 2 ? -1 : 0), f); }, 16, 24);
  }

  // ================================================================ EFFECTS (16x16, 4 frames, once) and the wrong answer
  def('fx:flame', 4, (p, f) => { if (f < 3) tongue(p, 8, 15, [9, 15, 11][f]!, f % 2 ? 2 : -2); for (const [x, y] of [[3, 9], [12, 7], [9, 3]] as const) p.px(x, y - f * 2, f > 1 ? '#f1863a' : '#ffd070'); }, false);
  def('fx:frost', 4, (p, f) => flake(p, 8, 8, [2, 5, 7, 7][f]!, f === 3), false);
  def('fx:telekinesis', 4, (p, f) => { p.ell(8, 14, 6 - f, 1.4, 'rgba(16,10,26,0.5)'); pebbles(p, 7.5, 12 - f * 3, 6, 2.6, f, true, 5); pebbles(p, 7.5, 12 - f * 3, 6, 2.6, f, false, 5); }, false);
  def('fx:gale', 4, (p, f) => { curl(p, f * 2 - 2, 6, 9, GL); curl(p, f * 3 - 3, 10, 9, G); curl(p, f * 2, 14, 7, GD); if (f === 3) p.map((x, y) => ((x + y) % 2 ? null : undefined)); }, false);
  def('fx:lightning', 4, (p, f) => { if (f < 3) { zig(p, f === 1 ? [[5, 0], [9, 5], [6, 8], [11, 15]] : [[11, 0], [6, 6], [10, 8], [5, 15]]); if (f === 1) { zig(p, [[8, 8], [12, 7], [15, 10]]); } } else for (const [x, y] of [[4, 5], [11, 9], [7, 13]] as const) p.px(x, y, '#f6d72f'); }, false);
  def('fx:revelation', 4, (p, f) => { dotted(p, 7 - f * 2, 7 - f * 2, 3 + f * 4, 3 + f * 4, f, RW, RM); sparkle(p, 8, 8, [1, 3, 2, 1][f]!); }, false);
  def('fx:blink', 4, (p, f) => { diamond(p, 8, 8, [6, 5, 3, 1][f]!, f === 0 ? 3 : 1); }, false);
  def('fx:echo', 4, (p, f) => { if (f < 3) twoOfHim(p, 0, 14, [0, 1, 2][f]!); else for (const [x, y] of [[4, 5], [11, 9], [7, 2], [12, 3]] as const) p.px(x, y, '#ffe9b0'); }, false);
  def('fx:steam', 4, (p, f) => { for (const [x, y, r] of [[6, 10, 3], [10, 9, 3], [8, 6, 3.4]] as const) { const q = r - (f === 3 ? 1.6 : 0) + (f === 1 ? 0.6 : 0); p.ell(x + 0.6, y - f * 1.6 + 0.8, q, q * 0.8, 'rgba(120,140,155,0.55)'); p.ell(x, y - f * 1.6, q - 0.5, q * 0.7, 'rgba(244,248,250,0.85)'); } }, false);
  // a fish jumps clear of the water and drops back
  def('fx:fishjump', 6, (p, f) => { const x = 3 + f * 2, y = [11, 6, 3, 3, 6, 11][f]!, up = f < 3 ? 1 : -1; p.rect(x - 2, y, 5, 2, '#8fc0d0'); p.rect(x - 1, y + 2, 3, 1, '#eef6f2'); p.rect(x - 1, y - 1, 3, 1, '#4a7a92'); p.px(x + 3, y + (up > 0 ? 0 : 1), '#4a7a92'); p.px(x + 2, y, '#14121a'); p.px(x - 3, y + up, '#4a7a92'); p.px(x - 3, y + up + 1, '#4a7a92'); if (f > 0 && f < 5) p.px(x - 2 + (f % 2), y + 5, '#cfeaf2'); }, false);
  def('fx:clank', 3, (p, f) => { const r = [3, 6, 7][f]!; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]] as const) { p.line(Math.round(8 + dx * (f === 0 ? 1 : r - 2)), Math.round(8 + dy * (f === 0 ? 1 : r - 2)), Math.round(8 + dx * r), Math.round(8 + dy * r), f === 2 ? '#a8a6b4' : '#ffffff'); } }, false);

  // ================================================================ ICONS
  const icon = (id: SpellId, paint: Paint): void => def(`icon:spell_${id}`, 1, paint);
  icon('flame', (p) => { tongue(p, 8, 14, 13, 1); p.px(12, 4, '#f1863a'); p.px(3, 6, '#f1863a'); });
  icon('frost', (p) => flake(p, 8, 8, 6));
  icon('telekinesis', (p) => {
    p.rect(3, 13, 9, 1, '#231c33');
    p.rect(4, 2, 8, 4, '#8a82a0'); p.rect(4, 6, 8, 3, '#474256'); p.rect(5, 2, 1, 7, IRONL); p.rect(10, 2, 1, 7, IRONL); p.rect(4, 2, 8, 1, '#c8c0dc');
    for (const [x, y] of [[1, 8], [13, 8], [4, 10], [9, 10]] as const) { p.rect(x, y, 2, 2, V); p.px(x, y, VL); }
  });
  icon('gale', (p) => { curl(p, 1, 6, 10, GL); p.rect(1, 7, 7, 1, G); curl(p, 3, 12, 10, G); p.rect(3, 13, 7, 1, GD); });
  icon('lightning', (p) => { p.poly([10, 1, 4, 9, 7.6, 9, 5, 15, 12.4, 6.6, 8.8, 6.6, 12, 1], '#f6d72f'); p.line(9, 2, 5, 8, '#fffbd0'); p.line(9, 9, 6, 13, '#b8862f'); });
  icon('revelation', (p) => { dotted(p, 1, 1, 14, 14, 1, RW, RM); eye(p, 8, 8); });
  icon('blink', (p) => { diamond(p, 4, 11, 3, 0); p.px(4, 11, SPELL_INK.blink[1]); diamond(p, 11, 4, 3, 3); });
  icon('echo', (p) => twoOfHim(p, 0, 14));
  // The bolt of cold is a flake too.
  reg['shot:frost'] = { w: 8, h: 8, frames: 2, paint: (p, f) => { const c = '#ffffff', b = '#a9dcef'; for (let i = -3; i <= 2; i++) { if (f) { p.px(4 + i, 4 + i, b); p.px(3 - i, 4 + i, b); p.px(4 + (i > 1 ? 1 : i), 4, c); } else { p.px(4 + i, 4, c); p.px(4, 4 + i, c); if (Math.abs(i) < 3) { p.px(4 + i, 4 + i, b); p.px(4 + i, 4 - i, b); } } } p.px(4, 4, c); p.outline('#35527a'); } };

  // ================================================================ COATS
  // An armoured enemy wears its weakness. `en:<id>` has the coat on; `en:<id>:bare` is the body once it is off.
  for (const [id, e] of Object.entries(ENEMIES)) {
    const coat = (e.armor ?? (e.riftShield ? 'rift' : ''));
    if (!coat || !(coat in COATS)) continue;
    const big = !!e.size && (e.size[0] > 16 || e.size[1] > 16), n = big ? 24 : 16;
    const colors = e.colors ?? (['#7fb86a', '#37694a', '#c2d98a'] as const);
    reg[`en:${id}`] = { w: n, h: n, frames: 2, paint: (p, f) => { paintEnemy(p, e.body ?? 'blob', colors, f); COATS[coat]!(p, f); } };
    reg[`en:${id}:bare`] = { w: n, h: n, frames: 2, paint: (p, f) => paintEnemy(p, e.body ?? 'blob', colors, f) };
  }
}

/** A six-armed flake with barbs. */
function flake(p: Pix, cx: number, cy: number, r: number, broken = false): void {
  const [d, m, l] = SPELL_INK.frost;
  for (let i = -r; i <= r; i++) {
    if (broken && Math.abs(i) < 3) continue;
    p.px(cx, cy + i, l);
    const y = Math.round(i / 2); p.px(cx + i, cy + y, Math.abs(i) > r - 2 ? m : l); p.px(cx + i, cy - y, Math.abs(i) > r - 2 ? m : l);
  }
  if (r >= 4 && !broken) for (const s of [-1, 1]) { p.px(cx - 1, cy + s * (r - 1), m); p.px(cx + 1, cy + s * (r - 1), m); p.px(cx - 2, cy + s * r, d); p.px(cx + 2, cy + s * r, d); for (const t of [-1, 1]) { p.px(cx + t * (r - 1), cy + s * Math.round(r / 2) + s * -2, m); p.px(cx + t * (r - 2), cy + s * (Math.round(r / 2) + 1), m); } }
}

const solidAt = (p: Pix, x: number, y: number): boolean => { const c = p.get(x, y); return c != null && c.length === 7; };
function lumOf(hex: string): number { const n = parseInt(hex.slice(1), 16); return (((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255; }
/** The box of what is painted. */
function box(p: Pix): [number, number, number, number] {
  let x0 = p.w, y0 = p.h, x1 = 0, y1 = 0;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (solidAt(p, x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return [x0, y0, x1, y1];
}

const COATS: Record<string, (p: Pix, f: number) => void> = {
  // dry, straw-coloured bark standing off in spines with burnt points
  flame: (p, f) => {
    const [x0, y0, x1, y1] = box(p);
    const src = p.d.slice();
    p.map((x, y, c) => { if (c.length !== 7 || y > y1 - 2 || (y >= y0 + 2 && y < y0 + 6)) return undefined; if (lumOf(c) < 0.16) return undefined; return x % 3 === 0 ? STRAWD : (x + (y >> 2)) % 3 === 1 ? STRAWL : STRAW; });
    for (let y = y0 + 1; y < y1 - 2; y += 3) { for (let x = x0; x <= x1; x++) if (src[y * p.w + x]) { for (let i = 1; i < 3; i++) p.px(x - i, y - i + 1, i === 2 ? CHAR : STRAWL); break; } for (let x = x1; x >= x0; x--) if (src[y * p.w + x]) { for (let i = 1; i < 3; i++) p.px(x + i, y - i + 1, i === 2 ? CHAR : STRAWL); break; } }
    for (let x = x0 + 2; x < x1; x += 3) for (let y = 0; y < p.h; y++) if (src[y * p.w + x]) { p.px(x, y - 1, STRAWL); p.px(x, y - 2, CHAR); break; }
    // a ragged hem, singed
    for (let x = x0; x <= x1; x++) { const h = [0, 2, 1, 3][(x + 1) % 4]!; for (let i = 0; i < h; i++) if (solidAt(p, x, y1 - 2 - i)) p.px(x, y1 - 2 - i, i === h - 1 ? CHAR : '#4a3426'); }
    p.px(f ? x1 : x1 - 1, f ? 0 : 2, '#f1863a'); p.px(f ? x1 : x1 - 1, f ? 1 : 3, '#ffd070');
  },
  // soaked: water lies over the top of its dark shell, runs down in long drips and drops off into the puddle round its feet
  frost: (p, f) => {
    // sit it lower, to make room for the drops: two rows of plain shell are left out
    const src = p.d.slice(), W = p.w;
    p.d.fill(null);
    for (let y = 0, to = 2; y < p.h; y++) { if (y === 6 || y === 8) continue; for (let x = 0; x < W; x++) if (to < p.h) p.d[to * W + x] = src[y * W + x]!; to++; }
    const [x0, y0, x1] = box(p);
    const DEEP = '#235578', MID = '#4a9ad0', PALE = '#a9dcef';
    // the puddle: it lies over its feet, so that it is seen to stand in it, and one ring spreads
    for (let y = p.h - 5; y < p.h; y++) for (let x = 0; x < W; x++) {
      const e = Math.hypot((x + 0.5 - W / 2) / (W / 2), (y + 0.5 - (p.h - 2.5)) / 2.6);
      if (e < 1 && (y >= p.h - 3 || !solidAt(p, x, y))) p.px(x, y, e > 0.88 ? DEEP : Math.abs(e - (f ? 0.72 : 0.45)) < 0.12 ? '#ffffff' : MID);
    }
    // the sheet over the top: three long drips with the shell showing between them, each ending in a round drop
    const long = f ? [[x0 + 2, 7], [Math.round((x0 + x1) / 2), 5], [x1 - 3, 8]] : [[x0 + 2, 6], [Math.round((x0 + x1) / 2), 7], [x1 - 3, 5]];
    for (let x = x0 + 1; x < x1; x++) {
      let from = y0;
      while (from < p.h - 5 && !solidAt(p, x, from)) from++;
      const drip = long.find(([c]) => x === c || x === c! + 1), end = Math.min(p.h - 4, from + (drip ? drip[1]! : 2));
      for (let y = from; y < end; y++) p.px(x, y, y === from ? '#ffffff' : drip && x === drip[0] && y >= end - 2 ? '#ffffff' : drip ? MID : PALE);
    }
    // drops shaken off it, well clear of the body
    const bead = (x: number, y: number): void => { p.px(x, y, '#ffffff'); p.px(x + 1, y, MID); p.px(x, y + 1, MID); p.px(x + 1, y + 1, DEEP); };
    if (f) { bead(2, 1); bead(W - 4, 0); } else { bead(0, 4); bead(W - 2, 3); }
  },
  // iron slabs that float just off its back, with a pebble or two
  telekinesis: (p, f) => {
    const [x0, y0, x1] = box(p), o = f ? -1 : 0, [d, m, l] = SPELL_INK.telekinesis;
    const n = new Pix(p.w, p.h), t = Math.max(0, y0 - 2);
    for (const [x, y, w] of [[x0 + 1, t + 1 + (f ? 1 : 0), 5], [x1 - 5, t + 1 - (f ? 0 : 1) + 1, 5]] as const) { n.rect(x, y + o, w, 3, IRON); n.rect(x, y + o, w, 1, IRONL); n.rect(x, y + o + 2, w, 1, IROND); n.px(x + 1, y + o + 1, '#ececf4'); }
    rim(n);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const c = n.get(x, y); if (c) p.px(x, y, c); }
    for (let x = x0; x <= x1; x++) for (let y = t + 4; y < t + 7; y++) if (!n.get(x, y) && n.get(x, y - 1)) p.px(x, y, m); // light in the gap
    for (const [x, y] of [[f ? 0 : p.w - 2, 9], [f ? p.w - 2 : 0, 6]] as const) { p.rect(x, y, 2, 2, m); p.px(x, y, l); p.px(x + 1, y + 1, d); }
  },
  // loose cloth: strips that stream off it to one side
  gale: (p, f) => {
    const [x0, y0, x1, y1] = box(p), [d, m, l] = SPELL_INK.gale;
    p.map((x, y, c) => (c.length === 7 && lumOf(c) > 0.14 && y > y0 + 5 && y < y1 - 1 ? ((y + (x >> 2)) % 3 === 0 ? '#8fa89a' : (y + (x >> 2)) % 3 === 1 ? '#e4eee0' : '#c4d4c4') : undefined));
    for (const [y, len] of [[y0 + 2, 6], [y0 + 6, 5], [y0 + 10, 6]] as const) for (let i = 0; i < len; i++) { const yy = y + [0, -1, -1, 0, 1, 1, 0][(i + f * 2) % 7]!; const x = x1 - 1 + i; p.px(x, yy, i % 2 ? m : l); p.px(x, yy + 1, d); }
    for (let x = x0 + 1; x < x1; x += 3) p.px(x, y1 - 1 + ((x + f) % 2), '#e4eee0');
  },
  // it carries a coil on its back: the same knob and rings as the coils in the rooms, over a squat dark body
  lightning: (p, f) => {
    // sit it lower, to make room for the coil: rows of the plain body are left out, never the eyes or the feet
    const [, top, , low] = box(p), src = p.d.slice(), W = p.w, ink = p.h - 1 - low;
    let left = Math.max(0, 7 - top);
    p.d.fill(null);
    for (let y = low, to = low; y >= 0; y--) { if (left > 0 && y < low - 1 && y >= top + 5) { left--; continue; } for (let x = 0; x < W; x++) p.d[to * W + x] = src[y * W + x]!; to--; }
    for (let y = p.h - ink; y < p.h; y++) for (let x = 0; x < W; x++) p.d[y * W + x] = src[y * W + x]!; // its shadow stays where it was
    const [x0, y0, x1] = box(p), cx = Math.round((x0 + x1) / 2), base = y0 + 1;
    const c = new Pix(W, p.h);
    for (let y = base, i = 0; y > base - 6; y--, i++) { if (i % 2) c.rect(cx - 3, y, 7, 1, '#4a2a1c'); else { c.rect(cx - 4, y, 9, 1, COP); c.rect(cx - 4, y, 3, 1, COPL); c.px(cx + 4, y, COPD); } }
    c.rect(cx - 1, base - 7, 3, 2, COP); c.px(cx - 1, base - 7, '#ffe0bc'); c.px(cx, base - 7, COPL);
    rim(c);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < W; x++) { const v = c.get(x, y); if (v) p.px(x, y, v); }
    // a spark jumps from the knob, first one way and then the other, and dies
    const t = Math.max(1, base - 6);
    zig(p, f ? [[cx + 3, t], [cx + 4, t - 1], [cx + 5, t + 2], [cx + 6, t]] : [[cx - 3, t], [cx - 4, t - 1], [cx - 5, t + 2], [cx - 6, t]], false);
  },
  // half of it is only an outline
  revelation: (p, f) => {
    const src = p.d.slice(), at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < p.w && y < p.h && src[y * p.w + x] != null && src[y * p.w + x]!.length === 7;
    const cut = p.w / 2 + (f ? 1 : -1);
    p.map((x, y, c) => (c.length !== 7 ? undefined : x + Math.round(Math.sin(y * 1.3)) > cut ? null : x + 2 > cut && (x + y) % 2 ? null : undefined));
    for (let y = 0; y < p.h; y++) for (let x = Math.floor(cut); x < p.w; x++) if (at(x, y) && (!at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1)) && (x + y + f) % 3) p.px(x, y, (x + y) % 2 ? '#ffffff' : SPELL_INK.revelation[1]);
    sparkle(p, p.w - 4, f ? 4 : 10, 2);
  },
  // a tall shield in front with the near mark on it; the far mark shows behind his back
  blink: (p, f) => {
    const [x0, y0, x1] = box(p), y = y0 + 8;
    diamond(p, Math.min(p.w - 3, x1 + 1), y0 + 3, 2, f ? 3 : 0);
    const sx = x0 - 1; p.rect(Math.max(0, sx), y - 4, 8, 10, IROND); p.rect(Math.max(0, sx) + 1, y - 3, 6, 8, IRON); p.rect(Math.max(0, sx) + 1, y - 3, 6, 1, IRONL); p.rect(Math.max(0, sx) + 1, y - 3, 1, 8, IRONL);
    diamond(p, Math.max(0, sx) + 4, y + 1, 2, f ? 0 : 3);
  },
  // it is in two places, and neither is quite here
  rift: (p, f) => {
    const src = p.d.slice(), k = f ? 3 : 2, at = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < p.w && y < p.h && src[y * p.w + x] != null && src[y * p.w + x]!.length === 7;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (!at(x, y)) { if (at(x + k, y)) p.px(x, y, TORN[0]); else if (at(x - k, y)) p.px(x, y, TORN[1]); }
  },
};
