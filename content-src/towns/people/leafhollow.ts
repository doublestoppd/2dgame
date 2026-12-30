// LEAFHOLLOW - sylvans: they live a long time, they're shy, and they hid when the trees went black. They know it, too.

import { giver, R, look, npc, outside, quest, say, skinsFrom } from '../kit';
import { before, greet, ring } from './more';

skinsFrom(9);

// ---------------------------------------------------------------- people
npc('leafhollow', 'lh_elder', 'thistlewane', {
  name: 'Elder Thistlewane', look: look('sylvan', '#6a8a4a', '#e6d5a1'),
  hooks: [
    { when: 'quest:q_sw_festival=invite,!q.sw_festival.thistle', run: R('q_sw_festival', 'thistle') },
    { when: 'quest:q_lh_seed=find,item:heartseed', run: R('q_lh_seed', 'turnin') },
    { when: 'quest:q_lh_seed=find', run: R('q_lh_seed', 'remind') },
    { when: 'restored.d01,!quest:q_lh_seed', run: R('q_lh_seed', 'offer') },
  ],
  meet: [{ when: '!restored.d01', says: [
    "Oh! Come in, please. Watch your head, the door's low.",
    ['if', '!met.wb_elder_maren', 'trees'],
    '@hero Elder Maren sent me.',
    'Maren did? Is she well? I still owe her a letter.',
    ['label', 'trees'],
    "@hero I'm here about the purple light.",
    "Yes. It's in the old sanctuary. I walked up there on Monday, and I got as far as the fence. All the trees up there are black.",
    "@hero I'm going to go shut it.",
    "Thank you. One of us should've gone. It's the east road, and then north, and you turn west at the berry bushes. You'll know it by the trees.",
  ] }, { when: 'ending_seen,quest:q_lh_seed=done', id: 'cutting', says: [
    "I've got a cutting off the Heartseed in this pot. I'm taking it over there. Is there any dirt?",
    '@hero Some. By the wash lines.',
    "Then I'll bring a bag of ours, too, to be safe.",
  ] }],
  lines: [
    ['ending_seen', "I finally went to see the lake. It's so much bigger than I thought. I was there all afternoon."],
    ['!restored.d01', "There's soup if you're hungry, it's acorn. We don't go out much since the trees went bad."],
    ['t.seed_today', "I'm going to go plant it now, while it's still light out."],
    ['is:finale', "Maren says everybody's going down to that light tonight. We talked about it, and we're going to come out as far as the road."],
    ['relics>=6', "The Heartseed's taller than I am now! You can see it from the fence."],
    ['relics>=3', "The Heartseed's up to my knee already. We go up there in the evenings and sing to it. Fernie sings the loudest."],
    [null, "The Heartseed's in the ground. Do you know anything about trees? I water it every morning, and I'm worried it's too much."],
  ],
});

npc('leafhollow', 'lh_shop', 'burrlin', {
  name: 'Burrlin', look: look('sylvan', '#a7bd72', '#37694a'), shop: 'lh_shop',
  hooks: [
    { when: 'quest:q_wb_boat=timber,!q.wb_boat.item', run: R('q_wb_boat', 'burrlin') },
    { when: 'quest:q_lh_burrow=hunt,cave_02.boss', run: R('q_lh_burrow', 'turnin') },
  ],
  talkHooks: [
    ...giver('q_lh_burrow'),
    { when: 'quest:q_lh_burrow=hunt', run: R('q_lh_burrow', 'remind') },
  ],
  lines: [
    ['ending_seen', "People come and ask me to count things for them now. I did all of Elder Thistlewane's firewood this morning."],
    ['relics>=5', "The shelf's still full. I count it every night before bed anyway."],
    ['restored.d01', "Everything's growing at once, and I only have so many shelves. Take a squash with you."],
    [null, 'All forty are back on the shelf. I put a lock on the cellar door, too.'],
  ],
});
greet('leafhollow', 'town_lh_shop_burrlin', [
  ['ending_seen', "Just a second, I'm counting. Okay. What do you need?"],
  ['quest:q_lh_burrow=done', 'Come in! What do you need?'],
  ['restored.d01', 'Watch the beans, they came up through the step. What do you need?'],
  [null, "Come in. I don't have much left."],
]);
ring('leafhollow', 'town_lh_shop_burrlin', 'bought.lh_shop.2', [
  say('Burrlin', "There's a ring in the case that's good for walking. A peddler traded it to me for some cheese."),
], 'quest:q_lh_burrow=done');

npc('leafhollow', 'lh_house1', 'fernie', {
  name: 'Fernie', look: look('sylvan', '#c9d97a', '#5a8a3a'),
  lines: [
    ['ending_seen', 'How many of me is it to the other side?', '@hero Um. Two hundred?', "That's not very many!"],
    ['relics>=4', 'How high is snow? Is it higher than me?'],
    ['restored.d01', 'The fireflies came back! There were some in the house!'],
    [null, "Is it bigger than a house? The thing in the sanctuary? Is it bigger than you?", "@hero I haven't seen it yet.", 'Can you come back and tell me?'],
  ],
});
npc('leafhollow', 'lh_house1', 'mosswick', {
  name: 'Old Mosswick', look: look('sylvan', '#6a7a4a', '#d8d8c0'),
  meet: { when: 'restored.d01,!ending_seen', id: 'pears', says: [
    'Is the pear tree still there? In the garden, by the wall?',
    "@hero There's a stump. It's got a shoot on it.",
    "A shoot? Then it's still alive! I'll have to go up there and water it.",
  ] },
  lines: [
    ['ending_seen', "I go up every morning and water the pear tree. It's got four leaves on it now."],
    ['tiers>=3', 'Your dog just said excuse me. He went by me in the door there. Did you teach him that?'],
    ['restored.d01', 'Fernie! Where did we put the watering can?'],
    [null, 'That was a garden once, up there. My grandmother had a pear tree in it. It was still standing in the spring.'],
  ],
});

outside('leafhollow', 'fennel', 'Fennel', [
  ['ending_seen', 'I walked all the way to the crossroads yesterday. My feet hurt.'],
  ['quest:q_lh_burrow=hunt', "There are jars missing at Burrlin's, and some of those were mine. He has the only key, too."],
  ['relics>=5', "I walked so far today that I couldn't see the houses anymore. It wasn't as bad as I thought."],
  ['relics>=3', "I went as far as the berry bushes today. There aren't any more creatures out there, are there?"],
  ['restored.d01', "I'm outside! I've been outside since breakfast! Did you see the leaves?"],
  [null, "Stay there. Okay, you can come a little closer. If it's about the trees, Elder Thistlewane's in the house up there."],
]);
before('leafhollow', 'town_leafhollow_fennel', 'relics>=2,!ending_seen', [
  say('Fennel', "Have you seen that owl with the mailbag? He's up in the big nest tree."),
], 'met.post_owl');

outside('leafhollow', 'sorrel', 'Sorrel', [
  ['ending_seen', 'The berries are ripe, up by the sanctuary. Go ahead and pick as many as you want.'],
  ['quest:q_lh_burrow=done', 'I told Burrlin I was sorry. I never said it was him, but I thought it was.'],
  ['quest:q_lh_burrow=hunt', "I gave Burrlin nine jars in the fall, and I'd like to know where they went."],
  ['restored.d01', "You've been up there. Are the bushes okay? The ones by the fence? I'd go look, but nobody'll come with me."],
  [null, "I used to go up there for berries, by the old sanctuary. You can hear things walking around in it now."],
]);

outside('leafhollow', 'moss', 'Clover', [
  ['ending_seen', "People keep asking me about that night. I've told it so many times now that I'm sick of it."],
  ['is:finale', 'There were two men that night, in the garden. Do you believe me?', '@hero I do. I met them both.', "Thank you! I've been telling everybody it was two!"],
  ['relics>=5', 'That night, after the first man ran off, another one came out. He was really tall. He came out slow, and he went around and touched all the leaves.'],
  ['restored.d01', 'I told them about the man I saw, and they said it was probably a deer.'],
  [null, "It's going to rain. I should take my wash in."],
]);
before('leafhollow', 'town_leafhollow_moss', '!relics>=5', [
  say('Clover', 'I saw it, the night the trees went black. I was up in the oak. A light came on in the sanctuary garden, and a man came running out of it without his hat.'),
], 'met.clover_night');

outside('leafhollow', 'yarrow', 'Old Yarrow', [
  ['ending_seen', "I'm glad that's over with, I'm no good with secrets. Did you see how big the tree is? We all take turns watering it."],
  ['quest:q_lh_seed=done', 'They all know about the cave now, so I can talk about it. I carried that thing the whole way there. It was heavy.'],
  ['item:heartseed', 'Is that it, in your bag? Did it stay dry in there? Take it to Elder Thistlewane, quick.'],
  ['quest:q_lh_seed', "The cave? I promised I wouldn't talk about it.", '@hero Elder Thistlewane asked me to go get it.', "Oh. Then I guess it's all right. You take the north road and go over the river. Then it's west, and then south. We put it way in the back, where it's dry."],
  [null, 'We hid something when the creatures came. I promised not to say what. Ask me something else.'],
]);

// ---------------------------------------------------------------- quests
quest('leafhollow', 'q_lh_seed', 'The Heartseed', 'Elder Thistlewane', {
  find: 'Elder Thistlewane of Leafhollow wants the Heartseed back from the Mossy Hollow, a cave. Leave Leafhollow by the north road and go west across the river. On the other side, follow the path west, then south.',
  done: 'You brought the Heartseed to Elder Thistlewane. You got 70 crowns and a Red Tonic.',
}, {
  offer: [
    ['if', 'met.lh_elder_thistlewane', 'known'],
    say('Elder Thistlewane', "You're the one who shut that gateway! Come in, please, watch your head."),
    ['label', 'known'],
    say('Elder Thistlewane', "The trees are putting out leaves again, and we didn't do a thing. We sat in here with the door shut."),
    say('Elder Thistlewane', 'We hid the Heartseed, too. You can grow a whole grove out of one of those, and we put it in a cave and ran home.'),
    say('{hero}', 'Which cave?'),
    say('Elder Thistlewane', "It's called the Mossy Hollow. Yarrow's the one who carried it there, so he knows the way. I was too scared to go along."),
    say('Elder Thistlewane', "Could you go get it for us? I know that's a lot to ask."),
    ['quest', 'q_lh_seed', 'find'],
  ],
  remind: [
    ['if', 'has_vest', 'wet'],
    say('Elder Thistlewane', "You couldn't get over the river? No, it's deep there. It can wait till you find a way across."),
    ['end'],
    ['label', 'wet'],
    say('Elder Thistlewane', "Did you get to the Mossy Hollow? It's across the river. I used to swim that every morning, but I wouldn't now, with those creatures around."),
  ],
  turnin: [
    say('Elder Thistlewane', "You found it! Oh, it's still warm. That means it's alive."),
    ['take', 'heartseed', 1],
    say('Elder Thistlewane', "I'll plant it up by the sanctuary, where the ground went bad. These are for you. It's not much."),
    ['set', 't.seed_today'],
    ['give', 'crowns:70', 'q.lh_seed.reward'],
    ['give', 'item:potion', 'q.lh_seed.reward2'],
    ['quest', 'q_lh_seed', 'done'],
  ],
});

// (Id kept from the time when it was only about the monster.)
quest('leafhollow', 'q_lh_burrow', 'Forty Jars', 'Burrlin', {
  hunt: "Burrlin's winter jars are disappearing from his shop in Leafhollow. He hears something under his cellar floor at night. There's a cave just south of the village.",
  done: "You found Burrlin's jars and beat the thing that took them. He gave you 80 crowns and a Red Tonic.",
}, {
  offer: [
    say('Burrlin', "I had forty jars on that shelf. That's the food for the winter, for the whole village. There's thirty-one now."),
    say('{hero}', "Who's taking them?"),
    say('Burrlin', "I don't know! Everybody thinks I'm eating them. They don't say it, but I can tell."),
    say('Burrlin', "And I hear chewing under the floor at night, right under my bed. There's a cave just south of the village. I think it goes all the way under here. I haven't looked."),
    ['quest', 'q_lh_burrow', 'hunt'],
  ],
  remind: [say('Burrlin', 'Two more jars were gone this morning. Did you go down in that cave yet?')],
  turnin: [
    say('{hero}', "It was a plant. A really big one. It had your jars, they're all down there in the roots."),
    ['if', '!item:winter_jar', 'none'],
    ['take', 'winter_jar', 1],
    say('Burrlin', "It didn't even eat them? This is my lid! This one's plums! What did it want them for?"),
    say('Burrlin', 'Put it here, on the counter, where they can see it when they come in.'),
    ['goto', 'pay'],
    ['label', 'none'],
    say('Burrlin', "All of them? And they're not broken? I'll get the cart. Fennel! Come help me, and bring a light!"),
    ['label', 'pay'],
    ['give', 'crowns:80', 'q.lh_burrow.reward', 'Burrlin'],
    ['give', 'item:potion', 'q.lh_burrow.reward2', 'Burrlin'],
    ['quest', 'q_lh_burrow', 'done'],
  ],
});
