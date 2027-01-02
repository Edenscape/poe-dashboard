/* Strats view, second file: the Map setups and Atlas choices tabs (strats.js has the Genesis tree, the tree map and the tab row).
 * Node positions and wording: the game's 1.0 Atlas (RePoE, poe2db). Waystone and tablet modifiers: the game's own lists, top tier.
 * Advice is marked by where it comes from: g = guides agree, m = a judgement from the node's numbers, p = today's prices. */
(() => {
const KIT = window.StratsKit; if (!KIT) return;
const { mk, Stage, readPrices } = KIT;
const NODES = [
[182,3687,-2447,"exp",2,"Strategic Advantage",["Improve Explosives used within Expeditions and Grand Expeditions"]],
[317,-2646,-3403,"del",0,"Grand Mirror Chance",[]],
[379,3701,-3848,"exp",2,"Cultivate the Sea",["Ocean and Island Areas are also considered to be another Biome"]],
[717,-320,-4245,"core",2,"Grass Mastery",["Select a bonus within Grass Areas"]],
[965,3489,-6027,"aby",2,"Balance of Power",["Select the Abyss Faction you encounter in non-Fissure Abysses"]],
[1126,4063,-1207,"tem",1,"The Lost Architect",["Zantipi's Medallion can be found from Unique Monsters in the Temple"]],
[1242,988,-894,"core",2,"Well-equipped Opponents",["Rogue Exiles have 100% increased chance to be using items requiring certain attributes","20% increased Rarity of Items Dropped by Rogue Exiles of the chosen attribute"]],
[1621,664,-1565,"core",1,"Eons of Domination",["20% increased Rarity of Items dropped by Map Bosses","Overseer Precursor Tablets can drop from Powerful Map Bosses","10% increased Quantity of Waystones dropped by Map Bosses","15% increased Rarity of Items Dropped by Unique Monsters"]],
[1686,-3144,-615,"bre",0,"Wombgift Quantity",[]],
[1948,414,-2717,"core",0,"Greater Gifts",[]],
[1963,819,-686,"core",1,"Fellow Outcasts",["300% increased chance of Rogue Exiles","10% chance for Rogue Exiles to drop an additional Waystone"]],
[2098,2681,-2504,"exp",1,"Gaining Traction",["Verisium Remnants have 50% increased Monster Rarity per Remnant Completed in Area"]],
[2270,3343,-1701,"tem",1,"Xipocado's Machinations",["1% increased effect of Room Temple Modifiers for each different Room in the Temple"]],
[2311,-3803,-3343,"del",1,"Come on! Face me!",["25% increased chance to manifest additional Unique Boss Shards within Delirium Fog","Slaying Unique Monsters pauses the Delirium Mirror Timer for 10 seconds"]],
[2427,-655,-4245,"core",2,"Water Mastery",["Select a bonus within Water Areas"]],
[2479,-3312,-3546,"del",0,"Grand Mirror Chance",[]],
[2691,-3523,-1622,"bre",0,"Wombgift Quantity",[]],
[3240,3274,-4826,"aby",0,"Depths Chance",[]],
[3570,3252,-5240,"aby",1,"Close to the Surface",["Explicit Modifiers on your Waystones apply to Abyssal Depths in the Map area","Abyss Tablets also grant Abyssal Depths 25% increased chance for Monsters to have Abyssal Modifiers","Abyss Tablets also grant Abyssal Depths 25% increased chance for Monsters to have Lichborn Modifiers","Abyss Tablets also grant Abyssal Depths 4% increased Pack Size"]],
[4050,-3433,-1127,"bre",0,"Hiveblood Quantity",[]],
[4357,4333,-5907,"aby",1,"Shadow of Undeath",["50% increased chance of Rogue Exiles being influenced by Abysses","50% increased chance of Essences being influenced by Abysses"]],
[4414,3489,-5812,"aby",0,"Depths Chance",[]],
[4871,-3938,-724,"bre",2,"Breeding Program",["100% increased chance to find selected Wombgifts"]],
[5401,994,-4245,"core",2,"Forest Mastery",["Select a bonus within Forest Areas"]],
[5477,-3492,-282,"bre",3,"Start",[]],
[5892,2519,-2723,"exp",0,"Logbook Chance",[]],
[5933,-3198,-5244,"rit",0,"Increased Tribute",[]],
[6151,3851,-1471,"tem",2,"Atziri's Assets",["Atziri's Vault will contain an additional reward"]],
[6847,3919,-4826,"aby",1,"From Below",["Abysses contain 1 additional Pits"]],
[7074,-2737,-5412,"rit",0,"Increased Tribute",[]],
[7110,-3632,-1452,"bre",1,"Reactive Hiveseeding",["Completing Breaches has a 10% chance to add a Hive to a nearby map"]],
[7610,-4277,-6216,"rit",0,"Increased Tribute",[]],
[8064,813,-1069,"core",1,"Dressed in Fineries",["15% increased Rarity of Items Dropped by Rogue Exiles","Items on Rogue Exiles have maximum Sockets","Rogue Exiles have 20% increased chance to have equipped Unique Items"]],
[8652,-980,-898,"core",2,"Craftsman's Creed",["20% increased Quantity of Items contained in Blacksmith's, Armourer's and Basic Strongboxes and enables Prefix Modifiers that cause dropped items to require particular Attributes"]],
[9153,-815,-686,"core",1,"Treasured Caches",["300% increased chance of Strongboxes","Strongboxes are guarded by 1 additional monster packs"]],
[9360,3235,-2927,"exp",0,"Logbook Chance",[]],
[9419,4229,-2466,"exp",0,"Logbook Chance",[]],
[9447,-166,-931,"core",1,"Delwyn's Tracking",["300% increased chance of Azmeri Spirits","10% increased Rarity of Items dropped by Spirit-Influenced Monsters"]],
[9471,3089,-1471,"tem",1,"Transcendent Progress",["Temple Rooms may now be upgraded to Tier 4"]],
[9667,3069,-966,"tem",0,"Reduced Destabilization",[]],
[9735,490,-1953,"core",1,"Swamp Adept",["100% increased chance of Summoning Circles in Swamp Areas","1 Rare Monster in Swamp Areas has 15% chance to be replaced by a random Map Boss","5% increased Rarity of Items Dropped by Unique Monsters in Swamp Areas per Monster Modifier","12% increased Rarity of Items Dropped by Unique Monsters in Swamp Areas"]],
[10544,-2652,-3950,"del",0,"Grand Mirror Chance",[]],
[10745,171,-931,"core",1,"Edict's Aftermath",["300% increased chance of Essences","Essence Monsters have 15% chance to have an additional Essence"]],
[10793,-3636,-3214,"del",0,"Grand Mirror Chance",[]],
[10989,-2640,-5671,"rit",0,"Increased Tribute",[]],
[11083,-2464,-3626,"del",1,"You thought you were free?",["25% chance for a second Simulacrum in a Delirium Fog bank"]],
[11295,3060,-3408,"exp",1,"The Quest Continues",["Grand Expeditions may have up to 3 Modifiers","Grand Expeditions have +1 Area Level"]],
[11918,4315,-2725,"exp",1,"Sown Seeds",["Runic Monsters have 50% increased chance to drop Expedition Logbooks per Runic Modifier"]],
[12042,-2942,-735,"bre",0,"Wombgift Quantity",[]],
[12090,3309,-2585,"exp",2,"Expanding Territory",["Select additional Verisium Remnant or Expedition chance"]],
[12119,-2586,-892,"bre",0,"Wombgift Quantity",[]],
[13222,3628,-1700,"tem",1,"Riches of the Empire",["Temple Currency found inside the Temple has 15% chance to be duplicated"]],
[13553,-2893,-1368,"bre",0,"Hiveblood Quantity",[]],
[13563,3824,-5477,"aby",0,"Depths Chance",[]],
[13672,-3664,-5389,"rit",0,"Increased Tribute",[]],
[13784,4169,-5860,"aby",0,"Depths Chance",[]],
[13897,659,-3863,"core",1,"Cataclysm's Wake",["Areas with Powerful Map Bosses have 20% chance to contain Corruption when entered","Rare Monsters in Corrupted Nexuses have a 35% increased chance of Monster Modifiers","Rare Monsters in Corruption Areas have a 65% increased chance of Monster Modifiers"]],
[14166,3922,-963,"tem",0,"Reduced Destabilization",[]],
[14255,3489,-211,"tem",3,"Start",[]],
[14472,-443,-2976,"core",2,"Fabled Showdown",["Gain a Shrine bonus for Map Bosses"]],
[14731,2827,-966,"tem",1,"Power Relays",["10% increased effect of Room Temple Modifiers"]],
[14747,825,-1953,"core",1,"Forest Adept",["100% increased chance of Rogue Exiles in Forest Areas","10% chance for Forest Areas to be a Rogue Exile Hunting Ground","Possessed Beasts in Forest Areas have 0.1% chance per empowerment to Release Spirits on death","30% increased Rare Monsters in Forest Areas"]],
[14783,-4155,-5721,"rit",0,"Increased Tribute",[]],
[15208,-3989,-5973,"rit",1,"Patient Devotion",["Deferring Favours at Ritual Altars costs 50% reduced Tribute","Favours Deferred at Ritual Altars reappear 50% sooner"]],
[15334,-3323,-3214,"del",0,"Grand Mirror Chance",[]],
[15391,511,-2951,"core",0,"Distant Origins",[]],
[15399,3154,-5477,"aby",0,"Depths Chance",[]],
[15444,2644,-5534,"aby",0,"Depths Chance",[]],
[16035,3876,-3619,"exp",1,"Buried Ambition",["Expeditions may now contain Verisium Sentries"]],
[16211,4265,-214,"tem",1,"Offerings to the Queen",["Activating Vaal Beacons Corrupts a Rare or Unique Monster in the Area"]],
[16378,994,-5009,"core",1,"Famous Locals",["City Areas have 100% increased chance of Rogue Exiles","15% chance for Rogue Exiles in City Areas to appear in Pairs","6% increased Rarity of Items Dropped by Rogue Exiles per Explicit Modifier on the Map","Rogue Exiles have 100% increased chance to drop Exceptional Items"]],
[16491,-2399,-3256,"del",0,"Grand Mirror Chance",[]],
[16576,3628,-1471,"tem",0,"Reduced Destabilization",[]],
[16758,664,-2717,"core",2,"The Journey Ahead",["Select between Pack Size, Effectiveness or Rarity"]],
[16895,-486,-1953,"core",1,"Water Adept",["100% increased chance of Shrines in Water Areas","Magic Monster Packs in Water Areas have a 25% chance to have an additional Modifier","20% increased Magic Monsters in Water Areas","Shrines in Water Areas are Worshipped by 1 additional Packs of Monsters"]],
[16962,-3111,-1428,"bre",1,"Study the Chains",["Vruun, Marshal of Xesht has 50% increased chance to drop Lineage Supports"]],
[17073,324,-5009,"core",1,"Intensifying Energies",["Vaal Cities contain 1 additional Essences","37% chance when Corrupting Essences to Corrupt them an additional time","Essence Monsters have 10% Surpassing chance to have an; additional Essence per Explicit Modifier on the Map","Possessed Essence Monsters have 0.5% chance per empowerment to Release Spirits on death"]],
[17096,-821,-1953,"core",1,"Mountain Adept",["100% increased chance of Strongboxes in Mountain Areas","20% increased Quantity of Items found in Chests in Mountain Areas","60% increased Effect of Buffs granted by Shrines in Mountain Areas","Strongboxes in Mountain Areas grant a random Shrine Buff"]],
[17452,-2882,-6069,"rit",1,"Royal Lenience",["Tribute already offered to the King may be used to Defer items","Deferring Favours using Tribute already offered to the King costs 500% more Offered Tribute"]],
[17695,-3564,-1209,"bre",0,"Hiveblood Quantity",[]],
[17779,-2906,-2925,"del",0,"Grand Mirror Chance",[]],
[17995,2978,-2459,"exp",0,"Logbook Chance",[]],
[18154,4001,-690,"tem",1,"Military Reinforcements",["50% increased chance Vaal Beacons summon additional Monsters"]],
[18339,3404,-3336,"exp",0,"Logbook Chance",[]],
[18365,-3891,-417,"bre",0,"Hiveblood Quantity",[]],
[18492,-2863,-5811,"rit",0,"Increased Tribute",[]],
[18733,3549,-2797,"exp",0,"Logbook Chance",[]],
[18741,3343,-963,"tem",0,"Reduced Destabilization",[]],
[18887,-3481,-4840,"rit",3,"Start",[]],
[20023,-657,-5009,"core",1,"Gathered Masses",["Faridun Cities contain 1 additional Shrines","Shrines have 10% chance to be be Worshipped by a Rogue Exile","Shrines are Worshipped by at least one Rare Monster Pack"]],
[20160,4429,-464,"tem",1,"Patrolling Legions",["20% chance each Vaal Beacon adds a Vaal Unique Monster to the Area"]],
[20223,-3716,-6068,"rit",2,"Invigorated Sacrifices",["Alter the difficulty and rewards of Rituals"]],
[20254,659,-5009,"core",1,"Lord of the Runes",["Ezomyte Cities contain a Summoning Circle; Ezomyte Cities contain Reactivation Runes","City Areas have 100% increased chance to contain Summoning Circles","Summoning Circles in City Areas have 5% chance to instead summon a random Citadel Boss"]],
[20479,4141,-963,"tem",1,"Loyal Gatekeepers",["50% chance Vaal Beacon Unique Monsters have an Essence Modifier"]],
[20973,3628,-1207,"tem",1,"Bloodrite Vestments",["Atziri's Vault will drop a Sacrificial Regalia"]],
[21252,-2829,-527,"bre",1,"Diverse Control",["The Genesis Tree has 2 extra passive points for each Womb"]],
[21420,-3479,-3338,"del",2,"Recurring Nightmares",["Adjust the way Delirium Fog spreads from Grand Mirrors throughout the world"]],
[21512,495,-2329,"core",1,"Mutating Monsters",["10% increased Quantity of Waystones dropped by Map Bosses","+1 to maximum Monster Modifiers on Rare Monsters; Each Monster Modifier grants at least 100% increased Rarity of Items Dropped","Rare Monsters have 65% increased chance of Monster Modifiers","10% increased Quantity of Tablets found"]],
[21690,-3989,-5797,"rit",0,"Increased Tribute",[]],
[22380,-900,-2717,"core",0,"Verdant Growth",[]],
[22753,-4053,-2925,"del",0,"Grand Mirror Chance",[]],
[22997,3568,-4081,"exp",0,"Logbook Chance",[]],
[23554,2,-5520,"core",1,"Divine Power",["Your Tablets may be upgraded to Rare and have +1 Maximum Modifier","8% chance to not consume Tablet uses when opening Maps","15% chance Anomaly Map Bosses drop an extra Lineage Support found in a different Anomaly Map"]],
[23851,-660,-1565,"core",1,"Eons of Contamination",["Irradiated Precursor Tablets may now be found","5% increased Rarity of Items Dropped by Magic Monsters per Monster Modifier","10% increased Quantity of Waystones dropped by Map Bosses","110% increased Magic Monsters"]],
[24392,-3793,-975,"bre",0,"Wombgift Quantity",[]],
[24536,3837,-214,"tem",0,"Reduced Destabilization",[]],
[24620,-3454,-1854,"bre",2,"Sole Purpose",["Specialise in skills created by Ailith within Breach Hives"]],
[24869,-3363,-1434,"bre",1,"Provoke the Swarm",["Ailith gains skills which can summon additional Breach Monsters","25% increased number of skills created by Ailith within Breach Hives"]],
[24877,-4176,-1394,"bre",0,"Hiveblood Quantity",[]],
[25005,3726,-5240,"aby",1,"Strange Aversions",["Abyssal Factions now only have different types of chests:; - Ulaman may have Currency Chests; - Kurgal may have Weapons Chests; - Amanamu may have Armour Chests; - Any Faction may have Basic and Jewellery Chests"]],
[25235,-2747,-3679,"del",1,"I know your childhood fears...",["25% increased Liquid Emotions dropped by Monsters","Liquid Emotions found have a 20% chance to be Ancient Liquid Emotions"]],
[25339,3962,-6068,"aby",1,"Endless War",["50% chance on completing Overrun Abysses for an adjacent map to be Overrun by the Abyssal"]],
[25524,3489,-5477,"aby",2,"Vile Treasures",["50% increased chance to find Abyssal Items"]],
[25547,-3129,-351,"bre",0,"Hiveblood Quantity",[]],
[25571,-3607,-3732,"del",1,"You can't scare me anymore!",["Unique Monsters have a chance to drop Potent Emotions when slain within Delirium Fog:; 5% chance for Humanoids to drop Potent Liquid Melancholy; 5% chance for Beasts to drop Potent Liquid Ferocity; 5% chance for Constructs to drop Potent Liquid Contempt"]],
[25703,2,-467,"core",3,"Start",[]],
[25768,994,-3099,"core",1,"Uncommon Alliances",["5% chance for Rogue Exiles to drop an additional Tablet","Rogue Exiles have 5% chance to Flee to an adjacent Map and upgrade their Equipment","10% chance for Rogue Exiles to appear in Pairs"]],
[25844,3477,-3066,"exp",3,"Start",[]],
[26077,575,-798,"core",1,"Serle's Legacy",["300% increased chance of Summoning Circles","10% chance to upgrade the boss of a nearby Map into a Powerful Map Boss when completing Summoning Circles"]],
[26230,2851,-5034,"aby",0,"Depths Chance",[]],
[26306,3093,-6068,"aby",1,"Dark Bloodlines",["Abyss Pits have 25% chance to spawn all Monsters as at least Magic","Abyss Cracks have 25% chance to spawn all Monsters as at least Magic"]],
[26375,-3482,-5784,"rit",1,"Bring Forth the Unseen",["Ritual Altars have 15% chance to be built on Summoning Circles, summoning an additional Boss when activated"]],
[26531,-153,-5179,"core",2,"Sacred Sap",["Select a Sacred or Empowered Azmeri Spirits Bonus"]],
[26782,-2686,-5929,"rit",0,"Increased Tribute",[]],
[26988,169,-3344,"core",2,"Crystalline Patterns",["150% increased chance to find certain Essence types"]],
[27231,-4228,-5412,"rit",0,"Increased Tribute",[]],
[27588,-4394,-5972,"rit",1,"Between Two Worlds",["Ritual Altars spawn a Wildwood Wisp"]],
[28090,-3991,-944,"bre",0,"Wombgift Quantity",[]],
[28372,-4148,-789,"bre",0,"Wombgift Quantity",[]],
[28472,659,-4627,"core",1,"Civil Contentment",["City Areas have a 20% chance to be Invaded by another faction","Invaded Cities have a 20% chance to include an invading Citadel Boss fighting the Map Boss","Humanoids have 30% increased chance to drop Exceptional Items in City Areas","Rare Monsters in City Areas have a 20% increased chance of Monster Modifiers"]],
[28712,4169,-5658,"aby",1,"Stir the Swarm",["5% chance on completing Abysses in your Maps for a nearby map to be Overrun by the Abyssal"]],
[28832,3343,-464,"tem",0,"Reduced Destabilization",[]],
[29154,3635,-464,"tem",0,"Reduced Destabilization",[]],
[29194,659,-5391,"core",1,"Patriarch's Power",["3% increased effect of Explicit Modifiers on your Waystones for each Tablet affecting Map area","2% increased Rarity of Items Dropped by Monsters per Explicit Modifier on the Map","18% increased Rarity of Items Dropped by Unique Monsters","Unique Monsters have 20% increased chance to drop Exceptional Items in your Maps"]],
[29245,-2597,-1200,"bre",1,"Growing Wealth",["The Genesis Tree has 5 extra passive points for the Currency Womb"]],
[29987,-3558,-592,"bre",0,"Wombgift Quantity",[]],
[30270,6,-4368,"core",2,"History of the Faridun",["Faridun Cities are also considered to be another Biome"]],
[30679,-3479,-2594,"del",3,"Start",[]],
[31048,-3764,-5244,"rit",0,"Increased Tribute",[]],
[31156,-3481,-5091,"rit",0,"Increased Tribute",[]],
[32210,3084,-461,"tem",1,"Secrets of the Ancients",["Adds Terraforming Research Restricted Rooms which add Biome Bonuses to the Temple","Each Terraforming Research Room from defeating the Architect allows placement of an additional Restricted Room (switched off since 25 Dec 2026)"]],
[32649,659,-3481,"core",2,"Overlord's Domain",["Add additional content to areas with Powerful Map Bosses"]],
[33009,993,-4627,"core",1,"Precursor Influence",["50% chance to add an Ancient Modifier to a nearby Map when completing Ancient Modifier Maps"]],
[33010,-3716,-5843,"rit",0,"Increased Tribute",[]],
[33248,2769,-3220,"exp",1,"Feeling Lucky?",["Farrow sells currency that rerolls Remnants"]],
[33554,-3962,-6372,"rit",1,"Ancient Enmities",["25% increased Tribute from Spirit-Influenced or Possessed Monsters Sacrificed at Ritual Altars","Azmeri Spirits prefer to materialise within Ritual Circles"]],
[33910,-989,-4627,"core",1,"Spires of the Precursors",["33% increased Precursor Tower reveal radius","Completing Precursor Towers adds 3 Ancient Modifiers to 3 different nearby Maps"]],
[34344,2854,-5827,"aby",0,"Depths Chance",[]],
[35272,-989,-3863,"core",2,"Gift of the Cleansed",["Select a bonus for a certain content type in Cleansed Areas"]],
[35292,169,-3099,"core",1,"Crystalline Overgrowth",["25% chance for Essence Monsters to have double Pack Size","30% increased chance to find Perfect Essences","2% chance for minions of Essence Monsters to drop a random Greater Essence","Minions of Essence Monsters are Empowered"]],
[35469,2644,-5241,"aby",2,"Lord of the Pit",["Manipulate Abyss Pits throughout Areas"]],
[35619,-4307,-3950,"del",0,"Grand Mirror Chance",[]],
[35678,-393,-1008,"core",2,"Divined Blessing",["100% increased chance to encounter certain Shrines; The selected Shrine will also provide a bonus to all Shrine Worshippers"]],
[35886,4126,-5034,"aby",0,"Depths Chance",[]],
[35968,-3352,-3732,"del",1,"Are you sure you want to do that?",["Grand Mirrors also hold a Mirror of Delirium","20% chance for Simulacrums to escalate"]],
[36527,-655,-3481,"core",2,"Overlord's Influence",["Add additional content to areas with Powerful Map Bosses"]],
[36773,-4312,-3403,"del",0,"Grand Mirror Chance",[]],
[36793,-4257,-962,"bre",1,"Essence Transference",["Essences near Breaches or in areas with Hives have 20% chance to gain an Essence of the Breach"]],
[37138,3746,-2994,"exp",0,"Logbook Chance",[]],
[37467,-3250,-5841,"rit",0,"Increased Tribute",[]],
[38378,-322,-5009,"core",1,"Spirit-Touched Spoils",["Possessed Monsters have 50% increased chance to drop Idols and Rites of Passage","Possessed Monsters have 0.1% chance per empowerment to Release Spirits on death","+50% to minimum empowerment of Azmeri Spirits"]],
[39054,4169,-5405,"aby",0,"Depths Chance",[]],
[39067,-655,-4627,"core",1,"Civil Turmoil",["Rare Monster Packs in City Areas have a 75% increased chance to have an Additional Rare Monster","6% increased Pack Size in City Areas","City Areas have 15% chance to be Abandoned and occupied by the Undead"]],
[39487,-338,-1468,"core",2,"Unseen Rivers",["100% increased chance to encounter certain Azmeri Spirits; Does not impact chance to encounter Sacred Spirits","15% increased Rarity of Items dropped by Monsters Possessed by the selected Spirit Type"]],
[39508,-2827,-3141,"del",1,"There's nowhere to hide...",["Delirium Fog always spreads to all maps surrounding Simulacrums"]],
[39561,-3247,-5610,"rit",2,"Traveller's Woe",["100% increased chance to find certain Ritual types"]],
[39795,-990,-4245,"core",2,"Mountain Mastery",["Select a bonus within Mountain Areas"]],
[40290,-990,-3099,"core",1,"Symbiotic Strongboxes",["Azmeri Spirits may seek out and Possess Strongboxes","Strongboxes have 15% chance to be openable twice","Strongboxes may roll Greater versions of existing Suffix Modifiers","Strongboxes cannot be Basic Strongboxes"]],
[40563,-3077,-5780,"rit",0,"Increased Tribute",[]],
[40651,2752,-211,"tem",1,"Protected Treasures",["Restricted Rooms have 50% chance to contain additional chests or drop additional items"]],
[41045,-3482,-5284,"rit",1,"Reborn in Shadow",["Revived Monsters from Ritual Altars have 40% increased chance to be Magic","Revived Monsters from Ritual Altars have 40% increased chance to be Rare"]],
[41094,-655,-3099,"core",1,"Curious Spirits",["Shrines have a 10% chance to manifest an Azmeri Spirit, the Shrine Buff is reapplied when it Possesses a monster","Shrines are Worshipped by 1 additional Packs of Monsters","25% chance for Shrines to have an additional Effect"]],
[41113,-4246,-2899,"del",1,"Get out of my head!",["Magic Monsters within Delirium Fog have 25% chance to have an additional Delirium Modifier"]],
[41292,3995,-2581,"exp",1,"Face the Past",["The Tomb of the Fallen Knight can be found in Expeditions"]],
[41515,3726,-5714,"aby",1,"Rotting Bones",["25% increased chance to find Ancient Desecrated Currency"]],
[41958,-4494,-3626,"del",1,"I see your true nature now!",["Delirium Fog may now manifest Shards which add an additional Boss to the Map Boss arena or a guaranteed Grand Mirror"]],
[42673,3338,-3963,"exp",2,"Double or Nothing",["Adjust how Verisium Remnants within Expeditions and Grand Expeditions add Runic Modifiers to future Remnants"]],
[43159,-571,-798,"core",1,"Scattered Relics",["300% increased chance of Shrines","15% increased Rarity of Items Dropped by Shrine Worshippers"]],
[43314,-3482,-5536,"rit",0,"Increased Tribute",[]],
[43434,3138,-6322,"aby",1,"Unholy Influence",["100% increased chance for Abyssal monsters to have Abyssal Modifiers","100% increased chance for Abyssal monsters to have Lichborn Modifiers"]],
[43672,-2860,-4141,"del",1,"Is this about me... or you?",["Simulacrum Splinters can drop","3-modifier Megalomaniacs can drop"]],
[43912,3919,-6322,"aby",1,"Blessing of the Source",["Heart of the Well Jewels found have a 5% chance to have an additional Desecrated Modifier"]],
[45387,155,-5179,"core",2,"Corrupted Lattices",["Select a bonus when Corrupting Essence Monsters"]],
[45535,3115,-3691,"exp",0,"Logbook Chance",[]],
[45795,-165,-3344,"core",2,"On the Wind",["Adjust how Azmeri Spirits behave"]],
[45796,-4559,-3256,"del",0,"Grand Mirror Chance",[]],
[45829,2,-4627,"core",2,"History of the Precursors",["Select a bonus from Precursor energy for City Areas"]],
[46056,2644,-5827,"aby",1,"Sprawling Rupture",["Abysses spawn 25% increased Monsters"]],
[46509,2,-1565,"core",1,"Eons of Escalation",["1 Rare Monsters per Area are Duplicated","10% increased Quantity of Waystones dropped by Map Bosses","Tablets also provide 10% increased Rarity of Items Dropped by; Monsters from their mechanic","75% increased Rare Monsters"]],
[46849,3628,-963,"tem",0,"Reduced Destabilization",[]],
[47144,-4212,-3679,"del",1,"I'm not alone anymore!",["Azmeri Spirits within Delirium Fog manifest a Fracturing Mirror every 10 seconds"]],
[47296,-165,-1295,"core",1,"Light of the Draíocht",["Azmeri Spirits may Possess Map Bosses","Azmeri Spirits may be Sacred Spirits","20% increased Rarity of Items dropped by Possessed Monsters"]],
[47355,571,-1181,"core",1,"Energised Runes",["Summoning Circle Bosses have a 25% chance to have an additional Monster Modifier","Summoning Circles have 10% chance to summon an additional boss"]],
[47897,-165,-3099,"core",1,"Viridi's Sacrifice",["50% increased maximum empowerment of Azmeri Spirits","Azmeri Spirits have 50% increased Influence Area","25% increased Azmeri Spirit empowerment when defeating Spirit-Influenced Monsters","50% increased Azmeri Spirit empowerment when defeating Spirit-Influenced Magic Monsters"]],
[48183,-3175,-902,"bre",1,"Frantic Invasion",["Unstable Breaches have 100% increased chance to contain Vruun, Marshal of Xesht"]],
[48255,3057,-4829,"aby",1,"Ghastly Relics",["Large Abyssal Chests from Abyss Pits are instead an Abyssal Strongbox"]],
[48293,2673,-690,"tem",1,"Royal Prerogative",["Restricted Rooms have 15% chance to avoid Destabilisation"]],
[49430,659,-4245,"core",2,"Swamp Mastery",["Select a bonus within Swamp Areas"]],
[49887,3604,-5592,"aby",0,"Depths Chance",[]],
[50279,2816,-461,"tem",0,"Reduced Destabilization",[]],
[50623,3765,-690,"tem",1,"Stolen Authority",["35% increased Medallions found"]],
[50672,-992,-5009,"core",1,"Adversary's Hoard",["+1 to maximum Suffixes and total Modifiers on Rare Strongboxes","20% chance for Strongboxes to be Secured Strongboxes","Strongboxes have 25% increased chance to be guarded by Rare Monster Packs","Strongboxes have 2% increased Item Quantity per Modifier"]],
[50796,-2996,-5533,"rit",1,"Royal Tithe",["15% increased progress towards an Audience With The King when offering Tribute"]],
[50899,-4491,-5528,"rit",1,"Magnanimous Offerings",["Rerolling Favours at Ritual Altars has 20% chance to be a Free Reroll"]],
[51877,2799,-2821,"exp",2,"Calculated Investment",["Select an additional bonus for Runic Modifiers"]],
[52081,-655,-3863,"core",1,"Healing the Land",["Cleansed Areas contain 8 additional packs of Cleansed Monsters","Cleansed Monsters have a chance to drop Fracturing Orbs"]],
[52474,-660,-2717,"core",2,"Evolving Throngs",["Select a bonus for Magic Packs"]],
[52475,317,-2951,"core",0,"Mysteries of Silence",[]],
[52664,-3914,-1459,"bre",0,"Hiveblood Quantity",[]],
[52868,-2965,-1729,"bre",1,"Flesh Flower",["Killing Vruun will allow you to return his Head to The Genesis Tree; to unlock the Grasping Orchid"]],
[52933,3981,-3271,"exp",2,"Steady Development",["Add an Explosive or Verisium Remnant to Expeditions"]],
[52982,-3716,-3019,"del",0,"Grand Mirror Chance",[]],
[53033,169,-1295,"core",1,"Multi-Dimensional Lattice",["Essence Monster Packs have a 50% increased chance to have an Additional Rare Monster","Rare Essence Monsters have a 40% increased chance of Monster Modifiers","Exalted Orbs may be used to add Essences to Essence Monsters, up to 1 additional Essences"]],
[53148,3674,-3264,"exp",0,"Logbook Chance",[]],
[53248,-2843,-973,"bre",1,"Exquisite Design",["The Genesis Tree has 5 extra passive points for the Amulet Womb"]],
[53343,659,-3099,"core",1,"Irregular Stones",["Summoning Circles have a 10% chance to be encrusted with Essences, adding multiple Essences to the boss","Overseer Tablets also provide 20% increased Effectiveness to Summoning Circle Bosses","Summoning Circles in Non-City Areas have 5% chance to instead; summon a random Deadly Map Boss"]],
[53378,3373,-6322,"aby",0,"Depths Chance",[]],
[53394,-4142,-1161,"bre",1,"Moment of Risk",["Wombgifts have 5% chance to drop one Level higher per Explicit Modifier on the Map","Unstable Breaches spawn 2 additional Rare Monsters when Stabilised"]],
[53605,155,-1953,"core",1,"Desert Adept",["100% increased chance of Essences in Desert Areas","Rare Monster Packs in Desert Areas have a 15% increased chance to have an Additional Rare Monster","Essences found in Desert Areas have 30% increased chance to be Perfect Essences","Rare Monsters in Desert Areas have a 20% increased chance of Monster Modifiers"]],
[53609,4333,-5241,"aby",1,"Dark Depths",["Abysses have a 30% chance to contain 2 additional Pits","Abysses have a 20% chance to contain 3 additional Pits","Abysses have a 10% chance to contain 4 additional Pits"]],
[54111,324,-4245,"core",2,"Desert Mastery",["Select a bonus within Desert Areas"]],
[54245,-181,-4810,"core",2,"History of the Ezomytes",["Ezomyte Cities are also considered to be another Biome"]],
[54341,399,-1009,"core",2,"Blood on the Stones",["Summoning Circles summon packs or a more powerful Boss"]],
[55157,-4023,-2608,"del",0,"Grand Mirror Chance",[]],
[55251,-3156,-3343,"del",1,"You can't just wake up from this one.",["Delirium Fog dissipates 30% slower","Simulacrums now spawn Shards between Waves, allowing a single selection:; - Escalating Threats; - Apex Predators; - Pure Emotions"]],
[55418,-2712,-2899,"del",1,"These demons are all your own...",["Rare Monsters always Manifest Delirium Demons when within Fog"]],
[55675,2,-3633,"core",2,"The Chosen Path",["300% increased chance of a certain content type"]],
[55797,-243,-2717,"core",0,"Shattered Questions",[]],
[56019,-3223,-1181,"bre",0,"Hiveblood Quantity",[]],
[56053,-3242,-3019,"del",0,"Grand Mirror Chance",[]],
[56321,-567,-1181,"core",1,"Seasonal Blessing",["50% increased Duration of Buffs granted by Shrines","50% increased Effect of Buffs granted by Shrines","33% chance for Shrine Worshippers to be Magic"]],
[56566,-3300,-5389,"rit",0,"Increased Tribute",[]],
[56570,4121,-464,"tem",0,"Reduced Destabilization",[]],
[56668,-658,-5391,"core",1,"Matriarch's Power",["15% increased Quantity of Items dropped by Map Bosses","12% increased Rarity of Items found","5% increased effect of Explicit Modifiers on Tablets for each Tablet affecting Map area"]],
[56804,2548,-461,"tem",1,"Expanded Designs",["Defeating the Architect allows placement of an additional Restricted Room"]],
[57107,3704,-4826,"aby",0,"Depths Chance",[]],
[57157,3850,-1207,"tem",0,"Reduced Destabilization",[]],
[57514,-4076,-1626,"bre",2,"Shape the Chains",["Select Breach Monster Bonus"]],
[57558,-3716,-5611,"rit",1,"From the Mists",["Rituals contain 1 additional packs of Wildwood Monsters"]],
[57669,4296,-690,"tem",0,"Reduced Destabilization",[]],
[58273,2,-3863,"core",1,"Environment of the Exceptional",["Your Tablets may be upgraded to Rare and have +1 Maximum Modifier","Weapons and Armour may be found as Exceptional Items","15% increased Quantity of Waystones dropped by Map Bosses"]],
[58461,-2870,-6325,"rit",1,"Hour of the Nameless",["The Rite of the Nameless can rarely offer specific valuable Unique Items"]],
[58666,-4131,-3141,"del",1,"The mirrors... the mirrors!",["50% increased Fracturing Mirrors manifested within Delirium Fog"]],
[58856,-808,-1069,"core",1,"Bardiyan Craftsmanship",["+1 to maximum Prefixes and total Modifiers on Rare Strongboxes","+1 to maximum Suffixes and total Modifiers on Rare Strongboxes","Arcane, Cartographer's, Jeweller's and Researcher's Strongboxes can roll additional Prefix Modifiers that change the types of items they contain","Strongboxes have 50% increased chance to be guarded by Magic Monster Packs"]],
[58867,-3250,-6066,"rit",1,"Spreading Darkness",["Unique Items have 50% chance to be specific item types, depending on the type of Ritual:; - Contaminated: Weapons and Offhands; - Infested: Body and Boots; - Sapping: Gloves and Rings; - Smothered: Helmets and Amulets; - Tainted: Belts, Charms and Flasks"]],
[59620,-491,-2329,"core",1,"Adaptive Biology",["10% increased Quantity of Waystones dropped by Map Bosses","+1 to maximum Monster Modifiers on Rare Monsters; Each Monster Modifier grants at least 100% increased Rarity of Items Dropped","Rare Monsters have 65% increased chance of Monster Modifiers","10% increased Quantity of Tablets found"]],
[59654,3489,-5142,"aby",0,"Depths Chance",[]],
[59707,2404,-211,"tem",0,"Reduced Destabilization",[]],
[59726,4333,-5534,"aby",0,"Depths Chance",[]],
[59874,3608,-6322,"aby",2,"Armaments of Evil",["Upgrade Tier 5 Rare Equipment dropped by Abyssal monsters"]],
[60870,-2517,-5954,"rit",1,"Umbral Gathering",["Rite of the Nameless Map options have a 20% chance to have an additional Modifier"]],
[60900,4573,-214,"tem",0,"Reduced Destabilization",[]],
[61491,-2935,-2608,"del",0,"Grand Mirror Chance",[]],
[62042,-4099,-4141,"del",1,"Is that the best you've got?!",["50% increased chance for Delirium events to escalate"]],
[62081,2941,-690,"tem",0,"Reduced Destabilization",[]],
[62149,-3647,-3546,"del",0,"Grand Mirror Chance",[]],
[62361,3140,-211,"tem",0,"Reduced Destabilization",[]],
[62418,3207,-3139,"exp",0,"Logbook Chance",[]],
[62471,4126,-6114,"aby",0,"Depths Chance",[]],
[62548,-3966,-5533,"rit",1,"Tempting Offers",["Ritual Altars allow rerolling Favours 1 additional times"]],
[62587,993,-3863,"core",2,"Heart of Corruption",["Select a bonus for a certain content type in Corruption Areas"]],
[62606,3343,-1207,"tem",1,"Efficient Arteries",["15% increased effect of Room Temple Modifiers from Rooms with 4 adjacent rooms"]],
[62781,-151,-1953,"core",1,"Grass Adept",["100% increased chance of Azmeri Spirits in Grass Areas","6% increased Pack Size in Grass Areas","20% increased chance for Azmeri Spirits in Grass Areas to be Sacred Spirits","Summoning Circles in Grass Areas have a 10% chance to also summon an Azmeri Spirit"]],
[62860,-3077,-5956,"rit",1,"Mysterious Rites",["Rituals have a 8% chance to be the Queen's Ritual; The Queen's Ritual has more Favours to choose from; The Queen's Ritual has 10 additional Omens in the first set of Favours; The Queen's Ritual has an additional Idol from the Queen"]],
[62943,2851,-6034,"aby",0,"Depths Chance",[]],
[62996,-2495,-5528,"rit",1,"Ongoing Chants",["The Rite of the Nameless lasts 1 additional maps"]],
[63159,3343,-692,"tem",1,"Training and Preparation",["Atziri's Temple has +1 Area Level"]],
[63183,4206,-3019,"exp",0,"Logbook Chance",[]],
[63227,3489,-4826,"aby",3,"Start",[]],
[63372,-4328,-5671,"rit",0,"Increased Tribute",[]],
[63540,-3447,-878,"bre",1,"Swelling Hives",["Breach Hives have 1 additional waves of Hiveborn Monsters"]],
[63809,-3860,-1198,"bre",1,"Reality Wound",["Unstable Breaches take 10 additional seconds to collapse after timer is filled"]],
[63810,342,-1468,"core",2,"Essence Dowsing",["150% increased chance to find certain Essence types"]],
[63846,-3793,-1733,"bre",2,"Tear Open the Rift",["Revealing Breach Strongholds will add Modifiers to revealed Maps"]],
[64039,3343,-1471,"tem",0,"Reduced Destabilization",[]],
[64253,993,-3344,"core",2,"Legendary Duels",["Rogue Exiles have 200% increased chance to have certain types of uniques"]],
[64675,186,-4810,"core",2,"History of the Vaal",["Vaal Cities are also considered to be another Biome"]],
[64838,2,-2717,"core",2,"Nemesis Rising",["Select a bonus for Rare Monsters"]],
[64878,3252,-5714,"aby",1,"Abyssal Ire",["25% chance for Abyssal Depths in Level 78+ Areas to contain a Boss; 25% chance for an Ulaman pit near the Map Boss to have the Incubator Queen"]],
[64959,-4209,-5972,"rit",1,"Prayer and Pledge",["10% of Tribute spent also provides progress towards an Audience With The King"]],
[65378,3089,-1207,"tem",0,"Reduced Destabilization",[]]
];
const EDGES = [[182,37138],[317,25235],[317,39508],[379,22997],[717,39067],[717,52081],[965,4414],[1126,14166],[1242,8064],[1621,8064],[1621,9735],[1621,14747],[1621,47355],[1686,5477],[1686,48183],[1948,16758],[1963,8064],[1963,25703],[2098,5892],[2098,17995],[2270,64039],[2311,10793],[2311,52982],[2311,62149],[2427,39067],[2427,52081],[2479,35968],[2479,55251],[2691,24620],[2691,24869],[3240,48255],[3240,63227],[3570,15399],[4050,24869],[4050,63540],[4357,59726],[4357,62471],[4414,41515],[4414,64878],[4871,18365],[4871,24392],[4871,28090],[4871,28372],[5401,13897],[5401,28472],[5477,18365],[5477,25547],[5477,29987],[5892,51877],[5933,18887],[5933,50796],[6151,57157],[6847,35886],[6847,57107],[7074,50796],[7074,62996],[7110,17695],[7610,27588],[7610,33554],[8652,58856],[9153,25703],[9153,58856],[9360,25844],[9360,33248],[9419,11918],[9419,41292],[9447,25703],[9447,47296],[9471,65378],[9667,14731],[9667,63159],[9735,21512],[10544,11083],[10544,43672],[10745,25703],[10745,53033],[10793,21420],[10989,50796],[10989,60870],[11083,16491],[11295,45535],[11295,62418],[11918,63183],[12042,21252],[12042,53248],[12090,17995],[12090,18733],[12119,21252],[12119,29245],[13222,16576],[13553,48183],[13553,52868],[13563,25005],[13563,41515],[13672,41045],[13672,57558],[13784,25339],[13784,28712],[13897,32649],[13897,49430],[13897,54111],[13897,58273],[13897,62587],[14166,50623],[14255,24536],[14255,28832],[14255,29154],[14255,62361],[14472,41094],[14747,21512],[14783,62548],[14783,64959],[15208,21690],[15334,21420],[15334,55251],[15391,53343],[15399,64878],[15444,35469],[15444,46056],[16035,18339],[16211,24536],[16211,56570],[16211,60900],[16378,28472],[16378,29194],[16491,39508],[16576,20973],[16758,21512],[16758,25768],[16758,53343],[16895,23851],[16895,59620],[16962,56019],[17073,28472],[17073,29194],[17073,45387],[17096,23851],[17096,59620],[17452,18492],[17695,63540],[17779,30679],[17779,39508],[18154,56570],[18154,57669],[18339,25844],[18492,50796],[18733,25844],[18741,62606],[18741,63159],[18887,31048],[18887,31156],[20023,39067],[20023,56668],[20160,57669],[20160,60900],[20223,33010],[20254,28472],[20254,29194],[20479,57669],[20973,46849],[20973,57157],[21252,25547],[21512,53605],[21512,64838],[21690,62548],[22380,52474],[22753,30679],[22753,58666],[22997,42673],[23554,29194],[23554,56668],[23851,56321],[23851,58856],[24392,63809],[24877,53394],[24877,57514],[25005,59654],[25524,49887],[25571,62149],[25703,26077],[25703,43159],[25768,32649],[25768,64253],[25844,37138],[25844,53148],[25844,62418],[26077,47355],[26230,35469],[26230,48255],[26306,34344],[26375,43314],[26531,38378],[26782,50796],[26782,58461],[26988,35292],[27231,50899],[27231,62548],[27588,63372],[28090,53394],[28372,36793],[28472,33009],[28472,45829],[28472,49430],[28472,54111],[28712,39054],[28832,63159],[29154,50623],[29987,63540],[30270,45829],[30679,52982],[30679,55157],[30679,56053],[30679,61491],[31048,62548],[31156,41045],[32210,50279],[32210,62081],[32649,35292],[32649,53343],[32649,55675],[33010,57558],[33910,39067],[34344,46056],[35272,52081],[35292,52475],[35292,64838],[35619,41958],[35619,62042],[35678,56321],[35886,53609],[36527,40290],[36527,41094],[36527,47897],[36527,52081],[36527,55675],[36773,47144],[36773,58666],[37467,39561],[37467,58867],[38378,39067],[38378,56668],[39054,53609],[39067,39795],[39067,45829],[39067,50672],[39487,47296],[39561,40563],[39561,56566],[39795,52081],[40290,52474],[40563,62860],[40651,59707],[40651,62361],[41045,43314],[41045,56566],[41094,52474],[41113,55157],[41515,49887],[41958,45796],[42673,45535],[43159,56321],[43434,53378],[43434,62943],[43912,62471],[45795,47897],[45796,58666],[45829,54245],[45829,64675],[46056,62943],[46509,47296],[46509,53033],[46509,53605],[46509,62781],[46849,63159],[47355,54341],[47897,64838],[48183,56019],[48293,62081],[50279,56804],[50672,56668],[52081,58273],[52474,59620],[52664,63809],[52664,63846],[52933,53148],[52933,63183],[53033,63810],[53378,59874],[53609,59726],[55251,56053],[55418,61491],[55797,64838],[56804,59707],[57107,63227],[59620,62781],[59620,64838],[59654,63227],[62548,63372],[62606,64039],[62606,65378]];
const CHOICES = [
{"h":16758,"g":"core","name":"The Journey Ahead","labels":["Pack size","Effectiveness","Rarity"],"text":["10% increased Pack Size","25% increased Effectiveness of Monsters in your Maps","15% increased Rarity of Items found"],"d":0,"by":{"abyss":1,"exped":2,"boss":2,"cleansed":1,"grand":1},"src":"g","why":"Pack size is the safe mapping pick. Rarity suits chests and bosses. Effectiveness makes monsters tougher, so save it for a strong build."},
{"h":64838,"g":"core","name":"Nemesis Rising","labels":["Effectiveness","More modifiers","Extra rare","Rarity"],"text":["25% increased Effectiveness of Rare Monsters in your Maps","Rare Monsters have 50% increased chance of Monster Modifiers","Rare Monster Packs in your Maps have a 75% increased chance to have an Additional Rare Monster","15% increased Rarity of Items Dropped by Rare Monsters"],"d":2,"by":{"climb":3,"exped":3,"boss":3},"src":"g","why":"Rarity while you gear up, then the extra rare once you clear packs easily."},
{"h":52474,"g":"core","name":"Evolving Throngs","labels":["Extra modifier","Pack size"],"text":["Magic Monster Packs have 25% chance to have an additional Modifier","30% increased Magic Pack Size"],"d":1,"by":{},"src":"g","why":"30% more magic monsters in every pack is steady value with little extra danger."},
{"h":36527,"g":"core","name":"Overlord's Influence","labels":["Strongbox","Shrine","Azmeri Spirit"],"text":["1 additional Strongboxes","1 additional Shrines","1 additional Azmeri Spirits"],"d":0,"by":{"climb":1},"src":"g","why":"Strongbox for loot, Shrine for safety. Only counts in maps with a Powerful Map Boss."},
{"h":32649,"g":"core","name":"Overlord's Domain","labels":["Essence","Summoning Circle","Rogue Exile"],"text":["1 additional Essences","A Summoning Circle; Reactivation Runes","1 additional Rogue Exiles"],"d":0,"by":{"ritual":1,"boss":1,"cleansed":1,"abyss":2},"src":"g","why":"Essence early. Circles add a boss, and exiles pair with Abysses."},
{"h":55675,"g":"core","name":"The Chosen Path","labels":["Strongboxes","Shrines","Azmeri Spirits","Rogue Exiles","Essences","Summoning Circles"],"text":["Strongboxes","Shrines","Azmeri Spirits","Rogue Exiles","Essences","Summoning Circles"],"d":4,"by":{"climb":1,"abyss":3,"ritual":5,"boss":5,"cleansed":5},"src":"g","why":"Take the content you are farming. Essences are the common pick when you have no favourite."},
{"h":14472,"g":"core","name":"Fabled Showdown","labels":["You get it again","The boss gets it"],"text":["25% chance Shrine Buffs are reapplied when entering the Boss arena","25% chance Shrine Buffs are instead applied to the Boss when activated, granting an additional reward"],"d":1,"by":{"climb":0},"src":"g","why":"Take the buffs back while you are learning bosses. Once they are easy, give them away for the extra reward."},
{"h":8652,"g":"core","name":"Craftsman's Creed","labels":["Strength","Dexterity","Intelligence","No extra prefixes"],"text":["Strength","Dexterity","Intelligence","No additional Prefix Modifiers"],"d":0,"by":{},"src":"m","why":"Strength gear suits an armour build like the Duelist. Take Dexterity for an evasion build, Intelligence for energy shield."},
{"h":1242,"g":"core","name":"Well-equipped Opponents","labels":["Strength","Dexterity","Intelligence"],"text":["Strength","Dexterity","Intelligence"],"d":0,"by":{},"src":"m","why":"Strength, for armour gear an armour build like the Duelist can wear. Dexterity for evasion, Intelligence for energy shield. The 20% rarity is the same on all three."},
{"h":64253,"g":"core","name":"Legendary Duels","labels":["Weapons","Armour","Jewellery"],"text":["Weapons","Armour","Jewellery"],"d":2,"by":{},"src":"m","why":"Unique jewellery fits any class, so it is the easiest to use or sell."},
{"h":39487,"g":"core","name":"Unseen Rivers","labels":["Primal","Wild","Vivid"],"text":["Primal Spirits","Wild Spirits","Vivid Spirits"],"d":0,"by":{},"src":"m","why":"All three give the same 15% rarity, so nothing separates them on paper. Primal is just a default."},
{"h":35678,"g":"core","name":"Divined Blessing","labels":["Rarity (Seeking)","Experience (Enlightening)","Extra chaos damage (Gloom)"],"text":["15% increased Rarity of Items Dropped by Shrine Worshippers; Seeking Shrines","15% increased Experience from Shrine Worshippers; Enlightening Shrines","Hits against Shrine Worshippers Gain 15% of Damage as Extra Chaos Damage; Gloom Shrines"],"d":0,"by":{"climb":1},"src":"m","why":"Rarity for loot. Experience while you are still levelling."},
{"h":63810,"g":"core","name":"Essence Dowsing","labels":["Body","Mind","Enhancement","Abrasion","Flames, Insulation","Ice, Thawing","Electricity, Grounding","Ruin"],"text":["Greater Essence of the Body and Perfect Essence of the Body","Greater Essence of the Mind and Perfect Essence of the Mind","Greater Essence of Enhancement and Perfect Essence of Enhancement","Greater Essence of Abrasion and Perfect Essence of Abrasion","Greater/Perfect Essence of Flames and Greater/Perfect Essence of Insulation","Greater/Perfect Essence of Ice and Greater/Perfect Essence of Thawing","Greater/Perfect Essence of Electricity and Greater/Perfect Essence of Grounding","Greater Essence of Ruin and Perfect Essence of Ruin"],"d":"dowse","by":{},"src":"p","why":""},
{"h":26988,"g":"core","name":"Crystalline Patterns","labels":["Battle","Sorcery","Haste, Alacrity","the Infinite","Seeking","Opulence","Command"],"text":["Greater Essence of Battle and Perfect Essence of Battle","Greater Essence of Sorcery and Perfect Essence of Sorcery","Greater/Perfect Essence of Haste and Greater/Perfect Essence of Alacrity","Greater Essence of the Infinite and Perfect Essence of the Infinite","Greater Essence of Seeking and Perfect Essence of Seeking","Greater Essence of Opulence and Perfect Essence of Opulence","Greater Essence of Command and Perfect Essence of Command"],"d":"pattern","by":{},"src":"p","why":""},
{"h":45387,"g":"core","name":"Corrupted Lattices","labels":["Always changes, never releases","25% duplicated monsters","Corrupts one more time","Kills instead of releasing"],"text":["Corrupting Essences cannot immediately release the Monster and will always change their Essences","Monsters Released from Corrupted Essences have 25% chance to be Duplicated","Corrupting Essences Corrupts them an additional time","When Corrupting Essences would release Rare Monsters they are instead immediately killed"],"d":0,"by":{},"src":"m","why":"The first option means a corruption can never waste the essence by releasing it early."},
{"h":54341,"g":"core","name":"Blood on the Stones","labels":["Powerful bosses","More packs"],"text":["Summoning Circle Bosses are Powerful","Summoning Circle Runes are guarded by 2 Packs of Random Monsters"],"d":0,"by":{"climb":1},"src":"m","why":"Powerful circle bosses drop more. Take the packs until you can kill them comfortably."},
{"h":45795,"g":"core","name":"On the Wind","labels":["Faster spirits","Spirits never vanish","Held in brambles"],"text":["Azmeri Spirits have 50% increased Movement Speed","Azmeri Spirits no longer dematerialise when there are no players nearby","Natural Azmeri Spirits are trapped in brambles and cannot Influence monsters until they are released"],"d":1,"by":{},"src":"m","why":"A spirit that vanishes pays nothing, so the stable option loses less. The brambles, new in 1.0.1, let you choose when a spirit starts."},
{"h":26531,"g":"core","name":"Sacred Sap","labels":["More Sacred Spirits","Double possession","More empowerment"],"text":["25% increased chance for Azmeri Spirits in your Maps to be Sacred Spirits","Monsters Possessed by Sacred Spirits have 20% reduced chance to Release Spirits on death; When a Monster is Possessed by a Sacred Spirit it is also Possessed by another random Spirit","50% increased Azmeri Spirit empowerment when defeating Spirit-Influenced Monsters"],"d":0,"by":{},"src":"m","why":"Sacred Spirits are the rare ones, so more of them is the simplest gain."},
{"h":35272,"g":"core","name":"Gift of the Cleansed","labels":["Shrines","Summoning Circles","Azmeri Spirits"],"text":["100% increased chance of Shrines; 50% increased Effect of Buffs granted by Shrines; 25% chance for Shrines to have an additional Effect","100% increased chance of Summoning Circles; Summoning Circle Bosses have 25% chance to have an additional Monster Modifier; Summoning Circle Bosses with additional Monster Modifiers have a 5% chance to drop a Fracturing Orb","100% increased chance of Azmeri Spirits; 100% increased chance for Azmeri Spirits to be Sacred Spirits; 50% increased Azmeri Spirit empowerment when defeating Spirit-Influenced Monsters"],"d":1,"by":{},"src":"m","why":"Circle bosses in Cleansed areas can drop a Fracturing Orb."},
{"h":62587,"g":"core","name":"Heart of Corruption","labels":["Rogue Exiles","Essences","Strongboxes"],"text":["100% increased chance of Rogue Exiles; Rogue Exiles are Corrupted","100% increased chance of Essences; Essence Monsters in Corruption Areas have an additional Essence","100% increased chance of Strongboxes; Strongboxes are Rare, Corrupted and have maximum Modifiers; Strongboxes have 2% increased Item Quantity per Modifier"],"d":2,"by":{"essence":1,"abyss":0},"src":"m","why":"Every box comes rare, corrupted and fully modified, so there is no crafting to do."},
{"h":717,"g":"core","name":"Grass Mastery","labels":["Basic to Greater","Greater to Perfect","Effectiveness"],"text":["12% chance Basic Currencies are upgraded to Greater Currencies","6% chance Greater Currencies are upgraded to Perfect Currencies","20% increased Effectiveness of Monsters"],"d":0,"by":{"abyss":2,"grand":2},"src":"m","why":"Basic currency drops far more often than Greater. Guides say to skip Effectiveness while climbing."},
{"h":2427,"g":"core","name":"Water Mastery","labels":["Currency from chests","Jewellery from chests","Gold"],"text":["Chests contain 20% increased Currency","Chests contain 20% increased Jewellery","60% increased Gold found"],"d":0,"by":{},"src":"g","why":"Currency unless you are short on gold."},
{"h":5401,"g":"core","name":"Forest Mastery","labels":["Uncut Gems","Lineage Supports","Rare monsters"],"text":["60% increased chance to find Uncut Gems","60% increased chance to find Lineage Supports","18% increased Rare Monsters"],"d":2,"by":{"boss":1},"src":"m","why":"18% more rares helps every map. Lineage Supports are worth more but rarely drop."},
{"h":39795,"g":"core","name":"Mountain Mastery","labels":["Tablets","Runes","Rarity"],"text":["60% increased Quantity of Tablets found","60% increased Quantity of Runes found","8% increased Rarity of Items found"],"d":0,"by":{"exped":2,"boss":2},"src":"g","why":"Tablets keep your map device full. Rarity suits chest and boss farming."},
{"h":49430,"g":"core","name":"Swamp Mastery","labels":["Chaos to Exalted","Exalted to Chaos","Pack size"],"text":["30% chance Chaos Orbs drop as Exalted Orbs","15% chance Exalted Orbs drop as Chaos Orbs","8% increased Pack Size"],"d":"swamp","by":{},"src":"p","why":""},
{"h":54111,"g":"core","name":"Desert Mastery","labels":["Regal to Alchemy","Alchemy to Regal","Effectiveness"],"text":["20% chance base Regal Orbs drop as Alchemy Orbs","20% chance Alchemy Orbs drop as base Regal Orbs","10% increased Effectiveness of Monsters"],"d":2,"by":{"climb":0},"src":"m","why":"Both orbs are cheap, so Effectiveness gives more once your build is strong. While climbing, Alchemy Orbs go on your Waystones."},
{"h":30270,"g":"core","name":"History of the Faridun","labels":["Desert","Mountain"],"text":["Desert","Mountain"],"d":1,"by":{},"src":"g","why":"Pick the biome whose mastery you use. Mountain adds tablets or rarity."},
{"h":54245,"g":"core","name":"History of the Ezomytes","labels":["Grass","Swamp"],"text":["Grass","Swamp"],"d":0,"by":{},"src":"g","why":"Pick the biome whose mastery you use."},
{"h":64675,"g":"core","name":"History of the Vaal","labels":["Forest","Water"],"text":["Forest","Water"],"d":1,"by":{"breach":0,"delirium":0},"src":"g","why":"Pick the biome whose mastery you use. Water pays in chest currency, Forest in rare monsters."},
{"h":45829,"g":"core","name":"History of the Precursors","labels":["Extra tablet","Pinnacle Citadel boss","Precursor fragments"],"text":["An additional Tablet may be used; 25% reduced effect of Explicit Modifiers on Tablets","Defeat 5 Powerful Map Bosses to cause the Citadel Boss to reach their Pinnacle of Power","Every second map completed gathers a Fragment of Precursor Power within the Citadel; Defeating Citadel Bosses adds a League or Content modifier to a surrounding non-City Area for each Fragment of Precursor Power gathered"],"d":0,"by":{"boss":1},"src":"m","why":"A fourth tablet in cities. The 25% penalty is mostly paid back once you have Matriarch’s Power, which gives 5% more effect per tablet."},
{"h":4871,"g":"bre","name":"Breeding Program","labels":["Lavish","Ornate","Banded","Signet"],"text":["Lavish Wombgifts","Ornate Wombgifts","Banded Wombgifts","Signet Wombgifts"],"d":0,"by":{},"src":"g","why":"Match the womb you are filling. The Genesis tree tab says which."},
{"h":57514,"g":"bre","name":"Shape the Chains","labels":["Stronger rares","Fewer, stronger monsters","Pack size"],"text":["30% increased Effectiveness of Rare Breach Monsters","Breaches have 20% reduced Pack Size; 20% increased Effectiveness of Breach Monsters","Breaches have 15% increased Pack Size"],"d":0,"by":{"climb":2},"src":"g","why":"Stronger rares for Unstable Breaches, pack size while your build is weak. The middle one suits Hives."},
{"h":63846,"g":"bre","name":"Tear Open the Rift","labels":["All revealed maps","One map"],"text":["Consume an additional Breachstone to add Modifiers to all revealed Maps","Add a Modifier to one revealed Map"],"d":0,"by":{},"src":"g","why":"Use the extra Breachstone when you have spares."},
{"h":24620,"g":"bre","name":"Sole Purpose","labels":["Double damage","50% more skills"],"text":["100% increased damage of skills created","50% increased number of skills created"],"d":0,"by":{},"src":"m","why":"Double damage is the bigger number. Only matters in Hives."},
{"h":39561,"g":"rit","name":"Traveller's Woe","labels":["Contaminated","Infested","Tainted","Smothered","Sapping"],"text":["Contaminated","Infested","Tainted","Smothered","Sapping"],"d":2,"by":{},"src":"g","why":"Tainted is the pick for belts such as Headhunter and Mageblood."},
{"h":20223,"g":"rit","name":"Invigorated Sacrifices","labels":["Slightly more Tribute","10% more Favours","Tougher, more Tribute"],"text":["Revived monsters from Rituals have 5% reduced penalty to Tribute granted","Skills from Ritual Altars deal 50% increased Damage; Ritual Altars offer 10% increased number of Favours","Revived monsters from Rituals have 20% increased Toughness and 10% increased Damage for each time they have been Revived; Revived monsters from Rituals have 50% reduced penalty to Tribute granted"],"d":1,"by":{},"src":"g","why":"More Favours per altar. The tough option is for long Rite chains."},
{"h":21420,"g":"del","name":"Recurring Nightmares","labels":["+30% Deliriousness","Fog reaches 4 more maps"],"text":["Maps within the Delirium Fog have +30% additional Deliriousness","Delirium Fog spreads to +4 additional Maps"],"d":1,"by":{},"src":"g","why":"More maps under fog is what builds a 200% bank."},
{"h":965,"g":"aby","name":"Balance of Power","labels":["Amanamu","Kurgal","Ulaman","Any"],"text":["Amanamu","Kurgal","Ulaman","Any Faction"],"d":2,"by":{},"src":"g","why":"Ulaman for omens and currency chests. Amanamu if you also want Kulemak’s Invitations, but his packs are dense, and since 1.0 his Void no longer drops an omen every time. Kurgal adds nothing."},
{"h":25524,"g":"aby","name":"Vile Treasures","labels":["Abyssal Eyes","Omens","Lineage Supports"],"text":["Abyssal Eyes","Omens","Lineage Supports"],"d":1,"by":{},"src":"g","why":"Omen of Light is the big drop, and most come from the last rare in the Abyssal Depths."},
{"h":35469,"g":"aby","name":"Lord of the Pit","labels":["Pits everywhere","Stronger per closed pit","Extra Abyss"],"text":["Abyss Pits are scattered throughout Areas with Abysses","Abyssal Monsters have 10% increased Effectiveness for each closed Pit, up to 100%","Abysses have a 20% chance to contain an additional Abyss"],"d":1,"by":{},"src":"g","why":"Up to 100% more effectiveness if you close every pit."},
{"h":59874,"g":"aby","name":"Armaments of Evil","labels":["A Desecrated Modifier","10% chance of two","Most sockets"],"text":["Tier 5 Rare Equipment dropped by Abyssal monsters has a Desecrated Modifier","Tier 5 Rare Equipment dropped by Abyssal monsters has a 10% chance of two Desecrated Modifiers","Tier 5 Rare Equipment dropped by Abyssal monsters has its maximum sockets"],"d":0,"by":{},"src":"m","why":"A choice since 1.0.1. It only touches gear you would have to price yourself, so take the passive last. The first option works on every such item."},
{"h":6151,"g":"tem","name":"Atziri's Assets","labels":["Vaal unique","Medallion","Temple currency","Extra Atziri unique"],"text":["Vaal Unique Item","Medallion","Temple Currency","20% chance of an extra Atziri Unique"],"d":2,"by":{},"src":"m","why":"Currency is guaranteed and easy to sell. The Atziri unique is only a 20% chance."},
{"h":12090,"g":"exp","name":"Expanding Territory","labels":["Extra Remnant","More Expeditions"],"text":["10% chance for an additional Verisium Remnant Encounter","25% increased chance of Expedition Encounters"],"d":1,"by":{},"src":"g","why":"More encounters beats a small chance of one extra Remnant."},
{"h":52933,"g":"exp","name":"Steady Development","labels":["Remnant","Explosive"],"text":["Remnant","Explosive"],"d":0,"by":{"climb":1},"src":"g","why":"The explosive is safer early. The Remnant pays more later."},
{"h":182,"g":"exp","name":"Strategic Advantage","labels":["Faster detonation","Weaker monsters"],"text":["Explosives only wait for 50% of Monsters to be slain before continuing","Runic Monsters spawn with an additional 20% of Life missing"],"d":0,"by":{},"src":"g","why":"Speed, unless Runic Monsters are killing you."},
{"h":42673,"g":"exp","name":"Double or Nothing","labels":["25% chance of another","None","One, as normal"],"text":["25% chance to add an additional Runic Modifier","Will not add Runic Modifiers","Adds a single Runic Modifier (no change)"],"d":2,"by":{"exped":0},"src":"m","why":"More Runic Modifiers means more danger and more reward. Add them once Expeditions feel easy."},
{"h":51877,"g":"exp","name":"Calculated Investment","labels":["Power Rune chance","Experience","Item quantity"],"text":["25% chance Verisium Remnants count as affected by a Power Rune","5% increased Experience from Monsters per Runic Modifier","1% increased Quantity of Items dropped by Monsters per Runic Modifier"],"d":2,"by":{"exped":0},"src":"g","why":"For Expedition, take the Power chance: Power upgrades every other rune on the Remnant. It also makes the monsters much harder, so on a Grand Expedition start with quantity, which grows with every Runic Modifier you stack."},
{"h":379,"g":"exp","name":"Cultivate the Sea","labels":["Water","Mountain","Grass","Forest","Swamp","Desert"],"text":["Water","Mountain","Grass","Forest","Swamp","Desert"],"d":0,"by":{"grand":3},"src":"g","why":"Water or Mountain for chests, Forest for chains of Remnants, Swamp for an easier run."}
];
// name, p(refix)/s(uffix), what it does to you, reward kind, reward %, more Waystones %, dangerous
const WAY = [
["Infernal","p","Monsters deal (20–24)% of Damage as Extra Fire","eff",16,15,0],
["Frostbitten","p","Monsters deal (20–24)% of Damage as Extra Cold","rarity",14,15,0],
["Thunderous","p","Monsters deal (20–24)% of Damage as Extra Lightning","pack",8,15,0],
["Painful","p","(20–24)% increased Monster Damage","rares",25,20,1],
["Fleeting","p","Monsters have (10–15)% increased Attack, Cast and Movement Speed","pack",9,25,1],
["Destructive","p","Monsters have (260–300)% increased Critical Hit Chance; Monsters have +(26–30)% Critical Damage Bonus","pack",9,15,1],
["Tough","p","(26–30)% more Monster Life","rares",23,15,0],
["of the Prism","s","+(35–40)% Monster Elemental Resistances","rarity",14,10,0],
["of Enduring","s","Monsters are Armoured","rares",18,15,0],
["of Evasion","s","Monsters are Evasive","pack",6,15,0],
["of Buffering","s","Monsters gain (12–25)% of maximum Life as Extra maximum Energy Shield","rarity",13,15,0],
["Venomous","p","Monsters have (34–40)% chance to Poison on Hit","pack",7,10,0],
["Puncturing","p","Monsters have (20–25)% chance to inflict Bleeding on Hit","eff",13,10,0],
["of the Unwavering","s","Monsters have (70–79)% increased Stun Threshold; Monsters have (70–79)% increased Ailment Threshold","eff",13,10,0],
["Shattering","p","Monsters Break Armour equal to (30–45)% of Physical Damage dealt","rares",19,10,0],
["Precise","p","Monsters have (40–50)% increased Accuracy Rating","pack",7,10,0],
["Profane","p","Monsters deal (20–24)% of Damage as Extra Chaos","rarity",15,15,1],
["Impacting","p","Monsters have (100–110)% increased Stun Buildup","eff",13,15,0],
["of Overpowering","s","Monster have (120–130)% increased Elemental Ailment Application","rarity",11,15,0],
["of Enfeebling","s","Players are periodically Cursed with Enfeeble","eff",16,20,0],
["of Slowing","s","Players are periodically Cursed with Temporal Chains","pack",8,20,0],
["of Erosion","s","Players are periodically Cursed with Elemental Weakness","rarity",13,20,1],
["of Flames","s","Area has patches of Ignited Ground","eff",15,15,0],
["of Sleet","s","Area has patches of Chilled Ground","rarity",12,15,0],
["of Shocking","s","Area has patches of Shocked Ground","pack",7,15,0],
["Penetrating","p","Monster Damage Penetrates (14–16)% Elemental Resistances","rarity",16,20,1],
["of Exposure","s","-(10–8)% maximum Player Resistances","pack",10,25,1],
["of Drought","s","Players gain (35–30)% reduced Flask Charges","pack",7,15,0],
["of Smothering","s","Players have (40–36)% less Recovery Rate of Life and Energy Shield","rarity",15,20,1],
["of Fatigue","s","Players have (30–25)% less Cooldown Recovery Rate","rarity",12,15,0],
["of Obstruction","s","Monsters take (26–30)% reduced Extra Damage from Critical Hits","rares",18,10,0],
["of Hexwarding","s","(50–40)% less effect of Curses on Monsters","rarity",10,10,0]
];
const SETUPS = [
{"id":"climb","name":"Climb Waystone tiers","tag":"Early Atlas","line":"Kill Powerful Map Bosses without losing maps. Only they drop a Waystone a tier above the one you used.","mods":5,"ways":["Alchemy Orbs early, Exalted Orbs near tier 15","Stop at five modifiers. The sixth takes away your revive."],"want":["drop","pack"],"tabs":[{"type":"Overseer","mods":[["Breeding","p","(5–7)% increased Pack Size in Map"],["of Pathways","s","(18–30)% increased Quantity of Waystones dropped by Map Bosses"]]},{"type":"Overseer","mods":[["Brimming","p","Map has (25–35)% increased number of Rare Monsters"],["of Worship","s","Map contains (1–2) additional Shrines"]]}],"m":"H","mo":["Mighty Prey","Breeding Season","Dangerous Game"],"alt":"Doryani’s Stitch the Flesh for an extra revive on a risky map.","nodes":["Eons of Domination","Eons of Escalation","Mutating Monsters","Adaptive Biology"],"key":[16758,64838,55675,14472],"loot":[],"why":["Overseer Tablets make the boss Powerful, so every map can move you up a tier.","Five modifiers opens two tablet slots and still lets you die once."],"trade":"Slower loot than any farm below. Move on once you can hold tier 15.","src":"g"},
{"id":"maps","name":"Everyday maps","tag":"General loot","line":"A bit of everything, for running whatever map is next.","mods":6,"ways":["Six modifiers for the third tablet slot","Rarity plus more magic and rare monsters"],"want":["rares","rarity"],"tabs":[{"type":"Abyss","mods":[["Brimming","p","Map has (25–35)% increased number of Rare Monsters"],["of Hollows","s","Map contains an additional Abyss"]]},{"type":"Overseer","mods":[["Teeming","p","Map has (30–40)% increased Magic Monsters"],["of Hoards","s","(13–20)% increased Quantity of Items dropped by Map Bosses"]]},{"type":"Breach","mods":[["Collector’s","p","(8–12)% increased Rarity of Items found in Map"],["of the Invasion","s","Unstable Breaches in Map spawn (1–2) additional Rare Monsters when Stabilised"]]}],"m":"H","mo":["Ancient Inscriptions","Breeding Season","Mighty Prey","Patient Battue"],"alt":"Doryani if you roll heavy Waystones: Evolutionary Pressure and Improved Calibration.","nodes":["Eons of Escalation","Eons of Contamination","Matriarch’s Power","Patriarch’s Power"],"key":[16758,64838,52474,55675],"loot":[],"why":["Three different tablets give Hilda 24% more tablet effect every map. Jado’s roll only averages 20%.","More rare monsters helps every mechanic on the map at once."],"trade":"No single drop to aim for, so income is steadier but lower than a focused farm. Patient Battue adds extra bosses, so skip it if bosses kill you.","src":"g"},
{"id":"breach","name":"Breach Hiveblood","tag":"Feeds the Genesis tree","line":"Rares, Wombgifts and Hiveblood from every Breach. The Genesis tree turns the last two into things that sell.","mods":6,"ways":["Tier 14 or higher, six modifiers","Pack size and more rares: more Breach kills means more Hiveblood"],"want":["pack","rares"],"tabs":[{"type":"Breach","mods":[["Brimming","p","Map has (25–35)% increased number of Rare Monsters"],["of the Flow","s","(30–60)% increased Quantity of Hiveblood found in Map"]]},{"type":"Breach","mods":[["Challenger’s","p","Monsters have (10–15)% increased Effectiveness"],["of the Form","s","(30–60)% increased Quantity of Wombgifts found in Map"]]},{"type":"Breach","mods":[["Breeding","p","(5–7)% increased Pack Size in Map"],["of the Invasion","s","Unstable Breaches in Map spawn (1–2) additional Rare Monsters when Stabilised"]]}],"m":"J","mo":["Partial Translations","Long Days","In The Wrong Hands"],"alt":"Doryani’s Evolutionary Pressure and Stitch the Flesh, if you are after the rares.","nodes":["Moment of Risk","Matriarch’s Power","Divine Power"],"key":[57514,4871,52474,16758],"loot":["Breachlord Sac","Reaver Catalyst","Sibilant Catalyst","Breachstone"],"why":["One tablet with a high “of the Flow” roll is enough. The other two earn more with Wombgifts and extra rares.","“of the Invasion” adds up to two rares each time a Breach stabilises, on top of the two from Moment of Risk."],"trade":"Six or more rares at once is a lot: use a second “of the Form” until you can handle them. For Simulacrum Splinters, swap one for a Delirium Tablet: one guide made 54 div over 20 maps with it and 48 without, but you lose a Breach per map and the fog is harder. Spend Hiveblood before it reaches 100,000. Don’t use tablets in Stronghold maps, where they can block the objective.","src":"g"},
{"id":"abyss","name":"Abyss and Delirium","tag":"Omens and splinters","line":"Go down into every Abyssal Depths for omens. One Delirium Tablet pays for the maps that have none.","mods":6,"ways":["Tier 15, six modifiers: monster effectiveness, then item rarity","“Abysses lead to an Abyssal Boss” is the desecrated prefix to keep"],"want":["eff","rarity"],"tabs":[{"type":"Abyss","mods":[["Brimming","p","Map has (25–35)% increased number of Rare Monsters"],["of the Depths","s","Abysses in Map have (10–20)% increased chance to lead to an Abyssal Depths"]]},{"type":"Abyss","mods":[["Abounding","p","Map has (15–20)% increased Monster Rarity"],["of Hollows","s","Map contains an additional Abyss"]]},{"type":"Delirium","mods":[["Teeming","p","Map has (30–40)% increased Magic Monsters"],["of the Simulacrum","s","(15–30)% increased Stack size of Simulacrum Splinters found in Map"]]}],"m":"D","mo":["Evolutionary Pressure","Improved Calibration","Disengaged Safeties","Stitch the Flesh"],"alt":"Jado’s Partial Translations for stronger tablets.","nodes":["Close to the Surface","Dark Depths","From Below","Unholy Influence"],"key":[25524,965,35469,55675],"loot":["Omen of Light","Tecrod’s Gaze","Amanamu’s Gaze","Ulaman’s Gaze","Kulemak’s Invitation","Omen of Abyssal Echoes","Simulacrum"],"why":["Since 1.0 the good omens come almost only from the Abyssal Depths, mostly from the last rare down there. On the surface they are now very rare.","Close to the Surface makes your Waystone and your Abyss Tablets count in the Depths. Without it, only how many Abysses you open matters, so cheap tablets are fine.","Splinters and Emotions come from every map, so an hour without an omen still pays."],"trade":"One omen decides a session. Abyss on its own was rated lower after 1.0: one guide tested about 12 div an hour. Too much fog? Use a third cheap Abyss Tablet. Only one Delirium Tablet: with several, players find that Abysses stop appearing.","src":"g"},
{"id":"ritual","name":"Ritual omens","tag":"Omens for Tribute","line":"Reroll altars for omens and defer the expensive ones.","mods":6,"ways":["Corrupted, area level 79 or higher","Pack size first. Revived monsters keep the map’s modifiers, so skip the dangerous ones."],"want":["pack","rares"],"tabs":[{"type":"Ritual","uniq":"Freedom of Faith","text":"Favours cost 10–15% more Tribute, but you can reroll them twice as many times","mods":[]},{"type":"Ritual","mods":[["Brimming","p","Map has (25–35)% increased number of Rare Monsters"],["of Omens","s","Ritual Favours in Map have (35–70)% increased chance to be Omens"]]},{"type":"Ritual","mods":[["Breeding","p","(5–7)% increased Pack Size in Map"],["of Prayers","s","Ritual Altars in Map allow rerolling Favours (1–3) additional times"]]}],"m":"J","mo":["Partial Translations","Long Days","Unexpected Missions"],"alt":"Doryani for heavier Waystones.","nodes":["Reborn in Shadow","Royal Tithe","Tempting Offers","Hour of the Nameless"],"key":[39561,20223,32649,55675],"loot":["Omen of Sinistral Annulment","Omen of Dextral Annulment","Omen of Sinistral Erasure","Omen of Whittling","An Audience with the King"],"why":["Extra rerolls mean more pages to look at, and “of Omens” makes each page better.","Summoning Circles inside the ritual circle add bosses to sacrifice."],"trade":"“of Prayers” is the most expensive Ritual modifier. On a budget use “of the Dogma” (cheaper rerolls) instead. Do the boss arena and circle altars first. The four Chaotic omens no longer drop.","src":"g"},
{"id":"cleansed","name":"Cleansed maps","tag":"Fracturing Orbs","line":"Clear a Corrupted Nexus, then run the Cleansed maps it leaves behind.","mods":6,"ways":["Tier 15, in Cleansed areas of level 75 or higher","Monster rarity and effectiveness: the rares carry the loot"],"want":["eff","rares"],"tabs":[{"type":"Expedition","mods":[["Abounding","p","Map has (15–20)% increased Monster Rarity"],["of the Summoning","s","Map has (70–100)% increased chance to contain a Summoning Circle"]]},{"type":"Expedition","mods":[["Challenger’s","p","Monsters have (10–15)% increased Effectiveness"],["of the Summoning","s","Map has (70–100)% increased chance to contain a Summoning Circle"]]},{"type":"Expedition","mods":[["Summoner’s","p","Map contains an additional Summoning Circle"]]}],"m":"J","mo":["Partial Translations","Long Days","Unexpected Missions"],"alt":"","nodes":["Healing the Land","Serle’s Legacy","Energised Runes","Lord of the Runes"],"key":[35272,54341,55675,32649],"loot":["Fracturing Orb","Divine Orb","Omen of Light","Omen of Abyssal Echoes"],"why":["Healing the Land adds 8 packs of Cleansed monsters to these maps and lets them drop Fracturing Orbs. Take it first.","Summoning Circle bosses here can drop one too, with Gift of the Cleansed set to Summoning Circles.","Jado, not Doryani: one player got 18 Fracturing Orbs in 30 maps with him, and 5 in 30 with Doryani."],"trade":"The maps run out, so you keep looking for the next Corrupted Nexus, and on normal maps these passives do little. The hourly figure is one player’s 60 maps. He used three cheap Expedition Tablets and didn’t say which modifiers, so the ones above are our pick. Energised Runes already gives circle bosses extra modifiers: don’t add more.","src":"g"},
{"id":"delirium","name":"Delirium fog bank","tag":"Splinters and Emotions","line":"Spread fog to 200%, then spend your best Waystones inside it.","mods":6,"ways":["Level 75 or higher, or Splinters won’t drop","Pack size and more rares"],"want":["pack","rares"],"tabs":[{"type":"Delirium","mods":[["Abounding","p","Map has (15–20)% increased Monster Rarity"],["of the Simulacrum","s","(15–30)% increased Stack size of Simulacrum Splinters found in Map"]]},{"type":"Delirium","mods":[["Brimming","p","Map has (25–35)% increased number of Rare Monsters"],["of Shattering","s","Delirium Fog in Map spawns (12–26)% increased Mirror Shards"]]},{"type":"Delirium","mods":[["Teeming","p","Map has (30–40)% increased Magic Monsters"],["of Persecution","s","Delirium Monsters in Map have (15–30)% increased Pack Size"]]}],"m":"J","mo":["Partial Translations","Long Days","In The Wrong Hands"],"alt":"","nodes":["Is this about me... or you?","You can’t scare me anymore!","I see your true nature now!"],"key":[21420,52474,16758,64838],"loot":["Simulacrum","Simulacrum Splinter","Concentrated Liquid Isolation","Potent Liquid Ferocity","Potent Liquid Contempt"],"why":["Fog spreading to four more maps builds the bank, and rares push it higher.","300 Splinters make a Simulacrum, which you can run or sell."],"trade":"The hardest farm here, and no 1.0 run has been reported: Abyss and Delirium is the safer way to farm splinters. A slower build should use “of Eternity” or “of the Unending” so the fog lasts. Leave out I know your childhood fears...: it turns a fifth of your Emotions Ancient, and Ancient Concentrated Liquid Isolation sells for a small part of the normal one.","src":"g"},
{"id":"essence","name":"Essences","tag":"Quick stops on any map","line":"Extra essences per map, corrupted for a second roll.","mods":6,"ways":["Every Waystone modifier adds essence chance with Intensifying Energies","Skip modifiers that make single rares dangerous"],"want":["drop","rares"],"tabs":[{"type":"Overseer","mods":[["Crystallised","p","Map contains an additional Essence"],["of Crystals","s","Map contains (1–2) additional Essences"]]},{"type":"Overseer","mods":[["Crystallised","p","Map contains an additional Essence"],["of the Essence","s","Map has (70–100)% increased chance to contain Essences"]]},{"type":"Overseer","mods":[["Crystallised","p","Map contains an additional Essence"],["of the Essence","s","Map has (70–100)% increased chance to contain Essences"]]}],"m":"D","mo":["Archaic Corruption","Stitch the Flesh","Evolutionary Pressure"],"alt":"Hilda’s Contagious Carrion if you kill map bosses easily.","nodes":["Edict’s Aftermath","Multi-Dimensional Lattice","Crystalline Overgrowth","Intensifying Energies"],"key":[55675,63810,26988,45387],"loot":["Essence of Hysteria","Essence of Horror","Greater Essence of Opulence","Perfect Essence of Battle","Essence of Insanity","Bloodbound Essence"],"why":["Each Crystallised tablet is a guaranteed extra essence.","The two essence choice nodes below follow today’s prices."],"trade":"Essence monsters hit hard with Multi-Dimensional Lattice, so leave it out until you kill them quickly. Most essences are cheap; a few corrupted ones carry the profit. Since 1.0.1, Sanguar essence monsters are stronger and pay more, with two essences of their own.","src":"m"},
{"id":"exped","name":"Expedition","tag":"Alch and go","line":"Alch and go. You choose which monsters to wake, so it is gentle on weak builds.","mods":6,"ways":["Tier 15, rolled with an Alchemy Orb and run","Item rarity helps, monster modifiers mostly do not"],"want":["rarity","drop"],"tabs":[{"type":"Expedition","mods":[["Collector’s","p","(8–12)% increased Rarity of Items found in Map"],["of Remnants","s","Expeditions have +(30–40)% Surpassing chance to contain an additional Verisium Remnant"]]},{"type":"Expedition","mods":[["Brimming","p","Map has (25–35)% increased number of Rare Monsters"],["of Twins","s","Expeditions have +(30–40)% Surpassing chance to Duplicate Runic Monsters in Map"]]},{"type":"Expedition","mods":[["Treasurer’s","p","Map contains (2–3) additional Rare Chests"],["of Knowledge","s","(15–25)% increased Quantity of Expedition Logbooks dropped by Runic Monsters in Map"]]}],"m":"D","mo":["Stitch the Flesh"],"alt":"","nodes":["Buried Ambition","Gaining Traction","Sown Seeds","The Quest Continues"],"key":[12090,52933,182,379],"loot":["Expedition Logbook","Liquid Verisium"],"why":["No master adds Expedition content, so take the extra revive.","Global rarity is the pick on The Journey Ahead and Nemesis Rising here."],"trade":"A relaxed option, not a top earner: about 5 to 10 div an hour once a league is past its first week. The desert version was the good one until 1.0.0c weakened Desert Adept, so there is no reason to look for desert maps now. The money is in Grand Expedition, once your build can take it.","src":"g"},
{"id":"grand","name":"Grand Expedition","tag":"Logbooks and Remnants","line":"Sail out with a Logbook, chain the Remnants and open every currency chest.","mods":6,"ways":["Tier 15. Six modifiers to start, eight once that feels easy","Monster effectiveness first, then item rarity. Pack size does least"],"want":["eff","rarity"],"tabs":[{"type":"Irradiated","mods":[["Challenger’s","p","Monsters have (10–15)% increased Effectiveness"],["of Undertaking","s","Map has 1 additional random Modifier"]]},{"type":"Irradiated","mods":[["Collector’s","p","(8–12)% increased Rarity of Items found in Map"],["Challenger’s","p","Monsters have (10–15)% increased Effectiveness"]]},{"type":"Irradiated","mods":[["Brimming","p","Map has (25–35)% increased number of Rare Monsters"],["Collector’s","p","(8–12)% increased Rarity of Items found in Map"]]}],"m":"D","mo":["Evolutionary Pressure","Improved Calibration","Stitch the Flesh"],"alt":"Jado’s Partial Translations for stronger tablets, without the extra revive.","nodes":["Sown Seeds","Feeling Lucky?","Gaining Traction","The Quest Continues","Face the Past"],"key":[16758,51877,42673,379],"loot":["Perfect Flux","Perfect Exalted Orb","Divine Orb","Olroth’s Saga","Uhtred’s Saga"],"why":["Only Irradiated Tablets work out here. Expedition Tablets do nothing on the ocean.","Logbooks are cheap, so the tablets are most of the cost. Two good prefixes are enough for most builds.","Weak build? Skip the Remnants and only open the currency chests."],"trade":"The top figures come from very strong builds: one spent 86 div over 67 maps. A death late in a chain costs you the rest of it, and one immunity you can’t beat ruins everything after it, so hover each Remnant first. “of Undertaking” tablets cost 1 to 3 div: keep them for the big maps.","src":"g"},
{"id":"boss","name":"Bosses and Citadels","tag":"Fragments and uniques","line":"Powerful bosses in every map, with Citadels and pinnacle fragments on top.","mods":6,"ways":["Waystone drop chance: Citadel fragments scale with it","Clean, survivable modifiers for the boss itself"],"want":["drop","rarity"],"tabs":[{"type":"Overseer","uniq":"Cruel Hegemony","text":"Map bosses have 1 extra modifier","mods":[]},{"type":"Overseer","mods":[["Collector’s","p","(8–12)% increased Rarity of Items found in Map"],["of Treasure","s","(35–60)% increased Rarity of Items dropped by Map Bosses"]]},{"type":"Overseer","mods":[["Abounding","p","Map has (15–20)% increased Monster Rarity"],["of Hoards","s","(13–20)% increased Quantity of Items dropped by Map Bosses"]]}],"m":"D","mo":["Head of the Snake","Hidden Patterns","Stitch the Flesh"],"alt":"Jado’s In The Wrong Hands and Ancient Activations if you want uniques from map bosses.","nodes":["Eons of Domination","Civil Contentment","Matriarch’s Power","Patriarch’s Power"],"key":[16758,32649,54341,45829],"loot":["Weathered Crisis Fragment","Ancient Crisis Fragment","Faded Crisis Fragment"],"why":["Pinnacle fragments scale with the Waystone’s drop chance, not with tablets.","Head of the Snake can reveal a Citadel when a Powerful Map Boss dies."],"trade":"Head of the Snake removes your revives in pinnacle fights. Swap it out before a boss you are still learning. With Civil Contentment, a Citadel boss that invades your map is gone if you die: since 1.0.1 it no longer comes back.","src":"g"}
];
const MASTERS = {"Breeding Season":["H","15% more rare monsters, and rares have 25% more chance of modifiers"],"Mighty Prey":["H","25% chance to upgrade the map boss to a Powerful Map Boss"],"Contagious Carrion":["H","25% chance for an essence to pass to a random unique monster when its monster dies"],"Dangerous Game":["H","20% chance for Rogue Exiles to flee to the next map and upgrade their gear"],"Ancient Inscriptions":["H","8% more tablet effect for each different tablet type in the map"],"Patient Battue":["H","25% chance a rare monster is replaced by a random map boss"],"Gutting and Skinning":["H","5% chance for an extra unique from pinnacle bosses"],"Claimed Territories":["H","45% chance for Overlord’s Influence and Domain to add twice as much"],"Trove Seekers":["J","Twice the rare chests, and Strongboxes are twice as likely to be unique"],"In The Wrong Hands":["J","Powerful Map Bosses drop one extra unique"],"Unexpected Missions":["J","Corrupted Waystones get one more random modifier"],"Mysterious Gifts":["J","Strongbox rares and unique monsters can drop Cryptic Keys"],"Partial Translations":["J","0 to 40% more tablet effect, rolled each map"],"Stolen Relics":["J","Unique Strongboxes can drop a Twilight Reliquary Key"],"Long Days":["J","20% more chance of random extra content"],"Keen Appraisal":["J","50% more Exceptional items"],"Ancient Activations":["J","5% chance for Powerful Map Bosses to add an Ancient Modifier nearby"],"Stitch the Flesh":["D","One more revive in every map"],"Archaic Corruption":["D","Essence monsters are corrupted, with a 13% chance to corrupt an essence again"],"Evolutionary Pressure":["D","Rarity, effectiveness and rare modifiers for every modifier on the Waystone"],"Improved Calibration":["D","25% more effect from either the prefixes or the suffixes on your Waystone"],"Disengaged Safeties":["D","Every map is Irradiated, for a higher area level"],"Mechanical Guardians":["D","Strongboxes are guarded by a Construct and gain item quantity per modifier"],"Hidden Patterns":["D","10% chance to open nearby maps when you finish one"],"Head of the Snake":["D","25% chance for an extra unique from pinnacle bosses, with no revives in those fights"]};
const WHO = { H: 'Hilda', J: 'Jado', D: 'Doryani' };
const KIND = { rarity: 'Item rarity', pack: 'Pack size', eff: 'Monster effectiveness', rares: 'Magic and rare monsters', drop: 'Waystone drop chance' };
const GROUPS = [['core', 'Main tree'], ['bre', 'Breach'], ['aby', 'Abyss'], ['rit', 'Ritual'], ['del', 'Delirium'], ['exp', 'Expedition'], ['tem', 'Temple']];
const SRC = { g: 'Guides', m: 'Judgement call', p: 'Today\u2019s prices' };
const cur = (s) => String(s).replace(/'/g, '\u2019');
const fmt = (n) => (n >= 100 ? Math.round(n).toLocaleString() : n >= 10 ? String(Math.round(n)) : n.toFixed(1));
const CH = new Map(CHOICES.map((c) => [c.h, c]));

const KEEP = 'strats-maps';
const ST = { goal: 'maps', group: 'core', mine: {} };
try { Object.assign(ST, JSON.parse(localStorage.getItem(KEEP)) || {}); } catch (e) { /* no storage */ }
if (!SETUPS.some((s) => s.id === ST.goal)) ST.goal = 'maps';
if (!ST.mine || typeof ST.mine !== 'object') ST.mine = {};
const save = () => { try { localStorage.setItem(KEEP, JSON.stringify(ST)); } catch (e) { /* no storage */ } };
const LIVE = new Set();   // the drawn tabs, so a goal picked in one follows in the other
const setGoal = (id) => { ST.goal = id; save(); LIVE.forEach((f) => f()); };

/** The option to take for a goal: { i, why, src }. A choice that turns on prices is worked out from the poe.ninja file. */
function pick(c, goal, px) {
  const P = (px && px.prices) || null;
  if (goal in c.by) return { i: c.by[goal], why: c.why, src: c.src };
  if (typeof c.d === 'number' || c.d == null) return { i: c.d, why: c.why, src: c.src };
  if (!P) return { i: { dowse: 2, pattern: 5, swamp: 1 }[c.d], why: 'Prices have not loaded, so this is the usual best seller.', src: 'p' };
  if (c.d === 'swamp') {
    const ch = P['Chaos Orb'] || (px.divine_ex && px.chaos_per_divine ? px.divine_ex / px.chaos_per_divine : 0);
    if (!ch) return { i: 2, why: 'Pack size, as the Chaos Orb price has not loaded.', src: 'p' };
    return ch > 1.3 ? { i: 1, why: 'A Chaos Orb is worth about ' + fmt(ch) + ' Exalted, so Exalted dropping as Chaos is a straight gain. The first option loses money.', src: 'p' }
      : ch < 0.77 ? { i: 0, why: 'Exalted Orbs are worth more than Chaos right now.', src: 'p' } : { i: 2, why: 'The two orbs are worth about the same, so take the pack size.', src: 'p' };
  }
  const v = c.text.map((t) => {
    const nm = [];
    const re = /(Greater\/Perfect|Greater|Perfect) Essence of ((?:the )?[A-Z]\w+)/g; let m;
    while ((m = re.exec(t))) (m[1] === 'Greater/Perfect' ? ['Greater', 'Perfect'] : [m[1]]).forEach((g) => nm.push(g + ' Essence of ' + m[2]));
    const p = nm.map((n) => P[n]).filter((x) => x > 0);
    return p.length ? p.reduce((a, b) => a + b, 0) / p.length : 0;
  });
  const i = v.indexOf(Math.max(...v));
  if (!(v[i] > 0)) return { i: { dowse: 2, pattern: 5 }[c.d], why: 'No essence prices loaded, so this is the usual best seller.', src: 'p' };
  const second = v.map((x, k) => [x, k]).sort((a, b) => b[0] - a[0])[1];
  return { i, why: 'Its Greater and Perfect essences average ' + fmt(v[i]) + ' exalted, against ' + fmt(second[0]) + ' for ' + c.labels[second[1]] + '. Few sell, so prices jump around.', src: 'p' };
}

const SETUP_ART = { climb: 'Waystone (Tier 15)', maps: 'Waystone (Tier 1)', breach: 'Breachstone', abyss: 'Abyss Tablet', ritual: 'Ritual Tablet', delirium: 'Simulacrum', cleansed: 'Fracturing Orb', essence: 'Essence of Horror', exped: 'Expedition Tablet', grand: 'Expedition Logbook', boss: 'Ancient Crisis Fragment' };
// a card's picture, its small label and its name
const itemHead = (c, name, small, title, uq) => { const p = KIT.art(name, 'px-m'), h = mk('div', 'st-ih'), t = mk('div'); t.append(mk('small', '', small), mk('b', uq ? 'uq' : '', title)); if (p) h.append(p); h.append(t); c.append(h); };
const ul = (a) => { const u = mk('ul', 'st-ul'); a.forEach((t) => u.append(mk('li', '', t))); return u; };

// ---------- Currency per hour: players' reports of 1.0 runs, not measurements. [low, high, where most hourly reports sit],
// in Divine Orbs an hour. A report given per map is counted at EARN_PACE maps an hour. Sources: v vtomes (25 Dec 2026),
// k kami-labs (20 Dec 2026), f farmofexile (23 Dec 2026). A setup with no 1.0 report has no entry, and says so.
// These typed-in figures are only what shows until the prices arrive: local/tools/earn.py reads the sources again every night
// and sends its figures along with the prices (px.earn), which then replace all of these (earnLive, earnOf).
const EARN_PACE = 8, EARN_AT = '27 Dec 2026';
const EARN = {
  ritual: { lo: 20, hi: 31, mid: 27, r: [['About 20 div an hour over 50 maps, on ordinary Ritual Tablets', 'v'], ['27 to 31 div an hour in city maps or with Head of the King chains', 'f']], note: '1.0 took four omens out of Ritual, so older figures are too high.' },
  breach: { lo: 3, hi: 25, mid: 24, r: [['About 25 div an hour over 50 maps, with Delirium added and about 24 div of setup', 'v'], ['About 24 div an hour on a priced run', 'f'], ['About 1 div every 2 to 3 maps on three Breach Tablets', 'k']], note: 'The high figures count selling what the Genesis tree births.' },
  abyss: { lo: 3, hi: 26, mid: 21, r: [['26 div an hour over 71 maps, with Delirium added', 'v'], ['22 to 23 div an hour at 10 maps an hour, from a single test', 'k'], ['20 to 21 div an hour on priced runs', 'f'], ['About 1 div every 3 maps on cheap tablets', 'k']], note: '1.0 lowered Abyss omen drops, so older figures are too high.' },
  boss: { lo: 2, hi: 20, mid: 20, r: [['20 or more div an hour over three hours, rushing Citadels and anomaly bosses', 'v'], ['About 6 chaos of profit per map boss', 'k']], note: 'Only one hourly report so far, from a build that kills bosses in seconds.' },
  exped: { lo: 5, hi: 10, mid: 8, r: [['20 or more div in 3 to 4 hours, alch and go with no tablets', 'k'], ['About 10 div an hour rushing currency chests on self-found Waystones', 'v']], note: 'Juiced Grand Expedition is a different farm: reports run from 25 to 45 div an hour on eight-modifier Waystones.' },
  essence: { lo: 5, hi: 9, mid: 7, r: [['About 9 div an hour at three minutes a map', 'f'], ['About 26 div over the 30 to 40 maps from tier 1 to 15', 'k']], note: '' },
};
const EARN_SRC = { v: 'vtomes', k: 'kami-labs', f: 'farmofexile', a: 'AOEAH' };
// The other Strats tabs, and the setups added 29 Dec 2026 (cleansed, grand).
// A Temple report given per 60 crystals is counted at EARN_TEMPLE hours: ten runs and about 40 minutes of beacon maps.
const EARN_TEMPLE = 1.5;
const EARN_MORE = {
  genesis: { lo: 13, hi: 25, mid: 24, r: [['About 25 div an hour on two runs of Breach with the tree\u2019s births sold, one of them over 50 maps', 'v'], ['12 to 15 div an hour on three other runs', 'v'], ['23 to 24 div an hour on a priced run', 'f']], note: 'This is the whole Breach farm, tree included. Nobody reports the tree alone by the hour: one run took about 17 div from births over 50 maps.' },
  grand: { lo: 25, hi: 45, mid: 43, r: [['25 div an hour over 66 maps, on Olroth and the Aberration', 'v'], ['45 div an hour on the same farm with 86 div spent over 67 maps', 'v'], ['42 to 45 div an hour on eight-modifier Waystones and three tablets', 'f']], note: 'It costs a Divine Orb or more a map, and it is the hardest content in the game.' },
  cleansed: { lo: 34, hi: 34, mid: 34, r: [['About 34 div an hour over 60 maps in 3 hours, 6.5 div spent', 'v']], note: 'One player so far, with fast maps: 20 an hour.' },
  trial: { lo: 19, hi: 19, mid: 19, r: [['18.8 div an hour at today\u2019s prices: Trial of Chaos 30-Round Farm', 'f']], note: 'One player, ten runs of 30 rounds at about half an hour each, on a build that survives all 30.' },
  farm: { lo: 30, hi: 40, mid: 35, r: [['30 to 40 div an hour, 3 to 5 div a run, on smithy rooms without killing Atziri', 'k']], note: 'One report, and it starts once the temple is built, which takes many runs.' },
  rush: { lo: 5, hi: 13, mid: 10, r: [['About 20 div from 60 crystals', 'k'], ['10 to 20 div from 60 crystals on a modest build', 'a'], ['About 11 div in two hours that were only partly temple', 'v']], note: 'Nobody has timed an hour in 1.0: 60 crystals are counted at an hour and a half, beacon maps included. Atziri\u2019s Communion is a bonus, not counted.' },
};
// ---------- At the player's own pace (2 Jan 2027). What a farm made a map, in divines: [lowest, highest, middle, reports that give a pace, reports counted].
// earn.py works it out with the figures (px.earn.map); these stand in until it has reached the page. A farm that is not in it is never scaled, and OWN_NOT says why.
const EARN_MAP = { ritual: [2.35, 4.87, 4.78, 3, 3], breach: [0.33, 3.86, 2.79, 6, 8], abyss: [0.33, 3.34, 2.44, 5, 6], essence: [0.44, 0.87, 0.44, 2, 2], cleansed: [1.7, 1.7, 1.7, 1, 1], genesis: [1.32, 3.86, 2.79, 5, 7], grand: [2.7, 5.6, 4.15, 2, 2] };
const OWN_NOT = { boss: 'It follows the bosses and Citadels you find, not the maps you run', farm: 'It is paid by temple runs, not maps', rush: 'It is paid by temple runs, not maps', trial: 'It is paid by Trial runs, not maps' }, OWN_FEW = 'Too few of its reports say how fast their maps were';
const PACE_KEY = 'strats-pace', PACE_MIN = 1, PACE_MAX = 60;
// what was typed, as minutes: 0 when empty, null when it is not a time a map can take
const paceOf = (v) => { const t = String(v == null ? '' : v).trim().replace(',', '.'); if (!t) return 0; const n = /^\d*\.?\d+$|^\d+\.$/.test(t) ? Math.round(parseFloat(t) * 10) / 10 : NaN; return n >= PACE_MIN && n <= PACE_MAX ? n : null; };
let PACE = 0; try { PACE = paceOf(localStorage.getItem(PACE_KEY)) || 0; } catch (e) { /* no storage */ }
const few1 = (x) => String(+x.toFixed(1)), BOXES = new Map();   // the drawn boxes with a figure, drawn again when the pace changes
const EMON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const eDay = (iso) => { const d = new Date(iso + 'T12:00:00Z'); return isNaN(d) ? '' : d.getUTCDate() + ' ' + EMON[d.getUTCMonth()]; };
let eSeen = null, eLive = null;
// the figures that came with the prices, or null: every farm must be whole, or none of it is used
const earnLive = (px) => {
  const e = px && px.earn; if (e === eSeen) return eLive; eSeen = e; eLive = null;
  const ok = (f) => f && [f.lo, f.mid, f.hi].every(Number.isFinite) && f.lo >= 0 && f.lo <= f.mid && f.mid <= f.hi && Array.isArray(f.r) && f.r.every((x) => Array.isArray(x) && typeof x[0] === 'string');
  if (e && e.farms && e.src && eDay(e.at || '') && Object.keys(e.farms).length && Object.keys(e.farms).every((k) => ok(e.farms[k]))) eLive = e;
  return eLive;
};
const EARN_NEW = '2026-12-29';   // prices read up to this day can lack the farms added on it: the typed-in figure stands in
const earnOf = (id, px) => { const L = earnLive(px); return (L && L.farms[id]) || (L && L.at > EARN_NEW ? undefined : EARN[id] || EARN_MORE[id]); };
// the same at the player's own pace: what a map made, times their maps an hour. own is how it was worked out; not is why it stays as reported
const ownOf = (id, px) => {
  const e = earnOf(id, px); if (!e || !PACE) return e;
  const L = earnLive(px), M = (L && L.map) || EARN_MAP, m = OWN_NOT[id] ? null : M[id]; if (!Array.isArray(m) || !m.slice(0, 5).every(Number.isFinite) || m[0] > m[2] || m[2] > m[1]) return { ...e, not: OWN_NOT[id] || OWN_FEW };
  const k = 60 / PACE, [lo, hi, mid] = m.map((x) => Math.round(x * k)); return { ...e, lo, hi, mid, own: m };
};
const earnSrc = (k, px) => { const L = earnLive(px); return (L && L.src[k] && L.src[k].name) || EARN_SRC[k] || k; };
// when the figures were read, and what is wrong with them, in a sentence or two
const earnAge = (px) => {
  const L = earnLive(px); if (!L) return 'Checked ' + EARN_AT + '.';
  const S = Object.values(L.src), auto = S.filter((x) => x.auto), names = (a) => a.map((x) => x.name).join(' and ');
  const good = auto.filter((x) => x.ok !== false), bad = auto.filter((x) => x.ok === false), moved = S.filter((x) => x.changed), days = Math.floor((Date.now() - new Date(L.at + 'T12:00:00Z')) / 864e5);
  const out = [(good.length ? names(good) + ' read ' + eDay(L.at) + ', the rest' : 'Read') + ' by hand ' + eDay(L.hand || L.at) + '.'];
  bad.forEach((x) => out.push(x.name + ' could not be read, so its figures' + (x.read ? ' of ' + eDay(x.read) : '') + ' stand.'));
  moved.forEach((x) => out.push(x.name + ' has changed its page since, so its reports here may be out of date.'));
  if (days > 7) out.push('Not refreshed for ' + days + ' days.');
  return out.join(' ');
};
// the same in a few words, beside the name of a closed section: what is wrong comes before the day
const earnWhen = (px) => {
  const L = earnLive(px); if (!L) return 'checked ' + EARN_AT;
  const S = Object.values(L.src), days = Math.floor((Date.now() - new Date(L.at + 'T12:00:00Z')) / 864e5);
  return days > 7 ? 'not refreshed for ' + days + ' days' : S.some((x) => x.ok === false || x.changed) ? 'read ' + eDay(L.at) + ', some are older' : 'read ' + eDay(L.at);
};
const divPic = (c) => KIT.art('Divine Orb', c || 'px-xs');
const earnFig = (e) => { const b = mk('b', 'st-ef', !e.hi ? 'under 1' : e.lo === e.hi ? 'about ' + e.lo : e.lo + ' to ' + e.hi), p = divPic(); if (p) b.append(' ', p); else b.append(' div'); return b; };
// one or more reported figures, drawn into a .st-earn box: [label or '', figure]. foot adds where the figures come from
const earnBox = (eb, list, px, foot) => {
  if (!list.length) { eb.replaceChildren(); return; }
  const heads = [], more = [];
  list.forEach(([label, e]) => {
    const head = mk('p', 'st-eh'), ex = px && px.divine_ex ? Math.round(e.lo * px.divine_ex / 100) * 100 : 0;
    const how = e.own ? 'at your pace, an hour' : 'reported an hour'; head.append(mk('small', '', label ? label + ', ' + how : e.own ? 'At your pace, an hour' : 'Reported, an hour'), earnFig(e));
    const det = mk('ul', 'st-ul'); e.r.forEach(([t, k]) => { const li = mk('li', '', t + ' '); li.append(mk('small', '', '(' + earnSrc(k, px) + ')')); det.append(li); });
    if (e.own) { const [lo, hi, , n, of] = e.own; more.push(mk('p', 'pg-note', 'At your pace is an estimate: ' + (lo === hi ? 'about ' + few1(lo) : few1(lo) + ' to ' + few1(hi)) + ' div a map in the ' + (n < of ? n + ' of ' + of + ' reports that give their pace' : n === 1 ? 'one report' : n + ' reports') + ', times your ' + few1(60 / PACE) + ' maps an hour. It takes your maps to pay the same as theirs.' + (foot ? '' : ' The reports, as given:'))); }
    else if (e.not) more.push(mk('p', 'pg-note', e.not + ', so this is as reported and not at your pace.'));
    const tail = [e.note, ex ? 'The low end is about ' + ex.toLocaleString() + ' exalted an hour at today\u2019s price.' : ''].filter(Boolean).join(' ');
    heads.push(head); more.push(...(foot && label ? [mk('h3', 'st-h3', label)] : []), det, ...(tail ? [mk('p', 'pg-note', tail)] : []));
  });
  if (!foot) { eb.replaceChildren(...more, mk('p', 'pg-note', earnAge(px))); return; }   // Map setups: the figure is at the top of the page, and the section is the fold
  const was = eb.querySelector('details'), d = mk('details', 'st-more'); d.open = was ? was.open : KIT.allOpen();
  d.append(mk('summary', '', 'The reports behind ' + (list.length > 1 ? 'these' : 'this')), ...more, mk('p', 'pg-note', 'Players\u2019 reports of 1.0 runs, not measured. ' + earnAge(px) + ' The farm list compares them.'));
  eb.replaceChildren(...heads, d);
};
KIT.earnInto = (eb, id, px) => { if (!eb) return; BOXES.set(eb, () => KIT.earnInto(eb, id, px)); const e = ownOf(id, px); if (e) earnBox(eb, [['', e]], px, true); else eb.replaceChildren(); };   // no report: the box empties, so the last board's figure does not stay

{ const g = document.querySelector('#strat-genesis [data-s="earn"]'); if (g) KIT.earnInto(g, 'genesis', readPrices()); }

// ---------- How hard a farm is, the same for everyone (29 Dec 2026, the owner's rule: never guess what a build can do). Not listed: in between, no pill.
const HARD = { climb: 'easy', maps: 'easy', essence: 'easy', exped: 'easy', grand: 'hard', delirium: 'hard', boss: 'hard', trial: 'hard' };
const pill = (id) => { const h = HARD[id]; return h ? mk('span', 'fm-pill ' + h, h === 'easy' ? 'Easy' : 'Hard') : null; };

// ---------- Map setups
const MAPS = `
<div class="fm-two">
  <div class="fm-main">
    <section class="fm-s"><h2>In the map device</h2><div class="st-dev" data-s="device"></div>
      <details class="st-more"><summary>Which Waystone modifiers pay here</summary><div class="st-ways" data-s="ways"></div><details class="st-more"><summary>All Waystone modifiers by what they pay</summary><div class="st-scroll"><table class="st-tab-ways"><thead><tr><th>Modifier</th><th>What it does</th><th>Pays</th><th>More Waystones</th></tr></thead><tbody></tbody></table></div></details></details></section>
    <section class="fm-s"><h2>On the Atlas tree</h2><p class="st-p" data-s="nodes"></p><div class="st-keys" data-s="key"></div>
      <details class="st-more"><summary>Every other choice for this farm</summary><div class="st-keys" data-s="rest"></div></details><button type="button" class="nj-btn nj-ghost" data-s="tochoices">Show them on the Atlas</button></section>
    <section class="fm-s"><h2>Atlas master</h2><div data-s="master"></div></section>
  </div>
  <aside class="fm-side">
    <section class="fm-s"><h2>Watch out for</h2><p class="st-p" data-s="trade"></p></section>
    <section class="fm-s" data-s="lootbox"><h2>What pays</h2><p class="pg-note">Exalted each, today\u2019s poe.ninja prices. The dear ones are rare.</p><div class="st-bars" data-s="loot"></div></section>
  </aside>
</div>
${KIT.moreHead('More about this farm')}
${KIT.fold('Why this setup', '', '<div data-s="why"></div>', 'whysec')}
${KIT.fold('Who made what', '', '<div class="st-earn" data-s="earn"></div>', 'earnsec')}
${KIT.fold('Where this comes from', 'conquestcapped, AOEAH, dving', `<p class="pg-note">Setups come from guides checked against the game\u2019s modifier lists: <a href="https://conquestcapped.com/guides/path-of-exile-2/" target="_blank" rel="noopener">conquestcapped</a>, <a href="https://www.aoeah.com/news/4955--poe-2-10-atlas-tree--map-farming-strategies-conquerors-of-wraeclast" target="_blank" rel="noopener">AOEAH</a> and <a href="https://dving.net/guides/poe-2-precursor-towers-guide" target="_blank" rel="noopener">dving</a>. Essences are mostly a judgement call built from the same pieces.</p>`)}`;
function tabletCard(t, i) {
  const c = mk('div', 'st-item'); itemHead(c, t.uniq || t.type + ' Tablet', 'Tablet ' + (i + 1), t.uniq || t.type + ' Tablet', t.uniq); if (t.uniq && !c.querySelector('.px')) { const p = KIT.art((t.type || 'Overseer') + ' Tablet', 'px-m'); if (p) c.firstChild.prepend(p); }
  if (t.uniq) c.append(mk('p', '', t.text));
  t.mods.forEach(([n, , x]) => { const p = mk('p', '', x); p.prepend(mk('em', '', n)); c.append(p); });
  return c;
}
function wayChip(w) { const d = mk('div', 'st-way' + (w[6] ? ' risk' : '')); d.append(mk('b', '', '+' + (w[0]._v || w[4]) + '%'), mk('span', '', cur(w[0])), mk('small', '', cur(w[2]))); return d; }
dash.draw('strat_maps', {
  mount(el) {
    const host = mk('div', 'st'); KIT.fill(host, MAPS); el.replaceChildren(host);
    const S = (n) => host.querySelector('[data-s="' + n + '"]'); let px = null;
    S('tochoices').addEventListener('click', () => { const part = { breach: 'bre', abyss: 'aby', ritual: 'rit', delirium: 'del', exped: 'exp', grand: 'exp' }[ST.goal]; ST.group = part || 'core'; save(); LIVE.forEach((f) => f()); KIT.tab('choices'); });
    const order = ['rarity', 'pack', 'eff', 'rares'];
    host.querySelector('.st-tab-ways tbody').replaceChildren(...WAY.slice().sort((a, b) => order.indexOf(a[3]) - order.indexOf(b[3]) || b[4] - a[4]).map((w) => {
      const tr = mk('tr', w[6] ? 'risk' : ''); tr.append(mk('td', '', cur(w[0])), mk('td', '', cur(w[2])), mk('td', '', KIND[w[3]] + ' +' + w[4] + '%'), mk('td', '', '+' + w[5] + '%')); return tr;
    }));
    function show() {
      const s = SETUPS.find((x) => x.id === ST.goal), e = ownOf(s.id, px);
      if (e) { earnBox(S('earn'), [['', e]], px); S('earnsec-few').textContent = e.r.length + (e.r.length === 1 ? ' report, ' : ' reports, ') + earnWhen(px); } S('earnsec').hidden = !e; S('trade').textContent = s.trade;
      const way = mk('div', 'st-item way'); itemHead(way, 'Waystone (Tier 15)', 'Waystone', s.mods + ' modifiers'); way.append(...s.ways.map((t) => mk('p', '', t)));
      S('device').replaceChildren(way, ...s.tabs.map(tabletCard)); S('device').style.setProperty('--n', s.tabs.length + 1);
      const ms = mk('ul', 'st-mo'); s.mo.forEach((n) => { const li = mk('li'); li.append(mk('b', '', n), mk('span', '', MASTERS[n][1])); ms.append(li); });
      S('master').replaceChildren(mk('p', 'st-h', WHO[s.m]), ms, ...(s.alt ? [mk('p', 'pg-note', 'Or: ' + s.alt)] : []));
      S('why').replaceChildren(ul(s.why)); S('whysec-few').textContent = s.why.length + (s.why.length === 1 ? ' reason' : ' reasons');
      S('ways').replaceChildren(...s.want.map((k) => {
        const val = (w) => (k === 'drop' ? w[5] : w[4]);
        const l = WAY.filter((w) => k === 'drop' || w[3] === k).sort((a, b) => val(b) - val(a) || a[6] - b[6]);
        const chip = (w) => wayChip([w[0], w[1], w[2], w[3], val(w), w[5], w[6]]);
        const d = mk('div'), safe = l.filter((w) => !w[6]).slice(0, 4), risk = l.filter((w) => w[6]).slice(0, 3);
        d.append(mk('h3', 'st-h3', KIND[k]), ...safe.map(chip)); if (risk.length) d.append(mk('p', 'st-rk', 'Pays well, but dangerous'), ...risk.map(chip)); return d;
      }));
      S('nodes').textContent = 'Path to ' + s.nodes.join(', ') + '.';
      const kv = (h) => { const c = CH.get(h), r = pick(c, s.id, px), d = mk('div', 'st-kv'), full = cur(c.text[r.i]); d.append(mk('span', '', cur(c.name)), mk('b', '', c.labels[r.i])); if (full.toLowerCase() !== c.labels[r.i].toLowerCase()) d.append(mk('small', '', full)); return d; };
      S('key').replaceChildren(...s.key.map(kv));
      const part = { breach: 'bre', abyss: 'aby', ritual: 'rit', delirium: 'del', exped: 'exp', grand: 'exp' }[s.id];
      S('rest').replaceChildren(...CHOICES.filter((c) => !s.key.includes(c.h) && (c.g === 'core' || c.g === part)).map((c) => kv(c.h)));
      const P = (px && px.prices) || {}, by = new Map(Object.keys(P).map((k) => [cur(k), P[k]]));
      const L = s.loot.map((n) => [n, by.get(n)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
      S('lootbox').hidden = !L.length;
      S('loot').replaceChildren(...L.map(([n, v], i) => { const d = mk('div', 'st-fam' + (i ? '' : ' keep')), bar = mk('i'); bar.style.width = Math.max(1, 100 * v / L[0][1]) + '%'; const nm = mk('span', 'st-ln'), p = KIT.art(n, 'px-s'), pv = mk('b', '', fmt(v)), ex = KIT.art('Exalted Orb', 'px-xs'); if (p) nm.append(p); nm.append(n); if (ex) pv.append(' ', ex); d.append(nm, pv, bar); return d; }));
    }
    LIVE.add(show); show();
    return { show, prices(v) { const k = v ? v.fetchedAt || 'x' : null; if (k !== (px ? px.fetchedAt || 'x' : null)) { px = v; show(); } } };
  },
  update(el, made) { if (made) made.prices(readPrices()); },
  unmount(el, made) { if (made) LIVE.delete(made.show); },
});

// ---------- Atlas choices
const PICKS = `
<div class="at-m"><div class="st-box" data-s="map"></div><div class="st-seg" role="group" aria-label="Which Atlas tree"></div></div>
<label class="fm-pick"><span class="vh">Picks for</span><select data-s="goal"></select></label>
<p class="st-p" data-s="sum" role="status"></p>
<div class="st-cards" data-s="cards"></div>
${KIT.fold('How each option was picked', 'guides, today\u2019s prices, or a judgement call', `<p class="pg-note">Options are the current 1.0 wording. \u201cGuides\u201d means published 1.0 guides recommend it. \u201cJudgement call\u201d means no good advice was found, so it is chosen from the numbers. Changing an option is free in game.</p>`)}`;
dash.draw('strat_choices', {
  mount(el) {
    const host = mk('div', 'st'); KIT.fill(host, PICKS); el.replaceChildren(host);
    const S = (n) => host.querySelector('[data-s="' + n + '"]'); let px = null;
    const goal = S('goal'); goal.append(...SETUPS.map((g) => { const o = mk('option', '', g.name); o.value = g.id; return o; })); goal.addEventListener('change', () => setGoal(goal.value)); const mark = () => { goal.value = ST.goal; }, seg = host.querySelector('.st-seg');
    GROUPS.forEach(([k, n]) => { const b = mk('button', '', n + ' '); b.type = 'button'; b.dataset.k = k; b.append(mk('small', '', CHOICES.filter((c) => c.g === k).length)); b.addEventListener('click', () => { ST.group = k; save(); show(); }); seg.append(b); });
    const map = Stage(S('map'), NODES, EDGES);
    map.onpick = (id) => { const c = host.querySelector('[data-h="' + id + '"]'); if (c) { c.scrollIntoView({ block: 'center' }); host.querySelectorAll('.st-card.hit').forEach((x) => x.classList.remove('hit')); c.classList.add('hit'); } };
    let shown = ''; const opened = new Map();   // the cards opened or closed by hand, kept when they are drawn again
    function show() {
      if (!GROUPS.some((g) => g[0] === ST.group)) ST.group = 'core';
      mark(); seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === ST.group)));
      const list = CHOICES.filter((c) => c.g === ST.group), goal = SETUPS.find((s) => s.id === ST.goal);
      if (shown !== ST.group) { shown = ST.group; map.set(list.map((c) => c.h), 99, null, 'The ' + GROUPS.find((g) => g[0] === ST.group)[1] + ' part of the Atlas with its ' + list.length + ' choice nodes numbered, listed below', ST.group); }
      map.choose(Object.fromEntries(CHOICES.map((c) => [c.h, [pick(c, ST.goal, px).i, c.labels[pick(c, ST.goal, px).i], c.text.map(cur)]])));
      let sw = 0, set = 0;
      CHOICES.forEach((c) => { const r = pick(c, ST.goal, px); if (c.h in ST.mine) { set += 1; if (r.i != null && ST.mine[c.h] !== r.i) sw += 1; } });
      S('sum').textContent = (!set ? 'Mark the option you have in game, and this says what to switch when you change farm.'
        : set === 1 ? 'The one you have marked ' + (sw ? 'should be switched for ' : 'already matches ') + goal.name + '.'
        : sw ? sw + ' of the ' + set + ' you have marked should be switched for ' + goal.name + '.' : 'All ' + set + ' you have marked already match ' + goal.name + '.');
      S('cards').replaceChildren(...list.map((c, i) => {
        const r = pick(c, ST.goal, px), mine = ST.mine[c.h], card = mk('section', 'st-card'); card.dataset.h = c.h;
        const head = mk('button', 'st-ch'); head.type = 'button'; head.title = 'Find it on the map'; head.append(mk('em', '', i + 1), mk('b', '', cur(c.name))); head.addEventListener('click', () => map.go(c.h));
        if (mine != null && r.i != null && mine !== r.i) head.append(mk('span', 'st-sw', 'Switch'));
        const ops = mk('div', 'st-ops'), rest = mk('div', 'st-ops');   // open: what to take and what you have. The rest is closed under it, with the reason
        c.labels.forEach((l, k) => {
          const b = mk('button', r.i === k ? 'rec' : ''); b.type = 'button'; b.setAttribute('aria-pressed', String(mine === k));
          b.append(mk('b', '', l)); const full = cur(c.text[k]); if (full.toLowerCase() !== l.toLowerCase()) b.append(mk('small', '', full));
          if (r.i === k) b.append(mk('span', 'st-tag', 'Take this')); if (mine === k) b.append(mk('span', 'st-tag mine', 'You have this'));
          b.addEventListener('click', () => { if (ST.mine[c.h] === k) delete ST.mine[c.h]; else ST.mine[c.h] = k; save(); show(); }); (r.i === k || mine === k ? ops : rest).append(b);
        });
        const why = mk('p', 'st-why', r.why + ' '), d = mk('details', 'st-more'), n = rest.childNodes.length; why.append(mk('span', '', SRC[r.src]));
        d.open = opened.has(c.h) ? opened.get(c.h) : KIT.allOpen(); d.addEventListener('toggle', () => opened.set(c.h, d.open));
        d.append(mk('summary', '', 'Why' + (n ? ', and ' + (n === 1 ? 'the other option' : 'the ' + n + ' other options') : '')), why, ...(n ? [rest] : [])); card.append(head, ops, d); return card;
      }));
    }
    LIVE.add(show); show();
    return { show, prices(v) { const k = v ? v.fetchedAt || 'x' : null; if (k !== (px ? px.fetchedAt || 'x' : null)) { px = v; show(); } }, map };
  },
  update(el, made) { if (made) { made.prices(readPrices()); made.map.draw(); } },
  unmount(el, made) { if (made) { LIVE.delete(made.show); made.map.stop(); } },
});

// ---------- Temple: three boards for Atziri's Temple (added 24 Dec 2026; the snake 27 Dec 2026)
// The rules are from guides current for 1.0. No guide gives square-by-square positions as text, so the squares are this page's own arrangement of those rules.
const ROOMS = {
  p: ['Path', '', 'Straight path tile. Links to every room beside it.'],
  S: ['Bronzeworks', 'Smithy', 'The room that pays: from tier 3 it can drop Infusers, and tier 4 drops better ones. Needs a Workshop beside it and power from a Dynamo.'],
  W: ['Workshop', 'Golem Works', 'Raises the Bronzeworks on both sides of it. Needs power itself.'],
  G: ['Dynamo', 'Generator', 'Powers rooms near it, 3 squares at tier 1 and further with each tier. Only links to path tiles, so it sits against the path.'],
  D: ['Depot', 'Armoury', 'Closes the chain. The Bronzeworks beside it raises it.'],
  g: ['Guardhouse', 'Garrison', 'Bait. It also adds monster packs while it lasts.'],
  c: ['Commander\u2019s Chamber', 'Commander', 'Bait at the very end, so it is lost first. It can drop the Medallion that adds a room.'],
  j: ['Leftover room', '', 'Any card you have no use for. Rooms in the corners stop the Architect offering you a far corner for the Royal Access Chamber.'],
  A: ['Architect', '', 'Xipocado. He appears somewhere different each time, so bend one short branch to wherever he is.'],
  H: ['Chamber of Souls', 'Alchemy Lab', 'Item rarity from monsters. The Thaumaturge\u2019s Laboratory beside it raises it.'],
  T: ['Thaumaturge\u2019s Laboratory', 'Thaumaturge', 'Raises the Chambers of Souls on both sides of it.'],
  Y: ['Spymaster\u2019s Study', 'Spymaster', 'Makes special rooms stronger. Keep one only: a second one can be lost to raise the first.'],
  R: ['Royal Access Chamber', '', 'You get it from the Architect\u2019s console. Complete it to open Atziri\u2019s door. It is used up each time.'],
};
// the word on a square, and the two letters a phone has room for (named in full in the key under the board)
const TILE = { S: ['Bronze', 'Br'], W: ['Work', 'Wo'], G: ['Dynamo', 'Dy'], D: ['Depot', 'De'], g: ['Guard', 'Gu'], c: ['Cmdr', 'Co'], j: ['Any', 'Any'], A: ['Arch.', 'Ar'], R: ['Royal', 'Ro'], H: ['Souls', 'So'], T: ['Thaum', 'Th'], Y: ['Spy', 'Sp'] };
const LOOT_TEMPLE = ['Vaal Catalysing Infuser', 'Vaal Blacksmith\u2019s Infuser', 'Vaal Armourer\u2019s Infuser', 'Ancient Infuser', 'Architect\u2019s Orb', 'Vaal Cultivation Orb', 'Core Destabiliser', 'Crystallised Corruption', 'Kamasa\u2019s Orb of Sacrifice'];
const LOOT_EXPED = ['Uhtred\u2019s Saga', 'Olroth\u2019s Saga', 'Medved\u2019s Saga', 'Celestial Alloy', 'Transcendent Alloy', 'Sovereign Alloy', 'Void Flux', 'Expedition Logbook', 'Liquid Verisium'];
const BOARDS = [
  { id: 'farm', name: 'Infuser farm', tag: 'Steady, slow to build', art: 'Ancient Infuser',
    line: 'Four chains with two Bronzeworks each, hanging off one straight path. Bait rooms at the end of every chain are lost first, so the Bronzeworks stay.',
    rows: ['jj..p..jj', 'j...p...j', 'SWSpppSWS', 'DgcGpGcgD', '....p....', 'SWSpppSWS', 'DgcGpGcgD', '....p....', '....p....'],
    steps: [['Path', 'Straight up the middle, from the Foyer towards Atziri. Avoid corner tiles: rooms do not always link to them.'], ['Dynamos', 'Against the path, next to where each chain will start.'], ['Chains', 'One path tile out, then Bronzeworks, Workshop, Bronzeworks, Depot. Finish one chain before you start the next.'], ['Bait', 'Guardhouse, then Commander\u2019s Chamber, after each Depot.'], ['Wait', 'Don\u2019t run the Bronzeworks for loot until they are tier 3. Tier 2 drops no Infusers.'], ['Lock', 'Use Juatalotli\u2019s Medallion on the last room you can\u2019t afford to lose.']],
    trade: 'It takes many temples to build, and it earns little until the Bronzeworks reach tier 3. Killing the Architect or Atziri tears out far more rooms, so leave them alone on this board unless you need Medallions.' },
  { id: 'rush', name: 'Atziri rush', tag: 'Quick, needs a strong build', art: 'Vaal Orb',
    line: 'The shortest temple that reaches Atziri. Almost nothing here needs protecting, so it rebuilds in a run or two.',
    rows: ['jj.Rp..jj', 'j...p...j', '....p....', '....p....', '....ppA..', '....p....', '....p....', 'j...p...j', 'jj..p..jj'],
    steps: [['Path', 'Straight up the middle, with as few side rooms as you can: every extra room has to be cleared before the boss doors open.'], ['Architect run', 'Branch to the Architect and kill him, at area level 75 or higher. Take the Royal Access Chamber from his console.'], ['Royal Access', 'Put it at the top, beside Atziri\u2019s door.'], ['Atziri run', 'Next temple: do the Royal Access Chamber first, then Atziri.'], ['Her Medallion', 'Pick it up before you leave. Without it her vault stays shut.'], ['Corners', 'Put leftover cards in the corners, never along the path.']],
    trade: 'You need to beat Atziri reliably. Never kill the Architect and Atziri in the same temple, because each one destroys a large part of it.' },
  { id: 'snake', name: 'Snake', tag: 'Biggest loot, longest build', art: 'Architect\u2019s Orb',
    line: 'One chain wound around the edge of the temple and ending beside the Architect, who holds it in place. Every room adds to the monsters and the loot, so the whole run pays, not one room.',
    rows: ['THDcgcgDH', 'H.j..j..T', 'D.......H', 'gj.....jD', 'c....AH.c', 'gj....T.g', 'c.j...H.Y', 'DSWSp.Dcg', '....pG...'],
    steps: [['Atlas first', 'Run Atziri rush until you have the Temple passives, with less destabilisation taken early. Then stop killing her.'], ['Dynamo', 'Beside the path at the Foyer, so the Workshop in the chain has power.'], ['One chain', 'Out from the Foyer and around the edge, one room wide. Never let it touch itself: a loop gives destabilisation a second way in.'], ['Three kinds in a row', 'Depot, Commander\u2019s Chamber, Guardhouse and back, or Depot, Chamber of Souls, Thaumaturge\u2019s Laboratory and back. Two kinds going back and forth don\u2019t raise each other.'], ['Architect', 'End the chain on a room beside him, and leave him alive. Keep the squares around him empty: he moves.'], ['Bait', 'Leftover rooms that touch the chain on one side only. Have six or more before you close a temple, so they are lost and the chain is not.'], ['Devices', 'Skip the device in a tier 3 room you want to keep. Using it destabilises that room.']],
    trade: 'The old snake, kept alive with one Lock Medallion on the last room, was removed in 0.5: a room that can\u2019t be taken out without cutting the temple in two now turns into a path, and Lock Medallions only drop from the Architect and Atziri. This is the version that still works, held by the Architect and by bait. Guides for 0.5 say 80 temples or more to finish it, and 5 to 10 Divine Orbs a run once built. It still works in 1.0, with upkeep: a planner site lists two built in the game, of 55 and 59 rooms, that took 20 to 30 hours. Nobody has timed what one earns, so there is no hourly figure here. Stay near 60 rooms unless you have bait to spare.' },
];
const LINKS = [['Bronzeworks', 'Workshop, Dynamo', 'Chest rarity, Infusers'], ['Workshop', 'Dynamo', 'Makes room effects stronger'], ['Depot', 'Bronzeworks, Chamber of Souls', 'Tougher human monsters, more loot'], ['Guardhouse', 'Commander\u2019s Chamber, Depot', 'More monster packs'], ['Commander\u2019s Chamber', 'Guardhouse', 'Tougher rare monsters, more loot'], ['Chamber of Souls', 'Thaumaturge\u2019s Laboratory', 'Item rarity from monsters'], ['Crimson Hall', 'Thaumaturge\u2019s Laboratory, Altar of Sacrifice', 'Extra modifiers on rares, corruption altar'], ['Dynamo', 'Thaumaturge\u2019s Laboratory, Altar of Sacrifice', 'Power reaches further'], ['Prosthetic Research', 'Surgeon\u2019s Ward, Dynamo', 'Experience']];
const TEMPLE = `
<div class="st-goals" role="group" aria-label="What to build"></div>
<div class="st-earn st-ebar" data-s="earn"></div>
<div class="st-row tp-row">
  <div class="tp-wrap"><p class="tp-end">Atziri\u2019s Chamber</p><div class="tp-grid" data-s="grid" role="group" aria-label="Temple board, 9 by 9"></div><p class="tp-end">Foyer, where you come in</p><ul class="tp-key" data-s="key" aria-label="Rooms on this board"></ul><p class="tp-say" data-s="say" aria-live="polite"></p><p class="pg-note">Drawn from the rules in current guides, not tested in game. Your cards won\u2019t always allow it, so copy the pattern rather than every square.</p></div>
  <section class="nj-panel"><div class="nj-pb"><h2 class="st-h" data-s="name"></h2><p class="st-p" data-s="line"></p><ol class="tp-steps" data-s="steps"></ol><h3 class="st-h3">Trade-offs</h3><p class="st-p" data-s="trade"></p></div></section>
</div>
<section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-shield" aria-hidden="true"></i>Keeping your rooms</h2><div class="nj-pb"><ul class="st-ul"><li>Closing the temple removes about 1 room in 8. Killing the Architect or Atziri removes about 1 in 3.</li><li>Rooms at the end of a chain go first. Always have a cheap room after a good one.</li><li>Rooms from the Architect\u2019s console always go when you leave, if you could reach them.</li><li>Terraforming Research Rooms don\u2019t give an extra Restricted Room for now: 1.0.1 added it, and a hotfix switched it off on 25 Dec 2026.</li></ul></div></section>
<section class="nj-panel" data-s="lootbox"><h2 class="pg-h2"><i class="sy sy-coin" aria-hidden="true"></i>What pays</h2><div class="nj-pb"><p class="pg-note">Exalted each, from this dashboard\u2019s poe.ninja prices.</p><div class="st-bars" data-s="loot"></div></div></section>
${KIT.moreHead('More about the temple')}
${KIT.fold('What raises what', 'which rooms to put side by side', `<p class="pg-note">Put these side by side, not corner to corner. Hold Alt over a room in game to check before you place it. Rooms go to tier 3, or 4 with the Atlas passive Transcendent Progress.</p><div class="st-scroll tp-tab"><table class="st-tab-ways"><thead><tr><th>Room</th><th>Raised by</th><th>What it gives</th></tr></thead><tbody></tbody></table></div>`)}
${KIT.fold('Where this comes from', 'Guides Factory, Raiddex, ExileDB and more', `<p class="pg-note">The rules come from current guides, and most carry over from 0.5, because the 1.0 patch notes list no temple rework: <a href="https://guides-factory.com/guides/poe2-temple-guide" target="_blank" rel="noopener">Guides Factory</a>, <a href="https://raiddex.com/en/path-of-exile-2/guides/atziris-temple" target="_blank" rel="noopener">Raiddex</a>, <a href="https://exiledb.com/tools/temple" target="_blank" rel="noopener">ExileDB</a> and <a href="https://poe2hub.net/mechanics/temple-of-atziri/" target="_blank" rel="noopener">PoE2 Hub</a>. The warning about corner tiles is from <a href="https://www.aoeah.com/news/4987--poe-2-10-vaal-temple-cheat-sheet-best-layout--farm-guide" target="_blank" rel="noopener">AOEAH</a>. Before 1.0, one guide put both styles at roughly 50 divines an hour for an experienced player. The snake board follows the version that outlived the 0.5 change, from <a href="https://www.aoeah.com/news/4609--poe-2-05-vaal-temple-cheat-sheet-best-layouts--farm-guide" target="_blank" rel="noopener">AOEAH\u2019s 0.5 guide</a>, <a href="https://github.com/HonorCodes/a-temple-solver" target="_blank" rel="noopener">Temple Solver</a> and <a href="https://boosting-ground.com/path-of-exile-2/guides/endgame-guides/vaal-temple-strategies" target="_blank" rel="noopener">Boosting Ground</a> (written for 0.4, used for the room order only). That snakes still stand in 1.0 is from <a href="https://exilesbase.com/poe2/temple" target="_blank" rel="noopener">Exiles Base</a>. What 0.5 changed is in <a href="https://mobalytics.gg/poe-2/guides/fate-of-the-vaal-core-mechanic" target="_blank" rel="noopener">its patch notes</a>.</p>`)}`;
const bars = (box, names, px) => {
  const P = (px && px.prices) || {}, by = new Map(Object.keys(P).map((k) => [cur(k), P[k]])), L = names.map((n) => [n, by.get(cur(n))]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
  box.replaceChildren(...L.map(([n, v], i) => { const d = mk('div', 'st-fam' + (i ? '' : ' keep')), bar = mk('i'), nm = mk('span', 'st-ln'), p = KIT.art(n, 'px-s'), pv = mk('b', '', fmt(v)), ex = KIT.art('Exalted Orb', 'px-xs'); bar.style.width = Math.max(1, 100 * v / L[0][1]) + '%'; if (p) nm.append(p); nm.append(n); if (ex) pv.append(' ', ex); d.append(nm, pv, bar); return d; }));
  return L.length;
};
dash.draw('strat_temple', {
  mount(el) {
    const host = mk('div', 'st'); KIT.fill(host, TEMPLE); el.replaceChildren(host);
    const S = (n) => host.querySelector('[data-s="' + n + '"]'); let px = null, id = 'farm'; try { id = localStorage.getItem('strats-temple') || id; } catch (e) { /* no storage */ }
    host.querySelector('.tp-tab tbody').replaceChildren(...LINKS.map((r) => { const tr = mk('tr'); r.forEach((x) => tr.append(mk('td', '', x))); return tr; }));
    const say = (k) => { const r = ROOMS[k]; S('say').replaceChildren(mk('b', '', r[0] + (r[1] ? ' (' + r[1] + ')' : '')), ' ' + r[2]); host.querySelectorAll('.tp-grid .tp-c').forEach((c) => c.classList.toggle('on', c.dataset.k === k)); };
    function show() {
      const b = BOARDS.find((x) => x.id === id) || BOARDS[0];
      host.querySelectorAll('.st-goals button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.g === b.id)));
      S('name').textContent = b.name; S('line').textContent = b.line; S('trade').textContent = b.trade;
      S('grid').replaceChildren(...b.rows.join('').split('').map((k) => {
        if (k === '.') return mk('span', 'tp-c tp-0');
        const c = mk('button', 'tp-c tp-' + k); c.type = 'button'; c.dataset.k = k; c.setAttribute('aria-label', ROOMS[k][0]);
        if (k !== 'p') c.append(mk('span', 'tp-w', TILE[k][0]), mk('span', 'tp-k', TILE[k][1]));
        c.addEventListener('click', () => say(k)); c.addEventListener('mouseenter', () => say(k)); return c;
      }));
      S('key').replaceChildren(...Object.keys(TILE).filter((k) => b.rows.join('').includes(k)).map((k) => { const li = mk('li'), i = mk('span', 'tp-c tp-' + k, TILE[k][1]); i.dataset.k = k; i.setAttribute('aria-hidden', 'true'); li.append(i, ROOMS[k][0]); return li; }));
      S('steps').replaceChildren(...b.steps.map(([h, t]) => { const li = mk('li'); li.append(mk('b', '', h), ' ' + t); return li; }));
      say({ farm: 'S', rush: 'R' }[b.id] || 'A');
      KIT.earnInto(S('earn'), b.id, px); S('lootbox').hidden = !bars(S('loot'), LOOT_TEMPLE, px);
    }
    BOARDS.forEach((g) => { const b = KIT.goalBtn(g, g.art); b.addEventListener('click', () => { id = g.id; try { localStorage.setItem('strats-temple', id); } catch (e) { /* no storage */ } show(); }); host.querySelector('.st-goals').append(b); });
    show();
    return { prices(v) { const k = v ? v.fetchedAt || 'x' : null; if (k !== (px ? px.fetchedAt || 'x' : null)) { px = v; show(); } } };
  },
  update(el, made) { if (made) made.prices(readPrices()); },
});

// ---------- Expedition: which runes to pass down the chain
const RUNES = [
  ['Opulent', 'First', 'Rare, and the strongest one to pass on.'],
  ['Power', 'Early', 'Upgrades every other rune on a Remnant.'],
  ['Death', 'Then', 'Dead monsters can merge into stronger ones.'],
  ['Bond', 'Then', 'Rares can pass a modifier on when they die.'],
  ['Oath', 'Then', 'Summons more monsters.'],
  ['Soul', 'Then', 'Adds Union of Souls to the monsters.'],
  ['Time', 'Last', 'Dead monsters can come back at a higher rarity.'],
];
const AVOID = [
  ['You are melee', 'Volcanic, Toxic, Celestial'], ['You deal physical hits', 'Stone'], ['You deal one element', 'Adaptive, Prismatic'], ['You rely on leech', 'Bloodletting'],
  ['You freeze or slow', 'Momentum'], ['You curse or use ailments', 'Vision, Tempest'], ['You fight at range', 'Protective'], ['Your resistances aren\u2019t capped', 'Cyclonic, Toxic'], ['You get stunned easily', 'Arcane, Electrocuting'], ['Your defences are weak', 'Rage'],
];
const SLOTS = [['9 to 10', 'Always', 'Rare. The best recipes, up to 10 Divine Orbs.'], ['7 to 8', 'Always', 'The best everyday rewards. Save these for the end of the chain.'], ['5 to 6', 'If it sells', 'Alloys, Fluxes and Sagas.'], ['3 to 4', 'Skip', 'Unless it passes on Opulent or Power.']];
const EXPED = `
<div class="st-earn st-ebar" data-s="earn"></div>
<section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-up" aria-hidden="true"></i>Runes to pass on, best first</h2><div class="nj-pb"><p class="st-p">Each Remnant you blow up passes one rune, the one with the gold border, to everything after it in the chain. Pick the reward whose gold rune is highest on this list.</p><ol class="rn-list" data-s="runes"></ol>
  <p class="pg-note">If Opulent is there without the gold border it won\u2019t be passed on, so blow that Remnant up late instead. Two of the same rune don\u2019t stack: spread your picks.</p></div></section>
<div class="st-two rn-two">
  <section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-flag" aria-hidden="true"></i>Order for the explosives</h2><div class="nj-pb"><ol class="tp-steps"><li><b>Look first</b> Walk the whole site before you place anything.</li><li><b>Start</b> with small Remnants that pass on Opulent or Power.</li><li><b>Middle</b> Death, Bond, Oath and Soul, picking up Runic Monsters and chests on the way.</li><li><b>End</b> on the Remnant with the most runes, so it gets everything you passed on.</li><li><b>Choose the reward</b> on every Remnant before you detonate, or the game picks for you.</li></ol></div></section>
  <section class="nj-panel rn-keep"><h2 class="pg-h2"><i class="sy sy-rows" aria-hidden="true"></i>How many runes to look for</h2><div class="nj-pb"><div data-s="slots"></div></div></section>
</div>
<section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-warn" aria-hidden="true"></i>Don\u2019t pass these on if\u2026</h2><div class="nj-pb"><p class="pg-note">They stay on for the rest of the chain, and the last Remnant has all of them. Also skip any that makes monsters immune to your damage type.</p><div class="rn-avoid" data-s="avoid"></div></div></section>
<section class="nj-panel" data-s="lootbox"><h2 class="pg-h2"><i class="sy sy-coin" aria-hidden="true"></i>What pays</h2><div class="nj-pb"><p class="pg-note">Exalted each, from this dashboard\u2019s poe.ninja prices.</p><div class="st-bars" data-s="loot"></div></div></section>
${KIT.moreHead('More about Expedition')}
${KIT.fold('Tablets, Atlas and Liquid Verisium', 'two Expedition Tablets add a Remnant', `<ul class="st-ul"><li>Two Expedition Tablets add a Verisium Remnant to the map, and four add a second.</li><li>On the Atlas, set Calculated Investment to the Power Rune chance, and leave Double or Nothing off \u201cNone\u201d: that option stops runes passing on at all.</li><li>Liquid Verisium rerolls a Remnant\u2019s runes and its reward, once. Use it on one with many runes and a poor reward, never on one that already has what you want.</li><li>Wisdom gives experience, so take it while levelling. Rebirth, Life and Ward are neutral.</li></ul>`)}
${KIT.fold('Where this comes from', 'conquestcapped, Odealo', `<p class="pg-note">Rune order, effects and slot counts are from <a href="https://conquestcapped.com/guides/path-of-exile-2/expedition-remnants-runes/" target="_blank" rel="noopener">conquestcapped</a>\u2019s 1.0 guide. <a href="https://odealo.com/articles/path-of-exile-2-expedition-guide" target="_blank" rel="noopener">Odealo</a> agrees on Opulent and Power first and the biggest Remnants last. Nobody has published drop rates by rune, so this is farmers\u2019 ranking, not a measured one.</p>`)}`;
dash.draw('strat_exped', {
  mount(el) {
    const host = mk('div', 'st'); KIT.fill(host, EXPED); el.replaceChildren(host);
    const S = (n) => host.querySelector('[data-s="' + n + '"]'); let px = null;
    S('runes').replaceChildren(...RUNES.map(([n, w, t], i) => { const li = mk('li', i < 2 ? 'top' : ''); li.append(mk('em', '', i + 1), mk('b', '', n), mk('span', 'st-tag', w), mk('small', '', t)); return li; }));
    S('slots').replaceChildren(...SLOTS.map(([n, w, t], i) => { const d = mk('div', 'rn-slot' + (i < 2 ? ' top' : '')); d.append(mk('b', '', n), mk('span', '', w), mk('small', '', t)); return d; }));
    S('avoid').replaceChildren(...AVOID.map(([w, r]) => { const d = mk('div'); d.append(mk('small', '', w), mk('b', '', r)); return d; }));
    const earn = () => earnBox(S('earn'), [['In maps', ownOf('exped', px) && { ...ownOf('exped', px), note: '' }], ['Juiced Grand Expedition', ownOf('grand', px)]].filter((x) => x[1]), px, true);
    const show = () => { earn(); BOXES.set(S('earn'), earn); S('lootbox').hidden = !bars(S('loot'), LOOT_EXPED, px); };
    show();
    return { prices(v) { const k = v ? v.fetchedAt || 'x' : null; if (k !== (px ? px.fetchedAt || 'x' : null)) { px = v; show(); } } };
  },
  update(el, made) { if (made) made.prices(readPrices()); },
});

// ---------- Ritual: omens ranked by today's price for the Tribute they cost (added 24 Dec 2026)
// [omen, middle of the Tribute band conquestcapped's 1.0 guide puts it in, what it does]
const OMENS = [
  ['Omen of Chance', 14000, 'Your next Orb of Chance can\u2019t destroy the item'], ['Omen of Sinistral Erasure', 14000, 'Your next Chaos Orb removes a prefix'], ['Omen of Dextral Erasure', 14000, 'Your next Chaos Orb removes a suffix'],
  ['Omen of Sinistral Annulment', 14000, 'Your next Orb of Annulment removes a prefix'], ['Omen of Dextral Annulment', 14000, 'Your next Orb of Annulment removes a suffix'], ['Omen of Whittling', 5000, 'Your next Chaos Orb removes the lowest-level modifier'],
  ['Omen of Sanctification', 14000, 'Your next Divine Orb Sanctifies a rare'], ['Omen of the Blessed', 5000, 'Your next Divine Orb rerolls only the implicit'], ['Omen of Sinistral Crystallisation', 5000, 'Your next Perfect Essence or Alloy removes a prefix'], ['Omen of Dextral Crystallisation', 5000, 'Your next Perfect Essence or Alloy removes a suffix'],
  ['Omen of Catalysing Exaltation', 2500, 'Your next Exalted Orb uses up the item\u2019s catalysts'], ['Omen of Amelioration', 1300, 'You lose less experience when you die'], ['Omen of Sinistral Exaltation', 1300, 'Your next Exalted Orb adds a prefix'], ['Omen of Dextral Exaltation', 1300, 'Your next Exalted Orb adds a suffix'],
  ['Omen of the Ancients', 300, 'Your next Orb of Chance picks a unique of the same class'], ['Omen of Bartering', 300, 'Better gold from your next vendor sale'], ['Omen of Greater Exaltation', 300, 'Your next Exalted Orb adds two modifiers'], ['Omen of Resurgence', 300, 'Refills you when you get low'], ['Omen of Refreshment', 300, 'Refills your flasks and charms'], ['Omen of Gambling', 300, 'A chance of a free gamble'],
];
const priceOf = (px) => { const P = (px && px.prices) || {}, by = new Map(Object.keys(P).map((k) => [cur(k), P[k]])); return (n) => by.get(cur(n)) || 0; };
const divOfPx = (px) => (px && px.divine_ex) || ((px && px.prices) || {})['Divine Orb'] || 300;
const exTag = (v) => { const b = mk('b', 'rt-ex', fmt(v)), i = KIT.art('Exalted Orb', 'px-xs'); if (i) b.append(' ', i); else b.append(' ex'); return b; };
const RITUAL = `
<div class="st-earn st-ebar" data-s="earn"></div>
<div class="st-two rt-top">
  <section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-rows" aria-hidden="true"></i>At every map</h2><div class="nj-pb"><ol class="tp-steps"><li><b>Finish every altar first.</b> The full page of Favours only opens after the last one.</li><li><b>Defer</b> anything in the first group below that you can\u2019t afford. It comes back cheaper later.</li><li><b>Reroll</b>, and do the same again.</li><li><b>Keep 1,000 to 1,500 Tribute</b> after your last reroll, so you can still defer a surprise.</li><li><b>Spend the rest</b> on the second group, then offer what is left to the King. Tribute you don\u2019t use is lost when you leave.</li></ol></div></section>
  <section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-up" aria-hidden="true"></i>More Tribute per map</h2><div class="nj-pb"><ul class="st-ul"><li>Kill map bosses, Rogue Exiles and essence monsters <b>inside</b> the circle: anything that dies there is raised again and pays again.</li><li>Open Strongboxes and essences in the circle before you start the altar.</li><li>Pack size is the best stat for it. The last altar pays the most, because it raises everything from the earlier ones too.</li></ul></div></section>
</div>
<div data-s="groups"></div>
<section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-flag" aria-hidden="true"></i>Not omens, still worth it</h2><div class="nj-pb"><ul class="st-ul"><li><b>Mageblood and Headhunter</b>: always defer. They come from Tainted Rituals, along with other belts, flasks and charms.</li><li><b>An Audience with the King</b> fills up as you offer Tribute. Sell it, or use it if you can beat him.</li><li><b>Chaotic omens</b> (Rarity, Quantity, Monsters, Effectiveness) are gone: 1.0 took them out of Ritual. Ignore guides that count on them.</li></ul></div></section>
${KIT.fold('Where this comes from', 'poe.ninja, conquestcapped', `<p class="pg-note">Prices are this dashboard\u2019s daily poe.ninja prices. Tribute costs are the middle of the ranges in <a href="https://conquestcapped.com/guides/path-of-exile-2/ritual-rewards/" target="_blank" rel="noopener">conquestcapped</a>\u2019s 1.0 guide (for example 10,000 to 18,000 for Erasure), so \u201cper 1,000 Tribute\u201d is a guide, not exact. Tablets and deferring make everything cheaper. The steps are from its <a href="https://conquestcapped.com/guides/path-of-exile-2/ritual-tribute-favours/" target="_blank" rel="noopener">Tribute guide</a>.</p>`)}`;
const live = (name, html, build) => dash.draw(name, {
  mount(el) {
    const host = mk('div', 'st'); KIT.fill(host, html); el.replaceChildren(host);
    const S = (n) => host.querySelector('[data-s="' + n + '"]'); let px = null; const show = build(S, host, () => px); show();
    return { prices(v) { const k = v ? v.fetchedAt || 'x' : null; if (k !== (px ? px.fetchedAt || 'x' : null)) { px = v; show(); } } };
  },
  update(el, made) { if (made) made.prices(readPrices()); },
});
live('strat_ritual', RITUAL, (S, host, px) => {
  return () => {
    KIT.earnInto(S('earn'), 'ritual', px());
    const P = priceOf(px()), div = divOfPx(px());
    const L = OMENS.map(([n, t, x]) => ({ n, t, x, v: P(n), per: P(n) / t * 1000 })), known = L.some((o) => o.v > 0);
    if (!known) { S('groups').replaceChildren(mk('p', 'pg-note', 'Loading today\u2019s prices\u2026')); return; }
    const grp = (o) => (o.v >= div ? 0 : o.per >= 20 ? 1 : 2);
    S('groups').replaceChildren(...[['Always defer, then buy', 'Worth a Divine Orb or more today.', 'ok'], ['Buy with spare Tribute', 'Cheap for what they sell for.', 'coin'], ['Only if you\u2019ll use it', 'Poor value to sell for the Tribute they cost.', 'info']].map(([h, sub, sym], g) => {
      const rows = L.filter((o) => o.v > 0 && grp(o) === g).sort((a, b) => (g ? b.per - a.per : b.v - a.v)); if (!rows.length) return '';
      const s = mk('section', 'nj-panel'), t = mk('h2', 'pg-h2'), i = mk('i', 'sy sy-' + sym), b = mk('div', 'nj-pb'), ol = mk('div', 'rt-list'); i.setAttribute('aria-hidden', 'true'); t.append(i, h); b.append(mk('p', 'pg-note', sub));
      rows.forEach((o) => { const r = mk('div', 'rt-row' + (g ? '' : ' top')), p = KIT.art(o.n, 'px-m'), m = mk('div'); m.append(mk('b', '', o.n.replace('Omen of ', '').replace(/^the /, 'The ')), mk('small', '', o.x)); r.append(p || mk('span'), m, exTag(o.v), mk('small', 'rt-per', fmt(o.per) + ' per 1,000 Tribute')); ol.append(r); });
      b.append(ol); s.append(t, b); return s;
    }));
  };
});

// ---------- Essences: take it as it is, or use a Vaal Orb on the monster first
const ETYPES = ['Abrasion', 'Alacrity', 'Battle', 'Command', 'Electricity', 'Enhancement', 'Flames', 'Grounding', 'Haste', 'Ice', 'Insulation', 'Opulence', 'Ruin', 'Seeking', 'Sorcery', 'Thawing', 'the Body', 'the Infinite', 'the Mind'];
const TIERS = [['Lesser ', 'Lesser'], ['', 'Normal'], ['Greater ', 'Greater'], ['Perfect ', 'Perfect']];
const ESSENCE = `
<div class="st-earn st-ebar" data-s="earn"></div>
<section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-scales" aria-hidden="true"></i>Corrupt it, or take it?</h2><div class="nj-pb"><p class="st-p">Tap what the trapped monster is holding, before you free it.</p>
  <div class="st-seg" data-s="tier" role="group" aria-label="Tier"></div><div class="es-types" data-s="types"></div>
  <label class="chk es-chk"><input type="checkbox" data-s="node"> I have Intensifying Energies on my Atlas (37% chance to corrupt twice)</label>
  <div class="es-out" data-s="out" aria-live="polite"></div></div></section>
<div class="st-two">
  <section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-rows" aria-hidden="true"></i>The short rule</h2><div class="nj-pb"><ol class="tp-steps"><li><b>Something you\u2019d sell on it?</b> Free it and take it.</li><li><b>Only cheap Perfect ones?</b> Use a Vaal Orb first, if you have Intensifying Energies.</li><li><b>Have Multi-Dimensional Lattice?</b> Use an Exalted Orb on every one worth fighting. It adds an essence.</li><li><b>Three you can\u2019t sell?</b> Trade them for one random essence at the Forgemaster\u2019s bench.</li></ol></div></section>
  <section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-coin" aria-hidden="true"></i>Worth picking up today</h2><div class="nj-pb"><p class="pg-note">Exalted each, from this dashboard\u2019s poe.ninja prices.</p><div class="st-bars" data-s="loot"></div></div></section>
</div>
${KIT.moreHead('More about essences')}
${KIT.fold('What a Vaal Orb does', 'about a third change type, a third break free as they are', `<div data-s="odds"></div><p class="pg-note">Tiers go Lesser, Normal, Greater, Perfect, then Corrupted. The Vaal Orb goes on the monster, not on an essence in your bag.</p>`)}
${KIT.fold('Where this comes from', 'timesaver.gg, Farm of Exile', `<p class="pg-note">The odds are players\u2019 own counts, published by <a href="https://timesaver.gg/blog/poe2-essence-guide" target="_blank" rel="noopener">timesaver.gg</a>, not GGG\u2019s. The averages here assume every essence type is equally likely, which nobody has confirmed, so treat close calls as a coin flip. Some guides say a Greater essence turns straight into a Corrupted one; <a href="https://farmofexile.com/poe2/article/essence-farming-while-progressing-the-atlas" target="_blank" rel="noopener">Farm of Exile</a>, whose run is on 1.0, has it going to Perfect first, which is what this uses.</p>`)}`;
const ODDS = [['The monster breaks free, essences unchanged', 35], ['All of them turn into one other type, same tier', 35], ['One more essence is added', 25], ['Nothing happens', 4], ['One goes up a tier', 1]];
live('strat_essence', ESSENCE, (S, host, px) => {
  let tier = 3; const held = []; // [tier index, type]
  S('odds').replaceChildren(...ODDS.map(([t, n]) => { const d = mk('div', 'rn-slot es-odd'); d.append(mk('b', '', 'about ' + n + '%'), mk('small', '', t)); return d; }));
  TIERS.forEach(([, n], i) => { const b = mk('button', '', n); b.type = 'button'; b.addEventListener('click', () => { tier = i; show(); }); S('tier').append(b); });
  S('node').addEventListener('change', () => show());
  function show() {
    KIT.earnInto(S('earn'), 'essence', px());
    const P = priceOf(px()), name = (t, e) => TIERS[t][0] + 'Essence of ' + e, avg = (t) => { const v = ETYPES.map((e) => P(name(t, e))).filter((x) => x > 0); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };
    const corr = ['Hysteria', 'Horror', 'Insanity', 'Delirium'].map((e) => P('Essence of ' + e)).filter((x) => x > 0), cAvg = corr.length ? corr.reduce((a, b) => a + b, 0) / corr.length : 0, vaal = P('Vaal Orb');
    S('tier').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(i === tier)));
    S('types').replaceChildren(...ETYPES.map((e) => { const b = mk('button', 'es-t'), p = KIT.art(name(tier, e), 'px-s'), v = P(name(tier, e)); b.type = 'button'; if (p) b.append(p); b.append(mk('span', '', e.replace(/^the /, '')), mk('small', '', v ? fmt(v) : '\u2014')); b.setAttribute('aria-label', 'Add ' + name(tier, e)); b.addEventListener('click', () => { if (held.length < 8) held.push([tier, e]); show(); }); return b; }));
    const out = S('out'); out.replaceChildren();
    if (!vaal) { out.append(mk('p', 'pg-note', 'Loading today\u2019s prices\u2026')); return; }
    if (!held.length) { out.append(mk('p', 'pg-note', 'Nothing picked yet. A Vaal Orb costs about ' + fmt(vaal) + ' exalted today.')); }
    else {
      const chips = mk('div', 'es-held'); held.forEach(([t, e], i) => { const b = mk('button', '', name(t, e) + ' \u00d7'); b.type = 'button'; b.setAttribute('aria-label', 'Remove ' + name(t, e)); b.addEventListener('click', () => { held.splice(i, 1); show(); }); chips.append(b); });
      const val = held.map(([t, e]) => P(name(t, e))), sum = val.reduce((a, b) => a + b, 0), n = held.length, t0 = held[0][0];
      const up = held.reduce((a, [t, e], i) => a + ((t === 3 ? cAvg : P(name(t + 1, e))) - val[i]), 0) / n;
      const gain = (0.35 * (held.reduce((a, [t]) => a + avg(t), 0) - sum) + 0.25 * avg(t0) + 0.01 * up) * (S('node').checked ? 1.37 : 1) - vaal;
      const close = Math.abs(gain) < Math.max(1, sum * 0.08), good = gain > 0, v = mk('div', 'es-v' + (close ? '' : good ? ' go' : ' keep'));
      v.append(mk('b', '', close ? 'Close: either is fine' : good ? 'Use a Vaal Orb first' : 'Take it as it is'), mk('span', '', 'Worth ' + fmt(sum) + ' exalted now. A Vaal Orb (' + fmt(vaal) + ') changes that by about ' + (gain < 0 ? '\u2212' : '+') + fmt(Math.abs(gain)) + ' on average.'));
      out.append(chips, v);
    }
    const all = []; TIERS.forEach((_, t) => ETYPES.forEach((e) => { const p = P(name(t, e)); if (p >= 5) all.push([name(t, e), p]); })); ['Hysteria', 'Horror', 'Insanity', 'Delirium', 'the Breach', 'the Abyss', 'the Sanguar'].map((e) => 'Essence of ' + e).concat('Bloodbound Essence').forEach((n) => { const p = P(n); if (p >= 5) all.push([n, p]); });
    bars(S('loot'), all.sort((a, b) => b[1] - a[1]).slice(0, 12).map((x) => x[0]), px());
  }
  return show;
});

// ---------- Trial of Chaos (added 29 Dec 2026): needs no maps, tablets or Atlas passives
const LOOT_TRIAL = ['Opiloti\u2019s Soul Core of Assault', 'Jiquani\u2019s Soul Core of Severing', 'Tzamoto\u2019s Soul Core of Ferocity', 'Jiquani\u2019s Soul Core of Malediction', 'Soul Core of Azcapa', 'Deadly Fate', 'Victorious Fate', 'Cowardly Fate'];
const TRIAL_MODS = [
  ['Usually fine', [['Lethal Rare Monsters', 'more rares, more loot'], ['Shielding Monsters', 'only slower to kill'], ['Burning and Shocking Turrets', 'with capped resistances'], ['Prismatic Monsters', 'with capped resistances'], ['Unstoppable Monsters', 'unless you rely on slows or stuns']]],
  ['Depends on your build', [['Drought', 'bad if you need flasks'], ['Lessened Reach', 'bad for area and projectiles'], ['Damaged Defences', 'worst for energy shield'], ['Chaotic Monsters', 'bad with low chaos resistance'], ['Entangling Monsters', 'bad for melee']]],
  ['Refuse if you can', [['Reduced Recovery', 'up to 80% less'], ['Enraged Bosses', 'bosses are the hard rounds'], ['Petrification Statues', 'frozen in a crowd is death'], ['Volatile Fiends', 'fast clearing makes it worse'], ['Stalking Shade II and III', '7 Ruin ends the run']]],
];
const TRIAL = `
<div class="st-earn st-ebar" data-s="earn"></div>
<div class="st-two">
  <section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-rows" aria-hidden="true"></i>A run</h2><div class="nj-pb"><ol class="tp-steps"><li><b>Buy an Inscribed Ultimatum</b> of level 75 or higher: that gives 10 rounds. It costs a few exalted.</li><li><b>Enter</b> at the Temple of Chaos, off the Chimeral Wetlands in Act 3.</li><li><b>Pick one of three modifiers</b> before every round. It stays until the run ends, so read all three.</li><li><b>Empty the chest</b> in each room before you move on.</li><li><b>Bosses</b> are rounds 4, 7 and 10. Round 10 drops a Fate.</li><li><b>Leave or go on.</b> After round 10 you can add ten more rounds, twice.</li></ol></div></section>
  <section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-scales" aria-hidden="true"></i>When to stop</h2><div class="nj-pb"><ul class="st-ul"><li><b>If you die, you lose the whole pile.</b> Only what already dropped on the ground is yours.</li><li><b>Stop at 10</b> on most characters. The modifiers you took carry over into the next ten.</li><li><b>Go to 30</b> only if round 10 felt easy. The reported income comes from full 30-round runs.</li><li><b>Sell the Fates.</b> A set of three opens the Trialmaster, but his big prize is a long shot.</li><li><b>No maps needed</b>: no tablets and no Atlas passives, so it works while your Atlas is weak.</li></ul></div></section>
</div>
<section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-warn" aria-hidden="true"></i>Which modifiers to take</h2><div class="nj-pb tc-mods" data-s="mods"></div></section>
<section class="nj-panel" data-s="lootbox"><h2 class="pg-h2"><i class="sy sy-coin" aria-hidden="true"></i>What pays</h2><div class="nj-pb"><p class="pg-note">Exalted each, from this dashboard\u2019s poe.ninja prices. The dear Soul Cores are rare. Most of the income is plain currency.</p><div class="st-bars" data-s="loot"></div></div></section>
${KIT.fold('Where this comes from', 'farmofexile, GamertagMythras', `<p class="pg-note">The farm is <a href="https://farmofexile.com/poe2/article/trial-of-chaos-30-round-farm" target="_blank" rel="noopener">farmofexile</a>\u2019s write-up of one player\u2019s ten runs. The modifier advice and the rules are from <a href="https://gamertagmythras.com/blog/path-of-exile-2/path-of-exile-2-trial-of-chaos-guide" target="_blank" rel="noopener">GamertagMythras</a>, which gathers other guides. Read 29 Dec 2026.</p>`)}`;
live('strat_trial', TRIAL, (S, host, px) => {
  S('mods').replaceChildren(...TRIAL_MODS.map(([h, l]) => { const d = mk('div'), b = mk('div', 'rn-avoid'); b.append(...l.map(([n, w]) => { const x = mk('div'); x.append(mk('b', '', n), mk('small', '', w)); return x; })); d.append(mk('h3', 'st-h3', h), b); return d; }));
  return () => { KIT.earnInto(S('earn'), 'trial', px()); S('lootbox').hidden = !bars(S('loot'), LOOT_TRIAL, px()); };
});

// ---------- League: Conquerors of Wraeclast
const FACTIONS = [
  { id: 'karui', name: 'Karui', tag: 'Fastest start, least gold', line: 'Builds an army quickest and spends the least gold on it. The toughest front line, which suits Hardcore.', end: 'It falls behind the other two once everything is built.', sup: '258,000',
    steps: [['Naval Outpost I', '1,600'], ['P\u0101 Stronghold I', '2,000'], ['Fishing Village II', '5,000'], ['P\u0101 Stronghold II', '4,000'], ['P\u0101 Bulwark I', '3,600']], tip: 'Get the Jade Quarry early too: elite upgrades need Jade.' },
  { id: 'mara', name: 'Maraketh', tag: 'Best for commanders, later on', line: 'The strongest army once finished. Trading Posts speed up every troop by up to 70%, so your commanders can go out more often.', end: 'The weakest start, and the most gold for the same army.', sup: '257,400',
    steps: [['Spearfighter Garrison I', '1,600'], ['Crimson Blade Hall I', '2,400'], ['Kabala Clan Hatchery I', '2,600'], ['Javelin Range II', '4,400'], ['Kabala Clan Hatchery II', '5,400']], tip: 'Then the Trading Posts, because they raise everything else.' },
  { id: 'ezo', name: 'Ezomyte', tag: 'Cheapest to finish', line: 'The cheapest full stronghold and the most troop types. Its knights deal double damage to Undead, which helps in the storyline.', end: 'Weak basic troops, and nothing speeds up the whole army.', sup: '233,175',
    steps: [['Iron Hall I', '5,500'], ['Archery Range I', '2,000'], ['Tavern I', '3,000'], ['Draiocht Grove I', '4,500'], ['Mage Academy I', '2,800']], tip: 'Put soldiers in front of your ranged troops.' },
];
const LEAGUE = `
<div class="st-goals lg-f" role="group" aria-label="Faction"></div>
<p class="st-p" data-s="line"></p>
<div class="lg-h"><h2 class="st-h">Build in this order</h2><small>Supplies</small></div><ol class="lg-o" data-s="build"></ol><p class="pg-note" data-s="tip"></p>
<p class="pg-note">None of them makes your character stronger, and all three get the same castle rewards. You can switch after the storyline, but you start your stronghold again.</p>
<section class="lg-1"><h2 class="st-h">First</h2><div class="lg-t" data-s="first"></div></section>
<div class="st-two">
  <section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-map" aria-hidden="true"></i>Commanders: maps while you play</h2><div class="nj-pb"><ol class="tp-steps"><li><b>Unlock</b> Althea, Vandros and Castrian by freeing them from the three castles in the storyline.</li><li><b>Troops first.</b> Send more than the map needs. Some die in every map, and a commander who runs out stops.</li><li><b>Spare Waystones</b>, the ones you\u2019d otherwise sell. Keep your best for yourself.</li><li><b>Spare Tablets</b> add their own league\u2019s loot to what comes back.</li><li><b>Pick maps close together</b>, to cut travel time.</li></ol><p class="pg-note">They bring back items but no gold, so keep running your own maps too.</p></div></section>
  <section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-swords" aria-hidden="true"></i>Winning battles</h2><div class="nj-pb"><ul class="st-ul"><li><b>Place your troops before you start.</b> Reserves don\u2019t count towards Army Power.</li><li><b>Fire</b> deals double damage to most humans, and <b>lightning</b> to beasts.</li><li><b>Shield troops in front</b> against archers: Ezomyte Soldiers and Faridun Heavy Infantry take 75% less ranged damage.</li><li><b>Knights</b> against Undead.</li><li><b>Take the treasury key</b> from the enemy leader before you leave.</li></ul></div></section>
</div>
<div class="st-two">
  <section class="nj-panel" id="lg-power"><h2 class="pg-h2"><i class="sy sy-scales" aria-hidden="true"></i>Bring the enemy\u2019s Army Power down</h2><div class="nj-pb"><ol class="tp-steps"><li><b>It follows your last five battles.</b> By players\u2019 tests, a normal battle has half the average Army Power you placed in them.</li><li><b>Fight small on a Tier 1 map.</b> Place only the least the battle lets you start with. It costs about 750 Supplies, against 3,500 at Tier 15.</li><li><b>Five times.</b> Each small battle pushes a big one out of the five.</li><li><b>It stops at 1,800.</b> You need two thirds of the enemy\u2019s power to start a battle, so never less than 1,200.</li><li><b>Don\u2019t stockpile troops</b> or upgrade your castle early. That is how starter maps reach 25,000 to 35,000.</li></ol><p class="pg-note">If your army dies, the button that appears puts you back at the start with every troop.</p></div></section>
  <section class="nj-panel" id="lg-farm"><h2 class="pg-h2"><i class="sy sy-coin" aria-hidden="true"></i>Once it is low</h2><div class="nj-pb"><ol class="tp-steps"><li><b>Stay small.</b> If your character kills most things alone, 3,000 to 4,000 Army Power is enough, as long as the battle lets you start.</li><li><b>Go for the leader.</b> Killing him wins the battle and opens the treasury, whatever your losses.</li><li><b>Three burning battles</b> (crossed swords on fire on the Atlas), each with a Tier 15 Waystone or higher. They are about half again as strong as a normal battle.</li><li><b>Beckon Warlord</b> in the last room of each. It reopens one of the three story castles.</li><li><b>Then clear the three castles.</b> Each warlord usually drops a Signet. Sell them, or spend them on Sevira.</li><li><b>Out of War battles?</b> Hop between castles your faction holds to reach new ones.</li></ol><p class="pg-note">Cheap resets on a Tier 1 Waystone are over: since 1.0.1 a warlord only answers at Tier 15 or higher. One player made about 26 div from 20 battles in 43 minutes.</p></div></section>
</div>
${KIT.moreHead('More about the league')}
${KIT.fold('Forgemarks and Bloodvials', 'what castle treasuries pay', `<ul class="st-ul"><li>Castle treasuries pay these. A Forgemark swaps a modifier for a random one that is locked on for good.</li><li>Mark everything you want to change first, then reforge once. You can\u2019t mark an item that already has a locked modifier.</li></ul><button type="button" class="nj-btn nj-ghost" data-s="craft">Check an item in Crafting</button>`)}
${KIT.fold('Where this comes from', 'TopMETA, conquestcapped, Metaroad and more', `<p class="pg-note">Building costs and army figures are read from the game files by <a href="https://topmeta.gg/en/poe2/factions/" target="_blank" rel="noopener">TopMETA</a>. The rest is from <a href="https://conquestcapped.com/guides/path-of-exile-2/best-faction/" target="_blank" rel="noopener">conquestcapped</a>, <a href="https://metaroad.gg/poe2/walkthroughs/poe2-conquerors-of-wraeclast-league-guide" target="_blank" rel="noopener">Metaroad</a> and <a href="https://gamingcy.com/blog/poe-2-commanders-guide" target="_blank" rel="noopener">GamingCy</a>. The league is under three weeks old, and guides disagree on the best faction for a new player: some say Karui, others Ezomyte. Nobody has published what a commander run earns, or which Waystone tier an army can handle. The 1,800 minimum is from <a href="https://pathofexile2.com/en/community/post/15409" target="_blank" rel="noopener">Grinding Gear Games</a>. How enemy power follows your last five battles, and the two thirds, are players\u2019 tests from <a href="https://timesaver.gg/blog/poe2-army-power-lower-enemy-power" target="_blank" rel="noopener">Timesaver</a>: there is no official formula. The Signet loop is from <a href="https://www.mmoso.com/news/poe-2-castle-hopping-signet-farming-guide" target="_blank" rel="noopener">MMOSO</a> and <a href="https://xboosty.com/blog/path-of-exile-2/poe-2-conquerors-of-wraeclast-rewards-what-to-farm-and-how-135" target="_blank" rel="noopener">XBoosty</a>, and the 20 battles from <a href="https://vtomes.com/poe2/guides/1-0-farming-tier-list/" target="_blank" rel="noopener">vtomes</a>. Read 29 Dec 2026.</p>`)}`;
live('strat_league', LEAGUE, (S, host) => {
  let id = 'karui'; try { id = localStorage.getItem('strats-faction') || id; } catch (e) { /* no storage */ }
  S('craft').addEventListener('click', () => { if (typeof showView === 'function') showView('craft'); });
  function show() {
    const f = FACTIONS.find((x) => x.id === id) || FACTIONS[0];
    host.querySelectorAll('.st-goals button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.g === f.id)));
    S('line').textContent = f.line; S('tip').textContent = f.tip; S('tip').append(' ' + f.end + ' Every building costs ' + f.sup + ' Supplies in all.');
    S('build').replaceChildren(...f.steps.map(([n, c]) => { const li = mk('li'); li.append(mk('b', '', n), mk('small', '', c)); return li; }));
  }
  let did = []; try { did = JSON.parse(localStorage.getItem('strats-first')) || []; } catch (e) { /* no storage */ }
  S('first').replaceChildren(...[['Every Supplies cache', 'Buildings cost Supplies, troops cost gold'], ['Buildings before upgrades', 'An upgrade only speeds up troops you already make'], ['Three castles, in any order', 'Rathmire, Lazarin and Morukoa each free a commander and give a Signet'], ['Sevira, with the three Signets', 'She opens the faction war'], ['Castles after that', 'Item rarity for everyone in your faction, more for whoever holds them'], ['Recruitment Outposts', 'On the Atlas: Veteran and Elite troops, 50% and 100% stronger']].map(([h, t], i) => {
    const l = mk('label', 'lg-c'), c = mk('input'), w = mk('span'); c.type = 'checkbox'; c.checked = did.includes(i); c.addEventListener('change', () => { did = did.filter((x) => x !== i).concat(c.checked ? i : []); try { localStorage.setItem('strats-first', JSON.stringify(did)); } catch (e) { /* no storage: ticked for now */ } }); w.append(mk('b', '', h), mk('small', '', t)); l.append(c, w); return l;
  }));
  FACTIONS.forEach((g) => { const b = KIT.goalBtn(g, ''); b.addEventListener('click', () => { id = g.id; try { localStorage.setItem('strats-faction', id); } catch (e) { /* no storage */ } show(); }); host.querySelector('.st-goals').append(b); });
  return show;
});

// ---------- One list of farms, and one page for each (29 Dec 2026). A farm is a map setup, or something done outside maps; `guide` is the second
// half of its page, drawn by the panel of that name. The header, the parts and the list all come from here.
const GUIDES = { breach: ['genesis', 'Genesis tree'], ritual: ['ritual', 'What to buy'], essence: ['essence', 'Corrupt or take'], exped: ['exped', 'Remnant runes'], grand: ['exped', 'Remnant runes'] };
const OUTSIDE = [
  { id: 'temple', name: 'Atziri\u2019s Temple', tag: 'Boards to copy', line: 'Build the temple room by room. Three layouts, from quick to slow.', earn: 'farm', panel: 'temple', art: 'Ancient Infuser' },
  { id: 'trial', name: 'Trial of Chaos', tag: 'No Atlas needed', line: 'Ten to thirty rounds for currency and Soul Cores. No maps, tablets or Atlas passives.', earn: 'trial', panel: 'trial', art: 'Soul Core of Azcapa' },
];
const FARMS = SETUPS.map((g) => ({ id: g.id, name: g.name, tag: g.tag, line: g.line, earn: g.id, art: SETUP_ART[g.id], setup: true })).concat(OUTSIDE);
const NAV = { tab: 'maps', farm: null, part: 'setup' };
const PANELS = Array.from(document.querySelectorAll('#view-strats .st-tab')), TABS = Array.from(document.querySelectorAll('.st-tabbtn')), HEAD = document.getElementById('fm-head');
const picture = (n, c) => KIT.art(n, c) || mk('span', 'fm-np');
function go(tab, farm, part, still) {
  const f = tab === 'maps' ? FARMS.find((x) => x.id === farm) : null, guide = f && GUIDES[f.id];
  NAV.tab = tab; NAV.farm = f ? f.id : null; NAV.part = guide && part === 'guide' ? 'guide' : 'setup';
  try { localStorage.setItem('strats-nav', JSON.stringify(NAV)); } catch (e) { /* no storage */ }
  if (f && f.setup && ST.goal !== f.id) setGoal(f.id);
  const show = !f ? (tab === 'maps' ? 'list' : tab) : !f.setup ? f.panel : NAV.part === 'guide' ? guide[0] : 'maps';
  TABS.forEach((b) => { const on = b.dataset.strat === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  { const v = document.getElementById('view-strats'); v.classList.toggle('fm-in', !!f); v.dataset.at = f ? 'farm' : tab; } PANELS.forEach((p) => { p.hidden = p.dataset.strat !== show; }); head(f, guide); KIT.strip(); allMark();
  if (!still) window.scrollTo({ top: 0 }); if (window.backCheck) window.backCheck();
}
function head(f, guide) {
  const bar = document.querySelector('#view-strats .st-top'), old = bar.querySelector('.fm-back'); if (old) old.remove(); HEAD.hidden = !f; if (!f) { HEAD.replaceChildren(); return; }
  const px = readPx(), e = ownOf(f.earn, px), back = mk('button', 'fm-back', 'All farms'), t = mk('div', 'fm-t'), h = mk('h2', '', f.name), lv = pill(f.id); if (lv) h.append(' ', lv);
  back.type = 'button'; back.addEventListener('click', () => go('maps')); t.append(h, mk('p', '', f.line));
  const row = mk('div', 'fm-hr'); row.append(picture(f.art, 'px-l'), t);
  if (e && f.setup) { const x = mk('div', 'fm-he'); x.append(earnFig(e), mk('small', '', e.own ? 'an hour at your pace, estimated' : e.r.length > 1 ? 'reported an hour' : 'an hour, one report')); row.append(x); }
  bar.prepend(back); const kids = [row];
  if (guide) { const s = mk('div', 'fm-seg'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', 'Parts of this farm'); [['setup', 'Setup'], ['guide', guide[1]]].forEach(([k, n]) => { const b = mk('button', '', n); b.type = 'button'; b.setAttribute('aria-pressed', String(NAV.part === k)); b.addEventListener('click', () => go('maps', f.id, k, true)); s.append(b); }); kids.push(s); }
  HEAD.replaceChildren(...kids);
}
const readPx = () => { try { return KIT.readPrices(); } catch (e) { return null; } };

let FPICK = null;
const LIST = `<div class="fm-pace"><label for="fm-pace">Your minutes a map</label><input id="fm-pace" data-s="pace" type="text" inputmode="decimal" autocomplete="off" maxlength="6" aria-describedby="fm-pace-say"><small id="fm-pace-say" data-s="pace-say" role="status"></small></div><aside class="ls-s fm-side" data-s="side" aria-label="The farm picked"></aside><div data-s="rows"></div>
${KIT.fold('About these figures', '', `<p class="pg-note">Easy and Hard are about the farm itself, read from guides. No label means in between.</p><p class="pg-note">Divine Orbs an hour, from players\u2019 reports of 1.0 runs, not measured. The bar runs from the lowest report to the highest, and the dot is the middle timed run. Reports come from fast builds on good days. One given per map is counted at ${EARN_PACE} maps an hour. <span data-s="at"></span> Sources: <a href="https://vtomes.com/poe2/guides/1-0-farming-tier-list/" target="_blank" rel="noopener">vtomes</a>, <a href="https://kami-labs.fr/en/path-of-exile-2/meilleurs-farms-de-poe2-tier-list-1-0/" target="_blank" rel="noopener">kami-labs</a> and <a href="https://farmofexile.com/poe2/strategies" target="_blank" rel="noopener">farmofexile</a>.</p><p class="pg-note" data-s="own" hidden></p>`, 'about')}`;
dash.draw('strat_list', {
  mount(el) {
    const host = mk('div', 'st'); KIT.fill(host, LIST); el.replaceChildren(host);
    const S = (n) => host.querySelector('[data-s="' + n + '"]'); let was = '';
    const byPayFirst = (E) => { const L = FARMS.filter((f) => f.setup && E.get(f.id)).sort((a, b) => E.get(b.id).mid - E.get(a.id).mid); return (L[0] || FARMS[0]).id; };
    function pickFarm(id) {   // what goes in the map device, what sells, and the way to the whole setup
      const f = FARMS.find((x) => x.id === id), s = SETUPS.find((x) => x.id === id), side = S('side'), i = mk('div', 'ls-i'), px = readPx(), by = priceOf(px); if (!f) return; FPICK = id; host.querySelectorAll('.fm-r').forEach((b) => { const on = b.dataset.farm === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      const line = (n, title, sub, uq, alt) => { const d = mk('div', 'fs-r'), t = mk('span'); t.append(mk('b', uq ? 'uq' : '', title)); if (sub) t.append(mk('small', '', sub)); d.append((alt && KIT.art(n, 'px-m')) || picture(alt || n, 'px-m'), t); return d; }; i.append(mk('h2', '', f.name), mk('p', 'ls-q', f.line));
      if (s) { i.append(mk('h3', '', 'Map device'), line('Waystone (Tier 15)', 'Waystone, ' + s.mods + ' modifiers', s.ways[0]), ...s.tabs.map((t) => line(t.uniq || t.type + ' Tablet', t.uniq || t.mods.map((m) => m[0]).join(', '), t.uniq ? t.text : t.type + ' Tablet', t.uniq, (t.type || 'Overseer') + ' Tablet'))); }
      const L = (s ? s.loot : id === 'temple' ? LOOT_TEMPLE : LOOT_TRIAL).map((n) => [n, by(cur(n)) || by(n)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3); if (L.length) { i.append(mk('h3', '', 'What pays')); L.forEach(([n, v]) => { const r = line(n, n); r.append(exTag(v)); r.classList.add('fs-p'); i.append(r); }); }
      const a = mk('div', 'fs-a'), o = mk('button', 'nj-btn dk-go', s ? 'Full setup' : 'Open'); o.type = 'button'; o.addEventListener('click', () => go('maps', id)); a.append(o); if (s) { const t = mk('button', 'co-lb', 'Atlas'); t.type = 'button'; t.addEventListener('click', () => { setGoal(id); go('choices'); }); a.append(t); } i.append(a); side.replaceChildren(i);
    }
    function show() {
      const px = readPx(), key = JSON.stringify([px && px.fetchedAt, px && px.earn && px.earn.at, PACE]); if (key === was) return; was = key;
      const E = new Map(FARMS.map((f) => [f.id, ownOf(f.earn, px)])), mid = (f) => (E.get(f.id) ? E.get(f.id).mid : -1), byPay = (a, b) => mid(b) - mid(a), top = Math.max(1, ...FARMS.map((f) => (E.get(f.id) ? E.get(f.id).hi : 0)));
      const row = (f) => {
        const b = mk('button', 'fm-r'), t = mk('span', 'fm-n'), n = mk('b', '', f.name), e = E.get(f.id), bar = mk('span', 'st-pt'), v = mk('span', 'fm-v'), lv = pill(f.id); b.type = 'button'; b.dataset.farm = f.id;
        if (lv) n.append(' ', lv); t.append(n, mk('small', '', f.tag));
        if (e) { const i = mk('i'), u = mk('u'); i.style.left = 100 * e.lo / top + '%'; i.style.width = 100 * (e.hi - e.lo) / top + '%'; u.style.left = 100 * e.mid / top + '%'; bar.append(i, u); v.append(earnFig(e)); if (e.not && f.setup) v.append(mk('small', '', 'as reported')); } else { bar.classList.add('no'); v.append(mk('small', '', 'No figure')); }
        b.append(picture(f.art, 'px-m'), t, bar, v); b.addEventListener('click', () => { if (innerWidth <= 1100) go('maps', f.id); else pickFarm(f.id); }); return b;
      };
      const group = (h, list, unit) => { const g = mk('section', 'fm-g'), t = mk('h2', '', h); if (unit) t.append(mk('small', '', unit)); g.append(t, ...list.map(row)); return g; };
      S('rows').replaceChildren(group('In maps', FARMS.filter((f) => f.setup && f.id !== 'climb').sort(byPay), PACE ? 'Divines an hour at your pace, estimated' : 'Divines an hour'), group('Outside maps', FARMS.filter((f) => !f.setup).sort(byPay), PACE ? 'As reported' : ''), group('New to maps', FARMS.filter((f) => f.id === 'climb')));
      pickFarm(FPICK || byPayFirst(E)); S('at').textContent = earnAge(px); S('about-few').textContent = 'players\u2019 reports, ' + earnWhen(px);
      { const o = S('own'), not = FARMS.filter((f) => E.get(f.id) && E.get(f.id).not).map((f) => f.name + ': ' + E.get(f.id).not.replace(/^It /, 'it ').replace(/^Too/, 'too')); o.hidden = !PACE; o.textContent = PACE ? 'At your pace is an estimate: what the reports made a map, times your ' + few1(60 / PACE) + ' maps an hour. Only reports that give their pace count in it. It takes your maps to pay the same as theirs.' + (not.length ? ' As reported, whatever you type: ' + not.join('; ') + '.' : '') : ''; }
      if (NAV.farm) go(NAV.tab, NAV.farm, NAV.part, true);   // the open farm's header follows the prices
    }
    const inp = S('pace'), say = (bad) => { S('pace-say').textContent = bad ? 'Type minutes, from ' + PACE_MIN + ' to ' + PACE_MAX + '.' : PACE ? few1(60 / PACE) + ' maps an hour. Empty it for the figures as reported.' : 'From one map to the next, with selling. Kept on this device.'; inp.setAttribute('aria-invalid', String(!!bad)); };
    let wait = 0; const read = (done) => {   // while typing a figure that is not whole yet says nothing; a wrong one leaves the last good pace
      clearTimeout(wait); const n = paceOf(inp.value); if (n === null) { if (done) say(true); return; }
      if (done) inp.value = n ? String(n) : ''; if (n !== PACE) { PACE = n; try { if (n) localStorage.setItem(PACE_KEY, String(n)); else localStorage.removeItem(PACE_KEY); } catch (e) { /* no storage: it is only for now */ } BOXES.forEach((f, el2) => { if (el2.isConnected) f(); else BOXES.delete(el2); }); LIVE.forEach((f) => f()); show(); try { dash.draw('desk_farm'); } catch (e) { /* Home is not there */ } } say();
    };
    inp.value = PACE ? String(PACE) : ''; say(); inp.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(read, 600); }); inp.addEventListener('change', () => read(true));
    show(); return { show };
  },
  update(el, made) { if (made) made.show(); },
});

// ---------- Prices: what rose or fell in the last week (30 Dec 2026). Worked out every night by local/tools/price_moves.py, which holds the rules; it comes with the prices (px.moves)
const PM_TOP = 8, pmPct = (x) => (x >= 9 ? Math.round(x + 1) + '\u00d7' : (x < 0 ? '\u2212' : '+') + Math.round(Math.abs(x) * 100) + '%');
const pmDay = (d) => { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' }); };
const pmLine = (L) => {
  const at = L.map((v, i) => [i, v]).filter((p) => p[1] > 0), lo = Math.min(...at.map((p) => p[1])), hi = Math.max(...at.map((p) => p[1])), X = (i) => (3 + 90 * i / Math.max(1, L.length - 1)).toFixed(1), Y = (v) => (25 - 22 * (hi > lo ? (v - lo) / (hi - lo) : 0.5)).toFixed(1);
  const s = mk('span', 'pm-line'), e = at[at.length - 1]; s.setAttribute('aria-hidden', 'true');
  s.innerHTML = '<svg viewBox="0 0 96 28" width="96" height="28"><polyline points="' + at.map((p) => X(p[0]) + ',' + Y(p[1])).join(' ') + '"/><circle cx="' + X(e[0]) + '" cy="' + Y(e[1]) + '" r="2.5"/></svg>'; return s;
};
const PRICES = `<div data-s="top"></div><div class="pm-two" data-s="lists"></div>
${KIT.fold('How this is worked out', '', `<p class="pg-note">Prices are read from poe.ninja once a night and compared in Divine Orbs: last night against a week before. A price is listed when it moved by 20% or more, by clearly more than it swings anyway, stayed there two nights running, and at least 100 divines of it change hands in a day. The most traded are first, and the small line is the last two weeks.</p><p class="pg-note">It says what moved, not what will. Tried on 12 to 30 Dec 2026, about 9 in 10 of these moves were still there three nights later. That is one stretch of one league.</p><p class="pg-note" data-s="rest"></p>`, 'pm')}`;
live('strat_prices', PRICES, (S, host, px) => () => {
  const p = px(), m = p && p.moves, top = S('top'), lists = S('lists'), say = (t) => { top.replaceChildren(mk('p', 'st-p', t)); lists.replaceChildren(); S('rest').textContent = ''; S('pm-few').textContent = ''; };
  if (!p) { say('Loading today\u2019s prices\u2026'); return; }
  if (!m) { say('This copy of the prices does not have the last weeks in it yet. It comes with the next nightly read.'); return; }
  if (!m.up || !m.down) { say(m.n < m.need ? 'This league\u2019s prices have been kept for ' + m.n + (m.n === 1 ? ' night' : ' nights') + '. What rises and falls shows after ' + m.need + '.' : 'Too many nights are missing to tell what moved. It fills in again by itself.'); return; }
  const div = p.divine_ex || 300, week = 'in the week to ' + pmDay(m.at), dv = mk('div', 'pm-div'); { const d = mk('div', 'pm-1'), i = KIT.art('Divine Orb', 'px-m'); d.append(i || '', mk('span', '', '1 divine')); dv.append(d); }
  [['ex', 'ex', 'Exalted Orb'], ['chaos', 'c', 'Chaos Orb']].forEach(([k, n, a]) => { const x = m.div && m.div[k]; if (!x) return; const d = mk('div'), b = mk('b', '', (x.now < 100 ? +x.now.toFixed(1) : fmt(x.now)) + ' ' + n), i = KIT.art(a, 'px-m'); d.append(i || '', b, mk('small', '', x.moved ? pmPct(x.by) + ' ' + week : 'About the same as a week ago')); dv.append(d); });
  const t = Math.round(Math.abs(m.typ) * 100), kids = dv.children.length > 1 ? [dv] : [];
  if (t >= 10) kids.push(mk('p', 'st-p', 'Half of what is traded costs at least ' + t + (m.typ > 0 ? '% more divines than a week ago. A rise of about that size is the divine, not the item.' : '% fewer divines than a week ago. A fall of about that size is the divine, not the item.')));
  top.replaceChildren(...kids);
  const row = ([n, by, now, , line]) => { const r = mk('div', 'pm-r'), t2 = mk('div', 'pm-n'); t2.append(mk('b', '', n), mk('small', '', now >= 1 ? (now >= 100 ? Math.round(now).toLocaleString() : +now.toFixed(now < 10 ? 1 : 0)) + ' div' : fmt(now * div) + ' ex')); r.append(picture(n, 'px-m'), t2, pmLine(line), mk('b', 'pm-v', pmPct(by))); return r; };
  lists.replaceChildren(...[['Up', m.up], ['Down', m.down]].map(([h, all]) => {
    const g = mk('section', 'pm-g'), L = all.filter((x) => x[0] !== 'Exalted Orb' && x[0] !== 'Chaos Orb').sort((a, b) => b[3] - a[3]), rest = L.slice(PM_TOP); { const q = mk('div', 'lg-h'); q.append(mk('h2', 'st-h', h), mk('small', '', '7 days')); g.append(q); }
    if (!L.length) { g.append(mk('p', 'st-p', 'Nothing ' + week + '.')); return g; }
    g.append(...L.slice(0, PM_TOP).map(row));
    if (rest.length) { const d = mk('details', 'st-more pm-more'), s = mk('summary', '', rest.length + ' more'); d.append(s, ...rest.map(row)); d.open = KIT.allOpen(); g.append(d); }
    return g;
  }));
  S('pm-few').textContent = 'poe.ninja, to ' + pmDay(m.at);
  S('rest').textContent = m.still + ' more are traded enough but did not really move' + (m.with ? ', ' + m.with + ' moved only as much as everything did' : '') + ', and ' + m.thin + ' are traded too little to say.';
});

KIT.farms = FARMS.map((f) => ({ id: f.id, name: f.name, tag: f.tag })); KIT.open = (id) => go('maps', id); KIT.at = () => (NAV.tab === 'maps' && NAV.farm) || '';   // for the jump box (src/jump.js)
KIT.top = () => { const px = readPx(), L = FARMS.filter((f) => f.setup).map((f) => ({ f, e: ownOf(f.earn, px) })).filter((x) => x.e).sort((a, b) => b.e.mid - a.e.mid)[0]; return L ? { id: L.f.id, name: L.f.name, art: L.f.art, pay: (L.e.lo === L.e.hi ? 'About ' + L.e.lo : L.e.lo + ' to ' + L.e.hi) + ' div an hour' + (L.e.own ? ' at your pace' : '') } : null; };   // Home's row (src/desk.js)
// Old names for the tabs still work: other pages and links ask for a panel by name
KIT.tab = (k) => { const g = Object.keys(GUIDES).find((id) => GUIDES[id][0] === k && (k !== 'exped' || id === (ST.goal === 'grand' ? 'grand' : 'exped'))); if (k === 'temple' || k === 'trial') go('maps', k); else if (g) go('maps', g, 'guide'); else go(k); };
TABS.forEach((b, i) => {
  b.addEventListener('click', () => go(b.dataset.strat));
  b.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; const t = TABS[(i + d + TABS.length) % TABS.length]; go(t.dataset.strat); t.focus(); e.preventDefault(); });
});
// Open everything: one press opens every closed section of every Strats page, and it stays that way in this browser
const VIEW_ST = document.getElementById('view-strats'), secsOf = (r) => Array.from(r.querySelectorAll('details.nj-log, details.st-more'));
function allMark() {
  const p = PANELS.find((x) => !x.hidden); if (!p) return; const L = secsOf(p).filter((d) => !d.hidden), on = L.length > 0 && L.every((d) => d.open);
  p.querySelectorAll('.st-all').forEach((b) => { b.textContent = on ? 'Close everything' : 'Open everything'; b.setAttribute('aria-pressed', String(on)); });
}
VIEW_ST.addEventListener('click', (e) => {
  const b = e.target.closest('.st-all'); if (!b) return; const on = b.getAttribute('aria-pressed') !== 'true';
  try { if (on) localStorage.setItem('open-all:strats', '1'); else localStorage.removeItem('open-all:strats'); } catch (x) { /* no storage: it is only for now */ }
  secsOf(VIEW_ST).forEach((d) => { d.open = on; }); allMark();
});
VIEW_ST.addEventListener('toggle', allMark, true);
{ let n = null; try { n = JSON.parse(localStorage.getItem('strats-nav')); } catch (e) { /* no storage */ }   // back where you were: the farm you run is what you reopen this for
  if (n && ['maps', 'choices', 'league', 'prices'].includes(n.tab)) go(n.tab, n.farm, n.part, true); else go('maps', null, null, true); }
// an open farm's header follows the prices: the list that did it is hidden then, and the live dashboard does not draw what is hidden
{ let was = ''; dash.onData(() => { const px = readPx(), k = JSON.stringify([px && px.fetchedAt, px && px.earn && px.earn.at]); if (k === was) return; was = k; const f = NAV.farm && FARMS.find((x) => x.id === NAV.farm); if (f) head(f, GUIDES[f.id]); }); }
})();
