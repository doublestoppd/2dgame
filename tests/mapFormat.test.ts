import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  createEmptyMap,
  getTileId,
  MAP_SCHEMA_VERSION,
  parseManifest,
  parseMap,
  serializeMap,
  setSolid,
  setTile,
  validateMap,
  validateWorld,
  type GameMap,
} from '../src/core/mapFormat';

const MAP_DIR = resolve(__dirname, '../public/maps');

function sample(): GameMap {
  const m = createEmptyMap('sample', 'Sample "map"', 4, 3, 'placeholder-v1');
  for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) setTile(m, 'ground', x, y, 'grass');
  setTile(m, 'objects', 1, 1, 'tree');
  setSolid(m, 1, 1, true);
  setTile(m, 'foreground', 1, 0, 'tree_canopy');
  m.properties = { placeholder: true, depth: 2, note: 'x' };
  m.entities.push(
    { id: 'start', type: 'spawn', x: 0, y: 0, w: 1, h: 1, props: { facing: 'down' } },
    { id: 'door', type: 'transition', x: 3, y: 2, w: 1, h: 1, props: { targetMap: 'sample', targetSpawn: 'start' } },
  );
  return m;
}

const codes = (m: GameMap, world?: Map<string, GameMap>): string[] => validateMap(m, world ? { world } : {}).map((i) => i.code);

describe('map schema parsing', () => {
  it('accepts a well-formed map', () => {
    const r = parseMap(serializeMap(sample()));
    expect(r.issues).toEqual([]);
    expect(r.map?.schemaVersion).toBe(MAP_SCHEMA_VERSION);
  });

  it('rejects invalid JSON and non-objects', () => {
    expect(parseMap('{nope').map).toBeNull();
    expect(parseMap('[]').map).toBeNull();
    expect(parseMap(null).map).toBeNull();
  });

  it('rejects missing or future schema versions', () => {
    const raw = JSON.parse(serializeMap(sample()));
    expect(parseMap({ ...raw, schemaVersion: undefined }).issues[0]?.code).toBe('bad_version');
    expect(parseMap({ ...raw, schemaVersion: 99 }).issues[0]?.code).toBe('future_version');
  });

  it.each([
    ['bad id', { id: 'Has Spaces' }, 'bad_id'],
    ['bad size', { width: 0 }, 'bad_size'],
    ['fractional size', { width: 2.5 }, 'bad_size'],
    ['bad tile size', { tileSize: 8 }, 'bad_tile_size'],
    ['bad kind', { kind: 'spaceship' }, 'bad_kind'],
    ['bad palette', { palette: [1, 2] }, 'bad_palette'],
    ['wrong layer length', { collision: [0, 1] }, 'bad_layer_size'],
    ['bad collision value', { collision: new Array(12).fill(99) }, 'bad_collision'],
    ['entities not a list', { entities: {} }, 'bad_entities'],
  ])('rejects %s', (_name, patch, code) => {
    const raw = { ...JSON.parse(serializeMap(sample())), ...patch };
    const r = parseMap(raw);
    expect(r.map).toBeNull();
    expect(r.issues.map((i) => i.code)).toContain(code);
  });

  it('rejects layer cells that point outside the palette', () => {
    const raw = JSON.parse(serializeMap(sample()));
    raw.layers.ground[0] = 50;
    expect(parseMap(raw).issues.map((i) => i.code)).toContain('bad_palette_ref');
  });

  it('rejects malformed entities', () => {
    const raw = JSON.parse(serializeMap(sample()));
    raw.entities = [{ id: 'ok', type: 'spawn', x: 0.5, y: 0 }];
    expect(parseMap(raw).issues.map((i) => i.code)).toContain('bad_entity_pos');
    raw.entities = [{ id: 'BAD ID', type: 'spawn', x: 0, y: 0 }];
    expect(parseMap(raw).issues.map((i) => i.code)).toContain('bad_entity_id');
  });
});

describe('map validation', () => {
  it('passes a correct map', () => {
    expect(validateMap(sample())).toEqual([]);
  });
  it('flags unknown tiles', () => {
    const m = sample();
    setTile(m, 'ground', 0, 0, 'unobtainium');
    expect(codes(m)).toContain('unknown_tile');
  });
  it('flags duplicate entity ids', () => {
    const m = sample();
    m.entities.push({ id: 'start', type: 'spawn', x: 2, y: 2, w: 1, h: 1, props: {} });
    expect(codes(m)).toContain('duplicate_id');
  });
  it('flags entities outside the map', () => {
    const m = sample();
    m.entities.push({ id: 'far', type: 'sign', x: 9, y: 9, w: 1, h: 1, props: {} });
    expect(codes(m)).toContain('out_of_bounds');
  });
  it('flags a spawn placed on a solid cell', () => {
    const m = sample();
    m.entities[0]!.x = 1;
    m.entities[0]!.y = 1;
    expect(codes(m)).toContain('spawn_in_solid');
  });
  it('flags transitions with missing or broken destinations', () => {
    const m = sample();
    m.entities[1]!.props = { targetMap: '', targetSpawn: '' };
    expect(codes(m)).toContain('missing_prop');
    m.entities[1]!.props = { targetMap: 'sample', targetSpawn: 'ghost' };
    expect(codes(m)).toContain('missing_target_spawn');
    m.entities[1]!.props = { targetMap: 'elsewhere', targetSpawn: 'a' };
    expect(codes(m)).toContain('unchecked_target');
    expect(codes(m, new Map([['sample', m]]))).toContain('missing_target_map');
  });
  it('warns about unknown entity types and maps without a spawn', () => {
    const m = sample();
    m.entities = [{ id: 'x', type: 'dragon', x: 0, y: 0, w: 1, h: 1, props: {} }];
    expect(codes(m)).toEqual(expect.arrayContaining(['unknown_entity_type', 'no_spawn']));
  });
});

describe('import / export round trip', () => {
  it('reproduces the map exactly', () => {
    const original = sample();
    const text = serializeMap(original);
    const back = parseMap(text).map!;
    expect(back).toEqual(original);
    expect(serializeMap(back)).toBe(text);
  });

  it('is stable regardless of property order', () => {
    const a = sample();
    const b = sample();
    b.properties = { note: 'x', depth: 2, placeholder: true };
    b.entities[1]!.props = { targetSpawn: 'start', targetMap: 'sample' };
    expect(serializeMap(a)).toBe(serializeMap(b));
  });

  it('writes one map row per line', () => {
    const text = serializeMap(sample());
    expect(text).toContain('      1,1,1,1,\n      1,1,1,1,\n      1,1,1,1\n');
    expect(JSON.parse(text).layers.ground).toHaveLength(12);
  });

  it('keeps tile ids stable through the palette', () => {
    const back = parseMap(serializeMap(sample())).map!;
    expect(getTileId(back, 'objects', 1, 1)).toBe('tree');
    expect(getTileId(back, 'foreground', 1, 0)).toBe('tree_canopy');
    expect(getTileId(back, 'objects', 0, 0)).toBeNull();
  });
});

describe('published maps (public/maps)', () => {
  const manifest = parseManifest(JSON.parse(readFileSync(resolve(MAP_DIR, 'index.json'), 'utf8')));
  const files = readdirSync(MAP_DIR).filter((f) => f.endsWith('.json') && f !== 'index.json');

  it('has a valid manifest listing every map file', () => {
    expect(manifest).not.toBeNull();
    expect([...manifest!.maps].sort()).toEqual(files.map((f) => f.replace('.json', '')).sort());
  });

  it('every map parses, round-trips byte-for-byte and the world validates with no errors', () => {
    const maps = new Map<string, GameMap>();
    for (const f of files) {
      const text = readFileSync(resolve(MAP_DIR, f), 'utf8');
      const r = parseMap(text);
      expect(r.issues, f).toEqual([]);
      expect(serializeMap(r.map!), f).toBe(text);
      maps.set(r.map!.id, r.map!);
    }
    expect(validateWorld(manifest!, maps).filter((i) => i.severity === 'error')).toEqual([]);
  });
});
