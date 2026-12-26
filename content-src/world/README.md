# Composing the overworld

The overworld is a sheet of 16 x 12 screens (columns A to P, rows 1 to 12), each 10 x 9 tiles. The game
holds the camera on one screen and slides to the next, so every screen is one picture. Each region has one
file in `regions/`; you write your region's file and nothing else. A screen nobody has written yet is a
plain stand-in, so the world always builds and can always be played from start to end.

## Preview and check

    npx tsx scripts/preview.ts woods               every screen of the region, about 3 seconds
    npx tsx scripts/preview.ts D3 D4               only these
    npx tsx scripts/preview.ts woods --check       only the findings, no pictures
    npx tsx scripts/preview.ts K8 --after=restored.d01,has_vest      with story flags set
    npx tsx scripts/preview.ts all                 the whole map, one tile = 16 pixels

Several people can work at once: a region file that somebody is in the middle of typing is left out, and
previews wait for each other. Pictures go to `sheets/<region>.png` in the temporary folder of the system (a contact sheet with names; `picked.png` when you name screens) and
`sheets/<ID>.png`, three times enlarged. `--out=<folder>` puts them elsewhere.

`ERROR` lines stop the map from building. `hint` lines do not, but read them: they say that two ways are not
joined, that a gate guards nothing, or that the number of creatures differs from the atlas.
Before you hand in: no errors, no hint you cannot explain, then

    npm run build:maps && npx vitest run tests/overworld.test.ts tests/world_builder.test.ts --maxWorkers=1

`tests/overworld.test.ts` walks the finished map with every set of tools: if you leave a hole, it names the screen.

## A screen

```ts
D3: {
  base: 'grass',              // ground of every '.', default: the region's base
  map: [ /* nine rows of ten characters */ ],
  top: [ /* a second layer; '.' and ' ' mean nothing here */ ],
  legend: { y: { g: 'grass', o: 'fern' } },           // characters of this screen only
  stamps: [ house(0, 0, 5, 4, 'home'), spread('flower_red', [1, 2], [4, 6]) ],
  put: [ ['dig_26', 2, 5], ['gate_roots_ws_elderwood', 2, 3, { w: 6, h: 2 }] ],
  foes: [ ['dusk_bat', 4, 2] ],
  add: [ ['patch', 'ramp', 3, 7, { cond: 'gone.overworld.gate_tele_j4', terrain: 0, tile: 'cliff_stairs' }] ],
  terrain: [ [4, 4, 1] ],     // force a kind: 0 floor 1 solid 2 deep 3 shallow 4 pit 5 lava 6 poison 7 current 8 ice
  plain: true,                // no tufts and pebbles strewn by the builder
},
```

Only `map` is required. Coordinates are local: x 0-9, y 0-8. The order is map, top, stamps, put.

- `put` takes ids from the catalogue (`catalog.ts`). Texts, names, locks and contents are already there: you
  only say where. `atlas.json` lists the ids each screen must hold (`ents`); one that is missing, or that
  belongs elsewhere, is an error. `['ws:leafhollow', 4, 3]` places a waystone and its arrival mark below it.
  Houses, gateways and caves bring their door, arrival mark and marker with their stamp.
- `add` is for anything the catalogue does not know: `[type, name, x, y, props, w, h]`. The id becomes
  `<screen>_<name>`, for example `j4_ramp`. Types and their fields: `src/core/entityTypes.ts`.
- Animals are never tiles: `add: [['critter', 'ewe', 4, 5, { kind: 'ewe' }]]`. The kinds are `ewe`, `hen`, `hen_white`,
  `mallard`, `mallard_hen` and those in `src/core/perchers.ts`, which stay on their spot. Keep them off the place where the
  hero arrives; from doors, signs and narrow ways they keep away by themselves.
- `foes` are the wild creatures of the atlas (`enemies`). They start afresh on every visit and never leave the screen.
- Sizes: obstacles, patches, triggers may be wider than a tile (`{ w, h }`). One spell clears the whole of an obstacle.

### Characters

The shared legend is `legend.ts`; look there for the full list. The ones you need most:

| | | | |
|---|---|---|---|
| `.` base ground | `,` tall grass | `"` flowers | `:` path |
| `=` cobble | `-` dock planks | `s` sand | `*` snow, `+` snow path |
| `~` deep water | `w` shallows | `}` fast water | `x` pit |
| `T` tree | `P` pine | `Y` snow pine | `b` bush |
| `r` rock | `R` boulder | `#` the region's cliff | `f` fence |
| `H` bridge walked east-west | `N` bridge walked north-south | `^` stairs in a cliff | `_` `<` `>` ledges |

Give your region its own characters in `legend` at the top of its file, a screen its own in the screen. A value is
a tile id or `{ g: ground, o: object, f: foreground, t: terrain }`. Tile ids: `src/core/tileset.ts`.

### Stamps (`stamps.ts`)

`houses(town)` gives `house(x, y, w, h, place, look?)`: with y 0 and h 4 the door is in row 3 and the street in row 4;
place `''` is a house nobody opens. `gateway(dungeon, x, y)`: the front of a dungeon with its door and the walk of
three tiles before it. The front is one picture; where it stands and what the walk is made of is in `facades.ts`. `cave(id, x, y)`: a mouth, put it into a cliff. `fill`, `ring` (fences with gaps), `spread` (one tile at
several places), `bridge`, `dock`, `boat`, `windmill`, `waterfall`, `well`. A stamp is a small function; write your own at
the top of your file when you draw the same thing twice.

### What the picture gets by itself

Do not draw these: soft edges between grounds, shores and foam, cliff tops, faces and corners, tree crowns, joined fences,
roof edges, shade under walls, and variants of each tile. So a cliff is just a block of `#`: at least two tiles thick
where it should look high.

- **Rock, water, paving** are drawn from the whole neighbourhood, across the screen border too. One rock can touch another
  or end at a border without a seam; do not put a row of boulders in front of it to hide one.
- **Trees** choose kind, height and side step by themselves, and step aside for a find or a small plant next to them. Leave a
  long row uneven all the same: two equal files behind one another still read as a hedge.
- **Things that join** (fences, walls, decks, rails, ruts, stairs, roofs, cloths, cables): lay the same id cell after cell. The
  ends, corners and posts come by themselves, and a run that meets rock or a house ends there without a post.
- **Small things** (rocks, bushes, bales, logs, prints) never show the same look twice side by side and follow their ground:
  the same `rock` wears snow on snow and stands in foam in the shallows.
- **Big pictures** are cut into cells named `<name>_<column><row>`. Lay them with the stamps of the region files
  (`flat`, `pic`, `lies`, `front`, `spread`), whole, and never use a single cell for something else.
- **Places not yet restored** are drawn from the patch: name the picture that is there (`tile`) and the
  one that is there before (`offTile`); the ghost outline is made from them.
- **Forest floor** (`moss`) and the marsh's dark ground end with their screen in a straight line. Put trees, water or rock there.

The hero shows through a crown or a tall thing he stands behind. On bare ground the builder strews a few tufts and pebbles; `plain: true` stops that.

## Water, ledges and gates

- **Deep water** (`~`) stops the hero until he has the cork vest: he splashes and climbs out where he was, unhurt. Show him
  things across it. Shallows (`w`) are always open.
- **Ledges** (`_` south, `<` west, `>` east) are one-way steps: walk over one from the high side and he hops down. Several in
  a row are one longer hop. A run that ends in the open dies away in the ground, one that runs into rock, a wall, a tree or a
  boulder is closed there: both come by themselves. The tile below must be free. Nobody comes back up, so the lower side needs its own way out.
- **Brush** (`gate_brush_*`) is cut by the wand, for good. Stretch it over the whole opening. Brush looks pale and thin,
  never like a bush that stays: do not put bushes in the same row.
- **Obstacle gates** (thorns, boulders, fog, barriers) fall to one spell and stay gone. To change the ground when one is gone
  use a patch with the condition `gone.overworld.<gate id>`; a conduit sets the flag of its own id (`gate_light_l6`).
- **Raised or missing bridges**: draw the gap as pit or water, lay the patch `bridge` or `bridge_v` over it.
  Simplest: let the barrier stand on the finished planks and block them.
- **Fast water** (`}`) is at least two tiles wide and long: Frost makes ice of it for a while.
- **Blink**: a gap of at most three tiles, `['gate_blink_f4', x, y, { to: [x, y] }]` puts the two marks on its sides.
- **Echo**: a door or patch (`gate_echo_*`) that asks for a `t.` flag. Set it with a plate that lifts again (`plate_*`), or with two
  bells of one set too far apart for one strike. It stays open for good once he has walked through, so the way on has to lead over
  the patch or through the door. No wires outdoors: the plate and what it moves belong in one look.
- **Hidden walk**: pit in the map, patch with `cond: 'is:revealed'` over it, on both sides of the border.

A gate must be readable without a word: the thing in the way shows what removes it, and something worth having shows behind it.

## Things to find

- `dig_NN`: turned earth. The dog comes over, points and whines when the hero is within about three tiles. Put it where a
  look rewards: at the foot of something, never on the path.
- `keep_NN`: keepsakes. They glint; the card shows a picture and one sentence. The words are in `src/content/keepsakes.json`.
  What has been found is `save.keepsakes`, in the order found: that is what the shelf in the hero's house can draw,
  with sprites `keep:<kind>` and the names in `KEEPSAKES` (`src/game/data.ts`).
- `toy_*` and `legend_*` are plain marks for now: they fix the place, their play comes later. Leave room around them.

## Do

- One idea per screen, readable in a second from the picture alone. Read `idea`, `frame` and `content` in `atlas.json`.
- 25 to 45 walkable tiles. A frame of solid things, then the way through, then one thing that breaks the pattern.
- Vary the frame: a wall of twenty equal trees is a stand-in. Mix two or three kinds, let one step in from the row.
- Leave the opening and the tile behind it clear, on every side. The builder insists.
- Look at your neighbours' sheets: rock, trees and ground should carry on across the border.
- Keep buildings to the top four rows; doors face south, with the street in row 4.
- Keep people who wander two tiles away from doors, waystones and one-tile gaps.

## Don't

- No creatures where the hero arrives, within four tiles of a dungeon's steps or in the two columns beside them.
- No sign that explains. The twelve signs of the atlas are all there are, and they hold names.
- No treasure half visible across a border: whatever tempts him is wholly on its own screen.
- No solid thing that looks like floor, and no floor that looks solid. The same picture is not solid here and open there
  (reeds are the exception that is left: most stand as a wall, a few let him through).
- Do not rename ids, and do not change `atlas.json` alone: an opening always belongs to two screens.

## Examples

`H10` in `south.ts` (a home in a village), `J10` in `south.ts` (a bare stage by the water), `K8` in `lake.ts` (stone and deep
water, with a scene), `D3` in `woods.ts` (a gate between two countries, with creatures).
