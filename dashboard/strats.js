/* Strats view: farming strategies, one tab each. The tabs are in index.html (data-strat); each tab's panel is a drawing here. Which panel shows (farm list, a farm, Atlas choices, League) is decided at the end of strats_maps.js.
 * Genesis tree: where to spend Breach Hiveblood. Node positions, links and effects are the game's own (RePoE BrequelTree and
 * Atlas trees, poe2db wording); the catalyst route is worked out from the cr_prices dataset each time the prices load. */
(() => {
const NODES = [
[11051,-728,173,"cur",2,"Currency Womb",[]],
[21000,-737,-164,"cur",0,"Additional Item Chance",["20% Surpassing chance to Birth an additional Item"]],
[8280,-1280,68,"cur",0,"Catalyst Chance",["15% chance for Birthed Currency to be a Catalyst"]],
[50063,-492,-1138,"cur",0,"Additional Item Chance",["20% Surpassing chance to Birth an additional Item"]],
[61017,-808,-784,"cur",0,"Additional Item Chance",["20% Surpassing chance to Birth an additional Item"]],
[23188,-1126,-311,"cur",0,"Additional Duplicate Catalyst Chance",["30% Surpassing chance to Birth an additional Catalyst of the same type when Birthing Catalysts"]],
[26189,-1577,-33,"cur",0,"Additional Duplicate Catalyst Chance",["30% Surpassing chance to Birth an additional Catalyst of the same type when Birthing Catalysts"]],
[34992,-1387,-268,"cur",0,"Additional Duplicate Catalyst Chance",["30% Surpassing chance to Birth an additional Catalyst of the same type when Birthing Catalysts"]],
[49971,-1687,482,"cur",0,"Catalyst Chance",["15% chance for Birthed Currency to be a Catalyst"]],
[15542,-655,-1685,"cur",0,"Additional Item Chance",["20% Surpassing chance to Birth an additional Item"]],
[19984,-189,-1119,"cur",0,"Increased Jeweller's Orb Chance",["100% increased chance to Birth Jeweller's Orbs"]],
[21001,-127,-1639,"cur",0,"Additional Item Chance",["20% Surpassing chance to Birth an additional Item"]],
[26600,-794,-1273,"cur",1,"Overgrown Greed",["All Birthed items are converted to Gold"]],
[34789,-1260,-1221,"cur",0,"Additional Item Chance",["20% Surpassing chance to Birth an additional Item"]],
[59626,-1313,-640,"cur",1,"Ignorant to Power",["Cannot Birth Skittering Catalysts","Cannot Birth Reaver Catalysts","Cannot Birth Sibilant Catalysts","Cannot Birth Necrotic Catalysts"],0,"Skittering"],
[43407,-1785,-369,"cur",1,"Forgo the Flesh",["Cannot Birth Flesh Catalysts","Cannot Birth Neural Catalysts","Cannot Birth Adaptive Catalysts","Cannot Birth Carapace Catalysts"],3,"Carapace"],
[38137,-1642,-676,"cur",1,"Rejection of One",["Cannot Birth Xoph's Catalysts","Cannot Birth Tul's Catalysts","Cannot Birth Esh's Catalysts","Cannot Birth Uul-Netol's Catalysts","Cannot Birth Chayula's Catalysts"],3,"Uul-Netol's"],
[38476,-2315,476,"cur",1,"Scavenge the Remains",["10% chance for Birthed Currency to be a stack of Breach Splinters"]],
[64886,-2211,-98,"cur",0,"Catalyst Chance",["15% chance for Birthed Currency to be a Catalyst"]],
[37729,-1078,-1811,"cur",0,"Additional Item Chance",["20% Surpassing chance to Birth an additional Item"]],
[22007,88,-1214,"cur",0,"Increased Jeweller's Orb Chance",["100% increased chance to Birth Jeweller's Orbs"]],
[6671,331,-2295,"cur",0,"Additional Item Chance",["20% Surpassing chance to Birth an additional Item"]],
[42380,350,-1842,"cur",0,"Increased Orb of Alchemy Chance",["100% increased chance to Birth Orbs of Alchemy"]],
[30203,-1428,-932,"cur",1,"Crystallised Form",["2% chance for Birthed Currency to be an Essence of the Breach"]],
[42866,-1876,-1301,"cur",0,"Additional Item Chance",["20% Surpassing chance to Birth an additional Item"]],
[8893,-2649,129,"cur",0,"Additional Breach Splinters",["50% chance to Birth an 16 to 24 additional Breach Splinters when Birthing Breach Splinters"]],
[22854,-2653,-236,"cur",0,"Catalyst Chance",["15% chance for Birthed Currency to be a Catalyst"]],
[59271,-2119,-538,"cur",0,"Additional Different Catalyst Chance",["30% Surpassing chance to Birth an additional Catalyst of a different type when Birthing Catalysts"]],
[36123,-900,-2261,"cur",1,"Cut Off the Lesser",["Birthed Orbs of Transmutation are always Greater or Perfect","Birthed Orbs of Augmentation are always Greater or Perfect"],1,"Orbs of Augmentation"],
[52907,-1324,-2190,"cur",0,"Increased Quality Currency Chance",["100% increased chance to Birth Quality Currency"]],
[50194,359,-1468,"cur",1,"Settle for Less",["500% increased chance to Birth Jeweller's Orbs","Cannot Birth Perfect Jeweller's Orbs"]],
[4903,139,-2657,"cur",0,"Additional Item Chance",["20% Surpassing chance to Birth an additional Item"]],
[60535,643,-2719,"cur",0,"Increased Regal Orb Chance",["100% increased chance to Birth Regal Orbs"]],
[20326,722,-2259,"cur",1,"Known Destiny",["Cannot Birth Orbs of Chance","150% increased chance to Birth Orbs of Alchemy","150% increased chance to Birth Regal Orbs"]],
[48654,863,-1942,"cur",0,"Increased Orb of Alchemy Chance",["100% increased chance to Birth Orbs of Alchemy"]],
[16590,-2131,-1551,"cur",0,"Additional Item Chance",["20% Surpassing chance to Birth an additional Item"]],
[56902,-1630,-1597,"cur",1,"Curse of the Abyss",["2% chance for Birthed Currency to be an Altered Collarbone"]],
[51227,-3011,186,"cur",0,"Additional Breach Splinters",["50% chance to Birth an 16 to 24 additional Breach Splinters when Birthing Breach Splinters"]],
[22316,-2721,-624,"cur",1,"Complete Refinement",["Can only Birth Catalysts"]],
[30078,-3095,-475,"cur",0,"Jewel Catalyst Chance",["4% chance for Birthed Catalysts to be Jewel Catalysts"]],
[45210,-2339,-827,"cur",0,"Additional Different Catalyst Chance",["30% Surpassing chance to Birth an additional Catalyst of a different type when Birthing Catalysts"]],
[46331,-684,-2804,"cur",0,"Increased Orb of Augmentation Chance",["100% increased chance to Birth Orbs of Augmentation"]],
[53625,-1230,-2824,"cur",0,"Increased Orb of Transmutation Chance",["100% increased chance to Birth Orbs of Transmutation"]],
[35090,-1669,-1983,"cur",1,"Virtueless",["Cannot Birth Gemcutter's Prisms","500% increased chance to Birth Quality Currency"]],
[55945,-1620,-2556,"cur",0,"Increased Quality Currency Chance",["100% increased chance to Birth Quality Currency"]],
[26554,-69,-2995,"cur",0,"Increased Orb of Annulment Chance",["50% increased chance to Birth Orbs of Annulment"]],
[54630,468,-3110,"cur",0,"Increased Exalted Orb Chance",["100% increased chance to Birth Exalted Orbs"]],
[62720,155,-3391,"cur",0,"Additional Item Chance",["20% Surpassing chance to Birth an additional Item"]],
[2792,847,-3015,"cur",0,"Increased Regal Orb Chance",["100% increased chance to Birth Regal Orbs"]],
[37698,1444,-2446,"cur",1,"Twinned Fruit",["Birth an additional item of the same type when Birthing Regal Orbs"]],
[46925,1136,-2801,"cur",1,"Produce Double",["Birth an additional item of the same type when Birthing Orbs of Alchemy"]],
[2149,-2142,-1923,"cur",0,"Additional Item Chance",["40% Surpassing chance to Birth an additional Item"]],
[8504,-2645,-1721,"cur",1,"Wild Growth",["10% chance to Birth 5 additional Items of the same type"]],
[54649,-3097,511,"cur",1,"Reappropriated Offspring",["0.3% chance for Birthed Currency to be a Breachlord Sac"]],
[51219,-2933,-948,"cur",0,"Additional Duplicate Catalyst Chance",["30% Surpassing chance to Birth an additional Catalyst of the same type when Birthing Catalysts"]],
[62365,-2672,-1022,"cur",0,"Additional Duplicate Catalyst Chance",["30% Surpassing chance to Birth an additional Catalyst of the same type when Birthing Catalysts"]],
[29469,-3459,-960,"cur",1,"Enhanced Creation",["10% chance for Birthed Catalysts to be Jewel Catalysts"]],
[33695,-921,-3342,"cur",0,"Increased Orb of Augmentation Chance",["100% increased chance to Birth Orbs of Augmentation"]],
[62683,-598,-3330,"cur",1,"Refuse Emptiness",["Cannot Birth Orbs of Annulment","Cannot Birth Orbs of Transmutation"]],
[51650,-1272,-3361,"cur",1,"Known Value",["Cannot Birth Divine Orbs","Cannot Birth Orbs of Augmentation"]],
[65313,-1554,-3342,"cur",0,"Increased Orb of Transmutation Chance",["100% increased chance to Birth Orbs of Transmutation"]],
[16614,-2077,-2822,"cur",0,"Increased Quality Currency Chance",["100% increased chance to Birth Quality Currency"]],
[57576,-1746,-3077,"cur",1,"Refined Tissue",["Birth an additional item of the same type when Birthing Quality Currency"]],
[8685,-205,-3527,"cur",1,"Become Hollow",["100% increased chance to Birth Orbs of Annulment"]],
[20108,-417,-3246,"cur",0,"Increased Orb of Annulment Chance",["50% increased chance to Birth Orbs of Annulment"]],
[24777,539,-3534,"cur",0,"Increased Exalted Orb Chance",["100% increased chance to Birth Exalted Orbs"]],
[64041,856,-3321,"cur",1,"For the Price of One",["Birth an additional item of the same type when Birthing Exalted Orbs"]],
[3273,-61,-3749,"cur",0,"Additional Item Chance",["20% Surpassing chance to Birth an additional Item"]],
[42016,-2600,-2344,"cur",0,"Additional Item Chance",["40% Surpassing chance to Birth an additional Item"]],
[11189,1300,-3506,"cur",1,"Riches Beget Riches",["15% chance to Birth 10 additional items of the same type when Birthing Exalted Orbs"]],
[21508,233,-3909,"cur",0,"Increased Chaos and Vaal Orb Chance",["67% increased chance to Birth Chaos Orbs","67% increased chance to Birth Vaal Orbs"]],
[22634,-281,-4111,"cur",0,"Additional Item Chance",["20% Surpassing chance to Birth an additional Item"]],
[35724,671,-4037,"cur",0,"Increased Chaos and Vaal Orb Chance",["67% increased chance to Birth Chaos Orbs","67% increased chance to Birth Vaal Orbs"]],
[52113,288,-4248,"cur",1,"Selectively Bred",["Cannot Birth Chaos Orbs","Cannot Birth Vaal Orbs"],1,"Vaal Orbs"],
[20878,-209,-4629,"cur",1,"Rebirth",["10% chance for Birthing to not consume Hiveblood"]],
[37369,-557,-4233,"cur",0,"Increased Divine Orb Chance",["50% increased chance to Birth Divine Orbs"]],
[41478,258,-4664,"cur",1,"Unpredictable Production",["29% chance to Birth an additional 3 to 7 items of the same type when Birthing Vaal Orbs or Chaos Orbs"]],
[27260,-934,-4353,"cur",0,"Increased Divine Orb Chance",["50% increased chance to Birth Divine Orbs"]],
[36855,-675,-4661,"cur",1,"Nurture Divinity",["100% increased chance to Birth Divine Orbs"]],
[32459,1601,78,"amu",2,"Amulet Womb",[]],
[8289,1653,-179,"amu",0,"Modifier Level",["Birthed Items have Minimum Modifier Level 20"]],
[9079,1442,-365,"amu",0,"Suffix Modifier Values",["Suffix Modifiers on Birthed Items roll their values an additional 2 times, keeping the highest value"]],
[45356,2064,-117,"amu",0,"Prefix Modifier Values",["Prefix Modifiers on Birthed Items roll their values an additional 2 times, keeping the highest value"]],
[50934,1930,-739,"amu",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[49941,1162,-590,"amu",0,"Suffix Modifier Level",["Suffix Modifiers on Birthed Items have Minimum Modifier Level 30"]],
[16419,2258,-241,"amu",0,"Prefix Modifier Level",["Prefix Modifiers on Birthed Items have Minimum Modifier Level 30"]],
[9875,2247,-824,"amu",1,"Burn the Harvest",["Birthed Items cannot be Crimson Amulets","Birthed Items cannot be Azure Amulets","Birthed Items cannot be Lunar Amulets","Birthed Items cannot be Bloodstone Amulets"],0,"Crimson Amulets"],
[24503,2278,-1116,"amu",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[47679,1814,-1180,"amu",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[20840,839,-749,"amu",0,"Suffix Modifier Values",["Suffix Modifiers on Birthed Items roll their values an additional 2 times, keeping the highest value"]],
[37985,1282,-893,"amu",0,"Attribute Modifier Level",["Attribute Modifiers on Birthed Items have Minimum Modifier Level 40"]],
[51963,873,-395,"amu",0,"Resistance Modifier Level",["Resistance Modifiers on Birthed Items have Minimum Modifier Level 40"]],
[17630,2589,-507,"amu",1,"Full of Vigor",["Birthed Items always have a Life or Mana Modifier"]],
[21243,2788,-291,"amu",0,"Prefix Modifier Values",["Prefix Modifiers on Birthed Items roll their values an additional 2 times, keeping the highest value"]],
[53271,2498,-108,"amu",0,"Defence Modifier Level",["Armour, Evasion and Energy Shield Modifiers on Birthed Items have Minimum Modifier Level 40"]],
[7811,2550,-1273,"amu",1,"Potential Ignored",["Birthed Items cannot be Amber Amulets","Birthed Items cannot be Lapis Amulets","Birthed Items cannot be Jade Amulets","Birthed Items cannot be Stellar Amulets"],0,"Amber Amulets"],
[12330,2278,-1430,"amu",1,"The Greatest Cost",["Birthed Items cannot be Solar Amulets","Birthed Items cannot be Gold Amulets"],1,"Gold Amulets"],
[32630,2538,-1578,"amu",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[5485,2009,-1629,"amu",0,"Reduced Hiveblood Consumed",["Birthing consumes 5% reduced Hiveblood"]],
[40692,1752,-1474,"amu",1,"Disarmed",["Birthed Items cannot have Attack Modifiers"]],
[3029,966,-1038,"amu",1,"Lament No More",["Birthed Items always have an empty Prefix Modifier"]],
[48498,636,-1092,"amu",1,"Premonition Fulfilled",["Suffix Modifiers on Birthed Items have maximum values"]],
[3012,1554,-736,"amu",1,"Inherited Talents",["Birthed Items always have a Strength Modifier","Birthed Items always have a Dexterity Modifier","Birthed Items always have an Intelligence Modifier"],0,"Strength"],
[42989,1313,-1245,"amu",1,"Traits Foretold",["Birthed Items always have an Attribute Modifier"]],
[29672,698,-182,"amu",1,"Scarred Flesh",["Birthed Items always have a Resistance Modifier"]],
[14644,2615,-859,"amu",1,"Form or Focus",["Birthed Items always have a Life Modifier","Birthed Items always have a Mana Modifier"],0,"Life"],
[26595,2841,-669,"amu",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[54372,3141,-266,"amu",1,"End of Mourning",["Prefix Modifiers on Birthed Items have maximum values"]],
[57997,3023,-534,"amu",1,"Empty Feeling",["Birthed Items always have an empty Suffix Modifier"]],
[62622,2762,-41,"amu",1,"Innate Carapace",["Birthed Items always have an Armour, Evasion or Energy Shield Modifier"]],
[17897,2871,-1605,"amu",0,"Reduced Hiveblood Consumed",["Birthing consumes 5% reduced Hiveblood"]],
[50246,2611,-1901,"amu",1,"The Burden of Authority",["Birthed Items have 5% chance to be Corona Amulets"]],
[9487,1946,-2030,"amu",1,"Ground Smooth",["Birthed Items cannot have Critical Modifiers"]],
[19732,2295,-1934,"amu",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[21806,1308,-1474,"amu",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[39465,546,102,"amu",0,"Chaos Resistance Modifier Level",["Chaos Resistance Modifiers on Birthed Items have Minimum Modifier Level 59"]],
[60502,490,-484,"amu",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[28737,3176,-735,"amu",0,"Mana Modifier Level",["Mana Modifiers on Birthed Items have Minimum Modifier Level 55"]],
[28890,3015,-957,"amu",0,"Life Modifier Level",["Life Modifiers on Birthed Items have Minimum Modifier Level 55"]],
[2382,2992,136,"amu",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[13059,3007,-1923,"amu",1,"Forms Beyond Understanding",["Birthed Items have 10% chance to be Lament, Portent or Absent Amulets"]],
[18620,3241,-1677,"amu",1,"Bloodless",["10% chance for Birthing to not consume Hiveblood"]],
[12401,2641,-2297,"amu",1,"Jewel of the Lords",["of Xoph: +(4-5)% to Fire Spell Critical Hit Chance (5% chance)","Tul's: Gain (10-20)% of Physical Damage as Extra Cold Damage (5% chance)","Uul-Netol's: Inflict Anaemia on Hit, increasing additional Life Loss from Corrupted Blood by (2-3)% (5% chance)","of Esh: Sealed Skills have +1 to maximum Seals (5% chance)"],1,"Tul's"],
[47370,2291,-2315,"amu",1,"Spells Forbidden",["Birthed Items cannot have Caster Modifiers"]],
[3992,1026,-1474,"amu",0,"Strength Modifier Level",["Strength Modifiers on Birthed Items have Minimum Modifier Level 60"]],
[5434,1449,-1719,"amu",0,"Dexterity Modifier Level",["Dexterity Modifiers on Birthed Items have Minimum Modifier Level 60"]],
[49991,1167,-1718,"amu",0,"Intelligence Modifier Level",["Intelligence Modifiers on Birthed Items have Minimum Modifier Level 60"]],
[20527,268,-706,"amu",0,"Cold Resistance Modifier Level",["Cold Resistance Modifiers on Birthed Items have Minimum Modifier Level 60"]],
[30304,490,-798,"amu",0,"Lightning Resistance Modifier Level",["Lightning Resistance Modifiers on Birthed Items have Minimum Modifier Level 60"]],
[54932,187,-403,"amu",0,"Fire Resistance Modifier Level",["Fire Resistance Modifiers on Birthed Items have Minimum Modifier Level 60"]],
[64529,409,-181,"amu",1,"Imbue the Body",["Birthed Items always have a Fire Resistance Modifier","Birthed Items always have a Cold Resistance Modifier","Birthed Items always have a Lightning Resistance Modifier"],0,"Fire Resistance"],
[8172,3263,-20,"amu",0,"Armour Modifier Level",["Armour Modifiers on Birthed Items have Minimum Modifier Level 60"]],
[36574,3295,217,"amu",0,"Evasion Modifier Level",["Evasion Modifiers on Birthed Items have Minimum Modifier Level 60"]],
[52264,3149,407,"amu",0,"Energy Shield Modifier Level",["Energy Shield Modifiers on Birthed Items have Minimum Modifier Level 60"]],
[59192,2836,407,"amu",1,"Evolved Hide",["Birthed Items always have an Armour Modifier","Birthed Items always have an Evasion Modifier","Birthed Items always have an Energy Shield Modifier"],0,"Armour"],
[5147,3164,-2195,"amu",0,"Increased Portent Amulet Chance",["Birthed Items have 100% increased chance to be Portent Amulets"]],
[22497,3310,-2005,"amu",0,"Increased Absent Amulet Chance",["Birthed Items have 100% increased chance to be Absent Amulets"]],
[59363,2926,-2227,"amu",0,"Increased Lament Amulet Chance",["Birthed Items have 100% increased chance to be Lament Amulets"]],
[57610,1808,3040,"bel",2,"Belt Womb",[]],
[9827,1945,2738,"bel",0,"Modifier Level",["Birthed Items have Minimum Modifier Level 20"]],
[5985,2236,2186,"bel",0,"Modifier Values",["Modifiers on Birthed Items roll their values an additional 2 times, keeping the highest value"]],
[21219,1358,2461,"bel",1,"Stench of Carrion",["Birthed Items can roll additional Minion-related Modifiers"]],
[41571,2523,2390,"bel",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[43113,2633,2923,"bel",1,"Imperfect Sacrifice",["Birthed Items can roll additional Caster-related Modifiers"]],
[8977,2097,1883,"bel",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[33779,2453,1750,"bel",0,"Modifier Level",["Birthed Items have Minimum Modifier Level 30"]],
[18466,1071,2118,"bel",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[21232,2886,2418,"bel",1,"Surprise Spark",["Birthed Items have 10% chance to be Forking Belts"]],
[54712,2824,2131,"bel",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[3728,3120,2897,"bel",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[12075,2014,1556,"bel",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[59852,1797,1751,"bel",1,"Unfeeling",["Birthed Items cannot have Fire Modifiers","Birthed Items cannot have Cold Modifiers","Birthed Items cannot have Lightning Modifiers"],1,"Cold"],
[12757,2699,1574,"bel",0,"Charm Modifier Level",["Charm Modifiers on Birthed Items have Minimum Modifier Level 40"]],
[37112,2367,1515,"bel",0,"Resource Modifier Level",["Life and Mana Modifiers on Birthed Items have Minimum Modifier Level 40"]],
[55654,2538,1515,"bel",0,"Flask Modifier Level",["Flask Modifiers on Birthed Items have Minimum Modifier Level 40"]],
[62172,2206,1574,"bel",0,"Resistance Modifier Level",["Resistance Modifiers on Birthed Items have Minimum Modifier Level 40"]],
[54034,1065,1677,"bel",1,"Necrosis",["Birthed Items always have a Minion Modifier"]],
[16174,3048,1669,"bel",0,"Modifier Values",["Modifiers on Birthed Items roll their values an additional 2 times, keeping the highest value"]],
[28198,2795,1799,"bel",1,"Unexpected Finesse",["Birthed Items have 10% chance to be Invoking Belts"]],
[22146,3484,2736,"bel",1,"Sorcerer's Scar",["Birthed Items always have a Caster Modifier"]],
[6569,2073,1276,"bel",0,"Modifier Values",["Modifiers on Birthed Items roll their values an additional 2 times, keeping the highest value"]],
[42537,1823,1336,"bel",1,"Hollow Wailing",["Birthed Items always have an empty Prefix Modifier","Birthed Items always have an empty Suffix Modifier"],0,"Prefix"],
[15128,1311,1235,"bel",0,"Minion Modifier Values",["Minion Modifiers on Birthed Items roll their values an additional 2 times, keeping the highest value"]],
[44601,924,1396,"bel",0,"Minion Modifier Level",["Minion Modifiers on Birthed Items have Minimum Modifier Level 35"]],
[166,2991,1259,"bel",1,"Twisted Pursuit",["Birthed Items have 5% chance to be Stalking Belts"]],
[24083,3359,1345,"bel",1,"Muscular Amalgamation",["Birthed Items have 10% chance to be Sinew Belts"]],
[8806,3498,2464,"bel",0,"Caster Modifier Values",["Caster Modifiers on Birthed Items roll their values an additional 2 times, keeping the highest value"]],
[31687,3864,2525,"bel",0,"Caster Modifier Level",["Caster Modifiers on Birthed Items have Minimum Modifier Level 35"]],
[13596,2072,979,"bel",1,"Husk",["Birthed Items cannot have Life Modifiers","Birthed Items cannot have Mana Modifiers"],1,"Mana"],
[20486,2345,1167,"bel",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[50320,1423,773,"bel",1,"Beyond Death",["of Unending: (35-50)% chance to gain Archon of Undeath when you create an Offering (5% chance)","Underling's: 5% of Damage from Hits is taken from your Spectres' Life before you (5% chance)"],0,"of Unending"],
[63647,1562,1029,"bel",1,"Wrapped in Dread",["Birthed Items always have two Minion Modifiers"]],
[695,1106,895,"bel",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[20578,804,1125,"bel",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[6682,3596,2044,"bel",1,"Branded With Hexes",["Birthed Items always have two Caster Modifiers"]],
[17213,3361,2217,"bel",1,"Arcane Possession",["of Exertion: (40-50)% increased Archon Buff duration (5% chance)","Unshackling: (20-39)% increased effect of Archon Buffs on you (5% chance)"],1,"Unshackling"],
[32440,4108,2141,"bel",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[55154,4160,2478,"bel",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[59650,2558,927,"bel",1,"Severed Veins",["Birthed Items cannot have Flask Modifiers","Birthed Items cannot have Charm Modifiers"],1,"Charm"],
[24412,1030,501,"bel",1,"Strength of the Crypt",["Instructor's: (7-12)% increased Minion Damage per different Command Skill used in the past 15 seconds (5% chance)","Monstrous: Your Minions are Gigantic if they have Revived Recently (5% chance)","of Scattering: Minions have +(50-100)% Surpassing chance to fire an additional Projectile (5% chance)"],2,"of Scattering"],
[58373,1315,470,"bel",0,"Minion Prefix Modifier Level",["Minion Prefix Modifiers on Birthed Items have Minimum Modifier Level 50"]],
[15635,829,737,"bel",0,"Minion Suffix Modifier Level",["Minion Suffix Modifiers on Birthed Items have Minimum Modifier Level 50"]],
[51925,581,829,"bel",1,"Shepherd's Touch",["of Coherence: (7-10)% increased Reservation Efficiency of Minion Skills (5% chance)","of Ravaging: Minions' Strikes have Melee Splash (5% chance)","of Binding: (35-49)% increased Minion Duration (5% chance)"],1,"of Ravaging"],
[43032,4243,1915,"bel",0,"Caster Prefix Modifier Level",["Caster Prefix Modifiers on Birthed Items have Minimum Modifier Level 50"]],
[59284,3926,1868,"bel",1,"Extract the Elements",["Erupting: (41-59)% increased Fire Damage if you've collected a Fire Infusion in the past 8 seconds (5% chance)","Energising: (41-59)% increased Lightning Damage if you've collected a Lightning Infusion in the past 8 seconds (5% chance)","Glacial: (41-59)% increased Cold Damage if you've collected a Cold Infusion in the past 8 seconds (5% chance)"],1,"Energising"],
[37980,4632,2467,"bel",0,"Caster Suffix Modifier Level",["Caster Suffix Modifiers on Birthed Items have Minimum Modifier Level 50"]],
[57467,4349,2270,"bel",1,"Abberant Power",["of Expectation: Sealed Skills have (21-35)% increased Seal gain frequency (5% chance)","of Imbuing: (30-40)% increased Magnitude of Elemental Ailments you inflict with Spells (5% chance)"],1,"of Imbuing"],
[37651,-1704,3076,"rin",2,"Ring Womb",[]],
[64869,-1747,2770,"rin",0,"Modifier Level",["Birthed Items have Minimum Modifier Level 20"]],
[27815,-2235,3063,"rin",1,"Hand in the Grave",["Birthed Items can roll additional Minion-related Modifiers"]],
[38276,-1292,2770,"rin",1,"First Working",["Birthed Items can roll additional Caster-related Modifiers"]],
[56198,-1895,1993,"rin",1,"Otherworldly Clutch",["Birthed Items have 10% chance to be Breach Rings"]],
[60382,-2187,2194,"rin",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[7193,-2702,3101,"rin",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[10176,-807,2657,"rin",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[14050,-2049,1513,"rin",0,"Modifier Level",["Birthed Items have Minimum Modifier Level 30"]],
[18569,-1619,1871,"rin",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[18694,-2388,1600,"rin",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[640,-2498,1995,"rin",0,"Modifier Values",["Modifiers on Birthed Items roll their values an additional 2 times, keeping the highest value"]],
[25475,-2553,2267,"rin",1,"Sever Inexperience",["Birthed Items cannot have Strength Modifiers","Birthed Items cannot have Dexterity Modifiers","Birthed Items cannot have Intelligence Modifiers"],2,"Intelligence"],
[52005,-3035,2956,"rin",1,"Corpse's Clutch",["Birthed Items always have a Minion Modifier"]],
[19440,-548,2308,"rin",1,"Natural Weaving",["Birthed Items always have a Caster Modifier"]],
[5299,-2091,1176,"rin",0,"Damage Modifier Level",["Damage Modifiers on Birthed Items have Minimum Modifier Level 40"]],
[26951,-2337,1242,"rin",0,"Resistance Modifier Level",["Resistance Modifiers on Birthed Items have Minimum Modifier Level 40"]],
[45978,-1713,1352,"rin",0,"Attribute Modifier Level",["Attribute Modifiers on Birthed Items have Minimum Modifier Level 40"]],
[60021,-1882,1222,"rin",0,"Resource Modifier Level",["Life and Mana Modifiers on Birthed Items have Minimum Modifier Level 40"]],
[7883,-1533,1393,"rin",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[19095,-1305,1846,"rin",1,"Engorged",["Birthed Items have 10% chance to be Vitalic Rings","Birthed Items have 10% chance to be Mnemonic Rings"],0,"Vitalic Rings"],
[46997,-2848,1272,"rin",1,"Whimpering Echos",["Birthed Items always have an empty Prefix Modifier","Birthed Items always have an empty Suffix Modifier"],0,"Prefix"],
[53276,-2564,1074,"rin",1,"Refined Grip",["Birthed Breach Rings have 5% chance to instead Birth as a Refined Breach Ring"]],
[2945,-2878,1927,"rin",1,"Elude the Storm",["Birthed Items cannot have Fire Modifiers","Birthed Items cannot have Cold Modifiers","Birthed Items cannot have Lightning Modifiers"],1,"Cold"],
[50244,-2733,1651,"rin",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[41099,-2993,2713,"rin",0,"Minion Modifier Values",["Minion Modifiers on Birthed Items roll their values an additional 2 times, keeping the highest value"]],
[49827,-3469,2841,"rin",0,"Minion Modifier Level",["Minion Modifiers on Birthed Items have Minimum Modifier Level 35"]],
[54771,-496,1988,"rin",0,"Caster Modifier Level",["Caster Modifiers on Birthed Items have Minimum Modifier Level 35"]],
[10469,-1634,1042,"rin",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[23849,-1245,1158,"rin",1,"Beaten to a Pulp",["Birthed Items have 10% chance to be Kinetic Rings","Birthed Items have 10% chance to be Oneiric Rings"],0,"Kinetic Rings"],
[39819,-3135,1508,"rin",1,"Selective Sustenance",["Birthed Items cannot have Life Modifiers","Birthed Items cannot have Mana Modifiers"],1,"Mana"],
[8102,-3256,2497,"rin",1,"Legion from Beyond: Multitudes",["5% crafted: Temporary Minion Skills have +1 to Limit of Minions summoned"]],
[39388,-3001,2373,"rin",1,"Buried Alive",["Birthed Items always have two Minion Modifiers"]],
[31951,-3759,2674,"rin",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[56389,-3556,2517,"rin",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[57713,-4131,2841,"rin",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[23276,-289,1388,"rin",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[38828,-113,1530,"rin",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[50564,-737,1690,"rin",0,"Additional Item Chance",["10% Surpassing chance to Birth an additional Item"]],
[58137,9,1911,"rin",0,"Caster Modifier Values",["Caster Modifiers on Birthed Items roll their values an additional 2 times, keeping the highest value"]],
[58168,-1393,814,"rin",1,"Prime Appendages",["Birthed Items have 5% chance to be Biostatic Rings","Birthed Items have 5% chance to be Grasping Rings"],0,"Biostatic Rings"],
[12073,-4069,2561,"rin",0,"Minion Speed Modifier Level",["Minion speed Modifiers on Birthed Items have Minimum Modifier Level 60"]],
[36020,-3995,2355,"rin",1,"Disciplined Pets",["of Punctuality: Minions have (20-30)% increased Skill Speed with Command Skills (5% chance)","of Invigoration: Minions have (21-29)% increased Cooldown Recovery Rate (5% chance)"],1,"of Invigoration"],
[43915,-3454,2148,"rin",1,"Augmented Effigies",["Sacrificial: Offering Skills have (16-23)% increased Buff effect (5% chance)","of the Cabal: (40-50)% Surpassing Chance to gain a Puppet Master stack whenever you use a Command Skill (5% chance)"],1,"of the Cabal"],
[54333,-3749,2241,"rin",0,"Minion Damage Modifier Level",["Minion damage Modifiers on Birthed Items have Minimum Modifier Level 60"]],
[35504,-4533,2654,"rin",0,"Minion Resistance Modifier Level",["Minion Resistance Modifiers on Birthed Items have Minimum Modifier Level 60"]],
[44042,-4371,2482,"rin",1,"Under Their Skin",["Scratching: Minions Break Armour equal to (2-4)% of Physical damage dealt (5% chance)","Contaminating: Minions have (35-45)% increased Magnitude of Damaging Ailments (5% chance)"],0,"Scratching"],
[4849,-530,1045,"rin",1,"Unrestrained",["of Amplification: +1 to maximum number of Elemental Infusions (5% chance)","of Drenching: (25-35)% increased Exposure Effect (5% chance)"],0,"of Amplification"],
[53283,-291,968,"rin",0,"Caster Critical Modifier Level",["Caster Critical Modifiers on Birthed Items have Minimum Modifier Level 60"]],
[1919,251,1080,"rin",1,"Beyond the Body",["Burdensome: (8-12)% of Damage is taken from Mana before Life (5% chance)","of Vastness: Invocated skills have (25-35)% increased Maximum Energy (5% chance)"],0,"Burdensome"],
[62344,-82,1086,"rin",0,"Caster Speed Modifier Level",["Caster speed Modifiers on Birthed Items have Minimum Modifier Level 60"]],
[17011,-638,1332,"rin",0,"Caster Prefix Modifier Level",["Caster Prefix Modifiers on Birthed Items have Minimum Modifier Level 50"]],
[31021,-895,1291,"rin",1,"Master of One",["Storm Chaser's: Gain (8-12)% of Damage as Extra Lightning Damage with Spells (5% chance)","Fire Breather's: Gain (8-12)% of Damage as Extra Fire Damage with Spells (5% chance)","Tempest Rider's: Gain (8-12)% of Damage as Extra Cold Damage with Spells (5% chance)"],0,"Storm Chaser's"],
[12716,411,1755,"rin",1,"Overtaken by Power",["Birthed Items always have two Caster Modifiers"]],
[59772,220,1509,"rin",1,"Morbid Magic",["Soul Stealer's: Spells Gain (8-12)% of Damage as extra Chaos Damage (5% chance)","of Lancing: (20-30)% increased Magnitude of Impales inflicted with Spells (5% chance)"],0,"Soul Stealer's"]
];
const EDGES = [[166,16174],[640,2945],[640,50244],[640,60382],[695,24412],[695,44601],[695,58373],[1919,38828],[2149,16590],[2149,42016],[2382,8172],[2382,36574],[2382,52264],[2382,59192],[2382,62622],[2792,60535],[3012,37985],[3029,20840],[3273,21508],[3273,22634],[3273,62720],[3728,22146],[3728,43113],[3992,21806],[4849,23276],[4903,6671],[4903,26554],[4903,54630],[4903,62720],[5147,13059],[5299,14050],[5434,21806],[5485,9487],[5485,19732],[5485,47679],[5985,8977],[5985,9827],[5985,33779],[6569,12075],[6569,13596],[6569,20486],[6671,21001],[6671,60535],[6682,8806],[7193,27815],[7193,52005],[7811,24503],[7883,10469],[7883,18569],[7883,23849],[8102,41099],[8280,21000],[8280,23188],[8280,26189],[8280,34992],[8280,49971],[8289,9079],[8289,32459],[8289,45356],[8289,50934],[8504,16590],[8685,26554],[8806,17213],[8806,22146],[8893,38476],[8893,51227],[8977,12075],[8977,59852],[9079,49941],[9827,21219],[9827,41571],[9827,43113],[9827,57610],[9875,50934],[10176,19440],[10176,38276],[10469,58168],[11051,21000],[11189,64041],[12073,31951],[12075,42537],[12330,24503],[12401,19732],[12716,58137],[12757,33779],[13059,17897],[13059,22497],[13059,59363],[14050,26951],[14050,45978],[14050,56198],[14050,60021],[14644,17630],[15128,50320],[15128,54034],[15128,63647],[15542,37729],[15542,50063],[15635,20578],[16174,24083],[16174,54712],[16419,17630],[16419,21243],[16419,45356],[16419,53271],[16590,42866],[16614,55945],[17011,50564],[17630,26595],[17897,18620],[17897,32630],[18466,21219],[18466,54034],[18569,19095],[18569,56198],[18694,46997],[18694,53276],[18694,56198],[19440,54771],[19732,47370],[19984,22007],[19984,50063],[20108,26554],[20326,37698],[20326,42380],[20326,46925],[20326,60535],[20486,59650],[20527,60502],[20578,44601],[20578,51925],[20840,48498],[20840,49941],[20878,22634],[21000,50063],[21000,61017],[21001,42380],[21001,50063],[21232,41571],[21243,54372],[21243,57997],[21508,35724],[21508,52113],[21806,42989],[21806,49991],[22007,50194],[22146,31687],[22316,22854],[22316,51219],[22316,62365],[22634,37369],[22854,30078],[22854,64886],[23188,59626],[23276,53283],[23276,54771],[24503,32630],[24503,50934],[24777,54630],[25475,60382],[26189,43407],[26595,28737],[26595,28890],[26600,61017],[27260,37369],[27815,64869],[28198,54712],[29469,30078],[29672,39465],[29672,51963],[29672,60502],[30203,34789],[30304,60502],[31021,50564],[31687,32440],[31687,55154],[31951,36020],[31951,49827],[32440,43032],[32440,59284],[32630,50246],[33695,46331],[33779,37112],[33779,55654],[33779,62172],[34789,42866],[34789,61017],[34992,38137],[35090,52907],[35504,57713],[36123,37729],[36123,46331],[36123,53625],[36855,37369],[37651,64869],[37729,52907],[37980,55154],[37985,42989],[37985,49941],[38276,64869],[38476,49971],[38828,54771],[38828,62344],[39388,41099],[39819,50244],[40692,47679],[41099,52005],[41478,52113],[41571,54712],[42380,48654],[42866,56902],[43915,56389],[44042,57713],[44601,54034],[45210,59271],[46331,62683],[47679,50934],[49827,52005],[49827,56389],[49827,57713],[49941,51963],[49971,64886],[50564,54771],[51227,54649],[51650,53625],[52907,55945],[53271,62622],[53625,65313],[54333,56389],[54630,64041],[54771,58137],[54932,60502],[55154,57467],[55945,57576],[56198,64869],[58137,59772],[59271,64886],[60382,64869],[60502,64529]];
const ANODES = [
[5477,-3492,-282,"atl",3,"Breach start",["Start of the Breach branch"]],
[1686,-3144,-615,"atl",0,"Wombgift Quantity",["5% increased Wombgifts found"]],
[18365,-3891,-417,"atl",0,"Hiveblood Quantity",["5% increased Hiveblood found"]],
[25547,-3129,-351,"atl",0,"Hiveblood Quantity",["5% increased Hiveblood found"]],
[29987,-3558,-592,"atl",0,"Wombgift Quantity",["5% increased Wombgifts found"]],
[48183,-3175,-902,"atl",1,"Frantic Invasion",["100% increased chance for Vruun"]],
[4871,-3938,-724,"atl",2,"Breeding Program",["Lavish Wombgifts","Ornate Wombgifts","Banded Wombgifts","Signet Wombgifts"],0,"Lavish Wombgifts"],
[21252,-2829,-527,"atl",1,"Diverse Control",["2 extra Genesis points in every womb"]],
[63540,-3447,-878,"atl",1,"Swelling Hives",["Breach Hives have 1 extra wave"]],
[13553,-2893,-1368,"atl",0,"Hiveblood Quantity",["5% increased Hiveblood found"]],
[56019,-3223,-1181,"atl",0,"Hiveblood Quantity",["5% increased Hiveblood found"]],
[24392,-3793,-975,"atl",0,"Wombgift Quantity",["5% increased Wombgifts found"]],
[28090,-3991,-944,"atl",0,"Wombgift Quantity",["5% increased Wombgifts found"]],
[28372,-4148,-789,"atl",0,"Wombgift Quantity",["5% increased Wombgifts found"]],
[12042,-2942,-735,"atl",0,"Wombgift Quantity",["5% increased Wombgifts found"]],
[12119,-2586,-892,"atl",0,"Wombgift Quantity",["5% increased Wombgifts found"]],
[4050,-3433,-1127,"atl",0,"Hiveblood Quantity",["5% increased Hiveblood found"]],
[17695,-3564,-1209,"atl",0,"Hiveblood Quantity",["5% increased Hiveblood found"]],
[52868,-2965,-1729,"atl",1,"Flesh Flower",["Lets the Head of Vruun drop"]],
[16962,-3111,-1428,"atl",1,"Study the Chains",["Vruun drops 50% more lineage supports"]],
[63809,-3860,-1198,"atl",1,"Reality Wound",["Breaches take 10 more seconds to collapse"]],
[53394,-4142,-1161,"atl",1,"Moment of Risk",["Wombgifts have a 5% chance per map modifier to be one level higher; Unstable Breaches spawn 2 extra Rares"]],
[36793,-4257,-962,"atl",1,"Essence Transference",["Essences near Breaches have a 20% chance to become an Essence of the Breach"]],
[53248,-2843,-973,"atl",1,"Exquisite Design",["5 extra points in the Amulet womb"]],
[29245,-2597,-1200,"atl",1,"Growing Wealth",["5 extra points in the Currency womb"]],
[24869,-3363,-1434,"atl",1,"Provoke the Swarm",["More skills that summon enemies in Hives"]],
[7110,-3632,-1452,"atl",1,"Reactive Hiveseeding",["10% chance to add a Hive to a nearby map"]],
[52664,-3914,-1459,"atl",0,"Hiveblood Quantity",["5% increased Hiveblood found"]],
[24877,-4176,-1394,"atl",0,"Hiveblood Quantity",["5% increased Hiveblood found"]],
[2691,-3523,-1622,"atl",0,"Wombgift Quantity",["5% increased Wombgifts found"]],
[63846,-3793,-1733,"atl",2,"Tear Open the Rift",["Consume an additional Breachstone to add Modifiers to all revealed Maps","Add a Modifier to one revealed Map"],0,"All revealed maps"],
[57514,-4076,-1626,"atl",2,"Shape the Chains",["30% increased Effectiveness of Rare Breach Monsters","Breaches have 20% reduced Pack Size; 20% increased Effectiveness of Breach Monsters","Breaches have 15% increased Pack Size"],0,"Stronger Rare Breach Monsters"],
[24620,-3454,-1854,"atl",2,"Sole Purpose",["100% increased damage of skills created","50% increased number of skills created"],0,"Double damage"]
];
const AEDGES = [[1686,5477],[1686,48183],[2691,24620],[2691,24869],[4050,24869],[4050,63540],[4871,18365],[4871,24392],[4871,28090],[4871,28372],[5477,18365],[5477,25547],[5477,29987],[7110,17695],[12042,21252],[12042,53248],[12119,21252],[12119,29245],[13553,48183],[13553,52868],[16962,56019],[17695,63540],[21252,25547],[24392,63809],[24877,53394],[24877,57514],[28090,53394],[28372,36793],[29987,63540],[48183,56019],[52664,63809],[52664,63846]];
const GOALS = [
 {
  "id": "catalysts",
  "name": "Catalysts",
  "tag": "Steady profit",
  "womb": "cur",
  "gift": "Lavish",
  "lvl": "Level 65 gifts from tier 1 maps are enough",
  "atlas": "c",
  "choose": {}
 },
 {
  "id": "orbs",
  "name": "Divine and Annulment orbs",
  "tag": "Swingy",
  "womb": "cur",
  "gift": "Lavish",
  "lvl": "No published level advantage for orbs",
  "line": "For raw currency you can use straight away. Less certain than catalysts.",
  "route": [
   21000,
   50063,
   21001,
   6671,
   4903,
   62720,
   3273,
   22634,
   37369,
   36855,
   27260,
   20878,
   26554,
   8685,
   20108
  ],
  "why": [
   "The road down the middle is eight Additional Item nodes, so each birth averages 2.6 orbs before anything else.",
   "It ends at the Divine cluster (200% increased) and Rebirth (10% of births cost no Hiveblood).",
   "The last three points add 200% increased Annulment Orbs."
  ],
  "trade": "The game’s base odds for orbs are not published, so nobody can say what this earns per birth. conquestcapped found an unfocused “click for Divines” womb pays much less than a focused one. Run catalysts unless you want the gamble.",
  "atlas": "c",
  "choose": {}
 },
 {
  "id": "amulets",
  "name": "Absent amulets",
  "tag": "Jackpot",
  "womb": "amu",
  "gift": "Ornate",
  "lvl": "Level 75 or higher, for +3 skill levels",
  "line": "Mostly duds, but an Absent with Eternal Rage, Trinity or Archmage is the big sale.",
  "route": [
   8289,
   50934,
   24503,
   32630,
   17897,
   13059,
   22497,
   5147,
   18620,
   9079,
   49941,
   47679,
   5485,
   20840,
   48498
  ],
  "why": [
   "Forms Beyond Understanding is the point of the womb: 10% of births become a Lament, Portent or Absent Amulet.",
   "Increased Absent and Portent chance come next, then Bloodless and two Hiveblood reductions, so you get more tries per 100k.",
   "Suffix level 30 removes the +1 skill level rolls, leaving +2 and +3. It works for +melee levels too."
  ],
  "trade": "High variance. A guide logging 800k Hiveblood in 0.5.5 saw Absent about 5% of the time, and 1.0 made it the rarest of the three. Eternal Rage would also suit your own Rage build, so check each one against your amulet before selling.",
  "atlas": "a",
  "choose": {}
 },
 {
  "id": "belts",
  "name": "Minion belts",
  "tag": "Jackpot",
  "womb": "bel",
  "gift": "Banded",
  "lvl": "Level 65: +2 minion levels needs 64",
  "line": "Fishing for Melee Splash and +2 minion skill levels on one belt.",
  "route": [
   9827,
   21219,
   18466,
   54034,
   44601,
   20578,
   51925,
   15128,
   63647,
   15635
  ],
  "why": [
   "Necrosis guarantees one minion modifier, Wrapped in Dread guarantees two.",
   "Shepherd’s Touch set to “of Ravaging” is the only source of the crafted Melee Splash suffix, the belt that sold for 5 to 20 divines early in 0.5.5.",
   "Minion Suffix level 50 removes the +1 minion level roll (level 36), so any level roll you hit is +2 (level 64)."
  ],
  "trade": "Most belts are worth nothing. Splash was about 1 in 20 belts, and +2 levels about 1 in 200. Skip life and resistance belts, which are cheaper to buy.",
  "atlas": "j",
  "choose": {}
 },
 {
  "id": "minion-rings",
  "name": "Minion rings",
  "tag": "Jackpot",
  "womb": "rin",
  "gift": "Signet",
  "lvl": "Level 82 for the top minion damage roll",
  "line": "Two guaranteed minion modifiers, with high damage rolls.",
  "route": [
   64869,
   27815,
   7193,
   52005,
   41099,
   39388,
   49827,
   56389,
   54333,
   57713
  ],
  "why": [
   "Buried Alive guarantees two minion modifiers, the node every minion ring setup is built on.",
   "Minion Damage level 60 means a damage roll is always one of the top three tiers (22% or more).",
   "The last point adds more rings and sits next to Under Their Skin."
  ],
  "trade": "For a longer shot, drop point 9 and take Under Their Skin: set it to Scratching and 5% of rings get minions breaking armour. You lose the guaranteed high damage roll.",
  "atlas": "j",
  "choose": {}
 },
 {
  "id": "caster-rings",
  "name": "Caster rings",
  "tag": "Jackpot",
  "womb": "rin",
  "gift": "Signet",
  "lvl": "Level 45 for +1 spells, 82 for top spell damage",
  "line": "The rarest hit of all: +1 to all spell skills on a Mnemonic Ring.",
  "route": [
   64869,
   38276,
   10176,
   19440,
   54771,
   58137,
   12716,
   56198,
   18569,
   19095
  ],
  "choose": {
   "19095": [
    1,
    "Mnemonic Rings"
   ]
  },
  "why": [
   "Overtaken by Power guarantees two caster modifiers.",
   "The last three points reach Engorged. Set it to Mnemonic, and 10% of rings get that base (more maximum mana).",
   "Caster level 35 clears out the weakest tiers."
  ],
  "trade": "One guide puts the +1 spells ring at around 6 million Hiveblood on average in 0.5.5. Treat it as a side bet for a full tree, not a farm.",
  "atlas": "j"
 },
 {
  "id": "attack-rings",
  "name": "Attack rings for yourself",
  "tag": "Own gear",
  "womb": "rin",
  "gift": "Signet",
  "lvl": "As high as you can find",
  "line": "Not for profit. The best odds of a ring your own attack build can wear.",
  "route": [
   64869,
   56198,
   14050,
   5299,
   60021,
   26951,
   18569,
   7883,
   23849,
   19095
  ],
  "why": [
   "Three useful bases at once: Breach Rings (+20% maximum quality), Kinetic Rings (flat physical damage to attacks) and Vitalic Rings (more life), each a 10% chance. Set Beaten to a Pulp to Kinetic and Engorged to Vitalic.",
   "Level 40 minimums on damage, life and resistance rolls cut the junk tiers."
  ],
  "trade": "Guides agree plain damage and resistance rings are usually cheaper to buy, so use this for spare Signet Wombgifts.",
  "atlas": "j",
  "choose": {}
 }
];
const HB = [18365, 4871, 28090, 53394, 24877, 57514, 24392, 63809, 52664, 1686, 48183, 56019, 13553];
const ATLAS = { c: [25547, 21252, 12119, 29245, ...HB], a: [25547, 21252, 12042, 53248, ...HB], j: [25547, 21252, ...HB] };
const WOMB = { cur: 'Currency womb', amu: 'Amulet womb', bel: 'Belt womb', rin: 'Ring womb' };
// catalyst families, and the passive that blocks ONE catalyst from each (you choose which)
const FAM = [
  { cats: ['Reaver', 'Sibilant', 'Necrotic', 'Skittering'], h: 59626, by: 'Ignorant to Power' },
  { cats: ["Xoph's", "Tul's", "Esh's", "Chayula's", "Uul-Netol's"], h: 38137, by: 'Rejection of One' },
  { cats: ['Adaptive', 'Flesh', 'Carapace', 'Neural'], h: 43407, by: 'Forgo the Flesh' },
];
const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
// a picture beside a name, when the game has one for it (pics.js)
const art = (n, c) => (typeof pic === 'function' ? pic(n, c) : null);
const GOAL_ART = { catalysts: "Esh's Catalyst", orbs: 'Divine Orb', amulets: 'Absent Amulet', belts: 'Invoking Belt', 'minion-rings': 'Grasping Ring', 'caster-rings': 'Mnemonic Ring', 'attack-rings': 'Kinetic Ring' };
const goalBtn = (g, name) => { const b = mk('button', 'st-goal'), t = mk('span', 'st-gt', g.name), p = art(name, 'px-m'); t.append(mk('small', '', g.tag)); b.type = 'button'; b.dataset.g = g.id; if (p) b.append(p); b.append(t); return b; };
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const and = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const r5 = (n) => (n >= 20 ? Math.round(n / 5) * 5 : Math.round(n));

function readPrices() {
  const d = dash.data('cr_prices');
  let v = d.status === 'ok' ? d.data : null;
  if (Array.isArray(v)) v = v[0];
  if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) { v = null; } }
  return v && v.prices ? v : null;
}
/** The catalyst route. Blocking passives stop one catalyst each, so extra births beat them; which one to block follows the prices. */
function catalystPlan(px) {
  const P = (px && px.prices) || {};
  const route = [21000, 8280, 49971, 64886, 22854, 22316, 51219, 62365, 26189, 61017, 34789, 42866, 16590, 8504, 2149];
  const fams = FAM.map((f) => {
    const l = f.cats.map((c) => [c, P[c + ' Catalyst'] || 0]).sort((a, b) => a[1] - b[1]);
    return Object.assign({}, f, { l, low: l.every((x) => x[1] > 0) ? l[0] : null });
  });
  const all = [].concat(...fams.map((f) => f.l.map((x) => x[1]))), known = all.every((v) => v > 0);
  const ref = [].concat(...FAM.map((f) => f.cats.map((c) => P['Refined ' + c + ' Catalyst'] || 0)));
  const why = ['Points 1 to 6 are the shortest road to Complete Refinement, which turns every birth into a catalyst.',
    'Three duplicate nodes come next, then the Additional Item chain, which lifts every birth from 1.2 items to 2.4. Wild Growth adds a 10% chance of five more.'];
  let trade = 'It takes no blocking passives. Each one stops only a single catalyst out of 13, so it adds about 7% a point, where extra births add more.';
  if (known) {
    // 2.9 items a birth and three 30% chances of one more catalyst, counted per item (high) or once per birth (low)
    const avg = mean(all), rAvg = ref.every((v) => v > 0) ? mean(ref) : avg, com = 0.86 * avg + 0.14 * rAvg;
    why.push('At these prices that is roughly ' + r5(3.8 * avg) + ' to ' + r5(5.51 * avg) + ' exalted per Wombgift, against ' + r5(3 * com) + ' to ' + r5(3.36 * com) + ' for the common duplicate-and-Refined setup.');
    const p = 14 * (rAvg - avg) / avg;
    trade += ' It also skips the two Refined (jewel) catalyst nodes, which would ' + (p >= 0.5 ? 'add about ' + Math.round(p) + '%' : 'add nothing') + ' for two points today.';
  }
  trade += ' The estimate assumes each catalyst type is equally likely, because the game\u2019s odds are not published.';
  return { route, why, trade, fams, known };
}

/** A pan-and-zoom tree map, drawn like the Passives tab. */
function Stage(host, rows, links) {
  const cv = mk('canvas'), tip = mk('div', 'st-tip'), z = mk('div', 'st-zoom'), ctx = cv.getContext('2d');
  cv.tabIndex = 0; cv.setAttribute('role', 'img'); tip.hidden = true; host.append(cv, z, tip);
  const N = rows.map((r) => ({ id: r[0], x: r[1], y: r[2], w: r[3], k: r[4], name: r[5], fx: r[6], pick: r.length > 7 ? r[7] : null, say: r[8] || '' })), by = new Map(N.map((n) => [n.id, n]));
  const E = links.map((e) => [by.get(e[0]), by.get(e[1])]);
  const s = { ord: new Map(), over: {}, lit: 99, cx: 0, cy: 0, z: 0.1, w: 0, h: 0, cur: null, womb: null, part: null };
  const R = (n) => (n.k === 0 ? 10 : n.k === 1 ? 13 : 15) * Math.max(s.part ? 0.66 : 0.8, Math.min(1.3, s.z / 0.2));
  const on = (n) => (s.ord.has(n.id) && s.ord.get(n.id) <= s.lit) || (n.k === 3 && (!s.part || n.w === s.part)) || (n.k === 2 && n.w === s.womb);
  const plan = (n) => s.ord.has(n.id) || on(n);
  // a pick-one passive: [index, short label] of the option to take, and the options where the node's own text doesn't list them
  const choice = (n) => s.over[n.id] || (n.pick == null ? null : [n.pick, n.say]);
  const called = (n) => { const c = s.ord.has(n.id) && choice(n); return c ? n.name + ': ' + c[1] : n.name; };
  let raf = 0;
  const draw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); };
  window.addEventListener('poe2-look', draw);
  function fit(list) {
    if (!s.w || !list.length) return;
    const X = list.map((n) => n.x), Y = list.map((n) => n.y), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y);
    const px = s.w < 520 ? 34 : 70;
    s.z = Math.min((s.w - 2 * px) / Math.max(b - a, 300), (s.h - 124) / Math.max(d - c, 300), s.part ? 0.62 : 0.5);
    s.cx = (a + b) / 2; s.cy = (c + d) / 2 - 15 / s.z; draw();
  }
  const route = () => fit(N.filter(s.part ? (n) => n.w === s.part : plan));
  function zoom(f, x = s.w / 2, y = s.h / 2) {
    const wx = (x - s.w / 2) / s.z + s.cx, wy = (y - s.h / 2) / s.z + s.cy;
    s.z = Math.max(0.03, Math.min(1.4, s.z * f)); s.cx = wx - (x - s.w / 2) / s.z; s.cy = wy - (y - s.h / 2) / s.z; draw();
  }
  for (const [t, l, f] of [['+', 'Zoom in', () => zoom(1.4)], ['\u2212', 'Zoom out', () => zoom(1 / 1.4)], ['Route', 'Fit the route', () => { s.cur = null; route(); }], ['All', 'Show the whole tree', () => { s.cur = null; fit(N); }]]) {
    const b = mk('button', 'tm-zb', t); b.type = 'button'; b.setAttribute('aria-label', l); b.addEventListener('click', f); z.append(b);
  }
  function paint() {
    const { w, h } = s; if (!w) return;
    const KEY = getComputedStyle(host).getPropertyValue('--acc').trim() || 'light-dark(#007753, #34d399)';
    const d = Math.min(2, devicePixelRatio || 1); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h);
    for (const n of N) { n.sx = (n.x - s.cx) * s.z + w / 2; n.sy = (n.y - s.cy) * s.z + h / 2; }
    const line = (f, c, lw) => { ctx.strokeStyle = tone(c); ctx.lineWidth = lw; ctx.beginPath(); for (const [a, b] of E) if (f(a, b)) { ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); } ctx.stroke(); };
    ctx.lineCap = 'round'; const took = (a, b) => !s.part && on(a) && on(b);
    line((a, b) => !took(a, b), s.part ? 'light-dark(#d2d0d3, #41403d)' : 'light-dark(#d9d7da, #373633)', 1.4); line(took, 'light-dark(#666168, #a39e92)', 3.2);
    const dia = (x, y, r) => { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); };
    for (const n of N) {
      const r = R(n), o = on(n), p = s.ord.has(n.id);
      if (n.k >= 2) dia(n.sx, n.sy, r * 1.3); else { ctx.beginPath(); ctx.arc(n.sx, n.sy, o || p ? r : r * 0.62, 0, 7); }
      ctx.fillStyle = tone(o ? (n.k === 1 || (n.k === 2 && p) ? KEY : 'light-dark(#666168, #a39e92)') : p ? 'light-dark(#fdfbf8, #151413)' : n.k ? 'light-dark(#b2adb4, #4c4b48)' : 'light-dark(#cccacd, #353431)'); ctx.fill();
      if (p && !o) { ctx.strokeStyle = tone('light-dark(#88838a, #7d7a72)'); ctx.lineWidth = 1.5; ctx.stroke(); }
      if (n.k === 1 && o) { ctx.strokeStyle = tone(KEY); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(n.sx, n.sy, r + 3, 0, 7); ctx.stroke(); }
      if (p) { ctx.fillStyle = tone(o ? 'light-dark(#fdfbf8, #111110)' : 'light-dark(#48444b, #b6b4ae)'); ctx.font = '700 ' + Math.round(Math.max(9, r * 1.05)) + 'px "TeX Gyre Heros", "Helvetica Neue", Helvetica, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s.ord.get(n.id), n.sx, n.sy + 0.5); }
    }
    ctx.textAlign = 'left'; ctx.lineJoin = 'round';
    const used = N.filter(plan).map((n) => { const r = R(n); return [n.sx - r, n.sy - r, n.sx + r, n.sy + r]; }).concat([[w - 210, 0, w, 54]]);
    const lab = (n, c) => {
      ctx.font = (innerWidth >= 1440 ? (n.k ? '600 14px' : '500 13px') : n.k ? '600 12.5px' : '500 11.5px') + ' "TeX Gyre Heros", "Helvetica Neue", Helvetica, Arial, sans-serif';
      const nm = called(n), tw = ctx.measureText(nm).width, r = R(n) + 7;
      for (const [x, y] of [[n.sx + r, n.sy], [n.sx - r - tw, n.sy], [n.sx - tw / 2, n.sy + r + 8], [n.sx - tw / 2, n.sy - r - 8]]) {
        const b = [x - 2, y - 8, x + tw + 2, y + 8];
        if (b[0] < 2 || b[2] > w - 2 || b[1] < 2 || b[3] > h - 2 || used.some((u) => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1])) continue;
        used.push(b); ctx.strokeStyle = tone('light-dark(#fdfbf8, #0c0c0c)'); ctx.lineWidth = 3.5; ctx.strokeText(nm, x, y); ctx.fillStyle = tone(c); ctx.fillText(nm, x, y); return;
      }
    };
    const T = N.filter(plan).sort((a, b) => b.k - a.k);
    T.filter((n) => n.k).forEach((n) => lab(n, on(n) ? 'light-dark(#272328, #f0efeb)' : 'light-dark(#666168, #9c9991)')); T.filter((n) => !n.k).forEach((n) => lab(n, 'light-dark(#48444b, #b6b4ae)'));
    if (s.z > (s.part ? 0.3 : 0.1)) N.filter((n) => n.k === 1 && !plan(n)).forEach((n) => lab(n, 'light-dark(#726d74, #868279)'));
    if (s.cur) { ctx.strokeStyle = tone('light-dark(#130f14, #fff)'); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.cur.sx, s.cur.sy, R(s.cur) + 6, 0, 7); ctx.stroke(); }
    const n = s.cur; if (!n) { tip.hidden = true; return; }
    // the answer first: is it on the route, and which option to select; then what it does
    const pk = choice(n), i = s.ord.get(n.id), kids = [mk('b', '', n.name)];
    if (!s.part && n.k !== 3 && !(n.k === 2 && n.w === s.womb)) kids.push(mk('div', i ? 'st-on' : 'st-one', i ? 'Take this: point ' + i + ' of ' + s.ord.size : 'Not on this route'));
    if (pk) {
      const opts = pk[2] || n.fx, full = opts[pk[0]] || pk[1], rest = opts.filter((t, k) => k !== pk[0]);
      kids.push(mk('div', 'st-sel', (i || s.part ? 'Select: ' : 'If you take it, select: ') + pk[1]));
      if (full.toLowerCase() !== pk[1].toLowerCase()) kids.push(mk('div', '', full));
      kids.push(mk('div', 'st-one', 'Other options: ' + rest.join(' \u00b7 ')));
      if (pk[2]) kids.push(...n.fx.filter((t) => t && !/:$/.test(t)).map((t) => mk('div', 'st-one', t)));
    } else kids.push(...n.fx.map((t) => mk('div', '', t)));
    tip.replaceChildren(...kids); tip.hidden = false;
    const tw = tip.offsetWidth, th = tip.offsetHeight; tip.style.left = Math.max(4, Math.min(w - tw - 4, n.sx - 30)) + 'px';
    let t = n.sy + 22; if (t + th > h - 4) t = n.sy - th - 22; tip.style.top = Math.max(4, Math.min(h - th - 4, t)) + 'px';
  }
  const pick = (x, y) => { let b = null, m = 1e9; for (const n of N) { const q = Math.hypot(n.sx - x, n.sy - y); if (q < R(n) + 8 && q < m) { m = q; b = n; } } return b; };
  const P = new Map(); let mv = 0;
  const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', (e) => { try { cv.setPointerCapture(e.pointerId); } catch (x) { /* synthetic */ } P.set(e.pointerId, at(e)); mv = 0; });
  cv.addEventListener('pointermove', (e) => {
    const p = at(e), o = P.get(e.pointerId);
    if (!o) { if (e.pointerType !== 'touch') { const n = pick(...p); if (n !== s.cur) { s.cur = n; draw(); } } return; }
    if (P.size === 2) { const q = [...P].find((k) => k[0] !== e.pointerId)[1]; zoom(Math.hypot(p[0] - q[0], p[1] - q[1]) / Math.max(20, Math.hypot(o[0] - q[0], o[1] - q[1])), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
    mv += Math.abs(p[0] - o[0]) + Math.abs(p[1] - o[1]); s.cx -= (p[0] - o[0]) / s.z; s.cy -= (p[1] - o[1]) / s.z; P.set(e.pointerId, p); draw();
  });
  cv.addEventListener('pointerup', (e) => { if (P.delete(e.pointerId) && mv < 6) { s.cur = pick(...at(e)); draw(); if (s.cur && api.onpick) api.onpick(s.cur.id); } });
  cv.addEventListener('pointercancel', (e) => P.delete(e.pointerId));
  cv.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch' && !P.size) { s.cur = null; draw(); } });
  if (window.wheelZoom) window.wheelZoom(host, cv, (x, y, f) => zoom(f, x, y));
  cv.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key];
    if (k) { s.cx += k[0] / s.z; s.cy += k[1] / s.z; draw(); } else if (e.key === '+' || e.key === '=') zoom(1.3); else if (e.key === '-') zoom(1 / 1.3); else return;
    e.preventDefault();
  });
  const sizer = new ResizeObserver(() => {
    const w = host.clientWidth; if (!w || w === s.w) return;
    const all = innerWidth > 860 && host.closest('#strat-choices') ? parseFloat(getComputedStyle(document.getElementById('gn')).height) || 0 : 0; s.w = w; s.h = Math.round(all ? Math.max(520, all) : Math.max(400, Math.min(Math.max(620, innerWidth >= 1440 ? innerHeight - 180 : 0), w * 0.8)));
    const d = Math.min(2, devicePixelRatio || 1); cv.width = w * d; cv.height = s.h * d; cv.style.height = s.h + 'px'; route();
  });
  sizer.observe(host);
  const api = {
    by, draw, choice, onpick: null, stop() { sizer.disconnect(); },
    set(ids, lit, womb, label, part, over) { s.part = part || null; s.over = over || {}; s.ord = new Map(ids.map((h, i) => [h, i + 1])); s.lit = lit; s.womb = womb; s.cur = null; cv.setAttribute('aria-label', label); route(); },
    lit(n) { s.lit = n; draw(); },
    choose(over) { s.over = over || {}; draw(); },
    go(id) { s.cur = by.get(id); s.cx = s.cur.x; s.cy = s.cur.y; s.z = Math.max(s.z, 0.2); draw(); if (host.getBoundingClientRect().top < 0) host.scrollIntoView({ block: 'start' }); },
  };
  return api;
}

// one view (29 Dec 2026): what to do is open, and the rest is a closed section under it. Open everything (the end of strats_maps.js) opens them all, on every Strats page
const allOpen = () => { try { return localStorage.getItem('open-all:strats') === '1'; } catch (e) { return false; } };
const fold = (title, few, body, s) => '<details class="nj-panel nj-log"' + (s ? ' data-s="' + s + '"' : '') + '><summary class="nj-log-sum"><span class="nj-log-title">' + title + '</span> <span class="nj-log-meta"' + (s ? ' data-s="' + s + '-few"' : '') + '>' + few + '</span></summary><div class="nj-pb">' + body + '</div></details>';
// a page is drawn when it is first opened, so what is open is settled then and not in the text above it
const fill = (host, html) => { host.innerHTML = html; if (allOpen()) host.querySelectorAll('details').forEach((d) => { d.open = true; }); };
const moreHead = (title) => '<div class="ov-more"><h2 class="pg-h2">' + title + '</h2><button type="button" class="ov-all st-all" aria-pressed="false">Open everything</button></div>';

const MARKUP = `
<div class="st-goals" role="group" aria-label="What to go for"></div>
<div class="st-earn st-ebar" data-s="earn"></div>
<div class="st-row">
  <div>
    <div class="st-box" data-s="tree"></div>
    <label class="st-pts">Points you have <input type="range" min="1" max="15" value="15" aria-label="Genesis points you have"><output></output></label>
    <p class="st-key"><span><i class="k"></i>Key passive</span><span><i class="r"></i>On the route</span><span><i></i>Not taken</span><span>Hover over or tap a node to see what to select</span></p>
  </div>
  <section class="nj-panel st-info"><div class="nj-pb"></div></section>
</div>
<section class="nj-panel"><h2 class="pg-h2"><i class="sy sy-rows" aria-hidden="true"></i>Take them in this order</h2><div class="nj-pb"><p class="pg-note">Press one to find it on the tree. New passives unlock as you birth items, so burn about ten cheap Wombgifts first. Respeccing is free.</p><ol class="st-ord" data-s="order"></ol></div></section>
${moreHead('More about the Genesis tree')}
${fold('Why this route', '', '<ul class="st-ul" data-s="whylist"></ul>', 'why')}
${fold('If you block catalysts', '', '<p class="pg-note" data-s="famnote"></p><div class="st-bars"></div>', 'fam')}
${fold('Breach Atlas tree that feeds it', '', '<p class="st-p" data-s="atxt"></p><div class="st-box" data-s="atlas"></div><ol class="st-ord" data-s="aorder"></ol>', 'feeds')}
${fold('Running it', 'Hiveblood stops at 100,000', `<ul class="st-ul"><li>Hiveblood stops at 100,000, so spend it before you hit the cap.</li><li>One Breach Tablet with a high Hiveblood roll is enough. Use the others for Wombgifts and extra rares. A Waystone needs six modifiers to take three tablets.</li><li>300 Breach Splinters make a Revelatory Wombgift, which births a Breachstone<span data-s="stone"></span>. That womb has no passives.</li></ul>`)}
${fold('Where this comes from', 'game files, conquestcapped, AOEAH, Guides Factory', `<p class="pg-note">Tree layout and effects are from the patch 1.0 game files. The jewellery routes rest on guides (<a href="https://conquestcapped.com/guides/path-of-exile-2/genesis-tree/" target="_blank" rel="noopener">conquestcapped</a>, <a href="https://www.aoeah.com/news/4982--poe-2-10-best-genesis-tree-builds--breach-farming-guide" target="_blank" rel="noopener">AOEAH</a>, <a href="https://guides-factory.com/guides/poe2-breach-farming-guide" target="_blank" rel="noopener">Guides Factory</a>) and on modifier levels, and most of their drop rates were logged in 0.5.5. On passives outside a route, the suggested option is a judgement call.</p>`)}`;

const KEEP = 'strats-genesis';
dash.draw('strat_genesis', {
  mount(el) {
    const host = mk('div', 'st'); fill(host, MARKUP); el.replaceChildren(host);
    const q = (s) => host.querySelector(s), S = (n) => q('[data-s="' + n + '"]');
    const S1 = Stage(S('tree'), NODES, EDGES), S2 = Stage(S('atlas'), ANODES, AEDGES);
    const rng = q('.st-pts input'), out = q('.st-pts output');
    let st = {}; try { st = JSON.parse(localStorage.getItem(KEEP)) || {}; } catch (e) { /* no storage */ }
    let id = GOALS.some((g) => g.id === st.g) ? st.g : GOALS[0].id, px = null; const pts = st.pts || {};
    const save = () => { try { localStorage.setItem(KEEP, JSON.stringify({ g: id, pts })); } catch (e) { /* no storage */ } };
    const list = (ol, stage, ids) => ol.replaceChildren(...ids.map((h, i) => {
      const n = stage.by.get(h), li = mk('li'), b = mk('button', n.k ? 'n' : ''); b.type = 'button';
      b.append(mk('em', '', i + 1), mk('b', '', n.name), mk('small', '', stage.choice(n) ? '' : n.fx.join('; ').replace(/:;/g, ':'))); const pk = stage.choice(n);
      if (pk) { const t = b.lastChild; const full = n.fx[pk[0]].split(pk[1] + ': ').pop(); t.append(mk('strong', 'st-take', 'Choose: ' + pk[1])); if (full !== pk[1]) t.append(mk('br'), document.createTextNode(full)); } b.addEventListener('click', () => stage.go(h)); li.append(b); return li;
    }));
    const lit = () => { const n = +rng.value; out.textContent = n + ' of ' + rng.max; S1.lit(n); S('order').querySelectorAll('button').forEach((b, i) => b.classList.toggle('off', i >= n)); };
    function show() {
      const c = catalystPlan(px), g0 = GOALS.find((g) => g.id === id);
      const g = id === 'catalysts' ? Object.assign({ line: 'Best default. Every birth is a catalyst, and as many of them as possible.' }, g0, c) : g0;
      const blocks = {};
      c.fams.forEach((f) => { const n = S1.by.get(f.h), i = f.low ? n.fx.findIndex((t) => t.includes(f.low[0])) : -1; if (i >= 0) blocks[f.h] = [i, f.low[0]]; });
      const max = g.route.length;
      q('.st-goals').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.g === id)));
      rng.max = max; rng.value = Math.min(max, pts[g.womb] || max);
      S1.set(g.route, +rng.value, g.womb, g.name + ' route on the ' + WOMB[g.womb] + ', ' + max + ' passives, listed in order below', null, Object.assign({}, blocks, g.choose)); list(S('order'), S1, g.route); lit();
      const dl = mk('dl', 'st-dl');
      [['Womb', WOMB[g.womb] + ', ' + max + ' points'], ['Feed it', g.gift + ' Wombgifts'], ['Gift level', g.lvl]].forEach(([a, b]) => { const dd = mk('dd', '', b), p = a === 'Feed it' ? art(g.gift + ' Wombgift', 'px-s') : null; if (p) dd.prepend(p); dl.append(mk('dt', '', a), dd); });
      S('whylist').replaceChildren(...g.why.map((t) => mk('li', '', t))); S('why-few').textContent = g.why.length + (g.why.length === 1 ? ' reason' : ' reasons');
      q('.st-info .nj-pb').replaceChildren(mk('h2', 'st-h', g.name), mk('p', 'st-p', g.line), dl, mk('h3', 'st-h3', 'Trade-offs'), mk('p', 'st-p', g.trade));
      if (window.StratsKit && window.StratsKit.earnInto) window.StratsKit.earnInto(S('earn'), 'genesis', px);   // strats_maps.js holds the figures
      S('fam').hidden = id !== 'catalysts';
      const day = px && px.fetchedAt ? new Date(px.fetchedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '';
      S('fam-few').textContent = c.known ? 'cheapest today: ' + and(c.fams.map((f) => f.low[0])) : '';
      S('famnote').textContent = 'The route above takes none of these three. If you do take one, it stops a single catalyst that you choose, so block the cheapest' + (c.known ? ' (exalted, from this dashboard\u2019s poe.ninja prices' + (day ? ', ' + day : '') + ').' : '. Prices have not loaded yet.');
      q('.st-bars').replaceChildren(...c.fams.map((f) => {
        const d = mk('div', 'st-fam'); const cats = mk('div', 'st-cats'); f.l.forEach(([x, v]) => { const c = mk('span', f.low && f.low[0] === x ? 'on' : ''), p = art(x + ' Catalyst', 'px-s'); if (p) c.append(p); c.append(x + (v ? ' ' + (v < 10 ? v.toFixed(1) : Math.round(v)) : '')); cats.append(c); }); d.append(mk('span', '', f.by), mk('b', 'st-take', f.low ? 'Choose: ' + f.low[0] : '\u2014'), cats); return d;
      }));
      S('stone').textContent = px && px.prices.Breachstone ? ' (about ' + Math.round(px.prices.Breachstone) + ' exalted)' : '';
      const five = g.womb === 'cur' ? 'Growing Wealth for 5 more Currency points' : g.womb === 'amu' ? 'Exquisite Design for 5 more Amulet points' : '';
      S('atxt').textContent = 'Start with Diverse Control for 2 more points in every womb' + (five ? ', then ' + five : '') + '. Set Breeding Program to ' + g.gift + ' Wombgifts and Shape the Chains to 30% increased Effectiveness of Rare Breach Monsters. The later points add Hiveblood, with Reality Wound for more time per Breach.';
      const at = ATLAS[g.atlas]; S('feeds-few').textContent = at.length + ' passives, for ' + g.gift + ' Wombgifts';
      S2.set(at, 99, null, 'Breach Atlas route, ' + at.length + ' passives, listed in order below', null, { 4871: [['Lavish', 'Ornate', 'Banded', 'Signet'].indexOf(g.gift), g.gift + ' Wombgifts'] }); list(S('aorder'), S2, at);
    }
    GOALS.forEach((g) => { const b = goalBtn(g, GOAL_ART[g.id]); b.addEventListener('click', () => { id = g.id; show(); save(); }); q('.st-goals').append(b); });
    rng.addEventListener('input', () => { pts[GOALS.find((g) => g.id === id).womb] = +rng.value; lit(); save(); });
    show();
    return { prices(v) { const k = v ? v.fetchedAt || 'x' : null; if (k !== (px ? px.fetchedAt || 'x' : null)) { px = v; show(); } }, repaint() { S1.draw(); S2.draw(); }, stop() { S1.stop(); S2.stop(); } };
  },
  update(el, made) { if (made) { made.prices(readPrices()); made.repaint(); } },
  unmount(el, made) { if (made) made.stop(); },
});

// the tab row, and the row of goals on a tab, scroll sideways on a phone: each fades on the side that has more
const stripView = document.getElementById('view-strats');
const stripEdge = (s) => { const left = s.scrollWidth - s.clientWidth, on = left > 4 && getComputedStyle(s).overflowX !== 'visible'; s.classList.toggle('st-more-l', on && s.scrollLeft > 4); s.classList.toggle('st-more-r', on && s.scrollLeft < left - 4); };
const stripAll = () => stripView.querySelectorAll('.st-tabs, .st-goals').forEach(stripEdge);
const stripShow = () => stripView.querySelectorAll('.st-tabs, .st-goals').forEach((s) => { const b = s.querySelector('.on, [aria-pressed="true"]'); if (!b || s.scrollWidth <= s.clientWidth) return; const r = b.getBoundingClientRect(), w = s.getBoundingClientRect(); s.scrollLeft += r.left + r.width / 2 - w.left - w.width / 2; });   // the chosen one in view
stripView.addEventListener('scroll', (e) => { if (e.target.matches && e.target.matches('.st-tabs, .st-goals')) stripEdge(e.target); }, true);
let stripWide = 0;   // the view has no width while it is hidden: this runs when it opens, turns, or a tab is drawn
if (window.ResizeObserver) new ResizeObserver(() => { const w = stripView.clientWidth; if (w && w !== stripWide) stripShow(); stripWide = w; stripAll(); }).observe(stripView);

// what strats_maps.js draws its tabs with
window.StratsKit = { mk, art, goalBtn, Stage, readPrices, fold, fill, moreHead, allOpen, strip() { stripShow(); stripAll(); } };
})();
