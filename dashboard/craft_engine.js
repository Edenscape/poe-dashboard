/* PoE2 jewellery crafting advisor engine.
 * Rules are a port of poe2brain's ModPoolEngine / ActionTransitionKernel (GPL-3.0, lifan-builds/poe2brain),
 * restricted to rings, amulets and belts. Data comes from poe2brain's synced PoE2 1.0 database.
 * Runs in Node (tests) and the browser (the published page).
 */
(function (root) {
  'use strict';

  const PREFIX = 'prefix', SUFFIX = 'suffix';

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const TIER_NAMES = {
    transmute: ['Orb of Transmutation', 'Greater Orb of Transmutation', 'Perfect Orb of Transmutation'],
    augment: ['Orb of Augmentation', 'Greater Orb of Augmentation', 'Perfect Orb of Augmentation'],
    regal: ['Regal Orb', 'Greater Regal Orb', 'Perfect Regal Orb'],
    exalt: ['Exalted Orb', 'Greater Exalted Orb', 'Perfect Exalted Orb'],
    chaos: ['Chaos Orb', 'Greater Chaos Orb', 'Perfect Chaos Orb'],
  };
  /* How a plan opens a white or magic item: the tier of its Transmutation, Augmentation and Regal, each its own, as a Perfect one can cost 10 to 200 times a
     Greater one and the three far from the same. p.to is a place in this list. The first two are tried on every route, the others on the best ones (PERFECT). */
  const OPEN = [[0, 0, 0], [1, 1, 1], [2, 2, 2], [1, 1, 2], [1, 2, 1], [1, 2, 2], [2, 1, 1], [2, 1, 2], [2, 2, 1]], PERFECT = [2, 3, 4, 5, 6, 7, 8];
  const openOrb = (kind, to) => TIER_NAMES[kind][OPEN[to || 0][['transmute', 'augment', 'regal'].indexOf(kind)]];
  /* Roll weights and what each base gives by itself: the big tables are in craft_data.js. */
  const { WEIGHT_FIX, WEIGHT_GUESS, WEIGHT_SIMILAR, BASE_IMPLICITS } = typeof module !== 'undefined' && module.exports ? require('./craft_data.js') : root.PoE2CraftData;
  /* Catalysts: which mod groups each one's quality favours (poe2brain's mod tags). Quality per use is 5% on a normal item, 2% on a
     magic one and 1% on a rare one, up to 20%. */
  const CATALYSTS = {"jewellery":{"Flesh Catalyst":["DamageTakenGainedAsLife","IncreasedLife","LifeGainedFromEnemyDeath","LifeLeech","LifeRegeneration","MaximumLifeIncreasePercent","PercentDamageGoesToMana"],"Neural Catalyst":["IncreasedMana","LightRadiusAndManaRegeneration","ManaGainedFromEnemyDeath","ManaLeech","ManaRegeneration","MaximumManaIncreasePercent","PercentDamageGoesToMana"],"Carapace Catalyst":["EnergyShieldPercent","EvasionRatingPercent","IncreasedEnergyShield","IncreasedEvasionRating","IncreasedPhysicalDamageReductionRatingPercent"],"Adaptive Catalyst":["AllAttributes","Dexterity","Intelligence","Strength"],"Reaver Catalyst":["ColdDamage","FireDamage","IncreaseSocketedGemLevel","IncreasedAccuracy","LifeLeech","LightningDamage","ManaLeech","PhysicalDamage"],"Sibilant Catalyst":["IncreaseSocketedGemLevel","IncreasedCastSpeed","SpellDamage"],"Skittering Catalyst":["IncreasedCastSpeed"],"Necrotic Catalyst":["IncreaseSocketedGemLevel"],"Xoph's Catalyst":["AllResistances","FireDamage","FireDamagePercentage","FireResistance"],"Tul's Catalyst":["AllResistances","ColdDamage","ColdDamagePercentage","ColdResistance"],"Esh's Catalyst":["AllResistances","LightningDamage","LightningDamagePercentage","LightningResistance"],"Uul-Netol's Catalyst":["LifeLeech","ManaLeech","PhysicalDamage"],"Chayula's Catalyst":["ChaosResistance","IncreasedChaosDamage"]},"jewel":{"Refined Flesh Catalyst":["CompanionLife","DamageRemovedFromManaBeforeLife","DamageTakenGainedAsLife","FlaskLifeRecovery","IncreasedTotemLife","LifeCost","LifeLeech","LifeRegenerationRate","MaximumLifeOnKillPercent","MinionLife","OfferingLife","ShadeLife"],"Refined Neural Catalyst":["DamageRemovedFromManaBeforeLife","FlaskManaRecovery","ManaGainedOnKillPercentage","ManaLeechAmount","ManaRegeneration"],"Refined Carapace Catalyst":["EnergyShieldDelay","EnergyShieldPercent","EvasionRatingPercent","FocusEnergyShield","IncreasedPhysicalDamageReductionRatingPercent","ShieldArmourIncrease"],"Refined Reaver Catalyst":["AttackDamage","BleedDuration","BleedingDamage","CrossbowDamage","CrossbowReloadSpeed","ExertedAttackDamage","IncreasedAccuracyPercent","IncreasedAttackSpeed","MaceStun","MeleeDamage","MeleeDamageIfProjectileHitRecently","MinionAttackSpeedAndCastSpeed","ProjectileDamageIfMeleeHitRecently","RageOnHit","SpearDamage","SpecificWeaponAccuracy","SpecificWeaponDamage"],"Refined Sibilant Catalyst":["BaseCurseDuration","CurseAreaOfEffect","CurseDelay","CurseEffectiveness","DamageWithTriggeredSpells","IncreasedCastSpeed","MinionAttackSpeedAndCastSpeed","WeaponCasterDamagePrefix"],"Refined Skittering Catalyst":["CrossbowReloadSpeed","CurseCastSpeed","IncreasedAttackSpeed","IncreasedCastSpeed","MinionAttackSpeedAndCastSpeed","MovementVelocity","ProjectileSpeed","SummonTotemCastSpeed","WarcrySpeed"],"Refined Necrotic Catalyst":["CompanionDamage","CompanionLife","MinionAreaOfEffect","MinionAttackSpeedAndCastSpeed","MinionChaosResistance","MinionCriticalStrikeMultiplier","MinionDamage","MinionElementalResistances","MinionLife","MinionPhysicalDamageReduction","OfferingDuration","OfferingLife"],"Refined Xoph's Catalyst":["ElementalAilmentDuration","ElementalDamagePercent","FireDamagePercentage","FireResistancePenetration","IgniteChanceIncrease","IgniteEffect","MaximumFireResist","MinionElementalResistances","SurpassingChanceFissure"],"Refined Tul's Catalyst":["ColdDamagePercentage","ColdResistancePenetration","ElementalAilmentDuration","ElementalDamagePercent","FreezeDamageIncrease","FreezeThreshold","IncreasedChillDuration","MaximumColdResist","MinionElementalResistances","QuarterstaffFreezeBuildup"],"Refined Esh's Catalyst":["ElementalAilmentDuration","ElementalDamagePercent","LightningDamagePercentage","LightningResistancePenetration","MaximumLightningResistance","MinionElementalResistances","ShockChanceIncrease","ShockDuration","ShockEffect"],"Refined Uul-Netol's Catalyst":["AdditionalMaximumImpale","BleedDuration","BleedingDamage","ImpaleEffect","ImpaleSurpassingChanceExtraction","MinionPhysicalDamageReduction","PhysicalDamagePercent","SanddiskArea","SanddiskTravelDistance","SurpassingChanceFissure"],"Refined Chayula's Catalyst":["IncreasedChaosDamage","MinionChaosResistance","PoisonDuration","WitheredEffect"]}};
  const RULES = '73b30b2e';   // which version of this file worked the odds out: written by build.py, kept with every step recorded
  const CAT_OMEN = 'Omen of Catalysing Exaltation', DBL_OMEN = 'Omen of Greater Exaltation';
  const BASE_TIERS = {"Body_Armours_dex":["Corsair Coat|Slipstrike Vest","Wyrmscale Coat|Adorned Coat|Belted Coat|Swiftstalker Coat"],"Body_Armours_dex_int":["Austere Garb|Assassin Garb|Primal Markings","Falconer's Jacket|Rambler Jacket|Umbral Garb|Sleek Jacket"],"Body_Armours_int":["Feathered Raiment|Vile Robe","Sacramental Robe|Enlightened Robe|Flowing Raiment"],"Body_Armours_str":["Warlord Cuirass|Abyssal Cuirass","Utzaal Cuirass|Ornate Plate|Conqueror Plate|Soldier Cuirass"],"Body_Armours_str_dex":["Thane Mail|Death Mail|Dastard Armour|Maji Platemail","Overclad Armour|Shrouded Mail|Tournament Mail"],"Body_Armours_str_dex_int":["Sacrificial Regalia|Grand Regalia|Grasping Mail|Runefather's Grasping Mail",""],"Body_Armours_str_int":["Seastorm Mantle|Zenith Vestments|Ornate Ringmail","Death Mantle|Ancient Mail|Conjurer Mantle|Corvus Mantle|Wolfskin Mantle"],"Boots_dex":["Drakeskin Boots","Dragonscale Boots"],"Boots_dex_int":["Daggerfoot Shoes","Quickslip Shoes"],"Boots_int":["Sekhema Sandals","Sandsworn Sandals"],"Boots_str":["Tasalian Greaves","Vaal Greaves"],"Boots_str_dex":["Blacksteel Sabatons","Fortress Sabatons"],"Boots_str_int":["Cryptic Leggings","Warlock Leggings|Apostle Leggings|Ancient Leggings|Faithful Leggings"],"Bows":["Fanatic Bow|Obliterator Bow|Gemini Bow|Warmonger Bow|Guardian Bow","Chieftain Bow|Warbow|Cavalry Bow"],"Bucklers":["Desert Buckler","Ancient Buckler"],"Claws":["Talon Claw","Piercing Claw"],"Crossbows":["Siege Crossbow|Extravagant Crossbow|Gemini Crossbow|Elegant Crossbow|Infernal Crossbow","Desolate Crossbow|Intricate Crossbow"],"Daggers":["Crescent Dagger|Ritual Dagger|Storm Dagger|Ornate Knife","Spectral Kris|Plate Piercer|Midnight Dirk|Honed Dagger"],"Flails":["Abyssal Flail","Great Flail|Tearing Flail"],"Foci":["Tasalian Focus","Sacred Focus"],"Gloves_dex":["Polished Bracers","Barbed Bracers"],"Gloves_dex_int":["Secured Wraps","Vaal Wraps|War Wraps"],"Gloves_int":["Sirenscale Gloves","Vaal Gloves"],"Gloves_str":["Massive Mitts","Vaal Mitts"],"Gloves_str_dex":["Blacksteel Gauntlets","Cultist Gauntlets"],"Gloves_str_int":["Adherent Cuffs","Gleaming Cuffs|Tethering Bands"],"Helmets_dex":["Freebooter Cap","Trapper Hood"],"Helmets_dex_int":["Grinning Mask","Soaring Mask"],"Helmets_int":["Ancestral Tiara","Kamasan Tiara"],"Helmets_str":["Imperial Greathelm","Paragon Greathelm"],"Helmets_str_dex":["Gladiatorial Helm","Champion Helm"],"Helmets_str_int":["Cryptic Crown","Divine Crown"],"One_Hand_Axes":["Dread Hatchet","Profane Cleaver|Battle Axe"],"One_Hand_Maces":["Fortified Hammer|Akoyan Club|Strife Pick|Molten Hammer|Marauding Mace","Crown Mace"],"One_Hand_Swords":["Molten Shortsword|Imperial Sword|Messer","Temporal Blade|Vampiric Sword|Machete|Kalguuran Shortsword"],"Quarterstaves":["Aegis Quarterstaff|Dreaming Quarterstaff|Bolting Quarterstaff|Razor Quarterstaff|Striking Quarterstaff","Pious Quarterstaff|Skullcrusher Quarterstaff|Lunar Quarterstaff"],"Shields_str":["Tawhoan Tower Shield","Vaal Tower Shield"],"Shields_str_dex":["Golden Targe","Soaring Targe"],"Shields_str_int":["Blacksteel Crest Shield","Vaal Crest Shield"],"Spears":["Grand Spear|Flying Spear|Akoyan Spear|Stalking Spear|Spiked Spear|Temple Spear|Striking Spear","Guardian Spear|Pronged Spear"],"Talismans":["Maji Talisman|Jade Talisman|Fungal Talisman|Thunder Talisman|Fang Talisman","Alpha Talisman|Ashbark Talisman"],"Traps":["Mechanised Trap|Voltaic Trap|Masterwork Trap|Heavy Trap|Arsonist's Trap","Hook Trap|Lethal Trap|Amphora Trap"],"Two_Hand_Axes":["Vile Greataxe|Ember Greataxe","Monument Greataxe|Ceremonial Halberd"],"Two_Hand_Maces":["Ruination Maul|Tawhoan Greatclub|Fanatic Greathammer|Massive Greathammer|Ironwood Greathammer","Sacred Maul"],"Two_Hand_Swords":["Balanced Longsword|Tyrant Blade|Khanda|Greatsword","Ancestral Sword|Holy Longsword|Ornate Longsword|Lithe Blade"]};   // local/tools/bases.py
  let IMPL_OF = null;
  // ---------- the base: is it one worth paying for? ----------
  /** tier 1 or 2, 3 = a low base, null = this kind has none (jewellery, casting weapons). Tier 1 and 2 are taken to be what buyers
   *  want. slow = pure evasion armour, less in demand than armour this league. k = how to weigh a sale. */
  function baseInfo(slug, name) {
    const n = String(name || '').replace(/^(Runeforged|Runemastered) /, ''), t = BASE_TIERS[slug], L = t && t.map(x => x.split('|').filter(Boolean));
    const tier = !L ? null : L[0].includes(n) ? 1 : L[1].includes(n) ? 2 : 3, slow = /^(Body_Armours|Boots|Gloves|Helmets)_dex$/.test(slug);
    return { name: n, tier, low: tier === 3, better: L ? L[0] : [], slow, k: (tier === 2 ? 0.9 : 1) * (slow ? 0.65 : 1) };
  }
  /** Every item type's tier 1 and tier 2 bases, for the loot filter rules (craft_app.js). slow as in baseInfo. */
  const filterBases = () => Object.keys(BASE_TIERS).map(slug => ({ slug, t1: BASE_TIERS[slug][0].split('|').filter(Boolean), t2: BASE_TIERS[slug][1].split('|').filter(Boolean), slow: /^(Body_Armours|Boots|Gloves|Helmets)_dex$/.test(slug) }));
  const implicitsOf = n => { if (!IMPL_OF) { IMPL_OF = {}; for (const t in BASE_IMPLICITS) for (const b of BASE_IMPLICITS[t].split('|')) IMPL_OF[b] = t.split('\n'); } return IMPL_OF[n] || []; };
  const catGroup = slug => (/^(Rings|Amulets)$/.test(slug) ? 'jewellery' : /^(Time-Lost_)?(Emerald|Ruby|Sapphire|Diamond)$/.test(slug) ? 'jewel' : null);
  const CAT_FAMS = {}; for (const g of Object.keys(CATALYSTS)) for (const n of Object.keys(CATALYSTS[g])) CAT_FAMS[n] = new Set(CATALYSTS[g][n]);
  for (const [n, re] of [['Sibilant Catalyst', /Spell/], ['Reaver Catalyst', /Melee|Attack/], ['Necrotic Catalyst', /Minion/]]) if (CAT_FAMS[n]) CAT_FAMS[n].lvl = re;   // a skill level mod is only boosted by the catalyst of its own kind
  const CAT_USE = /^(\d+) × (.+ Catalyst)$/;
  const OM = {
    sinExalt: 'Omen of Sinistral Exaltation', dexExalt: 'Omen of Dextral Exaltation',
    whittling: 'Omen of Whittling',
    sinErase: 'Omen of Sinistral Erasure', dexErase: 'Omen of Dextral Erasure',
    sinAnnul: 'Omen of Sinistral Annulment', dexAnnul: 'Omen of Dextral Annulment',
    light: 'Omen of Light', echoes: 'Omen of Abyssal Echoes',
    sinNecro: 'Omen of Sinistral Necromancy', dexNecro: 'Omen of Dextral Necromancy',
    sinCryst: 'Omen of Sinistral Crystallisation', dexCryst: 'Omen of Dextral Crystallisation',
  };
  const REVEAL_OP = 'Reveal at the Well of Souls';
  /** Chaos Orbs one item may take in a plan. Spamming Chaos until something lands is not a craft, so it is capped. */
  const DEFAULT_MAX_CHAOS = 2;
  const PUTRE = 'Omen of Putrefaction';
  const BOSS_OMEN = { ulaman: 'Omen of the Sovereign', amanamu: 'Omen of the Liege', kurgal: 'Omen of the Blackblooded' };

  function createEngine(DATA, PRICES) {
    // ---------- indexes ----------
    const G = {}; let MODIX = 0; let FAMN = 0; const famIdx = new Map(); const fid = f => { let i = famIdx.get(f); if (i === undefined) { i = FAMN++; famIdx.set(f, i); } return i; };
    const POOLS = ['normal', 'essence', 'perfect_essence', 'desecrated'];
    for (const slug of Object.keys(DATA.slugs)) {
      const sg = DATA.slugs[slug];
      G[slug] = { cls: sg.cls, classes: sg.classes, cat: sg.cat || null, bases: new Map(), pools: { normal: [], essence: [], perfect_essence: [], desecrated: [] }, byId: new Map(), spawnCache: new Map(), loaded: false };
    }
    for (const b of DATA.bases) {
      const g = G[b.s]; if (!g) continue; let c = b;
      // "+1 Prefix Modifier allowed / -1 Suffix Modifier allowed" (Dusk, Gloam, Penumbra, Tenebrous, Lament ... bases)
      for (const t of implicitsOf(b.n)) { const m = /^([+-]\d+) (Prefix|Suffix) Modifiers? allowed$/i.exec(t); if (!m) continue; if (c === b) c = Object.assign({}, b); const k = /prefix/i.test(m[2]) ? 'mp' : 'ms'; c[k] = Math.max(0, c[k] + Number(m[1])); }
      g.bases.set(c.n, c);
    }
    /* What a mod is worth against the ordinary tiers. The data files number tiers per group and per pool, which misleads twice:
       a group can hold different mods ("+# to Level of all Trap / Melee / Spell Skills" on amulets), and an essence's or a desecrated
       mod's own list starts at T1 however small it is (Perfect Essence of Battle: +3 on a two-hander, where the ordinary mod goes to +5).
       So every distinct mod gets its own family and tier list ("Group~wording"), and any other mod of the group counts towards one only
       as far as its lowest roll reaches: m.also = {family: tier it is as good as}. */
    const wordOf = c => c.toLowerCase().replace(/\ban additional\b/g, '1 additional').replace(/\(([+-]?[\d.]+)-([+-]?[\d.]+)\)|[+-]?\d+(?:\.\d+)?/g, '#').replace(/\+#/g, '#').replace(/\b(use|projectile)s\b/g, '$1').replace(/\s+/g, ' ').trim();
    const lowsOf = c => { const out = []; c.toLowerCase().replace(/\ban additional\b/g, '1 additional').replace(/\(([+-]?[\d.]+)-([+-]?[\d.]+)\)|[+-]?\d+(?:\.\d+)?/g, (all, a, b) => { out.push(a !== undefined ? Math.min(Math.abs(+a), Math.abs(+b)) : Math.abs(parseFloat(all))); return ''; }); return out; };
    const COVERS = [[/^# to level of all skills$/, /^# to level of all .+ skills$/], [/^# to level of all attack skills$/, /^# to level of all (melee|projectile) skills$/],
      [/^# to level of all spell skills$/, /^# to level of all \w+ spell skills$/], [/^#% to all maximum resistances$/, /^#% to all maximum elemental resistances$/]];
    const baseFam = f => String(f).split('~')[0];
    const ODD_ = {}; for (const c in DATA.odd || {}) ODD_[c] = new Set(DATA.odd[c]); const ODD = (c, id) => !!ODD_[c] && ODD_[c].has(id);   // mods where CATALYSTS and the game's own tag differ (game_data.py)
    function sortTiers(g) {
      const groups = new Map();
      for (const m of g.pools.normal) { m.w0 = wordOf(m.txt); if (!groups.has(m.fam)) groups.set(m.fam, new Map()); const W = groups.get(m.fam); if (!W.has(m.w0)) W.set(m.w0, []); W.get(m.w0).push(m); }
      const fams = [];
      for (const [grp, W] of groups) for (const [w0, L] of W) {
        const fam = W.size > 1 ? grp + '~' + w0.replace(/[^a-z]+/g, '_').replace(/^_+|_+$/g, '') : grp;
        if (W.size > 1) { const tiers = [...new Set(L.map(m => m.tier))].sort((a, b) => a - b); for (const m of L) { m.tier = tiers.indexOf(m.tier) + 1; m.fam = fam; } }
        fams.push({ fam, grp, w0, tiers: L.slice().sort((a, b) => a.tier - b.tier).map(m => ({ tier: m.tier, lows: lowsOf(m.txt) })) });
      }
      const plain = new Map(g.pools.normal.map(m => [m.id, m]));
      // a group only essences have can hold several mods too (damage gained as extra fire, cold, lightning or physical): each its own family, or none could be picked
      const only = new Map(); for (const pool of ['essence', 'perfect_essence']) for (const m of g.pools[pool]) if (!groups.has(m.fam) && !plain.has(m.id)) only.set(m.fam, (only.get(m.fam) || new Set()).add(wordOf(m.txt)));
      for (const pool of POOLS) for (const m of g.pools[pool]) {
        const own = pool !== 'normal' && plain.get(m.id);
        if (own) { m.fam = own.fam; m.tier = own.tier; m.also = own.also; continue; }   // an ordinary mod that an essence also gives
        const grps = new Set(m.fams.concat(baseFam(m.fam))), parts = [m.txt].concat(m.txt.split(/\n|;/));
        const two = /^(.*?) to (Strength|Dexterity|Intelligence) and (Strength|Dexterity|Intelligence)$/.exec(m.txt); if (two) parts.push(two[1] + ' to ' + two[2], two[1] + ' to ' + two[3]);
        const also = {}; let same = null;
        for (const f of fams) {
          // the second half of an essence's or alloy's own mod counts too (Celestial Alloy: mana, and +1 to Level of all Spell Skills)
          if (f.fam === m.fam && pool === 'normal' || !grps.has(f.grp) && !(/essence/.test(pool) && parts.length > 2)) continue;
          let best = 0;
          for (const c of parts) {
            const w = wordOf(c); if (w !== f.w0 && !COVERS.some(([a, b]) => a.test(w) && b.test(f.w0))) continue;
            const lo = lowsOf(c), hit = f.tiers.find(x => x.lows.length === lo.length && x.lows.every((v, i) => lo[i] >= v)); const tier = hit ? hit.tier : 99;
            if (!best || tier < best) best = tier;
          }
          if (best) { also[f.fam] = best; if (wordOf(m.txt) === f.w0) same = f; }
        }
        m.also = also;
        if (pool === 'normal') continue;
        if (same) { m.fam = same.fam; m.tier = also[same.fam]; }
        else if (groups.has(m.fam) || /essence/.test(pool) && only.has(m.fam) && only.get(m.fam).size > 1) m.fam = m.fam + '~' + wordOf(m.txt).replace(/[^a-z]+/g, '_').replace(/^_+|_+$/g, '');   // a different mod that only shares the group
      }
      // those new families start their own list at T1
      const extra = new Map(); for (const pool of POOLS) if (pool !== 'normal') for (const m of g.pools[pool]) if (/~/.test(m.fam) && !fams.some(f => f.fam === m.fam)) { if (!extra.has(m.fam)) extra.set(m.fam, []); extra.get(m.fam).push(m); }
      for (const L of extra.values()) { const o = [...new Set(L.map(m => m.tier))].sort((a, b) => a - b); for (const m of L) m.tier = o.indexOf(m.tier) + 1; }
    }
    /** Fill one group's mod pools (the mod rows come from g/<slug>.json, fetched lazily by the page). */
    function loadGroup(slug, json) {
      const g = G[slug]; if (!g || g.loaded) return g;
      for (const m of json.mods) {
        if (!g.pools[m.p]) continue;
        if (m.p === 'normal') { const fx = WEIGHT_FIX[slug], w = fx && fx[m.id] != null ? fx[m.id] : WEIGHT_FIX.all[m.id]; if (w != null) m.w = w; }
        m.isP = m.side === PREFIX; m.ix = ++MODIX; m.fi = fid(m.fam); m.fis = m.fams.map(fid);
        g.pools[m.p].push(m);
        if (!g.byId.has(m.id)) g.byId.set(m.id, []);
        g.byId.get(m.id).push(m);
      }
      sortTiers(g); fixForced(slug);
      // the game's list for Strikes deal Splash Damage has no last word for everything else, and read as it stands it fitted boots and amulets too
      const vialMods = (DATA.blood || []).map(b => b.sw.some(([k]) => k === 'default') ? b : Object.assign({}, b, { sw: b.sw.concat([['default', 0]]) }));
      g.pools.blood = vialMods.filter(b => [...g.bases.values()].some(x => tagEligible(b, new Set(x.tags.concat('default'))))).map(b => ({ id: b.id, p: 'blood', fam: 'Blood~' + b.id, fams: b.fams, side: SUFFIX, isP: false, tier: 1, lvl: b.lvl, w: 1, sw: b.sw, adds: [], txt: b.txt, boss: null, stats: [], also: {}, vials: b.vials, ix: ++MODIX, fi: fid('Blood~' + b.id), fis: b.fams.map(fid) }));
      for (const m of g.pools.blood) g.byId.set(m.id, [m]);
      g.loaded = true; BASIS++; delete templateIndex[slug]; g.spawnCache.clear(); if (g.baseCache) g.baseCache.clear(); g.famList = null; growFamArrays(); REVEALS.clear();
      return g;
    }
    const OPS = new Map(DATA.operators.map(o => [o.name, o]));
    // Forgemarks (from poe2brain's pool.py): replace a chosen mod, then the Reforging Bench
    // reveals a FRACTURED mod drawn from the normal pool (min mod level 1 / 35 / 50). A Bloodvial does the same to one suffix, from
    // its own pool (DATA.blood, RePoE's export): level 65 and up, one per item, and nothing fractured on it yet.
    const FORGE_TIERS = [{ label: 'Forgemark', floor: 1, maxIlvl: 64 }, { label: 'Greater Forgemark', floor: 35, maxIlvl: null }, { label: 'Perfect Forgemark', floor: 50, maxIlvl: null }];
    for (const op of OPS.values()) if (op.kind === 'forgemark') op.label = FORGE_TIERS[op.forgeTier].label;
    // Raw Bloodstone and the Preserved Cranium work on any rare jewel, Diamonds and Time-Lost ones too, and the Bloodstone at any item level (the game's text and the wiki, 31 Dec 2026).
    // poe2brain's list has the three basic jewels only, and item level 64 for the Bloodstone, so it never came up on a jewel from maps.
    for (const nm of ['Raw Bloodstone', 'Preserved Cranium']) if (OPS.has(nm)) Object.assign(OPS.get(nm), { slugs: Object.keys(DATA.slugs).filter(s => /Ruby|Emerald|Sapphire|Diamond/.test(s)), maxIlvl: null });
    // Upgrading Forgemarks (item level 35 and under): the marked mod goes up one tier and comes back fractured. poe2brain's
    // operator list has no row for them, so they are described here, on the same item types as the basic Forgemarks.
    for (const [nm, like] of [['Sanguar Resin', 'Crimson Iron'], ['Sanguar Thread', 'Scarlet Hide'], ['Sanguar Oil', 'Vermilion Gold']])
      if (!OPS.has(nm) && OPS.has(like)) OPS.set(nm, { id: nm.toLowerCase().replace(' ', '_'), name: nm, kind: 'forge_up', from: ['rare'], maxIlvl: 35, floor: 1, forced: {}, slugs: OPS.get(like).slugs });
    // Void Flux: one random fire, cold or lightning resistance becomes chaos resistance (patch 1.0: one mod, and never a second of the same kind). The tiers it
    // turns into are the wiki's and poe2db's, by the tier it was; an elemental and chaos resistance (a bone gives it) always becomes the top one. docs/crafting.md.
    const FLUX = 'Void Flux', FLUX_TIER = [0, 1, 2, 2, 3, 3, 4, 5, 6];
    // Blazing, Chilling and Crackling Flux do the same between the three elements, and keep the tier: the rolls are the same.
    const FLUXES = { [FLUX]: 'Chaos', 'Blazing Flux': 'Fire', 'Chilling Flux': 'Cold', 'Crackling Flux': 'Lightning' };
    /** What the plans take for true where the sources are thin. src/learn.js moves one when the player's own items show it is wrong. markFloor: the lowest level a bone (0: 40% of the item level, markMin)
        offers on a Mark; mark: plan with the Mark at all; fluxLock: is a fractured resistance changed ('take'), left alone ('skip'), or not known ('': no Void Flux then). */
    // lich: how many of the three offers a lich omen covers ('all', or 'one' if the player saw otherwise). forgeSide: a Forgemark's new mod stays on the side of the one it replaced.
    const RULE = { markFloor: 0, mark: true, fluxLock: 'skip', lich: 'all', forgeSide: true }, RULE0 = Object.assign({ flux: FLUX_TIER.slice() }, RULE);
    function setRules(o) {
      Object.assign(RULE, { markFloor: RULE0.markFloor, mark: RULE0.mark, fluxLock: RULE0.fluxLock, lich: RULE0.lich, forgeSide: RULE0.forgeSide }, o); delete RULE.flux; RULE0.flux.forEach((t, i) => { FLUX_TIER[i] = (o && o.flux && o.flux[i]) || t; });
      for (const s in G) delete G[s].flux; REVEALS.clear(); BASIS++;
    }
    for (const n in FLUXES) if (!OPS.has(n)) OPS.set(n, { id: n.toLowerCase().replace(' ', '_'), name: n, kind: 'flux', from: ['magic', 'rare'], maxIlvl: null, floor: 1, forced: {} });
    /** What a Flux makes of each mod of an item type: Map(mod id => the mod it becomes). op: which one, Void Flux unless given. */
    function fluxMap(slug, op) {
      op = op || FLUX; const g = G[slug]; if (g.flux && g.flux[op]) return g.flux[op];
      const M = new Map(), el = FLUXES[op], ch = el === 'Chaos', to = (re, tier, pool) => g.pools[pool || 'normal'].find(m => re.test(m.fam) && m.tier === tier), one = new RegExp(`^${el}Resistance$`), max = new RegExp(`^Maximum${el}Resist(ance)?$`), two = new RegExp(`^${el}AndChaosDamageResistance$`);
      for (const pool of POOLS) for (const m of g.pools[pool]) {
        const r = /^(Maximum)?(Fire|Cold|Lightning)(AndChaosDamage)?Resist(ance)?$/.exec(m.fam); if (!r || r[2] === el) continue;
        const c = r[1] ? to(max, m.tier) : r[3] ? (ch ? to(one, 1) : to(two, m.tier, 'desecrated')) : to(one, ch ? FLUX_TIER[m.tier] : m.tier);
        if (c) M.set(m.id, c);
      }
      if (g.loaded) (g.flux = g.flux || {})[op] = M; return M;
    }
    /** The lowest level a bone offers on a Mark: 40% of the item level (the wiki; 33 at 82), or what the player's own items showed. */
    const markMin = ilvl => RULE.markFloor || Math.ceil(0.4 * (ilvl || 82) - 1e-9);
    /** The mods on an item it could change, by index. A fractured one is left alone since patch 0.5.1 (RULE.fluxLock 'skip'). */
    function fluxable(state, op) {
      const M = fluxMap(state.slug, op), L = state.mods; if (!M.size || (!RULE.fluxLock && L.some(x => x.fr && M.has(x.m.id)))) return [];
      const out = []; for (let i = 0; i < L.length; i++) { const to = (RULE.fluxLock === 'take' || !L[i].fr) && M.get(L[i].m.id); if (to && !L.some((y, j) => j !== i && y.m.fam === to.fam)) out.push(i); } return out;
    }
    /** The target a Flux can meet, the mods that become it and which Flux: { op, t, ids, targets, fam } or null. A plan has one. Void Flux comes first while chaos resistance is
        missing, as that is the hard one to roll. The others count when one fixes a mod on the item (state), or on a goal of three mods or fewer: a fourth would make planning much slower. */
    function fluxGoal(slug, targets, state) {
      const L = []; for (const op in FLUXES) {
        const M = fluxMap(slug, op); if (!M.size) continue;
        for (const t of targets) { const ids = new Set(); for (const [id, c] of M) if (t.ids.has(c.id) && !targets.some(x => x.ids.has(id))) ids.add(id); if (ids.size) L.push({ op, t, ids, targets, fam: M.get([...ids][0]).fam }); }
      }
      const voids = L.filter(x => x.op === FLUX), ele = L.filter(x => x.op !== FLUX), open = x => !state || !targetSatisfied(state, x.t);
      return voids.find(open) || (state && ele.find(x => open(x) && fluxSure(state, x))) || (targets.length < 4 && ele.find(open)) || voids[0] || null;
    }
    /** Is a hit certain? It picks at random, so every mod it could take has to become one, and none may be wanted as it is. */
    const fluxSure = (state, fx) => { const L = fluxable(state, fx.op); return L.length > 0 && L.every(i => fx.ids.has(state.mods[i].m.id)); };
    /** Would a mod that becomes the target be of use on this item now? Not beside another resistance: the orb could take that one. */
    const fluxOpen = (state, fx) => { const M = fluxMap(state.slug, fx.op); return !targetSatisfied(state, fx.t) && !state.mods.some(x => x.m.fam === fx.fam || M.has(x.m.id)); };
    // Essence of the Abyss leaves the Mark of the Abyssal Lord, on a side picked at random of those with room (the wiki, equal odds). The next bone always takes the
    // Mark, and its hidden mod comes on the Mark's side at level 33 or more (players' tests: no figure is published). Never beside a desecrated mod: that item is stuck.
    const ABYSS = 'Essence of the Abyss', isMark = x => x.m.fams[0] === 'EssenceAbyss', markIdx = state => state.mods.findIndex(isMark);
    /** The cheapest alloy or Perfect Essence for each side its own mod can go on, to overwrite a mod with: what it adds is only filler, so never of a wanted kind. */
    function overwriters(state, targets) {
      const slug = state.slug, bad = new Set(); for (const t of targets) for (const id of t.ids) for (const m of G[slug].byId.get(id) || []) for (const f of m.fams) bad.add(f);
      const best = {}; for (const o of OPS.values()) {
        if (o.kind !== 'perfect_essence_or_alloy' || o.name === ABYSS || o.name === 'Essence of the Breach' || price(o.name) == null) continue; const F = forcedOptions(slug, o); if (F.length !== 1 || (!targets.any && F[0].fams.some(f => bad.has(f)))) continue;
        if (!best[F[0].side] || price(o.name) < price(best[F[0].side].op)) best[F[0].side] = { op: o.name, m: F[0], side: F[0].side };
      }
      return Object.values(best);
    }
    function upgradeOpFor(slug) { return [...OPS.values()].find(o => o.kind === 'forge_up' && o.slugs.includes(slug)) || null; }
    // Liquid Emotions do for a rare jewel what a Perfect Essence does for gear, but no omen steers them: the Crystallisation ones name alloys and essences only.
    const JEWEL = /^(Time-Lost_)?(Emerald|Ruby|Sapphire|Diamond)$/, isEmotion = name => (OPS.get(name) || {}).cat === 'emotion';
    // One crafted modifier per item (0.5.0): an essence, a Perfect or corrupted essence and an alloy all use the same slot, and the
    // game refuses a second one while the first is on the item. Taking that mod off (or reforging it) frees the slot.
    const isEssence = name => { const o = OPS.get(name); return !!o && (o.kind === 'regular_essence' || o.kind === 'perfect_essence_or_alloy'); };
    // Astrid's Creativity, a rune, makes that two (state.xc). It stays in its socket for good since 1.0, and an item without a free one first needs an Artificer's Orb.
    const craftedIdx = state => state.mods.findIndex(x => x.cr), crafts = state => state.mods.reduce((n, x) => n + (x.cr ? 1 : 0), 0);
    const hasCrafted = state => crafts(state) > (state.xc ? 1 : 0);
    const ASTRID = "Astrid's Creativity", SOCKET_ORB = "Artificer's Orb", canSocket = slug => FIN.armour.test(slug) || FIN.martial.test(slug) || /^(Wands|Staves)/.test(slug);
    // Serle's Triumph, a rune, makes room for one more suffix. It never leaves its socket. The item's base then has the extra slot (moreSuffix), so everything that counts slots knows.
    const SERLE = "Serle's Triumph", SUFFIXED = new WeakMap(), moreSuffix = b => { let x = SUFFIXED.get(b); if (!x) SUFFIXED.set(b, x = Object.assign({}, b, { ms: b.ms + 1, serle: true })); return x; };
    OPS.set(SERLE, { id: 'serles_triumph', name: SERLE, kind: 'rune', from: ['magic', 'rare'], maxIlvl: null, floor: 1, forced: {} });
    OPS.set(ASTRID, { id: 'astrids_creativity', name: ASTRID, kind: 'rune', from: ['magic', 'rare'], maxIlvl: null, floor: 1, forced: {} });
    /** Forgemark operators (tiers 0..2, cheapest first) that exist for a pool group. */
    function forgeOpsFor(slug) {
      return [...OPS.values()].filter(o => o.kind === 'forgemark' && o.slugs.includes(slug)).sort((a, b) => a.forgeTier - b.forgeTier);
    }
    const BONE_KIND = { Collarbone: 'Amulet, ring or belt', Jawbone: 'Weapon or quiver', Rib: 'Armour, shield or focus', Cranium: 'Jewel' };
    /** Desecration bones usable on a pool group, Preserved first. */
    function bonesFor(slug) {
      const rank = { Preserved: 0, Ancient: 1, Gnawed: 2 };
      return [...OPS.values()].filter(o => o.kind === 'desecration_bone' && o.slugs && o.slugs.includes(slug)).sort((a, b) => rank[a.name.split(' ')[0]] - rank[b.name.split(' ')[0]]);
    }
    function defaultBone(slug) { const b = bonesFor(slug)[0]; return b ? b.name : null; }
    /** Does a boss-targeting omen (Sovereign / Liege / Blackblooded) work on this pool group? */
    function bossOmenOk(bossKey, slug) { const o = OMENS.get(BOSS_OMEN[bossKey]); return !!o && (!o.slugs || o.slugs.includes(slug)); }
    const OMENS = new Map(DATA.omens.map(o => [o.name, o]));
    for (const o of OMENS.values()) if (o.boss && o.slugs && !o.slugs.includes('Quivers')) o.slugs = o.slugs.concat('Quivers');   // it goes by the bone, and a Jawbone does quivers too (the wiki)
    const priceTable = PRICES.prices;
    const DIV = PRICES.divine_ex;

    function price(name) { const v = priceTable[name]; return (v === undefined || v === null) ? null : v; }
    let BASIS = 0;   // goes up when a price, the mod data or a rule changes: an adaptive plan worked out before that is not used again (smartFrom.smart)
    function setPrice(name, v) { v = (v === null || v === undefined || isNaN(v)) ? null : v; if (priceTable[name] !== v) BASIS++; priceTable[name] = v; }

    // ---------- pool rules (port of pool.py) ----------
    function tagEligible(mod, tagSet) {
      if (!mod.sw.length) return true;
      for (const [tag, w] of mod.sw) {
        if (tagSet.has(tag)) {
          if (tag === 'default') return w > 0 || mod.w > 0;
          return w > 0;
        }
      }
      return true;
    }
    function effectiveTags(state) {
      const s = new Set(state.base.tags);
      for (const x of state.mods) for (const t of x.m.adds) s.add(t);
      s.add('default');
      return s;
    }
    function tagKeyOf(state) {
      let extra = null;
      for (const x of state.mods) { const ad = x.m.adds; if (ad.length) { extra = extra || []; for (const t of ad) if (extra.indexOf(t) < 0) extra.push(t); } }
      if (!extra) return state.base.n;
      extra.sort(); return state.base.n + '+' + extra.join(',');
    }
    function spawnPool(state, pool, tagKey, boss) {
      const g = G[state.slug];
      const key = state.ilvl + '|' + pool + '|' + tagKey + '|' + (boss || '');
      let hit = g.spawnCache.get(key);
      if (hit) return hit;
      const tagSet = effectiveTags(state);
      hit = g.pools[pool].filter(m =>
        m.lvl <= state.ilvl && (boss == null || m.boss === boss) && tagEligible(m, tagSet));
      g.spawnCache.set(key, hit);
      return hit;
    }
    function maxSlots(state, rarity) {
      const r = rarity || state.rarity;
      if (r === 'normal') return [0, 0];
      if (r === 'magic') return [1, 1];
      return [state.base.mp, state.base.ms];
    }
    function counts(state) {
      let p = 0; const L = state.mods; for (let i = 0; i < L.length; i++) if (L[i].m.isP) p++;
      return [p, L.length - p];
    }
    function blockedFamilies(state) {
      const b = new Set();
      for (const x of state.mods) for (const f of x.m.fams) b.add(f);
      return b;
    }
    const EMPTY_POOL = { mods: [], ws: [], total: 0 };
    let stampN = 0; let blkStamp = new Int32Array(FAMN + 8), fmStamp = new Int32Array(FAMN + 8), fmVal = new Int16Array(FAMN + 8);
    /** Groups load lazily, so the per-family scratch arrays grow with the family count. */
    function growFamArrays() {
      if (blkStamp.length >= FAMN + 8) return;
      const n = FAMN + 64; blkStamp = new Int32Array(n); fmStamp = new Int32Array(n); fmVal = new Int16Array(n);
    }
    // scratch buffers: eligiblePool/pickEl fill these without allocating
    const SCR_N = 2048; const scrM = new Array(SCR_N).fill(null), scrW = new Float64Array(SCR_N);
    let scrCount = 0, scrTotal = 0;
    function fillScratch(state, o, noBlock) {
      if (!noBlock && fillFromBase(state, o)) return;
      fillScratchRaw(state, o, noBlock);
    }
    /** The same list as the full build, taken from the cached unblocked list minus the families already on the item. */
    function fillFromBase(state, o) {
      const r0 = o.rarity || state.rarity, side = o.side || null;
      let mp, ms; if (r0 === 'normal') { mp = 0; ms = 0; } else if (r0 === 'magic') { mp = 1; ms = 1; } else { mp = state.base.mp; ms = state.base.ms; }
      let pc = 0, sc = 0; for (let i = 0; i < state.mods.length; i++) { if (state.mods[i].m.isP) pc++; else sc++; }
      let openP = pc < mp, openS = sc < ms;
      if (side === PREFIX) openS = false; else if (side === SUFFIX) openP = false;
      if (!openP && !openS) { scrCount = 0; scrTotal = 0; return true; }
      const e = baseList(state, o, openP, openS);
      const stamp = ++stampN; let hybHit = false;
      for (let j = 0; j < state.mods.length; j++) { const fs = state.mods[j].m.fis; for (let i = 0; i < fs.length; i++) { blkStamp[fs[i]] = stamp; if (e.hyb.has(fs[i])) hybHit = true; } }
      if (hybHit && (o.floor || 1) > 1) return false;
      const em = e.mods, ew = e.ws; let n = 0, total = 0;
      for (let k = 0; k < e.n; k++) {
        const m = em[k], fs = m.fis; let bl = false;
        for (let i = 0; i < fs.length; i++) if (blkStamp[fs[i]] === stamp) { bl = true; break; }
        if (bl) continue;
        scrM[n] = m; scrW[n] = ew[k]; total += ew[k]; n++;
      }
      scrCount = n; scrTotal = total;
      return true;
    }
    function fillScratchRaw(state, o, noBlock) {
      const source = o.source || 'normal', side = o.side || null, floor = o.floor || 1, boss = o.boss || null;
      const r = o.rarity || state.rarity;
      let mp, ms; if (r === 'normal') { mp = 0; ms = 0; } else if (r === 'magic') { mp = 1; ms = 1; } else { mp = state.base.mp; ms = state.base.ms; }
      let pc = 0, sc = 0; for (let i = 0; i < state.mods.length; i++) { if (state.mods[i].m.isP) pc++; else sc++; }
      let openP = pc < mp, openS = sc < ms;
      if (side === PREFIX) openS = false; else if (side === SUFFIX) openP = false;
      scrCount = 0; scrTotal = 0;
      if (!openP && !openS) return;
      const stamp = ++stampN;
      if (!noBlock) for (let j = 0; j < state.mods.length; j++) { const fs = state.mods[j].m.fis; for (let i = 0; i < fs.length; i++) blkStamp[fs[i]] = stamp; }
      const tk = tagKeyOf(state);
      const nPools = source === 'desecrated_combined' ? 2 : 1;
      let n = 0;
      for (let pi = 0; pi < nPools; pi++) {
        const pname = nPools === 2 ? (pi === 0 ? 'normal' : 'desecrated') : source;
        const sp = spawnPool(state, pname, tk, boss);
        for (let k = 0; k < sp.length; k++) {
          const m = sp[k];
          if (m.isP) { if (!openP) continue; } else if (!openS) continue;
          const fs = m.fis; let bl = false;
          for (let i = 0; i < fs.length; i++) if (blkStamp[fs[i]] === stamp) { bl = true; break; }
          if (bl) continue;
          let w = m.w;
          if (boss != null && pname === 'desecrated') w = 1000;
          if (w <= 0) continue;
          if (o.cat && m.fams.some(f => o.cat.has(f) && (!o.cat.lvl || f !== 'IncreaseSocketedGemLevel' || o.cat.lvl.test(m.txt)))) w *= o.cat.mul || 5;   // 5 at 20% quality (catAt)
          scrM[n] = m; scrW[n] = w; n++;
        }
      }
      if (floor > 1) {
        const st2 = ++stampN;
        for (let i = 0; i < n; i++) { const m = scrM[i]; if (fmStamp[m.fi] !== st2 || m.lvl > fmVal[m.fi]) { fmStamp[m.fi] = st2; fmVal[m.fi] = m.lvl; } }
        let k = 0;
        for (let i = 0; i < n; i++) {
          const m = scrM[i], fm = fmVal[m.fi];
          if ((fm >= floor && m.lvl >= floor) || (fm < floor && m.lvl === fm)) { scrM[k] = m; scrW[k] = scrW[i]; k++; }
        }
        n = k;
      }
      let total = 0; for (let i = 0; i < n; i++) total += scrW[i];
      scrCount = n; scrTotal = total;
    }
    /** returns {mods:[], ws:[], total} (fresh arrays) */
    function eligiblePool(state, o) {
      fillScratch(state, o || {});
      const mods = new Array(scrCount), ws = new Array(scrCount);
      for (let i = 0; i < scrCount; i++) { mods[i] = scrM[i]; ws[i] = scrW[i]; }
      return { mods, ws, total: scrTotal };
    }
    /** The same list, kept: simulations come back to the same few items thousands of times. Shared, so never changed by who asks.
        cum: running totals for drawing. One list per base list and set of families taken. */
    const keyN = new Int32Array(64), keyOfN = n => {
      for (let i = 1; i < n; i++) { const v = keyN[i]; let j = i - 1; while (j >= 0 && keyN[j] > v) { keyN[j + 1] = keyN[j]; j--; } keyN[j + 1] = v; }
      for (let i = n; i < 8; i++) keyN[i] = 0;   // one short string at once is much quicker than eight joined
      let k = String.fromCharCode(keyN[0], keyN[1], keyN[2], keyN[3], keyN[4], keyN[5], keyN[6], keyN[7]); for (let i = 8; i < n; i++) k += String.fromCharCode(keyN[i]); return k;
    };
    const NO_OPTS = {};
    function poolOf(state, o) {
      o = o || NO_OPTS; const r0 = o.rarity || state.rarity, side = o.side || null;
      let mp, ms; if (r0 === 'normal') { mp = 0; ms = 0; } else if (r0 === 'magic') { mp = 1; ms = 1; } else { mp = state.base.mp; ms = state.base.ms; }
      let pc = 0, sc = 0, n = 0; for (let i = 0; i < state.mods.length; i++) { const m = state.mods[i].m; if (m.isP) pc++; else sc++; for (let j = 0; j < m.fis.length && n < 64; j++) keyN[n++] = m.fis[j] + 1; }
      let openP = pc < mp, openS = sc < ms; if (side === PREFIX) openS = false; else if (side === SUFFIX) openP = false;
      if (!openP && !openS) return EMPTY_POOL;
      const key = keyOfN(n), e = baseList(state, o, openP, openS), kept = e.kept || (e.kept = new Map()); let p = kept.get(key); if (p) return p;
      p = eligiblePool(state, o); let t = 0; p.cum = new Float64Array(p.mods.length); for (let i = 0; i < p.cum.length; i++) { t += p.ws[i]; p.cum[i] = t; }
      if (kept.size > 1500) kept.clear(); kept.set(key, p); return p;
    }
    /** How much of a list's weight is on these mods. The answer is kept with the list, by set. */
    function hitWeight(p, ids) {
      if (!ids || !p.mods.length) return 0; const H = p.hits || (p.hits = new WeakMap()); let w = H.get(ids);
      if (w === undefined) { w = 0; for (let k = 0; k < p.mods.length; k++) if (ids.has(p.mods[k].id)) w += p.ws[k]; H.set(ids, w); }
      return w;
    }
    /** The item in a few letters, for remembering what it is worth: its rarity and mods in any order, and how well each known one rolled. */
    const wordN = new Map(), codeOf = t => { let v = wordN.get(t); if (!v) { v = wordN.size + 1; wordN.set(t, v); } return v; }, rollN = new WeakMap();
    function itemKey(st) {
      let n = 0; for (const x of st.mods) { let v = 0; if (x.m && x.at == null) v = x.m.vk || (x.m.vk = codeOf(x.m.id)); else if (x.m) { v = rollN.get(x); if (!v) rollN.set(x, v = codeOf(x.m.id + '@' + x.at.toFixed(2))); } keyN[n++] = v; }
      return st.rarity + (st.base.serle ? 's' : '') + (st.lvl4 ? '4' : '') + (st.sealed ? 'c' : '') + (st.en ? st.en.map(x => x.i + (x.up ? 'u' : '')).join('.') + '|' : '') + (st.xc ? 'x' : '') + keyOfN(n);
    }
    /** weighted draw straight from the eligible pool, no allocation */
    // Simulations draw millions of times from states that differ only in the families taken. The unblocked list
    // depends on few inputs, so it is built once; a draw that lands on a taken family is drawn again, which gives exactly
    // the same odds as drawing from the list without those families. Two cases fall back to the full list: a floor with
    // a taken family that shares a mod with another (the floor then depends on what is taken), and a list mostly taken.
    const catIds = new WeakMap(); let catN = 0;
    const catId = c => { if (!c) return 0; let v = catIds.get(c); if (!v) { v = ++catN; catIds.set(c, v); } return v; };
    const SRC_ID = { normal: 0, essence: 1, perfect_essence: 2, desecrated: 3, desecrated_combined: 4 };
    const bossIds = new Map(); const bossId = b => { if (!b) return 0; let v = bossIds.get(b); if (!v) { v = bossIds.size + 1; bossIds.set(b, v); } return v & 15; };
    function baseList(state, o, openP, openS) {
      const g = G[state.slug], floor = o.floor || 1;
      // a number key (no strings built per draw): item level, pool, boss, floor, open sides, catalyst
      const code = ((((state.ilvl * 8 + (SRC_ID[o.source || 'normal'] ?? 7)) * 16 + bossId(o.boss)) * 128 + Math.min(floor, 127)) * 4 + (openP ? 2 : 0) + (openS ? 1 : 0)) * 64 + catId(o.cat);
      const bc = g.baseCache || (g.baseCache = new Map()), tk = tagKeyOf(state);
      let byTag = bc.get(tk); if (!byTag) { byTag = new Map(); bc.set(tk, byTag); }
      let e = byTag.get(code);
      if (e) return e;
      fillScratchRaw(state, o, true);
      const n = scrCount, mods = scrM.slice(0, n), ws = scrW.slice(0, n), cum = new Float64Array(n), hyb = new Set();
      let t = 0; for (let i = 0; i < n; i++) { t += scrW[i]; cum[i] = t; if (mods[i].fis.length > 1) for (const f of mods[i].fis) hyb.add(f); }
      e = { mods, ws, cum, n, total: t, hyb };
      if (byTag.size > 5000) byTag.clear();
      byTag.set(code, e);
      return e;
    }
    function pickEl(state, o, rng) {
      const r0 = o.rarity || state.rarity, side = o.side || null;
      let mp, ms; if (r0 === 'normal') { mp = 0; ms = 0; } else if (r0 === 'magic') { mp = 1; ms = 1; } else { mp = state.base.mp; ms = state.base.ms; }
      let pc = 0, sc = 0; for (let i = 0; i < state.mods.length; i++) { if (state.mods[i].m.isP) pc++; else sc++; }
      let openP = pc < mp, openS = sc < ms;
      if (side === PREFIX) openS = false; else if (side === SUFFIX) openP = false;
      if (!openP && !openS) return null;
      const e = baseList(state, o, openP, openS);
      if (!e.total) return null;
      const stamp = ++stampN; let hybHit = false;
      for (let j = 0; j < state.mods.length; j++) { const fs = state.mods[j].m.fis; for (let i = 0; i < fs.length; i++) { blkStamp[fs[i]] = stamp; if (e.hyb.has(fs[i])) hybHit = true; } }
      if (!(hybHit && (o.floor || 1) > 1)) {
        const c = e.cum, last = e.n - 1;
        for (let tries = 0; tries < 48; tries++) {
          const r = rng() * e.total; let lo = 0, hi = last;
          while (lo < hi) { const mid = (lo + hi) >> 1; if (c[mid] > r) hi = mid; else lo = mid + 1; }
          const m = e.mods[lo], fs = m.fis; let bl = false;
          for (let i = 0; i < fs.length; i++) if (blkStamp[fs[i]] === stamp) { bl = true; break; }
          if (!bl) return m;
        }
      }
      return pickFull(state, o, rng);
    }
    function pickFull(state, o, rng) {
      fillScratch(state, o);
      if (!scrTotal) return null;
      let r = rng() * scrTotal;
      for (let i = 0; i < scrCount; i++) { r -= scrW[i]; if (r < 0) return scrM[i]; }
      return scrM[scrCount - 1];
    }
    function removableIdx(state, o) {
      o = o || {};
      let idx = [];
      for (let i = 0; i < state.mods.length; i++) {
        const x = state.mods[i];
        if (x.fr) continue;
        if (o.side && x.m.side !== o.side) continue;
        if (o.onlyDesec && !x.de) continue;
        idx.push(i);
      }
      if (o.whittling && idx.length) {
        let mn = Infinity; for (const i of idx) mn = Math.min(mn, state.mods[i].m.lvl);
        idx = idx.filter(i => state.mods[i].m.lvl === mn);
      }
      return idx;
    }
    /** The side a Forgemark's new mod comes on: that of the mod it replaces, unless the player's items showed otherwise (null: either with room). */
    const markSide = x => (RULE.forgeSide ? x.m.side : null);
    /** Forgemark: any non-fractured, non-desecrated, revealed mod that is not protected (a wanted mod). */
    function forgeVictims(state, keep) {
      const out = [];
      for (let i = 0; i < state.mods.length; i++) {
        const x = state.mods[i];
        if (x.fr || x.de || isUnrevealed(x)) continue;
        if (keep && keep.has(x.m.id)) continue;
        out.push(i);
      }
      if (keep && keep.nice) { const junk = out.filter(i => !keep.nice.has(state.mods[i].m.id)); if (junk.length) return junk; }   // a nice-to-have only when nothing else can be marked
      return out;
    }
    /** What a mod is worth on this item, from the page (null: only the odds count). Set for "any good mod"; exact targets are all worth the same. */
    let modWorth = null;
    /** Best mod to replace for a reveal in hitSet: the odds, or with modWorth what lands on average less what is given up. Ties go to the lowest-level mod. */
    function forgeBest(state, floor, hitSet, keep) {
      let best = null; const W = modWorth && hitSet && hitSet.any ? modWorth : null;
      if (W) {
        for (const c of forgeChoices(state, floor, hitSet, keep)) if (c.p > 0 && (!best || c.v > best.v + 1e-12 || (Math.abs(c.v - best.v) <= 1e-12 && state.mods[c.idx].m.lvl < state.mods[best.idx].m.lvl))) best = c;
        if (best) return best;
      }
      for (const i of forgeVictims(state, keep)) {
        const sub = cloneState(state); sub.mods.splice(i, 1);
        const L = poolOf(sub, { floor, side: markSide(state.mods[i]) }), p = L.total ? hitWeight(L, hitSet) / L.total : 0;
        if (!best || p > best.p + 1e-12 || (Math.abs(p - best.p) <= 1e-12 && state.mods[i].m.lvl < state.mods[best.idx].m.lvl)) best = { idx: i, p };
      }
      return best;
    }

    /** Why a mod is the one to mark: the chance of a hit for every mod that could be marked instead, best first. up: a better roll of the
        marked mod's own group is among the hits, and it cannot land while the old one is there. */
    function forgeChoices(state, floor, hitSet, keep) {
      const L = forgeVictims(state, keep).map(i => {
        const sub = cloneState(state); sub.mods.splice(i, 1); fillScratch(sub, { floor: floor || 1, side: markSide(state.mods[i]) });
        const W = modWorth && hitSet && hitSet.any ? modWorth : null, fams = state.mods[i].m.fams || [state.mods[i].m.fam]; let hw = 0, up = 0, vw = 0;
        if (W) for (let k = 0; k < scrCount; k++) vw += scrW[k] * W(state, scrM[k]);
        for (let k = 0; k < scrCount; k++) if (hitSet && hitSet.has(scrM[k].id)) { hw += scrW[k]; if ((scrM[k].fams || [scrM[k].fam]).some(f => fams.includes(f))) up += scrW[k]; }
        const p = scrTotal ? hw / scrTotal : 0, get = W ? (scrTotal ? vw / scrTotal : 0) : p, lose = W ? W(state, state.mods[i].m, state.mods[i]) : 0;
        return { idx: i, p, up: scrTotal ? up / scrTotal : 0, get, lose, v: get - lose };
      });
      return L.sort((x, y) => y.v - x.v || y.p - x.p);
    }

    // ---------- omens ----------
    /** What Omen of Catalysing Exaltation favours on this item, and how strongly: Craft of Exile's 1 + 0.2 x quality up to 20%, and 0.12 for each point past it (7.4 times at 40%; the
        wiki has 7.5, measured). A plan brings quality to 20% at least; more than that only when the item has it already. The exact strength is not published. */
    const CAT_AT = new Map();
    function catAt(state, fl) {
      const q = fl.cat && state.quality && state.quality.name === fl.catName && !state.catUsed ? Math.min(state.quality.pct, 50) : 0; if (q <= 20) return fl.cat;
      const k = fl.catName + '|' + q; let c = CAT_AT.get(k); if (!c) { c = new Set(fl.cat); c.lvl = fl.cat.lvl; c.mul = 5 + 0.12 * (q - 20); CAT_AT.set(k, c); } return c;
    }
    const NO_FLAGS = Object.freeze(readFlags(null)), FLAGS = new Map();
    function omenFlags(names) {
      if (!names || !names.length) return NO_FLAGS; const k = names.length === 1 ? names[0] : names.join('|'); let f = FLAGS.get(k); if (!f) FLAGS.set(k, f = Object.freeze(readFlags(names))); return f;
    }
    function readFlags(names) {
      const f = { side: null, boss: null, whittling: false, light: false, echoes: false, greaterExalt: false, greaterAnnul: false };
      for (const n of names || []) {
        if (n === PUTRE) { f.putre = true; continue; }
        const cu = CAT_USE.exec(n); if (cu) { f.cat = CAT_FAMS[cu[2]] || null; f.catName = cu[2]; continue; }
        if (n === OM.sinCryst) { f.side = PREFIX; continue; }   // next Alloy / Perfect Essence removes only a prefix
        if (n === OM.dexCryst) { f.side = SUFFIX; continue; }   // ... only a suffix
        const o = OMENS.get(n); if (!o) continue;
        if (o.side) f.side = o.side;
        if (o.boss) f.boss = o.boss;
        for (const e of o.effects) {
          if (e === 'lowest_level') f.whittling = true;
          else if (e === 'desecrated_only') f.light = true;
          else if (e === 'reroll_reveal') f.echoes = true;
          else if (e === 'double') { if (o.target === 'exalt') f.greaterExalt = true; if (o.target === 'annul') f.greaterAnnul = true; }
        }
      }
      return f;
    }

    // ---------- forced mod lookup ----------
    function forcedMod(state, op, want) {
      const L = forcedOptions(state.slug, op); return (want && L.find(m => want.has(m.id))) || L[0] || null;
    }
    /** Every mod an essence or alloy can add to this item type: one, except the attribute essences, which pick at random. */
    function forcedOptions(slug, op) {
      const row = id => { const rows = G[slug].byId.get(id); return rows && (rows.find(r => r.p === 'normal') || rows[0]); };
      return ((op.choices && op.choices[slug]) || [op.forced[slug]]).map(row).filter(Boolean);
    }
    /* poe2brain's list names one mod per essence and item type. Checked on 22 Dec 2026 against poe2db and Craft of Exile, three kinds were off:
       the Enhancement essences add the defence the base has (not always Evasion and Energy Shield), the Infinite essences add an attribute that type can
       roll, at random (not always Intelligence), and Strength shields were missing from most lists. */
    function fixForced(slug) {
      const g = G[slug], ops = DATA.operators.filter(o => isEssence(o.name) && o.forced);
      if (slug === 'Shields_str' && DATA.slugs.Shields_str_int) for (const o of ops) if (!o.forced[slug] && o.forced.Shields_str_int && g.byId.has(o.forced.Shields_str_int)) o.forced[slug] = o.forced.Shields_str_int;
      for (const o of ops) {
        const id = o.forced[slug]; if (!id) continue;
        if (o.name === ABYSS) { (o.choices = o.choices || {})[slug] = ['EssenceAbyssPrefix', 'EssenceAbyssSuffix'].filter(x => g.byId.has(x)); continue; }
        if (/Essence of Enhancement$/.test(o.name) && o.kind === 'regular_essence') {
          const m = (g.byId.get(id) || [])[0], lo = m && lowsOf(m.txt), own = m && g.pools.normal.filter(x => /^DefencesPercent/.test(x.fam) && lowsOf(x.txt).join() === lo.join());
          if (own && new Set(own.map(x => x.fam)).size === 1) o.forced[slug] = own[0].id;
        } else if (/Essence of the Infinite$/.test(o.name)) {
          const L = ['Strength', 'Dexterity', 'Intelligence'].map(a => id.replace(/Strength|Dexterity|Intelligence/, a)).filter(x => o.kind === 'regular_essence' ? g.pools.normal.some(m => m.id === x) : g.byId.has(x));
          if (L.length) { (o.choices = o.choices || {})[slug] = L; o.forced[slug] = L[0]; }
        }
      }
    }
    function canApplyForced(state, forced, rarity) {
      const [mp, ms] = maxSlots(state, rarity);
      const [pc, sc] = counts(state);
      if (forced.side === PREFIX && pc >= mp) return false;
      if (forced.side === SUFFIX && sc >= ms) return false;
      const blocked = blockedFamilies(state);
      for (const f of forced.fams) if (blocked.has(f)) return false;
      return true;
    }
    /** Which mods an alloy or Perfect Essence can take off to fit its own: with that side full, only that side's; one of the same kind, only that one. */
    function givesUp(state, opName, side) {
      const all = forcedOptions(state.slug, OPS.get(opName));
      return removableIdx(state, { side }).filter(i => { const sub = cloneState(state); sub.mods.splice(i, 1); return all.some(m => canApplyForced(sub, m, 'rare')); });
    }
    function cloneState(s) { return { slug: s.slug, base: s.base, ilvl: s.ilvl, rarity: s.rarity, mods: s.mods.slice(), reveal: s.reveal, catUsed: s.catUsed, lvl4: s.lvl4, sealed: s.sealed, en: s.en, xc: s.xc, quality: s.quality, socks: s.socks }; }
    const mk = (m, extra) => (extra ? Object.assign({ m, fr: false, de: false }, extra) : { m, fr: false, de: false });

    /* The Well of Souls (31 Dec 2026). The hidden mod sits on one side, so all three offers are for that side. One of them at least is an exclusive desecrated mod where one can roll (item level 65, jewels at any
       level): one 80% of the time, two 15%, three 5%, Craft of Exile's own figures. A player's count of 563 ring reveals gave 85, 14 and 1, and none without. The rest are ordinary mods by their usual weight.
       A lich omen fills the offers with that lich's mods as far as they go and shuts the other two liches out; what is left over is ordinary (RULE.lich 'all': the wiki's page of each omen, and players' reveals.
       'one': one of his, the other two as ever). docs/crafting.md, What a bone offers. */
    const EXCL = [0.8, 0.15, 0.05];
    /** What a reveal draws from on one side of an item. */
    const offerPool = (state, side, floor) => poolOf(state, { source: 'desecrated_combined', side, floor });
    /** The side a bone's hidden mod can come on: an omen's, the one with room, or either (as likely, says Craft of Exile's simulator). */
    const boneSides = (state, side) => { if (side) return [side]; const o = openOn(state), L = [PREFIX, SUFFIX].filter(x => o[x] > 0); return L.length ? L : [PREFIX]; };
    const listOf = (p, f) => { const m = [], w = [], cum = []; let t = 0; for (let i = 0; i < p.mods.length; i++) if (f(p.mods[i])) { m.push(p.mods[i]); w.push(p.ws[i]); cum.push(t += p.ws[i]); } return { m, w, cum, t }; };
    const NO_LICH = { m: [], w: [], cum: [], t: 0 };
    /** The parts of that pool: ex the exclusive ones, no the ordinary ones, lord those of one lich. */
    function offerParts(p, boss) {
      const r = p.offer || (p.offer = { ex: listOf(p, m => m.p === 'desecrated'), no: listOf(p, m => m.p !== 'desecrated') });
      const lord = boss ? r[boss] || (r[boss] = listOf(p, m => m.p === 'desecrated' && m.boss === boss)) : null;
      return { ex: lord && !lord.m.length && RULE.lich === 'all' ? NO_LICH : r.ex, no: r.no, lord };   // none of his fits: ordinary mods only
    }
    /** How many of the three are exclusive: the chance of none, one, two and three. */
    function offerCount(q) {
      const N = q.ex.m.length, O = q.no.m.length, out = [0, 0, 0, 0]; if (!N) { out[0] = 1; return out; }
      EXCL.forEach((p, i) => { out[Math.min(3, Math.max(Math.min(i + 1, N), Math.min(3 - O, N)))] += p; }); return out;
    }
    /** The chance that n draws from a list, none put back, all miss. W: the weights of the misses, hit: the weight of all the hits. */
    function missOf(W, hit, n) {
      if (!hit || !n) return 1; let T = hit; for (const w of W) T += w; if (n === 1) return 1 - hit / T; let miss = 0;
      for (let a = 0; a < W.length; a++) { const t = T - W[a]; if (n === 2) { miss += W[a] / T * (t - hit) / t; continue; } for (let b = 0; b < W.length; b++) if (a !== b) { const r = t - W[b]; miss += W[a] / T * W[b] / t * (r - hit) / r; } }
      return miss;
    }
    /** The chance that at least one of the three offers is one of these (isHit), exactly. */
    function offerHit(p, isHit, boss, echoes) {
      if (!p.mods.length) return 0; const q = offerParts(p, boss), sum = L => L.m.reduce((a, m, i) => a + (isHit(m) ? L.w[i] : 0), 0), off = L => L.w.filter((w, i) => !isHit(L.m[i])); let miss = 0;
      if (q.lord && q.lord.m.length && RULE.lich === 'all') { const n = Math.min(3, q.lord.m.length); miss = missOf(off(q.lord), sum(q.lord), n) * missOf(off(q.no), sum(q.no), Math.min(3 - n, q.no.m.length)); }
      else {
        const K = offerCount(q), he = sum(q.ex), hn = sum(q.no), We = off(q.ex), Wn = off(q.no), lord = q.lord && q.lord.m.length ? q.lord : null;
        K.forEach((pk, k) => {
          if (!pk) return; let e = 1;
          if (k && lord) { e = 0; lord.m.forEach((m, i) => { if (!isHit(m)) { const W = We.slice(); W.splice(W.indexOf(lord.w[i]), 1); e += lord.w[i] / lord.t * missOf(W, he, k - 1); } }); } else if (k) e = missOf(We, he, k);
          miss += pk * e * missOf(Wn, hn, 3 - k);
        });
      }
      return 1 - (echoes ? miss * miss : miss);
    }
    /** Well of Souls reveal: three options, take a wanted one if offered. Echoes grants one new set. pool: offerPool of one side. */
    function desecChoose(pool, rng, want, echoes, fallback, boss) {
      const q = offerParts(pool, boss), out = [], take = L => {   // one not out yet, by weight
        for (let tries = 0; tries < 60; tries++) { const r = rng() * L.t; let lo = 0, hi = L.m.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (L.cum[mid] > r) hi = mid; else lo = mid + 1; } if (!out.includes(L.m[lo])) { out.push(L.m[lo]); return; } }
        const m = L.m.find(x => !out.includes(x)); if (m) out.push(m);
      };
      const K = offerCount(q), lord = q.lord && q.lord.m.length ? q.lord : null;
      const draw3 = () => {
        out.length = 0; if (!pool.mods.length) return [];
        if (lord && RULE.lich === 'all') { const n = Math.min(3, lord.m.length); while (out.length < n) take(lord); for (let i = 0; i < 3 - n && i < q.no.m.length; i++) take(q.no); return out.slice(); }
        let u = rng(), k = 0; while (k < 3 && u >= K[k]) u -= K[k++]; if (k && lord) take(lord); while (out.length < k) take(q.ex); for (let i = 0; i < 3 - k && i < q.no.m.length; i++) take(q.no); return out.slice();
      };
      let choices = draw3(); if (RULE.peek) RULE.peek(choices);   // a test looks at them
      const see = () => choices.find(c => want && want.has(c.id)) || (want && want.flux && choices.find(c => want.flux.has(c.id)));
      let hit = see(); if (!hit && echoes) { choices = draw3(); hit = see(); }
      if (!hit && want && want.nice) hit = choices.find(c => want.nice.has(c.id));   // no must-have on offer: a nice-to-have before a blocker
      return hit || (fallback && choices.length ? fallback(choices) : choices[0]) || null;
    }
    /** Nothing wanted was offered: the most useful, then the best blocker; one from a wanted mod's group last. */
    let USE = null; const USE_M = new Map(), useOfMod = (m, slug) => { if (!USE) return 0; const k = slug + '|' + m.id; let v = USE_M.get(k); if (v === undefined) { v = USE(m, slug); USE_M.set(k, v); } return v; };
    /** fn(mod, item type) => 0..1, how much use a mod is there. Set by the page. */
    function setUse(fn) { BASIS++; USE = fn; USE_M.clear(); REVEALS.clear(); }
    function bestBlocker(state, choices, want) {
      const L = poolOf(state), by = L.block || (L.block = new WeakMap()), who = want || NO_OPTS; let seen = by.get(who), best = null, bs = -Infinity; if (!seen) by.set(who, seen = new Map());
      for (const c of choices) {
        let s = seen.get(c);
        if (s === undefined) {
          s = 0; for (let k = 0; k < L.mods.length; k++) if (L.mods[k].fis.some(f => c.fis.includes(f))) s += want && want.has(L.mods[k].id) ? -1e9 : L.ws[k];
          s /= L.total || 1; seen.set(c, s);
        }
        s += 0.5 * useOfMod(c, state.slug);
        if (s > bs) { bs = s; best = c; }
      }
      return best;
    }
    /** The kinds bestBlocker would take from a reveal on this item, best first: [{fam, share, use}], share = how much of the next orb's pool it shuts out.
     *  A mod that is no use (thorns) is never named, however much it blocks. */
    function blockerList(state, want, o) {
      const n = cloneState(state), ri = n.mods.findIndex(isUnrevealed); if (ri >= 0) n.mods.splice(ri, 1); n.rarity = 'rare';
      const opts = eligiblePool(n, { source: 'desecrated_combined', side: (o && o.side) || null, floor: (o && o.floor) || 1 }), seen = new Map();
      const pool = eligiblePool(n, {}); if (!pool.total) return [];
      for (const c of opts.mods) {
        const key = c.fams.slice().sort().join(); if (seen.has(key) || c.fam.startsWith('__')) continue;
        let w = 0, bad = false; pool.mods.forEach((m, i) => { if (m.fams.some(f => c.fams.includes(f))) { if (want.has(m.id)) bad = true; w += pool.ws[i]; } });
        seen.set(key, { fam: c.fam, share: bad ? 0 : w / pool.total, use: useOfMod(c, state.slug) });
      }
      return [...seen.values()].filter(x => x.share >= 0.02 && (!USE || x.use > 0.05)).sort((a, b) => (b.share + 0.5 * b.use) - (a.share + 0.5 * a.use));
    }
    /** The next tier up of a modifier, even one this item level cannot roll; the same mod when it is already the best. */
    function tierUp(state, m) {
      const up = G[state.slug].pools.normal.filter(r => r.fam === m.fam && r.side === m.side && r.lvl > m.lvl).sort((a, b) => a.lvl - b.lvl);
      return up[0] || m;
    }
    // ---------- transitions (port of sample_transition) ----------
    /** returns {state, ok}. want = Set of mod ids that satisfy a target (used by desecration reveal choice). */
    function applyOp(state, opName, omenNames, rng, want, part) {
      if (opName === REVEAL_OP) {
        const ri = state.mods.findIndex(isUnrevealed);
        if (ri < 0) return { state, ok: false, why: 'nothing to reveal' };
        const fl = omenFlags(omenNames); const n = cloneState(state); const slot = n.mods.splice(ri, 1)[0].m.side;
        const cfg = n.reveal || {}; const boss = cfg.boss || null;
        const sel = desecChoose(offerPool(n, slot, cfg.floor || 1), rng, want, fl.echoes, cs => bestBlocker(n, cs, want), boss);
        if (sel) n.mods.push(mk(sel, { de: true })); return { state: n, ok: true };
      }
      const op = OPS.get(opName);
      if (!op) return { state, ok: false, why: 'unknown operator' };
      if (!op.from.includes(state.rarity)) return { state, ok: false, why: 'rarity' };
      if (op.maxIlvl != null && state.ilvl > op.maxIlvl) return { state, ok: false, why: 'ilvl cap' };
      const fl = omenFlags(omenNames);
      const floor = op.floor || 1;
      const n = cloneState(state);
      switch (op.kind) {
        case 'transmute': {
          n.rarity = 'magic';
          const m = pickEl(n, { floor }, rng);
          if (m) n.mods.push(mk(m));
          return { state: n, ok: true };
        }
        case 'augment': {
          const m = pickEl(n, { floor }, rng);
          if (!m) return { state, ok: false, why: 'no open slot' };
          n.mods.push(mk(m)); return { state: n, ok: true };
        }
        case 'alchemy': {
          n.rarity = 'rare';
          n.mods = n.mods.filter(x => x.fr);
          const [mp, ms] = maxSlots(n, 'rare'); const cnt = Math.min(op.resultMods || 4, mp + ms);
          for (let i = 0; i < cnt; i++) {
            const m = pickEl(n, { rarity: 'rare', floor: 1 }, rng);
            if (m) n.mods.push(mk(m));
          }
          return { state: n, ok: true };
        }
        case 'regal': {
          n.rarity = 'rare';
          const m = pickEl(n, { side: fl.side, floor }, rng);
          if (m) n.mods.push(mk(m));
          return { state: n, ok: true };
        }
        case 'exalt': {
          const draws = fl.greaterExalt ? 2 : 1; let any = false;
          for (let i = 0; i < draws; i++) {
            const m = pickEl(n, { side: fl.side, floor, cat: catAt(n, fl) }, rng);
            if (!m) break; n.mods.push(mk(m)); any = true;
          }
          if (fl.cat) n.catUsed = true;
          return any ? { state: n, ok: true } : { state, ok: false, why: 'no open slot' };
        }
        case 'annul': {
          const rem = removableIdx(n, { side: fl.side, onlyDesec: fl.light });
          if (!rem.length) return { state, ok: false, why: 'nothing removable' };
          if (fl.greaterAnnul && rem.length >= 2) {
            const a = rem.splice(Math.floor(rng() * rem.length), 1)[0];
            const b = rem[Math.floor(rng() * rem.length)];
            n.mods = n.mods.filter((_, i) => i !== a && i !== b);
          } else {
            const a = rem[Math.floor(rng() * rem.length)];
            n.mods.splice(a, 1);
          }
          return { state: n, ok: true };
        }
        case 'chaos': {
          const rem = removableIdx(n, { side: fl.side, whittling: fl.whittling });
          if (!rem.length) return { state, ok: false, why: 'nothing removable' };
          n.mods.splice(rem[Math.floor(rng() * rem.length)], 1);
          const m = pickEl(n, { floor }, rng);
          if (m) n.mods.push(mk(m));
          return { state: n, ok: true };
        }
        case 'regular_essence': {
          if (hasCrafted(state)) return { state, ok: false, why: 'already has an essence or alloy modifier' };
          const can = forcedOptions(n.slug, op).filter(m => canApplyForced(n, m, 'rare')), forced = can.length > 1 ? can[Math.floor(rng() * can.length)] : can[0];
          if (!forced || !canApplyForced(n, forced, 'rare')) return { state, ok: false, why: 'cannot apply forced mod' };
          n.rarity = 'rare'; n.mods.push(mk(forced, { cr: true })); return { state: n, ok: true };
        }
        case 'perfect_essence_or_alloy': {
          if (hasCrafted(state)) return { state, ok: false, why: 'already has an essence or alloy modifier' };
          if (op.name === ABYSS) {   // what goes is picked first, then the Mark's side
            if (!RULE.mark) return { state, ok: false, why: 'the Mark does not work as planned' };
            if (n.mods.some(x => x.de)) return { state, ok: false, why: 'the Mark cannot go beside a desecrated modifier' };
            const rem = removableIdx(n, { side: fl.side }); if (!rem.length) return { state, ok: false, why: 'nothing removable' }; n.mods.splice(rem[Math.floor(rng() * rem.length)], 1);
            const L = forcedOptions(n.slug, op).filter(m => canApplyForced(n, m, 'rare')); if (!L.length) return { state, ok: false, why: 'not for this base' };
            n.mods.push(mk(L[Math.floor(rng() * L.length)], { cr: true })); return { state: n, ok: true };
          }
          const goes = m => removableIdx(n, { side: fl.side }).filter(i => {
            const sub = cloneState(n); sub.mods.splice(i, 1); return canApplyForced(sub, m, 'rare');
          });
          let all = forcedOptions(n.slug, op); if (all.length > 1) all = all.filter(m => goes(m).length);   // one of the mods that can go on
          const forced = all.length > 1 ? all[Math.floor(rng() * all.length)] : all[0]; if (!forced) return { state, ok: false, why: 'not for this base' };
          const rem = goes(forced);
          if (!rem.length) return { state, ok: false, why: 'forced mod cannot fit' };
          n.mods.splice(rem[Math.floor(rng() * rem.length)], 1);
          n.mods.push(mk(forced, { cr: true, fr: op.name === 'Essence of the Breach' })); return { state: n, ok: true };
        }
        case 'rune': {
          if (!canSocket(n.slug)) return { state, ok: false, why: 'it has no socket' };
          if (op.name === SERLE) { if (n.base.serle) return { state, ok: false, why: 'it is on already' }; n.base = moreSuffix(n.base); return { state: n, ok: true }; }
          if (n.xc) return { state, ok: false, why: 'it is on already' }; n.xc = true; return { state: n, ok: true };
        }
        case 'flux': {
          const L = fluxable(n, op.name); if (!L.length) return { state, ok: false, why: 'no resistance it can change' };
          const i = L[Math.floor(rng() * L.length)], x = n.mods[i]; n.mods[i] = mk(fluxMap(n.slug, op.name).get(x.m.id), { de: x.de, cr: x.cr, fr: x.fr }); return { state: n, ok: true };
        }
        case 'fracture': {
          const idx = []; for (let i = 0; i < n.mods.length; i++) if (!n.mods[i].de) idx.push(i);
          if (idx.length < (op.minMods || 4) || n.mods.some(x => x.fr)) return { state, ok: false, why: 'needs 4+ mods and none fractured' };
          const i = idx[Math.floor(rng() * idx.length)];
          n.mods[i] = Object.assign({}, n.mods[i], { fr: true });
          return { state: n, ok: true };
        }
        case 'forgemark': {
          if (op.slugs && !op.slugs.includes(state.slug)) return { state, ok: false, why: 'wrong item class' };
          if (n.mods.some(x => x.fr)) return { state, ok: false, why: 'item already has a fractured modifier' };
          const keep = want || new Set(), ci = craftedIdx(n);
          const b = part === 'free' ? (ci >= 0 ? { idx: ci } : null) : forgeBest(n, floor, keep, keep);
          if (!b) return { state, ok: false, why: 'no unprotected modifier to replace' };
          const sd = markSide(n.mods.splice(b.idx, 1)[0]);
          const m = pickEl(n, { floor, side: sd }, rng);
          if (!m) return { state, ok: false, why: 'no legal reveal' };
          n.mods.push(mk(m, { fr: true })); return { state: n, ok: true };
        }
        case 'forge_up': {   // only planned on the essence mod: it goes up a tier, is fractured, and no longer uses the essence slot
          const ci = craftedIdx(n);
          if (op.slugs && !op.slugs.includes(state.slug)) return { state, ok: false, why: 'wrong item class' };
          if (ci < 0 || n.mods.some(x => x.fr)) return { state, ok: false, why: 'nothing to upgrade, or already reforged' };
          n.mods[ci] = mk(tierUp(n, n.mods[ci].m), { fr: true }); return { state: n, ok: true };
        }
        case 'desecration_bone': {
          if (op.slugs && !op.slugs.includes(state.slug)) return { state, ok: false, why: 'wrong item class' };
          if (fl.putre) {   // every mod goes, each slot gets a hidden one to reveal (three offers each), and the item is corrupted
            n.mods = []; n.sealed = true; const slots = [PREFIX, SUFFIX, PREFIX, SUFFIX, PREFIX, SUFFIX];
            for (const side of slots) {
              const pool = poolOf(n, { source: 'normal', side }); if (!pool.total) continue;   // never a lich's mod, and an Ancient bone's level does not hold for all of them (the wiki)
              const got = want, sel = desecChoose(pool, rng, got, false, cs => bestBlocker(n, cs, null)); if (sel) n.mods.push(mk(sel, { de: true }));
            }
            return { state: n, ok: true };
          }
          if (n.mods.some(x => x.de)) return { state, ok: false, why: 'already desecrated' };
          const mi = markIdx(n);
          if (mi >= 0) {
            if (n.mods[mi].fr || fl.side || fl.boss) return { state, ok: false, why: 'not planned with the Mark' };   // the wiki says that a lich omen works on it; not planned yet
            const side = n.mods.splice(mi, 1)[0].m.side, sel = desecChoose(offerPool(n, side, Math.max(floor, markMin(n.ilvl))), rng, want, fl.echoes, cs => bestBlocker(n, cs, want));
            if (sel) n.mods.push(mk(sel, { de: true })); return { state: n, ok: true };
          }
          // no room for it: a random mod (of the omen's side) comes off first
          if (boneFull(n, fl.side)) {
            const rem = removableIdx(n, { side: fl.side }); if (!rem.length) return { state, ok: false, why: 'nothing to remove' };
            n.mods.splice(rem[Math.floor(rng() * rem.length)], 1);
          }
          const sides = boneSides(n, fl.side), side = sides.length > 1 && rng() < 0.5 ? sides[1] : sides[0];
          const sel = desecChoose(offerPool(n, side, floor), rng, want, fl.echoes, cs => bestBlocker(n, cs, want), fl.boss);
          if (sel) n.mods.push(mk(sel, { de: true }));
          return { state: n, ok: true };
        }
      }
      return { state, ok: false, why: 'unsupported' };
    }

    // ---------- exact one-step odds (for display & validation) ----------
    const REVEALS = new Map();
    /** Probability that a single application adds a mod matching `idSet` (before any removal for chaos). */
    function stepHitProb(state, opName, omenNames, idSet, keepIds) {
      const op0 = OPS.get(opName);
      if (op0 && op0.kind === 'forgemark') {
        if (state.rarity !== 'rare' || state.mods.some(x => x.fr)) return 0;
        if (op0.maxIlvl != null && state.ilvl > op0.maxIlvl) return 0;
        if (op0.slugs && !op0.slugs.includes(state.slug)) return 0;
        const b = forgeBest(state, op0.floor || 1, idSet, keepIds || idSet);
        return b ? b.p : 0;
      }
      if (opName === REVEAL_OP || (op0 && op0.kind === 'desecration_bone')) {
        // three-draw pick-of-three has no closed form here: estimate with a fixed-seed simulation
        // (the same question comes up for route after route, so the answer is kept)
        const key = [state.slug, state.base.n + (state.base.mp * 9 + state.base.ms), state.ilvl, state.rarity, JSON.stringify(state.reveal || 0), opName, (omenNames || []).join('+'), state.mods.map(x => (x.m.ix || x.m.id + x.m.side) + (x.fr ? 'f' : '') + (x.de ? 'd' : '')).join(), [...idSet].join()].join('|');
        const old = REVEALS.get(key); if (old !== undefined) return old; if (REVEALS.size > 400) REVEALS.clear(); const keep = v => { REVEALS.set(key, v); return v; };
        const rng = mulberry32(99); const N = 20000; let hit = 0;
        for (let i = 0; i < N; i++) {
          const r = applyOp(state, opName, omenNames, rng, idSet); if (!r.ok) return keep(0);
          for (const x of r.state.mods) if (x.de && idSet.has(x.m.id) && !state.mods.includes(x)) { hit++; break; }
        }
        return keep(hit / N);
      }
      const op = op0; if (!op) return null;
      if (op.kind === 'flux') { const L = fluxable(state, op.name), M = fluxMap(state.slug, op.name); return L.length ? L.filter(i => idSet.has(M.get(state.mods[i].m.id).id)).length / L.length : 0; }
      const fl = omenFlags(omenNames); const floor = op.floor || 1; const n = cloneState(state);
      if (op.kind === 'chaos') {
        // exact: average over removable choices
        const rem = removableIdx(n, { side: fl.side, whittling: fl.whittling });
        if (!rem.length) return 0;
        let acc = 0;
        for (const i of rem) {
          const sub = cloneState(n); sub.mods.splice(i, 1);
          const p = poolOf(sub, { floor }); acc += p.total ? hitWeight(p, idSet) / p.total : 0;
        }
        return acc / rem.length;
      }
      if (op.kind === 'exalt' || op.kind === 'regal' || op.kind === 'augment' || op.kind === 'transmute') {
        if (op.kind === 'transmute') n.rarity = 'magic';
        if (op.kind === 'regal') n.rarity = 'rare';
        const p = poolOf(n, { side: fl.side, floor, cat: catAt(n, fl) }), one = p.total ? hitWeight(p, idSet) / p.total : 0;
        if (op.kind !== 'exalt' || !fl.greaterExalt || !p.total) return one;
        let two = one;   // two mods: a miss first, then a hit from what is left
        for (let k = 0; k < p.mods.length; k++) {
          if (idSet.has(p.mods[k].id)) continue;
          const sub = cloneState(n); sub.mods.push(mk(p.mods[k])); fillScratch(sub, { side: fl.side, floor });
          let h = 0; for (let j = 0; j < scrCount; j++) if (idSet.has(scrM[j].id)) h += scrW[j];
          if (scrTotal) two += p.ws[k] / p.total * h / scrTotal;
        }
        return two;
      }
      return null;
    }

    /** The odds of each kind of mod on its own, for one use of an orb: groups = [{ids, side}], the answer in the same order (null: this move adds no
        random mod). Added up they are the odds of a hit when one mod lands. With two mods, or three on offer, more than one can come up, so they add up to more.
        A bone or a reveal: the chance that it is among the ones offered. Marks go on action.victimIdxs or victimIdx. */
    function landOdds(state, action, groups) {
      const op = OPS.get(action.op) || {}, kind = action.op === REVEAL_OP ? 'reveal' : op.kind, fl = omenFlags(action.omens), floor = op.floor || 1, n = cloneState(state), G0 = groups.map(() => 0);
      const sets = groups.map(g => new Set(g.ids)), isIn = (g, m) => m.side === groups[g].side && sets[g].has(m.id), without = i => { const s = cloneState(n); s.mods.splice(i, 1); return s; };
      const one = p => groups.map((_, g) => { let w = 0; for (let k = 0; k < p.mods.length; k++) if (isIn(g, p.mods[k])) w += p.ws[k]; return p.total ? w / p.total : 0; });
      const mean = L => L.length ? G0.map((_, g) => L.reduce((a, x) => a + x[g], 0) / L.length) : G0;
      if (kind === 'transmute' || kind === 'augment' || kind === 'regal' || kind === 'exalt') {
        if (kind === 'transmute') n.rarity = 'magic'; if (kind === 'regal') n.rarity = 'rare';
        const p = poolOf(n, { side: fl.side, floor, cat: catAt(n, fl) }), out = one(p); if (kind !== 'exalt' || !fl.greaterExalt || !p.total) return out;
        const add = out.slice();
        for (let k = 0; k < p.mods.length; k++) { const s = cloneState(n); s.mods.push(mk(p.mods[k])); const b = one(eligiblePool(s, { side: fl.side, floor })); for (let g = 0; g < add.length; g++) if (!isIn(g, p.mods[k])) add[g] += p.ws[k] / p.total * b[g]; }
        return add;
      }
      if (kind === 'flux') return mean(fluxable(n, op.name).map(i => groups.map((_, g) => (isIn(g, fluxMap(n.slug, op.name).get(n.mods[i].m.id)) ? 1 : 0))));
      if (kind === 'chaos') return mean(removableIdx(n, { side: fl.side, whittling: fl.whittling }).map(i => one(poolOf(without(i), { floor }))));
      if (kind === 'forgemark') {
        const V = action.victimIdxs && action.victimIdxs.length ? action.victimIdxs : action.victimIdx != null ? [action.victimIdx] : []; if (!V.length) return null;
        const L = V.map(i => one(poolOf(without(i), { floor, side: markSide(n.mods[i]) }))); return G0.map((_, g) => 1 - L.reduce((a, x) => a * (1 - x[g]), 1));
      }
      if (kind === 'reveal' || (kind === 'desecration_bone' && !fl.putre)) {
        const offered = (st, side, fl0, boss) => { const L = boneSides(st, side).map(sd => { const p = offerPool(st, sd, fl0); return groups.map((_, g) => (groups[g].side === sd ? offerHit(p, m => isIn(g, m), boss, fl.echoes) : 0)); }); return mean(L); };
        if (kind === 'reveal') { const i = n.mods.findIndex(isUnrevealed); if (i < 0) return null; const cfg = n.reveal || {}; return offered(without(i), n.mods[i].m.side, cfg.floor || 1, cfg.boss || null); }
        if (n.mods.some(x => x.de)) return null; const mi = markIdx(n); if (mi >= 0) return offered(without(mi), n.mods[mi].m.side, Math.max(floor, markMin(n.ilvl)), null);
        return boneFull(n, fl.side) ? mean(removableIdx(n, { side: fl.side }).map(i => offered(without(i), fl.side, floor, fl.boss))) : offered(n, fl.side, floor, fl.boss);
      }
      if (kind === 'alchemy') {   // four mods, each closing doors for the next: counted, with a fixed seed
        const rng = mulberry32(99), N = 6000; for (let i = 0; i < N; i++) { const r = applyOp(state, action.op, action.omens, rng); if (!r.ok) return null; for (let g = 0; g < G0.length; g++) if (r.state.mods.some(x => !state.mods.includes(x) && isIn(g, x.m))) G0[g]++; }
        return G0.map(x => x / N);
      }
      return null;
    }

    // ---------- targets ----------
    /* Fire, Cold and Lightning Resistance are worth the same, so they can be asked for as one target: "AnyOf:FireResistance+ColdResistance".
       Any one of them counts. familyList offers every mix, and only a mix with nothing on the item already is of use. */
    const ELE = ['FireResistance', 'ColdResistance', 'LightningResistance'], anyOf = fam => (/^AnyOf:/.test(fam || '') ? fam.slice(6).split('+') : null);
    function resolveTarget(slug, fam, maxTier, side) {
      const any = anyOf(fam); if (any) { const L = any.map(f => resolveTarget(slug, f, maxTier)); return { fam, maxTier, side: side || L[0].side, ids: new Set(L.flatMap(t => [...t.ids])), label: null }; }
      const rows = [];
      for (const pool of POOLS) for (const m of G[slug].pools[pool]) {
        const tier = m.fam === fam ? m.tier : m.also && m.also[fam];
        if (tier && tier <= maxTier) rows.push(m);
      }
      const ids = new Set(rows.map(r => r.id));
      const side2 = side || (rows[0] && rows[0].side);
      return { fam, maxTier, side: side2, ids, label: null };
    }
    /** Is this mod in the set? Asked millions of times, so each answer is kept with the set, by the mod's number (1 no, 2 yes). Sets of targets never change once used. */
    function inSet(ids, m) {
      const b = ids.known || (ids.known = new Uint8Array(MODIX + 1)), v = m.ix > 0 && b[m.ix]; if (v) return v === 2;
      const h = ids.has(m.id); if (m.ix > 0 && m.ix < b.length) b[m.ix] = h ? 2 : 1; return h;
    }
    function targetSatisfied(state, t) {
      const ms = state.mods, ids = t.ids;
      for (let i = 0; i < ms.length; i++) if (inSet(ids, ms[i].m)) return true;
      return false;
    }
    function allSatisfied(state, targets) { for (let i = 0; i < targets.length; i++) if (!targetSatisfied(state, targets[i])) return false; return true; }
    function wantSet(targets) { const s = new Set(); for (const t of targets) { for (const i of t.ids) s.add(i); if (t.anyGood) s.any = true; }
      if (targets.nice && targets.nice.length) s.nice = new Set(targets.nice.flatMap(t => [...t.ids])); return s; }
    // Nice-to-have mods (28 Dec 2026) travel on the list of targets as targets.nice. They never decide whether a try worked, nor what it costs: a plan keeps one
    // where it has the choice (a reveal, what to mark), and once the must-haves are on, the free slots are filled for them, which can take nothing off.
    /** The Exalted Orb to fill a free slot with for one of these mods: free slots are few, so the best odds that take at most NICE_EACH times the least
        currency for each hit. null when none can still land. */
    const NICE_EACH = 3;
    function niceStep(state, nice) {
      const miss = missingTargets(state, nice); if (!miss.length || state.rarity !== 'rare') return null;
      const o = openOn(state), ids = wantSet(miss), L = []; if (o.prefix + o.suffix <= 0) return null;
      for (const op of TIER_NAMES.exalt) for (const sd of [null, PREFIX, SUFFIX]) {
        if (sd && !(o.prefix > 0 && o.suffix > 0)) continue; const omens = sd ? [sideOmen('exalt', sd)] : [], c = opCost(op, omens); if (c == null) continue;
        const p = stepHitProb(state, op, omens, ids); if (p > 0) L.push({ op, omens, c, p, each: (c + CLICK) / p });
      }
      const low = Math.min(...L.map(x => x.each)); return L.filter(x => x.each <= NICE_EACH * low).sort((a, b) => b.p - a.p || a.c - b.c)[0] || null;
    }
    /** How often finished items carry each nice-to-have: had, as the plan leaves them, p, once their free slots are filled for it, and what that filling costs. */
    function niceOdds(wins, nice) {
      const N = wins.length, each = nice.map(t => ({ t, had: 0, p: 0 })), rng = mulberry32(61), steps = new Map(); let all = 0, cost = 0; if (!N || !nice.length) return null;
      for (const w of wins) {
        let s = w; each.forEach(x => { if (targetSatisfied(s, x.t)) x.had++; });
        for (let k = 0; k < 6; k++) { const key = itemKey(s); let a = steps.get(key); if (a === undefined) steps.set(key, a = niceStep(s, nice)); if (!a) break; const r = applyOp(s, a.op, a.omens, rng, null); if (!r.ok) break; cost += a.c; s = r.state; }
        each.forEach(x => { if (targetSatisfied(s, x.t)) x.p++; }); if (allSatisfied(s, nice)) all++;
      }
      each.forEach(x => { x.had /= N; x.p /= N; }); return { each, all: all / N, cost: cost / N, N };
    }

    // ---------- item parsing ----------
    function normTemplate(s) {
      return s.toLowerCase()
        .replace(/[+-]?\(([+-]?\d+(?:\.\d+)?)-([+-]?\d+(?:\.\d+)?)\)/g, '#')
        .replace(/[+-]?\d+(?:\.\d+)?/g, '#')
        .replace(/#\s*#/g, '#')
        .replace(/^\+/, '').replace(/\s+/g, ' ').trim();
    }
    function splitClauses(txt) { return txt.split(/[\r\n]+|\s*;\s*/).map(c => c.trim()).filter(Boolean); }
    function rangesOf(clause) {
      const out = []; const re = /\(([+-]?\d+(?:\.\d+)?)-([+-]?\d+(?:\.\d+)?)\)|([+-]?\d+(?:\.\d+)?)/g; let m;
      while ((m = re.exec(clause))) {
        if (m[1] !== undefined) { const a = Math.abs(+m[1]), b = Math.abs(+m[2]); out.push([Math.min(a, b), Math.max(a, b)]); }
        else { const v = Math.abs(+m[3]); out.push([v, v]); }
      }
      return out;
    }
    /** The printed roll ranges of a mod, line by line: [[[lo, hi], ...], ...]. */
    const lineRanges = m => splitClauses(m.txt).map(rangesOf);
    const cleanMod = l => l.replace(/\s*\((fractured|desecrated|crafted)\)\s*/gi, ' ').replace(/\s+—.*$/, '').trim();
    const templateIndex = {};
    function indexFor(slug) {
      if (templateIndex[slug]) return templateIndex[slug];
      const idx = new Map();
      for (const pool of ['normal', 'essence', 'perfect_essence', 'desecrated', 'blood']) {
        for (const m of G[slug].pools[pool]) {
          const cl = splitClauses(m.txt); if (!cl.length) continue;
          m._cl = m._cl || cl.map(c => ({ t: normTemplate(c), r: rangesOf(c) }));
          const key = m._cl[0].t;
          if (!idx.has(key)) idx.set(key, []);
          idx.get(key).push(m);
        }
      }
      return (templateIndex[slug] = idx);
    }
    function valuesOf(line) {
      const v = []; const cleaned = line.replace(/\([^)]*\)/g, ''); let m; const re = /[+-]?\d+(?:\.\d+)?/g;
      while ((m = re.exec(cleaned))) v.push(Math.abs(+m[0])); return v;
    }
    function distance(vals, ranges) {
      let d = 0;
      for (let i = 0; i < ranges.length; i++) {
        const v = vals[i]; if (v === undefined) { d += 1e6; continue; }
        const [lo, hi] = ranges[i]; if (v < lo) d += (lo - v) / Math.max(1, hi); else if (v > hi) d += (v - hi) / Math.max(1, hi);
      }
      return d;
    }

    /** Which pool group an item text belongs to, from its base type line. Needs only the index, not the mod pools. */
    function detectBase(lines, rarity) {
      let header = []; for (const l of lines) { if (/^-{4,}$/.test(l)) break; header.push(l); }
      let best = null;
      for (const slug of Object.keys(G)) for (const [bn, b] of G[slug].bases) {
        if (header.some(h => h === bn) || (rarity === 'magic' && header.some(h => h.includes(bn)))) {
          if (!best || bn.length > best.bn.length) best = { slug, bn, b };
        }
      }
      if (!best) { for (const slug of Object.keys(G)) for (const [bn, b] of G[slug].bases) if (header.some(h => h.includes(bn))) { if (!best || bn.length > best.bn.length) best = { slug, bn, b }; } }
      return { best, header };
    }
    const UNID = /^\s*Unidentified\s*$/mi;
    function detectSlug(text) {
      const lines = String(text || '').replace(/\r/g, '').split('\n').map(l => l.trim());
      const rm = lines.find(l => /^Rarity:/i.test(l));
      const d = detectBase(lines, rm ? rm.split(':')[1].trim().toLowerCase() : null);
      return d.best ? d.best.slug : null;
    }
    // ---------- plain Ctrl+C text: which mods add up to the lines ----------
    // The game merges mods that give the same stat into one line and splits a hybrid over the lines it touches, so a plain copy does not
    // say which mods are on the item. Every set of mods that adds up to the lines is weighed by how often it spawns and how likely
    // those rolls are; the likeliest one is used, and a close call is reported (info.unsure).
    /** Every mod an item type can have, by the name the game gives it. */
    const nameIndex = {};
    function namesFor(slug) {
      if (nameIndex[slug] && nameIndex[slug].g === G[slug].pools) return nameIndex[slug].by;
      const by = new Map(); for (const pool of ['normal', 'desecrated', 'essence', 'perfect_essence']) for (const m of G[slug].pools[pool] || []) if (m.n) { if (!by.has(m.n)) by.set(m.n, []); by.get(m.n).push(m); }
      nameIndex[slug] = { g: G[slug].pools, by }; return by;
    }
    const clauseIndex = {};
    function clausesFor(slug) {
      if (clauseIndex[slug] && clauseIndex[slug].g === G[slug].pools) return clauseIndex[slug];
      indexFor(slug); const single = new Map(), multi = [], keys = new Set();
      for (const pool of ['normal', 'essence', 'perfect_essence', 'desecrated', 'blood']) for (const m of G[slug].pools[pool]) {
        if (!m._cl || !m._cl.length || (pool === 'essence' && (G[slug].byId.get(m.id) || []).some(r => r.p === 'normal'))) continue;
        for (const c of m._cl) keys.add(c.t);
        if (m._cl.length > 1) multi.push(m); else { if (!single.has(m._cl[0].t)) single.set(m._cl[0].t, []); single.get(m._cl[0].t).push(m); }
      }
      return (clauseIndex[slug] = { g: G[slug].pools, single, multi, keys });
    }
    /** Chance that rolls from these [lo, hi] ranges add up to v. */
    function sumChance(v, R, q) {
      let n = 0; for (const r of R) for (const x of r) n = Math.max(n, (String(+x.toFixed(2)).split('.')[1] || '').length); n = Math.max(n, q ? 0 : (String(v).split('.')[1] || '').length);
      const k = Math.pow(10, n), L = R.map(r => q ? [Math.floor(r[0] * q * k + 1e-6), Math.floor(r[1] * q * k + 1e-6)] : [Math.round(r[0] * k), Math.round(r[1] * k)]); v = Math.round(v * k);
      let lo = 0, hi = 0; for (const r of L) { lo += r[0]; hi += r[1]; } if (v < lo || v > hi) return 0;
      const size = r => r[1] - r[0] + 1, two = (u, a, b) => Math.max(0, Math.min(a[1], u - b[0]) - Math.max(a[0], u - b[1]) + 1) / (size(a) * size(b));
      if (L.length === 1) return 1 / size(L[0]);
      if (L.length === 2) return two(v, L[0], L[1]);
      if (L.length === 3) { let s = 0; for (let x = L[2][0]; x <= L[2][1]; x++) s += two(v - x, L[0], L[1]); return s / size(L[2]); }
      return 0;
    }
    /** A plain copy is called sure from here. On 15,000 random rares (27 Dec 2026) 0.95 left 38 wrong without a word, 0.8 left 94, and it warns on 21% in place of 18%. */
    const SURE = 0.95;
    /** Which lines a catalyst's quality raises. */
    const QUAL = { life: /life/, mana: /mana/, defence: /armour|evasion|energy shield/, attribute: /strength|dexterity|intelligence|attribute/, attack: /attack|accuracy/, caster: /spell|cast/, speed: /speed/, minion: /minion/, fire: /fire/, cold: /cold/, lightning: /lightning/, physical: /physical/, chaos: /chaos/ };
    /** lines: [{key, vals, fr, de, cr, clean}] in item order. Returns {mods: [{m, parts: [{j, text, own}]}], left: [line index], off: [{j, m}], p, alt}. */
    function solveLines(slug, base, ilvl, rarity, lines, taken, quality, named) {
      const ci = clausesFor(slug), tags = new Set(base.tags.concat('default')), W = { [PREFIX]: 0, [SUFFIX]: 0 }, q = quality ? 1 + quality.pct / 100 : 0;
      for (const m of G[slug].pools.normal) if (m.lvl <= ilvl && m.w > 0 && tagEligible(m, tags)) W[m.side] += m.w;
      const cap = { [PREFIX]: rarity === 'magic' ? 1 : base.mp, [SUFFIX]: rarity === 'magic' ? 1 : base.ms };
      const lpOf = new Map();
      const prior = (m, ln) => {
        let v = lpOf.get(m);
        if (v == null) { v = m.p === 'normal' ? (m.w > 0 && tagEligible(m, tags) ? Math.log(m.w / (W[m.side] || 1)) : -10) : m.p === 'desecrated' ? -4 : -10; if (m.lvl > ilvl) v -= 12; lpOf.set(m, v); }
        if (named) v += named[m.side] && named[m.side].has(m) ? 14 : -14;   // a magic item's name says which prefix and suffix it has
        if (m.p === 'desecrated') return ln.de ? v : v - 8;
        return (ln.de ? v - 8 : v) + (ln.cr && m.p !== 'normal' ? 7 : 0);
      };
      const N = lines.length, hyb = [];
      for (const m of ci.multi) {
        if (m.p === 'blood' && !lines.some(l => l.fr && l.key === m._cl[0].t)) continue;   // those are always fractured
        // where each half can sit: normally one line each, two only if the text lists the same stat twice
        let sets = [[]];
        for (const c of m._cl) { const js = []; for (let j = 0; j < N; j++) if (lines[j].key === c.t && c.r.every((r, i) => lines[j].vals[i] >= r[0] * 0.98 - 1e-9)) js.push(j); const next = []; for (const s of sets) for (const j of js) if (!s.length || (lines[j].fr === lines[s[0]].fr && lines[j].de === lines[s[0]].de)) next.push(s.concat(j)); sets = next; if (!sets.length) break; }
        for (const js of sets) { const x = { m, js, r: new Array(N) }; js.forEach((j, k) => { x.r[j] = m._cl[k].r; }); x.lp = prior(m, lines[js[0]]); hyb.push(x); }
      }
      hyb.sort((a, b) => b.lp - a.lp);
      const chance = (j, list) => { let s = 0; const vals = lines[j].vals; for (const Q of q && QUAL[quality.kind].test(lines[j].key) ? [q, 0] : [0]) { let p = Q || !q || !QUAL[quality.kind].test(lines[j].key) ? 1 : 0.2; for (let i = 0; i < list[0].length && p; i++) p *= vals[i] === undefined ? 0 : sumChance(vals[i], list.map(r => r[i] || [0, 0]), Q); s = Math.max(s, p); } return s; };
      const memo = new Map(), clash = (a, b) => a.fams.some(f => b.fams.indexOf(f) >= 0);
      const options = (j, on) => {
        const key = j + '|' + on.map(x => x.m.ix).sort().join(); let O = memo.get(key); if (O) return O; O = [];
        const have = on.map(x => x.r[j]), C = (ci.single.get(lines[j].key) || []).filter(m => (m.p !== 'blood' || lines[j].fr) && !on.some(x => clash(x.m, m))), ln = lines[j];
        if (have.length) { const p = chance(j, have); if (p) O.push({ add: [], lp: Math.log(p) }); }
        for (const m of C) { const p = chance(j, have.concat([m._cl[0].r])); if (p) O.push({ add: [m], lp: Math.log(p) + prior(m, ln) }); }
        if (have.length < 2) for (let a = 0; a < C.length; a++) for (let b = a + 1; b < C.length; b++) { if (clash(C[a], C[b])) continue; const p = chance(j, have.concat([C[a]._cl[0].r, C[b]._cl[0].r])); if (p) O.push({ add: [C[a], C[b]], lp: Math.log(p) + prior(C[a], ln) + prior(C[b], ln) }); }
        if (!O.length) {   // a roll nothing gives: the nearest mod, clearly worse than any real reading
          const near = add => { const L = have.concat(add ? [add._cl[0].r] : []); if (!L.length) return; const R = L[0].map((r, i) => [L.reduce((s, x) => s + (x[i] || [0, 0])[0], 0), L.reduce((s, x) => s + (x[i] || [0, 0])[1], 0)]); O.push({ add: add ? [add] : [], lp: -16 - 20 * distance(ln.vals, R) + (add ? prior(add, ln) / 4 : 0), off: true }); };
          near(null); for (const m of C) near(m); O.sort((a, b) => b.lp - a.lp); O.length = Math.min(O.length, 2);
          O.push({ add: [], lp: -60, off: true, none: true });
        }
        if (!O[O.length - 1].none) O.push({ add: [], lp: -60, off: true, none: true });   // lines that clash: leave one unread
        O.sort((a, b) => b.lp - a.lp); memo.set(key, O); return O;
      };
      let top = -Infinity; const found = new Map();
      const fact = n => (n > 1 ? Math.log(n) : 0);
      function lineUp(on, lp0, cnt) {
        const O = lines.map((_, j) => options(j, on.filter(x => x.r[j]))), rest = new Array(N + 1).fill(0);
        for (let j = N - 1; j >= 0; j--) rest[j] = rest[j + 1] + O[j][0].lp;
        const pick = new Array(N), used = on.map(x => x.m), n = { [PREFIX]: cnt[PREFIX], [SUFFIX]: cnt[SUFFIX] };
        (function go(j, lp) {
          if (lp + rest[j] + 6 < top - 6) return;
          if (j === N) { const mods = used.map(m => m.ix).sort((a, b) => a - b).join(); const f = found.get(mods); if (!f || f.lp < lp) found.set(mods, { lp, on: on.slice(), pick: pick.slice() }); if (lp > top) top = lp; return; }
          for (const o of O[j]) {
            if (lp + o.lp + rest[j + 1] + 6 < top - 6) break;
            if (o.add.some(m => used.some(u => clash(u, m)))) continue;
            let l = lp + o.lp; for (const m of o.add) { n[m.side]++; used.push(m); l += n[m.side] > cap[m.side] ? -18 : fact(n[m.side]); }
            pick[j] = o; go(j + 1, l); for (const m of o.add) { n[m.side]--; used.pop(); }
          }
        })(0, lp0);
      }
      (function rec(i, on, lp, cnt) {
        lineUp(on, lp, cnt); if (on.length === 3) return;
        for (let k = i; k < hyb.length; k++) {
          const h = hyb[k]; if (cnt[h.m.side] >= cap[h.m.side] || on.some(x => clash(x.m, h.m))) continue;
          if (!h.js.every(j => h.r[j].every((r, a) => on.reduce((s, x) => s + (x.r[j] ? x.r[j][a][0] : 0), r[0]) <= lines[j].vals[a] + 1e-9))) continue;
          const c = { [PREFIX]: cnt[PREFIX], [SUFFIX]: cnt[SUFFIX] }; c[h.m.side]++;
          rec(k + 1, on.concat(h), lp + h.lp + fact(c[h.m.side]), c);
        }
      })(0, [], 0, taken);
      const all = [...found.values()].sort((a, b) => b.lp - a.lp), best = all[0]; let tot = 0; for (const f of all) tot += Math.exp(f.lp - best.lp);
      const build = f => {
        const out = [], left = [], off = []; f.on.forEach(x => out.push({ m: x.m, parts: [], at: x.js }));
        lines.forEach((ln, j) => {
          const o = f.pick[j], who = f.on.filter(x => x.r[j]).map(x => ({ m: x.m, r: x.r[j], to: out.find(y => y.m === x.m) }));
          for (const m of o.add) { const to = { m, parts: [], at: [j] }; out.push(to); who.push({ m, r: m._cl[0].r, to }); }
          if (o.none && !who.length) { left.push(j); return; } if (o.off && who.length) off.push({ j, m: who[who.length - 1].m });
          if (who.length === 1) { who[0].to.parts.push({ j, text: ln.clean, own: true }); return; }
          // a merged line: each mod's share sits at the same point of its own range
          const share = who.map(() => []); ln.vals.forEach((v, i) => { const lo = who.reduce((s, w) => s + w.r[i][0], 0), sp = who.reduce((s, w) => s + w.r[i][1] - w.r[i][0], 0), t = sp ? Math.max(0, Math.min(1, (v - lo) / sp)) : 0, dec = (String(v).split('.')[1] || '').length; let left2 = v; who.forEach((w, k) => { const x = k === who.length - 1 ? left2 : +(w.r[i][0] + t * (w.r[i][1] - w.r[i][0])).toFixed(dec); share[k][i] = +x.toFixed(dec); left2 -= x; }); });
          who.forEach((w, k) => { let i = 0; w.to.parts.push({ j, text: ln.clean.replace(/\d+(?:\.\d+)?/g, () => share[k][i++]), own: false }); });
        });
        for (const x of out) x.parts.sort((a, b) => x.at.indexOf(a.j) - x.at.indexOf(b.j));
        out.sort((a, b) => Math.min(...a.at) - Math.min(...b.at)); return { mods: out, left, off };
      };
      const r = build(best); r.p = 1 / tot; r.alt = all[1] ? build(all[1]).mods : null; return r;
    }
    /** The item text as Ctrl+Alt+C writes it. drop = index in info.mods to leave out; crafted = index of the essence mod (-1 = none). */
    function blockText(text, info, drop, crafted) {
      const gone = new Map(); for (const x of info.mods) for (const l of new Set(x.raw || [])) gone.set(l, info.mods.filter(y => (y.raw || []).includes(l) && !y.merged).length || 1);
      const L = String(text || '').replace(/\r/g, '').split('\n');
      for (let i = L.length - 1; i >= 0; i--) { const t = L[i].trim(), n = gone.get(t); if (n) { gone.set(t, n - 1); L.splice(i, 1); } else if (/^\{.*\}$/.test(t) && !/Implicit|Enchant|Rune/i.test(t)) L.splice(i, 1); }
      const blocks = info.mods.map((x, i) => i === drop ? '' : `{ ${(crafted == null ? x.cr : Array.isArray(crafted) ? crafted.includes(i) : i === crafted) ? 'Crafted ' : ''}${x.fr ? 'Fractured ' : ''}${x.de ? 'Desecrated ' : ''}${x.m ? (x.m.side === PREFIX ? 'Prefix ' : 'Suffix ') : x.side ? (x.side === PREFIX ? 'Prefix ' : 'Suffix ') : ''}Modifier${x.m ? ` (Tier: ${x.m.tier})` : ''} }\n${(x.parts || [x.text]).join('\n')}`).filter(Boolean);
      return L.join('\n').replace(/\n(?:\s*-{4,}\s*\n?)*\s*$/, '') + (blocks.length ? '\n--------\n' + blocks.join('\n') : '');
    }
    function parseItem(text) {
      const warnings = []; const unparsed = [];
      let lines = text.replace(/\r/g, '').split('\n').map(l => l.trim());
      // two items pasted together: read the first, or their mods would be mixed into one item
      const two = lines.findIndex((l, i) => i > 1 && /^Item Class:/i.test(l) && lines.slice(0, i).some(x => /^Rarity:/i.test(x))); if (two > 0) { lines = lines.slice(0, two); warnings.push('More than one item was pasted: only the first is read. Use Sort drops for several.'); }
      const info = { slug: null, base: null, ilvl: null, rarity: null, mods: [], corrupted: false, warnings, unparsed, name: null, implicits: [], extras: [] };
      const rm = lines.find(l => /^Rarity:/i.test(l));
      if (rm) info.rarity = rm.split(':')[1].trim().toLowerCase();
      const il = lines.find(l => /^Item Level:/i.test(l));
      if (il) info.ilvl = parseInt(il.split(':')[1], 10);
      const lock = lines.find(l => /^((Twice )?Corrupted|Sanctified|Mirrored)$/i.test(l)); info.corrupted = !!lock; info.locked = lock || null;   // none of the three can be changed again
      if (UNID.test(lines.join('\n'))) { warnings.push('This item is not identified yet, so nobody can say what it is worth. Use a Scroll of Wisdom on it in game, then copy it again.'); return info; }
      // base: longest known base name appearing in the header block
      const { best, header } = detectBase(lines, info.rarity);
      if (!best) { warnings.push('Could not find a supported equipment base in the item text. Paste the full item (Ctrl+C over it in game) including its base type line. Waystones, tablets, relics, flasks and charms are not supported.'); return info; }
      info.slug = best.slug; info.base = best.b; info.name = header.length > 2 ? header[2] : null;
      // Potent Liquid Contempt gives a jewel one more prefix or suffix, for good (it comes fractured)
      if (JEWEL.test(info.slug)) for (const l of lines) { const m = /^\+1 (Prefix|Suffix) Modifier allowed\b/i.exec(l), k = m && (/^p/i.test(m[1]) ? 'mp' : 'ms'); if (k) info.base = Object.assign({}, info.base, { [k]: info.base[k] + 1 }); }
      else if (lines.some(l => /^\+1 Suffix Modifier allowed\s*\((rune|enchant)\)/i.test(l))) info.base = moreSuffix(info.base);   // Serle's Triumph is on it
      if (!G[info.slug].loaded) { warnings.push('Mod data for this item type is still loading.'); return info; }
      if (info.ilvl == null) { info.ilvl = 82; warnings.push('No "Item Level" line found; assuming 82.'); }
      if (info.rarity === 'unique') warnings.push('Unique items cannot be crafted with these currencies.');
      if (info.corrupted) warnings.push(`This item is ${info.locked.toLowerCase()}, so ${corruptOf(info) ? 'ordinary orbs do nothing to it' : 'it cannot be crafted on'}.`);

      const idx = indexFor(info.slug), baseTags = new Set(info.base.tags.concat('default'));
      // advanced-text hint blocks: { Prefix Modifier "Name" (Tier: 2) — tags }
      let hint = null; const sections = [];
      let cur = [];
      for (const l of lines) { if (/^-{4,}$/.test(l)) { sections.push(cur); cur = []; } else cur.push(l); }
      sections.push(cur);
      const modLines = [];
      for (const [si, sec] of sections.entries()) {
        for (const l of sec) {
          if (!l || /^\(.*\)$/.test(l)) continue;   // Ctrl+Alt+C adds reminder text in brackets
          const h = /^\{\s*(.*?)\s*\}$/.exec(l);
          if (h) {
            const t = h[1];
            hint = { side: /Prefix/i.test(t) ? PREFIX : /Suffix/i.test(t) ? SUFFIX : null,
              desecrated: /Desecrated/i.test(t), crafted: /Crafted/i.test(t), fractured: /Fractured/i.test(t),
              implicit: /Implicit/i.test(t) || /Enchant|Enhancement|Rune/i.test(t) && !/Prefix|Suffix/i.test(t), kind: /Implicit/i.test(t) ? 'implicit' : /Rune/i.test(t) ? 'rune' : 'enchant',
              tier: (/Tier:\s*(\d+)/i.exec(t) || [])[1] ? +(/Tier:\s*(\d+)/i.exec(t))[1] : null,
              name: (/Modifier\s+"([^"]+)"/i.exec(t) || [])[1] || null };
            continue;
          }
          modLines.push({ l, hint, si });
        }
        hint = null;
      }
      // keep only lines that look like modifiers: skip header/requirements/etc.
      const skip = /^(Item Class:|Rarity:|Requires?:|Requirements:|Level:|Item Level:|Quality|Sockets:|Rune Sockets|(?:(?:Twice )?Corrupted|Sanctified|Unidentified|Mirrored)$|Note:|Price:|~|Str:|Dex:|Int:|Limited to|(?:Physical|Elemental|Fire|Cold|Lightning|Chaos) Damage:|Critical (?:Hit )?Chance:|Attacks per Second:|Weapon Range:|Armour:|Evasion Rating:|Energy Shield:|Ward:|Block chance:|Spirit:|Reload Time:|Radius:|Charm Slots:)/i;
      const headerSet = new Set(header);
      const quality = qualityOf(text, info.slug), plain = !modLines.some(x => x.hint && !x.hint.implicit);
      let i = 0; const pendingFrac = /\(fractured\)/i, pendingDes = /\(desecrated\)/i;
      // what the base, a rune or an enchantment gives is not a prefix or a suffix and takes no slot
      const cand = []; const base0 = new Set();
      for (const x of modLines) {
        if (skip.test(x.l) || headerSet.has(x.l)) continue;
        const tag = /\((implicit|enchant|rune|crafted-implicit)\)/i.exec(x.l), kind = tag ? tag[1].toLowerCase().replace('crafted-', '') : x.hint && x.hint.implicit ? x.hint.kind : null;
        if (!kind) { cand.push(x); continue; }
        (kind === 'implicit' ? info.implicits : info.extras).push({ kind, text: x.l.replace(/\s*\((implicit|enchant|rune|crafted-implicit)\)/gi, '').replace(/\s+—.*$/, '').trim() });
      }
      // text that does not label the implicit (a listing, another tool): it is the first modifier line, and the base says what it reads
      if (!info.implicits.length) for (const c of implicitsOf(info.base.n)) {
        const x = cand[base0.size]; if (!x || (x.hint && x.hint.side) || /\((fractured|desecrated|crafted)\)/i.test(x.l) || normTemplate(cleanMod(x.l)) !== normTemplate(c) || distance(valuesOf(x.l), rangesOf(c)) > 1e-9) break;
        base0.add(x); info.implicits.push({ kind: 'implicit', text: cleanMod(x.l), read: true });
      }
      if (base0.size) cand.splice(0, base0.size);
      const flat = [], strange = [];   // strange: lines no known mod gives
      // how many lines the mod at i has, when the text puts a heading over each mod
      const blockLen = i => { const h = cand[i].hint; if (!h || !h.side) return 0; let n = 1; while (cand[i + n] && cand[i + n].hint === h) n++; return n; };
      const unknown = (side, raws, h) => { const t = raws.map(cleanMod).join(' / '); return { m: unknownMod(side, t, info.ilvl), unk: true, fr: !!(h && h.fractured), de: !!(h && h.desecrated), cr: !!(h && h.crafted), text: t, parts: raws.map(cleanMod), raw: raws }; };
      while (i < cand.length) {
        const { l, hint: hh } = cand[i];
        const fractured = pendingFrac.test(l) || !!(hh && hh.fractured);
        const desec = pendingDes.test(l) || !!(hh && hh.desecrated);
        const crafted = /\(crafted\)/i.test(l) || !!(hh && hh.crafted);
        const clean = cleanMod(l);
        if (/unrevealed/i.test(clean)) { info.mods.push({ placeholder: true, m: null, de: true, fr: false, text: clean, raw: [l], parts: [clean], side: /prefix/i.test(clean) || (hh && hh.side === PREFIX) ? PREFIX : /suffix/i.test(clean) || (hh && hh.side === SUFFIX) ? SUFFIX : null }); i++; continue; }
        if (plain) { const k = normTemplate(clean); if (!clausesFor(info.slug).keys.has(k)) { if (clean.length > 3 && !/^[\W\d]*$/.test(clean)) { unparsed.push(clean); strange.push({ clean, l, si: cand[i].si }); } } else flat.push({ si: cand[i].si, key: k, vals: valuesOf(clean), fr: fractured, de: desec, cr: crafted, clean, raw: l, at: info.mods.length }); i++; continue; }
        const bn = blockLen(i), blk = bn > 1 ? cand.slice(i, i + bn) : null, tpl = x => normTemplate(cleanMod(x.l));
        // A detailed copy names each mod over its lines ("Reaver's", "of the Titan"), and a name belongs to one mod of one tier. So the
        // mod is read by its name first: a hybrid is then never taken for single mods whose numbers happen to fit (27 Dec 2026).
        const byName = bn && hh.name ? (namesFor(info.slug).get(hh.name) || []).filter(m => m.side === hh.side) : [];
        const cands = byName.length ? byName : blk ? [...new Set(blk.flatMap(x => idx.get(tpl(x)) || []))] : idx.get(tpl(cand[i]));   // the game does not keep the data's line order
        if (!cands || !cands.length) { if (bn) { info.mods.push(unknown(hh.side, cand.slice(i, i + bn).map(x => x.l), hh)); i += bn; continue; } if (clean.length > 3 && !/^[\W\d]*$/.test(clean)) unparsed.push(clean); i++; continue; }
        let bestM = null, bestD = Infinity, bestL = null, bestSpan = 1, bestRaw = 0;
        for (const m of cands) {
          const nCl = m._cl.length, left = blk ? blk.slice() : cand.slice(i, i + nCl), L = [];
          for (const c of m._cl) { const j = blk ? left.findIndex(x => tpl(x) === c.t) : left[0] && tpl(left[0]) === c.t ? 0 : -1; if (j < 0) break; L.push(left.splice(j, 1)[0]); }
          if (L.length < nCl) continue; const valsAll = L.flatMap(x => valuesOf(cleanMod(x.l)));
          const allRanges = m._cl.flatMap(c => c.r);
          let d = distance(valsAll, allRanges); const raw = d;
          if (bn && nCl !== bn) d += 2;   // the heading says how many lines the mod has
          if (hh && hh.side && m.side !== hh.side) d += 5;
          if (hh && hh.tier != null && m.tier !== hh.tier) d += 0.5;
          if (desec && m.p !== 'desecrated') d += 3; if (!desec && m.p === 'desecrated') d += 3; if (!fractured && m.p === 'blood') d += 3;
          if (m.p === 'perfect_essence') d += 1.5; if (m.p === 'essence') d += 0.01; if (m.p === 'normal' && !tagEligible(m, baseTags)) d += 0.005;   // the one-hand and two-hand versions can roll the same numbers

          if (d < bestD - 1e-9 || (Math.abs(d - bestD) < 1e-9 && m.p === 'normal')) { bestD = d; bestM = m; bestSpan = nCl; bestL = L.concat(blk ? left : []); bestRaw = raw; }
        }
        if (byName.length) {   // named: it is that mod whatever the numbers say (quality, a rounding the data does not have, a line worded another way)
          if (!bestM || bestM._cl.length !== bn) { const fit = byName.filter(m => m._cl.length === bn); bestM = (fit.length ? fit : byName).sort((a, b) => (a.p === 'normal' ? 0 : 1) - (b.p === 'normal' ? 0 : 1))[0]; bestL = cand.slice(i, i + bn); bestRaw = 0; bestD = 0; }
        } else
        if (bn && (!bestM || (bestM._cl.length !== bn && (bestRaw > 0.02 || bestM.side !== hh.side)))) { info.mods.push(unknown(hh.side, cand.slice(i, i + bn).map(x => x.l), hh)); i += bn; continue; }
        if (!bestM) { unparsed.push(clean); i++; continue; }
        if (bn) bestSpan = bn;
        if (bestRaw > 0.25) warnings.push(`"${clean}" is outside the known roll range; matched to ${bestM.txt.split(/\n|;/)[0]} (tier ${bestM.tier}).`);
        // prefer the 'normal' twin of an essence-pool row so family/tier info is canonical
        let mm = bestM; const own = bestL.map(x => cleanMod(x.l));
        if (mm.p === 'essence') { const tw = (G[info.slug].byId.get(mm.id) || []).find(r => r.p === 'normal'); if (tw) mm = tw; }
        // a mod that only essences or alloys can give is one, tagged or not (a fractured one may have been reforged since)
        info.mods.push({ m: mm, fr: fractured, de: desec || mm.p === 'desecrated', cr: crafted || (!fractured && (mm.p === 'essence' || (mm.p === 'perfect_essence' && bestD < 1.75))), text: own.join(' / '), parts: own, raw: bestL.map(x => x.l) });
        i += bestSpan;
      }
      if (flat.length) {
        const taken = { [PREFIX]: 0, [SUFFIX]: 0 }; for (const x of info.mods) if (x.side) taken[x.side]++;
        // A magic item is named after its mods ("Mercenary's Greatsword of Light"), even in a plain copy: those names settle which mods it has.
        let named = null;
        if (info.rarity === 'magic') {
          const h = header.find(x => x !== info.base.n && x.includes(info.base.n)), by = namesFor(info.slug);
          if (h) { const at = h.indexOf(info.base.n), pre = h.slice(0, at).trim(), post = h.slice(at + info.base.n.length).trim(), P = (by.get(pre) || []).filter(m => m.side === PREFIX), S = (by.get(post) || []).filter(m => m.side === SUFFIX);
            if ((!pre || P.length) && (!post || S.length) && (pre || post)) named = { [PREFIX]: new Set(P), [SUFFIX]: new Set(S) }; }   // a name the data does not know: read by the numbers as before
        }
        const sol = solveLines(info.slug, info.base, info.ilvl, info.rarity, flat, taken, quality, named), got = [];
        for (const o of sol.off) warnings.push(`"${flat[o.j].clean}" is outside the known roll range; matched to ${o.m.txt.split(/\n|;/)[0]} (tier ${o.m.tier}).`);
        const ess = m => m.p === 'essence' || m.p === 'perfect_essence' || (G[info.slug].byId.get(m.id) || []).some(y => y.p === 'essence' || y.p === 'perfect_essence');
        for (const x of sol.mods) {
          const L = x.parts.map(q => flat[q.j]), fr = L.some(l => l.fr), de = L.some(l => l.de) || x.m.p === 'desecrated';
          const cr = L.some(l => l.cr && x === (sol.mods.find(y => y.parts.some(q => flat[q.j] === l) && ess(y.m)) || sol.mods.find(y => y.parts.some(q => flat[q.j] === l))));
          got.push({ m: x.m, fr, de, cr: cr || (!fr && (x.m.p === 'essence' || x.m.p === 'perfect_essence')), text: x.parts.map(q => q.text).join(' / '), parts: x.parts.map(q => q.text), raw: L.map(l => l.raw), merged: x.parts.some(q => !q.own) });
        }
        info.mods = got.concat(info.mods);
        // a rune of Aldur turned the weapon's elements into one: two mods of a kind no item could have otherwise. Without this the second counted for nothing (1 Jan 2027)
        if (ALDUR_ON.test(text)) for (let k = sol.left.length; k--;) {
          const x = flat[sol.left[k]], m = (idx.get(x.key) || []).filter(m => m.p === 'normal' && m._cl.length === 1 && /^LocalAdded(Fire|Cold|Lightning)Damage/.test(m.id) && tagEligible(m, baseTags)).sort((p, q) => distance(x.vals, p._cl[0].r) - distance(x.vals, q._cl[0].r))[0];
          if (m && distance(x.vals, m._cl[0].r) <= 0.25) { info.mods.push({ m, fr: x.fr, de: x.de, cr: x.cr, text: x.clean, parts: [x.clean], raw: [x.raw] }); sol.left.splice(k, 1); }
        }
        for (const j of sol.left) unparsed.push(flat[j].clean);
        for (const j of sol.left) strange.push({ clean: flat[j].clean, l: flat[j].raw, si: flat[j].si });
        info.merged = got.some(x => x.merged || x.parts.length > 1);
        if (sol.p < SURE && sol.alt) { const ids = new Set(sol.mods.map(x => x.m.ix)); info.unsure = { p: sol.p, alt: sol.alt.filter(x => !ids.has(x.m.ix)).map(x => x.parts.map(q => q.text).join(' / ') + ' (T' + x.m.tier + ')') }; }
      }
      // a mod nobody knows still fills a slot: without it a full item looks like it has room for another orb
      if (strange.length) {
        const home = new Set(flat.map(x => x.si)), max = [PREFIX, SUFFIX].map(sd => (info.rarity === 'magic' ? 1 : sd === PREFIX ? info.base.mp : info.base.ms));
        for (const x of strange) {
          if (!home.has(x.si) || info.rarity === 'normal') continue;
          const n = sd => info.mods.filter(y => (y.m ? y.m.side : y.side || SUFFIX) === sd).length, room = [max[0] - n(PREFIX), max[1] - n(SUFFIX)]; if (room[0] <= 0 && room[1] <= 0) break;
          info.mods.push(Object.assign(unknown(room[0] >= room[1] ? PREFIX : SUFFIX, [x.l], { fractured: /\(fractured\)/i.test(x.l), desecrated: /\(desecrated\)/i.test(x.l), crafted: /\(crafted\)/i.test(x.l) }), { guess: room[0] > 0 && room[1] > 0 }));
          const at = unparsed.indexOf(x.clean); if (at >= 0) unparsed.splice(at, 1);
        }
      }
      info.quality = quality; info.socks = socketsIn(text);
      return info;
    }
    /** How many sockets an item's text says it has, and how many this kind can be given: two on body armour and two-handers, one on the rest. */
    const socketsIn = text => { const m = /^(?:Rune )?Sockets:\s*(.*)$/im.exec(text || ''); return m ? (m[1].match(/S/gi) || []).length : 0; }, socketCap = slug => (/^Body_Armours/.test(slug) || FIN.twoHand.test(slug) ? 2 : 1);
    /** It can only ever have one socket. An item found or corrupted with more keeps them (state.socks). */
    const oneSocket = state => Math.max(socketCap(state.slug), state.socks || 0) < 2;
    /** Catalyst quality on a pasted ring, amulet or jewel: "Quality (Life Modifiers): +12% (augmented)". */
    function qualityOf(text, slug) {
      const g = catGroup(slug), m = /^Quality \(([^)]*?)(?: Modifiers?)?\):\s*\+?(\d+)%/im.exec(text || ''); if (!g || !m) return null;
      const w = m[1].toLowerCase(), key = { life: 'Flesh', mana: 'Neural', defence: 'Carapace', attribute: 'Adaptive', attack: 'Reaver', caster: 'Sibilant', speed: 'Skittering', minion: 'Necrotic', fire: "Xoph's", cold: "Tul's", lightning: "Esh's", physical: "Uul-Netol's", chaos: "Chayula's" };
      const k = Object.keys(key).find(x => w.indexOf(x) >= 0); return k ? { name: (g === 'jewel' ? 'Refined ' : '') + key[k] + ' Catalyst', pct: Number(m[2]), kind: k } : null;
    }
    /** cfg: {unrevealedSide: 'prefix'|'suffix' (used when the item text does not say), bone: 'Preserved Collarbone'|..., boss: 'ulaman'|'amanamu'|'kurgal'|null} */
    function stateFromInfo(info, cfg) {
      if (!info || !info.slug) return null;
      cfg = cfg || {};
      const mods = [], q = info.quality ? 1 + info.quality.pct / 100 : 0;
      for (const x of info.mods) {
        if (x.m) mods.push({ m: x.m, fr: !!x.fr, de: !!x.de, cr: !!x.cr, at: x.m._cl ? rollOf(x.m, x.parts || [x.text], q, info.quality && info.quality.kind) : null });   // at: how high it rolled, 0 to 1
        else if (x.placeholder) mods.push({ m: unrevealedMod(x.side || cfg.unrevealedSide || SUFFIX), fr: false, de: true });
      }
      const st = { slug: info.slug, base: info.base, ilvl: info.ilvl, rarity: info.rarity === 'magic' ? 'magic' : info.rarity === 'normal' ? 'normal' : 'rare', mods, quality: info.quality || null, socks: info.socks || 0 };
      if ((info.extras || []).some(x => /additional Crafted Modifier/i.test(x.text)) || mods.filter(x => x.cr).length > 1) st.xc = true;
      if (info.corrupted) { st.sealed = true; const c = corruptOf(info); if (c) st.en = c.list; }
      st.lvl4 = !!(st.quality && st.quality.pct >= FOUR && mods.some(x => { const l = lvl3(x.m); return l && l.cat === st.quality.name; }));
      if (mods.some(isUnrevealed)) {
        const bn = (cfg.bone && OPS.has(cfg.bone) && OPS.get(cfg.bone).slugs && OPS.get(cfg.bone).slugs.includes(info.slug)) ? cfg.bone : defaultBone(info.slug);
        const bone = OPS.get(bn); st.reveal = { floor: Math.max((bone && bone.floor) || 1, cfg.mark ? markMin(info.ilvl) : 1), boss: (cfg.boss && bossOmenOk(cfg.boss, info.slug)) ? cfg.boss : null, bone: bn };
      }
      return st;
    }
    function freshState(slug, baseName, ilvl) {
      const base = G[slug].bases.get(baseName) || [...G[slug].bases.values()][0];
      return { slug, base, ilvl, rarity: 'normal', mods: [] };
    }

    // ---------- strategies ----------
    // Something nobody has listed is planned with like anything else (owner, 28 Dec 2026): it counts for 0, it can lead, and every plan or reroll that
    // uses one names it in noPrice, so the page can say which cost is left out. It used to rule a route out, or list it last.
    const CEIL = 3, P = n => { const v = price(n); return v == null && n ? 0 : v; };
    const unlisted = L => [...new Set(L.map(n => (CAT_USE.exec(n) || [])[2] || n))].filter(n => n && n !== REVEAL_OP && price(n) == null);
    // ---------- before you sell: quality, sockets, Divine Orb, sanctifying, corrupting ----------
    // Rules checked 22 Dec 2026 against the game data and poe2brain: quality stops at 20% (more on bases that say so) and a use adds 5 / 2 / 1% on
    // a normal / magic / rare item (more at low item levels); two sockets on body armour and two-handers, one on other armour and weapons;
    // Sanctification multiplies every value by 0.78 to 1.22 and locks the item; a Vaal Orb has four equally likely results.
    const FIN = {
      armour: /^(Body_Armours|Helmets|Gloves|Boots|Shields|Foci|Bucklers|Focus)/, martial: /Swords|Axes|Maces|Spears|Claws|Daggers|Quarterstaves|Flails|Bows|Crossbows|Talismans|Traps/, caster: /^(Wands|Staves|Sceptres)/, twoHand: /^Two_Hand|^(Bows|Crossbows|Quarterstaves|Staves|Talismans)/
    };
    /** Vaal Infusers: quality up to 10 points past the item's own maximum, by kind of item (the game's text, 1.0.1). Each use adds quality, then may corrupt,
        which only locks the item. The game does not publish how often: a player's test of 1,734 uses (patch 0.4) found 5% for each point past the maximum, so
        the first never does, and 2 points in place of 1 about one time in five (one in six, says the wiki). No item goes past 50%. Used until it locks or is full: how many it takes, the quality it ends on,
        how often it gets there and how often it comes out unlocked. */
    const INFUSE = { armour: "Vaal Armourer's Infuser", martial: "Vaal Blacksmith's Infuser", caster: "Vaal Arcanist's Infuser", jewellery: 'Vaal Catalysing Infuser' }, INF_MAX = 10, INF_RISK = 0.05, INF_TWO = 0.2;
    function infuseOdds(past, top = INF_MAX) {
      const F = [], end = k => ({ uses: 0, end: k, full: k >= top ? 1 : 0, open: k >= top ? 1 : 0 });
      for (let k = top; k >= past; k--) {
        if (k === top) { F[k] = end(k); continue; }
        const o = { uses: 1, end: 0, full: 0, open: 0 }, c = INF_RISK * k;
        for (const [j, w] of [[k + 1, 1 - INF_TWO], [Math.min(top, k + 2), INF_TWO]]) { const go = F[j], lock = end(j); o.uses += w * (1 - c) * go.uses; o.end += w * (c * lock.end + (1 - c) * go.end); o.full += w * (c * lock.full + (1 - c) * go.full); o.open += w * (1 - c) * go.open; }
        F[k] = o;
      }
      return F[past];
    }
    // ---------- a corrupted item: Atziri's orbs still work on it (31 Dec 2026) ----------
    // Orbs of Sacrifice (the game's text): one corruption enchantment of a rare gets better, a random modifier goes. Each enchantment once (the wiki). The words before and after are the game's own (DATA.corrupt).
    // Architect's Orb: half the time the item is destroyed, else it gets a second enchantment of another group and is Twice Corrupted, for good. No socket, no new rolls. 91 of 199 counted by a player survived.
    const SACRIFICE = [[/^(Rings|Amulets|Belts)$/, "Kamasa's Orb of Sacrifice"], [/^(Body_Armours|Helmets|Gloves|Boots|Shields|Bucklers|Foci)/, "Kopec's Orb of Sacrifice"], [/^(Time-Lost_)?(Ruby|Emerald|Sapphire|Diamond)$/, "Yugul's Orb of Sacrifice"], [/./, "Yaomac's Orb of Sacrifice"]], ARCHITECT = "Architect's Orb", ARCH_LIVES = 0.5;
    const enTpl = t => normTemplate(String(t).replace(/\ban additional\b/i, '1 additional')).replace(/s\b/g, ''), corruptRows = base => { const tg = new Set(base.tags.concat('default')); return (DATA.corrupt || []).map((r, i) => ({ i, tags: r[0], n: r[1], u: r[2], g: r[3] })).filter(r => { const t = r.tags.find(x => tg.has(x.replace('!', ''))); return !!t && t[0] !== '!'; }); };
    /** null when the item is not one of these orbs' kind. list: its corruption enchantments ({ i, text, up: already the better one, u: what it would become, g }), pool: what a second one could be. */
    function corruptOf(info) {
      if (!info || !info.base || !/^(Twice )?Corrupted$/i.test(info.locked || '') || !(DATA.corrupt || []).length) return null;
      const rows = corruptRows(info.base), list = [];
      for (const x of info.extras) {
        if (x.kind !== 'enchant') continue; const t = enTpl(x.text.replace(/\([^)]*\)/g, '')), v = valuesOf(x.text.replace(/\ban additional\b/i, '1 additional')); let hit = null;
        for (const r of rows) for (const k of ['n', 'u']) { if (hit || !r[k] || enTpl(r[k]) !== t) continue; if (distance(v, rangesOf(r[k].replace(/\ban additional\b/i, '1 additional'))) < 1e-9) hit = { i: r.i, text: x.text, up: k === 'u', u: k === 'n' ? r.u : null, g: r.g }; }
        if (hit) list.push(hit);
      }
      const twice = /^Twice/i.test(info.locked), rare = info.rarity === 'rare';
      return { list, twice, orb: rare ? SACRIFICE.find(x => x[0].test(info.slug))[1] : null, arch: !twice && list.length < 2 && info.rarity !== 'unique' ? ARCHITECT : null, lives: ARCH_LIVES, pool: twice ? [] : rows.filter(r => !list.some(x => x.g === r.g)) };
    }
    /** Where a rolled mod sits in its own range: 0 = the lowest roll, 1 = the highest. null when its numbers are fixed. */
    function rollOf(m, parts, q, kind) {
      const cl = m._cl || []; let s = 0, n = 0;
      cl.forEach((c, k) => { const v = valuesOf(parts[k] || ''); c.r.forEach((r, i) => { if (r[1] - r[0] < 1e-9 || v[i] === undefined) return; const raw = v[i] / q, x = q && kind && QUAL[kind].test(parts[k].toLowerCase()) && raw >= r[0] * 0.97 && raw <= r[1] * 1.03 ? raw : v[i]; s += Math.max(0, Math.min(1, (x - r[0]) / (r[1] - r[0]))); n++; }); });
      return n ? s / n : null;
    }
    /** +3 to Level of all Spell, Melee or Minion Skills reads +4 once the matching quality reaches 34% (3 x 1.34 = 4.02). The Projectile and
        Trap ones carry no tag that a catalyst boosts. The cap is 20%, and Essence of the Breach adds a fractured +20% to it. */
    const LVL_CAT = { Spell: 'Sibilant Catalyst', Melee: 'Reaver Catalyst', Minion: 'Necrotic Catalyst' }, FOUR = 34, BREACH = 'Essence of the Breach';
    function lvl3(m) { const x = m && /^\+3 to Level of all (Spell|Melee|Minion) Skills$/.exec(m.txt); return x ? { txt: m.txt, cat: LVL_CAT[x[1]], kind: x[1] } : null; }
    const ALDUR = { 'Passion of Aldur': 'Fire', 'Breath of Aldur': 'Cold', 'Ire of Aldur': 'Lightning' }, ALDUR_ON = /transforms all [^\n]*modifiers/i;   // Betrayal of Aldur (Chaos) is left out: buyers of Chaos weapons are few, and no mod of this data reads that
    /** the weapon's own flat damage of another element, in the same tier */
    function elemTwin(slug, m, to) { const e = /^LocalAdded(Fire|Cold|Lightning)Damage(TwoHand)?\d+_*$/.exec(m.id); return !e || e[1] === to ? null : G[slug].pools.normal.find(q => q.lvl === m.lvl && new RegExp('^LocalAdded' + to + 'Damage' + (e[2] || '') + '\\d+_*$').test(q.id)) || null; }
    function finish(text, info, targets, value) {
      if (!info || !info.base || !G[info.slug].loaded || info.rarity === 'unique') return null;
      const slug = info.slug, out = { locked: info.locked || (info.corrupted ? 'Corrupted' : null), rarity: info.rarity }, per = info.rarity === 'normal' ? 5 : info.rarity === 'magic' ? 2 : 1;
      const T = String(text || ''), mods = info.mods.filter(x => x.m), n = price;
      const armour = FIN.armour.test(slug), caster = FIN.caster.test(slug), martial = !caster && FIN.martial.test(slug), grp = catGroup(slug);
      const want = x => !(targets || []).length || targets.some(t => t.ids.has(x.m.id));
      // quality
      const qm = /^Quality(?: \(([^)]*)\))?:\s*\+?(\d+)%/im.exec(T), has = qm ? Number(qm[2]) : 0;
      const more = [...info.implicits.map(x => x.text), ...info.mods.map(x => x.text || ''), ...implicitsOf(info.base.n)].map(t => /\+(\d+)% to Maximum Quality/i.exec(t)).filter(Boolean)[0], max = 20 + (more ? Number(more[1]) : 0);
      let orb = armour ? "Armourer's Scrap" : martial ? "Blacksmith's Whetstone" : caster ? "Arcanist's Etcher" : null, gain = null, from = has;
      if (armour) gain = 'defences'; else if (martial) { gain = 'physical damage'; out.physWeapon = mods.some(x => /physical damage/i.test(x.m.txt) && !/leech/i.test(x.m.txt) && want(x)); } else if (caster) gain = 'the skill it grants';
      else if (grp) {
        // the catalyst that lifts the most of the mods worth having
        const sc = Object.entries(CATALYSTS[grp]).map(([nm, fams]) => ({ nm, L: mods.filter(x => want(x) && !x.fr && fams.includes(baseFam(x.m.fam)) !== ODD(nm, x.m.id) && !/^IncreaseSocketedGemLevel/.test(x.m.fam)) })).filter(x => x.L.length && n(x.nm) != null).map(x => Object.assign(x, { w: x.L.reduce((s, y) => s + (value ? value(y.m.fam) : 1), 0) })).sort((a, b) => b.w - a.w || n(a.nm) - n(b.nm))[0];
        const l3 = grp === 'jewellery' && mods.map(x => lvl3(x.m)).find(Boolean); if (l3 && max >= 34 && n(l3.cat) != null) { orb = l3.cat; gain = l3.txt; from = info.quality && info.quality.name === l3.cat ? has : 0; if (from < FOUR) out.four = l3; if (has && !from) out.swaps = info.quality ? info.quality.name : 'other quality'; }
        else if (sc) { orb = sc.nm; gain = sc.L.map(x => x.text).join(', '); out.lifts = sc.L.length; from = info.quality && info.quality.name === sc.nm ? has : 0; if (has && !from) out.swaps = info.quality ? info.quality.name : 'other quality'; }
      }
      if (orb) { const uses = Math.ceil(Math.max(0, (out.four && from < FOUR ? FOUR : max) - from) / per); out.quality = { orb, from, has, max, uses, gain, cost: n(orb) == null ? null : uses * n(orb) }; }
      // a rune of Aldur (the game's text): every Fire, Cold and Lightning mod of a rare weapon becomes the equivalent one of its element, once and for good. The same tier of Fire has the higher numbers
      if (martial && info.rarity === 'rare' && !ALDUR_ON.test(T)) {
        out.turn = Object.entries(ALDUR).filter(([r]) => n(r) != null).map(([rune, to]) => ({ rune, to, cost: n(rune), swaps: mods.map(x => [x.m, elemTwin(slug, x.m, to)]).filter(y => y[1]) })).filter(x => x.swaps.length);
      }
      // past the maximum: only once the item is rare and that quality does something (skill levels: 3 x 1.5 still reads +4)
      const inf = INFUSE[armour ? 'armour' : martial ? 'martial' : caster ? 'caster' : /^(Rings|Amulets)$/.test(slug) ? 'jewellery' : ''];
      if (inf && orb && info.rarity === 'rare' && !caster && !(martial && !out.physWeapon)) {
        const at = Math.max(max, from), top = Math.max(0, Math.min(INF_MAX, 50 - max)), past = Math.min(top, at - max), o = infuseOdds(past, top), c = n(inf), lv = /^\+3 to Level/.test(gain || '');
        out.infuse = { orb: inf, from: at, max: max + top, gain, lifts: out.lifts, done: past >= top, none: lv, raised: max > 20, uses: o.uses, end: max + o.end, full: o.full, open: o.open, cost: c == null ? null : o.uses * c };
      }
      // sockets
      if (canSocket(slug)) {
        const have = socketsIn(T), cap = socketCap(slug);
        out.socket = { have, max: cap, need: Math.max(0, cap - have), orb: "Artificer's Orb", cost: n("Artificer's Orb") == null ? null : Math.max(0, cap - have) * n("Artificer's Orb") };
      }
      // rolls: a fractured mod keeps its numbers
      const q = info.quality ? 1 + info.quality.pct / 100 : 0, rolls = mods.filter(x => !x.fr).map(x => ({ x, at: rollOf(x.m, x.parts || [x.text], q, info.quality && info.quality.kind), want: want(x) })).filter(r => r.at != null), W = rolls.filter(r => r.want), L = W.length ? W : rolls;
      if (L.length) {
        const avg = L.reduce((s, r) => s + r.at, 0) / L.length; let up = 0; const rng = mulberry32(7), K = 4000; for (let i = 0; i < K; i++) { let s = 0; for (let k = 0; k < L.length; k++) s += rng(); if (s / L.length > avg) up++; }
        out.rolls = { list: L, avg, better: up / K }; out.divine = { cost: n('Divine Orb') == null ? DIV : n('Divine Orb') };
        if (info.rarity === 'rare') { const o = n('Omen of Sanctification'); out.sanctify = { cost: o == null ? null : o + out.divine.cost }; }
      }
      // corruption: what a lucky copy has to sell for, against now, for the gamble to break even (a rerolled one counted as worthless)
      const good = armour || martial ? 0.5 : grp === 'jewel' ? 0.375 : 0.25, bad = grp === 'jewel' ? 0.375 : 0.25;
      out.vaal = { cost: n('Vaal Orb'), good, bad, same: 1 - good - bad, need: (1 - (1 - good - bad)) / good, kind: armour || martial ? 'gear' : caster ? 'caster' : grp === 'jewel' ? 'jewel' : 'jewellery' };
      return out;
    }

    function unrevealedMod(side) {
      return { id: '__unrevealed_' + side, p: 'desecrated', fam: '__unrevealed', fams: [], fis: [], fi: fid('__unrevealed'), side, isP: side === PREFIX, tier: 99, lvl: 0, w: 0, sw: [], tags: [], adds: [], txt: 'Unrevealed desecrated modifier', boss: null, ix: ++MODIX, name: 'Unrevealed', stats: [] };
    }
    /** A mod on the item that is in none of the pools: it takes a slot and can be removed, and that is all that is known of it. */
    function unknownMod(side, txt, ilvl) { return Object.assign(unrevealedMod(side), { id: '__unknown_' + side, p: 'normal', fam: '__unknown', fi: fid('__unknown'), lvl: Math.min(ilvl || 60, 60), txt, name: 'Unknown', _cl: [] }); }
    const isUnrevealed = x => x.m && x.m.fam === '__unrevealed';
    function opCost(name, omens) {
      let c = name === REVEAL_OP ? 0 : P(name); if (c == null) return null; if (name === ASTRID || name === SERLE) c += P(SOCKET_ORB) || 0;
      for (const o of omens || []) { const cu = CAT_USE.exec(o), p1 = cu ? P(cu[2]) : null, p = cu ? (p1 == null ? null : p1 * Number(cu[1])) : P(o); if (p == null) return null; c += p; }
      return c;
    }
    /** The same for the page: null when a part of it has no price. */
    const listedCost = (name, omens) => (unlisted([name].concat(omens || [])).length ? null : opCost(name, omens));
    function sideOmen(kind, side) {
      if (!side) return null;
      const m = { exalt: [OM.sinExalt, OM.dexExalt], erase: [OM.sinErase, OM.dexErase], annul: [OM.sinAnnul, OM.dexAnnul], necro: [OM.sinNecro, OM.dexNecro], cryst: [OM.sinCryst, OM.dexCryst] }[kind];
      return side === PREFIX ? m[0] : m[1];
    }
    // A side omen only earns its price when the orb could otherwise land on the other side: an add needs room on the other
    // side, a removal needs something removable there. Otherwise the result is the same without it (21 Dec 2026).
    const otherSide = sd => (sd === PREFIX ? SUFFIX : PREFIX);
    function addOmenNeeded(state, sd) { return !!sd && openOn(state)[otherSide(sd)] > 0; }
    function removeOmenNeeded(state, sd) { return !!sd && state.mods.some(x => x.m && !x.fr && x.m.side === otherSide(sd)); }
    /** The side with no missing target on it, when all of them are on the other one. both: a goal that a good mod on either side meets. */
    function blockSide(miss) { const p = miss.some(t => t.both || t.side === PREFIX), s = miss.some(t => t.both || t.side === SUFFIX); return p && !s ? SUFFIX : s && !p ? PREFIX : null; }
    function missingTargets(state, targets) { return targets.filter(t => !targetSatisfied(state, t)); }
    /** Why a goal can never be met from this item, by the rules of the game: { side } more wanted mods than that side holds, { pair } two that shut each other out, { lock } a fractured
     *  mod in the way. null: nothing forbids it. A plan that never finished says how unlikely it is, not that it cannot be (1 Jan 2027). */
    function cannotBe(state, targets) {
      const one = t => { const L = POOLS.flatMap(p => G[state.slug].pools[p]).filter(m => t.ids.has(m.id)); return new Set(L.length ? L[0].fams.filter(f => L.every(m => m.fams.includes(f))) : []); }, F = targets.map(one), [mp, ms] = maxSlots(state, 'rare');
      for (const sd of [PREFIX, SUFFIX]) {
        const T = targets.filter(t => t.side === sd), room = sd === PREFIX ? mp : ms; if (T.length > room) return { side: sd, room };
        const lock = state.mods.find(x => x.fr && x.m.isP === (sd === PREFIX) && !T.some(t => t.ids.has(x.m.id)) && (T.length >= room || targets.some((t, i) => t.side === sd && x.m.fams.some(f => F[i].has(f))))); if (lock) return { lock };
      }
      for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) if ([...F[i]].some(f => F[j].has(f))) return { pair: [targets[i], targets[j]] };
      return null;
    }
    const boneFull = (s, sd) => { const o = openOn(s); return sd ? o[sd] <= 0 : o.prefix <= 0 && o.suffix <= 0; };
    const necroNeeded = (s, sd) => addOmenNeeded(s, sd) || (boneFull(s, sd) && removeOmenNeeded(s, sd));
    function openOn(state) { let p = 0; const L = state.mods; for (let i = 0; i < L.length; i++) if (L[i].m.isP) p++; return { prefix: state.base.mp - p, suffix: state.base.ms - L.length + p }; }

    /** Strategy descriptor. params:
     *  opener: 'alch' | 'tar' | 'ess:<essenceName>'; t: exalt tier 0-2; tc: chaos tier 0-2; sided: bool;
     *  fix: 'none'|'annul'|'chaos'; whittle: bool; erase: bool; fracture: bool;
     *  desec: null | {bone, boss, sided, echoes, reset} ; */
    /** The route as ordered steps: [{op, omens:[...], note}] with exact orb and omen names. */
    /** With U (what the simulation did, see noteUse) only the parts the item really needs are listed, in the order they come up. */
    function strategyParts(p, np, U) {
      const parts = []; const oneOf = a => a.join(' or ');
      const add = (k, op, omens, note) => parts.push({ k, op, omens: omens || [], note: note || '' });
      if (p.smart) return smartUse(U).sort((a, b) => b.each - a.each).slice(0, 4).map(x => ({ k: x.k, op: x.op, omens: [], note: '', share: 1 }));
      const om = (l, any) => (l && l.length ? [oneOf(l)] : np && U ? [] : [any]);
      if (p.desec && p.desec.reveal) add('desec', REVEAL_OP, p.desec.echoes ? [OM.echoes] : []);
      else if (p.desec) {
        const oms = [];
        if (p.desec.sided) oms.push(...om(np && np.necro, 'Omen of Sinistral/Dextral Necromancy'));
        if (p.desec.boss) oms.push(BOSS_OMEN[p.desec.boss]);
        if (p.desec.echoes) oms.push(OM.echoes);
        add('desec', 'Desecrate: ' + p.desec.bone, oms, p.desec.reset && (!U || np.light) ? 'redo a useless reveal with Orb of Annulment + ' + OM.light : '');
      }
      if (p.desec && p.desec.redo) add('over', p.desec.redo, np && U && U.k.over ? Object.keys(U.k.over.omens).slice(0, 1) : ['Omen of Sinistral/Dextral Crystallisation'], 'overwrites a useless reveal, so another bone can go on');
      if (p.opener === 'alch') add('open', 'Orb of Alchemy');
      else if (p.opener === 'tar') { for (const k of ['transmute', 'augment', 'regal']) add('open', openOrb(k, p.to)); }
      else if (p.opener && p.opener.startsWith('ess:')) { add('open', TIER_NAMES.transmute[0]); add('open', p.opener.slice(4)); }
      if (p.fracture) add('frac', 'Fracturing Orb');
      if (p.forcedOp && p.cryst) add('prep', TIER_NAMES.exalt[p.t], np && !np.exalt.length ? [] : ['Omen of Sinistral/Dextral Exaltation'], 'only if there is no junk mod yet: adds one on the side away from the target');
      if (p.free && p.free.rune) add('rune', ASTRID, [], 'lets a second essence or alloy mod on');
      else if (p.free) add('free', p.free.op, p.free.annul ? om(np && np.annul, 'Omen of Sinistral/Dextral Annulment') : [], p.free.up ? 'on the essence mod: up a tier, fractured, and the slot is free again' : p.free.annul ? 'takes the essence mod off, so its slot is free again' : 'on the essence mod: swaps it for a fractured one, so its slot is free again');
      if (p.forcedOp) add('forced', p.forcedOp, p.cryst ? om(np && np.cryst, 'Omen of Sinistral/Dextral Crystallisation') : [], 'removes a random ' + (p.cryst && np && np.cryst.length === 1 ? (np.cryst[0] === OM.sinCryst ? 'prefix' : 'suffix') : p.cryst && !(np && U && !np.cryst.length) ? 'mod on the omen\'s side' : 'mod') + ' and adds the target mod');
      if (p.blk) add('blk', 'Exalted Orb', [np && np.fill ? np.fill : 'Omen of Sinistral/Dextral Exaltation'], 'blocking: fills the side you want nothing on');
      if (p.cat) add('cat', TIER_NAMES.exalt[p.t], p.catN ? [CAT_OMEN, p.catN + ' × ' + p.cat] : [CAT_OMEN], p.catN ? 'the catalysts go on first; one orb' : 'uses the ' + p.cat + ' quality already on it; one orb');
      add('fill', TIER_NAMES.exalt[p.t], (p.sided && !(np && !np.exalt.length) ? [np && np.exalt.length ? (np.exalt.length > 1 && np.exaltFirst && np.exalt.includes(np.exaltFirst) ? np.exaltFirst + ' first, then ' + np.exalt.find(n => n !== np.exaltFirst) : oneOf(np.exalt)) : 'Omen of Sinistral/Dextral Exaltation'] : []).concat(p.dbl && !(np && !np.dbl) ? [DBL_OMEN] : []), p.dbl && !(np && !np.dbl) ? 'two mods an orb while two slots are open' : '');
      if (p.flux) add('flux', p.fluxOp || FLUX, [], p.fluxOp && p.fluxOp !== FLUX ? `turns another elemental resistance into ${FLUXES[p.fluxOp].toLowerCase()} resistance` : 'turns the elemental resistance into chaos resistance');
      if (p.forge != null) add('forge', p.forgeName + (p.forgeAll ? ' on every mod you do not want' : ' on a junk mod'), [], p.forgeAll ? 'one on each, then one reforge rerolls them all' : 'swaps it for a fractured reveal at the Reforging Bench');
      if (p.fix === 'chaos') {
        const oms = []; if (p.whittle) oms.push(OM.whittling);
        if (p.erase) oms.push(...om(np && np.erase, 'Omen of Sinistral/Dextral Erasure'));
        add('fix', TIER_NAMES.chaos[p.tc], oms);
      } else if (p.fix === 'annul') add('fix', 'Orb of Annulment', om(np && np.annul, 'Omen of Sinistral/Dextral Annulment'));
      if (!U) return parts;
      const at = k => U.k[k].at / U.k[k].runs;
      const L = parts.filter(x => useOf(U, x.k) && (x.k !== 'open' || U.k.open.ops[x.op])).map((x, i) => ({ x, i })).sort((a, b) => at(a.x.k) - at(b.x.k) || a.i - b.i).map(o => o.x);
      const pi = L.findIndex(x => x.k === 'prep'), fi = L.findIndex(x => x.k === 'forced'); if (pi > fi && fi >= 0) L.splice(fi, 0, L.splice(pi, 1)[0]);   // the spare mod always goes on first
      for (const x of L) x.share = U.k[x.k].runs / U.N;
      return L.length ? L : parts;
    }
    function strategyName(p, np, U) {
      if (p.smart) return SMART;
      return strategyParts(p, np, U).map(x => x.op + (x.omens.length ? ' + ' + x.omens.join(' + ') : '') + (x.note ? ' (' + x.note + ')' : '')).join(' → ');
    }
    /** Does a route avoid everything the user left out (ex)? A reveal cannot be skipped. */
    function allowedRoute(p, ex) {
      if (!ex) return true; if (ex.only && p.opener !== ex.only) return false;   // only: the one way to open
      const d = p.desec && !p.desec.reveal ? p.desec : null;
      if (ex.omens && (p.sided || p.blk || p.dbl || p.cat || p.cryst || p.whittle || p.erase || p.fix === 'annul' || (p.desec && (p.desec.echoes || (d && (d.sided || d.boss || d.reset)))))) return false;
      if (ex.desec && d) return false;
      if (ex.forge && (p.forge != null || (p.free && !p.free.annul && !p.free.rune))) return false;
      if (ex.omens && p.free && p.free.sided) return false;
      if (ex.essence && ((p.opener && p.opener.startsWith('ess:')) || p.forcedOp)) return false;
      if (ex.fracture && p.fracture) return false;
      if (ex.chaos && p.fix === 'chaos') return false;
      return true;
    }
    /** The exact omens a route uses, resolved against the item's missing targets (sides decide Sinistral vs Dextral). */
    function omenPlan(p, state, targets, U) {
      const out = omenGuess(p, state, targets); if (!U) return out;
      const got = (ks, l) => l.filter(n => ks.some(k => useOf(U, k) && U.k[k].omens[n] >= RARE_STEP * U.N)), has = (k, n) => got([k], [n]).length > 0;
      out.exalt = got(['fill', 'prep', 'cat'], [OM.sinExalt, OM.dexExalt]); out.necro = got(['desec'], [OM.sinNecro, OM.dexNecro]); out.cryst = got(['forced'], [OM.sinCryst, OM.dexCryst]);
      out.erase = got(['fix'], [OM.sinErase, OM.dexErase]); out.annul = got(['fix', 'free'], [OM.sinAnnul, OM.dexAnnul]); out.whittle = has('fix', OM.whittling);
      out.fill = got(['blk'], [OM.sinExalt, OM.dexExalt])[0] || null; if (!useOf(U, 'blk')) out.fillSide = null;
      out.dbl = has('fill', DBL_OMEN); if (!useOf(U, 'cat')) { out.cat = null; out.catN = 0; }
      out.light = has('desec', OM.light); if (!useOf(U, 'desec')) { out.boss = null; out.echoes = false; out.bossTargets = []; }
      return out;
    }
    function omenGuess(p, state, targets) {
      const ctx = buildCtx(state, targets);
      const miss = missingTargets(state, targets); const pool = miss.length ? miss : targets;
      const sidesOf = ts => [PREFIX, SUFFIX].filter(sd => ts.some(t => t.side === sd));
      const out = { exalt: [], erase: [], annul: [], necro: [], cryst: [], fill: null, fillSide: null, dbl: !!p.dbl, cat: p.cat || null, catN: p.catN || 0, boss: null, echoes: false, light: false, whittle: false, bossTargets: [] };
      const all = sidesOf(pool);
      if (p.sided) out.exalt = all.filter(sd => addOmenNeeded(state, sd)).map(sd => sideOmen('exalt', sd));
      {  // which of the two goes first on the item as it is now: the policy's rule (most missing targets with room, prefix on a tie)
        const open = openOn(state), cnt = { prefix: 0, suffix: 0 }; miss.forEach(t => { if (open[t.side] > 0) cnt[t.side]++; });
        out.exaltFirst = cnt.prefix || cnt.suffix ? sideOmen('exalt', cnt.prefix >= cnt.suffix ? PREFIX : SUFFIX) : null;
      }
      if (p.blk) { out.fillSide = blockSide(miss); out.fill = out.fillSide && sideOmen('exalt', out.fillSide); }
      if (p.fix === 'chaos') { out.whittle = !!p.whittle; if (p.erase) out.erase = all.map(sd => sideOmen('erase', sd)); }
      if (p.fix === 'annul') out.annul = all.map(sd => sideOmen('annul', sd));
      if (p.free && p.free.sided && hasCrafted(state)) out.annul = [sideOmen('annul', state.mods[craftedIdx(state)].m.side)];
      if (p.cryst) {  // the removal goes to the side holding junk: usually the side with fewer targets
        const nP = targets.filter(t => t.side === PREFIX).length, nS = targets.filter(t => t.side === SUFFIX).length;
        out.cryst = [sideOmen('cryst', nP <= nS ? PREFIX : SUFFIX)];
        const fop = OPS.get(p.forcedOp), fm = fop && forcedMod(state, fop, wantSet(missingTargets(state, targets)));
        if (fm && addOmenNeeded(state, otherSide(fm.side))) out.exalt = [...new Set(out.exalt.concat([sideOmen('exalt', otherSide(fm.side))]))];
      }
      if (p.desec) {
        out.echoes = !!p.desec.echoes;
        if (!p.desec.reveal) {
          const open = openOn(state);
          let dm = pool.filter(t => ctx.inDesecPool.get(t) && (state.rarity !== 'rare' || open[t.side] > 0));
          if (!dm.length) dm = pool.filter(t => ctx.inDesecPool.get(t));
          if (p.desec.sided) out.necro = sidesOf(dm).filter(sd => necroNeeded(state, sd)).map(sd => sideOmen('necro', sd));
          if (p.desec.boss) { out.boss = BOSS_OMEN[p.desec.boss]; out.bossTargets = pool.filter(t => t.desecOnly); }
          out.light = !!p.desec.reset;
        }
      }
      return out;
    }

    /** An alloy put over mod d, with the omen for its side when that is needed: only when nothing else can go. null when something could. */
    function overwrite(state, op, d) {
      for (const sd of isEmotion(op) ? [null] : [null, d.m.side]) { const L = givesUp(state, op, sd); if (L.length === 1 && state.mods[L[0]] === d) return { op, omens: sd ? [sideOmen('cryst', sd)] : [], k: 'over' }; }
      return null;
    }
    /** Policy: given the state, return the next action {op, omens} or null to stop. */
    function policy(p, ctx, state) {
      const { targets } = ctx;
      let miss = missingTargets(state, targets);
      if (!miss.length) return null;
      if (state.mods.some(isUnrevealed)) return { op: REVEAL_OP, omens: p.desec && p.desec.echoes ? [OM.echoes] : [] };
      // ---- bring item to rare ----
      if (state.rarity === 'normal') {
        if (p.opener === 'alch') return { op: 'Orb of Alchemy', omens: [] };
        if (p.opener && p.opener.startsWith('ess:')) return { op: openOrb('transmute', p.to), omens: [] };
        return { op: openOrb('transmute', p.to), omens: [] };
      }
      if (state.rarity === 'magic') {
        if (p.opener && p.opener.startsWith('ess:')) return { op: p.opener.slice(4), omens: [] };
        if (state.mods.length < 2 && p.augMagic !== false) {
          // augment only if it can still help (open slot exists in magic)
          const [pc, sc] = counts(state);
          if (pc < 1 || sc < 1) return { op: openOrb('augment', p.to), omens: [] };
        }
        return { op: openOrb('regal', p.to), omens: [] };
      }
      if (p.smart) return p.smart.act(state);
      // ---- rare ----
      // Void Flux: once it is sure to hit. 'last' keeps it until everything else is on, so a try that fails does not pay for it
      if (p.flux && !targetSatisfied(state, ctx.fx.t) && fluxSure(state, ctx.fx)) { if (p.flux !== 'last' || miss.length === 1) return { op: ctx.fx.op, omens: [], k: 'flux' }; miss = miss.filter(t => t !== ctx.fx.t); }
      const open = openOn(state);
      // fracture lock
      if (p.fracture && !state.mods.some(x => x.fr) && state.mods.filter(x => !x.de).length >= 4 &&
        state.mods.some(x => targets.some(t => inSet(t.ids, x.m)))) return { op: 'Fracturing Orb', omens: [] };
      // desecration prelude: any missing target can be offered in the Well of Souls pick-of-three
      const mark = markIdx(state);
      if (p.desec && !p.desec.reveal && mark >= 0 && !state.mods[mark].fr && miss.some(t => (t.both || t.side === state.mods[mark].m.side) && ctx.inDesecPool.get(t))) return { op: p.desec.bone, omens: p.desec.echoes ? [OM.echoes] : [] };
      if (p.desec && !p.desec.reveal && mark < 0 && !state.mods.some(x => x.de)) {
        // no room: the bone takes a random mod off, so only with junk there
        const over = (p.fix === 'annul' || ctx.full || p.desec.redo) && (p.desec.sided || boneFull(state)), junky = sd => state.mods.some(x => !x.fr && x.m.side === sd && !targets.some(t => inSet(t.ids, x.m)));
        const dm = miss.filter(t => (open[t.side] > 0 || (over && junky(t.side))) && ctx.inDesecPool.get(t));
        if (dm.length) {
          const t = dm[0]; const sd = t.side;
          const omens = [];
          if (p.desec.sided && necroNeeded(state, sd)) omens.push(sideOmen('necro', sd));
          if (p.desec.boss) omens.push(BOSS_OMEN[p.desec.boss]);
          if (p.desec.echoes) omens.push(OM.echoes);
          return { op: p.desec.bone, omens };
        }
      }
      // reset a useless desecrated mod
      if (p.desec && p.desec.reset && state.mods.some(x => x.de) && !state.mods.some(x => x.de && targets.some(t => inSet(t.ids, x.m)))) {
        // need an annul with Omen of Light
        return { op: 'Orb of Annulment', omens: [OM.light] };
      }
      // The cheap way: an alloy over the dud, when nothing wanted can go in its place. The next bone then goes in the free slot, or takes the alloy's mod
      if (p.desec && p.desec.redo && !hasCrafted(state)) {
        const d = state.mods.find(x => x.de); if (d && !isUnrevealed(d) && !targets.some(t => inSet(t.ids, d.m))) { const a = overwrite(state, p.desec.redo, d); if (a) return a; }
      }
      // Alloy / Perfect Essence: removes a mod and adds its own guaranteed mod. Use it once a junk mod is there to remove,
      // with a Crystallisation omen pointing the removal at the side that has junk (on the forced mod's side if that is full).
      if (p.forcedOp) {
        const fop = OPS.get(p.forcedOp), fm = fop && forcedMod(state, fop, wantSet(missingTargets(state, targets)));
        if (fm && miss.some(t => t.ids.has(fm.id)) && hasCrafted(state)) {
          // the one essence slot is taken: free it if this route does that, otherwise this mod can only come from the other orbs
          const x = state.mods[craftedIdx(state)], locked = state.mods.some(y => y.fr);
          if (p.free && p.free.rune) { if (!state.xc && !miss.some(t => !t.ids.has(fm.id) && open[t.side] > 0)) return { op: ASTRID, omens: [], k: 'rune' }; }   // the dear part goes on last
          else if (p.free && p.free.annul) { if (!x.fr) return { op: p.free.op, omens: p.free.sided && removeOmenNeeded(state, x.m.side) ? [sideOmen('annul', x.m.side)] : [], k: 'free' }; }
          else if (p.free && !locked) return { op: p.free.op, omens: [], k: 'free' };
        } else if (fm && miss.some(t => t.ids.has(fm.id))) {
          const junk = sd => state.mods.filter(x => !x.fr && x.m.side === sd && !targets.some(t => inSet(t.ids, x.m))).length;
          const [mp, ms] = maxSlots(state, 'rare'); const [pc, sc] = counts(state);
          const full = fm.side === PREFIX ? pc >= mp : sc >= ms;
          let sd = full ? fm.side : (junk(PREFIX) >= junk(SUFFIX) ? PREFIX : SUFFIX);
          if (junk(sd) > 0) return { op: p.forcedOp, omens: p.cryst && removeOmenNeeded(state, sd) ? [sideOmen('cryst', sd)] : [] };
          // no junk to remove yet: exalt onto the side away from the forced mod (Sinistral/Dextral Exaltation), so the
          // Crystallised removal has something to take that is not a target (poe2brain's planner does the same)
          const away = fm.side === PREFIX ? SUFFIX : PREFIX, room = away === PREFIX ? mp - pc : ms - sc;
          if (p.cryst && room > 0 && !(fm.side === PREFIX ? pc >= mp : sc >= ms)) return { op: TIER_NAMES.exalt[p.t], omens: addOmenNeeded(state, away) ? [sideOmen('exalt', away)] : [], k: 'prep' };
        }
      }
      // fill phase: exalt toward a missing target that still has room on its side
      const fillable = miss.filter(t => open[t.side] > 0);
      if (fillable.length) {
        // blocking: fill the side nothing is wanted on with cheap orbs, so every better orb after that must land on the other
        const off = p.blk ? blockSide(miss) : null;
        if (off && open[off] > 0) return { op: TIER_NAMES.exalt[0], omens: addOmenNeeded(state, off) ? [sideOmen('exalt', off)] : [], k: 'blk' };
        let side = null;
        if (p.sided) {
          // side with most missing targets that still has room
          const cnt = { prefix: 0, suffix: 0 }; for (const t of fillable) cnt[t.side]++;
          side = cnt.prefix >= cnt.suffix ? PREFIX : SUFFIX; if (!cnt[side]) side = cnt.prefix ? PREFIX : SUFFIX;
        }
        const omens = addOmenNeeded(state, side) ? [sideOmen('exalt', side)] : [];
        // catalyst quality is spent on one Exalted Orb: the first one that can land a wanted mod it favours
        if (p.cat && !state.catUsed && fillable.some(t => (!side || t.side === side) && CAT_FAMS[p.cat].has(baseFam(t.fam)))) omens.push(CAT_OMEN, p.catN + ' × ' + p.cat);
        // two mods from one orb: only while both can still land where they are wanted
        else if (p.dbl && (side ? open[side] : open.prefix + open.suffix) >= 2) omens.push(DBL_OMEN);
        return { op: TIER_NAMES.exalt[p.t], omens };
      }
      // fix phase
      // Forgemark: swap the best junk mod for a fractured reveal, once, while nothing is fractured yet
      if (p.forge != null && p.forgeName && !state.mods.some(x => x.fr)) {
        const fop = OPS.get(p.forgeName);
        if (fop && !(fop.maxIlvl != null && state.ilvl > fop.maxIlvl)) {
          const b = forgeBest(state, fop.floor || 1, ctx.missIds(state), ctx.want);
          if (b && b.p > 0) {
            // the 'all' version marks every mod you do not want, so the one reforge rerolls every slot you do not need
            if (p.forgeAll) { const v = forgeVictims(state, ctx.want); if (v.length > 1) return { op: p.forgeName, omens: [], marks: v }; }
            return { op: p.forgeName, omens: [] };
          }
        }
      }
      if (p.fix === 'chaos') {
        // Chaos is a limited gamble, not a loop: after the per-item cap the attempt ends (and is costed as a failure).
        if (ctx.maxChaos != null && (ctx.chaosUsed || 0) >= ctx.maxChaos) return null;
        const omens = [];
        if (p.whittle) omens.push(OM.whittling);
        if (p.erase) {
          // erase on the side that is full of junk and where a target is missing
          const full = miss.find(t => open[t.side] <= 0); if (full && removeOmenNeeded(state, full.side)) omens.push(sideOmen('erase', full.side));
        }
        return { op: TIER_NAMES.chaos[p.tc], omens };
      }
      if (p.fix === 'annul') {
        const full = miss.find(t => open[t.side] <= 0);
        if (!full) return null;
        return { op: 'Orb of Annulment', omens: removeOmenNeeded(state, full.side) ? [sideOmen('annul', full.side)] : [] };
      }
      return null;
    }

    // ---------- the adaptive plan: the best move after every roll ----------
    // The other routes fix their orbs up front. This one works out, for every kind of item the craft can turn into, which move finishes it
    // for the least, starting over with another item included. Items are grouped by what matters: per target free, hit, or shut out by a low
    // roll of its own kind; how many other mods sit on each side; which one is fractured, desecrated or crafted. The odds between groups
    // are close, not exact (which junk it is hardly matters), so what the page shows always comes from playing the plan with the real rules.
    const SMART = 'Adapt after every roll', SMART_MAX = 60000, SMART_STEPS = 20000, START_MIN = 1e-5, CLICK = 1;   // CLICK: an Exalted Orb's worth for every move, so a long way round has to earn it
    // START_MIN: the smallest share of items taken to finish. At 0.0005 a goal that fewer than 1 in 2,000 finish never settled: its plan threw every item away and finished none in 300,000 (1 Jan 2027)
    /** Generator. Returns {act(state) => move or null (start over), n, v, left(state)} or null when the goal does not suit it. roots: what the craft starts from,
        redo: what another one of those costs, also: an item halfway through it. v and left: what finishing should cost from there, new items included,
        in real prices only: redo also counts the bother of another item, paid is that without it.
        opts.giveUp: giving up costs that, whatever these items cost (partSteps: the craft then goes on from another kind of item). */
    function* solveSmart(roots, targets, opts, redo, also, paid) {
      // big goals go without the overwrite and the Mark, which would make three times the groups: five mods, or four with a Void Flux among the moves
      opts = Object.assign({}, opts); if (opts.fx === undefined) opts.fx = fluxGoal(roots[0].slug, targets, roots.length < 2 ? roots[0] : null);
      let r = targets.length + (opts.fx ? 1 : 0) > 4 ? 0 : yield* solveGroups(roots, targets, opts, redo, also, paid, true); if (r === 0) r = yield* solveGroups(roots, targets, opts, redo, also, paid, false); return r || null;
    }
    function* solveGroups(roots, targets, opts, redo, also, paid, bone2) {
      const s0 = roots[0], slug = s0.slug, K = targets.length, ex = (opts && opts.exclude) || {}, [mp, ms] = maxSlots(s0, 'rare');
      if (!K || K > 6 || targets.some(t => t.anyGood || t.both || !t.ids.size) || roots.some(s => s.mods.some(isUnrevealed))) return null;
      { const seen = new Set(); for (const t of targets) for (const id of t.ids) { if (seen.has(id)) return null; seen.add(id); } }
      const isP = targets.map(t => t.side === PREFIX); if (isP.filter(Boolean).length > mp || isP.filter(x => !x).length > ms) return null;
      // a target of one mod group is shut out by a low roll of it; "any elemental resistance" is not
      const rowsOf = t => POOLS.flatMap(p => G[slug].pools[p]).filter(m => t.ids.has(m.id)), famsOf = targets.map(t => { const L = rowsOf(t); return new Set(L.length ? L[0].fams.filter(f => L.every(m => m.fams.includes(f))) : []); });
      const lvlOf = targets.map(t => Math.min(...rowsOf(t).map(m => m.lvl)));
      const classOf = m => { for (let i = 0; i < K; i++) if (targets[i].ids.has(m.id)) return i; for (let i = 0; i < K; i++) if (m.fams.some(f => famsOf[i].has(f))) return K + i; return -1; };
      // Void Flux: 3 = a mod it is sure to turn into target fi. ele: targets that are such a resistance themselves, which it could take instead. s.e: 1 when one of
      // the unwanted suffixes is one, which is as much in its way
      const fx = opts.fx, fi = fx ? targets.indexOf(fx.t) : -1, FM = fluxMap(slug, fx && fx.op), ele = targets.map((t, i) => i !== fi && [...t.ids].some(x => FM.has(x))), eleOn = s => ele.some((e, i) => e && s.t[i]);
      const spoil = n => { if (fi < 0 || n.t[fi] !== 3) return; n.t[fi] = 0; n.s++; n.e = 1; for (const f of ['fr', 'de', 'cr', 'c2']) if (n[f] === fi + 1) n[f] = JS; };
      const JP = K + 1, JS = K + 2, W3 = []; for (let i = 0; i < K; i++) W3.push(4 ** i); const C = K + 3;
      const fillers = ex.essence || !bone2 ? [] : overwriters(s0, targets), abyss = RULE.mark && bone2 && !ex.essence && !ex.desec && P(ABYSS) != null && forcedOptions(slug, OPS.get(ABYSS)).length === 2;
      // a fractured mod never comes off: junk on a side the goal fills, or a low roll of a wanted mod, can only be started over from. All such are one group (half of them on six mods)
      const nPre = isP.filter(Boolean).length, dead = s => s.fr > 0 && (s.fr <= K ? s.t[s.fr - 1] === 2 : s.fr === JP ? nPre >= mp : K - nPre >= ms);
      const keyOf = s => { if (dead(s)) return -1; let k = s.mk; for (let i = 0; i < K; i++) k += 2 * s.t[i] * W3[i]; return (((((((k * 2 + s.e) * 7 + s.p) * 7 + s.s) * C + s.fr) * C + s.de) * C + s.cr) * C + s.c2) * 2 + s.xc; };
      const copy = s => ({ t: s.t.slice(), p: s.p, s: s.s, e: s.e, fr: s.fr, de: s.de, cr: s.cr, mk: s.mk, c2: s.c2, xc: s.xc });
      // two mods can come from an essence or alloy once Astrid's Creativity is on: cr and c2, the Mark always in cr
      const tidy = s => { if (!s.cr) { s.cr = s.c2; s.c2 = 0; } else if (s.c2 && !s.mk && s.c2 < s.cr) { const x = s.cr; s.cr = s.c2; s.c2 = x; } return s; };
      const used = (s, pre) => { let n = pre ? s.p : s.s; for (let i = 0; i < K; i++) if (s.t[i] && isP[i] === pre) n++; return n; };
      /** The group a real item belongs to. */
      const groupOf = st => {
        const s = { t: new Array(K).fill(0), p: 0, s: 0, e: 0, fr: 0, de: 0, cr: 0, mk: 0, c2: 0, xc: st.xc ? 1 : 0 };
        const fl = fi >= 0 && fluxSure(st, fx), later = x => fl && fx.ids.has(x.m.id);
        for (const x of fl ? st.mods.filter(x => !later(x)).concat(st.mods.filter(later)) : st.mods) {
          const c = later(x) ? -1 : classOf(x.m), i = later(x) ? fi : c < 0 ? -1 : c % K; let code;
          if (i >= 0 && !s.t[i] && x.m.isP === isP[i]) { s.t[i] = later(x) ? 3 : c < K ? 1 : 2; code = i + 1; } else if (x.m.isP) { s.p++; code = JP; } else { s.s++; code = JS; if (fi >= 0 && !fl && s.e < 1 && FM.has(x.m.id)) s.e++; }
          if (x.fr) s.fr = code; if (x.de) s.de = code; if (x.cr) { if (isMark(x)) { s.c2 = s.cr; s.cr = code; s.mk = 1; } else if (s.cr) s.c2 = code; else s.cr = code; }
        }
        if (fi >= 0 && s.t[fi] % 3) s.e = 0; return tidy(s);
      };
      // ---- what a draw can land, per pool, floor and side ----
      const blank = { slug, base: s0.base, ilvl: s0.ilvl, rarity: 'rare', mods: [] }, stats = new Map();
      const statOf = (source, floor, boss, pre) => {
        const key = [source, floor, boss || '', pre].join('|'); let r = stats.get(key); if (r) return r;
        const L = eligiblePool(blank, { source, floor, boss, side: pre ? PREFIX : SUFFIX }), hit = new Float64Array(K), low = new Float64Array(K), fam = new Map(); let rest = 0, flx = 0, bad = 0;
        L.mods.forEach((m, j) => { const c = classOf(m), w = L.ws[j]; if (c < 0 && fi >= 0 && fx.ids.has(m.id)) flx += w; else if (c < 0) { if (fi >= 0 && FM.has(m.id)) bad += w; rest += w; fam.set(m.fam, (fam.get(m.fam) || 0) + w); } else if (c < K) hit[c] += w; else low[c - K] += w; });
        let sq = 0; for (const w of fam.values()) sq += w * w; stats.set(key, r = { hit, low, rest, flx, bad, step: rest ? sq / rest : 0, n: L.mods.length }); return r;   // step: the weight one landed junk group takes out of the pool
      };
      /** What one draw on one side can be: ways [[target, what, prefix, weight]] (target -1 junk, -2 junk in a Flux's way), with the weight of all, of the wanted and of the junk. */
      const waysOf = (s, source, floor, boss, pre, mark) => {
        const ways = [], r = { ways, total: 0, want: 0, junk: 0, n: 0 }; if (used(s, pre) >= (pre ? mp : ms)) return r;
        const q = statOf(source, floor, boss, pre), n = pre ? s.p : s.s, put = (i, v, w) => { ways.push([i, v, pre, w]); r.total += w; if (i < 0) r.junk += w; else if (v & 1) r.want += w; }; r.n = q.n;
        for (let i = 0; i < K; i++) if (!s.t[i] || s.t[i] === 3) { if (q.hit[i]) put(i, 1, q.hit[i]); if (q.low[i]) put(i, 2, q.low[i]); }
        let rest = source === 'normal' ? Math.max(q.rest * 0.05, q.rest - n * q.step) : q.rest;   // the junk on an item is ordinary, so it takes nothing out of a lich's list
        if (fi >= 0 && s.t[fi] % 3) rest += q.flx;
        else if (fi >= 0) {
          const on = !s.t[fi] && mark !== 'fr' && !s.e && !eleOn(s), in2 = q.bad + (on || s.t[fi] ? 0 : q.flx); if (on && q.flx) put(fi, 3, q.flx);
          if (in2) put(-2, 0, in2); rest = Math.max(0, rest - q.bad) + (s.t[fi] ? q.flx : 0);
        }
        if (q.rest || rest) put(-1, 0, rest); return r;
      };
      const lands = (s, [i, v, pre], mark) => {
        const n = copy(s); let code; if (i === -2 || i === fi || ele[i]) spoil(n); if (i >= 0) { n.t[i] = v; code = i + 1; } else if (pre) { n.p++; code = JP; } else { n.s++; code = JS; if (i === -2 && n.e < 1) n.e++; }
        if (fi >= 0 && n.t[fi] % 3) n.e = 0; if (mark) n[mark] = code; return n;
      };
      /** Where one draw of an orb goes: [[group, chance]]. */
      const draw = (s, source, floor, side, mark) => {
        const L = [true, false].filter(pre => !side || (side === PREFIX) === pre).map(pre => waysOf(s, source, floor, null, pre, mark)), total = L.reduce((a, r) => a + r.total, 0); if (!total) return null;
        return L.flatMap(r => r.ways.filter(w => w[3]).map(w => [lands(s, w, mark), w[3] / total]));
      };
      /** Where a reveal goes (the three offers, offerCount): each side it can come on as likely, and a wanted one taken when there is one. echo: two sets to look at. */
      const reveal = (s, floor, boss, side, echo) => {
        const sides = [true, false].filter(pre => (!side || (side === PREFIX) === pre) && used(s, pre) < (pre ? mp : ms)), out = [];
        for (const pre of sides) {
          const N = waysOf(s, 'normal', floor, null, pre, 'de'), A = boss ? waysOf(s, 'desecrated', floor, boss, pre, 'de') : null, lord = A && A.total ? A : null, E = A && !lord && RULE.lich === 'all' ? A : waysOf(s, 'desecrated', floor, null, pre, 'de'), all = lord && RULE.lich === 'all';
          const nL = all ? Math.min(3, lord.n) : 0, none = share => { let p = 1; for (let j = 0; j < nL; j++) p *= Math.max(0, share - j / lord.n) / (1 - j / lord.n); return p; };   // nL of his, none put back
          const C = all ? [0, 1, 2, 3].map(k => +(k === nL)) : offerCount({ ex: { m: { length: E.total ? E.n : 0 } }, no: { m: { length: N.total ? N.n : 0 } } }), first = lord || E, part = (r, k) => (r.total ? r[k] / r.total : 0), low = r => (r.total ? Math.max(0, r.total - r.want - r.junk) / r.total : 0); let miss = 0, lows = 0;
          C.forEach((p, k) => { if (!p) return; const e = k ? all ? none(1 - part(lord, 'want')) : (1 - part(first, 'want')) * (1 - part(E, 'want')) ** (k - 1) : 1, l = k ? all ? none(low(lord)) : low(first) * low(E) ** (k - 1) : 1; miss += p * e * (1 - part(N, 'want')) ** (3 - k); lows += p * l * (k < 3 ? low(N) ** (3 - k) : 1); });
          if (echo) { miss *= miss; lows *= lows; }
          // how often each comes up among the three, to share the three outcomes out by
          const mean = C[1] + 2 * C[2] + 3 * C[3], S = [], more = (r, x) => { if (r.total && x > 0) r.ways.forEach(w => { if (w[3]) S.push([w, w[3] / r.total * x]); }); }; if (all) { more(lord, nL); more(N, 3 - nL); } else { more(first, 1 - C[0]); more(E, mean - (1 - C[0])); more(N, 3 - mean); }
          const of = f => S.reduce((a, [w, x]) => a + (f(w) ? x : 0), 0), good = w => w[0] >= 0 && w[1] & 1, junk = w => w[0] < 0, W = of(good), J = of(junk), O = of(w => !good(w) && !junk(w)); if (!S.length) continue; if (!J) lows = miss; if (!O) lows = 0;
          for (const [w, x] of S) { const p = good(w) ? (1 - miss) * x / W : junk(w) ? (miss - lows) * x / J : lows * x / O; if (p > 0) out.push([lands(s, w, 'de'), p / sides.length]); }
        }
        return out.length ? out : null;
      };
      /** Every mod that can come off: [[group after, 1 each, code, wanted, low roll of]]. */
      const offs = (s, side) => {
        const out = [], off = (code, n, good) => { if (s.fr === code && code <= K) return; const c = copy(s); for (const f of ['de', 'cr', 'c2']) if (code <= K && c[f] === code) c[f] = 0; if (code <= K) c.t[code - 1] = 0; out.push([tidy(c), n, code, good]); };
        for (let i = 0; i < K; i++) if (s.t[i] && (!side || (side === PREFIX) === isP[i])) off(i + 1, 1, s.t[i] === 1);
        for (const [code, f, sd] of [[JP, 'p', PREFIX], [JS, 's', SUFFIX]]) {
          if (side && side !== sd) continue; let n = s[f] - (s.fr === code ? 1 : 0); if (n <= 0) continue;
          for (const mark of ['de', 'cr', 'c2']) if (s[mark] === code && s.fr !== code) { const c = copy(s); c[f]--; c[mark] = 0; if (mark === 'cr') c.mk = 0; c.e = Math.min(c.e, c.s); out.push([tidy(c), 1, code, false, mark]); n--; }
          const e = code === JS ? Math.min(s.e, n) : 0; if (e > 0) { const c = copy(s); c.s--; c.e--; out.push([c, e, code, false]); n -= e; }
          if (n > 0) { const c = copy(s); c[f]--; out.push([c, n, code, false]); }
        }
        return out;
      };
      const mix = L => { const m = new Map(), out = []; for (const x of L) { const k = keyOf(x[0]), o = m.get(k); if (o) o[1] += x[1]; else { const y = [x[0], x[1]]; m.set(k, y); out.push(y); } } return out; };
      const then = (L, f) => { let sum = 0; for (const x of L) sum += x[1]; const out = []; for (const x of L) { const D = f(x[0]); if (!D) return null; for (const d of D) out.push([d[0], d[1] * x[1] / sum]); } return out; };
      // ---- the moves there are ----
      const sides = [null, PREFIX, SUFFIX], priced = (op, om) => opCost(op, om), omOk = !ex.omens;
      const wantLvl = Math.min(...lvlOf), junkLow = (() => { const L = eligiblePool(blank, { floor: 35 }); let a = 0; L.mods.forEach((m, j) => { if (m.lvl < wantLvl) a += L.ws[j]; }); return L.total ? a / L.total : 0; })();
      const alloys = ex.essence ? [] : DATA.operators.filter(o => o.kind === 'perfect_essence_or_alloy' && o.name !== 'Essence of the Breach' && o.forced && o.forced[slug] && P(o.name) != null).map(o => { const F = forcedOptions(slug, o), at = F.map(m => targets.findIndex(t => t.ids.has(m.id))); return { op: o.name, i: Math.max(-1, ...at), emo: o.cat === 'emotion', more: F.length > 1 ? F.map((m, k) => ({ i: at[k], pre: m.side === PREFIX })) : null }; }).filter(x => x.i >= 0);
      // the rune is only looked at when two of the wanted mods can come from an essence or alloy: it doubles the groups
      const rune = !ex.essence && canSocket(slug) && P(ASTRID) != null && new Set(alloys.map(a => a.i).concat(roots.flatMap(r => r.mods.filter(x => x.cr).map(x => targets.findIndex(t => t.ids.has(x.m.id))).filter(i => i >= 0)))).size > 1;
      const bones = ex.desec ? [] : bonesFor(slug).filter(b => !(b.maxIlvl != null && s0.ilvl > b.maxIlvl) && P(b.name) != null), lichs = omOk && bones.length && s0.ilvl >= 65 ? bossesFor(slug, targets, fx).filter(b => bossOmenOk(b, slug) && P(BOSS_OMEN[b]) != null) : [], cheapBone = bones.slice().sort((a, b) => P(a.name) - P(b.name))[0];
      const forges = ex.forge ? [] : forgeOpsFor(slug).filter(o => P(o.name) != null && !(o.maxIlvl != null && s0.ilvl > o.maxIlvl));
      const movesOf = s => {
        const L = [], open = { prefix: mp - used(s, true), suffix: ms - used(s, false) }, room = open.prefix + open.suffix, all = offs(s), junk = all.filter(x => !x[3]);
        const add = (op, omens, out, k) => { if (!out) return; const c = priced(op, omens); if (c != null) L.push({ op, omens, c, out: mix(out), k }); };
        const miss = [PREFIX, SUFFIX].map(sd => targets.some((t, i) => !s.t[i] && t.side === sd));
        if (fi >= 0 && s.t[fi] === 3) { const c = copy(s); c.t[fi] = 1; add(fx.op, [], [[c, 1]], 'flux'); }
        if (room) for (const op of TIER_NAMES.exalt) {
          const fl = (OPS.get(op) || {}).floor || 1;
          for (const sd of sides) {
            if (sd && (!omOk || !open[sd] || !open[otherSide(sd)])) continue; const om = sd ? [sideOmen('exalt', sd)] : [], one = draw(s, 'normal', fl, sd);
            add(op, om, one); if (omOk && one && (sd ? open[sd] : room) >= 2) add(op, om.concat(DBL_OMEN), then(one, n => draw(n, 'normal', fl, sd) || [[n, 1]]));
          }
        }
        if (all.length) {
          for (const sd of sides) {
            const om = sd ? [sideOmen('annul', sd)] : [], R = sd ? offs(s, sd) : all; if (!R.length || (sd && (!omOk || R.length === all.length))) continue;
            if (R.some(x => !x[3])) add('Orb of Annulment', om, then(R, n => [[n, 1]]));
          }
          if (omOk && s.de && s.de !== s.fr) { const x = all.find(y => (y[2] <= K ? y[2] === s.de : y[4] === 'de' && y[2] === s.de)); if (x && !x[3]) add('Orb of Annulment', [OM.light], [[x[0], 1]]); }
          if (!ex.chaos && junk.length) for (const op of TIER_NAMES.chaos) {
            const fl = (OPS.get(op) || {}).floor || 1, roll = n => draw(n, 'normal', fl, null);
            add(op, [], then(all, roll));
            if (omOk) for (const sd of [PREFIX, SUFFIX]) { const R = offs(s, sd); if (R.some(x => !x[3]) && R.length < all.length) add(op, [sideOmen('erase', sd)], then(R, roll)); }
            if (omOk && junk.length < all.length && junkLow > 0.3) { const a = then(junk, roll), b = then(all, roll); if (a && b) add(op, [OM.whittling], a.map(x => [x[0], x[1] * junkLow]).concat(b.map(x => [x[0], x[1] * (1 - junkLow)]))); }
          }
        }
        if (!s.fr && !ex.fracture && !s.mk) {
          const F = []; for (let i = 0; i < K; i++) if (s.t[i] && s.de !== i + 1) F.push([i + 1, 1]);
          for (const [code, f] of [[JP, 'p'], [JS, 's']]) { const n = s[f] - (s.de === code ? 1 : 0); if (n > 0) F.push([code, n]); }
          const n = F.reduce((a, x) => a + x[1], 0); if (n >= 4 && s.t.some((v, i) => v === 1 && s.de !== i + 1)) add('Fracturing Orb', [], F.map(([code, w]) => { const c = copy(s); c.fr = code; if (code === fi + 1) spoil(c); return [c, w / n]; }));
        }
        // the Mark: the next bone always takes it
        if (s.mk && !s.de && s.fr !== s.cr) for (const b of bones) for (const echo of omOk && P(OM.echoes) < 10 * P(b.name) ? [false, true] : [false]) {
          const pre = s.cr === JP, n = copy(s); n[pre ? 'p' : 's']--; n.cr = n.mk = 0; n.e = Math.min(n.e, n.s); tidy(n); add(b.name, echo ? [OM.echoes] : [], reveal(n, Math.max(b.floor || 1, markMin(s0.ilvl)), null, pre ? PREFIX : SUFFIX, echo), 'desec');
        }
        if (abyss && !s.cr && !s.de && bones.length && junk.length) for (const sd of sides) {
          const R = sd ? offs(s, sd) : all; if (!R.some(x => !x[3]) || (sd && (!omOk || R.length === all.length))) continue;
          add(ABYSS, sd ? [sideOmen('cryst', sd)] : [], then(R, n => { const L = [true, false].filter(pre => used(n, pre) < (pre ? mp : ms)); return L.map(pre => { const c = copy(n); c[pre ? 'p' : 's']++; c.cr = pre ? JP : JS; c.mk = 1; return [c, 1 / L.length]; }); }), 'mark');
        }
        // an alloy over a reveal nobody wants: its own mod is only filler
        if (s.de && !s.cr && s.de !== s.fr && !(s.de <= K && s.t[s.de - 1] % 2)) for (const o of fillers) for (const sd of isEmotion(o.op) ? [null] : sides) {
          const pre = o.side === PREFIX, full = used(s, pre) >= (pre ? mp : ms), fit = R => (full ? R.filter(x => (x[2] <= K ? isP[x[2] - 1] === pre : (x[2] === JP) === pre)) : R), base = fit(all), R = sd ? fit(offs(s, sd)) : base;
          if (!R.some(x => !x[3]) || (sd && (!omOk || R.length === base.length))) continue; add(o.op, sd ? [sideOmen('cryst', sd)] : [], then(R, n => { const c = copy(n); c[pre ? 'p' : 's']++; c.cr = pre ? JP : JS; return [[c, 1]]; }), 'over');
        }
        if (!s.de && !s.mk) for (const b of bones) for (const sd of sides) for (const boss of [null].concat(b === cheapBone ? lichs : [])) {
          if (sd && (!omOk || !miss[sd === PREFIX ? 0 : 1])) continue; const full = sd ? !open[sd] : !room, R = full ? offs(s, sd) : null; if (full && !R.length) continue;
          if (sd && !(open[otherSide(sd)] > 0 || (full && offs(s, otherSide(sd)).length))) continue;
          for (const echo of omOk ? [false, true] : [false]) {
            const om = (sd ? [sideOmen('necro', sd)] : []).concat(boss ? [BOSS_OMEN[boss]] : [], echo ? [OM.echoes] : []), rev = n => reveal(n, b.floor || 1, boss, sd, echo);
            add(b.name, om, R ? then(R, rev) : rev(s), 'desec');
          }
        }
        if (rune && !s.xc && s.cr && s.cr <= K && s.t[s.cr - 1] === 1 && alloys.some(a => s.t[a.i] !== 1)) { const c = copy(s); c.xc = 1; add(ASTRID, [], [[c, 1]], 'rune'); }
        if (!s.cr || s.xc && !s.c2) for (const a of alloys) if (s.t[a.i] !== 1) {
          if (a.more) {   // one of several at random, all as likely: those that can go on
            const ways = a.more.map(m => {
              const full = used(s, m.pre) >= (m.pre ? mp : ms), i = m.i, fit = i >= 0 && s.t[i] === 1 ? [] : i >= 0 && s.t[i] === 2 ? all.filter(x => x[2] === i + 1) : full ? all.filter(x => (x[2] <= K ? isP[x[2] - 1] === m.pre : (x[2] === JP) === m.pre)) : all;
              return fit.length ? then(fit, n => { const c = copy(n); let code = m.pre ? JP : JS; if (i >= 0) { c.t[i] = 1; code = i + 1; } else c[m.pre ? 'p' : 's']++; if (c.cr) c.c2 = code; else c.cr = code; return [[tidy(c), 1]]; }) : null;
            }).filter(Boolean);
            if (ways.length) add(a.op, [], ways.flatMap(w => w.map(x => [x[0], x[1] / ways.length])), 'forced'); continue;
          }
          const pre = isP[a.i], full = used(s, pre) >= (pre ? mp : ms), fit = R => (s.t[a.i] === 2 ? R.filter(x => x[2] === a.i + 1) : full ? R.filter(x => (x[2] <= K ? isP[x[2] - 1] === pre : (x[2] === JP) === pre)) : R), base = fit(all);
          for (const sd of a.emo ? [null] : sides) {
            const R = sd ? fit(offs(s, sd)) : base; if (!R.length || (sd && (!omOk || R.length === base.length || !R.some(x => !x[3])))) continue;
            add(a.op, sd ? [sideOmen('cryst', sd)] : [], then(R, n => { const c = copy(n); c.t[a.i] = 1; if (c.cr) c.c2 = a.i + 1; else c.cr = a.i + 1; return [[tidy(c), 1]]; }), 'forced');
          }
        }
        if (!s.fr) for (const f of forges) {
          let best = null; for (const x of junk) { if (x[4] === 'de' || (x[2] <= K && s.de === x[2])) continue; const D = draw(x[0], 'normal', f.floor || 1, RULE.forgeSide ? (x[2] <= K ? isP[x[2] - 1] : x[2] === JP) ? PREFIX : SUFFIX : null, 'fr'); if (!D) continue; let p = 0; for (const d of D) if (d[0].fr <= K && d[0].t[d[0].fr - 1] === 1) p += d[1]; if (!best || p > best.p) best = { p, D }; }
          if (best && best.p > 0) add(f.name, [], best.D, 'forge');
        }
        return L;
      };
      // ---- every group the craft can reach ----
      const ix = new Map(), S = [], M = [], id = s => { const k = keyOf(s); let i = ix.get(k); if (i === undefined) { i = S.length; ix.set(k, i); S.push(s); } return i; };
      const from = roots.map(r => id(groupOf(r))); if (also) id(groupOf(also));
      // where each move goes, all in two long rows: with a pair of arrays a move, six mods took gigabytes (1 Jan 2027)
      let TO = new Int32Array(1 << 16), PR = new Float64Array(1 << 16), ne = 0, nm = 0; const grow = z => { if (ne + z <= TO.length) return; const n = Math.ceil((ne + z) * 1.5), a = new Int32Array(n), b = new Float64Array(n); a.set(TO); b.set(PR); TO = a; PR = b; };
      for (let i = 0; i < S.length; i++) {
        if (S.length > SMART_MAX) return 0;
        const s = S[i]; if (s.t.every(v => v === 1)) { M.push(null); continue; } if (dead(s)) { M.push([]); continue; }
        const L = []; for (const a of movesOf(s)) {
          const O = a.out, z = O.length; let stayP = 0; grow(z); for (let j = 0; j < z; j++) { const g = TO[ne + j] = id(O[j][0]); PR[ne + j] = O[j][1]; if (g === i) { stayP += O[j][1]; PR[ne + j] = 0; } }
          if (stayP > 0.99999) continue; if (stayP) for (let j = 0; j < z; j++) PR[ne + j] /= 1 - stayP; L.push({ op: a.op, omens: a.omens, k: a.k, c: (a.c + CLICK) / (1 - stayP), c0: a.c / (1 - stayP), at: ne, z }); ne += z; nm++;
        }
        M.push(L);
        if (i % 400 === 0) yield 0;
      }
      // ---- the least it costs to finish from each: pick the best moves, see what they cost, pick again ----
      const n = S.length, V = new Float64Array(n), pick = new Int32Array(n).fill(-1), q = (a, v) => { let c = a.c; for (let j = a.at; j < a.at + a.z; j++) c += PR[j] * v[TO[j]]; return c; };
      const G0 = opts && opts.giveUp, mean = () => { let v = 0; for (const f of from) v += V[f]; return v / from.length; };
      // every move of every group in a row, so that going over them millions of times stays quick (30 Dec 2026: four times the groups took four times as long)
      const m0 = new Int32Array(n + 1), e0 = new Int32Array(nm + 1), MC = new Float64Array(nm), end = new Uint8Array(n);
      { let m = 0; for (let i = 0; i < n; i++) { m0[i] = m; if (!M[i]) { end[i] = 1; continue; } for (const a of M[i]) { MC[m] = a.c; e0[m++] = a.at; } } m0[n] = m; e0[m] = ne; }
      const one = m => { let c = MC[m]; for (let e = e0[m], z = e0[m + 1]; e < z; e++) c += PR[e] * V[TO[e]]; return c; };
      yield 0;
      const Q = new Float64Array(n), di = new Int32Array(n), ds = new Int32Array(n), dz = new Int32Array(n), dc = new Float64Array(n);
      let again = G0 == null ? redo : G0, was = -1, same = 0; const anew = () => (G0 == null ? redo + mean() : G0);
      for (let round = 0; round < 400 && same < 2; round++) {
        for (let i = n - 1; i >= 0; i--) { if (end[i]) continue; let b = again, w = -1; for (let m = m0[i], z = m0[i + 1]; m < z; m++) { const v = one(m); if (v < b) { b = v; w = m - m0[i]; } } V[i] = b; pick[i] = w; }
        // what those moves cost, and how often each group ends in starting over (Q): with both, what starting over is worth is worked out in one go, not crept up on
        let e = 0; for (let i = 0; i < n; i++) if (!end[i] && pick[i] >= 0) { const m = m0[i] + pick[i]; di[e] = i; dc[e] = MC[m]; ds[e] = e0[m]; dz[e++] = e0[m + 1]; } else if (!end[i]) { V[i] = again; Q[i] = 1; }
        for (let k = 0; k < 40; k++) {
          for (let j = 0; j < e; j++) { const x = k & 1 ? j : e - 1 - j; let c = dc[x], g = 0; for (let y = ds[x], z = dz[x]; y < z; y++) { const o = TO[y], w = PR[y]; c += w * V[o]; g += w * Q[o]; } V[di[x]] = c; Q[di[x]] = g; }
          if (G0 == null && k % 10 === 9) { let mv = 0, mq = 0; for (const f of from) { mv += V[f] / from.length; mq += Q[f] / from.length; } const d = Math.max(redo, (redo + mv - mq * again) / Math.max(START_MIN, 1 - mq)) - again; again += d; for (let i = 0; i < n; i++) if (!end[i]) V[i] += Q[i] * d; }
        }
        again = anew(); const now = G0 == null ? again : mean(); same = Math.abs(now - was) < 0.001 * now ? same + 1 : 0; was = now; yield 0;
      }
      // each group's moves that beat starting over, best first: the second is there for when an omen would take the wrong mod
      const best = new Array(n).fill(null), rank = i => best[i] || (best[i] = (M[i] || []).map(a => ({ a, v: q(a, V) })).filter(x => x.v < again).sort((x, y) => x.v - y.v).slice(0, 12));
      const fits = (st, a) => {
        if (a.omens.includes(OM.whittling)) return removableIdx(st, { whittling: true }).every(i => !targets.some(t => t.ids.has(st.mods[i].m.id)));
        if (/^(forced|over|mark)$/.test(a.k)) return givesUp(st, a.op, a.omens.length ? omenFlags(a.omens).side : null).length > 0;
        return true;
      };
      const act = st => { const i = ix.get(keyOf(groupOf(st))); if (i === undefined) return null; const x = rank(i).find(y => fits(st, y.a)); return x ? { op: x.a.op, omens: x.a.omens, k: x.a.k } : null; };
      // what those moves cost in prices alone
      const R = Float64Array.from(V), pay = paid == null ? redo : paid; let over = again, old = -1;
      // the picked moves alone, in a row; a group that starts over needs no working out
      let pe = 0, pn = 0; for (let i = 0; i < n; i++) if (!end[i] && pick[i] >= 0) { pn++; pe += M[i][pick[i]].z; }
      const pi = new Int32Array(pn), p0 = new Int32Array(pn + 1), PC = new Float64Array(pn), pt = new Int32Array(pe), pp = new Float64Array(pe), quit = []; pe = pn = 0;
      for (let i = 0; i < n; i++) if (!end[i]) { const a = pick[i] >= 0 && M[i][pick[i]]; if (!a) { quit.push(i); continue; } pi[pn] = i; PC[pn] = a.c0; p0[pn++] = pe; pt.set(TO.subarray(a.at, a.at + a.z), pe); pp.set(PR.subarray(a.at, a.at + a.z), pe); pe += a.z; } p0[pn] = pe;
      for (let k = 0; k < 6000; k++) {
        for (const i of quit) R[i] = over;
        for (let j = 0; j < pn; j++) { const m = k & 1 ? j : pn - 1 - j; let c = PC[m]; for (let z = p0[m], y = p0[m + 1]; z < y; z++) c += pp[z] * R[pt[z]]; R[pi[m]] = c; }
        let to = pay; for (const f of from) to += R[f] / from.length; if (G0 == null) over = to; if (k % 50 === 49) { if (Math.abs(to - old) < 1e-4 * to) break; old = to; yield 0; }
      }
      return { act, knows: st => ix.has(keyOf(groupOf(st))), flux: fi >= 0, n, v: G0 == null ? over - pay : from.reduce((a, f) => a + R[f], 0) / from.length, best: G0 == null ? again - redo : mean(), left: st => { const i = ix.get(keyOf(groupOf(st))); return i === undefined ? over : R[i]; } };
    }

    /** Which part of a route a move belongs to; strategyParts and the page's "How to do it" use the same keys. */
    function stepKind(p, state, a) {
      if (a.k) return a.k;
      if (a.op === REVEAL_OP || (p.desec && a.op === p.desec.bone) || a.omens.includes(OM.light)) return 'desec';
      if (state.rarity !== 'rare') return 'open';
      if (a.op === 'Fracturing Orb') return 'frac';
      if (a.op === p.forcedOp) return 'forced';
      if (p.forge != null && a.op === p.forgeName) return 'forge';
      if (a.op === 'Orb of Annulment' || TIER_NAMES.chaos.includes(a.op)) return 'fix';
      return a.omens.includes(CAT_OMEN) ? 'cat' : 'fill';
    }
    /** What a simulated route really did: per part, how many tries reached it, how early, and with which orbs and omens. */
    function noteUse(U, seen, k, a, at) {
      const u = U.k[k] || (U.k[k] = { runs: 0, at: 0, ops: {}, omens: {} });
      if (!seen[k]) { seen[k] = 1; u.runs++; u.at += at; }
      u.ops[a.op] = (u.ops[a.op] || 0) + 1; for (const o of a.omens) u.omens[o] = (u.omens[o] || 0) + 1;
    }
    /** What the adaptive plan does with each orb: how often, how early, with which omens, and how many wanted mods the item had then. */
    function noteSmart(U, ctx, s, a, k, at) {
      const L = U.smart || (U.smart = {}), u = L[a.op] || (L[a.op] = { op: a.op, k, n: 0, at: 0, omens: {}, had: [] }), h = ctx.targets.length - missingTargets(s, ctx.targets).length;
      u.n++; u.at += Math.min(at, 200); u.had[h] = (u.had[h] || 0) + 1; for (const o of a.omens) u.omens[o] = (u.omens[o] || 0) + 1;
    }
    /** The same as a list, in the order the orbs mostly come up. each: uses per try. An omen is named when at least one use in four has it; an orb
        fewer than one try in ten needs is left out. */
    function smartUse(U) {
      if (!U || !U.smart) return [];
      return Object.values(U.smart).filter(x => x.n >= 0.1 * U.N).sort((a, b) => a.at / a.n - b.at / b.n).map(x => {
        let top = 0; for (let i = 0; i < x.had.length; i++) if ((x.had[i] || 0) > (x.had[top] || 0)) top = i;
        return { op: x.op, k: x.k, each: x.n / U.N, had: top, share: (x.had[top] || 0) / x.n, omens: Object.keys(x.omens).filter(o => x.omens[o] >= 0.25 * x.n).sort((a, b) => x.omens[b] - x.omens[a]) };
      });
    }
    function addUse(A, B) {
      const out = { N: A.N + B.N, k: {} };
      for (const X of [A, B]) for (const n in X.smart || {}) {
        const s = X.smart[n], o = out.smart || (out.smart = {}), u = o[n] || (o[n] = { op: s.op, k: s.k, n: 0, at: 0, omens: {}, had: [] }); u.n += s.n; u.at += s.at;
        for (const m in s.omens) u.omens[m] = (u.omens[m] || 0) + s.omens[m]; s.had.forEach((v, i) => { u.had[i] = (u.had[i] || 0) + v; });
      }
      for (const X of [A, B]) for (const k in X.k) {
        const s = X.k[k], u = out.k[k] || (out.k[k] = { runs: 0, at: 0, ops: {}, omens: {} }); u.runs += s.runs; u.at += s.at;
        for (const f of ['ops', 'omens']) for (const n in s[f]) u[f][n] = (u[f][n] || 0) + s[f][n];
      }
      return out;
    }
    const RARE_STEP = 0.01;   // a part fewer than 1 try in 100 reaches is left off the plan
    const useOf = (U, k) => { const u = U && U.k[k]; return u && u.runs >= RARE_STEP * U.N ? u : null; };
    /** Two routes with the same signature are the same craft on this item, whatever else they would allow. */
    function useKey(U) {
      if (U.smart) return SMART;
      return Object.keys(U.k).filter(k => useOf(U, k)).sort((a, b) => U.k[a].at / U.k[a].runs - U.k[b].at / U.k[b].runs || (a < b ? -1 : 1))
        .map(k => k + ':' + Object.keys(U.k[k].ops).sort().join('+') + '|' + Object.keys(U.k[k].omens).sort().join('+')).join(' > ');
    }
    function runOnce(p, ctx, start, rng, capEx, maxSteps, U, move1) {
      let s = start, cost = 0, steps = 0; const trail = [], seen = {}; ctx.chaosUsed = 0;
      while (steps < maxSteps) {
        if (allSatisfied(s, ctx.targets)) return { success: true, cost, steps, state: s, trail };
        const a = steps || !move1 ? policy(p, ctx, s) : move1; if (!a) break;
        const c0 = opCost(a.op, a.omens); if (c0 == null) return { success: false, cost, steps, state: s, trail, unpriced: true };
        const c = c0 * (a.marks ? a.marks.length : 1);
        let r;
        if (a.marks) { const f = forgeMany(s, (OPS.get(a.op) || {}).floor || 1, a.marks, rng); r = f ? { state: f, ok: true } : { state: s, ok: false }; }
        else r = applyOp(s, a.op, a.omens, rng, ctx.fx && (p.flux || (p.smart && p.smart.flux)) && fluxOpen(s, ctx.fx) ? ctx.wantF : ctx.want, a.k);
        if (!r.ok) break;
        if (U) { noteUse(U, seen, stepKind(p, s, a), a, steps); if (p.smart) noteSmart(U, ctx, s, a, stepKind(p, s, a), steps); }
        cost += c; steps++; if (trail.length < 40) trail.push(a); s = r.state;
        { const ao = OPS.get(a.op); if (ao && ao.kind === 'chaos') ctx.chaosUsed++; }
        if (cost > capEx) return { success: allSatisfied(s, ctx.targets), cost, steps, state: s, trail, capped: !allSatisfied(s, ctx.targets) };
      }
      return { success: allSatisfied(s, ctx.targets), cost, steps, state: s, trail };
    }

    /** What an item sells for unfinished: the best known price whose mods it carries, or the floor. known = [{targets, ex}]. */
    function valueOf(state, known, floorEx) {
      let v = floorEx || 0; for (const k of known || []) if (k.ex > v && state.rarity === 'rare' && allSatisfied(state, k.targets)) v = k.ex;
      return v;
    }
    function simulate(p, ctx, start, N, seed, capEx, maxSteps) {
      const left = new Float64Array(N), fails = [], wins = [], used = { N, k: {} }; let leftSum = 0;
      const rng = mulberry32(seed); const costs = new Float64Array(N); const ok = new Uint8Array(N); let succ = 0, sum = 0, capped = 0, unp = 0, won = 0; let stepSum = 0;
      let exampleTrail = null, succStepSum = 0, chaosMax = 0;
      ctx.chaosUsed = 0; const move1 = policy(p, ctx, start);   // every try starts from the same item, so with the same move
      for (let i = 0; i < N; i++) {
        const r = runOnce(p, ctx, start, rng, capEx, maxSteps || 120, used, move1); if ((ctx.chaosUsed || 0) > chaosMax) chaosMax = ctx.chaosUsed;
        costs[i] = r.cost; sum += r.cost; stepSum += r.steps; if (r.success) { ok[i] = 1; if (succ++ < (ctx.want.nice ? 300 : 30)) wins.push(r.state); if (ctx.win) won += ctx.win(r.state); succStepSum += r.steps; if (!exampleTrail || r.steps < exampleTrail.length) exampleTrail = r.trail.slice(0, 40); } if (r.capped) capped++; if (r.unpriced) unp++;
        if (!r.success) { const v = left[i] = ctx.leftOver ? ctx.leftOver(r.state) : 0; leftSum += v; if (fails.length < 200) fails.push(r.state); }
      }
      return { N, used, left, wins, win: succ ? won / succ : 0, leftMean: succ < N ? leftSum / (N - succ) : 0, fails, chaosMax, p: succ / N, meanCost: sum / N, costs, ok, capped: capped / N, unpriced: unp > 0, meanSteps: stepSum / N, succSteps: succ ? succStepSum / succ : null, exampleTrail };
    }

    /** One attempt from the current item (A0) repeated until success.
     *  Every failure costs `restartEx` (price of a replacement starting item minus what the failed one sells for).
     *  fall: the first failure ends it at that cost instead (made another way). */
    function combine(A0, restartEx, budgetEx, seed, M, capEx, S, fall) {
      const p0 = A0.p, c0 = A0.meanCost, again = S == null || !A0.left ? null : j => Math.max(0, S - A0.left[j]);
      if (again) { let q = 0, n = 0; for (let j = 0; j < A0.N; j++) if (!A0.ok[j]) { q += again(j); n++; } restartEx = n ? q / n : 0; }
      const out = { p0, c0, restartEx, expected: p0 > 0 ? (fall != null ? c0 + (1 - p0) * fall : (c0 + (1 - p0) * restartEx) / p0) : null };
      const cap = capEx || Infinity;
      const rng = mulberry32(seed ^ 0x9e3779b9); const totals = new Float64Array(M); let within = 0, reach = 0;
      for (let m = 0; m < M; m++) {
        let tot = 0, done = false, guard = 0;
        while (!done && tot <= cap && guard++ < 800) {
          const j = Math.floor(rng() * A0.N); tot += A0.costs[j]; if (A0.ok[j]) { done = true; break; }
          if (fall != null) { tot += fall; done = true; break; }
          tot += again ? again(j) : restartEx;
        }
        if (done && tot <= cap) { totals[m] = tot; reach++; if (tot <= budgetEx) within++; } else totals[m] = Infinity;
      }
      out.reach = reach / M; out.withinBudget = within / M;
      const q = totals.sort(); const at = f => { const v = q[Math.min(q.length - 1, Math.floor(f * q.length))]; return isFinite(v) ? v : null; };
      out.p50 = at(0.5); out.p80 = at(0.8); out.p95 = at(0.95);
      return out;
    }

    function enumerateStrategies(state, targets, opts) {
      const out = []; const slug = state.slug;
      const openers = [];
      if (state.rarity === 'normal') {
        openers.push({ opener: 'alch' });
        for (const to of [0, 1]) openers.push({ opener: 'tar', to });
        // essence openers: essences whose forced mod hits a missing target
        for (const op of DATA.operators) {
          if (op.kind !== 'regular_essence' || !op.forced[slug]) continue;
          const fm = forcedMod({ slug, base: state.base, mods: [] }, op, wantSet(targets));
          const t = targets.find(t => t.ids.has(fm.id)); if (!t) continue;
          if (P(op.name) == null) continue;
          openers.push({ opener: 'ess:' + op.name, to: 0 });
        }
        openers.push(...fluxOpeners(slug, targets));
      } else if (state.rarity === 'magic') {
        openers.push({ opener: 'tar', to: 0 }, { opener: 'tar', to: 1 });
        for (const op of DATA.operators) {
          if (op.kind !== 'regular_essence' || !op.forced[slug]) continue;
          const fm = forcedMod({ slug, base: state.base, mods: [] }, op, wantSet(targets));
          if (!targets.find(t => t.ids.has(fm.id)) || P(op.name) == null) continue;
          openers.push({ opener: 'ess:' + op.name, to: 0 });
        }
        openers.push(...fluxOpeners(slug, targets, state));
      } else openers.push({ opener: null, to: 0 });
      const desecOptions = state.mods.some(isUnrevealed) ? [{ reveal: true, echoes: false }, { reveal: true, echoes: true }] : [null];
      for (const o of openers) for (const t of [0, 1, 2]) for (const sided of [false, true]) {
        for (const fix of ['none', 'annul', 'chaos']) {
          const tcs = fix === 'chaos' ? [0, 1, 2] : [0];
          for (const tc of tcs) for (const whittle of (fix === 'chaos' ? [false, true] : [false])) for (const erase of (fix === 'chaos' && sided ? [false, true] : [false])) {
            for (const fracture of (fix === 'chaos' ? [false, true] : [false])) for (const desec of desecOptions) {
              if (o.flux && (fracture || whittle || erase)) continue;
              const p = { opener: o.opener, to: o.to || 0, t, tc, sided, fix, whittle, erase, fracture, desec, flux: o.flux };
              if (!allowedRoute(p, opts && opts.exclude)) continue;
              p.name = strategyName(p); out.push(p);
            }
          }
        }
      }
      // Blocking routes: only when all that is missing is on one side and the other has room
      const off = state.rarity === 'rare' ? blockSide(missingTargets(state, targets)) : targets.length ? blockSide(targets) : null;
      if (off && (state.rarity !== 'rare' || openOn(state)[off] > 0) && P(sideOmen('exalt', off)) != null) {
        for (const o of openers) for (const t of [1, 2]) for (const [fix, tc] of [['none', 0], ['chaos', 0], ['chaos', 1]]) for (const desec of desecOptions) {
          const p = { opener: o.opener, to: o.to || 0, t, tc, sided: false, fix, whittle: false, erase: false, fracture: false, desec, blk: true, flux: o.flux };
          if (!allowedRoute(p, opts && opts.exclude)) continue;
          p.name = strategyName(p); out.push(p);
        }
      }
      // Greater Exaltation (two mods an orb) and Catalysing Exaltation (quality steers one orb toward one kind of mod)
      const missing = state.rarity === 'rare' ? missingTargets(state, targets) : targets, grp = catGroup(slug), extras = [];
      const room = state.rarity === 'rare' ? openOn(state) : { prefix: state.base.mp, suffix: state.base.ms };
      if (P(DBL_OMEN) != null && room.prefix + room.suffix >= 2) extras.push({ dbl: true });
      if (grp && P(CAT_OMEN) != null && !state.catUsed) {
        const per = state.rarity === 'normal' ? 5 : state.rarity === 'magic' ? 2 : 1;
        for (const nm of Object.keys(CATALYSTS[grp])) {
          if (P(nm) == null || !missing.some(t => room[t.side] > 0 && CAT_FAMS[nm].has(baseFam(t.fam)))) continue;
          const has = state.quality && state.quality.name === nm ? state.quality.pct : 0;
          extras.push({ cat: nm, catN: Math.ceil(Math.max(0, 20 - has) / per) });
        }
      }
      for (const x of extras) for (const o of openers) for (const t of [0, 1, 2]) for (const sided of [false, true]) for (const [fix, tc] of [['none', 0], ['chaos', 1]]) for (const desec of desecOptions) {
        if (x.cat && t === 2 && fix === 'chaos') continue;
        if (opts && opts.fast && (t !== 1 || fix !== 'none' || sided && x.dbl)) continue;   // the quick first pass over ideas
        const p = Object.assign({ opener: o.opener, to: o.to || 0, t, tc, sided, fix, whittle: false, erase: false, fracture: false, desec, flux: o.flux }, x);
        if (!allowedRoute(p, opts && opts.exclude)) continue;
        p.name = strategyName(p); out.push(p);
      }
      // Alloys and Perfect Essences whose guaranteed mod is a missing target, plain or with a Crystallisation omen
      const crystOk = P(OM.sinCryst) != null && P(OM.dexCryst) != null;
      for (const op of DATA.operators) {
        if (op.kind !== 'perfect_essence_or_alloy' || !op.forced || !op.forced[slug] || P(op.name) == null) continue;
        const fm = forcedMod({ slug, base: state.base, mods: [] }, op, wantSet(targets));
        if (!fm || !targets.some(t => t.ids.has(fm.id))) continue;
        for (const o of openers) for (const free of freeWays(state, targets, o.opener)) for (const t of [0, 1]) for (const cryst of (crystOk && op.cat !== 'emotion' ? [false, true] : [false])) {
          const p = { opener: o.opener, to: o.to || 0, t, tc: 0, sided: false, fix: 'none', whittle: false, erase: false, fracture: false, desec: desecOptions[0], forcedOp: op.name, cryst, free, flux: o.flux };
          if (!allowedRoute(p, opts && opts.exclude)) continue;
          p.name = strategyName(p); out.push(p);
        }
      }
      return out;
    }
    /** The openings with a Perfect orb that differ from the others on this item: a magic one needs no Transmutation, and with two mods no Augmentation. */
    function perfectOpenings(state) {
      const from = state.rarity === 'normal' ? 0 : state.rarity !== 'magic' ? 3 : state.mods.length < 2 ? 1 : 2, seen = new Set(), L = [];
      for (const to of PERFECT.slice().sort((a, b) => OPEN[a].reduce((x, y) => x + y) - OPEN[b].reduce((x, y) => x + y))) { const k = OPEN[to].slice(from).join(); if (!/2/.test(k) || seen.has(k)) continue; seen.add(k); L.push(to); }
      return L;
    }
    /** The cheapest essence whose resistance a Void Flux turns into the target: a Greater one gives T2, where the chaos essence stops at T3. */
    function fluxOpeners(slug, targets, state) {
      const fx = fluxGoal(slug, targets), L = []; if (!fx || fx.op !== FLUX) return L;   // between the elements the right essence is as good and costs less
      for (const op of DATA.operators) { if (op.kind !== 'regular_essence' || !op.forced[slug]) continue; const F = forcedOptions(slug, op); if (F.length === 1 && fx.ids.has(F[0].id) && P(op.name) != null && !(state && state.mods.some(x => x.m.fams.some(f => F[0].fams.includes(f))))) L.push({ opener: 'ess:' + op.name, to: 0, flux: 'last', c: P(op.name) }); }
      return L.sort((a, b) => a.c - b.c).slice(0, 1);
    }
    /** How a route can come to use an alloy or Perfect Essence: [null] when the essence slot is free, otherwise each way to free it. */
    function freeWays(state, targets, opener) {
      const first = !!opener && opener.startsWith('ess:'), ci = craftedIdx(state);
      if (!first && ci < 0 || state.xc && crafts(state) + (first ? 1 : 0) < 2) return [null];
      const out = [], x = ci >= 0 ? state.mods[ci] : null, wanted = first || (x && targets.some(t => t.ids.has(x.m.id))), locked = state.mods.some(y => y.fr);
      const ok = o => o && P(o.name) != null && !(o.maxIlvl != null && state.ilvl > o.maxIlvl);
      const up = upgradeOpFor(state.slug);
      if (wanted || x.fr) { if (!state.xc && canSocket(state.slug) && P(ASTRID) != null) out.push({ op: ASTRID, rune: true }); }
      if (wanted) { if (!locked && ok(up)) out.push({ op: up.name, up: true }); return out; }
      if (!locked) for (const o of forgeOpsFor(state.slug)) if (ok(o)) out.push({ op: o.name });
      if (!x.fr) { out.push({ op: 'Orb of Annulment', annul: true }); if (P(sideOmen('annul', x.m.side)) != null && removeOmenNeeded(state, x.m.side)) out.push({ op: 'Orb of Annulment', annul: true, sided: true }); }
      return out;
    }
    function ctx_desecHas(slug, t) {
      for (const m of G[slug].pools.desecrated) if (t.ids.has(m.id)) return true;
      return false;
    }
    function bossesFor(slug, ts, fx) {
      const b = new Set(); if (fx) for (const m of G[slug].pools.desecrated) if (m.boss && fx.ids.has(m.id)) b.add(m.boss);
      for (const t of ts) for (const m of G[slug].pools.desecrated) if (t.ids.has(m.id) && m.boss) b.add(m.boss);
      return [...b];
    }

    /** Desecration heads to try on top of the best repair/fill tails. */
    function desecVariants(state, targets, fx) {
      if (state.mods.some(x => x.de)) return [];            // an item can carry only one bone-desecrated modifier
      const slug = state.slug; const ctx = buildCtx(state, targets);
      const cand = targets.filter(t => ctx.inDesecPool.get(t)); if (!cand.length) return [];
      const bones = bonesFor(slug).filter(b => !(b.maxIlvl != null && state.ilvl > b.maxIlvl)).map(b => b.name).filter(b => P(b) != null);
      const onlyDesec = cand.filter(t => t.desecOnly);
      // a lich omen makes the offers that lich's (RULE.lich), so every lich with a mod worth having is tried (its mods need level 65 whatever the bone, so the cheapest bone will do)
      const bosses = bossesFor(slug, cand, fx).filter(b => bossOmenOk(b, slug)), cheap = bones.slice().sort((a, b) => P(a) - P(b))[0], lvl65 = state.ilvl >= 65;
      const out = [];
      for (const bone of bones) for (const sided of [false, true]) for (const echoes of [false, true]) for (const boss of [null].concat(bone === cheap && lvl65 ? bosses : [])) for (const reset of (onlyDesec.length ? [false, true] : [false])) {
        if (sided && P(OM.sinNecro) == null && P(OM.dexNecro) == null) continue;
        if (echoes && P(OM.echoes) == null) continue;
        if (boss && P(BOSS_OMEN[boss]) == null) continue;
        if (reset && P(OM.light) == null) continue;
        out.push({ bone, sided, echoes, boss, reset, needOpen: true });
      }
      return out;
    }
    function buildCtx(state, targets) {
      const slug = state.slug; const desecIds = new Set(); const inDesecPool = new Map();
      const normalIds = new Set(G[slug].pools.normal.map(m => m.id));
      for (const t of targets) {
        const inD = ctx_desecHas(slug, t); let inN = false; for (const id of t.ids) if (normalIds.has(id)) { inN = true; break; }
        if (inD) desecIds.add(t);
        inDesecPool.set(t, inD || inN);           // the combined normal + desecrated pool can offer it
        t.desecOnly = inD && !inN;
      }
      const missed = new Map(), missIds = s => { let k = 0; for (let i = 0; i < targets.length; i++) if (!targetSatisfied(s, targets[i])) k += 2 ** i; let v = missed.get(k); if (!v) missed.set(k, v = wantSet(missingTargets(s, targets))); return v; };   // one set each, never changed
      const fx = fluxGoal(slug, targets, state), wantF = fx && Object.assign(wantSet(targets), { flux: fx.ids });
      return { fx, wantF, targets, full: state.rarity === 'rare' && boneFull(state), want: wantSet(targets), desecIds, inDesecPool, missIds };
    }

    /** Generator: yields progress fractions, returns {ranked, evaluated}. opts (all values in Exalted unless *Div):
     *  budgetDiv, capDiv, n1, n2, keep, currentValueDiv (S), salvageDiv (F), valueDiv (V or null), rankBy: 'cps'|'ev'|'budget'|'p0' */
    /** How often to play the adaptive plan: until about a hundred have finished, so a plan that rarely does is not judged on a handful. */
    const triesFor = (p, least) => Math.min(20000, Math.max(least, Math.ceil(100 / Math.max(p, 0.005))));
    /** All that an adaptive plan rests on, but the two sums of money (money): the same again means that the plan would come out the same. */
    const smartKey = (src, open, targets, fx, opts) => [BASIS, src.slug, src.base.n, src.base.mp, src.base.ms, src.ilvl, itemKey(src), src.mods.map(x => (x.m ? x.m.id : '?') + +!!x.fr + +!!x.de + +!!x.cr).join(), open, targets.map(t => [...t.ids].join('.')).join(), fx ? fx.op + [...fx.ids].join('.') : '', JSON.stringify(opts.exclude || {}), opts.adaptive].join('|');
    const sameMoney = (a, b) => a.length === b.length && a.every((v, i) => v === b[i] || Math.abs(v - b[i]) < 1e-6 * Math.abs(b[i]));
    /** opts.lean: the next step of an adaptive plan that is being followed (smartFrom). Only that plan is looked at, as the others are not on show then, unless it
        never finishes the item. When it gives up on the item, startOver says so and nothing is listed. */
    function* planSteps(state, targets, opts) {
      if (opts && opts.lean && opts.adaptive && opts.smartFrom && state.rarity === 'rare' && !allSatisfied(state, targets)) {
        const r = yield* planWhole(state, targets, opts); if (r.startOver || r.ranked.some(x => x.A0.p > 0)) return Object.assign(r, { lean: true });
      }
      return yield* planWhole(state, targets, opts && opts.lean ? Object.assign({}, opts, { lean: false }) : opts);
    }
    function* planWhole(state, targets, opts) {
      opts = Object.assign({}, opts || {});
      const ctx = buildCtx(state, targets);
      ctx.maxChaos = opts.maxChaos == null ? DEFAULT_MAX_CHAOS : Math.max(0, Math.floor(opts.maxChaos));
      if (ctx.maxChaos === 0) opts.exclude = Object.assign({}, opts.exclude, { chaos: true });
      const capEx = (opts.capDiv || opts.budgetDiv || 10) * DIV, budgetEx = (opts.budgetDiv || 10) * DIV;
      const S = (opts.currentValueDiv || 0) * DIV, F = (opts.salvageDiv || 0) * DIV, V = opts.valueDiv != null ? opts.valueDiv * DIV : null;
      const restartEx = Math.max(0, S - F);
      // a failed item can still carry something with a known price, so each one is valued, not written off
      // on estimates a miss is never worth more than the item was: random leftovers rarely sell (typed prices still count)
      ctx.leftOver = opts.value ? st => Math.max(valueOf(st, opts.known, F), Math.min(S, opts.value(st))) : st => valueOf(st, opts.known, F); if (opts.value && V == null) ctx.win = opts.value;
      // The player holds one item, and each try costs effort even when a replacement is cheap. Routes are compared as if every
      // failed try also cost the least profit they would bother for, so long shots that only pay with a stack of spare items sink.
      const H = (opts.hassleDiv || 0) * DIV, again = sim => S - sim.leftMean + H;
      // fallDiv: a miss goes back to another way of making it that costs this much, a white base for one, and not to another item like this one
      const B = opts.fallDiv != null ? opts.fallDiv * DIV : null, perItem = sim => (!(sim.p > 0) ? Infinity : B != null ? sim.meanCost + (1 - sim.p) * B : (sim.meanCost + (1 - sim.p) * again(sim)) / sim.p);
      const all = opts.lean ? [] : enumerateStrategies(state, targets, opts);
      const results = []; const n1 = opts.n1 || 150;
      for (let i = 0; i < all.length; i++) {
        const p = all[i];
        ctx.chaosUsed = 0; const a0 = policy(p, ctx, state);
        if (!a0 && !allSatisfied(state, targets)) { if (i % 8 === 0) yield 0.35 * i / all.length; continue; }
        const sim = simulate(p, ctx, state, n1, 1000 + i, capEx, 80);
        results.push({ p, prelim: perItem(sim), p1: sim.p, used: sim.used, win: sim.win });
        if (i % 4 === 0) yield 0.35 * i / all.length;
      }
      results.sort((a, b) => a.prelim - b.prelim);
      // phase B: put a desecration head in front of the strongest fill/repair tails
      let evaluated = all.length;
      const variants = opts.lean || (opts.exclude && opts.exclude.desec) ? [] : desecVariants(state, targets);
      if (variants.length) {
        const bestA = results.find(r => r.prelim !== Infinity);
        const opener = state.rarity === 'rare' ? { opener: null, to: 0 } : bestA ? { opener: bestA.p.opener, to: bestA.p.to } : state.rarity === 'normal' ? { opener: 'alch', to: 0 } : { opener: 'tar', to: 0 };
        const tailKey = q => [!!q.blk, !!q.dbl, q.cat, q.t, q.tc, q.sided, q.fix, q.whittle, q.erase, q.fracture].join('|');
        const tails = []; const tk = new Set();
        const addTail = q => { const k = tailKey(q); if (!tk.has(k)) { tk.add(k); tails.push(q); } };
        for (const r of results) { if (r.prelim === Infinity) continue; if (r.p.opener !== opener.opener) continue; addTail(r.p); if (tails.length >= 4) break; }
        for (const d of [{ t: 1, sided: false, fix: 'none' }, { t: 1, sided: true, fix: 'none' }, { t: 2, sided: false, fix: 'none' }, { t: 1, sided: false, fix: 'chaos', tc: 1, whittle: true }])
          addTail(Object.assign({ opener: opener.opener, to: opener.to, tc: 0, sided: false, fix: 'none', whittle: false, erase: false, fracture: false, desec: null }, d));
        const n1b = Math.max(70, Math.floor(n1 * 0.7)); let k = 0; const total = tails.length * variants.length;
        for (const tail of tails) for (const v of variants) {
          const p = Object.assign({}, tail, { opener: opener.opener, to: opener.to, desec: v }); if (!allowedRoute(p, opts.exclude)) continue; p.name = strategyName(p); evaluated++;
          const sim = simulate(p, ctx, state, n1b, 5000 + k, capEx, 80);
          results.push({ p, prelim: perItem(sim), p1: sim.p, used: sim.used, win: sim.win, c1: sim.meanCost });
          if (++k % 4 === 0) yield 0.35 + 0.1 * k / total;
        }
        results.sort((a, b) => a.prelim - b.prelim);
        // the best routes with a bone again, with a cheap overwrite and another bone after a dud
        const base = results.filter(r => r.prelim !== Infinity && r.p.desec && r.p.desec.bone && !r.p.desec.reset && !r.p.forcedOp).slice(0, opts.fast ? 1 : 3), O = opts.exclude && (opts.exclude.essence || opts.exclude.omens) ? [] : overwriters(state, targets);
        for (const r of base) for (const o of O) { const p = Object.assign({}, r.p, { desec: Object.assign({}, r.p.desec, { redo: o.op }) }); p.name = strategyName(p); evaluated++; const sim = simulate(p, ctx, state, n1b, 5800 + k++, capEx, 80); if (sim.used.k.over) results.push({ p, prelim: perItem(sim), p1: sim.p, used: sim.used, win: sim.win }); }
        results.sort((a, b) => a.prelim - b.prelim);
      }
      // Void Flux: on its own, and behind a bone (the reveal then also takes a resistance it can turn), on top of the strongest tails
      if (!opts.lean && ctx.fx && !targetSatisfied(state, ctx.fx.t) && !(state.rarity === 'rare' && !fluxOpen(state, ctx.fx) && !fluxSure(state, ctx.fx) && !results.some(r => r.p.fix !== 'none' && r.p1 > 0))) {
        const heads = [null].concat(opts.fast || (opts.exclude && opts.exclude.desec) ? [] : desecVariants(state, targets, ctx.fx)), tails = [], tk = new Set(), many = missingTargets(state, targets).length > 1;
        const tail = q => { const k = [q.opener, q.to, q.blk, q.dbl, q.cat, q.t, q.tc, q.sided, q.fix].join('|'); if (!tk.has(k)) { tk.add(k); tails.push(q); } };
        for (const r of results) { if (tails.length >= (opts.fast ? 1 : 3)) break; if (r.prelim !== Infinity && !r.p.fracture && !r.p.forcedOp && !r.p.free && !(r.p.desec && !r.p.desec.reveal)) tail(r.p); }
        const b = tails[0] || { opener: state.rarity === 'rare' ? null : state.rarity === 'normal' ? 'alch' : 'tar', to: 0 }; for (const s of [false, true]) tail({ opener: b.opener, to: b.to, t: 1, tc: 0, sided: s, fix: 'none', whittle: false, erase: false, fracture: false, desec: state.mods.some(isUnrevealed) ? { reveal: true, echoes: false } : null });
        let k = 0; for (const q of tails) for (const d of heads) for (const flux of many ? ['last', 'now'] : ['now']) {
          const p = Object.assign({}, q, d ? { desec: d } : {}, { flux, fluxOp: ctx.fx.op }); if (!allowedRoute(p, opts.exclude)) continue; p.name = strategyName(p) + (flux === 'last' ? ' last' : ''); evaluated++;
          const sim = simulate(p, ctx, state, Math.max(opts.fast ? 12 : 70, Math.floor(n1 * 0.7)), 8000 + k, capEx, 80); if (sim.used.k.flux && sim.used.k.flux.runs >= 0.1 * sim.N) results.push({ p, prelim: perItem(sim), p1: sim.p, used: sim.used, win: sim.win });
          if (++k % 4 === 0) yield 0.45;
        }
        results.sort((a, b) => a.prelim - b.prelim);
      }
      // phase C: Conquerors of Wraeclast Forgemark (swap a junk mod for a fractured reveal) on top of the strongest tails
      const forgeNames = forgeOpsFor(state.slug).map(o => ({ nm: o.name, i: o.forgeTier })).filter(f => P(f.nm) != null && !(FORGE_TIERS[f.i].maxIlvl != null && state.ilvl > FORGE_TIERS[f.i].maxIlvl));
      if (!opts.lean && forgeNames.length && !(opts.exclude && opts.exclude.forge)) {
        if (!state.mods.some(x => x.fr) && ctx.targets.length) {
          const tailKeyF = q => [!!q.blk, !!q.dbl, q.cat, q.opener, q.to, q.t, q.tc, q.sided, q.fix, q.whittle, q.erase, q.desec ? JSON.stringify(q.desec) : ''].join('|');
          const tailsF = []; const tkF = new Set();
          for (const r of results) { if (r.prelim === Infinity || r.p.fracture || r.p.forge != null) continue; const k = tailKeyF(r.p); if (tkF.has(k)) continue; tkF.add(k); tailsF.push(r.p); if (tailsF.length >= 5) break; }
          const base0 = tailsF[0] || { opener: state.rarity === 'rare' ? null : state.rarity === 'normal' ? 'alch' : 'tar', to: 0, tc: 0, sided: false, whittle: false, erase: false, desec: null };
          for (const d of [{ t: 1, sided: false, fix: 'none' }, { t: 2, sided: false, fix: 'none' }, { t: 1, sided: false, fix: 'chaos', tc: 1 }]) {
            const q = Object.assign({}, base0, { tc: 0, whittle: false, erase: false, fracture: false, desec: null }, d); const k = tailKeyF(q); if (!tkF.has(k)) { tkF.add(k); tailsF.push(q); }
          }
          let kf = 0;
          for (const tail of tailsF) for (const f of forgeNames) {
            const p = Object.assign({}, tail, { forge: f.i, forgeName: f.nm, fracture: false, flux: null }); if (!allowedRoute(p, opts.exclude)) continue; p.name = strategyName(p); evaluated++;
            const simF = simulate(p, ctx, state, Math.max(70, Math.floor(n1 * 0.7)), 9000 + kf++, capEx, 80);
            results.push({ p, prelim: perItem(simF), p1: simF.p, used: simF.used });
            if (forgeVictims(state, ctx.want).length > 1 || state.mods.length < 6) {   // marking every unwanted mod: more slots rerolled for more forgemarks
              const pa = Object.assign({}, p, { forgeAll: true }); pa.name = strategyName(pa); evaluated++;
              const simA = simulate(pa, ctx, state, Math.max(70, Math.floor(n1 * 0.7)), 9500 + kf, capEx, 80);
              results.push({ p: pa, prelim: perItem(simA), p1: simA.p, used: simA.used });
            }
            if (kf % 4 === 0) yield 0.45;
          }
          results.sort((a, b) => a.prelim - b.prelim);
        }
      }
      // phase D: Perfect Orbs to open with, on the strongest routes that open with orbs. They pay where the item to open is worth keeping: a good magic drop, a dear base
      const perfect = opts.lean ? [] : perfectOpenings(state);
      if (perfect.length) {
        const tails = results.filter(r => r.prelim !== Infinity && r.p.opener === 'tar').slice(0, opts.fast ? 1 : 3); let k = 0;
        for (const r of tails) for (const to of opts.fast ? perfect.slice(0, 1) : perfect) {
          const p = Object.assign({}, r.p, { to }); if (!allowedRoute(p, opts.exclude)) continue; p.name = strategyName(p); evaluated++;
          const sim = simulate(p, ctx, state, opts.fast ? 40 : Math.max(200, n1), 9800 + k, capEx, 80);
          results.push({ p, prelim: perItem(sim), p1: sim.p, used: sim.used, win: sim.win });
          if (++k % 4 === 0) yield 0.45;
        }
        results.sort((a, b) => a.prelim - b.prelim);
      }
      // Routes that made the same moves are one craft here: keep the plainest.
      { const by = new Map(), size = r => strategyParts(r.p).reduce((s, x) => s + 1 + x.omens.length, 0);
        for (const r of results) { if (r.prelim === Infinity) continue; const k = useKey(r.used) + (r.p.forgeAll ? ' | all marked' : ''), o = by.get(k); r.size = size(r); if (!o || r.size < o.size) by.set(k, r); }
        const only = new Set(by.values()); for (let i = results.length - 1; i >= 0; i--) if (results[i].prelim !== Infinity && !only.has(results[i])) results.splice(i, 1); }
      const finalists = []; const seen = new Set(); const keep = opts.keep || 12;
      // Void Flux routes come in many near copies: the best few go on beside the others, never in their place
      const fluxN = Math.min(4, Math.ceil(keep / 3)); let nf = 0, no = 0, nt = 0; const dear = p => p.to > 1;   // and so do those with a Perfect opening
      for (const r of results) { if (r.prelim === Infinity || seen.has(r.p.name) || (dear(r.p) ? nt >= fluxN - 1 : r.p.flux ? nf >= fluxN : no >= keep)) continue; if (dear(r.p)) nt++; else if (r.p.flux) nf++; else no++; seen.add(r.p.name); finalists.push(r); }
      // keep a few of the highest single-attempt success rates too (they matter when the budget is tight)
      const byP = results.filter(r => r.p1 > 0 && !r.p.flux && !dear(r.p) && !seen.has(r.p.name)).sort((a, b) => b.p1 - a.p1);
      for (const r of byP) { if (no >= keep + 4) break; if (seen.has(r.p.name)) continue; seen.add(r.p.name); finalists.push(r); no++; }
      // Always keep the best omen route and the best Forgemark route as options, even when they cost more than the
      // leaders: the page then shows what they would cost instead of silently leaving them out (asked 21 Dec 2026).
      const usesOmens = (p, U) => { const np = omenPlan(p, state, targets, U); return !!(np.exalt.length || np.erase.length || np.annul.length || np.necro.length || np.cryst.length || np.boss || np.echoes || np.light || np.whittle || np.fill || np.dbl || np.cat); };
      for (const pick of [r => usesOmens(r.p, r.used), r => useOf(r.used, 'forge')]) {
        if (finalists.some(pick)) continue;
        const best = results.find(r => r.prelim !== Infinity && pick(r) && !seen.has(r.p.name));
        if (best) { seen.add(best.p.name); finalists.push(best); }
      }
      // To sell, a lich omen can give way to the plain cheap bone (nicheLast in craft_app.js), so the cheapest such route stays in beside one: it was cut on some swords, and a bone of 2 to 8.5 div led (1 Jan 2027)
      if (ctx.win && finalists.some(r => r.p.desec && r.p.desec.boss)) {
        const plain = results.filter(r => r.c1 != null && r.prelim !== Infinity && !r.p.desec.boss && !r.p.desec.echoes && !/^Ancient/.test(r.p.desec.bone)).sort((a, b) => a.c1 - b.c1)[0];
        if (plain && !seen.has(plain.p.name)) { seen.add(plain.p.name); finalists.push(plain); }
      }
      const n2 = opts.n2 || 1500; const ranked = [];
      // the adaptive plan: worked out for this item, or for what the best way of opening a white or magic one leaves
      let startOver = null, adapt = null, capS = capEx;
      if (opts.adaptive && targets.length) {
        // F: the item a craft in progress began with. Starting over means going back to one like that, not to one like today's
        const F0 = state.rarity === 'rare' ? opts.smartFrom : null, src = F0 ? F0.state : state;
        const open = src.rarity === 'rare' ? [null] : F0 ? [F0.open] : [...new Set(results.filter(r => r.prelim !== Infinity && r.p.opener && !(r.p.to > 1)).map(r => r.p.opener + '|' + (r.p.to || 0)))].slice(0, 2);
        if (!open.length) open.push('tar|1', 'tar|3');   // four high mods: no set route got there in its short run, and the page used to say there was no way at all (30 Dec 2026)
        if (targets.length > 5) open.splice(1);   // six mods take about 20 s for each opening, and the second hardly differs
        let bestS = null;
        // what an opening leaves, and its cost. 200 goes were too few (30 Dec 2026): one lucky base among them passed for one in 200, so the plan threw good bases away
        const opened = function* (p, N) {
          const rng = mulberry32(77), L = []; let c = 0;
          for (let i = 0; i < N; i++) { if (i % 200 === 199) yield 0.45; let s = src; for (let k = 0; k < 6 && s.rarity !== 'rare'; k++) { const a = policy(p, ctx, s); if (!a) break; const q = applyOp(s, a.op, a.omens, rng, ctx.want); if (!q.ok) break; c += opCost(a.op, a.omens) || 0; s = q.state; } if (s.rarity === 'rare') L.push(s); }
          return L.length ? { L, c: c / L.length } : null;
        };
        // finding another item is a bother, but never more of one than a tenth of what a finished item sells for: nobody spends a divine to save a one chaos item
        const sells = V != null ? V : results.reduce((a, x) => Math.max(a, x.win || 0), 0), HS = F0 ? F0.bother : sells > 0 ? Math.min(H, sells / 10) : H;
        for (let oi = 0; oi < open.length; oi++) {
          const o = open[oi], p = { opener: o ? o.split('|')[0] : null, to: o ? +o.split('|')[1] : 0, t: 1, tc: 0, sided: false, fix: 'none', whittle: false, erase: false, fracture: false, desec: null, name: SMART }; if (!allowedRoute(p, opts.exclude)) continue;
          const key = smartKey(src, o, targets, ctx.fx, opts), cash = [F0 ? F0.redo : S, HS, B == null ? -1 : B], old = F0 && F0.smart;
          // the plan that is followed already holds every roll: nothing to work out again (4 to 5 seconds a step, 3 Jan 2027)
          if (old && old.key === key && sameMoney(old.cash, cash) && old.knows(state)) { bestS = { p: Object.assign(p, { smart: Object.assign({}, old) }), v: old.v + old.open, b: old.best + old.open, again: null }; break; }
          let roots = [src], c = 0;
          if (o) { const w = yield* opened(p, 4000); if (!w) continue; roots = w.L; c = w.c; }
          const g = solveSmart(roots, targets, { fx: ctx.fx, exclude: Object.assign({}, opts.exclude, opts.adaptive === 'nochaos' ? { chaos: true } : null), giveUp: B }, (F0 ? F0.redo : S) + HS + c + CLICK, F0 ? state : null, (F0 ? F0.redo : S) + c); let x; while (!(x = g.next()).done) yield 0.45;
          if (x.value) Object.assign(x.value, { key, cash, open: c });
          // again(ex, also): the same plan worked out for another price of the item it starts from (buySteps)
          if (x.value && (!bestS || x.value.best + c < bestS.b)) bestS = { p: Object.assign(p, { smart: x.value }), v: x.value.v + c, b: x.value.best + c, again: F0 ? null : ex => solveSmart(roots, targets, { fx: ctx.fx, exclude: Object.assign({}, opts.exclude, opts.adaptive === 'nochaos' ? { chaos: true } : null) }, ex + HS + c + CLICK, null, ex + c) };
          // a Perfect opening is judged by what the plan just found still has to spend on what it leaves, and is worked out in full only when that comes out cheaper
          if (oi === open.length - 1 && bestS && !F0 && src.rarity !== 'rare' && !open.some(q => /[2-9]$/.test(q))) {
            const worth = function* (to) { const q = Object.assign({}, bestS.p, { smart: undefined, opener: 'tar', to }); if (!allowedRoute(q, opts.exclude)) return Infinity; const w = yield* opened(q, 4000); return w ? w.c + w.L.reduce((a, s) => a + bestS.p.smart.left(s), 0) / w.L.length : Infinity; };
            let top = null, v0 = bestS.p.opener === 'tar' ? yield* worth(bestS.p.to) : bestS.v; for (const to of perfectOpenings(src)) { const v = yield* worth(to); if (v < v0 * 0.99) { v0 = v; top = to; } }
            if (top != null) open.push('tar|' + top);
          }
        }
        if (bestS) {
          evaluated++; bestS.p.smart.bother = HS; bestS.p.smart.again = bestS.again; adapt = bestS.p;
          if (F0 && !bestS.p.smart.act(state)) startOver = { again: B != null ? B : bestS.v };   // another item is cheaper than saving this one
          else { if (opts.rankBy === 'fit' && V == null) capS = Math.max(capEx, 5 * bestS.v);   // a goal is no question of profit: the tries that finish a dear one cost the most, and counted as failed at 150 div they made it look twice as dear
            let sim = simulate(bestS.p, ctx, state, 60, 3000, capS, SMART_STEPS); for (const N of [6000, 60000]) if (!(sim.p > 0) && N * sim.meanSteps < 1e8) sim = simulate(bestS.p, ctx, state, N, 3001, capS, SMART_STEPS);   // on a cheap base it gives up early, so one in a hundred may finish and it still costs least. Tries that all run into SMART_STEPS never finish: thousands more took minutes for nothing
            if (sim.p > 0) finalists.unshift({ p: bestS.p, prelim: 0, p1: sim.p, used: sim.used }); }
        }
      }
      const wilson = (k, n) => { if (!n) return [0, 1]; const z = 1.645, ph = k / n, d = 1 + z * z / n, c = ph + z * z / (2 * n), h = z * Math.sqrt(ph * (1 - ph) / n + z * z / (4 * n * n)); return [Math.max(0, (c - h) / d), Math.min(1, (c + h) / d)]; };
      const key = {
        fit: r => r.A0.p > 0 ? (B != null ? r.A0.meanCost + (1 - r.A0.p) * B : (r.A0.meanCost + (1 - r.A0.p) * (S - r.A0.left + H)) / r.A0.p) : Infinity,
        cps: r => r.comb.expected == null ? Infinity : r.comb.expected,
        ev: r => r.evNet == null ? Infinity : -r.evNet,
        budget: r => -(r.comb.withinBudget * 1e6) + (r.comb.expected == null ? 1e9 : r.comb.expected) * 1e-3,
        p0: r => -r.A0.p,
      }[opts.rankBy || (V != null || ctx.win ? 'ev' : 'fit')];
      // An estimated sale price is held to CEIL times the cheapest way to make the thing: buy one like this, then finish it by the best route found
      const money0 = (r, top) => {
        const a = r.A0, x = V != null ? V : ctx.win ? Math.min(r.raw, top || Infinity) : null, back = a.p * x + (1 - a.p) * (ctx.win ? a.left = Math.min(a.left, x) : a.left); r.win = x;
        r.evNet = x != null ? back - a.meanCost - S : null; r.evLo = ctx.win ? (back - S) / 2 - a.meanCost : r.evNet;
        r.profitPerFinished = x != null && r.comb.expected != null ? x - r.comb.expected : null;
        r.roi = x != null && a.meanCost + S > 0 ? back / (a.meanCost + S) - 1 : null;
      };
      let ceil = null;   // kept with the craft: the cheapest way to make it, when only one plan is looked at
      const settle = L => { if (ctx.win && L.length) { const top = ceil = Math.min((opts.lean && opts.smartFrom.ceil) || Infinity, CEIL * (S + Math.min(...L.map(r => r.comb.expected == null ? Infinity : r.comb.expected)))); for (const r of L) money0(r, top); } L.sort((a, b) => key(a) - key(b)); };
      const finish = (p, A0, seed) => {
        const comb = combine(A0, restartEx, budgetEx, seed, 3000, p.smart ? capS : capEx, S, B);
        ctx.chaosUsed = 0; const first = policy(p, ctx, state); if (first && useOf(A0.used, 'flux') && fluxOpen(state, ctx.fx)) first.fx = ctx.fx;   // a mod it can turn is progress on this step too
        const k = Math.round(A0.p * A0.N), ci = wilson(k, A0.N);
        const np = omenPlan(p, state, targets, A0.used);
        const r = { p, name: p.name, title: strategyName(p, np, A0.used), parts: strategyParts(p, np, A0.used), omens: np, used: A0.used, sim: A0, A0: { p: A0.p === 1 && !p.forcedOp && !/^ess:/.test(p.opener || '') && !(first && first.op in FLUXES) ? 0.999 : A0.p, left: A0.leftMean, fails: opts.keepFails ? A0.fails : undefined, wins: A0.wins, lo: ci[0], hi: ci[1], N: A0.N, chaosMax: A0.chaosMax || 0, meanCost: A0.meanCost, capped: A0.capped, meanSteps: A0.meanSteps, succSteps: A0.succSteps }, comb, first, exampleTrail: A0.exampleTrail };
        const np0 = unlisted(Object.values(A0.used.k).flatMap(u => Object.keys(u.ops).concat(Object.keys(u.omens)))); if (np0.length) r.noPrice = np0;
        r.raw = A0.win; money0(r);   // win: what a finished one sells for, typed or estimated from the items this route really makes; evLo: the profit if estimates are twice too high
        return r;
      };
      for (let i = 0; i < finalists.length; i++) {
        const p = finalists[i].p;
        ranked.push(finish(p, simulate(p, ctx, state, p.smart ? triesFor(finalists[i].p1, n2) : n2, 7000 + i, p.smart ? capS : capEx, p.smart ? SMART_STEPS : 120), 4242 + i));
        yield 0.45 + 0.35 * (i + 1) / finalists.length;
      }
      settle(ranked);
      if (opts.onPartial) opts.onPartial(ranked.map(r => Object.assign({}, r, { sim: undefined, partial: true })));
      // refine the leaders: more samples tighten the success-rate estimate
      const topN = Math.min(opts.refine == null ? 4 : opts.refine, ranked.length);
      for (let i = 0; i < topN; i++) {
        const old = ranked[i], p = old.p; const extra = simulate(p, ctx, state, p.smart ? n2 : opts.n3 || 3000, 31000 + i, p.smart ? capS : capEx, p.smart ? SMART_STEPS : 120);
        const A = old.sim, N = A.N + extra.N, costs = new Float64Array(N), ok = new Uint8Array(N), left = new Float64Array(N); left.set(A.left, 0); left.set(extra.left, A.N); costs.set(A.costs, 0); costs.set(extra.costs, A.N); ok.set(A.ok, 0); ok.set(extra.ok, A.N);
        let succ = 0, sum = 0; for (let j = 0; j < N; j++) { succ += ok[j]; sum += costs[j]; }
        let lf = 0; for (let j = 0; j < N; j++) lf += left[j];
        const merged = { N, used: addUse(A.used, extra.used), win: succ ? (A.win * A.p * A.N + extra.win * extra.p * extra.N) / succ : 0, left, leftMean: succ < N ? lf / (N - succ) : 0, fails: A.fails, wins: A.wins, chaosMax: Math.max(A.chaosMax || 0, extra.chaosMax || 0), p: succ / N, meanCost: sum / N, costs, ok, capped: (A.capped * A.N + extra.capped * extra.N) / N, meanSteps: (A.meanSteps * A.N + extra.meanSteps * extra.N) / N, succSteps: extra.succSteps || A.succSteps, exampleTrail: A.exampleTrail || extra.exampleTrail };
        ranked[i] = finish(p, merged, 4242 + i);
        yield 0.8 + 0.2 * (i + 1) / topN;
      }
      settle(ranked);
      for (const r of ranked) delete r.sim;
      // a route whose omen is never needed on this item reads the same as the plain one: keep the better of the two
      { const seenT = new Set(); for (let i = 0; i < ranked.length; i++) { if (seenT.has(ranked[i].title)) { ranked.splice(i, 1); i--; } else seenT.add(ranked[i].title); } }
      return { ranked, startOver, adapt, evaluated, ctx, restartEx, S, F, V, ceil };
    }
    /** Buying the item a craft starts from: the most one may cost, and how many it takes. Generator; r: the route to follow (one of planSteps' ranked,
        res: what planSteps returned), o.sell(a): what a finished one brings in Exalted Orbs, given a = { p, cost } of a try, o.keep: the profit wanted
        of every finished one. A try that fails is written off whole. Returns { pay (may be negative: no price pays), p, cost, sell, each (items a finished one), n90
        (items for nine crafts in ten to finish one), at: { p, each, n90 } the same at the price the plan was made for }.
        A set route does the same at any price. The adaptive plan gives up on an item sooner the cheaper the next one is, so it is worked out again at the
        price found until that stops moving: each round's price is one its own plan breaks even at, so it only climbs. */
    function* buySteps(state, res, r, o) {
      const N = r.p.smart ? triesFor(r.A0.p, o.n || 1500) : o.n || 1500, cap = o.capEx || Infinity, of = a => a.p * (o.sell(a) - (o.keep || 0)) - a.cost;
      const count = p => ({ p, each: p > 0 ? 1 / p : null, n90: p >= 1 ? 1 : p > 0 ? Math.ceil(Math.log(0.1) / Math.log(1 - p)) : null });
      let a = { p: r.A0.p, cost: r.A0.meanCost }, pay = of(a); const at = count(a.p);
      if (r.p.smart && r.p.smart.again) for (let k = 0; k < 3 && pay > 0; k++) {
        const g = r.p.smart.again(pay); let x; while (!(x = g.next()).done) yield (k + 0.5) / 3;
        if (!x.value) break;
        const sim = simulate(Object.assign({}, r.p, { smart: x.value }), res.ctx, state, N, 52000 + k, cap, SMART_STEPS), b = { p: sim.p, cost: sim.meanCost }, v = of(b);
        yield (k + 1) / 3; if (!(v > pay)) break;
        const near = v < pay * 1.05; a = b; pay = v; if (near) break;
      }
      return Object.assign({ pay, cost: a.cost, sell: o.sell(a), at }, count(a.p));
    }
    /** A base that already has a wanted mod on it, set against the white one: the most each may cost and still come out no dearer. Generator; res: what planSteps
        returned for the white base, o.white: what a finished one costs from white bases, their price counted (or less, when it sells for less than that takes),
        in Exalted Orbs. Three kinds: a magic one with one wanted mod, a magic one with two, a rare with one fractured.
        What else is on it is random and never a wanted mod, so an item bought for its one mod is no worse than the one counted here. A miss goes back to a white base.
        Returns [{ kind: 'one' | 'two' | 'frac', T: [targets on it], pay, p, cost }], the dearest first, those worth an Exalted Orb or more. Every pay comes from
        playing the craft with the real rules, less the error of that count. */
    function* partSteps(state, res, o) {
      const r = res.adapt, ctx = res.ctx, out = []; if (!r || state.rarity !== 'normal') return out;
      const { slug, base } = state, rng = mulberry32(90210), N = o.n || 2400, KEEP = 24, blank = L => Object.assign(freshState(slug, base.n, state.ilvl), { rarity: 'magic', mods: L }), isHit = m => ctx.targets.some(t => t.ids.has(m.id));
      const pool = eligiblePool(blank([]), {}), rowOf = t => { let b = null, w = 0; pool.mods.forEach((m, j) => { if (t.ids.has(m.id) && (!b || m.tier > b.tier || (m.tier === b.tier && pool.ws[j] > w))) { b = m; w = pool.ws[j]; } }); return b; };
      const T = ctx.targets.map(t => ({ t, m: rowOf(t) })).filter(x => x.m), clash = (a, b) => a.m.fams.some(f => b.m.fams.includes(f));
      const junk = (st, n, side) => { for (let k = 0; k < n; k++) { const L = eligiblePool(st, side ? { side } : {}); let tot = 0; L.mods.forEach((m, j) => { if (!isHit(m)) tot += L.ws[j]; }); if (!tot) break; let x = rng() * tot, m = null; for (let j = 0; j < L.mods.length; j++) if (!isHit(L.mods[j])) { m = L.mods[j]; if ((x -= L.ws[j]) < 0) break; } st = Object.assign(cloneState(st), { mods: st.mods.concat({ m, fr: false, de: false }) }); } return st; };
      const C = []; for (const x of T) C.push({ kind: 'one', on: [x] }, { kind: 'frac', on: [x] });
      for (const x of T) for (const y of T) if (x.m.isP && !y.m.isP && !clash(x, y)) C.push({ kind: 'two', on: [x, y] });
      const openers = new Map(); for (const p of enumerateStrategies(blank([]), ctx.targets, { exclude: o.exclude })) openers.set(p.opener + '|' + (p.to || 0), p);
      if (allowedRoute({ opener: 'tar' }, o.exclude)) for (const to of perfectOpenings(blank([]))) openers.set('tar|' + to, { opener: 'tar', to });
      // what each can look like once it is rare, by every way of getting it there
      for (const c of C) {
        const mods = c.on.map(x => ({ m: x.m, fr: c.kind === 'frac', de: false })); c.ways = []; c.from = [];
        for (let i = 0; i < KEEP; i++) { const st = blank(mods); if (c.kind === 'frac') { st.rarity = 'rare'; c.from.push(junk(st, 3)); } else c.from.push(junk(st, 2 - mods.length, mods[0].m.isP ? SUFFIX : PREFIX)); }
        if (c.kind === 'frac') { c.ways.push({ opener: null, to: 0, c: 0, L: c.from }); continue; }
        for (const q of openers.values()) {
          if (/^ess:/.test(q.opener) && c.on.some(x => x.t.ids.has(forcedMod(blank([]), OPS.get(q.opener.slice(4)), ctx.want).id))) continue;   // that mod is on it already
          const w = { opener: q.opener, to: q.to || 0, c: 0, L: [] }; let n = 0;
          for (let i = 0; i < 160; i++) { const s = c.from[i % KEEP], a = policy(w, ctx, s), g = a && applyOp(s, a.op, a.omens, rng, ctx.want); if (!g || !g.ok || g.state.rarity !== 'rare') continue; n++; w.c += opCost(a.op, a.omens) || 0; w.L.push(g.state); }
          if (n >= 80) { w.c /= n; c.ways.push(w); }
        }
      }
      const g = solveSmart(C.flatMap(c => c.ways.flatMap(w => w.L)), ctx.targets, { fx: ctx.fx, exclude: o.exclude, giveUp: o.white }, 0, null, 0); let x; while (!(x = g.next()).done) yield 0.3; const smart = x.value; if (!smart) return out;
      for (const c of C) { for (const w of c.ways) w.v = w.c + w.L.reduce((a, s) => a + smart.left(s), 0) / w.L.length; c.ways.sort((a, b) => a.v - b.v); }
      // then played: the worth is what a finished one costs from white, times the chance, less the currency
      for (let i = 0; i < C.length; i++) {
        const c = C[i], w = c.ways[0]; if (!w) continue; const p = Object.assign({}, r, { opener: w.opener, to: w.to, smart }), n = Math.ceil(N / KEEP), X = []; let ok = 0, sum = 0;
        for (let k = 0; k < KEEP; k++) { const s = simulate(p, ctx, c.from[k], n, 61000 + i * 100 + k, o.capEx || Infinity, SMART_STEPS); for (let j = 0; j < n; j++) { X.push(s.ok[j] * o.white - s.costs[j]); ok += s.ok[j]; sum += s.costs[j]; } }
        const mean = X.reduce((a, v) => a + v, 0) / X.length, se = Math.sqrt(X.reduce((a, v) => a + (v - mean) ** 2, 0) / X.length / X.length), pay = mean - se;
        if (pay >= 1) out.push({ kind: c.kind, T: c.on.map(y => y.t), mods: c.on.map(y => y.m), pay, se, p: ok / X.length, cost: sum / X.length, way: w.opener });
        yield 0.3 + 0.7 * (i + 1) / C.length;
      }
      return out.sort((a, b) => b.pay - a.pay);
    }
    function planAll(state, targets, opts) { const g = planSteps(state, targets, opts); let r; while (!(r = g.next()).done); return r.value; }
    // a timer waits 4 ms or more once a few follow each other; a message does not, and typing and drawing still get their turn between two
    const soon = (() => {
      if (typeof MessageChannel !== 'function' || typeof window === 'undefined') return f => setTimeout(f, 0);
      const c = new MessageChannel(), L = []; c.port1.onmessage = () => { const f = L.shift(); if (f) f(); };
      return f => { L.push(f); c.port2.postMessage(0); };
    })();
    /** Async runner for the browser: slices work so the page stays responsive. */
    function planAsync(state, targets, opts, onProgress) {
      return new Promise((resolve, reject) => {
        const g = planSteps(state, targets, opts);
        const tick = () => {
          try {
            const t0 = Date.now(); let r;
            do { r = g.next(); if (!r.done && onProgress) onProgress(r.value); } while (!r.done && Date.now() - t0 < 40);
            if (r.done) resolve(r.value); else soon(tick);
          } catch (e) { reject(e); }
        };
        soon(tick);
      });
    }

    // ---------- profit crafting: sellable versions of an item ----------
    const IDEA_TIER = [0, 1, 0.8, 0.62];                 // how much of a mod's pull is left at T1, T2, T3
    const styleOf = x => /cast speed|spell|mana regeneration/i.test(x) ? 'spell' : /attack|accuracy|physical damage|(melee|projectile|trap) skills/i.test(x) ? 'attack' : null;
    // mods a buyer treats alike (any one elemental resistance, either kind of local defence) make one idea, not three
    const alike = fam => (/^AnyOf:|^(Fire|Cold|Lightning)Resistance$/.test(fam) ? 'ele' : /^(DefencesPercent|LocalPhysicalDamageReductionRatingPercent|BaseLocalDefences)/.test(fam) ? 'def' : /^IncreaseSocketedGemLevel/.test(fam) ? 'lvl' : fam);
    const sigOf = targets => targets.map(t => alike(t.fam)).sort().join();
    /** Target sets worth trying: the good mods the item has, plus one to three in-demand mods that fit beside them.
     *  rankOf(family) is its place in the wanted list for this kind of item (0 = most wanted, Infinity = not wanted).
     *  Attack and spell mods are never mixed: nobody shops for both. This is demand, not price. */
    function ideaCandidates(state, rankOf, opts) {
      const learn = (opts && opts.learn) || (() => 1), knownSets = (opts && opts.knownSets) || [];
      const cap = { prefix: state.base.mp, suffix: state.base.ms }, pull = (f, tier) => (IDEA_TIER[tier] || 0) / (1 + 0.22 * Math.min(12, rankOf(f))) * learn(f.fam);
      const fams = familyList(state.slug, state.ilvl, state.base).filter(f => !f.desecOnly && rankOf(f) < Infinity), txt = f => String((f.tiers[0] || {}).txt || '');
      const keep = [];
      for (const x of state.mods) { if (isUnrevealed(x) || x.m.tier > 3) continue; const f = fams.find(y => y.fam === x.m.fam); if (f && !keep.some(k => k.f === f)) keep.push({ f, tier: x.m.tier, cr: x.cr }); }
      // an essence mod is not worth protecting when its side is full and a better mod could have the slot
      for (const k of keep.filter(k => k.cr)) if (state.mods.filter(x => x.m.side === k.f.side).length >= cap[k.f.side] && fams.some(f => f.side === k.f.side && f !== k.f && !keep.some(y => y.f === f) && pull(f, 3) > pull(k.f, k.tier))) keep.splice(keep.indexOf(k), 1);
      const pool = eligiblePool({ slug: state.slug, base: state.base, ilvl: state.ilvl, rarity: 'rare', mods: [] }, {}), w = (f, tier) => { let s = 0; pool.mods.forEach((m, i) => { if ((f.any ? f.any.includes(m.fam) : m.fam === f.fam) && m.tier <= tier) s += pool.ws[i]; }); return s / (pool.total || 1); };
      // a low roll of a wanted mod already on the item locks that mod out, so it is not offered
      const free = fams.filter(f => !keep.some(k => k.f === f) && !state.mods.some(x => x.m.fams.some(g => f.groups.has(g)))), mix = free.filter(f => f.any).sort((a, b) => b.any.length - a.any.length)[0];
      // two of the three wanted at once: start from a different one per item, so no element is always first
      const turn = f => (ELE.indexOf(f.fam) + state.mods.reduce((s, x) => s + x.m.ix, 0)) % 3;
      const adds = free.filter(f => !f.any || f === mix).sort((a, b) => rankOf(a) - rankOf(b) || (b.any ? 1 : 0) - (a.any ? 1 : 0) || turn(a) - turn(b)).filter((f, i, L) => alike(f.fam) !== 'lvl' || L.filter((y, j) => j < i && alike(y.fam) === 'lvl').length < 2).slice(0, 8);
      const out = [], n = keep.length;
      const build = (list, tier) => {
        if (mix && list.filter(f => mix.any.includes(f.fam)).length === 1) return;   // one resistance: any of them will do, so ask for that
        const all = keep.concat(list.map(f => ({ f, tier: Math.min(tier, Math.max(...f.tiers.map(t => t.tier))) })));
        for (const sd of [PREFIX, SUFFIX]) if (all.filter(x => x.f.side === sd).length > cap[sd]) return;
        if (all.some((x, i) => all.some((y, j) => j > i && [...x.f.groups].some(g => y.f.groups.has(g))))) return;   // one mod of a group per item
        const st = new Set(all.map(x => styleOf(txt(x.f))).filter(Boolean)); if (st.size > 1) return;
        if (/^Boots/.test(state.slug) && !all.some(x => /movement speed/i.test(txt(x.f)))) return;   // boots without it hardly sell
        const share = list.map(f => w(f, tier)); if (share.some(s => s <= 0)) return;
        out.push({ k: list.length, good: all.length, targets: all.map(x => ({ fam: x.f.fam, maxTier: x.tier })), pull: all.reduce((s, x) => s + pull(x.f, x.tier), 0), ease: share.reduce((s, x) => s + Math.log(x), 0) });
      };
      const min = Math.max(1, 2 - n), max = Math.max(min, Math.min(3, 4 - n));
      const comb = (k, from, cur) => { if (cur.length === k) { build(cur, 3); if (k === 1) build(cur, 2); return; } for (let i = from; i < adds.length; i++) comb(k, i + 1, cur.concat(adds[i])); };
      for (let k = min; k <= max; k++) comb(k, 0, []);
      const bySig = new Map(); for (const c of out) { const k = sigOf(c.targets) + '|' + c.targets.map(t => t.maxTier).sort().join(), o = bySig.get(k); if (!o || c.ease > o.ease + 1e-9) bySig.set(k, c); }
      out.length = 0; out.push(...bySig.values());
      const pickN = []; for (let k = min; k <= max; k++) pickN.push(...out.filter(c => c.k === k).sort((a, b) => (b.pull + 0.12 * b.ease) - (a.pull + 0.12 * a.ease)).slice(0, 4));
      // sets the player has priced before are always worth another look on an item they fit
      const byFam = new Map(familyList(state.slug, state.ilvl).map(f => [f.fam, f]));
      for (const ts of knownSets.slice(0, 4)) {
        const all = ts.map(t => ({ f: byFam.get(t.fam), tier: t.maxTier })); if (all.some(x => !x.f)) continue;
        if ([PREFIX, SUFFIX].some(sd => all.filter(x => x.f.side === sd).length > cap[sd])) continue;
        const rt = ts.map(t => resolveTarget(state.slug, t.fam, t.maxTier)), miss = missingTargets(state, rt);
        if (!miss.length || state.mods.some(x => miss.some(t => x.m.fams.includes(baseFam(t.fam))))) continue;
        const key = c => c.targets.map(t => t.fam + t.maxTier).sort().join(); const c = { k: miss.length, good: all.length, targets: ts.map(t => ({ fam: t.fam, maxTier: t.maxTier })), pull: all.reduce((s, x) => s + pull(x.f, Math.min(3, x.tier)), 0), ease: 0 };
        if (!pickN.some(o => key(o) === key(c))) pickN.push(c);
      }
      return pickN;
    }
    /** One quick look for sorting many items: the best single idea, or null. Fewer candidates and samples than profitIdeas. */
    async function quickIdea(state, rankOf, opts, stop) {
      const by = {}, cands = ideaCandidates(state, rankOf, opts).filter(c => (by[c.k] = (by[c.k] || 0) + 1) <= 2 || (opts.priceOf && opts.priceOf(c.targets) != null));
      const budget = (opts.budgetDiv || 10) * DIV, S = (opts.currentValueDiv || 0) * DIV, H = (opts.hassleDiv || 0) * DIV; let best = null;
      for (const c of cands) {
        if (stop && stop()) return undefined;
        const R = await planAsync(state, c.targets.map(t => resolveTarget(state.slug, t.fam, t.maxTier)), Object.assign({}, opts, { valueDiv: null, rankBy: null, onPartial: null, n1: 12, n2: 160, keep: 3, refine: 0, fast: true }));
        for (const x of R.ranked) {
          const p = x.A0.p; if (p < 0.05 || x.A0.meanCost > budget) continue;
          const need = Math.max(0, (x.A0.meanCost + S + H - (1 - p) * x.A0.left) / p), T0 = opts.priceOf ? opts.priceOf(c.targets) : null, V = T0 == null && opts.estOf ? Math.min(opts.estOf(c.targets), CEIL * (S + x.A0.meanCost / p)) : T0, gain = V == null ? null : p * (V - need) + H;
          const o = { targets: c.targets, pull: c.pull, p, cost: x.A0.meanCost, need, gain, score: gain != null ? (gain >= H ? 1e6 + gain : -1) : c.pull ** 3 / Math.max(DIV / 2, need) };
          if (!best || o.score > best.score) best = o;
        }
      }
      return best;
    }
    /** Three different ideas whose average try fits the budget: the easiest, the most in-demand, and the best trade between them.
     *  need = what a finished one must sell for (Exalted) so that one try on this item earns opts.hassleDiv more than selling
     *  it as it is, failures included. */
    async function profitIdeas(state, rankOf, opts, onProgress, stop) {
      const cands = ideaCandidates(state, rankOf, opts), budget = (opts.budgetDiv || 10) * DIV, S = (opts.currentValueDiv || 0) * DIV, H = (opts.hassleDiv || 0) * DIV, res = [], priced = opts.priceOf || (() => null);
      const plan = (c, o) => planAsync(state, c.targets.map(t => resolveTarget(state.slug, t.fam, t.maxTier)), Object.assign({}, opts, { valueDiv: null, rankBy: null, onPartial: null }, o));
      const needOf = r => (r.A0.meanCost + S + H - (1 - r.A0.p) * r.A0.left) / r.A0.p, fits = r => r.A0.p >= 0.05 && r.A0.meanCost <= budget;
      const bestOf = ranked => ranked.filter(fits).sort((a, b) => needOf(a) - needOf(b));
      for (let i = 0; i < cands.length; i++) {
        if (stop && stop()) return null;
        const best = bestOf((await plan(cands[i], { n1: 16, n2: 150, keep: 4, refine: 0, fast: true })).ranked)[0];
        if (best) { const V = priced(cands[i].targets); res.push(Object.assign({ p: best.A0.p, ess: !!(best.p && (best.p.forcedOp || String(best.p.opener || '').startsWith('ess:'))), need: needOf(best), known: V, gain: V == null ? null : best.A0.p * (V - needOf(best)) }, cands[i])); }
        if (onProgress) onProgress(0.7 * (i + 1) / cands.length);
      }
      // what the price checks already ruled out only comes back when there is nothing else
      const open = res.filter(c => c.gain == null || c.gain >= 0), all = open.length ? open : res;
      // an idea that must sell for many times what the easiest one must is a long shot, not a choice
      // better mods come first, unless they are a real long shot; that one is guaranteed by an essence is no reason to want a mod
      const fair = c => c.pull * Math.sqrt(Math.min(1, (c.p || 0) / 0.15));
      const plainOnes = all.filter(c => !c.ess), line = 6 * Math.max(DIV / 2, Math.min(...(plainOnes.length ? plainOnes : all).map(c => c.need))), pool = all.filter(c => c.need <= line || c.gain >= 0 && c.gain != null);
      const strong = pool.filter(c => c.good >= 3), from = strong.length >= 3 ? strong : pool, out = [];
      const take = list => { const c = list.find(x => !out.some(o => sigOf(o.targets) === sigOf(x.targets))); if (c) out.push(Object.assign({}, c)); };
      take(pool.filter(c => c.gain != null && c.gain >= 0).sort((a, b) => b.gain - a.gain));
      take(from.slice().sort((a, b) => a.need - b.need));
      take(from.slice().sort((a, b) => fair(b) - fair(a)));
      if (out.length && out.every(c => c.ess)) take(all.filter(c => !c.ess && c.need <= 3 * line).sort((a, b) => fair(b) - fair(a)));   // always one that needs no essence
      if (out.length < 3) take(from.slice().sort((a, b) => b.pull ** 3 / Math.max(1, b.need) - a.pull ** 3 / Math.max(1, a.need)));
      for (let i = 0; i < out.length; i++) {
        if (stop && stop()) return null;
        const r = bestOf((await plan(out[i], { n1: 80, n2: 900, keep: 8, refine: 1, n3: 2000, keepFails: true })).ranked);
        out[i].routes = r.map(x => ({ p: x.A0.p, cost: x.A0.meanCost, fails: x.A0.fails || [] }));
        out[i].need = r[0] ? needOf(r[0]) : null; out[i].p = r[0] ? r[0].A0.p : 0;
        if (onProgress) onProgress(0.7 + 0.3 * (i + 1) / out.length);
      }
      const ideas = out.filter(o => o.need != null && (o.need <= line || o.gain > 0 || (!o.ess && o.need <= 3 * line))).sort((a, b) => fair(b) - fair(a) || a.need - b.need);
      // the closer look can change the order, so the names go on last
      const easy = ideas.slice().sort((a, b) => a.need - b.need)[0];
      ideas.forEach((o, i) => { o.label = o.gain != null && o.gain >= 0 ? 'Good on your last check' : i === 0 && o === easy && ideas.length > 1 ? 'Best mods, and easiest' : i === 0 ? 'Best mods' : o === easy ? 'Easiest to finish' : ideas.slice(0, i).some(x => x.label === 'Middle ground') ? 'Another way' : 'Middle ground'; });
      return { ideas, tried: cands.length, inBudget: res.length };
    }

    // ---------- blocking: what the unwanted mods on the item do to the odds ----------
    /** For each mod that is not a target: the chance the next Exalted Orb lands a missing target with it there, and if its group
     *  could roll again (its slot still taken). locks = the missing targets it makes impossible while it stays. */
    function blockReport(state, targets) {
      const miss = missingTargets(state, targets); if (state.rarity !== 'rare' || !miss.length) return [];
      const want = wantSet(miss), share = st => { fillScratch(st, {}); if (!scrTotal) return 0; let h = 0; for (let k = 0; k < scrCount; k++) if (want.has(scrM[k].id)) h += scrW[k]; return h / scrTotal; };
      const now = share(state), out = [];
      state.mods.forEach((x, i) => {
        if (isUnrevealed(x) || targets.some(t => t.ids.has(x.m.id))) return;
        const locks = miss.filter(t => x.m.fams.includes(baseFam(t.fam)));
        const st = cloneState(state); st.mods[i] = mk(unrevealedMod(x.m.side));
        out.push({ i, m: x.m, fr: x.fr, locks, now, without: share(st) });
      });
      return out;
    }

    // ---------- rerolls: improving an item when no target route fits ----------
    /** Forgemark several modifiers, then reforge once (poe2brain's reforge(): marks still hold their slot while the others reveal). */
    /** The Bloodforged suffixes a vial could leave on this item (every one of them equally likely, as no odds are published). */
    function bloodPool(state, vial) {
      const tg = effectiveTags(state), blk = blockedFamilies(state);
      return (G[state.slug].pools.blood || []).filter(m => (!vial || m.vials.includes(vial)) && m.lvl <= state.ilvl && tagEligible(m, tg) && !m.fams.some(f => blk.has(f)));
    }
    function forgeMany(state, floor, idxs, rng, blood) {
      if (state.mods.some(x => x.fr)) return null;
      const n = cloneState(state); const hold = {};
      for (const i of idxs) {
        const sd = n.mods[i].m.side;
        n.mods[i] = mk(hold[sd] || (hold[sd] = Object.assign(unrevealedMod(sd), { id: '__mark', fam: '__mark', fi: fid('__mark') })));
      }
      growFamArrays();
      for (const i of idxs) {
        const sub = cloneState(n); sub.mods.splice(i, 1);
        let m; if (blood && i === blood.i) { const L = bloodPool(sub, blood.vial); m = L[Math.floor(rng() * L.length)]; } else m = pickEl(sub, { floor, side: markSide(n.mods[i]) }, rng);
        if (!m) return null;
        n.mods[i] = mk(m, { fr: true });
      }
      return n;
    }
    /** What could still lift this item, with no fixed target. good = Set of mod ids worth having. opts: {exclude, maxChaos, n}.
     *  Returns {options, blocked, have, junk, open}: every option is simulated and carries
     *  pGain (ends with more good mods), pLoss (ends with fewer), net (average good mods gained), cost, perGood (cost / net). */
    function rerollOptions(state, good, opts) {
      const R = rerolls(state, good, opts), val = opts && opts.value; if (!val) return R;
      const v0 = val(state), top = CEIL * (v0 + Math.min(...R.options.filter(o => o.pGain > 0 && o.cost > 0 && !o.noPrice.length).map(o => o.cost / o.pGain)));
      for (const o of R.options) if (o.hit > top) { o.dv -= o.pGain * (o.hit - top); o.hit = top; }
      return R;
    }
    function rerolls(state, good, opts) {
      opts = opts || {}; const ex = opts.exclude || {}; const N = opts.n || 1500, wantB = opts.blood || new Set(); if (wantB.size) good = new Set([...good, ...wantB]);
      const isGood = x => !isUnrevealed(x) && good.has(x.m.id);
      const count = s => { let k = s.lvl4 && !state.lvl4 ? 2 : 0;   /* one more level is worth losing a good prefix for */ for (const x of s.mods) if (isGood(x)) k++; return k; };
      const have = count(state), hidden = state.mods.some(isUnrevealed);
      const junk = []; state.mods.forEach((x, i) => { if (!isGood(x) && !isUnrevealed(x)) junk.push(i); });
      const o0 = openOn(state), open = Math.max(0, o0.prefix) + Math.max(0, o0.suffix);
      const out = { options: [], blocked: {}, have, junk, open, hidden };
      if (state.rarity !== 'rare') return out;
      const usable = op => op && P(op.name) != null && !(op.maxIlvl != null && state.ilvl > op.maxIlvl);
      /** steps: [{op, omens, marks}] played in order; a step that cannot be used ends the run there. */
      const run = (kind, steps, extra) => {
        let cost = 0;
        const priceOf = st => { if (st.cat) return P(st.cat) == null ? null : st.uses * P(st.cat); const c = opCost(st.op, st.omens); if (c == null) return null; if (!st.blood) return c * (st.marks ? st.marks.length : 1); return st.op === st.blood.vial ? c : P(st.blood.vial) == null ? null : c * (st.marks.length - 1) + P(st.blood.vial); };
        for (const st of steps) { const c = priceOf(st); if (c == null) return; cost += c; }
        const rng = mulberry32(4242), val = opts.value, v0 = val ? val(state) : 0; let gain = 0, loss = 0, sum = 0, spent = 0, dv = 0, hv = 0; const fams = new Map();
        for (let i = 0; i < N; i++) {
          let s = state;
          for (const st of steps) {
            let r;
            if (st.cat) { const c = cloneState(s); c.lvl4 = s.mods.some(x => lvl3(x.m)); r = { state: c, ok: c.lvl4 }; }
            else if (st.marks) { const f = forgeMany(s, (OPS.get(st.op) || {}).floor || 1, st.marks, rng, st.blood); r = f ? { state: f, ok: true } : { ok: false }; }
            else r = applyOp(s, st.op, st.omens, rng, good);
            if (!r.ok) break;
            s = r.state; spent += priceOf(st);
          }
          const d = count(s) - have; sum += d; if (d > 0) gain++; else if (d < 0) loss++; if (val) { const v = val(s); dv += v - v0; if (d > 0) hv += v; }
          for (const x of s.mods) if (isGood(x) && !state.mods.includes(x)) fams.set(x.m.fam, (fams.get(x.m.fam) || 0) + 1);
        }
        if (!spent && steps[0].op !== REVEAL_OP && !steps.some(st => P(st.op) === 0 || st.blood)) return;
        const net = sum / N; cost = spent / N;
        out.options.push(Object.assign({ kind, steps, cost, net, dv: val ? dv / N : null, hit: gain ? hv / gain : 0, pGain: gain / N, pLoss: loss / N, perGood: net > 0.002 ? cost / net : null, noPrice: unlisted(steps.flatMap(st => [st.cat || st.op, ...st.omens, st.blood && st.blood.vial])),
          lands: [...fams].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([fam, k]) => ({ fam, p: k / N })) }, extra || {}));
      };
      const annulOps = ex.omens ? [[]] : [[], [OM.sinAnnul], [OM.dexAnnul]].filter(o => {
        if (!o.length) return true;
        const sd = o[0] === OM.sinAnnul ? PREFIX : SUFFIX; return junk.some(i => !state.mods[i].fr && state.mods[i].m.side === sd) && removeOmenNeeded(state, sd);
      });
      const canAnnul = junk.some(i => !state.mods[i].fr);

      if (hidden) run('reveal', [{ op: REVEAL_OP, omens: [] }]);

      // Forgemarks: every unwanted mod can be marked, but an item is only ever reforged once
      const markable = junk.filter(i => !state.mods[i].fr && !state.mods[i].de);
      if (ex.forge) out.blocked.forge = 'left out (ticked under Leave out).';
      else if (state.mods.some(x => x.fr)) out.blocked.forge = 'not possible, it already has a fractured modifier.';
      else if (!markable.length) out.blocked.forge = 'there is no unwanted modifier to mark' + (junk.length ? ' (desecrated ones cannot be marked).' : '.');
      else {
        const ops = forgeOpsFor(state.slug).filter(usable);
        if (!ops.length) out.blocked.forge = 'none fits this item.';
        for (const op of ops) {
          if (markable.length > 1) run('forge', [{ op: op.name, omens: [], marks: markable }], { all: true });
          good.any = true; const choices = forgeChoices(state, op.floor || 1, good, good), best = choices[0] || { idx: markable[0] };
          run('forge', [{ op: op.name, omens: [], marks: [best.idx], choices, victimIdx: best.idx, allHit: 1 - choices.reduce((q, c) => q * (1 - c.p), 1) }]);
        }
      }

      // Bloodmark: one unwanted suffix becomes a Bloodforged one, and Forgemarks on the rest go in the same reforge
      const bs = markable.filter(i => state.mods[i].m.side === SUFFIX), vials = [...new Set((G[state.slug].pools.blood || []).flatMap(m => m.vials))], all = G[state.slug].pools.blood || [];
      if (!all.length) out.blocked.blood = 'no Bloodvial has a mod for this kind of item.';
      else if (ex.forge) out.blocked.blood = 'left out (ticked under Leave out).';
      else if (state.mods.some(x => x.fr)) out.blocked.blood = 'not possible, it already has a fractured modifier.';
      else if (state.ilvl < 65) out.blocked.blood = 'needs item level 65.';
      else if (!bs.length) out.blocked.blood = 'there is no unwanted suffix to put it on.';
      else {
        if (modWorth) bs.sort((a, b) => modWorth(state, state.mods[a].m, state.mods[a]) - modWorth(state, state.mods[b].m, state.mods[b]));   // on the suffix worth least
        for (const vial of vials) {
          const i = bs[0], sub = cloneState(state); sub.mods.splice(i, 1); const pool = bloodPool(sub, vial); if (!pool.length) continue;
          const extra = { vial, pool: pool.map(m => ({ id: m.id, txt: m.txt })), picked: pool.filter(m => wantB.has(m.id)).length }, blood = { i, vial }, rest = markable.filter(k => k !== i);
          run('blood', [{ op: vial, omens: [], marks: [i], blood }], extra);
          if (rest.length) for (const op of forgeOpsFor(state.slug).filter(usable)) run('blood', [{ op: op.name, omens: [], marks: [i, ...rest], blood }], extra);
        }
        if (!out.options.some(o => o.kind === 'blood')) out.blocked.blood = 'no Bloodvial has a mod that fits on it.';
      }

      // Void Flux: an elemental resistance not worth keeping can become a chaos resistance that is
      if (fluxable(state).length) run('flux', [{ op: FLUX, omens: [] }]);
      // and one element another, where only that one is worth having (picked by hand)
      for (const op in FLUXES) if (op !== FLUX) { const M = fluxMap(state.slug, op); if (fluxable(state, op).some(i => good.has(M.get(state.mods[i].m.id).id) && !good.has(state.mods[i].m.id))) run('flux', [{ op, omens: [] }]); }

      // Desecration: on a full item the bone itself takes a random mod off
      const bones = bonesFor(state.slug).filter(usable);
      const de = state.mods.find(x => x.de);
      const echo = !ex.omens && P(OM.echoes) != null ? [[], [OM.echoes]] : [[]];
      if (ex.desec) out.blocked.desec = 'left out (ticked under Leave out).';
      else if (hidden) out.blocked.desec = 'it already carries a hidden desecrated modifier: reveal that one first.';
      else if (!bones.length) out.blocked.desec = 'no bone works on this item.';
      else if (markIdx(state) >= 0) { for (const b of bones) for (const e of echo) run('desec', [{ op: b.name, omens: e }]); }
      else if (de) {
        if (isGood(de)) out.blocked.desec = 'it already has a desecrated modifier, and it is a good one.';
        else if (ex.omens) out.blocked.desec = 'it already has a desecrated modifier, and clearing it needs Omen of Light.';
        else {
          for (const b of bones) run('desec', [{ op: 'Orb of Annulment', omens: [OM.light] }, { op: b.name, omens: [] }]);
          if (!ex.essence && !hasCrafted(state)) for (const o of overwriters(state, Object.assign([], { any: true }))) {   // cheaper: an alloy over it, then another bone on the side that has only unwanted mods to give
            const sure = overwrite(state, o.op, de), a = sure || { omens: ex.omens ? [] : [sideOmen('cryst', de.m.side)] }; if (!givesUp(state, o.op, a.omens.length ? de.m.side : null).some(i => state.mods[i] === de)) continue;
            const n = cloneState(state); n.mods.splice(n.mods.indexOf(de), 1); n.mods.push(mk(o.m, { cr: true }));
            for (const sd of [null, PREFIX, SUFFIX]) { if (sd && (ex.omens || !necroNeeded(n, sd))) continue; if (boneFull(n, sd) && removableIdx(n, { side: sd }).some(k => isGood(n.mods[k]))) continue; for (const b of bones) run('desec', [{ op: o.op, omens: a.omens }, { op: b.name, omens: sd ? [sideOmen('necro', sd)] : [] }], { redo: true }); }
          }
        }
      } else if (open > 0) { for (const b of bones) for (const e of echo) run('desec', [{ op: b.name, omens: e }]); }
      else if (!canAnnul) out.blocked.desec = 'the item is full, so it would replace a good mod.';
      else for (const b of bones) for (const a of annulOps) for (const e of echo) run('desec', [{ op: b.name, omens: a.map(o => (o === OM.sinAnnul ? OM.sinNecro : OM.dexNecro)).concat(e) }]);

      // the three lich omens (offers from one lich) and the side omens
      if (!ex.desec && !ex.omens && !hidden && !de && markIdx(state) < 0 && bones.length && state.ilvl >= 65) {
        const b = bones.slice().sort((x, y) => P(x.name) - P(y.name))[0], L = [...new Set((G[state.slug].pools.desecrated || []).filter(m => good.has(m.id) && m.boss).map(m => m.boss))].filter(k => bossOmenOk(k, state.slug) && P(BOSS_OMEN[k]) != null);
        const sides = open > 0 ? [[]].concat(o0.prefix > 0 && o0.suffix > 0 ? [[OM.sinNecro], [OM.dexNecro]] : []) : canAnnul ? annulOps.map(a => a.map(o => (o === OM.sinAnnul ? OM.sinNecro : OM.dexNecro))) : [];
        for (const k of L) for (const sd of sides) if (sd.every(o => P(o) != null)) for (const e of echo) run('desec', [{ op: b.name, omens: sd.concat(BOSS_OMEN[k], e) }]);
      }
      // Omen of Putrefaction: every mod swapped for a hidden one, three offers each, and the item is corrupted. For an item with little to lose
      if (!ex.desec && !ex.omens && bones.length && !state.mods.some(x => x.fr) && P(PUTRE) != null) for (const b of bones) if (!/^Ancient/.test(b.name)) run('putre', [{ op: b.name, omens: [PUTRE] }]);

      // +3 skills to +4: quality to 34%, which needs the cap raised first unless the base or the item has done it
      const l3 = state.slug === 'Amulets' && state.mods.map(x => ({ x, l: lvl3(x.m) })).find(y => y.l);
      if (l3) {
        const cap = 20 + [...implicitsOf(state.base.n), ...state.mods.map(x => x.m.txt)].reduce((a, t) => { const m = /\+(\d+)% to Maximum Quality/i.exec(t); return Math.max(a, m ? +m[1] : 0); }, 0), q = state.quality && state.quality.name === l3.l.cat ? state.quality.pct : 0;
        const cats = { op: (FOUR - q) + ' × ' + l3.l.cat, omens: [], cat: l3.l.cat, uses: FOUR - q };
        if (q >= FOUR) { /* it reads +4 already */ }
        else if (cap >= FOUR) run('four', [cats]);
        else if (ex.essence) out.blocked.four = 'left out (ticked under Leave out).';
        else if (hasCrafted(state)) out.blocked.four = 'the essence slot is taken, and Essence of the Breach needs it.';
        else for (const om of ex.omens ? [[]] : [[], [OM.sinCryst]]) if (givesUp(state, BREACH, om.length ? PREFIX : null).length) run('four', [{ op: BREACH, omens: om }, cats]);
      }

      // Annulment: strip an unwanted mod, then add a fresh one with an Exalted Orb
      if (!canAnnul) out.blocked.annul = 'there is nothing unwanted for it to remove.';
      else for (const a of annulOps) for (const t of [0, 1, 2]) run('annul', [{ op: 'Orb of Annulment', omens: a }, { op: TIER_NAMES.exalt[t], omens: [] }]);

      // Exalted Orb into an open slot
      if (!open) out.blocked.exalt = 'no open slot.';
      else for (const t of [0, 1, 2]) run('exalt', [{ op: TIER_NAMES.exalt[t], omens: [] }]);

      // Serle's Triumph: room for one more suffix on an item whose suffixes are full, then something in it. A one-socket item with Astrid's Creativity has no socket left
      if (state.rarity === 'rare' && canSocket(state.slug) && !state.base.serle && P(SERLE) != null && !hidden && openOn(state).suffix <= 0 && !(state.xc && !/^Body_Armours/.test(state.slug) && !FIN.twoHand.test(state.slug))) {
        const pre = openOn(state).prefix > 0 && !ex.omens; if (openOn(state).prefix <= 0 || pre) {
          for (const t of [0, 1, 2]) run('serle', [{ op: SERLE, omens: [] }, { op: TIER_NAMES.exalt[t], omens: pre ? [OM.dexExalt] : [] }]);
          if (!ex.desec && !de && markIdx(state) < 0) for (const b of bones) run('serle', [{ op: SERLE, omens: [] }, { op: b.name, omens: pre ? [OM.dexNecro] : [] }]);
        }
      }

      // Chaos: a random (or, with Whittling, the lowest-level) mod is swapped
      if (opts.maxChaos === 0) out.blocked.chaos = 'left out (Most Chaos Orbs per item is 0).';
      else if (!canAnnul) out.blocked.chaos = 'there is nothing unwanted for it to replace.';
      else for (const t of [0, 1, 2]) for (const w of (ex.omens ? [[]] : [[], [OM.whittling]])) run('chaos', [{ op: TIER_NAMES.chaos[t], omens: w }]);
      return out;
    }
    /** How many mods came onto an item and how many went, between two copies of it. */
    function modDiff(a, b) {
      const left = a.mods.map(x => x.m && x.m.id), add = b.mods.filter(x => { const k = left.indexOf(x.m && x.m.id); if (k < 0) return true; left.splice(k, 1); return false; }).length;
      return { add, gone: left.length };
    }
    /** Could one use of this step (nextStepDetail) have turned item a into item b? By how many mods came and went, not by which. */
    function stepFits(a, b, nx) {
      const { add, gone } = modDiff(a, b), kind = (OPS.get(nx.op) || {}).kind || '', fr = s => s.mods.some(x => x.fr);
      if (kind === 'rune') return !add && !gone && !!b.xc && !a.xc;
      if (kind === 'alchemy') return !gone && add > 0;
      if (/^(exalt|augment|regal|transmute)$/.test(kind)) return !gone && add > 0 && add <= ((nx.omens || []).includes(DBL_OMEN) ? 2 : 1);
      if (kind === 'annul') return !add && gone > 0 && gone < 3;
      if (kind === 'fracture') return !add && !gone && fr(b) && !fr(a);
      if (/^forge/.test(kind)) return add > 0 && gone === add;
      if (kind === 'regular_essence') return add === 1 && !gone && b.rarity === 'rare';
      if (/bone|essence/.test(kind)) return add === 1 && gone < 2;
      return add === 1 && gone === 1;   // chaos, a reveal
    }

    // first-step breakdown for the UI (exact where possible)
    function nextStepDetail(state, action, targets) {
      const want = wantSet(targets); const miss = missingTargets(state, targets);
      const missIds = wantSet(miss);
      const cost = listedCost(action.op, action.omens);
      const hit = action.k === 'free' || action.op === ASTRID || isEssence(action.op) ? null : stepHitProb(state, action.op, action.omens, missIds, want);
      const out = { k: action.k, cost, hit, op: action.op, omens: (action.omens || []).filter(o => !/^0 × /.test(o)) };
      // the chance of a mod a Void Flux turns into the target, when none that counts by itself comes up
      if (action.fx && hit != null) { const fx = action.fx.ids ? action.fx : fluxGoal(state.slug, targets, state), k = (OPS.get(action.op) || {}).kind; if (fx && !/^forge|flux/.test(k || '')) { const both = new Set([...missIds, ...fx.ids]), p = stepHitProb(state, action.op, action.omens, both, want); if (p - hit > 0.0005) { out.flux = p - hit; out.fluxTo = fx; } } }
      const fop = OPS.get(action.op);
      if (fop && fop.kind === 'forgemark' && action.marks && action.marks.length > 1) {
        out.cost = cost == null ? null : cost * action.marks.length;
        let miss1 = 1;
        for (const i of action.marks) { const sub = cloneState(state); sub.mods.splice(i, 1); fillScratch(sub, { floor: fop.floor || 1, side: markSide(state.mods[i]) }); let hw = 0; for (let k = 0; k < scrCount; k++) if (missIds.has(scrM[k].id)) hw += scrW[k]; miss1 *= 1 - (scrTotal ? hw / scrTotal : 0); }
        out.hit = 1 - miss1; out.marks = action.marks.slice(); out.victimIdxs = action.marks.slice();
        return out;
      }
      if (fop && (fop.kind === 'forgemark' || fop.kind === 'forge_up')) {
        const b = action.k === 'free' ? { idx: craftedIdx(state) } : forgeBest(state, fop.floor || 1, missIds, want);
        if (b && state.mods[b.idx]) { const x = state.mods[b.idx]; out.victim = x.text || x.m.txt || x.m.fam; out.victimSide = x.m.side; out.victimIdx = b.idx; if (fop.kind === 'forgemark') { out.choices = forgeChoices(state, fop.floor || 1, missIds, want); out.allHit = 1 - out.choices.reduce((q, c) => q * (1 - c.p), 1); } }
      }
      return out;
    }

    /** The list a reveal draws from, for the table of what can come: each mod's weight is how often it is among the three, over the number of offers. */
    function offers(state, sides, floor, boss) {
      const mods = [], ws = []; for (const sd of sides) {
        const p = offerPool(state, sd, floor), q = offerParts(p, boss), C = offerCount(q), mean = C[1] + 2 * C[2] + 3 * C[3], lord = q.lord && q.lord.m.length ? q.lord : null, put = (L, x) => L.m.forEach((m, i) => { const v = L.t ? L.w[i] / L.t * x / 3 / sides.length : 0, at = mods.indexOf(m); if (v <= 0) return; if (at < 0) { mods.push(m); ws.push(v); } else ws[at] += v; });
        if (lord && RULE.lich === 'all') { const n = Math.min(3, lord.m.length); put(lord, n); put(q.no, 3 - n); } else { put(lord || q.ex, 1 - C[0]); put(q.ex, mean - (1 - C[0])); put(q.no, 3 - mean); }
      }
      return { mods, ws, total: ws.reduce((a, b) => a + b, 0) };
    }
    function modPoolTable(state, action, targets) {
      const fl = omenFlags(action.omens);
      let p, n = cloneState(state);
      const fop0 = OPS.get(action.op);
      if (fop0 && fop0.kind === 'forgemark') {
        // action.victim = index the user chose; default: the best pick
        if (n.mods.some(x => x.fr)) return null;
        let vi = action.victim;
        if (vi == null || vi < 0 || vi >= n.mods.length) {
          const keep = targets ? wantSet(targets) : new Set(); const hit = targets ? wantSet(missingTargets(state, targets)) : null;
          const b = forgeBest(state, fop0.floor || 1, hit, keep); if (!b) return null; vi = b.idx;
        }
        if (n.mods[vi].de || n.mods[vi].fr) return null;
        const ms = markSide(n.mods.splice(vi, 1)[0]); p = eligiblePool(n, { floor: fop0.floor || 1, side: ms });
      } else if (action.op === REVEAL_OP) {
        const ri = n.mods.findIndex(isUnrevealed); if (ri < 0) return null; const slot = n.mods.splice(ri, 1)[0].m.side; const cfg = n.reveal || {};
        p = offers(n, [slot], cfg.floor || 1, cfg.boss || null);
      } else {
        const op = OPS.get(action.op); if (!op || op.kind === 'flux') return null; const floor = op.floor || 1;
        if (op.kind === 'desecration_bone') {
          if (n.mods.some(x => x.de)) return null; const mi = markIdx(n), ms = mi >= 0 && n.mods.splice(mi, 1)[0].m.side;
          if (ms) p = offers(n, [ms], Math.max(floor, markMin(n.ilvl)), null); else {
          if (boneFull(n, fl.side)) for (const sd of [PREFIX, SUFFIX]) { const i = removableIdx(n, { side: sd })[0]; if (i != null && (!fl.side || fl.side === sd)) n.mods.splice(i, 1); }
          p = offers(n, boneSides(n, fl.side), floor, fl.boss); }
        } else {
          if (op.kind === 'transmute') n.rarity = 'magic'; if (op.kind === 'regal') n.rarity = 'rare';
          if (op.kind === 'chaos') { const rem = removableIdx(n, { side: fl.side, whittling: fl.whittling }); if (rem.length === 1) n.mods.splice(rem[0], 1); }
          p = eligiblePool(n, { side: fl.side, floor });
        }
      }
      const byFam = new Map();
      for (let i = 0; i < p.mods.length; i++) {
        const m = p.mods[i]; let f = byFam.get(m.fam);
        if (!f) { f = { fam: m.fam, side: m.side, w: 0, tiers: [], txt: m.txt, desec: m.p === 'desecrated' }; byFam.set(m.fam, f); }
        f.w += p.ws[i]; f.tiers.push({ id: m.id, tier: m.tier, lvl: m.lvl, w: p.ws[i], txt: m.txt });
      }
      const fams = [...byFam.values()].sort((a, b) => b.w - a.w); for (const f of fams) f.share = f.w / p.total;
      return { total: p.total, fams };
    }

    /** Can this base get a mod of the family at all? Some are for other bases of the type, some are switched off in the game. */
    function canRoll(slug, base, fam) {
      const any = anyOf(fam); if (any) return any.every(f => canRoll(slug, base, f));
      const g = G[slug], tags = new Set(base.tags.concat('default')), hit = m => m.fam === fam || (m.also && m.also[fam]);
      return g.pools.normal.some(m => hit(m) && tagEligible(m, tags)) || g.pools.desecrated.some(m => hit(m) && tagEligible(m, tags)) || g.pools.essence.some(hit) || g.pools.perfect_essence.some(hit);
    }
    /** With a base, only what that base can get. */
    // The list depends only on the loaded item type (ilvl is not used), so it is built once per type; callers only read it.
    function familyList(slug, ilvl, base) {
      if (base) return familyList(slug, ilvl).filter(f => canRoll(slug, base, f.fam));
      const g = G[slug];
      if (g.famList) return g.famList;
      return (g.famList = familyListBuild(slug));
    }
    function familyListBuild(slug) {
      const m = new Map();
      for (const x of G[slug].pools.normal) {
        let f = m.get(x.fam);
        if (!f) { f = { fam: x.fam, side: x.side, tiers: [], groups: new Set(), tradeKey: x.fam + '|normal' }; m.set(x.fam, f); }
        for (const y of x.fams) f.groups.add(y); f.groups.add(baseFam(x.fam));
        f.tiers.push({ tier: x.tier, lvl: x.lvl, txt: x.txt, id: x.id, w: x.w });
      }
      const out = [...m.values()]; for (const f of out) f.tiers.sort((a, b) => a.tier - b.tier);
      for (const x of G[slug].pools.desecrated) {
        let f = out.find(o => o.fam === x.fam);
        if (f && !f.desecOnly) continue;   // as good as one of its ordinary tiers: already listed
        if (!f) { f = { fam: x.fam, side: x.side, tiers: [], groups: new Set(x.fams.concat(baseFam(x.fam))), desecOnly: true, boss: x.boss, tradeKey: x.fam + '|desecrated' }; out.push(f); }
        f.tiers.push({ tier: x.tier, lvl: x.lvl, txt: x.txt, id: x.id, w: x.w, desec: true });
      }
      // Mods only an essence or alloy gives: pickable, never suggested. A family with several different texts is left out.
      { const got = new Map(), seen = new Set(out.map(f => f.fam));
        for (const x of G[slug].pools.essence.concat(G[slug].pools.perfect_essence)) if (!seen.has(x.fam) && !/^CraftedJewelAdditional/.test(x.id) && !Object.keys(x.also || {}).some(k => seen.has(k))) got.set(x.fam, (got.get(x.fam) || []).concat(x));
        for (const [fam, L] of got) if (new Set(L.map(x => String(x.txt).replace(/[\d.]+/g, '#'))).size === 1) out.push({ fam, side: L[0].side, groups: new Set(L.flatMap(x => x.fams).concat(baseFam(fam))), desecOnly: true, essOnly: true, tradeKey: fam + '|' + L[0].p, tiers: L.map(x => ({ tier: x.tier, lvl: x.lvl, txt: x.txt, id: x.id, w: 0 })) }); }
      const ele = ELE.map(n => out.find(f => f.fam === n && !f.desecOnly)).filter(Boolean);
      for (let k = 1; k < 1 << ele.length; k++) {
        const L = ele.filter((_, i) => k >> i & 1); if (L.length < 2) continue;
        const w = L.map(f => f.fam.replace('Resistance', '')), words = w.length > 2 ? w.slice(0, -1).join(', ') + ' or ' + w[w.length - 1] : w.join(' or ');
        out.push({ fam: 'AnyOf:' + L.map(f => f.fam).join('+'), any: L.map(f => f.fam), side: L[0].side, groups: new Set(L.flatMap(f => [...f.groups])), tradeKey: null,
          tiers: L[0].tiers.filter(t => !t.desec).map(t => { const T = L.map(f => f.tiers.find(x => x.tier === t.tier && !x.desec) || t); return Object.assign({}, t, { lvl: Math.max(...T.map(x => x.lvl)), w: T.reduce((s, x) => s + x.w, 0), txt: t.txt.replace(/\w+ Resistance/, words + ' Resistance') }); }) });
      }
      for (const f of out) f.tiers.sort((a, b) => a.tier - b.tier);
      return out;
    }


    // ---------- random example items ----------
    /** Build a random example item for one item type: mods are drawn with the game's own spawn weights, and the targets are mods
     *  that can really be added (each has a sensible chance per Exalted Orb). Returns {text, targets, ilvl, side}.
     *  spec = {slug, base, cls, name, rarity, props, implicit, ilvl:[lo,hi], mods:[lo,hi], unrevealed, targets:[lo,hi], minHit, maxHit}. */
    function randomExample(spec, rnd) {
      rnd = rnd || Math.random;
      const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
      const g = G[spec.slug]; if (!g || !g.loaded) throw new Error('mod data for ' + spec.slug + ' is not loaded');
      const rng = mulberry32(Math.floor(rnd() * 4294967296));
      const rolled = t => t.replace(/\(([+-]?\d+(?:\.\d+)?)-([+-]?\d+(?:\.\d+)?)\)/g, (m, a, b) => {
        const dec = Math.max((a.split('.')[1] || '').length, (b.split('.')[1] || '').length);
        const lo = Math.min(+a, +b), hi = Math.max(+a, +b); const v = lo + rnd() * (hi - lo);
        return dec ? String(+v.toFixed(dec)) : String(Math.round(v));
      });
      const middle = t => t.replace(/\(([+-]?\d+(?:\.\d+)?)-([+-]?\d+(?:\.\d+)?)\)/g, (m, a, b) => { const v = (+a + +b) / 2; return String(Number.isInteger(+a) && Number.isInteger(+b) ? Math.round(v) : +v.toFixed(1)); });
      const build = (st, side, tf) => {
        const rows = st.mods.map(x => x.m).slice().sort((a, b) => (a.side === b.side ? 0 : a.side === PREFIX ? -1 : 1));
        const lines = rows.flatMap(m => tf(m.txt).split('\n'));
        if (side) lines.push('Unrevealed ' + (side === PREFIX ? 'Prefix' : 'Suffix') + ' Modifier (desecrated)');
        const rare = spec.rarity !== 'Normal';
        const head = ['Item Class: ' + spec.cls, 'Rarity: ' + (rare ? 'Rare' : 'Normal')];
        if (rare) head.push(spec.name); head.push(spec.base, '--------');
        if (spec.props && spec.props.length) head.push(...spec.props, '--------');
        head.push('Item Level: ' + st.ilvl, '--------');
        if (spec.implicit && spec.implicit.length) head.push(...spec.implicit.map(l => l + ' (implicit)'), '--------');
        return head.concat(lines, ['']).join('\n');
      };
      for (let attempt = 0; attempt < 80; attempt++) {
        const ilvl = ri(spec.ilvl[0], spec.ilvl[1]);
        const rare = spec.rarity !== 'Normal';
        let st = freshState(spec.slug, spec.base, ilvl);
        // how many mods: anything from spec.mods[0] up to what still leaves room for the smallest target count (plus the hidden mod)
        const [smp, sms] = maxSlots(st, 'rare'); const slots = smp + sms;
        const hi = Math.max(spec.mods[0], Math.min(spec.mods[1], slots - spec.targets[0] - (spec.unrevealed ? 1 : 0)));
        const want = rare ? ri(spec.mods[0], hi) : 0;
        let side = null;
        if (rare) {
          const r = applyOp(st, 'Orb of Alchemy', [], rng, new Set()); if (!r.ok) continue; st = r.state;
          for (let k = 0; st.mods.length < want && k < 12; k++) { const x = applyOp(st, 'Exalted Orb', [], rng, new Set()); if (x.ok) st = x.state; }
          if (st.mods.length < want) continue;
          while (st.mods.length > want) st.mods.splice(ri(0, st.mods.length - 1), 1);
          if (spec.unrevealed) {
            const [cp, cs] = counts(st); const [mp, ms] = maxSlots(st);
            const open = [cp < mp - 0 ? PREFIX : null, cs < ms ? SUFFIX : null].filter(Boolean);
            if (!open.length) continue;
            side = spec.unrevealed === 'random' ? open[ri(0, open.length - 1)] : (open.includes(spec.unrevealed) ? spec.unrevealed : null);
            if (!side) continue;
          }
        }
        // roll values, falling back to the middle of each range if a roll would read as another tier
        let text = null, info = null;
        const expect = st.mods.map(x => x.m.id).sort().join(',');
        for (const tf of [rolled, middle]) {
          const t = build(st, side, tf); const inf = parseItem(t);
          if (inf && inf.slug === spec.slug && !inf.unparsed.length && !inf.warnings.length &&
              inf.mods.filter(x => x.m).map(x => x.m.id).sort().join(',') === expect &&
              inf.mods.length === st.mods.length + (side ? 1 : 0)) { text = t; info = inf; break; }
        }
        if (!text) continue;
        // targets: mods that can still be added, with a sensible chance per Exalted Orb
        const cur = stateFromInfo(info, { unrevealedSide: side || SUFFIX });
        const probe = Object.assign({}, cur, { rarity: 'rare' });
        const pool = eligiblePool(probe, {});
        const fams = new Map();
        for (let i = 0; i < pool.mods.length; i++) {
          const m = pool.mods[i]; if (!(pool.ws[i] > 0)) continue;
          let f = fams.get(m.fam); if (!f) { f = { fam: m.fam, side: m.side, groups: new Set(m.fams || [m.fam]), rows: [] }; fams.set(m.fam, f); }
          f.rows.push({ tier: m.tier, w: pool.ws[i] }); for (const x of (m.fams || [])) f.groups.add(x);
        }
        const minHit = spec.minHit || 0.02, maxHit = spec.maxHit || 0.3; const cands = [];
        for (const f of fams.values()) {
          const ts = [...new Set(f.rows.map(r => r.tier))].sort((a, b) => a - b).filter(t => t <= 4);
          const okT = ts.filter(t => { const h = f.rows.filter(r => r.tier <= t).reduce((s, r) => s + r.w, 0) / pool.total; return h >= minHit && h <= maxHit; });
          if (okT.length) { const t = okT[ri(0, okT.length - 1)]; cands.push({ f, t, hit: f.rows.filter(r => r.tier <= t).reduce((s, r) => s + r.w, 0) / pool.total }); }
        }
        const [mp, ms] = maxSlots(probe); const [cp, cs] = counts(probe);
        const room = { [PREFIX]: mp - cp, [SUFFIX]: ms - cs };
        const nt = ri(spec.targets[0], spec.targets[1]); const picked = []; const used = new Set();
        while (picked.length < nt) {
          const ok = cands.filter(c => !picked.includes(c) && room[c.f.side] > 0 && ![...c.f.groups].some(x => used.has(x)));
          if (!ok.length) break;
          const tw = ok.reduce((s, c) => s + Math.sqrt(c.hit), 0); let r = rnd() * tw; let ch = ok[ok.length - 1];
          for (const c of ok) { r -= Math.sqrt(c.hit); if (r <= 0) { ch = c; break; } }
          picked.push(ch); room[ch.f.side]--; for (const x of ch.f.groups) used.add(x);
        }
        if (picked.length < spec.targets[0]) continue;
        const targets = picked.map(c => ({ fam: c.f.fam, maxTier: c.t }));
        return { text, targets, ilvl, side };
      }
      throw new Error('could not build a random ' + spec.slug + ' example');
    }

    /** Where roll weights come from: 'own' (Craft of Exile), 'similar' (the same mods on other types), 'part' (one has no figure) or 'guess'. */
    function weightBasis(slug, ids) {
      const g = WEIGHT_GUESS[slug];
      if (g === 1) return 'guess';
      if (g && ids && g.some(i => ids.has(i))) return 'part';
      return WEIGHT_SIMILAR.includes(slug) ? 'similar' : 'own';
    }

    return {
      SMART, RULE, setRules, FLUX_TIER, ABYSS, markIdx, overwriters, overwrite, FLUX, FLUXES, fluxMap, fluxable, fluxGoal, fluxSure, fluxOpen, smartUse, setUse, itemKey, weightBasis, baseFam, forcedOptions, valueOf, qualityOf, blockReport, bestBlocker, ideaCandidates, profitIdeas, quickIdea, baseInfo, filterBases, DATA, G, OPS, OMENS, DIV, price, setPrice, priceTable, forgeOpsFor, bonesFor, defaultBone, bossOmenOk, bloodPool, loadGroup, BONE_KIND, FORGE_TIERS, forgeBest,
      mulberry32, randomExample, eligiblePool, infuseOdds, corruptOf, applyOp, stepHitProb, canRoll, blockerList, anyOf, lineRanges, parseItem, blockText, finish, rollOf, stateFromInfo, freshState,
      resolveTarget, targetSatisfied, allSatisfied, wantSet, niceStep, niceOdds,
      UNID, detectSlug, openOn, planAll, planAsync, planSteps, buySteps, partSteps, simulate, combine, desecVariants, isUnrevealed, unrevealedMod, enumerateStrategies, perfectOpenings, buildCtx, policy, nextStepDetail, modDiff, stepFits, landOdds, useOf, useKey, setModWorth: f => { modWorth = f; }, forgeMarks: (state, targets) => forgeVictims(state, wantSet(targets || [])), modPoolTable, familyList,
      rerollOptions, forgeMany, strategyName, strategyParts, allowedRoute, omenPlan, opCost: listedCost, forcedMod, isEssence, craftedIdx, hasCrafted, isEmotion, JEWEL, ASTRID, SERLE, canSocket, oneSocket, upgradeOpFor, freeWays, removableIdx, givesUp, omenFlags, maxSlots, counts, missingTargets, cannotBe,
    };
  }

  /** Why one mod is the one to put a Forgemark on, in words. list: every mod that could be marked (me = the one picked), with its chance of a hit p,
      up = the part of p that is a better roll of that same mod, side, name (html). tier: its tier; cut: the lowest tier that sells (0: none does). */
  function markReason(o) {
    const pc = p => (p < 0.0005 ? '0' : (p * 100).toFixed(p < 0.095 ? 1 : 0)) + '%', L = o.list.slice().sort((x, y) => y.v - x.v || y.p - x.p), c = L.find(x => x.me), rest = L.filter(x => !x.me); if (!c) return '';
    const worth = o.cut && o.tier > o.cut ? `only T${o.tier}, and ${o.mine ? `T${o.cut} or better is a good roll` : `buyers want T${o.cut} or better`}` : o.cut ? 'not one of the mods you are after' : o.mine ? 'not a mod worth having on this kind of item' : 'not a mod buyers want', next = rest[0];
    if (!next) return o.brief ? `It is ${worth}.` : `<b>Why this one:</b> it is ${worth}, and nothing else here can be given up.`;
    const near = Math.abs(c.p - next.p) < 0.015, less = c.p < next.p - 0.015, keep = next.lose - c.lose > next.get - c.get;   // keep: the other one is worth more left where it is
    if (o.brief) return `It is ${worth}${less ? (keep ? '. The others are worth more to keep' : '. What can land instead is worth more') : near ? '' : `. Marking another mod hits ${pc(Math.max(...rest.map(x => x.p)))} at most`}.`;
    // where the difference comes from: the slot it frees, a better roll of the same mod, or how much junk it puts back into the draw
    const from = o.full && rest.every(x => x.side !== c.side) ? `It frees a ${c.side}, and more good mods can land there.`
      : next.side === c.side && c.p - c.up > next.p - next.up ? 'Whatever you take off can roll again, and this one has the fewest bad rolls to come back.'
      : c.up > next.up ? (o.cut ? 'It also lets a better roll of itself land, which it blocks while it is on.' : 'It also blocks better mods of the same kind, and they can land once it is gone.') : 'More good mods can land once it is gone.';
    return `<b>Why this one:</b> it is ${worth}. ${less ? `Replacing it hits ${pc(c.p)} of the time. ${next.name} would hit ${pc(next.p)}, but ${keep ? 'it is worth more left on' : 'what lands here is worth more on average'}.` : near ? `The odds are about the same as on ${next.name} (${pc(c.p)} and ${pc(next.p)})${c.v > next.v * 1.02 + 1e-9 ? (keep ? `, and ${next.name} is worth more left on` : ', and what can land here is worth a little more') : ''}.` : `Replacing it hits ${pc(c.p)} of the time, against ${pc(next.p)} for ${rest.length > 1 ? 'the next best, ' : ''}${next.name}. ${from}`}${o.all - c.p < 0.02 ? '' : ` Marking ${L.length === 2 ? 'both' : `all ${L.length}`} hits ${pc(o.all)}, for ${L.length === 2 ? 'twice' : `${L.length} times`} the price.`}`;
  }
  // ---------- loot filter: the rated bases as rules for the game's item filter (from craft_app.js, 28 Dec 2026, for room) ----------
  /** E: an engine. Without one only the lists of what can be switched are there. rules(o): the text and how many bases it names. */
  function lootFilter(E) {
    // Weapon types the game does not drop yet are left out, and one base no filter names: a filter that names a base the game
    // does not know can fail to load. Checked against NeverSink's PoE2 filter, 27 Dec 2026: look again when a weapon type is added.
    const FILTER_SKIP = /^(Claws|Flails|One_Hand_Axes|Two_Hand_Axes)$/, FILTER_SKIP_BASE = new Set(["Runefather's Grasping Mail"]);
    // What can be switched: armour pieces, the defence an armour base gives, off-hands, each weapon type, rarity, tier, and how a match looks.
    const FILTER_SLOT = [['body', 'Body armour', /^Body_Armours/], ['helmet', 'Helmets', /^Helmets/], ['gloves', 'Gloves', /^Gloves/], ['boots', 'Boots', /^Boots/]];
    const FILTER_DEF = [['str', 'Armour'], ['dex', 'Evasion'], ['int', 'Energy shield']];
    const FILTER_OFF = [['Shields', 'Shields', /^Shields/], ['Bucklers', 'Bucklers', /^Bucklers$/], ['Foci', 'Foci', /^Foci$/]];
    const weapons = () => E.filterBases().map(b => b.slug).filter(s => !FILTER_SKIP.test(s) && !FILTER_SLOT.concat(FILTER_OFF).some(x => x[2].test(s))).sort();
    const FILTER_LOOK = [['SetFontSize 40', 'SetTextColor 233 228 218 255', 'SetBorderColor 233 228 218 255', 'SetBackgroundColor 24 22 18 255'],
      ['SetFontSize 36', 'SetTextColor 233 228 218 255', 'SetBorderColor 233 228 218 150', 'SetBackgroundColor 24 22 18 220']];
    /** Is this item type switched on? An armour base counts when any defence it gives is ticked. */
    function filterWants(o, slug) {
      const sl = FILTER_SLOT.find(x => x[2].test(slug));
      if (sl) return o[sl[0]] && slug.replace(sl[2], '').split('_').filter(Boolean).some(a => o[a]);
      const off = FILTER_OFF.find(x => x[2].test(slug)); if (off) return o[off[0]];
      return !!o['w_' + slug];
    }
    function rules(o) {
      const T = [[], []];
      for (const b of E.filterBases()) { if (FILTER_SKIP.test(b.slug) || !filterWants(o, b.slug)) continue; T[0].push(...b.t1); T[1].push(...b.t2); }
      const tidy = L => [...new Set(L)].filter(n => !FILTER_SKIP_BASE.has(n) && !/"/.test(n)).sort();
      const t1 = o.t1 ? tidy(T[0]) : [], t2 = o.t2 ? tidy(T[1]).filter(n => !t1.includes(n)) : [];
      const rar = [o.normal && 'Normal', o.magic && 'Magic', o.rare && 'Rare'].filter(Boolean);
      const look = k => FILTER_LOOK[k].concat(o.sound && !k ? ['PlayAlertSound 2 200'] : [], o.beam && !k ? ['PlayEffect White'] : [], o.icon ? ['MinimapIcon ' + (k + 1) + ' White Diamond'] : []);
      const block = (title, what, k) => ['Show # Dashboard: ' + title, 'Corrupted False', 'Mirrored False', 'Rarity ' + rar.join(' '), 'ItemLevel >= ' + o.ilvl, what].concat(look(k)).join('\n\t');
      const names = L => 'BaseType == ' + L.map(n => '"' + n + '"').join(' ');
      const made = new Date().toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' });
      const out = ['#==== Exile Desk: crafting bases ====', '# Made ' + made + ' from the crafting advisor. Keep this block at the very top of the filter: the game stops at the', '# first rule that matches an item. Uniques, corrupted and mirrored items are left to the filter below.'];
      const n3 = o.jewel && rar.length ? 3 : 0;
      if (rar.length) {
        if (t1.length) out.push(block('tier 1 crafting bases', names(t1), 0));
        if (t2.length) out.push(block('tier 2 crafting bases', names(t2), 1));
        if (n3) out.push(block('rings, amulets and belts', 'Class == "Rings" "Amulets" "Belts"', 1));
      }
      out.push('#==== Exile Desk: end ====');
      const n1 = rar.length ? t1.length : 0, n2 = rar.length ? t2.length : 0;
      return { text: out.join('\n') + '\n', n1, n2, n3, any: n1 + n2 + n3 > 0, rar };
    }
    return { SLOT: FILTER_SLOT, DEF: FILTER_DEF, OFF: FILTER_OFF, weapons, rules };
  }

  // ---------- ready-made goals: a few mods that belong together (28 Dec 2026) ----------
  // First what top players wear together (o.worn, from local/data/high.json: 31 Dec 2026). Where too few were read, or none of it fits the base, rules written here: the wanted scores
  // (moved toward what is worn) pick the mods of a kind, at most one of a class: two flat damage mods, or two resistances, make a thin goal.
  const TH_DEF = /(^to maximum life$)|increased maximum life$|resistances?$|^(increased|to) .*(armour|evasion|energy shield)|deflection|block chance|physical damage reduction/, TH_ATT = /attack|melee|projectile|bow |physical damage|bolts?$/, TH_CAST = /spell|cast speed|maximum mana$/,
    TH_ANY = /^to level of all skills$|^(increased|to) critical (hit chance|damage bonus)$|^gain of damage as extra/, TH_NOT = /minion|allies|trap|leech|while|when|if |against|per |recoup|regenerat|taken|taken from|thorns/;
  const thClass = t => (/^adds to/.test(t) ? 'adds' : /to level of/.test(t) ? 'lvl' : /critical (hit )?chance/.test(t) ? 'cc' : /critical .*bonus/.test(t) ? 'cd' : /as extra/.test(t) ? 'extra' : /chaos resistance/.test(t) ? 'cha' : /resistances?$/.test(t) ? 'ele' : /maximum life$/.test(t) ? 'life' : /armour|evasion|energy shield/.test(t) ? 'def' : /spell damage/.test(t) ? 'sd' : t);
  /** fl: the mods the base can roll (familyList), kind: the wanted list it goes by, want(f): 0 to 1, good: the least want worth aiming for, ilvl, room: { prefix, suffix }.
      Any one elemental resistance goes before all of them, which is far rarer. worn: { n, L: [{ fams, n, asc, share, lift }] }, the mods worn together on this type of item. Returns [{ id, name, fams, own, real }], best mods first, without the kinds that do not
      suit the item; real: { n, of, asc } when top players wear exactly these together. */
  function readyGoals(fl, o) {
    const norm = f => String((f.tiers[0] || {}).txt || '').toLowerCase().replace(/[()\d.+%-]+/g, ' ').replace(/\s+/g, ' ').trim();
    const odds = f => (f.any ? fl.filter(y => f.any.includes(y.fam)) : [f]).reduce((s, y) => s + y.tiers.filter(t => t.tier <= 3 && t.lvl <= o.ilvl).reduce((q, t) => q + (t.w || 0), 0), 0);
    // the best mod sells a weapon, so its odds count for less there. Skill levels on gloves hardly ever roll: a good pair took ten times the currency
    const weapon = /^(attack|caster|quiver)$/.test(o.kind), n = weapon ? 2 : 3;
    const two = f => /;|\n/.test(String((f.tiers[0] || {}).txt || '')), mix = Math.max(0, ...fl.map(f => (f.any || []).length));   // two-line mods are left out: a goal should read plainly
    const L = fl.filter(f => !f.essOnly && !f.desecOnly && !two(f) && !(o.kind === 'gloves' && /^to level of/.test(norm(f))) && !(mix && /^to all elemental resistances$/.test(norm(f))) && !(f.any && f.any.length < mix) && o.want(f) >= o.good && (!o.off || !o.off(f))).map(f => ({ f, t: norm(f), s: o.want(f) + (weapon ? 0.05 : 0.1) * Math.log(Math.max(1, odds(f))) })).map(x => Object.assign(x, { c: thClass(x.t) })).sort((a, b) => b.s - a.s);
    const lead = o.kind === 'boots' ? /^increased movement speed$/ : /^(body|amulet)$/.test(o.kind) ? /^to spirit$/ : null;
    const build = (core, most, rest) => {
      const out = [], used = { prefix: 0, suffix: 0 }, take = (re, max, not) => { for (const x of L) { if (max <= 0 || out.length >= n) return; if (!re.test(x.t) || (not && not.test(x.t)) || out.some(y => y.c === x.c || y.f.fam === x.f.fam || [...y.f.groups].some(g => x.f.groups.has(g))) || used[x.f.side] >= o.room[x.f.side]) continue; out.push(x); used[x.f.side]++; max--; } };
      take(core, most, TH_NOT); if (!out.length) return null; for (const [re, k] of rest) take(re, k, TH_NOT); return out.map(x => x.f.fam);
    };
    /** The set of one kind that is worn most, a little for being worn together more than by chance and for rolling often. A set that does not fit is passed over, and one with a mod
        nobody looks for, unless they are worn together twice as often as by chance (Mana with Cast Speed): then that is no accident. */
    const wornSet = g => {
      let top = null; const id = g.id, own = id === 'attack' ? TH_ATT : TH_CAST, no = id === 'attack' ? /spell|cast speed/ : id === 'caster' ? /attack|melee|projectile|bow |physical damage/ : /spell|cast speed|attack|melee|projectile|bow |physical damage|minion|allies/;
      for (const w of o.worn.L) {
        if (w.n < Math.max(8, 0.05 * o.worn.n)) continue;   // fewer is somebody's own build
        const F = w.fams.map(k => fl.find(f => f.fam === k)); if (F.some(f => !f || f.essOnly || f.desecOnly || (o.want(f) < o.good && w.lift < 2) || (o.off && o.off(f))) || F.some((f, i) => F.some((h, j) => j > i && [...f.groups].some(g => h.groups.has(g))))) continue;
        const T = F.map(norm); if (T.some(t => no.test(t)) || ['prefix', 'suffix'].some(sd => F.filter(f => f.side === sd).length > o.room[sd])) continue;
        const has = (t, re) => !/;/.test(t) && re.test(t), mine = T.filter(t => (id === 'defence' ? TH_DEF.test(t) || (lead && lead.test(t)) : has(t, own) || has(t, TH_ANY))).length;   // half a line of Mana does not make a caster's item
        if (id === 'defence' ? mine < T.length || (o.kind === 'boots' && !T.some(t => lead.test(t))) : mine < (weapon ? T.length : 1) || (g.own && !T.some(t => has(t, own)))) continue;
        const v = (id === 'defence' ? 0 : 0.7 * mine) + Math.log(w.share) + 0.5 * Math.log(Math.max(0.5, w.lift)) + 0.1 * F.reduce((s, f) => s + Math.log(Math.max(1, odds(f))), 0); if (!top || v > top.v) top = { v, F, w };
      }
      if (!top) return null; const key = t => (lead && lead.test(t) ? 2 : id !== 'defence' && own.test(t) ? 1 : 0);
      return { own: g.own, fams: top.F.slice().sort((a, b) => key(norm(b)) - key(norm(a)) || o.want(b) - o.want(a)).map(f => f.fam), real: { n: top.w.n, of: o.worn.n, asc: top.w.asc } };
    };
    const life = [/^to maximum life$/, 1], res = [/resistances?$/, 1], more = [TH_DEF, 3], R = [];
    if (!weapon) { const d = build(lead || life[0], 1, [life, res, more]) || build(TH_DEF, 3, []); if (d) R.push({ id: 'defence', name: 'Defence', fams: d }); }
    const pick = (id, name, own, not) => { const re = { test: t => !not.test(t) && (own.test(t) || TH_ANY.test(t)) }, f = build(re, 2, weapon ? [] : [life, res, more]); if (f) R.push({ id, name, fams: f, own: f.some(k => own.test(norm(fl.find(y => y.fam === k)))) }); };
    if (!/^(caster|boots|body|belt|shield)$/.test(o.kind)) pick('attack', 'Attack', TH_ATT, /spell|cast speed/);
    if (!/^(attack|quiver|boots|body|belt|shield)$/.test(o.kind)) pick('caster', 'Caster', TH_CAST, /attack|melee|projectile|bow |physical damage/);
    if (o.worn) for (const g of R) { const r = wornSet(g); if (r) Object.assign(g, r); }
    const a = R.find(x => x.id === 'attack'), c = R.find(x => x.id === 'caster'), drop = x => R.splice(R.indexOf(x), 1);
    if (a && c) { if (!c.own) { drop(c); if (!a.own) a.name = 'Damage'; } else if (!a.own) drop(a); }   // critical hits alone suit both: one button, not two
    return R;
  }
  /** Sources and limits, the fold at the foot of the crafting page. Kept here because craft_app.js is near the size a stored file may have. */
  const sources = patch => { const esc = x => String(x).replace(/[<&]/g, ''); return `<details><summary>Sources and limits</summary><ul class="lim">
      <li>Mod pools and crafting rules come from <a href="https://github.com/lifan-builds/poe2brain" target="_blank" rel="noopener">poe2brain</a> (GPL-3.0, PoE2 ${esc(patch || '1.0.0')} data), re-implemented here for rings, amulets, belts, armour, shields, foci, weapons, quivers and jewels. One-step odds use its method exactly.</li>
      <li>The game does not publish roll weights. All odds use <a href="https://www.craftofexile.com/" target="_blank" rel="noopener">Craft of Exile</a>'s. It has none yet for swords, axes, claws, daggers, flails, traps, Diamonds and Str/Dex/Int armour, so those use its figures for the same mods on similar items. It has nothing for Time-Lost jewels, so those odds are a guess. Its figures predate patch 1.0.1, so that patch's stated changes (cast speed, life regeneration and elemental damage on rings and amulets) are applied on top.</li>
      <li>Mods, tiers, bases and essences are the game's own as of patch 1.0.1. A ring or amulet made before it keeps its old rolls until you use a Divine Orb on it.</li>
      <li>Chances for whole routes are simulation estimates.</li>
      <li>The Well of Souls: from item level 65 at least one of the three offers is a lich's mod, where one can roll. How often it is one, two or three (80, 15 and 5%) is Craft of Exile's figure; a player's count of 563 ring reveals came close. How likely each single lich mod is, nobody has published. They count as equal here, so the odds of one of them say "rough". A lich omen makes all three that lich's where he has three for that side of the item, and ordinary mods fill what is left: see Unsure rules.</li>
      <li>Currency prices are read from poe.ninja's currency exchange (the date at the top says when); edit them in the price table. This page cannot read live listings: GGG allows no tool to do that for PoE2 right now. What an item is worth is estimated from how wanted its mods are and how high they rolled. The overall price level is an assumption, so expect it to be up to twice too high or low, and further off on unusual items. Prices you type correct it.</li>
      <li>Omen of Catalysing Exaltation: how strongly it favours matching mods is not published. Craft of Exile's estimate is used (20% quality gives them 5 times the weight, 40% about 7). Some players' tests found less.</li>
      <li>Waystones, tablets, relics, flasks and charms are not supported: they use different crafting rules.</li>
      <li>Forgemarks (Conquerors of Wraeclast) replace the chosen mod with a fractured reveal from the normal pool, no bench fee is counted, and they are only planned when they have a price (poe.ninja's Forgemarks and Bloodmarks list supplies them). The new mod is taken to stay on the side of the one it replaced, as two guides say. poe2brain lets it land on either side: see Unsure rules.</li>
      <li>On a rare jewel a Liquid Emotion does what a Perfect Essence does on gear: a random mod goes, a known one comes. No omen steers it, and a jewel holds one. The Ancient ones are for Time-Lost jewels.</li>
      <li>An item holds one essence or alloy mod at a time (since 0.5.0), Perfect and corrupted essences included. The rune Astrid's Creativity makes it two: a plan buys it when you want two such mods on an item with a socket, and counts an Artificer's Orb for the socket. Otherwise a second one waits until the first is taken off, or reforged with a Forgemark. Sanguar Resin, Thread and Oil do that and keep the mod, up to item level 35; that the mod stops using the slot comes from players, not from the game's own text.</li>
      <li>Before you sell: a corruption's four results are taken as equally likely, which is what players measured, not a published figure. Quality is counted at 1% a use on a rare item; low item levels need fewer.</li>
      <li>Orbs of Sacrifice: what each enchantment becomes is from the game files, and that each gets better once is the wiki's. That a fractured mod is never the one taken comes from one guide. Architect's Orb: half of them destroy the item (a player counted 91 of 199 that lived). How likely each enchantment is, nobody has published. What an enchantment adds to a price is our own estimate.</li>
      <li>Vaal Infusers: that each use adds quality and may lock the item is the game's own text. How often is not published. The odds here (5% for each point past the maximum, none on the first use) come from a player's test of 1,734 uses in patch 0.4, on items with a 20% maximum.</li>
      <li>Runes of Aldur: that each mod keeps its tier, and how high it rolled in it, is our reading. The game only says "equivalent". Betrayal of Aldur (Chaos) is left out here.</li>
      <li>Homogenising omens are left out: they were removed from the game in patch 0.4.</li>
      <li>Bloodmarks: each Bloodvial's suffixes come from the game files. Nobody knows how likely each one is, so they count as equal. Those that top players of this league wear are ticked to start with, and count by how many wear them. They are in the reroll options, not in the plans.</li>
      <li>Serle's Triumph makes room for one more suffix on an item with a socket, and never leaves it. It is in the reroll options once the suffixes are full, with an Artificer's Orb counted for the socket; the plans do not use it.</li>
      <li>A Liquid Emotion on a Diamond gives one of the three mods it has for the other jewels, all taken as equally likely.</li>
      <li>Not modelled: Upgrading Forgemarks on anything but the essence mod, and Omen of Putrefaction (a desecration that wipes the item and leaves up to 6 unrevealed modifiers).</li></ul></details>`; };
  const api = { RULES, sources, lootFilter, readyGoals, markReason, CATALYSTS, CAT_OMEN, DBL_OMEN, CAT_USE, createEngine, mulberry32, OM, BOSS_OMEN, PUTRE, TIER_NAMES, openOrb, REVEAL_OP, DEFAULT_MAX_CHAOS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PoE2Craft = api;
})(typeof self !== 'undefined' ? self : this);
