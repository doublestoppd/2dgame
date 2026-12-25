# Claude implementation prompt — Echoes of Aldermere

Attach `echoes_of_aldermere_design.md` alongside this prompt. If starting from an existing codebase, inspect it first; do not overwrite unrelated work. If starting from scratch, create a runnable project in the available workspace.

---

You are implementing **Echoes of Aldermere**, a browser-first original top-down 2D action-adventure with a modernized Game Boy Color pixel-art aesthetic. The attached master design specification is the source of truth. I am the creative designer and will personally design and refine the overworld, dungeon rooms, puzzles, NPCs and other content using the editor. Your role is to implement the systems and tools that allow me to do that.

## Nonnegotiable rules

Follow confirmed requirements in the design specification. Do not silently change them. Treat working names, map layouts, art, balance values and other marked proposals as provisional. Use clearly labeled editable placeholders when needed; record assumptions and open questions. Do not invent the entire finished world or finalize lore and content on my behalf. Do not copy copyrighted game assets, code, maps, music or characters. Use original temporary assets or appropriately licensed assets with recorded attribution.

Implement a data-driven game and an integrated visual world editor sharing the same map format. I must be able to create and modify maps, collision, transitions, entities, events and dungeon layouts without editing game code. The initial platform is browser, with keyboard, gamepad and touchscreen supported from the outset. Eventual console ports are a goal; separate platform-dependent concerns where practical, but do not claim the browser build will directly run on consoles.

Keep the core rules intact: eight-direction movement/four-direction sprites, smooth scrolling, swimming and dodge from start, sole wand with melee/ranged attacks, eight spells using cooldowns without mana, heart health, two magical ring slots, retain acquisitions on death, dog companion waits outside dungeons, persistent fog-of-war map and ancient waystones. Eight main gateway dungeons come in four pairs: either order within a pair, both complete before next pair. Each dungeon has small keys, boss key, dungeon map, compass, miniboss, spell, boss, rift closure and relic. No boss heart reward. Sibling spells must not be mandatory. Dungeon completion requires defeated boss, closed gateway and collected relic. Final narrative must follow the attached design.

## First development milestone — do this now

Build a **small working foundation**, not the whole game. Choose a practical stack appropriate for browser games and this editing workflow, explain why, and record the choice. Do not block on questions unless a missing answer makes the work genuinely impossible. Keep architecture modular and content editable.

1. Set up a runnable project with documented install/run/test commands, original placeholder pixel assets and a small test map. Use the provisional 160 × 144 viewport and 16 × 16 tile size unless there is a documented technical reason to choose otherwise.
2. Implement pixel-aligned rendering, normalized eight-direction movement, four-direction facing/animations, camera follow, map bounds and collision.
3. Implement common input actions with keyboard, gamepad and touch adapters. Include functional touch joystick and basic action buttons; make menus accessible by each input method as they are introduced.
4. Create a versioned, portable map schema and shared map loader. Use stable IDs and separate map content from source logic. Support ground, objects, foreground/collision, entity placement and transitions as a foundation.
5. Build a minimal visual editor: select terrain tiles, paint/erase, toggle/edit collision, place a player spawn and map transition, undo/redo, export/import and playtest the same map. Build from actual data; not just a UI mockup. If time permits, expand entity placement, property editing and validation.
6. Add basic tests for movement normalization, collision, map schema validation, map round-trip import/export and progression logic. Document any untested device-specific behavior rather than claiming it is verified.

Stop at a coherent working milestone. If an item cannot be finished, report it clearly and leave runnable code, not a broken partial implementation. Do not attempt the full 576-cell overworld, all eight dungeons, final boss, every quest or final art assets in this milestone.

## Subsequent vertical slice (plan for it; implement in stages)

Expand to swimming/dodge, wand combat, cooldown-based spell framework and wheel, health/respawn, inventory/currency/two rings, saves, fog-of-war and waystones, NPC/dialogue/cutscenes, companion behavior, Willowbrook and the opening sequence. Then create one complete, editable Overgrown Sanctuary proof of concept. Use a temporary test fixture for the Sunken Palace completion flag when validating first-pair gating; do not unlock Tier 2 after only one dungeon. All prototype assets, room layouts and tuning are editable and provisional. The master design contains acceptance criteria and detailed dungeon concepts.

## Deliverables for each milestone

- Actual runnable code/files in the available workspace, not just an architectural explanation.
- README with commands, controls, editor workflow and project structure.
- A brief design-decision log separating confirmed requirements from implementation assumptions.
- A test report: tests run, actual results, limitations and remaining issues. Never claim tests that were not performed.
- A prioritized next milestone and a short list of questions only where my creative decision is genuinely needed.

Begin with the first milestone now. Preserve the attached design specification as the project reference and avoid expanding scope beyond the working foundation.
