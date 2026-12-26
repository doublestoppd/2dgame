// Where somebody has walked: prints in snow, sand, mud and ash, with the soft
// spurt of whatever is trodden; and breath in the cold.

import type { FxEvent } from '../../../game/fx/events';
import { floorAt, type Material } from '../../../game/fx/materials';
import { always, on, paint, type Fx } from '../core';
import { RAMPS, stuff } from '../palette';
import type { Spray } from '../particles';
import { defineFx } from '../sprites';
import { sight } from './scan';

// ------------------------------------------------------------------ prints
interface Print { x: number; y: number; t: number; soft: Soft; kind: 0 | 1 | 2; flat: boolean; turn: boolean }
interface Soft { deep: string; core: string; rim: string; life: number; /** Water stands in it. */ wet?: true }
/** The hollow, its deepest line, and the lit edge pushed up around it. */
const SOFT: Partial<Record<Material, Soft>> = {
  snow: { deep: '#8fb0d2', core: '#6f92ba', rim: '#ffffff', life: 1100 },
  sand: { deep: '#bb8442', core: '#98642e', rim: '#ffe9ae', life: 520 },
  mud: { deep: '#3f4a3a', core: '#262c26', rim: '#a3b592', life: 700, wet: true },
  ash: { deep: '#2a2431', core: '#17131d', rim: '#8f8696', life: 620 },
};
const LIMIT = [18, 34, 56, 72];
const prints: Print[] = [];
let map: unknown = null;
const side = { hero: 1, dog: 1, foe: 1, thing: 1, '': 1 };

function tread(x: number, y: number, dx: number, dy: number, who: FxEvent['who'], heavy: boolean, soft: Soft, fx: Fx): void {
  while (prints.length >= LIMIT[fx.level]!) prints.shift();
  const flat = Math.abs(dx) > Math.abs(dy);
  const s = (side[who] = -side[who]);
  const off = who === 'hero' ? 3 : heavy ? 4 : 1;
  prints.push({ x: Math.round(x + (flat ? 0 : s * off)), y: Math.round(y - 1 + (flat ? s * off * 0.6 : 0)), t: fx.now, soft, kind: who === 'hero' ? 0 : heavy ? 2 : 1, flat, turn: flat ? dx < 0 : dy < 0 });
}
// The hero leaves one at every footfall, whether or not it can be heard.
let atX = 0;
let atY = 0;
always((fx, g) => {
  if (map !== g.map) {
    map = g.map;
    prints.length = 0;
  }
  const p = g.p;
  const dx = p.x - atX;
  const dy = p.y - atY;
  const d = Math.hypot(dx, dy);
  if (d < 8) return;
  atX = p.x;
  atY = p.y;
  if (d > 20 || p.swim || p.hop || p.hidden || p.dodgeT > 0) return;
  const soft = SOFT[floorAt(g, p.x + 5, p.y + 6)];
  if (soft) tread(p.x + 5, p.y + 8, dx, dy, 'hero', false, soft, fx);
});
paint('floor', (ctx, cx, cy, fx, g) => {
  if (map !== g.map) return;
  for (let i = 0; i < prints.length; i++) if (fx.now - prints[i]!.t > prints[i]!.soft.life) prints.splice(i--, 1);
  for (const p of prints) {
    const age = (fx.now - p.t) / p.soft.life;
    if (age >= 1 || age < 0) continue;
    const x = Math.round(p.x - cx);
    const y = Math.round(p.y - cy);
    if (x < -5 || y < -5 || x > 165 || y > 149) continue;
    const w = p.kind === 1 ? 2 : p.kind === 2 ? 5 : p.flat ? 4 : 3;
    const h = p.kind === 1 ? 2 : p.kind === 2 ? 4 : p.flat ? 3 : 4;
    const l = x - (w >> 1);
    const t = y - (h >> 1);
    // It fills up from the edge: the lit rim goes first, then the hollow grows small.
    if (age > 0.8) {
      ctx.fillStyle = p.soft.deep;
      ctx.fillRect(l + 1, y, Math.max(1, w - 2), 1);
      continue;
    }
    const small = p.kind === 1;
    if (age < 0.6) {
      ctx.fillStyle = p.soft.rim;
      ctx.fillRect(l + (small ? 0 : 1), t + h, small ? w : w - 1, 1);
      if (!small) ctx.fillRect(l + w, t + 1, 1, h - 1);
    }
    ctx.fillStyle = p.soft.deep;
    if (small) ctx.fillRect(l, t, w, h);
    else {
      // A sole: round at the toe, the heel pressed in deeper.
      const [toe, heel] = p.turn ? [0, 1] : [1, 0];
      if (p.flat) {
        ctx.fillRect(l + (toe ? 0 : 1), t, w - 1, h);
        ctx.fillRect(l, t + 1, w, h - 2);
        ctx.fillStyle = p.soft.core;
        ctx.fillRect(heel ? l + w - 1 : l, t, 1, h - 1);
      } else {
        ctx.fillRect(l, t + (toe ? 0 : 1), w, h - 1);
        ctx.fillRect(l + 1, t, w - 2, h);
        ctx.fillStyle = p.soft.core;
        ctx.fillRect(l, heel ? t + h - 1 : t, w - 1, 1);
      }
    }
    if (p.soft.wet && age < 0.5 && p.kind !== 1) {
      ctx.fillStyle = '#dfeee0';
      ctx.fillRect(l + 1, t + 1, (fx.now >> 5) & 1 ? 2 : 1, 1);
    }
  }
});

// ------------------------------------------------------------------- spurts
const spurts = new Map<Material, Spray>();
function spurt(m: Material): Spray {
  let s = spurts.get(m);
  if (!s) {
    const wet = m === 'mud';
    spurts.set(m, (s = { ramp: stuff(m), shape: 'puff', speed: [8, 22], spread: 0.9, up: wet ? [26, 40] : [14, 30], grav: wet ? 220 : 110, drag: 0.2, life: wet ? [14, 20] : [16, 26], size: m === 'snow' ? [2, 1] : [1, 1], land: wet ? 'die' : 'stay' }));
  }
  return s;
}
const LOOSE = new Set<Material>(['snow', 'sand', 'mud', 'ash', 'dirt', 'leaves']);
on('step', (e, fx) => {
  const soft = SOFT[e.mat];
  if (soft && e.who !== 'hero' && e.kind !== 'swim') tread(e.x, e.y, e.dx, e.dy, e.who, e.power > 1, soft, fx);
  if (!LOOSE.has(e.mat) || (e.who !== 'hero' && e.power <= 1) || (e.mat === 'dirt' && fx.r() < 0.5)) return;
  // Kicked up behind the heel.
  fx.bits.spray(spurt(e.mat), e.mat === 'snow' ? 3 : 2, e.x, e.y, -e.dx, -e.dy);
});

// ------------------------------------------------------------------- breath
defineFx('world:breath', 9, 7, 6, (p, f) => {
  // It grows as it leaves him and shrinks away; it never thins into a mesh.
  const [w, h] = ([[2, 2], [4, 3], [6, 4], [6, 4], [4, 3], [2, 1]] as const)[f]!;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (w > 2 && (x === 0 || x === w - 1) && (y === 0 || y === h - 1)) continue;
    p.px(x + ((9 - w) >> 1), y + ((7 - h) >> 1), y < h / 2 ? '#ffffff' : '#c3d8e8');
  }
});
let breath = 60;
always((fx, g) => {
  if (!sight(g).life.cold || g.p.dead || g.p.hidden) return;
  if (--breath > 0) return;
  breath = g.p.moving ? 70 : 115;
  if (g.p.facing === 'up') return;
  // From beside his mouth, up and away over his shoulder: never across his face.
  const to = g.p.facing === 'left' ? -1 : 1;
  let x = g.p.x + 5 + to * 11;
  let y = g.p.y - 1;
  fx.play('world:breath', x, y, { every: 7, at: () => ({ x: (x += to * 0.16), y: (y -= 0.2) }) });
});

/** A clean drop of water. */
export const DROP: Spray = { ramp: RAMPS.water, speed: [14, 34], up: [36, 66], grav: 260, life: [22, 34], size: [2, 1], land: 'die' };
