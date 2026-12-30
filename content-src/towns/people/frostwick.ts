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
      "Door! Door, door, door. Okay. Sit down. Not there, somebody's sleeping there.",
      "@hero What's that noise?",
      "That's the tower. It started the night of that purple light, and it hasn't quit since. I've got half the town on my floor, because I have the thickest walls.",
      '@hero Did anybody go up and look?',
      "In that wind? Torsten got as far as the woodpile. Do you want soup? I might've salted it twice.",
    ] },
    { id: 'up', when: '!restored.d04,tier:2', says: [
      "You're letting the snow in. Come on, come on, sit. You're blue.",
      "@hero We're going up there. To the tower.",
      "Brannoch's up there already, on a folding chair. In that wind! I told him no, and he took the chair anyway. If you see him, tell him his supper's getting cold.",
    ] },
  ],
  lines: [
    ['ending_seen', "Hm? What? I'm up. I'm up. Is it Sunday?"],
    ['quest:q_sh_stove=done,relics>=7', "Dorrum wrote to me. It's mostly about the bolts. I've got it here somewhere, hang on, I just had it."],
    ['quest:q_sh_stove', "It doesn't smoke anymore! I made bread, and it came out brown on both sides. Have a piece. Give the dog one."],
    ['restored.d04', "I slept eleven hours! I've got a line on my face from the pillow, look. They all went home and left me the straw."],
    [null, "I haven't slept since the first, so if I call you Torsten, just go with it."],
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
      "Did I tell you about the horse trough? This is in February, and he's telling me about hinges, and he walks right into it. And he comes up, and he says, as I was saying. Sit down, sit down, there's more.",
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
      "Does he still complain about the stairs? There's four of them in this whole building, and he'd stop on the third one and tell me how they should've done it.",
    ] },
    { id: 'candles', when: 'restored.d04,!ending_seen', says: [
      "He went through a whole winter's worth of candles. The blue ones. I'd come down in the morning, and he's still up, and I say, did you sleep? And he says, what color is ice, really?",
      "Nobody else likes the blue ones, so I guess it's all right. My sister does. She's in Stillwater.",
    ] },
  ],
  lines: [
    ['ending.union', "He comes up here by himself sometimes, for the crusts. I was telling him about my knee last night, and he fell asleep on my foot."],
    ['ending_seen', "I told the one about the horse trough again last night. Yorick says, I've heard that one. I said, well, then you can help me with the end."],
    ['restored.d04', "I'm telling everybody about the tower, and I say there were two dragons, and Hilde says it was one. You were in there. Was it one?"],
    // (On his folding chair, in the snow below the tower.)
    ['tier:2', "I came up to have a look at the tower. Nobody's sleeping down there anyway. Hilde salted the soup twice."],
    [null, "Sit down, if you're staying. No, take the other one, that one has a short leg. I keep saying I'll fix it."],
  ],
});
person('frostwick', 'fw_shop', 'yorick', {
  name: 'Yorick', look: look('human', '#7a5a3d', '#a0522d', 'cap', '#a04a5a'),
  shop: {
    id: 'fw_shop', ruin: 'd04',
    ask: ['Do you need a hat? I have hats.', 'Come in, come in! Look at everything!', 'A customer! Stay a minute!'],
    ring: [3, "You see that one in the glass, with the red in it? It's always warm. I slept with it on once, in January, and I woke up and I'd kicked all the blankets off."],
  },
  once: [
    { id: 'ship', when: 'talked.fw_shop_yorick', says: [
      "Did you see that ship, out there in the ice? It was full of onions. We ate onions for a year!",
      '@hero What happened to the people?',
      "Oh, they walked in. They were sick of onions, too. One of them married my aunt.",
    ] },
  ],
  lines: [
    ['ending_seen', "Nobody's buying hats now that the wind quit, so I'm wearing them. I've got three on. Do you want this one? It's warm already."],
    ['restored.d04', "They all slept, and then they all came in here at the same time! I sold a sled! I don't even sell sleds, that was my sled!"],
    [null, "You're the first one since Tuesday. They're all over at Hilde's, lying on the floor with their eyes open. You don't have to buy anything. Do you want to see the hats?"],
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
    ['ending_seen', "My hand's no better, and they came up empty again this morning. Hilde's sending out soup, though. Can you hold this pole a minute?"],
    ['relics>=7', "There was a boot in one of them yesterday. Everybody ran over to look."],
    [null, "Nothing. We had eight nets down. It was one fish. I don't know what I thought."],
  ],
});
// The script id and roster key keep the old name (docs/WRITING.md).
person('frostwick', 'fw_house1', 'mika', {
  name: 'Eskil', look: look('human', '#d08a4a', '#c9a24e'),
  once: [
    { id: 'sock', when: '!restored.d04', says: [
      "I'm not under the bed because of the noise. I was looking for something.",
      '@hero What were you looking for?',
      'My, um. A sock.',
    ] },
    { id: 'pike', when: 'quest:q_fw_ice=done', says: ["I told Torsten that Mama caught it. And he said, with that hand? And I said I have to go home now."] },
  ],
  lines: [
    ['ending.union', "He bowed first! I was just going to, and he already did it! And then he asked me if I had any cheese!"],
    ['ending_seen', "He won't bow anymore, so I'm teaching him. You go like this. He just licks me. Hold his butt up."],
    ['relics>=5', "I dropped my mitten, and your dog brought it back, and he bowed! Like this! Make him do it again!"],
    ['restored.d04', "I slept on the bed! On top of it! I only fell out one time."],
    [null, "Mama says it's just the wind. I told it to stop, and it got louder."],
  ],
});
outdoors('frostwick', 'inga', {
  name: 'Inga',
  once: [
    { id: 'night', when: '!restored.d04', says: ["I was hanging laundry when it started, and it took everything. The whole line. One of my sheets ended up in Stonehaven. Somebody sent me a note."] },
    { id: 'whale', when: 'restored.d04', says: ["Did you walk along the shore? With the big ribs? That's a whale. My father used to hang his coat on it."] },
  ],
  lines: [
    ['ending_seen', "I got a sock back! It came over with Tessa's mule. I don't think it's mine, but I'm keeping it."],
    ['restored.d04', "I've got the whole line up again, and nothing's going anywhere. Can you hand me a pin? They're right by your foot."],
    [null, 'What day is it? No, really.'],
  ],
});
outdoors('frostwick', 'bjarn', {
  name: 'Bjarn',
  once: [
    { id: 'vane', when: 'item:weathervane', says: [
      "Hey, that's mine! That's off my roof! Where was it?",
      '@hero A long way from here. Do you want it back?',
      "Is it bent? It's bent. No, you keep it. I already put a pot up there."],
    },
    { id: 'quit', when: 'restored.d04,cave_08.boss', says: [
      "Listen. No, listen!",
      "@hero I don't hear anything.",
      "It quit! That snoring! I'm going to go lie down and see if it stays like that.",
    ] },
  ],
  lines: [
    ['ending_seen', "I'm going over there to do roofs. There isn't one over there with all its corners. I have two ladders, and I can only carry one."],
    ['restored.d04,!cave_08.boss', "Now that the wind quit I can hear the other thing. There's a cave northeast of here, and something in it snores. All night long!"],
    ['restored.d04', "I've got the pot down off the roof again. It wasn't pointing at anything, it just rattled."],
    [null, "What? I can't, come over here, out of the wind. No, that's worse. What?"],
  ],
});
outdoors('frostwick', 'odda', {
  name: 'Little Odda',
  lines: [
    ['ending_seen', "This one's a king! He has a crown, see? It's a pie pan. Your dog can shake hands with him, but he has to be careful."],
    ['relics>=7', "They're melting. He doesn't have any ears anymore. Mom says I can't keep him in the cellar."],
    ['restored.d04', "Now there's two! That one's the girl. Don't let your dog pee on her."],
    [null, "I made a snow dog! He needs a friend, but I only had one carrot."],
  ],
});
outdoors('frostwick', 'halvar', {
  name: 'Torsten',
  lines: [
    ['ending_seen,quest:q_fw_ice=done', "Empty. It's good and cold today, though, they like that. We'll try it again Thursday."],
    ['ending_seen', "I'm going to put the net out again one of these days. I just don't want everybody standing around."],
    ['quest:q_fw_ice=done', "Nothing. We're going again Thursday. Sunniva says deeper. I said it doesn't get any deeper, that's the bottom."],
    ['quest:q_fw_ice', "Did she send you out there? I had my net down all day last week, and everybody came to watch. I don't really want to talk about it."],
    ['restored.d04', "I slept so long that my arm's still asleep. I should get the net out. Somebody else can go first, though."],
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
  say('Old Brannoch', "Wait a minute, let me see that. That's Oswin's wand! It was on my kitchen table all winter. I got soup on it."),
  ['if', 'tier:2', 'behind'],
  // (Under the table.)
  ['go', 'dog', '@brannoch:-2:0', 0, 70],
  ['goto', 'hid'],
  ['label', 'behind'],
  ['go', 'dog', 74, 12, 70],
  ['label', 'hid'],
  ['wait', 0.8],
  say('Old Brannoch', 'Is he here? Did he come up with you?'),
  say('{hero}', 'Uh, no. He gave it to me.'),
  say('Old Brannoch', "He gave it to you? I asked him could I hold it one time, this was in January, and he says no. Is he sick?"),
  ['face', 'player', 'right'],
  ['if', 'tier:2', 'look'],
  ['face', 'player', 'down'],
  ['label', 'look'],
  ['wait', 0.6],
  ['face', 'dog', 'left'],
  ['wait', 0.25],
  ['face', 'dog', 'right'],
  ['wait', 0.25],
  ['face', 'dog', 'left'],
  ['wait', 0.7],
  say('{hero}', "He's around."),
  say('Old Brannoch', "Well, you tell him he owes me for a whole box of blue candles. No, don't say that, he'll never come. Tell him the chair's free."),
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
    say('Old Brannoch', "I didn't open it. I wanted to. You take it to her, my knee won't do the desert."),
    ['give', 'item:oswin_letter', 'q.fw_apprentice.item'],
    ['quest', 'q_fw_apprentice', 'deliver'],
  ],
  remind: [say('Old Brannoch', "Did you find her yet? It's Halvenne, in Sunwell. Tell her I didn't open it. Tell her it was behind the cushion, there was a spoon back there, too.")],
});

quest('frostwick', 'q_fw_ice', 'A Frost Pike for Sunniva', 'Sunniva', {
  fish: "Nobody in Frostwick puts a net out anymore, because nobody knows if there's any Frost Pike left. Catch one at the hole in the ice northwest of the village, and then tell Sunniva.",
  done: 'You caught a Frost Pike, so they put all the nets out. The nets came up empty. Sunniva gave you 100 crowns and a Golden Tonic.',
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
    say('Sunniva', "There's a hole in the ice, northwest of here. My drill's still out there somewhere, so don't step on it."),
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
