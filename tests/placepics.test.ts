// The pictures of places: every one is drawn, its states fit the same cells, and one that hangs in a wall takes the
// wall of the room it hangs in.
import { describe, expect, it } from 'vitest';
import { PLACE_PICS, placePic } from '../src/core/placepics';
import type { GameMap } from '../src/core/mapFormat';
import { TERRAIN } from '../src/core/mapFormat';
import { TILE_BY_ID } from '../src/core/tileset';
import '../src/platform/art';
import { Pix } from '../src/platform/art/draw';
import { TILE_PAINTERS } from '../src/platform/art/tiles';
import { dungeonVariant, isWallPicture } from '../src/platform/art/tiles_dungeon';

const draw = (id: string, f = 0): string => { const p = new Pix(16, 16); TILE_PAINTERS[id]!(p, f); return p.d.join(','); };
const row = (wall: string, tile: string): GameMap => ({
  id: 't', name: 't', kind: 'interior', width: 3, height: 2, tileSize: 16, tileset: 'aldermere-v1', palette: [wall, tile, 'wood_floor'],
  layers: { ground: [3, 3, 3, 3, 3, 3], objects: [1, 2, 1, 0, 0, 0], foreground: [0, 0, 0, 0, 0, 0] }, collision: [1, 1, 1, 0, 0, 0], entities: [], properties: {},
}) as unknown as GameMap;

describe('pictures of places', () => {
  it('each is there once, drawn, and in its tiles; one that moves does move', () => {
    expect(new Set(PLACE_PICS.map(([id]) => id)).size).toBe(PLACE_PICS.length);
    for (const [id, , frames = 1] of PLACE_PICS) {
      const pic = placePic(id);
      let ink = 0, moves = false;
      for (const c of pic.cells) {
        const def = TILE_BY_ID.get(c.tile);
        expect(def, c.tile).toBeDefined();
        expect(def!.frames ?? 1).toBe(frames);
        expect(def!.terrain === TERRAIN.solid, `${c.tile} solid`).toBe(c.solid);
        const still = draw(c.tile);
        ink += still.split(',').filter((v) => v !== '').length;
        for (let f = 1; f < frames; f++) moves ||= draw(c.tile, f) !== still;
      }
      expect(ink, `${id} is nearly empty`).toBeGreaterThan(20);
      expect(moves, `${id} moves`).toBe(frames > 1);
    }
  });

  it('the states of a thing fit the same cells', () => {
    const cells = new Map(PLACE_PICS.map(([id, c]) => [id, c]));
    for (const set of [
      ['guardcoat', 'guardcoat_gone'], ['soullamp', 'soullamp_lit'], ['deadrows', 'deadrows_wet'], ['winterjars', 'winterjars_full'],
      ['boatplanked', 'boatpainted'], ['pinmap0', 'pinmap1', 'pinmap2', 'pinmap3', 'pinmap4', 'pinmap5'], ['loosebarrel', 'hoopbarrel'],
      ['namelantern', 'namelantern_lit'], ['billsheet', 'billsheet_paid'], ['soupjars1', 'soupjars2'], ['stove_cracked', 'stove_mended'],
      ['townwell_pump', 'townwell_dry', 'townwell_dug', 'townwell_reeds'], ['cart_over', 'cart_mended'], ['sickbed_ill', 'sickbed_up', 'sickbed_made'],
      ['frogjar', 'frogjar_empty'], ['twoshadows_a', 'twoshadows_b', 'twoshadows_c'], ['swordrack', 'nailrack'],
    ]) for (const id of set) expect(cells.get(id), id).toBe(cells.get(set[0]!));
  });

  it('a picture in a wall shows the wall of its own room', () => {
    const at = (wall: string): string => draw(dungeonVariant('billsheet_00', { map: row(wall, 'billsheet_00'), layer: 'objects', x: 1, y: 0 }));
    expect(isWallPicture('billsheet_00')).toBe(true);
    expect(isWallPicture('house_wall')).toBe(false);
    expect(new Set([at('house_wall'), at('d01_wall'), at('d07_wall')]).size).toBe(3);
  });
});
