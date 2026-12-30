# Special effects: how to make one

The game says what happened; effects listen and draw. An effect never changes
the game. A game with nobody listening (tests, solvers) skips all of this.

    src/game/fx/      the seam: events.ts, feel.ts (hit-stop, slow time, camera), materials.ts, regions.ts
    src/platform/fx/  the drawing: core.ts (Fx), particles, light, ambience, palette, sprites, quality, hooks
    src/platform/fx/effects/*.ts   the effects. A new file here registers itself.

## A small effect

```ts
import { on } from '../core';
import { RAMPS } from '../palette';
import type { Spray } from '../particles';

const BITS: Spray = { ramp: RAMPS.ember, speed: [10, 40], up: [20, 50], grav: 120, life: [14, 26], size: [2, 1] };

on('pickup', (e, fx) => {
  if (!e.kind.startsWith('heart')) return;
  fx.spray(BITS, 6, e.x, e.y);
  fx.light(e.x, e.y, 24, 10, '#ffab8a', 14);
});
```

Look at `effects/strike.ts` and `effects/flame.ts`: they set the bar.

## Rules

- **Read only.** Never write to `g` or an actor. Never call `g.rand()`: use `fx.r()` and `fx.rr(a, b)`. `tests/fx.test.ts` plays the same inputs with and without listeners.
- **Whole pixels, whole colours.** Colours come from ramps (`RAMPS`, or `ramp('#..', ...)`), light to dark. Things thin out by dithering, never by alpha.
- **Play first.** Hero, creatures, shots and danger marks stay readable. Most effects last under half a second. Fire and other tall pictures near the hero pass `yields: true`.
- **Danger has one look**: the red rim of `danger.ts`, on whoever is about to strike and on every enemy shot, next to the game's own marks. No effect may use red rings or red ground shapes.
- **One effect, one meaning.** A creature's weak spell must not look like its resisted one.
- `fx.flash`, `fx.warp`, `fx.split` are for the greatest moments. With "Reduce flashing", flash, warp and haze do nothing, and split is one pixel.
- Hit-stop, slow time and the camera belong to the simulation (`FEEL` in `feel.ts`). Change the numbers there, never from an effect.

## What `fx` can do

Positions are map pixels, times are frames (60 a second). Calls beyond a cap are ignored, so there is no need to check.

| Call | What | Most at once |
|---|---|---|
| `spray(spec, n, x, y, dx, dy)` | particles with height, gravity, bounce, ground contact; `n` is scaled by quality | 480 / 320 / 200 / 110 |
| `play(id, x, y, o)` | a picture made with `defineFx` | 80 |
| `ring(x, y, r0, r1, life, ramp, o)` | a growing ring | 10 / 8 / 5 / 3 |
| `arc(x0, y0, x1, y1, life, ramp, o)` | a crackling line | 10 |
| `trail(at, ramp, length, o)` | a ribbon behind something | 14 |
| `ghost(sprite, frame, x, y, ramp, life, o)` | an after-image | 16 |
| `consume(sprite, frame, x, y, dx, dy, edge, life)` | a sprite eaten away from one side | 8 |
| `decal(id, x, y, life, o)` | a mark on the floor, not on walls or water | 56 / 40 / 28 / 16 |
| `light(x, y, r0, r1, color, life, o)` | light that comes and goes | 24 |
| `recoil(actor, dx, dy, power)` / `jolt(dx, dy, power)` | squash and spring of a creature / the hero | |
| `hide(actor, frames)` | do not draw a find until the effect reveals it (60 frames at most) | |
| `pose(actor, life, how)` / `heroMove(life, how)` | move the body in a way of your own: `how(t)` gives x, y (off its place), w, h (wider, taller), white | |
| `warp`, `split`, `haze` | bend the picture: a shock ring, two colours out of step, heat | 2, 1, 4 |
| `flash(color, amount, life)` | whole picture, at most twice a second | 1 |
| `act(life, step, draw, layer)`, `later(n, fn)` | anything of your own that lasts | 40 |
| `ground(x, y)`, `seen(x, y)`, `heroX`, `heroY`, `calm`, `level` | questions | |

Outside events: `always(fn)` runs once per frame of play, `paint(layer, fn)` draws every picture, `overlay(fn)` draws over the hearts and counters in game pixels.

Layers: `floor` (under everybody), `mid` (over everybody, under tree tops), `over` (above the darkness, for what shines by itself).

Four numbers in the table are the quality steps 3, 2, 1, 0. `quality.ts` goes down a step when the effects take more than 1.6 ms a frame on average, or when pictures keep arriving late, and comes back after a long calm (a step that proves too dear a second time is not tried again). Heat needs step 2, shock rings and the soft glow need step 1; darkness and its pools of light always stay.

## Light

`ambience.ts` holds it all: `AIR` (tint and glow of each region), `MOODS` (day, dawn, evening, night, storm; `setMood(m)`, null = by itself), `TILE_LIGHT` (tiles that shine), and `gather` (torches, creatures, shots, the breach). A new lamp tile needs one entry in `TILE_LIGHT`.

`light.ts` draws it in one of three ways, by how dark the tint is. By day the tint and the pools are laid on as an overlay, so white stays white and black stays black. At night the pools are cut out of the dark. Dark rooms are black but for their pools. A pool is `round`, `floor` (flat on the ground) or `fall` (light falling down a wall from a window). Lava goes in as `banks`: the light runs a little way over the ground beside it. In rooms of a dungeon only what is in the hero's room shines. `Room` is measured in pixels, cells in tiles.

`regionOf(g)` gives the region of the hero (`REGION_IDS`), `regionAtTile` that of any tile, `townOf(g)` the settlement or ''.

## Events

Every event has `x, y`, a direction `dx, dy` (0, 0 = none), `power` (1 = ordinary strike, 3 = the greatest), `mat` (material), `kind`, `who` (hero, dog, foe, thing) and often `actor`. `tx, ty` and `path` only where noted.

| Event | When | `kind` |
|---|---|---|
| swing | the wand is swung (power 0.5: met nothing) | |
| hit / resist | a creature is hurt / shrugs it off | spell id, `melee` or `ranged` |
| tap | the wand meets a wall or thing | `melee` or `ranged` |
| kill / bossdown | a creature / guardian has fallen | enemy or boss kind |
| hurt / die / graze / heal | hero hurt; out of hearts; rolled through a blow; hearts back | hearts left (hurt, heal) |
| parry / deny | a shot turned back; a spell not ready | shot kind; spell id or '' |
| step | hero, dog or creature; `mat` = the floor | `walk`, `swim` or '' |
| dodge / dodgeend, swim / dry, fall / land | as named; `mat` = the floor | |
| hop / hopland | over a ledge (`tx, ty` = landing) | |
| splash | sinking; carried off by a current | `sink`, `current` |
| cast | a spell leaves the wand (`tx, ty` = its reach, `path` = jumps of the lightning) | spell id |
| fizzle / blink | a blink with nowhere to go / a blink (`tx, ty`) | spell id |
| shoot / shotend | a shot, of the hero or a foe | shot kind |
| reveal / revealend | Revelation begins, ends | `revelation` |
| echo_hurt | something has hurt his echo (`dx, dy` = the way of the blow, `power` = half-hearts) | how worn it is now, `0` to `3` |
| echo_cast / echo_strike / echo_gone | his echo stands; strikes with him (`actor`, `tx, ty` when both met the same thing); is gone (`tx, ty` = the hero) | way it faces; way it faces; why: `recast`, `left`, `ground`, `gate`, `broken`, `spent`; `copy` (one of the Choirmaster's) |
| guard_look | a statue on a rail turns to another (`kind` echo or hero, `tx`/`ty` = whom it watches now) | the statue |
| echo_pair | he and his echo have broken a guard in one strike (`actor` = whose) | the guardian |
| bell | a bell was struck | `one`, `chord`, `hood`, `tick` |
| way_kept | a way stays open for good | `patch`, `door` |
| freeze / thaw, burn / burnout, stun | state of a creature or thing | actor type (freeze, thaw) |
| ice / melt | a tile of water freezes, thaws | `frost` |
| act | a creature or guardian changes what it does | its new state |
| slam / wake / phase / cue | heavy landing; guardian wakes; its next phase; a sound it made | wake: boss id; phase: number; cue: sound id |
| ignite / douse, press / release, power / unpower, lift / thump | torches; switches and plates; coils and turbines; blocks and rafts | actor type |
| push, sink | hands laid on a block (`gives`, `stuck`, `heavy`); a block going home through the floor (`down`, `up`) | see column 2 |
| feel | a hand on a thing that is shut or waits (`need` = the spell or key it wants) | actor type; `raft` = he steps aboard |
| wire | current runs (`path` = its points) | `cable`, `wire`, `chain`; `line` = the light of a plate, crystal, torch or wind wheel |
| unlock, open / shut | a key turns; a door moves | lock: `key`, `boss`, ... |
| clear | a barrier gives way (`tx, ty` = tile touched, power 2 = several tiles) | the spell that did it, or `brush` |
| wrong / took / lure | wrong spell on a thing (`need` = the right one); right one; a thing that asks for a spell | spell id |
| bare | a creature loses its cover | spell id |
| appear / vanish | things and patches of ground that come and go | actor type, `patch` |
| crash, dig, rustle | falling floor; the dog digs; leaves move | |
| drop / pickup / chest / grant | finds | item |
| crowns / choose | purse changes; another spell in hand | amount with sign; spell id |
| sealed / unseal | the seal of a stone throws the hero back or a shot rings off it (power under 1); it breaks | dungeon |
| relic | the wand takes the stone in (`tx, ty` = the stone) | dungeon |
| tabletcharge / tabletwake / tabletdull | the light leaves the fallen miniboss (`tx, ty` = the foot of the tablet); its sign is full; a hand on a cold one (`actor` = the tablet) | spell id |
| tabletgift / tabletspent / tabletgive | a tablet is touched and gives its spell (`x, y` = the sign, `tx, ty` = the hero; the scenes: `tablet/README.md`); it cracks; the spell goes from the wand to its card | spell id |
| gateway | a gateway is shut for good: this frame, where its seal hung | dungeon |
| wayring / wayout / wayin | the ring in the floor wakes; the hero is lifted out; he is set down at the front door | dungeon |
| breach / waystone | the breach grows; a waystone wakes | stage; |
| enter / room | another map / room | region id; room id |

Good to know:

- To replace the plain hit or death of a spell, add its id to `OWN_HITS` / `OWN_KILLS` and use `spellOf(g)` in your `kill` handler (see flame.ts). If the body takes a while to go, call `lasting(e, frames)`, and what it drops is shown only then.
- `g.pop` with a kind that starts with `~` is a mote of the old picture that an effect now replaces. It is still made, so that the game's dice fall the same, but drawn only with effects off.
- What burns, melts or breaks in the way is drawn by the game (`src/platform/gates.ts`), tile by tile. Add light and motes, not a second picture.
- A new event: add its name in `events.ts`. Prefer `watch()`, which compares frames, to a new `g.emit` in the game.

## The living world

`world/tables.ts` has one line per region: how the wind blows, what drifts in the air, who flies, how often it rains. `ambience.ts` has the tint and the light. The hour follows the time played (`byItself`): day, then evening, never night. `setMood` overrides it. In the preview, `setRain`, `setSandstorm` and `gustIn` call for weather. Whoever looks for creatures in the picture asks `nearby(g)` in `world/scan.ts`, not all of `g.actors`.

## Looking and measuring

    node scripts/fxstrip.mjs <out dir> strike,flame        every 2nd frame at 4x, before and after
    node scripts/fxstrip.mjs <out dir> all rows=after scale=2 full=1
    node scripts/fxstress.mjs                              ms per frame at 4x slowdown, at each step of quality
    node scripts/fxstress.mjs flame_kill

`fight_*` scenes are whole fights against a crowd or a guardian (`combat/crowds.ts`): look at them after any change to see whether danger still stands out.

Scenes are in `scenes.ts`: an arena with any floor and creature, or `map: { id, spawn, at }` for a place in the real game. `npm run dev` and `/fxcheck.html` show them in the browser.
