// Builds every authored map into public/maps. Run with: npm run build:maps
// Each file in content-src/maps/ default-exports a function returning one
// or more finished maps (GameMap or GameMap[]).

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serializeMap, validateWorld, type GameMap } from '../src/core/mapFormat';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '../public/maps');
const keepFile = resolve(here, 'keep.json');
const keep: string[] = existsSync(keepFile) ? (JSON.parse(readFileSync(keepFile, 'utf8')) as string[]) : [];
const START = { startMap: 'overworld', startSpawn: 'start' };

mkdirSync(outDir, { recursive: true });
const maps: GameMap[] = [];
const failed: string[] = [];
for (const file of readdirSync(resolve(here, 'maps')).filter((f) => f.endsWith('.ts')).sort()) {
  // One broken source must not stop the others from building.
  try {
    const mod = (await import(pathToFileURL(resolve(here, 'maps', file)).href)) as { default: () => GameMap | GameMap[] };
    const out = mod.default();
    maps.push(...(Array.isArray(out) ? out : [out]));
  } catch (e) {
    console.log(`ERROR: ${file} failed to build: ${(e as Error).message}`);
    failed.push(file);
  }
}
const ids = new Set<string>();
for (const m of maps) {
  if (ids.has(m.id)) throw new Error(`Two source files produce a map with id "${m.id}"`);
  ids.add(m.id);
  if (keep.includes(m.id)) console.log(`kept (hand-edited): ${m.id}`);
  else writeFileSync(resolve(outDir, `${m.id}.json`), serializeMap(m));
}
if (failed.length > 0) for (const f of readdirSync(outDir)) if (f.endsWith('.json') && f !== 'index.json') ids.add(f.replace('.json', ''));
writeFileSync(resolve(outDir, 'index.json'), `${JSON.stringify({ schemaVersion: 1, ...START, maps: [...ids].sort() }, null, 2)}\n`);
const world = new Map(maps.map((m) => [m.id, m]));
const issues = validateWorld({ schemaVersion: 1, ...START, maps: [...ids] }, world);
for (const i of issues) console.log(`${i.severity.toUpperCase()}: ${i.message}`);
const errors = issues.filter((i) => i.severity === 'error').length;
console.log(`Wrote ${maps.length} maps (${errors} errors, ${issues.length - errors} warnings).`);
if (errors > 0 || failed.length > 0) process.exitCode = 1;
