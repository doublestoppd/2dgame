// The gift of Echo. Without a word it has to say: there is one more of you, and it does what you do.
//
//   0       the second     of the two in the sign the right one begins to breathe by itself
//   out     out            it runs out of its channels and down the stone, and stands at the foot of it: himself, in light
//   stands  to him         it comes to meet him and stands before him as in a glass
//   call    call           he lifts the wand. A breath later it lifts the wand
//   spread  the row        and as between two mirrors there are more of them, to the left and to the right, each a little fainter
//   again   once more      he lowers it and lifts it, and it goes through them all, from him to the ends of the hall
//   fold    fold           each steps into the next, the last into the first, and that one into him

import { PLAYER } from '../../../core/config';
import { drawSprite } from '../../art';
import { Pix } from '../../art/draw';
import { ECHO_INK, echoed } from '../../art/echoart';
import type { Point } from '../core';
import { inkOf, RAMPS } from '../palette';
import type { Spray } from '../particles';
import { cinematic, type Stage } from './stage';
import { foldIn, given, spent } from './tools';

const [BLUE, IVORY] = ECHO_INK;
const LIGHT = '#ffe9b0';
/** How far before him the other stands; how far from one to the next in the row; how many there are on either side. */
const FACE = 24, APART = 20, MANY = 3;
/** Frames until the other does what he does, and until the next in the row does it. */
const BREATH = 10, NEXT = 7;
/** One after another they step out of the row and into it. */
const SLIDE = 10;
const smooth = (k: number): number => { const q = Math.max(0, Math.min(1, k)); return q * q * (3 - 2 * q); };

// --------------------------------------------------------------- pictures
/** Any picture of the hero as his echo: 18 x 18, one pixel larger all round. The other way round, as in a glass. */
const figures = new Map<string, HTMLCanvasElement>();
function figure(sprite: string, frame: number, flip: boolean, white = false): HTMLCanvasElement {
  const key = `${sprite}|${frame}|${flip}|${white}`;
  let c = figures.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 18;
  const o = c.getContext('2d', { willReadFrequently: true })!;
  drawSprite(o, sprite, frame, 0, 0, { flip });
  const d = o.getImageData(0, 0, 16, 16).data, src = new Pix(16, 16), out = new Pix(18, 18);
  for (let i = 0; i < 256; i++) if (d[i * 4 + 3]! > 200) src.px(i % 16, i >> 4, `#${[0, 1, 2].map((k) => d[i * 4 + k]!.toString(16).padStart(2, '0')).join('')}`);
  echoed(src, out);
  o.clearRect(0, 0, 18, 18);
  for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
    const k = out.get(x, y);
    if (!k) continue;
    o.fillStyle = white ? (k === BLUE ? '#e8b85a' : k === '#ffffff' || k === IVORY ? '#ffffff' : '#fff3d0') : k;
    o.fillRect(x, y, 1, 1);
  }
  figures.set(key, c);
  return c;
}
const left = (x: number): number => Math.round(x) - 5 - PLAYER.hitboxOffsetX;
const top = (y: number): number => Math.round(y) - 8 - PLAYER.hitboxOffsetY;

/** Does he hold the wand up at frame `t`? The others ask the same of a moment ago. */
const raised = (s: Stage, t: number): boolean => (t >= s.at('call') && t < s.at('lower')) || t >= s.at('again');
/** The frame in which they feel what he does: `r` places down the row, on his side or on the other. */
const late = (r: number, other: boolean): number => (other ? BREATH : 0) + r * NEXT;

/** Where all of them stand when the row is whole: his feet, and the places of the others. */
export const choir = (hero: Point): Point[] => [0, -FACE].flatMap((dy) => Array.from({ length: MANY * 2 + 1 }, (_, i) => ({ x: hero.x + (i - MANY) * APART, y: hero.y + dy })));
/** Where the other one is: at the foot of the stone, then before him, at last in him. */
function otherAt(s: Stage): Point {
  const from = { x: s.foot.x, y: s.foot.y + 7 }, to = { x: s.hero.x, y: s.hero.y - FACE };
  const k = s.part('stands', 'show'), q = smooth((s.t - s.at('fold') - MANY * 6 - 4) / 14);
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k + (s.hero.y - to.y) * q };
}
/** How far down the row number `r` stands (in places), or null while it is still in the one before it. */
function placeOf(s: Stage, r: number): number | null {
  const out = s.t - s.at('spread') - (r - 1) * 7, home = s.t - s.at('fold') - (MANY - r) * 6;
  if (out < 0 || home >= SLIDE) return null;
  return r - 1 + smooth(out / SLIDE) - smooth(home / SLIDE);
}
const FAINT = [1, 0.9, 0.7, 0.5] as const;
/** Frames since number `r` lifted his wand in the last call (-1: not up). */
function risen(s: Stage, r: number, other: boolean): number {
  const t = s.t - late(r, other);
  return !raised(s, t) ? -1 : t - (t >= s.at('again') ? s.at('again') : s.at('call'));
}

const MOTE: Spray = { ramp: RAMPS.echo, shape: 'cross', speed: [1, 7], up: [10, 24], z: [2, 14], grav: -6, drag: 0.1, life: [26, 46], size: [3, 1], jitter: 6, layer: 'over' };
const FALL: Spray = { ramp: RAMPS.echo, shape: 'dot', speed: [0, 6], up: [0, 6], grav: 30, life: [16, 30], size: [2, 1], jitter: 2, layer: 'over' };

/** The cells of the right one of the two, and where in the figure each of them ends. */
let cells: { x: number; y: number; at: number; tx: number; ty: number }[] = [];
let stones: { x: number; y: number; far: number }[] = [];
const POUR = 14;

/** The light at the tip of a wand: a cross that is large at first and stays small. */
function star(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, r: number): void {
  ctx.fillStyle = r < 2 ? IVORY : '#a9c0f2';
  ctx.fillRect(x - size, y, size * 2 + 1, 1);
  ctx.fillRect(x, y - size, 1, size * 2 + 1);
  if (size > 1) ctx.fillRect(x - 1, y - 1, 3, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x, y, 1, 1);
}

cinematic('echo', {
  dusk: '#6468a0',
  begin(s) {
    const mine = s.signs.cells.filter((c) => c.x >= 14);
    const body = figure('hum:hero', 0, true).getContext('2d')!.getImageData(0, 0, 18, 18).data, on: [number, number][] = [];
    for (let y = 17; y >= 0; y--) for (let x = 0; x < 18; x++) if (body[(y * 18 + x) * 4 + 3]! > 0) on.push([x, y]);
    // From the feet up: what lies lowest in the stone comes out first and stands lowest.
    mine.sort((p, q) => q.y - p.y || p.x - q.x);
    cells = mine.map((c, i) => { const [tx, ty] = on[Math.floor((i / mine.length) * on.length)]!; return { x: c.x, y: c.y, at: i / mine.length, tx, ty }; });
    // The stone singers along the walls hear it too.
    stones = s.all(/stoneguard|statue|bust|bell|herm/).slice(0, 6).map((o) => ({ x: o.x, y: o.y, far: Math.hypot(o.x - s.hero.x, o.y - s.hero.y) }));
  },
  step(s, fx) {
    const { hero, foot } = s, them = otherAt(s);
    // ---- it breathes in the stone
    if (s.t < s.at('out') && s.every(10)) fx.spray(MOTE, 1, s.sign.x + 7, s.sign.y + fx.rr(-6, 8));
    // ---- out of the stone, down over the steps
    if (s.hit('out')) {
      fx.light(s.sign.x + 6, s.sign.y, 34, 26, LIGHT, 34, { hold: 0.4 });
      fx.light(foot.x, foot.y + 4, 40, 40, LIGHT, 400, { at: () => (s.t < s.at('into') && s.t >= s.at('out') ? { x: otherAt(s).x, y: otherAt(s).y - 5 } : null), hold: 1 });
    }
    if (s.during('out', 'stands') && s.every(3)) fx.spray(FALL, 1, foot.x + fx.rr(-5, 5), foot.y - 4);
    if (s.hit('stands')) {
      fx.ring(them.x, them.y, 3, 20, 20, RAMPS.echo.slice(1), { thick: 2, flat: 0.45, layer: 'floor' });
      fx.spray(MOTE, 5, them.x, them.y);
    }
    // ---- he is drawn here, not by the game: what he does belongs to the call
    if (s.during('out', 'fold')) fx.gone = fx.now + 2;
    // ---- call, and answer
    for (const name of ['call', 'again']) {
      const wand = { x: hero.x + 7, y: hero.y - 14 };
      if (s.hit(name)) {
        fx.ring(wand.x, wand.y, 2, name === 'call' ? 20 : 26, 22, RAMPS.echo, { thick: 2, flat: 1, layer: 'over' });
        fx.light(wand.x, wand.y, 32, 16, LIGHT, 40);
        fx.spray(MOTE, 3, wand.x, wand.y);
      }
      // (The other one's answer, and that of the row, each as faint as he is.)
      for (let r = 0; r <= MANY; r++) for (const other of [false, true]) for (const side of r === 0 ? [0] : [-1, 1]) {
        if ((r === 0 && !other) || (name === 'call' && r > 0) || !s.hit(name, late(r, other))) continue;
        const x = hero.x + side * r * APART + 7, y = hero.y - 14 - (other ? FACE - 1 : 0);
        if (r < 2) fx.play('chime', x, y, { every: 3, layer: 'over' });
        fx.spray(MOTE, r < 2 ? 2 : 1, x, y);
        if (r === 0) fx.ring(x, y, 2, 20, 24, RAMPS.echo.slice(2), { thick: 1, flat: 1, layer: 'over' });
      }
    }
    // ---- the stones along the walls take it up
    for (const o of stones) if (s.hit('again', Math.round(12 + o.far * 0.3))) {
      fx.play('chime', o.x, o.y - 4, { every: 5, layer: 'over' });
      fx.light(o.x, o.y - 2, 24, 8, LIGHT, 34);
      fx.spray(MOTE, 2, o.x, o.y - 6);
    }
    if (s.hit('spread')) {
      for (const side of [-1, 1]) fx.light(hero.x, hero.y - 10, 40, 40, '#c8cdf0', s.at('fold') - s.at('spread') + 16, { at: () => (s.t < s.at('spread') ? null : { x: hero.x + side * APART * 1.8 * (smooth((s.t - s.at('spread')) / 24) - smooth((s.t - s.at('fold')) / 20)), y: hero.y - 10 }), hold: 1 });
    }
    // ---- into one another, into him, into the wand
    if (s.during('fold', 'into')) foldIn(s, fx, 24);
    if (s.hit('fold', MANY * 6 + 18)) {
      fx.ring(hero.x, hero.y - 6, 18, 5, 12, RAMPS.echo, { thick: 2, flat: 1.1, layer: 'over' });
      fx.heroMove(12, (t) => ({ w: t < 3 ? 2 : t < 6 ? 1 : 0 }));
    }
    if (s.hit('into')) {
      given(s, fx);
      fx.play('chime', s.tip.x, s.tip.y, { every: 5, layer: 'over' });
    }
  },
  floor(ctx, s, cx, cy) {
    // The glass between them: a fine line on the marble that runs out to both sides with the row.
    if (s.t >= s.at('show') && s.t < s.at('into')) {
      const wide = 9 * smooth((s.t - s.at('show')) / 10) + 62 * smooth((s.t - s.at('spread')) / 26) - 71 * smooth((s.t - s.at('fold')) / 26);
      const x = Math.round(s.hero.x - cx), y = Math.round(s.hero.y - FACE + 4 - cy);
      for (let i = 0; i < wide; i++) for (const side of [-1, 1]) {
        const u = i / 71;
        if (u > 0.4 && i % (u > 0.75 ? 2 : 4) === 0) continue;
        ctx.fillStyle = u < 0.35 ? '#ffffff' : u < 0.7 ? IVORY : '#a9c0f2';
        ctx.fillRect(x + side * i, y, 1, 1);
      }
    }
    // A pool of light under each of them.
    if (s.t < s.at('stands') || s.t >= s.at('into')) return;
    const p = otherAt(s);
    drawSprite(ctx, 'echo:pool', 0, left(p.x) - cx, top(p.y) + 11 - cy);
    for (let r = 1; r <= MANY; r++) {
      const at = placeOf(s, r);
      if (at === null) continue;
      for (const side of [-1, 1]) for (const y of [p.y, s.hero.y]) drawSprite(ctx, 'echo:pool', 0, left(s.hero.x + side * at * APART) - cx, top(y) + 11 - cy, { alpha: FAINT[r]! });
    }
  },
  mid(ctx, s, cx, cy) {
    // (To the very frame in which the game draws him again.)
    if (s.t < s.at('out') || s.fx.now >= s.fx.gone) return;
    if (raised(s, s.t)) drawSprite(ctx, 'hero:raise', 3, left(s.hero.x) - cx, top(s.hero.y) - cy - (risen(s, 0, false) < 6 ? 1 : 0));
    else drawSprite(ctx, 'hum:hero', 2, left(s.hero.x) - cx, top(s.hero.y) - cy);
  },
  over(ctx, s, cx, cy) {
    if (spent(s)) return;
    // ---- the sign: the right one is brighter and darker by itself, and then its place is empty
    const o = s.cut({ x: 0, y: 0 }), x0 = Math.round(o.x - cx), y0 = Math.round(o.y - cy);
    const out = s.at('out'), span = s.at('stands') - out - POUR, p = otherAt(s);
    const deep = Math.sin((s.t / out) * Math.PI * (s.calm ? 1 : 3));
    for (const c of cells) {
      const go = s.t - out - c.at * span;
      ctx.fillStyle = s.t < out ? (deep > 0.55 ? '#ffffff' : deep > 0 ? IVORY : inkOf(RAMPS.echo[3]!)) : BLUE;
      ctx.fillRect(x0 + c.x, y0 + c.y, 1, 1);
      if (go < 0 && s.t >= out) { ctx.fillStyle = IVORY; ctx.fillRect(x0 + c.x, y0 + c.y, 1, 1); }
      if (go < 0 || s.t >= s.at('stands') + 2) continue;
      // Down the stone in a bow, and into its place in the figure.
      const k = smooth(go / POUR), tx = left(p.x) - 1 + c.tx - cx, ty = top(p.y) - 1 + c.ty - cy;
      ctx.fillStyle = k < 0.5 ? '#ffffff' : IVORY;
      const n = k >= 1 ? 2 : 1;
      ctx.fillRect(Math.round(x0 + c.x + (tx - x0 - c.x) * k + Math.sin(k * Math.PI) * 5), Math.round(y0 + c.y + (ty - y0 - c.y) * k * k), n, 1);
    }
    if (s.during('call', 'fold') && raised(s, s.t)) { const u = risen(s, 0, false); star(ctx, left(s.hero.x) + 14 - cx, top(s.hero.y) + 1 - cy, u < 4 ? 4 : u < 10 ? 3 : 2, 0); }
    // ---- the others: those farther from us first
    if (s.t < s.at('stands')) return;
    const put = (x: number, y: number, r: number, other: boolean): void => {
      const u = risen(s, r, other), up = u >= 0, walks = other && r === 0 && s.t < s.at('show');
      // The call runs through them as light: whoever takes it up is white for a moment, and stands on his toes.
      const white = (other && r === 0 && s.t < s.at('stands') + 5) || (up && u < 6), jump = up && u < 7 ? (u < 2 || u > 4 ? 1 : 2) : 0;
      const img = up ? figure('hero:raise', other ? 1 : 3, other, white) : figure('hum:hero', (other ? 0 : 2) + (walks && ((s.t >> 3) & 1) ? 1 : 0), other, white);
      const px = left(x) - 1 - cx, py = top(y) - 1 - jump - cy;
      ctx.globalAlpha = white ? 1 : FAINT[r]!;
      ctx.drawImage(img, px, py);
      ctx.globalAlpha = 1;
      if (up) star(ctx, px + 15, py + 2, u < 4 ? 4 : u < 10 ? 3 : 2, r);
    };
    for (const other of [true, false]) {
      for (let r = MANY; r > 0; r--) {
        const at = placeOf(s, r);
        if (at === null) continue;
        for (const side of [-1, 1]) put(s.hero.x + side * at * APART, other ? p.y : s.hero.y, r, other);
      }
      if (other && s.t < s.at('fold') + MANY * 6 + 18) put(p.x, p.y, 0, true);
    }
    // It is in him: for a moment the light stands all round him.
    if (s.t >= s.at('fold') + MANY * 6 + 18) drawSprite(ctx, 'echo:halo', 0, left(s.hero.x) - 2 - cx, top(s.hero.y) - 2 - cy);
  },
});
