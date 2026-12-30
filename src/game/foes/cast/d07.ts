// Shattered Fortress: what the wardens left on watch.
import { FACE, type Game } from '../../game';
import type { Actor } from '../../types';
import { back, special } from '../answers';
import type { FoeCode } from '../cast';
import { D, friends, PARTS, target } from '../parts';
import { swept } from '../spells';
import { begin, turn, walkTo } from '../table';
import { leave, type ThingDef } from '../things';
import { heroX, heroY, inPicture, midX, midY } from '../turns';

const free = (a: Actor): boolean => a.state === 'idle' || a.state === 'notice';
const thingsOf = (g: Game, name: string): Actor[] => g.actors.filter((t) => t.type === 'foething' && t.props.thing === name && !t.remove);
const puffs = (a: Actor, g: Game, color: string, n = 5): void => { for (let i = 0; i < n; i++) g.pop(midX(a), midY(a), '~puff', color); };

/** The second man of a rank: beside the first, looking the same way, in step with him. */
const mate = (a: Actor, g: Game): Actor | undefined => friends(a, g, 70).find((o) => o.props.kind === a.props.kind && o.d.naked !== true && o.frozen <= 0 && o.stun <= 0);

export const CAST: Record<string, FoeCode> = {
  d07_slag_crawler: {
    when: { row: (a, g) => { const o = a.d.naked === true ? undefined : mate(a, g); return o !== undefined && free(o) && o.d.asleep !== true; } },
    tell: {
      row(a, g, _m, dt) {
        // The first one calls the other; from then on the other only follows.
        if (a.t < 0.017) {
          a.d.lead = '';
          const o = mate(a, g);
          if (o && free(o) && o.d.asleep !== true && inPicture(o, g)) {
            begin(o, g, 'row');
            Object.assign(o.d, { lead: a.id, lock: true, tell: D(a, 'tell'), ax: D(a, 'ax'), ay: D(a, 'ay') });
            o.t = 0.02;
            a.d.mate = o.id;
          }
        }
        const lead = a.d.lead ? g.actor(String(a.d.lead)) : undefined;
        if (!lead || lead.state !== 'windup' || lead.d.mv !== 'row') return;
        Object.assign(a.d, { ax: D(lead, 'ax'), ay: D(lead, 'ay'), len: D(lead, 'len') });
        turn(a, D(a, 'ax'), D(a, 'ay'));
        // On that side of him on which he stands already.
        const s = (midX(a) - midX(lead)) * -D(a, 'ay') + (midY(a) - midY(lead)) * D(a, 'ax') < 0 ? -1 : 1;
        const dx = midX(lead) - D(a, 'ay') * 16 * s - midX(a);
        const dy = midY(lead) + D(a, 'ax') * 16 * s - midY(a);
        const d = Math.hypot(dx, dy);
        if (d > 1) g.move(a, (dx / d) * Math.min(d, 95 * dt), (dy / d) * Math.min(d, 95 * dt), 'ground', a);
      },
    },
    // Naked it wants its pike back, if it still lies about.
    idle(a, g, dt) {
      if (a.d.naked !== true) return false;
      const t = thingsOf(g, 'pike')[0];
      if (!t) return false;
      walkTo(a, g, dt, midX(t), midY(t), 46);
      if (Math.hypot(midX(t) - midX(a), midY(t) - midY(a)) < 9) {
        t.remove = true;
        a.d.naked = false;
        a.d.form = '';
        g.sfx.push('stuck');
      }
      return true;
    },
    answer(a, g, hit) {
      // The long thing is good for one line only: struck from the side it goes round with it.
      if (hit.spell || a.state !== 'windup' || (a.d.mv !== 'thrust' && a.d.mv !== 'brace')) return false;
      const dx = heroX(g) - midX(a);
      const dy = heroY(g) - midY(a);
      if ((dx * D(a, 'ax') + dy * D(a, 'ay')) / (Math.hypot(dx, dy) || 1) < 0.6) special(a, 'aside', 1.2, 'aside');
      return false;
    },
    spells: {
      // Hot iron and cold: the pike flies to pieces.
      frost(a, g) {
        if (a.d.naked === true) return false;
        a.d.naked = true;
        a.d.form = 'bare';
        for (let i = 0; i < 6; i++) g.pop(midX(a) + D(a, 'side') * (8 + i * 4), midY(a) - 4, 'spark', i % 2 ? '#ffd08a' : '#6e6272');
        g.sfx.push('clang');
        return false;
      },
      telekinesis(a, g) {
        if (a.d.naked === true) return false;
        a.d.naked = true;
        a.d.form = 'bare';
        const f = FACE[g.p.facing];
        leave(g, 'pike', heroX(g) + f.x * 14, heroY(g) + f.y * 14 + 3);
        a.stun = Math.max(a.stun, 0.6);
        return true;
      },
    },
    pose: (a) => (a.d.asleep === true ? (a.t % 1.6 < 0.9 ? 'sleep' : 'sleep2') : undefined),
    // Up and down the pike is longer than its picture: it comes as a piece of its own.
    pieces(a) {
      if (a.d.naked === true || a.state !== 'strike' || a.d.mv === 'punch' || (a.facing !== 'down' && a.facing !== 'up')) return [];
      const far = Math.min(a.d.mv === 'thrust' ? 43 : 34, D(a, 'len') + 8);
      return a.facing === 'down' ? [{ q: 'pike_down', x: midX(a), y: midY(a) + far, over: true }] : [{ q: 'pike_up', x: midX(a) + 7, y: midY(a) - far + 36 }];
    },
  },

  d07_cinder_bat: {
    always(a, g) {
      if (a.state === 'strike' && a.d.mv === 'coal' && a.d.empty !== true) Object.assign(a.d, { empty: true, emptyT: g.time });
    },
    idle(a, g) {
      // Empty for a while, or it has just snapped: it pecks itself a new coal out of a crack in the floor.
      if (a.d.empty !== true || (a.d.mv !== 'snap' && g.time - D(a, 'emptyT') < 4)) return false;
      // (Not under his nose: off first, and then down for it.)
      const to = target(a, g);
      if (to.dist < 30) return g.time - D(a, 'emptyT') > 5 && back(a, g, -to.ux, -to.uy, 44, 0.4);
      special(a, 'fetch', 1.1, 'fetch');
      return true;
    },
    states: {
      fetch(a, g) {
        if (a.t % 0.36 < 0.017) g.pop(midX(a), a.y + a.h, '~ember', '#f1783a');
        if (a.t < 1.1) return false;
        a.d.empty = false;
        a.d.mv = '';
        g.sfx.push('stuck');
        return true;
      },
    },
    pose(a, g) {
      if (a.state !== 'idle' || a.flash > 0 || a.stun > 0) return undefined;
      const b = Math.floor(g.time * 5 + a.homeX) % 2 === 1;
      return a.d.empty === true ? (b ? 'bare2' : 'bare') : a.d.saw === true ? (b ? 'walk' : 'rest') : undefined;
    },
    spells: {
      frost(a, g) {
        if (a.d.empty !== true) puffs(a, g, '#c8d8e8');
        Object.assign(a.d, { empty: true, emptyT: g.time });
        return false;
      },
    },
  },

  d07_rift_turret: {
    idle(a, g, dt) {
      const list = friends(a, g, 200).filter((o) => o.d.mask !== true && o.d.asleep !== true);
      if (list.length === 0) {
        // Nobody left to lead: it gives itself up. Once.
        if (a.d.gaveUp === true) return false;
        a.d.gaveUp = true;
        special(a, 'sulk', 2, 'sulk');
        return true;
      }
      if (D(a, 'cool') < -2.5) return false;
      // Behind the nearest one, seen from him.
      let o = list[0]!;
      for (const b of list) if (Math.hypot(midX(b) - midX(a), midY(b) - midY(a)) < Math.hypot(midX(o) - midX(a), midY(o) - midY(a))) o = b;
      const to = target(o, g);
      walkTo(a, g, dt, midX(o) - to.ux * 24, midY(o) - to.uy * 24, 30);
      return true;
    },
    spells: {
      flame(a, g) {
        if (a.d.burnt !== true) {
          a.d.burnt = true;
          for (let i = 0; i < 6; i++) g.pop(a.x + g.rand() * a.w, a.y - 8 - g.rand() * 12, '~flame', i % 2 ? '#ffd68a' : '#f1783a');
        }
        return false;
      },
      // All cloth: the wind has it.
      gale(a, g) {
        const f = FACE[g.p.facing];
        swept(a, f.x, f.y, 'hurt');
        return true;
      },
    },
    pose(a) {
      if (a.d.burnt !== true || a.d.mask === true || a.flash > 0 || a.stun > 0) return undefined;
      if (a.state === 'windup' || a.state === 'strike') return 'burnt_wind';
      return Math.floor(D(a, 'gone') / 7) % 2 ? 'burnt2' : 'burnt';
    },
  },

  d07_bastion_guard: {
    always(a, g) {
      // His wall lies flat, and he behind it has nothing on: that is the moment. (For the picture; what counts is `open`.)
      a.d.lies = a.d.mv === 'drop' && (a.state === 'strike' || a.state === 'rest');
      if (a.d.lies) a.d.bare = Math.max(D(a, 'bare'), g.time + 0.02);
    },
    // (Stunned or frozen while it lies there: it still lies there.)
    open: (a) => a.d.mv === 'drop' && (a.state === 'strike' || a.state === 'rest'),
    pieces(a) {
      if (a.d.pose !== 'flat' || (a.facing !== 'down' && a.facing !== 'up')) return [];
      return a.facing === 'down' ? [{ q: 'slab', x: midX(a), y: midY(a) + 34, over: true }] : [{ q: 'slab_back', x: midX(a), y: midY(a) - 4 }];
    },
    idle(a, g, dt) {
      if (D(a, 'cool') < -1.5 || D(a, 'bare') > g.time) return false;
      const o = friends(a, g, 110)[0];
      if (!o || o.d.mask === true) return false;
      // In front of whoever throws.
      const to = target(o, g);
      if (to.dist < 44) return false;
      walkTo(a, g, dt, midX(o) + to.ux * 26, midY(o) + to.uy * 26, 30);
      const me = target(a, g);
      turn(a, me.ux, me.uy);
      return true;
    },
    states: { slid: (a, g, dt) => { g.move(a, D(a, 'hx') * 90 * dt, D(a, 'hy') * 90 * dt, 'ground', a); return a.t >= 0.28; } },
    spells: {
      gale(a, g) {
        const f = FACE[g.p.facing];
        special(a, 'slid', 0.28, 'push');
        Object.assign(a.d, { hx: f.x, hy: f.y });
        return true;
      },
    },
  },

  d07_magma_golem: {
    pose: (a) => (a.state === 'windup' && a.d.mv === 'flop' ? (a.t < D(a, 'tell') * 0.55 ? 'crouch' : 'leap') : undefined),
    soft: (a) => a.state === 'strike' && a.d.mv === 'load',
    tell: {
      // It really leaves the floor, just before it comes down.
      flop(a) {
        const k = a.t / D(a, 'tell');
        a.d.z = k > 0.55 ? Math.sin(((k - 0.55) / 0.45) * Math.PI) * 18 : 0;
      },
    },
    moves: {
      lob(a, g, m, dt) {
        if (a.d.st === 0) {
          a.d.shots = D(a, 'shots') + 1;
          if (D(a, 'shots') >= 2) a.d.dry = true;
        }
        const dud = D(a, 'duds') > 0;
        const done = PARTS.lob!.run(a, g, dud ? { ...m, thing: 'dud', dmg: 0 } : m, dt);
        if (done && dud) a.d.duds = D(a, 'duds') - 1;
        return done;
      },
      load(a, g, m, dt) {
        if (!PARTS.hold!.run(a, g, m, dt)) return false;
        Object.assign(a.d, { shots: 0, dry: false });
        g.sfx.push('stuck');
        return true;
      },
    },
    answer(a, g, hit) {
      // Its mouth stands open with the ball just inside: a shot goes down there.
      if (hit.kind !== 'ranged' || a.state !== 'strike' || a.d.mv !== 'load') return false;
      special(a, 'burst', 1.8, 'burst');
      Object.assign(a.d, { shots: 0, dry: false });
      g.sfx.push('burst');
      for (let i = 0; i < 8; i++) g.pop(midX(a), a.y - 8, '~flame', i % 2 ? '#ffd68a' : '#f1783a');
      g.damage(a, 10);
      return true;
    },
    spells: {
      frost: (a) => { a.d.duds = 2; return false; },
      // Powder and fire: it goes off, ready or not.
      flame(a, g) {
        if (free(a) && a.d.dry !== true) begin(a, g, 'lob');
        return false;
      },
    },
  },

  d07_seam_mite: {
    always(a, g) { a.d.corked = D(a, 'corkT') > g.time; },
    // Along the wall, up and down with him: always somewhere at the edge of his row.
    idle(a, g, dt) {
      const r = g.room;
      if (!r || g.screens || D(a, 'cool') < -3) return false;
      const to = target(a, g);
      const x = midX(a) < r.x + r.w / 2 ? r.x + 16 + a.w / 2 : r.x + r.w - 16 - a.w / 2;
      const dy = to.y - midY(a);
      if (Math.abs(x - midX(a)) > 3) walkTo(a, g, dt, x, midY(a), 52);
      else if (Math.abs(dy) > 3) walkTo(a, g, dt, x, to.y, 52);
      turn(a, to.x - midX(a), 0);
      return true;
    },
    // What runs out of its mouth, over the whole of the wedge.
    pieces: (a) => (a.state === 'strike' && a.d.mv === 'spout' ? [{ q: Math.floor(a.t * 14) % 2 ? 'jet' : 'jet2', x: midX(a) + D(a, 'side') * 27, y: a.y + a.h + 5, over: true }] : []),
    pose(a, g) {
      if (a.d.mask === true) return (g.time * 0.6 + a.homeY * 0.13) % 5 < 0.35 ? 'lick' : 'hidden';
      if (a.state === 'rest' && a.d.after === 'stunned') return 'land';
      if (a.state === 'idle' && a.d.saw === true && a.flash <= 0 && a.stun <= 0 && a.d.pose !== 'walk' && Math.abs(target(a, g).y - midY(a)) < 4) return 'cling';
      return undefined;
    },
    spells: { frost: (a, g) => { a.d.corkT = g.time + 6; return false; } },
  },
};

export const THINGS: Record<string, ThingDef> = {
  pike: { w: 26, h: 6, life: 14, flat: true, fps: 3 },
  slag_helm: { w: 12, h: 8, life: 1.8, fps: 4, goes: 'rock' },
  coal: { w: 10, h: 8, life: 2.6, r: 14, dmg: 1, lie: { r: 6, dmg: 1 }, struck: 'kick', back: 5, sfx: 'hit', fps: 7 },
  tong_halves: { w: 20, h: 6, life: 2 },
  fallen_banner: { w: 26, h: 8, life: 2, flat: true },
  // In the air the wind can have it: it goes back where it came from.
  ball: {
    w: 10, h: 10, life: 0.1, r: 20, dmg: 1, bursts: true, sfx: 'burst', fps: 9,
    update(t, g) {
      if (t.d.mine !== true || t.d.done === true || t.state !== 'fly' || t.t < Number(t.d.air) - 0.03) return;
      t.d.done = true;
      for (const a of [...g.actors]) if (a.type === 'enemy' && !a.dead && !a.off && Math.hypot(midX(a) - midX(t), midY(a) - midY(t)) < 22) {
        g.damage(a, 8);
        a.stun = Math.max(a.stun, 1);
      }
    },
    hit(t, g, spell) {
      if (spell !== 'gale' || t.state !== 'fly' || t.d.mine === true) return false;
      const home = g.actors.find((a) => a.props.kind === 'd07_magma_golem' && !a.dead && !a.off && a.room === t.room);
      Object.assign(t.d, { mine: true, dmg: 0, x0: midX(t), y0: midY(t), x1: home ? midX(home) : Number(t.d.x0), y1: home ? midY(home) : Number(t.d.y0), air: 0.5 });
      t.t = 0;
      g.emit('parry', midX(t), midY(t), { kind: 'orb', dx: 0, dy: -1, who: 'hero' });
      return true;
    },
  },
  dud: { w: 10, h: 8, life: 3, struck: 'kick', back: 5, sfx: 'stuck' },
  slag_pool: { w: 20, h: 10, life: 1.3, flat: true, lie: { r: 9, dmg: 1 } },
};
