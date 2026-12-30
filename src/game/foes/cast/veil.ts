// The Shattered Veil: what drifts about when nothing holds a place together.
import type { Actor } from '../../types';
import type { Game } from '../../game';
import { special } from '../answers';
import type { FoeCode } from '../cast';
import { fresh } from '../../harm';
import { D, fire, friends, PARTS, strikeIn, target } from '../parts';
import { ring, type Shape } from '../shapes';
import { begin, turn } from '../table';
import type { ThingDef } from '../things';
import { inPicture, midX, midY } from '../turns';

// ---- Fold Cranes: a ring that closes round the place where he stood
const WIDE = 48;
const SHUT = 10;
const ROUND = 1.15;
const closing = (a: Actor): number => (a.state === 'strike' ? WIDE - ((WIDE - SHUT) * Math.min(1, a.t / ROUND)) : WIDE);
const band = (a: Actor): Shape => { const r = closing(a); return ring(D(a, 'tx'), D(a, 'ty'), r - 7, r, D(a, 'gx'), D(a, 'gy'), 130); };
/** Fly to one's place on the ring: `n` of three, never in the gap. */
function onRing(a: Actor, g: Game, by: Actor, n: number, dt: number): void {
  const t = Math.atan2(D(by, 'gy'), D(by, 'gx')) + Math.PI * 0.55 + n * Math.PI * 0.45 + Math.sin(g.time * 5 + n) * 0.12;
  const r = closing(by) - 3;
  const dx = D(by, 'tx') + Math.cos(t) * r - midX(a);
  const dy = D(by, 'ty') + Math.sin(t) * r - midY(a);
  const d = Math.hypot(dx, dy);
  if (d < 0.5) return;
  const v = Math.min(d, 190 * dt);
  g.move(a, (dx / d) * v, (dy / d) * v, 'fly', a);
  turn(a, D(by, 'tx') - midX(a), 0);
}
const flight = (a: Actor, g: Game): Actor[] => friends(a, g, 90).filter((o) => o.props.kind === a.props.kind && o.frozen <= 0 && o.stun <= 0 && (o.state === 'idle' || o.state === 'notice' || (o.state === 'special' && o.d.by === a.id))).slice(0, 2);

const circle = (a: Actor, m: { r?: number }): Shape => ring(midX(a), midY(a), (m.r ?? 48) - 13, m.r ?? 48);

/** The place where its foot will come down: before it, a step toward him at most. */
function ahead(a: Actor, g: Game): void {
  if (D(a, 'tell') - a.t < 0.14 || a.d.lock === true) return;
  const to = target(a, g);
  const n = Math.min(26, to.dist);
  Object.assign(a.d, { tx: midX(a) + to.ux * n, ty: midY(a) + to.uy * n });
}
export const CAST: Record<string, FoeCode> = {
  veil_mote: {
    when: { round: (a, g) => flight(a, g).length === 2 },
    tell: {
      round(a, g, _m, dt) {
        if (a.t < 0.03) {
          const n = D(a, 'turned');
          a.d.turned = n + 1;
          const t = Math.atan2(-D(a, 'ay'), -D(a, 'ax')) + (n * Math.PI * 2) / 3;
          Object.assign(a.d, { gx: Math.cos(t), gy: Math.sin(t) });
        }
        // Its two friends come along.
        flight(a, g).forEach((o, i) => {
          if (o.state !== 'special') {
            special(o, 'round', 9);
            o.d.by = a.id;
            o.d.nth = i + 1;
          }
        });
        if (a.t > 0.5 * D(a, 'tell')) a.d.lock = true;
        onRing(a, g, a, 0, dt);
      },
    },
    states: {
      round(a, g, dt) {
        const by = g.actor(String(a.d.by));
        if (!by || by.dead || by.d.mv !== 'round' || (by.state !== 'windup' && by.state !== 'strike')) return true;
        onRing(a, g, by, D(a, 'nth'), dt);
        return false;
      },
    },
    shapes: { round: (a) => [band(a)] },
    now: { round: (a) => [band(a)] },
    moves: {
      round(a, g, m, dt) {
        if (a.d.st === 0) Object.assign(a.d, { st: 1, got: false, gotEcho: false });
        onRing(a, g, a, 0, dt);
        strikeIn(a, g, m, [band(a)], a.d);
        return a.t >= ROUND;
      },
    },
    pose(a, g) {
      if (a.state === 'special' && a.d.sp === 'dead') return Math.floor(a.t * 4) % 2 ? 'sheet2' : 'sheet';
      if (a.flash > 0 || a.stun > 0) return undefined;
      if (a.state === 'rest' && a.d.mv === 'dart') return a.t < 0.55 ? 'stuck' : 'rest';
      if (a.state !== 'idle' && a.state !== 'special') return undefined;
      return ['rest', 'up', 'rest', 'down'][Math.floor(g.time * 7 + a.homeX) % 4];
    },
  },

  veil_stalker: {
    shapes: { draw: (a, _g, m) => [circle(a, m)] },
    now: { draw: (a, _g, m) => [circle(a, m)] },
    moves: {
      draw(a, g, m) {
        if (a.d.st === 0) {
          Object.assign(a.d, { st: 1, got: false, gotEcho: false });
          g.sfx.push('swing');
        }
        strikeIn(a, g, m, [circle(a, m)], a.d);
        return a.t >= (m.time ?? 0.4);
      },
    },
    // On one leg it stands badly.
    answer(a, g, hit) {
      if (hit.spell || a.d.mv !== 'draw' || (a.state !== 'windup' && a.state !== 'strike')) return false;
      special(a, 'spread', 2, 'open');
      a.d.soft = g.time + 2;
      g.sfx.push('fall');
      return false;
    },
    spells: {
      telekinesis(a, g) {
        special(a, 'spread', 2, 'open');
        a.d.soft = g.time + 2;
        return true;
      },
    },
  },

  veil_wisp: {
    moves: {
      // Two breaths. The first leaves him the middle, the second takes it: he stands still, then he steps aside.
      pages(a, g, m) {
        const n = D(a, 'st');
        if (n < 2 && a.t >= n * (m.step ?? 0.5)) {
          a.d.st = n + 1;
          const to = n === 0 ? { x: D(a, 'ax'), y: D(a, 'ay') } : { x: target(a, g).ux, y: target(a, g).uy };
          for (const deg of n === 0 ? [-54, -19, 19, 54] : [-37, 0, 37]) {
            const t = Math.atan2(to.y, to.x) + (deg * Math.PI) / 180;
            fire(a, g, m, Math.cos(t), Math.sin(t));
          }
          g.sfx.push('enemy_shot');
        }
        return D(a, 'st') >= 2 && a.t >= (m.step ?? 0.5) + 0.15;
      },
    },
    pose(a, g) {
      if (a.state !== 'idle' || a.flash > 0 || a.stun > 0 || a.d.saw !== true) return undefined;
      if (D(a, 'soft') > g.time) return 'burn';
      return Math.floor(g.time * 4) % 2 ? 'walk' : 'rest';
    },
  },

  veil_shardling: {
    always(a, g) { a.d.burnt = D(a, 'burnT') > g.time; },
    pose(a, g) {
      if (a.state !== 'idle' || a.flash > 0 || a.stun > 0) return undefined;
      return a.d.burnt === true ? 'burnt' : Math.floor(g.time * 1.2 + a.homeX) % 2 ? 'sway' : 'rest';
    },
    spells: {
      flame(a, g) { a.d.burnT = g.time + 5; return false; },
      // It turns on its stalk and looks at the hills.
      gale(a) { special(a, 'turned', 3, 'turned'); return true; },
    },
  },

  veil_lurker: {
    moves: {
      rope(a, g, m, dt) {
        const s = ropeOf(a, m);
        if (a.d.st === 0) {
          a.d.st = 1;
          fresh(a.d);
          strikeIn(a, g, m, [s], a.d);
          a.d.left = Math.min(s.r, Math.max(0, target(a, g).dist - 15));
          g.sfx.push('swing');
          for (let i = 1; i < 7; i++) g.pop(s.x + (s.ax * s.r * i) / 7, s.y + (s.ay * s.r * i) / 7, '~spark', '#c08a48');
        }
        // Hand over hand after it.
        const n = Math.min(170 * dt, D(a, 'left'));
        const r = g.move(a, D(a, 'ax') * n, D(a, 'ay') * n, 'fly', a);
        a.d.left = D(a, 'left') - n;
        return (D(a, 'left') <= 0.1 || r.hitX || r.hitY) && a.t >= 0.2;
      },
    },
    shapes: { rope: (a, _g, m) => [ropeOf(a, m)] },
    // The rope itself, until he has hauled himself along it.
    now: { rope: (a) => [ropeOf(a, { r: Math.max(8, D(a, 'left') + 12), w: 3 })] },
  },

  veil_warden: {
    always(a, g) {
      if (a.d.saw === true && a.d.sandT === undefined) a.d.sandT = g.time + 7;
      a.d.dry = a.d.sandT !== undefined && (g.time > D(a, 'sandT') || (a.d.trod === true && g.time < D(a, 'at_sand')));
      if (a.d.mv === 'turn' && a.state === 'strike') a.d.sandT = g.time + 9;
      if (a.state === 'windup' && a.d.mv !== 'foot2') a.d.second = false;
      // (After its two feet it does something else: sand, or it turns over.)
      if (a.state === 'strike' && a.d.mv !== 'foot') a.d.trod = a.d.mv === 'foot2';
    },
    // Turning over, its one weak place stands open for once, from all sides.
    open: (a) => a.d.mv === 'turn' && (a.state === 'strike' || a.state === 'rest'),
    tell: { foot: ahead, foot2: ahead },
    moves: {
      // The one foot, and at once the other after him.
      foot(a, g, m, dt) {
        if (!PARTS.area!.run(a, g, m, dt)) return false;
        if (!inPicture(a, g)) return true;
        a.d.second = true;
        begin(a, g, 'foot2');
        return true;
      },
      foot2(a, g, m, dt) {
        a.d.second = false;
        return PARTS.area!.run(a, g, m, dt);
      },
    },
    // Before the glass it carries a plate of brass; it is always between them.
    pieces(a) {
      if (a.d.mv === 'turn' && (a.state === 'strike' || a.state === 'rest')) return [];
      const y = a.y + a.h - D(a, 'z');
      if (a.facing === 'up') return [{ q: 'plate', x: midX(a), y: y - 7, over: false }];
      if (a.facing === 'down') return [{ q: 'plate', x: midX(a), y: y + 1, over: true }];
      const s = a.facing === 'left' ? -1 : 1;
      return [{ q: 'plate_e', x: midX(a) + s * 17, y: y + 1, over: true, flip: s > 0 }];
    },
    pose(a, g) {
      if (a.state !== 'idle' || a.flash > 0 || a.stun > 0 || a.d.sandT === undefined || Math.floor(D(a, 'gone') / 7) % 2 === 1) return undefined;
      const left = D(a, 'sandT') - g.time;
      return left > 4 ? 'rest' : left > 0 ? 'half' : 'empty';
    },
  },

  veil_husk: {
    tell: {
      // The spot of light stays where he was, and has to be left.
      light(a) { if (a.t > 0.4) a.d.lock = true; },
    },
    // The floor shakes from its shell outwards. Close to the shell nothing happens.
    shapes: { stamp: (a, _g, m) => [ring(midX(a), midY(a), 22, m.far ?? 52)] },
  },
};
function ropeOf(a: Actor, m: { r?: number; w?: number }): Shape {
  return { k: 'lane', x: midX(a), y: midY(a), ax: D(a, 'ax'), ay: D(a, 'ay'), r: Math.max(8, Math.min(m.r ?? 56, D(a, 'len') + 8)), w: m.w ?? 10, r0: 0 };
}

export const THINGS: Record<string, ThingDef> = {
  slow_sand: { w: 36, h: 18, life: 2.4, flat: true, lie: { r: 17, slow: 0.4 }, fps: 5 },
  root: { w: 10, h: 8, life: 0.7, fps: 6 },
  light_spot: { w: 20, h: 10, life: 0.4, flat: true, fps: 9 },
  pages: { w: 18, h: 10, life: 1.6, fps: 6, goes: 'sail' },
};
