// Interiors of the eight settlements: 27 small rooms behind the doors the
// overworld provides. Map id = <prefix>_<place> (content-src/lib/places.ts);
// each has spawn "door" and an exit to overworld / out_<id>.
// Townsfolk (names, looks, scripts) come from content-src/towns/gen.ts.

import type { GameMap } from '../../src/core/mapFormat';
import { INTERIOR_IDS, SETTLEMENTS } from '../lib/places';
import { paint, type Ent } from '../towns/ascii';
import { ROSTER } from '../towns/roster';

const FLOORS: Record<string, string> = { wood: 'wood_floor', leaf: 'house_floor2', stone: 'stone_floor', log: 'wood_floor', sand: 'house_floor', reed: 'dock_floor', ember: 'stone_floor' };
const WINDOWS: Record<string, string> = { stone: 'window_stone', ember: 'window_stone' };

interface Room {
  name: string;
  rows: string[];
  /** Roster keys for the characters '1', '2', '3'. */
  npcs: string[];
  /** Facing / wander overrides per roster key. */
  wander?: string[];
  extra?: Record<string, Ent | Ent[]>;
}

const REST: Ent = ['rest', {}, 'rest'];

const ROOMS: Record<string, Room> = {
  // ---------------------------------------------------------- Willowbrook
  wb_home: {
    name: 'Your House',
    rows: [
      '###W####W###',
      '#bZ..K.J.pF#',
      '#........,.#',
      '#...TT...,.#',
      '#...TT.....#',
      '#1.........#',
      '#S........c#',
      '#S...rr...B#',
      '#####D######',
    ],
    npcs: ['nell'],
    extra: {
      Z: REST,
      J: [
        ['sign', { text: 'YOUR JOURNAL. Tides, catches, and what the weather did. The last page: took the dog to the quiet spot east of the village. Fish were biting.', cond: '!is:wand' }, 'journal_0', 'table'],
        ['sign', { text: 'YOUR JOURNAL. New page, shaky hand: a wizard died at the fishing spot. He is in the dog now. I have his wand. Two lights burn, west woods and east lake.', cond: 'is:wand,!tiers>=1' }, 'journal_1', 'table'],
        ['sign', { text: 'YOUR JOURNAL. The gateways were built by the old Aetherians. Each one closed makes the wand stronger. The dog chased his tail today. Oswin was not pleased.', cond: 'tiers>=1,!tiers>=3' }, 'journal_2', 'table'],
        ['sign', { text: 'YOUR JOURNAL. The old builders broke another world and locked the door. Vaelkor came from behind it. Oswin forgets things now. The dog remembers them for him.', cond: 'tiers>=3,!is:finale' }, 'journal_3', 'table'],
        ['sign', { text: 'YOUR JOURNAL. All eight gateways are shut. One breach left, at the fishing spot where it began. Whatever happens, feed the dog first.', cond: 'is:finale' }, 'journal_4', 'table'],
      ],
    },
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
    npcs: ['maren'],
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
    npcs: ['marta'],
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
    npcs: ['corwin', 'pip'],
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
    npcs: ['thistlewane'],
  },
  lh_shop: {
    name: "Burrlin's Root Cellar",
    rows: [
      '##########',
      '#SS.pp.BB#',
      '#........#',
      '#.CC1....#',
      '#......m.#',
      '#.c......#',
      '#.c....p.#',
      '#...rr...#',
      '####D#####',
    ],
    npcs: ['burrlin'],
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
    npcs: ['fernie', 'mosswick'],
    wander: ['fernie'],
  },
  // ----------------------------------------------------------- Stillwater
  sw_inn: {
    name: 'The Still Lantern Inn',
    rows: [
      '###W######W###',
      '#b.b.b..F.BB.#',
      '#.......Z....#',
      '#............#',
      '#CCC1...TT.2.#',
      '#.......TT...#',
      '#............#',
      '#p..........c#',
      '#....rr......#',
      '#####D########',
    ],
    npcs: ['brisa', 'tobin'],
    extra: { Z: REST },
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
    npcs: ['quill'],
  },
  sw_house1: {
    name: "Old Garrow's House",
    rows: [
      '###W####W###',
      '#b...F...SS#',
      '#..........#',
      '#.1........#',
      '#....TT..2.#',
      '#....TT....#',
      '#B........p#',
      '#B...rr....#',
      '#####D######',
    ],
    npcs: ['garrow', 'lisbet'],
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
    npcs: ['dorrum'],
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
    npcs: ['brakka', 'olm'],
  },
  // ------------------------------------------------------------ Frostwick
  fw_inn: {
    name: 'The Forty Stones Inn',
    rows: [
      '###W######W###',
      '#b.b.b..F..BB#',
      '#.......Z....#',
      '#............#',
      '#.1CC...TT...#',
      '#.......TT.2.#',
      '#............#',
      '#c..........p#',
      '#....rr......#',
      '#####D########',
    ],
    npcs: ['hilde', 'brannoch'],
    extra: { Z: REST },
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
    npcs: ['sunniva', 'mika'],
    wander: ['mika'],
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
    npcs: ['halvenne'],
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
    npcs: ['nadim', 'sefa'],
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
      '#...,,,,...#',
      '#b........c#',
      '#....rr....#',
      '#####D######',
    ],
    npcs: ['wenna'],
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
    npcs: ['odalie', 'rush'],
    wander: ['rush'],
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
    npcs: ['valka', 'bruno'],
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
    npcs: ['tavin', 'mira'],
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
      legend[String(i + 1)] = ['npc', { name: who.name, look: who.look, script: who.script, facing: 'down', wander: room.wander?.includes(key) === true }, key];
    });
    return paint({
      id, name: room.name, floor: FLOORS[town.style] ?? 'house_floor', floor2: 'carpet', wall: 'house_wall', music: 'town', exitTile: 'door_tile',
      window: WINDOWS[town.style] ?? 'window_wood', rows: room.rows, legend,
    });
  });
}
