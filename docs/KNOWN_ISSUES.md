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
- A block pushed into a bad spot is reset by leaving the floor and coming back. (A raft returns to its mooring when its room is entered again.) A light block that cannot be pushed any way also returns when its room is entered again.
- A chest directly behind an open doorway cell cannot be opened because the door takes the interact; maps avoid that layout.
- d03's miniboss is slow to beat (about 75 s for a perfect player) compared with its boss, and the new limit per opening does not make it shorter.
- Boss rooms larger than one screen (d01, d03) can start an attack off screen if the player retreats to a far corner. (Fixed for Vaelkor only.)
- Ordinary enemies and minibosses are not solid: the hero can walk through them (and take contact damage), and a miniboss's health bar can sit under its sprite. Bosses now push the hero out; a walking boss also shoves a hero who stands still, which nobody has played.
- The empty relic pedestal is visible before the boss falls.
- Dungeon creatures stay after a region is restored; only the overworld's rift creatures and corruption leave.
- Three dungeons sit very close to a town (d01 Leafhollow, d05 Sunwell, d06 Reedbank); rift creatures can chase a player to the town edge.
- The door safety on map entry does not cover room changes. The citadel guards that stood close to their doors were moved (5 and 3 tiles away); other rooms were not measured.
- World-map markers ignore the `cond` of a map marker in some cases (the Breach marker).
- Dungeon fronts on the overworld are plain slabs of the dungeon wall tile.
- The flag `d06.lore_merge` (reading the two-souls inscription) and `dog_plain` (Release ending) are set but nothing else reacts to them.
- The Mossy Hollow cannot be reached on foot from Leafhollow, only by swimming the river; the villager, the quest log and a signpost say so.

## Tuned after the playtest rounds, not yet judged by a person
The numbers, with before and after, are in `docs/DECISIONS.md` section 13.
- Late-game damage: ordinary enemies in dungeons 5 to 8 now cost half a heart. Tier 2 armoured enemies, the overworld, caves and the Veil were not touched.
- Boss length: a limit per opening gives 5 to 7 openings for a guardian and 3 to 4 for a miniboss or cave boss. Hollow Bloom (5 to 6) and The Unseen (5) keep their own limits and now meet it. A 3-heart bot beats the Bloom with at least 2.5 hearts left; no person has tried.
- Fishing: about 50 to 58 crowns a minute without bait. With Fine Bait the net is about 48 to 58 a minute after paying for it (bait is 4 crowns everywhere, the wait gain is smaller). Bait now pays in better fish, not in crowns; whether that feels worth buying is not judged.
- Vaelkor: leaving resets him, the copies react, he no longer telegraphs from off screen. A cage now costs one heart at most; telegraph times were reviewed and kept.
- Abyssal Maw: the safe spots in phase 1 now get ink lobbed at them. Whether the lob is fair has not been played.
- New in the third round and unplayed: boss bodies, Back on choices, the engine's door messages, the one-block Counterweight Room, the stuck-block reset, wider villagers.
- Sage Halvenne's line about the Aetherians now waits for two finished tiers. Olm in Stonehaven says much the same at three; the order of these reveals has not been read through as a whole.

## Writing
- Old Rill (Reedbank) and Garnet (Emberstead) outdoors still repeat the direction their elder gives indoors. The journal signs and Sorrel were fixed. The stiff-line read covered the scripts and, in the third round, every map sign.
- Mika (Frostwick) and Mira (Emberstead) are one letter apart; not decided (`docs/WRITING.md`).
- Jasper's script ids and roster key still say `tobin`; only the shown name changed.
- Doors with a condition now name what opens them from the map. Where nothing on the floor sets the flag (for example `d04.windlock`) the door says only "Something elsewhere in this dungeon opens it."
- "X gave you ..." is used for gifts that follow a villager's line in the quest scripts. Chests and story rewards still say "You found ...", as they should.

## Screen and art
- The 14 new item icons (13 quest items and Fine Bait) are covered by tests for existence and distinctness; the drawings have not been looked at in a browser.
- The ice shot is close to one frame of the Frost bolt at 8 x 8.
- Veilkeeper and Betweenwalker outlines out of phase are now drawn at full strength with a pale edge; not looked at in a browser. (The Warded Cell has a sign explaining the wardens; the clang itself still has no message.)
- "The gateway closes" now draws a violet oval shutting where the guardian stood, because boss rooms have no gateway object. Covered by a headless test; not looked at in a browser.
- In a desktop window too small for 2x on a 1x display the game still shows at 1x (a 2x display now gets 1.5x). The portrait phone view stays at the largest whole-pixel scale (7/3x at 390 wide). Touch rows, the X and the name keys are now about 44 CSS px; title rows stay 33 px when a save makes six rows.
- Seen once, not reproduced: the hero missing for 4 frames after a hit; a grey rock drawn over the hero's hat near overworld (101,104).

## Controls, menus and editor
- Back now leaves a choice that has a declining option, and every shop choice. Story choices without one (the ending) must be answered. There is no on-screen Back hint for keyboard players.
- The Map tab offers PIN while indoors; it is the world map and pins do work from there, but it can read oddly.
- Editor: pinch zoom snaps between zoom steps. On phones narrower than 430 px the Pick button is hidden (long-press picks).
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
