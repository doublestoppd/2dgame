// SUNWELL - desert market town: polite and hospitable

import { giver, R, look, npc, outside, quest, say, scene, skinsFrom } from '../kit';

skinsFrom(27);

// ---------------------------------------------------------------- people
npc('sunwell', 'su_market', 'zafira', {
  name: 'Zafira', look: look('human', '#c4693e', '#1f1a24', 'hood', '#e6d5a1'), shop: 'su_market',
  hooks: [
    { when: 'quest:q_su_scarab=hunt,cave_09.boss', run: R('q_su_scarab', 'turnin') },
    ...giver('q_su_scarab'),
  ],
  talkHooks: [{ when: 'quest:q_su_scarab=hunt', run: R('q_su_scarab', 'remind') }],
  lines: [
    ['restored.d05', "Nothing's fallen off a shelf for days! I keep catching things that aren't falling."],
    [null, "Did you feel that? The ground won't stop shaking. It comes from the Buried Citadel, that old city under the sand.", "Mind the broken pots. They were very good pots."],
  ],
});
npc('sunwell', 'su_market', 'idris', {
  name: 'Idris', look: look('human', '#e6d5a1', '#3b2a20'),
  lines: [
    ['ending_seen', "You're back! Sit, sit. This one's on the house. It's only water, but it's very good water."],
    ['is:finale', "Leaving already? Have a drink first. It's a long road back to the lake."],
    ['restored.d05', "Look at that. Full to the top, all the way from the well."],
    [null, "Mind the puddle. I bring water from the well, but the ground shakes so much that half of it spills before I get here."],
  ],
});
npc('sunwell', 'su_sage', 'halvenne', {
  name: 'Sage Halvenne', look: look('human', '#3d4a8c', '#6b4226', 'hood', '#3d4a8c'),
  hooks: [{ when: 'quest:q_fw_apprentice=deliver,item:oswin_letter', run: R('q_fw_apprentice', 'turnin') }],
  // (She says who she is before anything else, the letter included: the later talk stands on this one.)
  meet: [{ when: '!restored.d05', first: true, says: [
    "Mind the books, they've all fallen down again. Have you come about the shaking?",
    "@hero Do you know what's doing it?",
    "There's a city under the sand. The Aetherians built it. They built the gateways, too, all eight of them.",
    "Then one day they closed every one and left. I've spent ten years trying to find out why.",
  ] }, { when: 'restored.d05', first: true, says: [
    "You felt it too? It's stopped shaking! I've just put the last book back on the shelf.",
    "I study the people who built that city under the sand, the Aetherians. They built the gateways, too, all eight of them.",
    "Then one day they closed every one and left. I've spent ten years trying to find out why.",
  ] }, { when: 'tiers>=2', id: 'why', says: [
    "You've been looking at my notes. Did I get something wrong?",
    "@hero We know why they closed the gateways. They took so much power out that they broke another world.",
    'Were there people in it?',
    "@hero There still are. They shut the door on them.",
    ['wait', 0.8],
    "I've got a whole shelf of books in here that says the Aetherians were wise.",
  ] }],
  lines: [
    ['ending_seen', "I'm writing it all down, everything, even the parts where I was wrong. Come and check my spelling some time."],
    ['is:finale,quest:q_fw_apprentice=done', "I was going to be angry with him for years yet. I had it all planned. Bring him back, please."],
    ['tiers>=2', "Not one of my books says so. I'll have to write it myself. Tell me again what you saw in the stones, and go slowly."],
    [null, "If you find any writing down in that city, read it for me. I want to know why they closed the gateways."],
  ],
});
npc('sunwell', 'su_house1', 'nadim', {
  name: 'Nadim', look: look('human', '#5a7a4a', '#1f1a24'),
  hooks: [
    { when: 'quest:q_su_well=fetch,item:reed_filter', run: R('q_su_well', 'turnin') },
    { when: 'quest:q_su_well=fetch', run: R('q_su_well', 'remind') },
    { when: 'restored.d05,!quest:q_su_well', run: R('q_su_well', 'offer') },
  ],
  lines: [
    ['quest:q_su_well=done', "The goats are drinking again. One of them's got fat already. Have a cup before you go."],
    [null, "I keep the town well. It's tasted of rust ever since the ground started shaking. My goats won't touch it."],
  ],
});
npc('sunwell', 'su_house1', 'sefa', {
  name: 'Auntie Sefa', look: look('human', '#a04a5a', '#d8d8d8', 'hood', '#c4693e'),
  lines: [
    ['tiers>=4,!ending_seen', "Sit. Drink. And let that poor dog have my rug. Look at him, he's asleep on his feet."],
    ['restored.d05', "It's so still at night now. Tea? I've poured it already, so you have to."],
    [null, "You're burning up. Sit down in the shade and have some tea. No, don't argue with me. Sit."],
  ],
});
outside('sunwell', 'azim', 'Azim', [
  ['restored.d05', "Dates! Figs! Nice and still, not one of them rolling about! For tonics, see Zafira, in the Market Hall."],
  [null, "Dates? Figs? Hold on to the stall, here comes another one. The ground's been shaking for days.", "If you want to know why, ask Nerith, just over there by the water. She digs up old things."],
]);
outside('sunwell', 'nerith', 'Nerith', [
  ['restored.d05', "I went out to the Buried Citadel with my little brush, to clean it up a bit. Do you know how much sand there is?"],
  [null, "Did you feel that? It comes from under the sand, just north-east of town. There's a whole city down there. We call it the Buried Citadel.", "It's been asleep since before my grandmother was born. Something's woken it up."],
]);
outside('sunwell', 'dalia', 'Dalia', [
  ['quest:q_su_well=done', "The water's sweet again! I've had four cups. Nadim says you brought him something for the well."],
  [null, "Does this water taste of rust to you? Nadim looks after the well. He says it's the shaking."],
]);
outside('sunwell', 'kesh', 'Kesh', [
  ['restored.d07', "I got all the way to Emberstead! The bridge was there after all. I don't know how I missed it. My boots are ruined."],
  [null, "I was going to Emberstead, by the volcano. I took the south road, and the bridge wasn't there. Just the drop. So I came home."],
]);

// ---------------------------------------------------------------- the main story
// (Placeholders: one line each, and the flags the rest of the game counts on.)
scene('sunwell', 'halvenne_letter', [
  ['label', 'stub'],
  ['set', 'seen.halvenne_letter'],
  say('Sage Halvenne', "That's his writing."),
]);
scene('sunwell', 'halvenne_camp', [
  ['label', 'stub'],
  ['set', 'seen.halvenne_camp'],
  say('Sage Halvenne', "They light up when you touch them? Don't tell anybody else you did that."),
]);

// ---------------------------------------------------------------- quests
quest('sunwell', 'q_su_scarab', 'The Glass Scarab', 'Zafira', {
  hunt: "A giant beetle keeps smashing Zafira's carts. Beat the Glass Scarab in the Glass Warren, the cave south-east of Sunwell. Then tell her at the market.",
  done: 'You beat the Glass Scarab. Zafira paid you 200 crowns.',
}, {
  offer: [
    say('Zafira', "I'd offer you silk, but it's all under a broken cart. That's three this month."),
    say('{hero}', 'What broke it?'),
    say('Zafira', "A beetle, as big as the cart. The Glass Scarab. It lives in the Glass Warren, a cave south-east of here."),
    say('Zafira', "I'll give 200 crowns to anyone who gets rid of it."),
    ['quest', 'q_su_scarab', 'hunt'],
  ],
  remind: [say('Zafira', "That beetle's still down in the Glass Warren. Please hurry. I've got another cart due.")],
  turnin: [
    say('Zafira', "It's dead? You're sure? You looked? Oh, that's the best news I've had all year. Here, 200 crowns!"),
    ['give', 'crowns:200', 'q.su_scarab.reward'],
    ['quest', 'q_su_scarab', 'done'],
  ],
});

quest('sunwell', 'q_su_well', 'Clean Water for the Well', 'Nadim', {
  fetch: "Sunwell's well tastes bad. Ask Sedge at the shop in Reedbank, the marsh village west of Willowbrook, for a reed filter. Then bring it to Nadim, the well keeper in Sunwell.",
  done: 'The well water in Sunwell is clean again. Nadim gave you a heart fragment.',
}, {
  offer: [
    say('Nadim', "The shaking's stopped! But the well still tastes of rust, and my goats won't touch it."),
    say('Nadim', "There's a marsh village called Reedbank, where they make water filters out of reeds. Sedge has them at the shop there."),
    say('Nadim', "Could you bring me one? It's a long way, I know. It's west of Willowbrook."),
    ['quest', 'q_su_well', 'fetch'],
  ],
  remind: [say('Nadim', "The goats are still waiting. A reed filter, from Sedge at the shop in Reedbank. It's in the marsh, west of Willowbrook.")],
  turnin: [
    say('Nadim', "You went all that way for my goats? Give it here. I'll fit it right now."),
    ['take', 'reed_filter', 1],
    say('Nadim', "Taste that! And look what was stuck in the pipe. You have it."),
    ['give', 'fragment', 'q.su_well.reward'],
    ['quest', 'q_su_well', 'done'],
  ],
  sedge: [
    say('Sedge', "A filter, for a well in the desert? Then you'd better have my best one."),
    say('Sedge', "No, keep your money. It's only reeds, and everybody has to drink."),
    ['give', 'item:reed_filter', 'q.su_well.item'],
  ],
});
