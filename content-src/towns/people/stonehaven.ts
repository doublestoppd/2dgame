// STONEHAVEN - cairnfolk: slow, literal, and they owe money. They shut a man in, and they know it.
// Brakka and Slate have no wit at all. The one who is funny here is Pebble, and he doesn't know it.

import { look, notThatEvening, quest, R, say, scene, skinsFrom } from '../kit';
import { markStones, outdoors, person, stoneLater } from './east';

skinsFrom(18);

const EVENING = 'seen.evening,!veil.stabilised';

// ---------------------------------------------------------------- people
person('stonehaven', 'sh_forge', 'dorrum', {
  name: 'Dorrum', look: look('cairn', '#c4693e', '#302c35'),
  hooks: [
    { when: 'quest:q_sh_stove=soup,item:soup_jar', run: 'quest_sh_stove_soup' },
    { when: 'quest:q_sh_ore=find,item:starmetal', run: R('q_sh_ore', 'turnin') },
    { when: 'restored.d03,!quest:q_sh_stove', run: R('q_sh_stove', 'offer') },
    { when: '!quest:q_sh_ore', run: R('q_sh_ore', 'offer') },
    { when: 'quest:q_sh_stove=deliver', run: R('q_sh_stove', 'remind') },
    { when: 'quest:q_sh_ore=find', run: R('q_sh_ore', 'remind') },
  ],
  once: [
    { id: 'jar', when: 'quest:q_sh_stove=done', says: [
      "I washed Hilde's jar. I ought to put something in it before I send it back. What do people put in those?",
      "@hero I don't know. You could write to her.",
      "I'm not much of a writer. I'll have to find a pencil first.",
    ] },
  ],
  lines: [
    ['ending_seen,quest:q_sh_stove=done', "I go over to Frostwick on Sundays now. She's got me fixing the back door, so I'm usually there till dark."],
    ['ending_seen', "There's a crew going over to the other side, and they all want shovels. I've got nine done, and they need twenty."],
    ['seen.arn_tongs', "That's Arn's hammer up there. I'm keeping it. Somebody might come along who can use it."],
    ['quest:q_sh_ore=done,restored.d03', "They sent me four carts of ore yesterday, and I don't have room for it."],
    [null, "I made the head small, and I wrapped the handle for him. He's got it outside, if you want to see it."],
  ],
});
person('stonehaven', 'sh_shop', 'kessa', {
  name: 'Kessa', look: look('cairn', '#7a5a3d', '#41434a'),
  shop: {
    id: 'sh_shop', ruin: 'd03',
    ask: ["What do you need? I just filled the shelves.", "You're paying cash, right?", "Are you paying, or do I write it down?"],
    ring: [2, "That ring in the case was a surveyor's. He ran out of money and left it here. It makes things carry farther, he said."],
  },
  once: [
    { id: 'gate', when: '!restored.d03', says: [
      "Watch the step. My brother fell over it this morning, and he's already got a hole in his head from that gate.",
      '@hero Was he one of the three?',
      "Him and Arn and Granit. The doctor says he'll be fine, but he has to stay in bed.",
    ] },
  ],
  lines: [
    ['ending_seen', "I crossed off the last name this morning. Everybody's all paid up."],
    ['restored.d03,relics>=6', "My brother's back at work. He still gets headaches, but he didn't want to lie around anymore."],
    ['restored.d03', 'They got paid yesterday, and most of them came right over here and settled up.'],
    [null, "Nobody's getting paid while the mine's shut, so I let them take what they need, and I write it down."],
  ],
});
person('stonehaven', 'sh_hall', 'brakka', {
  name: 'Warden Brakka', look: look('cairn', '#5a5a6a', '#302c35'),
  hooks: [
    // (The first time he comes near her she tells him about the board, whichever way he comes.)
    { when: 'is:wand,!dungeon:d03,!seen.brakka_board', run: 'brakka_board' },
    { when: 'quest:q_sw_letter=deliver,item:letter_brakka', run: R('q_sw_letter', 'turnin') },
    { when: 'quest:q_sh_warden=tell', run: R('q_sh_warden', 'turnin') },
  ],
  once: [
    { id: 'pipe', when: '!dungeon:d03', says: [
      '@hero Did he knock?',
      "Twenty minutes ago. Three times. That means he's fine.",
      '@hero What does he eat in there?',
      "There's lunch pails and a barrel of hardtack. I worked it out. It lasts him to the end of the month.",
    ] },
    { id: 'beam', when: 'relics>=5,restored.d03,seen.slate_rest', says: [
      'Slate showed me that writing on the timber down there. Hessa told her boss the sky was cracking on the other side, and he sent for more carts.',
      "I read it twice. I've got it down as a rule now. If somebody comes up and tells me something's cracking, we stop, and I go look.",
    ] },
  ],
  lines: [
    ['ending_seen', "I took that gate off. There's no gate now. If you're going down, take a tag."],
    ['relics>=7', "The lower level shook again last night. I had everybody out in nine minutes. All thirty-two."],
    ['restored.d03', "We're on half shifts until I've walked the whole lower level. Nobody goes past the second lamp without me."],
    [null, "Somebody's going over to the pipe at the top of the hour. If you want to help, stay off the rails."],
  ],
});
person('stonehaven', 'sh_hall', 'olm', {
  name: 'Olm', look: look('cairn', '#6a6a4a', '#55534a'),
  once: [
    { id: 'rest', when: 'seen.story_seven,!ending_seen', says: [
      '@hero Are you still putting up everything that happened?',
      "I am. I've gotten as far as the tower.",
      '@hero I took their ground. Every time I took a stone home, something fell down over there. Put that in, too.',
      "On this wall? With your name on it?",
      '@hero Yeah.',
      "All right. There isn't enough room left here, so I'll put it over there, by the door.",
    ] },
    { id: 'name', when: 'restored.d03', says: [
      'How do you spell your name? I want to get it right.',
      '@hero {hero}. Just the way it sounds.',
      "Okay. It'll be up there by tonight.",
    ] },
  ],
  lines: [
    ['ending_seen', "That wall's full, so I'm doing the other side. Don't walk over there yet, there's chips all over the floor."],
    ['met.sh_hall_olm.rest', "I got as far as the part with the stones. It's slow work. There's bread in that bag, if you're hungry."],
    ['restored.d03', "Slate told me about that woman, Hessa. She counted every cart, and nobody ever put her up here. Is that one S or two?"],
    [null, "I'm carving what happened at the mine. I can't finish it until I know if they get Slate out."],
  ],
});

outdoors('stonehaven', 'granit', {
  name: 'Granit',
  hooks: [
    { when: '!quest:q_sh_warden,cave_06.boss', run: 'quest_sh_warden_early' },
    { when: 'quest:q_sh_warden=hunt,cave_06.boss', run: 'quest_sh_warden_beaten' },
    { when: 'quest:q_su_well=fetch,!su_well.brace', run: 'quest_su_well_granit' },
    { when: '!quest:q_sh_warden', run: R('q_sh_warden', 'offer') },
  ],
  once: [
    { id: 'work', when: '!restored.d03', says: ["I walked all the way to the mine this morning, and then I remembered I can't dig with this arm."] },
    { id: 'helmet', when: 'item:miner_helmet', says: [
      "Where'd you find that? That's the foreman's. He told Brakka he left it at home.",
      '@hero It was in a chest.',
      "Well, don't let her see you with it. He'll be in trouble.",
    ] },
  ],
  lines: [
    ['ending_seen', "I'm going over with the digging crew. Their wells are all dry, so we're going to dig them deeper."],
    ['quest:q_sh_warden=hunt', "The cave's up at the top of the high path. I'd show you, but I'm supposed to be in bed."],
    ['quest:q_sh_warden=tell', "I told her. She didn't yell. She wants to talk to you about it, though."],
    ['quest:q_sh_warden=done,relics>=6', "I got the sling off! It's still kind of stiff. Brakka says I can push carts, but only the empty ones."],
    ['restored.d03', "They're all down there working, and I'm up here. I can hear the pump from my bed."],
    [null, 'I took the rope down off the path. It took me all morning with one hand.'],
  ],
});
outdoors('stonehaven', 'slate', {
  name: 'Slate',
  hooks: [{ when: notThatEvening('quest:q_su_well=fetch,!su_well.brace'), run: 'quest_su_well_slate' }],
  lines: [
    [EVENING, "Something jumped. Over there. It was a while ago."],
    ['ending_seen', "I went back down. They put more lamps in. It's a lot better now."],
    ['relics>=6', "Brakka asked me if I want to do the lamps up top from now on, instead of digging. I think I'll do it."],
    [null, "Brakka gave me the week off. I'm just sitting out here. It's nice to see the sky."],
  ],
});
outdoors('stonehaven', 'arn', {
  name: 'Arn',
  hooks: [{ when: stoneLater('arn', 'quest:q_sh_ore=done,!seen.arn_tongs,!ending_seen'), run: 'arn_tongs' }],
  lines: [
    ['ending_seen,quest:q_sh_ore=done', "I lead the mule for Tessa now. We're going down to Stillwater again next week. It's not bad."],
    ['ending_seen', "It's not getting any better, no. I sweep up in there and I do the bellows. It's warm, at least."],
    ['seen.arn_tongs', 'Tessa needed somebody who can lead him with one hand. It pays about the same. Keep your dog on that side, okay?'],
    ['quest:q_sh_ore=done', "It's a good hammer, but I keep missing with this hand. I have to stop and pick the piece up every time."],
    [null, "We were hitting that gate with the big hammer, and the roof came down. I can't close this hand anymore. See? That's as far as it goes."],
  ],
});
outdoors('stonehaven', 'pebble', {
  name: 'Pebble',
  once: [
    { id: 'rock', when: 'met.stonehaven_pebble.tall', says: ["You know that big rock that looks like a guy sleeping? Mom says I'm not allowed to climb it."] },
    { id: 'tall', when: '!restored.d03', says: [
      "I'm sixty! That's still little, for us. Stand next to me, I want to see how tall I am.",
      "@hero You're almost up to my elbow.",
      'Really? I was way shorter before!',
    ] },
  ],
  lines: [
    ['ending_seen', "I'm sixty-one now! My birthday was last week. There's still some cake, if you want it."],
    ['restored.d03', 'Slate let me hang up his tag! He had to lift me up so I could reach the hook.'],
    [null, 'Can your dog do any tricks? Can he shake hands?'],
  ],
});
outdoors('stonehaven', 'tessa', {
  name: 'Tessa',
  once: [
    { id: 'night', when: '!restored.d03', says: [
      "Three days up from Stillwater, and they tell me at the gate there's no iron.",
      "I was camped at the pass that night. The whole sky went purple, and the mule just sat down. He hasn't been right since. Look at him.",
    ] },
  ],
  lines: [
    ['ending_seen,quest:q_sh_ore=done', "We're going down to Stillwater again, me and Arn. We've got a big load of nails this time."],
    ['ending_seen', "The mule got up! He just started walking, all by himself. I'm sorry, I have to go, he's way ahead of me."],
    ['seen.arn_tongs', "Arn's really good with that mule. I've been yelling at him for two weeks, and it turns out you don't have to."],
    ['restored.d03', "I've got my iron! It's all loaded, but the mule won't get up. Don't get behind him, he kicks."],
    [null, "You don't want to buy a mule, do you? He's strong, he just won't get up."],
  ],
});

// ---------------------------------------------------------------- the main story
// The yard before the mine (L4: column 110, row 27). The board hangs at (5,2), she sits on a crate at (5,5).
scene('stonehaven', 'brakka_board', [
  ['set', 'seen.brakka_board'],
  // (Pebble plays about here: out of the way first. Between him and her crate Finn gets to the board, and she has him behind her.)
  ['go', 'npc_16', 112, 32, 60],
  ['go', 'dog', 114, 31, 60],
  ['move', 'player', 114, 32, 52],
  ['move', 'player', 115, 31, 52],
  ['face', 'player', 'up'],
  ['wait', 0.5],
  ['face', 'l4_brakka', 'up'],
  say('Warden Brakka', "Don't lean on that."),
  say('{hero}', 'Sorry. What is it?'),
  say('Warden Brakka', "Shift tags. You take yours when you go down, and you hang it back up when you come out."),
  say('Warden Brakka', "Thirty-two people went down, and thirty-one came up. There's one man still in there."),
  ['face', 'dog', 'up'],
  ['wait', 1.2],
  say('Warden Brakka', 'Purple light came up the shaft, and I called everybody out. The gate dropped before the last one got through.'),
  ['face', 'player', 'down'],
  say('Warden Brakka', "He's alive. He knocks on the pipe, and I send somebody over every hour to knock back."),
  ['if', 'tier:2', 'open'],
  say('{hero}', "Can't you get it open?"),
  say('Warden Brakka', "I put three people on it with the big hammer. The roof came down on them."),
  say('{hero}', "I've got a wand. It's not strong enough yet, though."),
  say('Warden Brakka', "Then come back when it is."),
  ['face', 'l4_brakka', 'down'],
  ['end'],
  ['label', 'open'],
  say('{hero}', "I've got a wand. I could try it."),
  say('Warden Brakka', "I put three people on it with the big hammer. The roof came down on them. I'm not sending you."),
  ['wait', 0.6],
  say('{hero}', "What's his name?"),
  say('Warden Brakka', "Slate. If you call him, wait. It takes him a while to answer. And stay off the rails."),
  ['face', 'l4_brakka', 'down'],
]);

// Miners' Rest (d03_f2, room at column 10, row 18). He sits at (3,2) under the timber.
scene('stonehaven', 'slate_rest', [
  ['if', 'met.slate_rest', 'again'],
  ['set', 'met.slate_rest'],
  ['set', 'seen.slate_rest'],
  ['pose', 'mine_slate', 'sit'],
  ['go', 'dog', 15, 21, 60],
  ['move', 'player', 14, 20, 52],
  ['face', 'player', 'left'],
  ['face', 'mine_slate', 'right'],
  say('Slate', 'Did Brakka send you?'),
  say('{hero}', 'No. She told me not to go.'),
  say('Slate', 'Is she mad?'),
  say('{hero}', "I don't know. She's got a blanket out there. I don't think she goes home. The gate's open, so you can go."),
  ['wait', 0.8],
  say('Slate', "She's sleeping out there? It's cold at night."),
  say('Slate', "I'm not going by myself. There's carts rolling around out there in the dark, with nobody pushing them. I'll go when you go."),
  ['move', 'player', 14, 19, 40],
  ['face', 'player', 'up'],
  ['wait', 0.6],
  ['shot', 'beam'],
  ['wait', 3.5],
  ['shot'],
  say('{hero}', 'Did you carve that?'),
  say('Slate', "No, that's old. That's Hessa. She worked down here. She cut a line for every cart they took out."),
  ['pose', 'player', 'raise'],
  ['shot', 'beam', 'finger', 'sky'],
  ['wait', 1.6],
  ['shot'],
  say('Slate', "That's the sky on the other side. There was a gateway down here, and she could see through it. The sky had a crack in it."),
  ['pose', 'player', ''],
  say('Slate', "The crack kept getting bigger, so she told her boss, and all he did was send for more carts. There's more of her writing down here, by my foot."),
  ['move', 'player', 14, 20, 40],
  ['face', 'player', 'left'],
  ['pose', 'player', 'kneel'],
  ['wait', 1],
  say('{hero}', "It says they're closing it tomorrow. Closing what? The gateway?"),
  say('Slate', "Yeah. And nobody'd gone over there to tell those people. She kept telling her boss somebody should."),
  ['wait', 0.4],
  ['pose', 'player', ''],
  ['sfx', 'knock'],
  ['wait', 0.35],
  ['sfx', 'slam'],
  ['face', 'player', 'up'],
  ['face', 'mine_slate', 'up'],
  ['wait', 0.6],
  ['end'],
  ['label', 'again'],
  say('Slate', "I knock so they'll know I'm in here. But that thing back there knocks, too, so I don't know if they can tell."),
]);

// The yard again. He comes in from the mine, and hangs up his tag. Her place changes with seen.slate_tag, so that is set last; the hook has its own flag, at the click.
scene('stonehaven', 'slate_tag', [
  ['if', 'seen.slate_tag', 'over'],
  ['spawn', 'slate_home', 'cairn_smith', 119, 32, 'left'],
  ['go', 'dog', 113, 33, 60],
  ['go', 'player', 114, 33, 52],
  ['face', 'player', 'right'],
  ['move', 'slate_home', 117, 32, 34],
  ['move', 'slate_home', 116, 31, 34],
  ['face', 'slate_home', 'up'],
  ['face', 'player', 'up'],
  ['wait', 0.5],
  ['sfx', 'tag_click'],
  ['set', 'tag.slate'],
  ['face', 'l4_brakka', 'up'],
  ['wait', 1.8],
  say('Slate', 'Hi, Brakka. Sorry it took so long.'),
  ['wait', 2.4],
  say('Warden Brakka', "That's all thirty-two. Go home and lie down, Slate."),
  ['wait', 1.2],
  // He goes home, and she gets up and goes the same way: to where both are from now on.
  ['go', 'slate_home', 109, 31, 48],
  ['wait', 0.7],
  ['pose', 'l4_brakka', 'stand'],
  ['face', 'l4_brakka', 'left'],
  ['wait', 0.4],
  ['move', 'l4_brakka', 114, 31, 44],
  ['go', 'l4_brakka', 109, 31, 44],
  ['face', 'player', 'left'],
  ['arrive'],
  ['remove', 'slate_home'],
  ['set', 'seen.slate_tag'],
  ['label', 'over'],
]);

// Before the forge, one stone after he got the hammer (J4: column 90, row 27; the anvil at (1,5), Arn at (2,5), the door at (3,4)).
scene('stonehaven', 'arn_tongs', [
  ['box', 'top'],
  ['pose', 'j4_arn_anvil', 'hammer'],
  ['prop', 'j4_tongs', 'prop:tongs', 92, 33, 'floor'],
  // (The cart stands before the door: he goes round behind it, so that the way past is free.)
  ['go', 'dog', 94, 33, 60],
  ['move', 'player', 94, 31, 52],
  ['move', 'player', 94, 32, 52],
  ['face', 'player', 'left'],
  ['face', 'j4_arn_anvil', 'right'],
  say('Arn', "I can swing it. He did a good job on it. It's the tongs. I need the other hand for the tongs."),
  ['spawn', 'dorrum', 'sh_forge_dorrum', 93, 30, 'down'],
  ['move', 'dorrum', 93, 31, 34],
  ['face', 'j4_arn_anvil', 'up'],
  ['wait', 0.4],
  ['face', 'dorrum', 'left'],
  say('Dorrum', "Then I'll hold the tongs."),
  say('Arn', 'All day?'),
  say('Dorrum', 'I could do mornings.'),
  say('Arn', "Dorrum. You have that whole stack of orders in there."),
  ['wait', 1.2],
  say('Dorrum', "Okay. Give it here, it's going to rain. I'll put it inside."),
  ['pose', 'j4_arn_anvil', ''],
  ['pose', 'dorrum', 'hammer'],
  ['wait', 0.6],
  ['move', 'dorrum', 93, 30, 30],
  ['remove', 'dorrum'],
  ['wait', 0.5],
  ['remove', 'j4_tongs'],
  // From now on he is over at Tessa's mule (L4). He goes there on his own legs, and is gone from here only when he is out of the picture.
  ['go', 'j4_arn_anvil', 93, 31, 44],
  ['arrive'],
  ['move', 'j4_arn_anvil', 100, 31, 60],
  ['set', 'seen.arn_tongs'],
]);

// ---------------------------------------------------------------- quests
quest('stonehaven', 'q_sh_ore', 'A Hammer for Two Hands', 'Dorrum', {
  find: "Dorrum the smith wants to make a light hammer for Arn, who can't close his right hand anymore. The ore for it fell into the Windy Pit, the cave just northwest of Stonehaven. Bring it to Dorrum's forge.",
  done: 'Dorrum made Arn a hammer out of the ore. He paid you 120 crowns for it.',
}, {
  offer: [
    say('Dorrum', "Careful, that's hot. Is Arn still sitting out there by the road?"),
    say('{hero}', 'The guy with the bandage?'),
    say('Dorrum', "He works in here. He was down at the gate when the roof fell, and now his right hand won't close. He's got a good left, but every hammer I have is too heavy for it."),
    say('{hero}', "Can't you make him a lighter one?"),
    say('Dorrum', "Out of what? I had a lump of starmetal, that would've done it, that stuff weighs nothing. It went into the Windy Pit last fall, with the whole cart."),
    say('{hero}', 'I could go look.'),
    say('Dorrum', "It's up behind the forge here, north and a little west. Take a bag for it, it's got sharp edges."),
    ['quest', 'q_sh_ore', 'find'],
  ],
  remind: [say('Dorrum', "It'll be at the bottom, I think, with what's left of the cart. Watch out for the wind in there.")],
  turnin: [
    say('{hero}', 'Is this it?'),
    say('Dorrum', "Let me see. Yeah. Where'd you have your hands on it? Go wash them, it itches."),
    ['take', 'starmetal', 1],
    say('Dorrum', "I'd have paid the carter 120 to bring it up, so that's what you're getting."),
    ['give', 'crowns:120', 'q.sh_ore.reward'],
    say('{hero}', 'Should I go tell him?'),
    say('Dorrum', "No. Let me get it made first, so there's something to show him."),
    ...markStones('arn'),
    ['quest', 'q_sh_ore', 'done'],
  ],
});

quest('stonehaven', 'q_sh_warden', 'The Cragback', 'Granit', {
  hunt: "Something big lives in the Cragback Den, the cave at the top of the high path northeast of Stonehaven. It chased Granit all the way down. He doesn't want Warden Brakka to go up there.",
  tell: 'The Cragback is dead, and Granit told Warden Brakka about it himself. She wants to talk to you, in Stonehaven.',
  done: 'You beat the Cragback. Warden Brakka paid you 150 crowns.',
}, {
  offer: [
    say('Granit', "Is Brakka around? I'm not supposed to be out here. I'm supposed to be in bed."),
    say('{hero}', "I didn't see her. What happened to your arm?"),
    say('Granit', 'The roof came down at the gate. I got tired of lying there, so I went up the high path to see if it needed clearing. And something came out of the cave and ran at me.'),
    say('{hero}', 'What was it?'),
    say('Granit', "I don't know! It had rocks on it. I put a rope across, so nobody goes up. Don't tell Brakka, okay? She'd go up there by herself."),
    ['quest', 'q_sh_warden', 'hunt'],
  ],
  early: [
    say('Granit', "I'm not supposed to be out here. I'm supposed to be in bed, with this arm. But somebody has to watch the high path. There's a thing up there in the cave, with rocks on it."),
    say('{hero}', "That's dead. I was just up there."),
    say('Granit', "It's dead? Did you kill it?"),
    say('{hero}', 'Yeah.'),
    ['run', 'quest_sh_warden_tell'],
  ],
  beaten: [
    say('{hero}', "It's dead. The thing with the rocks."),
    say('Granit', 'Are you sure? Did you go up close?'),
    say('{hero}', "Yeah. It was pretty close."),
    ['run', 'quest_sh_warden_tell'],
  ],
  tell: [
    say('Granit', "Then I have to go tell her I was up there. She won't like it."),
    say('Granit', "Can you come by, too, in a little while? It's easier if somebody else is standing there."),
    ['quest', 'q_sh_warden', 'tell'],
  ],
  turnin: [
    say('Warden Brakka', "Granit was here. There was something living on the high path, and he's known about it for two weeks."),
    say('{hero}', "He thought you'd go up there."),
    say('Warden Brakka', "I would have. You didn't have to go. I'm writing down that you did. That's 150 crowns."),
    ['give', 'crowns:150', 'q.sh_warden.reward'],
    ['quest', 'q_sh_warden', 'done'],
    say('Warden Brakka', 'If you see him, tell him he can take the rope down.'),
  ],
});

quest('stonehaven', 'q_sh_stove', 'A Stove for Hilde', 'Dorrum', {
  deliver: 'Dorrum, the smith in Stonehaven, made a new plate for the cracked stove at the inn in Frostwick, west of Stonehaven. Take it to Hilde there.',
  soup: "Hilde put the plate in her stove right away. She wants you to take a jar of soup back to Dorrum, at the forge in Stonehaven.",
  done: 'You took Hilde the stove plate, and you took Dorrum his soup. Hilde gave you the Ring of Recovery.',
}, {
  offer: [
    say('Dorrum', "Do you ever get over to Frostwick? The inn there has a crack in the stove, right across, and it smokes."),
    say('Dorrum', "So I made a plate for it. It's for Hilde, she runs the place. I had some metal lying around."),
    ['give', 'item:stove_plate', 'q.sh_stove.item'],
    say('{hero}', 'Do you want me to tell her anything?'),
    say('Dorrum', "No. It goes in with four bolts. She knows that. The bolts are in the bag, there's five, in case she drops one."),
    ['quest', 'q_sh_stove', 'deliver'],
  ],
  remind: [say('Dorrum', "Is the plate in yet? She has to let the stove go cold first, all the way, or it'll warp. You could tell her that.")],
  turnin: [
    say('Hilde', 'Is that a stove plate? Did Dorrum make that?'),
    ['take', 'stove_plate', 1],
    say('{hero}', 'He said he had the metal lying around.'),
    say('Hilde', 'He walked all the way over here in March to measure it, in the snow! Did he say anything?'),
    say('{hero}', 'He said it goes in with four bolts.'),
    say('Hilde', "Four bolts. Okay. Well, take him some soup from me. It's leek. Keep it upright, the lid's loose."),
    ['give', 'item:soup_jar', 'got.soup_jar'],
    say('Hilde', "And this is for you. Somebody left it here when he couldn't pay. If you wear it, you heal up faster."),
    ['give', 'ring:recovery', 'q.sh_stove.reward'],
    ['quest', 'q_sh_stove', 'soup'],
  ],
  soup: [
    say('{hero}', "Hilde sent you this. It's leek."),
    ['take', 'soup_jar', 1],
    ['face', 'dorrum', 'down'],
    say('Dorrum', 'Soup.'),
    ['face', 'dorrum', 'up'],
    ['wait', 1.5],
    say('Dorrum', "It's smoky in here. Does it sit flat? The plate?"),
    say('{hero}', "I think so. She said you walked over there in March to measure it."),
    say('Dorrum', 'I was over there anyway. You can put it down on the bench.'),
    ['face', 'dorrum', 'down'],
    ['quest', 'q_sh_stove', 'done'],
  ],
});
