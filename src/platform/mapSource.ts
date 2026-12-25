// Loads map content for the game and the editor. Both go through parseMap,
// the single shared loader in src/core/mapFormat.ts.

import { parseManifest, parseMap, type GameMap, type WorldManifest } from '../core/mapFormat';
import { KEY_PLAYTEST, loadJson } from './storage';

export interface PlaytestBundle {
  startMap: string;
  startSpawn: string;
  /** Exactly the text the editor's Export button would write, per map id. */
  maps: Record<string, string>;
}

export interface LoadedWorld {
  manifest: WorldManifest;
  maps: Map<string, GameMap>;
  /** Raw text per map, as shipped (used by the editor's "revert"). */
  sources: Map<string, string>;
  problems: string[];
}

/** Fetch the maps published with the build (public/maps). */
export async function loadShippedWorld(): Promise<LoadedWorld> {
  const problems: string[] = [];
  const maps = new Map<string, GameMap>();
  const sources = new Map<string, string>();
  const res = await fetch('maps/index.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Could not load maps/index.json (${res.status})`);
  const manifest = parseManifest(await res.json());
  if (!manifest) throw new Error('maps/index.json is not a valid world manifest.');
  await Promise.all(
    manifest.maps.map(async (id) => {
      const r = await fetch(`maps/${id}.json`, { cache: 'no-cache' });
      if (!r.ok) {
        problems.push(`Map "${id}" could not be loaded (${r.status}).`);
        return;
      }
      const text = await r.text();
      const parsed = parseMap(text);
      if (!parsed.map) {
        problems.push(`Map "${id}" is invalid: ${parsed.issues.map((i) => i.message).join(' ')}`);
        return;
      }
      maps.set(id, parsed.map);
      sources.set(id, text);
    }),
  );
  return { manifest, maps, sources, problems };
}

/** Maps handed over by the editor's Playtest button. */
export function loadPlaytestWorld(): LoadedWorld | null {
  const bundle = loadJson<PlaytestBundle>(KEY_PLAYTEST);
  if (!bundle || typeof bundle.maps !== 'object' || bundle.maps === null) return null;
  const problems: string[] = [];
  const maps = new Map<string, GameMap>();
  const sources = new Map<string, string>();
  for (const [id, text] of Object.entries(bundle.maps)) {
    const parsed = parseMap(text);
    if (parsed.map) {
      maps.set(id, parsed.map);
      sources.set(id, text);
    } else problems.push(`Map "${id}" is invalid: ${parsed.issues.map((i) => i.message).join(' ')}`);
  }
  if (maps.size === 0) return null;
  return {
    manifest: { schemaVersion: 1, startMap: bundle.startMap, startSpawn: bundle.startSpawn, maps: [...maps.keys()] },
    maps,
    sources,
    problems,
  };
}
