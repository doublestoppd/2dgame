// Tempest Wyrm - guardian of the Whispering Tower's gateway (D04). A winged
// serpent from the Shattered Veil that rides the storm it brought with it.
// It can only be hurt on the ground, and only Gale can put it there:
//   circle  wheels high over the hero's head: out of reach of everything
//   swoop   drops to hover one long stride from the hero, always straight
//           up, down, left or right of them (closer above and below, so
//           that it is never hidden by the edge of the screen)
//   aim     hangs there for half a second showing the lane of its dive
//           -> a gust of GALE now (or during the dive) knocks it down
//   dive    rushes along the lane (the only attack that touches the hero)
//   down    grounded and stunned: strike it with the wand
//   rise    0.7 s of beating wings (ring shown), then a buffet close by
// Phase 2 (below 2/3): spits a fan of squall bolts while circling (0.5 s
// warning). Gale throws them back, and one that hits the wyrm drops it too.
// Phase 3 (below 1/3): wider fans, shorter rests, and every dive is followed
// by a second one. Each grounding ends when a third of its health is gone.

import { aim, go, registerBoss, touch } from '../bossapi';
import { mark } from '../echo';
import type { Game } from '../game';
import { inCircle } from '../harm';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const SPRITE = 'boss:d04_tempest_wyrm';
const SHOT = 'd04_squall';
const SW = 28;
const SH = 16;
const HOVER = 58;
/**
 * Above and below the hero it hangs closer: the screen is only 144 px tall,
 * and at 58 px the body would sit under the hearts or the health bar.
 */
const HOVER_V = 44;
const hover = (card: readonly [number, number]): number => (card[1] !== 0 ? HOVER_V : HOVER);
/** Half-axes of the path it circles on: small enough to stay on screen around the hero. */
const ORBIT_X = 60;
const ORBIT_Y = 42;
/** The arena is the room inset by 20 px; its walls are one tile (16 px) thick, so the body may go this far past it. */
const EDGE = 4;

const mirror = (rows: string[]): string[] => rows.map((r) => r + [...r].reverse().join(''));

defineSprite(
  SPRITE,
  { k: '#1f1a24', b: '#5a8fa8', l: '#a8dadc', w: '#e0eef0', y: '#ffe066', d: '#2f5d73' },
  // 0: wings raised
  mirror([
    '..kk..........',
    '.kwwk.........',
    'kwwwwk........',
    'kwlwwwk.....kk',
    'kwwlwwwk...kbb',
    '.kwwlwwwkkkbbb',
    '.kwwwlwwwbbbyb',
    '..kwwwlwdbbbbb',
    '...kkwwwdbblbb',
    '.....kkkdbbllb',
    '........kdbblb',
    '.........kdbbl',
    '..........kdbb',
    '...........kdb',
    '............kd',
    '.............k',
  ]),
  // 1: wings lowered
  mirror([
    '..............',
    '..............',
    '............kk',
    '...........kbb',
    '..kkkk....kbbb',
    '.kwwwwkkkkbbyb',
    'kwwlwwwwwdbbbb',
    'kwlwwwlwwdbblb',
    'kwwwkwwwkdbllb',
    '.kkk.kkk.kdblb',
    '..........kdbl',
    '..........kdbb',
    '...........kdb',
    '............kd',
    '.............k',
    '..............',
  ]),
  // 2: grounded
  mirror([
    '..............',
    '..............',
    '..............',
    '..............',
    '..............',
    '..............',
    '............kk',
    '...........kbb',
    '.kkkkkk...kbbb',
    'kwwwwwwkkkbbkb',
    'kwlwwlwwwdbbbb',
    '.kwwwwwwwdbblb',
    '..kkkkkkkkdblb',
    '...........kdb',
    '............kd',
    '.............k',
  ]),
);

defineSprite(
  `shot:${SHOT}`,
  { w: '#ffffff', l: '#a8dadc', b: '#5a8fa8' },
  ['..bll...', '.blwwl..', 'blwwwwl.', 'lwwwwwlb', 'blwwwwlb', '.blwwlb.', '..bllb..', '........'],
  ['...llb..', '..lwwlb.', '.lwwwwlb', 'blwwwwwl', 'blwwwwlb', '.blwwlb.', '..bllb..', '........'],
);

const CARDS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

const phase = (a: Actor): number => (a.hp > (a.maxHp * 2) / 3 ? 1 : a.hp > a.maxHp / 3 ? 2 : 3);
const airborne = (a: Actor): boolean => a.state === 'circle' || a.state === 'swoop' || a.state === 'aim' || a.state === 'dive';
/** Low enough for a gust to catch it. */
const low = (a: Actor): boolean => a.state === 'aim' || a.state === 'dive' || (a.state === 'swoop' && Number(a.d.alt ?? 1) < 0.7);

function arena(a: Actor, g: Game): { x: number; y: number; w: number; h: number } {
  const r = g.roomAt(a.homeX, a.homeY);
  return r ? { x: r.x + 20, y: r.y + 20, w: r.w - 40, h: r.h - 40 } : { x: a.homeX - 100, y: a.homeY - 60, w: 200, h: 160 };
}

/** Move the centre toward a point; true when it has arrived. */
function flyTo(a: Actor, tx: number, ty: number, speed: number, dt: number): boolean {
  const dx = tx - (a.x + a.w / 2);
  const dy = ty - (a.y + a.h / 2);
  const dist = Math.hypot(dx, dy);
  const step = speed * dt;
  if (dist <= step) {
    a.x = tx - a.w / 2;
    a.y = ty - a.h / 2;
    return true;
  }
  a.x += (dx / dist) * step;
  a.y += (dy / dist) * step;
  return false;
}

function startSwoop(a: Actor, g: Game): void {
  // Pick the side of the hero (up, down, left or right) closest to where the
  // wyrm already is, as long as the hover point is inside the arena.
  const ar = arena(a, g);
  const { x: px, y: py } = mark(a, g);
  const cx = a.x + a.w / 2;
  const cy = a.y + a.h / 2;
  let best = 0;
  let bestScore = Infinity;
  CARDS.forEach(([ox, oy], i) => {
    const hx = px + ox * hover([ox, oy]);
    const hy = py + oy * hover([ox, oy]);
    const inside = hx >= ar.x && hx <= ar.x + ar.w && hy >= ar.y && hy <= ar.y + ar.h;
    const score = Math.hypot(hx - cx, hy - cy) + (inside ? 0 : 1000);
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  a.d.card = best;
  go(a, 'swoop');
}

function knockDown(a: Actor, g: Game, text: string): void {
  go(a, 'fall');
  a.d.again = false;
  a.d.vol = 0;
  g.shake = Math.max(g.shake, 0.25);
  g.sfx.push('slam');
  g.pop(a.x + a.w / 2, a.y - 8, 'text', '#ffe066', text);
}

registerBoss('d04_tempest_wyrm', {
  name: 'Tempest Wyrm',
  w: 20,
  h: 14,
  hp: 42,
  /** In the air it passes over the hero. */
  body: (a) => !airborne(a),
  init(a) {
    a.d.alt = 1;
    a.d.ang = -Math.PI / 2;
    a.d.vol = 0;
    a.d.again = false;
  },
  update(a, g, dt) {
    const ph = phase(a);
    const ar = arena(a, g);
    const cx = a.x + a.w / 2;
    const cy = a.y + a.h / 2;
    // The one it is after: for flying and diving, never for what hurts him.
    const { x: px, y: py } = mark(a, g);
    const card = CARDS[Number(a.d.card ?? 0)] ?? CARDS[0];
    let alt = 1;
    // Its own squall bolts, once Gale has turned them, are drawn back to the
    // storm that made them: a well-timed gust is rewarded wherever it circles.
    if (airborne(a)) {
      for (const s of g.shots) {
        if (s.team !== 'player' || s.kind !== SHOT || s.dead) continue;
        const dx = cx - s.x;
        const dy = cy - s.y;
        const dist = Math.hypot(dx, dy) || 1;
        s.vx = (dx / dist) * 180;
        s.vy = (dy / dist) * 180;
        if (!s.reflect) {
          // (`reflect` is unused on the player's shots: it marks a bolt already claimed.)
          s.reflect = true;
          s.life = Math.max(s.life, 1.6);
        }
      }
    }
    switch (a.state) {
      case 'sleep':
        if (a.t > 1) go(a, 'circle');
        break;
      case 'circle': {
        a.d.ang = Number(a.d.ang) + dt * 1.5;
        // It wheels over the hero's head (never out of sight in this wide
        // room), as far as the walls of the crown allow.
        const ox = Math.max(ar.x + ORBIT_X, Math.min(ar.x + ar.w - ORBIT_X, px));
        const oy = Math.max(ar.y + ORBIT_Y, Math.min(ar.y + ar.h - ORBIT_Y, py));
        const tx = ox + Math.cos(Number(a.d.ang)) * ORBIT_X;
        const ty = oy + Math.sin(Number(a.d.ang)) * ORBIT_Y;
        flyTo(a, tx, ty, 130, dt);
        if (ph >= 2) {
          // Squall fan: 0.5 s of warning (flashing), then the bolts.
          if (Number(a.d.vol) === 0 && a.t > 0.5) {
            a.d.vol = 1;
            g.sfx.push('emerge');
          } else if (Number(a.d.vol) === 1 && a.t > 1.0) {
            a.d.vol = 2;
            const to = aim(a, g);
            const n = ph === 3 ? 5 : 3;
            const base = Math.atan2(to.y, to.x);
            for (let i = 0; i < n; i++) {
              const ang = base + (i - (n - 1) / 2) * 0.32;
              g.shoot({ x: cx, y: cy, vx: Math.cos(ang) * 74, vy: Math.sin(ang) * 74, dmg: 1, kind: SHOT, reflect: false, life: 3 });
            }
            g.sfx.push('burst');
          }
        }
        if (a.t > (ph === 1 ? 2.6 : ph === 2 ? 2.3 : 1.8)) startSwoop(a, g);
        break;
      }
      case 'swoop': {
        // Follow the hero's side until in place (or for 1.5 s at most).
        // (Kept far enough from the walls that the whole body stays in the room.)
        const hx = Math.max(ar.x - EDGE + a.w / 2, Math.min(ar.x + ar.w + EDGE - a.w / 2, px + card[0] * hover(card)));
        const hy = Math.max(ar.y - EDGE + a.h / 2, Math.min(ar.y + ar.h + EDGE - a.h / 2, py + card[1] * hover(card)));
        const there = flyTo(a, hx, hy, 170, dt);
        alt = Math.max(0.35, 1 - a.t * 1.6);
        if (there || a.t > 1.5) {
          go(a, 'aim');
          g.sfx.push('emerge');
        }
        break;
      }
      case 'aim':
        // Hangs still: the lane (straight back through the hero's side) is fixed.
        alt = 0.35;
        if (a.t > (ph === 3 ? 0.5 : 0.6)) {
          a.d.len = hover(card) + 70;
          go(a, 'dive');
          g.sfx.push('dodge');
        }
        break;
      case 'dive': {
        alt = 0.1;
        const step = 190 * dt;
        a.x = Math.max(ar.x - EDGE, Math.min(ar.x + ar.w + EDGE - a.w, a.x - card[0] * step));
        a.y = Math.max(ar.y - EDGE, Math.min(ar.y + ar.h + EDGE - a.h, a.y - card[1] * step));
        a.d.len = Number(a.d.len) - step;
        touch(g, a.x + 2, a.y + 2, a.w - 4, a.h - 4, ph === 3 ? 2 : 1);
        if (Number(a.d.len) <= 0) {
          a.d.vol = 0;
          if (ph === 3 && !a.d.again) {
            a.d.again = true;
            startSwoop(a, g);
          } else {
            a.d.again = false;
            go(a, 'circle');
          }
        }
        break;
      }
      case 'fall':
        alt = Math.max(0, 0.35 - a.t);
        if (a.t > 0.35) {
          a.d.floor = ph === 1 ? Math.ceil((a.maxHp * 2) / 3) : ph === 2 ? Math.ceil(a.maxHp / 3) : 0;
          go(a, 'down');
        }
        break;
      case 'down':
        alt = 0;
        if (a.t > (ph === 1 ? 4 : ph === 2 ? 3.6 : 3.2) || a.hp <= Number(a.d.floor ?? 0)) {
          go(a, 'rise');
          g.sfx.push('emerge');
        }
        break;
      case 'rise':
        alt = Math.min(0.5, a.t * 0.5);
        if (a.t > 0.7) {
          // Wing buffet: only those who stayed close are struck.
          g.harm(1, { x: cx, y: cy }, inCircle(cx, cy, 30));
          for (let i = 0; i < 10; i++) g.pop(cx, cy, 'gust', '#e0eef0');
          g.sfx.push('burst');
          a.d.vol = 0;
          go(a, 'circle');
        }
        break;
      default:
        go(a, 'circle');
    }
    // Whatever it was doing, the body never leaves the room.
    a.x = Math.max(ar.x - EDGE, Math.min(ar.x + ar.w + EDGE - a.w, a.x));
    a.y = Math.max(ar.y - EDGE, Math.min(ar.y + ar.h + EDGE - a.h, a.y));
    // Ease the drawn height.
    const cur = Number(a.d.alt ?? 1);
    a.d.alt = cur + Math.max(-dt * 3, Math.min(dt * 3, alt - cur));
    a.frame = a.state === 'down' || a.state === 'fall' ? 2 : Math.floor(g.time * (a.state === 'dive' ? 12 : 6)) % 2;
  },
  spell(a, g, spell) {
    if (spell !== 'gale' || !airborne(a)) return;
    if (low(a)) knockDown(a, g, 'KNOCKED DOWN');
    else if (a.inv <= 0) {
      a.inv = 0.4;
      g.pop(a.x + a.w / 2, a.y - 8, 'text', '#a8dadc', 'TOO HIGH');
    }
  },
  hit(a, g, hit) {
    const cx = a.x + a.w / 2;
    const cy = a.y + a.h / 2;
    if (a.state === 'down') {
      if (a.inv > 0 || hit.dmg <= 0) return true;
      // A grounding never costs it more than the rest of the current third.
      const floor = Number(a.d.floor ?? 0);
      const room = a.hp - floor;
      if (floor > 0 && hit.dmg >= room) {
        if (room > 0) g.damage(a, room);
        go(a, 'rise');
        g.sfx.push('emerge');
        return true;
      }
      return false;
    }
    // One of its own squall bolts, thrown back by Gale, knocks it out of the sky.
    if (airborne(a) && hit.kind === 'ranged' && g.shots.some((s) => s.team === 'player' && s.kind === SHOT && Math.abs(s.x - cx) < a.w / 2 + 6 && Math.abs(s.y - cy) < a.h / 2 + 6)) {
      knockDown(a, g, 'STRUCK DOWN');
      return true;
    }
    if (hit.kind !== 'spell' && hit.dmg > 0) {
      g.sfx.push('clang');
      g.pop(cx, a.y, 'spark', '#e0eef0');
    }
    return true;
  },
  draw(a, g, d) {
    if (a.dead) return;
    const cx = a.x + a.w / 2;
    const cy = a.y + a.h / 2;
    const alt = Number(a.d.alt ?? 0);
    const blink = Math.floor(g.time * 12) % 2 === 0;
    const card = CARDS[Number(a.d.card ?? 0)] ?? CARDS[0];
    // Shadow on the stones, smaller the higher it flies.
    const sw = Math.round(18 - alt * 8);
    d.rect(cx - sw / 2, a.y + a.h - 3, sw, 3, '#14121a', 0.35);
    if (a.state === 'aim' || a.state === 'dive') {
      // The lane of the dive.
      for (let i = 1; i <= 8; i++) {
        if ((i + Math.floor(g.time * 10)) % 2 === 0) d.rect(cx - card[0] * i * 14 - 2, cy - card[1] * i * 14 - 2, 4, 4, '#ffe066', a.state === 'aim' ? 0.85 : 0.4);
      }
    }
    if (a.state === 'rise') {
      // The reach of the coming buffet.
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + g.time * 3;
        d.rect(cx + Math.cos(ang) * 30 - 1, cy + Math.sin(ang) * 30 - 1, 3, 3, '#e0eef0', 0.8);
      }
    }
    const warn = (a.state === 'circle' && Number(a.d.vol) === 1) || a.state === 'aim' || a.state === 'rise';
    d.sprite(SPRITE, a.frame, Math.round(cx - SW / 2), Math.round(a.y + a.h - SH - alt * 18), { flash: a.flash > 0 || (warn && blink) });
    if (a.state === 'down' && Math.floor(g.time * 4) % 2 === 0) d.text('!', cx - 2, a.y - 12, '#ffe066');
  },
});
