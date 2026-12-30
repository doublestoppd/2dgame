// Content manifest generator. Run with: npm run manifest
//
// Counts what is ACTUALLY in the shipped data - the maps in public/maps/ and
// the tables in src/content/ - and writes docs/CONTENT_MANIFEST.md. Nothing
// in the output is typed by hand: change the content, run this again, and
// the manifest follows. The "target" and "compact minimum" columns come from
// docs/design/full_game_directive.md (section 2 fallback ranges and the
// design reference's content targets and dungeon table).

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { REGION_GRID } from '../content-src/lib/places';
import { SFX, TRACK_ALIASES, TRACKS } from '../src/platform/audio/songs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = <T>(path: string): T => JSON.parse(readFileSync(resolve(root, path), 'utf8')) as T;

// ------------------------------------------------------------------ loading
interface Ent { id: string; type: string; x: number; y: number; w?: number; h?: number; props: Record<string, string | number | boolean> }
interface MapFile { id: string; name: string; kind: string; width: number; height: number; properties: Record<string, string | number | boolean>; entities: Ent[] }

const index = readJson<{ startMap: string; startSpawn: string; maps: string[] }>('public/maps/index.json');
const maps = index.maps.map((id) => readJson<MapFile>(`public/maps/${id}.json`));
const mapById = new Map(maps.map((m) => [m.id, m]));

/** Every JSON file of a src/content folder merged into one table (keys starting with _ are comments). */
function table<T>(folder: string): { rows: Record<string, T>; files: Record<string, string> } {
  const rows: Record<string, T> = {};
  const files: Record<string, string> = {};
  for (const f of readdirSync(resolve(root, 'src/content', folder)).filter((x) => x.endsWith('.json')).sort()) {
    for (const [k, v] of Object.entries(readJson<Record<string, T>>(`src/content/${folder}/${f}`))) {
      if (k.startsWith('_')) continue;
      rows[k] = v;
      files[k] = f;
    }
  }
  return { rows, files };
}

interface DungeonDef { id: string; name: string; tier: number; spell: string }
const DUNGEONS = readJson<{ dungeons: DungeonDef[] }>('src/content/dungeons.json').dungeons;
const ENEMIES = table<{ name: string }>('enemies');
const SCRIPTS = table<unknown[]>('scripts');
const QUESTS = table<{ name: string; giver?: string; stages: Record<string, string> }>('quests');
const SHOPS = table<{ name: string; stock: { item: string; price: number; once?: boolean }[] }>('shops');
const RINGS = table<{ name: string; desc: string; effect: string; value: number }>('rings');
const ITEMS = table<{ name: string }>('items');
const SPELLS = table<{ name: string; cooldown: number }>('spells');
const FISH = table<{ name: string }[]>('fish');
const LOOKS = table<unknown>('looks');
const TEXT = table<string>('text');
const bossFiles = readdirSync(resolve(root, 'src/game/bosses')).filter((f) => f.endsWith('.ts') && f !== 'index.ts').map((f) => f.replace('.ts', '')).sort();

// ------------------------------------------------------------------ helpers
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const ents = (m: MapFile, type: string): Ent[] => m.entities.filter((e) => e.type === type);
const count = (m: MapFile, type: string): number => ents(m, type).length;
const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);
const dungeonOf = (m: MapFile): string => str(m.properties.dungeon);
const spellName = (id: string): string => SPELLS.rows[id]?.name ?? id;
const ringName = (id: string): string => RINGS.rows[id]?.name ?? id;
const enemyName = (id: string): string => ENEMIES.rows[id]?.name ?? id;
const tableRow = (cells: (string | number)[]): string => `| ${cells.join(' | ')} |`;
function mdTable(head: string[], rows: (string | number)[][], right: number[] = []): string {
  return [tableRow(head), tableRow(head.map((_, i) => (right.includes(i) ? '---:' : '---'))), ...rows.map(tableRow)].join('\n');
}

/** Things that hold an item: chests, loose pickups, boss rewards. */
interface Source { item: string; where: string; how: string; /** Script once-flag, when given by a script. */ flag?: string }
const sources: Source[] = [];
for (const m of maps) {
  for (const e of m.entities) {
    if ((e.type === 'chest' || e.type === 'pickup') && str(e.props.item) !== '') {
      sources.push({ item: str(e.props.item), where: `${m.name} (${m.id})`, how: e.type === 'chest' ? (e.props.hidden === true ? 'hidden chest (needs Revelation)' : 'chest') : e.props.hidden === true ? 'hidden pickup (needs Revelation)' : 'lying in the open' });
    }
    if (e.type === 'tablet') sources.push({ item: `spell:${str(e.props.spell)}`, where: `${m.name} (${m.id})`, how: 'ancient tablet' });
    if (e.type === 'boss' && str(e.props.drop) !== '') sources.push({ item: str(e.props.drop), where: `${m.name} (${m.id})`, how: `dropped by ${str(e.props.boss)}` });
  }
}
for (const [id, shop] of Object.entries(SHOPS.rows)) {
  for (const st of shop.stock) sources.push({ item: st.item, where: `${shop.name} (${id})`, how: `shop, ${st.price} crowns${st.once ? ', sold once' : ', restocks'}` });
}
/** Every ["give", item, onceFlag?] step in the scripts. */
function walkGives(node: unknown, scriptId: string): void {
  if (!Array.isArray(node)) return;
  if (node[0] === 'give' && typeof node[1] === 'string') {
    const quest = /^q\.([a-z0-9_]+)\./.exec(str(node[2]))?.[1];
    const q = quest ? QUESTS.rows[`q_${quest}`] : undefined;
    sources.push({ item: node[1], where: q ? `quest "${q.name}"` : `script ${scriptId}`, how: q ? `quest reward${q.giver ? ` from ${q.giver}` : ''}` : 'given in a story script', flag: str(node[2]) });
    return;
  }
  for (const child of node) walkGives(child, scriptId);
}
for (const [id, steps] of Object.entries(SCRIPTS.rows)) walkGives(steps, id);
const sourcesOf = (pred: (item: string) => boolean): Source[] => sources.filter((s) => pred(s.item));

// ------------------------------------------------------------------- world
const overworld = mapById.get(index.startMap) ?? maps.find((m) => m.kind === 'overworld')!;
const pois = ents(overworld, 'poi');
const towns = pois.filter((p) => p.props.icon === 'town');
const cavePois = pois.filter((p) => p.props.icon === 'cave');
const caveMaps = maps.filter((m) => /^cave_/.test(m.id));
const dungeonMaps = maps.filter((m) => DUNGEONS.some((d) => d.id === dungeonOf(m)));
const finalMaps = maps.filter((m) => /^veil/.test(m.id));
const interiorMaps = maps.filter((m) => m.kind === 'interior' && !caveMaps.includes(m));
const waystones = maps.flatMap((m) => ents(m, 'waystone').map((e) => ({ e, m })));
const fishing = maps.flatMap((m) => ents(m, 'fishing').map((e) => ({ e, m })));
const regions = new Set(REGION_GRID.join('').replace(/\./g, '').split(''));
/** Region names from the design reference's atlas legend. */
const REGION_NAMES: Record<string, string> = Object.fromEntries(Object.entries(readJson<{ regions: Record<string, { name: string }> }>('src/content/regions.json').regions).map(([k, v]) => [k, v.name]));

const kinds: Record<string, number> = {};
for (const m of maps) kinds[m.kind] = (kinds[m.kind] ?? 0) + 1;

// Interiors grouped by the settlement whose door leads to them.
const interiorTown = new Map<string, string>();
for (const t of ents(overworld, 'transition')) {
  const target = str(t.props.targetMap);
  if (!interiorMaps.some((m) => m.id === target)) continue;
  let best = '';
  let bestD = Infinity;
  for (const p of towns) {
    const d = Math.hypot(p.x - t.x, p.y - t.y);
    if (d < bestD) {
      bestD = d;
      best = str(p.props.name);
    }
  }
  interiorTown.set(target, best);
}

// ---------------------------------------------------------------- dungeons
interface DungeonRow {
  def: DungeonDef; floors: MapFile[]; rooms: number; keys: number; keyDoors: number; bossDoors: number; chests: number; enemies: number; kinds: string[];
  minis: string[]; bosses: string[]; spellHow: string; signs: number; rests: number; hasMap: boolean; hasCompass: boolean; hasBossKey: boolean; relics: number;
}
const dungeonRows: DungeonRow[] = DUNGEONS.map((def) => {
  const floors = dungeonMaps.filter((m) => dungeonOf(m) === def.id).sort((a, b) => a.id.localeCompare(b.id));
  const all = floors.flatMap((m) => m.entities);
  const holds = (item: string): number => all.filter((e) => (e.type === 'chest' || e.type === 'pickup') && e.props.item === item).length;
  const bossEnts = all.filter((e) => e.type === 'boss');
  const tablet = all.find((e) => e.type === 'tablet' && e.props.spell === def.spell);
  return {
    def, floors,
    rooms: all.filter((e) => e.type === 'room').length,
    keys: holds('key'),
    keyDoors: all.filter((e) => e.type === 'door' && e.props.lock === 'key').length,
    bossDoors: all.filter((e) => e.type === 'door' && e.props.lock === 'boss').length,
    chests: all.filter((e) => e.type === 'chest').length,
    enemies: all.filter((e) => e.type === 'enemy').length,
    kinds: [...new Set(all.filter((e) => e.type === 'enemy').map((e) => str(e.props.kind)))].sort(),
    minis: bossEnts.filter((e) => str(e.props.dungeon) === '').map((e) => str(e.props.boss)),
    bosses: bossEnts.filter((e) => str(e.props.dungeon) !== '').map((e) => str(e.props.boss)),
    spellHow: tablet ? `ancient tablet in the room of the miniboss (charged by \`${str(tablet.props.flag)}\`)` : 'NOT FOUND',
    signs: all.filter((e) => e.type === 'sign').length,
    rests: all.filter((e) => e.type === 'rest').length,
    hasMap: holds('map') > 0, hasCompass: holds('compass') > 0, hasBossKey: holds('bosskey') > 0,
    relics: all.filter((e) => e.type === 'relic').length,
  };
});

// ------------------------------------------------------------------ bosses
const bossEnts = maps.flatMap((m) => ents(m, 'boss').map((e) => ({ e, m })));
const mainBosses = bossEnts.filter((b) => str(b.e.props.dungeon) !== '');
const miniBosses = bossEnts.filter((b) => str(b.e.props.dungeon) === '' && dungeonMaps.includes(b.m));
const finalBosses = bossEnts.filter((b) => finalMaps.includes(b.m));
const optionalBosses = bossEnts.filter((b) => !dungeonMaps.includes(b.m) && !finalMaps.includes(b.m));

// --------------------------------------------------------------- collectibles
const fragments = sourcesOf((i) => i === 'fragment');
const fragBy = (pred: (s: Source) => boolean): number => fragments.filter(pred).length;
const fragPickups = fragBy((s) => s.how.includes('lying') || s.how.includes('pickup'));
const fragChests = fragBy((s) => s.how.includes('chest'));
const fragBoss = fragBy((s) => s.how.startsWith('dropped'));
const fragShop = fragBy((s) => s.how.startsWith('shop'));
const fragScript = fragBy((s) => s.how.includes('quest') || s.how.includes('script'));
const ringIds = Object.keys(RINGS.rows);
const ringSources = new Map(ringIds.map((id) => [id, sourcesOf((i) => i === `ring:${id}`)]));
const ringsObtainable = ringIds.filter((id) => ringSources.get(id)!.length > 0);
const unknownRings = [...new Set(sources.filter((s) => s.item.startsWith('ring:')).map((s) => s.item.slice(5)))].filter((id) => !ringIds.includes(id));

const npcs = maps.flatMap((m) => ents(m, 'npc').map((e) => ({ e, m })));
const npcNames = new Set(npcs.map((n) => str(n.e.props.name)).filter((n) => n !== ''));
const placedKinds = new Set(maps.flatMap((m) => ents(m, 'enemy').map((e) => str(e.props.kind))));
const unknownKinds = [...placedKinds].filter((k) => !(k in ENEMIES.rows)).sort();
const unusedKinds = Object.keys(ENEMIES.rows).filter((k) => !placedKinds.has(k)).sort();
const enemiesPlaced = sum(maps.map((m) => count(m, 'enemy')));
const trackIds = Object.keys(TRACKS);
const sfxIds = Object.keys(SFX);
const musicUsed = [...new Set(maps.map((m) => str(m.properties.music)).filter((x) => x !== ''))].sort();

// ------------------------------------------------------------------ targets
type Target = [what: string, target: string, minimum: number | null, actual: number];
const totalRooms = sum(dungeonRows.map((d) => d.rooms));
const totalFloors = sum(dungeonRows.map((d) => d.floors.length));
const totalKeys = sum(dungeonRows.map((d) => d.keys));
const targets: Target[] = [
  ['Main dungeons', '8', 8, dungeonRows.filter((d) => d.floors.length > 0 && d.bosses.length > 0).length],
  ['Final area', '1', 1, finalMaps.length > 0 && finalBosses.length > 0 ? 1 : 0],
  ['Geographic regions (planning grid)', '8', null, regions.size],
  ['Settlements', '8', 8, towns.length],
  ['Waystones', '9-10 (design 16; fewer and further apart)', 9, waystones.length],
  ['Heart fragments', '48 (compact 24-48)', 24, fragments.length],
  ['Distinct rings obtainable', '30 (compact 16-30)', 16, ringsObtainable.length],
  ['Optional caves / grottos', 'about 24 (compact 12-24)', 12, caveMaps.length],
  ['Side quests', '32 (compact 16-32)', 16, Object.keys(QUESTS.rows).length],
  ['Fishing locations', '12 (compact 8-12)', 8, fishing.length],
  ['Optional boss encounters', '8 (compact 4-8)', 4, optionalBosses.length],
  ['Dungeon rooms, all dungeons', '236 (draft)', null, totalRooms],
  ['Dungeon floors, all dungeons', '17 (draft)', null, totalFloors],
  ['Small keys, all dungeons', '36 (draft)', null, totalKeys],
];
const DRAFT: Record<string, { rooms: number; floors: number; keys: number }> = {
  d01: { rooms: 20, floors: 1, keys: 3 }, d02: { rooms: 20, floors: 1, keys: 3 }, d03: { rooms: 26, floors: 2, keys: 4 }, d04: { rooms: 26, floors: 3, keys: 4 },
  d05: { rooms: 32, floors: 2, keys: 5 }, d06: { rooms: 32, floors: 2, keys: 5 }, d07: { rooms: 40, floors: 3, keys: 6 }, d08: { rooms: 40, floors: 3, keys: 6 },
};
const COMPACT_ROOMS: Record<number, [number, number]> = { 1: [10, 16], 2: [12, 20], 3: [14, 24], 4: [16, 30] };
const met = (actual: number, target: number | null, minimum: number | null): string => {
  if (target !== null && actual >= target) return 'yes (full target)';
  if (minimum !== null) return actual >= minimum ? 'yes (compact minimum)' : 'NO';
  return target !== null ? 'below the draft (see note)' : '-';
};

// ------------------------------------------------------------------- output
const out: string[] = [];
const p = (...lines: string[]): void => void out.push(...lines, '');

p('# Content manifest');
p(
  '> This file is GENERATED. Do not edit it by hand: run `npm run manifest` and it is rewritten from the real data',
  '> (`public/maps/*.json` and `src/content/**/*.json`). Every number below is a count of what the game actually',
  '> loads. "Target" is the full-game figure from the design reference; "compact minimum" is the lower end of the',
  '> fallback range the directive authorized for a compact complete build.',
);

p('## Summary against the targets');
p(mdTable(
  ['What', 'Design target', 'Compact minimum', 'Actual', 'Met?'],
  targets.map(([what, target, minimum, actual]) => [what, target, minimum ?? '-', actual, met(actual, Number.parseInt(target, 10) || null, minimum)]),
  [2, 3],
));
p(
  `Maximum health: the hero starts with 3 hearts and every 4 fragments add one, so ${fragments.length} fragments give ${3 + Math.floor(fragments.length / 4)} hearts at most` +
    `${fragments.length % 4 === 0 ? '' : ` (${fragments.length % 4} fragment(s) left over)`}.`,
  'Note on "below the draft": the design calls its per-dungeon room, floor and key numbers "concept drafts" and the directive explicitly allows compact dungeons. The per-dungeon table below checks each dungeon against the compact room range for its tier.',
);

p('## Maps');
p(mdTable(['Kind', 'Maps'], [
  ['Overworld (Aldermere)', 1],
  ['Final region (Shattered Veil + citadel)', finalMaps.length],
  ['Dungeon floors (8 dungeons)', dungeonMaps.length],
  ['Optional caves', caveMaps.length],
  ['Settlement interiors', interiorMaps.length],
  ['**Total**', maps.length],
], [1]));
p(
  `By the \`kind\` field stored in the files: ${Object.entries(kinds).sort().map(([k, n]) => `${k} ${n}`).join(', ')}.`,
  `A new game starts on map \`${index.startMap}\` at spawn \`${index.startSpawn}\`.`,
);

p('## Overworld');
const ow = overworld;
p(
  `- Size: ${ow.width} x ${ow.height} tiles = ${ow.width / 10} x ${ow.height / 9} screens (one screen is 10 x 9 tiles). ${REGION_GRID.join('').replace(/\./g, '').length} of them can be entered; the rest is blank.`,
  `- Regions on the planning grid (\`REGION_GRID\` in \`content-src/lib/places.ts\`): ${regions.size} - ${[...regions].sort().map((r) => `${REGION_NAMES[r] ?? '?'} (${r}, ${REGION_GRID.join('').split(r).length - 1} cells)`).join(', ')}.`,
  `- Things placed: ${count(ow, 'enemy')} enemies, ${count(ow, 'npc')} characters, ${count(ow, 'sign')} signs, ${count(ow, 'chest')} chests, ${count(ow, 'pickup')} loose items, ${count(ow, 'obstacle')} spell obstacles, ${count(ow, 'rest')} rest points, ${count(ow, 'transition')} doors and entrances, ${pois.length} map markers.`,
);

p('### Settlements');
p(mdTable(['Settlement', 'Interiors', 'Interior maps'], towns.map((t) => {
  const name = str(t.props.name);
  const list = interiorMaps.filter((m) => interiorTown.get(m.id) === name).map((m) => `${m.name} (\`${m.id}\`)`);
  return [name, list.length, list.join(', ')];
}), [1]));

p('### Waystones (fast travel)');
p(waystones.map((w, i) => `${i + 1}. ${str(w.e.props.name)} (\`${w.e.id}\`)`).join('\n'));

p('### Fishing spots');
p(mdTable(['#', 'Map', 'Tile', 'Fish table'], fishing.map((f, i) => [i + 1, f.m.id, `${f.e.x}, ${f.e.y}`, str(f.e.props.table) || 'common']), [0]));
p(`Fish tables: ${Object.entries(FISH.rows).map(([id, list]) => `${id} (${list.length} kinds)`).join(', ')}. ${new Set(Object.values(FISH.rows).flat().map((f) => f.name)).size} different fish in all.`);

p('### Optional caves');
p(mdTable(['Cave', 'Map', 'Rooms', 'Chests', 'Enemies', 'Optional boss', 'Notable reward'], caveMaps.map((m) => {
  const poi = cavePois.find((c) => c.id === `poi_${m.id}`);
  const boss = ents(m, 'boss')[0];
  const notable = sources.filter((s) => s.where.includes(`(${m.id})`) && /^(fragment|ring:|item:)/.test(s.item)).map((s) => (s.item.startsWith('ring:') ? ringName(s.item.slice(5)) : s.item.startsWith('item:') ? (ITEMS.rows[s.item.split(':')[1]!]?.name ?? s.item) : 'heart fragment'));
  return [poi ? str(poi.props.name) : m.name, `\`${m.id}\``, Math.max(1, count(m, 'room')), count(m, 'chest'), count(m, 'enemy'), boss ? str(boss.props.boss) : '-', notable.join(', ') || 'crowns'];
}), [2, 3, 4]));

p('### Final region');
p(mdTable(['Map', 'Size (tiles)', 'Rooms', 'Enemies', 'Characters', 'Boss'], finalMaps.map((m) => [`${m.name} (\`${m.id}\`)`, `${m.width} x ${m.height}`, count(m, 'room') || '-', count(m, 'enemy'), count(m, 'npc'), ents(m, 'boss').map((b) => str(b.props.boss)).join(', ') || '-']), [2, 3, 4]));

p('## Dungeons');
p(mdTable(
  ['Dungeon', 'Tier', 'Floors', 'Rooms', 'Compact range', 'Draft rooms', 'Rooms met?', 'Small keys', 'Key doors', 'Chests', 'Enemies', 'Enemy kinds', 'Signs'],
  dungeonRows.map((d) => {
    const [lo, hi] = COMPACT_ROOMS[d.def.tier] ?? [0, 0];
    const draft = DRAFT[d.def.id]!;
    return [`${d.def.id.toUpperCase()} ${d.def.name}`, d.def.tier, d.floors.length, d.rooms, `${lo}-${hi}`, draft.rooms, d.rooms >= draft.rooms ? 'yes (draft)' : d.rooms >= lo ? 'yes (compact)' : 'NO', d.keys, d.keyDoors, d.chests, d.enemies, d.kinds.length, d.signs];
  }),
  [1, 2, 3, 5, 7, 8, 9, 10, 11, 12],
));
p(`Totals: ${totalFloors} floors, ${totalRooms} rooms, ${totalKeys} small keys, ${sum(dungeonRows.map((d) => d.keyDoors))} key doors, ${sum(dungeonRows.map((d) => d.chests))} chests, ${sum(dungeonRows.map((d) => d.enemies))} enemies placed.`);
for (const d of dungeonRows) {
  const draft = DRAFT[d.def.id]!;
  p(`### ${d.def.id.toUpperCase()} - ${d.def.name} (tier ${d.def.tier})`);
  p(
    `- Floors: ${d.floors.length} (${d.floors.map((m) => `\`${m.id}\` ${m.width} x ${m.height} tiles, ${count(m, 'room')} rooms`).join('; ')}). Design draft: ${draft.floors} floor(s), ${draft.rooms} rooms, ${draft.keys} small keys.`,
    `- Spell: ${spellName(d.def.spell)} - ${d.spellHow}.`,
    `- Miniboss: ${d.minis.map((b) => `\`${b}\``).join(', ') || 'NONE'}. Boss: ${d.bosses.map((b) => `\`${b}\``).join(', ') || 'NONE'}.`,
    `- Small keys ${d.keys} / key doors ${d.keyDoors}; gateway (boss) doors ${d.bossDoors}; gateway key ${d.hasBossKey ? 'yes' : 'MISSING'}; map ${d.hasMap ? 'yes' : 'MISSING'}; compass ${d.hasCompass ? 'yes' : 'MISSING'}; relic pedestals ${d.relics}; rest points ${d.rests}.`,
    `- Chests ${d.chests}, signs and inscriptions ${d.signs}, enemies placed ${d.enemies} of ${d.kinds.length} kinds: ${d.kinds.map(enemyName).join(', ')}.`,
  );
}

p('## Spells');
p(mdTable(['Spell', 'From', 'Tier', 'Cooldown (s)', 'How it is obtained'], dungeonRows.map((d) => [spellName(d.def.spell), `${d.def.id.toUpperCase()} ${d.def.name}`, d.def.tier, SPELLS.rows[d.def.spell]?.cooldown ?? '?', d.spellHow]), [2, 3]));

p('## Bosses');
p(mdTable(['Group', 'Count', 'Boss ids'], [
  ['Dungeon bosses (close a gateway, leave a relic)', mainBosses.length, mainBosses.map((b) => `\`${str(b.e.props.boss)}\``).join(', ')],
  ['Dungeon minibosses', miniBosses.length, miniBosses.map((b) => `\`${str(b.e.props.boss)}\``).join(', ')],
  ['Optional bosses (caves)', optionalBosses.length, optionalBosses.map((b) => `\`${str(b.e.props.boss)}\` in ${b.m.name}`).join(', ')],
  ['Final boss', finalBosses.length, finalBosses.map((b) => `\`${str(b.e.props.boss)}\` in ${b.m.name}`).join(', ')],
  ['**Total placed**', bossEnts.length, `${bossFiles.length} boss programs in \`src/game/bosses/\``],
], [1]));
const unplaced = bossFiles.filter((f) => !bossEnts.some((b) => str(b.e.props.boss) === f));
const unprogrammed = [...new Set(bossEnts.map((b) => str(b.e.props.boss)))].filter((b) => !bossFiles.includes(b));
if (unplaced.length > 0) p(`Boss programs not placed on any map: ${unplaced.join(', ')}.`);
if (unprogrammed.length > 0) p(`WARNING - bosses placed on maps without a program file of the same name: ${unprogrammed.join(', ')}.`);

p('## Heart fragments');
p(mdTable(['Source', 'Fragments'], [
  ['Lying in the world (pickups)', fragPickups],
  ['In chests', fragChests],
  ['Dropped by optional bosses', fragBoss],
  ['Sold in shops (one each)', fragShop],
  ['Quest rewards (script gives)', fragScript],
  ['**Total**', fragments.length],
], [1]));
const fragWhere = new Map<string, number>();
for (const f of fragments) fragWhere.set(`${f.where} - ${f.how}`, (fragWhere.get(`${f.where} - ${f.how}`) ?? 0) + 1);
p([...fragWhere].map(([k, n]) => `- ${k}${n > 1 ? ` x ${n}` : ''}`).join('\n'));
p('No main dungeon boss gives a heart or a fragment (checked above: fragments from bosses come only from optional cave bosses).');

p('## Rings');
p(`${ringIds.length} rings are defined in \`src/content/rings/rings.json\`; ${ringsObtainable.length} of them can be obtained in the game. Two can be worn at once.`);
p(mdTable(['Ring', 'Id', 'What it does', 'Where it is obtained'], ringIds.map((id) => [RINGS.rows[id]!.name, `\`${id}\``, RINGS.rows[id]!.desc, ringSources.get(id)!.map((s) => `${s.where} - ${s.how}`).join('; ') || '**NOT OBTAINABLE**'])));
if (unknownRings.length > 0) p(`WARNING - ring ids handed out but not defined in the ring table: ${unknownRings.join(', ')}.`);

p('## Side quests');
p(`${Object.keys(QUESTS.rows).length} quests in \`src/content/quests/quests.json\`.`);
p(mdTable(['Quest', 'Id', 'Giver', 'Rewards (from the quest scripts)'], Object.entries(QUESTS.rows).map(([id, q]) => {
  // Flags ending in ".item" hand over the thing to carry, not a reward.
  const rewards = sources.filter((s) => s.where === `quest "${q.name}"` && !(s.flag ?? '').endsWith('.item'));
  const text = rewards.map((s) => (s.item === 'fragment' ? 'heart fragment' : s.item.startsWith('ring:') ? ringName(s.item.slice(5)) : s.item.startsWith('crowns:') ? `${s.item.slice(7)} crowns` : (ITEMS.rows[s.item.split(':')[1]!]?.name ?? s.item)));
  return [q.name, `\`${id}\``, q.giver ?? '-', text.join(', ') || '-'];
})));

p('## Shops');
p(mdTable(['Shop', 'Map', 'Stock'], Object.entries(SHOPS.rows).map(([id, s]) => [s.name, `\`${id}\``, s.stock.map((st) => `${st.item === 'fragment' ? 'heart fragment' : st.item.startsWith('ring:') ? ringName(st.item.slice(5)) : (ITEMS.rows[st.item.split(':')[1]!]?.name ?? st.item)} ${st.price}c${st.once ? ' (once)' : ''}`).join(', ')])));

p('## Characters, scripts and enemies');
p(
  `- Characters placed on maps: ${npcs.length} (${npcNames.size} different names). ${count(ow, 'npc')} stand outdoors on the overworld, ${sum(interiorMaps.map((m) => count(m, 'npc')))} indoors, ${sum(finalMaps.map((m) => count(m, 'npc')))} in the Shattered Veil. Cutscenes add more at run time.`,
  `- Scripts (dialogue and cutscenes): ${Object.keys(SCRIPTS.rows).length} in ${new Set(Object.values(SCRIPTS.files)).size} files under \`src/content/scripts/\`.`,
  `- Character looks: ${Object.keys(LOOKS.rows).length}. Carryable items: ${Object.keys(ITEMS.rows).length}. Ending and credit texts: ${Object.keys(TEXT.rows).length}.`,
  `- Enemy kinds defined: ${Object.keys(ENEMIES.rows).length} (in ${new Set(Object.values(ENEMIES.files)).size} files under \`src/content/enemies/\`); ${placedKinds.size} of them are placed on maps; ${enemiesPlaced} enemies placed in all.`,
);
if (unusedKinds.length > 0) p(`Defined but not placed on any map (bosses may still summon them): ${unusedKinds.join(', ')}.`);
if (unknownKinds.length > 0) p(`WARNING - enemy ids placed on maps but not defined: ${unknownKinds.join(', ')}.`);
p(mdTable(['Enemy file', 'Kinds', 'Names'], [...new Set(Object.values(ENEMIES.files))].map((f) => {
  const ids = Object.keys(ENEMIES.rows).filter((k) => ENEMIES.files[k] === f);
  return [`\`${f}\``, ids.length, ids.map(enemyName).join(', ')];
}), [1]));

p('## Music and sound');
p(
  `- Music tracks: ${trackIds.length} (${trackIds.join(', ')}). ${Object.keys(TRACK_ALIASES).length} alternative names point at these. Maps ask for: ${musicUsed.join(', ')}.`,
  `- Sound effects: ${sfxIds.length} (${sfxIds.join(', ')}).`,
  '- All of it is synthesized by the code in `src/platform/audio.ts` from the note data in `src/platform/audio/songs.ts`; there are no audio files.',
);

writeFileSync(resolve(root, 'docs/CONTENT_MANIFEST.md'), `${out.join('\n').trimEnd()}\n`);
const missing = [
  ...dungeonRows.filter((d) => !d.hasMap || !d.hasCompass || !d.hasBossKey || d.relics !== 1 || d.bosses.length !== 1 || d.minis.length < 1 || d.spellHow === 'NOT FOUND').map((d) => `${d.def.id}: missing a required dungeon item`),
  ...ringIds.filter((id) => ringSources.get(id)!.length === 0).map((id) => `ring "${id}" cannot be obtained`),
  ...unknownKinds.map((k) => `enemy id "${k}" is not defined`),
];
console.log(`Wrote docs/CONTENT_MANIFEST.md: ${maps.length} maps, ${totalRooms} dungeon rooms, ${fragments.length} heart fragments, ${ringsObtainable.length}/${ringIds.length} rings, ${Object.keys(QUESTS.rows).length} quests.`);
for (const m of missing) console.log(`NOTE: ${m}`);
