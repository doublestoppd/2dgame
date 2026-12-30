// Hollow Crypt: what lies here gets up, and what hangs here comes down.
import type { Game } from '../../game';
import type { Actor, MoveDef } from '../../types';
import { heLooks, special } from '../answers';
import type { FoeCode, Piece } from '../cast';
import { aimX, aimY, D, friends, strikeIn, target, thump } from '../parts';
import { clearLine, disc, landing, lane } from '../shapes';
import { walkTo } from '../table';
import { lay, roll, type ThingDef } from '../things';
import { heroX, heroY, midX, midY, shoveHero } from '../turns';

const free = (a: Actor): boolean => a.state === 'idle' || a.state === 'notice';
/** How far under the ceiling she hangs. */
const HIGH = 36;
const setHang = (a: Actor, on: boolean): void => { a.d.hang = a.d.air = on; a.d.z = on ? HIGH : 0; };
/** Blind or without a head: straight on, and off again from whatever is in the way. */
function stray(a: Actor, g: Game, dt: number, speed: number): void {
  if (a.t < 0.02 || a.d.dirx === undefined) {
    const t = g.rand() * Math.PI * 2;
    a.d.dirx = Math.cos(t);
    a.d.diry = Math.sin(t);
  }
  const r = g.move(a, D(a, 'dirx') * speed * dt, D(a, 'diry') * speed * dt, a.def!.flying ? 'fly' : 'ground', a);
  if (r.hitX) a.d.dirx = -D(a, 'dirx');
  if (r.hitY) a.d.diry = -D(a, 'diry');
  if (r.hitX || r.hitY) g.sfx.push('tink');
}
/** Where the two empty ones are: a third of the round before the real one, and a third behind it. */
function images(a: Actor): { x: number; y: number }[] {
  return [1, 2].map((i) => ({ x: D(a, 'cx') + Math.cos(D(a, 'round') + (i * Math.PI * 2) / 3) * D(a, 'wide'), y: D(a, 'cy') + Math.sin(D(a, 'round') + (i * Math.PI * 2) / 3) * D(a, 'wide') }));
}
function vanish(a: Actor, g: Game): void {
  if (a.d.many !== true) return;
  for (const p of images(a)) for (let i = 0; i < 4; i++) g.pop(p.x, p.y - 4 - i * 3, '~puff', '#d0d4dc');
  a.d.many = false;
  a.d.manyT = 0;
}

export const CAST: Record<string, FoeCode> = {
  d06_crypt_eye: {
    init(a) {
      // (Whoever is called in stands on the floor.)
      setHang(a, a.ent !== null);
      a.d.was = a.hp;
    },
    always(a, g) {
      if (a.d.hang === true) {
        a.d.air = true;
        a.d.z = HIGH + Math.sin(g.time * 2.4 + a.homeX) * 1.5;
      }
      if (a.hp < D(a, 'was')) a.d.hits = D(a, 'hits') + 1;
      a.d.was = a.hp;
      // Two blows, and she goes back up her thread. (Not every time.)
      if (D(a, 'hits') < 2 || (!free(a) && a.state !== 'rest') || a.hp <= 0 || a.ent === null || g.time < D(a, 'no_up')) return;
      a.d.hits = 0;
      a.d.no_up = g.time + 7;
      special(a, 'climb', 0.4, 'drop');
      g.sfx.push('dodge');
    },
    states: {
      climb(a, g) {
        a.d.air = true;
        a.d.z = HIGH * Math.min(1, a.t / 0.4);
        if (a.t < 0.4) return false;
        setHang(a, true);
        a.d.hangT = g.time;
        a.d.downAt = g.time + 1.6;
        return true;
      },
      // He stays away: then she comes down for nothing.
      sink(a) {
        a.d.air = true;
        a.d.z = HIGH * Math.max(0, 1 - a.t / 0.7);
        if (a.t < 0.7) return false;
        setHang(a, false);
        return true;
      },
      blind(a, g, dt) {
        stray(a, g, dt, 34);
        return a.t >= D(a, 'spT');
      },
    },
    when: { down: (a, g) => g.time > D(a, 'downAt') },
    idle(a, g, dt) {
      if (a.d.hang !== true) return false;
      a.d.hangT = D(a, 'hangT') || g.time;
      if (g.time - D(a, 'hangT') > 5 && D(a, 'cool') < 0) {
        a.d.hang = false;
        special(a, 'sink', 0.7, 'drop');
        a.d.air = true;
        a.d.z = HIGH;
        return true;
      }
      // (Over him, or over his echo.)
      walkTo(a, g, dt, aimX(a, g), aimY(a, g), 40);
      if (Math.floor(g.time * 5) !== Math.floor((g.time - dt) * 5)) g.pop(midX(a), midY(a) - 2, '~spark', '#ffe08a');
      return true;
    },
    tell: { down(a) { a.d.air = true; a.d.z = HIGH; } },
    moves: {
      down(a, g, m) {
        const air = m.air ?? 0.26;
        const k = Math.min(1, a.t / air);
        if (a.d.st === 0) {
          a.d.st = 1;
          a.d.x0 = midX(a);
          a.d.y0 = midY(a);
        }
        a.x = D(a, 'x0') + (D(a, 'tx') - D(a, 'x0')) * k - a.w / 2;
        a.y = D(a, 'y0') + (D(a, 'ty') - D(a, 'y0')) * k - a.h / 2;
        a.d.hang = false;
        a.d.air = k < 1;
        a.d.z = HIGH * (1 - k * k);
        if (k < 1) return false;
        a.d.hangT = 0;
        lands(a, g, m);
        return true;
      },
    },
    spells: {
      gale(a, g) {
        for (let i = 0; i < 3; i++) g.pop(midX(a) - 5 + i * 5, a.y - 12, '~smoke', '#6b5f66');
        special(a, 'blind', 4, 'dark');
        return true;
      },
      flame(a) { Object.assign(a.d, { haste: 0.5, hasteT: 6 }); return false; },
      frost(a, g) { a.d.soft = g.time + 4; return false; },
    },
    pose: (a) => (a.d.hang === true ? 'hidden' : undefined),
  },

  d06_grave_mite: {
    // Two of them take turns.
    when: { stab: (a, g) => !friends(a, g, 90).some((o) => o.props.kind === a.props.kind && (o.state === 'windup' || o.state === 'strike')) },
    // It strikes along a row only: beside him it is a danger, above or below him it is not.
    idle(a, g, dt) {
      if (D(a, 'cool') < -3) return false;
      let s = midX(a) < aimX(a, g) ? -1 : 1;
      // (One on each side of him.)
      const o = friends(a, g, 120).find((b) => b.props.kind === a.props.kind && b.d.met === true && (midX(b) < aimX(a, g) ? -1 : 1) === s);
      if (o && Math.abs(midX(o) - aimX(a, g)) < Math.abs(midX(a) - aimX(a, g))) s = -s;
      if ((midX(a) - aimX(a, g)) * s > 0 && Math.abs(midY(a) - aimY(a, g)) < 5 && Math.abs(midX(a) - aimX(a, g)) < 46) return false;
      walkTo(a, g, dt, aimX(a, g) + s * 38, aimY(a, g), 40);
      return true;
    },
    // Round the foot that is frozen to the floor, again and again.
    states: {
      ring(a, g, dt) {
        const t = a.t * 5 * (D(a, 'side') || 1);
        const [x, y] = [D(a, 'icx') + Math.cos(t) * 7 - midX(a), D(a, 'icy') + Math.sin(t) * 5 - midY(a)];
        g.move(a, x * Math.min(1, dt * 12), y * Math.min(1, dt * 12), 'ground', a);
        a.d.z = Math.abs(Math.sin(a.t * 8)) * 4;
        if (Math.floor(a.t * 5) !== Math.floor((a.t - dt) * 5)) g.pop(midX(a), a.y + a.h, '~spark', '#bfe8ff');
        return a.t >= D(a, 'spT');
      },
    },
    soft: (a) => a.state === 'special' && a.d.sp === 'ring',
    spells: {
      frost(a, g) {
        special(a, 'ring', 3.4, 'iced');
        Object.assign(a.d, { icx: midX(a), icy: midY(a) });
        g.sfx.push('freeze');
        return true;
      },
    },
    pose: (a) => (a.stun > 0.8 && a.frozen <= 0 ? 'hurt' : undefined),
  },

  d06_bone_warden: {
    past: ['flame', 'telekinesis', 'revelation'],
    when: { over: (a) => a.d.mv !== 'over' || D(a, 'cool') < -2 },
    // (Its lid sticks in the floor for a moment after every blow with it: then what comes from in front counts as well.)
    open: (a) => a.d.naked === true || (a.d.mv === 'over' && a.state === 'rest') || (a.d.mv === 'skull' && (a.state === 'strike' || a.state === 'rest')) || (a.state === 'special' && (a.d.sp === 'heap' || a.d.sp === 'headless')),
    states: {
      // Bones find each other. A skull they must be given: the nearest that lies about, whosever it was. None there, and that is that.
      heap(a, g) {
        a.d.spPose = a.t < 2 ? 'heap' : a.t % 0.3 < 0.15 ? 'heap2' : 'heap';
        if (a.t > 2 && a.t % 0.3 < 0.017) g.sfx.push('tink');
        const s = a.t > 2 ? g.actor(String(a.d.skull ?? '')) ?? nearSkull(a, g) : undefined;
        if (s && (s.remove || (a.t < 3 && s.state === 'roll'))) a.d.skull = '';
        else if (s) {
          s.d.lit = true;
          s.d.life = Math.max(D(s, 'life'), s.t + 1);
          if (a.t >= 3) {
            // It hops home.
            a.d.skull = s.id;
            s.state = 'lie';
            const k = Math.min(1, (a.t - 3) / 0.3);
            s.x += (midX(a) - midX(s)) * k;
            s.y += (midY(a) - midY(s)) * k;
            s.d.z = Math.sin(k * Math.PI) * 12;
          }
        }
        if (a.t >= 3.9 && !s) {
          for (let i = 0; i < 6; i++) g.pop(midX(a) - 6 + i * 2.5, midY(a), '~puff', '#8a8070');
          a.hp = 0;
          g.kill(a);
          return false;
        }
        if (!s || a.t < 3.3) return false;
        s.remove = true;
        a.d.skull = '';
        a.hp = Math.ceil(a.maxHp * 0.3);
        g.sfx.push('emerge');
        return true;
      },
      headless(a, g, dt) {
        stray(a, g, dt, 30);
        return a.t >= D(a, 'spT');
      },
    },
    /** Once it gets up again: unless he strikes what lies there, or somebody waits for the door. */
    dies(a, g) {
      if (a.d.again === true || a.ent === null || a.frozen > 0) return false;
      if (g.actors.some((o) => o.type === 'door' && o.room === a.room && o.props.lock === 'shutter')) return false;
      a.d.again = true;
      a.hp = 1;
      a.inv = 0.45;
      a.kx = a.ky = 0;
      a.stun = 0;
      special(a, 'heap', 3, 'heap');
      a.d.skull = '';
      // Its head rolls off to one side: a blow sends it out of reach of its bones.
      const side = D(a, 'side') || 1;
      Object.assign(roll(g, 'loose_skull', midX(a), a.y + a.h - 5, side * 70, 12, 19).d, { dmg: 0 });
      g.sfx.push('clang');
      for (let i = 0; i < 5; i++) g.pop(midX(a), midY(a), '~puff', '#e0d8c0');
      return true;
    },
    spells: {
      telekinesis(a) { special(a, 'headless', 2.6, 'headless'); return true; },
      // The lid was dry wood.
      flame(a, g) {
        if (a.d.naked !== true) {
          a.d.naked = true;
          a.d.form = 'bare';
          for (let i = 0; i < 7; i++) g.pop(a.x + g.rand() * a.w, a.y - g.rand() * 14, '~flame', i % 2 ? '#ffd68a' : '#f1783a');
        }
        return false;
      },
      // One sees the thread that would lift it, and it tears.
      revelation(a, g) {
        a.d.again = true;
        for (let i = 0; i < 8; i++) g.pop(midX(a), a.y + a.h - i * 4, '~spark', '#b5e48c');
        return false;
      },
    },
    pose: (a) => (a.state === 'special' && a.d.sp === 'heap' ? `=${String(a.d.spPose)}` : undefined),
  },

  d06_wraith: {
    // It shows itself only while it reaches for him. Its steps show always.
    always(a, g) {
      // (Fire throws its outline on the air for a second.)
      const fire = Number(g.p.cd.flame ?? 0);
      if (fire > D(a, 'fire') && heLooks(a, g) && target(a, g).dist < 60) a.d.litT = g.time + 1;
      a.d.fire = fire;
      a.d.seen = a.state === 'windup' || a.state === 'strike' || D(a, 'litT') > g.time;
      const n = Math.floor(D(a, 'gone') / 11);
      if (n !== D(a, 'print')) {
        a.d.print = n;
        g.pop(midX(a) + (n % 2 ? 2 : -3), a.y + a.h, '~puff', '#c8c0d8');
      }
    },
    when: { swap: (a, g) => partner(a, g) !== undefined || (friends(a, g, 170).length === 0 && across(a, g) !== null) },
    tell: {
      swap(a, g) {
        if (a.t > 0.02) return;
        const o = partner(a, g);
        a.d.mate = o?.id ?? '';
        if (!o) {
          // Nobody to change with: it takes the glass he stands before, and comes out behind him.
          const p = across(a, g) ?? { x: midX(a), y: midY(a) };
          Object.assign(a.d, { ox: p.x, oy: p.y });
          return;
        }
        special(o, 'bowing', 1.1, 'bow');
      },
    },
    shapes: {
      swap(a, g) {
        const o = g.actor(String(a.d.mate ?? ''));
        if (a.d.mate === '') return [disc(D(a, 'ox'), D(a, 'oy'), 9)];
        if (!o || o.dead) return [];
        const d = Math.hypot(midX(o) - midX(a), midY(o) - midY(a)) || 1;
        return [lane(midX(a), midY(a), (midX(o) - midX(a)) / d, (midY(o) - midY(a)) / d, d, 3)];
      },
    },
    moves: {
      swap(a, g, m) {
        const o = g.actor(String(a.d.mate ?? ''));
        if (a.d.st === 0) {
          a.d.st = 1;
          if (o && !o.dead && o.frozen <= 0) {
            [a.x, a.y, o.x, o.y] = [o.x, o.y, a.x, a.y];
            for (const b of [a, o]) for (let i = 0; i < 4; i++) g.pop(midX(b), midY(b) - i * 4, '~spark', '#e8f0ff');
            g.sfx.push('ping');
          } else if (a.d.mate === '') {
            const gone = lay(g, 'hand_mirror', midX(a), midY(a), 1.4);
            if (gone) gone.d.z = 6;
            for (let i = 0; i < 5; i++) g.pop(midX(a), midY(a) - i * 3, '~spark', '#e8f0ff');
            [a.x, a.y] = [D(a, 'ox') - a.w / 2, D(a, 'oy') - a.h / 2];
            for (let i = 0; i < 5; i++) g.pop(midX(a), midY(a) - i * 3, '~spark', '#e8f0ff');
            g.sfx.push('ping');
          }
        }
        return a.t >= (m.time ?? 0.2);
      },
    },
    spells: { revelation(a) { a.stun = Math.max(a.stun, 0.7); return false; } },
    pose: (a) => (a.state === 'idle' && a.flash <= 0 && a.stun <= 0 && a.t % 0.8 < 0.4 ? 'drift' : undefined),
  },

  d06_mist_veil: {
    always(a, g, dt) {
      const bare = D(a, 'bare') > g.time;
      if (bare) vanish(a, g);
      // Only the real one hangs over a shadow.
      a.d.z = bare ? 0 : 5 + Math.sin(g.time * 3 + a.homeX) * 1.5;
      if (a.d.many !== true) return;
      if (g.time > D(a, 'manyT')) return vanish(a, g);
      const k = Math.min(1, dt * 1.6);
      a.d.cx = D(a, 'cx') + (aimX(a, g) - D(a, 'cx')) * k;
      a.d.cy = D(a, 'cy') + (aimY(a, g) - D(a, 'cy')) * k;
      a.d.wide = Math.min(44, D(a, 'wide') + 70 * dt);
      if (a.state === 'idle') a.d.round = D(a, 'round') + dt * 0.95 * (D(a, 'way') || 1);
      if (Math.floor(g.time * 4) !== Math.floor((g.time - dt) * 4)) g.pop(midX(a), a.y + a.h, '~puff', '#b8b4c8');
    },
    moves: {
      three(a, g) {
        if (a.d.st === 0) {
          a.d.st = 1;
          const t = g.rand() * Math.PI * 2;
          Object.assign(a.d, { many: true, manyT: g.time + 9, cx: midX(a) - Math.cos(t), cy: midY(a) - Math.sin(t), round: t, wide: 1, way: g.rand() < 0.5 ? -1 : 1 });
          g.sfx.push('wind');
        }
        return a.t >= 0.3;
      },
    },
    idle(a, g, dt) {
      if (a.d.many !== true) return false;
      walkTo(a, g, dt, D(a, 'cx') + Math.cos(D(a, 'round')) * D(a, 'wide'), D(a, 'cy') + Math.sin(D(a, 'round')) * D(a, 'wide'), 62);
      return true;
    },
    spells: { gale(a, g) { vanish(a, g); return false; }, revelation(a, g) { vanish(a, g); return false; } },
    pose(a, g) {
      if (D(a, 'bare') > g.time) return a.flash > 0 ? 'hurt' : g.time % 0.5 < 0.25 ? '=rest' : '=walk';
      return a.state === 'idle' && a.d.many === true && a.flash <= 0 ? (g.time % 0.6 < 0.3 ? 'walk' : 'rest') : undefined;
    },
    pieces(a, g): Piece[] {
      if (a.d.many !== true) return [];
      return images(a).map((p, i) => ({ q: a.state === 'windup' && a.d.mv === 'orb' ? 'open' : (g.time + i * 0.2) % 0.6 < 0.3 ? 'walk' : 'rest', x: p.x, y: p.y + a.h / 2 - 5 }));
    },
  },
};
/** How far a heap of bones can feel for a skull. */
const FEEL = 34;
const nearSkull = (a: Actor, g: Game): Actor | undefined => {
  const far = (t: Actor): number => Math.hypot(midX(t) - midX(a), midY(t) - midY(a));
  return g.actors.filter((t) => t.type === 'foething' && t.props.thing === 'loose_skull' && !t.remove && far(t) < FEEL && clearLine(g, midX(a), midY(a), midX(t), midY(t))).sort((p, q) => far(p) - far(q))[0];
};
/** The place on his other side, as far from him as it is on this one. */
function across(a: Actor, g: Game): { x: number; y: number } | null {
  const [x, y] = [aimX(a, g), aimY(a, g)];
  const d = Math.hypot(x - midX(a), y - midY(a)) || 1;
  const n = Math.max(26, Math.min(44, d));
  const p = landing(a, g, x + ((x - midX(a)) / d) * n, y + ((y - midY(a)) / d) * n, 'fly');
  return Math.hypot(p.x - x, p.y - y) < 18 || (p.x - x) * (x - midX(a)) + (p.y - y) * (y - midY(a)) <= 0 ? null : p;
}
const partner = (a: Actor, g: Game): Actor | undefined => friends(a, g, 130).find((o) => free(o) && o.stun <= 0 && Math.hypot(midX(o) - midX(a), midY(o) - midY(a)) > 30);
/** All her legs at once, and the wax that comes with them. */
function lands(a: Actor, g: Game, m: MoveDef): void {
  thump(a, g, midX(a), a.y + a.h, 1.5);
  strikeIn(a, g, m, [disc(midX(a), midY(a), m.r ?? 16)]);
  if (m.thing) lay(g, m.thing, midX(a), a.y + a.h - 2);
  // (There is no room for two on that spot.)
  const x = heroX(g) - midX(a);
  const y = heroY(g) - midY(a);
  const d = Math.hypot(x, y);
  if (d < 16) shoveHero(g, d > 1 ? x / d : 0, d > 1 ? y / d : 1, 18 - d);
}

export const THINGS: Record<string, ThingDef> = {
  candle_end: { w: 10, h: 8, life: 2.4, fps: 6 },
  wax_spot: { w: 16, h: 10, life: 2.2, flat: true, lie: { r: 9, slow: 0.5 } },
  stork_heap: { w: 18, h: 10, life: 2.4 },
  clod: { w: 8, h: 8, life: 1, dmg: 1, fps: 10, sfx: 'stuck' },
  // What rolled off a Bone Warden. A heap within reach of it gets up again.
  loose_skull: { w: 10, h: 9, life: 9, struck: 'kick', back: 3, sfx: 'stuck', update(t) { t.frame = t.d.lit === true && t.t % 0.3 < 0.2 ? 1 : 0; t.d.lit = false; } },
  warden_skull: { w: 10, h: 10, life: 1.2, dmg: 1, fps: 8, sfx: 'stuck' },
  coffin_lid: { w: 26, h: 10, life: 2.4, flat: true },
  hand_mirror: { w: 12, h: 8, life: 2.2, fps: 3 },
  folded_linen: { w: 18, h: 9, life: 2.2 },
};
