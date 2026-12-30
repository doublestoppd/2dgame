// Rootbound Warden - miniboss of the Overgrown Sanctuary (d01).
// A walking stump that guards the Flame. Beaten with the plain wand:
//   - it lumbers toward the hero;
//   - close up it rears and SLAMS (0.7 s wind-up, step out of the ring);
//   - from afar it lowers its head and CHARGES in a straight line (0.6 s
//     wind-up with a visible lane). A charge that ends in a wall leaves it
//     dazed and harmless for a moment: the best time to strike.
// Below half health it attacks sooner and its slam throws a ring of thorns.
// Its court is two screens tall: it never winds up an attack off screen, and
// it cannot be lured out of the room.

import { TILE } from '../../core/config';
import { aim, go, registerBoss, ringShots, touch } from '../bossapi';
import type { Game } from '../game';
import { inCircle } from '../harm';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const ID = 'd01_warden';
const SPRITE = `boss:${ID}`;
const SLAM_RADIUS = 30;
const SLAM_WIND = 0.7;
const CHARGE_WIND = 0.6;
/** The very first one takes this long, so that he sees what lowered horns mean before he pays for it. */
const FIRST_WIND = 1.3;
const CHARGE_SPEED = 130;
const WALK_SPEED = 20;
/** Pace while the hero is too far up or down the court to see it. */
const STALK_SPEED = 48;
/** Vertical distance (px) beyond which the Warden is off the hero's screen. */
const SEEN_DY = 56;

const PAL = { k: '#1f1a24', b: '#6b4a2e', d: '#3f2c1c', l: '#9a7448', g: '#4f8a3c', G: '#8fc46a', e: '#f1e36a', p: '#8a5fa8' };
const TOP = [
  '......gG....Gg..........',
  '.....gGGg..gGGg...g.....',
  '....kgGGgkkgGGgk.gGg....',
  '...kbbggbbbbggbbkgGg....',
  '..kblllbbbbbbbbbbkg.....',
  '..kbllbbbbbbbbbbdbk.....',
  '.kbbbbbbbbbbbbbbddbk....',
  '.kbbkkkbbbbbbkkkbdbk....',
  '.kbbkeekbbbbkeekbdbk....',
  '.kbbkeekbbbbkeekbdbk....',
  '.kbbbkkbbbbbbkkbbdbk....',
  '.kbpbbbbbkkbbbbbbdbk....',
  '.kbbpbbkkddkkbbbddbk....',
  '.kbbbbkddddddkbbddbk....',
  '.kbbbbbkkkkkkbbbddbk....',
  '.kdbbbbbbbbbbbbpddbk....',
  '.kdbbbbbbbbbbbpbddbk....',
  '..kdbbbbbbbbbbbbddk.....',
];
const FEET_A = [
  '..kddbbbbbbbbbbdddk.....',
  '.kddkkdddbbdddkkddk.....',
  'kddk..kddkkddk..kddk....',
  'kdk....kk..kk....kdk....',
];
const FEET_B = [
  '..kddbbbbbbbbbbdddk.....',
  '..kdkkdddbbdddkkdk......',
  '.kdk..kddkkddk..kdk.....',
  '.kk...kdk..kdk...kk.....',
];
defineSprite(SPRITE, PAL, [...TOP, ...FEET_A], [...TOP, ...FEET_B]);
// Thorns thrown by the enraged slam (drawn by the engine as `shot:<kind>`).
defineSprite('shot:thorn', PAL, [
  '...kk...',
  '..kGGk..',
  '.kGllGk.',
  'kGlbblGk',
  'kGlbblGk',
  '.kGllGk.',
  '..kGGk..',
  '...kk...',
], [
  '........',
  '..kkkk..',
  '.kGllGk.',
  '.klbblk.',
  '.klbblk.',
  '.kGllGk.',
  '..kkkk..',
  '........',
]);

const cx = (a: Actor): number => a.x + a.w / 2;
const cy = (a: Actor): number => a.y + a.h / 2;
const enraged = (a: Actor): boolean => a.hp <= a.maxHp / 2;

/**
 * Keep the Warden on the floor of its own court: a charge aimed at a hero
 * standing in a doorway must not carry it out of the room (where it would
 * stop being updated). True when it had to be pulled back.
 */
function keepInRoom(a: Actor, g: Game): boolean {
  const room = g.rooms.find((r) => r.id === a.room);
  if (!room) return false;
  const x = Math.max(room.x + TILE, Math.min(room.x + room.w - TILE - a.w, a.x));
  const y = Math.max(room.y + TILE, Math.min(room.y + room.h - TILE - a.h, a.y));
  const moved = x !== a.x || y !== a.y;
  a.x = x;
  a.y = y;
  return moved;
}

/** How near it comes to him by walking straight at him, sliding along whatever it brushes. */
function straight(a: Actor, g: Game): number {
  const o = { x: a.x, y: a.y, w: a.w, h: a.h };
  for (let i = 0; ; i++) {
    const dx = g.p.x + 5 - o.x - o.w / 2, dy = g.p.y + 4 - o.y - o.h / 2, n = Math.hypot(dx, dy);
    if (n < 14 || i > 90) return n;
    const x = o.x, y = o.y;
    g.move(o, (dx / n) * 4, (dy / n) * 4, 'ground', a);
    if (Math.hypot(o.x - x, o.y - y) < 1) return n;
  }
}
/** Grid of its way round things, in pixels, and how long it keeps to a way before it looks again. */
const STEP = 8;
const LOOK_AGAIN = 0.2;
/**
 * The wall behind the tablet juts into the court. With something of that kind between them the Warden goes round it, and
 * starts nothing until it is through; walking straight at him it stuck there, and whoever stood behind was safe.
 * Gives the direction to go. Null: nothing in the way, or no nearer place that its body fits.
 */
function way(a: Actor, g: Game, dt: number): { x: number; y: number } | null {
  a.d.look = Number(a.d.look ?? 0) - dt;
  const there = Math.hypot(Number(a.d.wx) - a.x, Number(a.d.wy) - a.y) < 1;
  if (Number(a.d.look) <= 0 || there) {
    a.d.look = LOOK_AGAIN;
    a.d.round = false;
    const near = straight(a, g);
    if (near < 14) return null;
    // Every place it can get to, nearest first; the best is the one closest to him.
    const spots: { x: number; y: number; from: number }[] = [{ x: 0, y: 0, from: -1 }];
    const seen = new Set(['0,0']);
    const far = (i: number): number => Math.hypot(cx(a) + spots[i]!.x * STEP - g.p.x - 5, cy(a) + spots[i]!.y * STEP - g.p.y - 4);
    let best = 0;
    for (let i = 0; i < spots.length && spots.length < 900; i++) {
      if (far(i) < far(best) - 2) best = i;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const x = spots[i]!.x + dx, y = spots[i]!.y + dy, id = `${x},${y}`;
        if (seen.has(id) || g.blocked(a.x + x * STEP, a.y + y * STEP, a.w, a.h, 'ground', a)) continue;
        seen.add(id);
        spots.push({ x, y, from: i });
      }
    }
    if (best === 0 || far(best) > near - 10) return null;
    while (spots[best]!.from > 0) best = spots[best]!.from;
    a.d.wx = a.x + spots[best]!.x * STEP;
    a.d.wy = a.y + spots[best]!.y * STEP;
    a.d.round = true;
  }
  if (a.d.round !== true) return null;
  const dx = Number(a.d.wx) - a.x;
  const dy = Number(a.d.wy) - a.y;
  const n = Math.max(1, Math.hypot(dx, dy));
  return { x: dx / n, y: dy / n };
}

function slam(a: Actor, g: Game): void {
  g.shake = Math.max(g.shake, 0.3);
  g.sfx.push('slam');
  for (let i = 0; i < 14; i++) g.pop(cx(a), cy(a), 'puff', '#c9bca1');
  g.harm(1, { x: cx(a), y: cy(a) }, inCircle(cx(a), cy(a), SLAM_RADIUS));
  if (enraged(a)) ringShots(g, cx(a), cy(a), 6, 55, { kind: 'thorn', life: 1.6, offset: g.rand() * Math.PI });
}

registerBoss(ID, {
  name: 'Rootbound Warden',
  w: 20,
  h: 18,
  hp: 16,
  init(a) {
    a.d.last = '';
  },
  update(a, g, dt) {
    const to = aim(a, g);
    const fast = enraged(a);
    a.d.tele = false;
    switch (a.state) {
      case 'sleep':
        if (a.t > 0.8) go(a, 'idle');
        break;
      case 'idle': {
        // The court is two screens tall. While the hero cannot see it the
        // Warden only hurries closer: every wind-up starts in plain view,
        // and never sooner than 0.4 s after it has come back on screen.
        const unseen = Math.abs(cy(a) - (g.p.y + 4)) > SEEN_DY;
        const pace = unseen ? STALK_SPEED : WALK_SPEED;
        const by = way(a, g, dt);
        g.move(a, (by ?? to).x * pace * dt, (by ?? to).y * pace * dt, 'ground', a);
        a.frame = Math.floor(g.time * (unseen ? 8 : 4)) % 2;
        const wait = fast ? 0.9 : 1.4;
        if (unseen || by) a.t = Math.min(a.t, wait - 0.4);
        if (a.t < wait) break;
        const wantSlam = to.dist < 44 || (a.d.last === 'charge' && to.dist < 64);
        if (wantSlam) {
          a.d.last = 'slam';
          go(a, 'slamWind');
        } else {
          a.d.last = 'charge';
          a.d.vx = to.x;
          a.d.vy = to.y;
          go(a, 'chargeWind');
        }
        break;
      }
      case 'slamWind':
        a.d.tele = true;
        if (a.t >= SLAM_WIND) {
          slam(a, g);
          go(a, 'rest');
        }
        break;
      case 'chargeWind':
        a.d.tele = true;
        if (a.t >= (a.d.charged !== true ? FIRST_WIND : fast ? 0.5 : CHARGE_WIND)) {
          a.d.charged = true;
          go(a, 'charge');
        }
        break;
      case 'charge': {
        const r = g.move(a, Number(a.d.vx) * CHARGE_SPEED * dt, Number(a.d.vy) * CHARGE_SPEED * dt, 'ground', a);
        a.frame = Math.floor(g.time * 12) % 2;
        const out = keepInRoom(a, g);
        if (r.hitX || r.hitY || out) {
          g.shake = Math.max(g.shake, 0.25);
          g.sfx.push('slam');
          for (let i = 0; i < 8; i++) g.pop(cx(a), cy(a), 'puff', '#c9bca1');
          go(a, 'dazed');
        } else if (a.t > 0.9) go(a, 'rest');
        break;
      }
      case 'dazed':
        if (a.t > 1.6) go(a, 'idle');
        break;
      default:
        // rest
        if (a.t > (fast ? 0.5 : 0.8)) go(a, 'idle');
    }
    keepInRoom(a, g);
    if (a.state !== 'dazed' && a.state !== 'sleep') touch(g, a.x + 2, a.y + 2, a.w - 4, a.h - 4, 1);
  },
  hit(a) {
    // Still rooted while it wakes.
    return a.state === 'sleep';
  },
  draw(a, g, d) {
    if (a.dead) return;
    const x = cx(a);
    const y = cy(a);
    if (a.state === 'slamWind') {
      // Growing ring on the floor: where the slam will land.
      const k = Math.min(1, a.t / SLAM_WIND);
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        d.rect(x + Math.cos(ang) * SLAM_RADIUS * k - 1, y + Math.sin(ang) * SLAM_RADIUS * k - 1, 2, 2, '#e4572e', 0.5 + 0.5 * k);
      }
    } else if (a.state === 'chargeWind') {
      // Lane of the coming charge.
      for (let i = 1; i <= 7; i++) d.rect(x + Number(a.d.vx) * i * 14 - 1, y + Number(a.d.vy) * i * 14 - 1, 3, 3, '#e4572e', 0.35 + 0.08 * i);
    }
    const blink = a.d.tele === true && Math.floor(g.time * 12) % 2 === 0;
    const wobble = a.state === 'dazed' ? Math.round(Math.sin(g.time * 20)) : 0;
    d.sprite(SPRITE, a.frame, x - 10 + wobble, a.y + a.h - 22, { flash: a.flash > 0 || blink });
    if (a.state === 'dazed') {
      for (let i = 0; i < 3; i++) {
        const ang = g.time * 6 + (i * Math.PI * 2) / 3;
        d.rect(x + Math.cos(ang) * 8 - 1, a.y - 8 + Math.sin(ang) * 2, 2, 2, '#f1e36a');
      }
    }
  },
});
