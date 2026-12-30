// STILLWATER - lake market town: black water, no guests, and nine years without lanterns

import { giver, look, notThatEvening, npc, outside, quest, R, say, skinsFrom, type Step } from '../kit';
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
    ['ending_seen', "Wipe your feet, please! I've got two of those tall guests upstairs. The beds are too short for them, so they sleep on the floor."],
    ['quest:q_sw_letter=done,restored.d02', "Can't talk, sorry! I've got a full house. Jasper, whose soup is this?"],
    ['quest:q_sw_letter=done', "The hoops hold! I filled one of the barrels with well water last night, and it didn't leak a drop."],
    ['restored.d02', "Sit where you like, if you can find a chair. It's been like this ever since the lake cleared up."],
    [null, "That smell gets into everything. I've washed the curtains twice. Well, you can have the fire to yourself."],
  ],
});

npc('stillwater', 'sw_inn', 'tobin', {
  name: 'Jasper', look: look('human', '#7a5a3d', '#3b2a20', 'cap', '#3d5a8c'),
  hooks: [{ when: 'quest:q_wb_dog=fetch,!q.wb_dog.item', run: R('q_wb_dog', 'tobin') }],
  meet: [{ when: '!restored.d02', says: [
    "You're not buying anything? That's all right. Sit down, nobody else is using the chair.",
    "I was on the dock the night it started, with a bucket of eels to sell. There's this light, way out by the Sunken Palace, and then the whole lake goes black, right up to my boots.",
    '@hero What did you do with the eels?',
    "I ate them, all week. And I sold a guy a barrel of that black water, for ink. Don't tell Jo, she's in a bad enough mood already.",
  ] }, { when: 'restored.d02,!met.sw_inn_tobin,!ending_seen', id: 'late', says: [
    ['set', 'met.sw_inn_tobin'],
    'Hey! Are you the one who went in the lake? Sit down! Brisa, is there any soup left?',
    "@hero I can't stay.",
    "Is it true there's a dining room down there? With the plates still on the table?",
  ] }],
  lines: [
    ['ending_seen', "I was the first one through with a cart! I brought back two rugs and this coat. It only has one sleeve, but it's warm."],
    ['is:finale', 'How wide is that light by the lake? Could you get a cart through it?'],
    ['tiers>=3', "I was out in Sunwell. They'll pay double for salt over there. But then they charge you for the water."],
    ['restored.d02', 'I had to buy that ink back. The guy came all the way from Emberstead with it. It had turned into plain water again.'],
    [null, "Turnips again. It's been turnips ever since the lake went bad. I'd give a lot for a perch."],
  ],
});
before('stillwater', 'town_sw_inn_tobin', 'relics>=5,met.sw_inn_tobin,!quest:q_wb_dog=fetch', [
  say('Jasper', 'Did you see those stairs, out on the east road? They go up, and then they stop. I ate my lunch up there last week.'),
], 'met.stairs');

npc('stillwater', 'sw_shop', 'quill', {
  name: 'Quill', look: look('human', '#c4963e', '#1f1a24', 'cap', '#3d7a8c'), shop: 'sw_shop',
  lines: [
    ['ending_seen', "I think I gave you too much. No, keep it, that's fine."],
    ['relics>=5', 'The money came out even last night, for the first time since that light.'],
    ['restored.d02', "Everybody's buying again. They come straight off the boats, so all the money's wet."],
    [null, "Could you wait a second? I'm three crowns short, and I have to count it again."],
  ],
});
greet('stillwater', 'town_sw_shop_quill', [
  ['ending_seen', 'Good morning. What do you need?'],
  ['restored.d02', "Dry your hands first, please. What do you need?"],
  [null, 'Exact change, please.'],
]);
ring('stillwater', 'town_sw_shop_quill', 'bought.sw_shop.2', [
  say('Quill', 'That ring in the case pulls coins toward you, if you drop any. Please keep it away from the cash box.'),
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
    ['ending_seen', "I tell people about that carp now, and they don't believe me, either. Sit down if you want, they're biting."],
    ['quest:q_sw_catch=done,relics>=5', 'I had a carp follow my hook in this morning, right up to that post. Then Lisbet called me in for soup, and he left.'],
    ['quest:q_sw_catch=done', "If he comes up, he'll come up right there, by the post. I don't mind waiting."],
    [null, "I've been down on that dock every morning for fifty-two years. Now you can't even see your hook in it."],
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
    ['ending_seen,quest:q_sw_festival=done', "I finished all sixty! Go down to the dock, they're still lit. I made one with ears, for {dog}, but it drifted off."],
    ['quest:q_sw_festival=done,relics>=6', "I've got thirty-four done, so I think I'll make it. I'm so tired of wax."],
    ['quest:q_sw_festival=done', "I'm making one that looks like {dog}. Those are the ears. One's bigger because I ran out of oilskin."],
    [null, "I said I'd make lanterns for the lake this year, like they used to have. But nobody's going to want them on that black water."],
  ],
});

outside('stillwater', 'jo', 'Harbormaster Jo', [
  ['ending_seen,quest:q_sw_festival=done', "I lit the first one! My hands were shaking so bad I burned my thumb! Look at that! Rook, get down from there!"],
  ['ending_seen', 'Nets are full! They went out at sunrise and they had to come back for more baskets! Watch that rope!'],
  [`${EVENING},veil.arrived`, "You're back already? What happened? Did they throw you out?"],
  [EVENING, "How long are you going to be in there?", "@hero I've never done it before, Jo."],
  ['is:finale', "The wind's all wrong tonight! It's blowing toward that light, from every side! Tie down anything you own!"],
  ['rook_home,restored.d02,relics>=5', "Is he out there? No? Then where is he? Rook! Rook! I want to hear you answer me!"],
  ['rook_home,restored.d02', 'Nets are full! They went out at sunrise and they had to come back for more baskets! Watch that rope!'],
  ['rook_home', "He's not getting in a boat again! Not this year! Stay by the posts out there, you hear?"],
  ['restored.d02', "He came home by himself! Soaked! He paddled it with his hands! I put the oars up on the roof!"],
  ['has_vest', "He's over there, on the rocks! Swim out and grab the boat! It'll come along if you pull!"],
  ['restored.d01', "Rook! Rook! The boat's gone, and he's in it! I can't see a thing without the beacon!"],
  ['beacon_stillwater', "Who lit my beacon? It's the middle of the day! No, leave it! Leave it on!"],
  [null, "Nobody goes out! I don't care what you've got to deliver! Things come up out of that water at night, out by the palace, and I've got a boy who can't swim!", "This? It's a vest, it's got corks in it! He won't wear it!"],
]);
// She hears who did it from him, once. (He believes it himself until the eighth stone.)
before('stillwater', 'town_stillwater_jo', 'rook_home,restored.d02,!relics>=8,!ending_seen', [
  say('Harbormaster Jo', "Look at that water! You can see the bottom! Who does a thing like that to a lake?"),
  say('{hero}', "The guy with the crown. He opened all of those lights."),
  say('Harbormaster Jo', "Well, if he comes near my harbor again, he's going in!"),
], 'met.jo_crown');
before('stillwater', 'town_stillwater_jo', notThatEvening('quest:q_sw_festival=ask'), [['run', R('q_sw_festival', 'jo')]]);
before('stillwater', 'town_stillwater_jo', notThatEvening(LATER), [['run', R('q_sw_festival', 'jo2')]]);
before('stillwater', 'town_stillwater_jo', notThatEvening('item:spyglass,rook_home'), [
  say('Harbormaster Jo', "Hey! That's a ship's glass! Let me see that! You could see clear across the lake with that! Here, take it back, before I keep it!"),
], 'met.spyglass');

outside('stillwater', 'pell', 'Pell', [
  ['ending_seen', "I'm sold out already. Come by earlier tomorrow, and I'll put a perch aside for you."],
  ['quest:q_sw_letter=done,restored.d02', "Bream! Perch! I've got some big ones today! They're four crowns!"],
  ['restored.d02', "Bream! Perch! It's all from this morning!"],
  [null, "I'm sorry, the fish is a week old. You can't catch anything in that water. Try the inn, right behind me. They have turnips."],
]);

outside('stillwater', 'nan', 'Nan', [
  ['ending_seen', 'My sister and I made up. She gave me my pot back, too.'],
  ['quest:q_su_scarab=done', "I finally came to see my sister. She borrowed my pot last year and never gave it back, and I'm still kind of mad about it."],
  ['gone.overworld.gate_fog_stillwater_e', "The fog's gone off the east road, so I could go and see my sister now. I've got some things to do first."],
  ['restored.d02', "The water's good again! I made soup this morning, first thing. I had to make it in a pan, because my sister has my pot."],
  [null, "My sister lives in Sunwell. That's the east road, but there's so much fog on it that you can't see your feet."],
]);

outside('stillwater', 'rook', 'Rook', [
  ['ending_seen', "Nim can't swim, either! I'm teaching her! She can already put her whole head under!"],
  ['is:finale', "Mom's going down to the light, and I have to stay at Lisbet's. I never get to do anything!"],
  ['rook_home,cave_04.boss', 'Mom, there were bats! In the cave! He was in there! Tell her!'],
  ['rook_home,restored.d02,relics>=4', "I'm allowed in the water now, but only where I can stand."],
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
    say('Old Garrow', "I could see roofs down there this morning! I've been fishing right on top of those my whole life."),
    say('Old Garrow', "So maybe the carp's down there, too. The Mirror Carp. My father saw one, and they laughed at him in the inn for it."),
    ['if', 'fish.mirror_carp', 'has'],
    say('{hero}', "Are you sure they're real?"),
    say('Old Garrow', "He saw it! I'd go myself, but I've got a bad hip, and my eyes are no good. Go to the end of the dock, on the west side. Then come back and tell me what it looked like."),
    ['quest', 'q_sw_catch', 'fish'],
    ['end'],
    ['label', 'has'],
    say('{hero}', 'I think I caught one of those. It was really shiny, with big scales.'),
    ['quest', 'q_sw_catch', 'fish'],
    ['run', R('q_sw_catch', 'turnin')],
  ],
  remind: [say('Old Garrow', "Did you get one? It's the end of the dock, on the west side. Leave the hook in the water, don't keep pulling it up to look.")],
  turnin: [
    say('Old Garrow', 'You got one? How long was it? What did it look like?'),
    say('', 'You tell Old Garrow about the fish. It was as long as your arm, and you could see your face in its scales.'),
    say('Old Garrow', "That's how he told it, too. He told us about that fish every night at supper, and none of us believed him."),
    say('Old Garrow', "Lisbet! Where's my chair? I'm going down to the dock! Here, take this ring. I can't get my glove on over it."),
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
    say('Brisa', "Sit anywhere. You're the first one in here since the lake went black. It's the smell, nobody wants to sleep next to it."),
    ['goto', 'ask'],
    ['label', 'clean'],
    say('Brisa', "Sit anywhere, if you can find a chair. They all came back at once! I've got a full house, and the brewer won't give me any more beer."),
    ['label', 'ask'],
    say('Brisa', "I owe the brewer, and I can't pay him. I sold thirty-one barrels to the miners up in Stonehaven, and they haven't paid me."),
    say('{hero}', 'Did you ask them?'),
    say('Brisa', "I wrote it all down in this letter. If you ever go up there, could you give it to Brakka? She's in charge of the mine."),
    ['give', 'item:letter_brakka', 'q.sw_letter.item'],
    ['quest', 'q_sw_letter', 'deliver'],
  ],
  remind: [
    say('Brisa', "Did you get up to Stonehaven yet? The letter's for Brakka. The brewer keeps asking me."),
  ],
  // What Brakka does with it, at the mine or in the hall.
  turnin: [
    say('Warden Brakka', "What's this?"),
    ['take', 'letter_brakka', 1],
    say('{hero}', "It's from Brisa, at the inn in Stillwater."),
    ['wait', 0.8],
    say('Warden Brakka', "It says we owe her for thirty-one barrels. That's right. I can't pay it."),
    ['if', 'dungeon:d03', 'runs'],
    say('Warden Brakka', "The mine hasn't made a crown since that light. When it's running again, she gets her money. Tell her that."),
    ['goto', 'hoops'],
    ['label', 'runs'],
    say('Warden Brakka', 'We only just started up again. I pay Kessa first, and then the doctor, and then her. Tell her that.'),
    ['label', 'hoops'],
    say('Warden Brakka', "There's a stack of barrel hoops behind you, good ones. Take her as many as you can carry."),
    ['face', 'player', 'down'], ['sfx', 'rattle'], ['wait', 0.5],
    ['give', 'item:iron_hoops', 'q.sw_letter.hoops', 'Warden Brakka'],
    ['quest', 'q_sw_letter', 'hoops'],
  ],
  hoops: [
    ['set', 't.hoops_today'],
    say('Brisa', 'What did she say? Was she angry?'),
    say('{hero}', "She can't pay you yet. She sent you these."),
    ['take', 'iron_hoops', 1], ['sfx', 'rattle_big'],
    say('Brisa', 'Hoops! Half my barrels are falling apart back there. I can really use these.'),
    say('Brisa', "Here, that's for your trouble. And take a bottle, too, the yellow one. Jasper! Come and help me carry these!"),
    ['give', 'crowns:40', 'q.sw_letter.reward', 'Brisa'],
    ['give', 'item:tonic_gold', 'q.sw_letter.reward2', 'Brisa'],
    ['quest', 'q_sw_letter', 'done'],
  ],
  // Later, when the mine runs: a wagon comes down.
  pay: [
    say('Brisa', "The wagon came from Stonehaven! It's all here, the money for all thirty-one! And Brakka put in a little bag for you."),
    say('{hero}', "What's in it?"),
    say('Brisa', "Forty crowns. It's for carrying the letter."),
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
    say('Lisbet', "Did you see the lake? It's clear again! So now everybody's asking me about the lanterns. I said I'd make sixty of them, and I've got four."),
    say('{hero}', "What are they for?"),
    say('Lisbet', "You light them and float them on the lake. They used to do it one night every year, and nine years ago they stopped. It's Jo's harbor, and I'm kind of scared to ask her."),
    say('{hero}', 'I can ask her.'),
    say('Lisbet', "Could you? She's on the dock, on the west side of town. Ask her nicely."),
    ['quest', 'q_sw_festival', 'ask'],
  ],
  jo: [
    say('{hero}', 'Lisbet wants to put lanterns on the lake. She says there used to be a night for it.'),
    say('Harbormaster Jo', 'No.'),
    say('{hero}', "She already told everybody she'd make sixty."),
    say('Harbormaster Jo', "I said no! Is that rope yours? Then get it off my dock!"),
    ...ASKED.flatMap((k): Step[] => [['if', `!relics=${k}`, `not${k}`], ['set', `q.sw_festival.asked${k}`], ['label', `not${k}`]]),
    ['quest', 'q_sw_festival', 'wait'],
  ],
  jo2: [
    say('Harbormaster Jo', "You! That girl with the lanterns, Lisbet! What's she making them out of?"),
    say('{hero}', 'Paper, I think.'),
    say('Harbormaster Jo', "Paper! They'll sink before they're past the dock! He made them out of oilskin!"),
    ['wait', 0.6],
    ['face', 'npc_10', 'up'], ['sfx', 'door'], ['wait', 0.8], ['face', 'npc_10', 'down'],
    ['give', 'item:oilskin_lantern', 'q.sw_festival.lantern', 'Harbormaster Jo'],
    say('Harbormaster Jo', "It's got a name on it, so don't let her cut it up! She can copy it! And I want it back!"),
    ['quest', 'q_sw_festival', 'copy'],
  ],
  copy: [
    say('Lisbet', 'Is that one of the real ones? Did Jo give you that? Did she yell?'),
    say('{hero}', 'Yeah. She wants it back.'),
    ['take', 'oilskin_lantern', 1],
    say('Lisbet', "That's Rook's dad's name on it. He went out on lantern night, nine years ago, because he thought somebody's boat was lost. He drowned. That's why they stopped."),
    say('Lisbet', "Look how he folded that. It's all one piece. I have to start over with all of mine."),
    say('Lisbet', 'And people have to come! I wrote to Elder Maren in Willowbrook, and to Elder Thistlewane in Leafhollow. Could you take them their invitations?'),
    ['give', 'item:invite:2', 'q.sw_festival.item', 'Lisbet'],
    ['quest', 'q_sw_festival', 'invite'],
  ],
  remind: [
    ['if', 'quest:q_sw_festival=ask', 'ask'],
    ['if', 'quest:q_sw_festival=wait', 'wait'],
    say('Lisbet', 'Did you get to both of them? Elder Maren in Willowbrook, and Elder Thistlewane in Leafhollow.'),
    ['end'],
    ['label', 'ask'],
    say('Lisbet', 'Did you ask Jo yet? What did she say?'),
    ['end'],
    ['label', 'wait'],
    say('Lisbet', "She said no? I thought she might. I've made four already, too."),
  ],
  turnin: [
    say('Lisbet', "They're both coming? I've only got twelve done! I'd better get back to work."),
    say('Lisbet', "Here, this was stuck to the bottom of the old lantern. It's one of those heart fragments, I think. You should have it."),
    ['give', 'fragment', 'q.sw_festival.reward', 'Lisbet'],
    ['quest', 'q_sw_festival', 'done'],
  ],
  maren: [
    say('Elder Maren', 'The lanterns! I danced at the last one they had. Read me the date, would you? My eyes are bad.'),
    ['take', 'invite', 1],
    ['set', 'q.sw_festival.maren'],
    say('Elder Maren', "Tell her yes. I'll have to find somebody with a cart."),
  ],
  thistle: [
    say('Elder Thistlewane', 'For me? How far is it? Is it all the way at the lake?'),
    ['take', 'invite', 1],
    ['set', 'q.sw_festival.thistle'],
    say('Elder Thistlewane', "Tell her I'll come. I've never seen the lake. Is it bigger than the village?"),
  ],
});
