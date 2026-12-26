// D03 miniboss - the Burrowing Horror. It tunnels under the floor (cannot be
// touched or hurt), tracks the player as a moving mound of dust, rumbles in
// place for a moment and then erupts. Above ground it is vulnerable to the
// wand for a couple of seconds and spits a fan of rock shards once.
// Below half health it tunnels faster and throws a ring of rubble as it
// breaks the surface. Beaten with the wand alone: it guards Telekinesis.

import { aim, go, inView, registerBoss, ringShots, touch } from '../bossapi';
import { defineSprite } from '../sprites';

const SIZE = 24;

function grid(): string[][] {
  return Array.from({ length: SIZE }, () => Array<string>(SIZE).fill('.'));
}
function oval(g: string[][], cx: number, cy: number, rx: number, ry: number, ch: string): void {
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) g[y]![x] = ch;
    }
  }
}
const rows = (g: string[][]): string[] => g.map((r) => r.join(''));

function body(open: boolean): string[] {
  const g = grid();
  oval(g, 12, 21, 11, 3, 'd'); // churned earth
  oval(g, 12, 12, 8.5, 10.5, 'k');
  oval(g, 12, 12, 7.5, 9.5, 'b');
  oval(g, 10, 9, 4, 5, 'l'); // highlight
  for (let y = 6; y < 22; y += 4) for (let x = 5; x < 19; x++) if (g[y]![x] !== '.' && g[y]![x] !== 'd') g[y]![x] = 'k'; // segments
  oval(g, 12, 6, open ? 4.5 : 3.5, open ? 4 : 2, 'k'); // maw
  oval(g, 12, 6, open ? 3.5 : 2.5, open ? 3 : 1, open ? 'm' : 'r');
  g[4]![8] = 'w';
  g[4]![15] = 'w';
  g[7]![7] = 'w';
  g[7]![16] = 'w';
  return rows(g);
}
function mound(wide: boolean): string[] {
  const g = grid();
  oval(g, 12, 19, wide ? 10 : 8, wide ? 4 : 3, 'k');
  oval(g, 12, 19, wide ? 9 : 7, wide ? 3 : 2, 'd');
  oval(g, 11, 18, 3, 1, 'e');
  return rows(g);
}

defineSprite('boss:d03_burrower', { k: '#2a1f2e', b: '#7a5a8c', l: '#a78bc0', r: '#c4493e', m: '#f1a64e', w: '#f2e3ff', d: '#6b5a48', e: '#9a8468' }, body(false), body(true), mound(false), mound(true));

defineSprite('shot:d03_shard', { a: '#f2e3ff', b: '#c77dff', k: '#4a3470' }, [
  '........',
  '...kk...',
  '..kabk..',
  '.kaabbk.',
  '.kabbbk.',
  '..kbbk..',
  '...kk...',
  '........',
], [
  '........',
  '...kk...',
  '..kbak..',
  '.kbbaak.',
  '.kbbbak.',
  '..kbbk..',
  '...kk...',
  '........',
]);

registerBoss('d03_burrower', {
  name: 'Burrowing Horror',
  w: 18,
  h: 18,
  hp: 20,
  /** Under the floor there is nothing to bump into. */
  body: (a) => a.d.under !== true,
  init(a) {
    a.d.under = true;
    a.frame = 2;
  },
  update(a, g, dt) {
    const rage = a.hp <= a.maxHp / 2;
    const cx = a.x + a.w / 2;
    const cy = a.y + a.h / 2;
    const to = aim(a, g);
    a.d.tele = false;
    switch (a.state) {
      case 'sleep':
        a.d.under = true;
        a.frame = 2;
        if (a.t > 1) go(a, 'burrow');
        break;
      case 'burrow': {
        // Tunnel toward the player; only the moving mound shows.
        a.d.under = true;
        a.frame = 2 + (Math.floor(g.time * 8) % 2);
        if (to.dist > 3) {
          const sp = (rage ? 62 : 46) * dt;
          const r = g.move(a, to.x * sp, to.y * sp, 'ground', a);
          // Wedged against a rock pillar while the hero is straight ahead:
          // tunnel around it (keep to one side until it is clear).
          const wedgedX = r.hitX && Math.abs(to.y) < 0.6;
          const wedgedY = r.hitY && Math.abs(to.x) < 0.6;
          if (wedgedX || wedgedY) {
            if (!a.d.slip) a.d.slip = (wedgedX ? to.y : to.x) >= 0 ? 1 : -1;
            const side = Number(a.d.slip);
            const s2 = wedgedX ? g.move(a, 0, side * sp, 'ground', a) : g.move(a, side * sp, 0, 'ground', a);
            if (s2.hitX || s2.hitY) a.d.slip = -side;
          } else a.d.slip = 0;
        }
        if (Math.floor(g.time * 10) !== Math.floor((g.time - dt) * 10)) g.pop(cx, cy + 4, 'puff', '#9a8468');
        // (The burrow is two screens wide: it keeps coming until the hero can see the ground shake.)
        if (inView(a, g) && (a.t > (rage ? 1.2 : 1.6) || (to.dist < 6 && a.t > 0.5))) go(a, 'rumble');
        break;
      }
      case 'rumble':
        // Telegraph: it stops and the ground shakes before it breaks out.
        a.d.under = true;
        a.d.tele = true;
        a.frame = 3;
        g.shake = Math.max(g.shake, 0.05);
        if (Math.floor(g.time * 20) !== Math.floor((g.time - dt) * 20)) g.pop(cx + (g.rand() - 0.5) * 20, cy + (g.rand() - 0.5) * 14, 'puff', '#c9bca1');
        if (a.t > 0.6) {
          a.d.under = false;
          a.d.spat = false;
          g.sfx.push('emerge');
          g.shake = Math.max(g.shake, 0.3);
          for (let i = 0; i < 12; i++) g.pop(cx, cy, 'puff', '#9a8468');
          touch(g, a.x - 5, a.y - 5, a.w + 10, a.h + 10, 1);
          if (rage) ringShots(g, cx, cy, 6, 55, { kind: 'rock', life: 1.4, offset: g.rand() * Math.PI });
          go(a, 'up');
        }
        break;
      case 'up': {
        // Above ground: open to the wand. One telegraphed fan of shards.
        a.d.under = false;
        const spitAt = rage ? 1.2 : 1.5;
        // No spitting at a hero who has gone where he could not see it rear up.
        if (!a.d.spat && a.t <= spitAt - 0.5 + dt && a.t > spitAt - 0.5 && !inView(a, g)) a.d.spat = true;
        a.d.tele = !a.d.spat && a.t > spitAt - 0.5;
        a.frame = a.d.tele ? 1 : 0;
        touch(g, a.x + 2, a.y + 2, a.w - 4, a.h - 4, 1);
        if (!a.d.spat && a.t > spitAt) {
          a.d.spat = true;
          const base = Math.atan2(to.y, to.x);
          for (const off of rage ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.35, 0, 0.35]) {
            g.shoot({ x: cx, y: cy - 4, vx: Math.cos(base + off) * 68, vy: Math.sin(base + off) * 68, dmg: 1, kind: 'd03_shard', life: 1.8, reflect: true });
          }
          g.sfx.push('enemy_shot');
        }
        if (a.t > (rage ? 2.3 : 2.8)) {
          a.d.under = true;
          for (let i = 0; i < 8; i++) g.pop(cx, cy, 'puff', '#9a8468');
          go(a, 'burrow');
        }
        break;
      }
      default:
        go(a, 'burrow');
    }
  },
  hit(a, g) {
    // Only a hero inside the Burrow can hurt it (it stands still while the
    // room is empty, so shots through the doorway must not count).
    if (g.rooms.length > 0 && g.room?.id !== a.room) return true;
    if (a.d.under) {
      // Blows only scatter the dirt.
      g.pop(a.x + a.w / 2, a.y + a.h / 2, 'puff', '#9a8468');
      return true;
    }
    return false;
  },
  draw(a, _g, d) {
    if (a.dead) return;
    const tele = a.d.tele === true && Math.floor(d.time * 12) % 2 === 0;
    d.sprite(a.sprite, a.frame, a.x + a.w / 2 - SIZE / 2, a.y + a.h / 2 - SIZE / 2, { flash: a.flash > 0 || tele });
  },
});
