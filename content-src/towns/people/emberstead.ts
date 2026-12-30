// EMBERSTEAD - a town of smiths under a mountain that smokes. They're making swords for a war that nobody has declared,
// and when the Fortress is quiet they make hinges. Everybody is loud, because of the hammers. Old Tavin may be funny.

import { look, quest, R, say, skinsFrom } from '../kit';
import { outdoors, person } from './east';

skinsFrom(36);

const EVENING = 'seen.evening,!veil.stabilised';

// ---------------------------------------------------------------- people
person('emberstead', 'em_forge', 'valka', {
  name: 'Forgemaster Dagny', look: look('human', '#7a3d3d', '#e4572e'),
  hooks: [{ when: 'item:guard_coat,!quest:q_em_quench=done', run: R('q_em_quench', 'turnin') }],
  once: [
    { id: 'swords', when: '!restored.d07', says: [
      "What? Talk louder! Did you want a sword?",
      '@hero Who are they all for?',
      "Everybody! There's something in that fort, up the east road, and it's been banging away since the night the sky went purple. I'm not going to stand here with a broom when it comes out.",
      "Move your dog. No, he's fine, he's just standing in the good light.",
    ] },
  ],
  lines: [
    [EVENING, "It's wet down here. How do you people keep anything from rusting?"],
    ['ending_seen', "Hinges. They're putting up houses over there, and not one of them has a door on it. Hold this. No, the other end, that one's hot."],
    ['restored.d07,quest:q_em_quench=done', "I had it down off the hook again last night. The stitches are tiny. Bruno, what are you looking at? Watch your fire."],
    ['restored.d07', "Nobody wants a sword now, and I've got sixty-one of them. What do people need, nails? Do you need nails?"],
    [null, "It bends. I've made eleven of these since breakfast, and every one of them bends. Don't lean on the rack."],
  ],
});
person('emberstead', 'em_forge', 'bruno', {
  name: 'Bruno', look: look('human', '#41434a', '#1f1a24'),
  lines: [
    ['ending_seen', "She said it was good! This one, right here! I had to go sit down for a minute."],
    ['quest:q_em_quench=done,!restored.d07', "I went home in the middle of the day, and my wife thought I got fired. She'd already told her mother."],
    ['restored.d07', "I made a hinge this morning. It goes both ways. I don't think it's supposed to, but she hasn't seen it yet."],
    [null, "She said it wasn't bad! She said that to me! Can you hand me that hammer? The big one."],
  ],
});
person('emberstead', 'em_shop', 'cinda', {
  name: 'Cinda', look: look('human', '#c4693e', '#6b4226', 'cap', '#41434a'),
  shop: {
    id: 'em_shop', ruin: 'd07',
    ask: ['Hi! Do you need anything? I was just closing the window.', "Come in, come in! Touch whatever you like, it's clean!", 'Blow on it first.'],
    ring: [3, "That iron one's from a guard. He swore it saved his life, and then he traded it for a pair of boots. He really needed boots."],
  },
  lines: [
    ['ending_seen', "There's dust on this again. It's just regular dust, though. It wipes right off, look."],
    ['restored.d07', "I washed the windows, and there's a mountain out there! I mean, I knew that. But you can see the goats on it!"],
    [null, "I did this shelf an hour ago. Look at it! I did it at breakfast, too. It comes in under the door."],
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
    ['ending_seen', "I had one on this long! What? This long! And Mira threw the whole bucket on me, and it got away!"],
    ['restored.d07', "It's gotten too quiet! The eels can hear me now! What?"],
    [null, "Shh! You're scaring them! What? What did you say?"],
  ],
});
person('emberstead', 'em_house1', 'mira', {
  name: 'Mira', look: look('human', '#a04a5a', '#3b2a20'),
  once: [
    { id: 'hat', when: '!quest:q_em_eel=done', says: [
      "Did he tell you about the hat? Did he tell you his hair was on fire?",
      '@hero He said an eel took it.',
      "An eel. Okay. It came off when I put the bucket over him.",
    ] },
  ],
  lines: [
    ['ending_seen', "I caught one myself this morning. He's telling everybody it was his. Can you watch him for a minute? I need more water."],
    ['quest:q_em_eel=done', "That's his second hat today. Dad! Sit back! Farther!"],
    ['quest:q_em_eel=fish', "He sent you out there? Then stay on the stone part. And don't use the short rod, that one melts."],
    ['restored.d07', "The mountain quit smoking, so now he thinks the pool's safe. It's still a thousand degrees, Dad! No, degrees!"],
    [null, "Please don't encourage him."],
  ],
});
outdoors('emberstead', 'ulla', {
  name: 'Smith Ulla',
  once: [
    { id: 'crane', when: 'restored.d07', says: [
      "Did you see that old crane, down south, over the pit? My mother used to climb it. She said you could see the lake from up there.",
      '@hero Could you?',
      "I don't know, she also said she could see her sister in Sunwell.",
    ] },
  ],
  lines: [
    ['ending_seen', "They gave me a bell for the shop door, so I know when somebody's there. I've heard it twice!"],
    ['restored.d07', "What? Oh. No, I can hear you. I keep forgetting it's quiet. How are you? How's the dog?"],
    [null, "Say again? Other ear."],
  ],
});
outdoors('emberstead', 'ashby', {
  name: 'Ashby',
  lines: [
    ['ending_seen', "They make pretty good pans! You just have to hammer the chest flat. Do you want one? That's a small, that's more for eggs."],
    ['restored.d07', "You don't want a breastplate, do you? No. Nobody does. I've got thirty, and my wife wants the bedroom back."],
    [null, "That's good plate, that'll stop an ax. It's heavy, though. You don't have to run anywhere, do you? What are you, a medium?"],
  ],
});
outdoors('emberstead', 'garnet', {
  name: 'Garnet',
  once: [
    { id: 'seal', when: 'item:seal_boots', says: [
      "Are those sealskin? Where'd you get those? What size are they?",
      "@hero They're kind of small.",
      "How small? Can I just try the left one? No. No, never mind, my foot's all black.",
    ] },
    { id: 'night', when: '!restored.d07', says: [
      "I came in on the west road that night, all the way from Willowbrook, and I sat down right here to take my boots off.",
      "I had one boot off, and everything went purple, and I ran. I never found the other one. If you see a boot, it's a left.",
    ] },
    { id: 'tree', says: ["There's a tree up in the desert that's all glass. Don't touch it. I touched it."] },
  ],
  lines: [
    ['ending_seen', "Two boots! Look! They don't match, but they're both mine, I paid for them."],
    ['restored.d07', "Nobody makes boots here. I asked them for a boot, and they said, out of what? They could at least try."],
    [null, "Don't stand still on the black part. That's how I lost the bottom of this one."],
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
    ['ending_seen', "I don't want a sword anymore. I want a hammer. A big one. Do you know anybody who has one?"],
    ['restored.d07', "Dagny says I can hold the tongs when I'm nine. I'm eight and a half! I'm basically nine!"],
    [null, "I made a sword! It came out as a spoon. You can still stab with it, though, watch!"],
  ],
});

// ---------------------------------------------------------------- quests
quest('emberstead', 'q_em_eel', 'A Cinder Eel for Tavin', 'Old Tavin', {
  fish: "Old Tavin of Emberstead says there are Cinder Eels in the town's hot pool. His daughter Mira says there aren't, and she hid his rods. Catch one. Then tell Old Tavin, and make sure Mira hears it.",
  done: 'You caught a Cinder Eel. Tavin has his rods back, and Mira goes with him and brings a bucket. He paid you 250 crowns.',
}, {
  offer: [
    say('Old Tavin', "You smell like fish! Good! Sit down!"),
    say('{hero}', "I'm a fisherman."),
    say('Old Tavin', 'A what?'),
    say('{hero}', 'A fisherman!'),
    say('Old Tavin', "That's what I said! There's eels in that hot pool, right here in town, and Mira says there aren't! She hid my rods in the flour! I found them, and she hid them again!"),
    say('Old Tavin', "You catch one, and then you tell her to her face! I'll give you two hundred and fifty crowns!"),
    ['quest', 'q_em_eel', 'fish'],
  ],
  remind: [say('Old Tavin', "Did you get one? What? Then what are you doing in here? They bite better when it's smoky!")],
  turnin: [
    say('Old Tavin', "That's an eel! Mira! Mira, come here! He's got an eel!"),
    say('Mira', "I'm right here, Dad."),
    say('{hero}', "I got it out of the pool. There's more of them in there."),
    say('Old Tavin', 'Say it louder!'),
    say('Mira', "I heard him. Fine. You get the rods. I get the bucket, and I'm sitting right behind you."),
    say('Old Tavin', 'What did she say?'),
    say('Mira', 'I said I love you.'),
    say('Old Tavin', 'The glove? What glove?'),
    say('Mira', "Dad. Pay the man, and get your coat."),
    say('Old Tavin', "Two hundred and fifty! I had a bet with the whole street! Where's my hat? Mira, where'd you put my other hat?"),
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
    ['wait', 0.5],
    ['sfx', 'hammer_stop'],
    ['wait', 1.4],
    say('Forgemaster Dagny', "Where'd you get that?"),
    say('{hero}', "The fort. It was by a guard's bunk."),
    ['pose', 'player', ''],
    ['take', 'guard_coat', 1],
    ['wait', 1.6],
    say('Forgemaster Dagny', "Somebody left a baby on the step in the other piece. That's who started this forge."),
    say('{hero}', 'He let her through.'),
    ['wait', 1.2],
    ['face', 'valka', 'right'],
    say('Forgemaster Dagny', "Bruno! Fire's out. Go home."),
    ['face', 'bruno', 'left'],
    say('Bruno', "It's the middle of the day!"),
    ['face', 'valka', 'down'],
    say('Forgemaster Dagny', 'There was something in the pocket. Here. Take it.'),
    ['give', 'fragment', 'q.em_quench.reward'],
    ['quest', 'q_em_quench', 'done'],
  ],
});
