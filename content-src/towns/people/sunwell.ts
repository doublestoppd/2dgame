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
    ask: ["You're not going over there first, are you?", "It's all full price today.", 'You break it, you pay for it.'],
    ring: [3, "A gambler gave me that one with the green stone. He said he kept finding money everywhere he went. So why'd he need to sell it? I didn't ask him that, and I'm telling you as a courtesy."],
  },
  lines: [
    ['ending_seen', "I charge her a crown every time she looks over here. She owes me six. She says she's looking at the well."],
    ['restored.d05,!quest:q_su_well=done', "The well's dry, so I'm selling water. What? It's good water, it's from the pool. Somebody has to carry it."],
    ['relics>=6', "Nobody wants to drive for me. I'm offering good money! Not that much. But it's good."],
    [null, "She's right across the street! With a price board! Go see what she's asking for the blue, and then come back and tell me."],
  ],
});
person('sunwell', 'su_market', 'idris', {
  name: 'Idris', look: look('human', '#e6d5a1', '#3b2a20'),
  lines: [
    ['ending_seen,quest:q_su_well=done', "It's full! Look at that, right up to the top. I didn't spill a, ow! My foot!"],
    ['ending_seen', "I still carry it from the pool. Every day. My arms are getting huge. Feel that. No, the other one's better."],
    ['quest:q_su_well=done', "It's cold again! And it's only from here to there now, so I don't spill as much. I mean, I still spill."],
    ['restored.d05', "The well quit, so now I go down to the pool with this, and back, and down to the pool. It tastes like frogs."],
    [null, "That was full when I left the well. It comes up warm, too, so nobody even wants it. Watch your feet."],
  ],
});
person('sunwell', 'su_sage', 'halvenne', {
  name: 'Sage Halvenne', look: look('human', '#3d4a8c', '#6b4226', 'hood', '#3d4a8c'),
  hooks: [
    { when: 'quest:q_fw_apprentice=deliver,item:oswin_letter', run: 'halvenne_letter' },
    { when: `${CAMP},seen.halvenne_letter,!seen.halvenne_camp`, run: 'halvenne_camp' },
  ],
  once: [
    { id: 'heard', when: 'ending.union', says: [
      "So they opened the first one, and that was in the year forty, and then there's nothing until,",
      say('{dog}', "Forty-one!"),
      "Forty-one. Are you sure? No, you're sure. Give me that, I have it wrong on four pages.",
      say('{dog}', "Are you going to eat that cracker?"),
      "Take it. Take the plate.",
    ] },
    { id: 'wand', when: '!quest:q_fw_apprentice,!ending_seen', says: [
      "Where'd you get that wand? Let me see the handle, no, the other end.",
      '@hero A friend gave it to me.',
      ['go', 'dog', '@halvenne:2:3', 0, 60],
      "I used to know somebody with one like that, he wouldn't even let me clean it. Watch the string! That's two days of string, that's the whole front hall.",
      "It's an old city, it's under the sand out there, and nobody gets past the front hall, so I just keep doing the front hall. Is that your dog?",
    ] },
    { id: 'well', when: 'seen.halvenne_camp,!restored.d05', says: [
      "Oh, and that machine pumps the water for the whole town. So if you stop it, and I guess you have to stop it, somebody should tell Nadim. He takes care of the well.",
    ] },
    { id: 'opened', when: 'seen.story_tier_4,!ending_seen', says: [
      '@hero It was Oswin. He opened all of those gateways.',
      "He opened them. Of course he did. I asked him to his face, and he looked at the floor, and I said sorry! To him!",
      "Is he all right? No, don't tell me, I'm still mad. Is he eating? Here, there's figs, take the bag.",
    ] },
    { id: 'eight', when: 'seen.story_tier_2,seen.halvenne_letter,!ending_seen', says: [
      "@hero We saw them take the stones. The people who built the gateways. They took them from the other side, and then everything over there dried up.",
      "Wait, say that again, but leave out what you think it means.",
      '@hero There were hands. They took eight stones out of a big light. And there was a field, and it died.',
      "Eight! So that's what's on that list! It just says eight, eight, eight, and I had it down as doors. Where's my pencil? You had it. No, I had it.",
    ] },
    { id: 'hall', when: 'restored.d05,!ending_seen', says: [
      "You got past the front hall! How many pillars? No, draw it. Here.",
      "@hero I didn't count them. There was a big machine. I stopped it.",
      "With your hands? Which, no, start at the door. You come in the door, and what's on your left?",
      '@hero Sand.',
      "Sand. How much sand?",
    ] },
  ],
  lines: [
    ['ending.union', "He reads over my shoulder now. He's usually right, and then he eats something off my desk. That was a clean copy."],
    ['ending_seen', "That's off the wand, I did it with charcoal while you were asleep. He'd have said it's upside down. It is upside down, I'm leaving it. Can you hold that corner?"],
    [CAMP, "Hold this, no, flat, flat. The sun's going to be off it in about ten minutes, so if you have a question, ask it later."],
    ['relics>=7', "I dreamed I was arguing with him, and I was winning, and then I woke up, and I couldn't remember what I'd said. Is there any tea in that? Drink it, it's cold."],
    ['restored.d05', "I moved the string. It goes around the bookcase now, because of your left side. You can step over it, just pick your feet up."],
    ['seen.halvenne_letter', "He crossed out a word in that letter, did you see? I've been trying to think what it was. Don't sit on that, that's the kitchens."],
    [null, "No, go around. Around! The string's the wall."],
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
    ['ending_seen', "One of the goats ate a flag. It was that tall man's flag, from over there. She ate the rope, too. I said I was sorry, and he asked me how many goats I have."],
    ['quest:q_su_well=done', "They're all out there drinking. One of them fell in yesterday. She's fine, but now she wants to stay in the house."],
    [null, "She won't drink it. She drinks out of puddles, and she won't drink that. It comes up warm, and it tastes like a nail."],
  ],
});
person('sunwell', 'su_house1', 'sefa', {
  name: 'Auntie Sefa', look: look('human', '#a04a5a', '#d8d8d8', 'hood', '#c4693e'),
  lines: [
    ['ending_seen', "Take your boots off! There's four of those big guards in my kitchen, and they all took theirs off."],
    ['relics>=7', "Let him have the rug. Look at him, he's asleep on his feet. Not you. You sit up and eat something."],
    ['restored.d05,!quest:q_su_well=done', "It's pool water, so I boiled it twice. Drink it. There's no frogs in it, I looked."],
    ['restored.d05', "I can hear my husband chewing. All those years with that noise, and I never knew he did that. Have you had lunch?"],
    [null, "You're not leaving. You haven't touched your tea."],
  ],
});
outdoors('sunwell', 'azim', {
  name: 'Azim',
  once: [
    { id: 'fig', when: '!restored.d05', says: [
      "Figs! Figs! They were fresh on, um. They're figs!",
      "@hero I don't have any money on me.",
      "Then just have one. If anybody asks where you got it, tell them it was me. It's the table with the figs.",
    ] },
  ],
  lines: [
    ['ending_seen', "They've never seen a fig over there. One guy asked me if it was alive! I sold him nine."],
    ['restored.d05', "I had to yell over that pump all day, every day, and now it quit and I'm still yelling! I can't turn it off!"],
    [null, "I don't have a shop, I just have the table. It's figs. That's all it is. The dates were last week."],
  ],
});
outdoors('sunwell', 'nerith', {
  name: 'Nerith',
  once: [
    { id: 'comb', when: 'restored.d05', says: [
      "I got in! I was the first one in there in two hundred years!",
      '@hero I was in there on...',
      "And I found a comb! Look! It has all its teeth!",
    ] },
  ],
  lines: [
    ['ending_seen', "I found another comb! It's just like the first one, only somebody chewed on it."],
    ['restored.d05', "There's sand in the comb. I clean it every night, and in the morning there's sand in it again. Do you have a little brush? Smaller than that."],
    [null, "Don't step there. Or there. Actually, could you just stand still? There's a wall under here, I think, and I had the end of it a minute ago."],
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
    ['ending_seen', "Somebody from over there asked me where all the sand comes from. How would I know? It was here when I got here."],
    ['quest:q_su_well=done', "There were goats on my roof this morning. How do they even get up there? I don't have stairs."],
    ['restored.d05', "Now that it's quiet, I can hear the neighbors. They sing. They're not good."],
    [null, "It goes all day, and it goes all night. Thump, thump, thump. You can feel it in the bed. And the water's warm!"],
  ],
});
outdoors('sunwell', 'kesh', {
  name: 'Kesh',
  once: [
    { id: 'asleep', when: 'quest:q_su_scarab,!ending_seen', says: [
      '@hero Were you supposed to drive that cart? The one with the silk?',
      "I was asleep. That's it. That's the whole story. I woke up and it was lunch, and Ilse had already gone.",
    ] },
  ],
  lines: [
    ['ending_seen', "I'm driving again! I got up at four, and I've been sitting here since. I think we don't leave till eight."],
    ['quest:q_su_scarab=done', "She lets me sweep up at her stall. I got there on time today. Well, she hadn't opened yet, so it counts."],
    [null, "There's a bridge on the road to Emberstead, if you know where to put your feet. I don't. I got my foot wet and I came home."],
  ],
});
outdoors('sunwell', 'ilse', {
  name: 'Ilse',
  hooks: [
    { when: '!quest:q_su_scarab,!ending_seen,cave_09.boss', run: 'quest_su_scarab_silk' },
    { when: 'quest:q_su_scarab=hunt,cave_09.boss', run: 'quest_su_scarab_silk' },
    { when: '!quest:q_su_scarab,!ending_seen', run: 'quest_su_scarab_ilse' },
  ],
  once: [
    { id: 'nine', when: 'quest:q_su_scarab=hunt', says: [
      "Hi! Are you buying? I've got the blue, and I've got the blue with sand in it. You're the first one by in nine days.",
      "@hero Are you Ilse? Zafira's looking for you.",
      "She's looking for the silk. I've got four, and the other eleven are down there with that beetle. If I go home without them, I'm paying for them.",
    ] },
    { id: 'pot', when: 'quest:q_su_scarab=done,relics>=6', says: ["My sister Nan came down to see me! She brought the pot we had that fight about. It doesn't even have a lid."] },
  ],
  lines: [
    ['ending_seen,quest:q_su_scarab=done', "I sold a whole bolt to a lady from over there, and she paid me with a rock. It floats! Look! Don't bump it, it goes up."],
    ['ending_seen', "I walked home. It took two days. So this is my own stall now, and if Zafira asks about the silk, I left it in the desert."],
    ['quest:q_su_scarab=done', "Do you want silk? It's cheaper than in there. I don't know by how much, she won't let me in to look."],
    ['quest:q_su_scarab=silk', "Go ahead, I'm right behind you. I've got sand in my boot."],
    [null, "He goes down for a while, and then he comes back up. I tried counting, but it's different every time. I'd stay on that side."],
  ],
});

// ---------------------------------------------------------------- the main story
// At her house, or at the camp on P7 (column 150, row 54; her table at (3,5)), whichever comes first.
scene('sunwell', 'halvenne_letter', [
  ['set', 'seen.halvenne_letter'],
  say('Sage Halvenne', "String! Watch the string, don't step on it, I spent two days on that."),
  ['if', CAMP, 'camp'],
  ['go', 'dog', '@player:0:1', 0, 70],
  ['goto', 'both'],
  ['label', 'camp'],
  ['go', 'player', 154, 59, 52],
  ['go', 'dog', 155, 59, 70],
  ['arrive'],
  ['face', 'player', 'left'],
  ['face', 'p7_halvenne', 'right'],
  ['label', 'both'],
  say('{hero}', "Are you Halvenne? I've got a letter for you."),
  say('Sage Halvenne', "Put it on the, wait, that's his writing. Where did you get this, no, don't tell me, let me read it."),
  ['face', 'halvenne', 'down'],
  ['face', 'p7_halvenne', 'down'],
  ['wait', 1.6],
  ['face', 'halvenne', 'up'],
  ['face', 'p7_halvenne', 'up'],
  ['wait', 0.8],
  ['face', 'halvenne', 'down'],
  ['face', 'p7_halvenne', 'down'],
  ['wait', 1.2],
  say('Sage Halvenne', "He sent me away for getting better than him? I thought I'd done something! And he told everybody I quit!"),
  say('Sage Halvenne', "My own mother thinks I quit, it's been eleven years and she still brings it up at dinner!"),
  say('Oswin', 'I never said you quit. I said you left.'),
  say('Sage Halvenne', 'You did too! You stood right there in the hall and you told my...'),
  ['wait', 1],
  ['face', 'p7_halvenne', 'right'],
  ['wait', 0.8],
  ['pose', 'halvenne', 'sit'],
  ['pose', 'p7_halvenne', 'sit'],
  ['wait', 0.8],
  say('Sage Halvenne', 'Why is he a dog?'),
  say('{hero}', "He got killed. He's been in there since."),
  say('Oswin', "I was going to bring it. I had it nearly done, and then it snowed, and then I lost it, and I didn't look very hard."),
  say('Sage Halvenne', "Okay. But it says I was right about the doors, so you left them alone, right? Tell me you left them alone."),
  ['pose', 'dog', 'away'],
  ['wait', 1.6],
  ['if', CAMP, 'look'],
  ['face', 'player', 'down'],
  ['goto', 'looked'],
  ['label', 'look'],
  ['face', 'player', 'right'],
  ['label', 'looked'],
  ['wait', 1.2],
  ['pose', 'dog', ''],
  ['pose', 'halvenne', ''],
  ['pose', 'p7_halvenne', ''],
  say('Sage Halvenne', "No, sorry, of course you did. Sit down, both of you, not there, I've got something for you, here, hold this."),
  ['give', 'fragment', 'q.fw_apprentice.reward', 'Sage Halvenne'],
  ['quest', 'q_fw_apprentice', 'done'],
]);
scene('sunwell', 'halvenne_camp', [
  ['set', 'seen.halvenne_camp'],
  ['go', 'player', 154, 59, 52],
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
  say('Sage Halvenne', "Warm, okay, now look at this, no, the other one. That's their list of what was in there the day they shut it."),
  say('Sage Halvenne', "And there's no tablet on it! So somebody went back in later and carved one, and I can't figure out who'd do that."),
  ['face', 'p7_halvenne', 'right'],
  ['pose', 'player', 'raise'],
  ['wait', 2],
  ['pose', 'player', ''],
]);

// ---------------------------------------------------------------- quests
quest('sunwell', 'q_su_scarab', 'The Third Cart', 'Zafira', {
  hunt: "A giant beetle keeps smashing Zafira's carts. It lives in the Glass Warren, the cave southeast of Sunwell, and it has eleven bolts of her silk down there. Ilse, who drove the last cart, is sitting outside the cave.",
  silk: "The beetle is dead. You and Ilse are carrying all fifteen bolts of silk back to Zafira, at the market in Sunwell.",
  done: 'You beat the beetle, and Zafira got her silk back. She paid you 200 crowns. Ilse quit.',
}, {
  offer: [
    say('Zafira', "Three carts! Do you know what a cart costs? There's a cave southeast of here with a beetle in it as big as this table, and it comes up under them and smashes them."),
    say('{hero}', 'Who was driving?'),
    say('Zafira', "Ilse. She hasn't come back. She's got my silk! Fifteen bolts!"),
    say('{hero}', 'Is she okay?'),
    say('Zafira', "It's from the coast, that silk. Listen, if that beetle's dead, I'll pay you two hundred. If it only runs off, then it comes back, so no."),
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
    say('{hero}', "It's dead. The beetle."),
    say('Zafira', "Good. So where's my silk? Did you leave it there? Go back and get Ilse, she can carry some of it."),
  ],
  silk: [
    say('{hero}', "It's dead. There's a whole pile of silk down there."),
    say('Ilse', "Is it all eleven? Is it torn?"),
    say('{hero}', "One of them's kind of torn."),
    say('Ilse', "She's going to see that. Okay. You take those, and I'll get these, and don't put them down anywhere, she'll say it's dirty."),
    ['quest', 'q_su_scarab', 'silk'],
  ],
  turnin: [
    ['spawn', 'ilse_in', 'ilse', 5, 7, 'up'],
    ['move', 'ilse_in', 6, 5, 48],
    ['face', 'ilse_in', 'up'],
    say('Ilse', "Here. It's all there."),
    say('Zafira', "Let me count. Twelve, thirteen, fourteen, fifteen. Wait. I'm going to do it again."),
    ['wait', 1.6],
    say('Zafira', "Fifteen. This one's torn, though. I'm taking that one out of your pay."),
    say('Ilse', "I was under a cart!"),
    say('Zafira', "And who's going to pay for the cart?"),
    ['wait', 0.8],
    say('Ilse', 'I quit.'),
    ['go', 'ilse_in', 5, 7, 60],
    say('Zafira', "You can't quit, you owe me for, hey! Shut the door!"),
    ['arrive'],
    ['remove', 'ilse_in'],
    say('Zafira', "It was two hundred, wasn't it? Hold on. Ten. Twenty. Thirty. Don't talk to me while I'm counting."),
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
    say('Nadim', "Right, you said. I filled eleven buckets, and the goats knocked over nine of them."),
    ['label', 'dig'],
    say('Nadim', "I think there's still water down there, it's just farther down. So I've been digging. I get about this deep, and then the sand runs back in."),
    say('{hero}', 'There are miners up in Stonehaven. They dig all day.'),
    say('Nadim', "Could you ask one of them? And my grandmother's well had reeds around the inside, to keep the sand out. Sedge has those, at the shop in Reedbank, only that's a long way."),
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
    say('Nadim', "Those are nice and long! Don't put them down, the goats will eat them. I still don't know how to keep the hole open, though. Did you ask in Stonehaven?"),
  ],
  turnin: [
    say('{hero}', "I've got the reeds. And you have to put the boards in first, in a ring, and then dig out the middle."),
    say('Nadim', "Before there's a hole? Huh. Okay. I can take the sides off an old cart. Can you hold this end? No, lower."),
    ['take', 'reeds', 1],
    ['fade', 'out'],
    ['wait', 0.8],
    ['fade', 'in'],
    say('Nadim', 'Try it! Go ahead, try it!'),
    say('{hero}', "It's cold!"),
    say('Nadim', "It's cold! And I found this under the old pump head, I don't know what it is. The goats were licking it, so you might want to rinse it off."),
    ['give', 'fragment', 'q.su_well.reward'],
    ['quest', 'q_su_well', 'done'],
  ],
  sedge: [
    say('{hero}', 'Do you have any reeds? Long ones. They need them for a well, in Sunwell.'),
    say('Sedge', "Reeds? Sure, how many, about this many? Take them. No, not those, those are the bad ones. Take the good ones."),
    say('{hero}', 'What do I owe you?'),
    say('Sedge', "For reeds? Nothing. I'm terrible at this. Wait, let me tie them for you."),
    ['give', 'item:reeds', 'q.su_well.item'],
  ],
  // Either of the two miners knows how (stonehaven.ts).
  slate: [
    say('{hero}', 'How do you dig a hole in sand? It keeps falling in.'),
    say('Slate', 'In sand. Huh.'),
    say('{hero}', "It's for a well. In Sunwell."),
    say('Slate', "You put the boards in first, in a ring, and then you dig out the middle, and then you push the boards down some more. We had a guy who dug first."),
    say('{hero}', 'What happened?'),
    say('Slate', "That's a lot of sand they have out there."),
    ['set', 'su_well.brace'],
  ],
  granit: [
    say('{hero}', "If you dig in sand, how do you keep it from falling in?"),
    say('Granit', 'Why would you dig in sand?'),
    say('{hero}', "They need a well."),
    say('Granit', "Okay. Then don't dig yet. You stand boards up in a ring, and you dig inside of that, and you keep knocking them down as you go. Do you want me to draw it? I've got a nail here somewhere."),
    ['set', 'su_well.brace'],
  ],
});
