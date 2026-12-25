import { describe, expect, it } from 'vitest';
import { createEmptyMap, getTileId, isSolidAt, parseMap, serializeMap, type GameMap } from '../src/core/mapFormat';
import { History, metaCommand, replaceCommand, StrokeRecorder, takeMeta } from '../src/editor/history';
import { entityAt, floodFill, paintCell, resizeMap, uniqueEntityId } from '../src/editor/ops';

function blank(): GameMap {
  return createEmptyMap('m', 'm', 5, 4, 'placeholder-v1');
}

describe('editor painting', () => {
  it('paints tiles and sets collision from the tile defaults', () => {
    const m = blank();
    const rec = new StrokeRecorder(m);
    paintCell(m, rec, 'ground', 1, 1, 'grass', true);
    paintCell(m, rec, 'objects', 1, 1, 'tree', true);
    paintCell(m, rec, 'ground', 2, 1, 'water', true);
    paintCell(m, rec, 'objects', 2, 1, 'bridge', true);
    expect(getTileId(m, 'objects', 1, 1)).toBe('tree');
    expect(isSolidAt(m, 1, 1)).toBe(true);
    expect(isSolidAt(m, 2, 1)).toBe(false); // bridge over water is walkable
    paintCell(m, rec, 'objects', 2, 1, null, true);
    expect(isSolidAt(m, 2, 1)).toBe(true); // water again
  });

  it('leaves collision alone when auto collision is off, and ignores out-of-bounds cells', () => {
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
});
