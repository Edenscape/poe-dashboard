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
  /* Roll weights, from craftofexile.com: the game ships only whether a mod can roll. Written by local/tools/weights.py, which
     explains the order of sources; do not edit by hand. WEIGHT_FIX: "all" is every base, the rest per item type.
     WEIGHT_GUESS: mods nobody has a figure for (1 = the whole type). WEIGHT_SIMILAR: types that borrow from similar ones. */
  const WEIGHT_FIX = {"Amulets":{"LifeRegeneration1":800,"LifeRegeneration10__":800,"LifeRegeneration2":800,"LifeRegeneration3":800,"LifeRegeneration4":800,"LifeRegeneration5":800,"LifeRegeneration6":800,"LifeRegeneration7":800,"LifeRegeneration8_":800,"LifeRegeneration9":800},"Body_Armours":{"ChaosResist1":250,"ChaosResist2":250,"ChaosResist3":250,"ChaosResist4":250,"ChaosResist5":250,"ChaosResist6":250,"IncreasedSpirit1":500,"IncreasedSpirit2":500,"IncreasedSpirit3":500,"IncreasedSpirit4":500,"IncreasedSpirit5":400,"IncreasedSpirit6":300,"IncreasedSpirit7":200,"IncreasedSpirit8":100,"ReducedBleedDuration1":500,"ReducedBleedDuration2":500,"ReducedBleedDuration3":500,"ReducedBleedDuration4":500,"ReducedBleedDuration5":500,"ReducedBurnDuration1":500,"ReducedBurnDuration2":500,"ReducedBurnDuration3":500,"ReducedBurnDuration4":500,"ReducedBurnDuration5":500,"ReducedLocalAttributeRequirements1":900,"ReducedLocalAttributeRequirements2":900,"ReducedLocalAttributeRequirements3":900,"ReducedLocalAttributeRequirements4":900,"ReducedLocalAttributeRequirements5":900,"ReducedPoisonDuration1":500,"ReducedPoisonDuration2":500,"ReducedPoisonDuration3":500,"ReducedPoisonDuration4":500,"ReducedPoisonDuration5":500,"StunThreshold1":800,"StunThreshold10":800,"StunThreshold2":800,"StunThreshold3":800,"StunThreshold4":800,"StunThreshold5":800,"StunThreshold6":800,"StunThreshold7":800,"StunThreshold8":800,"StunThreshold9":800},"Body_Armours_dex_int":{"ChaosResist4":250,"ChaosResist5":250,"EnergyShieldRechargeRate4":500,"EnergyShieldRechargeRate5______":500,"EnergyShieldRechargeRate6":500},"Body_Armours_int":{"ChaosResist4":250,"ChaosResist5":250},"Body_Armours_str_dex_int":{"ArmourAppliesToElementalDamage1":500,"ArmourAppliesToElementalDamage2":500,"ArmourAppliesToElementalDamage3":500,"ArmourAppliesToElementalDamage4":500,"ArmourAppliesToElementalDamage5":500,"ArmourAppliesToElementalDamage6":500,"ChaosResist1":250,"ChaosResist2":250,"ChaosResist3":250,"ChaosResist4":250,"ChaosResist5":250,"ChaosResist6":250,"Dexterity1":500,"Dexterity2":500,"Dexterity3":500,"Dexterity4":500,"Dexterity5":500,"Dexterity6":500,"Dexterity7":500,"Dexterity8":500,"EnergyShieldRechargeRate4":500,"EnergyShieldRechargeRate5______":500,"EnergyShieldRechargeRate6":500,"EvasionGrantsDeflection1":500,"EvasionGrantsDeflection2":500,"EvasionGrantsDeflection3":500,"EvasionGrantsDeflection4":500,"EvasionGrantsDeflection5":500,"EvasionGrantsDeflection6":500,"IncreasedSpirit1":500,"IncreasedSpirit2":500,"IncreasedSpirit3":500,"IncreasedSpirit4":500,"IncreasedSpirit5":400,"IncreasedSpirit6":300,"IncreasedSpirit7":200,"IncreasedSpirit8":100,"Intelligence1":500,"Intelligence2":500,"Intelligence3":500,"Intelligence4":500,"Intelligence5":500,"Intelligence6":500,"Intelligence7":500,"Intelligence8":500,"ReducedBleedDuration1":500,"ReducedBleedDuration2":500,"ReducedBleedDuration3":500,"ReducedBleedDuration4":500,"ReducedBleedDuration5":500,"ReducedBurnDuration1":500,"ReducedBurnDuration2":500,"ReducedBurnDuration3":500,"ReducedBurnDuration4":500,"ReducedBurnDuration5":500,"ReducedLocalAttributeRequirements1":900,"ReducedLocalAttributeRequirements2":900,"ReducedLocalAttributeRequirements3":900,"ReducedLocalAttributeRequirements4":900,"ReducedLocalAttributeRequirements5":900,"ReducedPoisonDuration1":500,"ReducedPoisonDuration2":500,"ReducedPoisonDuration3":500,"ReducedPoisonDuration4":500,"ReducedPoisonDuration5":500,"Strength1":500,"Strength2":500,"Strength3":500,"Strength4":500,"Strength5":500,"Strength6":500,"Strength7":500,"Strength8":500,"StunThreshold1":800,"StunThreshold10":800,"StunThreshold2":800,"StunThreshold3":800,"StunThreshold4":800,"StunThreshold5":800,"StunThreshold6":800,"StunThreshold7":800,"StunThreshold8":800,"StunThreshold9":800},"Body_Armours_str_int":{"ChaosResist4":250,"ChaosResist5":250,"EnergyShieldRechargeRate4":500,"EnergyShieldRechargeRate5______":500,"EnergyShieldRechargeRate6":500},"Boots":{"ChaosResist1":250,"ChaosResist2":250,"ChaosResist3":250,"ChaosResist4":250,"ChaosResist5":250,"ChaosResist6":250,"ReducedChillDuration1":500,"ReducedChillDuration2":500,"ReducedChillDuration3":500,"ReducedChillDuration4":500,"ReducedChillDuration5":500,"ReducedFreezeDuration1":500,"ReducedFreezeDuration2":500,"ReducedFreezeDuration3":500,"ReducedFreezeDuration4":500,"ReducedFreezeDuration5":500,"ReducedLocalAttributeRequirements1":750,"ReducedLocalAttributeRequirements2":750,"ReducedLocalAttributeRequirements3":750,"ReducedLocalAttributeRequirements4":750,"ReducedLocalAttributeRequirements5":750,"ReducedShockDuration1":500,"ReducedShockDuration2":500,"ReducedShockDuration3":500,"ReducedShockDuration4":500,"ReducedShockDuration5":500,"StunThreshold1":800,"StunThreshold10":800,"StunThreshold11":800,"StunThreshold2":800,"StunThreshold3":800,"StunThreshold4":800,"StunThreshold5":800,"StunThreshold6":800,"StunThreshold7":800,"StunThreshold8":800,"StunThreshold9":800},"Boots_dex_int":{"ChaosResist4":250,"ChaosResist5":250},"Boots_int":{"ChaosResist4":250,"ChaosResist5":250},"Boots_str":{"ChaosResist4":250,"ChaosResist5":250},"Boots_str_dex_int":{"ArmourAppliesToElementalDamage1":500,"ArmourAppliesToElementalDamage2":500,"ArmourAppliesToElementalDamage3":500,"ArmourAppliesToElementalDamage4":500,"ArmourAppliesToElementalDamage5":500,"ChaosResist1":250,"ChaosResist2":250,"ChaosResist3":250,"ChaosResist4":250,"ChaosResist5":250,"ChaosResist6":250,"Dexterity1":500,"Dexterity2":500,"Dexterity3":500,"Dexterity4":500,"Dexterity5":500,"Dexterity6":500,"Dexterity7":500,"Dexterity8":500,"EnergyShieldRechargeRate4":500,"EvasionGrantsDeflection1":500,"EvasionGrantsDeflection2":500,"EvasionGrantsDeflection3":500,"EvasionGrantsDeflection4":500,"EvasionGrantsDeflection5":500,"Intelligence1":500,"Intelligence2":500,"Intelligence3":500,"Intelligence4":500,"Intelligence5":500,"Intelligence6":500,"Intelligence7":500,"Intelligence8":500,"ReducedChillDuration1":500,"ReducedChillDuration2":500,"ReducedChillDuration3":500,"ReducedChillDuration4":500,"ReducedChillDuration5":500,"ReducedFreezeDuration1":500,"ReducedFreezeDuration2":500,"ReducedFreezeDuration3":500,"ReducedFreezeDuration4":500,"ReducedFreezeDuration5":500,"ReducedLocalAttributeRequirements1":750,"ReducedLocalAttributeRequirements2":750,"ReducedLocalAttributeRequirements3":750,"ReducedLocalAttributeRequirements4":750,"ReducedLocalAttributeRequirements5":750,"ReducedShockDuration1":500,"ReducedShockDuration2":500,"ReducedShockDuration3":500,"ReducedShockDuration4":500,"ReducedShockDuration5":500,"Strength1":500,"Strength2":500,"Strength3":500,"Strength4":500,"Strength5":500,"Strength6":500,"Strength7":500,"Strength8":500,"StunThreshold1":800,"StunThreshold10":800,"StunThreshold11":800,"StunThreshold2":800,"StunThreshold3":800,"StunThreshold4":800,"StunThreshold5":800,"StunThreshold6":800,"StunThreshold7":800,"StunThreshold8":800,"StunThreshold9":800},"Boots_str_int":{"ChaosResist4":250,"ChaosResist5":250,"ChaosResist6":250},"Bows":{"GlobalProjectileSkillGemLevelWeapon2":1000,"GlobalProjectileSkillGemLevelWeapon3":750,"GlobalProjectileSkillGemLevelWeapon4":500,"GlobalProjectileSkillGemLevelWeapon5":250},"Claws":{"Dexterity1":750,"Dexterity2":750,"Dexterity3":750,"Dexterity4":750,"Dexterity5":750,"Dexterity6":750,"Dexterity7":750,"Dexterity8":750,"GlobalMeleeSkillGemLevelWeapon2":500,"GlobalMeleeSkillGemLevelWeapon3":375,"GlobalMeleeSkillGemLevelWeapon4":250,"GlobalMeleeSkillGemLevelWeapon5":125,"LifeGainedFromEnemyDeath1":750,"LifeGainedFromEnemyDeath2":750,"LifeGainedFromEnemyDeath3":750,"LifeGainedFromEnemyDeath4":750,"LifeGainedFromEnemyDeath5":750,"LifeGainedFromEnemyDeath6":750,"LifeGainedFromEnemyDeath7":750,"LifeGainedFromEnemyDeath8":750,"LocalAddedColdDamage1":800,"LocalAddedColdDamage10__":80,"LocalAddedColdDamage2":800,"LocalAddedColdDamage3":800,"LocalAddedColdDamage4":800,"LocalAddedColdDamage5":800,"LocalAddedColdDamage6":800,"LocalAddedColdDamage7":480,"LocalAddedColdDamage8":320,"LocalAddedColdDamage9":200,"LocalAddedFireDamage1":900,"LocalAddedFireDamage10_":90,"LocalAddedFireDamage2":900,"LocalAddedFireDamage3":900,"LocalAddedFireDamage4":900,"LocalAddedFireDamage5":900,"LocalAddedFireDamage6":900,"LocalAddedFireDamage7":540,"LocalAddedFireDamage8":360,"LocalAddedFireDamage9":225,"LocalAddedLightningDamage1":1100,"LocalAddedLightningDamage10":110,"LocalAddedLightningDamage2":1100,"LocalAddedLightningDamage3":1100,"LocalAddedLightningDamage4":1100,"LocalAddedLightningDamage5":1100,"LocalAddedLightningDamage6":1100,"LocalAddedLightningDamage7":660,"LocalAddedLightningDamage8":440,"LocalAddedLightningDamage9":275,"LocalAddedPhysicalDamage6":600,"LocalAddedPhysicalDamage7":400,"LocalAddedPhysicalDamage8":200,"LocalAddedPhysicalDamage9":100,"LocalCriticalMultiplier4":500,"LocalCriticalMultiplier5":250,"LocalCriticalMultiplier6":125,"LocalIncreasedAccuracy1":800,"LocalIncreasedAccuracy2":800,"LocalIncreasedAccuracy3":800,"LocalIncreasedAccuracy4":800,"LocalIncreasedAccuracy5":800,"LocalIncreasedAccuracy6":600,"LocalIncreasedAccuracy7":600,"LocalIncreasedAccuracy8":300,"LocalIncreasedAccuracy9_":200,"LocalIncreasedAttackSpeed5":500,"LocalIncreasedAttackSpeed6":500,"LocalIncreasedAttackSpeed7":200,"LocalIncreasedAttackSpeed8":100,"LocalIncreasedPhysicalDamagePercent4":400,"LocalIncreasedPhysicalDamagePercent5":200,"LocalIncreasedPhysicalDamagePercent6":100,"LocalIncreasedPhysicalDamagePercent7":50,"LocalIncreasedPhysicalDamagePercent8":25,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating5":600,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating6":400,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating7":200,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating8":100,"ManaGainedFromEnemyDeath1":750,"ManaGainedFromEnemyDeath2":750,"ManaGainedFromEnemyDeath3":750,"ManaGainedFromEnemyDeath4":750,"ManaGainedFromEnemyDeath5":750,"ManaGainedFromEnemyDeath6":750,"ManaGainedFromEnemyDeath7":750,"ManaGainedFromEnemyDeath8":750,"WeaponElementalDamage1":500,"WeaponElementalDamage2":500,"WeaponElementalDamage3":500,"WeaponElementalDamage4":500,"WeaponElementalDamage5":500,"WeaponElementalDamage6_":500},"Daggers":{"Dexterity1":750,"Dexterity2":750,"Dexterity3":750,"Dexterity4":750,"Dexterity5":750,"Dexterity6":750,"Dexterity7":750,"Dexterity8":750,"GlobalMeleeSkillGemLevelWeapon2":500,"GlobalMeleeSkillGemLevelWeapon3":375,"GlobalMeleeSkillGemLevelWeapon4":250,"GlobalMeleeSkillGemLevelWeapon5":125,"LifeGainedFromEnemyDeath1":750,"LifeGainedFromEnemyDeath2":750,"LifeGainedFromEnemyDeath3":750,"LifeGainedFromEnemyDeath4":750,"LifeGainedFromEnemyDeath5":750,"LifeGainedFromEnemyDeath6":750,"LifeGainedFromEnemyDeath7":750,"LifeGainedFromEnemyDeath8":750,"LocalAddedColdDamage1":800,"LocalAddedColdDamage10__":80,"LocalAddedColdDamage2":800,"LocalAddedColdDamage3":800,"LocalAddedColdDamage4":800,"LocalAddedColdDamage5":800,"LocalAddedColdDamage6":800,"LocalAddedColdDamage7":480,"LocalAddedColdDamage8":320,"LocalAddedColdDamage9":200,"LocalAddedFireDamage1":900,"LocalAddedFireDamage10_":90,"LocalAddedFireDamage2":900,"LocalAddedFireDamage3":900,"LocalAddedFireDamage4":900,"LocalAddedFireDamage5":900,"LocalAddedFireDamage6":900,"LocalAddedFireDamage7":540,"LocalAddedFireDamage8":360,"LocalAddedFireDamage9":225,"LocalAddedLightningDamage1":1100,"LocalAddedLightningDamage10":110,"LocalAddedLightningDamage2":1100,"LocalAddedLightningDamage3":1100,"LocalAddedLightningDamage4":1100,"LocalAddedLightningDamage5":1100,"LocalAddedLightningDamage6":1100,"LocalAddedLightningDamage7":660,"LocalAddedLightningDamage8":440,"LocalAddedLightningDamage9":275,"LocalAddedPhysicalDamage6":600,"LocalAddedPhysicalDamage7":400,"LocalAddedPhysicalDamage8":200,"LocalAddedPhysicalDamage9":100,"LocalCriticalMultiplier4":500,"LocalCriticalMultiplier5":250,"LocalCriticalMultiplier6":125,"LocalIncreasedAccuracy1":800,"LocalIncreasedAccuracy2":800,"LocalIncreasedAccuracy3":800,"LocalIncreasedAccuracy4":800,"LocalIncreasedAccuracy5":800,"LocalIncreasedAccuracy6":600,"LocalIncreasedAccuracy7":600,"LocalIncreasedAccuracy8":300,"LocalIncreasedAccuracy9_":200,"LocalIncreasedAttackSpeed5":500,"LocalIncreasedAttackSpeed6":500,"LocalIncreasedAttackSpeed7":200,"LocalIncreasedAttackSpeed8":100,"LocalIncreasedPhysicalDamagePercent4":400,"LocalIncreasedPhysicalDamagePercent5":200,"LocalIncreasedPhysicalDamagePercent6":100,"LocalIncreasedPhysicalDamagePercent7":50,"LocalIncreasedPhysicalDamagePercent8":25,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating5":600,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating6":400,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating7":200,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating8":100,"ManaGainedFromEnemyDeath1":750,"ManaGainedFromEnemyDeath2":750,"ManaGainedFromEnemyDeath3":750,"ManaGainedFromEnemyDeath4":750,"ManaGainedFromEnemyDeath5":750,"ManaGainedFromEnemyDeath6":750,"ManaGainedFromEnemyDeath7":750,"ManaGainedFromEnemyDeath8":750,"WeaponElementalDamage1":500,"WeaponElementalDamage2":500,"WeaponElementalDamage3":500,"WeaponElementalDamage4":500,"WeaponElementalDamage5":500,"WeaponElementalDamage6_":500},"Flails":{"GlobalMeleeSkillGemLevelWeapon3":750,"GlobalMeleeSkillGemLevelWeapon4":500,"GlobalMeleeSkillGemLevelWeapon5":250,"LifeGainedFromEnemyDeath1":750,"LifeGainedFromEnemyDeath2":750,"LifeGainedFromEnemyDeath3":750,"LifeGainedFromEnemyDeath4":750,"LifeGainedFromEnemyDeath5":750,"LifeGainedFromEnemyDeath6":750,"LifeGainedFromEnemyDeath7":750,"LifeGainedFromEnemyDeath8":750,"LocalAddedColdDamage1":800,"LocalAddedColdDamage10__":80,"LocalAddedColdDamage2":800,"LocalAddedColdDamage3":800,"LocalAddedColdDamage4":800,"LocalAddedColdDamage5":800,"LocalAddedColdDamage6":800,"LocalAddedColdDamage7":480,"LocalAddedColdDamage8":320,"LocalAddedColdDamage9":200,"LocalAddedFireDamage1":1200,"LocalAddedFireDamage10_":120,"LocalAddedFireDamage2":1200,"LocalAddedFireDamage3":1200,"LocalAddedFireDamage4":1200,"LocalAddedFireDamage5":1200,"LocalAddedFireDamage6":1200,"LocalAddedFireDamage7":720,"LocalAddedFireDamage8":480,"LocalAddedFireDamage9":300,"LocalAddedLightningDamage1":800,"LocalAddedLightningDamage10":80,"LocalAddedLightningDamage2":800,"LocalAddedLightningDamage3":800,"LocalAddedLightningDamage4":800,"LocalAddedLightningDamage5":800,"LocalAddedLightningDamage6":800,"LocalAddedLightningDamage7":480,"LocalAddedLightningDamage8":320,"LocalAddedLightningDamage9":200,"LocalAddedPhysicalDamage6":600,"LocalAddedPhysicalDamage7":400,"LocalAddedPhysicalDamage8":200,"LocalAddedPhysicalDamage9":100,"LocalCriticalMultiplier4":500,"LocalCriticalMultiplier5":250,"LocalCriticalMultiplier6":125,"LocalIncreasedAccuracy1":800,"LocalIncreasedAccuracy2":800,"LocalIncreasedAccuracy3":800,"LocalIncreasedAccuracy4":800,"LocalIncreasedAccuracy5":800,"LocalIncreasedAccuracy6":600,"LocalIncreasedAccuracy7":600,"LocalIncreasedAccuracy8":300,"LocalIncreasedAccuracy9_":200,"LocalIncreasedAttackSpeed5":500,"LocalIncreasedAttackSpeed6":500,"LocalIncreasedAttackSpeed7":200,"LocalIncreasedAttackSpeed8":100,"LocalIncreasedPhysicalDamagePercent4":400,"LocalIncreasedPhysicalDamagePercent5":200,"LocalIncreasedPhysicalDamagePercent6":100,"LocalIncreasedPhysicalDamagePercent7":50,"LocalIncreasedPhysicalDamagePercent8":25,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating5":600,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating6":400,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating7":200,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating8":100,"ManaGainedFromEnemyDeath1":750,"ManaGainedFromEnemyDeath2":750,"ManaGainedFromEnemyDeath3":750,"ManaGainedFromEnemyDeath4":750,"ManaGainedFromEnemyDeath5":750,"ManaGainedFromEnemyDeath6":750,"ManaGainedFromEnemyDeath7":750,"ManaGainedFromEnemyDeath8":750,"WeaponElementalDamage1":500,"WeaponElementalDamage2":500,"WeaponElementalDamage3":500,"WeaponElementalDamage4":500,"WeaponElementalDamage5":500,"WeaponElementalDamage6_":500},"Gloves":{"AddedColdDamage1":500,"AddedColdDamage2":500,"AddedColdDamage3":500,"AddedColdDamage4":500,"AddedColdDamage5":500,"AddedColdDamage6":500,"AddedColdDamage7":400,"AddedColdDamage8":300,"AddedColdDamage9":200,"AddedFireDamage1":500,"AddedFireDamage2":500,"AddedFireDamage3":500,"AddedFireDamage4":500,"AddedFireDamage5":500,"AddedFireDamage6":500,"AddedFireDamage7":400,"AddedFireDamage8":300,"AddedFireDamage9":200,"AddedLightningDamage1":500,"AddedLightningDamage2":500,"AddedLightningDamage3":500,"AddedLightningDamage4":500,"AddedLightningDamage5":500,"AddedLightningDamage6":500,"AddedLightningDamage7":400,"AddedLightningDamage8":300,"AddedLightningDamage9":200,"AddedPhysicalDamage7":800,"AddedPhysicalDamage8":600,"AddedPhysicalDamage9":400,"ChaosResist1":250,"ChaosResist2":250,"ChaosResist3":250,"ChaosResist4":250,"ChaosResist5":250,"ChaosResist6":250,"CriticalStrikeChance4":500,"CriticalStrikeChance5":250,"GlobalMeleeSkillGemLevel1":500,"GlobalMeleeSkillGemLevel2":250,"IncreasedAccuracy1":800,"IncreasedAccuracy2":800,"IncreasedAccuracy3":800,"IncreasedAccuracy4":800,"IncreasedAccuracy5":800,"IncreasedAccuracy6":800,"IncreasedAccuracy7":800,"IncreasedAccuracy8":400,"IncreasedAccuracy9":200,"IncreasedAttackSpeed1":500,"IncreasedAttackSpeed2":500,"IncreasedAttackSpeed3":500,"IncreasedAttackSpeed4":500,"LifeGainedFromEnemyDeath1":750,"LifeGainedFromEnemyDeath2":750,"LifeGainedFromEnemyDeath3":750,"LifeGainedFromEnemyDeath4":750,"LifeGainedFromEnemyDeath5":750,"LifeGainedFromEnemyDeath6":750,"LifeGainedFromEnemyDeath7":750,"LifeGainedFromEnemyDeath8":750,"ManaGainedFromEnemyDeath1":750,"ManaGainedFromEnemyDeath2":750,"ManaGainedFromEnemyDeath3":750,"ManaGainedFromEnemyDeath4":750,"ManaGainedFromEnemyDeath5":750,"ManaGainedFromEnemyDeath6":750,"ManaGainedFromEnemyDeath7":750,"ManaGainedFromEnemyDeath8":750,"ReducedLocalAttributeRequirements1":700,"ReducedLocalAttributeRequirements2":700,"ReducedLocalAttributeRequirements3":700,"ReducedLocalAttributeRequirements4":700,"ReducedLocalAttributeRequirements5":700},"Gloves_dex":{"CriticalStrikeChance4":500,"CriticalStrikeChance5":250},"Gloves_dex_int":{"CriticalStrikeChance4":500,"CriticalStrikeChance5":250},"Gloves_int":{"CriticalStrikeChance4":500,"CriticalStrikeChance5":250},"Gloves_str":{"CriticalStrikeChance1":250,"CriticalStrikeChance3":500},"Gloves_str_dex":{"ChaosResist4":250,"ChaosResist5":250,"CriticalStrikeChance1":250,"CriticalStrikeChance2":500,"GlobalMeleeSkillGemLevel2":250,"LifeGainedFromEnemyDeath6":750,"LifeGainedFromEnemyDeath7":750},"Gloves_str_dex_int":{"AddedColdDamage1":500,"AddedColdDamage2":500,"AddedColdDamage3":500,"AddedColdDamage4":500,"AddedColdDamage5":500,"AddedColdDamage6":500,"AddedColdDamage7":400,"AddedColdDamage8":300,"AddedColdDamage9":200,"AddedFireDamage1":500,"AddedFireDamage2":500,"AddedFireDamage3":500,"AddedFireDamage4":500,"AddedFireDamage5":500,"AddedFireDamage6":500,"AddedFireDamage7":400,"AddedFireDamage8":300,"AddedFireDamage9":200,"AddedLightningDamage1":500,"AddedLightningDamage2":500,"AddedLightningDamage3":500,"AddedLightningDamage4":500,"AddedLightningDamage5":500,"AddedLightningDamage6":500,"AddedLightningDamage7":400,"AddedLightningDamage8":300,"AddedLightningDamage9":200,"AddedPhysicalDamage7":800,"AddedPhysicalDamage8":600,"AddedPhysicalDamage9":400,"ArmourAppliesToElementalDamage1":500,"ArmourAppliesToElementalDamage2":500,"ArmourAppliesToElementalDamage3":500,"ArmourAppliesToElementalDamage4":500,"ArmourAppliesToElementalDamage5":500,"ChaosResist1":250,"ChaosResist2":250,"ChaosResist3":250,"ChaosResist4":250,"ChaosResist5":250,"ChaosResist6":250,"CriticalStrikeChance4":500,"CriticalStrikeChance5":250,"EnergyShieldRechargeRate4":500,"EvasionGrantsDeflection1":500,"EvasionGrantsDeflection2":500,"EvasionGrantsDeflection3":500,"EvasionGrantsDeflection4":500,"EvasionGrantsDeflection5":500,"GlobalMeleeSkillGemLevel1":500,"GlobalMeleeSkillGemLevel2":250,"IncreasedAccuracy1":800,"IncreasedAccuracy2":800,"IncreasedAccuracy3":800,"IncreasedAccuracy4":800,"IncreasedAccuracy5":800,"IncreasedAccuracy6":800,"IncreasedAccuracy7":800,"IncreasedAccuracy8":400,"IncreasedAccuracy9":200,"IncreasedAttackSpeed1":500,"IncreasedAttackSpeed2":500,"IncreasedAttackSpeed3":500,"IncreasedAttackSpeed4":500,"Intelligence1":500,"Intelligence2":500,"Intelligence3":500,"Intelligence4":500,"Intelligence5":500,"Intelligence6":500,"Intelligence7":500,"Intelligence8":500,"LifeGainedFromEnemyDeath1":750,"LifeGainedFromEnemyDeath2":750,"LifeGainedFromEnemyDeath3":750,"LifeGainedFromEnemyDeath4":750,"LifeGainedFromEnemyDeath5":750,"LifeGainedFromEnemyDeath6":750,"LifeGainedFromEnemyDeath7":750,"LifeGainedFromEnemyDeath8":750,"ManaGainedFromEnemyDeath1":750,"ManaGainedFromEnemyDeath2":750,"ManaGainedFromEnemyDeath3":750,"ManaGainedFromEnemyDeath4":750,"ManaGainedFromEnemyDeath5":750,"ManaGainedFromEnemyDeath6":750,"ManaGainedFromEnemyDeath7":750,"ManaGainedFromEnemyDeath8":750,"ReducedLocalAttributeRequirements1":700,"ReducedLocalAttributeRequirements2":700,"ReducedLocalAttributeRequirements3":700,"ReducedLocalAttributeRequirements4":700,"ReducedLocalAttributeRequirements5":700,"Strength1":500,"Strength2":500,"Strength3":500,"Strength4":500,"Strength5":500,"Strength6":500,"Strength7":500,"Strength8":500},"Gloves_str_int":{"ChaosResist4":250,"ChaosResist5":250,"CriticalStrikeChance2":250,"CriticalStrikeChance3":500},"Helmets":{"ChaosResist1":250,"ChaosResist2":250,"ChaosResist3":250,"ChaosResist4":250,"ChaosResist5":250,"ChaosResist6":250,"CriticalStrikeChance4":500,"CriticalStrikeChance5":250,"GlobalMinionSpellSkillGemLevel1":500,"GlobalMinionSpellSkillGemLevel2":250,"IncreasedAccuracy1":800,"IncreasedAccuracy2":800,"IncreasedAccuracy3":800,"IncreasedAccuracy4":800,"IncreasedAccuracy5":800,"IncreasedAccuracy6":800,"IncreasedAccuracy7":800,"IncreasedAccuracy8":400,"IncreasedAccuracy9":200,"ReducedLocalAttributeRequirements1":800,"ReducedLocalAttributeRequirements2":800,"ReducedLocalAttributeRequirements3":800,"ReducedLocalAttributeRequirements4":800,"ReducedLocalAttributeRequirements5":800},"Helmets_dex":{"ChaosResist4":250,"ChaosResist5":250,"ChaosResist6":250,"CriticalStrikeChance5":250,"GlobalMinionSpellSkillGemLevel1":500},"Helmets_dex_int":{"ChaosResist4":250,"ChaosResist5":250,"CriticalStrikeChance5":250},"Helmets_str":{"ChaosResist4":250,"ChaosResist5":250,"CriticalStrikeChance5":250},"Helmets_str_dex":{"ChaosResist4":250,"ChaosResist5":250,"CriticalStrikeChance5":250},"Helmets_str_dex_int":{"ArmourAppliesToElementalDamage1":500,"ArmourAppliesToElementalDamage2":500,"ArmourAppliesToElementalDamage3":500,"ArmourAppliesToElementalDamage4":500,"ArmourAppliesToElementalDamage5":500,"ChaosResist1":250,"ChaosResist2":250,"ChaosResist3":250,"ChaosResist4":250,"ChaosResist5":250,"ChaosResist6":250,"CriticalStrikeChance4":500,"CriticalStrikeChance5":250,"Dexterity1":500,"Dexterity2":500,"Dexterity3":500,"Dexterity4":500,"Dexterity5":500,"Dexterity6":500,"Dexterity7":500,"Dexterity8":500,"EnergyShieldRechargeRate4":500,"EvasionGrantsDeflection1":500,"EvasionGrantsDeflection2":500,"EvasionGrantsDeflection3":500,"EvasionGrantsDeflection4":500,"EvasionGrantsDeflection5":500,"GlobalMinionSpellSkillGemLevel1":500,"GlobalMinionSpellSkillGemLevel2":250,"IncreasedAccuracy1":800,"IncreasedAccuracy2":800,"IncreasedAccuracy3":800,"IncreasedAccuracy4":800,"IncreasedAccuracy5":800,"IncreasedAccuracy6":800,"IncreasedAccuracy7":800,"IncreasedAccuracy8":400,"IncreasedAccuracy9":200,"ReducedLocalAttributeRequirements1":800,"ReducedLocalAttributeRequirements2":800,"ReducedLocalAttributeRequirements3":800,"ReducedLocalAttributeRequirements4":800,"ReducedLocalAttributeRequirements5":800,"Strength1":500,"Strength2":500,"Strength3":500,"Strength4":500,"Strength5":500,"Strength6":500,"Strength7":500,"Strength8":500},"Helmets_str_int":{"ChaosResist4":250,"ChaosResist5":250,"CriticalStrikeChance5":250},"One_Hand_Axes":{"GlobalMeleeSkillGemLevelWeapon3":750,"GlobalMeleeSkillGemLevelWeapon4":500,"GlobalMeleeSkillGemLevelWeapon5":250,"LifeGainedFromEnemyDeath1":750,"LifeGainedFromEnemyDeath2":750,"LifeGainedFromEnemyDeath3":750,"LifeGainedFromEnemyDeath4":750,"LifeGainedFromEnemyDeath5":750,"LifeGainedFromEnemyDeath6":750,"LifeGainedFromEnemyDeath7":750,"LifeGainedFromEnemyDeath8":750,"LocalAddedColdDamage1":800,"LocalAddedColdDamage10__":80,"LocalAddedColdDamage2":800,"LocalAddedColdDamage3":800,"LocalAddedColdDamage4":800,"LocalAddedColdDamage5":800,"LocalAddedColdDamage6":800,"LocalAddedColdDamage7":480,"LocalAddedColdDamage8":320,"LocalAddedColdDamage9":200,"LocalAddedFireDamage1":1200,"LocalAddedFireDamage10_":120,"LocalAddedFireDamage2":1200,"LocalAddedFireDamage3":1200,"LocalAddedFireDamage4":1200,"LocalAddedFireDamage5":1200,"LocalAddedFireDamage6":1200,"LocalAddedFireDamage7":720,"LocalAddedFireDamage8":480,"LocalAddedFireDamage9":300,"LocalAddedLightningDamage1":800,"LocalAddedLightningDamage10":80,"LocalAddedLightningDamage2":800,"LocalAddedLightningDamage3":800,"LocalAddedLightningDamage4":800,"LocalAddedLightningDamage5":800,"LocalAddedLightningDamage6":800,"LocalAddedLightningDamage7":480,"LocalAddedLightningDamage8":320,"LocalAddedLightningDamage9":200,"LocalAddedPhysicalDamage6":600,"LocalAddedPhysicalDamage7":400,"LocalAddedPhysicalDamage8":200,"LocalAddedPhysicalDamage9":100,"LocalCriticalMultiplier4":500,"LocalCriticalMultiplier5":250,"LocalCriticalMultiplier6":125,"LocalIncreasedAccuracy1":800,"LocalIncreasedAccuracy2":800,"LocalIncreasedAccuracy3":800,"LocalIncreasedAccuracy4":800,"LocalIncreasedAccuracy5":800,"LocalIncreasedAccuracy6":600,"LocalIncreasedAccuracy7":600,"LocalIncreasedAccuracy8":300,"LocalIncreasedAccuracy9_":200,"LocalIncreasedAttackSpeed5":500,"LocalIncreasedAttackSpeed6":500,"LocalIncreasedAttackSpeed7":200,"LocalIncreasedAttackSpeed8":100,"LocalIncreasedPhysicalDamagePercent4":400,"LocalIncreasedPhysicalDamagePercent5":200,"LocalIncreasedPhysicalDamagePercent6":100,"LocalIncreasedPhysicalDamagePercent7":50,"LocalIncreasedPhysicalDamagePercent8":25,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating5":600,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating6":400,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating7":200,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating8":100,"ManaGainedFromEnemyDeath1":750,"ManaGainedFromEnemyDeath2":750,"ManaGainedFromEnemyDeath3":750,"ManaGainedFromEnemyDeath4":750,"ManaGainedFromEnemyDeath5":750,"ManaGainedFromEnemyDeath6":750,"ManaGainedFromEnemyDeath7":750,"ManaGainedFromEnemyDeath8":750,"WeaponElementalDamage1":500,"WeaponElementalDamage2":500,"WeaponElementalDamage3":500,"WeaponElementalDamage4":500,"WeaponElementalDamage5":500,"WeaponElementalDamage6_":500},"One_Hand_Maces":{"GlobalMeleeSkillGemLevelWeapon2":1000,"GlobalMeleeSkillGemLevelWeapon3":750,"GlobalMeleeSkillGemLevelWeapon4":500,"GlobalMeleeSkillGemLevelWeapon5":250},"One_Hand_Swords":{"Dexterity1":750,"Dexterity2":750,"Dexterity3":750,"Dexterity4":750,"Dexterity5":750,"Dexterity6":750,"Dexterity7":750,"Dexterity8":750,"GlobalMeleeSkillGemLevelWeapon3":750,"GlobalMeleeSkillGemLevelWeapon4":500,"GlobalMeleeSkillGemLevelWeapon5":250,"LifeGainedFromEnemyDeath1":750,"LifeGainedFromEnemyDeath2":750,"LifeGainedFromEnemyDeath3":750,"LifeGainedFromEnemyDeath4":750,"LifeGainedFromEnemyDeath5":750,"LifeGainedFromEnemyDeath6":750,"LifeGainedFromEnemyDeath7":750,"LifeGainedFromEnemyDeath8":750,"LocalAddedColdDamage1":800,"LocalAddedColdDamage10__":80,"LocalAddedColdDamage2":800,"LocalAddedColdDamage3":800,"LocalAddedColdDamage4":800,"LocalAddedColdDamage5":800,"LocalAddedColdDamage6":800,"LocalAddedColdDamage7":480,"LocalAddedColdDamage8":320,"LocalAddedColdDamage9":200,"LocalAddedFireDamage1":1200,"LocalAddedFireDamage10_":120,"LocalAddedFireDamage2":1200,"LocalAddedFireDamage3":1200,"LocalAddedFireDamage4":1200,"LocalAddedFireDamage5":1200,"LocalAddedFireDamage6":1200,"LocalAddedFireDamage7":720,"LocalAddedFireDamage8":480,"LocalAddedFireDamage9":300,"LocalAddedLightningDamage1":800,"LocalAddedLightningDamage10":80,"LocalAddedLightningDamage2":800,"LocalAddedLightningDamage3":800,"LocalAddedLightningDamage4":800,"LocalAddedLightningDamage5":800,"LocalAddedLightningDamage6":800,"LocalAddedLightningDamage7":480,"LocalAddedLightningDamage8":320,"LocalAddedLightningDamage9":200,"LocalAddedPhysicalDamage6":600,"LocalAddedPhysicalDamage7":400,"LocalAddedPhysicalDamage8":200,"LocalAddedPhysicalDamage9":100,"LocalCriticalMultiplier4":500,"LocalCriticalMultiplier5":250,"LocalCriticalMultiplier6":125,"LocalIncreasedAccuracy1":800,"LocalIncreasedAccuracy2":800,"LocalIncreasedAccuracy3":800,"LocalIncreasedAccuracy4":800,"LocalIncreasedAccuracy5":800,"LocalIncreasedAccuracy6":600,"LocalIncreasedAccuracy7":600,"LocalIncreasedAccuracy8":300,"LocalIncreasedAccuracy9_":200,"LocalIncreasedAttackSpeed5":500,"LocalIncreasedAttackSpeed6":500,"LocalIncreasedAttackSpeed7":200,"LocalIncreasedAttackSpeed8":100,"LocalIncreasedPhysicalDamagePercent4":400,"LocalIncreasedPhysicalDamagePercent5":200,"LocalIncreasedPhysicalDamagePercent6":100,"LocalIncreasedPhysicalDamagePercent7":50,"LocalIncreasedPhysicalDamagePercent8":25,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating5":600,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating6":400,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating7":200,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating8":100,"ManaGainedFromEnemyDeath1":750,"ManaGainedFromEnemyDeath2":750,"ManaGainedFromEnemyDeath3":750,"ManaGainedFromEnemyDeath4":750,"ManaGainedFromEnemyDeath5":750,"ManaGainedFromEnemyDeath6":750,"ManaGainedFromEnemyDeath7":750,"ManaGainedFromEnemyDeath8":750,"WeaponElementalDamage1":500,"WeaponElementalDamage2":500,"WeaponElementalDamage3":500,"WeaponElementalDamage4":500,"WeaponElementalDamage5":500,"WeaponElementalDamage6_":500},"Quarterstaves":{"GlobalMeleeSkillGemLevelTwoHandWeapon2":1000},"Rings":{"CastSpeedJewellery1":1250,"CastSpeedJewellery2":1250,"CastSpeedJewellery3":1250,"CastSpeedJewellery4":1250,"CastSpeedJewellery5":1250,"LifeRegeneration1":800,"LifeRegeneration2":800,"LifeRegeneration3":800,"LifeRegeneration4":800,"LifeRegeneration5":800,"LifeRegeneration6":800,"LifeRegeneration7":800},"Shields_str":{"ChaosResist4":250,"ChaosResist5":250},"Shields_str_dex":{"ChaosResist4":250,"ChaosResist5":250,"ChaosResist6":250},"Shields_str_int":{"ChaosResist4":250,"ChaosResist5":250,"ChaosResist6":250,"Intelligence2":500},"Spears":{"GlobalMeleeSkillGemLevelWeapon2":500,"GlobalMeleeSkillGemLevelWeapon3":375,"GlobalMeleeSkillGemLevelWeapon4":250,"GlobalMeleeSkillGemLevelWeapon5":125,"GlobalProjectileSkillGemLevelWeapon2":500,"GlobalProjectileSkillGemLevelWeapon3":375,"GlobalProjectileSkillGemLevelWeapon4":250,"GlobalProjectileSkillGemLevelWeapon5":125},"Talismans":{"GlobalMeleeSkillGemLevelTwoHandWeapon2":1000},"Traps":{"LifeGainedFromEnemyDeath1":750,"LifeGainedFromEnemyDeath2":750,"LifeGainedFromEnemyDeath3":750,"LifeGainedFromEnemyDeath4":750,"LifeGainedFromEnemyDeath5":750,"LifeGainedFromEnemyDeath6":750,"LifeGainedFromEnemyDeath7":750,"LifeGainedFromEnemyDeath8":750,"LocalAddedColdDamageTwoHand1":800,"LocalAddedColdDamageTwoHand10":80,"LocalAddedColdDamageTwoHand2":800,"LocalAddedColdDamageTwoHand3":800,"LocalAddedColdDamageTwoHand4":800,"LocalAddedColdDamageTwoHand5":800,"LocalAddedColdDamageTwoHand6":800,"LocalAddedColdDamageTwoHand7":480,"LocalAddedColdDamageTwoHand8":320,"LocalAddedColdDamageTwoHand9":200,"LocalAddedFireDamageTwoHand10":100,"LocalAddedFireDamageTwoHand7":600,"LocalAddedFireDamageTwoHand8_":400,"LocalAddedFireDamageTwoHand9":250,"LocalAddedLightningDamageTwoHand10":80,"LocalAddedLightningDamageTwoHand1_":800,"LocalAddedLightningDamageTwoHand2":800,"LocalAddedLightningDamageTwoHand3":800,"LocalAddedLightningDamageTwoHand4":800,"LocalAddedLightningDamageTwoHand5":800,"LocalAddedLightningDamageTwoHand6":800,"LocalAddedLightningDamageTwoHand7":480,"LocalAddedLightningDamageTwoHand8":400,"LocalAddedLightningDamageTwoHand9":200,"LocalAddedPhysicalDamageTwoHand6":600,"LocalAddedPhysicalDamageTwoHand7":400,"LocalAddedPhysicalDamageTwoHand8":200,"LocalAddedPhysicalDamageTwoHand9":100,"LocalCriticalMultiplier4":500,"LocalCriticalMultiplier5":250,"LocalCriticalMultiplier6":125,"LocalIncreasedAccuracy1":800,"LocalIncreasedAccuracy10":100,"LocalIncreasedAccuracy2":800,"LocalIncreasedAccuracy3":800,"LocalIncreasedAccuracy4":800,"LocalIncreasedAccuracy5":800,"LocalIncreasedAccuracy6":600,"LocalIncreasedAccuracy7":600,"LocalIncreasedAccuracy8":300,"LocalIncreasedAccuracy9_":200,"LocalIncreasedAttackSpeed5":500,"LocalIncreasedPhysicalDamagePercent4":400,"LocalIncreasedPhysicalDamagePercent5":200,"LocalIncreasedPhysicalDamagePercent6":100,"LocalIncreasedPhysicalDamagePercent7":50,"LocalIncreasedPhysicalDamagePercent8":25,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating5":600,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating6":400,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating7":200,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating8":100,"ManaGainedFromEnemyDeath1":750,"ManaGainedFromEnemyDeath2":750,"ManaGainedFromEnemyDeath3":750,"ManaGainedFromEnemyDeath4":750,"ManaGainedFromEnemyDeath5":750,"ManaGainedFromEnemyDeath6":750,"ManaGainedFromEnemyDeath7":750,"ManaGainedFromEnemyDeath8":750,"ReducedLocalAttributeRequirements1":800,"ReducedLocalAttributeRequirements2":800,"ReducedLocalAttributeRequirements3":800,"ReducedLocalAttributeRequirements4":800,"ReducedLocalAttributeRequirements5":800,"WeaponElementalDamageOnTwohandWeapon1":500,"WeaponElementalDamageOnTwohandWeapon2____":500,"WeaponElementalDamageOnTwohandWeapon3":500,"WeaponElementalDamageOnTwohandWeapon4":500,"WeaponElementalDamageOnTwohandWeapon5":500,"WeaponElementalDamageOnTwohandWeapon6":500},"Two_Hand_Axes":{"LifeGainedFromEnemyDeath1":750,"LifeGainedFromEnemyDeath2":750,"LifeGainedFromEnemyDeath3":750,"LifeGainedFromEnemyDeath4":750,"LifeGainedFromEnemyDeath5":750,"LifeGainedFromEnemyDeath6":750,"LifeGainedFromEnemyDeath7":750,"LifeGainedFromEnemyDeath8":750,"LocalAddedColdDamageTwoHand1":800,"LocalAddedColdDamageTwoHand10":80,"LocalAddedColdDamageTwoHand2":800,"LocalAddedColdDamageTwoHand3":800,"LocalAddedColdDamageTwoHand4":800,"LocalAddedColdDamageTwoHand5":800,"LocalAddedColdDamageTwoHand6":800,"LocalAddedColdDamageTwoHand7":480,"LocalAddedColdDamageTwoHand8":320,"LocalAddedColdDamageTwoHand9":200,"LocalAddedFireDamageTwoHand1":1200,"LocalAddedFireDamageTwoHand10":120,"LocalAddedFireDamageTwoHand2":1200,"LocalAddedFireDamageTwoHand3":1200,"LocalAddedFireDamageTwoHand4":1200,"LocalAddedFireDamageTwoHand5":1200,"LocalAddedFireDamageTwoHand6":1200,"LocalAddedFireDamageTwoHand7":720,"LocalAddedFireDamageTwoHand8_":480,"LocalAddedFireDamageTwoHand9":300,"LocalAddedLightningDamageTwoHand10":80,"LocalAddedLightningDamageTwoHand1_":800,"LocalAddedLightningDamageTwoHand2":800,"LocalAddedLightningDamageTwoHand3":800,"LocalAddedLightningDamageTwoHand4":800,"LocalAddedLightningDamageTwoHand5":800,"LocalAddedLightningDamageTwoHand6":800,"LocalAddedLightningDamageTwoHand7":480,"LocalAddedLightningDamageTwoHand8":320,"LocalAddedLightningDamageTwoHand9":200,"LocalAddedPhysicalDamageTwoHand6":600,"LocalAddedPhysicalDamageTwoHand7":400,"LocalAddedPhysicalDamageTwoHand8":200,"LocalAddedPhysicalDamageTwoHand9":100,"LocalCriticalMultiplier4":500,"LocalCriticalMultiplier5":250,"LocalCriticalMultiplier6":125,"LocalIncreasedAccuracy1":800,"LocalIncreasedAccuracy2":800,"LocalIncreasedAccuracy3":800,"LocalIncreasedAccuracy4":800,"LocalIncreasedAccuracy5":800,"LocalIncreasedAccuracy6":600,"LocalIncreasedAccuracy7":600,"LocalIncreasedAccuracy8":300,"LocalIncreasedAccuracy9_":200,"LocalIncreasedAttackSpeed5":500,"LocalIncreasedAttackSpeed6":500,"LocalIncreasedAttackSpeed7":200,"LocalIncreasedAttackSpeed8":100,"LocalIncreasedPhysicalDamagePercent4":400,"LocalIncreasedPhysicalDamagePercent5":200,"LocalIncreasedPhysicalDamagePercent6":100,"LocalIncreasedPhysicalDamagePercent7":50,"LocalIncreasedPhysicalDamagePercent8":25,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating5":600,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating6":400,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating7":200,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating8":100,"ManaGainedFromEnemyDeath1":750,"ManaGainedFromEnemyDeath2":750,"ManaGainedFromEnemyDeath3":750,"ManaGainedFromEnemyDeath4":750,"ManaGainedFromEnemyDeath5":750,"ManaGainedFromEnemyDeath6":750,"ManaGainedFromEnemyDeath7":750,"ManaGainedFromEnemyDeath8":750,"WeaponElementalDamageOnTwohandWeapon1":500,"WeaponElementalDamageOnTwohandWeapon2____":500,"WeaponElementalDamageOnTwohandWeapon3":500,"WeaponElementalDamageOnTwohandWeapon4":500,"WeaponElementalDamageOnTwohandWeapon5":500,"WeaponElementalDamageOnTwohandWeapon6":500},"Two_Hand_Maces":{"GlobalMeleeSkillGemLevelTwoHandWeapon2":1000},"Two_Hand_Swords":{"Dexterity1":750,"Dexterity2":750,"Dexterity3":750,"Dexterity4":750,"Dexterity5":750,"Dexterity6":750,"Dexterity7":750,"Dexterity8":750,"LifeGainedFromEnemyDeath1":750,"LifeGainedFromEnemyDeath2":750,"LifeGainedFromEnemyDeath3":750,"LifeGainedFromEnemyDeath4":750,"LifeGainedFromEnemyDeath5":750,"LifeGainedFromEnemyDeath6":750,"LifeGainedFromEnemyDeath7":750,"LifeGainedFromEnemyDeath8":750,"LocalAddedColdDamageTwoHand1":800,"LocalAddedColdDamageTwoHand10":80,"LocalAddedColdDamageTwoHand2":800,"LocalAddedColdDamageTwoHand3":800,"LocalAddedColdDamageTwoHand4":800,"LocalAddedColdDamageTwoHand5":800,"LocalAddedColdDamageTwoHand6":800,"LocalAddedColdDamageTwoHand7":480,"LocalAddedColdDamageTwoHand8":320,"LocalAddedColdDamageTwoHand9":200,"LocalAddedFireDamageTwoHand1":1200,"LocalAddedFireDamageTwoHand10":120,"LocalAddedFireDamageTwoHand2":1200,"LocalAddedFireDamageTwoHand3":1200,"LocalAddedFireDamageTwoHand4":1200,"LocalAddedFireDamageTwoHand5":1200,"LocalAddedFireDamageTwoHand6":1200,"LocalAddedFireDamageTwoHand7":720,"LocalAddedFireDamageTwoHand8_":480,"LocalAddedFireDamageTwoHand9":300,"LocalAddedLightningDamageTwoHand10":80,"LocalAddedLightningDamageTwoHand1_":800,"LocalAddedLightningDamageTwoHand2":800,"LocalAddedLightningDamageTwoHand3":800,"LocalAddedLightningDamageTwoHand4":800,"LocalAddedLightningDamageTwoHand5":800,"LocalAddedLightningDamageTwoHand6":800,"LocalAddedLightningDamageTwoHand7":480,"LocalAddedLightningDamageTwoHand8":320,"LocalAddedLightningDamageTwoHand9":200,"LocalAddedPhysicalDamageTwoHand6":600,"LocalAddedPhysicalDamageTwoHand7":400,"LocalAddedPhysicalDamageTwoHand8":200,"LocalAddedPhysicalDamageTwoHand9":100,"LocalCriticalMultiplier4":500,"LocalCriticalMultiplier5":250,"LocalCriticalMultiplier6":125,"LocalIncreasedAccuracy1":800,"LocalIncreasedAccuracy2":800,"LocalIncreasedAccuracy3":800,"LocalIncreasedAccuracy4":800,"LocalIncreasedAccuracy5":800,"LocalIncreasedAccuracy6":600,"LocalIncreasedAccuracy7":600,"LocalIncreasedAccuracy8":300,"LocalIncreasedAccuracy9_":200,"LocalIncreasedAttackSpeed5":500,"LocalIncreasedAttackSpeed6":500,"LocalIncreasedAttackSpeed7":200,"LocalIncreasedAttackSpeed8":100,"LocalIncreasedPhysicalDamagePercent4":400,"LocalIncreasedPhysicalDamagePercent5":200,"LocalIncreasedPhysicalDamagePercent6":100,"LocalIncreasedPhysicalDamagePercent7":50,"LocalIncreasedPhysicalDamagePercent8":25,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating5":600,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating6":400,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating7":200,"LocalIncreasedPhysicalDamagePercentAndAccuracyRating8":100,"ManaGainedFromEnemyDeath1":750,"ManaGainedFromEnemyDeath2":750,"ManaGainedFromEnemyDeath3":750,"ManaGainedFromEnemyDeath4":750,"ManaGainedFromEnemyDeath5":750,"ManaGainedFromEnemyDeath6":750,"ManaGainedFromEnemyDeath7":750,"ManaGainedFromEnemyDeath8":750,"WeaponElementalDamageOnTwohandWeapon1":500,"WeaponElementalDamageOnTwohandWeapon2____":500,"WeaponElementalDamageOnTwohandWeapon3":500,"WeaponElementalDamageOnTwohandWeapon4":500,"WeaponElementalDamageOnTwohandWeapon5":500,"WeaponElementalDamageOnTwohandWeapon6":500},"all":{"AdditionalAmmo1":250,"AdditionalAmmo2":125,"AdditionalArrowChanceQuiver1":500,"AdditionalArrowChanceQuiver2":250,"AdditionalFissure1":500,"AftershockChance1":500,"AftershockChance2":500,"ArmourBreak1":500,"ArmourBreak2":500,"BeltFlaskChargeGeneration1":800,"BeltFlaskChargeGeneration2":800,"BeltFlaskChargeGeneration3":800,"BeltFlaskChargeGeneration4":800,"BeltFlaskChargeGeneration5":800,"ChanceForAdditionalEndurance1":500,"ChanceForAdditionalFrenzy1":500,"ChanceForAdditionalPower1":500,"ChaosDamagePercent1":750,"ChaosDamagePercent2":750,"ChaosDamagePercent3":750,"ChaosDamagePercent4":750,"ChaosDamagePercent5":750,"ChaosDamagePercent6":750,"ColdDamagePercent1":750,"ColdDamagePercent2":750,"ColdDamagePercent3":750,"ColdDamagePercent4":750,"ColdDamagePercent5":750,"ColdDamagePercent6":750,"CurseMagnitude1":500,"CurseMagnitude2":500,"DamagingAilmentMagnitude1":500,"DamagingAilmentMagnitude2":500,"DecayGain1":500,"DecayGain2":500,"DruidShapeshiftEffect1":500,"DruidShapeshiftEffect2":500,"ExposureEffect1":500,"ExposureEffect2":500,"FireDamagePercent1":750,"FireDamagePercent2":750,"FireDamagePercent3":750,"FireDamagePercent4":750,"FireDamagePercent5":750,"FireDamagePercent6":750,"GlobalChaosSpellGemsLevelTwoHandWeaponPrefix2":750,"GlobalChaosSpellGemsLevelTwoHandWeaponPrefix3":500,"GlobalChaosSpellGemsLevelTwoHandWeaponPrefix4":250,"GlobalChaosSpellGemsLevelTwoHandWeaponPrefix5":100,"GlobalChaosSpellGemsLevelWeaponPrefix2":750,"GlobalChaosSpellGemsLevelWeaponPrefix3":500,"GlobalChaosSpellGemsLevelWeaponPrefix4":250,"GlobalColdSpellGemsLevelTwoHandWeaponPrefix2":750,"GlobalColdSpellGemsLevelTwoHandWeaponPrefix3":500,"GlobalColdSpellGemsLevelTwoHandWeaponPrefix4":250,"GlobalColdSpellGemsLevelTwoHandWeaponPrefix5":100,"GlobalColdSpellGemsLevelWeaponPrefix2":750,"GlobalColdSpellGemsLevelWeaponPrefix3":500,"GlobalColdSpellGemsLevelWeaponPrefix4":250,"GlobalFireSpellGemsLevelTwoHandWeaponPrefix2":750,"GlobalFireSpellGemsLevelTwoHandWeaponPrefix3":500,"GlobalFireSpellGemsLevelTwoHandWeaponPrefix4":250,"GlobalFireSpellGemsLevelTwoHandWeaponPrefix5":100,"GlobalFireSpellGemsLevelWeaponPrefix2":750,"GlobalFireSpellGemsLevelWeaponPrefix3":500,"GlobalFireSpellGemsLevelWeaponPrefix4":250,"GlobalLightningSpellGemsLevelTwoHandWeaponPrefix2":750,"GlobalLightningSpellGemsLevelTwoHandWeaponPrefix3":500,"GlobalLightningSpellGemsLevelTwoHandWeaponPrefix4":250,"GlobalLightningSpellGemsLevelTwoHandWeaponPrefix5":100,"GlobalLightningSpellGemsLevelWeaponPrefix2":750,"GlobalLightningSpellGemsLevelWeaponPrefix3":500,"GlobalLightningSpellGemsLevelWeaponPrefix4":250,"GlobalMeleeSkillGemLevelTwoHandWeapon3":750,"GlobalMeleeSkillGemLevelTwoHandWeapon4":500,"GlobalMeleeSkillGemLevelTwoHandWeapon5":250,"GlobalMinionSpellSkillGemLevelWeaponPrefix2":750,"GlobalMinionSpellSkillGemLevelWeaponPrefix3":500,"GlobalMinionSpellSkillGemLevelWeaponPrefix4":250,"GlobalPhysicalSpellGemsLevelTwoHandWeaponPrefix2":750,"GlobalPhysicalSpellGemsLevelTwoHandWeaponPrefix3":500,"GlobalPhysicalSpellGemsLevelTwoHandWeaponPrefix4":250,"GlobalPhysicalSpellGemsLevelTwoHandWeaponPrefix5":100,"GlobalPhysicalSpellGemsLevelWeaponPrefix2":750,"GlobalPhysicalSpellGemsLevelWeaponPrefix3":500,"GlobalPhysicalSpellGemsLevelWeaponPrefix4":250,"GlobalProjectileSkillGemLevelTwoHandWeapon2":1000,"GlobalProjectileSkillGemLevelTwoHandWeapon3":750,"GlobalProjectileSkillGemLevelTwoHandWeapon4":500,"GlobalProjectileSkillGemLevelTwoHandWeapon5":250,"GlobalSpellGemsLevelFociPrefix1":500,"GlobalSpellGemsLevelTwoHandWeaponPrefix1":200,"GlobalSpellGemsLevelTwoHandWeaponPrefix2":150,"GlobalSpellGemsLevelTwoHandWeaponPrefix3":100,"GlobalSpellGemsLevelTwoHandWeaponPrefix4":50,"GlobalSpellGemsLevelWeaponPrefix1":200,"GlobalSpellGemsLevelWeaponPrefix2":150,"GlobalSpellGemsLevelWeaponPrefix3":100,"GlobalTrapSkillGemLevel1":500,"GlobalTrapSkillGemLevel2":250,"GlobalTrapSkillGemLevel3":100,"GloryOnKill1":500,"GloryOnKill2":500,"GrenadeSkillAdditionalCooldownUse1":500,"GrenadeSkillAdditionalCooldownUse2":500,"JewelAccuracy":100,"JewelAdditionalMaximumImpale":100,"JewelAilmentChance":100,"JewelAilmentEffect":100,"JewelAilmentThreshold":100,"JewelAilmentThresholdfromEnergyShield":100,"JewelAmbushDamage":100,"JewelAreaofEffect":100,"JewelArmour":100,"JewelArmourBreak":100,"JewelArmourBreakDuration":100,"JewelAttackDamage":100,"JewelAttackSpeed":100,"JewelBannerArea":100,"JewelBannerDuration":100,"JewelBannerValourGained":100,"JewelBleedingDuration":100,"JewelBleedingEffect":100,"JewelBlindEffect":100,"JewelBlock":100,"JewelBowAccuracyRating":100,"JewelBowDamage":100,"JewelCastSpeed":100,"JewelChainFromTerrain":100,"JewelChaosDamage":100,"JewelCharmChargesGained":100,"JewelCharmDamageWhileUsing":100,"JewelCharmDuration":100,"JewelChillDuration":100,"JewelColdDamage":100,"JewelColdPenetration":100,"JewelCompanionDamage":100,"JewelCompanionLife":100,"JewelCooldownSpeed":100,"JewelCorpses":100,"JewelCriticalAilmentEffect":100,"JewelCriticalDamage":100,"JewelCrossbowDamage":100,"JewelCrossbowReloadSpeed":100,"JewelCurseArea":100,"JewelCurseDelay":100,"JewelCurseDuration":100,"JewelCurseEffect":100,"JewelDaggerDamage":100,"JewelDamageVsRareOrUnique":100,"JewelDamagefromMana":100,"JewelDamagevsArmourBrokenEnemies":100,"JewelDamagingAilmentDuration":100,"JewelDebuffExpiry":100,"JewelElementalAilmentDuration":100,"JewelElementalDamage":100,"JewelEmpoweredAttackDamage":100,"JewelEnergy":100,"JewelEnergyShield":100,"JewelEnergyShieldDelay":100,"JewelEvasion":100,"JewelFasterAilments":100,"JewelFireDamage":100,"JewelFirePenetration":100,"JewelFlaskChargesGained":100,"JewelFlaskDuration":100,"JewelFocusEnergyShield":100,"JewelForkingProjectiles":100,"JewelFragmentDamage":100,"JewelFreezeAmount":100,"JewelFreezeThreshold":100,"JewelHazardDamage":100,"JewelHazardRearmChance":100,"JewelHeraldDamage":100,"JewelIgniteChance":100,"JewelIgniteEffect":100,"JewelImpaleMagnitude":100,"JewelImpaleSurpassingExtract":100,"JewelIncreasedDuration":100,"JewelKnockback":100,"JewelLifeCost":100,"JewelLifeFlaskChargeGen":100,"JewelLifeFlaskRecovery":100,"JewelLifeLeech":100,"JewelLifeRecoup":100,"JewelLifeRegeneration":100,"JewelLifeonKill":100,"JewelLightningDamage":100,"JewelLightningPenetration":100,"JewelMaceDamage":100,"JewelMaceStun":100,"JewelManaFlaskChargeGen":100,"JewelManaFlaskRecovery":100,"JewelManaLeech":100,"JewelManaRegeneration":100,"JewelManaonKill":100,"JewelMarkCastSpeed":100,"JewelMarkDuration":100,"JewelMarkEffect":100,"JewelMaximumColdResistance":100,"JewelMaximumFireResistance":100,"JewelMaximumLightningResistance":100,"JewelMaximumRage":100,"JewelMeleeDamage":100,"JewelMeleeDamageIfProjectileHitRecently":100,"JewelMinionArea":100,"JewelMinionAttackandCastSpeed":100,"JewelMinionChaosResistance":100,"JewelMinionCriticalMultiplier":100,"JewelMinionDamage":100,"JewelMinionLife":100,"JewelMinionPhysicalDamageReduction":100,"JewelMinionResistances":100,"JewelMovementSpeed":100,"JewelOfferingDuration":100,"JewelOfferingLife":100,"JewelParriedDebuffDuration":100,"JewelParryDamage":100,"JewelPhysicalDamage":100,"JewelPiercingProjectiles":100,"JewelPinBuildup":100,"JewelPlantDamage":100,"JewelPoisonDamage":100,"JewelPoisonDuration":100,"JewelPresenceRadius":100,"JewelProjectileDamage":100,"JewelProjectileDamageIfMeleeHitRecently":100,"JewelProjectileSpeed":100,"JewelQuarterstaffDamage":100,"JewelQuarterstaffFreezeBuildup":100,"JewelQuiverEffect":100,"JewelRageonHit":100,"JewelRagewhenHit":100,"JewelSanddiskArea":100,"JewelSanddiskTravelDistance":100,"JewelShadeDuration":100,"JewelShadeLife":100,"JewelShapeshiftDamage":100,"JewelShieldDefences":100,"JewelShockChance":100,"JewelShockDuration":100,"JewelShockEffect":100,"JewelSlowEffectOnSelf":100,"JewelSpearDamage":100,"JewelSpellDamage":100,"JewelStunBuildup":100,"JewelStunThreshold":100,"JewelStunThresholdDuringParry":100,"JewelStunThresholdIfNotStunnedRecently":100,"JewelStunThresholdfromEnergyShield":100,"JewelSurpassingFissure":100,"JewelSwordDamage":100,"JewelThorns":100,"JewelTotemDamage":100,"JewelTotemLife":100,"JewelTotemPlacementSpeed":100,"JewelTrapCooldownRecovery":100,"JewelTrapDamage":100,"JewelTriggeredSpellDamage":100,"JewelWarcryCooldown":100,"JewelWarcryDamage":100,"JewelWarcrySpeed":100,"JewelWitheredEffect":100,"LightningDamagePercent1":750,"LightningDamagePercent2":750,"LightningDamagePercent3":750,"LightningDamagePercent4":750,"LightningDamagePercent5":750,"LightningDamagePercent6":750,"LocalIncreasedCriticalStrikeChance4":500,"LocalIncreasedCriticalStrikeChance5":250,"LocalIncreasedCriticalStrikeChance6":125,"MaximumInfusions1":500,"MaximumInfusions2":500,"MaximumRage1":500,"MaximumRage2":500,"MaximumRageTwoHand1":500,"MaximumRageTwoHand2":500,"MoreSpellDamageAndManaOnTwoHandWeapon4":600,"MoreSpellDamageAndManaOnTwoHandWeapon5":400,"MoreSpellDamageAndManaOnTwoHandWeapon6":200,"MoreSpellDamageAndManaOnTwoHandWeapon7":100,"MoreSpellDamageAndManaOnWeapon4":600,"MoreSpellDamageAndManaOnWeapon5":400,"MoreSpellDamageAndManaOnWeapon6":200,"MoreSpellDamageAndManaOnWeapon7":100,"MoreSpellDamageOnFocus4":600,"MoreSpellDamageOnFocus5":400,"MoreSpellDamageOnTwoHandWeapon4":600,"MoreSpellDamageOnTwoHandWeapon5":400,"MoreSpellDamageOnTwoHandWeapon6":200,"MoreSpellDamageOnTwoHandWeapon7":100,"MoreSpellDamageOnTwoHandWeapon8":50,"MoreSpellDamageOnWeapon4":600,"MoreSpellDamageOnWeapon5":400,"MoreSpellDamageOnWeapon6":200,"MoreSpellDamageOnWeapon7":100,"MoreSpellDamageOnWeapon8":50,"ReducedMovementSpeedPenalty1":500,"SpellChanceForTwoAdditionalProjectiles1":500,"SpellChanceForTwoAdditionalProjectiles2":500,"WarcryEmpowerments1":500,"WitherEffect1":500,"WitherEffect2":500}};
  const WEIGHT_GUESS = {"Body_Armours_str_dex_int":["LocalIncreasedArmourAndEvasionAndEnergyShield1","LocalIncreasedArmourAndEvasionAndEnergyShield2","LocalIncreasedArmourAndEvasionAndEnergyShield3","LocalIncreasedArmourAndEvasionAndEnergyShield4","LocalIncreasedArmourAndEvasionAndEnergyShield5","LocalIncreasedArmourAndEvasionAndEnergyShield6","LocalIncreasedArmourAndEvasionAndEnergyShield7","LocalIncreasedArmourAndEvasionAndEnergyShield8"],"Boots_str_dex_int":["LocalIncreasedArmourAndEvasionAndEnergyShield1","LocalIncreasedArmourAndEvasionAndEnergyShield2","LocalIncreasedArmourAndEvasionAndEnergyShield3","LocalIncreasedArmourAndEvasionAndEnergyShield4","LocalIncreasedArmourAndEvasionAndEnergyShield5","LocalIncreasedArmourAndEvasionAndEnergyShield6","LocalIncreasedArmourAndEvasionAndEnergyShield7","LocalIncreasedArmourAndEvasionAndEnergyShield8"],"Crossbows":["GrenadeSkillAdditionalCooldownUse3","GrenadeSkillAdditionalProjectile1","GrenadeSkillAdditionalProjectile2","GrenadeSkillCooldownRecovery1","GrenadeSkillCooldownRecovery2","GrenadeSkillCooldownRecovery3","GrenadeSkillCooldownRecovery4","GrenadeSkillCooldownRecovery5","GrenadeSkillCooldownRecovery6"],"Daggers":["MaximumDarkness1","MaximumDarkness2","MaximumShades1"],"Gloves_str_dex_int":["LocalIncreasedArmourAndEvasionAndEnergyShield1","LocalIncreasedArmourAndEvasionAndEnergyShield2","LocalIncreasedArmourAndEvasionAndEnergyShield3","LocalIncreasedArmourAndEvasionAndEnergyShield4","LocalIncreasedArmourAndEvasionAndEnergyShield5","LocalIncreasedArmourAndEvasionAndEnergyShield6","LocalIncreasedArmourAndEvasionAndEnergyShield7","LocalIncreasedArmourAndEvasionAndEnergyShield8"],"Helmets_str_dex_int":["LocalIncreasedArmourAndEvasionAndEnergyShield1","LocalIncreasedArmourAndEvasionAndEnergyShield2","LocalIncreasedArmourAndEvasionAndEnergyShield3","LocalIncreasedArmourAndEvasionAndEnergyShield4","LocalIncreasedArmourAndEvasionAndEnergyShield5","LocalIncreasedArmourAndEvasionAndEnergyShield6","LocalIncreasedArmourAndEvasionAndEnergyShield7","LocalIncreasedArmourAndEvasionAndEnergyShield8"],"Sceptres":["PuppetMasterChance1","PuppetMasterChance2"],"Time-Lost_Diamond":1,"Time-Lost_Emerald":1,"Time-Lost_Ruby":1,"Time-Lost_Sapphire":1,"Traps":["GlobalTrapSkillGemLevelWeapon2","GlobalTrapSkillGemLevelWeapon3","GlobalTrapSkillGemLevelWeapon4","GlobalTrapSkillGemLevelWeapon5","TrapCooldownRecoveryWeapon1","TrapCooldownRecoveryWeapon2","TrapCooldownRecoveryWeapon3","TrapGlobalLimit1","TrapGlobalLimit2"]};
  const WEIGHT_SIMILAR = ["Body_Armours","Body_Armours_str_dex_int","Boots","Boots_str_dex_int","Claws","Daggers","Diamond","Flails","Gloves","Gloves_str_dex_int","Helmets","Helmets_str_dex_int","One_Hand_Axes","One_Hand_Swords","Traps","Two_Hand_Axes","Two_Hand_Swords"];
  /* Catalysts: which mod groups each one's quality favours (poe2brain's mod tags). Quality per use is 5% on a normal item, 2% on a
     magic one and 1% on a rare one, up to 20%. */
  const CATALYSTS = {"jewellery":{"Flesh Catalyst":["DamageTakenGainedAsLife","IncreasedLife","LifeGainedFromEnemyDeath","LifeLeech","LifeRegeneration","MaximumLifeIncreasePercent","PercentDamageGoesToMana"],"Neural Catalyst":["IncreasedMana","LightRadiusAndManaRegeneration","ManaGainedFromEnemyDeath","ManaLeech","ManaRegeneration","MaximumManaIncreasePercent","PercentDamageGoesToMana"],"Carapace Catalyst":["EnergyShieldPercent","EvasionRatingPercent","IncreasedEnergyShield","IncreasedEvasionRating","IncreasedPhysicalDamageReductionRatingPercent"],"Adaptive Catalyst":["AllAttributes","Dexterity","Intelligence","Strength"],"Reaver Catalyst":["ColdDamage","FireDamage","IncreaseSocketedGemLevel","IncreasedAccuracy","LifeLeech","LightningDamage","ManaLeech","PhysicalDamage"],"Sibilant Catalyst":["IncreaseSocketedGemLevel","IncreasedCastSpeed","SpellDamage"],"Skittering Catalyst":["IncreasedCastSpeed"],"Necrotic Catalyst":["IncreaseSocketedGemLevel"],"Xoph's Catalyst":["AllResistances","FireDamage","FireDamagePercentage","FireResistance"],"Tul's Catalyst":["AllResistances","ColdDamage","ColdDamagePercentage","ColdResistance"],"Esh's Catalyst":["AllResistances","LightningDamage","LightningDamagePercentage","LightningResistance"],"Uul-Netol's Catalyst":["LifeLeech","ManaLeech","PhysicalDamage"],"Chayula's Catalyst":["ChaosResistance","IncreasedChaosDamage"]},"jewel":{"Refined Flesh Catalyst":["CompanionLife","DamageRemovedFromManaBeforeLife","DamageTakenGainedAsLife","FlaskLifeRecovery","IncreasedTotemLife","LifeCost","LifeLeech","LifeRegenerationRate","MaximumLifeOnKillPercent","MinionLife","OfferingLife","ShadeLife"],"Refined Neural Catalyst":["DamageRemovedFromManaBeforeLife","FlaskManaRecovery","ManaGainedOnKillPercentage","ManaLeechAmount","ManaRegeneration"],"Refined Carapace Catalyst":["EnergyShieldDelay","EnergyShieldPercent","EvasionRatingPercent","FocusEnergyShield","IncreasedPhysicalDamageReductionRatingPercent","ShieldArmourIncrease"],"Refined Reaver Catalyst":["AttackDamage","BleedDuration","BleedingDamage","CrossbowDamage","CrossbowReloadSpeed","ExertedAttackDamage","IncreasedAccuracyPercent","IncreasedAttackSpeed","MaceStun","MeleeDamage","MeleeDamageIfProjectileHitRecently","MinionAttackSpeedAndCastSpeed","ProjectileDamageIfMeleeHitRecently","RageOnHit","SpearDamage","SpecificWeaponAccuracy","SpecificWeaponDamage"],"Refined Sibilant Catalyst":["BaseCurseDuration","CurseAreaOfEffect","CurseDelay","CurseEffectiveness","DamageWithTriggeredSpells","IncreasedCastSpeed","MinionAttackSpeedAndCastSpeed","WeaponCasterDamagePrefix"],"Refined Skittering Catalyst":["CrossbowReloadSpeed","CurseCastSpeed","IncreasedAttackSpeed","IncreasedCastSpeed","MinionAttackSpeedAndCastSpeed","MovementVelocity","ProjectileSpeed","SummonTotemCastSpeed","WarcrySpeed"],"Refined Necrotic Catalyst":["CompanionDamage","CompanionLife","MinionAreaOfEffect","MinionAttackSpeedAndCastSpeed","MinionChaosResistance","MinionCriticalStrikeMultiplier","MinionDamage","MinionElementalResistances","MinionLife","MinionPhysicalDamageReduction","OfferingDuration","OfferingLife"],"Refined Xoph's Catalyst":["ElementalAilmentDuration","ElementalDamagePercent","FireDamagePercentage","FireResistancePenetration","IgniteChanceIncrease","IgniteEffect","MaximumFireResist","MinionElementalResistances","SurpassingChanceFissure"],"Refined Tul's Catalyst":["ColdDamagePercentage","ColdResistancePenetration","ElementalAilmentDuration","ElementalDamagePercent","FreezeDamageIncrease","FreezeThreshold","IncreasedChillDuration","MaximumColdResist","MinionElementalResistances","QuarterstaffFreezeBuildup"],"Refined Esh's Catalyst":["ElementalAilmentDuration","ElementalDamagePercent","LightningDamagePercentage","LightningResistancePenetration","MaximumLightningResistance","MinionElementalResistances","ShockChanceIncrease","ShockDuration","ShockEffect"],"Refined Uul-Netol's Catalyst":["AdditionalMaximumImpale","BleedDuration","BleedingDamage","ImpaleEffect","ImpaleSurpassingChanceExtraction","MinionPhysicalDamageReduction","PhysicalDamagePercent","SanddiskArea","SanddiskTravelDistance","SurpassingChanceFissure"],"Refined Chayula's Catalyst":["IncreasedChaosDamage","MinionChaosResistance","PoisonDuration","WitheredEffect"]}};
  const CAT_OMEN = 'Omen of Catalysing Exaltation', DBL_OMEN = 'Omen of Greater Exaltation';
  const BASE_IMPLICITS = {"(10-12)% increased Spirit":"Anima Quarterstaff|Pious Quarterstaff","(10-15)% reduced Elemental Ailment Duration on you":"Austere Garb|Runeforged Austere Garb","(10-20)% increased Effect of your Mark Skills":"Condemned Talisman","(10-20)% increased Parried Debuff Magnitude":"Cursed Blade","(11-23)% increased Chaos Damage":"Oneiric Ring","(12-20)% increased Rarity of Items found":"Gold Amulet","(15-10)% reduced Charm Charges used":"Ornate Belt","(15-10)% reduced Flask Charges used":"Mail Belt","(15-10)% reduced Movement Speed Penalty from using Skills while moving":"Alloy Crossbow|Intricate Crossbow","(15-20)% chance to Sunder Fully Broken Armour on hit":"Morning Star","(15-20)% chance to double Projectiles of Merging Skills":"Esoteric Crossbow|Extravagant Crossbow","(15-20)% increased Area of Effect for Attacks":"Montante","(15-20)% increased Charm Effect Duration":"Long Belt","(15-20)% increased Cooldown Recovery Rate":"Lamellar Mail|Runeforged Lamellar Mail|Runemastered Lamellar Mail","(15-20)% increased Effect of your Mark Skills":"Runeforged Strider Vest|Strider Vest","(15-20)% increased Rarity of Items found":"Treasured Blade","(15-20)% of Blood Loss on enemies Leeched as Life on Killing Blow":"Bladed Spear","(15-25)% chance to Blind Enemies on hit":"Edged Claw","(15-25)% chance to Maim on Hit":"Coursing Spear|Hunting Spear|Runeforged Hunting Spear|Stalking Spear","(15-25)% chance to inflict Bleeding on Hit":"Jagged Greataxe","(15-25)% increased Cooldown Recovery Rate":"Construct Crossbow|Desolate Crossbow","(15-25)% increased Magnitude of Poison you inflict":"Toxic Quiver","(15-25)% of Skill Mana Costs Converted to Life Costs":"Scarlet Pendant","(2-4) Life Regeneration per second":"Crimson Amulet","(20-25)% Surpassing chance for Empowered Slams to cause an Aftershock":"Crown Mace|Plated Mace|Runeforged Marching Mace","(20-25)% increased Energy Shield Recharge Rate":"Runeforged Sacramental Robe|Sacramental Robe","(20-30)% increased Accuracy Rating":"Two-Point Quiver","(20-30)% increased Area of Effect for Attacks":"Runeforged Wooden Club|Runemastered Wooden Club","(20-30)% increased Arrow Speed":"Volant Quiver","(20-30)% increased Bolt Speed":"Flexed Crossbow|Runeforged Tense Crossbow|Runemastered Tense Crossbow|Taut Crossbow|Tense Crossbow","(20-30)% increased Charm Charges gained":"Double Belt","(20-30)% increased Critical Hit Chance for Attacks":"Visceral Quiver","(20-30)% increased Flask Charges gained":"Wide Belt","(20-30)% increased Magnitude of Shock you inflict":"Thunder Talisman|Voltfang Talisman","(20-30)% increased Mana Regeneration Rate":"Azure Amulet","(20-30)% increased Rarity of Items found":"Golden Obi","(20-30)% increased Stun Threshold":"Heavy Belt","(20-30)% increased Stun Threshold\n(15-25)% Life Recovery from Flasks also applies to Runic Ward":"Runemastered Heavy Belt","(20-50)% chance to Daze on Hit":"Hefty Quarterstaff|Skullcrusher Quarterstaff","(25-35)% increased Projectile Speed with this Weapon":"Flying Spear|Runeforged War Spear|Swift Spear|War Spear","(25-35)% increased effect of Arcane Surge on you":"Enlightened Robe|Runeforged Enlightened Robe","(25-40)% increased Stun Buildup":"Blunt Quiver","(30-20)% reduced Slowing Potency of Debuffs on You":"Runeforged Swiftstalker Coat|Swiftstalker Coat","(30-40)% increased Elemental Ailment Threshold":"Runeforged Wyrmscale Coat|Runemastered Adorned Coat|Wyrmscale Coat","(30-40)% increased Life Recovery from Flasks":"Rawhide Belt","(30-40)% increased Mana Recovery from Flasks":"Linen Belt","(30-40)% increased Runic Ward Regeneration Rate":"Runeforged Flowing Raiment","(30-40)% increased Stun Threshold":"Runeforged Utzaal Cuirass|Utzaal Cuirass","(30-50)% chance for Spell Skills to fire 2 additional Projectiles":"Runemastered Runic Fork","(4-6)% increased maximum Life":"Vitalic Ring","(4-6)% increased maximum Mana":"Mnemonic Ring","(40-50)% increased Mana Regeneration Rate":"Flowing Raiment|Runemastered Arcane Raiment","(5-10)% of Damage is taken from Mana before Life":"Feathered Raiment|Runeforged Feathered Raiment","(5-7)% increased maximum Life":"Enriched Bloodstone Amulet","(50-80)% increased Flammability Magnitude":"Ashbark Talisman|Cinderbark Talisman","(6-15)% increased Rarity of Items found":"Gold Ring","(7-10)% increased Attack Speed":"Primed Quiver","(7-10)% increased Cast Speed":"Pearl Ring","(8-12)% increased Skill Speed":"Temporal Blade","(8-14)% of Damage taken Recouped as Life":"Runeforged Seastorm Mantle|Seastorm Mantle","+(10-15) to Dexterity":"Jade Amulet","+(10-15) to Intelligence":"Lapis Amulet","+(10-15) to Spirit":"Solar Amulet","+(10-15) to Strength":"Amber Amulet","+(11-19)% to Chaos Resistance":"Golden Flame","+(12-16)% to Fire and Cold Resistances":"Two-Stone Ring","+(12-18)% to Block chance":"Aegis Quarterstaff|Barrier Quarterstaff","+(120-160) to Accuracy Rating":"Emerald Ring","+(14-18)% to Block chance":"Alpha Talisman|Primal Talisman","+(140-180) to Armour":"Plate Belt","+(15-25)% of Armour also applies to Elemental Damage":"Runeforged Warlord Cuirass|Warlord Cuirass","+(15-25)% to all Elemental Resistances":"Golden Mantle","+(16-24) to all Attributes":"Golden Blade|Golden Wreath","+(20-25)% to Fire Resistance":"Runeforged Shrouded Mail|Runeforged Tournament Mail|Shrouded Mail|Tournament Mail","+(20-30) to Spirit":"Conjurer Mantle|Runeforged Conjurer Mantle|Runemastered Corvus Mantle","+(20-30) to maximum Energy Shield":"Lunar Amulet","+(20-30) to maximum Mana":"Lazuli Ring","+(20-30)% to Cold Resistance":"Sapphire Ring","+(20-30)% to Fire Resistance":"Ruby Ring","+(20-30)% to Lightning Resistance":"Topaz Ring","+(30-40) to maximum Life":"Bloodstone Amulet","+(30-40) to maximum Runic Ward":"Veridical Chain","+(30-40) to maximum Runic Ward\n+(2-3)% to Maximum Cold Resistance":"Runemastered Veridical Chain","+(30-50) to maximum Runic Ward":"Runemastered Warding Quarterstaff|Warding Quarterstaff","+(5-10)% to Critical Damage Bonus":"Battle Pick|Strife Pick|Warpick","+(5-10)% to Critical Damage Bonus\n(30-40)% increased effect of Fully Broken Armour":"Runeforged Warpick","+(5-7) to Maximum Darkness":"Phantom Kris|Spectral Kris","+(5-7) to all Attributes":"Stellar Amulet","+(60-80) to maximum Life":"Dastard Armour|Runeforged Dastard Armour|Runemastered Heroic Armour","+(7-10) to Maximum Rage":"Maji Talisman|Rabid Talisman","+(7-10)% to all Elemental Resistances":"Pearlescent Amulet|Prismatic Ring","+(7-13)% to Chaos Resistance":"Amethyst Ring|Rambler Jacket|Runeforged Rambler Jacket","+(8-12) to all Attributes":"Golden Hoop","+(8-16)% to all Elemental Resistances":"Golden Caligae","+1 Prefix Modifier allowed\n-1 Suffix Modifier allowed":"Dusk Amulet|Dusk Ring","+1 to Ballista Totem Limit":"Cumbrous Crossbow","+1 to Level of all Corrupted Skill Gems":"Runeforged Sacrificial Regalia|Runemastered Sacrificial Regalia|Sacrificial Regalia","+1 to Trap Limit":"Masterwork Trap|Refined Trap","+1 to maximum Sockets":"Kalguuran Shortsword|Runic Shortsword","+1 to maximum number of Elemental Infusions":"Arcane Raiment|Runeforged Arcane Raiment","+1% to all Maximum Elemental Resistances":"Death Mantle|Runeforged Death Mantle","+1% to all maximum Resistances":"Biostatic Ring","+100% Surpassing chance to Pierce a target":"Penetrating Quiver","+2 Prefix Modifiers allowed\n-2 Suffix Modifiers allowed":"Penumbra Amulet|Penumbra Ring","+20 to Spirit":"Runemastered Chieftain Cuirass|Striking Spear|Temple Spear","+20% to Maximum Quality":"Breach Ring","+25% to Maximum Quality":"Refined Breach Ring","-1 Prefix Modifier allowed":"Lament Amulet|Twisted Amulet","-1 Prefix Modifier allowed\n+1 Suffix Modifier allowed":"Gloam Amulet|Gloam Ring","-1 Prefix Modifier allowed\n-1 Suffix Modifier allowed":"Absent Amulet","-1 Suffix Modifier allowed":"Distorted Amulet|Portent Amulet","-2 Prefix Modifiers allowed\n+2 Suffix Modifiers allowed":"Tenebrous Amulet|Tenebrous Ring","10% increased Damage taken":"Fury Cleaver","10% increased Movement Speed":"Runemastered Rough Greaves|Runemastered Stacked Sabatons","100% of Lightning Damage Converted to Cold Damage":"Runemastered Torment Club","16% increased Melee Strike Range with this weapon":"Long Quarterstaff|Reaching Quarterstaff|Runeforged Long Quarterstaff|Runemastered Long Quarterstaff|Striking Quarterstaff","20% more Ignite duration":"Blackfire Crossbow|Infernal Crossbow","20% of Flask Recovery applied Instantly":"Utility Belt","25% chance for Slam Skills to create Jagged Ground":"Construct Hammer|Fortified Hammer","25% increased Melee Strike Range with this weapon":"Broad Spear|Grand Spear|Greatsword|Massive Spear|Runeforged Spiked Club|Sickle Sword|Spiked Club","5% increased Movement Speed":"Corsair Coat|Falconer's Jacket|Runeforged Corsair Coat|Runeforged Falconer's Jacket|Runemastered Assassin Garb|Runemastered Braced Sabatons|Runemastered Bronze Greaves|Runemastered Embossed Boots|Runemastered Frayed Shoes|Runemastered Iron Greaves|Runemastered Laced Boots|Runemastered Lattice Sandals|Runemastered Mail Sabatons|Runemastered Secured Leggings|Runemastered Straw Sandals|Runemastered Threaded Shoes|Runemastered Trimmed Greaves|Runemastered Wrapped Sandals","50% increased Broken Stance Magnitude":"Dreaming Quarterstaff|Smooth Quarterstaff","50% increased Magnitude of Bleeding you inflict":"Runeforged Wrapped Quarterstaff","50% reduced Projectile Range\n+20% to Maximum Quality":"Greatbow|Warbow","Adds (6-9) to (11-15) Physical Damage to Attacks":"Kinetic Ring","Adds 1 to 3 Physical Damage to Attacks":"Broadhead Quiver","Adds 1 to 4 Physical Damage to Attacks":"Iron Ring","Adds 3 to 5 Fire damage to Attacks":"Fire Quiver","Aimed Shot":"Dedalian Crossbow","Ambushing Hits with this Weapon inflict Corrupted Blood on\nHit equal to (21-37)% of Damage dealt":"Bloodletting Dagger|Ritual Dagger|Runeforged Bloodletting Dagger","Ambushing Hits with this weapon Break (1500-2000) Armour":"Plate Piercer","Ambushing Hits with this weapon Break (400-500) Armour":"Mail Breaker","Ambushing Hits with this weapon inflict Bleeding":"Midnight Dirk|Obsidian Dagger","Ambushing Strikes are Lunaris Boosted":"Crescent Dagger|Moon Dagger","Attacks have (15-20)% chance to Maim on Hit":"Serrated Quiver","Banner Skills have (12-20)% increased Aura Magnitudes":"Heroic Armour|Runeforged Heroic Armour","Bejewelled":"Ornate Longsword|Primordial Blade|Twilight Longsword","Bifurcates Critical Hits":"Twin Flail","Bleeding you inflict deals damage (10-20)% faster":"Barbed Spear|Runeforged Barbed Spear|Spiked Spear","Bolts Pierce 1 additional target":"Elegant Crossbow|Piercing Crossbow|Runeforged Piercing Crossbow","Bow Attacks have +50% Surpassing chance to fire an additional Projectile":"Dualstring Bow|Gemini Bow|Runeforged Dualstring Bow","Bow Rain Skills fire 50% increased number of Projectiles":"Artillery Bow|Obliterator Bow","Breaks (10-15) Armour on Hit":"Ritual Sword","Breaks (100-150) Armour on Hit":"Khanda","Breaks (15-25) Armour on Hit":"Brigand Mace","Breaks (150-250) Armour on Hit":"Marauding Mace","Buried Blades are Ancestrally Boosted":"Ancestral Sword|Chieftain Sword","Can roll Ring Modifiers\nCatalysts can be applied to this item":"Grasping Mail|Runefather's Grasping Mail|Runeforged Grasping Mail|Runemastered Grasping Mail","Cannot be Light Stunned":"Colosseum Plate|Runeforged Colosseum Plate","Cannot load or fire Ammunition\n(25-35)% increased Cooldown Recovery Rate for Grenade Skills":"Trarthan Cannon","Cannot use Projectile Attacks":"Ceremonial Halberd","Causes (20-40)% increased Stun Buildup":"Oak Greathammer|Runeforged Oak Greathammer|Runemastered Oak Greathammer|Snakewood Greathammer","Causes (30-50)% increased Stun Buildup":"Ironwood Greathammer","Causes Enemies to Explode on Critical kill, for 10% of their Life as Physical Damage":"Crumbling Maul|Ruination Maul|Runeforged Crumbling Maul","Charms applied to you have (15-25)% increased Effect":"Belted Coat|Runeforged Belted Coat","Crushes Enemies on Hit":"Anvil Maul|Blacksmith Maul|Forge Maul|Runeforged Forge Maul","Culling Strike":"Executioner Greataxe","Culling Strike against Unique Enemies":"Claymore","Damage of Ambushing Hits with this weapon is Lucky":"Engraved Knife|Ornate Knife","Extracts an additional Impale on Hit":"Cinquedea","Final Strikes can be performed twice in succession":"Forked Spear|Pronged Spear","Fissures Branch an additional time":"Razor Quarterstaff|Slicing Quarterstaff","Flasks gain (0.25-0.33) charges per Second":"Fine Belt","Freeze you inflict can be Consumed +1 times before being removed":"Crescent Quarterstaff|Lunar Quarterstaff","Gain (2-3) Life per Enemy Hit with Attacks":"Sacral Quiver","Gain (28-35) Mana per enemy killed":"Sacrificial Axe","Gain (34-43) Life per enemy killed":"Savage Greataxe","Gain (5-8)% of Evasion Rating as extra Armour":"Overclad Armour|Runeforged Overclad Armour","Gain (8-12) Life per enemy killed":"Skinning Knife","Gain 1 Reckoning when Hit by an Enemy":"Execratus Hammer","Gain 1 Tailwind after expending a total of 10 Combo":"Graceful Quarterstaff","Gain 1 Tailwind when you enter Stealth":"Reckoner Jacket|Runeforged Reckoner Jacket|Runemastered Reckoner Jacket","Gain Accuracy Rating equal to your Intelligence":"Runeforged Umbral Garb|Umbral Garb","Gain Deflection Rating equal to (15-20)% of Evasion Rating":"Hardleather Coat|Runeforged Hardleather Coat","Generate 1 Glory when Hit by an Enemy":"Gladiator Armour|Runeforged Gladiator Armour|Runemastered Gladiator Armour","Generate 1 Glory when you kill an enemy":"Akoyan Club|Jade Club","Grants (10-15)% of this item's Armour to Allies in your Presence":"Champion Cuirass|Runeforged Champion Cuirass","Grants (2-3) Rage on Hit\nGains 1 to 2 Added Chaos damage per Rage":"Dark Blade","Grants 1 Rage on Hit":"Hook Axe","Grants 1 additional Skill Slot":"Unset Ring","Grants 8 Life per Enemy Hit":"Wolfbone Claw","Grenade Skills Fire an additional Projectile":"Bombard Crossbow|Runeforged Bombard Crossbow|Siege Crossbow","Grenade Skills have +1 Cooldown Use\nAmmunition Skills load (100-150)% increased number of Bolts":"Loaded Belt","Has +2 to Evasion Rating per 2 player levels\nHas +1 to maximum Energy Shield per 2 player levels\nHas +1 to maximum Runic Ward per 2 player levels":"Runeforged Fists of Stone","Has +3 to Evasion Rating per 2 player levels\nHas +1 to maximum Energy Shield per 2 player levels":"Fists of Stone","Has 1 Charm Slot\n(8-12)% increased Cast Speed":"Invoking Belt","Has 1 Charm Slot\n+(15-20) to Strength":"Sinew Belt","Has 1 Charm Slot\nAdds 1 to (20-30) Lightning damage to Attacks":"Forking Belt","Has 1 Charm Slot\nThis item gains bonuses from Socketed Items as though it was Boots":"Stalking Belt","Has 3 Sockets":"Kalguuran Forgehammer|Runeforged Kalguuran Forgehammer|Runemastered Spiritbone Crown","Has no Accuracy Penalty from Range":"Extended Cleaver","Hits against you have (15-25)% reduced Critical Damage Bonus":"Runeforged Thane Mail|Thane Mail","Hits have (10-15)% chance to refresh Bleeding Duration":"Flamberge|Rippled Longsword","Ignites you inflict deal Damage (15-25)% faster":"Charred Shortsword|Molten Shortsword","Ignites you inflict deal Damage (30-40)% faster":"Runemastered Gothic Quarterstaff","Ignites you inflict spread to other Enemies that\nstay within 1.5 metres for 0.5 seconds":"Arsonist's Trap|Brazier Trap","Ignore all Movement Penalties from Armour":"Exquisite Vest|Runeforged Exquisite Vest","Immune to Curses":"Revered Vestments|Runeforged Revered Vestments","Immune to Curses\n(30-50)% increased effect of Arcane Surge on you":"Runemastered Revered Vestments","Impales inflicted with this Weapon are Electrified":"Charged Dirk|Storm Dagger","Impaling Hits with this Weapon Impale +1 time":"Spike Trap","Inflict Abyssal Wasting on Hit":"Abyssal Signet","Intimidate enemies in your Presence on kill":"Dread Longsword|Tyrant Blade","Intimidate enemies when they Hit you":"Conqueror Plate|Runeforged Conqueror Plate","Leeches (10-15)% of Physical Damage as Life":"Hungering Longsword","Leeches (15-20)% of Physical Damage as Life":"Covetous Blade","Leeches (8-12)% of Physical Damage as Life":"Runemastered Vampiric Longsword|Vampiric Longsword","Loads an additional bolt":"Engraved Crossbow|Varnished Crossbow","Maintain Ready Stance when you Parry":"Runeforged Soaring Targe","Mark Skills have +1 to Limit":"Heavy Bow","Minions deal (30-50)% increased Damage":"Familial Talisman|Fang Talisman|Runeforged Familial Talisman","Minions deal (51-100)% increased Damage":"Runemastered Familial Talisman","Offering Skills have (20-30)% increased Buff effect":"Havoc Raiment|Runeforged Havoc Raiment","Parried Debuff lasts for an additional +1 second":"Mortuary Sword|Sanctuary Sword","Physical Damage is Pinning":"Clamping Trap|Jaw Trap","Physical Damage with Hits is Lucky":"Helix Spear","Prevent +(3-7)% of Damage from Deflected Hits":"Crossblade Spear|Guardian Spear","Projectile Attacks Chain an additional time":"Winged Dagger","Projectile Attacks have (25-35)% chance to Chain":"Guardian Bow|Protector Bow|Runeforged Warden Bow|Warden Bow","Purifies on Killing Blow":"Holy Longsword|Regalia Longsword","Rain Skills fire an additional Projectile":"Dyad Crossbow|Gemini Crossbow|Runeforged Dyad Crossbow|Runemastered Dyad Crossbow","Rallies for (10-12)% of Weapon Damage":"Commander Sword|Imperial Sword","Ready Stance has 25% less Movement Speed Penalty":"Cutlass|Messer","Regenerate (1.5-2.5)% of maximum Life per second":"Ornate Plate|Runeforged Ornate Plate","Regenerate (1.5-3)% of maximum Life per second":"Enriched Crimson Amulet","Repeatable Attacks have (20-25)% chance to Repeat an additional time":"Double Limb Bow","Skills generate (3-5) Glory when you Warcry":"Glorious Plate|Runeforged Glorious Plate","Skills used while Readied have (20-25)% increased Area of Effect":"Saw Blade","Skills which Throw Traps have +1 Cooldown use":"Clockwork Trap|Mechanised Trap","Snares targets Hit":"Hook Trap|Snare Trap","Strikes are Ancestrally Boosted, no more than once every 6 seconds":"Akoyan Spear|Seaglass Spear","Strikes deal Splash Damage":"Cultist Greathammer|Fanatic Greathammer|Runeforged Pointed Maul|Zealot Greathammer","Strikes deal Splash Damage\n(20-30)% increased Bleeding Duration":"Runeforged Cultist Greathammer","Targets can be affected by +1 of your Poisons at the same time":"Chieftain Bow|Tribal Bow","Temporary Minion Skills have +(1-2) to Limit of Minions summoned":"Corvus Mantle|Runeforged Corvus Mantle","This item gains bonuses from Socketed Items as though it was Gloves":"Grasping Ring","This item gains bonuses from Socketed Items as though it was a Helmet":"Corona Amulet","Traps have 100% Surpassing Chance to Rearm\nTrap Rearm time is 4 seconds":"Heavy Trap|Lead Trap","Unblockable":"Stone Flail","Warcries Empower an additional Attack":"Tawhoan Greatclub|Totemic Greatclub","Warcries grant (1-2) Rage per 5 Power of Enemies in range":"Roaring Talisman","You are Immune to Bleeding":"Adorned Coat|Runeforged Adorned Coat","You can apply an additional Curse":"Aeonic Quarterstaff","Your Strikes are Holyflame Boosted once every 8 seconds":"Lumen Mace","Your Strikes are Vampirically Boosted once every 6 seconds":"Gothic Sword|Vampiric Sword"};   // local/tools/implicits.py
  const BASE_TIERS = {"Body_Armours_dex":["Corsair Coat|Slipstrike Vest","Wyrmscale Coat|Adorned Coat|Belted Coat|Swiftstalker Coat"],"Body_Armours_dex_int":["Austere Garb|Assassin Garb|Primal Markings","Falconer's Jacket|Rambler Jacket|Umbral Garb|Sleek Jacket"],"Body_Armours_int":["Feathered Raiment|Vile Robe","Sacramental Robe|Enlightened Robe|Flowing Raiment"],"Body_Armours_str":["Warlord Cuirass|Abyssal Cuirass","Utzaal Cuirass|Ornate Plate|Conqueror Plate|Soldier Cuirass"],"Body_Armours_str_dex":["Thane Mail|Death Mail|Maji Platemail|Dastard Armour","Overclad Armour|Tournament Mail"],"Body_Armours_str_dex_int":["Sacrificial Regalia|Grasping Mail|Grand Regalia|Runefather's Grasping Mail",""],"Body_Armours_str_int":["Seastorm Mantle|Zenith Vestments|Ornate Ringmail","Death Mantle|Ancient Mail|Conjurer Mantle|Corvus Mantle|Wolfskin Mantle"],"Boots_dex":["Drakeskin Boots","Dragonscale Boots"],"Boots_dex_int":["Daggerfoot Shoes","Quickslip Shoes"],"Boots_int":["Sekhema Sandals","Sandsworn Sandals"],"Boots_str":["Tasalian Greaves","Vaal Greaves"],"Boots_str_dex":["Blacksteel Sabatons","Fortress Sabatons"],"Boots_str_int":["Cryptic Leggings","Warlock Leggings|Apostle Leggings|Faithful Leggings|Ancient Leggings"],"Bows":["Fanatic Bow|Obliterator Bow|Gemini Bow|Warmonger Bow|Guardian Bow","Chieftain Bow|Warbow|Cavalry Bow"],"Bucklers":["Desert Buckler","Ancient Buckler"],"Claws":["Talon Claw","Piercing Claw"],"Crossbows":["Siege Crossbow|Extravagant Crossbow|Gemini Crossbow|Elegant Crossbow|Infernal Crossbow","Desolate Crossbow|Intricate Crossbow"],"Daggers":["Crescent Dagger|Ritual Dagger|Storm Dagger|Ornate Knife","Spectral Kris|Plate Piercer|Midnight Dirk|Honed Dagger"],"Flails":["Abyssal Flail","Great Flail|Tearing Flail"],"Foci":["Tasalian Focus","Sacred Focus"],"Gloves_dex":["Polished Bracers","Barbed Bracers"],"Gloves_dex_int":["Secured Wraps","Vaal Wraps|War Wraps"],"Gloves_int":["Sirenscale Gloves","Vaal Gloves"],"Gloves_str":["Massive Mitts","Vaal Mitts"],"Gloves_str_dex":["Blacksteel Gauntlets","Cultist Gauntlets"],"Gloves_str_int":["Adherent Cuffs","Gleaming Cuffs|Tethering Bands"],"Helmets_dex":["Freebooter Cap","Trapper Hood"],"Helmets_dex_int":["Grinning Mask","Soaring Mask"],"Helmets_int":["Ancestral Tiara","Kamasan Tiara"],"Helmets_str":["Imperial Greathelm","Paragon Greathelm"],"Helmets_str_dex":["Gladiatorial Helm","Champion Helm"],"Helmets_str_int":["Cryptic Crown","Divine Crown"],"One_Hand_Axes":["Dread Hatchet","Profane Cleaver|Battle Axe"],"One_Hand_Maces":["Fortified Hammer|Akoyan Club|Strife Pick|Molten Hammer|Marauding Mace","Crown Mace"],"One_Hand_Swords":["Molten Shortsword|Imperial Sword|Messer","Temporal Blade|Vampiric Sword|Machete|Kalguuran Shortsword"],"Quarterstaves":["Aegis Quarterstaff|Dreaming Quarterstaff|Bolting Quarterstaff|Razor Quarterstaff|Striking Quarterstaff","Pious Quarterstaff|Skullcrusher Quarterstaff|Lunar Quarterstaff"],"Shields_str":["Tawhoan Tower Shield","Vaal Tower Shield"],"Shields_str_dex":["Golden Targe","Soaring Targe"],"Shields_str_int":["Blacksteel Crest Shield","Vaal Crest Shield"],"Spears":["Grand Spear|Flying Spear|Akoyan Spear|Stalking Spear|Spiked Spear|Temple Spear|Striking Spear","Guardian Spear|Pronged Spear"],"Talismans":["Maji Talisman|Jade Talisman|Fungal Talisman|Thunder Talisman|Fang Talisman","Alpha Talisman|Ashbark Talisman"],"Traps":["Mechanised Trap|Voltaic Trap|Masterwork Trap|Heavy Trap|Arsonist's Trap","Hook Trap|Lethal Trap|Amphora Trap"],"Two_Hand_Axes":["Vile Greataxe|Ember Greataxe","Monument Greataxe|Ceremonial Halberd"],"Two_Hand_Maces":["Ruination Maul|Tawhoan Greatclub|Fanatic Greathammer|Massive Greathammer|Ironwood Greathammer","Sacred Maul"],"Two_Hand_Swords":["Balanced Longsword|Tyrant Blade|Khanda|Greatsword","Ancestral Sword|Holy Longsword|Ornate Longsword|Lithe Blade"]};   // local/tools/bases.py
  let IMPL_OF = null;
  // ---------- the base: is it one worth paying for? ----------
  /** tier 1 or 2, 3 = a low base, null = this kind has none (jewellery, casting weapons). Tier 1 and 2 are taken to be what buyers
   *  want. slow = pure evasion armour, less in demand than armour this league. k = how to weigh a sale. */
  function baseInfo(slug, name) {
    const n = String(name || '').replace(/^(Runeforged|Runemastered) /, ''), t = BASE_TIERS[slug], L = t && t.map(x => x.split('|').filter(Boolean));
    const tier = !L ? null : L[0].includes(n) ? 1 : L[1].includes(n) ? 2 : 3, slow = /^(Body_Armours|Boots|Gloves|Helmets)_dex$/.test(slug);
    return { name: n, tier, low: tier === 3, better: L ? L[0] : [], slow, k: (tier === 2 ? 0.9 : 1) * (slow ? 0.65 : 1) };
  }
  const implicitsOf = n => { if (!IMPL_OF) { IMPL_OF = {}; for (const t in BASE_IMPLICITS) for (const b of BASE_IMPLICITS[t].split('|')) IMPL_OF[b] = t.split('\n'); } return IMPL_OF[n] || []; };
  const catGroup = slug => (/^(Rings|Amulets)$/.test(slug) ? 'jewellery' : /^(Time-Lost_)?(Emerald|Ruby|Sapphire|Diamond)$/.test(slug) ? 'jewel' : null);
  const CAT_FAMS = {}; for (const g of Object.keys(CATALYSTS)) for (const n of Object.keys(CATALYSTS[g])) CAT_FAMS[n] = new Set(CATALYSTS[g][n]);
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
        else if (groups.has(m.fam)) m.fam = m.fam + '~' + wordOf(m.txt).replace(/[^a-z]+/g, '_').replace(/^_+|_+$/g, '');   // a different mod that only shares the group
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
      g.pools.blood = (DATA.blood || []).filter(b => [...g.bases.values()].some(x => tagEligible(b, new Set(x.tags.concat('default'))))).map(b => ({ id: b.id, p: 'blood', fam: 'Blood~' + b.id, fams: b.fams, side: SUFFIX, isP: false, tier: 1, lvl: b.lvl, w: 1, sw: b.sw, adds: [], txt: b.txt, boss: null, stats: [], also: {}, vials: b.vials, ix: ++MODIX, fi: fid('Blood~' + b.id), fis: b.fams.map(fid) }));
      for (const m of g.pools.blood) g.byId.set(m.id, [m]);
      g.loaded = true; delete templateIndex[slug]; g.spawnCache.clear(); if (g.baseCache) g.baseCache.clear(); g.famList = null; growFamArrays();
      return g;
    }
    const OPS = new Map(DATA.operators.map(o => [o.name, o]));
    // Conquerors of Wraeclast Forgemarks (port of poe2brain pool.py FORGEMARK): replace a chosen mod, then the Reforging Bench
    // reveals a FRACTURED mod drawn from the normal pool (min mod level 1 / 35 / 50). A Bloodvial does the same to one suffix, from
    // its own pool (DATA.blood, RePoE's export): level 65 and up, one per item, and nothing fractured on it yet.
    const FORGE_TIERS = [{ label: 'Forgemark', floor: 1, maxIlvl: 64 }, { label: 'Greater Forgemark', floor: 35, maxIlvl: null }, { label: 'Perfect Forgemark', floor: 50, maxIlvl: null }];
    for (const op of OPS.values()) if (op.kind === 'forgemark') op.label = FORGE_TIERS[op.forgeTier].label;
    // Upgrading Forgemarks (item level 35 and under): the marked mod goes up one tier and comes back fractured. poe2brain's
    // operator list has no row for them, so they are described here, on the same item types as the basic Forgemarks.
    for (const [nm, like] of [['Sanguar Resin', 'Crimson Iron'], ['Sanguar Thread', 'Scarlet Hide'], ['Sanguar Oil', 'Vermilion Gold']])
      if (!OPS.has(nm) && OPS.has(like)) OPS.set(nm, { id: nm.toLowerCase().replace(' ', '_'), name: nm, kind: 'forge_up', from: ['rare'], maxIlvl: 35, floor: 1, forced: {}, slugs: OPS.get(like).slugs });
    function upgradeOpFor(slug) { return [...OPS.values()].find(o => o.kind === 'forge_up' && o.slugs.includes(slug)) || null; }
    // One crafted modifier per item (0.5.0): an essence, a Perfect or corrupted essence and an alloy all use the same slot, and the
    // game refuses a second one while the first is on the item. Taking that mod off (or reforging it) frees the slot.
    const isEssence = name => { const o = OPS.get(name); return !!o && (o.kind === 'regular_essence' || o.kind === 'perfect_essence_or_alloy'); };
    const craftedIdx = state => state.mods.findIndex(x => x.cr);
    const hasCrafted = state => craftedIdx(state) >= 0;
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
    const priceTable = PRICES.prices;
    const DIV = PRICES.divine_ex;

    function price(name) { const v = priceTable[name]; return (v === undefined || v === null) ? null : v; }
    function setPrice(name, v) { priceTable[name] = (v === null || v === undefined || isNaN(v)) ? null : v; }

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
      let p = 0, s = 0;
      for (const x of state.mods) { if (x.m.side === PREFIX) p++; else s++; }
      return [p, s];
    }
    function blockedFamilies(state) {
      const b = new Set();
      for (const x of state.mods) for (const f of x.m.fams) b.add(f);
      return b;
    }
    const EMPTY_POOL = { mods: [], ws: [], total: 0 };
    let stampN = 0; let blkStamp = new Int32Array(FAMN + 8), fmStamp = new Int32Array(FAMN + 8), fmVal = new Int16Array(FAMN + 8);
    /** Groups load lazily, so the per-family scratch arrays grow with the family count (typed arrays drop out-of-range writes silently). */
    function growFamArrays() {
      if (blkStamp.length >= FAMN + 8) return;
      const n = FAMN + 64; blkStamp = new Int32Array(n); fmStamp = new Int32Array(n); fmVal = new Int16Array(n);
    }
    // scratch buffers: eligiblePool/pickEl fill these without allocating
    const SCR_N = 2048; const scrM = new Array(SCR_N).fill(null), scrW = new Float64Array(SCR_N), scrF = new Float64Array(SCR_N);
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
          if (o.cat && m.fams.some(f => o.cat.has(f))) w *= 2;   // 20% quality: poe2brain's 1 + quality / 20. The exact strength is not published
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
    /** weighted draw straight from the eligible pool, no allocation */
    // Simulations draw millions of times from item states that differ only in which families are taken. The unblocked list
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
    function pick(pool, rng) {
      if (!pool.total) return null;
      let r = rng() * pool.total;
      for (let i = 0; i < pool.mods.length; i++) { r -= pool.ws[i]; if (r < 0) return pool.mods[i]; }
      return pool.mods[pool.mods.length - 1];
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
    /** Forgemark: any non-fractured, non-desecrated, revealed mod that is not protected (a wanted mod). */
    function forgeVictims(state, keep) {
      const out = [];
      for (let i = 0; i < state.mods.length; i++) {
        const x = state.mods[i];
        if (x.fr || x.de || isUnrevealed(x)) continue;
        if (keep && keep.has(x.m.id)) continue;
        out.push(i);
      }
      return out;
    }
    /** Best mod to replace (the one that maximises the chance the fractured reveal lands in hitSet). Ties go to the lowest-level mod. */
    function forgeBest(state, floor, hitSet, keep) {
      let best = null;
      for (const i of forgeVictims(state, keep)) {
        const sub = cloneState(state); sub.mods.splice(i, 1);
        fillScratch(sub, { floor });
        let hw = 0; if (hitSet) for (let k = 0; k < scrCount; k++) if (hitSet.has(scrM[k].id)) hw += scrW[k];
        const p = scrTotal ? hw / scrTotal : 0;
        if (!best || p > best.p + 1e-12 || (Math.abs(p - best.p) <= 1e-12 && state.mods[i].m.lvl < state.mods[best.idx].m.lvl)) best = { idx: i, p };
      }
      return best;
    }

    // ---------- omens ----------
    function omenFlags(names) {
      const f = { side: null, boss: null, whittling: false, light: false, echoes: false, greaterExalt: false, greaterAnnul: false };
      for (const n of names || []) {
        const cu = CAT_USE.exec(n); if (cu) { f.cat = CAT_FAMS[cu[2]] || null; continue; }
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
    function cloneState(s) { return { slug: s.slug, base: s.base, ilvl: s.ilvl, rarity: s.rarity, mods: s.mods.slice(), reveal: s.reveal, catUsed: s.catUsed }; }
    const mk = (m, extra) => Object.assign({ m, fr: false, de: false }, extra || {});

    /** Well of Souls reveal: three options drawn without replacement; take a wanted one if offered. Echoes grants one new set. */
    function desecChoose(pool, rng, want, echoes, fallback) {
      const draw3 = () => {
        const mods = pool.mods.slice(), ws = pool.ws.slice(); let total = pool.total; const out = [];
        const take = Math.min(3, mods.length);   // fixed up front: the pool shrinks as options are drawn
        for (let k = 0; k < take; k++) {
          let r = rng() * total, j = 0;
          for (; j < mods.length; j++) { r -= ws[j]; if (r < 0) break; }
          if (j >= mods.length) j = mods.length - 1;
          out.push(mods[j]); total -= ws[j]; mods.splice(j, 1); ws.splice(j, 1);
        }
        return out;
      };
      let choices = draw3();
      let hit = choices.find(c => want && want.has(c.id));
      if (!hit && echoes) { choices = draw3(); hit = choices.find(c => want && want.has(c.id)); }
      return hit || (fallback && choices.length ? fallback(choices) : choices[0]) || null;
    }
    /** Nothing wanted was offered: the most useful option, then the one that blocks most junk. Never one from a wanted mod's group while another is offered. */
    let USE = null; const USE_M = new Map(), useOfMod = (m, slug) => { if (!USE) return 0; const k = slug + '|' + m.id; let v = USE_M.get(k); if (v === undefined) { v = USE(m, slug); USE_M.set(k, v); } return v; };
    /** fn(mod, item type) => 0..1, how much use a mod is there. Set by the page. */
    function setUse(fn) { USE = fn; USE_M.clear(); }
    function bestBlocker(state, choices, want) {
      fillScratch(state, {});
      let best = null, bs = -Infinity;
      for (const c of choices) {
        let s = 0;
        for (let k = 0; k < scrCount; k++) if (scrM[k].fams.some(f => c.fams.includes(f))) s += want && want.has(scrM[k].id) ? -1e9 : scrW[k];
        s = s / (scrTotal || 1) + 0.5 * useOfMod(c, state.slug);
        if (s > bs) { bs = s; best = c; }
      }
      return best;
    }
    /** The kinds bestBlocker would take from a reveal on this item, best first: [{fam, share, use}], share = how much of the next orb's pool it shuts out.
     *  A mod that is no use (thorns) is never named, however much it blocks. */
    function blockerList(state, want, o) {
      const n = cloneState(state), ri = n.mods.findIndex(isUnrevealed); if (ri >= 0) n.mods.splice(ri, 1); n.rarity = 'rare';
      const boss = (o && o.boss) || null, opts = eligiblePool(n, { source: boss ? 'desecrated' : 'desecrated_combined', side: (o && o.side) || null, floor: (o && o.floor) || 1, boss }), seen = new Map();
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
        const pool = eligiblePool(n, { source: boss ? 'desecrated' : 'desecrated_combined', side: slot, floor: cfg.floor || 1, boss });
        const sel = desecChoose(pool, rng, want, fl.echoes, cs => bestBlocker(n, cs, want));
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
            const m = pickEl(n, { side: fl.side, floor, cat: fl.cat }, rng);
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
          const all = forcedOptions(n.slug, op), forced = all.length > 1 ? all[Math.floor(rng() * all.length)] : all[0]; if (!forced) return { state, ok: false, why: 'not for this base' };
          const rem = removableIdx(n, { side: fl.side }).filter(i => {
            const sub = cloneState(n); sub.mods.splice(i, 1); return canApplyForced(sub, forced, 'rare');
          });
          if (!rem.length) return { state, ok: false, why: 'forced mod cannot fit' };
          n.mods.splice(rem[Math.floor(rng() * rem.length)], 1);
          n.mods.push(mk(forced, { cr: true, fr: op.name === 'Essence of the Breach' })); return { state: n, ok: true };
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
          n.mods.splice(b.idx, 1);
          const m = pickEl(n, { floor }, rng);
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
          if (n.mods.some(x => x.de)) return { state, ok: false, why: 'already desecrated' };
          const [mp, ms] = maxSlots(n, 'rare'); const [pc, sc] = counts(n);
          const full = n.mods.length >= mp + ms ||
            (fl.side === PREFIX && pc >= mp) || (fl.side === SUFFIX && sc >= ms);
          // desecration only adds a modifier: it never removes one, so it needs an open slot on the side it adds to
          if (full) return { state, ok: false, why: 'no open slot (desecration adds a modifier and never removes one)' };
          const src = fl.boss ? 'desecrated' : 'desecrated_combined';
          const pool = eligiblePool(n, { source: src, side: fl.side, floor, boss: fl.boss });
          const sel = desecChoose(pool, rng, want, fl.echoes, cs => bestBlocker(n, cs, want));
          if (sel) n.mods.push(mk(sel, { de: true }));
          return { state: n, ok: true };
        }
      }
      return { state, ok: false, why: 'unsupported' };
    }

    // ---------- exact one-step odds (for display & validation) ----------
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
        const rng = mulberry32(99); const N = 20000; let hit = 0;
        for (let i = 0; i < N; i++) {
          const r = applyOp(state, opName, omenNames, rng, idSet); if (!r.ok) return 0;
          for (const x of r.state.mods) if (x.de && idSet.has(x.m.id) && !state.mods.includes(x)) { hit++; break; }
        }
        return hit / N;
      }
      const op = op0; if (!op) return null;
      const fl = omenFlags(omenNames); const floor = op.floor || 1; const n = cloneState(state);
      if (op.kind === 'chaos') {
        // exact: average over removable choices
        const rem = removableIdx(n, { side: fl.side, whittling: fl.whittling });
        if (!rem.length) return 0;
        let acc = 0, coll = 0;
        for (const i of rem) {
          const sub = cloneState(n); const removed = sub.mods.splice(i, 1)[0];
          const p = eligiblePool(sub, { floor }); let hw = 0;
          for (let k = 0; k < p.mods.length; k++) if (idSet.has(p.mods[k].id)) hw += p.ws[k];
          acc += p.total ? hw / p.total : 0;
        }
        return acc / rem.length;
      }
      if (op.kind === 'exalt' || op.kind === 'regal' || op.kind === 'augment' || op.kind === 'transmute') {
        if (op.kind === 'transmute') n.rarity = 'magic';
        if (op.kind === 'regal') n.rarity = 'rare';
        const p = eligiblePool(n, { side: fl.side, floor, cat: fl.cat }); let hw = 0;
        for (let k = 0; k < p.mods.length; k++) if (idSet.has(p.mods[k].id)) hw += p.ws[k];
        const one = p.total ? hw / p.total : 0;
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
    function targetSatisfied(state, t) {
      const ms = state.mods, ids = t.ids;
      for (let i = 0; i < ms.length; i++) if (ids.has(ms[i].m.id)) return true;
      return false;
    }
    function allSatisfied(state, targets) { for (let i = 0; i < targets.length; i++) if (!targetSatisfied(state, targets[i])) return false; return true; }
    function wantSet(targets) { const s = new Set(); for (const t of targets) for (const i of t.ids) s.add(i); return s; }

    // ---------- item parsing ----------
    const NUM = /[+-]?\d+(?:\.\d+)?/g;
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
    /** Which lines a catalyst's quality raises. */
    const QUAL = { life: /life/, mana: /mana/, defence: /armour|evasion|energy shield/, attribute: /strength|dexterity|intelligence|attribute/, attack: /attack|accuracy/, caster: /spell|cast/, speed: /speed/, minion: /minion/, fire: /fire/, cold: /cold/, lightning: /lightning/, physical: /physical/, chaos: /chaos/ };
    /** lines: [{key, vals, fr, de, cr, clean}] in item order. Returns {mods: [{m, parts: [{j, text, own}]}], left: [line index], off: [{j, m}], p, alt}. */
    function solveLines(slug, base, ilvl, rarity, lines, taken, quality) {
      const ci = clausesFor(slug), tags = new Set(base.tags.concat('default')), W = { [PREFIX]: 0, [SUFFIX]: 0 }, q = quality ? 1 + quality.pct / 100 : 0;
      for (const m of G[slug].pools.normal) if (m.lvl <= ilvl && m.w > 0 && tagEligible(m, tags)) W[m.side] += m.w;
      const cap = { [PREFIX]: rarity === 'magic' ? 1 : base.mp, [SUFFIX]: rarity === 'magic' ? 1 : base.ms };
      const lpOf = new Map();
      const prior = (m, ln) => {
        let v = lpOf.get(m);
        if (v == null) { v = m.p === 'normal' ? (m.w > 0 && tagEligible(m, tags) ? Math.log(m.w / (W[m.side] || 1)) : -10) : m.p === 'desecrated' ? -4 : -10; if (m.lvl > ilvl) v -= 12; lpOf.set(m, v); }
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
        if (!O[O.length - 1].none) O.push({ add: [], lp: -60, off: true, none: true });   // two lines that cannot be on one item (two maximum Life mods): one is left unread, instead of no reading at all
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
    /** The item text with every mod in its own block, as Ctrl+Alt+C writes it, so a step can take one off or put one on. drop = index in info.mods to leave out; crafted = index to mark as the essence mod (-1 = none). */
    function blockText(text, info, drop, crafted) {
      const gone = new Map(); for (const x of info.mods) for (const l of new Set(x.raw || [])) gone.set(l, info.mods.filter(y => (y.raw || []).includes(l) && !y.merged).length || 1);
      const L = String(text || '').replace(/\r/g, '').split('\n');
      for (let i = L.length - 1; i >= 0; i--) { const t = L[i].trim(), n = gone.get(t); if (n) { gone.set(t, n - 1); L.splice(i, 1); } else if (/^\{.*\}$/.test(t) && !/Implicit|Enchant|Rune/i.test(t)) L.splice(i, 1); }
      const blocks = info.mods.map((x, i) => i === drop ? '' : `{ ${(crafted == null ? x.cr : i === crafted) ? 'Crafted ' : ''}${x.fr ? 'Fractured ' : ''}${x.de ? 'Desecrated ' : ''}${x.m ? (x.m.side === PREFIX ? 'Prefix ' : 'Suffix ') : x.side ? (x.side === PREFIX ? 'Prefix ' : 'Suffix ') : ''}Modifier${x.m ? ` (Tier: ${x.m.tier})` : ''} }\n${(x.parts || [x.text]).join('\n')}`).filter(Boolean);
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
      const lock = lines.find(l => /^(Corrupted|Sanctified|Mirrored)$/i.test(l)); info.corrupted = !!lock; info.locked = lock || null;   // none of the three can be changed again
      // base: longest known base name appearing in the header block
      const { best, header } = detectBase(lines, info.rarity);
      if (!best) { warnings.push('Could not find a supported equipment base in the item text. Paste the full item (Ctrl+C over it in game) including its base type line. Waystones, tablets, relics, flasks and charms are not supported.'); return info; }
      info.slug = best.slug; info.base = best.b; info.name = header.length > 2 ? header[2] : null;
      if (!G[info.slug].loaded) { warnings.push('Mod data for this item type is still loading.'); return info; }
      if (info.ilvl == null) { info.ilvl = 82; warnings.push('No "Item Level" line found; assuming 82.'); }
      if (info.rarity === 'unique') warnings.push('Unique items cannot be crafted with these currencies.');
      if (info.corrupted) warnings.push(`This item is ${info.locked.toLowerCase()}, so it cannot be crafted on.`);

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
              tier: (/Tier:\s*(\d+)/i.exec(t) || [])[1] ? +(/Tier:\s*(\d+)/i.exec(t))[1] : null };
            continue;
          }
          modLines.push({ l, hint, si });
        }
        hint = null;
      }
      // keep only lines that look like modifiers: skip header/requirements/etc.
      const skip = /^(Item Class:|Rarity:|Requires?:|Requirements:|Level:|Item Level:|Quality|Sockets:|Rune Sockets|(?:Corrupted|Sanctified|Unidentified|Mirrored)$|Note:|Price:|~|Str:|Dex:|Int:|Limited to|(?:Physical|Elemental|Fire|Cold|Lightning|Chaos) Damage:|Critical (?:Hit )?Chance:|Attacks per Second:|Weapon Range:|Armour:|Evasion Rating:|Energy Shield:|Ward:|Block chance:|Spirit:|Reload Time:|Radius:|Charm Slots:)/i;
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
        const key = normTemplate(clean); const cands = idx.get(key);
        const bn = blockLen(i);
        if (!cands) { if (bn) { info.mods.push(unknown(hh.side, cand.slice(i, i + bn).map(x => x.l), hh)); i += bn; continue; } if (clean.length > 3 && !/^[\W\d]*$/.test(clean)) unparsed.push(clean); i++; continue; }
        const vals = valuesOf(clean); let bestM = null, bestD = Infinity, bestSpan = 1, bestRaw = 0;
        for (const m of cands) {
          const nCl = m._cl.length; let ok = true; let valsAll = vals.slice(); let span = 1;
          if (nCl > 1) {
            for (let k = 1; k < nCl; k++) {
              const nx = cand[i + k]; if (!nx || normTemplate(cleanMod(nx.l)) !== m._cl[k].t) { ok = false; break; }
              valsAll = valsAll.concat(valuesOf(nx.l)); span++;
            }
          }
          if (!ok) continue;
          const allRanges = m._cl.flatMap(c => c.r);
          let d = distance(valsAll, allRanges); const raw = d;
          if (bn && nCl !== bn) d += 2;   // the heading says how many lines the mod has
          if (hh && hh.side && m.side !== hh.side) d += 5;
          if (hh && hh.tier != null && m.tier !== hh.tier) d += 0.5;
          if (desec && m.p !== 'desecrated') d += 3; if (!desec && m.p === 'desecrated') d += 3; if (!fractured && m.p === 'blood') d += 3;
          if (m.p === 'perfect_essence') d += 1.5; if (m.p === 'essence') d += 0.01; if (m.p === 'normal' && !tagEligible(m, baseTags)) d += 0.005;   // the one-hand and two-hand versions can roll the same numbers

          if (d < bestD - 1e-9 || (Math.abs(d - bestD) < 1e-9 && m.p === 'normal')) { bestD = d; bestM = m; bestSpan = span; bestRaw = raw; }
        }
        if (bn && (!bestM || (bestM._cl.length !== bn && bestRaw > 0.02))) { info.mods.push(unknown(hh.side, cand.slice(i, i + bn).map(x => x.l), hh)); i += bn; continue; }
        if (!bestM) { unparsed.push(clean); i++; continue; }
        if (bn) bestSpan = bn;
        if (bestRaw > 0.25) warnings.push(`"${clean}" is outside the known roll range; matched to ${bestM.txt.split(/\n|;/)[0]} (tier ${bestM.tier}).`);
        // prefer the 'normal' twin of an essence-pool row so family/tier info is canonical
        let mm = bestM; const own = cand.slice(i, i + bestSpan).map(x => cleanMod(x.l));
        if (mm.p === 'essence') { const tw = (G[info.slug].byId.get(mm.id) || []).find(r => r.p === 'normal'); if (tw) mm = tw; }
        // a mod that only essences or alloys can give is one, tagged or not (a fractured one may have been reforged since)
        info.mods.push({ m: mm, fr: fractured, de: desec || mm.p === 'desecrated', cr: crafted || (!fractured && (mm.p === 'essence' || (mm.p === 'perfect_essence' && bestD < 1.75))), text: own.join(' / '), parts: own, raw: cand.slice(i, i + bestSpan).map(x => x.l) });
        i += bestSpan;
      }
      if (flat.length) {
        const taken = { [PREFIX]: 0, [SUFFIX]: 0 }; for (const x of info.mods) if (x.side) taken[x.side]++;
        const sol = solveLines(info.slug, info.base, info.ilvl, info.rarity, flat, taken, quality), got = [];
        for (const o of sol.off) warnings.push(`"${flat[o.j].clean}" is outside the known roll range; matched to ${o.m.txt.split(/\n|;/)[0]} (tier ${o.m.tier}).`);
        for (const j of sol.left) unparsed.push(flat[j].clean);
        const ess = m => m.p === 'essence' || m.p === 'perfect_essence' || (G[info.slug].byId.get(m.id) || []).some(y => y.p === 'essence' || y.p === 'perfect_essence');
        for (const x of sol.mods) {
          const L = x.parts.map(q => flat[q.j]), fr = L.some(l => l.fr), de = L.some(l => l.de) || x.m.p === 'desecrated';
          const cr = L.some(l => l.cr && x === (sol.mods.find(y => y.parts.some(q => flat[q.j] === l) && ess(y.m)) || sol.mods.find(y => y.parts.some(q => flat[q.j] === l))));
          got.push({ m: x.m, fr, de, cr: cr || (!fr && (x.m.p === 'essence' || x.m.p === 'perfect_essence')), text: x.parts.map(q => q.text).join(' / '), parts: x.parts.map(q => q.text), raw: L.map(l => l.raw), merged: x.parts.some(q => !q.own) });
        }
        info.mods = got.concat(info.mods);
        for (const j of sol.left) strange.push({ clean: flat[j].clean, l: flat[j].raw, si: flat[j].si });
        info.merged = got.some(x => x.merged || x.parts.length > 1);
        if (sol.p < 0.8 && sol.alt) { const ids = new Set(sol.mods.map(x => x.m.ix)); info.unsure = { p: sol.p, alt: sol.alt.filter(x => !ids.has(x.m.ix)).map(x => x.parts.map(q => q.text).join(' / ') + ' (T' + x.m.tier + ')') }; }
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
      info.quality = quality;
      return info;
    }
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
      const mods = [];
      for (const x of info.mods) {
        if (x.m) mods.push({ m: x.m, fr: !!x.fr, de: !!x.de, cr: !!x.cr });
        else if (x.placeholder) mods.push({ m: unrevealedMod(x.side || cfg.unrevealedSide || SUFFIX), fr: false, de: true });
      }
      const st = { slug: info.slug, base: info.base, ilvl: info.ilvl, rarity: info.rarity === 'magic' ? 'magic' : info.rarity === 'normal' ? 'normal' : 'rare', mods, quality: info.quality || null };
      if (mods.some(isUnrevealed)) {
        const bn = (cfg.bone && OPS.has(cfg.bone) && OPS.get(cfg.bone).slugs && OPS.get(cfg.bone).slugs.includes(info.slug)) ? cfg.bone : defaultBone(info.slug);
        const bone = OPS.get(bn); st.reveal = { floor: (bone && bone.floor) || 1, boss: (cfg.boss && bossOmenOk(cfg.boss, info.slug)) ? cfg.boss : null, bone: bn };
      }
      return st;
    }
    function freshState(slug, baseName, ilvl) {
      const base = G[slug].bases.get(baseName) || [...G[slug].bases.values()][0];
      return { slug, base, ilvl, rarity: 'normal', mods: [] };
    }

    // ---------- strategies ----------
    // Things nobody has listed: inside loose() they cost 0 here, and every plan or reroll that needs one names it in noPrice, so the
    // page can still show it with the cost left out. Outside loose() a missing price rules a route out, so priced routes never compete with them.
    let LOOSE = false; const CEIL = 3;
    const P = n => { const v = price(n); return v == null && LOOSE && n ? 0 : v; };
    const loose = f => { const w = LOOSE; LOOSE = true; try { return f(); } finally { LOOSE = w; } };
    const unlisted = L => [...new Set(L.map(n => (CAT_USE.exec(n) || [])[2] || n))].filter(n => n && n !== REVEAL_OP && price(n) == null);
    // ---------- before you sell: quality, sockets, Divine Orb, sanctifying, corrupting ----------
    // Rules checked 22 Dec 2026 against the game data and poe2brain: quality stops at 20% (more on bases that say so) and a use adds 5 / 2 / 1% on
    // a normal / magic / rare item (more at low item levels); two sockets on body armour and two-handers, one on other armour and weapons;
    // Sanctification multiplies every value by 0.78 to 1.22 and locks the item; a Vaal Orb has four equally likely results.
    const FIN = {
      armour: /^(Body_Armours|Helmets|Gloves|Boots|Shields|Foci|Bucklers|Focus)/, martial: /Swords|Axes|Maces|Spears|Claws|Daggers|Quarterstaves|Flails|Bows|Crossbows|Talismans|Traps/, caster: /^(Wands|Staves|Sceptres)/, twoHand: /^Two_Hand|^(Bows|Crossbows|Quarterstaves|Staves|Talismans)/
    };
    /** Where a rolled mod sits in its own range: 0 = the lowest roll, 1 = the highest. null when its numbers are fixed. */
    function rollOf(m, parts, q, kind) {
      const cl = m._cl || []; let s = 0, n = 0;
      cl.forEach((c, k) => { const v = valuesOf(parts[k] || ''); c.r.forEach((r, i) => { if (r[1] - r[0] < 1e-9 || v[i] === undefined) return; const raw = v[i] / q, x = q && kind && QUAL[kind].test(parts[k].toLowerCase()) && raw >= r[0] * 0.97 && raw <= r[1] * 1.03 ? raw : v[i]; s += Math.max(0, Math.min(1, (x - r[0]) / (r[1] - r[0]))); n++; }); });
      return n ? s / n : null;
    }
    function finish(text, info, targets, value) {
      if (!info || !info.base || !G[info.slug].loaded || info.rarity === 'unique') return null;
      const slug = info.slug, out = { locked: info.locked || (info.corrupted ? 'Corrupted' : null), rarity: info.rarity }, per = info.rarity === 'normal' ? 5 : info.rarity === 'magic' ? 2 : 1;
      const T = String(text || ''), mods = info.mods.filter(x => x.m), n = c => (P(c) == null ? null : P(c));
      const armour = FIN.armour.test(slug), caster = FIN.caster.test(slug), martial = !caster && FIN.martial.test(slug), grp = catGroup(slug);
      const want = x => !(targets || []).length || targets.some(t => t.ids.has(x.m.id));
      // quality
      const qm = /^Quality(?: \(([^)]*)\))?:\s*\+?(\d+)%/im.exec(T), has = qm ? Number(qm[2]) : 0;
      const more = [...info.implicits.map(x => x.text), ...implicitsOf(info.base.n)].map(t => /\+(\d+)% to Maximum Quality/i.exec(t)).filter(Boolean)[0], max = 20 + (more ? Number(more[1]) : 0);
      let orb = armour ? "Armourer's Scrap" : martial ? "Blacksmith's Whetstone" : caster ? "Arcanist's Etcher" : null, gain = null, from = has;
      if (armour) gain = 'defences'; else if (martial) { gain = 'physical damage'; out.physWeapon = mods.some(x => /physical damage/i.test(x.m.txt) && !/leech/i.test(x.m.txt) && want(x)); } else if (caster) gain = 'the skill it grants';
      else if (grp) {
        // the catalyst that lifts the most of the mods worth having
        const sc = Object.entries(CATALYSTS[grp]).map(([nm, fams]) => ({ nm, L: mods.filter(x => want(x) && !x.fr && fams.includes(baseFam(x.m.fam))) })).filter(x => x.L.length && n(x.nm) != null).map(x => Object.assign(x, { w: x.L.reduce((s, y) => s + (value ? value(y.m.fam) : 1), 0) })).sort((a, b) => b.w - a.w || n(a.nm) - n(b.nm))[0];
        if (sc) { orb = sc.nm; gain = sc.L.map(x => x.text).join(', '); out.lifts = sc.L.length; from = info.quality && info.quality.name === sc.nm ? has : 0; if (has && !from) out.swaps = info.quality ? info.quality.name : 'other quality'; }
      }
      if (orb) { const uses = Math.ceil(Math.max(0, max - from) / per); out.quality = { orb, from, has, max, uses, gain, cost: n(orb) == null ? null : uses * n(orb) }; }
      // sockets
      if (armour || martial || /^(Wands|Staves)/.test(slug)) {
        const sm = /^(?:Rune )?Sockets:\s*(.*)$/im.exec(T), have = sm ? (sm[1].match(/S/gi) || []).length : 0, cap = /^Body_Armours/.test(slug) || FIN.twoHand.test(slug) ? 2 : 1;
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
      let c = name === REVEAL_OP ? 0 : P(name); if (c == null) return null;
      for (const o of omens || []) { const cu = CAT_USE.exec(o), p1 = cu ? P(cu[2]) : null, p = cu ? (p1 == null ? null : p1 * Number(cu[1])) : P(o); if (p == null) return null; c += p; }
      return c;
    }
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
    /** The side with no missing target on it, when all of them are on the other one. */
    function blockSide(miss) { const p = miss.some(t => t.side === PREFIX), s = miss.some(t => t.side === SUFFIX); return p && !s ? SUFFIX : s && !p ? PREFIX : null; }
    function missingTargets(state, targets) { return targets.filter(t => !targetSatisfied(state, t)); }
    function openOn(state) { const [mp, ms] = maxSlots(state, 'rare'); const [pc, sc] = counts(state); return { prefix: mp - pc, suffix: ms - sc }; }

    /** Strategy descriptor. params:
     *  opener: 'alch' | 'tar' | 'ess:<essenceName>'; t: exalt tier 0-2; tc: chaos tier 0-2; sided: bool;
     *  fix: 'none'|'annul'|'chaos'; whittle: bool; erase: bool; fracture: bool;
     *  desec: null | {bone, boss, sided, echoes, reset} ; */
    /** The route as ordered steps: [{op, omens:[...], note}] with exact orb and omen names. */
    /** With U (what the simulation did, see noteUse) only the parts the item really needs are listed, in the order they come up. */
    function strategyParts(p, np, U) {
      const parts = []; const oneOf = a => a.join(' or ');
      const add = (k, op, omens, note) => parts.push({ k, op, omens: omens || [], note: note || '' });
      const om = (l, any) => (l && l.length ? [oneOf(l)] : np && U ? [] : [any]);
      if (p.desec && p.desec.reveal) add('desec', REVEAL_OP, p.desec.echoes ? [OM.echoes] : []);
      else if (p.desec) {
        const oms = [];
        if (p.desec.sided) oms.push(...om(np && np.necro, 'Omen of Sinistral/Dextral Necromancy'));
        if (p.desec.boss) oms.push(BOSS_OMEN[p.desec.boss]);
        if (p.desec.echoes) oms.push(OM.echoes);
        add('desec', 'Desecrate: ' + p.desec.bone, oms, p.desec.reset && (!U || np.light) ? 'redo a useless reveal with Orb of Annulment + ' + OM.light : '');
      }
      if (p.opener === 'alch') add('open', 'Orb of Alchemy');
      else if (p.opener === 'tar') { add('open', TIER_NAMES.transmute[p.to]); add('open', TIER_NAMES.augment[p.to]); add('open', TIER_NAMES.regal[p.to]); }
      else if (p.opener && p.opener.startsWith('ess:')) { add('open', TIER_NAMES.transmute[0]); add('open', p.opener.slice(4)); }
      if (p.fracture) add('frac', 'Fracturing Orb');
      if (p.forcedOp && p.cryst) add('prep', TIER_NAMES.exalt[p.t], np && !np.exalt.length ? [] : ['Omen of Sinistral/Dextral Exaltation'], 'only if there is no junk mod yet: adds one on the side away from the target');
      if (p.free) add('free', p.free.op, p.free.annul ? om(np && np.annul, 'Omen of Sinistral/Dextral Annulment') : [], p.free.up ? 'on the essence mod: up a tier, fractured, and the slot is free again' : p.free.annul ? 'takes the essence mod off, so its slot is free again' : 'on the essence mod: swaps it for a fractured one, so its slot is free again');
      if (p.forcedOp) add('forced', p.forcedOp, p.cryst ? om(np && np.cryst, 'Omen of Sinistral/Dextral Crystallisation') : [], 'removes a random ' + (p.cryst && np && np.cryst.length === 1 ? (np.cryst[0] === OM.sinCryst ? 'prefix' : 'suffix') : p.cryst && !(np && U && !np.cryst.length) ? 'mod on the omen\'s side' : 'mod') + ' and adds the target mod');
      if (p.blk) add('blk', 'Exalted Orb', [np && np.fill ? np.fill : 'Omen of Sinistral/Dextral Exaltation'], 'blocking: fills the side you want nothing on');
      if (p.cat) add('cat', TIER_NAMES.exalt[p.t], p.catN ? [CAT_OMEN, p.catN + ' × ' + p.cat] : [CAT_OMEN], p.catN ? 'the catalysts go on first; one orb' : 'uses the ' + p.cat + ' quality already on it; one orb');
      add('fill', TIER_NAMES.exalt[p.t], (p.sided && !(np && !np.exalt.length) ? [np && np.exalt.length ? (np.exalt.length > 1 && np.exaltFirst && np.exalt.includes(np.exaltFirst) ? np.exaltFirst + ' first, then ' + np.exalt.find(n => n !== np.exaltFirst) : oneOf(np.exalt)) : 'Omen of Sinistral/Dextral Exaltation'] : []).concat(p.dbl && !(np && !np.dbl) ? [DBL_OMEN] : []), p.dbl && !(np && !np.dbl) ? 'two mods an orb while two slots are open' : '');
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
      return strategyParts(p, np, U).map(x => x.op + (x.omens.length ? ' + ' + x.omens.join(' + ') : '') + (x.note ? ' (' + x.note + ')' : '')).join(' → ');
    }
    /** Does a route avoid everything the user left out? ex = {omens, desec, forge, essence, fracture}. A reveal of an unrevealed mod cannot be skipped. */
    function allowedRoute(p, ex) {
      if (!ex) return true;
      const d = p.desec && !p.desec.reveal ? p.desec : null;
      if (ex.omens && (p.sided || p.blk || p.dbl || p.cat || p.cryst || p.whittle || p.erase || p.fix === 'annul' || (p.desec && (p.desec.echoes || (d && (d.sided || d.boss || d.reset)))))) return false;
      if (ex.desec && d) return false;
      if (ex.forge && (p.forge != null || (p.free && !p.free.annul))) return false;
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
          if (p.desec.sided) out.necro = sidesOf(dm).filter(sd => addOmenNeeded(state, sd)).map(sd => sideOmen('necro', sd));
          if (p.desec.boss) { out.boss = BOSS_OMEN[p.desec.boss]; out.bossTargets = pool.filter(t => t.desecOnly); }
          out.light = !!p.desec.reset;
        }
      }
      return out;
    }

    /** Policy: given the state, return the next action {op, omens} or null to stop. */
    function policy(p, ctx, state) {
      const { targets } = ctx;
      const miss = missingTargets(state, targets);
      if (!miss.length) return null;
      if (state.mods.some(isUnrevealed)) return { op: REVEAL_OP, omens: p.desec && p.desec.echoes ? [OM.echoes] : [] };
      // ---- bring item to rare ----
      if (state.rarity === 'normal') {
        if (p.opener === 'alch') return { op: 'Orb of Alchemy', omens: [] };
        if (p.opener && p.opener.startsWith('ess:')) return { op: TIER_NAMES.transmute[p.to], omens: [] };
        return { op: TIER_NAMES.transmute[p.to], omens: [] };
      }
      if (state.rarity === 'magic') {
        if (p.opener && p.opener.startsWith('ess:')) return { op: p.opener.slice(4), omens: [] };
        if (state.mods.length < 2 && p.augMagic !== false) {
          // augment only if it can still help (open slot exists in magic)
          const [pc, sc] = counts(state);
          if (pc < 1 || sc < 1) return { op: TIER_NAMES.augment[p.to], omens: [] };
        }
        return { op: TIER_NAMES.regal[p.to], omens: [] };
      }
      // ---- rare ----
      const open = openOn(state);
      // fracture lock
      if (p.fracture && !state.mods.some(x => x.fr) && state.mods.filter(x => !x.de).length >= 4 &&
        state.mods.some(x => targets.some(t => t.ids.has(x.m.id)))) return { op: 'Fracturing Orb', omens: [] };
      // desecration prelude: any missing target can be offered in the Well of Souls pick-of-three
      if (p.desec && !p.desec.reveal && !state.mods.some(x => x.de)) {
        const dm = miss.filter(t => open[t.side] > 0 && ctx.inDesecPool.get(t));
        if (dm.length) {
          const t = dm[0]; const sd = t.side;
          const omens = [];
          if (p.desec.sided && addOmenNeeded(state, sd)) omens.push(sideOmen('necro', sd));
          if (p.desec.boss) omens.push(BOSS_OMEN[p.desec.boss]);
          if (p.desec.echoes) omens.push(OM.echoes);
          return { op: p.desec.bone, omens };
        }
      }
      // reset a useless desecrated mod
      if (p.desec && p.desec.reset && state.mods.some(x => x.de) && !state.mods.some(x => x.de && targets.some(t => t.ids.has(x.m.id)))) {
        // need an annul with Omen of Light
        return { op: 'Orb of Annulment', omens: [OM.light] };
      }
      // Alloy / Perfect Essence: removes a mod and adds its own guaranteed mod. Use it once a junk mod is there to remove,
      // with a Crystallisation omen pointing the removal at the side that has junk (on the forced mod's side if that is full).
      if (p.forcedOp) {
        const fop = OPS.get(p.forcedOp), fm = fop && forcedMod(state, fop, wantSet(missingTargets(state, targets)));
        if (fm && miss.some(t => t.ids.has(fm.id)) && hasCrafted(state)) {
          // the one essence slot is taken: free it if this route does that, otherwise this mod can only come from the other orbs
          const x = state.mods[craftedIdx(state)], locked = state.mods.some(y => y.fr);
          if (p.free && p.free.annul) { if (!x.fr) return { op: p.free.op, omens: p.free.sided && removeOmenNeeded(state, x.m.side) ? [sideOmen('annul', x.m.side)] : [], k: 'free' }; }
          else if (p.free && !locked) return { op: p.free.op, omens: [], k: 'free' };
        } else if (fm && miss.some(t => t.ids.has(fm.id))) {
          const junk = sd => state.mods.filter(x => !x.fr && x.m.side === sd && !targets.some(t => t.ids.has(x.m.id))).length;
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
    function addUse(A, B) {
      const out = { N: A.N + B.N, k: {} };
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
      return Object.keys(U.k).filter(k => useOf(U, k)).sort((a, b) => U.k[a].at / U.k[a].runs - U.k[b].at / U.k[b].runs || (a < b ? -1 : 1))
        .map(k => k + ':' + Object.keys(U.k[k].ops).sort().join('+') + '|' + Object.keys(U.k[k].omens).sort().join('+')).join(' > ');
    }
    function runOnce(p, ctx, start, rng, capEx, maxSteps, U) {
      let s = start, cost = 0, steps = 0; const trail = [], seen = {}; ctx.chaosUsed = 0;
      while (steps < maxSteps) {
        if (allSatisfied(s, ctx.targets)) return { success: true, cost, steps, state: s, trail };
        const a = policy(p, ctx, s); if (!a) break;
        const c0 = opCost(a.op, a.omens); if (c0 == null) return { success: false, cost, steps, state: s, trail, unpriced: true };
        const c = c0 * (a.marks ? a.marks.length : 1);
        let r;
        if (a.marks) { const f = forgeMany(s, (OPS.get(a.op) || {}).floor || 1, a.marks, rng); r = f ? { state: f, ok: true } : { state: s, ok: false }; }
        else r = applyOp(s, a.op, a.omens, rng, ctx.want, a.k);
        if (!r.ok) break;
        if (U) noteUse(U, seen, stepKind(p, s, a), a, steps);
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
      const left = new Float64Array(N), fails = [], used = { N, k: {} }; let leftSum = 0;
      const rng = mulberry32(seed); const costs = new Float64Array(N); const ok = new Uint8Array(N); let succ = 0, sum = 0, capped = 0, unp = 0, won = 0; let stepSum = 0;
      let exampleTrail = null, succStepSum = 0, chaosMax = 0;
      for (let i = 0; i < N; i++) {
        const r = runOnce(p, ctx, start, rng, capEx, maxSteps || 120, used); if ((ctx.chaosUsed || 0) > chaosMax) chaosMax = ctx.chaosUsed;
        costs[i] = r.cost; sum += r.cost; stepSum += r.steps; if (r.success) { ok[i] = 1; succ++; if (ctx.win) won += ctx.win(r.state); succStepSum += r.steps; if (!exampleTrail || r.steps < exampleTrail.length) exampleTrail = r.trail.slice(0, 40); } if (r.capped) capped++; if (r.unpriced) unp++;
        if (!r.success) { const v = left[i] = ctx.leftOver ? ctx.leftOver(r.state) : 0; leftSum += v; if (fails.length < 200) fails.push(r.state); }
      }
      return { N, used, left, win: succ ? won / succ : 0, leftMean: succ < N ? leftSum / (N - succ) : 0, fails, chaosMax, p: succ / N, meanCost: sum / N, costs, ok, capped: capped / N, unpriced: unp > 0, meanSteps: stepSum / N, succSteps: succ ? succStepSum / succ : null, exampleTrail };
    }

    function pct(arr, q) { if (!arr.length) return null; const a = Array.from(arr).sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(q * a.length))]; }

    /** One attempt from the current item (A0) repeated until success.
     *  Every failure costs `restartEx` (price of a replacement starting item minus what the failed one sells for). */
    function combine(A0, restartEx, budgetEx, seed, M, capEx, S) {
      const p0 = A0.p, c0 = A0.meanCost, again = S == null || !A0.left ? null : j => Math.max(0, S - A0.left[j]);
      if (again) { let q = 0, n = 0; for (let j = 0; j < A0.N; j++) if (!A0.ok[j]) { q += again(j); n++; } restartEx = n ? q / n : 0; }
      const out = { p0, c0, restartEx, expected: p0 > 0 ? (c0 + (1 - p0) * restartEx) / p0 : null };
      const cap = capEx || Infinity;
      const rng = mulberry32(seed ^ 0x9e3779b9); const totals = new Float64Array(M); let within = 0, reach = 0;
      for (let m = 0; m < M; m++) {
        let tot = 0, done = false, guard = 0;
        while (!done && tot <= cap && guard++ < 800) {
          const j = Math.floor(rng() * A0.N); tot += A0.costs[j]; if (A0.ok[j]) { done = true; break; }
          tot += again ? again(j) : restartEx;
        }
        if (done && tot <= cap) { totals[m] = tot; reach++; if (tot <= budgetEx) within++; } else totals[m] = Infinity;
      }
      out.reach = reach / M; out.withinBudget = within / M;
      const q = Array.from(totals).sort((x, y) => x - y); const at = f => { const v = q[Math.min(q.length - 1, Math.floor(f * q.length))]; return isFinite(v) ? v : null; };
      out.p50 = at(0.5); out.p80 = at(0.8); out.p95 = at(0.95);
      return out;
    }

    function enumerateStrategies(state, targets, opts) {
      const out = []; const slug = state.slug;
      const needsRare = state.rarity !== 'rare';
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
      } else if (state.rarity === 'magic') {
        openers.push({ opener: 'tar', to: 0 }, { opener: 'tar', to: 1 });
        for (const op of DATA.operators) {
          if (op.kind !== 'regular_essence' || !op.forced[slug]) continue;
          const fm = forcedMod({ slug, base: state.base, mods: [] }, op, wantSet(targets));
          if (!targets.find(t => t.ids.has(fm.id)) || P(op.name) == null) continue;
          openers.push({ opener: 'ess:' + op.name, to: 0 });
        }
      } else openers.push({ opener: null, to: 0 });
      const desecOptions = state.mods.some(isUnrevealed) ? [{ reveal: true, echoes: false }, { reveal: true, echoes: true }] : [null];
      for (const o of openers) for (const t of [0, 1, 2]) for (const sided of [false, true]) {
        for (const fix of ['none', 'annul', 'chaos']) {
          const tcs = fix === 'chaos' ? [0, 1, 2] : [0];
          for (const tc of tcs) for (const whittle of (fix === 'chaos' ? [false, true] : [false])) for (const erase of (fix === 'chaos' && sided ? [false, true] : [false])) {
            for (const fracture of (fix === 'chaos' ? [false, true] : [false])) for (const desec of desecOptions) {
              const p = { opener: o.opener, to: o.to || 0, t, tc, sided, fix, whittle, erase, fracture, desec };
              if (!allowedRoute(p, opts && opts.exclude)) continue;
              p.name = strategyName(p); out.push(p);
            }
          }
        }
      }
      // Blocking routes: only when everything missing is on one side, the other side has room and the better orbs cost enough to be worth steering
      const off = state.rarity === 'rare' ? blockSide(missingTargets(state, targets)) : targets.length ? blockSide(targets) : null;
      if (off && (state.rarity !== 'rare' || openOn(state)[off] > 0) && P(sideOmen('exalt', off)) != null) {
        for (const o of openers) for (const t of [1, 2]) for (const [fix, tc] of [['none', 0], ['chaos', 0], ['chaos', 1]]) for (const desec of desecOptions) {
          const p = { opener: o.opener, to: o.to || 0, t, tc, sided: false, fix, whittle: false, erase: false, fracture: false, desec, blk: true };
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
        const p = Object.assign({ opener: o.opener, to: o.to || 0, t, tc, sided, fix, whittle: false, erase: false, fracture: false, desec }, x);
        if (!allowedRoute(p, opts && opts.exclude)) continue;
        p.name = strategyName(p); out.push(p);
      }
      // Alloys and Perfect Essences whose guaranteed mod is a missing target, plain or with a Crystallisation omen
      const crystOk = P(OM.sinCryst) != null && P(OM.dexCryst) != null;
      for (const op of DATA.operators) {
        if (op.kind !== 'perfect_essence_or_alloy' || !op.forced || !op.forced[slug] || P(op.name) == null) continue;
        const fm = forcedMod({ slug, base: state.base, mods: [] }, op, wantSet(targets));
        if (!fm || !targets.some(t => t.ids.has(fm.id))) continue;
        for (const o of openers) for (const free of freeWays(state, targets, o.opener)) for (const t of [0, 1]) for (const cryst of (crystOk ? [false, true] : [false])) {
          const p = { opener: o.opener, to: o.to || 0, t, tc: 0, sided: false, fix: 'none', whittle: false, erase: false, fracture: false, desec: desecOptions[0], forcedOp: op.name, cryst, free };
          if (!allowedRoute(p, opts && opts.exclude)) continue;
          p.name = strategyName(p); out.push(p);
        }
      }
      return out;
    }
    /** How a route can come to use an alloy or Perfect Essence: [null] when the essence slot is free, otherwise each way to free it. */
    function freeWays(state, targets, opener) {
      const first = !!opener && opener.startsWith('ess:'), ci = craftedIdx(state);
      if (!first && ci < 0) return [null];
      const out = [], x = ci >= 0 ? state.mods[ci] : null, wanted = first || (x && targets.some(t => t.ids.has(x.m.id))), locked = state.mods.some(y => y.fr);
      const ok = o => o && P(o.name) != null && !(o.maxIlvl != null && state.ilvl > o.maxIlvl);
      const up = upgradeOpFor(state.slug);
      if (wanted) { if (!locked && ok(up)) out.push({ op: up.name, up: true }); return out; }
      if (!locked) for (const o of forgeOpsFor(state.slug)) if (ok(o)) out.push({ op: o.name });
      if (!x.fr) { out.push({ op: 'Orb of Annulment', annul: true }); if (P(sideOmen('annul', x.m.side)) != null && removeOmenNeeded(state, x.m.side)) out.push({ op: 'Orb of Annulment', annul: true, sided: true }); }
      return out;
    }
    function ctx_desecHas(slug, t) {
      for (const m of G[slug].pools.desecrated) if (t.ids.has(m.id)) return true;
      return false;
    }
    function bossesFor(slug, ts) {
      const b = new Set();
      for (const t of ts) for (const m of G[slug].pools.desecrated) if (t.ids.has(m.id) && m.boss) b.add(m.boss);
      return [...b];
    }

    /** Desecration heads to try on top of the best repair/fill tails. */
    function desecVariants(state, targets) {
      if (state.mods.some(x => x.de)) return [];            // an item can carry only one bone-desecrated modifier
      const slug = state.slug; const ctx = buildCtx(state, targets);
      const cand = targets.filter(t => ctx.inDesecPool.get(t)); if (!cand.length) return [];
      const bones = bonesFor(slug).filter(b => !(b.maxIlvl != null && state.ilvl > b.maxIlvl)).map(b => b.name).filter(b => P(b) != null);
      const onlyDesec = cand.filter(t => t.desecOnly);
      const bosses = onlyDesec.length === cand.length ? bossesFor(slug, onlyDesec).filter(b => bossOmenOk(b, slug)) : [];
      const out = [];
      for (const bone of bones) for (const sided of [false, true]) for (const echoes of [false, true]) for (const boss of [null].concat(bosses.length === 1 ? bosses : [])) for (const reset of (onlyDesec.length ? [false, true] : [false])) {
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
      return { targets, want: wantSet(targets), desecIds, inDesecPool, missIds: s => wantSet(missingTargets(s, targets)) };
    }

    /** Generator: yields progress fractions, returns {ranked, evaluated}. opts (all values in Exalted unless *Div):
     *  budgetDiv, capDiv, n1, n2, keep, currentValueDiv (S), salvageDiv (F), valueDiv (V or null), rankBy: 'cps'|'ev'|'budget'|'p0' */
    function* planSteps(state, targets, opts) {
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
      const all = enumerateStrategies(state, targets, opts), dropped = [];
      const results = []; const n1 = opts.n1 || 150;
      for (let i = 0; i < all.length; i++) {
        const p = all[i];
        ctx.chaosUsed = 0; const a0 = policy(p, ctx, state);
        if (!a0 && !allSatisfied(state, targets)) { if (i % 8 === 0) yield 0.35 * i / all.length; continue; }
        const sim = simulate(p, ctx, state, n1, 1000 + i, capEx, 80);
        if (sim.unpriced) dropped.push(p); else results.push({ p, prelim: sim.p > 0 ? (sim.meanCost + (1 - sim.p) * again(sim)) / sim.p : Infinity, p1: sim.p, used: sim.used });
        if (i % 4 === 0) yield 0.35 * i / all.length;
      }
      results.sort((a, b) => a.prelim - b.prelim);
      // phase B: put a desecration head in front of the strongest fill/repair tails
      let evaluated = all.length;
      const variants = (opts.exclude && opts.exclude.desec) ? [] : desecVariants(state, targets);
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
          if (sim.unpriced) dropped.push(p); else results.push({ p, prelim: sim.p > 0 ? (sim.meanCost + (1 - sim.p) * again(sim)) / sim.p : Infinity, p1: sim.p, used: sim.used });
          if (++k % 4 === 0) yield 0.35 + 0.1 * k / total;
        }
        results.sort((a, b) => a.prelim - b.prelim);
      }
      // phase C: Conquerors of Wraeclast Forgemark (swap a junk mod for a fractured reveal) on top of the strongest tails
      const forgeNames = forgeOpsFor(state.slug).map(o => ({ nm: o.name, i: o.forgeTier })).filter(f => P(f.nm) != null && !(FORGE_TIERS[f.i].maxIlvl != null && state.ilvl > FORGE_TIERS[f.i].maxIlvl));
      if (forgeNames.length && !(opts.exclude && opts.exclude.forge)) {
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
            const p = Object.assign({}, tail, { forge: f.i, forgeName: f.nm, fracture: false }); if (!allowedRoute(p, opts.exclude)) continue; p.name = strategyName(p); evaluated++;
            const simF = simulate(p, ctx, state, Math.max(70, Math.floor(n1 * 0.7)), 9000 + kf++, capEx, 80);
            if (!simF.unpriced) results.push({ p, prelim: simF.p > 0 ? (simF.meanCost + (1 - simF.p) * again(simF)) / simF.p : Infinity, p1: simF.p, used: simF.used });
            if (forgeVictims(state, ctx.want).length > 1 || state.mods.length < 6) {   // marking every unwanted mod: more slots rerolled for more forgemarks
              const pa = Object.assign({}, p, { forgeAll: true }); pa.name = strategyName(pa); evaluated++;
              const simA = simulate(pa, ctx, state, Math.max(70, Math.floor(n1 * 0.7)), 9500 + kf, capEx, 80);
              if (!simA.unpriced) results.push({ p: pa, prelim: simA.p > 0 ? (simA.meanCost + (1 - simA.p) * again(simA)) / simA.p : Infinity, p1: simA.p, used: simA.used });
            }
            if (kf % 4 === 0) yield 0.45;
          }
          results.sort((a, b) => a.prelim - b.prelim);
        }
      }
      // Routes that made the same moves are one craft here ("bone, essence, exalts" is just "essence" on a full item): keep the plainest.
      { const by = new Map(), size = r => strategyParts(r.p).reduce((s, x) => s + 1 + x.omens.length, 0);
        for (const r of results) { if (r.prelim === Infinity) continue; const k = useKey(r.used) + (r.p.forgeAll ? ' | all marked' : ''), o = by.get(k); r.size = size(r); if (!o || r.size < o.size) by.set(k, r); }
        const only = new Set(by.values()); for (let i = results.length - 1; i >= 0; i--) if (results[i].prelim !== Infinity && !only.has(results[i])) results.splice(i, 1); }
      const finalists = []; const seen = new Set(); const keep = opts.keep || 12;
      for (const r of results) { if (r.prelim === Infinity || seen.has(r.p.name)) continue; seen.add(r.p.name); finalists.push(r); if (finalists.length >= keep) break; }
      // keep a few of the highest single-attempt success rates too (they matter when the budget is tight)
      const byP = results.filter(r => r.p1 > 0 && !seen.has(r.p.name)).sort((a, b) => b.p1 - a.p1);
      for (const r of byP) { if (seen.has(r.p.name)) continue; seen.add(r.p.name); finalists.push(r); if (finalists.length >= keep + 4) break; }
      // Always keep the best omen route and the best Forgemark route as options, even when they cost more than the
      // leaders: the page then shows what they would cost instead of silently leaving them out (asked 21 Dec 2026).
      const usesOmens = (p, U) => { const np = omenPlan(p, state, targets, U); return !!(np.exalt.length || np.erase.length || np.annul.length || np.necro.length || np.cryst.length || np.boss || np.echoes || np.light || np.whittle || np.fill || np.dbl || np.cat); };
      for (const pick of [r => usesOmens(r.p, r.used), r => useOf(r.used, 'forge')]) {
        if (finalists.some(pick)) continue;
        const best = results.find(r => r.prelim !== Infinity && pick(r) && !seen.has(r.p.name));
        if (best) { seen.add(best.p.name); finalists.push(best); }
      }
      const n2 = opts.n2 || 1500; const ranked = [];
      const wilson = (k, n) => { if (!n) return [0, 1]; const z = 1.645, ph = k / n, d = 1 + z * z / n, c = ph + z * z / (2 * n), h = z * Math.sqrt(ph * (1 - ph) / n + z * z / (4 * n * n)); return [Math.max(0, (c - h) / d), Math.min(1, (c + h) / d)]; };
      const key = {
        fit: r => r.A0.p > 0 ? (r.A0.meanCost + (1 - r.A0.p) * (S - r.A0.left + H)) / r.A0.p : Infinity,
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
      const settle = L => { if (ctx.win && L.length) { const top = CEIL * (S + Math.min(...L.map(r => r.comb.expected == null ? Infinity : r.comb.expected))); for (const r of L) money0(r, top); } L.sort((a, b) => key(a) - key(b)); };
      const finish = (p, A0, seed) => {
        const comb = combine(A0, restartEx, budgetEx, seed, 3000, capEx, S);
        ctx.chaosUsed = 0; const first = policy(p, ctx, state);
        const k = Math.round(A0.p * A0.N), ci = wilson(k, A0.N);
        const np = omenPlan(p, state, targets, A0.used);
        const r = { p, name: p.name, title: strategyName(p, np, A0.used), parts: strategyParts(p, np, A0.used), omens: np, used: A0.used, sim: A0, A0: { p: A0.p, left: A0.leftMean, fails: opts.keepFails ? A0.fails : undefined, lo: ci[0], hi: ci[1], N: A0.N, chaosMax: A0.chaosMax || 0, meanCost: A0.meanCost, capped: A0.capped, meanSteps: A0.meanSteps, succSteps: A0.succSteps }, comb, first, exampleTrail: A0.exampleTrail };
        r.raw = A0.win; money0(r);   // win: what a finished one sells for, typed or estimated from the items this route really makes; evLo: the profit if estimates are twice too high
        return r;
      };
      for (let i = 0; i < finalists.length; i++) {
        const p = finalists[i].p;
        ranked.push(finish(p, simulate(p, ctx, state, n2, 7000 + i, capEx, 120), 4242 + i));
        yield 0.45 + 0.35 * (i + 1) / finalists.length;
      }
      settle(ranked);
      if (opts.onPartial) opts.onPartial(ranked.map(r => Object.assign({}, r, { sim: undefined, partial: true })));
      // refine the leaders: more samples tighten the success-rate estimate
      const topN = Math.min(opts.refine == null ? 4 : opts.refine, ranked.length);
      for (let i = 0; i < topN; i++) {
        const old = ranked[i], p = old.p; const extra = simulate(p, ctx, state, opts.n3 || 3000, 31000 + i, capEx, 120);
        const A = old.sim, N = A.N + extra.N, costs = new Float64Array(N), ok = new Uint8Array(N), left = new Float64Array(N); left.set(A.left, 0); left.set(extra.left, A.N); costs.set(A.costs, 0); costs.set(extra.costs, A.N); ok.set(A.ok, 0); ok.set(extra.ok, A.N);
        let succ = 0, sum = 0; for (let j = 0; j < N; j++) { succ += ok[j]; sum += costs[j]; }
        let lf = 0; for (let j = 0; j < N; j++) lf += left[j];
        const merged = { N, used: addUse(A.used, extra.used), win: succ ? (A.win * A.p * A.N + extra.win * extra.p * extra.N) / succ : 0, left, leftMean: succ < N ? lf / (N - succ) : 0, fails: A.fails, chaosMax: Math.max(A.chaosMax || 0, extra.chaosMax || 0), p: succ / N, meanCost: sum / N, costs, ok, capped: (A.capped * A.N + extra.capped * extra.N) / N, meanSteps: (A.meanSteps * A.N + extra.meanSteps * extra.N) / N, succSteps: extra.succSteps || A.succSteps, exampleTrail: A.exampleTrail || extra.exampleTrail };
        ranked[i] = finish(p, merged, 4242 + i);
        yield 0.8 + 0.2 * (i + 1) / topN;
      }
      settle(ranked);
      for (const r of ranked) delete r.sim;
      // a route whose omen is never needed on this item reads the same as the plain one: keep the better of the two
      { const seenT = new Set(); for (let i = 0; i < ranked.length; i++) { if (seenT.has(ranked[i].title)) { ranked.splice(i, 1); i--; } else seenT.add(ranked[i].title); } }
      // The best routes that need something with no price, unless a priced one is as likely and costs no more even with that left out
      const unpriced = [];
      if (opts.unpriced) {
        const id = q => JSON.stringify(Object.assign({}, q, { name: 0 })), had = new Set(all.map(id)), hadV = new Set(variants.map(id)), best = new Map();
        const tail = (ranked[0] || {}).p || { opener: state.rarity === 'rare' ? null : state.rarity === 'normal' ? 'alch' : 'tar', to: 0, t: 1, tc: 0, sided: false, fix: 'none', whittle: false, erase: false, fracture: false, desec: null };
        const more = loose(() => {
          const L = enumerateStrategies(state, targets, opts).filter(q => !had.has(id(q)));
          if (!(opts.exclude && opts.exclude.desec)) for (const v of desecVariants(state, targets)) if (!hadV.has(id(v))) L.push(Object.assign({}, tail, { desec: v }));
          if (!state.mods.some(x => x.fr)) for (const f of forgeOpsFor(state.slug)) if (price(f.name) == null && !(f.maxIlvl != null && state.ilvl > f.maxIlvl)) L.push(Object.assign({}, tail, { forge: f.forgeTier, forgeName: f.name, fracture: false }));
          return L.filter(q => allowedRoute(q, opts.exclude));
        }).concat(dropped).slice(0, 240);
        for (let i = 0; i < more.length; i++) {
          const p = more[i], sim = loose(() => { p.name = strategyName(p); return simulate(p, ctx, state, 60, 12000 + i, capEx, 80); }); evaluated++;
          const np = unlisted(Object.values(sim.used.k).flatMap(u => Object.keys(u.ops).concat(Object.keys(u.omens))));
          if (np.length && sim.p) { const k = np.sort().join('|'), prelim = (sim.meanCost + (1 - sim.p) * again(sim)) / sim.p, o = best.get(k); if (!o || prelim < o.prelim) best.set(k, { p, np, prelim }); }
          if (i % 8 === 0) yield 0.99;
        }
        for (const b of [...best.values()].sort((x, y) => x.np.length - y.np.length || x.prelim - y.prelim).slice(0, 6)) {
          const r = loose(() => finish(b.p, simulate(b.p, ctx, state, n2, 13000, capEx, 120), 4242)), cost = x => x.comb.expected == null ? Infinity : x.comb.expected; delete r.sim;
          if (r.A0.p > 0 && !ranked.some(x => x.A0.p >= r.A0.p - 0.005 && cost(x) <= cost(r) * 1.02)) unpriced.push(Object.assign(r, { noPrice: b.np }));
          if (unpriced.length > 2) break;
          yield 0.99;
        }
      }
      return { ranked, unpriced, evaluated, ctx, restartEx, S, F, V, forgeUnpriced: forgeOpsFor(state.slug).filter(o => P(o.name) == null).map(o => o.name) };
    }
    function planAll(state, targets, opts) { const g = planSteps(state, targets, opts); let r; while (!(r = g.next()).done); return r.value; }
    /** Async runner for the browser: slices work so the page stays responsive. */
    function planAsync(state, targets, opts, onProgress) {
      return new Promise((resolve, reject) => {
        const g = planSteps(state, targets, opts);
        const tick = () => {
          try {
            const t0 = Date.now(); let r;
            do { r = g.next(); if (!r.done && onProgress) onProgress(r.value); } while (!r.done && Date.now() - t0 < 40);
            if (r.done) resolve(r.value); else setTimeout(tick, 0);
          } catch (e) { reject(e); }
        };
        setTimeout(tick, 0);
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
      ideas.forEach((o, i) => { o.label = o.gain != null && o.gain >= 0 ? 'Good on your last check' : i === 0 && o === easy && ideas.length > 1 ? 'Best mods, and easiest' : i === 0 ? 'Best mods' : o === easy ? 'Easiest to finish' : 'Middle ground'; });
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
        let m; if (blood && i === blood.i) { const L = bloodPool(sub, blood.vial); m = L[Math.floor(rng() * L.length)]; } else m = pickEl(sub, { floor }, rng);
        if (!m) return null;
        n.mods[i] = mk(m, { fr: true });
      }
      return n;
    }
    /** What could still lift this item, with no fixed target. good = Set of mod ids worth having. opts: {exclude, maxChaos, n}.
     *  Returns {options, blocked, have, junk, open}: every option is simulated and carries
     *  pGain (ends with more good mods), pLoss (ends with fewer), net (average good mods gained), cost, perGood (cost / net). */
    function rerollOptions(state, good, opts) {
      const R = loose(() => rerolls(state, good, opts)), val = opts && opts.value; if (!val) return R;
      const v0 = val(state), top = CEIL * (v0 + Math.min(...R.options.filter(o => o.pGain > 0 && o.cost > 0 && !o.noPrice.length).map(o => o.cost / o.pGain)));
      for (const o of R.options) if (o.hit > top) { o.dv -= o.pGain * (o.hit - top); o.hit = top; }
      return R;
    }
    function rerolls(state, good, opts) {
      opts = opts || {}; const ex = opts.exclude || {}; const N = opts.n || 1500, wantB = opts.blood || new Set(); if (wantB.size) good = new Set([...good, ...wantB]);
      const isGood = x => !isUnrevealed(x) && good.has(x.m.id);
      const count = s => { let k = 0; for (const x of s.mods) if (isGood(x)) k++; return k; };
      const have = count(state), hidden = state.mods.some(isUnrevealed);
      const junk = []; state.mods.forEach((x, i) => { if (!isGood(x) && !isUnrevealed(x)) junk.push(i); });
      const o0 = openOn(state), open = Math.max(0, o0.prefix) + Math.max(0, o0.suffix);
      const out = { options: [], blocked: {}, have, junk, open, hidden };
      if (state.rarity !== 'rare') return out;
      const usable = op => op && P(op.name) != null && !(op.maxIlvl != null && state.ilvl > op.maxIlvl);
      /** steps: [{op, omens, marks}] played in order; a step that cannot be used ends the run there. */
      const run = (kind, steps, extra) => {
        let cost = 0;
        const priceOf = st => { const c = opCost(st.op, st.omens); if (c == null) return null; if (!st.blood) return c * (st.marks ? st.marks.length : 1); return st.op === st.blood.vial ? c : P(st.blood.vial) == null ? null : c * (st.marks.length - 1) + P(st.blood.vial); };
        for (const st of steps) { const c = priceOf(st); if (c == null) return; cost += c; }
        const rng = mulberry32(4242), val = opts.value, v0 = val ? val(state) : 0; let gain = 0, loss = 0, sum = 0, spent = 0, dv = 0, hv = 0; const fams = new Map();
        for (let i = 0; i < N; i++) {
          let s = state;
          for (const st of steps) {
            let r;
            if (st.marks) { const f = forgeMany(s, (OPS.get(st.op) || {}).floor || 1, st.marks, rng, st.blood); r = f ? { state: f, ok: true } : { ok: false }; }
            else r = applyOp(s, st.op, st.omens, rng, good);
            if (!r.ok) break;
            s = r.state; spent += priceOf(st);
          }
          const d = count(s) - have; sum += d; if (d > 0) gain++; else if (d < 0) loss++; if (val) { const v = val(s); dv += v - v0; if (d > 0) hv += v; }
          for (const x of s.mods) if (isGood(x) && !state.mods.includes(x)) fams.set(x.m.fam, (fams.get(x.m.fam) || 0) + 1);
        }
        if (!spent && steps[0].op !== REVEAL_OP && !steps.some(st => P(st.op) === 0 || st.blood)) return;
        const net = sum / N; cost = spent / N;
        out.options.push(Object.assign({ kind, steps, cost, net, dv: val ? dv / N : null, hit: gain ? hv / gain : 0, pGain: gain / N, pLoss: loss / N, perGood: net > 0.002 ? cost / net : null, noPrice: unlisted(steps.flatMap(st => [st.op, ...st.omens, st.blood && st.blood.vial])),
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
          let best = null;
          for (const i of markable) { const sub = cloneState(state); sub.mods.splice(i, 1); fillScratch(sub, { floor: op.floor || 1 }); let w = 0; for (let k = 0; k < scrCount; k++) if (good.has(scrM[k].id)) w += scrW[k]; const p = scrTotal ? w / scrTotal : 0; if (!best || p > best.p) best = { i, p }; }
          run('forge', [{ op: op.name, omens: [], marks: [best.i] }]);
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
        for (const vial of vials) {
          const i = bs[0], sub = cloneState(state); sub.mods.splice(i, 1); const pool = bloodPool(sub, vial); if (!pool.length) continue;
          const extra = { vial, pool: pool.map(m => ({ id: m.id, txt: m.txt })), picked: pool.filter(m => wantB.has(m.id)).length }, blood = { i, vial }, rest = markable.filter(k => k !== i);
          run('blood', [{ op: vial, omens: [], marks: [i], blood }], extra);
          if (rest.length) for (const op of forgeOpsFor(state.slug).filter(usable)) run('blood', [{ op: op.name, omens: [], marks: [i, ...rest], blood }], extra);
        }
        if (!out.options.some(o => o.kind === 'blood')) out.blocked.blood = 'no Bloodvial has a mod that fits on it.';
      }

      // Desecration: needs an open slot, so a full item is annulled first
      const bones = bonesFor(state.slug).filter(usable);
      const de = state.mods.find(x => x.de);
      const echo = !ex.omens && P(OM.echoes) != null ? [[], [OM.echoes]] : [[]];
      if (ex.desec) out.blocked.desec = 'left out (ticked under Leave out).';
      else if (hidden) out.blocked.desec = 'it already carries a hidden desecrated modifier: reveal that one first.';
      else if (!bones.length) out.blocked.desec = 'no bone works on this item.';
      else if (de) {
        if (isGood(de)) out.blocked.desec = 'it already has a desecrated modifier, and it is a good one.';
        else if (ex.omens) out.blocked.desec = 'it already has a desecrated modifier, and clearing it needs Omen of Light.';
        else for (const b of bones) run('desec', [{ op: 'Orb of Annulment', omens: [OM.light] }, { op: b.name, omens: [] }]);
      } else if (open > 0) { for (const b of bones) for (const e of echo) run('desec', [{ op: b.name, omens: e }]); }
      else if (!canAnnul) out.blocked.desec = 'no open slot, and nothing unwanted that could be removed to make one.';
      else for (const b of bones) for (const a of annulOps) run('desec', [{ op: 'Orb of Annulment', omens: a }, { op: b.name, omens: [] }]);

      // Annulment: strip an unwanted mod, then add a fresh one with an Exalted Orb
      if (!canAnnul) out.blocked.annul = 'there is nothing unwanted for it to remove.';
      else for (const a of annulOps) for (const t of [0, 1, 2]) run('annul', [{ op: 'Orb of Annulment', omens: a }, { op: TIER_NAMES.exalt[t], omens: [] }]);

      // Exalted Orb into an open slot
      if (!open) out.blocked.exalt = 'no open slot.';
      else for (const t of [0, 1, 2]) run('exalt', [{ op: TIER_NAMES.exalt[t], omens: [] }]);

      // Chaos: a random (or, with Whittling, the lowest-level) mod is swapped
      if (opts.maxChaos === 0) out.blocked.chaos = 'left out (Most Chaos Orbs per item is 0).';
      else if (!canAnnul) out.blocked.chaos = 'there is nothing unwanted for it to replace.';
      else for (const t of [0, 1, 2]) for (const w of (ex.omens ? [[]] : [[], [OM.whittling]])) run('chaos', [{ op: TIER_NAMES.chaos[t], omens: w }]);
      return out;
    }

    // first-step breakdown for the UI (exact where possible)
    function nextStepDetail(state, action, targets) {
      const want = wantSet(targets); const miss = missingTargets(state, targets);
      const missIds = wantSet(miss);
      const cost = opCost(action.op, action.omens);
      const hit = action.k === 'free' || isEssence(action.op) ? null : stepHitProb(state, action.op, action.omens, missIds, want);
      const out = { k: action.k, cost, hit, op: action.op, omens: (action.omens || []).filter(o => !/^0 × /.test(o)) };
      const fop = OPS.get(action.op);
      if (fop && fop.kind === 'forgemark' && action.marks && action.marks.length > 1) {
        out.cost = cost == null ? null : cost * action.marks.length;
        let miss1 = 1;
        for (const i of action.marks) { const sub = cloneState(state); sub.mods.splice(i, 1); fillScratch(sub, { floor: fop.floor || 1 }); let hw = 0; for (let k = 0; k < scrCount; k++) if (missIds.has(scrM[k].id)) hw += scrW[k]; miss1 *= 1 - (scrTotal ? hw / scrTotal : 0); }
        out.hit = 1 - miss1; out.marks = action.marks.slice(); out.victimIdxs = action.marks.slice();
        return out;
      }
      if (fop && (fop.kind === 'forgemark' || fop.kind === 'forge_up')) {
        const b = action.k === 'free' ? { idx: craftedIdx(state) } : forgeBest(state, fop.floor || 1, missIds, want);
        if (b && state.mods[b.idx]) { const x = state.mods[b.idx]; out.victim = x.text || x.m.txt || x.m.fam; out.victimSide = x.m.side; out.victimIdx = b.idx; }
      }
      return out;
    }

    function modPoolTable(state, action, targets) {
      const fl = omenFlags(action.omens);
      let p, n = cloneState(state);
      const fop0 = OPS.get(action.op);
      if (fop0 && fop0.kind === 'forgemark') {
        // the mod you replace is the user's choice (action.victim = index); default to the engine's best pick for the missing targets
        if (n.mods.some(x => x.fr)) return null;
        let vi = action.victim;
        if (vi == null || vi < 0 || vi >= n.mods.length) {
          const keep = targets ? wantSet(targets) : new Set(); const hit = targets ? wantSet(missingTargets(state, targets)) : null;
          const b = forgeBest(state, fop0.floor || 1, hit, keep); if (!b) return null; vi = b.idx;
        }
        if (n.mods[vi].de || n.mods[vi].fr) return null;
        n.mods.splice(vi, 1); p = eligiblePool(n, { floor: fop0.floor || 1 });
      } else if (action.op === REVEAL_OP) {
        const ri = n.mods.findIndex(isUnrevealed); if (ri < 0) return null; const slot = n.mods.splice(ri, 1)[0].m.side; const cfg = n.reveal || {};
        p = eligiblePool(n, { source: cfg.boss ? 'desecrated' : 'desecrated_combined', side: slot, floor: cfg.floor || 1, boss: cfg.boss || null });
      } else {
        const op = OPS.get(action.op); if (!op) return null; const floor = op.floor || 1;
        if (op.kind === 'desecration_bone') {
          if (n.mods.some(x => x.de)) return null;
          { const [mp, ms] = maxSlots(n, 'rare'); const [pc, sc] = counts(n);   // no open slot: desecration never removes a modifier
            if (n.mods.length >= mp + ms || (fl.side === PREFIX && pc >= mp) || (fl.side === SUFFIX && sc >= ms)) return null; }
          p = eligiblePool(n, { source: fl.boss ? 'desecrated' : 'desecrated_combined', side: fl.side, floor, boss: fl.boss });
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

    /** Can this base get a mod of the family at all? Some are for other elements of the same item type, and some boss mods are switched off in the game. */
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
      // Mods only an essence or alloy gives: pickable, but like desecrated-only ones never suggested. A family with several different texts is left out.
      { const got = new Map(), seen = new Set(out.map(f => f.fam));
        for (const x of G[slug].pools.essence.concat(G[slug].pools.perfect_essence)) if (!seen.has(x.fam) && !Object.keys(x.also || {}).some(k => seen.has(k))) got.set(x.fam, (got.get(x.fam) || []).concat(x));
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

    /** Where an item type's roll weights come from: 'own' (Craft of Exile), 'similar' (its figures for the same mods on other types), 'part' (a wanted mod has no figure) or 'guess'. */
    function weightBasis(slug, ids) {
      const g = WEIGHT_GUESS[slug];
      if (g === 1) return 'guess';
      if (g && ids && g.some(i => ids.has(i))) return 'part';
      return WEIGHT_SIMILAR.includes(slug) ? 'similar' : 'own';
    }

    return {
      setUse, weightBasis, baseFam, forcedOptions, valueOf, qualityOf, blockReport, bestBlocker, ideaCandidates, profitIdeas, quickIdea, baseInfo, DATA, G, OPS, OMENS, DIV, price, setPrice, priceTable, forgeOpsFor, bonesFor, defaultBone, bossOmenOk, bloodPool, loadGroup, BONE_KIND, FORGE_TIERS, forgeBest,
      mulberry32, randomExample, eligiblePool, applyOp, stepHitProb, canRoll, blockerList, anyOf, lineRanges, parseItem, blockText, finish, rollOf, stateFromInfo, freshState,
      resolveTarget, targetSatisfied, allSatisfied, wantSet,
      detectSlug, planAll, planAsync, planSteps, simulate, combine, desecVariants, isUnrevealed, unrevealedMod, enumerateStrategies, buildCtx, policy, nextStepDetail, useOf, forgeMarks: (state, targets) => forgeVictims(state, wantSet(targets || [])), modPoolTable, familyList,
      rerollOptions, forgeMany, strategyName, strategyParts, allowedRoute, omenPlan, opCost, forcedMod, isEssence, craftedIdx, hasCrafted, upgradeOpFor, freeWays, removableIdx, omenFlags, maxSlots, counts, missingTargets,
    };
  }

  const api = { CATALYSTS, CAT_OMEN, DBL_OMEN, CAT_USE, createEngine, mulberry32, OM, BOSS_OMEN, TIER_NAMES, REVEAL_OP, DEFAULT_MAX_CHAOS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PoE2Craft = api;
})(typeof self !== 'undefined' ? self : this);
