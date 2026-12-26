# The music: how to write for it

Everything is text and arithmetic: a piece is notation in a TypeScript file, `engine.ts` plays it, nothing is recorded.
`pieces/woods.ts` is a complete worked example; read it beside this page.

| File | What it is |
|---|---|
| `format.ts` | the notation and the shape of a piece (`Piece`, `Section`, `Part`) |
| `helpers.ts` | `fig` (figures over chords), `pads` (led block chords), `harmony` (second voice), `chord` |
| `motifs.ts` | the family of motifs, `motif()` to write one down, `findMotif()` to find it |
| `instruments.ts` | instruments and drums, level-matched |
| `beds.ts` | ambience: wind, water, birds; `BED_OF` in `catalog.ts` says which piece brings which |
| `catalog.ts` | every id the game asks for, what plays while it is missing, which guardian has which piece |
| `pieces/world.ts`, `story.ts`, `deep.ts` | the three lists of pieces, one per composer |
| `engine.ts`, `synth.ts`, `ambience.ts`, `library.ts` | the player |
| `songs.ts` | the original 17 tracks and the sound effects |

## Adding a piece

1. Make `pieces/<id>.ts` exporting a `Piece` whose `id` is in `catalog.ts`, and list it in your composer's list file. It then replaces the fallback, or the original track of the same id.
2. `npx tsx scripts/music/check.ts <id>`: notes. `npx tsx scripts/music/roll.ts <id> full <dir>`: a picture. `npx tsx scripts/music/render.ts <id> --out <dir>`: sound and measurements.
3. `npx vitest run tests/music_format.test.ts tests/music_engine.test.ts --maxWorkers=1` and `npx tsc --noEmit`.

## Time

`bar` and `beat` are counted in steps, `bpm` in beats. So 4/4 in sixteenths is `beat 4, bar 16`; 3/4 `beat 4, bar 12`; 6/8 with a dotted-quarter beat `beat 6, bar 12`; 5/4 `beat 4, bar 20` with
`strong: [0, 12]`; 7/8 in eighths-as-two-steps `beat 2, bar 14, strong: [0, 4, 8]`. `swing: 0.33` turns pairs of half-beats into long-short (`swingUnit` for other pairs).
A section may have its own `bar`, `beat`, `bpm` and `bpmTo` (an even slowing or hurrying).

## Notation

One string per part and section; tokens are separated by spaces.

| Token | Meaning |
|---|---|
| `c4 f#5 bb3` | a note, one unit long |
| `-` `.` | hold on; rest |
| `x2` | from here on every token is 2 steps long (`x1` at the start of a line) |
| `c4+e4+g4` | a chord |
| `~e5` | glide to e5 without a new attack: `c5 - ~e5 -` |
| `d5/e5` | slide in from d5 |
| `c5!` `c5,` `c5'` | accent; soft; short |
| `e5%` | may be ornamented (about every second pass); on a drum: sometimes left out |
| `v6` | loudness from here on, 1 to 9, 7 is normal |
| `v4>8/2` | grow from 4 to 8 over 2 bars |
| `{c5 d5 e5}:4` | three notes in the space of 4 steps (any number in any space) |
| `[ ... ]*3` | repeat; may be nested |
| `\|` | bar line. It is checked: a wrong bar is an error with its place |
| `=` | the bar before once more |

Drums (`inst: 'drums'`): `k` kick `s` snare `h` hat `o` open hat `t` tom `m` clank `c` crash (the original kit), `b` big low drum, `e` deep thud, `f` `g` frame drum low and edge, `x` shaker, `z` rim click,
`w` `q` wood blocks, `y` small bell, `r` brush, `u` swell, `p` clap, `j` anvil. `k+h` strikes both.

A line shorter than its section repeats to fill it. A list of lines gives each pass its own: first, second, first ... Different list lengths in different parts make the whole come round later.
`fills: { hand: [...] }` replaces the last bar of a part on most passes. `like: 'A'` starts from another section; `null` silences a part. `shift` transposes.
`auto: [{ part: 'air', what: 'vol', at: [[0, 0.2], [4, 1]] }]` draws a curve over the section (`vol`, or `cut` in Hz).

`fig('Bm | E/G#', 'x2 1 3 5 4 5 3', 'b2')`: digits count chord notes upwards from the lowest root at or above `b2` (in a triad 1 root, 2 third, 3 fifth, 4 root ...), `0` is the bass note below. Everything else is copied.

## Form

`form: { intro: ['I'], loop: ['A', 'B', ...] }`. `forms.tail` closes the piece before a rest, and `rest: { after: 2, gap: [14, 26] }` then leaves the place to the birds for so many seconds (danger ends it at once).
Guardians: `role: 'boss'`, `forms.phase2`, `forms.phase3` (taken up on the next bar; put the lift in key or tempo into those sections) and `forms.outro`, one short closing hit with an empty `loop`.
Once-only pieces: put the sections in `intro` and leave `loop: []`.
Aim: 32 to 64 bars, no four bars exactly the same for 90 seconds (`check.ts` tells you).

## Layers

Every part has a `layer` rule; all parts run on one clock and are only faded, on bar lines.

| Word | Sounds |
|---|---|
| `base` (or none) | always. **These parts alone must be good music: they are the calm version** |
| `calm` | only when calm |
| `full` | on the move, and in danger |
| `danger` | when something hunts the hero, and all through a guardian fight |
| `p1` .. `p4` | dungeon progress: some rooms seen; map or compass; its spell; the guardian's key |
| `hush` | in front of the guardian's door, where only parts naming it sound |
| `echo` | while his echo stands: a second voice (only volume changes) |
| `low` | with little health (the player already darkens the whole and thins `full` and `danger`) |

Combine: `p2&!danger`, `full|hush`. Write long notes in layered parts so that they are struck again at least every two bars: a layer that comes in cannot start in the middle of a note.

## Sound

- Instruments are equally loud at `v: 1`. Usual places: melody 1, second melody 0.5 to 0.7, figures 0.4 to 0.65, pads 0.6 to 0.9, bass 0.7 to 0.9.
- **Loudness**: `render.ts` with everything as in the game should say -23 LUFS, give or take 1.5, for `full`; calm 2 to 5 lower, danger 1 to 3 higher; guardians -21.5. Set it with the piece's `v`.
- **Phone**: at most 3 LU quieter without everything below 200 Hz. The `bass` and `pluckbass` carry their own overtones; `chipbass` (a triangle) does not and needs a figure an octave above it.
- **Voices**: 24 at once, and pads and ornaments are the first to go at 16. Aim for 12 on average. `left out` in the report should stay near 0.
- **Places**: bass, kick and melody near the middle, figures and answers at `pan` 0.3 to 0.45 on different sides (the player spreads them 1.4 times wider). Echo `beats` 0.75 to 1.5, less in fast pieces.
- Keep a hole for the melody: figures below it or well above, pads under g4 as a rule.

## Fanfares

`role: 'sting'`, written in C major, with `forms.minor` for minor surroundings; the player moves them into the key of the music and turns that down to `duck`. Under 3 seconds, except for the big ones.
Ids are in `catalog.ts`; while one is missing the plain effect sounds.

## From the game

`src/game/musicDirector.ts` decides what should be heard (`direct()` is pure and tested) and `main.ts` passes it on with `audio.state()`. A scene may use
`audio.cue('sorrow')`, `audio.silence(0)` (0 cuts, echo and all), `audio.release()` and `audio.sting('sting_heart')`. In script files `["music", "sorrow"]` and `["music", "silence"]` do.
`audio.music(id)` still works. A scene that names no music can get some in `src/game/musicScenes.ts`; tracks called `cue_...` start on the cut.

Villages go `calm` when the hero stands still for 8 s, dungeons when nobody hostile is about for 9 s.
`__eoa.audio.now()` in the console tells what plays. `MusicEngine.seek(seconds)` jumps, for the listening page only:
`npx tsx scripts/music/listen.ts <file.html>` builds it, with every piece and every state on buttons. A new piece needs a line in `scripts/music/listen_list.ts`.

An overworld map may carry a property `musicGrid`: one letter per 10 x 9 screen, rows joined by `/` (letters in `musicDirector.ts`). Without it, a map of 16 columns uses the built-in grid of the overworld; any other has none.

## Rules

Every note is ours. No melody, riff or jingle from, or meant to recall, any game, film or song; if something you wrote feels familiar, change it.
Check a tune by its first five or six scale degrees **and** its rhythm, in major and in minor: what is safe in minor may be a carol in major. Mind above all what goes slowly and in three.
Openings to keep away from, because pieces or drafts here have come near them: 5 6 5 3, long short long ("Silent Night"); 3 5 8 7 6 ("Brahms' lullaby"); 5 4 3 1 2 3 ("We Three Kings"); 5 2 3 4 3 2 1 in minor
("Korobeiniki"); 5 1 3 2 1 5 in minor and in three (Hedwig's theme); 3 5 2 in three (a well-known game's lullaby); 3 5 4 3 7 (the first Gymnopedie); 5 2 3 1 (clock chimes).
Nobody here can hear. The tools find wrong notes, mud, clicks and monotony; whether it is beautiful needs a human ear, and we say so.
