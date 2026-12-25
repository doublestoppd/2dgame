// Undo/redo for the editor. Pure logic (no DOM) so it can be unit tested.

import { cloneEntity, type GameMap, type LayerName, type MapEntity, type MapKind, type PropValue } from '../core/mapFormat';

export type CellLayer = LayerName | 'collision';

export interface CellChange {
  layer: CellLayer;
  index: number;
  before: number;
  after: number;
}

export interface Command {
  label: string;
  undo(map: GameMap): void;
  redo(map: GameMap): void;
}

function cells(map: GameMap, layer: CellLayer): number[] {
  return layer === 'collision' ? map.collision : map.layers[layer];
}

/** Collects cell edits for one stroke, remembering each cell's first value. */
export class StrokeRecorder {
  private changes = new Map<string, CellChange>();

  constructor(private map: GameMap) {}

  set(layer: CellLayer, index: number, value: number): void {
    const arr = cells(this.map, layer);
    const current = arr[index];
    if (current === undefined || current === value) return;
    const key = `${layer}:${index}`;
    const existing = this.changes.get(key);
    if (existing) existing.after = value;
    else this.changes.set(key, { layer, index, before: current, after: value });
    arr[index] = value;
  }

  /** The stroke as a command, or null when nothing actually changed. */
  finish(label: string): Command | null {
    const list = [...this.changes.values()].filter((c) => c.before !== c.after);
    return list.length === 0 ? null : cellCommand(label, list);
  }
}

export function cellCommand(label: string, changes: CellChange[]): Command {
  return {
    label,
    undo(map) {
      for (const c of changes) cells(map, c.layer)[c.index] = c.before;
    },
    redo(map) {
      for (const c of changes) cells(map, c.layer)[c.index] = c.after;
    },
  };
}

/** Everything about a map except its (large) cell arrays. */
export interface MetaSnapshot {
  name: string;
  kind: MapKind;
  properties: Record<string, PropValue>;
  entities: MapEntity[];
}

export function takeMeta(map: GameMap): MetaSnapshot {
  return { name: map.name, kind: map.kind, properties: { ...map.properties }, entities: map.entities.map(cloneEntity) };
}

function applyMeta(map: GameMap, s: MetaSnapshot): void {
  map.name = s.name;
  map.kind = s.kind;
  map.properties = { ...s.properties };
  map.entities = s.entities.map(cloneEntity);
}

/** Command for entity / property edits, from snapshots taken before and after. */
export function metaCommand(label: string, before: MetaSnapshot, after: MetaSnapshot): Command {
  return { label, undo: (map) => applyMeta(map, before), redo: (map) => applyMeta(map, after) };
}

/** Command that swaps the whole map content (used for resize). */
export function replaceCommand(label: string, before: GameMap, after: GameMap): Command {
  const apply = (map: GameMap, src: GameMap): void => {
    map.width = src.width;
    map.height = src.height;
    map.palette = [...src.palette];
    map.layers = { ground: [...src.layers.ground], objects: [...src.layers.objects], foreground: [...src.layers.foreground] };
    map.collision = [...src.collision];
    map.entities = src.entities.map(cloneEntity);
  };
  return { label, undo: (map) => apply(map, before), redo: (map) => apply(map, after) };
}

export class History {
  private undoStack: Command[] = [];
  private redoStack: Command[] = [];

  constructor(private limit = 200) {}

  /** Record a command that has ALREADY been applied to the map. */
  push(cmd: Command | null): void {
    if (!cmd) return;
    this.undoStack.push(cmd);
    if (this.undoStack.length > this.limit) this.undoStack.shift();
    this.redoStack = [];
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }
  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  undo(map: GameMap): string | null {
    const cmd = this.undoStack.pop();
    if (!cmd) return null;
    cmd.undo(map);
    this.redoStack.push(cmd);
    return cmd.label;
  }

  redo(map: GameMap): string | null {
    const cmd = this.redoStack.pop();
    if (!cmd) return null;
    cmd.redo(map);
    this.undoStack.push(cmd);
    return cmd.label;
  }

  clear(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
}
