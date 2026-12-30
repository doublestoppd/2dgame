// The mountains: rams, heaps of stones, and somebody who drops them.
import type { Actor } from '../../types';
import { special } from '../answers';
import type { FoeCode } from '../cast';
import { aimX, aimY, D, friends, PARTS, thump } from '../parts';
import { turn, walkTo } from '../table';
import { lay, leave, type ThingDef } from '../things';
import { midX, midY } from '../turns';
import { free, lying, puffs } from './south';

const GRAY = '#99958b';
const whole = (a: Actor): void => { Object.assign(a.d, { two: false, form: '' }); };
const heavy = (a: Actor, on: boolean): void => { Object.assign(a.d, { stone: on, form: on ? 'carry' : '' }); };

export const CAST: Record<string, FoeCode> = {
  ledge_ram: {
    always(a) {
      // He was gone when it ran: nobody stops it, and the wall is harder than he is.
      if (a.state === 'windup' && a.d.lock === true) a.d.harder = true;
    },
    // Two of them, and nobody there: heads together, some steps back, again.
    life(a, g, dt) {
      const o = friends(a, g, 72).find((b) => b.props.kind === 'ledge_ram' && b.state === 'idle' && b.d.saw !== true);
      if (!o) return false;
      const s = midX(a) < midX(o) || (midX(a) === midX(o) && a.id < o.id) ? -1 : 1;
      const cx = (a.homeX + o.homeX) / 2 + a.w / 2;
      const cy = (a.homeY + o.homeY) / 2 + a.h / 2;
      const k = (g.time * 0.45) % 1;
      const far = k < 0.55 ? 26 : k < 0.7 ? 26 : 9;
      walkTo(a, g, dt, cx + s * far, cy, k >= 0.7 ? 90 : 18);
      turn(a, -s, 0);
      a.d.butt = k >= 0.55 && k < 0.7 ? 'wind' : k >= 0.7 && k < 0.95 ? 'attack' : '';
      if (k >= 0.7 && D(a, 'knock') === 0 && Math.abs(midX(a) - midX(o)) < 24 && Math.abs(midY(a) - midY(o)) < 6) {
        a.d.knock = 1;
        if (s === -1) {
          thump(a, g, cx, midY(a), 0.8);
          g.sfx.push('foe_ledge_ram_hit');
        }
      }
      if (k < 0.5) a.d.knock = 0;
      return true;
    },
    pose: (a) => (a.state === 'idle' && a.d.saw !== true && a.d.butt ? String(a.d.butt) : a.state === 'rest' && a.d.after === 'teeter' ? (a.t % 0.3 < 0.15 ? 'teeter' : 'teeter2') : undefined),
    spells: {
      // Frozen in the middle of its run it goes on, into whatever is there.
      frost(a) {
        if (a.state === 'strike' && a.d.mv === 'charge') Object.assign(a.d, { slT: 0.9, slx: D(a, 'ax'), sly: D(a, 'ay') });
        return false;
      },
    },
  },

  stone_golem: {
    init(a) { whole(a); },
    always(a, g) {
      // Just risen it still sorts its stones: the first blow counts double. And the bird is off.
      if (a.d.risen !== true || a.d.woke === true) return;
      a.d.woke = true;
      a.d.soft = g.time + 1.4;
      a.d.cool = Math.max(D(a, 'cool'), 0.7);
      leave(g, 'cairn_bird', midX(a), a.y - 6, 1.4);
    },
    when: { stone: (a, g) => a.d.two !== true && D(a, 'stiff') < g.time, tumble: (a) => a.d.fell !== true },
    idle(a, g, dt) {
      if (a.d.two !== true) return false;
      const t = lying(g, 'cairn_top', a, 200);
      a.d.lackT = D(a, 'lackT') + dt;
      if (t) {
        walkTo(a, g, dt, midX(t), midY(t), 30);
        if (Math.hypot(midX(t) - midX(a), midY(t) - midY(a)) > 14) return true;
        t.remove = true;
      } else if (D(a, 'lackT') < 5) return false;
      whole(a);
      g.sfx.push('clang');
      puffs(a, g, GRAY);
      return true;
    },
    moves: {
      stone(a, g, m, dt) {
        if (a.d.st === 0) Object.assign(a.d, { two: true, form: 'two', lackT: 0 });
        return PARTS.lob!.run(a, g, m, dt);
      },
      tumble(a, g, m, dt) {
        a.d.fell = true;
        const over = PARTS.dash!.run(a, g, m, dt);
        if (over) { a.d.after = 'heap'; a.d.open = m.open; thump(a, g, midX(a), midY(a), 1.5); }
        return over;
      },
    },
    spells: {
      telekinesis(a, g) {
        g.damage(a, 3);
        if (a.dead) return true;
        special(a, 'heap', 3, 'heap');
        g.sfx.push('crumble');
        return true;
      },
      frost(a, g) { a.d.stiff = g.time + 8; a.d.swift = 0.5; return false; },
      flame(a) { a.d.stiff = 0; a.d.swift = 1; return false; },
    },
    soft: (a) => a.state === 'special' && a.d.sp === 'heap',
    pose(a, g) {
      const heap = (a.state === 'special' && a.d.sp === 'heap') || (a.state === 'rest' && a.d.after === 'heap');
      if (heap) return a.t % 0.8 < 0.4 ? '=heap' : '=heap2';
      if (a.state === 'strike' && a.d.mv === 'tumble') return `=roll${Math.floor(a.t * 12) % 3}`;
      if (a.state === 'windup' && a.d.mv === 'tumble') return a.t % 0.24 < 0.12 ? '=two_wind' : '=two';
      if (a.state === 'strike' && a.d.mv === 'stone') return '=two';
      if (a.d.mask === true) return (g.time + a.homeX * 0.1) % 3 < 0.5 ? 'snore' : 'hidden';
      return undefined;
    },
    dies(a, g) { if (a.d.two !== true) leave(g, 'cairn_top', midX(a) + 6, a.y + a.h - 3, 2); },
  },

  stone_dropper: {
    init(a) { heavy(a, true); },
    always(a, g) {
      if (free(a) || (a.state === 'windup' && a.d.mv === 'drop')) a.d.z = 9 + Math.sin(g.time * 3 + a.homeX) * 2;
      if (a.d.stone === true && a.state === 'idle') a.d.form = 'carry';
    },
    when: { drop: (a) => a.d.stone === true, stoop: (a) => a.d.stone !== true && a.d.dove !== true },
    tell: {
      // Its shadow runs after him, and then it stands still.
      drop(a, g) {
        a.d.form = '';
        if (a.t < 0.55) return;
        if (a.d.lock !== true) Object.assign(a.d, { lock: true, tx: aimX(a, g), ty: aimY(a, g) });
      },
    },
    moves: {
      drop(a, g, m, dt) { if (a.d.st === 0) heavy(a, false); a.d.dove = false; return PARTS.lob!.run(a, g, m, dt); },
      stoop(a, g, m, dt) {
        a.d.dove = true;
        const over = PARTS.dash!.run(a, g, m, dt);
        if (over) puffs(a, g, '#c9bca1');
        return over;
      },
    },
    idle(a) {
      // Down for another stone: there he has it.
      if (a.d.stone === true || a.d.dove !== true) return false;
      a.d.dove = false;
      special(a, 'pick', 1.2, 'pick');
      return true;
    },
    states: {
      pick(a, g) {
        if (a.t < 1.2) return false;
        heavy(a, true);
        g.sfx.push('stuck');
        return true;
      },
      soar(a) {
        const k = Math.min(1, a.t / 1.5);
        a.d.air = k > 0.1 && k < 0.92;
        a.d.z = 9 + Math.sin(k * Math.PI) * 24;
        return k >= 1;
      },
    },
    answer(a, g, hit) {
      if (hit.spell || hit.dmg <= 0 || !free(a) || g.time < D(a, 'soarAt') || a.ent === null) return false;
      a.d.soarAt = g.time + 6;
      special(a, 'soar', 1.5, a.d.stone === true ? '=carry' : 'walk');
      return false;
    },
    spells: {
      gale(a, g) {
        if (a.d.stone === true) { heavy(a, false); lay(g, 'crag', midX(a), a.y + a.h, 3); a.d.dove = true; }
        a.stun = Math.max(a.stun, 1);
        return false;
      },
      lightning(a) { a.stun = Math.max(a.stun, 2); a.d.z = 0; return false; },
    },
    pose: (a) => (a.state === 'rest' && a.d.mv === 'stoop' ? '=stuck' : a.state === 'special' && a.d.sp === 'pick' ? '=pick' : undefined),
    dies(a, g) { if (a.d.stone === true) leave(g, 'crag', midX(a), a.y + a.h, 3); },
  },
};

export const THINGS: Record<string, ThingDef> = {
  cairn_top: { w: 11, h: 9, life: 7, struck: 'kick', back: 3, own: true, sfx: 'slam' },
  cairn_bird: { w: 7, h: 6, life: 1.4, fps: 8, goes: 'sail' },
  wool: { w: 18, h: 6, life: 2.2 },
  crag: { w: 13, h: 10, life: 3, struck: 'kick', back: 3, own: true, sfx: 'slam' },
  plume: { w: 8, h: 4, life: 1.6, fps: 4, goes: 'sail' },
};
