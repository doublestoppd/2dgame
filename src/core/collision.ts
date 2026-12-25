// Central tile collision. All movement in the game goes through here.

export interface CollisionGrid {
  /** Size in tiles. */
  width: number;
  height: number;
  tileSize: number;
  /** Must return true for out-of-bounds cells so the map edge is a wall. */
  isSolid(tx: number, ty: number): boolean;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const EPS = 1e-6;

/** True if the rectangle (pixels, float) overlaps any solid cell. */
export function rectHitsSolid(grid: CollisionGrid, x: number, y: number, w: number, h: number): boolean {
  const t = grid.tileSize;
  const x0 = Math.floor(x / t);
  const y0 = Math.floor(y / t);
  const x1 = Math.floor((x + w - EPS) / t);
  const y1 = Math.floor((y + h - EPS) / t);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (grid.isSolid(tx, ty)) return true;
    }
  }
  return false;
}

export interface MoveResult {
  x: number;
  y: number;
  hitX: boolean;
  hitY: boolean;
}

/**
 * Move a rectangle by (dx, dy), resolving each axis separately so the mover
 * slides along walls. Large deltas are sub-stepped so nothing tunnels.
 * If the rectangle starts inside a solid it is still allowed to move out.
 */
export function moveWithCollision(grid: CollisionGrid, rect: Rect, dx: number, dy: number): MoveResult {
  const t = grid.tileSize;
  const maxStep = t / 2;
  let { x, y } = rect;
  let hitX = false;
  let hitY = false;

  let remaining = dx;
  while (remaining !== 0 && !hitX) {
    const step = Math.max(-maxStep, Math.min(maxStep, remaining));
    remaining -= step;
    const nx = x + step;
    if (!rectHitsSolid(grid, nx, y, rect.w, rect.h)) {
      x = nx;
    } else if (rectHitsSolid(grid, x, y, rect.w, rect.h)) {
      x = nx; // already embedded: do not trap the mover
    } else {
      // Snap flush against the blocking column.
      x = step > 0 ? Math.floor((nx + rect.w - EPS) / t) * t - rect.w : (Math.floor(nx / t) + 1) * t;
      hitX = true;
    }
  }

  remaining = dy;
  while (remaining !== 0 && !hitY) {
    const step = Math.max(-maxStep, Math.min(maxStep, remaining));
    remaining -= step;
    const ny = y + step;
    if (!rectHitsSolid(grid, x, ny, rect.w, rect.h)) {
      y = ny;
    } else if (rectHitsSolid(grid, x, y, rect.w, rect.h)) {
      y = ny;
    } else {
      y = step > 0 ? Math.floor((ny + rect.h - EPS) / t) * t - rect.h : (Math.floor(ny / t) + 1) * t;
      hitY = true;
    }
  }

  return { x, y, hitX, hitY };
}
