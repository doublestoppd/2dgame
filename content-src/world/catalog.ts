// Every entity of the overworld by id: what it is and what it holds. The
// region authors only say WHERE a thing stands; names, texts, locks and
// contents live here (and in content-src/overworld/towns.ts for the people),
// so that nothing is typed twice.

import { CAVE_NAMES } from '../maps/caves';
import type { Props } from '../lib/builder';
import { CAVE_IDS, DUNGEON_SITES, INTERIOR_IDS, SETTLEMENTS, WAYSTONES } from '../lib/places';
import { TOWNS } from '../overworld/towns';
import atlas from './atlas.json';
import { SEAL_TEXT } from './facades';
import keepsakes from '../../src/content/keepsakes.json';

export interface Thing { type: string; props: Props }

const T = new Map<string, Thing>();
const add = (id: string, type: string, props: Props = {}): void => {
  if (T.has(id)) throw new Error(`catalog: "${id}" twice`);
  T.set(id, { type, props });
};
const spawn = (id: string, facing = 'down'): void => add(id, 'spawn', { facing });

// ---- doors
for (const id of INTERIOR_IDS) {
  add(`to_${id}`, 'transition', { targetMap: id, targetSpawn: 'door' });
  spawn(`out_${id}`);
}
spawn('start');
for (const id of CAVE_IDS) {
  add(`to_${id}`, 'transition', { targetMap: id, targetSpawn: 'door' });
  spawn(`out_${id}`);
  add(`poi_${id}`, 'poi', { name: CAVE_NAMES[id]!, icon: 'cave' });
}
/** Creatures of the rift around a gateway, and which of them are shades. (The sick land itself is painted by src/platform/rot.) */
const SHADES: Record<string, readonly number[]> = { d01: [4], d02: [5], d03: [3], d04: [2], d05: [2], d06: [3], d07: [3], d08: [3] };
// (Below the tower and on the last screen before the Citadel somebody is camping: nothing creeps about there.)
const RIFTS: Record<string, number> = { d01: 4, d04: 2, d05: 3 };
for (const d of DUNGEON_SITES) {
  // The Sunken Palace lies under deep water: whoever stands at its door has the vest. (And the first stone has to be in
  // the wand: it would be lying forgotten in the woods for the rest of the game otherwise.)
  const cond = `tier:${d.tier},is:wand${d.id === 'd02' ? ',has_vest,dungeon:d01' : ''}`;
  add(`to_${d.id}`, 'transition', { targetMap: `${d.id}_f1`, targetSpawn: 'entrance', cond, lockedText: SEAL_TEXT[d.tier]! });
  spawn(`from_${d.id}`);
  add(`poi_${d.id}`, 'poi', { name: d.name, icon: 'dungeon', dungeon: d.id });
  for (let i = 1; i <= (RIFTS[d.id] ?? 5); i++) add(`${d.id}_rift_${i}`, 'enemy', { kind: SHADES[d.id]!.includes(i) ? 'veil_shade' : 'rift_mite', dimensional: d.id });
}

// ---- towns and people
for (const s of SETTLEMENTS) {
  add(`poi_${s.id}`, 'poi', { name: s.name, icon: 'town' });
  // The posts say where one is. (On the boards of the marsh there is one rule that matters.)
  add(`sign_${s.id}`, 'sign', { text: s.id === 'reedbank' ? 'Reedbank. Stay on the boards.' : s.name });
}
let folk = 0;
for (const t of TOWNS) {
  for (const row of t.npcs) {
    const [name, look, , , text, wander] = row;
    const script = (row as readonly unknown[])[6];
    add(`npc_${++folk}`, 'npc', { name, look, text, ...(wander ? { wander: true } : {}), ...(typeof script === 'string' ? { script } : {}) });
  }
}
// Rook sits by his boat, then is out on the reef; he is back on the quay once the hero has brought him home, or once the lake is clean (he got tired of waiting).
Object.assign(T.get('npc_13')!.props, { wander: false, cond: '!restored.d01|rook_home|restored.d02' });
add('npc_burner', 'npc', { name: 'Charcoal Burner', look: 'villager2', text: "Have you seen a dog around here? He's brown, with one ear up. He ran off the night that light came." });

for (const w of WAYSTONES) {
  add(w.id, 'waystone', { name: w.name });
  spawn(`at_${w.id}`);
}
add('poi_crossroads', 'poi', { name: 'Ancient Crossroads', icon: 'landmark' });
add('landmark_mill', 'poi', { name: 'The Windmill', icon: 'landmark', mark: 'mill' });
add('landmark_lighthouse', 'poi', { name: 'The Lighthouse', icon: 'landmark', mark: 'tower' });
/** Great things that stand on the map once their screen has been seen (or with the spyglass): [screen, x, y, name, sign on the map]. */
export const SIGHTS: readonly (readonly [string, number, number, string, string])[] = [
  ['E12', 1, 5, 'The Wreck', 'ship'], ['D1', 2, 4, 'The Ship in the Ice', 'ship'], ['E1', 8, 4, "The Whale's Ribs", 'bones'], ['M6', 4, 2, 'The Gully Skull', 'bones'],
  ['B4', 4, 4, 'The Nest Tree', 'tree'], ['F4', 5, 4, 'The Split Oak', 'tree'], ['O11', 5, 4, 'The Glass Tree', 'tree'], ['L4', 2, 4, 'The Two Faces', 'stone'], ['M5', 4, 7, 'The Sleeper', 'stone'],
  ['B10', 5, 4, 'The Sunk Church', 'tower'], ['K8', 5, 4, 'The Beacon', 'tower'], ['M12', 5, 4, 'The Dead Crane', 'tower'], ['O1', 4, 3, 'The Broken Stair', 'tower'], ['N12', 5, 4, 'The Lava Chair', 'stone'],
];
add('sign_hollow_bank', 'sign', { text: 'West, then south: the Mossy Hollow.' });
add('post_gate_2', 'sign', { text: 'Ancient Crossroads. North: Frostwick. East: Stillwater, Stonehaven. South: Willowbrook. West: Leafhollow.' });
add('post_gate_23', 'sign', { text: 'Sandstone Pass. North: Stonehaven. East: Sunwell.' });
add('post_gate_28', 'sign', { text: 'Ashen Crossing. East: Sunwell. South: Emberstead.' });

// ---- the opening and the breach
spawn('intro_fish', 'up');
spawn('intro_portal', 'right');
spawn('intro_oswin', 'right');
spawn('intro_vaelkor', 'up');
spawn('from_veil');
// (The stranger on the bridge, and where Continue starts after he has gone: src/game/opening.ts.)
add('old_man', 'npc', { name: 'Old man', look: 'oswin', script: 'opening_3', facing: 'right', cond: 'op.on,!op.caught' });
spawn('opening_road', 'right');
add('to_veil', 'transition', { targetMap: 'veil', targetSpawn: 'entrance', cond: 'is:finale', lockedText: "The light pushes me back out." });
add('poi_breach', 'poi', { name: 'The Breach', icon: 'landmark', cond: 'has_wand' });
// (One crack under it, where it stands. It is not there until the opening tears it open.)
add('breach_scar_1', 'patch', { cond: 'breach_open|has_wand', terrain: 0, tile: 'rift_crack' });
// The dog stays outside, and says why at the first door they come to.
add('door_scene_d01', 'trigger', { script: 'first_door', cond: 'is:wand,!dungeon:d01', once: 'seen.first_door' });
// After the quarrel he keeps the dog out of the next one himself, and at the last of the eight there is a word more. (Not
// for somebody who has only just come out of there, or continues on the step: `armed`.)
for (const d of DUNGEON_SITES) {
  const open = `tier:${d.tier},is:wand,!dungeon:${d.id}`;
  if (d.tier >= 3) add(`next_door_${d.id}`, 'trigger', { script: 'next_door', once: 'seen.next_door', armed: true, cond: `${open},seen.quarrel` });
  if (d.tier === 4) add(`last_door_${d.id}`, 'trigger', { script: 'last_door', once: 'seen.last_door', armed: true, cond: `${open},relics>=7` });
}
// With all eight: on the bank first, then down at the water. Whoever comes to the water another way finds the ball there, afterward.
add('ball_bank', 'trigger', { script: 'ball', once: 'seen.ball', cond: 'relics>=8' });
add('ball_shore', 'trigger', { script: 'ball', once: 'seen.ball', cond: 'relics>=8,seen.evening' });
add('evening_shore', 'trigger', { script: 'evening', once: 'seen.evening', cond: 'relics>=8' });

// ---- the vest
add('beacon_stillwater', 'torch', { flag: 'beacon_stillwater', look: 'beacon' });
// Out of sight in the murk from the first relic until the beacon shows him the way.
add('rook_boat', 'boat', { flag: 'rook_home', script: 'vest_home', away: 'restored.d01', cond: '!restored.d01|vest_scene,!restored.d02|vest_scene,rook_home' });
add('trig_vest', 'trigger', { script: 'vest_scene', once: 'vest_scene', cond: 'restored.d01,beacon_stillwater' });

// ---- gates. Brush: the wand. Everything else: one spell each.
const GATE: Record<string, readonly [string, string]> = { brush: ['brush', 'strike'], roots: ['roots', 'flame'], flame: ['roots', 'flame'], rubble: ['rubble', 'telekinesis'], tele: ['rubble', 'telekinesis'], fog: ['fog', 'gale'], gale: ['fog', 'gale'], barrier: ['barrier', 'lightning'] };
/** The ways that take two: one of him and one of his echo. (Their plates, bells and statues stand in the region files.) */
const ECHO: Record<string, readonly [string, Props]> = {
  gate_echo_n3: ['patch', { cond: 't.n3_w|t.n3_e', terrain: 0, tile: 'bridge' }],
  gate_echo_g7: ['door', { lock: 'cond', cond: 'gone.g7' }],
  gate_echo_o8: ['patch', { cond: 't.o8_a,t.o8_b', stays: true, terrain: 0, tile: 'handcart_down', offTile: 'handcart' }],
  gate_echo_p2: ['patch', { cond: 't.p2', terrain: 0, tile: 'bridge' }],
  gate_echo_p5: ['door', { lock: 'cond', cond: 't.p5_a' }],
  gate_echo_p5b: ['door', { lock: 'cond', cond: 't.p5_b' }],
};
const obstacle = (id: string, look: string): void => add(id, 'obstacle', { kind: GATE[look]![0], weak: GATE[look]![1] });
for (const [id, look] of Object.entries({ nook_03: 'roots', nook_05: 'rubble', nook_06: 'fog', nook_07: 'barrier', nook_17: 'roots', nook_21: 'rubble', nook_23: 'barrier', nook_25: 'fog', nook_35: 'barrier', nook_36: 'rubble' })) obstacle(id, look);
for (const s of Object.values(atlas.screens)) {
  for (const id of s.ents) {
    const look = /^gate_([a-z]+)_/.exec(id)?.[1];
    if (look === undefined) continue;
    if (GATE[look]) obstacle(id, look);
    else if (look === 'blink') add(id, 'mark');
    else if (look === 'echo') add(id, ...ECHO[id]!);
    else if (look === 'light') add(id, 'conduit', { flag: id });
    else throw new Error(`catalog: no idea what "${id}" is`);
  }
}
for (const id of ['patch_1', 'patch_2']) add(id, 'patch', { cond: 'is:revealed', terrain: 0, tile: 'bridge_v' });

// ---- treasure
for (let i = 1; i <= 14; i++) {
  const id = `frag_${String(i).padStart(2, '0')}`;
  add(id, 'pickup', { item: 'fragment', ...(id === 'frag_08' || id === 'frag_11' ? { hidden: true } : {}) });
}
const CROWNS: Record<number, number> = { 15: 0, 16: 30, 17: 0, 18: 0, 19: 0, 20: 0, 21: 80, 22: 70, 23: 0, 24: 120, 25: 0, 26: 0, 27: 0, 28: 150 };
// The chests at the places one remembers hold something that has a name and helps for good.
const TREASURES: Record<string, string> = {
  15: 'spyglass', 17: 'acorn_whistle', 18: 'cork_float', 19: 'seal_boots', 20: 'owl_feather', 23: 'miner_helmet', 25: 'weathervane', 26: 'oak_heart', 27: 'farm_quilt',
};
for (const [n, c] of Object.entries(CROWNS)) add(`chest_${n}`, 'chest', { item: TREASURES[n] ? `item:${TREASURES[n]}` : `crowns:${c}`, ...(n === '20' ? { hidden: true } : {}) });
for (const id of ['crack_l3', 'crate_h11', 'glass_o11', 'log_f6', 'raft_k9', 'wash_i5']) add(`pickup_${id}`, 'pickup', { item: 'crowns:20' });
for (const [id, k] of Object.entries(keepsakes.keepsakes)) add(id, 'keepsake', { kind: k.kind });
for (const [id, item] of Object.entries(atlas.digItems)) add(id, 'dig', { item });

// ---- fishing, fires
const WATER: Record<string, string> = { fishing_1: 'common', fishing_2: 'common', fishing_breach: 'common', fishing_3: 'lake', fishing_4: 'lake', fishing_5: 'lake', fishing_6: 'marsh', fishing_7: 'marsh', fishing_8: 'north', fishing_9: 'north', fishing_10: 'lava' };
for (const [id, table] of Object.entries(WATER)) add(id, 'fishing', { table });
for (let i = 1; i <= 9; i++) add(`rest_${i}`, 'rest');

// ---- places kept for later: toys and the great shadows are finished after the map (plain marks until then)
for (const s of Object.values(atlas.screens)) for (const id of s.ents) if (/^(toy|legend)_/.test(id)) spawn(id);

export const CATALOG: ReadonlyMap<string, Thing> = T;
