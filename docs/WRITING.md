# Writing guide for Echoes of Aldermere

Read this before changing any player-visible text. To read the whole game's
text in one file, run:

    npx tsx scripts/dumptext.ts > textdump.txt

The dump is grouped by source file and key. Generated files are marked in it;
edit their source (see "Where text lives" at the end).

## 1. Voice

The game should read like a well-made handheld adventure for all ages: plain,
warm and clear. Read every line aloud. If a person would not say it, rewrite it.

1. **Full, ordinary sentences.** Subject, verb, simple words. "The mines are
   shut, so I have no ore." A very short line is fine when a person would be
   brief ("Morning." "Thank you."). A row of fragments is not ("Green. Whole."
   "No ore. Cold forge. Bad." "Hm. Heavy. Cold. Good.").
2. **People say what they mean.** One idea per line. Most lines either tell the
   player something useful (where to go, what a thing does, what just
   happened) or show in a simple way who the speaker is. If a line does
   neither, cut it.
3. **No closing mottoes.** The old text ends most speeches with a saying
   ("Trouble keeps." "Stone does not haggle." "Manners cost nothing." "A debt
   is a stone in the boot."). Delete them. Do not invent proverbs for the
   desert, marsh or mountain people either.
4. **No jokes by default.** Most villagers are ordinary and friendly. Only the
   people marked "funny" in the cast sheet joke, and the joke is gentle and
   simple. Nobody winks at the player, and nobody ends on a quip.
5. **No decoration.** Say what is seen. No metaphor or personification ("a
   wound of light", "folds shut like a closing eye", "the wand drinks its
   light", "the forest breathes out", "the air has teeth", "the stone
   remembered"). No vague poetic images.
6. **Hints name things.** A hint gives the place, the person or the action:
   "The Overgrown Sanctuary is north of Leafhollow." Never a riddle ("The
   last water you cross will be the first one you ever fished.").
7. **Characters differ by what they care about** and by how polite, gruff or
   cheerful they are. They do not differ by verbal tricks. Remove the tics the
   old text gave each town: Sylvans saying "tall one" and "we" for "I";
   Cairnfolk speaking in two-word grunts; Reedbank people saying "Hush";
   Emberstead people shouting every line with "HA!"; Sunwell people offering
   blessings and proverbs; Stillwater people saying "friend" in every line;
   Hilde saying "love" in every line.
8. **Strangers do not tell the hero his own story.** A villager may thank the
   hero for something that changed in their town ("The lake is clean again.
   Thank you."). They do not recite how many gateways he has closed.
9. **Feelings are shown briefly, not explained.** Themes are never stated out
   loud. Oswin can say "I am sorry I took your dog's body." He does not
   compare himself to Vaelkor in a speech.
10. **The villain is plain and direct.** Vaelkor says what he wants and why:
    his world is breaking, his people need land, and he will take this land.
    He is serious and tired, not theatrical.
11. **Narration is rare, short and literal.** "The ground shakes. A purple
    gateway opens above the shore." Present tense, at most two short sentences
    per box. Cut narration that only sets a mood.
12. **Do not overcorrect.** No stiff manual-speak in dialogue, no modern
    slang, no "Hello there, traveller!" filler. Contractions are allowed where
    a person would use them ("I'm", "don't", "it's"); the old text avoided
    them and sounds stiff for it. Elders, Oswin and Vaelkor use fewer.

### Banned, with no exceptions in new text

- Dramatic fragments and one-word sentences in a row.
- Proverbs, mottoes, tidy closing lines.
- "Not X, but Y." / "It isn't X. It's Y." / a question the speaker answers
  himself / lists of three for rhythm ("Buy low, sell high, and never...").
- Em dashes, en dashes, a hyphen used as a dash (" - ") and semicolons,
  anywhere. Colons in dialogue (signposts and labels may use them). "..." for
  mood: an ellipsis is allowed only where a speaker really trails off, at most
  once in a scene.
- ALL CAPS for emphasis ("It SANG", "THAT is an eel"). Exclamation marks on
  most lines: use at most one in a speech, and none for most speakers.
- Stage directions in brackets as dialogue ("(She reads for a long time.)").
  Use a narration line instead.
- These words: echo(es) as a metaphor, whisper, ancient, tapestry, shimmer,
  hum/hums/humming, dance, weave, mere, naught, 'tis, alas, behold, thee,
  thou, "they say", "so they tell me", "mark my words", "little one", "tall
  one", "hush", "friend" as a tic, "folk" as a suffix ("fire folk", "sand
  folk"), "wand carrier", "green-sider", "child" as a form of address.
  Names that already contain such a word (Whispering Tower, Echo Pit, Hall of
  Echoes, Ancient Crossroads, Echo Wisp) stay as they are.

Spelling is British: traveller, colour, favourite, harbour, synthesised.
(The old text mixes "traveler" and "travellers".)

## 2. Cast sheet

"Label" is the speaker name shown on the dialogue box. Never change it.

### Main story

| Who | Who they are, what they care about, how they talk |
|---|---|
| **{hero}** | A young fisherman from Willowbrook ("he"). Speaks rarely and briefly, in plain words. Practical and kind. He never makes speeches. |
| **{dog}** (before the breach, and after the Release ending) | The hero's dog ("he"). Says only "Woof!". Narration about him is literal: he wags, he waits, he brings a stick. |
| **Oswin** (label "Oswin", shown with the dog's face) | An old wizard and teacher whose soul is inside the dog. Polite, a little formal, patient. He explains things step by step and always says where to go next and in which direction. He is sorry he took the dog's body and says so simply. He is not pompous and not a comedian. His decline is shown by plain facts: after 1 to 2 Aetherstones he is sometimes distracted like a dog ("Sorry. I saw a squirrel. Where was I?"); after 3 to 4 he forgets things ("I had an apprentice once. I can't remember her name."); after 5 to 6 he has the dog's memories; after 7 to 8 he is afraid of forgetting who he is. One such line per talk, short and sincere, then the hint. The hint plays only the first time he is spoken to after each map entry (flag t.dog_hinted); later talks on that map give the line alone. If the hero has read the two-souls writing in the Hollow Crypt, he tells Oswin once, the next time they talk before the third story scene. In the Veil the hint follows veil.arrived, veil.gate_seen and veil.throne_seen, and never points back at the breach. |
| **{dog}** when he speaks (two side-quest scenes, and the Union ending) | In the two quest scenes (Halvenne's letter, Odalie's lantern) the label is the dog's name but the words are Oswin's: keep them short and sincere. After the Union ending he is one new person, part wizard and part dog: a loyal, simple, kind friend. Short happy sentences about fishing, the lake, sticks and being with {hero}. Not a wit. No "academically", no jokes about calculating. |
| **Vaelkor** | Lord of the people of the Shattered Veil. Serious, direct, tired. He says plainly that his world is breaking, that the Aetherians caused it, and that he will take Aldermere so his people can live. He does not gloat or threaten for effect. After the ending he is rebuilding and speaks plainly and without warmth, but fairly. |

### Willowbrook (humans; a friendly fishing village; they know the hero by name)

| Who | Notes |
|---|---|
| **Nell** (in the hero's house) | An older neighbour who looks after the house and the herbs. Motherly, practical, a little worried about {hero} and {dog}. Gives the "smoked lakefish" quest. |
| **Elder Maren** | The village elder. Calm, kind, a little formal. She knows the other towns and says who to see there about each gateway (Oswin gives the exact directions). Has bad knees. |
| **Hobb** (general store) | Cheerful shopkeeper. Talks about his stock. |
| **Dell** (in Hobb's store) | A fisherman and a regular. Friendly, grumbles a little about small things. |
| **Marta** (tackle shop) | An older fishing expert. Brisk but fond of {hero}. Her lines teach fishing: wait for the bite, then press the button. |
| **Corwin** (boatyard) | A boat builder, proud of his work, plain spoken. |
| **Pip** (boatyard) | A child who helps Corwin. Excited, asks questions. Gently funny. |
| **Odette** | A neighbour who bakes. Warm, and wants everyone to eat. |
| **Tam** | Odette's grandchild. Loves {dog}. Speaks like a small child: short, honest sentences. |
| Outdoors: **Old Bram** (fisherman), **Tilly** (child), **Farmer Hazel**, **Robin**, **Greta** | One friendly line each: a fact about the village or a direction. |

### Leafhollow (Sylvans: small plant-like forest people; gentle and shy)

| Who | Notes |
|---|---|
| **Elder Thistlewane** | Gentle and polite, speaks slowly and simply. Cares about the forest and the Heartseed. Says "I", not "we". |
| **Burrlin** (shop, "Burrlin's Root Cellar") | A careful shopkeeper who worries about the winter stores. |
| **Fernie** | A Sylvan child. Curious and easily amazed. |
| **Old Mosswick** | Very old, remembers a lot, speaks plainly about what the sanctuary used to be. |
| Outdoors: **Fennel**, **Sorrel**, **Moss**, **Old Yarrow** | One plain line each. |

### Stillwater (humans; a lake market town)

| Who | Notes |
|---|---|
| **Brisa** (innkeeper, The Still Lantern Inn) | Busy, direct, kind underneath. Offers the fire to rest at. |
| **Jasper** (trader at the inn; script key `tobin`) | A talkative travelling trader. The one mildly funny person in Stillwater. |
| **Quill** (shop, "Quill's Lakeside Trade") | A businesslike shopkeeper. Polite, talks about prices and stock. |
| **Old Garrow** | An old fisherman who has wanted to see a Mirror Carp all his life. Enthusiastic. |
| **Lisbet** | Garrow's granddaughter. Cheerful organiser of the lantern festival. |
| Outdoors: **Harbourmaster Jo**, **Pell**, **Nan**, **Rook** (child) | One plain line each. |

### Stonehaven (Cairnfolk: stocky stone-skinned mountain people; calm, serious, honest)

Cairnfolk speak in full sentences like everyone else. They are just calm and
use few words.

| Who | Notes |
|---|---|
| **Warden Brakka** (the hall) | The leader. Formal, fair, brief. Gives orders politely and pays what she owes. |
| **Dorrum** (forge) | A smith. Gruff but decent. Talks about ore and work. |
| **Kessa** (shop, "Kessa's Stoneworks") | A plain, honest shopkeeper. |
| **Olm** (the hall) | The record carver. Thoughtful and quiet. Tells what the old records say. |
| Outdoors: **Granit**, **Slate**, **Pebble** (young), **Tessa** (a human trader) | One plain line each. |

### Frostwick (humans; a snowy village; warm, homely people)

| Who | Notes |
|---|---|
| **Hilde** (innkeeper, The Forty Stones Inn) | Motherly and welcoming. Offers the fire and soup. |
| **Old Brannoch** (at the inn) | An old storyteller who knew Oswin. Friendly and a bit rambling, but each line still tells one clear thing. |
| **Yorick** (shop, "Yorick's Winter Stores") | A jolly shopkeeper. |
| **Sunniva** | A capable ice fisher and mother. Brisk and kind. |
| **Eskil** (script key `mika`) | Sunniva's child. Honest and a little scared of the tower, then proud of a snowman. |
| Outdoors: **Inga**, **Bjarn**, **Little Odda** (child), **Halvar** | One plain line each. |

### Sunwell (humans; a desert market town; polite and hospitable)

| Who | Notes |
|---|---|
| **Zafira** (market stall) | A polite, sharp trader. Clear about prices and rewards. |
| **Idris** (market) | A water carrier. Friendly, practical advice about the desert. |
| **Sage Halvenne** | Oswin's former apprentice, now a scholar. Calm, clear, a little reserved. She explains the history plainly. Her feelings about Oswin show in one or two short lines only. |
| **Nadim** | The well keeper. Cares about clean water and his goats. |
| **Auntie Sefa** | An old woman who insists that guests sit down and have tea. Kindly bossy. Gently funny. |
| Outdoors: **Azim** (seller), **Sage Nerith**, **Dalia**, **Kesh** | One plain line each. |

### Reedbank (humans; a marsh village on stilts; quiet, careful people)

| Who | Notes |
|---|---|
| **Elder Wenna** | Old and practical. Worried about the fever and the marsh lights. Speaks quietly but clearly. |
| **Sedge** (shop, "Sedge's Stilt Store") | A soft-spoken, generous shopkeeper. |
| **Odalie** | The grave keeper. Serious and straightforward, not spooky. She tells {hero} plainly that two souls share the dog. |
| **Little Rush** | A child, brave about the marsh lights. |
| Outdoors: **Wick**, **Old Rill**, **Fen** (child), **Orla** | One plain line each. |

### Emberstead (humans; a forge town by the volcano; loud, hearty, hard-working)

"Loud" means cheerful and direct, not capitals and "HA!".

| Who | Notes |
|---|---|
| **Forgemaster Valka** | The master smith. Impatient, bossy, proud of her work, fair. |
| **Bruno** (forge) | Valka's helper. Simple and content. Gently funny. |
| **Cinda** (shop, "Cinda's Cinder Goods") | A cheerful, eager seller. |
| **Old Tavin** | A fearless old fisherman who loves the hot pools. Hearty. Funny. |
| **Mira** | Tavin's daughter. Kind, feeds visitors, explains that her father is half deaf. |
| Outdoors: **Smith Ulla**, **Garnet**, **Ashby**, **Bryn** (child) | One plain line each. |

### The Shattered Veil (Vaelkor's people; poor, tired, decent; not enemies)

| Who | Notes |
|---|---|
| **Elder Ysmere** | The elder of those who stayed behind. Tired and honest. She did not want the war. |
| **Keeper Arlen** | Keeps the lamps on the crossing. Plain and dutiful. He explains that the citadel's halls each need two spells. |
| **Orra** | A farmer. Practical, talks about her crops and soil. |
| **Nim** | A child who has never seen a dog. Delighted. |

### Things that speak without a face

- **Dungeon signs and logs** are written by the Aetherians. They say "we".
  Plain record-keeping voice, one or two facts each.
- **Bosses do not speak.** Only Vaelkor does. During his fight, short coaching
  lines from Oswin appear as banners (see Conventions).
- **The hero's journal** (signs in his house) is the hero's own plain notes.

## 3. Glossary

Use these spellings and capitals exactly. One term per thing.

### World and story terms

| Term | Use |
|---|---|
| Aldermere | The land where the game takes place. |
| the Aetherians | The people who built the gateways long ago. Not "the old builders", "the makers", "the ancients". |
| gateway | One of the eight Aetherian doorways to the other world, each inside a dungeon. Lower case. Not "gate", "door", "seal", "wound", "rift", "light in the sky". ("gate" is only for ordinary gates inside dungeons: the inner gate, the lamp gate.) Gateways are **closed**, not "shut", "sealed" or "healed". |
| the breach | The opening Vaelkor made himself at the fishing spot east of Willowbrook. Lower case in sentences. The map marker is "The Breach". Not "scar", "tear", "seam", "crack". |
| the Shattered Veil | Vaelkor's world. "the Veil" for short. |
| the Nexus | The point in the Veil that holds its islands together. Capital N. Not "the Dimensional Nexus", "the knot". |
| Aetherstone | What the hero gets for closing a gateway. Eight in all. Capital A. Not "relic", "seal", "stone" (in a tight UI label "stones" is allowed). |
| guardian | The creature that keeps a gateway open (the dungeon's last boss). Never "boss" in player text. |
| the wand | Oswin's wand, which the hero carries. |
| spell | Never "art", "magic", "craft", "the old arts". Spell names are capitalised: Flame, Frost, Telekinesis, Gale, Lightning, Revelation, Blink, Rift. "Cast Flame", "the Flame spell". |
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
- Other waystones: Fisherman's Crossing, Elderwood, Ancient Crossroads, Summit
  Pass, Sandstone Pass, Forgotten Causeway, Ashen Crossing, Veil's Edge.
- Dungeons (pairs open together): Overgrown Sanctuary and Sunken Palace;
  Forgotten Mines and Whispering Tower; Buried Citadel and Hollow Crypt;
  Shattered Fortress and Fractured Temple.
- Dungeon floors: Forgotten Mines - Deep Lode; Whispering Tower - Engine
  Floor; Whispering Tower - Storm Crown; Citadel Deep Works; Hollow Crypt -
  Deep Halls; Shattered Fortress - Bastion / Ramparts / Titan's Keep;
  Fractured Temple - Cloister / Inner Fracture. (The " - " in these map names
  stays.) Room names: as in the dump, unchanged. Tests quote several.
- Caves: Mossy Hollow, Rootmaw Burrow, Dripping Grotto, Gloomwing Roost, Echo
  Pit, Cragback Den, Frostcap Grotto, Rimefang Lair, Glass Warren, Whisper
  Vault, Sundered Gallery, Cinder Throne.
- The Veil: The Shattered Veil (map), Vaelkor's Citadel, the Broken
  Settlement, the Fields of Ruin, the crossing, the Nexus. Citadel halls: Hall
  of Thorn and Tide, Hall of Weight and Wind, Hall of Storm and Sight, Hall of
  Step and Shift, Hall of Echoes, Throne of the Veil.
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
| Fishing spot and the breach | A short walk east of Willowbrook. |
| Overgrown Sanctuary | Just north of Leafhollow (a little east). North-west of Willowbrook. The old text says "east of Leafhollow": wrong. |
| Sunken Palace | In the lake, just south-west of Stillwater. North-east of Willowbrook. |
| Forgotten Mines | East of Stonehaven (a little north). |
| Whispering Tower | North of Frostwick. |
| Buried Citadel | Just north-east of Sunwell. |
| Hollow Crypt | Just south-east of Reedbank. |
| Shattered Fortress | East of Emberstead. |
| Fractured Temple | Far north-east of the map, just south-east of the Veil's Edge waystone, east of the Forgotten Mines. |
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
| Echo Pit (starmetal ore) | North-west of Stonehaven, on the way to Frostwick. |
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
Warden Brakka, Forgemaster Valka, Sage Halvenne, Keeper Arlen, Old Garrow,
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
  Storm Sentinel, Arc Sentinel, Faceless Keeper, Rift Knight, Betweenwalker.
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
| Forgemaster Ulla (outdoors in Emberstead) | The forgemaster is Valka | APPLIED: Smith Ulla |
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
| Floating callout over a boss ("EXPOSED") | One or two words. The game draws these in capitals. |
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
- State-dependent lines (after a gateway closes): say what changed in this
  town, in one or two sentences, and thank the hero at most once.
- Shopkeepers' "Talk" lines should mention what they sell or something useful
  nearby. The choice prompt stays "<Name>: What will it be?" with "Buy" and
  "Talk".
- A shopkeeper who names a one-off (a ring or a heart fragment) needs a second
  line without it for when it is sold. The flag is `bought.<shop>.<stock
  index>`. In `content-src/towns/gen.ts` use `stock(...)` when the line lists
  the goods, or put a `bought.` line just above the line it replaces.

### Hints (Oswin, elders, journal)

Pattern: what to do, the place name, the direction from a known town.
"Close the gateway in the Overgrown Sanctuary. It is north of Leafhollow."
Always use the exact place names: tests look for them in Oswin's hints
("Overgrown Sanctuary", "Sunken Palace", "Forgotten Mines", "Buried Citadel",
"Shattered Fortress", and "breach" for the last hint). When two gateways are
open, name both in one speech of at most two boxes (about 180 letters) and say
once that either can be first. The four such hints must not open the same way.
Directions are Oswin's job. Other people who talk about the gateways add
something of their own: Elder Maren names who to see in each town, and a
villager says what the gateway has done to the town. One person in a town may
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
"You beat the guardian but left the Aetherstone. Go back into the ... for it."

### Signs

- Town sign: the name and at most one plain fact. "Willowbrook. A fishing
  village."
- Signposts: "North: Frostwick. East: Ancient Crossroads." Keep the existing
  format and facts.
- Cave sign: the cave's name, then one plain warning or fact about what is
  inside. "Echo Pit. The floor has many holes."
- Blocked path sign: what blocks the path, then what would clear it, naming
  the spell. "Thick roots block this path. The Flame spell can burn them."
  Blockers and their spells: roots = Flame, fast water (current) = Frost,
  rockfall = Telekinesis, fog = Gale, magic barrier = Lightning, hidden
  bridge = Revelation.
- Locked door or sealed way: what is needed, in one sentence. "This door is
  locked. You need a small key." "You cannot go in yet. Close the gateways in
  the Overgrown Sanctuary and the Sunken Palace first."
- Dungeon instruction signs: tell the player what to do, naming the spell and
  the object. "Cast Frost at the pump. The inner gate stays open while the
  pump is frozen." Never a riddle. Durations in seconds or "for a short
  time", not "a few breaths". Do not name a spell the player cannot have yet
  in that dungeon (a test checks this for the Hollow Crypt).
- Dungeon history signs (Aetherian logs): one or two plain facts in the past
  tense, "we" voice. Drop the labels in capitals ("SCRATCHED IN THE STONE:").
  The story they must carry is in section 6. The signs of the Shattered
  Fortress must between them keep the words "all eight", "nexus" and "wand",
  and no sign in the Hollow Crypt may contain "lightning", "blink" or "rift"
  (tests check both).
- Touching an obstacle without the right spell shows one generic line per
  spell (src/game/behaviors.ts), whatever the obstacle is. Write it so it fits
  any obstacle and names the spell: "You cannot get past this. The Flame
  spell could clear it."

### Items, rings, spells

- Description = what it does, first, in one sentence. Then, only if needed,
  one short fact. "Restores three hearts." "You swim much faster."
- Quest items: what it is and who it is for. "A pie from Odette for Elder
  Maren."
- Spells: what the spell does, then what it is used on. "Shoots fire. Burns
  roots, lights torches and melts ice." Use the same object words as the
  signs: roots, torches, ice, water, mechanisms, blocks, turbines, fog, rafts,
  relays (the Lightning targets: the old text calls them relays, conduits,
  feeders and pylons; use "relay"), hidden things, gaps.
- Rings: second person, present tense. "You walk faster." Small and large
  versions of the same effect use "a little" and "much".

### Quests

- Title: short and literal (see proposals).
- Each open stage is an instruction that names who and where:
  "Ask Jasper at the Stillwater inn for a smoked lakefish, then bring it to
  Nell at your house in Willowbrook."
- The "done" stage is one plain sentence saying what happened, and may name
  the reward. No joke, no epilogue.
- The giver's offer says what they need, where it is (with a direction) and,
  when they promise one, the reward. The reminder repeats the instruction in
  one full sentence. The thanks line is short and names what they give.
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
- Oswin's banners in the Vaelkor fight: sentence case, at most 40 letters,
  each names the spell to cast. "Oswin: Cast Flame on the thorns!" Phases and
  their spell pairs: Flame or Frost; Telekinesis or Gale; Lightning or
  Revelation; Blink or Rift.
- Debug and testing menu text is not for players. Leave it.

## 5. Before and after

Story

1. Narration, intro
   - Before: A wound of violet light tears open above the shore.
   - After: The ground shakes. A purple gateway opens above the shore.
2. Vaelkor, intro
   - Before: So this is Aldermere. Green. Whole. Wasted on the heirs of those who broke my world.
   - After: So this is Aldermere. It is green and whole. My world is in pieces because of the people who lived here.
3. Vaelkor, intro
   - Before: I take no joy in this. But they will have a home.
   - After: I did not want to hurt him. But my people need a home, and I will take this one.
4. Oswin, intro
   - Before: The wand is simple enough. Swing it at what is close. Fire a bolt at what is not. Roll aside from trouble. Deep water you simply swim.
   - After (two boxes): The wand is easy to use. Strike enemies that are close. Use a wand shot on enemies that are far away. / Dodge when something attacks you. You can swim across deep water.
5. Oswin, intro
   - Before: Speak to me whenever you are lost. I shall be the one with the tail.
   - After: Talk to me whenever you are not sure where to go. I will help.
6. Oswin, after one or two Aetherstones
   - Before: The Aetherians, as I was saying, built their gateways with remarkable - SQUIRREL! - ahem. With remarkable precision.
   - After: The Aetherians built the gateways very carefully. They... Sorry. I saw a squirrel. Where was I?
7. Oswin, after seven Aetherstones
   - Before: My name is Oswin. I say it every morning now. Some mornings it takes a while to arrive.
   - After: I say my name every morning now, so that I do not forget it. My name is Oswin.
8. Narration, guardian beaten
   - Before: The gateway folds shut like a closing eye. Green light returns to the old stones.
   - After: The gateway closes. The sanctuary is quiet again.
9. Narration, Aetherstone
   - Before: You hold an Aetherstone, the seal of the First Gate. The wand drinks its light and grows stronger.
   - After: You got an Aetherstone! It makes the wand stronger.

Villagers

10. Nell, after the intro
    - Before: Strange lights over the water and you come home with a stick that hums. Rest first. Trouble keeps.
    - After: I saw a purple light over the water this morning. Are you hurt, {hero}? Sit down and rest before you go anywhere.
11. Nell, before the finale
    - Before: Eight of those lights gone out of the sky, they say. And you did it, between fishing trips. Your mother would burst.
    - After: I heard you closed all eight gateways, {hero}. Your mother would be so proud of you.
12. Corwin, shop talk
    - Before: A boat is a promise you make to the water. Keep it tight and it keeps you dry.
    - After: The shop is still open. I sell bait, tonics and a ring that helps you swim.
13. Dorrum, before the mines are safe
    - Before: Mines are shut. Things in the deep move the carts by themselves. No ore. Cold forge. Bad.
    - After: The mines are shut, so I have no ore. Something down there moves the carts around. I cannot work until it is gone.
14. Elder Thistlewane, first meeting
    - Before: The old sanctuary to the east is sick. A wound hangs open in it and things crawl out. We are small. We can only watch the leaves turn black.
    - After: A gateway has opened in the Overgrown Sanctuary, just north of here. Monsters are coming out of it. We are too small to fight them.
15. Elder Wenna, before the finale
    - Before: The marsh says the last water you cross will be the first one you ever fished. Hush. It knows.
    - After: All the gateways are closed, but the breach is still open. It is at your fishing spot, east of Willowbrook. Be careful.
16. Old Tavin, quest offer
    - Before: HA! A fisher! You can always tell. The squint.
    - After: You are a fisherman, aren't you? I can always tell.

Signs

17. Blocked path
    - Before: Old roots have swallowed the pass. Dry as tinder, too.
    - After: Thick roots block this path. The Flame spell can burn them.
18. Sealed dungeon entrance
    - Before: An ancient seal. It hums, but it does not know you. A wand might wake it.
    - After: This door is sealed. Only someone with a wand can open it.
19. Dungeon instruction, Forgotten Mines
    - Before: Survey note: the heavy cars answer no hand. Reach with the will of the wand. From afar they come to you. Up close they are cast away.
    - After: These carts are too heavy to push. Cast Telekinesis at one. From far away it pulls the cart to you. From close by it pushes the cart away.
20. Aetherian log, Whispering Tower
    - Before: Last log. We sealed the gate with a stone and left them to the ruin we made. May the wind forgive us. It will not.
    - After: Last log. We closed the gateway with an Aetherstone. The people on the other side were left alone in the world we broke.

Quests and items

21. Quest stage
    - Before: Nell wants proof your dog is still a dog. Ask Jasper the trader at the Stillwater inn for smoked lakefish.
    - After: Ask Jasper at the Stillwater inn for a smoked lakefish, then bring it to Nell at your house in Willowbrook.
22. Quest done
    - Before: The dog ate the fish in one gulp. Then he said thank you. Nell is telling no one.
    - After: Your dog ate the smoked lakefish. Nell gave you a heart fragment.
23. Quest item
    - Before: Its flame casts two shadows.
    - After: A lantern from the Whisper Vault, for Odalie.
24. Spell
    - Before: Step through space, across gaps but never through walls.
    - After: Moves you a short way forward at once. Crosses gaps, but not walls.
25. Ring
    - Before: Fish sell for half again as much.
    - After: You get more crowns for each fish.

System

26. Waystone
    - Before: The ancient waystone of Willowbrook wakes at your touch. Awakened stones remember one another: touch one to travel to any other.
    - After: You woke the Willowbrook waystone. Touch any waystone to travel to another one you have woken.
27. Rest point
    - Before: You rest a while by the fire. Your wounds close and your heart is steadier.
    - After: You rest by the fire. Your hearts are full again.
28. Blocked by an obstacle
    - Before: Bitter cold would stop this.
    - After: You cannot get past this. The Frost spell could freeze it.
29. Vaelkor fight banner
    - Before: OSWIN: TEAR IT AWAY - TELEKINESIS!
    - After: Oswin: Cast Telekinesis on the rubble!
30. Ending
    - Before: The wand hangs over the door in Willowbrook. It hums, some mornings, when {dog} walks beneath it.
    - After: The wand hangs over the door of the house in Willowbrook. Nobody has needed it since.

## 6. The story, plainly

Long ago the Aetherians built eight gateways in Aldermere to visit another
world. They also took power from that world to run their towers, mines and
machines, and this broke it: its sky cracked and its land fell apart into
drifting islands. Ashamed, the Aetherians closed each gateway with an
Aetherstone, told no one, and left the people of the other world, now called
the Shattered Veil, to live on what was left. Centuries later the Veil is
still falling apart, and its lord, Vaelkor, opens a breach at a fishing spot
east of Willowbrook, where {hero}, a young fisherman, is fishing with {dog}.
Vaelkor reopens the eight gateways so his people can come through and take
Aldermere as a new home. The wizard Oswin tries to stop him and is killed.
Afraid to die and sure he is needed, Oswin puts his soul into {dog}, and
{hero} takes his wand. The gateways open in pairs, and each pair can be done
in either order: Overgrown Sanctuary and Sunken Palace; Forgotten Mines and
Whispering Tower; Buried Citadel and Hollow Crypt; Shattered Fortress and
Fractured Temple. In each dungeon {hero} finds a spell (Flame, Frost,
Telekinesis, Gale, Lightning, Revelation, Blink, Rift, in that order), beats
the guardian that keeps the gateway open, and takes the Aetherstone, which
makes the wand stronger. After each pair Oswin reads the stones and learns
more: first that the gateways were built for exploring, then that the
Aetherians broke the other world and hid it, then that Vaelkor's people are
ordinary people who are running out of land, and last that the eight stones
together in the wand can steady the Nexus, the point that holds the Veil
together. Meanwhile Oswin and the dog are slowly merging: he gets distracted
like a dog, then forgets things, then has the dog's memories. In the Hollow
Crypt a hidden record says two souls in one body become one new soul. With
all eight gateways closed, {hero} goes through the breach, crosses the Veil,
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
| Indoor townspeople, side quests, quest log text | content-src/towns/gen.ts | npx tsx content-src/towns/gen.ts (rewrites town_*.json, quest_*.json, quests.json, looks/towns.json, roster.ts). Never hand-edit those. |
| Outdoor townspeople (one line each) | content-src/overworld/towns.ts | npm run build:maps |
| Overworld signs, signposts, sealed-way texts | content-src/maps/overworld.ts | npm run build:maps |
| Dungeon, cave, interior and Veil signs, door texts, room names | content-src/maps/*.ts | npm run build:maps |
| Items, rings, spells, fish, shops, enemies | src/content/<folder>/*.json | |
| Pick-up messages, waystone, rest, door and obstacle messages | src/game/game.ts, src/game/behaviors.ts | |
| Menus, help pages, fishing prompts, name entry | src/game/ui.ts | |
| Item-card titles, toasts | src/platform/hud.ts, src/game/script.ts | |
| Boss names and callouts | src/game/bosses/*.ts | |
| Touch button names | src/platform/touch.ts | |

Wording that tests quote today (update the quoted words with the text, never
loosen the check): "the ground holds" (finale narration), "barks happily"
(dog after Release), "lift is dead" (Buried Citadel lift), the breach's
locked text (tests/overworld.test.ts quotes it whole), "Overgrown Sanctuary
and the Sunken Palace" (sealed tier-2 entrance), the first signpost
(Ancient Crossroads ... Leafhollow ... Overgrown Sanctuary ... Stillwater ...
Sunken Palace), and the place names in Oswin's hints.
