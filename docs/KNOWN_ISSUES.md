# Known issues and continuation checklist

Nothing here blocks finishing the game in the automated playthrough, but
none of it has been judged by a human player yet.

## Not verified
- No human playthrough. The playtest round below was done by automated players driving the built game in a browser, slice by slice; it found real problems, but it is not a person playing from start to end.
- The phone (touch) slice and the menus / saves / editor slice were not play tested in that round.
- No further human playthrough since. Difficulty, pacing, puzzle clarity and "feel" are untested; several bosses (Hollow Bloom, Abyssal Maw, Living Engine, The Unseen, Severed Titan, Veilkeeper) look easy for a scripted perfect player and may need tuning either way.
- Real devices: iOS Safari, Android Chrome, Firefox, physical gamepads. The fix for accidental page zoom on phones is untested on a real phone.
- The music and sound mix have never been listened to.
- Resuming the finale from a save written right after the final boss falls.

## Gameplay rough edges
- Telekinesis can pull a block one cell short depending on where the hero stands; a second cast finishes it (`src/game/spells.ts`).
- A block pushed into a bad spot is reset by leaving the floor and coming back. (A raft now returns to its mooring when its room is entered again.)
- A chest directly behind an open doorway cell cannot be opened because the door takes the interact; maps avoid that layout.
- The golem-type "heavy" enemies hit for one more than their listed damage (3 at tier 3).
- d03's miniboss is slow to beat (about 75 s for a perfect player) compared with its boss.
- Boss rooms larger than one screen (d01, d03) can start an attack off screen if the player retreats to a far corner.
- The empty relic pedestal is visible before the boss falls.
- Dungeon creatures stay after a region is restored; only the overworld's rift creatures and corruption leave.
- Three dungeons sit very close to a town (d01 Leafhollow, d05 Sunwell, d06 Reedbank); rift creatures can chase a player to the town edge.
- The lava fishing spot in Emberstead is one step from the lava and has no rim.
- World-map markers ignore the `cond` of a map marker in some cases (the Breach marker).
- Dungeon fronts on the overworld are plain slabs of the dungeon wall tile.
- The flag `d06.lore_merge` (reading the two-souls inscription) and `dog_plain` (Release ending) are set but nothing else reacts to them.

## Found in the playtest round and left for now

Eight playtest reports (about 85 separate findings) were triaged. Nothing
blocked finishing a slice. 24 major findings and 8 small ones were fixed
(see `docs/TEST_REPORT.md`). The rest are listed here with the reason each
was left.

Needs a human run before changing numbers:
- Tier 3 and 4 rooms at 3 hearts: every enemy takes a full heart. The evidence is a bot on a debug save with 3 hearts, not a save that earned its hearts.
- Bosses and minibosses die in 1 to 4 openings (all dungeons, Rootmaw, Cragback, Glass Scarab). Strike damage grows faster than boss health and most bosses have no cap per opening.
- Fishing pays about 140 crowns a minute, which swamps early prices. Fine Bait is not worth its price. Rare-fish quests have no bad-luck cap.
- Hollow Bloom may cost too much health for a first boss.
- Vaelkor: he often telegraphs off screen, the phase 3 copies do not react to hits, and cage damage and telegraph times are untuned. The player can leave the fight, heal at the fire and return.
- Abyssal Maw phase 1 has a completely safe spot.
- Husk Sentinel and Highland Golem slams ("heavy" enemies hit for one more than listed).
- Rimefang hurts on touch while it rests. Poison water has no first tick on entry.
- Sage Halvenne may give away the Aetherian twist early; whether she can be reached on foot that early was not checked.

Writing, left for the full voice pass:
- Stiff lines, and directions repeated by Maren, the journal and Sorrel. Only the dog repeating his hint after every remark was fixed.
- Gifts from villagers say "You found...".
- The shop prompt puts the speaker's name inside the text.
- Doors with a condition on D01 and D07 say only "This door will not open."
- Names still close to each other: Tam, Elder Sedge, Cinder, Keeper Tovin.
- No message from the spell wheel or Cast before the first spell is learned.

Screen and art:
- Town names never show on the banner, and "Aldermere" is announced again on leaving a house.
- Quest items share one parcel icon; individual pictures are not drawn.
- Wall decoration shows under the HUD hearts, an empty heart is hard to read, and the boss bar has no backing strip.
- The spell wheel's hint line ("Left/Right: choose ...") is dim and hard to read over bright ground (seen in the retest).
- The ice shot is close to one frame of the Frost bolt at 8 x 8.
- Veilkeeper and Betweenwalker outlines are faint when out of phase. The rift-shield clang in the Warded Cell has no message.
- "The gateway closes" shows no change on screen (D03, D04).
- Hero and villager sprites overlap when side by side.
- Seen once, not reproduced: the hero missing for 4 frames after a hit; a grey rock drawn over the hero's hat near overworld (101,104).

Controls and rules:
- Interact picks the last of two overlapping things (Bram and the signpost, twin signs).
- The waystone menu opens with nowhere to go.
- Up and Down on the spell wheel point at a slot rather than step; only Left and Right step through the learned spells.
- The door safety on map entry does not cover room changes: the Hall 3 ghost and the Hall of Echoes guards are still close to their doors.
- The dog stands over the void after a faded bridge or a Blink across a gap.
- The debug jump leaves skipped story talks queued (the dog's catch-up talk plays on arrival) and starts late dungeons at 3 hearts.

Maps:
- The Canopy Vault gateway-key chest appears on top of the player.
- A crown drop can land in a water channel (Pump Room).
- The Rapids one-tile strip has a Spitter that can still fire at a player standing at the west door. The swim to the Tidecaller's Shrine has no Frost hint.
- Windlass Dock has no sign saying the raft must be ridden (being stranded is fixed).
- Beacon Loft's 8 s torch timer has no hint. The Echo Gallery crystal and Echo Eyes are off screen.
- The D06 mill gate is now on the side it blocks, which puts it off screen from its switch in the Whispering Descent.
- The Counterweight Room block can be pushed into a dead corner (re-entering resets it).
- The Glass Warren has no checkpoint at the boss door.
- The washed-out Frostwick river crossing is a one-tile notch.
- The Mossy Hollow cannot be reached on foot from Leafhollow, only by swimming the river; the villager, the quest log and a new signpost now say so.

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
- Boss tuning: `src/game/bosses/<id>.ts` (HP and timings are constants at the top of each file); enemy stats in `src/content/enemies/*.json`; player numbers in `TUNE` in `src/game/player.ts`; spell cooldowns in `src/content/spells/spells.json`.
- Dungeon layout: `content-src/maps/d0N.ts` (ASCII rooms) or the editor.
- Overworld: `content-src/maps/overworld.ts`, towns in `content-src/overworld/towns.ts`.
- Story text: `src/content/scripts/story.json`, `veil.json`; endings and credits in `src/content/text/story.json`.
- More content toward the design's upper targets: caves in `content-src/maps/caves.ts`, quests in `content-src/towns/`, rings in `src/content/rings/rings.json`.
