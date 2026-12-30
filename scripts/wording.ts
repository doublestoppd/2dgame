// The words this game does not use, for tests/american and tests/banned_words, and for a look at any file of new lines:
//   npx tsx scripts/wording.ts <file>      (prints the number of each line that has one, and the word)

import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import type { Kind } from './playertext';

// ------------------------------------------------------------ American English
/** Spelling. Each stem with the endings it takes. */
const WORDS: readonly string[] = [
  // our / re / ce
  ...['colour', 'favour', 'flavour', 'honour', 'humour', 'rumour', 'labour', 'harbour', 'neighbour', 'savour', 'endeavour', 'parlour', 'vapour', 'odour', 'vigour', 'valour', 'splendour', 'clamour', 'glamour', 'behaviour', 'saviour', 'candour', 'fervour', 'rancour', 'ardour', 'demeanour', 'tumour', 'succour', 'armour']
    .flatMap((w) => [w, `${w}s`, `${w}ed`, `${w}ing`, `${w}er`, `${w}ers`, `${w}y`, `${w}ies`, `${w}ful`, `${w}less`, `${w}able`, `${w}ably`, `${w}ite`, `${w}ites`, `${w}hood`, `${w}hoods`, `${w}ly`, `${w}master`, `${w}masters`, `${w}al`]),
  ...['centre', 'metre', 'litre', 'theatre', 'fibre', 'lustre', 'sabre', 'sombre', 'spectre', 'calibre', 'meagre', 'kilometre', 'centimetre', 'reconnoitre'].flatMap((w) => [w, `${w}s`, `${w}d`]), 'centring',
  ...['licence', 'defence', 'offence', 'pretence'].flatMap((w) => [w, `${w}s`, `${w}less`]), 'practise', 'practised', 'practises', 'practising',
  // ise / yse
  ...['realis', 'recognis', 'apologis', 'organis', 'reorganis', 'synthesis', 'memoris', 'summaris', 'finalis', 'normalis', 'initialis', 'customis', 'minimis', 'maximis', 'optimis', 'emphasis', 'specialis', 'stabilis', 'visualis', 'generalis', 'prioritis', 'categoris', 'characteris', 'civilis', 'criticis', 'crystallis', 'equalis', 'familiaris', 'fertilis', 'harmonis', 'hypnotis', 'immunis', 'localis', 'materialis', 'mesmeris', 'mobilis', 'modernis', 'neutralis', 'patronis', 'polaris', 'randomis', 'socialis', 'standardis', 'sympathis', 'terroris', 'utilis', 'vandalis', 'vaporis', 'victimis', 'agonis', 'baptis', 'capitalis', 'colonis', 'economis', 'energis', 'jeopardis', 'legalis', 'pulveris', 'scrutinis', 'serialis', 'subsidis', 'symbolis', 'tranquillis', 'tyrannis', 'authoris', 'analys', 'paralys', 'catalys']
    .flatMap((w) => [`${w}e`, `${w}ed`, `${w}er`, `${w}ers`, `${w}ing`, `${w}ation`, `${w}ations`, `${w}able`]).filter((w) => !['emphasiser', 'analyser'].includes(w)),
  // double l and its kin
  ...['travell', 'cancell', 'levell', 'pencill', 'labell', 'modell', 'signall', 'channell', 'quarrell', 'tunnell', 'marvell', 'shovell', 'fuell', 'duell', 'funnell', 'panell', 'jewell', 'swivell', 'unravell', 'snivell', 'grovell', 'chisell', 'barrell', 'diall', 'totall', 'counsell', 'equall', 'initiall', 'pedall', 'trowell', 'towell', 'tinsell', 'bevell', 'apparell', 'trammell', 'revell', 'spirall']
    .flatMap((w) => [`${w}ed`, `${w}er`, `${w}ers`, `${w}ing`, `${w}ings`]), 'marvellous', 'marvellously', 'woollen', 'woollens', 'jewellery', 'fulfil', 'fulfils', 'fulfilment', 'enrol', 'enrols', 'skilful', 'skilfully', 'wilful', 'wilfully', 'instalment', 'instalments', 'instil', 'distil', 'appal',
  // single words
  ...['grey', 'plough', 'mould', 'storey', 'tyre', 'kerb', 'cheque', 'queue', 'plait', 'draught', 'gaol', 'moustache', 'programme', 'catalogue', 'pyjama', 'cosy', 'smoulder', 'manoeuvre', 'whisky', 'ageing', 'sceptic', 'mum', 'mam', 'fortnight', 'waggon', 'furore', 'acknowledgement', 'judgement', 'artefact', 'grannie', 'sulphur', 'aluminium', 'lorry', 'petrol', 'nappy', 'holdall', 'aeroplane', 'enquiry', 'haulier', 'yoghurt', 'liquorice', 'tonne', 'phoney', 'pedlar', 'snigger']
    .flatMap((w) => [w, `${w}s`, `${w}ed`, `${w}d`, `${w}ing`, `${w}y`, `${w}ish`, `${w}er`, `${w}ers`, `${w}ness`, `${w}al`, `${w}ism`, `${w}man`, `${w}share`]), 'queueing', 'manoeuvring', 'manoeuvrable', 'cosier', 'cosily', 'cosiness', 'lorries', 'enquiries', 'enquire', 'enquired', 'enquires', 'mums', 'nappies', 'programmes', 'greyish', 'mouldy', 'moulding', 'muuum',
  'learnt', 'burnt', 'spelt', 'dreamt', 'leant', 'spoilt', 'spilt', 'unburnt', 'sunburnt', 'whilst', 'amongst', 'amidst', 'towards', 'afterwards', 'upwards', 'downwards', 'outwards', 'inwards', 'forwards', 'homewards', 'eastwards', 'westwards', 'northwards', 'southwards', 'thrice', 'oughtn', 'shan', 'needn', 'daren', 'shall',
  'rubbish', 'knackered', 'bloke', 'blokes', 'cuppa', 'lad', 'lads', 'lass', 'lasses', 'chap', 'chaps', 'blimey', 'bloody', 'gobsmacked', 'wonky', 'bonkers', 'brolly', 'wellies', 'wellingtons', 'pram', 'postbox', 'skint', 'dodgy', 'faff', 'naff', 'spanner', 'crisps', 'treacle', 'maths', 'anticlockwise', 'fishmonger', 'ironmonger', 'greengrocer',
  ...['north', 'south'].flatMap((a) => ['east', 'west'].flatMap((b) => [`${a}-${b}`, `${a}-${b}s`, `${a}-${b}ern`, `${a}-${b}erly`])),
];
/** Turns of phrase. */
const PHRASES: readonly RegExp[] = [
  /\bfor ever\b/, /\bshort cuts?\b/, /\bmind the\b/, /\bmind (?:your|yourself)\b/, /\boff you go\b/, /\bhave (?:you|they|we|i) got\b/, /\bhas (?:he|she|it|\w+) got (?:a|an|any|the|some)\b/, /\bhaven't (?:you )?got\b/, /\bhasn't got\b/,
  /\bgo on,? then\b/, /\bcome on,? then\b/, /\boh,? dear\b/, /\bi should think\b/, /\bi dare ?say\b/, /\bever so\b/, /\bat the weekend\b/, /\bstraight away\b/, /\bin hospital\b/, /\bcross with\b/, /\bput the kettle on\b/, /\bright then\b/, /\bdone (?:the|my|their) washing\b/, /\bdon't fancy\b/, /\bgot to dash\b/, /\bpop (?:in|over|round|out)\b/, /\bround here\b/, /\bcome round\b/, /\bturn(?:ed)? round\b/, /\bround the (?:back|corner)\b/, /\ball round\b/, /\bquite right\b/, /\bmuck(?:ing)? about\b/,
];

const SET = new Set(WORDS);

/** What is British in a text. */
export function british(text: string): string[] {
  const t = text.toLowerCase().replace(/’/g, "'");
  const words = t.match(/[a-z]+(?:-[a-z]+)*/g) ?? [];
  const hits = words.flatMap((w) => (SET.has(w) ? [w] : w.includes('-') ? w.split('-').filter((x) => SET.has(x)) : []));
  for (const re of PHRASES) {
    const m = re.exec(t);
    if (m) hits.push(m[0]);
  }
  return hits;
}
// ------------------------------------------------------------ nobody gives a puzzle away
const SPELLS = /\b(?:Flame|Frost(?! Pike)|Telekinesis|Gale|Lightning|Revelation|Blink|Echo)(?:'s)?\b/;
const DO_TO = /\b(?:burn|set fire to|melt|thaw|freeze|blow (?:away|out|on)?|lift|move|push|pull|zap|shock|light|strike|hit|shoot|smash|cut)\b(?! by)[^.!?]{0,28}\b(?:roots?|vines?|thorns?|brambles?|ice|rocks?|boulders?|rubble|fog|mist|barriers?|wards?|coils?|turbines?|crystals?|switch(?:es)?|plates?|levers?|torch(?:es)?|pumps?|blades?|shells?|shields?|blocks?)\b/i;
/** A spell by its name, or what to do to a thing that is in the way. */
export function solution(text: string): string[] {
  const m = [SPELLS.exec(text)?.[0], DO_TO.exec(text)?.[0]];
  return m.filter((x) => x !== undefined);
}

// ------------------------------------------------------------ words and habits that are gone
/** What somebody says aloud, or reads in the world. */
const TOLD: ReadonlySet<Kind> = new Set<Kind>(['say', 'choice', 'letter', 'caption', 'thing', 'npc', 'door', 'quest', 'ending']);
/** Not part of the game. */
const OUTSIDE: ReadonlySet<Kind> = new Set<Kind>(['editor', 'readme', 'page', 'debug']);
/** Names that keep a word of the list. */
const NAMES = /\b(?:Whispering Tower|Whisper Vault|Ancient Crossroads)\b\.?/g;
/** Words nobody has explained, or that are only ours (PLAYER_KNOWLEDGE.md, part 0). */
const GONE = /\b(?:aetherstones?|aetherians?|nexus|rifts?|relays?|sael|durn|relics?|tiers?|fields of ruin|broken settlement)\b/i;
/** Fog and incense. */
const PURPLE = /\b(?:whisper(?:s|ed|ing)?|hum(?:s|med|ming)?|hush(?:ed)?|ancient|tapestry|shimmer(?:s|ed|ing)?|naught|behold|alas|thee|thou|'tis)\b/i;
/** "A key." "Rope." "The well." */
const BARE_NOUN = /(?:^|[.!?] )(?:(?:An?|The|Some|One|Two) )?([A-Za-z]+)\.(?= |$)/g;

/** What is wrong with a text of this kind, in a few words each. `names`: what may stand as a sentence of its own. */
export function banned(text: string, kind: Kind, names: ReadonlySet<string> = new Set()): string[] {
  if (OUTSIDE.has(kind)) return [];
  const bad: string[] = [];
  const t = text.replace(NAMES, 'Name,');
  const gone = GONE.exec(t);
  if (gone) bad.push(`"${gone[0]}"`);
  if (TOLD.has(kind) || kind === 'hint') {
    if (TOLD.has(kind)) {
      const g = /\bguardians?\b/i.exec(t);
      if (g) bad.push(`"${g[0]}"`);
    }
    // (Somebody may say what the Whispering Tower does. The tower is called that.)
    const p = PURPLE.exec(/Whispering Tower/.test(text) ? t.replace(/\bwhisper(?:s|ed|ing)?\b/gi, '') : t);
    if (p) bad.push(`"${p[0]}"`);
    const but = /\b(?:not|n't) (?:just |only |because |for |a |an |the |to |out of )?[\w' ]{2,24}, but (?:because|for|a|an|the|to|out of|also)\b/i.exec(t);
    if (but) bad.push(`"${but[0]}"`);
  }
  // (The floors of a dungeon are "Forgotten Mines - Deep Lode" on the map.)
  if (/[\u2012-\u2015]/.test(t) || (/ - |--/.test(t) && kind !== 'place' && kind !== 'ui')) bad.push('a dash');
  if (/;/.test(t.replace(/&\w+;/g, '')) && kind !== 'ui') bad.push('a semicolon');
  if (kind === 'thing' || kind === 'keepsake') for (const m of t.matchAll(BARE_NOUN)) if (!names.has(m[1]!.toLowerCase())) bad.push(`"${m[0].replace(/^[.!?] /, '')}" is a noun and a period`);
  return bad;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [i, l] of readFileSync(process.argv[2]!, 'utf8').split('\n').entries()) {
    const hits = [...british(l), ...banned(l, 'say'), ...solution(l)];
    if (hits.length > 0) console.log(`${i + 1}: ${hits.join(', ')}: ${l.slice(0, 160)}`);
  }
}
