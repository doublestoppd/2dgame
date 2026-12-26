// Rimefang - optional boss of the Rimefang Lair (cave_08). Mid game, no
// spell needed. An ice serpent:
//   - it slithers after the hero, then coils (0.5 s, a lane shows the
//     line) and DASHES straight across the cave;
//   - where the dash ends it spits a fan of three ice bolts back at the
//     hero, then rests for a moment: strike then.
// Flame thaws it: stunned and helpless for a while (optional).

import { aim, go, registerBoss, touch } from '../bossapi';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const ID = 'opt_rimefang';
const SPRITE = `boss:${ID}`;
const DASH = 150;

const PAL = { k: '#1f1a24', i: '#a6c8db', I: '#e8f6fa', d: '#52789a', e: '#ff6b8a', t: '#ffffff' };
const A = [
  '......kkkkkk............',
  '....kkIIiiiikk..........',
  '...kIIiiiiiiiik.........',
  '..kIieiiiiieiidk....kk..',
  '..kIikiiiiikiidk...kiik.',
  '..kiiiiiiiiiiidk..kiidk.',
  '..ktitittitiiddk.kiidk..',
  '...kkkkkkkkiidkkkiidk...',
  '....kiiiiikkiiiiiidk....',
  '...kIiiiiiiikiiiddk.....',
  '..kIiidddiiiikkkkk......',
  '..kiidkkkdiiiidk........',
  '...kkk...kdddddk........',
  '..........kkkkk.........',
];
const B = A.map((r, i) => (i >= 8 ? `.${r.slice(0, -1)}` : r));
defineSprite(SPRITE, PAL, A, B);

const cx = (a: Actor): number => a.x + a.w / 2;
const cy = (a: Actor): number => a.y + a.h / 2;

registerBoss(ID, {
  name: 'Rimefang',
  w: 18,
  h: 13,
  hp: 28,
  update(a, g, dt) {
    a.d.tele = false;
    if (a.stun > 0) return;
    const to = aim(a, g);
    const fast = a.hp <= a.maxHp / 2;
    switch (a.state) {
      case 'sleep':
        if (a.t > 0.8) go(a, 'idle');
        break;
      case 'idle':
        g.move(a, to.x * 24 * dt, to.y * 24 * dt, 'ground', a);
        a.frame = Math.floor(g.time * 5) % 2;
        if (a.t > (fast ? 0.8 : 1.2)) {
          // Dash along the stronger axis, like a striking snake.
          a.d.vx = Math.abs(to.x) >= Math.abs(to.y) ? Math.sign(to.x) : 0;
          a.d.vy = Math.abs(to.x) >= Math.abs(to.y) ? 0 : Math.sign(to.y);
          go(a, 'wind');
        }
        break;
      case 'wind':
        a.d.tele = true;
        if (a.t >= 0.5) {
          g.sfx.push('dodge');
          go(a, 'dash');
        }
        break;
      case 'dash': {
        const r = g.move(a, Number(a.d.vx) * DASH * dt, Number(a.d.vy) * DASH * dt, 'ground', a);
        a.frame = Math.floor(g.time * 14) % 2;
        if (r.hitX || r.hitY || a.t > 0.9) {
          const base = Math.atan2(to.y, to.x);
          for (const off of fast ? [-0.6, -0.3, 0, 0.3, 0.6] : [-0.35, 0, 0.35]) {
            g.shoot({ x: cx(a), y: cy(a), vx: Math.cos(base + off) * 70, vy: Math.sin(base + off) * 70, dmg: 1, kind: 'frost', life: 1.8 });
          }
          g.sfx.push('enemy_shot');
          go(a, 'rest');
        }
        break;
      }
      default:
        // rest
        if (a.t > 1) go(a, 'idle');
    }
    // Spent after a dash (or thawed by Flame) it is harmless: that is the moment to close in.
    if (a.state !== 'sleep' && a.state !== 'rest') touch(g, a.x + 2, a.y + 2, a.w - 4, a.h - 4, a.state === 'dash' ? 2 : 1);
  },
  hit(a) {
    return a.state === 'sleep';
  },
  spell(a, g, spell) {
    if (spell !== 'flame' || a.state === 'sleep') return;
    a.stun = Math.max(a.stun, 1.6);
    go(a, 'rest');
    g.pop(cx(a), a.y - 6, 'text', '#f1a64e', 'THAWED');
  },
  draw(a, g, d) {
    if (a.dead) return;
    if (a.state === 'wind') for (let i = 1; i <= 8; i++) d.rect(cx(a) + Number(a.d.vx) * i * 14 - 1, cy(a) + Number(a.d.vy) * i * 14 - 1, 3, 3, '#e4572e', 0.3 + 0.07 * i);
    const blink = a.d.tele === true && Math.floor(g.time * 12) % 2 === 0;
    const wob = a.stun > 0 ? Math.round(Math.sin(g.time * 24)) : 0;
    d.sprite(SPRITE, a.frame, cx(a) - 9 + wob, a.y + a.h - 14, { flash: a.flash > 0 || blink });
    if (a.stun > 0) for (let i = 0; i < 3; i++) {
      // Stars circle its head while it is helpless.
      const ang = g.time * 6 + (i * Math.PI * 2) / 3;
      d.rect(cx(a) + Math.cos(ang) * 8 - 1, a.y + a.h - 18 + Math.sin(ang) * 2, 2, 2, '#f1e36a');
    }
  },
});
