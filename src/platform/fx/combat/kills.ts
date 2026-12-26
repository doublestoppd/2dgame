// The end of a creature. The first six frames are the same for all of them (it
// hangs there, white, pressed flat by the blow), then each goes the way its
// kind must: a slime bursts, a beetle lands on its back, armour falls apart,
// a ghost comes undone, stone crumbles. Over in 40 frames; what lies on the
// floor crumbles soon after and never covers a find.

import type { FxEvent } from '../../../game/fx/events';
import type { Material } from '../../../game/fx/materials';
import type { Game } from '../../../game/game';
import type { Actor } from '../../../game/types';
import { darken } from '../../art/draw';
import { on, type Fx } from '../core';
import { chipsOf, inkOf, RAMPS, ramp, stuff, type Ramp } from '../palette';
import type { Spray } from '../particles';
import { BAYER, defineFx } from '../sprites';
import { blot, chips, lasting, OWN_KILLS, puffs, spellOf } from '../effects/strike';
import { bodyOf, tonedBody, type Body } from './body';
import { awayFrom, bows, crackLine, floorLight, fold, morph, shatter, strokeCrack, struck, tumble, unravel } from './parts';

/** Frames of the common beginning. */
const HOLD = 6;

const POOF: Spray = { ramp: ramp('#ffffff', '#efe6cc', '#cfc0a0', '#8f8790'), shape: 'puff', speed: [20, 50], up: [4, 20], grav: -14, drag: 0.03, life: [12, 22], size: [5.4, 1], jitter: 3, z: [2, 8] };
const GLINT: Spray = { ramp: RAMPS.white, shape: 'cross', speed: [20, 70], up: [20, 60], grav: 120, drag: 0.1, life: [10, 22], size: [3, 1], layer: 'over' };
const SMOKE: Spray = { ramp: RAMPS.soot, shape: 'puff', speed: [4, 16], up: [18, 34], grav: -8, drag: 0.3, life: [24, 44], size: [4.4, 1], sway: 2, jitter: 3, z: [3, 8] };
const DOTS: Spray = { ramp: RAMPS.ember, shape: 'dot', speed: [8, 40], up: [24, 64], grav: -10, drag: 0.25, life: [22, 46], size: [1.8, 1], sway: 2.5, jitter: 3, layer: 'over' };
const DRIP: Spray = { ramp: RAMPS.water, shape: 'dot', speed: [20, 62], up: [60, 120], grav: 420, drag: 0.3, life: [24, 40], size: [2.4, 1], land: 'die' };

/** The splash of a burst body, in its own colours: a bulge, a crown with drops flung from its points, the crown sinking back. */
function crown(r: Ramp): string {
  const id = `crown:${r.join()}`;
  const [lit, mid, deep] = [inkOf(r[0]!), inkOf(r[Math.min(2, r.length - 1)]!), inkOf(r[r.length - 1]!)];
  // (What is seen inside is the same stuff, not a hole.)
  const dark = darken(mid, 0.14);
  const high = [6, 11, 11, 7, 3];
  const wide = [6, 8, 9, 10, 10];
  defineFx(id, 40, 28, 5, (p, f) => {
    const cx = 20;
    const base = 23;
    const w = wide[f]!;
    const h = high[f]!;
    // The far wall of the crown, then the hollow, then the near wall with its points.
    p.ell(cx, base - h * 0.55, w * 0.95, 2.6 + h * 0.1, deep);
    p.ell(cx, base - h * 0.4, w * 0.8, 2.4, dark);
    for (let x = Math.ceil(cx - w); x <= cx + w; x++) {
      const u = (x - cx) / w;
      const point = Math.abs(((u * 2.5 + 10.5) % 1) - 0.5) * 2;
      const top = h * (0.45 + 0.55 * point) * (0.75 + 0.25 * Math.abs(u));
      const foot = base + Math.sqrt(Math.max(0, 1 - u * u)) * 3;
      // The points lean outwards.
      for (let y = 0; y < top; y++) {
        const k = y / top;
        p.px(Math.round(x + u * k * k * 5), Math.round(foot - y), k > 0.82 ? lit : u < -0.25 ? mid : u > 0.55 || k < 0.12 ? deep : mid);
      }
    }
    if (f < 4) p.rect(cx - Math.round(w * 0.5), base - Math.round(h * 0.25), 2, Math.max(1, Math.round(h * 0.4)), lit);
    // Drops torn loose from the points.
    if (f >= 1 && f <= 3) for (const u of [-1, -0.6, -0.2, 0.2, 0.6, 1]) {
      const x = Math.round(cx + u * (w + f * 2));
      const y = Math.round(base - h * 0.9 - [0, 3, 4, 1][f]! - (1 - Math.abs(u)) * 3);
      p.rect(x - 1, y, 3, 3, deep);
      p.rect(x - 1, y, 2, 2, f < 3 ? lit : mid);
    }
  });
  return id;
}
/** A puddle that is left of it; dries up. */
function puddle(fx: Fx, r: Ramp, x: number, y: number, life: number, w = 18, h = 11): void {
  const id = `splat:${w}:${r.join()}`;
  defineFx(id, w, h, 3, (p, f) => blot(p, w, h, f, inkOf(r[Math.min(2, r.length - 1)]!), inkOf(r[r.length - 1]!), inkOf(r[0]!)));
  fx.decal(id, x, y, life);
}

export type Ending = (fx: Fx, e: FxEvent, a: Actor, b: Body, x: number, y: number, big: boolean) => void;

/** Off to the side away from the hero, `n` pixels. */
const shy = (fx: Fx, x: number, y: number, n: number): { x: number; y: number } => {
  const w = awayFrom(fx, x, y);
  return w ? { x: x + w.x * n, y: y + w.y * n * 0.6 } : { x, y };
};

const ENDS: Partial<Record<Material, Ending>> = {
  // It swells, bursts, and there is a puddle where it was.
  slime(fx, e, a, b, x, y) {
    const r = chipsOf(a, e.mat);
    morph(fx, b, 4, (k) => [1.12 + k * 0.3, 1 - k * 0.2], { delay: HOLD - 2 });
    fx.later(HOLD + 1, () => {
      const p = shy(fx, x, y, 4);
      fx.play(crown(r), p.x, p.y - 8, { every: 2, layer: 'floor' });
      chips(fx, 'slime', a, p.x, p.y - 2, e.dx, e.dy, 1.2);
      puddle(fx, r, p.x, p.y - 2, 170);
      for (let i = 0; i < 3; i++) puddle(fx, r, p.x + fx.rr(-13, 13), p.y + fx.rr(-6, 7), 90, 7, 5);
    });
  },
  // A bubble with a creature in it: it pops, its skin flies off in bows, drops fall out of the air.
  jelly(fx, e, a, b, x, y) {
    const r = chipsOf(a, e.mat);
    morph(fx, b, 5, (k) => [1 + k * 0.5, 1 + k * 0.45], { delay: HOLD, ink: (k) => (k > 0.5 ? inkOf(r[0]!) : null) });
    fx.later(HOLD + 5, () => {
      bows(fx, x, b.y + b.h / 2, 8, 17, 11, r);
      fx.spray({ ...DRIP, ramp: r }, 9, x, y - 6);
      puddle(fx, r, x, y + 1, 100, 11, 7);
    });
  },
  // Thrown on its back: a pale belly, legs that kick, then the shell bursts open. (A spider draws its legs in and is only a husk.)
  shell(fx, e, a, b) {
    const r = chipsOf(a, e.mat);
    const spider = SPIDERS.has(e.kind);
    tumble(fx, b, { dx: e.dx, dy: e.dy, delay: HOLD - 1, far: 16, high: 15, air: 15, lie: spider ? 34 : 9, back: belly(b, r, spider ? 24 : 0), bump: (px, py) => puffs(fx, 5, px, py),
      end: (px, py) => {
        if (spider) return void puffs(fx, 3, px, py);
        shatter(fx, { ...b, x: Math.round(px - b.w / 2), y: Math.round(py - b.h), foot: py }, { n: 4, edge: inkOf(r[0]!), out: [25, 60], up: [45, 85], life: 46 });
        chips(fx, 'shell', a, px, py - 3, 0, 0, 0.9);
      } });
  },
  // Shot down: it spins as it drops, tufts float after it.
  fur(fx, e, a, b, x) {
    chips(fx, 'fur', a, x, b.y + b.h / 2 + 4, 0, 0, 1);
    tumble(fx, b, { dx: e.dx, dy: e.dy, delay: HOLD - 1, far: 12, high: 5, air: 13, lie: 5, turns: 4, bump: (px, py) => {
      puffs(fx, 6, px, py);
      chips(fx, 'fur', a, px, py - 2, 0, 0, 1);
    }, end: (px, py) => fx.spray(POOF, 5, px, py - 3) });
  },
  // Cut through at the stem: the head bends over along the blow, goes down, and a stump is left.
  plant(fx, e, a, b, x, y) {
    const r = chipsOf(a, e.mat);
    chips(fx, 'plant', a, x, y - 8, e.dx, e.dy, 1.6);
    const s = e.dx !== 0 ? Math.sign(e.dx) : x < fx.heroX ? -1 : 1;
    fx.act(HOLD + 20, null, (ctx, cx, cy, t0) => {
      const t = t0 - HOLD + 2;
      if (t < 0) return;
      const bend = Math.min(1, t / 7);
      const drop = Math.max(0, t - 8) / 11;
      for (let row = 0; row < b.h; row++) {
        const up = 1 - row / b.h;
        const off = s * (up * up * 7 * bend + up * 9 * drop);
        const down = drop * drop * up * (b.h - 5);
        ctx.drawImage(b.img, 0, row, b.w, 1, Math.round(b.x + off - cx), Math.round(b.y + row + down + up * up * 2 * bend - cy), b.w, 1);
      }
    });
    fx.later(HOLD + 17, () => {
      fx.decal(stump(r), x, y - 3, 110, { frame: 0 });
      fx.decal(stump(r), x + s * 10, y - 1, 90, { frame: s > 0 ? 1 : 2 });
      chips(fx, 'leaves', a, x + s * 6, y - 3, s, 0, 1.3);
      puffs(fx, 4, x + s * 8, y);
    });
  },
  // Split down the middle like a log: two pale faces, falling apart.
  bark(fx, _e, a, b, x, y) {
    shatter(fx, b, { cut: 'halves', n: 2, edge: '#f0d8a8', delay: HOLD, out: [40, 46], up: [56, 64], spin: 0, bounce: 0.4, life: 62, each: (q, id) => { q.spin = (id ? 1 : -1) / 22; }, onLand: (px, py) => puffs(fx, 3, px, py) });
    fx.later(HOLD, () => chips(fx, 'bark', a, x, y - 5, 0, 0, 1.6));
  },
  // Nobody was inside: the helmet pops off, the plates slide apart, the boots stay; the helmet rolls away last.
  metal(fx, _e, _a, b, x, y) {
    shatter(fx, b, { cut: 'armour', edge: null, delay: HOLD, out: [0, 0], push: 0, up: [20, 30], bounce: 0.3, spin: 0, life: 84, each: (q, id) => {
      const w = awayFrom(fx, x, y) ?? { x: 0.7, y: 0.4 };
      if (id === 0) Object.assign(q, { roll: true, vx: w.x * 0.55 + 0.1, vy: w.y * 0.4 + 0.12, vz: 2.1, wait: HOLD });
      else if (id === 3) Object.assign(q, { vz: 0, vx: w.x * 0.1, vy: 0.05 });
      else {
        // The two plates to left and right of the blow.
        const s = id === 1 ? -1 : 1;
        Object.assign(q, { vx: (w.x * 0.45 + s * Math.abs(w.y) * 0.5) * 1.1, vy: (w.y * 0.35 + s * Math.abs(w.x) * 0.42) * 1.1, vz: 0.9 + (id === 1 ? 0.3 : 0), wait: HOLD + id * 3 });
      }
    }, onLand: (px, py, i) => {
      fx.spray(CLINK, 2, px, py - 1);
      if (i === 0) fx.later(20, () => fx.spray(GLINT, 1, px, py - 3));
    } });
    fx.later(HOLD, () => fx.spray(GLINT, 4, x, y - 9));
  },
  // It gives way from the top and comes down where it stands, in a skirt of dust.
  stone(fx, e, a, b, x, y, big) {
    shatter(fx, b, { n: big ? 10 : 7, edge: inkOf(stuff('stone')[0]!), delay: HOLD, ripple: 1, out: [10, 34], push: 16, up: [0, 26], bounce: 0.18, spin: 3, life: 80 });
    fx.later(HOLD + 8, () => {
      for (const s of [-1, 1]) puffs(fx, 5, x + s * 4, y, s, 0);
      chips(fx, e.mat, a, x, y - 4, 0, 0, 1);
      fx.ring(x, y - 1, 5, 17, 14, RAMPS.dust, { thick: 3, flat: 0.45, layer: 'floor' });
    });
  },
  // A high note, and it is splinters: heavy ones, down at once, one glint each.
  crystal(fx, _e, _a, b, x, y) {
    shatter(fx, b, { n: 9, edge: '#ffffff', delay: HOLD, out: [50, 100], push: 30, up: [60, 120], grav: 640, bounce: 0.35, spin: 9, life: 48, onLand: (px, py, i) => fx.later(8 + i * 2, () => fx.spray({ ...GLINT, speed: [0, 1], up: [0, 0], grav: 0, z: [1, 2] }, 1, px, py - 1)) });
    fx.later(HOLD, () => {
      fx.play('glintstar', x, y - 8, { every: 2, layer: 'over' });
      fx.spray(GLINT, 6, x, y - 8);
    });
  },
  // Only cold in a coat: pale crumbs that melt where they fall, and a breath of frost.
  ice(fx, _e, _a, b0, x, y) {
    const b = tonedBody(b0, ICE);
    shatter(fx, b, { n: 5, edge: '#ffffff', delay: HOLD, out: [26, 60], push: 20, up: [40, 80], grav: 560, bounce: 0.2, spin: 6, life: 30, melt: wetSpot() });
    fx.later(HOLD, () => fx.spray({ ...POOF, ramp: ICE, speed: [14, 40], size: [6, 2], life: [16, 30] }, 9, x, y - 5));
  },
  // Pale stuff that was a body once: the skull drops and rolls, the ribs clatter down round it.
  bone(fx, _e, _a, b, x, y) {
    const w = awayFrom(fx, x, y) ?? { x: 1, y: 0.2 };
    morph(fx, b, 7, (k) => [1 - k * 0.25, 1 - k * 0.75], { delay: HOLD, ink: (k) => (k > 0.6 ? '#d8d2bc' : null) });
    const list = [0, 1, 2, 3, 4].map((i) => {
      const s = i - 2;
      return i === 0
        ? { id: 'skull', x, y, z: b.h * 0.7, vx: w.x * 0.42, vy: w.y * 0.3, vz: 0.3, at: 0 }
        : { id: 'rib', x: x + s * 2, y, z: 8, vx: w.x * 0.5 - w.y * s * 0.55, vy: w.y * 0.4 + Math.abs(w.x) * (s > 1 ? -0.5 : s * 0.4), vz: 1.5 + i * 0.22, at: 1 + i * 2 };
    });
    fx.act(HOLD + 72, (t) => {
      for (const q of list) {
        if (t < HOLD + q.at) continue;
        q.x += q.vx;
        q.y += q.vy;
        q.z += q.vz;
        q.vz -= 0.13;
        if (q.z > 0) continue;
        q.z = 0;
        if (q.vz < -0.9) puffs(fx, 1, q.x, q.y);
        q.vz = q.vz < -0.9 ? -q.vz * 0.42 : 0;
        q.vx *= q.id === 'skull' ? 0.955 : 0.8;
        q.vy *= q.id === 'skull' ? 0.955 : 0.8;
      }
    }, (ctx, cx, cy, t) => {
      list.forEach((q, i) => {
        if (t < HOLD + q.at) return;
        const f = q.id === 'skull' ? Math.floor(Math.abs(q.x - x) / 3) & 3 : i & 1;
        fx.cell(ctx, q.id, q.id === 'skull' ? 0 : f, q.x, q.y - 3 - q.z, q.id === 'skull' ? f : q.vz !== 0 ? (t >> 2) & 3 : f * 2, t > HOLD + 58 ? Math.min(4, Math.floor((t - HOLD - 58) / 3)) : 0, cx, cy);
      });
    });
    fx.later(HOLD + 5, () => fx.spray({ ...POOF, ramp: ramp('#fbf7e6', '#d8d2bc', '#8d8a7a') }, 6, x, y - 3));
  },
  // The flame goes out in the coat: undone from the feet up.
  // Air gone out of it: it sinks into itself, and a few shreds drift down.
  cloth(fx, e, a, b, x, y) {
    const r = chipsOf(a, e.mat);
    morph(fx, b, 12, (k) => [1 + k * 0.25, 1 - k * 0.85], { delay: HOLD });
    fx.later(HOLD + 3, () => fx.spray({ ...SCRAP, ramp: r }, 6, x, y - 8, e.dx, e.dy));
  },
  // Leaves in the wind: the whole of it flies apart and sails to the floor.
  paper(fx, e, a, b, x, y) {
    const r = chipsOf(a, e.mat);
    unravel(fx, b, 12, { delay: HOLD, inks: r });
    fx.later(HOLD, () => fx.spray({ ...SCRAP, ramp: r, size: [4, 3], up: [30, 70], life: [30, 55] }, 9, x, y - 8, e.dx, e.dy));
  },
  // It melts where it stands: down, wider, and a flat cake is left.
  wax(fx, e, a, b, x, y) {
    const r = chipsOf(a, e.mat);
    morph(fx, b, 22, (k) => [1 + k * 0.45, 1 - k * 0.86], { delay: HOLD });
    fx.later(HOLD + 17, () => puddle(fx, r, x, y - 1, 190, 16, 8));
  },
  // It thins out from the edges and is only damp air.
  mist(fx, e, a, b, x, y) {
    const r = chipsOf(a, e.mat);
    unravel(fx, b, 26, { delay: HOLD, inks: r });
    fx.later(HOLD + 4, () => fx.spray({ ...SMOKE, ramp: r, up: [6, 16] }, 5, x, y - 6));
  },
  ghost(fx, _e, _a, b, x, y) {
    unravel(fx, b, 34, { delay: HOLD, inks: SOUL });
    fx.later(HOLD + 8, () => fx.spray({ ...SMOKE, ramp: SOUL, up: [10, 24] }, 4, x, y - 6));
  },
  // All its light runs back into one point, which bursts.
  spark(fx, e, a, b, x) {
    const r = chipsOf(a, e.mat);
    const my = b.y + b.h / 2;
    morph(fx, b, 7, (k) => [1 - k * 0.85, 1 - k * 0.6], { delay: HOLD, ink: () => '#ffffff', dy: -b.h * 0.12, layer: 'over' });
    fx.later(HOLD + 7, () => {
      fx.play('glintstar', x, my, { every: 2, layer: 'over' });
      for (let i = 0; i < 4; i++) {
        const w = (i / 4) * Math.PI * 2 + fx.rr(0, 1.2);
        fx.arc(x, my, x + Math.cos(w) * 17, my + Math.sin(w) * 15, 9, r, { jag: 4 });
      }
      fx.light(x, my, 34, 10, inkOf(r[1]!), 10);
    });
  },
  // Torn in from elsewhere: it is folded up and gone, light and dark out of step.
  rift(fx, e, _a, b, x) {
    const life = e.kind === 'rift_mite' ? 12 : 17;
    fold(fx, b, life, ['#e0c2ff', '#74538e'], { delay: HOLD - 1 });
    fx.later(HOLD + life - 2, () => {
      const my = b.y + b.h / 2;
      fx.spray({ ...GLINT, ramp: RAMPS.breach, grav: 0, up: [0, 0], speed: [30, 80] }, 4, x, my, -1, 0);
      fx.spray({ ...GLINT, ramp: RAMPS.breach, grav: 0, up: [0, 0], speed: [30, 80] }, 4, x, my, 1, 0);
    });
  },
  // Its fire burns down from the crown and a black little body stands there; that crumbles to a heap with two embers in it.
  flame(fx, _e, _a, b, x, y) {
    const coal = tonedBody(b, COAL);
    const BURN = 12;
    const CRUMBLE = 12;
    fx.act(HOLD + BURN + CRUMBLE, (t) => {
      if (t >= HOLD && t % 3 === 0) fx.spray(DOTS, 1, x, y - 4);
    }, (ctx, cx, cy, t0) => {
      const t = t0 - HOLD;
      if (t < 0) return;
      const px = Math.round(b.x - cx);
      const py = Math.round(b.y - cy);
      const cut = Math.round((Math.min(BURN, t) / BURN) * b.h);
      const gone = t < BURN ? 0 : Math.round(((t - BURN) / CRUMBLE) * b.h * 0.8);
      ctx.drawImage(coal.img, 0, gone, b.w, b.h - gone, px, py + gone, b.w, b.h - gone);
      if (cut >= b.h) return;
      ctx.drawImage(b.img, 0, cut, b.w, b.h - cut, px, py + cut, b.w, b.h - cut);
      // The last tongues lick over the edge.
      for (let i = 0; i < 4; i++) {
        const h = 2 + ((t + i * 5) % 4);
        ctx.fillStyle = '#f1a64e';
        ctx.fillRect(px + Math.round(b.w * (0.3 + i * 0.13)), py + cut - h, 2, h + 1);
        ctx.fillStyle = '#ffe9b0';
        ctx.fillRect(px + Math.round(b.w * (0.3 + i * 0.13)), py + cut - 1, 1, 2);
      }
    });
    fx.later(HOLD + BURN, () => {
      fx.spray(SMOKE, 6, x, y - 6);
      heap(fx, x, y - 1, 5, 120);
    });
  },
  // Red heat under a crust: the crust breaks, the heat goes up, what lies there grows cold.
  ember(fx, _e, a, b, x, y, big) {
    shatter(fx, b, { n: big ? 9 : 6, cool: ['#fff2c8', '#f1a64e', '#a83a24', '#4a2a2a'], delay: HOLD, ripple: 1, out: [20, 46], up: [20, 60], bounce: 0.25, spin: 4, life: 74 });
    floorLight(fx, x, y - 2, 34, 12, '#ff8a3a', 34);
    fx.act(HOLD + 20, (t) => {
      if (t < HOLD || t % 2) return;
      fx.spray({ ...DOTS, up: [50, 100], size: [2.8, 1], life: [18, 36] }, 2, x, y - 6);
      if (t % 4 === 0) fx.spray(SMOKE, 1, x, y - 10);
    });
    fx.later(HOLD, () => chips(fx, 'ember', a, x, y - 4, 0, 0, 1));
  },
  // A leap out of the water, one roll in the air, and under.
  scale(fx, e, _a, b, x, y) {
    fx.spray(DRIP, 6, x, y - 2);
    tumble(fx, b, { dx: e.dx, dy: e.dy, delay: HOLD - 1, far: 14, high: 20, air: 20, lie: 0, end: (px, py) => {
      fx.play(crown(WATER), px, py - 9, { every: 2, layer: 'floor' });
      fx.spray({ ...DRIP, life: [40, 50], up: [50, 90] }, 7, px, py - 2);
      for (const d of [0, 7]) fx.later(d, () => fx.ring(px, py - 1, 3, 13, 20, RAMPS.water, { flat: 0.5, layer: 'floor' }));
    } });
  },
  // An eye that never slept: its light draws out to a line and dies, then the stone it sat in falls to bits.
  rock(fx, _e, _a, b, x, y) {
    const OUT = 11;
    const my = b.y + Math.round(b.h * 0.45);
    morph(fx, b, OUT, () => [1, 1], { delay: HOLD });
    fx.act(HOLD + OUT, null, (ctx, cx, cy, t0) => {
      const t = t0 - HOLD;
      if (t < 0) return;
      const w = t < 3 ? 7 + t * 3 : Math.max(1, 13 - (t - 3) * 2);
      const h = t < 2 ? 5 : t < 4 ? 3 : 1;
      const px = Math.round(x - cx);
      const py = Math.round(my - cy);
      ctx.fillStyle = '#2c2433';
      ctx.fillRect(px - 5, py - 3, 10, 7);
      ctx.fillStyle = t < 7 ? '#ffe066' : '#d9983a';
      ctx.fillRect(px - (w >> 1), py - (h >> 1), w, h);
      if (t < 5) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - (w >> 2), py, w >> 1, 1);
      }
    }, 'mid');
    shatter(fx, tonedBody(b, ramp('#99958b', '#77736c', '#5e5c5a', '#2c2433')), { n: 7, edge: '#c9bca1', delay: HOLD + OUT, ripple: 1, out: [10, 34], push: 10, up: [0, 26], bounce: 0.18, spin: 3, life: 60 });
    fx.later(HOLD + OUT + 6, () => puffs(fx, 6, x, y));
  },
  // The lid falls.
  hide(fx, e, a, b, x) {
    const my = b.y + b.h / 2;
    morph(fx, b, 12, (k) => [1 + k * 0.35, Math.max(0.06, 1 - k * 1.15)], { delay: HOLD, dy: -b.h * 0.3 });
    fx.later(HOLD + 11, () => {
      bows(fx, x, my, 3, 14, 11, chipsOf(a, e.mat), 5);
      fx.spray(POOF, 5, x, my + 5);
      chips(fx, 'hide', a, x, my + 6, 0, 0, 1.4);
    });
  },
};
// (What is nearly the same dies nearly the same.)
const LIKE: Partial<Record<Material, Material>> = { wood: 'bark', leaves: 'plant' };
/** The same stuff, but another end. */
const OWN: Record<string, Material> = { d04_echo_eye: 'rock' };
const SPIDERS = new Set(['sand_skitter']);

const CLINK: Spray = { ramp: RAMPS.gold, shape: 'streak', speed: [40, 90], up: [30, 70], grav: 300, drag: 0.1, life: [6, 12], size: [3, 1] };
const SCRAP: Spray = { ramp: RAMPS.dust, shape: 'chip', speed: [14, 40], spread: 1.2, up: [18, 48], grav: 60, drag: 0.12, life: [22, 40], size: [3, 2] };
const SOUL = ramp('#ffffff', '#a9e2d4', '#65b7bc', '#31485a');
const WATER = ramp('#ffffff', '#e3ffff', '#b8e0dc', '#4a82ad');
const COAL = ramp('#6b5f66', '#4a424c', '#332d38', '#1f1a24');
export const ICE = ramp('#ffffff', '#e3ffff', '#abdcf0', '#75b8dc');

const wetSpot = (): string => {
  defineFx('wetspot', 9, 6, 1, (p) => blot(p, 9, 6, 1, '#8fb8c8', '#5f90a8', '#e3ffff'));
  return 'wetspot';
};
/** 0: a cut stump; 1, 2: the wilted leaf beside it. */
function stump(r: Ramp): string {
  const id = `stump:${r.join()}`;
  const [lit, mid, deep] = [inkOf(r[0]!), inkOf(r[2]!), inkOf(r[r.length - 1]!)];
  defineFx(id, 15, 8, 3, (p, f) => {
    if (f === 0) {
      p.rect(5, 2, 5, 5, deep);
      p.rect(6, 3, 3, 3, mid);
      p.ell(7.5, 2.5, 2.5, 1.5, lit);
      p.px(3, 6, deep);
      p.px(11, 6, deep);
      return;
    }
    for (let i = 0; i < 12; i++) {
      const h = Math.round(Math.sin((i / 12) * Math.PI) * 2.6);
      const x = f === 1 ? i + 1 : 13 - i;
      const y = 4 + (i > 8 ? 1 : 0);
      p.rect(x, y - h, 1, h * 2 + 1, mid);
      p.px(x, y + h + 1, deep);
      p.px(x, y, lit);
    }
  });
  return id;
}
defineFx('skull', 9, 9, 1, (p) => {
  p.ell(4.5, 4, 4, 3.6, '#5a564c');
  p.rect(2, 6, 5, 3, '#5a564c');
  p.ell(4.5, 4, 3, 2.6, '#fbf7e6');
  p.rect(3, 6, 3, 2, '#d8d2bc');
  p.rect(2, 4, 2, 2, '#2c2433');
  p.rect(5, 4, 2, 2, '#2c2433');
  p.px(4, 7, '#5a564c');
});
defineFx('rib', 9, 6, 2, (p, f) => {
  const row = f ? [1, 2, 3, 3, 3, 2, 1] : [3, 2, 1, 1, 1, 2, 3];
  row.forEach((y, i) => p.rect(1 + i, y - 1, 1, 3, '#5a564c'));
  row.forEach((y, i) => p.px(1 + i, y, i < 4 ? '#fbf7e6' : '#d8d2bc'));
});

/** A heap of ash: an uneven cone, its foot broken up, embers in it that go out one by one. */
export function heap(fx: Fx, x: number, y: number, wide: number, life: number, embers = 2, rise = 1): void {
  const TONE = ['#5a525c', '#4a424c', '#332d38'];
  const top = Math.round(wide * 0.6);
  fx.act(life, null, (ctx, cx, cy, t) => {
    const grow = Math.min(1, (t + 4) / (14 * rise));
    const gone = Math.max(0, t - life + 30) / 30;
    for (let j = 0; j <= top * grow; j++) {
      const k = j / top;
      // Its slopes are never the same.
      const w = wide * (1 - k) * grow + 1;
      const l = Math.round(w + ((j * 5) % 3) - 1);
      const r = Math.round(w + ((j * 7 + 1) % 3) - 1);
      for (let i = -l; i <= r; i++) {
        const edge = i < -l + 2 || i > r - 1 || j === 0;
        const n = BAYER[((j + 8) % 4) * 4 + ((i + 64) % 4)]!;
        if ((edge && n < 7) || n < gone * 16) continue;
        ctx.fillStyle = TONE[i < -l * 0.2 ? (n > 11 ? 0 : 1) : 2]!;
        ctx.fillRect(Math.round(x - cx) + i, Math.round(y - cy) - j, 1, 1);
      }
    }
    for (let i = 0; i < embers; i++) {
      const own = t - 26 - i * 22;
      if (own > 16) continue;
      ctx.fillStyle = own < 0 ? (((t >> 3) + i) % 3 ? '#f1a64e' : '#ffd68a') : own < 8 ? '#a8603a' : '#6b4a40';
      ctx.fillRect(Math.round(x - cx + (i - (embers - 1) / 2) * wide * 0.7), Math.round(y - cy) - 1 - (i % 2) * 2, 2, own < 8 ? 2 : 1);
    }
  }, 'floor');
}

/** What lies on its back: the outline of it, a pale belly in rings, legs in the air. `curl`: frames in which the legs draw in for good (0: they kick). */
function belly(b: Body, r: Ramp, curl: number): (ctx: CanvasRenderingContext2D, x: number, y: number, t: number) => void {
  const [lit, mid, deep] = [inkOf(r[0]!), inkOf(r[1]!), inkOf(r[r.length - 1]!)];
  const rx = Math.round(Math.min(b.w, 20) * 0.34);
  const ry = Math.round(rx * 0.72);
  return (ctx, x, y, t) => {
    const my = y - ry - 1;
    const gone = curl > 0 ? Math.max(0, t - curl) / 10 : 0;
    const row = (o: number, c: string): void => {
      ctx.fillStyle = c;
      for (let j = -ry - o; j <= ry + o; j++) {
        const w = Math.round((rx + o) * Math.sqrt(Math.max(0, 1 - (j / (ry + o + 0.4)) ** 2)));
        if (gone > 0 && ((j + 32) * 7) % 10 < gone * 10) continue;
        ctx.fillRect(x - w, my + j, w * 2 + 1, 1);
      }
    };
    row(1, deep);
    row(0, mid);
    row(-2, lit);
    ctx.fillStyle = mid;
    for (const j of [-1, 2]) ctx.fillRect(x - rx + 3, my + j, rx * 2 - 5, 1);
    if (gone > 0.5) return;
    // Legs: out from the belly, up, and the foot bent in.
    const in1 = curl > 0 ? Math.min(1, t / curl) : 0;
    ctx.fillStyle = deep;
    const n = curl > 0 ? 4 : 3;
    for (const s of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const kick = curl > 0 ? 0 : ((t >> 1) + i + (s > 0 ? 1 : 0)) % 2;
        const x0 = x + s * (rx - 1);
        const y0 = my - ry + 1 + i * Math.round((ry * 1.6) / n);
        const out = Math.round((4 - kick) * (1 - in1 * 1.2));
        ctx.fillRect(s > 0 ? x0 : x0 - Math.max(1, Math.abs(out)) + 1, y0, Math.max(1, Math.abs(out)), 1);
        ctx.fillRect(x0 + s * out, y0 - 3 - kick, 1, 4 + kick);
        ctx.fillRect(x0 + s * (out - 1), y0 - 4 - kick, 1, 1);
      }
    }
  };
}

/** A star with four long points: glass, gems, a perfect moment. */
defineFx('glintstar', 25, 25, 5, (p, f) => {
  const len = [5, 11, 12, 8, 4][f]!;
  const gap = [0, 0, 3, 5, 3][f]!;
  for (let i = gap; i <= len; i++) {
    const w = f < 2 ? Math.round((1 - i / len) * 1.6) : 0;
    for (let o = -w; o <= w; o++) {
      const c = i > len * 0.6 ? '#c9f1f7' : '#ffffff';
      p.px(12 + i, 12 + o, c);
      p.px(12 - i, 12 + o, c);
      p.px(12 + o, 12 + i, c);
      p.px(12 + o, 12 - i, c);
    }
  }
});

/** A frozen creature under a blow: the best of all ends. A statue of ice, one dark crack, and great pieces that slide far and glint. */
const shattered: Ending = (fx, e, _a, ice, x, y, big) => {
  const crack = crackLine(fx, ice.w / 2 - e.dx * ice.w * 0.3, ice.h * 0.45 - e.dy * ice.h * 0.3, Math.atan2(e.dy, e.dx || (e.dy ? 0 : 1)), ice.w * 0.7, 3);
  fx.act(HOLD + 3, null, (ctx, cx, cy, t) => {
    if (t < 3) return;
    ctx.drawImage(ice.img, Math.round(ice.x - cx), Math.round(ice.y - cy));
    ctx.fillStyle = '#235a78';
    strokeCrack(ctx, crack, Math.round(cx) - ice.x, Math.round(cy) - ice.y, (t - 2) / 5, 1);
  });
  shatter(fx, ice, { n: big ? 8 : 6, edge: '#ffffff', delay: HOLD + 3, out: [70, 130], push: 60, up: [40, 90], grav: 520, bounce: 0.4, spin: 7, life: 66, onLand: (px, py, i) => {
    fx.later(10 + i * 5, () => fx.play('tick', px, py - 3, { every: 3, layer: 'over' }));
    fx.spray({ ...POOF, ramp: ICE, size: [3, 1] }, 1, px, py);
  } });
  fx.later(HOLD + 3, () => {
    fx.play('glintstar', x, y - 8, { every: 2, layer: 'over' });
    chips(fx, 'ice', null, x, y - 6, e.dx, e.dy, 1.8);
    fx.spray({ ...POOF, ramp: ICE, speed: [20, 56], size: [6, 2] }, 8, x, y - 4);
    floorLight(fx, x, y - 3, 34, 16, '#8fd8f8', 16);
  });
};

/** The way this creature goes. (A frozen one is ice, whatever it was.) */
export function endingOf(e: FxEvent, a: Actor): Ending {
  if (a.frozen > 0) return shattered;
  return ENDS[(a.def?.die as Material | undefined) ?? OWN[e.kind] ?? LIKE[e.mat] ?? e.mat] ?? ENDS.hide!;
}
export const hasEnding = (m: Material): boolean => ENDS[LIKE[m] ?? m] !== undefined;

export function fallen(fx: Fx, e: FxEvent, g: Game): void {
  const a = e.actor!;
  const own = bodyOf(a, g);
  const b = a.frozen > 0 ? tonedBody(own, ICE) : own;
  const big = e.power >= 2;
  const x = a.x + a.w / 2;
  const y = a.y + a.h;
  struck(fx, b, e.dx, e.dy, HOLD);
  fx.light(e.x, e.y, big ? 42 : 30, 6, '#e8f8ff', 12, { hold: 0.4 });
  // (Only the big ones send a wave over the floor.)
  if (big && endingOf(e, a) === ENDS.stone) fx.later(HOLD, () => fx.ring(x, y - 3, 6, 24, 10, RAMPS.wand, { thick: 4, flat: 0.55, layer: 'floor' }));
  endingOf(e, a)(fx, e, a, b, x, y, big);
  if (big) fx.later(HOLD, () => fx.spray(POOF, 6, x, y - 3));
  lasting(e, big ? 20 : 15);
}

on('kill', (e, fx, g) => {
  if (e.actor && !OWN_KILLS.has(spellOf(g))) fallen(fx, e, g);
});
