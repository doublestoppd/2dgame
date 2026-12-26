// Player controller: walking, swimming, dodge roll, hazards, wand attacks.

import { PLAYER, TILE } from '../core/config';
import { cellIndex, getTileId, TERRAIN } from '../core/mapFormat';
import { chooseFacing, type Facing } from '../core/movement';
import { hasSpell } from '../core/progression';
import { BEHAVIORS, resetRaft } from './behaviors';
import { dogAhead, interactDog } from './dog';
import { echoIn, echoStrike, strikeBox, turnShots } from './echo';
import { swung } from './fx/events';
import { floorAt } from './fx/materials';
import { FACE, type Game } from './game';
import { castSpell } from './spells';
import { spinning, stopSpin, updateSpin } from './spin';
import { usedThing } from './tips';
import type { Actor } from './types';

/** Provisional tuning (design spec section 3). All values are editable here. */
export const TUNE = {
  walk: 64,
  swim: 40,
  dodgeDist: 24, // 1.5 tiles
  dodgeTime: 0.25,
  dodgeCd: 0.75,
  meleeCd: 0.35,
  rangedCd: 0.6,
  meleeDmg: 2,
  rangedDmg: 1,
  shotSpeed: 150,
  shotLife: 0.6,
  pitDmg: 1,
  lavaDmg: 2,
  poisonEvery: 1,
};

export interface PlayerState {
  x: number;
  y: number;
  facing: Facing;
  moving: boolean;
  anim: number;
  inv: number;
  swim: boolean;
  dodgeT: number;
  dodgeCd: number;
  dx: number;
  dy: number;
  /** Cooldowns by action / spell id (seconds remaining). */
  cd: Record<string, number>;
  attackT: number;
  /** Seconds the strike button has been kept down (0: not); see spin.ts. */
  charge: number;
  /** Seconds left of the spin attack, the way he looked before it, and whom it has hit. */
  spinT: number;
  spinFrom: Facing;
  spun: Set<Actor> | null;
  castT: number;
  safeX: number;
  safeY: number;
  fallT: number;
  fallDmg: number;
  /** The fall in progress began while invulnerable (a hit knocked the hero in): it costs nothing more. */
  fallFree: boolean;
  /** The invulnerability now running was given by a fall; a second fall inside it does not renew it. */
  invFall: boolean;
  /** Seconds left in which movement input is ignored (getting up after a fall). */
  stunT: number;
  /** Seconds of safety after coming through a door: nothing can hurt the hero. */
  grace: number;
  /** Id of the raft the hero last stood on since leaving safe ground ('' if none). */
  raftId: string;
  pushT: number;
  kx: number;
  ky: number;
  /** Seconds since the last poison tick; negative while not standing in poison water. */
  poisonT: number;
  regenT: number;
  splashT: number;
  /** Game time at which a current last threw him back. */
  rapidAt: number;
  /** The fall in progress is a step into water he cannot swim in: a splash, and out again unhurt. */
  wet: boolean;
  /** Hopping down a ledge: from (x0, y0) to (x1, y1), `t` running from 0 to 1. */
  hop: { x0: number; y0: number; x1: number; y1: number; t: number } | null;
  /** Seconds spent pressing against a ledge. */
  ledgeT: number;
  dead: boolean;
  /** Frozen in place by a cutscene. */
  hold: boolean;
  hidden: boolean;
}

export function newPlayer(): PlayerState {
  return {
    x: 0, y: 0, facing: 'down', moving: false, anim: 0, inv: 0, swim: false, dodgeT: 0, dodgeCd: 0, dx: 0, dy: 0, cd: {}, attackT: 0, charge: 0, spinT: 0, spinFrom: 'down', spun: null, castT: 0,
    safeX: 0, safeY: 0, fallT: 0, fallDmg: 0, fallFree: false, invFall: false, stunT: 0, grace: 0, raftId: '', pushT: 0, kx: 0, ky: 0, poisonT: -1, regenT: 0, splashT: 0, rapidAt: -9, wet: false, hop: null, ledgeT: 0, dead: false, hold: false, hidden: false,
  };
}

export function meleeDamage(g: Game): number {
  return TUNE.meleeDmg + g.relics * 0.5 + g.ring('might');
}
export function rangedDamage(g: Game): number {
  return TUNE.rangedDmg + g.relics * 0.25;
}

function raftUnder(g: Game): Actor | null {
  const cx = g.p.x + PLAYER.hitboxW / 2;
  const cy = g.p.y + PLAYER.hitboxH / 2;
  for (const a of g.actors) if (a.type === 'raft' && !a.off && cx >= a.x && cx < a.x + a.w && cy >= a.y && cy < a.y + a.h) return a;
  return null;
}

/** Is the hero over deep water with no raft under him (and able to swim in it)? */
export function swimmingAt(g: Game): boolean {
  return g.canSwim && g.terrainAtPx(g.p.x + PLAYER.hitboxW / 2, g.p.y + PLAYER.hitboxH / 2) === TERRAIN.deep && raftUnder(g) === null;
}

/** One strike of the wand from where he stands; his echo makes the same one. */
export function plainStrike(g: Game): void {
  const p = g.p;
  const c = { x: p.x + PLAYER.hitboxW / 2, y: p.y + PLAYER.hitboxH / 2 };
  const f = FACE[p.facing];
  p.attackT = 0.18;
  const box = strikeBox(c, f);
  const met = g.strike(box.x, box.y, box.w, box.h, { dmg: meleeDamage(g), kx: f.x * 140, ky: f.y * 140, spell: null, kind: 'melee', by: 'hero' });
  turnShots(g, c, f);
  g.sfx.push('swing');
  swung(g, met);
  echoStrike(g);
}

export function updatePlayer(g: Game, dt: number): void {
  const p = g.p;
  const input = g.input;
  for (const k of Object.keys(p.cd)) p.cd[k] = Math.max(0, p.cd[k]! - dt);
  p.inv = Math.max(0, p.inv - dt);
  p.grace = Math.max(0, p.grace - dt);
  p.stunT = Math.max(0, p.stunT - dt);
  p.dodgeCd = Math.max(0, p.dodgeCd - dt);
  if (g.cheats.noCooldown) {
    // Debug: spells and the dodge are always ready (strikes keep their rhythm).
    for (const k of Object.keys(p.cd)) if (k !== 'melee' && k !== 'ranged') p.cd[k] = 0;
    p.dodgeCd = 0;
  }
  p.attackT = Math.max(0, p.attackT - dt);
  p.castT = Math.max(0, p.castT - dt);
  if (p.hop || p.fallT > 0 || p.dodgeT > 0 || p.swim || p.hold) stopSpin(p);

  if (p.hop) return updateHop(g, dt);

  // Falling into a pit / lava: brief pause, damage, back to safe ground.
  if (p.fallT > 0) {
    p.fallT -= dt;
    if (p.fallT <= 0) {
      p.x = p.safeX;
      p.y = p.safeY;
      p.swim = false;
      p.wet = false;
      if (p.fallDmg > 0 && !p.fallFree) {
        p.inv = 0;
        p.grace = 0;
        g.hurt(p.fallDmg, p.x + 5, p.y + 20);
        p.kx = p.ky = 0;
      }
      // A moment to get up: no walking straight back in, and nothing can hit meanwhile.
      // (Falling again inside that moment is free but does not stretch it, so pits never become harmless.)
      if (!p.invFall) p.inv = Math.max(p.inv, 1);
      p.invFall = true;
      p.stunT = 0.35;
      // A raft the hero fell from goes back to where he boarded it.
      const raft = g.actor(p.raftId);
      if (raft && raft.type === 'raft') resetRaft(raft, true);
      p.raftId = '';
    }
    return;
  }
  if (p.inv <= 0) p.invFall = false;

  const box = { x: p.x, y: p.y, w: PLAYER.hitboxW, h: PLAYER.hitboxH };
  const wasX = Math.floor((p.x + PLAYER.hitboxW / 2) / TILE);
  const wasY = Math.floor((p.y + PLAYER.hitboxH / 2) / TILE);
  // Knockback.
  if (p.kx !== 0 || p.ky !== 0) {
    const fromX = box.x;
    const fromY = box.y;
    const onExit = g.transitionUnder() !== null;
    g.move(box, p.kx * dt, p.ky * dt, 'dodge');
    p.kx *= 0.8;
    p.ky *= 0.8;
    if (Math.abs(p.kx) + Math.abs(p.ky) < 8) p.kx = p.ky = 0;
    // A blow never pushes the hero through a door: only his own steps leave the map.
    p.x = box.x;
    p.y = box.y;
    // (Nor off the bank into deep water, where he can neither strike nor see what hit him.)
    if ((!onExit && g.transitionUnder() !== null) || (!p.swim && swimmingAt(g))) {
      p.x = box.x = fromX;
      p.y = box.y = fromY;
      p.kx = p.ky = 0;
    }
  }

  let { x: mx, y: my } = p.stunT > 0 ? { x: 0, y: 0 } : input.move;
  if (p.dodgeT > 0) {
    p.dodgeT -= dt;
    const sp = TUNE.dodgeDist / TUNE.dodgeTime;
    g.move(box, p.dx * sp * dt, p.dy * sp * dt, 'dodge');
    p.moving = true;
  } else {
    const moving = mx !== 0 || my !== 0;
    if (moving) {
      if (!spinning(p)) p.facing = chooseFacing(p.facing, input.move);
      const speed = (p.swim ? TUNE.swim * (1 + g.ring('tides')) : TUNE.walk * (1 + g.ring('haste'))) * (p.attackT > 0 ? 0.4 : spinning(p) ? 0.6 : 1);
      const before = { x: box.x, y: box.y };
      // A thumb on a stick never points quite straight. Leaning on a block, he keeps to it and does not slide off sideways.
      const lean = leaning(mx, my);
      if (lean && blockAhead(g, lean.x, lean.y)) {
        if (lean.x !== 0) my = 0;
        else mx = 0;
      }
      const r = g.move(box, mx * speed * dt, my * speed * dt, 'player');
      if (lean && box.x === before.x && box.y === before.y) cornerAssist(g, box, lean.x, lean.y, speed * dt);
      p.anim += dt;
      // Pushing blocks, hopping off ledges: he leans on one for a moment, more or less straight.
      const stuck = lean !== null && (lean.x !== 0 ? r.hitX && box.x === before.x : r.hitY && box.y === before.y);
      if (stuck) {
        p.pushT += dt;
        if (p.pushT > 0.3) {
          p.pushT = 0;
          pushBlock(g);
        }
        if (tryHop(g, dt)) return;
      } else p.pushT = p.ledgeT = 0;
      if (r.hitX || r.hitY) currentPushes(g, box, r.hitX ? Math.sign(mx) : 0, r.hitY ? Math.sign(my) : 0);
    } else {
      p.anim = 0;
      p.pushT = 0;
    }
    p.moving = moving;
  }
  p.x = box.x;
  p.y = box.y;

  // What are we standing in?
  const cx = p.x + PLAYER.hitboxW / 2;
  const cy = p.y + PLAYER.hitboxH / 2;
  const tx = Math.floor(cx / TILE);
  const ty = Math.floor(cy / TILE);
  const kind = cornerCut(g, wasX, wasY, tx, ty) ?? g.terrain(tx, ty);
  const raft = raftUnder(g);
  const hazard = raft ? TERRAIN.floor : kind;
  // No vest, no swimming: he is in up to the neck, splashes, and climbs out where he was.
  const sinks = hazard === TERRAIN.deep && !g.canSwim && !g.cheats.noclip;
  p.swim = hazard === TERRAIN.deep && !sinks;
  if (sinks && p.dodgeT <= 0) {
    p.fallT = 0.5;
    p.wet = p.fallFree = true;
    stepBackFromEdge(g, cx, cy);
    p.fallDmg = 0;
    p.kx = p.ky = 0;
    g.sfx.push('splash');
    g.emit('splash', cx, cy + 2, { kind: 'sink', mat: 'water', who: 'hero', power: 1.5 });
    for (let i = 0; i < 10; i++) g.pop(cx, cy + 2, 'splash', i % 2 ? '#abdcd8' : '#f2fbf6');
    return;
  }
  if ((hazard === TERRAIN.pit || hazard === TERRAIN.lava || hazard === TERRAIN.current) && p.dodgeT <= 0) {
    // Footing that vanished (melted ice, a hidden bridge fading) costs nothing.
    const free = hazard === TERRAIN.current || g.soft.has(cellIndex(g.map, tx, ty));
    p.fallT = 0.5;
    p.fallFree = p.inv > 0;
    stepBackFromEdge(g, cx, cy);
    p.fallDmg = free ? 0 : hazard === TERRAIN.lava ? Math.max(1, TUNE.lavaDmg - g.ring('embers')) : Math.max(0, TUNE.pitDmg - g.ring('feather'));
    p.dodgeT = 0;
    p.kx = p.ky = 0;
    g.sfx.push('fall');
    return;
  }
  if (hazard === TERRAIN.poison && g.ring('antidote') === 0) {
    // The first tick lands on stepping in (unless a hit a moment ago still protects the hero), then one every second.
    const entering = p.poisonT < 0;
    if (entering) p.poisonT = 0;
    else p.poisonT += dt;
    if (entering ? p.inv <= 0 : p.poisonT >= TUNE.poisonEvery) {
      p.poisonT = 0;
      p.inv = 0;
      g.hurt(1, cx, cy);
      p.kx = p.ky = 0;
    }
  } else p.poisonT = -1;
  if ((hazard === TERRAIN.shallow || hazard === TERRAIN.deep) && p.moving) {
    p.splashT -= dt;
    if (p.splashT <= 0) {
      p.splashT = 0.25;
      g.pop(cx, cy + 3, 'splash', '#abdcd8');
    }
  }
  if (raft) p.raftId = raft.id;
  else if (safeSpot(g, p.x, p.y) && p.dodgeT <= 0) {
    p.safeX = p.x;
    p.safeY = p.y;
    p.raftId = '';
  }
  // Recovery ring: slowly mend.
  if (g.ring('recovery') > 0) {
    p.regenT += dt;
    if (p.regenT > 30 / g.ring('recovery')) {
      p.regenT = 0;
      g.grant('heal:1');
    }
  }
  if (p.hold) return;

  // Actions.
  if (updateSpin(g, dt, input, meleeDamage(g))) return;
  if (input.wasPressed('interact')) {
    // (Nobody stops to fish or to pat the dog in the first fight.)
    if (g.first !== null) return;
    // The best candidate first; one with nothing to say (an opened chest) passes the press on to the next.
    // Somebody or something a little off to the side still comes before the dog, who is always there.
    const near = g.dog && dogAhead(g, g.dog) ? [...g.facingActors(), ...g.facingActors(10)] : g.facingActors();
    for (const a of near) {
      if (!BEHAVIORS[a.type]?.interact?.(a, g)) continue;
      usedThing(g, a.type);
      return;
    }
    if (g.dog && interactDog(g, g.dog)) return usedThing(g, 'dog');
  }
  if (input.wasPressed('dodge') && p.dodgeCd <= 0 && !p.swim && p.dodgeT <= 0) {
    const d = mx !== 0 || my !== 0 ? { x: mx, y: my } : FACE[p.facing];
    const len = Math.hypot(d.x, d.y) || 1;
    p.dx = d.x / len;
    p.dy = d.y / len;
    p.dodgeT = TUNE.dodgeTime;
    p.dodgeCd = TUNE.dodgeCd * (1 - g.ring('nimble'));
    p.inv = Math.max(p.inv, TUNE.dodgeTime);
    g.sfx.push('dodge');
    return;
  }
  // The wand: only after it is inherited, and never while swimming.
  if (!g.flags.has('has_wand') || p.swim || p.dodgeT > 0) return;
  const f = FACE[p.facing];
  if (input.wasPressed('melee') && (p.cd.melee ?? 0) <= 0) {
    p.cd.melee = TUNE.meleeCd;
    p.charge = Math.max(p.charge, dt);
    plainStrike(g);
  } else if (input.wasPressed('ranged') && (p.cd.ranged ?? 0) <= 0) {
    p.cd.ranged = TUNE.rangedCd;
    p.castT = 0.15;
    g.shoot({ x: cx + f.x * 8, y: cy + f.y * 8 - 3, vx: f.x * TUNE.shotSpeed, vy: f.y * TUNE.shotSpeed, team: 'player', dmg: rangedDamage(g), kind: 'bolt', life: TUNE.shotLife * (1 + g.ring('reach')) });
    g.sfx.push('shoot');
  } else if (input.wasPressed('spell')) {
    const id = g.save.spell;
    if (!id && g.save.progress.spells.length === 0 && g.flag('has_wand')) g.noSpells();
    else if (id && (p.cd[id] ?? 0) <= 0) castSpell(g, id);
    else {
      g.sfx.push('deny');
      g.emit('deny', cx + f.x * 9, cy + f.y * 9, { kind: id ?? '', dx: f.x, dy: f.y, who: 'hero', power: 0.5 });
    }
  }
}

/**
 * Stepping from one tile to the next over their shared corner, with water or a
 * pit on both sides of it, is no way across: he goes in like anywhere else.
 */
function cornerCut(g: Game, fromX: number, fromY: number, tx: number, ty: number): number | null {
  if (fromX === tx || fromY === ty) return null;
  const falls = (k: number): boolean => k === TERRAIN.pit || k === TERRAIN.lava || (k === TERRAIN.deep && !g.canSwim);
  const a = g.terrain(tx, fromY);
  return falls(a) && falls(g.terrain(fromX, ty)) ? a : null;
}

/**
 * He has put a foot into fast water: it breaks white against him and sets him back on the bank. The first
 * time in the vest, Oswin says why.
 */
function currentPushes(g: Game, box: { x: number; y: number }, dx: number, dy: number): void {
  const p = g.p;
  if (g.time - p.rapidAt < 0.7) return;
  const x = box.x + PLAYER.hitboxW / 2 + dx * 12;
  const y = box.y + PLAYER.hitboxH / 2 + dy * 11;
  if (g.terrainAtPx(x, y) !== TERRAIN.current) return;
  p.rapidAt = g.time;
  p.pushT = 0;
  p.kx = -dx * 90;
  p.ky = -dy * 90;
  g.emit('splash', x, y, { kind: 'current', mat: 'current', dx: -dx, dy: -dy, who: 'hero', power: 1.5 });
  for (let i = 0; i < 10; i++) g.pop(x + (g.rand() - 0.5) * 12, y + (g.rand() - 0.5) * 6, i % 3 ? 'splash' : 'puff', i % 2 ? '#ffffff' : '#cfeaf2');
  g.sfx.push('splash');
  if (g.screens && g.canSwim && g.dog && !g.flag('seen.fast_water') && !hasSpell(g.save.progress, 'frost')) {
    g.setFlag('seen.fast_water');
    g.say('Oswin', "That water's too fast, even with the vest on.");
  }
}

/** The way each ledge tile drops. */
const LEDGES: Record<string, { x: number; y: number }> = { ledge_s: { x: 0, y: 1 }, ledge_w: { x: -1, y: 0 }, ledge_e: { x: 1, y: 0 } };

/**
 * Ledges are walls from below and beside, but pressing over one from above
 * hops the hero down past it (one way). Any number of ledge tiles in a row
 * are cleared in one hop; he needs somewhere to land.
 */
function tryHop(g: Game, dt: number): boolean {
  const p = g.p;
  const f = FACE[p.facing];
  const cx = p.x + PLAYER.hitboxW / 2;
  const cy = p.y + PLAYER.hitboxH / 2;
  let tx = Math.floor((cx + f.x * 10) / TILE);
  let ty = Math.floor((cy + f.y * 10) / TILE);
  const ledge = (): boolean => {
    const d = LEDGES[getTileId(g.map, 'objects', tx, ty) ?? ''];
    return d !== undefined && d.x === f.x && d.y === f.y && g.terrain(tx, ty) === TERRAIN.solid;
  };
  if (!ledge()) {
    p.ledgeT = 0;
    return false;
  }
  p.ledgeT += dt;
  if (p.ledgeT < 0.12) return false;
  p.ledgeT = 0;
  while (ledge()) {
    tx += f.x;
    ty += f.y;
  }
  const x1 = f.x === 0 ? p.x : tx * TILE + (TILE - PLAYER.hitboxW) / 2;
  const y1 = f.y === 0 ? p.y : ty * TILE + 5;
  // Water is a landing too (that is a dive), a pit or a wall is not.
  const k = g.terrainAtPx(x1 + PLAYER.hitboxW / 2, y1 + PLAYER.hitboxH / 2);
  if (k === TERRAIN.pit || k === TERRAIN.lava || g.blocked(x1, y1, PLAYER.hitboxW, PLAYER.hitboxH, 'player')) return false;
  p.hop = { x0: p.x, y0: p.y, x1, y1, t: 0 };
  p.pushT = 0;
  p.moving = false;
  g.sfx.push('dodge');
  g.emit('hop', p.x + 5, p.y + 7, { dx: f.x, dy: f.y, tx: x1 + 5, ty: y1 + 7, who: 'hero', power: 0.7 });
  return true;
}

function updateHop(g: Game, dt: number): void {
  const p = g.p;
  const h = p.hop!;
  h.t = Math.min(1, h.t + dt / 0.32);
  p.x = h.x0 + (h.x1 - h.x0) * h.t;
  p.y = h.y0 + (h.y1 - h.y0) * h.t;
  if (h.t < 1) return;
  p.hop = null;
  g.emit('hopland', p.x + 5, p.y + 7, { who: 'hero', mat: floorAt(g, p.x + 5, p.y + 4), power: 0.8 });
  g.sfx.push('step');
  for (let i = 0; i < 4; i++) g.pop(p.x + 5, p.y + 7, 'puff', '#e8e4d8');
  // The way back up is closed, so a step into water from here must not return him to the top.
  if (g.terrainAtPx(p.x + 5, p.y + 4) !== TERRAIN.deep || g.canSwim) {
    p.safeX = p.x;
    p.safeY = p.y;
  }
}

/** Plain safe ground under the whole hitbox (where a fall puts the hero back). */
function safeSpot(g: Game, x: number, y: number): boolean {
  return g.isSafeGround(x + PLAYER.hitboxW / 2, y + PLAYER.hitboxH / 2) && g.isSafeGround(x, y) && g.isSafeGround(x + PLAYER.hitboxW - 1, y + PLAYER.hitboxH - 1);
}

/** Move the return point of a fall a few pixels further from the edge the hero went over, when there is room. */
function stepBackFromEdge(g: Game, cx: number, cy: number): void {
  const p = g.p;
  const dx = p.safeX + PLAYER.hitboxW / 2 - cx;
  const dy = p.safeY + PLAYER.hitboxH / 2 - cy;
  const len = Math.hypot(dx, dy);
  if (len === 0 || len > TILE * 1.5) return;
  const x = p.safeX + (dx / len) * 6;
  const y = p.safeY + (dy / len) * 6;
  if (!safeSpot(g, x, y) || g.blocked(x, y, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge')) return;
  p.safeX = x;
  p.safeY = y;
}

/** How far to either side the hero is nudged to line up with an opening he is walking into. */
const ASSIST = 5;

/**
 * Corner assist. The hero is pressing one direction and is stopped dead: if a
 * few pixels to one side the way is clear (a doorway one tile wide, the edge
 * of a chest), slide him that way at walking pace. Never onto a pit or lava.
 */
function cornerAssist(g: Game, box: { x: number; y: number; w: number; h: number }, mx: number, my: number, step: number): void {
  // Only for things that never move: walls, door frames and chests. People, creatures and blocks are walked around by hand.
  const fx = box.x + mx * 3;
  const fy = box.y + my * 3;
  for (const a of g.actors) {
    if (!a.solid || a.off || a.dead || a.type === 'door' || a.type === 'doorback' || a.type === 'chest') continue;
    if (fx < a.x + a.w && fx + box.w > a.x && fy < a.y + a.h && fy + box.h > a.y) return;
  }
  for (let off = 1; off <= ASSIST; off++) {
    for (const side of [-1, 1]) {
      const sx = box.x + (my !== 0 ? side * off : 0);
      const sy = box.y + (mx !== 0 ? side * off : 0);
      // 'dodge' also refuses pits and lava, so the nudge never drops him in.
      // (The probe reaches 3 px ahead: the hero can come to rest a pixel short of a wall.)
      if (g.blocked(sx, sy, box.w, box.h, 'dodge') || g.blocked(sx + mx * 3, sy + my * 3, box.w, box.h, 'dodge')) continue;
      const d = side * Math.min(step, off);
      g.move(box, my !== 0 ? d : 0, mx !== 0 ? d : 0, 'dodge');
      return;
    }
  }
}

/** Sideways part of a stick movement that still counts as leaning straight on something (about 35 degrees). */
const LEAN = 0.7;

/** The way he leans when he walks against something, or null when he is walking diagonally. */
function leaning(mx: number, my: number): { x: number; y: number } | null {
  const ax = Math.abs(mx);
  const ay = Math.abs(my);
  if (ay < ax * LEAN) return { x: Math.sign(mx), y: 0 };
  if (ax < ay * LEAN) return { x: 0, y: Math.sign(my) };
  return null;
}

/** The block he touches on that side: the one he overlaps most, if it is more than a corner. */
function blockAhead(g: Game, dx: number, dy: number): Actor | undefined {
  const p = g.p;
  const x = p.x + dx * 3;
  const y = p.y + dy * 3;
  let best: Actor | undefined;
  let most = 3;
  for (const a of g.actors) {
    if (a.type !== 'block' || a.off || a.remove) continue;
    const ox = Math.min(x + PLAYER.hitboxW, a.x + a.w) - Math.max(x, a.x);
    const oy = Math.min(y + PLAYER.hitboxH, a.y + a.h) - Math.max(y, a.y);
    if (ox <= 0 || oy <= 0) continue;
    const side = dx !== 0 ? oy : ox;
    if (side < most) continue;
    most = side;
    best = a;
  }
  return best;
}

/** Slide the block in front of the player one tile, if there is room. */
function pushBlock(g: Game): void {
  const f = FACE[g.p.facing];
  const b = blockAhead(g, f.x, f.y);
  if (b?.props.heavy === true && !b.d.moving) {
    // It gives a hair and settles again: not a wall, but not for hands either.
    b.d.wob = g.time;
    g.pop(b.x + b.w / 2, b.y + b.h, 'spark', '#a06be8');
  }
  if (!b || b.props.heavy === true || b.d.moving) return;
  if (slideBlock(g, b, f.x, f.y, 1, false) || g.time - Number(b.d.wob ?? -9) < 0.6) return;
  // It meets something and stays where it is.
  b.d.wob = g.time;
  g.sfx.push('step');
  g.pop(b.x + b.w / 2 + f.x * 8, b.y + b.h / 2 + f.y * 8, 'puff', '#c9bca1');
}

/**
 * Move a block up to `cells` tiles. With `float` (telekinesis) it may pass
 * over pits and water but must come to rest on solid floor.
 */
export function slideBlock(g: Game, b: Actor, dx: number, dy: number, cells: number, float: boolean): boolean {
  let tx = Math.round(b.x / TILE);
  let ty = Math.round(b.y / TILE);
  let restX = tx;
  let restY = ty;
  for (let i = 0; i < cells; i++) {
    tx += dx;
    ty += dy;
    const kind = g.terrain(tx, ty);
    if (kind === TERRAIN.solid) break;
    const pb = { x: g.p.x, y: g.p.y, w: PLAYER.hitboxW, h: PLAYER.hitboxH };
    const hitsPlayer = pb.x < tx * TILE + TILE && pb.x + pb.w > tx * TILE && pb.y < ty * TILE + TILE && pb.y + pb.h > ty * TILE;
    const occupied = hitsPlayer || echoIn(g, tx * TILE, ty * TILE, TILE, TILE) || g.actors.some((a) => a !== b && a.solid && !a.off && !a.dead && a.x < tx * TILE + TILE && a.x + a.w > tx * TILE && a.y < ty * TILE + TILE && a.y + a.h > ty * TILE);
    if (occupied) break;
    const floor = kind === TERRAIN.floor || kind === TERRAIN.ice;
    if (floor) {
      restX = tx;
      restY = ty;
    } else if (!float) break;
  }
  if (restX === Math.round(b.x / TILE) && restY === Math.round(b.y / TILE)) return false;
  b.d.tx = restX * TILE;
  b.d.ty = restY * TILE;
  b.d.moving = true;
  g.sfx.push('push');
  return true;
}

/**
 * A block nobody can push any more: in every direction either the cell beyond it is closed or
 * there is nowhere to stand behind it (a corner, a dead end). Heavy blocks are never pushed, so
 * they do not count. Such a block goes back to where the map put it when its room is entered
 * again (see resetStuckBlocks), unless it rests on a plate.
 */
export function blockStuck(g: Game, b: Actor): boolean {
  if (b.type !== 'block' || b.props.heavy === true || b.d.moving) return false;
  const tx = Math.round(b.x / TILE);
  const ty = Math.round(b.y / TILE);
  const taken = (x: number, y: number): boolean => g.actors.some((a) => a !== b && a.solid && !a.off && !a.dead && a.x < x * TILE + TILE && a.x + a.w > x * TILE && a.y < y * TILE + TILE && a.y + a.h > y * TILE);
  const open = (x: number, y: number): boolean => (g.terrain(x, y) === TERRAIN.floor || g.terrain(x, y) === TERRAIN.ice) && !taken(x, y);
  const stand = (x: number, y: number): boolean => {
    const k = g.terrain(x, y);
    return k !== TERRAIN.solid && k !== TERRAIN.current && k !== TERRAIN.pit && k !== TERRAIN.lava && !taken(x, y);
  };
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (open(tx + dx, ty + dy) && stand(tx - dx, ty - dy)) return false;
  return true;
}

/** Put the stuck blocks of a room back where the map placed them (called when the room is entered). */
export function resetStuckBlocks(g: Game, roomId: string): void {
  for (const b of g.actors) {
    if (b.type !== 'block' || b.off || b.remove || b.room !== roomId || (b.x === b.homeX && b.y === b.homeY) || !blockStuck(g, b)) continue;
    // A block holding a plate down is doing its work, wherever it stands.
    if (g.actors.some((a) => a.type === 'plate' && !a.off && Math.abs(b.x - a.x) < 6 && Math.abs(b.y - a.y) < 6)) continue;
    // Not onto the hero, and not onto anything that has come to stand there.
    const p = g.p;
    if (p.x < b.homeX + b.w && p.x + PLAYER.hitboxW > b.homeX && p.y < b.homeY + b.h && p.y + PLAYER.hitboxH > b.homeY) continue;
    if (g.actors.some((a) => a !== b && a.solid && !a.off && !a.dead && a.x < b.homeX + b.w && a.x + a.w > b.homeX && a.y < b.homeY + b.h && a.y + a.h > b.homeY)) continue;
    b.x = b.homeX;
    b.y = b.homeY;
  }
}
