// The Elderwood: moths like bark, a hog of brambles, and three that are not
// what they seem to be.
import type { Game } from '../../game';
import type { Actor } from '../../types';
import { flee, heLooks, special } from '../answers';
import type { FoeCode, Piece } from '../cast';
import { D, friends, PARTS, target } from '../parts';
import { TERRAIN } from '../../../core/mapFormat';
import { begin, frameOf } from '../table';
import { leave, type ThingDef } from '../things';
import { heroX, inPicture, midX, midY } from '../turns';
import { free } from './south';

/** How far the tongue is out: a.t since it shot forward, then the way home. */
const tongue = (a: Actor): number => {
  if (a.state !== 'strike' || a.d.mv !== 'tongue') return 0;
  const far = Math.min(40, D(a, 'len') + 6);
  return a.t < 0.1 ? (far * a.t) / 0.1 : a.t < 0.28 ? far : Math.max(0, far * (1 - (a.t - 0.28) / 0.16));
};

export const CAST: Record<string, FoeCode> = {
  dusk_bat: {
    always(a, g) {
      if (a.d.second === true && a.state !== 'windup' && a.state !== 'strike') a.d.second = false;
      // (It never flies quite straight.)
      if (a.d.asleep !== true && free(a)) a.d.z = 4 + Math.sin(g.time * 7 + a.homeX) * 1.6;
    },
    when: { ring: (a, g) => mate(a, g) !== undefined },
    tell: {
      // The other one comes from the other side, half a second later.
      ring(a, g) {
        if (a.t > 0.02 || a.d.second === true) return;
        const o = mate(a, g);
        if (!o || !inPicture(o, g)) return;
        begin(o, g, 'ring');
        Object.assign(o.d, { second: true, tell: D(a, 'tell') + 0.5 });
      },
    },
    moves: {
      ring(a, g, m, dt) {
        const over = PARTS.arc!.run(a, g, m, dt);
        if (over) a.d.second = false;
        return over;
      },
    },
    states: {
      // Round whatever burns; it has eyes for nothing else.
      lamp(a, g, dt) {
        const t = a.t * 4 + a.homeX;
        const [x, y] = [D(a, 'fx') + Math.cos(t) * 15, D(a, 'fy') + Math.sin(t) * 10];
        const d = Math.hypot(x - midX(a), y - midY(a)) || 1;
        const n = Math.min(d, 90 * dt);
        g.move(a, ((x - midX(a)) / d) * n, ((y - midY(a)) / d) * n, 'fly', a);
        a.d.z = 6;
        if (a.t % 0.4 < 0.017) g.pop(D(a, 'fx'), D(a, 'fy'), '~flame', '#ffd68a');
        return a.t >= 3;
      },
    },
    spells: {
      flame(a) {
        Object.assign(a.d, { fx: midX(a), fy: midY(a) });
        special(a, 'lamp', 3, 'walk');
        return false;
      },
      lightning(a, g) {
        for (const o of friends(a, g, 60)) if (o.props.kind === 'dusk_bat' && o.inv <= 0) {
          for (let i = 1; i < 6; i++) g.pop(midX(a) + ((midX(o) - midX(a)) * i) / 6, midY(a) + ((midY(o) - midY(a)) * i) / 6, '~spark', '#fff1a8');
          o.d.asleep = false;
          o.stun = Math.max(o.stun, 1.2);
          g.damage(o, 1);
        }
        return false;
      },
    },
    pose(a, g) {
      if (a.d.asleep === true) return (g.time * 0.7 + a.homeX * 0.1) % 4 < 0.3 ? 'sleep2' : 'sleep';
      if (a.flash > 0 || a.stun > 0) return undefined;
      if (free(a) || (a.state === 'special' && a.d.sp === 'lamp')) return Math.floor(g.time * 6 + a.homeX) % 2 ? 'walk' : 'rest';
      return undefined;
    },
  },

  bramble_hog: {
    init(a) { Object.assign(a.d, { x1: midX(a), y1: a.y + a.h, x2: midX(a), y2: a.y + a.h, go1: 0, go2: 0 }); },
    always(a, g, dt) {
      a.d.mad = a.d.naked !== true && D(a, 'madT') > g.time;
      if (a.stun <= 0) a.d.spin = '';
      // Her two walk behind her; when she curls up they wait, and then they run.
      if (a.d.mv === 'ball' && (a.state === 'windup' || a.state === 'strike')) return;
      for (const i of [1, 2]) {
        const near = a.state === 'special' && a.d.sp === 'shut' ? 0 : 10 + i * 9;
        const s = D(a, 'side') < 0 ? 1 : -1;
        let tx = midX(a) + s * near;
        if (g.terrainAtPx(tx, midY(a)) !== TERRAIN.floor) tx = midX(a);
        const [dx, dy] = [tx - D(a, `x${i}`), a.y + a.h - (i === 1 ? 0 : 1) - D(a, `y${i}`)];
        const d = Math.hypot(dx, dy);
        const n = Math.min(d, (d > 26 ? 90 : 34) * dt);
        a.d[`go${i}`] = d > 2 ? D(a, `go${i}`) + n : 0;
        if (d < 1.5) continue;
        a.d[`x${i}`] = D(a, `x${i}`) + (dx / d) * n;
        a.d[`y${i}`] = D(a, `y${i}`) + (dy / d) * n;
      }
    },
    pieces(a) {
      const out: Piece[] = [];
      for (const i of [2, 1]) {
        const x = D(a, `x${i}`);
        const y = D(a, `y${i}`);
        // (Under her belly nobody sees them.)
        if (Math.hypot(x - midX(a), y - a.y - a.h) < 8) continue;
        out.push({ q: Math.floor(D(a, `go${i}`) / 3) % 2 ? 'hoglet2' : 'hoglet', x, y, flip: x < midX(a), over: false });
      }
      return out;
    },
    dies(a, g) {
      if (a.hp <= -99) return;
      for (const i of [1, 2]) {
        const right = D(a, `x${i}`) > heroX(g);
        Object.assign(leave(g, 'hoglet', D(a, `x${i}`), D(a, `y${i}`) - 3, 1.3).d, { dx: right ? 1 : -1, dy: i === 1 ? 0.35 : -0.35, turned: right });
      }
    },
    when: { ball: (a) => a.d.naked !== true },
    idle(a) {
      if (a.d.naked !== true) return false;
      flee(a, 3);
      return true;
    },
    tell: { bristle: (a) => { a.d.madT = 0; } },
    answer(a, g, hit) {
      if (hit.spell || a.d.naked === true || hit.dmg <= 0) return false;
      // Two blows within a second, and every thorn stands up.
      if (g.time - D(a, 'pricked') < 1.2) a.d.madT = g.time + 2.5;
      a.d.pricked = g.time;
      return false;
    },
    spells: {
      flame(a, g) {
        if (a.d.naked === true) return false;
        Object.assign(a.d, { naked: true, form: 'bare' });
        for (let i = 0; i < 8; i++) g.pop(a.x + g.rand() * a.w, a.y + g.rand() * 8 - 4, '~flame', i % 2 ? '#ffd68a' : '#f1783a');
        flee(a, 3);
        return false;
      },
      // A ball of thorns, ready to be thrown.
      telekinesis(a) {
        if (a.d.naked === true) return false;
        a.d.spin = 'curl';
        a.frame = frameOf(a.def!, 'curl1', a.facing);
        return false;
      },
    },
    pose: (a) => (a.d.spin === 'curl' && a.stun > 0 ? `curl${Math.floor(a.stun * 14) % 4}` : a.state === 'special' && a.d.sp === 'shut' ? 'curl0' : a.state === 'rest' && a.d.after === 'stunned' ? 'dizzy' : undefined),
  },

  stump_toad: {
    always(a, g) {
      a.d.mute = D(a, 'muteT') > g.time;
      // Out of the ice, but its tongue is still stuck to the ground.
      if (a.d.glued !== true) return;
      Object.assign(a.d, { glued: false, tied: true });
      special(a, 'knot', 1.6, 'knot');
    },
    soft: (a) => a.d.glued === true || (a.state === 'special' && a.d.sp === 'knot'),
    pieces(a) {
      const n = tongue(a);
      if (n < 5) return [];
      const [ax, ay] = [D(a, 'ax'), D(a, 'ay')];
      const x = midX(a);
      const y = a.y + a.h - (ay < 0 ? 2 : -7);
      const out: Piece[] = [];
      for (let i = 8; i < n - 2; i += 6) out.push({ q: ax !== 0 ? 'lick_h' : 'lick_v', x: x + ax * i, y: y + ay * i, over: ay >= 0 });
      out.push({ q: 'lick_tip', x: x + ax * n, y: y + ay * n, over: ay >= 0 });
      return out;
    },
    answer(a, g, hit) {
      // The tongue is out and he is near it: a knot.
      if (hit.spell || !(a.state === 'strike' || a.state === 'rest') || a.d.mv !== 'tongue' || a.d.tied === true) return false;
      a.d.tied = true;
      special(a, 'knot', 2, 'knot');
      g.sfx.push('stuck');
      return false;
    },
    tell: { tongue: (a) => { a.d.tied = false; } },
    spells: {
      // The cap on its head pops, and it shuts its mouth on that.
      flame(a, g) {
        a.d.muteT = g.time + 3;
        g.pop(midX(a) + 5, a.y - 8, '~flame', '#ffd68a');
        g.sfx.push('burst');
        return false;
      },
      frost(a) { a.d.glued = tongue(a) > 10; return false; },
    },
    pose: (a, g) => (a.d.mask === true ? ((g.time * 0.5 + a.homeX * 0.07) % 3 < 0.4 ? 'hidden2' : 'hidden') : undefined),
  },

  twig_strider: {
    always(a, g, dt) {
      // A young tree. When he has looked away for two seconds it stands somewhere else.
      if (a.d.mask !== true) return;
      const to = target(a, g);
      a.d.unseen = !heLooks(a, g) && to.dist > 40 && to.dist < 130 ? D(a, 'unseen') + dt : 0;
      if (D(a, 'unseen') > 2) g.move(a, to.ux * 34 * dt, to.uy * 34 * dt, 'ground', a);
      if (D(a, 'unseen') > 2.25) a.d.unseen = 0;
    },
    answer(a, g, hit) {
      // Its legs give way under a blow: the head comes down to him.
      if (hit.spell || hit.dmg <= 0 || a.d.mask === true || !free(a) || !a.d.mv || g.time < D(a, 'kneelT')) return false; // (Not before it has shown what those legs can do.)
      a.d.kneelT = g.time + 4;
      special(a, 'kneel', 1.1, 'kneel');
      return false;
    },
    soft: (a) => a.state === 'special' && a.d.sp === 'kneel',
    spells: {
      gale(a) { a.d.tipped = true; a.stun = Math.max(a.stun, 2.5); return true; },
      flame(a, _g) { flee(a, 2.5, 'walk'); return false; },
    },
    pose(a, g) {
      if (a.d.mask === true) return (g.time * 0.4 + a.homeX * 0.07) % 3 < 0.4 ? 'hidden2' : 'hidden';
      if (a.stun > 0 && a.d.tipped === true) return 'tipped';
      a.d.tipped = false;
      return undefined;
    },
    dies(a, g) { for (let i = 0; i < 8; i++) g.pop(midX(a), a.y - i * 2, '~puff', '#8a6440'); },
  },
};
/** Another moth that is free to fly along. */
function mate(a: Actor, g: Game): Actor | undefined {
  return friends(a, g, 96).find((o) => o.props.kind === 'dusk_bat' && o.d.asleep !== true && o.ent !== null && free(o) && o.frozen <= 0 && o.stun <= 0);
}

export const THINGS: Record<string, ThingDef> = {
  bark_flake: { w: 14, h: 5, life: 1.6, fps: 4, goes: 'sail' },
  thorns: { w: 12, h: 4, life: 2 },
  hoglet: { w: 8, h: 6, life: 1.3, goes: 'run', update: (t) => { t.frame = (t.d.turned === true ? 2 : 0) + (Math.floor(t.t * 11) % 2); } },
  stump: { w: 14, h: 9, life: 2 },
  twigs: { w: 20, h: 5, life: 2 },
};
