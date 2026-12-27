// Veilkeeper - guardian of the Fractured Temple gateway (D08), a ring that
// hovers with an eye in it. One law: whoever it looks at cannot hurt it. Its
// look is a pale cone on the floor, and it goes for the echo if there is one.
// While it looks at the hero it follows him without a slip, so without Echo
// nothing he has ever reaches its back.
//
//   stage 1  it drifts up to the one it looks at and closes a ring of light
//            there. Struck in the back it reels: the opening. Then it knows
//            him and looks at him for a while, and the echo stands at its back.
//   stage 2  its look becomes a stare: a thin line, then a light that breaks the
//            echo at once and burns him. He must be behind it before the light.
//   stage 3  two eyes, one on him and one on the echo. It hangs between the
//            two; only his blow and the echo's in the same strike reach it.
//
// One opening is worth `CAP`, two of them a stage. Between openings its lid is
// down: it draws off and throws a ring of eight shots. Every attack is
// announced for at least 0.6 s.

import { TERRAIN } from '../../core/mapFormat';
import { go, inView, registerBoss, ringShots } from '../bossapi';
import { aimHero, angerAt, breakEcho, echoAt, mark } from '../echo';
import { struck } from '../fx/events';
import type { Game } from '../game';
import { inCircle } from '../harm';
import { defineSprite } from '../sprites';
import type { Actor, Draw, Hit } from '../types';

const ID = 'd08_veilkeeper';
const SPR = `boss:${ID}`;
const SIZE = 24;
export const KEEPER = {
  /** Most damage of one opening. */
  cap: 10,
  /** It stops this far in front of the one it looks at (middle to middle). */
  near: 22,
  speed: [26, 30, 40],
  /** Seconds its look takes from one to the other. */
  turn: 0.4,
  /** Whoever stands this far off its look (radians) is behind it. */
  behind: (70 / 180) * Math.PI,
  /** The ring it closes: warning, size, damage. */
  ring: 0.8, ringR: 24, ringDmg: 2,
  shots: 0.8, fan: 0.6,
  /** The stare: the thin line, how long before its end it stops following, and the light. */
  line: 0.8, fixed: 0.3, light: 0.6,
  /** Stage 3: how long it hangs between the two before it closes the ring on both. */
  hold: 1.1,
  open: 1.6, flinch: 2, both: 3.4,
} as const;
/** How far its look is seen on the floor, and half its width (radians). */
const CONE = 58;
const HALF = (32 / 180) * Math.PI;

defineSprite(
  SPR,
  { k: '#1f1a24', p: '#74538e', d: '#443052', c: '#65b7bc', w: '#e8e4d8' },
  // 0: its eye open (the iris is painted where it looks)
  [
    '.........kkkkkk.........',
    '.......kkppppppkk.......',
    '......kppddddddppk......',
    '..k..kpdd......ddpk..k..',
    '.kck.kpd..kkkk..dpk.kck.',
    '.kck.kp..kwwwwk..pk.kck.',
    '..k.kpd.kwwwwwwk.dpk.k..',
    '....kpd.kwwwwwwk.dpk....',
    '....kpd.kwwwwwwk.dpk....',
    '..k.kpd.kwwwwwwk.dpk.k..',
    '.kck.kp..kwwwwk..pk.kck.',
    '.kck.kpd..kkkk..dpk.kck.',
    '..k..kpdd......ddpk..k..',
    '......kppddddddppk......',
    '.......kkppppppkk.......',
    '........kpkkkkpk........',
    '.......kpdk..kdpk.......',
    '......kpdk....kdpk......',
    '.....kpdk..cc..kdpk.....',
    '.....kpk..c..c..kpk.....',
    '......k....cc....k......',
    '...........cc...........',
    '..........c..c..........',
    '...........cc...........',
  ],
  // 1: the lid down: nothing gets in
  [
    '.........kkkkkk.........',
    '.......kkppppppkk.......',
    '......kppddddddppk......',
    '..k..kpdd......ddpk..k..',
    '.kck.kpd..kkkk..dpk.kck.',
    '.kck.kp..kppppk..pk.kck.',
    '..k.kpd.kppppppk.dpk.k..',
    '....kpd.kppppppk.dpk....',
    '....kpd.kkkkkkkk.dpk....',
    '..k.kpd.kddddddk.dpk.k..',
    '.kck.kp..kddddk..pk.kck.',
    '.kck.kpd..kkkk..dpk.kck.',
    '..k..kpdd......ddpk..k..',
    '......kppddddddppk......',
    '.......kkppppppkk.......',
    '........kpkkkkpk........',
    '.......kpdk..kdpk.......',
    '......kpdk....kdpk......',
    '.....kpdk..cc..kdpk.....',
    '.....kpk..c..c..kpk.....',
    '......k....cc....k......',
    '...........cc...........',
    '..........c..c..........',
    '...........cc...........',
  ],
  // 2: struck from behind, reeling
  [
    '........................',
    '........................',
    '.........kkkkkk.........',
    '.......kkppppppkk.......',
    '......kppddddddppk......',
    '..k..kpdd......ddpk..k..',
    '.kck.kpd..kkkk..dpk.kck.',
    '.kck.kp..kddddk..pk.kck.',
    '..k.kpd.kkkkkkkk.dpk.k..',
    '....kpd.kwwwwwwk.dpk....',
    '....kpd.kwwwwwwk.dpk....',
    '..k.kpd.kwwwwwwk.dpk.k..',
    '.kck.kp..kwwwwk..pk.kck.',
    '.kck.kpd..kkkk..dpk.kck.',
    '..k..kpdd......ddpk..k..',
    '......kppddddddppk......',
    '.......kkppppppkk.......',
    '........kpkkkkpk........',
    '.......kpdk..kdpk.......',
    '......kpdk....kdpk......',
    '.....kpdk..cc..kdpk.....',
    '.....kpk..c..c..kpk.....',
    '......k....cc....k......',
    '...........cc...........',
  ],
  // 3: two of them
  [
    '.........kkkkkk.........',
    '.......kkppppppkk.......',
    '......kppddddddppk......',
    '..k..kpdd......ddpk..k..',
    '.kck.kp.kkk..kkk.pk.kck.',
    '.kck.kpkwwwkkwwwkpk.kck.',
    '..k.kpdkwwwkkwwwkdpk.k..',
    '....kpdkwwwkkwwwkdpk....',
    '....kpdkwwwkkwwwkdpk....',
    '..k.kpdkwwwkkwwwkdpk.k..',
    '.kck.kpkwwwkkwwwkpk.kck.',
    '.kck.kp.kkk..kkk.pk.kck.',
    '..k..kpdd......ddpk..k..',
    '......kppddddddppk......',
    '.......kkppppppkk.......',
    '........kpkkkkpk........',
    '.......kpdk..kdpk.......',
    '......kpdk....kdpk......',
    '.....kpdk..cc..kdpk.....',
    '.....kpk..c..c..kpk.....',
    '......k....cc....k......',
    '...........cc...........',
    '..........c..c..........',
    '...........cc...........',
  ],
);

const num = (a: Actor, k: string): number => Number(a.d[k] ?? 0);
export const keeperStage = (a: Actor): number => (a.hp > (a.maxHp * 2) / 3 ? 1 : a.hp > a.maxHp / 3 ? 2 : 3);
const mid = (a: Actor): Spot => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 });
type Spot = { x: number; y: number };
const heroAt = (a: Actor, g: Game): Spot => {
  const to = aimHero(a, g);
  const c = mid(a);
  return { x: c.x + to.x * to.dist, y: c.y + to.y * to.dist };
};
/** The echo, if it stands in this room. */
const echoHere = (a: Actor, g: Game): Spot | null => (g.echo && g.echo.room === a.room ? echoAt(g) : null);
const angleTo = (a: Actor, p: Spot): number => Math.atan2(p.y - a.y - a.h / 2, p.x - a.x - a.w / 2);
const apart = (p: number, q: number): number => Math.abs(Math.atan2(Math.sin(p - q), Math.cos(p - q)));

/** Is its lid down? Then nothing gets in from any side. */
export const lidDown = (a: Actor): boolean => a.state === 'sleep' || a.state === 'shut' || a.state === 'gather';
/** Where its looks go (angles): none, one, or two. */
export function looks(a: Actor, g: Game): number[] {
  if (lidDown(a) || a.state === 'open') return [];
  if (keeperStage(a) < 3) return [num(a, 'look')];
  const e = echoHere(a, g);
  return [angleTo(a, heroAt(a, g)), e ? angleTo(a, e) : angleTo(a, heroAt(a, g))];
}

function bounds(a: Actor, g: Game): { x: number; y: number; w: number; h: number } {
  const r = g.rooms.find((o) => o.id === a.room);
  return r ? { x: r.x + 18, y: r.y + 18, w: r.w - 36, h: r.h - 36 } : { x: a.homeX - 64, y: a.homeY - 64, w: 148, h: 148 };
}

/** Its look goes after the one it watches: over to another in `turn` seconds, and from then on it never leaves him. */
function watchHim(a: Actor, g: Game, dt: number): void {
  const m = mark(a, g);
  const who = m.echo ? 1 : 0;
  if (a.d.who !== who) {
    a.d.who = who;
    a.d.from = num(a, 'look');
    a.d.over = KEEPER.turn;
  }
  const want = angleTo(a, m);
  a.d.over = Math.max(0, num(a, 'over') - dt);
  const k = 1 - num(a, 'over') / KEEPER.turn;
  const from = num(a, 'from');
  a.d.look = k >= 1 ? want : from + Math.atan2(Math.sin(want - from), Math.cos(want - from)) * k * k * (3 - 2 * k);
}

/** Toward a point; true when it is there. */
function drift(a: Actor, g: Game, x: number, y: number, speed: number, dt: number): boolean {
  const c = mid(a);
  const d = Math.hypot(x - c.x, y - c.y);
  if (d < 1) return true;
  const s = Math.min(d, speed * dt);
  g.move(a, ((x - c.x) / d) * s, ((y - c.y) / d) * s, 'fly', a);
  return false;
}

/** Where it hangs in stage 3: on the line from the echo to him. */
function between(a: Actor, g: Game, e: Spot): Spot {
  const h = heroAt(a, g);
  const d = Math.hypot(h.x - e.x, h.y - e.y) || 1;
  const b = bounds(a, g);
  return {
    x: Math.max(b.x + a.w / 2, Math.min(b.x + b.w - a.w / 2, e.x + ((h.x - e.x) / d) * KEEPER.near)),
    y: Math.max(b.y + a.h / 2, Math.min(b.y + b.h - a.h / 2, e.y + ((h.y - e.y) / d) * KEEPER.near)),
  };
}

/** The ring is about to close here (and, in stage 3, round the other one too). */
function markRings(a: Actor, p: Spot, q: Spot | null): void {
  a.d.cx = p.x;
  a.d.cy = p.y;
  a.d.two = q !== null;
  a.d.ex = q?.x ?? 0;
  a.d.ey = q?.y ?? 0;
}
const rings = (a: Actor): Spot[] => [{ x: num(a, 'cx'), y: num(a, 'cy') }, ...(a.d.two === true ? [{ x: num(a, 'ex'), y: num(a, 'ey') }] : [])];

function closeRings(a: Actor, g: Game): void {
  for (const r of rings(a)) {
    g.harm(KEEPER.ringDmg, r, inCircle(r.x, r.y, KEEPER.ringR + 3));
    for (let i = 0; i < 8; i++) g.pop(r.x, r.y, 'spark', '#e8dcf8');
  }
  g.sfx.push('slam');
  g.shake = Math.max(g.shake, 0.15);
  a.d.n = num(a, 'n') + 1;
  // Twice it has closed its ring on nothing but light: it comes after him for a while.
  a.d.fooled = a.d.who === 1 && a.d.two !== true ? num(a, 'fooled') + 1 : 0;
  if (num(a, 'fooled') >= 2) {
    a.d.fooled = 0;
    angerAt(a, g);
  }
  go(a, 'rest');
}

function fan(a: Actor, g: Game): void {
  const c = mid(a);
  const base = num(a, 'look');
  for (let i = -2; i <= 2; i++) g.shoot({ x: c.x, y: c.y, vx: Math.cos(base + i * 0.3) * 62, vy: Math.sin(base + i * 0.3) * 62, dmg: 1, kind: 'orb', life: 2.6 });
  g.sfx.push('enemy_shot');
}

/** Is this spot in its light? */
function inLight(a: Actor, p: Spot, wide: number): boolean {
  const c = mid(a);
  const f = { x: Math.cos(num(a, 'look')), y: Math.sin(num(a, 'look')) };
  const along = (p.x - c.x) * f.x + (p.y - c.y) * f.y;
  return along > 0 && Math.abs((p.x - c.x) * f.y - (p.y - c.y) * f.x) < wide;
}
/** How far its stare reaches: to the wall. */
export function stareLength(a: Actor, g: Game): number {
  const c = mid(a);
  for (let l = 14; l < 240; l += 4) if (g.terrainAtPx(c.x + Math.cos(num(a, 'look')) * l, c.y + Math.sin(num(a, 'look')) * l) === TERRAIN.solid) return l;
  return 240;
}

/** Struck where it did not look: it reels, and everything reaches it for a while. */
function reel(a: Actor, g: Game, seconds: number): void {
  a.d.for = seconds;
  a.d.took = 0;
  go(a, 'open');
  g.shake = Math.max(g.shake, 0.2);
  g.sfx.push('emerge');
}

/** The lid falls; it draws off to where neither of the two is. */
function shut(a: Actor, g: Game): void {
  const b = bounds(a, g);
  const h = heroAt(a, g);
  const e = echoHere(a, g);
  let best = -1;
  // Beside him or above him, never far below: its shots must be seen coming.
  for (const [u, v] of [[0, -1], [1, -0.4], [-1, -0.4], [0.8, -0.9], [-0.8, -0.9], [1, 0.3], [-1, 0.3], [0, 0.8]] as const) {
    const x = Math.max(b.x + a.w / 2, Math.min(b.x + b.w - a.w / 2, h.x + u * 56));
    const y = Math.max(b.y + a.h / 2, Math.min(b.y + b.h - a.h / 2, h.y + v * 56));
    if (g.blocked(x - a.w / 2, y - a.h / 2, a.w, a.h, 'fly', a)) continue;
    // (Back to the middle rather than into a corner: whoever is to get behind it needs room on every side.)
    const tight = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([u, v]) => g.terrainAtPx(x + u! * 30, y + v! * 30) === TERRAIN.solid).length;
    const worth = Math.min(50, Math.hypot(x - h.x, y - h.y)) + (e ? Math.min(40, Math.hypot(x - e.x, y - e.y)) * 0.5 : 0) - tight * 18 - Math.abs(x - b.x - b.w / 2) * 0.3;
    if (worth <= best) continue;
    best = worth;
    a.d.tx = x;
    a.d.ty = y;
  }
  a.d.took = 0;
  go(a, 'shut');
  g.sfx.push('shut');
}

function hurtIt(a: Actor, g: Game, hit: Hit): void {
  const st = keeperStage(a);
  const floor = (a.maxHp * (3 - st)) / 3;
  const dmg = Math.min(hit.dmg, KEEPER.cap - num(a, 'took'), a.hp - floor);
  if (dmg <= 0) return;
  a.hp -= dmg;
  a.d.took = num(a, 'took') + dmg;
  a.inv = 0.25;
  a.flash = 0.15;
  struck(g, a, dmg, hit.kx, hit.ky);
  g.sfx.push('hit');
  g.pop(a.x + a.w / 2, a.y, '~spark', '#ffffff');
  if (a.hp <= 0) return g.kill(a);
  if (a.hp <= floor || num(a, 'took') >= KEEPER.cap) {
    a.d.grown = a.hp <= floor;
    shut(a, g);
  }
}

registerBoss(ID, {
  name: 'Veilkeeper',
  w: 20,
  h: 20,
  hp: 60,
  ownCap: true,
  /** Drawing off, it glides over whoever stands in its way. */
  body: (a) => a.state !== 'shut',
  /** It looks at an echo as long as it stands, unless he has just struck it. */
  echo: 'always',
  bothBlows: true,
  init(a) {
    a.d.look = Math.PI / 2;
    a.d.from = Math.PI / 2;
    a.d.over = 0;
    // (Its first look has yet to find him.)
    a.d.who = -1;
    a.d.n = 0;
    a.d.took = 0;
    a.d.alone = -9;
    a.d.mites = false;
  },
  update(a, g, dt) {
    const st = keeperStage(a);
    const t = a.t;
    // One blow without the other: the lonely note (told only now, since both come in the same tick).
    if (num(a, 'alone') > 0) {
      a.d.alone = -9;
      g.sfx.push('bell_a');
      g.pop(a.x + a.w / 2, a.y, 'spark', '#ffe9b0');
    }
    if (a.state !== 'light' && !(a.state === 'line' && t > KEEPER.line - KEEPER.fixed)) watchHim(a, g, dt);
    const c = mid(a);
    switch (a.state) {
      case 'sleep':
        if (t > 1) go(a, 'seek');
        break;
      case 'seek': {
        const e = echoHere(a, g);
        const speed = KEEPER.speed[st - 1]!;
        if (st === 3 && e) {
          const to = between(a, g, e);
          if (drift(a, g, to.x, to.y, speed * 1.6, dt) || Math.hypot(to.x - c.x, to.y - c.y) < 2 || t > 2.5) go(a, 'hang');
          break;
        }
        const m = mark(a, g);
        const d = Math.hypot(m.x - c.x, m.y - c.y) || 1;
        const there = d <= KEEPER.near + 1;
        if (!there && num(a, 'over') <= 0) drift(a, g, m.x - ((m.x - c.x) / d) * KEEPER.near, m.y - ((m.y - c.y) / d) * KEEPER.near, speed, dt);
        // (Nothing begins outside his picture.)
        if (num(a, 'over') > 0) break;
        if (!inView(a, g)) {
          // He has gone off and left it with his echo: it has had enough of that and comes after him.
          if (m.echo && t > 3) angerAt(a, g);
          break;
        }
        if (st === 2 && t > 0.7) {
          // It has learned what an echo is.
          if (m.echo || num(a, 'n') % 3 === 0) {
            go(a, 'line');
            g.sfx.push('spin_1');
            break;
          }
          if (num(a, 'n') % 3 === 1) {
            go(a, 'fan');
            break;
          }
        }
        if (there && num(a, 'n') % 3 !== 2) {
          markRings(a, m, null);
          go(a, 'ring');
          g.sfx.push('power');
        } else if (there || t > (st === 1 ? 4 : 2.6)) go(a, 'gather');
        break;
      }
      case 'ring':
        if (t >= KEEPER.ring) closeRings(a, g);
        break;
      case 'rest':
        if (t > (st === 1 ? 0.8 : 0.6)) go(a, 'seek');
        break;
      case 'gather':
        if (t >= KEEPER.shots) {
          ringShots(g, c.x, c.y, 8, 50, { life: 2.8, offset: g.rand() * Math.PI });
          g.sfx.push('burst');
          a.d.n = num(a, 'n') + 1;
          go(a, 'rest');
        }
        break;
      case 'fan':
        if (t >= KEEPER.fan) {
          fan(a, g);
          a.d.n = num(a, 'n') + 1;
          go(a, 'rest');
        }
        break;
      case 'line':
        if (t >= KEEPER.line) {
          go(a, 'light');
          g.sfx.push('cast_revelation');
        }
        break;
      case 'light': {
        const e = echoHere(a, g);
        // (The one thing that puts out an echo at once, however much health it has: it is made for that.)
        if (e && inLight(a, e, 12)) breakEcho(g);
        g.harm(1, c, (b) => inLight(a, { x: b.cx, y: b.cy }, 7));
        if (t >= KEEPER.light) {
          a.d.n = num(a, 'n') + 1;
          go(a, 'rest');
        }
        break;
      }
      case 'hang': {
        const e = echoHere(a, g);
        if (!e) {
          go(a, 'seek');
          break;
        }
        const to = between(a, g, e);
        drift(a, g, to.x, to.y, 40, dt);
        if (t >= KEEPER.hold) {
          markRings(a, heroAt(a, g), e);
          go(a, 'close');
          g.sfx.push('power');
        }
        break;
      }
      case 'close':
        if (t >= KEEPER.ring) closeRings(a, g);
        break;
      case 'open':
        if (t >= num(a, 'for')) shut(a, g);
        break;
      case 'shut':
        drift(a, g, num(a, 'tx'), num(a, 'ty'), 90, dt);
        if (t < (a.d.grown === true ? 1.5 : 0.9)) break;
        a.d.grown = false;
        if (st === 2 && a.d.mites !== true) {
          a.d.mites = true;
          a.d.n = 0;
          for (const s of [-1, 1]) g.spawn('enemy', c.x + s * 16 - 6, c.y + 6, { kind: 'd08_hum_mite' }).stun = 0.6;
        }
        go(a, 'gather');
        break;
      default:
        go(a, 'seek');
    }
    a.d.tele = ['ring', 'gather', 'fan', 'line', 'close'].includes(a.state);
    a.frame = lidDown(a) ? 1 : a.state === 'open' ? 2 : st === 3 ? 3 : 0;
  },
  hit(a, g, hit) {
    if (a.dead || hit.dmg <= 0) return true;
    if (a.state === 'open') {
      if (a.inv <= 0) hurtIt(a, g, hit);
      return true;
    }
    if (a.inv > 0) return true;
    const e = echoHere(a, g);
    // (While its light burns nothing gets near the eye.)
    const sealed = lidDown(a) || a.state === 'light';
    if (!sealed && keeperStage(a) === 3) {
      if (hit.by === 'hero') {
        a.d.hero = g.time;
        a.d.alone = g.time;
      } else if (hit.by === 'echo') {
        a.d.alone = g.time;
        if (num(a, 'hero') === g.time) {
          // The two of them in one strike.
          a.d.alone = -9;
          g.sfx.push('bell_chord');
          g.emit('echo_pair', a.x + a.w / 2, a.y + a.h / 2, { kind: ID, who: 'hero', power: 2, actor: a });
          reel(a, g, KEEPER.both);
          hurtIt(a, g, hit);
          return true;
        }
      }
    } else if (!sealed) {
      const from = hit.by === 'echo' && e ? e : heroAt(a, g);
      const onHim = a.d.who === 0 && num(a, 'over') <= 0 && hit.by !== 'echo';
      const open = !onHim && apart(angleTo(a, from), num(a, 'look')) > KEEPER.behind;
      if (open) {
        reel(a, g, a.state === 'line' ? KEEPER.flinch : KEEPER.open);
        hurtIt(a, g, hit);
        if (hit.by !== 'echo') angerAt(a, g);
        return true;
      }
      if (hit.by !== 'echo') angerAt(a, g);
    }
    g.sfx.push('clang');
    g.pop(a.x + a.w / 2, a.y, 'spark', '#9fd3e6');
    return true;
  },
  floor(a, g, d) {
    if (a.dead) return;
    const c = mid(a);
    // Its look: whoever stands in it cannot hurt it.
    for (const an of looks(a, g)) cone(d, c, an, a.state === 'line' || a.state === 'light');
    if (a.state === 'ring' || a.state === 'close') {
      const k = a.t / KEEPER.ring;
      for (const r of rings(a)) ringOn(d, r, KEEPER.ringR, k, g.time);
    }
    if (a.state === 'line') {
      const l = stareLength(a, g);
      const fixed = a.t > KEEPER.line - KEEPER.fixed;
      const [x, y] = [Math.cos(num(a, 'look')), Math.sin(num(a, 'look'))];
      for (let i = 12; i < l; i += 2) if (fixed || (i + Math.floor(g.time * 30) * 2) % 8 < 5) {
        d.rect(Math.round(c.x + x * i) - 1, Math.round(c.y + y * i) - 1, 3, 3, '#443052');
        d.rect(Math.round(c.x + x * i), Math.round(c.y + y * i), fixed ? 2 : 1, fixed ? 2 : 1, '#ffffff');
      }
    }
  },
  draw(a, g, d) {
    const x = Math.round(a.x + a.w / 2 - SIZE / 2);
    const y = Math.round(a.y + a.h / 2 - SIZE / 2) + Math.round(Math.sin(g.time * 2.4)) - (a.state === 'open' ? 0 : 1);
    const c = mid(a);
    if (a.state === 'light') {
      const l = stareLength(a, g);
      const [ux, uy] = [Math.cos(num(a, 'look')), Math.sin(num(a, 'look'))];
      const n = a.t < 0.06 || a.t > KEEPER.light - 0.08 ? 5 : 9;
      for (const [w, col] of [[n + 2, '#74538e'], [n, '#e8dcf8'], [n - 4, '#ffffff']] as const) for (let i = 9; i < l; i += 2) d.rect(Math.round(c.x + ux * i - w / 2), Math.round(c.y + uy * i - w / 2), w, w, col);
    }
    d.sprite(SPR, a.frame, x, y, { flash: a.flash > 0 });
    if (a.flash > 0) return;
    if (a.frame === 0) iris(d, x + 12, y + 8, num(a, 'look'), 4, a.state === 'line' || a.state === 'light');
    else if (a.frame === 3) looks(a, g).forEach((an, i) => iris(d, x + (i ? 14.5 : 9.5), y + 8, an, 2, false));
    else if (a.frame === 2) {
      iris(d, x + 12, y + 11, g.time * 9, 2, false);
      for (let i = 0; i < 3; i++) {
        const an = g.time * 5 + (i / 3) * Math.PI * 2;
        const sx = Math.round(c.x + Math.cos(an) * 12);
        const sy = Math.round(y - 1 + Math.sin(an) * 3);
        d.rect(sx - 2, sy - 2, 4, 4, '#1f1a24');
        d.rect(sx - 1, sy - 1, 2, 2, '#ffd21f');
      }
    }
  },
});

/** The iris in the white of its eye, on the side it looks to. */
function iris(d: Draw, x: number, y: number, an: number, n: number, hot: boolean): void {
  const px = Math.round(x + Math.cos(an) * (n > 2 ? 1.4 : 0.8) - n / 2);
  const py = Math.round(y + Math.sin(an) * (n > 2 ? 1.4 : 1.6) - n / 2);
  d.rect(px, py, n, n, hot ? '#c77dff' : '#65b7bc');
  if (n > 2) d.rect(Math.round(px + 1 + Math.cos(an) * 0.6), Math.round(py + 1 + Math.sin(an) * 0.6), 2, 2, '#1f1a24');
  else d.rect(px + (Math.cos(an) > 0 ? 1 : 0), py + (Math.sin(an) > 0 ? 1 : 0), 1, 1, '#1f1a24');
}

/** A cone of pale light on the floor, whole rows of it, thinning out toward its end. */
function cone(d: Draw, c: Spot, an: number, hot: boolean): void {
  const y0 = Math.round(c.y);
  const x0 = Math.round(c.x);
  for (let j = -CONE; j <= CONE; j++) {
    let from = 0;
    let to = 0;
    let on = false;
    for (let i = -CONE; i <= CONE + 1; i++) {
      const r = Math.hypot(i, j);
      const lit = i <= CONE && r > 8 && r < CONE && apart(Math.atan2(j, i), an) < HALF;
      if (lit && !on) from = i;
      if (!lit && on) {
        to = i;
        d.rect(x0 + from, y0 + j, to - from, 1, hot ? '#f0d0ff' : '#fffdf0', j % 2 ? 0.62 : 0.46);
        // Hard edges, so that it is plain where it ends.
        if ((j + 200) % 4 > 1) {
          d.rect(x0 + from, y0 + j, 1, 1, '#74538e');
          d.rect(x0 + to - 1, y0 + j, 1, 1, '#74538e');
        }
      }
      on = lit;
    }
  }
}

/** The ring that closes: the edge of what it will catch, and a second one that runs in on the middle. */
function ringOn(d: Draw, c: Spot, r: number, k: number, time: number): void {
  const blink = Math.floor(time * 12) % 2 === 0;
  const n = 48;
  for (let i = 0; i < n; i++) {
    const an = (i / n) * Math.PI * 2;
    const put = (q: number, s: number, col: string): void => d.rect(Math.round(c.x + Math.cos(an) * q - s / 2), Math.round(c.y + Math.sin(an) * q - s / 2), s, s, col);
    put(r, 4, '#443052');
    put(r, 2, blink ? '#ffffff' : '#ffd21f');
    if (i % 2 === 0) put(r * (1 - k) + 2, 2, '#e8dcf8');
  }
}
