# Echoes of Aldermere

A top-down 2D action-adventure that runs in a web browser, with its own visual map editor.

You play an adult fisherman from the village of Willowbrook. A rift opens at his fishing
spot, the old wizard Oswin dies closing it, and Oswin's soul ends up inside the fisherman's
dog. With the wizard's wand - used for a close strike, a ranged bolt and eight spells - the
two of you close eight ancient gateways across the land of Aldermere, cross into the
Shattered Veil, face its lord Vaelkor, and finally decide what becomes of the wizard and
the dog.

Everything in this repository was made for this project: the code, the story, the maps,
the pictures (drawn by code) and the music and sounds (synthesised by code). There are no
image, audio or font files.

Other documents:

| File | What it is |
|---|---|
| `docs/EDITOR_GUIDE.md` | Step-by-step guide to the map editor, for non-programmers |
| `docs/CONTENT_MANIFEST.md` | Generated list of everything in the game, with real counts |
| `docs/DECISIONS.md` | The creative and technical decisions that were made, why, and where to change them |
| `docs/ASSETS.md` | Where every picture, sound and dependency comes from, and the licences |
| `docs/ENGINE.md` | Technical reference for people adding content or code |
| `docs/WRITING.md` | Voice guide, cast sheet and glossary for all player-visible text |
| `docs/design/` | The original design document and the directive this build follows |

## Quick start

You need [Node.js](https://nodejs.org) version 22 (the version the automatic build uses;
development here was done on 22 as well).

```
npm install      # once, downloads the build tools
npm run dev      # starts a local web server
```

`npm run dev` prints an address, normally `http://localhost:5173/`. Open it in a browser:

- `http://localhost:5173/` is the game.
- `http://localhost:5173/editor.html` is the map editor (also reachable from the game's
  title screen: MAP EDITOR).

Leave the terminal window open while you play or edit; press Ctrl+C in it to stop the server.

## All commands

| Command | What it does |
|---|---|
| `npm install` | Downloads the development tools into `node_modules/`. Run once, and again after `package.json` changes. |
| `npm run dev` | Local server for playing and editing. Changes to files show up after a page reload. |
| `npm run build` | Checks the code for type errors, then builds the finished website into `dist/`. |
| `npm run preview` | Serves the already built `dist/` folder locally, to check the build before publishing. |
| `npm test` | Runs the automatic tests once (Vitest). Slow or small machines: `npx vitest run --maxWorkers=1`. |
| `npm run test:watch` | Runs the tests again whenever a file changes. |
| `npm run typecheck` | Only the type check (`tsc --noEmit`). |
| `npm run build:maps` | Regenerates the map files in `public/maps/` from the sources in `content-src/` and prints validation problems. **Read "How content is organised" before running this - it overwrites hand-edited maps.** |
| `npm run manifest` | Counts the real content and rewrites `docs/CONTENT_MANIFEST.md`. |

## Controls

All three ways of playing work at the same time; use whichever you like. The same table is
in the game under CONTROLS (title screen and pause menu).

| Action | Keyboard | Gamepad (Xbox-style names) | Touch screen |
|---|---|---|---|
| Move (8 directions) | W A S D or arrow keys | Left stick or D-pad | Round stick, bottom left |
| Interact / talk / confirm | E or Enter | A | ACT |
| Strike (close wand attack) | J | X | STRIKE |
| Wand shot (ranged attack) | K | B | SHOT |
| Cast the selected spell | L | RT (right trigger) | SPELL |
| Dodge roll | Space | RB (right bumper) | DODGE |
| Spell wheel | Q | LB (left bumper) | hold SPELL |
| Items and rings | Tab or I | Y | ITEMS |
| Map | M | View / Select | MAP |
| Pause menu | Esc or P | Menu / Start | MENU |

Good to know:

- **Menus:** up/down moves, Interact picks, left/right changes a value (volumes). Dodge,
  Pause or Wand shot goes back. On a touch screen you can also tap a menu row directly;
  in a shop the first tap chooses a ware and a second tap on it buys.
- **Spell wheel:** push a direction to point at a spell and press Interact (or Cast) to
  choose it. Pressing the wheel button again while it is open steps to the next spell you know.
- **Map:** move the cursor with the direction keys; Interact drops or removes a pin (up to 24).
- **Cutscenes:** Interact (or Strike) advances the text. Press Pause twice to skip to the next choice or
  the end (the first press asks, so a slip does not lose the scene); nothing is lost by skipping.
- **Naming screen:** on a keyboard you can simply type; Backspace deletes; names have up to
  8 letters. Leaving a name empty uses FINN and BISCUIT.
- **Swimming:** walk into deep water. You cannot attack, cast or dodge while swimming.
- **Pushing blocks:** walk against a block for a moment.
- **Touch controls** appear by themselves on phones and tablets (or when the screen is first
  touched). To force them on a computer, add `?touch=1` to the address. They rearrange for
  portrait and landscape. Several fingers work at once (move + attack). The ACT button
  renames itself for what you face (Talk, Read, Open...), and the gear icon opens touch
  settings: button size, opacity, left-handed layout, labels and vibration (Android only).
  The game can be added to a phone's home screen from the browser's share menu.
- **Gamepads** use the browser's "standard" layout. The stick has a dead zone of 25 %.
- **There is no screen for changing the key or button assignments.** They are fixed in
  `src/platform/keyboard.ts` and `src/platform/gamepad.ts`.
- Settings (pause menu or title screen): music volume, sound volume, REDUCE FLASHES.

## How saving works

- **It saves by itself.** There is one save slot. The game writes it whenever something
  lasting happens: entering a map or building, opening a chest, getting an item, a story
  step, changing a setting. There is nothing to press. (It waits until a cutscene has
  finished, and it does not save while the "YOU FELL" screen is showing.)
- **Where:** in the browser's own storage for this website (`localStorage`, entry
  `eoa.save.v1`). It is not a file on disk and it is not sent anywhere. That means the save
  belongs to *this browser on this device at this web address*: the game on
  `localhost:5173` and the same game on a public website have separate saves.
- **Backup:** before each write the previous good save is copied to a second entry
  (`eoa.save.v1.bak`). If the main entry is ever unreadable, CONTINUE uses the backup.
- **Export (make a file):** during play open the pause menu, then SETTINGS, then EXPORT SAVE
  FILE. The browser downloads `aldermere-save-<name>.json`. Keep that file somewhere safe.
  (This entry is only in the pause menu's settings, not in the title screen's.)
- **Import (load a file):** on the title screen choose IMPORT SAVE FILE and pick the file.
  It is checked first; a file that is not a save, or one from an older
  version of the game, changes nothing. A good file replaces the
  current save and the game starts from it.
- **New versions** arrive by themselves: an open tab notices a newer release when you come back to it or sit at the title
  screen, saves, loads itself and puts you back where you stood. If you have played on in a second tab, that save is kept.
- **Moving to another device or browser:** export there, import here.
- **NEW GAME** asks before replacing an existing save. Export first if you want to keep the
  old adventure - the automatic backup is overwritten again soon after.
- **When the hero falls,** nothing is lost: every item, key, spell, opened chest, quest
  step, map discovery and crown is kept. CONTINUE puts you back with full hearts at the
  last rest point (a fire you rested at) you used on that map, or else at the door you last came
  in by. Outdoors that is the last waystone or dungeon entrance you walked past. Enemies and unfinished puzzles of the area start over; opened doors and beaten
  bosses stay as they are.
- **After closing the browser,** CONTINUE starts at the last door, waystone or entrance you
  came through (rest-point positions are only remembered while the page stays open).
- **Things that erase the save:** clearing the browser's site data, private/incognito
  windows (the save is gone when the window closes), some "clean up on exit" settings. Use
  EXPORT SAVE FILE for anything you care about.
- **Playtests started from the editor never read or write the real save.**

## How to play from start to credits

Choose NEW GAME and name the fisherman and his dog. The opening is played, not only watched:
get up, walk through Willowbrook behind the dog, meet an old man on the road, fish, and then
see what comes out of a hole in the air by the lake. After a first fight with the old man's
wand the world is open. While a scene runs, Pause pressed twice skips that scene (on touch the
SKIP button). To skip the whole opening, pause and choose SKIP THE OPENING: you start by the
lake after the fight, and a few lines tell you what happened. From then on the dog follows you outdoors and will
tell you where to go if you talk to him. The eight gateway dungeons come in four pairs
("tiers"); inside a pair you may do either one first (except in the first), but both must be finished - boss
beaten and its relic (an Aetherstone) picked up - before the next pair unseals. Tier 1 is
the Overgrown Sanctuary (north-west, a little past Leafhollow; you win the **Flame** spell)
and then the Sunken Palace (north-east, in the lake by Stillwater; **Frost**): it lies in
deep water, so first get the cork vest from the harbourmaster on Stillwater's breakwater. Tier 2 is the Forgotten Mines (highlands beyond
Stonehaven; **Telekinesis**) and the Whispering Tower (frozen north past Frostwick;
**Gale**). Tier 3 is the Buried Citadel (desert beyond Sunwell; **Lightning**) and the
Hollow Crypt (marshes near Reedbank; **Revelation**). Tier 4 is the Shattered Fortress
(volcanic wastes east of Emberstead; **Blink**) and the Fractured Temple (far north-east,
past Veil's Edge; **Echo**). Every dungeon works the same way: explore, find small keys for
locked doors, the map and the compass, beat the miniboss, touch the stone tablet in its room to get the dungeon's spell, use it
to reach the gateway key, and beat the boss - which can only be hurt with that dungeon's
spell. Spells have no mana, only a short cooldown, and they also open roads in the
overworld: Flame burns roots, Frost freezes strong currents, Telekinesis clears rockfalls,
Gale blows away fog, Lightning opens old wards, Revelation shows hidden bridges, Echo
holds a plate down or strikes a second bell. After each
finished pair, step outside for a story scene. With all eight relics the breach at the old
fishing spot opens into the Shattered Veil; walk through it to Vaelkor's Citadel and win
the four-part final fight (each part is opened by one of two spells - Oswin calls out
which). Then the story asks you to choose: release Oswin's soul, or let wizard and dog stay
as one. Each choice has its own epilogue, followed by the credits. Afterwards CONTINUE puts
you back in the world to finish side quests; the choice cannot be made again on that save.

Optional things along the way: 8 settlements with shops and side quests, awakened waystones
for fast travel (touch one, then travel between any you have touched), 12 caves, optional
bosses, fishing spots, rings (wear two at a time) and heart fragments (four make a new
heart). None of them is needed to finish. `docs/CONTENT_MANIFEST.md` lists them all.

## Project layout

```
index.html, editor.html   the two pages: game and map editor
public/maps/              THE MAPS THE GAME LOADS (one .json per map + index.json)
src/content/              story and balance data as .json: scripts (dialogue), quests,
                          shops, rings, items, spells, enemies, fish, looks, ending texts
src/core/                 rules shared by game and editor: map format, tiles, entity
                          types, tier/progression rules, movement, collision
src/game/                 the game itself: player, spells, enemies, bosses, menus, saves
src/platform/             browser side: drawing, the code-drawn art, synthesised audio,
                          keyboard / gamepad / touch, storage
src/editor/               the map editor
content-src/              programs that GENERATE the maps (see the warning below)
scripts/manifest.ts       writes docs/CONTENT_MANIFEST.md
tests/                    automatic tests
docs/                     documentation
.github/workflows/        automatic build, test and publishing
dist/                     the built website (created by npm run build; not kept in git)
```

## How content is organised - please read before editing maps

**The files in `public/maps/` are the truth.** They are exactly what the game loads and
exactly what the editor opens and exports. `npm run build` and the automatic publishing
use them as they are.

They were first produced by programs: each file in `content-src/maps/` describes one map or
a group of maps in code, and `npm run build:maps` runs them all and **writes the results
over the files in `public/maps/`**.

### The trap

If you change a map in the editor, put the exported file into `public/maps/`, and later
anyone runs `npm run build:maps`, **your edited map is silently replaced by the generated
version.** Git will show the file as changed, but nothing warns you.

The protection is a small list: **`content-src/keep.json`**. Any map id in that list is
skipped by `npm run build:maps` (it prints `kept (hand-edited): <id>`). The file does not
exist until someone creates it. It is a plain text file with map ids in square brackets:

```json
["d01_f1", "wb_home"]
```

### Two ways of working - pick one per map

1. **Editor workflow (no programming).** Edit the map in the editor, export it, put the
   file in `public/maps/`, add the map's id to `content-src/keep.json`, commit both.
   From then on the map belongs to the editor. The full walk-through is in
   `docs/EDITOR_GUIDE.md`.
2. **Generator workflow (programming).** Change the source in `content-src/maps/`, run
   `npm run build:maps`, commit the changed files in `public/maps/`. Never do this for a
   map that is in `keep.json` - the generator's version of that map is out of date.

### Sample: change a dungeon room and play it, without touching code

1. `npm run dev`, then open `http://localhost:5173/editor.html`.
2. **Maps** tab, search `d01`, click **Overgrown Sanctuary** (`d01_f1`).
3. Paint tiles with **Brush (B)**; press **V**, click a chest, drag it, and change its
   **Contents** (for example `crowns:100`); add an **Enemy** from the **Things** tab and give
   it a real **Enemy id** such as `d01_mossling`.
4. Clear the **Problems** list, set **Test inventory**, and press **Playtest** (or
   **Playtest from here**). The game opens in a new tab on your edited map.
5. **Export this map**, put the downloaded `d01_f1.json` into `public/maps/`, add
   `"d01_f1"` to `content-src/keep.json`, run `npm test`, commit.

`docs/EDITOR_GUIDE.md` explains every step in detail.

More things to know:

- **New maps made in the editor:** `npm run build:maps` also rewrites
  `public/maps/index.json` (the list of maps) from the generated maps only, so a map that
  exists only as an editor export **drops out of the list** even if it is in `keep.json`.
  After running `build:maps`, restore `index.json` (from git, or export it again from the
  editor). If nobody runs `build:maps`, this never happens.
- For a kept map, the validation that `build:maps` prints checks the generator's version,
  not your edited file. Use the editor's Problems panel for edited maps.
- **The tests play the real maps.** Many tests load `public/maps/` and play through the
  dungeons. If you move or remove something a test relies on (a key, a door, a boss), a
  test can fail, and then the automatic publishing stops (see below). Run `npm test`
  after map changes; small changes such as extra chests, enemies or decoration are normally
  fine.
- **Dialogue, quests, shops, rings and other tables** live in `src/content/` as `.json`
  text files and are edited by hand. One more generator exists: the townspeople, their
  dialogue and the side quests (`src/content/scripts/town_*.json`, `quest_*.json`,
  `src/content/quests/quests.json`, `src/content/looks/towns.json`) were written by
  `content-src/towns/gen.ts`. It is *not* part of `build:maps` and only runs if someone
  starts it by hand (`npx tsx content-src/towns/gen.ts`), in which case it overwrites
  those files.

## Publishing with GitHub Pages

The repository contains a ready workflow, `.github/workflows/pages.yml`. **This describes
what the file is set up to do; nobody has confirmed here that the game has actually been
published anywhere.**

- It runs on every push to any branch, and can be started by hand from the repository's
  Actions tab.
- The **build** job installs the tools (`npm ci`, Node 22), runs all tests (`npm test`),
  builds the site (`npm run build`) and stores the `dist/` folder as the page to publish.
  If a test or the type check fails, it stops there.
- The **deploy** job publishes that folder to GitHub Pages - **only when the push was to
  the repository's default branch** (usually `main`). Pushes to other branches are built
  and tested but not published.
- One-time setup on GitHub: repository **Settings > Pages > Build and deployment >
  Source: GitHub Actions**.
- **Address:** a project site is served at `https://<user>.github.io/<repository>/`. The
  build uses relative addresses throughout (`base: './'` in `vite.config.ts`), so it works
  in that sub-folder, at a custom domain, or from any other folder without changes. The
  editor is published too, at `.../editor.html`.
- The workflow does **not** run `npm run build:maps`; it publishes the map files that are
  committed in `public/maps/`.

Any other static web host works the same way: run `npm run build` and upload the contents
of `dist/`. The game cannot be started by double-clicking `dist/index.html` - browsers
block loading the map files from a `file://` address; it needs a web server
(`npm run preview` is one).

## Browsers and known limits

- **What was checked for this document:** the editor workflow in `docs/EDITOR_GUIDE.md`
  and an editor playtest were run in Chromium (headless, driven by a script). The
  automatic tests run the game rules without a browser. Firefox, Safari, real phones and
  tablets and physical gamepads were **not** checked here. The code uses only standard
  browser features (Canvas 2D, Pointer Events, Gamepad API, Web Audio, localStorage), but
  treat those platforms as unverified until someone tries them. Wider test results and
  known issues are recorded in [docs/TEST_REPORT.md](docs/TEST_REPORT.md) and [docs/KNOWN_ISSUES.md](docs/KNOWN_ISSUES.md).
- **Sound starts after the first key press, click or tap.** Browsers do not allow a page
  to make sound before that. Until then the game is silent; nothing is broken.
- **Storage:** saves and the editor's working copy use `localStorage`, which browsers limit
  to a few megabytes per site and may clear (see "How saving works"). A save is a few
  kilobytes. If storage is full or switched off, the game still plays but cannot save, and
  the editor shows a red warning banner telling you to export your work.
- **Text is capitals only.** The built-in pixel font has A-Z, digits and common
  punctuation; dialogue is written normally and drawn in capitals. Accented letters and
  other alphabets are not drawn.
- **The picture is 160 x 144 pixels**, scaled up in whole steps so pixels stay sharp. On
  very large or oddly shaped screens there are black borders.
- **One save slot,** no cloud saves, no accounts, no online features.
- **No key or button remapping screen.**
- **The editor has a phone and tablet layout** (bottom toolbar, slide-up panels, one finger
  uses the tool, two fingers move and zoom). It was checked only in an emulated phone
  browser, not on real devices; mouse and keyboard remain the most comfortable way to edit.
- **Game consoles:** the code keeps game rules separate from browser code so a port is
  possible later, but nothing has been built or tested for any console.

## Credits and licence

- All artwork is drawn by program code in this repository (`src/platform/art/`,
  `src/game/sprites.ts`, the boss files in `src/game/bosses/`), and all music and sound is
  synthesised by code (`src/platform/audio.ts`, `src/platform/audio/songs.ts`). The text
  font is a 3 x 5 pixel font defined in `src/platform/pixelFont.ts`. No third-party art,
  audio or fonts are included. Details: `docs/ASSETS.md`.
- The only outside software is development tooling (Vite, TypeScript, Vitest, tsx, Node
  type definitions - MIT and Apache-2.0 licences). None of it is shipped inside the game.
- This repository contains **no licence file**: no licence has been chosen for the game
  itself, so by default all rights stay with the owner. The title "Echoes of Aldermere" and
  the names used in it are working names that have not been checked for commercial use.
- The design names *The Legend of Zelda: Link's Awakening DX* as a reference for scale and
  feel only; no assets, maps or text were taken from it.

## Debug menu

Pause the game and choose **Debug** for testing tools: jump to any dungeon entrance (earlier tiers are marked finished so you arrive with the right spells), jump straight to any boss or miniboss (a main boss also grants that dungeon's spell; a miniboss puts it back into its tablet; the final boss grants all eight; a beaten boss is revived for a rematch), jump to any waystone or the Veil, and switch on invincibility, one-hit kills, no cooldowns or walking through walls. It can also heal, add hearts, crowns, rings, all spells, dungeon keys, wake every waystone and finish all dungeons. The switches reset when the page reloads, but everything else changes your current save like normal play does, so export your save first (Pause, Settings, Export save file) if you want to keep it clean.
