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
    steps.push(['choice', 'What will it be?', [['Buy', 'buy'], ['Talk', 'talk']], spec.name, 'end'], ['label', 'buy'], ['shop', spec.shop], ['end'], ['label', 'talk']);
  }
  steps.push(...talk.checks, ...chatter(spec.name, spec.lines), ...auto.bodies, ...talk.bodies);
  (townScripts[town] ??= {})[id] = steps;
}

/** A gift handed over right after a villager speaks is announced as "<name> gave you ...". */
function withGivers(steps: Step[]): Step[] {
  let who = '';
  return steps.map((s) => {
    if (s[0] === 'say') who = String(s[1]);
    else if (s[0] === 'give' && who !== '' && s.length === 3) return [...s, who];
    else if (s[0] !== 'give' && s[0] !== 'take' && s[0] !== 'quest' && s[0] !== 'set') who = '';
    return s;
  });
}

function quest(town: string, id: string, name: string, giver: string, stages: Record<string, string>, scripts: Record<string, Step[]>): void {
  quests[id] = { name, giver, stages };
  for (const [k, v] of Object.entries(scripts)) (questScripts[town] ??= {})[`quest_${id.slice(2)}_${k}`] = withGivers(v);
}
const say = (who: string, text: string): Step => ['say', who, text];

/**
 * A shopkeeper's line that lists the stock. One-off goods (stock index, words)
 * drop out of the list once bought, so nobody offers a ring that is sold.
 */
function stock(shop: string, cond: string | null, unique: [index: number, words: string][], text: (list: string) => string[]): Line[] {
  const out: Line[] = [];
  // Most goods sold first: the first true condition wins.
  for (let mask = (1 << unique.length) - 1; mask >= 0; mask--) {
    const sold = unique.filter((_, i) => mask & (1 << i));
    const left = ['tonics', 'bait', ...unique.filter((_, i) => !(mask & (1 << i))).map((u) => u[1])];
    const list = `${left.slice(0, -1).join(', ')} and ${left[left.length - 1]}`;
    const conds = [...(cond ? [cond] : []), ...sold.map((u) => `bought.${shop}.${u[0]}`)];
    out.push([conds.length ? conds.join(',') : null, ...text(list)]);
  }
  return out;
}

// =====================================================================
// QUESTS
// =====================================================================
quest('willowbrook', 'q_wb_pie', 'A Pie for Elder Maren', 'Odette', {
  deliver: "Take Odette's warm pie to Elder Maren. Her house is in the north-west corner of Willowbrook.",
  done: "You took Odette's pie to Elder Maren. She gave you 25 crowns.",
}, {
  offer: [
    say('Odette', "Hello, {hero}. I baked a pie for Elder Maren, but I can't leave the oven. I have bread baking."),
    say('Odette', "Could you take it to her while it's warm? Her house is in the north-west corner of the village."),
    ['give', 'item:warm_pie', 'q.wb_pie.item'],
    ['quest', 'q_wb_pie', 'deliver'],
  ],
  remind: [say('Odette', 'Please take the pie to Elder Maren, {hero}. Her house is in the north-west corner of the village.')],
  turnin: [
    say('Elder Maren', "Is that one of Odette's pies? How kind of her. Thank you for bringing it, {hero}."),
    ['take', 'warm_pie', 1],
    say('Elder Maren', 'Please take these crowns for your trouble.'),
    ['give', 'crowns:25', 'q.wb_pie.reward'],
    ['quest', 'q_wb_pie', 'done'],
  ],
});

quest('willowbrook', 'q_wb_lure', 'Five Fish for Marta', 'Marta', {
  fish: 'Catch five fish in all, in any water. Then talk to Marta at the tackle shop in Willowbrook.',
  done: "You caught five fish. Marta gave you the Angler's Ring.",
}, {
  offer: [
    say('Marta', "You've been fishing since you were small, {hero}. I'd like to see how much you've learned."),
    say('Marta', "Catch five fish, in any water. Then come back and I'll give you something that was my father's."),
    ['quest', 'q_wb_lure', 'fish'],
  ],
  remind: [say('Marta', "I asked for five fish, {hero}. Wait for the bite, then press the button. Don't press it too early.")],
  turnin: [
    say('Marta', "That's five fish. Well done, {hero}."),
    say('Marta', "This ring was my father's. The fish stay on the line longer when you wear it, and you'll find more rare ones."),
    ['give', 'ring:angler', 'q.wb_lure.reward'],
    ['quest', 'q_wb_lure', 'done'],
  ],
});

quest('willowbrook', 'q_wb_dog', 'A Fish for the Dog', 'Nell', {
  fetch: 'Ask Jasper at the Stillwater inn for a smoked lakefish, then bring it to Nell at your house in Willowbrook.',
  done: 'Your dog ate the smoked lakefish. Nell gave you a heart fragment.',
}, {
  offer: [
    say('Nell', '{hero}, look at {dog}. He just sat up at the table and pushed your almanac open with his nose.'),
    say('Nell', "Now he is looking at the page as if he can read it. Dogs don't do that."),
    say('Nell', 'He always loved the smoked lakefish from Stillwater. Please ask Jasper at the inn there for one, and bring it home.'),
    ['quest', 'q_wb_dog', 'fetch'],
  ],
  remind: [say('Nell', "Please ask Jasper at the Stillwater inn for a smoked lakefish. Stillwater is north-east of here. Off you go, the pair of you.")],
  turnin: [
    say('Nell', 'You have the fish. Hold it out for him.'),
    ['take', 'smoked_fish', 1],
    ['sfx', 'bite'],
    say('Nell', 'He ate it in one bite. So he is still a dog.'),
    say('{dog}', 'Thank you. That was very kind.'),
    say('Nell', 'Did he just speak? I think I need to sit down. Here, {hero}. I found this in your garden.'),
    ['give', 'fragment', 'q.wb_dog.reward'],
    ['quest', 'q_wb_dog', 'done'],
  ],
  tobin: [
    say('Jasper', 'You want a smoked lakefish for a dog? This is the best fish on the lake.'),
    say('Jasper', 'Oh, Nell from Willowbrook sent you. She mended my coats all last winter, so this one is free.'),
    ['give', 'item:smoked_fish', 'q.wb_dog.item'],
  ],
});

quest('willowbrook', 'q_wb_boat', 'A Plank for Corwin', 'Corwin', {
  timber: 'Ask Burrlin at the shop in Leafhollow for an ironwood plank, then bring it to Corwin at the Willowbrook boatyard.',
  done: 'Corwin got his ironwood plank. He paid you 60 crowns.',
}, {
  offer: [
    say('Corwin', "I can't finish this boat, {hero}. The ironwood for the keel never arrived."),
    say('Corwin', "Ironwood grows in Leafhollow, north-west of here. Ask Burrlin at the shop there for one plank. I'll pay you 60 crowns."),
    ['quest', 'q_wb_boat', 'timber'],
  ],
  // Corwin's quest lines always come before his shop talk, so the reminder also says what he sells.
  remind: [
    say('Corwin', 'I need one ironwood plank. Ask Burrlin at the shop in Leafhollow, north-west of here.'),
    ['if', 'bought.wb_boatshop.0', 'sold'],
    say('Corwin', 'The shop is still open. I sell bait, tonics and a ring that helps you swim.'),
    ['end'],
    ['label', 'sold'],
    say('Corwin', 'The shop is still open. I sell bait and tonics.'),
  ],
  turnin: [
    say('Corwin', "That's good ironwood. It will make a strong keel. Thank you, {hero}. Here's your pay."),
    ['take', 'ironwood', 1],
    ['give', 'crowns:60', 'q.wb_boat.reward'],
    ['quest', 'q_wb_boat', 'done'],
  ],
  burrlin: [
    say('Burrlin', 'Corwin the boat builder wants ironwood? I cut a plank for him three years ago, and nobody came for it.'),
    say('Burrlin', 'Please take it to him. There is no charge.'),
    ['give', 'item:ironwood', 'q.wb_boat.item'],
  ],
});

quest('leafhollow', 'q_lh_seed', 'The Heartseed', 'Elder Thistlewane', {
  find: 'Get the Heartseed from the Mossy Hollow. The cave is west of Leafhollow, across the river: leave by the north road, swim across, and follow the far bank south. Bring it to Elder Thistlewane in Leafhollow.',
  done: 'You brought the Heartseed to Elder Thistlewane. You got 70 crowns and a Red Tonic.',
}, {
  offer: [
    say('Elder Thistlewane', 'The sanctuary is safe again, so now we can plant our Heartseed. A new grove will grow from it.'),
    say('Elder Thistlewane', 'When the monsters came, we hid it in the Mossy Hollow. That is a cave west of here, but the trees are too thick to walk through.'),
    say('Elder Thistlewane', 'Go out by the north road, swim across the river, and follow the far bank south.'),
    say('Elder Thistlewane', 'Slimes live in the cave now, and we are too small to fight them. Could you fetch the Heartseed for us?'),
    ['quest', 'q_lh_seed', 'find'],
  ],
  remind: [say('Elder Thistlewane', 'The Heartseed is in the Mossy Hollow, west of here. Go out by the north road, swim across the river, and follow the far bank south.')],
  turnin: [
    say('Elder Thistlewane', 'You found it. It is still warm, so it is still alive.'),
    ['take', 'heartseed', 1],
    say('Elder Thistlewane', 'I will plant it near the sanctuary. Thank you. Please take these crowns and this tonic.'),
    ['give', 'crowns:70', 'q.lh_seed.reward'],
    ['give', 'item:potion', 'q.lh_seed.reward2'],
    ['quest', 'q_lh_seed', 'done'],
  ],
});

quest('leafhollow', 'q_lh_burrow', 'The Rootmaw', 'Burrlin', {
  hunt: 'Beat the Rootmaw in the Rootmaw Burrow, a cave just south of Leafhollow. Then tell Burrlin at the shop.',
  done: 'You beat the Rootmaw. Burrlin gave you 80 crowns and a Red Tonic.',
}, {
  offer: [
    say('Burrlin', "I'm glad you came in. Something is eating our winter stores. Its roots come up through my cellar floor."),
    say('Burrlin', 'It is a Rootmaw, a big plant monster. It lives in the Rootmaw Burrow, a cave just south of here. Could you get rid of it?'),
    ['quest', 'q_lh_burrow', 'hunt'],
  ],
  remind: [say('Burrlin', 'The Rootmaw is in the cave just south of here. It shakes before it spits. Strike it a few times, then step back.')],
  turnin: [
    say('Burrlin', 'No roots came through the floor last night. You beat the Rootmaw! Thank you. This is from all of us.'),
    ['give', 'crowns:80', 'q.lh_burrow.reward'],
    ['give', 'item:potion', 'q.lh_burrow.reward2'],
    ['quest', 'q_lh_burrow', 'done'],
  ],
});

quest('stillwater', 'q_sw_catch', 'The Mirror Carp', 'Old Garrow', {
  fish: 'Catch a Mirror Carp. Fish from the west end of the dock in Stillwater, then tell Old Garrow in his house there what it looked like.',
  done: "You told Old Garrow what a Mirror Carp looks like. He gave you the Netmender's Ring.",
}, {
  offer: [
    say('Old Garrow', "I've fished this lake for forty years, and I've never caught a Mirror Carp. I've never even seen one."),
    say('Old Garrow', "You're young and quick. Catch one in the lake, then come and tell me what it looks like. I'll give you my ring."),
    ['quest', 'q_sw_catch', 'fish'],
  ],
  remind: [say('Old Garrow', 'Mirror Carp only live in the lake. Fish from the end of the dock, on the west side of town. You may catch other fish first.')],
  turnin: [
    say('Old Garrow', 'You caught a Mirror Carp! Sit down and tell me. How big was it? Are the scales really like glass?'),
    say('', 'You tell Old Garrow about the fish. It was as long as your arm, and you could see your face in its scales.'),
    say('Old Garrow', 'Then they are still in the lake. Take my ring, as I promised. You get more crowns for every fish you catch while you wear it.'),
    ['give', 'ring:netmender', 'q.sw_catch.reward'],
    ['quest', 'q_sw_catch', 'done'],
  ],
});

quest('stillwater', 'q_sw_letter', 'A Letter for Stonehaven', 'Brisa', {
  deliver: "Take Brisa's letter to Warden Brakka in Stonehaven Hall. Stonehaven is in the mountains north of Stillwater.",
  done: "Warden Brakka got Brisa's letter. She paid you 80 crowns.",
}, {
  offer: [
    say('Brisa', 'You look like you travel a lot. Are you going north at all?'),
    say('Brisa', "Stonehaven owes my inn for forty barrels, and I can't find anyone to take a letter. Could you give this to Warden Brakka?"),
    ['give', 'item:letter_brakka', 'q.sw_letter.item'],
    ['quest', 'q_sw_letter', 'deliver'],
  ],
  remind: [say('Brisa', "The letter is for Warden Brakka. You'll find her in the hall at Stonehaven, in the mountains north of here.")],
  turnin: [
    say('Warden Brakka', 'This is a letter from the inn at Stillwater. Let me read it.'),
    ['take', 'letter_brakka', 1],
    say('Warden Brakka', 'She is right. We owe her for forty barrels, and we will pay. This is for you, for carrying the letter.'),
    ['give', 'crowns:80', 'q.sw_letter.reward'],
    ['quest', 'q_sw_letter', 'done'],
  ],
});

quest('stillwater', 'q_sw_festival', 'Lanterns on the Lake', 'Lisbet', {
  invite: 'Take the invitations to Elder Maren in Willowbrook and Elder Thistlewane in Leafhollow. Then go back to Lisbet in Stillwater.',
  done: 'Both elders are coming to the lantern festival. Lisbet gave you a heart fragment.',
}, {
  offer: [
    say('Lisbet', 'The lake is clean again, so we can hold the lantern festival. It will be the first one in nine years.'),
    say('Lisbet', 'I have invitations for Elder Maren in Willowbrook and Elder Thistlewane in Leafhollow. Could you take them for me?'),
    ['give', 'item:invite:2', 'q.sw_festival.item'],
    ['quest', 'q_sw_festival', 'invite'],
  ],
  remind: [say('Lisbet', 'One invitation is for Elder Maren in Willowbrook. The other is for Elder Thistlewane in Leafhollow.')],
  turnin: [
    say('Lisbet', "They're both coming? That's wonderful! I'll have to make more lanterns."),
    say('Lisbet', "I found this on the shore when the water cleared. I'd like you to have it."),
    ['give', 'fragment', 'q.sw_festival.reward'],
    ['quest', 'q_sw_festival', 'done'],
  ],
  maren: [
    say('Elder Maren', 'The lantern festival in Stillwater? I went to the last one, nine years ago. It was lovely.'),
    ['take', 'invite', 1],
    ['set', 'q.sw_festival.maren'],
    say('Elder Maren', 'Tell Lisbet that I will come. My knees are bad, so I will set off early.'),
  ],
  thistle: [
    say('Elder Thistlewane', 'A festival with lanterns on the lake? I have heard of it, but I have never seen it.'),
    ['take', 'invite', 1],
    ['set', 'q.sw_festival.thistle'],
    say('Elder Thistlewane', 'Please tell Lisbet that I will come. I will bring flower seeds to plant on the lake shore.'),
  ],
});

quest('stonehaven', 'q_sh_ore', 'Starmetal Ore', 'Dorrum', {
  find: "Find Dorrum's starmetal ore in the Echo Pit, the cave north-west of Stonehaven. Bring it to him at the forge.",
  done: 'You brought Dorrum his starmetal ore. He paid you 120 crowns.',
}, {
  offer: [
    say('Dorrum', 'I could use some help, if you have the time.'),
    say('Dorrum', 'My cart tipped over at the Echo Pit, the cave north-west of town. My starmetal ore fell in, and it is still down there.'),
    say('Dorrum', 'Bring it back to me and I will pay you 120 crowns.'),
    ['quest', 'q_sh_ore', 'find'],
  ],
  remind: [say('Dorrum', 'My starmetal ore is in the Echo Pit, north-west of town. Watch out for the holes in the floor.')],
  turnin: [
    say('Dorrum', 'That is my starmetal ore. It is as heavy as I remember.'),
    ['take', 'starmetal', 1],
    say('Dorrum', 'Thank you. Here are your 120 crowns.'),
    ['give', 'crowns:120', 'q.sh_ore.reward'],
    ['quest', 'q_sh_ore', 'done'],
  ],
});

quest('stonehaven', 'q_sh_warden', 'The Cragback', 'Warden Brakka', {
  hunt: 'Beat the Cragback in the Cragback Den, the cave north-east of Stonehaven. Then report to Warden Brakka in the hall.',
  done: 'You beat the Cragback. Warden Brakka paid you 150 crowns.',
}, {
  offer: [
    say('Warden Brakka', 'You carry a wand. I have work for you, if you will take it.'),
    say('Warden Brakka', 'A Cragback lives in the Cragback Den, the cave north-east of here. It has hurt three of our miners.'),
    say('Warden Brakka', 'Its shell stops every blow. Wait until it slams the ground. It is tired after that, so strike it then.'),
    ['quest', 'q_sh_warden', 'hunt'],
  ],
  remind: [say('Warden Brakka', 'The Cragback Den is north-east of here. Strike the Cragback after it slams the ground.')],
  turnin: [
    say('Warden Brakka', 'The Cragback is gone and the miners can use the high paths again. Stonehaven thanks you. Here are 150 crowns.'),
    ['give', 'crowns:150', 'q.sh_warden.reward'],
    ['quest', 'q_sh_warden', 'done'],
  ],
});

quest('stonehaven', 'q_sh_stove', 'A Stove for Hilde', 'Dorrum', {
  deliver: "Take Dorrum's stove plate to Hilde at the inn in Frostwick, west of Stonehaven.",
  done: 'Hilde has a new stove plate. She gave you the Ring of Recovery.',
}, {
  offer: [
    say('Dorrum', 'The mines are open again. This is the first iron we have made in a year.'),
    say('Dorrum', 'I made a stove plate for Hilde, who keeps the inn in Frostwick. She fed my crew through a hard winter once.'),
    say('Dorrum', 'Will you take it to her? Frostwick is west of here, in the snow.'),
    ['give', 'item:stove_plate', 'q.sh_stove.item'],
    ['quest', 'q_sh_stove', 'deliver'],
  ],
  remind: [say('Dorrum', 'Please take the stove plate to Hilde at the inn in Frostwick. Frostwick is west of here.')],
  turnin: [
    say('Hilde', 'Is that a new stove plate? Did Dorrum make it for me?'),
    ['take', 'stove_plate', 1],
    say('Hilde', "That's so kind of him. A traveller left this ring here and never came back for it. I'd like you to have it."),
    ['give', 'ring:recovery', 'q.sh_stove.reward'],
    ['quest', 'q_sh_stove', 'done'],
  ],
});

quest('frostwick', 'q_fw_apprentice', "Oswin's Letter", 'Old Brannoch', {
  deliver: 'Take the sealed letter from Old Brannoch to Sage Halvenne in Sunwell, in the desert east of Stillwater.',
  done: "Sage Halvenne read Oswin's letter. She gave you a heart fragment.",
}, {
  offer: [
    say('Old Brannoch', 'Come and sit down. I know that wand. It belonged to Oswin. He stayed here one winter, years ago.'),
    say('Old Brannoch', 'He wrote a letter to his old apprentice, Halvenne, but he never sent it. I have kept it for him ever since.'),
    say('Old Brannoch', 'She is a sage in Sunwell now, in the desert east of Stillwater. Will you take it to her?'),
    ['give', 'item:oswin_letter', 'q.fw_apprentice.item'],
    ['quest', 'q_fw_apprentice', 'deliver'],
  ],
  remind: [say('Old Brannoch', 'Please take the letter to Sage Halvenne in Sunwell. Sunwell is in the desert, east of Stillwater.')],
  turnin: [
    say('Sage Halvenne', 'Is that letter for me? I know this handwriting. I have not seen it in eleven years.'),
    ['take', 'oswin_letter', 1],
    say('', 'Sage Halvenne reads the letter slowly.'),
    say('Sage Halvenne', 'He says he was wrong to send me away. He was afraid I would become a better wizard than him.'),
    say('Sage Halvenne', 'Your dog will not look at me. Master, I know it is you in there.'),
    say('{dog}', 'Hello, Halvenne. I am sorry. I should have sent that letter years ago.'),
    say('Sage Halvenne', 'I forgive you. {hero}, there is a real dog in there too. Please look after them both. Take this.'),
    ['give', 'fragment', 'q.fw_apprentice.reward'],
    ['quest', 'q_fw_apprentice', 'done'],
  ],
});

quest('frostwick', 'q_fw_ice', 'A Frost Pike for Sunniva', 'Sunniva', {
  fish: 'Catch a Frost Pike at the fishing spot north-west of Frostwick, then tell Sunniva in Frostwick. The village is waiting to set its nets.',
  done: 'The Frost Pike are back, and Frostwick is setting its nets. Sunniva gave you 100 crowns and a Golden Tonic.',
}, {
  offer: [
    say('Sunniva', "Come in and shut the door, please. It's cold out there."),
    say('Sunniva', 'The Frost Pike went away this winter. If they are back, the village can set its nets again. But my hands are too stiff to fish.'),
    say('Sunniva', "Could you catch one and tell me? There's a fishing spot north-west of the village. I'll pay you 100 crowns."),
    ['quest', 'q_fw_ice', 'fish'],
  ],
  remind: [say('Sunniva', 'Please catch one Frost Pike. Try the fishing spot north-west of the village. You may catch other fish first.')],
  turnin: [
    say('Sunniva', "You caught a Frost Pike! Then they're back. Eskil, run and tell Halvar and Bjarn to mend their nets."),
    say('Sunniva', 'Here are 100 crowns, and a Golden Tonic for the road.'),
    ['give', 'crowns:100', 'q.fw_ice.reward'],
    ['give', 'item:tonic_gold', 'q.fw_ice.reward2'],
    ['quest', 'q_fw_ice', 'done'],
  ],
});

quest('sunwell', 'q_su_scarab', 'The Glass Scarab', 'Zafira', {
  hunt: 'Beat the Glass Scarab in the Glass Warren, the cave south-east of Sunwell. Then tell Zafira at the market.',
  done: 'You beat the Glass Scarab. Zafira paid you 200 crowns.',
}, {
  offer: [
    say('Zafira', 'Welcome. Before you look at my goods, may I ask for your help?'),
    say('Zafira', 'A Glass Scarab lives in the Glass Warren, the cave south-east of here. It attacks my caravans.'),
    say('Zafira', 'Its shell sends wand shots straight back at you, so get close and strike it. I will pay you 200 crowns if you beat it.'),
    ['quest', 'q_su_scarab', 'hunt'],
  ],
  remind: [say('Zafira', 'The Glass Warren is south-east of here. Wand shots bounce off the Glass Scarab, so get close and strike it.')],
  turnin: [
    say('Zafira', 'The Glass Scarab is gone? Thank you. My caravans are safe now. Here are your 200 crowns.'),
    ['give', 'crowns:200', 'q.su_scarab.reward'],
    ['quest', 'q_su_scarab', 'done'],
  ],
});

quest('sunwell', 'q_su_well', 'Clean Water for the Well', 'Nadim', {
  fetch: 'Ask Sedge at the Reedbank shop for a reed filter, then bring it to Nadim in Sunwell. Reedbank is in the marsh, west of Willowbrook.',
  done: 'The well water in Sunwell is clean again. Nadim gave you a heart fragment.',
}, {
  offer: [
    say('Nadim', 'The ground has stopped shaking since you closed the gateway. But the well water still tastes bitter.'),
    say('Nadim', 'The people of Reedbank make water filters out of reeds. Sedge has them at the shop there.'),
    say('Nadim', 'Could you bring me one? Reedbank is in the marsh, a long way west of here, past Willowbrook.'),
    ['quest', 'q_su_well', 'fetch'],
  ],
  remind: [say('Nadim', "Please ask Sedge at the shop in Reedbank for a reed filter. Reedbank is in the marsh, west of Willowbrook.")],
  turnin: [
    say('Nadim', "You brought the reed filter. Thank you. I'll put it in the well right away."),
    ['take', 'reed_filter', 1],
    say('Nadim', 'The water is clean again. I found this in the well when I was cleaning it. Please take it.'),
    ['give', 'fragment', 'q.su_well.reward'],
    ['quest', 'q_su_well', 'done'],
  ],
  sedge: [
    say('Sedge', 'You need a reed filter for the well in Sunwell? Yes, I have one here.'),
    say('Sedge', "You don't need to pay for it. Everyone should have clean water."),
    ['give', 'item:reed_filter', 'q.su_well.item'],
  ],
});

quest('reedbank', 'q_rb_remedy', 'Marsh Fever', 'Elder Wenna', {
  find: 'Get a Frostcap mushroom from the Frostcap Grotto, an ice cave west of Frostwick. Bring it to Elder Wenna in Reedbank.',
  done: 'Elder Wenna made medicine from the Frostcap. She gave you the Marshward Ring.',
}, {
  offer: [
    say('Elder Wenna', 'Please be quiet while you are here. Half the village is in bed with marsh fever.'),
    say('Elder Wenna', 'The cure is Frostcap, a white mushroom. It only grows in the Frostcap Grotto, an ice cave west of Frostwick.'),
    say('Elder Wenna', 'That is far to the north, and none of us are well enough to go. Would you fetch one for us?'),
    ['quest', 'q_rb_remedy', 'find'],
  ],
  remind: [say('Elder Wenna', 'We need a Frostcap mushroom. They grow in the Frostcap Grotto, an ice cave west of Frostwick.')],
  turnin: [
    say('Elder Wenna', 'This is a good Frostcap, and it is still cold. I can make the medicine today. Thank you.'),
    ['take', 'frostcap', 1],
    say('Elder Wenna', "This ring was my mother's. Poisoned water cannot hurt you while you wear it."),
    ['give', 'ring:antidote', 'q.rb_remedy.reward'],
    ['quest', 'q_rb_remedy', 'done'],
  ],
});

quest('reedbank', 'q_rb_shadows', 'Two Shadows', 'Odalie', {
  find: 'Get the Soul Lantern from the Whisper Vault, a cave south of Reedbank. Bring it to Odalie in Reedbank.',
  done: 'Odalie saw two souls in your dog, an old man and a dog. She gave you 150 crowns and a Golden Tonic.',
}, {
  offer: [
    say('Odalie', 'Wait a moment. Please bring your dog into the lamp light.'),
    say('Odalie', 'He has two shadows. I look after the graves here, and I have seen this before. It means two souls are in one body.'),
    say('Odalie', 'My lamp is too weak to show me more. Please bring me the Soul Lantern from the Whisper Vault, a cave south of here.'),
    ['quest', 'q_rb_shadows', 'find'],
  ],
  remind: [say('Odalie', 'The Soul Lantern is in the Whisper Vault, a cave south of Reedbank. It is in the dark room on the east side.')],
  turnin: [
    say('Odalie', 'Put the lantern on the table, please.'),
    ['take', 'soul_lantern', 1],
    ['fx', 'flash'],
    say('Odalie', 'Now I can see them. There is an old man, and he is holding on tightly. There is a dog too, lying next to him.'),
    say('{dog}', 'He is still here? I was afraid I had pushed him out. Good boy. Good boy.'),
    say('Odalie', 'They can stay together or be separated. One day you will have to choose for them. Please take these for your journey.'),
    ['give', 'crowns:150', 'q.rb_shadows.reward'],
    ['give', 'item:tonic_gold', 'q.rb_shadows.reward2'],
    ['quest', 'q_rb_shadows', 'done'],
  ],
});

quest('emberstead', 'q_em_eel', 'A Cinder Eel for Tavin', 'Old Tavin', {
  fish: "Catch a Cinder Eel in the hot pool in Emberstead. Then go to Old Tavin's house there and tell his daughter Mira.",
  done: 'You caught a Cinder Eel and told Mira. Old Tavin paid you 250 crowns.',
}, {
  offer: [
    say('Old Tavin', "You're a fisherman, aren't you? I can always tell."),
    say('Old Tavin', "Have you ever fished in a hot pool? There's one right here in Emberstead, and Cinder Eels live in it."),
    say('Old Tavin', "My daughter Mira says nobody can catch one and I should give up. Catch one and tell her so. I'll give you 250 crowns."),
    ['quest', 'q_em_eel', 'fish'],
  ],
  remind: [say('Old Tavin', "Catch a Cinder Eel from the hot pool here in Emberstead. Keep trying. They don't bite every time.")],
  turnin: [
    say('Old Tavin', 'You caught a Cinder Eel! Mira, come here and listen to this.'),
    say('Mira', "A Cinder Eel? All right, Father, you were right. I'll stop hiding your rods."),
    say('Old Tavin', 'Did you hear that? I was right! Here are your 250 crowns.'),
    ['give', 'crowns:250', 'q.em_eel.reward'],
    ['quest', 'q_em_eel', 'done'],
  ],
});

quest('emberstead', 'q_em_quench', 'Ice for the Forge', 'Forgemaster Valka', {
  fetch: 'Ask Yorick at the shop in Frostwick for a glacier shard, then bring it to Forgemaster Valka in Emberstead.',
  done: 'Valka finished her best blade. She gave you a heart fragment.',
}, {
  offer: [
    say('Forgemaster Valka', "You there. Stand still and don't touch anything."),
    say('Forgemaster Valka', "I've made the best blade of my life, but I have no water cold enough to cool it. I need a glacier shard."),
    say('Forgemaster Valka', 'Yorick has them at his shop in Frostwick, in the snow north of the Ancient Crossroads. Go and get me one.'),
    ['quest', 'q_em_quench', 'fetch'],
  ],
  remind: [say('Forgemaster Valka', 'I need a glacier shard from Yorick at the shop in Frostwick. Why are you still here?')],
  turnin: [
    say('Forgemaster Valka', 'Give it here, and stand back. Further back than that.'),
    ['take', 'glacier_shard', 1],
    ['sfx', 'freeze'],
    ['fx', 'flash'],
    say('Forgemaster Valka', 'The blade is cooled, and there is not one crack in it. Take this. I found it in the slag, and it was too pretty to melt.'),
    ['give', 'fragment', 'q.em_quench.reward'],
    ['quest', 'q_em_quench', 'done'],
  ],
  yorick: [
    say('Yorick', 'You need a glacier shard for the forge in Emberstead? I have one in the back. Wait here by the stove.'),
    say('Yorick', "Here it is. This ice won't melt, even in Emberstead. You can have it for nothing."),
    ['give', 'item:glacier_shard', 'q.em_quench.item'],
  ],
});

// Standard hook sets.
const giver = (q: string, extra = ''): Hook[] => [{ when: `!quest:${q}${extra ? `,${extra}` : ''}`, run: `quest_${q.slice(2)}_offer` }];
const R = (q: string, part: string): string => `quest_${q.slice(2)}_${part}`;

// =====================================================================
// WILLOWBROOK - friendly fishing village; they know the hero by name
// =====================================================================
npc('willowbrook', 'wb_home', 'nell', {
  name: 'Nell', look: look('human', '#a04a5a', '#8a8a8a'),
  hooks: [
    { when: 'quest:q_wb_dog=fetch,item:smoked_fish', run: R('q_wb_dog', 'turnin') },
    { when: 'quest:q_wb_dog=fetch', run: R('q_wb_dog', 'remind') },
    { when: 'is:wand,!quest:q_wb_dog', run: R('q_wb_dog', 'offer') },
  ],
  lines: [
    ['is:finale', 'I heard you closed all eight gateways, {hero}. Your mother would be so proud of you.'],
    ['tiers>=2', '{dog} looks tired, {hero}. Let him sleep by the fire for a while before you go.'],
    ['tiers>=1', 'Welcome home, {hero}. I aired your bed for you. Come back and rest here whenever you need to.'],
    ['is:wand', 'I saw a purple light over the water this morning. Are you hurt, {hero}? Sit down and rest before you go anywhere.'],
    [null, "Morning, {hero}. I let myself in to water the herbs. It's a good day for fishing."],
  ],
});
npc('willowbrook', 'wb_elder', 'maren', {
  name: 'Elder Maren', look: look('human', '#6a4a7a', '#d8d8d8'),
  hooks: [
    { when: 'quest:q_wb_pie=deliver,item:warm_pie', run: R('q_wb_pie', 'turnin') },
    { when: 'quest:q_sw_festival=invite,!q.sw_festival.maren', run: R('q_sw_festival', 'maren') },
  ],
  lines: [
    // Oswin gives the place and the direction. Maren says who to see there.
    ['is:finale', 'All eight gateways are closed, {hero}. Only the breach by your fishing spot is left. Rest at home before you go through it.'],
    ['tiers>=3', 'The Shattered Fortress is near Emberstead, so see Forgemaster Valka there. Nobody lives near the Fractured Temple. Take plenty of tonics.'],
    ['tiers>=2', 'For the Buried Citadel, see Sage Halvenne in Sunwell. She studies the Aetherians. For the Hollow Crypt, see Elder Wenna in Reedbank.'],
    ['tiers>=1', 'The woods and the lake are safe again. Thank you, {hero}.', 'For the Forgotten Mines, see Warden Brakka in Stonehaven. For the Whispering Tower, see Hilde at the inn in Frostwick.'],
    ['is:wand', 'Two gateways have opened, {hero}. Go to Leafhollow, north-west of here, and ask Elder Thistlewane about the Overgrown Sanctuary.', 'For the Sunken Palace, go north-east to Stillwater. Brisa at the inn there will let you rest by her fire.'],
    [null, 'Good day, {hero}. I hope the fish are biting today. Is {dog} behaving himself?'],
  ],
});
npc('willowbrook', 'wb_store', 'hobb', {
  name: 'Hobb', look: look('human', '#c4963e', '#6b4226', 'cap', '#7a3d3d'), shop: 'wb_store',
  lines: [
    ['tiers>=2', 'The traders are using the roads again, so I can get salt at last. Thank you for that, {hero}.'],
    ['tiers>=1', 'I heard the woods and the lake are safe again. Maybe the traders will come back now.'],
    ['bought.wb_store.2', 'I sell Red Tonics and bait. Fish bite sooner on the bait, and you catch better ones.'],
    [null, "I sell Red Tonics and bait. I also found a heart fragment on the river bank, and I'm selling it for 90 crowns."],
  ],
});
npc('willowbrook', 'wb_store', 'dell', {
  name: 'Dell', look: look('human', '#5a7a4a', '#1f1a24'),
  lines: [
    ['is:finale', "When you get back, {hero}, I'll buy you supper. I'll find a big bone for {dog} too."],
    ['restored.d02', 'My cousin in Stillwater says the lake is clean again. You can see right down to the bottom.'],
    ['is:wand', 'I was in my boat when the purple light appeared. I rowed home so fast that I left my nets behind.'],
    [null, "Hobb has had no salt for a month. I can't cure my fish without salt."],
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
    ['tiers>=2', 'Each region has its own fish, {hero}. Try the marsh by Reedbank, the snow near Frostwick and the hot pool in Emberstead.'],
    ['restored.d02', 'The lake by Stillwater is clean again, so you can fish there. A Mirror Carp from the lake sells for more than any river fish.'],
    [null, 'Wait for the bite, then press the button straight away. If you press too early, the fish swims off.', 'I sell Fine Bait. Fish bite sooner on it, and the better fish bite more often.'],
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
    ['quest:q_wb_boat=done,bought.wb_boatshop.0', 'The new boat is finished and she handles well. That ironwood keel will last for years. Thank you, {hero}.', 'I still sell bait and tonics, if you need any.'],
    ['quest:q_wb_boat=done', 'The new boat is finished and she handles well. That ironwood keel will last for years. Thank you, {hero}.', 'I still sell bait, tonics and a ring that helps you swim.'],
    // No default line: before the quest is done, the offer or the reminder plays instead.
  ],
});
npc('willowbrook', 'wb_boatshop', 'pip', {
  name: 'Pip', look: look('human', '#d08a4a', '#a0522d'),
  lines: [
    ['tiers>=2', "Corwin says I can build my own boat when I'm bigger. I'm going to name it after {dog}."],
    ['is:wand', 'Is that a real wand? Can it make a fish? Please make a fish!'],
    [null, "I'm not allowed to touch the saw or the big chisel. I'm allowed to sweep the floor."],
  ],
});
npc('willowbrook', 'wb_house1', 'odette', {
  name: 'Odette', look: look('human', '#a04a5a', '#c9a24e'),
  hooks: [
    { when: 'quest:q_wb_pie=deliver', run: R('q_wb_pie', 'remind') },
    ...giver('q_wb_pie'),
  ],
  lines: [
    ['is:finale', "I'm baking a pie for when you come home, {hero}. Please be careful out there."],
    ['tiers>=1', 'You look thinner, {hero}. Are you eating enough? Sit down and have some bread.'],
    [null, 'Elder Maren told me the pie was very good. Thank you for taking it to her.'],
  ],
});
npc('willowbrook', 'wb_house1', 'tam', {
  name: 'Tam', look: look('human', '#d08a4a', '#6b4226'),
  lines: [
    ['tiers>=3', "{dog} looked at me like he didn't know me. Is he all right?"],
    ['is:wand', "{dog} can talk now! I heard him. Gran doesn't believe me."],
    [null, "Can {dog} come out and play? He's the best at fetch. He never gives the stick back."],
  ],
});

// =====================================================================
// LEAFHOLLOW - sylvans: gentle, shy forest people who grow and store food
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
    ['is:finale', 'All eight gateways are closed, and the forest is healthy again. Please be careful at the breach.'],
    ['quest:q_lh_seed=done', 'The Heartseed has grown its first root. We sing to it every evening. You are welcome to come and listen.'],
    ['restored.d01', 'The sanctuary is quiet and the trees are green again. Thank you for helping us.'],
    [null, 'A gateway has opened in the Overgrown Sanctuary, just north of here. Monsters come out of it and the trees are dying.'],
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
    ['restored.d01', 'Everything is growing well now that the sanctuary is safe. I have more food than I can store, so please buy something.'],
    ['bought.lh_shop.2', 'I sell tonics and bait. The forest gave us less food than usual this year.'],
    [null, 'I sell tonics, bait and a ring that makes you walk a little faster. The forest gave us less food than usual this year.'],
  ],
});
npc('leafhollow', 'lh_house1', 'fernie', {
  name: 'Fernie', look: look('sylvan', '#c9d97a', '#5a8a3a'),
  lines: [
    ['tiers>=2', "Is it true that there is snow in the north? I've never seen snow. I've never been out of the forest."],
    ['restored.d01', 'The fireflies came back! I tried to count them, but there were too many.'],
    [null, 'Old Mosswick says I must not go north to the sanctuary. There are monsters there now.'],
  ],
});
npc('leafhollow', 'lh_house1', 'mosswick', {
  name: 'Old Mosswick', look: look('sylvan', '#6a7a4a', '#d8d8c0'),
  lines: [
    ['tiers>=3', 'There is something unusual about your dog. He listens to us the way a person does. Take good care of him.'],
    ['restored.d01', 'I was very young when the Aetherians closed that gateway the first time. I am glad it is closed again.'],
    [null, 'The sanctuary was a garden once. When the Aetherians left, the plants kept growing. Fire will burn the roots in there.'],
  ],
});

// =====================================================================
// STILLWATER - lake market town: trade, fishing and the inn
// =====================================================================
npc('stillwater', 'sw_inn', 'brisa', {
  name: 'Brisa', look: look('human', '#3d7a8c', '#c9a24e'),
  hooks: [
    { when: 'quest:q_sw_letter=deliver', run: R('q_sw_letter', 'remind') },
    ...giver('q_sw_letter'),
  ],
  lines: [
    ['quest:q_sw_letter=done,restored.d02', 'Stonehaven paid for the barrels, and the lake is clean. The inn is busy again. You can rest by my fire any time.'],
    ['restored.d02', "The inn has been full every night since the lake cleared. Sit by the fire and rest. It's free for you."],
    [null, 'The inn is empty because the lake smells bad. Dirty water is coming up from the Sunken Palace. You can rest by the fire.'],
  ],
});
npc('stillwater', 'sw_inn', 'tobin', {
  name: 'Jasper', look: look('human', '#7a5a3d', '#3b2a20', 'cap', '#3d5a8c'),
  hooks: [{ when: 'quest:q_wb_dog=fetch,!q.wb_dog.item', run: R('q_wb_dog', 'tobin') }],
  lines: [
    ['tiers>=3', 'I trade in the desert now. Sunwell pays double for lake salt, and I bring back glass and dates.'],
    ['restored.d02', "The water is clean and people are buying fish again. I'm so pleased I could hug you. Don't worry, I won't."],
    [null, "I buy and sell all around the lake. Trade is bad just now. Nobody wants fish from dirty water, and I don't blame them."],
  ],
});
npc('stillwater', 'sw_shop', 'quill', {
  name: 'Quill', look: look('human', '#c4963e', '#1f1a24', 'cap', '#3d7a8c'), shop: 'sw_shop',
  lines: [
    ['tiers>=2', 'Trade is good now that the roads to the north are safe. I get iron from Stonehaven every week.'],
    ['restored.d02', 'The boats are going out again, so trade is good. Please have a look at what I have.'],
    ...stock('sw_shop', null, [[2, 'a ring'], [3, 'a heart fragment']], (s) => [`The boats won't go out on the dirty water, so trade is slow. I still have ${s}.`]),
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
    ['restored.d02', "I saw the roofs of the Sunken Palace through the water this morning. I haven't seen them since I was a boy."],
    [null, "A Mirror Carp, after forty years! I'm going down to the dock tomorrow to try for one myself."],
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
    ['quest:q_sw_festival=done', "I'm making lanterns all day now. One of them is shaped like a dog."],
    [null, "We can't hold the lantern festival while the lake is dirty. Grandfather says the last one was nine years ago."],
  ],
});

// =====================================================================
// STONEHAVEN - cairnfolk: calm, serious, brief; mines, ore and records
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
    ['is:finale', 'I hear the breach near Willowbrook is still open. I wish I could help you with that. Good luck.'],
    ['restored.d03', 'The mines are open and the ore is good. I have plenty of work again. Thank you.'],
    [null, 'The mines are shut, so I have no ore. Something down there moves the carts around. I cannot work until it is gone.'],
  ],
});
npc('stonehaven', 'sh_shop', 'kessa', {
  name: 'Kessa', look: look('cairn', '#7a5a3d', '#41434a'), shop: 'sh_shop',
  lines: [
    ['restored.d03,bought.sh_shop.2', 'The miners are back at work and trade is good again. I sell tonics and bait.'],
    ['restored.d03', 'The miners are back at work and trade is good again. I sell tonics and bait, and I have one Farsight Ring.'],
    ['bought.sh_shop.2', 'Trade is slow while the mines are shut. I still have tonics and bait.'],
    [null, 'Trade is slow while the mines are shut. I still have tonics, bait and a Farsight Ring. The ring makes wand shots fly farther.'],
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
    ['tiers>=3', 'We carve the names of our friends on the wall of this hall. Your name is there now.'],
    ['restored.d03', 'The Forgotten Mines are safe again, and the carts stay where we leave them. Stonehaven thanks you.'],
    [null, 'I am the Warden of Stonehaven. I have closed the Forgotten Mines, east of here.', 'A gateway opened inside them, and the miners are not safe there.'],
  ],
});
npc('stonehaven', 'sh_hall', 'olm', {
  name: 'Olm', look: look('cairn', '#6a6a4a', '#55534a'),
  lines: [
    // Only after Oswin has read the same thing in the stones (story_tier_2). It is the log at the bottom of the Forgotten Mines.
    ['tiers>=3', 'The miners brought me an old log. It says the Aetherians broke another world and told no one. I did not enjoy reading that.'],
    ['restored.d03', 'I carved a new record today. It says the mines were opened again by a fisherman from Willowbrook.'],
    [null, 'I carve the records of Stonehaven. The oldest ones say the Aetherians dug the Forgotten Mines, long before we lived here.'],
  ],
});

// =====================================================================
// FROSTWICK - snowy village: warm, homely people
// =====================================================================
npc('frostwick', 'fw_inn', 'hilde', {
  name: 'Hilde', look: look('human', '#a04a5a', '#e8e8e8'),
  hooks: [{ when: 'quest:q_sh_stove=deliver,item:stove_plate', run: R('q_sh_stove', 'turnin') }],
  lines: [
    ['quest:q_sh_stove=done', 'The new stove plate works beautifully. The whole inn is warm now. Sit by the fire as long as you like.'],
    ['restored.d04', "The wind from the Whispering Tower has stopped, and I slept all night. Sit by the fire and rest. There's soup on."],
    [null, 'Come in out of the cold. You can rest by the fire for as long as you like.', 'The wind from the Whispering Tower, north of here, howls all night now. Nobody in Frostwick can sleep.'],
  ],
});
npc('frostwick', 'fw_inn', 'brannoch', {
  name: 'Old Brannoch', look: look('human', '#4a5a7a', '#d8d8d8', 'hood', '#4a5a7a'),
  hooks: [
    { when: 'quest:q_fw_apprentice=deliver', run: R('q_fw_apprentice', 'remind') },
    { when: 'is:wand,!quest:q_fw_apprentice', run: R('q_fw_apprentice', 'offer') },
  ],
  lines: [
    ['quest:q_fw_apprentice=done', "So Halvenne forgave him. I'm glad. Oswin worried about that letter all winter."],
    ['restored.d04', "The wind stopped after you climbed the Whispering Tower. I'll be telling that story here for years."],
    [null, "Pull up a stool. This inn is called The Forty Stones because there are forty stones in the hearth. I've counted them."],
  ],
});
npc('frostwick', 'fw_shop', 'yorick', {
  name: 'Yorick', look: look('human', '#7a5a3d', '#a0522d', 'cap', '#a04a5a'), shop: 'fw_shop',
  hooks: [{ when: 'quest:q_em_quench=fetch,!q.em_quench.item', run: R('q_em_quench', 'yorick') }],
  lines: [
    ['restored.d04', 'The wind has dropped since you went up the tower. My hat stays on my head for the first time since autumn!'],
    ['bought.fw_shop.3', 'Welcome! Stamp the snow off your boots, please. I sell Red Tonics, Golden Tonics and bait.'],
    [null, 'Welcome! Stamp the snow off your boots, please. I sell tonics, bait and a Hearthstone Ring that slowly restores your hearts.'],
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
    ['restored.d04', "The wind has stopped, so I can sit out by the water again. We'll eat well this winter."],
    [null, "Warm your hands by the stove. There's tea in the pot. Eskil, please fetch a cup."],
  ],
});
// The script id and roster key keep the old name (docs/WRITING.md).
npc('frostwick', 'fw_house1', 'mika', {
  name: 'Eskil', look: look('human', '#d08a4a', '#c9a24e'),
  lines: [
    ['tiers>=3', 'I like your dog. I dropped my mitten in the snow and he brought it back to me.'],
    ['restored.d04', 'I built a snowman that looks like a wizard! He has a stick for a wand and a snowball for a dog.'],
    [null, "The wind from the tower is very loud at night. It scares me. Mama says it's only wind."],
  ],
});

// =====================================================================
// SUNWELL - desert market town: polite and hospitable
// =====================================================================
npc('sunwell', 'su_market', 'zafira', {
  name: 'Zafira', look: look('human', '#c4693e', '#1f1a24', 'hood', '#e6d5a1'), shop: 'su_market',
  hooks: [
    { when: 'quest:q_su_scarab=hunt,cave_09.boss', run: R('q_su_scarab', 'turnin') },
    ...giver('q_su_scarab'),
  ],
  talkHooks: [{ when: 'quest:q_su_scarab=hunt', run: R('q_su_scarab', 'remind') }],
  lines: [
    ...stock('su_market', 'restored.d05', [[3, 'a Ring of Fortune'], [4, 'a heart fragment']], (s) => [`The ground is still and my caravans arrive on time. I have ${s} for sale.`]),
    ...stock('su_market', null, [[3, 'a Ring of Fortune'], [4, 'a heart fragment']], (s) => ['Welcome to Sunwell. The ground has been shaking since a gateway opened in the Buried Citadel, north-east of here.', `I sell ${s}.`]),
  ],
});
npc('sunwell', 'su_market', 'idris', {
  name: 'Idris', look: look('human', '#e6d5a1', '#3b2a20'),
  lines: [
    ['is:finale', "I heard the breach is at a fishing spot east of Willowbrook. That's a long way south-west of here. Travel safely."],
    ['restored.d05', 'I carried thirty jars of water today and not one fell off the cart. The ground has stopped shaking. Thank you.'],
    [null, 'I carry water from the well to the market. The ground shakes so much that half of it spills before I get there.'],
  ],
});
npc('sunwell', 'su_sage', 'halvenne', {
  name: 'Sage Halvenne', look: look('human', '#3d4a8c', '#6b4226', 'hood', '#3d4a8c'),
  hooks: [{ when: 'quest:q_fw_apprentice=deliver,item:oswin_letter', run: R('q_fw_apprentice', 'turnin') }],
  lines: [
    ['is:finale', 'Two souls share your dog. When this is over, the wand can separate them or leave them together. I cannot tell you which is kinder.'],
    ['quest:q_fw_apprentice=done,tiers>=2', "The Aetherians broke Vaelkor's world, {hero}. Then they closed the gateways and left his people there.", 'You still have to stop him. I only want you to know the truth.'],
    ['restored.d05', 'The Buried Citadel took power from the other world to run the gateways. I would like to know what that did to the people there.'],
    [null, 'Welcome. I study the Aetherians. They built eight gateways and later closed each one with an Aetherstone. No record says why.'],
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
    ['quest:q_su_well=done', 'The well water is clean and the goats are drinking again. Thank you. Come by for a cup any time.'],
    [null, "I keep the well. The water has tasted bitter since the gateway opened in the Buried Citadel. My goats won't drink it."],
  ],
});
npc('sunwell', 'su_house1', 'sefa', {
  name: 'Auntie Sefa', look: look('human', '#a04a5a', '#d8d8d8', 'hood', '#c4693e'),
  lines: [
    ['tiers>=4', 'Sit down. Your dog looks very tired. Let him sleep on my rug while you drink your tea.'],
    ['restored.d05', "The nights are quiet now and I sleep well. Will you have some tea? I've already poured it, so you must."],
    [null, "You look hot. Sit down in the shade and have some tea. No, don't argue with me. Sit."],
  ],
});

// =====================================================================
// REEDBANK - marsh village on stilts: quiet, careful people
// =====================================================================
npc('reedbank', 'rb_elder', 'wenna', {
  name: 'Elder Wenna', look: look('human', '#5a6a5a', '#d8d8d8', 'hood', '#41534a'),
  hooks: [
    { when: 'quest:q_rb_remedy=find,item:frostcap', run: R('q_rb_remedy', 'turnin') },
    { when: 'quest:q_rb_remedy=find', run: R('q_rb_remedy', 'remind') },
    ...giver('q_rb_remedy'),
  ],
  lines: [
    ['is:finale', 'All the gateways are closed, and the marsh is dark at night again. I hear the breach is still open. Be careful there.'],
    ['restored.d06', 'The Hollow Crypt is quiet now, and there are far fewer lights on the marsh. We can sleep at night again. Thank you.'],
    [null, 'A gateway has opened in the Hollow Crypt, south-east of here. Lights drift over the marsh at night now. Do not follow them.'],
  ],
});
npc('reedbank', 'rb_shop', 'sedge', {
  name: 'Sedge', look: look('human', '#6a7a4a', '#3b2a20', 'straw', '#a7bd72'), shop: 'rb_shop',
  hooks: [{ when: 'quest:q_su_well=fetch,!q.su_well.item', run: R('q_su_well', 'sedge') }],
  lines: [
    ['restored.d06', 'I count the lights on the marsh every evening. There were three last night. There used to be thirty.'],
    ['bought.rb_shop.3', 'Welcome. I sell Red Tonics, Golden Tonics and bait.'],
    [null, 'Welcome. I sell Red Tonics, Golden Tonics and bait. I also have a ring that makes it harder for enemies to see you.'],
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
    ['is:finale', 'Soon you will have to choose for the two souls in your dog. Ask both of them what they want before you decide.'],
    ['restored.d06', 'The Aetherians learned in the Hollow Crypt how to move a soul into another body. Your wizard must have learned it too.'],
    [null, 'I look after the graves here. Remember what the lantern showed us. There are two souls in your dog.'],
  ],
});
npc('reedbank', 'rb_house1', 'rush', {
  name: 'Little Rush', look: look('human', '#7a8a5a', '#6b4226'),
  lines: [
    ['restored.d06', 'I waved at a marsh light and it floated away. Odalie says it was going home.'],
    [null, "I'm not scared of the marsh lights. Well, I'm a little bit scared. Please don't tell anyone."],
  ],
});

// =====================================================================
// EMBERSTEAD - forge town: hearty, hard-working, direct
// =====================================================================
npc('emberstead', 'em_forge', 'valka', {
  name: 'Forgemaster Valka', look: look('human', '#7a3d3d', '#e4572e'),
  hooks: [
    { when: 'quest:q_em_quench=fetch,item:glacier_shard', run: R('q_em_quench', 'turnin') },
    { when: 'quest:q_em_quench=fetch', run: R('q_em_quench', 'remind') },
    ...giver('q_em_quench'),
  ],
  lines: [
    ['is:finale', "The breach is still open? Then go and deal with it. Come back afterwards and I'll make you a medal."],
    ['restored.d07', 'The Shattered Fortress is quiet and the mountain has stopped shaking. My blades come out straight again. Thank you.'],
    [null, 'Mind the sparks. The Shattered Fortress, east of here, shakes the whole mountain. Every blade I make comes out bent.'],
  ],
});
npc('emberstead', 'em_forge', 'bruno', {
  name: 'Bruno', look: look('human', '#41434a', '#1f1a24'),
  lines: [
    ['restored.d07', "The boss smiled today. I've never seen her do that before. I think it scared the apprentices."],
    [null, 'I hit the metal and the boss shouts at me. Then I hit it harder. I like this job.'],
  ],
});
npc('emberstead', 'em_shop', 'cinda', {
  name: 'Cinda', look: look('human', '#c4693e', '#6b4226', 'cap', '#41434a'), shop: 'em_shop',
  lines: [
    ['restored.d07', 'The ash storms have stopped. I washed the windows and now I can see the mountain! Come and see what I have for sale.'],
    ['bought.em_shop.3', 'Welcome! I sell tonics and bait. I dust everything twice a day because of the ash storms.'],
    [null, 'Welcome! I sell tonics, bait and a Bulwark Band. I dust everything twice a day because of the ash storms.'],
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
    ['restored.d07', "The mountain has stopped shaking, so the hot pool is calm. I can fish all day now, and I don't get splashed."],
    [null, "I've lost three rods in the hot pool. They melted. I still fish there every day!"],
  ],
});
npc('emberstead', 'em_house1', 'mira', {
  name: 'Mira', look: look('human', '#a04a5a', '#3b2a20'),
  lines: [
    ['is:finale', 'You look worn out. Sit down and have some soup before you go.'],
    ['restored.d07', "The mountain is calm now, and so is Father. He hasn't burned his beard all week."],
    [null, "Please don't mind Father. The forge made him half deaf, so he shouts. I shout so that he can hear me."],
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
