// STILLWATER - lake market town: black water, no guests, and nine years without lanterns

import { giver, R, look, npc, outside, quest, say, skinsFrom, type Step } from '../kit';
import { before, greet, ring } from './more';

skinsFrom(13);

/** The evening at the hole: Jo is there, with this same script. */
const EVENING = 'seen.evening,!veil.stabilised';
/** Jo says no, and comes around to it a stone later, not a minute later: how many stones it was when she said no. */
const ASKED = [1, 2, 3, 4, 5, 6, 7] as const;
const LATER = [...ASKED.map((k) => `q.sw_festival.asked${k},relics>=${k + 1}`), 'relics>=8'].map((c) => `quest:q_sw_festival=wait,${c}`).join('|');

// ---------------------------------------------------------------- people
npc('stillwater', 'sw_inn', 'brisa', {
  name: 'Brisa', look: look('human', '#3d7a8c', '#c9a24e'),
  hooks: [
    { when: 'quest:q_sw_letter=hoops,q.sw_letter.hoops', run: R('q_sw_letter', 'hoops') },
    { when: 'quest:q_sw_letter=done,dungeon:d03,!q.sw_letter.mine,!t.hoops_today', run: R('q_sw_letter', 'pay') },
    { when: 'quest:q_sw_letter=deliver', run: R('q_sw_letter', 'remind') },
    ...giver('q_sw_letter'),
  ],
  lines: [
    ['ending_seen', "Wipe your feet! I've got two of the tall ones upstairs, and I had to put a chair at the end of the bed for the rest of them."],
    ['quest:q_sw_letter=done,restored.d02', "Can't talk, sorry! Table four's been waiting since, there's no table four. Jasper, whose soup is this?"],
    ['quest:q_sw_letter=done', "They hold! I filled one with well water, and I stood here half the night looking at the floor. Now all I need is somebody thirsty."],
    ['restored.d02', "Sit where you like, if you can find a chair. I had to send Jasper out for spoons."],
    [null, "It gets into the curtains, that smell. I've washed them twice. Well, you can have the fire to yourself."],
  ],
});

npc('stillwater', 'sw_inn', 'tobin', {
  name: 'Jasper', look: look('human', '#7a5a3d', '#3b2a20', 'cap', '#3d5a8c'),
  hooks: [{ when: 'quest:q_wb_dog=fetch,!q.wb_dog.item', run: R('q_wb_dog', 'tobin') }],
  meet: [{ when: '!restored.d02', says: [
    "You buying? No? Okay, then you can sit, but you have to listen to me complain.",
    "I'm standing on the dock that night with a bucket of eels, good ones, I'm asking nine apiece. There's this light, way out by the Sunken Palace. And the whole lake goes black, right up to my boots.",
    '@hero What did you do with the eels?',
    "I ate eels! For a week! And then I sold a guy a barrel of the lake. As ink. Don't tell Jo, she's on the breakwater, and she's in a mood already.",
  ] }, { when: 'restored.d02,!met.sw_inn_tobin,!ending_seen', id: 'late', says: [
    ['set', 'met.sw_inn_tobin'],
    "Hey! Are you the one who went in the lake? Sit down, have a, Brisa! Is there any soup left? He's not paying!",
    "@hero I can't stay.",
    "Then take it with you. Is it true there's a dining room down there? With the plates still on it? What kind of plates?",
  ] }],
  lines: [
    ['ending_seen', "First one through with a cart, that was me! I traded a good coat for this one. It's got one sleeve. Feel that, though. What is that? Nobody over there would tell me."],
    ['is:finale', "How wide is that thing by the lake? Could you get a cart through it? I'm only asking."],
    ['tiers>=3', "I was out in Sunwell. They'll pay double for salt, and then they charge you for the water. Look at my nose."],
    ['restored.d02', "I had to buy the ink back. The guy came all the way from Emberstead for it. It'd gone clear on him."],
    [null, "Turnips again. You know what I'd give for a perch? I'd give, well, I've got four crowns and a turnip."],
  ],
});
before('stillwater', 'town_sw_inn_tobin', 'relics>=5,met.sw_inn_tobin,!quest:q_wb_dog=fetch', [
  say('Jasper', "Did you see those stairs, out on the east road? They go up, and then they stop. I went all the way up with my lunch, and there's nothing. It's a good place to eat, though."),
], 'met.stairs');

npc('stillwater', 'sw_shop', 'quill', {
  name: 'Quill', look: look('human', '#c4963e', '#1f1a24', 'cap', '#3d7a8c'), shop: 'sw_shop',
  lines: [
    ['ending_seen', "That's one over. No, you keep it. I must have counted wrong."],
    ['relics>=5', "It came out even last night. The first time since that light. I did it again to be sure, and then I was one off."],
    ['restored.d02', "People keep handing me wet money. It sticks together, and then you think you've got four, and it's five."],
    [null, "I'm three short. I've been three short since that light, every night. My father got cheated out of a boat like that, a crown at a time. Don't talk for a second."],
  ],
});
greet('stillwater', 'town_sw_shop_quill', [
  ['ending_seen', 'Pay me what you have, roughly. What do you need?'],
  ['restored.d02', "Dry your hands first, please. What do you need?"],
  [null, 'Exact change, please.'],
]);
ring('stillwater', 'town_sw_shop_quill', 'bought.sw_shop.2', [
  say('Quill', "There's one ring in the case. Don't bring it near the money. I lost a whole morning."),
]);

npc('stillwater', 'sw_house1', 'garrow', {
  name: 'Old Garrow', look: look('human', '#3d5a8c', '#d8d8d8', 'straw', '#d8c690'),
  hooks: [
    { when: 'quest:q_sw_catch=fish,fish.mirror_carp', run: R('q_sw_catch', 'turnin') },
    { when: 'quest:q_sw_catch=fish', run: R('q_sw_catch', 'remind') },
    { when: 'restored.d02,!quest:q_sw_catch', run: R('q_sw_catch', 'offer') },
  ],
  lines: [
    // (From here on he sits on the dock. While the lake is black nobody asks him about fish.)
    ['ending_seen', "It's this long now, the way I tell it. By spring it'll be up to here. What did you use, again?"],
    ['quest:q_sw_catch=done,relics>=5', "I had one follow the hook in, right up to the post there. He looked at me. Then Lisbet came out with the soup, and that was that."],
    ['quest:q_sw_catch=done', "Can you move your foot? You're in his way. If he comes up, he comes up there."],
    [null, "Fifty-two years, and I never missed a morning. I went down there with my pole the day after. I couldn't put it in. You couldn't see the hook."],
  ],
});

npc('stillwater', 'sw_house1', 'lisbet', {
  name: 'Lisbet', look: look('human', '#a04a5a', '#6b4226'),
  hooks: [
    { when: 'quest:q_sw_festival=copy,q.sw_festival.lantern', run: R('q_sw_festival', 'copy') },
    { when: 'quest:q_sw_festival=invite,q.sw_festival.maren,q.sw_festival.thistle', run: R('q_sw_festival', 'turnin') },
    { when: 'quest:q_sw_festival=ask|quest:q_sw_festival=wait|quest:q_sw_festival=invite', run: R('q_sw_festival', 'remind') },
    { when: 'restored.d02,!quest:q_sw_festival', run: R('q_sw_festival', 'offer') },
  ],
  lines: [
    ['ending_seen,quest:q_sw_festival=done', "Sixty! I made sixty, and then Rook sat on one. Go down to the dock, they're still lit. The one with ears drifted off, sorry, {dog}."],
    ['quest:q_sw_festival=done,relics>=6', "Thirty-four. Is that wax? It's wax. It's in my hair, isn't it?"],
    ['quest:q_sw_festival=done', "Cut, oil, glue. Cut, oil, glue. This one's {dog}, those are the ears. I know one's bigger, I ran out of oilskin."],
    [null, "I said I'd do lanterns this year. On the lake, like they used to, before the water did that. So that's one thing I don't have to worry about, I guess."],
  ],
});

outside('stillwater', 'jo', 'Harbormaster Jo', [
  ['ending_seen', "I lit the first one! My hands were shaking so bad I burned my thumb! Look at that! Rook, get down from there!"],
  [`${EVENING},veil.arrived`, "You're back already? What happened? Did they throw you out?"],
  [EVENING, "How long are you going to be in there?", "@hero I've never done it before, Jo."],
  ['is:finale', "The wind's all wrong tonight! It's blowing toward that light, from every side! Tie down anything you own!"],
  ['rook_home,restored.d02,relics>=5', "Is he out there? No? Then where is he? Rook! Rook! I want to hear you answer me!"],
  ['rook_home,restored.d02', "Nets are full! They went out at sunrise and they had to come back for more baskets! Watch that rope, watch it, you're standing in it!"],
  ['rook_home', "He's not getting in a boat until he's thirty! Stay by the posts out there, you hear?"],
  ['restored.d02', "He came home by himself! Soaked! He paddled it with his hands! I put the oars up on the roof!"],
  ['has_vest', "He's over there, on the rocks! Swim out and grab the boat! It'll come along if you pull!"],
  ['restored.d01', "Rook! Rook! The boat's gone, and he's in it! I can't see a thing without the beacon!"],
  ['beacon_stillwater', "Who lit my beacon? It's the middle of the day! No, leave it! Leave it on!"],
  [null, "Nobody goes out! I don't care what you've got to deliver! Things come up out of that water at night, out by the palace, and I've got a boy who can't swim!", "This? It's a vest, it's got corks in it! He won't wear it! I've had it on him twice!"],
]);
before('stillwater', 'town_stillwater_jo', 'quest:q_sw_festival=ask', [['run', R('q_sw_festival', 'jo')]]);
before('stillwater', 'town_stillwater_jo', LATER, [['run', R('q_sw_festival', 'jo2')]]);
before('stillwater', 'town_stillwater_jo', 'item:spyglass,rook_home', [
  say('Harbormaster Jo', "Hey! That's a ship's glass! Give me that! What's he, is that a gull? That's a gull! All right, here, take it back, before I keep it!"),
], 'met.spyglass');

outside('stillwater', 'pell', 'Pell', [
  ['ending_seen', "Sold out. By ten! Now what am I supposed to do all day? I've already swept."],
  ['quest:q_sw_letter=done,restored.d02', "Bream! Perch! Smell that! No, really, smell it. It doesn't smell like anything, does it? That's what I've been yelling about all morning."],
  ['restored.d02', "Bream! Perch! It's from today! I know I always say that, but look at him, he's still mad."],
  [null, "It's Tuesday's. I'm not going to lie to you, it's last Tuesday's. The inn's right behind me, she's got turnips."],
]);

outside('stillwater', 'nan', 'Nan', [
  ['ending_seen', "She had it on the shelf, right in front, where I'd see it. So I said, that's a nice pot, and she went red up to here. I'm taking it home Sunday."],
  ['quest:q_su_scarab=done', "I came. It's hot. We haven't talked about the pot. She keeps saying it, though: oh, I'd make you soup, only I don't have a good pot."],
  ['gone.overworld.gate_fog_stillwater_e', "The fog's gone off the east road, I know, everybody keeps telling me. I'm going. I've got things to do first. She could come here, you know."],
  ['restored.d02', "You can cook with it again! I made soup, first thing. In a pan. It gets everywhere, in a pan, but somebody's got my pot."],
  [null, "My sister's in Sunwell. It's the east road, but it's all fog, you can't see your own feet. So I can't go, even if I wanted to. She's got my pot."],
]);

outside('stillwater', 'rook', 'Rook', [
  ['ending_seen', "Nim can't swim, either! I'm teaching her! You hold your nose, and then you just get mad at it!"],
  ['is:finale', "Mom's going down to the light, and I have to stay with Lisbet and hold the glue. The whole night!"],
  ['rook_home,cave_04.boss', "Mom, there were bats! In the cave! He was in there! Tell her! As big as a table!"],
  ['rook_home,restored.d02,relics>=4', "I'm allowed in up to here. When I was in the boat it was up to, like, a hundred of me."],
  ['rook_home,restored.d02', "There's a cave out past the dock, and it's got bats in it. I'm not making it up! I'm not allowed to go look."],
  ['rook_home', "It wasn't me, it was the fish! He bumped the boat, and the rope came off by itself! He was as big as our house!"],
  ['restored.d02', "I got home on my own! I paddled with my hands! It took all day, and Mom didn't even see me come in!"],
  [null, "There's a fish out there as big as a boat. I saw his back. I need to get closer, that's all."],
]);
before('stillwater', 'town_stillwater_rook', 'item:acorn_whistle,rook_home|item:acorn_whistle,restored.d02', [
  say('Rook', "That's my whistle! I dropped it off the dock, and I got in so much trouble! Can I blow it? Just once? Mom hates it."),
], 'met.whistle');

// ---------------------------------------------------------------- quests
quest('stillwater', 'q_sw_catch', 'The Mirror Carp', 'Old Garrow', {
  fish: 'Old Garrow in Stillwater has never seen a Mirror Carp. Catch one from the dock on the west side of town, then tell him what it looked like.',
  done: "You told Old Garrow what a Mirror Carp looks like. He gave you the Netmender's Ring.",
}, {
  offer: [
    say('Old Garrow', "I could see roofs down there this morning! Roofs! I've been sitting on top of those my whole life."),
    say('Old Garrow', "So maybe the carp's down there, too. The Mirror Carp. My father saw one, and they laughed at him in the inn for it."),
    ['if', 'fish.mirror_carp', 'has'],
    say('{hero}', "Are you sure they're real?"),
    say('Old Garrow', "He saw it! I've got a bad hip, and I've got eyes like, who's that there? Is that Lisbet? You go. It's the end of the dock, on the west side. Get one, and come back and tell me what it looked like."),
    ['quest', 'q_sw_catch', 'fish'],
    ['end'],
    ['label', 'has'],
    say('{hero}', 'Um. Shiny? With really big scales?'),
    ['quest', 'q_sw_catch', 'fish'],
    ['run', R('q_sw_catch', 'turnin')],
  ],
  remind: [say('Old Garrow', "Did you get one? The end of the dock, on the west side. Don't keep pulling it up to look. That's what my brother did.")],
  turnin: [
    say('Old Garrow', "You had one? How long was it? Show me with your hands. Don't lie."),
    say('', 'You tell Old Garrow about the fish. It was as long as your arm, and you could see your face in its scales.'),
    say('Old Garrow', 'He told that story every night. Every night, at supper, and my mother got up and left the room.'),
    say('Old Garrow', "Lisbet! Where's my chair? No, the other one! I'm going down there! Here, take this ring, I can't get my glove on over it."),
    ['give', 'ring:netmender', 'q.sw_catch.reward', 'Old Garrow'],
    ['quest', 'q_sw_catch', 'done'],
  ],
});

quest('stillwater', 'q_sw_letter', 'A Letter for Stonehaven', 'Brisa', {
  deliver: "Brisa at the Stillwater inn is owed money for thirty-one barrels. Take her letter to Warden Brakka in Stonehaven, in the mountains north of Stillwater.",
  hoops: "Warden Brakka can't pay for the barrels. She gave you iron hoops instead. Take them to Brisa at the Stillwater inn.",
  done: 'Brisa took the iron hoops for her barrels. She gave you 40 crowns and a Golden Tonic.',
}, {
  offer: [
    ['if', 'restored.d02', 'clean'],
    say('Brisa', "Sit anywhere. You're the first one in here since the lake did that. It's the smell. I had a man in bed three, and he left before breakfast."),
    ['goto', 'ask'],
    ['label', 'clean'],
    say('Brisa', "Sit anywhere, if you can find, no, that one's wet. They all came back at once! I've got a full house, and the brewer won't give me another drop."),
    ['label', 'ask'],
    say('Brisa', "I can't pay him, is what it is. I sent thirty-one barrels up to Stonehaven, and I haven't seen a crown for it. They're nice people. They owe me for thirty-one barrels, but they're nice people."),
    say('{hero}', 'Did you ask them?'),
    say('Brisa', "I wrote it all down. I didn't put it in a mean way. If you ever go up there, could you give it to Brakka? She's the Warden. You don't have to say anything."),
    ['give', 'item:letter_brakka', 'q.sw_letter.item'],
    ['quest', 'q_sw_letter', 'deliver'],
  ],
  remind: [
    say('Brisa', "You've still got it, the letter? It's for Brakka, up in Stonehaven. There's no hurry. Well, there is. The brewer's coming Thursday."),
  ],
  // What Brakka does with it, at the mine or in the hall.
  turnin: [
    say('Warden Brakka', "Who's it from? Hold this."),
    ['take', 'letter_brakka', 1],
    ['wait', 0.8],
    say('Warden Brakka', "She's right. It's thirty-one. I can't pay it."),
    ['if', 'dungeon:d03', 'runs'],
    say('Warden Brakka', "Nothing's come out of there since the light. When they're working again, she gets it. Tell her that."),
    ['goto', 'hoops'],
    ['label', 'runs'],
    say('Warden Brakka', 'We only just started up again. First load goes to Kessa, second one goes to the doctor. She gets the third. Tell her that.'),
    ['label', 'hoops'],
    say('Warden Brakka', "There's a stack of hoops behind you. Barrel hoops, good ones. Take as many as you can carry."),
    ['face', 'player', 'down'], ['sfx', 'rattle'], ['wait', 0.5],
    ['give', 'item:iron_hoops', 'q.sw_letter.hoops', 'Warden Brakka'],
    ['quest', 'q_sw_letter', 'hoops'],
  ],
  hoops: [
    ['set', 't.hoops_today'],
    say('Brisa', 'What did she say? Was she angry? I should have left off the part about the brewer.'),
    say('{hero}', "She can't pay it yet. She said it's thirty-one, though. She sent these."),
    ['take', 'iron_hoops', 1], ['sfx', 'rattle_big'],
    say('Brisa', "Hoops! I've got nothing but barrels falling apart back there. Did she know that?"),
    say('{hero}', 'She had them stacked up already.'),
    say('Brisa', "Jasper! Get up, come and hold this! Here, that's for your trouble, and take a bottle, not that one, the yellow one. Jasper!"),
    ['give', 'crowns:40', 'q.sw_letter.reward', 'Brisa'],
    ['give', 'item:tonic_gold', 'q.sw_letter.reward2', 'Brisa'],
    ['quest', 'q_sw_letter', 'done'],
  ],
  // Later, when the mine runs: a wagon comes down.
  pay: [
    say('Brisa', "The wagon came! From Stonehaven! It's all here, all thirty-one, I had to sit down on the step. And there's a little bag that says, for the one with the dog."),
    say('{hero}', "What's in it?"),
    say('Brisa', "Forty. She wrote it on the bag, forty, and then she wrote, count it. So I guess you should count it."),
    ['give', 'crowns:40', 'q.sw_letter.mine', 'Brisa'],
  ],
});

quest('stillwater', 'q_sw_festival', 'Lanterns on the Lake', 'Lisbet', {
  ask: "Lisbet in Stillwater promised sixty lanterns for the lake, and she's afraid to ask Harbormaster Jo. Ask Jo, on the dock west of town.",
  wait: "Harbormaster Jo in Stillwater said no to lanterns on the lake. Leave her alone for a while, until the next gateway is closed, and then talk to her again.",
  copy: 'Jo gave you an old oilskin lantern with a name on it. Take it to Lisbet, in her house in Stillwater, so she can copy it.',
  invite: 'Lisbet in Stillwater is holding a lantern festival. Take her invitations to Elder Maren in Willowbrook and Elder Thistlewane in Leafhollow. Then go back to her.',
  done: 'Both elders are coming to the lantern festival. Lisbet gave you a heart fragment.',
}, {
  offer: [
    say('Lisbet', "Did you see it? You can see all the way down! So now everybody's asking me about the lanterns, because I said I'd do sixty. I don't know why I said sixty."),
    say('{hero}', "What are they for?"),
    say('Lisbet', "The lake! There used to be hundreds, one night every year, and then they stopped. Nine years ago. It's Jo's harbor, and I, um. I haven't even asked her."),
    say('{hero}', 'I can ask her.'),
    say('Lisbet', "Could you? Don't say it was me. Well, say it was me. But say it nicely."),
    ['quest', 'q_sw_festival', 'ask'],
  ],
  jo: [
    say('{hero}', 'Lisbet wants to put lanterns on the lake. She says there used to be a night for it.'),
    say('Harbormaster Jo', 'No.'),
    say('{hero}', 'She already said she would make sixty.'),
    say('Harbormaster Jo', "I said no! Is that rope yours? Then get it off my dock!"),
    ...ASKED.flatMap((k): Step[] => [['if', `!relics=${k}`, `not${k}`], ['set', `q.sw_festival.asked${k}`], ['label', `not${k}`]]),
    ['quest', 'q_sw_festival', 'wait'],
  ],
  jo2: [
    say('Harbormaster Jo', "You! Those lanterns of hers! What's she making them out of?"),
    say('{hero}', 'Paper, I think.'),
    say('Harbormaster Jo', "Paper! They'll sink before they're past the dock! He made them out of oilskin!"),
    ['wait', 0.6],
    ['face', 'npc_10', 'up'], ['sfx', 'door'], ['wait', 0.8], ['face', 'npc_10', 'down'],
    ['give', 'item:oilskin_lantern', 'q.sw_festival.lantern', 'Harbormaster Jo'],
    say('Harbormaster Jo', "It's got a name on it, so don't let her cut it up! She can copy it! And I want it back!"),
    ['quest', 'q_sw_festival', 'copy'],
  ],
  copy: [
    say('Lisbet', 'Is that a real one? Where did you, did Jo give you that? Did she yell?'),
    say('{hero}', 'Yeah. She wants it back.'),
    ['take', 'oilskin_lantern', 1],
    say('Lisbet', "That's his name on it. Rook's dad. He went out that night to bring in a boat, and it was fine, it was tied up around the other side the whole time."),
    say('Lisbet', "Look how he folded that. It's all one piece. I have to start over, I have to take apart all four."),
    say('Lisbet', "Oh, and people have to come! I wrote to Elder Maren in Willowbrook, and to Elder Thistlewane in Leafhollow. Could you take those? I've got glue on everything."),
    ['give', 'item:invite:2', 'q.sw_festival.item', 'Lisbet'],
    ['quest', 'q_sw_festival', 'invite'],
  ],
  remind: [
    ['if', 'quest:q_sw_festival=ask', 'ask'],
    ['if', 'quest:q_sw_festival=wait', 'wait'],
    say('Lisbet', "Did you get to both of them? Elder Maren in Willowbrook, and Elder Thistlewane in Leafhollow. I put too much glue on the envelopes, sorry."),
    ['end'],
    ['label', 'ask'],
    say('Lisbet', "Did you ask her? What did she say? No, don't tell me yet, I'm holding this together."),
    ['end'],
    ['label', 'wait'],
    say('Lisbet', "She said no? I knew it. I've done four already. I guess I'll just, I don't know, they're nice in the window."),
  ],
  turnin: [
    say('Lisbet', "Both of them? Both of them are coming? I've got twelve! Out of sixty! What was I thinking?"),
    say('Lisbet', "Hold on, there's something stuck to the bottom of the old one. It came off when I turned it over. It's warm. Do you want it? I can't glue anything to it."),
    ['give', 'fragment', 'q.sw_festival.reward', 'Lisbet'],
    ['quest', 'q_sw_festival', 'done'],
  ],
  maren: [
    say('Elder Maren', "The lanterns! In Stillwater? I danced at the last one until they took the benches in. Read me the date, I can't see that far."),
    ['take', 'invite', 1],
    ['set', 'q.sw_festival.maren'],
    say('Elder Maren', "Tell her yes. And I'm going to need somebody with a cart. Can you ask Hazel, if you see her? No, I'll ask her."),
  ],
  thistle: [
    say('Elder Thistlewane', "For me? It's got my name on it. I don't, how far is it? Is it all the way at the lake?"),
    ['take', 'invite', 1],
    ['set', 'q.sw_festival.thistle'],
    say('Elder Thistlewane', "Tell her I'll come. I've never seen it. Is it bigger than the village? Don't tell me. Is it, though?"),
  ],
});
