# What the player knows (read with docs/WRITING.md; where they disagree, this file wins)

The owner's words: "the wording of things is just still not sounding right. text just assumes things the player should know but has no reason to
know. the opening sequence especially is just extremely weak."

The last rewrite made every sentence plain, but (a) nobody asked what the player knows when they read it, and (b) it went flat: people state facts
AT the player in tidy, complete, uncontracted sentences ("It is green and whole.") and never talk TO each other.

The owner also said: "don't even worry about what the design says. at this point we have to make a production ready experience for the masses."
So docs/design is no longer the authority on story or wording. A stranger's first playthrough is. Simplify freely; keep mechanics, ids and flags.

## 0. Every made-up word, where it is shown and who explains it

As few as possible. If a word isn't here, it isn't in the game. (tests/banned_words reads every text.)

| Word | First seen | First explained | By |
|---|---|---|---|
| gateway | the light at the lake | after the first fight: "They're called gateways." | Oswin |
| the stone, the stones | the first ruin | after the first fight: "You take out the stone, and it shuts." What they are: memory 2. Whose: four stones | Oswin, Finn |
| the wand | the shore | by using it; "It never did that for me." | Oswin |
| tablet | the first ruin | never named on screen but in goals ("the glowing tablet") | Halvenne |
| Vaelkor | the shore (label "Stranger") | after the first fight | Oswin |
| the builders | the ruins | two stones: "That's one of the builders! They made the gateways." | Oswin |
| the Breach | the hole at the lake | map name; in goals "the hole at your fishing spot" | goal text |
| the Veil | the other side | on arrival: his books call it that | Oswin |
| Aldermere | title, map | what everybody calls the country | |
| waystone | the first waystone | its own message at the first touch | |
| crowns, heart fragment, tonic | the first shop, the first chest | the first pick-up card | |
| the eight ruins, the eight towns | their banners | in goals: "[name], a [what] [where]" | |
| the eight spells | their tablets | the card, in a few words | |
| marsh fever, frostcap, ironwood, heartseed, starmetal | their quests | the giver, in one breath | |
| Ansel, Patch, Hessa | things in the ruins | the notebook, Slate | |
| Cragback, Rootmaw, Glass Scarab and the other names over a health bar | their bar | the bar only; people say "that thing" and describe it | |

**Gone:** Aetherstone, Aetherian(s), Nexus, rift, relay, Sael, Durn, "guardian" in dialogue, "relic" and "tier" in text, "Fields of Ruin", "Broken Settlement". In code and file ids they
may stay. The purple growth has no name: people say "that purple stuff".

- One goal at a time. Never hand the player two unknown places in one box. When two gateways are open, Oswin names one; the other comes after.

## A. Knowledge
1. The player knows only what has been shown or said on EVERY route to this line. Overgrown Sanctuary, cork vest and Sunken Palace come in this order; dungeons in a later pair can be done in either order, towns in any order, side
   talk can be missed. If a line needs something that could have been missed, it says it in passing.
2. The first time a word appears it is explained in the same breath, in ordinary words, by someone with a reason to say it:
   "Go to Leafhollow, the village in the woods." After that the bare name is fine for that speaker, but a first meeting elsewhere explains it again.
   Words that always need this: the ones in the table of part 0, every ruin, every town, and every person who is not in the room.
3. A person is introduced by what they are: "Jasper, the trader at the Stillwater inn", never just "Jasper".
4. The hero lives here. He knows Willowbrook, his neighbors and fishing. He has never traveled, never used magic, never heard of gateways.
   When a line would leave the player asking "who?", "what?" or "why me?", the hero asks it, briefly. He is a person with feelings: he wants his dog back.
5. Nobody explains what the listener obviously knows. Neighbors don't tell the hero where he lives.
6. Villagers know what villagers would know. They saw a purple light, creatures on the roads, a sick lake. They do NOT know the words gateway or Vaelkor
   unless they are a scholar, or the hero has told them. Nobody congratulates the hero for something they couldn't have heard about.
7. The order in which the story is learned (docs/STORY.md, section 3). Nothing says a thing before its row, and nobody but Oswin may be wrong about it on purpose.
   Hints that make the player wonder are welcome.
   - 1 stone: tablets give spells; eight gateways, all opened the same night. (Not true yet, but believed: Biscuit needs all eight. Vaelkor opened them.)
   - 2 stones: the builders had friends on the other side. A bell answers.
   - Mines, tower: somebody over there was hurt by the digging, and the people here were told. Oswin sent a student away.
   - 4 stones: the stones were cut out of the other world's light. They have to go back.
   - Citadel: the builders could have switched it off. Halvenne told Oswin to leave the doors alone.
   - Crypt: Oswin could have left the dog at any gateway. He lied about it.
   - 7 stones: it is happening now. The shaking after every stone is their land, and Vaelkor fetches water.
   - 8 stones: Oswin opened the doors.
   - The citadel gate: he was reaching for Finn. The evening at the lake: one stone would have done.
8. Rewards, items and signs say what a thing is for when the player first gets it. A stone needs no words: the wand is seen to take it in and to shut the gateway.
9. Quest log entries can be read cold a week later: who asked, what they want, where that is, what to do next. There is ONE main story entry at the top. (It gives the exact way. People don't read it aloud.)

## B. Ear
- Contractions for everybody but Vaelkor, who uses none at all. "I'll", "don't", "it's". (How each person talks: docs/WRITING.md, section 2.)
- People answer each other. A line should be a reply to the line or situation before it. Read the exchange aloud, both parts.
- Say the thing a person would say in that moment, not the information the writer needs delivered. If information is needed, let someone want it or ask for it.
- Short replies are good ("Are you lost?" "No, no."). Vary length. Don't stack three equal sentences.
- Let people have a mood: rushed, worried, proud, bored. One small real detail beats a fact.
- Still banned: mottoes, riddles, poetic images, quips on every exit, "not X but Y", dashes, drama fragments, "they say".

## C. Clear story, unspoiled puzzles
The owner, after playing: "my biggest concerns so far are that it's too obvious what the player should do as per all the explanatory signs."
The two complaints fit together. STORY and GOALS must be clear: who, why, where to go next. HOW to get past a thing must be left to the player.
1. No sign, tablet, door, item, enemy or villager tells the player the solution to a room, which spell to use on what, where a hidden thing is, how long a timer
   runs, or what a boss is weak to. Not even politely.
2. The room teaches instead: the first use of an idea is safe, small and in plain view, with one thing to try and an obvious result; then it is combined; then tested.
   What a thing does is shown by how it looks, moves, sounds and reacts (a wrong hit clanks, a frozen thing is white, a timed thing blinks before it stops).
3. No writing on signs in the ruins. What happened there is told by **things**: a glove that is too narrow, a chair in front of a switch, a coat with a square cut out of it. The player
   sees the thing first. Touching it gives at most two short lines about what is there, never what it means, and often nothing at all. No room gets two texts.
4. Looking at an obstacle gives what the hero sees, nothing more: "Thick roots. They're bone dry." "It won't open." Never the spell's name.
5. When a new spell is found, say what it is in a few words and how to cast it the first time. Not what to use it on.
6. On the overworld, people and road signs may say where places are. They do not describe the inside of dungeons or how to beat what is there.
7. Help is there for those who ask: a "Hint" row in the pause menu inside dungeons. The first press gives a nudge about the current room, a second press the plain
   answer. It is never pushed on the player. Outside, talking to the dog repeats the goal (where, not how).
8. Control prompts appear once, a few words, and only for buttons.
