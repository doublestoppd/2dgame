// FROSTWICK - snowy village: warm, homely people

import { giver, R, look, npc, outside, quest, say, scene, skinsFrom } from '../kit';

skinsFrom(22);

// ---------------------------------------------------------------- people
npc('frostwick', 'fw_inn', 'hilde', {
  name: 'Hilde', look: look('human', '#a04a5a', '#e8e8e8'),
  hooks: [{ when: 'quest:q_sh_stove=deliver,item:stove_plate', run: R('q_sh_stove', 'turnin') }],
  meet: [{ when: '!restored.d04,!tier:2', id: 'early', first: true, says: [
    // (He has come up the hill long before anything sent him there.)
    "Shut the door, quick! You've walked up here in that coat? For fun?",
    "@hero What's that noise?",
    "A storm. It got into the old tower, and it won't come out. Nobody in Frostwick has slept since.",
    '@hero Somebody ought to do something about it.',
    'Somebody ought to have some soup. Sit down.',
  ] }, { when: '!restored.d04,tier:2', first: true, says: [
    "Shut the door, quick! Look at you, you're blue. Come and sit by the fire.",
    '@hero Is it always this loud?',
    "Ever since that storm got into the old tower. All night, every night. Nobody in Frostwick has slept since.",
    "@hero We're going up there.",
    "To the tower? In this? Then you'll get warm first, and I won't hear another word!",
  ] }],
  lines: [
    ['quest:q_sh_stove=done', "That new stove plate's a treasure. Feel how warm it is in here! Sit by the fire as long as you like."],
    ['restored.d04', "Listen. Nothing! I slept till noon. Sit down by the fire, there's soup."],
    [null, "There's always room by the fire. You won't get much sleep, though, with that wind howling out of the tower."],
  ],
});
npc('frostwick', 'fw_inn', 'brannoch', {
  name: 'Old Brannoch', look: look('human', '#4a5a7a', '#d8d8d8', 'hood', '#4a5a7a'),
  hooks: [
    { when: 'quest:q_fw_apprentice=deliver', run: R('q_fw_apprentice', 'remind') },
    { when: 'is:wand,!quest:q_fw_apprentice', run: R('q_fw_apprentice', 'offer') },
  ],
  lines: [
    ['tiers>=4', "I tell everyone about you and the tower. It was only the one dragon, but I've made it three. You don't mind, do you?"],
    [null, "Halvenne wrote to me! Four pages, and three of them are rude about Oswin. I think she's forgiven him."],
  ],
});
npc('frostwick', 'fw_shop', 'yorick', {
  name: 'Yorick', look: look('human', '#7a5a3d', '#a0522d', 'cap', '#a04a5a'), shop: 'fw_shop',
  hooks: [{ when: 'quest:q_em_quench=fetch,!q.em_quench.item', run: R('q_em_quench', 'yorick') }],
  lines: [
    ['restored.d04', "I went outside this morning, and my hat stayed on! First time in weeks!"],
    [null, "Stamp the snow off, please. And hold on to that door! The wind's had two hats off me this week."],
  ],
});
npc('frostwick', 'fw_house1', 'sunniva', {
  name: 'Sunniva', look: look('human', '#3d5a8c', '#c9a24e', 'hood', '#e8e8e8'),
  hooks: [
    { when: 'quest:q_fw_ice=fish,fish.frost_pike', run: R('q_fw_ice', 'turnin') },
    { when: 'quest:q_fw_ice=fish', run: R('q_fw_ice', 'remind') },
    ...giver('q_fw_ice'),
  ],
  lines: [
    ['restored.d04', "Pike in the nets and no wind in the chimney. We'll eat well this winter, thanks to you."],
    [null, "Warm your hands. There's tea in the pot. Eskil, please fetch a cup. A clean one."],
  ],
});
// The script id and roster key keep the old name (docs/WRITING.md).
npc('frostwick', 'fw_house1', 'mika', {
  name: 'Eskil', look: look('human', '#d08a4a', '#c9a24e'),
  lines: [
    ['tiers>=3', "I dropped my mitten in the snow, and your dog brought it back to me. He bowed!"],
    ['restored.d04', "I built a snowman of you! He's got a stick for a wand. The dog fell over."],
    [null, "Mama says it's only the wind. It doesn't sound like only the wind."],
  ],
});
outside('frostwick', 'inga', 'Inga', [
  ['restored.d04', "It's so quiet! I can hear the snow. I can hear my own knees."],
  [null, "You get used to the cold. You don't get used to that howling. It comes from the tower.", "The inn's just north of here, the big cabin. Go and get warm."],
]);
outside('frostwick', 'bjarn', 'Bjarn', [
  ['restored.d04,!cave_08.boss', "No wind at all now. So what's that snoring, in the cave up to the north-east?"],
  ['restored.d04', "I walked up to look at the tower, and there wasn't a breath of wind. First time I've kept my scarf on up there."],
  [null, "The tower? East road, then north as far as the three standing stones, and west from there. It always whispered a bit, but now it screams. It had the weathercock off my roof last week."],
]);
outside('frostwick', 'odda', 'Little Odda', [
  [null, "Look, I made a snow dog! It's just like yours. Yours is warmer, though."],
]);
outside('frostwick', 'halvar', 'Torsten', [
  ['quest:q_fw_ice=done', "The nets are out, and they're heavy! Pike for supper. Pike for breakfast, too."],
  [null, "There's a good fishing spot north-west of the village. I've had Snow Smelt and Ice Char there, but no pike. Not since the wind got up."],
]);

// ---------------------------------------------------------------- the main story
// (Placeholders: one line each, and the flags the rest of the game counts on.)
scene('frostwick', 'brannoch_wand', [
  ['label', 'stub'],
  ['set', 'seen.brannoch_wand'],
  say('Old Brannoch', "That's Oswin's wand."),
]);

// ---------------------------------------------------------------- quests
quest('frostwick', 'q_fw_apprentice', "Oswin's Letter", 'Old Brannoch', {
  deliver: 'Old Brannoch at the Frostwick inn kept a letter that Oswin never sent. Take it to Halvenne, a sage in Sunwell, the desert town east of Stillwater.',
  done: "Sage Halvenne read Oswin's letter. She gave you a heart fragment.",
}, {
  offer: [
    say('Old Brannoch', "I know that wand! Where did you get it?"),
    say('{hero}', "From Oswin. He gave it to me."),
    ['if', 'ending_seen', 'on'],
    say('', '{dog} goes and sits under the table.'),
    ['label', 'on'],
    say('Old Brannoch', "He sat in that chair a whole winter, writing one letter. It's to Halvenne, his old apprentice. He never sent it."),
    say('Old Brannoch', "I've kept it for him ever since. She's a sage now, in Sunwell, out in the desert. Would you take it to her?"),
    ['give', 'item:oswin_letter', 'q.fw_apprentice.item'],
    ['quest', 'q_fw_apprentice', 'deliver'],
  ],
  remind: [say('Old Brannoch', "Has she read it yet? It's for Halvenne, in Sunwell. I'd go myself, but I'd melt.")],
  turnin: [
    say('Sage Halvenne', "That's his writing. I haven't seen it in eleven years."),
    ['take', 'oswin_letter', 1],
    say('', 'Halvenne reads the letter. Then she reads it again.'),
    say('Sage Halvenne', "He sent me away because I was getting better than him. He admits it, too. And he's spelled my name wrong."),
    ['if', 'ending.release', 'gone'],
    ['if', 'ending.union', 'union'],
    say('Oswin', 'I have not!'),
    ['wait', 1],
    say('Sage Halvenne', 'Master?'),
    say('Oswin', 'Hello, Halvenne.'),
    say('Sage Halvenne', "You're a dog."),
    say('Oswin', "Partly. I'm sorry. I should have posted it."),
    say('Sage Halvenne', 'Yes. You should.'),
    say('Sage Halvenne', "And the other part's a real dog, is it? Look after them both, please. Take this."),
    ['goto', 'pay'],
    ['label', 'union'],
    say('{dog}', 'I have not!'),
    ['wait', 1],
    say('Sage Halvenne', 'Master?'),
    say('{dog}', "Part of me is. That part's very sorry, Halvenne. The rest is just pleased to meet you."),
    say('Sage Halvenne', "I'm pleased to meet you, too. Look after him, please. Take this."),
    ['goto', 'pay'],
    ['label', 'gone'],
    say('{hero}', "He's gone. He was sorry about it, right to the end."),
    say('Sage Halvenne', "Then I'm glad you brought it. Here. I'd like you to have this."),
    ['label', 'pay'],
    ['give', 'fragment', 'q.fw_apprentice.reward', 'Sage Halvenne'],
    ['quest', 'q_fw_apprentice', 'done'],
  ],
});

quest('frostwick', 'q_fw_ice', 'A Frost Pike for Sunniva', 'Sunniva', {
  fish: 'Sunniva in Frostwick wants to know if there are still Frost Pike about, so the village can set its nets. Catch one north-west of the village, then tell her.',
  done: 'The Frost Pike are still there, and Frostwick is setting its nets. Sunniva gave you 100 crowns and a Golden Tonic.',
}, {
  offer: [
    say('Sunniva', "Come in, come in, and shut the door. You're a fisherman, aren't you? Look at those hands."),
    say('Sunniva', "We live on Frost Pike here, and we haven't seen one since that storm started. Nobody will put a net out until they know there's something to catch."),
    say('Sunniva', "My fingers are too stiff for a rod. Could you try? The spot's north-west of the village. I'll pay you 100 crowns."),
    ['quest', 'q_fw_ice', 'fish'],
  ],
  remind: [say('Sunniva', "No Frost Pike yet? I only need one. It needn't even be a big one.")],
  turnin: [
    say('Sunniva', "A Frost Pike? So they're still down there! Eskil, run and tell Torsten and Bjarn to get the nets out!"),
    say('Sunniva', "Here's your 100 crowns. And take this tonic. You must be frozen."),
    ['give', 'crowns:100', 'q.fw_ice.reward'],
    ['give', 'item:tonic_gold', 'q.fw_ice.reward2'],
    ['quest', 'q_fw_ice', 'done'],
  ],
});
