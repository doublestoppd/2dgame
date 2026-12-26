# Known issues and continuation checklist

Nothing here blocks finishing the game in the automated playthrough, but
none of it has been judged by a human player yet. Items fixed after the
two playtest rounds are listed in `docs/TEST_REPORT.md`, not here.

## Not verified
- No human playthrough. Two playtest rounds were done by automated players driving the built game in a browser, slice by slice (the second round covered the phone and the menus / saves / editor). They found real problems, but that is not a person playing from start to end.
- Every tuning change made after those rounds (`docs/DECISIONS.md`, section 13) was checked by headless tests and one browser smoke run with a bot. Nobody has felt whether late-game damage, boss length or fishing income are now right.
- Real devices: iOS Safari, Android Chrome, Firefox, physical gamepads. The fix for accidental page zoom on phones is untested on a real phone. The touch-shell changes of the last round (dimmed WHEEL icon, landscape captions, two-tap buying, pause on rotation, settings sheet closing) were seen only in one emulated 390 x 844 session; landscape and rotation were not exercised there.
- The music and sound mix have never been listened to.
- Resuming the finale from a save written right after the final boss falls.

## Gameplay rough edges
- Telekinesis can pull a block one cell short depending on where the hero stands; a second cast finishes it (`src/game/spells.ts`).
- A block pushed into a bad spot is reset by leaving the floor and coming back. (A raft returns to its mooring when its room is entered again.) The Counterweight Room block can still be pushed into a dead corner.
- A chest directly behind an open doorway cell cannot be opened because the door takes the interact; maps avoid that layout.
- d03's miniboss is slow to beat (about 75 s for a perfect player) compared with its boss, and the new limit per opening does not make it shorter.
- Boss rooms larger than one screen (d01, d03) can start an attack off screen if the player retreats to a far corner. (Fixed for Vaelkor only.)
- No enemy or boss is solid: the hero can walk through them (and take contact damage), and a miniboss's health bar can sit under its sprite.
- The empty relic pedestal is visible before the boss falls.
- Dungeon creatures stay after a region is restored; only the overworld's rift creatures and corruption leave.
- Three dungeons sit very close to a town (d01 Leafhollow, d05 Sunwell, d06 Reedbank); rift creatures can chase a player to the town edge.
- The door safety on map entry does not cover room changes: the Hall 3 ghost and the Hall of Echoes guards are still close to their doors.
- The Glass Warren has no checkpoint at the boss door.
- World-map markers ignore the `cond` of a map marker in some cases (the Breach marker).
- Dungeon fronts on the overworld are plain slabs of the dungeon wall tile.
- The flag `d06.lore_merge` (reading the two-souls inscription) and `dog_plain` (Release ending) are set but nothing else reacts to them.
- The Mossy Hollow cannot be reached on foot from Leafhollow, only by swimming the river; the villager, the quest log and a signpost say so.

## Tuned after the playtest rounds, not yet judged by a person
The numbers, with before and after, are in `docs/DECISIONS.md` section 13.
- Late-game damage: ordinary enemies in dungeons 5 to 8 now cost half a heart. Tier 2 armoured enemies, the overworld, caves and the Veil were not touched.
- Boss length: a limit per opening gives 5 to 7 openings for a guardian and 3 to 4 for a miniboss or cave boss. Hollow Bloom (about 4) and The Unseen (4 to 6) keep their own limits and are below the guardian target. Hollow Bloom may still cost too much health for a first boss; that was not looked at.
- Fishing: about 50 to 58 crowns a minute without bait. With Fine Bait the net is about 50 to 90 a minute depending on the water, above the 40 to 60 target in the north and lava waters.
- Vaelkor: leaving resets him, the copies react, he no longer telegraphs from off screen. Cage damage and telegraph times are still untuned.
- Abyssal Maw: the safe spots in phase 1 now get ink lobbed at them. Whether the lob is fair has not been played.
- The D04 Echo Gallery crystal can now be reached by a wand shot with the Farsight Ring, so the sign's "too far for a wand shot" is not true for a ring wearer.
- Sage Halvenne's line about the Aetherians now waits for two finished tiers. Olm in Stonehaven says much the same at three; the order of these reveals has not been read through as a whole.

## Writing
- Directions are still repeated by the journal signs (`content-src/maps/interiors.ts`) and by Sorrel (`content-src/overworld/towns.ts`); Maren and Wenna were fixed. The stiff-line read covered the town, quest and story scripts, not the map signs.
- The last log signs of D07 and D08 end on a moral; they were not rewritten.
- Doors with a condition on D01 and D07 say only "This door will not open."
- Names still close to each other: Tam, Elder Sedge, Cinder, Keeper Tovin.
- Corwin only says what he sells once his boat quest is done; before that his quest lines always come first (the Buy choice still works).
- "X gave you ..." is used for gifts that follow a villager's line in the quest scripts. Chests and story rewards still say "You found ...", as they should; rewards in the hand-written story scripts were not reviewed for a giver.

## Screen and art
- Quest items share one parcel icon; individual pictures are not drawn.
- The ice shot is close to one frame of the Frost bolt at 8 x 8.
- Veilkeeper and Betweenwalker outlines are faint when out of phase. (The Warded Cell now has a sign explaining the wardens; the clang itself still has no message.)
- "The gateway closes" now draws a violet oval shutting where the guardian stood, because boss rooms have no gateway object. Covered by a headless test; not looked at in a browser.
- Hero and villager sprites overlap when side by side (16 px sprites on narrower hitboxes; sorting is already correct).
- In a desktop window too small for 2x the game shows at 1x and is small; the portrait phone view is small; the pause tabs and the X are small touch targets. These need a layout pass, not a tweak.
- Seen once, not reproduced: the hero missing for 4 frames after a hit; a grey rock drawn over the hero's hat near overworld (101,104).

## Controls, menus and editor
- Choice dialogs cannot be cancelled with Back. A general cancel is unsafe for story choices and needs a decision per script.
- The Map tab offers PIN while indoors; it is the world map and pins do work from there, but it can read oddly.
- Editor: a toast can cover the header when a full-height sheet is open. The "Changed" dot appears about a second late. The editor page has no icon, so a browser asks the server for `/favicon.ico` and gets a 404.
- Two signposts changed wording with the new direction rule ("North-west: Ancient Crossroads" at Fisherman's Crossing; "South: Ancient Crossroads" at post_gate_20). Only the first was reported by a player; the second was not walked.

## Cut or simplified against the design
- Dungeons use the directive's compact room budgets (156 rooms in total against the design's draft 236).
- No minecarts, wind currents or enemies falling into pits.
- The dog does not visibly wait at dungeon doors; he is simply absent inside and rejoins outside.
- 12 caves, 20 side quests, 24 rings, 34 heart fragments, 11 fishing spots, 6 optional bosses (inside the compact ranges, below the design's upper targets).
- No custom key rebinding screen; gamepads use the standard mapping only.

## Content pipeline traps
- `npm run build:maps` regenerates every map from `content-src/` and overwrites `public/maps`. A map edited in the editor must be listed in `content-src/keep.json` or the edit is lost at the next rebuild.
- `content-src/towns/gen.ts` regenerates the town and quest scripts, `quests.json` and `looks/towns.json`; hand edits to those files are lost if it is rerun.
- Tests read `public/maps` directly, so an edited dungeon map can fail that dungeon's tests, which stops the Pages deploy (tests run before the build). Coordinates in the end-to-end recipes are copied from the dungeon tests and break if content moves.
- The solver tests are slow (d03 about 45 s, d08 about 16 s).
- No licence file has been chosen for the repository.

## Where to continue (by file)
- Boss tuning: `src/game/bosses/<id>.ts` (HP and timings are constants at the top of each file); the limit per opening is `BOSS_TUNE` in `src/game/game.ts`; fishing numbers are `FISHING` in `src/game/fishing.ts`; enemy stats in `src/content/enemies/*.json`; player numbers in `TUNE` in `src/game/player.ts`; spell cooldowns in `src/content/spells/spells.json`.
- Dungeon layout: `content-src/maps/d0N.ts` (ASCII rooms) or the editor.
- Overworld: `content-src/maps/overworld.ts`, towns in `content-src/overworld/towns.ts`.
- Story text: `src/content/scripts/story.json`, `veil.json`; endings and credits in `src/content/text/story.json`.
- More content toward the design's upper targets: caves in `content-src/maps/caves.ts`, quests in `content-src/towns/`, rings in `src/content/rings/rings.json`.
