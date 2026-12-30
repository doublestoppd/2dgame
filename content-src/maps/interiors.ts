// Interiors of the eight settlements: 27 small rooms behind the doors the
// overworld provides. Map id = <prefix>_<place> (content-src/lib/places.ts);
// each has spawn "door" and an exit to overworld / out_<id>.
// Townsfolk (names, looks, scripts) come from content-src/towns/people/*.ts (through gen.ts).

import type { GameMap } from '../../src/core/mapFormat';
import { INTERIOR_IDS, SETTLEMENTS } from '../lib/places';
import { thing, type Thing } from '../lib/things';
import { paint, type Ent } from '../towns/ascii';
import { sameStone, stoneLater } from '../towns/people/more';
import { ROSTER } from '../towns/roster';
import { notThatNight } from '../world/people';

const FLOORS: Record<string, string> = { wood: 'wood_floor', leaf: 'house_floor2', stone: 'stone_floor', log: 'wood_floor', sand: 'house_floor', reed: 'dock_floor', ember: 'stone_floor' };
const WINDOWS: Record<string, string> = { stone: 'window_stone', ember: 'window_stone' };

interface Room {
  name: string;
  rows: string[];
  /** Roster keys for the characters '1', '2', '3'. */
  npcs: string[];
  /** Facing / wander overrides per roster key. */
  wander?: string[];
  /** Who is not always at home, and when he is. Where he is meanwhile: content-src/world (the same condition turned around). */
  when?: Record<string, string>;
  /** What stands or hangs there over what `rows` has, some of it only in one state of a quest: [column, row, thing]. */
  things?: (readonly [number, number, Thing])[];
  extra?: Record<string, Ent | Ent[]>;
  /** Dressing laid over `rows` (see DRESSING and decorate() in towns/ascii.ts): it re-skins furniture and hangs things on the back wall, and never changes where one can walk. */
  deco?: string[];
}

/** Characters of a room's `deco` grid. */
const DRESSING: Record<string, string> = {
  // furniture: only ever in place of another piece of furniture
  h: 'chair', s: 'stool', U: 'cupboard', w: 'wardrobe', P: 'plant_pot', l: 'loom', e: 'bellows', x: 'weapon_rack', u: 'washtub', f: 'forge_fire', a: 'cauldron',
  q: 'sack', g: 'market_crate_fruit', j: 'market_crate_fish', v: 'woodpile', t: 'trough', z: 'urn', '<': 'boat_l', '>': 'boat_r', H: 'pumpkin', R: 'crate_mine', O: 'ore_pile', i: 'pillar_base',
  T: 'table', B: 'barrel', c: 'crate', p: 'pot', K: 'bookshelf', C: 'counter', k: 'shelf', N: 'bench', y: 'hay_bale',
  // on the back wall (foreground layer)
  1: 'wall_painting', 2: 'hanging_herbs', 3: 'bar_shelf', 4: 'mounted_fish', 5: 'clock', 6: 'banner_town', 7: 'signboard_inn', 8: 'signboard_smith', 9: 'awning_red', 0: 'awning_blue',
  // flat on the floor
  o: 'rug_round', n: 'fishing_net', E: 'coat_hooks', L: 'floor_leaves', r: 'floor_rune', '*': 'candle_cluster', S: 'floor_scorch', ':': 'floor_rubble', m: 'mushroom_glow', d: 'doormat',
};

const REST: Ent = ['rest', {}, 'rest'];
type State = readonly [id: string, tile: string, cond: string, text?: string, script?: string];
const made = (list: readonly State[]): Thing[] => list.map(([id, tile, cond, text = '', script = '']) => thing(id, tile, text, { cond, ...(script ? { script } : {}) }));
/** One thing in its states, each with a picture and a condition of its own: in place of what stands there (legend) ... */
const states = (...list: State[]): Ent[] => made(list).map((t) => ({ thing: t }));
/** ... or over it: on a table, on the wall. */
const over = (x: number, y: number, ...list: State[]): (readonly [number, number, Thing])[] => made(list).map((t) => [x, y, t] as const);

/** The evening at the hole by the lake: some people are there, and not in their houses. */
const HOME = ['!seen.evening', 'veil.stabilised'];
const NOT_EVENING = HOME.join('|');
/** The night of the lanterns at Stillwater: whoever has the hero to thank for something is out there (guest() in content-src/world/regions/lake.ts). */
const unlessGuest = (quest: string): string => `!quest:${quest}=done|${notThatNight()}`;
/** How many of Marta's five waters have a pin in them: a condition for each number. */
const WATERS = ['common', 'lake', 'marsh', 'north', 'lava'];
const pins = (n: number): string => Array.from({ length: 32 }, (_, m) => WATERS.map((_w, i) => (m >> i) & 1)).filter((set) => set.reduce((a, b) => a + b, 0) === n)
  .map((set) => set.map((on, i) => `${on ? '' : '!'}pin.${WATERS[i]}`).join(',')).join('|');

const ROOMS: Record<string, Room> = {
  // ---------------------------------------------------------- Willowbrook
  wb_home: {
    name: 'Your House',
    rows: [
      '###W####W###',
      '#bZ..K.J.pF#',
      '#m.......,.#',
      '#...TT...,.#',
      '#...TT.....#',
      '#1.........#',
      '#Sd.......c#',
      '#S.l.rr...B#',
      '#####D######',
    ],
    deco: [
      '.1..E15..2..',
      '.........a..',
      '............',
      '............',
      '....hh......',
      '............',
      '.U........P.',
      '.w..........',
      '............',
    ],
    npcs: ['nell'],
    extra: {
      m: ['spawn', { facing: 'right' }, 'morning'],
      // (He may well try to go back to bed on the first morning. The dog has views on that.)
      b: ['critter', { kind: 'spot', script: 'opening_bed', cond: 'op.on,op.home,!has_wand' }, 'bed', 'bed'],
      Z: REST,
      J: ([
        ['journal_0', '!is:wand', "{dog}'s been here a year today. I got him a sausage."],
        ['journal_1', 'is:wand,!relics>=1', "There's an old man in my dog. His name's Oswin. He says {dog}'s asleep in there."],
        ['journal_2', 'relics>=1,!relics>=4', "Oswin folded the blanket again this morning. I told him he doesn't have to."],
        ['journal_3', 'relics>=4,!seen.quarrel,!relics>=8', "I need the stones to get {dog} back, but they're stolen. I don't know what to do yet."],
        ['journal_4', 'seen.quarrel,!relics>=8', "Didn't sleep much. Oswin could've left any time, and he never told me."],
        ['journal_5', 'relics>=8,!ending_seen', "I've got all eight stones now. We're going to take them back."],
        ['journal_6r', 'ending.release', 'He slept by the door again. He used to sleep on my feet.'],
        ['journal_6u', 'ending.union', 'I called him {dog} all day. He came every time. He asked me who that was.'],
      ] as const).map(([id, cond, text]): Ent => ['sign', { text: `Journal: ${text}`, cond }, id, 'table']),
      // The dog's bowl; a second one with tea in it, since Nell knows what he drinks. In the end there is one again.
      d: states(['bowl_one', 'tin_bowl', '!quest:q_wb_dog=done|wb_dog.hushed|ending.release'], ['bowls_two', 'bowls_tea', 'quest:q_wb_dog=done,!wb_dog.hushed,!ending.release']),
      l: states(['blanket_door', 'blanket_flat', 'ending.release']),
    },
    // Whoever sleeps in the dog folds the blanket every morning, and lays it on the end of the bed.
    things: over(1, 1, ['fold', 'blanket_folded', 'relics>=1,!ending_seen']),
    when: { nell: HOME.map((c) => `${c},!t.nell_out`).join('|') },
  },
  wb_elder: {
    name: "Elder Maren's House",
    rows: [
      '###W####W###',
      '#K.K..F..pS#',
      '#..........#',
      '#..,,,,....#',
      '#..,1,,..T.#',
      '#..,,,,..T.#',
      '#B........c#',
      '#B...rr....#',
      '#####D######',
    ],
    deco: [
      '..1..6....5.',
      '.........PU.',
      '......o.....',
      '............',
      '............',
      '.........h..',
      '.w........P.',
      '.z..........',
      '............',
    ],
    npcs: ['maren'],
    when: { maren: NOT_EVENING },
    things: over(9, 4, ['pie', 'pie_cut', 'quest:q_wb_pie=done,!relics>=1']),
  },
  wb_store: {
    name: "Hobb's General Store",
    rows: [
      '############',
      '#SSS.KK.BBc#',
      '#..........#',
      '#CCC1......#',
      '#.....2..T.#',
      '#........T.#',
      '#p........c#',
      '#p...rr....#',
      '#####D######',
    ],
    deco: [
      '.333.22..5..',
      '.....gU...q.',
      '............',
      '............',
      '............',
      '.........g..',
      '.q..........',
      '............',
      '............',
    ],
    npcs: ['hobb', 'dell'],
    wander: ['dell'],
  },
  wb_tackle: {
    name: "Marta's Tackle",
    rows: [
      '###W##W###',
      '#SS.BB.cc#',
      '#........#',
      '#CC1.....#',
      '#......T.#',
      '#.p......#',
      '#.p....B.#',
      '#...rr...#',
      '####D#####',
    ],
    deco: [
      '.4......4.',
      '.......jx.',
      '.....n....',
      '..........',
      '..........',
      '..j.......',
      '..B....t..',
      '.......n..',
      '..........',
    ],
    npcs: ['marta'],
    things: over(4, 0, ...[0, 1, 2, 3, 4, 5].map((n): State => [`water_map_${n}`, `pinmap${n}`, pins(n)])),
  },
  wb_boatshop: {
    name: "Corwin's Boatyard",
    rows: [
      '####W####W####',
      '#cc.......SS.#',
      '#....TTTT....#',
      '#.1..TTTT..2.#',
      '#............#',
      '#B..........M#',
      '#B...rr.....M#',
      '#....rr......#',
      '######D#######',
    ],
    deco: [
      '..1...4....5..',
      '.v........x...',
      '.....<>vq.....',
      '..............',
      '..............',
      '...n..........',
      '.q........n...',
      '..............',
      '..............',
    ],
    npcs: ['corwin', 'pip'],
    when: { corwin: unlessGuest('q_wb_boat') },
    wander: ['pip'],
  },
  wb_house1: {
    name: "Odette's Cottage",
    rows: [
      '###W####W###',
      '#b.b...F.pp#',
      '#..........#',
      '#...,,,....#',
      '#.1.,,,..2.#',
      '#...,,,....#',
      '#S...TT...c#',
      '#S...rr....#',
      '#####D######',
    ],
    deco: [
      '..1..5...22.',
      '.........a..',
      '.......o....',
      '............',
      '............',
      '............',
      '.l........P.',
      '.U..........',
      '............',
    ],
    npcs: ['odette', 'tam'],
    wander: ['tam'],
  },
  // ----------------------------------------------------------- Leafhollow
  lh_elder: {
    name: "Elder Thistlewane's Bower",
    rows: [
      '############',
      '#p.m.K..m.p#',
      '#..........#',
      '#...,,,,...#',
      '#...,1,,...#',
      '#...,,,,...#',
      '#m........m#',
      '#p...rr...p#',
      '#####D######',
    ],
    deco: [
      '..2.2.66.2..',
      '.P........P.',
      '.L.......L..',
      '............',
      '............',
      '............',
      '........L...',
      '.z.L......P.',
      '............',
    ],
    npcs: ['thistlewane'],
    when: { thistlewane: unlessGuest('q_lh_seed') },
  },
  lh_shop: {
    name: "Burrlin's Root Cellar",
    rows: [
      '##########',
      '#...pp.BB#',
      '#........#',
      '#.CC1....#',
      '#......m.#',
      '#.c......#',
      '#.c....p.#',
      '#...rr...#',
      '####D#####',
    ],
    deco: [
      '....22..2.',
      '....qg....',
      '..........',
      '..........',
      '......L...',
      '..g.......',
      '.......H..',
      '.L........',
      '..........',
    ],
    npcs: ['burrlin'],
    things: over(1, 0, ['jars', 'winterjars', '!quest:q_lh_burrow=done', 'Jars of food for the winter. Some of them are missing.'], ['jars_all', 'winterjars_full', 'quest:q_lh_burrow=done']),
  },
  lh_house1: {
    name: 'Mosswick Burrow',
    rows: [
      '############',
      '#b.b..p.mSS#',
      '#..........#',
      '#.1..,,,...#',
      '#....,,,.2.#',
      '#....,,,...#',
      '#p...TT...m#',
      '#....rr....#',
      '#####D######',
    ],
    deco: [
      '..1..2.2....',
      '......P..U..',
      '.o..........',
      '............',
      '............',
      '............',
      '.P......L...',
      '.........L..',
      '............',
    ],
    npcs: ['fernie', 'mosswick'],
    wander: ['fernie'],
  },
  // ----------------------------------------------------------- Stillwater
  sw_inn: {
    name: 'The Still Lantern Inn',
    rows: [
      '###W######W###',
      '#b.b.b..F.QV.#',
      '#.......Z....#',
      '#............#',
      '#CCC1...TT.2.#',
      '#.......TT...#',
      '#............#',
      '#p..........c#',
      '#....rr......#',
      '#####D########',
    ],
    deco: [
      '.1...7.4...33.',
      '..............',
      '..............',
      '..............',
      '..............',
      '........ss....',
      '..............',
      '.P............',
      '..............',
      '..............',
    ],
    npcs: ['brisa', 'tobin'],
    extra: {
      Z: REST,
      Q: states(['barrel_1', 'loosebarrel', '!quest:q_sw_letter=done', 'The hoops are loose. You could pull the top one off.'], ['barrel_1_new', 'hoopbarrel', 'quest:q_sw_letter=done']),
      V: states(['barrel_2', 'loosebarrel', '!quest:q_sw_letter=done'], ['barrel_2_new', 'hoopbarrel', 'quest:q_sw_letter=done']),
    },
  },
  sw_shop: {
    name: "Quill's Lakeside Trade",
    rows: [
      '###W##W###',
      '#SS.cc.BB#',
      '#........#',
      '#....1CC.#',
      '#.T......#',
      '#.T....p.#',
      '#......p.#',
      '#...rr...#',
      '####D#####',
    ],
    deco: [
      '.33.4...1.',
      '....jg....',
      '..........',
      '..........',
      '..........',
      '..j.n..q..',
      '..........',
      '..........',
      '..........',
    ],
    npcs: ['quill'],
  },
  sw_house1: {
    name: "Old Garrow's House",
    rows: [
      '###W####W###',
      '#b...F.Q.SS#',
      '#..........#',
      '#.1.......V#',
      '#....TT..2.#',
      '#....XT...O#',
      '#B........p#',
      '#B...rr....#',
      '#####D######',
    ],
    deco: [
      '.1....4...5.',
      '.........Uw.',
      '.....o......',
      '............',
      '............',
      '......h.....',
      '.u........P.',
      '............',
      '............',
    ],
    npcs: ['garrow', 'lisbet'],
    when: { garrow: '!quest:q_sw_catch=done', lisbet: unlessGuest('q_sw_festival') },
    extra: {
      // His own chair goes with him, down to the dock.
      X: states(['chair', 'garrowchair', '!quest:q_sw_catch=done']),
      // The lanterns pile up, until they are out on the water.
      O: states(['lanterns_1', 'namelantern', 'quest:q_sw_festival=invite|quest:q_sw_festival=done,!ending_seen']),
      V: states(['lanterns_2', 'namelantern', 'quest:q_sw_festival=done,!ending_seen']),
      Q: states(['lanterns_3', 'namelantern', 'quest:q_sw_festival=done,relics>=6,!ending_seen']),
    },
  },
  // ----------------------------------------------------------- Stonehaven
  sh_forge: {
    name: "Dorrum's Forge",
    rows: [
      '############',
      '#F.A..M..BB#',
      '#..........#',
      '#.1........#',
      '#.....A..c.#',
      '#........c.#',
      '#B.........#',
      '#B...rr....#',
      '#####D######',
    ],
    deco: [
      '....8.......',
      '.f.e.....tx.',
      '...S........',
      '............',
      '.......S.O..',
      '.........R..',
      '.v..........',
      '............',
      '............',
    ],
    npcs: ['dorrum'],
    things: [
      ...over(5, 0, ['left_hammer', 'lefthammer', 'seen.arn_tongs|quest:q_sh_ore=done,ending_seen', "It hardly weighs anything. The handle's wrapped for a left hand."]),
      ...over(8, 0, ['soup_jar_1', 'soupjars1', 'quest:q_sh_stove=done,!relics>=7'], ['soup_jar_2', 'soupjars2', 'quest:q_sh_stove=done,relics>=7']),
    ],
  },
  sh_shop: {
    name: "Kessa's Stoneworks",
    rows: [
      '##########',
      '#SS.BB.cc#',
      '#........#',
      '#.1CC....#',
      '#......A.#',
      '#.p......#',
      '#.p....c.#',
      '#...rr...#',
      '####D#####',
    ],
    deco: [
      '.33.....1.',
      '....RO.z..',
      '..........',
      '..........',
      '..........',
      '..z...:...',
      '..i....R..',
      '..........',
      '..........',
    ],
    npcs: ['kessa'],
  },
  sh_hall: {
    name: 'Stonehaven Hall',
    rows: [
      '################',
      '#i..K..KK..K..i#',
      '#..............#',
      '#..,,,,,,,,,,..#',
      '#i.,..1...2.,.i#',
      '#..,,,,,,,,,,..#',
      '#..............#',
      '#i..TT....TT..i#',
      '#......rr......#',
      '#######D########',
    ],
    deco: [
      '..6..1.5.....6..',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    npcs: ['brakka', 'olm'],
    when: { brakka: 'seen.slate_tag' },
    things: over(10, 0, ['bill', 'billsheet', '!q.sw_letter.mine', 'You still owe me for 31 barrels. Brisa, at the inn in Stillwater'], ['bill_paid', 'billsheet_paid', 'q.sw_letter.mine']),
  },
  // ------------------------------------------------------------ Frostwick
  fw_inn: {
    name: 'The Forty Stones Inn',
    rows: [
      '###W######W###',
      '#b.b.b.....BB#',
      '#.......Z....#',
      '#............#',
      '#.1CC...TT...#',
      '#.......TT.2.#',
      '#............#',
      '#c..........p#',
      '#....rr......#',
      '#####D########',
    ],
    deco: [
      '.1...1.....33.',
      '..............',
      '..............',
      '..............',
      '..............',
      '........ss....',
      '..............',
      '.v..........P.',
      '..............',
      '..............',
    ],
    npcs: ['hilde', 'brannoch'],
    // (While the tower stands open he sits up there, in front of it.)
    when: { brannoch: '!tier:2|dungeon:d04', hilde: unlessGuest('q_sh_stove') },
    extra: { Z: REST },
    things: [
      ...over(8, 0, ['stove', 'stove_cracked', '!quest:q_sh_stove=soup,!quest:q_sh_stove=done'], ['stove_new', 'stove_mended', 'quest:q_sh_stove=soup|quest:q_sh_stove=done']),
      // Half the town sleeps here, because it has the thickest walls.
      ...over(2, 6, ['straw_1', 'strawbed_a', '!restored.d04']), ...over(10, 7, ['straw_2', 'strawbed_b', '!restored.d04']), ...over(10, 3, ['straw_3', 'strawbed_a', '!restored.d04']),
    ],
  },
  fw_shop: {
    name: "Yorick's Winter Stores",
    rows: [
      '###W##W###',
      '#SS.BB.F.#',
      '#........#',
      '#CC1.....#',
      '#......c.#',
      '#.p....c.#',
      '#.p......#',
      '#...rr...#',
      '####D#####',
    ],
    deco: [
      '.33.22....',
      '.....q....',
      '.......o..',
      '..........',
      '.......v..',
      '..q.......',
      '..g.......',
      '..........',
      '..........',
    ],
    npcs: ['yorick'],
  },
  fw_house1: {
    name: "Sunniva's Cabin",
    rows: [
      '###W####W###',
      '#b.b..F..KS#',
      '#..........#',
      '#...,,,..1.#',
      '#.2.,,,....#',
      '#...,,,....#',
      '#p...TT...B#',
      '#....rr....#',
      '#####D######',
    ],
    deco: [
      '.2...1....5.',
      '..........w.',
      '......o.....',
      '............',
      '............',
      '............',
      '.v........l.',
      '............',
      '............',
    ],
    npcs: ['sunniva', 'mika'],
    wander: ['mika'],
    when: { sunniva: '!quest:q_fw_ice=done' },
  },
  // -------------------------------------------------------------- Sunwell
  su_market: {
    name: 'Sunwell Market Hall',
    rows: [
      '##############',
      '#pp.SS..cc.BB#',
      '#............#',
      '#.CCC1.......#',
      '#.........2..#',
      '#.T..........#',
      '#.T.......pp.#',
      '#....rr......#',
      '#####D########',
    ],
    deco: [
      '..6.99..00.6..',
      '.z......gj.q..',
      '..............',
      '..............',
      '..............',
      '..g...........',
      '..q.......zP..',
      '..............',
      '..............',
    ],
    npcs: ['zafira', 'idris'],
    wander: ['idris'],
  },
  su_sage: {
    name: "Sage Halvenne's Study",
    rows: [
      '############',
      '#KKK.K..KKp#',
      '#..........#',
      '#..,,,,,...#',
      '#..,1,,,.T.#',
      '#..,,,,,.T.#',
      '#p........K#',
      '#....rr....#',
      '#####D######',
    ],
    deco: [
      '....5.11....',
      '..........P.',
      '........r...',
      '............',
      '............',
      '.........h..',
      '.z..........',
      '............',
      '............',
    ],
    npcs: ['halvenne'],
    // What she took off the handle of the wand while he slept.
    things: over(6, 1, ['handle_rubs', 'rubbing_string', 'ending_seen']),
    when: { halvenne: '!tier:3|dungeon:d05' },
  },
  su_house1: {
    name: 'Well Keeper House',
    rows: [
      '###W####W###',
      '#b.p..p..bS#',
      '#..........#',
      '#.1........#',
      '#....TT..2.#',
      '#..........#',
      '#p........p#',
      '#....rr....#',
      '#####D######',
    ],
    deco: [
      '.2...1....5.',
      '...z..u...U.',
      '.o..........',
      '............',
      '............',
      '............',
      '.P........z.',
      '............',
      '............',
    ],
    npcs: ['nadim', 'sefa'],
    when: { nadim: unlessGuest('q_su_well') },
  },
  // ------------------------------------------------------------- Reedbank
  rb_elder: {
    name: "Elder Wenna's Stilt House",
    rows: [
      '############',
      '#p.K..F..Bp#',
      '#..........#',
      '#...,,,,...#',
      '#...,1,,...#',
      '#Q..,,,,...#',
      '#.V.......c#',
      '#....rr....#',
      '#####D######',
    ],
    deco: [
      '..2.6...4...',
      '.P........z.',
      '......o.....',
      '............',
      '............',
      '............',
      '..........l.',
      '........n...',
      '............',
    ],
    npcs: ['wenna'],
    extra: {
      // (He himself never stands there: it is for his face, beside what he says from the bed. Nobody comes here without the wand.)
      Q: [['npc', { name: 'Fen', look: 'reedbank_fen', script: 'fen_in_bed', facing: 'down', wander: false, cond: '!is:wand' }, 'fen'], ...states(['fen_ill', 'sickbed_ill', '!quest:q_rb_remedy=done', '', 'fen_in_bed'], ['fen_up', 'sickbed_up', sameStone('fen'), '', 'fen_in_bed'], ['fen_out', 'sickbed_made', stoneLater('fen')])],
      V: states(['frogs', 'frogjar', `!quest:q_rb_remedy=done|${sameStone('fen')}`], ['frogs_out', 'frogjar_empty', stoneLater('fen')]),
    },
  },
  rb_shop: {
    name: "Sedge's Stilt Store",
    rows: [
      '##########',
      '#SS.pp.BB#',
      '#........#',
      '#....1CC.#',
      '#.c......#',
      '#.c....B.#',
      '#........#',
      '#...rr...#',
      '####D#####',
    ],
    deco: [
      '.33..4..2.',
      '....jq....',
      '..........',
      '..........',
      '..j.......',
      '.....n.t..',
      '..........',
      '..........',
      '..........',
    ],
    npcs: ['sedge'],
  },
  rb_house1: {
    name: "Grave Keeper's House",
    rows: [
      '############',
      '#b.b..K..pp#',
      '#..........#',
      '#.1......2.#',
      '#....TT....#',
      '#..........#',
      '#n........c#',
      '#....rr....#',
      '#####D######',
    ],
    deco: [
      '..2..1......',
      '.........zz.',
      '.o..........',
      '............',
      '............',
      '............',
      '..*.......w.',
      '............',
      '............',
    ],
    npcs: ['odalie', 'rush'],
    wander: ['rush'],
    things: over(7, 0, ['shadow_two', 'twoshadows_a', 'quest:q_rb_shadows,!restored.d06,!ending_seen'], ['shadow_run', 'twoshadows_b', 'quest:q_rb_shadows,restored.d06,!ending_seen'], ['shadow_one', 'twoshadows_c', 'quest:q_rb_shadows,ending_seen']),
  },
  // ----------------------------------------------------------- Emberstead
  em_forge: {
    name: 'The Great Forge',
    rows: [
      '##############',
      '#F.A..MM..A.F#',
      '#............#',
      '#.1.......2..#',
      '#....A.......#',
      '#.........cc.#',
      '#B...........#',
      '#B...rr......#',
      '#####D########',
    ],
    deco: [
      '..6.8.........',
      '.f.e......x.f.',
      '...S.......S..',
      '..............',
      '..............',
      '......S...RO..',
      '.t............',
      '..............',
      '..............',
    ],
    npcs: ['valka', 'bruno'],
    when: { valka: NOT_EVENING },
    things: over(8, 0, ['small_coat', 'smallcoat', '!quest:q_em_quench=done', '', 'quest_em_quench_hook'], ['both_coats', 'bothcoats', 'quest:q_em_quench=done']),
  },
  em_shop: {
    name: "Cinda's Cinder Goods",
    rows: [
      '##########',
      '#SS.BB.cc#',
      '#........#',
      '#CC1.....#',
      '#......A.#',
      '#.p......#',
      '#.p....B.#',
      '#...rr...#',
      '####D#####',
    ],
    deco: [
      '.33..1....',
      '.....q.RO.',
      '..........',
      '..........',
      '..........',
      '..z...S...',
      '.......a..',
      '..........',
      '..........',
    ],
    npcs: ['cinda'],
  },
  em_house1: {
    name: "Old Tavin's House",
    rows: [
      '###W####W###',
      '#b.b..F..SS#',
      '#..........#',
      '#.1........#',
      '#....TT..2.#',
      '#....TT....#',
      '#p........B#',
      '#p...rr....#',
      '#####D######',
    ],
    deco: [
      '.5...1....2.',
      '.........Uw.',
      '......o.....',
      '............',
      '............',
      '.....hh.....',
      '.P........u.',
      '............',
      '............',
    ],
    npcs: ['tavin', 'mira'],
    // (Then they are out at the hot pool, he with a rod and she with a bucket.)
    when: { tavin: '!quest:q_em_eel=done', mira: '!quest:q_em_eel=done' },
  },
};

export default function interiors(): GameMap[] {
  return INTERIOR_IDS.map((id) => {
    const room = ROOMS[id];
    const town = SETTLEMENTS.find((s) => id.startsWith(`${s.prefix}_`))!;
    if (!room) throw new Error(`No interior authored for ${id}`);
    const legend: Record<string, Ent | Ent[]> = { ...room.extra };
    room.npcs.forEach((key, i) => {
      const who = ROSTER[id]?.[key];
      if (!who) throw new Error(`[${id}] ${key} is not in the roster (run content-src/towns/gen.ts)`);
      legend[String(i + 1)] = ['npc', { name: who.name, look: who.look, script: who.script, facing: 'down', wander: room.wander?.includes(key) === true, ...(room.when?.[key] ? { cond: room.when[key]! } : {}) }, key];
    });
    return paint({
      id, name: room.name, floor: FLOORS[town.style] ?? 'house_floor', floor2: 'carpet', wall: 'house_wall', music: 'town', exitTile: 'door_tile',
      window: WINDOWS[town.style] ?? 'window_wood', rows: room.rows, legend, things: room.things, deco: room.deco, decoLegend: DRESSING,
    });
  });
}
