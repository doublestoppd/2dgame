// Forgotten Mines: its creatures and what they leave.
import { K, type Pix } from '../draw';
import { daze, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

const DUST = '#c9b08a';
const FLAME = ['#fff6c0', '#ffcf5a', '#f1783a'] as const;

// ---------------------------------------------------------------- Powder Tick
const KEG = tone('#9a643a');
const IRON = '#8f98a8';
const TICK = tone('#b8744c');
/** A powder keg, 13 x 11, its upper left corner at (x, y), its wick up behind like a tail. */
function keg(p: Pix, x: number, y: number, tilt = 0): void {
  p.poly([x + 1, y + 1, x + 4, y - tilt, x + 12, y - tilt, x + 14, y + 4 - tilt, x + 13, y + 9 - tilt, x + 10, y + 11, x + 2, y + 11, x, y + 6], KEG.b);
  p.poly([x + 3, y + 1, x + 11, y + 1 - tilt, x + 13, y + 3 - tilt, x + 1, y + 4], KEG.l);
  p.poly([x + 1, y + 8, x + 13, y + 7 - tilt, x + 10, y + 11, x + 2, y + 11], KEG.d);
  for (const u of [3, 10]) { p.line(x + u, y + 1 - (u > 5 ? tilt : 0), x + u, y + 10, IRON); p.px(x + u, y + 2 - (u > 5 ? tilt : 0), '#dfe6ee'); }
  p.line(x + 6, y + 2, x + 6, y + 9, KEG.d); p.line(x + 8, y + 2, x + 8, y + 9, KEG.dd);
}
/** The wick from (x, y) up with a curl; what is left of it, 0 to 1. `lit`: a spark at its end. */
function wick(p: Pix, x: number, y: number, left: number, lit: number): () => void {
  const pts = [[0, 0], [1, -1], [2, -2], [2, -3], [2, -4], [1, -5], [0, -5], [-1, -4]] as const;
  const n = Math.max(1, Math.round(pts.length * left));
  for (let i = 0; i < n; i++) p.px(x + pts[i]![0], y + pts[i]![1], '#e8dcc0');
  const [u, v] = pts[n - 1]!;
  return () => {
    if (!lit) return;
    const [a, b] = [x + u, y + v];
    p.rect(a, b, 1, 1, '#ffffff');
    for (const [i, j] of lit % 2 ? [[-1, 0], [1, 0], [0, -1], [0, 1], [2, -2], [-2, -1]] : [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -3], [3, 0]]) p.px(a + i!, b + j!, FLAME[(i! + j! + 6) % 2 ? 1 : 2]);
  };
}

// ----------------------------------------------------------------- Lamp Mole
const FUR = tone('#6b5a6a');
const HAT = tone('#c09a48');
const PAW = '#f0d0b8';
const SOIL = tone('#80603e');
const LAMP = '#ffd25a';
function pick(p: Pix, x: number, y: number, up: boolean): void {
  if (up) { p.line(x, y, x, y - 9, '#a87748'); p.line(x - 4, y - 6, x - 1, y - 9, '#c0ccd6'); p.line(x, y - 9, x + 3, y - 6, '#8a97a6'); p.px(x, y - 10, '#c0ccd6'); }
  else { p.line(x, y, x - 6, y + 5, '#a87748'); p.line(x - 9, y + 1, x - 6, y + 6, '#c0ccd6'); p.line(x - 6, y + 6, x - 2, y + 8, '#8a97a6'); }
}
/** The helmet with its lamp; (x, y) = the left end of its rim. */
function helmet(p: Pix, x: number, y: number): void {
  p.poly([x + 1, y, x + 3, y - 6, x + 13, y - 6, x + 15, y], HAT.b);
  p.poly([x + 1, y, x + 3, y - 6, x + 6, y - 6, x + 5, y], HAT.l);
  p.poly([x + 11, y - 6, x + 13, y - 6, x + 15, y, x + 12, y], HAT.d);
  p.rect(x, y, 16, 1, HAT.d); p.rect(x, y, 6, 1, HAT.l);
}
const lampAt = (p: Pix, x: number, y: number, on: boolean, bright = false): void => { p.rect(x, y, 4, 3, K); p.rect(x, y, 3, 3, on ? (bright ? '#ffffff' : LAMP) : '#6a6270'); if (on) p.px(x, y, '#ffffff'); };
/** Earth thrown up. */
function soil(p: Pix, x: number, y: number, r: number, h: number): void { p.ell(x, y, r, h, SOIL.b); p.rect(x - r + 2, y - h + 1, r, 1, SOIL.l); for (const [u, v] of [[-0.5, 0.1], [0.3, -0.3], [0.6, 0.3], [-0.1, 0.4]] as const) p.rect(x + u * r, y + v * h, 2, 1, SOIL.dd); }

// --------------------------------------------------------------- Spike Dancer
const CRY = { b: '#7ac0d8', d: '#2f5a86', dd: '#1f3a60', l: '#d8f6ff', v: '#b48ae0', w: '#ffffff' };
/** A tall crystal on one point. `turn` 0 to 3: which of its faces are light; (x, y) its foot; `lean` moves its top. */
function dancer(p: Pix, x: number, y: number, turn: number, lean: number, arms: number): void {
  const t = [-3, -1, 1, 3][turn]!;
  const [mx, my] = [x + lean * 0.6, y - 16];
  const top = [x + lean, y - 25] as const;
  const w = turn === 0 || turn === 3 ? 5 : 5.6;
  // Four long faces, light on the left, that change places as it turns.
  p.poly([x, y + 1, mx - w, my, top[0], top[1], mx + w, my], CRY.b);
  p.poly([x, y + 1, mx - w, my, top[0], top[1], mx + t, my + 2], turn % 2 ? CRY.b : CRY.l);
  p.poly([x, y + 1, mx + t, my + 2, top[0], top[1], mx + w, my], CRY.d);
  p.poly([x, y + 1, mx + t, my + 2, mx + w, my], turn > 1 ? CRY.v : CRY.dd);
  p.line(mx + t, my + 2, top[0], top[1] + 1, CRY.w);
  // Two thin splinters for arms, held out by nothing.
  for (const s of [-1, 1]) { const ax = mx + s * (7.5 - Math.abs(t) * 0.5); const ay = my + 3 - arms * 5; p.poly([ax - 1, ay + 3, ax + s * (2 + arms) - 1, ay - 3 - arms * 2, ax + 1.5, ay + 2], s < 0 ? CRY.l : CRY.b); p.px(ax, ay, CRY.v); }
}
const line2 = (p: Pix, x: number, y: number, c = CRY.dd): void => { p.rect(x - 2, y, 2, 1, c); p.rect(x + 1, y, 2, 1, c); };

// ---------------------------------------------------------------- Cart Lurker
const CART = tone('#7a7e8a');
const RUST = '#a8683a';
const ORE = '#f0c050';
const HAIR = tone('#54404a');
/** A wheel with four spokes; `k` turns it. */
function wheel(p: Pix, x: number, y: number, k: number): void {
  p.ell(x, y, 3.6, 3.6, CART.dd); p.ell(x, y, 2.4, 2.4, CART.d);
  if (k % 2) { p.line(x - 2, y - 2, x + 1, y + 1, CART.l); p.line(x + 1, y - 2, x - 2, y + 1, CART.l); } else { p.line(x - 0.5, y - 2.5, x - 0.5, y + 1.5, CART.l); p.line(x - 2.5, y - 0.5, x + 1.5, y - 0.5, CART.l); }
}
function ores(p: Pix, x: number, y: number, w: number): void {
  for (let i = 0; i * 5 < w; i++) { const u = x + i * 5; const h = [4, 6, 5, 7, 4][i % 5]!; p.poly([u, y, u + 1, y - h + 1, u + 3, y - h, u + 6, y - h + 3, u + 6, y], i % 2 ? '#6a5a50' : '#806a58'); p.rect(u + 2, y - h + 1, 2, 1, '#b39a80'); }
}
const glints = (p: Pix, x: number, y: number, w: number): void => { for (let i = 0; i * 5 < w; i++) { const h = [4, 6, 5, 7, 4][i % 5]!; p.px(x + i * 5 + 3, y - h + 3, ORE); p.px(x + i * 5 + 4, y - h + 3, i % 2 ? ORE : '#fff0b0'); } };
/** The cart from the side. (x, y) = the upper left corner of its box. */
function box(p: Pix, x: number, y: number, tip = 0): void {
  p.poly([x, y + tip, x + 25, y - tip, x + 22, y + 9 - tip, x + 4, y + 9], CART.b);
  p.poly([x, y + tip, x + 6, y + tip, x + 8, y + 9, x + 4, y + 9], CART.l);
  p.poly([x + 19, y - tip, x + 25, y - tip, x + 22, y + 9 - tip, x + 18, y + 9 - tip], CART.d);
  p.line(x - 1, y + tip, x + 25, y - tip, CART.ll); p.line(x - 1, y + 1 + tip, x + 25, y + 1 - tip, CART.d);
  for (const [u, v] of [[9, 4], [10, 5], [15, 7], [16, 3], [11, 4]] as const) p.px(x + u, y + v, RUST);
  for (const u of [8, 13, 18]) p.px(x + u, y + 7 - (u > 14 ? tip : 0), CART.ll);
}
const legsOf = (p: Pix, y: number, xs: readonly number[], n: number, k: number): void => { xs.forEach((x, i) => { const o = (i + k) % 2 ? 1 : -1; p.line(x, y, x + o * 2, y + n - 2, HAIR.l); p.line(x + o * 2, y + n - 2, x + o * 3, y + n, HAIR.b); p.line(x + 1, y, x + 1 + o * 2, y + n - 2, HAIR.d); }); };
const glare = (p: Pix, x: number, y: number, gap = 4): void => { for (const u of [0, gap]) { p.rect(x + u, y, 2, 2, LAMP); p.px(x + u, y + 1, '#ffffff'); } };

// ------------------------------------------------------------------- Ironback
const PL = tone('#5b6278');
const SK = tone('#c98f6a');
const VIO = '#a06be8';
const VIOL = '#e0c2ff';
/** One iron plate, floating: a dark slab with a bright upper edge. */
function slab(p: Pix, x: number, y: number, w: number, h = 7): void {
  p.poly([x, y + 1, x + 2, y - 1, x + w - 1, y - 1, x + w + 1, y + 2, x + w, y + h - 1, x, y + h - 1], PL.b);
  p.rect(x + 1, y - 1, w - 2, 1, PL.ll); p.rect(x, y + 1, 1, h - 3, PL.l); p.rect(x + w - 1, y + 2, 1, h - 3, PL.dd); p.rect(x + 1, y + h - 2, w - 1, 1, PL.d); p.px(x + 2, y + 2, PL.ll); p.px(x + w - 3, y + h - 4, PL.dd);
}
const PLATES = [[9, 7, 6], [14, 5, 7], [20, 6, 6], [25, 10, 5]] as const;
function ironback(p: Pix, q: string, bare: boolean): () => void {
  const y0 = 8; // (room above it for the plates when they rise)
  if (q === 'attack' || q === 'attack2') {
    const r = q === 'attack2' ? 0.45 : 0;
    if (bare) { p.ball(18, 12 + y0, 6.4, 6, SK.b, SK.d, SK.l); p.line(13, 11 + y0, 20, 8 + y0, SK.d); p.line(14, 14 + y0, 22, 11 + y0, SK.d); return () => { p.px(26, 18 + y0, DUST); p.rect(28, 16 + y0, 3, 1, DUST); }; }
    p.ball(18, 11 + y0, 8.6, 8, PL.b, PL.dd, PL.l);
    for (let a = 0; a < 7; a++) { const [x, y] = [18 + Math.cos(a * 0.9 + r) * 5.4, 11 + y0 + Math.sin(a * 0.9 + r) * 5]; p.rect(x - 1, y - 1, 3, 2, PL.d); p.px(x - 1, y - 1, PL.ll); }
    return () => { p.rect(17, 10 + y0, 2, 2, VIO); p.px(17, 10 + y0, VIOL); for (const [x, y] of [[28, 18], [31, 16], [29, 14]] as const) p.rect(x, y + y0, 3, 1, DUST); };
  }
  const curl = q === 'wind';
  const low = q === 'hurt' || q === 'dizzy';
  const w = q === 'walk' ? 1 : 0;
  const dy = y0 + (low ? 2 : 0);
  for (const [x, k] of [[11, -w], [14, w], [21, -w], [24, w]] as const) p.rect(x + k, 15 + y0, 2, 4, SK.d);
  p.poly([26, 11 + dy, 33, 16 + y0, 33, 18 + y0, 24, 16 + y0], SK.b);
  p.ball(18, 13 + dy, 8.4, low ? 3.6 : 4.4, SK.b, SK.d, SK.l);
  // Its long head; before it rolls up it tucks the head to its belly.
  if (curl) { p.poly([12, 10 + dy, 7, 11 + dy, 5, 15 + dy, 8, 18 + dy, 13, 16 + dy], SK.b); p.poly([11, 10 + dy, 7, 11 + dy, 6, 13 + dy, 10, 12 + dy], SK.l); }
  else { p.poly([11, 9 + dy, 7, 9 + dy, 2, 13 + dy, 3, 15 + dy, 8, 14 + dy, 12, 15 + dy], SK.b); p.poly([10, 9 + dy, 7, 9 + dy, 3, 13 + dy, 8, 12 + dy], SK.l); p.px(9, 7 + dy, SK.b); p.px(10, 7 + dy, SK.b); p.px(10, 8 + dy, SK.b); }
  const face = (): void => {
    if (curl) { p.rect(8, 13 + dy, 2, 1, K); return; }
    if (q === 'dizzy') { daze(p, 5, 10 + dy); for (const [x, y] of [[2, 6], [8, 4], [13, 6]] as const) { p.px(x, y + dy - 2, '#ffd25a'); p.px(x + 1, y + dy - 2, WHITE); } }
    else if (low) p.rect(6, 11 + dy, 2, 1, K);
    else if (bare) { p.rect(6, 9 + dy, 2, 3, WHITE); p.px(6, 11 + dy, K); p.px(6, 8 + dy, K); }
    else { p.px(7, 11 + dy, K); p.px(7, 10 + dy, K); }
    p.px(2, 13 + dy, K);
  };
  if (bare) { p.line(14, 10 + dy, 14, 14 + dy, SK.d); p.line(19, 9 + dy, 19, 14 + dy, SK.d); p.line(23, 10 + dy, 23, 14 + dy, SK.d); return () => { face(); p.rect(28, 13 + dy, 1, 1, SK.dd); }; }
  if (q === 'rise') {
    // All of them high above it, their shadow already on its back.
    for (const [x, y, n] of [[3, 3, 7], [11, 1, 8], [20, 1, 8], [28, 4, 6]] as const) slab(p, x, y, n);
    return () => { face(); for (const x of [5, 9, 14, 18, 23, 27, 31]) { p.px(x, 11, VIO); p.px(x, 13, VIOL); } };
  }
  const lift = curl ? 0 : low ? -1 : 1;
  PLATES.forEach(([x, y, n], i) => { if (q === 'throw' && i === 0) return; if (q === 'less' && i === 0) return; slab(p, x + 1, y - lift + dy - (curl ? 1 : 0), n); });
  // One of them stands on its edge in front of it and spins.
  if (q === 'throw') { p.poly([5, 1, 9, 0, 11, 5, 9, 11, 5, 11, 3, 6], PL.b); p.line(5, 1, 3, 6, PL.ll); p.line(3, 6, 5, 10, PL.l); p.line(9, 1, 10, 6, PL.dd); p.rect(6, 4, 2, 3, PL.d); }
  return () => {
    for (let x = 11; x < 28; x++) { const y = 12 - lift + dy + (x > 25 ? 3 : 0); if (p.get(x, y)) p.px(x, y, x % 3 ? VIO : VIOL); }
    face();
    for (const [x, y] of [[8, 19], [16, 18], [28, 9]] as const) p.px(x, y + y0, VIO);
    if (q === 'throw') { p.px(1, 3, VIOL); p.px(13, 2, VIOL); p.px(2, 10, VIO); p.px(12, 9, VIO); p.px(7, 13, VIOL); }
  };
}

// --------------------------------------------------------------- Mine Lantern
const LA = tone('#626880');
const GLASS = '#3a3440';
/** A storm lantern on a broken chain. `lid`: 0 shut, 1 a slit, 2 open. `sway` moves the chain. */
function lantern(p: Pix, q: string): () => void {
  const lid = q === 'shut' || q === 'blink' || q === 'hurt' ? 0 : q === 'half' ? 1 : q === 'open' ? 3 : 2;
  const s = q === 'swing' ? 2 : q === 'swing2' ? -2 : 0;
  const y = q === 'hurt' ? 11 : 9;
  // Three links that hold on to nothing.
  for (const [x, v] of [[11 + s, 0], [11 + s * 0.6, 3]] as const) { p.rect(x - 1, v, 3, 1, '#7a3a34'); p.px(x - 1, v + 1, '#7a3a34'); p.px(x + 1, v + 1, '#a8564a'); p.rect(x - 1, v + 2, 3, 1, '#7a3a34'); }
  p.line(8, y, 9, y - 3, LA.l); p.line(9, y - 3, 13, y - 3, LA.l); p.line(13, y - 3, 14, y, LA.d);
  // Roof, foot, glass, bars.
  p.poly([4, y + 3, 8, y - 1, 14, y - 1, 18, y + 3], LA.b); p.poly([4, y + 3, 8, y - 1, 10, y - 1, 8, y + 3], LA.ll); p.poly([14, y - 1, 18, y + 3, 14, y + 3, 12, y - 1], LA.d);
  p.poly([5, y + 3, 17, y + 3, 18, y + 12, 4, y + 12], lid ? '#ffe9a0' : GLASS);
  p.rect(3, y + 12, 16, 3, LA.b); p.rect(3, y + 12, 6, 1, LA.ll); p.rect(3, y + 14, 16, 1, LA.dd); p.rect(6, y + 15, 10, 1, LA.d);
  p.rect(4, y + 3, 1, 9, LA.l); p.rect(17, y + 3, 1, 9, LA.dd);
  return () => {
    const e = y + 4;
    if (lid === 0) {
      // The iron lid: only a slit of light under it.
      p.rect(6, e, 10, 6, LA.d); p.rect(6, e, 10, 1, LA.l); p.rect(6, e + 3, 10, 1, LA.dd); p.rect(7, e + 6, 8, 1, q === 'hurt' ? '#a8564a' : '#ffd070');
      if (q === 'hurt') { p.line(8, e + 1, 12, e + 5, K); p.line(13, e + 1, 11, e + 3, K); }
    } else {
      p.ell(11, e + 3.5, 4.6, 3.8, '#fff6d0'); p.ell(11, e + 3.5, 2.6, 2.8, '#e08a3a'); p.rect(10, e + 2, 2, 4, K); p.px(9, e + 1, '#ffffff');
      if (lid === 1) { p.rect(5, e - 1, 12, 4, LA.d); p.rect(5, e + 2, 12, 1, LA.l); }
      if (lid === 2) p.rect(6, e - 1, 10, 1, LA.d);
      if (lid === 3) { p.ell(11, e + 3.5, 5.6, 4.6, '#ffffff'); p.ell(11, e + 3.5, 2.2, 2.6, '#ffcf5a'); p.rect(10, e + 3, 2, 2, K); for (const [x, v] of [[1, e + 3], [20, e + 3], [2, e - 1], [19, e - 1], [2, e + 8], [19, e + 8]] as const) p.rect(x, v, 2, 1, '#ffe9a0'); }
    }
    for (const x of [7, 14]) p.rect(x, y + 3, 1, 9, lid === 3 ? '#8a90a0' : LA.dd);
  };
}

export const FOES: FoePainter[] = [
  {
    id: 'd03_tunnel_mite', w: 28, h: 26, shadow: 8,
    poses: ['rest', 'walk', 'look', 'lit', 'lit2', 'swell', 'sneeze', 'bare', 'bare2', 'bare_wind', 'bare_bite', 'bare_hurt', 'hurt'],
    paint(p, q) {
      const bare = q.startsWith('bare');
      const k = q === 'walk' || q === 'bare2' || q === 'lit2' ? 1 : 0;
      const hurt = q === 'hurt' || q === 'bare_hurt';
      const up = q === 'bare_wind' ? -1 : 0;
      // Six thin legs under a flat body, its head to the left.
      [6, 10, 14, 18].forEach((x, i) => { const o = i < 2 ? -1 : 1; const s = (i + k) % 2 ? 1 : 0; p.line(x + 1, 21, x + 1 + o * 2, 22 - s, TICK.l); p.line(x + 1 + o * 2, 22 - s, x + 1 + o * 3, 25 - s, TICK.b); });
      p.ball(13, 20 + (hurt ? 1 : 0), bare ? 8.4 : 7.4, bare ? 3.8 : 3, TICK.b, TICK.d, TICK.l);
      const hx = q === 'bare_bite' ? 3 : q === 'sneeze' ? 7 : 5;
      p.ball(hx, 19 + up + (hurt ? 1 : 0), 3.6, 3.2, TICK.b, TICK.d, TICK.l);
      if (bare) {
        // Two pale marks where the straps were.
        for (const x of [11, 16]) p.line(x, 17, x + 1, 22, '#c98a6a');
        if (q === 'bare_wind') { p.line(2, 17, 0, 14, TICK.ll); p.line(6, 16, 7, 13, TICK.ll); }
        if (q === 'bare_bite') { p.line(0, 18, 2, 17, TICK.ll); p.line(0, 21, 2, 21, TICK.ll); }
      }
      const post: (() => void)[] = [];
      if (!bare) {
        const fat = q === 'swell' ? 1 : 0;
        const t = q === 'sneeze' ? 3 : 0;
        keg(p, 7 - fat, 7 - fat + (hurt ? 1 : 0) - (q === 'sneeze' ? 2 : 0), t);
        if (fat) { p.rect(6, 12, 1, 5, KEG.l); p.rect(21, 9, 1, 7, KEG.d); }
        // Two straps hold it.
        if (q !== 'sneeze') for (const x of [9, 17]) p.line(x, 17, x, 20, '#e8dcc0'); else { p.line(9, 17, 6, 14, '#e8dcc0'); p.line(17, 17, 21, 19, '#e8dcc0'); }
        const lit = q === 'lit' || q === 'swell' ? 1 : q === 'lit2' || q === 'sneeze' ? 2 : 0;
        post.push(wick(p, 20, 8 - fat - t, q === 'swell' ? 0.3 : q === 'sneeze' ? 0.4 : lit ? 0.75 : 1, lit));
        // (The fire shines on its lid.)
        if (q === 'lit' || q === 'lit2') post.push(() => { p.rect(15, 7, 4, 2, q === 'lit' ? FLAME[1] : FLAME[2]); p.rect(12, 7, 3, 1, FLAME[2]); p.px(19, 9, FLAME[1]); p.px(17, 5, FLAME[0]); });
        if (q === 'swell') post.push(() => { p.rect(9, 8, 9, 8, '#fff0c0'); p.rect(11, 9, 4, 5, '#ffffff'); });
      }
      return () => {
        for (const f of post) f();
        const e = 17 + up + (hurt ? 2 : 0);
        if (hurt) { p.rect(hx - 3, e + 1, 2, 1, K); p.rect(hx + 1, e + 1, 2, 1, K); return; }
        const wide = q !== 'rest' && q !== 'walk';
        // (It looks at its own wick in horror.)
        for (const x of [hx - 3, hx + 1]) { p.rect(x, e, 2, wide ? 3 : 2, WHITE); p.px(x + (q === 'look' || q.startsWith('lit') || q === 'swell' ? 1 : 0), e + (q === 'look' || q.startsWith('lit') ? 0 : 1), K); }
        if (wide) p.rect(hx - 1, e + 4, 2, 1, K);
      };
    },
  },
  {
    id: 'd03_gloom_bat', w: 26, h: 26, shadow: 7, noShadow: ['hidden', 'dig', 'dig2', 'mound', 'mound2', 'up'],
    poses: ['rest', 'walk', 'hidden', 'ring', 'dig', 'dig2', 'up', 'throw', 'empty', 'empty2', 'blind', 'hurt', 'mound', 'mound2'],
    paint(p, q) {
      if (q === 'mound' || q === 'mound2') { const k = q === 'mound2' ? 1 : 0; soil(p, 13, 22, 8, 3); p.poly([7, 21, 11 + k, 16, 16 - k, 17, 19, 21], SOIL.b); p.rect(10 + k, 17, 3, 1, SOIL.l); return () => { for (const [x, y] of [[4, 18], [21, 17], [8, 14], [17, 13]] as const) p.rect(x, y - k * 2, 2, 2, k ? SOIL.b : SOIL.l); }; }
      if (q === 'hidden') { soil(p, 13, 22, 8, 3); helmet(p, 5, 21); return () => { lampAt(p, 11, 17, true); }; }
      if (q === 'dig' || q === 'dig2') {
        // Head down, its behind in the air, earth flying.
        const k = q === 'dig2' ? 1 : 0;
        soil(p, 13, 22, 9, 3); p.ball(13, 16 + k, 6.4, 6, FUR.b, FUR.d, FUR.l); p.rect(8 - k, 8 + k, 3, 4, PAW); p.rect(15 + k, 8 + k, 3, 4, PAW); p.rect(12, 9 + k, 2, 3, '#f0a0a0');
        return () => { for (const [x, y] of k ? [[2, 14], [5, 8], [21, 12], [23, 17]] : [[1, 18], [3, 11], [20, 7], [24, 14]]) p.rect(x!, y!, 2, 2, SOIL.l); };
      }
      const up = q === 'up';
      const dy = q === 'walk' || q === 'empty2' ? 1 : q === 'hurt' ? 4 : up ? -1 : 2;
      const s = q === 'walk' || q === 'empty2' ? 1 : 0;
      if (up) soil(p, 13, 23, 10, 3); else { p.rect(8 - s, 22, 4, 3, PAW); p.rect(14 + s, 22, 4, 3, PAW); }
      p.ball(13, 16 + dy, 7, q === 'hurt' ? 4.6 : 6, FUR.b, FUR.d, FUR.l);
      helmet(p, 5, 11 + dy);
      const paw = (x: number, y: number): void => { p.rect(x, y, 3, 4, PAW); };
      if (q === 'throw') { pick(p, 21, 12, true); paw(20, 11); paw(3, 15); }
      else if (up) { pick(p, 13, 3 + 3, true); p.rect(11, 5, 5, 3, PAW); paw(3, 12); paw(20, 12); }
      else if (q === 'blind') { p.rect(6, 12 + dy, 6, 4, PAW); p.rect(14, 12 + dy, 6, 4, PAW); }
      else if (q === 'ring') { paw(2, 9 + dy); paw(21, 9 + dy); p.line(3, 5 + dy, 3, 9 + dy, '#a87748'); p.rect(2, 2 + dy, 3, 3, '#ffd25a'); }
      else if (q === 'empty' || q === 'empty2') { paw(3, 13 + dy); paw(20, 13 + dy); }
      else { paw(3, 13 + dy); paw(20, 12 + dy); if (q !== 'hurt') { p.line(21, 21, 23, 8, '#a87748'); p.line(19, 9, 23, 7, '#c0ccd6'); p.line(23, 7, 25, 10, '#8a97a6'); } }
      return () => {
        lampAt(p, 11, 7 + dy, q !== 'blind', up || q === 'throw');
        if (q === 'blind') { for (const x of [7, 9, 15, 17]) p.px(x, 13 + dy, '#c89a80'); p.rect(12, 17 + dy, 2, 1, K); return; }
        p.rect(11, 14 + dy, 4, 2, '#f0a0a0'); p.px(11, 14 + dy, WHITE);
        if (q === 'hurt') { p.rect(8, 14 + dy, 2, 1, K); p.rect(16, 14 + dy, 2, 1, K); return; }
        p.px(9, 13 + dy, K); p.px(16, 13 + dy, K); p.px(9, 14 + dy, K); p.px(16, 14 + dy, K);
        if (up || q === 'throw') p.rect(11, 17 + dy, 4, 2, K); p.rect(12, 17 + dy, 2, 1, WHITE);
      };
    },
  },
  {
    id: 'd03_shardling', w: 30, h: 30, shadow: 3, noShadow: ['tip', 'tip2'],
    poses: ['rest', 'turn1', 'turn2', 'turn3', 'bow', 'stamp', 'stand', 'fast', 'fast2', 'tip', 'tip2', 'hurt'],
    paint(p, q) {
      if (q === 'tip' || q === 'tip2') {
        // Lying on its side, rocking.
        const k = q === 'tip2' ? 1 : 0;
        p.poly([1, 26 - k, 17, 19, 28, 23 + k, 18, 28], CRY.b); p.poly([1, 26 - k, 17, 19, 28, 23 + k, 17, 23], CRY.l); p.poly([1, 26 - k, 17, 24, 28, 23 + k, 18, 28], CRY.d);
        p.poly([6, 20, 9, 14, 9, 20], CRY.l); p.poly([23, 18, 27, 13, 26, 19], CRY.b);
        return () => { p.line(3, 25 - k, 17, 23, CRY.w); daze(p, 18, 23); p.px(13, 15 - k, '#ffd25a'); p.px(18, 13 + k, '#ffd25a'); p.px(22, 15 - k, WHITE); };
      }
      if (q === 'fast' || q === 'fast2') {
        // Only streaks of light left of it.
        const k = q === 'fast2' ? 1 : 0;
        p.poly([15, 29, 8, 13, 15, 3, 22, 13], CRY.b); p.poly([15, 29, 8, 13, 15, 3, 13 + k * 3, 14], CRY.l); p.poly([15, 29, 19, 14, 22, 13], CRY.d);
        for (const [y, w] of [[10, 13], [14, 14], [18, 9], [6, 7]] as const) { p.rect(15 - w + k * 2, y + k, w * 2 - 4, 1, k ? CRY.w : CRY.l); }
        return () => { for (const [y, w] of [[8, 11], [16, 13], [21, 7]] as const) { p.rect(15 - w, y + k, 4, 1, CRY.v); p.rect(12 + w, y - k, 4, 1, CRY.w); } p.rect(10, 28, 3, 1, DUST); p.rect(18, 28, 3, 1, DUST); };
      }
      const turn = q === 'turn1' ? 1 : q === 'turn2' ? 2 : q === 'turn3' ? 3 : q === 'stamp' || q === 'stand' ? 1 : 0;
      const lean = q === 'bow' ? -7 : q === 'hurt' ? 5 : q === 'stamp' ? 1 : 0;
      const y = q === 'stamp' ? 25 : q === 'stand' ? 29 : 28;
      dancer(p, 15, y, turn, lean, q === 'stamp' ? 1 : q === 'stand' ? -0.4 : 0.1);
      return () => {
        if (q === 'hurt') { p.line(12, 8, 17, 14, CRY.dd); p.line(17, 14, 14, 18, CRY.dd); return; }
        if (q !== 'turn2') line2(p, 15 + lean * 0.7 + (turn === 1 ? -1 : 0), y - 18, q === 'stamp' ? CRY.w : CRY.dd);
        if (q === 'stamp') { p.rect(14, 26, 2, 3, CRY.w); for (const x of [8, 12, 17, 21]) p.px(x, 28, CRY.l); }
        if (q === 'stand') for (const [x, v] of [[8, 28], [11, 26], [19, 26], [22, 28]] as const) p.rect(x, v, 2, 1, CRY.l);
        if (turn === 0 && q === 'rest') { p.px(18, 6, CRY.w); p.px(17, 5, CRY.w); p.px(19, 5, CRY.w); p.px(18, 4, CRY.w); }
      };
    },
  },
  {
    // A mine cart, and somebody under it.
    id: 'd03_ore_beetle', w: 34, h: 28, shadow: 12,
    poses: ['rest', 'walk', 'hidden', 'peep', 'wind', 'run', 'run2', 'tip', 'stunned', 'light', 'light2', 'hurt', 'front', 'front_walk', 'front_wind', 'front_attack', 'front_stunned', 'back', 'back_walk', 'back_wind', 'back_attack', 'back_stunned'],
    paint(p, q) {
      if (q.endsWith('stunned')) {
        // On its back: wheels up, legs up, the ore on the floor.
        ores(p, 1, 27, 9); ores(p, 25, 27, 6);
        p.poly([5, 26, 28, 26, 25, 17, 8, 17], CART.d); p.poly([5, 26, 11, 26, 12, 17, 8, 17], CART.b); p.line(5, 26, 28, 26, CART.ll);
        p.ball(16, 15, 7, 4, HAIR.b, HAIR.d, HAIR.l);
        [10, 14, 18, 22].forEach((x, i) => { p.line(x, 13, x + (i < 2 ? -2 : 2), 9, HAIR.l); p.line(x + (i < 2 ? -2 : 2), 9, x + (i < 2 ? -1 : 1), 6, HAIR.b); });
        wheel(p, 6, 14, 0); wheel(p, 27, 14, 1);
        return () => { glints(p, 1, 27, 9); daze(p, 13, 14); daze(p, 18, 14); for (const [x, y] of [[8, 3], [16, 1], [24, 4]] as const) { p.px(x, y, '#ffd25a'); p.px(x + 1, y, WHITE); } };
      }
      const f = q.startsWith('front') ? 1 : q.startsWith('back') ? 2 : 0;
      if (f) {
        const run = q.endsWith('attack');
        const wind = q.endsWith('wind');
        const k = q.endsWith('walk') ? 1 : 0;
        const y = wind ? 5 : run ? 10 : 8 + k;
        ores(p, 8, y + 2, 16);
        if (y < 9) legsOf(p, y + 11, [10, 15, 20], 28 - y - 11, k);
        p.poly([5, y, 29, y, 26, y + 13, 8, y + 13], CART.b); p.poly([5, y, 10, y, 11, y + 13, 8, y + 13], CART.l); p.poly([24, y, 29, y, 26, y + 13, 23, y + 13], CART.d); p.rect(4, y - 1, 26, 2, CART.ll); p.rect(4, y + 1, 26, 1, CART.d);
        for (const [u, v] of [[13, 4], [14, 5], [19, 9], [20, 4], [12, 9]] as const) p.px(u, y + v, RUST);
        p.rect(5, 21, 3, 7, CART.dd); p.rect(26, 21, 3, 7, CART.dd); p.rect(6, 22 + (run ? 1 : 0), 1, 4, CART.l); p.rect(27, 22 + (run ? 1 : 0), 1, 4, CART.l);
        if (f === 1) p.rect(11, y + 9, 12, 5, K);
        return () => {
          glints(p, 8, y + 2, 16);
          if (f === 1) { glare(p, 13, y + 10, 6); if (wind || run) { p.line(12, y + 9, 15, y + 10, K); p.line(18, y + 10, 21, y + 9, K); } }
          else { p.rect(14, y + 5, 6, 1, CART.dd); p.rect(16, y + 4, 2, 4, CART.dd); }
          if (run) for (const [x, v] of [[2, 26], [30, 25], [1, 23], [32, 22]] as const) p.rect(x, v, 2, 1, '#ffcf5a');
        };
      }
      const light = q.startsWith('light');
      const wind = q === 'wind';
      const run = q === 'run' || q === 'run2';
      const k = q === 'walk' || q === 'run2' || q === 'light2' ? 1 : 0;
      const still = q === 'hidden' || q === 'peep';
      const y = wind ? 7 : run ? 11 : still ? 12 : q === 'hurt' ? 12 : 9 + (k ? 1 : 0);
      const tip = q === 'tip' ? 5 : 0;
      if (!light) ores(p, 9, y + 2 + (tip ? -2 : 0), 17);
      if (!still) { p.ball(15, y + 10, 8, 3.4, HAIR.b, HAIR.d, HAIR.l); legsOf(p, y + 10, [9, 14, 19, 23], 28 - y - 10, k); }
      box(p, 4 + (wind ? 2 : run ? -1 : 0), y, tip);
      // (On its legs the wheels hang in the air; as a cart, and when it runs, they stand on the floor.)
      const wy = still || run ? 24 : y + 12;
      wheel(p, 9 + (wind ? 2 : 0), wy, k); wheel(p, 24 + (wind ? 2 : 0), wy, k + 1);
      if (tip) { for (const [x, v] of [[1, 17], [3, 22], [0, 25]] as const) { p.rect(x, v, 3, 3, '#806a58'); p.px(x, v, '#b39a80'); } }
      return () => {
        if (!light) glints(p, 9, y + 2 + (tip ? -2 : 0), 17);
        if (still) { if (q === 'peep') glare(p, 13, 22, 4); return; }
        if (q === 'hurt') { p.rect(12, y + 11, 2, 1, WHITE); p.rect(16, y + 11, 2, 1, WHITE); return; }
        p.rect(4 + (wind ? 2 : 0), y + 10, 8, 3, K);
        glare(p, 5 + (wind ? 2 : 0), y + 10, 4);
        if (run) for (const [x, v] of [[28, 26], [31, 23], [29, 20]] as const) p.rect(x, v, 3, 1, '#ffcf5a');
        if (wind) for (const [x, v] of [[7, 27], [29, 27], [31, 25]] as const) p.rect(x, v, 2, 1, DUST);
      };
    },
  },
  {
    id: 'd03_plateback', w: 36, h: 28, shadow: 12, bare: true,
    poses: ['rest', 'walk', 'less', 'throw', 'rise', 'wind', 'attack', 'attack2', 'dizzy', 'hurt'],
    paint: (p, q, bare) => ironback(p, q, bare),
  },
  {
    id: 'd03_drift_eye', w: 22, h: 30, shadow: 6,
    poses: ['rest', 'swing', 'swing2', 'shut', 'half', 'open', 'blink', 'hurt'],
    paint: (p, q) => lantern(p, q),
  },
];

export const THINGS: ThingPainter[] = [
  // The keg alone; its wick burns in the last two pictures.
  { id: 'keg', w: 20, h: 20, frames: 4, paint(p, f) { keg(p, 2, 8); const post = wick(p, 15, 9, f < 2 ? 1 : 0.6, f < 2 ? 0 : f); return () => { post(); if (f === 3) p.rect(5, 11, 7, 5, '#fff0c0'); }; } },
  // A pick that turns in the air.
  { id: 'pickaxe', w: 16, h: 16, frames: 4, paint(p, f) { const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][f]!; const at = (u: number, v: number): [number, number] => [8 + u * c! - v * s!, 8 + u * s! + v * c!]; const l = (a: number, b: number, u: number, v: number, col: string): void => { const [x, y] = at(a, b); const [z, w] = at(u, v); p.line(x, y, z, w, col); }; l(-5, 0, 4, 0, '#a87748'); l(4, -5, 6, 0, '#e8f0f6'); l(6, 0, 4, 5, '#8a97a6'); } },
  { id: 'spike', w: 12, h: 18, frames: 3, paint(p, f) { const h = [10, 15, 15][f]!; p.poly([2, 17, 6, 17 - h, 10, 17], CRY.b); p.poly([2, 17, 6, 17 - h, 5, 17], CRY.l); p.poly([7, 17, 6, 17 - h, 10, 17], CRY.d); if (f) { p.poly([0, 17, 2, 10, 4, 17], CRY.b); p.poly([8, 17, 10, 9, 12, 17], CRY.d); } } },
  { id: 'ore', w: 12, h: 11, frames: 2, paint(p, f) { p.poly(f ? [1, 9, 2, 3, 6, 1, 10, 4, 10, 9] : [1, 8, 3, 2, 8, 1, 11, 6, 8, 10, 3, 10], '#806a58'); p.poly([2, 5, 4, 2, 7, 2, 5, 5], '#b39a80'); return () => { p.rect(6, 5, 2, 2, ORE); p.px(4, 7, ORE); p.px(6, 5, '#fff0b0'); }; } },
  { id: 'iron_plate', w: 18, h: 14, frames: 4, paint(p, f) { const n = [15, 11, 5, 11][f]!; const x = 9 - n / 2; p.poly([x, 5, x + 2, 2, x + n - 2, 2, x + n, 5, x + n - 1, 11, x + 1, 11], PL.b); p.rect(x + 2, 2, Math.max(1, n - 4), 1, PL.ll); p.rect(x + 1, 9, n - 2, 2, PL.d); return () => { p.px(1, 3, VIOL); p.px(16, 10, VIO); if (n > 8) p.rect(7, 5, 4, 3, PL.dd); }; } },
  // What is left of them.
  { id: 'tick_curl', w: 14, h: 10, frames: 1, paint(p) { p.ball(7, 6, 4.6, 3.6, TICK.b, TICK.d, TICK.l); for (const x of [3, 6, 9]) p.line(x, 3, x + 1, 0, TICK.b); return () => { p.px(5, 5, K); p.px(7, 6, K); }; } },
  { id: 'helmet', w: 20, h: 12, frames: 4, paint(p, f) { helmet(p, 2, 10); return () => lampAt(p, 8, 6, f < 2 || f === 3 ? f !== 3 : false); } },
  { id: 'facets', w: 26, h: 10, frames: 1, paint(p) { p.poly([1, 9, 5, 2, 8, 9], CRY.l); p.poly([8, 9, 12, 5, 16, 9], CRY.b); p.poly([15, 9, 21, 1, 22, 9], CRY.d); p.rect(23, 7, 2, 2, CRY.v); } },
  { id: 'wheels', w: 28, h: 12, frames: 2, paint(p, f) { wheel(p, 6, 7, f); wheel(p, 21, 7, f + 1); ores(p, 10, 11, 6); return () => glints(p, 10, 11, 6); } },
  { id: 'plate_row', w: 34, h: 10, frames: 1, paint(p) { [1, 9, 17, 25].forEach((x) => slab(p, x, 2, 6)); } },
  { id: 'glass_light', w: 30, h: 14, frames: 3, rim: false, paint(p, f) { if (f < 2) { p.ell(15, 7, 13 - f * 3, 5 - f, '#ffcf5a'); p.ell(15, 7, 9 - f * 3, 3 - f * 0.6, '#fff6d0'); } for (const [x, y] of [[8, 5], [13, 9], [18, 4], [21, 8]] as const) { p.poly([x, y + 3, x + 2, y, x + 3, y + 3], '#dff0f4'); p.px(x + 1, y + 3, LA.dd); } } },
];
