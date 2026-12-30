// LEAFHOLLOW - sylvans: gentle, shy forest people who grow and store food

import { giver, R, look, npc, outside, quest, say, skinsFrom } from '../kit';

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
  meet: { when: '!restored.d01', says: [
    "A visitor! Come in, come in. Mind your head.",
    ['if', '!met.wb_elder_maren', 'trees'],
    '@hero Elder Maren sent me.',
    'Then this must be the dog who took her slipper!',
    ['label', 'trees'],
    "@hero I've come about the purple light.",
    "Oh. It's in the old sanctuary. Creatures come out of it, and every tree they touch turns black.",
    "@hero We're going to close it.",
    "You are? With only a dog? Then leave by the east road, turn north, and go west when you come to the berry bushes. You'll know it by the trees.",
  ] },
  lines: [
    ['ending_seen', "Our lookout went up the tallest tree this morning. She says it's green all the way to the lake. Rest here a while."],
    ['!restored.d01', "I'll keep some soup warm for you. It's acorn. The dog can have some, too, if he likes acorns."],
    ['is:finale', "The forest is green right to the edges. Wherever you're going next, please come back and see it."],
    ['t.seed_today', "I'm going to plant it now, before I put it down and forget where. Thank you. Thank you both."],
    [null, "The Heartseed has its first root! We sing to it every evening. {dog} may join in, if he likes."],
  ],
});
npc('leafhollow', 'lh_shop', 'burrlin', {
  name: 'Burrlin', look: look('sylvan', '#a7bd72', '#37694a'), shop: 'lh_shop',
  hooks: [
    { when: 'quest:q_wb_boat=timber,!q.wb_boat.item', run: R('q_wb_boat', 'burrlin') },
    { when: 'quest:q_lh_burrow=hunt,cave_02.boss', run: R('q_lh_burrow', 'turnin') },
    ...giver('q_lh_burrow'),
  ],
  talkHooks: [{ when: 'quest:q_lh_burrow=hunt', run: R('q_lh_burrow', 'remind') }],
  lines: [
    ['restored.d01', "Everything's growing again. Look at these shelves! I can't store it all, so please, buy something."],
    [null, "Half the village keeps its food in my cellar, and I have to count it. There were a hundred and twelve nuts this morning."],
  ],
});
npc('leafhollow', 'lh_house1', 'fernie', {
  name: 'Fernie', look: look('sylvan', '#c9d97a', '#5a8a3a'),
  lines: [
    ['tiers>=2', "Have you really seen snow? Is it soft? Can you eat it?"],
    ['restored.d01', 'The fireflies came back! I counted a hundred and six, and then they all moved.'],
    [null, "Are you going to the sanctuary? Old Mosswick says there are monsters. How many legs do they have?"],
  ],
});
npc('leafhollow', 'lh_house1', 'mosswick', {
  name: 'Old Mosswick', look: look('sylvan', '#6a7a4a', '#d8d8c0'),
  lines: [
    ['tiers>=3', "Your dog listens the way a person does. I've been watching him. Does he ever answer?"],
    ['restored.d01', "My grandmother said there was a door in that place, and somebody shut it long ago. I never believed her. Was it true?"],
    [null, "That sanctuary was a garden once. My grandmother picked pears there. The tree was still standing in the spring."],
  ],
});
outside('leafhollow', 'fennel', 'Fennel', [
  ['restored.d01', "You came back! Look up. New leaves!"],
  [null, "Oh! You made me jump. You're so tall! Are all humans that tall?", "This is Leafhollow. If you've come about the trees, talk to Elder Thistlewane, in the house just up there."],
]);
outside('leafhollow', 'sorrel', 'Sorrel', [
  ['restored.d01', "I've just been up to the sanctuary, and there were berries! I picked you some. Then I ate them. Sorry."],
  [null, "I used to pick berries, up on the way to the old sanctuary. I don't go now. I can hear things moving."],
]);
outside('leafhollow', 'moss', 'Clover', [
  ['restored.d01', "It's going to rain. Can you smell it? The whole forest smells better."],
  [null, "There's a purple light between the trees at night. I saw a man standing in it once, with a crown on. He was touching the leaves."],
]);
outside('leafhollow', 'yarrow', 'Old Yarrow', [
  ['quest:q_lh_seed=done', "So the Heartseed's home. Now I can stop pretending I don't know where it was."],
  ['item:heartseed', "You found it, then. Good. I never said a word."],
  ['quest:q_lh_seed', "The Mossy Hollow? I've never heard of it. I promised I'd never heard of it."],
  [null, "We hid something in a cave when the creatures came. Don't ask me what. I promised."],
]);

// ---------------------------------------------------------------- quests
quest('leafhollow', 'q_lh_seed', 'The Heartseed', 'Elder Thistlewane', {
  find: 'Elder Thistlewane of Leafhollow wants the Heartseed back from the Mossy Hollow, a cave. Leave Leafhollow by the north road and go west across the river. On the other side, follow the path west, then south.',
  done: 'You brought the Heartseed to Elder Thistlewane. You got 70 crowns and a Red Tonic.',
}, {
  offer: [
    ['if', 'met.lh_elder_thistlewane', 'known'],
    say('Elder Thistlewane', "A visitor! Come in, come in. Mind your head."),
    ['label', 'known'],
    say('Elder Thistlewane', "The light's gone, and there are new leaves outside my window already. That was you, wasn't it? Thank you."),
    say('Elder Thistlewane', "May I ask one more thing? When the creatures came, we hid our Heartseed. A whole new grove can grow from it."),
    say('Elder Thistlewane', "It's in a cave across the river, the Mossy Hollow. Go out by the north road, then west. The path on the other side goes west, and then south."),
    say('Elder Thistlewane', "There are slimes in there now, and we're too small to fight. Would you bring it home?"),
    ['quest', 'q_lh_seed', 'find'],
  ],
  remind: [
    ['if', 'has_vest', 'wet'],
    say('Elder Thistlewane', "You couldn't get across the river? No, it's deep just now. The Heartseed can wait until you've found a way."),
    ['end'],
    ['label', 'wet'],
    say('Elder Thistlewane', "Have you been to the Mossy Hollow yet? Don't mind getting wet. I used to swim that river every morning, when I was younger."),
  ],
  turnin: [
    say('Elder Thistlewane', "You found it! Feel how warm it is. It's alive."),
    ['take', 'heartseed', 1],
    say('Elder Thistlewane', "I'll plant it by the sanctuary, where the ground went bad. Please, take these."),
    ['set', 't.seed_today'],
    ['give', 'crowns:70', 'q.lh_seed.reward'],
    ['give', 'item:potion', 'q.lh_seed.reward2'],
    ['quest', 'q_lh_seed', 'done'],
  ],
});

quest('leafhollow', 'q_lh_burrow', 'The Rootmaw', 'Burrlin', {
  hunt: "A plant monster is eating Leafhollow's winter food. Beat it in the Rootmaw Burrow, a cave just south of the village. Then tell Burrlin at the shop.",
  done: 'You beat the Rootmaw. Burrlin gave you 80 crowns and a Red Tonic.',
}, {
  offer: [
    ['if', 'q.wb_boat.item', 'known'],
    say('Burrlin', "A customer! Good. Are you any use with that stick? Something's eating our winter food."),
    ['goto', 'what'],
    ['label', 'known'],
    say('Burrlin', "One more thing, while you're here. Are you any use with that stick? Something's eating our winter food."),
    ['label', 'what'],
    say('{hero}', 'What is it?'),
    say('Burrlin', "We call it the Rootmaw. It's a plant, and it's all mouth. Its roots come up through my cellar floor."),
    say('Burrlin', "It lives in the cave just south of the village, the Rootmaw Burrow. Get rid of it and I'll pay you well."),
    ['quest', 'q_lh_burrow', 'hunt'],
  ],
  remind: [say('Burrlin', "I lost two more sacks last night. That Rootmaw's still down there in its burrow.")],
  turnin: [
    say('Burrlin', "No roots last night! I slept right through. You really got it? Here, this is from all of us."),
    ['give', 'crowns:80', 'q.lh_burrow.reward'],
    ['give', 'item:potion', 'q.lh_burrow.reward2'],
    ['quest', 'q_lh_burrow', 'done'],
  ],
});
