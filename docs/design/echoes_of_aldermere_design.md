> History: this is the paper the game started from. The eighth spell is now Echo, not Rift; see `docs/DECISIONS.md` and `docs/VISUAL_LANGUAGE.md`.

# Echoes of Aldermere
## Master game design specification — v0.1

**Working title:** Echoes of Aldermere  
**Purpose:** Source of truth for development and subsequent world design.  
**Status convention:** Requirements are decisions agreed during the design conversation. Working concepts and provisional defaults are editable, not final creative commitments. Do not turn open questions into permanent design decisions. All art, audio, characters, maps and code must be original; Link’s Awakening DX is a reference for feel, not an asset or level source.

## 1. Game identity and confirmed requirements

A handcrafted, top-down 2D action-adventure set on a geographically diverse fantasy continent. Its visual identity is a slightly modernized Game Boy Color aesthetic: readable pixel art, coordinated palettes, small sprites, charming environments and occasional humor, with darker themes of loss, identity, displacement and historical responsibility.

The player is an adult fisherman, largely silent and named by the player. The player also names his pet dog. An interdimensional invasion interrupts an ordinary fishing trip. A wizard dies confronting the invader, possesses the dog and leaves his wand to the protagonist. Recover eight relics from eight ancient gateway dungeons, close their rifts, defeat the invader, stabilize his dying dimension and decide whether to release the wizard’s soul from the dog.

- Initial platform: browser; eventual console ports are a goal, not a guarantee of direct portability.
- Keyboard, gamepad and touchscreen must all work in the initial release/prototype.
- Eight-direction movement, four-direction sprite animations, smoothly scrolling camera.
- Continuous, interconnected, handcrafted overworld, 24 × 24 screen equivalents. Small scattered settlements; humans and approximately two additional intelligent native fantasy species.
- Wand is the sole weapon, with separate melee and ranged basic attacks and eight specialized spells. Unlimited magic with cooldowns; no mana consumption.
- Swimming and a dodge roll available from the start.
- Traditional heart-based health; collectible maximum-health upgrades; main dungeon bosses do not grant hearts.
- Currency, shops, side quests and optional collectibles. Equipment consists of up to two magical rings. Wand upgrades are obtained through main dungeons.
- Dog follows outside dungeons, waits at their entrances. Narrative guide whose personality and control change as the story progresses.
- Ancient waystones for fast travel. Overworld map revealed through exploration, not story progression alone.
- Death retains everything collected and permanent progress. Respawn location, health recovery and transient state rules are tunable defaults below.
- Eight main dungeons arranged into four pairs. Either dungeon in the current pair may be completed first; both must be completed before the next pair opens. Final area is separate from these eight.
- Each dungeon contains small keys, boss key, dungeon map, compass, miniboss, learnable spell, interdimensional boss, gateway and relic. Spell acquired during exploration, relic after boss defeat and rift closure.
- Integrated visual editor for overworld and dungeon design; shared map data between editor and game.

## 2. Narrative bible

### Working names

| Subject | Name |
|---|---|
| Continent | Aldermere |
| Ancient civilization | Aetherians |
| Other dimension | Shattered Veil |
| Antagonist | Vaelkor |
| Wizard | Oswin |
| Relics | Aetherstones |
| Starting village | Willowbrook |
| Currency | Crowns |
| Protagonist and dog | Player-defined names |

### History and motivation

An ancient civilization built eight gateways to explore other dimensions. Its experiments damaged another dimension, creating environmental collapse and conflict. The Aetherians sealed the gateways using magical relics and left the other realm to deteriorate. Centuries passed; the facilities were abandoned, flooded, buried or reclaimed by nature. Modern inhabitants largely remember the civilization as myth.

Vaelkor breaches the boundary between worlds through an independently created portal. Motivated by survival, revenge and conquest, he intends to take Aldermere as a new home for his people, irrespective of its native inhabitants. He reactivates the eight ancient gateways. Creatures from his realm maintain the rifts and bring in hostile reinforcements. A proposed environmental expression of the invasion is localized corruption, with the terrain gradually resembling the Shattered Veil.

Vaelkor’s grievance is legitimate; his invasion is not justified by it. His people are not inherently evil. Oswin understands the gateways and relics but initially has incomplete knowledge of the original catastrophe (working characterization).

### Opening sequence

1. Name protagonist and dog. Establish everyday life as a fisherman; introduce movement and interaction in or near Willowbrook.
2. Travel to the fishing spot with the dog. A simple fishing activity is proposed.
3. An unexpected dimensional portal opens nearby. Vaelkor arrives.
4. Oswin, a wizard from Aldermere, confronts Vaelkor using his wand and is killed. Vaelkor departs (exact staging open).
5. The protagonist investigates. Oswin transfers his soul into the dog, initially completely suppressing the dog’s own consciousness. He does this both out of fear of death and because he believes he is needed to stop the invasion.
6. The protagonist takes the wand. Oswin explains the immediate danger and introduces basic wand attacks and the first two gateway dungeons.
7. Free exploration begins. The first pair is available, in either order.

### Story milestones and companion arc

| Relics | Main story (working beats) | Oswin’s condition |
|---|---|---|
| 0 | Invasion and inheritance | Full control; articulate, retains memories and personality |
| 1–2 | Learn original gateway purpose | Dog instincts begin interrupting speech, initially humorous |
| 3–4 | Discover ancient catastrophe | Memory lapses and involuntary canine behavior |
| 5–6 | Discover Vaelkor’s motivation | Dog memories and instincts become harder to distinguish from his own |
| 7–8 | Learn how to end invasion | Identity deteriorates; recognizes the consequences of his possession |
| Finale | Defeat Vaelkor and stabilize his dimension | Player decides whether to separate the souls |

Tie major story revelations to pair completion, so order within a pair cannot break the narrative. Companion changes are milestone-driven, not tied to real or play time. The Hollow Crypt is a proposed site for discovering knowledge about soul transference. The thematic parallel is that Oswin and Vaelkor both seek survival by displacing others; Oswin comes to question his actions.

Example dialogue progression (draft, not locked):
- Early: “I was once regarded as one of the finest practitioners of magic in this entire continent. And now I cannot open a door without your assistance.”
- Midgame: “I had an apprentice once. Her name was… Strange. I could have sworn I remembered.”
- Late: “Sometimes I remember things that never happened to me. Swimming in the lake. Sleeping beside your fireplace. Those aren’t my memories, are they?”

### Finale and endings

After all eight gateways close and relics are recovered, the protagonist confronts Vaelkor using the fully empowered wand. He then stabilizes the Shattered Veil so its remaining inhabitants can rebuild. Stabilization occurs in both endings. It ends the immediate deterioration, not an instantaneous restoration of everything lost.

Proposed final area: return to the original breach near the fishing spot, enter a controlled passage into the Shattered Veil, explore a compact alien region, confront Vaelkor, stabilize the nexus and return home. Seal dangerous connections between dimensions. Exact final battle mechanics and remaining safe connections are open.

The player chooses whether to use the wand to remove Oswin’s soul from the dog. Proposed outcomes:
- **Release:** Oswin accepts his death; the original dog returns, unable to speak.
- **Union:** The souls continue merging into a new identity, retaining aspects of both. The exact long-term degree of merging and speech are working concepts.

Proposed closing scene in either ending: the fisherman returns to the fishing spot with his companion, echoing the opening. Avoid explicitly scoring the choice as good/bad. Do not make either ending depend on optional completion unless later requested.

## 3. Gameplay systems

### Movement, combat, companion

Proposed movement implementation: normalized diagonal speed, collision hitbox near feet, deterministic cardinal-facing choice on diagonals, subpixel simulation with pixel-aligned rendering. Smooth camera follows player and clamps to map bounds. Player movement should feel responsive, not grid-locked.

Melee: short magical arc from wand. Ranged: directional magic projectile. Both remain available regardless of selected spell. Provisional balancing: separate configurable cooldowns, hitboxes, damage and knockback; telegraph enemy attacks; brief post-hit invulnerability. No mana or ammunition for magic. No other weapons.

Dog follows by pathfinding or breadcrumb trail, does not block player or take damage (proposed). On dungeon entry dog remains outside; rejoins on exit. Outside dungeons dog can swim and accompany waystone travel. Possible optional hints/sniffing secrets are not yet confirmed. Do not build mandatory dog puzzles or dungeon combat without approval.

| Terrain | Proposed behavior |
|---|---|
| Shallow water | Walk with splashes |
| Deep water | Auto-swim; no stamina meter; slower movement; no wand casting while swimming |
| Strong currents | Block/redirect passage until permitted |
| Frozen water | Walk on designated temporary ice |
| Poison water | Periodic damage |
| Lava/pits | Damage and return to safe position |
| Cliffs | Designated stairs and ramps |
| Narrow gaps | Blink where explicitly permitted |

Dodge roll: eight directions, short continuous movement, brief invulnerability, respects solids and cannot cross pits/lava. Provisional tuning: 1.5 tiles, 250 ms duration, 750 ms cooldown, disabled in water. All values and invulnerability window configurable. Blink is distinct, instant and able to cross designated gaps.

### Eight confirmed spells

Acquired midway through their respective dungeon, permanent even if the player exits before completing it. Spell wheel selects specialized spell; basic attacks remain separately accessible. Proposed wheel pauses gameplay and clearly identifies locked/unlocked slots. Each spell uses an independent configurable cooldown; no mana. Spell IDs stable irrespective of acquisition order.

| Spell | Combat role | Environmental role |
|---|---|---|
| Flame | Burn enemies | Ignite torches, burn designated vegetation, melt ice |
| Frost | Freeze susceptible enemies | Freeze designated water and mechanisms |
| Telekinesis | Move susceptible enemies | Push/pull heavy objects, place blocks on plates |
| Gale | Knockback, redirect certain projectiles | Activate turbines, disperse fog, propel platforms |
| Lightning | Electrical attacks; possible chaining | Power machinery and circuits |
| Revelation | Expose invisible enemies and weaknesses | Reveal hidden paths, platforms, switches, inscriptions |
| Blink | Evade/reposition by teleporting | Cross designated gaps; cannot bypass ordinary walls/locked doors |
| Rift | Disrupt dimensional defenses | Change designated objects/areas between dimensional states |

Spell behavior details are starting designs; exact damage, range, duration, cooldown, targeting and interactions remain tunable. Spells should not become obsolete after their dungeon. Any temporary terrain mechanic must have a safe fallback so a player cannot become trapped.

### Progression logic

| Tier | Dungeons | Guaranteed prior spells |
|---|---|---|
| 1 | Overgrown Sanctuary, Sunken Palace | None beyond basic wand |
| 2 | Forgotten Mines, Whispering Tower | Flame, Frost |
| 3 | Buried Citadel, Hollow Crypt | Flame, Frost, Telekinesis, Gale |
| 4 | Shattered Fortress, Fractured Temple | All previous six |
| Finale | Shattered Veil | All eight |

Entrance availability requires completion of **both** dungeons in every earlier pair, not merely a spell count. A dungeon counts complete only after its boss is defeated, rift closed and relic collected. A spell obtained early cannot unlock the next tier by itself. Every dungeon must be solvable without the sibling dungeon’s spell. Sibling spells may provide optional shortcuts, never mandatory solutions. Test both orders for each pair. Relics empower the wand cumulatively; exact attack upgrades are open. No permanent wand upgrades from optional content or shops.

### Health, equipment, rewards and economy

Confirmed: hearts, collectible health upgrades, no main boss heart reward, currency, shops, side quests, two magical ring slots, retain acquisitions upon death. Proposed: start with 3 hearts, 4 fragments per extra heart, 48 fragments total = 15 maximum hearts. Earlier brainstorming mentioned 20 max hearts; 15 is the latest provisional target, not a locked limit. Half-heart damage increments, enemy/consumable healing and rest points are proposed.

Rings are optional passive equipment; suggested unique handcrafted items, unlimited collection inventory, at most two equipped at once, no ring required for main completion. Candidate rings: Protection (damage reduction), Haste (movement speed), Recovery (healing), Fortune (currency drops), Embers (fire resistance), Winter (freeze resistance), Discovery (secret hint), Angler (rare fish), Stability (knockback resistance), Shadows (reduced enemy detection). Exact effects, stacking rules and quantities are open. Equipment should not add alternative weapons or permanent wand upgrades. Consumables, quest items and dungeon keys are inventory items, not additional equipment slots.

Optional rewards: rings, currency, heart fragments, collectibles and quest rewards from caves, shops, side quests, fishing and optional challenges. Fishing as recurring optional activity is proposed. No optional equipment should gate main completion. Prices, loot and economic balance remain open.

### Death and save behavior

Persist currency, rings, equipped slots, spells, relics, maximum health upgrades, collectibles, quests, opened chests, consumed keys/unlocked doors, completed bosses, gateway state, waystones, map exploration and permanent events. Proposed respawn at dungeon entrance or last appropriate safe checkpoint; restore health; ordinary enemies and temporary puzzles may reset consistently. Never reset permanent progress or allow duplication through death. Save format versioned and exportable; local browser saves initially proposed. Define recovery behavior for death between boss defeat, rift closure and relic acquisition; completion must remain recoverable.

### World map and waystones

Map starts concealed, reveals geography through actual exploration and persists across saves/death. Mark discovered settlements, dungeon entrances, active/completed dungeons and waystones. Current location visible. Optional custom markers; no automatic revelation of hidden collectibles. Proposed reveal granularity: planning cells or smaller configurable subcells.

Waystones are ancient same-world transit devices distinct from dimensional gateways. Proposed rules: discover and interact to activate; travel free between activated stones, initiate while standing at a stone; dog accompanies; unavailable in combat, dungeons or scripted events; never bypass story gates. Introduce in Tier 1. Sixteen locations proposed in atlas.

## 4. Overworld atlas

### Scale and coordinates

24 columns A–X, 24 rows 1–24, top-left A1; x increases east, y south. A cell is a planning unit, not a camera transition. Proposed native viewport 160 × 144 px and 16 × 16 px tiles gives 10 × 9 tiles per planning cell, 240 × 216 tiles, 3,840 × 3,456 native pixels (51,840 tile positions). Interior maps, caves, dungeons and final region separate. These rendering/tile dimensions are provisional; if changed, preserve the agreed 24 × 24 conceptual world extent or explicitly discuss revisions.

The following exact 24 × 24 draft grid was checked for dimensions and dungeon/settlement region consistency. It encodes broad region identity, NOT walkability or final tile terrain. Ocean cells are part of the bounding grid, not necessarily playable area. Roads, coastlines, rivers, lake shore, walls and traversable connections still require authoring.

```
~~~~~~~~~~~~~~~~~~~~~~~~
~~~~~~~NNNNNNNN~~~~~~~~~
~~~~~NNNNNNNNNNHHHH~~~~~
~~~~NNNNNNNNNNHHHHHHXX~~
~~~FFNNNNNNNNNHHHHHHXXX~
~~FFFFNNNNNNNHHHHHHHXXX~
~~FFFFFFNNNNNHHHHHHHXXX~
~FFFFFFFFNNNPPHHHHHHXXX~
~FFFFFFFFFPPPPPHHHHHXXX~
~FFFFFFFFPPPPPPPHHHHDDD~
~FFFFFFFFPPPPPPPDDDDDDD~
~FFFFFFFPPPPPLLLDDDDDDD~
~FFFFFFPPPPPLLLLDDDDDDD~
~MMMMFFPPPPPLLLLLDDDDDD~
~MMMMMMPPPPLLLLLLDDDDDD~
~MMMMMMSSSSLLLLLLDDDDVV~
~MMMMMMSSSSSLLLLLDDDVVV~
~MMMMMMSSSSSSLLLLVVVVVV~
~~MMMMMSSSSSSSLLVVVVVVV~
~~MMMMMSSSSSSSSVVVVVVV~~
~~~MMMSSSSSSSSSSVVVVVV~~
~~~~SSSSSSSSSSSSVVVVV~~~
~~~~~~SSSSSSSSSSVVV~~~~~
~~~~~~~~~~~~~~~~~~~~~~~~
```

| Code | Region | Identity | Draft palette (representative) |
|---|---|---|---|
| ~ | Ocean | Surrounding sea | #547e9f |
| N | Frozen North | Snowfields, glacial caverns, winds | #394f70 #a6c8db #e0eef0 |
| F | Ancient Woodlands | Dense trees, overgrown ruins | #203e35 #37694a #a7bd72 |
| H | Northern Highlands | Cliffs, mountains, mines | #41434a #99958b #c9bca1 |
| X | Fractured Highlands | Spatial anomalies, isolated ruins | #443052 #74538e #65b7bc |
| P | Central Plains | Open fields, crossroads, monuments | #b6c57e |
| D | Eastern Desert | Oases, dunes, sandstone | #80533e #dbad68 #f1d69b |
| L | Great Lake | Waterfalls, beaches, islands, traversable shore | #284b73 #75b8cd #abdcd8 |
| M | Western Marshes | Fog, wetlands, boardwalks | #293e39 #78916c #637f85 |
| S | Southern Lowlands | Fishing villages, grassland, farms, rivers | #344e38 #a5c46e #e6d5a1 |
| V | Volcanic Wastes | Lava, obsidian, fortifications | #302c35 #c4693e #f1a64e |

### Draft dungeon and settlement coordinates

| Dungeon | Cell | Tier | Spell |
|---|---|---:|---|
| Overgrown Sanctuary | G9 | 1 | Flame |
| Sunken Palace | O15 | 1 | Frost |
| Forgotten Mines | R6 | 2 | Telekinesis |
| Whispering Tower | K4 | 2 | Gale |
| Buried Citadel | U12 | 3 | Lightning |
| Hollow Crypt | E18 | 3 | Revelation |
| Shattered Fortress | U21 | 4 | Blink |
| Fractured Temple | V7 | 4 | Rift |

| Settlement | Cell | Character |
|---|---|---|
| Willowbrook | K20 | Starting fishing village; protagonist home, shops, docks |
| Leafhollow | F10 | Woodland settlement of plantlike beings |
| Stillwater | Q14 | Lakeside trade and fishing |
| Stonehaven | P7 | Stone-skinned mountain craftsmen/miners |
| Frostwick | J6 | Northern cabins and warm fireplaces |
| Sunwell | T13 | Oasis and sandstone market buildings |
| Reedbank | D17 | Marsh stilt houses and boardwalks |
| Emberstead | R20 | Volcanic metalworking settlement |

Proposed native fantasy species: Sylvans (small plantlike woodland beings), Cairnfolk (stocky stone-skinned mountain beings). Humans live throughout continent. Species names and lore open. Fractured Highlands deliberately sparse. No central capital proposed.

Starting region: Willowbrook, protagonist’s house, village elder, general store, fishing shop, several residences and boat workshop (~5–8 buildings), surrounding farmland, southern coast, river/bridge, woodland trail, lakeside trail, secluded fishing spot/original breach, optional abandoned cellar and ancient monument. Exact tile layouts, breach coordinate, buildings and NPCs not final. First pair must be reachable from Willowbrook without specialized magic; swimming permitted. A route through the plains can link regions.

Proposed traversal gates: Tier 2 burn overgrowth/freeze designated waterways; Tier 3 move heavy obstructions/manipulate wind; Tier 4 power machinery/reveal hidden pathways. Entrance seals independently enforce earlier pair completion. Natural geography and barriers should not be arbitrary invisible walls. Later entrances may be discovered before they are usable.

Waystone candidates (coordinates to be authored): Willowbrook, Fisherman's Crossing, Leafhollow, Elderwood, Stillwater, Ancient Crossroads, Stonehaven, Summit Pass, Frostwick, Sunwell, Sandstone Pass, Reedbank, Forgotten Causeway, Emberstead, Ashen Crossing, Veil's Edge.

Provisional regional restoration: on closing each gateway, reduce dimensional enemies and corruption in affected area, update dialogue, potentially unlock quests or repopulate settlements. Native hostile creatures may remain. Use state overlays instead of duplicating entire maps. No change may strand player or erase uncollected rewards.

### Content targets, not scope promises

8 dungeons, 1 final area, 10 geographic regions, 8 settlements, approximately 24 optional caves, 32 side quests, 30 rings, 48 heart fragments, 12 fishing sites, 8 optional bosses, 16 waystones. Exact budgets can be reduced or expanded. These numbers do not imply all content should be generated in the first build.

## 5. Dungeon design bible

### Standard rules

Every main dungeon includes small keys consumed by ordinary locked doors, a boss key, map, compass, miniboss, spell reward during exploration, interdimensional boss and a gateway/relic reward. Keys/maps/compasses are dungeon-specific. Before acquiring the map, show explored rooms; with map show complete layout; compass shows treasure and boss locations (exact interaction with unexplored rooms open). Later dungeons may span multiple floors. All must remain accessible after completion.

Teach each new spell in a safe simple situation, practice it in increasingly complex puzzles, and require it in the boss fight. Do not require sibling spell for mandatory progression. Key logic must be softlock-free, including alternate order of opening doors, leaving midway and dying. Persist opened chests, unlocked doors, acquired spells and boss/relic states. Reset only transient state with consistent rules. Main bosses do not grant hearts. Each defeated boss severs its connection to the rift, closing it; relic then becomes available and empowers the wand. No duplicate relic or reward on reentry.

All room counts, names, encounters and puzzle examples below are concept drafts, except spell assignments and paired tier progression. Total proposed rooms: 236; floors: 17; small keys: 36. Do not treat these budgets as hard constraints.

| ID | Dungeon | Tier | Rooms | Floors | Small keys | Spell | Miniboss (draft) | Boss (draft) |
|---|---|---:|---:|---:|---:|---|---|---|
| D01 | Overgrown Sanctuary | 1 | 20 | 1 | 3 | Flame | TBD | Hollow Bloom |
| D02 | Sunken Palace | 1 | 20 | 1 | 3 | Frost | Drowned Sentinel | Abyssal Maw |
| D03 | Forgotten Mines | 2 | 26 | 2 | 4 | Telekinesis | Burrowing Horror | Crystal Colossus |
| D04 | Whispering Tower | 2 | 26 | 3 | 4 | Gale | Storm Sentinel | Tempest Wyrm |
| D05 | Buried Citadel | 3 | 32 | 2 | 5 | Lightning | Arc Sentinel | Living Engine |
| D06 | Hollow Crypt | 3 | 32 | 2 | 5 | Revelation | Faceless Keeper | The Unseen |
| D07 | Shattered Fortress | 4 | 40 | 3 | 6 | Blink | Rift Knight | Severed Titan |
| D08 | Fractured Temple | 4 | 40 | 3 | 6 | Rift | Betweenwalker | Veilkeeper |

### D01 — Overgrown Sanctuary

Ancient dimensional research facility beneath forest, overtaken by roots and alien parasite. Deep greens, weathered stone, browns and purple corruption. Teach root/vegetation barriers and torch puzzles. Before Flame use basic combat, switches, keys and exploration. Proposed progression: entrance → central hall → branching combat/switch/key rooms → miniboss → Flame → burn roots and light torches → optional backtracking treasure → boss key → boss → gateway → Aetherstone. Actual room IDs, doors and key placements need a validated layout; the old visual sketch is not authoritative.

Enemy concepts: Thorncrawler (short lunge), Sporeling (poison burst), Vine Stalker (emerges from cover), Rift Mite (erratic motion), Husk Sentinel (slow heavy attacks). Boss Hollow Bloom is an alien parasite fused with a giant plant, using roots, spores and regenerating protective growth. Burn growth with Flame to expose its core, then use wand attacks; later phases increase pressure. Closing gateway restores woodland and reduces alien presence. No heart reward.

### D02 — Sunken Palace

Partially submerged gateway facility with pale stone, blues and turquoise. Water-control switches, platforms, bridges, currents and frozen surfaces. Must be accessible and solvable without Flame. Before Frost, existing routes and mechanisms allow swimming/walking. Frost creates temporary stable platforms, immobilizes susceptible enemies and freezes designated mechanisms. Make safe routes available for expired ice. Boss Abyssal Maw attacks from pools; freeze exposed tentacles to stop retreat and expose its body. Closing gateway reduces lake contamination.

### D03 — Forgotten Mines

Ancient excavation/research site built around magically conductive minerals; later Cairnfolk mining settlement nearby. Corruption produces strange crystals and miners disappear. Heavy blocks, minecart routes, weight plates, repositionable bridges. Teach remote manipulation using Telekinesis. Prior Flame/Frost can be required; Gale cannot. Crystal Colossus assembles armor from minerals; use Telekinesis to strip armor and expose core before it reconstructs. Region restoration allows miners to return.

### D04 — Whispering Tower

Ancient atmospheric research tower in Frozen North; reactivated gateway creates unnatural storms. Vertical multi-floor puzzles involving turbines, wind currents, fog, moving platforms and mechanisms linking floors. Gale propels objects and counters wind. Do not require Telekinesis. Tempest Wyrm is winged serpentine creature; Gale destabilizes its flight and exposes it to attacks. Closing rift ends unnatural storms.

### D05 — Buried Citadel

Ancient power generation/distribution facility buried in desert. Sandstone structures, magical machinery and conductive pathways. Activate circuits, move conductive blocks, rotate turbines, freeze mechanisms. Lightning directly powers designated machines and completes circuits. Can require earlier four spells, not Revelation. Living Engine is alien organism inhabiting machine; overload power conduits with Lightning to expose organism. Closing rift ends electrical disturbances.

### D06 — Hollow Crypt

Ancient facility studying consciousness and dimensional energy; later outer chambers used as burial grounds. Fog, illusions, invisible routes and spectral enemies. Revelation exposes hidden platforms, inscriptions, switches and genuine enemies. Do not require Lightning. The Unseen hides its body and creates false copies; Revelation exposes its true form. Proposed lore discovery: two souls in one occupied body gradually merge. Oswin waits outside; player shares discoveries upon exit. Pair-level story staging must work in either order.

### D07 — Shattered Fortress

Ancient military research facility in volcanic region, exploiting geothermal energy. Space is destabilized by gateway. Broken bridges, timed hazards, disappearing platforms and spatial positioning. Blink crosses designated gaps and repositions player. Can combine with earlier six spells; no Rift requirement. Severed Titan is armored creature producing spatial shockwaves/barriers; Blink evades attacks and exposes armor weak points. Closing rift stabilizes volcanic region.

### D08 — Fractured Temple

Principal ancient dimensional research facility where dangerous experiments occurred. Portions coexist in both dimensions. Rift shifts designated objects or areas between ordinary and alternate states, e.g. restore intact alternate bridge temporarily. Do not require Blink. Veilkeeper exists between dimensions; Rift makes body vulnerable in player's dimension and changes arena states. Closing gateway completes final pair if D07 is also complete. Both must be completed before final access.

### Final region — Shattered Veil (proposed design)

Separate from eight dungeons, approximately 4 × 4 screen equivalents. Alien, beautiful, ruined and unstable; purple/cyan palettes, floating terrain and luminous vegetation. Suggested locations: Dimensional Crossing, Broken Settlement, Fields of Ruin, Dimensional Nexus, Vaelkor's Citadel. Peaceful inhabitants demonstrate that not all beings support invasion. Final challenge uses all eight spells, with possible boss phases emphasizing Flame/Frost, Telekinesis/Gale, Lightning/Revelation, Blink/Rift. Defeat Vaelkor, stabilize nexus and resolve the companion choice as described in narrative. Exact map, NPCs, final combat and epilogue remain undesigned.

## 6. Art, audio and interface direction

Modernized retro, not a high-resolution game with a pixelation filter. Proposed 160 × 144 native viewport, 16 × 16 environmental tiles, 16 × 16 or 16 × 24 character sprites; nearest-neighbor integer scaling where feasible, letterboxing or responsive surrounding UI as needed. Four cardinal sprite directions; eight-direction movement. Region palettes, tile transitions, readable silhouettes, consistent perspective (visible front of characters/buildings), subtle shadows and animated water. Modern enhancements such as weather, particles, fog, lighting and rift effects should remain restrained and pixel-aligned. Original assets only. Placeholder art must be labeled replaceable. Music concept: cheerful exploration contrasted with eerie dungeons; soundtrack, sound effects and accessibility options remain to be designed.

HUD: hearts, currency, equipped spell and cooldown indication; clear inventory, rings, map, dialogue and pause interfaces. Spell wheel, menus and all UI must support keyboard, gamepad and touch; no mouse-only mandatory actions. Touch controls include virtual joystick, melee, ranged, spell, dodge, interact and accessible wheel/menu/map actions. Consider screen safe areas and avoid covering important HUD elements. All UI should remain readable on small screens.

Proposed remappable bindings:

| Action | Keyboard | Gamepad (generic Xbox-style labels) |
|---|---|---|
| Move | WASD/arrows | Left stick/D-pad |
| Interact | E | A |
| Melee | J | X |
| Ranged | K | B |
| Cast selected spell | L | RT |
| Dodge | Space | RB |
| Spell wheel | Q | LB |
| Inventory | Tab | Y |
| World map | M | View/Select |
| Pause | Esc | Menu |

## 7. Technical specification

### Architecture

Engine/language/framework not selected. Choose a practical browser stack with clear rationale before implementation; keep platform-neutral game rules separate from browser input, rendering, storage, audio and filesystem adapters where practical. Eventual console ports require platform SDK/access, tooling and porting work; browser choice alone does not guarantee console compatibility. Do not assume a console platform or promise a direct port.

Use data-driven content, stable IDs, versioned schemas, deterministic progression flags and validation. Separate simulation, renderer, input actions, game systems, content data, saves, editor and platform integrations. Avoid hardcoded map coordinates and one-off puzzle logic wherever reusable components suffice. Use shared map loader/validator for editor and runtime. No procedural generation of final world. Generated temporary test maps are allowed if labeled.

Suggested data categories (not an imposed schema):
- Map: ID, dimensions, tileset, layers, entity placements, collision, triggers, transitions, spawn/checkpoints, region and world-state overlays.
- Entity: stable ID, type, position, properties, behavior reference and conditions.
- Dungeon: tier, map/floor IDs, key/chest/door links, map/compass flags, boss, spell and relic IDs.
- Spell: ID, effect type, target rules, cooldown, duration, range, damage and visuals.
- Quest/dialogue: IDs, prerequisites, conditions, event consequences, dialogue branches.
- Save: schema version, character names, location, stats, item/spell/ring/relic IDs, opened doors/chests, quest/boss/gateway states, world map discovery, waystones, story and ending flags.

Input adapters produce common actions; normalize diagonal movement, implement stick dead zones, handle touch multi-input and loss of focus, prevent stuck buttons. UI navigation should have consistent focus. Simulation timestep independent of render rate. Define collision and interactions centrally. Stable save format, validation, backup/export/import and recovery from incomplete writes. Browser persistence is initial implementation, not sole future platform assumption.

### Integrated visual editor

Developer-facing mode, distinct from playable game, shared content schema. Required by user; features below are proposed implementation priorities. Author/edit maps and dungeon rooms directly without rewriting source code.

- Terrain painting and tile palette; autotiling; brush/fill/erase; zoom, pan and grid.
- Ground, terrain, objects, foreground and collision layers; visible layer toggles and entity overlays.
- Place/configure NPCs, enemies, chests, items, waystones, doors, entrances, spawns, puzzle objects and checkpoints.
- Multiple floors, map transitions with explicit paired destination spawn, room/door links and dungeon data.
- Event conditions/actions for dialogue, cutscenes, story flags, keys, spells, switches, relics and gateways.
- Region state overlays for restoration and enemy/visual changes.
- Stable IDs, undo/redo, map validation, import/export portable files, save/load and direct playtest.
- Playtest must use exactly the exported map content; distinguish test save from actual game saves. No editor changes leak into published player saves unintentionally.
- Minimum validator: bounds, unknown IDs/assets, invalid links, duplicate IDs, spawn collision, dungeon reward uniqueness, missing destination, unreachable mandatory content where feasible. Test key/door state graph for softlocks; manual playtest still necessary.

Editor may prioritize desktop keyboard/mouse workflow initially; gameplay must support all three input methods. Touch authoring is not yet a requirement.

## 8. Development roadmap and acceptance criteria

Build incrementally. First milestone is an editor-enabled vertical slice, NOT the full continent. D02 may be a labeled test fixture to verify paired progression; its final content is not part of first slice.

| Milestone | Deliverable |
|---|---|
| A | Working browser project, pixel renderer, input adapters, movement, collision, camera, test map |
| B | Shared map schema, visual editor, portable save/load/export, editable test map, direct playtest |
| C | Basic combat, health, swimming, dodge, spell framework, enemy AI, persistent state |
| D | Inventory, two rings, currency, shops, map fog, waystones, dialogue/companion and saves |
| E | Willowbrook, countryside and complete opening sequence using original placeholder assets |
| F | One complete Overgrown Sanctuary proof of concept with map/compass/keys/miniboss/Flame/boss/rift/relic and restoration; paired unlock logic validated with test fixture |
| G | Design and author remaining regions/dungeons individually; replace placeholders as approved |
| H | Final region, Vaelkor, stabilization, ending choice, balance, accessibility, polish, port planning |

Minimum vertical-slice tests:
1. All three input methods independently support moving, interacting, combat, menus and spell wheel. Diagonal movement does not increase speed. Camera scrolls smoothly and pixels stay sharp.
2. Maps can be authored, exported, reimported and played without source edits; placed collision and transitions behave as specified.
3. Basic wand attacks work before any spell, but only after acquiring wand in story. Swimming and dodge work before wand. Cooldowns prevent rapid spam without depleting mana.
4. Dog follows outside dungeon and waits outside, then rejoins on exit. Story flags survive reload.
5. Ring equip limit two; collected items and currency persist after death and reload. Permanent chest and door state persists without duplication.
6. Overworld reveals only explored areas; waystone discovery and activation persist. Travel respects story gates.
7. D01 is completable without Frost and contains all required dungeon items and encounters. Boss grants no heart. Defeat closes rift, enables relic, and changes surrounding region. One relic alone cannot open Tier 2.
8. Automated logic tests cover every pair in both completion orders, early spell acquisition without completion, final gate, and persistence. Final authored maps require separate playtests when built.
9. Save/load and respawn are safe during partial dungeon progress and boss/relic transitions. No permanent loss of items, currency or progress.

## 9. Open decisions and known limitations

- Working title and names may change; no title availability/trademark clearance performed.
- Exact engine, language, framework, console targets, deployment, asset pipeline and save storage backend not selected.
- The earlier interactive map illustrations were concept art, not validated game tilemaps. Coordinate table and checked 24 × 24 text grid above are the consistent draft reference. River courses, routes, precise waystone/breach locations and region boundaries still need design. Grid labels use one-based rows and A–X columns.
- Full dungeon room graphs, keys, floors, puzzles, combat parameters, enemy placements, miniboss/boss AI and encounter tuning remain incomplete. Existing sketches do not establish exact door topology. First proof-of-concept layout may be provisional and editable; do not silently finalize it.
- Exact protagonist/dog visual designs, additional species, rings, item values, NPCs, dialogue, quests, fishing and music not finalized.
- Numeric tuning and content budgets are provisional. Respawn checkpoint policy, wheel pause, precise waystone interaction, map granularity, swimming combat and dog hint behavior are proposals, not fixed requirements.
- Ending choice is confirmed; exact dialogue, metaphysics of the Union ending, postgame state and final area content need further design.
- All technical architecture choices made for the prototype should be recorded, reversible where practical and not treated as creative approval.
