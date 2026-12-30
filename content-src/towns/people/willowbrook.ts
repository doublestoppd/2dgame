// WILLOWBROOK - friendly fishing village; they know the hero by name.
// The lines without a condition are heard on the first morning, before the
// hero has the wand: nothing has happened yet.

import { giver, R, look, looks, npc, outside, quest, say, skinsFrom } from '../kit';

skinsFrom(0);

// ---------------------------------------------------------------- people
npc('willowbrook', 'wb_home', 'nell', {
  name: 'Nell', look: look('human', '#a04a5a', '#8a8a8a'),
  hooks: [
    { when: 'quest:q_wb_dog=fetch,item:smoked_fish', run: R('q_wb_dog', 'turnin') },
    { when: 'quest:q_wb_dog=fetch', run: R('q_wb_dog', 'remind') },
    { when: 'is:wand,!quest:q_wb_dog', run: R('q_wb_dog', 'offer') },
  ],
  meet: { when: 'quest:q_wb_dog=done,!ending_seen', says: ["Does he want tea, or a bowl of water? I don't like to ask him myself.", '@hero Tea, please. In a bowl.'] },
  lines: [
    ['ending_seen', "Fishing again? Good. Bring back something nice and I'll cook it for supper."],
    ['is:finale', "One more trip, is it? Your mother would've told you not to go. Then she'd have packed your bag."],
    ['tiers>=2', "{dog} looks worn out, {hero}. Let him have an hour by the fire before you go."],
    ['tiers>=1', "You're home! I aired your bed. Sit down and tell me everything. No, eat first."],
    ['is:wand', "Rest here whenever you need to. I'll keep the fire in, and I won't ask what that stick is for."],
    [null, "Are you still here? Old Bram will have caught all the good ones. Off you go, the pair of you!"],
  ],
  morning: { says: ["Are you still here? Old Bram will have caught all the good ones. Off you go, the pair of you!", "{dog}'s sitting by the door, look. He's got more sense than the two of us.", [['if', 'op.nell_door', 'm_door'], ['set', 'op.nell_door'], 'Right.', ['move', 'nell', '@morning:5:5', 0, 44], ['face', 'nell', 'left'], ['sfx', 'door'], ['wait', 0.3], "There. The door's open, it's a lovely morning, and all the warm's getting out.", ['end'], ['label', 'm_door'], "In or out, {hero}! In or out!"]] },
});
npc('willowbrook', 'wb_elder', 'maren', {
  name: 'Elder Maren', look: look('human', '#6a4a7a', '#d8d8d8'),
  hooks: [
    { when: 'quest:q_wb_pie=deliver,item:warm_pie', run: R('q_wb_pie', 'turnin') },
    { when: 'quest:q_sw_festival=invite,!q.sw_festival.maren', run: R('q_sw_festival', 'maren') },
  ],
  meet: [{ when: 'is:wand,!dungeon:d01,!dungeon:d02', first: true, says: [
    "{hero}! The whole village saw that light. What happened out there?",
    '@hero A man came out of it. There was an old man there, too. Oswin. He tried to stop him.',
    'Is he all right?',
    '@hero No.',
    'Oh, {hero}. Sit down a minute.',
    "@hero I can't. There's another light, at Leafhollow. I've got to close it.",
    'You? Why does it have to be you?',
    '@hero He gave me his wand.',
    "Then take the north road to the crossroads, and go west. Ask for Elder Thistlewane. We've written to each other for years.",
    'And {hero}? Be careful.',
  ] }, {
    // He never came by before he went to the woods.
    when: 'dungeon:d01,!tiers>=1,!met.wb_elder_maren', id: 'woods', says: [
      ['set', 'met.wb_elder_maren'],
      "{hero}! There you are! I've been asking after you ever since that light by the lake.",
      "@hero There was one in the woods, too. We've closed it.",
      "You have? I've never known you close a gate behind you, {hero}. Well done!",
      "@hero There's another, out in the lake at Stillwater.",
      "Then ask the harbourmaster there, north-east of here. Nobody knows that water better.",
    ],
  }, { when: 'dungeon:d01,!tiers>=1', id: 'woods', says: [
    '@hero The light in the woods is gone.',
    "Is it? Oh, well done! Let me look at you. Have you got all your fingers?",
    "@hero There's another, out in the lake at Stillwater.",
    "Then ask the harbourmaster there, north-east of here. Nobody knows that water better.",
  ] }],
  lines: [
    // One place at a time, and what Maren knows is who to ask for there.
    ['ending_seen,quest:q_sw_festival=done', "My knees! I danced till two. Elder Thistlewane saw the lake, said Oh, and walked straight into it."],
    ['ending_seen', "Listen to that. Children shouting, hens, somebody dropping a bucket. I missed it. Thank you, {hero}."],
    ['is:finale', "There's only the first one left, isn't there? The one by the lake. Sleep in your own bed tonight, {hero}. Go tomorrow."],
    ['tiers>=3,dungeon:d07', "The far east, past the mountains? I don't know a soul who's been there. Take plenty of tonics."],
    ['tiers>=3', "Emberstead? It's a forge town by the volcano, a long way east. Dagny runs it. Let her shout. She means well."],
    ['tiers>=2,dungeon:d05', "Reedbank? That's west of here, out in the marsh. Ask for Elder Wenna. Nothing happens there without her noticing."],
    ['tiers>=2', "Sunwell? It's a town in the desert, east of Stillwater. There's a sage there, Halvenne. She knows more about old ruins than anyone."],
    ['tiers>=1,dungeon:d03', "Frostwick? That's up north, in the snow. Hilde keeps the inn there. She'll feed you, hungry or not."],
    ['tiers>=1', "Stonehaven? It's in the mountains, north of Stillwater. Ask for Brakka, the Warden. She'll give you a straight answer."],
    ['dungeon:d01,has_vest', "What's that you're wearing? Corks? Well. I've heard worse ideas."],
    ['dungeon:d01', "The harbourmaster in Stillwater, {hero}, north-east of here. And take a scarf. It's always windy on that breakwater."],
    ['is:wand', "Leafhollow, {hero}. Ask for Elder Thistlewane. And eat something first."],
    [null, "Good morning, {hero}. Is {dog} behaving himself? He went off with my slipper last week."],
  ],
  morning: { says: ["Good morning, {hero}. Is {dog} behaving himself? He went off with my slipper last week.", "Shouldn't you be at the lake by now? I set my clock by you two.", "He's looking at my slippers again. Do take him fishing, {hero}."], met: "An old man with a beard? He came to my door and asked about a purple light. I showed him my lamp." },
});
npc('willowbrook', 'wb_store', 'hobb', {
  name: 'Hobb', look: look('human', '#c4963e', '#6b4226', 'cap', '#7a3d3d'), shop: 'wb_store',
  meet: { when: 'is:wand,!tiers>=1', says: [
    "Dell saw him from his boat. Ten feet tall! Twelve, with the crown on. You were there, {hero}. Was it twelve?",
    '@hero He was quite tall.',
    'Twelve, then.',
  ] },
  lines: [
    ['tiers>=2', "The traders are back! I've got salt, {hero}. Real salt! Dell nearly cried."],
    ['tiers>=1', "First cart in weeks came through this morning. Whatever you're doing out there, keep doing it."],
    ['bought.wb_store.2', "Red Tonics and bait, same as ever. Fish bite sooner on the bait, and you catch better ones."],
    [null, "Red Tonics if you're hurt, bait if you're fishing. And look, a heart fragment! I found it on the river bank. It's 90 crowns.", "Collect four of those and you'll be tougher than you were. My gran swore by them."],
  ],
  morning: { says: ["Red Tonics if you're hurt, bait if you're fishing. And look, a heart fragment! I found it on the river bank. It's 90 crowns.", "Still here? You're letting the trout sleep in.", "That's three times round the shop. Are you buying, or does {dog} just like the smell?"], met: "The old fellow with the beard? He was in here first thing. I sold him a candle. He wanted a purple one." },
});
npc('willowbrook', 'wb_store', 'dell', {
  name: 'Dell', look: look('human', '#5a7a4a', '#1f1a24'),
  lines: [
    ['ending_seen', "I promised you supper, didn't I? Friday. And I've got a bone here as long as {dog}."],
    ['is:finale', "You're going back out there, aren't you? Supper's on me when you get home. And a big bone for {dog}."],
    ['restored.d02', "My cousin in Stillwater says you can see right to the bottom of the lake again. She says it was you. Was it?"],
    ['is:wand', "I was out in my boat when that light came, and somebody walked out of it! I've never rowed so hard in my life."],
    [null, "No salt again! A month, it's been. My cousin says the lake's gone bad up at Stillwater, and the boats have stopped."],
  ],
  morning: { says: ["No salt again! A month, it's been. My cousin says the lake's gone bad up at Stillwater, and the boats have stopped.", "I'm going out in the boat as soon as I've finished leaning on this.", "Still leaning. You go on, or there'll be nobody at the lake at all."] },
});
npc('willowbrook', 'wb_tackle', 'marta', {
  name: 'Marta', look: look('human', '#3d5a8c', '#8a8a8a', 'straw', '#d8c690'), shop: 'wb_tackle',
  hooks: [
    { when: 'quest:q_wb_lure=fish,fish_caught>=5', run: R('q_wb_lure', 'turnin') },
    ...giver('q_wb_lure'),
  ],
  talkHooks: [{ when: 'quest:q_wb_lure=fish', run: R('q_wb_lure', 'remind') }],
  lines: [
    ['tiers>=2', "If I had your legs I'd fish everywhere. Eels in the marsh at Reedbank, pike up in the snow, and goodness knows what in that hot pool under the volcano, at Emberstead."],
    ['restored.d02', "Go and fish at Stillwater, now it's clean. There's catfish in that lake with better whiskers than my father had."],
    [null, "Wait for a real bite, then pull at once. Too early and it's gone. You know that, {hero}. You just don't do it."],
  ],
  morning: { says: ["Wait for a real bite, then pull at once. Too early and it's gone. You know that, {hero}. You just don't do it.", "Your fishing spot's by the lake, over the bridge. It hasn't moved. I'd have heard.", "You've got a rod, a dog and a lake. What else do you want, a band?"] },
});
npc('willowbrook', 'wb_boatshop', 'corwin', {
  name: 'Corwin', look: look('human', '#8c5a3d', '#3b2a20'), shop: 'wb_boatshop',
  hooks: [
    { when: 'quest:q_wb_boat=timber,item:ironwood', run: R('q_wb_boat', 'turnin') },
    // The plank is in Leafhollow, and nobody can leave Willowbrook on the first morning.
    ...giver('q_wb_boat', 'is:wand'),
  ],
  talkHooks: [{ when: 'quest:q_wb_boat=timber', run: R('q_wb_boat', 'remind') }],
  lines: [
    ['quest:q_wb_boat=done,tiers>=2', "She's finished! She took to the water like a duck. That was your plank, {hero}."],
    ['quest:q_wb_boat=done', "Your plank's in the clamps, so don't lean on it. When she's done, people can go down the river and keep off those roads."],
    // Only on the first morning: later the offer or the reminder plays instead.
    [null, "Morning, {hero}. Mind the varnish, it's wet. If you're short of bait for today, it's on the shelf there."],
  ],
  morning: { says: ["Morning, {hero}. Mind the varnish, it's wet. If you're short of bait for today, it's on the shelf there.", "You leaned on it, didn't you? There's half a {hero} on my boat now.", "I'm leaving your elbow on her. It's good luck. Now go and catch something."] },
});
npc('willowbrook', 'wb_boatshop', 'pip', {
  name: 'Pip', look: look('human', '#d08a4a', '#a0522d'),
  lines: [
    ['tiers>=2', "Corwin says I can build my own boat when I'm bigger. I'm going to call it {dog}."],
    ['is:wand', "Is that a real wand? Can it make a fish? Go on, make a fish!"],
    [null, "I'm not allowed to touch the saw. Or the big chisel. Or the other saw. I'm really good at sweeping, though."],
  ],
  morning: { says: ["I'm not allowed to touch the saw. Or the big chisel. Or the other saw. I'm really good at sweeping, though.", "I've swept it three times. Now I'm sweeping the broom.", "Are you going to the lake? Can I come? No. I know. The sweeping."] },
});
npc('willowbrook', 'wb_house1', 'odette', {
  name: 'Odette', look: look('human', '#a04a5a', '#c9a24e'),
  hooks: [
    { when: 'quest:q_wb_pie=deliver', run: R('q_wb_pie', 'remind') },
    ...giver('q_wb_pie'),
  ],
  lines: [
    ['ending_seen', "There you are! I made you a pie, but you took too long, so I made you another one."],
    ['is:finale', "I'm baking you a pie for when you get home, {hero}. So you have to come home. That's how it works."],
    ['tiers>=1', "You're thinner, {hero}. Don't they have bread out there? Sit. Eat."],
    ['is:wand', "We all saw that light. Tam won't go outside. Are you all right, {hero}? You've gone a funny colour."],
    [null, "Maren says the pie was very good. She sent the dish back already. Empty!"],
  ],
  morning: { says: ["Mind the tray, it's hot! What are you after, {hero}? There's no pie till Maren's had hers.", "If you're going to stand there, hold this. No? Then go and fish, love.", "The oven's hot, the floor's full of dog, and you're late for the lake. Out!"] },
});
npc('willowbrook', 'wb_house1', 'tam', {
  name: 'Tam', look: look('human', '#d08a4a', '#6b4226'),
  lines: [
    ['ending_seen', "{dog} played with me all morning! He's the best dog there is."],
    ['tiers>=3', "{dog} looked at me like he didn't know me. Is he all right?"],
    ['is:wand', "{dog} said good morning to me! He really did! Gran says I made it up."],
    [null, "Can {dog} come and play? He's the best at fetch. He just never gives the stick back."],
  ],
  morning: { says: ["Can {dog} come and play? He's the best at fetch. He just never gives the stick back.", "What if I throw it, and you bring it back? Somebody's got to.", "{dog} keeps looking at the lake. Is there a better stick over there?"] },
});
outside('willowbrook', 'bram', 'Old Bram', [
  ['ending_seen', "A purple fellow came through that light yesterday, and asked me what a trout was. I lent him my rod."],
  ['tiers>=1', "It's still there, that light. We take turns to watch it. The trout have got used to it. Try the spot west of the village."],
  ['is:wand', "Did you see that light? The whole river went purple! Every trout in it has gone to the bottom, and I don't blame them."],
  [null, "Morning, {hero}. River's high, so the trout are biting. I've had two already."],
], { says: ["Morning, {hero}. River's high, so the trout are biting. I've had two already.", "You're usually out at the lake by now. It's over the bridge, same as yesterday.", "That's four. Would you like me to catch yours as well?"], met: "That old fellow on the bridge asked me about a purple light. I told him I'd seen a purple trout. He wrote it down." });
outside('willowbrook', 'tilly', 'Tilly', [
  ['ending_seen', '{dog}! Come here, {dog}! Oh, his nose is wet!'],
  ['is:wand', "{dog} won't chase my stick. He just looks at it. Is he cross with me?"],
  [null, '{dog}! Come here, {dog}! Oh, his nose is wet!'],
], { says: ["{dog}! Come here, {dog}! Oh, his nose is wet!", "He did a sneeze! On me!", "He keeps looking at the bridge. Is that where his friends are?"], met: "That old man has got a really long beard. I asked him if it was real. It's real." });
outside('willowbrook', 'hazel', 'Farmer Hazel', [
  ['gone.overworld.gate_rubble_willowbrook_w', "The rocks are off the west road! I can sell my pumpkins in Reedbank again. They can't grow a thing in that marsh."],
  ['is:wand', "There are creatures on the roads now. I'm not taking my cart out in that. And rocks have come down on the west road, too."],
  [null, "Have you come to look at my pumpkins? Biggest I've ever grown. Don't let {dog} dig there!"],
], { says: ["Have you come to look at my pumpkins? Biggest I've ever grown. Don't let {dog} dig there!", "I've lost a wheel off my cart, so nobody's going west today. I had one job for that pin.", "I put a turnip in where the pin goes. It held as far as the hedge."] });
outside('willowbrook', 'robin', 'Robin', [
  ['tiers>=2', "Is it true you've been up in the mountains? I've never been past the crossroads. What's it like?"],
  ['is:wand', "Is it true you saw who did it? Hobb's telling everyone he was ten feet tall."],
  [null, "Going fishing? Corwin's got bait, at the south end of the village. And tell Pip he still owes me a marble."],
], { says: ["Going fishing? Corwin's got bait, at the south end of the village. And tell Pip he still owes me a marble.", "You won't get up the north road for sheep. Wat's counting them. He's been counting them since six.", "I told him there are seven. He said that was cheating."], met: "Who was that old man? He said good morning to me, and then he said it to the waystone." });
outside('willowbrook', 'greta', 'Greta', [
  // (It has to have been lit for a while.)
  ['ws.willowbrook,dungeon:d01', "That old stone's been lit up ever since you touched it. My hens love it. They sleep on top of it now."],
  ['is:wand', "That old stone at the north end went warm when the light came, and it's still warm. It's never done that before. My hens won't go near it."],
  [null, 'Shoo! Out of there! Not you, {hero}. The hens are in my beans again.'],
], { says: ["Shoo! Out of there! Not you, {hero}. The hens are in my beans again.", "The goose? He isn't mine. He isn't anybody's. He just came.", "I gave him a cabbage. He gave it back."] });

// Wat counts his sheep in the lane north of the village on the first morning (scripts opening_wat, opening_lane),
// and is up by the windmill with them afterwards.
looks.wat = { species: 'human', skin: '#c99670', hair: '#8a8a8a', coat: '#6f8a5a', legs: '#4a3b2a', hat: 'straw', hatColor: '#c9a24e' };
outside('willowbrook', 'wat', 'Wat', [
  ['ending_seen', "Seven. All here, all fat, and not one of them knows what you did. I told them. They went on chewing."],
  ['tiers>=1', "I count them with my eyes shut now. I just listen for the one that coughs."],
  [null, "They all ran home when that light came. I counted them at the gate, going past like cannonballs. Seven! First time I've ever got to the end."],
]);

// ---------------------------------------------------------------- quests
quest('willowbrook', 'q_wb_pie', 'A Pie for Elder Maren', 'Odette', {
  deliver: "Odette baked a pie for Elder Maren. Take it to Maren in her house, next door to Hobb's shop in Willowbrook.",
  done: "You took Odette's pie to Elder Maren. She gave you 25 crowns.",
}, {
  offer: [
    say('Odette', "Careful, that tray's hot! Are you busy, {hero}? I promised Elder Maren a pie, and I can't leave my bread."),
    say('Odette', "Could you run it over while it's warm? Her house is next door to Hobb's shop."),
    ['give', 'item:warm_pie', 'q.wb_pie.item'],
    ['quest', 'q_wb_pie', 'deliver'],
  ],
  remind: [say('Odette', "That pie's getting cold, {hero}! Elder Maren's house, next door to Hobb's shop.")],
  turnin: [
    ['if', 'is:wand', 'after'],
    say('Elder Maren', "Is that one of Odette's? I could smell it from the door. Thank you, {hero}."),
    ['goto', 'pie'],
    ['label', 'after'],
    say('Elder Maren', "Is that a pie? Oh, bless her. Sit down and have a slice before you go. That's an order."),
    ['label', 'pie'],
    ['take', 'warm_pie', 1],
    say('Elder Maren', "And here, for your trouble. No, take it. I'll only spend it on more pie."),
    ['give', 'crowns:25', 'q.wb_pie.reward'],
    ['quest', 'q_wb_pie', 'done'],
  ],
});

quest('willowbrook', 'q_wb_lure', 'Five Fish for Marta', 'Marta', {
  fish: 'Marta at the Willowbrook tackle shop wants to see you catch five fish, in any water. Catch them, then go and tell her.',
  done: "You caught five fish. Marta gave you the Angler's Ring.",
}, {
  offer: [
    say('Marta', "There you are, {hero}. When did you last show me a decent catch? I taught you better than that."),
    say('Marta', "Catch me five fish. Any water, any size. Then come and tell me, and I'll give you my father's ring."),
    ['quest', 'q_wb_lure', 'fish'],
  ],
  remind: [say('Marta', "That's not five yet, {hero}. Wait for a proper bite before you pull. You always were too quick.")],
  turnin: [
    say('Marta', "Five! And you didn't fall in once. All right. I said I'd give it to you, and I will."),
    say('Marta', "My father wore this every day. Don't drop it in the river."),
    ['give', 'ring:angler', 'q.wb_lure.reward'],
    ['quest', 'q_wb_lure', 'done'],
  ],
});

quest('willowbrook', 'q_wb_dog', 'A Fish for the Dog', 'Nell', {
  fetch: 'Ask Jasper at the Stillwater inn for a smoked lakefish, then bring it to your neighbour, Nell, at your house. Stillwater is north-east of Willowbrook.',
  done: 'Your dog ate the smoked lakefish. Nell gave you a heart fragment.',
}, {
  offer: [
    ['if', 'ending_seen', 'later'],
    ['if', 'restored.d01', 'home'],
    say('Nell', "{hero}! I saw that purple light from the window. Are you hurt?"),
    say('{hero}', "No. There was an old man, Nell. He..."),
    say('Nell', "What old man? No. Sit down, you're shaking. Tell me when you can."),
    say('{hero}', "{dog}'s not himself, either."),
    ['goto', 'see'],
    ['label', 'home'],
    say('Nell', "{hero}! There you are! I've been at that window ever since the light by the lake. Are you hurt?"),
    say('{hero}', "I'm fine, Nell. But {dog}'s not himself."),
    ['label', 'see'],
    say('Nell', "I can see that. He's staring at your almanac as if he's reading it."),
    say('Nell', "Then we'll feed him. He'd do anything for a smoked lakefish."),
    ['goto', 'ask'],
    ['label', 'later'],
    say('Nell', "Look at the pair of you. Thin as rakes. {dog} should have a smoked lakefish. He always loved those."),
    ['label', 'ask'],
    say('Nell', "Ask Jasper at the inn, if you get as far as Stillwater. He trades in fish. He'll have one."),
    ['quest', 'q_wb_dog', 'fetch'],
  ],
  remind: [say('Nell', "Did you ask Jasper at the Stillwater inn for that smoked lakefish? I've got a plate ready for him. The good one.")],
  turnin: [
    say('Nell', "Oh, you got one! Hold it out for him. Let's see."),
    ['take', 'smoked_fish', 1],
    ['sfx', 'bite'],
    say('Nell', "One bite! That's our {dog}. I was worried for nothing."),
    ['if', 'ending.release', 'plain'],
    ['if', 'ending.union', 'union'],
    say('Oswin', 'Thank you. That was very kind of you.'),
    ['goto', 'spoke'],
    ['label', 'union'],
    say('{dog}', 'Thank you, Nell! Is there another one?'),
    ['label', 'spoke'],
    say('Nell', 'Did he just...'),
    say('{hero}', 'He does that now.'),
    say('Nell', "I need to sit down. Here, take this, {hero}. I dug it up in your garden."),
    ['goto', 'pay'],
    ['label', 'plain'],
    say('', '{dog} licks her hand, and then the floor.'),
    say('Nell', "Good boy. Oh, and this is for you, {hero}. I dug it up in your garden."),
    ['label', 'pay'],
    ['give', 'fragment', 'q.wb_dog.reward', 'Nell'],
    ['quest', 'q_wb_dog', 'done'],
  ],
  tobin: [
    say('Jasper', "A whole smoked lakefish, for a dog? That's my best fish. Who's asking?"),
    say('{hero}', 'Nell, in Willowbrook.'),
    say('Jasper', "Nell? She mended my coats all last winter. Here, take it. And tell her the sleeves are holding."),
    ['give', 'item:smoked_fish', 'q.wb_dog.item'],
  ],
});

quest('willowbrook', 'q_wb_boat', 'A Plank for Corwin', 'Corwin', {
  timber: 'Corwin at the Willowbrook boatyard needs a plank for his boat. Ask Burrlin at the shop in Leafhollow, north-west of Willowbrook, for ironwood.',
  done: 'Corwin got his ironwood plank. He paid you 60 crowns.',
}, {
  offer: [
    say('Corwin', "Best boat I've ever built, {hero}, and she hasn't got a keel. The ironwood never came."),
    say('{hero}', "Can't you use another wood?"),
    say('Corwin', "For a keel? No. And ironwood only grows up at Leafhollow."),
    say('Corwin', "If you're going up that way, ask Burrlin at the shop for a plank. There's 60 crowns in it for you."),
    ['quest', 'q_wb_boat', 'timber'],
  ],
  remind: [say('Corwin', "No ironwood plank yet? Burrlin has the shop in Leafhollow. I'm still open, by the way, boat or no boat.")],
  turnin: [
    say('Corwin', "Let me feel the weight of that. Oh, that's lovely. Pip, come and look at this!"),
    ['take', 'ironwood', 1],
    say('Corwin', "Here's your 60 crowns, {hero}. Now, hold this end. No, higher."),
    ['give', 'crowns:60', 'q.wb_boat.reward'],
    ['quest', 'q_wb_boat', 'done'],
  ],
  burrlin: [
    say('Burrlin', 'Ironwood, for Corwin the boat builder? I cut him that plank three years ago!'),
    say('Burrlin', "It's been holding my cellar door open. Take it, please. I don't want anything for it."),
    ['give', 'item:ironwood', 'q.wb_boat.item'],
  ],
});
