// Entity type registry shared by the validator, the runtime and the editor's
// property panel. Everything placeable on a map is described here.
//
// Conditions ("cond" fields) use the small language in src/game/cond.ts:
//   "flag:x"  "!flag:x"  "relics>=2"  "tiers>=1"  "spell:flame"
//   "dungeon:d01" (complete)  "boss:d01"  "quest:id=stage"
//   "is:revealed"  joined with "," for AND, "|" for OR.
// Item specs ("item" fields):  key | bosskey | map | compass | crowns:50 |
//   fragment | ring:<id> | spell:<id> | item:<id> | heal:N

import { GRAZER_KINDS } from './grazers';
import { PERCHER_KINDS } from './perchers';

export type PropKind = 'string' | 'text' | 'facing' | 'mapRef' | 'spawnRef' | 'number' | 'bool' | 'cond' | 'item' | 'enum';

export interface PropField {
  key: string;
  label: string;
  kind: PropKind;
  default: string | number | boolean;
  required?: boolean;
  options?: readonly string[];
  help?: string;
}

export interface EntityTypeDef {
  type: string;
  label: string;
  sized: boolean;
  color: string;
  group: string;
  fields: readonly PropField[];
}

const f = (key: string, label: string, kind: PropKind, def: string | number | boolean = '', extra: Partial<PropField> = {}): PropField => ({ key, label, kind, default: def, ...extra });
const cond = f('cond', 'Exists when', 'cond', '', { help: 'Leave empty for always.' });
const hidden = f('hidden', 'Needs Revelation', 'bool', false);
const stays = f('stays', 'Stays open once open', 'bool', false);

export const ENTITY_TYPES: readonly EntityTypeDef[] = [
  { type: 'spawn', label: 'Player spawn', sized: false, color: '#4fd1ff', group: 'core', fields: [f('facing', 'Facing', 'facing', 'down')] },
  {
    type: 'transition', label: 'Map transition', sized: true, color: '#ffb347', group: 'core',
    fields: [f('targetMap', 'Target map', 'mapRef', '', { required: true }), f('targetSpawn', 'Target spawn', 'spawnRef', '', { required: true }), f('cond', 'Usable when', 'cond'), f('lockedText', 'Text when locked', 'text')],
  },
  { type: 'room', label: 'Room (camera + dungeon map)', sized: true, color: '#8888aa', group: 'core', fields: [f('name', 'Name', 'string'), f('dark', 'Dark', 'bool', false)] },
  { type: 'sign', label: 'Sign / inscription', sized: true, color: '#f5e663', group: 'story', fields: [f('text', 'Text', 'text', 'Placeholder text.'), f('bare', 'No signpost (a thing with its own picture)', 'bool', false), f('flat', 'He can walk over it', 'bool', false), cond, hidden] },
  {
    type: 'npc', label: 'Character', sized: false, color: '#7bd389', group: 'story',
    fields: [f('name', 'Name', 'string'), f('look', 'Look id', 'string', 'villager'), f('script', 'Script id', 'string'), f('text', 'Simple text', 'text'), f('facing', 'Facing', 'facing', 'down'), f('wander', 'Wanders', 'bool', false), f('counts', 'Counts sheep', 'bool', false), f('pose', 'Sits, or holds something', 'string', '', { help: 'A pose of his look (sit, lantern, crate ...: src/platform/art/carried.ts). In a script ["pose", id, "stand"] puts him on his feet.' }), cond],
  },
  {
    type: 'critter', label: 'Small creature / toy', sized: true, color: '#b5e48c', group: 'story',
    fields: [f('kind', 'Kind', 'enum', 'bird', { options: ['sheep', 'goose', 'thorn', 'frog', 'bird', 'crab', 'butterfly', 'hare', 'berries', 'skip', 'spot', ...GRAZER_KINDS, ...PERCHER_KINDS] }), f('script', 'Script when touched', 'string'), cond],
  },
  { type: 'trigger', label: 'Script trigger zone', sized: true, color: '#c77dff', group: 'story', fields: [f('script', 'Script id', 'string', '', { required: true }), cond, f('once', 'Once (flag)', 'string'), f('armed', 'Only when he walks onto it', 'bool', false, { help: 'Not for somebody who is put down inside it (Continue, the way out of a dungeon): he has to have stood outside it on this screen, or come over from the next one.' })] },
  {
    type: 'chest', label: 'Chest', sized: false, color: '#ffd166', group: 'items',
    fields: [f('item', 'Contents', 'item', 'crowns:10', { required: true }), cond, hidden, f('big', 'Big chest', 'bool', false)],
  },
  { type: 'pickup', label: 'Loose item', sized: false, color: '#ffd166', group: 'items', fields: [f('item', 'Item', 'item', 'fragment', { required: true }), cond, hidden] },
  { type: 'keepsake', label: 'Keepsake (id keep_01 ... names it)', sized: false, color: '#f1a6b4', group: 'items', fields: [f('kind', 'Kind', 'string', 'spoon', { required: true }), cond, hidden] },
  { type: 'dig', label: 'Buried thing (the dog digs)', sized: false, color: '#8f6a42', group: 'items', fields: [f('item', 'Buried', 'string', 'crowns:10', { required: true, help: 'An item spec, or: crab, heart, fine bait x2, keepsake:keep_07' }), cond] },
  {
    type: 'relic', label: 'Aetherstone in its seal', sized: false, color: '#ff66cc', group: 'items',
    fields: [f('dungeon', 'Dungeon id', 'string', '', { required: true }), f('wall', 'Wall it hangs at', 'enum', 'n', { options: ['n', 'e', 'w', 's'] })],
  },
  {
    type: 'tablet', label: 'Ancient tablet that gives a spell (3 x 2)', sized: true, color: '#9ad0c0', group: 'items',
    fields: [
      f('spell', 'Spell', 'enum', 'flame', { options: ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'] }),
      f('flag', 'Flag that charges it (its miniboss is down)', 'string', '', { required: true }), f('boss', 'The miniboss (entity id): the light comes out of it', 'string'),
    ],
  },
  { type: 'wayring', label: 'Ring that leads out (2 x 2)', sized: true, color: '#8ff0d0', group: 'items', fields: [f('dungeon', 'Dungeon id', 'string', '', { required: true })] },
  {
    type: 'door', label: 'Door', sized: false, color: '#b08968', group: 'puzzle',
    fields: [f('lock', 'Lock', 'enum', 'key', { options: ['key', 'boss', 'shutter', 'cond'] }), f('cond', 'Open when (cond lock)', 'cond'), f('text', "Text when locked (empty = It won't open.)", 'text'), f('look', 'Looks like (cond lock)', 'enum', '', { options: ['', 'bar'], help: 'Empty: it carries the likeness of what opens it. Bar: an iron bar that a chain pulls up into the wall.' }), stays],
  },
  { type: 'switch', label: 'Crystal switch (hit to toggle)', sized: false, color: '#5ad1e6', group: 'puzzle', fields: [f('flag', 'Flag', 'string', 't.switch', { required: true }), f('once', 'Stays on', 'bool', false), cond, hidden] },
  { type: 'plate', label: 'Pressure plate', sized: false, color: '#5ad1e6', group: 'puzzle', fields: [f('flag', 'Flag', 'string', 't.plate', { required: true }), f('latch', 'Stays down', 'bool', false), f('blockOnly', 'Blocks only (hero too light)', 'bool', false), cond, hidden] },
  { type: 'block', label: 'Pushable block', sized: false, color: '#9c9c9c', group: 'puzzle', fields: [f('heavy', 'Telekinesis only', 'bool', false), cond] },
  { type: 'torch', label: 'Torch (Flame)', sized: false, color: '#ff8c42', group: 'puzzle', fields: [f('flag', 'Group flag when all lit', 'string', 't.torches'), f('lit', 'Starts lit', 'bool', false), f('timer', 'Burn seconds (0 = forever)', 'number', 0), f('look', 'Looks like', 'enum', '', { options: ['', 'beacon'] })] },
  {
    type: 'obstacle', label: 'Spell obstacle', sized: true, color: '#6a994e', group: 'puzzle',
    fields: [f('kind', 'Kind', 'enum', 'roots', { options: ['roots', 'ice', 'fog', 'rubble', 'web', 'barrier', 'brush'] }), f('weak', 'Removed by spell', 'enum', 'flame', { options: ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'strike'], help: 'Brush is always cut by a wand strike.' }), f('look', 'Brush looks like', 'enum', '', { options: ['', 'sheaf', 'drift', 'hollow', 'weeds'] }), f('text', 'What the hero notices (brush)', 'text'), f('respawn', 'Returns on re-entry', 'bool', false), cond],
  },
  { type: 'turbine', label: 'Turbine (Gale)', sized: false, color: '#a8dadc', group: 'puzzle', fields: [f('flag', 'Flag', 'string', 't.turbine', { required: true }), f('timer', 'Seconds (0 = forever)', 'number', 0)] },
  { type: 'conduit', label: 'Conduit (Lightning)', sized: false, color: '#ffe066', group: 'puzzle', fields: [f('flag', 'Flag', 'string', 't.power', { required: true }), f('timer', 'Seconds (0 = forever)', 'number', 0), f('run', 'Painted cable the spark runs along (steps from here, "dx,dy dx,dy")', 'string')] },
  { type: 'mechanism', label: 'Mechanism (Frost stops it)', sized: true, color: '#90e0ef', group: 'puzzle', fields: [f('kind', 'Kind', 'enum', 'jet', { options: ['jet', 'blade', 'crusher', 'saw'], help: 'A saw is one blade that runs up and down the width.' }), f('flag', 'Flag while frozen', 'string'), f('damage', 'Damage', 'number', 2)] },
  {
    type: 'patch', label: 'Conditional terrain (bridge, drained water...)', sized: true, color: '#52b788', group: 'puzzle',
    fields: [f('cond', 'Active when', 'cond', '', { required: true }), f('terrain', 'Terrain when active', 'number', 0), f('tile', 'Tile when active', 'string', 'bridge'), f('offTile', 'Tile when inactive', 'string'), f('falls', 'Comes down with a crash', 'bool', false), f('hinge', 'Hinged on the', 'enum', 'right', { options: ['right', 'left'] }), stays],
  },
  {
    type: 'boat', label: 'Boat that follows the swimming hero', sized: false, color: '#b58a5a', group: 'story',
    fields: [f('home', 'Mooring (tile "x,y")', 'string', '', { required: true }), f('flag', 'Flag when home', 'string', '', { required: true }), f('script', 'Script when home', 'string'), f('away', 'Tied up at home until (condition)', 'string'), cond],
  },
  {
    type: 'bell', label: 'Bell (all of a set in one strike, or one by itself)', sized: false, color: '#ffe9b0', group: 'puzzle',
    fields: [
      f('set', 'Set (the flag they set together)', 'string', '', { help: 'Only for bells that have to be rung together. A bell by itself uses the flag below, and can be rung by hand.' }),
      f('flag', 'Flag when rung (a bell by itself)', 'string'),
      f('answer', 'Answered by', 'enum', '', { options: ['', 'bell_far'] }), f('after', 'Seconds until the answer', 'number', 3), f('strokes', 'Strokes of the answer', 'number', 1),
      f('answerIf', 'Is answered when', 'cond', '', { help: 'Leave empty for always.' }), f('heard', 'Flag when the answer has been heard', 'string'),
      f('when', 'Flags are set only when', 'cond', '', { help: 'It rings and is answered all the same.' }),
      f('cover', 'Under a hood unless', 'cond', '', { help: 'Leave empty for no hood.' }), f('look', 'Looks like', 'enum', '', { options: ['', 'hand', 'post', 'wall'] }), cond, hidden,
    ],
  },
  { type: 'stoneguard', label: 'Stone guard on a rail (width x height is the rail)', sized: true, color: '#8f9bb3', group: 'puzzle', fields: [cond] },
  { type: 'raft', label: 'Wind raft (Gale)', sized: false, color: '#a8dadc', group: 'puzzle', fields: [cond] },
  {
    type: 'enemy', label: 'Enemy', sized: false, color: '#ff6b6b', group: 'combat',
    fields: [f('kind', 'Enemy id', 'string', 'meadow_slime', { required: true }), cond, f('flag', 'Flag when defeated (permanent)', 'string'), f('dimensional', 'Leaves after restoration of', 'string')],
  },
  { type: 'boss', label: 'Boss / miniboss', sized: false, color: '#ff0054', group: 'combat', fields: [f('boss', 'Boss id', 'string', '', { required: true }), f('dungeon', 'Dungeon id (main boss only)', 'string'), f('flag', 'Flag when defeated', 'string', '', { required: true }), f('drop', 'Reward', 'item')] },
  {
    type: 'mark', label: 'Mark on the floor (only to look at)', sized: false, color: '#4fe0f0', group: 'puzzle',
    fields: [f('sprite', 'Look', 'enum', 'blink:mark', { options: ['blink:mark', 'hidden:steps', 'hidden:steps:right', 'hidden:steps:left', 'mark:ash'] }), f('tile', 'Or the picture of a tile', 'string'), f('over', 'In front of whoever walks there', 'bool', false), f('far', 'Lights up second', 'bool', false), cond],
  },
  {
    type: 'bound', label: 'Chains round a chest (one breaks with every flag it waits for)', sized: false, color: '#a8a6b4', group: 'puzzle',
    fields: [f('for', 'Chest (entity id)', 'string', '', { required: true })],
  },
  {
    type: 'lesson', label: 'New spell: where the hero tries it', sized: false, color: '#fffbd0', group: 'puzzle',
    fields: [f('spell', 'Spell', 'enum', 'gale', { options: ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'] }), f('facing', 'Facing', 'facing', 'down')],
  },
  { type: 'waystone', label: 'Waystone', sized: false, color: '#b5e48c', group: 'world', fields: [f('name', 'Name', 'string', 'Waystone', { required: true })] },
  { type: 'poi', label: 'Map marker', sized: false, color: '#ffffff', group: 'world', fields: [f('name', 'Name', 'string', ''), f('icon', 'Icon', 'enum', 'town', { options: ['town', 'dungeon', 'cave', 'landmark'] }), f('mark', 'Sign on the map', 'enum', '', { options: ['', 'ship', 'bones', 'tree', 'stone', 'tower', 'mill'] }), f('dungeon', 'Dungeon id', 'string')] },
  { type: 'fishing', label: 'Fishing spot', sized: false, color: '#48cae4', group: 'world', fields: [f('table', 'Fish table id', 'string', 'common')] },
  { type: 'rest', label: 'Rest point (heal + checkpoint)', sized: false, color: '#f4a261', group: 'world', fields: [] },
];

export const ENTITY_TYPE_BY_ID: ReadonlyMap<string, EntityTypeDef> = new Map(ENTITY_TYPES.map((t) => [t.type, t]));
