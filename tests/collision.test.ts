import { describe, expect, it } from 'vitest';
import { cameraFor } from '../src/core/camera';
import { moveWithCollision, rectHitsSolid, type CollisionGrid } from '../src/core/collision';
import { PLAYER, SIM_DT, TILE } from '../src/core/config';
import { createEmptyMap, setSolid, type GameMap } from '../src/core/mapFormat';
import { normalizeMove } from '../src/core/movement';
import { createWorld, findInteractable, gridFor, stepWorld } from '../src/core/world';

/** Grid from ASCII art: '#' solid, anything else open. */
function grid(rows: string[]): CollisionGrid {
  return {
    width: rows[0]!.length,
    height: rows.length,
    tileSize: 16,
    isSolid: (x, y) => y < 0 || x < 0 || y >= rows.length || x >= rows[0]!.length || rows[y]![x] === '#',
  };
}

function mapFrom(rows: string[]): GameMap {
  const m = createEmptyMap('t', 't', rows[0]!.length, rows.length, 't');
  rows.forEach((r, y) => [...r].forEach((c, x) => setSolid(m, x, y, c === '#')));
  return m;
}

describe('tile collision', () => {
  const g = grid(['.....', '..#..', '.....']);

  it('detects overlap with solid cells and treats edges as exclusive', () => {
    expect(rectHitsSolid(g, 32, 16, 10, 8)).toBe(true);
    expect(rectHitsSolid(g, 22, 16, 10, 8)).toBe(false); // right edge touches x=32
    expect(rectHitsSolid(g, 48, 16, 10, 8)).toBe(false);
    expect(rectHitsSolid(g, 32, 8, 10, 8)).toBe(false); // bottom edge touches y=16
  });

  it('stops flush against a wall from every side', () => {
    expect(moveWithCollision(g, { x: 16, y: 18, w: 10, h: 8 }, 20, 0)).toMatchObject({ x: 22, hitX: true });
    expect(moveWithCollision(g, { x: 52, y: 18, w: 10, h: 8 }, -20, 0)).toMatchObject({ x: 48, hitX: true });
    expect(moveWithCollision(g, { x: 34, y: 2, w: 10, h: 8 }, 0, 20)).toMatchObject({ y: 8, hitY: true });
    expect(moveWithCollision(g, { x: 34, y: 36, w: 10, h: 8 }, 0, -20)).toMatchObject({ y: 32, hitY: true });
  });

  it('slides along a wall when moving diagonally into it', () => {
    const r = moveWithCollision(g, { x: 20, y: 18, w: 10, h: 8 }, 5, 3);
    expect(r.x).toBe(22);
    expect(r.y).toBe(21);
    expect(r.hitX).toBe(true);
    expect(r.hitY).toBe(false);
  });

  it('never tunnels through a wall, even with a huge step', () => {
    const r = moveWithCollision(g, { x: 2, y: 18, w: 10, h: 8 }, 500, 0);
    expect(r.x).toBe(22);
  });

  it('treats the outside of the map as solid', () => {
    expect(moveWithCollision(g, { x: 4, y: 4, w: 10, h: 8 }, -50, -50)).toMatchObject({ x: 0, y: 0 });
    expect(moveWithCollision(g, { x: 60, y: 30, w: 10, h: 8 }, 50, 50)).toMatchObject({ x: 70, y: 40 });
  });

  it('moves freely in open space', () => {
    expect(moveWithCollision(g, { x: 2, y: 2, w: 10, h: 8 }, 1.25, 0.5)).toEqual({ x: 3.25, y: 2.5, hitX: false, hitY: false });
  });
});

describe('player in a map', () => {
  const rows = ['#######', '#.....#', '#..#..#', '#.....#', '#######'];

  it('cannot leave a walled room no matter how long it pushes', () => {
    const m = mapFrom(rows);
    m.entities.push({ id: 's', type: 'spawn', x: 1, y: 1, w: 1, h: 1, props: {} });
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const) {
      const w = createWorld(m, 's');
      for (let i = 0; i < 600; i++) stepWorld(w, normalizeMove(dx, dy), SIM_DT);
      expect(rectHitsSolid(gridFor(m), w.player.x, w.player.y, PLAYER.hitboxW, PLAYER.hitboxH)).toBe(false);
      expect(w.player.x).toBeGreaterThanOrEqual(TILE);
      expect(w.player.x + PLAYER.hitboxW).toBeLessThanOrEqual(6 * TILE);
      expect(w.player.y).toBeGreaterThanOrEqual(TILE);
      expect(w.player.y + PLAYER.hitboxH).toBeLessThanOrEqual(4 * TILE);
    }
  });

  it('fires a transition once on entry and not again until the player leaves the zone', () => {
    const m = mapFrom(['.....', '.....']);
    m.entities.push(
      { id: 's', type: 'spawn', x: 0, y: 0, w: 1, h: 1, props: {} },
      { id: 'arrive', type: 'spawn', x: 3, y: 0, w: 1, h: 1, props: {} },
      { id: 'door', type: 'transition', x: 3, y: 0, w: 1, h: 1, props: { targetMap: 'other', targetSpawn: 'a' } },
    );
    const w = createWorld(m, 's');
    for (let i = 0; i < 120 && !w.pendingTransition; i++) stepWorld(w, { x: 1, y: 0 }, SIM_DT);
    expect(w.pendingTransition).toEqual({ targetMap: 'other', targetSpawn: 'a' });

    // Arriving on top of a transition must not bounce the player straight back.
    const arrived = createWorld(m, 'arrive');
    for (let i = 0; i < 30; i++) stepWorld(arrived, { x: 0, y: 0 }, SIM_DT);
    expect(arrived.pendingTransition).toBeNull();
    for (let i = 0; i < 60; i++) stepWorld(arrived, { x: -1, y: 0 }, SIM_DT);
    expect(arrived.pendingTransition).toBeNull();
    for (let i = 0; i < 60 && !arrived.pendingTransition; i++) stepWorld(arrived, { x: 1, y: 0 }, SIM_DT);
    expect(arrived.pendingTransition).not.toBeNull();
  });

  it('finds a sign only when facing it from the next tile', () => {
    const m = mapFrom(['...', '.#.', '...']);
    m.entities.push(
      { id: 'below', type: 'spawn', x: 1, y: 2, w: 1, h: 1, props: { facing: 'up' } },
      { id: 'away', type: 'spawn', x: 1, y: 2, w: 1, h: 1, props: { facing: 'down' } },
      { id: 'sign', type: 'sign', x: 1, y: 1, w: 1, h: 1, props: { text: 'hi' } },
    );
    const facing = createWorld(m, 'below');
    for (let i = 0; i < 30; i++) stepWorld(facing, { x: 0, y: -1 }, SIM_DT);
    expect(findInteractable(facing)?.id).toBe('sign');
    expect(findInteractable(createWorld(m, 'away'))).toBeNull();
  });

  it('falls back safely when a spawn id is missing', () => {
    const m = mapFrom(['#.', '..']);
    const w = createWorld(m, 'nope');
    expect(rectHitsSolid(gridFor(m), w.player.x, w.player.y, PLAYER.hitboxW, PLAYER.hitboxH)).toBe(false);
  });
});

describe('camera', () => {
  it('centres on the target on whole pixels', () => {
    expect(cameraFor(400.4, 300.6, 160, 144, 1000, 1000)).toEqual({ x: 320, y: 229 });
  });
  it('clamps to the map bounds', () => {
    expect(cameraFor(5, 5, 160, 144, 480, 432)).toEqual({ x: 0, y: 0 });
    expect(cameraFor(479, 431, 160, 144, 480, 432)).toEqual({ x: 320, y: 288 });
  });
  it('centres maps smaller than the viewport', () => {
    expect(cameraFor(10, 10, 160, 144, 96, 80)).toEqual({ x: -32, y: -32 });
  });
});
