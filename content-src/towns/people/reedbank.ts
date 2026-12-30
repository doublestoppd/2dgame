// REEDBANK - marsh village on stilts: quiet, careful people

import { giver, R, look, npc, outside, quest, say, skinsFrom } from '../kit';

skinsFrom(32);

// ---------------------------------------------------------------- people
npc('reedbank', 'rb_elder', 'wenna', {
  name: 'Elder Wenna', look: look('human', '#5a6a5a', '#d8d8d8', 'hood', '#41534a'),
  hooks: [
    { when: 'quest:q_rb_remedy=find,item:frostcap', run: R('q_rb_remedy', 'turnin') },
    { when: 'quest:q_rb_remedy=find', run: R('q_rb_remedy', 'remind') },
    ...giver('q_rb_remedy'),
  ],
  lines: [
    ['ending_seen', "Everyone's well, and nobody needs me. I've taken up knitting. This is a sock. Don't laugh."],
    ['is:finale', "I'll put a lamp in the window tonight. I know it's a long way off. I'll put it there anyway."],
    ['restored.d06', "The fever's gone, and so are the lights. I slept with the window open. Thank you."],
    [null, "The fever's going, thank goodness. Now it's only the lights. They come from the old crypt, south-east of here. Don't follow them."],
  ],
});
npc('reedbank', 'rb_shop', 'sedge', {
  name: 'Sedge', look: look('human', '#6a7a4a', '#3b2a20', 'straw', '#a7bd72'), shop: 'rb_shop',
  hooks: [{ when: 'quest:q_su_well=fetch,!q.su_well.item', run: R('q_su_well', 'sedge') }],
  lines: [
    ['restored.d06', "The lights are nearly all gone. I can walk home along the water again. I'd missed that."],
    [null, "Come in, but watch your step, the boards are wet. The shelves are wet, too. Everything's wet. It dries in the end."],
  ],
});
npc('reedbank', 'rb_house1', 'odalie', {
  name: 'Odalie', look: look('human', '#443052', '#8a8a8a', 'hood', '#2c2438'),
  hooks: [
    { when: 'quest:q_rb_shadows=find,item:soul_lantern', run: R('q_rb_shadows', 'turnin') },
    { when: 'quest:q_rb_shadows=find', run: R('q_rb_shadows', 'remind') },
    { when: 'is:wand,!quest:q_rb_shadows', run: R('q_rb_shadows', 'offer') },
  ],
  lines: [
    ['ending_seen', "He casts one good, plain shadow now. I'm glad for you."],
    ['is:finale', "You'll have to choose for those two soon. Ask them both first. The dog as well."],
    ['restored.d06', "Whoever built that crypt knew how to put a soul in another body. Your old man must have read about it somewhere."],
    [null, "It's quiet work, looking after graves. I don't mind it. Go on, take that dog out for some air. Both of them."],
  ],
});
npc('reedbank', 'rb_house1', 'rush', {
  name: 'Little Rush', look: look('human', '#7a8a5a', '#6b4226'),
  lines: [
    ['restored.d06', "I waved at a marsh light, and it floated away. Odalie says it was going home."],
    [null, "I'm not scared of the marsh lights. Well, a little bit. Don't tell anyone."],
  ],
});
outside('reedbank', 'wick', 'Wick', [
  ['restored.d06', "It's properly dark out there at night again. I never thought I'd be so pleased to see nothing."],
  [null, "This is Reedbank. Mind the edge. Have you seen the lights? They're out on the marsh every night now.", "Elder Wenna's trying to keep everyone indoors. Go and see her, before she sees you."],
]);
outside('reedbank', 'fen', 'Fen', [
  [null, "I caught three frogs today. I let them all go again. One of them came back."],
]);
outside('reedbank', 'orla', 'Orla', [
  [null, "I mend the boardwalks. This one's new. Would you jump on it for me?"],
]);

// ---------------------------------------------------------------- quests
quest('reedbank', 'q_rb_remedy', 'Marsh Fever', 'Elder Wenna', {
  find: 'Half of Reedbank is ill. Find a Frostcap mushroom in the Frostcap Grotto, an ice cave west of Frostwick in the far north. Bring it to Elder Wenna in Reedbank.',
  done: 'Elder Wenna made medicine from the Frostcap. She gave you the Marshward Ring.',
}, {
  offer: [
    say('Elder Wenna', "Quietly, please. Half the village is in bed with marsh fever."),
    say('{hero}', 'Can I help?'),
    say('Elder Wenna', "There's a white mushroom that cures it, called Frostcap. It grows in the Frostcap Grotto, an ice cave west of Frostwick."),
    say('Elder Wenna', "That's far to the north, up in the snow. None of us could walk it. Could you?"),
    ['quest', 'q_rb_remedy', 'find'],
  ],
  remind: [
    say('Elder Wenna', "They're no better. We need that Frostcap, from the Frostcap Grotto. It's west of Frostwick, up in the snow."),
    ['if', 'restored.d06', 'quiet'],
    say('Elder Wenna', "And if you see lights on the marsh tonight, don't follow them."),
    ['label', 'quiet'],
  ],
  turnin: [
    say('Elder Wenna', "It's still cold! Good. Good. I'll have it in the pot within the hour."),
    ['take', 'frostcap', 1],
    say('Elder Wenna', "This was my mother's ring. She walked this marsh in it every day, and it never once made her ill."),
    ['give', 'ring:antidote', 'q.rb_remedy.reward'],
    ['quest', 'q_rb_remedy', 'done'],
  ],
});

quest('reedbank', 'q_rb_shadows', 'Two Shadows', 'Odalie', {
  find: "Odalie, who looks after Reedbank's graves, wants a better look at your dog. Bring her the Soul Lantern from the Whisper Vault, the cave south of the village.",
  done: 'Odalie looked at your dog by the light of the Soul Lantern. She gave you 150 crowns and a Golden Tonic.',
}, {
  offer: [
    ['if', 'ending.release', 'gone'],
    ['if', 'ending.union', 'gone'],
    say('Odalie', "Stop there. Hold still, both of you."),
    say('', 'There are two shadows on the wall behind {dog}.'),
    say('Odalie', "I look after the graves here. I've seen that once before. It means two souls in one body."),
    say('Odalie', "I can't see who they are, not with this lamp. There's a Soul Lantern in the Whisper Vault, the cave south of here. Will you fetch it?"),
    ['goto', 'go'],
    ['label', 'gone'],
    say('Odalie', "Your dog's shadow is a strange shape. Has somebody else been in there with him?"),
    say('Odalie', "I look after the graves here, so I notice. There's a Soul Lantern in the Whisper Vault, the cave south of here. Fetch it and I'll look."),
    ['label', 'go'],
    ['quest', 'q_rb_shadows', 'find'],
  ],
  remind: [say('Odalie', "I need the Soul Lantern to see any more. It's down in the Whisper Vault.")],
  turnin: [
    say('Odalie', 'On the table, please. Gently.'),
    ['take', 'soul_lantern', 1],
    ['fx', 'flash'],
    ['if', 'ending.release', 'gone'],
    ['if', 'ending.union', 'union'],
    say('Odalie', "There's an old man, holding on very tightly. And there's a dog, asleep against his back."),
    say('Oswin', "Against my back? I thought he'd be hiding from me. Good boy. Good boy."),
    say('Odalie', "The edges have started to run together a little. Here, and here. Take these, and keep him warm."),
    ['goto', 'pay'],
    ['label', 'union'],
    say('Odalie', "Well. It's only one, now. An old man's eyes, and a dog's heart. I've never seen that before."),
    say('Odalie', "He looks happy. Take these, and thank you."),
    ['goto', 'pay'],
    ['label', 'gone'],
    say('Odalie', "There's only the dog. The other one's gone, and he went gladly. That's rarer than you'd think."),
    say('Odalie', "Take these, and thank you."),
    ['label', 'pay'],
    ['give', 'crowns:150', 'q.rb_shadows.reward', 'Odalie'],
    ['give', 'item:tonic_gold', 'q.rb_shadows.reward2', 'Odalie'],
    ['quest', 'q_rb_shadows', 'done'],
  ],
});
