// Generates the TEMPORARY test maps in public/maps. These are labelled
// placeholders for exercising the engine and editor - not world design.
// After generation they are ordinary map files: edit them in the editor.
// Re-running this script overwrites them.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { autoCollisionAt, cellIndex, createEmptyMap, serializeMap, setTile, type GameMap, type LayerName } from '../src/core/mapFormat';
import { TILESET_ID, tileIsSolid } from '../src/core/tileset';

const outDir = resolve(dirname(fileURLToPath(import.meta.url)), '../public/maps');

function rnd(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 362437) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function fillRect(map: GameMap, layer: LayerName, x0: number, y0: number, x1: number, y1: number, tile: string | null): void {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) setTile(map, layer, x, y, tile);
}

function finish(map: GameMap): GameMap {
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) map.collision[cellIndex(map, x, y)] = autoCollisionAt(map, x, y, tileIsSolid);
  }
  return map;
}

function meadow(): GameMap {
  const m = createEmptyMap('test_meadow', 'Test Meadow', 30, 27, TILESET_ID);
  m.properties = { placeholder: true, note: 'Temporary generated test map. Not final world design.' };
  const reserved = new Set<string>();
  const reserve = (x: number, y: number): void => void reserved.add(`${x},${y}`);

  for (let y = 0; y < m.height; y++) {
    for (let x = 0; x < m.width; x++) setTile(m, 'ground', x, y, rnd(x, y, 1) < 0.12 ? 'grass_flowers' : 'grass');
  }
  const tree = (x: number, y: number): void => {
    setTile(m, 'objects', x, y, 'tree');
    if (y > 0) setTile(m, 'foreground', x, y - 1, 'tree_canopy');
    reserve(x, y);
  };
  for (let x = 0; x < m.width; x++) {
    tree(x, 0);
    tree(x, m.height - 1);
  }
  for (let y = 0; y < m.height; y++) {
    tree(0, y);
    tree(m.width - 1, y);
  }

  // Pond with a bridge (water is solid until swimming is implemented).
  fillRect(m, 'ground', 6, 12, 14, 18, 'water');
  fillRect(m, 'ground', 5, 13, 15, 17, 'water');
  fillRect(m, 'objects', 5, 15, 15, 15, 'bridge');
  for (let y = 11; y <= 19; y++) for (let x = 4; x <= 16; x++) reserve(x, y);

  // Paths.
  const path = (x0: number, y0: number, x1: number, y1: number): void => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (m.layers.ground[cellIndex(m, x, y)] !== m.palette.indexOf('water') + 1) setTile(m, 'ground', x, y, 'dirt_path');
        reserve(x, y);
      }
    }
  };
  path(17, 7, 17, 23);
  path(17, 7, 23, 7);
  path(23, 6, 23, 7);
  path(2, 15, 4, 15);
  path(16, 15, 17, 15);

  // Rock face with a cave entrance.
  fillRect(m, 'objects', 20, 2, 26, 5, 'stone_wall');
  setTile(m, 'objects', 23, 5, 'cave_entrance');
  for (let y = 1; y <= 6; y++) for (let x = 19; x <= 27; x++) reserve(x, y);

  // Sign and a little fenced corner.
  setTile(m, 'objects', 18, 21, 'sign');
  reserve(18, 21);
  fillRect(m, 'objects', 21, 19, 25, 19, 'fence');
  fillRect(m, 'ground', 21, 20, 25, 23, 'sand');
  for (let y = 18; y <= 24; y++) for (let x = 20; x <= 26; x++) reserve(x, y);

  // Scatter a few obstacles on free cells.
  for (let y = 2; y < m.height - 2; y++) {
    for (let x = 2; x < m.width - 2; x++) {
      if (reserved.has(`${x},${y}`) || reserved.has(`${x},${y + 1}`)) continue;
      const r = rnd(x, y, 9);
      if (r < 0.03) tree(x, y);
      else if (r < 0.06) setTile(m, 'objects', x, y, 'bush');
      else if (r < 0.08) setTile(m, 'objects', x, y, 'rock');
    }
  }

  m.entities = [
    { id: 'start', type: 'spawn', x: 17, y: 22, w: 1, h: 1, props: { facing: 'down' } },
    { id: 'from_cave', type: 'spawn', x: 23, y: 7, w: 1, h: 1, props: { facing: 'down' } },
    { id: 'to_cave', type: 'transition', x: 23, y: 5, w: 1, h: 1, props: { targetMap: 'test_cave', targetSpawn: 'from_meadow' } },
    {
      id: 'sign_welcome',
      type: 'sign',
      x: 18,
      y: 21,
      w: 1,
      h: 1,
      props: { text: 'Test Meadow. A temporary placeholder map. Open the map editor from the pause menu to change it. The cave is to the north-east.' },
    },
  ];
  return finish(m);
}

function cave(): GameMap {
  const m = createEmptyMap('test_cave', 'Test Cave', 14, 11, TILESET_ID);
  m.kind = 'test';
  m.properties = { placeholder: true, note: 'Temporary generated test map. Not final world design.' };
  fillRect(m, 'ground', 0, 0, m.width - 1, m.height - 1, 'cave_floor');
  fillRect(m, 'objects', 0, 0, m.width - 1, 0, 'cave_wall');
  fillRect(m, 'objects', 0, m.height - 1, m.width - 1, m.height - 1, 'cave_wall');
  fillRect(m, 'objects', 0, 0, 0, m.height - 1, 'cave_wall');
  fillRect(m, 'objects', m.width - 1, 0, m.width - 1, m.height - 1, 'cave_wall');
  fillRect(m, 'objects', 4, 4, 5, 5, 'cave_wall');
  for (const [x, y] of [[9, 3], [10, 6], [3, 8], [11, 2]] as const) setTile(m, 'objects', x, y, 'rock');
  setTile(m, 'objects', 7, 10, 'stairs');
  setTile(m, 'objects', 2, 1, 'sign');
  m.entities = [
    { id: 'from_meadow', type: 'spawn', x: 7, y: 8, w: 1, h: 1, props: { facing: 'up' } },
    { id: 'to_meadow', type: 'transition', x: 7, y: 10, w: 1, h: 1, props: { targetMap: 'test_meadow', targetSpawn: 'from_cave' } },
    { id: 'sign_cave', type: 'sign', x: 2, y: 1, w: 1, h: 1, props: { text: 'Test Cave. Transitions link a zone on one map to a named spawn on another.' } },
  ];
  return finish(m);
}

mkdirSync(outDir, { recursive: true });
const maps = [meadow(), cave()];
for (const map of maps) writeFileSync(resolve(outDir, `${map.id}.json`), serializeMap(map));
writeFileSync(
  resolve(outDir, 'index.json'),
  `${JSON.stringify({ schemaVersion: 1, startMap: 'test_meadow', startSpawn: 'start', maps: maps.map((m) => m.id) }, null, 2)}\n`,
);
console.log(`Wrote ${maps.length} maps to ${outDir}`);
