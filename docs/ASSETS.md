# Assets, sources and licenses

**Short version: the game ships no asset files and no third-party assets.** Every picture
is drawn by program code when the game starts, every sound is synthesized by program code
while it plays, and the font is a table of dots in the code. The only outside software is
development tooling that is not part of the published game.

## What was checked, and how

The list of files tracked by git was scanned by file type on the day this was written:

| File type | Count | What they are |
|---|---:|---|
| `.ts` | 118 | program code (game, editor, map generators, tests) |
| `.json` | 111 | maps (`public/maps/`), content tables (`src/content/`), `package.json`, `package-lock.json`, `tsconfig.json` |
| `.md` | 5 | documentation |
| `.html` | 3 | `index.html` (game), `editor.html` (editor), `artcheck.html` (art preview for developers) |
| `.css` | 2 | page styling for the game and the editor |
| `.yml` | 1 | the GitHub Actions workflow |
| `.gitignore` | 1 | |

(New files not yet committed at that moment were of the same kinds: `.ts` and `.md`.)

A search of the whole project folder, leaving out `node_modules/`, for
`png jpg gif svg ico webp wav mp3 ogg ttf otf woff woff2` files found **none**. There is no
`assets` source folder; the `assets` folder that appears inside `dist/` after a build
contains only the bundled JavaScript and CSS produced from the code above.

The pages do not load anything from other websites: no web fonts, no analytics, no
libraries from a CDN. (To re-check: search `index.html`, `editor.html` and the `.css`
files for `http`.)

## Pictures

| Category | How it is made | Files |
|---|---|---|
| Map tiles (2661 tile ids: ground, water, floors, dungeon themes, nature, structures, buildings, furniture, foreground; 2072 of them are single cells of larger pictures) | Painted pixel by pixel by small drawing routines, some with 2-frame animation. The list of tile ids and what terrain each implies is separate from the painting. | Ids: `src/core/tileset.ts`. Painters: see "The map outdoors" below; rooms and dungeons: `src/platform/art/tiles_dungeon.ts`, `tiles_buildings.ts`. |
| The hero, townspeople, Sylvans, Cairnfolk, Veil folk, Oswin, Vaelkor (walking figures) | One drawing routine per species; each character is that routine plus a "look" (skin, hair, coat, legs, hat colors). | Routines: `src/platform/art/creatures.ts`. Looks: `src/content/looks/*.json`. |
| The dog | One small mongrel in every picture: tan coat, cream muzzle, chest, paws and tail tip, red collar with a yellow tag; his right ear is tan and stands, his left ear is dark and hangs, and he is never mirrored. Small: 24 x 20 a frame, paws on row 18, four facings (trot and run of 8 frames, all poses of the scripts, and three pictures half way between poses). `dogview.ts` decides which picture shows and where, for him and for his reflection. `dog:face` (20 x 20) is his face beside his words, with seven moods. The large pictures take their head from `shots/d_dog.ts` and their colors from the same palette. | `src/platform/art/dog.ts`, `src/platform/art/dogface.ts`, `src/platform/dogview.ts`, `src/platform/art/shots/d_dog.ts` |
| Small animals, the thorns of the breach, the blanket | Painted by drawing routines, 2 to 5 frames each. | `src/platform/art/critters.ts` |
| Sheep, hens, ducks | Painted from three sides (left is right turned over), 9 or more poses each: standing, four steps, eating, chewing, looking, a fright. | `src/platform/art/flock.ts`, `src/platform/art/fowl.ts` |
| Seals, gulls, herons, hens that sit | One painter per animal, one picture per small act. | `src/platform/art/perched.ts` |
| The sails of the windmill | Drawn anew at every angle, not a turned picture, so that they stay crisp and keep their length. One of the four is missing on purpose. | `src/platform/art/mill.ts` |
| Washing, flags, ribbons, gears, the winding wheel, fires, embers | The moving part only, in as many pictures as it needs; the tile holds the still part (`<id>~still`). | `src/platform/art/stirring.ts` |
| Ordinary creatures | Each has a painter of its own with named poses (rest, warning, attack, hurt and more); so has everything they throw or leave. | Painters: `src/platform/art/foes/<place>.ts`, helpers in `kit.ts`. Which pose when: `poses` and `moves` in `src/content/enemies/*.json`. |
| A few creatures without moves (echoes, copies, leftovers) | A body shape and three colors. | Shapes: `src/platform/art/creatures.ts`. Colors: `src/content/enemies/*.json`. |
| Bosses and minibosses (23) | **ASCII sprites**: each picture is typed as rows of letters in the boss's own file, one letter per pixel, with a small color key. | `src/game/bosses/*.ts` (look for `defineSprite`); the mechanism is `src/game/sprites.ts`. |
| The eight tablets of the dungeons and their signs | One stone per dungeon in its own material, asleep, charged and spent; the sign is a grid of cells that light up, dim and crack one by one. The scenes in which they give their spell are painted by code as well. | `src/platform/art/tablet.ts`, `src/platform/art/tabletsign.ts`, `src/platform/fx/tablet/` |
| Objects, items, icons, hearts, projectiles, effects, the title emblem (62 sprites) | Painted by drawing routines. | `src/platform/art/objects.ts` |
| World map and dungeon map | Drawn at run time from the map data and a short color list stored with the overworld map. | `src/platform/render.ts`, `src/game/ui.ts` |
| Menus, text boxes, HUD | Rectangles and the pixel font, drawn at run time. | `src/game/ui.ts`, `src/platform/render.ts` |

Shared drawing helpers (pixel grid, outline, mirror, color mixing): `src/platform/art/draw.ts`.
The piece that turns an id into a cached picture: `src/platform/art.ts`.

### The map outdoors

A cell of the overworld is seldom one fixed picture. The renderer (`src/platform/renderer.ts`) asks these files, in
`src/platform/art/`, what the cell looks like among its neighbors. Each result is painted once and kept.

| File | What it paints |
|---|---|
| `terrain.ts` | grounds and their borders, shores, rock (tops, faces, rims), chasms, shade |
| `water.ts` | fast water, waterfalls, frozen falls, lava falls |
| `trees.ts` | trees as whole pictures: kind, height and side step from the place |
| `joined.ts` | what runs on from cell to cell: decks, bridges, fences, walls, ledges (an open end dies away; one that meets rock goes on to its outline, see `stepBeside` in `terrain.ts`), stairs, rails, roofs |
| `props.ts` | small things, several looks each, matched to the ground they lie on |
| `openings.ts`, `fronts.ts` | cave mouths and boarded doors; the fronts of the dungeons |
| `growth.ts`, `scars.ts` | hedges, bracken and driftwood that a spell removes; the stains and cracks a gateway leaves in the ground |
| `echoart.ts` | the echo and the ring around it, bells, the statue on its rail, the shield, the lines of the bells |
| `landmarks.ts`, `outdoors.ts`, `overworld.ts` and one or two files per region | the large pictures and the things made for one place |
| `places.ts`, `placesdungeon.ts`, `placestown.ts` | what a place shows of its story: painted whole, cut into the tiles `<id>_<column><row>`. The cells of each are in `src/core/placepics.ts`; `placePic(id)` says which tile goes on which layer. States are pictures of the same cells, so a `patch` can put one in the place of the other |
| `mainthings.ts` | what the story leaves lying about and people carry: buckets, bowls, benches, the bells, the things in the ruins |
| `../letter.ts` | a sheet of paper with a letter on it (the words are the script's or the item's) |
| `tiles.ts` | the plain tile of each id: the start for the files above, and what the editor's palette shows |

Rules for new pictures:

- One light, from the top left. Shade falls to the lower right, shorter than the thing is high.
- Each region keeps its colors; a new picture takes them from its region's file.
- A closed dark line around things that stand; none around what lies flat on the ground.
- One painter per id. The files are loaded in the order given in `src/platform/art.ts`; a second painter for the same id
  would silently replace the first.
- Pictures larger than a cell are painted whole and cut: `<name>_<column><row>`.
- Look at the result with `npx tsx scripts/preview.ts <screen ids>`, together with the neighboring screens, and with
  `--after=restored.d01` for the changed world.

### The sickness of the open gateways

As long as the gateway of a dungeon is open, dark roots grow over its rooms and over the land round its door. When it is
shut they die. It is a picture and nothing else, painted by `src/platform/rot/`: it reads the maps and the flags
`restored.d0N` and changes nothing in the game. No map holds any of it.

| File | What it does |
|---|---|
| `land.ts` | where it may grow, what it must leave alone, and how sick each room is (doors to the gateway, over all floors) |
| `net.ts` | one net of roots for a whole map, thicker toward the gateway |
| `paint.ts`, `broken.ts` | one screen of it in pixels, the slow beat in it, the dying |
| `flora.ts`, `nests.ts` | sick trees and plants; pods and eyes |
| `strains.ts` | what each dungeon makes of it: skin, growths, colors, haze, and the plants that come up afterward |
| `index.ts` | when what is painted, the dying, haze and motes |

Rules:

- To change how it looks at one dungeon, change its entry in `STRAINS` (`strains.ts`), nothing else. The violet, magenta
  and black (`INK`) and the shape of the roots are the same everywhere.
- A new object on a map that is read, used, pushed, lit or hit must be known to `land.ts`: anything placed as an entity is
  left free by itself; a mere tile with a meaning goes into `DEAR_OBJECT`. `tests/rot.test.ts` checks every map.
- It never looks like something to act on: nothing on a floor as bright as a shot or an item, no solid-looking arms on a
  floor or on a wall that stands free, no haze on screens with purple fog or during a fight with a guardian.
- Where it is cut off it runs to a point; a short piece that leads nowhere is left out.
- The first village and the first shore stay clean. In other villages a finger crosses the edge at most.
- Out of doors a screen dies when the hero sees it, never under a fade or a painted scene, and for each gateway by itself.
- All work is cut into small steps (generators with `yield`). Keep it so: no step above a millisecond on a desktop machine.
- Look at it in the built game with `node scripts/rotshots.mjs <folder> E4,d01_f1/r2_3` (the head of the file lists the
  options: `off=1` without it, `shut=d01` the dying, `take=N` the whole closing, `slow=4` a slow phone).

To look at all the art at once, run `npm run dev` and open `/artcheck.html` (a developer
preview; it is not included in the published build).

Colors: the design document lists a representative palette per region; the tile painters
use colors in that spirit. They are plain color codes in the files above.

## Font

A 3 x 5 pixel font, capitals, digits and punctuation, written as rows of 0 and 1 in
`src/platform/pixelFont.ts`. It was made for this project. No font file is loaded.

The on-screen touch buttons and the whole map editor are ordinary web page elements and
use whatever standard font the device has (`system-ui`); no font is shipped for them.

## Music and sound

| Category | How it is made | Files |
|---|---|---|
| Music: 17 tracks (title, field, town, cave, generic dungeon, one per dungeon d01-d08, boss, final boss, Veil, ending) | Each tune is written as short strings of note names (for example `c4 e4 g4 -`) for a lead, a harmony, a bass and a drum channel. A small built-in sequencer plays them with the browser's Web Audio oscillators. | Tunes and notation: `src/platform/audio/songs.ts`. Player: `src/platform/audio.ts`. |
| Sound effects: 55 | Each effect is a recipe of one or more layers: a waveform or noise, a pitch slide, and a volume envelope. | Recipes: `SFX` in `src/platform/audio/songs.ts`. Player: `src/platform/audio.ts`. |

All tunes and effects were written for this project (the file says so above the track
list). No recordings or samples are used; the only "sample" is one second of random noise
that the code generates for itself.

## Maps and writing

- Maps: produced by the programs in `content-src/` (and editable in the editor); stored in
  `public/maps/`. The overworld follows the region grid in the design document.
- Story, dialogue, names of characters, quests, items and rings: written for this project;
  stored in `src/content/`. Names fixed by the design document (Aldermere, Oswin, Vaelkor,
  the names of the dungeons and towns) come from the owner's design.

## Outside software (development tools only)

These are listed under `devDependencies` in `package.json`. They are needed to build and
test the project and are downloaded by `npm install`. **None of their code is part of the
game that players load** - the game has no runtime dependencies. Versions and licenses
were read from each package's own `package.json` in `node_modules/`.

| Package | Installed version | License | Used for |
|---|---|---|---|
| `vite` | 8.4.6 | MIT | development server and building the site into `dist/` |
| `typescript` | 7.1.2 | Apache-2.0 | checking the code for type errors |
| `vitest` | 5.1.2 | MIT | running the automatic tests |
| `tsx` | 4.23.16 | MIT | running the map generators and `scripts/manifest.ts` |
| `@types/node` | 26.6.12 | MIT | type information for the build scripts |

These tools bring further packages of their own (115 entries in `package-lock.json` in
total). Those were **not** audited one by one for this document; they are likewise
development-only. If a full license report is ever needed, a tool such as
`npx license-checker` can produce one from `node_modules/`.

The automatic publishing workflow uses GitHub's own actions (`actions/checkout`,
`actions/setup-node`, `actions/upload-pages-artifact`, `actions/deploy-pages`), which run
on GitHub's servers and add nothing to the game.

Some development checks were run with Playwright (a browser automation tool) installed
outside this project; it is not a dependency of the repository.

## License of the game itself

The repository contains **no LICENSE file**, and `package.json` marks the project as
`"private": true`. No license has been chosen for the game's code, art, music or text, so
by default all rights remain with the owner. The title and the names in the game are
working names that the design document says have not been cleared for commercial use.

*The Legend of Zelda: Link's Awakening DX* is named in the design as a reference for scale
and feel only. Nothing in this repository was copied from it or from any other game.
