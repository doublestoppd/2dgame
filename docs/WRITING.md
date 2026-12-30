# Writing guide

Read this before changing any text a player can see. Three other guides go with it: [PLAYER_KNOWLEDGE.md](PLAYER_KNOWLEDGE.md) (what the player can know at that
moment; it wins where the two disagree), [STORY.md](STORY.md) (what is true, and when it comes out) and [VISUAL_LANGUAGE.md](VISUAL_LANGUAGE.md) (what is shown instead of said).

To read the whole game:

    npx tsx scripts/dumptext.ts > textdump.txt     every text, by file and key
    npx tsx scripts/playorder.ts <folder>          scenes, people and things in the order a player meets them
    npx tsx scripts/dumptext.ts bare <folder>      all speech without names, shuffled, with a key
    npx tsx scripts/wording.ts <file>              looks for the words of section 6 in any file of new lines

Generated files are marked in the first one; change their source (section 7).

## 1. How a line gets written

A stranger who has never heard of this game must understand it, care, and know where to go next. The owner has said three times that the text sounds as if no
person had written it. This is what that was about, and what to do.

1. **Show it first.** If a look, a step, a sound or a changed place can say it, cut the line. Write only what is left.
2. **Before writing, answer three things about the speaker:** what are their hands doing, what do they want in the next minute, and what do they think of this
   fisherman? If the neighbor could say the line, it isn't theirs yet.
3. **Let sentences run on** with "and", "so", "but", "because". A period where a talker would say "and" is the main reason a text sounds typed.
4. **People answer each other**, and sometimes the wrong question. If information is needed, let somebody want it.
5. **Finn isn't an interviewer.** He guesses, he's wrong, he argues, he changes the subject to the dog.
6. **Directions are talk.** One name and one thing you'd see. The quest log has the address.
7. **After a win most people talk about something else.** One person in a town mentions the change, one is still annoyed about something, one hasn't noticed.
8. **Allow nothing lines.** "Morning." "Can't talk, sorry." About one in eight.
9. **Plain is most of it.** "Did you eat?" Most lines should be as plain as that.
10. **Themes are never said out loud**, and no villager says which ending is right.

### Habits that are gone

| Habit | Instead |
|---|---|
| A talk that ends on a dry, short, clever line, or calls back to an earlier one | End on somebody doing something, on an order, on somebody still talking while the other walks off, on a question nobody answers. Cover the last sentence. If the line still works, cut it. One scene in ten may end strong. |
| Everybody shares one dry sense of humor | About one joke for five people. Funny on purpose: Jasper, Hobb, Tavin, Old Bram. Funny without knowing it: the children, Wat, Dagny. Everybody else is just talking. |
| Repeating the other one's words as an answer ("Eight?" "Eight.") | Answer the thing, or don't answer. |
| Runs of sentences of three to six words | Join them. |
| "I know.", "No.", "I don't know.", "All right." as a whole answer, again and again | Say what he does about it. |
| Place names as a formula: name, the what in the where, west of the other | See 6 above. |
| Neat confessions, neat anecdotes, an explanation right after a shock | It comes out in the wrong order, or later, or while doing something else. |
| British or old-book turns ("Go on, then", "I'd say", "would you?", "Oh dear") | Section 5. |
| "It", "one", "that", "them" with nothing to point at | Name the thing. |
| "Not X, but Y." "It isn't X. It's Y." Lists of three for the rhythm | Say Y. |
| "I like it, and it only has one sleeve": a plain report plus one more short sentence with a funny or touching detail | The report. Stop there. |
| A stranger tells a finished little story with an odd object in it, and nobody asked | What he needs, or what he is doing. |
| Every household gives a small order: watch the step, hold this, you're in my light | One person in a town, where it matters. |
| The other one's word again with "!" or "?" before the answer; names and calls said twice; two or three questions in a row | Once. |
| "Don't tell her", "You keep it", "Sit down" with soup, "I finally" | They wear out fast. Look for them before you use one. |
| An exact count in every mouth, the same number in two stories | "A bunch." Numbers belong to Brakka, Burrlin and the quests. |
| Mottoes, proverbs, poetry, "they say" | Cut. |
| Dashes of every length, and semicolons | A period or a comma. Colons only on signposts and labels. |
| CAPITALS for stress, an exclamation mark on every line | Only where a person would really shout. |

"..." only where somebody really trails off or is cut short (Oswin does, Halvenne never does).

## 2. How each person talks

Test: cover the names. If another person on this page could say the line, it's the wrong line. The label (the name on the box) of a person is never changed without
its place in the story.

**The quick way to hear them.** Finn's sentences are too short and about things. Oswin's are too long and about the wrong thing. Vaelkor's are complete. Brannoch tells what
he said and what the other one said. Halvenne interrupts herself. Brakka counts. Slate answers the question from before. Nell gives orders. Jo shouts. Nim says "and then".

### The ones the story hangs on

#### Finn ({hero})
Sixteen or so, lives alone, talks all day only to a dog. Names things: hook, net, bucket, boots, bank. Leaves off the front of a sentence ("Got one."). Starts over when the first try didn't work. Doesn't explain and doesn't comfort. When he's hurt he gets **loud and longer**, and he brings up something that happened. With Biscuit he's soft and quick: "Hey, buddy."
**Never:** jokes on purpose, a clever answer, a polite question to keep the other one talking, big words for what he feels.
- "I put that handle on! That's my spot!"
- "It says they're closing it tomorrow. Closing what? The gateway?"
- "You could've said! You told me it takes eight stones!"
- "He asked me about it this morning. I talked to him."
- "Hey! Hey, buddy! Come here!"

#### Oswin
A teacher for forty years who can't answer shortly. He goes back to the beginning, corrects himself, explains the part nobody asked about, and gets excited about hinges and stairs. A question gets the answer to a nearby question. He's vain about what he knows and not about anything else.
**The clue: when he lies or dodges, he's brief.** A clean short answer from Oswin is a false one: "It'd kill him, too." "Probably all eight." "That was just an echo." "They all opened the same night." "I said probably." "The crypt. By Reedbank." When he finally tells the truth it comes out long and in the wrong order. ("All right." and "Thank you." are brief, too: then he's ashamed.) Two plain exceptions, because there's nothing left to hide behind: "I was reaching for you" and "I don't want to die."
**As he fades** he loses the noun, then the end of the sentence, then who the memory belongs to. He gets distracted by smells and ducks. He never gets poetic.
**Never:** a wise saying, a summary, a dry one-word comeback, a neat confession.
- "Twice around, and then under, and then you pull it tight!"
- "I always taught that the builders dug those stones up out of the ground. It's in all the books."
- "Can you row? The next one's in the lake at Stillwater. There's a whole palace down there, under the water."
- "I've been trying to think where I left that blue ball. I think it's on my desk."
- "The Shattered Fortress. That's {way}, up above Emberstead, under the big mountain with the smoke."

#### Vaelkor
He learned this language from old books that guests left behind, and he's careful with it. Whole sentences, exact words, numbers. **No contractions, ever.** He asks for what he needs to know and says what he'll do. He's polite because he has no time for trouble. Once is enough: he doesn't repeat himself and doesn't raise his voice except to give an order that saves somebody.
**Never:** a joke, a threat, a saying, a proverb, small talk, "well", "just", "you know", anything about food or home that isn't a count.
- "How many people live here?"
- "Some of them ate yesterday. There is only enough for half of them each day."
- "You had your arm up. I thought it was a weapon."
- "It will be gone. The houses near it, too. Give me the wand."
- "Has that been done before?"

(Ysmere, Nim and the others over there talk like anybody. For the writers only: they come down from people of our side who were over there when the doors were shut. Nobody says so.)

#### Brannoch
Old, warm, starts in the wrong place. Everything is a story with "I said" and "he says" in it, and a month, and whose chair. He forgets he was mad. He talks about people and furniture; Oswin talks about how things work. That's the difference between the two.
**Never:** a clean fact by itself, an explanation of anything, a deep silence.
- "He used to sit right there and talk all night. I'd fall asleep, and he'd still be talking."
- "He asked about my knee! He knew which one it was!"
- "You left in the spring and you didn't even wake me up. I thought you were mad at me."
- "And tell him his chair's free, if he wants to come by."

#### Halvenne
Fast, exact, angry for eleven years. Interrupts herself in the middle, gives orders with her hands full, asks three things and takes the last answer. She's after evidence: which hand, how warm, what list. Longest boxes in the game after Oswin's, but she always gets where she's going.
**Never:** "..." , vagueness, kindness said out loud, a lecture.
- "String! Watch the string, don't step on it, I spent two days on that."
- "Put it on the table. Wait, that's his writing."
- "Eight! I've got a list of theirs that says eight, and it doesn't say eight of what. Where's my pencil?"
- "That's their list of everything that was in there the day they shut it."
- "Sit down, both of you. I've got something for you, hold on, here."

#### Brakka
Runs a mine. Says what is, how many, and what you do now. She owes people and hates it. Contractions yes, feelings no.
**Never:** wit, a question that isn't about the job, thanks without a number.
- "Don't lean on that."
- "Thirty-two people went down, and thirty-one came up. There's one man still in there."
- "He knocks on the pipe, and I send somebody over every hour to knock back."
- "If you call him, wait. It takes him a while to answer."
- "Nobody goes past the second lamp without me."

#### Slate
Slow. He's still on the question from before, or on food. No worry in his voice at all, and he pulls his feet up when it bangs.
**Never:** a complaint, a hurry, a feeling with a name.
- "Something jumped. Over there. It was a while ago."
- "I'll go when you go."
- "There's more of her writing down here, by my foot."
- "Is she mad?"

#### Nell
Food, chairs, dirt, shirts. Orders with a question in the middle that she doesn't wait for. Talks while she's doing something else. The more it matters, the more she gives orders. "Did you eat?" is hers alone.
**Never:** "dear", a proverb, a tear, advice about life.
- "Sit down, you're shaking. Did you eat?"
- "So that's who I hear over there at night. I knew it wasn't you, {hero}. Is he eating all right?"
- "You and you, can you carry something? It's on my table."
- "I'll look in the beans."
- "Look at you, you're filthy."

#### Jo
Shouts over wind even when there isn't any. Asks. Ropes, knots, weather, Rook. Scared, so it comes out angry.
**Never:** calm sentences, talk about her husband, anything subtle.
- "Then put this on! Arms up! It's supposed to be tight!"
- "I tied that boat up myself, and he got it loose!"
- "Rook! Where are your shoes?"
- "What are you doing?"
- "Well, if it gets light and you're not back, I'm going in after you! You hear me?"

#### Nim
Seven. "And then." Runs through the whole thing without a breath, gets loud at the wrong part (the running, not the ground). Asks what a thing does. Holds on to what's hers.
**Never:** cute wisdom, being sad on purpose.
- "I ring ours every night, and nobody ever rings back, and then you did!"
- "And then there was another bell, so I told everybody, and we all had to run!"
- "What does it do?"
- "No, it's mine! Vaelkor gave it to me!"
- "He keeps bumping his nose."

#### Ysmere
Has argued with Vaelkor all her life and is still arguing when he's not there. "I told him." Reports the fight as if you'd been at it. Practical about spears and doors, short with strangers until they've sat down.
**Never:** grief in full sentences, welcome speeches, history.
- "We've tried every one of those doors, and they throw us all back."
- "I asked him where you people are supposed to go. I said it in front of everybody, and he won't eat with me now."
- "Send them? No! I had one in my kitchen last week."
- "My grandson's up there, too, so be careful with that thing."
- "I've got soup, if you want some. It's gray."

#### The dog after Union
One person who likes what is in front of him and loses the thread because something moved. Books and sticks get the same weight. No wisdom, no remembering out loud.
- "I read for a while. Can we go outside now?"
- "Somebody around here has soup. I'm going to go sit with them."

(Before the crypt is behind them, and after Release, {dog} says only "Woof!".)

### Everybody else

The samples are packed tighter than real talk should be, because one line has to show a person. Don't copy the density.

| Who | How they talk | Sample |
|---|---|---|
| **Willowbrook** | They have known him since he was small. On the first morning nothing has happened yet: no light, no wand, no danger | |
| Elder Maren | bad knees, sits and arranges people, writes to all the other elders and has never met one | "Come in or stay out, but shut the door." |
| Hobb | has the story before it happened and gets the numbers wrong | "Dell saw the guy! Ten feet tall. No, twelve, with the crown." |
| Dell | complains, finishes nothing | "I'm going out in a minute. I'm just talking to Hobb." |
| Marta | taught him to fish, no compliments, can't walk to the water anymore | "I can't walk to the river anymore. It's my knees." |
| Corwin | talks to the boat more than to you | "No. He wouldn't ask. But all he does now is sit in the house, so I'm building it anyway." |
| Pip | nine, one long sentence, wants a tool | |
| Odette | bakes because she's scared, half of it is said to Tam | "I can't leave the bread. Tam, get your fingers out of that." |
| Tam, Tilly | five and four, facts about the dog | "He did a sneeze! On me!" |
| Robin | twelve, bored | |
| Wat | tired, everything takes him a minute, always counting | "Don't tell me! I almost had it!" |
| Old Bram | on the bank since before light, has caught more than you | |
| Farmer Hazel | loud, busy, blames objects | |
| Greta | talks at chickens, notices you second | |
| **Leafhollow** | Nineteen small people who live long and are ashamed of having hidden | |
| Elder Thistlewane | apologizes for asking, asks anyway | |
| Burrlin | counts, worries, keeps a list | "The shelf's still full. I count it every night before bed anyway." |
| Fernie | asks about size | "How high is snow? Is it higher than me?" |
| Old Mosswick | forgets who's alive | "Is the pear tree still there? In the garden, by the wall?" |
| Fennel, Sorrel, Clover | shy; picks berries; saw something and nobody believes her | "I used to go up there for berries, by the old sanctuary." |
| Old Yarrow | can't keep a secret, believes he can | |
| **Stillwater** | Black water, nine years without lanterns | |
| Brisa | polite to customers, furious on paper | "I sold twenty barrels to the miners up in Stonehaven, and they haven't paid me." |
| Jasper | a talker, everything has a price. May be witty | |
| Quill | exact, counts change twice | "I'm three crowns short, and I have to count it again." |
| Old Garrow | hasn't stopped talking about one fish | "You got one? What did it look like?" |
| Lisbet | took on too much, hands full of glue | "I said I'd make sixty of them, and I've got four." |
| Rook | eight, measures fish, gets louder | "It was as big as the boat! It was, Mom!" |
| Pell, Nan | close to giving up; wants to get to her sister | "I'm sorry, the fish is a week old." |
| **Stonehaven** | Slow, literal, owe money, shut a man in | |
| Dorrum | embarrassed by kindness, talks about metal | |
| Kessa, Olm | writes debts down; carves, wants spellings | "Are you paying, or do I write it down?" |
| Granit | literal, off work, doesn't know what to do with himself | "I'm not supposed to be out here. I'm supposed to be in bed." |
| Pebble | sixty and a kid | "I'm sixty! That's still little, for us." |
| Tessa | a wasted trip, sore feet | "Three days up from Stillwater, and they tell me at the gate there's no iron." |
| **Frostwick** | Nobody has slept since the first night | |
| Hilde | runs the kitchen anyway, short-tempered | |
| Yorick | jolly from being alone in a shop | "You don't have to buy anything, come in and warm up." |
| Sunniva | hurt her hand, no fuss | "I hurt my hand on the ice drill, so I can't go out till spring." |
| Eskil | scared, pretending | "I sleep under the bed now. It's not so loud under there." |
| Inga, Bjarn, Torsten | too tired for whole sentences | "What day is it? I've lost track." |
| **Sunwell** | Its water costs somebody else | |
| Zafira | greedy, and she'd tell you so | "Fifteen. This one's torn, though. I'm taking that one out of your pay." |
| Nadim | goats first, people after | "The goats won't drink the well water. It comes up warm, and it tastes like metal." |
| Idris, Azim | water going everywhere; sells through anything | "Then just have one. They won't keep in this heat anyway." |
| Nerith | can't stop digging | "Please don't step there. There's an old wall under the sand." |
| Dalia, Kesh | fed up with sand and roads | |
| Auntie Sefa | doesn't take no | "Sit down, you just got here. I'll make some tea." |
| **Reedbank** | Boards up its walkways, children are sick | |
| Elder Wenna | hasn't sat down, whispers because people sleep | "Shh. I just got him down. What do you need?" |
| Sedge | gives stuff away, bad at business | "I'm not good at prices. If that's too much for the ring, just say so." |
| Odalie | digs graves, blunt, not spooky | |
| Wick, Orla, Old Rill | watch their feet | "I put in four boards yesterday, and three of them are gone." |
| Little Rush, Fen | kids with creatures | "I let them go, all three of them! They went right in the water." |
| **Emberstead** | Gets ready for a war | |
| Forgemaster Dagny | half her mind on the metal, thinks of her fire | "I came all the way down here, and Bruno's alone with the fire." |
| Bruno, Cinda | happy at work; sweeping | "I did this shelf an hour ago." |
| Old Tavin, Mira | shouts, mishears, may be funny; his tired daughter | |
| Smith Ulla, Ashby, Garnet | loud over hammers | "What? I can't hear you over this!" |
| Bryn | wants a sword | "I made a sword! It's kind of crooked. Do you want to see it?" |
| **The other side** | They talk like anybody. Poor, tired, not enemies | |
| Keeper Arlen | a night watchman | "Stay in the middle. The left side's loose, I haven't gotten to it yet." |
| Senna | a farmer, dirt and nothing else | "My big field was on one of the pieces that fell. This is what I've got left." |

What each of them wants and how it changes with the story is in their file, `content-src/towns/people/<town>.ts`.

## 3. Things, not signs

What happened in a place is told by a **thing** somebody left: a glove that is too narrow, a chair in front of a switch, a hat on a lamp, a coat with a square cut out of it.

- The player sees it first. Touching it gives at most **two short lines** (94 letters), about what is there and never what it means. If the picture is enough, touching gives nothing.
- It is Finn who looks: "I can't get my hand in this glove. It's way too narrow." No room gets two texts.
- **Not one noun and a period.** "Rope." is a label. "The rope's worn thin." is a look.
- In the maps: `thing(id, tile, text?, { cond, script, w, h })` in `content-src/lib/things.ts`. It checks the length when the maps are built.
- Signposts carry names and ways and nothing else: "Frostwick". "North: Frostwick. East: Ancient Crossroads."
- Blocked ways, locked doors and rooms have no instructions. Touching them gives what he sees: "It won't open." Never a spell's name (tests/no_solution).
- A paper somebody wrote is a `letter` step in a script, or the field `letter` of an item: one page, at most 13 lines.

## 4. Other texts

### Dialogue
- One speech is normally one box. No scene has more than fourteen boxes: then control goes back to the player, and the rest comes on a later screen.
- A line must be true before and after the ruin of the town is finished, or carry a condition. After the ending `is:finale` still holds, so a line for it needs an `ending_seen` line above it.
- A shopkeeper doesn't recite the stock: the shop window shows it. The prompt stays "<Name>: What will it be?" with "Buy" and "Talk". A line about something that is sold once needs a
  second line for when it is gone (`bought.<shop>.<stock index>` just above it).
- Somebody who has just been given something doesn't talk as if weeks had passed. Use a flag that begins with `t.` for the minute after.
- Lines about prices and amounts match the tables. A shop price in dialogue only where a test ties the two together.

### The goal, and Oswin on the way
Where, never how. The quest log has the exact way ("just east of Stonehaven, a town in the mountains north of Stillwater"). Oswin gives the name, the town, the direction from where they stand ({way}) and
then he is off on something else. No two of his goal lines are built alike.

### Quests
- Each open stage of the log can be read cold a week later: who asked, what they want, where that is, what to do next. The "done" stage is one plain sentence.
- The trouble comes first, the favor comes out of it. Something can be **seen** afterward, and the giver has a new line.
- They must not all be the same story (gruff person, unspoken fondness, small object, dry last line). One ends badly, one ends in nothing, in one somebody is simply greedy and stays that way.
- People say why they give this object, or complain about the price, or just hand it over. The card says what it does.
- Rewards and counts match the script.

### Items, rings, spells, keepsakes
- Items: what it is and who it's for. "A pie from Odette for Elder Maren in Willowbrook."
- Rings: second person, present tense, what it does. "You walk faster." Small and large versions of an effect use "a little" and "much". Verb: "wear".
- Spells: what it is, in a few words. Not what to use it on.
- Keepsakes: what lay there, and one thing somebody did with it. "The string's been chewed."

### Messages and menus
- Finding things: "You found a small key! It opens one locked door in here." The one place where an exclamation mark is normal.
- Refusals: one plain sentence. "You don't have enough crowns." An error says what the player can do about it. What only a developer understands goes to the console.
- Rows, buttons and titles are shown in sentence case ("Save and quit to title"). In `src/game/ui.ts` they are typed in capitals, because they are keys, and `nice()` turns them. Text with small letters in it is left alone.
- When he runs out of hearts: "You went down."
- Digits for prices and counts shown as data ("30 crowns", "3/8"), words inside sentences ("four heart fragments").
- The test menu (Pause, Debug) is there for everybody, because the owner uses it. Its rows are for testing and may name places and guardians before the story does.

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

Placeholders: {hero}, {dog} and {way} (the direction of the goal, from where he stands) work in script lines
(say and choice); {hero} and {dog} also in
the ending and credits text only. They do not work in quest text, item text,
signs or one-line NPC texts: write "your dog" there.

## 5. American English

Spelling: color, neighbor, traveler, gray, harbor, armor, license, synthesized, center, plow, toward, afterward, northeast (one word).

| Not | But |
|---|---|
| round the house, all round it | around |
| Mum, post, posted, queue, washing | Mom, mail, mailed, line, laundry (a washing line on the picture is a clothesline) |
| have you got, have you a, I've not | do you have, I haven't |
| shall, shan't, needn't, mustn't | will, won't, don't have to, can't |
| fetch | get (the dog may fetch) |
| cross with him, clever of you, lovely, dear, quite | mad at him, or say what it is |
| Mind the step. Mind your head. | Watch the step. Watch your head. |
| at the weekend, half six, a fortnight | on the weekend, six thirty, two weeks |
| I should have liked, I'd rather you, would you mind | I wish, don't, can you |
| any more (time) | anymore |
| anyone gone to look? as well, ever so, a bit of | too, really, some |

Torch, lift and biscuit are right only where an American would say them: a torch here burns, somebody lifts something, and Biscuit is the dog. tests/american reads every text.
No slang that dates: no "okay, cool", no "dude".

## 6. Words and names

The table of every made-up word, who explains it and what is gone for good is in [PLAYER_KNOWLEDGE.md](PLAYER_KNOWLEDGE.md), part 0. tests/banned_words reads every text for them, for whisper, hum, hush and ancient in
speech, for dashes and semicolons, and for "not X, but Y".

| Word | Use |
|---|---|
| gateway | One of the eight old doorways, each inside a ruin. Lower case. It **shuts**. Townspeople say what they see: "a purple light". |
| the stone | What holds a gateway open. In the log "4 of 8 stones". |
| the hole at your fishing spot | The Breach. That name is on the map only. |
| the other side | Vaelkor's world. "The Veil" is what Oswin's books call it, and the name on the map. The big light there is "the light". |
| ruin | What people call the eight. Each has its name. "Dungeon" is for the interface ("Dungeon map"). |
| the wand | Finn carries it. It strikes, shoots and casts: Strike, Wand shot, Cast. |
| spell | Names with a capital: Flame, Frost, Telekinesis, Gale, Lightning, Revelation, Blink, Echo. |
| waystone | Lower case. It **lights up** when touched, then you can **travel** to any other one you've lit. |
| crowns | The money. Lower case. |
| heart, heart fragment | "Four heart fragments make one new heart." |
| small key, gateway key, map, compass | Lower case in sentences. The gateway key opens "the big door". |

### Places

- Regions (`src/content/regions.json`): Willowbrook and the south, The Elderwood, The Crossroads, The Lake, The Mountains, The Snowfields, The Desert and the Ash, The Marsh, The Veil's Edge.
- Towns: Willowbrook, Leafhollow, Stillwater, Stonehaven, Frostwick, Sunwell, Reedbank, Emberstead.
- Ruins, in pairs that open together (the first pair has an order, with the cork vest in between): Overgrown Sanctuary, then Sunken Palace. Forgotten Mines, Whispering Tower. Buried Citadel, Hollow Crypt. Shattered Fortress, Fractured Temple.
- Caves: Mossy Hollow, Rootmaw Burrow, Dripping Grotto, Gloomwing Roost, Windy Pit, Cragback Den, Frostcap Grotto, Rimefang Lair, Glass Warren, Whisper Vault, Sundered Gallery, Cinder Throne.
- On the other side: the settlement, the old fields, the light, the citadel.
- Floors and rooms of the ruins and the houses: as in the dump. Tests quote several.

### Where things are (checked against the map; use these in hints)

| Place | Where |
|---|---|
| Fishing spot and the hole (the Breach) | A short walk east of Willowbrook. |
| Overgrown Sanctuary | Just north of Leafhollow (a little east). Northwest of Willowbrook. |
| Sunken Palace | In the lake, just southwest of Stillwater. Northeast of Willowbrook. |
| Forgotten Mines | East of Stonehaven (a little north). |
| Whispering Tower | North of Frostwick. |
| Buried Citadel | Just northeast of Sunwell. |
| Hollow Crypt | Just southeast of Reedbank. |
| Shattered Fortress | East of Emberstead. |
| Fractured Temple | In the far east: from Stonehaven straight east, past the Forgotten Mines, to the edge of the map. From Willowbrook that is northeast. |
| Leafhollow | Northwest of Willowbrook, west of the Ancient Crossroads. |
| Stillwater | Northeast of Willowbrook, southeast of the Ancient Crossroads. |
| Stonehaven | North of Stillwater, in the mountains. |
| Frostwick | In the snow, north of the Ancient Crossroads and west of Stonehaven. |
| Sunwell | In the desert, east of Stillwater. |
| Reedbank | In the marsh, west of Willowbrook (a little north) and south of Leafhollow. |
| Emberstead | By the volcano, far east of Willowbrook and south of Sunwell. |
| Mossy Hollow (Heartseed) | West of Leafhollow. |
| Rootmaw Burrow (Rootmaw) | Just south of Leafhollow. |
| Dripping Grotto | Southwest of Willowbrook. |
| Gloomwing Roost (Gloomwing) | West of Stillwater. |
| Windy Pit (starmetal ore) | Northwest of Stonehaven, on the way to Frostwick. |
| Cragback Den (Cragback) | Northeast of Stonehaven, east of Summit Pass. |
| Frostcap Grotto (Frostcap) | West of Frostwick. |
| Rimefang Lair (Rimefang) | Northeast of Frostwick. |
| Glass Warren (Glass Scarab) | Southeast of Sunwell. |
| Whisper Vault (Soul Lantern) | South of Reedbank. |
| Sundered Gallery | South of the Fractured Temple. |
| Cinder Throne (Cinderlord) | South of Emberstead. |
| On the other side | From where he arrives: the big light is north, the old fields east, the settlement west. The citadel is north past the light. |

Before you write any other direction, check it in the dump: overworld entries
show tile position and map cell (letters run west to east, numbers north to
south).

### People, items, rings, fish

Titles are part of a name: Elder Maren, Elder Thistlewane, Elder Wenna, Elder Ysmere, Warden Brakka, Forgemaster Dagny, Sage Halvenne, Keeper Arlen, Old Garrow, Old Brannoch, Auntie Sefa, Little Rush. The hero is
called Finn and the dog Biscuit unless the player says otherwise; in text always {hero} and {dog}. Some ids keep an older name (`tobin` is Jasper, `mika` is Eskil, `em_forge_valka` is Dagny).

The lists of items, rings, spells, fish and keepsakes are in `src/content/`. The two rings of the lodestone: **Lodestone Ring** and **Magnet Band** (their ids are the other way around).

A new name needs a different first letter or a different length from everybody else in its town and in the story.

## 7. Where text lives

| Text | Edit here | Then |
|---|---|---|
| Main story, Oswin's talk, endings | `src/content/scripts/story.json`, `vest.json`, `veil.json` | |
| What is said inside filmed scenes | `src/content/scenes/*.ts` | |
| Credits | `src/content/text/story.json` | The credits show nothing else. |
| Goals | `src/game/goals.ts` | |
| Townspeople, side quests, quest log | `content-src/towns/people/<town>.ts` | `npx tsx content-src/towns/gen.ts` (rewrites `town_*.json`, `quest_*.json`, `quests.json`, `looks/towns.json`, `roster.ts`: never edit those) |
| Outdoor townspeople: where they stand, one line that is always true | `content-src/overworld/towns.ts` | `npm run build:maps` |
| Things, signposts and shut ways of the open world | `content-src/world/` | `npm run build:maps` |
| Ruins, caves, houses, the other side: things, doors, room names | `content-src/maps/*.ts` | `npm run build:maps` |
| Hints (only for who asks) | `src/content/hints/hints.json` | |
| Items, rings, spells, fish, shops, keepsakes, enemies | `src/content/` | |
| Pick-up messages, waystones, fires, doors, obstacles | `src/game/game.ts`, `src/game/behaviors.ts` | |
| Menus, help pages, fishing, naming | `src/game/ui.ts`, prompts in `src/game/tips.ts` | |
| Card titles, notices | `src/platform/hud.ts`, `src/game/script.ts` | |
| Names over health bars, what is called out in the last fight | `src/game/bosses/*.ts` | |
| Touch buttons | `src/platform/touch.ts`, `touchLayout.ts` | |

Tests quote some wording: search `tests/` for the words before changing a line. Change the quoted words together with the text, and never loosen the check. A text that still has to be
written for its place is listed in `tests/unwritten.ts` and `tests/unwritten_words.ts`; both are empty when nothing is owed.
