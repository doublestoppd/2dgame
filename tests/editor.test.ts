import { describe, expect, it } from 'vitest';
import { ENTITY_TYPE_BY_ID } from '../src/core/entityTypes';
import { createEmptyMap, getTileId, isSolidAt, parseMap, serializeMap, TERRAIN, terrainAt, type GameMap, type MapEntity } from '../src/core/mapFormat';
import { isDungeonComplete } from '../src/core/progression';
import { loadSave, maxHp } from '../src/game/save';
import { checkMap, checkWorld, editorChecks, sortIssues, type ContentTables } from '../src/editor/checks';
import { readFileSync } from 'node:fs';
import { centredOrigin, cleanRecent, COMPACT_MAX_WIDTH, fitZoom, issueBadge, layoutMode, mapTitleNote, pushRecent, sheetHeights, snapSheet, toastDuration } from '../src/editor/touchUi';
import { History, metaCommand, replaceCommand, StrokeRecorder, takeMeta } from '../src/editor/history';
import {
  autoTerrainRect,
  changedMapTexts,
  clipRect,
  coerceLoose,
  coerceProp,
  defaultProps,
  duplicateEntity,
  entityAt,
  entityIdProblem,
  entitySpriteId,
  extraPropKeys,
  fieldValue,
  fillRect,
  floodFill,
  floodTerrain,
  looseTypeOf,
  mapDungeon,
  moveEntity,
  paintBrush,
  paintCell,
  paintTerrain,
  pickTile,
  playtestMapTexts,
  propKeyProblem,
  resizeEntity,
  resizeMap,
  terrainBrush,
  terrainRect,
  uniqueEntityId,
  withTempSpawn,
} from '../src/editor/ops';
import { buildTestSave, defaultTestInventory, normalizeTestInventory, parseFlagList } from '../src/editor/testSave';

function blank(w = 5, h = 4): GameMap {
  return createEmptyMap('m', 'm', w, h, 'aldermere-v1');
}
function ent(id: string, type: string, x: number, y: number, props: MapEntity['props'] = {}, w = 1, h = 1): MapEntity {
  return { id, type, x, y, w, h, props };
}
/** Run one edit as an undoable step and check undo/redo restore it exactly. */
function roundTrip(m: GameMap, label: string, fn: (rec: StrokeRecorder) => void): void {
  const h = new History();
  const before = serializeMap(m);
  const rec = new StrokeRecorder(m);
  fn(rec);
  h.push(rec.finish(label));
  const after = serializeMap(m);
  expect(after, `${label} changed something`).not.toBe(before);
  expect(h.undo(m)).toBe(label);
  // Palette entries are append-only, so compare the cells.
  expect(JSON.stringify([m.layers, m.collision])).toBe(JSON.stringify([parseMap(before).map!.layers, parseMap(before).map!.collision]));
  expect(h.redo(m)).toBe(label);
  expect(serializeMap(m)).toBe(after);
}

describe('editor painting', () => {
  it('paints tiles and sets terrain from the tile defaults', () => {
    const m = blank();
    const rec = new StrokeRecorder(m);
    paintCell(m, rec, 'ground', 1, 1, 'grass', true);
    paintCell(m, rec, 'objects', 1, 1, 'tree', true);
    paintCell(m, rec, 'ground', 2, 1, 'water', true);
    expect(terrainAt(m, 2, 1)).toBe(TERRAIN.deep);
    paintCell(m, rec, 'objects', 2, 1, 'bridge', true);
    expect(getTileId(m, 'objects', 1, 1)).toBe('tree');
    expect(isSolidAt(m, 1, 1)).toBe(true);
    expect(terrainAt(m, 2, 1)).toBe(TERRAIN.floor); // bridge over water is walkable
    paintCell(m, rec, 'objects', 2, 1, null, true);
    expect(terrainAt(m, 2, 1)).toBe(TERRAIN.deep); // water again
    paintCell(m, rec, 'ground', 3, 1, 'lava', true);
    paintCell(m, rec, 'ground', 4, 1, 'ice', true);
    paintCell(m, rec, 'ground', 0, 2, 'shallows', true);
    paintCell(m, rec, 'ground', 1, 2, 'pit', true);
    paintCell(m, rec, 'ground', 2, 2, 'poison', true);
    paintCell(m, rec, 'ground', 3, 2, 'current', true);
    expect([terrainAt(m, 3, 1), terrainAt(m, 4, 1), terrainAt(m, 0, 2), terrainAt(m, 1, 2), terrainAt(m, 2, 2), terrainAt(m, 3, 2)]).toEqual([
      TERRAIN.lava, TERRAIN.ice, TERRAIN.shallow, TERRAIN.pit, TERRAIN.poison, TERRAIN.current,
    ]);
    // Erasing the ground makes the cell plain floor again.
    paintCell(m, rec, 'ground', 3, 1, null, true);
    expect(terrainAt(m, 3, 1)).toBe(TERRAIN.floor);
  });

  it('foreground tiles never change terrain', () => {
    const m = blank();
    const rec = new StrokeRecorder(m);
    paintCell(m, rec, 'ground', 0, 0, 'water', true);
    paintCell(m, rec, 'foreground', 0, 0, 'tree_canopy', true);
    expect(terrainAt(m, 0, 0)).toBe(TERRAIN.deep);
  });

  it('leaves terrain alone when auto terrain is off, and ignores out-of-bounds cells', () => {
    const m = blank();
    const rec = new StrokeRecorder(m);
    paintCell(m, rec, 'objects', 0, 0, 'tree', false);
    paintCell(m, rec, 'objects', 99, 99, 'tree', true);
    expect(isSolidAt(m, 0, 0)).toBe(false);
    expect(rec.finish('x')).not.toBeNull();
  });

  it('flood fills only the connected area', () => {
    const m = blank();
    const rec = new StrokeRecorder(m);
    for (let y = 0; y < 4; y++) paintCell(m, rec, 'ground', 2, y, 'water', true);
    floodFill(m, rec, 'ground', 0, 0, 'grass', true);
    expect(getTileId(m, 'ground', 1, 3)).toBe('grass');
    expect(getTileId(m, 'ground', 2, 0)).toBe('water');
    expect(getTileId(m, 'ground', 3, 0)).toBeNull();
    // Filling with the same tile, or outside the map, does nothing.
    floodFill(m, rec, 'ground', 0, 0, 'grass', true);
    floodFill(m, rec, 'ground', -1, 0, 'water', true);
    expect(getTileId(m, 'ground', 0, 0)).toBe('grass');
  });

  it('flood fills a big map without running out of stack', () => {
    const m = blank(240, 216);
    const rec = new StrokeRecorder(m);
    floodFill(m, rec, 'ground', 100, 100, 'water', true);
    expect(m.layers.ground.every((r) => r === 1)).toBe(true);
    expect(m.collision.every((k) => k === TERRAIN.deep)).toBe(true);
  });

  it('fills a rectangle given in any corner order, clipped to the map', () => {
    const m = blank();
    const rec = new StrokeRecorder(m);
    fillRect(m, rec, 'objects', 3, 2, 1, 1, 'tree', true);
    const solid = m.collision.map((k, i) => (k === TERRAIN.solid ? i : -1)).filter((i) => i >= 0);
    expect(solid).toEqual([6, 7, 8, 11, 12, 13]);
    expect(getTileId(m, 'objects', 0, 1)).toBeNull();
    fillRect(m, rec, 'ground', -5, -5, 99, 0, 'grass', true); // whole top row
    expect([0, 1, 2, 3, 4].map((x) => getTileId(m, 'ground', x, 0))).toEqual(['grass', 'grass', 'grass', 'grass', 'grass']);
    expect(getTileId(m, 'ground', 0, 1)).toBeNull();
    fillRect(m, rec, 'objects', 1, 1, 3, 2, null, true); // erase box
    expect(m.collision.every((k) => k === TERRAIN.floor)).toBe(true);
    expect(clipRect(m, 10, 10, 20, 20)).toBeNull();
    fillRect(m, rec, 'ground', 10, 10, 20, 20, 'water', true); // fully outside: nothing
    expect(m.layers.ground.filter((r) => r !== 0)).toHaveLength(5);
  });

  it('paints with a wide brush', () => {
    const m = blank();
    const rec = new StrokeRecorder(m);
    paintBrush(m, rec, 'ground', 2, 2, 3, 'grass', true);
    expect(m.layers.ground.filter((r) => r !== 0)).toHaveLength(9);
    paintBrush(m, rec, 'ground', 0, 0, 3, 'grass', true); // partly off the map
    expect(getTileId(m, 'ground', 0, 0)).toBe('grass');
  });

  it('picks the tile on a layer', () => {
    const m = blank();
    const rec = new StrokeRecorder(m);
    paintCell(m, rec, 'ground', 1, 1, 'sand', true);
    expect(pickTile(m, 'ground', 1, 1)).toBe('sand');
    expect(pickTile(m, 'objects', 1, 1)).toBeNull();
    expect(pickTile(m, 'ground', 50, 1)).toBeNull();
  });
});

describe('terrain brush', () => {
  it('paints every terrain kind without touching tiles, and clamps bad kinds', () => {
    const m = blank(9, 2);
    const rec = new StrokeRecorder(m);
    for (let k = 0; k <= 8; k++) paintTerrain(m, rec, k, 0, k);
    expect(m.collision.slice(0, 9)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    paintTerrain(m, rec, 0, 1, 99);
    paintTerrain(m, rec, 1, 1, -3);
    paintTerrain(m, rec, 50, 50, 1);
    expect(m.collision.slice(9, 11)).toEqual([8, 0]);
    expect(m.layers.ground.every((r) => r === 0)).toBe(true);
    expect(parseMap(serializeMap(m)).map).not.toBeNull();
  });

  it('terrain box, wide brush, flood and recalculation', () => {
    const m = blank();
    const rec = new StrokeRecorder(m);
    terrainRect(m, rec, 0, 0, 1, 3, TERRAIN.lava);
    expect(m.collision.filter((k) => k === TERRAIN.lava)).toHaveLength(8);
    floodTerrain(m, rec, 4, 0, TERRAIN.ice);
    expect(m.collision.filter((k) => k === TERRAIN.ice)).toHaveLength(12);
    expect(terrainAt(m, 0, 0)).toBe(TERRAIN.lava);
    terrainBrush(m, rec, 3, 2, 2, TERRAIN.pit);
    expect(m.collision.filter((k) => k === TERRAIN.pit)).toHaveLength(4);
    // Recalculate from tiles: no tiles anywhere, so everything is floor.
    paintCell(m, rec, 'objects', 2, 2, 'rock', false);
    autoTerrainRect(m, rec, 0, 0, 4, 3);
    expect(m.collision.filter((k) => k !== TERRAIN.floor)).toEqual([TERRAIN.solid]);
  });
});

describe('undo / redo', () => {
  it('restores the exact previous map, stroke by stroke', () => {
    const m = blank();
    const h = new History();
    const states = [serializeMap(m)];
    const stroke = (fn: (rec: StrokeRecorder) => void): void => {
      const rec = new StrokeRecorder(m);
      fn(rec);
      h.push(rec.finish('stroke'));
      states.push(serializeMap(m));
    };
    stroke((r) => floodFill(m, r, 'ground', 0, 0, 'grass', true));
    stroke((r) => {
      paintCell(m, r, 'objects', 1, 1, 'tree', true);
      paintCell(m, r, 'objects', 1, 1, 'rock', true); // same cell twice in one stroke
      paintCell(m, r, 'objects', 2, 1, 'tree', true);
    });
    stroke((r) => r.set('collision', 0, 1));

    // Palette entries are append-only, so compare the visible content.
    const content = (): string => JSON.stringify([m.layers, m.collision].map((x) => x)) + m.palette.join();
    const final = content();
    expect(h.undo(m)).toBe('stroke');
    expect(isSolidAt(m, 0, 0)).toBe(false);
    h.undo(m);
    expect(getTileId(m, 'objects', 1, 1)).toBeNull();
    expect(isSolidAt(m, 1, 1)).toBe(false);
    h.undo(m);
    expect(getTileId(m, 'ground', 0, 0)).toBeNull();
    expect(h.canUndo()).toBe(false);
    expect(h.undo(m)).toBeNull();
    h.redo(m);
    h.redo(m);
    h.redo(m);
    expect(content()).toBe(final);
    expect(serializeMap(m)).toBe(states[3]);
    expect(h.canRedo()).toBe(false);
  });

  it('undoes and redoes every kind of cell edit', () => {
    const seed = (): GameMap => {
      const m = blank();
      const rec = new StrokeRecorder(m);
      fillRect(m, rec, 'ground', 0, 0, 4, 3, 'grass', true);
      fillRect(m, rec, 'ground', 2, 0, 2, 3, 'water', true);
      return m;
    };
    let m = seed();
    roundTrip(m, 'paint', (r) => paintCell(m, r, 'objects', 1, 1, 'tree', true));
    m = seed();
    roundTrip(m, 'erase', (r) => paintCell(m, r, 'ground', 2, 1, null, true));
    m = seed();
    roundTrip(m, 'wide brush', (r) => paintBrush(m, r, 'ground', 1, 1, 3, 'sand', true));
    m = seed();
    roundTrip(m, 'box', (r) => fillRect(m, r, 'objects', 0, 0, 3, 2, 'rock', true));
    m = seed();
    roundTrip(m, 'fill', (r) => floodFill(m, r, 'ground', 0, 0, 'lava', true));
    m = seed();
    roundTrip(m, 'terrain', (r) => paintTerrain(m, r, 0, 0, TERRAIN.pit));
    m = seed();
    roundTrip(m, 'terrain brush', (r) => terrainBrush(m, r, 1, 1, 2, TERRAIN.ice));
    m = seed();
    roundTrip(m, 'terrain box', (r) => terrainRect(m, r, 0, 0, 4, 0, TERRAIN.solid));
    m = seed();
    roundTrip(m, 'terrain fill', (r) => floodTerrain(m, r, 0, 0, TERRAIN.poison));
    m = seed();
    paintTerrain(m, new StrokeRecorder(m), 0, 0, TERRAIN.lava);
    roundTrip(m, 'recalculate', (r) => autoTerrainRect(m, r, 0, 0, 4, 3));
  });

  it('undo also removes tile ids the stroke added, so the map is exactly as before', () => {
    const m = blank();
    const h = new History();
    const first = new StrokeRecorder(m);
    paintCell(m, first, 'ground', 0, 0, 'grass', true);
    h.push(first.finish('grass'));
    const before = serializeMap(m);
    const rec = new StrokeRecorder(m);
    paintCell(m, rec, 'ground', 1, 0, 'snow', true);
    paintCell(m, rec, 'objects', 1, 0, 'tree', true);
    h.push(rec.finish('snow + tree'));
    const after = serializeMap(m);
    expect(m.palette).toEqual(['grass', 'snow', 'tree']);
    h.undo(m);
    expect(serializeMap(m)).toBe(before);
    h.redo(m);
    expect(serializeMap(m)).toBe(after);
    h.undo(m);
    h.undo(m);
    expect(serializeMap(m)).toBe(serializeMap(blank()));
    // A stroke that ends up changing nothing leaves no palette entry behind.
    const noop = new StrokeRecorder(m);
    paintCell(m, noop, 'ground', 0, 0, 'sand', false);
    paintCell(m, noop, 'ground', 0, 0, null, false);
    expect(noop.finish('noop')).toBeNull();
    expect(m.palette).toEqual([]);
  });

  it('a cancelled stroke leaves the map untouched', () => {
    const m = blank();
    const before = serializeMap(m);
    const rec = new StrokeRecorder(m);
    fillRect(m, rec, 'objects', 0, 0, 4, 3, 'tree', true);
    expect(rec.dirty).toBe(true);
    rec.cancel();
    expect(serializeMap(m)).toBe(before);
    expect(rec.dirty).toBe(false);
    expect(rec.finish('x')).toBeNull();
  });

  it('drops strokes that changed nothing and clears redo after a new edit', () => {
    const m = blank();
    const h = new History();
    const noop = new StrokeRecorder(m);
    noop.set('collision', 0, 0);
    h.push(noop.finish('noop'));
    expect(h.canUndo()).toBe(false);

    const a = new StrokeRecorder(m);
    a.set('collision', 0, 1);
    h.push(a.finish('a'));
    h.undo(m);
    expect(h.canRedo()).toBe(true);
    const b = new StrokeRecorder(m);
    b.set('collision', 1, 1);
    h.push(b.finish('b'));
    expect(h.canRedo()).toBe(false);
  });

  it('keeps undo memory bounded by step count and by size', () => {
    const m = blank();
    const byCount = new History(3);
    for (let i = 0; i < 10; i++) {
      const r = new StrokeRecorder(m);
      r.set('collision', i, 1);
      byCount.push(r.finish(`s${i}`));
    }
    expect(byCount.depth).toBe(3);
    expect(byCount.undo(m)).toBe('s9');

    // Each stroke below costs 4 values x 4; a budget of 40 keeps two.
    const m2 = blank();
    const bySize = new History(200, 40);
    for (let i = 0; i < 5; i++) {
      const r = new StrokeRecorder(m2);
      for (let x = 0; x < 4; x++) r.set('collision', i * 4 + x, 1);
      bySize.push(r.finish(`s${i}`));
    }
    expect(bySize.depth).toBe(2);
    // One huge step is still kept (and can be undone) on its own.
    const big = blank(100, 100);
    const h = new History(200, 40);
    const r = new StrokeRecorder(big);
    floodTerrain(big, r, 0, 0, TERRAIN.solid);
    h.push(r.finish('big'));
    expect(h.depth).toBe(1);
    h.undo(big);
    expect(big.collision.every((k) => k === 0)).toBe(true);
  });

  it('undoes entity edits and resizes', () => {
    const m = blank();
    const h = new History();
    const before = takeMeta(m);
    m.entities.push({ id: uniqueEntityId(m, 'spawn'), type: 'spawn', x: 4, y: 3, w: 1, h: 1, props: { facing: 'up' } });
    h.push(metaCommand('place', before, takeMeta(m)));
    expect(m.entities[0]!.id).toBe('spawn_1');
    expect(uniqueEntityId(m, 'spawn')).toBe('spawn_2');
    expect(entityAt(m, 4, 3)?.id).toBe('spawn_1');
    expect(entityAt(m, 0, 0)).toBeNull();

    const old = resizeMap(m, m.width, m.height);
    const small = resizeMap(m, 3, 2);
    expect(small.entities).toHaveLength(0);
    const cmd = replaceCommand('resize', old, small);
    cmd.redo(m);
    h.push(cmd);
    expect([m.width, m.height, m.collision.length]).toEqual([3, 2, 6]);
    expect(parseMap(serializeMap(m)).map).not.toBeNull();

    h.undo(m);
    expect([m.width, m.height, m.entities.length]).toEqual([5, 4, 1]);
    h.undo(m);
    expect(m.entities).toHaveLength(0);
    h.redo(m);
    expect(m.entities[0]!.props.facing).toBe('up');
  });

  it('undoes entity move, resize, property, duplicate and delete edits with their types intact', () => {
    const m = blank(10, 10);
    const h = new History();
    const step = (label: string, fn: () => void): void => {
      const before = takeMeta(m);
      fn();
      h.push(metaCommand(label, before, takeMeta(m)));
    };
    const zone = ent('zone', 'transition', 1, 1, { targetMap: 'm', targetSpawn: 's' });
    step('place', () => m.entities.push(zone));
    const live = (): MapEntity => m.entities.find((e) => e.id === 'zone')!;
    step('move', () => moveEntity(m, live(), 4, 5));
    step('resize', () => resizeEntity(m, live(), 3, 2));
    step('props', () => {
      live().props.timer = coerceProp('number', '2.5');
      live().props.once = coerceProp('bool', 'true');
    });
    step('duplicate', () => m.entities.push(duplicateEntity(m, live())));
    step('delete', () => (m.entities = m.entities.filter((e) => e.id !== 'zone')));
    step('map props', () => {
      m.properties.dungeon = 'd01';
      m.name = 'Renamed';
      m.kind = 'dungeon';
    });
    const final = serializeMap(m);
    expect(m.entities.map((e) => e.id)).toEqual(['zone_1']);

    expect(h.undo(m)).toBe('map props');
    expect([m.name, m.kind, m.properties.dungeon]).toEqual(['m', 'test', undefined]);
    expect(h.undo(m)).toBe('delete');
    expect(h.undo(m)).toBe('duplicate');
    expect(m.entities).toHaveLength(1);
    expect(live().props).toEqual({ targetMap: 'm', targetSpawn: 's', timer: 2.5, once: true });
    expect(h.undo(m)).toBe('props');
    expect(live().props.timer).toBeUndefined();
    expect([live().w, live().h]).toEqual([3, 2]);
    expect(h.undo(m)).toBe('resize');
    expect([live().x, live().y, live().w, live().h]).toEqual([4, 5, 1, 1]);
    expect(h.undo(m)).toBe('move');
    expect([live().x, live().y]).toEqual([1, 1]);
    expect(h.undo(m)).toBe('place');
    expect(m.entities).toHaveLength(0);
    for (let i = 0; i < 7; i++) h.redo(m);
    expect(serializeMap(m)).toBe(final);
    expect(h.canRedo()).toBe(false);
  });
});

describe('resizing a map', () => {
  function world(): GameMap {
    const m = blank(6, 5);
    const rec = new StrokeRecorder(m);
    fillRect(m, rec, 'ground', 0, 0, 5, 4, 'grass', true);
    paintCell(m, rec, 'objects', 1, 1, 'tree', true);
    paintCell(m, rec, 'ground', 4, 3, 'lava', true);
    m.kind = 'dungeon';
    m.properties = { dungeon: 'd02', minimap: true };
    m.entities.push(ent('start', 'spawn', 2, 2, { facing: 'left' }), ent('exit', 'transition', 4, 3, { targetMap: 'x', targetSpawn: 'y' }, 2, 2), ent('c1', 'chest', 0, 0, { item: 'crowns:10', big: true }));
    return m;
  }

  it('growing keeps every entity, tile, terrain kind and property', () => {
    const m = world();
    const big = resizeMap(m, 10, 8);
    expect(big.entities).toEqual(m.entities);
    expect(big.entities[0]).not.toBe(m.entities[0]); // copies, not shared objects
    expect(getTileId(big, 'objects', 1, 1)).toBe('tree');
    expect(terrainAt(big, 1, 1)).toBe(TERRAIN.solid);
    expect(terrainAt(big, 4, 3)).toBe(TERRAIN.lava);
    expect(getTileId(big, 'ground', 9, 7)).toBeNull();
    expect(terrainAt(big, 9, 7)).toBe(TERRAIN.floor);
    expect([big.kind, big.properties, big.id]).toEqual(['dungeon', { dungeon: 'd02', minimap: true }, 'm']);
    expect(parseMap(serializeMap(big)).map).not.toBeNull();
  });

  it('shrinking drops only the entities that no longer fit', () => {
    const small = resizeMap(world(), 5, 4);
    expect(small.entities.map((e) => e.id)).toEqual(['start', 'c1']); // the 2x2 exit at 4,3 sticks out
    expect(small.entities[0]!.props).toEqual({ facing: 'left' });
    expect(small.entities[1]!.props).toEqual({ item: 'crowns:10', big: true });
    expect(parseMap(serializeMap(small)).map).not.toBeNull();
  });

  it('adding space on the left/top moves tiles and entities together', () => {
    const m = world();
    const shifted = resizeMap(m, 9, 7, 3, 2);
    expect(shifted.entities.map((e) => [e.id, e.x, e.y, e.w, e.h])).toEqual([['start', 5, 4, 1, 1], ['exit', 7, 5, 2, 2], ['c1', 3, 2, 1, 1]]);
    expect(getTileId(shifted, 'objects', 4, 3)).toBe('tree');
    expect(terrainAt(shifted, 7, 5)).toBe(TERRAIN.lava);
    expect(getTileId(shifted, 'ground', 0, 0)).toBeNull();
    // Cropping from the left/top (negative shift) drops what falls off.
    const cropped = resizeMap(m, 4, 4, -2, -1);
    expect(cropped.entities.map((e) => [e.id, e.x, e.y])).toEqual([['start', 0, 1], ['exit', 2, 2]]);
    expect(terrainAt(cropped, 2, 2)).toBe(TERRAIN.lava);
  });
});

describe('entity helpers', () => {
  it('coerces typed property values', () => {
    expect(coerceProp('number', '12')).toBe(12);
    expect(coerceProp('number', ' 2.5 ')).toBe(2.5);
    expect(coerceProp('number', 7)).toBe(7);
    expect(coerceProp('number', '')).toBe(0);
    expect(coerceProp('number', 'abc', 3)).toBe(3);
    expect(coerceProp('number', true)).toBe(0);
    expect(coerceProp('bool', true)).toBe(true);
    expect(coerceProp('bool', 'true')).toBe(true);
    expect(coerceProp('bool', 'Yes')).toBe(true);
    expect(coerceProp('bool', 'false')).toBe(false);
    expect(coerceProp('bool', '')).toBe(false);
    expect(coerceProp('bool', 1)).toBe(true);
    expect(coerceProp('string', 5)).toBe('5');
    expect(coerceProp('cond', undefined)).toBe('');
    expect(coerceProp('enum', 'boss')).toBe('boss');
    expect(coerceProp('text', 'two\nlines')).toBe('two\nlines');
    expect(coerceLoose('number', '4')).toBe(4);
    expect(coerceLoose('yesno', 'true')).toBe(true);
    expect(coerceLoose('text', 4)).toBe('4');
    expect([looseTypeOf(1), looseTypeOf(false), looseTypeOf('x')]).toEqual(['number', 'yesno', 'text']);
  });

  it('gives every entity type correctly typed defaults that survive export', () => {
    const m = blank(40, 2);
    let x = 0;
    for (const def of ENTITY_TYPE_BY_ID.values()) {
      const props = defaultProps(def);
      for (const f of def.fields) {
        const want = f.kind === 'number' ? 'number' : f.kind === 'bool' ? 'boolean' : 'string';
        expect(typeof props[f.key], `${def.type}.${f.key}`).toBe(want);
      }
      m.entities.push(ent(`e${x}`, def.type, x++, 0, props));
    }
    const back = parseMap(serializeMap(m)).map!;
    expect(back.entities).toEqual(m.entities);
    const torch = back.entities.find((e) => e.type === 'torch')!;
    expect(torch.props.timer).toBe(0);
    expect(torch.props.lit).toBe(false);
  });

  it('reads field values with defaults and repairs wrongly typed ones', () => {
    const torch = ENTITY_TYPE_BY_ID.get('torch')!;
    const field = (k: string) => torch.fields.find((f) => f.key === k)!;
    const e = ent('t', 'torch', 0, 0, { timer: '5', lit: 'true' });
    expect(fieldValue(e, field('timer'))).toBe(5);
    expect(fieldValue(e, field('lit'))).toBe(true);
    expect(fieldValue(e, field('flag'))).toBe('t.torches'); // missing: the default
    expect(extraPropKeys(ent('t', 'torch', 0, 0, { timer: 1, zeta: 1, custom: 'x' }), torch)).toEqual(['custom', 'zeta']);
    expect(extraPropKeys(ent('t', 'mystery', 0, 0, { a: 1 }), undefined)).toEqual(['a']);
  });

  it('validates ids and property names in plain words', () => {
    const m = blank();
    const a = ent('a', 'sign', 0, 0);
    m.entities.push(a, ent('b', 'sign', 1, 0));
    expect(entityIdProblem(m, a, 'a')).toBeNull();
    expect(entityIdProblem(m, a, 'new_name-2')).toBeNull();
    expect(entityIdProblem(m, a, 'b')).toMatch(/already used/);
    expect(entityIdProblem(m, a, 'Has Space')).toMatch(/lowercase/);
    expect(entityIdProblem(m, a, '')).toMatch(/empty/);
    expect(propKeyProblem(['music'], 'dungeon')).toBeNull();
    expect(propKeyProblem(['music'], 'music')).toMatch(/already/);
    expect(propKeyProblem([], ' ')).toMatch(/name/);
    expect(propKeyProblem([], 'two words')).toMatch(/letters/);
  });

  it('duplicates, moves and resizes inside the map', () => {
    const m = blank();
    const a = ent('chest_1', 'chest', 4, 3, { item: 'key', big: true });
    m.entities.push(a);
    const copy = duplicateEntity(m, a);
    expect(copy.id).toBe('chest_2');
    expect([copy.x, copy.y]).toEqual([4, 3]); // clamped at the corner
    expect(copy.props).toEqual(a.props);
    expect(copy.props).not.toBe(a.props);
    expect(m.entities).toHaveLength(1); // not added by itself
    expect(duplicateEntity(m, ent('start', 'spawn', 0, 0), 2, 1)).toMatchObject({ id: 'start_1', x: 2, y: 1 });
    const zone = ent('z', 'trigger', 1, 1, {}, 2, 2);
    expect(moveEntity(m, zone, 99, -4)).toBe(true);
    expect([zone.x, zone.y]).toEqual([3, 0]);
    expect(moveEntity(m, zone, 3, 0)).toBe(false);
    expect(resizeEntity(m, zone, 99, 0)).toBe(true);
    expect([zone.w, zone.h]).toEqual([2, 1]);
    expect(resizeEntity(m, zone, 2, 1)).toBe(false);
  });

  it('knows which sprite the game draws for an entity', () => {
    expect(entitySpriteId(ent('a', 'chest', 0, 0, { big: true }))).toBe('bigchest');
    expect(entitySpriteId(ent('a', 'door', 0, 0, { lock: 'boss' }))).toBe('door:boss');
    expect(entitySpriteId(ent('a', 'enemy', 0, 0, { kind: 'thorncrawler' }))).toBe('en:thorncrawler');
    expect(entitySpriteId(ent('a', 'npc', 0, 0, {}))).toBe('hum:villager');
    expect(entitySpriteId(ent('a', 'obstacle', 0, 0, { kind: 'web' }))).toBe('obstacle:web');
    expect(entitySpriteId(ent('a', 'spawn', 0, 0))).toBeNull();
  });

  it('adds a temporary start for "playtest from here" without touching the map', () => {
    const m = blank();
    m.properties.dungeon = 'd03';
    m.entities.push(ent('editor_test_start', 'sign', 0, 0));
    const before = serializeMap(m);
    const t = withTempSpawn(m, 3, 2);
    expect(serializeMap(m)).toBe(before);
    expect(t.spawnId).toBe('editor_test_start_1');
    expect(t.map.entities.at(-1)).toMatchObject({ id: t.spawnId, type: 'spawn', x: 3, y: 2 });
    expect(parseMap(serializeMap(t.map)).map).not.toBeNull();
    expect(withTempSpawn(blank(), 99, 99).map.entities[0]).toMatchObject({ id: 'editor_test_start', x: 4, y: 3 });
    expect(mapDungeon(m)).toBe('d03');
    expect(mapDungeon(blank())).toBe('');
  });

  it('stores only maps that differ from the published version', () => {
    const shipped = new Map([['a', 'A'], ['b', 'B']]);
    expect(changedMapTexts(new Map([['a', 'A'], ['b', 'B2'], ['c', 'C']]), shipped)).toEqual({ b: 'B2', c: 'C' });
    expect(changedMapTexts(shipped, shipped)).toEqual({});
    // Playtest bundle: changed and new maps only, plus the current map when it has a temporary start.
    const now = new Map([['a', 'A'], ['b', 'B2'], ['c', 'C']]);
    expect(playtestMapTexts(now, shipped, 'a', null)).toEqual({ b: 'B2', c: 'C' });
    expect(playtestMapTexts(now, shipped, 'a', 'A+start')).toEqual({ a: 'A+start', b: 'B2', c: 'C' });
    expect(playtestMapTexts(now, shipped, 'b', 'B2+start')).toEqual({ b: 'B2+start', c: 'C' });
    expect(playtestMapTexts(shipped, shipped, 'a', null)).toEqual({});
  });
});

describe('test inventory save', () => {
  const dungeons = ['d01', 'd02', 'd03'].map((id, i) => ({ id, name: id, tier: 1 + Math.floor(i / 2), spell: 'flame' }));
  const order = ['flame', 'frost', 'telekinesis', 'gale'];

  it('a fresh inventory is a new hero with the wand', () => {
    const s = buildTestSave(defaultTestInventory(), { map: 'm', spawn: 'start', dungeon: '' });
    expect([s.map, s.spawn, s.hp, s.fragments, s.crowns, s.spell]).toEqual(['m', 'start', 6, 0, 0, null]);
    expect(s.flags).toEqual(['has_wand']);
    expect(s.keys).toEqual({});
    expect(loadSave(s)).toEqual(s); // the game accepts it unchanged
  });

  it('applies spells, hearts, crowns, dungeon items, progress and flags', () => {
    const inv = { ...defaultTestInventory(), spells: ['gale', 'frost', 'bogus'], hearts: 12, crowns: 250, keys: 3, bossKey: true, dungeonMap: true, compass: true, completed: ['d01', 'd03', 'nope'], rings: ['r1', 'r2', 'r3'], extraFlags: ' gate_open, met_elder ,, gate_open' };
    const s = buildTestSave(inv, { map: 'd02_a', spawn: 'in', dungeon: 'd02', spellOrder: order, dungeons });
    expect(s.progress.spells).toEqual(['frost', 'gale']);
    expect(s.spell).toBe('frost'); // first known spell in menu order
    expect(s.hp).toBe(24);
    expect(maxHp(s)).toBe(24);
    expect(s.crowns).toBe(250);
    expect(s.keys).toEqual({ d02: 3 });
    expect(s.flags).toEqual(['bosskey.d02', 'compass.d02', 'dmap.d02', 'gate_open', 'has_wand', 'met_elder']);
    expect(isDungeonComplete(s.progress, 'd01')).toBe(true);
    expect(isDungeonComplete(s.progress, 'd03')).toBe(true);
    expect(isDungeonComplete(s.progress, 'd02')).toBe(false);
    expect(s.progress.dungeons.nope).toBeUndefined();
    expect(s.rings).toEqual(['r1', 'r2', 'r3']);
    expect(s.equipped).toEqual(['r1', 'r2']);
    const loaded = loadSave(JSON.parse(JSON.stringify(s)))!;
    expect(loaded).toEqual(s);
  });

  it('ignores dungeon items outside a dungeon, the wand toggle, and odd hearts', () => {
    const inv = { ...defaultTestInventory(), wand: false, keys: 2, bossKey: true, hearts: 99 };
    const s = buildTestSave(inv, { map: 'm', spawn: 's', dungeon: '' });
    expect(s.flags).toEqual([]);
    expect(s.keys).toEqual({});
    expect(s.hp).toBe(40);
    expect(buildTestSave({ ...inv, hearts: 1 }, { map: 'm', spawn: 's', dungeon: '' }).hp).toBe(6);
  });

  it('cleans up stored choices', () => {
    expect(normalizeTestInventory(null)).toEqual(defaultTestInventory());
    expect(normalizeTestInventory('junk')).toEqual(defaultTestInventory());
    const n = normalizeTestInventory({ wand: false, spells: ['flame', 3, 'flame'], hearts: 50, crowns: -5, keys: 2.4, bossKey: 'yes', completed: 'd01', extraFlags: 7 });
    expect(n).toEqual({ ...defaultTestInventory(), wand: false, spells: ['flame'], hearts: 20, crowns: 0, keys: 2 });
    expect(parseFlagList('a, b\nc,,a')).toEqual(['a', 'b', 'c']);
  });
});

describe('editor-side validation', () => {
  const tables = { enemies: ['thorncrawler'], looks: ['villager', 'elder'], scripts: ['intro'], dungeons: ['d01', 'd02'] };
  function mapWith(...entities: MapEntity[]): GameMap {
    const m = blank(8, 8);
    m.entities.push(ent('start', 'spawn', 0, 0, { facing: 'down' }), ...entities);
    return m;
  }
  const codes = (m: GameMap, t: ContentTables = tables): string[] => editorChecks(m, t).map((i) => i.code);

  it('accepts a healthy map', () => {
    const m = mapWith(
      ent('e1', 'enemy', 1, 1, { kind: 'thorncrawler' }),
      ent('n1', 'npc', 2, 1, { look: 'elder', script: 'intro' }),
      ent('d1', 'door', 3, 1, { lock: 'cond', cond: 'flag:x' }),
      ent('d2', 'door', 4, 1, { lock: 'key', cond: '' }),
      ent('c1', 'chest', 5, 1, { item: 'crowns:10' }),
      ent('r1', 'relic', 6, 1, { dungeon: 'd01' }),
    );
    expect(editorChecks(m, tables)).toEqual([]);
  });

  it('reports unknown enemies, looks and scripts', () => {
    const m = mapWith(ent('e1', 'enemy', 1, 1, { kind: 'thorncrawlr' }), ent('n1', 'npc', 2, 1, { look: 'wizzard', script: 'nope' }), ent('t1', 'trigger', 3, 3, { script: 'missing' }, 2, 2));
    const issues = editorChecks(m, tables);
    expect(issues.map((i) => [i.code, i.entityId, i.severity])).toEqual([
      ['unknown_enemy', 'e1', 'error'],
      ['unknown_look', 'n1', 'warning'],
      ['unknown_script', 'n1', 'error'],
      ['unknown_script', 't1', 'error'],
    ]);
    // Every issue can be jumped to and reads as a sentence.
    for (const i of issues) {
      expect(i.mapId).toBe('m');
      expect(typeof i.x).toBe('number');
      expect(i.message).toMatch(/^[A-Z"].*\.$/);
    }
  });

  it('skips table checks while the content tables are still empty', () => {
    const m = mapWith(ent('e1', 'enemy', 1, 1, { kind: 'anything' }), ent('n1', 'npc', 2, 1, { look: 'x', script: 'y' }));
    expect(codes(m, { enemies: [], looks: [], scripts: [], dungeons: [] })).toEqual([]);
    expect(codes(m, {})).toEqual([]);
  });

  it('reports doors with an empty condition, empty chests and silent characters', () => {
    const m = mapWith(ent('d1', 'door', 1, 1, { lock: 'cond', cond: '  ' }), ent('d2', 'door', 2, 1, { lock: 'cond' }), ent('c1', 'chest', 3, 1, { item: '' }), ent('c2', 'chest', 4, 1, {}), ent('n1', 'npc', 5, 1, { look: 'elder' }));
    expect(codes(m)).toEqual(['door_no_cond', 'door_no_cond', 'empty_chest', 'empty_chest', 'silent_npc']);
  });

  it('reports duplicate chest ids and unknown dungeons', () => {
    const m = mapWith(ent('c1', 'chest', 1, 1, { item: 'key' }), ent('c1', 'chest', 2, 1, { item: 'key' }), ent('r1', 'relic', 3, 1, { dungeon: 'd99' }));
    m.properties.dungeon = 'dxx';
    expect(codes(m)).toEqual(['duplicate_chest', 'unknown_dungeon', 'unknown_dungeon']);
  });

  it('combines shared validation with the editor checks, per map and for the world', () => {
    const a = mapWith(ent('door', 'transition', 2, 2, { targetMap: 'b', targetSpawn: 'nowhere' }), ent('c1', 'chest', 3, 3, { item: '' }));
    a.id = 'a';
    const b = blank();
    b.id = 'b';
    b.entities.push(ent('e1', 'enemy', 1, 1, { kind: 'ghost' }));
    const world = new Map([['a', a], ['b', b]]);
    const mine = checkMap(a, world, tables);
    expect(mine.map((i) => i.code).sort()).toEqual(['empty_chest', 'missing_prop', 'missing_target_spawn']);
    expect(mine.find((i) => i.code === 'missing_target_spawn')).toMatchObject({ mapId: 'a', entityId: 'door', x: 2, y: 2 });

    const all = checkWorld({ schemaVersion: 1, startMap: 'a', startSpawn: 'gone', maps: ['a', 'b'] }, world, tables);
    const start = all.find((i) => i.code === 'missing_start_spawn')!;
    expect(start.mapId).toBeUndefined();
    const onB = all.filter((i) => i.mapId === 'b').map((i) => i.code).sort();
    expect(onB).toEqual(['no_spawn', 'unknown_enemy']);
    expect(all.find((i) => i.code === 'no_spawn')!.message).not.toMatch(/^\[/); // "[b] " prefix became mapId
    const sorted = sortIssues(all);
    expect(sorted.findIndex((i) => i.severity === 'warning')).toBeGreaterThan(sorted.filter((i) => i.severity === 'error').length - 1);
  });
});

// ------------------------------------------------- phone and tablet layout

describe('editor touch layout helpers', () => {
  it('picks a layout from the window size', () => {
    expect(layoutMode(390, 844)).toBe('portrait');
    expect(layoutMode(360, 640)).toBe('portrait');
    expect(layoutMode(320, 568)).toBe('portrait');
    expect(layoutMode(844, 390)).toBe('landscape');
    expect(layoutMode(568, 320)).toBe('landscape');
    // A tablet upright gets the dock; on its side it is wide enough for the sidebars.
    expect(layoutMode(768, 1024)).toBe('portrait');
    expect(layoutMode(1024, 768)).toBe('desktop');
    // A short but not tiny wide window keeps the bottom dock rather than the rails.
    expect(layoutMode(1000, 700)).toBe('portrait');
    expect(layoutMode(COMPACT_MAX_WIDTH, 2000)).toBe('portrait');
    expect(layoutMode(COMPACT_MAX_WIDTH + 1, 500)).toBe('desktop');
    expect(layoutMode(1280, 800)).toBe('desktop');
  });

  it('gives a sheet a half and a full height that fit the space', () => {
    const big = sheetHeights(680);
    expect(big.full).toBe(680);
    expect(big.half).toBeGreaterThan(250);
    expect(big.half).toBeLessThan(big.full / 2 + 1);
    // Never taller than the space, never uselessly short.
    const small = sheetHeights(200);
    expect(small.half).toBeLessThanOrEqual(small.full);
    expect(small.half).toBeGreaterThanOrEqual(160);
  });

  it('snaps a dragged sheet to the nearest resting place', () => {
    const avail = 680;
    const { half, full } = sheetHeights(avail);
    expect(snapSheet(half + 10, 0, avail)).toBe('half');
    expect(snapSheet(full - 20, 0, avail)).toBe('full');
    expect(snapSheet((half + full) / 2 + 1, 0, avail)).toBe('full');
    expect(snapSheet(half * 0.8, 0, avail)).toBe('half');
    expect(snapSheet(half * 0.4, 0, avail)).toBe('closed');
  });

  it('lets a quick flick move the sheet one step', () => {
    const avail = 680;
    const { half, full } = sheetHeights(avail);
    expect(snapSheet(half + 20, 1.2, avail)).toBe('full');
    expect(snapSheet(half - 60, 1.2, avail)).toBe('half');
    expect(snapSheet(full - 30, -1.2, avail)).toBe('half');
    expect(snapSheet(half - 20, -1.2, avail)).toBe('closed');
    // A slow drift is not a flick.
    expect(snapSheet(full - 30, -0.1, avail)).toBe('full');
  });

  it('keeps recently used tiles newest first without repeats', () => {
    expect(pushRecent([], 'grass')).toEqual(['grass']);
    expect(pushRecent(['grass', 'sand'], 'water')).toEqual(['water', 'grass', 'sand']);
    expect(pushRecent(['grass', 'sand', 'water'], 'sand')).toEqual(['sand', 'grass', 'water']);
    expect(pushRecent(['a', 'b', 'c'], 'd', 3)).toEqual(['d', 'a', 'b']);
    const list = ['a', 'b'];
    pushRecent(list, 'c');
    expect(list).toEqual(['a', 'b']);
  });

  it('cleans a stored recent list', () => {
    const known = (id: string): boolean => ['grass', 'sand'].includes(id);
    expect(cleanRecent(null, known)).toEqual([]);
    expect(cleanRecent('grass', known)).toEqual([]);
    expect(cleanRecent(['grass', 7, 'gone', 'sand', 'grass', null], known)).toEqual(['grass', 'sand']);
    expect(cleanRecent(['grass', 'sand'], known, 1)).toEqual(['grass']);
  });

  it('shows longer messages for longer, within limits', () => {
    expect(toastDuration('Undid: paint')).toBe(2600);
    expect(toastDuration('x'.repeat(80))).toBeGreaterThan(toastDuration('x'.repeat(40)));
    expect(toastDuration('x'.repeat(5000))).toBe(9000);
  });

  it('centres a point in the part of the canvas that is not covered', () => {
    const none = { top: 0, right: 0, bottom: 0, left: 0 };
    // No chrome: the point lands in the middle of the canvas.
    expect(centredOrigin(400, 300, 2, 800, 600, none)).toEqual({ originX: 200, originY: 150 });
    // A dock and sheet cover the bottom 400 px of a phone: the point lands in the middle of what is left.
    const o = centredOrigin(400, 300, 1, 390, 844, { top: 52, right: 0, bottom: 400, left: 0 });
    expect((400 - o.originX) * 1).toBe(195);
    expect((300 - o.originY) * 1).toBe(52 + (844 - 52 - 400) / 2);
    // Rails left and right (landscape).
    const l = centredOrigin(0, 0, 2, 844, 390, { top: 0, right: 392, bottom: 0, left: 108 });
    expect((0 - l.originX) * 2).toBe(108 + (844 - 108 - 392) / 2);
  });

  it('fits a map into the free part of the canvas', () => {
    const zooms = [0.25, 0.375, 0.5, 0.75, 1, 2, 3, 4, 6, 8];
    const none = { top: 0, right: 0, bottom: 0, left: 0 };
    expect(fitZoom(zooms, 160, 144, 1000, 800, none)).toBe(4);
    expect(fitZoom(zooms, 160, 144, 1000, 800, none, 24, 8)).toBe(4);
    expect(fitZoom(zooms, 800, 864, 390, 844, { top: 52, right: 0, bottom: 114, left: 0 }, 8)).toBe(0.375);
    // The same map with a half-open sheet has less room.
    expect(fitZoom(zooms, 800, 864, 390, 844, { top: 52, right: 0, bottom: 114 + 310, left: 0 }, 8)).toBe(0.375);
    expect(fitZoom(zooms, 800, 864, 390, 844, { top: 52, right: 0, bottom: 600, left: 0 }, 8)).toBe(0.25);
    // Too big for any step: the smallest step is used.
    expect(fitZoom(zooms, 99999, 99999, 390, 844, none)).toBe(0.25);
  });

  it('summarises problems for the badge', () => {
    expect(issueBadge(0, 0)).toEqual({ text: '', level: 'ok' });
    expect(issueBadge(0, 3)).toEqual({ text: '3', level: 'warning' });
    expect(issueBadge(2, 3)).toEqual({ text: '2', level: 'error' });
    expect(issueBadge(150, 0)).toEqual({ text: '99+', level: 'error' });
  });
});

describe('editor: phone layout fixes', () => {
  const css = readFileSync(new URL('../src/editor/editor.css', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/editor/main.ts', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../editor.html', import.meta.url), 'utf8');

  it('the title note carries the "changed" dot, and an edit shows it at once', () => {
    expect(mapTitleNote('d01_f1', false)).toBe('(d01_f1)');
    expect(mapTitleNote('d01_f1', true)).toBe('(d01_f1) \u25CF');
    // changed() marks the title before the delayed save runs.
    const body = main.slice(main.indexOf('function changed('), main.indexOf('function showHoverInfo('));
    expect(body.indexOf('mapTitleNote(currentId, true)')).toBeGreaterThan(0);
    expect(body.indexOf('mapTitleNote(currentId, true)')).toBeLessThan(body.indexOf('persist()'));
  });

  it('with a full-height sheet the toast sits above the dock, not over the top bar', () => {
    const rule = /body\.compact\.sheet-full #toasts \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/top:\s*auto/);
    expect(rule).toMatch(/bottom:\s*calc\(var\(--tools-h\) \+ var\(--tabs-h\)/);
  });

  it('seven tools fit a 360 to 429 px wide dock without scrolling (Pick is a long-press there)', () => {
    const block = /@media \(max-width: 429px\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
    expect(block).toMatch(/button\[data-tool="pick"\] \{ display: none; \}/);
    const basis = Number(/#dock-tool-list button \{ flex: 1 0 (\d+)px; \}/.exec(block)?.[1]);
    const padRight = Number(/#dock-tool-list \{ padding-right: (\d+)px; \}/.exec(block)?.[1]);
    // Dock: 8 px left padding, the 48 px swatch, a 6 px gap, then the list (2 px left padding, 2 px between tools).
    const room = (vw: number): number => vw - 8 - 48 - 6 - 2 - padRight;
    const tools = 7;
    expect(tools * basis + (tools - 1) * 2).toBeLessThanOrEqual(room(360));
    expect((room(390) - (tools - 1) * 2) / tools).toBeGreaterThanOrEqual(44);
  });

  it('the editor page names an icon, so the browser does not ask for /favicon.ico', () => {
    expect(page).toMatch(/<link rel="icon"[^>]*href="\/icon\.svg"/);
  });
});
