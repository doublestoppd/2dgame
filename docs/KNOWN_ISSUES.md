# Known issues and continuation checklist

Nothing here blocks finishing the game in the automated playthrough, but
none of it has been judged by a human player yet. Items fixed after the
two playtest rounds are listed in `docs/TEST_REPORT.md`, not here.

## Not verified
- No human playthrough. Two playtest rounds were done by automated players driving the built game in a browser, slice by slice (the second round covered the phone and the menus / saves / editor). They found real problems, but that is not a person playing from start to end.
- Every tuning change (`docs/DECISIONS.md`, section 13) was checked by headless tests and by scripted players in a browser. No person has felt whether late-game damage, boss length or fishing income are now right.
- Real devices: iOS Safari, Android Chrome, Firefox, physical gamepads, real thumbs, vibration and phone frame rate. Portrait, landscape and rotation were checked only in emulated Chromium at 390 x 844 and 844 x 390. The fix for accidental page zoom on phones is untested on a real phone.
- The music and sound mix have never been listened to.

- The opening and the way into the first dungeons were tried by automated first-time players only, on desktop and in an emulated phone. Whether a stranger is moved, amused or lost is not known.

## Open questions for the owner
- The Debug entry was in the pause menu of the public build because it was asked for. Since the story pass it shows only with `?debug` in the address (and in playtests from the editor), so that no stranger spoils the game. To show it to everybody again, let `debugWanted()` in `src/game/ui.ts` return true.

## Opening
- Oswin's death, his move into the dog and the talk after it are one long scene (about two minutes with reading) before the first fight.
- When the hero comes from the fishing spot side or walks close to the houses, the dog can stand partly over a villager for a moment.
- The two talks after the fight carry most of the explaining. They are plain, but they are still told, not shown.

## Gameplay rough edges
- Abyssal Maw is the hardest fight for its place in the journey, going by scripted players with 3 hearts: 1 win, 2 losses and 1 unfinished run in 4 complete fights of about 80 to 90 s. Most hits came from tentacles rising under a hero who was still in the pool. The bot steers badly around the pool, so the numbers were left alone; a person should try it. After "GUARD" (0.9 s) nothing marks the body as braced.
- Bosses in rooms larger than one screen: the Maw, Tempest Wyrm, Living Engine, The Unseen and Severed Titan were not checked for attacks begun off screen. (Hollow Bloom, Crystal Colossus, Burrowing Horror and Vaelkor follow the rule; The Unseen is now always on screen when revealed.)
- Cinderlord: a hero who stays in a corner is still hit about once a second (now for half a heart). The debug menu sends a player there with 3 hearts, too few for a late-game boss. Its ERUPT attack was never seen in a play test.
- Burrowing Horror: a hero standing in the south doorway is out of its direct reach, so it surfaces in front of him and spits; both can still hit each other.
- Vaelkor was played with 7 or 10 hearts only. A player who skipped the heart fragments comes with 3, which nobody has tried since he attacks more often.
- A block pushed into a bad spot is reset by leaving the floor and coming back. (A raft returns to its mooring when its room is entered again.) A light block that cannot be pushed any way also returns when its room is entered again.
- Echo, the new Fractured Temple and its two guardians were played by scripted players and looked at in pictures; no person has played them. Least sure: whether everybody finds out that the statue has to be drawn north in The Last Choir, and whether the third stage of the Veilkeeper is understood without the hint.
- With an echo beside them, some minibosses and cave bosses lose about half their health to it while the hero stands off (Rootmaw 8 of 14, Faceless Keeper 12 of 24, both with the echo of a hero with ten hearts). None can be beaten that way with one echo.
- In the Ferry of the Fractured Temple an echo gets through the running blades if the hero had more than two hearts, and breaks in them otherwise. That Frost stops them is said only in the hint, not in the room. No person has tried it.
- SPELL pressed while the picture slides from room to room is lost, like every other button.
- Ordinary enemies and minibosses are not solid: the hero can walk through them (and take contact damage), and a miniboss's health bar can sit under its sprite.
- Dungeon creatures stay after a region is restored; only the overworld's creatures from the other side and the sickness of the gateway (out of doors and in the dungeon) leave.
- Three dungeons sit very close to a town (d01 Leafhollow, d05 Sunwell, d06 Reedbank); creatures from the other side can chase a player to the town edge.
- The door safety on map entry does not cover room changes. The citadel guards that stood close to their doors were moved (5 and 3 tiles away); other rooms were not measured.
- World-map markers ignore the `cond` of a map marker in some cases (the Breach marker).
- The rebuilt overworld was walked by scripted players and looked at screen by screen in pictures; no person has played it. Whether the distances, the number of creatures and the new treasures feel right is unknown.
- Region 8 is still one digit for the marsh and the far northeast; the map screen names the second by its column (`east` in `regions.json`), and both play the same field music.
- **Empty marks.** Three of the ten toys work (the hare on F8, the berries on F5, the flat stones on K10). The other seven `toy_*` marks and all five `legend_*` marks in `content-src/world/` are plain marks: nothing is there. No person, hint, log entry or map may promise anything at them.
- When the hero turns back into the dog, the two pictures overlap for up to half a second before the dog steps aside; in long random walks he still wavers by a pixel or two about once in 100,000 frames.
- The first morning (sheep, the old man who comes looking, the dog who fetches) was tried by scripted stubborn players only.
- The far lamps (E11, D11) can only be crossed with Revelation; before that, only the lamps and the dog hint at it.
- Hidden things other than chests and pickups (bridges under Revelation) get no sign from the dog.
- Whispering Tower: the Storm Sentinel gives no item; beating it opens the east door. Players of the debug jump took that for a missing reward.

## Tuned after the playtest rounds, not yet judged by a person
The numbers, with before and after, are in `docs/DECISIONS.md` section 13.
- Late-game damage: ordinary enemies in dungeons 5 to 8 now cost half a heart. Armored enemies of the second pair, the overworld, caves and the Veil were not touched. A scripted touch player lost 0 to 3 half-hearts per room in three rooms of the Forgotten Mines and the Buried Citadel (on the easy side of fair), and 5 to 6 half-hearts of 12 to the Severed Titan. It knows the rules of the fights; a first-time player will do worse.
- Boss length: a limit per opening gives 5 to 7 openings for a guardian and 3 to 4 for a miniboss or cave boss. Hollow Bloom (5 to 6) and The Unseen (5) keep their own limits and now meet it. A 3-heart bot beats the Bloom with at least 2.5 hearts left; no person has tried.
- Fishing: about 50 to 58 crowns a minute without bait. With Fine Bait the net is about 48 to 58 a minute after paying for it (bait is 4 crowns everywhere, the wait gain is smaller). Bait now pays in better fish, not in crowns; whether that feels worth buying is not judged.
- New in the third round and not played by a person: boss bodies, the engine's door messages, the one-block Counterweight Room, the stuck-block reset.

- Fourth round, played by scripted players only: Vaelkor's two attacks between openings and his single heart per phase, Cinderlord's half-heart contact.

## Writing
- Jasper's script ids and roster key still say `tobin`; only the shown name changed.
- "X gave you ..." is used for gifts that follow a villager's line in the quest scripts. Chests and story rewards still say "You found ...", as they should.

- The story pass (docs/STORY.md) was tried in all eight orders by tests and read by blind readers without names. No person has played it from the first morning to the credits.
- `scripts/playorder.ts` walks one order and one choice of answers. It ends with a list of the lines that route didn't meet.
- The touch button says READ in front of every thing that can be looked at, a chair as well (`src/platform/touchLayout.ts`, `src/game/tips.ts`). The keyboard prompt says "Look".

## Screen and art
- During the credits nothing says that Pause skips them and that holding Interact speeds them up.
- The ice shot is close to one frame of the Frost bolt at 8 x 8.
- In a desktop window too small for 2x on a 1x display the game still shows at 1x (a 2x display now gets 1.5x). The portrait phone view stays at the largest whole-pixel scale (7/3x at 390 wide). Touch rows, the X and the name keys are now about 44 CSS px; title rows stay 33 px when a save makes six rows.
- Seen once, not reproduced: the hero missing for 4 frames after a hit; a gray rock drawn over the hero's hat near overworld (101,104).

## Controls, menus and editor
- Back now leaves a choice that has a declining option, and every shop choice. Story choices without one (the ending) must be answered. Keyboard and gamepad players see "Dodge: back" above such a choice.
- The Map tab offers PIN while indoors; it is the world map and pins do work from there, but it can read oddly.
- Editor: pinch zoom snaps between zoom steps. On phones narrower than 430 px the Pick button is hidden (long-press picks).

## Cut or simplified against the design
- Dungeons use the directive's compact room budgets (160 rooms in total against the design's draft 236).
- No minecarts, wind currents or enemies falling into pits.
- The dog does not visibly wait at dungeon doors; he is simply absent inside and rejoins outside.
- 12 caves, 20 side quests, 24 rings, 34 heart fragments, 11 fishing spots, 6 optional bosses (inside the compact ranges, below the design's upper targets).
- No custom key rebinding screen; gamepads use the standard mapping only.

## Content pipeline traps
- `npm run build:maps` regenerates every map from `content-src/` and overwrites `public/maps`. A map edited in the editor must be listed in `content-src/keep.json` or the edit is lost at the next rebuild.
- `content-src/towns/gen.ts` regenerates the town and quest scripts, `quests.json` and `looks/towns.json`; hand edits to those files are lost if it is rerun.
- Tests read `public/maps` directly, so an edited dungeon map can fail that dungeon's tests, which stops the Pages deploy (tests run before the build). Coordinates in the end-to-end recipes are copied from the dungeon tests and break if content moves.
- The solver tests are slow (d03 about 45 s, d08 about 16 s). On a busy machine d03 took 4 to 5 minutes and ran into its own time limits (2 and 5 minutes) twice in a full run; run alone it passed. A time-out there is not a broken map.
- No license file has been chosen for the repository.

## Where to continue (by file)
- Boss tuning: `src/game/bosses/<id>.ts` (HP and timings are constants at the top of each file); the limit per opening is `BOSS_TUNE` in `src/game/game.ts`; fishing numbers are `FISHING` in `src/game/fishing.ts`; enemy stats in `src/content/enemies/*.json`; player numbers in `TUNE` in `src/game/player.ts`; spell cooldowns in `src/content/spells/spells.json`.
- Dungeon layout: `content-src/maps/d0N.ts` (ASCII rooms) or the editor.
- Overworld: `content-src/world/` (start with its README), towns' people and shops in `content-src/overworld/towns.ts`.
- Story text: `src/content/scripts/story.json`, `veil.json`, filmed parts in `src/content/scenes/`; credits in `src/content/text/story.json`. Where every other text lives: `docs/WRITING.md`, section 7.
- More content toward the design's upper targets: caves in `content-src/maps/caves.ts`, quests in `content-src/towns/`, rings in `src/content/rings/rings.json`.
