// The simulation for one loaded map: player movement, collision, transition
// triggers and interaction probing. Pure logic, no rendering or browser APIs.

import { PLAYER, TILE } from './config';
import { moveWithCollision, type CollisionGrid } from './collision';
import { entityContains, isSolidAt, type GameMap, type MapEntity } from './mapFormat';
import { chooseFacing, type Facing, type Vec } from './movement';

export interface Player {
  /** Top-left of the collision hitbox, in pixels (sub-pixel precision). */
  x: number;
  y: number;
  facing: Facing;
  moving: boolean;
  animTime: number;
}

export interface TransitionRequest {
  targetMap: string;
  targetSpawn: string;
}

export interface World {
  map: GameMap;
  grid: CollisionGrid;
  player: Player;
  /** False until the player has stood outside every transition zone. */
  transitionArmed: boolean;
  pendingTransition: TransitionRequest | null;
  time: number;
}

export function gridFor(map: GameMap): CollisionGrid {
  return { width: map.width, height: map.height, tileSize: TILE, isSolid: (tx, ty) => isSolidAt(map, tx, ty) };
}

function isFacing(v: unknown): v is Facing {
  return v === 'up' || v === 'down' || v === 'left' || v === 'right';
}

/** Hitbox position that stands the player on a tile. */
export function standOnTile(tx: number, ty: number): Vec {
  return { x: tx * TILE + (TILE - PLAYER.hitboxW) / 2, y: ty * TILE + TILE - PLAYER.hitboxH };
}

/**
 * Where the player appears for a spawn id. Falls back to the first spawn,
 * then to the first walkable cell, so a broken link never crashes the game.
 */
export function resolveSpawn(map: GameMap, spawnId: string | null): { tx: number; ty: number; facing: Facing; found: boolean } {
  const spawns = map.entities.filter((e) => e.type === 'spawn');
  const exact = spawns.find((e) => e.id === spawnId);
  const chosen = exact ?? spawns[0];
  if (chosen) {
    const f = chosen.props.facing;
    return { tx: chosen.x, ty: chosen.y, facing: isFacing(f) ? f : 'down', found: exact !== undefined };
  }
  for (let ty = 0; ty < map.height; ty++) {
    for (let tx = 0; tx < map.width; tx++) {
      if (!isSolidAt(map, tx, ty)) return { tx, ty, facing: 'down', found: false };
    }
  }
  return { tx: 0, ty: 0, facing: 'down', found: false };
}

export function playerCenter(p: Player): Vec {
  return { x: p.x + PLAYER.hitboxW / 2, y: p.y + PLAYER.hitboxH / 2 };
}

function transitionUnder(world: World): MapEntity | null {
  const c = playerCenter(world.player);
  const tx = Math.floor(c.x / TILE);
  const ty = Math.floor(c.y / TILE);
  return world.map.entities.find((e) => e.type === 'transition' && entityContains(e, tx, ty)) ?? null;
}

export function createWorld(map: GameMap, spawnId: string | null): World {
  const spawn = resolveSpawn(map, spawnId);
  const pos = standOnTile(spawn.tx, spawn.ty);
  const world: World = {
    map,
    grid: gridFor(map),
    player: { x: pos.x, y: pos.y, facing: spawn.facing, moving: false, animTime: 0 },
    transitionArmed: false,
    pendingTransition: null,
    time: 0,
  };
  world.transitionArmed = transitionUnder(world) === null;
  return world;
}

/** Advance the simulation by one fixed step. `move` must have length <= 1. */
export function stepWorld(world: World, move: Vec, dt: number): void {
  world.time += dt;
  const p = world.player;
  const moving = move.x !== 0 || move.y !== 0;
  if (moving) {
    p.facing = chooseFacing(p.facing, move);
    const r = moveWithCollision(
      world.grid,
      { x: p.x, y: p.y, w: PLAYER.hitboxW, h: PLAYER.hitboxH },
      move.x * PLAYER.speed * dt,
      move.y * PLAYER.speed * dt,
    );
    p.x = r.x;
    p.y = r.y;
    p.animTime += dt;
  } else {
    p.animTime = 0;
  }
  p.moving = moving;

  const zone = transitionUnder(world);
  if (!zone) {
    world.transitionArmed = true;
  } else if (world.transitionArmed && !world.pendingTransition) {
    const { targetMap, targetSpawn } = zone.props;
    if (typeof targetMap === 'string' && targetMap !== '' && typeof targetSpawn === 'string' && targetSpawn !== '') {
      world.pendingTransition = { targetMap, targetSpawn };
    }
  }
}

const FACING_VEC: Record<Facing, Vec> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** The interactable entity directly in front of the player, if any. */
export function findInteractable(world: World): MapEntity | null {
  const c = playerCenter(world.player);
  const d = FACING_VEC[world.player.facing];
  const tx = Math.floor((c.x + d.x * PLAYER.interactReach) / TILE);
  const ty = Math.floor((c.y + d.y * PLAYER.interactReach) / TILE);
  return world.map.entities.find((e) => e.type === 'sign' && entityContains(e, tx, ty)) ?? null;
}

/** Current walk animation frame (0 or 1). */
export function playerFrame(p: Player): number {
  return p.moving ? Math.floor(p.animTime / PLAYER.animFrameTime) % 2 : 0;
}
