// D08 Fractured Temple: the two fights, checked the hard way.
//  * Nothing but the intended opening hurts the two (blows, bolts and every
//    spell are tried through g.hitActor AND through real button presses).
//  * A scripted player with 3 hearts, no relics and no rings wins each fight
//    with real inputs only (walk, wand, Echo), taking real damage.
//  * Every warning lasts at least 0.6 s, every state ends, and no single hit
//    takes more than 2 of the 6 half-hearts.
// Run `npm run build:maps` first (reads public/maps).

import { within } from '../src/game/foes/shapes';
import { marksOf } from '../src/game/foes/table';
import { beforeAll, describe, expect, it } from 'vitest';
import { PLAYER, SIM_DT } from '../src/core/config';
import type { Action } from '../src/core/input';
import { TERRAIN, type GameMap } from '../src/core/mapFormat';
import { acquireSpell, hasSpell } from '../src/core/progression';
import { CHOIR, copiesOf } from '../src/game/bosses/d08_choirmaster';
import { KEEPER, keeperStage, lidDown, looks } from '../src/game/bosses/d08_veilkeeper';
import { VAELKOR, vaelkorOpen, vaelkorPhase } from '../src/game/bosses/vaelkor';
import { strikeBox } from '../src/game/echo';
import { FACE, type Game } from '../src/game/game';
import type { Actor, Hit } from '../src/game/types';
import { shippedMaps, sim, takeTablet, type Sim } from './helpers';

const OTHER_SPELLS = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink'];

let maps: Map<string, GameMap>;
beforeAll(() => {
  maps = shippedMaps();
});

/** A fight in its real room; the hero stands so many pixels from the middle of the guardian. */
function boot(boss: string, spells: string[], dx = 0, dy = 48): { s: Sim; g: Game; a: Actor } {
  const map = [...maps.values()].find((m) => m.entities.some((e) => e.type === 'boss' && e.props.boss === boss))!;
  const s = sim(maps, map.id, map.entities.find((e) => e.type === 'spawn')!.id);
  const g = s.g;
  for (const sp of spells) g.save.progress = acquireSpell(g.save.progress, sp);
  expect(g.save.hp).toBe(6);
  expect(g.save.rings.length).toBe(0);
  expect(g.relics).toBe(0);
  const a = g.actors.find((o) => o.type === 'boss')!;
  g.p.x = a.x + a.w / 2 + dx - PLAYER.hitboxW / 2;
  g.p.y = a.y + a.h / 2 + dy - PLAYER.hitboxH / 2;
  s.step(40);
  expect(g.boss).toBe(a);
  return { s, g, a };
}

/** Every kind of attack the player owns, straight at the actor. Returns true when any of them did damage. */
function tryEverything(g: Game, a: Actor, spells: string[]): boolean {
  const before = a.hp;
  const hits: Hit[] = [
    { dmg: 4, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'hero' },
    { dmg: 4, kx: 0, ky: 0, spell: null, kind: 'melee' },
    { dmg: 2, kx: 0, ky: 0, spell: null, kind: 'ranged' },
    ...spells.map((sp): Hit => ({ dmg: 4, kx: 0, ky: 0, spell: sp, kind: 'spell' })),
  ];
  for (const h of hits) {
    a.inv = 0;
    g.hitActor(a, h);
  }
  return a.hp < before || a.dead;
}

/** Stand next to the actor, face it and press a real button. */
function pressAt(s: Sim, a: Actor, button: Action, spell = ''): void {
  const g = s.g;
  g.p.x = a.x + a.w / 2 - PLAYER.hitboxW / 2;
  g.p.y = a.y + a.h + 2;
  g.p.facing = 'up';
  g.p.kx = g.p.ky = 0;
  g.p.cd = {};
  g.p.inv = 999;
  if (spell !== '') g.save.spell = spell;
  a.inv = 0;
  s.step(1, { x: 0, y: 0 }, [button]);
  s.step(1);
}

// ------------------------------------------------------------ scripted player
interface Threat { (x: number, y: number, t: number): number }

/** Pick the walking direction (8 ways or stand) with the least danger over the next 0.6 s. */
function steer(g: Game, goalX: number, goalY: number, want: number, threat: Threat): { x: number; y: number } {
  const p = g.p;
  let best = { x: 0, y: 0 };
  let bestCost = Infinity;
  const safe = p.inv > 0.3;
  for (let i = 0; i < 9; i++) {
    const ang = (i * Math.PI) / 4;
    const dx = i === 8 ? 0 : Math.cos(ang);
    const dy = i === 8 ? 0 : Math.sin(ang);
    let x = p.x;
    let y = p.y;
    let cost = 0;
    for (let k = 1; k <= 12; k++) {
      const t = k * 0.05;
      const nx = x + dx * 64 * 0.05;
      const ny = y + dy * 64 * 0.05;
      if (!g.blocked(nx, ny, PLAYER.hitboxW, PLAYER.hitboxH, 'player')) {
        x = nx;
        y = ny;
      } else cost += 0.4;
      const cx = x + PLAYER.hitboxW / 2;
      const cy = y + PLAYER.hitboxH / 2;
      const k0 = g.terrainAtPx(cx, cy);
      if (k0 === TERRAIN.pit || k0 === TERRAIN.lava) cost += 40;
      if (safe && t < p.inv) continue;
      const soon = 1.4 - t;
      for (const sh of g.shots) {
        if (sh.team !== 'enemy' || sh.life < t) continue;
        const sx = sh.x + sh.vx * t;
        const sy = sh.y + sh.vy * t;
        if (Math.abs(sx - cx) < PLAYER.hitboxW / 2 + sh.r + 3 && Math.abs(sy - cy) < PLAYER.hitboxH / 2 + sh.r + 3) cost += 100 * soon;
      }
      for (const o of g.actors) {
        if (o.type !== 'enemy' || o.dead || o.off) continue;
        // He sees the marks on the floor of whoever warns.
        for (const m of marksOf(o, g)) if (within(m.shape, cx - m.shape.x, cy - m.shape.y, 5)) cost += 100 * soon;
        if (Math.abs(o.x + o.w / 2 - cx) < 14 && Math.abs(o.y + o.h / 2 - cy) < 13) cost += 60 * soon;
      }
      cost += threat(x, y, t) * soon;
    }
    const d = Math.hypot(x + PLAYER.hitboxW / 2 - goalX, y + PLAYER.hitboxH / 2 - goalY);
    cost += Math.abs(d - want) * 0.08;
    if (cost < bestCost - 1e-9) {
      bestCost = cost;
      best = { x: dx, y: dy };
    }
  }
  return best;
}

const overlaps = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

/** Would a melee swing in the given facing reach the actor right now? */
function swingHits(g: Game, a: Actor, f: { x: number; y: number }): boolean {
  const cx = g.p.x + PLAYER.hitboxW / 2;
  const cy = g.p.y + PLAYER.hitboxH / 2;
  return overlaps(cx + f.x * 12 - 9 + 1, cy + f.y * 12 - 9 - 2 + 1, 16, 16, a.x, a.y, a.w, a.h);
}
const FACES = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } } as const;

interface Fight {
  frames: number;
  won: boolean;
  died: boolean;
  hpLeft: number;
  hits: number;
  worstHit: number;
  casts: number;
  log: string[];
}
type Move = { x: number; y: number };
/** What he does this frame. */
type Brain = (g: Game, a: Actor) => { move: Move; button?: Action };

const middle = (o: { x: number; y: number; w: number; h: number }): Move => ({ x: o.x + o.w / 2, y: o.y + o.h / 2 });
const him = (g: Game): Move => ({ x: g.p.x + PLAYER.hitboxW / 2, y: g.p.y + PLAYER.hitboxH / 2 });
const far = (p: Move, q: Move): number => Math.hypot(p.x - q.x, p.y - q.y);

/** Strike it if it is in reach, else turn to it, else nothing. */
function strikeAt(g: Game, a: Actor): { move: Move; button?: Action } | null {
  if ((g.p.cd.melee ?? 0) > 0) return null;
  if (swingHits(g, a, FACE[g.p.facing])) return { move: { x: 0, y: 0 }, button: 'melee' };
  const f = Object.values(FACES).find((v) => swingHits(g, a, v));
  return f ? { move: f } : null;
}

function fight(s: Sim, a: Actor, brain: Brain, seconds: number): Fight {
  const g = s.g;
  const out: Fight = { frames: 0, won: false, died: false, hpLeft: g.save.hp, hits: 0, worstHit: 0, casts: 0, log: [] };
  let lastHeld: Action | null = null;
  let hp = g.save.hp;
  for (let f = 0; f < seconds * 60 && !a.dead; f++) {
    out.frames = f;
    if (g.mode !== 'play') {
      out.died = true;
      break;
    }
    const act = brain(g, a);
    const { move } = act;
    const want = act.button;
    const button: Action | null = want !== undefined && want !== lastHeld ? want : null; // needs a fresh press
    const echo = g.echo;
    s.input.update({ move, held: new Set(button ? [button] : []) });
    g.update(SIM_DT, s.input);
    lastHeld = button;
    if (g.echo && g.echo !== echo) out.casts++;
    if (g.save.hp < hp) {
      out.hits++;
      out.worstHit = Math.max(out.worstHit, hp - g.save.hp);
      out.log.push(`${(f / 60).toFixed(1)}s -${hp - g.save.hp} (${a.state})`);
    }
    hp = g.save.hp;
    expect(Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(a.hp), 'boss numbers stay finite').toBe(true);
    expect(Number.isFinite(g.p.x) && Number.isFinite(g.p.y)).toBe(true);
  }
  out.won = a.dead;
  out.hpLeft = g.save.hp;
  return out;
}

/** How long each state lasted, shortest and longest. */
class Times {
  shortest: Record<string, number> = {};
  longest: Record<string, number> = {};
  private prev = '';
  private t = 0;
  /** The next state does not count: the test has set it. */
  forget(): void {
    this.prev = '';
  }
  watch(a: Actor): void {
    if (a.state !== this.prev) {
      if (this.prev !== '') {
        this.shortest[this.prev] = Math.min(this.shortest[this.prev] ?? Infinity, this.t);
        this.longest[this.prev] = Math.max(this.longest[this.prev] ?? 0, this.t);
      }
      this.prev = a.state;
    }
    this.t = a.t;
    expect(a.t, `stuck in ${a.state}`).toBeLessThan(12);
  }
}

// ---------------------------------------------------------------- miniboss
/** The strips its blows will run along. */
const lanes = (a: Actor): Threat => {
  const from = [{ x: a.x, y: a.y, f: a.facing }, ...copiesOf(a)];
  return (x, y) => {
    if (a.state !== 'raise') return 0;
    let c = 0;
    for (const o of from) {
      const f = FACE[o.f];
      const px = x + PLAYER.hitboxW / 2 - o.x - a.w / 2;
      const py = y + PLAYER.hitboxH / 2 - o.y - a.h / 2;
      const along = px * f.x + py * f.y;
      if (along > -4 && along < CHOIR.reach + 12 && Math.abs(px * f.y - py * f.x) < 14) c += 60;
    }
    return c;
  };
};
const choirBrain: Brain = (g, a) => {
  const m = middle(a);
  if (a.state === 'spent') return strikeAt(g, a) ?? { move: steer(g, m.x, m.y, 13, () => 0) };
  return { move: steer(g, m.x, m.y, 40, lanes(a)) };
};

// ---------------------------------------------------------------- guardian
/** He knows the one law: whoever it looks at cannot hurt it. */
const keeperBrain: Brain = (g, a) => {
  const m = middle(a);
  const h = him(g);
  const rings: { x: number; y: number }[] = a.state === 'ring' || a.state === 'close' ? [{ x: Number(a.d.cx), y: Number(a.d.cy) }, ...(a.d.two === true ? [{ x: Number(a.d.ex), y: Number(a.d.ey) }] : [])] : [];
  const threat: Threat = (x, y) => {
    const cx = x + PLAYER.hitboxW / 2;
    const cy = y + PLAYER.hitboxH / 2;
    let c = 0;
    for (const r of rings) if (Math.hypot(cx - r.x, cy - r.y) < KEEPER.ringR + 7) c += 90;
    if (a.state === 'line' || a.state === 'light') {
      const f = { x: Math.cos(Number(a.d.look)), y: Math.sin(Number(a.d.look)) };
      if ((cx - m.x) * f.x + (cy - m.y) * f.y > 0 && Math.abs((cx - m.x) * f.y - (cy - m.y) * f.x) < 14) c += 90;
    }
    return c;
  };
  const mite = g.actors.find((o) => o.type === 'enemy' && !o.dead && !o.off && o.room === a.room && far(middle(o), h) < 34);
  if (mite && a.state !== 'open') return strikeAt(g, mite) ?? { move: steer(g, middle(mite).x, middle(mite).y, 15, threat) };
  if (a.state === 'open') return strikeAt(g, a) ?? { move: steer(g, m.x, m.y, 17, threat) };
  if (lidDown(a)) return { move: steer(g, m.x, m.y, 52, threat) };
  const e = g.echo;
  const ready = (g.p.cd.echo ?? 0) <= 0;
  if (keeperStage(a) < 3) {
    const seen = e ? { x: e.x + PLAYER.hitboxW / 2, y: e.y + PLAYER.hitboxH / 2 } : null;
    // (One that has done no good for a while he takes along.)
    if (!seen || far(seen, m) > 90 || (e!.t > 7 && a.d.who === 0)) {
      // It is on its way to him: he leaves an echo that looks at it.
      const d = far(m, h);
      const f = FACE[g.p.facing];
      const ahead = ((m.x - h.x) * f.x + (m.y - h.y) * f.y) / d;
      if (rings.length === 0 && ready && d > 30 && d < 70 && a.state !== 'line' && a.state !== 'light') {
        if (ahead > 0.85) return { move: { x: 0, y: 0 }, button: 'spell' };
        return { move: Math.abs(m.x - h.x) > Math.abs(m.y - h.y) ? { x: Math.sign(m.x - h.x), y: 0 } : { x: 0, y: Math.sign(m.y - h.y) } };
      }
      return { move: steer(g, m.x, m.y, 46, threat) };
    }
    // Round behind it.
    const look = Number(a.d.look);
    const off = Math.abs(Math.atan2(Math.sin(Math.atan2(h.y - m.y, h.x - m.x) - look), Math.cos(Math.atan2(h.y - m.y, h.x - m.x) - look)));
    if (a.d.who === 1 && off > KEEPER.behind + 0.1) {
      const hit = strikeAt(g, a);
      if (hit) return hit;
    } else if (a.d.who === 0 && far(seen, m) < 28 && far(h, m) < 60) {
      // It looks at him and the echo stands at its back: he strikes the air.
      if ((g.p.cd.melee ?? 0) <= 0) return { move: steer(g, m.x, m.y, 40, threat), button: 'melee' };
    }
    const side = { x: m.x - Math.cos(look) * 20, y: m.y - Math.sin(look) * 20 };
    if (a.d.who === 1) {
      // (Not through it: round the side he is on.)
      const cross = Math.cos(look) * (h.y - m.y) - Math.sin(look) * (h.x - m.x) > 0 ? 1 : -1;
      const by = off < 1.9 ? { x: m.x - Math.sin(look) * cross * 34, y: m.y + Math.cos(look) * cross * 34 } : side;
      return { move: steer(g, by.x, by.y, 0, threat) };
    }
    return { move: steer(g, m.x, m.y, 46, threat) };
  }
  // Two looks: get it between the two of them.
  if (e) {
    const f = FACE[e.facing];
    const c = { x: e.x + PLAYER.hitboxW / 2, y: e.y + PLAYER.hitboxH / 2 };
    const goal = { x: c.x + f.x * 48, y: c.y + f.y * 48 };
    const toIt = (m.x - c.x) * f.x + (m.y - c.y) * f.y;
    if ((a.state === 'hang' || a.state === 'close') && toIt > 10 && far(h, m) < 34) {
      const hit = strikeAt(g, a);
      if (hit) return hit;
    }
    return { move: steer(g, goal.x, goal.y, 0, threat) };
  }
  const f = FACE[g.p.facing];
  const free = !g.blocked(g.p.x + f.x * 30, g.p.y + f.y * 30, PLAYER.hitboxW, PLAYER.hitboxH, 'player') && !g.blocked(g.p.x + f.x * 52, g.p.y + f.y * 52, PLAYER.hitboxW, PLAYER.hitboxH, 'player');
  if (ready && free && rings.length === 0) return { move: { x: 0, y: 0 }, button: 'spell' };
  const r = g.rooms.find((o) => o.id === a.room)!;
  return { move: rings.length === 0 ? steer(g, r.x + r.w / 2, r.y + r.h / 2, 0, threat) : steer(g, m.x, m.y, 50, threat) };
};

// ------------------------------------------------------------- the last fight
/** Vaelkor's last stage: an echo at one hand, he himself at the other, and strike. */
const handsBrain: Brain = (g, a) => {
  const m = middle(a);
  const h = him(g);
  const threat: Threat = (x, y) => {
    let c = 0;
    const px = x + PLAYER.hitboxW / 2;
    const py = y + PLAYER.hitboxH / 2;
    if (Math.abs(px - m.x) < 15 && Math.abs(py - m.y) < 15) c += 60;
    const kind = String(a.d.kind ?? '');
    if (((a.state === 'tele' && a.t > 0.3 && kind === 'cross') || a.state === 'beam') && (Math.abs(px - m.x) < 12 || Math.abs(py - m.y) < 11)) c += 80;
    if (((a.state === 'tele' && kind === 'cage') || a.state === 'cage') && a.d.cgEcho !== true && Math.abs(px - Number(a.d.cgx)) < 47 && Math.abs(py - Number(a.d.cgy)) < 47) c += 40;
    return c;
  };
  if (vaelkorOpen(a, g)) return strikeAt(g, a) ?? { move: steer(g, m.x, m.y, 15, threat) };
  // His walls rise round him: out, the shortest way there is, before they stand.
  if (((a.state === 'tele' && a.d.kind === 'cage') || a.state === 'cage') && a.d.cgEcho !== true) {
    const dx = h.x - Number(a.d.cgx);
    const dy = h.y - Number(a.d.cgy);
    if (Math.abs(dx) < 50 && Math.abs(dy) < 50) {
      const ways = Object.values(FACES).filter((v) => !g.blocked(g.p.x + v.x * 30, g.p.y + v.y * 30, PLAYER.hitboxW, PLAYER.hitboxH, 'player'));
      const cost = (v: Move): number => 50 - (dx * v.x + dy * v.y) + (Math.hypot(h.x + v.x * 30 - m.x, h.y + v.y * 30 - m.y) < 24 ? 60 : 0);
      ways.sort((v, w) => cost(v) - cost(w));
      if (ways[0]) return { move: ways[0] };
    }
  }
  const hs = ['vk_hand_a', 'vk_hand_b'].map((id) => g.actor(id));
  const [p, q] = hs;
  if (!p || !q || p.remove || q.remove) return { move: steer(g, m.x, m.y, 60, threat) };
  const e = g.echo;
  const at = e ? strikeBox(middle({ ...e, w: PLAYER.hitboxW, h: PLAYER.hitboxH }), FACE[e.facing]) : null;
  const held = at ? hs.find((o) => overlaps(at.x + 1, at.y + 1, at.w - 2, at.h - 2, o!.x, o!.y, o!.w, o!.h)) : undefined;
  if (held) {
    const other = held === p ? q : p;
    if (swingHits(g, other, FACE[g.p.facing])) return (g.p.cd.melee ?? 0) > 0 ? { move: { x: 0, y: 0 } } : { move: { x: 0, y: 0 }, button: 'melee' };
    const f = Object.values(FACES).find((v) => swingHits(g, other, v));
    return { move: f ?? steer(g, middle(other).x, middle(other).y + 14, 0, threat) };
  }
  // The nearer hand first. (There he waits until the wand is ready.)
  const near = far(middle(p), h) < far(middle(q), h) ? p : q;
  if (swingHits(g, near, FACE[g.p.facing])) return (g.p.cd.echo ?? 0) > 0 ? { move: steer(g, middle(near).x, middle(near).y + 14, 0, threat) } : { move: { x: 0, y: 0 }, button: 'spell' };
  const f = Object.values(FACES).find((v) => swingHits(g, near, v));
  return { move: f ?? steer(g, middle(near).x, middle(near).y + 14, 0, threat) };
};

/** Every echo he leaves is that of a hero on his last half heart: it breaks at the first touch. */
const frail = (brain: Brain): Brain => (g, a) => {
  if (g.echo && g.echo.maxHp !== 1) g.echo.hp = g.echo.maxHp = 1;
  return brain(g, a);
};
const count = (g: Game): { broken: number } => {
  const out = { broken: 0 };
  const emit = g.emit.bind(g);
  g.emit = (name, x, y, more) => { if (name === 'echo_gone' && more?.kind === 'broken') out.broken++; emit(name, x, y, more); };
  return out;
};

describe('the fights built on Echo, for a hero whose echo has one half heart', () => {
  /** Vaelkor at the beginning of his last stage. */
  function last(seed: number): ReturnType<typeof boot> {
    const w = boot('vaelkor', ['echo'], 0, 70);
    const { s, g, a } = w;
    s.skipText();
    for (let i = 0; i < 400 && a.state === 'sleep'; i++) { g.p.inv = 9; s.step(1); }
    g.save.spell = 'echo';
    for (let i = 0; i < seed; i++) g.rand();
    a.d.ph = 3;
    a.state = 'idle';
    a.d.open = g.time + 5;
    a.hp = VAELKOR.hp - 3 * VAELKOR.phaseHp + 1;
    a.inv = 0;
    g.hitActor(a, { dmg: 4, kx: 0, ky: 0, spell: null, kind: 'melee' });
    expect(vaelkorPhase(a)).toBe(4);
    g.p.inv = 0;
    return w;
  }
  it('Veilkeeper: won with three hearts and nothing but such echoes, in at least six of eight runs', () => {
    const lines: string[] = [];
    let won = 0;
    for (let seed = 0; seed < 8; seed++) {
      const { s, g, a } = boot('d08_veilkeeper', ['echo']);
      g.save.spell = 'echo';
      for (let i = 0; i < seed; i++) g.rand();
      const n = count(g);
      const r = fight(s, a, frail(keeperBrain), 240);
      lines.push(`${r.won ? 'won' : 'LOST'} in ${(r.frames / 60).toFixed(1)} s, hp left ${r.hpLeft}/6, echoes ${r.casts}, broken ${n.broken}`);
      if (r.won) won++;
      // (It really is so: they do break.)
      expect(n.broken).toBeGreaterThan(0);
    }
    expect(won, lines.join(' | ')).toBeGreaterThanOrEqual(6);
    console.log(`[frail] Veilkeeper: ${lines.join(' | ')}`);
  });
  it('Vaelkor, last stage: won with three hearts and nothing but such echoes, without Blink, in at least six of eight runs', () => {
    const lines: string[] = [];
    let won = 0;
    for (let seed = 0; seed < 8; seed++) {
      const { s, g, a } = last(seed);
      const n = count(g);
      const r = fight(s, a, frail(handsBrain), 240);
      lines.push(`${r.won ? 'won' : 'LOST'} in ${(r.frames / 60).toFixed(1)} s, hp left ${r.hpLeft}/6, echoes ${r.casts}, broken ${n.broken}`);
      if (r.won) won++;
      // (It really is so: they do break.)
      expect(n.broken).toBeGreaterThan(0);
    }
    expect(won, lines.join(' | ')).toBeGreaterThanOrEqual(6);
    console.log(`[frail] Vaelkor: ${lines.join(' | ')}`);
  });
  it('Vaelkor walls in an echo with one half heart: they do not nibble it away, it breaks when they meet, and he is open', () => {
    const { s, g, a } = last(0);
    for (let i = 0; i < 400 && a.state !== 'idle'; i++) { g.p.inv = 9; s.step(1); }
    g.shots = [];
    g.save.hp = 1;
    s.place(Math.floor(a.homeX / 16) - 4, Math.floor(a.homeY / 16) + 10);
    g.p.cd = {};
    s.press('spell');
    expect(g.echo!.hp).toBe(1);
    g.p.x += 90;
    a.d.atk = 0;
    a.d.wise = false;
    a.d.lock = 0;
    a.d.left = 0;
    a.t = 0;
    let shutAt = 0;
    for (let i = 0; i < 600 && g.echo; i++) { g.p.inv = 9; g.shots = []; s.step(1); if (a.state === 'cage') shutAt = a.t; }
    expect(shutAt).toBeGreaterThan(1.5);
    expect(vaelkorOpen(a, g)).toBe(true);
  });
  // (With an echo that nothing can hurt these same two players won 7 and 6 of twelve, with one that breaks 6 and 5.)
  it('one heart, real damage, the echoes that go with it: a player of no great skill wins each of them a third of the time', () => {
    for (const [name, make, brain] of [['Veilkeeper', () => boot('d08_veilkeeper', ['echo']), keeperBrain], ['Vaelkor, last stage', () => last(0), handsBrain]] as const) {
      let won = 0;
      const lines: string[] = [];
      for (let seed = 0; seed < 12; seed++) {
        const { s, g, a } = make();
        g.save.spell = 'echo';
        g.save.hp = 2;
        for (let i = 0; i < seed; i++) g.rand();
        const r = fight(s, a, brain, 240);
        if (r.won) won++;
        lines.push(`${r.won ? 'won' : 'lost'} ${(r.frames / 60).toFixed(0)}s (${a.hp})`);
      }
      console.log(`[one heart] ${name}: ${won}/12 ${lines.join(' | ')}`);
      expect(won, name).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('D08 fights: the Choirmaster', () => {
  const ID = 'd08_choirmaster';

  it('nothing hurts it but when it is spent, and then the plain wand is enough', () => {
    const { s, g, a } = boot(ID, [...OTHER_SPELLS, 'echo']);
    let openHits = 0;
    const seen = new Set<string>();
    for (let f = 0; f < 45 * 60; f++) {
      g.p.inv = 999;
      s.step(1);
      seen.add(a.state);
      if (a.state !== 'spent') {
        expect(tryEverything(g, a, [...OTHER_SPELLS, 'echo']), `hurt while ${a.state}`).toBe(false);
        if (f % 45 === 0) {
          const hp = a.hp;
          pressAt(s, a, 'melee');
          pressAt(s, a, 'ranged');
          pressAt(s, a, 'spell', OTHER_SPELLS[(f / 45) % OTHER_SPELLS.length]!);
          if ((a.state as string) !== 'spent') expect(a.hp, `real press while ${a.state}`).toBe(hp);
          g.shots = g.shots.filter((x) => x.team !== 'player');
        }
      } else if (f % 30 === 0 && a.hp > 6) {
        const hp = a.hp;
        a.inv = 0;
        // (Once it has lost a quarter of its health in one opening it braces, and the next blows glance off.)
        const braced = g.bossBraced(a);
        g.hitActor(a, { dmg: 2, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'hero' });
        expect(a.hp).toBe(braced ? hp : hp - 2);
        if (!braced) openHits++;
      }
    }
    expect(openHits).toBeGreaterThan(5);
    expect([...seen].sort()).toEqual(['peel', 'raise', 'sleep', 'spent', 'strike']);
    expect(a.dead).toBe(false);
  });

  it('its copies strike when it strikes: one in stage 1, two later, and none outlives the round', () => {
    const { s, g, a } = boot(ID, []);
    const most: number[] = [];
    let swapped = 0;
    for (const hp of [28, 16, 8]) {
      a.hp = hp;
      // (From the next round on.)
      for (let f = 0; f < 900 && a.state !== 'spent'; f++) { g.p.inv = 999; s.step(1); }
      let n = 0;
      let before = a.state;
      let where = { x: a.x, y: a.y };
      for (let f = 0; f < 16 * 60; f++) {
        g.p.inv = 999;
        const old = g.shots.length;
        s.step(1);
        if (a.state === 'strike' && before === 'raise') {
          // All in one tick, each from its own place.
          expect(g.shots.length - old).toBe(copiesOf(a).length + 1);
          expect(new Set(g.shots.map((o) => `${o.x},${o.y}`)).size).toBe(g.shots.length);
          n = Math.max(n, copiesOf(a).length);
        }
        if (a.state === 'raise' && before === 'raise' && Math.hypot(a.x - where.x, a.y - where.y) > 8) swapped++;
        if (a.state === 'spent') expect(copiesOf(a).length).toBe(0);
        where = { x: a.x, y: a.y };
        before = a.state;
      }
      most.push(n);
      if (hp > 9) expect(swapped, 'changes places only in stage 3').toBe(0);
    }
    expect(most).toEqual([1, 2, 2]);
    expect(swapped).toBeGreaterThan(0);
  });

  it('it warns for at least 0.6 s, rests long enough, and every state ends', () => {
    const { s, g, a } = boot(ID, []);
    const times = new Times();
    for (const hp of [28, 15, 6]) {
      a.hp = hp;
      for (let f = 0; f < 25 * 60; f++) {
        g.p.inv = 999;
        s.step(1);
        times.watch(a);
      }
    }
    expect(times.shortest.raise).toBeGreaterThanOrEqual(0.6);
    expect(times.shortest.spent).toBeGreaterThanOrEqual(1.3);
    expect(times.longest.spent).toBeLessThan(2);
  });

  it('Lightning keeps it down longer, once in an opening', () => {
    const { s, g, a } = boot(ID, ['lightning']);
    for (let f = 0; f < 900 && a.state !== 'spent'; f++) { g.p.inv = 999; s.step(1); }
    const bolt: Hit = { dmg: 1, kx: 0, ky: 0, spell: 'lightning', kind: 'spell' };
    g.hitActor(a, bolt);
    g.hitActor(a, bolt);
    let t = 0;
    for (; a.state === 'spent' && t < 600; t++) { g.p.inv = 999; s.step(1); }
    expect(t / 60).toBeGreaterThan(CHOIR.spent[0] + CHOIR.daze - 0.1);
    expect(t / 60).toBeLessThan(CHOIR.spent[0] + CHOIR.daze + 0.2);
  });

  it('a scripted player with 3 hearts and only the wand wins within 3 minutes, and the tablet has Echo for him then', () => {
    const lines: string[] = [];
    // Several random streams, so the result does not hang on one lucky sequence.
    for (let seed = 0; seed < 5; seed++) {
      const { s, g, a } = boot(ID, [], 0, 40);
      for (let i = 0; i < seed; i++) g.rand();
      const r = fight(s, a, choirBrain, 180);
      lines.push(`${r.won ? 'won' : 'LOST'} in ${(r.frames / 60).toFixed(1)} s, hp left ${r.hpLeft}/6, hits ${r.hits}`);
      expect(r.died, `seed ${seed}: ${r.log.join(', ')}`).toBe(false);
      expect(r.won, `seed ${seed}`).toBe(true);
      expect(r.worstHit).toBeLessThanOrEqual(2);
      s.skipText();
      expect(hasSpell(g.save.progress, 'echo')).toBe(false);
      takeTablet(s, 'echo');
      expect(g.flags.has('d08.miniboss')).toBe(true);
    }
    console.log(`[d08 fights] Choirmaster: ${lines.join(' | ')}`);
  });

  it('one heart, real damage: the same player wins a third of the time (he has no echo yet, so its health is nothing to him)', () => {
    let won = 0;
    const lines: string[] = [];
    for (let seed = 0; seed < 12; seed++) {
      const { s, g, a } = boot(ID, []);
      g.save.hp = 2;
      for (let i = 0; i < seed; i++) g.rand();
      const r = fight(s, a, choirBrain, 180);
      if (r.won) won++;
      lines.push(`${r.won ? 'won' : 'lost'} ${(r.frames / 60).toFixed(0)}s (${a.hp})`);
    }
    console.log(`[one heart] Choirmaster: ${won}/12 ${lines.join(' | ')}`);
    expect(won).toBeGreaterThanOrEqual(4);
  });
});

describe('D08 fights: the Veilkeeper', () => {
  const ID = 'd08_veilkeeper';
  /** Leave an echo at a place, looking some way, with a real cast. */
  function leave(s: Sim, x: number, y: number, f: 'up' | 'down' | 'left' | 'right'): void {
    const g = s.g;
    g.p.x = x - PLAYER.hitboxW / 2;
    g.p.y = y - PLAYER.hitboxH / 2;
    g.p.facing = f;
    g.p.cd = {};
    g.save.spell = 'echo';
    s.press('spell');
    expect(g.echo).not.toBeNull();
  }
  const stand = (g: Game, x: number, y: number, f: 'up' | 'down' | 'left' | 'right'): void => {
    g.p.x = x - PLAYER.hitboxW / 2;
    g.p.y = y - PLAYER.hitboxH / 2;
    g.p.facing = f;
    g.p.kx = g.p.ky = 0;
  };
  /** Start it in a state of its own at a health. */
  function set(a: Actor, hp: number, state = 'seek'): void {
    a.hp = hp;
    a.state = state;
    a.t = 0;
    a.inv = 0;
    a.d.angry = 0;
    a.d.took = 0;
    a.d.over = 0;
  }

  it('without Echo nothing reaches it: a minute of blows, bolts, spins and all other spells, in every stage', () => {
    for (const hp of [60, 40, 20]) {
      const { s, g, a } = boot(ID, OTHER_SPELLS);
      set(a, hp);
      const seen = new Set<string>();
      let shots = 0;
      for (let f = 0; f < 60 * 60; f++) {
        g.p.inv = 999;
        s.step(1);
        seen.add(a.state);
        shots = Math.max(shots, g.shots.filter((x) => x.team === 'enemy').length);
        if (f % 7 === 0) expect(tryEverything(g, a, OTHER_SPELLS), `hurt while ${a.state}`).toBe(false);
        if (f % 40 === 0) {
          pressAt(s, a, 'melee');
          pressAt(s, a, 'ranged');
          pressAt(s, a, 'spell', OTHER_SPELLS[(f / 40) % OTHER_SPELLS.length]!);
        }
        if (f % 200 === 0) {
          // Blink right through it, and strike at once.
          stand(g, a.x + 10, a.y + 36, 'up');
          g.save.spell = 'blink';
          g.p.cd = {};
          s.step(1, { x: 0, y: 0 }, ['spell']);
          s.step(1, { x: 0, y: 1 });
          s.step(1, { x: 0, y: 0 }, ['melee']);
        }
      }
      expect(a.hp, `stage ${keeperStage(a)}`).toBe(hp);
      // (Telekinesis must not keep it still: it goes on attacking all the while.)
      expect(seen.has('ring'), 'closes its ring').toBe(true);
      expect(shots).toBeGreaterThan(0);
    }
  });

  it('while it looks at him it never lets him out of its look, however he runs, rolls or blinks', () => {
    const { s, g, a } = boot(ID, ['blink']);
    set(a, 60);
    s.step(40);
    for (let f = 0; f < 1200; f++) {
      g.p.inv = 999;
      const an = f / 12;
      s.step(1, { x: Math.cos(an), y: Math.sin(an) }, f % 40 === 0 ? ['dodge'] : f % 40 === 20 ? ['spell'] : []);
      if (lidDown(a) || a.state === 'light' || a.state === 'line') continue;
      const h = him(g);
      const m = middle(a);
      const d = Math.atan2(h.y - m.y, h.x - m.x) - looks(a, g)[0]!;
      expect(Math.abs(Math.atan2(Math.sin(d), Math.cos(d)))).toBeLessThan(0.35);
    }
  });

  it('stage 1: an echo draws its look, and a blow in its back opens it for at most 12', () => {
    const { s, g, a } = boot(ID, ['echo']);
    set(a, 60);
    s.step(5);
    const m = middle(a);
    leave(s, m.x, m.y + 40, 'up');
    stand(g, m.x, m.y - 24, 'down');
    s.step(Math.ceil((KEEPER.turn + 0.1) * 60));
    expect(a.d.who).toBe(1);
    expect(Math.sin(looks(a, g)[0]!)).toBeGreaterThan(0.95);
    const hp = a.hp;
    stand(g, middle(a).x, middle(a).y - 20, 'down');
    s.press('melee');
    expect(a.state).toBe('open');
    expect(a.hp).toBeLessThan(hp);
    for (let f = 0; f < 200 && a.state === 'open'; f++) {
      a.inv = 0;
      g.hitActor(a, { dmg: 3, kx: 0, ky: 0, spell: null, kind: 'ranged' });
      s.step(1);
    }
    expect(hp - a.hp).toBe(KEEPER.cap);
    expect(a.state).toBe('shut');
  });

  it('stage 1: a blow turns it to him, and then the echo stands at its back and strikes when he does', () => {
    const { s, g, a } = boot(ID, ['echo']);
    set(a, 60);
    s.step(5);
    const m = middle(a);
    leave(s, m.x, m.y + 24, 'up');
    stand(g, m.x, m.y - 44, 'down');
    a.d.angry = g.time + 4;
    s.step(Math.ceil((KEEPER.turn + 0.05) * 60));
    expect(a.d.who).toBe(0);
    const hp = a.hp;
    // He is too far off to reach it: he strikes the air.
    expect(swingHits(g, a, FACE.down)).toBe(false);
    s.press('melee');
    expect(a.hp).toBeLessThan(hp);
    expect(a.state).toBe('open');
  });

  it('stage 2: its stare puts the echo out and burns whoever stands in it; struck in the back before that, it flinches', () => {
    const one = boot(ID, ['echo']);
    set(one.a, 40);
    one.a.d.mites = true;
    one.s.step(5);
    let m = middle(one.a);
    leave(one.s, m.x, m.y + 44, 'up');
    stand(one.g, m.x + 40, m.y, 'left');
    for (let f = 0; f < 240 && one.a.state !== 'line'; f++) one.s.step(1);
    expect(one.a.state).toBe('line');
    expect(one.g.echo).not.toBeNull();
    for (let f = 0; f < 240 && one.a.state !== 'rest'; f++) one.s.step(1);
    expect(one.g.echo, 'put out').toBeNull();
    expect(one.g.save.hp, 'he stood beside it').toBe(6);
    // The next one is for him.
    set(one.a, 40, 'line');
    for (let f = 0; f < 240 && one.a.state !== 'rest'; f++) one.s.step(1);
    expect(one.g.save.hp).toBe(5);

    const two = boot(ID, ['echo']);
    set(two.a, 40);
    two.a.d.mites = true;
    two.s.step(5);
    m = middle(two.a);
    leave(two.s, m.x, m.y + 44, 'up');
    stand(two.g, m.x, m.y - 40, 'down');
    for (let f = 0; f < 240 && two.a.state !== 'line'; f++) two.s.step(1);
    stand(two.g, middle(two.a).x, middle(two.a).y - 20, 'down');
    two.s.press('melee');
    expect(two.a.state).toBe('open');
    expect(two.a.d.for).toBe(KEEPER.flinch);
    expect(two.g.echo, 'the echo stays').not.toBeNull();
  });

  it('stage 3: one blow alone does nothing, his or the echo\'s; both in one strike open it for long', () => {
    const { s, g, a } = boot(ID, ['echo']);
    set(a, 20);
    const m = middle(a);
    leave(s, m.x, m.y, 'down');
    stand(g, m.x, m.y + 52, 'up');
    for (let f = 0; f < 300 && a.state !== 'hang'; f++) s.step(1);
    expect(a.state).toBe('hang');
    expect(looks(a, g).length).toBe(2);
    expect(Math.sin(looks(a, g)[0]!)).toBeGreaterThan(0.9);
    expect(Math.sin(looks(a, g)[1]!)).toBeLessThan(-0.9);
    // His blow does not reach: only the echo's lands. Nothing.
    s.press('melee');
    expect(a.hp).toBe(20);
    expect(a.state).toBe('hang');
    // The echo looks away: only his lands. Nothing.
    s.step(20);
    g.echo!.facing = 'up';
    stand(g, middle(a).x, middle(a).y + 18, 'up');
    s.press('melee');
    expect(a.hp).toBe(20);
    // Both.
    s.step(20);
    g.echo!.facing = 'down';
    set(a, 20, 'hang');
    stand(g, middle(a).x, middle(a).y + 18, 'up');
    s.press('melee');
    expect(a.state).toBe('open');
    expect(a.d.for).toBe(KEEPER.both);
    expect(a.hp).toBeLessThan(20);
  });

  it('no stage can be skipped, whatever hits it', () => {
    const { s, a, g } = boot(ID, ['echo']);
    set(a, 60);
    const met: number[] = [];
    for (let f = 0; f < 120 * 60 && !a.dead; f++) {
      g.p.inv = 999;
      s.step(1);
      const st = keeperStage(a);
      if (met[met.length - 1] !== st) met.push(st);
      if (!lidDown(a) && a.state !== 'open') { a.state = 'open'; a.t = 0; a.d.for = 1; a.d.took = 0; }
      a.inv = 0;
      if (a.state === 'open') g.hitActor(a, { dmg: 50, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'hero' });
    }
    expect(a.dead).toBe(true);
    expect(met).toEqual([1, 2, 3]);
  });

  it('it warns for at least 0.6 s, every state ends, two mites come once', () => {
    const { s, g, a } = boot(ID, ['echo']);
    const times = new Times();
    const seen = new Set<string>();
    let mites = 0;
    let made = 0;
    for (const hp of [60, 40, 20]) {
      set(a, hp, hp === 40 ? 'shut' : 'seek');
      times.forget();
      for (let f = 0; f < 60 * 60; f++) {
        g.p.inv = 999;
        // An echo now and then, a walk in circles.
        if (f % 700 === 300) { g.save.spell = 'echo'; g.p.cd = {}; }
        s.step(1, { x: Math.cos(f / 50), y: Math.sin(f / 50) }, f % 700 === 300 ? ['spell'] : []);
        if (f % 1400 === 1000) g.echo = null;
        times.watch(a);
        seen.add(a.state);
        const n = g.actors.filter((o) => o.type === 'enemy' && o.ent === null && !o.dead).length;
        if (n > mites) made += n - mites;
        mites = n;
      }
    }
    expect(made).toBe(2);
    for (const st of ['ring', 'gather', 'fan', 'line', 'close']) {
      expect(seen.has(st), st).toBe(true);
      expect(times.shortest[st], st).toBeGreaterThanOrEqual(0.58);
    }
    expect(times.longest.light).toBeLessThan(0.7);
  });

  it('a scripted player with 3 hearts, no relics, wand and Echo only, wins within 3 minutes', () => {
    const lines: string[] = [];
    let hitsTaken = 0;
    for (let seed = 0; seed < 5; seed++) {
      const { s, g, a } = boot(ID, ['echo']);
      g.save.spell = 'echo';
      for (let i = 0; i < seed; i++) g.rand();
      const r = fight(s, a, keeperBrain, 180);
      lines.push(`${r.won ? 'won' : 'LOST'} in ${(r.frames / 60).toFixed(1)} s, hp left ${r.hpLeft}/6, hits ${r.hits}, echoes ${r.casts}`);
      hitsTaken += r.hits;
      expect(r.died, `seed ${seed}, ${a.hp} left: ${r.log.join(', ')}`).toBe(false);
      expect(r.won, `seed ${seed}, ${a.hp} left`).toBe(true);
      expect(r.worstHit).toBeLessThanOrEqual(2);
      // (At least a new one for each stage.)
      expect(r.casts).toBeGreaterThanOrEqual(3);
      s.skipText();
      expect(g.flags.has('d08.boss')).toBe(true);
      expect(g.actors.filter((o) => o.type === 'enemy' && !o.dead && o.room === a.room).length).toBe(0);
    }
    console.log(`[d08 fights] Veilkeeper: ${lines.join(' | ')}`);
    // It is a fight, not a formality: over five runs the careful player is hit at least once.
    expect(hitsTaken).toBeGreaterThan(0);
  });
});
