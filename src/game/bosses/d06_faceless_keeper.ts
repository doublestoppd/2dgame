// Faceless Keeper - miniboss of the Hollow Crypt (d06).
// A burial warden with a blank mask, still guarding the shrine of sight.
// It needs no spell (Revelation is won just past it), only patience:
//   drift  - walks at the hero;
//   aim    - stops and flashes (0.6 s), then
//   dash   - rushes in a straight line (2 damage); hitting nothing leaves it
//   tired  - standing open for a good second: the time to strike;
//   fade   - every second cycle it dissolves (cannot be hurt, cannot hurt),
//            shimmers where it will return (0.7 s) and bursts a ring of orbs.
// Below half health it walks faster, dashes twice and throws a denser ring.

import { aim, go, registerBoss, ringShots, touch } from '../bossapi';
import type { Game } from '../game';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const ID = 'd06_faceless_keeper';
const SPRITE = `boss:${ID}`;
const W = 16;
const H = 20;

const AIM_TIME = 0.6;
const DASH_TIME = 0.55;
const DASH_SPEED = 150;
const TIRED_TIME = 1.3;
const FADE_TIME = 0.5;
const APPEAR_TIME = 0.7;

defineSprite(
  SPRITE,
  { k: '#1f1a24', c: '#3b3350', C: '#56497a', m: '#e8e4d8', s: '#b9b3a6', t: '#8fd0c2', b: '#2a2140' },
  [
    '......kkkk......',
    '....kkCCCCkk....',
    '...kCCCCCCCCk...',
    '..kCCkkkkkkCCk..',
    '..kCkmmmmmmkCk..',
    '..kCkmmmmmmkCk..',
    '..kCkmmmmmmkCk..',
    '..kCkmmmmmskCk..',
    '..kCCkmmmskCCk..',
    '.kCCCCkkkkCCCCk.',
    '.kCcCCCttCCCcCk.',
    'kCCcCCCttCCCcCCk',
    'kCkcCCCCCCCCckCk',
    'kkkcCCCCCCCCckkk',
    '..kcCCCCCCCCck..',
    '..kcCCCcCCCCck..',
    '..kcCCccCCCcck..',
    '..kccCckkCcCck..',
    '...kkkk..kkkk...',
    '................',
  ],
  [
    '................',
    '......kkkk......',
    '....kkCCCCkk....',
    '...kCCCCCCCCk...',
    '..kCCkkkkkkCCk..',
    '..kCkmmmmmmkCk..',
    '..kCkmmmmmmkCk..',
    '..kCkmmmmmmkCk..',
    '..kCkmmmmmskCk..',
    '..kCCkmmmskCCk..',
    '.kCCCCkkkkCCCCk.',
    'kCCcCCCttCCCcCCk',
    'kCkcCCCttCCCckCk',
    'kkkcCCCCCCCCckkk',
    '..kcCCCCCCCCck..',
    '..kcCCCcCCCCck..',
    '..kcCCccCCCcck..',
    '..kccCckkCcCck..',
    '...kkkk..kkkk...',
    '................',
  ],
);

const second = (a: Actor): boolean => a.hp <= a.maxHp / 2;
const gone = (a: Actor): boolean => a.d.gone === true;

/** Reappear on the far side of the room from the hero. */
function relocate(a: Actor, g: Game): void {
  const r = g.rooms.find((o) => o.id === a.room);
  if (!r) return;
  const px = g.p.x + 5;
  const py = g.p.y + 4;
  const spots = [
    [0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7], [0.5, 0.5],
  ] as const;
  let best = { x: a.x, y: a.y, d: -1 };
  for (const [fx, fy] of spots) {
    const x = r.x + r.w * fx - a.w / 2;
    const y = r.y + r.h * fy - a.h / 2;
    const d = Math.hypot(x - px, y - py) + g.rand() * 24;
    if (d > best.d && !g.blocked(x, y, a.w, a.h, 'ground', a)) best = { x, y, d };
  }
  a.x = best.x;
  a.y = best.y;
}

/** Keep the body inside its own room (an open doorway is not a way out). */
function stayIn(a: Actor, g: Game): void {
  const r = g.rooms.find((o) => o.id === a.room);
  if (!r) return;
  a.x = Math.max(r.x + 16, Math.min(r.x + r.w - 16 - a.w, a.x));
  a.y = Math.max(r.y + 16, Math.min(r.y + r.h - 16 - a.h, a.y));
}

registerBoss(ID, {
  name: 'Faceless Keeper',
  w: 14,
  h: 14,
  hp: 24,
  /** Dissolved, it has no body. */
  body: (a) => !gone(a) && a.state !== 'fade',
  init(a) {
    a.d = { gone: false, n: 0, dx: 0, dy: 0, left: 0, tele: false };
  },
  update(a, g, dt) {
    const to = aim(a, g);
    a.d.tele = a.state === 'aim';
    a.frame = Math.floor(g.time * 4) % 2;
    switch (a.state) {
      case 'sleep':
        if (a.t > 0.8) go(a, 'drift');
        break;
      case 'drift': {
        g.move(a, to.x * (second(a) ? 34 : 26) * dt, to.y * (second(a) ? 34 : 26) * dt, 'ground', a);
        if (a.t > (second(a) ? 1.6 : 2.2)) {
          a.d.left = second(a) ? 2 : 1;
          go(a, 'aim');
        }
        break;
      }
      case 'aim':
        // The line is fixed halfway through the warning, so a late sidestep works.
        if (a.t < AIM_TIME / 2) {
          a.d.dx = to.x;
          a.d.dy = to.y;
        }
        if (a.t > AIM_TIME) {
          g.sfx.push('dodge');
          go(a, 'dash');
        }
        break;
      case 'dash': {
        const r = g.move(a, Number(a.d.dx) * DASH_SPEED * dt, Number(a.d.dy) * DASH_SPEED * dt, 'ground', a);
        if (a.t > DASH_TIME || r.hitX || r.hitY) {
          a.d.left = Number(a.d.left) - 1;
          if (r.hitX || r.hitY) g.shake = Math.max(g.shake, 0.15);
          go(a, Number(a.d.left) > 0 ? 'aim' : 'tired');
        }
        break;
      }
      case 'tired':
        if (a.t > TIRED_TIME) {
          a.d.n = Number(a.d.n) + 1;
          go(a, Number(a.d.n) % 2 === 0 ? 'fade' : 'drift');
        }
        break;
      case 'fade':
        if (a.t > FADE_TIME) {
          a.d.gone = true;
          relocate(a, g);
          go(a, 'appear');
        }
        break;
      case 'appear':
        if (g.rand() < 0.5) g.pop(a.x + a.w / 2, a.y + a.h / 2, 'ring', '#8fd0c2');
        if (a.t > APPEAR_TIME) {
          a.d.gone = false;
          ringShots(g, a.x + a.w / 2, a.y + a.h / 2, second(a) ? 10 : 6, 60, { dmg: 1, life: 2.2, offset: g.rand() * Math.PI });
          g.sfx.push('burst');
          go(a, 'drift');
        }
        break;
      default:
        go(a, 'drift');
    }
    stayIn(a, g);
    if (!gone(a) && a.state !== 'fade' && a.state !== 'sleep') touch(g, a.x, a.y, a.w, a.h, a.state === 'dash' ? 2 : 1);
  },
  hit(a, g) {
    if (!gone(a)) return false;
    g.pop(a.x + a.w / 2, a.y, 'spark', '#8fd0c2');
    return true;
  },
  draw(a, g, d) {
    if (a.dead) return;
    const x = a.x + a.w / 2 - W / 2;
    const y = a.y + a.h - H + 1;
    if (a.state === 'appear') {
      // A shimmer on the floor where it is about to step back into the world.
      const k = Math.min(1, a.t / APPEAR_TIME);
      d.rect(a.x - 2, a.y + a.h - 3, a.w + 4, 3, '#8fd0c2', 0.25 + 0.4 * k);
      d.sprite(SPRITE, a.frame, x, y, { alpha: 0.15 + 0.5 * k });
      return;
    }
    const alpha = a.state === 'fade' ? Math.max(0.1, 1 - a.t / FADE_TIME) : 1;
    const blink = a.d.tele === true && Math.floor(g.time * 12) % 2 === 0;
    d.sprite(SPRITE, a.frame, x, y, { alpha, flash: a.flash > 0 || blink });
    if (a.state === 'tired') for (let i = 0; i < 3; i++) {
      // Stars circle its head while it is helpless.
      const ang = g.time * 6 + (i * Math.PI * 2) / 3;
      d.rect(a.x + a.w / 2 + Math.cos(ang) * 8 - 1, y - 3 + Math.sin(ang) * 2, 2, 2, '#f1e36a');
    }
    if (a.state === 'aim' && a.t >= AIM_TIME / 2) {
      // The line of the coming rush.
      for (let i = 1; i <= 5; i++) d.rect(a.x + a.w / 2 + Number(a.d.dx) * i * 9 - 1, a.y + a.h / 2 + Number(a.d.dy) * i * 9 - 1, 2, 2, '#e8e4d8', 0.7);
    }
  },
});
