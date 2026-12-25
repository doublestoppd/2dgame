# Test report

Status of each acceptance criterion from the full-game directive (section 7),
with the method used. "Headless" means the real game simulation driven by
scripted input in Vitest (no browser); "browser" means the built game in
headless Chromium through Playwright. **No human has played the game by hand
and no real phone, physical gamepad, Safari or Firefox was available**, so
feel, difficulty and real-device behaviour are not verified.

Automated suite at the time of writing: **38 test files, 511 tests, all
passing** (`npm test`, about one minute). Production build: passing. Browser
smoke run (title, intro, overworld, towns, dungeons, the Veil, boss rooms):
no page errors.

| Criterion | Result | Method and limits |
|---|---|---|
| Start to end: new game, intro, wand, eight dungeons, final boss, stabilisation, both endings | **Pass (headless)** | `tests/e2e*.test.ts` plays from New Game to the credits on the shipped maps in four pair orders, through the real entrance seals, real boss vulnerability loops, relics, story scenes, the breach, the citadel halls, the four-phase final fight, and both ending branches; saves are reloaded at five points. Limits: the hero is kept alive artificially, dungeon rooms are crossed by teleport (each dungeon's own walkthrough and solver tests cover the inside), and only the first legs of the overworld are walked step by step. Not played by a human. |
| Naming screens, title flow | **Pass (browser, emulated input)** | Driven with keyboard, mocked gamepad and emulated touch. |
| All 16 pair orders, early-gate refusals, one-of-a-pair does not unlock the next tier | **Pass (headless)** | `tests/engine.test.ts` on a synthetic world using the real engine and progression rules (16 orders); four orders repeated on the real maps in the end-to-end tests. |
| Partial completion (spell without relic, boss down but relic not taken) | **Pass (headless)** | Engine and per-dungeon tests assert the relic cannot be taken early, appears after the boss, and is granted once. |
| Dungeon integrity: reachability, floors, keys in every spend order, boss-key gating, escape and re-entry, no sibling-spell requirement | **Pass (static solver + headless)** | Every dungeon has a tile-level solver test (`tests/d0N_solver.test.ts`) that explores every order of opening key doors and proves the spell is obtainable without it, the boss needs it, the sibling spell is never needed, all chests are reachable and no state traps the player. Limits: solvers do not model timing, combat or exact block pushing; those are covered only by each dungeon's scripted walkthrough. d03's solver does not search two blocks dragged out of their rooms at once. |
| Bosses require their spell, have telegraphs, are winnable with 3 hearts | **Pass (headless, scripted player)** | Fight tests for d01-d05, d07, d08 and the final boss drive a scripted player with real inputs at 6 HP and no relics; non-spell damage is asserted to do nothing. d06's bosses are covered by its walkthrough and a stand-still test rather than a full scripted fight. Several bosses look easy for a perfect bot; human difficulty is untested. |
| Persistence: save, load, export, import, damaged saves | **Pass (headless + browser)** | Round-trip, damaged-field repair, newer-version rejection, backup fallback, export and import of a file, garbage import refused. No older save versions exist yet, so migration is untested beyond the version check. |
| Death keeps items, keys, flags; respawn point | **Pass (headless)** | `tests/engine.test.ts`, `tests/e2e_deaths.test.ts` (including after a rest point and in a boss fight). |
| No duplicate rewards (chests, relics, quest rewards, shop once-items, boss drops) | **Pass (headless)** | Asserted in engine, dungeon, towns and end-to-end tests on re-entry and repeat interaction. |
| Interruption after boss defeat, before the relic | **Pass (headless)** for dungeons. **Partly** for the finale: the game now saves the moment a boss falls and the finale can resume, but resuming the finale from such a save was not re-tested after that change. |
| Controls: keyboard | **Pass (browser)** | Every binding and every menu. |
| Controls: gamepad | **Pass (browser, mocked pad)** | Standard-mapping pad fed through a mocked `navigator.getGamepads`. No physical gamepad tested; non-standard mappings are not handled. |
| Controls: touch | **Pass (browser, emulated)** | Phone viewports, virtual stick plus simultaneous button, tapping menus. Not tested on a real phone; safe-area insets checked by reading the CSS only. The accidental-zoom fix was not confirmed on a real device. |
| Movement rules: 8-way with normalised diagonals, dodge, swimming, hazards | **Pass (headless)** | `tests/movement.test.ts`, `tests/collision.test.ts`, `tests/engine.test.ts`. |
| World: 24 x 24 extent, connections, starter dungeons reachable without spells, later tiers gated | **Pass (static + headless)** | `tests/overworld.test.ts` flood-fills the real map for each spell tier and casts the right spell at every road gate in the engine; `tests/world_qa.test.ts` walks from the start to both first dungeons, every Willowbrook door, Leafhollow and Stillwater with real input. |
| No swim / Blink / Rift sequence breaks | **Partly** | The flood-fill treats deep water as swimmable and later-tier coasts are walled. Blink is modelled only approximately; Rift on the overworld was not searched exhaustively. Entrance seals enforce the tier order regardless. |
| Fast travel respects gates; dog travels along | **Pass (headless)** | All 16 waystones activated and travelled between; dungeon seals still apply after travel. |
| Fog reveals only explored cells and persists | **Pass (headless + browser screenshot)** | |
| Regional restoration persists | **Pass (headless)** | Rift creatures and corruption around each dungeon disappear when its rift closes. Town dialogue changes are checked by the towns test. |
| Editor: terrain, collision, entities, transitions, undo/redo, export/import, validation, playtest of changed data, never touches the player save | **Pass (headless + browser)** | 39 editor tests; browser run on real maps: paint, undo/redo, revert, touch painting, playtest from a clicked tile with a test inventory, real save untouched. Limits: creating a whole new dungeon floor end to end in the browser was not exercised; the full 240 x 216 overworld was exercised in the editor only for loading and playtest by the later QA pass, not for long editing sessions. |
| Build quality: asset paths, runtime errors, placeholder text | **Pass (browser smoke)** | Built site served under the `/2dgame/` sub-path; no page errors. All art and sound are generated in code, so there are no asset files to break. Every character used in game text has a glyph (test). |
| Performance | **Partly** | Frame times in headless Chromium stayed under a frame unthrottled on the overworld; occasional long frames under 4x CPU throttling were seen while other work was running on the same machine. Not measured on a phone. |
| Audio | **Partly** | Signal levels, track switching, muting and tab-hidden behaviour verified in Chromium. Nobody has listened to the music or the mix. |
| Deployment to GitHub Pages | **Pass** | The Actions build and deploy jobs succeeded for the pushed commits and the live site served the new build (checked by fetching it). |
