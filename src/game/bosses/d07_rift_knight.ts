// D07 miniboss: the Rift Knight. A warden's armour worn by something from
// the Veil. It steps through space to the player's back, winds up a wide
// slash, and is open to attack only while it recovers from the swing.
// It guards the chamber where the wand learns Blink, so the fight must be
// winnable WITHOUT Blink: watch the mark, walk away from it, punish.

import { PLAYER } from '../../core/config';
import { aim, go, registerBoss, ringShots, touch } from '../bossapi';
import type { Game } from '../game';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const W = 14;
const H = 14;
const HP = 32;
const SLASH_REACH = 10;
const SHARD_SPEED = 44;
const DIRS: Record<string, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

const PAL = { k: '#1f1a24', a: '#6d6a75', h: '#b9b6c4', c: '#65b7bc', v: '#74538e', s: '#e6f7f4' };

defineSprite(
  'boss:d07_rift_knight',
  PAL,
  // 0: guard stance
  [
    '....kkkkkk......',
    '...kahhhhak.....',
    '...kaccccak...s.',
    '...kahhhhak...s.',
    '....kkaakk....s.',
    '..kkaaaaaakk..s.',
    '.kahaavvaahak.s.',
    '.kaakavvakaakks.',
    '.kaakaaaakaakas.',
    '.kkkkaaaakkkkk..',
    '....kavvak......',
    '....kaaaak......',
    '....kakkak......',
    '...kaak.kaak....',
    '...kaak.kaak....',
    '...kkkk.kkkk....',
  ],
  // 1: blade raised (wind-up)
  [
    '..s.kkkkkk......',
    '..skahhhhak.....',
    '..skaccccak.....',
    '..skahhhhak.....',
    '..s.kkaakk......',
    '..skaaaaaakk....',
    '.kahaavvaahak...',
    '.kaakavvakaak...',
    '.kkkkaaaakaak...',
    '....kaaaakkkk...',
    '....kavvak......',
    '....kaaaak......',
    '....kakkak......',
    '...kaak.kaak....',
    '...kaak.kaak....',
    '...kkkk.kkkk....',
  ],
  // 2: spent, kneeling (vulnerable)
  [
    '................',
    '................',
    '................',
    '....kkkkkk......',
    '...kahhhhak.....',
    '...kavvvvak.....',
    '...kahhhhak.....',
    '....kkaakk......',
    '..kkaaaaaakk....',
    '.kahaaccaahak...',
    '.kaakaccakaak...',
    '.kkkkaaaakkkk...',
    '....kaaaakk.....',
    '...kaakkaaak....',
    '...kaak.kkkksss.',
    '...kkkk..ssss...',
  ],
);

function inRoom(a: Actor, g: Game, x: number, y: number): boolean {
  const r = g.rooms.find((o) => o.id === a.room);
  if (!r) return true;
  return x >= r.x + 16 && y >= r.y + 16 && x + W <= r.x + r.w - 16 && y + H <= r.y + r.h - 16;
}

/** Where the knight will step out: behind the player if it can. */
function pickTarget(a: Actor, g: Game): void {
  const px = g.p.x + PLAYER.hitboxW / 2;
  const py = g.p.y + PLAYER.hitboxH / 2;
  const back = DIRS[g.p.facing] ?? [0, 1];
  const order: [number, number][] = [[-back[0], -back[1]], [back[1], back[0]], [-back[1], -back[0]], [back[0], back[1]]];
  const r = g.rooms.find((o) => o.id === a.room);
  a.d.tx = a.x;
  a.d.ty = a.y;
  // First the four spots at arm's length; if the hero hugs a wall or a pillar so that none
  // of them is free, the same spots pulled inside the room (never stay rooted to one place).
  for (const clamp of [false, true]) {
    for (const [ox, oy] of order) {
      let x = px + ox * 18 - W / 2;
      let y = py + oy * 18 - H / 2;
      if (clamp && r) {
        x = Math.max(r.x + 16, Math.min(r.x + r.w - 16 - W, x));
        y = Math.max(r.y + 16, Math.min(r.y + r.h - 16 - H, y));
      }
      if (!inRoom(a, g, x, y) || g.blocked(x, y, W, H, 'ground', a)) continue;
      a.d.tx = x;
      a.d.ty = y;
      return;
    }
  }
}

registerBoss('d07_rift_knight', {
  name: 'Rift Knight',
  w: W,
  h: H,
  hp: HP,
  /** Stepping through space, it is nowhere. */
  body: (a) => a.state !== 'fade',
  music: 'boss',
  init(a) {
    a.d.chain = 0;
    a.d.ring = 0;
    a.d.tx = a.x;
    a.d.ty = a.y;
  },
  update(a, g, dt) {
    const enraged = a.hp <= HP / 2;
    a.d.tele = a.state === 'fade' || a.state === 'slash';
    switch (a.state) {
      case 'sleep':
        a.frame = 0;
        if (a.t > 0.7) go(a, 'stalk');
        break;
      case 'stalk': {
        a.frame = 0;
        const to = aim(a, g);
        if (to.dist > 14) g.move(a, to.x * (enraged ? 34 : 26) * dt, to.y * (enraged ? 34 : 26) * dt, 'ground', a);
        a.facing = Math.abs(to.x) > Math.abs(to.y) ? (to.x < 0 ? 'left' : 'right') : to.y < 0 ? 'up' : 'down';
        // No contact damage in the first moments after it stands up, so a hero who was
        // striking it at arm's length is not hurt without warning.
        if (a.t > 0.4) touch(g, a.x + 2, a.y + 2, W - 4, H - 4, 1);
        if (a.t > (enraged ? 1.1 : 1.5)) {
          pickTarget(a, g);
          g.sfx.push('emerge');
          go(a, 'fade');
        }
        break;
      }
      case 'fade':
        // 0.5 s of warning: the knight flickers and a mark shows where it lands.
        a.frame = 0;
        if (a.t > 0.5) {
          for (let i = 0; i < 6; i++) g.pop(a.x + W / 2, a.y + H / 2, 'spark', PAL.c);
          a.x = Number(a.d.tx);
          a.y = Number(a.d.ty);
          for (let i = 0; i < 6; i++) g.pop(a.x + W / 2, a.y + H / 2, 'spark', PAL.c);
          go(a, 'slash');
        }
        break;
      case 'slash':
        // 0.5 s wind-up with the blade raised, then one wide cut.
        a.frame = 1;
        if (a.t > 0.5) {
          touch(g, a.x - SLASH_REACH, a.y - SLASH_REACH, W + SLASH_REACH * 2, H + SLASH_REACH * 2, 2);
          g.sfx.push('slam');
          g.shake = Math.max(g.shake, 0.12);
          for (let i = 0; i < 8; i++) g.pop(a.x + W / 2, a.y + H / 2, 'puff', PAL.s);
          if (enraged) {
            // Six shards, slow enough to react to at arm's length (0.5 s to cross the cut's reach)
            // and on two alternating, learnable sets of bearings rather than a random one.
            a.d.ring = Number(a.d.ring ?? 0) + 1;
            ringShots(g, a.x + W / 2, a.y + H / 2, 6, SHARD_SPEED, { dmg: 1, life: 1.5, offset: Number(a.d.ring) % 2 === 0 ? 0 : Math.PI / 6, reflect: true });
          }
          if (enraged && Number(a.d.chain) < 1) {
            a.d.chain = Number(a.d.chain) + 1;
            pickTarget(a, g);
            go(a, 'fade');
          } else go(a, 'recover');
        }
        break;
      case 'recover':
        a.frame = 2;
        if (a.t > (enraged ? 1.3 : 1.7)) {
          a.d.chain = 0;
          go(a, 'stalk');
        }
        break;
      default:
        go(a, 'stalk');
    }
  },
  hit(a, g) {
    if (a.state === 'recover') return false;
    g.sfx.push('clang');
    g.pop(a.x + W / 2, a.y, 'spark', '#9fd3e6');
    return true;
  },
  draw(a, g, d) {
    if (a.state === 'fade') {
      // Landing mark.
      const on = Math.floor(g.time * 14) % 2 === 0;
      const x = Number(a.d.tx);
      const y = Number(a.d.ty);
      d.rect(x - 1, y - 1, W + 2, 1, PAL.c, on ? 0.9 : 0.4);
      d.rect(x - 1, y + H, W + 2, 1, PAL.c, on ? 0.9 : 0.4);
      d.rect(x - 1, y, 1, H, PAL.c, on ? 0.9 : 0.4);
      d.rect(x + W, y, 1, H, PAL.c, on ? 0.9 : 0.4);
    }
    if (a.state === 'slash') d.rect(a.x - SLASH_REACH, a.y - SLASH_REACH, W + SLASH_REACH * 2, H + SLASH_REACH * 2, PAL.s, 0.12 + 0.2 * Math.min(1, a.t / 0.5));
    const flick = a.state === 'fade' && Math.floor(g.time * 16) % 2 === 0;
    d.sprite(a.sprite, a.frame, a.x + W / 2 - 8, a.y + H - 16, { flip: a.facing === 'left', alpha: flick ? 0.35 : 1, flash: a.flash > 0 });
  },
});
