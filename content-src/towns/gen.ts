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
/** A text is said by the villager, or by the hero when it starts with "@hero ". */
type Line = [cond: string | null, ...text: string[]];
interface Hook { when: string; run: string }
interface Meet {
  when: string;
  /** Lines, and script steps in between where a line depends on something. */
  says: (string | Step)[];
  /** A person with several exchanges gives the later ones a name of their own (flag met.<map>_<key>.<id>). */
  id?: string;
  /** Before anything else this person does, quests included. */
  first?: boolean;
}
interface NpcSpec {
  name: string;
  look: Record<string, string>;
  /** Checked first, in order. */
  hooks?: Hook[];
  /** Shopkeepers only: hooks reachable through "Talk" (reminders). */
  talkHooks?: Hook[];
  shop?: string;
  /** Short exchanges heard once each, the first time the hero talks to this person while `when` holds. */
  meet?: Meet | Meet[];
  /** State dependent chatter; first true condition wins, null = default. */
  lines: Line[];
  morning?: Morning;
}
/**
 * The first morning, before the hero has the wand. He may talk to somebody three times over and hear
 * something new each time: [first, second, third]. The third is what they say from then on. `met` is
 * heard once, the first time he comes by after he has met the old man. (Flags "op.*": gone after the opening.)
 */
interface Morning { says: readonly [string, string | (string | Step)[], string | (string | Step)[]]; met?: string }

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

const spoken = (name: string, text: string): Step => (text.startsWith('@hero ') ? ['say', '{hero}', text.slice(6)] : ['say', name, text]);

function chatter(name: string, lines: Line[], key = '', morning?: Morning): Step[] {
  const out: Step[] = [];
  const bodies: Step[] = [];
  if (morning) {
    const part = (label: string, flag: string, what: string | (string | Step)[]): void =>
      void bodies.push(['label', label], ...(flag === '' ? [] : [['set', flag]]), ...(Array.isArray(what) ? what : [what]).map((t) => (typeof t === 'string' ? spoken(name, t) : t)), ['end']);
    const f = (n: string): string => `op.${key}${n}`;
    if (morning.met) {
      out.push(['if', `op.on,op.met,!${f('_met')}`, 'm_met']);
      part('m_met', f('_met'), morning.met);
    }
    out.push(['if', `op.on,${f('2')}`, 'm_3'], ['if', `op.on,${f('1')}`, 'm_2'], ['if', 'op.on,!is:wand', 'm_1']);
    part('m_1', f('1'), morning.says[0]);
    part('m_2', f('2'), morning.says[1]);
    part('m_3', '', morning.says[2]);
  }
  lines.forEach(([cond, ...text], i) => {
    const says = text.map((t) => spoken(name, t));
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
  const meets = (Array.isArray(spec.meet) ? spec.meet : spec.meet ? [spec.meet] : []).map((m, i) => ({ ...m, flag: `met.${map}_${key}${m.id ? `.${m.id}` : ''}`, label: `meet${i || ''}` }));
  const checks = (first: boolean): Step[] => meets.filter((m) => (m.first === true) === first).map((m): Step => ['if', `${m.when},!${m.flag}`, m.label]);
  const steps: Step[] = [...checks(true), ...auto.checks, ...checks(false)];
  if (spec.shop) {
    steps.push(['choice', 'What will it be?', [['Buy', 'buy'], ['Talk', 'talk']], spec.name, 'end'], ['label', 'buy'], ['shop', spec.shop], ['end'], ['label', 'talk']);
  }
  steps.push(...talk.checks, ...chatter(spec.name, spec.lines, key, spec.morning), ...auto.bodies, ...talk.bodies);
  for (const m of meets) steps.push(['label', m.label], ['set', m.flag], ...m.says.map((t) => (typeof t === 'string' ? spoken(spec.name, t) : t)),
    // (Whoever brings something hands it over in the same breath, and does not have to ask twice.)
    ...(m.first ? auto.checks.filter((c) => String(c[1]).includes('item:')) : []), ['end']);
  (townScripts[town] ??= {})[id] = steps;
}

/**
 * An outdoor villager whose words change with the state of the town. The place,
 * the look and one line for every state are in content-src/overworld/towns.ts,
 * which names this script; run gen.ts before build:maps.
 */
function outside(town: string, key: string, name: string, lines: Line[], morning?: Morning): void {
  (townScripts[town] ??= {})[`town_${town}_${key}`] = chatter(name, lines, key, morning);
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

// =====================================================================
// QUESTS
// =====================================================================
quest('willowbrook', 'q_wb_pie', 'A Pie for Elder Maren', 'Odette', {
  deliver: "Odette baked a pie for Elder Maren. Take it to Maren in her house, next door to Hobb's shop in Willowbrook.",
  done: "You took Odette's pie to Elder Maren. She gave you 25 crowns.",
}, {
  offer: [
    say('Odette', "Careful, that tray's hot! Are you busy, {hero}? I promised Elder Maren a pie, and I can't leave my bread."),
    say('Odette', "Could you run it over while it's warm? Her house is next door to Hobb's shop."),
    ['give', 'item:warm_pie', 'q.wb_pie.item'],
    ['quest', 'q_wb_pie', 'deliver'],
  ],
  remind: [say('Odette', "That pie's getting cold, {hero}! Elder Maren's house, next door to Hobb's shop.")],
  turnin: [
    ['if', 'is:wand', 'after'],
    say('Elder Maren', "Is that one of Odette's? I could smell it from the door. Thank you, {hero}."),
    ['goto', 'pie'],
    ['label', 'after'],
    say('Elder Maren', "Is that a pie? Oh, bless her. Sit down and have a slice before you go. That's an order."),
    ['label', 'pie'],
    ['take', 'warm_pie', 1],
    say('Elder Maren', "And here, for your trouble. No, take it. I'll only spend it on more pie."),
    ['give', 'crowns:25', 'q.wb_pie.reward'],
    ['quest', 'q_wb_pie', 'done'],
  ],
});

quest('willowbrook', 'q_wb_lure', 'Five Fish for Marta', 'Marta', {
  fish: 'Marta at the Willowbrook tackle shop wants to see you catch five fish, in any water. Catch them, then go and tell her.',
  done: "You caught five fish. Marta gave you the Angler's Ring.",
}, {
  offer: [
    say('Marta', "There you are, {hero}. When did you last show me a decent catch? I taught you better than that."),
    say('Marta', "Catch me five fish. Any water, any size. Then come and tell me, and I'll give you my father's ring."),
    ['quest', 'q_wb_lure', 'fish'],
  ],
  remind: [say('Marta', "That's not five yet, {hero}. Wait for a proper bite before you pull. You always were too quick.")],
  turnin: [
    say('Marta', "Five! And you didn't fall in once. All right. I said I'd give it to you, and I will."),
    say('Marta', "My father wore this every day. Don't drop it in the river."),
    ['give', 'ring:angler', 'q.wb_lure.reward'],
    ['quest', 'q_wb_lure', 'done'],
  ],
});

quest('willowbrook', 'q_wb_dog', 'A Fish for the Dog', 'Nell', {
  fetch: 'Ask Jasper at the Stillwater inn for a smoked lakefish, then bring it to your neighbour, Nell, at your house. Stillwater is north-east of Willowbrook.',
  done: 'Your dog ate the smoked lakefish. Nell gave you a heart fragment.',
}, {
  offer: [
    ['if', 'ending_seen', 'later'],
    ['if', 'restored.d01', 'home'],
    say('Nell', "{hero}! I saw that purple light from the window. Are you hurt?"),
    say('{hero}', "No. There was an old man, Nell. He..."),
    say('Nell', "What old man? No. Sit down, you're shaking. Tell me when you can."),
    say('{hero}', "{dog}'s not himself, either."),
    ['goto', 'see'],
    ['label', 'home'],
    say('Nell', "{hero}! There you are! I've been at that window ever since the light by the lake. Are you hurt?"),
    say('{hero}', "I'm fine, Nell. But {dog}'s not himself."),
    ['label', 'see'],
    say('Nell', "I can see that. He's staring at your almanac as if he's reading it."),
    say('Nell', "Then we'll feed him. He'd do anything for a smoked lakefish."),
    ['goto', 'ask'],
    ['label', 'later'],
    say('Nell', "Look at the pair of you. Thin as rakes. {dog} should have a smoked lakefish. He always loved those."),
    ['label', 'ask'],
    say('Nell', "Ask Jasper at the inn, if you get as far as Stillwater. He trades in fish. He'll have one."),
    ['quest', 'q_wb_dog', 'fetch'],
  ],
  remind: [say('Nell', "Did you ask Jasper at the Stillwater inn for that smoked lakefish? I've got a plate ready for him. The good one.")],
  turnin: [
    say('Nell', "Oh, you got one! Hold it out for him. Let's see."),
    ['take', 'smoked_fish', 1],
    ['sfx', 'bite'],
    say('Nell', "One bite! That's our {dog}. I was worried for nothing."),
    ['if', 'ending.release', 'plain'],
    ['if', 'ending.union', 'union'],
    say('Oswin', 'Thank you. That was very kind of you.'),
    ['goto', 'spoke'],
    ['label', 'union'],
    say('{dog}', 'Thank you, Nell! Is there another one?'),
    ['label', 'spoke'],
    say('Nell', 'Did he just...'),
    say('{hero}', 'He does that now.'),
    say('Nell', "I need to sit down. Here, take this, {hero}. I dug it up in your garden."),
    ['goto', 'pay'],
    ['label', 'plain'],
    say('', '{dog} licks her hand, and then the floor.'),
    say('Nell', "Good boy. Oh, and this is for you, {hero}. I dug it up in your garden."),
    ['label', 'pay'],
    ['give', 'fragment', 'q.wb_dog.reward', 'Nell'],
    ['quest', 'q_wb_dog', 'done'],
  ],
  tobin: [
    say('Jasper', "A whole smoked lakefish, for a dog? That's my best fish. Who's asking?"),
    say('{hero}', 'Nell, in Willowbrook.'),
    say('Jasper', "Nell? She mended my coats all last winter. Here, take it. And tell her the sleeves are holding."),
    ['give', 'item:smoked_fish', 'q.wb_dog.item'],
  ],
});

quest('willowbrook', 'q_wb_boat', 'A Plank for Corwin', 'Corwin', {
  timber: 'Corwin at the Willowbrook boatyard needs a plank for his boat. Ask Burrlin at the shop in Leafhollow, north-west of Willowbrook, for ironwood.',
  done: 'Corwin got his ironwood plank. He paid you 60 crowns.',
}, {
  offer: [
    say('Corwin', "Best boat I've ever built, {hero}, and she hasn't got a keel. The ironwood never came."),
    say('{hero}', "Can't you use another wood?"),
    say('Corwin', "For a keel? No. And ironwood only grows up at Leafhollow."),
    say('Corwin', "If you're going up that way, ask Burrlin at the shop for a plank. There's 60 crowns in it for you."),
    ['quest', 'q_wb_boat', 'timber'],
  ],
  remind: [say('Corwin', "No ironwood plank yet? Burrlin has the shop in Leafhollow. I'm still open, by the way, boat or no boat.")],
  turnin: [
    say('Corwin', "Let me feel the weight of that. Oh, that's lovely. Pip, come and look at this!"),
    ['take', 'ironwood', 1],
    say('Corwin', "Here's your 60 crowns, {hero}. Now, hold this end. No, higher."),
    ['give', 'crowns:60', 'q.wb_boat.reward'],
    ['quest', 'q_wb_boat', 'done'],
  ],
  burrlin: [
    say('Burrlin', 'Ironwood, for Corwin the boat builder? I cut him that plank three years ago!'),
    say('Burrlin', "It's been holding my cellar door open. Take it, please. I don't want anything for it."),
    ['give', 'item:ironwood', 'q.wb_boat.item'],
  ],
});

quest('leafhollow', 'q_lh_seed', 'The Heartseed', 'Elder Thistlewane', {
  find: 'Elder Thistlewane of Leafhollow wants the Heartseed back from the Mossy Hollow, a cave. Leave Leafhollow by the north road and go west across the river. On the other side, follow the path west, then south.',
  done: 'You brought the Heartseed to Elder Thistlewane. You got 70 crowns and a Red Tonic.',
}, {
  offer: [
    ['if', 'met.lh_elder_thistlewane', 'known'],
    say('Elder Thistlewane', "A visitor! Come in, come in. Mind your head."),
    ['label', 'known'],
    say('Elder Thistlewane', "The light's gone, and there are new leaves outside my window already. That was you, wasn't it? Thank you."),
    say('Elder Thistlewane', "May I ask one more thing? When the creatures came, we hid our Heartseed. A whole new grove can grow from it."),
    say('Elder Thistlewane', "It's in a cave across the river, the Mossy Hollow. Go out by the north road, then west. The path on the other side goes west, and then south."),
    say('Elder Thistlewane', "There are slimes in there now, and we're too small to fight. Would you bring it home?"),
    ['quest', 'q_lh_seed', 'find'],
  ],
  remind: [
    ['if', 'has_vest', 'wet'],
    say('Elder Thistlewane', "You couldn't get across the river? No, it's deep just now. The Heartseed can wait until you've found a way."),
    ['end'],
    ['label', 'wet'],
    say('Elder Thistlewane', "Have you been to the Mossy Hollow yet? Don't mind getting wet. I used to swim that river every morning, when I was younger."),
  ],
  turnin: [
    say('Elder Thistlewane', "You found it! Feel how warm it is. It's alive."),
    ['take', 'heartseed', 1],
    say('Elder Thistlewane', "I'll plant it by the sanctuary, where the ground went bad. Please, take these."),
    ['set', 't.seed_today'],
    ['give', 'crowns:70', 'q.lh_seed.reward'],
    ['give', 'item:potion', 'q.lh_seed.reward2'],
    ['quest', 'q_lh_seed', 'done'],
  ],
});

quest('leafhollow', 'q_lh_burrow', 'The Rootmaw', 'Burrlin', {
  hunt: "A plant monster is eating Leafhollow's winter food. Beat it in the Rootmaw Burrow, a cave just south of the village. Then tell Burrlin at the shop.",
  done: 'You beat the Rootmaw. Burrlin gave you 80 crowns and a Red Tonic.',
}, {
  offer: [
    ['if', 'q.wb_boat.item', 'known'],
    say('Burrlin', "A customer! Good. Are you any use with that stick? Something's eating our winter food."),
    ['goto', 'what'],
    ['label', 'known'],
    say('Burrlin', "One more thing, while you're here. Are you any use with that stick? Something's eating our winter food."),
    ['label', 'what'],
    say('{hero}', 'What is it?'),
    say('Burrlin', "We call it the Rootmaw. It's a plant, and it's all mouth. Its roots come up through my cellar floor."),
    say('Burrlin', "It lives in the cave just south of the village, the Rootmaw Burrow. Get rid of it and I'll pay you well."),
    ['quest', 'q_lh_burrow', 'hunt'],
  ],
  remind: [say('Burrlin', "I lost two more sacks last night. That Rootmaw's still down there in its burrow.")],
  turnin: [
    say('Burrlin', "No roots last night! I slept right through. You really got it? Here, this is from all of us."),
    ['give', 'crowns:80', 'q.lh_burrow.reward'],
    ['give', 'item:potion', 'q.lh_burrow.reward2'],
    ['quest', 'q_lh_burrow', 'done'],
  ],
});

quest('stillwater', 'q_sw_catch', 'The Mirror Carp', 'Old Garrow', {
  fish: 'Old Garrow in Stillwater has never seen a Mirror Carp. Catch one from the dock on the west side of town, then tell him what it looked like.',
  done: "You told Old Garrow what a Mirror Carp looks like. He gave you the Netmender's Ring.",
}, {
  offer: [
    say('Old Garrow', "I could see roofs under the water this morning. Roofs! I've never known it so clear."),
    say('Old Garrow', "Maybe the Mirror Carp are down there, too. I've fished here all my life, and I've never seen one."),
    say('{hero}', "Are you sure they're real?"),
    say('Old Garrow', "My father saw one! Listen, you've got younger eyes than me. Catch one, and come and tell me what it looks like."),
    say('Old Garrow', 'You can have my ring for it. I always sat at the end of the dock, on the west side of town.'),
    ['quest', 'q_sw_catch', 'fish'],
  ],
  remind: [say('Old Garrow', 'No Mirror Carp yet? Try the end of the dock, on the west side of town. And be patient. I was, for fifty-two years.')],
  turnin: [
    say('Old Garrow', "You caught one? Sit down, sit down! How big was it? What did it look like?"),
    say('', 'You tell Old Garrow about the fish. It was as long as your arm, and you could see your face in its scales.'),
    say('Old Garrow', "So Father was right. I told them all he was right. Here, this is my ring. You've earned it."),
    ['give', 'ring:netmender', 'q.sw_catch.reward'],
    ['quest', 'q_sw_catch', 'done'],
  ],
});

quest('stillwater', 'q_sw_letter', 'A Letter for Stonehaven', 'Brisa', {
  deliver: "Brisa at the Stillwater inn is owed money. Take her letter to Warden Brakka in the hall at Stonehaven, in the mountains north of Stillwater.",
  done: "Warden Brakka got Brisa's letter. She paid you 80 crowns.",
}, {
  offer: [
    ['if', 'restored.d02', 'clean'],
    say('Brisa', "Sit anywhere. They're all free. Nobody's stayed here since the lake went black."),
    ['goto', 'ask'],
    ['label', 'clean'],
    say('Brisa', "Sit anywhere, if you can find a chair. We've been full since the lake cleared."),
    ['label', 'ask'],
    say('Brisa', "You look like a walker. Will you be going north at all, up into the mountains?"),
    say('Brisa', "There's a mining town up there, Stonehaven. They owe me for thirty-one barrels. Could you give this to Brakka, their Warden?"),
    ['give', 'item:letter_brakka', 'q.sw_letter.item'],
    ['quest', 'q_sw_letter', 'deliver'],
  ],
  remind: [
    say('Brisa', "Still got my letter? It's for Warden Brakka, in the hall at Stonehaven. That's in the mountains north of here."),
    say('Brisa', 'Warm yourself by the fire before you go. No charge.'),
  ],
  turnin: [
    say('Warden Brakka', 'From the inn at Stillwater? Let me see.'),
    ['take', 'letter_brakka', 1],
    say('Warden Brakka', "Thirty-one barrels. She's right, and she's been very polite about it. I'll pay her today. This is for you."),
    ['give', 'crowns:80', 'q.sw_letter.reward'],
    ['quest', 'q_sw_letter', 'done'],
  ],
});

quest('stillwater', 'q_sw_festival', 'Lanterns on the Lake', 'Lisbet', {
  invite: 'Lisbet in Stillwater is holding a lantern festival. Take her invitations to Elder Maren in Willowbrook and Elder Thistlewane in Leafhollow. Then go back to her.',
  done: 'Both elders are coming to the lantern festival. Lisbet gave you a heart fragment.',
}, {
  offer: [
    say('Lisbet', "Have you seen the lake? You can see the bottom! We can have the lantern festival, the first in nine years!"),
    say('Lisbet', "I've written to Elder Maren in Willowbrook, and to Elder Thistlewane in Leafhollow."),
    say('Lisbet', "But I've got sixty lanterns to make. Could you take the invitations round?"),
    ['give', 'item:invite:2', 'q.sw_festival.item'],
    ['quest', 'q_sw_festival', 'invite'],
  ],
  remind: [say('Lisbet', "Has everyone got one? There's Elder Maren in Willowbrook, and Elder Thistlewane in Leafhollow.")],
  turnin: [
    say('Lisbet', "They're both coming? Oh no. I need more lanterns!"),
    say('Lisbet', "Here, this washed up on the shore when the water cleared. You should have it."),
    ['give', 'fragment', 'q.sw_festival.reward'],
    ['quest', 'q_sw_festival', 'done'],
  ],
  maren: [
    say('Elder Maren', 'The lantern festival in Stillwater? I danced all night at the last one. I had better knees then.'),
    ['take', 'invite', 1],
    ['set', 'q.sw_festival.maren'],
    say('Elder Maren', "Tell Lisbet I'll be there. I'd better set off early."),
  ],
  thistle: [
    say('Elder Thistlewane', "An invitation? For me? Lanterns, floating on the lake..."),
    ['take', 'invite', 1],
    ['set', 'q.sw_festival.thistle'],
    say('Elder Thistlewane', "Please tell Lisbet I'll come. I've never seen the lake. Is it really bigger than the village?"),
  ],
});

quest('stonehaven', 'q_sh_ore', 'Starmetal Ore', 'Dorrum', {
  find: 'Dorrum, the smith in Stonehaven, lost a lump of starmetal ore in the Windy Pit, the cave north-west of town. Find it and bring it to his forge.',
  done: 'You brought Dorrum his starmetal ore. He paid you 120 crowns.',
}, {
  offer: [
    say('Dorrum', "You look strong enough. Have you got a minute?"),
    say('Dorrum', "My cart tipped over by the Windy Pit, the cave north-west of town. A whole lump of starmetal went in."),
    say('{hero}', "Starmetal?"),
    say('Dorrum', "Best ore there is. I'll never see another piece that size. Bring it back and I'll give you 120 crowns."),
    ['quest', 'q_sh_ore', 'find'],
  ],
  remind: [say('Dorrum', "My starmetal's still in the Windy Pit. It's as big as your head. You can't miss it.")],
  turnin: [
    say('Dorrum', "That's it! And you carried it all the way back? Put it down before you hurt yourself."),
    ['take', 'starmetal', 1],
    say('Dorrum', "120 crowns, like I said. Thank you."),
    ['give', 'crowns:120', 'q.sh_ore.reward'],
    ['quest', 'q_sh_ore', 'done'],
  ],
});

quest('stonehaven', 'q_sh_warden', 'The Cragback', 'Warden Brakka', {
  hunt: 'Warden Brakka of Stonehaven wants a beast gone. Beat the Cragback in the Cragback Den, the cave north-east of town. Then tell her in the hall.',
  done: 'You beat the Cragback. Warden Brakka paid you 150 crowns.',
}, {
  offer: [
    ['if', 'q.sw_letter.reward', 'met'],
    say('Warden Brakka', "I'm Brakka, the Warden here."),
    ['label', 'met'],
    say('Warden Brakka', "That's a wand you're carrying. Can you use it?"),
    say('{hero}', "I'm learning."),
    say('Warden Brakka', "Then learn on this. A beast has moved into a cave north-east of town. We call it the Cragback. It's hurt three of my miners."),
    say('Warden Brakka', "The cave is the Cragback Den. Get rid of it and I'll pay you 150 crowns."),
    ['quest', 'q_sh_warden', 'hunt'],
  ],
  remind: [
    say('Warden Brakka', "The Cragback's still up there, in its den. Don't rush it. My miners did."),
  ],
  turnin: [
    say('Warden Brakka', "My miners took the high path this morning, and they all came back. Here's 150 crowns. You earned it."),
    ['give', 'crowns:150', 'q.sh_warden.reward'],
    ['quest', 'q_sh_warden', 'done'],
  ],
});

quest('stonehaven', 'q_sh_stove', 'A Stove for Hilde', 'Dorrum', {
  deliver: 'Dorrum, the smith in Stonehaven, made a stove plate for Hilde. Take it to her at the inn in Frostwick, the village in the snow west of Stonehaven.',
  done: 'Hilde has a new stove plate. She gave you the Ring of Recovery.',
}, {
  offer: [
    say('Dorrum', "Feel that? The forge is hot again. I've got iron! And the first thing I made was a stove plate."),
    say('Dorrum', "It's for Hilde. She keeps the inn over at Frostwick. She fed my whole crew one winter."),
    say('Dorrum', 'Will you take it to her?'),
    ['give', 'item:stove_plate', 'q.sh_stove.item'],
    ['quest', 'q_sh_stove', 'deliver'],
  ],
  remind: [say('Dorrum', "Has Hilde got her stove plate yet? She's at the inn in Frostwick, up in the snow.")],
  turnin: [
    say('Hilde', "That's Dorrum's work! He remembered my old stove? That dear, grumpy man."),
    ['take', 'stove_plate', 1],
    say('Hilde', "A traveller left this ring by my fire and never came back for it. You have it."),
    ['give', 'ring:recovery', 'q.sh_stove.reward'],
    ['quest', 'q_sh_stove', 'done'],
  ],
});

quest('frostwick', 'q_fw_apprentice', "Oswin's Letter", 'Old Brannoch', {
  deliver: 'Old Brannoch at the Frostwick inn kept a letter that Oswin never sent. Take it to Halvenne, a sage in Sunwell, the desert town east of Stillwater.',
  done: "Sage Halvenne read Oswin's letter. She gave you a heart fragment.",
}, {
  offer: [
    say('Old Brannoch', "I know that wand! Where did you get it?"),
    say('{hero}', "From Oswin. He gave it to me."),
    ['if', 'ending_seen', 'on'],
    say('', '{dog} goes and sits under the table.'),
    ['label', 'on'],
    say('Old Brannoch', "He sat in that chair a whole winter, writing one letter. It's to Halvenne, his old apprentice. He never sent it."),
    say('Old Brannoch', "I've kept it for him ever since. She's a sage now, in Sunwell, out in the desert. Would you take it to her?"),
    ['give', 'item:oswin_letter', 'q.fw_apprentice.item'],
    ['quest', 'q_fw_apprentice', 'deliver'],
  ],
  remind: [say('Old Brannoch', "Has she read it yet? It's for Halvenne, in Sunwell. I'd go myself, but I'd melt.")],
  turnin: [
    say('Sage Halvenne', "That's his writing. I haven't seen it in eleven years."),
    ['take', 'oswin_letter', 1],
    say('', 'Halvenne reads the letter. Then she reads it again.'),
    say('Sage Halvenne', "He sent me away because I was getting better than him. He admits it, too. And he's spelled my name wrong."),
    ['if', 'ending.release', 'gone'],
    ['if', 'ending.union', 'union'],
    say('Oswin', 'I have not!'),
    ['wait', 1],
    say('Sage Halvenne', 'Master?'),
    say('Oswin', 'Hello, Halvenne.'),
    say('Sage Halvenne', "You're a dog."),
    say('Oswin', "Partly. I'm sorry. I should have posted it."),
    say('Sage Halvenne', 'Yes. You should.'),
    say('Sage Halvenne', "And the other part's a real dog, is it? Look after them both, please. Take this."),
    ['goto', 'pay'],
    ['label', 'union'],
    say('{dog}', 'I have not!'),
    ['wait', 1],
    say('Sage Halvenne', 'Master?'),
    say('{dog}', "Part of me is. That part's very sorry, Halvenne. The rest is just pleased to meet you."),
    say('Sage Halvenne', "I'm pleased to meet you, too. Look after him, please. Take this."),
    ['goto', 'pay'],
    ['label', 'gone'],
    say('{hero}', "He's gone. He was sorry about it, right to the end."),
    say('Sage Halvenne', "Then I'm glad you brought it. Here. I'd like you to have this."),
    ['label', 'pay'],
    ['give', 'fragment', 'q.fw_apprentice.reward', 'Sage Halvenne'],
    ['quest', 'q_fw_apprentice', 'done'],
  ],
});

quest('frostwick', 'q_fw_ice', 'A Frost Pike for Sunniva', 'Sunniva', {
  fish: 'Sunniva in Frostwick wants to know if there are still Frost Pike about, so the village can set its nets. Catch one north-west of the village, then tell her.',
  done: 'The Frost Pike are still there, and Frostwick is setting its nets. Sunniva gave you 100 crowns and a Golden Tonic.',
}, {
  offer: [
    say('Sunniva', "Come in, come in, and shut the door. You're a fisherman, aren't you? Look at those hands."),
    say('Sunniva', "We live on Frost Pike here, and we haven't seen one since that storm started. Nobody will put a net out until they know there's something to catch."),
    say('Sunniva', "My fingers are too stiff for a rod. Could you try? The spot's north-west of the village. I'll pay you 100 crowns."),
    ['quest', 'q_fw_ice', 'fish'],
  ],
  remind: [say('Sunniva', "No Frost Pike yet? I only need one. It needn't even be a big one.")],
  turnin: [
    say('Sunniva', "A Frost Pike? So they're still down there! Eskil, run and tell Torsten and Bjarn to get the nets out!"),
    say('Sunniva', "Here's your 100 crowns. And take this tonic. You must be frozen."),
    ['give', 'crowns:100', 'q.fw_ice.reward'],
    ['give', 'item:tonic_gold', 'q.fw_ice.reward2'],
    ['quest', 'q_fw_ice', 'done'],
  ],
});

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

quest('emberstead', 'q_em_eel', 'A Cinder Eel for Tavin', 'Old Tavin', {
  fish: "Old Tavin of Emberstead says a Cinder Eel can be caught. Catch one in the town's hot pool, then go to his house and tell his daughter Mira.",
  done: 'You caught a Cinder Eel and told Mira. Old Tavin paid you 250 crowns.',
}, {
  offer: [
    say('Old Tavin', "You're a fisherman! I can smell it on you!"),
    say('Old Tavin', "There's a hot pool right here in town, with Cinder Eels in it. Mira says nobody can catch one. She's locked up my rods! My own daughter!"),
    say('Old Tavin', "You catch one, and tell her so to her face. I'll give you 250 crowns."),
    ['quest', 'q_em_eel', 'fish'],
  ],
  remind: [say('Old Tavin', "Got one? No? Go back to the hot pool, then! They're in there. One of them had my hat.")],
  turnin: [
    say('Old Tavin', "A Cinder Eel! Mira! Mira, come here! Tell her, go on, tell her!"),
    say('Mira', "A Cinder Eel? All right, Father, all right. You can have your rods back."),
    say('Old Tavin', "Did you hear that? 250 crowns, and worth every one!"),
    ['give', 'crowns:250', 'q.em_eel.reward'],
    ['quest', 'q_em_eel', 'done'],
  ],
});

quest('emberstead', 'q_em_quench', 'Ice for the Forge', 'Forgemaster Dagny', {
  fetch: 'Forgemaster Dagny of Emberstead needs ice to cool a blade. Ask Yorick for a glacier shard at his shop in Frostwick, the village in the snow, and bring it to her.',
  done: 'Dagny finished her best blade. She gave you a heart fragment.',
}, {
  offer: [
    say('Forgemaster Dagny', "You. Don't touch anything."),
    say('Forgemaster Dagny', "That's the best blade I've ever made, and I can't finish it. I've got nothing cold enough to cool it in."),
    say('{hero}', 'What about water?'),
    say('Forgemaster Dagny', "Water! No. I need a glacier shard. Yorick has them, at his shop in Frostwick. It's a village in the snow, far to the north-west."),
    say('Forgemaster Dagny', "Well? Go on."),
    ['quest', 'q_em_quench', 'fetch'],
  ],
  remind: [
    say('Forgemaster Dagny', "A glacier shard, from Yorick's shop in Frostwick. In the snow, to the north-west. Why are you still here?"),
    ['if', 'restored.d07', 'still'],
    say('Forgemaster Dagny', "And if you go near that old fortress, east of here, make it stop shaking my mountain!"),
    ['label', 'still'],
  ],
  turnin: [
    say('Forgemaster Dagny', 'Give it here. Stand back. No, further than that.'),
    ['take', 'glacier_shard', 1],
    ['sfx', 'freeze'],
    ['fx', 'flash'],
    say('Forgemaster Dagny', "Look at that. Not one crack."),
    say('Forgemaster Dagny', "I found this in the ashes. It was too pretty to melt. Take it before I change my mind."),
    ['give', 'fragment', 'q.em_quench.reward'],
    ['quest', 'q_em_quench', 'done'],
  ],
  yorick: [
    say('Yorick', "A glacier shard, for Dagny? She only ever writes to me when she's out of ice. Wait by the stove."),
    say('Yorick', "There! That won't melt, not even in Emberstead. No, no, it's free. I've got a whole glacier of it."),
    ['give', 'item:glacier_shard', 'q.em_quench.item'],
  ],
});

// Standard hook sets.
const giver = (q: string, extra = ''): Hook[] => [{ when: `!quest:${q}${extra ? `,${extra}` : ''}`, run: `quest_${q.slice(2)}_offer` }];
const R = (q: string, part: string): string => `quest_${q.slice(2)}_${part}`;

// =====================================================================
// WILLOWBROOK - friendly fishing village; they know the hero by name.
// The lines without a condition are heard on the first morning, before the
// hero has the wand: nothing has happened yet.
// =====================================================================
npc('willowbrook', 'wb_home', 'nell', {
  name: 'Nell', look: look('human', '#a04a5a', '#8a8a8a'),
  hooks: [
    { when: 'quest:q_wb_dog=fetch,item:smoked_fish', run: R('q_wb_dog', 'turnin') },
    { when: 'quest:q_wb_dog=fetch', run: R('q_wb_dog', 'remind') },
    { when: 'is:wand,!quest:q_wb_dog', run: R('q_wb_dog', 'offer') },
  ],
  meet: { when: 'quest:q_wb_dog=done,!ending_seen', says: ["Does he want tea, or a bowl of water? I don't like to ask him myself.", '@hero Tea, please. In a bowl.'] },
  lines: [
    ['ending_seen', "Fishing again? Good. Bring back something nice and I'll cook it for supper."],
    ['is:finale', "One more trip, is it? Your mother would've told you not to go. Then she'd have packed your bag."],
    ['tiers>=2', "{dog} looks worn out, {hero}. Let him have an hour by the fire before you go."],
    ['tiers>=1', "You're home! I aired your bed. Sit down and tell me everything. No, eat first."],
    ['is:wand', "Rest here whenever you need to. I'll keep the fire in, and I won't ask what that stick is for."],
    [null, "Are you still here? Old Bram will have caught all the good ones. Off you go, the pair of you!"],
  ],
  morning: { says: ["Are you still here? Old Bram will have caught all the good ones. Off you go, the pair of you!", "{dog}'s sitting by the door, look. He's got more sense than the two of us.", [['if', 'op.nell_door', 'm_door'], ['set', 'op.nell_door'], 'Right.', ['move', 'nell', '@morning:5:5', 0, 44], ['face', 'nell', 'left'], ['sfx', 'door'], ['wait', 0.3], "There. The door's open, it's a lovely morning, and all the warm's getting out.", ['end'], ['label', 'm_door'], "In or out, {hero}! In or out!"]] },
});
npc('willowbrook', 'wb_elder', 'maren', {
  name: 'Elder Maren', look: look('human', '#6a4a7a', '#d8d8d8'),
  hooks: [
    { when: 'quest:q_wb_pie=deliver,item:warm_pie', run: R('q_wb_pie', 'turnin') },
    { when: 'quest:q_sw_festival=invite,!q.sw_festival.maren', run: R('q_sw_festival', 'maren') },
  ],
  meet: [{ when: 'is:wand,!dungeon:d01,!dungeon:d02', first: true, says: [
    "{hero}! The whole village saw that light. What happened out there?",
    '@hero A man came out of it. There was an old man there, too. Oswin. He tried to stop him.',
    'Is he all right?',
    '@hero No.',
    'Oh, {hero}. Sit down a minute.',
    "@hero I can't. There's another light, at Leafhollow. I've got to close it.",
    'You? Why does it have to be you?',
    '@hero He gave me his wand.',
    "Then take the north road to the crossroads, and go west. Ask for Elder Thistlewane. We've written to each other for years.",
    'And {hero}? Be careful.',
  ] }, {
    // He never came by before he went to the woods.
    when: 'dungeon:d01,!tiers>=1,!met.wb_elder_maren', id: 'woods', says: [
      ['set', 'met.wb_elder_maren'],
      "{hero}! There you are! I've been asking after you ever since that light by the lake.",
      "@hero There was one in the woods, too. We've closed it.",
      "You have? I've never known you close a gate behind you, {hero}. Well done!",
      "@hero There's another, out in the lake at Stillwater.",
      "Then ask the harbourmaster there, north-east of here. Nobody knows that water better.",
    ],
  }, { when: 'dungeon:d01,!tiers>=1', id: 'woods', says: [
    '@hero The light in the woods is gone.',
    "Is it? Oh, well done! Let me look at you. Have you got all your fingers?",
    "@hero There's another, out in the lake at Stillwater.",
    "Then ask the harbourmaster there, north-east of here. Nobody knows that water better.",
  ] }],
  lines: [
    // One place at a time, and what Maren knows is who to ask for there.
    ['ending_seen,quest:q_sw_festival=done', "My knees! I danced till two. Elder Thistlewane saw the lake, said Oh, and walked straight into it."],
    ['ending_seen', "Listen to that. Children shouting, hens, somebody dropping a bucket. I missed it. Thank you, {hero}."],
    ['is:finale', "There's only the first one left, isn't there? The one by the lake. Sleep in your own bed tonight, {hero}. Go tomorrow."],
    ['tiers>=3,dungeon:d07', "The far east, past the mountains? I don't know a soul who's been there. Take plenty of tonics."],
    ['tiers>=3', "Emberstead? It's a forge town by the volcano, a long way east. Dagny runs it. Let her shout. She means well."],
    ['tiers>=2,dungeon:d05', "Reedbank? That's west of here, out in the marsh. Ask for Elder Wenna. Nothing happens there without her noticing."],
    ['tiers>=2', "Sunwell? It's a town in the desert, east of Stillwater. There's a sage there, Halvenne. She knows more about old ruins than anyone."],
    ['tiers>=1,dungeon:d03', "Frostwick? That's up north, in the snow. Hilde keeps the inn there. She'll feed you, hungry or not."],
    ['tiers>=1', "Stonehaven? It's in the mountains, north of Stillwater. Ask for Brakka, the Warden. She'll give you a straight answer."],
    ['dungeon:d01,has_vest', "What's that you're wearing? Corks? Well. I've heard worse ideas."],
    ['dungeon:d01', "The harbourmaster in Stillwater, {hero}, north-east of here. And take a scarf. It's always windy on that breakwater."],
    ['is:wand', "Leafhollow, {hero}. Ask for Elder Thistlewane. And eat something first."],
    [null, "Good morning, {hero}. Is {dog} behaving himself? He went off with my slipper last week."],
  ],
  morning: { says: ["Good morning, {hero}. Is {dog} behaving himself? He went off with my slipper last week.", "Shouldn't you be at the lake by now? I set my clock by you two.", "He's looking at my slippers again. Do take him fishing, {hero}."], met: "An old man with a beard? He came to my door and asked about a purple light. I showed him my lamp." },
});
npc('willowbrook', 'wb_store', 'hobb', {
  name: 'Hobb', look: look('human', '#c4963e', '#6b4226', 'cap', '#7a3d3d'), shop: 'wb_store',
  meet: { when: 'is:wand,!tiers>=1', says: [
    "Dell saw him from his boat. Ten feet tall! Twelve, with the crown on. You were there, {hero}. Was it twelve?",
    '@hero He was quite tall.',
    'Twelve, then.',
  ] },
  lines: [
    ['tiers>=2', "The traders are back! I've got salt, {hero}. Real salt! Dell nearly cried."],
    ['tiers>=1', "First cart in weeks came through this morning. Whatever you're doing out there, keep doing it."],
    ['bought.wb_store.2', "Red Tonics and bait, same as ever. Fish bite sooner on the bait, and you catch better ones."],
    [null, "Red Tonics if you're hurt, bait if you're fishing. And look, a heart fragment! I found it on the river bank. It's 90 crowns.", "Collect four of those and you'll be tougher than you were. My gran swore by them."],
  ],
  morning: { says: ["Red Tonics if you're hurt, bait if you're fishing. And look, a heart fragment! I found it on the river bank. It's 90 crowns.", "Still here? You're letting the trout sleep in.", "That's three times round the shop. Are you buying, or does {dog} just like the smell?"], met: "The old fellow with the beard? He was in here first thing. I sold him a candle. He wanted a purple one." },
});
npc('willowbrook', 'wb_store', 'dell', {
  name: 'Dell', look: look('human', '#5a7a4a', '#1f1a24'),
  lines: [
    ['ending_seen', "I promised you supper, didn't I? Friday. And I've got a bone here as long as {dog}."],
    ['is:finale', "You're going back out there, aren't you? Supper's on me when you get home. And a big bone for {dog}."],
    ['restored.d02', "My cousin in Stillwater says you can see right to the bottom of the lake again. She says it was you. Was it?"],
    ['is:wand', "I was out in my boat when that light came, and somebody walked out of it! I've never rowed so hard in my life."],
    [null, "No salt again! A month, it's been. My cousin says the lake's gone bad up at Stillwater, and the boats have stopped."],
  ],
  morning: { says: ["No salt again! A month, it's been. My cousin says the lake's gone bad up at Stillwater, and the boats have stopped.", "I'm going out in the boat as soon as I've finished leaning on this.", "Still leaning. You go on, or there'll be nobody at the lake at all."] },
});
npc('willowbrook', 'wb_tackle', 'marta', {
  name: 'Marta', look: look('human', '#3d5a8c', '#8a8a8a', 'straw', '#d8c690'), shop: 'wb_tackle',
  hooks: [
    { when: 'quest:q_wb_lure=fish,fish_caught>=5', run: R('q_wb_lure', 'turnin') },
    ...giver('q_wb_lure'),
  ],
  talkHooks: [{ when: 'quest:q_wb_lure=fish', run: R('q_wb_lure', 'remind') }],
  lines: [
    ['tiers>=2', "If I had your legs I'd fish everywhere. Eels in the marsh at Reedbank, pike up in the snow, and goodness knows what in that hot pool under the volcano, at Emberstead."],
    ['restored.d02', "Go and fish at Stillwater, now it's clean. There's catfish in that lake with better whiskers than my father had."],
    [null, "Wait for a real bite, then pull at once. Too early and it's gone. You know that, {hero}. You just don't do it."],
  ],
  morning: { says: ["Wait for a real bite, then pull at once. Too early and it's gone. You know that, {hero}. You just don't do it.", "Your fishing spot's by the lake, over the bridge. It hasn't moved. I'd have heard.", "You've got a rod, a dog and a lake. What else do you want, a band?"] },
});
npc('willowbrook', 'wb_boatshop', 'corwin', {
  name: 'Corwin', look: look('human', '#8c5a3d', '#3b2a20'), shop: 'wb_boatshop',
  hooks: [
    { when: 'quest:q_wb_boat=timber,item:ironwood', run: R('q_wb_boat', 'turnin') },
    // The plank is in Leafhollow, and nobody can leave Willowbrook on the first morning.
    ...giver('q_wb_boat', 'is:wand'),
  ],
  talkHooks: [{ when: 'quest:q_wb_boat=timber', run: R('q_wb_boat', 'remind') }],
  lines: [
    ['quest:q_wb_boat=done,tiers>=2', "She's finished! She took to the water like a duck. That was your plank, {hero}."],
    ['quest:q_wb_boat=done', "Your plank's in the clamps, so don't lean on it. When she's done, people can go down the river and keep off those roads."],
    // Only on the first morning: later the offer or the reminder plays instead.
    [null, "Morning, {hero}. Mind the varnish, it's wet. If you're short of bait for today, it's on the shelf there."],
  ],
  morning: { says: ["Morning, {hero}. Mind the varnish, it's wet. If you're short of bait for today, it's on the shelf there.", "You leaned on it, didn't you? There's half a {hero} on my boat now.", "I'm leaving your elbow on her. It's good luck. Now go and catch something."] },
});
npc('willowbrook', 'wb_boatshop', 'pip', {
  name: 'Pip', look: look('human', '#d08a4a', '#a0522d'),
  lines: [
    ['tiers>=2', "Corwin says I can build my own boat when I'm bigger. I'm going to call it {dog}."],
    ['is:wand', "Is that a real wand? Can it make a fish? Go on, make a fish!"],
    [null, "I'm not allowed to touch the saw. Or the big chisel. Or the other saw. I'm really good at sweeping, though."],
  ],
  morning: { says: ["I'm not allowed to touch the saw. Or the big chisel. Or the other saw. I'm really good at sweeping, though.", "I've swept it three times. Now I'm sweeping the broom.", "Are you going to the lake? Can I come? No. I know. The sweeping."] },
});
npc('willowbrook', 'wb_house1', 'odette', {
  name: 'Odette', look: look('human', '#a04a5a', '#c9a24e'),
  hooks: [
    { when: 'quest:q_wb_pie=deliver', run: R('q_wb_pie', 'remind') },
    ...giver('q_wb_pie'),
  ],
  lines: [
    ['ending_seen', "There you are! I made you a pie, but you took too long, so I made you another one."],
    ['is:finale', "I'm baking you a pie for when you get home, {hero}. So you have to come home. That's how it works."],
    ['tiers>=1', "You're thinner, {hero}. Don't they have bread out there? Sit. Eat."],
    ['is:wand', "We all saw that light. Tam won't go outside. Are you all right, {hero}? You've gone a funny colour."],
    [null, "Maren says the pie was very good. She sent the dish back already. Empty!"],
  ],
  morning: { says: ["Mind the tray, it's hot! What are you after, {hero}? There's no pie till Maren's had hers.", "If you're going to stand there, hold this. No? Then go and fish, love.", "The oven's hot, the floor's full of dog, and you're late for the lake. Out!"] },
});
npc('willowbrook', 'wb_house1', 'tam', {
  name: 'Tam', look: look('human', '#d08a4a', '#6b4226'),
  lines: [
    ['ending_seen', "{dog} played with me all morning! He's the best dog there is."],
    ['tiers>=3', "{dog} looked at me like he didn't know me. Is he all right?"],
    ['is:wand', "{dog} said good morning to me! He really did! Gran says I made it up."],
    [null, "Can {dog} come and play? He's the best at fetch. He just never gives the stick back."],
  ],
  morning: { says: ["Can {dog} come and play? He's the best at fetch. He just never gives the stick back.", "What if I throw it, and you bring it back? Somebody's got to.", "{dog} keeps looking at the lake. Is there a better stick over there?"] },
});
outside('willowbrook', 'bram', 'Old Bram', [
  ['ending_seen', "A purple fellow came through that light yesterday, and asked me what a trout was. I lent him my rod."],
  ['tiers>=1', "It's still there, that light. We take turns to watch it. The trout have got used to it. Try the spot west of the village."],
  ['is:wand', "Did you see that light? The whole river went purple! Every trout in it has gone to the bottom, and I don't blame them."],
  [null, "Morning, {hero}. River's high, so the trout are biting. I've had two already."],
], { says: ["Morning, {hero}. River's high, so the trout are biting. I've had two already.", "You're usually out at the lake by now. It's over the bridge, same as yesterday.", "That's four. Would you like me to catch yours as well?"], met: "That old fellow on the bridge asked me about a purple light. I told him I'd seen a purple trout. He wrote it down." });
outside('willowbrook', 'tilly', 'Tilly', [
  ['ending_seen', '{dog}! Come here, {dog}! Oh, his nose is wet!'],
  ['is:wand', "{dog} won't chase my stick. He just looks at it. Is he cross with me?"],
  [null, '{dog}! Come here, {dog}! Oh, his nose is wet!'],
], { says: ["{dog}! Come here, {dog}! Oh, his nose is wet!", "He did a sneeze! On me!", "He keeps looking at the bridge. Is that where his friends are?"], met: "That old man has got a really long beard. I asked him if it was real. It's real." });
outside('willowbrook', 'hazel', 'Farmer Hazel', [
  ['gone.overworld.gate_rubble_willowbrook_w', "The rocks are off the west road! I can sell my pumpkins in Reedbank again. They can't grow a thing in that marsh."],
  ['is:wand', "There are creatures on the roads now. I'm not taking my cart out in that. And rocks have come down on the west road, too."],
  [null, "Have you come to look at my pumpkins? Biggest I've ever grown. Don't let {dog} dig there!"],
], { says: ["Have you come to look at my pumpkins? Biggest I've ever grown. Don't let {dog} dig there!", "I've lost a wheel off my cart, so nobody's going west today. I had one job for that pin.", "I put a turnip in where the pin goes. It held as far as the hedge."] });
outside('willowbrook', 'robin', 'Robin', [
  ['tiers>=2', "Is it true you've been up in the mountains? I've never been past the crossroads. What's it like?"],
  ['is:wand', "Is it true you saw who did it? Hobb's telling everyone he was ten feet tall."],
  [null, "Going fishing? Corwin's got bait, at the south end of the village. And tell Pip he still owes me a marble."],
], { says: ["Going fishing? Corwin's got bait, at the south end of the village. And tell Pip he still owes me a marble.", "You won't get up the north road for sheep. Wat's counting them. He's been counting them since six.", "I told him there are seven. He said that was cheating."], met: "Who was that old man? He said good morning to me, and then he said it to the waystone." });
outside('willowbrook', 'greta', 'Greta', [
  // (It has to have been lit for a while.)
  ['ws.willowbrook,dungeon:d01', "That old stone's been lit up ever since you touched it. My hens love it. They sleep on top of it now."],
  ['is:wand', "That old stone at the north end went warm when the light came, and it's still warm. It's never done that before. My hens won't go near it."],
  [null, 'Shoo! Out of there! Not you, {hero}. The hens are in my beans again.'],
], { says: ["Shoo! Out of there! Not you, {hero}. The hens are in my beans again.", "The goose? He isn't mine. He isn't anybody's. He just came.", "I gave him a cabbage. He gave it back."] });

// Wat counts his sheep in the lane north of the village on the first morning (scripts opening_wat, opening_lane),
// and is up by the windmill with them afterwards.
looks.wat = { species: 'human', skin: '#c99670', hair: '#8a8a8a', coat: '#6f8a5a', legs: '#4a3b2a', hat: 'straw', hatColor: '#c9a24e' };
outside('willowbrook', 'wat', 'Wat', [
  ['ending_seen', "Seven. All here, all fat, and not one of them knows what you did. I told them. They went on chewing."],
  ['tiers>=1', "I count them with my eyes shut now. I just listen for the one that coughs."],
  [null, "They all ran home when that light came. I counted them at the gate, going past like cannonballs. Seven! First time I've ever got to the end."],
]);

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
  meet: { when: '!restored.d01', says: [
    "A visitor! Come in, come in. Mind your head.",
    ['if', '!met.wb_elder_maren', 'trees'],
    '@hero Elder Maren sent me.',
    'Then this must be the dog who took her slipper!',
    ['label', 'trees'],
    "@hero I've come about the purple light.",
    "Oh. It's in the old sanctuary. Creatures come out of it, and every tree they touch turns black.",
    "@hero We're going to close it.",
    "You are? With only a dog? Then leave by the east road, turn north, and go west when you come to the berry bushes. You'll know it by the trees.",
  ] },
  lines: [
    ['ending_seen', "Our lookout went up the tallest tree this morning. She says it's green all the way to the lake. Rest here a while."],
    ['!restored.d01', "I'll keep some soup warm for you. It's acorn. The dog can have some, too, if he likes acorns."],
    ['is:finale', "The forest is green right to the edges. Wherever you're going next, please come back and see it."],
    ['t.seed_today', "I'm going to plant it now, before I put it down and forget where. Thank you. Thank you both."],
    [null, "The Heartseed has its first root! We sing to it every evening. {dog} may join in, if he likes."],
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
    ['restored.d01', "Everything's growing again. Look at these shelves! I can't store it all, so please, buy something."],
    [null, "Half the village keeps its food in my cellar, and I have to count it. There were a hundred and twelve nuts this morning."],
  ],
});
npc('leafhollow', 'lh_house1', 'fernie', {
  name: 'Fernie', look: look('sylvan', '#c9d97a', '#5a8a3a'),
  lines: [
    ['tiers>=2', "Have you really seen snow? Is it soft? Can you eat it?"],
    ['restored.d01', 'The fireflies came back! I counted a hundred and six, and then they all moved.'],
    [null, "Are you going to the sanctuary? Old Mosswick says there are monsters. How many legs do they have?"],
  ],
});
npc('leafhollow', 'lh_house1', 'mosswick', {
  name: 'Old Mosswick', look: look('sylvan', '#6a7a4a', '#d8d8c0'),
  lines: [
    ['tiers>=3', "Your dog listens the way a person does. I've been watching him. Does he ever answer?"],
    ['restored.d01', "My grandmother said there was a door in that place, and somebody shut it long ago. I never believed her. Was it true?"],
    [null, "That sanctuary was a garden once. My grandmother picked pears there. The tree was still standing in the spring."],
  ],
});
outside('leafhollow', 'fennel', 'Fennel', [
  ['restored.d01', "You came back! Look up. New leaves!"],
  [null, "Oh! You made me jump. You're so tall! Are all humans that tall?", "This is Leafhollow. If you've come about the trees, talk to Elder Thistlewane, in the house just up there."],
]);
outside('leafhollow', 'sorrel', 'Sorrel', [
  ['restored.d01', "I've just been up to the sanctuary, and there were berries! I picked you some. Then I ate them. Sorry."],
  [null, "I used to pick berries, up on the way to the old sanctuary. I don't go now. I can hear things moving."],
]);
outside('leafhollow', 'moss', 'Clover', [
  ['restored.d01', "It's going to rain. Can you smell it? The whole forest smells better."],
  [null, "There's a purple light between the trees at night. I saw a man standing in it once, with a crown on. He was touching the leaves."],
]);
outside('leafhollow', 'yarrow', 'Old Yarrow', [
  ['quest:q_lh_seed=done', "So the Heartseed's home. Now I can stop pretending I don't know where it was."],
  ['item:heartseed', "You found it, then. Good. I never said a word."],
  ['quest:q_lh_seed', "The Mossy Hollow? I've never heard of it. I promised I'd never heard of it."],
  [null, "We hid something in a cave when the creatures came. Don't ask me what. I promised."],
]);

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
    ['restored.d02', "Stonehaven paid up, and the lake's clean. I've had to hire a second cook! Sit by the fire as long as you like."],
    [null, "Stonehaven paid for the barrels! Now I only need somebody to drink them. Nobody comes while the lake smells like that.", "You can have the fire to yourself, anyway."],
  ],
});
npc('stillwater', 'sw_inn', 'tobin', {
  name: 'Jasper', look: look('human', '#7a5a3d', '#3b2a20', 'cap', '#3d5a8c'),
  hooks: [{ when: 'quest:q_wb_dog=fetch,!q.wb_dog.item', run: R('q_wb_dog', 'tobin') }],
  meet: [{ when: '!restored.d02,!restored.d01', id: 'early', says: [
    "I trade in fish. Or I did, until the lake turned black.",
    "@hero Did you see it happen?",
    "From that window. A purple light under the water, out by the Sunken Palace, that old ruin in the lake. By morning it was all ink.",
    "@hero Has anybody been out to look?",
    "Nobody's allowed. Ask Harbourmaster Jo, on the breakwater. No, don't. I asked, and I can still hear her.",
  ] }, { when: '!restored.d02,restored.d01', says: [
    "I trade in fish. Or I did, until the lake turned black.",
    "@hero Did you see it happen?",
    "From that window. A purple light under the water, out by the Sunken Palace, that old ruin in the lake. By morning it was all ink.",
    "@hero I'm going out there.",
    "You're not serious? You are. Well, see Harbourmaster Jo first. She's on the breakwater, south of town. I'll save you a chair.",
  ] }, { when: 'restored.d02,!met.sw_inn_tobin', says: [
    "I'm Jasper. I trade in fish, and now there are fish to trade! Was that you, out at the palace?",
    '@hero It was both of us. He waited outside.',
    "Then I'm buying supper for both of you. His can go in a bowl.",
  ] }],
  lines: [
    ['tiers>=3', "I've started trading out in Sunwell. They pay double for salt in the desert. My nose has peeled twice."],
    ['restored.d02', "Clean water, fresh fish, people with money. I could hug you! I won't. But I could."],
    [null, "Nobody wants fish out of black water, and I don't blame them. I've had turnips for supper all week."],
  ],
});
npc('stillwater', 'sw_shop', 'quill', {
  name: 'Quill', look: look('human', '#c4963e', '#1f1a24', 'cap', '#3d7a8c'), shop: 'sw_shop',
  lines: [
    ['tiers>=2', "Iron from Stonehaven, every week, on time. I'd nearly forgotten what that was like. What can I get you?"],
    ['restored.d02', "The boats went out this morning, and they came back full. Have a look round. It's a good day to buy."],
    [null, "The boats won't go out on that water, so nobody's got a crown to spend. Take your time. Please."],
  ],
});
npc('stillwater', 'sw_house1', 'garrow', {
  name: 'Old Garrow', look: look('human', '#3d5a8c', '#d8d8d8', 'straw', '#d8c690'),
  hooks: [
    { when: 'quest:q_sw_catch=fish,fish.mirror_carp', run: R('q_sw_catch', 'turnin') },
    { when: 'quest:q_sw_catch=fish', run: R('q_sw_catch', 'remind') },
    { when: 'restored.d02,!quest:q_sw_catch', run: R('q_sw_catch', 'offer') },
  ],
  lines: [
    ['!restored.d02', "Fifty-two years I've fished this lake. I'm not putting a hook in that. It'd be like fishing in ink."],
    [null, "You could see your face in it. Imagine that! I'm going down to the dock tomorrow to try for one myself."],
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
    ['ending_seen,quest:q_sw_festival=done', "You missed the dancing, but the lanterns are still out. Go down to the dock and look! The one with the ears has floated off. Sorry, {dog}."],
    ['quest:q_sw_festival=done', "Paper, glue, paper, glue. I dream about lanterns. This one's going to look like {dog}. See? Those are the ears."],
    [null, "There used to be a festival, with lanterns all over the lake. I was going to start it up again this year. Now look at the water."],
  ],
});
outside('stillwater', 'jo', 'Harbourmaster Jo', [
  ['rook_home,restored.d02', "Boats out at sunrise, back by noon, nets full. That's more like it!"],
  ['rook_home', "He's not setting foot in a boat until he's thirty. Mind how you go out there, and stay by the posts."],
  ['restored.d02', "He came in by himself, soaked through and very cross. I've hidden the oars. Mind how you go out there."],
  ['has_vest', "He's over there, on the rocks! Swim out and get hold of the boat. It'll come along behind you."],
  ['restored.d01', "The rope's gone, and so is the boat, and my boy's in it! Rook! He's out there somewhere. I can't see a thing with the beacon out."],
  ['beacon_stillwater', "Who's lit my beacon? It's the middle of the day! Well, leave it on. It's nice to have something out here that isn't black."],
  [null, "See that water? Black, right to the bottom. I can't send a boat out in that.", "It's coming from the Sunken Palace, out in the lake. I've seen things climbing out of the water down there, at night.", "This? It's a vest full of corks. My son can't swim, and I can't keep him out of that boat."],
]);
outside('stillwater', 'pell', 'Pell', [
  ['restored.d02', "Bream! Perch! Fresh this morning! Oh, hello. You don't want any, do you? You look like you catch your own."],
  [null, "You should have seen this place a month ago. You couldn't move for fish. Nobody buys it out of black water.", "The inn's still open, though, right behind me. They'll let you sit by the fire."],
]);
outside('stillwater', 'nan', 'Nan', [
  ['gone.overworld.gate_fog_stillwater_e', "The fog's gone from the east road! You can walk all the way to Sunwell again, out in the desert."],
  [null, "My sister's in Sunwell, out in the desert. It's straight along the east road, but the fog's so thick I had to turn back."],
]);
outside('stillwater', 'rook', 'Rook', [
  ['rook_home,restored.d02,!cave_04.boss', "There's a cave out past the end of the dock, and something flaps in it. I'm not allowed to go. Are you allowed?"],
  ['rook_home,restored.d02', "I looked and looked, and the big fish isn't there any more. Did you see it? How big was it?"],
  ['rook_home', "It was as big as a boat! I got a really good look this time."],
  ['restored.d02', "I got home on my own! I paddled with my hands. It took ages, and nobody clapped."],
  [null, 'I saw a fish as big as a boat! Nobody believes me.'],
]);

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
    ['ending_seen', "You look different. Taller? No. You look like you've slept."],
    ['is:finale', "So there's one left, by your own village. I'd come with you, but I'm slow, and I sink. Good luck."],
    ['restored.d03', "Good ore, hot forge, and a list of orders as long as my arm. I'm a happy man."],
    [null, "I'm not touching that starmetal until I've got plain iron to practise on. And there won't be any while the mines are shut."],
  ],
});
npc('stonehaven', 'sh_shop', 'kessa', {
  name: 'Kessa', look: look('cairn', '#7a5a3d', '#41434a'), shop: 'sh_shop',
  lines: [
    ['restored.d03', "The miners are back, and they're all thirsty. Be quick, there's a shift coming off."],
    [null, "The mines are shut, so the miners aren't being paid. I let them take what they need, and I write it down. I can't do that for ever."],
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
    ['tiers>=3', "Olm carved your name on the wall of this hall. We only do that for friends."],
    ['restored.d03', "The carts stay where we leave them now, and my people are back at work. Thank you. We won't forget it."],
    [null, "The mines are shut. I've sent everyone home. There's a purple light down there, and nobody could tell me what it was."],
  ],
});
npc('stonehaven', 'sh_hall', 'olm', {
  name: 'Olm', look: look('cairn', '#6a6a4a', '#55534a'),
  lines: [
    // Only after Oswin has read the same thing in the stones (story_tier_2). It is the log at the bottom of the Forgotten Mines.
    ['tiers>=3', "The miners found an old log down there. The people who dug those mines broke another world, and told no one. I'm carving it where everyone can read it."],
    ['restored.d03', "Wait, don't go. How do you spell your name? I'm carving today's stone, and you're on it."],
    [null, "I carve down everything that happens here. Our oldest stone says the mines were already there when we came. It doesn't say who dug them."],
  ],
});
outside('stonehaven', 'granit', 'Granit', [
  ['restored.d03', "Hear that? Hammers! The mines are open again. I'm on the late shift."],
  [null, "You're staring. It's all right, everybody does. We're Cairnfolk.", "We're miners. At least, we were, until the carts started moving by themselves.", "Warden Brakka had to shut the mines. If you want to go near them, ask her first, in the hall."],
]);
outside('stonehaven', 'slate', 'Slate', [
  ['restored.d03', "My cart was right where I left it. I said good morning to it, just in case."],
  [null, "The mines? Out by the east road. I wouldn't. My own cart chased me up the tunnel."],
]);
outside('stonehaven', 'pebble', 'Pebble', [
  [null, "I'm sixty! That's about six, for one of you. I'm going to be taller than the hall."],
]);
outside('stonehaven', 'tessa', 'Tessa', [
  ['restored.d03', "Iron at last! My cart's full. Now I've just got to get it down the mountain to Stillwater without killing the mule."],
  [null, "I came up from Stillwater to buy iron, and there isn't any. Three days uphill, for nothing!"],
]);

// =====================================================================
// FROSTWICK - snowy village: warm, homely people
// =====================================================================
npc('frostwick', 'fw_inn', 'hilde', {
  name: 'Hilde', look: look('human', '#a04a5a', '#e8e8e8'),
  hooks: [{ when: 'quest:q_sh_stove=deliver,item:stove_plate', run: R('q_sh_stove', 'turnin') }],
  meet: [{ when: '!restored.d04,!tier:2', id: 'early', first: true, says: [
    // (He has come up the hill long before anything sent him there.)
    "Shut the door, quick! You've walked up here in that coat? For fun?",
    "@hero What's that noise?",
    "A storm. It got into the old tower, and it won't come out. Nobody in Frostwick has slept since.",
    '@hero Somebody ought to do something about it.',
    'Somebody ought to have some soup. Sit down.',
  ] }, { when: '!restored.d04,tier:2', first: true, says: [
    "Shut the door, quick! Look at you, you're blue. Come and sit by the fire.",
    '@hero Is it always this loud?',
    "Ever since that storm got into the old tower. All night, every night. Nobody in Frostwick has slept since.",
    "@hero We're going up there.",
    "To the tower? In this? Then you'll get warm first, and I won't hear another word!",
  ] }],
  lines: [
    ['quest:q_sh_stove=done', "That new stove plate's a treasure. Feel how warm it is in here! Sit by the fire as long as you like."],
    ['restored.d04', "Listen. Nothing! I slept till noon. Sit down by the fire, there's soup."],
    [null, "There's always room by the fire. You won't get much sleep, though, with that wind howling out of the tower."],
  ],
});
npc('frostwick', 'fw_inn', 'brannoch', {
  name: 'Old Brannoch', look: look('human', '#4a5a7a', '#d8d8d8', 'hood', '#4a5a7a'),
  hooks: [
    { when: 'quest:q_fw_apprentice=deliver', run: R('q_fw_apprentice', 'remind') },
    { when: 'is:wand,!quest:q_fw_apprentice', run: R('q_fw_apprentice', 'offer') },
  ],
  lines: [
    ['tiers>=4', "I tell everyone about you and the tower. It was only the one dragon, but I've made it three. You don't mind, do you?"],
    [null, "Halvenne wrote to me! Four pages, and three of them are rude about Oswin. I think she's forgiven him."],
  ],
});
npc('frostwick', 'fw_shop', 'yorick', {
  name: 'Yorick', look: look('human', '#7a5a3d', '#a0522d', 'cap', '#a04a5a'), shop: 'fw_shop',
  hooks: [{ when: 'quest:q_em_quench=fetch,!q.em_quench.item', run: R('q_em_quench', 'yorick') }],
  lines: [
    ['restored.d04', "I went outside this morning, and my hat stayed on! First time in weeks!"],
    [null, "Stamp the snow off, please. And hold on to that door! The wind's had two hats off me this week."],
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
    ['restored.d04', "Pike in the nets and no wind in the chimney. We'll eat well this winter, thanks to you."],
    [null, "Warm your hands. There's tea in the pot. Eskil, please fetch a cup. A clean one."],
  ],
});
// The script id and roster key keep the old name (docs/WRITING.md).
npc('frostwick', 'fw_house1', 'mika', {
  name: 'Eskil', look: look('human', '#d08a4a', '#c9a24e'),
  lines: [
    ['tiers>=3', "I dropped my mitten in the snow, and your dog brought it back to me. He bowed!"],
    ['restored.d04', "I built a snowman of you! He's got a stick for a wand. The dog fell over."],
    [null, "Mama says it's only the wind. It doesn't sound like only the wind."],
  ],
});
outside('frostwick', 'inga', 'Inga', [
  ['restored.d04', "It's so quiet! I can hear the snow. I can hear my own knees."],
  [null, "You get used to the cold. You don't get used to that howling. It comes from the tower.", "The inn's just north of here, the big cabin. Go and get warm."],
]);
outside('frostwick', 'bjarn', 'Bjarn', [
  ['restored.d04,!cave_08.boss', "No wind at all now. So what's that snoring, in the cave up to the north-east?"],
  ['restored.d04', "I walked up to look at the tower, and there wasn't a breath of wind. First time I've kept my scarf on up there."],
  [null, "The tower? East road, then north as far as the three standing stones, and west from there. It always whispered a bit, but now it screams. It had the weathercock off my roof last week."],
]);
outside('frostwick', 'odda', 'Little Odda', [
  [null, "Look, I made a snow dog! It's just like yours. Yours is warmer, though."],
]);
outside('frostwick', 'halvar', 'Torsten', [
  ['quest:q_fw_ice=done', "The nets are out, and they're heavy! Pike for supper. Pike for breakfast, too."],
  [null, "There's a good fishing spot north-west of the village. I've had Snow Smelt and Ice Char there, but no pike. Not since the wind got up."],
]);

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

// =====================================================================
// EMBERSTEAD - forge town: hearty, hard-working, direct
// =====================================================================
npc('emberstead', 'em_forge', 'valka', {
  name: 'Forgemaster Dagny', look: look('human', '#7a3d3d', '#e4572e'),
  hooks: [
    { when: 'quest:q_em_quench=fetch,item:glacier_shard', run: R('q_em_quench', 'turnin') },
    { when: 'quest:q_em_quench=fetch', run: R('q_em_quench', 'remind') },
    ...giver('q_em_quench'),
  ],
  lines: [
    ['ending_seen', "You did it, then. Good. Here, hold this. No, the other end. Welcome back."],
    ['is:finale', "Still one more to do? Then why are you standing in my forge? Go on. And come back after."],
    ['restored.d07', "Feel that? Nothing! Steady as a table. My blades come out straight again. Good work, fisherman."],
    [null, "It's that old fortress, east of here. Every time it shakes the mountain, I bend another blade. Look at this one. It's a hook!"],
  ],
});
npc('emberstead', 'em_forge', 'bruno', {
  name: 'Bruno', look: look('human', '#41434a', '#1f1a24'),
  lines: [
    ['restored.d07', "The boss smiled today. None of us knew what to do."],
    [null, "I hit the metal, and the boss shouts. Then I hit it harder. It's a good job, this."],
  ],
});
npc('emberstead', 'em_shop', 'cinda', {
  name: 'Cinda', look: look('human', '#c4693e', '#6b4226', 'cap', '#41434a'), shop: 'em_shop',
  lines: [
    ['restored.d07', "No ash today! I washed the windows, and there's a whole mountain out there! Come and look what I've got."],
    [null, "Sorry about the ash. Every time the mountain shakes, it all comes down again. I've given up dusting."],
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
    ['restored.d07', "The pool's calm at last! I sat there all day and only caught fire once."],
    [null, "I've got my rods back! One's melted already. I'm going out again tomorrow."],
  ],
});
npc('emberstead', 'em_house1', 'mira', {
  name: 'Mira', look: look('human', '#a04a5a', '#3b2a20'),
  lines: [
    ['is:finale', "Father made you a rod to take with you. I said it wasn't that sort of trip. He couldn't hear me."],
    ['restored.d07', "The mountain's calm, and so is Father. He hasn't burned his beard all week."],
    [null, "Don't mind Father. All those years in the forge, and he can't hear a thing. He shouts, so I shout. You get used to it."],
  ],
});
outside('emberstead', 'ulla', 'Smith Ulla', [
  ['restored.d07', "The mountain's gone quiet! I made a whole box of nails today, and every one of them's straight."],
  [null, "We're smiths here, all of us. Did you feel the mountain shake? It's been doing that for days.", "Go and see Forgemaster Dagny, in the forge. She'll be the one shouting."],
]);
outside('emberstead', 'ashby', 'Ashby', [
  ['restored.d07', "I've put my good plates back on the shelf. They look very well up there."],
  [null, "The shaking? It's the Shattered Fortress. East road, as far as it goes. I've had to put my good plates under the bed."],
]);
outside('emberstead', 'bryn', 'Bryn', [
  ['restored.d07,!cave_12.boss', "There's a man made of fire in the south cave! Ulla says I dreamed it. I didn't. He looked at me."],
  [null, "When I grow up I'm going to make a sword as big as me! Bigger!"],
]);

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
