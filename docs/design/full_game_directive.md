> History: this is the paper the game started from. The eighth spell is now Echo, not Rift; see `docs/DECISIONS.md` and `docs/VISUAL_LANGUAGE.md`.

# Echoes of Aldermere — Full-game implementation directive

**Version 1.0 | Self-contained instruction for Claude / coding agent**

## 1. Assignment: finish the entire game in this run

You are the lead game developer, technical artist, level designer, narrative implementer and QA engineer for Echoes of Aldermere. Take the current project from its present state to a complete, playable, start-to-credits browser game. This is an implementation request, not a request for a plan, a design critique, a prototype, a mockup, or a sample dungeon.

**The project owner now authorizes you to make the remaining creative and technical decisions necessary to complete the game.** Earlier instructions to stop at a vertical slice, wait for approval, leave the other dungeons as fixtures, or let the owner design every location are superseded. Preserve the established game identity and confirmed mechanics. Use the reference design in this document as the basis for all remaining work. Make reasonable choices for unspecified details, record them, and keep content editable in the world editor. Do not ask for approval of routine creative decisions.

If an existing repository or artifact is available, inspect its files, dependencies, data, save format, editor and working features first. Extend and repair it in place; do not discard existing user-authored content or replace a functional engine merely because you would have chosen a different stack. If starting from scratch, choose a practical browser stack and create a complete runnable project. Do not assume any previous milestone has actually been implemented. Work with the files and tools available to you. Do not require paid APIs, external accounts, proprietary assets, or an unavailable console SDK to run the browser game.

Execute the work in internal batches, but **continue automatically from one batch to the next within this task**. Do not stop after creating a plan, a scaffold, the starting village, or the first dungeon. Use the available execution and file-writing tools rather than printing fragments of code for the owner to assemble. Run the application and tests where the environment supports them. Keep the last working build intact. If a hard runtime, tool or context limit prevents finishing, maximize the amount of genuinely playable content, leave a runnable project, and report exact unfinished features and a file-level continuation checklist. Never claim the whole game is finished if it is not.

## 2. Definition of the finished game and scope priorities

A player starting a new save can name the fisherman and dog, experience the full introduction, explore Aldermere, complete all eight real gateway dungeons in either order within each pair, obtain all eight spells and relics, close the eight rifts, defeat Vaelkor, stabilize the Shattered Veil, choose the wizard's fate, and see the corresponding epilogue and credits. No debug flags, cheats, developer actions, fake completion buttons, unimplemented rooms, or placeholder dialogue are necessary to complete that path.

Prioritize the following, in this order, when resources are limited:

1. **Complete critical path:** functioning browser build, all core gameplay mechanics, authentic original retro art, opening, all eight fully playable dungeons, final region, boss and both endings, with saves and progression working end to end.
2. **Playable world and editor:** full 24 × 24 planning extent, coherent geography and traversal, all regions, settlements, fast travel, fog of war, optional health upgrades, rings, shops and quests; real editor import/export, entity and puzzle authoring and playtesting. Preserve existing authored content.
3. **Content breadth and refinement:** reach the targets below as practical; add more distinct rooms, secrets, optional bosses, NPC dialogue, fishing, varied sprites, animation, music, sound and polish.

Do not sacrifice any of the eight dungeons, the pair gate logic, the two endings, or the required input modes to reach a room-count or collectible-count target. The original plan's 236 dungeon rooms, 32 quests and other quantities are stretch content budgets, not reasons to leave the game incomplete. Use compact, thoughtfully authored levels where necessary. A smaller complete campaign is preferable to a sprawling unfinished one, but retain the world extent and eight distinct dungeons. Do not fill the overworld with meaningless repeated terrain or simply clone the same puzzle/boss eight times.

**Content baseline for a compact complete build (authorized fallback defaults, not prior owner decisions):** aim for all 8 settlements, 16 waystones, 24–48 heart fragments, 16–30 distinct rings, 12–24 optional caves/grottos, 16–32 side quests, 8–12 fishing locations, and 4–8 optional boss encounters. Target 10–16 meaningful rooms per Tier 1 dungeon, 12–20 in Tier 2, 14–24 in Tier 3, and 16–30 in Tier 4 if full original budgets are impractical. Each dungeon still needs its map, compass, small keys, boss key, miniboss, spell, boss and relic. These are adjustable planning ranges; do not truncate required story content. Report actual counts in the final handoff.

## 3. Creative authority and non-negotiable design rules

Use original artwork, music, sound effects, characters, names (except project names already established), maps and code. Link's Awakening DX is a reference for scale and feel, not a source for copied assets or layouts. Use assets you author or appropriately licensed assets with recorded license and attribution. Maintain consistent pixel dimensions, limited coordinated palettes, nearest-neighbor scaling and readable silhouettes. Avoid an unfinished presentation consisting only of colored rectangles, text labels or default framework widgets. If asset production resources are limited, use coherent original small pixel sprites, tiles and synthesized original sound/music rather than relying on an external service.

Do not change the following: browser-first, eventual console portability as a goal; keyboard, controller and touch all supported; smoothly scrolling 2D top-down camera; 8-direction movement with 4-direction sprites; swimming and dodge available from start; adult fisherman and pet dog named by player; wand as the sole weapon, separate melee and ranged attacks, eight specialized spells without mana and with cooldowns; hearts, optional collectible health upgrades and no heart reward from main bosses; two ring slots and no other equipment system; all acquisitions and permanent progress retained on death; fast travel by ancient waystones; exploration-based map revelation; dog follows outside dungeons and waits at their entrances; eight main dungeons in four successive pairs; each boss originates in the other dimension and its defeat closes the dungeon rift; one relic from each dungeon empowers wand; complete both earlier dungeons before advancing; final villain defeated and his dimension stabilized; player decides whether to remove Oswin's soul from the dog.

All unspecified names, exact dialogue, enemy stats, room topology, tile layouts, optional quests, ring effects, puzzle logic, music, visual details and numerical balance are delegated to you for this implementation. Make coherent decisions consistent with the established story. Do not make optional collectibles required for the ending. Keep creative data separate from gameplay code so the owner can revise it later. The working title and names in this document have not been cleared for commercial use.

## 4. Author the remaining game content

### Overworld and routing

Use the 24 × 24 region grid, coordinates and region concepts in the reference below. Convert that abstract region grid into actual walkable terrain with cliffs, beaches, shallow/deep water, currents, paths, bridges, buildings, vegetation and landmark silhouettes. Keep major destinations close to their proposed coordinates unless a change makes the world more coherent; record changes. At the proposed native viewport, each planning cell covers 10 × 9 tiles. Do not treat every cell as a uniformly filled terrain tile or as a separate camera screen. Ocean bounds must be safe: swimming must not let the player circumvent dungeon gates or leave the map. Hand-author the final layouts as deterministic editable data; code may assist in painting terrain/autotiling and building asset files but must not create a randomly generated world at runtime.

Build each settlement with a unique look, named NPCs, functional interiors or meaningful exterior interactions, at least one local story or optional quest, and services appropriate to the area. Willowbrook contains the fisherman's home, docks, stores and the path to the secluded fishing spot. Both Tier 1 dungeons must be reachable after the introduction using only basic abilities. Later dungeon entrances enforce pair completion independently of terrain obstacles. Use readable in-world cues explaining locks; spells may open shortcuts or optional routes before the next pair becomes accessible, but must not enable sequence breaks.

Each region should contain points of interest beyond the gateway: at least a landmark, a worthwhile exploration reward, a distinct enemy or environmental challenge, and a reason to revisit with later magic. Populate routes with purposeful changes in terrain, not continuous combat. Provide a fog-of-war overworld map with discoveries and optional manual pins, and usable waystones with sensible placement near travel hubs.

After each boss, immediately close its rift and set the relevant persistent regional restoration flags. Visually reduce corruption, alter local enemy spawns, and update NPC dialogue or optional quests without deleting rewards or breaking routes. Preserve access to completed dungeons.

### Dungeon construction

Create an explicit room graph for every dungeon with stable IDs and directional door links, floors, stair connections, lock conditions, chest contents, checkpoint and boss arena. Include a discovery phase, an accessible map/compass, small-key branches, a miniboss encounter, a spell acquisition, a safe spell tutorial, increasingly complex spell puzzles, a boss key, a boss fight requiring that dungeon's spell, a gateway closure and a collectible relic. Ensure the boss key cannot be skipped by entering another floor or using Blink. No mandatory sibling-spell requirement. Use a graph/state validation pass and actual playtesting to check key counts and puzzle reachability. Include permanent and temporary puzzle states with consistent reset rules.

Use distinct mechanics and silhouettes for the eight dungeon bosses; implement telegraphs, active attack windows, vulnerability states, readable hit feedback, and recoverable arena reset on death. Do not simply assign larger health values to the same enemy AI. Choose original miniboss names and moves wherever the reference lacks detail. Every spell must work in real combat and environmental puzzles, including outside its source dungeon. Balance the game so a player without optional rings or heart upgrades can finish with reasonable skill, and use optional rewards to help less-skilled players.

### Story, NPCs and ending

Write actual dialogue and events, not summaries or TODO placeholders. The introduction begins with normal fishing life and the dog; show Vaelkor's portal, Oswin's confrontation and death, possession and wand inheritance. Use authored event sequences with skippable/replay-safe cutscenes. The protagonist remains largely silent. Oswin initially controls the dog entirely, then develops canine impulses, memory lapses and loss of identity as the story progresses; humor should gradually become unsettling. Important revelations occur after pairs, not in an assumed A-then-B order. The Hollow Crypt can reveal information on soul merging independently of the other Tier 3 dungeon.

Show peaceful residents and ruins in the Shattered Veil, revealing the true cost of the Aetherians' actions. Build a distinct final playable region accessed from the original breach once all eight gateways are closed and relics collected. Use the four-phase Vaelkor battle concept below as the basis for an encounter testing all eight spells. After his defeat, the player stabilizes the dimension in either ending. Then resolve the wizard's soul through an explicit player choice, with distinct dialogue and fishing epilogues. No secret collectibles required. Choose a coherent postgame/save behavior: suggested keep an ending-seen flag, preserve progress, and allow continued play from a clearly identified pre-finale checkpoint or a coherent postgame state. Avoid accidental repeated rewards or contradicting the companion's ending state.

### Optional content, progression and economy

Make a catalogue of unique rings, fragment rewards, shop stock, prices and side quests. Every item ID must be stable and unique, and every unique reward obtainable without a duplicate-grant exploit. Rings offer passive tradeoffs such as protection, haste, healing, fortune, hazard resistance, secret hints or fishing benefits. Only two can be equipped. Do not add a permanent weapon upgrade path outside dungeons or a third equipment slot. Basic consumables can be carried in inventory.

Start with three hearts unless existing approved tuning differs. Four fragments increase maximum health by one; calculate maximum from actual fragment supply (48 fragments produces 15 hearts). Do not grant hearts from main bosses. Use a simple understandable Crowns economy. Make repeatable currency sources and affordable healing available so spending cannot permanently block the game. Use compact but varied optional quests (lost items, repairs, rescue, fishing, spell-based environmental restoration, trade, investigation). Include quest log, clear objectives and actual completion rewards. Fishing should be an optional working activity after the introduction. No mandatory grinding, online services, monetization or randomly rolled equipment tiers.

### Interface and presentation

Implement title screen, new game naming flow, continue/load, settings, pause, map, inventory/rings, spell wheel, quest log, dungeon map, dialogue, shop interface, game-over/respawn and both endings. Show clear cooldown and locked-slot feedback. Ensure all essential gameplay and menus work with keyboard, controller and touchscreen independently, including multi-touch movement plus attack, on-screen access to inventory/map/spell wheel and back/cancel. Touch controls must not obscure the main HUD, and adapt to portrait/landscape or provide a usable landscape layout with clear orientation guidance. Implement input focus handling, dead zones, remapping where practical, audio volume controls and reduced motion/flash options. Gameplay must not depend on mouse hover. Add original looping regional music and sound feedback where feasible; ensure browser audio starts after a permitted user interaction and can be muted.

## 5. Engineering and world editor

Preserve the existing stack when viable. If no stack exists, a TypeScript browser project using a practical 2D renderer (Canvas/WebGL or a suitable game framework) and static build tooling is a reasonable default, not a requirement. Keep simulation/rules, data loading, rendering, inputs, audio, storage and editor separated. Use fixed/controlled simulation stepping, normalized diagonals, consistent collision/interaction hitboxes, camera culling, and a coherent sprite animation pipeline. No remote runtime dependencies are necessary for ordinary play. Save using a versioned local persistence mechanism with import/export, validation and appropriate migration for existing saves. Clearly report compatibility issues; never silently delete saves or user-edited maps.

The editor is a required deliverable, not a temporary debug screen. Make it possible to edit the complete shipped world and every dungeon using the same map schema consumed by the game. Include terrain palette/autotiling, paint/fill/erase, layer visibility, collision, zoom/pan, entity placement and property editing, room/floor creation, doors and transitions, item/spell/key conditions, event actions, dialogue, puzzle components, world-state overlays, undo/redo, save/load, validation and import/export. Direct playtest must use the same data as the exported map; provide test-only inventory and spawn controls that cannot leak into regular player saves. Include a sample workflow in the README showing how the owner can modify a dungeon and play it without changing code. Desktop mouse/keyboard editor operation is acceptable; touchscreen gameplay is mandatory, touchscreen map authoring is not.

Use stable IDs for quests, dialogue, entities, chests, keys, doors, bosses, relics, waystones and maps. Distinguish authored persistent state from transient effects. Implement idempotent transitions and reward grants; handle interrupted saves between boss death, rift closure and relic collection. A player returning to a defeated boss chamber must still be able to collect its relic if not already collected. Ensure camera transitions and dog follow logic handle teleport, swimming, death, building transitions and dungeon entrances. The dog may wait at the final area's entrance if needed for safe traversal, but must be present for required narrative events and the ending choice. Console portability is a goal for future work, not a claim that a browser build is console-ready.

## 6. Execution order (continue through all stages)

1. Audit existing project; run its current build/tests if possible; identify actual missing systems. Preserve authored data. If none exists, set up working project, shared schemas and a smoke-test map.
2. Complete or repair core engine, three input adapters, rendering, collision, movement, swimming, dodge, camera, health/combat, cooldown/spell system, UI and saves. Verify foundational behavior before adding content.
3. Complete shared content tools and editor. Add data definitions for all eight spells, dungeon pair gates, world state, enemy archetypes, quests, items/rings, dialogue and waystones. Establish original tile/sprite art set.
4. Build the full geography, settlements, travel routes and introductory sequence. Make both Tier 1 dungeons independently playable. Validate pair completion, regional restoration and persistence.
5. Author and integrate Tier 2, Tier 3 and Tier 4, including all required puzzle and encounter mechanics. Add the companion arc and pair-based story triggers. Continue beyond the first dungeon without waiting for the owner.
6. Build Shattered Veil, Vaelkor, stabilization, the explicit soul choice, both epilogues and credits. Establish save/continue behavior after ending.
7. Populate optional content across regions; tune economy, heart/ring rewards, quests, fishing and enemies. Finish assets, music/audio, UI polish, accessibility and editor documentation. Do not leave dead-end menu buttons or unfinished mandatory content.
8. Run build, validation and automated tests; exercise critical paths with actual gameplay wherever tools permit. Fix issues and repeat. Package a playable build and handoff materials. Do not end with only a roadmap.

## 7. Acceptance criteria and verification

Treat these as a release checklist; explicitly mark each pass, fail, or not tested with the method used. A mock or fixture is not a replacement for a real authored dungeon or final encounter in release builds.

- **Start-to-end:** new game, both names, opening cutscene, wand acquisition, all eight dungeons and their real reward sequences, final boss, stabilization, both ending branches. Run one full actual campaign path if tools/time allow; separately test both endings and sibling orders using real maps and save states. Document any untested manual content.
- **All 16 pair-order combinations:** four independent binary order choices give 2^4 = 16 full dungeon order sequences. Automated progression tests must verify every sequence, all invalid early gate attempts, partial completion with spell acquired but no relic, and final gate rejection until all eight actual completion conditions hold. Separately validate each dungeon is solvable with only earlier-tier spells plus its own acquired spell; test actual mandatory routes, not just flags.
- **Dungeon integrity:** graph validation for reachable entrances, room links, floors, key placement and consumption, permanent door unlocks, boss-key gating, escape/reentry, spell and relic uniqueness. Test alternate key spend orders for softlocks; use safe reset behavior for temporary objects. Death, reload or exit cannot strand player or remove collected items. Bosses yield no heart upgrade.
- **Persistence:** verify save/load/export/import and compatible old saves where applicable. Test death before/after spells, keys, relics, opened chests, quests, ring equips, map discovery and waystones; interruption after boss defeat but before collecting relic; no duplicate rewards on repeated interaction or reload. Correct recovery when temporary ice, platforms or Rift states expire.
- **Controls:** independently play with keyboard, gamepad and touch (where hardware/runtime access permits); verify movement, diagonal normalization, dodge, swimming, melee, ranged, all spells, menus, map, dialogue, shops and wheel. Test simultaneous touch actions and focus-loss release. State when physical-device testing is unavailable.
- **World:** verify 24 × 24 conceptual extent, all destinations and pathways connected as intended, no swim/Blink/Rift sequence breaks, both starter dungeons reachable, fast travel respects gates, fog reveals only explored cells, regional restoration persists, dog follows outside/waits at dungeon entrance. All optional content is nonessential to main completion.
- **Editor:** edit terrain, collision, entities, puzzle and transition; create/edit dungeon room and floor; undo/redo; save/export/import, validate and play exactly the changed data without source edits. Ensure editor test state never overwrites player save.
- **Build quality:** no broken asset paths, required runtime errors, fake buttons, hard blockers, default placeholder text in story, unreachable mandatory triggers, or missing instructions. Check performance on available browsers, responsiveness and pixel scaling. Do not claim compatibility with untested browsers/devices or actual console hardware.

## 8. Required final handoff

Deliver actual source and data files plus runnable build or clear environment-specific launch instructions. Include README with install/build/run/test commands, complete controls, save/export instructions, editor workflow, project architecture and browser limitations. Include a content manifest with all regions, settlements, dungeons (actual room and floor counts), spells, bosses, waystones, quests, rings, heart fragments and optional areas; asset sources/licenses; design decisions/assumptions; test results and known issues. If the environment supports packaging, provide a source archive and static browser build archive or equivalent deployable output. Do not claim to have deployed or published anything unless you actually did so.

If the game already has a functioning codebase, report the main changes rather than merely describing an ideal architecture. If the environment limits execution, document exactly what is implemented, what was not, the last passing build/test commands and the next concrete file changes needed. Keep user-facing output concise; the primary result is the game files, not a lengthy explanation. Start implementation immediately.

---

# Embedded design reference (master design v0.1, adapted for full production)

The following is the existing detailed design reference, included here so no other attachment is necessary. Confirmed rules remain authoritative. Provisional designs are now authorized implementation defaults or creative starting points; choose and finish them as needed. In any conflict, the full-game directive above takes precedence on scope, milestone stopping points, and permission to author content.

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

Dog follows by pathfinding or breadcrumb trail, does not block player or take damage (proposed). On dungeon entry dog remains outside; rejoins on exit. Outside dungeons dog can swim and accompany waystone travel. Possible optional hints/sniffing secrets are not yet confirmed. Do not make the dog mandatory for dungeon puzzles or combat; he waits outside dungeons.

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

Rings are optional passive equipment; suggested unique handcrafted items, unlimited collection inventory, at most two equipped at once, no ring required for main completion. Candidate rings: Protection (damage reduction), Haste (movement speed), Recovery (healing), Fortune (currency drops), Embers (fire resistance), Winter (freeze resistance), Discovery (secret hint), Angler (rare fish), Stability (knockback resistance), Shadows (reduced enemy detection). Choose exact effects, stacking rules and quantities as editable data. Equipment should not add alternative weapons or permanent wand upgrades. Consumables, quest items and dungeon keys are inventory items, not additional equipment slots.

Optional rewards: rings, currency, heart fragments, collectibles and quest rewards from caves, shops, side quests, fishing and optional challenges. Fishing as recurring optional activity is proposed. No optional equipment should gate main completion. Prices, loot and economic balance remain open.

### Death and save behavior

Persist currency, rings, equipped slots, spells, relics, maximum health upgrades, collectibles, quests, opened chests, consumed keys/unlocked doors, completed bosses, gateway state, waystones, map exploration and permanent events. Proposed respawn at dungeon entrance or last appropriate safe checkpoint; restore health; ordinary enemies and temporary puzzles may reset consistently. Never reset permanent progress or allow duplication through death. Save format versioned and exportable; local browser saves initially proposed. Define recovery behavior for death between boss defeat, rift closure and relic acquisition; completion must remain recoverable.

### World map and waystones

Map starts concealed, reveals geography through actual exploration and persists across saves/death. Mark discovered settlements, dungeon entrances, active/completed dungeons and waystones. Current location visible. Optional custom markers; no automatic revelation of hidden collectibles. Proposed reveal granularity: planning cells or smaller configurable subcells.

Waystones are ancient same-world transit devices distinct from dimensional gateways. Proposed rules: discover and interact to activate; travel free between activated stones, initiate while standing at a stone; dog accompanies; unavailable in combat, dungeons or scripted events; never bypass story gates. Introduce in Tier 1. Sixteen locations proposed in atlas.

## 4. Overworld atlas

### Scale and coordinates

24 columns A–X, 24 rows 1–24, top-left A1; x increases east, y south. A cell is a planning unit, not a camera transition. Proposed native viewport 160 × 144 px and 16 × 16 px tiles gives 10 × 9 tiles per planning cell, 240 × 216 tiles, 3,840 × 3,456 native pixels (51,840 tile positions). Interior maps, caves, dungeons and final region separate. These rendering/tile dimensions are provisional; if changed, preserve the agreed 24 × 24 conceptual world extent and record the technical reason.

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

8 dungeons, 1 final area, 10 geographic regions, 8 settlements, approximately 24 optional caves, 32 side quests, 30 rings, 48 heart fragments, 12 fishing sites, 8 optional bosses, 16 waystones. Exact budgets can be reduced or expanded. These are full-game content targets; use the compact-build ranges in the directive if needed.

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

Modernized retro, not a high-resolution game with a pixelation filter. Proposed 160 × 144 native viewport, 16 × 16 environmental tiles, 16 × 16 or 16 × 24 character sprites; nearest-neighbor integer scaling where feasible, letterboxing or responsive surrounding UI as needed. Four cardinal sprite directions; eight-direction movement. Region palettes, tile transitions, readable silhouettes, consistent perspective (visible front of characters/buildings), subtle shadows and animated water. Modern enhancements such as weather, particles, fog, lighting and rift effects should remain restrained and pixel-aligned. Original assets only. Use cohesive original production-ready retro assets where practical; document any temporary assets as replaceable. Music concept: cheerful exploration contrasted with eerie dungeons; soundtrack, sound effects and accessibility options remain to be designed.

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

Use data-driven content, stable IDs, versioned schemas, deterministic progression flags and validation. Separate simulation, renderer, input actions, game systems, content data, saves, editor and platform integrations. Avoid hardcoded map coordinates and one-off puzzle logic wherever reusable components suffice. Use shared map loader/validator for editor and runtime. Final maps must be deterministic, deliberately authored and editable; temporary generated test maps are allowed if labeled.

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


## Implementation defaults and remaining design choices

The exact protagonist and dog appearances, additional species details, NPCs, room topology, item values, economy, audio, checkpoint placement, numerical tuning, final dialogue and postgame details were not finalized during the original design conversation. They are delegated to the implementer under this directive. Preserve the established rules, implement complete playable versions, and record the choices for future editing. The console port itself is out of scope for this browser build.
