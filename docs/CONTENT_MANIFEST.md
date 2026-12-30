# Content manifest

> This file is GENERATED. Do not edit it by hand: run `npm run manifest` and it is rewritten from the real data
> (`public/maps/*.json` and `src/content/**/*.json`). Every number below is a count of what the game actually
> loads. "Target" is the full-game figure from the design reference; "compact minimum" is the lower end of the
> fallback range the directive authorised for a compact complete build.

## Summary against the targets

| What | Design target | Compact minimum | Actual | Met? |
| --- | --- | ---: | ---: | --- |
| Main dungeons | 8 | 8 | 8 | yes (full target) |
| Final area | 1 | 1 | 1 | yes (full target) |
| Geographic regions (planning grid) | 8 | - | 8 | yes (full target) |
| Settlements | 8 | 8 | 8 | yes (full target) |
| Waystones | 9-10 (design 16; fewer and further apart) | 9 | 10 | yes (full target) |
| Heart fragments | 48 (compact 24-48) | 24 | 34 | yes (compact minimum) |
| Distinct rings obtainable | 30 (compact 16-30) | 16 | 24 | yes (compact minimum) |
| Optional caves / grottos | about 24 (compact 12-24) | 12 | 12 | yes (compact minimum) |
| Side quests | 32 (compact 16-32) | 16 | 20 | yes (compact minimum) |
| Fishing locations | 12 (compact 8-12) | 8 | 11 | yes (compact minimum) |
| Optional boss encounters | 8 (compact 4-8) | 4 | 6 | yes (compact minimum) |
| Dungeon rooms, all dungeons | 236 (draft) | - | 160 | below the draft (see note) |
| Dungeon floors, all dungeons | 17 (draft) | - | 17 | yes (full target) |
| Small keys, all dungeons | 36 (draft) | - | 36 | yes (full target) |

Maximum health: the hero starts with 3 hearts and every 4 fragments add one, so 34 fragments give 11 hearts at most (2 fragment(s) left over).
Note on "below the draft": the design calls its per-dungeon room, floor and key numbers "concept drafts" and the directive explicitly allows compact dungeons. The per-dungeon table below checks each dungeon against the compact room range for its tier.

## Maps

| Kind | Maps |
| --- | ---: |
| Overworld (Aldermere) | 1 |
| Final region (Shattered Veil + citadel) | 2 |
| Dungeon floors (8 dungeons) | 17 |
| Optional caves | 12 |
| Settlement interiors | 27 |
| **Total** | 59 |

By the `kind` field stored in the files: dungeon 18, interior 39, overworld 2.
A new game starts on map `overworld` at spawn `start`.

## Overworld

- Size: 160 x 108 tiles = 16 x 12 screens (one screen is 10 x 9 tiles). 167 of them can be entered; the rest is blank.
- Regions on the planning grid (`REGION_GRID` in `content-src/lib/places.ts`): 8 - Willowbrook and the south (1, 22 cells), The Elderwood (2, 22 cells), The Crossroads (3, 19 cells), The Lake (4, 15 cells), The Mountains (5, 19 cells), The Snowfields (6, 20 cells), The Desert and the Ash (7, 26 cells), The Marsh (8, 24 cells).
- Things placed: 224 enemies, 67 characters, 22 signs, 14 chests, 31 loose items, 38 spell obstacles, 12 rest points, 48 doors and entrances, 46 map markers.

### Settlements

| Settlement | Interiors | Interior maps |
| --- | ---: | --- |
| Frostwick | 3 | Sunniva's Cabin (`fw_house1`), The Forty Stones Inn (`fw_inn`), Yorick's Winter Stores (`fw_shop`) |
| Stonehaven | 3 | Dorrum's Forge (`sh_forge`), Stonehaven Hall (`sh_hall`), Kessa's Stoneworks (`sh_shop`) |
| Leafhollow | 3 | Elder Thistlewane's Bower (`lh_elder`), Mosswick Burrow (`lh_house1`), Burrlin's Root Cellar (`lh_shop`) |
| Stillwater | 3 | Old Garrow's House (`sw_house1`), The Still Lantern Inn (`sw_inn`), Quill's Lakeside Trade (`sw_shop`) |
| Sunwell | 3 | Well Keeper House (`su_house1`), Sunwell Market Hall (`su_market`), Sage Halvenne's Study (`su_sage`) |
| Reedbank | 3 | Elder Wenna's Stilt House (`rb_elder`), Grave Keeper's House (`rb_house1`), Sedge's Stilt Store (`rb_shop`) |
| Willowbrook | 6 | Corwin's Boatyard (`wb_boatshop`), Elder Maren's House (`wb_elder`), Your House (`wb_home`), Odette's Cottage (`wb_house1`), Hobb's General Store (`wb_store`), Marta's Tackle (`wb_tackle`) |
| Emberstead | 3 | The Great Forge (`em_forge`), Old Tavin's House (`em_house1`), Cinda's Cinder Goods (`em_shop`) |

### Waystones (fast travel)

1. Willowbrook (`willowbrook`)
2. Lighthouse (`dark_lighthouse`)
3. Leafhollow (`leafhollow`)
4. Stillwater (`stillwater`)
5. Stonehaven (`stonehaven`)
6. Frostwick (`frostwick`)
7. Whale's Ribs (`whales_ribs`)
8. Reedbank (`reedbank`)
9. Sunwell (`sunwell`)
10. Emberstead (`emberstead`)

### Fishing spots

| # | Map | Tile | Fish table |
| ---: | --- | --- | --- |
| 1 | overworld | 52, 14 | north |
| 2 | overworld | 114, 14 | north |
| 3 | overworld | 92, 52 | lake |
| 4 | overworld | 93, 60 | lake |
| 5 | overworld | 34, 67 | marsh |
| 6 | overworld | 12, 79 | marsh |
| 7 | overworld | 85, 75 | lake |
| 8 | overworld | 55, 84 | common |
| 9 | overworld | 93, 82 | common |
| 10 | overworld | 124, 88 | lava |
| 11 | overworld | 76, 106 | common |

Fish tables: common (4 kinds), lake (4 kinds), marsh (4 kinds), north (4 kinds), lava (4 kinds). 20 different fish in all.

### Optional caves

| Cave | Map | Rooms | Chests | Enemies | Optional boss | Notable reward |
| --- | --- | ---: | ---: | ---: | --- | --- |
| Mossy Hollow | `cave_01` | 1 | 3 | 3 | - | Heartseed, heart fragment |
| Rootmaw Burrow | `cave_02` | 2 | 0 | 2 | opt_rootmaw | Winter Jar, heart fragment |
| Dripping Grotto | `cave_03` | 2 | 2 | 2 | - | Glowworm Jar |
| Gloomwing Roost | `cave_04` | 2 | 0 | 3 | opt_gloomwing | Lodestone Ring |
| Windy Pit | `cave_05` | 2 | 2 | 3 | - | Starmetal Ore, Feather Ring |
| Cragback Den | `cave_06` | 2 | 1 | 2 | opt_cragback | Cragback Ring |
| Frostcap Grotto | `cave_07` | 2 | 3 | 3 | - | Frostcap |
| Rimefang Lair | `cave_08` | 2 | 0 | 3 | opt_rimefang | heart fragment |
| Glass Warren | `cave_09` | 3 | 1 | 4 | opt_glass_scarab | Glasswing Ring |
| Whisper Vault | `cave_10` | 2 | 3 | 4 | - | Soul Lantern |
| Sundered Gallery | `cave_11` | 2 | 2 | 2 | - | crowns |
| Cinder Throne | `cave_12` | 3 | 1 | 3 | opt_cinderlord | heart fragment |

### Final region

| Map | Size (tiles) | Rooms | Enemies | Characters | Boss |
| --- | --- | ---: | ---: | ---: | --- |
| The Shattered Veil (`veil`) | 40 x 36 | - | 11 | 7 | - |
| Vaelkor's Citadel (`veil_citadel`) | 30 x 45 | 6 | 4 | 0 | vaelkor |

## Dungeons

| Dungeon | Tier | Floors | Rooms | Compact range | Draft rooms | Rooms met? | Small keys | Key doors | Chests | Enemies | Enemy kinds | Signs |
| --- | ---: | ---: | ---: | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| D01 Overgrown Sanctuary | 1 | 1 | 17 | 10-16 | 20 | yes (compact) | 3 | 3 | 9 | 18 | 6 | 2 |
| D02 Sunken Palace | 1 | 1 | 14 | 10-16 | 20 | yes (compact) | 3 | 3 | 8 | 18 | 6 | 2 |
| D03 Forgotten Mines | 2 | 2 | 17 | 12-20 | 26 | yes (compact) | 4 | 4 | 8 | 18 | 6 | 2 |
| D04 Whispering Tower | 2 | 3 | 18 | 12-20 | 26 | yes (compact) | 4 | 4 | 11 | 19 | 6 | 3 |
| D05 Buried Citadel | 3 | 2 | 22 | 14-24 | 32 | yes (compact) | 5 | 5 | 12 | 21 | 6 | 2 |
| D06 Hollow Crypt | 3 | 2 | 20 | 14-24 | 32 | yes (compact) | 5 | 5 | 11 | 21 | 5 | 9 |
| D07 Shattered Fortress | 4 | 3 | 25 | 16-30 | 40 | yes (compact) | 6 | 6 | 12 | 26 | 6 | 2 |
| D08 Fractured Temple | 4 | 3 | 27 | 16-30 | 40 | yes (compact) | 6 | 6 | 11 | 22 | 6 | 3 |

Totals: 17 floors, 160 rooms, 36 small keys, 36 key doors, 82 chests, 163 enemies placed.

### D01 - Overgrown Sanctuary (tier 1)

- Floors: 1 (`d01_f1` 50 x 54 tiles, 17 rooms). Design draft: 1 floor(s), 20 rooms, 3 small keys.
- Spell: Flame - ancient tablet in the room of the miniboss (charged by `d01.warden`).
- Miniboss: `d01_warden`. Boss: `d01_hollow_bloom`.
- Small keys 3 / key doors 3; gateway (boss) doors 1; gateway key yes; map yes; compass yes; relic pedestals 1; rest points 1.
- Chests 9, signs and inscriptions 2, enemies placed 18 of 6 kinds: Husk Sentinel, Mossling, Snag, Pod Drummer, Thorncrawler, Snapvine.

### D02 - Sunken Palace (tier 1)

- Floors: 1 (`d02_f1` 50 x 36 tiles, 14 rooms). Design draft: 1 floor(s), 20 rooms, 3 small keys.
- Spell: Frost - ancient tablet in the room of the miniboss (charged by `d02.sentinel`).
- Miniboss: `d02_sentinel`. Boss: `d02_abyssal_maw`.
- Small keys 3 / key doors 3; gateway (boss) doors 1; gateway key yes; map yes; compass yes; relic pedestals 1; rest points 1.
- Chests 8, signs and inscriptions 2, enemies placed 18 of 6 kinds: Chandelier Jelly, Brine Slime, Fountain Bearer, Spout Carp, Harpoon Urchin, Vase Octopus.

### D03 - Forgotten Mines (tier 2)

- Floors: 2 (`d03_f1` 30 x 36 tiles, 9 rooms; `d03_f2` 30 x 36 tiles, 8 rooms). Design draft: 2 floor(s), 26 rooms, 4 small keys.
- Spell: Telekinesis - ancient tablet in the room of the miniboss (charged by `d03.burrower`).
- Miniboss: `d03_burrower`. Boss: `d03_crystal_colossus`.
- Small keys 4 / key doors 4; gateway (boss) doors 1; gateway key yes; map yes; compass yes; relic pedestals 1; rest points 1.
- Chests 8, signs and inscriptions 2, enemies placed 18 of 6 kinds: Mine Lantern, Lamp Mole, Cart Lurker, Ironback, Spike Dancer, Powder Tick.

### D04 - Whispering Tower (tier 2)

- Floors: 3 (`d04_f1` 30 x 18 tiles, 6 rooms; `d04_f2` 30 x 27 tiles, 6 rooms; `d04_f3` 30 x 27 tiles, 6 rooms). Design draft: 3 floor(s), 26 rooms, 4 small keys.
- Spell: Gale - ancient tablet in the room of the miniboss (charged by `d04.sentinel`).
- Miniboss: `d04_storm_sentinel`. Boss: `d04_tempest_wyrm`.
- Small keys 4 / key doors 4; gateway (boss) doors 1; gateway key yes; map yes; compass yes; relic pedestals 1; rest points 1.
- Chests 11, signs and inscriptions 3, enemies placed 19 of 6 kinds: Echo Horn, Loose Kite, Grumble Cloud, Weathercock, Tower Swift, Storm Husk.

### D05 - Buried Citadel (tier 3)

- Floors: 2 (`d05_f1` 50 x 36 tiles, 12 rooms; `d05_f2` 40 x 27 tiles, 10 rooms). Design draft: 2 floor(s), 32 rooms, 5 small keys.
- Spell: Lightning - ancient tablet in the room of the miniboss (charged by `d05.mini`).
- Miniboss: `d05_arc_sentinel`. Boss: `d05_living_engine`.
- Small keys 5 / key doors 5; gateway (boss) doors 1; gateway key yes; map yes; compass yes; relic pedestals 1; rest points 1.
- Chests 12, signs and inscriptions 2, enemies placed 21 of 6 kinds: Press Golem, Winder Jackal, Coil Warden, Relay Twin, Coil Beetle, Loose Spark.

### D06 - Hollow Crypt (tier 3)

- Floors: 2 (`d06_f1` 40 x 27 tiles, 12 rooms; `d06_f2` 40 x 27 tiles, 8 rooms). Design draft: 2 floor(s), 32 rooms, 5 small keys.
- Spell: Revelation - ancient tablet in the room of the miniboss (charged by `d06.keeper`).
- Miniboss: `d06_faceless_keeper`. Boss: `d06_the_unseen`.
- Small keys 5 / key doors 5; gateway (boss) doors 1; gateway key yes; map yes; compass yes; relic pedestals 1; rest points 1.
- Chests 11, signs and inscriptions 9, enemies placed 21 of 5 kinds: Bone Warden, Candle Widow, Grave Stork, Shroud, Mirror Mourner.

### D07 - Shattered Fortress (tier 4)

- Floors: 3 (`d07_f1` 40 x 27 tiles, 9 rooms; `d07_f2` 40 x 27 tiles, 9 rooms; `d07_f3` 30 x 36 tiles, 7 rooms). Design draft: 3 floor(s), 40 rooms, 6 small keys.
- Spell: Blink - ancient tablet in the room of the miniboss (charged by `d07.knight`).
- Miniboss: `d07_rift_knight`. Boss: `d07_severed_titan`.
- Small keys 6 / key doors 6; gateway (boss) doors 1; gateway key yes; map yes; compass yes; relic pedestals 1; rest points 1.
- Chests 12, signs and inscriptions 2, enemies placed 26 of 6 kinds: Wall Guard, Flying Tongs, Mortar Toad, Marching Banner, Drain Gargoyle, Slag Pike.

### D08 - Fractured Temple (tier 4)

- Floors: 3 (`d08_f1` 40 x 27 tiles, 8 rooms; `d08_f2` 40 x 27 tiles, 9 rooms; `d08_f3` 40 x 27 tiles, 10 rooms). Design draft: 3 floor(s), 40 rooms, 6 small keys.
- Spell: Echo - ancient tablet in the room of the miniboss (charged by `d08.miniboss`).
- Miniboss: `d08_choirmaster`. Boss: `d08_veilkeeper`.
- Small keys 6 / key doors 6; gateway (boss) doors 1; gateway key yes; map yes; compass yes; relic pedestals 1; rest points 1.
- Chests 11, signs and inscriptions 3, enemies placed 22 of 6 kinds: Column Snake, Lost Doorway, Torn Snag, Shield Sentinel, Lamplighter, Bell Child.

## Spells

| Spell | From | Tier | Cooldown (s) | How it is obtained |
| --- | --- | ---: | ---: | --- |
| Flame | D01 Overgrown Sanctuary | 1 | 1 | ancient tablet in the room of the miniboss (charged by `d01.warden`) |
| Frost | D02 Sunken Palace | 1 | 1.2 | ancient tablet in the room of the miniboss (charged by `d02.sentinel`) |
| Telekinesis | D03 Forgotten Mines | 2 | 0.8 | ancient tablet in the room of the miniboss (charged by `d03.burrower`) |
| Gale | D04 Whispering Tower | 2 | 1 | ancient tablet in the room of the miniboss (charged by `d04.sentinel`) |
| Lightning | D05 Buried Citadel | 3 | 1.5 | ancient tablet in the room of the miniboss (charged by `d05.mini`) |
| Revelation | D06 Hollow Crypt | 3 | 8 | ancient tablet in the room of the miniboss (charged by `d06.keeper`) |
| Blink | D07 Shattered Fortress | 4 | 1.2 | ancient tablet in the room of the miniboss (charged by `d07.knight`) |
| Echo | D08 Fractured Temple | 4 | 1 | ancient tablet in the room of the miniboss (charged by `d08.miniboss`) |

## Bosses

| Group | Count | Boss ids |
| --- | ---: | --- |
| Dungeon bosses (close a gateway, leave a relic) | 8 | `d01_hollow_bloom`, `d02_abyssal_maw`, `d03_crystal_colossus`, `d04_tempest_wyrm`, `d05_living_engine`, `d06_the_unseen`, `d07_severed_titan`, `d08_veilkeeper` |
| Dungeon minibosses | 8 | `d01_warden`, `d02_sentinel`, `d03_burrower`, `d04_storm_sentinel`, `d05_arc_sentinel`, `d06_faceless_keeper`, `d07_rift_knight`, `d08_choirmaster` |
| Optional bosses (caves) | 6 | `opt_rootmaw` in Rootmaw Burrow, `opt_gloomwing` in Gloomwing Roost, `opt_cragback` in Cragback Den, `opt_rimefang` in Rimefang Lair, `opt_glass_scarab` in Glass Warren, `opt_cinderlord` in Cinder Throne |
| Final boss | 1 | `vaelkor` in Vaelkor's Citadel |
| **Total placed** | 23 | 23 boss programs in `src/game/bosses/` |

## Heart fragments

| Source | Fragments |
| --- | ---: |
| Lying in the world (pickups) | 16 |
| In chests | 7 |
| Dropped by optional bosses | 3 |
| Sold in shops (one each) | 3 |
| Quest rewards (script gives) | 5 |
| **Total** | 34 |

- Mossy Hollow (cave_01) - chest
- Rootmaw Burrow (cave_02) - dropped by opt_rootmaw
- Rimefang Lair (cave_08) - dropped by opt_rimefang
- Cinder Throne (cave_12) - dropped by opt_cinderlord
- Overgrown Sanctuary (d01_f1) - chest
- Sunken Palace (d02_f1) - lying in the open
- Forgotten Mines - Deep Lode (d03_f2) - lying in the open
- Whispering Tower (d04_f1) - chest
- Buried Citadel (d05_f1) - chest
- Hollow Crypt (d06_f1) - chest
- Shattered Fortress - Bastion (d07_f1) - chest
- Fractured Temple - Cloister (d08_f2) - chest
- Aldermere (overworld) - lying in the open x 12
- Aldermere (overworld) - hidden pickup (needs Revelation) x 2
- Hobb's General Store (wb_store) - shop, 90 crowns, sold once
- Quill's Lakeside Trade (sw_shop) - shop, 150 crowns, sold once
- Zafira's Market Stall (su_market) - shop, 280 crowns, sold once
- quest "The Small Coat" - quest reward from Forgemaster Dagny
- quest "Lanterns on the Lake" - quest reward from Lisbet
- quest "Clean Water for the Well" - quest reward from Nadim
- quest "A Fish for the Dog" - quest reward from Nell
- quest "Oswin's Letter" - quest reward from Old Brannoch

No main dungeon boss gives a heart or a fragment (checked above: fragments from bosses come only from optional cave bosses).

## Rings

24 rings are defined in `src/content/rings/rings.json`; 24 of them can be obtained in the game. Two can be worn at once.

| Ring | Id | What it does | Where it is obtained |
| --- | --- | --- | --- |
| Ember Ring | `ember` | Lava hurts you less. | Overgrown Sanctuary (d01_f1) - chest |
| Ring of Tides | `tides` | You swim much faster. | Sunken Palace (d02_f1) - chest |
| Ring of Stability | `stability` | Hits don't knock you back. | Forgotten Mines (d03_f1) - chest |
| Ring of Haste | `haste` | You walk faster. | Whispering Tower - Storm Crown (d04_f3) - chest |
| Ring of Vigor | `vigor` | You stay safe much longer after you're hit. | Citadel Deep Works (d05_f2) - chest |
| Ring of Shadows | `shadows` | Enemies must be much closer to see you. | Hollow Crypt - Deep Halls (d06_f2) - chest |
| Nimble Ring | `nimble` | You can dodge again sooner. | Shattered Fortress - Ramparts (d07_f2) - hidden chest (needs Revelation) |
| Ring of Protection | `protection` | Hits that take a whole heart or more hurt half a heart less. | Fractured Temple - Inner Fracture (d08_f3) - chest |
| Angler's Ring | `angler` | Bites last longer and rare fish bite more often. | quest "Five Fish for Marta" - quest reward from Marta |
| Netmender's Ring | `netmender` | You get more crowns for each fish. | quest "The Mirror Carp" - quest reward from Old Garrow |
| Ring of Fortune | `fortune` | Enemies drop twice as many crowns. | Zafira's Market Stall (su_market) - shop, 400 crowns, sold once |
| Lodestone Ring | `magnet` | Hearts and crowns fly to you from far away. | Gloomwing Roost (cave_04) - dropped by opt_gloomwing |
| Magnet Band | `lodestone` | Hearts and crowns fly to you from a little farther away. | Quill's Lakeside Trade (sw_shop) - shop, 120 crowns, sold once |
| Ring of Recovery | `recovery` | Your hearts slowly refill. | quest "A Stove for Hilde" - quest reward from Dorrum |
| Hearthstone Ring | `hearth` | Your hearts refill very slowly. | Yorick's Winter Stores (fw_shop) - shop, 180 crowns, sold once |
| Cragback Ring | `might` | Your Strike does more damage. | Cragback Den (cave_06) - dropped by opt_cragback |
| Farsight Ring | `reach` | Your wand shots fly farther. | Kessa's Stoneworks (sh_shop) - shop, 200 crowns, sold once |
| Glasswing Ring | `focus` | You can cast spells again sooner. | Glass Warren (cave_09) - dropped by opt_glass_scarab |
| Marshward Ring | `antidote` | Poisoned water doesn't hurt you. | quest "Marsh Fever" - quest reward from Elder Wenna |
| Feather Ring | `feather` | Falling into pits doesn't hurt you. | Windy Pit (cave_05) - chest |
| Brook Ring | `brook` | You swim a little faster. | Corwin's Boatyard (wb_boatshop) - shop, 60 crowns, sold once |
| Strider's Band | `stride` | You walk a little faster. | Burrlin's Root Cellar (lh_shop) - shop, 80 crowns, sold once |
| Dusk Band | `dusk` | Enemies must be a little closer to see you. | Sedge's Stilt Store (rb_shop) - shop, 220 crowns, sold once |
| Bulwark Band | `bulwark` | You stay safe a little longer after you're hit. | Cinda's Cinder Goods (em_shop) - shop, 300 crowns, sold once |

## Side quests

20 quests in `src/content/quests/quests.json`.

| Quest | Id | Giver | Rewards (from the quest scripts) |
| --- | --- | --- | --- |
| A Pie for Elder Maren | `q_wb_pie` | Odette | 25 crowns |
| Five Fish for Marta | `q_wb_lure` | Marta | Angler's Ring |
| A Fish for the Dog | `q_wb_dog` | Nell | heart fragment |
| A Plank for Corwin | `q_wb_boat` | Corwin | 60 crowns |
| The Heartseed | `q_lh_seed` | Elder Thistlewane | 70 crowns, Red Tonic |
| Forty Jars | `q_lh_burrow` | Burrlin | 80 crowns, Red Tonic |
| The Mirror Carp | `q_sw_catch` | Old Garrow | Netmender's Ring |
| A Letter for Stonehaven | `q_sw_letter` | Brisa | Iron Hoops, 40 crowns, Golden Tonic, 40 crowns |
| Lanterns on the Lake | `q_sw_festival` | Lisbet | Oilskin Lantern, heart fragment |
| A Hammer for Two Hands | `q_sh_ore` | Dorrum | 120 crowns |
| The Cragback | `q_sh_warden` | Granit | 150 crowns |
| A Stove for Hilde | `q_sh_stove` | Dorrum | Ring of Recovery |
| Oswin's Letter | `q_fw_apprentice` | Old Brannoch | heart fragment |
| A Frost Pike for Sunniva | `q_fw_ice` | Sunniva | 100 crowns, Golden Tonic |
| The Third Cart | `q_su_scarab` | Zafira | 200 crowns |
| Clean Water for the Well | `q_su_well` | Nadim | heart fragment |
| Marsh Fever | `q_rb_remedy` | Elder Wenna | Marshward Ring |
| Two Shadows | `q_rb_shadows` | Odalie | 40 crowns, Golden Tonic |
| A Cinder Eel for Tavin | `q_em_eel` | Old Tavin | 250 crowns |
| The Small Coat | `q_em_quench` | Forgemaster Dagny | heart fragment |

## Shops

| Shop | Map | Stock |
| --- | --- | --- |
| Hobb's General Store | `wb_store` | Red Tonic 30c, Fine Bait 4c, heart fragment 90c (once) |
| Marta's Tackle | `wb_tackle` | Fine Bait 4c, Red Tonic 30c |
| Corwin's Boatyard | `wb_boatshop` | Fine Bait 4c, Brook Ring 60c (once) |
| Burrlin's Root Cellar | `lh_shop` | Red Tonic 30c, Fine Bait 4c, Strider's Band 80c (once) |
| Quill's Lakeside Trade | `sw_shop` | Red Tonic 32c, Fine Bait 4c, Magnet Band 120c (once), heart fragment 150c (once) |
| Kessa's Stoneworks | `sh_shop` | Red Tonic 35c, Fine Bait 4c, Farsight Ring 200c (once) |
| Yorick's Winter Stores | `fw_shop` | Red Tonic 35c, Fine Bait 4c, Golden Tonic 75c, Hearthstone Ring 180c (once) |
| Zafira's Market Stall | `su_market` | Red Tonic 40c, Golden Tonic 80c, Fine Bait 4c, Ring of Fortune 400c (once), heart fragment 280c (once) |
| Sedge's Stilt Store | `rb_shop` | Red Tonic 40c, Golden Tonic 80c, Fine Bait 4c, Dusk Band 220c (once) |
| Cinda's Cinder Goods | `em_shop` | Red Tonic 45c, Golden Tonic 85c, Fine Bait 4c, Bulwark Band 300c (once) |

## Characters, scripts and enemies

- Characters placed on maps: 117 (85 different names). 67 stand outdoors on the overworld, 42 indoors, 7 in the Shattered Veil. Cutscenes add more at run time.
- Scripts (dialogue and cutscenes): 246 in 29 files under `src/content/scripts/`.
- Character looks: 71. Carryable items: 33. Ending and credit texts: 1.
- Enemy kinds defined: 95 (in 12 files under `src/content/enemies/`); 91 of them are placed on maps; 436 enemies placed in all.

Defined but not placed on any map (bosses may still summon them): breach_drifter, breach_mite, breach_ram, d06_false_copy.

| Enemy file | Kinds | Names |
| --- | ---: | --- |
| `caves.json` | 9 | Mushroom Slime, Grub Train, Whistler Bat, Rock Crab, Icicle Bat, Singing Geode, Funnel Jaw, Gloom Twin, Coal Juggler |
| `common.json` | 28 | Meadow Slime, Bog Lantern, Hay Roller, Bark Moth, Reed Pike, Dune Roller, Drift Hare, Ember Crawler, Wayside Cairn, Snag, Split Stag, Ledge Ram, Bucket Crab, Clockhead, Runaway Turnip, Sheaf Crow, Bramble Hog, Stump Toad, Twig Strider, Net Skimmer, Stone Dropper, Post Owl, Floe Tusker, Jar Cobra, Glass Ticks, Crucible Snail, Stilt Croaker, Gnat Cloud |
| `d01.json` | 6 | Mossling, Thorncrawler, Pod Drummer, Snapvine, Snag, Husk Sentinel |
| `d02.json` | 6 | Brine Slime, Vase Octopus, Spout Carp, Harpoon Urchin, Fountain Bearer, Chandelier Jelly |
| `d03.json` | 6 | Powder Tick, Lamp Mole, Spike Dancer, Cart Lurker, Ironback, Mine Lantern |
| `d04.json` | 6 | Loose Kite, Weathercock, Tower Swift, Grumble Cloud, Storm Husk, Echo Horn |
| `d05.json` | 6 | Relay Twin, Winder Jackal, Loose Spark, Coil Beetle, Coil Warden, Press Golem |
| `d06.json` | 6 | Candle Widow, Grave Stork, Bone Warden, Mirror Mourner, Shroud, False Image |
| `d07.json` | 6 | Slag Pike, Flying Tongs, Marching Banner, Wall Guard, Mortar Toad, Drain Gargoyle |
| `d08.json` | 6 | Torn Snag, Lamplighter, Shield Sentinel, Bell Child, Column Snake, Lost Doorway |
| `opening.json` | 3 | Breach Mite, Breach Drifter, Breach Ram |
| `veil.json` | 7 | Fold Crane, Compass Walker, Loose Hymnal, Drifting Garden, Unmoored One, Hourglass Walker, Ruin Tortoise |

## Music and sound

- Music tracks: 17 (title, field, town, cave, dungeon, d01, d02, d03, d04, d05, d06, d07, d08, boss, finalboss, veil, ending). 11 alternative names point at these. Maps ask for: cave, d01, d02, d03, d04, d05, d06, d07, d08, field, town, veil.
- Sound effects: 110 (blip, charge, menu, move, tick, select, deny, error, swing, spin_1, spin_2, spin_3, spin_full, spin_lost, spin, hit, hurt, die, death, bite, shoot, enemy_shot, dodge, clang, slam, burst, burn, ignite, freeze, fall, emerge, splash, thunder, rumble, wind, step, push, lean, scrape, settle, stuck, stuck_heavy, sink, plate_down, plate_up, plate_light, rattle, rattle_big, barred, chime, crumble, ping, tink, whir, crackle, creak, hush, hum, door, open, shut, switch, unlock, bark, baa, honk, cluck, quack, mew, whine, ribbit, chirp, portal, item, chest, coin, heal, power, quest, relic, fanfare, magic, cast_flame, cast_frost, cast_telekinesis, cast_gale, cast_lightning, cast_revelation, cast_blink, cast_echo, echo_strike, echo_gone, echo_hurt, echo_broken, echo_lost, echo_streak, bell_a, bell_b, bell_chord, bell_far, bell_gate, knock, tag_click, hammer_stop, bell_hood, bell_tick, guard_slide, guard_turn, way_kept, shield_clang).
- All of it is synthesised by the code in `src/platform/audio.ts` from the note data in `src/platform/audio/songs.ts`; there are no audio files.
