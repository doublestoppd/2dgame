// Undo/redo for the editor. Pure logic (no DOM) so it can be unit tested.

import { cloneEntity, type GameMap, type LayerName, type MapEntity, type MapKind, type PropValue } from '../core/mapFormat';

export type CellLayer = LayerName | 'collision';
const CELL_LAYERS: readonly CellLayer[] = ['ground', 'objects', 'foreground', 'collision'];

export interface CellChange {
  layer: CellLayer;
  index: number;
  before: number;
  after: number;
}

export interface Command {
  label: string;
  /** Rough memory size (number of remembered values); keeps undo bounded. */
  cost?: number;
  undo(map: GameMap): void;
  redo(map: GameMap): void;
}

function cells(map: GameMap, layer: CellLayer): number[] {
  return layer === 'collision' ? map.collision : map.layers[layer];
}

/** Collects cell edits for one stroke, remembering each cell's first value. */
export class StrokeRecorder {
  // Keyed by layer number * cell count + cell index (cheap on huge fills).
  private changes = new Map<number, CellChange>();
  private size: number;
  /** Palette length when the stroke began; painting may append tile ids. */
  private paletteStart: number;

  constructor(private map: GameMap) {
    this.size = map.width * map.height;
    this.paletteStart = map.palette.length;
  }

  set(layer: CellLayer, index: number, value: number): void {
    const arr = cells(this.map, layer);
    const current = arr[index];
    if (current === undefined || current === value) return;
    const key = CELL_LAYERS.indexOf(layer) * this.size + index;
    const existing = this.changes.get(key);
    if (existing) existing.after = value;
    else this.changes.set(key, { layer, index, before: current, after: value });
    arr[index] = value;
  }

  /** True when at least one cell differs from how the stroke started. */
  get dirty(): boolean {
    for (const c of this.changes.values()) if (c.before !== c.after) return true;
    return false;
  }

  /** Put every touched cell back (an abandoned stroke, e.g. a pinch began). */
  cancel(): void {
    for (const c of this.changes.values()) cells(this.map, c.layer)[c.index] = c.before;
    this.changes.clear();
    this.map.palette.length = Math.min(this.map.palette.length, this.paletteStart);
  }

  /** The stroke as a command, or null when nothing actually changed. */
  finish(label: string): Command | null {
    const list = [...this.changes.values()].filter((c) => c.before !== c.after);
    if (list.length === 0) {
      // Nothing changed, so tile ids added along the way are not needed.
      this.map.palette.length = Math.min(this.map.palette.length, this.paletteStart);
      return null;
    }
    return cellCommand(label, list, this.paletteStart, this.map.palette.slice(this.paletteStart));
  }
}

/**
 * `paletteStart` / `added`: tile ids the stroke appended to the map's
 * palette. Undo removes them again (so an undone map is exactly the map it
 * was, not "changed"), redo puts them back.
 */
export function cellCommand(label: string, changes: CellChange[], paletteStart = -1, added: string[] = []): Command {
  return {
    label,
    cost: changes.length * 4,
    undo(map) {
      for (const c of changes) cells(map, c.layer)[c.index] = c.before;
      if (added.length > 0 && map.palette.length === paletteStart + added.length) map.palette.length = paletteStart;
    },
    redo(map) {
      if (added.length > 0 && map.palette.length === paletteStart) map.palette.push(...added);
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
  return {
    label,
    cost: (before.entities.length + after.entities.length) * 12 + 16,
    undo: (map) => applyMeta(map, before),
    redo: (map) => applyMeta(map, after),
  };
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
  return {
    label,
    cost: (before.width * before.height + after.width * after.height) * 4,
    undo: (map) => apply(map, before),
    redo: (map) => apply(map, after),
  };
}

/**
 * Undo/redo stacks. Memory stays bounded two ways: at most `limit` steps,
 * and at most `maxCost` remembered values in total - the oldest steps are
 * forgotten first (the newest step is always kept, however large).
 */
export class History {
  private undoStack: Command[] = [];
  private redoStack: Command[] = [];

  constructor(
    private limit = 200,
    private maxCost = 4_000_000,
  ) {}

  /** Record a command that has ALREADY been applied to the map. */
  push(cmd: Command | null): void {
    if (!cmd) return;
    this.undoStack.push(cmd);
    this.redoStack = [];
    this.trim();
  }

  private trim(): void {
    while (this.undoStack.length > this.limit) this.undoStack.shift();
    let total = 0;
    for (const c of this.undoStack) total += c.cost ?? 1;
    while (this.undoStack.length > 1 && total > this.maxCost) total -= this.undoStack.shift()!.cost ?? 1;
  }

  /** Number of steps that can currently be undone. */
  get depth(): number {
    return this.undoStack.length;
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
