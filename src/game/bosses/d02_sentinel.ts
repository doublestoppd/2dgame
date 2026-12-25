// Drowned Sentinel - miniboss of the Sunken Palace (D02). A barnacled warden
// statue that still guards the court. Beaten with the plain wand:
//   stalk   walks at the hero behind a raised guard (every blow glances off)
//   windup  0.6 s: plants its feet and shows the line of its charge
//   lunge   a straight trident charge along that line
//   recover its trident is stuck: the guard is DOWN - strike now
//   cast    (below half health) still open, then a ring of brine bolts
// It drops Frost (set on the map entity).

import { TILE } from '../../core/config';
import { aim, go, registerBoss, ringShots, touch } from '../bossapi';
import type { Game } from '../game';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const SPRITE = 'boss:d02_sentinel';

defineSprite(
  SPRITE,
  { k: '#16202e', s: '#8fb0bf', d: '#4d6f86', l: '#d9f1f2', g: '#3f9c8c', e: '#ffe066', t: '#c9bca1' },
  // 0: guard up
  [
    '.....kkkkkk.....',
    '....kssllssk....',
    '...kssssssssk...',
    '...ksekssekdk.t.',
    '...kssssssddk.t.',
    '....kddddddk.ttt',
    '..kkkssssskkk.t.',
    '.kllksgssgsdk.t.',
    '.kllksssssddk.t.',
    '.kllksgssgsdkkt.',
    '.kllkssssddkskt.',
    '..kkkdddddkkkkt.',
    '...ksdkkksdk..t.',
    '...ksdk.ksdk..t.',
    '..kkddk.kddkk...',
    '..kkkkk.kkkkk...',
  ],
  // 1: guard up, step
  [
    '.....kkkkkk.....',
    '....kssllssk....',
    '...kssssssssk...',
    '...ksekssekdk.t.',
    '...kssssssddk.t.',
    '....kddddddk.ttt',
    '..kkkssssskkk.t.',
    '.kllksgssgsdk.t.',
    '.kllksssssddk.t.',
    '.kllksgssgsdkkt.',
    '.kllkssssddkskt.',
    '..kkkdddddkkkkt.',
    '...ksdkkksdk..t.',
    '..kksdk.ksdkk.t.',
    '..kddkk.kkddk...',
    '..kkkk...kkkk...',
  ],
  // 2: winding up / charging (trident levelled)
  [
    '.....kkkkkk.....',
    '....kssllssk....',
    '...kssssssssk...',
    '...kseksseksk...',
    '...kssssssddk...',
    '....kddddddk....',
    '..kkkssssskkk.t.',
    '.kssksgssgskkktt',
    'tttttttttttttttt',
    '.kddksgssgskkktt',
    '.kkkkssssddk..t.',
    '...kkdddddkk....',
    '...ksdkkksdk....',
    '..kksdk.ksdkk...',
    '..kddkk.kkddk...',
    '..kkkk...kkkk...',
  ],
  // 3: recovering, guard down
  [
    '................',
    '.....kkkkkk.....',
    '....kssllssk....',
    '...kssssssssk...',
    '...kskksskkdk...',
    '...kssssssddk...',
    '....kddddddk....',
    '...kkssssskk....',
    '..kskgssgsdkk...',
    '.ksdksssssdkdk..',
    '.kdkksgssgskdk..',
    '.kk.kssssddk.k..',
    '....kdddddkk....',
    '...ksdkkksdk..t.',
    '..kkddk.kddkktt.',
    '..kkkkk.kkkkttt.',
  ],
);

/**
 * Keep the warden inside the walls of its court: an unlocked doorway is open
 * floor, and a charge down it would carry the fight out of the room.
 * Returns true when it had to be stopped.
 */
function hold(a: Actor, g: Game): boolean {
  const r = g.rooms.find((o) => o.id === a.room);
  if (!r) return false;
  const x = Math.max(r.x + TILE, Math.min(r.x + r.w - TILE - a.w, a.x));
  const y = Math.max(r.y + TILE, Math.min(r.y + r.h - TILE - a.h, a.y));
  const moved = x !== a.x || y !== a.y;
  a.x = x;
  a.y = y;
  return moved;
}

registerBoss('d02_sentinel', {
  name: 'Drowned Sentinel',
  w: 14,
  h: 14,
  hp: 16,
  update(a, g, dt) {
    const to = aim(a, g);
    const rage = a.hp <= a.maxHp / 2;
    const cx = a.x + a.w / 2;
    const cy = a.y + a.h / 2;
    switch (a.state) {
      case 'sleep':
        if (a.t > 0.9) go(a, 'stalk');
        break;
      case 'stalk': {
        const sp = rage ? 30 : 24;
        g.move(a, to.x * sp * dt, to.y * sp * dt, 'ground', a);
        hold(a, g);
        a.facing = Math.abs(to.x) > Math.abs(to.y) ? (to.x < 0 ? 'left' : 'right') : to.y < 0 ? 'up' : 'down';
        touch(g, a.x, a.y, a.w, a.h, 1);
        if ((a.t > (rage ? 1.1 : 1.6) && to.dist < 100) || a.t > 3) {
          // The charge line is fixed now, so the wind-up shows exactly where it will go.
          a.d.lx = to.x;
          a.d.ly = to.y;
          go(a, 'windup');
          g.sfx.push('emerge');
        }
        break;
      }
      case 'windup':
        if (a.t > (rage ? 0.5 : 0.6)) {
          go(a, 'lunge');
          g.sfx.push('dodge');
        }
        break;
      case 'lunge': {
        const r = g.move(a, Number(a.d.lx) * 150 * dt, Number(a.d.ly) * 150 * dt, 'ground', a);
        if (hold(a, g)) r.hitX = true;
        touch(g, a.x, a.y, a.w, a.h, 1);
        if (r.hitX || r.hitY || a.t > 0.55) {
          if (r.hitX || r.hitY) {
            g.shake = Math.max(g.shake, 0.2);
            g.sfx.push('slam');
          }
          go(a, 'recover');
        }
        break;
      }
      case 'recover':
        if (a.t > (rage ? 1.3 : 1.7)) go(a, rage ? 'cast' : 'stalk');
        break;
      case 'cast':
        if (a.t > 0.7) {
          ringShots(g, cx, cy, 8, 58, { life: 1.7, offset: g.rand() * Math.PI, reflect: true });
          g.sfx.push('burst');
          go(a, 'stalk');
        }
        break;
      default:
        go(a, 'stalk');
    }
    a.frame = a.state === 'recover' || a.state === 'cast' ? 3 : a.state === 'windup' || a.state === 'lunge' ? 2 : Math.floor(g.time * 4) % 2;
  },
  hit(a, g, hit) {
    if (a.state === 'recover' || a.state === 'cast') return false;
    if (hit.dmg > 0 || hit.kind !== 'spell') {
      g.sfx.push('clang');
      g.pop(a.x + a.w / 2, a.y, 'spark', '#9fd3e6');
    }
    return true;
  },
  draw(a, g, d) {
    if (a.dead) return;
    const cx = a.x + a.w / 2;
    const cy = a.y + a.h / 2;
    if (a.state === 'windup') {
      // A lane of marching red marks along the coming charge (as long as the charge itself).
      const beat = Math.floor(g.time * 10);
      const room = g.rooms.find((o) => o.id === a.room);
      for (let i = 1; i <= 9; i++) {
        const mx = cx + Number(a.d.lx) * i * 9;
        const my = cy + Number(a.d.ly) * i * 9;
        // The charge stops at the wall, and so do its marks.
        if (room && (mx < room.x + TILE + 3 || mx > room.x + room.w - TILE - 3 || my < room.y + TILE + 3 || my > room.y + room.h - TILE - 3)) break;
        d.rect(mx - 3, my - 3, 6, 6, '#e4572e', (i + beat) % 2 === 0 ? 0.85 : 0.35);
      }
    }
    if (a.state === 'cast' && Math.floor(g.time * 12) % 2 === 0) d.rect(a.x - 3, a.y - 3, a.w + 6, a.h + 6, '#7fd6e0', 0.35);
    const open = a.state === 'recover' || a.state === 'cast';
    const blink = (a.state === 'windup' && Math.floor(g.time * 12) % 2 === 0) || a.flash > 0;
    d.sprite(SPRITE, a.frame, cx - 8, a.y + a.h - 16, { flip: a.facing === 'left', flash: blink });
    if (open && Math.floor(g.time * 4) % 2 === 0) {
      // "Strike now": a dark plate keeps the mark readable on the pale floor.
      d.rect(cx - 4, a.y - 13, 8, 10, '#16202e', 0.85);
      d.text('!', cx - 2, a.y - 12, '#ffe066');
    }
  },
});
