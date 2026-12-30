# Engine and content contract

This is the reference for anyone (human or tool) adding content to Echoes of
Aldermere. Content is DATA: maps in `public/maps/*.json` (generated from
readable sources in `content-src/maps/*.ts`, editable afterward in the
editor) and tables in `src/content/<folder>/*.json`. Code lives in `src/`.

## Layout

| Path | What |
|---|---|
| `src/core/` | Pure rules: map schema (`mapFormat.ts`), tiles (`tileset.ts`), entity types (`entityTypes.ts`), progression (`progression.ts`) |
| `src/game/` | Simulation: `game.ts` (Game), `behaviors.ts` (every entity type), `player.ts`, `spells.ts`, `script.ts` (cutscenes), `ui.ts`, `bosses/*.ts` |
| `src/platform/` | Browser: canvas art (`art.ts`), rendering, input, audio, storage |
| `src/content/<folder>/*.json` | Tables. Every file in a folder is merged; keys starting with `_` are ignored. Folders: `enemies looks scripts quests shops rings items spells fish text` |
| `content-src/lib/` | Map authoring helpers: `builder.ts` (MapBuilder), `dungeon.ts` (room DSL), `places.ts` (shared ids and coordinates) |
| `content-src/maps/*.ts` | One file per map or group; `export default () => GameMap | GameMap[]` |
| `tests/` | Vitest. `tests/helpers.ts` runs the simulation headless (`sim`, `shippedMaps`) |

Commands: `npm run build:maps` (regenerate `public/maps` + `index.json`; prints
validation issues), `npx tsc --noEmit`, `npx vitest run`, `npm run build`.

## Maps

Tiles are 16 px, the screen is 10 x 9 tiles (160 x 144). Layers: `ground`,
`objects`, `foreground` (drawn over the player). Each cell also has a TERRAIN
kind, derived from its tiles by `MapBuilder.done()` (override with
`b.terrain(x, y, kind)`): 0 floor, 1 solid, 2 deep water (swim), 3 shallows,
4 pit (fall: 1 damage, back to safe ground), 5 lava (2 damage), 6 poison water
(wade, hurts every second), 7 current (blocks until frozen), 8 ice.
Tile ids are listed in `src/core/tileset.ts` (themes: `<theme>_floor`,
`<theme>_floor2`, `<theme>_wall` for d01..d08, veil, cave, house, icecave).

Map properties: `dungeon: 'd03'` (makes it a dungeon map: keys, map, compass,
no dog), `music: '<track id>'`, `world: true` (overworld only: fog of war),
`quiet: true` (no name banner), `noDog: true`.

Rooms: on maps with `room` entities the camera stays inside the room the
player is in and slides between rooms; enemies of a room reset when it is
re-entered; `shutter` doors of a room stay shut while it has living enemies.
A `dark: true` room is only lit near the player and lit torches.

## Entity types (see `src/core/entityTypes.ts` for every field)

spawn, transition (targetMap, targetSpawn, cond, lockedText), room, sign,
npc (name, look, script | text, wander, cond), trigger (script, cond, once),
chest (item, big, hidden, cond), pickup, relic (dungeon, wall), wayring (dungeon, 2x2),
door (lock: key | boss | shutter | cond), switch (flag; hit it with melee,
wand shot or a spell), plate (flag; the hero, his echo, a stone guard or a block holds it; latch; blockOnly = the hero's
weight does not count, only a block),
block (pushable; heavy = Telekinesis only), torch (flag set while ALL
torches sharing it are lit; timer), obstacle (kind + `weak` spell that
removes it; permanent unless respawn), turbine (Gale sets flag; timer),
conduit (Lightning sets flag; timer), mechanism (jet | blade | crusher hurts;
Frost freezes it 6 s and sets its flag meanwhile), patch (area whose terrain
and tile change while `cond` is true: bridges, drained water...), bell (set;
all of a set struck in one strike, by two different hands; `cover` = condition that lifts its hood, shown by lines in the floor), stoneguard (slides on its rail level with
the echo, else the hero), raft (stand on it and cast Gale to sail across water / pits;
it returns to its mooring when the room is entered again, and to where the
hero boarded it after a fall off it),
enemy (kind = id in `src/content/enemies`; flag = permanent defeat;
dimensional = dungeon id, leaves when that region is restored), boss,
waystone, poi (map marker), fishing (table), rest (heal + checkpoint: dying on that map returns the hero to the rest point).

Common props on most types: `cond` (present only while true), `hidden: true`
(present only while Revelation is active: 6 s, 8 s cooldown).

**Echo** (`src/game/echo.ts`, one place for its rules): `g.echo` is the one echo he has left; it holds
plates, strikes with him and draws creatures. **Kept ways**: a `cond` door or patch with a `t.` flag gets
`kept.<map>.<entity id>` when he walks through it while the echo stands, or as soon as it opens with
`stays: true`, and is open from then on. Not while a block on a plate holds it open: that is the stone's
doing. An echo left on a raft is carried along; if Gale sends the raft off with nobody but the echo aboard,
it comes back when the echo goes. It has **health**: half of what he has at the cast, rounded up to a
half-heart (`echoHealth`). Whatever hurts him hurts it by the same amount, then nothing for a second; his
rings do nothing for it, his own blows and spells do nothing to it, and nothing moves it. Poison takes a
half-heart a second. At nothing it breaks (`breakEcho`; event `echo_gone` with kind `broken`) and the next
cast waits 2 s (`ECHO_HURT`). Two things break it at once: the stare of the Veilkeeper and the walls of
Vaelkor that were meant for it. How worn it looks: `echoWear`, 0 to 3; there is no bar and no number. SPELL pressed in a roll or while a blow throws the hero is remembered for
0.35 s (`SPELL_WAIT` in `player.ts`).

**Whatever hurts** (`src/game/harm.ts`): creatures, guardians and machines never call `g.hurt`. They call
`g.harm(half-hearts, from, shape)`, which asks for the hero and his echo alike: `inBox(x, y, w, h)`,
`inCircle(x, y, r)`, or a function `(b) => boolean` over the body `b` (`x, y, w, h`, its middle `cx, cy`, and
`b.echo`). Guardians have `touch(g, x, y, w, h, dmg)` for a box. Both answer true when they met the hero.
An attack that lasts (a ring, a dash, a line of blows) and hurts once gives its memory as a fourth argument,
`g.harm(1, from, shape, a.d)`, after `fresh(a.d)` at its start: `d.got` is the mark for him, `d.gotEcho` the one for
his echo, so that whoever is met second is not spared. A blow of 0 (a push, a hold) hurts nobody and only answers.
Shots (`g.shoot`) are seen to by the engine and stop at whichever they meet. `mark(a, g)` and `aim(a, g)` say
whom a creature goes for; they never decide who is hurt. `tests/echo_harm.test.ts` reads the sources and
fails when anybody else calls `g.hurt`.

### Conditions

`flag:name` or bare `name`, `!term`, `spell:flame`, `dungeon:d01` (relic
collected), `boss:d01` (boss beaten), `tier:2` (tier unlocked), `relics>=3`,
`tiers>=1`, `crowns>=50`, `ring:id`, `item:id`, `quest:id=stage`,
`is:revealed`, `is:finale`, `is:wand`. `,` = AND, `|` = OR.

### Flags

Flags starting with `t.` are temporary (cleared when the map is entered);
everything else is saved forever. Use `t.` flags for puzzle state that should
reset and permanent flags for progress. Automatic permanent flags:
`got.<map>.<entity>` (chest/pickup taken), `open.<map>.<door>`,
`gone.<map>.<obstacle>`, `vis.<map>.<room>`, `ws.<waystone>`, `bosskey.<d>`,
`dmap.<d>`, `compass.<d>`, `restored.<d>` (boss beaten, rift closed),
`has_wand`, `dog_away`, `seen.story_tier_<n>`.
Prefix your own permanent flags with your area id (`d03.lift_on`).

### Item specs (chest `item`, script `give`, shop stock, boss `drop`)

`key`, `bosskey`, `map`, `compass` (for the current dungeon), `crowns:N`,
`fragment` (4 = one heart), `ring:<id>`, `spell:<id>`, `item:<id>[:n]`, `heal:N`.

## Dungeon rules (design section 5)

Each dungeon `d0N`: floors are maps `d0N_f1`, `d0N_f2`...; `d0N_f1` has spawn
`entrance` and an exit transition to `overworld` / `from_d0N`. It must contain:
small keys + `key` doors, `bosskey` + `boss` door, `map`, `compass`, a
miniboss (boss entity WITHOUT `dungeon`, with `flag`), in its room the
`tablet` that gives the spell (set with `tablet()`, content-src/lib/tablet.ts:
asleep until the miniboss's flag is set, then it waits, glowing, until it is
touched; src/game/tablet.ts. Only if the sign is outside the picture does the camera
lean over to it, for 1.6 s, and never once he is in another room. The gift is a
script of 3 to 5 s, then the event `tabletgive` and the spell's card; the scenes:
src/platform/fx/tablet/README.md), the main boss (boss entity with `dungeon: 'd0N'`
and `flag: 'd0N.boss'`) that cannot be beaten without that spell, and a
`relic` entity (`dungeon: 'd0N'`, `wall`) and a `wayring` in the boss room, both
set with `bossEnd()` (content-src/lib/bossend.ts). The stone hangs sealed from the
start; the seal breaks when the boss falls; the touched stone goes into the wand,
the gateway shuts (flag `restored.d0N`, event `gateway`) and the ring leads out
(src/game/bossend.ts). The gateway is a standing ring of stone in the wall behind the
seal (`gateAt`, `gateside:`/`gatefront:` in `art/seal.ts`): open and violet until
`shutGateway`, empty afterward. In the same frame come the flag and the event
(`kind` = dungeon id, `x`/`y` = where the seal hung); `gateShut(g, d)` asks for the
state. `bossDefeated` says only that the guardian is down (the music goes by that).
What the first two do to the land (`healed_d01`, `healed_d02`) plays outside, first
thing in `after_d01` and `story_tier_1`. No heart reward from bosses.
Logic rules: never require the sibling spell of the same tier or any later
spell; earlier tiers' spells MAY be required; the dungeon must be solvable
with no rings and 3 hearts; keys must work in any order of door opening (no
key behind a door that could have consumed the key needed to reach it);
every one-way drop needs a way back; state that can strand the player must
be `t.` (resets on re-entry). The player can always leave and come back.
Teach the new spell in a safe room right after it is won, then combine it.

Boss code: one file `src/game/bosses/<id>.ts` calling `registerBoss(id, def)`
(see `src/game/bossapi.ts`: `aim`, `ringShots`, `go`, `touch`). The engine
does the health bar, music, defeat, rift closure and relic. The boss is an
Actor: use `a.state`, `a.t` (seconds in state), `a.d` (scratch). Return
`true` from `hit()` to cancel damage (armor); use `spell()` to react to the
required spell (e.g. set `a.d.open = g.time + 5`). Give every attack a
visible wind-up (>= 0.4 s). Draw with ASCII sprites: `defineSprite('boss:<id>',
palette, frame0, frame1...)` from `src/game/sprites.ts` (without a `draw()` hook the engine draws
`a.sprite` frame `a.frame` centered on the hitbox). IMPORTANT: if a boss defines
`draw()`, that hook REPLACES the default drawing - it must draw the body itself
(`d.sprite(a.sprite, a.frame, x, y, { flash: a.flash > 0 })`) as well as any extras.
Enemy sprites are generated from `body` + `colors` (see `EnemyDef` in
`src/game/types.ts`); bodies: blob crawler floater plant knight bat mite wisp
golem fish serpent eye shade beetle spider crystal turret.
Bosses may spawn minions: `g.spawn('enemy', x, y, { kind })`.

### Safety windows

Entering a map gives the hero 1.5 s in which nothing can hurt him
(`p.grace`, no blinking; room changes inside a map do not give it). A hit
cannot knock him onto a transition tile. After a fall into a pit he cannot
move for 0.35 s, cannot be hurt for 1 s, and comes back a little way from
the edge.

### Doors between rooms

A doorway is two cells deep, one in the wall of each room, and a door stands
in one of them. `doorbacks()` in `game.ts` puts an actor `doorback` (id
`<door>~back`, `twin` = the door) in the other, so the door is drawn, solid
and usable from both rooms. Count or search doors by type `door`, never by
position. A `cond` door that waits for several flags shows a lamp for each
(`doorLamps` in `looks.ts`); a spell of the right kind on the door itself
makes it flicker and sends sparks back along the wire, but opens nothing.

### Where a defeat leads

Rest point on that map, else `save.spawn`: the door he came in by, or
outdoors the last waystone (within 9 tiles) or dungeon entrance (within 4)
he passed on the same screen (past its border there may be a gate he has not opened yet;
`updateHaven` in `game.ts`). A lit waystone also heals.

## Scripts (`src/content/scripts/*.json`)

`"id": [ [op, ...args], ... ]` - ops are documented at the top of
`src/game/script.ts`. Positions are tile coords or `"@markId"` /
`"@markId:dx:dy"` (an entity id on the current map; use spawns as stage
marks). An id that names a live actor (also `player` and `dog`) resolves to
the tile under that actor now, not where the map placed it; a dead boss
stays in the actor list, so `"@vaelkor:0:1"` is one tile below where he
fell. `["save"]` writes the save at once (other saves wait for the scene
to end). Dialogue: `["say", "Speaker", "Text with {hero} and {dog}."]` (`{way}` becomes which way the goal is from here, "northeast of here"); write
normal case: it is drawn in a proportional upper/lower-case face and wrapped
by measured width (`dialogPages` in `script.ts`), 3 lines per page, broken
at sentence ends so a page never ends on a one-line orphan. A named
speaker gets a portrait (the hero, the dog, or the person of that name / id
on the map). Special ids run automatically:
`opening_1` ... `opening_7` (new game, see below), `dog_talk` (talking to the dog), `boss_down_<d>`, `relic_<d>`,
`after_<d>` and `story_tier_<n>` (first time outdoors after a dungeon, or after finishing tier n), `flame_out` (out of the Sanctuary with the fire but not the stone), `nudge_1` ... `nudge_4` (`src/game/nudge.ts`). The text of the
credits is in `src/content/text`.

**The opening** (`src/game/opening.ts`) is on while the flag `op.on` is set;
only a real new game sets it. The module picks the scene, runs the first fight and ends in `settle`, which leaves the same
state whether the opening was played or skipped; a skip then plays
`opening_skipped`, a short talk that tells what was missed. While the opening
is on, deep water is a wall for the hero (`terrainBlocks` in `game.ts`), and
the dog runs ahead along `DOG_WAY` instead of following (`lead` in
`dog.ts`). Nothing in the code keeps the hero in the village: things with the
condition `op.on,!has_wand` stand in the ways out (sheep, a cart, a goose, a
sail; `content-src/world/regions/south.ts`), and thorns close the cove during
the fight. `openingAllows` only says which screens belong to the opening, and
`tests/stubborn.test.ts` holds the map to it by flood fill.
**When he does not come** (`src/game/morning.ts`): after `PATIENCE` seconds out
of doors the old man walks to him, and `meet` looks for four free tiles near the
hero and puts them in `Game.marks`, which win over the marks of the map while
`opening_3` runs. The dog fetches him (`fetchHero` in `dog.ts`). Flags named
`op.*` are wiped by `settle`, so anything that only matters that morning
(who has said what, who has lost how often) belongs in one.
**Critters** (`src/game/critters.ts`, entity type `critter`): small things that
notice the hero, one `kind` each. `content-src/world/life.ts` strews them over
the screens. Two families live by themselves, on their own seeded dice:
*grazers* (`src/core/grazers.ts`, `src/game/grazers.ts`: sheep, hens, ducks)
wander a patch of ground or water, and *perchers* (`src/core/perchers.ts`,
`src/game/perchers.ts`: seals, gulls, herons, sitting hens) keep to one spot.
Nobody is ever shut in by one: whoever walks at a sheep, with short taps too,
makes her step aside or is let through, and the small ones are never solid.
A new animal is a kind, a line in `MANNERS` and a painter; the head of
`src/game/grazers.ts` says how. They are placed in the region files with
`add: [['critter', name, x, y, { kind }]]`. `spot` is invisible and only runs its `script`. Conditions may
also ask `near:<place>` (within two screens of `poi_<place>`) and `in:veil`.
`["calm"]` clears enemies near the hero before a scene out in the
world. Figures in a scene act with
`["pose", id, name, beats?]` (`src/platform/art/poses.ts`), `go` / `arrive`,
`pan`, `prop`, `fly` and `caption`; `["box", "top"]` keeps the text at the top
while what matters happens low in the picture. All are listed at the top of `script.ts`.
**The main goal** (`src/game/goals.ts`) is worked out from the state of the
game and never stored: it is the first row of the quest log, the Goal arrow
on the world map and the notice when it changes. **Control prompts**
(`src/game/tips.ts`) show a button until it has been used once; Talk, Look
and Open are counted per kind of thing (`tip.use.<type>`). Prompts that can
wait (cast, wheel, dodge, shot) step aside after 7 s and come back 40 s later.
In the first fight a prompt returns when no blow has landed for 5 s.

**What turns and flaps** is only a picture and costs the game nothing: the map
tile holds the part that stands still, and the moving part is laid over it from
kept pictures. `src/platform/mills.ts` turns the sails of the windmill,
`src/platform/stirring.ts` everything else (washing, flags, gears, fires, the
winding wheel, which runs only once `restored.d03` is set). The gusts are the
ones that bend the grass (`windAt`).

**New versions** (`src/platform/fresh.ts`): when the page comes back from the
background, and every ten minutes on the title screen, it asks for its own
`index.html` past the cache and compares the names of the built files and the
stamp of the maps (`<meta name="maps">`, from `vite.config.ts`). A newer one is
taken by loading the page again: at once on the title screen; in play only
within 5 s of coming back, when `calm` in `src/game/resume.ts` finds nothing
going on, no loot on the ground and no other tab has saved meanwhile. The game is saved first, and
a note in `sessionStorage` puts the hero back where he stood, with his last
resting place. It never loads on an answer older than 3 s (without a net the
running game would be lost), gives a question up after 10 s, never tries a
version twice in one tab and loads itself at most once in 5 minutes. Not in
`npm run dev`, not in a playtest.

## World plan (shared ids: `content-src/lib/places.ts`)

`overworld` is 160 x 108 tiles = 16 x 12 screens of 10 x 9 tiles (columns A to
P, rows 1 to 12; 167 are used). A screen is exactly the view: the camera holds
on it and slides to the next (`src/core/world.ts`, map property `screens`, one
region digit per screen, '.' for none). Screen H10 = column 7, row 9 (from 0) ->
tiles x 70..79, y 81..89. Start: `overworld` / `start`, outside the hero's
house on H10. The overworld provides spawns `from_d01`..`from_d08`,
`from_veil`, `at_<waystoneId>` (next to each waystone), `out_<interiorId>`
(outside each door), and stage marks for the intro (see places.ts).
Interiors and caves are separate maps with spawn `door`; their exit goes to
`overworld` / `out_<mapId>`.

The screens are written in `content-src/world/regions/*.ts` (nine rows of ten
characters each, plus stamps and lists); `content-src/world/atlas.json` says
which edges are open, which gate stands where and which ids each screen holds,
and the builder checks both against each other. How to write one:
`content-src/world/README.md`. Look at the result with
`npx tsx scripts/preview.ts <region|screen ids|all>`.

What outdoors differs from a dungeon:
- **Deep water** is a wall until `has_vest` (the cork vest, from Harbormaster
  Jo after dungeon 1). `Game.canSwim`; it holds on every map. Fast water
  (`current`) throws a hero who leans on it back, with the vest too.
- **Dungeon 2 comes after dungeon 1** (`after` in `dungeons.json`); every other
  pair is still free in its order.
- **Creatures** belong to a screen and start afresh on every visit.
- **Creatures made of moves**: every ordinary creature. Rows in `src/content/enemies`, rules and parts in `src/game/foes/` (its README is the manual), pictures and sounds in the `foes` folders of `src/platform/art` and `src/platform/audio`. They take turns, stand apart, and leave a swimmer in peace unless they swim or fly themselves.
- **Gates** (`obstacle`) may be many tiles large; one spell clears the whole.
  The way is free at once; the picture goes tile by tile from where the hero
  stands (`spent` actors, drawn by `src/platform/gates.ts`) and leaves a mark
  (`gate:scorch`, `gate:stubble`), also on later visits. `brush` is cut by the
  wand itself. A `patch` with `falls: true` comes down with a crash.
- **Cliffs**: the lowest cell of a cliff is its face, every cell behind it is
  drawn as flat top (`CLIFF_TOP`, `cliffTop()` in `art/tiles.ts`).
- **Landmarks**: large pictures cut into tiles, `LANDMARKS` in
  `src/core/tileset.ts`, painted in `art/landmarks.ts`, placed with
  `landmark(id, x, y, mask)`. Signs on the world map: `SIGHTS` in
  `content-src/world/catalog.ts` (a `poi` with `mark`).
- **Treasures**: an item with `effect` and `value` helps while it is carried;
  `Game.ring(effect)` adds it to the rings that are worn. Extra keys: `nose`
  (px farther the dog smells), `glow` (px of light in the dark), `spyglass`.
- **How the dog moves**: `dog.ts` decides what he wants, `dogwalk.ts` moves him.
  Every mode (following, leading, a mark in a scene) goes through `walk` there;
  never write to his `x` / `y`. `putDog` is for places nobody sees change.
  He goes round the hero (`round`), stops beside him rather than above him
  (`HEEL`), and with an enemy near he stands behind the hero and growls
  (`onGuard`). No picture of him lasts less than `GAIT.picture` seconds
  (`dogPicture`). In a scene his tail is still unless the script holds a pose.
  `tests/dog_motion.test.ts` checks him frame by frame.
- **The dog** points at buried things and wonders ("?") at `hidden` ones that
  only Revelation shows.

## Interface layer (`src/game/uikit.ts`, `src/platform/hud.ts`, `src/game/ui.ts`)

The canvas backing store is `VIEW_W * UI_SCALE` x `VIEW_H * UI_SCALE`
(`UI_SCALE` = 2 in `src/core/config.ts`; `renderGame` sizes it). The world is
drawn at 160x144 off screen and enlarged by that whole factor; HUD, dialogue,
banners and menus are drawn over it on the finer grid. All UI code still
works in 160x144 GAME pixels (halves are allowed) through `Draw`:
`d.text(str, x, y, color, { bold, size, align, outline, font: 'tiny' })`
draws the hi-res face (`font: 'tiny'` = the old 3x5 capitals); measure with
`measureText` / wrap with `wrapUiText` (`src/platform/pixelFont.ts`). Colors,
metrics, the framed `panel`, `plate`, `well` and the 16x16 hi-res `icon`s
live in `uikit.ts` (`THEME`): use them rather than new literals. Menu rows
and buttons register tap targets in `ui.hot` (>= 14 game px tall;
`tests/ui_font.test.ts` enforces it). For crisp text the page should size
the canvas so one game pixel is a multiple of `UI_SCALE` device pixels.

Render cost (`src/platform/render.ts`, `plates.ts`, `ahead.ts`, `redraw.ts`,
`hud.ts`, `pixelFont.ts`): the tile layers are kept as plates, one 160x144
picture for each screen and layer (14 screens at most); a step of the water
lays anew only the cells that move (output is pixel-identical to `drawLayer`).
`prepareAll` in `ahead.ts` makes ready what he will see next, in the time a
frame leaves over: first the corruption of the screens round him (the picture
waits for it at an edge), then their tiles and those behind the nearest door;
what is not ready is painted cell by cell as it slides into view. Whoever keeps
large pictures registers with `onLost` (`lost.ts`): a phone may throw them away
in the background, and then they are painted again, or the page is loaded anew
if the tiles are gone too. The world buffer is not repainted
while the simulation stands still behind a menu, and a menu page only when one
of its strokes changes (`Notes`); nothing is stepped or drawn while the page
is hidden. `node scripts/speed.mjs` (after a build) measures all this on a
slowed processor, compares pictures and counts memory; `tests/speed.test.ts`
guards the causes by counting. In the text of the interface a UI string that stays on screen becomes one
strip after four frames; `Draw.cached` (optional, interface layer only)
keeps a busy picture such as the world-map grid until its key changes. Maps
must therefore not have their tile layers edited while the game runs: use
`g.patch` / patch entities as before. While the touch deck is on screen the
HUD leaves out its spell slot (`setDeckShowsSpell`): the deck's SPELL button
shows the same icon and cooldown.

## Added after the playtest round

- **Enemy `slam`** (`EnemyDef`): damage of a heavy enemy's slam; defaults to `dmg`.
- **Boss `ownCap`** (`BossDef`): `true` for a boss that limits its own damage per opening; the engine's limit (`BOSS_TUNE` in `game.ts`, `Game.bossCap()`, `Game.bossBraced()`) then leaves it alone.
- **Boss `leave`** (`BossDef`): called when the hero leaves the boss's room alive; Vaelkor uses it to reset the fight.
- **Fish `quest`** (`fish.json`): the quest id that wants this fish; see `src/game/fishing.ts` for the bad-luck cap. The fishing screen in `ui.ts` only shows what `biteDelay()` and `landFish()` decide.
- **Script `give`** takes an optional fourth entry, the giver's name: `["give", "crowns:25", "flag", "Elder Maren"]` announces "Elder Maren gave you 25 crowns." (`Game.grant(spec, flag, giver)`). The towns generator adds it for every gift that follows a villager's line.
- **Script `choice`** takes an optional fourth entry, the name shown on the name plate: `["choice", "What will it be?", [["Buy", "buy"], ["Talk", "talk"]], "Marta"]`.
- **`Game.dropSpot(x, y)`** moves an enemy's drop to the nearest floor of the same room (up to `DROP_REACH` tiles away) when it would land in water, a pit or lava.
- **`Game.noSpells()`** shows "You don't know any spells yet." when the wheel or Cast is pressed before the first spell.
- **Town banner**: `src/platform/place.ts` decides which place name the HUD shows (settlement names within 9 tiles of a town marker; no repeat of the name last announced). `g.banner` still receives the area name on every map entry.
- **Settings** are also stored outside the save under `eoa.settings.v1`.

## Added in the third fix round

- **Script `choice`** takes an optional fifth entry that says what Back (Pause, Dodge or Wand shot) does: a label to go to, `"end"` to end the talk, or `false` to forbid it. Without it Back picks the last option whose words plainly decline ("No", "Not now", "Let me think", "Leave", ...); a choice with no such option must be answered (`choiceCancel()` in `src/game/script.ts`; the open dialog carries `cancel`). Shop choices are generated with `"end"`. The touch deck shows BACK while `dialog.cancel` is set (`GameView.cancel`).
- **Script `choice`** takes an optional sixth entry, `"small"`: a short question by itself in one small box, its answers under it, in the half of the picture where the hero is not (`way_out`). Drawing and tapping pass `dialog.small` to `dialogLayout`.
- **Cutscene cameras** (`pan`, `cam`, `bossend`) stay within the room in a dungeon, as in play (`holdOnScreen` in `game.ts`).
- **Boss bodies**: the hero is pushed out of a boss's core (`BOSS_BODY`, `Game.bossCore()` in `game.ts`). **`BossDef.body(a, g)`** returns false while the boss has nothing to bump into (under water, airborne, hidden). Contact damage is separate and unchanged.
- **Door words**: a `cond` door says its own `text` (alias `message`) when it has one, otherwise only "It won't open." (`SHUT`). What opens it is on its picture: `doorSprite()` in `looks.ts` finds the device that sets its flag, on this floor or another.
- **Looks** (`looks.ts`): the frame of every puzzle thing from its state: at rest, working, in its last two seconds (`WARN`), shivering from a wrong blow (`a.d.wob`). Pure, so tests can ask `lookOf(actor, game)`.
- **Answers**: `answer()` in `behaviors.ts` is what a thing does when the wrong spell or the wand hits it (clank, steam, or a few motes in the color of the spell it waits for). A plain wall does nothing.
- **Wires** (`wires.ts`): drawn from each `conduit` to every door, patch or transition whose `cond` names its flag. Worked out on entering a map; `_floor2` tiles are followed where there are any.
- **Chains** (`g.chains`, same code): drawn from each `mechanism` with a `flag` to every such door, so that the machine is seen to hold it shut. Frost runs along it. A door that waits for a machine and a coil carries both emblems, and each lights for itself.
- **Cues** (`cues.ts`): when a flag opens something out of view in the same room the camera looks there (0.9 s, once per thing, never with enemies about; any action button cuts it short). In another room the edge of the screen glows on that side.
- **`lesson`** entity and script op (`lesson.ts`): after a new spell the wand casts it once by itself. In the map, `lesson` marks where the hero stands and which way he faces, with the example in front of him; without one a temporary example rises near him. Interact, Pause or an attack cuts it short.
- **`mark`** entity: floor marks to look at only. In map sources `b.gaps([[nearX, nearY, farX, farY]])` sets the twin marks of a Blink gap.
- **Hints** (`src/content/hints/hints.json`: map id -> room id, or "0" -> [nudge, answer]): the HINT row of the pause menu, shown only where there is an entry.
- **Signs in fights**: `g.pop(x, y, 'text', color, 'GUARD')` draws a picture, not the word (`signOf` in `render.ts`): turned away, wrong idea, or open.
- **Stuck blocks**: a light block that can no longer be pushed to a plate still waiting for a weight goes back to its map position when its room is entered (`resetStuckBlocks` in `player.ts`). The player watches it wait, sink, and rise (`d.back`, `BACK` in `looks.ts`): it is solid where it is seen, no spell or shoulder moves it meanwhile, and it waits below while somebody stands on its place. A loose block that lies on another's place goes home too. Blocks on plates stay, heavy blocks never reset, and neither do blocks in rooms without a plate: give such a room no way to shut the hero in (`tests/teach_blocks.test.ts` plays every push).
- **Pushing** (`layHands` in `player.ts`): on the first frame of contact the block gives a pixel (`d.lean*`) or, when it cannot go, knocks (`d.knock*`); it slides after `PUSH_TIME`. `p.push` holds what he leans on (the `hero:push` pose). A pushed block never enters a doorway or the tile in front of one (`doorway()`: a gap in the room's edge, or anything with a `transition` on it), and a lifted or drawn one never comes to rest there. Event `push`, kind `gives`, `stuck` or `heavy`; `sink` when a block goes `down` or comes `up`.
- **Lines** (`g.lines`, `buildLines`): the groove from a plate, crystal (`switch`), torch or wind wheel (`turbine`) to all it works; `_floor2` tiles are followed. Those of crystals, torches and wheels stay in their room and may end on the bare spot of a chest that is not there yet. Over pits, water and lava the line is a rail; it runs on under fog, roots and bridges, and is not drawn where a patch lies on it (`covered`). The light runs at `LINE_SPEED`, and a door waits for it (`lineRuns`), both ways; bridges do not wait. Where a door needs several things at once their lines meet, and no light passes the meeting point (`joint`) until all of them have power. The light of anything on a timer draws back along the line as the time runs out; once the lasting flag is set, its torches burn on. A plate with no way for a line gets `leaps`: the effect throws the light across. Sends `wire` events of kind `line`.
- **Touch** (`feel()` in `behaviors.ts`): whoever leans on a solid thing or puts a hand to it gets an answer in that frame. `touch(a, g)` of a behavior returns its sound (empty = nothing to feel); the event `feel` draws the rest (`fx/effects/touch.ts`). Leaning on a locked door with the key in hand opens it (`leanOn` in `player.ts`), and the use button takes the one chest, crystal or sign he touches with his shoulder.
- **Puddles** (`_` in dungeon rows): a floor tile of its theme (`d03_pond`) he can stand in and a block cannot rest in.
- **Backs of doors** (`fromBehind` in `looks.ts`): seen from the side that has nothing to open it, a `cond` door shows plain braces (`door:back`) instead of its emblem.
- **`bound`** entity (`for` = a chest with a `cond`): iron chains around the chest that waits. One breaks with every flag of its `cond`; no spell touches them, and a blow or a hand on them sends a glint to every keeper that still stands.
- **Second waves**: an enemy with a `cond` stays out until that flag is set, then comes up out of the floor. Use it to show one creature, or one device, alone first. The flag must be set by something in the same room that is there from the start (`tests/teach_rest.test.ts`); a shutter does not open in between.
- **Scuffs** (`g.scuffs`, `markScuffs`): worn tracks beside every light block, all the way where one straight push ends on a plate.
- **Villagers** are a full tile wide; script `move` centers an actor by its own width.
- **Fishing**: `FISHING.baitWait`, `FISHING.handling` and `catchesPerMinute()` in `fishing.ts`.
- **Draw order** is the pure `sceneOrder()` in `src/platform/order.ts` (by the bottom of the hitbox).
- **Item icons**: `itemIcon()` / `ITEM_ART` in `uikit.ts` map an item id to `icon:item_<id>` (art in `src/platform/art/objects.ts`); unknown ids keep the parcel.
- **Touch sizes**: `TOUCH_ROW` (19 game px) for list rows on touch; `nameKeys()` is the one table for the name keyboard's layout and navigation; `placeMapNames()` places world-map names without overlap.
- **`rimmed(frame, key, rim)`** in `sprites.ts` gives an outline frame a pale edge.
- **Name plate on a choice**: `dialogLayout(named, ...)` lifts the options by `NAME_PLATE_RISE` when the choice has a speaker; drawing and tapping must pass the same `named`.

## Added in the fourth fix round

- **`BossDef.rooted`**: the boss never gives way. Without it a boss backs off (`Game.backOff()`) from a hero it has pinned, staying in its room. Solid bosses never move.
- **`inView(a, g)`** in `bossapi.ts`: is the boss's whole body on the hero's screen? In a room larger than one screen do not begin an attack while it is false, unless the warning is drawn around the hero.
- **Scenes and bosses**: no trigger in a boss's room starts a scene while that boss is awake (`Game.sceneWaiting()`, `triggerReady()`); the scene waits for the next visit. A boss sleeps on while a scene is waiting and it is out of view.
- **`specIcon(spec)`** in `data.ts` gives the picture of an item spec (`heal:2` is a heart, not a bottle).
- **`wheelWorks()`** in `touchLayout.ts` says whether the WHEEL key does anything now; the deck dims it otherwise.
- **`a.frozen` on any actor** is drawn as ice (a boss's parts included), and `a.d.tele` does not blink while it is above 0.
- **Script `["fx", "light", x, y, color]`** leaves a light rising over a spot for a few seconds, long enough to be seen behind a text box. Use `"@dog"` or `"@player"` for the live position.
- **`Game.loadGame`** resumes the ending by itself when `veil.stabilised` is set and `ending_seen` is not.
- **Vaelkor's ward**: `lockWard()` shuts it, `attackDone()` counts his attacks; a new attack must end through `attackDone()`.
- In a boss fight `sceneOrder()` always draws the dog behind the hero.

## Special effects (`src/game/fx/`, `src/platform/fx/`)

How to write one: `src/platform/fx/README.md`. What the rest of the engine has to know:

- **The game tells, effects draw.** `g.emit(name, x, y, more)` puts an event in `g.events` (null while nobody listens: tests, solvers). Emit only inside `Game.update`: an event made between two frames is dropped.
- **Nothing drawn changes the game**, with one exception: `g.feel` holds hit-stop, slow time and the knock of the camera, in fixed numbers of frames (`FEEL` in `fx/feel.ts`). `Game.frame` gets a `dt` of 0 or less than usual then. Longer stops break the solvers.
- **Danger has one look**: the red rim of `fx/danger.ts`, on whoever has `a.d.tele === true`, on a guardian that is gathering (`gathering()` in `combat/guards.ts`), and on every enemy shot, drawn over light and effects. Nothing else may be outlined in red.
- **A mote kind or sprite that starts with `~`** is the old picture of something an effect has replaced. It is still made (the dice fall the same) and drawn only with effects off.
- **Light** of a region, a lamp tile or an hour is in `ambience.ts`: `AIR`, `TILE_LIGHT`, `MOODS`, `setMood()`.
- **Quality** steps down by itself when effects take over 1.6 ms a frame, and up after a long calm; a step that proves too dear twice is tried again only after six calm minutes, then twelve, and so on. `node scripts/fxstress.mjs` measures, `node scripts/fxstrip.mjs <dir> <scenes>` makes filmstrips, `/fxcheck.html` plays the scenes.
- **After a guardian** the story waits (`FEEL.bossDown.hush`), then `boss_down_<dungeon>` runs. For a dungeon that is the breaking of the seal (`bossend.ts`); the gateway shuts later, with the stone in the wand. Limbs of a guardian (actors without an entity) get `a.d.fell`, the time of its fall, and may draw their own end from it (the Maw's tentacles sink).
- **Sound** for a moment only the picture knows (a guardian breaking after its silence): `fx.sound(id)`.

## Music

Scores are text in `src/platform/audio/songs/*.ts` and `pieces/*.ts`; `src/platform/audio/README.md` explains the
notation, the layers and the tools. `src/platform/audio.ts` is the only door to the browser's audio.

Once a frame `main.ts` calls `musicDirector().step(game, dt)` and hands the answer to `audio.state()` and
`audio.sting()`. The director only looks at the game; nothing in the game calls it.

| What happens | What the music does |
|---|---|
| Region or settlement changes (a letter per 10 x 9 screen in `GRID`, or the map property `musicGrid`) | New piece on the next bar line, 1.2 s after the border; not in the middle of a fight |
| An enemy within its sight | `danger` layer at once; gone 3 s after the last one |
| Nobody hostile for 9 s; in a village, standing still for 8 s | `calm` |
| Little health | Darker and thinner, no alarm |
| House, menu, water, spoken line | Muffled, or turned down |
| Dungeon | Layers `p1` to `p4`: some rooms, map or compass, its spell, the big key; `hush` before the guardian |
| Guardian | Its piece from `BOSS_PIECE`; new form at two thirds and one third of its health; last blow, silence, fanfare |
| New spell | Fanfare, then `wonder` (29 s, or until danger or the next map) |
| Something found | `sting_heart`, `_keepsake`, `_stone`, `_item` (map, compass, ring, big key, things no shop sells), `_secret`, `_quest`, `_catch`, `_swap` |
| Fishing | Its own tune, wide awake on a bite |
| Coming back within 4 minutes | The piece goes on where it was left |

Scripts: `["music", id]` plays any piece of `catalog.ts`; `["music", "none"]` is silence; `field`, `town` or `overworld` on
the overworld mean "the music of this place". `boss` or `battle` with no guardian about is the breach. When a script is
over, its silence lasts 18 s more and a piece that plays once 12 s, then the place has its music back. Scenes that name no
music can get some in `src/game/musicScenes.ts`. Effects named `secret` and `swap` (`g.sfx.push('secret')`) are played as fanfares.

Music volume 0 leaves the air of the place (wind, water, birds), which follows the volume of the effects.
`__eoa.audio.now()` in the console tells what is playing and why.
