// The south coast and the fields: slimes that climb on each other, beetles with
// a ball, crabs in buckets, and three that live in the hay.
import { FACE, type Game } from '../../game';
import type { Actor, MoveDef } from '../../types';
import { flee, fromFront, special } from '../answers';
import type { FoeCode } from '../cast';
import { D, friends, PARTS, say, strikeIn, target } from '../parts';
import { clearLine, disc, landing, lane, touching, type Shape } from '../shapes';
import { swept } from '../spells';
import { turn, walkTo } from '../table';
import { fetched, leave, roll, type ThingDef } from '../things';
import { heroX, heroY, midX, midY } from '../turns';

export const free = (a: Actor): boolean => a.state === 'idle' || a.state === 'notice';
export const lying = (g: Game, name: string, a: Actor, r: number): Actor | undefined =>
  g.actors.filter((t) => t.type === 'foething' && t.props.thing === name && !t.remove && t.state === 'lie' && Math.hypot(midX(t) - midX(a), midY(t) - midY(a)) < r)
    .sort((p, q) => Math.hypot(midX(p) - midX(a), midY(p) - midY(a)) - Math.hypot(midX(q) - midX(a), midY(q) - midY(a)))[0];
export const puffs = (a: Actor, g: Game, color: string, n = 6): void => { for (let i = 0; i < n; i++) g.pop(midX(a), midY(a), '~puff', color); };

// ------------------------------------------------------------------ slimes
/** What each has swallowed, by its cell. (`daisy` is what the plain pictures show.) */
const MEALS = ['', 'coin', 'snail'] as const;
export const above = (a: Actor, g: Game): Actor | undefined => g.actors.find((o) => o.d.on === a.id && !o.dead && !o.remove);
const height = (a: Actor, g: Game): number => { let n = 1; for (let b: Actor | undefined = a; b && b.d.on; n++) b = g.actor(String(b.d.on)); return n; };
const bottom = (a: Actor, g: Game): Actor => { let b = a; for (let i = 0; i < 4 && b.d.on; i++) b = g.actor(String(b.d.on)) ?? b; return b; };
const tall = (a: Actor, g: Game): number => { let n = 1; for (let b = above(a, g); b && n < 4; b = above(b, g)) n++; return n; };
/** Towards the next one, and up onto it. True: it is busy with that. */
function climb(a: Actor, g: Game, dt: number): boolean {
  if (a.d.on || above(a, g) || a.ent === null) return false;
  const o = friends(a, g, 72).find((b) => b.state === 'idle' && b.frozen <= 0 && b.stun <= 0 && b.ent !== null && !above(b, g) && height(b, g) + 1 <= 3 && (b.d.on ? true : a.id > b.id));
  if (!o) return false;
  if (Math.hypot(midX(o) - midX(a), midY(o) - midY(a)) > 15) {
    walkTo(a, g, dt, midX(o), midY(o), 22);
    return true;
  }
  special(a, 'up', 0.32, 'hop');
  Object.assign(a.d, { x0: a.x, y0: a.y, up: o.id });
  return true;
}

// ----------------------------------------------------------------- rollers
/** Two of a kind that have not seen him, `a` and the one it plays with: their middle and which side of it is its own. */
export function pair(a: Actor, g: Game, r: number): { o: Actor; s: number; cx: number; cy: number } | null {
  if (a.ent === null) return null;
  const o = friends(a, g, r).find((b) => b.props.kind === a.props.kind && b.state === 'idle' && b.d.saw !== true && b.ent !== null && b.frozen <= 0 && b.stun <= 0);
  // (Not through the ribs of a wreck.)
  if (!o || !clearLine(g, a.homeX + a.w / 2, a.homeY + a.h / 2, o.homeX + o.w / 2, o.homeY + o.h / 2)) return null;
  return { o, s: a.homeX < o.homeX || (a.homeX === o.homeX && a.id < o.id) ? -1 : 1, cx: (a.homeX + o.homeX) / 2 + a.w / 2, cy: (a.homeY + o.homeY) / 2 + a.h / 2 };
}
/** A beetle with a ball in front of it. `ball`: the thing it kicks, `off`: its last one, that rolls away without it. `shares`: two of them want the same. */
export function roller(ball: string, dust: string, off: string, shares = false): FoeCode {
  const have = (a: Actor): void => { Object.assign(a.d, { ball: true, alone: false, form: '', out: '' }); };
  const lose = (a: Actor): void => { Object.assign(a.d, { ball: false, alone: true, form: 'alone', lackT: 0 }); };
  const flip = (a: Actor, seconds: number): void => { special(a, 'flip', seconds, '=flip'); };
  /** The ball comes back over it. */
  const over = (a: Actor, g: Game): void => {
    lose(a);
    const f = FACE[a.facing];
    leave(g, ball, midX(a) - f.x * 13, midY(a) - f.y * 13).d.by = a.id;
    flip(a, 2);
    g.sfx.push('stuck');
    puffs(a, g, dust, 4);
  };
  return {
    init: have,
    always(a, g) {
      // One that comes home by itself is taken up again.
      if (!a.d.out) return;
      const t = g.actor(String(a.d.out));
      if (!t || t.remove || t.d.mine === true || t.state === 'lie') { a.d.out = ''; return; }
      if (t.d.home !== true || Math.hypot(midX(t) - midX(a), midY(t) - midY(a)) > 18) return;
      t.remove = true;
      have(a);
      g.sfx.push('stuck');
    },
    when: { kick: (a) => a.d.ball === true, ride: (a) => a.d.ball === true, nudge: (a) => a.d.ball !== true, snap: (a) => a.d.ball !== true },
    life(a, g, dt) {
      // Two, and one ball: that of the other is always the better one.
      const two = shares ? pair(a, g, 100) : null;
      a.d.tug = false;
      if (!two) return false;
      const x = two.cx + two.s * 12 + Math.sin(g.time * 1.7) * 5;
      const near = Math.hypot(x - midX(a), two.cy - midY(a)) < 12 && Math.hypot(midX(two.o) - midX(a), midY(two.o) - midY(a)) < 40;
      walkTo(a, g, dt, x, two.cy, near ? 14 : 20);
      if (!near) return true;
      turn(a, -two.s, 0);
      a.d.tug = true;
      if (two.s > 0 && a.d.ball === true) {
        lose(a);
        Object.assign(leave(g, ball, a.x + a.w / 2 + 18, a.y + a.h - 3, 60).d, { by: a.id });
        g.sfx.push('stuck');
      }
      if (g.time % 1.1 < 0.017) puffs(a, g, dust, 1);
      return true;
    },
    dies(a, g) {
      if (a.d.ball !== true || a.frozen > 0 || a.hp <= -99) return;
      const f = FACE[a.facing];
      Object.assign(roll(g, off, midX(a) + f.x * 13, midY(a) + f.y * 11, f.x * 55, f.y * 55, 50).d, { dmg: 0 });
    },
    idle(a, g, dt) {
      if (a.d.ball === true) return false;
      if (a.d.out) return false;
      const t = lying(g, ball, a, 130);
      a.d.lackT = D(a, 'lackT') + dt;
      if (t) {
        walkTo(a, g, dt, midX(t), midY(t), a.def!.speed * 1.3);
        if (Math.hypot(midX(t) - midX(a), midY(t) - midY(a)) > 13) return true;
        t.remove = true;
      } else if (D(a, 'lackT') < 3) return false;
      // Its own again, or a new one, quickly gathered.
      else puffs(a, g, dust, 5);
      have(a);
      g.sfx.push('stuck');
      return true;
    },
    moves: {
      kick(a, g, m, dt) {
        const first = a.d.st === 0;
        if (first) lose(a);
        const over = PARTS.lob!.run(a, g, m, dt);
        if (first && m.way === 'back') a.d.out = g.actors.find((t) => t.type === 'foething' && t.props.thing === ball && t.d.by === a.id && t.state === 'roll')?.id ?? '';
        return over;
      },
      // On top of it, arms going: after him for a second, then only straight on.
      ride(a, g, m, dt) {
        if (a.t < 1 && a.d.st !== 0) {
          const to = target(a, g);
          const k = 2.4 * dt;
          const [x, y] = [D(a, 'ax') + to.ux * k, D(a, 'ay') + to.uy * k];
          const d = Math.hypot(x, y) || 1;
          Object.assign(a.d, { ax: x / d, ay: y / d });
        }
        if (a.t % 0.16 < 0.017) g.pop(midX(a), a.y + a.h, '~puff', dust);
        if (!PARTS.dash!.run(a, g, m, dt)) return false;
        if (a.d.after === 'stunned') { over(a, g); a.d.st = 0; }
        return true;
      },
    },
    answer(a, g, hit) {
      // The ball stands between them. Struck, it rolls back over its owner.
      if (hit.spell || a.d.ball !== true || !(free(a) || a.state === 'windup') || !fromFront(a, g)) return false;
      over(a, g);
      return true;
    },
    spells: {
      flame(a, g) {
        if (a.d.ball !== true) return false;
        lose(a);
        for (let i = 0; i < 7; i++) g.pop(midX(a) + FACE[a.facing].x * 12, midY(a) + FACE[a.facing].y * 10, '~flame', i % 2 ? '#ffd68a' : '#f1783a');
        flee(a, 2, '');
        return false;
      },
      gale(a, g) {
        if (a.d.ball !== true) return false;
        over(a, g);
        return true;
      },
      telekinesis(a, g) {
        if (a.d.ball !== true) return false;
        lose(a);
        const f = FACE[g.p.facing];
        fetched(leave(g, ball, heroX(g) + f.x * 14, heroY(g) + f.y * 14));
        return false;
      },
      frost(a) {
        // (On the slippery ball nobody stays.)
        if (a.state === 'strike' && a.d.mv === 'ride') Object.assign(a.d, { left: 0 });
        return false;
      },
    },
    pose: (a) => (a.d.tug === true && a.state === 'idle' && a.d.saw !== true && a.flash <= 0 ? (Math.floor(a.t * 6) % 2 ? 'wind' : 'wind2') : a.state === 'strike' && a.d.mv === 'ride' ? (a.t % 0.24 < 0.12 ? '=ride' : '=ride2') : a.state === 'special' && a.d.sp === 'flip' ? (a.t % 0.4 < 0.2 ? '=flip' : '=flip2') : a.state === 'rest' && a.d.after === 'flip' ? (a.t % 0.4 < 0.2 ? '=flip' : '=flip2') : undefined),
    pieces(a) {
      if (a.d.ball !== true || (a.state === 'strike' && a.d.mv === 'ride')) return [];
      const f = FACE[a.facing];
      const big = a.w > 13 ? 1.25 : 1;
      const near = a.state === 'windup' ? 0.86 : 1;
      return [{ q: `ball${Math.floor(D(a, 'gone') / 4) % 3}`, x: midX(a) + (f.x !== 0 ? f.x * 10.5 * big * near : 0), y: a.y + a.h + (f.y > 0 ? 5 * big * near : f.y < 0 ? -8 * big * near : 0.2), over: f.y >= 0 }];
    },
  };
}

// -------------------------------------------------------------- sheaf crow
const TAKE = 5;
const drop = (a: Actor, g: Game): void => {
  if (D(a, 'coin') <= 0) return;
  g.spawn('drop', midX(a) - 4, midY(a) - 4, { item: `crowns:${D(a, 'coin')}` });
  a.d.coin = 0;
};
function undress(a: Actor, g: Game): void {
  if (a.d.naked === true) return;
  Object.assign(a.d, { naked: true, form: 'bare' });
  leave(g, 'straw', midX(a), a.y + a.h - 3, 3);
  puffs(a, g, '#e0bc5a');
}

export const CAST: Record<string, FoeCode> = {
  meadow_slime: {
    init(a) { a.d.form = MEALS[(Math.floor(a.homeX / 16) * 2 + Math.floor(a.homeY / 16)) % 3]!; },
    // (Up there no blow reaches it: strike the lowest.)
    always(a) { a.d.under = Boolean(a.d.on); },
    life: climb,
    idle(a, g, dt) { return target(a, g).dist > 38 && climb(a, g, dt); },
    when: { hop: (a, g) => !a.d.on && !above(a, g), topple: (a, g) => !a.d.on && above(a, g) !== undefined },
    states: {
      up(a, g) {
        const o = g.actor(String(a.d.up));
        if (!o || o.dead || (above(o, g) && above(o, g) !== a)) { a.d.z = 0; return true; }
        const k = Math.min(1, a.t / 0.32);
        a.x = D(a, 'x0') + (midX(o) - a.w / 2 - D(a, 'x0')) * k;
        a.y = D(a, 'y0') + (o.y + 0.5 - D(a, 'y0')) * k;
        a.d.z = D(o, 'z') * k + 10 * k + Math.sin(k * Math.PI) * 8;
        if (k < 1) return false;
        a.d.on = o.id;
        g.sfx.push('stuck');
        return true;
      },
      tumble(a, g) {
        const k = Math.min(1, a.t / D(a, 'spT'));
        a.x = D(a, 'x0') + (D(a, 'tx') - D(a, 'x0')) * k;
        a.y = D(a, 'y0') + (D(a, 'ty') - D(a, 'y0')) * k;
        a.d.z = D(a, 'z1') * (1 - k * k);
        a.d.air = k < 1;
        if (k < 1) return false;
        a.d.z = 0;
        a.stun = 1.6;
        g.sfx.push('stuck');
        return true;
      },
      // What it has swallowed comes up again, straight up.
      full(a, g) {
        if (a.t < D(a, 'spT')) return false;
        for (let i = 0; i < 5; i++) g.pop(midX(a), a.y - 4 - i * 4, '~spark', '#e8f6b8');
        g.sfx.push('dodge');
        return true;
      },
    },
    shapes: { topple: (a, g, m) => { const n = a.state === 'strike' ? D(a, 'many') : tall(a, g); return [lane(midX(a), midY(a), D(a, 'ax'), D(a, 'ay'), Math.min(n * (m.step ?? 13) + 4, D(a, 'len') + a.w), m.w ?? 14)]; } },
    now: { topple: (a, _g, m) => fallen(a, m) },
    moves: {
      topple(a, g, m) {
        if (a.d.st === 0) {
          Object.assign(a.d, { st: 1, got: false, gotEcho: false });
          let n = 0;
          for (let o = above(a, g); o;) {
            const next = above(o, g);
            n++;
            const to = landing(a, g, midX(a) + D(a, 'ax') * n * 13, midY(a) + D(a, 'ay') * n * 13, 'ground');
            const z = D(o, 'z');
            Object.assign(o.d, { on: '', under: false });
            special(o, 'tumble', 0.14 + n * 0.09, 'hop');
            Object.assign(o.d, { x0: o.x, y0: o.y, z1: z, tx: to.x - o.w / 2, ty: to.y - o.h / 2, air: true });
            o = next;
          }
          a.d.many = n;
          g.sfx.push('swing');
        }
        strikeIn(a, g, m, fallen(a, m), a.d);
        return a.t >= 0.24 + D(a, 'many') * 0.09;
      },
    },
    soft: (a) => a.state === 'special' && a.d.sp === 'full',
    pose(a, g) {
      if (a.flash > 0 || a.stun > 0) return undefined;
      const b = bottom(a, g);
      return b.state === 'windup' && b.d.mv === 'topple' ? 'lean' : undefined;
    },
    spells: {
      gale(a, g) {
        const f = FACE[g.p.facing];
        let i = 0;
        for (let o = above(a, g); o; i++) {
          const next = above(o, g);
          Object.assign(o.d, { on: '', under: false, z: 0 });
          swept(o, f.x * 0.5 + (i % 2 ? f.y : -f.y), f.y * 0.5 + (i % 2 ? -f.x : f.x), 'hop');
          o = next;
        }
        swept(a, f.x, f.y, 'hop');
        return true;
      },
    },
    dies(a, g) { leave(g, `meal_${String(a.d.form) || 'daisy'}`, midX(a), a.y + a.h - 3, 2); },
  },

  field_beetle: roller('hay_ball', '#e0bc5a', 'hay_off', true),

  bucket_crab: {
    // Two of them, and nobody there: claw against claw, sideways, and nobody ever wins.
    life(a, g, dt) {
      const two = pair(a, g, 100);
      a.d.duel = '';
      if (!two) return false;
      const k = (g.time * 0.7) % 1;
      const mine = (Math.floor(g.time * 0.7) % 2 === 0) === two.s < 0;
      const x = two.cx + two.s * (k > 0.45 && k < 0.65 && mine ? 7 : 12);
      walkTo(a, g, dt, x, two.cy, k > 0.45 && k < 0.65 ? 60 : 22);
      if (Math.hypot(midX(two.o) - midX(a), midY(two.o) - midY(a)) > 30) return true;
      turn(a, -two.s, 0);
      a.d.duel = mine ? (k < 0.45 ? 'wind' : k < 0.7 ? 'attack' : 'wind2') : k > 0.4 && k < 0.7 ? 'shut' : 'wind2';
      if (mine && k > 0.55 && a.d.clang !== Math.floor(g.time * 0.7)) {
        a.d.clang = Math.floor(g.time * 0.7);
        g.sfx.push('tink');
        g.pop(two.cx, two.cy - 5, '~spark', '#fff8e0');
      }
      return true;
    },
    idle(a, g, dt) {
      if (a.d.naked !== true) return false;
      const t = lying(g, 'bucket', a, 150);
      if (!t) return false;
      walkTo(a, g, dt, midX(t), midY(t), 46);
      if (Math.hypot(midX(t) - midX(a), midY(t) - midY(a)) < 9) {
        t.remove = true;
        Object.assign(a.d, { naked: false, form: '' });
        g.sfx.push('clang');
      }
      return true;
    },
    spells: {
      gale(a, g) {
        if (a.d.naked === true) return false;
        const f = FACE[g.p.facing];
        Object.assign(a.d, { naked: true, form: 'bare' });
        roll(g, 'bucket', midX(a) + f.x * 8, midY(a) + f.y * 8, f.x * 110, f.y * 110, 56);
        g.sfx.push('clang');
        return true;
      },
      telekinesis(a, g) {
        if (a.d.naked === true) return false;
        const f = FACE[g.p.facing];
        Object.assign(a.d, { naked: true, form: 'bare' });
        fetched(leave(g, 'bucket', heroX(g) + f.x * 14, heroY(g) + f.y * 14));
        return true;
      },
    },
    pose: (a) => (a.d.naked === true && (a.state === 'windup' || a.state === 'strike' || a.flash > 0) ? '=bare_hurt' : a.d.duel && a.d.saw !== true && a.state === 'idle' && a.flash <= 0 ? String(a.d.duel) : undefined),
    dies(a, g) { leave(g, 'crab_dig', midX(a) + 7, a.y + a.h - 2, 0.8); },
  },

  clockhead: {
    init(a) { a.d.form = ''; },
    when: { puff: (a) => a.d.bald !== true, sow: (a, g) => a.d.bald === true && a.d.shame !== true && g.time - D(a, 'baldT') > 4 },
    idle(a) {
      // Bald, and he has seen it: off, with a red face.
      if (a.d.shame !== true) return false;
      a.d.shame = false;
      flee(a, 3);
      return true;
    },
    moves: {
      puff(a, g, m, dt) {
        if (a.d.st === 0) {
          bald(a, g);
          for (let i = 0; i < 9; i++) {
            const t = (i - 4) * 0.16;
            const [x, y] = [D(a, 'ax') * Math.cos(t) - D(a, 'ay') * Math.sin(t), D(a, 'ay') * Math.cos(t) + D(a, 'ax') * Math.sin(t)];
            g.pop(midX(a) + x * (8 + (i % 3) * 9), midY(a) - 6 + y * (8 + (i % 3) * 9), '~puff', '#ffffff');
          }
          g.sfx.push('wind');
        }
        return PARTS.area!.run(a, g, m, dt);
      },
      sow(a, g, m, dt) {
        if (!PARTS.hold!.run(a, g, m, dt)) return false;
        Object.assign(a.d, { bald: false, form: '' });
        puffs(a, g, '#ffffff', 5);
        say(a, g, 'hit');
        return true;
      },
    },
    answer(a, _g, hit) {
      // A blow while its new head grows, and that was that.
      if (!hit.spell && a.d.mv === 'sow' && (a.state === 'windup' || a.state === 'strike')) {
        a.d.baldT = _g.time;
        flee(a, 2);
      }
      return false;
    },
    spells: {
      gale(a, g) { bald(a, g); return false; },
      flame(a, g) {
        if (a.d.bald !== true) for (let i = 0; i < 6; i++) g.pop(midX(a), a.y - 4 - i, '~flame', '#ffd68a');
        bald(a, g);
        return false;
      },
    },
    pose: (a) => (a.d.mv === 'sow' && (a.state === 'windup' || a.state === 'strike') ? (a.t % 0.5 < 0.25 ? '=sow' : '=sow2') : undefined),
  },

  runaway_turnip: {
    // One butt, and it wants to be elsewhere.
    idle(a) {
      if (a.d.mv !== 'butt' || a.d.went === true) return false;
      a.d.went = true;
      flee(a, 2.6);
      return true;
    },
    tell: { butt: (a) => { a.d.went = false; } },
  },

  sheaf_crow: {
    always(a, g) {
      // Wherever it runs through, a head of seeds goes up behind it.
      if (a.state !== 'strike' && !(a.state === 'special' && a.d.sp === 'flee')) return;
      for (const o of g.actors) if (o.type === 'enemy' && o.props.kind === 'clockhead' && !o.dead && !o.off && o.d.bald !== true && Math.hypot(midX(o) - midX(a), midY(o) - midY(a)) < 24) {
        bald(o, g);
        o.d.saw = true;
        g.sfx.push('wind');
      }
    },
    when: {
      snatch: (a, g) => D(a, 'coin') <= 0 && g.save.crowns >= TAKE && a.ent !== null,
      shoo: (a, g) => D(a, 'coin') <= 0 && (g.save.crowns < TAKE || a.ent === null),
    },
    moves: {
      // Past him, and his purse is lighter.
      snatch(a, g, m, dt) {
        const p = g.p;
        if (a.d.st !== 0 && a.d.took !== true && touching(a, g, 2) && p.inv <= 0 && p.grace <= 0 && p.dodgeT <= 0 && !p.dead) {
          a.d.took = true;
          const n = Math.min(TAKE, g.save.crowns);
          g.save.crowns -= n;
          Object.assign(a.d, { coin: n, stoleT: g.time });
          undress(a, g);
          for (let i = 0; i < 4; i++) g.pop(heroX(g), heroY(g) - 4, '~spark', '#ffd25a');
          g.sfx.push('coin');
          say(a, g, 'call');
        }
        if (a.d.st === 0) a.d.took = false;
        return PARTS.dash!.run(a, g, { ...m, dmg: 0, push: 0 }, dt);
      },
    },
    idle(a, g) {
      if (D(a, 'coin') <= 0) return false;
      // Round and round with it; in the end it digs it in, where he can see.
      if (g.time - D(a, 'stoleT') > 10) special(a, 'bury', 0.9);
      else {
        flee(a, 2);
        g.sfx.push('coin');
      }
      return true;
    },
    states: {
      bury(a, g) {
        if (a.t % 0.2 < 0.017) g.pop(midX(a), a.y + a.h, '~puff', '#a87e30');
        if (a.t < 0.9) return false;
        drop(a, g);
        return true;
      },
    },
    answer(a, g, hit) {
      if (hit.dmg <= 0 || a.d.mask === true) return false;
      if (a.d.naked === true) drop(a, g);
      else {
        undress(a, g);
        if (free(a)) flee(a, 1.4);
      }
      return false;
    },
    spells: {
      flame(a, g) { undress(a, g); return false; },
      gale(a, g) { undress(a, g); drop(a, g); a.stun = Math.max(a.stun, 1); return false; },
    },
    pose: (a) => (a.d.naked === true && a.flash > 0 ? '=bare_hurt' : undefined),
    dies(a, g) { drop(a, g); },
    // (What it took is never lost.)
    left(a, g) { g.save.crowns += D(a, 'coin'); a.d.coin = 0; },
  },
};
function fallen(a: Actor, m: MoveDef): Shape[] {
  const i = Math.min(D(a, 'many'), Math.floor((a.t - 0.05) / 0.09));
  return i < 1 ? [] : [disc(midX(a) + D(a, 'ax') * i * 13, midY(a) + D(a, 'ay') * i * 13, m.r ?? 8)];
}
function bald(a: Actor, g: Game): void {
  if (a.d.bald === true) return;
  Object.assign(a.d, { bald: true, form: 'bald', shame: true, baldT: g.time });
  puffs(a, g, '#ffffff', 5);
}

/** Nobody's any more: it rolls on for a moment and falls apart. */
export const OFF: ThingDef = { w: 11, h: 10, life: 0.9, update: (t) => { t.frame = t.state === 'roll' ? Math.floor(t.t * 8) % 3 : 3; } };
export const THINGS: Record<string, ThingDef> = {
  meal_daisy: { w: 5, h: 5, life: 2 },
  meal_coin: { w: 5, h: 5, life: 2 },
  meal_snail: { w: 5, h: 5, life: 2 },
  // Kicked back, it does to its owner what a blow on it does.
  hay_ball: { w: 11, h: 10, life: 9, struck: 'kick', back: 2, own: true, fps: 9, update: (t) => { if (t.state === 'lie') t.frame = 0; }, meets: (t, _g, foe) => { if (t.d.by === foe.id) special(foe, 'flip', 2, '=flip'); } },
  hay_off: OFF,
  bucket: { w: 11, h: 9, life: 12, struck: 'kick', back: 2, sfx: 'clang', update: (t) => { t.frame = t.state === 'roll' ? 1 : 0; } },
  crab_dig: { w: 8, h: 4, life: 0.8, update: (t) => { t.frame = Math.min(3, Math.floor(t.t * 5)); } },
  seed_stalk: { w: 7, h: 6, life: 2 },
  turnip_top: { w: 10, h: 5, life: 2 },
  straw: { w: 16, h: 6, life: 3 },
  crow_feather: { w: 7, h: 4, life: 1.4, fps: 4, goes: 'sail' },
};
