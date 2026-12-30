export * from "./consumer-protocol.ts";

export {
  parseFreshCharacterSheet,
  parseCharacterSheet,
  rebuildCharacterSheet,
  restoreCharacterSheet,
} from "./sheet-lifecycle.ts";
export {
  retainCharacterSheet,
  retainCharacterSheetState,
  type CharacterSheetRestoreIssue,
  type CharacterSheetSave,
  type CharacterSheetSaveIssue,
  type StoredCharacterSheet,
} from "./stored-character-sheet.ts";
export {
  FreshCharacterSheetProjectionSchema,
  CharacterSheetConstructionIssueSchema,
  CharacterSheetConstructionIssuesSchema,
  freshCharacterSheetProjection,
  isFreshSpellcastingCharacterSheet,
} from "./fresh-character-sheet.ts";
export {
  CHARACTER_SHEET_REST_ACTIVITY_INTERRUPTION_VALUES,
  CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
  CHARACTER_SHEET_KNOCKED_OUT_UNCONSCIOUS,
  CHARACTER_SHEET_LONG_REST_BASE_TICKS,
  CHARACTER_SHEET_LONG_REST_WAIT_TICKS,
  CHARACTER_SHEET_NO_HEROIC_INSPIRATION,
  CHARACTER_SHEET_NO_OTHER_PROFICIENCY_BONUS,
  CHARACTER_SHEET_OTHER_PROFICIENCY_BONUS_APPLIES,
  CHARACTER_SHEET_SHORT_REST_TICKS,
  SPELL_SLOT_SOURCE_VALUES,
  CharacterSheetIdSchema,
  CharacterSheetIssueSchema,
  CharacterSheetRetainedCompanionId,
  characterSheetIssue,
  parseCharacterSheetRetainedCompanionId,
  isCharacterSheetPointPoolResourceUnitId,
  isCharacterSheetUseCountResourceUnitId,
  retainedCompanionProtocolFacts,
} from "./sheet-types.ts";
export {
  characterSheetAbilityCheckAbility,
  characterSheetAbilityCheckProficiencyBonusProjection,
  characterSheetAbilityCheckProficiencyBonus,
  characterSheetJumpDistanceAbility,
  characterSheetLinkedSpeedGrants,
  characterSheetProficiencyBonusForCharacterLevel,
} from "./ability-checks.ts";
export {
  characterSheetArmorClass,
  characterSheetArmorClassProjection,
} from "./armor-class.ts";
export { projectCharacterSheetEquipmentDefinition } from "./equipment-definition-projection.ts";
export {
  characterSheetEquipmentLoadoutIssueMessage,
  setCharacterSheetEquipmentLoadout,
} from "./equipment-loadout.ts";
export type {
  CharacterSheetEquipmentLoadoutIssue,
  CharacterSheetEquipmentLoadoutIssues,
  CharacterSheetEquipmentLoadoutPatch,
} from "./equipment-loadout.ts";
export type {
  CharacterSheetArmorDefinitionFacts,
  CharacterSheetEquipmentDefinitionIssue,
  CharacterSheetEquipmentDefinitionIssues,
  CharacterSheetEquipmentDefinitionProjection,
  CharacterSheetShieldDefinitionFacts,
} from "./equipment-definition-projection.ts";
export {
  CHARACTER_SHEET_FEATURE_EVIDENCE_BRANCHES,
  CHARACTER_SHEET_FEATURE_PATH_DISPOSITIONS,
  PARTIAL_CHARACTER_SHEET_FEATURE_PROJECTION_ISSUE_CODES,
  projectCharacterSheetFeature,
  projectPartialCharacterSheetFeature,
  type CharacterSheetClassFeatureFacts,
  type CharacterSheetFeatFacts,
  type CharacterSheetFeatureEvidenceBranch,
  type CharacterSheetFeaturePathDisposition,
  type CharacterSheetFeaturePathEvidence,
  type CharacterSheetFeatureProjection,
  type CharacterSheetSpeciesTraitFacts,
  type PartialCharacterSheetFeatureProjection,
  type PartialCharacterSheetFeatureProjectionIssue,
  type PartialCharacterSheetFeatureProjectionIssueCode,
  type PartialCharacterSheetFeatureProjectionResult,
} from "./character-feature-projection.ts";
export {
  CHARACTER_SHEET_SPELL_EVIDENCE_BRANCHES,
  CHARACTER_SHEET_SPELL_PATH_DISPOSITIONS,
  PARTIAL_CHARACTER_SHEET_SPELL_PROJECTION_ISSUE_CODES,
  projectCharacterSheetSpell,
  projectCharacterSheetSpellSource,
  projectPartialCharacterSheetSpell,
  type CharacterSheetSpellComponents,
  type CharacterSheetSpellEvidenceBranch,
  type CharacterSheetSpellFacts,
  type CharacterSheetSpellMechanics,
  type CharacterSheetSpellPathDisposition,
  type CharacterSheetSpellPathEvidence,
  type CharacterSheetSpellSource,
  type PartialCharacterSheetSpellProjection,
  type PartialCharacterSheetSpellProjectionIssue,
  type PartialCharacterSheetSpellProjectionIssueCode,
  type PartialCharacterSheetSpellProjectionResult,
} from "./character-spell-projection.ts";
export {
  characterSheetClassFeaturePreparedSpellAccessesForBuild,
  characterSheetClassFeatureSelectedReferenceProjection,
} from "./class-feature-spells.ts";
export {
  characterSheetDruidCircleLandPreparedSpellAccess,
  characterSheetDruidWildShapeKnownForms,
  druidCircleLandChoicesForBuild,
} from "./druid-features.ts";
export { fiendishResilienceDamageTypeChoicesForBuild } from "./passive-defenses.ts";
export {
  characterSheetCompanion,
  createRetainedFamiliarLikeCompanion,
  parseCharacterSheetRetainedCompanionCurrentHitPoints,
  replaceCharacterSheetCompanion,
} from "./companions.ts";
export {
  applyCharacterSheetSpellRestBenefit,
  applyLayOnHands,
  applyLayOnHandsWithRoute,
  characterSheetHitDice,
} from "./healing-rest-benefit.ts";
export {
  characterSheetCurrentHp,
  characterSheetHitPointMaximum,
  characterSheetHitPointMaximumProjection,
  characterSheetHitPointMaximumProjectionWithIssues,
  characterSheetHitPoints,
  characterSheetHitPointsCurrentHp,
  characterSheetNormalHitPointMaximum,
  characterSheetTempHp,
} from "./hit-points.ts";
export type { CharacterSheetHitPointMaximumProjectionIssue } from "./hit-points.ts";
export {
  characterSheetMonkUncannyMetabolismUseState,
  characterSheetMonksFocusSaveDc,
  characterSheetResources,
  spendCharacterSheetSpellAccessFreeCast,
  useMonkUncannyMetabolismWhenRollingInitiative,
} from "./resources.ts";
export { spendCharacterSheetLimitedUse } from "./limited-use-spend.ts";
export {
  characterSheetLongRestCalendarGate,
  completeLongRestSpellSlotRecoveryResetWithRoute,
  completeLongRestWeaponMasteryReselectionWithRoute,
  completeLongRest,
  completeShortRestSpellSlotRecoveryWithRoute,
  completeMagicalCunningRite,
  completeShortRest,
  finishLongRest,
  finishShortRest,
  interruptLongRest,
  interruptShortRest,
  startLongRest,
  startShortRest,
} from "./rests.ts";
export { characterSheetWeaponMasterySelectedReferenceProjection } from "./weapon-mastery.ts";
export {
  advanceFindFamiliarRitual,
  characterSheetFindFamiliarRitualContract,
  findFamiliarRitualGeneration,
  FindFamiliarRitualProgressSchema,
  interruptFindFamiliarRitual,
  reconcileFindFamiliarRitualConcentration,
  restoreFindFamiliarRitual,
  RitualAttemptOrdinalSchema,
  startFindFamiliarRitual,
  type FindFamiliarRitualIssue,
  type RetainedFindFamiliarRitual,
  type RitualAttemptOrdinal,
} from "./find-familiar-ritual.ts";
export {
  characterBuildHasSpellbookSpell,
  characterSheetSpellInvocation,
  characterSheetSpellbookRitualAccess,
  characterSheetSpellbookRitualInvocationProjection,
} from "./spell-invocation.ts";
export {
  characterSheetPactSlots,
  characterSheetSpellSlotSourceState,
  characterSheetSpellSlots,
  replaceOrdinarySpellSlotExpenditure,
  replaceCharacterSheetSpellSlotSourceState,
} from "./spell-slots.ts";
export { timePassed } from "./time-passage.ts";
export type {
  CharacterPactSlotExpenditure,
  CharacterSheetConstructionIssue,
  CharacterSheetAbilityCheckAbility,
  CharacterSheetAbilityCheckAbilityInput,
  CharacterSheetAbilityCheckAbilitySubstitution,
  CharacterSheetAbilityCheckOtherProficiencyBonusState,
  CharacterSheetAbilityCheckProficiencyBonus,
  CharacterSheetAbilityCheckProficiencyBonusInput,
  CharacterSheetSpellSlotRecoveryChoice,
  CharacterSheetSpellSlotRecoveryRefund,
  CharacterSheetSpellSlotRecoveryRestRouteResult,
  CharacterSheetArmorClassProjection,
  CharacterSheetArmorClassProjectionRoute,
  CharacterSheetArmorClassStateInput,
  CharacterSheetBookOfShadowsPresence,
  CharacterSheetBookOfShadowsRitualInvocation,
  CharacterSheetClassFeaturePreparedSpellAccess,
  CharacterSheetClassFeatureSelectedReferenceProjection,
  CharacterSheetClassFeatureSelectedReferenceProjectionRoute,
  CharacterSheetCompanion,
  CharacterSheetCompanionCreatureTypeOverride,
  CharacterSheetCompanionFormSelection,
  CharacterSheetCondition,
  CharacterSheetCreatedSpellSlotState,
  CharacterSheetDeadDeathSaves,
  CharacterSheetDruidCircleLand,
  CharacterSheetDruidCircleLandPreparedSpellAccess,
  CharacterSheetDruidWildShapeKnownFormReplacement,
  CharacterSheetDruidWildShapeKnownForms,
  CharacterSheetElapsedTimeResult,
  CharacterSheetFontOfMagicSlotToSorceryPointsInput,
  CharacterSheetFontOfMagicSorceryPointsToSpellSlotInput,
  CharacterSheetSpellSlotSource,
  CharacterSheetHitDieSpend,
  CharacterSheetHitDieState,
  CharacterSheetHitPointMaximumProjection,
  CharacterSheetHitPointMaximumProjectionRoute,
  CharacterSheetHitPoints,
  CharacterSheetHitPointsInput,
  CharacterSheetHeroicInspiration,
  CharacterSheetId,
  CharacterSheetInput,
  CharacterSheetRebuildInput,
  CharacterSheetWithSpellSlots,
  CharacterSheetIssue,
  CharacterSheetJumpDistanceAbility,
  CharacterSheetJumpDistanceAbilityInput,
  CharacterSheetJumpDistanceAbilitySubstitution,
  CharacterSheetLayOnHandsInput,
  CharacterSheetLayOnHandsRoute,
  CharacterSheetLayOnHandsRouteResult,
  CharacterSheetLayOnHandsResult,
  CharacterSheetLinkedSpeedGrant,
  CharacterSheetLongRestCalendarGate,
  CharacterSheetLongRestCompletion,
  CharacterSheetLongRestCompletionInput,
  CharacterSheetLongRestInput,
  CharacterSheetLongRestInterruption,
  CharacterSheetLongRestInterruptionInput,
  CharacterSheetLongRestInterruptionOutcome,
  CharacterSheetLongRestStart,
  CharacterSheetLongRestStartInput,
  CharacterSheetLongRestStartTiming,
  CharacterSheetMagicalCunningInput,
  CharacterSheetMonkUncannyMetabolismInitiativeInput,
  CharacterSheetMonkUncannyMetabolismUseState,
  CharacterSheetMonksFocusSaveDc,
  CharacterSheetPactSlotState,
  CharacterSheetPendingDeathSaves,
  CharacterSheetPointPoolResourceUnitId,
  CharacterSheetPositiveHpUnconscious,
  CharacterSheetRetainedCompanionCreationInput,
  CharacterSheetRetainedCompanionCreationSource,
  CharacterSheetRetainedCompanionCurrentHitPoints,
  CharacterSheetRetainedCompanionHitPoints,
  CharacterSheetRetainedCompanionManifestation,
  CharacterSheetRetainedCompanionProtocol,
  CharacterSheetRetainedCompanionProtocolFacts,
  CharacterSheetRetainedCompanionProtocolTag,
  CharacterSheetRetainedCompanionResolvedFormProof,
  CharacterSheetRetainedCompanionState,
  CharacterSheetResourceRecoveryState,
  CharacterSheetResourceState,
  CharacterSheetSpellAccess,
  CharacterSheetSpellAccessFreeCastExpenditure,
  CharacterSheetSpellAccessFreeCastKey,
  CharacterSheetSpellAccessFreeCastResource,
  CharacterSheetRouteEvent,
  CharacterSheetRouteFact,
  CharacterSheetRouteFill,
  CharacterSheetRouteHole,
  CharacterSheetRouteOwner,
  CharacterSheetRouteSubject,
  CharacterSheetRestActivityInterruption,
  CharacterSheetRestFeatureUse,
  CharacterSheetShortRestCompletion,
  CharacterSheetShortRestCompletionInput,
  CharacterSheetShortRestInput,
  CharacterSheetPreparedSpellRestReplacement,
  CharacterSheetShortRestInterruption,
  CharacterSheetShortRestInterruptionInput,
  CharacterSheetShortRestInterruptionOutcome,
  CharacterSheetShortRestStart,
  CharacterSheetShortRestStartInput,
  CharacterSheetSpellInvocation,
  CharacterSheetSpellInvocationInput,
  CharacterSheetSpellInvocationKind,
  CharacterSheetSpellRestBenefitInput,
  CharacterSheetSpellRestBenefitRecipient,
  CharacterSheetSpellRestBenefitRecipientEligibility,
  CharacterSheetSpellRestBenefitResult,
  CharacterSheetSpellSlotSourceState,
  CharacterSheetSpellSlotState,
  CharacterSheetSpellbookRitualAccess,
  CharacterSheetSpellbookRitualAccessInput,
  CharacterSheetSpellbookRitualInvocation,
  CharacterSheetSpellbookRitualInvocationProjection,
  CharacterSheetSpellbookRitualInvocationRoute,
  CharacterSheetSpentHitDiePool,
  CharacterSheetStableRecovery,
  CharacterSheetTimePassedInput,
  CharacterSheetUseCountResourceUnitId,
  CharacterSheetWeaponMasteryReselection,
  CharacterSheetWeaponMasteryReselectionAcceptedRoute,
  CharacterSheetWeaponMasteryReselectionRejectedRoute,
  CharacterSheetWeaponMasteryReselectionRouteResult,
  CharacterSheetWeaponMasterySelectedReferenceProjection,
  CharacterSheetWeaponMasterySelectedReferenceProjectionRoute,
  CharacterSheetZeroHpLifecycle,
  CharacterSheetZeroHpLifecycleInput,
  CharacterSpellSlotExpenditure,
} from "./sheet-types.ts";
export type {
  FreshNonSpellcastingCharacterSheet,
  FreshCharacterSheetProjection,
  FreshSpellcastingCharacterSheet,
} from "./fresh-character-sheet.ts";

export {
  exchangeCharacterSheetResource,
  type CharacterSheetResourceExchangeInput,
  type CharacterSheetResourceExchangeSpend,
} from "./resource-exchange.ts";
export {
  convertFontOfMagicSorceryPointsToSpellSlot,
  convertFontOfMagicSpellSlotToSorceryPoints,
} from "./font-of-magic-exchanges.ts";

export { characterSheetWithEquipment } from "./equipment-loadout.ts";
export { characterSheetPassiveDefenseProjection } from "./passive-defenses.ts";
export {
  characterSheetAfterEquipmentChange,
  endCharacterSheetAttunement,
  type CharacterSheetAttunementFocus,
} from "./attunement.ts";

export {
  applyCharacterSheetWeaponDawnReset,
  type CharacterSheetWeaponDawnResetIssue,
} from "./weapon-dawn-reset.ts";

export {
  applyCharacterSheetOwnedItemDawnRecharge,
  discoverCharacterSheetOwnedItemDawnRecharge,
  type CharacterSheetOwnedItemDawnRechargeHole,
  type CharacterSheetOwnedItemDawnRechargeInput,
  type CharacterSheetOwnedItemDawnRechargeIssue,
  type CheckedDawnOccurrence,
} from "./owned-item-dawn-recharge.ts";
export { giveCharacterSheetMagicItem } from "./magic-item-gift.ts";
export { characterSheetAtDawn, type CharacterSheetDawnResult } from "./dawn.ts";

export {
  advanceCharacterSheetClassLevel,
  type CharacterSheetClassLevelGainInput,
} from "./class-level-gain.ts";
