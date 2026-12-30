// Forgotten Mines: who stayed when the shift was over.
import { TERRAIN } from '../../../core/mapFormat';
import { FACE, type Game } from '../../game';
import type { Actor } from '../../types';
import { flee, special } from '../answers';
import type { FoeCode } from '../cast';
import { fresh } from '../../harm';
import { aimX, aimY, D, friends, go, PARTS, strikeIn, target } from '../parts';
import { disc, lane, meets, within, type Shape } from '../shapes';
import { begin, turn, walkTo } from '../table';
import { leave, lob, type ThingDef } from '../things';
import { heroX, heroY, midX, midY } from '../turns';

const free = (a: Actor): boolean => a.state === 'idle' || a.state === 'notice';
const thingsOf = (g: Game, name: string): Actor[] => g.actors.filter((t) => t.type === 'foething' && t.props.thing === name && !t.remove);
const puffs = (g: Game, x: number, y: number, n: number, color: string): void => { for (let i = 0; i < n; i++) g.pop(x + ((i * 7) % 11) - 5, y - ((i * 5) % 9), '~puff', color); };

// ------------------------------------------------------------------- powder
/** How far a keg reaches, and what it does to creatures: more to one that lies stunned. */
const BANG = 26;
const HARM = 8;
const HARM_STUNNED = 12;
/** A keg goes off: everybody near it is hurt, him by half a heart; the next keg catches fire. It moves no block and opens no door. */
function bang(g: Game, x: number, y: number, by: Actor | null): void {
  g.sfx.push('burst');
  g.sfx.push('slam');
  g.emit('slam', x, y, { who: 'foe', power: 2, ...(by ? { actor: by } : {}) });
  g.shake = Math.max(g.shake, 0.25);
  for (let i = 0; i < 14; i++) g.pop(x + Math.cos(i * 0.9) * (6 + (i % 3) * 7), y + Math.sin(i * 0.9) * (5 + (i % 3) * 6), i % 3 ? '~puff' : '~flame', ['#fff0c0', '#ffcf5a', '#f1783a', '#5a4a44'][i % 4]!);
  for (const o of [...g.actors]) {
    const d = Math.hypot(midX(o) - x, midY(o) - y);
    if (o.type === 'enemy' && o !== by && !o.dead && !o.off && o.d.hid !== true && o.d.air !== true && d < BANG + o.w / 2) {
      g.damage(o, o.stun > 0 || o.d.after === 'stunned' ? HARM_STUNNED : HARM, ((midX(o) - x) / (d || 1)) * 140, ((midY(o) - y) / (d || 1)) * 140);
      o.stun = Math.max(o.stun, 0.8);
    } else if (o.type === 'foething' && o.props.thing === 'keg' && !o.remove && d > 0.5 && d < BANG + 6 && !(Number(o.d.fuse) > 0)) light(o, 0.25);
  }
  g.harm(1, { x, y }, meets(g, disc(x, y, BANG)));
}
/** Its wick burns, `s` seconds long. */
const light = (t: Actor, s: number): void => { t.d.fuse = t.d.burns = s; };
/** Out from under its keg: small, flat, worried. The keg stays where it is. */
function drop(a: Actor, g: Game, fuse: number): Actor {
  a.d.naked = true;
  a.d.form = 'bare';
  a.d.no_keg = g.time + 4;
  const t = leave(g, 'keg', midX(a), midY(a));
  if (fuse > 0) light(t, fuse);
  return t;
}
const left = (a: Actor): number => D(a, 'tell') - a.t;
/** Nobody waits beside a wick that is nearly down: all who can run away from it (big ones are too slow, and a stunned one stays). */
function shun(g: Game, x: number, y: number, by: Actor | null): void {
  for (const o of g.actors) {
    if (o === by || o.type !== 'enemy' || !o.def?.moves || o.def.speed <= 0 || o.dead || o.off || o.remove || !free(o) || o.stun > 0 || o.frozen > 0 || o.d.hid === true || o.d.mask === true) continue;
    if (Math.hypot(midX(o) - x, midY(o) - y) > BANG + o.w / 2 + 8) continue;
    special(o, 'shun', 0.4);
    Object.assign(o.d, { fx: x, fy: y });
    g.pop(midX(o), o.y - 6, '~spark', '#fff0c0');
  }
}
/** So long before the end they see it: who stands at the edge gets away, who stands right beside it does not. */
const LATE_WICK = 0.6;

// -------------------------------------------------------------- the lantern
const REACH = 92;
/** How far its light goes along (ax, ay) before stone stops it. */
function shine(g: Game, x: number, y: number, ax: number, ay: number): number {
  for (let d = 6; d < REACH; d += 4) if (g.terrainAtPx(x + ax * d, y + ay * d) === TERRAIN.solid) return d;
  return REACH;
}
const SWEEP = (42 * Math.PI) / 180;
/** The beam as it stands now: `k` 0 to 1 of its way. It begins on one side of where he was and goes past him. */
function beam(a: Actor, g: Game, k: number): Shape {
  const at = Math.atan2(D(a, 'ay'), D(a, 'ax')) + (k - 0.5) * SWEEP * (D(a, 'way') || 1) + (a.d.his === true ? Math.PI : 0);
  const [x, y] = [Math.cos(at), Math.sin(at)];
  return lane(midX(a), midY(a), x, y, shine(g, midX(a), midY(a), x, y), 8);
}

/** A place nobody may dig up: a plate, a block and its way, a plank over a hole. */
function kept(g: Game, x: number, y: number): boolean {
  for (const o of g.actors) {
    if (o.off || o.remove || (o.type !== 'plate' && o.type !== 'block' && o.type !== 'patch' && o.type !== 'switch')) continue;
    const rim = o.type === 'block' ? 18 : 12;
    if (x > o.x - rim && x < o.x + o.w + rim && y > o.y - rim && y < o.y + o.h + rim) return true;
  }
  return false;
}

export const CAST: Record<string, FoeCode> = {
  d03_tunnel_mite: {
    // (It throws the keg only when it burns: see below.)
    when: { toss: () => false },
    tell: {
      lit(a, g, _m, dt) {
        const n = left(a);
        // It runs at him, and shakes on the spot for the last half second.
        if (n > 0.55) walkTo(a, g, dt, aimX(a, g), aimY(a, g), 46);
        if (a.t % 0.16 < 0.0167) g.pop(midX(a) - D(a, 'side') * 8, a.y - 8, 'spark', '#ffcf5a');
        if (n < LATE_WICK) shun(g, midX(a), midY(a), a);
        const beat = n > 1 ? 0.3 : n > 0.5 ? 0.16 : 0.08;
        if (Math.floor(a.t / beat) !== Math.floor((a.t - dt) / beat)) g.sfx.push('tick');
        // Nearly down, and he is out of reach: off with it.
        if (n < 0.75 && n > 0.6 && target(a, g).dist > 40) begin(a, g, 'toss');
      },
    },
    moves: {
      lit(a, g) {
        a.d.gone = true;
        bang(g, midX(a), midY(a), a);
        a.hp = -99;
        g.kill(a);
        return true;
      },
      toss(a, g, m) {
        if (a.d.st === 0) {
          a.d.st = 1;
          Object.assign(a.d, { naked: true, form: 'bare', no_keg: g.time + 4 });
          const t = lob(g, 'keg', midX(a), midY(a) - 6, D(a, 'tx'), D(a, 'ty'), m.air ?? 0.75, m.high ?? 24);
          Object.assign(t.d, { r: BANG, sent: true });
          g.sfx.push('swing');
        }
        return a.t >= 0.2;
      },
    },
    pose(a) {
      if (a.state === 'windup' && a.d.mv === 'lit' && left(a) < 0.55) return Math.floor(a.t * 16) % 2 ? 'swell' : 'lit2';
      if (a.state === 'windup' && a.d.mv === 'toss') return '=sneeze';
      if (a.d.naked !== true || a.flash > 0) return undefined;
      if (a.d.mv === 'nip' && a.state === 'windup') return '=bare_wind';
      if (a.d.mv === 'nip' && a.state === 'strike') return '=bare_bite';
      return undefined;
    },
    // One blow, and it leaves the keg behind, and that one burns: away from it, or at them with it.
    answer(a, g, hit) {
      if (hit.spell || a.d.naked === true || a.frozen > 0) return false;
      const burning = a.state === 'windup' && a.d.mv === 'lit';
      drop(a, g, burning ? Math.max(0.8, left(a)) : 1.6);
      flee(a, 1.5);
      a.d.no_flee = g.time + 4;
      return false;
    },
    idle(a, g, dt) {
      if (a.d.naked !== true || g.time < D(a, 'no_keg')) return false;
      const t = thingsOf(g, 'keg').find((o) => o.state === 'lie' && !(Number(o.d.fuse) > 0));
      if (!t || target(a, g).dist < 26) return false;
      if (Math.hypot(midX(t) - midX(a), midY(t) - midY(a)) > 7) {
        walkTo(a, g, dt, midX(t), midY(t), 42);
        return true;
      }
      t.remove = true;
      Object.assign(a.d, { naked: false, form: '' });
      g.sfx.push('stuck');
      return true;
    },
    dies(a, g) {
      if (a.d.naked === true && a.d.gone !== true) leave(g, 'tick_curl', midX(a), a.y + a.h - 4);
      return false;
    },
    spells: {
      // The wick hisses and is out.
      frost(a, g) {
        if (a.state === 'windup' && a.d.mv === 'lit') {
          go(a, 'idle');
          a.d.cool = 1.2;
          puffs(g, midX(a), a.y - 8, 4, '#c8d8e8');
        }
        return false;
      },
      flame(a, g) {
        if (a.d.naked === true) return false;
        if (a.state !== 'windup') begin(a, g, 'lit');
        // (All that burns is the wick.)
        return true;
      },
      // The keg comes; the tick looks after it.
      telekinesis(a, g) {
        if (a.d.naked === true) return false;
        const burning = a.state === 'windup' && a.d.mv === 'lit';
        const t = drop(a, g, burning ? Math.max(1, left(a)) : 0);
        const to = target(a, g);
        t.state = 'roll';
        Object.assign(t.d, { vx: to.ux * 160, vy: to.uy * 160, left: Math.max(8, to.dist - 15), mine: true, not: a.id, fetch: true });
        a.kx = a.ky = 0;
        flee(a, 1.5);
        return true;
      },
    },
  },

  d03_gloom_bat: {
    when: {
      // Not into frozen ground, and nowhere where something stands that has to be moved.
      up: (a, g) => D(a, 'hard') < g.time && !kept(g, aimX(a, g), aimY(a, g)),
    },
    always(a, g) {
      if (a.state === 'strike' && a.d.mv === 'pick') Object.assign(a.d, { empty: true, emptyT: g.time });
      else if (a.d.empty === true && !g.actors.some((t) => t.type === 'foething' && t.props.thing === 'pickaxe' && !t.remove && (t.d.by === a.id || t.d.mine === true))) a.d.empty = false;
      // On its way the mound runs over the floor.
      if (a.state === 'windup') Object.assign(a.d, { ux0: midX(a), uy0: midY(a) });
      if (a.state !== 'strike' || a.d.mv !== 'up') return;
      if (a.d.st === 2) a.d.air = false;
      if (a.d.st === 1) {
        a.d.show = a.d.air = true;
        const k = Math.min(1, a.t / 0.62);
        a.x = D(a, 'ux0') + (D(a, 'tx') - D(a, 'ux0')) * k - a.w / 2;
        a.y = D(a, 'uy0') + (D(a, 'ty') - D(a, 'uy0')) * k - a.h / 2;
        if (a.t % 0.1 < 0.0167) g.pop(midX(a), a.y + a.h, '~puff', '#80603e');
      }
    },
    pose(a, g) {
      if (D(a, 'blindT') > g.time && a.stun > 0) return 'blind';
      if (a.state === 'strike' && a.d.mv === 'up' && a.d.st === 1) return Math.floor(a.t * 9) % 2 ? 'mound2' : 'mound';
      if (a.d.hid === true || a.flash > 0 || a.stun > 0) return undefined;
      if (a.state === 'notice') return 'ring';
      if (a.d.empty === true && (a.state === 'idle' || a.state === 'special')) return a.d.pose === 'empty' && Math.floor(D(a, 'gone') / 7) % 2 ? 'empty2' : 'empty';
      return undefined;
    },
    // Its pick lies somewhere: it wants it back.
    idle(a, g, dt) {
      const t = a.d.empty === true ? thingsOf(g, 'pickaxe').find((o) => o.state === 'lie') : undefined;
      if (!t) return false;
      walkTo(a, g, dt, midX(t), midY(t), 40);
      if (Math.hypot(midX(t) - midX(a), midY(t) - midY(a)) < 9) {
        t.remove = true;
        a.d.empty = false;
        g.sfx.push('stuck');
      }
      return true;
    },
    // Struck once, it digs itself in at once.
    answer(a, g, hit) {
      if (hit.spell || hit.kind !== 'melee' || !free(a) || a.stun > 0 || a.frozen > 0 || g.time < D(a, 'at_up') || D(a, 'hard') > g.time || kept(g, heroX(g), heroY(g))) return false;
      begin(a, g, 'up');
      return false;
    },
    spells: {
      frost: (a, g) => { a.d.hard = g.time + 8; return false; },
      // Its eyes were made for one small lamp.
      flame(a, g) { a.d.blindT = g.time + 3; a.stun = Math.max(a.stun, 3); return false; },
      lightning(a, g) { a.d.blindT = g.time + 1.5; a.stun = Math.max(a.stun, 1.5); return false; },
      revelation(a, g) { a.d.blindT = g.time + 1.5; a.stun = Math.max(a.stun, 1.5); return false; },
    },
  },

  d03_shardling: {
    pose(a, g) {
      const lies = Math.floor(g.time * 5) % 2 ? 'tip2' : 'tip';
      if (a.stun > 0 || (a.state === 'special' && a.d.sp === 'toppled') || (a.state === 'rest' && a.d.mv === 'whirl')) return lies;
      if (a.flash > 0) return undefined;
      if (a.state === 'windup' && a.d.mv === 'spikes') return a.t < D(a, 'tell') * 0.45 ? 'bow' : 'stamp';
      // It never stands still: it turns, and faster while he is near.
      if (a.state === 'idle' && a.d.saw === true) return ['rest', 'turn1', 'turn2', 'turn3'][Math.floor(g.time * 7 + a.homeX) % 4]!;
      return undefined;
    },
    soft: (a) => (a.state === 'rest' && a.d.mv === 'whirl') || (a.state === 'special' && a.d.sp === 'toppled'),
    // While it turns, its faces throw a shot aside.
    answer(a, g, hit) {
      if (hit.spell || hit.kind !== 'ranged' || !free(a) || a.d.saw !== true || a.stun > 0 || a.frozen > 0) return false;
      if (hit.by === undefined && hit.dmg <= 0) return false;
      g.sfx.push('tink');
      const s = D(a, 'side') || 1;
      for (let i = 1; i < 5; i++) g.pop(midX(a) - hit.ky * 0.02 * s * i + 3 * i * s, midY(a) - 6 - i * 3, 'spark', i % 2 ? '#d8f6ff' : '#b48ae0');
      return true;
    },
    states: { toppled: (a) => a.t >= D(a, 'spT') },
    spells: {
      // Off its one point: over it goes.
      telekinesis(a, g) {
        special(a, 'toppled', 2.4, 'tip');
        a.d.soft = g.time + 2.4;
        g.sfx.push('stuck');
        return false;
      },
      gale(a, g) {
        a.stun = Math.max(a.stun, 3);
        a.d.soft = g.time + 3;
        return true;
      },
    },
  },

  d03_ore_beetle: {
    always(a, g) {
      // Found out by a blow, it stands there open for a moment.
      if (a.d.wasMask === true && a.d.mask !== true && a.inv > 0) a.d.soft = g.time + 1.6;
      a.d.wasMask = a.d.mask === true;
    },
    soft: (a) => a.d.light === true,
    pose(a, g) {
      // A cart. But now and then something looks out from under it.
      if (a.d.mask === true) return Math.hypot(heroX(g) - midX(a), heroY(g) - midY(a)) < 70 && (g.time + a.homeX * 0.03) % 2.2 < 0.45 ? 'peep' : 'hidden';
      if (a.d.light === true && (a.state === 'idle' || a.state === 'rest') && a.stun <= 0 && a.flash <= 0 && a.d.after !== 'stunned' && (a.facing === 'left' || a.facing === 'right')) return Math.floor(D(a, 'gone') / 7) % 2 ? 'light2' : 'light';
      return undefined;
    },
    spells: {
      // The ore flies out: it is quick now, and has nothing on.
      telekinesis(a, g) {
        if (a.d.light === true) return false;
        Object.assign(a.d, { light: true, swift: 1.5 });
        for (const s of [-1, 1]) leave(g, 'ore', midX(a) + s * 12, a.y + a.h + 4);
        puffs(g, midX(a), a.y, 6, '#806a58');
        a.stun = Math.max(a.stun, 0.8);
        return true;
      },
      // The wheels stand still, the cart does not.
      frost(a) {
        if (a.state === 'strike' && a.d.mv === 'run') Object.assign(a.d, { slx: D(a, 'ax'), sly: D(a, 'ay'), slT: 1 });
        return false;
      },
    },
  },

  d03_plateback: {
    when: {
      press: (a, g) => D(a, 'bare') < g.time,
      plate: (a, g) => D(a, 'bare') < g.time && !thingsOf(g, 'iron_plate').some((t) => t.d.by === a.id && t.state === 'roll'),
    },
    pose(a, g) {
      if (a.stun > 0) return 'dizzy';
      // As long as one of its plates is on the way there is a gap in the row.
      if (a.state === 'idle' && a.flash <= 0 && D(a, 'bare') < g.time && thingsOf(g, 'iron_plate').some((t) => t.d.by === a.id && t.state === 'roll')) return 'less';
      return undefined;
    },
    moves: {
      press(a, g, m, dt) {
        if (a.d.st === 0) {
          g.sfx.push('clang');
          for (let i = 0; i < 8; i++) g.pop(midX(a) + Math.cos(i * 0.79) * 20, midY(a) + Math.sin(i * 0.79) * 17, '~puff', i % 2 ? '#c9b08a' : '#8d95aa');
        }
        return PARTS.area!.run(a, g, m, dt);
      },
    },
    spells: {
      // All plates come to his hand, and fall before his feet.
      telekinesis(a, g) {
        if (D(a, 'bare') > g.time + 1) return false;
        for (const s of [-1, 1]) Object.assign(leave(g, 'iron_plate', midX(a) + s * 13, a.y + a.h + 3).d, { life: 5 });
        for (let i = 0; i < 6; i++) g.pop(midX(a) + i * 4 - 10, a.y - 2, '~spark', i % 2 ? '#a06be8' : '#e0c2ff');
        return false;
      },
    },
  },

  d03_drift_eye: {
    shapes: { beam: (a, g) => [beam(a, g, 0)] },
    now: { beam: (a, g, m) => [beam(a, g, Math.min(1, a.t / (m.time ?? 1.2)))] },
    tell: { beam: (a) => { if (a.t < 0.02) Object.assign(a.d, { his: false, way: D(a, 'side') || 1 }); } },
    moves: {
      beam(a, g, m) {
        if (a.d.st === 0) {
          a.d.st = 1;
          fresh(a.d);
          a.d.burnt = '';
          g.sfx.push('hum');
        }
        const s = beam(a, g, Math.min(1, a.t / (m.time ?? 1.2)));
        if (a.d.his === true) {
          // He has turned it: now it burns the others, each of them once.
          for (const o of friends(a, g, REACH)) if (!String(a.d.burnt).includes(`|${o.id}|`) && o.d.hid !== true && within(s, midX(o) - s.x, midY(o) - s.y, o.w / 2)) {
            a.d.burnt = `${String(a.d.burnt)}|${o.id}|`;
            g.damage(o, 5);
          }
        } else strikeIn(a, g, m, [s], a.d);
        return a.t >= (m.time ?? 1.2);
      },
    },
    spells: {
      telekinesis(a, g) {
        if (a.d.mv !== 'beam' || (a.state !== 'windup' && a.state !== 'strike')) return false;
        a.d.his = true;
        a.d.lock = true;
        puffs(g, midX(a), midY(a), 4, '#a06be8');
        return true;
      },
      // Far too bright: its glass goes blind.
      lightning(a) { a.stun = Math.max(a.stun, 3); return false; },
    },
    pose: (a) => (a.stun > 0 ? 'blink' : undefined),
  },
};
// (Every one of the mine knows what a burning wick is.)
for (const code of Object.values(CAST)) code.states = {
  ...code.states,
  shun(a, g, dt) {
    const d = Math.hypot(midX(a) - D(a, 'fx'), midY(a) - D(a, 'fy')) || 1;
    const [ux, uy] = [(midX(a) - D(a, 'fx')) / d, (midY(a) - D(a, 'fy')) / d];
    const s = a.def!.speed * 1.2 * dt;
    const r = g.move(a, ux * s, uy * s, a.def!.flying ? 'fly' : 'ground', a);
    // (Against a wall it slips along it.)
    if (r.hitX || r.hitY) g.move(a, -uy * (D(a, 'side') || 1) * s, ux * (D(a, 'side') || 1) * s, a.def!.flying ? 'fly' : 'ground', a);
    turn(a, ux, uy);
    a.d.gone = D(a, 'gone') + s;
    return a.t >= D(a, 'spT');
  },
};

export const THINGS: Record<string, ThingDef> = {
  keg: {
    w: 12, h: 10, life: 14, r: BANG, struck: 'kick', back: 1,
    update(t, g, dt) {
      // On its way after a blow, or thrown: where it stops it goes off.
      if (t.state === 'roll' && t.d.mine === true && t.d.fetch !== true) t.d.sent = true;
      if (t.state === 'lie') {
        if (t.d.sent === true) {
          t.remove = true;
          return bang(g, midX(t), midY(t), null);
        }
        t.d.fetch = false;
      }
      const n = Number(t.d.fuse ?? 0);
      if (n > 0) {
        t.d.fuse = n - dt;
        if (n < LATE_WICK) shun(g, midX(t), midY(t), null);
        if (n - dt <= 0) {
          t.remove = true;
          bang(g, midX(t), midY(t), null);
          return;
        }
      }
      t.frame = n > 0 || t.d.sent === true ? 2 + (Math.floor(t.t * (n < 0.5 ? 16 : 8)) % 2) : 0;
    },
    hit(t, g, spell) {
      if (spell === 'flame') {
        if (!(Number(t.d.fuse) > 0)) light(t, 1);
        return true;
      }
      if (spell === 'frost') {
        t.d.fuse = 0;
        puffs(g, midX(t), midY(t) - 8, 3, '#c8d8e8');
        return true;
      }
      if (spell === 'lightning') {
        t.d.fuse = 0.05;
        return true;
      }
      return false;
    },
  },
  tick_curl: { w: 10, h: 8, life: 2, goes: 'rock' },
  pickaxe: { w: 10, h: 10, life: 6, struck: 'kick', back: 4, own: true, sfx: 'stuck', fps: 12 },
  helmet: { w: 16, h: 8, life: 2.2, fps: 2 },
  spike: { w: 10, h: 8, life: 1, struck: 'break', lie: { r: 7, dmg: 1 }, update: (t) => { t.frame = t.t < 0.08 ? 0 : 1; } },
  facets: { w: 20, h: 8, life: 2 },
  ore: { w: 10, h: 9, life: 5, struck: 'kick', back: 5, sfx: 'hit', r: 11 },
  wheels: { w: 24, h: 8, life: 2.4, fps: 5, goes: 'roll' },
  iron_plate: {
    w: 14, h: 10, life: 5, struck: 'kick', back: 5, own: true, sfx: 'clang', fps: 10,
    update(t, g) {
      if (t.state === 'lie') t.frame = 0;
      // Sent home by the wind it comes in hard, and knocks its owner over.
      if (t.d.slam !== true || t.state !== 'roll') return;
      const home = g.actor(String(t.d.by));
      if (!home || home.dead || Math.hypot(midX(home) - midX(t), midY(home) - midY(t)) > 16) return;
      t.remove = true;
      g.sfx.push('clang');
      g.damage(home, 5, Number(t.d.vx) * 0.3, Number(t.d.vy) * 0.3);
      home.stun = Math.max(home.stun, 1.8);
      home.d.ajar = g.time + 1.8;
    },
    hit(t, g, spell) {
      if (spell !== 'gale' || t.state !== 'roll' || t.d.mine === true) return false;
      const f = FACE[g.p.facing];
      Object.assign(t.d, { home: true, got: true, gotEcho: true, slam: true, dmg: 0, left: 400, vx: f.x * 210, vy: f.y * 210 });
      return true;
    },
  },
  plate_row: { w: 28, h: 8, life: 2.4 },
  glass_light: { w: 24, h: 10, life: 2.4, flat: true, fps: 1.2 },
};
