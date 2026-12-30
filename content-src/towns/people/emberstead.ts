// EMBERSTEAD - a town of smiths under a mountain that smokes. They're making swords for a war that nobody has declared,
// and when the Fortress is quiet they make hinges. Everybody is loud, because of the hammers. Old Tavin may be funny.

import { look, notThatEvening, quest, R, say, skinsFrom } from '../kit';
import { outdoors, person } from './east';

skinsFrom(36);

const EVENING = 'seen.evening,!veil.stabilised';

// ---------------------------------------------------------------- people
person('emberstead', 'em_forge', 'valka', {
  name: 'Forgemaster Dagny', look: look('human', '#7a3d3d', '#e4572e'),
  hooks: [{ when: notThatEvening('item:guard_coat,!quest:q_em_quench=done'), run: R('q_em_quench', 'turnin') }],
  once: [
    { id: 'swords', when: '!restored.d07', says: [
      "What? Talk louder! Did you want a sword?",
      '@hero Who are they all for?',
      "Everybody! There's something in that fort, up the east road, and it's been banging away since the night the sky went purple. If it comes out, I want everybody in town to have a sword.",
      "Can you move your dog? He's standing in my light.",
    ] },
  ],
  lines: [
    [EVENING, "It's wet down here. How do you people keep anything from rusting?"],
    ['ending_seen', "Hinges. They're putting up houses over there, and not one of them has a door on it yet."],
    ['restored.d07,quest:q_em_quench=done', 'I had the little coat down off the hook again last night. The stitches are tiny. Bruno, watch your fire.'],
    ['restored.d07', "Nobody wants a sword now, and I've got a whole shop full of them. I'm going to melt them down for nails."],
    [null, "It bends. Every one I've made today bends. I don't know if it's the iron or the fire."],
  ],
});
person('emberstead', 'em_forge', 'bruno', {
  name: 'Bruno', look: look('human', '#41434a', '#1f1a24'),
  lines: [
    ['ending_seen', 'She said it was good! This one, right here!'],
    ['quest:q_em_quench=done,!restored.d07', 'I went home in the middle of the day, and my wife thought something was wrong.'],
    ['restored.d07', "I'm making hinges now. They're harder than swords. They have to fit together."],
    [null, "Dagny said my last one wasn't bad! She never says that!"],
  ],
});
person('emberstead', 'em_shop', 'cinda', {
  name: 'Cinda', look: look('human', '#c4693e', '#6b4226', 'cap', '#41434a'),
  shop: {
    id: 'em_shop', ruin: 'd07',
    ask: ['Hi! Do you need anything? I was just closing the window.', "Come in, come in! Touch whatever you like, it's clean!", 'Sorry about the ash. What do you need?'],
    ring: [3, "That iron one's from a guard at the fort. He said it kept him from getting hurt."],
  },
  lines: [
    ['ending_seen', "There's dust on this again. At least it's just regular dust now."],
    ['restored.d07', "I washed the windows, and you can see the whole mountain now! There's goats on it!"],
    [null, 'I did this shelf an hour ago, and look at it. It comes in under the door.'],
  ],
});
person('emberstead', 'em_house1', 'tavin', {
  name: 'Old Tavin', look: look('human', '#8c5a3d', '#d8d8d8', 'straw', '#c4963e'),
  hooks: [
    { when: 'quest:q_em_eel=fish,fish.cinder_eel', run: R('q_em_eel', 'turnin') },
    { when: 'quest:q_em_eel=fish', run: R('q_em_eel', 'remind') },
    { when: '!quest:q_em_eel', run: R('q_em_eel', 'offer') },
  ],
  lines: [
    // (At the pool, with his daughter behind him.)
    ['ending_seen', 'I had one on this long! And Mira threw the whole bucket on me, and it got away!'],
    ['restored.d07', "They don't bite as well now that the smoke's gone. I'm going to try it after dark."],
    [null, "Not so loud, you'll scare the eels! I can't hear you anyway!"],
  ],
});
person('emberstead', 'em_house1', 'mira', {
  name: 'Mira', look: look('human', '#a04a5a', '#3b2a20'),
  once: [
    { id: 'hat', when: '!quest:q_em_eel=done', says: [
      'Did he tell you how he lost his hat?',
      '@hero He said an eel took it.',
      'It caught fire. He was leaning out over the pool with it. I had to put him out with a bucket.',
    ] },
  ],
  lines: [
    ['ending_seen', "I caught one myself this morning. He's telling everybody it was his. Can you watch him for a minute? I need more water."],
    ['quest:q_em_eel=done', 'Dad! Sit back! Farther!'],
    ['quest:q_em_eel=fish', "He sent you out there? Then stay on the stone part. And don't use the short rod, you'd have to get too close."],
    ['restored.d07', "The mountain quit smoking, so now he thinks the pool's safe. It's exactly as hot as it was before."],
    [null, "Please don't encourage him."],
  ],
});
outdoors('emberstead', 'ulla', {
  name: 'Smith Ulla',
  once: [
    { id: 'crane', when: 'restored.d07', says: [
      "Did you see that old crane, down south, over the pit? My mother worked on it when she was a girl. It hasn't moved since.",
    ] },
  ],
  lines: [
    ['ending_seen', "They gave me a bell for the shop door, so I know when somebody's there. It's a big help."],
    ['restored.d07', "What? Oh. No, I can hear you. I keep forgetting it's quiet. How are you? How's the dog?"],
    [null, "Say again? Other ear."],
  ],
});
outdoors('emberstead', 'ashby', {
  name: 'Ashby',
  lines: [
    ['ending_seen', "I'm making pans out of the breastplates. You just hammer them flat. Do you want one?"],
    ['restored.d07', "You don't want a breastplate, do you? I've got thirty of them, and nobody's buying."],
    [null, "That's good plate, that'll stop an ax. It weighs about what you do. Do you want to try it on?"],
  ],
});
outdoors('emberstead', 'garnet', {
  name: 'Garnet',
  once: [
    { id: 'seal', when: 'item:seal_boots', says: [
      "Are those sealskin? Where'd you get those? What size are they?",
      "@hero They're kind of small.",
      "They'd never fit me. Take care of those, they're good boots.",
    ] },
    { id: 'night', when: '!restored.d07', says: [
      "I came in on the west road that night, all the way from Willowbrook, and I sat down right here to take my boots off.",
      'I had one boot off, and everything went purple, and I ran. I never found the other one.',
    ] },
    { id: 'tree', says: ["There's a tree up in the desert that's all glass. Be careful around it, I cut my hand."] },
  ],
  lines: [
    ['ending_seen', "I finally got boots! A trader brought them up from Stillwater. They're a little big."],
    ['restored.d07', "Nobody makes boots here. I'm going to have to send to Stillwater for a pair."],
    [null, "Don't stand still on the black part. It'll burn right through your boots."],
  ],
});
outdoors('emberstead', 'bryn', {
  name: 'Bryn',
  once: [
    { id: 'man', when: '!cave_12.boss', says: [
      "There's a man in the south cave, and he's all made of fire! Ulla says I made it up. I didn't! He looked at me!",
    ] },
    { id: 'see', when: 'cave_12.boss', says: [
      '@hero I saw your fire man. He was in the cave.',
      "See? See? I told them! Go tell Ulla! She's right there! You have to say it loud!",
    ] },
  ],
  lines: [
    ['ending_seen', "I don't want a sword anymore. I want a hammer. A big one."],
    ['restored.d07', "Dagny says I can hold the tongs when I'm nine. I'm eight and a half!"],
    [null, "I made a sword! It's kind of crooked. Do you want to see it?"],
  ],
});

// ---------------------------------------------------------------- quests
quest('emberstead', 'q_em_eel', 'A Cinder Eel for Tavin', 'Old Tavin', {
  fish: "Old Tavin of Emberstead says there are Cinder Eels in the town's hot pool. His daughter Mira says there aren't, and she hid his rods. Catch one. Then tell Old Tavin, and make sure Mira hears it.",
  done: 'You caught a Cinder Eel. Tavin has his rods back, and Mira goes with him and brings a bucket. He paid you 250 crowns.',
}, {
  offer: [
    say('Old Tavin', 'You smell like fish! Do you fish?'),
    say('{hero}', 'Yeah.'),
    say('Old Tavin', "Good! There's eels in that hot pool, right here in town, and Mira says there aren't! She's hidden my rods, so I can't even prove it!"),
    say('Old Tavin', "You catch one, and then you tell her to her face! I'll give you two hundred and fifty crowns!"),
    ['quest', 'q_em_eel', 'fish'],
  ],
  remind: [say('Old Tavin', "Did you get one? They bite better when it's smoky!")],
  turnin: [
    say('Old Tavin', "That's an eel! Mira! Mira, come here! He's got an eel!"),
    say('Mira', "I'm right here, Dad."),
    say('{hero}', "I got it out of the pool. There's more of them in there."),
    say('Old Tavin', 'Say it louder!'),
    say('Mira', "I heard him. Fine. You get the rods back. But I'm coming with you, and I'm bringing a bucket of water."),
    say('Old Tavin', 'What did she say?'),
    say('Mira', "I said I'm coming with you, Dad!"),
    say('Old Tavin', 'Oh! Good!'),
    say('Mira', 'You owe him money, Dad.'),
    say('Old Tavin', "Two hundred and fifty! Here! I had a bet with the whole street! Where's my hat?"),
    ['give', 'crowns:250', 'q.em_eel.reward'],
    ['quest', 'q_em_eel', 'done'],
  ],
});

// It begins with the coat by the guard's bunk in the Shattered Fortress (take_guard_coat, places.json).
quest('emberstead', 'q_em_quench', 'The Small Coat', 'Forgemaster Dagny', {
  coat: "A guard at the Shattered Fortress cut a big square out of the back of his own coat. It's thick gray cloth. Somebody in Emberstead might know it.",
  done: "A guard at the Fortress let a baby through, wrapped in a piece of his coat, and she grew up and started Dagny's forge. Dagny gave you a heart fragment. It was in his pocket.",
}, {
  // Before he has the coat: he puts his hand on the small one, on its hook in the forge.
  hook: [
    ['face', 'valka', 'right'],
    say('Forgemaster Dagny', 'Hands off.'),
  ],
  turnin: [
    ['quest', 'q_em_quench', 'coat'],
    say('Forgemaster Dagny', "What? I can't hear you. Is it about the swords?"),
    ['pose', 'player', 'raise'],
    ['prop', 'coat', 'icon:item_guard_coat', '@player:0:-1', 0, 'over'],
    ['wait', 0.5],
    ['sfx', 'hammer_stop'],
    ['wait', 1.4],
    say('Forgemaster Dagny', "Where'd you get that?"),
    say('{hero}', "The fort. It was by a guard's bunk."),
    ['pose', 'player', ''],
    ['remove', 'coat'],
    ['take', 'guard_coat', 1],
    ['wait', 1.6],
    say('Forgemaster Dagny', "I've got the piece that goes in there. It's on the hook. Somebody left a baby on our step wrapped in it, and she grew up and started this forge."),
    say('{hero}', "So the guard cut it up for her. He must've let her through."),
    ['wait', 1.2],
    ['face', 'valka', 'right'],
    say('Forgemaster Dagny', "Bruno, go home. We're done for today."),
    ['face', 'bruno', 'left'],
    say('Bruno', "It's the middle of the day!"),
    ['face', 'valka', 'down'],
    say('Forgemaster Dagny', 'There was something in the pocket. Here, you take it.'),
    ['give', 'fragment', 'q.em_quench.reward'],
    ['quest', 'q_em_quench', 'done'],
  ],
});
