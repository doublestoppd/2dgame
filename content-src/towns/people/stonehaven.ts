// STONEHAVEN - cairnfolk: calm, serious, brief; mines, ore and records

import { giver, R, look, npc, outside, quest, say, scene, skinsFrom } from '../kit';

skinsFrom(18);

// ---------------------------------------------------------------- people
npc('stonehaven', 'sh_forge', 'dorrum', {
  name: 'Dorrum', look: look('cairn', '#c4693e', '#302c35'),
  hooks: [
    { when: 'quest:q_sh_ore=find,item:starmetal', run: R('q_sh_ore', 'turnin') },
    { when: 'quest:q_sh_stove=deliver', run: R('q_sh_stove', 'remind') },
    { when: 'restored.d03,!quest:q_sh_stove', run: R('q_sh_stove', 'offer') },
    { when: 'quest:q_sh_ore=find', run: R('q_sh_ore', 'remind') },
    ...giver('q_sh_ore'),
  ],
  lines: [
    ['ending_seen', "You look different. Taller? No. You look like you've slept."],
    ['is:finale', "So there's one left, by your own village. I'd come with you, but I'm slow, and I sink. Good luck."],
    ['restored.d03', "Good ore, hot forge, and a list of orders as long as my arm. I'm a happy man."],
    [null, "I'm not touching that starmetal until I've got plain iron to practise on. And there won't be any while the mines are shut."],
  ],
});
npc('stonehaven', 'sh_shop', 'kessa', {
  name: 'Kessa', look: look('cairn', '#7a5a3d', '#41434a'), shop: 'sh_shop',
  lines: [
    ['restored.d03', "The miners are back, and they're all thirsty. Be quick, there's a shift coming off."],
    [null, "The mines are shut, so the miners aren't being paid. I let them take what they need, and I write it down. I can't do that for ever."],
  ],
});
npc('stonehaven', 'sh_hall', 'brakka', {
  name: 'Warden Brakka', look: look('cairn', '#5a5a6a', '#302c35'),
  hooks: [
    { when: 'quest:q_sw_letter=deliver,item:letter_brakka', run: R('q_sw_letter', 'turnin') },
    { when: 'quest:q_sh_warden=hunt,cave_06.boss', run: R('q_sh_warden', 'turnin') },
    { when: 'quest:q_sh_warden=hunt', run: R('q_sh_warden', 'remind') },
    ...giver('q_sh_warden'),
  ],
  lines: [
    ['tiers>=3', "Olm carved your name on the wall of this hall. We only do that for friends."],
    ['restored.d03', "The carts stay where we leave them now, and my people are back at work. Thank you. We won't forget it."],
    [null, "The mines are shut. I've sent everyone home. There's a purple light down there, and nobody could tell me what it was."],
  ],
});
npc('stonehaven', 'sh_hall', 'olm', {
  name: 'Olm', look: look('cairn', '#6a6a4a', '#55534a'),
  lines: [
    // Only after Oswin has read the same thing in the stones (story_tier_2). It is the log at the bottom of the Forgotten Mines.
    ['tiers>=3', "The miners found an old log down there. The people who dug those mines broke another world, and told no one. I'm carving it where everyone can read it."],
    ['restored.d03', "Wait, don't go. How do you spell your name? I'm carving today's stone, and you're on it."],
    [null, "I carve down everything that happens here. Our oldest stone says the mines were already there when we came. It doesn't say who dug them."],
  ],
});
outside('stonehaven', 'granit', 'Granit', [
  ['restored.d03', "Hear that? Hammers! The mines are open again. I'm on the late shift."],
  [null, "You're staring. It's all right, everybody does. We're Cairnfolk.", "We're miners. At least, we were, until the carts started moving by themselves.", "Warden Brakka had to shut the mines. If you want to go near them, ask her first, in the hall."],
]);
outside('stonehaven', 'slate', 'Slate', [
  ['restored.d03', "My cart was right where I left it. I said good morning to it, just in case."],
  [null, "The mines? Out by the east road. I wouldn't. My own cart chased me up the tunnel."],
]);
outside('stonehaven', 'pebble', 'Pebble', [
  [null, "I'm sixty! That's about six, for one of you. I'm going to be taller than the hall."],
]);
outside('stonehaven', 'tessa', 'Tessa', [
  ['restored.d03', "Iron at last! My cart's full. Now I've just got to get it down the mountain to Stillwater without killing the mule."],
  [null, "I came up from Stillwater to buy iron, and there isn't any. Three days uphill, for nothing!"],
]);

// ---------------------------------------------------------------- the main story
// (Placeholders: one line each, and the flags the rest of the game counts on.)
scene('stonehaven', 'brakka_board', [
  ['label', 'stub'],
  ['set', 'seen.brakka_board'],
  say('Warden Brakka', "Don't lean on that."),
]);
scene('stonehaven', 'slate_rest', [
  ['label', 'stub'],
  ['set', 'seen.slate_rest'],
  say('Slate', 'Did Brakka send you?'),
]);
scene('stonehaven', 'slate_tag', [
  ['label', 'stub'],
  ['set', 'seen.slate_tag'],
  ['sfx', 'tag_click'],
  say('Warden Brakka', 'Thirty-two.'),
]);

// ---------------------------------------------------------------- quests
quest('stonehaven', 'q_sh_ore', 'Starmetal Ore', 'Dorrum', {
  find: 'Dorrum, the smith in Stonehaven, lost a lump of starmetal ore in the Windy Pit, the cave north-west of town. Find it and bring it to his forge.',
  done: 'You brought Dorrum his starmetal ore. He paid you 120 crowns.',
}, {
  offer: [
    say('Dorrum', "You look strong enough. Have you got a minute?"),
    say('Dorrum', "My cart tipped over by the Windy Pit, the cave north-west of town. A whole lump of starmetal went in."),
    say('{hero}', "Starmetal?"),
    say('Dorrum', "Best ore there is. I'll never see another piece that size. Bring it back and I'll give you 120 crowns."),
    ['quest', 'q_sh_ore', 'find'],
  ],
  remind: [say('Dorrum', "My starmetal's still in the Windy Pit. It's as big as your head. You can't miss it.")],
  turnin: [
    say('Dorrum', "That's it! And you carried it all the way back? Put it down before you hurt yourself."),
    ['take', 'starmetal', 1],
    say('Dorrum', "120 crowns, like I said. Thank you."),
    ['give', 'crowns:120', 'q.sh_ore.reward'],
    ['quest', 'q_sh_ore', 'done'],
  ],
});

quest('stonehaven', 'q_sh_warden', 'The Cragback', 'Warden Brakka', {
  hunt: 'Warden Brakka of Stonehaven wants a beast gone. Beat the Cragback in the Cragback Den, the cave north-east of town. Then tell her in the hall.',
  done: 'You beat the Cragback. Warden Brakka paid you 150 crowns.',
}, {
  offer: [
    ['if', 'q.sw_letter.reward', 'met'],
    say('Warden Brakka', "I'm Brakka, the Warden here."),
    ['label', 'met'],
    say('Warden Brakka', "That's a wand you're carrying. Can you use it?"),
    say('{hero}', "I'm learning."),
    say('Warden Brakka', "Then learn on this. A beast has moved into a cave north-east of town. We call it the Cragback. It's hurt three of my miners."),
    say('Warden Brakka', "The cave is the Cragback Den. Get rid of it and I'll pay you 150 crowns."),
    ['quest', 'q_sh_warden', 'hunt'],
  ],
  remind: [
    say('Warden Brakka', "The Cragback's still up there, in its den. Don't rush it. My miners did."),
  ],
  turnin: [
    say('Warden Brakka', "My miners took the high path this morning, and they all came back. Here's 150 crowns. You earned it."),
    ['give', 'crowns:150', 'q.sh_warden.reward'],
    ['quest', 'q_sh_warden', 'done'],
  ],
});

quest('stonehaven', 'q_sh_stove', 'A Stove for Hilde', 'Dorrum', {
  deliver: 'Dorrum, the smith in Stonehaven, made a stove plate for Hilde. Take it to her at the inn in Frostwick, the village in the snow west of Stonehaven.',
  done: 'Hilde has a new stove plate. She gave you the Ring of Recovery.',
}, {
  offer: [
    say('Dorrum', "Feel that? The forge is hot again. I've got iron! And the first thing I made was a stove plate."),
    say('Dorrum', "It's for Hilde. She keeps the inn over at Frostwick. She fed my whole crew one winter."),
    say('Dorrum', 'Will you take it to her?'),
    ['give', 'item:stove_plate', 'q.sh_stove.item'],
    ['quest', 'q_sh_stove', 'deliver'],
  ],
  remind: [say('Dorrum', "Has Hilde got her stove plate yet? She's at the inn in Frostwick, up in the snow.")],
  turnin: [
    say('Hilde', "That's Dorrum's work! He remembered my old stove? That dear, grumpy man."),
    ['take', 'stove_plate', 1],
    say('Hilde', "A traveller left this ring by my fire and never came back for it. You have it."),
    ['give', 'ring:recovery', 'q.sh_stove.reward'],
    ['quest', 'q_sh_stove', 'done'],
  ],
});
