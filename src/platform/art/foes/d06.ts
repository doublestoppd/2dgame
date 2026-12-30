// Hollow Crypt: what lies here gets up, and what hangs here comes down.
import { K, type Pix } from '../draw';
import { daze, limb, thin, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

const BONE = tone('#e0d8c0');
const WAX = tone('#f0e6cc');
const DUSK = tone('#4a4260');
const RAG = tone('#5a5468');
const WING = tone('#2f4a5c');
const LID = tone('#6e3f34');
const SASH = tone('#4f8f84');
const IRON = tone('#8a90a0');
const CLOAK = tone('#8a90bc');
const GILT = tone('#c9a45a');
const LINEN = tone('#d0d4dc');
const NIGHT = '#3a3a52';
const FIRE = '#ffe08a';
const GREEN = '#b5e48c';
type Pts = [number, number][];

// ------------------------------------------------------------ Candle Widow
function widow(p: Pix, q: string): () => void {
  const lit = q !== 'dark';
  const hid = q === 'hidden' || q === 'drop';
  const y = q === 'hidden' ? 12 : q === 'drop' ? 11 : q === 'wind' ? 12 : q === 'attack' ? 15 : q === 'hurt' ? 15 : 13;
  const s = q === 'walk' ? 1 : 0;
  const cans = [[11, 3], [15, 7], [19, 5]] as const;
  if (hid) p.rect(16, 0, 1, y - 6, WAX.d);
  p.ball(16, y + 2, 5.4, 4.2, DUSK.b, DUSK.dd, DUSK.l);
  p.ball(16, y + 4, 4, 3.4, BONE.b, BONE.d, WHITE);
  p.rect(11, y - 2, 11, 3, WAX.b);
  p.rect(12, y + 1, 1, 2, WAX.b);
  p.rect(11, y - 2, 4, 1, WHITE);
  for (const [x, h] of cans) { p.rect(x, y - 2 - h, 3, h, WAX.b); p.rect(x, y - 2 - h, 1, h, WHITE); p.rect(x + 2, y - 2 - h, 1, h, WAX.d); }
  return () => {
    for (const e of [-1, 1]) {
      const X = (n: number): number => 16 + e * n + (e < 0 ? -1 : 0);
      let legs: Pts[] = [[[X(5), y + 1], [X(9), y - 7], [X(14), 22 - s]], [[X(5), y + 2], [X(8), y - 2], [X(11), 23 - (e > 0 ? s : 0)]], [[X(4), y + 4], [X(6), y + 2], [X(8), 23 - (e < 0 ? s : 0)]]];
      if (q === 'wind') legs[0] = [[X(5), y], [X(9), 6], [X(6), 0]];
      if (q === 'attack') legs[0] = [[X(5), y + 1], [X(9), 12], [X(3), 23]];
      // Up on its thread the legs are folded in; on the way down they are out as far as they go.
      if (q === 'hidden') legs = [[[X(5), y + 1], [X(8), y + 4], [X(4), y + 8]], [[X(5), y + 2], [X(9), y + 6], [X(6), y + 10]]];
      if (q === 'drop') legs = [[[X(5), y + 1], [X(10), y - 5], [X(15), y + 5]], [[X(5), y + 2], [X(9), y + 4], [X(13), y + 11]], [[X(4), y + 4], [X(6), y + 8], [X(8), y + 12]]];
      if (q === 'hurt') legs = [[[X(5), y + 1], [X(10), y + 2], [X(15), 18]], [[X(5), y + 2], [X(9), y + 4], [X(13), 23]], [[X(4), y + 4], [X(7), 21], [X(9), 23]]];
      legs.forEach((l, i) => { thin(p, l.map(([x, v]) => [x + 1, v] as [number, number]), K); thin(p, l, i === 2 ? BONE.d : e < 0 ? BONE.b : BONE.d, true); p.px(l[1]![0], l[1]![1], WHITE); });
    }
    if (q === 'hurt') { daze(p, 12, y + 2); daze(p, 17, y + 2); }
    else {
      p.rect(13, y + 3, 2, 2, K);
      p.rect(17, y + 3, 2, 2, K);
      p.px(14, y + 4, lit ? '#f1783a' : '#a68ae8');
      p.px(17, y + 4, lit ? '#f1783a' : '#a68ae8');
      p.px(15, y + 6, K);
      p.px(17, y + 6, K);
    }
    for (const [x, h] of cans) {
      const t = y - 3 - h;
      if (!lit) { p.px(x + 1, t, K); p.px(x + 1, t - 1, '#6b5f66'); p.px(x + 2, t - 2, '#6b5f66'); continue; }
      const l = q === 'walk' || q === 'attack' ? 1 : 0;
      p.rect(x + 1, t - 1, 1, 2, FIRE);
      p.px(x + 1 + l, t, '#f1a64e');
      if (q === 'wind' || q === 'drop') { p.rect(x, t - 1, 3, 2, FIRE); p.px(x + 1, t - 1, WHITE); p.px(x + 1, t - 2, '#f1783a'); }
    }
  };
}

// ------------------------------------------------------------- Grave Stork
/** The long skull: `x`, `y` is its back; the beak goes to (u, v). */
function beak(p: Pix, x: number, y: number, u: number, v: number, open = 0): void {
  p.ell(x, y, 3.4, 2.8, BONE.b);
  p.px(x - 1, y - 2, WHITE);
  p.px(x, y - 2, WHITE);
  p.poly([x - 1, y - 2, u, v, x + 1, y + 2], BONE.b);
  p.line(x, y + 2, u, v + open + 0.5, BONE.d);
  if (open) p.line(x, y + 2, u + 2, v + open, BONE.b);
}
function stork(p: Pix, q: string): () => void {
  const walk = q === 'walk' ? 1 : 0;
  const lean = q === 'wind' ? 3 : q === 'stab' || q === 'stuck' ? -3 : q === 'hurt' ? 3 : 0;
  const y = q === 'stab' ? 3 : q === 'stuck' ? 4 : q === 'fling' ? 3 : q === 'hurt' ? 3 : q === 'wind' ? 1 : walk ? -1 : 0;
  const b = 40 + lean;
  // Two sticks with a knee in each.
  if (q === 'iced') { limb(p, [[41, 20], [40, 27], [41, 33]], BONE.b, BONE.d); limb(p, [[44, 20], [51, 24], [47, 29]], BONE.d, BONE.dd); p.poly([36, 33, 37, 27, 41, 25, 45, 28, 47, 33], '#abdcd8'); p.poly([42, 33, 43, 27, 45, 28, 47, 33], '#7fb8cc'); }
  else if (q === 'sleep') { limb(p, [[41, 21], [41, 33]], BONE.b, BONE.d); limb(p, [[44, 20], [38, 25], [43, 27]], BONE.d, BONE.dd); }
  else {
    const w = walk ? 4 : q === 'stab' || q === 'stuck' ? 5 : 0;
    limb(p, [[43 + lean, 20 + y], [45 + w * 0.6, 26], [43 + w, 33]], BONE.d, BONE.dd);
    limb(p, [[39 + lean, 20 + y], [38 - w * 0.4, 26], [37 - w, walk ? 31 : 33]], BONE.b, BONE.d);
    p.rect(33 - w, walk ? 32 : 33, 5, 1, BONE.b);
    p.rect(40 + w, 33, 5, 1, BONE.d);
  }
  // A basket of ribs with nothing in it.
  p.poly([b - 6, 11 + y, b + 3, 10 + y, b + 8, 14 + y, b + 5, 20 + y, b - 3, 21 + y, b - 6, 17 + y], DUSK.dd);
  thin(p, [[b - 6, 11 + y], [b + 3, 10 + y], [b + 9, 14 + y]], BONE.ll, true);
  for (const x of [-5, -2, 1, 4]) { thin(p, [[b + x, 11 + y], [b + x - 1, 16 + y], [b + x + 1, 20 + y]], x > 0 ? BONE.d : BONE.b, true); }
  thin(p, [[b - 4, 21 + y], [b + 5, 20 + y]], BONE.d, true);
  // What is left of a shroud, for a wing and a tail.
  const flap = q === 'stab' || q === 'hurt' ? -6 : q === 'wind' ? -3 : 0;
  p.poly([b + 1, 9 + y, b + 7, 11 + y, b + 14, 18 + y + flap, b + 11, 18 + y + flap, b + 12, 22 + y + flap, b + 8, 19 + y + flap * 0.5, b + 6, 22 + y], WING.b);
  p.poly([b + 1, 9 + y, b + 7, 11 + y, b + 9, 13 + y, b + 3, 12 + y], WING.ll);
  p.line(b + 7, 14 + y, b + 11, 19 + y + flap, WING.d);
  p.line(b + 4, 13 + y, b + 8, 18 + y + flap * 0.5, WING.l);
  p.px(b + 12, 20 + y + flap, '#b04a50');
  if (q === 'sleep') { p.poly([b - 6, 12, b - 7, 8, b - 2, 6, b + 2, 10], BONE.d); beak(p, b - 4, 7, b + 6, 17); p.poly([b + 1, 10, b + 8, 12, b + 9, 20, b + 4, 21], WING.b); return () => { p.rect(b - 5, 7, 2, 1, K); }; }
  const n = q === 'wind' ? [[b - 5, 12 + y], [b + 1, 8 + y], [b + 5, 4 + y]] : q === 'stab' ? [[b - 5, 12 + y], [b - 12, 13 + y]] : q === 'stuck' ? [[b - 5, 12 + y], [b - 9, 13 + y]] : q === 'fling' ? [[b - 5, 12 + y], [b - 9, 15 + y]] : q === 'hurt' ? [[b - 5, 12 + y], [b - 4, 5 + y]] : [[b - 5, 12 + y], [b - 9, 9 + y], [b - 6, 4 + y]];
  for (let i = 0; i + 1 < n.length; i++) { p.line(n[i]![0]!, n[i]![1]!, n[i + 1]![0]!, n[i + 1]![1]!, BONE.b); p.line(n[i]![0]! + 1, n[i]![1]!, n[i + 1]![0]! + 1, n[i + 1]![1]!, BONE.d); }
  const [hx, hy] = n[n.length - 1] as [number, number];
  if (q === 'stab') beak(p, hx - 1, hy, 1, hy + 4);
  else if (q === 'stuck') beak(p, hx - 1, hy, 14, 32);
  else if (q === 'fling') beak(p, hx - 1, hy, hx - 9, 33);
  else if (q === 'wind') beak(p, hx, hy, hx - 24, hy + 5);
  else if (q === 'hurt') beak(p, hx, hy, hx - 17, hy - 4, 5);
  else beak(p, hx - 1, hy, hx - 20, hy + 9, walk ? 2 : 0);
  return () => {
    if (q === 'hurt') daze(p, hx - 2, hy - 1);
    else { p.rect(hx - 1, hy - 1, 2, 2, K); p.px(hx - 1, hy - 1, q === 'wind' || q === 'stab' ? WHITE : '#b04a50'); }
    if (q === 'iced') { p.rect(38, 28, 1, 3, WHITE); p.px(39, 27, WHITE); p.px(44, 31, '#e3ffff'); }
    if (q === 'stab') for (const v of [-4, 6]) p.rect(8, hy + v, 7, 1, WHITE);
    if (q === 'stuck') { p.rect(9, 32, 3, 1, RAG.l); p.rect(16, 33, 4, 1, RAG.l); p.px(10, 30, RAG.l); }
    if (q === 'fling') { p.rect(hx - 14, 32, 10, 2, RAG.d); p.px(hx - 13, 29, RAG.l); p.px(hx - 5, 28, RAG.l); }
  };
}

// ------------------------------------------------------------- Bone Warden
function skull(p: Pix, x: number, y: number, side: boolean): void {
  p.ball(x + 4, y + 3.6, 4.4, 3.9, BONE.b, BONE.d, BONE.ll);
  p.rect(x + 1, y + 6, 6, 3, BONE.b);
  p.rect(x + 1, y + 8, 6, 1, BONE.d);
  if (side) p.rect(x - 1, y + 5, 3, 3, BONE.b);
}
const face = (p: Pix, x: number, y: number, side: boolean, c = GREEN): void => {
  for (const u of side ? [x, x + 3] : [x + 1, x + 5]) { p.rect(u, y + 3, 2, 2, K); p.px(u, y + 4, c); }
  for (const u of [2, 4, 6]) p.px(x + u - (side ? 1 : 0), y + 8, K);
};
/** Its own coffin lid, with six sides: from in front, or on its edge. */
function lid(p: Pix, x: number, y: number, edge: boolean): void {
  if (edge) {
    p.poly([x, y + 4, x + 3, y, x + 6, y + 1, x + 7, y + 22, x + 5, y + 24, x + 1, y + 23], LID.b);
    p.poly([x, y + 4, x + 3, y, x + 3, y + 24, x + 1, y + 23], LID.l);
    p.rect(x + 6, y + 3, 1, 19, LID.dd);
    p.rect(x, y + 8, 7, 2, IRON.b);
    p.rect(x, y + 17, 7, 1, IRON.d);
    p.rect(x + 2, y + 12, 3, 3, GILT.b); p.px(x + 2, y + 12, GILT.ll);
    return;
  }
  p.poly([x + 4, y, x + 12, y, x + 16, y + 7, x + 13, y + 24, x + 3, y + 24, x, y + 7], LID.b);
  p.poly([x + 4, y, x + 6, y, x + 3, y + 8, x + 5, y + 24, x + 3, y + 24, x, y + 7], LID.l);
  p.poly([x + 12, y, x + 16, y + 7, x + 13, y + 24, x + 11, y + 24, x + 13, y + 8], LID.d);
  p.rect(x + 7, y + 3, 2, 16, IRON.b);
  p.rect(x + 4, y + 7, 8, 2, IRON.b);
  p.rect(x + 7, y + 3, 1, 16, IRON.ll);
  p.rect(x + 4, y + 7, 5, 1, IRON.ll);
}
function ribs(p: Pix, x: number, y: number): void {
  p.rect(x + 4, y, 2, 11, BONE.b);
  for (const v of [1, 4, 7]) { p.rect(x, y + v, 10, 1, BONE.b); p.px(x, y + v + 1, BONE.d); p.px(x + 9, y + v + 1, BONE.d); }
  p.rect(x + 1, y + 11, 8, 2, BONE.d);
}
function warden(p: Pix, q: string): () => void {
  if (q === 'heap' || q === 'heap2') {
    p.poly([4, 27, 8, 23, 24, 23, 29, 27, 24, 30, 8, 30], LID.b);
    p.poly([4, 27, 8, 23, 24, 23, 24, 24, 9, 24, 6, 27], LID.l);
    p.rect(9, 26, 14, 1, IRON.b);
    limb(p, [[9, 25], [20, 21]], BONE.b, BONE.d);
    limb(p, [[13, 21], [24, 25]], BONE.b, BONE.d);
    limb(p, [[11, 28], [22, 28]], BONE.d, BONE.dd);
    // (The skull lies beside it: a thing of its own. When the bones stir, something green goes round among them.)
    const u = q === 'heap' ? 0 : 1;
    ribs(p, 11, 13 - u);
    p.poly([12, 24, 9, 16 - u, 11, 15 - u, 14, 23], BONE.b);
    p.poly([22, 24, 24, 17 + u, 22, 15 + u, 20, 23], BONE.d);
    return () => { if (u) for (const [x, v] of [[8, 20], [15, 12], [24, 19], [19, 27]] as const) p.px(x, v, GREEN); };
  }
  const bare = q.startsWith('bare');
  const front = q.startsWith('front');
  const back = q.startsWith('back');
  const wind = q.endsWith('wind') || q === 'up';
  const hit = q.endsWith('attack') || q === 'down';
  const walk = q === 'walk' || q === 'run' || q === 'bare2' || q.endsWith('_walk') ? 1 : 0;
  const crouch = q === 'lid' || q === 'run' || q === 'hurt' || q === 'bare_hurt' ? 3 : 0;
  const y = 2 + crouch - walk;
  if (front || back) {
    p.poly([10, 20 + y, 22, 20 + y, 23, 27, 20, 26, 16, 28, 12, 26, 9, 27], SASH.b);
    p.rect(10, 20 + y, 6, 1, SASH.ll);
    for (const [x, s] of [[12, walk], [18, -walk]] as const) { p.rect(x, 26, 2, 5 - Math.max(0, s), BONE.b); p.rect(x + 1, 26, 1, 5 - Math.max(0, s), BONE.d); p.rect(x - 1, 31 - Math.max(0, s), 4, 1, BONE.d); }
    if (back && !bare) lid(p, 8, 8 + y, false);
    if (back) { p.rect(10, 9 + y, 12, 13, DUSK.dd); ribs(p, 11, 9 + y); limb(p, wind ? [[21, 11 + y], [25, 5 + y], [24, y - 1]] : [[21, 11 + y], [25, 16 + y], [25, 23 + y]], BONE.b, BONE.d); }
    if (front) { ribs(p, 11, 9 + y); const a: Pts = wind ? [[21, 11 + y], [25, 6 + y], [23, y - 2]] : hit ? [[21, 11 + y], [24, 18 + y], [21, 29]] : [[21, 11 + y], [26, 15 + y], [26, 5 + y]]; limb(p, a, BONE.ll, BONE.d); p.ell(a[2]![0] + 1, a[2]![1] + 1, 2, 1.6, WHITE); lid(p, 6, 8 + y, false); if (hit) limb(p, [[20, 10 + y], [18, 19 + y], [16, 30]], BONE.ll, BONE.d); }
    skull(p, 12, y, false);
    return () => { if (front) face(p, 12, y, false, wind ? WHITE : GREEN); else { p.px(15, y + 7, BONE.dd); p.px(16, y + 7, BONE.dd); } };
  }
  // From the side it looks left, the lid between him and it.
  const x = 13 + (hit ? -2 : wind ? 2 : 0);
  const st = walk ? 3 : crouch ? 2 : 0;
  limb(p, [[x + 7, 20 + y], [x + 8 + st * 0.5, 26], [x + 7 + st, 31]], BONE.d, BONE.dd);
  limb(p, [[x + 4, 20 + y], [x + 2 - st * 0.4, 26], [x + 3 - st, 31]], BONE.b, BONE.d);
  p.rect(x + st, 31, 3, 1, BONE.b);
  // What is left of his coat of office: a skirt of green cloth and a cape behind him.
  const sway = q === 'run' ? 3 : walk;
  p.poly([x + 7, 9 + y, x + 11, 10 + y, x + 13 + sway, 25, x + 9 + sway, 23, x + 8, 20 + y], SASH.d);
  ribs(p, x + 1, 9 + y);
  p.poly([x + 1, 20 + y, x + 11, 20 + y, x + 12 + sway, 27, x + 9 + sway, 25, x + 7, 28, x + 4, 25, x + 1, 27], SASH.b);
  p.rect(x + 1, 20 + y, 5, 1, SASH.ll); p.line(x + 8, 22 + y, x + 9, 26, SASH.d);
  if (bare) limb(p, [[x + 3, 11 + y], [x - 2, 15 + y], [x - 5, 12 + y]], BONE.b, BONE.d);
  else lid(p, x - (q === 'lid' ? 8 : q === 'run' ? 11 : hit ? 5 : 7), 32 - 25 - (q === 'run' ? 1 : 0), true);
  // The other arm holds somebody's thigh bone.
  const arm: Pts = wind ? [[x + 8, 11 + y], [x + 12, 6 + y], [x + 8, y - 1]] : hit ? [[x + 6, 11 + y], [x - 4, 12 + y], [x - 10, 21 + y]] : q === 'headless' ? [[x + 7, 11 + y], [x + 5, 3 + y], [x, y + 1]] : [[x + 8, 11 + y], [x + 11, 17 + y], [x + 9, 23 + y]];
  limb(p, arm, BONE.ll, BONE.d);
  const [ex, ey] = arm[2]!;
  if (q !== 'headless') { p.ell(ex, ey + 1, 2, 1.7, WHITE); p.ell(ex + 1, ey + 2, 1.4, 1.2, BONE.l); }
  if (q === 'headless') { p.rect(x + 5, 7 + y, 2, 3, BONE.d); return () => { p.px(x + 5, 6 + y, GREEN); p.px(x + 6, 5 + y, GREEN); }; }
  const hx = x + 1 + (q === 'lid' || q === 'run' ? -1 : 0);
  skull(p, hx, y, true);
  return () => {
    if (q === 'hurt' || q === 'bare_hurt') daze(p, hx, y + 2); else face(p, hx, y, true, wind || q === 'lid' ? WHITE : GREEN);
    if (q === 'run') for (const [u, v] of [[27, 29], [29, 25]] as const) p.rect(u, v, 3, 1, '#8a8070');
    if (hit) for (const [u, v] of [[1, 12], [0, 16]] as const) p.rect(u, v, 4, 1, WHITE);
  };
}

// ----------------------------------------------------------- Mirror Mourner
function mourner(p: Pix, q: string): () => void {
  const up = q === 'wind' || q === 'reach';
  const bow = q === 'bow';
  const s = q === 'drift' ? 1 : 0;
  const y = up ? 1 : bow ? 9 : q === 'hurt' ? 5 : 4;
  // The cloak: narrow shoulders, wide at the floor, and there it is smoke.
  p.poly([14, y, 19, y + 3, 22, y + 11, 25 + s, 33, 21 + s, 30, 18 + s, 35, 14, 31, 10 + s, 35, 7 + s, 30, 3 + s, 33, 6, y + 11, 9, y + 3], CLOAK.b);
  p.poly([17, y + 2, 19, y + 3, 22, y + 11, 25 + s, 33, 21 + s, 30, 18 + s, 34, 18, y + 12], CLOAK.d);
  p.poly([9, y + 3, 12, y + 1, 9, y + 12, 7 + s, 28, 3 + s, 33, 6, y + 11], CLOAK.l);
  for (const x of [11, 14]) p.line(x, y + 14, x - 1 + s, 30, CLOAK.d);
  // (A pale edge: its floor is as violet as it is.)
  thin(p, [[10, y + 3], [7, y + 11], [6 + s, 27], [4 + s, 32]], CLOAK.ll, true);
  thin(p, [[13, y], [10, y + 3]], CLOAK.ll, true);
  if (up) for (const e of [-1, 1]) {
    // Arms far too long.
    const X = (n: number): number => 14 + e * n;
    p.poly([X(4), y + 7, X(11), y + (q === 'wind' ? 1 : 10), X(12), y + (q === 'wind' ? 4 : 14), X(5), y + 14], e < 0 ? CLOAK.l : CLOAK.d);
    for (const k of [0, 2]) thin(p, [[X(11), y + (q === 'wind' ? 2 : 12)], [X(13), y + (q === 'wind' ? -1 + k : 14 + k)]], CLOAK.ll);
  }
  else { limb(p, [[7, y + 13], [11, y + 15]], CLOAK.l, CLOAK.d); limb(p, [[21, y + 13], [17, y + 15]], CLOAK.d, CLOAK.dd); }
  // Where a face would be: the mirror, on its handle.
  const m = bow ? y + 8 : y + 6;
  p.rect(13, m + 4, 2, 6, GILT.d);
  p.ell(14, m, 5.4, 5.4, GILT.b);
  p.ell(13.6, m - 0.4, 4.8, 4.8, GILT.ll);
  p.ell(14, m, 4, 4, '#34344e');
  return () => {
    const c = q === 'wind' ? WHITE : q === 'hurt' ? '#a0a4c8' : '#e8f0ff';
    if (q === 'wind' || q === 'reach') p.ell(14, m, 3.6, 3.6, '#e8f0ff');
    if (q === 'hurt') { p.line(11, m - 2, 16, m + 3, c); p.line(14, m, 17, m - 2, c); }
    else { p.ell(14, m + 0.4, 2, 2.4, c); if (up) { p.px(13, m, K); p.px(14, m, K); p.px(13, m + 2, K); } }
    if (q === 'wind') for (const [x, v] of [[7, m - 6], [20, m - 6], [14, m - 7]] as const) { p.px(x, Math.max(0, v), WHITE); }
    p.px(11, m - 2, WHITE);
  };
}

// ----------------------------------------------------------------- Shroud
function shroud(p: Pix, q: string, bare: boolean): () => void {
  if (bare) {
    // The linen has slipped off, and this was in it.
    const b = q === 'walk' ? 1 : 0;
    p.poly([2, 30, 6, 25, 12, 27, 17, 24, 23, 26, 29, 31, 24, 33, 8, 33], LINEN.b);
    p.poly([14, 30, 17, 24, 23, 26, 29, 31, 24, 33, 16, 33], LINEN.d);
    p.line(6, 26, 10, 30, LINEN.ll);
    p.ball(16, 17 - b, 5.4, 5, '#8ad8f0', '#4a94c0', WHITE);
    p.poly([12, 14 - b, 16, 6 - b * 2, 20, 14 - b], '#8ad8f0');
    p.poly([14, 14 - b, 16, 9 - b, 17, 14 - b], WHITE);
    return () => { const v = 16 - b; p.rect(13, v, 2, 2, K); p.rect(18, v, 2, 2, K); p.rect(15, v + 3, 3, q === 'hurt' ? 1 : 2, K); p.px(16, 23 - b, '#8ad8f0'); };
  }
  const s = q === 'walk' ? 1 : q === 'hurt' ? 2 : 0;
  const wide = q === 'open' || q === 'gather' ? 1 : 0;
  const y = q === 'cast' ? 0 : q === 'gather' ? 1 : q === 'hurt' ? 4 : 2 - (q === 'walk' ? 1 : 0);
  // Sleeves without hands.
  const arm = q === 'cast' ? -9 : q === 'gather' ? -4 : q === 'open' ? 0 : 4;
  p.poly([10, y + 9, 5 - wide * 2, y + 11 + arm, 1 - wide, y + 14 + arm, 3 - wide, y + 19 + arm, 9, y + 17], LINEN.l);
  p.poly([22, y + 9, 27 + wide * 2, y + 11 + arm, 31 + wide, y + 14 + arm, 29 + wide, y + 19 + arm, 23, y + 17], LINEN.d);
  p.poly([16, y, 21, y + 4, 24 + wide * 2, y + 12, 25 + wide * 2 + s, 31, 21 + s, 27, 18 + s, 33, 14 + s, 28, 11 + s, 33, 7 - wide * 2 + s, 29, 8 - wide * 2, y + 12, 11, y + 4], LINEN.b);
  p.poly([16, y, 21, y + 4, 24 + wide * 2, y + 12, 25 + wide * 2 + s, 31, 21 + s, 27, 19 + s, 31, 20, y + 13], LINEN.d);
  p.poly([16, y, 12, y + 3, 11, y + 10, 10 + s, 24, 8 + s, 28, 8 - wide * 2, y + 12, 11, y + 4], LINEN.ll);
  for (const x of [13, 17]) p.line(x, y + 14, x - 1 + s, 28, LINEN.d);
  // The hood, and nobody in it.
  p.ell(16, y + 7, 4, 4.6, NIGHT);
  p.ell(16, y + 7.6, 3, 3.6, K);
  if (wide && q === 'open') { p.poly([16, y + 13, 21, 27, 16, 25, 11, 27], NIGHT); }
  return () => {
    p.rect(0 - wide + 2, y + 15 + arm, 2, 3, NIGHT);
    p.rect(28 + wide, y + 15 + arm, 2, 3, NIGHT);
    if (q === 'gather') { p.px(14, y + 7, '#8ad8f0'); p.px(17, y + 7, '#8ad8f0'); }
    if (q === 'cast') { p.ell(16, y + 7, 2, 2, '#8ad8f0'); p.px(15, y + 6, WHITE); }
    if (q === 'open') { p.px(16, 20, '#8ad8f0'); p.px(15, 17, LINEN.l); }
  };
}

// ------------------------------------------------------------- False Image
// The figure of The Unseen itself (d06_the_unseen.ts), hollow: its outline, its eyes, and every second row of the rest.
const UNSEEN = [
  '.........kkkkkk.........', '.......kkVVVVVVkk.......', '.....kkVVVppppVVVkk.....', '....kVVVppppppppVVVk....', '...kVVpppPPPPPPpppVVk...', '..kVVppPPPPPPPPPPppVVk..', '..kVppPPkkPPPPkkPPppVk..', '.kVVpPPkeekPPkeekPPpVVk.',
  '.kVppPPkettPPttekPPppVk.', '.kVppPPPkkPPPPkkPPPppVk.', 'kVVppPPPPPPrrPPPPPPppVVk', 'kVVpppPPPPrrrrPPPPpppVVk', 'kVVVppPPPPPrrPPPPPppVVVk', '.kVVpppPPPPPPPPPPpppVVk.', '.kVVVpppPPPPPPPPpppVVVk.', '..kVVVppppPPPPppppVVVk..',
  '..kVvVVpppppppppVVvVVk..', '.kVvkVVVVppppppVVVkvVk..', '.kVk.kVVvVVVVVVvVVk.kVk.', '.kvk.kVvkVVkkVVkvVk.kvk.', '..k..kVk.kVk.kVk.kVk.k..', '.....kvk.kvk.kvk.kvk....', '......k...k...k...k.....', '........................',
];
function copy(p: Pix, q: string): () => void {
  const dy = q === 'walk' ? 1 : 0;
  const C: Record<string, string> = { V: '#4b3a78', v: '#2a2140', p: '#7d6aa8', P: q === 'wind' ? '#d9c8ff' : '#9c84d0', r: '#d86bb5', e: '#f3fff9', t: '#8fd0c2' };
  const at = (x: number, y: number): string => UNSEEN[y]?.[x] ?? '.';
  return () => {
    for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
      const c = at(x, y);
      if (c === '.' || (q === 'attack' && (x + y) % 3 === 0 && c !== 'e')) continue;
      const rim = c === 'k' || c === 'e' || c === 't';
      if (rim) p.px(x, y + dy, c === 'k' ? '#5a4888' : C[c]!);
      else if ((y + (q === 'hurt' ? 1 : 0)) % 2 === 0) p.px(x + (q === 'hurt' ? (y % 4 ? 1 : -1) : 0), y + dy, C[c]!);
    }
  };
}

export const FOES: FoePainter[] = [
  { id: 'd06_crypt_eye', w: 32, h: 24, shadow: 10, noShadow: ['hidden', 'drop'], poses: ['rest', 'walk', 'wind', 'attack', 'dark', 'hidden', 'drop', 'hurt'], paint: widow },
  { id: 'd06_grave_mite', w: 82, h: 34, shadow: 6, poses: ['rest', 'walk', 'sleep', 'wind', 'stab', 'stuck', 'fling', 'iced', 'hurt'], paint: stork },
  {
    id: 'd06_bone_warden', w: 32, h: 32, shadow: 9,
    poses: ['rest', 'walk', 'lid', 'run', 'up', 'down', 'headless', 'heap', 'heap2', 'hurt', 'front', 'front_walk', 'front_wind', 'front_attack', 'back', 'back_walk', 'back_wind', 'back_attack', 'bare', 'bare2', 'bare_wind', 'bare_attack', 'bare_hurt'],
    paint: warden,
  },
  { id: 'd06_wraith', w: 28, h: 36, shadow: 0, poses: ['rest', 'drift', 'wind', 'reach', 'bow', 'hurt'], paint: mourner },
  { id: 'd06_mist_veil', w: 34, h: 34, shadow: 0, bare: true, poses: ['rest', 'walk', 'open', 'cast', 'gather', 'hurt'], paint: shroud },
  { id: 'd06_false_copy', w: 24, h: 24, shadow: 0, poses: ['rest', 'walk', 'wind', 'attack', 'hurt'], paint: copy },
];

export const THINGS: ThingPainter[] = [
  {
    // Burnt down to its end.
    id: 'candle_end', w: 14, h: 10, frames: 2,
    paint(p, f) { p.ell(7, 7, 5.4, 2.2, WAX.b); p.rect(5, 3, 4, 4, WAX.b); p.rect(5, 3, 1, 4, WHITE); p.rect(8, 3, 1, 4, WAX.d); return () => { p.px(7 - f, 1, FIRE); p.px(7, 2, '#f1a64e'); }; },
  },
  { id: 'wax_spot', w: 18, h: 12, frames: 1, paint(p) { p.ell(9, 6, 7.4, 4.2, WAX.d); p.ell(8.4, 5.4, 6.4, 3.2, WAX.b); p.ell(6.5, 4.5, 2.6, 1.2, WHITE); } },
  {
    // Everything put away tidily, the ring on top.
    id: 'stork_heap', w: 20, h: 12, frames: 1,
    paint(p) { limb(p, [[3, 9], [16, 9]], BONE.b, BONE.d); limb(p, [[5, 7], [14, 7]], BONE.ll, BONE.d); p.ell(8, 4, 3, 2.4, BONE.b); p.poly([9, 3, 18, 6, 9, 6], BONE.b); return () => { p.rect(7, 3, 2, 2, K); p.px(6, 1, '#ffd25a'); p.px(7, 0, '#ffd25a'); p.px(8, 1, '#ffd25a'); }; },
  },
  { id: 'clod', w: 10, h: 10, frames: 2, paint(p, f) { p.ell(5, 5, 3.6, 3.2, RAG.b); p.ell(4, 4, 1.6, 1.2, RAG.l); if (f) p.line(1, 8, 9, 2, BONE.ll); else p.line(1, 2, 9, 8, BONE.ll); } },
  {
    // It looks round for its bones.
    id: 'loose_skull', w: 13, h: 12, frames: 2,
    paint(p, f) { skull(p, 2, 1, false); return () => face(p, 2, 1, false, f ? GREEN : '#4a5a44'); },
  },
  {
    id: 'warden_skull', w: 13, h: 12, frames: 2,
    paint(p, f) { skull(p, 2, 1, true); if (f) p.rect(3, 9, 5, 2, BONE.d); return () => { face(p, 2, 1, true); if (f) p.rect(3, 9, 5, 1, K); }; },
  },
  { id: 'coffin_lid', w: 28, h: 13, frames: 1, paint(p) { p.poly([1, 6, 8, 1, 26, 3, 26, 9, 8, 11], LID.b); p.poly([1, 6, 8, 1, 26, 3, 26, 4, 8, 3], LID.l); p.rect(5, 5, 17, 2, IRON.b); p.rect(9, 3, 2, 7, IRON.b); } },
  { id: 'hand_mirror', w: 14, h: 10, frames: 2, paint(p, f) { p.ell(5, 5, 4.4, 3.8, GILT.b); p.rect(9, 4, 4, 2, GILT.d); p.ell(5, 5, 3, 2.6, '#34344e'); return () => { p.line(4, 6, 6, 4, f ? WHITE : '#a0a4c8'); }; } },
  { id: 'folded_linen', w: 20, h: 11, frames: 1, paint(p) { p.rect(2, 3, 16, 7, LINEN.b); p.rect(2, 3, 16, 1, LINEN.ll); p.rect(2, 6, 16, 1, LINEN.d); p.rect(2, 9, 16, 1, LINEN.d); p.rect(14, 3, 4, 7, LINEN.d); } },
];
