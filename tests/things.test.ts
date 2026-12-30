// What a dungeon, a cave and the other world tell by what stands about in them (content-src/lib/things.ts): each thing has
// its own picture and few words, and whatever the story needs him to have seen stands where nobody gets by without it.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TERRAIN, type GameMap, type MapEntity } from '../src/core/mapFormat';
import { hasUiGlyph, wrapUiText } from '../src/platform/pixelFont';
import { dialogTextWidth } from '../src/game/uikit';
import { shippedMaps } from './helpers';

const maps = shippedMaps();
const inner = [...maps.values()].filter((m) => /^(d0\d_f\d|cave_\d\d|veil_citadel|veil)$/.test(m.id));
const cellsOf = (e: MapEntity): [number, number][] => Array.from({ length: e.w * e.h }, (_, i) => [e.x + (i % e.w), e.y + Math.floor(i / e.w)]);
const tileAt = (m: GameMap, layer: 'objects' | 'foreground', x: number, y: number): string => { const n = m.layers[layer][y * m.width + x]!; return n ? m.palette[n - 1]! : ''; };
const roomsOf = (m: GameMap): MapEntity[] => m.entities.filter((e) => e.type === 'room');
const roomAt = (m: GameMap, x: number, y: number): MapEntity | undefined => roomsOf(m).find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
/** Things with words, and things he puts his hand to. */
const spoken = inner.flatMap((m) => m.entities.filter((e) => e.type === 'sign').map((e) => ({ m, e })));
const touched = inner.flatMap((m) => m.entities.filter((e) => e.type === 'critter' && e.props.kind === 'spot').map((e) => ({ m, e })));
/** The picture of a thing: the tiles on its cells, or the marks that carry them while a condition holds. */
const picture = (m: GameMap, e: MapEntity): string[] => cellsOf(e).flatMap(([x, y]) => [tileAt(m, 'objects', x, y), tileAt(m, 'foreground', x, y), ...m.entities.filter((o) => o.type === 'mark' && o.x === x && o.y === y).map((o) => String(o.props.tile ?? ''))]).filter((t) => t !== '').map((t) => t.replace(/_\d\d$/, ''));

describe('things', () => {
  it('nothing in a dungeon, a cave or the citadel is a signpost; the other world has two, at the crossroads', () => {
    for (const m of inner) if (m.id !== 'veil') expect(m.palette, m.id).not.toContain('sign_post');
    const veil = maps.get('veil')!;
    const posts = veil.entities.filter((e) => e.type === 'sign' && e.props.bare !== true);
    expect(posts.map((e) => e.props.text).sort()).toEqual(['North: the citadel. West: the settlement. East: the old fields.', 'South: Aldermere.']);
  });

  it('every one of them has a picture of its own', () => {
    const owner = new Map<string, string>();
    for (const { m, e } of [...spoken, ...touched]) {
      if (e.type === 'sign' && e.props.bare !== true) continue;
      const pics = picture(m, e);
      expect(pics.length, `${m.id} ${e.id} has no picture`).toBeGreaterThan(0);
      const words = String(e.props.text ?? e.props.script);
      for (const p of new Set(pics)) {
        if (/^(d0\d|cave)_wall$/.test(p)) continue;
        expect(owner.get(p) ?? words, `${p} stands for two things`).toBe(words);
        owner.set(p, words);
      }
    }
  });

  it('says one or two lines, in letters the font has', () => {
    for (const { m, e } of spoken) {
      const text = String(e.props.text);
      expect(wrapUiText(text, dialogTextWidth(false)).length, `${m.id} ${e.id}`).toBeLessThanOrEqual(2);
      expect(text.length, `${m.id} ${e.id}`).toBeLessThanOrEqual(94);
      for (const ch of text) expect(hasUiGlyph(ch), `${e.id} "${ch}"`).toBe(true);
    }
  });

  it('no room has two texts', () => {
    const seen = new Map<string, Set<string>>();
    for (const { m, e } of spoken) {
      const r = roomAt(m, e.x, e.y);
      if (!r) continue; // (the open land of the other world)
      const key = `${m.id} ${String(r.props.name)}`;
      seen.set(key, (seen.get(key) ?? new Set()).add(String(e.props.text)));
    }
    for (const [room, texts] of seen) expect(texts.size, room).toBe(1);
  });
});

// ------------------------------------------------------------------ where they stand
/** From the door of a dungeon to its stone, with every gate open and no hidden way known: can he do it without this room? */
function around(d: string, ban: string): boolean {
  const floors = inner.filter((m) => m.id.startsWith(`${d}_`));
  const door = maps.get('overworld')!.entities.find((e) => e.id === `to_${d}`)!;
  const spawn = (map: string, id: string): [string, number, number] => { const s = maps.get(map)!.entities.find((e) => e.type === 'spawn' && e.id === id)!; return [map, s.x, s.y]; };
  const relic = floors.flatMap((m) => m.entities.filter((e) => e.type === 'relic').map((e) => `${m.id}:${e.x},${e.y}`))[0]!;
  const queue = [spawn(String(door.props.targetMap), String(door.props.targetSpawn))];
  const seen = new Set(queue.map(([m, x, y]) => `${m}:${x},${y}`));
  while (queue.length > 0) {
    const [id, x, y] = queue.pop()!;
    const m = maps.get(id)!;
    if (`${id}:${x},${y}` === relic) return true;
    const near: [string, number, number][] = [[id, x + 1, y], [id, x - 1, y], [id, x, y + 1], [id, x, y - 1]];
    for (const t of m.entities) if (t.type === 'transition' && x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h && String(t.props.targetMap).startsWith(`${d}_`)) near.push(spawn(String(t.props.targetMap), String(t.props.targetSpawn)));
    for (const [a, nx, ny] of near) {
      const n = maps.get(a)!;
      const key = `${a}:${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= n.width || ny >= n.height || seen.has(key)) continue;
      if (n.collision[ny * n.width + nx] === TERRAIN.solid && key !== relic) continue;
      if (roomAt(n, nx, ny)?.props.name === ban) continue;
      if (n.entities.some((e) => e.type === 'door' && e.x === nx && e.y === ny && LATER.has(String(e.props.cond)))) continue;
      seen.add(key);
      queue.push([a, nx, ny]);
    }
  }
  return false;
}
/** What nobody may miss: the picture, and the room it stands in. */
/** Gates that open only from the far side: on the first way through they are walls. */
const LATER = new Set(['d06.reliq_gate']);
const FORCED: readonly [d: string, room: string, tile: string][] = [
  ['d01', 'Mossy Vestibule', 'stonebeds'], ['d01', 'Great Hall', 'glovebed'],
  ['d02', 'Tide Gate', 'palace_bell'], ['d02', 'Still Pool', 'feasttable'], ['d02', 'Still Pool', 'trunks'],
  ['d03', 'The Adit', 'shiftboard'], ['d03', "Miners' Rest", 'tally_beam'], ['d03', "Miners' Rest", 'lunch_pails'],
  ['d04', 'Storm Door', 'dustpipe'], ['d04', 'High Landing', 'pindesk'], ['d04', 'Bellows Hall', 'dusthat'], ['d04', 'Eye of the Storm', 'bigglass'],
  ['d05', 'Copper Hall', 'sawnstar'], ['d05', 'Platform Landing', 'labelbags'], ['d05', 'Rest Junction', 'bigswitch'], ['d05', 'Main Bus', 'darklamps'],
  ['d06', 'Hall of Names', 'grave_a'], ['d06', 'Hall of Names', 'grave_b'], ['d06', 'Soul Laboratory', 'lab_chair'], ['d06', 'Soul Laboratory', 'bowl_spoon'], ['d06', 'Vigil', 'namebowl'],
  ['d07', 'Rampart Landing', 'guardcoat'], ['d07', 'Keep Stair', 'sealedletters'], ['d07', 'Hall of the Severed', 'crossednames'], ['d07', 'Severed Gate', 'gate_bell'],
  ['d08', 'Threshold', 'choir_book'], ['d08', 'Chapel', 'choirmural'], ['d08', 'Nave', 'walkermural'], ['d08', 'Last Vigil', 'chiselbench'], ['d08', 'Hall of Voices', 'gate_bell'],
];

describe('where they stand', () => {
  it.each(FORCED)('%s: nobody gets to the stone without the %s, and there is the %s', (d, name, tile) => {
    const m = inner.find((o) => o.id.startsWith(`${d}_`) && roomsOf(o).some((r) => r.props.name === name))!;
    expect(m, `${d}: no room "${name}"`).toBeDefined();
    const r = roomsOf(m).find((o) => o.props.name === name)!;
    const is = (t: string): boolean => t === tile || t.replace(/_\d\d$/, '') === tile;
    let there = m.entities.some((e) => e.x >= r.x && e.x < r.x + r.w && e.y >= r.y && e.y < r.y + r.h && (is(String(e.props.tile ?? '')) || (/_bell$/.test(tile) && e.type === 'bell' && e.id === tile)));
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) there ||= is(tileAt(m, 'objects', x, y)) || is(tileAt(m, 'foreground', x, y));
    expect(there).toBe(true);
    expect(around(d, name), `there is a way past the ${name}`).toBe(false);
  });
  it('(the look at the way is not blind: every dungeon can be crossed, and has a room he can leave out)', () => {
    for (let n = 1; n <= 8; n++) {
      expect(around(`d0${n}`, ''), `d0${n}`).toBe(true);
      const names = inner.filter((m) => m.id.startsWith(`d0${n}_`)).flatMap((m) => roomsOf(m).map((r) => String(r.props.name)));
      expect(names.some((r) => around(`d0${n}`, r)), `d0${n}`).toBe(true);
    }
  });

  it('nobody gets out of the laboratory by the way on without a look at the chair', () => {
    const m = maps.get('d06_f2')!;
    const door = m.entities.find((e) => e.id === 'lab_door')!;
    expect([door.props.script, door.props.cond]).toEqual(['lab_door', '!seen.lab']);
    const r = roomAt(m, door.x, door.y)!;
    expect(r.props.name).toBe('Soul Laboratory');
    // The south side of the room has one opening, and that is it.
    const open: number[] = [];
    for (let x = r.x; x < r.x + r.w; x++) if (m.collision[(r.y + r.h - 1) * m.width + x] !== TERRAIN.solid) open.push(x);
    expect(open).toEqual([door.x]);
    expect(door.y).toBe(r.y + r.h - 1);
    expect(m.entities.some((e) => e.type === 'critter' && e.props.script === 'lab_notebook' && roomAt(m, e.x, e.y) === r)).toBe(true);
  });

  it('things and people stand clear: on no arrival, creature, door or stair, and in nobody\'s only way', () => {
    const people = inner.flatMap((m) => m.entities.filter((e) => e.type === 'npc').map((e) => ({ m, e })));
    for (const { m, e } of [...spoken, ...touched, ...people]) {
      const mine = cellsOf(e);
      const on = m.entities.filter((o) => o !== e && ['spawn', 'enemy', 'boss', 'transition', 'door', 'chest', 'rest', 'plate', 'block', 'tablet', 'relic', 'bell', 'npc', 'sign', 'critter', 'keepsake', 'pickup'].includes(o.type) && mine.some(([x, y]) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h));
      expect(on.map((o) => o.id), `${m.id} ${e.id}`).toEqual([]);
      if (e.type === 'npc') for (const [x, y] of mine) expect(m.collision[y * m.width + x], `${m.id} ${e.id} stands on floor`).toBe(TERRAIN.floor);
      // He can stand beside it.
      expect(mine.some(([x, y]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => m.collision[(y + dy!) * m.width + x + dx!] === TERRAIN.floor)), `${m.id} ${e.id} can be reached`).toBe(true);
    }
    // Take the person or the thing away and nothing more is joined than was before: it plugs no way.
    for (const { m, e } of [...touched, ...people]) {
      const r = roomAt(m, e.x, e.y) ?? { x: 0, y: 0, w: m.width, h: m.height };
      const parts = (blocked: Set<string>): number => {
        const seen = new Set<string>();
        let n = 0;
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
          const free = (a: number, b: number): boolean => a >= r.x && b >= r.y && a < r.x + r.w && b < r.y + r.h && m.collision[b * m.width + a] === TERRAIN.floor && !blocked.has(`${a},${b}`);
          if (!free(x, y) || seen.has(`${x},${y}`)) continue;
          n++;
          const queue = [[x, y]];
          seen.add(`${x},${y}`);
          while (queue.length > 0) { const [a, b] = queue.pop()!; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${a! + dx!},${b! + dy!}`; if (!seen.has(k) && free(a! + dx!, b! + dy!)) { seen.add(k); queue.push([a! + dx!, b! + dy!]); } } }
        }
        return n;
      };
      expect(parts(new Set(cellsOf(e).map(([x, y]) => `${x},${y}`))), `${m.id} ${e.id} plugs a way`).toBeLessThanOrEqual(parts(new Set()));
    }
  });

  it('whoever is in two places is in one of them at a time', () => {
    const by = new Map<string, MapEntity[]>();
    for (const e of maps.get('veil')!.entities) if (e.type === 'npc') by.set(String(e.props.name), [...(by.get(String(e.props.name)) ?? []), e]);
    expect([...by].filter(([, l]) => l.length > 1).map(([n]) => n).sort()).toEqual(['Elder Ysmere', 'Nim']);
    for (const name of ['Elder Ysmere', 'Nim']) expect(by.get(name)!.map((e) => e.props.cond).sort()).toEqual(['!veil.stabilised', 'veil.stabilised']);
  });
});

describe('keepsakes', () => {
  const PLACES: Readonly<Record<string, [string, string]>> = {
    keep_21: ['d02_f1', 'Barnacle Hall'], keep_22: ['d04_f1', 'Gauge Room'], keep_23: ['d07_f1', 'Barracks'], keep_24: ['d08_f1', 'Choir Hall'], keep_25: ['d01_f1', 'Stone Cellar'], keep_26: ['d02_f1', 'Pump Room'],
    keep_27: ['d03_f1', 'Sorting Floor'], keep_28: ['veil', ''], keep_29: ['d05_f1', 'Store Room'], keep_30: ['veil', ''], keep_31: ['d07_f2', 'Drill Yard'], keep_32: ['d06_f1', 'Outer Graves'],
  };
  const KINDS = (JSON.parse(readFileSync('src/content/keepsakes.json', 'utf8')) as { keepsakes: Record<string, { kind: string }> }).keepsakes;
  /** Three are dug up (tests/overworld.test.ts knows where). */
  const DUG = ['keep_07', 'keep_19', 'keep_20'];
  it('all thirty-two lie somewhere, once, and those of the dungeons in their rooms', () => {
    const all = [...maps.values()].flatMap((m) => m.entities.filter((e) => e.type === 'keepsake').map((e) => ({ m, e })));
    for (const id of DUG) expect([...maps.values()].flatMap((m) => m.entities).filter((e) => e.type !== 'keepsake' && JSON.stringify(e.props).includes(id)).length, id).toBe(1);
    expect([...all.map(({ e }) => String(e.id)), ...DUG].sort()).toEqual(Object.keys(KINDS).sort());
    for (const [id, [map, room]] of Object.entries(PLACES)) {
      const { m, e } = all.find((o) => o.e.id === id)!;
      expect(m.id, id).toBe(map);
      if (room !== '') expect(roomAt(m, e.x, e.y)?.props.name, id).toBe(room);
      expect(e.props.kind, id).toBe(KINDS[id]!.kind);
      expect(m.collision[e.y * m.width + e.x], id).toBe(TERRAIN.floor);
      expect(m.entities.filter((o) => o !== e && o.type !== 'room' && e.x >= o.x && e.x < o.x + o.w && e.y >= o.y && e.y < o.y + o.h).map((o) => o.id), id).toEqual([]);
      // Off the walking line: never in the row or the column of a door.
      const r = roomAt(m, e.x, e.y);
      if (r) expect((e.x - r.x) % 10 === 5 || (e.y - r.y) % 9 === 4, id).toBe(false);
    }
  });
});

describe('what the quests need down there', () => {
  const of = (map: string): MapEntity[] => maps.get(map)!.entities;
  it('the jars in the roots, the cart of the ore, the silk behind the beetle, the lanterns of the vault', () => {
    expect(of('cave_02').filter((e) => e.type === 'mark' && e.props.sprite === 'icon:item_winter_jar').length + of('cave_02').filter((e) => e.type === 'pickup').length).toBe(9);
    expect(of('cave_02').find((e) => e.id === 'winter_jar')?.props).toEqual({ item: 'item:winter_jar', cond: 'cave_02.boss,quest:q_lh_burrow=hunt' });
    expect(maps.get('cave_05')!.palette).toContain('handcart_down');
    expect(of('cave_09').find((e) => e.id === 'thing_c09_silk')?.props.cond).toBe('cave_09.boss,quest:q_su_scarab=hunt,!got.silk');
    for (const t of ['soullamp', 'soullamp_lit']) expect(maps.get('cave_10')!.palette.some((p) => p.replace(/_\d\d$/, '') === t), t).toBe(true);
    // What Odalie doesn't pay him for his own dog lies in the vault.
    expect(of('cave_10').find((e) => e.id === 'chest_main')?.props.item).toBe('crowns:260');
  });
});
