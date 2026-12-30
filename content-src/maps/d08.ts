// D08 - Fractured Temple (tier 4, spell: Echo). Three floors, 27 rooms.
//
// The temple of two choirs: one sang, the other answered from across the gap.
// One side has fallen silent. Every room is about doing something in two
// places at once, and no trick comes twice:
//   F1  Hall of Answers  weight: a door that is open only while the plate is down
//   F2  The One Across   lure: what follows you has to be left behind
//       Two Bells        hands: one strike, two bells
//       Hold and Ring    one spot is weight and hand
//       The Ferry        (optional) hands sent where he cannot go (Gale, Frost)
//       Two Minds        (optional) two watchers, one for the echo, one for him
//   F3  The Counterweight  the echo takes the place of a stone (Telekinesis)
//       The Bearer         a living shield drawn out of the line (Lightning)
//       Under the Blade    weight where nobody can stay for long (Frost)
//       The Last Choir     lure and hand up there, weight and hand down here
//       The Silent Room    (optional) hands at something unseen (Revelation)
//
// Safety rules (tests/d08_solver.test.ts searches every state for traps):
//   * A way he has walked while an echo stood stays open for good, so nothing
//     closes behind him (section 3 of the rules, src/game/echo.ts).
//   * Footing made by a patch is "soft": falling there costs nothing.
//   * Blocks cannot leave their rooms: a doorway of a block room has a puddle
//     in front of it (a block cannot rest in shallows).
//   * Puzzle flags are `t.` (reset on entry) except what stays done:
//     d08.f2_bells, d08.f2_ring, d08.f2_ferry, d08.f3_power, d08.f3_choir,
//     d08.f3_silent and the three wardens of the Warded Cell (d08.ward1..3).
//
// KEY GRAPH (6 small keys, strictly in a row: only ONE locked small-key door is
// ever reachable at a time, and its key is always found in front of it):
//   F1  key 1  Split Gallery (block on plate)  -> door 1  Hall of Answers, east
//       key 2  Storm Vault (behind door 1)     -> door 2  Lantern Court, north (the Choirmaster)
//   F2  key 3  The One Across                  -> door 3  Chapel, north
//       key 4  Hold and Ring (behind door 3)   -> door 4  Warded Cell, west
//   F3  key 5  The Counterweight               -> door 5  Nave, north
//       key 6  Under the Blade (behind door 5) -> door 6  Gallery, north
//   Gateway key: The Last Choir (behind door 6) -> boss door in the Last Vigil.
// The stairs to floor 2 stand behind the north door of the Hall of Answers,
// which nobody passes without Echo; the stairs to floor 3 behind door 4.
//
// Blink is never needed.

import type { GameMap } from '../../src/core/mapFormat';
import type { MapBuilder, Props } from '../lib/builder';
import { buildFloor, CELL_H, CELL_W, type FloorSpec, type Legend, type RoomSpec } from '../lib/dungeon';
import { bossEnd } from '../lib/bossend';
import { tablet } from '../lib/tablet';
import { putThing, thing } from '../lib/things';
import { dressDungeon } from '../lib/decor';

/** A cell with something of its own under a thing, or a ground that changes while a condition holds. */
interface Cell {
  /** Built-in character drawn underneath ('.' floor, 'o' pit, '=' current, 'g' the rail of a stone guard). */
  base: string;
  /** One or more patches; later ones win when several are active. */
  on?: { cond: string; terrain: number; tile: string }[];
  ent?: [string, Props][];
  /** An object of the place that stands there. */
  tile?: string;
}
/** A thing that covers more than one cell: [type, column, row, width, height, props]. */
type Wide = [string, number, number, number, number, Props];

type Room = RoomSpec & { px?: Record<string, Cell>; wide?: Wide[] };

function floor(spec: Omit<FloorSpec, 'rooms' | 'dungeon' | 'theme' | 'music'> & { rooms: Room[] }): GameMap {
  const jobs: ((b: MapBuilder) => void)[] = [];
  const rooms: RoomSpec[] = spec.rooms.map((room) => {
    const { px = {}, wide = [], ...rest } = room;
    const legend: Legend = rest.legend ?? {};
    const rid = `r${rest.at[0]}_${rest.at[1]}`;
    const x0 = rest.at[0] * CELL_W + 1;
    const y0 = rest.at[1] * CELL_H + 1;
    const put = (b: MapBuilder, type: string, x: number, y: number, all: Props, w = 1, h = 1): void => {
      const { id, ...props } = all;
      b.ent(type, x, y, props, typeof id === 'string' ? id : `${rid}_${b.uid(type)}`, w, h);
    };
    // (What is wide lies underneath: a plate in the stream of a saw is drawn on top of it.)
    jobs.push((b) => { for (const [type, rx, ry, w, h, props] of wide) put(b, type, x0 + rx, y0 + ry, props, w, h); });
    const rows = (rest.rows ?? []).map((line, ry) =>
      [...line]
        .map((ch, rx) => {
          const cell = legend[ch] ? undefined : (px[ch] ?? (ch === 'g' ? { base: 'g' } : undefined));
          if (!cell) return ch;
          const x = x0 + rx;
          const y = y0 + ry;
          jobs.push((b) => {
            if (cell.base === 'g') b.set('ground', x, y, 'rail_groove');
            if (cell.tile) b.set('objects', x, y, cell.tile);
            for (const p of cell.on ?? []) put(b, 'patch', x, y, { cond: p.cond, terrain: p.terrain, tile: p.tile });
            for (const [type, props] of cell.ent ?? []) put(b, type, x, y, props);
          });
          return cell.base === 'g' ? '.' : cell.base;
        })
        .join(''),
    );
    return { ...rest, rows };
  });
  const b = buildFloor({ ...spec, dungeon: 'd08', theme: 'd08', music: 'd08', rooms });
  for (const job of jobs) job(b);
  // The stone hangs at the east wall of the Hall of Voices, straight across from the boss door.
  if (spec.id === 'd08_f3') bossEnd(b, { dungeon: 'd08', room: [3, 1], stone: [8, 13], wall: 'e', ring: [4, 14] });
  // The bell of the gateway hangs in the wall on the same side as the stone, and the other world hears it.
  if (spec.id === 'd08_f3') b.ent('bell', 39, 17, { look: 'wall', answer: 'bell_far', after: 3, strokes: 3, answerIf: 'boss:d08', heard: 'bell.last', when: 'relics>=7' }, 'gate_bell');
  // One picture along two walls: two choirs under a light with eight points (Chapel), and somebody with a wand and a small
  // cap on the way to a light with eight holes in it (Nave).
  if (spec.id === 'd08_f2') putThing(b, 1 * CELL_W + 1, 2 * CELL_H, thing('thing_d08_mural', 'choirmural'));
  if (spec.id === 'd08_f3') putThing(b, 1 * CELL_W + 6, 2 * CELL_H, thing('thing_d08_mural2', 'walkermural', "This one's face has been scraped off the wall."));
  if (spec.id === 'd08_f1') tablet(b, { spell: 'echo', boss: 'miniboss', flag: 'd08.miniboss', room: [2, 0], at: [6, 1] });
  return dressDungeon(b.done(), 'd08');
}

const enemy = (kind: string, extra: Props = {}): [string, Props] => ['enemy', { kind, ...extra }];
const chest = (item: string, id: string, extra: Props = {}): [string, Props] => ['chest', { item, id, ...extra }];
/** The song books of the two choirs lie open on their stands. One look into the first of them is enough. */
const BOOK: Cell = { base: '.', tile: 'choir_book' };
/** A door inside a room: open while its condition holds. */
const gate = (cond: string, id: string): Cell => ({ base: '.', ent: [['door', { lock: 'cond', cond, id }]] });
const plate = (flag: string, id: string, extra: Props = {}): [string, Props] => ['plate', { flag, id, ...extra }];
const bell = (set: string, id: string, extra: Props = {}): [string, Props] => ['bell', { set, id, ...extra }];
/** A plate on the rail of a stone guard: only the guard gets there. */
const railPlate = (flag: string, id: string): Cell => ({ base: 'g', ent: [plate(flag, id)] });
const guard = (id: string, x: number, y: number, h: number): Wide => ['stoneguard', x, y, 1, h, { id }];
const bridge = (cond: string): Cell => ({ base: 'o', on: [{ cond, terrain: 0, tile: 'bridge' }] });

// ------------------------------------------------------------------ floor 1
// Grid 4 x 3.   . U C C      U Rising Stair (up)      C Choir Hall (Choirmaster)
//               S H L V      S Split Gallery          H Hall of Answers (hub)   L Lantern Court   V Storm Vault
//               D T . .      D Drowned Cell           T Threshold
function f1(): GameMap {
  return floor({
    id: 'd08_f1',
    name: 'Fractured Temple',
    grid: [4, 3],
    rooms: [
      {
        at: [1, 2], name: 'Threshold', entry: { side: 's', map: 'overworld', spawn: 'from_d08' }, doors: { n: 'open' },
        rows: [
          '#..,,..#',
          '........',
          '.s......',
          '...,,...',
          '........',
          '#......#',
          '...,,...',
        ],
        legend: { s: ['thing', thing('thing_d08_book', 'choir_book', "It's a songbook. There's two parts to every song.")] },
      },
      {
        // The wish. The plate lies on his way in: the north door flies open in
        // front of his eyes and drops as he steps off. Six tiles are too far for
        // a run, a roll and a Blink. When he comes back with Echo it is the first
        // thing he can do with it: one plate, one door, nothing to get wrong.
        at: [1, 1], name: 'Hall of Answers', doors: { w: 'open', e: 'key', n: 'cond:t.f1_hub' },
        rows: [
          '....,...',
          '.#..,.#.',
          '.m..,.m.',
          '..e.,...',
          '....,...',
          '.#..P.#.',
          '........',
        ],
        legend: { P: plate('t.f1_hub', 'f1_hub'), m: enemy('d08_hum_mite'), e: enemy('d08_veil_acolyte') },
      },
      {
        // Push the block two cells down onto the plate: the bridge holds
        // only while the plate is weighed down. Key 1 is across the pit.
        // A pillar and a strip of shallows stand before each doorway so the
        // block can never be pushed (or pulled by Telekinesis) out of the room.
        // A pillar to its left as well: he comes at it from the right, and that push
        // must not take it away from the plate.
        // The pillar on the far bank blocks the line to the plate, so the
        // block cannot be pulled off it from the side the bridge leads to.
        at: [0, 1], name: 'Split Gallery', doors: { s: 'open' },
        rows: [
          'k..o....',
          '...o....',
          '...o#B..',
          '...x,.#_',
          '..#o,P..',
          '...o#...',
          '...o_...',
        ],
        legend: { k: chest('key', 'f1_key_a'), P: plate('t.f1_plate', 'f1_plate') },
        px: { x: bridge('t.f1_plate') },
      },
      {
        // Earlier spell: Frost makes a path over the two racing channels. Mites sit on the strip between them.
        at: [0, 2], name: 'Drowned Cell',
        rows: [
          '.#....#.',
          '........',
          '========',
          '.m#..#m.',
          '========',
          '........',
          '.#.M..#.',
        ],
        legend: { M: chest('map', 'f1_map'), m: enemy('d08_hum_mite') },
      },
      {
        // Behind door 1. North is small-key door 2 (to the Choirmaster).
        at: [2, 1], name: 'Lantern Court', doors: { e: 'open', n: 'key' },
        rows: [
          'C......#',
          '........',
          '..#..#..',
          '...e....',
          '..#..#..',
          '.m....m.',
          '#......#',
        ],
        legend: { C: chest('compass', 'f1_compass'), e: enemy('d08_veil_acolyte'), m: enemy('d08_hum_mite') },
      },
      {
        // Earlier spell: Lightning wakes the conduit, which holds a bridge.
        at: [3, 1], name: 'Storm Vault',
        rows: [
          '....oo.k',
          '....oo..',
          '....oo..',
          '....yy,c',
          '....oo..',
          '....oo..',
          '....ooe.',
        ],
        legend: { k: chest('key', 'f1_key_b'), c: ['conduit', { flag: 't.f1_storm', timer: 0, id: 'f1_conduit' }], e: enemy('d08_gloom_eye') },
        px: { y: bridge('t.f1_storm') },
      },
      {
        // The Choirmaster. It shows what the spell of the tablet is. (The song sheet lies there once it is down: no words in
        // the middle of a fight.)
        at: [2, 0], span: [2, 1], name: 'Choir Hall',
        rows: [
          '..................',
          '..#............#..',
          '..................',
          '........X.........',
          '..................',
          '..#............#..',
          '.................f',
        ],
        legend: { X: ['boss', { boss: 'd08_choirmaster', flag: 'd08.miniboss', id: 'miniboss' }], f: ['keepsake', { id: 'keep_24', kind: 'song_sheet', cond: 'd08.miniboss' }] },
        wide: [['lesson', 7, 3, 1, 1, { spell: 'echo', facing: 'right', id: 'f1_lesson' }]],
      },
      {
        at: [1, 0], name: 'Rising Stair',
        rows: [
          '........',
          '..#..#..',
          '...U....',
          '........',
          '..#..#..',
          '......s.',
          '........',
        ],
        legend: {
          U: ['link', { id: 'f1_up', map: 'd08_f2', spawn: 'f2_down', tile: 'stairs', out: 's' }],
        },
        px: { s: BOOK },
      },
    ],
  });
}

// ------------------------------------------------------------------ floor 2
// Grid 4 x 3.   . E W .      E Echo Stair (up)    W Warded Cell
//               A B H F      A The One Across     B Two Bells    H Hold and Ring   F The Ferry
//               L C . T      L Upper Landing      C Chapel       T Two Minds
function f2(): GameMap {
  return floor({
    id: 'd08_f2',
    name: 'Fractured Temple - Cloister',
    grid: [4, 3],
    rooms: [
      {
        at: [0, 2], name: 'Upper Landing', doors: { e: 'open', n: 'open' },
        rows: [
          '........',
          '.##..##.',
          '........',
          '..D..,,.',
          '........',
          '.#....#.',
          '...,,...',
        ],
        legend: { D: ['link', { id: 'f2_down', map: 'd08_f1', spawn: 'f1_up', tile: 'stairs_down', out: 'e' }] },
      },
      {
        // The statue goes where he goes. At the top it stands on its plate and
        // the grate drops in front of him; one step back and it lifts. Whoever
        // it follows has to stay behind, so he leaves his echo in the south.
        at: [0, 1], name: 'The One Across',
        rows: [
          '########',
          'Xo....Gk',
          'go.#####',
          'go......',
          'go......',
          'go......',
          'go......',
        ],
        legend: { k: chest('key', 'f2_key_a') },
        px: { X: railPlate('t.f2_x', 'f2_plate_x'), G: gate('!t.f2_x', 'f2_gate_x') },
        wide: [guard('f2_guard', 0, 1, 6)],
      },
      {
        // The lure in a fight: the shield always points at whoever its bearer
        // goes for. North: door 3.
        at: [1, 2], name: 'Chapel', doors: { n: 'key' },
        rows: [
          '........',
          '.##..##.',
          '........',
          '...g....',
          '.S....e.',
          '.##..##.',
          '........',
        ],
        legend: { S: enemy('d08_shield_sentinel'), g: enemy('d08_fracture_golem'), e: enemy('d08_veil_acolyte') },
      },
      {
        // One strike, two bells.
        at: [1, 1], name: 'Two Bells', doors: { e: 'cond:d08.f2_bells' },
        rows: [
          '........',
          '.a....b.',
          '.,....,.',
          '.,,,,,,,',
          '........',
          '.#....#.',
          '........',
        ],
        legend: { a: bell('d08.f2_bells', 'f2_bell_a'), b: bell('d08.f2_bells', 'f2_bell_b') },
      },
      {
        // The plate that opens the way to the second bell lies in front of the
        // first. One echo holds it down and strikes, if it was left facing the
        // bell. The gate stays open once he has gone through.
        at: [2, 1], name: 'Hold and Ring', doors: { e: 'open' },
        rows: [
          '........',
          'aP......',
          '........',
          '........',
          '#####G##',
          'k.K...b.',
          '####...#',
        ],
        legend: { k: chest('key', 'f2_key_b'), P: plate('t.f2_hold', 'f2_plate_hold'), a: bell('d08.f2_ring', 'f2_bell_c'), b: bell('d08.f2_ring', 'f2_bell_d') },
        px: { G: gate('t.f2_hold', 'f2_gate_hold'), K: gate('d08.f2_ring', 'f2_gate_ring') },
      },
      {
        // The lesson of the Chapel, twice at once. They stay beaten. West is
        // door 4. (Nothing shuts behind him: with the key in hand he may go on.)
        at: [2, 0], name: 'Warded Cell', doors: { s: 'open', w: 'key' },
        rows: [
          '........',
          '.#....#.',
          '..S..T..',
          '...w....',
          '........',
          '.#....#.',
          '........',
        ],
        legend: {
          S: enemy('d08_shield_sentinel', { flag: 'd08.ward1', id: 'ward1' }),
          // (One alone first: he has to find out how the shield turns.)
          T: enemy('d08_shield_sentinel', { flag: 'd08.ward2', id: 'ward2', cond: 'd08.ward1' }),
          w: enemy('d08_wisp', { flag: 'd08.ward3', id: 'ward3', cond: 'd08.ward1' }),
        },
      },
      {
        at: [1, 0], name: 'Echo Stair',
        rows: [
          '........',
          '.#....#.',
          '........',
          '..U.....',
          '........',
          '.#....#.',
          '........',
        ],
        legend: {
          U: ['link', { id: 'f2_up', map: 'd08_f3', spawn: 'f3_down', tile: 'stairs', out: 'e' }],
        },
      },
      {
        // Optional (Echo + Gale + Frost): the echo stands on the raft, the wind
        // takes it over, through the blades. They bite once on the way (2): the
        // echo of a hero with more than two hearts gets through, torn; a weaker
        // one breaks before his eyes and the raft comes back. With the blades
        // stopped by Frost any echo gets there: 6 s are three crossings.
        at: [3, 1], name: 'The Ferry', doors: { s: 'cond:d08.f2_ferry' },
        rows: [
          '..Rooooa',
          '..######',
          '..oooooo',
          '........',
          '........',
          '.b....#.',
          '........',
        ],
        legend: { a: bell('d08.f2_ferry', 'f2_bell_e'), b: bell('d08.f2_ferry', 'f2_bell_f') },
        px: { R: { base: 'o', ent: [['raft', { id: 'f2_raft' }]] } },
        wide: [['mechanism', 3, 0, 2, 1, { kind: 'blade', damage: 2, id: 'f2_ferry_blades' }]],
      },
      {
        // Optional. One statue has to stand at the top while the other stands
        // at the bottom, and both follow the same one. A bolt turns a head.
        at: [3, 2], name: 'Two Minds',
        rows: [
          'Xo.....g',
          'go....og',
          'go....og',
          'go....og',
          'go....oY',
          '###G####',
          '#F.....#',
        ],
        legend: { F: chest('fragment', 'f2_fragment') },
        px: { X: railPlate('t.f2_x2', 'f2_plate_x2'), Y: railPlate('t.f2_y2', 'f2_plate_y2'), G: gate('t.f2_x2,t.f2_y2', 'f2_gate_minds') },
        wide: [guard('f2_guard_w', 0, 0, 5), guard('f2_guard_e', 7, 0, 5)],
      },
    ],
  });
}

// ------------------------------------------------------------------ floor 3
// Grid 4 x 3.   . U Q R      U Under the Blade    Q The Last Choir   R The Silent Room
//               W B G V      W The Counterweight  B The Bearer       G Gallery       V Hall of Voices (boss)
//               S N L V      S Fracture Stair     N Nave             L Last Vigil
function f3(): GameMap {
  return floor({
    id: 'd08_f3',
    name: 'Fractured Temple - Inner Fracture',
    grid: [4, 3],
    rooms: [
      {
        at: [0, 2], name: 'Fracture Stair', doors: { n: 'open', e: 'open' },
        rows: [
          '#......#',
          '........',
          '........',
          '..D.....',
          '....,,..',
          '........',
          '#......#',
        ],
        legend: { D: ['link', { id: 'f3_down', map: 'd08_f2', spawn: 'f2_up', tile: 'stairs_down', out: 'e' }] },
      },
      {
        // Echo + Telekinesis. The stone stands on the plate that holds the gate
        // open, and it is wanted on the other plate, whose row is only reached
        // through that gate. So he pushes it off, and his echo stands in for it.
        // The puddles keep the stone in this room.
        at: [0, 1], name: 'The Counterweight',
        rows: [
          '...##k##',
          '.S.##K##',
          '..o.P...',
          '_#####_#',
          '_####G_#',
          '_.....##',
          '#..._...',
        ],
        legend: { k: chest('key', 'f3_key_a'), P: plate('t.f3_p', 'f3_plate_stone', { blockOnly: true, latch: true }) },
        px: {
          S: { base: '.', ent: [plate('t.f3_a', 'f3_plate_a'), ['block', { heavy: true, id: 'f3_block' }]] },
          G: gate('t.f3_a|t.f3_p', 'f3_gate_stone'),
          K: gate('t.f3_p', 'f3_gate_key'),
        },
      },
      {
        // A fight with real holes: a sentinel that charges does not look where
        // it is running. Two at a time: the next one comes when one has fallen.
        // North: door 5.
        at: [1, 2], name: 'Nave', doors: { n: 'key' },
        rows: [
          '........',
          '.oo..oo.',
          '..S.....',
          '....e...',
          '.....T..',
          '.oo..oo.',
          'w.......',
        ],
        legend: {
          S: enemy('d08_shield_sentinel', { flag: 't.f3_nave_s', id: 'f3_nave_s' }),
          e: enemy('d08_veil_acolyte', { flag: 't.f3_nave_e', id: 'f3_nave_e' }),
          T: enemy('d08_shield_sentinel', { cond: 't.f3_nave_s', id: 'f3_nave_t' }),
          w: enemy('d08_wisp', { cond: 't.f3_nave_e', id: 'f3_nave_w' }),
        },
      },
      {
        // Echo + Lightning. The statue is always level with him, so it always
        // stands in the line to the coil.
        at: [1, 1], name: 'The Bearer', doors: { n: 'open', e: 'cond:d08.f3_power' },
        rows: [
          '#ogo....',
          '#ogo....',
          '#ogo....',
          'cogo....',
          '#ogo....',
          '#ogo....',
          '#ogo....',
        ],
        legend: { c: ['conduit', { flag: 'd08.f3_power', timer: 0, id: 'f3_conduit' }] },
        wide: [guard('f3_guard', 2, 0, 7)],
      },
      {
        // Echo + Frost. A saw runs up and down its stream, right over the plate.
        // It can be stopped for as long as it takes to step there, leave an echo
        // and go through the gate (4 of its 6 s at a walk), and the way he has gone
        // stays open. When it runs again it cuts the echo to pieces, a heart a
        // second: whoever dawdled sees it break and the gate fall, and starts
        // over. The way round its two ends is free.
        at: [1, 0], name: 'Under the Blade',
        rows: [
          '#k######',
          '#G######',
          '........',
          '........',
          '...P....',
          '........',
          '........',
        ],
        legend: { k: chest('key', 'f3_key_b') },
        px: { P: { base: '.', ent: [plate('t.f3_blade', 'f3_plate_blade')] }, G: gate('t.f3_blade', 'f3_gate_blade') },
        wide: [['mechanism', 1, 4, 6, 1, { kind: 'saw', damage: 2, id: 'f3_blade' }]],
      },
      {
        // The way between. North: door 6. South: the Vigil.
        at: [2, 1], name: 'Gallery', doors: { n: 'key', s: 'open' },
        rows: [
          '........',
          '.#....#.',
          '..m.....',
          '...g....',
          '.....m..',
          '.#....#.',
          '........',
        ],
        legend: { g: enemy('d08_fracture_golem'), m: enemy('d08_hum_mite') },
      },
      {
        // The finale. The north bell is under a hood unless the plate is down
        // and the statue stands on one of its two plates in the north. So the
        // echo goes to the north bell, lure and hand in one, and he himself is
        // the weight. (An echo on the plate draws the statue south: no use.
        // A bolt at the statue from up there helps even so.)
        at: [2, 0], name: 'The Last Choir', doors: { e: 'open' },
        rows: [
          '#o#K#.b.',
          'Xo#V#...',
          'Yo......',
          'go......',
          'go......',
          'go.aW...',
          '#o......',
        ],
        legend: {
          K: chest('bosskey', 'f3_bosskey', { big: true }),
          a: bell('d08.f3_choir', 'f3_bell_a'), b: bell('d08.f3_choir', 'f3_bell_b', { cover: 't.f3_w,t.f3_x1|t.f3_w,t.f3_x2' }),
          W: plate('t.f3_w', 'f3_plate_w'),
        },
        px: { X: railPlate('t.f3_x1', 'f3_plate_x1'), Y: railPlate('t.f3_x2', 'f3_plate_x2'), V: gate('d08.f3_choir', 'f3_gate_choir') },
        wide: [guard('f3_guard_choir', 0, 1, 5)],
      },
      {
        // Optional (Echo + Revelation): one painted line ends at bare floor.
        at: [3, 0], name: 'The Silent Room',
        rows: [
          '###R####',
          '###V####',
          '........',
          '........',
          '........',
          '.b....h.',
          '........',
        ],
        legend: { R: chest('ring:protection', 'f3_ring'), b: bell('d08.f3_silent', 'f3_bell_c'), h: bell('d08.f3_silent', 'f3_bell_d', { hidden: true }) },
        px: { V: gate('d08.f3_silent', 'f3_gate_silent') },
      },
      {
        at: [2, 2], name: 'Last Vigil', doors: { e: 'boss' },
        rows: [
          '.G......',
          '......R.',
          '........',
          '...,,...',
          '........',
          '.#....#.',
          '........',
        ],
        legend: {
          R: ['rest', { id: 'f3_rest' }],
          // A packed bag on the bench, a coat, a mallet and a chisel: the tablets were cut here.
          G: ['thing', thing('thing_d08_bench', 'chiselbench', "There's stone dust on everything, even the bag.")],
        },
      },
      {
        // Boss arena, a dead end.
        at: [3, 1], span: [1, 2], name: 'Hall of Voices',
        rows: [
          '........',
          '........',
          '........',
          '....X...',
          '.#....#.',
          '........',
          '........',
          '........',
          '........',
          '.#....#.',
          '........',
          '........',
          '........',
          '........',
          '........',
          '........',
        ],
        legend: {
          X: ['boss', { boss: 'd08_veilkeeper', dungeon: 'd08', flag: 'd08.boss', id: 'boss' }],
        },
      },
    ],
  });
}

export default (): GameMap[] => [f1(), f2(), f3()];
