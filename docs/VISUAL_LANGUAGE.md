# Show, don't tell: how the game speaks without words

The owner: "it's also not always clear visually what the player should use with regard to spells to clear an obstacle" and
"this stuff needs to be very very very show not tell".

## One look per spell
Every spell has ONE motif, ONE colour and ONE kind of movement. The same three appear in its icon, its projectile/effect, the pedestal it is found on, and
on EVERYTHING it works on, everywhere in the game. Things no spell works on never use them. Shape and movement must carry it even without colour.

| Spell | Colour | What a thing it works on looks like at rest | What it does when hit |
|---|---|---|---|
| Flame | orange | Dry, brittle, burnable: straw-coloured dead thorns with charred tips and a drifting ember. Unlit torch: black soot bowl with a thread of smoke | catches at one side, fire crawls across, ash stays |
| Frost | ice blue-white | Wet, fast or hot: racing water with white foam streaks, small ice floes caught at its edge; hissing steam; iron blades spinning in the floor (no water on them); a pump with water pouring off it | goes white and still, frost creeps over it, cracks show before it thaws |
| Telekinesis | violet | Heavy dark iron-bound block hovering a hair above its own shadow, bobbing slowly, pebbles circling it | is lifted, trails pebbles, thumps down |
| Gale | pale green | Loose and airy: fog that swirls, vanes that creak a little back and forth, ribbons, a slack sail on the raft | is blown the way the hero faces, streaks of wind |
| Lightning | yellow | Copper coil with a spark that twitches and dies; a dead wire runs along the floor from it to what it powers | sparks run ALONG the wire to the door/bridge, which then moves; the wire dims as time runs out |
| Revelation | pink-white | Something not quite there: every few seconds the hidden thing flickers for an instant; footprints or dust that stop in mid-air | fades in fully, edges sparkle, flickers before it goes |
| Blink | cyan | A twin mark on the near and far side of the gap or lattice, pulsing one after the other, near then far | an after-image is left behind at the near mark |
| Echo | night blue and candle ivory | Things for two: a pair of bells, plates that lift again, a stone guard on its rail, a gap in the light with room for one more. On their emblem two figures, one filled and one in outline | the second figure fills in; the bells ring one chord, the way stays open |

- A thing with a timer shows it: it blinks, cracks, dims or slows for the last 2 seconds.
- The wrong spell gets its own small honest answer (steam puff, clank and spark, a wobble), so trying is never silent.
- A cause and its effect are in one view and joined by something visible (wire, channel, groove, matching emblem). If they cannot be, the camera glances there.
- Lines, wires and chains on the floor are one pixel wide and quiet: found by whoever looks for them, never the first thing in a room. Nothing is drawn over pits, water or lava; the line stops at the edge and goes on beyond (`hair` in src/platform/art/spellart.ts).
- Doors show their lock: keyhole; crystal in the frame the same shape as the switch; barred while enemies live; a torch relief for torch doors, lit bit by bit.
- Armored enemies wear the matching weakness: the Husk Sentinel dry, straw-colored bark, the Fountain Bearer a curtain of water, the Ironback plates of iron.
- What a coat of the last places looks like, and what gets through it besides the spell:

| Creature | Its coat | The spell | Without it |
| --- | --- | --- | --- |
| Wall Guard | a piece of castle wall, a hand thick; behind it a man in his shirt | Blink | while the wall lies flat on the floor |
| Column Snake | drums of stone, held together by light | Lightning breaks it apart | when it has thrown both its drums |
| Ruin Tortoise | a shell with a ruin on it | Lightning | - |
| Shield Sentinel | a shield it turns to whoever it goes for, slowly | Echo draws it round | from behind, right after its stride |
| Hourglass Walker | glass and brass on the side it looks | Echo | from behind, or while it turns over |

## Learning a spell without a sentence
The hero touches the glowing tablet and the spell goes into his wand (a short scene in the room that shows what it is: `src/platform/fx/tablet/README.md`); then the wand flares and casts it once BY ITSELF at an example standing in front of it, slowly, while the player watches.
Then the way out of that room is blocked by the same kind of thing. The card shows only the icon, the name and the button.

## Story
A scene is what people DO. Before writing a line, ask whether a look, a step, a pause, a sound or a changed place says it. Then write only what is left.
