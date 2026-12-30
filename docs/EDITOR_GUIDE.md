# Map editor guide

This guide is for the owner of the game, not for programmers. It explains how to change
the world of Echoes of Aldermere with the built-in map editor: paint the ground, move
chests, add enemies, link maps together, try the result at once, and put it into the game.

Button and panel names are written **in bold** exactly as they appear on screen.

Contents

1. Opening the editor and finding your way around
2. Sample workflow: change a dungeon room and playtest it
3. Putting your change into the game (export, `public/maps/`, `keep.json`, commit)
4. Adding a new map and linking it to the world
5. What every "thing" is for
6. Writing conditions ("Exists when", "Usable when" ...)
7. Writing items (chest contents, rewards)
8. Flags in one minute
9. Keyboard shortcuts
10. Safety net and limits

---

## 1. Opening the editor and finding your way around

1. In a terminal in the project folder run `npm run dev` and leave it running.
2. Open `http://localhost:5173/editor.html` in a browser on a computer (mouse and keyboard).
   The game's title screen also has a **MAP EDITOR** entry.

The editor opens on the overworld. The screen has four areas:

- **Top bar** - **New map**, **Resize**, **Delete**, **Undo**, **Redo**, **Import**,
  **Export this map**, **Export changed maps**, **Revert**, **Playtest**,
  **Test inventory**, **Help**, and a link **Open game**. The yellow text is the map you
  are editing; a dot (●) after it means it has changes.
- **Left panel** - the **Tool** buttons, **Paint with**, **Brush size**, the **Layer**
  buttons, four check boxes, and four tabs: **Tiles**, **Terrain**, **Things**, **Maps**.
- **Middle** - the map. Zoom buttons (−, +, **Fit**) are at its bottom edge.
- **Right panel** - **Overview** (a small picture of the whole map; click it to jump
  there), **Map** (the map's name and settings), **Selected thing** (the settings of
  whatever you clicked) and **Problems**.
- **Bottom line** - tells you what just happened, and what is under the mouse pointer
  (tile position, tiles, terrain, the thing there).

Words the editor uses:

- A **tile** is one 16 x 16 pixel square of picture. One game screen is 10 tiles wide and
  9 tiles high; with **Show grid** ticked, the brighter lines mark whole screens.
- A map has three picture **layers**: **Ground** at the bottom, **Objects (on the
  ground)** such as trees, walls and furniture, and **Foreground (over the hero)** such as
  treetops and arches.
- **Terrain** is separate from the picture. It says what a square *does*: normal ground,
  wall, deep water (swim), shallow water, pit, lava, poison water, current, ice. With
  **Show terrain colors** ticked each kind is tinted; the **Terrain** tab is the legend.
- **Things** are everything that is not a tile: where the hero appears, doors between
  maps, characters, chests, enemies, switches, rooms ... Each thing has an **Id** (a short
  name that must be unique on its map) and settings.

Moving around: turn the mouse wheel to zoom, hold **Space** and drag (or drag with the
right or middle mouse button) to slide the map, use the arrow keys, or click in
**Overview**. Press **0** to see the whole map. Press **F1** any time for the built-in help.

**Your work is kept automatically** in this browser while you edit. Nothing in the game
changes until you export files and put them into the project (part 3).

---

## 2. Sample workflow: change a dungeon room and playtest it

We will change a room of the first dungeon, the Overgrown Sanctuary. Its map id is
`d01_f1`. Steps 1, 2 and 4 to 10 were run in the editor in a browser while writing this
guide; step 3 (painting) and steps 11 to 13 (moving files) were checked against the code.

### Step 1 - Open the map

1. Click the **Maps** tab in the left panel.
2. Type `d01` into the box **Search maps by name or id**.
3. Under **Dungeons** click **Overgrown Sanctuary** (small text: `d01_f1`).

The top bar now shows **Overgrown Sanctuary (d01_f1)** and the whole dungeon floor fits in
the middle.

### Step 2 - Find a room

A dungeon floor is one big map divided into rooms. Each room is a gray outlined box (a
thing of the type **Room (camera + dungeon map)**) with its id in the corner, for example
`r1_2`. In the game the camera stays inside the room the hero is in.

1. Zoom in with the mouse wheel until the picture is comfortable (2x or more shows the
   id labels of all things).
2. We use the room called **Root Maze**. It is on the left half of the map, a little above
   the middle; its box starts at tile 10, 18 and it contains a chest with the id
   `chest_crowns`. (Watch the bottom line: it shows the tile position under the pointer.)
3. To check you have the right room, press **V** (the **Select (V)** tool) and click an
   empty floor square inside the box. The **Selected thing** panel shows **Type** "Room
   (camera + dungeon map)" and **Name** "Root Maze". Press **Esc** to deselect.

Tip: if there are so many things that you cannot see the floor, uncheck **Show things
(characters, chests, doors...)** for a moment.

### Step 3 - Paint some tiles

1. Click the **Tiles** tab. In **Search tiles** type `d01`. The dungeon's own tiles appear;
   hover over a swatch to read its name and what terrain it has.
2. Click the tile you want, for example the second floor pattern. Clicking a swatch also
   switches to the right layer and to painting with **Tile**.
3. Press **B** (the **Brush (B)** tool) and drag across a few floor squares inside the room.
4. Made a mistake? **Undo** (Ctrl+Z). **Redo** is Ctrl+Y.

Other ways to paint: **Box (R)** fills a rectangle you drag; **Fill (G)** fills everything
connected to the square you click; **Eraser (E)** removes tiles from the active layer;
**Pick (I)** (or Alt+click) picks up the tile under the pointer so you can paint more of it
(on a phone narrower than 430 px there is no Pick button: press and hold on the map instead);
**Brush size** makes the brush up to 5 x 5.

About walls: the check box **Set terrain automatically when painting** is ticked by
default. With it, painting a wall tile makes the square a wall and painting a floor tile
makes it walkable - you do not need to think about terrain. If you want a square to behave
differently from how it looks (an invisible wall, a walkable-looking pit), choose
**Terrain (C)**, pick a kind in the **Terrain** tab and paint that.

Do not wall the room's doorways shut, or the room cannot be entered.

### Step 4 - Move a chest

1. Press **V** (**Select (V)**).
2. Click the chest `chest_crowns` in the Root Maze. It gets a white outline and its
   settings appear under **Selected thing**.
3. Drag it to another free floor square - or hold **Shift** and press the arrow keys to
   nudge it one tile at a time - or type new numbers into **X** and **Y**.

### Step 5 - Change what is in the chest

1. With the chest still selected, find the box **Contents \*** in the **Selected thing**
   panel. It says `crowns:30` (30 crowns of money).
2. Replace the text, for example with `crowns:100`, or `item:potion` (a Red Tonic), or
   `fragment` (a heart fragment). Press Tab or click elsewhere to confirm.
   Part 7 lists everything you can write here; the small **How to write an item** line
   under the box opens a reminder.
3. Check **Big chest** if you want the large chest picture.

Leave the chest's **Id** alone. The game remembers "this chest was opened" by map id plus
chest id; if you rename a chest, players who already opened it can open it again.

Do not change the chests that hold `key`, `bosskey`, `map`, `compass` or a `spell:` unless
you mean to redesign the dungeon - the dungeon needs them to be finishable.

### Step 6 - Add an enemy

1. Click the **Things** tab and, under **Enemies**, click **Enemy**. The bottom line says
   "Click the map to place: Enemy." (The tool switches to **Place (P)** by itself.)
2. Click a free floor square in the room. An enemy called `enemy_1` appears and is selected.
3. **Important:** look at **Enemy id \*** in the **Selected thing** panel. A new enemy
   starts with the id `thorncrawler`, which is not a real enemy, so you must change it.
   Click into the box, delete the text and start typing `d01_` - the box suggests the
   real ids. For this dungeon: `d01_mossling`, `d01_thorncrawler`, `d01_sporeling`,
   `d01_vine_stalker`, `d01_rift_mite`, `d01_husk`. Choose one.

An enemy belongs to the room it stands in. Enemies come back when the hero re-enters the
room, unless you fill in **Flag when defeated (permanent)**.

### Step 7 - Check Problems

Look at **Problems** at the bottom of the right panel. The heading shows a count such as
"(1 to fix, 0 to check)" or "(none)".

- Lines starting with **Must fix:** would break something in the game. If you skipped the
  enemy id in step 6 you will see: *Must fix: Enemy "enemy_1" uses the enemy id
  "thorncrawler", which the game does not know. Check the spelling.*
- Lines starting with **Check:** are warnings worth a look.
- Click a line to jump to the thing it is about.
- **Other maps** (click to open) lists problems elsewhere in the world, for example a door
  on another map that pointed at something you renamed.

Keep going until the map says "No problems found on this map."

### Step 8 - Set a test inventory

A playtest starts with a fresh hero: 3 hearts, the wand, no spells, no keys. To test a
room deeper in a dungeon you usually want more.

1. Click **Test inventory** in the top bar. A window **Test inventory for playtests** opens.
2. Set what the hero should have:
   - **Has the wand (needed to cast spells)**, **Hearts** (3 to 20), **Crowns**
   - **Spells** - check the ones the hero knows (for the Sanctuary: **Flame**)
   - **Dungeon items** for the dungeon of the map you are editing: **Small keys**,
     **Boss key**, **Dungeon map**, **Compass**
   - **Dungeons already completed** (counts as boss beaten, gateway closed, stone taken)
   - **Rings**, and **Extra story flags** (names separated by commas)
3. Click **Done** (or **Playtest now** to start at once). **Reset to a fresh hero** undoes
   all choices.

These choices are remembered in this browser and are used only for playtests. They can
never change a real saved game.

### Step 9 - Playtest from here

Pick one of these:

- Select any thing in the room (press **V**, click it) and click **Playtest from here** at
  the bottom of the **Selected thing** panel. The hero starts on that spot.
- Or press **T** (the **Play here (T)** tool) and click any free floor square. This is the
  easiest way to start exactly where you want.
- Or click **Playtest** in the top bar (Ctrl+Enter). The hero starts at the selected
  **Player spawn**, or at the map's first spawn (the dungeon entrance).

The game opens in a new browser tab, already inside your edited map, with your test
inventory. (If nothing opens, the browser blocked the pop-up: allow pop-ups for this page.)
If the map still has "Must fix" problems the editor asks **Playtest anyway?** first.

Play the room: open the chest, fight the enemy. The playtest uses exactly the data that
**Export** would write. To try a new change, go back to the editor tab, edit, and start the
playtest again. Reloading the game tab (F5) restarts the same playtest.

A playtest is a throwaway: it does not save, and it does not touch your real adventure.

---

## 3. Putting your change into the game

Up to here the change exists only in the editor in your browser. To make it part of the game:

### Step 10 - Export the changed map

Click **Export this map**. The browser downloads a file named after the map id:
`d01_f1.json`. (If you changed several maps, **Export changed maps** and then
**Download separate files** downloads one file per changed map.)

### Step 11 - Put the file in `public/maps/`

Move the downloaded file into the project's `public/maps/` folder and let it **replace**
the file of the same name. Do not rename it.

### Step 12 - Add the map id to `content-src/keep.json`

This step protects your work. The maps were originally produced by a program, and the
command `npm run build:maps` produces them again and **overwrites `public/maps/` - your
edit included** - unless the map's id is listed in the file `content-src/keep.json`.

- If `content-src/keep.json` does not exist yet, create it as a plain text file containing:

  ```json
  ["d01_f1"]
  ```

- If it already exists, add your id inside the square brackets, in double quotes, separated
  by commas:

  ```json
  ["wb_home", "d01_f1"]
  ```

From now on this map belongs to the editor. Nobody should change it through
`content-src/maps/` any more (that source no longer matches the map).

### Step 13 - Check and commit

1. Reload the game (`http://localhost:5173/`) and play to the room, or reload the editor:
   the dot after the map's name is gone because the published map now equals your edit.
2. Recommended: run `npm test`. The tests play through the real dungeons; if a change
   makes a dungeon impossible to finish (a key removed, a doorway walled up), a test fails -
   and a failing test also stops the automatic publishing.
3. Commit the changed files: `public/maps/d01_f1.json` and `content-src/keep.json`.

That is the whole loop: **edit → Problems → Playtest → Export → `public/maps/` →
`keep.json` → commit.**

### Backups and moving work between computers

**Export changed maps** → **Download one bundle file** saves all your changed maps in one
file (`aldermere-maps-bundle.json`). Open it again with **Import** in the editor, on this
or another computer. A bundle is for the editor only; it cannot be put into `public/maps/`.

**Import** also opens single map files (it asks before replacing a map that is already
open). **Revert** throws away your edits to the current map and returns to the published
version.

---

## 4. Adding a new map and linking it to the world

Example: a small cellar under a house in Willowbrook.

### Create the map

1. Click **New map**.
2. Fill in:
   - **Id** - becomes the file name; lowercase letters, digits, `_` and `-` only, for
     example `wb_cellar`.
   - **Name** - shown in the game when the hero enters, for example `Old Cellar`.
   - **Kind** - `interior` for houses and caves, `dungeon` for dungeon floors,
     `overworld` for outdoor maps.
   - **Width** / **Height** in tiles. One screen is 10 x 9. A one-room cellar: 10 x 9.
   - **Ground** - the tile the whole map starts covered with.
   - **Dungeon** - only for a floor of one of the eight dungeons; otherwise leave
     "(not part of a dungeon)".
3. Click **Create map**. Paint walls around the edge and whatever else you like.

### Give it an arrival point

4. **Things** tab → **Player spawn** → click the square where the hero should appear when
   coming in. In **Selected thing** change its **Id** to something meaningful, for example
   `door`, and set **Facing**.

### Link it both ways

A link between maps is a **Map transition** (a zone the hero steps on) that points at a
**Player spawn** on the other map. You need one in each direction.

5. On the new map: **Things** → **Map transition** → click the exit square (for example
   the doormat). In **Selected thing** choose **Target map \*** `overworld` (or whichever
   map the cellar is entered from) and leave **Target spawn \*** for the moment.
6. Open that other map (**Maps** tab). Next to the door or stairs where the cellar is
   entered, place a **Player spawn** on a walkable square and name it, for example
   `out_wb_cellar`. Put it *next to* the entrance, not on it - otherwise the hero would
   arrive standing in the doorway (Problems warns: "sits inside a transition").
7. On the same map place a **Map transition** on the entrance square itself, with
   **Target map \*** `wb_cellar` and **Target spawn \*** `door`.
8. Go back to the cellar, select its transition and set **Target spawn \*** to
   `out_wb_cellar`. The button **Go to target** takes you to the other end, so you can check
   each link.
9. A transition can cover several squares: with **Select (V)** drag its white corner.

Optional settings on a transition: **Usable when** (a condition, see part 6) and **Text
when locked** (what the game says while the condition is false).

### Map settings

In the right panel under **Map → Map properties** you can add settings by name. The ones
the game reads:

| Name | Type | Meaning |
|---|---|---|
| `music` | text | Which music plays: `title`, `field`, `town`, `cave`, `dungeon`, `d01` ... `d08`, `boss`, `finalboss`, `veil`, `ending`. Without it: `field`, or `dungeon` on dungeon maps. |
| `dungeon` | text | `d01` ... `d08`. Makes the map a floor of that dungeon: its keys, map and compass count here, and the dog stays outside. |
| `noDog` | yes / no | The dog does not come in. |
| `quiet` | yes / no | Do not show the map's name on entering. |
| `world` | yes / no | Only for the overworld: this is the map whose exploration fills in the world map. |

(The overworld also carries `minimap` and `minimapColors`, long generated texts for the
world-map picture, and `screens`, `towns` and `townScreens`, which say which screen belongs to
which region and town. Leave them alone.)

**The overworld is a sheet of screens**, 16 across and 12 down, each 10 x 9 tiles: exactly what
the player sees at once. The game holds the picture on one screen and slides to the next. So keep
in mind: a screen's border is at every tenth column and ninth row; whatever is open on one side of
a border must be open on the other; nothing hostile should stand in the first two tiles behind an
opening. Deep water stops the hero until he has the cork vest. If you mean to change more than a
few tiles, change the screen's text in `content-src/world/regions/` instead (see the README
there): the builder then checks all of this for you.

### Test and publish

10. **Playtest** it: walk in and out through both links.
11. **Export changed maps** → **Download separate files**. Because the list of maps
    changed, the download includes `index.json` (the list of all maps) as well as
    `wb_cellar.json` and the changed `overworld.json`.
12. Put all downloaded files into `public/maps/`, replacing the old ones.
13. Add **every** changed id to `content-src/keep.json`: `["wb_cellar", "overworld"]`.
14. Commit.

Two warnings for new maps:

- **`npm run build:maps` rewrites `index.json` without your new map** (it only knows the
  maps it generates itself), even if the id is in `keep.json`. If someone runs it, put your
  exported `index.json` back afterward (or restore it with git).
- Putting `overworld` into `keep.json` freezes the *whole* overworld: later changes to the
  overworld's generator will no longer reach the game. That is correct once you edit the
  overworld by hand - just be aware of it.

### Starting the game somewhere else

Select a **Player spawn** and click **Make this the game start**: a new game then begins
there. This changes `index.json`, so export with **Export changed maps**.

### Rooms and floors in dungeons

- A dungeon floor is a map with the property `dungeon` set. Draw one **Room (camera +
  dungeon map)** box around each room (drag its white corner to size it). Make rooms at
  least one screen (10 x 9 tiles); the existing dungeons use whole multiples of 10 x 9.
  Rooms should not overlap. Check **Dark** for a room that is only lit near the hero and
  near lit torches.
- Enemies reset when their room is re-entered. A **Door** with the lock `shutter` stays
  shut while its room has living enemies.
- Stairs between floors are ordinary **Map transition** + **Player spawn** pairs, exactly
  as above.
- A new floor of an existing dungeon needs the same `dungeon` value as the other floors.

---

## 5. What every "thing" is for

The **Things** tab groups them as below. "Sized" things can cover several squares (drag
the white corner).

### Basics

| Thing | What it is for |
|---|---|
| **Player spawn** | A named spot where the hero can appear. Transitions and waystones point at spawns. Setting: **Facing**. |
| **Map transition** (sized) | Stepping on it moves the hero to **Target map** / **Target spawn**. **Usable when** + **Text when locked** make a sealed entrance. |
| **Room (camera + dungeon map)** (sized) | One room of a dungeon or cave: keeps the camera inside, resets its enemies, appears on the dungeon map. **Name**, **Dark**. |

### Story and characters

| Thing | What it is for |
|---|---|
| **Sign / inscription** | Shows **Text** when the hero interacts with it. |
| **Character** | A person. **Name**, **Look id** (appearance, from `src/content/looks/`), then either **Simple text** (one speech) or **Script id** (a dialogue or cutscene from `src/content/scripts/`). **Wanders** makes them stroll. |
| **Script trigger zone** (sized) | Runs **Script id** when the hero walks in. **Once (flag)**: type a flag name to make it happen a single time ever; empty means once per visit to the map. |

### Items and treasure

| Thing | What it is for |
|---|---|
| **Chest** | Gives **Contents** once. **Big chest** for the large picture. **Needs Revelation** hides it until the Revelation spell is active. |
| **Loose item** | The **Item** simply lies there and is picked up by walking over it, once. |
| **Aetherstone in its seal** | The stone of **Dungeon id**, sealed until that dungeon's boss has fallen. Put it on the floor cell in front of a wall of the boss room and say in **Wall** which one (n, e, s, w). One per dungeon. |
| **Way ring** | The ring in the floor of the boss room (2 x 2 cells). Dead until the gateway of **Dungeon id** is shut; then walking onto it asks whether to leave, and leads to the front door. One per dungeon. |

### Puzzles and doors

| Thing | What it is for |
|---|---|
| **Door** | A door inside a map. **Lock**: `key` (uses up one small key, stays open for good), `boss` (needs the gateway key), `shutter` (shut while the room has living enemies), `cond` (open while **Open when (cond lock)** is true). **Text when locked**. |
| **Crystal switch (hit to toggle)** | Hit it with a strike, a wand shot or a spell to flip **Flag**. **Stays on**: can only be switched on. |
| **Pressure plate** | Sets **Flag** while the hero, his echo, a stone guard or a block stands on it. **Stays down**: stays set after the first press. |
| **Pushable block** | Pushed by walking against it. **Telekinesis only**: too heavy to push, moved with the spell. |
| **Torch (Flame)** | Lit with Flame. **Group flag when all lit** is set while every torch sharing that flag name burns. **Starts lit**. **Burn seconds** (0 = forever) for timed puzzles. |
| **Spell obstacle** | Blocks the way until hit with the right spell. **Kind** is the picture (`roots`, `ice`, `fog`, `rubble`, `web`, `barrier`), **Removed by spell** the spell. Gone for good unless **Returns on re-entry**. |
| **Turbine (Gale)** | Gale sets **Flag**; **Seconds** (0 = forever). |
| **Conduit (Lightning)** | Lightning sets **Flag**; **Seconds** (0 = forever). |
| **Mechanism (Frost stops it)** (sized) | A hazard (`jet`, `blade` or `crusher`) that hurts for **Damage** half-hearts. Frost freezes it for 6 seconds and sets **Flag while frozen** meanwhile. |
| **Conditional terrain (bridge, drained water...)** (sized) | While **Active when** is true, the covered squares change to **Terrain when active** (a number: 0 floor, 1 wall, 2 deep water, 3 shallow water, 4 pit, 5 lava, 6 poison water, 7 current, 8 ice) and show **Tile when active**. **Tile when inactive** is shown otherwise. Used for bridges that appear, water that drains. |
| **Bell** | All bells with the same **Set** must be struck in one strike, by the hero and his echo. That sets the flag, for good unless it starts with `t.`. **Under a hood unless**: a condition; until it is true the bell cannot be struck. |
| **Stone guard on a rail** (sized) | A statue that slides along its rail to stay level with whoever it watches: the echo if there is one, else the hero. It is solid and holds plates down. |
| **Wind raft (Gale)** | Stand on it and cast Gale to sail across water or pits. |

A door or a piece of conditional terrain whose condition names a `t.` flag stays open for good
once the hero has walked through it while his echo stood. Check **Stays open once open** to keep it
as soon as it opens.

### Enemies

| Thing | What it is for |
|---|---|
| **Enemy** | **Enemy id** from `src/content/enemies/` (the box suggests ids). **Flag when defeated (permanent)**: never comes back. **Leaves after restoration of**: a dungeon id; the enemy is gone once that dungeon's gateway is closed (used for invaders in the overworld). |
| **Boss / miniboss** | **Boss id** = a boss program in `src/game/bosses/`. **Dungeon id (main boss only)**: set only for the boss whose defeat closes the dungeon. **Flag when defeated** (required). **Reward**: an item given on defeat (minibosses, optional bosses). New bosses need programming; existing ones can be placed. |
| **Ancient tablet** | The big stone in a miniboss's room that gives a **Spell**, 3 x 2 cells, against a wall. **Flag that charges it** = the **Flag when defeated** of the miniboss; **The miniboss** = its entity id (the light comes out of it). Keep two free cells in front of it. |

### World

| Thing | What it is for |
|---|---|
| **Waystone** | Fast-travel stone. **Name** is shown in the travel list. The map needs a **Player spawn** with the id `at_<waystone id>` next to it - that is where travelers arrive. |
| **Map marker** | A label on the world map: **Name**, **Icon** (`town`, `dungeon`, `cave`, `landmark`), **Dungeon id** for dungeon markers. |
| **Fishing spot** | Interact to fish. **Fish table id**: `common`, `lake`, `marsh`, `north` or `lava` (see `src/content/fish/fish.json`). |
| **Rest point (heal + checkpoint)** | A campfire. Resting refills the hearts; if the hero falls on this map afterward, he returns here. |

Two settings appear on many things:

- **Exists when** - a condition (part 6). Empty means always.
- **Needs Revelation** - the thing only exists while the Revelation spell is active.

**Extra properties** at the bottom of the panel holds settings the list does not cover.
You rarely need it.

---

## 6. Writing conditions

Boxes such as **Exists when**, **Usable when**, **Open when** and **Active when** take a
condition written in a tiny language. Empty always means "always".

| You write | It is true when |
|---|---|
| `flag:gate_open` or just `gate_open` | the flag `gate_open` is set (part 8) |
| `!gate_open` | the flag is NOT set (`!` in front of anything means "not") |
| `spell:flame` | the hero knows that spell (`flame`, `frost`, `telekinesis`, `gale`, `lightning`, `revelation`, `blink`, `echo`) |
| `boss:d01` | the boss of dungeon d01 is defeated |
| `dungeon:d01` | dungeon d01 is complete (boss defeated and stone collected) |
| `tier:2` | the second pair of dungeons is open, that is, both of the first pair are complete (`tier:1` is always true) |
| `tiers>=2` | at least two dungeon pairs are complete |
| `relics>=3` | the hero holds at least 3 stones |
| `crowns>=50` | the hero has at least 50 crowns |
| `hearts>=5`, `fragments>=4` | heart containers / heart fragments collected |
| `ring:feather` | the hero owns that ring |
| `item:potion` | the hero carries at least one of that item |
| `fish_caught>=5` | any counted item by its id: at least 5 |
| `quest:q_wb_pie=deliver` | that quest is at that stage (`=done` when finished) |
| `quest:q_wb_pie` | that quest has been started |
| `is:revealed` | Revelation is active right now |
| `is:wand` | the hero has the wand |
| `is:finale` | all eight dungeons are complete |

Comparisons can use `>=`, `<=`, `>`, `<` or `=`.

Combining:

- a comma means AND: `boss:d01,spell:flame`
- a bar means OR: `spell:flame|spell:frost`
- AND binds tighter than OR, and there are no brackets: `a,b|c` means "(a and b) or c".

Examples

- A bridge that exists once a switch was hit: **Active when** `t.bridge_on`
- A villager who only appears after the first dungeon pair: **Exists when** `tiers>=1`
- A cave sealed until the hero has Frost: **Usable when** `spell:frost`, **Text when
  locked** `The water is too wild to cross.`
- A dungeon entrance: **Usable when** `tier:2,is:wand`

**Careful - the reminder inside the editor has one mistake.** The fold-out **How to write a
condition** lists `revealed`. On its own that word is read as a flag called "revealed" and
is never true. Write `is:revealed`, or simply check **Needs Revelation**.

---

## 7. Writing items

Used in a chest's **Contents**, a **Loose item**, a boss's **Reward**, and in shops and
scripts.

| You write | The hero gets |
|---|---|
| `crowns:50` | 50 crowns (any number) |
| `fragment` | one heart fragment (four make a new heart) |
| `ring:feather` | that ring - ids are in `src/content/rings/rings.json` |
| `item:potion` | one of that item - ids are in `src/content/items/items.json` (`potion`, `tonic_gold`, `bait`, and the quest items) |
| `item:bait:5` | five of that item |
| `heal:2` | healing, counted in half-hearts (`heal:2` = one heart) |
| `spell:flame` | that spell |
| `key` | a small key for the dungeon this map belongs to |
| `bosskey` | that dungeon's gateway (boss) key |
| `map` | that dungeon's map |
| `compass` | that dungeon's compass |

`key`, `bosskey`, `map` and `compass` only make sense on a map whose `dungeon` property is
set.

Each chest and loose item pays out once per save, however often the game is closed and
reopened.

**Careful - another slip in the editor's reminder:** **How to write an item** lists
`relic`. Writing `relic` gives nothing. Relics come from the **Relic pedestal** thing.

Balance notes: main dungeon bosses must not give hearts or fragments (a rule of the
design). Rings and fragments are optional extras; do not hide anything needed to finish
the game behind them.

---

## 8. Flags in one minute

A flag is a named yes/no memory. Switches, plates, torches, turbines and conduits set
flags; conditions read them. You invent the names.

- Names starting with **`t.`** are **temporary**: they are forgotten every time the map is
  entered (and when the hero falls). Use them for puzzle state that should reset, such as
  `t.bridge_on`. The default flag names of new puzzle things already start with `t.`.
- All other names are **permanent** and stored in the save. Use them for progress that
  must stay, such as `d03.lift_on`. Start your own permanent flags with the area's id so
  they cannot collide with others.
- Anything that could trap the hero if it stayed (a block pushed into a corner, a drained
  pool he needs to swim) should use a `t.` flag, so leaving and re-entering fixes it.

The game sets some permanent flags by itself; you can use them in conditions:
`got.<map id>.<chest or item id>` (taken), `open.<map id>.<door id>` (key door opened),
`gone.<map id>.<obstacle id>` (obstacle removed), `ws.<waystone id>` (waystone awakened),
`restored.d01` ... `restored.d08` (that dungeon's gateway is closed), `has_wand`,
`ending_seen`.

---

## 9. Keyboard shortcuts

| Key | What it does |
|---|---|
| B | Brush: drag to paint |
| R | Box: drag a rectangle to fill it |
| G | Fill: fill a whole connected area |
| I or Alt + click | Pick the tile (or terrain) under the pointer |
| E | Eraser |
| C | Terrain: paint walls, water, pits ... without changing the picture |
| 1 / 2 / 3 | Work on the ground / objects / foreground layer |
| V | Select things: click to edit, drag to move, drag the white corner to resize |
| P | Place the thing chosen in the Things tab |
| T | Play here: click a tile to playtest from that spot |
| H or hold Space | Drag to move the view (also: middle or right mouse button) |
| Arrow keys | Move the view |
| Shift + arrow keys | Nudge the selected thing by one tile |
| Mouse wheel, + and - | Zoom in and out |
| 0 | Show the whole map |
| Ctrl + Z / Ctrl + Y | Undo / redo (Ctrl + Shift + Z also redoes) |
| Ctrl + C / Ctrl + V | Copy the selected thing / paste it under the pointer (works across maps) |
| Ctrl + D | Duplicate the selected thing |
| Delete (or Backspace) | Remove the selected thing |
| Esc | Cancel what you are dragging, or deselect |
| Ctrl + Enter | Playtest |
| F1 or ? | Help |

Shortcuts do not fire while you are typing in a box - click the map first.

---

## 10. Safety net and limits

- **Autosave of your editing:** changed maps are kept in this browser (not in the project)
  and come back when you reopen the editor ("Welcome back: ..."). They are *not* in the
  game and *not* in git until you export and commit. Clearing the browser's site data
  deletes them - export a bundle for anything valuable.
- **Storage full:** a red banner appears at the top if the browser cannot keep your edits.
  Click **Export changed maps** at once.
- **Undo** works per map and is forgotten when the page is reloaded.
- **Revert** and **Delete** (for maps you created) cannot be undone.
- **Delete** in the top bar only removes maps you added yourself; published maps can be
  reverted but not deleted in the editor.
- The editor changes **maps**. Dialogue, quests, shop stock, ring effects, enemy strength
  and spell numbers are in the text files under `src/content/` and are edited there.
  Boss behavior, new enemy movement patterns and new kinds of things need programming.
- The editor edits one map at a time; renaming a spawn does not rename the transitions
  that point at it (Problems → **Other maps** lists them so you can fix each one).
- The editor is built for mouse and keyboard. On a tablet one finger uses the current
  tool and two fingers move and zoom, but that mode has had little testing.
