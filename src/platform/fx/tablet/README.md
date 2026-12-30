# The gifts of the tablets

Every dungeon has one large old tablet in the room of its miniboss. When the miniboss falls, its light runs into the tablet; when the hero touches it, it gives him the spell in a scene of 3 to 5 seconds in the room itself, without a word, that shows what the spell IS.

| File | What it is |
|---|---|
| `src/game/tablet.ts` | The stone in the game: its states, the way of the light, the touch, the script of the gift |
| `src/game/gifts/<spell>.ts` | The gift of one spell: its times, its sounds, what it does to the room for good. (`gift.ts`: what the fields mean; `voices.ts`: what sounds are made of; `../tabletgift.ts` collects them) |
| `src/game/cinema/sound_tablet.ts` | The sounds all stones share: the knock, the charge, the hum, waking (`tablet_*`), folding, into the wand (`gift_fold`, `gift_into_<spell>`) |
| `src/platform/art/tablet.ts`, `tabletsign.ts` | The eight stones and their signs |
| `stage.ts` | The frame: `Stage` (time, places, things of the room) and `cinematic(id, {...})` |
| `stone.ts` | What all stones do: the light on its way, waking, waiting, a cold knock, cracking |
| `tools.ts` | What all gifts share: `foldIn` (threads into the wand) and `given` (it is in) |
| `<spell>.ts` | The gift of each. (`echolight.ts`: the figures of light of Echo) |

## Making one

A spell has two files, `src/game/gifts/<spell>.ts` and `src/platform/fx/tablet/<spell>.ts`. Nothing else has to be touched, so several can be made side by side.

1. **Say in one line what the spell is**, and find the three pictures for it: how it breaks out of the stone (`out` to `show`), what it does round him and to the room (`show` to `fold`), how it goes into the wand (`fold` to `into`).
2. **Times**: in `src/game/gifts/<spell>.ts`. `out < show < fold < into < end`, all in seconds; `end` between 3 and 5. Moments of your own go into `marks`.
3. **Sounds**: write them into `voices` of the same file (ids begin with `gift_<spell>`) and put `[second, id]` into `sounds`. They are played by the script, not by the picture, so they are silent when the scene is skipped.
4. **The room**: what really changes and stays (a lamp that burns from now on) goes into `room: [[second, (g, tablet) => ...]]` of the same file. It is done also when the scene is skipped, and must be saved by a flag. Anything only seen belongs in the cinematic.
5. **The picture**: in `src/platform/fx/tablet/<spell>.ts` goes `cinematic('<spell>', { ... })`. (Pictures of its own are defined as `gift:<spell>...`.)
   - `begin(s, fx)`: once; choose the things that take part (`s.lamps`, `s.all(/moss|fern/)`, nearest first).
   - `step(s, fx)`: every frame. `s.hit('out')` is true in exactly one frame, `s.hit('out', 12)` twelve frames later; `s.during('show', 'fold')`; `s.part('fold', 'into')` runs from 0 to 1; `s.every(4)`.
   - `floor`, `mid`, `over`: pictures of its own, drawn from `s.t` alone. `over` is above the dusk: for what shines.
   - Call `foldIn(s, fx)` from `fold` to `into`, and `given(s, fx)` at `into`: every spell ends the same way.
   - Whatever you paint over the sign ends with `spent(s)`; for every light use `glow(s, fx, ...)`, never `fx.light`: it ends with the scene, also when that is skipped or cut off.
   - The light of the room: `dusk` for the whole scene; from `step`, `setHush(tint, sign, cut)` (../ambience.ts) changes it: `sign` is how much of the stone's own light is left, `cut` changes it at once (lightning.ts). `given(s, fx, { flash: false, light })` for a scene that is dark or colorless at `into` (revelation.ts).
   - Places: `s.sign`, `s.foot`, `s.hero` (his feet), `s.tip` (the wand he holds up), `s.cut(cell)` (a cell of the sign on the map).
   - Ready-made in `fx` (../core.ts): `heroMove(life, how)` lifts, turns, stretches or whitens the hero; `fx.gone = fx.now + 2`, set anew in every frame, leaves him out (for a stand-in of your own); `ghost(...)` afterimages; `hide(actor, frames)` and `pose(actor, life, how)` for things of the room (tiles cannot be hidden: draw over them, or a copy beside them); `warp`, `split`, `haze` bend the picture. The other files of ../spells and ../combat show how each spell looks when it is cast: use the same shapes.
   - The pose `hold` (the wand up, he looks at us) lasts from `fold` until the words of the card are read. After `end` there is no second climax: the picture of the spell goes out of the tip of the wand into its card (`tabletgive`, stone.ts). `s.tip` can be moved by a scene that moves him.
6. **Look at it** frame by frame in its own room, at 1x and 4x, with "Reduce flashing" on and off, and on a phone.

## Rules

- No clock of its own. Everything comes from `s.t`, or the scene cannot be skipped cleanly. (`fx.later` only for the last motes.)
- It must be as clear with "Reduce flashing" on: `s.calm` takes blinking away, never the event itself. `fx.flash`, `fx.haze` and `fx.warp` look at the setting by themselves. (`fx.jolt` moves only the hero, never the picture.)
- It may not write to the game, and never asks `g.rand()`.
- He stands two cells in front of the stone and lifts the wand from `fold` on. Keep his face and the wand free.
- Nothing red on the floor and no red ring closing on him: that is the sign of danger.
- It must stay smaller than the end of a dungeon: no shaking of the whole picture, no white screen, no camera work.
- Cost: pictures larger than a few cells are painted once (`defineFx`), at most 40 acts and 24 lights at a time, no more than 0.5 ms a frame on a phone.
