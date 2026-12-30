# The cinema

Plays cutscenes: large pictures ("shots") and the field, on one clock with the sound.

| Where | What |
|---|---|
| `src/platform/art/shots/*.ts` | Shots. A file that exports `SHOTS` is picked up by itself. |
| `src/content/scenes/*.ts` (or `.json`) | Scenes. A file whose default export is a scene, or a list of them, is picked up by itself. |
| `shots/kit.ts`, `shots/shot.ts` | The drawing kit; the format of a shot. |
| `shots/lake.ts`, `shots/eye.ts` | The two finished samples. Read these first. |
| `src/content/scenes/samples.ts` | Three sample scenes. |

## See it

No browser needed (run from the project folder):

```
node src/game/cinema/preview/film.mjs list
node src/game/cinema/preview/film.mjs shot a1_lake --state predawn --at 0,2,4     contact sheet at 4x
node src/game/cinema/preview/film.mjs shot a1_lake --watch                        draws again on every save
node src/game/cinema/preview/film.mjs scene sample_dawn                           sheet, sound log, light meter
node src/game/cinema/preview/film.mjs scene sample_dawn --calm                    with "reduce flashes" on
node src/game/cinema/preview/film.mjs script '[["bars"],["emote","player","!"],["wait",1]]'
node src/game/cinema/preview/film.mjs record sample_dawn --fps 30                 frames, and .mp4 if ffmpeg is there
```

More options (`--out`, `--zoom`, `--map`, `--spawn`, `--set key=value`) are listed at the top of `film.mjs`.
With sound: `npx vite`, then `/src/game/cinema/preview/preview.html?show=sample_dawn` (`&state=`, `&t=` seconds, `&calm=1`).

## A shot

```ts
export const SHOTS: readonly Shot[] = [{
  id: 'b5_wand', size: [176, 152], ground: '#101a3a',
  layers: [
    { name: 'sky', paint: (p) => p.blend(0, 0, 176, 60, RAMPS.lakeDawn), push: [2, 0] },
    { name: 'grass', paint: (p, f) => ..., frames: 3, fps: 2, order: [0, 1, 2, 1], push: [8, 0] },
    { name: 'sparks', live: (b, e) => b.motes(12, 7, 3, (k, dice) => ({ x: dice(1) * 160, y: 100 - k * 60, color: '#8ab4ff' })) },
  ],
  states: { plain: {}, lit: { lit: true } },
}];
```

The screen is 160 x 144. Lines cover y 96 to 144: keep faces and anything that matters above y 92. Make layers a little
larger than the screen so that they can move; without `at` they are centred.

A layer:

- `paint(p, f, look)` paints drawing `f` on a `Sheet`. It runs **once** for each drawing and each value of the
  settings named in `by` (default `['state']`). If a layer reads any other setting, name it in `by`, or the old picture stays.
- `frames`, `fps`, `order` make a loop; or `frame: (e) => n` picks the drawing. `stage(t, 1, 1.5, 2)` counts the steps passed.
- `push: [x, y]` pixels over the whole picture, eased, still at both ends. Near layers move most: that is the depth.
  `drift` is pixels a second, `move: (e) => [x, y]` anything else, `wrap: true` a strip that goes round.
- `show` hides it, or with 0 to 1 dissolves it in dots. `mask: (e) => oval(80, 70, 40, 30)` cuts it to a shape
  (`oval`, `circle`, `box`, `leftOf`, or any `(y) => [from, to]`), `soft` rows of dots along its edge.
- `wave` slides its rows: heat, reflections.
- `live: (b, e)` instead of `paint` draws every frame with a few rectangles: `rect`, `px`, `pool` (light in dots), `motes`.

The moment `e`: `t` (the picture's clock, waits while a line is read), `k` (0 to 1 over the picture, eased), `loop` (never
waits: use it for water and breath), `calm` ("reduce flashes": no trembling), `look`, `since('key')` (seconds since a
`look` cue changed it), `choice` (the option highlighted, or -1). Never use `Math.random` or keep anything between frames;
use `hash` or `dice`. Contact sheets rely on it.

The kit, all on whole pixels: `blob` (smooth closed shape), `stroke` (line that swells and thins), `curve` (clean 1 px line),
`poly`, `ell`, `rect`, `line`; `blend` (dithered sky), `glow`, `water`, `cloud`, `grass`, `fur`, `cloth`, `hatch`; `rim` (light along
edges), `silhouette`, `inside` (paint only over what is there), `lay` (one sheet on another), `tidy` (stray pixels), `tint`, `grade`.
`RAMPS` has the colours of the storyboard and the cast, dark to light, `GRADES` the lights; `graded` and `gradedRamp` turn a
colour or a ramp into one. The cast's faces are in `cast.ts`.

What makes it good: one idea in a picture; three planes, near, middle, far; the darkest dark and the lightest light meet at
the one place to look; big quiet areas; dots only between neighbours on a ramp; still for a breath before anything moves.
Look at the sheet at 4x and small. Aim for under 20 drawings a shot and under 150 ms for all of them.

## A scene

```ts
const scenes: SceneDef[] = [{
  id: 'soul',
  beats: [
    { shot: 'b7_soul', for: 6, in: 'dissolve', look: { state: 'first' }, cues: [[0, 'music', 'cue_soul'], [3.5, 'say', 'Oswin', 'Forgive me.']] },
    { black: true, for: 2, in: 'black', inFor: 0.4, cues: [[1, 'sfx', 'heartbeat']] },
    { field: true, for: 4, cues: [[0, 'close', 'dog'], [0.5, 'pose', 'dog', 'tumble']] },
  ],
  end: [['set', 'soul_seen']],
}];
export default scenes;
```

- A beat is `shot`, `field` or `black`, with a length in seconds. `keep: true` lets the same shot go on where it was.
- `in`: `cut` (default), `hard` (a cut that hits), `dissolve`, `black`, `white`, `iris`, `wipe`; `inFor` seconds. `out` on the scene is how the field comes back.
- A cue is `[seconds into the beat, word, ...]`. `cues` on the scene count from its start, for sound across the cuts.
- `say` stops the clock until the line has been read. Everything else, music too, is on the clock, so put a sting after a line, not across it.
- `hold: true` keeps the last picture up while the script goes on, e.g. with a `["choice"]`; `["shot"]` takes it down.

Words for the picture: `say who text`, `caption text seconds`, `words "TWO|LINES" y seconds` (large), `look key value`, `sfx id`, `music id`,
`bed id` (`amb_lake`, `amb_wind`, `amb_hush`; no id stops it), `voice name false` (one voice of the bed falls silent).

Words for the field, in scenes and as steps of any script. People are `player`, `dog` or an actor's id; places are `tx, ty` or `"@mark:dx:dy"`.
(After an `"@mark"` old scripts have an unused `0`; here it can be left out.) The people of the opening stand at the places in
`shore.ts`: when the map's marks move, change its one number. The id `bowl` picks the ground (grass, sand, marsh) by itself.

| Word | |
|---|---|
| `spawn id look place facing`, `prop id sprite place [floor]`, `remove id`, `hide id`, `show id` | |
| `go id place speed`, `fly id place speed`, `place id place facing`, `face id facing` | walking does not wait: follow with `["wait", s]` in a script |
| `pose id name frames-a-second` | a pose nobody has drawn becomes the nearest one, or the plain figure; `pose id ""` ends it |
| `emote id sign seconds` | `!` `?` `...` `heart` `anger` `sweat` `note` `sleep` `sad` |
| `bars [off]`, `close id id ...`, `wide` | field beats have bars by themselves; `close` is exactly 2x |
| `camera to place s`, `follow id s`, `nudge dx dy s`, `hold`, `home s`, `free` | eased |
| `light name s`, `lamp id radius` | `day dawn morning violet soul veil evening night dark`; `dark` leaves only the lamps |
| `puff kind at n colour`, `air kind n-a-second colour`, `air off` | `dust leaves petals embers motes snow rain drops` and others in `MOTES` |
| `freeze s`, `slow factor s`, `shake s`, `white`, `iris out/in s at` | they hold the field, never the scene's clock |

In a script: `["scene", "soul"]` plays a scene and goes on; `["shot", id, key, value, ...]` puts one picture up. All of it clears
itself when the script is over.

### Leaving a scene

A scene ends in the same state whether it was watched, skipped (Pause twice) or run in a test: everyone goes back to where it
found them, all field cues are then carried out in full, then `end` runs. So **the field cues must be complete**: if someone
has gone by the end, say `remove`. Flags, gifts and `tp` belong in `end`. In tests a scene takes no time; its lines still come.

### Light

At most two large changes of light in any second. `checkScene` counts the cuts, the `scene` command measures the picture, and
`white` will not come twice in half a second. With "reduce flashes" on, white and shaking are left out, hard cuts become short
dissolves and fast loops slow down; in `live` layers look at `e.calm`.

## A guardian's entrance

Draw a shot called `guardian:<boss id>`, with `accent` for the rule over its name. That is all: the first time in each visit that
the guardian sees the hero, a band of the picture (rows 32 to 108; two seconds; any button ends it) crosses the screen while
the fight holds still. Movement at 0.5 s, name at 0.7 s. A sound called `guardian_<boss id>` in `CINEMA_SFX` is played with it.

## Before the title, and behind the credits

`game.cinema.start(game, id, true)` plays a scene outside the game; any button ends it. With `hold: true` its last picture stays
behind the title menu. `title.ts` does this with `opening_dawn`, once for each load of the page; after that the picture is simply
there. It also darkens the last picture of an ending behind the credits. `filmBackdrop(out, game, wallTime, dim)` in `shots/view.ts` paints what is held behind any other screen.
