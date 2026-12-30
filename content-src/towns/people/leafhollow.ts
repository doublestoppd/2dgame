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
    "Is that somebody at the door? Oh! You're, come in, please, watch your head. Everybody does that.",
    ['if', '!met.wb_elder_maren', 'trees'],
    '@hero Elder Maren sent me.',
    "Maren did? She's well? I owe her a letter. Then this must be the dog that took her slipper!",
    ['label', 'trees'],
    "@hero I'm here about the purple light.",
    "Yes. It's in the old sanctuary. I walked up there on Monday, and I got as far as the fence. All the trees up there are black.",
    "@hero I'm going to go shut it.",
    "With only the dog? I'm sorry, I should have said thank you first. It's the east road, and then north, and you turn west at the berry bushes. You'll know it by the trees.",
  ] }, { when: 'ending_seen,quest:q_lh_seed=done', id: 'cutting', says: [
    "I've got a cutting off the Heartseed in this pot. I'm taking it over there. Is there any dirt?",
    '@hero Some. By the wash lines.',
    'I should have asked before I packed. Can you hold this? No, by the bottom, it leaks.',
  ] }],
  lines: [
    ['ending_seen', "I've been to the lake. It doesn't stop! I stood there all afternoon, waiting to see where it stopped."],
    ['!restored.d01', "There's soup. It's acorn. I'm sorry, I don't know what dogs eat. Does he like acorns?"],
    ['t.seed_today', "I'm going to go plant it now, before I set it down someplace and forget where."],
    ['is:finale', "Maren says everybody's going down to that light tonight. We talked about it. We're going to come out and stand on the road, at least."],
    ['relics>=6', "I have to look up at it now. The Heartseed. I had a speech ready for when it got to my shoulder, and I missed it."],
    ['relics>=3', "It's up to my knee! We go up there evenings and sing to it. Fernie sings the loudest. We should've asked what songs it likes, I suppose there's nobody to ask."],
    [null, "It's in the ground. I water it every morning, and then I think, was that too much? Do you know anything about trees?"],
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
    ['ending_seen', "I count for everybody now. They come and get me. Elder Thistlewane's got eleven chairs. He said nine."],
    ['relics>=5', "Nobody watches me count anymore. I lost my place twice yesterday."],
    ['restored.d01', "Everything's growing at once, and I only have so many shelves. Take a squash. Take two, I can't close the door."],
    [null, "Forty. And one's cracked, but I knew about the cracked one."],
  ],
});
greet('leafhollow', 'town_lh_shop_burrlin', [
  ['ending_seen', 'Hold on. Sixteen, seventeen. Okay. What do you need?'],
  ['quest:q_lh_burrow=done', "Forty of those. You can take one, I'll write it down."],
  ['restored.d01', 'Watch the beans, they came up through the step. What do you need?'],
  [null, 'Thirty-one of those. Thirty if you take one.'],
]);
ring('leafhollow', 'town_lh_shop_burrlin', 'bought.lh_shop.2', [
  say('Burrlin', "There's a ring in the case that's good for walking. A peddler traded it to me for two cheeses. He said it makes you faster, and I think it does."),
], 'quest:q_lh_burrow=done');

npc('leafhollow', 'lh_house1', 'fernie', {
  name: 'Fernie', look: look('sylvan', '#c9d97a', '#5a8a3a'),
  lines: [
    ['ending_seen', 'How many of me is it to the other side?', '@hero Um. Two hundred?', "That's not very many!"],
    ['relics>=4', 'How high is snow? Is it higher than me? If you go under it, can you still breathe?'],
    ['restored.d01', 'The fireflies came back! One was this big. No, this big! It sat on my nose.'],
    [null, "Is it bigger than a house? The thing in the sanctuary? Is it bigger than you?", "@hero I haven't seen it yet.", 'Can you come back and tell me? Use your arms.'],
  ],
});
npc('leafhollow', 'lh_house1', 'mosswick', {
  name: 'Old Mosswick', look: look('sylvan', '#6a7a4a', '#d8d8c0'),
  meet: { when: 'restored.d01,!ending_seen', id: 'pears', says: [
    'Is the pear tree still there? In the garden, by the wall?',
    "@hero There's a stump. It's got a shoot on it.",
    'A shoot? How long? Show me with your fingers. That long! And is it green all the way down?',
  ] },
  lines: [
    ['ending_seen', "I take two cans of water up there every morning. Three, when it's hot. It's got four leaves, and something ate the fifth one."],
    ['tiers>=3', "Your dog said excuse me. He went by me in the door there, and he said excuse me. I haven't told anybody."],
    ['restored.d01', "Fernie! Where did we put the watering can? It had a dent in it. It's not under the bed, I looked under the bed."],
    [null, 'That was a garden once, up there. My grandmother had a pear tree in it. It was still standing in the spring, and I keep thinking somebody ought to go look.'],
  ],
});

outside('leafhollow', 'fennel', 'Fennel', [
  ['ending_seen', 'I went to the crossroads! On purpose! A man said hello to me, and I said it back.'],
  ['quest:q_lh_burrow=hunt', "I'm not saying it's him. But he's got the only key, and I had six jars on that shelf."],
  ['relics>=5', "I got all the way to where you can't see the houses. And then I could still smell the soup, so I don't know if it counts."],
  ['relics>=3', 'I went as far as the berry bushes today. Tomorrow I might go around them.'],
  ['restored.d01', "I'm outside! I've been outside since breakfast! Did you see the leaves?"],
  [null, "Are you a, wait, stay there. Okay. You can come a little closer. If it's about the trees, Elder Thistlewane's in the house up there."],
]);
before('leafhollow', 'town_leafhollow_fennel', 'relics>=2,!ending_seen', [
  say('Fennel', "Have you seen that owl with the mailbag? He's up in the big nest tree. He doesn't deliver it. He just carries it around."),
], 'met.post_owl');

outside('leafhollow', 'sorrel', 'Sorrel', [
  ['ending_seen', "I brought you berries! They were right here. I had them when I left the house."],
  ['quest:q_lh_burrow=done', "Burrlin counted my berries for me. Two hundred and six! I'd have said fifty."],
  ['quest:q_lh_burrow=hunt', "I gave him nine jars in the fall. Nine. I'm not saying anything."],
  ['restored.d01', "You've been up there. Are the bushes okay? The ones by the fence? I'd go look, but nobody'll come with me."],
  [null, "I used to go up there for berries, by the old sanctuary. You can hear things walking around in it now."],
]);

outside('leafhollow', 'moss', 'Clover', [
  ['ending_seen', "Everybody asks me now. They bring a chair. If I leave out the oak, they make me start over."],
  ['is:finale', 'It was two men.', "@hero I know. I met them both.", "That's what I said! I said two!"],
  ['relics>=5', "There was another one, after him. Really tall. He came out slow, and he went around and touched all the leaves. You won't believe that, either."],
  ['restored.d01', "I told them about the man, and they said it was probably a deer. I know what deer look like! I see deer every day!"],
  [null, "It's going to rain. The man? I already told you about the man."],
]);
before('leafhollow', 'town_leafhollow_moss', '!relics>=5', [
  say('Clover', 'I was up in the oak. A light came on in the garden, and a man ran out of it without his hat.'),
], 'met.clover_night');

outside('leafhollow', 'yarrow', 'Old Yarrow', [
  ['ending_seen', "I've got a new one. I'm not telling you. It's about Fennel. No. I can't, I promised. He's got a cheese under the bed."],
  ['quest:q_lh_seed=done', "Everybody knows now. I don't know what to do with myself. Did you want to hear about my hip?"],
  ['item:heartseed', "Is that it, in your bag? Was it still dry? I never said a word. Only to Clover's mother, and she guessed."],
  ['quest:q_lh_seed', "I'm not supposed to talk about the cave. The mossy one. It's dry in the back, I'd guess.", '@hero How do I get there?', "I promised! So I can't tell you it's the north road, and over the river. And you'd go west, then south, and I didn't say that, either."],
  [null, 'We hid something when the creatures came. I promised not to say what. It was heavy, though. Ask me something else.'],
]);

// ---------------------------------------------------------------- quests
quest('leafhollow', 'q_lh_seed', 'The Heartseed', 'Elder Thistlewane', {
  find: 'Elder Thistlewane of Leafhollow wants the Heartseed back from the Mossy Hollow, a cave. Leave Leafhollow by the north road and go west across the river. On the other side, follow the path west, then south.',
  done: 'You brought the Heartseed to Elder Thistlewane. You got 70 crowns and a Red Tonic.',
}, {
  offer: [
    ['if', 'met.lh_elder_thistlewane', 'known'],
    say('Elder Thistlewane', "You're the one who, come in, please, watch your head. Everybody does that."),
    ['label', 'known'],
    say('Elder Thistlewane', "The trees are putting out leaves. Did we do anything? No. We sat in here."),
    say('Elder Thistlewane', "And we hid the Heartseed. You can grow a whole grove out of one of those, and we stuck it in a cave and ran home."),
    say('{hero}', 'Which cave?'),
    say('Elder Thistlewane', "The Mossy Hollow. We all promised not to talk about it, so now Yarrow's the only one who knows the way back, and he won't tell me. He promised."),
    say('Elder Thistlewane', "I'm not good at asking for things. Do you like mushrooms? No, that isn't, could you go and get it? Please?"),
    ['quest', 'q_lh_seed', 'find'],
  ],
  remind: [
    ['if', 'has_vest', 'wet'],
    say('Elder Thistlewane', "You couldn't get over the river? No, it's deep. It's always deep, I don't know why I asked you. It can wait till there's a way."),
    ['end'],
    ['label', 'wet'],
    say('Elder Thistlewane', "Did you get to the Mossy Hollow? I used to swim that river every morning, before breakfast. I'd be in it now, if it wasn't for the creatures."),
  ],
  turnin: [
    say('Elder Thistlewane', "You found it! Feel that, it's warm. It's still alive. Hello. I'm so sorry."),
    ['take', 'heartseed', 1],
    say('Elder Thistlewane', "I'll put it up by the sanctuary, where the ground went bad. These are for you. Is that enough? It isn't, is it? Wait, there's one more."),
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
    say('Burrlin', "I had forty jars on that shelf. Look at it. Thirty-one, and one's cracked."),
    say('Burrlin', 'I count it every night, and everybody watches me count it.'),
    say('{hero}', 'They think you ate them?'),
    say('Burrlin', "Nobody says it! They come in here for one onion, and they look at my stomach."),
    say('Burrlin', "And there's something under the floor at night. I can hear it chewing, my bed's right over it. There's a cave down there, just south of the village. I haven't, um. I haven't looked."),
    ['quest', 'q_lh_burrow', 'hunt'],
  ],
  remind: [say('Burrlin', 'Twenty-nine. I did it twice, and then I did it from the other end. Did you go down there yet?')],
  turnin: [
    say('{hero}', "It was a plant. A really big one. It had your jars, they're all down there in the roots."),
    ['if', '!item:winter_jar', 'none'],
    ['take', 'winter_jar', 1],
    say('Burrlin', "It didn't even eat them? This is my lid! This one's plums! What did it want them for?"),
    say('Burrlin', "Put it here, on the counter, where they can see it when they come in. No, turn it around. With the label out."),
    ['goto', 'pay'],
    ['label', 'none'],
    say('Burrlin', "It didn't even eat them? What did it want them for? Never mind, I'll get the cart. Fennel! You're coming with me, bring a light!"),
    ['label', 'pay'],
    ['give', 'crowns:80', 'q.lh_burrow.reward', 'Burrlin'],
    ['give', 'item:potion', 'q.lh_burrow.reward2', 'Burrlin'],
    ['quest', 'q_lh_burrow', 'done'],
  ],
});
