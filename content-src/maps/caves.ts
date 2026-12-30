// The twelve optional caves (cave_01 .. cave_12). Each is 1-3 screens, has
// spawn "door" and an exit to overworld / out_<id>. 01-04 are in the starting
// lands, 05-08 in the north (snow and highlands), 09-10 in the desert and the
// marsh, 11-12 in the last lands (see SECRETS in overworld.ts). Every spell opens exactly one OPTIONAL secret somewhere:
//   flame 01 · frost 03 · telekinesis 06 · gale 07 · lightning 09 ·
//   revelation 10 · blink 11 · echo 12   (cave 11's main door also wants Flame)
// Six caves end in an optional boss (src/game/bosses/opt_*.ts).

import type { GameMap } from '../../src/core/mapFormat';
import { paint, type Ent } from '../towns/ascii';
import { thing } from '../lib/things';

const en = (kind: string): Ent => ['enemy', { kind }];
const chest = (id: string, item: string, extra: Record<string, string | boolean> = {}): Ent => ['chest', { item, ...extra }, id];
const shutter: Ent = ['door', { lock: 'shutter' }];
const boss = (map: string, id: string, drop: string): Ent => ['boss', { boss: id, flag: `${map}.boss`, drop }, 'boss'];

interface Cave {
  name: string;
  ice?: boolean;
  rooms?: { dark?: number[] };
  rows: string[];
  legend: Record<string, Ent | Ent[]>;
  /** Dressing laid over `rows` (see DRESSING and decorate() in towns/ascii.ts); it never changes where one can walk. */
  deco?: string[];
}

/** Characters of a cave's `deco` grid. */
const DRESSING: Record<string, string> = {
  // flat on the floor
  x: 'floor_crack', y: 'floor_crack2', ':': 'floor_rubble', '%': 'floor_moss', u: 'puddle', '/': 'root_floor', v: 'vine_floor', n: 'bone_pile_small', V: 'magma_vent', '*': 'mushroom_glow',
  f: 'floor_frost', z: 'floor_scorch', d: 'floor_sand_drift', l: 'floor_leaves', e: 'pebbles', t: 'toadstools', F: 'fern', a: 'ash_pile', E: 'cracked_earth', '+': 'candle_cluster',
  // standing things: only ever in place of a wall cell or another prop
  A: 'stalagmite', I: 'ice_pillar', S: 'ice_shard', O: 'ore_pile', K: 'crystal', B: 'broken_pillar', M: 'moss_rock', N: 'bones_big', R: 'rock', U: 'urn',
  // dressed wall faces, in place of the plain wall
  c: 'wall_crack', r: 'wall_roots', m: 'wall_moss', k: 'wall_crystal', o: 'wall_ore_vein', i: 'wall_icicles', g: 'wall_magma_crack', w: 'wall_waterfall', s: 'wall_skull_shelf', h: 'wall_niche',
  b: 'wall_banner', p: 'wall_plaque',
  // hanging in front of a wall face (foreground layer)
  '<': 'cobweb_corner', '>': 'cobweb_corner_r',
};

const CAVES: Record<string, Cave> = {
  // 01 - combat den. Main: crowns. Quest: the Heartseed. Flame secret: fragment.
  cave_01: {
    name: 'Mossy Hollow',
    rows: [
      '##########',
      '#m..#..q.#',
      '#...#...s#',
      '#.s...s..#',
      '#........#',
      '#.....#x##',
      '#.....#.f#',
      '#c....####',
      '####D#####',
    ],
    deco: [
      '.mr..c.r..',
      '..%..*....',
      '.*..M.....',
      '........%.',
      '.v......F.',
      '..........',
      '..l..*....',
      '..........',
      '..........',
    ],
    legend: {
      s: en('moss_slime'),
      c: chest('chest_main', 'crowns:25'),
      q: chest('chest_seed', 'item:heartseed', { cond: 'quest:q_lh_seed=find' }),
      x: ['obstacle', { kind: 'roots', weak: 'flame' }, 'roots'],
      f: chest('chest_secret', 'fragment'),
    },
  },
  // 02 - optional boss: Rootmaw. Drop: fragment. Quest: Burrlin's jars, nine of
  // them, stand unopened in its roots (it liked the glass). He takes one along.
  cave_02: {
    name: 'Rootmaw Burrow',
    rooms: {},
    rows: [
      '####################',
      '#........##..jjJjj.#',
      '#..b...m.##..jj.jj.#',
      '#.....b..##........#',
      '#.........d....X...#',
      '#........##........#',
      '#.m......##........#',
      '#........##........#',
      '####D###############',
    ],
    deco: [
      '.r.rr..r....r...r.r.',
      '.l.....n.A./......l.',
      '....../.............',
      './..................',
      '....................',
      '.......l............',
      '...../..............',
      '.n......%..n....../.',
      '....................',
    ],
    legend: {
      b: en('tunnel_beetle'), d: shutter, X: boss('cave_02', 'opt_rootmaw', 'fragment'),
      j: ['mark', { sprite: 'icon:item_winter_jar', cond: 'cave_02.boss,!quest:q_lh_burrow=done' }],
      J: ['pickup', { item: 'item:winter_jar', cond: 'cave_02.boss,quest:q_lh_burrow=hunt' }, 'winter_jar'],
    },
  },
  // 03 - two blocks, two plates (each plate sits against a wall, so a block
  // cannot be pushed past it). Main: crowns. Frost secret across the current.
  cave_03: {
    name: 'Dripping Grotto',
    rooms: {},
    rows: [
      '####################',
      '#........##...=....#',
      '#..B.....##.C.=..F.#',
      '#........##...=....#',
      '#........g....=....#',
      '#......B.##...=....#',
      '#q.......##.s.=..s.#',
      '#..p.....##...=....#',
      '####D###############',
    ],
    deco: [
      '..w...m.....m.w..m..',
      '.u......%A.%......u.',
      '....................',
      '.%...u..............',
      '................u...',
      '....................',
      '....................',
      '.......%u.A.u.....%.',
      '....................',
    ],
    legend: {
      B: ['block', {}],
      p: ['plate', { flag: 't.c3_a' }, 'plate_a'],
      q: ['plate', { flag: 't.c3_b' }, 'plate_b'],
      g: ['door', { lock: 'cond', cond: 't.c3_a,t.c3_b', text: "It won't open." }, 'gate'],
      s: en('moss_slime'),
      C: chest('chest_main', 'item:glow_jar'),
      F: chest('chest_secret', 'crowns:80'),
    },
  },
  // 04 - optional boss: Gloomwing. Drop: Magnet Band.
  cave_04: {
    name: 'Gloomwing Roost',
    rooms: {},
    rows: [
      '####################',
      '#..a.....##........#',
      '#.oo..a..##........#',
      '#.oo.....##...X....#',
      '#.........d........#',
      '#....oo.a##........#',
      '#....oo..##........#',
      '#........##........#',
      '####D###############',
    ],
    deco: [
      '.<..c..s>....c..s...',
      '.......n.N.n......:.',
      '........x...........',
      '.....:..............',
      '....................',
      '.n..................',
      '........y...........',
      '.:......n..x......n.',
      '....................',
    ],
    legend: { a: en('roost_bat'), d: shutter, X: boss('cave_04', 'opt_gloomwing', 'ring:magnet') },
  },
  // 05 - pit walkways. Main: Feather Ring. Quest: starmetal.
  cave_05: {
    name: 'Windy Pit',
    rooms: {},
    rows: [
      '####################',
      '#..oooo..##oooooooo#',
      '#..o..o..##o....a.o#',
      '#a....o.a##o.oooo.o#',
      '#.oo...........oo.o#',
      '#.oo..oo.##ooo.oo.o#',
      '#.....oo.##oQC.oo.M#',
      '#........##oooooooo#',
      '####D###############',
    ],
    deco: [
      '.o......k....o...k..',
      '.x......:O..........',
      '....e........x......',
      '..y.................',
      '.................:..',
      '....................',
      '.....:..............',
      '........xK..........',
      '....................',
    ],
    legend: {
      a: en('roost_bat'),
      Q: chest('chest_ore', 'item:starmetal', { cond: 'quest:q_sh_ore=find' }),
      // (What the ore came down with.)
      C: { thing: thing('thing_c05_cart', 'handcart_down') },
      M: chest('chest_main', 'ring:feather', { big: true }),
    },
  },
  // 06 - optional boss: Cragback. Drop: Cragback Ring. Telekinesis secret:
  // shove the heavy block up its corridor to reach the side nook.
  cave_06: {
    name: 'Cragback Den',
    rooms: {},
    rows: [
      '####################',
      '#.###....##........#',
      '#..C#..b.##........#',
      '#.###....##....X...#',
      '#H#.......d........#',
      '#.......b##........#',
      '#........##........#',
      '#........##........#',
      '####D###############',
    ],
    deco: [
      '......o.c...c....o..',
      '.....:...A.:......x.',
      '....................',
      '....o...:...........',
      '....................',
      '......y.............',
      '....................',
      '.:......eR.e......:.',
      '....................',
    ],
    legend: {
      b: en('rock_crab'),
      H: ['block', { heavy: true }, 'heavy'],
      C: chest('chest_secret', 'crowns:100'),
      d: shutter,
      X: boss('cave_06', 'opt_cragback', 'ring:might'),
    },
  },
  // 07 - ice grotto. Main: crowns. Quest: Frostcap. Gale secret: turbine door.
  cave_07: {
    name: 'Frostcap Grotto',
    ice: true,
    rooms: {},
    rows: [
      '####################',
      '#..I.....##..u.#..G#',
      '#.II..w..##....#...#',
      '#.I......##....g...#',
      '#..............#####',
      '#....II..##........#',
      '#....II.w##.Q....M.#',
      '#........##...w....#',
      '####D###############',
    ],
    deco: [
      '..i..k.i...i..k..ii.',
      '.......f*I.f........',
      '....................',
      '....f...............',
      '.................i..',
      '..................*.',
      '....................',
      '.f.....f*.Sf......f.',
      '....................',
    ],
    legend: {
      w: en('rime_bat'),
      u: ['turbine', { flag: 't.c7_wind' }, 'turbine'],
      g: ['door', { lock: 'cond', cond: 't.c7_wind', text: "It won't open." }, 'gate'],
      G: chest('chest_secret', 'crowns:150'),
      Q: chest('chest_frostcap', 'item:frostcap', { cond: 'quest:q_rb_remedy=find' }),
      M: chest('chest_main', 'crowns:120'),
    },
  },
  // 08 - optional boss: Rimefang. Drop: fragment.
  cave_08: {
    name: 'Rimefang Lair',
    ice: true,
    rooms: {},
    rows: [
      '####################',
      '#........##........#',
      '#.e..~~.f##........#',
      '#..r.~~..##...X....#',
      '#.........d........#',
      '#........##........#',
      '#........##........#',
      '#........##........#',
      '####D###############',
    ],
    deco: [
      '..ii...k....k...ii..',
      '.f......fI.f......n.',
      '....f...............',
      '....................',
      '.....ff.............',
      '.n..................',
      '....................',
      '.f......n.If......f.',
      '....................',
    ],
    legend: { e: en('floe_tusker'), f: en('frost_wisp'), r: en('rime_bat'), d: shutter, X: boss('cave_08', 'opt_rimefang', 'fragment') },
  },
  // 09 - optional boss: Glass Scarab. Drop: Glasswing Ring. Lightning secret. Quest: one of
  // Zafira's carts, dragged in behind the beetle, with eleven bolts of silk still on it.
  cave_09: {
    name: 'Glass Warren',
    rooms: {},
    rows: [
      '##############################',
      '#..k.....##z...#..Y##........#',
      '#....s...##....g...##........#',
      '#.k......##....######....X...#',
      '#...................d........#',
      '#.......s##..l.....##........#',
      '#........##.....t..##....W...#',
      '#........##.......R##........#',
      '####D#########################',
    ],
    deco: [
      '.k...k.c....k....k....k....k..',
      '.d......d...........K.......E.',
      '........E.....................',
      '................k.c...........',
      '......d.......................',
      '...........d.....E............',
      '........d.....................',
      '.d.....E.K.........K.d......d.',
      '..............................',
    ],
    legend: {
      s: en('glass_shard'),
      l: en('sand_lurker'),
      t: en('glass_tick'),
      z: ['conduit', { flag: 't.c9_power' }, 'conduit'],
      g: ['door', { lock: 'cond', cond: 't.c9_power', text: "It won't open." }, 'gate'],
      Y: chest('chest_secret', 'crowns:150'),
      d: shutter,
      // A fire outside the boss door: a fall to the Glass Scarab starts again here, not at the cave mouth.
      R: ['rest', {}, 'rest_boss'],
      W: [
        { thing: thing('thing_c09_silk', 'cart_over', '', { script: 'take_silk', cond: 'cave_09.boss,quest:q_su_scarab=hunt,!got.silk' }) },
        { thing: thing('thing_c09_cart', 'cart_over', '', { cond: 'cave_09.boss,got.silk' }) },
      ] as Ent[],
      X: boss('cave_09', 'opt_glass_scarab', 'ring:focus'),
    },
  },
  // 10 - dark vault: a row of lanterns, one of them lit. Main: crowns (what a grave keeper no longer pays for a dog's
  // shadow lies here). Quest: Soul Lantern. Revelation secret.
  cave_10: {
    name: 'Whisper Vault',
    rooms: { dark: [1] },
    rows: [
      '####################',
      '#........##..ssSss.#',
      '#..v.....##.Q...v..#',
      '#......v.##........#',
      '#..................#',
      '#........##..v.....#',
      '#........##......M.#',
      '#........##.h......#',
      '####D###############',
    ],
    deco: [
      '.<s.h..s>..<h..s.h>.',
      '.n......+U.+......n.',
      '....................',
      '....................',
      '....................',
      '....................',
      '.x..................',
      '.+.....xn.........x.',
      '....................',
    ],
    legend: {
      v: en('gloom_shade'),
      Q: chest('chest_lantern', 'item:soul_lantern', { cond: 'quest:q_rb_shadows=find' }),
      s: { thing: thing('thing_c10_lamp', 'soullamp') },
      S: { thing: thing('thing_c10_lit', 'soullamp_lit') },
      M: chest('chest_main', 'crowns:260'),
      h: chest('chest_secret', 'crowns:200', { hidden: true }),
    },
  },
  // 11 - light both torches (Flame) to open the gallery. Blink secret over the chasm.
  cave_11: {
    name: 'Sundered Gallery',
    rooms: {},
    rows: [
      '####################',
      '#.t....t.##...oo...#',
      '#........##...oo...#',
      '#.l...l..##.M.oo...#',
      '#........g...noofY.#',
      '#........##...oo...#',
      '#........##...oo...#',
      '#........##...oo...#',
      '####D###############',
    ],
    deco: [
      '.c..bb..c...c....p..',
      '.........B.:......y.',
      '.:..................',
      '....................',
      '....................',
      '....................',
      '.x..................',
      '.:.....yzB.x......:.',
      '....................',
    ],
    legend: {
      t: ['torch', { flag: 't.c11_torch' }],
      l: en('sand_lurker'),
      g: ['door', { lock: 'cond', cond: 't.c11_torch', text: "It won't open." }, 'gate'],
      M: chest('chest_main', 'crowns:120'),
      Y: chest('chest_secret', 'crowns:200'),
      n: ['mark', { sprite: 'blink:mark' }],
      f: ['mark', { sprite: 'blink:mark', far: true }],
    },
  },
  // 12 - optional boss: Cinderlord. Drop: fragment. Echo secret in the pillar hall:
  // the crystal swaps the two gates of the closet. From inside it nobody reaches the crystal, but his echo does.
  cave_12: {
    name: 'Cinder Throne',
    rooms: {},
    rows: [
      '##############################',
      '#..LL....##YK.G....##........#',
      '#..LL..e.######..i.##........#',
      '#.e......##........##....X...#',
      '#...................d........#',
      '#....LL..##........##........#',
      '#....LL..##.i.Sc.i.##........#',
      '#........##........##........#',
      '####D#########################',
    ],
    deco: [
      '.g....g.c...g....g....g....g..',
      '.....z..V.........aA.V......z.',
      '..z..z........................',
      '...za.........................',
      '..............................',
      '....z..z......................',
      '.......a......................',
      '.V....z.aA.z......V..a......V.',
      '..............................',
    ],
    legend: {
      e: en('ember_crawler'),
      c: en('cinder_imp'),
      Y: chest('chest_secret', 'crowns:250'),
      K: ['door', { lock: 'cond', cond: 't.c12', text: "It won't open." }, 'gate_in'],
      G: ['door', { lock: 'cond', cond: '!t.c12', text: "It won't open." }, 'gate_out'],
      S: ['switch', { flag: 't.c12' }],
      d: shutter,
      X: boss('cave_12', 'opt_cinderlord', 'fragment'),
    },
  },
};

/** Cave id -> name, for the overworld's map markers and signposts. */
export const CAVE_NAMES: Record<string, string> = Object.fromEntries(Object.entries(CAVES).map(([id, c]) => [id, c.name]));

export default function caves(): GameMap[] {
  return Object.entries(CAVES).map(([id, c]) =>
    paint({
      id, name: c.name, floor: c.ice ? 'icecave_floor' : 'cave_floor', floor2: c.ice ? 'icecave_floor2' : 'cave_floor2', wall: c.ice ? 'icecave_wall' : 'cave_wall',
      music: 'cave', exitTile: 'stairs', rows: c.rows, legend: c.legend, rooms: c.rooms ?? null, deco: c.deco, decoLegend: DRESSING,
    }),
  );
}
