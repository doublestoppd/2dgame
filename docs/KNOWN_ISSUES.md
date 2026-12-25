# Known issues and continuation checklist

Nothing here blocks finishing the game in the automated playthrough, but
none of it has been judged by a human player yet.

## Not verified
- No human playthrough. Difficulty, pacing, puzzle clarity and "feel" are untested; several bosses (Hollow Bloom, Abyssal Maw, Living Engine, The Unseen, Severed Titan, Veilkeeper) look easy for a scripted perfect player and may need tuning either way.
- Real devices: iOS Safari, Android Chrome, Firefox, physical gamepads. The fix for accidental page zoom on phones is untested on a real phone.
- The music and sound mix have never been listened to.
- Resuming the finale from a save written right after the final boss falls.

## Gameplay rough edges
- Telekinesis can pull a block one cell short depending on where the hero stands; a second cast finishes it (`src/game/spells.ts`).
- A block pushed into a bad spot, or a raft left on the far bank (d04), is reset by leaving the floor and coming back.
- A chest directly behind an open doorway cell cannot be opened because the door takes the interact; maps avoid that layout.
- The golem-type "heavy" enemies hit for one more than their listed damage (3 at tier 3).
- d03's miniboss is slow to beat (about 75 s for a perfect player) compared with its boss.
- Boss rooms larger than one screen (d01, d03) can start an attack off screen if the player retreats to a far corner.
- The empty relic pedestal is visible before the boss falls.
- Dungeon creatures stay after a region is restored; only the overworld's rift creatures and corruption leave.
- Three dungeons sit very close to a town (d01 Leafhollow, d05 Sunwell, d06 Reedbank); rift creatures can chase a player to the town edge.
- The lava fishing spot in Emberstead is one step from the lava.
- World-map markers ignore the `cond` of a map marker in some cases (the Breach marker).
- Dungeon fronts on the overworld are plain slabs of the dungeon wall tile.
- The flag `d06.lore_merge` (reading the two-souls inscription) and `dog_plain` (Release ending) are set but nothing else reacts to them.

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
