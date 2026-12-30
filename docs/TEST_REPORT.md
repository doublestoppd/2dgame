# Test report

Status of each acceptance criterion from the full-game directive (section 7),
with the method used. "Headless" means the real game simulation driven by
scripted input in Vitest (no browser); "browser" means the built game in
headless Chromium through Playwright. **No human has played the game by hand
and no real phone, physical gamepad, Safari or Firefox was available**, so
feel, difficulty and real-device behaviour are not verified.

(Most of this report is older than the Echo spell. Whatever it says of Rift, the Betweenwalker and
the Veilkeeper's fight is about parts that have since been replaced. What was tested for Echo is in the
last section.)

Automated suite at the time of writing: **65 test files, 919 tests, all
passing** (`npm test`). In two later full runs, on a machine busy with other
work, one and two tests of `d03_solver` timed out; that file passed when run
by itself on the same code. No other test failed. Type check and production build:
passing. `npm run build:maps`: 59 maps, 0 errors, 0 warnings. Browser
checks after the fourth round of fixes (see the last section): no page errors.

| Criterion | Result | Method and limits |
|---|---|---|
| Start to end: new game, intro, wand, eight dungeons, final boss, stabilisation, both endings | **Pass (headless)** | `tests/e2e*.test.ts` plays from New Game to the credits on the shipped maps in four pair orders, through the real entrance seals, real boss vulnerability loops, relics, story scenes, the breach, the citadel halls, the four-phase final fight, and both ending branches; saves are reloaded at five points. Limits: the hero is kept alive artificially, dungeon rooms are crossed by teleport (each dungeon's own walkthrough and solver tests cover the inside), and only the first legs of the overworld are walked step by step. Not played by a human. |
| Naming screens, title flow | **Pass (browser, emulated input)** | Driven with keyboard, mocked gamepad and emulated touch. |
| All 16 pair orders, early-gate refusals, one-of-a-pair does not unlock the next tier | **Pass (headless)** | `tests/engine.test.ts` on a synthetic world using the real engine and progression rules (16 orders); four orders repeated on the real maps in the end-to-end tests. |
| Partial completion (spell without relic, boss down but relic not taken) | **Pass (headless)** | Engine and per-dungeon tests assert the relic cannot be taken early, appears after the boss, and is granted once. |
| Dungeon integrity: reachability, floors, keys in every spend order, boss-key gating, escape and re-entry, no sibling-spell requirement | **Pass (static solver + headless)** | Every dungeon has a tile-level solver test (`tests/d0N_solver.test.ts`) that explores every order of opening key doors and proves the spell is obtainable without it, the boss needs it, the sibling spell is never needed, all chests are reachable and no state traps the player. Limits: solvers do not model timing, combat or exact block pushing; those are covered only by each dungeon's scripted walkthrough. d03's solver does not search two blocks dragged out of their rooms at once. |
| Bosses require their spell, have telegraphs, are winnable with 3 hearts | **Pass (headless, scripted player)** | Fight tests for d01-d05, d07, d08 and the final boss drive a scripted player with real inputs at 6 HP and no relics; non-spell damage is asserted to do nothing. d06's bosses are covered by its walkthrough and a stand-still test rather than a full scripted fight. Several bosses look easy for a perfect bot; human difficulty is untested. |
| Persistence: save, load, export, import, damaged saves | **Pass (headless + browser)** | Round-trip, damaged-field repair, rejection of newer and older versions, backup fallback, export and import of a file, garbage import refused. Older saves are recognised and not loaded; there is no migration. |
| Death keeps items, keys, flags; respawn point | **Pass (headless)** | `tests/engine.test.ts`, `tests/e2e_deaths.test.ts` (including after a rest point and in a boss fight). |
| No duplicate rewards (chests, relics, quest rewards, shop once-items, boss drops) | **Pass (headless)** | Asserted in engine, dungeon, towns and end-to-end tests on re-entry and repeat interaction. |
| Interruption after boss defeat, before the relic | **Pass (headless + browser)**. In the browser the page was reloaded right after Vaelkor fell and again at the ending choice; both went on to the ending. The halls' puzzles were marked as solved before the walk back. |
| Controls: keyboard | **Pass (browser)** | Every binding and every menu. |
| Controls: gamepad | **Pass (browser, mocked pad)** | Standard-mapping pad fed through a mocked `navigator.getGamepads`. No physical gamepad tested; non-standard mappings are not handled. |
| Controls: touch | **Pass (browser, emulated)** | Phone viewports, virtual stick plus simultaneous button, tapping menus. Not tested on a real phone; safe-area insets checked by reading the CSS only. The accidental-zoom fix was not confirmed on a real device. |
| Movement rules: 8-way with normalised diagonals, dodge, swimming, hazards | **Pass (headless)** | `tests/movement.test.ts`, `tests/collision.test.ts`, `tests/engine.test.ts`. |
| World: 24 x 24 extent, connections, starter dungeons reachable without spells, later tiers gated | **Pass (static + headless)** | `tests/overworld.test.ts` flood-fills the real map for each spell tier and casts the right spell at every road gate in the engine; `tests/world_qa.test.ts` walks from the start to both first dungeons, every Willowbrook door, Leafhollow and Stillwater with real input. |
| No swim / Blink / Rift sequence breaks | **Partly** | The flood-fill treats deep water as swimmable and later-tier coasts are walled. Blink is modelled only approximately; Rift on the overworld was not searched exhaustively. Entrance seals enforce the tier order regardless. |
| Fast travel respects gates; dog travels along | **Pass (headless)** | All 10 waystones activated and travelled between; dungeon seals still apply after travel. |
| Fog reveals only explored cells and persists | **Pass (headless + browser screenshot)** | |
| Regional restoration persists | **Pass (headless)** | Rift creatures and corruption around each dungeon disappear when its rift closes. Town dialogue changes are checked by the towns test. |
| Editor: terrain, collision, entities, transitions, undo/redo, export/import, validation, playtest of changed data, never touches the player save | **Pass (headless + browser)** | 39 editor tests; browser run on real maps: paint, undo/redo, revert, touch painting, playtest from a clicked tile with a test inventory, real save untouched. Limits: creating a whole new dungeon floor end to end in the browser was not exercised; the full 240 x 216 overworld was exercised in the editor only for loading and playtest by the later QA pass, not for long editing sessions. |
| Build quality: asset paths, runtime errors, placeholder text | **Pass (browser smoke)** | Built site served under the `/2dgame/` sub-path; no page errors. All art and sound are generated in code, so there are no asset files to break. Every character used in game text has a glyph (test). |
| Performance | **Partly** | Frame times in headless Chromium stayed under a frame unthrottled on the overworld; occasional long frames under 4x CPU throttling were seen while other work was running on the same machine. Not measured on a phone. |
| Audio | **Partly** | Signal levels, track switching, muting and tab-hidden behaviour verified in Chromium. Nobody has listened to the music or the mix. |
| Deployment to GitHub Pages | **Pass** | The Actions build and deploy jobs succeeded for the pushed commits and the live site served the new build (checked by fetching it). |

## Playtest round and retest

Automated players drove the built game in headless Chromium in eight
slices: the first hour, the overworld, towns and quests, dungeons 1-2, 3-4,
5-6 and 7-8, and the finale. **The phone (touch) slice and the menus /
saves / editor slice were not play tested in this round.** No person played.

The eight reports held about 105 findings, about 85 after merging
duplicates. None stopped a slice: no crash, soft-lock or lost save. 24 major
and 8 small findings were fixed; the rest are in `docs/KNOWN_ISSUES.md`
with reasons.

| Fixed | How it was checked |
|---|---|
| Dialogue pages ended on a one-line or one-word orphan | Test over the dog hint and every shipped "say" line |
| The dog could be talked to from any side within range | Test: he must be in front of the hero |
| The hero snagged on doorway corners | Test at both reported positions |
| One slip into a pit could chain into several falls | Test: holding into a pit for 3 s costs at most 2 half-hearts |
| Enemies hit the hero at a cave or dungeon door, or knocked him back out through it | Tests: 1.5 s of safety on map entry; knockback never lands on a transition tile; every cave enemy is more than 3 tiles from the door |
| Blink fizzled against a barrier it should break | Test at 0, 1 and 5 px |
| D03 plates latched under the hero's own weight | Test on the shipped map; the D03 solver still passes |
| A raft left adrift stranded the hero (D04) | Tests: back at its mooring on re-entry and after a fall |
| A swing arc stayed frozen on screen during a scene | Test |
| Scenes placed Vaelkor's kneel and the camera where he started, not where he fell | Test for `"@id"` marks; seen in the browser retest |
| A newly learned spell was not readied; the wheel cursor could rest on locked slots; no hint | Six wheel tests; seen in the browser retest |
| Two enemies fired an invisible ice shot | Test: every enemy shot kind has a sprite |
| Vaelkor had no portrait | Seen in the browser retest (finale lines) |
| Quest items used the tonic bottle icon | Looked at in a browser by the fixer |
| The banner could cover the hero; map pin wording | Read in code only |
| D06 gates were declared on the far side of their doorway | D06 tests; script check of every conditional door in d01-d08 |
| D02 enemies stood at the entry of three rooms | Placement test |
| Rift packs waited on the dungeon exit tile | Test: stepping out of D01 or D02 and standing still for a second costs nothing |
| Five pairs of villagers shared a name | Towns test |
| Directions to the Mossy Hollow described a walk that does not exist | Path search on the built map; the same wording in the villager's line, the quest log and a new signpost |
| Ember Walk torch timer too tight | 4 s to 5 s, test |
| The intro fight was one line of narration | Story test; seen in the browser retest |
| The throne scene and the surrender played with Vaelkor off screen | Story tests (walk-in); surrender seen in the browser retest |
| The dog's Veil hint was out of date, and he repeated the hint after every remark | Story tests |
| Nell's quest text did not fit the scene | Towns test |
| The choice of ending was not saved before it was asked | Test: a `["save"]` step now writes at once |

Found while checking the fixes and also fixed: a room slide that was still
running when a scene started never finished, so the camera stayed on the
old room for the whole scene (test added); two `tests/ui.test.ts` cases
were written for the old wheel and for a blow straight after map entry;
the editor now lists the plate's "blocks only" option.

Browser retest of the built game (headless Chromium, keyboard): new game,
both naming screens, the whole intro read through to free movement, the
spell wheel, the Debug menu to the Rootbound Warden fight, the Debug menu
to Vaelkor, the surrender scene to the return to the overworld, and the
editor opening on the overworld. No page errors. Limits of that retest:
- The throne walk-up was not seen in the browser, because the Debug jump marks it as already seen; it is covered by the headless story test only.
- Vaelkor was removed through the engine, not beaten by play.
- The pit, doorway, Blink, plate, raft, door-safety and placement fixes were not replayed in the browser; they are covered by headless tests on the shipped maps.
- The banner fix and the parcel icon were not looked at again.

## Second playtest round and the deferred list

A second automated playtest covered the two slices the first round missed:
the phone (touch) and the menus / saves / editor. Then the findings left
over from the first round (`docs/KNOWN_ISSUES.md` at the time) were worked
through in four batches (engine, screen, maps, text), followed by a final
check that joined the pieces which crossed file ownership. **No person
played.** Tuning numbers with before and after are in
`docs/DECISIONS.md`, section 13.

| Fixed | How it was checked |
|---|---|
| Enemies in dungeons 5 to 8 took a full heart per touch; golems hit for one more than listed | Tests on the enemy tables and the heavy AI; in the browser smoke a Static Mite, Dune Skitter, Spark Wisp and Sandstone Golem each took half a heart per hit |
| Bosses fell in 1 to 4 openings | Headless test over 19 bosses with a stand-in of each boss's health: guardians 5 to 7 openings, minibosses and cave bosses 3 to 4. Browser smoke with a bot on the real bosses: see below |
| Fishing paid about 140 crowns a minute; Fine Bait was not worth it; rare-fish quests had no bad-luck limit | Tests on the tables and on `landFish`; a test drives the fishing screen with bait and with a quest at its limit; four casts in the browser smoke |
| Vaelkor could be left and found wounded; copies ignored hits; telegraphs off screen | Headless tests |
| Interact picked the last of two overlapping things | Headless tests |
| Poison water had no tick on entry; Rimefang hurt while resting; Abyssal Maw phase 1 had safe spots | Headless tests |
| The dog stood over a pit after a bridge faded or a Blink | Headless test |
| The debug jump queued skipped story talks and started late dungeons at 3 hearts | Headless tests; the browser smoke arrived in the Buried Citadel with 5 hearts and no queued talk |
| Wall decoration under the hearts, unreadable empty heart, boss bar without a strip | Pixel and layout tests; the strips were seen in the browser smoke screenshots |
| The waystone menu opened with nowhere to go | Test |
| Town names never showed; "Aldermere" again on leaving a house | Tests for all 8 towns |
| "The gateway closes" showed nothing | Test only; not looked at in a browser |
| Wheel hint hard to read; Up and Down did not step | Tests; the wheel was used in the browser smoke by keyboard and on the emulated phone |
| No message from the wheel or Cast before the first spell | Tests; the notice was seen in the browser on desktop and on the emulated phone |
| Missing hint signs (Windlass Dock, Beacon Loft, the Shrine current, the Warded Cell); wrong time on the Twin Relay sign | Map tests |
| D06 mill gate off screen from its switch; D04 Crystal Gallery crystal off screen; D02 Rapids Spitter firing at the door; Canopy Vault chest appearing on the player | Map tests, the D01, D02, D04 and D06 walkthroughs and solvers |
| Emberstead lava pool had no rim; the Frostwick crossing was a one-tile notch; a signpost pointed the wrong way | Map tests |
| A crown could drop into a water channel | Test of `dropSpot` over deep water, pit, lava, poison and current |
| Shopkeepers offered goods already sold; Oswin's two-gateway hints were long; the three fishing quests read alike; Vaelkor's surrender line; Maren repeated Oswin's directions | Text tests |
| Gifts from villagers said "You found ..." | Test: every gift in the quest scripts names its giver, and the item card still shows |
| The shop prompt put the name in the text | Test over every shop script: the name is on the name plate |
| Sage Halvenne could give away the Aetherian twist at tier 1 | Her line now also needs two finished tiers; the generated script was read, there is no test of its own |
| Pause skipped a scene at once | Story test: one press only asks |
| Settings changed on the title screen were lost; Import overwrote a save without asking; imported values were not limited | Tests |
| Menus forgot the cursor row; map legend lacked the white markers; editor status line, sign picture, checkbox size, playtest "Save and quit"; editor reopened on the overworld | Tests where the logic is in the simulation or the editor operations; the CSS parts by reading only |
| Phone: WHEEL before the first spell, touch wording on the fishing and wheel prompts, Controls page, landscape captions, one-tap buying, settings sheet leaving pause open, rotating in a fight | Tests for the wording, the notice and two-tap buying; the dimmed WHEEL icon, the notice and the touch wording on the wheel were seen in the emulated phone session. Landscape captions and rotation were not exercised in a browser |

Tests that encoded the old behaviour were updated, none was weakened: the
enemy damage assertions in the D06, D07 and D08 tests; "every hit in an
opening hurts" in D05 and D08 now allows for a braced boss; the D07 Rift
Knight loop pins the hero; the D01 solver allows the one chest that stands
on a plinth; the story test expects two presses to skip; the import test
follows the confirm screen; the wheel helper leans the stick instead of
pointing exactly up. New test files: `fix_engine_batch_b`, `ui_playtest`,
`fix_maps_hints`, `fix_text_voice`, `fix_playtest2`, `fix_final_check`.

Browser smoke of the built game after these fixes (headless Chromium, the
build served from `dist` under `/2dgame/`). No page errors.
- Keyboard, 960 x 640: New Game, both naming screens, the whole intro read through to free movement (76 presses); the wheel pressed with no spell (notice shown); the wheel with three spells (Down steps, Right, confirm); four fishing casts, two of them with bait (Brook Perch 2, Golden Chub 20, Brook Perch 2, River Minnow 1; bait 2 to 0).
- Debug menu to the Buried Citadel (tier 3): arrived with 5 hearts. Standing against each kind of enemy in the first room for 6 s cost half a heart per hit, 5 or 6 hits each (one a second, the invulnerable time). A Static Mite fell to two Strike presses. The golem's slam was not seen.
- Debug menu to bosses, with a bot that stands by the boss and strikes without pause through the engine's hit path (not by keys), topping the hero up when low: Crystal Colossus 7 openings in 22 s, 1 hit taken; Tempest Wyrm 6 openings and 2 health left when the run was stopped at 40 s, 5 hits taken; Cragback 4 openings in 10 s, 5 hits taken. The bot ignores the real approach, the dodging and the spell set-ups, so the times are a floor, not what a player will see. Living Engine and Severed Titan took no damage from that bot in 40 s (they need their spell mechanics), so their length in a browser was not measured.
- Emulated phone, 390 x 844 portrait: the deck appears, the stick moves the hero, WHEEL is dimmed and shows the notice before the first spell, the wheel opens with touch wording once spells are known, the five action buttons are 62 to 69 px, MENU opens the pause menu. The game was started through the engine in this session, not by tapping through the title and naming screens.
- The editor opens on the overworld (240 x 216, 704 entities). The only failed request was the browser's own `/favicon.ico`.

Not verified in a browser this round: the gateway closing effect, town
banners, the new signs and map changes, Vaelkor's changes, the Abyssal Maw
lob, poison water, drops, gifts and the shop name plate, the skip prompt,
import confirm and settings hand-off, every editor change, landscape and
rotation on the phone. These rest on headless tests, or on reading the
code where the change is CSS.

## Third fix round, watched in a browser

The fixes of the third round were watched in headless Chromium on the
built game: once with real key presses, once with emulated touch at
390 x 844 and 844 x 390. State was read, and positions and flags were set
up, through the debug hook. No page or console errors in the keyboard
runs. **No person played and no real phone was used.**

Seen working, keyboard:
- Town banners in all 8 towns; the town name, not "Aldermere", on leaving a house; the closing gateway (three guardians); the two-press skip prompt in a real new game.
- "Marta gave you the Angler's Ring!" on its card; 13 quest items and Fine Bait each with their own picture; Back on shop choices and on the ending's second question.
- D06 mill gate and D04 Crystal Gallery, each on one screen with its switch; five hint signs.
- The throne scene from its real trigger; Vaelkor back at full health after leaving; 33 of his wind-ups with the hero in far corners, 32 with him in view (the other is drawn around the hero).
- GUARD readable on six bosses; all 23 bosses walked into without the hero getting stuck; hero and villager draw order.

Seen working, emulated touch: 44 px rows and name keys, dimmed icons,
touch wording, the spell wheel, rotation in both directions (it pauses and
drops the stick), editor pinch, Play here and toasts.

Combat by a scripted touch player that reacts 220 to 400 ms late and knows
the rules: three ordinary rooms took 2.5 to 5.8 s and cost 0 to 3
half-hearts (12 runs); the Severed Titan was beaten 4 times out of 4 in 23
to 25 s for 5 or 6 of 12 half-hearts, in 6 openings. The same script with
the wrong tactic died to the Veilkeeper in 24 s. Verdict: rooms fair and on
the easy side, the Titan fair; a first-time player will be slower and take
more hits.

Faults found by those runs, fixed afterwards (`tests/fix_browser_round3.test.ts`):

| Fixed | How it was checked |
|---|---|
| The shop name plate was never drawn on a choice | Test on what is drawn for every shop script; seen in the browser with a set-up choice |
| An enemy killed far out on the water left its crowns in deep water | Tests at 4, 6 and 8 tiles; in the built game the two reported spots now resolve to dry floor (no new kill was played) |
| The first ware was bought by one tap | Test; seen in the browser: 200, 200, then 165 crowns |
| Touch players were told to "press left or right" and shown Keyboard and Gamepad help | Test; both screens seen in the browser in portrait |

Not watched: GUARD on Abyssal Maw, drops over pits and lava, fishing
prompts on touch, the out-of-phase outlines, the engine's door messages,
the stuck-block reset and the Counterweight Room, other late bosses and
Vaelkor played properly from start to end, Safari, Firefox, real devices.

## Fourth round: known issues and the late bosses

The open items of `docs/KNOWN_ISSUES.md` were worked through (tests
`fix_known_issues_engine`, `fix_content_round4`), and Vaelkor, the finale
and seven late bosses were played from start to end in headless Chromium
by a scripted player using real key presses, who sees shots and boss states
200 to 400 ms late. **No person played.** It aims and dodges better than
most people, so read the times as fast and the losses as low.

| Fixed after those runs | How it was checked |
|---|---|
| Vaelkor could be opened again before he had attacked; too many heart drops | Test: a player who casts every frame meets at least 2 attacks before each later opening; browser fights below |
| His fan, ring and volley had the same warning | Seen in browser pictures: rays, a closing circle, gathered rubble |
| The surrender left the hero on top of Vaelkor, or off screen after a reload | Test at all six places he can fall; seen in the browser both ways |
| Release: the light came out of the hero and was gone before the line about it | Test; seen in the browser |
| The last lines spoke of the bank while the pair stood in a meadow | Test for both endings; seen in the browser for both |
| A reload at the choice left the player with no direction | Test; seen in the browser |
| The Veilkeeper gave no warning from the other world, and turned white on a pale floor in this one | Test for the other world; both seen in the browser |
| The Veilkeeper was too short | Test of the limit per shift; browser fights below |
| A frozen tentacle of the Maw looked unfrozen, or about to slam | Test for the blinking; the ice seen in the browser |
| The Unseen could be revealed off screen | Test over 12 random starts; one browser fight |
| Betweenwalker's ring warning and its opening were hard to read | Seen in the browser: violet glow with a hard edge, stars while spent |
| Cinderlord called crawlers into the wall; his touch drained a cornered hero | Test along the whole width of the room for the first; one browser run in the corner for the second |
| "GUARD" covered the Living Engine's relay count; the dog covered the hero in fights | Seen in the browser; test for the draw order |

Fights on the fixed build (arrival by the Debug menu, no cheats):

| Fight | Hearts | Result | Time | Hearts lost |
|---|---|---|---|---|
| Vaelkor, dodging, casts as soon as he can | 7 | won 4 of 4 | 87, 91, 93, 110 s | 1.5, 0, 0, 1.5 |
| Vaelkor, never dodges | 7 | won, 1.5 hearts left | 85 s | 8.5 (3 healed) |
| Veilkeeper | 6 | won 2 of 2 | 27, 25 s | 5, 1 |
| Betweenwalker | 6 | won | 14 s | 0 |
| The Unseen | 5 | won | 36 s | 2 net |
| Living Engine | 5 | won 2 of 2 | 56, 57 s | 0.5, 1.5 |
| Abyssal Maw | 3 | lost, the boss had 6 of 32 health left | 82 s | 3 |
| Cinderlord, 6 relics | 6 | won | 15 s | 0 |
| Cinderlord, 0 relics | 3 | lost | 23 s | 3 |
| Burrowing Horror | 4 | won once; one run void (the bot stood in the doorway and never struck) | 16 s | 0.5 |

The Betweenwalker, Unseen and Maw fights, and the 6-heart Cinderlord win,
were played just before the last small changes of this round (the
Veilkeeper's health, Cinderlord's touch, the relay text), which do not
touch those fights except Cinderlord's.

Also looked at in the browser: all eight new dungeon fronts (the first two
walked into), the two tonic pictures, the "Dodge: back" hint, and one
emulated touch session at 390 x 844 (title, the deck, walking into the
Sunken Palace with the stick, the pause menu, a choice with BACK). No page
or console errors.

Tests changed: one word in `fix_text_voice` (Mika is now Eskil), and
`dieAndContinue` in `e2e_run.ts` clears drops first, because the helper
holds the hero on top of the boss and he picked up a crown.

## The opening and the first-time players

Four automated players who knew nothing of the game (desktop, phone, two in
dungeons) played the build. What they ran into, and what now guards it:

| Found | Guard |
|---|---|
| A defeat at the first dungeon door sent the hero back to the lake | `fix_first_players`: last waystone or dungeon door, also on Continue |
| Closed doors were bare walls from the far side | `fix_first_players`: every doorway of every dungeon map; key and look from behind |
| Coil doors and half-powered doors gave no sign | `fix_first_players`: flicker, lamps |
| Blows into deep water; currents like walls | `fix_first_players` |
| The first fight on a phone: back to the water, creature out of the picture | `fix_first_players`: start place, 300 frames in view |
| No direction to the lake | `fix_first_players`: the dog stays in the picture and ends at the spot |

Then the whole opening was played through with real key presses and with
emulated touch (390 x 844) on the built game, from the bed to the free world:
no page or console errors, fight won at the first try on both. That run found
one more: walking up to the fishing spot put the hero in the water. He now
stops at the edge. Skipping one scene and the whole opening was also done by
keyboard.

Tests changed because they encoded the old behaviour or wording: `e2e`,
`e2e_deaths` (place of return; door twins), `opening` ("Stick", words after a
skip), `fix_playtest2` (skip prompt names the real key; wheel hint),
`ui_playtest` (strip opacity read from the code), `world_qa` (one crack under
the breach, not four), `story` (new op `calm`).

## Echo in place of Rift

Full run at the end: **113 test files, 1853 tests, all passing**. Type check and build pass; `build:maps`: 59 maps,
0 errors, 0 warnings.

| What | How |
|---|---|
| The rules of Echo: one at a time, what ends it, what it holds, whom it draws, the strike in the same tick | `echo`, `lure`, `lure_creatures`, `lure_guardians`, `bells`, `stoneguard` |
| Echo's health: how much, what hurts it (ways of attacking, every guardian, machines, poison), how it breaks, nobody left out, attacks that last strike each of them once, the wait shown on the spell button | `echo_harm`; with one half-heart: `d08`, `d08_fights` (and one heart against all three guardians of Echo), `echo_world` |
| The Fractured Temple: every state of every room searched, with and without Echo and Blink; no trap, no lost key, keys in any order, also if the echo breaks in any of these states | `d08_solver` (independent of the game code) |
| The same temple from door to relic with real inputs, both optional rooms, coming back later | `d08`, `e2e*` |
| Choirmaster and Veilkeeper won by a scripted player with 3 hearts; every warning at least 0.6 s | `d08_fights` |
| The older dungeons with an echo in hand: no trap, no key lost | `echo_old_dungeons`, the solvers of d01 to d07 |
| The places outside (long gap, farm, caravan ring, orchard, walled garden, pillar hall) | `echo_world` |
| What the first players of Echo ran into: a lost press, jumping rafts, an echo stuck in a pose, a way that a stone held open, Rootmaw | `echo_fixes`, `lure_guardians` |
| Nothing of the second world is left in code, maps, texts or scripts | `no_second_world` |

Tests about Rift were replaced by tests about Echo that ask at least as much. The shutter of the Warded Cell is
gone (a key door let the hero out anyway), so its test now asks that the fight comes in two waves and that the
way back is never shut. Looked at in the built game in Chromium: most rooms of the temple, both guardians,
Vaelkor's last stage, the places outside. No person has played any of it.
