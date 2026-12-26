// Hollow Bloom - boss of the Overgrown Sanctuary (d01).
// An alien parasite riding a giant flower that has rooted itself in front of
// the gateway. It never moves. Its core is wrapped in living growth that
// turns every blow, so the fight is a loop:
//   1. dodge roots (cracks appear under the hero, then spikes erupt) and
//      slow rings of spores while closing in;
//   2. burn the growth with FLAME (later phases grow two layers);
//   3. strike the exposed core with the wand until the growth snaps shut
//      again (after a few seconds or once the core has taken enough).
// Fresh growth is wet for a moment and will not catch fire.
// Phase 2 (below 2/3): three roots per volley, double spore rings, calls
// mosslings. Phase 3 (below 1/3): faster roots, a spore spiral, less time.

import { PLAYER } from '../../core/config';
import { go, inView, registerBoss, ringShots, touch } from '../bossapi';
import type { Game } from '../game';
import { defineSprite } from '../sprites';
import type { Actor } from '../types';

const ID = 'd01_hollow_bloom';
const SPRITE = `boss:${ID}`;
const ROOT_SPRITE = `boss:${ID}_root`;
const SIZE = 32;

/** Seconds the core stays open, by phase (index 1..3). */
const OPEN_TIME = [0, 5, 4.5, 4];
/** Damage the core takes before the growth snaps shut again. With 30 health: five openings with the first Strike (2), six with one Aetherstone (2.5). */
const OPEN_CAP = 5;
/** Seconds fresh growth cannot be burned. */
const WET_TIME = 1.2;
/** Root warning time before it erupts, by phase. */
const ROOT_TELE = [0, 0.75, 0.65, 0.55];
const ROOT_LIFE = 0.45;
const SPORE_WIND = 0.7;
const SUMMON_WIND = 0.8;
const MAX_MINIONS = 2;

interface Root {
  x: number;
  y: number;
  t: number;
  tele: number;
}
/** Root warnings / spikes on the floor, per boss actor. */
const roots = new WeakMap<Actor, Root[]>();

// ------------------------------------------------------------------ art
const PAL = {
  k: '#1f1a24', g: '#37694a', G: '#5f9a4a', l: '#a9d07a', p: '#74538e', P: '#b58ad6',
  m: '#a23e8c', M: '#d86bb5', y: '#fff2a8', o: '#f1a64e', r: '#e4572e', b: '#4a3524',
};

function paint(open: boolean, pulse: number): string[] {
  const rows: string[] = [];
  const c = (SIZE - 1) / 2;
  for (let y = 0; y < SIZE; y++) {
    let row = '';
    for (let x = 0; x < SIZE; x++) {
      const dx = x - c;
      const dy = y - (c + 1);
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      let ch = '.';
      // Roots gripping the floor.
      if (y >= 25 && Math.abs(dx) < 15 - (31 - y) * 0.4 && Math.sin(x * 1.3 + y) > -0.2) ch = (x + y) % 3 === 0 ? 'k' : 'b';
      if (open) {
        const petal = 8.5 + pulse + 5.5 * Math.abs(Math.cos(ang * 3 + 0.5));
        if (r < petal + 1) ch = 'k';
        if (r < petal) ch = Math.sin(ang * 6 + 1) > 0.2 ? 'm' : 'M';
        if (r < petal - 2 && Math.cos(ang * 12) > 0.7) ch = 'p';
        if (r < 7) ch = 'k';
        if (r < 6) ch = 'r';
        if (r < 5) ch = 'o';
        if (r < 3.6 + pulse * 0.5) ch = 'y';
        if (r < 1.5) ch = 'k';
      } else {
        const bud = 11 + pulse * 0.5;
        const thorn = Math.cos(ang * 9) > 0.86;
        if (r < bud + (thorn ? 3.5 : 1)) ch = 'k';
        if (r < bud + (thorn ? 2.5 : 0)) ch = thorn ? 'l' : 'g';
        if (r < bud) {
          const band = Math.sin(ang * 4 + r * 0.55 + pulse);
          ch = band > 0.45 ? 'l' : band > -0.3 ? 'G' : 'g';
          if (Math.sin(ang * 7 - r * 0.9) > 0.9) ch = 'p';
        }
        // A sliver of the parasite's glow shows through the bud.
        if (Math.abs(dx) < 1.2 && Math.abs(dy) < 4 - Math.abs(dx)) ch = pulse > 0 ? 'P' : 'p';
      }
      row += ch;
    }
    rows.push(row);
  }
  return rows;
}
defineSprite(SPRITE, PAL, paint(false, 0), paint(false, 1), paint(true, 0), paint(true, 1));
defineSprite(ROOT_SPRITE, PAL, [
  '.....kk.....',
  '....kllk....',
  '....kGlk....',
  '...kgGlk....',
  '...kgGGk.k..',
  '.k.kgGGkklk.',
  'klkkgGGkgGk.',
  'kGgkgGGgGgk.',
  '.kgGgGGGgk..',
  '..kgGGGgk...',
  '..kgGpGgk...',
  '.kbgGpGgbk..',
  'kbbkgGgkbbk.',
  '.kk.kkkk.kk.',
]);

// ---------------------------------------------------------------- logic
const cx = (a: Actor): number => a.x + a.w / 2;
const cy = (a: Actor): number => a.y + a.h / 2;
const phaseOf = (a: Actor): number => (a.hp > (a.maxHp * 2) / 3 ? 1 : a.hp > a.maxHp / 3 ? 2 : 3);
const isOpen = (a: Actor, g: Game): boolean => Number(a.d.open ?? 0) > g.time;
const listOf = (a: Actor): Root[] => {
  let l = roots.get(a);
  if (!l) {
    l = [];
    roots.set(a, l);
  }
  return l;
};

/** Root warnings and spikes of a bloom right now (read-only view for tests and tools). */
export function d01BloomRoots(a: Actor): readonly { x: number; y: number; t: number; tele: number; live: boolean }[] {
  return listOf(a).map((r) => ({ x: r.x, y: r.y, t: r.t, tele: r.tele, live: r.t >= r.tele && r.t < r.tele + ROOT_LIFE }));
}

/** What the bloom does, in order, by phase. */
const PATTERNS: readonly (readonly string[])[] = [
  [],
  ['roots', 'spores'],
  ['roots', 'spores', 'summon', 'roots', 'spores'],
  ['roots', 'spiral', 'roots', 'spores', 'summon'],
];

function addRoot(a: Actor, x: number, y: number): void {
  // Never under the bloom itself.
  if (Math.abs(x - cx(a)) < a.w / 2 + 4 && Math.abs(y - cy(a)) < a.h / 2 + 4) return;
  listOf(a).push({ x, y, t: 0, tele: ROOT_TELE[phaseOf(a)]! });
}

function rootVolley(a: Actor, g: Game): void {
  const px = g.p.x + PLAYER.hitboxW / 2;
  const py = g.p.y + PLAYER.hitboxH / 2;
  addRoot(a, px, py);
  if (phaseOf(a) >= 2) {
    // Two more, flanking, so standing still next to the first is not safe.
    const ang = g.rand() * Math.PI * 2;
    addRoot(a, px + Math.cos(ang) * 22, py + Math.sin(ang) * 22);
    addRoot(a, px - Math.cos(ang) * 22, py - Math.sin(ang) * 22);
  }
  g.sfx.push('emerge');
}

function minions(a: Actor, g: Game): number {
  let n = 0;
  for (const o of g.actors) if (o.type === 'enemy' && !o.dead && !o.remove && o.room === a.room) n++;
  return n;
}

function closeUp(a: Actor, g: Game): void {
  a.d.open = 0;
  a.d.layers = phaseOf(a) >= 2 ? 2 : 1;
  a.d.wet = g.time + WET_TIME;
  g.sfx.push('shut');
  g.pop(cx(a), a.y - 6, 'text', '#a9d07a', 'REGROWN');
  for (let i = 0; i < 10; i++) g.pop(cx(a), cy(a), 'puff', '#5f9a4a');
}

function nextAttack(a: Actor, g: Game): void {
  const list = PATTERNS[phaseOf(a)]!;
  const i = Number(a.d.step ?? 0) % list.length;
  a.d.step = i + 1;
  a.d.n = 0;
  // Off the hero's screen it only sends roots: their warning opens under him. The rest winds up on its body.
  go(a, inView(a, g) ? list[i]! : 'roots');
}

registerBoss(ID, {
  name: 'Hollow Bloom',
  w: 28,
  h: 26,
  hp: 30,
  ownCap: true,
  init(a) {
    a.solid = true;
    a.d.layers = 1;
    a.d.open = 0;
    a.d.wet = 0;
    a.d.step = 0;
    a.d.n = 0;
    roots.set(a, []);
  },
  update(a, g, dt) {
    const ph = phaseOf(a);
    const open = isOpen(a, g);
    a.d.tele = false;

    // The growth returns when time runs out or the core has taken enough.
    if (Number(a.d.open) > 0 && (!open || Number(a.d.hp0) - a.hp >= OPEN_CAP)) closeUp(a, g);
    a.frame = (isOpen(a, g) ? 2 : 0) + (Math.floor(g.time * 3) % 2);

    // Roots: warn, erupt, wither.
    const list = listOf(a);
    for (const r of list) {
      const before = r.t;
      r.t += dt;
      if (before < r.tele && r.t >= r.tele) {
        g.sfx.push('slam');
        for (let i = 0; i < 4; i++) g.pop(r.x, r.y, 'puff', '#7d6b4f');
      }
      if (r.t >= r.tele && r.t < r.tele + ROOT_LIFE) touch(g, r.x - 6, r.y - 6, 12, 12, 1);
    }
    if (list.some((r) => r.t >= r.tele + ROOT_LIFE)) roots.set(a, list.filter((r) => r.t < r.tele + ROOT_LIFE));

    // Burned open: it reels for a moment before it fights back.
    if (open && g.time - Number(a.d.burnT ?? -9) < (ph === 1 ? 1.5 : 0.8)) {
      a.t -= dt;
      return;
    }

    switch (a.state) {
      case 'sleep':
        if (a.t > 1.2) go(a, 'idle');
        break;
      case 'idle':
        if (a.t > (ph === 1 ? 1.4 : ph === 2 ? 1.1 : 0.8)) nextAttack(a, g);
        break;
      case 'roots': {
        // Volleys aimed at where the hero stands.
        const every = ph === 3 ? 0.6 : 0.9;
        const total = ph === 1 ? 3 : 4;
        if (a.t >= Number(a.d.n) * every) {
          rootVolley(a, g);
          a.d.n = Number(a.d.n) + 1;
          if (Number(a.d.n) >= total) go(a, 'idle');
        }
        break;
      }
      case 'spores':
        a.d.tele = a.t < SPORE_WIND;
        if (a.t >= SPORE_WIND && a.d.n === 0) {
          a.d.n = 1;
          a.d.off = g.rand() * Math.PI;
          ringShots(g, cx(a), cy(a), ph === 1 ? 8 : 10, 45, { kind: 'spore', life: 3, offset: Number(a.d.off) });
          g.sfx.push('burst');
        }
        if (ph >= 2 && a.t >= SPORE_WIND + 0.6 && a.d.n === 1) {
          a.d.n = 2;
          ringShots(g, cx(a), cy(a), 10, 45, { kind: 'spore', life: 3, offset: Number(a.d.off) + Math.PI / 10 });
          g.sfx.push('burst');
        }
        if (a.t >= SPORE_WIND + (ph >= 2 ? 0.7 : 0.1)) go(a, 'idle');
        break;
      case 'spiral':
        // A turning stream of spores: walk with the gap.
        a.d.tele = a.t < SPORE_WIND;
        if (a.t >= SPORE_WIND + Number(a.d.n) * 0.12) {
          const ang = Number(a.d.n) * 0.42;
          for (const k of [0, Math.PI]) g.shoot({ x: cx(a), y: cy(a), vx: Math.cos(ang + k) * 50, vy: Math.sin(ang + k) * 50, dmg: 1, kind: 'spore', life: 2.6 });
          if (Number(a.d.n) % 3 === 0) g.sfx.push('enemy_shot');
          a.d.n = Number(a.d.n) + 1;
          if (Number(a.d.n) >= 24) go(a, 'idle');
        }
        break;
      case 'summon':
        if (minions(a, g) >= MAX_MINIONS) {
          go(a, 'idle');
          break;
        }
        a.d.tele = true;
        if (a.t >= SUMMON_WIND) {
          for (const side of [-1, 1]) {
            if (minions(a, g) >= MAX_MINIONS) break;
            const x = cx(a) + side * 40 - 6;
            const y = cy(a) + 26;
            g.spawn('enemy', x, y, { kind: 'd01_mossling' });
            for (let i = 0; i < 6; i++) g.pop(x + 6, y + 6, 'puff', '#5f9a4a');
          }
          g.sfx.push('emerge');
          go(a, 'idle');
        }
        break;
      default:
        go(a, 'idle');
    }
  },
  spell(a, g, spell) {
    if (spell !== 'flame' || a.state === 'sleep' || a.dead) return;
    // One cast touches the bloom several times: count it once.
    if (a.d.cast === g.time) return;
    a.d.cast = g.time;
    if (isOpen(a, g)) return;
    if (g.time < Number(a.d.wet)) {
      g.pop(cx(a), a.y - 6, 'text', '#abdcd8', 'TOO WET');
      a.d.burnT = g.time;
      return;
    }
    a.d.layers = Number(a.d.layers) - 1;
    // The cast that burns growth never harms the core itself.
    a.d.burnT = g.time;
    g.sfx.push('burn');
    for (let i = 0; i < 12; i++) g.pop(cx(a), cy(a), 'flame', i % 2 ? '#f1a64e' : '#e4572e');
    if (Number(a.d.layers) > 0) {
      g.pop(cx(a), a.y - 6, 'text', '#f1a64e', 'BURNING');
      return;
    }
    a.d.open = g.time + OPEN_TIME[phaseOf(a)]!;
    a.d.hp0 = a.hp;
    g.pop(cx(a), a.y - 6, 'text', '#ffe066', 'EXPOSED');
  },
  hit(a, g) {
    if (a.state !== 'sleep' && isOpen(a, g) && a.d.burnT !== g.time) return false;
    if (a.d.burnT !== g.time) {
      g.sfx.push('clang');
      g.pop(cx(a), a.y, 'spark', '#a9d07a');
    }
    return true;
  },
  draw(a, g, d) {
    const list = listOf(a);
    if (!a.dead) {
      for (const r of list) {
        if (r.t < r.tele) {
          // Cracks spreading on the floor where a root will break through.
          const k = r.t / r.tele;
          const blink = Math.floor(g.time * 14) % 2 === 0;
          d.rect(r.x - 6 * k, r.y - 1, 12 * k, 2, '#1f1a24', 0.8);
          d.rect(r.x - 1, r.y - 5 * k, 2, 10 * k, '#1f1a24', 0.8);
          d.rect(r.x - 7, r.y - 7, 14, 14, blink ? '#e4572e' : '#74538e', 0.18 + 0.3 * k);
        }
      }
    }
    if (!a.dead) {
      const x = cx(a) - SIZE / 2;
      const y = a.y + a.h - SIZE + 3;
      const open = isOpen(a, g);
      const blink = a.d.tele === true && Math.floor(g.time * 12) % 2 === 0;
      d.sprite(SPRITE, a.frame, x, y, { flash: a.flash > 0 || blink });
      if (!open) {
        // Extra layer of growth (phases 2-3) and the wet sheen of new growth.
        const wet = g.time < Number(a.d.wet);
        const n = Number(a.d.layers) >= 2 ? 10 : wet ? 6 : 0;
        for (let i = 0; i < n; i++) {
          const ang = (i / n) * Math.PI * 2 + g.time * 0.6;
          d.rect(cx(a) + Math.cos(ang) * 15 - 1, cy(a) - 2 + Math.sin(ang) * 14 - 1, 3, 3, wet ? '#abdcd8' : '#a9d07a');
        }
      } else {
        // Time left before the growth returns.
        const left = Math.max(0, Number(a.d.open) - g.time) / OPEN_TIME[phaseOf(a)]!;
        const cap = Math.max(0, 1 - (Number(a.d.hp0) - a.hp) / OPEN_CAP);
        d.rect(cx(a) - 10, a.y - 5, 20 * Math.min(left, cap), 2, '#ffe066');
      }
      for (const r of list) if (r.t >= r.tele) d.sprite(ROOT_SPRITE, 0, r.x - 6, r.y - 9);
    }
  },
});
