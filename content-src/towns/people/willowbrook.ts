// WILLOWBROOK - fishing village; they've known the hero since he was small.
// The lines without a condition are heard on the first morning, before the
// hero has the wand: nothing has happened yet.

import { giver, look, looks, notThatEvening, npc, outside, quest, R, say, skinsFrom, type Step } from '../kit';
import { before, greet, ring, under } from './more';

skinsFrom(0);

/** After the quarrel in the marsh he doesn't talk to the old man, until the next door. */
const COLD = 'seen.quarrel,!seen.next_door';
/** The evening at the hole: Nell, Maren and Jo sit there, with these same scripts. */
const EVENING = 'seen.evening,!veil.stabilised';

// ---------------------------------------------------------------- people
npc('willowbrook', 'wb_home', 'nell', {
  name: 'Nell', look: look('human', '#a04a5a', '#8a8a8a'),
  hooks: [
    { when: notThatEvening('quest:q_wb_dog=fetch,item:smoked_fish'), run: R('q_wb_dog', 'turnin') },
    { when: notThatEvening('quest:q_wb_dog=fetch'), run: R('q_wb_dog', 'remind') },
    { when: 'is:wand,!quest:q_wb_dog,!seen.evening|is:wand,!quest:q_wb_dog,ending_seen', run: R('q_wb_dog', 'offer') },
  ],
  meet: [{
    // The first evening. She hears it before she has a word to say about anything else.
    when: 'is:wand,!restored.d01,!ending_seen', first: true, id: 'light', says: [
      'What was that light? I saw it from the window.',
      '@hero An old man got killed, Nell. Down where I fish.',
      ['move', 'nell', 3, 3, 60], ['face', 'nell', 'right'], ['prop', 'soup', 'prop:bowl_spoon', 4, 3, 'over'], ['wait', 0.4],
      "Sit down, you're shaking. Did you eat?",
      '@hero He asked me about it this morning. I talked to him.',
      "Eat that, all of it. I'm going to go get Maren.",
      ['heal'],
      ['move', 'nell', 3, 6, 70], ['move', 'nell', 5, 7, 70], ['sfx', 'door'], ['set', 't.nell_out'], ['wait', 1],
      // (Her shawl.)
      ['sfx', 'door'], ['clear', 't.nell_out'], ['move', 'nell', 2, 7, 90], ['face', 'nell', 'left'], ['wait', 0.4],
      ['move', 'nell', 5, 7, 90], ['sfx', 'door'], ['set', 't.nell_out'],
    ],
  }, {
    when: 'quest:q_wb_dog=done,!wb_dog.hushed,!ending_seen,!seen.evening', id: 'tea', says: [
      "That wasn't {dog} who said thank you.",
      '@hero No.',
      'Well? Are you going to tell me who it was?',
      "@hero I can't yet, Nell. I'm going to get him out of there.",
      "All right. What does he drink? He won't touch the water I put down.",
      '@hero Tea, I think.',
      'In the bowl?',
      '@hero Yeah.',
    ],
  }],
  lines: [
    ['ending.release', "He hasn't come over for his sausage in three days. Is he sick?", '@hero That was Oswin, Nell. He went over for the sausage.', "Oh. Well, I bought a whole string of it, so you two had better get over there."],
    ['ending.union', 'He goes through my apron every time you two come in. Is he eating enough? He looks thin to me.'],
    [EVENING, "Somebody takes my wash bucket every night, and in the morning it's back on the step, clean. Is that them?"],
    ['is:finale', "You've got your pack on already. Are you scared?", '@hero No.', "I put in extra socks and a loaf. Eat the bread today, it won't keep."],
    [COLD, "You haven't said a word to that dog since you came in. What did he do?", '@hero Nothing.', 'Well, eat something. Both of you.'],
    ['relics>=5', "Did you fold that blanket? I came in and it was on the end of the bed, folded. You've never folded a thing in your life."],
    ['relics>=3', "It's back! The bucket. It was on the step this morning, and somebody scrubbed it."],
    ['relics>=2', 'Did you take my wash bucket? It was out on the step last night. I need it, I have your shirts in the sink.'],
    ['relics>=1,!quest:q_wb_dog=done', 'I heard you talking last night. I heard two voices, {hero}.', '@hero I was reading out loud.', 'Since when do you read?'],
    ['is:wand', "There's more in the pot. Take off that shirt, I'll do it with mine."],
    [null, "You're still here? Bram's been down at the water since before I got up."],
  ],
  morning: { says: ["You're still here? Bram's been down at the water since before I got up.", "He's standing by the door, see? He wants to go. Did you pack something to eat?", [['if', 'op.nell_door', 'm_door'], ['set', 'op.nell_door'], 'Okay, move.', ['move', 'nell', '@morning:5:5', 0, 44], ['face', 'nell', 'left'], ['sfx', 'door'], ['wait', 0.3], "There, it's open. Now I'm heating the whole yard.", ['end'], ['label', 'm_door'], 'In or out, {hero}! In or out!']] },
});
before('willowbrook', 'town_wb_home_nell', 'ending.union,!quest:q_wb_dog=fetch', [
  say('Nell', 'Does he remember me?'),
  say('{dog}', "You're Nell! You've got something in your pocket. What is it? Is it sausage?"),
  say('Nell', "It's for later. Sit down. You too, {hero}."),
], 'met.nell_union');
before('willowbrook', 'town_wb_home_nell', 'item:farm_quilt', [
  say('Nell', "Where did you find that? That's one of old Hanne's. She made one for me when I was born, and I had it till it fell apart."),
], 'met.quilt');

npc('willowbrook', 'wb_elder', 'maren', {
  name: 'Elder Maren', look: look('human', '#6a4a7a', '#d8d8d8'),
  hooks: [
    { when: notThatEvening('quest:q_wb_pie=deliver,item:warm_pie'), run: R('q_wb_pie', 'turnin') },
    { when: notThatEvening('quest:q_sw_festival=invite,!q.sw_festival.maren'), run: R('q_sw_festival', 'maren') },
  ],
  meet: [{ when: 'is:wand,!dungeon:d01,!dungeon:d02', first: true, says: [
    '{hero}! Come in or stay out, but shut the door. We all saw that light. What was it?',
    '@hero A guy with a crown came out of it. An old man tried to stop him, and he got killed. His name was Oswin.',
    'Oswin what? Somebody ought to write to his people.',
    "@hero I don't know. I have to go, Maren. There's another one, by Leafhollow, and I've got to shut it.",
    'Why you?',
    "@hero He gave me his wand. And there's something wrong with {dog}.",
    "I don't like it. Take a coat, at least. It's cold in those woods.",
    "It's the north road to the crossroads, and then west. Ask for Elder Thistlewane. We've been writing letters for fifty years, but I've never met him.",
  ] }, {
    // He never came by before he went to the woods.
    when: 'dungeon:d01,!tiers>=1,!met.wb_elder_maren', id: 'woods', says: [
      ['set', 'met.wb_elder_maren'],
      '{hero}! I was worried about you. I had to hear about all this from Hobb.',
      "@hero There was one in the woods, too. It's shut now.",
      'You shut it? With what?',
      "@hero This. The guy with the crown opened all of them, and there's another one out in the lake at Stillwater.",
      "That's northeast of here. That's Jo's lake, she's the harbormaster. You'll have to yell.",
    ],
  }, { when: 'dungeon:d01,!tiers>=1', id: 'woods', says: [
    '@hero The one in the woods is shut.',
    'I heard. Thistlewane wrote to me about it. Did you wear the coat?',
    "@hero It was hot. The guy with the crown opened all of them, and there's another one out in the lake at Stillwater.",
    "That's northeast of here. That's Jo's lake, she's the harbormaster. You'll have to yell.",
  ] }, {
    when: 'ending_seen,quest:q_sw_festival=done,seen.lantern_night', id: 'lanterns', says: [
      "I danced till two, and now I can't get my shoe on. And I finally met Thistlewane! He only comes up to my elbow.",
      '@hero Was he nice?',
      'He was very nice. He cried when they lit the lanterns.',
    ],
  }],
  lines: [
    // One name at a time, and only while he hasn't been there.
    ['ending.release', 'What was he like, the old man? I only saw him the once, at the door.', '@hero He talked a lot.', 'Did he have anybody? I always said somebody ought to write.', "@hero There's Brannoch, up in Frostwick. And Halvenne, in Sunwell. She was his student.", "Then I'll write to them both tonight. You can tell me what to say."],
    ['ending.union', 'He reads me my letters now, since my eyes are so bad. He skips the parts about the weather.'],
    [EVENING, "Did anybody bring something to sit on for the ones over there? We should've brought more chairs."],
    ['is:finale', "That's the last one? Then there's only the one by the lake. We're all coming down there tonight."],
    ['relics>=7', "I'm writing to everybody, all seven towns. They ought to know what's been going on."],
    [COLD, "Sit a minute. You don't have to talk, I'm just winding wool."],
    ['tiers>=3,!ws.emberstead,!dungeon:d07', "Dagny's in charge in Emberstead, out by the volcano. Speak up when you talk to her."],
    ['tiers>=2,!ws.sunwell,!dungeon:d05', "There's a woman in Sunwell who goes around drawing old ruins. Her name's Halvenne. She might know something about all this."],
    ['tiers>=2,!ws.reedbank,!dungeon:d06', "Elder Wenna's the one to see in Reedbank. There's sickness there right now, so she may not have much time for you."],
    ['tiers>=1,!ws.stonehaven,!dungeon:d03', "Brakka runs the mine up in Stonehaven, so go to her first. I've written to her, but she never answers."],
    ['tiers>=1,!ws.frostwick,!dungeon:d04', 'Hilde has the inn up in Frostwick. She writes to me now and then. Go and see her, she knows everybody up there.'],
    ['relics>=2', 'Morning, {hero}. You missed a button.'],
    ['dungeon:d01,has_vest', "What's that you've got on? Is that Jo's?"],
    ['dungeon:d01', "Jo's out on the breakwater, south of Stillwater. It's windy out there. Where's your coat?"],
    ['is:wand', 'Elder Thistlewane, in Leafhollow. North road to the crossroads, and then west. Did you take a coat?'],
    [null, "Morning, {hero}. Is that dog behaving? I'm short one slipper."],
  ],
  morning: { says: ["Morning, {hero}. Is that dog behaving? I'm short one slipper.", "Aren't you usually at the lake by now? Can you hand me that cushion?", "He's looking at the other slipper. {dog}. No. Leave it."], met: "A man with a beard? He was here before breakfast. He wanted to know if I'd seen a purple light. I told him my eyes are bad." },
});

npc('willowbrook', 'wb_store', 'hobb', {
  name: 'Hobb', look: look('human', '#c4963e', '#6b4226', 'cap', '#7a3d3d'), shop: 'wb_store',
  meet: { when: 'is:wand,!tiers>=1', says: [
    'Dell saw the guy! Ten feet tall. No, twelve, with the crown. You were there, {hero}. Was it twelve?',
    '@hero He was pretty tall. He took my bucket.',
    'Your bucket?',
    '@hero The one with the blue handle. It had my fish in it.',
    "Huh. What's he want with a bucket?",
  ] },
  lines: [
    ['ending_seen', 'I heard you caught the wand in your teeth. Dell told me.', "@hero That's not what happened.", 'Well, I already told everybody.'],
    ['is:finale', "Everybody's going down to the lake tonight. I've got candles, if you want one. They're four crowns."],
    ['relics>=6', 'I had two people in here yesterday asking about you. They came all the way from Reedbank.'],
    ['relics>=3', "Somebody's borrowing buckets at night. All over town. They bring them back, so I don't know who I'd even complain to."],
    ['relics>=2', "See this jar? That's the purple stuff off the trees. I went up toward Leafhollow and scraped it off myself. It's two crowns."],
    ['relics>=1', "A cart came through this morning! It's the first one in a month. He says he'll bring salt next time."],
    ['bought.wb_store.2', 'Take some bait. They bite sooner with it, and you catch better ones.'],
    [null, "See that on the top shelf? That's a heart fragment. I found it down on the riverbank. It's 90 crowns.", "Put four of those together and you've got a whole heart. After that it takes more to knock you down."],
  ],
  morning: { says: ["Morning! See that on the top shelf? That's a heart fragment. I found it down on the riverbank. It's 90 crowns.", "Did you hear about Hazel's cart? The whole wheel came off. She says it was the pin. I heard it was the brake.", "You're still here? Did something happen? Tell me."], met: "The old guy with the beard? He was in here first thing. He bought a candle. He wanted to know if they came in blue." },
});
greet('willowbrook', 'town_wb_store_hobb', [
  ['ending_seen', 'One of those tall ones bought a broom. What do you need?'],
  ['relics>=2', 'Morning, {hero}. What do you need?'],
  ['is:wand', 'There you are. Are you all right? What do you need?'],
  [null, 'Hey, {hero}. What do you need?'],
]);

npc('willowbrook', 'wb_store', 'dell', {
  name: 'Dell', look: look('human', '#5a7a4a', '#1f1a24'),
  meet: { when: 'restored.d02,!ending_seen', says: [
    'My cousin says you can see the bottom again, up at Stillwater. She says it was you. Was it?',
    '@hero Kind of.',
    'Huh. Did you see her boat while you were there? The green one?',
  ] },
  lines: [
    ['ending_seen', "I finally went out yesterday. I was out there six hours, and now I can't lift my arms."],
    ['is:finale', "I'd come down there with you guys tonight, but it's my back."],
    ['relics>=4', "I'm going out on Saturday. I told Marta I would."],
    ['restored.d02', "What's he charging for bait now? Four? It was three when I was talking to him yesterday."],
    ['is:wand', 'I was out there when that light came. I rowed so hard I broke an oar.'],
    [null, "There's no salt again. It's been a month now. My cousin was supposed to bring some."],
  ],
  morning: { says: ["There's no salt again. It's been a month now. My cousin was supposed to bring some.", "I'm going out in a minute. I'm just talking to Hobb.", "You go ahead. I'll be right behind you."] },
});

npc('willowbrook', 'wb_tackle', 'marta', {
  name: 'Marta', look: look('human', '#3d5a8c', '#8a8a8a', 'straw', '#d8c690'), shop: 'wb_tackle',
  hooks: [{ when: 'quest:q_wb_lure=fish,fish_caught>=5', run: R('q_wb_lure', 'turnin') }],
  talkHooks: [
    ...giver('q_wb_lure'),
    { when: 'quest:q_wb_lure=fish', run: R('q_wb_lure', 'remind') },
    // One pin for every new water, and she wants to hear about it.
    ...(['lake', 'marsh', 'north', 'lava'] as const).map((w) => ({ when: FISH_OF(w).map((f) => `quest:q_wb_lure=done,!pin.${w},fish.${f}`).join('|'), run: R('q_wb_lure', `pin_${w}`) })),
  ],
  lines: [
    ['ending_seen', 'What kind of fish do they have over there?', "@hero They don't have any.", 'None? Somebody ought to bring them some perch, then. Perch will live in anything.'],
    ['is:finale', "They're all walking down there tonight. You tell me about it after. Tell me how the water looked."],
    ['tiers>=2', "What happened to your hand? Put something on that. You can't hold a rod like that."],
    ['restored.d02', "I heard they've got their lake back. My dad and I used to go up there for catfish."],
    ['is:wand', 'I saw that light from here. It was all over the wall. Are you okay?'],
    [null, "You're pulling too soon. Wait till you feel him turn, and then pull."],
  ],
  morning: { says: ["You're pulling too soon. Wait till you feel him turn, and then pull.", "Show me how you're holding it. Put your thumb on top. That's better.", "Go on out there. You won't catch anything in my shop."] },
});
function FISH_OF(water: 'common' | 'lake' | 'marsh' | 'north' | 'lava'): readonly string[] {
  return {
    common: ['river_minnow', 'brook_perch', 'silver_trout', 'golden_chub'],
    lake: ['lake_bream', 'blue_shiner', 'whiskered_catfish', 'mirror_carp'],
    marsh: ['mud_loach', 'reed_eel', 'bog_pike', 'lantern_gar'],
    north: ['snow_smelt', 'ice_char', 'frost_pike', 'glacier_sturgeon'],
    lava: ['ash_guppy', 'magma_snapper', 'cinder_eel', 'obsidian_koi'],
  }[water];
}
greet('willowbrook', 'town_wb_tackle_marta', [
  ['ending_seen', 'Is that you, {hero}? What do you need?'],
  ['relics>=2', "Let me see that hook. It's fine. Do you need anything?"],
  [null, "What'd you break?"],
]);
under('willowbrook', 'town_wb_tackle_marta', 'item:cork_float', [
  say('Marta', "That's my float! I lost that when I was nineteen. Where was it?"),
  say('{hero}', 'In a chest.'),
  say('Marta', "Well, I don't need it anymore. You keep it."),
], 'met.float');

npc('willowbrook', 'wb_boatshop', 'corwin', {
  name: 'Corwin', look: look('human', '#8c5a3d', '#3b2a20'), shop: 'wb_boatshop',
  hooks: [
    { when: 'quest:q_wb_boat=timber,item:ironwood', run: R('q_wb_boat', 'turnin') },
    // The day he brought the plank she isn't ready for it yet.
    { when: 'quest:q_wb_boat=done,!q.wb_boat.nail,!t.wb_boat_wet', run: R('q_wb_boat', 'nail') },
  ],
  talkHooks: [
    // The plank is in Leafhollow, and nobody can leave Willowbrook on the first morning.
    ...giver('q_wb_boat', 'is:wand'),
    { when: 'quest:q_wb_boat=timber', run: R('q_wb_boat', 'remind') },
  ],
  lines: [
    ['ending_seen,q.wb_boat.nail', "Ned took me out in the boat yesterday. She rides well. She's a little heavy in the back."],
    ['is:finale', "I'll be down there tonight. I want to see what that thing does to the water."],
    ['q.wb_boat.nail,relics>=4', 'Ned was out in her at six this morning. He came by afterward and said thank you.'],
    ['q.wb_boat.nail', 'The paint has to dry, and then she can go in the water.'],
    ['quest:q_wb_boat=done', "The plank's in, and it fits. She's almost done. Come by again, and you can see her finished."],
    // Only on the first morning: later the offer or the reminder plays instead.
    [null, "Morning. Don't lean on that, the varnish is wet."],
  ],
  morning: { says: ["Morning. Don't lean on that, the varnish is wet.", 'You leaned on it.', "It's fine. I'll sand it out. Bait's on the shelf there, if you're going fishing."] },
});
greet('willowbrook', 'town_wb_boatshop_corwin', [
  ['ending_seen', 'Good to see you. What do you need?'],
  ['q.wb_boat.nail', "She's almost dry. What do you need?"],
  [null, 'Do you want to buy something, or did you come to see the boat?'],
]);
ring('willowbrook', 'town_wb_boatshop_corwin', 'bought.wb_boatshop.1', [
  say('Corwin', "You can swim now? I've got a ring in the case that helps with that. A guy gave it to me for a rudder."),
], 'quest:q_wb_boat=done,has_vest');
under('willowbrook', 'town_wb_boatshop_corwin', 'item:oak_heart', [
  say('Corwin', "That's heart of oak. You don't see a piece like that very often. Hang on to it."),
], 'met.oak_heart');

npc('willowbrook', 'wb_boatshop', 'pip', {
  name: 'Pip', look: look('human', '#d08a4a', '#a0522d'),
  meet: { when: 'relics>=1,!ending_seen', id: 'marble', says: [
    'Mm.',
    '@hero Robin wants the green marble back.',
    'Mm-mm.',
    "@hero Is it in your mouth?",
    say('Corwin', 'Pip. Spit it out.'),
    ['sfx', 'item'],
    'I was going to give it back! I was just keeping it in there!',
  ] },
  lines: [
    ['ending_seen,q.wb_boat.nail', 'I painted the name on the boat! It says {dog}! You can see it when they come in.'],
    ['ending_seen', "I'm making a boat, too. Corwin gave me the wood for it."],
    ['q.wb_boat.nail', 'Did you see the nail? Up at the front? I did that one!'],
    ['relics>=4', "I'm allowed to hammer now, but only the ones that are already in."],
    ['relics>=1', 'Can the wand cut wood? Can you try it on this one?'],
    ['is:wand', 'Did you see the guy? Did he have a sword? Did {dog} bite him?'],
    [null, "I'm not allowed to touch the saw. I'm sweeping."],
  ],
  morning: { says: ["I'm not allowed to touch the saw. I'm sweeping.", 'I did that part already. You got dirt on it.', 'Can I come to the lake? I just have to finish this, and under there, and then over there.'] },
});

npc('willowbrook', 'wb_house1', 'odette', {
  name: 'Odette', look: look('human', '#a04a5a', '#c9a24e'),
  hooks: [
    { when: 'quest:q_wb_pie=deliver', run: R('q_wb_pie', 'remind') },
    // An errand for a quiet morning. After the light nobody thinks of pie.
    ...giver('q_wb_pie', '!is:wand'),
  ],
  meet: { when: 'op.on,quest:q_wb_pie=done', id: 'pie', says: [
    'Did she eat it, or did she put it on the shelf?',
    '@hero She put it on the table.',
    "Good. She doesn't eat enough.",
  ] },
  lines: [
    ['ending_seen', 'I was up at four again to do the bread. Twelve more loaves.', "That tall man came to the door yesterday. He told me he'd been going to drain the lake, and he was sorry. I didn't know what to say, so I gave him a loaf."],
    ['is:finale', "I'm bringing rolls down there tonight. Tam's staying home. I haven't told him yet, so don't say anything."],
    ['relics>=4', "I don't let him past the fence since that light. He hates me for it."],
    ['relics>=1', "You got thin. Here, take a roll. They're from this morning."],
    ['is:wand', 'You look awful. Sit down. Tam, get off the chair.'],
    [null, "Watch the tray, it's hot. Tam! Fingers!"],
  ],
  morning: { says: ["Watch the tray, it's hot. Tam! Fingers!", 'You have to move, honey, I need to get to the oven.', "There's flour all over your dog. Can you get him outside before he shakes?"] },
});

npc('willowbrook', 'wb_house1', 'tam', {
  name: 'Tam', look: look('human', '#d08a4a', '#6b4226'),
  lines: [
    ['ending.release', 'I whistled, and he came! He brought the stick back and everything!'],
    ['ending.union', 'I whistled. He asked me what the noise was.'],
    ['is:finale', "Grandma's going to the lake tonight. I want to go, too."],
    [COLD, 'He looks sad. Did you yell at him?'],
    ['relics>=6', "I threw it for him, and he didn't go get it. Is he sick?"],
    ['relics>=3', "Grandma says don't ask if the old man's dead. Is he dead?"],
    ['relics>=1', 'I found a rock for him. Can he have it?'],
    ['is:wand', "{dog} said good morning to me! Grandma says he didn't. He did!"],
    [null, 'Can {dog} come play? I got a new stick.'],
  ],
  morning: { says: ['Can {dog} come play? I got a new stick.', 'He licked my whole face. Inside my nose, too.', "Where's his ball?"] },
});

outside('willowbrook', 'bram', 'Old Bram', [
  ['ending_seen', "They've been carrying baskets through there since sunup. I gave them a hand till my back quit."],
  ['is:finale', "Maren wants my stool tonight. She can have it, I'll stand."],
  ['relics>=7', "Nobody came last night, either. I had my eyes on it the whole time."],
  ['relics>=4', "They quit biting for a while, with that light there. They're back. I had six yesterday."],
  ['relics>=3', "Nobody came. I'd have seen them."],
  ['relics>=2', "I've got the nights now, down at the light. Hazel does Tuesdays."],
  ['relics>=1', "We take turns sitting down there by the light at night. There's a stool, and Hazel's cowbell. If anything comes out, you ring the bell."],
  ['is:wand', 'The whole river went purple. I was standing in it.'],
  [null, "Morning. You're late."],
], { says: ["Morning. You're late.", "That's two. They're small. You want one?", 'Could you stand back a little? They can see you.'], met: "That old guy on the bridge asked me if I'd seen a purple light. I told him no." });
before('willowbrook', 'town_willowbrook_bram', 'relics>=7,!ending_seen', [
  say('Old Bram', "The lighthouse was on last night. There's nobody up there. I went up and looked."),
], 'met.bram_lighthouse');

outside('willowbrook', 'tilly', 'Tilly', [
  ['ending.release', 'I told him the secret again. He licked my ear.'],
  ['ending.union', "I told him the secret, too. He said it's a good secret."],
  ['relics>=3', '{dog} got the stick! And he brought it back, and he said, there you are! He talked!'],
  ['relics>=2', 'Why does he talk now? I told him a secret before!'],
  ['relics>=1', "I throw it, and he just looks at it. You throw it."],
  ['is:wand', 'I saw the purple. I hid in the chicken house.'],
  [null, "That's my dog. No, it's your dog. But he likes me."],
], { says: ["That's my dog. No, it's your dog. But he likes me.", 'He did a sneeze! On me!', "I'm holding his tail. He lets me."], met: 'That man has a big beard. I pulled it.' });

outside('willowbrook', 'hazel', 'Farmer Hazel', [
  ['ending_seen', 'I found the pin for that wheel. It was in my coat pocket.'],
  ['is:finale', "If you're going down to the light, could you bring my cowbell back up? I need it for the cow."],
  ['gone.overworld.gate_rubble_willowbrook_w,relics>=5', "There's a turnip running around out there. I'm not joking, it's got legs. If you catch it, it's mine."],
  ['gone.overworld.gate_rubble_willowbrook_w', "The west road's open! They pay double for squash over in Reedbank, so I'm loading up tonight."],
  ['relics>=2', "I've got the new wheel, but I can't put it on by myself. Robin was supposed to come and hold the cart up."],
  ['is:wand', "There's rocks down on the west road, and now there's things walking around on it, too. I've got a whole cart of squash here."],
  [null, "Don't let him in there! He dug up my onions last time!"],
], { says: ["Don't let him in there! He dug up a whole row last time!", "The wheel came off my cart. There's a pin that holds it on, and I can't find it anywhere.", 'I put a turnip in there instead, and it only got as far as the lane.'] });

outside('willowbrook', 'robin', 'Robin', [
  ['ending_seen', "I rode up to Stillwater with Hazel. I'm going again next week."],
  ['is:finale', "Everybody's going to the lake tonight. I have to stay with the sheep, because Wat fell asleep."],
  ['relics>=4,ws.sunwell', "You were in the desert, right? What's it like?", '@hero Hot. You get sand in everything.', "I'd still like to see it."],
  ['met.wb_boatshop_pip.marble', "I got the marble back. It's all sticky."],
  ['relics>=1', "Can you tell Pip I want my marble back? It's the green one."],
  ['is:wand', 'Did that guy really have a crown? Hobb says he was ten feet tall.'],
  [null, "Wat's on four. Don't say anything, he'll start over."],
], { says: ["Wat's on four. Don't say anything, he'll start over.", 'Are you going fishing? Do you ever do anything else?', "He's on five."], met: 'Who was that old guy? He said good morning to me like he knew me.' });

outside('willowbrook', 'greta', 'Greta', [
  ['ending_seen', "That goose was Bram's. He came and got it this morning."],
  ['is:finale', "I can't come down there tonight. I've got three in and six to go."],
  ['relics>=6', "Do you know anybody who's missing a goose? It's been in with the hens all week."],
  ['relics>=3', "There's one up on the roof, and I can't find the ladder. Have you seen a ladder anywhere?"],
  // (It has to have been lit for a while.)
  ['ws.willowbrook,dungeon:d01', "They're all up on that old stone again. It's warm, I guess. I can't get them down for supper."],
  ['is:wand', "They all went under the porch when that light came. I've got two out. Can you get an arm in there?"],
  [null, "Get out of there! Go on! Oh, hi. They're in my beans again."],
], { says: ["Get out of there! Go on! Oh, hi. They're in my beans again.", "I only got two eggs today. It's been like that all week.", 'Is he going to chase them? {dog}, no.'] });
before('willowbrook', 'town_willowbrook_greta', 'item:owl_feather', [
  say('Greta', "What's that off of? That didn't come off one of mine."),
], 'met.feather');

// Wat counts his sheep in the lane north of the village on the first morning (scripts opening_wat, opening_lane),
// and is up by the windmill with them afterwards.
looks.wat = { species: 'human', skin: '#c99670', hair: '#8a8a8a', coat: '#6f8a5a', legs: '#4a3b2a', hat: 'straw', hatColor: '#c9a24e' };
outside('willowbrook', 'wat', 'Wat', [
  ['ending_seen', 'I got all seven last night. I was awake the whole time.'],
  ['relics>=2', "They stay close to the mill since that light came. It's less walking for me."],
  [null, 'They all ran home by themselves when that light came. I got here, and there they were.'],
]);

// ---------------------------------------------------------------- quests
quest('willowbrook', 'q_wb_pie', 'A Pie for Elder Maren', 'Odette', {
  deliver: "Odette baked a pie for Elder Maren. Take it to Maren in her house, next door to Hobb's store in Willowbrook.",
  done: "You took Odette's pie to Elder Maren. She gave you 25 crowns.",
}, {
  offer: [
    say('Odette', "Hi, {hero}. Can you run this pie over to Maren for me? I can't leave the bread. Tam, get your fingers out of that."),
    ['give', 'item:warm_pie', 'q.wb_pie.item'],
    ['quest', 'q_wb_pie', 'deliver'],
  ],
  remind: [
    ['if', 'is:wand', 'after'],
    say('Odette', "That's for Maren. Next door to Hobb's. Go around the back if she doesn't hear you."),
    ['end'],
    ['label', 'after'],
    say('Odette', "You've still got that pie? Put it down over there. Are you all right? Sit down."),
  ],
  turnin: [
    ['if', 'is:wand', 'after'],
    say('Elder Maren', "Odette sent you, didn't she? She thinks I don't eat."),
    ['goto', 'pie'],
    ['label', 'after'],
    say('Elder Maren', 'Is that a pie? Put it down before you drop it. There are plates over there. Get two.'),
    ['label', 'pie'],
    ['take', 'warm_pie', 1],
    say('Elder Maren', "Here, that's for carrying it."),
    ['give', 'crowns:25', 'q.wb_pie.reward'],
    ['quest', 'q_wb_pie', 'done'],
  ],
});

const pinned = (water: 'common' | 'lake' | 'marsh' | 'north' | 'lava', after: string): Step[] => [
  ['if', FISH_OF(water).map((f) => `fish.${f}`).join('|'), `pin_${water}`], ['goto', after], ['label', `pin_${water}`], ['set', `pin.${water}`], ['label', after],
];
quest('willowbrook', 'q_wb_lure', 'Five Fish for Marta', 'Marta', {
  fish: "Marta at the Willowbrook tackle shop can't walk to the river anymore. Catch five fish, in any water, and tell her where they bit.",
  done: "You told Marta where you caught your five fish. She gave you the Angler's Ring.",
}, {
  offer: [
    say('Marta', "I can't walk to the river anymore. It's my knees."),
    say('{hero}', "I could carry you."),
    say('Marta', "No, you couldn't. See the map? Those are all the places you can fish. My dad and I put a pin in wherever we caught something."),
    say('Marta', "Catch me five. Any water, I don't care what. And then come tell me where they bit."),
    ['quest', 'q_wb_lure', 'fish'],
    ['if', 'fish_caught>=5', 'been'],
    ['end'],
    ['label', 'been'],
    say('Marta', "You smell like you've been out already. How many did you get today?"),
    ['run', R('q_wb_lure', 'turnin')],
  ],
  remind: [say('Marta', "That's not five yet. Where are you trying? Don't let your shadow fall on the water.")],
  turnin: [
    say('Marta', "That's five! Show me where, on the map."),
    say('{hero}', 'There. And one kind of over here.'),
    ['sfx', 'tag_click'],
    ...pinned('common', 'n1'), ...pinned('lake', 'n2'), ...pinned('marsh', 'n3'), ...pinned('north', 'n4'), ...pinned('lava', 'n5'),
    say('Marta', 'By the willow? There was a branch down in there when I was a kid. You have to go around it.'),
    say('Marta', "Here, take this ring. It was my dad's, and it brings the good ones in. I'm not using it."),
    ['give', 'ring:angler', 'q.wb_lure.reward'],
    ['quest', 'q_wb_lure', 'done'],
  ],
  pin_lake: [
    say('Marta', 'You caught something at Stillwater? What did you use?'),
    say('{hero}', 'Worms.'),
    ['set', 'pin.lake'], ['sfx', 'tag_click'],
    say('Marta', "That's what we used, too. Put the pin in right there, by the dock."),
  ],
  pin_marsh: [
    say('Marta', "The marsh? I never liked it there. You can't see where you're throwing."),
    say('{hero}', 'I just threw it.'),
    ['set', 'pin.marsh'], ['sfx', 'tag_click'],
    say('Marta', 'Well, it worked. Put the pin in, down there in the corner.'),
  ],
  pin_north: [
    say('Marta', 'You sat on the ice? How thick was it?'),
    say('{hero}', 'About like this.'),
    ['set', 'pin.north'], ['sfx', 'tag_click'],
    say('Marta', "I'd never have gone out on that. What did it look like, when it came up?"),
    say('{hero}', 'Blue. Kind of see-through.'),
  ],
  pin_lava: [
    say('Marta', "There's a hot one? What do you even use for bait?"),
    say('{hero}', 'The same as here.'),
    ['set', 'pin.lava'], ['sfx', 'tag_click'],
    say('Marta', "The map doesn't go that far. Put the pin in the wall, right next to it."),
  ],
});

quest('willowbrook', 'q_wb_dog', 'A Fish for the Dog', 'Nell', {
  fetch: "Your dog isn't himself, and Nell wants to feed him. Ask Jasper at the Stillwater inn for a smoked lakefish and bring it to her at your house. Stillwater is northeast of Willowbrook.",
  done: 'Your dog ate the smoked lakefish. Nell gave you a heart fragment.',
}, {
  offer: [
    ['if', 'ending_seen', 'later'],
    ['if', 'met.wb_home_nell.light', 'see'],
    say('Nell', "There you are! I've been at that window ever since the light. What was it? Did you eat?"),
    say('{hero}', 'An old man got killed, down where I fish. I had to go up to Leafhollow.'),
    say('Nell', 'Killed! Sit down. Eat something first, and then tell me.'),
    ['label', 'see'],
    say('Nell', "What's the matter with {dog}? He hasn't touched his dish."),
    say('{hero}', "He's not himself."),
    say('Nell', "He'd eat a smoked lakefish. I've never seen him say no to one of those."),
    ['goto', 'ask'],
    ['label', 'later'],
    say('Nell', 'You both look thin. {dog} used to get a smoked lakefish on Sundays. When did he last have one?'),
    ['label', 'ask'],
    say('Nell', "Ask Jasper at the inn, if you get up to Stillwater. He's always got a couple hanging. Tell him it's for me."),
    ['quest', 'q_wb_dog', 'fetch'],
  ],
  remind: [say('Nell', "Did you ask Jasper at the Stillwater inn about that fish? I don't know what else to give him.")],
  turnin: [
    say('{hero}', 'Here. Jasper says thank you for the shirt.'),
    say('Nell', 'Does it fit him? He never came back to try it on. Is that the fish?'),
    say('Nell', "He used to eat one of those in one bite. Let's see him do it now."),
    ['take', 'smoked_fish', 1],
    ['sfx', 'bite'],
    ['wait', 0.4],
    say('Nell', "There! That's my boy! There's nothing wrong with him."),
    ['if', 'ending.release', 'plain'],
    ['if', 'ending.union', 'union'],
    // (In the days when the two of them do not talk he does not talk here, either.)
    ['if', COLD, 'hush'],
    say('Oswin', "Thank you! That's applewood, isn't it? My landlady used to smoke them over applewood."),
    say('Nell', 'I need to sit down.'),
    ['face', 'player', 'down'], ['wait', 0.6],
    ['goto', 'thanks'],
    ['label', 'hush'],
    ['set', 'wb_dog.hushed'],
    ['wait', 0.8],
    ['label', 'thanks'],
    say('Nell', "Here, {hero}, take this. It's one of those heart fragments, like Hobb has. It was in with the beans."),
    ['goto', 'pay'],
    ['label', 'union'],
    say('{dog}', "That was good! Is there another one? What's that one?"),
    say('Nell', "That's my thumb. Here, {hero}, take this. It's one of those heart fragments, it was in with the beans."),
    ['goto', 'pay'],
    ['label', 'plain'],
    say('', '{dog} licks her hand, and then the floor.'),
    say('Nell', "Okay, okay. Here, {hero}, take this. It's one of those heart fragments, it was in with the beans."),
    ['label', 'pay'],
    ['give', 'fragment', 'q.wb_dog.reward', 'Nell'],
    ['quest', 'q_wb_dog', 'done'],
  ],
  tobin: [
    say('Jasper', "A whole smoked lakefish, for a dog? Who's asking?"),
    say('{hero}', 'Nell. In Willowbrook.'),
    say('Jasper', 'Oh, for Nell! She made me this shirt. Here, take the big one, and tell her thank you.'),
    ['give', 'item:smoked_fish', 'q.wb_dog.item'],
  ],
});

quest('willowbrook', 'q_wb_boat', 'A Plank for Corwin', 'Corwin', {
  timber: "Corwin in Willowbrook is building a boat for his brother Ned, and he's short one ironwood plank. He paid Burrlin for it three years ago. Ask Burrlin at the shop in Leafhollow.",
  done: 'Corwin got his ironwood plank. He paid you 60 crowns.',
}, {
  offer: [
    say('Corwin', "She's for my brother. Ned. He lost the last one, on the rocks, and he hasn't been on the water since."),
    say('{hero}', 'Did he ask you for a boat?'),
    say('Corwin', "No. He wouldn't ask. But all he does now is sit in the house, so I'm building it anyway."),
    say('Corwin', 'I just need one more plank, ironwood, for the keel. I paid Burrlin for it three years ago. He has the shop up in Leafhollow.'),
    say('Corwin', "If you're going up there, can you ask him where it is? I'll give you sixty for carrying it."),
    ['quest', 'q_wb_boat', 'timber'],
  ],
  remind: [say('Corwin', "Did you get to Leafhollow yet? I can't do anything more on the boat without that ironwood plank. The shop's still open, if you need something.")],
  turnin: [
    say('Corwin', "That's the one! Pip, come and look at this!"),
    ['take', 'ironwood', 1],
    say('{hero}', 'It was holding his cellar door open. He says you never came for it.'),
    say('Corwin', "He was supposed to send it! Well, it's here now, and it's a good one."),
    say('Corwin', "Here's your sixty. Can you grab that end? No, the other end."),
    ['give', 'crowns:60', 'q.wb_boat.reward'],
    ['set', 't.wb_boat_wet'],
    ['quest', 'q_wb_boat', 'done'],
  ],
  // The next time he comes by: the last nail.
  nail: [
    say('Corwin', "One more nail, and she's done. Pip, do you want to do it?"),
    say('Pip', "Can I? I've been practicing!"),
    say('Corwin', "You'll hit your thumb."),
    ['set', 'q.wb_boat.nail'],
    ['sfx', 'hit'], ['wait', 0.5], ['sfx', 'hit'], ['wait', 0.3], ['sfx', 'hit'], ['wait', 0.4],
    say('Pip', "Ow! It's in, though! Look! Ow."),
  ],
  burrlin: [
    say('Burrlin', "Corwin's plank? I cut that three years ago! He never came for it. It's holding my cellar door."),
    say('Burrlin', "I wrote to him about it twice. Take it, I'll find something else for the door."),
    ['give', 'item:ironwood', 'q.wb_boat.item'],
  ],
});
