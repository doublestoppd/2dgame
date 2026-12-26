// Betweenwalker - miniboss of the Fractured Temple (D08). It walks the gap
// between the two worlds: while "between" it cannot be touched and cannot
// touch. It always shows where it will step out (0.7 s), lunges once it is
// solid, and is then spent for a moment - the only time it can be hurt.
// Beaten without Rift (it carries the spell). Lightning dazes it for longer.

import { aim, go, registerBoss, ringShots, touch } from '../bossapi';
import type { Game } from '../game';
import { defineSprite, rimmed } from '../sprites';
import type { Actor } from '../types';

const ID = 'd08_betweenwalker';
const SPR = `boss:${ID}`;
const SIZE = 16;

defineSprite(
  SPR,
  // o: the outline it shows between the worlds - dark violet, to stand out on the temple's pale floor.
  { k: '#1f1a24', p: '#74538e', d: '#443052', c: '#65b7bc', w: '#e8e4d8', o: '#3d2a6b', r: '#e8e4d8' },
  // 0: solid, stride
  [
    '......kkkk......',
    '.....kppppk.....',
    '....kppppppk....',
    '....kpcwwcpk....',
    '....kpdccdpk....',
    '.....kppppk.....',
    '...kkpddddpkk...',
    '..kppkppppkppk..',
    '..kpdkppppkdpk..',
    '..kck.kppk.kck..',
    '......kppk......',
    '.....kpddpk.....',
    '.....kpkkpk.....',
    '....kpk..kpk....',
    '...kdk....kdk...',
    '...kk......kk...',
  ],
  // 1: solid, spent (slumped)
  [
    '................',
    '......kkkk......',
    '.....kppppk.....',
    '....kppppppk....',
    '....kpdccdpk....',
    '....kpddddpk....',
    '.....kppppk.....',
    '...kkpddddpkk...',
    '..kppkppppkppk..',
    '.kpdk.kppk.kdpk.',
    '.kck..kppk..kck.',
    '.....kpddpk.....',
    '.....kpkkpk.....',
    '....kpk..kpk....',
    '...kdkk..kkdk...',
    '...kkk....kkk...',
  ],
  // 2: between the worlds (a broken outline)
  rimmed([
    '......o.o.......',
    '.....o....o.....',
    '....o......o....',
    '......o..o......',
    '....o......o....',
    '.....o....o.....',
    '...o.o....o.o...',
    '..o..........o..',
    '..o..o....o..o..',
    '...o..o..o..o...',
    '......o..o......',
    '.....o....o.....',
    '.....o.oo.o.....',
    '....o......o....',
    '...o........o...',
    '....o......o....',
  ], 'o', 'r'),
);

const stage = (a: Actor): number => (a.hp > a.maxHp * 0.66 ? 1 : a.hp > a.maxHp * 0.33 ? 2 : 3);
const solidNow = (a: Actor): boolean => a.state === 'dash' || a.state === 'burst' || a.state === 'tired';

/** Pick where to step out: a free spot a short lunge away from the player. */
function pickSpot(a: Actor, g: Game): void {
  const r = g.rooms.find((o) => o.id === a.room);
  const px = g.p.x + 5;
  const py = g.p.y + 4;
  const start = g.rand() * Math.PI * 2;
  for (let i = 0; i < 8; i++) {
    const ang = start + (i * Math.PI) / 4;
    let x = px + Math.cos(ang) * 38 - a.w / 2;
    let y = py + Math.sin(ang) * 38 - a.h / 2;
    if (r) {
      x = Math.max(r.x + 18, Math.min(r.x + r.w - 18 - a.w, x));
      y = Math.max(r.y + 18, Math.min(r.y + r.h - 18 - a.h, y));
    }
    if (Math.hypot(x + a.w / 2 - px, y + a.h / 2 - py) < 24 || g.blocked(x, y, a.w, a.h, 'fly', a)) continue;
    a.d.tx = x;
    a.d.ty = y;
    return;
  }
  a.d.tx = a.x;
  a.d.ty = a.y;
}

registerBoss(ID, {
  name: 'Betweenwalker',
  w: 14,
  h: 14,
  hp: 28,
  /** Between the worlds it cannot be touched. */
  body: (a) => solidNow(a),
  init(a) {
    a.d.tx = a.x;
    a.d.ty = a.y;
    a.d.chain = 0;
    a.d.daze = 0;
  },
  update(a, g, dt) {
    const st = stage(a);
    switch (a.state) {
      case 'sleep':
        if (a.t > 0.8) {
          pickSpot(a, g);
          go(a, 'between');
        }
        break;
      case 'between': {
        // Untouchable: glide to the chosen spot.
        const dx = Number(a.d.tx) - a.x;
        const dy = Number(a.d.ty) - a.y;
        const dist = Math.hypot(dx, dy);
        const step = 110 * dt;
        if (dist <= step) {
          a.x = Number(a.d.tx);
          a.y = Number(a.d.ty);
        } else {
          a.x += (dx / dist) * step;
          a.y += (dy / dist) * step;
        }
        if (a.t > (st === 1 ? 1.4 : st === 2 ? 1.1 : 0.9) && dist <= step) {
          go(a, 'emerge');
          g.sfx.push('emerge');
        }
        break;
      }
      case 'emerge':
        // Telegraph: flickers in place before it becomes solid.
        if (a.t > (Number(a.d.chain) > 0 ? 0.5 : 0.7)) {
          const to = aim(a, g);
          a.d.dx = to.x;
          a.d.dy = to.y;
          go(a, 'dash');
          g.sfx.push('dodge');
        }
        break;
      case 'dash': {
        const r = g.move(a, Number(a.d.dx) * 150 * dt, Number(a.d.dy) * 150 * dt, 'fly', a);
        touch(g, a.x, a.y, a.w, a.h, st === 1 ? 1 : 2);
        if (a.t > 0.36 || r.hitX || r.hitY) {
          if (st === 3 && Number(a.d.chain) === 0) {
            // Final stage: a second lunge, again announced.
            a.d.chain = 1;
            go(a, 'emerge');
          } else {
            a.d.chain = 0;
            go(a, st >= 2 ? 'burst' : 'tired');
          }
        }
        break;
      }
      case 'burst':
        // Wind-up (0.5 s) for a ring of slow sparks.
        if (a.t > 0.5) {
          ringShots(g, a.x + a.w / 2, a.y + a.h / 2, st === 3 ? 8 : 6, 52, { dmg: 1, kind: 'orb', life: 1.5, offset: g.rand() * Math.PI });
          g.sfx.push('burst');
          go(a, 'tired');
        }
        break;
      case 'tired':
        if (a.t > (st === 1 ? 2.3 : st === 2 ? 2.0 : 1.7) + Number(a.d.daze)) {
          a.d.daze = 0;
          pickSpot(a, g);
          go(a, 'between');
        }
        break;
      default:
        go(a, 'tired');
    }
    a.frame = a.state === 'between' || a.state === 'sleep' ? 2 : a.state === 'emerge' ? (Math.floor(g.time * 12) % 2 === 0 ? 2 : 0) : a.state === 'tired' ? 1 : 0;
  },
  hit(a, g) {
    if (solidNow(a)) return false;
    g.sfx.push('clang');
    g.pop(a.x + a.w / 2, a.y, 'spark', '#65b7bc');
    return true;
  },
  spell(a, g, spell) {
    if (spell === 'lightning' && solidNow(a) && Number(a.d.daze) === 0) {
      a.d.daze = 1.2;
      g.pop(a.x + a.w / 2, a.y - 4, 'text', '#ffe066', 'DAZED');
    }
  },
  draw(a, g, d) {
    const x = a.x + a.w / 2 - SIZE / 2;
    const y = a.y + a.h / 2 - SIZE / 2;
    if (a.state === 'emerge') {
      // Mark the spot it is about to occupy.
      const blink = Math.floor(g.time * 10) % 2 === 0;
      d.rect(a.x - 2, a.y + a.h - 2, a.w + 4, 3, '#65b7bc', blink ? 0.8 : 0.35);
      // Dark corner ticks around the spot: the pale teal bar alone is lost on the temple floor.
      for (const [qx, qy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        d.rect(a.x - 3 + qx * (a.w + 3), a.y - 3 + qy * (a.h + 5), 3, 1, blink ? '#3d2a6b' : '#74538e');
        d.rect(a.x - 3 + qx * (a.w + 5), a.y - 3 + qy * (a.h + 3), 1, 3, blink ? '#3d2a6b' : '#74538e');
      }
    }
    if (a.state === 'burst') {
      // The ring of sparks is coming: a violet glow with a hard blinking edge that grows to its full size.
      const r = 3 + 4 * Math.min(1, a.t / 0.5);
      const edge = Math.floor(g.time * 12) % 2 === 0 ? '#ffd21f' : '#5b2a86';
      d.rect(a.x - r, a.y - r, a.w + r * 2, a.h + r * 2, '#c77dff', 0.45);
      d.rect(a.x - r, a.y - r, a.w + r * 2, 1, edge);
      d.rect(a.x - r, a.y + a.h + r - 1, a.w + r * 2, 1, edge);
      d.rect(a.x - r, a.y - r, 1, a.h + r * 2, edge);
      d.rect(a.x + a.w + r - 1, a.y - r, 1, a.h + r * 2, edge);
    }
    const ghost = a.frame === 2;
    d.sprite(SPR, a.frame, x, y, ghost ? {} : { flash: a.flash > 0 });
    if (a.state === 'tired') {
      // Spent: three stars circle its head while it can be hurt.
      for (let i = 0; i < 3; i++) {
        const ang = g.time * 5 + (i / 3) * Math.PI * 2;
        const sx = a.x + a.w / 2 + Math.cos(ang) * 8;
        const sy = y - 1 + Math.sin(ang) * 3;
        d.rect(sx - 2, sy - 2, 4, 4, '#1f1a24');
        d.rect(sx - 1, sy - 1, 2, 2, '#ffd21f');
      }
    }
  },
});
