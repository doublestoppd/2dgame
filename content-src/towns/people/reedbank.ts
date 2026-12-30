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
    ['ending_seen', "Don't get up, because I'm not getting up. There's tea in that pot. Pour me one, too, honey. No, more than that."],
    ['is:finale', "I slept four nights in a row. I don't know what to do with myself after supper. Did I always have that chair?"],
    ['restored.d06', "I had the window open last night. It was only frogs. I lay there listening to them for an hour, like a crazy person."],
    [null, 'He ate! Half a bowl, and then he wanted to know if frogs eat soup. Now if those lights would quit.'],
  ],
});
before('reedbank', 'town_rb_elder_wenna', 'quest:q_rb_remedy=done,relics>=4,!ending_seen', [
  say('Elder Wenna', "Did you come by the steeple, the one out in the water? My grandmother got married in there. They all had to go in by boat, and somebody lost a shoe."),
], 'met.sunk_church');

npc('reedbank', 'rb_shop', 'sedge', {
  name: 'Sedge', look: look('human', '#6a7a4a', '#3b2a20', 'straw', '#a7bd72'), shop: 'rb_shop',
  hooks: [{ when: 'quest:q_su_well=fetch,!q.su_well.item', run: R('q_su_well', 'sedge') }],
  lines: [
    ['ending_seen', "I charged somebody. Full price! He just paid it and left. I felt so bad, I ran after him with a hat."],
    ['restored.d06', "I walked home along the water last night. I've been paying Orla to take me the long way around. In eggs. I'm all out of eggs."],
    [null, "Wick owed me for a rope, and he's got all that going on, so I said forget it. And then I needed a rope."],
  ],
});
greet('reedbank', 'town_rb_shop_sedge', [
  ['ending_seen', "It says four on the tag. So, four, I guess. What do you need?"],
  ['restored.d06', "You're soaked. Take a towel, they're, just take it. What do you need?"],
  [null, "Just tell me what's fair."],
]);
ring('reedbank', 'town_rb_shop_sedge', 'bought.rb_shop.3', [
  say('Sedge', "That ring in the case was my aunt's. She wore it when she came home late, and my uncle never once heard her. I don't like saying what it costs."),
]);

npc('reedbank', 'rb_house1', 'odalie', {
  name: 'Odalie', look: look('human', '#443052', '#8a8a8a', 'hood', '#2c2438'),
  hooks: [
    { when: 'quest:q_rb_shadows=find,item:soul_lantern', run: R('q_rb_shadows', 'turnin') },
    { when: 'quest:q_rb_shadows=find', run: R('q_rb_shadows', 'remind') },
    { when: 'is:wand,!quest:q_rb_shadows', run: R('q_rb_shadows', 'offer') },
  ],
  lines: [
    ['ending.release', "One. It's the right one."],
    ['ending.union', "One. I don't know who that is. He seems nice."],
    ['is:finale', "I had to move the lamp. I kept looking over there while I was eating. Rush, that's not a toy, put that back."],
    ['restored.d06', "Everything in that crypt got up and walked around, and now I've got to go put it all back. There's no list of who goes where, so I've been going by the shoes."],
    [null, "People come out here to cry, mostly. You're the first one to ask me a question."],
  ],
});

npc('reedbank', 'rb_house1', 'rush', {
  name: 'Little Rush', look: look('human', '#7a8a5a', '#6b4226'),
  lines: [
    ['ending_seen,quest:q_rb_remedy=done', "Fen's up, and we're making a house. It's for frogs. You can't come in, you're too big."],
    ['ending_seen', "They've got frogs over there, too, gray ones. I'm saving Fen one. He's still in bed."],
    [FEN_OUT, "Fen's out! He ran right by me! I said, wait, and he didn't, and I had to go get my boots."],
    ['quest:q_rb_remedy=done', "He's sitting up! I told him everything he missed. There wasn't very much. A board broke."],
    ['restored.d06', "I check on the frogs every morning. One of them's getting fat, and I only give them the same."],
    [null, "Fen can't come out. I'm in charge of his frogs. I have to go over there and count them, and there's three."],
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
  ['ending_seen', "I walked right off the end of Orla's new one. She says it goes someplace. It doesn't yet."],
  ['restored.d06', "It's dark out there again. I took Fen out to look at them, you know. The lights. I thought he'd get a kick out of it. Don't tell Wenna, okay?"],
  [null, "Watch the edge. Have you been to see Wenna? She's got Fen in bed, and I'm not supposed to, um. How's he look?"],
]);
outside('reedbank', 'rill', 'Old Rill', [
  ['ending_seen', 'I had one on again! Lit up like a window! I had it right up to the boards, and I went to get the net, and I was standing on the net.'],
  ['restored.d06', "Loach. Loach. That's a stick. You had anything? Don't tell me if you did."],
  [null, 'I had one on. A Lantern Gar. I had it right here. And then everything went purple and I let go.'],
]);
outside('reedbank', 'fen', 'Fen', [
  ['ending_seen', "One came back! That's him! He's got a thing on his leg, see? No, you have to get down low."],
  [null, "I let them go, all three of them! It took forever! That one just sat there, and I had to push him."],
]);
before('reedbank', 'town_reedbank_fen', 'item:glow_jar', [
  say('Fen', "Are those glowworms? In a jar? Do they fight? What do you feed them? Can I hold it?"),
], 'met.glowworms');
outside('reedbank', 'orla', 'Orla', [
  ['ending_seen', "I'm building one over there now. For Arlen. It starts at his door, and it goes out about this far, and it stops. That's how he wants it."],
  ['restored.d06', "I took the ropes down. That's sixty-two boards since the spring. Jump on that one for me. No, harder, you're heavier than that."],
  [null, "I put in four yesterday, and three of them are gone. Something's walking around on here at night. So I put up ropes. Well, one of them's my wash line."],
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
    say('Elder Wenna', "It's marsh fever. It's not the kind you die of. I've been saying that all week. I had it when I was, hold on."),
    ['wait', 0.8],
    say('{hero}', 'Are you sick, too?'),
    say('Elder Wenna', "I stood up too fast. He needs Frostcap. It's a mushroom, a white one, and it only grows on ice. There's a cave of it west of Frostwick, the Frostcap Grotto. That's a week, there and back."),
    say('{hero}', "I'm going up there anyway."),
    say('Elder Wenna', "Then bring it cold. If it's warm when you get here, don't tell me, just go back."),
    ['quest', 'q_rb_remedy', 'find'],
  ],
  remind: [
    say('Elder Wenna', "Is that it? No. It's white, the Frostcap, about like this. It's west of Frostwick, in the ice cave. Keep your voice down, he was up all night."),
  ],
  turnin: [
    say('Elder Wenna', "Give it here. It's cold! It's so cold I can't, good. Where's the little pot? I had it in my hand."),
    ['take', 'frostcap', 1],
    say('Elder Wenna', "Fen. Fen, honey, sit up. You don't have to like it. Hold your nose."),
    ['wait', 0.6],
    say('Elder Wenna', "Here, this was my mother's. It keeps your feet from stinging out there. I've got boots. Fen, all of it!"),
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
    say('Odalie', "Yeah, there's two. I don't know what to tell you. There's two."),
    say('{hero}', "You can see that?"),
    say('Odalie', "My sister had it, with our cat. She was four. Nobody believed me then, either, so now I check everybody's shadow."),
    say('Odalie', "I can't make out who it is, with this lamp. They used to have a better one down in the Whisper Vault, a Soul Lantern. It's the cave south of here. If you bring me that, I can tell you."),
    ['goto', 'go'],
    ['label', 'gone'],
    say('Odalie', "Did he have somebody in there with him? Because that's not all dog, around the edge. It's like when you wear somebody's coat for a while."),
    say('Odalie', "I'd need a better lamp. There's one in the Whisper Vault, the Soul Lantern. It's the cave south of here. I'd go, but I've got two to dig before supper."),
    ['label', 'go'],
    ['quest', 'q_rb_shadows', 'find'],
  ],
  remind: [say('Odalie', "I've still only got this lamp. The good one's in the Whisper Vault, just south of here. Watch the, well, you'll see.")],
  turnin: [
    say('Odalie', "Put it on the table. Not there, that's my supper. Now get him over by the wall."),
    ['take', 'soul_lantern', 1],
    ['fx', 'flash'],
    ['wait', 0.6],
    ['if', 'ending.release', 'gone'],
    ['if', 'ending.union', 'union'],
    ['if', 'restored.d06', 'late'],
    say('Odalie', "There's an old man, and he's holding on pretty tight. And there's a dog, asleep, up against his back."),
    say('Oswin', "Against my back? I thought he was hiding from me! All this time! Is he comfortable? I can move over, if he, good boy. Good boy!"),
    say('Odalie', "Quit wagging, I can't see."),
    ['goto', 'pay'],
    ['label', 'late'],
    say('Odalie', "They've run together here. And here. I can't get a line between them anymore."),
    say('Oswin', "That's my sleeve, isn't it? On the left? Or is that, no, sleeves don't have, what are those called? He's got two of them."),
    say('{hero}', 'Ears.'),
    ['goto', 'pay'],
    ['label', 'union'],
    say('Odalie', "Only one. I'm looking for the place where they're joined, and there isn't a place. Turn him around? No. Same thing."),
    ['goto', 'pay'],
    ['label', 'gone'],
    say('Odalie', "That's all dog now. There was an old man, you can still see where he sat. He didn't get pulled out. He got up."),
    ['label', 'pay'],
    say('Odalie', "Here, that's what I'd have spent on oil. And take this bottle. A family gave it to me, he didn't need it anymore, and it only sits there."),
    ['give', 'crowns:40', 'q.rb_shadows.reward', 'Odalie'],
    ['give', 'item:tonic_gold', 'q.rb_shadows.reward2', 'Odalie'],
    ['quest', 'q_rb_shadows', 'done'],
  ],
});
