// Fractured Temple: things that fell in from the other side, or were left half way.
import type { Actor } from '../../types';
import type { Game } from '../../game';
import { special } from '../answers';
import type { FoeCode } from '../cast';
import { fresh } from '../../harm';
import { blow, D, mover, PARTS, say, strikeIn, target } from '../parts';
import { disc, landing, lane, reach, ring, type Shape } from '../shapes';
import { stroll, turn, walkTo } from '../table';
import { fetched, lay, leave, type ThingDef } from '../things';
import { heroX, heroY, midX, midY, shoveHero } from '../turns';

const thingsOf = (g: Game, name: string): Actor[] => g.actors.filter((t) => t.type === 'foething' && t.props.thing === name && !t.remove);

// ---- Torn Snag: its lower half
function lower(a: Actor, g: Game): void {
  let t = g.actors.find((o) => o.type === 'foething' && o.d.of === a.id && !o.remove);
  if (!t) {
    t = leave(g, 'snag_lower', D(a, 'lx'), D(a, 'ly'));
    t.d.of = a.id;
  }
  t.x = D(a, 'lx') - t.w / 2;
  t.y = D(a, 'ly') - t.h / 2;
  t.t = 0;
}
/** From half to half, across him. */
const between = (a: Actor): Shape[] => {
  const dx = D(a, 'ox') - midX(a);
  const dy = D(a, 'oy') - midY(a);
  const d = Math.hypot(dx, dy);
  return d < 6 || a.d.ox === undefined ? [] : [lane(midX(a), midY(a), dx / d, dy / d, d, 12)];
};

// ---- Bell Child: two rings that stand still
const BELL = [[16, 27], [41, 53]] as const;
const bell = (a: Actor, i: number): Shape => ring(midX(a), midY(a), BELL[i]![0], BELL[i]![1]);
const rung = (a: Actor): number => (a.t < 0.14 ? 0 : a.t >= 0.5 && a.t < 0.64 ? 1 : -1);

const drums = (a: Actor): number => Number(a.d.drums ?? 2);

export const CAST: Record<string, FoeCode> = {
  d08_hum_mite: {
    tell: {
      meet(a, g) {
        const k = a.t / D(a, 'tell');
        if (a.t < 0.02) delete a.d.ox;
        // (He is gone in an instant: it goes on to where he was.)
        if (k < 0.7 && (a.d.lock !== true || a.d.ox === undefined)) {
          const to = target(a, g);
          const n = Math.max(20, Math.min(44, to.dist));
          const s = landing(a, g, to.x + to.ux * n, to.y + to.uy * n, mover(a));
          Object.assign(a.d, { ox: s.x, oy: s.y });
        } else if (k >= 0.7) a.d.lock = true;
        // The lower half creeps round to the other side.
        const e = Math.min(1, k / 0.65);
        const bow = Math.sin(e * Math.PI) * 26;
        const dx = D(a, 'ox') - midX(a);
        const dy = D(a, 'oy') - midY(a);
        const d = Math.hypot(dx, dy) || 1;
        a.d.lx = midX(a) + dx * e - (dy / d) * bow;
        a.d.ly = midY(a) + dy * e + (dx / d) * bow;
        lower(a, g);
      },
    },
    shapes: { meet: between },
    now: { meet: (a) => [disc(midX(a), midY(a), 7), disc(D(a, 'lx'), D(a, 'ly'), 7)] },
    moves: {
      meet(a, g, m, dt) {
        if (a.d.st === 0) Object.assign(a.d, { st: 1, got: false, gotEcho: false, cx: (midX(a) + D(a, 'ox')) / 2, cy: (midY(a) + D(a, 'oy')) / 2 });
        const v = 170 * dt;
        const dx = D(a, 'cx') - midX(a);
        const dy = D(a, 'cy') - midY(a);
        const d = Math.hypot(dx, dy);
        const r = d > 0.5 ? g.move(a, (dx / d) * Math.min(d, v), (dy / d) * Math.min(d, v), mover(a), a) : { hitX: false, hitY: false };
        a.d.lx = 2 * D(a, 'cx') - midX(a);
        a.d.ly = 2 * D(a, 'cy') - midY(a);
        strikeIn(a, g, m, [disc(midX(a), midY(a), 7), disc(D(a, 'lx'), D(a, 'ly'), 7)], a.d);
        if (d > v && !(r.hitX || r.hitY) && a.t < 0.6) {
          lower(a, g);
          return false;
        }
        // Whole for once, and it is not used to it.
        for (const t of thingsOf(g, 'snag_lower')) if (t.d.of === a.id) t.remove = true;
        a.d.soft = g.time + m.open;
        g.sfx.push('stuck');
        return true;
      },
    },
  },

  d08_veil_acolyte: {
    when: { hang: (_a, g) => thingsOf(g, 'sky_lamp').length < 2 },
    tell: {
      // Beside him, this time on the one side, next time on the other.
      hang(a, g) {
        if (D(a, 'tell') - a.t < 0.2 && a.d.sx !== undefined) return;
        const to = target(a, g);
        const s = D(a, 'hung') % 2 ? 1 : -1;
        const p = landing(a, g, to.x - to.ux * 8 - to.uy * 36 * s, to.y - to.uy * 8 + to.ux * 36 * s, 'fly');
        Object.assign(a.d, { sx: p.x, sy: p.y });
      },
    },
    shapes: { hang: (a, _g, m) => [disc(D(a, 'sx'), D(a, 'sy'), m.r ?? 9)] },
    moves: {
      hang(a, g) {
        if (a.d.st === 0) {
          a.d.st = 1;
          a.d.hung = D(a, 'hung') + 1;
          const t = lay(g, 'sky_lamp', D(a, 'sx'), D(a, 'sy')) ?? lay(g, 'sky_lamp', midX(a) + D(a, 'side') * 14, midY(a));
          if (t) t.d.shone = false;
          g.sfx.push('ignite');
          delete a.d.sx;
        }
        return a.t >= 0.2;
      },
    },
    spells: {
      // It jumps from lamp to lamp, and they are gone.
      lightning(a, g) {
        for (const t of thingsOf(g, 'sky_lamp')) {
          for (let i = 1; i < 8; i++) g.pop(midX(a) + ((midX(t) - midX(a)) * i) / 8, midY(a) + ((midY(t) - midY(a)) * i) / 8, '~spark', '#fff1a8');
          t.remove = true;
        }
        a.stun = Math.max(a.stun, 1.5);
        return false;
      },
      gale(_a, g) { for (const t of thingsOf(g, 'sky_lamp')) t.remove = true; },
    },
  },

  d08_shield_sentinel: {
    // Two cuts, then the long step: past him, with its back to him.
    when: { cut: (a) => D(a, 'cuts') < 2 || D(a, 'cool') < -3 },
    always(a, g) {
      if (a.state === 'strike' && a.d.counted !== true) Object.assign(a.d, { counted: true, cuts: a.d.mv === 'cut' ? D(a, 'cuts') + 1 : 0 });
      else if (a.state === 'windup') a.d.counted = false;
      if (a.state === 'windup' && a.d.mv === 'cut' && a.d.sham !== true && a.t > D(a, 'tell') * 0.42) {
        a.d.sham = true;
        g.sfx.push('swing');
      } else if (a.state !== 'windup') a.d.sham = false;
    },
    // His blow comes twice: first the pale one, which is nothing, then the one that counts.
    pose(a) {
      if (a.state !== 'windup' || a.d.mv !== 'cut') return undefined;
      const k = a.t / D(a, 'tell');
      return k > 0.42 && k < 0.64 ? 'pale' : 'wind';
    },
  },

  d08_wisp: {
    always(a, g) {
      a.d.mute = D(a, 'muteT') > g.time;
    },
    idle(a, g) {
      if (g.time > D(a, 'callT')) {
        if (D(a, 'callT') > 0) say(a, g, 'call');
        a.d.callT = g.time + 4 + g.rand() * 3;
      }
      return false;
    },
    shapes: { rings: (a) => [bell(a, 0), bell(a, 1)] },
    now: { rings: (a) => (rung(a) < 0 ? [] : [bell(a, rung(a))]) },
    moves: {
      rings(a, g, m) {
        const i = rung(a);
        if (i >= 0 && a.d.st === i) {
          a.d.st = i + 1;
          fresh(a.d);
          g.sfx.push('foe_d08_wisp_ring');
        }
        if (i >= 0) strikeIn(a, g, m, [bell(a, i)], a.d);
        return a.t >= 0.66;
      },
    },
    answer(a, g, hit) {
      if (a.state !== 'windup' || a.d.mv !== 'rings') return false;
      // His hand on the clapper, for a moment. The next time it knows, swings out of the way and rings all the same.
      if (a.d.wise !== true) {
        a.d.wise = true;
        special(a, 'held', 0.6, 'held');
        return false;
      }
      const d = Math.hypot(hit.kx, hit.ky) || 1;
      const n = Math.min(14, reach(a, g, hit.kx / d, hit.ky / d, 14, 'fly'));
      a.x += (hit.kx / d) * n;
      a.y += (hit.ky / d) * n;
      g.sfx.push('dodge');
      a.inv = 0.2;
      return true;
    },
    // Both rings are out and the clapper hangs still: now.
    soft: (a) => a.state === 'rest' && a.d.mv === 'rings',
    spells: { frost: (a, g) => { a.d.muteT = g.time + 6; return false; } },
  },

  d08_fracture_golem: {
    when: { bowl: (a) => drums(a) > 0 },
    always(a, g) {
      if (a.d.drums === undefined) a.d.drums = 2;
      // (For its picture; what counts is `open`.)
      if (drums(a) === 0) a.d.bare = Math.max(D(a, 'bare'), g.time + 0.1);
      a.d.swift = drums(a) === 0 ? 2 : 1;
    },
    // With both pieces gone there is only the thin one left that held them.
    open: (a) => drums(a) === 0,
    idle(a, g, dt) {
      if (drums(a) > 0) {
        a.d.lackT = 0;
        // Its own kind lies in the way: round by another place.
        if (D(a, 'cool') > -5 || target(a, g).dist < 60 || g.time % 4 > 2.4) return false;
        stroll(a, g, dt, 24, 90);
        return true;
      }
      // After them, across the room if it must.
      const t = thingsOf(g, 'drum').find((o) => o.state === 'lie');
      a.d.lackT = D(a, 'lackT') + dt;
      if (t) {
        walkTo(a, g, dt, midX(t), midY(t), 22);
        if (Math.hypot(midX(t) - midX(a), midY(t) - midY(a)) < 14) {
          t.remove = true;
          a.d.drums = 1;
          g.sfx.push('stuck');
        }
      } else if (D(a, 'lackT') > 4) {
        a.d.drums = 2;
        g.sfx.push('slam');
      }
      return t !== undefined;
    },
    moves: {
      bowl(a, g, m, dt) {
        if (a.d.st === 0) {
          // The one it threw last is still under way: it is not of that move.
          a.d.drums = drums(a) - 1;
          say(a, g, 'hit');
        }
        return PARTS.lob!.run(a, g, m, dt);
      },
    },
    spells: {
      // One of its pieces comes out: a wheel to kick back.
      telekinesis(a, g) {
        if (drums(a) === 0) return false;
        a.d.drums = drums(a) - 1;
        if (drums(a) === 0) a.d.bare = g.time + 2;
        const to = target(a, g);
        fetched(leave(g, 'drum', midX(a) + to.ux * Math.max(14, to.dist - 18), midY(a) + to.uy * Math.max(14, to.dist - 18))).d.of = a.id;
        g.sfx.push('stuck');
        a.stun = Math.max(a.stun, 0.8);
        return true;
      },
    },
    pose(a, g) {
      if (a.d.mask === true) return 'pillar';
      if (a.stun > 0 && D(a, 'bare') > g.time && a.state !== 'windup') return 'stunned';
      if (a.flash > 0 || a.state === 'windup' || a.state === 'strike' || (a.state === 'rest' && a.d.mv === 'fall') || a.d.saw !== true) return undefined;
      return drums(a) === 1 ? 'five' : drums(a) === 0 ? 'five2' : undefined;
    },
  },

  d08_gloom_eye: {
    // It stands there and is a door. Now and then somebody has a look.
    pose: (a, g) => (a.d.mask === true ? ((g.time * 0.5 + a.homeX * 0.11) % 3 < 0.5 ? 'crack' : 'hidden') : undefined),
    moves: {
      draught(a, g, m, dt) {
        const over = PARTS.force!.run(a, g, { ...m, dmg: 0 }, dt);
        // Drawn in as far as the sill: the door shuts on his nose.
        const away = (b: { cx: number; cy: number }): { x: number; y: number; d: number } => { const [x, y] = [b.cx - midX(a), b.cy - midY(a)]; const d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d, d }; };
        // (Whichever of them it is: him, or his echo.)
        let met = false;
        if (a.t > 0.1) blow(a, g, m, (b) => away(b).d < 19 && (met = true), away);
        if (met) {
          const his = away({ cx: heroX(g), cy: heroY(g) });
          if (his.d < 19) shoveHero(g, his.x, his.y, 26);
          g.sfx.push('slam');
          return true;
        }
        return over;
      },
    },
    spells: {
      gale(a, g) {
        special(a, 'open', 3, 'open');
        a.d.soft = g.time + 3;
        g.sfx.push('wind');
        turn(a, target(a, g).ux, target(a, g).uy);
        return true;
      },
    },
  },
};

export const THINGS: Record<string, ThingDef> = {
  snag_lower: { w: 10, h: 7, life: 1.2, update: (t, g) => { t.frame = Math.floor(g.time * 8) % 2; } },
  sky_lamp: {
    w: 11, h: 14, life: 3.4, struck: 'kick', back: 5,
    update(t, g) {
      t.d.z = t.state === 'lie' ? 6 + Math.sin(t.t * 4) * 1.5 : 4;
      if (t.state !== 'lie' || t.d.mine === true) return;
      // Three blinks, then it shoots.
      const left = 1.2 - t.t;
      t.frame = left > 0.6 ? 0 : left > 0 ? (Math.floor(left * 10) % 2 ? 0 : 1) : left > -0.15 ? 2 : 3;
      if (left > 0 || t.d.shone === true) return;
      t.d.shone = true;
      const to = target(t, g);
      g.shoot({ x: midX(t), y: midY(t), vx: to.ux * 74, vy: to.uy * 74, dmg: 1, kind: 'lamp', reflect: true, life: 2.2 });
      g.sfx.push('enemy_shot');
    },
    hit(t, _g, spell) {
      if (spell !== 'gale') return false;
      t.remove = true;
      return true;
    },
  },
  drum: { w: 14, h: 12, life: 7, dmg: 1, push: 8, struck: 'kick', back: 8, own: true, fps: 9 },
  tall_hat: { w: 14, h: 10, life: 2, fps: 3, goes: 'rock' },
};
