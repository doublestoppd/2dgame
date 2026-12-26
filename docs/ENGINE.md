# Engine and content contract

This is the reference for anyone (human or tool) adding content to Echoes of
Aldermere. Content is DATA: maps in `public/maps/*.json` (generated from
readable sources in `content-src/maps/*.ts`, editable afterwards in the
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
chest (item, big, hidden, phase, cond), pickup, relic (dungeon),
door (lock: key | boss | shutter | cond), switch (flag; hit it with melee,
wand shot or a spell), plate (flag; player or block holds it; latch; blockOnly = the hero's
weight does not count, only a block),
block (pushable; heavy = Telekinesis only), torch (flag set while ALL
torches sharing it are lit; timer), obstacle (kind + `weak` spell that
removes it; permanent unless respawn), turbine (Gale sets flag; timer),
conduit (Lightning sets flag; timer), mechanism (jet | blade | crusher hurts;
Frost freezes it 6 s and sets its flag meanwhile), patch (area whose terrain
and tile change while `cond` is true: bridges, drained water, phase-b
platforms...), raft (stand on it and cast Gale to sail across water / pits;
it returns to its mooring when the room is entered again, and to where the
hero boarded it after a fall off it),
enemy (kind = id in `src/content/enemies`; flag = permanent defeat;
dimensional = dungeon id, leaves when that region is restored), boss,
waystone, poi (map marker), fishing (table), rest (heal + checkpoint: dying on that map returns the hero to the rest point).

Common props on most types: `cond` (present only while true), `hidden: true`
(present only while Revelation is active: 6 s, 8 s cooldown), `phase: 'a' | 'b'` (present
only in that Rift phase; maps start in phase a; Rift toggles).

### Conditions

`flag:name` or bare `name`, `!term`, `spell:flame`, `dungeon:d01` (relic
collected), `boss:d01` (boss beaten), `tier:2` (tier unlocked), `relics>=3`,
`tiers>=1`, `crowns>=50`, `ring:id`, `item:id`, `quest:id=stage`, `phase:b`,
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
miniboss (boss entity WITHOUT `dungeon`, with `flag` and usually
`drop: 'spell:<id>'`, or guarding the spell chest), the spell chest
(`item: 'spell:<id>'`, big), the main boss (boss entity with `dungeon: 'd0N'`
and `flag: 'd0N.boss'`) that cannot be beaten without that spell, and a
`relic` entity (`dungeon: 'd0N'`) in or just past the boss room (it appears
when the boss falls). No heart reward from bosses.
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
`true` from `hit()` to cancel damage (armour); use `spell()` to react to the
required spell (e.g. set `a.d.open = g.time + 5`). Give every attack a
visible wind-up (>= 0.4 s). Draw with ASCII sprites: `defineSprite('boss:<id>',
palette, frame0, frame1...)` from `src/game/sprites.ts` (without a `draw()` hook the engine draws
`a.sprite` frame `a.frame` centred on the hitbox). IMPORTANT: if a boss defines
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

## Scripts (`src/content/scripts/*.json`)

`"id": [ [op, ...args], ... ]` - ops are documented at the top of
`src/game/script.ts`. Positions are tile coords or `"@markId"` /
`"@markId:dx:dy"` (an entity id on the current map; use spawns as stage
marks). An id that names a live actor (also `player` and `dog`) resolves to
the tile under that actor now, not where the map placed it; a dead boss
stays in the actor list, so `"@vaelkor:0:1"` is one tile below where he
fell. `["save"]` writes the save at once (other saves wait for the scene
to end). Dialogue: `["say", "Speaker", "Text with {hero} and {dog}."]`; write
normal case: it is drawn in a proportional upper/lower-case face and wrapped
by measured width (`dialogPages` in `script.ts`), 3 lines per page, broken
at sentence ends so a page never ends on a one-line orphan. A named
speaker gets a portrait (the hero, the dog, or the person of that name / id
on the map). Special ids run automatically: `intro`
(new game), `dog_talk` (talking to the dog), `boss_down_<d>`, `relic_<d>`,
`story_tier_<n>` (first time outdoors after finishing tier n). Text keys:
`ending_release`, `ending_union`, `credits` in `src/content/text`.

## World plan (shared ids: `content-src/lib/places.ts`)

`overworld` is 240 x 216 tiles = 24 x 24 planning cells of 10 x 9 tiles;
cell A1 is the top-left, e.g. K20 = column 10 (0-based), row 19 -> tiles
x 100..109, y 171..179. Start: `overworld` / `start` (outside the hero's
house, Willowbrook). The overworld provides spawns `from_d01`..`from_d08`,
`from_veil`, `at_<waystoneId>` (next to each waystone), `out_<interiorId>`
(outside each door), and stage marks for the intro (see places.ts).
Interiors and caves are separate maps with spawn `door`; their exit goes to
`overworld` / `out_<mapId>`.

## Interface layer (`src/game/uikit.ts`, `src/platform/hud.ts`, `src/game/ui.ts`)

The canvas backing store is `VIEW_W * UI_SCALE` x `VIEW_H * UI_SCALE`
(`UI_SCALE` = 2 in `src/core/config.ts`; `renderGame` sizes it). The world is
drawn at 160x144 off screen and enlarged by that whole factor; HUD, dialogue,
banners and menus are drawn over it on the finer grid. All UI code still
works in 160x144 GAME pixels (halves are allowed) through `Draw`:
`d.text(str, x, y, colour, { bold, size, align, outline, font: 'tiny' })`
draws the hi-res face (`font: 'tiny'` = the old 3x5 capitals); measure with
`measureText` / wrap with `wrapUiText` (`src/platform/pixelFont.ts`). Colours,
metrics, the framed `panel`, `plate`, `well` and the 16x16 hi-res `icon`s
live in `uikit.ts` (`THEME`): use them rather than new literals. Menu rows
and buttons register tap targets in `ui.hot` (>= 14 game px tall;
`tests/ui_font.test.ts` enforces it). For crisp text the page should size
the canvas so one game pixel is a multiple of `UI_SCALE` device pixels.

Render cost (`src/platform/render.ts`, `hud.ts`, `pixelFont.ts`): the three
tile layers are kept in buffers one tile larger than the view
(`drawLayerCached`: repainted when an animated tile in view ticks, scrolled
by one strip when the camera crosses a tile edge; output is pixel-identical
to `drawLayer`); the world buffer is not repainted while the simulation
stands still behind a menu; a UI string that stays on screen becomes one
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
- **`Game.noSpells()`** shows "You have no spells yet." when the wheel or Cast is pressed before the first spell.
- **Town banner**: `src/platform/place.ts` decides which place name the HUD shows (settlement names within 9 tiles of a town marker; no repeat of the name last announced). `g.banner` still receives the area name on every map entry.
- **Settings** are also stored outside the save under `eoa.settings.v1`.

## Added in the third fix round

- **Script `choice`** takes an optional fifth entry that says what Back (Pause, Dodge or Wand shot) does: a label to go to, `"end"` to end the talk, or `false` to forbid it. Without it Back picks the last option whose words plainly decline ("No", "Not now", "Let me think", "Leave", ...); a choice with no such option must be answered (`choiceCancel()` in `src/game/script.ts`; the open dialog carries `cancel`). Shop choices are generated with `"end"`. The touch deck shows BACK while `dialog.cancel` is set (`GameView.cancel`).
- **Boss bodies**: the hero is pushed out of a boss's core (`BOSS_BODY`, `Game.bossCore()` in `game.ts`). **`BossDef.body(a, g)`** returns false while the boss has nothing to bump into (under water, airborne, hidden, in the other world). Contact damage is separate and unchanged.
- **Door words**: a `cond` door says its own `text` (alias `message`) when it has one; otherwise `doorNeeds()` in `behaviors.ts` names whatever on the floor sets its flag and whether it is in this room.
- **Stuck blocks**: a light block that cannot be pushed any way and is not on a plate goes back to its map position when its room is entered (`blockStuck`, `resetStuckBlocks` in `player.ts`). Heavy blocks and blocks on plates never move.
- **Villagers** are a full tile wide; script `move` centres an actor by its own width.
- **Fishing**: `FISHING.baitWait`, `FISHING.handling` and `catchesPerMinute()` in `fishing.ts`.
- **Draw order** is the pure `sceneOrder()` in `src/platform/order.ts` (by the bottom of the hitbox).
- **Item icons**: `itemIcon()` / `ITEM_ART` in `uikit.ts` map an item id to `icon:item_<id>` (art in `src/platform/art/objects.ts`); unknown ids keep the parcel.
- **Touch sizes**: `TOUCH_ROW` (19 game px) for list rows on touch; `nameKeys()` is the one table for the name keyboard's layout and navigation; `placeMapNames()` places world-map names without overlap.
- **`rimmed(frame, key, rim)`** in `sprites.ts` gives an outline frame a pale edge (Veilkeeper and Betweenwalker out of phase, now drawn at full alpha).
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

## Music

Scores are text in `src/platform/audio/songs/*.ts` and `pieces/*.ts`; `src/platform/audio/README.md` explains the
notation, the layers and the tools. `src/platform/audio.ts` is the only door to the browser's audio.

Once a frame `main.ts` calls `musicDirector().step(game, dt)` and hands the answer to `audio.state()` and
`audio.sting()`. The director only looks at the game; nothing in the game calls it.

| What happens | What the music does |
|---|---|
| Region or settlement changes (a letter per 10 x 9 screen in `GRIDS`, or the map property `musicGrid`) | New piece on the next bar line, 1.2 s after the border; not in the middle of a fight |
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
