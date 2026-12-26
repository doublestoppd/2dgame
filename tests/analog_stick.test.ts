// A thumb on a touch stick or a gamepad stick never points exactly along an
// axis. Everything that asks for walking "straight" has to work all the same.

import { describe, expect, it } from 'vitest';
import { shippedMaps, sim } from './helpers';

const maps = shippedMaps();
const dir = (deg: number) => ({ x: Math.cos((deg * Math.PI) / 180), y: Math.sin((deg * Math.PI) / 180) });

function cellar() {
  const s = sim(maps, 'd01_f1', maps.get('d01_f1')!.entities.find((e) => e.type === 'spawn')!.id);
  const b = s.g.actors.find((a) => a.id === 'r3_3_block_1')!;
  return { s, b };
}

/** Walk that way until the block has moved one tile and come to rest. */
function push(s: ReturnType<typeof cellar>['s'], b: { x: number; y: number }, deg: number, reach = 1): boolean {
  const from = { x: b.x, y: b.y };
  const d = dir(deg);
  for (let i = 0; i < 60; i++) {
    s.step(1, { x: d.x * reach, y: d.y * reach });
    if (Math.hypot(b.x - from.x, b.y - from.y) >= 16) return true;
  }
  return false;
}

describe('an analogue stick', () => {
  it('pushes a block, however crooked the thumb and wherever he stands against it', () => {
    const failed: string[] = [];
    for (const [side, base, px, py] of [['left', 0, -12, 4], ['right', 180, 18, 4], ['above', 90, 3, -10], ['below', -90, 3, 18]] as const) {
      for (const off of [-4, 0, 4]) for (const crooked of [-30, -20, -8, -1, 0, 1, 8, 20, 30]) for (const reach of [1, 0.5]) {
        const { s, b } = cellar();
        s.place(35, 32);
        s.step(1);
        s.g.p.x = b.x + px + (side === 'above' || side === 'below' ? off : 0);
        s.g.p.y = b.y + py + (side === 'left' || side === 'right' ? off : 0);
        if (!push(s, b, base + crooked, reach)) failed.push(`${side} ${off} ${crooked} ${reach}`);
      }
    }
    expect(failed).toEqual([]);
  });

  it('a clear diagonal walks round a block and does not push it', () => {
    const { s, b } = cellar();
    s.place(35, 32);
    s.step(1);
    const from = { x: b.x, y: b.y };
    const d = dir(45);
    s.step(40, d);
    expect({ x: b.x, y: b.y }).toEqual(from);
  });

  it('opens the Stone Cellar door with a crooked thumb', () => {
    const { s, b } = cellar();
    s.place(35, 32);
    s.step(1);
    expect(push(s, b, 9)).toBe(true);
    expect(push(s, b, -14)).toBe(true);
    s.place(38, 31);
    s.step(1);
    expect(push(s, b, 90 + 12)).toBe(true);
    expect(push(s, b, 90 - 11)).toBe(true);
    s.step(5);
    expect(s.g.flag('t.cellar_plate')).toBe(true);
  });
});
