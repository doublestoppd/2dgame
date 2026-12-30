// The twelve caves.
import { TERRAIN } from '../../../core/mapFormat';
import { FACE, type Game } from '../../game';
import type { Actor } from '../../types';
import { dropAhead, special } from '../answers';
import type { FoeCode } from '../cast';
import { aimX, aimY, D, friends, PARTS, strikeIn, target } from '../parts';
import { disc, landing } from '../shapes';
import { begin, turn, walkTo } from '../table';
import { fetched, leave, type ThingDef } from '../things';
import { heroX, heroY, midX, midY, worldOf } from '../turns';
import { free, puffs } from './south';

/** He stands on a ledge between two holes: nobody pushes him about there. */
function narrow(g: Game): boolean {
  const hole = (x: number, y: number): boolean => { const k = g.terrainAtPx(heroX(g) + x, heroY(g) + y); return k === TERRAIN.pit || k === TERRAIN.lava; };
  return (hole(-16, 0) && hole(16, 0)) || (hole(0, -16) && hole(0, 16));
}
/** He stands about, or only walks and never strikes: it comes on its own account. */
const bored = (a: Actor, g: Game): boolean => g.time - D(a, 'stirT') > 3 || g.time - D(a, 'actT') > 7;
function unhouse(a: Actor, g: Game): void {
  Object.assign(a.d, { naked: true, form: 'bare', swift: 1.7 });
  puffs(a, g, '#8f887c');
}

export const CAST: Record<string, FoeCode> = {
  moss_slime: {
    init(a) { Object.assign(a.d, { form: '', bald: false }); },
    when: { puff: (a) => a.d.bald !== true },
    answer(a, g, hit) {
      // The hat goes its own way.
      if (hit.dmg <= 0 || hit.dmg >= a.hp || a.d.bald === true) return false;
      Object.assign(a.d, { bald: true, form: 'bald' });
      const d = Math.hypot(hit.kx, hit.ky) || 1;
      const t = leave(g, 'toadcap', midX(a), a.y - 2);
      Object.assign(t.d, { dx: hit.kx / d, dy: hit.ky / d });
      return false;
    },
    spells: {
      flame(a, g) {
        if (a.d.bald === true) return false;
        Object.assign(a.d, { bald: true, form: 'bald' });
        for (let i = 0; i < 6; i++) g.pop(midX(a), a.y - 8 + i, '~flame', '#f1a64e');
        return false;
      },
    },
    pose: (a) => (a.d.bald === true && a.state === 'windup' ? '=flat' : a.d.bald === true && a.state === 'strike' ? '=hop' : undefined),
    dies(a, g) { if (a.d.bald !== true) leave(g, 'toadcap', midX(a), a.y + a.h - 2); },
  },

  tunnel_beetle: {
    states: {
      // The back half has not been told where to go.
      split(a, g, dt) {
        const [vx, vy] = [D(a, 'hx'), D(a, 'hy')];
        const r = g.move(a, vx * 38 * dt, vy * 38 * dt, 'ground', a);
        a.d.gone = D(a, 'gone') + 38 * dt;
        if (r.hitX || r.hitY) Object.assign(a.d, { hx: -vy, hy: vx });
        const k = Math.min(1, (a.d.spT as number) - a.t);
        const t = a.t * 3;
        a.d.bx = (18 + Math.sin(t) * 20) * k + 8 * (1 - k);
        a.d.by = Math.sin(t * 1.7) * 14 * k;
        if (a.t < D(a, 'spT')) return false;
        g.sfx.push('stuck');
        return true;
      },
    },
    answer(a, g, hit) {
      if (hit.dmg <= 0 || hit.dmg >= a.hp || !free(a) || g.time < D(a, 'splitAt')) return false;
      a.d.splitAt = g.time + 7;
      const d = Math.hypot(hit.kx, hit.ky) || 1;
      special(a, 'split', 2);
      Object.assign(a.d, { hx: hit.kx / d, hy: hit.ky / d });
      return false;
    },
    spells: { lightning(a, g) { g.damage(a, 2); return false; } },
    pose: (a) => (a.state === 'special' && a.d.sp === 'split' ? (Math.floor(a.t * 8) % 2 ? '=split' : '=split2') : undefined),
    pieces: (a) => (a.state === 'special' && a.d.sp === 'split' ? [{ q: Math.floor(a.t * 10) % 2 ? 'rump' : 'rump2', x: midX(a) - D(a, 'side') * D(a, 'bx'), y: a.y + a.h + D(a, 'by'), over: D(a, 'by') > 0 }] : []),
  },

  roost_bat: {
    always(a, g) { if (a.d.asleep !== true && free(a)) a.d.z = 5 + Math.sin(g.time * 8 + a.homeX) * 1.8; },
    when: { swoop: (_a, g) => !narrow(g) },
    moves: {
      whistle(a, g, m, dt) {
        // It wakes whoever still hangs there.
        if (a.d.st === 0) for (const o of friends(a, g, 90)) if (o.d.asleep === true) { o.d.asleep = false; o.d.saw = true; }
        return PARTS.ring!.run(a, g, m, dt);
      },
    },
    answer(a, g, hit) {
      // Struck while it whistles: that goes right through its own ears.
      if (hit.dmg <= 0 || a.d.mv !== 'whistle' || a.state !== 'windup') return false;
      a.stun = 1.6;
      a.state = 'idle';
      a.d.tele = false;
      g.sfx.push('stuck');
      return false;
    },
    spells: {
      gale(a) { a.stun = Math.max(a.stun, 1.8); a.d.z = 0; return true; },
      // Ear to ear, through the whole bunch.
      lightning(a, g) {
        for (const o of friends(a, g, 90)) if (o.inv <= 0 && o.stun <= 0) {
          for (let i = 1; i < 6; i++) g.pop(midX(a) + ((midX(o) - midX(a)) * i) / 6, midY(a) + ((midY(o) - midY(a)) * i) / 6, '~spark', '#fff1a8');
          Object.assign(o.d, { asleep: false, saw: true });
          o.stun = 1.4;
          g.damage(o, 1);
        }
        return false;
      },
    },
    pose(a, g) {
      if (a.d.asleep === true) return (g.time * 0.8 + a.homeX * 0.1) % 3 < 0.4 ? 'sleep2' : 'sleep';
      if (a.stun > 0) return 'fallen';
      return free(a) && a.flash <= 0 ? (Math.floor(g.time * 7 + a.homeX) % 2 ? 'walk' : 'rest') : undefined;
    },
  },

  rock_crab: {
    init(a) { Object.assign(a.d, { naked: false, form: '', swift: 1 }); },
    when: { house: (a) => a.d.naked !== true && a.ent !== null },
    moves: {
      house(a, g, m, dt) {
        if (a.d.st === 0) unhouse(a, g);
        return PARTS.lob!.run(a, g, m, dt);
      },
    },
    spells: {
      telekinesis(a, g) {
        if (a.d.naked === true) return false;
        unhouse(a, g);
        const f = FACE[g.p.facing];
        fetched(leave(g, 'house', heroX(g) + f.x * 16, heroY(g) + f.y * 16));
        return true;
      },
      // (Such a house freezes fast to the ground.)
      frost(a) { a.frozen = 4; return false; },
    },
    pose: (a) => (a.d.naked === true && (a.state === 'windup' || a.state === 'strike' || a.flash > 0) ? '=bare_hurt' : undefined),
  },

  rime_bat: {
    init(a) { Object.assign(a.d, { form: '', wet: false }); },
    always(a, g) {
      if (a.d.mask === true) a.d.z = 14;
      else if (free(a)) a.d.z = 6 + Math.sin(g.time * 7 + a.homeX) * 1.5;
      if (a.d.wet === true && g.time > D(a, 'wetT')) Object.assign(a.d, { wet: false, form: '' });
      // He walks under it: it does not wait to be introduced.
      if (a.d.mask === true && target(a, g).dist < 20 && !g.p.hidden && g.roomT > 1) { a.d.mask = false; Object.assign(a.d, { risen: true, saw: true, met: true }); begin(a, g, 'fall'); }
    },
    when: { fall: (a) => a.d.wet !== true },
    tell: {
      fall(a, g) {
        // Over him and up; from here on the place stands still.
        if (a.d.st === 0 || a.t < 0.02) { a.d.st = 1; const s = landing(a, g, aimX(a, g), aimY(a, g), 'fly'); Object.assign(a.d, { fx: midX(a), fy: midY(a), gx: s.x, gy: s.y }); }
        a.d.lock = true;
        const k = Math.min(1, a.t / 0.3);
        a.x = D(a, 'fx') + (D(a, 'gx') - D(a, 'fx')) * k - a.w / 2;
        a.y = D(a, 'fy') + (D(a, 'gy') - D(a, 'fy')) * k - a.h / 2;
        Object.assign(a.d, { tx: D(a, 'gx'), ty: D(a, 'gy'), z: 6 + 20 * k });
      },
    },
    shapes: { fall: (a, _g, m) => [disc(D(a, 'gx') || midX(a), D(a, 'gy') || midY(a), m.r ?? 12)] },
    moves: {
      fall(a, g, m) {
        const k = Math.min(1, a.t / 0.11);
        a.d.z = 26 * (1 - k * k);
        if (k < 1) return false;
        a.d.z = 0;
        g.sfx.push('stuck');
        for (let i = 0; i < 6; i++) g.pop(midX(a), midY(a), '~spark', '#ffffff');
        strikeIn(a, g, m, [disc(midX(a), midY(a), m.r ?? 12)]);
        return true;
      },
    },
    spells: {
      flame(a, g) { Object.assign(a.d, { wet: true, form: 'wet', wetT: g.time + 6 }); puffs(a, g, '#bfe0ea'); return false; },
      // Still hanging: it swings, and comes down beside him before it wants to.
      gale(a, g) {
        if (a.d.risen === true || a.state !== 'idle' || D(a, 'z') < 13) return false;
        const f = FACE[g.p.facing];
        special(a, 'shaken', 0.26, 'fall');
        Object.assign(a.d, { risen: true, met: true, saw: true, hx: f.x, hy: f.y, z: 14 });
        return true;
      },
    },
    states: {
      shaken(a, g, dt) {
        g.move(a, D(a, 'hx') * 60 * dt, D(a, 'hy') * 60 * dt, 'fly', a);
        const k = Math.min(1, a.t / D(a, 'spT'));
        a.d.z = 14 * (1 - k * k);
        if (k < 1) return false;
        Object.assign(a.d, { z: 0, planted: true });
        a.stun = Math.max(a.stun, 1.8);
        g.sfx.push('stuck');
        for (let i = 0; i < 6; i++) g.pop(midX(a), midY(a), '~spark', '#ffffff');
        return true;
      },
    },
    soft: (a) => a.d.planted === true && a.stun > 0,
    pose(a, g) {
      if (a.d.planted === true && a.stun > 0) return 'stuck';
      a.d.planted = false;
      if (a.d.mask === true) return 'hidden';
      if (a.stun > 0 || a.flash > 0) return undefined;
      return free(a) ? (Math.floor(g.time * 7 + a.homeX) % 2 ? 'walk' : 'rest') : undefined;
    },
    dies(a, g) { for (let i = 0; i < 6; i++) g.pop(midX(a) - 6 + i * 2, midY(a), '~spark', '#bfe0ea'); },
  },

  glass_shard: {
    life(a, g) {
      // One hums, the other answers a third higher.
      const o = friends(a, g, 150).find((b) => b.d.saw !== true);
      const mine = o === undefined || a.id < o.id;
      const t = g.time % 3.4;
      a.d.hum = mine ? t < 0.7 : t > 1 && t < 1.7;
      const beat = Math.floor(g.time / 3.4);
      if (a.d.hum === true && a.d.beat !== beat && target(a, g).dist > 60) {
        a.d.beat = beat;
        g.sfx.push(mine ? 'foe_glass_shard_call' : 'foe_glass_shard_hit');
      }
      return false;
    },
    answer(a, _g, hit) {
      // It rings, and loses count.
      if (hit.dmg > 0 && a.state === 'idle') a.d.cool = Math.max(D(a, 'cool'), 0) + 0.4;
      return false;
    },
    spells: {
      lightning(a, g) { a.d.crackT = g.time + 1.2; for (let i = 0; i < 6; i++) g.pop(midX(a) - 8 + i * 3, a.y - 6, '~spark', '#e8fff8'); return false; },
      gale(a) { a.stun = Math.max(a.stun, 2); return true; },
    },
    pose(a, g) {
      if (a.state === 'windup' && a.d.mv === 'note') return ['lit', 'lit2', 'lit3'][Math.min(2, Math.floor((a.t / D(a, 'tell')) * 3))];
      if (D(a, 'crackT') > g.time) return D(a, 'crackT') - g.time > 0.6 ? 'crack' : 'crack2';
      return a.state === 'idle' && a.flash <= 0 && (a.d.hum === true && a.d.saw !== true) ? 'lit2' : undefined;
    },
  },

  gloom_shade: {
    when: {
      // What he did, it does; and when he does nothing for long, it loses patience.
      copy: (a, g) => bored(a, g) && target(a, g).dist < 24,
    },
    always(a, g) {
      const p = g.p;
      if (p.moving || p.attackT > 0) a.d.stirT = g.time;
      if (a.d.met !== true || a.state !== 'idle') a.d.actT = g.time;
      // (He has struck near it: its arm goes up.)
      if (p.attackT > 0 && D(a, 'arm') <= 0 && free(a) && a.d.met === true && target(a, g).dist < 34) begin(a, g, 'copy');
      a.d.arm = p.attackT;
      // He is gone and somewhere else at once: that it can do as well. It cannot.
      const [dx, dy] = [p.x - D(a, 'px0'), p.y - D(a, 'py0')];
      const far = Math.hypot(dx, dy);
      if (D(a, 'px0') > 0 && far > 14 && far < 90 && a.d.met === true && g.roomT > 0.3 && a.state !== 'special') {
        const to = landing(a, g, midX(a) + dx, midY(a) + dy, 'ground');
        puffs(a, g, '#3a3550');
        a.x = to.x - a.w / 2;
        a.y = to.y - a.h / 2;
        a.state = 'idle';
        a.d.tele = false;
        a.stun = Math.max(a.stun, 2);
        a.d.walled = true;
        g.sfx.push('slam');
      } else a.d.walled = false;
      Object.assign(a.d, { px0: p.x, py0: p.y });
    },
    soft: (a) => a.d.walled === true && a.stun > 0,
    idle(a, g, dt) {
      if (bored(a, g)) {
        const to = target(a, g);
        if (to.dist > 18) walkTo(a, g, dt, to.x, to.y, 26);
        return true;
      }
      const w = worldOf(g);
      const i = w.at * 2;
      // The first goes left for his right; the second goes his way.
      const twin = friends(a, g, 400).some((o) => o.props.kind === 'gloom_shade' && o.id < a.id);
      const vx = w.steps[i]! * (twin ? 1 : -1);
      const vy = w.steps[i + 1]!;
      if (vx === 0 && vy === 0) return true;
      const n = Math.hypot(vx, vy);
      if (dropAhead(a, g, vx / n, vy / n)) {
        a.d.edgeT = D(a, 'edgeT') + dt;
        if (D(a, 'edgeT') > 0.12) {
          a.d.edgeT = 0;
          special(a, 'plunged', 1.2, 'puddle');
          a.d.under = true;
          g.sfx.push('fall');
          g.damage(a, 3);
          return true;
        }
      } else a.d.edgeT = 0;
      g.move(a, vx, vy, 'ground', a);
      turn(a, vx, vy);
      a.d.gone = D(a, 'gone') + n;
      return true;
    },
    states: {
      plunged(a) {
        a.d.under = a.t < 0.9;
        if (a.d.st === 0) { a.d.st = 1; a.x = a.homeX; a.y = a.homeY; }
        return a.t >= 1.2;
      },
    },
    spells: {
      // Light: there is nothing left of it but the hat.
      flame(a) { special(a, 'shapeless', 3, 'puddle'); return false; },
      lightning(a, g) {
        const to = target(a, g);
        g.shoot({ x: midX(a) + to.ux * 6, y: midY(a) + to.uy * 6, vx: to.ux * 70, vy: to.uy * 70, dmg: 1, kind: 'void', reflect: true, life: 2 });
        return false;
      },
    },
    pose: (a) => (a.state === 'special' && (a.d.sp === 'shapeless' || a.d.sp === 'plunged') ? (a.t % 0.6 < 0.3 ? '=puddle' : '=puddle2') : a.d.saw !== true && a.state === 'idle' && D(a, 'gone') === 0 ? 'hidden' : undefined),
  },
};

export const THINGS: Record<string, ThingDef> = {
  bat_ears: { w: 14, h: 5, life: 2 },
  toadcap: { w: 9, h: 7, life: 1.6, fps: 8, goes: 'run' },
  grub_bits: { w: 20, h: 6, life: 2 },
  house: { w: 18, h: 11, life: 3, struck: 'kick', back: 3, own: true, bursts: true, sfx: 'crumble' },
  half_rocks: { w: 16, h: 6, life: 2 },
  wet_bat: { w: 9, h: 6, life: 1.6, fps: 9, goes: 'sail' },
  crystal_bits: { w: 14, h: 6, life: 2 },
  flat_shade: { w: 16, h: 6, life: 2, flat: true },
};
