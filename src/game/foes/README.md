# Creatures made of moves

A row in `src/content/enemies/*.json` that has `moves` runs through this folder. A row without `moves` runs through its old `ai` in `behaviors.ts`, as it always did.

    life -> notice (0.3 s) -> place -> move: warn, strike, open -> answer

`a.state` is `idle`, `notice`, `windup`, `strike`, `rest` or `special`. `a.d.tele` is true exactly in `windup`, `a.d.mv` is the move, `a.d.pose` the picture. `a.d` holds only numbers, words and yes/no.

## Making one

1. **Row** (`src/content/enemies/<place>.json`). Besides name, colors, hp, dmg, speed, crowns:
   - `tier` 0-4 (sets the least warning and opening, see `TIERS` in `turns.ts`), `mat`, `size` (hit box), `view`: `F` one picture for all directions, `S` side only, `3` side, front and back. `light: true` if a wind carries it.
   - `poses`: the same list as in its painter. `rest` first, `hurt` always.
   - `life` what it does before it notices him (`play` pictures, `start` asleep/mask/under, `ride`), `place` where it wants to stand.
   - `moves`, the most important first. Each one: `id`, `part`, `when`, `tell` (seconds), `pose` (while it warns; `"a,b"` alternates), `act` (while it strikes), `after`, `open`, `dmg`, and the numbers of its part.
   - `answer`: hop, shut, flee, dead, over (a shot), swallow. `on`: what a spell does. `voice`: which sounds of its own it has. `leave`: what is left of it.
2. **Pictures** (`src/platform/art/foes/<place>.ts`): one painter with named poses, looking left. Nothing is registered by hand. The outline and the shadow are added for you; what the returned function paints comes after the outline (eyes, light).
   For view `3` the front is `front`, `front_walk`, `front_wind`, `front_attack`, `front_stunned`, the same with `back_`; what is missing falls back in `frameOf`.
3. **Sounds** (`src/platform/audio/foes/<place>.ts`): `foe_<id>_tell`, `_hit`, `_die`, `_call`. Without a `tell` of its own it uses the one of its material and size.
4. **Code**, only for what the row cannot say (`cast/<place>.ts`): see `FoeCode` in `cast.ts`. Things it throws or leaves are in `THINGS` there, their pictures in `THINGS` of the painter file.
5. **Prove it**: `npx vitest run tests/foes_base.test.ts`. Every row with `moves` is tried by itself: sound row, pictures, sounds, 72 seconds in three kinds of room, each move, a fight to the end, the same play twice.

## The parts (`parts.ts`)

| part | does | numbers |
| --- | --- | --- |
| dash | runs along its aim, hurts by touch | far, speed, w, back, stick, bounce, teeter, crash, thing + step |
| arc | leaps onto a spot; `low`: swoops past | far, r, air, high, thing; w |
| area | a blow on disc, lane, wedge or spot | shape, r, w, arc, time, push, thing |
| ring | a growing ring with a gap | r, far, speed, gap |
| line (row) | blow after blow along a line | n, step, r, time, thing |
| shoot, fan | shots one after another / at once | n, step, speed, kind, time / n, arc |
| lob, lay | throws (`way` spot, roll, back) / puts down a thing | thing, n, step, air, r, far, speed |
| force | wind or pull (`push` below 0) | shape, r, push, time |
| hold | a stance; with `dmg` it hurts who runs into it | time, shape, r, w |
| step | gone, and out again at him or behind him | at, time, r |
| link | a burning line to its partner | far, time, w |
| friend | hurries its friends | r, haste, time |
| burst | goes off | r, keep |

`shapes` of a part is both the mark on the floor and what hurts.

## Rules the engine keeps

At least 0.35 s of warning, a quarter longer the first time. Nobody begins in the first 0.9 s, outside the picture, or at the door he came through. At most one to three attack at once, never two in the same moment. The aim stands still for the last 0.12 s; after a Blink it strikes where he was. Pushes stop before an edge. Whoever is called by a guardian (`a.ent === null`) knows only its first move. A blow of ten more than it has left ends anything. Nothing here takes `g.rand()` before he is near: what lives in one room must not change the luck of a fight in another.
