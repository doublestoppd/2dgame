// SUNWELL - a market town in the desert. The machine under the Buried Citadel pumps its water, and the hero has to stop it:
// before, a noise under the sand and water that comes up warm; after, a dry well.
// Halvenne talks too long. Zafira is greedy and would tell you so. Nadim worries. Nobody here is trying to be funny.

import { look, quest, R, say, scene, skinsFrom } from '../kit';
import { outdoors, person } from './east';

skinsFrom(27);

/** She is at her camp (P7), and not at home: from when the Citadel is open until it is done. */
const CAMP = 'tier:3,!dungeon:d05';

// ---------------------------------------------------------------- people
person('sunwell', 'su_market', 'zafira', {
  name: 'Zafira', look: look('human', '#c4693e', '#1f1a24', 'hood', '#e6d5a1'),
  hooks: [
    { when: 'quest:q_su_scarab=silk', run: R('q_su_scarab', 'turnin') },
    { when: 'quest:q_su_scarab=hunt,cave_09.boss', run: 'quest_su_scarab_where' },
  ],
  offers: [
    { when: '!quest:q_su_scarab', run: R('q_su_scarab', 'offer') },
    { when: 'quest:q_su_scarab=hunt', run: R('q_su_scarab', 'remind') },
  ],
  shop: {
    id: 'su_market', ruin: 'd05',
    ask: ['You came to me first, right? Good. What do you need?', "It's all full price today.", 'You break it, you pay for it.'],
    ring: [3, "A gambler sold me that ring with the green stone. He said you find more money with it on. That's why it's four hundred."],
  },
  lines: [
    ['ending_seen', "Ilse's stall is right across from mine, and she's cheaper. Everything she knows about silk, she got from me."],
    ['restored.d05,!quest:q_su_well=done', "The well's dry, so I'm selling water. It's from the pool. Somebody has to carry it up here."],
    ['relics>=6', 'Nobody wants to drive for me. Do you know anybody who can handle a cart? I pay all right.'],
    [null, "Ilse's right across the street from me! With a price board! Go see what she's asking for the blue, and then come back and tell me."],
  ],
});
person('sunwell', 'su_market', 'idris', {
  name: 'Idris', look: look('human', '#e6d5a1', '#3b2a20'),
  lines: [
    ['ending_seen,quest:q_su_well=done', "Look at that, it's full right up to the top! I didn't spill any!"],
    ['ending_seen', "I still carry it from the pool, every day. My back's killing me."],
    ['quest:q_su_well=done', "It's cold again! And it's only from here to there now, so I get it home in one trip. Have some."],
    ['restored.d05', 'The well quit, so now I go down to the pool with this, and back, and down to the pool. It takes all morning.'],
    [null, "That was full when I left the well. It comes up warm, too, so nobody even wants it. Watch out, the floor's wet."],
  ],
});
person('sunwell', 'su_sage', 'halvenne', {
  name: 'Sage Halvenne', look: look('human', '#3d4a8c', '#6b4226', 'hood', '#3d4a8c'),
  hooks: [
    { when: 'quest:q_fw_apprentice=deliver,item:oswin_letter', run: 'halvenne_letter' },
    { when: `${CAMP},seen.halvenne_letter,!seen.halvenne_camp`, run: 'halvenne_camp' },
  ],
  once: [
    { id: 'gone', when: 'ending.release', says: [
      "Brannoch wrote to me. About Oswin.",
      "@hero I'm sorry.",
      'I was mad at him for eleven years, and then I had him back for a few weeks, and I was still mad. I had a whole list of things to ask him.',
      "@hero He talked about you a lot.",
      "Did he? Okay. Sit down for a minute. I'll put some water on.",
    ] },
    { id: 'heard', when: 'ending.union', says: [
      "So they opened the first one, and that was in the year forty, and then there's nothing until,",
      say('{dog}', "Forty-one!"),
      "Forty-one. Are you sure? No, you're sure. Give me that, I have it wrong on four pages.",
      say('{dog}', "Are you going to eat that cracker?"),
      "Take it. Take the plate.",
    ] },
    { id: 'wand', when: '!quest:q_fw_apprentice,!ending_seen', says: [
      "Where'd you get that wand? Let me see the handle.",
      '@hero A friend gave it to me.',
      ['go', 'dog', '@halvenne:2:3', 0, 60],
      "I used to know somebody with one like that, he wouldn't even let me clean it. Please don't step on the string. That's my map, that's the front hall.",
      "It's an old city, it's under the sand out there. Nobody gets past the front hall, so I just keep measuring the front hall. Is that your dog?",
    ] },
    { id: 'well', when: 'seen.halvenne_camp,!restored.d05', says: [
      "Oh, and that machine pumps the water for the whole town. So if you stop it, and I guess you have to stop it, somebody should tell Nadim. He takes care of the well.",
    ] },
    { id: 'opened', when: 'seen.story_tier_4,!ending_seen', says: [
      '@hero It was Oswin. He opened all of those gateways.',
      "He opened them. Of course he did. I asked him to his face, and he looked at the floor, and I said sorry! To him!",
      "Is he all right? I'm still mad at him. Is he eating? Here, there's figs, take the bag.",
    ] },
    { id: 'eight', when: 'seen.story_tier_2,seen.halvenne_letter,!ending_seen', says: [
      "@hero We saw them take the stones. The people who built the gateways. They took them from the other side, and then everything over there dried up.",
      'Wait, slow down. Start again, and just tell me what you saw.',
      '@hero There were hands. They took eight stones out of a big light. And there was a field, and it died.',
      "Eight! So that's what's on that list! It just says eight, and nothing else, and I thought it meant doors. Where's my pencil?",
    ] },
    { id: 'hall', when: 'restored.d05,!ending_seen', says: [
      "You got past the front hall! What's back there? Here, draw it for me.",
      '@hero There was a big machine. I stopped it.',
      "A machine? Hold on, start at the door. You come in the door, and what's on your left?",
      '@hero Sand.',
      'Okay, sand. And on the right?',
    ] },
  ],
  lines: [
    ['ending.union', "He reads over my shoulder now. He's usually right, and then he eats something off my desk."],
    ['ending_seen', "That's off the handle of the wand, I did it with charcoal while you were asleep. He'd have said it's upside down. It is upside down, I'm leaving it."],
    [CAMP, "Careful, that one smudges. The sun's going to be off it in about ten minutes, so if you have a question, ask it later."],
    ['relics>=7', "I've been up since three. Is there any tea left in that pot? It's cold? That's all right, I'll take it cold."],
    ['restored.d05', "I moved the string, because there's a whole new room back here now, from what you told me. You can step over it, just pick your feet up."],
    ['seen.halvenne_letter', "I read his letter again last night. Eleven years, and he could've just told me."],
    [null, "Go around, please. The string's where the walls are."],
  ],
});
person('sunwell', 'su_house1', 'nadim', {
  name: 'Nadim', look: look('human', '#5a7a4a', '#1f1a24'),
  hooks: [
    { when: 'quest:q_su_well=fetch,item:reeds,su_well.brace', run: R('q_su_well', 'turnin') },
    { when: 'quest:q_su_well=fetch', run: R('q_su_well', 'remind') },
    { when: 'restored.d05,!quest:q_su_well', run: R('q_su_well', 'offer') },
  ],
  once: [
    { id: 'pump', when: 'met.su_sage_halvenne.well,!restored.d05', says: [
      "@hero That thing I'm going to stop. It's your pump.",
      'What happens if you leave it?',
      '@hero It just keeps getting hotter down there.',
      "The goats hate the noise. Okay. Turn it off. When are you going? I should fill some buckets first.",
    ] },
  ],
  lines: [
    ['ending_seen', "One of the goats ate that tall man's flag, right off the pole. I went over there and told him I was sorry."],
    ['quest:q_su_well=done', "The goats are all out there drinking. One of them fell in yesterday, but she's fine."],
    [null, "The goats won't drink the well water. It comes up warm, and it tastes like metal. They'd rather have a puddle."],
  ],
});
person('sunwell', 'su_house1', 'sefa', {
  name: 'Auntie Sefa', look: look('human', '#a04a5a', '#d8d8d8', 'hood', '#c4693e'),
  lines: [
    ['ending_seen', "Take your boots off! There's four of those big guards in my kitchen, and they all took theirs off."],
    ['relics>=7', "Let him have the rug. Look at him, he's asleep on his feet. Not you. You sit up and eat something."],
    ['restored.d05,!quest:q_su_well=done', "It's from the pool, so I boiled it twice. It's fine. Drink it."],
    ['restored.d05', "It's so quiet! I can hear the birds again. Have you had lunch?"],
    [null, "Sit down, sit down, you just got here. I'll make some tea."],
  ],
});
outdoors('sunwell', 'azim', {
  name: 'Azim',
  once: [
    { id: 'fig', when: '!restored.d05', says: [
      'Figs! Figs! Do you want some figs?',
      "@hero I don't have any money on me.",
      "Then just have one. They won't keep in this heat anyway.",
    ] },
  ],
  lines: [
    ['ending_seen', "They've never seen a fig over there. One guy asked me if it was alive!"],
    ['restored.d05', "I had to yell over that pump all day, and now it's quiet, and I'm still yelling! Sorry!"],
    [null, "I don't have a shop, I just have the table. I've got figs today. The dates are all gone."],
  ],
});
outdoors('sunwell', 'nerith', {
  name: 'Nerith',
  once: [
    { id: 'comb', when: 'restored.d05', says: [
      "I got in! I was the first one in there in two hundred years!",
      '@hero I was in there on...',
      "And I found this comb. It's still got all its teeth. Somebody lived down there!",
    ] },
  ],
  lines: [
    ['ending_seen', "I found another comb down there. And a spoon, and a little shoe. I'm putting them all on a shelf at home."],
    ['restored.d05', "I clean that comb every night, and there's still sand coming out of it. I don't mind."],
    [null, "Please don't step there. There's an old wall under the sand, and I'm trying to find the end of it."],
  ],
});
outdoors('sunwell', 'dalia', {
  name: 'Dalia',
  once: [
    { id: 'night', when: '!restored.d05', says: [
      "I was asleep, and then I was on the floor, and everything was purple. And then that noise started. Kesh slept right through it.",
    ] },
  ],
  lines: [
    ['ending_seen', "Somebody from over there asked me where all the sand comes from. I didn't know what to tell him."],
    ['quest:q_su_well=done', 'The goats got up on my roof again this morning. I have to talk to Nadim.'],
    ['restored.d05', "I slept so well last night. No thumping. Now if they'd just get us some water."],
    [null, "That noise goes all day, and it goes all night. Thump, thump, thump. You can feel it in the bed. And the water's warm!"],
  ],
});
outdoors('sunwell', 'kesh', {
  name: 'Kesh',
  once: [
    { id: 'asleep', when: 'quest:q_su_scarab,!ending_seen', says: [
      'I was supposed to drive that cart, the one with the silk. I overslept, so Ilse took it. I feel awful about it.',
    ] },
  ],
  lines: [
    ['ending_seen', "I'm driving again! We leave at eight. I've been up since four."],
    ['quest:q_su_scarab=done', "I sweep up at Ilse's stall now, in the mornings. I haven't been late yet."],
    [null, "There's a bridge on the road to Emberstead, but you can't see it. I got my foot wet, and I came home."],
  ],
});
outdoors('sunwell', 'ilse', {
  name: 'Ilse',
  hooks: [
    { when: '!quest:q_su_scarab,!ending_seen,cave_09.boss', run: 'quest_su_scarab_silk' },
    { when: 'quest:q_su_scarab=hunt,!ending_seen,cave_09.boss', run: 'quest_su_scarab_silk' },
    { when: '!quest:q_su_scarab,!ending_seen', run: 'quest_su_scarab_ilse' },
  ],
  once: [
    { id: 'nine', when: 'quest:q_su_scarab=hunt,!ending_seen', says: [
      "Hi! Are you buying? I've got silk, and the blue's nice. You're the first one by in nine days.",
      "@hero Are you Ilse? Zafira's looking for you.",
      "She's looking for the silk. I've got four bolts here, and the other eleven are down there with that beetle. If I go home without them, I have to pay for them.",
    ] },
    { id: 'pot', when: 'quest:q_su_scarab=done,relics>=6', says: ["My sister Nan came down to see me! She's still mad about her pot. I'm going to give it back, I just have to find it."] },
  ],
  lines: [
    ['ending_seen,quest:q_su_scarab=done', "I sold a whole bolt to a lady from over there, and she paid me with a stone that floats. I've got it tied to the table."],
    ['ending_seen', "I walked home. It took two days. I left the silk where it was, and now I've got my own stall."],
    ['quest:q_su_scarab=done', "Do you want silk? It's cheaper here than in there."],
    ['quest:q_su_scarab=silk', "Go ahead, I'm right behind you. I just have to tie these up."],
    [null, "That beetle goes down for a while, and then he comes back up. I'd stay on that side."],
  ],
});

// ---------------------------------------------------------------- the main story
// At her house, or at the camp on P7 (column 150, row 54; her table at (3,5)), whichever comes first.
scene('sunwell', 'halvenne_letter', [
  ['set', 'seen.halvenne_letter'],
  say('Sage Halvenne', "String! Watch the string, don't step on it, I spent two days on that."),
  ['if', CAMP, 'camp'],
  ['go', 'dog', '@player:0:1', 0, 70],
  ['face', 'dog', 'up'],
  ['goto', 'both'],
  ['label', 'camp'],
  // (Round the table, not over it.)
  ['go', 'dog', 154, 57, 80],
  ['move', 'player', 153, 56, 60],
  ['move', 'player', 154, 57, 60],
  ['go', 'player', 154, 59, 60],
  ['go', 'dog', 155, 59, 70],
  ['arrive'],
  ['face', 'player', 'left'],
  ['face', 'p7_halvenne', 'right'],
  ['label', 'both'],
  say('{hero}', "Are you Halvenne? I've got a letter for you."),
  say('Sage Halvenne', "Put it on the table. Wait, that's his writing. Where did you get this? No, let me read it first."),
  ['face', 'halvenne', 'down'],
  ['face', 'p7_halvenne', 'down'],
  ['pose', 'halvenne', 'letter'],
  ['pose', 'p7_halvenne', 'letter'],
  ['wait', 1.6],
  ['face', 'halvenne', 'up'],
  ['face', 'p7_halvenne', 'up'],
  ['wait', 0.8],
  ['face', 'halvenne', 'down'],
  ['face', 'p7_halvenne', 'down'],
  ['wait', 1.2],
  say('Sage Halvenne', "He sent me away for getting better than him? I thought I'd done something! And he told everybody I quit!"),
  say('Sage Halvenne', "My own mother thinks I quit! It's been eleven years!"),
  say('Oswin', 'I never said you quit. I said you left.'),
  say('Sage Halvenne', 'You did too! You stood right there in the hall and you told my...'),
  ['wait', 1],
  // (It is the dog who has been talking. At the camp he comes round to her; in her house he is below them, by the table.)
  ['if', CAMP, 'round'],
  ['face', 'dog', 'up'],
  ['goto', 'here'],
  ['label', 'round'],
  ['go', 'dog', 153, 60, 60],
  ['arrive'],
  ['face', 'dog', 'up'],
  ['label', 'here'],
  ['face', 'p7_halvenne', 'down'],
  ['wait', 0.8],
  ['pose', 'halvenne', 'sit'],
  ['pose', 'p7_halvenne', 'sit'],
  ['wait', 0.8],
  say('Sage Halvenne', 'Oswin? Is that you? In the dog?'),
  say('{hero}', "He got killed. He's been in there since."),
  say('Oswin', "I was going to bring it. I had it nearly done, and then it snowed, and then I lost it, and I didn't look very hard."),
  say('Sage Halvenne', "Okay. But it says I was right about the doors, so you left them alone, right? Tell me you left them alone."),
  ['pose', 'dog', 'away'],
  ['wait', 1.6],
  ['face', 'player', 'down'],
  ['wait', 1.2],
  ['pose', 'dog', ''],
  ['pose', 'halvenne', ''],
  ['pose', 'p7_halvenne', ''],
  say('Sage Halvenne', "No, sorry, of course you did. Sit down, both of you. I've got something for you, hold on, here."),
  ['give', 'fragment', 'q.fw_apprentice.reward', 'Sage Halvenne'],
  ['quest', 'q_fw_apprentice', 'done'],
]);
scene('sunwell', 'halvenne_camp', [
  ['set', 'seen.halvenne_camp'],
  ['go', 'dog', 154, 57, 80],
  ['move', 'player', 153, 56, 60],
  ['move', 'player', 154, 57, 60],
  ['go', 'player', 154, 59, 60],
  ['go', 'dog', 155, 60, 70],
  ['arrive'],
  ['face', 'player', 'left'],
  ['face', 'p7_halvenne', 'right'],
  say('Sage Halvenne', "There's a big tablet in there, there's one in every ruin. And I've been trying to get a look at one for years, only nobody gets past the front hall."),
  say('{hero}', "I've seen a few. They light up if you touch them."),
  say('Sage Halvenne', 'You touched it? Which hand? Hold on, pencil, pencil. What did it feel like?'),
  say('{hero}', 'It was kind of warm.'),
  ['face', 'p7_halvenne', 'down'],
  ['wait', 1],
  say('Sage Halvenne', "Warm, okay. Now look at this. That's their list of everything that was in there the day they shut it."),
  say('Sage Halvenne', "And there's no tablet on it! So somebody went back in later and carved one, and I can't figure out who'd do that."),
  ['face', 'p7_halvenne', 'right'],
  ['pose', 'player', 'raise'],
  ['wait', 2],
  ['pose', 'player', ''],
]);

// ---------------------------------------------------------------- quests
quest('sunwell', 'q_su_scarab', 'The Third Cart', 'Zafira', {
  hunt: "A giant beetle keeps smashing Zafira's carts. It lives in the Glass Warren, the cave southeast of Sunwell. Kill it, and bring back her fifteen bolts of silk. Ilse was driving the last cart.",
  silk: "The beetle is dead. You and Ilse are carrying all fifteen bolts of silk back to Zafira, at the market in Sunwell.",
  done: "You beat the beetle, and Zafira got her silk back. She paid you 200 crowns. Ilse doesn't work for her anymore.",
}, {
  offer: [
    say('Zafira', "That's three carts I've lost! There's a cave southeast of here with a giant beetle in it, and it comes up right under them and smashes them."),
    say('{hero}', 'Who was driving?'),
    ['if', 'ending_seen', 'late'],
    say('Zafira', "Ilse. She hasn't come back, and she's got fifteen bolts of my silk with her!"),
    say('{hero}', 'Is she okay?'),
    say('Zafira', "How would I know? That silk's from the coast. Listen, if you kill that beetle, I'll pay you two hundred. If it just runs off, it comes back, so that doesn't count."),
    ['quest', 'q_su_scarab', 'hunt'],
    ['end'],
    // (By then she has walked home, and has a stall of her own.)
    ['label', 'late'],
    say('Zafira', "Ilse. She walked home and left fifteen bolts of my silk lying out there! If you kill that beetle and bring it back, I'll pay you two hundred."),
    ['quest', 'q_su_scarab', 'hunt'],
  ],
  ilse: [
    ['set', 'met.sunwell_ilse.nine'],
    say('Ilse', "You're the first one by in nine days. Do you want any silk? It's got some sand in it."),
    say('{hero}', 'Are you okay? What happened to your cart?'),
    say('Ilse', "A beetle came up under it. I'm fine, I got out by myself. But I only have four bolts here, and the other eleven are down in that hole with him."),
    say('{hero}', "Why don't you just go home?"),
    say('Ilse', "Because then I pay for them. Zafira takes it out of my wages. It wasn't even my day to drive."),
    ['quest', 'q_su_scarab', 'hunt'],
  ],
  remind: [say('Zafira', "Is it dead yet? Bring the silk with you when you come. And don't let it drag on the ground.")],
  where: [
    ['if', 'ending_seen', 'late'],
    say('{hero}', "It's dead. The beetle."),
    say('Zafira', "Good. So where's my silk? And where's Ilse? Go back and look for her, she can carry some of it."),
    ['end'],
    // After the ending he carries it by himself.
    ['label', 'late'],
    ['run', 'quest_su_scarab_turnin'],
  ],
  silk: [
    say('{hero}', "It's dead. There's a whole pile of silk down there."),
    say('Ilse', 'Is it all eleven bolts? Is any of it torn?'),
    say('{hero}', "One of them's kind of torn."),
    say('Ilse', "She's going to see that. Okay. You take those, and I'll get these, and don't put them down anywhere, she'll say it's dirty."),
    // (She takes her four and goes ahead: not out like a light under his eyes.)
    ['fade', 'out'],
    ['wait', 0.3],
    ['quest', 'q_su_scarab', 'silk'],
    ['fade', 'in'],
  ],
  turnin: [
    ['if', 'ending_seen,quest:q_su_scarab=hunt', 'late'],
    ['spawn', 'ilse_in', 'ilse', 5, 7, 'up'],
    ['move', 'ilse_in', 6, 5, 48],
    ['face', 'ilse_in', 'up'],
    say('Ilse', "Here. It's all there."),
    say('Zafira', "Let me count. Twelve, thirteen, fourteen, fifteen. Wait. I'm going to do it again."),
    ['wait', 1.6],
    say('Zafira', "Fifteen. This one's torn, though. I'm taking that one out of your pay."),
    say('Ilse', "I was under a cart!"),
    say('Zafira', "And I'm out a cart!"),
    ['wait', 0.8],
    say('Ilse', 'I quit.'),
    ['go', 'ilse_in', 5, 7, 60],
    say('Zafira', "You can't quit! You owe me for that silk! Shut the door!"),
    ['arrive'],
    ['remove', 'ilse_in'],
    ['goto', 'pay'],
    ['label', 'late'],
    say('{hero}', "The beetle's dead. Here's your silk."),
    say('Zafira', "Let me count. Twelve, thirteen, fourteen, fifteen. This one's torn. Well, it can't be helped."),
    ['wait', 0.8],
    ['label', 'pay'],
    say('Zafira', "Two hundred, I know. Hold on. Ten. Twenty. Thirty. Don't talk to me while I'm counting."),
    ['give', 'crowns:200', 'q.su_scarab.reward'],
    ['quest', 'q_su_scarab', 'done'],
  ],
});

quest('sunwell', 'q_su_well', 'Clean Water for the Well', 'Nadim', {
  fetch: "The pump stopped, and the well in Sunwell is dry. Nadim is digging it deeper, but the sand keeps running in. Ask a miner in Stonehaven how to dig in sand, and get reeds to line the hole from Sedge, at the shop in Reedbank.",
  done: 'The well in Sunwell has water again, and nobody has to pump it. Nadim gave you a heart fragment.',
}, {
  offer: [
    say('Nadim', "It's dry. It made one more noise, and then it quit, and now there's nothing in it."),
    say('{hero}', 'That was me. I had to stop the pump.'),
    ['if', 'met.su_house1_nadim.pump', 'told'],
    say('Nadim', "That was you? You could've told me first, I would've filled some buckets."),
    ['goto', 'dig'],
    ['label', 'told'],
    say('Nadim', "Right, you said. I filled every bucket I have, but that won't last the week."),
    ['label', 'dig'],
    say('Nadim', "I think there's still water down there, it's just farther down. So I've been digging. I get about this deep, and then the sand runs back in."),
    say('{hero}', 'There are miners up in Stonehaven. They dig all day.'),
    say('Nadim', "Could you ask one of them? And my grandmother's well had reeds around the inside, to keep the sand out. Sedge sells reeds, at the shop in Reedbank. I know it's a long way."),
    ['quest', 'q_su_well', 'fetch'],
  ],
  remind: [
    ['if', 'su_well.brace', 'braced'],
    ['if', 'item:reeds', 'reeds'],
    say('Nadim', "It fell in again last night. Did you talk to anybody? I need one of those miners from Stonehaven, and I need reeds."),
    ['end'],
    ['label', 'braced'],
    say('{hero}', "You put the boards in first. In a ring. And then you dig out the middle."),
    say('Nadim', "First? Before there's a hole? Huh. I could use the sides off an old cart. Now I just need the reeds. Sedge has them, in Reedbank."),
    ['end'],
    ['label', 'reeds'],
    say('Nadim', "Those are nice and long! But I still don't know how to keep the hole open. Did you ask in Stonehaven?"),
  ],
  turnin: [
    say('{hero}', "I've got the reeds. And you have to put the boards in first, in a ring, and then dig out the middle."),
    say('Nadim', 'The boards first? Okay, I can take the sides off an old cart. Come on, help me carry them.'),
    ['take', 'reeds', 1],
    ['fade', 'out'],
    ['wait', 0.8],
    ['fade', 'in'],
    say('Nadim', 'Try it! Go ahead, try it!'),
    say('{hero}', "It's cold!"),
    say('Nadim', "It's cold! And here, I found this under the old pump. It's a heart fragment, I think. You take it."),
    ['give', 'fragment', 'q.su_well.reward'],
    ['quest', 'q_su_well', 'done'],
  ],
  sedge: [
    say('{hero}', 'Do you have any reeds? Long ones. They need them for a well, in Sunwell.'),
    say('Sedge', 'Reeds? Sure. Take the good ones, over there on the left. Is that enough?'),
    say('{hero}', 'What do I owe you?'),
    say('Sedge', "Nothing. They grow right out back. Hold on, I'll tie them up for you."),
    ['give', 'item:reeds', 'q.su_well.item'],
  ],
  // Either of the two miners knows how (stonehaven.ts).
  slate: [
    say('{hero}', 'How do you dig a hole in sand? It keeps falling in.'),
    say('Slate', "Sand's bad for digging."),
    say('{hero}', "It's for a well. In Sunwell."),
    say('Slate', 'You put the boards in first, in a ring, and then you dig out the middle, and then you push the boards down some more.'),
    ['set', 'su_well.brace'],
  ],
  granit: [
    say('{hero}', "If you dig in sand, how do you keep it from falling in?"),
    say('Granit', 'Why would you dig in sand?'),
    say('{hero}', "They need a well."),
    say('Granit', "Okay. Then don't dig yet. You stand boards up in a ring, and you dig inside of that, and you keep knocking them down as you go."),
    ['set', 'su_well.brace'],
  ],
});
