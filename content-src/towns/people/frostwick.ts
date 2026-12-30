// FROSTWICK - a village in the snow where nobody has slept since the first night: short-tempered before, sleepy after.
// Yorick is jolly, because he's alone in a shop all day. The others are tired.

import { look, quest, R, say, scene, skinsFrom } from '../kit';
import { outdoors, person } from './east';

skinsFrom(22);

// ---------------------------------------------------------------- people
person('frostwick', 'fw_inn', 'hilde', {
  name: 'Hilde', look: look('human', '#a04a5a', '#e8e8e8'),
  hooks: [{ when: 'quest:q_sh_stove=deliver,item:stove_plate', run: R('q_sh_stove', 'turnin') }],
  once: [
    // (He has come up the hill long before anything sent him there.)
    { id: 'early', when: '!restored.d04,!tier:2', says: [
      "Shut the door, please! Okay. Sit down anywhere there's room.",
      "@hero What's that noise?",
      "That's the tower. It started the night of that purple light, and it hasn't quit since. Half the town sleeps here now, because I have the thickest walls.",
      '@hero Did anybody go up and look?',
      'In that wind? Torsten tried it, and he got as far as the woodpile. Do you want some soup?',
    ] },
    { id: 'up', when: '!restored.d04,tier:2', says: [
      "Come in, come in, sit down. You're freezing.",
      "@hero We're going up there. To the tower.",
      "Brannoch's up there already, and he took a folding chair with him. If you see him, tell him his supper's getting cold.",
    ] },
  ],
  lines: [
    ['ending_seen', "Hm? I'm up. I was just resting my eyes. Is it Sunday?"],
    ['quest:q_sh_stove=done,relics>=7', "Dorrum wrote to me. It's two whole pages. He wants to know if the stove's doing all right."],
    ['quest:q_sh_stove', "The stove doesn't smoke anymore! I made bread this morning. Have a piece, and give the dog one."],
    ['restored.d04', "I slept the whole night through! Everybody did. They've all gone home now, and I've got the place to myself."],
    [null, "I haven't slept in weeks, so if I call you Torsten, I'm sorry."],
  ],
});
person('frostwick', 'fw_inn', 'brannoch', {
  name: 'Old Brannoch', look: look('human', '#4a5a7a', '#d8d8d8', 'hood', '#4a5a7a'),
  hooks: [
    { when: 'is:wand,!dungeon:d04,!seen.brannoch_wand', run: 'brannoch_wand' },
    // (He gives the letter away on the steps of the tower, scene after_d04. This is for whoever got past that.)
    { when: 'restored.d04,!quest:q_fw_apprentice', run: R('q_fw_apprentice', 'offer') },
    { when: 'quest:q_fw_apprentice=deliver', run: R('q_fw_apprentice', 'remind') },
  ],
  once: [
    { id: 'gone', when: 'ending.release', says: [
      '@hero Oswin said he owes you for the candles. He asked me to pay you.',
      "He did? Well, how much did he say?",
      "@hero He said it was a whole box. I found one of them up in the woods. It's kind of used up.",
      "Let me see. Yeah, that's one of mine. No, put your money away, what would I buy? I'll put it on the sill here.",
      "Did I ever tell you about the horse trough? This is in February. He's telling me about hinges, and he walks right into it, and he keeps on talking. Sit down, sit down.",
    ] },
    { id: 'both', when: 'ending.union', says: [
      ['go', 'dog', '@brannoch:-1:0', 0, 60],
      ['arrive'],
      ['face', 'dog', 'down'],
      "Well, look at that. He went right for the chair. Did you tell him to?",
      "@hero I didn't say anything.",
      say('{dog}', "It's a good chair! It smells like soup. Is it somebody's?"),
      "No, no. You stay there. I'll go see if there's another blanket.",
    ] },
    { id: 'stairs', when: 'relics>=5,!ending_seen', says: [
      "Does he still complain about the stairs? We've got four of them in this whole building, and I heard about them all winter.",
    ] },
    { id: 'candles', when: 'restored.d04,!ending_seen', says: [
      "He went through a whole winter's worth of candles. The blue ones. I'd come down in the morning, and he'd still be up, writing.",
      "Nobody else likes the blue ones, so I guess it's all right.",
    ] },
  ],
  lines: [
    ['ending.union', 'He comes up here by himself sometimes, for the crusts. I was telling him about my knee last night, and he fell asleep.'],
    ['ending_seen', "I got a letter from your Elder Maren, about Oswin. That was nice of her. I'm writing back, but I'm only up to January."],
    ['restored.d04', 'Everybody wants to hear about the tower, and Hilde says I keep getting it wrong. Sit down. What was it that was up there?'],
    // (On his folding chair, in the snow below the tower.)
    ['tier:2', "I came up here to have a look at the tower. I can't sleep anyway, with that noise."],
    [null, "Sit down, if you're staying. Take this one here, the other one has a short leg."],
  ],
});
person('frostwick', 'fw_shop', 'yorick', {
  name: 'Yorick', look: look('human', '#7a5a3d', '#a0522d', 'cap', '#a04a5a'),
  shop: {
    id: 'fw_shop', ruin: 'd04',
    ask: ['Do you need a hat? I have hats.', 'Come in, come in! Look at everything!', 'A customer! Stay a minute!'],
    ring: [3, "You see that ring in the glass, with the red in it? It's always warm. I had it on all winter, and I didn't get one cold."],
  },
  once: [
    { id: 'ship', when: 'talked.fw_shop_yorick', says: [
      'Did you see that ship, out there in the ice? It was full of onions. The whole town lived on those for a year.',
      '@hero What happened to the people?',
      'They walked in, over the ice. A couple of them stayed here.',
    ] },
  ],
  lines: [
    ['ending_seen', "Nobody needs a hat now that the wind quit. I should've ordered boots."],
    ['restored.d04', 'They all slept, and then they all came in here at the same time! I sold two sleds and a shovel!'],
    [null, "Everybody's over at Hilde's, trying to sleep. You don't have to buy anything, come in and warm up."],
  ],
});
person('frostwick', 'fw_house1', 'sunniva', {
  name: 'Sunniva', look: look('human', '#3d5a8c', '#c9a24e', 'hood', '#e8e8e8'),
  hooks: [
    { when: 'quest:q_fw_ice=fish,fish.frost_pike', run: R('q_fw_ice', 'turnin') },
    { when: 'quest:q_fw_ice=fish', run: R('q_fw_ice', 'remind') },
    { when: '!quest:q_fw_ice', run: R('q_fw_ice', 'offer') },
  ],
  lines: [
    // (At the hole in the ice, with everybody else.)
    ['ending_seen', "My hand's no better, and the nets came up empty again this morning. We'll stay out here another hour. Hilde's sending soup."],
    ['relics>=7', "I go out and look at the nets every morning. There's nothing in them yet."],
    [null, "Nothing. We had eight nets down. It was one fish. I don't know what I thought."],
  ],
});
// The script id and roster key keep the old name (docs/WRITING.md).
person('frostwick', 'fw_house1', 'mika', {
  name: 'Eskil', look: look('human', '#d08a4a', '#c9a24e'),
  once: [
    { id: 'sock', when: '!restored.d04', says: [
      "I sleep under the bed now. It's not so loud under there.",
    ] },
    { id: 'pike', when: 'quest:q_fw_ice=done', says: ["I told Torsten that Mama caught it, and he didn't believe me."] },
  ],
  lines: [
    ['ending.union', 'He bowed first! I was just going to, and he already did it!'],
    ['ending_seen', "I'm teaching {dog} how to bow. He used to know how, but he forgot."],
    ['relics>=5', 'I dropped my mitten, and your dog brought it back, and he bowed! Make him do it again!'],
    ['restored.d04', "I slept on top of the bed last night! And I didn't get up once!"],
    [null, "Mama says it's just the wind. It doesn't sound like wind."],
  ],
});
outdoors('frostwick', 'inga', {
  name: 'Inga',
  once: [
    { id: 'night', when: '!restored.d04', says: ['I was hanging laundry the night it started, and the wind took the whole line. They found one of my sheets over in Stonehaven.'] },
    { id: 'whale', when: 'restored.d04', says: ["Did you walk along the shore? Those big ribs out there are from a whale. They've been there since before I was born."] },
  ],
  lines: [
    ['ending_seen', "I got my sheet back! Tessa brought it over from Stonehaven. It's got a hole in it, but I can fix that."],
    ['restored.d04', "I've got the whole line up again. It'll all be dry by tonight."],
    [null, "What day is it? I've lost track."],
  ],
});
outdoors('frostwick', 'bjarn', {
  name: 'Bjarn',
  once: [
    { id: 'vane', when: 'item:weathervane', says: [
      "Hey, that's mine! That's off my roof! Where was it?",
      '@hero A long way from here. Do you want it back?',
      "No, you keep it. It's bent, and I already put something else up there."],
    },
    { id: 'quit', when: 'restored.d04,cave_08.boss', says: [
      'Hey, it stopped! That snoring, over in the cave! Did you do that?',
      '@hero Yeah.',
      "Thank you! I'm going to go lie down.",
    ] },
  ],
  lines: [
    ['ending_seen', "I'm going over there to help with the roofs. Half of theirs fell in. I'll be gone till winter, I think."],
    ['restored.d04,!cave_08.boss', "Now that the wind quit I can hear the other thing. There's a cave northeast of here, and something in it snores. All night long!"],
    ['restored.d04', "I got up on the roof this morning and fixed the shingles. You couldn't stand up there before."],
    [null, "I can't hear a thing out here! Go in to Hilde's, it's warm in there!"],
  ],
});
outdoors('frostwick', 'odda', {
  name: 'Little Odda',
  lines: [
    ['ending_seen', "This one's a king! He has a crown, see?"],
    ['relics>=7', "They're melting. Mom says I can't keep them in the cellar."],
    ['restored.d04', "Now there's two of them! That one's a girl."],
    [null, 'I made a snow dog! Do you want to help me make another one?'],
  ],
});
outdoors('frostwick', 'halvar', {
  name: 'Torsten',
  lines: [
    ['ending_seen,quest:q_fw_ice=done', "Empty again. We'll try it once more on Thursday, a little farther out."],
    ['ending_seen', "I'm going to put the net out again one of these days. I just don't want everybody standing around."],
    ['quest:q_fw_ice=done', "Nothing. We're going again tomorrow. Sunniva wants to try it deeper."],
    ['quest:q_fw_ice', "Did she send you out there? I had my net down all day last week, and everybody came to watch. I don't really want to talk about it."],
    ['restored.d04', 'I finally got some sleep. I should get my net out, but somebody else can go first this time.'],
    [null, 'Morning. Is it morning?'],
  ],
});

// ---------------------------------------------------------------- the main story
// In the inn when he comes before the tower is open, and below the tower (H2: column 70, row 9; the chair at (2,3)) after that.
scene('frostwick', 'brannoch_wand', [
  ['set', 'seen.brannoch_wand'],
  ['if', 'tier:2', 'snow'],
  ['face', 'brannoch', 'down'],
  ['goto', 'both'],
  ['label', 'snow'],
  ['face', 'h2_brannoch', 'right'],
  say('Old Brannoch', 'Hey! Over here! Come here a minute!'),
  ['move', 'player', 73, 12, 52],
  ['face', 'player', 'left'],
  ['label', 'both'],
  say('Old Brannoch', "Wait a minute, let me see that. That's Oswin's wand! That was on my kitchen table all winter!"),
  ['if', 'tier:2', 'behind'],
  // (Behind the boy's legs, and low: he hopes that nobody looks.)
  ['go', 'dog', '@player:0:1', 0, 70],
  ['goto', 'hid'],
  ['label', 'behind'],
  ['go', 'dog', 74, 12, 70],
  ['label', 'hid'],
  ['arrive'],
  ['pose', 'dog', 'low'],
  ['wait', 0.8],
  say('Old Brannoch', 'Is he here? Did he come up with you?'),
  say('{hero}', 'Uh, no. He gave it to me.'),
  say('Old Brannoch', "He gave it to you? He wouldn't even let me hold it. Is he sick?"),
  ['face', 'player', 'right'],
  ['if', 'tier:2', 'look'],
  ['face', 'player', 'down'],
  ['label', 'look'],
  ['wait', 0.6],
  ['pose', 'dog', ''],
  ['face', 'dog', 'left'],
  ['wait', 0.25],
  ['face', 'dog', 'right'],
  ['wait', 0.25],
  ['face', 'dog', 'left'],
  ['wait', 0.7],
  say('{hero}', "He's around."),
  say('Old Brannoch', "Well, you tell him he still owes me for a whole box of blue candles. And tell him his chair's free, if he wants to come by."),
  ['face', 'brannoch', 'left'],
  ['face', 'h2_brannoch', 'left'],
  ['wait', 0.8],
]);

// ---------------------------------------------------------------- quests
// It begins on the steps of the tower (after_d04) and ends with Halvenne (halvenne_letter, sunwell.ts).
quest('frostwick', 'q_fw_apprentice', "Oswin's Letter", 'Old Brannoch', {
  deliver: "Oswin wrote a letter to Halvenne, his old student, and never sent it. Old Brannoch had it all this time. Take it to her, in or near Sunwell, the desert town east of Stillwater.",
  done: "Halvenne read Oswin's letter. Now she knows who's in the dog. She gave you a heart fragment.",
}, {
  offer: [
    say('Old Brannoch', "There you are! He left a letter here, it was down behind the cushion the whole time. It's for that student of his, Halvenne. She's down in Sunwell."),
    say('Old Brannoch', "I didn't open it. I wanted to. Could you take it to her? I can't walk that far with my knee."),
    ['give', 'item:oswin_letter', 'q.fw_apprentice.item'],
    ['quest', 'q_fw_apprentice', 'deliver'],
  ],
  remind: [say('Old Brannoch', "Did you find her yet? It's Halvenne, in Sunwell. Tell her I'm sorry it took so long, I didn't know I had it.")],
});

quest('frostwick', 'q_fw_ice', 'A Frost Pike for Sunniva', 'Sunniva', {
  fish: "Nobody in Frostwick puts a net out anymore, because nobody knows if there's any Frost Pike left. Catch one at the hole in the ice northwest of the village, and then tell Sunniva.",
  done: 'You caught a Frost Pike for Sunniva. Now everybody in Frostwick is putting nets out again. She gave you 100 crowns and a Golden Tonic.',
}, {
  offer: [
    ['if', 'restored.d04', 'quiet'],
    say('Sunniva', "Push on the door, it won't latch with this wind. You fish, don't you? You've got hook scars. I can't close this hand past here, see? So that's me done until spring."),
    ['goto', 'ask'],
    ['label', 'quiet'],
    say('Sunniva', "Hi. You fish, don't you? You've got hook scars. I can't close this hand past here, see? So that's me done until spring."),
    ['label', 'ask'],
    say('{hero}', 'What do you get up here?'),
    say('Sunniva', "Pike. We used to eat it all winter. Then Torsten put his net out, and it came up empty with everybody standing there, and now nobody wants to be next."),
    say('Sunniva', "I just want to know if there's one down there. One's enough. I'd give you a hundred crowns for it."),
    say('{hero}', 'Where do you go?'),
    say('Sunniva', "There's a hole in the ice, northwest of here. Dress warm."),
    ['quest', 'q_fw_ice', 'fish'],
  ],
  remind: [say('Sunniva', "Nothing? How deep did you go? Let it all the way down. They sit right on the bottom when it's this cold.")],
  turnin: [
    say('Sunniva', "Is that a pike? Let me see it. Look at the teeth on that!"),
    say('Sunniva', "Eskil! Go tell Torsten! No, tell him I caught it!"),
    ['face', 'mika', 'down'],
    say('Sunniva', "Here's your hundred. And drink this, your lips are blue. We're putting all the nets out tonight, every one. I can't pull, but I'm going to go stand there."),
    ['give', 'crowns:100', 'q.fw_ice.reward'],
    ['give', 'item:tonic_gold', 'q.fw_ice.reward2'],
    ['quest', 'q_fw_ice', 'done'],
  ],
});
