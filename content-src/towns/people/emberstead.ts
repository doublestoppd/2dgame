// EMBERSTEAD - forge town: hearty, hard-working, direct

import { giver, R, look, npc, outside, quest, say, skinsFrom } from '../kit';

skinsFrom(36);

// ---------------------------------------------------------------- people
npc('emberstead', 'em_forge', 'valka', {
  name: 'Forgemaster Dagny', look: look('human', '#7a3d3d', '#e4572e'),
  hooks: [
    { when: 'quest:q_em_quench=fetch,item:glacier_shard', run: R('q_em_quench', 'turnin') },
    { when: 'quest:q_em_quench=fetch', run: R('q_em_quench', 'remind') },
    ...giver('q_em_quench'),
  ],
  lines: [
    ['ending_seen', "You did it, then. Good. Here, hold this. No, the other end. Welcome back."],
    ['is:finale', "Still one more to do? Then why are you standing in my forge? Go on. And come back after."],
    ['restored.d07', "Feel that? Nothing! Steady as a table. My blades come out straight again. Good work, fisherman."],
    [null, "It's that old fortress, east of here. Every time it shakes the mountain, I bend another blade. Look at this one. It's a hook!"],
  ],
});
npc('emberstead', 'em_forge', 'bruno', {
  name: 'Bruno', look: look('human', '#41434a', '#1f1a24'),
  lines: [
    ['restored.d07', "The boss smiled today. None of us knew what to do."],
    [null, "I hit the metal, and the boss shouts. Then I hit it harder. It's a good job, this."],
  ],
});
npc('emberstead', 'em_shop', 'cinda', {
  name: 'Cinda', look: look('human', '#c4693e', '#6b4226', 'cap', '#41434a'), shop: 'em_shop',
  lines: [
    ['restored.d07', "No ash today! I washed the windows, and there's a whole mountain out there! Come and look what I've got."],
    [null, "Sorry about the ash. Every time the mountain shakes, it all comes down again. I've given up dusting."],
  ],
});
npc('emberstead', 'em_house1', 'tavin', {
  name: 'Old Tavin', look: look('human', '#8c5a3d', '#d8d8d8', 'straw', '#c4963e'),
  hooks: [
    { when: 'quest:q_em_eel=fish,fish.cinder_eel', run: R('q_em_eel', 'turnin') },
    { when: 'quest:q_em_eel=fish', run: R('q_em_eel', 'remind') },
    ...giver('q_em_eel'),
  ],
  lines: [
    ['restored.d07', "The pool's calm at last! I sat there all day and only caught fire once."],
    [null, "I've got my rods back! One's melted already. I'm going out again tomorrow."],
  ],
});
npc('emberstead', 'em_house1', 'mira', {
  name: 'Mira', look: look('human', '#a04a5a', '#3b2a20'),
  lines: [
    ['is:finale', "Father made you a rod to take with you. I said it wasn't that sort of trip. He couldn't hear me."],
    ['restored.d07', "The mountain's calm, and so is Father. He hasn't burned his beard all week."],
    [null, "Don't mind Father. All those years in the forge, and he can't hear a thing. He shouts, so I shout. You get used to it."],
  ],
});
outside('emberstead', 'ulla', 'Smith Ulla', [
  ['restored.d07', "The mountain's gone quiet! I made a whole box of nails today, and every one of them's straight."],
  [null, "We're smiths here, all of us. Did you feel the mountain shake? It's been doing that for days.", "Go and see Forgemaster Dagny, in the forge. She'll be the one shouting."],
]);
outside('emberstead', 'ashby', 'Ashby', [
  ['restored.d07', "I've put my good plates back on the shelf. They look very well up there."],
  [null, "The shaking? It's the Shattered Fortress. East road, as far as it goes. I've had to put my good plates under the bed."],
]);
outside('emberstead', 'bryn', 'Bryn', [
  ['restored.d07,!cave_12.boss', "There's a man made of fire in the south cave! Ulla says I dreamed it. I didn't. He looked at me."],
  [null, "When I grow up I'm going to make a sword as big as me! Bigger!"],
]);

// ---------------------------------------------------------------- quests
quest('emberstead', 'q_em_eel', 'A Cinder Eel for Tavin', 'Old Tavin', {
  fish: "Old Tavin of Emberstead says a Cinder Eel can be caught. Catch one in the town's hot pool, then go to his house and tell his daughter Mira.",
  done: 'You caught a Cinder Eel and told Mira. Old Tavin paid you 250 crowns.',
}, {
  offer: [
    say('Old Tavin', "You're a fisherman! I can smell it on you!"),
    say('Old Tavin', "There's a hot pool right here in town, with Cinder Eels in it. Mira says nobody can catch one. She's locked up my rods! My own daughter!"),
    say('Old Tavin', "You catch one, and tell her so to her face. I'll give you 250 crowns."),
    ['quest', 'q_em_eel', 'fish'],
  ],
  remind: [say('Old Tavin', "Got one? No? Go back to the hot pool, then! They're in there. One of them had my hat.")],
  turnin: [
    say('Old Tavin', "A Cinder Eel! Mira! Mira, come here! Tell her, go on, tell her!"),
    say('Mira', "A Cinder Eel? All right, Father, all right. You can have your rods back."),
    say('Old Tavin', "Did you hear that? 250 crowns, and worth every one!"),
    ['give', 'crowns:250', 'q.em_eel.reward'],
    ['quest', 'q_em_eel', 'done'],
  ],
});

quest('emberstead', 'q_em_quench', 'Ice for the Forge', 'Forgemaster Dagny', {
  fetch: 'Forgemaster Dagny of Emberstead needs ice to cool a blade. Ask Yorick for a glacier shard at his shop in Frostwick, the village in the snow, and bring it to her.',
  done: 'Dagny finished her best blade. She gave you a heart fragment.',
}, {
  offer: [
    say('Forgemaster Dagny', "You. Don't touch anything."),
    say('Forgemaster Dagny', "That's the best blade I've ever made, and I can't finish it. I've got nothing cold enough to cool it in."),
    say('{hero}', 'What about water?'),
    say('Forgemaster Dagny', "Water! No. I need a glacier shard. Yorick has them, at his shop in Frostwick. It's a village in the snow, far to the north-west."),
    say('Forgemaster Dagny', "Well? Go on."),
    ['quest', 'q_em_quench', 'fetch'],
  ],
  remind: [
    say('Forgemaster Dagny', "A glacier shard, from Yorick's shop in Frostwick. In the snow, to the north-west. Why are you still here?"),
    ['if', 'restored.d07', 'still'],
    say('Forgemaster Dagny', "And if you go near that old fortress, east of here, make it stop shaking my mountain!"),
    ['label', 'still'],
  ],
  turnin: [
    say('Forgemaster Dagny', 'Give it here. Stand back. No, further than that.'),
    ['take', 'glacier_shard', 1],
    ['sfx', 'freeze'],
    ['fx', 'flash'],
    say('Forgemaster Dagny', "Look at that. Not one crack."),
    say('Forgemaster Dagny', "I found this in the ashes. It was too pretty to melt. Take it before I change my mind."),
    ['give', 'fragment', 'q.em_quench.reward'],
    ['quest', 'q_em_quench', 'done'],
  ],
  yorick: [
    say('Yorick', "A glacier shard, for Dagny? She only ever writes to me when she's out of ice. Wait by the stove."),
    say('Yorick', "There! That won't melt, not even in Emberstead. No, no, it's free. I've got a whole glacier of it."),
    ['give', 'item:glacier_shard', 'q.em_quench.item'],
  ],
});
