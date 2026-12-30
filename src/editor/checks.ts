// Editor-side content checks, on top of validateMap / validateWorld from
// src/core/mapFormat.ts. Pure (no DOM): the content tables are passed in so
// this can be unit tested without loading the game's data files.

import { validateMap, validateWorld, type GameMap, type MapIssue, type WorldManifest } from '../core/mapFormat';

/** A problem the editor can jump to. */
export interface EditorIssue extends MapIssue {
  /** Map the problem is on (undefined: about the world as a whole). */
  mapId?: string;
  /** Tile to centre on when there is no entity to select. */
  x?: number;
  y?: number;
}

/**
 * Ids known to the game. An empty or missing list means "not known yet"
 * and switches the corresponding check off.
 */
export interface ContentTables {
  enemies?: readonly string[];
  looks?: readonly string[];
  scripts?: readonly string[];
  dungeons?: readonly string[];
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const known = (list: readonly string[] | undefined, id: string): boolean => !list || list.length === 0 || list.includes(id);

/** Extra checks for one map that the shared validator does not do. */
export function editorChecks(map: GameMap, tables: ContentTables = {}): EditorIssue[] {
  const out: EditorIssue[] = [];
  const add = (severity: 'error' | 'warning', code: string, message: string, e: { id: string; x: number; y: number }): void => {
    out.push({ severity, code, message, entityId: e.id, mapId: map.id, x: e.x, y: e.y });
  };
  const chestIds = new Set<string>();
  for (const e of map.entities) {
    const p = e.props;
    if (e.type === 'enemy') {
      const kind = str(p.kind);
      if (kind !== '' && !known(tables.enemies, kind)) add('error', 'unknown_enemy', `Enemy "${e.id}" uses the enemy id "${kind}", which the game does not know. Check the spelling.`, e);
    }
    if (e.type === 'npc') {
      const look = str(p.look);
      if (look !== '' && !known(tables.looks, look)) add('warning', 'unknown_look', `Character "${e.id}" uses the look "${look}", which the game does not know. It will be drawn with a default look.`, e);
      if (str(p.script) === '' && str(p.text) === '') add('warning', 'silent_npc', `Character "${e.id}" has neither a script nor a simple text, so talking to them does nothing.`, e);
    }
    if (e.type === 'npc' || e.type === 'trigger') {
      const script = str(p.script);
      if (script !== '' && !known(tables.scripts, script)) add('error', 'unknown_script', `"${e.id}" runs the script "${script}", which does not exist. Check the spelling.`, e);
    }
    if (e.type === 'door' && str(p.lock) === 'cond' && str(p.cond) === '') {
      add('error', 'door_no_cond', `Door "${e.id}" is set to open on a condition, but the "Open when" box is empty, so it would always be open.`, e);
    }
    if (e.type === 'tablet') {
      const by = map.entities.find((o) => o.type === 'boss' && o.id === str(p.boss));
      if (str(p.flag) === '') add('error', 'tablet_no_flag', `Tablet "${e.id}" has no flag, so it would never wake up. Use the "Flag when defeated" of its miniboss.`, e);
      else if (!by || str(by.props.flag) !== str(p.flag)) add('warning', 'tablet_no_boss', `Tablet "${e.id}" waits for the flag "${str(p.flag)}", but the boss "${str(p.boss)}" on this map does not set it. The light has no body to come out of.`, e);
    }
    if (e.type === 'chest') {
      if (str(p.item) === '') add('error', 'empty_chest', `Chest "${e.id}" is empty. Choose what it contains (for example crowns:10).`, e);
      if (chestIds.has(e.id)) add('error', 'duplicate_chest', `Two chests share the id "${e.id}". Opening one would also empty the other - give each chest its own id.`, e);
      chestIds.add(e.id);
    }
    if ((e.type === 'relic' || e.type === 'boss' || e.type === 'poi') && str(p.dungeon) !== '' && !known(tables.dungeons, str(p.dungeon))) {
      add('warning', 'unknown_dungeon', `"${e.id}" names the dungeon "${str(p.dungeon)}", which the game does not know (dungeons are d01 to d08).`, e);
    }
  }
  const dungeon = str(map.properties.dungeon);
  if (dungeon !== '' && !known(tables.dungeons, dungeon)) {
    out.push({ severity: 'warning', code: 'unknown_dungeon', message: `The map property "dungeon" is "${dungeon}", which the game does not know (dungeons are d01 to d08).`, mapId: map.id });
  }
  return out;
}

function locate(issue: MapIssue, map: GameMap): EditorIssue {
  const e = issue.entityId === undefined ? undefined : map.entities.find((o) => o.id === issue.entityId);
  return e ? { ...issue, mapId: map.id, x: e.x, y: e.y } : { ...issue, mapId: map.id };
}

/** Every problem on one map: shared validation plus the editor's checks. */
export function checkMap(map: GameMap, world: ReadonlyMap<string, GameMap>, tables: ContentTables = {}): EditorIssue[] {
  return [...validateMap(map, { world }).map((i) => locate(i, map)), ...editorChecks(map, tables)];
}

/**
 * Every problem in the whole world. validateWorld prefixes map problems with
 * "[mapId] "; that prefix is turned back into a mapId so the editor can jump.
 */
export function checkWorld(manifest: WorldManifest, maps: ReadonlyMap<string, GameMap>, tables: ContentTables = {}): EditorIssue[] {
  const out: EditorIssue[] = [];
  for (const issue of validateWorld(manifest, maps)) {
    const m = /^\[([^\]]+)\] (.*)$/s.exec(issue.message);
    const map = m ? maps.get(m[1]!) : undefined;
    out.push(map ? locate({ ...issue, message: m![2]! }, map) : issue);
  }
  for (const map of maps.values()) out.push(...editorChecks(map, tables));
  return out;
}

/** Errors first, then warnings (stable within each group). */
export function sortIssues<T extends MapIssue>(issues: readonly T[]): T[] {
  return [...issues.filter((i) => i.severity === 'error'), ...issues.filter((i) => i.severity !== 'error')];
}
