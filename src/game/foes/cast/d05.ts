// Buried Citadel: machines that nobody has switched off.
import { TERRAIN } from '../../../core/mapFormat';
import type { Game } from '../../game';
import type { Actor } from '../../types';
import { special } from '../answers';
import type { FoeCode } from '../cast';
import { fresh } from '../../harm';
import { aimX, aimY, D, friends, mover, PARTS, strikeIn, target } from '../parts';
import { clearLine, disc, lane, type Shape } from '../shapes';
import { swept } from '../spells';
import { begin, frameOf, turn, walkTo } from '../table';
import { lay, roll, type ThingDef } from '../things';
import { heroY, inPicture, midX, midY } from '../turns';

const free = (a: Actor): boolean => a.state === 'idle' || a.state === 'notice';
const flap = (a: Actor, g: Game, fps: number, ...p: string[]): string => p[Math.floor(g.time * fps + a.homeX * 0.13) % p.length]!;
const ice = (a: Actor, pose: string): void => { a.d.pose = pose; a.frame = frameOf(a.def!, pose, a.facing); };
const thingsOf = (g: Game, name: string): Actor[] => g.actors.filter((t) => t.type === 'foething' && t.props.thing === name && !t.remove);
/** The other one of a pair: the nearest that can still stand. */
const twin = (a: Actor, g: Game): Actor | undefined => friends(a, g, 170).filter((o) => o.frozen <= 0 && o.stun <= 0).sort((p, q) => Math.hypot(midX(p) - midX(a), midY(p) - midY(a)) - Math.hypot(midX(q) - midX(a), midY(q) - midY(a)))[0];

/** The way a spark will run: three pieces, across, back across, and to where he stands. */
function path(a: Actor, g: Game): Shape[] {
  const [ux, uy] = [D(a, 'ax'), D(a, 'ay')];
  const x0 = midX(a);
  const y0 = midY(a);
  const n = Math.max(48, Math.min(96, Math.hypot(D(a, 'tx') - x0, D(a, 'ty') - y0) + 12));
  const s = D(a, 'side') || 1;
  const at = [[0, 0], [n * 0.34, 15 * s], [n * 0.67, -15 * s], [n, 0]].map(([f, c]) => [x0 + ux * f! - uy * c!, y0 + uy * f! + ux * c!] as const);
  const out: Shape[] = [];
  for (let i = 0; i < 3; i++) {
    const [x, y] = at[i]!;
    const [u, v] = at[i + 1]!;
    // (Not through stone and not over a hole.)
    if (!clearLine(g, x, y, u, v) || [0.5, 1].some((k) => g.terrainAtPx(x + (u - x) * k, y + (v - y) * k) === TERRAIN.pit)) break;
    const d = Math.hypot(u - x, v - y);
    out.push(lane(x, y, (u - x) / d, (v - y) / d, d, 9));
  }
  return out;
}
/** Does its next dash follow at once? The key has three turns in it. */
const turns = (next: string): NonNullable<FoeCode['moves']>[string] => (a, g, m, dt) => {
  if (a.d.st !== 2 && !PARTS.dash!.run(a, g, m, dt)) return false;
  a.d.st = 2;
  if (a.t < 0.1) return false;
  // (Whoever was called by a guardian has one turn in its key, and nobody winds up outside the picture.)
  if (a.ent === null || !inPicture(a, g, 3)) return true;
  // (Its key is frozen fast: one turn is all there was in it.)
  if (D(a, 'stiffT') > g.time) return true;
  begin(a, g, next);
  a.d.wound = true;
  return false;
};

export const CAST: Record<string, FoeCode> = {
  d05_sand_mite: {
    when: {
      coil: (a, g) => a.ent !== null && twin(a, g) === undefined && thingsOf(g, 'twin_coil').length === 0,
      link(a, g) {
        const o = twin(a, g);
        if (!o || !free(o)) return false;
        const dx = midX(o) - midX(a);
        const dy = midY(o) - midY(a);
        const d = Math.hypot(dx, dy);
        if (d < 34 || d > 92 || !clearLine(g, midX(a), midY(a), midX(o), midY(o))) return false;
        // (Only where he is near the wire, not somewhere beyond it.)
        const k = ((aimX(a, g) - midX(a)) * dx + (aimY(a, g) - midY(a)) * dy) / (d * d);
        return k > 0 && k < 1 && Math.abs((aimX(a, g) - midX(a)) * dy - (aimY(a, g) - midY(a)) * dx) / d < 34;
      },
    },
    // (Its partner has just fallen: a spark at its own head is all that is left of the wire.)
    shapes: { link: (a, g, m) => { const l = PARTS.link!.shapes!(a, g, m); return l.length > 0 ? l : [disc(midX(a), midY(a), 7)]; } },
    // One to each side of him: then they need only hold on to each other.
    idle(a, g, dt) {
      const o = twin(a, g);
      if (!o || D(a, 'cool') < -4) return false;
      const x = aimX(a, g) - midX(o);
      const y = aimY(a, g) - midY(o);
      const d = Math.hypot(x, y) || 1;
      walkTo(a, g, dt, aimX(a, g) + (x / d) * 34, aimY(a, g) + (y / d) * 34, 38);
      const to = target(a, g);
      turn(a, to.ux, to.uy);
      return true;
    },
    tell: {
      link(a, g) {
        if (a.t > 0.02) return;
        const o = twin(a, g);
        if (!o) return;
        a.d.mate = o.id;
        special(o, 'joined', 9, 'wind');
        o.d.lead = a.id;
      },
    },
    moves: {
      // While it burns both walk across, towards him.
      link(a, g, m, dt) {
        const o = g.actor(String(a.d.mate ?? ''));
        if (o && !o.dead) {
          const dx = midX(o) - midX(a);
          const dy = midY(o) - midY(a);
          const d = Math.hypot(dx, dy) || 1;
          const s = (aimX(a, g) - midX(a)) * -dy + (aimY(a, g) - midY(a)) * dx < 0 ? -1 : 1;
          for (const b of [a, o]) g.move(b, (-dy / d) * s * 15 * dt, (dx / d) * s * 15 * dt, 'ground', b);
        }
        return PARTS.link!.run(a, g, m, dt) && a.t > 0.1;
      },
    },
    states: {
      joined(a, g) {
        const lead = g.actor(String(a.d.lead ?? ''));
        const on = lead && !lead.dead && lead.frozen <= 0 && lead.stun <= 0 && lead.d.mv === 'link';
        if (on && lead.state === 'windup') a.d.spPose = 'wind';
        else if (on && lead.state === 'strike') a.d.spPose = a.t % 0.2 < 0.1 ? 'attack' : 'attack2';
        else if (on && lead.state === 'rest') a.d.spPose = 'grounded';
        else return true;
        return false;
      },
    },
    spells: {
      // What goes into one comes out of the other.
      lightning(a, g) {
        const o = g.blow?.spell === 'lightning' ? twin(a, g) : undefined;
        if (!o || Math.hypot(midX(o) - midX(a), midY(o) - midY(a)) > 110 || o.inv > 0) return false;
        const n = Math.ceil(Math.hypot(midX(o) - midX(a), midY(o) - midY(a)) / 7);
        for (let i = 1; i < n; i++) g.pop(midX(a) + ((midX(o) - midX(a)) * i) / n, midY(a) - 8 + ((midY(o) - midY(a)) * i) / n + (i % 2 ? 3 : -3), 'spark', '#ffe066');
        g.sfx.push('crackle');
        g.damage(o, 8);
        o.stun = Math.max(o.stun, 1);
        return false;
      },
      gale(a, g) {
        const o = twin(a, g);
        const f = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[g.p.facing] as [number, number];
        for (const b of [a, o]) if (b) swept(b, f[0], f[1], 'grounded');
        return true;
      },
    },
    // Nobody left to hold: it looks round for the other.
    pose(a, g) {
      if (a.state !== 'idle' || a.d.saw !== true || a.ent === null || a.flash > 0 || a.stun > 0) return undefined;
      return friends(a, g, 400).length === 0 && a.t % 1.6 < 0.5 ? 'search' : undefined;
    },
  },

  d05_dune_skitter: {
    moves: { wound: turns('wound2'), wound2: turns('wound3') },
    tell: {
      wound(a) { a.d.wound = false; },
      wound2(a) { a.d.tell = 0.45; },
      wound3(a) { a.d.tell = 0.45; },
    },
    always(a, g, dt) {
      if (free(a)) a.d.wound = false;
      const stiff = D(a, 'stiffT') > g.time;
      a.d.swift = stiff ? 0.6 : 1;
      if (stiff && Math.floor(g.time * 4) !== Math.floor((g.time - dt) * 4)) g.pop(midX(a) + 2, a.y - 8, '~spark', '#bfe8ff');
    },
    soft: (a) => a.state === 'rest' && String(a.d.mv).startsWith('wound'),
    states: {
      // Wound up too far: round and round, and into a wall.
      mad(a, g, dt) {
        const t = a.t * 9;
        const r = g.move(a, Math.cos(t) * (80 + a.t * 90) * dt, Math.sin(t) * (80 + a.t * 90) * dt, mover(a), a);
        a.d.spPose = a.t % 0.16 < 0.08 ? 'rush' : 'rush2';
        a.d.side = Math.cos(t) < 0 ? -1 : 1;
        a.facing = Math.cos(t) < 0 ? 'left' : 'right';
        if (a.t < 1.5 && !(a.t > 0.5 && (r.hitX || r.hitY))) return false;
        a.stun = Math.max(a.stun, 2);
        a.d.soft = g.time + 2;
        g.sfx.push('slam');
        return true;
      },
    },
    spells: {
      lightning(a) { special(a, 'mad', 2, 'rush'); return false; },
      // Out of the ice it comes with a key that will not turn: slow, and one run at a time.
      frost(a, g) { a.d.stiffT = g.time + 10; return false; },
      flame(a) { a.d.stiffT = 0; return false; },
    },
    pose: (a) => (a.stun > 0 && a.state !== 'windup' ? 'down' : undefined),
  },

  d05_spark_wisp: {
    when: { zigzag: (a, g) => { Object.assign(a.d, { ax: target(a, g).ux, ay: target(a, g).uy, tx: aimX(a, g), ty: aimY(a, g) }); return path(a, g).length === 3; } },
    shapes: { zigzag: (a, g) => path(a, g) },
    now: { zigzag: (a, g, m) => { const l = path(a, g); const i = Math.floor(a.t / (m.time ?? 0.16)); return l.slice(Math.max(0, i - 1), i + 1); } },
    moves: {
      zigzag(a, g, m) {
        if (a.d.st === 0) {
          a.d.st = 1;
          fresh(a.d);
          g.sfx.push('crackle');
        }
        const l = path(a, g);
        const i = Math.floor(a.t / (m.time ?? 0.16));
        if (l[i]) {
          const s = l[i]!;
          const k = (a.t % (m.time ?? 0.16)) / (m.time ?? 0.16);
          g.pop(s.x + s.ax * s.r * k, s.y + s.ay * s.r * k, 'spark', '#ffe066');
        }
        strikeIn(a, g, m, l.slice(Math.max(0, i - 1), i + 1), a.d);
        return a.t >= 3 * (m.time ?? 0.16) + 0.12;
      },
      // Where it stood the floor goes on burning.
      jump(a, g, m, dt) {
        if (a.d.st === 0) lay(g, 'scorch', midX(a), a.y + a.h - 3);
        return PARTS.step!.run(a, g, m, dt);
      },
    },
    // Without its cap it is nobody. (Fetched, or kicked away: it finds it.)
    idle(a, g, dt) {
      if (a.d.naked !== true) return false;
      const t = thingsOf(g, 'spark_cap')[0];
      if (t) walkTo(a, g, dt, midX(t), midY(t), 46);
      if (t && t.t > 0.3 && Math.hypot(midX(t) - midX(a), midY(t) - midY(a)) < 9) t.remove = true;
      else if (t) return true;
      a.d.naked = false;
      a.d.form = '';
      a.d.no_cap = g.time + 4;
      g.sfx.push('stuck');
      return true;
    },
    answer(a, g, hit) {
      if (hit.spell || a.d.naked === true || g.time < D(a, 'no_cap') || a.frozen > 0 || (!free(a) && a.state !== 'rest')) return false;
      const d = Math.hypot(hit.kx, hit.ky) || 1;
      a.d.naked = true;
      a.d.form = 'bald';
      if (a.state === 'rest') { a.state = 'idle'; a.t = 0; }
      Object.assign(roll(g, 'spark_cap', midX(a), midY(a) - 4, (hit.kx / d) * 120, (hit.ky / d) * 120, 34).d, { dmg: 0 });
      g.sfx.push('clang');
      return false;
    },
    states: {
      // It has drunk his lightning, and there is too much of it.
      fed(a, g) {
        if (a.t < 0.6) return false;
        const to = target(a, g);
        const t = Math.atan2(to.uy, to.ux);
        for (const s of [-0.3, 0.3]) g.shoot({ x: midX(a) + to.ux * 6, y: midY(a) + to.uy * 6, vx: Math.cos(t + s) * 66, vy: Math.sin(t + s) * 66, dmg: 1, kind: 'bolt', reflect: true, life: 2 });
        g.sfx.push('enemy_shot');
        return true;
      },
    },
    spells: {
      lightning(a) { if (a.d.naked !== true) special(a, 'fed', 0.6, 'full'); return true; },
      frost(a) { ice(a, 'stick'); return false; },
    },
    pose(a, g) {
      if (a.d.naked === true) return a.flash > 0 ? 'hurt' : flap(a, g, 7, 'bald', 'bald2');
      if (a.state === 'idle' && a.d.saw === true && a.flash <= 0 && a.stun <= 0) return flap(a, g, 5, 'rest', 'zig1', 'zig2');
      return undefined;
    },
  },

  d05_shellback: {
    always(a, g) { a.d.sprung = D(a, 'bare') > g.time; },
    moves: {
      // It wants nails; but coins, hearts and a brick will do.
      magnet(a, g, m, dt) {
        for (const o of g.actors) {
          if ((o.type !== 'drop' && !(o.type === 'foething' && o.props.thing === 'brick')) || o.remove || o.off) continue;
          const dx = midX(a) - midX(o);
          const dy = midY(a) - midY(o);
          const d = Math.hypot(dx, dy);
          if (d < (m.r ?? 90) && d > 12) g.move(o, (dx / d) * 60 * dt, (dy / d) * 60 * dt, 'fly', o);
        }
        return PARTS.force!.run(a, g, m, dt);
      },
    },
    spells: {
      // He pulls and it pulls: it is lighter than it thinks.
      telekinesis(a) { a.stun = Math.max(a.stun, 0.9); return false; },
    },
    pose: (a) => (a.state === 'windup' && a.d.mv === 'run' && a.t < 0.12 ? 'walk' : undefined),
  },

  d05_relay_turret: {
    always(a, g) { a.d.dark = D(a, 'bare') > g.time; },
    pose(a) {
      if (a.state === 'windup' && a.d.mv === 'ring') return a.t < D(a, 'tell') * 0.4 ? 'mid' : 'lit';
      if (a.state === 'windup' && a.d.mv === 'orb') return a.t < 0.14 ? 'mid' : a.t % 0.2 < 0.1 ? 'up' : 'lit';
      // Up it looked across; after that it sinks behind its stone again.
      if (a.state === 'rest') return a.t < 0.4 ? 'up' : a.t < 0.8 ? 'mid' : 'rest';
      if (a.state === 'idle' && a.d.saw === true && a.flash <= 0) return a.t < 0.2 ? 'rest' : 'mid';
      return undefined;
    },
  },

  d05_citadel_golem: {
    when: {
      clap: (a, g) => beside(a, g),
      press: (a, g) => !beside(a, g) || D(a, 'cool') < -0.5,
      // (Twice from afar, then it comes nearer: across water it would be no fight.)
      brick: (a, g) => thingsOf(g, 'brick').length === 0 && D(a, 'bricks') < 2,
    },
    always(a, g) { if (target(a, g).dist < 44 || g.time > D(a, 'brickT') + 7) a.d.bricks = 0; },
    // While the block hangs up there, nothing holds the screw.
    soft: (a) => (a.state === 'windup' && a.d.mv === 'press') || (a.state === 'special' && a.d.sp === 'jam'),
    states: {
      jam(a, g) {
        if (a.t % 0.3 < 0.017) g.pop(midX(a), a.y - 14, 'spark', '#ffe066');
        return a.t >= D(a, 'spT');
      },
    },
    // Struck from in front the block comes down between them.
    answer(a, g, hit) {
      if (hit.spell || !free(a) || g.time < D(a, 'no_guard') || a.frozen > 0 || a.stun > 0 || beside(a, g) || heroY(g) < midY(a)) return false;
      a.d.no_guard = g.time + 3.2;
      special(a, 'shut', 0.7, 'shield');
      g.sfx.push('clang');
      g.play('fx:clank', midX(a), midY(a), 0.25);
      return true;
    },
    moves: {
      brick(a, g, m, dt) {
        const first = a.d.st === 0;
        if (first) Object.assign(a.d, { bricks: D(a, 'bricks') + 1, brickT: g.time });
        const over = PARTS.lob!.run(a, g, m, dt);
        // (From cold hands: ice on the brick, and nothing stops it but a wall.)
        const t = first && D(a, 'icyT') > g.time ? thingsOf(g, 'brick').pop() : undefined;
        if (t) Object.assign(t.d, { icy: true, left: 240 });
        return over;
      },
    },
    spells: {
      frost(a, g) { a.d.icyT = g.time + 10; return false; },
      lightning(a) { special(a, 'jam', 3.2, 'up2'); return false; },
      telekinesis(a) { special(a, 'jam', 2.4, 'up'); return true; },
    },
  },
};
/** Does he stand at one of its pillars, not before or behind it? */
function beside(a: Actor, g: Game): boolean {
  const to = target(a, g);
  return Math.abs(to.ux) > Math.abs(to.uy) * 1.1;
}

export const THINGS: Record<string, ThingDef> = {
  twin_coil: { w: 11, h: 8, life: 1, dmg: 1, struck: 'kick', back: 6, own: true, sfx: 'stuck', fps: 10 },
  insulators: { w: 18, h: 8, life: 1.8, fps: 5 },
  jackal_key: { w: 12, h: 10, life: 2.2, fps: 4 },
  spark_cap: { w: 10, h: 8, life: 20, struck: 'kick', back: 3, fps: 6, sfx: 'stuck' },
  scorch: { w: 18, h: 12, life: 1.1, flat: true, lie: { r: 9, dmg: 1 }, fps: 10 },
  // It runs into the floor, as lightning does.
  last_spark: { w: 14, h: 8, life: 0.9, flat: true, fps: 14, goes: 'run' },
  coil_wire: { w: 28, h: 10, life: 2.2, flat: true },
  warden_face: { w: 24, h: 10, life: 2 },
  // One piece of work. It stays where it stops, and he can send it back.
  brick: {
    w: 12, h: 10, life: 4, dmg: 1, struck: 'kick', back: 8, own: true, sfx: 'stuck',
    update(t) { t.frame = t.d.icy === true ? 1 : 0; },
    // Under ice it slides twice as far, and faster.
    hit(t, g, spell) {
      if (spell === 'frost') {
        t.d.icy = true;
        t.t = 0;
        g.sfx.push('freeze');
        return true;
      }
      if (spell === 'flame') t.d.icy = false;
      const b = g.blow;
      if (t.d.icy !== true || !b || (spell !== null && spell !== 'gale') || t.state === 'fly') return false;
      const d = Math.hypot(b.kx, b.ky) || 1;
      t.state = 'roll';
      t.t = 0;
      Object.assign(t.d, { vx: (b.kx / d) * 210, vy: (b.ky / d) * 210, left: 240, mine: true, back: false, home: false, z: 0, not: '' });
      g.sfx.push('hit');
      return true;
    },
  },
  last_brick: { w: 12, h: 10, life: 2.6 },
};
