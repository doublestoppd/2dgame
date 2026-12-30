// STILLWATER - lake market town: trade, fishing and the inn

import { giver, R, look, npc, outside, quest, say, skinsFrom } from '../kit';

skinsFrom(13);

// ---------------------------------------------------------------- people
npc('stillwater', 'sw_inn', 'brisa', {
  name: 'Brisa', look: look('human', '#3d7a8c', '#c9a24e'),
  hooks: [
    { when: 'quest:q_sw_letter=deliver', run: R('q_sw_letter', 'remind') },
    ...giver('q_sw_letter'),
  ],
  lines: [
    ['restored.d02', "Stonehaven paid up, and the lake's clean. I've had to hire a second cook! Sit by the fire as long as you like."],
    [null, "Stonehaven paid for the barrels! Now I only need somebody to drink them. Nobody comes while the lake smells like that.", "You can have the fire to yourself, anyway."],
  ],
});
npc('stillwater', 'sw_inn', 'tobin', {
  name: 'Jasper', look: look('human', '#7a5a3d', '#3b2a20', 'cap', '#3d5a8c'),
  hooks: [{ when: 'quest:q_wb_dog=fetch,!q.wb_dog.item', run: R('q_wb_dog', 'tobin') }],
  meet: [{ when: '!restored.d02,!restored.d01', id: 'early', says: [
    "I trade in fish. Or I did, until the lake turned black.",
    "@hero Did you see it happen?",
    "From that window. A purple light under the water, out by the Sunken Palace, that old ruin in the lake. By morning it was all ink.",
    "@hero Has anybody been out to look?",
    "Nobody's allowed. Ask Harbourmaster Jo, on the breakwater. No, don't. I asked, and I can still hear her.",
  ] }, { when: '!restored.d02,restored.d01', says: [
    "I trade in fish. Or I did, until the lake turned black.",
    "@hero Did you see it happen?",
    "From that window. A purple light under the water, out by the Sunken Palace, that old ruin in the lake. By morning it was all ink.",
    "@hero I'm going out there.",
    "You're not serious? You are. Well, see Harbourmaster Jo first. She's on the breakwater, south of town. I'll save you a chair.",
  ] }, { when: 'restored.d02,!met.sw_inn_tobin', says: [
    "I'm Jasper. I trade in fish, and now there are fish to trade! Was that you, out at the palace?",
    '@hero It was both of us. He waited outside.',
    "Then I'm buying supper for both of you. His can go in a bowl.",
  ] }],
  lines: [
    ['tiers>=3', "I've started trading out in Sunwell. They pay double for salt in the desert. My nose has peeled twice."],
    ['restored.d02', "Clean water, fresh fish, people with money. I could hug you! I won't. But I could."],
    [null, "Nobody wants fish out of black water, and I don't blame them. I've had turnips for supper all week."],
  ],
});
npc('stillwater', 'sw_shop', 'quill', {
  name: 'Quill', look: look('human', '#c4963e', '#1f1a24', 'cap', '#3d7a8c'), shop: 'sw_shop',
  lines: [
    ['tiers>=2', "Iron from Stonehaven, every week, on time. I'd nearly forgotten what that was like. What can I get you?"],
    ['restored.d02', "The boats went out this morning, and they came back full. Have a look round. It's a good day to buy."],
    [null, "The boats won't go out on that water, so nobody's got a crown to spend. Take your time. Please."],
  ],
});
npc('stillwater', 'sw_house1', 'garrow', {
  name: 'Old Garrow', look: look('human', '#3d5a8c', '#d8d8d8', 'straw', '#d8c690'),
  hooks: [
    { when: 'quest:q_sw_catch=fish,fish.mirror_carp', run: R('q_sw_catch', 'turnin') },
    { when: 'quest:q_sw_catch=fish', run: R('q_sw_catch', 'remind') },
    { when: 'restored.d02,!quest:q_sw_catch', run: R('q_sw_catch', 'offer') },
  ],
  lines: [
    ['!restored.d02', "Fifty-two years I've fished this lake. I'm not putting a hook in that. It'd be like fishing in ink."],
    [null, "You could see your face in it. Imagine that! I'm going down to the dock tomorrow to try for one myself."],
  ],
});
npc('stillwater', 'sw_house1', 'lisbet', {
  name: 'Lisbet', look: look('human', '#a04a5a', '#6b4226'),
  hooks: [
    { when: 'quest:q_sw_festival=invite,q.sw_festival.maren,q.sw_festival.thistle', run: R('q_sw_festival', 'turnin') },
    { when: 'quest:q_sw_festival=invite', run: R('q_sw_festival', 'remind') },
    { when: 'restored.d02,!quest:q_sw_festival', run: R('q_sw_festival', 'offer') },
  ],
  lines: [
    ['ending_seen,quest:q_sw_festival=done', "You missed the dancing, but the lanterns are still out. Go down to the dock and look! The one with the ears has floated off. Sorry, {dog}."],
    ['quest:q_sw_festival=done', "Paper, glue, paper, glue. I dream about lanterns. This one's going to look like {dog}. See? Those are the ears."],
    [null, "There used to be a festival, with lanterns all over the lake. I was going to start it up again this year. Now look at the water."],
  ],
});
outside('stillwater', 'jo', 'Harbourmaster Jo', [
  ['rook_home,restored.d02', "Boats out at sunrise, back by noon, nets full. That's more like it!"],
  ['rook_home', "He's not setting foot in a boat until he's thirty. Mind how you go out there, and stay by the posts."],
  ['restored.d02', "He came in by himself, soaked through and very cross. I've hidden the oars. Mind how you go out there."],
  ['has_vest', "He's over there, on the rocks! Swim out and get hold of the boat. It'll come along behind you."],
  ['restored.d01', "The rope's gone, and so is the boat, and my boy's in it! Rook! He's out there somewhere. I can't see a thing with the beacon out."],
  ['beacon_stillwater', "Who's lit my beacon? It's the middle of the day! Well, leave it on. It's nice to have something out here that isn't black."],
  [null, "See that water? Black, right to the bottom. I can't send a boat out in that.", "It's coming from the Sunken Palace, out in the lake. I've seen things climbing out of the water down there, at night.", "This? It's a vest full of corks. My son can't swim, and I can't keep him out of that boat."],
]);
outside('stillwater', 'pell', 'Pell', [
  ['restored.d02', "Bream! Perch! Fresh this morning! Oh, hello. You don't want any, do you? You look like you catch your own."],
  [null, "You should have seen this place a month ago. You couldn't move for fish. Nobody buys it out of black water.", "The inn's still open, though, right behind me. They'll let you sit by the fire."],
]);
outside('stillwater', 'nan', 'Nan', [
  ['gone.overworld.gate_fog_stillwater_e', "The fog's gone from the east road! You can walk all the way to Sunwell again, out in the desert."],
  [null, "My sister's in Sunwell, out in the desert. It's straight along the east road, but the fog's so thick I had to turn back."],
]);
outside('stillwater', 'rook', 'Rook', [
  ['rook_home,restored.d02,!cave_04.boss', "There's a cave out past the end of the dock, and something flaps in it. I'm not allowed to go. Are you allowed?"],
  ['rook_home,restored.d02', "I looked and looked, and the big fish isn't there any more. Did you see it? How big was it?"],
  ['rook_home', "It was as big as a boat! I got a really good look this time."],
  ['restored.d02', "I got home on my own! I paddled with my hands. It took ages, and nobody clapped."],
  [null, 'I saw a fish as big as a boat! Nobody believes me.'],
]);

// ---------------------------------------------------------------- quests
quest('stillwater', 'q_sw_catch', 'The Mirror Carp', 'Old Garrow', {
  fish: 'Old Garrow in Stillwater has never seen a Mirror Carp. Catch one from the dock on the west side of town, then tell him what it looked like.',
  done: "You told Old Garrow what a Mirror Carp looks like. He gave you the Netmender's Ring.",
}, {
  offer: [
    say('Old Garrow', "I could see roofs under the water this morning. Roofs! I've never known it so clear."),
    say('Old Garrow', "Maybe the Mirror Carp are down there, too. I've fished here all my life, and I've never seen one."),
    say('{hero}', "Are you sure they're real?"),
    say('Old Garrow', "My father saw one! Listen, you've got younger eyes than me. Catch one, and come and tell me what it looks like."),
    say('Old Garrow', 'You can have my ring for it. I always sat at the end of the dock, on the west side of town.'),
    ['quest', 'q_sw_catch', 'fish'],
  ],
  remind: [say('Old Garrow', 'No Mirror Carp yet? Try the end of the dock, on the west side of town. And be patient. I was, for fifty-two years.')],
  turnin: [
    say('Old Garrow', "You caught one? Sit down, sit down! How big was it? What did it look like?"),
    say('', 'You tell Old Garrow about the fish. It was as long as your arm, and you could see your face in its scales.'),
    say('Old Garrow', "So Father was right. I told them all he was right. Here, this is my ring. You've earned it."),
    ['give', 'ring:netmender', 'q.sw_catch.reward'],
    ['quest', 'q_sw_catch', 'done'],
  ],
});

quest('stillwater', 'q_sw_letter', 'A Letter for Stonehaven', 'Brisa', {
  deliver: "Brisa at the Stillwater inn is owed money. Take her letter to Warden Brakka in the hall at Stonehaven, in the mountains north of Stillwater.",
  done: "Warden Brakka got Brisa's letter. She paid you 80 crowns.",
}, {
  offer: [
    ['if', 'restored.d02', 'clean'],
    say('Brisa', "Sit anywhere. They're all free. Nobody's stayed here since the lake went black."),
    ['goto', 'ask'],
    ['label', 'clean'],
    say('Brisa', "Sit anywhere, if you can find a chair. We've been full since the lake cleared."),
    ['label', 'ask'],
    say('Brisa', "You look like a walker. Will you be going north at all, up into the mountains?"),
    say('Brisa', "There's a mining town up there, Stonehaven. They owe me for thirty-one barrels. Could you give this to Brakka, their Warden?"),
    ['give', 'item:letter_brakka', 'q.sw_letter.item'],
    ['quest', 'q_sw_letter', 'deliver'],
  ],
  remind: [
    say('Brisa', "Still got my letter? It's for Warden Brakka, in the hall at Stonehaven. That's in the mountains north of here."),
    say('Brisa', 'Warm yourself by the fire before you go. No charge.'),
  ],
  turnin: [
    say('Warden Brakka', 'From the inn at Stillwater? Let me see.'),
    ['take', 'letter_brakka', 1],
    say('Warden Brakka', "Thirty-one barrels. She's right, and she's been very polite about it. I'll pay her today. This is for you."),
    ['give', 'crowns:80', 'q.sw_letter.reward'],
    ['quest', 'q_sw_letter', 'done'],
  ],
});

quest('stillwater', 'q_sw_festival', 'Lanterns on the Lake', 'Lisbet', {
  invite: 'Lisbet in Stillwater is holding a lantern festival. Take her invitations to Elder Maren in Willowbrook and Elder Thistlewane in Leafhollow. Then go back to her.',
  done: 'Both elders are coming to the lantern festival. Lisbet gave you a heart fragment.',
}, {
  offer: [
    say('Lisbet', "Have you seen the lake? You can see the bottom! We can have the lantern festival, the first in nine years!"),
    say('Lisbet', "I've written to Elder Maren in Willowbrook, and to Elder Thistlewane in Leafhollow."),
    say('Lisbet', "But I've got sixty lanterns to make. Could you take the invitations round?"),
    ['give', 'item:invite:2', 'q.sw_festival.item'],
    ['quest', 'q_sw_festival', 'invite'],
  ],
  remind: [say('Lisbet', "Has everyone got one? There's Elder Maren in Willowbrook, and Elder Thistlewane in Leafhollow.")],
  turnin: [
    say('Lisbet', "They're both coming? Oh no. I need more lanterns!"),
    say('Lisbet', "Here, this washed up on the shore when the water cleared. You should have it."),
    ['give', 'fragment', 'q.sw_festival.reward'],
    ['quest', 'q_sw_festival', 'done'],
  ],
  maren: [
    say('Elder Maren', 'The lantern festival in Stillwater? I danced all night at the last one. I had better knees then.'),
    ['take', 'invite', 1],
    ['set', 'q.sw_festival.maren'],
    say('Elder Maren', "Tell Lisbet I'll be there. I'd better set off early."),
  ],
  thistle: [
    say('Elder Thistlewane', "An invitation? For me? Lanterns, floating on the lake..."),
    ['take', 'invite', 1],
    ['set', 'q.sw_festival.thistle'],
    say('Elder Thistlewane', "Please tell Lisbet I'll come. I've never seen the lake. Is it really bigger than the village?"),
  ],
});
