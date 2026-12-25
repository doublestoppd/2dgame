// Generator for the townsfolk: looks, dialogue scripts, side quests and the
// roster used by content-src/maps/interiors.ts. Run after editing:
//   npx tsx content-src/towns/gen.ts
// It rewrites src/content/looks/towns.json, src/content/quests/quests.json,
// src/content/scripts/town_<settlement>.json, src/content/scripts/quest_<settlement>.json
// and content-src/towns/roster.ts. (The JSON files are plain data and may
// also be edited by hand; rerunning this overwrites them.)

import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

type Step = (string | number | [string, string][])[];
type Line = [cond: string | null, ...text: string[]];
interface Hook { when: string; run: string }
interface NpcSpec {
  name: string;
  look: Record<string, string>;
  /** Checked first, in order. */
  hooks?: Hook[];
  /** Shopkeepers only: hooks reachable through "Talk" (reminders). */
  talkHooks?: Hook[];
  shop?: string;
  /** State dependent chatter; first true condition wins, null = default. */
  lines: Line[];
}

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const townScripts: Record<string, Record<string, Step[]>> = {};
const questScripts: Record<string, Record<string, Step[]>> = {};
const quests: Record<string, { name: string; giver: string; stages: Record<string, string> }> = {};
const looks: Record<string, Record<string, string>> = {};
const roster: Record<string, Record<string, { name: string; look: string; script: string }>> = {};

const SKIN = { human: ['#e8b88a', '#c99670', '#f0c8a0', '#a8754f'], sylvan: ['#8fbf6a', '#7aa85a', '#a3c97a'], cairn: ['#99958b', '#8a867c', '#a8a39a'] } as const;
let skinN = 0;
function look(species: 'human' | 'sylvan' | 'cairn', coat: string, hair: string, hat = '', hatColor = ''): Record<string, string> {
  const skins = SKIN[species];
  const out: Record<string, string> = { species, skin: skins[skinN++ % skins.length]!, hair, coat, legs: species === 'cairn' ? '#41434a' : species === 'sylvan' ? '#5a4a2a' : '#3d3a4a' };
  if (hat) {
    out.hat = hat;
    out.hatColor = hatColor;
  }
  return out;
}

function chatter(name: string, lines: Line[]): Step[] {
  const out: Step[] = [];
  const bodies: Step[] = [];
  lines.forEach(([cond, ...text], i) => {
    const says = text.map((t): Step => ['say', name, t]);
    if (cond === null) out.push(...says, ['end']);
    else {
      out.push(['if', cond, `c${i}`]);
      bodies.push(['label', `c${i}`], ...says, ['end']);
    }
  });
  if (!lines.some((l) => l[0] === null)) out.push(['end']);
  return [...out, ...bodies];
}

function hookSteps(hooks: Hook[], prefix: string): { checks: Step[]; bodies: Step[] } {
  const checks: Step[] = [];
  const bodies: Step[] = [];
  hooks.forEach((h, i) => {
    checks.push(['if', h.when, `${prefix}${i}`]);
    bodies.push(['label', `${prefix}${i}`], ['run', h.run], ['end']);
  });
  return { checks, bodies };
}

function npc(town: string, map: string, key: string, spec: NpcSpec): void {
  const id = `town_${map}_${key}`;
  const lookId = `${map}_${key}`;
  looks[lookId] = spec.look;
  (roster[map] ??= {})[key] = { name: spec.name, look: lookId, script: id };
  const auto = hookSteps(spec.hooks ?? [], 'h');
  const talk = hookSteps(spec.talkHooks ?? [], 't');
  const steps: Step[] = [...auto.checks];
  if (spec.shop) {
    steps.push(['choice', `${spec.name}: What will it be?`, [['Buy', 'buy'], ['Talk', 'talk']]], ['label', 'buy'], ['shop', spec.shop], ['end'], ['label', 'talk']);
  }
  steps.push(...talk.checks, ...chatter(spec.name, spec.lines), ...auto.bodies, ...talk.bodies);
  (townScripts[town] ??= {})[id] = steps;
}

function quest(town: string, id: string, name: string, giver: string, stages: Record<string, string>, scripts: Record<string, Step[]>): void {
  quests[id] = { name, giver, stages };
  for (const [k, v] of Object.entries(scripts)) (questScripts[town] ??= {})[`quest_${id.slice(2)}_${k}`] = v;
}
const say = (who: string, text: string): Step => ['say', who, text];

// =====================================================================
// QUESTS
// =====================================================================
quest('willowbrook', 'q_wb_pie', 'Warm Pie for the Elder', 'Odette', {
  deliver: "Carry Odette's warm pie to Elder Maren in Willowbrook before it cools.",
  done: 'Elder Maren got her pie while it was still warm.',
}, {
  offer: [
    say('Odette', '{hero}! Just the legs I need. I baked a pie for Elder Maren and my knees say no to the hill.'),
    say('Odette', 'Carry it over while it is warm? She will see you right.'),
    ['give', 'item:warm_pie', 'q.wb_pie.item'],
    ['quest', 'q_wb_pie', 'deliver'],
  ],
  remind: [say('Odette', 'The pie, {hero}! Elder Maren, up the lane. Do not let {dog} near it.')],
  turnin: [
    say('Elder Maren', "Is that Odette's pie I smell? Bless her, and bless your legs."),
    ['take', 'warm_pie', 1],
    say('Elder Maren', 'Take this for the trouble. A village runs on small kindnesses.'),
    ['give', 'crowns:25', 'q.wb_pie.reward'],
    ['quest', 'q_wb_pie', 'done'],
  ],
});

quest('willowbrook', 'q_wb_lure', 'The Lucky Lure', 'Marta', {
  fish: 'Catch five fish in all, then visit Marta at the tackle shop in Willowbrook.',
  done: "Marta gave you her father's ring. The fish had better watch out.",
}, {
  offer: [
    say('Marta', 'You have had a rod in your hand since you could stand, {hero}. But have you got the patience?'),
    say('Marta', 'Land five fish, any water, any kind. Then come and show me a proper grin.'),
    ['quest', 'q_wb_lure', 'fish'],
  ],
  remind: [say('Marta', 'Five fish, {hero}. Wait for the tug, then strike. Not before!')],
  turnin: [
    say('Marta', 'Five! I can smell them on you. Ha!'),
    say('Marta', "This was my father's. It never did me any good behind a counter."),
    ['give', 'ring:angler', 'q.wb_lure.reward'],
    ['quest', 'q_wb_lure', 'done'],
  ],
});

quest('willowbrook', 'q_wb_dog', 'Old Dog, New Tricks', 'Nell', {
  fetch: 'Nell wants proof your dog is still a dog. Ask Tobin the trader at the Stillwater inn for smoked lakefish.',
  done: 'The dog ate the fish in one gulp. Then he said thank you. Nell is telling no one.',
}, {
  offer: [
    say('Nell', '{hero}, a word. I came by to water your herbs and {dog} was sat at the table.'),
    say('Nell', 'With your almanac open. He turned a page. With his nose. Then he SIGHED at it.'),
    say('Nell', 'He always loved the smoked lakefish from Stillwater. Bring some. If he says no to that, he is no dog.'),
    ['quest', 'q_wb_dog', 'fetch'],
  ],
  remind: [say('Nell', 'Smoked lakefish, from the inn at Stillwater. I will keep an eye on {dog}. Both eyes.')],
  turnin: [
    say('Nell', 'You have it? Hold it out. Go on.'),
    ['take', 'smoked_fish', 1],
    ['sfx', 'bite'],
    say('Nell', 'One gulp. Well. That is a dog all right.'),
    say('{dog}', 'Most kind. Thank you.'),
    say('Nell', '...'),
    say('Nell', 'I did not hear that. I am going to go on not hearing it. Here, I found this in your garden.'),
    ['give', 'fragment', 'q.wb_dog.reward'],
    ['quest', 'q_wb_dog', 'done'],
  ],
  tobin: [
    say('Tobin', 'Smoked lakefish? For a dog? Friend, that is the finest fish on the lake.'),
    say('Tobin', "...Nell of Willowbrook sent you. Say no more. I owe her for a winter's mending. No charge."),
    ['give', 'item:smoked_fish', 'q.wb_dog.item'],
  ],
});

quest('willowbrook', 'q_wb_boat', 'Keel Timber', 'Corwin', {
  timber: 'Corwin needs an ironwood plank for a keel. Ask Burrlin, the shopkeeper in Leafhollow.',
  done: "Corwin's new boat has a keel that will outlast us all.",
}, {
  offer: [
    say('Corwin', "See that hull? Best I ever shaped. And no keel, because the ironwood never came."),
    say('Corwin', 'The little leaf folk of Leafhollow grow it. Burrlin keeps their stores. Ask for one plank, I will pay well.'),
    ['quest', 'q_wb_boat', 'timber'],
  ],
  remind: [say('Corwin', 'One ironwood plank. Burrlin of Leafhollow, in the western woods.')],
  turnin: [
    say('Corwin', 'Ironwood! Feel the weight. That will hold in any storm.'),
    ['take', 'ironwood', 1],
    ['give', 'crowns:60', 'q.wb_boat.reward'],
    ['quest', 'q_wb_boat', 'done'],
  ],
  burrlin: [
    say('Burrlin', 'The boat maker asks for ironwood? We grew a plank for him three springs ago. No one came.'),
    say('Burrlin', 'Take it, tall one. Wood wants to be used.'),
    ['give', 'item:ironwood', 'q.wb_boat.item'],
  ],
});

quest('leafhollow', 'q_lh_seed', 'The Heartseed', 'Elder Thistlewane', {
  find: 'The Heartseed was hidden in the Mossy Hollow cave. Bring it to Elder Thistlewane in Leafhollow.',
  done: 'The Heartseed is planted. One day it will be a grove.',
}, {
  offer: [
    say('Elder Thistlewane', 'The sanctuary breathes again, tall one. Now we may plant.'),
    say('Elder Thistlewane', 'When the rot came we hid our Heartseed in the Mossy Hollow, a cave of green stone. We are too small to fetch it past the slimes.'),
    ['quest', 'q_lh_seed', 'find'],
  ],
  remind: [say('Elder Thistlewane', 'The Heartseed sleeps in the Mossy Hollow. It is warm to hold. You will know it.')],
  turnin: [
    say('Elder Thistlewane', 'Ahh. Still warm. Still dreaming.'),
    ['take', 'heartseed', 1],
    say('Elder Thistlewane', 'We will plant it where the gateway stood. Take these, with the thanks of every root.'),
    ['give', 'crowns:70', 'q.lh_seed.reward'],
    ['give', 'item:potion', 'q.lh_seed.reward2'],
    ['quest', 'q_lh_seed', 'done'],
  ],
});

quest('leafhollow', 'q_lh_burrow', 'The Thing in the Burrow', 'Burrlin', {
  hunt: "Something in the Rootmaw Burrow cave eats Leafhollow's stores. Defeat it, then tell Burrlin.",
  done: 'The Rootmaw is gone and the cellar is full again.',
}, {
  offer: [
    say('Burrlin', 'Before you buy, tall one. Our winter nuts go missing. Roots come up through the cellar floor at night.'),
    say('Burrlin', 'A Rootmaw has grown fat in the burrow cave. We are seedlings beside it. You carry a wand.'),
    ['quest', 'q_lh_burrow', 'hunt'],
  ],
  remind: [say('Burrlin', 'The Rootmaw, in its burrow. It spits before it bites. Watch for the shiver.')],
  turnin: [
    say('Burrlin', 'The floor is quiet. You pulled the weed out whole!'),
    ['give', 'crowns:80', 'q.lh_burrow.reward'],
    ['give', 'item:potion', 'q.lh_burrow.reward2'],
    ['quest', 'q_lh_burrow', 'done'],
  ],
});

quest('stillwater', 'q_sw_catch', 'The Big One', 'Old Garrow', {
  fish: 'Catch a Mirror Carp in the lake waters around Stillwater, then see Old Garrow.',
  done: 'Old Garrow has seen a Mirror Carp at last. He cried a bit.',
}, {
  offer: [
    say('Old Garrow', 'Forty years on this lake. Forty! And never once a Mirror Carp on my line.'),
    say('Old Garrow', 'You have young wrists. Catch one from the lake and let me look at it. I will make it worth your while.'),
    ['quest', 'q_sw_catch', 'fish'],
  ],
  remind: [say('Old Garrow', 'A Mirror Carp. Lake water only. They like the deep, cold side.')],
  turnin: [
    say('Old Garrow', 'You... is that... the scales, like a looking glass!'),
    say('Old Garrow', 'Forty years. Here. My mending ring. The fishmongers pay more when they see it.'),
    ['give', 'ring:netmender', 'q.sw_catch.reward'],
    ['quest', 'q_sw_catch', 'done'],
  ],
});

quest('stillwater', 'q_sw_letter', 'A Letter Upriver', 'Brisa', {
  deliver: "Carry Brisa's letter to Warden Brakka in the hall of Stonehaven, in the mountains.",
  done: 'Stonehaven and Stillwater are trading again.',
}, {
  offer: [
    say('Brisa', 'You look like someone going places. Going north, ever?'),
    say('Brisa', 'Stonehaven owes this inn for forty barrels and the road has been too wild for a runner. Take my letter to Warden Brakka.'),
    ['give', 'item:letter_brakka', 'q.sw_letter.item'],
    ['quest', 'q_sw_letter', 'deliver'],
  ],
  remind: [say('Brisa', 'Warden Brakka. Stonehaven hall. Big, grey, does not smile. You cannot miss her.')],
  turnin: [
    say('Warden Brakka', 'A letter. From the lake inn.'),
    ['take', 'letter_brakka', 1],
    say('Warden Brakka', 'Forty barrels. Yes. A debt is a stone in the boot. We pay. And the runner is paid.'),
    ['give', 'crowns:80', 'q.sw_letter.reward'],
    ['quest', 'q_sw_letter', 'done'],
  ],
});

quest('stillwater', 'q_sw_festival', 'Lanterns on the Lake', 'Lisbet', {
  invite: 'Bring festival invitations to Elder Maren in Willowbrook and Elder Thistlewane in Leafhollow, then return to Lisbet in Stillwater.',
  done: 'Both elders are coming. Stillwater will float a thousand lanterns.',
}, {
  offer: [
    say('Lisbet', 'The lake is clear! You can see the palace roofs down there again. We are holding the lantern festival, first in nine years.'),
    say('Lisbet', 'Two invitations. Elder Maren of Willowbrook, Elder Thistlewane of Leafhollow. Will you carry them?'),
    ['give', 'item:invite:2', 'q.sw_festival.item'],
    ['quest', 'q_sw_festival', 'invite'],
  ],
  remind: [say('Lisbet', 'Elder Maren in Willowbrook. Elder Thistlewane in Leafhollow. Then back to me!')],
  turnin: [
    say('Lisbet', 'Both of them? Coming here? Oh, we need more lanterns.'),
    say('Lisbet', 'This washed up when the water cleared. It ought to go to someone who earned it.'),
    ['give', 'fragment', 'q.sw_festival.reward'],
    ['quest', 'q_sw_festival', 'done'],
  ],
  maren: [
    say('Elder Maren', 'The Stillwater lanterns? I danced at the last one. I had both my knees then.'),
    ['take', 'invite', 1],
    ['set', 'q.sw_festival.maren'],
    say('Elder Maren', 'Tell them Willowbrook is coming, knees or no knees.'),
  ],
  thistle: [
    say('Elder Thistlewane', 'Lights on water. We have heard of this. The tall folk plant fire and it does not burn.'),
    ['take', 'invite', 1],
    ['set', 'q.sw_festival.thistle'],
    say('Elder Thistlewane', 'We will come. We will bring seeds for the lake shore.'),
  ],
});

quest('stonehaven', 'q_sh_ore', 'Starmetal', 'Dorrum', {
  find: "Dorrum's starmetal ore was lost in the Echo Pit cave. Bring it to the Stonehaven forge.",
  done: 'Dorrum has his starmetal. The forge rings day and night.',
}, {
  offer: [
    say('Dorrum', 'Need a strong back. Yours will do.'),
    say('Dorrum', 'Starmetal. Fell from the sky in my grandfather time. My cart tipped at the Echo Pit. Ore went down. Bats came up.'),
    say('Dorrum', 'Bring it. I pay.'),
    ['quest', 'q_sh_ore', 'find'],
  ],
  remind: [say('Dorrum', 'Echo Pit. Starmetal. Mind the edges.')],
  turnin: [
    say('Dorrum', 'Hm. Heavy. Cold. Good.'),
    ['take', 'starmetal', 1],
    say('Dorrum', 'Stone remembers. So does Dorrum.'),
    ['give', 'crowns:120', 'q.sh_ore.reward'],
    ['quest', 'q_sh_ore', 'done'],
  ],
});

quest('stonehaven', 'q_sh_warden', 'The Den Above', 'Warden Brakka', {
  hunt: 'A Cragback has made its den in a cave near Stonehaven. Defeat it and report to Warden Brakka.',
  done: 'The Cragback is rubble. The high paths are open.',
}, {
  offer: [
    say('Warden Brakka', 'You. Wand carrier. Work for you.'),
    say('Warden Brakka', 'A Cragback dens in the cave above the pass. Three miners hurt. It is shell all over. Strike after it slams, not before.'),
    ['quest', 'q_sh_warden', 'hunt'],
  ],
  remind: [say('Warden Brakka', 'The Cragback. After the slam it tires. Then hit.')],
  turnin: [
    say('Warden Brakka', 'The den is silent. Good work. Stonehaven pays its debts.'),
    ['give', 'crowns:150', 'q.sh_warden.reward'],
    ['quest', 'q_sh_warden', 'done'],
  ],
});

quest('stonehaven', 'q_sh_stove', 'Warm Iron', 'Dorrum', {
  deliver: "Carry Dorrum's stove plate to Hilde at the Frostwick inn, in the snowy north.",
  done: 'The Frostwick inn has a stove that could melt a glacier.',
}, {
  offer: [
    say('Dorrum', 'Mines are open. First iron out in a year. Look.'),
    say('Dorrum', 'Stove plate. For Hilde, Frostwick inn. Her old one cracked. She fed my crew one hard winter. Take it to her.'),
    ['give', 'item:stove_plate', 'q.sh_stove.item'],
    ['quest', 'q_sh_stove', 'deliver'],
  ],
  remind: [say('Dorrum', 'Stove plate. Hilde. Frostwick inn. Go.')],
  turnin: [
    say('Hilde', 'What have you got there, love? That is never... Dorrum made this? The old rock remembered!'),
    ['take', 'stove_plate', 1],
    say('Hilde', 'We will be warm to the rafters. Here, a traveler left this and never came back for it. It suits you.'),
    ['give', 'ring:recovery', 'q.sh_stove.reward'],
    ['quest', 'q_sh_stove', 'done'],
  ],
});

quest('frostwick', 'q_fw_apprentice', 'The Apprentice', 'Old Brannoch', {
  deliver: 'Old Brannoch kept a letter Oswin never sent. Carry it to Sage Halvenne in Sunwell, in the desert.',
  done: 'Halvenne read the letter. She knows who walks beside you.',
}, {
  offer: [
    say('Old Brannoch', 'Sit, sit. That wand. I know that wand. Oswin wintered here, years back. Talked all night, paid in stories.'),
    say('Old Brannoch', 'He left a letter for his apprentice and never sent it. Too proud. Halvenne, she is a sage in Sunwell now.'),
    say('Old Brannoch', 'Funny thing. Your dog keeps looking at the envelope. Take it to her, will you?'),
    ['give', 'item:oswin_letter', 'q.fw_apprentice.item'],
    ['quest', 'q_fw_apprentice', 'deliver'],
  ],
  remind: [say('Old Brannoch', "Sage Halvenne, in Sunwell. And tell her the old fool was sorry. That was in the letter, I'd bet my boots.")],
  turnin: [
    say('Sage Halvenne', 'A letter. This hand... I have not seen this hand in eleven years.'),
    ['take', 'oswin_letter', 1],
    say('Sage Halvenne', '(She reads for a long time.)'),
    say('Sage Halvenne', 'He says he was wrong to send me away. He says he was afraid I would be better than him.'),
    say('Sage Halvenne', 'And your dog will not meet my eye. Master. I know it is you. I know what you did.'),
    say('{dog}', '...Halvenne. You look well. I am... I am sorry.'),
    say('Sage Halvenne', 'There is a kind dog in there too. Do not forget him. Either of you. Take this, {hero}. Look after them both.'),
    ['give', 'fragment', 'q.fw_apprentice.reward'],
    ['quest', 'q_fw_apprentice', 'done'],
  ],
});

quest('frostwick', 'q_fw_ice', 'Through the Ice', 'Sunniva', {
  fish: 'Catch a Frost Pike in the cold northern waters, then see Sunniva in Frostwick.',
  done: 'Sunniva smoked the pike. The whole village ate.',
}, {
  offer: [
    say('Sunniva', 'Come in, shut the door, you are letting the warm out. You fish? Good.'),
    say('Sunniva', 'The Frost Pike are running under the ice and my hands are too stiff this year. Catch one in our northern water and supper is on me.'),
    ['quest', 'q_fw_ice', 'fish'],
  ],
  remind: [say('Sunniva', 'Frost Pike. Northern water. They bite slow and hard.')],
  turnin: [
    say('Sunniva', 'Look at the teeth on that! Oh, you beauty.'),
    say('Sunniva', 'Supper, as promised. And something for the road.'),
    ['give', 'crowns:100', 'q.fw_ice.reward'],
    ['give', 'item:tonic_gold', 'q.fw_ice.reward2'],
    ['quest', 'q_fw_ice', 'done'],
  ],
});

quest('sunwell', 'q_su_scarab', 'The Glass Scarab', 'Zafira', {
  hunt: 'A glass scarab in the Glass Warren cave raids the caravans. Defeat it, then tell Zafira in Sunwell.',
  done: 'The caravans pass the Glass Warren singing.',
}, {
  offer: [
    say('Zafira', 'Traveler, a moment before the buying. May your shade be long.'),
    say('Zafira', 'A scarab of living glass nests in the Glass Warren. It turns wand bolts back on the sender and eats my caravans. Two hundred crowns to the one who breaks it.'),
    ['quest', 'q_su_scarab', 'hunt'],
  ],
  remind: [say('Zafira', 'The glass scarab. Bolts bounce from it, so step close and strike. Two hundred crowns.')],
  turnin: [
    say('Zafira', 'Broken? Truly? The sun has sent us a friend.'),
    ['give', 'crowns:200', 'q.su_scarab.reward'],
    ['quest', 'q_su_scarab', 'done'],
  ],
});

quest('sunwell', 'q_su_well', 'Sweet Water', 'Nadim', {
  fetch: 'Nadim needs a reed filter for the well. Ask Sedge, the shopkeeper in Reedbank, in the western marsh.',
  done: 'The well of Sunwell runs sweet again.',
}, {
  offer: [
    say('Nadim', 'The citadel sleeps and the sand has stopped humming. But taste the well. Bitter still.'),
    say('Nadim', 'The marsh folk of Reedbank weave filters from reeds. Sedge sells them. One would make this water sweet as morning.'),
    ['quest', 'q_su_well', 'fetch'],
  ],
  remind: [say('Nadim', 'A reed filter, from Sedge of Reedbank. The well waits, and so do the goats.')],
  turnin: [
    say('Nadim', 'So light! And it smells of rain.'),
    ['take', 'reed_filter', 1],
    say('Nadim', 'There. Drink. Sweet! The well gave this up when I cleaned it. A gift for a gift.'),
    ['give', 'fragment', 'q.su_well.reward'],
    ['quest', 'q_su_well', 'done'],
  ],
  sedge: [
    say('Sedge', 'A filter for the sand folk? Hush, yes, we have one. Woven at low moon, so it will hold.'),
    say('Sedge', 'No coin. Water is owed to everyone.'),
    ['give', 'item:reed_filter', 'q.su_well.item'],
  ],
});

quest('reedbank', 'q_rb_remedy', 'Marsh Fever', 'Elder Wenna', {
  find: 'Find a Frostcap mushroom in the Frostcap Grotto, an ice cave, and bring it to Elder Wenna in Reedbank.',
  done: 'The fever broke. Reedbank sleeps easy.',
}, {
  offer: [
    say('Elder Wenna', 'Hush now. Step soft. Half the village has the marsh fever.'),
    say('Elder Wenna', 'The old cure is Frostcap, a white mushroom that grows only in the ice grotto. None of us can make the walk. Would you?'),
    ['quest', 'q_rb_remedy', 'find'],
  ],
  remind: [say('Elder Wenna', 'Frostcap. White as a drowned moon. In the ice grotto. Mind the lights on your way.')],
  turnin: [
    say('Elder Wenna', 'Cold as the grave and twice as useful. This will do. This will do!'),
    ['take', 'frostcap', 1],
    say('Elder Wenna', 'My mother wore this against the bad water. The marsh will not bite you now.'),
    ['give', 'ring:antidote', 'q.rb_remedy.reward'],
    ['quest', 'q_rb_remedy', 'done'],
  ],
});

quest('reedbank', 'q_rb_shadows', 'Two Shadows', 'Odalie', {
  find: 'Odalie saw two shadows behind your dog. Bring her the Soul Lantern from the Whisper Vault cave.',
  done: 'By lantern light the dog casts two shadows, side by side. Odalie says they are learning to share.',
}, {
  offer: [
    say('Odalie', 'Stop. Stand in the lamp light. Not you. The dog.'),
    say('Odalie', 'Two shadows. I keep the graves here, I know what that means. Someone is in there who should have moved on.'),
    say('Odalie', 'My lamp is too weak to see them clear. There is a Soul Lantern in the Whisper Vault. Bring it and I will tell you what I see.'),
    ['quest', 'q_rb_shadows', 'find'],
  ],
  remind: [say('Odalie', 'The Soul Lantern. Whisper Vault. Do not listen to the walls in there.')],
  turnin: [
    say('Odalie', 'Set it down. Now hush.'),
    ['take', 'soul_lantern', 1],
    ['fx', 'flash'],
    say('Odalie', 'There. An old man, holding on with both hands. And a dog, not pushed out. Curled up beside him. Waiting.'),
    say('{dog}', 'He is... still here? I thought I had... oh. Oh, good boy. Good boy.'),
    say('Odalie', 'They can stay tangled or be parted. That is not mine to choose, wand carrier. It will be yours. Take these for the road.'),
    ['give', 'crowns:150', 'q.rb_shadows.reward'],
    ['give', 'item:tonic_gold', 'q.rb_shadows.reward2'],
    ['quest', 'q_rb_shadows', 'done'],
  ],
});

quest('emberstead', 'q_em_eel', 'Cinder Eel', 'Old Tavin', {
  fish: 'Catch a Cinder Eel in the hot pools near Emberstead, then see Old Tavin.',
  done: 'Old Tavin ate the Cinder Eel raw and lived. Again.',
}, {
  offer: [
    say('Old Tavin', 'HA! A fisher! You can always tell. The squint.'),
    say('Old Tavin', 'Ever fished a hot pool? Cinder Eel. Cooks itself on the way up! Bring me one and I will pay like a king.'),
    ['quest', 'q_em_eel', 'fish'],
  ],
  remind: [say('Old Tavin', 'Cinder Eel! Hot pools! Do not hold it by the tail! HA!')],
  turnin: [
    say('Old Tavin', 'THAT is an eel! Still smoking! HA HA!'),
    ['give', 'crowns:250', 'q.em_eel.reward'],
    ['quest', 'q_em_eel', 'done'],
  ],
});

quest('emberstead', 'q_em_quench', 'The Quench', 'Forgemaster Valka', {
  fetch: 'Valka needs a glacier shard to quench her best blade. Ask Yorick, the shopkeeper in Frostwick.',
  done: "Valka's blade sang when it hit the ice. It hangs over the forge door.",
}, {
  offer: [
    say('Forgemaster Valka', 'You! Stand there. Hold nothing. Touch nothing.'),
    say('Forgemaster Valka', 'Best blade of my life on that anvil and no water cold enough to quench it. I need glacier ice. The kind that will not melt. Frostwick has it. Yorick hoards it.'),
    ['quest', 'q_em_quench', 'fetch'],
  ],
  remind: [say('Forgemaster Valka', 'Glacier shard! Yorick! Frostwick! Why are you still here?')],
  turnin: [
    say('Forgemaster Valka', 'Give it here. Stand back. FURTHER back.'),
    ['take', 'glacier_shard', 1],
    ['sfx', 'freeze'],
    ['fx', 'flash'],
    say('Forgemaster Valka', 'Hear that? It SANG. Ha! Take this. Found it in the slag. Too pretty to melt.'),
    ['give', 'fragment', 'q.em_quench.reward'],
    ['quest', 'q_em_quench', 'done'],
  ],
  yorick: [
    say('Yorick', 'A glacier shard? For the fire folk? Ho! Sit by the stove while I dig one out.'),
    say('Yorick', 'There. Cut from the old ice. It will still be cold when your grandchildren are grey.'),
    ['give', 'item:glacier_shard', 'q.em_quench.item'],
  ],
});

// Standard hook sets.
const giver = (q: string, extra = ''): Hook[] => [{ when: `!quest:${q}${extra ? `,${extra}` : ''}`, run: `quest_${q.slice(2)}_offer` }];
const R = (q: string, part: string): string => `quest_${q.slice(2)}_${part}`;

// =====================================================================
// WILLOWBROOK - plain, warm fisher folk
// =====================================================================
npc('willowbrook', 'wb_home', 'nell', {
  name: 'Nell', look: look('human', '#a04a5a', '#8a8a8a'),
  hooks: [
    { when: 'quest:q_wb_dog=fetch,item:smoked_fish', run: R('q_wb_dog', 'turnin') },
    { when: 'quest:q_wb_dog=fetch', run: R('q_wb_dog', 'remind') },
    { when: 'is:wand,!quest:q_wb_dog', run: R('q_wb_dog', 'offer') },
  ],
  lines: [
    ['is:finale', 'Eight of those lights gone out of the sky, they say. And you did it, between fishing trips. Your mother would burst.'],
    ['tiers>=2', 'I kept the fire in for you. {dog} looks tired, {hero}. Older than he is. Let him sleep by the hearth a while.'],
    ['tiers>=1', 'Back again! The bed is aired. They say the woods and the lake are both quieter. Your doing, I hear.'],
    ['is:wand', 'Strange lights over the water and you come home with a stick that hums. Rest first. Trouble keeps.'],
    [null, 'Morning, {hero}. I let myself in to water the herbs. The fish are jumping today, so they tell me.'],
  ],
});
npc('willowbrook', 'wb_elder', 'maren', {
  name: 'Elder Maren', look: look('human', '#6a4a7a', '#d8d8d8'),
  hooks: [
    { when: 'quest:q_wb_pie=deliver,item:warm_pie', run: R('q_wb_pie', 'turnin') },
    { when: 'quest:q_sw_festival=invite,!q.sw_festival.maren', run: R('q_sw_festival', 'maren') },
  ],
  lines: [
    ['is:finale', 'Every gateway shut. Then the last door is the first one, child. Where it all began, by your fishing spot.'],
    ['tiers>=3', 'Six lights out. My grandmother told of the Aetherians as a bedtime tale. I wish now I had listened harder.'],
    ['tiers>=1', 'The woods and the lake are mending. Go north next, to the mountains and the snow. Two more lights burn there.'],
    ['is:wand', 'A wizard dead on our shore and a wand in a fisher hand. Two lights burn nearest, {hero}: one in the western woods, one under the eastern lake. Start with either.'],
    [null, 'Good day, {hero}. A calm sea and a full net to you. Is that dog of yours behaving?'],
  ],
});
npc('willowbrook', 'wb_store', 'hobb', {
  name: 'Hobb', look: look('human', '#c4963e', '#6b4226', 'cap', '#7a3d3d'), shop: 'wb_store',
  lines: [
    ['tiers>=2', 'Traders are back on the roads thanks to you. I can finally get salt again. Salt! I nearly wept.'],
    ['tiers>=1', 'Folk say one of those sky lights went out. Whatever you are doing, {hero}, keep doing it.'],
    [null, 'Tonics, bait, and one odd heart shaped stone I found on the beach. Everything a fisher needs.'],
  ],
});
npc('willowbrook', 'wb_store', 'dell', {
  name: 'Dell', look: look('human', '#5a7a4a', '#1f1a24'),
  lines: [
    ['is:finale', 'When this is over I am buying you a drink. And {dog} a bone the size of my arm.'],
    ['restored.d02', 'My cousin in Stillwater says you can see the bottom of the lake again. Never thought I would miss looking at mud.'],
    ['is:wand', 'I saw that purple crack in the sky from my boat. Rowed home so fast I left my nets.'],
    [null, 'Hobb has been out of salt for a month. A month! How is a man to cure a fish?'],
  ],
});
npc('willowbrook', 'wb_tackle', 'marta', {
  name: 'Marta', look: look('human', '#3d5a8c', '#8a8a8a', 'straw', '#d8c690'), shop: 'wb_tackle',
  hooks: [
    { when: 'quest:q_wb_lure=fish,fish_caught>=5', run: R('q_wb_lure', 'turnin') },
    ...giver('q_wb_lure'),
  ],
  talkHooks: [{ when: 'quest:q_wb_lure=fish', run: R('q_wb_lure', 'remind') }],
  lines: [
    ['restored.d02', 'They say the lake carp are biting again out east. Lake fish fight harder than river fish. Bring good bait.'],
    ['tiers>=2', 'Every water has its own fish, {hero}. Marsh, snow melt, even the hot pools down south. Try them all.'],
    [null, 'Wait for the tug. Strike on the tug. Too early and the water goes still. That is all there is to it, and it takes a lifetime.'],
  ],
});
npc('willowbrook', 'wb_boatshop', 'corwin', {
  name: 'Corwin', look: look('human', '#8c5a3d', '#3b2a20'), shop: 'wb_boatshop',
  hooks: [
    { when: 'quest:q_wb_boat=timber,item:ironwood', run: R('q_wb_boat', 'turnin') },
    ...giver('q_wb_boat'),
  ],
  talkHooks: [{ when: 'quest:q_wb_boat=timber', run: R('q_wb_boat', 'remind') }],
  lines: [
    ['quest:q_wb_boat=done', 'She floats like a leaf and steers like a thought. Best keel on the coast, thanks to you.'],
    ['tiers>=1', 'Sea is calmer since those lights started going out. Good weather for a launch.'],
    [null, 'A boat is a promise you make to the water. Keep it tight and it keeps you dry.'],
  ],
});
npc('willowbrook', 'wb_boatshop', 'pip', {
  name: 'Pip', look: look('human', '#d08a4a', '#a0522d'),
  lines: [
    ['tiers>=2', 'Corwin says when I am bigger I can build my own boat. I am going to name it after {dog}.'],
    ['is:wand', 'Is that a real wand? Can it do fish? Make a fish! ...Please?'],
    [null, 'I am not allowed to touch the saw. Or the big chisel. Or the tar. I am allowed to sweep.'],
  ],
});
npc('willowbrook', 'wb_house1', 'odette', {
  name: 'Odette', look: look('human', '#a04a5a', '#c9a24e'),
  hooks: [
    { when: 'quest:q_wb_pie=deliver', run: R('q_wb_pie', 'remind') },
    ...giver('q_wb_pie'),
  ],
  lines: [
    ['is:finale', 'I am baking for when you come back, {hero}. So you had better come back.'],
    ['tiers>=1', 'You are thinner. Adventuring is no excuse to skip meals. Sit. Eat.'],
    [null, 'Maren said it was the best pie in years. Mind you, she says that every year.'],
  ],
});
npc('willowbrook', 'wb_house1', 'tam', {
  name: 'Tam', look: look('human', '#d08a4a', '#6b4226'),
  lines: [
    ['tiers>=3', '{dog} looked at me funny. Like grandpa does when he forgets my name. Is he all right?'],
    ['is:wand', '{dog} talks now! I heard him! Gran says I made it up. I did NOT make it up.'],
    [null, 'Can {dog} come out and play? He is the best at fetch. He never gives the stick back.'],
  ],
});

// =====================================================================
// LEAFHOLLOW - sylvans: "we", root and leaf sayings, "tall one"
// =====================================================================
npc('leafhollow', 'lh_elder', 'thistlewane', {
  name: 'Elder Thistlewane', look: look('sylvan', '#6a8a4a', '#e6d5a1'),
  hooks: [
    { when: 'quest:q_sw_festival=invite,!q.sw_festival.thistle', run: R('q_sw_festival', 'thistle') },
    { when: 'quest:q_lh_seed=find,item:heartseed', run: R('q_lh_seed', 'turnin') },
    { when: 'quest:q_lh_seed=find', run: R('q_lh_seed', 'remind') },
    { when: 'restored.d01,!quest:q_lh_seed', run: R('q_lh_seed', 'offer') },
  ],
  lines: [
    ['is:finale', 'All eight wounds are closed. The forest feels it, root to crown. Go gently to the last one, tall one.'],
    ['quest:q_lh_seed=done', 'The Heartseed has put down its first root. We sing to it at dusk. You are welcome to listen.'],
    ['restored.d01', 'The sanctuary breathes. The sap runs clean. We do not forget, tall one. Trees never do.'],
    [null, 'The old sanctuary to the east is sick. A wound hangs open in it and things crawl out. We are small. We can only watch the leaves turn black.'],
  ],
});
npc('leafhollow', 'lh_shop', 'burrlin', {
  name: 'Burrlin', look: look('sylvan', '#a7bd72', '#37694a'), shop: 'lh_shop',
  hooks: [
    { when: 'quest:q_wb_boat=timber,!q.wb_boat.item', run: R('q_wb_boat', 'burrlin') },
    { when: 'quest:q_lh_burrow=hunt,cave_02.boss', run: R('q_lh_burrow', 'turnin') },
    ...giver('q_lh_burrow'),
  ],
  talkHooks: [{ when: 'quest:q_lh_burrow=hunt', run: R('q_lh_burrow', 'remind') }],
  lines: [
    ['restored.d01', 'Good growing weather since the sanctuary healed. We have more than we can store. Buy, buy!'],
    [null, 'We trade in what the forest spares. It spares less, these days. The black leaves spread from the east.'],
  ],
});
npc('leafhollow', 'lh_house1', 'fernie', {
  name: 'Fernie', look: look('sylvan', '#c9d97a', '#5a8a3a'),
  lines: [
    ['tiers>=2', 'We heard you climbed a mountain. And a tower! We have never been higher than a toadstool.'],
    ['restored.d01', 'The fireflies came back! We counted them. We ran out of numbers.'],
    [null, 'Mosswick says we must not go east. The thorns there walk about. Thorns should not walk about.'],
  ],
});
npc('leafhollow', 'lh_house1', 'mosswick', {
  name: 'Old Mosswick', look: look('sylvan', '#6a7a4a', '#d8d8c0'),
  lines: [
    ['tiers>=3', 'Your hound smells of two seasons at once, tall one. Spring and late autumn. We have not smelled that before.'],
    ['restored.d01', 'We were a sapling when the Aetherians sealed that place. It is good to see it sleep again.'],
    [null, 'The sanctuary was a garden once. The builders left and the garden kept growing. Fire is the only thing those roots respect.'],
  ],
});

// =====================================================================
// STILLWATER - brisk lake traders: prices, deals, "friend"
// =====================================================================
npc('stillwater', 'sw_inn', 'brisa', {
  name: 'Brisa', look: look('human', '#3d7a8c', '#c9a24e'),
  hooks: [
    { when: 'quest:q_sw_letter=deliver', run: R('q_sw_letter', 'remind') },
    ...giver('q_sw_letter'),
  ],
  lines: [
    ['quest:q_sw_letter=done,restored.d02', 'Stonehaven paid up and the lake is clear. Best season in ten years, friend. The fire is free for you, always.'],
    ['restored.d02', 'Full house every night since the water cleared. Rest by the fire, friend. On the house.'],
    [null, 'Rooms are cheap because the lake stinks. Something foul is coming up from the old palace. Warm yourself at the fire, at least.'],
  ],
});
npc('stillwater', 'sw_inn', 'tobin', {
  name: 'Tobin', look: look('human', '#7a5a3d', '#3b2a20', 'cap', '#3d5a8c'),
  hooks: [{ when: 'quest:q_wb_dog=fetch,!q.wb_dog.item', run: R('q_wb_dog', 'tobin') }],
  lines: [
    ['tiers>=3', 'I trade in the desert now. Glass, dates, bad jokes. Sunwell pays double for lake salt.'],
    ['restored.d02', 'Clear water, clean fish, fair prices. I could kiss you, friend. I will not. But I could.'],
    [null, 'Buy low, sell high, and never eat the fish from the east shore. That last one is free advice.'],
  ],
});
npc('stillwater', 'sw_shop', 'quill', {
  name: 'Quill', look: look('human', '#c4963e', '#1f1a24', 'cap', '#3d7a8c'), shop: 'sw_shop',
  lines: [
    ['tiers>=2', 'Word travels on water, friend. They know your name in three villages. That is worth more than crowns. Not at my counter, mind.'],
    ['restored.d02', 'Stock is up, prices are fair, and I will deny I ever said that.'],
    [null, 'Everything has a price, friend. Today the price is high, because the boats will not go out on that water.'],
  ],
});
npc('stillwater', 'sw_house1', 'garrow', {
  name: 'Old Garrow', look: look('human', '#3d5a8c', '#d8d8d8', 'straw', '#d8c690'),
  hooks: [
    { when: 'quest:q_sw_catch=fish,fish.mirror_carp', run: R('q_sw_catch', 'turnin') },
    { when: 'quest:q_sw_catch=fish', run: R('q_sw_catch', 'remind') },
    ...giver('q_sw_catch'),
  ],
  lines: [
    ['restored.d02', 'I saw the palace towers through the water this morning. First time since I was a boy. The carp swim in and out of the windows.'],
    [null, 'A Mirror Carp. I can die happy. Not soon, mind. I have bait left.'],
  ],
});
npc('stillwater', 'sw_house1', 'lisbet', {
  name: 'Lisbet', look: look('human', '#a04a5a', '#6b4226'),
  hooks: [
    { when: 'quest:q_sw_festival=invite,q.sw_festival.maren,q.sw_festival.thistle', run: R('q_sw_festival', 'turnin') },
    { when: 'quest:q_sw_festival=invite', run: R('q_sw_festival', 'remind') },
    { when: 'restored.d02,!quest:q_sw_festival', run: R('q_sw_festival', 'offer') },
  ],
  lines: [
    ['quest:q_sw_festival=done', 'A thousand lanterns, friend. I am making one shaped like a dog.'],
    [null, 'Grandfather talks of a lantern festival on the lake. We have not held one since the water went dark. Nobody wants to float a light on that.'],
  ],
});

// =====================================================================
// STONEHAVEN - cairnfolk: short sentences, stone sayings
// =====================================================================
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
    ['is:finale', 'Eight shut. One left. Hit it hard. Hit it once.'],
    ['restored.d03', 'Ore comes up clean. Hammer has work. Good.'],
    [null, 'Mines are shut. Things in the deep move the carts by themselves. No ore. Cold forge. Bad.'],
  ],
});
npc('stonehaven', 'sh_shop', 'kessa', {
  name: 'Kessa', look: look('cairn', '#7a5a3d', '#41434a'), shop: 'sh_shop',
  lines: [
    ['restored.d03', 'Mines open. Shelves full. Prices same. Stone does not haggle.'],
    [null, 'Not much stock. Miners will not go down. I do not blame them. I sell what is left.'],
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
    ['tiers>=3', 'You closed the mine rift. And others. Stonehaven carves names of friends in the hall wall. Yours is there. Low down. You are short.'],
    ['restored.d03', 'The deep is quiet. The carts stay where they are put. You have the thanks of the hall.'],
    [null, 'I am Warden here. The Forgotten Mines to the east are closed by my order. Something opened a door down there. Not ours.'],
  ],
});
npc('stonehaven', 'sh_hall', 'olm', {
  name: 'Olm', look: look('cairn', '#6a6a4a', '#55534a'),
  lines: [
    ['tiers>=3', 'I carve the records. The old slabs say the Aetherians broke another world and locked the door on it. A hard thing to read. Harder to carve.'],
    ['restored.d03', 'Written today: mines open. Written below: by a fisher. The stone did not believe me. I carved it anyway.'],
    [null, 'Slow rain wears the mountain. That is our saying. It means be patient. It also means fix the roof.'],
  ],
});

// =====================================================================
// FROSTWICK - cosy northern cabins: hospitality and stories
// =====================================================================
npc('frostwick', 'fw_inn', 'hilde', {
  name: 'Hilde', look: look('human', '#a04a5a', '#e8e8e8'),
  hooks: [{ when: 'quest:q_sh_stove=deliver,item:stove_plate', run: R('q_sh_stove', 'turnin') }],
  lines: [
    ['quest:q_sh_stove=done', 'Feel that stove, love! Dorrum iron. You could dry a bear on it. Sit as long as you like.'],
    ['restored.d04', 'The tower has stopped its whispering and I slept eight hours. Eight! Soup is on, love. Sit by the fire.'],
    [null, 'In you come, love, out of that wind. The tower up the hill whispers all night and nobody sleeps. The fire is yours. Sit.'],
  ],
});
npc('frostwick', 'fw_inn', 'brannoch', {
  name: 'Old Brannoch', look: look('human', '#4a5a7a', '#d8d8d8', 'hood', '#4a5a7a'),
  hooks: [
    { when: 'quest:q_fw_apprentice=deliver', run: R('q_fw_apprentice', 'remind') },
    { when: 'is:wand,!quest:q_fw_apprentice', run: R('q_fw_apprentice', 'offer') },
  ],
  lines: [
    ['quest:q_fw_apprentice=done', 'So she forgave him. Well. That is a better ending than most of my stories get.'],
    ['restored.d04', 'Now here is a story: a fisher walks up a whispering tower and it shuts up. I shall tell that one for years.'],
    [null, 'Pull up a stool. I have a story for every stone in this hearth, and there are forty stones.'],
  ],
});
npc('frostwick', 'fw_shop', 'yorick', {
  name: 'Yorick', look: look('human', '#7a5a3d', '#a0522d', 'cap', '#a04a5a'), shop: 'fw_shop',
  hooks: [{ when: 'quest:q_em_quench=fetch,!q.em_quench.item', run: R('q_em_quench', 'yorick') }],
  lines: [
    ['restored.d04', 'The wind off the tower has dropped. My hat stays on. First time since autumn. Ho!'],
    [null, 'Ho, traveler! Wool, tonics, bait that will not freeze. Stamp the snow off first, there is a good soul.'],
  ],
});
npc('frostwick', 'fw_house1', 'sunniva', {
  name: 'Sunniva', look: look('human', '#3d5a8c', '#c9a24e', 'hood', '#e8e8e8'),
  hooks: [
    { when: 'quest:q_fw_ice=fish,fish.frost_pike', run: R('q_fw_ice', 'turnin') },
    { when: 'quest:q_fw_ice=fish', run: R('q_fw_ice', 'remind') },
    ...giver('q_fw_ice'),
  ],
  lines: [
    ['restored.d04', 'With the tower quiet the fish have come back up to the holes. Good eating all winter.'],
    [null, 'Warm your hands, there is tea in the pot. Mika, fetch a cup.'],
  ],
});
npc('frostwick', 'fw_house1', 'mika', {
  name: 'Mika', look: look('human', '#d08a4a', '#c9a24e'),
  lines: [
    ['tiers>=3', 'Your dog told me a story about a lake. Then he forgot the end and chased his tail. It was the best story.'],
    ['restored.d04', 'I built a snow wizard! He has a stick for a wand. His dog is a snowball.'],
    [null, 'The tower says my name at night. Mama says it is only the wind. The wind does not know my name.'],
  ],
});

// =====================================================================
// SUNWELL - courteous desert market: proverbs of sun and water
// =====================================================================
npc('sunwell', 'su_market', 'zafira', {
  name: 'Zafira', look: look('human', '#c4693e', '#1f1a24', 'hood', '#e6d5a1'), shop: 'su_market',
  hooks: [
    { when: 'quest:q_su_scarab=hunt,cave_09.boss', run: R('q_su_scarab', 'turnin') },
    ...giver('q_su_scarab'),
  ],
  talkHooks: [{ when: 'quest:q_su_scarab=hunt', run: R('q_su_scarab', 'remind') }],
  lines: [
    ['restored.d05', 'The sand lies still and the caravans run on time. May your shade be long, traveler. Longer than my prices.'],
    [null, 'Welcome, traveler. Mind the hum underfoot. The buried citadel has woken and the dunes walk at night.'],
  ],
});
npc('sunwell', 'su_market', 'idris', {
  name: 'Idris', look: look('human', '#e6d5a1', '#3b2a20'),
  lines: [
    ['is:finale', 'They say the last door is far in the south west, where you began. A long road. Drink before you are thirsty.'],
    ['restored.d05', 'I carried forty jars today and not one jumped off the cart. The citadel sleeps. Praise the well.'],
    [null, 'A proverb, traveler: the sun asks nothing and takes everything. Carry water. Carry more than that.'],
  ],
});
npc('sunwell', 'su_sage', 'halvenne', {
  name: 'Sage Halvenne', look: look('human', '#3d4a8c', '#6b4226', 'hood', '#3d4a8c'),
  hooks: [{ when: 'quest:q_fw_apprentice=deliver,item:oswin_letter', run: R('q_fw_apprentice', 'turnin') }],
  lines: [
    ['is:finale', 'When Vaelkor falls the wand can part two souls, or leave them joined. I taught myself that much. I cannot tell you which is kinder.'],
    ['quest:q_fw_apprentice=done', 'Vaelkor did not break the worlds, {hero}. Our own ancestors did. He is what was left behind the locked door. Stop him. But know that.'],
    ['restored.d05', 'The citadel was a lightning engine. The Aetherians fed whole storms to their gateways. I wonder what the other side of the door was fed.'],
    [null, 'Be welcome in the shade. I study the old builders. Eight gateways, eight seals, and a silence where the reason should be.'],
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
    ['quest:q_su_well=done', 'Sweet water, traveler. The goats are drunk on it. May your cup never show its bottom.'],
    [null, 'I keep the well. It hums and tastes of copper since the citadel woke. A well should be quiet. Like a good guest.'],
  ],
});
npc('sunwell', 'su_house1', 'sefa', {
  name: 'Auntie Sefa', look: look('human', '#a04a5a', '#d8d8d8', 'hood', '#c4693e'),
  lines: [
    ['tiers>=4', 'Sit, child. Your dog dreams with his eyes open. I have seen men do that. Never a dog. Be gentle with him.'],
    ['restored.d05', 'The night sand is quiet. I can hear my own knitting again. Tea, traveler? It is no trouble. It is never any trouble.'],
    [null, 'Shade is the only wealth, child. Sit. You will sit. Good.'],
  ],
});

// =====================================================================
// REEDBANK - hushed marsh folk: superstition, "mind the lights"
// =====================================================================
npc('reedbank', 'rb_elder', 'wenna', {
  name: 'Elder Wenna', look: look('human', '#5a6a5a', '#d8d8d8', 'hood', '#41534a'),
  hooks: [
    { when: 'quest:q_rb_remedy=find,item:frostcap', run: R('q_rb_remedy', 'turnin') },
    { when: 'quest:q_rb_remedy=find', run: R('q_rb_remedy', 'remind') },
    ...giver('q_rb_remedy'),
  ],
  lines: [
    ['is:finale', 'The marsh says the last water you cross will be the first one you ever fished. Hush. It knows.'],
    ['restored.d06', 'The crypt is shut and the dead lie easy. We leave bread on the sill for them still. Manners cost nothing.'],
    [null, 'Hush now. The crypt to the south is open and the lights walk the marsh. Do not follow a light, stranger. Never follow a light.'],
  ],
});
npc('reedbank', 'rb_shop', 'sedge', {
  name: 'Sedge', look: look('human', '#6a7a4a', '#3b2a20', 'straw', '#a7bd72'), shop: 'rb_shop',
  hooks: [{ when: 'quest:q_su_well=fetch,!q.su_well.item', run: R('q_su_well', 'sedge') }],
  lines: [
    ['restored.d06', 'Fewer lights on the water now. We count them each dusk. Three last night. Used to be thirty.'],
    [null, 'Speak low in here. The boards carry sound down to the water, and the water carries it on.'],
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
    ['is:finale', 'Two shadows, one dog. When the time comes to choose, ask them. Both of them.'],
    ['restored.d06', 'The crypt taught the old builders how to pour one life into another vessel. Your friend learned it somewhere. Ask him where.'],
    [null, 'I keep the graves. Somebody must. The dead are no trouble. It is the ones who will not go that I watch for.'],
  ],
});
npc('reedbank', 'rb_house1', 'rush', {
  name: 'Little Rush', look: look('human', '#7a8a5a', '#6b4226'),
  lines: [
    ['restored.d06', 'I waved at a marsh light and it waved back and went home. Odalie says that is the right way round.'],
    [null, 'I am not scared of the lights. I am a bit scared of the lights. Do not tell.'],
  ],
});

// =====================================================================
// EMBERSTEAD - loud, blunt forge workers
// =====================================================================
npc('emberstead', 'em_forge', 'valka', {
  name: 'Forgemaster Valka', look: look('human', '#7a3d3d', '#e4572e'),
  hooks: [
    { when: 'quest:q_em_quench=fetch,item:glacier_shard', run: R('q_em_quench', 'turnin') },
    { when: 'quest:q_em_quench=fetch', run: R('q_em_quench', 'remind') },
    ...giver('q_em_quench'),
  ],
  lines: [
    ['is:finale', 'One door left? Then why are you in my forge? GO! ...And come back. I will have a medal made. A big one.'],
    ['restored.d07', 'Fortress is shut! Mountain stopped shaking! I can hit a straight line again! HA!'],
    [null, 'Mind the sparks! That fortress on the ridge shakes the whole mountain. Every blade I make comes out bent!'],
  ],
});
npc('emberstead', 'em_forge', 'bruno', {
  name: 'Bruno', look: look('human', '#41434a', '#1f1a24'),
  lines: [
    ['restored.d07', 'Boss smiled today. First time. Frightened the apprentices.'],
    [null, 'I hit the metal. Boss shouts. I hit it harder. It is a good job. Loud, but good.'],
  ],
});
npc('emberstead', 'em_shop', 'cinda', {
  name: 'Cinda', look: look('human', '#c4693e', '#6b4226', 'cap', '#41434a'), shop: 'em_shop',
  lines: [
    ['restored.d07', 'No more ash storms! I washed the windows! There is a VIEW! Who knew!'],
    [null, 'Everything here is fireproof, including the prices! Buy something before the next ash storm!'],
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
    ['restored.d07', 'Pools have cooled a touch since the fortress shut. Eels are sulking. Good! Sulky eels bite!'],
    [null, 'Lost three rods to the hot pools! Melted! Worth it! HA!'],
  ],
});
npc('emberstead', 'em_house1', 'mira', {
  name: 'Mira', look: look('human', '#a04a5a', '#3b2a20'),
  lines: [
    ['is:finale', 'You look done in. Sit! Eat! You can save the world after soup!'],
    ['restored.d07', 'Father has not burned his beard in a week! The mountain is calm and so is he. Nearly!'],
    [null, 'Do not mind Father. He shouts because the forge made him half deaf. I shout because he did!'],
  ],
});

// --------------------------------------------------------------- output
const ALLOWED = /^[A-Za-z0-9 .,!?'\-:()/+{}]*$/;
function checkText(where: string, t: string): void {
  if (!ALLOWED.test(t)) throw new Error(`${where}: text has characters the font cannot draw: ${t}`);
}
for (const [file, table] of [...Object.entries(townScripts), ...Object.entries(questScripts)]) {
  for (const [id, steps] of Object.entries(table)) {
    for (const s of steps) {
      if (s[0] === 'say') { checkText(`${file}/${id}`, String(s[1])); checkText(`${file}/${id}`, String(s[2])); }
      if (s[0] === 'choice') checkText(`${file}/${id}`, String(s[1]));
    }
  }
}
for (const [id, q] of Object.entries(quests)) for (const t of [q.name, ...Object.values(q.stages)]) checkText(id, t);

const fmt = (table: Record<string, unknown>, comment: string): string =>
  `{\n  "_comment": ${JSON.stringify(comment)},\n${Object.entries(table).map(([k, v]) => `  ${JSON.stringify(k)}: ${Array.isArray(v) ? `[\n${v.map((s) => `    ${JSON.stringify(s)}`).join(',\n')}\n  ]` : JSON.stringify(v)}`).join(',\n')}\n}\n`;
const out = (rel: string, text: string): void => writeFileSync(resolve(root, rel), text);
for (const [town, table] of Object.entries(townScripts)) out(`src/content/scripts/town_${town}.json`, fmt(table, `Townsfolk of ${town}. Generated by content-src/towns/gen.ts.`));
for (const [town, table] of Object.entries(questScripts)) out(`src/content/scripts/quest_${town}.json`, fmt(table, `Side quest scenes started in ${town}. Generated by content-src/towns/gen.ts.`));
out('src/content/quests/quests.json', fmt(quests, 'Side quests. Stage "done" completes a quest. Generated by content-src/towns/gen.ts.'));
out('src/content/looks/towns.json', fmt(looks, 'Looks of the townsfolk, id = <interior map>_<npc key>. Generated by content-src/towns/gen.ts.'));
out('content-src/towns/roster.ts', `// Generated by content-src/towns/gen.ts - who lives in which interior.\nexport const ROSTER: Record<string, Record<string, { name: string; look: string; script: string }>> = ${JSON.stringify(roster, null, 2)};\n`);
console.log(`npcs ${Object.values(roster).reduce((n, r) => n + Object.keys(r).length, 0)}, quests ${Object.keys(quests).length}, scripts ${[...Object.values(townScripts), ...Object.values(questScripts)].reduce((n, t) => n + Object.keys(t).length, 0)}`);
