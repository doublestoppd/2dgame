# Known issues and continuation checklist

Nothing here blocks finishing the game in the automated playthrough, but
none of it has been judged by a human player yet. Items fixed after the
two playtest rounds are listed in `docs/TEST_REPORT.md`, not here.

## Not verified
- No human playthrough. Two playtest rounds were done by automated players driving the built game in a browser, slice by slice (the second round covered the phone and the menus / saves / editor). They found real problems, but that is not a person playing from start to end.
- Every tuning change (`docs/DECISIONS.md`, section 13) was checked by headless tests and by scripted players in a browser. No person has felt whether late-game damage, boss length or fishing income are now right.
- Real devices: iOS Safari, Android Chrome, Firefox, physical gamepads, real thumbs, vibration and phone frame rate. Portrait, landscape and rotation were checked only in emulated Chromium at 390 x 844 and 844 x 390. The fix for accidental page zoom on phones is untested on a real phone.
- The music and sound mix have never been listened to.
- Resuming the finale from a save written right after the final boss falls.

## Gameplay rough edges
- Telekinesis can pull a block one cell short depending on where the hero stands; a second cast finishes it (`src/game/spells.ts`).
- A block pushed into a bad spot is reset by leaving the floor and coming back. (A raft returns to its mooring when its room is entered again.) A light block that cannot be pushed any way also returns when its room is entered again.
- A chest directly behind an open doorway cell cannot be opened because the door takes the interact; maps avoid that layout.
- d03's miniboss is slow to beat (about 75 s for a perfect player) compared with its boss, and the new limit per opening does not make it shorter.
- Boss rooms larger than one screen (d01, d03) can start an attack off screen if the player retreats to a far corner. (Fixed for Vaelkor only.)
- Ordinary enemies and minibosses are not solid: the hero can walk through them (and take contact damage), and a miniboss's health bar can sit under its sprite.
- A walking boss can come to stand on a hero who stays still in a corner, because the push has nowhere to go (seen with Cinderlord for 1.5 s, with Invincible on, so the contact damage was not measured). He can walk out normally.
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
- Late-game damage: ordinary enemies in dungeons 5 to 8 now cost half a heart. Tier 2 armoured enemies, the overworld, caves and the Veil were not touched. A scripted touch player lost 0 to 3 half-hearts per room in three rooms of the Forgotten Mines and the Buried Citadel (on the easy side of fair), and 5 to 6 half-hearts of 12 to the Severed Titan. It knows the rules of the fights; a first-time player will do worse.
- Boss length: a limit per opening gives 5 to 7 openings for a guardian and 3 to 4 for a miniboss or cave boss. Hollow Bloom (5 to 6) and The Unseen (5) keep their own limits and now meet it. A 3-heart bot beats the Bloom with at least 2.5 hearts left; no person has tried.
- Fishing: about 50 to 58 crowns a minute without bait. With Fine Bait the net is about 48 to 58 a minute after paying for it (bait is 4 crowns everywhere, the wait gain is smaller). Bait now pays in better fish, not in crowns; whether that feels worth buying is not judged.
- Vaelkor: leaving resets him and he comes into view before he attacks (both seen in a browser). The copies' reaction and the whole four-phase fight have not been played properly. A cage costs one heart at most; telegraph times were reviewed and kept.
- Abyssal Maw: the safe spots in phase 1 now get ink lobbed at them. Whether the lob is fair has not been played.
- New in the third round and not played by a person: boss bodies, the engine's door messages, the one-block Counterweight Room, the stuck-block reset.
- Sage Halvenne's line about the Aetherians now waits for two finished tiers. Olm in Stonehaven says much the same at three; the order of these reveals has not been read through as a whole.

## Writing
- Old Rill (Reedbank) and Garnet (Emberstead) outdoors still repeat the direction their elder gives indoors. The journal signs and Sorrel were fixed. The stiff-line read covered the scripts and, in the third round, every map sign.
- Mika (Frostwick) and Mira (Emberstead) are one letter apart; not decided (`docs/WRITING.md`).
- Jasper's script ids and roster key still say `tobin`; only the shown name changed.
- Doors with a condition now name what opens them from the map. Where nothing on the floor sets the flag (for example `d04.windlock`) the door says only "Something elsewhere in this dungeon opens it."
- "X gave you ..." is used for gifts that follow a villager's line in the quest scripts. Chests and story rewards still say "You found ...", as they should.

## Screen and art
- Red Tonic and Golden Tonic share one red heart icon, which also looks like a life heart.
- The closing gateway is drawn over a hero who stands right next to it.
- The ice shot is close to one frame of the Frost bolt at 8 x 8.
- Veilkeeper and Betweenwalker outlines out of phase are now drawn at full strength with a pale edge; nobody has reported on them from a browser. (The Warded Cell has a sign explaining the wardens; the clang itself still has no message.)
- In a desktop window too small for 2x on a 1x display the game still shows at 1x (a 2x display now gets 1.5x). The portrait phone view stays at the largest whole-pixel scale (7/3x at 390 wide). Touch rows, the X and the name keys are now about 44 CSS px; title rows stay 33 px when a save makes six rows.
- Seen once, not reproduced: the hero missing for 4 frames after a hit; a grey rock drawn over the hero's hat near overworld (101,104).

## Controls, menus and editor
- Back now leaves a choice that has a declining option, and every shop choice. Story choices without one (the ending) must be answered. There is no on-screen Back hint for keyboard players.
- The Map tab offers PIN while indoors; it is the world map and pins do work from there, but it can read oddly.
- Editor: pinch zoom snaps between zoom steps. On phones narrower than 430 px the Pick button is hidden (long-press picks). Play here on deep water hides the hero behind the dog until he moves.
- On touch, WHEEL stays lit while the game is paused but does nothing.
- Debug menu only: "Go to boss: Vaelkor" lands past the throne scene's trigger; if the scene has not been seen, stepping back plays it in the middle of the fight.
- The "GUARD" message was read on six bosses; Abyssal Maw could not be checked.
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
