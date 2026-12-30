# Writing guide for Echoes of Aldermere

Read this before changing any player-visible text. To read the whole game's
text in one file, run:

    npx tsx scripts/dumptext.ts > textdump.txt

To read it the way a player meets it (scenes, people, signs and finds in play
order, as a plain play script):

    npx tsx scripts/playorder.ts <folder>

The dump is grouped by source file and key. Generated files are marked in it;
edit their source (see "Where text lives" at the end).

Two short guides come first and win over this one where they disagree:
docs/PLAYER_KNOWLEDGE.md (what the player can know, and how people talk) and
docs/VISUAL_LANGUAGE.md (what is shown instead of said). This file holds the
rules in brief, the cast, the names, the limits and where text lives.

## 1. Voice

A stranger who has never heard of this game must understand it, care, and know
where to go next. Read every exchange aloud, both parts. If a person would not
say it, rewrite it.

1. **Show it first.** If a look, a step, a sound or a changed place can say it,
   cut the line. Write only what is left.
2. **Write what a person would say in that moment**, with contractions, for
   everybody (Oswin and Vaelkor too, a little less often). Short replies are
   good. Vary the length. Tidy, complete statements of fact are not speech:
   "It is green and whole." is wrong even though it is plain.
3. **People answer each other.** A line replies to the line or the situation
   before it. If information is needed, let somebody want it: the hero asks,
   and the person answers.
4. **Assume nothing.** The player knows only what was shown or said on every
   route to this line. Towns and dungeons can come in several orders, and side
   talk can be missed. A name is explained in the same breath: "Stonehaven,
   the mining town up in the mountains", "Jasper, the trader at the inn".
5. **People know what they would know.** Villagers saw a purple light, a black
   lake, carts that move by themselves. They do not say gateway, Aetherstone,
   guardian or Vaelkor unless they are a scholar or the hero has told them.
   Nobody tells the hero what he obviously knows.
6. **Nobody gives away a puzzle.** No villager, sign, log entry or item says
   which spell to use, how to beat something, or what is inside a dungeon.
   People may say where a place is and what is wrong there.
7. **One goal, one place at a time.** Never two unknown places in one box.
8. **Moods and small details.** Rushed, proud, bored, worried, deaf. One real
   detail (a hat that stays on, a dish sent back empty) beats a fact. Gentle
   humour comes out of who the person is. Not everybody needs a joke.
9. **No mottoes, riddles or poetry.** Do not end a speech on a saying or a
   quip. Themes are never stated out loud.
10. **Keep the mystery.** Who built the gateways is learned at Aetherstones 1
    to 2, the old disaster at 3 to 4, why Vaelkor came at 5 to 6, how to end it
    at 7 to 8. Before that, hints that make the player wonder are welcome.
    Vaelkor says little. He never explains himself early.
11. **Narration is rare, short and literal**, in the present tense, and only
    for what cannot be drawn.

### Banned, with no exceptions in new text

- Dramatic fragments and one-word sentences in a row.
- Proverbs, mottoes, tidy closing lines.
- "Not X, but Y." / "It isn't X. It's Y." / a question the speaker answers
  himself / lists of three for rhythm ("Buy low, sell high, and never...").
- Em dashes, en dashes, a hyphen used as a dash (" - ") and semicolons,
  anywhere. Colons in dialogue (signposts and labels may use them). "..." for
  mood: an ellipsis is allowed only where a speaker really trails off or is
  interrupted, at most once in a scene.
- ALL CAPS for emphasis ("It SANG", "THAT is an eel"). Exclamation marks on
  every line: use them where a person would really raise their voice.
- Stage directions in brackets as dialogue ("(She reads for a long time.)").
  Use a narration line instead.
- These words: echo(es) as a metaphor, whisper, ancient, tapestry, shimmer,
  hum/hums/humming, dance, weave, mere, naught, 'tis, alas, behold, thee,
  thou, "they say", "so they tell me", "mark my words", "little one", "tall
  one", "hush", "friend" as a tic, "folk" as a suffix ("fire folk", "sand
  folk"), "wand carrier", "green-sider", "child" as a form of address.
  Names that already contain such a word (Whispering Tower, Windy Pit, Hall of
  Echoes, Ancient Crossroads, Echo Wisp) stay as they are.

Spelling is American: traveler, color, favorite, harbor, gray, synthesized.
(The old text mixes "traveler" and "travellers".)

## 2. Cast sheet

"Label" is the speaker name shown on the dialogue box. Never change it.

### Main story

| Who | Who they are, what they care about, how they talk |
|---|---|
| **{hero}** | A young fisherman from Willowbrook ("he"). Brief, practical, kind, and a person with feelings: he wants his dog back. He asks what the player is wondering. He has never travelled and never used magic. |
| **{dog}** (before the Breach opens, and after the Release ending) | The hero's dog ("he"). Says only "Woof!". Narration about him is literal: he wags, he waits, he brings a stick. |
| **Oswin** (label "Old man" until he gives his name, then "Oswin", shown with the dog's face once he is in the dog) | An old wizard and teacher whose soul is inside the dog. Polite, dry, a little formal. He says where to go next (one place, never how to get past what is there). He knows more about what he has done to the dog than he admits at first. His decline is shown in small exchanges with the hero: after 1 to 2 Aetherstones he is distracted like a dog; after 3 to 4 he forgets things; after 5 to 6 he has the dog's memories; after 7 to 8 he is afraid of forgetting who he is. A remark stands alone: one exchange, and the way to go comes the next time he is spoken to (flag t.dog_said), then the next remark. When a stage's remarks are used up, or a stone was left behind, he only says where to go. He tells the hero at the first gateway door why he stays outside (script first_door). If the hero has read the two-souls writing in the Hollow Crypt, he tells Oswin once, the next time they talk before the third story scene. In the Veil the hint follows veil.arrived, veil.gate_seen and veil.throne_seen, and never points back at the Breach. |
| **{dog}** when he speaks (only after the Union ending) | While Oswin is in the dog the label is "Oswin", in side quests too (Nell's fish, Halvenne's letter, Odalie's lantern). Those three can also be finished after the ending, so each has a version for Release (nobody speaks) and Union. After the Union ending he is one new person, part wizard and part dog: a loyal, simple, kind friend. Short happy sentences about fishing, the lake, sticks and being with {hero}. Not a wit. No "academically", no jokes about calculating. |
| **Vaelkor** | Lord of the people of the Shattered Veil. Serious, direct, tired, and short with words. Why he came is a discovery (rule 10), so early on he shows it (he puts his hand in the lake) and does not say it. He does not gloat or threaten for effect. After the ending he is rebuilding and speaks plainly and without warmth, but fairly. |

### Willowbrook (humans; a friendly fishing village; they know the hero by name)

| Who | Notes |
|---|---|
| **Nell** (in the hero's house) | An older neighbour who looks after the house and the herbs. Motherly, practical, a little worried about {hero} and {dog}. Gives the "smoked lakefish" quest. |
| **Elder Maren** | The village elder. Calm, kind, a little dry. She knows the other towns, one at a time, and says who to ask for there (Oswin gives the way to the dungeon). Has bad knees. |
| **Hobb** (general store) | Cheerful shopkeeper and gossip. The only one who names what he sells, because he is the first. |
| **Dell** (in Hobb's store) | A fisherman and a regular. Friendly, grumbles a little about small things. |
| **Marta** (tackle shop) | An older fishing expert. Brisk but fond of {hero}. Her lines teach fishing: wait for the bite, then press the button. |
| **Corwin** (boatyard) | A boat builder, proud of his work, plain spoken. |
| **Pip** (boatyard) | A child who helps Corwin. Excited, asks questions. Gently funny. |
| **Odette** | A neighbour who bakes. Warm, and wants everyone to eat. |
| **Tam** | Odette's grandchild. Loves {dog}. Speaks like a small child: short, honest sentences. |
| Outdoors: **Old Bram** (fisherman), **Tilly** (child), **Farmer Hazel**, **Robin**, **Greta** | One line at a time, about their own morning: trout, pumpkins, hens, bait. |
| **Wat** (shepherd) | Counts his seven sheep and falls asleep at six. In the lane on the first morning, by the windmill afterwards. |

The game starts here, in the morning, before anything has happened. Lines
without a condition in this town are heard then: ordinary, warm, no purple
light, no wand, no danger, and nothing that needs leaving the village. After
that the same people have seen the light, are worried, and notice the wand and
the talking dog.

### Leafhollow (Sylvans: small plant-like forest people; gentle and shy)

| Who | Notes |
|---|---|
| **Elder Thistlewane** | Gentle and polite, speaks slowly and simply. Cares about the forest and the Heartseed. Says "I", not "we". |
| **Burrlin** (shop, "Burrlin's Root Cellar") | A careful shopkeeper who worries about the winter stores. |
| **Fernie** | A Sylvan child. Curious and easily amazed. |
| **Old Mosswick** | Very old, remembers a lot, speaks plainly about what the sanctuary used to be. |
| Outdoors: **Fennel**, **Sorrel**, **Clover**, **Old Yarrow** | A line each, which changes when the trouble is over. |

### Stillwater (humans; a lake market town)

| Who | Notes |
|---|---|
| **Brisa** (innkeeper, The Still Lantern Inn) | Busy, direct, kind underneath. Offers the fire to rest at. |
| **Jasper** (trader at the inn; script key `tobin`) | A talkative travelling trader. The one mildly funny person in Stillwater. |
| **Quill** (shop, "Quill's Lakeside Trade") | A businesslike shopkeeper. Polite, counts customers. |
| **Old Garrow** | An old fisherman who has wanted to see a Mirror Carp all his life. Enthusiastic. |
| **Lisbet** | Garrow's granddaughter. Cheerful organiser of the lantern festival. |
| Outdoors: **Harbourmaster Jo**, **Pell**, **Nan**, **Rook** (child) | A line each, which changes when the trouble is over. |

### Stonehaven (Cairnfolk: stocky stone-skinned mountain people; calm, serious, honest)

Cairnfolk talk like everyone else, contractions and all. They are just calm and
use few words, and they are very fond of their carts.

| Who | Notes |
|---|---|
| **Warden Brakka** (the hall) | The leader. Formal, fair, brief. Gives orders politely and pays what she owes. |
| **Dorrum** (forge) | A smith. Gruff but decent. Talks about ore and work. |
| **Kessa** (shop, "Kessa's Stoneworks") | A plain, honest shopkeeper. |
| **Olm** (the hall) | The record carver. Thoughtful, exact, always about to carve something. |
| Outdoors: **Granit**, **Slate**, **Pebble** (young), **Tessa** (a human trader) | A line each, which changes when the trouble is over. |

### Frostwick (humans; a snowy village; warm, homely people)

| Who | Notes |
|---|---|
| **Hilde** (innkeeper, The Forty Stones Inn) | Motherly and welcoming. Offers the fire and soup. |
| **Old Brannoch** (at the inn) | An old storyteller who knew Oswin. Friendly and a bit rambling, but each line still tells one clear thing. |
| **Yorick** (shop, "Yorick's Winter Stores") | A jolly shopkeeper. |
| **Sunniva** | A capable ice fisher and mother. Brisk and kind. |
| **Eskil** (script key `mika`) | Sunniva's child. Honest and a little scared of the tower, then proud of a snowman. |
| Outdoors: **Inga**, **Bjarn**, **Little Odda** (child), **Torsten** | A line each, which changes when the trouble is over. |

### Sunwell (humans; a desert market town; polite and hospitable)

| Who | Notes |
|---|---|
| **Zafira** (market stall) | A polite, sharp trader. Clear about prices and rewards. |
| **Idris** (market) | A water carrier. Friendly, practical advice about the desert. |
| **Sage Halvenne** | Oswin's former apprentice, now a scholar. Calm, clear, a little reserved. She explains the history plainly. Her feelings about Oswin show in one or two short lines only. |
| **Nadim** | The well keeper. Cares about clean water and his goats. |
| **Auntie Sefa** | An old woman who insists that guests sit down and have tea. Kindly bossy. Gently funny. |
| Outdoors: **Azim** (seller), **Nerith** (digs up old things), **Dalia**, **Kesh** | A line each, which changes when the trouble is over. |

### Reedbank (humans; a marsh village on stilts; quiet, careful people)

| Who | Notes |
|---|---|
| **Elder Wenna** | Old and practical. Worried about the fever and the marsh lights. Speaks quietly but clearly. |
| **Sedge** (shop, "Sedge's Stilt Store") | A soft-spoken, generous shopkeeper. |
| **Odalie** | The grave keeper. Serious and straightforward, not spooky. She tells {hero} plainly that two souls share the dog. |
| **Little Rush** | A child, brave about the marsh lights. |
| Outdoors: **Wick**, **Old Rill**, **Fen** (child), **Orla** | A line each, which changes when the trouble is over. |

### Emberstead (humans; a forge town by the volcano; loud, hearty, hard-working)

"Loud" means cheerful and direct, not capitals and "HA!".

| Who | Notes |
|---|---|
| **Forgemaster Dagny** | The master smith. Impatient, bossy, proud of her work, fair. |
| **Bruno** (forge) | Dagny's helper. Simple and content. Gently funny. |
| **Cinda** (shop, "Cinda's Cinder Goods") | A cheerful, eager seller. |
| **Old Tavin** | A fearless old fisherman who loves the hot pools. Hearty. Funny. |
| **Mira** | Tavin's daughter. Kind, feeds visitors, explains that her father is half deaf. |
| Outdoors: **Smith Ulla**, **Garnet**, **Ashby**, **Bryn** (child) | A line each, which changes when the trouble is over. |

### The Shattered Veil (Vaelkor's people; poor, tired, decent; not enemies)

| Who | Notes |
|---|---|
| **Elder Ysmere** | The elder of those who stayed behind. Tired and honest. She did not want the war. |
| **Keeper Arlen** | Keeps the lamps on the crossing. Plain and dutiful. He does not explain the citadel. |
| **Senna** | A farmer. Practical, talks about her crops and soil. |
| **Nim** | A child who has never seen a dog. Delighted. |

### Things that speak without a face

- **Dungeon signs and logs** are written by people who were there. They say
  "we". One short human moment each, never an instruction, and at most three or
  four in a dungeon.
- **Bosses do not speak.** Only Vaelkor does.
- **The hero's journal** (signs in his house) is the hero's own plain notes.

## 3. Glossary

Use these spellings and capitals exactly. One term per thing.

### World and story terms

| Term | Use |
|---|---|
| Aldermere | The land where the game takes place. |
| the Aetherians | Only in the scenes about them, and from Sage Halvenne, always explained. Everywhere else say "the people who built the gateways". Not "the old builders", "the makers", "the ancients". |
| gateway | One of the eight old doorways to the other world, each inside a dungeon. Lower case. Villagers say what they see: "a purple light". Not "gate", "door", "seal", "wound", "rift", "light in the sky". ("gate" is only for ordinary gates inside dungeons: the inner gate, the lamp gate.) Gateways are **closed**, not "shut", "sealed" or "healed". |
| the Breach | The one hole Vaelkor made himself, by the fishing spot east of Willowbrook. Always said with where it is. Not "scar", "tear", "seam", "crack". |
| the Shattered Veil | Vaelkor's world. First called "his world". "the Veil" for short, later. |
| the Nexus | The point in the Veil that holds its islands together. Only where a scene shows it and explains it. Capital N. Not "the Dimensional Nexus", "the knot". |
| Aetherstone | What the hero gets for closing a gateway. Eight in all. Capital A. Not "relic", "seal", "stone" (in a tight UI label "stones" is allowed). |
| guardian | The creature that keeps a gateway open (the dungeon's last boss). Never "boss" in player text. |
| the wand | Oswin's wand, which the hero carries. |
| spell | Never "art", "magic", "craft", "the old arts". Spell names are capitalised: Flame, Frost, Telekinesis, Gale, Lightning, Revelation, Blink, Echo. "Cast Flame", "the Flame spell". |
| echo | The spell, capitalised: "cast Echo". The figure it leaves is "your echo" or "the echo". Never as a metaphor, and never in the name of a place that has nothing to do with it. |
| rift, relay | Do not use. Say "the other side", "creatures from the other side", or what the thing looks like. |
| waystone | Lower case. The hero **wakes** a waystone by touching it, then can **travel** between woken waystones. |
| crowns | The money. Lower case. "30 crowns", "1 crown". |
| heart, heart fragment | Health. "Four heart fragments make one new heart." Not "life", "wounds". |
| Sylvans, Cairnfolk | The peoples of Leafhollow and Stonehaven. Use rarely. Never "leaf folk", "stone folk". |
| fisherman | The hero's trade. Not "fisher". |
| fishing spot | The place east of Willowbrook where the story starts and ends. |
| dungeon | Used in system text ("this dungeon", "dungeon map"). Characters call each one by its name. |

### Controls and system terms

| Term | Use |
|---|---|
| Strike | The close wand attack. Verb: "strike". Not "swing", "hit". |
| wand shot | The ranged attack. Not "bolt", "wand bolt", "fire a bolt". |
| Cast spell | Verb: "cast". |
| Dodge | Not "roll". |
| Interact | The talk/read/open button. |
| spell wheel | The spell picker. |
| small key, gateway key, dungeon map, compass | Dungeon items. Lower case in sentences, Title Case as item-card titles ("Small Key"). "gateway key" opens the big door to the guardian. |
| tonic | Red Tonic (restores three hearts), Golden Tonic (restores six hearts). |
| ring | Up to two rings can be worn. Verb: "wear". Not "equip". |
| quest | "New quest", "Quest updated", "Quest complete". |
| save file | "Export save file", "Import save file". |

### Places

- Regions: Southern Lowlands, Central Plains, Ancient Woodlands, Great Lake,
  Northern Highlands, Frozen North, Eastern Desert, Western Marshes, Volcanic
  Wastes, Fractured Highlands.
- Towns: Willowbrook, Leafhollow, Stillwater, Stonehaven, Frostwick, Sunwell,
  Reedbank, Emberstead.
- Waystones: one in each town, and Dark Lighthouse and Whale's Ribs (without
  "The": the game says "The Dark Lighthouse waystone lights up.").
- Other places with a name on a sign or the map: Ancient Crossroads, Sandstone
  Pass, Ashen Crossing. Used only among ourselves: Fisherman's Crossing,
  Elderwood, Summit Pass, Forgotten Causeway, Veil's Edge.
- Dungeons (pairs open together, but the first pair has an order, with the cork
  vest in between): Overgrown Sanctuary, then Sunken Palace;
  Forgotten Mines and Whispering Tower; Buried Citadel and Hollow Crypt;
  Shattered Fortress and Fractured Temple.
- Dungeon floors: Forgotten Mines - Deep Lode; Whispering Tower - Engine
  Floor; Whispering Tower - Storm Crown; Citadel Deep Works; Hollow Crypt -
  Deep Halls; Shattered Fortress - Bastion / Ramparts / Titan's Keep;
  Fractured Temple - Cloister / Inner Fracture. (The " - " in these map names
  stays.) Room names: as in the dump, unchanged. Tests quote several.
- Caves: Mossy Hollow, Rootmaw Burrow, Dripping Grotto, Gloomwing Roost, Windy
  Pit, Cragback Den, Frostcap Grotto, Rimefang Lair, Glass Warren, Whisper
  Vault, Sundered Gallery, Cinder Throne.
- The Veil: The Shattered Veil (map), Vaelkor's Citadel, the Broken
  Settlement, the Fields of Ruin, the crossing, the Nexus. Citadel halls: Hall
  of Thorn and Tide, Hall of Weight and Wind, Hall of Storm and Sight, Hall
  of Two Sides, Hall of Echoes, Throne of the Veil.
- Buildings: Your House, Elder Maren's House, Hobb's General Store, Marta's
  Tackle, Corwin's Boatyard, Odette's Cottage; Elder Thistlewane's Bower,
  Burrlin's Root Cellar, Mosswick Burrow; The Still Lantern Inn, Quill's
  Lakeside Trade, Old Garrow's House; Dorrum's Forge, Stonehaven Hall, Kessa's
  Stoneworks; The Forty Stones Inn, Yorick's Winter Stores, Sunniva's Cabin;
  Sunwell Market Hall (shop: Zafira's Market Stall), Sage Halvenne's Study,
  Well Keeper House; Elder Wenna's Stilt House, Sedge's Stilt Store, Grave
  Keeper's House; The Great Forge, Cinda's Cinder Goods, Old Tavin's House.

### Where things are (checked against the map; use these in hints)

| Place | Where |
|---|---|
| Fishing spot and the Breach | A short walk east of Willowbrook. |
| Overgrown Sanctuary | Just north of Leafhollow (a little east). North-west of Willowbrook. The old text says "east of Leafhollow": wrong. |
| Sunken Palace | In the lake, just south-west of Stillwater. North-east of Willowbrook. |
| Forgotten Mines | East of Stonehaven (a little north). |
| Whispering Tower | North of Frostwick. |
| Buried Citadel | Just north-east of Sunwell. |
| Hollow Crypt | Just south-east of Reedbank. |
| Shattered Fortress | East of Emberstead. |
| Fractured Temple | In the far east: from Stonehaven straight east, past the Forgotten Mines, to the edge of the map. From Willowbrook that is north-east. |
| Leafhollow | North-west of Willowbrook, west of the Ancient Crossroads. |
| Stillwater | North-east of Willowbrook, south-east of the Ancient Crossroads. |
| Stonehaven | North of Stillwater, in the mountains. |
| Frostwick | In the snow, north of the Ancient Crossroads and west of Stonehaven. |
| Sunwell | In the desert, east of Stillwater. |
| Reedbank | In the marsh, west of Willowbrook (a little north) and south of Leafhollow. |
| Emberstead | By the volcano, far east of Willowbrook and south of Sunwell. |
| Mossy Hollow (Heartseed) | West of Leafhollow. |
| Rootmaw Burrow (Rootmaw) | Just south of Leafhollow. |
| Dripping Grotto | South-west of Willowbrook. |
| Gloomwing Roost (Gloomwing) | West of Stillwater. |
| Windy Pit (starmetal ore) | North-west of Stonehaven, on the way to Frostwick. |
| Cragback Den (Cragback) | North-east of Stonehaven, east of Summit Pass. |
| Frostcap Grotto (Frostcap) | West of Frostwick. |
| Rimefang Lair (Rimefang) | North-east of Frostwick. |
| Glass Warren (Glass Scarab) | South-east of Sunwell. |
| Whisper Vault (Soul Lantern) | South of Reedbank. |
| Sundered Gallery | South of the Fractured Temple. |
| Cinder Throne (Cinderlord) | South of Emberstead. |
| In the Veil | The Nexus is north of the arrival point, the Fields of Ruin east, the Broken Settlement west. Vaelkor's Citadel is north of the Nexus. |

Before you write any other direction, check it in the dump: overworld entries
show tile position and map cell (letters run west to east, numbers north to
south).

### People

All names are in the cast sheet. Titles are part of the name and are
capitalised: Elder Maren, Elder Thistlewane, Elder Wenna, Elder Ysmere,
Warden Brakka, Forgemaster Dagny, Sage Halvenne, Keeper Arlen, Old Garrow,
Old Brannoch, Old Mosswick, Old Tavin, Auntie Sefa, Little Rush.
Default names: hero Finn, dog Biscuit. In text always use {hero} and {dog}.

### Items, rings, spells, fish, enemies

- Items: Red Tonic, Golden Tonic, Fine Bait, Warm Pie, Smoked Lakefish,
  Ironwood Plank, Heartseed, Innkeeper's Letter, Festival Invitation,
  Starmetal Ore, Stove Plate, Sealed Letter, Reed Filter, Frostcap, Soul
  Lantern, Glacier Shard. Also: Small Key, Gateway Key, Dungeon Map, Compass,
  Heart Fragment, Aetherstone.
- Rings: Ember Ring, Ring of Tides, Ring of Stability, Ring of Haste, Ring of
  Vigor, Ring of Shadows, Nimble Ring, Ring of Protection, Angler's Ring,
  Netmender's Ring, Ring of Fortune, Lodestar Ring, Lodestone Band, Ring of
  Recovery, Hearthstone Ring, Cragback Ring, Farsight Ring, Glasswing Ring,
  Marshward Ring, Feather Ring, Brook Ring, Strider's Band, Dusk Band,
  Bulwark Band.
- Fish: River Minnow, Brook Perch, Silver Trout, Golden Chub; Lake Bream, Blue
  Roach, Whiskered Catfish, Mirror Carp; Mud Loach, Reed Eel, Bog Pike,
  Lantern Gar; Snow Smelt, Ice Char, Frost Pike, Glacier Sturgeon; Ash Guppy,
  Magma Snapper, Cinder Eel, Obsidian Koi.
- Guardians: Hollow Bloom, Abyssal Maw, Crystal Colossus, Tempest Wyrm, Living
  Engine, The Unseen, Severed Titan, Veilkeeper. Final: Vaelkor, Lord of the
  Veil.
- Mid-dungeon bosses: Rootbound Warden, Drowned Sentinel, Burrowing Horror,
  Storm Sentinel, Arc Sentinel, Faceless Keeper, Breach Knight, Choirmaster.
- Cave bosses: Rootmaw, Gloomwing, Cragback, Rimefang, Glass Scarab,
  Cinderlord.
- Enemy names: as in the dump (src/content/enemies). Leave them.

### Name proposals (the lead decides)

Rows marked APPLIED are done: use the new name everywhere. The others are
proposals only. Outdoor villagers live in `content-src/overworld/towns.ts`;
nothing in the town or quest scripts names them. Do not rename anything unless told to. Marta the tackle
shopkeeper and Corwin the boatbuilder keep their names.

| Was / now | Problem | Proposal |
|---|---|---|
| Marta (outdoors in Willowbrook) | Same name as Marta in the tackle shop, who is indoors at the same time | APPLIED: Greta |
| Tam (outdoors in Reedbank) | Same name as Tam, Odette's grandchild in Willowbrook | APPLIED: Fen |
| Farmer Wenna (Willowbrook) | Same name as Elder Wenna of Reedbank | APPLIED: Farmer Hazel |
| Elder Sedge (outdoors in Reedbank) | Same name as Sedge the shopkeeper, and Reedbank's elder is Wenna | APPLIED: Old Rill |
| Elder Yarrow (outdoors in Leafhollow) | Leafhollow's elder is Thistlewane | APPLIED: Old Yarrow |
| Forgemaster Ulla (outdoors in Emberstead) | The forgemaster is Dagny | APPLIED: Smith Ulla |
| Forgemaster Valka (Emberstead) | Too close to Vaelkor | APPLIED: Dagny (script id em_forge_valka stays) |
| Halvar (Frostwick) | Too close to Halvenne, who is in a quest from the same village | APPLIED: Torsten (script id stays) |
| Moss (Leafhollow) | Old Mosswick lives in the same village | APPLIED: Clover (script id stays) |
| Orra (the Veil) | Orla in Reedbank | APPLIED: Senna |
| Corin (Willowbrook) | One letter from Corwin, and he talks about Corwin's boat shop | APPLIED: Robin |
| Cinder (Emberstead) | One letter from Cinda the shopkeeper | APPLIED: Garnet |
| Keeper Tovin (Veil) | Too close to Tobin (Stillwater) and Old Tavin (Emberstead) | APPLIED: Keeper Arlen (script and map). |
| Tobin (trader at the Stillwater inn) | Still one vowel and one consonant from Old Tavin, who gives a quest and has a house named after him | APPLIED: Jasper. The script ids (`town_sw_inn_tobin`, `quest_wb_dog_tobin`) and the roster key keep the old word; only the shown name changed. |
| Mika (Frostwick) | One letter from Mira, who has a part in Old Tavin's quest | APPLIED: Eskil. The script id (`town_fw_house1_mika`), the look and the roster key keep the old word; only the shown name changed. |
| Well Keeper House | Grammar | Well Keeper's House |
| "The Dimensional Crossing", "The Dimensional Nexus" (Veil signs) | Jargon, and the Nexus has three spellings | "The Crossing", "The Nexus" |

Quest titles are not ids, so the quest writer may simplify a title, keeping it
under about 28 letters (it must fit "Quest complete: <title>" in the toast).

## 4. Conventions

### Limits (measured)

| Where | Room |
|---|---|
| Dialogue with a named speaker | About 39 letters per line, 3 lines per box. Aim for one box (about 115 letters). Two boxes at most. |
| Narration, signs, system messages (no speaker) | About 47 letters per line, 3 lines per box. Aim for one box (about 140 letters). |
| Item and ring descriptions, quest stage text (menu footer) | About 45 letters per line. One line for items and rings (50 letters at most). Up to three lines for a quest stage (about 130 letters). |
| Spell description (spell wheel) | Three lines of about 45 letters. Aim for two. |
| Toast | One line, about 45 letters. Longer text is cut with "...". |
| Banner (map names, boss names, Oswin's lines in the Vaelkor fight) | One line, about 40 letters. Longer text is cut. |
| Floating callout over a boss or enemy | No words on screen: the game draws a picture (a shield, a cross or a cracked shield) chosen by `signOf` in src/platform/render.ts. |
| Choice option | One short line, about 30 letters. |
| Ending and credits text | Wrapped at about 47 letters per line. Blank lines separate paragraphs. |

Characters the font can draw in town and quest text: letters, digits, space
and . , ! ? ' - : ( ) / + { }. No quotation marks, no accented letters. (The
generator stops with an error on anything else.)

Placeholders: {hero} and {dog} work in script lines (say and choice) and in
the ending and credits text only. They do not work in quest text, item text,
signs or one-line NPC texts: write "your dog" there.

### Dialogue

- One speech is normally one box. Start a new "say" for a new idea.
- A first meeting can open with one short greeting or one line about the
  speaker's job, then the useful part.
- State-dependent lines (after a gateway closes): show the change through one
  small thing in this person's day. Most people do not thank the hero.
- In a town with trouble, the first person met says what the place is and what
  can be seen to be wrong. Somebody who would really know tells the way when
  the hero asks. In `gen.ts` that is `meet`, an exchange heard once; the lines
  after it are the short version. A text that starts with "@hero " is said by
  the hero.
- Trouble is told as something that can be seen ("the lake turned black"), so
  it stays true whether or not the way in is open yet.
- After the ending is:finale still holds, so a line for it needs an
  ending_seen line above it.
- A shopkeeper does not recite the stock: the shop window shows it. "Talk" is
  about the day, the trouble or the person. The choice prompt stays
  "<Name>: What will it be?" with "Buy" and "Talk".
- Only Hobb names goods, because his is the first shop of the game. A line that names a one-off needs a second line without it for when it
  is sold (put a `bought.<shop>.<stock index>` line just above it).
- Somebody who has just been given something does not talk as if weeks had
  passed. Use a flag that begins with `t.` for the minute after a turn-in, or a
  later condition for the result (Corwin's boat floats at tiers>=2).
- Whoever hands over a ring says whose it was. The card says what it does.
- One joke shape, one person. Counting things belongs to Burrlin and Fernie. Not
  everybody ends on a short dry sentence, and not everybody points at "the big
  building at the north end".
- Finn arrives knowing what he has been told. He says why he has come; he does
  not ask for it again.
- Nobody opens with "Welcome to <town>": the name is already on the screen.

### Hints (Oswin, elders, journal)

Where, never how. **The quest log has the exact way** ("just east of Stonehaven,
a town in the mountains north of Stillwater"), and the road signs help. People
do not read the log aloud. Oswin gives the exact name of the place, the town it
is by, and one loose thing he would really say ("Up in the mountains, and it's
uphill all the way. Four legs do help."). He gets a little worse at it as the
story goes on. Tests check that he gives no bearing from a town and that the log
does. When two gateways are open he names one; the other comes when the first
is closed. Never tell a neighbour where the next village is.
Other people who talk about the trouble add something of their own: Elder Maren names who to see in each town, and a
villager says what it has done to the town. One person in a town may
say which way the gateway lies (the elder or the shopkeeper). A second person
in the same room or street says something else: Idris in the Sunwell market
talks about his spilled water because Zafira beside him gives the direction.
An outdoor villager who points the way names the road to leave by, which
nobody indoors does. The journal is the hero's own voice: it records what
happened and how he feels about it, and leaves place names and directions to
Oswin.
Lines about prices and effects must match the tables (shops, fish, items in
the dump). Do not quote a shop price in dialogue unless a test ties the line
to the table: Marta used to quote a bait price that was two tunings old. Fine
Bait brings sooner bites and better fish, and only the rarest lake fish is
worth more than a river fish.
When the guardian is beaten but the Aetherstone was left behind, say so:
"We left the stone behind, and the wand needs it. It's in the ..."

### Signs

- Town sign: the name and at most one plain fact. "Willowbrook. A fishing
  village."
- Signposts: "North: Frostwick. East: Ancient Crossroads." Keep the existing
  format and facts.
- Cave sign: the cave's name, and at most one short human line. No warning that
  gives away what is inside.
- Blocked paths, locked doors and dungeon rooms have no instruction signs. The
  obstacle shows what it is (docs/VISUAL_LANGUAGE.md). Touching it gives what
  the hero sees and nothing more: "It won't open." Never a spell's name.
- Dungeon signs: at most three or four in a dungeon, all of them story by a
  person who was there, or a plain place name.
- No sign in the Hollow Crypt may contain "lightning", "blink" or "echo", and
  how to mend the other world (all eight stones, the wand, the Nexus) is
  written in the Fractured Temple only, never in the Shattered Fortress.

### Items, rings, spells

- Description = what it does, first, in one sentence. Then, only if needed,
  one short fact. "Restores three hearts." "You swim much faster."
- Quest items: what it is and who it is for. "A pie from Odette for Elder
  Maren."
- Spells: what it is, in a few words ("Flame. It burns."). Not what to use it
  on.
- Rings: second person, present tense. "You walk faster." Small and large
  versions of the same effect use "a little" and "much".

### Quests

- Title: short and literal (see proposals).
- Each open stage can be read cold a week later: who asked, what they want,
  where that is, what to do next. "Dorrum, the smith in Stonehaven, lost a lump
  of starmetal ore in the Windy Pit, the cave north-west of town. Find it and
  bring it to his forge."
- A quest starts only when it can be done: Corwin's plank waits until the hero
  can leave Willowbrook.
- The "done" stage is one plain sentence saying what happened, and may name
  the reward. No joke, no epilogue.
- The giver's offer says who they are, what they want, who to see and where
  that is, and the reward when they promise one. Let the hero ask the obvious
  question. The reminder sounds like the same person a day later and still
  gives the name and the place. Never how to win a fight.
- Rewards, prices and counts in the text must match the script (the dump shows
  every give and take under the lines).
- Quests of the same kind should not end the same way. The three rare-fish
  quests differ in what the giver does with the news: Old Garrow asks what
  the fish looked like, Sunniva sends word for the village to set its nets,
  and Old Tavin wins an argument with Mira.

### System messages, toasts, menus

- Finding things: "You found a small key! It opens one locked door in this
  dungeon." This is the one place an exclamation mark is normal.
- Refusals and notices: one plain sentence. "You do not have enough crowns."
  "Your hearts are already full." "You can only wear two rings."
- Menu rows, buttons and titles: sentence case ("Save and quit to title",
  "Items and rings"). Many of these are typed in capitals in src/game/ui.ts
  and converted for display by nice(); that function lower-cases names, so
  type new text in sentence case instead. Some capital strings are also
  lookup keys (PAUSE_ICONS, TITLE_ICONS) or are matched by tests
  (/TWO RINGS/, /NOT ENOUGH/, /NOT A SAVE/, /TOO EARLY/i, /GOT AWAY/i): change
  the key or the test's quoted wording together with the text.
- Buttons are verbs or short nouns: Continue, New game, Back, Buy, Leave,
  Stay, Resume.
- Numbers: digits for prices, counts and amounts shown as data ("30 crowns",
  "3/8"); words for small numbers inside sentences ("four heart fragments",
  "all eight gateways"). No "%" in descriptions.
- Fishing prompts: "Wait for a bite.", "Press Interact now!", "Too early. The
  fish swam away.", "You caught a Silver Trout! You sold it for 12 crowns."
  (the catch is sold at once; there is no fishmonger in the game).
- Debug and testing menu text is not for players. Leave it.

## 5. Before and after

The left column is plain and still wrong: it states facts at the player.

1. Elder Thistlewane, first meeting
   - Before: A gateway has opened in the Overgrown Sanctuary, just north of here. Monsters come out of it and the trees are dying.
   - After: "A visitor! Come in, come in. Mind your head." / {hero}: "I've come about the purple light." / "Oh. It's in the old sanctuary. Creatures come out of it, and every tree they touch turns black." / {hero}: "We're going to close it." / "You are? With only a dog? Then leave by the east road, and turn north. You'll know it by the trees."
2. Hilde, after the tower
   - Before: The wind from the Whispering Tower has stopped, and I slept all night. Sit by the fire and rest.
   - After: Listen. Nothing! I slept till noon. Sit down by the fire, there's soup.
3. Dorrum, before the mines are safe
   - Before: The mines are shut, so I have no ore. I cannot work until it is gone.
   - After: I'm not touching that starmetal until I've got plain iron to practise on. And there won't be any while the mines are shut.
4. Warden Brakka, quest offer
   - Before: Its shell stops every blow. Wait until it slams the ground. It is tired after that, so strike it then.
   - After: A beast has moved into a cave north-east of town. We call it the Cragback. It's hurt three of my miners.
5. Old Brannoch, quest offer
   - Before: I know that wand. It belonged to Oswin. He stayed here one winter, years ago.
   - After: "I know that wand! Where did you get it?" / {hero}: "From Oswin. He gave it to me." / {dog} goes and sits under the table.
6. Nadim, quest log
   - Before: Ask Sedge at the Reedbank shop for a reed filter, then bring it to Nadim in Sunwell.
   - After: Sunwell's well tastes bad. Ask Sedge at the shop in Reedbank, the marsh village west of Willowbrook, for a reed filter. Then bring it to Nadim, the well keeper in Sunwell.

## 6. The story, plainly

Long ago the Aetherians built eight gateways in Aldermere to visit another
world. They also took power from that world to run their towers, mines and
machines, and this broke it: its sky cracked and its land fell apart into
drifting islands. Ashamed, the Aetherians closed each gateway with an
Aetherstone, told no one, and left the people of the other world, now called
the Shattered Veil, to live on what was left. Centuries later the Veil is
still falling apart, and its lord, Vaelkor, opens the Breach by a fishing spot
east of Willowbrook, where {hero}, a young fisherman, has gone fishing with
{dog} on an ordinary morning.
Vaelkor reopens the eight gateways so his people can come through and take
Aldermere as a new home. The wizard Oswin tries to stop him and is killed.
Afraid to die and sure he is needed, Oswin puts his soul into {dog}, and
{hero} takes his wand. {hero} hears of the open gateways one at a time in the telling,
Overgrown Sanctuary first, then Sunken Palace (it lies in the lake, and the cork vest that lets {hero} swim
comes in between). Each later pair can be done in either order: Forgotten Mines and
Whispering Tower; Buried Citadel and Hollow Crypt; Shattered Fortress and
Fractured Temple. In each dungeon {hero} finds a spell (Flame, Frost,
Telekinesis, Gale, Lightning, Revelation, Blink, Echo, in that order), beats
the guardian that keeps the gateway open, and takes the Aetherstone, which
makes the wand stronger. After each pair the stones light up and show
more of the past: first that the gateways were built for exploring, then that the
Aetherians broke the other world and hid it, then that Vaelkor's people are
ordinary people who are running out of land, and last that the eight stones
together in the wand can steady the Nexus, the point that holds the Veil
together. Meanwhile Oswin and the dog are slowly merging: he gets distracted
like a dog, then forgets things, then has the dog's memories. In the Hollow
Crypt a hidden record says two souls in one body become one new soul. With
all eight gateways closed, {hero} goes through the Breach, crosses the Veil,
meets its people, passes the citadel's four halls (each needs two spells) and
fights Vaelkor. Vaelkor loses but is not killed. {hero} uses the wand on the
Nexus. The Veil is not repaired, but it stops falling apart, so its people
can rebuild, and Vaelkor ends the war. Back at the fishing spot Oswin asks
{hero} to choose. **Release:** the wand lifts Oswin's soul out, Oswin dies
peacefully, and {dog} is an ordinary dog again who cannot talk. **Union:**
the two stay together and become one new person who keeps the name {dog},
can talk, and has both the wizard's and the dog's memories. In both endings
the Veil is steady, {hero} goes back to fishing, and neither choice is
treated as the right one.

## 7. Where text lives

| Text | Edit here | Then |
|---|---|---|
| Main story, Oswin's talk and hints, endings scenes | src/content/scripts/story.json, veil.json, d01.json to d08.json | |
| Ending texts and credits | src/content/text/story.json | Tests expect the credits to contain "ECHOES OF ALDERMERE", "drawn in code" and "synthesised". |
| Indoor townspeople, side quests, quest log text | content-src/towns/people/<town>.ts | npx tsx content-src/towns/gen.ts (rewrites town_*.json, quest_*.json, quests.json, looks/towns.json, roster.ts). Never hand-edit those. |
| Outdoor townspeople: where they stand, and one line that is true in every state | content-src/overworld/towns.ts | npm run build:maps |
| Outdoor townspeople: what they say as things change | outside(...) in content-src/towns/people/<town>.ts | npx tsx content-src/towns/gen.ts |
| Overworld signs, signposts, sealed-way texts | content-src/maps/overworld.ts | npm run build:maps |
| Dungeon, cave, interior and Veil signs, door texts, room names | content-src/maps/*.ts | npm run build:maps |
| Items, rings, spells, fish, shops, enemies | src/content/<folder>/*.json | |
| Pick-up messages, waystone, rest, door and obstacle messages | src/game/game.ts, src/game/behaviors.ts | |
| Menus, help pages, fishing prompts, name entry | src/game/ui.ts | |
| Item-card titles, toasts | src/platform/hud.ts, src/game/script.ts | |
| Boss names and callouts | src/game/bosses/*.ts | |
| Touch button names | src/platform/touch.ts | |

Tests quote some wording (search tests/ for the words before changing a line).
Update the quoted words together with the text, and never loosen the check.
