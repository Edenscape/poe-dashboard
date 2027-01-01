/* Drops with the call a player should get, for test_advice.py. The calls come from the owner's rules (two good mods on a fair base before a plain
   Craft, thorns and low rolls are not good, a corrupted item is only priced, a low base is flagged, all low rolls is a vendor item, Omen of Putrefaction is never the advice), not from what the advisor said that day.
   notpage: words the page may not have either. good: what the box's list of good mods has to say.
   call: the calls that are right, any of them: Craft, Gamble (Cheap gamble, Gamble, Long shot), Sell (also Check price, and Fill the slot, then sell),
   Vendor, Blank. same: drops with the same word are worth the same, so they get the same call and odds within 3 points. first: another item copied just before; the answer has to be the one it
   gets on its own. step, then: the first step, and the mod it puts on a magic item: copied again with it, the answer still has to be Craft. never: words the answer may not have. "@slug" is that type's best base, "@@slug" its second best.
   A call here is wrong? Change it here first, then the advisor. */
const it = (cls, base, mods, o = {}) => ({ text: ['Item Class: ' + cls, 'Rarity: ' + (o.rarity || 'Rare'), ...(o.rarity ? [] : ['%NAME%']), base, '--------', 'Item Level: ' + (o.ilvl || 82), ...(o.imp ? ['--------', o.imp + ' (implicit)'] : []), ...(mods.length ? ['--------', ...mods] : []), ...(o.corrupted ? ['--------', 'Corrupted'] : [])] });
const ring = (mods, o) => it('Rings', 'Iron Ring', mods, Object.assign({ imp: 'Adds 2 to 4 Physical Damage to Attacks' }, o)), body = (mods, base = '@Body_Armours_str') => it('Body Armours', base, mods);
const LIFE = '+115 to maximum Life', FIRE = '+38% to Fire Resistance', COLD = '+38% to Cold Resistance', LIGHT = '+38% to Lightning Resistance';
// a rare sword to sell with a prefix free: the cheap bone leads, and neither a lich omen nor a dearer bone does
const SUFFIXES = ['27% increased Attack Speed', '+4 to Level of all Melee Skills', '+18% to Critical Damage Bonus'];
const sword = (name, cls, base, ilvl, suf, pre = ['174% increased Physical Damage', cls[0] === 'T' ? 'Adds 45 to 72 Physical Damage' : 'Adds 30 to 48 Physical Damage'], call = ['Craft'], says = /Preserved Jawbone/) => ({ name, ...it(cls, base, pre.concat(suf), { ilvl }), call, says, never: /Ancient Jawbone|Omen of (the (Sovereign|Liege|Blackblooded)|Abyssal Echoes)/ });
module.exports = [
  // ---- good starts with room: craft
  { name: 'ring: high life, two high resistances, three slots free', ...ring([LIFE, FIRE, COLD]), call: ['Craft'] },
  { name: 'the same ring with Lightning in place of Fire', ...ring([LIFE, LIGHT, COLD]), call: ['Craft'] },
  // ---- the same ring by element read 90%, 85% and 84%, and with a low mod beside it 89%, 99% and 90% (1 Jan 2027): the likeliest plan, which the others are held against, was cut from the list or not by chance
  { name: 'ring: high life and Fire, four slots free', ...ring([LIFE, FIRE]), call: ['Craft'], same: 'one resistance' },
  { name: 'ring: high life and Cold, four slots free', ...ring([LIFE, COLD]), call: ['Craft'], same: 'one resistance' },
  { name: 'ring: high life and Lightning, four slots free', ...ring([LIFE, LIGHT]), call: ['Craft'], same: 'one resistance' },
  { name: 'ring: good life, low strength and Fire, three slots free', ...ring(['+92 to maximum Life', '+6 to Strength', FIRE]), call: ['Craft'], same: 'one resistance, low strength' },
  { name: 'ring: good life, low strength and Cold, three slots free', ...ring(['+92 to maximum Life', '+6 to Strength', COLD]), call: ['Craft'], same: 'one resistance, low strength' },
  { name: 'ring: good life, low strength and Lightning, three slots free', ...ring(['+92 to maximum Life', '+6 to Strength', LIGHT]), call: ['Craft'], same: 'one resistance, low strength' },
  // ---- the plan of the item before it led here (86% for 89%), as a magic one has no name to tell it by (1 Jan 2027)
  { name: 'ring: high life, low mana and Lightning, after a magic ring', ...ring([LIFE, '+15 to maximum Mana', LIGHT]), call: ['Craft'], first: ring([LIFE], { rarity: 'Magic' }).text },
  { name: 'ring: life, mana and two resistances, two slots free', ...ring([LIFE, '+155 to maximum Mana', FIRE, COLD]), call: ['Craft'] },
  { name: 'body armour, best base: top life, top armour, high resistance', ...body(['+230 to maximum Life', '+300 to Armour', FIRE]), call: ['Craft'] },
  { name: 'boots, best base: 30% movement speed, high life, high resistance', ...it('Boots', '@Boots_str', ['30% increased Movement Speed', '+145 to maximum Life', COLD]), call: ['Craft'] },
  { name: 'belt: high life and two high resistances', ...it('Belts', 'Heavy Belt', ['+165 to maximum Life', FIRE, COLD]), call: ['Craft'] },
  { name: 'amulet: +3 to Melee Skills and high life', ...it('Amulets', 'Stellar Amulet', ['+145 to maximum Life', '+3 to Level of all Melee Skills'], { imp: '+6 to all Attributes' }), call: ['Craft', 'Sell'] },
  // ---- nothing on them: vendor
  { name: 'ring: low mana and low strength', ...ring(['+20 to maximum Mana', '+6 to Strength']), call: ['Vendor'] },
  { name: 'ring: six low rolls, full', ...ring(['+15 to maximum Life', '+16 to maximum Mana', '+20 to Accuracy Rating', '+7% to Fire Resistance', '+6 to Strength', '+7 to Dexterity']), call: ['Vendor'] },
  { name: 'gloves: six low rolls, full', ...it('Gloves', '@Gloves_str', ['+15 to maximum Life', '+16 to maximum Mana', '+20 to Accuracy Rating', '+7% to Fire Resistance', '+8% to Cold Resistance', '+6 to Strength']), call: ['Vendor'] },
  { name: 'amulet: four low rolls, room for two', ...it('Amulets', 'Stellar Amulet', ['+15 to maximum Life', '+16 to maximum Mana', '+7% to Fire Resistance', '+6 to Strength'], { imp: '+6 to all Attributes' }), call: ['Vendor'] },
  { name: 'body armour: thorns, Stun Threshold and light requirements', ...body(['120 to 180 Physical Thorns damage', '+20 to Stun Threshold', '15% reduced Attribute Requirements']), call: ['Vendor'], never: /Thorns/ },
  { name: 'belt: top thorns alone is not a good mod', ...it('Belts', 'Heavy Belt', ['120 to 180 Physical Thorns damage', '+20 to Stun Threshold', '8% increased Charm Charges gained']), call: ['Vendor'], never: /Thorns/ },
  { name: 'boots: 10% movement speed and low life', ...it('Boots', '@Boots_str', ['10% increased Movement Speed', '+15 to maximum Life', '+7% to Fire Resistance']), call: ['Vendor'] },
  { name: 'quarterstaff: low rolls', ...it('Quarterstaves', '@Quarterstaves', ['42% increased Physical Damage', '+15 to Accuracy Rating', '15% reduced Attribute Requirements']), call: ['Vendor'] },
  { name: 'ring, corrupted: low rolls', ...ring(['+20 to maximum Mana', '+6 to Strength'], { corrupted: true }), call: ['Vendor'] },
  { name: 'white body armour, weak base', ...it('Body Armours', 'Iron Cuirass', [], { rarity: 'Normal' }), call: ['Vendor'] },
  // ---- between: never a plain Craft
  { name: 'ring: one good mod', ...ring([LIFE, '+15 to maximum Mana', '+6 to Strength']), call: ['Gamble', 'Vendor', 'Sell'] },
  { name: 'body armour, weak base, good mods', ...body(['+145 to maximum Life', FIRE, COLD], 'Iron Cuirass'), call: ['Gamble', 'Vendor', 'Sell'] },
  // ---- finished or locked: sell
  { name: 'ring: six good mods, full', ...ring([LIFE, '+155 to maximum Mana', '+320 to Accuracy Rating', FIRE, COLD, LIGHT]), call: ['Sell', 'Gamble'], never: /Exalted Orb/ },
  { name: 'ring, corrupted: life and three high resistances', ...ring([LIFE, FIRE, COLD, LIGHT], { corrupted: true }), call: ['Sell'] },
  // ---- a blank worth starting on is not junk
  { name: 'white ring, high level', ...it('Rings', 'Iron Ring', [], { rarity: 'Normal', imp: 'Adds 2 to 4 Physical Damage to Attacks' }), call: ['Blank', 'Gamble', 'Vendor'] },
  // ---- the box over the game said Vendor first on these, and the page something else (28 Dec 2026)
  { name: 'magic sword: only Stun Buildup, an essence can still make it', ...it('One Hand Swords', '@One_Hand_Swords', ['Causes 64% increased Stun Buildup'], { rarity: 'Magic' }), call: ['Gamble', 'Vendor', 'Craft'] },
  { name: 'magic ring, corrupted', ...it('Rings', 'Iron Ring of the Lion', [LIFE], { rarity: 'Magic', imp: 'Adds 2 to 4 Physical Damage to Attacks', corrupted: true }), call: ['Vendor'] },
  { name: 'white sword, weak base', ...it('Two Hand Swords', 'Corroded Longsword', [], { rarity: 'Normal' }), call: ['Vendor', 'Gamble'] },
  // ---- the lesser essence led, dearer than the Greater one and a tier worse (31 Dec 2026)
  { name: 'magic amulet: a high resistance, an essence comes next', ...it('Amulets', 'Gold Amulet', [FIRE], { rarity: 'Magic' }), call: ['Craft', 'Gamble'], never: /(^|[^r] )Essence of Opulence/ },
  { name: 'magic ring: high life, an essence comes next', ...it('Rings', 'Gold Ring', [LIFE], { rarity: 'Magic' }), call: ['Craft', 'Gamble'], never: /(^|[^r] )Essence of Opulence/ },
  // ---- desecrated sword mods that need something (31 Dec 2026): Ready Stance and Surrounded are good mods, channelling and Buried Blades suit too few builds to be
  { name: 'sword: top physical lines, one prefix left', ...it('Two Hand Swords', 'Greatsword', ['174% increased Physical Damage', 'Adds 45 to 72 Physical Damage', '27% increased Attack Speed', '+4 to Level of all Melee Skills', '+18% to Critical Damage Bonus']), call: ['Craft'], says: /Jawbone/, never: /Omen of (the (Sovereign|Liege|Blackblooded)|Abyssal Echoes)/ },   // for sale the plain bone leads (1 Jan 2027)
  { name: 'one-hand sword: top physical lines, one prefix left', ...it('One Hand Swords', '@One_Hand_Swords', ['174% increased Physical Damage', 'Adds 30 to 48 Physical Damage', '27% increased Attack Speed', '+4 to Level of all Melee Skills', '+18% to Critical Damage Bonus']), call: ['Craft'], says: /Jawbone/, never: /Omen of (the (Sovereign|Liege|Blackblooded)|Abyssal Echoes)/ },
  // ---- the same rule off the two swords above: on these the plain bone was not among the plans tried out, and a bone of 2 to 8.5 div or the lich omen led (the review of 1 Jan 2027)
  ...[['two-hand', 'Two Hand Swords', 'Balanced Longsword', 82], ['two-hand', 'Two Hand Swords', 'Balanced Longsword', 70], ['two-hand', 'Two Hand Swords', 'Ancestral Sword', 70], ['one-hand', 'One Hand Swords', 'Temporal Blade', 70]].map(([h, cls, base, ilvl]) => sword(`sword, ${h}: ${base} ${ilvl}, one prefix left`, cls, base, ilvl, SUFFIXES)),
  ...[['two-hand', 'Two Hand Swords', 'Balanced Longsword', 70], ['one-hand', 'One Hand Swords', 'Molten Shortsword', 70]].map(([h, cls, base, ilvl]) => sword(`sword, ${h}: ${base} ${ilvl}, a prefix and a suffix left`, cls, base, ilvl, SUFFIXES.slice(0, 2), undefined, ['Craft', 'Gamble', 'Sell'])),
  sword('sword, two-hand: Balanced Longsword 82, one top line and low rolls', 'Two Hand Swords', 'Balanced Longsword', 82, ['+15 to Accuracy Rating', '+7 to Strength'], ['174% increased Physical Damage'], ['Gamble', 'Sell', 'Vendor'], null),
  sword('sword, one-hand: Temporal Blade 82, two prefixes left', 'One Hand Swords', 'Temporal Blade', 82, ['+15 to Accuracy Rating', '+7 to Strength'], ['174% increased Physical Damage'], ['Gamble', 'Sell', 'Vendor'], null),
  // under the plan, the best single reroll was a Perfect Exalted Orb of 2 div, as the omen's place did not go to the plain bone
  { ...sword('sword, two-hand: Balanced Longsword 82, a top physical line and two prefixes left', 'Two Hand Swords', 'Balanced Longsword', 82, SUFFIXES, ['174% increased Physical Damage'], ['Craft', 'Gamble', 'Sell'], null), notpage: /Perfect Exalted/ },
  // flat and increased Armour read the same in the box
  { name: 'body armour: flat and increased Armour', ...body(['+300 to Armour', '101% increased Armour', '+230 to maximum Life', FIRE]), call: ['Craft', 'Sell'], good: /Flat Armour T\d', 'Armour T\d/ },
  { name: 'amulet: good mods, a suffix left', ...it('Amulets', 'Gold Amulet', [LIFE, '+50 to Spirit', '+60 to maximum Energy Shield', FIRE, '+35% to Critical Damage Bonus']), call: ['Craft', 'Sell'] },
  { name: 'sword: a Ready Stance mod and a top physical line', ...it('Two Hand Swords', 'Greatsword', ['174% increased Physical Damage', '95% increased Damage if you have used a skill from Ready Stance Recently']), call: ['Craft', 'Sell'] },
  { name: 'sword: only a Buried Blades mod', ...it('Two Hand Swords', 'Greatsword', ['95% increased Damage while at least 5 Buried Blades are in your Presence', '+7 to Strength']), call: ['Vendor'] },
  // ---- the same on other weapons, and what adds little on a physical one: accuracy (spears keep it) and elemental damage (maces, quarterstaves and talismans keep it)
  { name: 'mace: damage against Fully Broken Armour and a top physical line', ...it('Two Hand Maces', 'Ironwood Greathammer', ['174% increased Physical Damage', '95% increased Damage against Enemies with Fully Broken Armour']), call: ['Craft', 'Sell'] },
  { name: 'sword: one physical line, plain accuracy and elemental damage are not two more good mods', ...it('Two Hand Swords', 'Greatsword', ['174% increased Physical Damage', '+500 to Accuracy Rating', '130% increased Elemental Damage with Attacks']), call: ['Gamble', 'Vendor', 'Sell'] },
  { name: 'spear: a physical line and accuracy', ...it('Spears', '@Spears', ['174% increased Physical Damage', '+500 to Accuracy Rating']), call: ['Craft', 'Sell'] },
  { name: 'sword: only a channelling mod', ...it('Two Hand Swords', 'Greatsword', ['Channelling Skills deal 95% increased Damage', '+7 to Strength']), call: ['Vendor'] },
  // ---- a Greater Essence does just what the step says, and the next word was Stop and vendor it, or sell it (1 Jan 2027). then: the mod the step puts on
  { name: 'magic boots: a high resistance, then the life a Greater Essence gives', ...it('Boots', 'Drakeskin Boots', ['+22 to maximum Mana', '+36% to Cold Resistance'], { rarity: 'Magic', ilvl: 74 }), call: ['Craft'], step: /Essence of the Body/, then: '+102 to maximum Life' },
  { name: 'magic crossbow: two good mods, then the damage a Greater Essence gives', ...it('Crossbows', 'Siege Crossbow', ['Adds 97 to 122 Cold Damage', '12% increased Attack Speed'], { rarity: 'Magic', ilvl: 78 }), call: ['Craft'], step: /Essence of Electricity/, then: 'Adds 4 to 126 Lightning Damage' },
  // ---- a plain copy that fits two sets of mods says so with its call
  { name: 'dagger: a hybrid or two single mods', ...it('Daggers', '@Daggers', ['70% increased Physical Damage', '+163 to Accuracy Rating', 'Adds 1 to 5 Lightning Damage']), call: ['Craft', 'Gamble', 'Sell', 'Vendor'], says: /Ctrl\+Alt\+C/ },
];
