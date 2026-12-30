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

At least 0.35 s of warning, a quarter longer the first time. Nobody begins in the first 0.9 s, outside the picture, or at the door he came through. At most one to three attack at once, never two in the same moment. The aim stands still for the last 0.12 s; after a Blink it strikes where he was. Pushes stop before an edge. Whoever is called by a guardian (`a.ent === null`) knows only its first move and has less than a third of its hit points (never below 5). A blow of ten more than it has left ends anything. In a dungeon only the creatures of his own room run at all, so what lives in one room does not change the luck (`g.rand()`) of a fight in another. Within the room even a stroll before it has seen him takes `g.rand()`.

Never the same move three times running if it knows another: it takes the other, or springs back to where the other fits. If he stands so close that nothing fits, it makes itself room, at most every three seconds. So a creature with one move for near and one for far is never stuck; one with a single move is.

Three blows without a pause and it leaps out of his reach and starts its next move there (`enough` in `answers.ts`). Not in ice, not stunned, not while blows count double, not with a coat (`armor`, `faceShield`) or `speed` 0.

The first blow on one with `start: "mask"` only finds it out. Whatever he strikes at, whether it counts or not, comes for him and leaves his echo.

A creature is white for the last two frames before it strikes and at no other time. A move with `dmg: 0` has a yellow mark, all others a red one.

## Together, and in the water

- Each asks for its turn; one that has asked for more than three seconds goes before the others (`asked` in `table.ts`, `mayStart` in `turns.ts`). After a wait like that it also walks straight at him, past the others, and makes way for nobody.
- A move with `solo: true` is made alone: while it warns or strikes nobody else begins.
- Whoever waits is pushed out of the others (`spread`) and goes round to a side of him that is still free (`sideOf`). Not those a guardian has called: their fights are measured without it.
- Until it has shown two kinds of move it does not make the same one twice running, if another fits or it can make room for one (`tests/foes_fair.test.ts`; a second move that waits for a friend or for something he does is listed there).
- Who swims can neither strike nor roll. Creatures on land leave him alone; those that swim or fly take turns, `SWIM_PAUSE` apart, and keep back between. His echo is fair game.
- A flyer that finds itself over something solid comes out of it before anything else (`comeDown`).
- `left(a, g)` in the code of a creature runs when he leaves the place or fells it far below nothing: give back there what it holds of his.
- What a spell does to a creature with moves is brought up to the pace of his sword, which grows faster with the relics (`hitActor` in `game.ts`).

## How an attack lands

Everything that hurts asks for him and for his echo in one place, `g.harm`: never look only at `g.p`, and never hurt him another way.

- `strikeIn(a, g, m, shapes, once?)` for shapes, `blow(a, g, m, hits, way, once?)` for anything else (`hits` = `touch(a)`, `meets(g, shape)`; `way` = where it pushes). Both do the push, the slowness and the grip of the move as well, but those only to him.
- A blow that lasts more than one frame gets `a.d` as `once`, and `fresh(a.d)` in its first frame: he and the echo are struck once each.
- A thing or a bang without a move calls `g.harm(dmg, from, meets(g, disc(...)), t.d)` itself.
- Aim with `aimX(a, g)`, `aimY(a, g)`, `target(a, g)`: that is the echo when it has gone for the echo. `heroX`, `heroY` only for what is about him alone.

`tests/foes_echo.test.ts` plays every creature that hurts against both.

## Openings

| what | how | who asks |
| --- | --- | --- |
| a coat or a shield does not count now | `open(a, g)` in its code, or `a.d.ajar = g.time + s` | `openNow`, in the moment of the blow |
| a blow counts double | `soft(a, g)` in its code, or `a.d.soft = g.time + s` | `softNow` |

Never set `a.armored` or `a.d.bare` for this: `bare` is only the picture. Ice and a stun do not close what is open, because the state behind it stands still as well.

`pose(a, g)` in the code names the picture outright. `pieces(a, g)` names more pictures to lay beside the body (a pike thrust down, a wall on the floor): they are poses of the same painter. `away`, `hop`, `flee`, `shut`, `dead`, `roll`, `over`, `full` are the special states that are there already; `back(a, g, ux, uy, far, time)` begins `away`.

## Things

A thing he strikes, or fetches with Telekinesis, is his (`t.d.mine`): it hurts him no more, and rolling it is a blow like any other, so a coat turns it. `own: true` in `THINGS` (or `t.d.of`): nobody's coat helps against his own piece. `fetched(t)` lays a thing before him.

## How many hit points

His sword does 2, and half a point more for each relic: 2 in the first forest, 5 in the fortress, 5.5 in the temple and the Veil. Small ones stand 3 to 4 blows, middle ones 5, big ones 6 to 7, from the second dungeon on (in the first, 1 to 3). Those of the open country are counted against the sword of the hour when he meets them first (`WHEN` in `tests/foes_land.test.ts`): 2 blows for the small, 3 or 4 for the middle, 5 or 6 for the big. `tests/foes_engine.test.ts` plays every creature against a hero who only strikes (`bout` in `tests/foes_lab.ts`): it must begin a move, and a middle one two kinds of move, before it falls. Add your place to it.

A `faceShield` one turns in 0.7 s and does not run into doorways; with `fallsIn` its run goes out over a pit.
