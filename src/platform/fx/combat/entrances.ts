// How a guardian comes into its room. The same for all: the light goes, for two
// thirds of a second something happens that only this one does, and then it
// roars. The picture stands in for the sleeping body (see pen.ts); the moment
// the body stirs by itself, it takes over.

import type { Game } from '../../../game/game';
import type { Actor } from '../../../game/types';
import { drawSprite } from '../../art';
import { type Fx } from '../core';
import { inkOf, RAMPS, ramp, type Ramp } from '../palette';
import type { Spray } from '../particles';
import { chips, puffs } from '../effects/strike';
import { ceiling } from './boss';
import { bodyOf, inkedBody, piecesOf, tonedBody, type Body } from './body';
import { EIGHT, eyes, faint, grip, iceBlock, oval, ribbon, rows, stone } from './figures';
import { idOf, type Guard } from './guards';
import { dim, floorLight, putTurned } from './parts';
import { roar, standIn } from './pen';
import { airPic } from './room';

type Ctx = CanvasRenderingContext2D;
interface Stand { b: Body; x: number; y: number; foot: number; r: Ramp; a: Actor }
/** `draw` paints it at frame t of LIFE; `step` runs first. */
interface Entrance { draw(ctx: Ctx, cx: number, cy: number, t: number, k: number): void; step?(t: number): void }

const LIFE = 42;
const DARK = ramp('#5a525c', '#4a424c', '#332d38', '#241d28');
const BARK = ramp('#6b5a44', '#4a3c30', '#33291f', '#241d1a');
const ROCK = ramp('#99958b', '#77736c', '#5e5c5a', '#3a3638');
const COAL = ramp('#4a424c', '#332d38', '#241d28', '#1a1420');
const ICE = ramp('#ffffff', '#e3ffff', '#abdcf0', '#75b8dc');
const BLAST: Spray = { ramp: RAMPS.steam, shape: 'puff', speed: [16, 50], up: [10, 30], grav: -6, drag: 0.2, life: [18, 34], size: [5, 1.6] };
/** Nothing that flies in crosses the hero. */
const onHero = (fx: Fx, x: number, y: number, r = 13): boolean => Math.hypot(x - fx.heroX, y - fx.heroY + 6) < r;
const jerk = (t: number, every: number): number => (t % every < 2 ? (t % 2 ? 1 : -1) : 0);

/** The armour fills from the feet with what drives it. */
const fills = (more: (fx: Fx, s: Stand, y: number, t: number) => void) => (fx: Fx, s: Stand): Entrance => {
  const { b, r } = s;
  const dead = tonedBody(b, DARK);
  const level = (t: number): number => b.h * (1 - Math.max(0, Math.min(1, (t - 5) / 30)));
  return {
    step: (t) => void (t > 5 && t < 35 && t % 3 === 0 && more(fx, s, b.y + level(t), t)),
    draw(ctx, cx, cy, t) {
      const y = Math.round(level(t));
      rows(ctx, dead.img, b, 0, y, cx, cy);
      rows(ctx, b.img, b, y, b.h, cx, cy, jerk(t, 9));
      // The surface of it, bright, inside the outline only.
      if (t > 5 && y > 1) {
        rows(ctx, inkedBody(b, inkOf(r[2]!)), b, y - 2, y, cx, cy);
        rows(ctx, inkedBody(b, '#ffffff'), b, y, y + 1, cx, cy);
      }
    },
  };
};

const WAYS: Record<string, (fx: Fx, s: Stand) => Entrance> = {
  // A dead tree. It opens one eye, then the other.
  d01_warden(fx, { b, x }) {
    const tree = tonedBody(b, BARK);
    const y = b.y + b.h * 0.42;
    return {
      step(t) {
        if (t === 28) chips(fx, 'leaves', null, x, b.y + 4, 0, 0, 1.6);
        if (t > 26 && t % 4 === 0) chips(fx, 'bark', null, x + fx.rr(-6, 6), b.y + b.h * 0.6, 0, 0, 0.3);
      },
      draw(ctx, cx, cy, t) {
        const wake = t < 26 ? 0 : b.h * Math.min(1, (t - 26) / 14);
        const o = t < 26 ? 0 : jerk(t, 4);
        rows(ctx, tree.img, b, wake, b.h, cx, cy, o);
        rows(ctx, b.img, b, 0, wake, cx, cy, o);
        if (t > 34) return;
        for (const [s, from] of [[-1, 6], [1, 13]] as const) {
          const own = t - from;
          if (own < 0) continue;
          const open = own < 2 || (t > 20 && t < 23) ? 0 : 1;
          const px = Math.round(x + s * 4 - cx) - 1;
          ctx.fillStyle = '#1f1a14';
          ctx.fillRect(px - 1, Math.round(y - cy) - open - 1, 5, open * 2 + 3);
          ctx.fillStyle = '#f4f8a0';
          ctx.fillRect(px, Math.round(y - cy) - open, 3, open * 2 + 1);
        }
      },
    };
  },
  // A bud that opens in four pushes.
  d01_hollow_bloom(fx, { b, x, y, r }) {
    const W = [0.42, 0.62, 0.84, 1.1, 1];
    const H = [0.8, 0.95, 0.9, 1.04, 1];
    const at = (t: number): number => (t < 12 ? 0 : t < 20 ? 1 : t < 28 ? 2 : t < 35 ? 3 : 4);
    return {
      step(t) {
        if (t === 12 || t === 20 || t === 28 || t === 35) fx.spray({ ramp: r, shape: 'leaf', speed: [20, 60], up: [30, 70], grav: 90, drag: 0.1, sway: 5, life: [50, 90], size: [3, 3] }, 5, x, y - 4);
      },
      draw(ctx, cx, cy, t) {
        const i = at(t);
        const w = Math.round(b.w * W[i]!) + (t < 12 ? jerk(t, 6) : 0);
        const h = Math.round(b.h * H[i]!);
        ctx.drawImage(b.img, Math.round(x - w / 2 - cx), Math.round(b.y + b.h - h - cy), w, h);
      },
    };
  },
  d02_sentinel: fills((fx, s, y) => fx.spray({ ramp: RAMPS.water, shape: 'dot', speed: [14, 40], up: [20, 50], grav: 380, life: [18, 30], size: [2.4, 1], land: 'die' }, 2, s.x, y)),
  d04_storm_sentinel: fills((fx, s, y, t) => fx.spray({ ramp: RAMPS.gale, shape: 'streak', speed: [40, 80], up: [0, 10], grav: 0, drag: 0.1, life: [12, 20], size: [6, 2] }, 2, s.x, y, t % 2 ? 1 : -1, 0)),
  d05_arc_sentinel: fills((fx, s, y) => {
    const d = fx.r() < 0.5 ? 1 : -1;
    fx.arc(s.x + d * s.b.w * 0.3, y, s.x + d * (s.b.w * 0.5 + 12), y + fx.rr(-8, 8), 6, RAMPS.lightning, { jag: 4 });
  }),
  // A great shadow goes round in the water, closer and closer; then it comes up.
  d02_abyssal_maw(fx, { b, x, foot }) {
    return {
      step(t) {
        if (t % 9 === 2) fx.ring(x, foot - 6, 10, 34, 22, RAMPS.water, { flat: 0.5, thick: 2, layer: 'floor' });
        if (t === 26) fx.spray({ ramp: RAMPS.water, shape: 'dot', speed: [20, 60], up: [60, 120], grav: 380, life: [24, 40], size: [3, 1.4], land: 'die' }, 14, x, foot - 6);
      },
      draw(ctx, cx, cy, t) {
        if (t < 27) {
          const far = 44 * (1 - t / 27);
          const an = t * 0.26;
          for (let i = 3; i >= 0; i--) oval(ctx, x + Math.cos(an - i * 0.3) * far - cx, foot - 8 + Math.sin(an - i * 0.3) * far * 0.45 - cy, 13 - i * 3, 5 - i, '#14202e');
          return;
        }
        const up = Math.min(1, (t - 26) / 12);
        const h = Math.round(b.h * up);
        ctx.drawImage(b.img, 0, 0, b.w, h, Math.round(b.x + jerk(t, 5) - cx), Math.round(b.y + b.h - h - cy), b.w, h);
      },
    };
  },
  // A mound runs through the floor from the wall, stops, and out it comes.
  d03_burrower(fx, { b, x, foot }) {
    const s = fx.heroX < x ? 1 : -1;
    const at = (t: number): number => x + s * 62 * (1 - Math.min(1, t / 25)) ** 1.4;
    return {
      step(t) {
        if (t < 26 && t % 3 === 0) {
          chips(fx, 'dirt', null, at(t) + s * 6, foot - 2, s, 0, 0.4);
          puffs(fx, 1, at(t) + s * 8, foot, s, 0);
        }
        if (t === 28) {
          chips(fx, 'rock', null, x, foot - 4, 0, 0, 2.4);
          for (const d of [-1, 1]) puffs(fx, 5, x + d * 8, foot, d, 0);
        }
      },
      draw(ctx, cx, cy, t) {
        const px = at(t) - cx;
        if (t < 28) {
          const j = t % 4 < 2 ? 1 : 0;
          oval(ctx, px, foot - 2 - cy, 12, 5 + j, '#4a3a34');
          oval(ctx, px, foot - 4 - cy, 10, 4 + j, '#b8925a');
          oval(ctx, px - s * 3, foot - 6 - cy, 5, 2, '#e6c88a');
          return;
        }
        const q = Math.min(1, (t - 27) / 7);
        const h = Math.round(b.h * q);
        const hop = t < 34 ? 0 : t < 38 ? -4 : 0;
        ctx.drawImage(b.img, 0, 0, b.w, h, Math.round(b.x - cx), Math.round(b.y + b.h - h + hop - cy), b.w, h);
      },
    };
  },
  // Splinters fly in from all sides and each finds its place.
  d03_crystal_colossus(fx, { b, x, y }) {
    const list = piecesOf(b, 'lumps', 9, '#ffffff');
    const home = (i: number): number => 11 + i * 3;
    return {
      step(t) {
        list.forEach((p, i) => { if (t === home(i)) fx.play('tick', b.x + p.ox, b.y + p.oy, { every: 2 }); });
      },
      draw(ctx, cx, cy, t) {
        list.forEach((p, i) => {
          const k = Math.min(1, t / home(i));
          const ax = p.ox - b.w / 2;
          const ay = p.oy - b.h / 2;
          const l = Math.hypot(ax, ay) || 1;
          const far = 58 * (1 - k * k);
          const px = x + ax + (ax / l) * far;
          const py = y + ay + (ay / l) * far * 0.8;
          if (!onHero(fx, px, py, 18)) putTurned(ctx, p.img, px - cx, py - cy, Math.round((1 - k) * 5));
        });
      },
    };
  },
  // First only its shadow, growing; then it is there, with all the wind it brought.
  d04_tempest_wyrm(fx, { b, x, foot }) {
    return {
      step(t) {
        if (t !== 28) return;
        for (const s of [-1, 1]) {
          puffs(fx, 6, x + s * 8, foot, s, 0);
          fx.spray({ ramp: RAMPS.gale, shape: 'streak', speed: [70, 130], spread: 0.5, up: [0, 14], z: [2, 16], grav: 0, drag: 0.15, life: [18, 30], size: [8, 2] }, 8, x, foot - 6, s, 0);
        }
      },
      draw(ctx, cx, cy, t) {
        const k = Math.min(1, t / 28);
        oval(ctx, x - cx, foot - 1 - cy, 3 + k * b.w * 0.42, 1 + k * 4, '#14121a');
        const z = t < 10 ? 200 : t < 28 ? 110 * (1 - ((t - 10) / 18) ** 2) : t < 32 ? 0 : t < 37 ? 3 : 0;
        if (z < 180) ctx.drawImage(b.img, Math.round(b.x - cx), Math.round(b.y - z - cy) + (t >= 28 && t < 31 ? 2 : 0), b.w, b.h - (t >= 28 && t < 31 ? 2 : 0));
      },
    };
  },
  // Lamp after lamp comes on, each with a hiss; it rattles harder and harder.
  d05_living_engine(fx, { b }) {
    const cold = tonedBody(b, DARK);
    const lamps = [[0.24, 0.62], [0.76, 0.62], [0.3, 0.32], [0.7, 0.32], [0.5, 0.48]] as const;
    return {
      step(t) {
        const i = Math.floor(t / 7);
        const l = lamps[i];
        if (t % 7 === 3 && l) fx.spray(BLAST, 5, b.x + b.w * l[0], b.y + b.h * l[1], l[0] < 0.5 ? -1 : 1, 0);
      },
      draw(ctx, cx, cy, t) {
        const o = t > 30 ? (t % 2 ? 1 : -1) : jerk(t, 7);
        rows(ctx, t > 36 ? b.img : cold.img, b, 0, b.h, cx, cy, o);
        if (t > 36) return;
        lamps.forEach(([u, v], i) => {
          if (t < i * 7 + 3) return;
          const px = Math.round(b.x + b.w * u - cx) + o;
          const py = Math.round(b.y + b.h * v - cy);
          ctx.fillStyle = '#8a5a2a';
          ctx.fillRect(px - 2, py - 2, 5, 5);
          ctx.fillStyle = t < i * 7 + 6 ? '#ffffff' : '#ffd25a';
          ctx.fillRect(px - 1, py - 1, 3, 3);
        });
      },
    };
  },
  // A mask sinks down out of the dark, and somebody is behind it after all.
  d06_faceless_keeper(fx, { b, x, y }) {
    void y;
    return { draw(ctx, cx, cy, t) {
      if (t > 20) faint(ctx, b, (t - 20) / 16, cx, cy);
      const k = Math.min(1, t / 22);
      if (t < 38) fx.cell(ctx, 'mask', 0, x + Math.sin(t * 0.22) * 9 * (1 - k), b.y + 6 - 46 * (1 - k) ** 1.5, 0, t > 32 ? 2 : 0, cx, cy);
    } };
  },
  // A slit of light, and he steps through it.
  d07_rift_knight(_fx, { b, x }) {
    return { draw(ctx, cx, cy, t) {
      const px = Math.round(x - cx);
      if (t < 14) {
        const h = Math.round((b.h + 12) * Math.min(1, t / 9));
        const y = Math.round(b.y + b.h / 2 - h / 2 - cy);
        for (const [o, c] of [[-1, '#c77dff'], [1, '#74538e'], [0, '#ffffff']] as const) {
          ctx.fillStyle = c;
          ctx.fillRect(px + o * (t > 10 ? 2 : 1), y, 1, h);
        }
        return;
      }
      const k = Math.min(1, (t - 13) / 16);
      const w = Math.max(3, Math.round(b.w * k));
      const off = Math.round((1 - k) * 9 + (t < 36 ? 2 : 0));
      const y = Math.round(b.y - cy);
      if (off > 0) {
        ctx.drawImage(inkedBody(b, '#c77dff'), px - (w >> 1) - off, y, w, b.h);
        ctx.drawImage(inkedBody(b, '#74538e'), px - (w >> 1) + off, y, w, b.h);
      }
      ctx.drawImage(b.img, px - (w >> 1), y, w, b.h);
    } };
  },
  // Rubble on the floor. It lets go of the ground, stone by stone, and is somebody.
  d07_severed_titan(fx, { b, foot }) {
    const list = piecesOf(b, 'lumps', 10, '#74538e');
    return {
      step(t) {
        if (t % 4 === 1 && t < 34) fx.spray({ ramp: RAMPS.breach, shape: 'dot', speed: [2, 8], up: [30, 60], grav: 0, life: [16, 28], size: [2, 1], jitter: 14 }, 2, b.x + b.w / 2, foot - 2);
      },
      draw(ctx, cx, cy, t) {
        list.forEach((p, i) => {
          const ax = (p.ox - b.w / 2) / b.w;
          const ay = (p.oy - b.h / 2) / b.h;
          const own = Math.max(0, Math.min(1, (t - 8 - (((list.length - i) * 7) % 10) * 1.6) / 13));
          const k = own * own * (3 - 2 * own);
          const x0 = b.x + p.ox + ax * 40;
          const y0 = foot - 3 + ay * 14;
          putTurned(ctx, p.img, x0 + (b.x + p.ox - x0) * k - cx, y0 + (b.y + p.oy - y0) * k - (own > 0 && own < 1 ? 4 : 0) - cy, own < 0.6 ? i % 2 : 0);
        });
      },
    };
  },
  // Two of light come in from both sides, step by step and in time. They lift their batons, and are one.
  d08_choirmaster(fx, { b, x }) {
    const id = `${b.key.split('|')[0]!}:copy`;
    const y = b.y;
    return {
      step(t) {
        if (t < 24 && t % 8 === 1) puffs(fx, 1, x + fx.rr(-24, 24), b.y + b.h - 3);
        if (t === 26) fx.sound('bell_chord');
        if (t === 32) fx.ring(x, b.y + b.h - 5, 4, 34, 18, RAMPS.echo, { thick: 3, flat: 0.6, layer: 'floor' });
      },
      draw(ctx, cx, cy, t) {
        // Four steps, each with a halt.
        const n = Math.min(4, Math.floor(t / 7) + Math.min(1, (t % 7) / 3));
        const far = t < 24 ? 34 - n * 7 : Math.max(0, 13 - (t - 24) * 1.6);
        if (far < 1) return rows(ctx, b.img, b, 0, b.h, cx, cy);
        for (const s of [-1, 1]) drawSprite(ctx, id, t < 20 ? 0 : 1, Math.round(b.x + s * far - cx), Math.round(y - (t % 7 < 3 && t < 24 ? 1 : 0) - cy), { flip: s > 0 });
        if (t > 26) faint(ctx, b, (t - 26) / 8, cx, cy);
      },
    };
  },
  // Long pale bands come in from every side and wind themselves into a figure.
  d08_veilkeeper(fx, { b, x, y, r }) {
    return { draw(ctx, cx, cy, t) {
      if (t > 22) faint(ctx, b, (t - 20) / 16, cx, cy);
      for (let i = 0; i < 9; i++) {
        const k = Math.max(0, Math.min(1, (t - i * 1.6) / 22));
        if (k <= 0 || k >= 1) continue;
        const an = (i / 9) * Math.PI * 2 + k * 1.6;
        const far = 6 + 74 * (1 - k * k);
        if (onHero(fx, x + Math.cos(an) * far, y + Math.sin(an) * far * 0.7, 30)) continue;
        ribbon(ctx, x + Math.cos(an) * far - cx, y + Math.sin(an) * far * 0.7 - cy, Math.cos(an + 0.5), Math.sin(an + 0.5) * 0.7, 30 * (1 - k * 0.6), t, i, r);
      }
    } };
  },
  // Roots first; they lift it out of the ground.
  opt_rootmaw(fx, { b, x, foot }) {
    return {
      step(t) {
        if (t % 5 === 0) {
          chips(fx, 'dirt', null, x + fx.rr(-12, 12), foot - 2, 0, 0, 0.6);
          puffs(fx, 1, x + fx.rr(-14, 14), foot);
        }
      },
      draw(ctx, cx, cy, t) {
        const up = Math.max(0, Math.min(1, (t - 12) / 22));
        const h = Math.round(b.h * up);
        if (h > 0) ctx.drawImage(b.img, 0, 0, b.w, h, Math.round(b.x + (up < 1 ? jerk(t, 4) : 0) - cx), Math.round(b.y + b.h - h - cy), b.w, h);
        const hold = Math.min(1, t / 12) * (t > 30 ? Math.max(0, (42 - t) / 12) : 1);
        if (hold > 0) grip(ctx, x - cx, foot - cy, b.w, b.h, hold, t);
      },
    };
  },
  // Small ones out of every corner; where they meet there is a great one.
  opt_gloomwing(fx, { b, x, y }) {
    return { draw(ctx, cx, cy, t) {
      if (t > 20) faint(ctx, b, (t - 18) / 18, cx, cy);
      for (let i = 0; i < 12; i++) {
        const k = Math.min(1, (t + (i % 4) * 2) / 36);
        if (k >= 1) continue;
        const an = i * 2.4 + k * 3.4;
        const far = 72 * (1 - k) ** 0.8;
        fx.cell(ctx, 'moth', ((t + i * 2) >> 2) % 2, x + Math.cos(an) * far, y + Math.sin(an) * far * 0.7 + Math.sin(t * 0.4 + i) * 2, 0, 0, cx, cy);
      }
    } };
  },
  // Only a boulder. It rocks. It has legs.
  opt_cragback(fx, { b, x, foot }) {
    const rock = tonedBody(b, ROCK);
    return {
      step(t) {
        if (t === 12 || t === 21) puffs(fx, 3, x + (t === 12 ? -8 : 8), foot);
        if (t === 30) {
          chips(fx, 'rock', null, x, foot - 8, 0, 0, 2);
          for (const s of [-1, 1]) puffs(fx, 4, x + s * 8, foot, s, 0);
        }
      },
      draw(ctx, cx, cy, t) {
        const shut = t < 30;
        const w = Math.round(b.w * (shut ? 0.86 : t < 34 ? 1.14 : 1));
        const h = Math.round(b.h * (shut ? 0.66 : t < 34 ? 1.1 : 1));
        const o = shut ? (t < 8 ? 0 : Math.round(Math.sin(t * 0.7) * (t < 20 ? 1 : 2))) : 0;
        ctx.drawImage(shut ? rock.img : b.img, Math.round(x - w / 2 + o - cx), Math.round(b.y + b.h - h - cy), w, h);
      },
    };
  },
  // It stands in a block of ice, as it has for years. The block cracks.
  opt_rimefang(fx, { b, x, y }) {
    return {
      step(t) {
        if (t === 14 || t === 22) fx.play('tick', x + (t === 14 ? -5 : 6), y - 2, { every: 2 });
        if (t !== 30) return;
        chips(fx, 'ice', null, x, y, 0, 0, 3.4);
        fx.spray({ ...BLAST, ramp: ICE }, 9, x, y + 6);
      },
      draw(ctx, cx, cy, t) {
        rows(ctx, b.img, b, 0, b.h, cx, cy, t > 30 ? jerk(t, 3) : 0);
        if (t >= 30) return;
        iceBlock(ctx, b, 1, cx - (t > 12 ? jerk(t, 8) : 0), cy);
        ctx.fillStyle = '#235a78';
        const n = t < 14 ? 0 : t < 22 ? 9 : 24;
        for (let i = 0; i < n; i++) ctx.fillRect(Math.round(x - 6 + i * 0.5 + Math.sin(i * 1.9) * 2 - cx), Math.round(b.y + i - cy), i % 4 ? 1 : 2, 1);
      },
    };
  },
  // Black as a stone. A line of light runs over it, and again, and the glass is awake.
  opt_glass_scarab(fx, { b, x, y }) {
    const dead = tonedBody(b, COAL);
    const shine = inkedBody(b, '#ffffff');
    return {
      step(t) {
        if (t === 35) fx.play('glintstar', x, y - 4, { every: 2, layer: 'over' });
      },
      draw(ctx, cx, cy, t) {
        const run = t < 18 ? t / 16 : (t - 19) / 16;
        const at = Math.round(run * (b.w + 8)) - 4;
        const awake = t < 19 ? 0 : Math.max(0, Math.min(b.w, at));
        const part = (img: HTMLCanvasElement, u0: number, u1: number): void => {
          const a = Math.max(0, u0);
          const n = Math.min(b.w, u1) - a;
          if (n > 0) ctx.drawImage(img, a, 0, n, b.h, Math.round(b.x + a - cx), Math.round(b.y - cy), n, b.h);
        };
        part(b.img, 0, awake);
        part(dead.img, awake, b.w);
        part(shine, at, at + 3);
        part(shine, at + 5, at + 6);
      },
    };
  },
  // A black figure. Then its fire catches, from the feet to the crown.
  opt_cinderlord(fx, { b, x, foot }) {
    const cold = tonedBody(b, COAL);
    return {
      step(t) {
        if (t > 8 && t % 3 === 0) fx.spray({ ramp: RAMPS.ember, shape: 'dot', speed: [6, 24], up: [40, 80], grav: -10, life: [20, 36], size: [2.6, 1], sway: 2, jitter: 6 }, 2, x, foot - 4);
        if (t === 34) fx.play('glintstar', x, b.y + 3, { every: 2, layer: 'over' });
      },
      draw(ctx, cx, cy, t) {
        const y = b.h * (1 - Math.max(0, Math.min(1, (t - 8) / 26)));
        rows(ctx, cold.img, b, 0, y, cx, cy);
        rows(ctx, b.img, b, y, b.h, cx, cy);
        if (t < 8 || y < 1) return;
        // The front burns.
        for (let i = 0; i < 6; i++) {
          const h = 3 + ((t + i * 5) >> 1) % 4;
          const px = Math.round(b.x + b.w * (0.2 + i * 0.12) - cx);
          ctx.fillStyle = '#f1a64e';
          ctx.fillRect(px, Math.round(b.y + y - cy) - h, 2, h);
          ctx.fillStyle = '#fff2c8';
          ctx.fillRect(px, Math.round(b.y + y - cy) - 1, 2, 2);
        }
      },
    };
  },
};

/** What drifts in its room comes running to it out of the corners. */
function summoned(fx: Fx, s: Stand, gd: Guard): void {
  const id = airPic(gd.anger.air, s.r);
  const list = Array.from({ length: fx.many(16) }, (_, i) => ({ an: i * 2.4 + fx.rr(-0.3, 0.3), far: fx.rr(60, 92), at: fx.rr(0, 16) }));
  fx.act(LIFE, null, (ctx, cx, cy, t) => {
    list.forEach((q, i) => {
      const k = (t - q.at) / 24;
      if (k <= 0 || k >= 1) return;
      const an = q.an + k * 0.9;
      const d = 8 + q.far * (1 - k * k);
      const px = s.x + Math.cos(an) * d;
      const py = s.y + Math.sin(an) * d * 0.75;
      if (!onHero(fx, px, py)) fx.cell(ctx, id, ((t + i * 3) >> 2) & 3, px, py, 0, k < 0.12 ? 2 : 0, cx, cy);
    });
  });
}

export function enter(fx: Fx, g: Game, a: Actor, gd: Guard): void {
  const id = idOf(a);
  if (id === 'vaelkor') return ascend(fx, g, a);
  if (id === 'd06_the_unseen') return watched(fx, g, a);
  const b = bodyOf(a, g);
  const s: Stand = { b, x: b.x + b.w / 2, y: b.y + b.h / 2, foot: Math.max(a.y + a.h, b.foot), r: gd.ramp, a };
  dim(fx, 76, 0.6, '#120c1c', 24);
  summoned(fx, s, gd);
  const way = WAYS[id]?.(fx, s);
  const up = (): boolean => a.dead || g.boss !== a || a.state !== 'sleep';
  if (way) {
    standIn(a, g, LIFE + 1);
    fx.act(LIFE, (t) => (up() ? (standIn(a, g, 0), false) : way.step?.(t)), (ctx, cx, cy, t, k) => way.draw(ctx, cx, cy, t, k));
  }
  fx.later(LIFE + 2, () => {
    if (a.dead || g.boss !== a) return;
    roar(a, g, 18);
    fx.ring(s.x, s.foot - 3, 6, 50, 18, gd.ramp, { thick: 4, flat: 0.6, layer: 'floor' });
    floorLight(fx, s.x, s.y, 56, 16, inkOf(gd.ramp[Math.min(2, gd.ramp.length - 1)]!), 26);
    for (const d of [-1, 1]) puffs(fx, 4, s.x + d * a.w * 0.4, a.y + a.h, d, 0);
    ceiling(fx, g, 5);
  });
}

/** The Unseen: nobody comes in. But eyes open in the dark, one pair after another; they all look at him, and all shut at once. */
function watched(fx: Fx, g: Game, a: Actor): void {
  dim(fx, 78, 0.8, '#120c1c', 14);
  const list: { x: number; y: number; at: number }[] = [];
  for (let i = 0; i < 60 && list.length < 8; i++) {
    const x = g.cam.x + fx.rr(16, 144);
    const y = g.cam.y + fx.rr(28, 128);
    if (fx.ground(x, y) === 1 || Math.hypot(x - fx.heroX, y - fx.heroY + 6) < 26 || list.some((q) => Math.abs(q.x - x) < 24 && Math.abs(q.y - y) < 14)) continue;
    list.push({ x, y, at: 4 + list.length * 6 });
  }
  fx.act(68, () => (a.dead ? false : undefined), (ctx, cx, cy, t) => {
    list.forEach((q, i) => {
      const own = t - q.at;
      if (own < 0) return;
      const left = 64 - t;
      if (left < 0) return;
      const open = Math.min(own < 2 ? 0 : own < 4 ? 1 : 2, left < 2 ? 0 : left < 4 ? 1 : 2);
      const look = Math.sign(fx.heroX - q.x) * (own > 10 ? 1 : 0);
      eyes(ctx, q.x - cx, q.y - cy, open, i % 3 ? '#f0c8e8' : '#ffffff', 6);
      if (open > 1 && look) {
        ctx.fillStyle = '#2c2433';
        for (const s of [-1, 1]) ctx.fillRect(Math.round(q.x - cx) + s * 6 - 2 + (look > 0 ? 3 : 0), Math.round(q.y - cy) - 1, 2, 2);
      }
    });
  }, 'over');
}

/** Vaelkor: a black figure in a dark hall. The eight stones he took come up round him one by one, each in its light; then he shuts his hand, and his ward closes. */
function ascend(fx: Fx, g: Game, a: Actor): void {
  const own = bodyOf(a, g);
  const black = tonedBody(own, COAL);
  const x = own.x + own.w / 2;
  const foot = own.foot;
  const y = own.y + own.h * 0.5;
  const SHUT = 60;
  dim(fx, 84, 0.72, '#120c1c', 10);
  standIn(a, g, SHUT + 1);
  const at = (i: number, t: number): { x: number; y: number } => {
    const an = (i / 8) * Math.PI * 2 - Math.PI / 2 + Math.max(0, t - 48) * 0.03;
    const far = t < 52 ? 1 : Math.max(0, 1 - ((t - 52) / 8) ** 2);
    return { x: x + Math.cos(an) * 34 * far, y: y + Math.sin(an) * 27 * far };
  };
  fx.act(SHUT, (t) => {
    if (a.dead || a.state !== 'sleep') return void standIn(a, g, 0), false;
    const i = Math.floor(t / 6);
    if (t % 6 === 2 && i < 8) {
      const p = at(i, t);
      floorLight(fx, p.x, p.y + 6, 24, 16, inkOf(EIGHT[i]![2]!), SHUT - t);
      fx.spray({ ramp: EIGHT[i]!, shape: 'cross', speed: [10, 40], up: [10, 40], grav: 160, life: [12, 22], size: [3, 1] }, 4, p.x, p.y);
    }
    return undefined;
  }, (ctx, cx, cy, t) => {
    const lit = t > 50;
    rows(ctx, lit ? own.img : black.img, own, 0, own.h, cx, cy, 0, lit ? -1 : 0);
    if (!lit) eyes(ctx, x - cx, own.y + 5 - cy, 0, '#7fe3ea', 3);
    for (let i = 0; i < 8; i++) {
      const from = i * 6 + 2;
      if (t < from) continue;
      const p = at(i, t);
      const up = Math.max(0, 5 - (t - from)) * 3;
      stone(ctx, p.x - cx, p.y + up - cy, EIGHT[i]!, t - from < 7 ? 2 : 1);
    }
  });
  fx.later(SHUT, () => {
    if (a.dead || g.boss !== a) return;
    roar(a, g, 10);
    fx.warp(x, y, 6, 90, 22, 3);
    fx.ring(x, foot - 4, 8, 92, 24, RAMPS.breach, { thick: 6, flat: 0.65, layer: 'floor' });
    floorLight(fx, x, y, 64, 8, '#a060e0', 20);
  });
}

export const hasEntrance = (id: string): boolean => id === 'vaelkor' || id === 'd06_the_unseen' || WAYS[id] !== undefined;
