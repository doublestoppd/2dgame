// REEDBANK - marsh village on stilts: lights at night, ropes across the boardwalks, and a boy in bed

import { giver, R, look, looks, npc, outside, quest, say, scene, skinsFrom } from '../kit';
import { before, greet, markStones, ring, sameStone, stoneLater } from './more';

skinsFrom(32);

/** Fen gets his medicine and sits up; a stone later he is out on the boards. */
export const FEN_UP = sameStone('fen');
export const FEN_OUT = stoneLater('fen');

// ---------------------------------------------------------------- people
npc('reedbank', 'rb_elder', 'wenna', {
  name: 'Elder Wenna', look: look('human', '#5a6a5a', '#d8d8d8', 'hood', '#41534a'),
  hooks: [
    { when: 'quest:q_rb_remedy=find,item:frostcap', run: R('q_rb_remedy', 'turnin') },
    { when: 'quest:q_rb_remedy=find', run: R('q_rb_remedy', 'remind') },
    ...giver('q_rb_remedy'),
  ],
  meet: [{ when: '!restored.d06', first: true, says: [
    'Shh. I just got him down. What do you need?',
    "@hero There's one of those lights around here. By a crypt.",
    "They come up out of there every night, and they float in over the boards. It's southeast of here. Fen went after one, up to his waist in that water.",
    "@hero I'm going to go shut it.",
    'Good. Shut the door behind you, too, it bangs.',
  ] }],
  lines: [
    ['ending_seen', "I'm not getting up. There's tea in that pot, honey. Pour me one, too."],
    ['is:finale', 'I slept four nights in a row. I feel like a new person.'],
    ['restored.d06', 'I had the window open last night, and all I heard was frogs.'],
    [null, 'He ate! Half a bowl, and then he wanted to know if frogs eat soup. Now if those lights would quit.'],
  ],
});
before('reedbank', 'town_rb_elder_wenna', 'quest:q_rb_remedy=done,relics>=4,!ending_seen', [
  say('Elder Wenna', 'Did you come by the steeple, the one out in the water? My grandmother got married in there. They all had to go in by boat.'),
], 'met.sunk_church');

npc('reedbank', 'rb_shop', 'sedge', {
  name: 'Sedge', look: look('human', '#6a7a4a', '#3b2a20', 'straw', '#a7bd72'), shop: 'rb_shop',
  hooks: [{ when: 'quest:q_su_well=fetch,!q.su_well.item', run: R('q_su_well', 'sedge') }],
  lines: [
    ['ending_seen', "I finally put prices on everything. It's a lot easier than I thought."],
    ['restored.d06', "I walked home along the water last night. I haven't done that since those lights came."],
    [null, "Wick still owes me for a rope. I don't want to ask him for it now, with the boy so sick."],
  ],
});
greet('reedbank', 'town_rb_shop_sedge', [
  ['ending_seen', "It's all on the tags now. What do you need?"],
  ['restored.d06', "You're soaked. Take a towel. What do you need?"],
  [null, "Just tell me what's fair."],
]);
ring('reedbank', 'town_rb_shop_sedge', 'bought.rb_shop.3', [
  say('Sedge', "That ring in the case was my aunt's. She said nobody ever noticed her with it on. I feel bad charging that much for it."),
]);

npc('reedbank', 'rb_house1', 'odalie', {
  name: 'Odalie', look: look('human', '#443052', '#8a8a8a', 'hood', '#2c2438'),
  hooks: [
    { when: 'quest:q_rb_shadows=find,item:soul_lantern', run: R('q_rb_shadows', 'turnin') },
    { when: 'quest:q_rb_shadows=find', run: R('q_rb_shadows', 'remind') },
    { when: 'is:wand,!quest:q_rb_shadows', run: R('q_rb_shadows', 'offer') },
  ],
  lines: [
    ['ending.release', "There's just one now, and it's the dog's."],
    ['ending.union', "One. I don't know who that is. He seems nice."],
    ['is:finale', "I have to get supper on. Rush, that's not a toy, put that back."],
    ['restored.d06', "Everything in that crypt got up and walked around, and now I've got to put it all back. That's going to take me all winter."],
    [null, "I take care of the graves. It's mostly weeding, this time of year."],
  ],
});

npc('reedbank', 'rb_house1', 'rush', {
  name: 'Little Rush', look: look('human', '#7a8a5a', '#6b4226'),
  lines: [
    ['ending_seen,quest:q_rb_remedy=done', "Fen's up, and we're building a house for the frogs."],
    ['ending_seen', "They've got frogs over there, too, gray ones. I'm saving Fen one. He's still in bed."],
    [FEN_OUT, "Fen's out! He ran right by me! I said, wait, and he didn't, and I had to go get my boots."],
    ['quest:q_rb_remedy=done', "He's sitting up! I told him everything he missed."],
    ['restored.d06', "I check on the frogs every morning. One of them's getting fat."],
    [null, "Fen can't come out, so I'm taking care of his frogs. He's got three of them."],
  ],
});

// (As he looks in the picture of the bed.)
looks.reedbank_fen = { species: 'human', skin: '#a8754f', hair: '#2a2028', coat: '#c9a24e', legs: '#3d5a8c' };
// Fen in bed at the elder's house: what he says from there. (The bed and the jar are pictures of the room; he is up and
// about, as somebody of his own, from FEN_OUT on.)
scene('reedbank', 'fen_in_bed', [
  ['if', FEN_UP, 'up'],
  say('Fen', "Don't touch the jar. There's three in there. One's asleep."),
  say('{hero}', 'Which one?'),
  say('Fen', "I don't know. I can't lift my head up."),
  ['end'],
  ['label', 'up'],
  say('Fen', "I'm allowed to sit. I'm not allowed to get down. Can you see if there's one under the bed? There's supposed to be three."),
]);

outside('reedbank', 'wick', 'Wick', [
  ['ending_seen', "I've been helping Orla over there. I held the boards, and she did the nails."],
  ['restored.d06', "It's dark out there again. I took Fen out to look at them, you know. The lights. I thought he'd get a kick out of it. Don't tell Wenna, okay?"],
  ['quest:q_rb_remedy=done', "Watch the edge. Fen's all better! Wenna finally let me in, and he told me about his frogs the whole time."],
  [null, "Watch the edge. Have you been to see Wenna? She's got Fen in bed, and she won't let me in. How does he look?"],
]);
outside('reedbank', 'rill', 'Old Rill', [
  ['ending_seen', 'I had another Lantern Gar on this morning! I got him all the way up to the boards, and then he let go.'],
  ['restored.d06', "It's all loach today. Are you catching anything?"],
  [null, 'I had one on. A Lantern Gar. I had it right here. And then everything went purple and I let go.'],
]);
outside('reedbank', 'fen', 'Fen', [
  ['ending_seen', "One of my frogs came back! He's got a spot on his leg, so I know it's him."],
  [null, 'I let them go, all three of them! They went right in the water.'],
]);
before('reedbank', 'town_reedbank_fen', 'item:glow_jar', [
  say('Fen', 'Are those glowworms? In a jar? What do you feed them? Can I hold it?'),
], 'met.glowworms');
outside('reedbank', 'orla', 'Orla', [
  ['ending_seen', "I'm building a boardwalk over there now, for Arlen. He has to get out to all those lamps, and the ground's bad."],
  ['restored.d06', "I took the ropes down, so you can go anywhere you want now. I've only got a couple of boards left to do."],
  [null, "I put in four boards yesterday, and three of them are gone. Something's walking around on here at night. So I put up ropes."],
]);

// ---------------------------------------------------------------- quests
quest('reedbank', 'q_rb_remedy', 'Marsh Fever', 'Elder Wenna', {
  find: 'Fen, a boy in Reedbank, is in bed with marsh fever. Find a Frostcap mushroom in the Frostcap Grotto, an ice cave west of Frostwick in the far north. Bring it to Elder Wenna in Reedbank.',
  done: 'Elder Wenna made medicine for Fen from the Frostcap. She gave you the Marshward Ring.',
}, {
  offer: [
    ['if', 'met.rb_elder_wenna', 'known'],
    say('Elder Wenna', 'Shh. I just got him down. What do you need?'),
    say('{hero}', "What's wrong with him?"),
    ['goto', 'what'],
    ['label', 'known'],
    say('{hero}', "What's wrong with Fen?"),
    ['label', 'what'],
    say('Elder Wenna', "It's marsh fever. It's not the kind you die of. I've been saying that all week. I had it when I was little. Hold on a second."),
    ['wait', 0.8],
    say('{hero}', 'Are you sick, too?'),
    say('Elder Wenna', "I stood up too fast. He needs Frostcap. It's a mushroom, a white one, and it only grows on ice. There's a cave of it west of Frostwick, the Frostcap Grotto. That's a week, there and back."),
    say('{hero}', "I'm going up there anyway."),
    say('Elder Wenna', "Then bring it cold. If it's warm when you get here, don't tell me, just go back."),
    ['quest', 'q_rb_remedy', 'find'],
  ],
  remind: [
    say('Elder Wenna', "Did you find the Frostcap? It's a white mushroom, about like this. It's in the ice cave west of Frostwick. Keep your voice down, he was up all night."),
  ],
  turnin: [
    say('Elder Wenna', "Give it here. It's still cold, good. Now where's my little pot?"),
    ['take', 'frostcap', 1],
    say('Elder Wenna', "Fen. Fen, honey, sit up. You don't have to like it. Hold your nose."),
    ['wait', 0.6],
    say('Elder Wenna', "Here, take this, it was my mother's. The water out there won't burn your feet with that on. Fen, all of it!"),
    ...markStones('fen'),
    ['give', 'ring:antidote', 'q.rb_remedy.reward', 'Elder Wenna'],
    ['quest', 'q_rb_remedy', 'done'],
  ],
});

quest('reedbank', 'q_rb_shadows', 'Two Shadows', 'Odalie', {
  find: "Odalie, who looks after Reedbank's graves, wants a better look at your dog's shadow. Bring her the Soul Lantern from the Whisper Vault, the cave south of the village.",
  done: 'Odalie looked at your dog by the light of the Soul Lantern. She gave you 40 crowns and a Golden Tonic.',
}, {
  offer: [
    say('Odalie', "Can you hold him still? I'm not going to hurt him. I just want to see the wall."),
    ['if', 'ending.release', 'gone'],
    ['if', 'ending.union', 'gone'],
    say('', 'There are two shadows on the wall behind {dog}.'),
    say('Odalie', "There's two. One of them's your dog, and I don't know who the other one is."),
    say('{hero}', "You can see that?"),
    say('Odalie', 'My sister had it, with our cat, when she was four. Nobody believed me then, either.'),
    say('Odalie', "I can't make out who it is, with this lamp. They used to have a better one down in the Whisper Vault, a Soul Lantern. It's the cave south of here. If you bring me that, I can tell you."),
    ['goto', 'go'],
    ['label', 'gone'],
    say('Odalie', "Did he have somebody in there with him? There's something around the edge that isn't dog."),
    say('Odalie', "I'd need a better lamp to be sure. There's one in the Whisper Vault, the Soul Lantern. It's the cave south of here. I'd go, but I've got two graves to dig before supper."),
    ['label', 'go'],
    ['quest', 'q_rb_shadows', 'find'],
  ],
  remind: [say('Odalie', "I still can't tell with this lamp. The good one's in the Whisper Vault, just south of here.")],
  turnin: [
    say('Odalie', 'Good, put it on the table. Now get him over by the wall.'),
    ['take', 'soul_lantern', 1],
    ['fx', 'flash'],
    ['wait', 0.6],
    ['if', 'ending.release', 'gone'],
    ['if', 'ending.union', 'union'],
    ['if', 'restored.d06', 'late'],
    say('Odalie', "There's an old man, and he's holding on pretty tight. And there's a dog, asleep, up against his back."),
    say('Oswin', 'Against my back? I thought he was hiding from me! All this time! Is he comfortable? I can move over! Good boy! Good boy!'),
    say('Odalie', "Quit wagging, I can't see."),
    ['goto', 'pay'],
    ['label', 'late'],
    say('Odalie', "They've run together here. And here. I can't get a line between them anymore."),
    // (Not a word from him while the two of them do not talk.)
    ['if', 'seen.quarrel,!seen.next_door', 'pay'],
    say('Oswin', "That's my sleeve, isn't it? There, on the left?"),
    say('{hero}', "That's his ear."),
    ['goto', 'pay'],
    ['label', 'union'],
    say('Odalie', "There's only one. There were two people in there, I think, but I can't find where one stops and the other one starts."),
    ['goto', 'pay'],
    ['label', 'gone'],
    say('Odalie', "That's all dog now. There was an old man in there with him. He's gone."),
    ['label', 'pay'],
    say('Odalie', "Here, that's what I'd have spent on oil. And take this tonic. A family gave it to me, and I don't need it."),
    ['give', 'crowns:40', 'q.rb_shadows.reward', 'Odalie'],
    ['give', 'item:tonic_gold', 'q.rb_shadows.reward2', 'Odalie'],
    ['quest', 'q_rb_shadows', 'done'],
  ],
});
