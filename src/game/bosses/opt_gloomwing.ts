// Gloomwing - optional boss of the Gloomwing Roost (cave_04). Early, no
// spell needed. A great bat:
//   - it circles the hero out of reach;
//   - then hangs still (0.5 s, a lane shows the dive) and SWOOPS straight
//     through where the hero stood;
//   - after the swoop it lands, winded, for a good second: strike then.
// At half health it shrieks once and two roost bats answer.

import { aim, go, registerBoss, touch } from '../bossapi';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const ID = 'opt_gloomwing';
const SPRITE = `boss:${ID}`;
const SWOOP_SPEED = 150;

const PAL = { k: '#1f1a24', p: '#5b4a6e', P: '#7d6a94', d: '#2c2438', e: '#ff6b8a', t: '#f1e8c0' };
const UP = [
  'kk....................kk',
  'kpk........kk........kpk',
  'kppk......kppk......kppk',
  'kpPpkk...kpPPpk...kkpPpk',
  'kpPPppkkkpPPPPpkkkppPPpk',
  '.kpPPPpppPePPePpppPPPpk.',
  '.kdpPPPPpPPPPPPpPPPPpdk.',
  '..kdpPPPppPttPppPPPpdk..',
  '..kddpPpkkpPPpkkpPpddk..',
  '...kddpk..kppk..kpddk...',
  '....kkk....kk....kkk....',
  '........................',
];
const DOWN = [
  '........................',
  '...........kk...........',
  '..........kppk..........',
  '....kkk..kpPPpk..kkk....',
  '..kkpppkkpPPPPpkkpppkk..',
  '.kppPPPppPePPePppPPPppk.',
  'kpPPPPPPpPPPPPPpPPPPPPpk',
  'kpPPdpPPppPttPppPPpdPPpk',
  'kpPdkkpPkkpPPpkkPpkkdPpk',
  'kpdk..kpk.kppk.kpk..kdpk',
  'kkk....kk..kk..kk....kkk',
  '........................',
];
defineSprite(SPRITE, PAL, UP, DOWN);

const cx = (a: Actor): number => a.x + a.w / 2;
const cy = (a: Actor): number => a.y + a.h / 2;

registerBoss(ID, {
  name: 'Gloomwing',
  w: 18,
  h: 12,
  hp: 18,
  /** On the wing it passes over the hero; only the landed bat is in the way. */
  body: (a) => a.state === 'tired',
  init(a) {
    a.d.called = false;
    a.d.spin = 1;
  },
  update(a, g, dt) {
    a.d.tele = false;
    const to = aim(a, g);
    switch (a.state) {
      case 'sleep':
        if (a.t > 0.8) go(a, 'hover');
        break;
      case 'hover': {
        // Circle at about three tiles from the hero.
        const want = to.dist > 52 ? 1 : to.dist < 40 ? -1 : 0;
        const spin = Number(a.d.spin);
        const r = g.move(a, (to.x * want - to.y * spin) * 46 * dt, (to.y * want + to.x * spin) * 46 * dt, 'fly', a);
        if (r.hitX || r.hitY) a.d.spin = -spin;
        a.frame = Math.floor(g.time * 8) % 2;
        if (!a.d.called && a.hp <= a.maxHp / 2) {
          a.d.called = true;
          go(a, 'shriek');
        } else if (a.t > (a.hp <= a.maxHp / 2 ? 1.2 : 1.8)) {
          a.d.vx = to.x;
          a.d.vy = to.y;
          go(a, 'wind');
        }
        break;
      }
      case 'shriek':
        a.d.tele = true;
        if (a.t >= 0.7) {
          g.sfx.push('emerge');
          g.shake = Math.max(g.shake, 0.3);
          for (const side of [-1, 1]) {
            const m = g.spawn('enemy', cx(a) + side * 22 - 6, cy(a) - 6, { kind: 'roost_bat' });
            m.stun = 0.6;
          }
          go(a, 'hover');
        }
        break;
      case 'wind':
        a.d.tele = true;
        a.frame = 0;
        if (a.t >= 0.5) {
          g.sfx.push('dodge');
          go(a, 'swoop');
        }
        break;
      case 'swoop': {
        const r = g.move(a, Number(a.d.vx) * SWOOP_SPEED * dt, Number(a.d.vy) * SWOOP_SPEED * dt, 'fly', a);
        a.frame = 1;
        if (a.t > 0.7 || r.hitX || r.hitY) go(a, 'tired');
        break;
      }
      default:
        // tired: on the ground, harmless.
        a.frame = 1;
        if (a.t > 1.3) go(a, 'hover');
    }
    if (a.state === 'hover' || a.state === 'swoop') touch(g, a.x + 1, a.y + 1, a.w - 2, a.h - 2, 1);
  },
  hit(a) {
    return a.state === 'sleep';
  },
  draw(a, g, d) {
    if (a.dead) return;
    if (a.state === 'wind') for (let i = 1; i <= 7; i++) d.rect(cx(a) + Number(a.d.vx) * i * 14 - 1, cy(a) + Number(a.d.vy) * i * 14 - 1, 3, 3, '#e4572e', 0.3 + 0.08 * i);
    const blink = a.d.tele === true && Math.floor(g.time * 12) % 2 === 0;
    const lift = a.state === 'tired' ? 0 : 4 + Math.round(Math.sin(g.time * 6) * 2);
    if (lift > 0) d.rect(cx(a) - 6, a.y + a.h - 2, 12, 2, '#1f1a24', 0.3);
    d.sprite(SPRITE, a.frame, cx(a) - 12, a.y + a.h - 12 - lift, { flash: a.flash > 0 || blink });
    if (a.state === 'tired') for (let i = 0; i < 3; i++) {
      // Stars circle its head while it is helpless.
      const ang = g.time * 6 + (i * Math.PI * 2) / 3;
      d.rect(cx(a) + Math.cos(ang) * 8 - 1, a.y + a.h - 16 + Math.sin(ang) * 2, 2, 2, '#f1e36a');
    }
  },
});
