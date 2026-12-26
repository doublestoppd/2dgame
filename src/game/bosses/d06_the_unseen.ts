// The Unseen - boss of the Hollow Crypt (d06).
// A thing from the Veil that sits in the reopened gateway and will not be
// looked at. Its true body cannot be seen or touched; what the hero sees are
// FALSE IMAGES that drift in and bite, while orbs fly out of empty air.
//   1. veil  - the body is hidden and immune. A shimmer marks the empty spot
//              it will fire from (0.7 s), then orbs fly. The images chase.
//   2. REVELATION (a fresh cast) burns the images away and drags the true
//      body into sight: it reels for a moment, then hunts the hero with
//      clearly warned lunges. Only now can it be hurt.
//   3. After a few seconds, or once it has taken enough, it slips away,
//      moves, and weaves new images.
// Phase 2 (below 2/3): four images, rings of orbs between aimed volleys.
// Phase 3 (below 1/3): five images, faster volleys, a shorter opening.
// Without Revelation nothing can ever damage it.

import { PLAYER, VIEW_H, VIEW_W } from '../../core/config';
import { aim, go, inView, registerBoss, ringShots, touch } from '../bossapi';
import type { Game } from '../game';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const ID = 'd06_the_unseen';
const SPRITE = `boss:${ID}`;
const COPY = 'd06_false_copy';
const W = 24;
const H = 24;

/** Indexed by phase 1..3. */
const COPIES = [0, 3, 4, 5];
const VOLLEY_EVERY = [0, 2.6, 2.2, 1.8];
const OPEN_TIME = [0, 5, 4.5, 4];
/** Damage it takes before it slips out of sight again. With 56 health: five openings with a Strike of 4 or 4.5 (three blows each). */
const OPEN_CAP = 10;
const CAST_TIME = 0.7;
const REEL_TIME = 1.4;
const LASH_WIND = 0.5;
const LASH_TIME = 0.4;
const LASH_SPEED = 140;
const SHIFT_TIME = 0.8;

defineSprite(
  SPRITE,
  { k: '#1f1a24', v: '#2a2140', V: '#4b3a78', p: '#7d6aa8', P: '#b79cf0', e: '#f3fff9', t: '#8fd0c2', r: '#d86bb5' },
  [
    '.........kkkkkk.........',
    '.......kkVVVVVVkk.......',
    '.....kkVVVppppVVVkk.....',
    '....kVVVppppppppVVVk....',
    '...kVVpppPPPPPPpppVVk...',
    '..kVVppPPPPPPPPPPppVVk..',
    '..kVppPPkkPPPPkkPPppVk..',
    '.kVVpPPkeekPPkeekPPpVVk.',
    '.kVppPPkettPPttekPPppVk.',
    '.kVppPPPkkPPPPkkPPPppVk.',
    'kVVppPPPPPPrrPPPPPPppVVk',
    'kVVpppPPPPrrrrPPPPpppVVk',
    'kVVVppPPPPPrrPPPPPppVVVk',
    '.kVVpppPPPPPPPPPPpppVVk.',
    '.kVVVpppPPPPPPPPpppVVVk.',
    '..kVVVppppPPPPppppVVVk..',
    '..kVvVVpppppppppVVvVVk..',
    '.kVvkVVVVppppppVVVkvVk..',
    '.kVk.kVVvVVVVVVvVVk.kVk.',
    '.kvk.kVvkVVkkVVkvVk.kvk.',
    '..k..kVk.kVk.kVk.kVk.k..',
    '.....kvk.kvk.kvk.kvk....',
    '......k...k...k...k.....',
    '........................',
  ],
  [
    '........................',
    '.........kkkkkk.........',
    '.......kkVVVVVVkk.......',
    '.....kkVVVppppVVVkk.....',
    '....kVVVppppppppVVVk....',
    '...kVVpppPPPPPPpppVVk...',
    '..kVVppPPPPPPPPPPppVVk..',
    '..kVppPPkkPPPPkkPPppVk..',
    '.kVVpPPkeekPPkeekPPpVVk.',
    '.kVppPPkttePPettkPPppVk.',
    '.kVppPPPkkPPPPkkPPPppVk.',
    'kVVppPPPPPPrrPPPPPPppVVk',
    'kVVpppPPPPrrrrPPPPpppVVk',
    '.kVVppPPPPPrrPPPPPppVVk.',
    '.kVVVpppPPPPPPPPpppVVVk.',
    '..kVVVppppPPPPppppVVVk..',
    '..kVvVVpppppppppVVvVVk..',
    '..kVvkVVVppppppVVVkvVk..',
    '.kVk.kVVvVVVVVVvVVk.kVk.',
    '.kvk.kVvkVVkkVVkvVk.kvk.',
    '.kVk..kVk.kVkkVk.kVk.kVk',
    '..k...kvk.kvkkvk.kvk..k.',
    '.......k...k..k...k.....',
    '........................',
  ],
);

const phase = (a: Actor): number => (a.hp > (a.maxHp * 2) / 3 ? 1 : a.hp > a.maxHp / 3 ? 2 : 3);
const isOpen = (a: Actor, g: Game): boolean => Number(a.d.open ?? 0) > g.time;
const mid = (a: Actor): { x: number; y: number } => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 });
const copies = (a: Actor, g: Game): Actor[] => g.actors.filter((o) => o.type === 'enemy' && o.props.kind === COPY && o.room === a.room && !o.dead && !o.remove);

/** Standing points spread over the arena (centres, in pixels). */
function anchors(a: Actor, g: Game): { x: number; y: number }[] {
  const r = g.rooms.find((o) => o.id === a.room);
  if (!r) return [mid(a)];
  const out: { x: number; y: number }[] = [];
  for (const fy of [0.28, 0.72]) for (const fx of [0.14, 0.32, 0.5, 0.68, 0.86]) out.push({ x: r.x + r.w * fx, y: r.y + r.h * fy });
  return out;
}

/** Move the hidden body and weave images, all well away from the hero. */
function reshuffle(a: Actor, g: Game): void {
  const px = g.p.x + PLAYER.hitboxW / 2;
  const py = g.p.y + PLAYER.hitboxH / 2;
  const free = anchors(a, g)
    .map((s) => ({ ...s, d: Math.hypot(s.x - px, s.y - py), k: g.rand() }))
    .filter((s) => s.d > 56)
    .sort((s, o) => s.k - o.k);
  const own = free.shift();
  if (own) {
    a.x = own.x - a.w / 2;
    a.y = own.y - a.h / 2;
  }
  let need = (COPIES[phase(a)] ?? 3) - copies(a, g).length;
  for (const s of free) {
    if (need-- <= 0) break;
    g.spawn('enemy', s.x - 6, s.y - 6, { kind: COPY });
    for (let i = 0; i < 5; i++) g.pop(s.x, s.y, 'puff', '#7d6aa8');
  }
}

/** Keep the body inside its own room (an open doorway is not a way out). */
function stayIn(a: Actor, g: Game): void {
  const r = g.rooms.find((o) => o.id === a.room);
  if (!r) return;
  a.x = Math.max(r.x + 16, Math.min(r.x + r.w - 16 - a.w, a.x));
  a.y = Math.max(r.y + 16, Math.min(r.y + r.h - 16 - a.h, a.y));
}

/** Revelation must show something: a body standing off the hero's screen is dragged to the nearest standing point on it. */
function bringIntoView(a: Actor, g: Game): void {
  if (inView(a, g)) return;
  const c = mid(a);
  const spots = anchors(a, g)
    .filter((s) => inView({ ...a, x: s.x - a.w / 2, y: s.y - a.h / 2 }, g) && Math.hypot(s.x - g.p.x - PLAYER.hitboxW / 2, s.y - g.p.y - PLAYER.hitboxH / 2) > 32)
    .sort((s, o) => Math.hypot(s.x - c.x, s.y - c.y) - Math.hypot(o.x - c.x, o.y - c.y));
  const to = spots[0];
  a.x = to ? to.x - a.w / 2 : Math.max(g.cam.x + 8, Math.min(g.cam.x + VIEW_W - 8 - a.w, a.x));
  a.y = to ? to.y - a.h / 2 : Math.max(g.cam.y + 24, Math.min(g.cam.y + VIEW_H - 24 - a.h, a.y));
  stayIn(a, g);
}

/** A fresh Revelation: images burn away, the body is dragged into sight. */
function expose(a: Actor, g: Game): void {
  if (a.dead || isOpen(a, g)) return;
  bringIntoView(a, g);
  a.d.open = g.time + (OPEN_TIME[phase(a)] ?? 4);
  a.d.mark = a.hp;
  for (const o of copies(a, g)) {
    o.dead = true;
    for (let i = 0; i < 5; i++) g.pop(o.x + o.w / 2, o.y + o.h / 2, 'puff', '#d9c8ff');
  }
  g.shots = g.shots.filter((s) => s.team !== 'enemy');
  g.pop(a.x + a.w / 2, a.y - 6, 'text', '#b5e48c', 'REVEALED');
  g.sfx.push('emerge');
  go(a, 'reel');
}

registerBoss(ID, {
  name: 'The Unseen',
  w: 16,
  h: 16,
  hp: 56,
  /** Only the body dragged into sight can be bumped into. */
  body: (a) => a.state === 'reel' || a.state === 'hunt' || a.state === 'lashwind' || a.state === 'lash',
  ownCap: true,
  init(a) {
    a.d = { open: 0, mark: 0, rv: 0, n: 0, casts: 0, dx: 0, dy: 0, tele: false, did: false };
  },
  update(a, g, dt) {
    const ph = phase(a);
    const to = aim(a, g);
    const c = mid(a);
    a.frame = Math.floor(g.time * 3) % 2;
    // A new cast shows as the reveal timer jumping up (works at any distance).
    if (g.revealT > Number(a.d.rv) + 0.5) expose(a, g);
    a.d.rv = g.revealT;

    const open = isOpen(a, g);
    if ((a.state === 'reel' || a.state === 'hunt' || a.state === 'lashwind' || a.state === 'lash') && (!open || a.hp <= Number(a.d.mark) - OPEN_CAP)) {
      // It slips out of sight again.
      a.d.open = 0;
      a.d.did = false;
      for (let i = 0; i < 8; i++) g.pop(c.x, c.y, 'puff', '#4b3a78');
      go(a, 'shift');
    }
    a.d.tele = a.state === 'cast' || a.state === 'lashwind';

    switch (a.state) {
      case 'sleep':
        if (a.t > 1) go(a, 'shift');
        break;
      case 'shift':
        if (!a.d.did) {
          a.d.did = true;
          a.d.casts = 0;
          reshuffle(a, g);
        }
        if (a.t > SHIFT_TIME) go(a, 'veil');
        break;
      case 'veil':
        if (a.t > (VOLLEY_EVERY[ph] ?? 2)) go(a, 'cast');
        break;
      case 'cast':
        if (g.rand() < 0.6) g.pop(c.x + (g.rand() - 0.5) * 14, c.y + (g.rand() - 0.5) * 14, 'ring', '#d86bb5');
        if (a.t > CAST_TIME) {
          a.d.n = Number(a.d.n) + 1;
          a.d.casts = Number(a.d.casts) + 1;
          const ring = ph >= 2 && Number(a.d.n) % 2 === 0;
          if (ring) ringShots(g, c.x, c.y, ph === 3 ? 10 : 8, 55, { dmg: 1, kind: 'void', life: 3, offset: g.rand() * Math.PI });
          if (!ring || ph === 3) {
            const base = Math.atan2(to.y, to.x);
            for (const off of [-0.35, 0, 0.35]) g.shoot({ x: c.x, y: c.y, vx: Math.cos(base + off) * 70, vy: Math.sin(base + off) * 70, dmg: 1, kind: 'void', life: 3 });
          }
          g.sfx.push('enemy_shot');
          // Unfound for three volleys: it moves and tops up its images.
          if (Number(a.d.casts) >= 3) {
            a.d.did = false;
            go(a, 'shift');
          } else go(a, 'veil');
        }
        break;
      case 'reel':
        if (a.t > (ph === 3 ? REEL_TIME - 0.4 : REEL_TIME)) go(a, 'hunt');
        break;
      case 'hunt':
        g.move(a, to.x * 30 * dt, to.y * 30 * dt, 'fly', a);
        if (a.t > (ph === 3 ? 1.1 : 1.6)) go(a, 'lashwind');
        break;
      case 'lashwind':
        if (a.t < LASH_WIND / 2) {
          a.d.dx = to.x;
          a.d.dy = to.y;
        }
        if (a.t > LASH_WIND) go(a, 'lash');
        break;
      case 'lash': {
        const r = g.move(a, Number(a.d.dx) * LASH_SPEED * dt, Number(a.d.dy) * LASH_SPEED * dt, 'fly', a);
        if (a.t > LASH_TIME || r.hitX || r.hitY) go(a, 'hunt');
        break;
      }
      default:
        go(a, 'shift');
    }
    stayIn(a, g);
    // Only the seen body can hurt by touch; the hidden one is not really there.
    if (a.state === 'hunt' || a.state === 'lash') touch(g, a.x, a.y, a.w, a.h, a.state === 'lash' ? 2 : 1);
  },
  spell(a, g, spell) {
    if (spell === 'revelation') expose(a, g);
  },
  hit(a, g) {
    if (isOpen(a, g)) return false;
    // Blows pass through the place where it is not.
    return true;
  },
  draw(a, g, d) {
    if (a.dead) return;
    const x = a.x + a.w / 2 - W / 2;
    const y = a.y + a.h - H + 2;
    if (!isOpen(a, g)) {
      // Hidden: nothing but the warning shimmer before a volley.
      if (a.state === 'cast') {
        const k = Math.min(1, a.t / CAST_TIME);
        const blink = Math.floor(g.time * 12) % 2 === 0;
        d.rect(a.x + a.w / 2 - 6 * k, a.y + a.h / 2 - 6 * k, 12 * k, 12 * k, blink ? '#d86bb5' : '#7d6aa8', 0.2 + 0.35 * k);
        // Four bright corners close in on the spot, so the warning reads on the grey flagstones.
        const r = 13 - 6 * k;
        for (const [qx, qy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          d.rect(a.x + a.w / 2 + qx * r - 1, a.y + a.h / 2 + qy * r - 1, 3, 3, '#1f1a24');
          d.rect(a.x + a.w / 2 + qx * r, a.y + a.h / 2 + qy * r, 1, 1, blink ? '#f3fff9' : '#d86bb5');
        }
      }
      return;
    }
    const left = Number(a.d.open) - g.time;
    const fading = left < 1 && Math.floor(g.time * 10) % 2 === 0;
    const blink = a.d.tele === true && Math.floor(g.time * 12) % 2 === 0;
    d.sprite(SPRITE, a.frame, x, y, { alpha: fading ? 0.55 : 1, flash: a.flash > 0 || blink });
    if (a.state === 'lashwind' && a.t >= LASH_WIND / 2) {
      for (let i = 1; i <= 5; i++) d.rect(a.x + a.w / 2 + Number(a.d.dx) * i * 9 - 1, a.y + a.h / 2 + Number(a.d.dy) * i * 9 - 1, 2, 2, '#d86bb5', 0.8);
    }
  },
});
