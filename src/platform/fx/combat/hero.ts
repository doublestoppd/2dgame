// The hero in a fight: a roll (quick, light), a roll at the right moment (a
// star says "well done"), a blow taken (a heart breaks over his head), hardly
// any hearts left (the corners of the picture beat), and the end: everything
// goes dark but him, he sinks to his knees, and the light of the wand goes out.

import type { FxEvent } from '../../../game/fx/events';
import type { Material } from '../../../game/fx/materials';
import type { Game } from '../../../game/game';
import type { Facing } from '../../../core/movement';
import { drawSprite } from '../../art';
import { on, paint, type Fx } from '../core';
import { inkOf, RAMPS, ramp, stuff } from '../palette';
import type { Spray } from '../particles';
import { BAYER, defineFx, turnOf } from '../sprites';
import { chips, defineImpact, puffs } from '../effects/strike';
import './kills';

const DIR: Record<Facing, number> = { down: 0, up: 1, left: 2, right: 3 };
/** Top-left corner of his sprite. */
const heroSprite = (g: Game): { x: number; y: number } => ({ x: Math.round(g.p.x) - 3, y: Math.round(g.p.y) - 8 });

// ------------------------------------------------------------------ the roll
const COOL = ramp('#e3ffff', '#8fe0ea', '#4aa0bc');
const GOLD = ramp('#ffffff', '#fff2a8', '#ffd25a');
const DROPS: Spray = { ramp: RAMPS.water, shape: 'dot', speed: [20, 60], spread: 0.8, up: [40, 90], grav: 420, drag: 0.3, life: [18, 32], size: [2.2, 1], land: 'die' };
const WET = new Set<Material>(['water', 'shallow', 'current', 'poison']);
const LOOSE = new Set<Material>(['grass', 'tallgrass', 'sand', 'snow', 'leaves', 'ash', 'mud', 'dirt']);

/** What his feet throw up from this floor, away from where he goes. */
function kick(fx: Fx, e: FxEvent, n: number): void {
  if (WET.has(e.mat)) return void fx.spray({ ...DROPS, ramp: stuff(e.mat) }, n + 2, e.x, e.y - 1, -e.dx, -e.dy);
  puffs(fx, n, e.x, e.y, -e.dx, -e.dy);
  if (LOOSE.has(e.mat)) chips(fx, e.mat === 'grass' || e.mat === 'tallgrass' ? 'leaves' : e.mat, null, e.x, e.y - 1, -e.dx, -e.dy, 0.5);
}
let perfect = -99;
on('dodge', (e, fx, g) => {
  kick(fx, e, 7);
  fx.act(14, (t) => {
    if (g.p.dodgeT <= 0) return false;
    // Three of him behind him, each apart from the next, thinner and thinner.
    if (t % 5 === 1) {
      const p = heroSprite(g);
      fx.ghost('hero:roll', DIR[g.p.facing] * 2 + (Math.floor(t / 5) & 1), p.x - g.p.dx * 3, p.y - g.p.dy * 3, fx.now - perfect < 16 ? GOLD : COOL, 12, { layer: 'floor' });
    }
    return undefined;
  });
});
on('dodgeend', (e, fx) => {
  puffs(fx, 2, e.x + e.dx * 4, e.y, e.dx, e.dy);
});
on(['land', 'hopland'], (e, fx) => {
  if (e.who !== 'hero' || WET.has(e.mat)) return;
  for (const s of [-1, 1]) puffs(fx, 2, e.x + s * 3, e.y + 5, s, 0);
});
// It passed through him: the one star of the game with a ring that closes on him instead of opening.
on('graze', (e, fx) => {
  perfect = fx.now;
  fx.play('glintstar', e.x, e.y - 14, { every: 3, layer: 'over', at: () => ({ x: fx.heroX, y: fx.heroY - 24 }) });
  fx.ring(e.x, e.y + 1, 14, 6, 9, GOLD, { thick: 2, flat: 0.8 });
  fx.light(e.x, e.y, 34, 12, '#fff2c0', 12);
});

// -------------------------------------------------------------- a blow taken
defineImpact('hurt', '#ffffff', '#ffb0c0', '#8f2448');
const H = ['.kkk.kkk.', 'kphkkpppk', 'kphpppppk', 'kpppppprk', '.kpppprk.', '..kpprk..', '...krk...', '....k....'];
const HEART = { k: '#2c1420', p: '#e0466a', h: '#ffe0e8', r: '#8f2448' } as Record<string, string>;
/** Whole and white, then cracked, then two halves that fall apart. */
defineFx('heartbreak', 25, 24, 9, (p, f) => {
  const gap = f < 2 ? 0 : f - 1;
  const drop = f < 3 ? 0 : Math.round((f - 3) * (f - 3) * 0.45);
  const lift = f === 0 ? 0 : f === 1 ? 2 : 3;
  H.forEach((row, y) => {
    [...row].forEach((c, x) => {
      if (c === '.') return;
      // A jagged break down the middle.
      const left = x + (y % 2) < 5;
      // Towards the end they thin out.
      if (f > 6 && (x + y + f) % 2) return;
      p.px(8 + x + (left ? -gap : gap), 6 + y - lift + drop + (left ? 0 : f > 3 ? 1 : 0), f === 0 ? '#ffffff' : HEART[c]!);
    });
  });
});
const SPLINTER: Spray = { ramp: RAMPS.heart, shape: 'chip', speed: [40, 100], spread: 0.8, up: [40, 90], z: [6, 10], grav: 420, drag: 0.2, life: [18, 34], size: [2.4, 1], bounce: 0.3 };
on('hurt', (e, fx, g) => {
  fx.jolt(e.dx, e.dy, e.power + 0.6);
  fx.play('impact:hurt', e.x - e.dx * 11, e.y - e.dy * 12, { every: 2, turn: turnOf(e.dx, e.dy), layer: 'over' });
  fx.spray(SPLINTER, 3 + Math.round(e.power * 2), e.x, e.y + 5, e.dx, e.dy);
  if (g.p.dead) return;
  fx.play('heartbreak', e.x, e.y - 12, { every: 3, layer: 'over', at: () => ({ x: fx.heroX, y: fx.heroY - 19 }) });
});

// ------------------------------------------------------------- hardly any left
const BEAT = 58;
/** How far the rim reaches in, frame by frame, in time with the beating heart in the corner: a push, a second one, then hardly anything. */
const SWELL = (t: number): number => (t < 3 ? 5 + t * 2 : t < 8 ? 10 : t < 12 ? 7 : t < 17 ? 9 : t < 24 ? 5 : t < 32 ? 3 : 2);
/** A thin rose rim along all four sides of the picture. It is only dots, thinner inwards, so that nothing is hidden. */
paint('over', (ctx, _cx, _cy, fx, g) => {
  if (g.save.hp > 2 || g.p.dead || g.mode !== 'play' || g.script.active) return;
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const deep = fx.calm ? 4 : SWELL(fx.now % BEAT) - (g.save.hp > 1 ? 1 : 0);
  ctx.drawImage(rimPicture(w, h, deep), 0, 0);
});
const rims: HTMLCanvasElement[] = [];
function rimPicture(w: number, h: number, deep: number): HTMLCanvasElement {
  const made = rims[deep];
  if (made) return made;
  const c = (rims[deep] = document.createElement('canvas'));
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  for (let d = 0; d < deep; d++) {
    // Half of the dots, then fewer and fewer, evenly strewn.
    const full = 8.5 * (1 - d / deep);
    ctx.fillStyle = d < deep / 3 ? '#d8527c' : '#b84470';
    const dot = (x: number, y: number): void => {
      if (BAYER[(y & 3) * 4 + (x & 3)]! < full) ctx.fillRect(x, y, 1, 1);
    };
    for (let x = d; x < w - d; x++) {
      dot(x, d);
      dot(x, h - 1 - d);
    }
    for (let y = d + 1; y < h - d - 1; y++) {
      dot(d, y);
      dot(w - 1 - d, y);
    }
  }
  return c;
}

// -------------------------------------------------------------------- the end
/** Frames the words wait so that he can be seen to fall. (Whoever presses the button does not wait.) */
export const FALL = 84;
let last: { g: Game | null; tick: number } = { g: null, tick: 0 };
export const heroFalls = (g: Game): boolean => g.mode === 'gameover' && last.g === g && g.feel.tick - last.tick < FALL;

/** Lying on his side, his face towards us: 0 head to the right, 1 to the left. */
const LIE = [
  '...............kkkk..',
  '..........kkkkkhhhhk.',
  '.kk..kkkkkcccckhhhhhk',
  'kbbkkllllkcCCCkhsssshk'.slice(0, 21),
  'kbbklllllkcCCCCksskssk'.slice(0, 21),
  'kbbkLLLLLkcCCCCkssssk',
  '.kkkkkkkkkkkssskkkkk.',
  '...........kkkk......',
];
const COAT: Record<string, string> = { k: '#1f1a24', h: '#6b4a2f', s: '#f0c8a0', c: '#4a8fae', C: '#2f6f8f', l: '#4a4166', L: '#3b3350', b: '#6b4a2f' };
defineFx('lying', 21, 8, 2, (p, f) => LIE.forEach((row, y) => [...row].forEach((c, x) => c !== '.' && p.px(f ? 20 - x : x, y, COAT[c]!))));
/** His hat: seen from above, tilted, on edge. */
defineFx('hat', 13, 9, 3, (p, f) => {
  const [rx, ry] = [[6, 3], [4.5, 4], [2.4, 4.4]][f]! as [number, number];
  p.ell(6.5, 4.5, rx + 0.5, ry, '#1f1a24');
  p.ell(6.5, 4.5, rx - 0.5, ry - 1, '#e0c070');
  p.ell(6.5, 4 - (f ? 0 : 1), rx * 0.5, ry * 0.55, '#fff2c0');
  if (f === 0) p.rect(4, 4, 5, 1, '#a8603a');
});

const FLARE = ramp('#ffffff', '#e3ffff', '#8fe0ea', '#4aa0bc');
on('die', (e, fx, g) => {
  last = { g, tick: e.tick };
  const at = heroSprite(g);
  const face = DIR[g.p.facing];
  const x = at.x + 8;
  const y = at.y + 14;
  fx.ring(x, y - 6, 4, 26, 14, FLARE, { thick: 3, flat: 0.8, layer: 'over' });
  // The spark of the wand leaves him, sinks, and goes out on the floor.
  fx.later(30, () => fx.spray({ ramp: FLARE, shape: 'cross', speed: [4, 12], up: [6, 20], grav: 30, life: [20, 34], size: [3, 1], layer: 'over' }, 3, x + 5, y - 8));
  fx.act(36000, () => (g.mode !== 'gameover' ? false : undefined), (ctx, cx, cy, t) => {
    // The world goes, in steps; a pool of light stays on him, and shrinks.
    const steps = t < 5 ? 0 : t < 12 ? 0.45 : t < 20 ? 0.75 : 0.93;
    if (steps > 0) {
      const w = ctx.canvas.width;
      const h = ctx.canvas.height;
      const r = t < 62 ? 27 - Math.floor(t / 8) : Math.max(0, 19 - (t - 62) * 1.3);
      const px = Math.round(x - cx);
      const py = Math.round(y - 4 - cy);
      ctx.fillStyle = '#12060c';
      const wide = (j: number, q: number): number => Math.round(Math.sqrt(Math.max(0, q * q - (j / 0.7) ** 2)));
      const top = Math.max(0, py - Math.round(r * 0.7));
      const end = Math.min(h, py + Math.round(r * 0.7) + 1);
      ctx.globalAlpha = steps;
      ctx.fillRect(0, 0, w, top);
      ctx.fillRect(0, end, w, h - end);
      for (let j = top; j < end; j++) {
        const o = wide(j - py, r);
        ctx.fillRect(0, j, px - o, 1);
        ctx.fillRect(px + o, j, w - px - o, 1);
      }
      // (A half-lit rim.)
      ctx.globalAlpha = steps * 0.55;
      for (let j = top; j < end; j++) {
        const o = wide(j - py, r);
        const i = r > 8 ? wide(j - py, r - 6) : 0;
        ctx.fillRect(px - o, j, o - i, 1);
        ctx.fillRect(px + i, j, o - i, 1);
      }
      ctx.globalAlpha = 1;
    }
    if (t >= 76) return;
    const px = at.x - Math.round(cx);
    const py = at.y - Math.round(cy);
    if (t < 6) drawSprite(ctx, 'hero:back', face * 2, px + (t % 2 ? 1 : -1), py, { flash: t < 4 });
    else if (t < 20) drawSprite(ctx, 'hero:back', face * 2 + ((t >> 2) & 1), px, py);
    else if (t < 46) drawSprite(ctx, 'hero:kneel', face * 2, px, py + (t < 23 ? 1 : 0));
    else {
      const left = face === 2;
      const s = left ? -1 : 1;
      if (t < 50) drawSprite(ctx, 'hero:kneel', face * 2, px + s * 2, py + 1);
      else fx.cell(ctx, 'lying', left ? 1 : 0, px + 8 + s * 4, py + 12, 0, 0, 0, 0);
      // The hat comes off, and rolls a little way on.
      const q = Math.min(1, Math.max(0, t - 46) / 16);
      if (t >= 50) fx.cell(ctx, 'hat', t < 54 ? 1 : t < 58 ? 2 : 0, px + 8 + s * (12 + q * 9), py + 11 - Math.round(Math.sin(q * Math.PI) * 5) + (q >= 1 ? 1 : 0), 0, 0, 0, 0);
    }
    // The tip of the wand: a cross, a smaller one, one dot, dark.
    const glow = t < 30 ? 2 : t < 48 ? 1 : t < 66 ? 0 : -1;
    if (glow >= 0) {
      const wx = px + (face === 2 ? 0 : 15) + (t >= 50 ? (face === 2 ? -1 : 1) : 0);
      const wy = py + (t < 20 ? 8 : t < 46 ? 12 : 15);
      ctx.fillStyle = inkOf(FLARE[2 - glow]!);
      ctx.fillRect(wx - glow, wy, glow * 2 + 1, 1);
      ctx.fillRect(wx, wy - glow, 1, glow * 2 + 1);
    }
  }, 'over');
});
