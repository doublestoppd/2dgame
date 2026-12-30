// Cragback - optional boss of the Cragback Den (cave_06). Mid game, no
// spell needed. A boulder-shelled beast:
//   - its shell turns every blow (clang) while it walks;
//   - close up, or after a few seconds, it rears (0.7 s, a ring shows the
//     reach) and SLAMS: a shockwave plus a ring of rock shards;
//   - the slam leaves it slumped and soft for two seconds. Strike then.
// Telekinesis also flips it over briefly (optional shortcut).

import { aim, go, registerBoss, ringShots, touch } from '../bossapi';
import { inCircle } from '../harm';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const ID = 'opt_cragback';
const SPRITE = `boss:${ID}`;
const SLAM_R = 30;

const PAL = { k: '#1f1a24', s: '#99958b', S: '#c9bca1', d: '#5e5c5a', m: '#6a8a4a', e: '#f1a64e', f: '#7a5a3d' };
const TOP = [
  '.......kkkkkkkk.........',
  '.....kkSSssssskkk.......',
  '....kSSsssssmsssdk......',
  '...kSssssdsssssssdk.....',
  '..kSsssmssssssdsssdk....',
  '..ksssssssssssssssdk....',
  '.kssdsssssssmssssssdk...',
  '.ksssssssdsssssssdsdk...',
  '.kdsssssssssssssssddk...',
  '.kkdddssssssssssdddkk...',
  'kffkkkddddddddddkkkffk..',
  'kfefkffkkkkkkkkffkfffk..',
  'kffffkfffk....kfffkffk..',
];
const FEET_A = ['.kkkk.kffk....kffk.kk...', '.......kk......kk.......'];
const FEET_B = ['.kkk.kffk......kffkkk...', '......kk........kk......'];
// Slumped: the head hangs and the eye dims.
const SLUMP = [...TOP.map((r) => r.replace('e', 'k')), ...FEET_A].map((r, i, all) => (i === 0 ? '.'.repeat(r.length) : all[i - 1]!));
defineSprite(SPRITE, PAL, [...TOP, ...FEET_A], [...TOP, ...FEET_B], SLUMP);

const cx = (a: Actor): number => a.x + a.w / 2;
const cy = (a: Actor): number => a.y + a.h / 2;
const soft = (a: Actor): boolean => a.state === 'tired' || a.stun > 0;

registerBoss(ID, {
  name: 'Cragback',
  w: 20,
  h: 14,
  hp: 26,
  update(a, g, dt) {
    a.d.tele = false;
    if (a.stun > 0) {
      a.frame = 2;
      return;
    }
    const to = aim(a, g);
    const fast = a.hp <= a.maxHp / 2;
    switch (a.state) {
      case 'sleep':
        if (a.t > 0.8) go(a, 'walk');
        break;
      case 'walk':
        g.move(a, to.x * (fast ? 26 : 18) * dt, to.y * (fast ? 26 : 18) * dt, 'ground', a);
        a.frame = Math.floor(g.time * 4) % 2;
        if ((to.dist < 34 && a.t > 0.5) || a.t > 2.6) go(a, 'wind');
        break;
      case 'wind':
        a.d.tele = true;
        if (a.t >= 0.7) {
          g.shake = Math.max(g.shake, 0.35);
          g.sfx.push('slam');
          for (let i = 0; i < 14; i++) g.pop(cx(a), cy(a), 'puff', '#c9bca1');
          g.harm(2, { x: cx(a), y: cy(a) }, inCircle(cx(a), cy(a), SLAM_R));
          ringShots(g, cx(a), cy(a), fast ? 10 : 8, 60, { kind: 'rock', life: 1.3, offset: g.rand() * Math.PI });
          go(a, 'tired');
        }
        break;
      default:
        // tired
        a.frame = 2;
        if (a.t > 2) go(a, 'walk');
    }
    if (a.state === 'walk' || a.state === 'wind') touch(g, a.x + 2, a.y + 2, a.w - 4, a.h - 4, 1);
  },
  hit(a, g) {
    if (a.state !== 'sleep' && soft(a)) return false;
    g.sfx.push('clang');
    g.pop(cx(a), a.y, 'spark', '#9fd3e6');
    return true;
  },
  spell(a, g, spell) {
    if (spell !== 'telekinesis' || a.state === 'sleep' || a.stun > 0) return;
    a.stun = 1.6;
    g.pop(cx(a), a.y - 6, 'text', '#c77dff', 'FLIPPED');
  },
  draw(a, g, d) {
    if (a.dead) return;
    if (a.state === 'wind') {
      const k = Math.min(1, a.t / 0.7);
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        d.rect(cx(a) + Math.cos(ang) * SLAM_R * k - 1, cy(a) + Math.sin(ang) * SLAM_R * k - 1, 2, 2, '#e4572e', 0.5 + 0.5 * k);
      }
    }
    const blink = a.d.tele === true && Math.floor(g.time * 12) % 2 === 0;
    d.sprite(SPRITE, a.frame, cx(a) - 11, a.y + a.h - 15, { flash: a.flash > 0 || blink });
    if (soft(a)) for (let i = 0; i < 3; i++) {
      const ang = g.time * 6 + (i * Math.PI * 2) / 3;
      d.rect(cx(a) + Math.cos(ang) * 8 - 1, a.y - 6 + Math.sin(ang) * 2, 2, 2, '#f1e36a');
    }
  },
});
