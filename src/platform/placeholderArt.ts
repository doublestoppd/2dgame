// PLACEHOLDER ART - original, generated in code, intended to be replaced.
// Every tile and sprite here is drawn pixel by pixel at load time so the
// project ships with no binary assets. To swap in real art later, build an
// Atlas from an image instead; nothing else needs to change.

import { TILE } from '../core/config';
import type { Facing } from '../core/movement';
import { TILES } from '../core/tileset';

export interface Atlas {
  image: CanvasImageSource;
  /** Source x/y for a tile id and animation frame; null if unknown. */
  tile(id: string, frame: number): { sx: number; sy: number } | null;
  /** Source x/y of a 16x16 player frame. */
  player(facing: Facing, frame: number): { sx: number; sy: number };
}

type Ctx = CanvasRenderingContext2D;

function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function fill(c: Ctx, ox: number, oy: number, color: string): void {
  c.fillStyle = color;
  c.fillRect(ox, oy, TILE, TILE);
}

function rect(c: Ctx, ox: number, oy: number, x: number, y: number, w: number, h: number, color: string): void {
  c.fillStyle = color;
  c.fillRect(ox + x, oy + y, w, h);
}

function speckle(c: Ctx, ox: number, oy: number, color: string, density: number, seed: number): void {
  c.fillStyle = color;
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) if (hash(x, y, seed) < density) c.fillRect(ox + x, oy + y, 1, 1);
}

/** Filled ellipse with a darker lower rim and a highlight, for foliage/rocks. */
function blob(c: Ctx, ox: number, oy: number, cx: number, cy: number, rx: number, ry: number, base: string, dark: string, light: string): void {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const d = dx * dx + dy * dy;
      if (d > 1) continue;
      let color = base;
      if (d > 0.7 && dy > -0.2) color = dark;
      else if (dx < -0.1 && dy < -0.2 && d < 0.55 && hash(x, y, 7) < 0.6) color = light;
      c.fillStyle = color;
      c.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

function bricks(c: Ctx, ox: number, oy: number, base: string, mortar: string, light: string): void {
  fill(c, ox, oy, base);
  for (let row = 0; row < 4; row++) {
    rect(c, ox, oy, 0, row * 4 + 3, TILE, 1, mortar);
    rect(c, ox, oy, 0, row * 4, TILE, 1, light);
    const shift = row % 2 === 0 ? 0 : 4;
    for (let x = shift + 3; x < TILE; x += 8) rect(c, ox, oy, x, row * 4, 1, 3, mortar);
  }
}

const DRAW: Record<string, (c: Ctx, ox: number, oy: number, frame: number) => void> = {
  grass(c, ox, oy) {
    fill(c, ox, oy, '#a5c46e');
    speckle(c, ox, oy, '#93b55f', 0.1, 1);
    speckle(c, ox, oy, '#6f9f52', 0.025, 2);
  },
  grass_flowers(c, ox, oy) {
    DRAW.grass!(c, ox, oy, 0);
    for (const [x, y] of [[3, 4], [10, 2], [12, 11], [5, 12]] as const) {
      rect(c, ox, oy, x, y, 2, 2, '#f4efd0');
      rect(c, ox, oy, x, y, 1, 1, '#e59a7a');
    }
  },
  dirt_path(c, ox, oy) {
    fill(c, ox, oy, '#e6d5a1');
    speckle(c, ox, oy, '#d2bf88', 0.1, 3);
    speckle(c, ox, oy, '#b9a570', 0.02, 4);
  },
  sand(c, ox, oy) {
    fill(c, ox, oy, '#dbad68');
    speckle(c, ox, oy, '#f1d69b', 0.1, 5);
    speckle(c, ox, oy, '#c4955a', 0.03, 6);
  },
  water(c, ox, oy, frame) {
    fill(c, ox, oy, '#4a8db5');
    speckle(c, ox, oy, '#3f7ea8', 0.12, 8);
    const s = frame * 4;
    for (const [x, y] of [[1, 3], [9, 6], [4, 10], [12, 13]] as const) {
      rect(c, ox, oy, (x + s) % 13, y, 3, 1, '#abdcd8');
    }
  },
  stone_floor(c, ox, oy) {
    fill(c, ox, oy, '#a39f95');
    speckle(c, ox, oy, '#99958b', 0.15, 9);
    rect(c, ox, oy, 0, 15, TILE, 1, '#7f7b72');
    rect(c, ox, oy, 15, 0, 1, TILE, '#7f7b72');
    rect(c, ox, oy, 7, 7, 1, 8, '#8a867c');
  },
  wood_floor(c, ox, oy) {
    fill(c, ox, oy, '#b58a5a');
    for (let y = 3; y < TILE; y += 4) rect(c, ox, oy, 0, y, TILE, 1, '#8f6a42');
    rect(c, ox, oy, 5, 0, 1, 3, '#8f6a42');
    rect(c, ox, oy, 11, 4, 1, 3, '#8f6a42');
    rect(c, ox, oy, 3, 8, 1, 3, '#8f6a42');
    rect(c, ox, oy, 9, 12, 1, 3, '#8f6a42');
  },
  cave_floor(c, ox, oy) {
    fill(c, ox, oy, '#5c5763');
    speckle(c, ox, oy, '#6b6672', 0.12, 10);
    speckle(c, ox, oy, '#4c4753', 0.05, 11);
  },
  tree(c, ox, oy) {
    rect(c, ox, oy, 6, 8, 4, 8, '#6b4a2f');
    rect(c, ox, oy, 6, 8, 1, 8, '#4f3622');
    rect(c, ox, oy, 5, 15, 6, 1, '#4f3622');
    blob(c, ox, oy, 8, 5, 7.5, 5.5, '#37694a', '#203e35', '#5f9a4e');
  },
  bush(c, ox, oy) {
    blob(c, ox, oy, 8, 10, 7, 5.5, '#4a8a55', '#203e35', '#7fb86a');
  },
  rock(c, ox, oy) {
    blob(c, ox, oy, 8, 10, 6.5, 5, '#99958b', '#41434a', '#c9bca1');
  },
  stone_wall(c, ox, oy) {
    bricks(c, ox, oy, '#8a867c', '#41434a', '#a8a499');
  },
  cave_wall(c, ox, oy) {
    bricks(c, ox, oy, '#3f3a47', '#221f29', '#4f4958');
  },
  fence(c, ox, oy) {
    rect(c, ox, oy, 0, 6, TILE, 2, '#b58a5a');
    rect(c, ox, oy, 0, 11, TILE, 2, '#b58a5a');
    rect(c, ox, oy, 0, 8, TILE, 1, '#6b4a2f');
    rect(c, ox, oy, 0, 13, TILE, 1, '#6b4a2f');
    for (const x of [2, 11]) {
      rect(c, ox, oy, x, 3, 3, 13, '#8f6a42');
      rect(c, ox, oy, x, 3, 3, 1, '#d2a877');
    }
  },
  sign(c, ox, oy) {
    rect(c, ox, oy, 7, 9, 2, 7, '#6b4a2f');
    rect(c, ox, oy, 2, 2, 12, 8, '#b58a5a');
    rect(c, ox, oy, 2, 9, 12, 1, '#6b4a2f');
    rect(c, ox, oy, 2, 2, 12, 1, '#d2a877');
    rect(c, ox, oy, 4, 4, 8, 1, '#4f3622');
    rect(c, ox, oy, 4, 6, 6, 1, '#4f3622');
  },
  cave_entrance(c, ox, oy) {
    bricks(c, ox, oy, '#8a867c', '#41434a', '#a8a499');
    rect(c, ox, oy, 3, 3, 10, 13, '#15121a');
    rect(c, ox, oy, 4, 2, 8, 1, '#15121a');
    rect(c, ox, oy, 3, 13, 10, 3, '#2a2531');
  },
  stairs(c, ox, oy) {
    for (let y = 0; y < TILE; y += 4) {
      rect(c, ox, oy, 0, y, TILE, 3, '#c9bca1');
      rect(c, ox, oy, 0, y + 3, TILE, 1, '#7f7b72');
    }
    rect(c, ox, oy, 0, 0, 1, TILE, '#99958b');
    rect(c, ox, oy, 15, 0, 1, TILE, '#99958b');
  },
  bridge(c, ox, oy) {
    fill(c, ox, oy, '#b58a5a');
    for (let x = 3; x < TILE; x += 4) rect(c, ox, oy, x, 0, 1, TILE, '#8f6a42');
    rect(c, ox, oy, 0, 0, TILE, 2, '#6b4a2f');
    rect(c, ox, oy, 0, 14, TILE, 2, '#6b4a2f');
    rect(c, ox, oy, 0, 2, TILE, 1, '#d2a877');
  },
  tree_canopy(c, ox, oy) {
    blob(c, ox, oy, 8, 10, 8, 6.5, '#37694a', '#203e35', '#5f9a4e');
  },
  arch_top(c, ox, oy) {
    rect(c, ox, oy, 0, 8, TILE, 8, '#8a867c');
    rect(c, ox, oy, 0, 8, TILE, 1, '#a8a499');
    rect(c, ox, oy, 0, 15, TILE, 1, '#41434a');
    rect(c, ox, oy, 7, 9, 1, 6, '#41434a');
  },
};

const PLAYER_ROW: Record<Facing, number> = { down: 0, up: 1, left: 2, right: 3 };

function drawPlayer(c: Ctx, ox: number, oy: number, facing: Facing, frame: number): void {
  const skin = '#f0c8a0';
  const hat = '#e0c070';
  const hatDark = '#b8964a';
  const coat = '#2f6f8f';
  const coatDark = '#225168';
  const legs = '#3b3350';
  const hair = '#6b4a2f';
  const dark = '#1f1a24';
  const r = (x: number, y: number, w: number, h: number, color: string): void => rect(c, ox, oy, x, y, w, h, color);

  // Soft ground shadow.
  r(4, 15, 8, 1, 'rgba(0,0,0,0.25)');
  // Legs: the two frames alternate which leg is lifted.
  const lift = frame === 1;
  if (facing === 'left' || facing === 'right') {
    r(lift ? 5 : 6, 13, 2, 2, legs);
    r(lift ? 9 : 8, 13, 2, 2, legs);
  } else {
    r(5, 13, 2, lift ? 1 : 2, legs);
    r(9, 13, 2, lift ? 2 : 1, legs);
  }
  // Body and arms.
  r(4, 8, 8, 5, coat);
  r(4, 12, 8, 1, coatDark);
  if (facing === 'down' || facing === 'up') {
    r(3, 9, 1, 3, skin);
    r(12, 9, 1, 3, skin);
    if (facing === 'down') r(7, 8, 2, 4, coatDark);
  } else {
    r(facing === 'left' ? 6 : 9, 9, 1, 3, skin);
  }
  // Head.
  r(5, 3, 6, 5, skin);
  if (facing === 'up') r(5, 3, 6, 4, hair);
  else if (facing === 'down') {
    r(6, 5, 1, 2, dark);
    r(9, 5, 1, 2, dark);
  } else if (facing === 'left') {
    r(5, 5, 1, 2, dark);
    r(9, 3, 2, 4, hair);
  } else {
    r(10, 5, 1, 2, dark);
    r(5, 3, 2, 4, hair);
  }
  // Straw hat.
  r(5, 0, 6, 2, hat);
  r(3, 2, 10, 1, hat);
  r(3, 3, 10, 1, hatDark);
}

/** Build the placeholder atlas on an offscreen canvas. */
export function buildPlaceholderAtlas(): Atlas {
  const cols = 16;
  const slots: { id: string; frame: number }[] = [];
  for (const t of TILES) for (let f = 0; f < (t.frames ?? 1); f++) slots.push({ id: t.id, frame: f });
  const tileRows = Math.ceil(slots.length / cols);
  const canvas = document.createElement('canvas');
  canvas.width = cols * TILE;
  canvas.height = (tileRows + 4) * TILE;
  const c = canvas.getContext('2d')!;
  const where = new Map<string, { sx: number; sy: number }>();
  slots.forEach((slot, i) => {
    const sx = (i % cols) * TILE;
    const sy = Math.floor(i / cols) * TILE;
    where.set(`${slot.id}#${slot.frame}`, { sx, sy });
    const draw = DRAW[slot.id];
    if (draw) draw(c, sx, sy, slot.frame);
    else fill(c, sx, sy, '#ff00ff'); // loud "missing art" marker
  });
  const playerY = tileRows * TILE;
  for (const facing of Object.keys(PLAYER_ROW) as Facing[]) {
    for (let f = 0; f < 2; f++) drawPlayer(c, f * TILE, playerY + PLAYER_ROW[facing] * TILE, facing, f);
  }
  const frames = new Map(TILES.map((t) => [t.id, t.frames ?? 1]));
  return {
    image: canvas,
    tile: (id, frame) => where.get(`${id}#${frame % (frames.get(id) ?? 1)}`) ?? null,
    player: (facing, frame) => ({ sx: (frame % 2) * TILE, sy: playerY + PLAYER_ROW[facing] * TILE }),
  };
}
