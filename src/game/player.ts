// Player controller: walking, swimming, dodge roll, hazards, wand attacks.

import { PLAYER, TILE } from '../core/config';
import { cellIndex, TERRAIN } from '../core/mapFormat';
import { chooseFacing, type Facing } from '../core/movement';
import { BEHAVIORS } from './behaviors';
import { interactDog } from './dog';
import { FACE, type Game } from './game';
import { castSpell } from './spells';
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
  castT: number;
  safeX: number;
  safeY: number;
  fallT: number;
  fallDmg: number;
  pushT: number;
  kx: number;
  ky: number;
  poisonT: number;
  regenT: number;
  splashT: number;
  dead: boolean;
  /** Frozen in place by a cutscene. */
  hold: boolean;
  hidden: boolean;
}

export function newPlayer(): PlayerState {
  return {
    x: 0, y: 0, facing: 'down', moving: false, anim: 0, inv: 0, swim: false, dodgeT: 0, dodgeCd: 0, dx: 0, dy: 0, cd: {}, attackT: 0, castT: 0,
    safeX: 0, safeY: 0, fallT: 0, fallDmg: 0, pushT: 0, kx: 0, ky: 0, poisonT: 0, regenT: 0, splashT: 0, dead: false, hold: false, hidden: false,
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

export function updatePlayer(g: Game, dt: number): void {
  const p = g.p;
  const input = g.input;
  for (const k of Object.keys(p.cd)) p.cd[k] = Math.max(0, p.cd[k]! - dt);
  p.inv = Math.max(0, p.inv - dt);
  p.dodgeCd = Math.max(0, p.dodgeCd - dt);
  if (g.cheats.noCooldown) {
    // Debug: spells and the dodge are always ready (strikes keep their rhythm).
    for (const k of Object.keys(p.cd)) if (k !== 'melee' && k !== 'ranged') p.cd[k] = 0;
    p.dodgeCd = 0;
  }
  p.attackT = Math.max(0, p.attackT - dt);
  p.castT = Math.max(0, p.castT - dt);

  // Falling into a pit / lava: brief pause, damage, back to safe ground.
  if (p.fallT > 0) {
    p.fallT -= dt;
    if (p.fallT <= 0) {
      p.x = p.safeX;
      p.y = p.safeY;
      p.swim = false;
      p.inv = 0;
      if (p.fallDmg > 0) g.hurt(p.fallDmg, p.x + 5, p.y + 20);
      p.inv = Math.max(p.inv, 1);
    }
    return;
  }

  const box = { x: p.x, y: p.y, w: PLAYER.hitboxW, h: PLAYER.hitboxH };
  // Knockback.
  if (p.kx !== 0 || p.ky !== 0) {
    g.move(box, p.kx * dt, p.ky * dt, 'dodge');
    p.kx *= 0.8;
    p.ky *= 0.8;
    if (Math.abs(p.kx) + Math.abs(p.ky) < 8) p.kx = p.ky = 0;
  }

  let mx = input.move.x;
  let my = input.move.y;
  if (p.dodgeT > 0) {
    p.dodgeT -= dt;
    const sp = TUNE.dodgeDist / TUNE.dodgeTime;
    g.move(box, p.dx * sp * dt, p.dy * sp * dt, 'dodge');
    p.moving = true;
  } else {
    const moving = mx !== 0 || my !== 0;
    if (moving) {
      p.facing = chooseFacing(p.facing, input.move);
      const speed = (p.swim ? TUNE.swim * (1 + g.ring('tides')) : TUNE.walk * (1 + g.ring('haste'))) * (p.attackT > 0 ? 0.4 : 1);
      const before = { x: box.x, y: box.y };
      const r = g.move(box, mx * speed * dt, my * speed * dt, 'player');
      p.anim += dt;
      // Pushing blocks: lean on one for a moment in a cardinal direction.
      const stuck = (r.hitX && my === 0) || (r.hitY && mx === 0);
      if (stuck && box.x === before.x && box.y === before.y) {
        p.pushT += dt;
        if (p.pushT > 0.3) {
          p.pushT = 0;
          pushBlock(g);
        }
      } else p.pushT = 0;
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
  const kind = g.terrain(tx, ty);
  const raft = raftUnder(g);
  const hazard = raft ? TERRAIN.floor : kind;
  p.swim = hazard === TERRAIN.deep;
  if ((hazard === TERRAIN.pit || hazard === TERRAIN.lava || hazard === TERRAIN.current) && p.dodgeT <= 0) {
    // Footing that vanished (melted ice, a hidden bridge fading) costs nothing.
    const free = hazard === TERRAIN.current || g.soft.has(cellIndex(g.map, tx, ty));
    p.fallT = 0.5;
    p.fallDmg = free ? 0 : hazard === TERRAIN.lava ? Math.max(1, TUNE.lavaDmg - g.ring('embers')) : Math.max(0, TUNE.pitDmg - g.ring('feather'));
    p.dodgeT = 0;
    p.kx = p.ky = 0;
    g.sfx.push('fall');
    return;
  }
  if (hazard === TERRAIN.poison && g.ring('antidote') === 0) {
    p.poisonT += dt;
    if (p.poisonT >= TUNE.poisonEvery) {
      p.poisonT = 0;
      p.inv = 0;
      g.hurt(1, cx, cy);
      p.kx = p.ky = 0;
    }
  } else p.poisonT = 0;
  if ((hazard === TERRAIN.shallow || hazard === TERRAIN.deep) && p.moving) {
    p.splashT -= dt;
    if (p.splashT <= 0) {
      p.splashT = 0.25;
      g.pop(cx, cy + 3, 'splash', '#abdcd8');
    }
  }
  if (!raft && g.isSafeGround(cx, cy) && g.isSafeGround(p.x, p.y) && g.isSafeGround(p.x + PLAYER.hitboxW - 1, p.y + PLAYER.hitboxH - 1) && p.dodgeT <= 0) {
    p.safeX = p.x;
    p.safeY = p.y;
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
  if (input.wasPressed('interact')) {
    const a = g.facingActor();
    if (a && BEHAVIORS[a.type]?.interact?.(a, g)) return;
    if (g.dog && interactDog(g, g.dog)) return;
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
    p.attackT = 0.18;
    const r = 18;
    g.strike(cx + f.x * 12 - r / 2, cy + f.y * 12 - r / 2 - 2, r, r, { dmg: meleeDamage(g), kx: f.x * 140, ky: f.y * 140, spell: null, kind: 'melee' });
    for (const s of g.shots) {
      if (s.team === 'enemy' && s.reflect && Math.abs(s.x - (cx + f.x * 12)) < 12 && Math.abs(s.y - (cy + f.y * 12)) < 12) {
        s.team = 'player';
        s.vx = -s.vx;
        s.vy = -s.vy;
        s.dmg = meleeDamage(g);
      }
    }
    g.sfx.push('swing');
  } else if (input.wasPressed('ranged') && (p.cd.ranged ?? 0) <= 0) {
    p.cd.ranged = TUNE.rangedCd;
    p.castT = 0.15;
    g.shoot({ x: cx + f.x * 8, y: cy + f.y * 8 - 3, vx: f.x * TUNE.shotSpeed, vy: f.y * TUNE.shotSpeed, team: 'player', dmg: rangedDamage(g), kind: 'bolt', life: TUNE.shotLife * (1 + g.ring('reach')) });
    g.sfx.push('shoot');
  } else if (input.wasPressed('spell')) {
    const id = g.save.spell;
    if (!id) g.sfx.push('deny');
    else if ((p.cd[id] ?? 0) <= 0) castSpell(g, id);
    else g.sfx.push('deny');
  }
}

/** Slide the block in front of the player one tile, if there is room. */
function pushBlock(g: Game): void {
  const p = g.p;
  const f = FACE[p.facing];
  const px = p.x + PLAYER.hitboxW / 2 + f.x * 10;
  const py = p.y + PLAYER.hitboxH / 2 + f.y * 9;
  const b = g.actors.find((a) => a.type === 'block' && !a.off && px >= a.x && px < a.x + a.w && py >= a.y && py < a.y + a.h);
  if (!b || b.props.heavy === true || b.d.moving) return;
  slideBlock(g, b, f.x, f.y, 1, false);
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
    const occupied = hitsPlayer || g.actors.some((a) => a !== b && a.solid && !a.off && !a.dead && a.x < tx * TILE + TILE && a.x + a.w > tx * TILE && a.y < ty * TILE + TILE && a.y + a.h > ty * TILE);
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
