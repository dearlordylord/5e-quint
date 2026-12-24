import type { SheetBuildHistory } from "./sheet-types.ts";
import { createFreshCharacterSheetWithStatBlockCatalog } from "./fresh-character-sheet-construction-core.ts";
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { retainCharacterSheet } from "./stored-character-sheet.ts";
import {
  statBlockId as authoredStatBlockId,
  unitId as authoredUnitId,
} from "@dnd/shared/game-facts";
import type { CharacterBuild } from "@dnd/character-creation-runtime";
import {
  abilityScoreAssignment,
  characterBuildCatalogEquipmentItem,
  characterBuildSorcererMetamagicFacts,
  characterBuildResources,
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
  classUnitId,
  characterClassLevel,
  copperPieceAmount,
  DRUID_WILD_SHAPE_UNIT_ID,
  eldritchInvocationId,
  MONK_MARTIAL_ARTS_UNIT_ID,
  MONK_MONKS_FOCUS_UNIT_ID,
  MONK_UNCANNY_METABOLISM_UNIT_ID,
  SORCERER_FONT_OF_MAGIC_UNIT_ID,
  SORCERER_METAMAGIC_UNIT_ID,
  sorcererMetamagicOptionId,
} from "@dnd/character-creation-runtime";
import { currentArmorClass } from "@dnd/shared-algebras/armor-class-algebra";
import {
  elapsedTimeTicks,
  timeSpanDuration,
  type ElapsedTimeTicks,
} from "@dnd/shared/elapsed-time";
import {
  DieRollResult,
  Hp,
  resourceCount,
  spellSlotLevel,
  type ReadonlyNonEmptyArray,
  type WeaponGrip,
} from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
  type UnitCatalog,
} from "@dnd/surface/surface/unit-catalog";
import {
  buildStatBlockCatalog,
  srdStatBlockCollection,
  type StatBlockCatalog,
} from "@dnd/surface/surface/stat-block-catalog";
import type { SpellRecord, UnitRecord } from "@dnd/surface/surface/types";
import { Result, Option } from "effect";

import {
  CHARACTER_SHEET_NO_OTHER_PROFICIENCY_BONUS,
  CHARACTER_SHEET_OTHER_PROFICIENCY_BONUS_APPLIES,
  CHARACTER_SHEET_LONG_REST_BASE_TICKS,
  CHARACTER_SHEET_LONG_REST_WAIT_TICKS,
  CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
  CHARACTER_SHEET_NO_HEROIC_INSPIRATION,
  CHARACTER_SHEET_SHORT_REST_TICKS,
  applyCharacterSheetSpellRestBenefit,
  applyLayOnHands,
  applyLayOnHandsWithRoute,
  characterSheetAbilityCheckAbility,
  characterSheetAbilityCheckProficiencyBonus,
  characterSheetAbilityCheckProficiencyBonusProjection,
  characterSheetArmorClass,
  characterSheetArmorClassProjection,
  characterSheetArmorClassState,
  characterSheetUnarmoredArmorClassBase,
  characterBuildHasSpellbookSpell,
  characterSheetClassFeaturePreparedSpellAccessesForBuild,
  characterSheetClassFeatureSelectedReferenceProjection,
  characterSheetCurrentHp,
  characterSheetDruidCircleLandPreparedSpellAccess,
  characterSheetDruidWildShapeKnownForms,
  characterSheetHitDice,
  characterSheetHitPointMaximum as characterSheetHitPointMaximumCore,
  characterSheetNormalHitPointMaximum,
  characterSheetJumpDistanceAbility,
  characterSheetLinkedSpeedGrants,
  characterSheetLongRestCalendarGate,
  characterSheetMonkUncannyMetabolismUseState,
  characterSheetMonksFocusSaveDc,
  characterSheetPactSlots,
  characterSheetResources,
  characterSheetSpellInvocation,
  characterSheetSpellbookRitualAccessesForBuild,
  characterSheetSpellbookRitualInvocationProjection,
  characterSheetSpellSlotSourceState,
  characterSheetSpellSlots,
  completeLongRestSpellSlotRecoveryResetWithRoute as completeLongRestSpellSlotRecoveryResetWithRouteCore,
  completeLongRestWeaponMasteryReselectionWithRoute as completeLongRestWeaponMasteryReselectionWithRouteCore,
  completeLongRest as completeLongRestCore,
  completeMagicalCunningRite,
  completeShortRestSpellSlotRecoveryWithRoute as completeShortRestSpellSlotRecoveryWithRouteCore,
  completeShortRest as completeShortRestCore,
  convertFontOfMagicSpellSlotToSorceryPoints,
  convertFontOfMagicSorceryPointsToSpellSlot,
  rebuildCharacterSheet as rebuildCharacterSheetCore,
  replaceCharacterSheetSpellSlotSourceState,
  finishLongRest,
  finishShortRest,
  characterSheetId,
  characterSheetTempHp,
  interruptLongRest as interruptLongRestCore,
  interruptShortRest as interruptShortRestCore,
  parseCharacterSheet as parseCharacterSheetCore,
  parseFreshCharacterSheet as parseFreshCharacterSheetCore,
  startLongRest,
  startShortRest,
  timePassed,
  useMonkUncannyMetabolismWhenRollingInitiative,
  type CharacterSheet,
  type CharacterSheetInput,
  type CharacterSheetRebuildInput,
  type CharacterSheetLongRestInput,
  type CharacterSheetLongRestInterruption,
  type CharacterSheetLongRestStartTiming,
  type CharacterSheetShortRestInterruption,
  type CharacterSheetShortRestInput,
  type CharacterSheetWeaponMasteryReselection,
} from "./index.ts";
import { castAntilifeShell } from "./antilife-shell.ts";
import { castArcaneHand } from "./arcane-hand.ts";
import { castAwaken } from "./awaken.ts";
import { castCommuneWithNature } from "./commune-with-nature.ts";
import { castCommune } from "./commune.ts";
import { castContactPatron } from "./contact-patron.ts";
import { castCreation } from "./creation-spell.ts";
import { castDivineIntervention } from "./divine-intervention.ts";
import { castDominatePerson } from "./dominate-person.ts";
import { castDream, completedDreamCasting } from "./dream.ts";
import { castGeas } from "./geas.ts";
import { castHallow, completedHallowCasting } from "./hallow.ts";
import { useHeroicWarriorAtCombatTurnStart } from "./heroic-warrior.ts";
import { castLegendLore, completedLegendLoreCasting } from "./legend-lore.ts";
import { castMislead } from "./mislead.ts";
import { castModifyMemory } from "./modify-memory.ts";
import {
  characterSheetPassiveDefenseProjection,
  empoweredEvocationDamageRollModifier,
  removeSelfRestorationConditionAtTurnEnd,
} from "./passive-defenses.ts";
import { castPasswall } from "./passwall.ts";
import { useRangerTirelessTemporaryHitPoints } from "./resources.ts";
import {
  castGreaterRestorationOnSheet,
  castRaiseDeadOnSheet,
  castReincarnateOnSheet,
} from "./restoration-death-spells.ts";
import {
  castScrying,
  completedScryingCasting,
  scryingSavingThrowModifier,
} from "./scrying.ts";
import { castSeeming } from "./seeming.ts";
import {
  characterSheetAwakenTargetId,
  AWAKEN_MATERIAL_COMPONENTS,
  characterSheetAntilifeShellBarrierId,
  characterSheetArcaneHandObjectId,
  characterSheetCreationObjectId,
  characterSheetDominatePersonTargetId,
  characterSheetDreamMessengerId,
  characterSheetDreamTargetId,
  characterSheetGeasTargetId,
  characterSheetHallowAreaId,
  characterSheetModifyMemoryTargetId,
  characterSheetPasswallSurfaceId,
  characterSheetSpellLifecycleCreatureId,
  characterSheetSpellLifecycleObjectId,
  characterSheetTelekinesisTargetId,
  characterSheetWallOfForceBarrierId,
  characterSheetWallOfStoneWallId,
  characterSheetScryingLocationId,
  characterSheetScryingTargetId,
  characterSheetSeemingTargetId,
  characterSheetTelepathicBondTargetId,
  characterSheetTeleportationCircleSigilSequenceId,
  characterSheetTreeStrideTreeId,
  characterSheetTreeStrideTreeKind,
} from "./sheet-types.ts";
import { spendCharacterSheetSpellSlot } from "./spell-slots.ts";
import {
  castAnimateObjects,
  castConjureElemental,
  castPlanarBinding,
  castSummonDragon,
} from "./summoned-object-lifecycle-spells.ts";
import { castTelekinesis } from "./telekinesis.ts";
import { castTelepathicBond } from "./telepathic-bond.ts";
import {
  castTeleportationCircle,
  completedTeleportationCircleCasting,
} from "./teleportation-circle.ts";
import { castTreeStride, resolveTreeStrideTransit } from "./tree-stride.ts";
import { castWallOfForce } from "./wall-of-force.ts";
import { castWallOfStone } from "./wall-of-stone.ts";

export {
  abilityScoreAssignment,
  characterBuildSorcererMetamagicFacts,
  characterBuildResources,
  characterEquipmentItemId,
  characterEquipmentItemUnitId,
  classUnitId,
  currentArmorClass,
  DRUID_WILD_SHAPE_UNIT_ID,
  DieRollResult,
  Result,
  eldritchInvocationId,
  elapsedTimeTicks,
  Hp,
  MONK_MARTIAL_ARTS_UNIT_ID,
  MONK_MONKS_FOCUS_UNIT_ID,
  MONK_UNCANNY_METABOLISM_UNIT_ID,
  Option,
  resourceCount,
  SORCERER_FONT_OF_MAGIC_UNIT_ID,
  SORCERER_METAMAGIC_UNIT_ID,
  sorcererMetamagicOptionId,
  spellSlotLevel,
  timeSpanDuration,
  CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
  CHARACTER_SHEET_NO_OTHER_PROFICIENCY_BONUS,
  CHARACTER_SHEET_NO_HEROIC_INSPIRATION,
  CHARACTER_SHEET_OTHER_PROFICIENCY_BONUS_APPLIES,
  CHARACTER_SHEET_LONG_REST_BASE_TICKS,
  CHARACTER_SHEET_LONG_REST_WAIT_TICKS,
  CHARACTER_SHEET_SHORT_REST_TICKS,
  applyCharacterSheetSpellRestBenefit,
  applyLayOnHands,
  applyLayOnHandsWithRoute,
  castAntilifeShell,
  castAnimateObjects,
  castArcaneHand,
  castAwaken,
  castConjureElemental,
  castCreation,
  castDream,
  castDominatePerson,
  castGeas,
  castHallow,
  castModifyMemory,
  castMislead,
  characterSheetAbilityCheckAbility,
  characterSheetAbilityCheckProficiencyBonusProjection,
  characterSheetAwakenTargetId,
  characterSheetAbilityCheckProficiencyBonus,
  characterSheetArmorClass,
  characterSheetArmorClassProjection,
  characterSheetArmorClassState,
  characterSheetUnarmoredArmorClassBase,
  characterBuildHasSpellbookSpell,
  characterSheetClassFeaturePreparedSpellAccessesForBuild,
  characterSheetClassFeatureSelectedReferenceProjection,
  castPasswall,
  castPlanarBinding,
  castSummonDragon,
  castTelekinesis,
  castWallOfForce,
  castWallOfStone,
  castTreeStride,
  castGreaterRestorationOnSheet,
  castRaiseDeadOnSheet,
  castReincarnateOnSheet,
  castContactPatron,
  castDivineIntervention,
  castCommune,
  castCommuneWithNature,
  castLegendLore,
  castScrying,
  castSeeming,
  castTelepathicBond,
  castTeleportationCircle,
  characterSheetCurrentHp,
  characterSheetDruidCircleLandPreparedSpellAccess,
  characterSheetDruidWildShapeKnownForms,
  characterSheetHitDice,
  characterSheetNormalHitPointMaximum,
  characterSheetJumpDistanceAbility,
  characterSheetLinkedSpeedGrants,
  characterSheetLongRestCalendarGate,
  characterSheetMonkUncannyMetabolismUseState,
  characterSheetMonksFocusSaveDc,
  characterSheetPassiveDefenseProjection,
  characterSheetPactSlots,
  characterSheetResources,
  characterSheetSpellInvocation,
  characterSheetSpellbookRitualAccessesForBuild,
  characterSheetSpellbookRitualInvocationProjection,
  characterSheetSpellSlotSourceState,
  characterSheetSpellSlots,
  replaceCharacterSheetSpellSlotSourceState,
  completedDreamCasting,
  completedHallowCasting,
  completedLegendLoreCasting,
  completedScryingCasting,
  completedTeleportationCircleCasting,
  scryingSavingThrowModifier,
  spendCharacterSheetSpellSlot,
  completeMagicalCunningRite,
  convertFontOfMagicSpellSlotToSorceryPoints,
  convertFontOfMagicSorceryPointsToSpellSlot,
  empoweredEvocationDamageRollModifier,
  finishLongRest,
  finishShortRest,
  characterSheetAntilifeShellBarrierId,
  characterSheetArcaneHandObjectId,
  characterSheetId,
  characterSheetCreationObjectId,
  characterSheetDominatePersonTargetId,
  characterSheetDreamMessengerId,
  characterSheetDreamTargetId,
  characterSheetGeasTargetId,
  characterSheetHallowAreaId,
  characterSheetModifyMemoryTargetId,
  characterSheetPasswallSurfaceId,
  characterSheetSpellLifecycleCreatureId,
  characterSheetSpellLifecycleObjectId,
  characterSheetTelekinesisTargetId,
  characterSheetWallOfForceBarrierId,
  characterSheetWallOfStoneWallId,
  characterSheetScryingLocationId,
  characterSheetScryingTargetId,
  characterSheetSeemingTargetId,
  characterSheetTelepathicBondTargetId,
  characterSheetTeleportationCircleSigilSequenceId,
  characterSheetTreeStrideTreeId,
  characterSheetTreeStrideTreeKind,
  characterSheetTempHp,
  AWAKEN_MATERIAL_COMPONENTS,
  removeSelfRestorationConditionAtTurnEnd,
  resolveTreeStrideTransit,
  startLongRest,
  startShortRest,
  timePassed,
  useMonkUncannyMetabolismWhenRollingInitiative,
  useHeroicWarriorAtCombatTurnStart,
  useRangerTirelessTemporaryHitPoints,
};

export type {
  CharacterBuild,
  ElapsedTimeTicks,
  UnitCatalog,
  SpellRecord,
  UnitRecord,
  CharacterSheet,
  CharacterSheetInput,
  CharacterSheetRebuildInput,
  CharacterSheetLongRestInput,
  CharacterSheetLongRestInterruption,
  CharacterSheetLongRestStartTiming,
  CharacterSheetShortRestInterruption,
  CharacterSheetShortRestInput,
  CharacterSheetWeaponMasteryReselection,
};

export const build = armorClassBuild({
  startingClass: "class_fighter",
  features: [
    {
      kind: "selectedClassChoice",
      unitId: authoredUnitId("feat_archery"),
      selectedFromUnitId: authoredUnitId("fighter_fighting_style"),
    },
  ],
});

export const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error("Character Sheet runtime test Unit catalog must build.");
}
export const unitLibrary = unitCatalogResult.catalog;
export const statBlockCatalogResult = buildStatBlockCatalog({
  collections: [srdStatBlockCollection],
});
if (statBlockCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Sheet runtime test Stat Block catalog must build.",
  );
}
export const statBlockCatalog = statBlockCatalogResult.catalog;
export const SRD_SORCERY_POINTS_POOL_ID = "sorcery_points";

export function parseCharacterSheet(
  value: unknown,
  catalog: UnitCatalog,
  statBlocks: StatBlockCatalog = statBlockCatalog,
) {
  return parseCharacterSheetCore(value, catalog, statBlocks);
}

export function createFreshCharacterSheet<History extends SheetBuildHistory>(
  input: CharacterSheetInput<History>,
) {
  return createFreshCharacterSheetWithStatBlockCatalog({
    ...input,
    statBlockCatalog: input.statBlockCatalog ?? statBlockCatalog,
  });
}

export function parseFreshCharacterSheet(
  value: unknown,
  catalog: UnitCatalog,
  statBlocks: StatBlockCatalog = statBlockCatalog,
) {
  return parseFreshCharacterSheetCore(value, catalog, statBlocks);
}

export function characterSheetHitPointMaximum(
  sheet: CharacterSheet<SheetBuildHistory>,
) {
  return requireSuccess(
    characterSheetHitPointMaximumCore({
      sheet,
      unitLibrary,
    }),
  );
}

export const layOnHandsSpendsHealingPoolTestName =
  "Lay On Hands spends one healing pool for HP restoration and Poisoned removal";
export const layOnHandsRejectsDivergentPoolsTestName =
  "Lay On Hands cannot split HP and Poisoned costs across divergent pools";
export const layOnHandsLongRestRecoveryTestName =
  "Long Rest restores the Lay On Hands healing pool";
export const ritualAdeptAdmitsSpellbookRitualTestName =
  "admits Wizard Ritual Adept for a ritual-tagged Spell Definition in the spellbook";
export const ritualAdeptRejectsPreparedOnlySpellTestName =
  "rejects Wizard Ritual Adept when a ritual spell is prepared but absent from the spellbook";
export const ritualAdeptRejectsNonRitualSpellTestName =
  "rejects Wizard Ritual Adept for a spellbook spell without the Ritual tag";
export const ritualAdeptRejectsMissingFeatureTestName =
  "rejects spellbook ritual invocation without a spellbook Ritual Access feature";
export const weaponMasteryLongRestReselectionTestName =
  "Long Rest reselects Weapon Mastery choices from Surface feature eligibility";
export const jackOfAllTradesAddsHalfProficiencyBonusTestName =
  "Jack of All Trades adds half Proficiency Bonus to an unproficient skill Ability Check";
export const skillProficiencyOverridesJackOfAllTradesTestName =
  "skill proficiency and Expertise determine the Ability Check Proficiency Bonus before Jack of All Trades";
export const jackOfAllTradesRequiresNoOtherProficiencyBonusTestName =
  "Jack of All Trades does not apply when another Proficiency Bonus applies";
export const jackOfAllTradesRequiresBardLevelTwoFeatureTestName =
  "Jack of All Trades requires the Bard level 2 feature grant";
export const druidWildShapeShortRestRecoveryTestName =
  "Short Rest partially restores the Druid Wild Shape use pool";
export const sorcererFontOfMagicLongRestRecoveryTestName =
  "Long Rest restores the Sorcerer Font of Magic Sorcery Point pool";
export const sorcererSorcerousRestorationShortRestRecoveryTestName =
  "Sorcerous Restoration recovers Sorcery Points on Short Rest once per Long Rest";
export const sorcererFontOfMagicSlotConversionTestName =
  "Font of Magic converts an ordinary Spell Slot into Sorcery Points";
export const sorcererFontOfMagicSlotConversionGateTestName =
  "Font of Magic Spell Slot conversion respects Spell Slot and Sorcery Point gates";
export const sorcererFontOfMagicSlotCreationTestName =
  "Font of Magic creates Spell Slots from Sorcery Points";
export const sorcererFontOfMagicSlotCreationGateTestName =
  "Font of Magic Spell Slot creation enforces Sorcery Point and level gates";
export const sorcererMetamagicKnownOptionsSheetParsingTestName =
  "round-trips stored Sorcerer Metamagic known options through sheet parsing";
export const sorcererMetamagicKnownOptionsGateTestName =
  "rejects stored Sorcerer Metamagic selections that do not match Sorcerer level";
export const uncannyMetabolismLongRestUseStateTestName =
  "tracks Uncanny Metabolism Long Rest use state separately from Focus Points";
export const uncannyMetabolismInitiativeRecoveryTestName =
  "uses Uncanny Metabolism when rolling Initiative to recover Focus Points and restore HP";
export const uncannyMetabolismInitiativeGatesTestName =
  "rejects Uncanny Metabolism Initiative use outside its die and Long Rest gates";
export const uncannyMetabolismRejectsUnownedUseStateTestName =
  "rejects Uncanny Metabolism use state without the retained Monk feature";
export const prayerOfHealingRestBenefitApplicationTestName =
  "Prayer of Healing spends its Spell Slot at completion and grants recipient Short Rest benefits, healing, and Long Rest lockout";
export const prayerOfHealingRestBenefitAdmissionGateTestName =
  "Prayer of Healing rest benefit rejects unsupported Surface spell shapes";
export const prayerOfHealingStoredLockoutGateTestName =
  "rejects stored Prayer of Healing recipient lockouts for unknown or unsupported spell ids";
export const subclassPreparedSpellAccessBlocksBookOfShadowsDuplicateTestName =
  "subclass always-prepared Spell Access blocks duplicate Book of Shadows selections";
export const subclassPreparedSpellAccessProgressionTestName =
  "projects subclass always-prepared Spell Access from class-level tiers";
export const contactPatronSessionInvocationTestName =
  "Contact Patron casts Contact Other Plane once per Long Rest without Pact Magic slots";
export const greaterRestorationSheetSessionTestName =
  "Greater Restoration spends a slot and consumed component to remove a supported condition";
export const raiseDeadSheetSessionTestName =
  "Raise Dead spends a slot and consumed component to revive a dead sheet at 1 HP";
export const reincarnateSheetSessionTestName =
  "Reincarnate spends a slot and consumed rare oils to return a table-facing species replacement contract";
export const druidCircleLandSpellAccessProjectionTestName =
  "projects Circle of the Land prepared Spell Access from selected land state and Druid level";
export const druidCircleLandSpellAccessSelectedLandGateTestName =
  "requires Circle of the Land selected land state before projecting prepared Spell Access";
export const druidCircleLandSpellcastingSourceGateTestName =
  "rejects Circle of the Land selected land without Druid spellcasting source";
export const druidCircleLandSpellAccessBookOfShadowsDuplicateTestName =
  "Circle of the Land prepared Spell Access blocks duplicate Book of Shadows selections";
export const draconicResilienceArmorClassProjectionTestName =
  "derives Draconic Resilience Armor Class from Dexterity and Charisma while unarmored";
export const secondStoryWorkProjectionTestName =
  "derives Second-Story Work linked Climb Speed and jump-distance ability";
export const primalKnowledgeAbilitySubstitutionProjectionTestName =
  "Primal Knowledge offers Strength for listed Ability Checks only while Rage is active";
export const druidWildShapeFixtureKnownFormStatBlockIds = [
  authoredStatBlockId("stat_block_rat"),
  authoredStatBlockId("stat_block_riding_horse"),
  authoredStatBlockId("stat_block_spider"),
  authoredStatBlockId("stat_block_wolf"),
] as const;
export const druidLevelFiveWildShapeFixtureKnownFormStatBlockIds = [
  ...druidWildShapeFixtureKnownFormStatBlockIds,
  authoredStatBlockId("stat_block_cat"),
  authoredStatBlockId("stat_block_frog"),
] as const;

type CharacterSheetTestInput<
  History extends SheetBuildHistory = CharacterSheet["build"]["development"],
> = Omit<
  CharacterSheetRebuildInput<History>,
  | "companion"
  | "conditions"
  | "hitPointMaximumReduction"
  | "spellSlotExpenditures"
> &
  Partial<
    Pick<
      CharacterSheetRebuildInput<History>,
      | "companion"
      | "conditions"
      | "hitPointMaximumReduction"
      | "spellSlotExpenditures"
    >
  >;

export function rebuildCharacterSheetFixture<History extends SheetBuildHistory>(
  input: CharacterSheetTestInput<History>,
) {
  return rebuildCharacterSheetCore({
    companion: { tag: "none" },
    conditions: [],
    hitPointMaximumReduction: Hp(0),
    statBlockCatalog,
    ...input,
  });
}

export function completeShortRest<History extends SheetBuildHistory>(
  input: Omit<CharacterSheetShortRestInput<History>, "completion"> & {
    readonly sheet: CharacterSheet<History>;
    readonly restedTicks?: ElapsedTimeTicks;
  },
) {
  const { sheet, restedTicks, ...benefits } = input;
  const rest = requireSuccess(startShortRest({ sheet }));
  const completion = requireSuccess(
    finishShortRest({
      rest,
      restedTicks: restedTicks ?? CHARACTER_SHEET_SHORT_REST_TICKS,
    }),
  );
  return completeShortRestCore({
    ...benefits,
    completion,
  });
}

export function completeLongRest<History extends SheetBuildHistory>(
  input: Omit<CharacterSheetLongRestInput<History>, "completion"> & {
    readonly sheet: CharacterSheet<History>;
    readonly restedTicks?: ElapsedTimeTicks;
    readonly timing?: CharacterSheetLongRestStartTiming;
  },
) {
  const {
    sheet,
    restedTicks,
    timing,
    statBlockCatalog: inputStatBlockCatalog,
    ...benefits
  } = input;
  const rest = requireSuccess(
    startLongRest({
      sheet,
      timing: timing ?? { tag: "noPriorLongRest" },
    }),
  );
  const completion = requireSuccess(
    finishLongRest({
      rest,
      restedTicks: restedTicks ?? rest.requiredRestTicks,
    }),
  );
  return completeLongRestCore({
    ...benefits,
    completion,
    statBlockCatalog: inputStatBlockCatalog ?? statBlockCatalog,
  });
}

export function completeShortRestSpellSlotRecoveryWithRoute<
  History extends SheetBuildHistory,
>(
  input: Omit<
    CharacterSheetShortRestInput<History>,
    "completion" | "spellSlotRecovery"
  > & {
    readonly sheet: CharacterSheet<History>;
    readonly restedTicks?: ElapsedTimeTicks;
    readonly spellSlotRecoveries: NonNullable<
      CharacterSheetShortRestInput<History>["spellSlotRecoveries"]
    >;
  },
) {
  const { sheet, restedTicks, ...benefits } = input;
  const rest = requireSuccess(startShortRest({ sheet }));
  const completion = requireSuccess(
    finishShortRest({
      rest,
      restedTicks: restedTicks ?? CHARACTER_SHEET_SHORT_REST_TICKS,
    }),
  );
  return completeShortRestSpellSlotRecoveryWithRouteCore({
    ...benefits,
    completion,
  });
}

export function completeLongRestSpellSlotRecoveryResetWithRoute<
  History extends SheetBuildHistory,
>(
  input: Omit<CharacterSheetLongRestInput<History>, "completion"> & {
    readonly sheet: CharacterSheet<History>;
    readonly restedTicks?: ElapsedTimeTicks;
    readonly timing?: CharacterSheetLongRestStartTiming;
  },
) {
  const {
    sheet,
    restedTicks,
    timing,
    statBlockCatalog: inputStatBlockCatalog,
    ...benefits
  } = input;
  const rest = requireSuccess(
    startLongRest({
      sheet,
      timing: timing ?? { tag: "noPriorLongRest" },
    }),
  );
  const completion = requireSuccess(
    finishLongRest({
      rest,
      restedTicks: restedTicks ?? rest.requiredRestTicks,
    }),
  );
  return completeLongRestSpellSlotRecoveryResetWithRouteCore({
    ...benefits,
    completion,
    statBlockCatalog: inputStatBlockCatalog ?? statBlockCatalog,
  });
}

export function completeLongRestWeaponMasteryReselectionWithRoute<
  History extends SheetBuildHistory,
>(
  input: Omit<CharacterSheetLongRestInput<History>, "completion"> & {
    readonly sheet: CharacterSheet<History>;
    readonly weaponMasteryReselections: NonNullable<
      CharacterSheetLongRestInput<History>["weaponMasteryReselections"]
    >;
    readonly restedTicks?: ElapsedTimeTicks;
    readonly timing?: CharacterSheetLongRestStartTiming;
  },
) {
  const {
    sheet,
    restedTicks,
    timing,
    statBlockCatalog: inputStatBlockCatalog,
    ...benefits
  } = input;
  const rest = requireSuccess(
    startLongRest({
      sheet,
      timing: timing ?? { tag: "noPriorLongRest" },
    }),
  );
  const completion = requireSuccess(
    finishLongRest({
      rest,
      restedTicks: restedTicks ?? rest.requiredRestTicks,
    }),
  );
  return completeLongRestWeaponMasteryReselectionWithRouteCore({
    ...benefits,
    completion,
    statBlockCatalog: inputStatBlockCatalog ?? statBlockCatalog,
  });
}

export function interruptShortRest<History extends SheetBuildHistory>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly interruption: CharacterSheetShortRestInterruption;
}) {
  return interruptShortRestCore({
    rest: requireSuccess(startShortRest({ sheet: input.sheet })),
    interruption: input.interruption,
  });
}

export function interruptLongRest<History extends SheetBuildHistory>(
  input: Omit<
    Parameters<typeof interruptLongRestCore<History>>[0],
    "rest" | "timing"
  > & {
    readonly sheet: CharacterSheet<History>;
    readonly startTiming?: CharacterSheetLongRestStartTiming;
    readonly restedTicks: ElapsedTimeTicks;
    readonly interruptionsIncludingThisOne?: unknown;
    readonly interruption: CharacterSheetLongRestInterruption;
  },
) {
  const {
    sheet,
    startTiming,
    restedTicks,
    interruptionsIncludingThisOne: _unused,
    ...interruption
  } = input;
  void _unused;
  return interruptLongRestCore({
    ...interruption,
    timing: {
      cumulativeRestedTicks: restedTicks,
      elapsedSincePreviousInterruptionTicks: restedTicks,
    },
    rest: requireSuccess(
      startLongRest({
        sheet,
        timing: startTiming ?? { tag: "noPriorLongRest" },
      }),
    ),
  });
}

export function stableSheet(
  characterIdText: string,
): CharacterSheet<undefined> {
  return requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId(characterIdText),
      build,
      currentHp: Hp(0),
      tempHp: Hp(0),
      unitLibrary,
      zeroHpLifecycle: {
        tag: "stable",
        recovery: {
          kind: "regains1HpAfter1d4Hours",
          elapsedBeforeRecoveryRoll: elapsedTimeTicks(0),
        },
      },
    }),
  );
}

export function spellbookRitualSheet(input: {
  readonly characterIdText: string;
  readonly spellbook: readonly string[];
  readonly preparedSpells?: readonly string[];
  readonly startingClass?: string;
  readonly spellcastingSourceUnitId?: string;
}): CharacterSheet<undefined> {
  return requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId(input.characterIdText),
      build: {
        ...wizardBuild({ wizardAdvancements: 0 }),
        ...(input.startingClass === undefined
          ? {}
          : {
              progression: {
                startingClass: classUnitId(authoredUnitId(input.startingClass)),
                advancements: [],
              },
            }),
        spellcasting: {
          sources: [
            {
              sourceUnitId: authoredUnitId(
                input.spellcastingSourceUnitId ?? "class_wizard",
              ),
              spellcastingAbility: "int",
              cantrips: [],
              spellbook: input.spellbook.map(authoredUnitId),
              preparedSpells: (input.preparedSpells ?? []).map(authoredUnitId),
              spellcastingFocuses: ["spellbook"],
            },
          ],
          slotPools: {
            spellcasting: {
              kind: "spellcasting",
              slots: [{ spellLevel: 1, count: 2 }],
            },
          },
        },
      },
      currentHp: Hp(7),
      tempHp: Hp(0),
      unitLibrary,
    }),
  );
}

export function savedCharacterSheetFixture(input: {
  readonly characterId: string;
  readonly build?: CharacterBuild;
}) {
  const sheet = requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId(input.characterId),
      build: input.build ?? buildFor("fighter", 1),
      currentHp: Hp(1),
      tempHp: Hp(0),
      unitLibrary,
    }),
  );
  return requireSuccess(retainCharacterSheet({ sheet, unitLibrary }));
}

export type ActivationSpellMechanics = Extract<
  SpellRecord["mechanics"],
  { readonly family: "activation" }
>;
export type DirectSpellPhase = Extract<
  ActivationSpellMechanics["phases"][number],
  { readonly kind: "direct" }
>;
export type PrayerOfHealingDirectPhase = DirectSpellPhase & {
  readonly attachment: {
    readonly kind: "hole";
    readonly holeId: string;
    readonly label?: string;
    readonly value: {
      readonly kind: "target";
      readonly selection: Readonly<Record<string, unknown>>;
    };
  };
  readonly effects: readonly unknown[];
};

export function prayerOfHealingUnitLibraryWith(
  transform: (spell: SpellRecord) => SpellRecord,
): UnitCatalog {
  const base = unitLibrary.requireUnit("prayer_of_healing");
  if (base.kind !== "spell") {
    throw new Error("Prayer of Healing test fixture must be a Spell.");
  }
  const replacement = transform(base);
  return {
    getUnit: (id: string) => {
      const parsedId = authoredUnitId(id);
      return parsedId === replacement.id
        ? Option.some(replacement)
        : unitLibrary.getUnit(parsedId);
    },
    requireUnit: (id: string) => {
      const parsedId = authoredUnitId(id);
      return parsedId === replacement.id
        ? replacement
        : unitLibrary.requireUnit(parsedId);
    },
    listUnits: () =>
      unitLibrary
        .listUnits()
        .map((unit) => (unit.id === replacement.id ? replacement : unit)),
  };
}

export function replacePrayerOfHealingDirectPhase(
  spell: SpellRecord,
  transform: (phase: PrayerOfHealingDirectPhase) => PrayerOfHealingDirectPhase,
): SpellRecord {
  const phase = prayerOfHealingDirectPhase(spell);
  return {
    ...spell,
    mechanics: {
      ...spell.mechanics,
      phases: [transform(phase)],
    },
  } as SpellRecord;
}

export function prayerOfHealingDirectPhase(
  spell: SpellRecord,
): PrayerOfHealingDirectPhase {
  if (spell.mechanics.family !== "activation") {
    throw new Error("Prayer of Healing test fixture must be an activation.");
  }
  const phase = spell.mechanics.phases[0];
  if (
    phase === undefined ||
    phase.kind !== "direct" ||
    phase.attachment.kind !== "hole" ||
    phase.attachment.value.kind !== "target" ||
    phase.effects === undefined
  ) {
    throw new Error("Prayer of Healing test fixture must have target effects.");
  }
  return phase as PrayerOfHealingDirectPhase;
}

export function requireSuccess<A, E>(result: Result.Result<A, E>): A {
  if (Result.isSuccess(result)) return result.success;
  throw new Error(
    `Expected Result success, got ${JSON.stringify(result.failure)}.`,
  );
}

type FixtureBuild = CharacterSheetInput<undefined>["build"];

export function weaponMasteryBuild(input: {
  readonly startingClass: string;
  readonly advancements?: readonly string[];
  readonly featureUnitId: string;
  readonly selectedWeaponUnitIds: readonly string[];
}): FixtureBuild {
  return {
    ...armorClassBuild({
      startingClass: input.startingClass,
      ...(input.advancements === undefined
        ? {}
        : { advancements: input.advancements }),
    }),
    features: input.selectedWeaponUnitIds.map((unitId) => ({
      kind: "selectedClassChoice" as const,
      selectedFromUnitId: authoredUnitId(input.featureUnitId),
      unitId: authoredUnitId(unitId),
    })),
  };
}

export function selectedClassChoiceUnitIds(
  build: Pick<CharacterBuild, "features">,
  featureUnitId: string,
): readonly UnitRecord["id"][] {
  return build.features.flatMap((feature) =>
    feature.kind === "selectedClassChoice" &&
    feature.selectedFromUnitId === featureUnitId
      ? [feature.unitId]
      : [],
  );
}

export function authoredNonEmptyUnitIds(
  values: ReadonlyNonEmptyArray<string>,
): ReadonlyNonEmptyArray<UnitRecord["id"]> {
  const [first, ...rest] = values;
  return [authoredUnitId(first), ...rest.map(authoredUnitId)];
}

export function bardJackOfAllTradesBuild(input: {
  readonly totalLevel: 1 | 2 | 5;
  readonly proficiencyChoices?: CharacterBuild["proficiencyChoices"];
}): FixtureBuild {
  return {
    ...armorClassBuild({
      startingClass: "class_bard",
      advancements: Array.from(
        { length: input.totalLevel - 1 },
        () => "class_bard",
      ),
    }),
    proficiencyChoices: input.proficiencyChoices ?? [],
  };
}

export function druidLanguageBuild(): FixtureBuild {
  return {
    ...armorClassBuild({ startingClass: "class_druid" }),
    classFeatureLanguages: [
      {
        kind: "classFeatureLanguageGrant",
        sourceUnitId: authoredUnitId("druid_druidic"),
        language: "Druidic",
      },
    ],
  };
}

export function druidCircleLandBuild(input: {
  readonly druidLevel: number;
}): FixtureBuild {
  return {
    ...armorClassBuild({
      startingClass: "class_druid",
      advancements: Array.from(
        { length: input.druidLevel - 1 },
        () => "class_druid",
      ),
    }),
    classFeatureLanguages: [
      {
        kind: "classFeatureLanguageGrant",
        sourceUnitId: authoredUnitId("druid_druidic"),
        language: "Druidic",
      },
    ],
    features: [
      {
        kind: "selectedClassChoice",
        selectedFromUnitId: authoredUnitId("class_druid"),
        unitId: authoredUnitId("subclass_druid_circle_of_the_land"),
      },
    ],
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_druid"),
          spellcastingAbility: "wis",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["druidic_focus"],
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: [{ spellLevel: 1, count: 4 }],
        },
      },
    },
  };
}

export function druidWarlockCircleLandBookBuild(): FixtureBuild {
  return {
    ...druidCircleLandBuild({ druidLevel: 3 }),
    features: [
      ...druidCircleLandBuild({ druidLevel: 3 }).features,
      {
        kind: "selectedEldritchInvocation",
        selectedFromUnitId: authoredUnitId("warlock_eldritch_invocations"),
        selection: {
          kind: "nonRepeatable",
          invocationId: eldritchInvocationId("pact_of_the_tome"),
        },
      },
    ],
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_druid"),
          spellcastingAbility: "wis",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["druidic_focus"],
        },
        {
          sourceUnitId: authoredUnitId("class_warlock"),
          spellcastingAbility: "cha",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["arcane_focus"],
          bookOfShadows: {
            tag: "bookOfShadows",
            cantrips: [
              authoredUnitId("fire_bolt"),
              authoredUnitId("minor_illusion"),
              authoredUnitId("spare_the_dying"),
            ],
            ritualSpells: [
              authoredUnitId("detect_magic"),
              authoredUnitId("detect_poison_and_disease"),
            ],
            spellcastingFocus: "book_of_shadows",
          },
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: [{ spellLevel: 1, count: 4 }],
        },
        pactMagic: {
          kind: "pactMagic",
          slotLevel: 1,
          count: 1,
        },
      },
    },
  };
}

export function rogueLanguageBuild(
  extraLanguage: "Elvish" | "Sylvan",
): FixtureBuild {
  return {
    ...armorClassBuild({ startingClass: "class_rogue" }),
    classFeatureLanguages: [
      {
        kind: "classFeatureLanguageGrant",
        sourceUnitId: authoredUnitId("rogue_thieves_cant"),
        language: "Thieves' Cant",
      },
      {
        kind: "classFeatureLanguageChoice",
        sourceUnitId: authoredUnitId("rogue_thieves_cant"),
        language: extraLanguage,
      },
    ],
  };
}

function earnedFixtureFeatSelections(
  classes: readonly string[],
): CharacterBuild["features"] {
  const selections: CharacterBuild["features"][number][] = [];
  for (const classId of new Set(classes)) {
    const owner = srdUnitCollection.units.find((unit) => unit.id === classId);
    if (owner?.kind !== "class") continue;
    const level = classes.filter((id) => id === classId).length;
    for (const grant of owner.featureGrants) {
      if (grant.level > level) continue;
      const feature = srdUnitCollection.units.find(
        (unit) => unit.id === grant.unitId,
      );
      if (
        feature?.kind !== "class_feature" ||
        feature.mechanics.family !== "passive"
      )
        continue;
      const featGrant = feature.mechanics.grants.find(
        (fact) => fact.kind === "grant_feat",
      );
      if (featGrant?.kind !== "grant_feat") continue;
      const categories =
        "category" in featGrant ? [featGrant.category] : featGrant.categories;
      if (
        !categories.includes("fighting_style") &&
        !categories.includes("general")
      ) {
        throw new Error(
          "The armor-class fixture requires an explicit selection for this feat category.",
        );
      }
      selections.push({
        kind: "selectedClassChoice",
        selectedFromUnitId: feature.id,
        selectedFromGrantLevel: characterClassLevel(grant.level),
        unitId: authoredUnitId(
          categories.includes("fighting_style")
            ? "feat_archery"
            : "feat_ability_score_improvement",
        ),
      });
    }
  }
  return selections;
}

/** The unspent limited uses of the level 1 Orc that `armorClassBuild` makes. */
export const UNSPENT_ORC_RESOURCES = [
  { unitId: "orc_adrenaline_rush", count: 2, expended: 0 },
  { unitId: "orc_relentless_endurance", count: 1, expended: 0 },
];

export function armorClassBuild(input: {
  readonly startingClass: string;
  readonly advancements?: readonly string[];
  readonly armor?: string;
  readonly shield?: boolean;
  readonly weapon?: string;
  readonly weaponGrip?: WeaponGrip;
  readonly offHandWeapon?: string;
  readonly features?: CharacterBuild["features"];
}): FixtureBuild {
  const armorItemId =
    input.armor === undefined
      ? undefined
      : characterEquipmentItemId({
          slot: "armor",
          unitId: expectSuccess(
            characterEquipmentItemUnitId(authoredUnitId(input.armor)),
          ),
        });
  const shieldItemId =
    input.shield === true
      ? characterEquipmentItemId({
          slot: "shield",
          unitId: expectSuccess(
            characterEquipmentItemUnitId(authoredUnitId("equipment_shield")),
          ),
        })
      : undefined;
  const weaponItemId =
    input.weapon === undefined
      ? undefined
      : characterEquipmentItemId({
          slot: "main",
          unitId: expectSuccess(
            characterEquipmentItemUnitId(authoredUnitId(input.weapon)),
          ),
        });
  const offHandWeaponItemId =
    input.offHandWeapon === undefined
      ? undefined
      : characterEquipmentItemId({
          slot: "off",
          unitId: expectSuccess(
            characterEquipmentItemUnitId(authoredUnitId(input.offHandWeapon)),
          ),
        });
  return {
    development: undefined,
    progression: {
      startingClass: classUnitId(authoredUnitId(input.startingClass)),
      advancements: (input.advancements ?? []).map((classId) => ({
        classUnitId: classUnitId(authoredUnitId(classId)),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        constitutionModifierAtGain: 1,
      })),
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: expectSuccess(
      abilityScoreAssignment({
        str: 13,
        dex: 14,
        con: 13,
        int: 8,
        wis: 16,
        cha: 10,
      }),
    ),
    proficiencyChoices: [],
    features:
      input.features ??
      earnedFixtureFeatSelections([
        input.startingClass,
        ...(input.advancements ?? []),
      ]),
    magicInitiateSpellAccesses: [],
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [
        ...(armorItemId === undefined || input.armor === undefined
          ? []
          : [
              characterBuildCatalogEquipmentItem({
                itemId: armorItemId,
              }),
            ]),
        ...(shieldItemId === undefined
          ? []
          : [
              characterBuildCatalogEquipmentItem({
                itemId: shieldItemId,
              }),
            ]),
        ...(weaponItemId === undefined
          ? []
          : [characterBuildCatalogEquipmentItem({ itemId: weaponItemId })]),
        ...(offHandWeaponItemId === undefined
          ? []
          : [
              characterBuildCatalogEquipmentItem({
                itemId: offHandWeaponItemId,
              }),
            ]),
      ],
      loadout: {
        ...(armorItemId === undefined ? {} : { armor: armorItemId }),
        ...(shieldItemId === undefined ? {} : { shield: shieldItemId }),
        ...(weaponItemId === undefined
          ? {}
          : {
              weapon: {
                itemId: weaponItemId,
                grip: input.weaponGrip ?? "one_handed",
              },
            }),
        ...(offHandWeaponItemId === undefined
          ? {}
          : { offHandWeapon: { itemId: offHandWeaponItemId } }),
      },
    },
  };
}

export function sorcererFontOfMagicBuild(
  input: {
    readonly sorcererAdvancements?: number;
    readonly spellSlots?: readonly {
      readonly spellLevel: number;
      readonly count: number;
    }[];
  } = {},
): FixtureBuild {
  const build = armorClassBuild({
    startingClass: "class_sorcerer",
    advancements: Array.from(
      { length: input.sorcererAdvancements ?? 1 },
      () => "class_sorcerer",
    ),
  });

  return {
    ...build,
    features: [
      ...build.features,
      {
        kind: "selectedSorcererMetamagicOption" as const,
        selectedFromUnitId: SORCERER_METAMAGIC_UNIT_ID,
        optionId: testSorcererMetamagicOptionId("sorcerer_empowered_spell"),
      },
      {
        kind: "selectedSorcererMetamagicOption" as const,
        selectedFromUnitId: SORCERER_METAMAGIC_UNIT_ID,
        optionId: testSorcererMetamagicOptionId("sorcerer_heightened_spell"),
      },
    ],
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_sorcerer"),
          spellcastingAbility: "cha",
          cantrips: [
            authoredUnitId("light"),
            authoredUnitId("prestidigitation"),
            authoredUnitId("shocking_grasp"),
          ],
          spellbook: [],
          preparedSpells: [
            authoredUnitId("burning_hands"),
            authoredUnitId("detect_magic"),
          ],
          spellcastingFocuses: ["arcane_focus"],
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: input.spellSlots ?? [{ spellLevel: 1, count: 3 }],
        },
      },
    },
  };
}

export function testSorcererMetamagicOptionId(optionId: string) {
  return requireSuccess(sorcererMetamagicOptionId(optionId));
}

export function warlockSpellcastingWithCantrips(
  cantrips: readonly string[],
): NonNullable<CharacterBuild["spellcasting"]> {
  return {
    sources: [
      {
        sourceUnitId: authoredUnitId("class_warlock"),
        spellcastingAbility: "cha",
        cantrips: cantrips.map(authoredUnitId),
        spellbook: [],
        preparedSpells: [],
        spellcastingFocuses: ["arcane_focus"],
      },
    ],
    slotPools: {
      pactMagic: {
        kind: "pactMagic",
        slotLevel: 1,
        count: 1,
      },
    },
  };
}

export function warlockMagicalCunningBuild(input: {
  readonly warlockAdvancements: number;
  readonly pactSlotCount: number;
  readonly pactSlotLevel: number;
}): FixtureBuild {
  return {
    ...armorClassBuild({
      startingClass: "class_warlock",
      advancements: Array.from(
        { length: input.warlockAdvancements },
        () => "class_warlock",
      ),
    }),
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_warlock"),
          spellcastingAbility: "cha",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["arcane_focus"],
        },
      ],
      slotPools: {
        pactMagic: {
          kind: "pactMagic",
          slotLevel: input.pactSlotLevel,
          count: input.pactSlotCount,
        },
      },
    },
  };
}

export function wizardBuild(input: {
  readonly wizardAdvancements: number;
}): FixtureBuild {
  return {
    ...armorClassBuild({
      startingClass: "class_wizard",
      advancements: Array.from(
        { length: input.wizardAdvancements },
        () => "class_wizard",
      ),
    }),
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_wizard"),
          spellcastingAbility: "int",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["arcane_focus"],
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots:
            input.wizardAdvancements >= 3
              ? [
                  { spellLevel: 1, count: 4 },
                  { spellLevel: 2, count: 3 },
                ]
              : [{ spellLevel: 1, count: 3 }],
        },
      },
    },
  };
}

export function wizardWarlockBuild(): FixtureBuild {
  return {
    ...wizardBuild({ wizardAdvancements: 0 }),
    spellcasting: {
      ...wizardBuild({ wizardAdvancements: 0 }).spellcasting!,
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: [{ spellLevel: 1, count: 2 }],
        },
        pactMagic: {
          kind: "pactMagic",
          slotLevel: 1,
          count: 1,
        },
      },
    },
  };
}

export function prayerOfHealingClericBuild(): FixtureBuild {
  return {
    ...armorClassBuild({
      startingClass: "class_cleric",
      advancements: ["class_cleric", "class_cleric"],
    }),
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_cleric"),
          spellcastingAbility: "wis",
          cantrips: [],
          spellbook: [],
          preparedSpells: [authoredUnitId("prayer_of_healing")],
          spellcastingFocuses: ["holy_symbol"],
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: [
            { spellLevel: 1, count: 4 },
            { spellLevel: 2, count: 2 },
          ],
        },
      },
    },
  };
}

export function expectSuccess<A, E>(result: Result.Result<A, E>): A {
  if (Result.isSuccess(result)) return result.success;
  throw new Error(
    `Expected Result success, got ${JSON.stringify(result.failure)}.`,
  );
}
