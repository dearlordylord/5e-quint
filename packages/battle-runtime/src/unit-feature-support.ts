// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ability-check-ability-substitution
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.failed-saving-throw-reaction-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.magic-action-restore-or-save-damage
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-save-protected-creatures
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.paladin-divine-sense
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.unarmed-strike-damage-type-choice
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.emanation-aura-member-grant
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.feature-failed-save-damage-roll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-damage-roll-ability-modifier
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.spell-slot-healing-caster-recovery
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.passive-initiative-roll-mode unit-feature.ongoing-feature-activation-movement-rider
import type {
  AttackRollDefenseSelection as SharedAttackRollDefenseSelection,
  CharacterClassLevel,
} from "@dnd/shared/game-facts";
// RAW-COVERAGE: runtime-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.bonus-action-healing-movement-rider
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.alternate-action-cost unit-feature.ongoing-feature-fly-speed-grant unit-feature.ongoing-feature-sense-grant unit-feature.ongoing-feature-size-change unit-feature.action-surge-resource unit-feature.acrobatic-movement unit-feature.attack-action-area-save-damage-replacement unit-feature.attack-action-attack-count-scaling unit-feature.attack-damage-reduction-zero-damage-redirect unit-feature.attack-damage-rider unit-feature.attack-damage-die-floor unit-feature.attack-roll-miss-to-hit-replacement unit-feature.bardic-inspiration-grant unit-feature.bonus-action-dash-temporary-hit-points unit-feature.bonus-action-delegated-standard-actions unit-feature.bonus-action-ongoing-rage unit-feature.brutal-strike unit-feature.creature-space-movement-permission unit-feature.cunning-strike unit-feature.druid-wild-shape-known-form unit-feature.enemy-zero-hit-point-temporary-hit-points unit-feature.d20-test-feature-die unit-feature.failed-saving-throw-reroll unit-feature.first-attack-roll-reckless-advantage unit-feature.grappler unit-feature.hide-action-obscurement-permission unit-feature.hunters-prey unit-feature.initiative-proficiency-and-swap unit-feature.innate-sorcery-activation unit-feature.light-extra-attack-damage-ability-modifier unit-feature.magic-action-area-save-damage-healing unit-feature.magic-action-healing-pool unit-feature.magic-action-save-gated-condition unit-feature.martial-arts-attack-projection unit-feature.monk-focus-battle-options unit-feature.open-hand-technique unit-feature.paladin-sacred-weapon unit-feature.passive-ability-check-roll-mode unit-feature.passive-armor-class-bonus unit-feature.passive-damage-resistance unit-feature.passive-ranged-attack-roll-bonus unit-feature.passive-saving-throw-roll-mode unit-feature.passive-speed-bonus unit-feature.passive-speed-kind-grants unit-feature.potent-cantrip unit-feature.reaction-roll-or-damage-reduction unit-feature.retaliation-reaction-attack unit-feature.remarkable-athlete unit-feature.rogue-steady-aim unit-feature.save-damage-replacement unit-feature.self-bonus-action-healing unit-feature.touch-healing-pool unit-feature.spell-slot-healing-modifier unit-feature.stunning-strike unit-feature.weapon-critical-range-19 unit-feature.weapon-damage-dice-roll-choice unit-feature.weapon-mastery-sap unit-feature.weapon-mastery-topple unit-feature.weapon-mastery-cleave unit-feature.weapon-mastery-push unit-feature.weapon-mastery-slow unit-feature.fighter-tactical-master unit-feature.zero-hit-point-replacement unit-feature.class-cantrip-damage-modifier
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.cunning-strike-option-grant
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-natural-one-reroll
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.weapon-mastery-graze
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.weapon-mastery-nick
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.combat-turn-start-heroic-inspiration
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.d20-test-die-minimum
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.giant-ancestry-after-hit
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.giant-ancestry-damage-taken
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.giant-ancestry-retaliatory-damage
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.giant-ancestry-teleport
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.emanation-aura unit-feature.emanation-aura-radius
import { d20TestFeatureDieOwnUse } from "@dnd/surface/surface/mechanics-admission";
import {
  passiveArmorClassBonusProfileForUnit,
  type PassiveArmorClassBonusProfile,
} from "@dnd/surface/surface/passive-armor-class-bonus";
import { optionalProperty } from "./optional-property.ts";
import { Match, Result, Schema } from "effect";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import {
  AttackDamageRiderMechanicsSchema,
  MAGIC_ACTION_SAVE_GATED_CONDITION_EARLY_ENDS,
} from "@dnd/surface/surface/schema";
import { sameStringSet } from "./same-string-set.ts";
import {
  battleMagicActionRestoreOrSaveDamageSupportForUnit,
  magicActionRestoreOrSaveDamageProfileForUnit,
  MAGIC_ACTION_RESTORE_OR_SAVE_DAMAGE_SUPPORT_PROFILE,
  type BattleMagicActionRestoreOrSaveDamageSupportProfile,
} from "./restore-or-save-damage-support.ts";
import {
  elapsedTimeTicksFromTimeSpanDuration,
  type ElapsedTimeTicks,
} from "@dnd/shared-algebras/elapsed-time-algebra";
import { CLASS_NAMES, type CreatureType, unitId } from "@dnd/shared/game-facts";
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  attackOutcomeTriggerFiresForEveryAttack,
  attackOutcomeTriggerFiresOnlyFor,
  attackOutcomeTriggerFiresOnlyForAnyOf,
  type AttackOutcomeFacets,
  type AttackOutcomeTrigger,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import { zeroHitPointReplacementUnitProfile } from "@dnd/shared-algebras/zero-hit-point-replacement-algebra";
import { MONK_WEAPON_ATTACK_FACETS } from "@dnd/shared-algebras/martial-arts-algebra";
import {
  ARMOR_CATEGORIES,
  CONDITIONS as ALL_CONDITIONS,
  ClassLevel,
  DAMAGE_TYPES,
  classLevel,
  movementDeltaFeet,
  movementFeet,
  resourceCount,
  type Condition,
  type DamageType,
  type DamageDieSize,
  type MovementDeltaFeet,
  type MovementFeet,
  type ReadonlyNonEmptyArray,
  type ResourceCount,
} from "@dnd/shared/types";
import { damageTakenReactionTrigger } from "./damage-taken-reaction-trigger-admission.ts";
import type { DamageTakenReactionTrigger } from "./damage-taken-reaction-trigger.ts";
import { spellOutcomeTrigger } from "./spell-outcome-trigger-admission.ts";
import type { SpellOutcomeTrigger } from "./spell-outcome-trigger.ts";
import type {
  Ability,
  ActivatedAbilityMechanics,
  AttackDamageRiderMechanics,
  ActionRestriction,
  AreaDirectEffectAtom,
  AreaShapeSpec,
  ClassCantripDamageAbilityModifierMechanics,
  ClassName,
  DiceAmount,
  DiceDelta,
  DiceExpr,
  EffectAtom,
  EquipmentPredicate,
  DragonbornSpeciesSource,
  EmanationAuraMemberGrant as SurfaceEmanationAuraMemberGrant,
  FeatureAugmentAddition,
  MagicActionSaveGatedConditionMechanics,
  PassiveMechanics,
  RestChoiceResistanceFacts,
  RestChoiceResistanceHoleId,
  SpeciesLineageChoiceMechanics,
  SpeciesAncestryBenefitId,
  SpellDamageRollAbilityModifierMechanics,
  SpellSaveProtectedCreaturesMechanics,
  Skill,
  FailedSavingThrowReactionRerollMechanics,
  StandardActionKind,
  AuthoredUnitSource,
  DcSource,
} from "@dnd/surface/surface/types";
import {
  isCombatTurnStartHeroicInspirationMechanics,
  isEffectAtom,
  restChoiceResistance,
} from "@dnd/surface/surface/types";
import type { BattleUnitRef } from "./battle-init.ts";
import {
  findCharacterClassLevel,
  type CharacterBattleClassLevel,
  type CharacterBattleClassLevelInit,
} from "./character-class-level.ts";
import { type BrutalStrikeProfile } from "./procedure-execution/brutal-strike.ts";
import {
  admitAtomicClassFeatureProcedure,
  type AtomicClassFeatureProcedureFacts,
} from "./procedure-admission/atomic-class-feature.ts";
import { admitAtomicSpeciesTraitProcedure } from "./procedure-admission/atomic-species-trait-procedure.ts";
import {
  admitDruidWildShapeProcedure,
  type DruidWildShapeProcedureTemplate,
} from "./procedure-admission/druid-wild-shape.ts";
import {
  admitFailedSavingThrowRerollProcedure,
  type FailedSavingThrowRerollProcedureFacts,
} from "./procedure-admission/failed-saving-throw-reroll.ts";
import {
  admitMonkFocusProcedure,
  type MonkFocusProcedureFacts,
} from "./procedure-admission/monk-focus.ts";
import { admitWeaponMasteryProcedure } from "./procedure-admission/weapon-mastery.ts";
import { attackOutcomeTriggerForAuthoredTrigger } from "./procedure-admission/attack-outcome-trigger.ts";
import {
  battleFollowUpAttack,
  followUpAttackAsksTargetFact,
  HORDE_BREAKER_SECOND_TARGET_FACT_QUESTION,
} from "./procedure-admission/follow-up-attack.ts";
export {
  battleWeaponMasteryCleaveSupportForUnit,
  battleWeaponMasteryGrazeSupportForUnit,
  battleWeaponMasteryPushSupportForUnit,
  battleWeaponMasterySapSupportForUnit,
  battleWeaponMasterySlowSupportForUnit,
  battleWeaponMasteryToppleSupportForUnit,
  type BattleWeaponMasteryCleaveSupport,
  type BattleWeaponMasteryGrazeSupport,
  type BattleWeaponMasteryPushSupport,
  type BattleWeaponMasterySapSupport,
  type BattleWeaponMasterySlowSupport,
  type BattleWeaponMasteryToppleSupport,
} from "./procedure-admission/weapon-mastery.ts";
export type {
  BrutalStrikeEffect,
  BrutalStrikeHamstringEffect,
  BrutalStrikeOptionId,
  BrutalStrikeProfile,
} from "./procedure-execution/brutal-strike.ts";

export const WEAPON_OR_UNARMED_CRITICAL_RANGE_19_SUPPORT_PROFILE =
  "weaponOrUnarmedCriticalRange19";
export const ATTACK_DAMAGE_RIDER_SUPPORT_PROFILE = "attackDamageRider";
export const COMBAT_TURN_START_HEROIC_INSPIRATION_SUPPORT_PROFILE =
  "combatTurnStartHeroicInspiration";
export const SAVE_DAMAGE_REPLACEMENT_SUPPORT_PROFILE = "saveDamageReplacement";
export const REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE =
  "reactionRollOrDamageReduction";
const CUTTING_WORDS_REACTION_RANGE_FEET = 60;
export const ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE =
  "attackDamageReductionZeroDamageRedirect";
export const PASSIVE_ARMOR_CLASS_BONUS_SUPPORT_PROFILE =
  "passiveArmorClassBonus";
export const INITIATIVE_PROFICIENCY_AND_SWAP_SUPPORT_PROFILE =
  "initiativeProficiencyAndSwap";
export const ATTACK_ACTION_AREA_SAVE_DAMAGE_REPLACEMENT_SUPPORT_PROFILE =
  "attackActionAreaSaveDamageReplacement";
export const D20_TEST_NATURAL_ONE_REROLL_SUPPORT_PROFILE =
  "d20TestNaturalOneReroll";
export const GIANT_ANCESTRY_AFTER_HIT_SUPPORT_PROFILE = "giantAncestryAfterHit";
export const GIANT_ANCESTRY_DAMAGE_TAKEN_SUPPORT_PROFILE =
  "giantAncestryDamageTaken";
export const GIANT_ANCESTRY_RETALIATORY_DAMAGE_SUPPORT_PROFILE =
  "giantAncestryRetaliatoryDamage";
export const GIANT_ANCESTRY_TELEPORT_SUPPORT_PROFILE = "giantAncestryTeleport";
export const PASSIVE_SAVING_THROW_ROLL_MODE_SUPPORT_PROFILE =
  "passiveSavingThrowRollMode";
export const PASSIVE_ABILITY_CHECK_ROLL_MODE_SUPPORT_PROFILE =
  "passiveAbilityCheckRollMode";
export const PASSIVE_DAMAGE_RESISTANCE_SUPPORT_PROFILE =
  "passiveDamageResistance";
export const PASSIVE_CONDITION_IMMUNITY_SUPPORT_PROFILE =
  "passiveConditionImmunity";
export const SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_SUPPORT_PROFILE =
  "spellDamageRollAbilityModifier";
export const SPELL_SAVE_PROTECTED_CREATURES_SUPPORT_PROFILE =
  "spellSaveProtectedCreatures";
export const ABILITY_CHECK_ABILITY_SUBSTITUTION_SUPPORT_PROFILE =
  "abilityCheckAbilitySubstitution";
export const FAILED_SAVING_THROW_REACTION_REROLL_SUPPORT_PROFILE =
  "failedSavingThrowReactionReroll";
export const ACROBATIC_MOVEMENT_SUPPORT_PROFILE = "acrobaticMovement";
export const D20_TEST_DIE_MINIMUM_SUPPORT_PROFILE = "d20TestDieMinimum";
export const CREATURE_SPACE_MOVEMENT_PERMISSION_SUPPORT_PROFILE =
  "creatureSpaceMovementPermission";
export * from "./unit-feature-execution-constants.ts";
export {
  battleMagicActionRestoreOrSaveDamageSupportForUnit,
  RESTORE_OR_SAVE_DAMAGE_TYPES,
  MAGIC_ACTION_RESTORE_OR_SAVE_DAMAGE_SUPPORT_PROFILE,
  magicActionRestoreOrSaveDamageProfileForUnit,
  type BattleMagicActionRestoreOrSaveDamageSupportProfile,
  type MagicActionRestoreOrSaveDamageProfile,
} from "./restore-or-save-damage-support.ts";
import {
  ALTERNATE_ACTION_COST_ACTIONS,
  ATTACK_DAMAGE_DIE_FLOOR_MINIMUM_RESULT,
  ATTACK_DAMAGE_DIE_FLOOR_SUPPORT_PROFILE,
  ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE,
  ATTACK_ROLL_MISS_TO_HIT_REPLACEMENT_SUPPORT_PROFILE,
  BATTLE_ATTACK_ACTION_ADDITIONAL_ATTACKS,
  BRUTAL_STRIKE_SUPPORT_PROFILE,
  BONUS_ACTION_DASH_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE,
  BONUS_ACTION_DELEGATED_STANDARD_ACTIONS_SUPPORT_PROFILE,
  CUNNING_STRIKE_OPTION_GRANT_SUPPORT_PROFILE,
  CUNNING_STRIKE_SUPPORT_PROFILE,
  DRACONIC_ANCESTRY_DAMAGE_TYPE_HOLE_ID,
  SLEEPLESS_SUPPORT_PROFILE,
  HIDE_ACTION_OBSCUREMENT_PERMISSION_SUPPORT_PROFILE,
  HUNTERS_PREY_SUPPORT_PROFILE,
  LIGHT_EXTRA_ATTACK_DAMAGE_ABILITY_MODIFIER_SUPPORT_PROFILE,
  MARTIAL_ARTS_BASE_DIE_SIZE,
  MARTIAL_ARTS_DIE_TIERS,
  MARTIAL_ARTS_ATTACK_PROJECTION_SUPPORT_PROFILE,
  MONK_FOCUS_BATTLE_OPTIONS_SUPPORT_PROFILE,
  PASSIVE_RANGED_ATTACK_ROLL_BONUS_SUPPORT_PROFILE,
  PASSIVE_SPEED_BONUS_SUPPORT_PROFILE,
  PASSIVE_SPEED_KIND_GRANTS_SUPPORT_PROFILE,
  PASSIVE_SPEED_KIND_GRANT_KINDS,
  TACTICAL_MASTER_REPLACEMENT_MASTERY_PROPERTIES,
  TACTICAL_MASTER_REPLACEMENT_SUPPORT_PROFILE,
  WEAPON_DAMAGE_DICE_ROLL_CHOICE_SUPPORT_PROFILE,
  WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE,
  WEAPON_MASTERY_NICK_SUPPORT_PROFILE,
  WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE,
  WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
  WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
  WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
  WEAPON_MASTERY_VEX_SUPPORT_PROFILE,
  WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE,
  martialArtsSrdDieSizeAtClassLevel,
  type AlternateActionCostAction,
  type BattleAttackActionAdditionalAttacks,
  type BattleCunningStrikeSupportProfile,
  type BattleWeaponDamageDiceRollChoiceSupportProfile,
  type BattleWeaponMasterySupportProfile,
  type BattleFollowUpAttack,
  type WeaponMasteryPropertySupportProfile,
  type BattlePassiveSpeedBonusSupportProfile,
  type BattlePassiveSpeedKindGrantsSupportProfile,
  type CunningStrikeEquipmentGatedConditionSaveEffect,
  type CunningStrikeHideInvisibleEndSuppressionEffect,
  type CunningStrikeOption,
  type CunningStrikePostDamageMovementEffect,
  type CunningStrikeSizeGatedConditionSaveEffect,
  type HideActionObscurementPermissionProfile,
  type MartialArtsDieSize,
  type D20TestFeatureDieTest,
  type D20TestAddedDieOfferWindow,
  type OngoingFeatureDamageModifier,
  type OngoingFeatureExtensionTrigger,
  type OngoingFeatureLifecycleProfile,
  type OngoingFeatureRollModifier,
  ONGOING_FEATURE_SPEED_GRANT_KINDS,
  type OngoingFeatureAbilityRollMode,
  type OngoingFeatureSenseGrant,
  type OngoingFeatureSizeSetting,
  type OngoingFeatureSpeedBonus,
  type OngoingFeatureSpeedGrant,
  type OngoingFeatureWildShapeRetention,
  PASSIVE_CONDITION_SAVING_THROW_ROLL_MODE_CONDITIONS,
  type PassiveConditionSavingThrowRollModeCondition,
  type PassiveSavingThrowRollModeProfile,
  type PassiveSpeedBonusCondition,
  type PassiveSpeedBonusProfile,
  type PassiveSpeedKindGrantKind,
  type PassiveSpeedKindGrantProfile,
  type AttackDamageRiderDamageType,
  type AttackDamageRiderRollEligibility,
} from "./unit-feature-execution-constants.ts";
export const ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE =
  "zeroHitPointReplacement";
export const D20_TEST_FEATURE_DIE_SUPPORT_PROFILE = "d20TestFeatureDie";
export const FAILED_SAVING_THROW_REROLL_SUPPORT_PROFILE =
  "failedSavingThrowReroll";
export const BARDIC_INSPIRATION_GRANT_SUPPORT_PROFILE =
  "bardicInspirationGrant";
export {
  DRUID_WILD_SHAPE_KNOWN_FORM_SUPPORT_PROFILE,
  type BattleDruidWildShapeKnownFormSupportProfile,
} from "./druid-wild-shape-support-execution.ts";
import type {
  EmanationAura,
  EmanationAuraMemberGrant,
  FeatureFailedSaveDamageRoll,
  OngoingFeatureAugmentAddition,
  SpellDamageRollAbilityModifierSpellFilter,
} from "./battle-reducer/procedure-execution-codecs.ts";
import {
  DRUID_WILD_SHAPE_KNOWN_FORM_SUPPORT_PROFILE,
  type BattleDruidWildShapeKnownFormSupportProfile,
} from "./druid-wild-shape-support-execution.ts";
export const DRUID_BEAST_SPELLS_CLASS_LEVEL = 18;
export const DRUID_WILD_COMPANION_SPELL_CAST_SUPPORT_PROFILE =
  "druidWildCompanionSpellCast";
export const SPELL_SLOT_HEALING_MODIFIER_SUPPORT_PROFILE =
  "spellSlotHealingModifier";
export const SPELL_SLOT_HEALING_CASTER_RECOVERY_SUPPORT_PROFILE =
  "spellSlotHealingCasterRecovery";
export const MAGIC_ACTION_HEALING_POOL_SUPPORT_PROFILE =
  "magicActionHealingPool";
export const MAGIC_ACTION_AREA_SAVE_DAMAGE_HEALING_SUPPORT_PROFILE =
  "magicActionAreaSaveDamageHealing";
export const MAGIC_ACTION_SAVE_GATED_CONDITION_SUPPORT_PROFILE =
  "magicActionSaveGatedCondition";
export const ENEMY_ZERO_HIT_POINT_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE =
  "enemyZeroHitPointTemporaryHitPoints";
export const REMARKABLE_ATHLETE_SUPPORT_PROFILE = "remarkableAthlete";
export const OPEN_HAND_TECHNIQUE_SUPPORT_PROFILE = "openHandTechnique";
export const STUNNING_STRIKE_SUPPORT_PROFILE = "stunningStrike";
export const PALADIN_SACRED_WEAPON_SUPPORT_PROFILE = "paladinSacredWeapon";
export const PALADIN_DIVINE_SENSE_SUPPORT_PROFILE = "paladinDivineSense";
export const ROGUE_STEADY_AIM_SUPPORT_PROFILE = "rogueSteadyAim";
export const POTENT_CANTRIP_SUPPORT_PROFILE = "potentCantrip";
export const CLASS_CANTRIP_DAMAGE_MODIFIER_SUPPORT_PROFILE =
  "classCantripDamageModifier";
export const GRAPPLER_SUPPORT_PROFILE = "grappler";
export const RETALIATION_REACTION_ATTACK_SUPPORT_PROFILE =
  "retaliationReactionAttack";
const BARDIC_INSPIRATION_RANGE_FEET = 60;
const BARDIC_INSPIRATION_BASE_DIE_SIZE = 6;
const CLERIC_CHANNEL_DIVINITY_RESOURCE_UNIT_ID = unitId(
  "cleric_channel_divinity",
);
const DRUID_WILD_SHAPE_RESOURCE_UNIT_ID = unitId("druid_wild_shape");
const MONK_FOCUS_RESOURCE_UNIT_ID = unitId("monk_monks_focus");
type DraconicAncestryDamageTypeSource =
  DragonbornSpeciesSource["draconicAncestry"]["damageType"];
type DraconicAncestryDamageType =
  DraconicAncestryDamageTypeSource["options"][number]["damageType"];
const DAMAGE_TYPE_VALUES = new Set<string>(DAMAGE_TYPES);
/** The species lineage a character chose, as an option id of its lineage trait. */
export type BattleSpeciesLineageId =
  SpeciesLineageChoiceMechanics["options"][number]["id"];
export type BattleUnitSupportProfileSourceFacts = (
  | {
      readonly draconicAncestryDamageType: DraconicAncestryDamageType;
      readonly speciesLineageId?: never;
      readonly giantAncestryBenefitId?: never;
    }
  | {
      readonly speciesLineageId: BattleSpeciesLineageId;
      readonly draconicAncestryDamageType?: never;
      readonly giantAncestryBenefitId?: never;
    }
  | {
      /** The Giant Ancestry benefit a Goliath chose. */
      readonly giantAncestryBenefitId: SpeciesAncestryBenefitId;
      readonly draconicAncestryDamageType?: never;
      readonly speciesLineageId?: never;
    }
  | {
      readonly draconicAncestryDamageType?: never;
      readonly speciesLineageId?: never;
      readonly giantAncestryBenefitId?: never;
    }
) & { readonly restChoices?: RestChoiceResistanceFacts };
const BARDIC_INSPIRATION_DIE_TIERS = [
  { atLevel: 5, dieSize: 8 },
  { atLevel: 10, dieSize: 10 },
  { atLevel: 15, dieSize: 12 },
] as const satisfies ReadonlyArray<{
  readonly atLevel: number;
  readonly dieSize: DamageDieSize;
}>;
type BardicInspirationDieSize =
  | typeof BARDIC_INSPIRATION_BASE_DIE_SIZE
  | (typeof BARDIC_INSPIRATION_DIE_TIERS)[number]["dieSize"];
export const BATTLE_UNIT_SUPPORT_PROFILES = [
  "markedCreatureDefensesDisclosure",
  COMBAT_TURN_START_HEROIC_INSPIRATION_SUPPORT_PROFILE,
  "attackRollDefense",
  "alternateActionCost",
  WEAPON_OR_UNARMED_CRITICAL_RANGE_19_SUPPORT_PROFILE,
  ATTACK_DAMAGE_RIDER_SUPPORT_PROFILE,
  SAVE_DAMAGE_REPLACEMENT_SUPPORT_PROFILE,
  REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
  PASSIVE_ARMOR_CLASS_BONUS_SUPPORT_PROFILE,
  PASSIVE_RANGED_ATTACK_ROLL_BONUS_SUPPORT_PROFILE,
  INITIATIVE_PROFICIENCY_AND_SWAP_SUPPORT_PROFILE,
  ATTACK_ROLL_MISS_TO_HIT_REPLACEMENT_SUPPORT_PROFILE,
  ATTACK_ACTION_AREA_SAVE_DAMAGE_REPLACEMENT_SUPPORT_PROFILE,
  D20_TEST_NATURAL_ONE_REROLL_SUPPORT_PROFILE,
  PASSIVE_SAVING_THROW_ROLL_MODE_SUPPORT_PROFILE,
  PASSIVE_ABILITY_CHECK_ROLL_MODE_SUPPORT_PROFILE,
  PASSIVE_DAMAGE_RESISTANCE_SUPPORT_PROFILE,
  PASSIVE_CONDITION_IMMUNITY_SUPPORT_PROFILE,
  PASSIVE_SPEED_BONUS_SUPPORT_PROFILE,
  PASSIVE_SPEED_KIND_GRANTS_SUPPORT_PROFILE,
  ACROBATIC_MOVEMENT_SUPPORT_PROFILE,
  D20_TEST_DIE_MINIMUM_SUPPORT_PROFILE,
  CREATURE_SPACE_MOVEMENT_PERMISSION_SUPPORT_PROFILE,
  HIDE_ACTION_OBSCUREMENT_PERMISSION_SUPPORT_PROFILE,
  SLEEPLESS_SUPPORT_PROFILE,
  WEAPON_DAMAGE_DICE_ROLL_CHOICE_SUPPORT_PROFILE,
  ATTACK_DAMAGE_DIE_FLOOR_SUPPORT_PROFILE,
  LIGHT_EXTRA_ATTACK_DAMAGE_ABILITY_MODIFIER_SUPPORT_PROFILE,
  MARTIAL_ARTS_ATTACK_PROJECTION_SUPPORT_PROFILE,
  ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE,
  BARDIC_INSPIRATION_GRANT_SUPPORT_PROFILE,
  DRUID_WILD_SHAPE_KNOWN_FORM_SUPPORT_PROFILE,
  DRUID_WILD_COMPANION_SPELL_CAST_SUPPORT_PROFILE,
  BONUS_ACTION_DASH_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE,
  D20_TEST_FEATURE_DIE_SUPPORT_PROFILE,
  "ongoingFeatureAugment",
  "emanationAura",
  "emanationAuraRadius",
  "emanationAuraMemberGrant",
  "featureFailedSaveDamageRoll",
  FAILED_SAVING_THROW_REROLL_SUPPORT_PROFILE,
  MONK_FOCUS_BATTLE_OPTIONS_SUPPORT_PROFILE,
  SPELL_SLOT_HEALING_MODIFIER_SUPPORT_PROFILE,
  SPELL_SLOT_HEALING_CASTER_RECOVERY_SUPPORT_PROFILE,
  MAGIC_ACTION_HEALING_POOL_SUPPORT_PROFILE,
  MAGIC_ACTION_AREA_SAVE_DAMAGE_HEALING_SUPPORT_PROFILE,
  MAGIC_ACTION_SAVE_GATED_CONDITION_SUPPORT_PROFILE,
  MAGIC_ACTION_RESTORE_OR_SAVE_DAMAGE_SUPPORT_PROFILE,
  ENEMY_ZERO_HIT_POINT_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE,
  BONUS_ACTION_DELEGATED_STANDARD_ACTIONS_SUPPORT_PROFILE,
  REMARKABLE_ATHLETE_SUPPORT_PROFILE,
  OPEN_HAND_TECHNIQUE_SUPPORT_PROFILE,
  STUNNING_STRIKE_SUPPORT_PROFILE,
  CUNNING_STRIKE_SUPPORT_PROFILE,
  CUNNING_STRIKE_OPTION_GRANT_SUPPORT_PROFILE,
  PALADIN_SACRED_WEAPON_SUPPORT_PROFILE,
  PALADIN_DIVINE_SENSE_SUPPORT_PROFILE,
  HUNTERS_PREY_SUPPORT_PROFILE,
  ROGUE_STEADY_AIM_SUPPORT_PROFILE,
  POTENT_CANTRIP_SUPPORT_PROFILE,
  CLASS_CANTRIP_DAMAGE_MODIFIER_SUPPORT_PROFILE,
  SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_SUPPORT_PROFILE,
  SPELL_SAVE_PROTECTED_CREATURES_SUPPORT_PROFILE,
  ABILITY_CHECK_ABILITY_SUBSTITUTION_SUPPORT_PROFILE,
  FAILED_SAVING_THROW_REACTION_REROLL_SUPPORT_PROFILE,
  GRAPPLER_SUPPORT_PROFILE,
  BRUTAL_STRIKE_SUPPORT_PROFILE,
  RETALIATION_REACTION_ATTACK_SUPPORT_PROFILE,
  WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
  WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE,
  WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE,
  WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
  WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
  WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE,
  WEAPON_MASTERY_VEX_SUPPORT_PROFILE,
  WEAPON_MASTERY_NICK_SUPPORT_PROFILE,
  TACTICAL_MASTER_REPLACEMENT_SUPPORT_PROFILE,
  ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE,
  GIANT_ANCESTRY_AFTER_HIT_SUPPORT_PROFILE,
  GIANT_ANCESTRY_DAMAGE_TAKEN_SUPPORT_PROFILE,
  GIANT_ANCESTRY_RETALIATORY_DAMAGE_SUPPORT_PROFILE,
  GIANT_ANCESTRY_TELEPORT_SUPPORT_PROFILE,
] as const;
export type PassiveRangedAttackRollBonusProfile = {
  readonly bonus: 2;
  readonly weaponFilter: {
    readonly kind: "weaponCategory";
    readonly category: "ranged";
  };
};
export type BattlePassiveRangedAttackRollBonusSupportProfile = {
  readonly kind: typeof PASSIVE_RANGED_ATTACK_ROLL_BONUS_SUPPORT_PROFILE;
  readonly attackRoll: PassiveRangedAttackRollBonusProfile;
};
export type InitiativeProficiencyAndSwapProfile = {
  readonly initiativeRollBonus: {
    readonly amount: { readonly kind: "proficiencyBonus" };
  };
  readonly swap: {
    readonly timing: "immediatelyAfterInitiativeRoll";
    readonly ally: "willingAllySameCombat";
    readonly prohibitedByCondition: "incapacitated";
  };
};
export type BattleInitiativeProficiencyAndSwapSupportProfile = {
  readonly kind: typeof INITIATIVE_PROFICIENCY_AND_SWAP_SUPPORT_PROFILE;
  readonly initiative: InitiativeProficiencyAndSwapProfile;
};
export type AttackRollMissToHitReplacementProfile = {
  readonly optional: true;
  readonly trigger: "missWithAttackRoll";
  readonly effect: "replaceMissWithHit";
  readonly resetCadence: "startOfNextTurn";
};
export type BattleAttackRollMissToHitReplacementSupportProfile = {
  readonly kind: typeof ATTACK_ROLL_MISS_TO_HIT_REPLACEMENT_SUPPORT_PROFILE;
  readonly replacement: AttackRollMissToHitReplacementProfile;
};
export type AttackActionAreaSaveDamageReplacementProfile = {
  readonly activationCost: { readonly kind: "replaceAttack" };
  readonly resource: {
    readonly cap: { readonly kind: "proficiencyBonus" };
    readonly resetCadence: "longRest";
  };
  readonly area: {
    readonly origin: { readonly kind: "self" };
    readonly shapeChoice: readonly [
      { readonly kind: "cone"; readonly lengthFeet: MovementFeet },
      {
        readonly kind: "line";
        readonly lengthFeet: MovementFeet;
        readonly widthFeet: MovementFeet;
      },
    ];
  };
  readonly save: {
    readonly ability: "dex";
    readonly dc: {
      readonly kind: "innate";
      readonly base: 8;
      readonly ability: "con";
    };
  };
  readonly damage: {
    readonly damageType: {
      readonly kind: "draconicAncestry";
      readonly holeId: typeof DRACONIC_ANCESTRY_DAMAGE_TYPE_HOLE_ID;
      readonly value: DraconicAncestryDamageType;
    };
    readonly amount: {
      readonly kind: "characterLevelDice";
      readonly base: { readonly dice: 1; readonly dieSize: 10 };
      readonly tiers: readonly [
        { readonly atLevel: 5; readonly dice: 2 },
        { readonly atLevel: 11; readonly dice: 3 },
        { readonly atLevel: 17; readonly dice: 4 },
      ];
    };
    readonly onSuccess: "halfDamage";
  };
};
export type BattleAttackActionAreaSaveDamageReplacementSupportProfile = {
  readonly kind: typeof ATTACK_ACTION_AREA_SAVE_DAMAGE_REPLACEMENT_SUPPORT_PROFILE;
  readonly breath: AttackActionAreaSaveDamageReplacementProfile;
};
/**
 * What a Giant Ancestry benefit does when its Goliath hits with an attack roll
 * and deals damage: more damage, which may lower the target's Speed until the
 * start of the Goliath's next turn, or the Prone condition.
 */
export type GiantAncestryAfterHitProfile =
  | {
      readonly kind: "extraDamage";
      readonly damage: {
        readonly dice: 1;
        readonly dieSize: 6 | 10;
        readonly damageType: "cold" | "fire";
      };
      readonly speedReductionFeet: 0 | 10;
    }
  | { readonly kind: "prone"; readonly targetSizeAtMost: "large" };
export type BattleGiantAncestryAfterHitSupportProfile = {
  readonly kind: typeof GIANT_ANCESTRY_AFTER_HIT_SUPPORT_PROFILE;
  /** The benefit's name, such as Fire's Burn. */
  readonly name: string;
  readonly afterHit: GiantAncestryAfterHitProfile;
};
/**
 * Stone's Endurance: as a Reaction when its Goliath takes damage, the damage is
 * reduced by a roll of the die plus the Goliath's Constitution modifier.
 */
export type BattleGiantAncestryDamageTakenSupportProfile = {
  readonly kind: typeof GIANT_ANCESTRY_DAMAGE_TAKEN_SUPPORT_PROFILE;
  readonly name: string;
  readonly reduction: {
    readonly dice: 1;
    readonly dieSize: 12;
    readonly abilityModifier: "con";
  };
};
/**
 * Storm's Thunder: as a Reaction when a creature within range damages its
 * Goliath, that creature takes the damage of the die.
 */
export type BattleGiantAncestryRetaliatoryDamageSupportProfile = {
  readonly kind: typeof GIANT_ANCESTRY_RETALIATORY_DAMAGE_SUPPORT_PROFILE;
  readonly name: string;
  readonly trigger: DamageTakenReactionTrigger;
  readonly damage: {
    readonly dice: 1;
    readonly dieSize: 8;
    readonly damageType: "thunder";
  };
};
/**
 * Cloud's Jaunt: the Goliath's choice that its Giant Ancestry resource runs as
 * a Bonus Action teleport. The Unit feature of the same kind owns it.
 */
export type BattleGiantAncestryTeleportSupportProfile = {
  readonly kind: typeof GIANT_ANCESTRY_TELEPORT_SUPPORT_PROFILE;
  readonly benefitId: SpeciesAncestryBenefitId;
};
export type D20TestNaturalOneRerollProfile = {
  readonly optional: true;
  readonly trigger: {
    readonly kind: "d20TestRollIs";
    readonly dieFace: 1;
  };
  readonly reroll: {
    readonly kind: "triggeringD20";
    readonly use: "newRoll";
  };
};
export type BattleD20TestNaturalOneRerollSupportProfile = {
  readonly kind: typeof D20_TEST_NATURAL_ONE_REROLL_SUPPORT_PROFILE;
  readonly reroll: D20TestNaturalOneRerollProfile;
};
export type BattlePassiveSavingThrowRollModeSupportProfile = {
  readonly kind: typeof PASSIVE_SAVING_THROW_ROLL_MODE_SUPPORT_PROFILE;
  readonly savingThrow: PassiveSavingThrowRollModeProfile;
};
export type PassiveAbilityCheckRollModeProfile = {
  readonly mode: "advantage";
  readonly scope: {
    readonly kind: "endingCondition";
    readonly condition: "grappled";
  };
};
export type BattlePassiveAbilityCheckRollModeSupportProfile = {
  readonly kind: typeof PASSIVE_ABILITY_CHECK_ROLL_MODE_SUPPORT_PROFILE;
  readonly abilityCheck: PassiveAbilityCheckRollModeProfile;
};
export type PassiveDamageResistanceProfile = {
  readonly damageType:
    | {
        readonly kind: "draconicAncestry";
        readonly holeId: typeof DRACONIC_ANCESTRY_DAMAGE_TYPE_HOLE_ID;
        readonly value: DraconicAncestryDamageType;
      }
    | {
        readonly kind: "fixed";
        readonly value: DamageType;
      }
    | {
        readonly kind: "restChoice";
        readonly holeId: RestChoiceResistanceHoleId;
        readonly value: DamageType;
      };
};
export type BattlePassiveDamageResistanceSupportProfile = {
  readonly kind: typeof PASSIVE_DAMAGE_RESISTANCE_SUPPORT_PROFILE;
  readonly resistance: PassiveDamageResistanceProfile;
};
export type BattlePassiveConditionImmunitySupportProfile = {
  readonly kind: typeof PASSIVE_CONDITION_IMMUNITY_SUPPORT_PROFILE;
  readonly conditions: ReadonlyNonEmptyArray<Condition>;
};
export type BattleAttackActionAttackCountScalingSupportProfile = {
  readonly kind: typeof ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE;
  readonly additionalAttacks: BattleAttackActionAdditionalAttacks;
};
type ThresholdTierDieAmount = Extract<
  DiceAmount,
  { readonly kind: "threshold_tiers" }
>;
export type BonusActionDashTemporaryHitPointsProfile = {
  readonly activationCost: {
    readonly kind: "bonusAction";
    readonly action: "dash";
  };
  readonly temporaryHitPoints: {
    readonly amount: { readonly kind: "proficiencyBonus" };
  };
  readonly resource: {
    readonly cap: { readonly kind: "proficiencyBonus" };
    readonly resetCadence: "shortOrLongRest";
  };
};
export type BattleBonusActionDashTemporaryHitPointsSupportProfile = {
  readonly kind: typeof BONUS_ACTION_DASH_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE;
  readonly dashTemporaryHitPoints: BonusActionDashTemporaryHitPointsProfile;
};
export type D20TestFeatureDieProfile = {
  readonly offeredOn: D20TestAddedDieOfferWindow;
  readonly tests: ReadonlyNonEmptyArray<D20TestFeatureDieTest>;
  readonly bonus: {
    readonly dice: 1;
    readonly dieSize: 10;
  };
  /**
   * The Unit whose resource pays: another feature's, or the feature's own
   * uses, which the feature's own Unit owns.
   */
  readonly spends: {
    readonly resourceUnitId: AuthoredUnitSource["id"];
  };
  readonly refundSpendOnStillFailed: boolean;
};
export type BattleD20TestFeatureDieSupportProfile = {
  readonly kind: typeof D20_TEST_FEATURE_DIE_SUPPORT_PROFILE;
  readonly d20Test: D20TestFeatureDieProfile;
};
/**
 * An augment's additions that hold while the feature it names is active, or
 * when that feature starts. Its activation cost additions are read at battle
 * creation instead.
 */
export type BattleOngoingFeatureAugmentSupportProfile = {
  readonly kind: "ongoingFeatureAugment";
  readonly featureUnitId: AuthoredUnitSource["id"];
  readonly additions: ReadonlyNonEmptyArray<OngoingFeatureAugmentAddition>;
};
/**
 * An Emanation aura from the feature's owner whose members gain the aura's
 * grants while it is active (Aura of Protection).
 */
export type BattleEmanationAuraSupportProfile = {
  readonly kind: "emanationAura";
  readonly aura: EmanationAura;
};
/** A new size for another feature's Emanation aura (Aura Expansion). */
export type BattleEmanationAuraRadiusSupportProfile = {
  readonly kind: "emanationAuraRadius";
  readonly auraUnitId: AuthoredUnitSource["id"];
  readonly radiusFeet: MovementFeet;
};
/**
 * Something more that each member of another feature's Emanation aura gains
 * (Aura of Courage, Aura of Devotion).
 */
export type BattleEmanationAuraMemberGrantSupportProfile = {
  readonly kind: "emanationAuraMemberGrant";
  readonly auraUnitId: AuthoredUnitSource["id"];
  readonly grant: EmanationAuraMemberGrant;
};
/**
 * A damage roll the user may make when using the named feature, dealt to each
 * creature that fails its save against that use (Sear Undead on Turn Undead).
 */
export type BattleFeatureFailedSaveDamageRollSupportProfile = {
  readonly kind: "featureFailedSaveDamageRoll";
  readonly featureUnitId: AuthoredUnitSource["id"];
  readonly roll: FeatureFailedSaveDamageRoll;
};
export type BattleOngoingFeatureActivationMovementRiderSupportProfile = {
  readonly kind: "ongoingFeatureActivationMovementRider";
  readonly activatesWith: { readonly resourceUnitId: AuthoredUnitSource["id"] };
  readonly movement: {
    readonly optional: true;
    readonly maximum: "halfCurrentSpeed";
    readonly opportunityAttacks: "ordinary";
  };
};

export type BattlePassiveInitiativeRollModeSupportProfile = {
  readonly kind: "passiveInitiativeRollMode";
  readonly initiative: {
    readonly kind: "rollAdvantage";
    readonly roll: "initiative";
  };
};

export type BattleBonusActionHealingMovementRiderSupportProfile = {
  readonly kind: "bonusActionHealingMovementRider";
  readonly activatesWith: { readonly resourceUnitId: AuthoredUnitSource["id"] };
  readonly movement: {
    readonly optional: true;
    readonly maximum: "halfCurrentSpeed";
    readonly opportunityAttacks: "doesNotProvoke";
  };
};
export type FailedSavingThrowRerollProfile =
  FailedSavingThrowRerollProcedureFacts["savingThrow"];
export type BattleFailedSavingThrowRerollSupportProfile = {
  readonly kind: typeof FAILED_SAVING_THROW_REROLL_SUPPORT_PROFILE;
  readonly savingThrow: FailedSavingThrowRerollProfile;
};
export type SpellSlotHealingModifierProfile = {
  readonly trigger: {
    readonly kind: "casterSpellSlotRestoresHitPoints";
    readonly timing: "turnSpellIsCast";
  };
  readonly appliesTo: "eachCreatureHealedBySpell";
  readonly bonus: {
    readonly kind: "flatPlusSpellSlotLevel";
    readonly flat: 2;
  };
};
export type BattleSpellSlotHealingModifierSupportProfile = {
  readonly kind: typeof SPELL_SLOT_HEALING_MODIFIER_SUPPORT_PROFILE;
  readonly healingModifier: SpellSlotHealingModifierProfile;
};
type BattleSpellSlotHealingCasterRecoverySupportProfile = {
  readonly kind: typeof SPELL_SLOT_HEALING_CASTER_RECOVERY_SUPPORT_PROFILE;
  readonly flatHealing: 2;
};
export type MagicActionHealingPoolProfile = {
  readonly activationCost: {
    readonly kind: "standardAction";
    readonly action: "magic";
  };
  readonly spends: {
    readonly resourceUnitId: AuthoredUnitSource["id"];
    readonly amount: 1;
  };
  readonly rangeFeet: MovementFeet;
  readonly targetSelection: {
    readonly mode: "anyNumber";
    readonly targetKinds: readonly ["creature"];
    readonly stateFilter: readonly ["bloodied"];
    readonly includesSelf: true;
  };
  readonly pool: {
    readonly kind: "classLevelMultiplier";
    readonly multiplier: 5;
  };
  readonly perTargetCap: "halfHitPointMaximum";
};
export type BattleMagicActionHealingPoolSupportProfile = {
  readonly kind: typeof MAGIC_ACTION_HEALING_POOL_SUPPORT_PROFILE;
  readonly className: ClassName;
  readonly healingPool: MagicActionHealingPoolProfile;
};
export type FixedD6AmountProfile = {
  readonly kind: "fixed";
  readonly expr: {
    readonly dice: 2 | 3 | 4;
    readonly dieSize: 6;
  };
};
export type MagicActionAreaSaveDamageHealingProfile = {
  readonly activationCost: {
    readonly kind: "standardAction";
    readonly action: "magic";
  };
  readonly spends: {
    readonly resourceUnitId: AuthoredUnitSource["id"];
    readonly amount: 1;
  };
  readonly area: {
    readonly origin: {
      readonly kind: "pointWithinRange";
      readonly rangeFeet: MovementFeet;
    };
    readonly shape: {
      readonly kind: "sphere";
      readonly radiusFeet: MovementFeet;
    };
  };
  readonly save: {
    readonly ability: "con";
    readonly dc: ClassSpellcastingSpellSaveDc;
  };
  readonly damage: {
    readonly targetSelection: "creaturesOfYourChoiceInArea";
    readonly amount: FixedD6AmountProfile;
    readonly damageType: "necrotic";
    readonly onSuccess: "halfDamage";
  };
  readonly healing: {
    readonly targetSelection: "oneCreatureOfYourChoiceInArea";
    readonly amount: FixedD6AmountProfile;
  };
};
export type BattleMagicActionAreaSaveDamageHealingSupportProfile = {
  readonly kind: typeof MAGIC_ACTION_AREA_SAVE_DAMAGE_HEALING_SUPPORT_PROFILE;
  readonly damageHealing: MagicActionAreaSaveDamageHealingProfile;
};
/** The spell save DC of the Spellcasting the feature's class has. */
export type ClassSpellcastingSpellSaveDc = {
  readonly kind: "classSpellcastingSpellSaveDc";
  readonly className: ClassName;
};
export type MagicActionSaveGatedConditionProfile = {
  readonly activationCost: {
    readonly kind: "standardAction";
    readonly action: "magic";
  };
  readonly spends: {
    readonly resourceUnitId: AuthoredUnitSource["id"];
    readonly amount: 1;
  };
  readonly targetSelection: MagicActionSaveGatedConditionTargetSelection;
  readonly save: {
    readonly ability: "wis";
    readonly dc: ClassSpellcastingSpellSaveDc;
  };
  readonly onFail: MagicActionSaveGatedConditionFailure;
};
/**
 * Who a save-gated condition activation targets: up to a Charisma modifier's
 * worth of visible creatures (Abjure Foes), or any creatures of the named
 * types the user chooses, seen or not (Turn Undead's Undead).
 */
export type MagicActionSaveGatedConditionTargetSelection =
  | {
      readonly kind: "visibleCreaturesWithinRange";
      readonly rangeFeet: MovementFeet;
      readonly count: {
        readonly kind: "abilityModifier";
        readonly ability: "cha";
        readonly minimum: 1;
      };
    }
  | {
      readonly kind: "chosenCreaturesOfTypeWithinRange";
      readonly rangeFeet: MovementFeet;
      readonly creatureTypes: ReadonlyNonEmptyArray<CreatureType>;
    };
/**
 * What a failed save gives for the duration: Frightened with only one of
 * move, action or Bonus Action on its turns until it takes damage (Abjure
 * Foes), or Frightened and Incapacitated until it takes damage or the source
 * is Incapacitated or dies, moving away from the source on its turns (Turn
 * Undead).
 */
export type MagicActionSaveGatedConditionFailure = {
  readonly durationTicks: ElapsedTimeTicks;
} & (
  | {
      readonly kind: "frightenedOneOfMoveActionOrBonusAction";
      readonly conditions: readonly ["frightened"];
    }
  | {
      readonly kind: "frightenedIncapacitatedMovingAway";
      readonly conditions: readonly ["frightened", "incapacitated"];
    }
);
export type BattleMagicActionSaveGatedConditionSupportProfile = {
  readonly kind: typeof MAGIC_ACTION_SAVE_GATED_CONDITION_SUPPORT_PROFILE;
  readonly condition: MagicActionSaveGatedConditionProfile;
};
export type EnemyZeroHitPointTemporaryHitPointsProfile = {
  readonly trigger: {
    readonly kind: "enemyReducedToZeroHitPoints";
    readonly bySelf: true;
    readonly byOtherWithinFeet: MovementFeet;
  };
  readonly amount: {
    readonly kind: "abilityModifierPlusClassLevel";
    readonly ability: "cha";
    readonly minimum: 1;
  };
};
export type BattleEnemyZeroHitPointTemporaryHitPointsSupportProfile = {
  readonly kind: typeof ENEMY_ZERO_HIT_POINT_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE;
  readonly className: ClassName;
  readonly temporaryHitPoints: EnemyZeroHitPointTemporaryHitPointsProfile;
};
type PassiveSpeedKindGrantProfileForKind<
  TKind extends PassiveSpeedKindGrantKind,
> = {
  readonly speedKind: TKind;
  readonly feet: { readonly kind: "walkSpeed" };
};
export type ClimbSpeedKindGrantProfile =
  PassiveSpeedKindGrantProfileForKind<"climb">;
export type SwimSpeedKindGrantProfile =
  PassiveSpeedKindGrantProfileForKind<"swim">;
export type PassiveSpeedKindGrantProfiles = readonly [
  PassiveSpeedKindGrantProfile,
  ...PassiveSpeedKindGrantProfile[],
];
export type BattleAcrobaticMovementSupportProfile = {
  readonly kind: typeof ACROBATIC_MOVEMENT_SUPPORT_PROFILE;
  readonly acrobaticMovement: AcrobaticMovementProfile;
};
/**
 * A D20 Test die minimum: which tests it applies to and the lowest d20 face
 * that counts for them.
 */
export type D20TestDieMinimumProfile = Extract<
  AtomicClassFeatureProcedureFacts,
  { readonly kind: "d20TestDieMinimum" }
>["dieMinimum"];
export type BattleD20TestDieMinimumSupportProfile = {
  readonly kind: typeof D20_TEST_DIE_MINIMUM_SUPPORT_PROFILE;
  readonly dieMinimum: D20TestDieMinimumProfile;
};
export type CreatureSpaceMovementPermissionProfile = {
  readonly moveThrough: {
    readonly kind: "occupiedCreatureSpace";
    readonly creatureSizeRelationToSelf: "larger";
  };
  readonly canStopInOccupiedSpace: false;
};
export type BattleCreatureSpaceMovementPermissionSupportProfile = {
  readonly kind: typeof CREATURE_SPACE_MOVEMENT_PERMISSION_SUPPORT_PROFILE;
  readonly permission: CreatureSpaceMovementPermissionProfile;
};
export type BattleHideActionObscurementPermissionSupportProfile = {
  readonly kind: typeof HIDE_ACTION_OBSCUREMENT_PERMISSION_SUPPORT_PROFILE;
  readonly permission: HideActionObscurementPermissionProfile;
};
export type BattleSleeplessSupportProfile = {
  readonly kind: typeof SLEEPLESS_SUPPORT_PROFILE;
};
export type BattleAlternateActionCostSupportProfile = {
  readonly kind: "alternateActionCost";
  readonly from: {
    readonly kind: "standardAction";
    readonly actions: ReadonlyNonEmptyArray<AlternateActionCostAction>;
  };
  readonly to: { readonly kind: "bonusAction" };
};
export type BattleBonusActionDelegatedStandardActionsSupportProfile = {
  readonly kind: typeof BONUS_ACTION_DELEGATED_STANDARD_ACTIONS_SUPPORT_PROFILE;
  readonly activationCost: { readonly kind: "bonusAction" };
  readonly sleightOfHand: {
    readonly abilityCheck: {
      readonly ability: "dex";
      readonly skill: "sleight_of_hand";
    };
    readonly operations: readonly [
      "pick_lock_with_thieves_tools",
      "disarm_trap_with_thieves_tools",
      "pick_pocket",
    ];
  };
  readonly objectUse: {
    readonly actions: readonly [
      {
        readonly action: "utilize";
      },
      {
        readonly action: "magic";
        readonly restrictedTo: "magicItemRequiresMagicAction";
      },
    ];
  };
};
export type RemarkableAthleteProfile = {
  readonly abilityCheck: {
    readonly kind: "rollAdvantage";
    readonly ability: "str";
    readonly skill: "athletics";
  };
  readonly criticalHitMovement: {
    readonly trigger: "scoreCriticalHit";
    readonly timing: "immediatelyAfterTrigger";
    readonly distance: { readonly kind: "halfSpeed" };
    readonly opportunityAttacks: "doesNotProvoke";
  };
};
export type BattleRemarkableAthleteSupportProfile = {
  readonly kind: typeof REMARKABLE_ATHLETE_SUPPORT_PROFILE;
  readonly remarkableAthlete: RemarkableAthleteProfile;
};
export type OpenHandTechniqueProfile = {
  readonly trigger: AttackOutcomeTrigger;
  readonly optional: true;
  readonly effectSaveDc: {
    readonly kind: "classFeatureAbilitySaveDc";
    readonly base: 8;
    readonly ability: "wis";
  };
  readonly effects: {
    readonly denyOpportunityAttacks: {
      readonly kind: "denyOpportunityAttacks";
      readonly expires: "startOfTargetNextTurn";
    };
    readonly pushAwayOnFailedSave: {
      readonly kind: "pushAwayOnFailedSave";
      readonly save: { readonly ability: "str" };
      readonly distanceFeet: MovementFeet;
    };
    readonly applyConditionOnFailedSave: {
      readonly kind: "applyConditionOnFailedSave";
      readonly save: { readonly ability: "dex" };
      readonly condition: "prone";
    };
  };
};
export type BattleOpenHandTechniqueSupportProfile = {
  readonly kind: typeof OPEN_HAND_TECHNIQUE_SUPPORT_PROFILE;
  readonly technique: OpenHandTechniqueProfile;
};
export type StunningStrikeProfile = {
  readonly trigger: AttackOutcomeTrigger;
  readonly usageLimit: "oncePerTurn";
  readonly optional: true;
  readonly spends: {
    readonly resourceUnitId: typeof MONK_FOCUS_RESOURCE_UNIT_ID;
    readonly amount: 1;
  };
  readonly savingThrow: { readonly ability: "con" };
  readonly onFail: {
    readonly kind: "applyCondition";
    readonly condition: "stunned";
    readonly expires: "startOfSourceNextTurn";
  };
  readonly onSuccess: {
    readonly speed: {
      readonly kind: "halve";
      readonly expires: "startOfSourceNextTurn";
    };
    readonly attackRoll: {
      readonly mode: "advantage";
      readonly appliesTo: "nextAttackRollAgainstTargetBeforeExpiration";
    };
  };
};
export type BattleStunningStrikeSupportProfile = {
  readonly kind: typeof STUNNING_STRIKE_SUPPORT_PROFILE;
  readonly stunningStrike: StunningStrikeProfile;
};
export type CunningStrikeDieCost = {
  readonly kind: "sneakAttackDamageDice";
  readonly dice: 1;
  readonly dieSize: 6;
};
type MechanicsFamilyMember<
  Mechanics,
  Family extends string,
> = Mechanics extends { readonly family: Family } ? Mechanics : never;
type AuthoredUnitMechanicsFamilyMember<
  Unit,
  Family extends string,
> = Unit extends { readonly mechanics: infer Mechanics }
  ? MechanicsFamilyMember<Mechanics, Family> extends infer FamilyMechanics
    ? [FamilyMechanics] extends [never]
      ? never
      : Omit<Unit, "mechanics"> & { readonly mechanics: FamilyMechanics }
    : never
  : never;
type CunningStrikeUnit = AuthoredUnitMechanicsFamilyMember<
  AuthoredUnitSource,
  "cunning_strike"
>;
type StunningStrikeUnit = AuthoredUnitMechanicsFamilyMember<
  AuthoredUnitSource,
  "stunning_strike"
>;
type StunningStrikeMechanics = StunningStrikeUnit["mechanics"];
type PaladinSacredWeaponUnit = AuthoredUnitMechanicsFamilyMember<
  AuthoredUnitSource,
  "sacred_weapon"
>;
type PaladinSacredWeaponMechanics = PaladinSacredWeaponUnit["mechanics"];
type PaladinDivineSenseUnit = AuthoredUnitMechanicsFamilyMember<
  AuthoredUnitSource,
  "divine_sense"
>;
type PaladinDivineSenseMechanics = PaladinDivineSenseUnit["mechanics"];
type RogueSteadyAimUnit = AuthoredUnitMechanicsFamilyMember<
  AuthoredUnitSource,
  "steady_aim"
>;
type RogueSteadyAimMechanics = RogueSteadyAimUnit["mechanics"];
type PotentCantripUnit = AuthoredUnitMechanicsFamilyMember<
  AuthoredUnitSource,
  "potent_cantrip"
>;
type PotentCantripMechanics = PotentCantripUnit["mechanics"];
type GrapplerUnit = AuthoredUnitMechanicsFamilyMember<
  AuthoredUnitSource,
  "grappler"
>;
type GrapplerMechanics = GrapplerUnit["mechanics"];
type BrutalStrikeUnit = AuthoredUnitMechanicsFamilyMember<
  AuthoredUnitSource,
  "brutal_strike"
>;
type BrutalStrikeMechanics = BrutalStrikeUnit["mechanics"];
type CunningStrikeOptionGrantUnit = AuthoredUnitMechanicsFamilyMember<
  AuthoredUnitSource,
  "cunning_strike_option_grant"
>;
type CunningStrikeMechanics = CunningStrikeUnit["mechanics"];
export type CunningStrikeSurfaceOption =
  CunningStrikeMechanics["options"][number];
export type CunningStrikeOptionGrantSurfaceOption =
  CunningStrikeOptionGrantUnit["mechanics"]["option"];
type CunningStrikePoisonSurfaceOption = Extract<
  CunningStrikeSurfaceOption,
  { readonly requires: unknown }
>;
type CunningStrikeTripSurfaceOption = Extract<
  CunningStrikeSurfaceOption,
  { readonly target: unknown }
>;
type CunningStrikeWithdrawSurfaceOption = Extract<
  CunningStrikeSurfaceOption,
  { readonly movement: unknown }
>;
export const CUNNING_STRIKE_END_TURN_COVER_DEGREES = [
  "none",
  "half",
  "threeQuarters",
  "total",
] as const;
export type CunningStrikeOptionEffect =
  | CunningStrikeEquipmentGatedConditionSaveEffect
  | CunningStrikeSizeGatedConditionSaveEffect
  | CunningStrikePostDamageMovementEffect
  | CunningStrikeHideInvisibleEndSuppressionEffect;
export type CunningStrikeProfile = {
  readonly trigger: {
    readonly kind: "dealSneakAttackDamage";
    readonly sourceUnitId: AuthoredUnitSource["id"];
  };
  readonly choice: {
    readonly kind: "chooseOne";
    readonly maxOptions: 1;
  };
  readonly effectSaveDc: {
    readonly kind: "classFeatureAbilitySaveDc";
    readonly base: 8;
    readonly ability: "dex";
  };
  readonly options: readonly CunningStrikeOption[];
};
export type CunningStrikeOptionGrantProfile = {
  readonly sourceUnitId: AuthoredUnitSource["id"];
  readonly option: CunningStrikeOption;
};
export type BattleCunningStrikeOptionGrantSupportProfile = {
  readonly kind: typeof CUNNING_STRIKE_OPTION_GRANT_SUPPORT_PROFILE;
  readonly optionGrant: CunningStrikeOptionGrantProfile;
};
export type PaladinSacredWeaponProfile = {
  readonly activationCost: {
    readonly kind: "standardAction";
    readonly action: "attack";
  };
  readonly spends: {
    readonly resourceUnitId: PaladinSacredWeaponMechanics["spends"]["resourceUnitId"];
    readonly amount: 1;
  };
  readonly target: "heldMeleeWeapon";
  readonly duration: {
    readonly amount: 10;
    readonly unit: "minute";
    readonly endsOn: readonly [
      "useFeatureAgain",
      "dismissNoAction",
      "notCarryingWeapon",
    ];
  };
  readonly attackRollBonus: {
    readonly kind: "abilityModifier";
    readonly ability: "cha";
    readonly minimum: 1;
    readonly appliesTo: "imbuedWeaponAttackRolls";
  };
  readonly hitDamageTypeChoice: readonly ["normal", "radiant"];
  readonly light: {
    readonly brightRadiusFeet: MovementFeet;
    readonly dimAdditionalFeet: MovementFeet;
  };
};
export type BattlePaladinSacredWeaponSupportProfile = {
  readonly kind: typeof PALADIN_SACRED_WEAPON_SUPPORT_PROFILE;
  readonly sacredWeapon: PaladinSacredWeaponProfile;
};
/** Divine Sense: who of the named creature types the Paladin senses, and for how long. */
export type PaladinDivineSenseProfile = {
  readonly activationCost: { readonly kind: "bonusAction" };
  readonly spends: {
    readonly resourceUnitId: PaladinDivineSenseMechanics["spends"]["resourceUnitId"];
    readonly amount: 1;
  };
  readonly duration: {
    readonly amount: 10;
    readonly unit: "minute";
    readonly endsOn: readonly ["incapacitated"];
  };
  readonly creatureTypes: PaladinDivineSenseMechanics["sense"]["creatureTypes"];
  readonly radiusFeet: MovementFeet;
};
export type BattlePaladinDivineSenseSupportProfile = {
  readonly kind: typeof PALADIN_DIVINE_SENSE_SUPPORT_PROFILE;
  readonly divineSense: PaladinDivineSenseProfile;
};
export type HuntersPreyWoundedTargetWeaponDamageProfile = {
  readonly kind: "woundedTargetWeaponDamage";
  readonly trigger: AttackOutcomeTrigger;
  readonly targetPredicate: "missingAnyHitPoints";
  readonly usageLimit: "oncePerTurn";
  readonly damage: {
    readonly kind: "addAttackDamageDice";
    readonly dice: { readonly dice: 1; readonly dieSize: 8 };
    readonly damageType: "sameAsAttack";
  };
};
export type HuntersPreyNearbyDifferentTargetSameWeaponAttackProfile = {
  readonly kind: "nearbyDifferentTargetSameWeaponAttack";
  readonly trigger: AttackOutcomeTrigger;
  readonly usageLimit: "oncePerTurn";
  readonly followUpAttack: BattleFollowUpAttack;
};
export type HuntersPreyProfile =
  | HuntersPreyWoundedTargetWeaponDamageProfile
  | HuntersPreyNearbyDifferentTargetSameWeaponAttackProfile;
export type BattleHuntersPreySupportProfile = {
  readonly kind: typeof HUNTERS_PREY_SUPPORT_PROFILE;
  readonly huntersPrey: HuntersPreyProfile;
};
export type AttackRollDefenseSelection = SharedAttackRollDefenseSelection;
export type BattleAttackRollDefenseSupportProfile = {
  readonly kind: "attackRollDefense";
  readonly selection: AttackRollDefenseSelection;
};
export type BattleUnitSupportProfileSelectedOption =
  | {
      readonly kind: "attackRollDefense";
      readonly selection: AttackRollDefenseSelection;
    }
  | {
      readonly kind: "huntersPrey";
      readonly selection: HuntersPreyProfile["kind"];
    }
  | {
      readonly kind: "classFeatureOption";
      readonly optionId: string;
    };
type HuntersPreyAdmittedMechanicsProfile = {
  readonly woundedTargetWeaponDamage: HuntersPreyWoundedTargetWeaponDamageProfile;
  readonly nearbyDifferentTargetSameWeaponAttack: HuntersPreyNearbyDifferentTargetSameWeaponAttackProfile;
};

type HuntersPreyAdmission =
  | {
      readonly tag: "notHuntersPrey";
      readonly unit: BattleUnitSupportSource;
    }
  | { readonly tag: "unsupported"; readonly unit: BattleUnitSupportSource }
  | {
      readonly tag: "admitted";
      readonly unit: BattleUnitSupportSource;
      readonly profile: HuntersPreyAdmittedMechanicsProfile;
    };

type SupportedHuntersPreyAdmission = Exclude<
  HuntersPreyAdmission,
  { readonly tag: "unsupported" }
>;
export type RogueSteadyAimProfile = {
  readonly activationCost: { readonly kind: "bonusAction" };
  readonly precondition: "noMovementThisTurn";
  readonly attackRoll: {
    readonly mode: "advantage";
    readonly appliesTo: "nextAttackRollCurrentTurn";
  };
  readonly speed: {
    readonly kind: "setToZero";
    readonly until: "endOfCurrentTurn";
  };
};
export type BattleRogueSteadyAimSupportProfile = {
  readonly kind: typeof ROGUE_STEADY_AIM_SUPPORT_PROFILE;
  readonly steadyAim: RogueSteadyAimProfile;
};
export type PotentCantripProfile = {
  readonly triggers: ReadonlyNonEmptyArray<SpellOutcomeTrigger>;
  readonly damage: "halfSpellDamageIfAny";
  readonly additionalEffect: "none";
};
export type BattlePotentCantripSupportProfile = {
  readonly kind: typeof POTENT_CANTRIP_SUPPORT_PROFILE;
  readonly potentCantrip: PotentCantripProfile;
};
/**
 * The ability whose modifier is added to the damage the class's cantrips deal
 * (SRD 5.2.1 classes.md: Potent Spellcasting).
 */
export type ClassCantripDamageModifierProfile = {
  readonly className: ClassName;
  readonly ability: Ability;
  /** What the feature adds from a higher level in the class. */
  readonly improvement?: ClassCantripImprovementProfile;
};
export type ClassCantripImprovementProfile =
  | ClassCantripRangeIncreaseProfile
  | ClassCantripDamageTemporaryHitPointsProfile;
/**
 * From a class level, the class's cantrips with a range of at least the
 * minimum have their range increased (SRD 5.2.1 classes.md: Improved Elemental
 * Fury, Potent Spellcasting).
 */
export type ClassCantripRangeIncreaseProfile = {
  readonly kind: "rangeIncrease";
  readonly atClassLevel: CharacterClassLevel;
  readonly minimumRangeFeet: 10;
  readonly rangeIncreaseFeet: 300;
};
/**
 * From a class level, dealing damage to a creature with one of the class's
 * cantrips lets the caster grant Temporary Hit Points equal to a multiple of
 * the ability's modifier to themselves or another creature within range of
 * themselves (SRD 5.2.1 classes.md: Improved Blessed Strikes, Potent
 * Spellcasting).
 */
export type ClassCantripDamageTemporaryHitPointsProfile = {
  readonly kind: "damageTemporaryHitPoints";
  readonly atClassLevel: CharacterClassLevel;
  readonly recipientRangeFeet: 60;
  readonly abilityModifierMultiplier: 2;
};
export type BattleClassCantripDamageModifierSupportProfile = {
  readonly kind: typeof CLASS_CANTRIP_DAMAGE_MODIFIER_SUPPORT_PROFILE;
  readonly classCantripDamageModifier: ClassCantripDamageModifierProfile;
};
/**
 * The ability whose modifier the caster can add to one damage roll of a spell
 * the filter admits (SRD 5.2.1 classes.md: Elemental Affinity, Empowered
 * Evocation).
 */
export type SpellDamageRollAbilityModifierProfile = {
  readonly ability: Ability;
  readonly spellFilter: SpellDamageRollAbilityModifierSpellFilter;
};
export type BattleSpellDamageRollAbilityModifierSupportProfile = {
  readonly kind: typeof SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_SUPPORT_PROFILE;
  readonly spellDamageRollAbilityModifier: SpellDamageRollAbilityModifierProfile;
};
/**
 * The spells whose saves the caster can protect chosen creatures from, and how
 * many creatures a cast protects (SRD 5.2.1 classes.md: Sculpt Spells).
 */
export type SpellSaveProtectedCreaturesProfile = {
  readonly spellFilter: {
    readonly kind: "spellSchool";
    readonly school: SpellSaveProtectedCreaturesMechanics["spellFilter"]["school"];
  };
  readonly maxCreatures: "onePlusSpellLevel";
};
/**
 * An ability a check with one of the skills can use instead of its own while
 * the feature it names is active (SRD 5.2.1 classes.md: Primal Knowledge).
 */
export type AbilityCheckAbilitySubstitutionProfile = {
  readonly ability: Ability;
  readonly skills: ReadonlyNonEmptyArray<Skill>;
  readonly whileActiveFeatureUnitId: AuthoredUnitSource["id"];
};
export type BattleAbilityCheckAbilitySubstitutionSupportProfile = {
  readonly kind: typeof ABILITY_CHECK_ABILITY_SUBSTITUTION_SUPPORT_PROFILE;
  readonly substitution: AbilityCheckAbilitySubstitutionProfile;
};
/**
 * A Reaction that has a failed saving throw rerolled with Advantage, when the
 * save's effect applies one of the conditions and the roller is the reactor
 * or within range of it (SRD 5.2.1 classes.md: Countercharm).
 */
export type FailedSavingThrowReactionRerollProfile = {
  readonly rangeFeet: FailedSavingThrowReactionRerollMechanics["trigger"]["rangeFeet"];
  readonly againstEffectApplyingAnyOf: ReadonlyNonEmptyArray<Condition>;
};
export type BattleFailedSavingThrowReactionRerollSupportProfile = {
  readonly kind: typeof FAILED_SAVING_THROW_REACTION_REROLL_SUPPORT_PROFILE;
  readonly failedSavingThrowReactionReroll: FailedSavingThrowReactionRerollProfile;
};
export type BattleSpellSaveProtectedCreaturesSupportProfile = {
  readonly kind: typeof SPELL_SAVE_PROTECTED_CREATURES_SUPPORT_PROFILE;
  readonly spellSaveProtectedCreatures: SpellSaveProtectedCreaturesProfile;
};
export type GrapplerProfile = {
  readonly punchAndGrab: {
    readonly trigger: "attackActionUnarmedStrikeHitOnTurn";
    readonly options: readonly ["damage", "grapple"];
    readonly usageLimit: "oncePerTurn";
  };
  readonly attackAdvantage: {
    readonly mode: "advantage";
    readonly target: "creatureGrappledByYou";
  };
  readonly fastWrestler: {
    readonly movementCost: "noExtraGrappleDragCost";
    readonly targetSize: "yourSizeOrSmaller";
  };
};
export type BattleGrapplerSupportProfile = {
  readonly kind: typeof GRAPPLER_SUPPORT_PROFILE;
  readonly grappler: GrapplerProfile;
};
export type BattleGrapplerSupport = BattleGrapplerSupportProfile | null;
export type BattleBrutalStrikeSupportProfile = {
  readonly kind: typeof BRUTAL_STRIKE_SUPPORT_PROFILE;
  readonly brutalStrike: BrutalStrikeProfile;
};
export type BattleBrutalStrikeSupport =
  | BattleBrutalStrikeSupportProfile
  | "unsupported"
  | null;
export type RetaliationReactionAttackProfile = {
  readonly trigger: DamageTakenReactionTrigger;
  readonly response: {
    readonly kind: "oneMeleeWeaponOrUnarmedStrikeAgainstDamageSource";
    readonly actionCost: "reaction";
  };
};
export type BattleRetaliationReactionAttackSupportProfile = {
  readonly kind: typeof RETALIATION_REACTION_ATTACK_SUPPORT_PROFILE;
  readonly retaliation: RetaliationReactionAttackProfile;
};
export type BattleMonkFocusBattleOptionsSupportProfile =
  MonkFocusProcedureFacts;
export type BattleTacticalMasterReplacementSupportProfile = {
  readonly kind: typeof TACTICAL_MASTER_REPLACEMENT_SUPPORT_PROFILE;
  readonly trigger: AttackOutcomeTrigger;
  readonly replacementProperties: typeof TACTICAL_MASTER_REPLACEMENT_MASTERY_PROPERTIES;
};
export type BattleUnitSupportProfile =
  | "selfRestorationAtTurnEnd"
  | BattleAlternateActionCostSupportProfile
  | BattleBonusActionDelegatedStandardActionsSupportProfile
  | BattleMonkFocusBattleOptionsSupportProfile
  | BattlePassiveRangedAttackRollBonusSupportProfile
  | BattleInitiativeProficiencyAndSwapSupportProfile
  | BattleAttackRollMissToHitReplacementSupportProfile
  | BattleAttackActionAreaSaveDamageReplacementSupportProfile
  | BattleD20TestNaturalOneRerollSupportProfile
  | BattlePassiveSavingThrowRollModeSupportProfile
  | BattlePassiveAbilityCheckRollModeSupportProfile
  | BattlePassiveDamageResistanceSupportProfile
  | BattlePassiveConditionImmunitySupportProfile
  | BattlePassiveSpeedBonusSupportProfile
  | BattlePassiveSpeedKindGrantsSupportProfile
  | BattleAcrobaticMovementSupportProfile
  | BattleD20TestDieMinimumSupportProfile
  | BattleCreatureSpaceMovementPermissionSupportProfile
  | BattleHideActionObscurementPermissionSupportProfile
  | BattleSleeplessSupportProfile
  | BattleAttackActionAttackCountScalingSupportProfile
  | BattleBonusActionDashTemporaryHitPointsSupportProfile
  | BattleD20TestFeatureDieSupportProfile
  | BattleOngoingFeatureActivationMovementRiderSupportProfile
  | BattleOngoingFeatureAugmentSupportProfile
  | BattleEmanationAuraSupportProfile
  | BattleEmanationAuraRadiusSupportProfile
  | BattleEmanationAuraMemberGrantSupportProfile
  | BattleFeatureFailedSaveDamageRollSupportProfile
  | BattlePassiveInitiativeRollModeSupportProfile
  | BattleBonusActionHealingMovementRiderSupportProfile
  | BattleFailedSavingThrowRerollSupportProfile
  | BattleSpellSlotHealingModifierSupportProfile
  | BattleSpellSlotHealingCasterRecoverySupportProfile
  | BattleMagicActionHealingPoolSupportProfile
  | BattleMagicActionAreaSaveDamageHealingSupportProfile
  | BattleMagicActionSaveGatedConditionSupportProfile
  | BattleMagicActionRestoreOrSaveDamageSupportProfile
  | BattleEnemyZeroHitPointTemporaryHitPointsSupportProfile
  | BattleDruidWildShapeKnownFormSupportProfile
  | BattleRemarkableAthleteSupportProfile
  | BattleOpenHandTechniqueSupportProfile
  | BattleStunningStrikeSupportProfile
  | BattleCunningStrikeSupportProfile
  | BattleCunningStrikeOptionGrantSupportProfile
  | BattlePaladinSacredWeaponSupportProfile
  | BattlePaladinDivineSenseSupportProfile
  | BattleHuntersPreySupportProfile
  | BattleGiantAncestryAfterHitSupportProfile
  | BattleGiantAncestryDamageTakenSupportProfile
  | BattleGiantAncestryRetaliatoryDamageSupportProfile
  | BattleGiantAncestryTeleportSupportProfile
  | BattleAttackRollDefenseSupportProfile
  | BattleRogueSteadyAimSupportProfile
  | BattlePotentCantripSupportProfile
  | BattleClassCantripDamageModifierSupportProfile
  | BattleSpellDamageRollAbilityModifierSupportProfile
  | BattleSpellSaveProtectedCreaturesSupportProfile
  | BattleAbilityCheckAbilitySubstitutionSupportProfile
  | BattleFailedSavingThrowReactionRerollSupportProfile
  | BattleGrapplerSupportProfile
  | BattleBrutalStrikeSupportProfile
  | BattleRetaliationReactionAttackSupportProfile
  | BattleTacticalMasterReplacementSupportProfile
  | BattleLightExtraAttackDamageAbilityModifierSupportProfile
  | BattleWeaponMasterySupportProfile
  | BattleWeaponDamageDiceRollChoiceSupportProfile
  | Exclude<
      (typeof BATTLE_UNIT_SUPPORT_PROFILES)[number],
      | "alternateActionCost"
      | "bonusActionDelegatedStandardActions"
      | "monkFocusBattleOptions"
      | "passiveRangedAttackRollBonus"
      | "initiativeProficiencyAndSwap"
      | "attackRollMissToHitReplacement"
      | "attackActionAreaSaveDamageReplacement"
      | "giantAncestryAfterHit"
      | "giantAncestryDamageTaken"
      | "giantAncestryRetaliatoryDamage"
      | "giantAncestryTeleport"
      | "d20TestNaturalOneReroll"
      | "passiveSavingThrowRollMode"
      | "passiveAbilityCheckRollMode"
      | "passiveDamageResistance"
      | "passiveConditionImmunity"
      | "passiveSpeedBonus"
      | "passiveSpeedKindGrants"
      | "acrobaticMovement"
      | "d20TestDieMinimum"
      | "creatureSpaceMovementPermission"
      | "hideActionObscurementPermission"
      | "sleepless"
      | "attackActionAttackCountScaling"
      | "bonusActionDashTemporaryHitPoints"
      | "d20TestFeatureDie"
      | "ongoingFeatureAugment"
      | "emanationAura"
      | "emanationAuraRadius"
      | "emanationAuraMemberGrant"
      | "featureFailedSaveDamageRoll"
      | "bonusActionHealingMovementRider"
      | "failedSavingThrowReroll"
      | "spellSlotHealingModifier"
      | "spellSlotHealingCasterRecovery"
      | "magicActionHealingPool"
      | "magicActionAreaSaveDamageHealing"
      | "magicActionSaveGatedCondition"
      | "magicActionRestoreOrSaveDamage"
      | "enemyZeroHitPointTemporaryHitPoints"
      | "druidWildShapeKnownForm"
      | "remarkableAthlete"
      | "openHandTechnique"
      | "stunningStrike"
      | "cunningStrike"
      | "cunningStrikeOptionGrant"
      | "paladinSacredWeapon"
      | "paladinDivineSense"
      | "huntersPrey"
      | "attackRollDefense"
      | "rogueSteadyAim"
      | "potentCantrip"
      | "classCantripDamageModifier"
      | "spellDamageRollAbilityModifier"
      | "spellSaveProtectedCreatures"
      | "abilityCheckAbilitySubstitution"
      | "failedSavingThrowReactionReroll"
      | "brutalStrike"
      | "retaliationReactionAttack"
      | "grappler"
      | "tacticalMasterReplacement"
      | "lightExtraAttackDamageAbilityModifier"
      | WeaponMasteryPropertySupportProfile
      | typeof WEAPON_DAMAGE_DICE_ROLL_CHOICE_SUPPORT_PROFILE
    >;

export type BattleUnitSupportProfileIssue = {
  readonly tag: "battleUnitSupportProfileIssue";
  readonly message: string;
};

export type ClassicNonSrdMechanicsUnit = {
  readonly id: AuthoredUnitSource["id"];
  readonly syntheticLabel: string;
  readonly provenance: { readonly kind: "classic-2024-mechanics-source-lane" };
  readonly kind: "class_feature";
  readonly mechanics: {
    readonly family: "alternate_action_cost";
    readonly from: {
      readonly kind: "standard_action";
      readonly actions: readonly StandardActionKind[];
    };
    readonly to: { readonly kind: "bonus_action" };
  };
};

export type BattleUnitSupportSource =
  | AuthoredUnitSource
  | ClassicNonSrdMechanicsUnit;

function battleUnitSupportProfileIssue(
  message: string,
): Result.Result<never, BattleUnitSupportProfileIssue> {
  return Result.fail({ tag: "battleUnitSupportProfileIssue", message });
}

/**
 * A focused hook reader's support as the profiles it adds, or the aggregate
 * typed issue for its unsupported sentinel; none when the Unit has no such hook.
 */
function focusedUnitHookSupportProfiles<Profile>(
  support: Profile | "unsupported" | null,
  unsupportedMessage: string,
): Result.Result<readonly Profile[], BattleUnitSupportProfileIssue> {
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (support === "unsupported")
    return battleUnitSupportProfileIssue(unsupportedMessage);
  /* v8 ignore stop -- @preserve */
  return Result.succeed(support === null ? [] : [support]);
}

type BattleUnitSupportProfilesInput = {
  readonly unit: BattleUnitSupportSource;
  readonly classLevels?: readonly CharacterBattleClassLevel[];
  readonly sourceFacts?: BattleUnitSupportProfileSourceFacts;
};

type BattleUnitSupportProfilesInputWithHuntersPreyAdmission = Omit<
  BattleUnitSupportProfilesInput,
  "unit"
> & {
  readonly huntersPreyAdmission: HuntersPreyAdmission;
};

type AdmittedBattleUnitSupportProfiles = {
  readonly supportProfiles: readonly BattleUnitSupportProfile[];
  readonly huntersPreyAdmission: SupportedHuntersPreyAdmission;
};

export function battleUnitSupportProfilesForUnit(
  input: BattleUnitSupportProfilesInput,
): Result.Result<
  readonly BattleUnitSupportProfile[],
  BattleUnitSupportProfileIssue
> {
  const { unit, ...supportInput } = input;
  const result = battleUnitSupportProfilesForInputWithHuntersPreyAdmission({
    ...supportInput,
    huntersPreyAdmission: huntersPreyAdmissionForUnit(unit),
  });
  return Result.isFailure(result)
    ? Result.fail(result.failure)
    : Result.succeed(result.success.supportProfiles);
}

function bonusActionHealingMovementRiderProfilesForUnit(
  unit: BattleUnitSupportSource,
): readonly BattleBonusActionHealingMovementRiderSupportProfile[] {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "bonus_action_healing_movement_rider"
  )
    return [];
  return [
    {
      kind: "bonusActionHealingMovementRider",
      activatesWith: {
        resourceUnitId: unit.mechanics.activatesWith.resourceUnitId,
      },
      movement: {
        optional: unit.mechanics.movement.optional,
        maximum: "halfCurrentSpeed",
        opportunityAttacks: "doesNotProvoke",
      },
    },
  ];
}

function ongoingFeatureAugmentAddition(
  addition: FeatureAugmentAddition,
): readonly OngoingFeatureAugmentAddition[] {
  return Match.value(addition).pipe(
    Match.discriminatorsExhaustive("kind")({
      activation_alternate_cost: () => [],
      condition_immunity_while_active: ({ conditions }) => [
        { kind: "conditionImmunityWhileActive" as const, conditions },
      ],
      conditions_end_on_activation: ({ conditions }) => [
        { kind: "conditionsEndOnActivation" as const, conditions },
      ],
      metamagic_options_per_spell_while_active: ({ count }) => [
        { kind: "metamagicOptionsPerSpellWhileActive" as const, count },
      ],
      emanation_aura_radius: () => [],
      emanation_aura_member_grant: () => [],
      optional_damage_roll_on_failed_save: () => [],
    }),
  );
}

function ongoingFeatureAugmentSupportProfiles(
  unit: BattleUnitSupportSource,
): readonly BattleOngoingFeatureAugmentSupportProfile[] {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "feature_augment"
  ) {
    return [];
  }
  const additions = unit.mechanics.additions.flatMap(
    ongoingFeatureAugmentAddition,
  );
  return isReadonlyArrayNonEmpty(additions)
    ? [
        {
          kind: "ongoingFeatureAugment",
          featureUnitId: unit.mechanics.featureUnitId,
          additions,
        },
      ]
    : [];
}

// SRD 5.2.1 classes.md, Paladin, Aura of Protection: "You and your allies in
// the aura gain a bonus to saving throws equal to your Charisma modifier
// (minimum bonus of +1)."
function emanationAuraSupportProfiles(
  unit: BattleUnitSupportSource,
): readonly BattleEmanationAuraSupportProfile[] {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "emanation_aura"
  ) {
    return [];
  }
  const { mechanics } = unit;
  const [first, ...rest] = mechanics.memberGrants.map(emanationAuraMemberGrant);
  return [
    {
      kind: "emanationAura",
      aura: {
        radiusFeet: movementFeet(mechanics.radiusFeet),
        members: "selfAndAllies",
        inactiveWhileOriginHas: "incapacitated",
        overlap: "oneAuraOfThisFeature",
        memberGrants: [first, ...rest],
      },
    },
  ];
}

// What a member of an Emanation aura gains: a saving throw bonus (Aura of
// Protection) or Immunity to conditions (Aura of Courage, Aura of Devotion).
function emanationAuraMemberGrant(
  grant: SurfaceEmanationAuraMemberGrant,
): EmanationAuraMemberGrant {
  return Match.value(grant).pipe(
    Match.discriminatorsExhaustive("kind")({
      saving_throw_bonus: ({ amount }) => ({
        kind: "savingThrowBonus" as const,
        amount: {
          kind: "originAbilityModifier" as const,
          ability: amount.ability,
          minimum: amount.minimum,
        },
      }),
      condition_immunity: ({ conditions }) => ({
        kind: "conditionImmunity" as const,
        conditions,
      }),
    }),
  );
}

// SRD 5.2.1 classes.md, Paladin, Aura Expansion: "Your Aura of Protection is
// now a 30-foot Emanation."
function emanationAuraRadiusSupportProfiles(
  unit: BattleUnitSupportSource,
): readonly BattleEmanationAuraRadiusSupportProfile[] {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "feature_augment"
  ) {
    return [];
  }
  const auraUnitId = unit.mechanics.featureUnitId;
  return unit.mechanics.additions.flatMap((addition) =>
    addition.kind === "emanation_aura_radius"
      ? [
          {
            kind: "emanationAuraRadius" as const,
            auraUnitId,
            radiusFeet: movementFeet(addition.radiusFeet),
          },
        ]
      : [],
  );
}

// SRD 5.2.1 classes.md, Paladin, Aura of Courage: "You and your allies have
// Immunity to the Frightened condition while in your Aura of Protection."
// Aura of Devotion: the same for the Charmed condition.
function emanationAuraMemberGrantSupportProfiles(
  unit: BattleUnitSupportSource,
): readonly BattleEmanationAuraMemberGrantSupportProfile[] {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "feature_augment"
  ) {
    return [];
  }
  const auraUnitId = unit.mechanics.featureUnitId;
  return unit.mechanics.additions.flatMap((addition) =>
    addition.kind === "emanation_aura_member_grant"
      ? [
          {
            kind: "emanationAuraMemberGrant" as const,
            auraUnitId,
            grant: emanationAuraMemberGrant(addition.grant),
          },
        ]
      : [],
  );
}

function featureFailedSaveDamageRollSupportProfiles(
  unit: BattleUnitSupportSource,
): readonly BattleFeatureFailedSaveDamageRollSupportProfile[] {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "feature_augment"
  ) {
    return [];
  }
  const { featureUnitId } = unit.mechanics;
  return unit.mechanics.additions.flatMap((addition) =>
    addition.kind === "optional_damage_roll_on_failed_save"
      ? [
          {
            kind: "featureFailedSaveDamageRoll" as const,
            featureUnitId,
            roll: {
              dice: {
                count: {
                  ability: addition.dice.count.ability,
                  minimum: addition.dice.count.minimum,
                },
                dieSize: addition.dice.dieSize,
              },
              damageType: addition.damageType,
            },
          },
        ]
      : [],
  );
}

function markedCreatureDisclosureSupportProfiles(
  unit: BattleUnitSupportSource,
): BattleUnitSupportProfile[] {
  return unit.kind === "class_feature" &&
    unit.mechanics.family === "marked_creature_defenses_disclosure"
    ? ["markedCreatureDefensesDisclosure"]
    : [];
}

// SRD 5.2.1 classes.md, Champion, Heroic Warrior: "During combat, you can give
// yourself Heroic Inspiration whenever you start your turn without it." The
// Character Sheet admits the same feature through the same Surface guard.
function combatTurnStartHeroicInspirationSupportProfiles(
  unit: BattleUnitSupportSource,
): BattleUnitSupportProfile[] {
  return unit.kind === "class_feature" &&
    isCombatTurnStartHeroicInspirationMechanics(unit.mechanics)
    ? [COMBAT_TURN_START_HEROIC_INSPIRATION_SUPPORT_PROFILE]
    : [];
}

function presentSupportProfiles(
  profile: BattleUnitSupportProfile | null,
): readonly BattleUnitSupportProfile[] {
  return profile === null ? [] : [profile];
}
const PASSIVE_INITIATIVE_PROFILE: BattlePassiveInitiativeRollModeSupportProfile =
  {
    kind: "passiveInitiativeRollMode",
    initiative: { kind: "rollAdvantage", roll: "initiative" },
  };
type PassiveClassFeatureMechanics = Extract<
  Extract<
    BattleUnitSupportProfilesInput["unit"],
    { readonly kind: "class_feature" }
  >["mechanics"],
  { readonly family: "passive" }
>;
function isSingleInitiativeAdvantageGrant(
  mechanics: PassiveClassFeatureMechanics,
): boolean {
  const [effect] = mechanics.grants;
  return (
    mechanics.condition === undefined &&
    mechanics.grants.length === 1 &&
    effect?.kind === "modify_roll_advantage" &&
    effect.mode === "advantage" &&
    Object.keys(effect).every((key) => ["kind", "mode", "on"].includes(key))
  );
}
function initiativeAndActivationProfilesForUnit(
  unit: BattleUnitSupportProfilesInput["unit"],
): Result.Result<
  readonly (
    | BattlePassiveInitiativeRollModeSupportProfile
    | BattleOngoingFeatureActivationMovementRiderSupportProfile
  )[],
  BattleUnitSupportProfileIssue
> {
  if (unit.kind !== "class_feature") return Result.succeed([]);
  const mechanics = unit.mechanics;
  if (mechanics.family === "ongoing_feature_activation_movement_rider")
    return Result.succeed([
      {
        kind: "ongoingFeatureActivationMovementRider",
        activatesWith: {
          resourceUnitId: mechanics.activatesWith.resourceUnitId,
        },
        movement: {
          optional: true,
          maximum: "halfCurrentSpeed",
          opportunityAttacks: "ordinary",
        },
      },
    ]);
  if (mechanics.family === "remarkable_athlete")
    return Result.succeed([PASSIVE_INITIATIVE_PROFILE]);
  if (mechanics.family !== "passive") return Result.succeed([]);
  const hasInitiativeGrant = mechanics.grants.some(
    (effect) =>
      effect.kind === "modify_roll_advantage" &&
      sameStringSet(effect.on, ["initiative"]),
  );
  if (!hasInitiativeGrant) return Result.succeed([]);
  return isSingleInitiativeAdvantageGrant(mechanics)
    ? Result.succeed([PASSIVE_INITIATIVE_PROFILE])
    : battleUnitSupportProfileIssue(
        "Unsupported passive Initiative roll mode.",
      );
}

function selfRestorationSupportProfiles(
  unit: BattleUnitSupportProfilesInput["unit"],
): readonly ["selfRestorationAtTurnEnd"] | readonly [] {
  return unit.kind === "class_feature" &&
    unit.mechanics.family === "self_restoration"
    ? ["selfRestorationAtTurnEnd"]
    : [];
}

function battleUnitSupportProfilesForInputWithHuntersPreyAdmission(
  inputWithHuntersPreyAdmission: BattleUnitSupportProfilesInputWithHuntersPreyAdmission,
): Result.Result<
  AdmittedBattleUnitSupportProfiles,
  BattleUnitSupportProfileIssue
> {
  const { huntersPreyAdmission, ...supportInput } =
    inputWithHuntersPreyAdmission;
  const input: BattleUnitSupportProfilesInput = {
    ...supportInput,
    unit: huntersPreyAdmission.unit,
  };
  const supportProfiles = [
    ...markedCreatureDisclosureSupportProfiles(input.unit),
    ...combatTurnStartHeroicInspirationSupportProfiles(input.unit),
    ...selfRestorationSupportProfiles(input.unit),
    ...ongoingFeatureAugmentSupportProfiles(input.unit),
    ...emanationAuraSupportProfiles(input.unit),
    ...emanationAuraRadiusSupportProfiles(input.unit),
    ...emanationAuraMemberGrantSupportProfiles(input.unit),
    ...featureFailedSaveDamageRollSupportProfiles(input.unit),
  ];

  const bonusActionStandardActionSupport =
    battleBonusActionStandardActionSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (bonusActionStandardActionSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle bonus-action standard-action Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (bonusActionStandardActionSupport !== null) {
    supportProfiles.push(bonusActionStandardActionSupport);
  }

  if (isClassicNonSrdMechanicsUnit(input.unit)) {
    return Result.succeed({
      supportProfiles,
      huntersPreyAdmission: { tag: "notHuntersPrey", unit: input.unit },
    });
  }

  const atomicClassFeatureProcedure = Match.value(
    admitAtomicClassFeatureProcedure(input.unit),
  ).pipe(
    Match.when({ tag: "notBattleOwned" }, () =>
      Result.succeed<readonly BattleUnitSupportProfile[]>([]),
    ),
    Match.when({ tag: "admitted" }, ({ procedure }) =>
      Result.succeed<readonly BattleUnitSupportProfile[]>(
        Match.value(procedure.facts).pipe(
          Match.when(
            { kind: "bonusActionDelegatedStandardActions" },
            ({ actionEconomy }) => [actionEconomy],
          ),
          Match.when({ kind: "acrobaticMovement" }, (facts) => [facts]),
          Match.when({ kind: "d20TestDieMinimum" }, (facts) => [facts]),
          Match.exhaustive,
        ),
      ),
    ),
    Match.when({ tag: "rejected" }, ({ issues }) =>
      battleUnitSupportProfileIssue(
        Match.value(issues[0].procedure).pipe(
          Match.when(
            "bonusActionDelegatedStandardActions",
            () =>
              `Unsupported battle Bonus Action delegated standard-action Unit hook: ${input.unit.id}.`,
          ),
          Match.when(
            "acrobaticMovement",
            () =>
              `Unsupported battle Acrobatic Movement Unit hook: ${input.unit.id}.`,
          ),
          Match.exhaustive,
        ),
      ),
    ),
    Match.exhaustive,
  );
  if (Result.isFailure(atomicClassFeatureProcedure)) {
    return Result.fail(atomicClassFeatureProcedure.failure);
  }
  supportProfiles.push(...atomicClassFeatureProcedure.success);

  const criticalRangeSupport =
    battleWeaponOrUnarmedCriticalRange19SupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (criticalRangeSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle critical-range Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (criticalRangeSupport === "criticalRange19") {
    supportProfiles.push(WEAPON_OR_UNARMED_CRITICAL_RANGE_19_SUPPORT_PROFILE);
  }

  const attackDamageRiderSupport = battleAttackDamageRiderSupportForUnit(
    input.unit,
  );
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (attackDamageRiderSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle attack-damage rider Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (attackDamageRiderSupport === "attackDamageRider") {
    supportProfiles.push(ATTACK_DAMAGE_RIDER_SUPPORT_PROFILE);
  }

  const saveDamageReplacementSupport =
    battleSaveDamageReplacementSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (saveDamageReplacementSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle save-damage replacement Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (saveDamageReplacementSupport === "saveDamageReplacement") {
    supportProfiles.push(SAVE_DAMAGE_REPLACEMENT_SUPPORT_PROFILE);
  }

  const reactionRollOrDamageReductionSupport =
    battleReactionRollOrDamageReductionSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (reactionRollOrDamageReductionSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle reaction roll or damage reduction Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (
    reactionRollOrDamageReductionSupport === "reactionRollOrDamageReduction"
  ) {
    supportProfiles.push(REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE);
  }
  if (
    reactionRollOrDamageReductionSupport ===
    "attackDamageReductionZeroDamageRedirect"
  ) {
    supportProfiles.push(
      ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
    );
  }

  const retaliationReactionAttackSupport =
    battleRetaliationReactionAttackSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (retaliationReactionAttackSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Retaliation reaction attack Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (retaliationReactionAttackSupport !== null) {
    supportProfiles.push(retaliationReactionAttackSupport);
  }

  const passiveArmorClassBonusSupport =
    battlePassiveArmorClassBonusSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (passiveArmorClassBonusSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle passive Armor Class bonus Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (passiveArmorClassBonusSupport === "passiveArmorClassBonus") {
    supportProfiles.push(PASSIVE_ARMOR_CLASS_BONUS_SUPPORT_PROFILE);
  }

  const passiveRangedAttackRollBonusSupport =
    battlePassiveRangedAttackRollBonusSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (passiveRangedAttackRollBonusSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle passive ranged attack-roll bonus Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (passiveRangedAttackRollBonusSupport !== null) {
    supportProfiles.push(passiveRangedAttackRollBonusSupport);
  }

  const initiativeProficiencyAndSwapSupport =
    battleInitiativeProficiencyAndSwapSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (initiativeProficiencyAndSwapSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Initiative proficiency-and-swap Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (initiativeProficiencyAndSwapSupport !== null) {
    supportProfiles.push(initiativeProficiencyAndSwapSupport);
  }

  const attackRollMissToHitReplacementSupport =
    battleAttackRollMissToHitReplacementSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (attackRollMissToHitReplacementSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle attack-roll miss-to-hit replacement Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (attackRollMissToHitReplacementSupport !== null) {
    supportProfiles.push(attackRollMissToHitReplacementSupport);
  }

  const attackActionAreaSaveDamageReplacementSupport =
    battleAttackActionAreaSaveDamageReplacementSupportForUnit({
      unit: input.unit,
      draconicAncestryDamageType: input.sourceFacts?.draconicAncestryDamageType,
    });
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (attackActionAreaSaveDamageReplacementSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Attack-action area save-damage replacement Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (attackActionAreaSaveDamageReplacementSupport !== null) {
    supportProfiles.push(attackActionAreaSaveDamageReplacementSupport);
  }

  supportProfiles.push(
    ...battleGiantAncestryAfterHitSupportsForUnit(
      input.unit,
      input.sourceFacts,
    ),
    ...battleGiantAncestryDamageTakenSupportsForUnit(
      input.unit,
      input.sourceFacts,
    ),
    ...battleGiantAncestryRetaliatoryDamageSupportsForUnit(
      input.unit,
      input.sourceFacts,
    ),
    ...giantAncestryTeleportOfUnit(input.unit, input.sourceFacts).map(
      ({ id }): BattleGiantAncestryTeleportSupportProfile => ({
        kind: GIANT_ANCESTRY_TELEPORT_SUPPORT_PROFILE,
        benefitId: id,
      }),
    ),
  );

  const atomicSpeciesTraitProcedure = Match.value(
    admitAtomicSpeciesTraitProcedure(input.unit),
  ).pipe(
    Match.when({ tag: "notBattleOwned" }, () =>
      Result.succeed<readonly BattleUnitSupportProfile[]>([]),
    ),
    Match.when({ tag: "admitted" }, ({ procedure }) =>
      Result.succeed<readonly BattleUnitSupportProfile[]>([procedure.facts]),
    ),
    Match.when({ tag: "rejected" }, ({ issues }) =>
      battleUnitSupportProfileIssue(
        Match.value(issues[0].procedure).pipe(
          Match.when(
            "d20TestNaturalOneReroll",
            () =>
              `Unsupported battle D20 Test natural-1 reroll Unit hook: ${input.unit.id}.`,
          ),
          Match.when(
            "creatureSpaceMovementPermission",
            () =>
              `Unsupported battle creature-space movement permission Unit hook: ${input.unit.id}.`,
          ),
          Match.when(
            "hideActionObscurementPermission",
            () =>
              `Unsupported battle Hide action obscurement permission Unit hook: ${input.unit.id}.`,
          ),
          Match.when(
            "sleepless",
            () => `Unsupported battle sleepless Unit hook: ${input.unit.id}.`,
          ),
          Match.exhaustive,
        ),
      ),
    ),
    Match.exhaustive,
  );
  if (Result.isFailure(atomicSpeciesTraitProcedure)) {
    return Result.fail(atomicSpeciesTraitProcedure.failure);
  }
  supportProfiles.push(...atomicSpeciesTraitProcedure.success);

  const passiveSavingThrowRollModeSupport =
    battlePassiveSavingThrowRollModeSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (passiveSavingThrowRollModeSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle passive Saving Throw roll-mode Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (passiveSavingThrowRollModeSupport !== null) {
    supportProfiles.push(passiveSavingThrowRollModeSupport);
  }

  const passiveAbilityCheckRollModeSupport =
    battlePassiveAbilityCheckRollModeSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (passiveAbilityCheckRollModeSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle passive Ability Check roll-mode Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (passiveAbilityCheckRollModeSupport !== null) {
    supportProfiles.push(passiveAbilityCheckRollModeSupport);
  }

  const passiveDamageResistanceSupport =
    battlePassiveDamageResistanceSupportForUnit({
      unit: input.unit,
      ...choiceSourceFactValues(input.sourceFacts),
    });
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (passiveDamageResistanceSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle passive damage Resistance Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (passiveDamageResistanceSupport !== null) {
    supportProfiles.push(passiveDamageResistanceSupport);
  }
  supportProfiles.push(
    ...battlePassiveConditionImmunitySupportsForUnit(input.unit),
    ...battleSpellDamageRollAbilityModifierSupportsForUnit(input.unit),
    ...battleSpellSaveProtectedCreaturesSupportsForUnit(input.unit),
    ...battleAbilityCheckAbilitySubstitutionSupportsForUnit(input.unit),
    ...battleFailedSavingThrowReactionRerollSupportsForUnit(input.unit),
  );

  const passiveSpeedBonusSupport = battlePassiveSpeedBonusSupportForUnit(
    input.unit,
    input.classLevels,
  );
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (passiveSpeedBonusSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle passive Speed bonus Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (passiveSpeedBonusSupport !== null) {
    supportProfiles.push(passiveSpeedBonusSupport);
  }

  const passiveSpeedKindGrantsSupport =
    battlePassiveSpeedKindGrantsSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (passiveSpeedKindGrantsSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle passive Speed-kind grants Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (passiveSpeedKindGrantsSupport !== null) {
    supportProfiles.push(passiveSpeedKindGrantsSupport);
  }

  const weaponDamageDiceRollChoiceSupport =
    battleWeaponDamageDiceRollChoiceSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (weaponDamageDiceRollChoiceSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle weapon damage dice roll choice Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (weaponDamageDiceRollChoiceSupport !== null) {
    supportProfiles.push(weaponDamageDiceRollChoiceSupport);
  }

  const attackDamageDieFloorSupport = battleAttackDamageDieFloorSupportForUnit(
    input.unit,
  );
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (attackDamageDieFloorSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle attack damage die floor Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (attackDamageDieFloorSupport === "attackDamageDieFloor") {
    supportProfiles.push(ATTACK_DAMAGE_DIE_FLOOR_SUPPORT_PROFILE);
  }

  const lightExtraAttackDamageAbilityModifierSupport =
    battleLightExtraAttackDamageAbilityModifierSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (lightExtraAttackDamageAbilityModifierSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Light extra attack damage ability modifier Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (lightExtraAttackDamageAbilityModifierSupport !== null) {
    supportProfiles.push(lightExtraAttackDamageAbilityModifierSupport);
  }

  const martialArtsAttackProjectionSupport = focusedUnitHookSupportProfiles(
    battleMartialArtsAttackProjectionSupportForUnit(input.unit),
    `Unsupported battle Martial Arts attack projection Unit hook: ${input.unit.id}.`,
  );
  if (Result.isFailure(martialArtsAttackProjectionSupport)) {
    return Result.fail(martialArtsAttackProjectionSupport.failure);
  }
  supportProfiles.push(...martialArtsAttackProjectionSupport.success);

  if (
    battleUnarmedStrikeDamageTypeChoiceSupportForUnit(input.unit) ===
    "unsupported"
  ) {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Unarmed Strike damage type choice Unit hook: ${input.unit.id}.`,
    );
  }

  const attackActionAttackCountScalingSupport =
    battleAttackActionAttackCountScalingSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (attackActionAttackCountScalingSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Attack action attack-count scaling Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (attackActionAttackCountScalingSupport !== null) {
    supportProfiles.push(attackActionAttackCountScalingSupport);
  }

  const zeroHitPointReplacementSupport =
    battleZeroHitPointReplacementSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (zeroHitPointReplacementSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle zero-Hit-Point replacement Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (zeroHitPointReplacementSupport === "zeroHitPointReplacement") {
    supportProfiles.push(ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE);
  }

  const bonusActionDashTemporaryHitPointsSupport =
    battleBonusActionDashTemporaryHitPointsSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (bonusActionDashTemporaryHitPointsSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Bonus Action Dash Temporary Hit Points Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (bonusActionDashTemporaryHitPointsSupport !== null) {
    supportProfiles.push(bonusActionDashTemporaryHitPointsSupport);
  }

  const d20TestFeatureDieSupport = battleD20TestFeatureDieSupportForUnit(
    input.unit,
  );
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (d20TestFeatureDieSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle D20 Test feature die Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  supportProfiles.push(...presentSupportProfiles(d20TestFeatureDieSupport));

  supportProfiles.push(
    ...bonusActionHealingMovementRiderProfilesForUnit(input.unit),
  );
  const initiativeAndActivation = initiativeAndActivationProfilesForUnit(
    input.unit,
  );
  if (Result.isFailure(initiativeAndActivation))
    return Result.fail(initiativeAndActivation.failure);
  supportProfiles.push(...initiativeAndActivation.success);

  const spellSlotHealingModifierSupport =
    battleSpellSlotHealingModifierSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (spellSlotHealingModifierSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Spell Slot healing modifier Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  supportProfiles.push(
    ...presentSupportProfiles(spellSlotHealingModifierSupport),
  );

  const casterRecovery = spellSlotHealingCasterRecoveryProfileForUnit(
    input.unit,
  );
  if (casterRecovery !== null) {
    supportProfiles.push({
      kind: casterRecovery.kind,
      flatHealing: casterRecovery.flatHealing,
    });
  }

  const magicActionHealingPoolSupport =
    battleMagicActionHealingPoolSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (magicActionHealingPoolSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Magic Action healing pool Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (magicActionHealingPoolSupport !== null) {
    supportProfiles.push(magicActionHealingPoolSupport);
  }

  const magicActionAreaSaveDamageHealingSupport =
    battleMagicActionAreaSaveDamageHealingSupportForUnit(
      input.unit,
      input.classLevels,
    );
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (magicActionAreaSaveDamageHealingSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Magic Action area save damage/healing Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (magicActionAreaSaveDamageHealingSupport !== null) {
    supportProfiles.push(magicActionAreaSaveDamageHealingSupport);
  }

  const magicActionTargetSupport = battleMagicActionTargetSupportForUnit(
    input.unit,
    input.classLevels,
  );
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (magicActionTargetSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Magic Action targeted Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (magicActionTargetSupport !== null) {
    supportProfiles.push(magicActionTargetSupport);
  }

  const enemyZeroHitPointTemporaryHitPointsSupport =
    battleEnemyZeroHitPointTemporaryHitPointsSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (enemyZeroHitPointTemporaryHitPointsSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle enemy zero-Hit-Point Temporary Hit Points Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (enemyZeroHitPointTemporaryHitPointsSupport !== null) {
    supportProfiles.push(enemyZeroHitPointTemporaryHitPointsSupport);
  }

  const remarkableAthleteSupport = battleRemarkableAthleteSupportForUnit(
    input.unit,
  );
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (remarkableAthleteSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Remarkable Athlete Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (remarkableAthleteSupport !== null) {
    supportProfiles.push(remarkableAthleteSupport);
  }

  const openHandTechniqueSupport = battleOpenHandTechniqueSupportForUnit(
    input.unit,
  );
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (openHandTechniqueSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Open Hand Technique Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (openHandTechniqueSupport !== null) {
    supportProfiles.push(openHandTechniqueSupport);
  }

  const stunningStrikeSupport = focusedUnitHookSupportProfiles(
    battleStunningStrikeSupportForUnit(input.unit),
    `Unsupported battle Stunning Strike Unit hook: ${input.unit.id}.`,
  );
  if (Result.isFailure(stunningStrikeSupport)) {
    return Result.fail(stunningStrikeSupport.failure);
  }
  supportProfiles.push(...stunningStrikeSupport.success);

  const cunningStrikeSupport = battleCunningStrikeSupportForUnit(input.unit);
  if (cunningStrikeSupport !== null) {
    supportProfiles.push(cunningStrikeSupport);
  }

  const cunningStrikeOptionGrantSupport =
    battleCunningStrikeOptionGrantSupportForUnit(input.unit);
  if (cunningStrikeOptionGrantSupport !== null) {
    supportProfiles.push(cunningStrikeOptionGrantSupport);
  }

  const paladinSacredWeaponSupport = battlePaladinSacredWeaponSupportForUnit(
    input.unit,
  );
  if (paladinSacredWeaponSupport !== null) {
    supportProfiles.push(paladinSacredWeaponSupport);
  }

  supportProfiles.push(
    ...presentSupportProfiles(
      battlePaladinDivineSenseSupportForUnit(input.unit),
    ),
  );

  if (huntersPreyAdmission.tag === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Hunter's Prey Unit hook: ${input.unit.id}.`,
    );
  }

  const rogueSteadyAimSupport = battleRogueSteadyAimSupportForUnit(input.unit);
  supportProfiles.push(...presentSupportProfiles(rogueSteadyAimSupport));

  const potentCantripSupport = focusedUnitHookSupportProfiles(
    battlePotentCantripSupportForUnit(input.unit),
    `Unsupported battle Potent Cantrip Unit hook: ${input.unit.id}.`,
  );
  if (Result.isFailure(potentCantripSupport))
    return Result.fail(potentCantripSupport.failure);
  supportProfiles.push(...potentCantripSupport.success);
  const modifierSupport = battleClassCantripDamageModifierSupportForUnit(
    input.unit,
  );
  supportProfiles.push(...presentSupportProfiles(modifierSupport));

  const grapplerSupport = battleGrapplerSupportForUnit(input.unit);
  if (grapplerSupport !== null) {
    supportProfiles.push(grapplerSupport);
  }

  const brutalStrikeSupport = focusedUnitHookSupportProfiles(
    battleBrutalStrikeSupportForUnit(input.unit),
    `Unsupported battle Brutal Strike Unit hook: ${input.unit.id}.`,
  );
  if (Result.isFailure(brutalStrikeSupport))
    return Result.fail(brutalStrikeSupport.failure);
  supportProfiles.push(...brutalStrikeSupport.success);

  const bardicInspirationGrantSupport =
    battleBardicInspirationGrantSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (bardicInspirationGrantSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Bardic Inspiration grant Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (bardicInspirationGrantSupport !== null) {
    supportProfiles.push(bardicInspirationGrantSupport);
  }

  const druidWildCompanionSpellCastSupport =
    battleDruidWildCompanionSpellCastSupportForUnit(input.unit);
  /* v8 ignore start -- @preserve -- Each focused hook reader owns malformed-shape conformance; this branch only translates its unsupported sentinel into the aggregate typed issue. */
  if (druidWildCompanionSpellCastSupport === "unsupported") {
    return battleUnitSupportProfileIssue(
      `Unsupported battle Druid Wild Companion Unit hook: ${input.unit.id}.`,
    );
  }
  /* v8 ignore stop -- @preserve */
  if (druidWildCompanionSpellCastSupport !== null) {
    supportProfiles.push(druidWildCompanionSpellCastSupport);
  }

  const tacticalMasterReplacementSupport =
    input.classLevels === undefined
      ? battleTacticalMasterReplacementSupportForUnit(input.unit)
      : battleTacticalMasterReplacementSupportForUnitAtClassLevels(
          input.unit,
          input.classLevels,
        );
  const tacticalMasterSupport = focusedUnitHookSupportProfiles(
    tacticalMasterReplacementSupport,
    `Unsupported battle Tactical Master Unit hook: ${input.unit.id}.`,
  );
  if (Result.isFailure(tacticalMasterSupport))
    return Result.fail(tacticalMasterSupport.failure);
  supportProfiles.push(...tacticalMasterSupport.success);

  const weaponMasteryProcedure = Match.value(
    admitWeaponMasteryProcedure(input.unit),
  ).pipe(
    Match.when({ tag: "notBattleOwned" }, () =>
      Result.succeed<readonly BattleUnitSupportProfile[]>([]),
    ),
    Match.when({ tag: "admitted" }, (admission) =>
      Result.succeed<readonly BattleUnitSupportProfile[]>([
        admission.procedure.facts,
      ]),
    ),
    Match.when({ tag: "rejected" }, (rejection) =>
      battleUnitSupportProfileIssue(
        Match.value(rejection.issues[0].procedure).pipe(
          Match.when(
            WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
            () =>
              `Unsupported battle Weapon Mastery Push Unit hook: ${input.unit.id}.`,
          ),
          Match.when(
            WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
            () =>
              `Unsupported battle Weapon Mastery Sap Unit hook: ${input.unit.id}.`,
          ),
          Match.when(
            WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE,
            () =>
              `Unsupported battle Weapon Mastery Topple Unit hook: ${input.unit.id}.`,
          ),
          Match.when(
            WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE,
            () =>
              `Unsupported battle Weapon Mastery Cleave Unit hook: ${input.unit.id}.`,
          ),
          Match.when(
            WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
            () =>
              `Unsupported battle Weapon Mastery Slow Unit hook: ${input.unit.id}.`,
          ),
          Match.when(
            WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE,
            () =>
              `Unsupported battle Weapon Mastery Graze Unit hook: ${input.unit.id}.`,
          ),
          Match.whenOr(
            WEAPON_MASTERY_VEX_SUPPORT_PROFILE,
            WEAPON_MASTERY_NICK_SUPPORT_PROFILE,
            "unrecognizedWeaponMastery",
            () =>
              `Unsupported battle Weapon Mastery Unit hook: ${input.unit.id}.`,
          ),
          Match.exhaustive,
        ),
      ),
    ),
    Match.exhaustive,
  );
  if (Result.isFailure(weaponMasteryProcedure)) {
    return Result.fail(weaponMasteryProcedure.failure);
  }
  supportProfiles.push(...weaponMasteryProcedure.success);

  return Result.succeed({ supportProfiles, huntersPreyAdmission });
}

function battleAttackRollDefenseRefSupport(
  input: Parameters<typeof battleUnitRefWithSupportProfiles>[0],
): Result.Result<BattleUnitRef, BattleUnitSupportProfileIssue> | null {
  if (
    input.unit.kind === "class_feature" &&
    input.unit.mechanics.family === "attack_roll_defense_choice"
  ) {
    if (input.unitRef.selectedOption?.kind !== "attackRollDefense") {
      return battleUnitSupportProfileIssue(
        "Attack Roll Defense requires exactly one retained selection.",
      );
    }
    return Result.succeed({
      unit: input.unit,
      supportProfiles: [
        {
          kind: "attackRollDefense",
          selection: input.unitRef.selectedOption.selection,
        },
      ],
    });
  }
  if (input.unitRef.selectedOption?.kind === "attackRollDefense") {
    return battleUnitSupportProfileIssue(
      "Attack Roll Defense selection requires its admitted choice mechanics.",
    );
  }
  return null;
}

function parsedBattleUnitSupportClassLevelsProperty(
  classLevels: readonly CharacterBattleClassLevelInit[] | undefined,
): Pick<BattleUnitSupportProfilesInput, "classLevels"> {
  return classLevels === undefined
    ? {}
    : { classLevels: parseBattleUnitSupportClassLevels(classLevels) };
}

type ClassFeatureUnit = Extract<
  AuthoredUnitSource,
  { readonly kind: "class_feature" }
>;

type ClassFeatureAcquisitionChoiceUnit = Extract<
  AuthoredUnitSource,
  { readonly kind: "class_feature" }
> & {
  readonly mechanics: Extract<
    Extract<
      AuthoredUnitSource,
      { readonly kind: "class_feature" }
    >["mechanics"],
    { readonly family: "class_feature_acquisition_choice" }
  >;
};

function isClassFeatureAcquisitionChoiceUnit(
  unit: BattleUnitSupportSource,
): unit is ClassFeatureAcquisitionChoiceUnit {
  return (
    unit.kind === "class_feature" &&
    unit.mechanics.family === "class_feature_acquisition_choice"
  );
}

/**
 * The Unit the battle runs for a class feature whose option was chosen when
 * the feature was gained. A chosen on-hit trigger, cantrip damage modifier or
 * composite takes the place of the choice (SRD 5.2.1 classes.md: Blessed
 * Strikes, Elemental Fury, Potent Spellcasting, Elemental Affinity). A passive
 * option stays with the character build, which folds its grants in.
 */
export function battleUnitForSelectedFeatureOption<
  Unit extends BattleUnitSupportSource,
>(
  unit: Unit,
  selectedOption: BattleUnitSupportProfileSelectedOption | undefined,
): Result.Result<Unit | ClassFeatureUnit, BattleUnitSupportProfileIssue> {
  if (!isClassFeatureAcquisitionChoiceUnit(unit)) {
    return selectedOption?.kind === "classFeatureOption"
      ? battleUnitSupportProfileIssue(
          `Battle Unit ${unit.id} has a chosen feature option but no acquisition choice.`,
        )
      : Result.succeed(unit);
  }
  // The build retains only an option whose mechanics it cannot fold in; a
  // passive option chosen leaves the choice to the build.
  if (selectedOption?.kind !== "classFeatureOption")
    return Result.succeed(unit);
  const option = unit.mechanics.options.find(
    (candidate) => candidate.id === selectedOption.optionId,
  );
  if (option === undefined) {
    return battleUnitSupportProfileIssue(
      `Battle Unit ${unit.id} has no option ${selectedOption.optionId}.`,
    );
  }
  const chosenOptionUnit = Match.value(option.mechanics).pipe(
    Match.discriminatorsExhaustive("family")({
      passive: () => null,
      on_hit_trigger: (mechanics): ClassFeatureUnit => ({ ...unit, mechanics }),
      class_cantrip_damage_ability_modifier: (mechanics): ClassFeatureUnit => ({
        ...unit,
        mechanics,
      }),
      composite: (mechanics): ClassFeatureUnit => ({ ...unit, mechanics }),
    }),
  );
  return Result.succeed(chosenOptionUnit ?? unit);
}

type BattleUnitRefSupportInput<Unit extends BattleUnitSupportSource> = {
  readonly unitRef: {
    readonly unitId: AuthoredUnitSource["id"];
    readonly selectedOption?: BattleUnitSupportProfileSelectedOption;
  };
  readonly unit: Unit;
  readonly classLevels?: readonly CharacterBattleClassLevelInit[];
  readonly sourceFacts?: BattleUnitSupportProfileSourceFacts;
};

/**
 * The Battle Unit ref for an authored Unit. Its `unit` is the one the battle
 * runs: a chosen on-hit feature option in place of its acquisition choice.
 */
export function battleUnitRefWithSupportProfiles<
  Unit extends BattleUnitSupportSource,
>(
  input: BattleUnitRefSupportInput<Unit>,
): Result.Result<
  BattleUnitRef & { readonly unit: Unit | ClassFeatureUnit },
  BattleUnitSupportProfileIssue
> {
  if (input.unitRef.unitId !== input.unit.id) {
    return battleUnitSupportProfileIssue(
      `Battle Unit ref ${input.unitRef.unitId} does not match Unit ${input.unit.id}.`,
    );
  }
  const unit = battleUnitForSelectedFeatureOption(
    input.unit,
    input.unitRef.selectedOption,
  );
  if (Result.isFailure(unit)) return Result.fail(unit.failure);
  return Result.map(
    battleUnitRefWithSupportProfilesForUnit({ ...input, unit: unit.success }),
    ({ supportProfiles }) => ({ unit: unit.success, supportProfiles }),
  );
}

function battleUnitRefWithSupportProfilesForUnit(
  input: BattleUnitRefSupportInput<BattleUnitSupportSource>,
): Result.Result<BattleUnitRef, BattleUnitSupportProfileIssue> {
  const defenseSupport = battleAttackRollDefenseRefSupport(input);
  if (defenseSupport !== null) return defenseSupport;
  const huntersPreyAdmission = huntersPreyAdmissionForUnit(input.unit);
  const admittedSupportProfiles =
    battleUnitSupportProfilesForInputWithHuntersPreyAdmission({
      huntersPreyAdmission,
      ...parsedBattleUnitSupportClassLevelsProperty(input.classLevels),
      ...optionalProperty("sourceFacts", input.sourceFacts),
    });
  if (Result.isFailure(admittedSupportProfiles)) {
    return Result.fail(admittedSupportProfiles.failure);
  }
  const admittedHuntersPrey =
    admittedSupportProfiles.success.huntersPreyAdmission;
  const huntersPreySupport = battleHuntersPreySupportForSupportedAdmission(
    admittedHuntersPrey,
    input.unitRef.selectedOption,
  );
  const huntersPreyIssue = retainedHuntersPreySelectionIssue(
    input.unitRef,
    admittedHuntersPrey,
    huntersPreySupport,
  );
  if (huntersPreyIssue !== null) return huntersPreyIssue;
  return Result.succeed({
    unit: input.unit,
    supportProfiles:
      huntersPreySupport === null
        ? admittedSupportProfiles.success.supportProfiles
        : [
            ...admittedSupportProfiles.success.supportProfiles,
            huntersPreySupport,
          ],
  });
}

/**
 * Hunter's Prey and its retained selection come together: an admitted Hunter's
 * Prey needs one, and a selection needs Hunter's Prey support.
 */
function retainedHuntersPreySelectionIssue(
  unitRef: BattleUnitRefSupportInput<BattleUnitSupportSource>["unitRef"],
  admittedHuntersPrey: SupportedHuntersPreyAdmission,
  huntersPreySupport: BattleHuntersPreySupportProfile | null,
): Result.Result<never, BattleUnitSupportProfileIssue> | null {
  if (huntersPreySupport !== null) return null;
  if (admittedHuntersPrey.tag === "admitted") {
    return battleUnitSupportProfileIssue(
      `Battle Unit ref ${unitRef.unitId} requires a retained Hunter's Prey selection before battle initialization.`,
    );
  }
  return unitRef.selectedOption?.kind === "huntersPrey"
    ? battleUnitSupportProfileIssue(
        `Battle Unit ref ${unitRef.unitId} selected Hunter's Prey option requires Hunter's Prey support.`,
      )
    : null;
}

export type OngoingFeatureSpellModifier = {
  readonly sourceClassName: ClassName;
  readonly saveDcBonus: number;
  readonly attackRollMode: AttackRollMode;
};

export type ReactionRollOrDamageReductionProfile =
  | {
      readonly kind: "attackRollReduction";
      readonly rangeFeet: MovementFeet;
      readonly requiresVisibleCreature: true;
      readonly reduction: ReactionReductionResourceDie;
    }
  | {
      readonly kind: "abilityCheckReduction";
      readonly rangeFeet: MovementFeet;
      readonly requiresVisibleCreature: true;
      readonly reduction: ReactionReductionResourceDie;
    }
  | {
      readonly kind: "attackDamageRollReduction";
      readonly rangeFeet: MovementFeet;
      readonly requiresVisibleCreature: true;
      readonly reduction: ReactionReductionResourceDie;
    }
  | ({
      readonly kind: "attackDamageReduction";
      readonly requiresVisibleAttacker?: true;
    } & (
      | {
          readonly damageIncludes?: readonly DamageType[];
          readonly acceptsAnyDamageType?: never;
          readonly reduction:
            | { readonly kind: "halfDamage" }
            | AttackDamageReductionRollProfile;
          readonly zeroDamageRedirect?: AttackDamageReductionRedirectProfile;
        }
      | {
          readonly damageIncludes: ReadonlyNonEmptyArray<DamageType>;
          readonly acceptsAnyDamageType: true;
          readonly reduction: AttackDamageReductionRollProfile;
          readonly zeroDamageRedirect: AttackDamageReductionRedirectProfile;
        }
    ))
  | {
      readonly kind: "fallDamageReduction";
      readonly reduction: {
        readonly kind: "classLevelMultiplier";
        readonly multiplier: 5;
      };
    };

type AttackDamageReductionRollProfile = {
  readonly kind: "dicePlusAbilityModifierPlusClassLevel";
  readonly dieSize: 10;
  readonly ability: "dex";
};
type AttackDamageReductionRedirectProfile = {
  readonly spends: ReactionReductionResourceSpend;
  readonly save: {
    readonly ability: "dex";
    readonly dc: {
      readonly kind: "abilityPlusProficiency";
      readonly base: 8;
      readonly ability: "wis";
    };
  };
  readonly damage: {
    readonly dice: {
      readonly dice: 2;
      readonly dieSize: DamageDieSize;
    };
    readonly ability: "dex";
    readonly damageType: "sameTypeDealtByAttack";
  };
  readonly targetGate: {
    readonly melee: "visibleWithin5Feet";
    readonly ranged: "visibleWithin60FeetWithoutTotalCover";
  };
};

type AuthoredAttackDamageReductionZeroDamageRedirect = {
  readonly spends: {
    readonly resourceUnitId: AuthoredUnitSource["id"];
    readonly amount: 1;
  };
  readonly save: {
    readonly ability: "dex";
    readonly dc: {
      readonly kind: "ability_plus_proficiency";
      readonly base: 8;
      readonly ability: "wis";
    };
  };
  readonly damage: {
    readonly dice: {
      readonly dice: 2;
      readonly dieSize: { readonly kind: "martial_arts_die" };
    };
    readonly ability: "dex";
    readonly damageType: { readonly kind: "same_type_dealt_by_attack" };
  };
  readonly targetGate: {
    readonly melee: { readonly kind: "visible_within_5_feet" };
    readonly ranged: {
      readonly kind: "visible_within_60_feet_without_total_cover";
    };
  };
};
type AttackDamageReductionZeroDamageRedirectProfile = NonNullable<
  Extract<
    ReactionRollOrDamageReductionProfile,
    { readonly kind: "attackDamageReduction" }
  >["zeroDamageRedirect"]
>;

function attackDamageReductionZeroDamageRedirectProjection(
  redirect: unknown,
  expectedResourceUnitId: AuthoredUnitSource["id"],
  classLevel: ClassLevel,
): AttackDamageReductionZeroDamageRedirectProfile | null {
  const authored = parseAuthoredAttackDamageReductionZeroDamageRedirect(
    redirect,
    expectedResourceUnitId,
  );
  if (authored === null) return null;
  return {
    spends: {
      resourceUnitId: authored.spends.resourceUnitId,
      amount: authored.spends.amount,
    },
    save: {
      ability: authored.save.ability,
      dc: {
        kind: "abilityPlusProficiency",
        base: authored.save.dc.base,
        ability: authored.save.dc.ability,
      },
    },
    damage: {
      dice: {
        dice: authored.damage.dice.dice,
        dieSize: martialArtsDieSize(classLevel),
      },
      ability: authored.damage.ability,
      damageType: "sameTypeDealtByAttack",
    },
    targetGate: {
      melee: "visibleWithin5Feet",
      ranged: "visibleWithin60FeetWithoutTotalCover",
    },
  };
}

function parseAuthoredAttackDamageReductionZeroDamageRedirect(
  redirect: unknown,
  expectedResourceUnitId: AuthoredUnitSource["id"],
): AuthoredAttackDamageReductionZeroDamageRedirect | null {
  /* v8 ignore next -- @preserve -- Malformed authored mechanics: the redirect payload must be a non-null object before its nested shape can be parsed. */
  if (typeof redirect !== "object" || redirect === null) return null;
  // Cast justification: the object guard above is the boundary evidence; every
  // nested field read below is checked before returning a freshly built value.
  const candidate =
    redirect as Partial<AuthoredAttackDamageReductionZeroDamageRedirect>;
  const resourceUnitId = candidate.spends?.resourceUnitId;
  const resourceAmount = candidate.spends?.amount;
  if (
    typeof resourceUnitId !== "string" ||
    resourceUnitId.length === 0 ||
    resourceUnitId !== expectedResourceUnitId ||
    resourceAmount !== 1 ||
    candidate.save?.ability !== "dex" ||
    candidate.save.dc?.kind !== "ability_plus_proficiency" ||
    candidate.save.dc.base !== 8 ||
    candidate.save.dc.ability !== "wis" ||
    candidate.damage?.dice?.dice !== 2 ||
    candidate.damage.dice.dieSize?.kind !== "martial_arts_die" ||
    candidate.damage.ability !== "dex" ||
    candidate.damage.damageType?.kind !== "same_type_dealt_by_attack" ||
    candidate.targetGate?.melee?.kind !== "visible_within_5_feet" ||
    candidate.targetGate.ranged?.kind !==
      "visible_within_60_feet_without_total_cover"
  ) {
    return null;
  }
  return {
    spends: {
      resourceUnitId: expectedResourceUnitId,
      amount: 1,
    },
    save: {
      ability: "dex",
      dc: {
        kind: "ability_plus_proficiency",
        base: 8,
        ability: "wis",
      },
    },
    damage: {
      dice: {
        dice: 2,
        dieSize: { kind: "martial_arts_die" },
      },
      ability: "dex",
      damageType: { kind: "same_type_dealt_by_attack" },
    },
    targetGate: {
      melee: { kind: "visible_within_5_feet" },
      ranged: { kind: "visible_within_60_feet_without_total_cover" },
    },
  };
}

function martialArtsDieSize(classLevel: ClassLevel): MartialArtsDieSize {
  return martialArtsSrdDieSizeAtClassLevel(classLevel);
}

export type ReactionReductionResourceSpend = {
  readonly resourceUnitId: AuthoredUnitSource["id"];
  readonly amount: 1;
};

export type ReactionReductionResourceDie = {
  readonly kind: "resourceDie";
  readonly dice: 1;
  readonly dieSize: 6 | 8 | 10 | 12;
  readonly flatModifier: 0;
  readonly spends: ReactionReductionResourceSpend;
};

export type PassiveSpeedKindGrantsProfile = {
  readonly speed?: PassiveSpeedBonusProfile;
  readonly grants: PassiveSpeedKindGrantProfiles;
};

export const ACROBATIC_MOVEMENT_PATHS = [
  "alongVerticalSurface",
  "acrossLiquid",
] as const;
export type AcrobaticMovementPath = (typeof ACROBATIC_MOVEMENT_PATHS)[number];
export type AcrobaticMovementProfile = {
  readonly condition: Extract<
    PassiveSpeedBonusCondition,
    { readonly kind: "unarmoredUnshielded" }
  >;
  readonly timing: "onYourTurn";
  readonly paths: readonly [
    {
      readonly kind: "verticalSurface";
      readonly path: "alongVerticalSurface";
      readonly withoutFallingDuringMovement: true;
    },
    {
      readonly kind: "liquid";
      readonly path: "acrossLiquid";
      readonly withoutFallingDuringMovement: true;
    },
  ];
};

export type WeaponDamageDiceRollChoiceProfile = {
  readonly optional: true;
  readonly usageLimit: "oncePerTurn";
  readonly diceScope: "weaponDamageDice";
  readonly choose: "eitherRoll";
};
export type AttackDamageDieFloorProfile = {
  readonly optional: true;
  readonly trigger: "attackDamageRoll";
  readonly attackWeapon: {
    readonly kind: "meleeWeaponHeldWithTwoHands";
    readonly propertyGate: "twoHandedOrVersatile";
  };
  readonly dieScope: "attackDamageDice";
  readonly minimumResult: typeof ATTACK_DAMAGE_DIE_FLOOR_MINIMUM_RESULT;
};
export type LightExtraAttackDamageAbilityModifierProfile = {
  readonly optional: true;
  readonly trigger: "lightPropertyExtraAttackDamageRoll";
  readonly attackWeapon: {
    readonly kind: "weaponWithLightProperty";
  };
  readonly modifierSource: "attackAbilityModifier";
  readonly appliesWhen: "notAlreadyAddingAbilityModifier";
};
export type BattleLightExtraAttackDamageAbilityModifierSupportProfile = {
  readonly kind: typeof LIGHT_EXTRA_ATTACK_DAMAGE_ABILITY_MODIFIER_SUPPORT_PROFILE;
  readonly damageAbilityModifier: LightExtraAttackDamageAbilityModifierProfile;
};
export type MartialArtsAttackProjectionProfile = {
  readonly condition: {
    readonly kind: "unarmoredUnshieldedOnlyMonkWeapons";
  };
  readonly bonusActionAttack: {
    readonly kind: "unarmedStrike";
  };
  readonly damageReplacement: MartialArtsDamageReplacementProfile;
  readonly abilitySubstitution: {
    readonly use: "dex";
    readonly replaces: "str";
    readonly on: readonly ["attackRoll", "damageRoll", "unarmedStrikeSaveDc"];
  };
};
export type MartialArtsDamageReplacementProfile = {
  readonly scope: "unarmedOrMonkWeapon";
  readonly dice: 1;
  readonly dieSize: MartialArtsDieSize;
};

export type SupportedUnitFeatureFacts =
  | {
      readonly kind: "extraActionGrant";
      readonly restriction: ActionRestriction;
    }
  | ({
      readonly kind: "selfBonusActionHealing";
    } & (
      | {
          readonly abilityHealing?: never;
          readonly dice: number;
          readonly dieSize: number;
          readonly flatBase: number;
          readonly flatPerLevel: number;
          readonly startingAtLevel: number;
          readonly className: ClassName;
          readonly classLevel: ClassLevel;
        }
      | {
          readonly dice: 1;
          readonly dieSize: MartialArtsDieSize;
          readonly abilityHealing: {
            readonly ability: "wis";
            readonly minimum: 1;
          };
        }
    ))
  | {
      readonly kind: "ongoingFeature";
      readonly activationTrigger: "bonusAction" | "firstAttackRoll";
      readonly spendsUse: boolean;
      readonly lifecycle: OngoingFeatureLifecycleProfile;
      readonly concentrationEffect?: "breakAndPrevent";
      readonly actionRestrictions: readonly "spellcasting"[];
      readonly rollModifiers: readonly OngoingFeatureRollModifier[];
      readonly spellModifiers: readonly OngoingFeatureSpellModifier[];
      readonly damageModifiers: readonly OngoingFeatureDamageModifier[];
      readonly resistances: readonly DamageType[];
      readonly speedGrants: readonly OngoingFeatureSpeedGrant[];
      readonly senseGrants?: readonly OngoingFeatureSenseGrant[];
      readonly sizeSetting?: OngoingFeatureSizeSetting;
      readonly abilityCheckRollModes: readonly OngoingFeatureAbilityRollMode[];
      readonly savingThrowRollModes: readonly OngoingFeatureAbilityRollMode[];
      readonly speedBonuses: readonly OngoingFeatureSpeedBonus[];
      readonly wildShapeRetention: OngoingFeatureWildShapeRetention;
    }
  | {
      readonly kind: "attackDamageRider";
      readonly optional: true;
      readonly usageLimit: "oncePerTurn";
      readonly trigger: AttackOutcomeTrigger;
      readonly eligibility: AttackDamageRiderRollEligibility;
      readonly classLevel: ClassLevel;
      readonly dice: {
        readonly kind: "classLevelTable";
        readonly dieSize: number;
        readonly diceByLevel: readonly {
          readonly atLevel: number;
          readonly count: number;
        }[];
      };
      readonly damageType: AttackDamageRiderDamageType;
    }
  | {
      readonly kind: "attackDamageRider";
      readonly optional: false;
      readonly usageLimit: "oncePerTurn";
      readonly trigger: AttackOutcomeTrigger;
      readonly prerequisite: "rageActiveAndRecklessAttackUsedThisTurn";
      readonly hitLimit: "firstTargetHitThisTurn";
      readonly classLevel: ClassLevel;
      readonly dice: {
        readonly kind: "rageDamageBonus";
        readonly dieSize: 6;
      };
    }
  | {
      readonly kind: "attackDamageRider";
      readonly optional: false;
      readonly usageLimit: "none";
      readonly trigger: AttackOutcomeTrigger;
      readonly hitLimit: "everyHit";
      readonly classLevel: ClassLevel;
      readonly dice: {
        readonly kind: "classLevelTable";
        readonly dieSize: number;
        readonly diceByLevel: readonly {
          readonly atLevel: number;
          readonly count: number;
        }[];
      };
      readonly damageType: {
        readonly kind: "fixed";
        readonly damageType: DamageType;
      };
    }
  | {
      readonly kind: "saveDamageReplacement";
      readonly ability: "dex";
      readonly requiredSuccessDamage: "half";
      readonly onSuccess: "none";
      readonly onFail: "half";
      readonly suppressedByCondition: "incapacitated";
    }
  | {
      readonly kind: "reactionRollOrDamageReduction";
      readonly classLevel: ClassLevel;
      readonly modifiers: readonly ReactionRollOrDamageReductionProfile[];
    }
  | {
      readonly kind: "passiveArmorClassBonus";
      readonly armorClass: PassiveArmorClassBonusProfile;
    }
  | {
      readonly kind: "passiveRangedAttackRollBonus";
      readonly attackRoll: PassiveRangedAttackRollBonusProfile;
    }
  | {
      readonly kind: "initiativeProficiencyAndSwap";
      readonly initiative: InitiativeProficiencyAndSwapProfile;
    }
  | {
      readonly kind: "attackRollMissToHitReplacement";
      readonly replacement: AttackRollMissToHitReplacementProfile;
    }
  | {
      readonly kind: "attackActionAreaSaveDamageReplacement";
      readonly breath: AttackActionAreaSaveDamageReplacementProfile;
    }
  | {
      readonly kind: "d20TestNaturalOneReroll";
      readonly reroll: D20TestNaturalOneRerollProfile;
    }
  | {
      readonly kind: "passiveSavingThrowRollMode";
      readonly savingThrow: PassiveSavingThrowRollModeProfile;
    }
  | {
      readonly kind: "passiveAbilityCheckRollMode";
      readonly abilityCheck: PassiveAbilityCheckRollModeProfile;
    }
  | {
      readonly kind: "passiveSpeedBonus";
      readonly speed: PassiveSpeedBonusProfile;
    }
  | {
      readonly kind: "passiveSpeedKindGrants";
      readonly speedKindGrants: PassiveSpeedKindGrantsProfile;
    }
  | {
      readonly kind: "acrobaticMovement";
      readonly acrobaticMovement: AcrobaticMovementProfile;
    }
  | {
      readonly kind: "d20TestDieMinimum";
      readonly dieMinimum: D20TestDieMinimumProfile;
    }
  | {
      readonly kind: "creatureSpaceMovementPermission";
      readonly permission: CreatureSpaceMovementPermissionProfile;
    }
  | {
      readonly kind: "hideActionObscurementPermission";
      readonly permission: HideActionObscurementPermissionProfile;
    }
  | {
      readonly kind: "weaponDamageDiceRollChoice";
      readonly damageDiceChoice: WeaponDamageDiceRollChoiceProfile;
    }
  | {
      readonly kind: "attackDamageDieFloor";
      readonly damageDieFloor: AttackDamageDieFloorProfile;
    }
  | {
      readonly kind: "lightExtraAttackDamageAbilityModifier";
      readonly damageAbilityModifier: LightExtraAttackDamageAbilityModifierProfile;
    }
  | {
      readonly kind: "martialArtsAttackProjection";
      readonly classLevel: ClassLevel;
      readonly martialArts: MartialArtsAttackProjectionProfile;
    }
  | {
      readonly kind: "touchHealingPool";
      readonly rangeFeet: MovementFeet;
      readonly conditionRemovals: readonly TouchHealingPoolConditionRemoval[];
    }
  | {
      /** Cloud's Jaunt: a Bonus Action teleport to an unoccupied space the Goliath can see. */
      readonly kind: "giantAncestryTeleport";
      readonly name: string;
      readonly maxDistanceFeet: MovementFeet;
    }
  | {
      readonly kind: "bardicInspirationGrant";
      readonly rangeFeet: MovementFeet;
      readonly dieSize: DamageDieSize;
      readonly durationTicks: ElapsedTimeTicks;
      readonly spends: {
        readonly resourceUnitId: AuthoredUnitSource["id"];
        readonly amount: 1;
      };
    }
  | BattleDruidWildShapeKnownFormSupportProfile
  | {
      readonly kind: "attackActionAttackCountScaling";
      readonly additionalAttacks: BattleAttackActionAdditionalAttacks;
    }
  | {
      readonly kind: "zeroHitPointReplacement";
      readonly optional: true;
      readonly trigger: "reducedToZeroHitPointsNotKilledOutright";
      readonly replacementHp: 1;
      readonly resetCadence: "longRest";
    }
  | {
      readonly kind: "bonusActionDashTemporaryHitPoints";
      readonly dashTemporaryHitPoints: BonusActionDashTemporaryHitPointsProfile;
    }
  | {
      readonly kind: "d20TestFeatureDie";
      readonly d20Test: D20TestFeatureDieProfile;
    }
  | {
      readonly kind: "failedSavingThrowReroll";
      readonly savingThrow: FailedSavingThrowRerollProfile;
    }
  | {
      readonly kind: "spellSlotHealingModifier";
      readonly healingModifier: SpellSlotHealingModifierProfile;
    }
  | BattleSpellSlotHealingCasterRecoverySupportProfile
  | {
      readonly kind: "magicActionHealingPool";
      readonly className: ClassName;
      readonly healingPool: MagicActionHealingPoolProfile;
    }
  | {
      readonly kind: "magicActionAreaSaveDamageHealing";
      readonly damageHealing: MagicActionAreaSaveDamageHealingProfile;
    }
  | {
      readonly kind: "magicActionSaveGatedCondition";
      readonly condition: MagicActionSaveGatedConditionProfile;
    }
  | BattleMagicActionRestoreOrSaveDamageSupportProfile
  | {
      readonly kind: "enemyZeroHitPointTemporaryHitPoints";
      readonly className: ClassName;
      readonly temporaryHitPoints: EnemyZeroHitPointTemporaryHitPointsProfile;
    }
  | {
      readonly kind: "bonusActionDelegatedStandardActions";
      readonly actionEconomy: BattleBonusActionDelegatedStandardActionsSupportProfile;
    }
  | {
      readonly kind: "remarkableAthlete";
      readonly remarkableAthlete: RemarkableAthleteProfile;
    }
  | {
      readonly kind: "openHandTechnique";
      readonly technique: OpenHandTechniqueProfile;
    }
  | {
      readonly kind: "stunningStrike";
      readonly stunningStrike: StunningStrikeProfile;
    }
  | BattleCunningStrikeSupportProfile
  | BattleCunningStrikeOptionGrantSupportProfile
  | {
      readonly kind: "paladinSacredWeapon";
      readonly sacredWeapon: PaladinSacredWeaponProfile;
    }
  | {
      readonly kind: "paladinDivineSense";
      readonly divineSense: PaladinDivineSenseProfile;
    }
  | {
      readonly kind: "rogueSteadyAim";
      readonly steadyAim: RogueSteadyAimProfile;
    }
  | {
      readonly kind: "potentCantrip";
      readonly potentCantrip: PotentCantripProfile;
    }
  | BattleClassCantripDamageModifierSupportProfile
  | {
      readonly kind: "grappler";
      readonly grappler: GrapplerProfile;
    }
  | {
      readonly kind: "retaliationReactionAttack";
      readonly retaliation: RetaliationReactionAttackProfile;
    }
  | MonkFocusProcedureFacts;

export type SupportedUnitFeatureProfile = SupportedUnitFeatureFacts & {
  readonly unit: AuthoredUnitSource;
};

/** A condition a touch from a pool of healing ends, and the points it costs. */
export type TouchHealingPoolConditionRemoval = {
  readonly condition: Condition;
  readonly points: ResourceCount;
};

export type BattleAttackDamageRiderSupport =
  | "attackDamageRider"
  | "unsupported"
  | null;

export type BattleWeaponOrUnarmedCriticalRange19Support =
  | "criticalRange19"
  | "unsupported"
  | null;

export type BattleBonusActionStandardActionSupport =
  | BattleAlternateActionCostSupportProfile
  | "unsupported"
  | null;
export type BattleSpellSlotHealingModifierSupport =
  | BattleSpellSlotHealingModifierSupportProfile
  | "unsupported"
  | null;
export type BattleMagicActionHealingPoolSupport =
  | BattleMagicActionHealingPoolSupportProfile
  | "unsupported"
  | null;
export type BattleMagicActionAreaSaveDamageHealingSupport =
  | BattleMagicActionAreaSaveDamageHealingSupportProfile
  | "unsupported"
  | null;
export type BattleMagicActionSaveGatedConditionSupport =
  | BattleMagicActionSaveGatedConditionSupportProfile
  | "unsupported"
  | null;
export type BattleEnemyZeroHitPointTemporaryHitPointsSupport =
  | BattleEnemyZeroHitPointTemporaryHitPointsSupportProfile
  | "unsupported"
  | null;
export type BattleMonkFocusBattleOptionsSupport =
  | BattleMonkFocusBattleOptionsSupportProfile
  | "unsupported"
  | null;
export type BattleRemarkableAthleteSupport =
  | BattleRemarkableAthleteSupportProfile
  | "unsupported"
  | null;
export type BattleOpenHandTechniqueSupport =
  | BattleOpenHandTechniqueSupportProfile
  | "unsupported"
  | null;
export type BattleStunningStrikeSupport =
  | BattleStunningStrikeSupportProfile
  | "unsupported"
  | null;
export type BattleCunningStrikeSupport =
  BattleCunningStrikeSupportProfile | null;
export type BattleCunningStrikeOptionGrantSupport =
  BattleCunningStrikeOptionGrantSupportProfile | null;
export type BattleRetaliationReactionAttackSupport =
  | BattleRetaliationReactionAttackSupportProfile
  | "unsupported"
  | null;
export type BattlePaladinSacredWeaponSupport =
  BattlePaladinSacredWeaponSupportProfile | null;
export type BattlePaladinDivineSenseSupport =
  BattlePaladinDivineSenseSupportProfile | null;
export type BattleHuntersPreySupport =
  | BattleHuntersPreySupportProfile
  | BattleAttackRollDefenseSupportProfile
  | "unsupported"
  | null;
export type BattleRogueSteadyAimSupport =
  BattleRogueSteadyAimSupportProfile | null;
export type BattlePotentCantripSupport =
  | BattlePotentCantripSupportProfile
  | "unsupported"
  | null;

export function battleBonusActionStandardActionSupportForUnit(
  unit: BattleUnitSupportSource,
): BattleBonusActionStandardActionSupport {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "alternate_action_cost"
  ) {
    return null;
  }

  const actions = alternateActionCostActions(unit.mechanics.from.actions);
  /* v8 ignore start -- @preserve -- Malformed alternate-action-cost Surface mechanics are rejected here; supported projection and unrelated mechanics remain covered by admission tests. */
  if (unit.mechanics.from.kind !== "standard_action" || actions === null) {
    return "unsupported";
  }
  if (unit.mechanics.to.kind !== "bonus_action") {
    return "unsupported";
  }
  /* v8 ignore stop -- @preserve */

  return {
    kind: "alternateActionCost",
    from: {
      kind: "standardAction",
      actions,
    },
    to: { kind: "bonusAction" },
  };
}

type BattleBonusActionDelegatedStandardActionsSupport =
  | BattleBonusActionDelegatedStandardActionsSupportProfile
  | "unsupported"
  | null;

export function battleBonusActionDelegatedStandardActionsSupportForUnit(
  unit: BattleUnitSupportSource,
): BattleBonusActionDelegatedStandardActionsSupport {
  if (isClassicNonSrdMechanicsUnit(unit)) return null;
  return Match.value(admitAtomicClassFeatureProcedure(unit)).pipe(
    Match.when({ tag: "notBattleOwned" }, () => null),
    Match.when({ tag: "rejected" }, ({ issues }) =>
      issues[0].procedure === "bonusActionDelegatedStandardActions"
        ? ("unsupported" as const)
        : null,
    ),
    Match.when({ tag: "admitted" }, ({ procedure }) =>
      Match.value(procedure.facts).pipe(
        Match.when(
          { kind: "bonusActionDelegatedStandardActions" },
          ({ actionEconomy }) => actionEconomy,
        ),
        Match.when({ kind: "acrobaticMovement" }, () => null),
        Match.when({ kind: "d20TestDieMinimum" }, () => null),
        Match.exhaustive,
      ),
    ),
    Match.exhaustive,
  );
}

function alternateActionCostActions(
  actions: readonly StandardActionKind[],
): ReadonlyNonEmptyArray<AlternateActionCostAction> | null {
  const first = actions[0];
  /* v8 ignore start -- @preserve -- Malformed authored alternate-cost mechanics: admission requires a non-empty list containing only the supported standard-action subset. */
  if (first === undefined || !isAlternateActionCostAction(first)) {
    return null;
  }
  const rest = actions.slice(1);
  if (!rest.every(isAlternateActionCostAction)) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  return [first, ...rest];
}

export function battleMonkFocusBattleOptionsSupportForUnit(
  unit: AuthoredUnitSource,
): BattleMonkFocusBattleOptionsSupport {
  return Match.value(admitMonkFocusProcedure(unit)).pipe(
    Match.when({ tag: "notBattleOwned" }, () => null),
    Match.when({ tag: "rejected" }, () => "unsupported" as const),
    Match.when({ tag: "admitted" }, ({ procedure }) => procedure.facts),
    Match.exhaustive,
  );
}

function isAlternateActionCostAction(
  action: StandardActionKind,
): action is AlternateActionCostAction {
  return ALTERNATE_ACTION_COST_ACTIONS.some(
    (supported) => supported === action,
  );
}

export function isClassicNonSrdMechanicsUnit(
  unit: BattleUnitSupportSource,
): unit is ClassicNonSrdMechanicsUnit {
  return unit.provenance.kind === "classic-2024-mechanics-source-lane";
}

export function battleWeaponOrUnarmedCriticalRange19SupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponOrUnarmedCriticalRange19Support {
  if (unit.kind !== "class_feature" || unit.mechanics.family !== "passive") {
    return null;
  }

  const criticalRangeEffects = unit.mechanics.grants.filter(
    (effect) => effect.kind === "modify_crit_range",
  );
  if (criticalRangeEffects.length === 0) {
    return null;
  }

  return criticalRangeEffects.every(
    (effect) =>
      effect.threshold === 19 &&
      effect.attackRollFilter === "weapon_or_unarmed_strike" &&
      effect.weaponFilter === undefined,
  )
    ? "criticalRange19"
    : "unsupported";
}

type AttackDamageRiderProfile = Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "attackDamageRider" }
>;

/** An attack damage rider's profile without the facts admission adds. */
type AttackDamageRiderMechanicsProjection =
  AttackDamageRiderProfile extends infer Profile
    ? Profile extends AttackDamageRiderProfile
      ? Omit<Profile, "kind" | "unit" | "usageLimit" | "classLevel">
      : never
    : never;

export function battleAttackDamageRiderSupportForUnit(
  unit: AuthoredUnitSource,
): BattleAttackDamageRiderSupport {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "on_hit_trigger"
  ) {
    return null;
  }
  return attackDamageRiderMechanicsProjection(unit) === null
    ? "unsupported"
    : "attackDamageRider";
}

/**
 * Sneak Attack deals its extra damage "to one creature you hit with an attack
 * roll" when "the attack uses a Finesse or a Ranged weapon".
 */
const FINESSE_OR_RANGED_WEAPON_HIT_ON_A_CREATURE = [
  { attackSource: "weapon", target: "creature", weaponProperties: ["finesse"] },
  { attackSource: "weapon", target: "creature", weaponUsage: "ranged" },
] as const satisfies ReadonlyNonEmptyArray<AttackOutcomeFacets>;

/**
 * Frenzy deals its extra damage to "the first target you hit on your turn with
 * a Strength-based attack".
 */
const STRENGTH_BASED_ATTACK_ON_YOUR_TURN = {
  attackAbility: "str",
  turn: "attackersTurn",
} as const satisfies AttackOutcomeFacets;

/**
 * An attack damage rider admits only a trigger that fires at a hit for the
 * attacks its rule names, with the rule's own requirement beside it.
 */
function attackDamageRiderMechanicsProjection(
  unit: AuthoredUnitSource,
): AttackDamageRiderMechanicsProjection | null {
  const mechanics = attackDamageRiderMechanics(unit);
  if (mechanics === null) return null;
  if (mechanics.optional) {
    return rollEligibilityAttackDamageRiderProjection(mechanics);
  }
  return mechanics.hitLimit === "every_hit"
    ? everyHitAttackDamageRiderProjection(mechanics)
    : firstTargetAttackDamageRiderProjection(mechanics);
}

/** Once-per-turn extra damage dice of the attack's own type. */
function attackDamageRiderMechanics(
  unit: AuthoredUnitSource,
): AttackDamageRiderMechanics | null {
  return unit.kind === "class_feature" &&
    isAttackDamageRiderMechanics(unit.mechanics)
    ? unit.mechanics
    : null;
}

const isAttackDamageRiderMechanics = Schema.is(
  AttackDamageRiderMechanicsSchema,
);

/**
 * The attacks an optional attack damage rider's trigger may name, by its roll
 * requirement. Sneak Attack deals its damage to "one creature you hit" when
 * "the attack uses a Finesse or a Ranged weapon"; a rider with no roll
 * requirement adds to the damage of a hit on a creature on its owner's turn,
 * with a weapon (Divine Strike) or with a Wild Shape form's attack (Primal
 * Strike).
 */
const OPTIONAL_ATTACK_DAMAGE_RIDER_ATTACKS = {
  advantageOrNonIncapacitatedAllyWithin5ftOfTargetWithoutDisadvantage:
    FINESSE_OR_RANGED_WEAPON_HIT_ON_A_CREATURE,
  // Divine Strike and Primal Strike: "once on each of your turns", so the
  // trigger must also fire only on its owner's turn. Primal Strike also names
  // "a Beast form's attack in Wild Shape".
  anyMatchingHit: [
    { attackSource: "weapon", target: "creature", turn: "attackersTurn" },
    {
      attackSource: "wildShapeFormAttack",
      target: "creature",
      turn: "attackersTurn",
    },
  ],
} as const satisfies Record<
  AttackDamageRiderRollEligibility,
  ReadonlyNonEmptyArray<AttackOutcomeFacets>
>;

type OptionalAttackDamageRiderMechanics = Extract<
  AttackDamageRiderMechanics,
  { readonly optional: true }
>;

/**
 * An optional rider's shape: its roll requirement, if any, beside a trigger
 * that fires only for the attacks that requirement names, and the type of its
 * extra damage.
 */
function rollEligibilityAttackDamageRiderProjection(
  mechanics: OptionalAttackDamageRiderMechanics,
): AttackDamageRiderMechanicsProjection | null {
  const trigger = attackOutcomeTriggerForAuthoredTrigger(mechanics.trigger);
  const dice = mechanics.effect.dice;
  const eligibility =
    mechanics.eligibility === undefined
      ? "anyMatchingHit"
      : "advantageOrNonIncapacitatedAllyWithin5ftOfTargetWithoutDisadvantage";
  const damageType = attackDamageRiderDamageType(mechanics.effect.damageType);
  return damageType !== null &&
    attackDamageRiderDamageTypeHasSource(damageType, trigger) &&
    attackOutcomeTriggerFiresOnlyForAnyOf(
      trigger,
      "attackHit",
      OPTIONAL_ATTACK_DAMAGE_RIDER_ATTACKS[eligibility],
    )
    ? {
        optional: true,
        trigger,
        eligibility,
        dice: {
          kind: "classLevelTable",
          dieSize: dice.dieSize,
          diceByLevel: dice.dice,
        },
        damageType,
      }
    : null;
}

/**
 * The type of an optional rider's extra damage: the attack's own, or one of
 * two or more distinct types its owner chooses from.
 */
function attackDamageRiderDamageType(
  damageType: OptionalAttackDamageRiderMechanics["effect"]["damageType"],
): AttackDamageRiderDamageType | null {
  if (damageType === "same_as_attack") return { kind: "sameAsAttack" };
  const [first, second, ...rest] = damageType.options;
  return second === undefined ||
    new Set(damageType.options).size !== damageType.options.length
    ? null
    : { kind: "chosenAtHit", options: [first, second, ...rest] };
}

/**
 * Extra damage of the attack's own type takes its type from the weapon, so a
 * rider of that type admits only a trigger that fires only for weapon attacks.
 */
function attackDamageRiderDamageTypeHasSource(
  damageType: AttackDamageRiderDamageType,
  trigger: AttackOutcomeTrigger,
): boolean {
  return (
    damageType.kind === "chosenAtHit" ||
    attackOutcomeTriggerFiresOnlyFor(trigger, "attackHit", {
      attackSource: "weapon",
    })
  );
}

/**
 * Radiant Strikes names "a Melee weapon or an Unarmed Strike". A Melee weapon
 * is the weapon's category (A8), so a thrown one counts.
 */
const MELEE_WEAPON_OR_UNARMED_STRIKE_HIT = [
  { attackSource: "weapon", weaponUsage: "melee" },
  { attackSource: "unarmedStrike" },
] as const satisfies ReadonlyNonEmptyArray<AttackOutcomeFacets>;

/**
 * Radiant Strikes' shape: mandatory extra dice of one type at every hit with
 * the attacks its rule names.
 */
function everyHitAttackDamageRiderProjection(
  mechanics: Extract<
    AttackDamageRiderMechanics,
    { readonly hitLimit: "every_hit" }
  >,
): AttackDamageRiderMechanicsProjection | null {
  const trigger = attackOutcomeTriggerForAuthoredTrigger(mechanics.trigger);
  const { dice, damageType } = mechanics.effect;
  return attackOutcomeTriggerFiresOnlyForAnyOf(
    trigger,
    "attackHit",
    MELEE_WEAPON_OR_UNARMED_STRIKE_HIT,
  )
    ? {
        optional: false,
        trigger,
        hitLimit: "everyHit",
        dice: {
          kind: "classLevelTable",
          dieSize: dice.dieSize,
          diceByLevel: dice.dice,
        },
        damageType: { kind: "fixed", damageType: damageType.damageType },
      }
    : null;
}

/** Frenzy's shape: mandatory, with its prerequisite and first-target limit. */
function firstTargetAttackDamageRiderProjection(
  mechanics: Extract<
    AttackDamageRiderMechanics,
    { readonly hitLimit: "first_target_hit_this_turn" }
  >,
): AttackDamageRiderMechanicsProjection | null {
  const trigger = attackOutcomeTriggerForAuthoredTrigger(mechanics.trigger);
  const dice = mechanics.effect.dice;
  return mechanics.prerequisite ===
    "rage_active_and_reckless_attack_used_this_turn" &&
    mechanics.hitLimit === "first_target_hit_this_turn" &&
    dice.kind === "rage_damage_bonus" &&
    attackOutcomeTriggerFiresOnlyFor(
      trigger,
      "attackHit",
      STRENGTH_BASED_ATTACK_ON_YOUR_TURN,
    )
    ? {
        optional: false,
        trigger,
        prerequisite: "rageActiveAndRecklessAttackUsedThisTurn",
        hitLimit: "firstTargetHitThisTurn",
        dice: { kind: "rageDamageBonus", dieSize: dice.dieSize },
      }
    : null;
}

export type BattleSaveDamageReplacementSupport =
  | "saveDamageReplacement"
  | "unsupported"
  | null;

type SaveDamageReplacementMechanicsProjection = {
  readonly ability: "dex";
};

export function battleSaveDamageReplacementSupportForUnit(
  unit: AuthoredUnitSource,
): BattleSaveDamageReplacementSupport {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "save_damage_replacement"
  ) {
    return null;
  }
  return saveDamageReplacementMechanicsProjection(unit) === null
    ? "unsupported"
    : "saveDamageReplacement";
}

function saveDamageReplacementMechanicsProjection(
  unit: AuthoredUnitSource,
): SaveDamageReplacementMechanicsProjection | null {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "save_damage_replacement"
  ) {
    return null;
  }
  const mechanics = unit.mechanics;
  if (
    mechanics.trigger.kind !== "saving_throw_damage" ||
    mechanics.trigger.ability !== "dex" ||
    mechanics.trigger.successDamage !== "half_damage" ||
    mechanics.replacement.onSuccess !== "no_damage" ||
    mechanics.replacement.onFail !== "half_damage" ||
    mechanics.suppressedBy.length !== 1 ||
    mechanics.suppressedBy[0]?.kind !== "condition" ||
    mechanics.suppressedBy[0].condition !== "incapacitated"
  ) {
    return null;
  }
  return { ability: mechanics.trigger.ability };
}

export type BattleReactionRollOrDamageReductionSupport =
  | "reactionRollOrDamageReduction"
  | "attackDamageReductionZeroDamageRedirect"
  | "unsupported"
  | null;

export function battleReactionRollOrDamageReductionSupportForUnit(
  unit: AuthoredUnitSource,
): BattleReactionRollOrDamageReductionSupport {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "reaction_roll_or_damage_reduction"
  ) {
    return null;
  }
  const projection = reactionRollOrDamageReductionMechanicsProjection(
    unit,
    classLevel(unit.acquiredAtLevel),
  );
  if (projection === null) return "unsupported";
  return projection.some(
    (modifier) =>
      modifier.kind === "attackDamageReduction" &&
      modifier.zeroDamageRedirect !== undefined,
  )
    ? "attackDamageReductionZeroDamageRedirect"
    : "reactionRollOrDamageReduction";
}

export type BattlePassiveArmorClassBonusSupport =
  | "passiveArmorClassBonus"
  | "unsupported"
  | null;

export type BattlePassiveRangedAttackRollBonusSupport =
  | BattlePassiveRangedAttackRollBonusSupportProfile
  | "unsupported"
  | null;

export type BattleInitiativeProficiencyAndSwapSupport =
  | BattleInitiativeProficiencyAndSwapSupportProfile
  | "unsupported"
  | null;

export type BattleAttackRollMissToHitReplacementSupport =
  | BattleAttackRollMissToHitReplacementSupportProfile
  | "unsupported"
  | null;

export type BattleAttackActionAreaSaveDamageReplacementSupport =
  | BattleAttackActionAreaSaveDamageReplacementSupportProfile
  | "unsupported"
  | null;

export type BattleD20TestNaturalOneRerollSupport =
  | BattleD20TestNaturalOneRerollSupportProfile
  | "unsupported"
  | null;

export type BattlePassiveSavingThrowRollModeSupport =
  | BattlePassiveSavingThrowRollModeSupportProfile
  | "unsupported"
  | null;

export type BattlePassiveAbilityCheckRollModeSupport =
  | BattlePassiveAbilityCheckRollModeSupportProfile
  | "unsupported"
  | null;

export type BattlePassiveDamageResistanceSupport =
  | BattlePassiveDamageResistanceSupportProfile
  | "unsupported"
  | null;

export type BattlePassiveSpeedBonusSupport =
  | BattlePassiveSpeedBonusSupportProfile
  | "unsupported"
  | null;

export type BattlePassiveSpeedKindGrantsSupport =
  | BattlePassiveSpeedKindGrantsSupportProfile
  | "unsupported"
  | null;

export type BattleAcrobaticMovementSupport =
  | BattleAcrobaticMovementSupportProfile
  | "unsupported"
  | null;

export type BattleCreatureSpaceMovementPermissionSupport =
  | BattleCreatureSpaceMovementPermissionSupportProfile
  | "unsupported"
  | null;

export type BattleHideActionObscurementPermissionSupport =
  | BattleHideActionObscurementPermissionSupportProfile
  | "unsupported"
  | null;

export type BattleWeaponDamageDiceRollChoiceSupport =
  | BattleWeaponDamageDiceRollChoiceSupportProfile
  | "unsupported"
  | null;

export type BattleAttackDamageDieFloorSupport =
  | "attackDamageDieFloor"
  | "unsupported"
  | null;

export type BattleLightExtraAttackDamageAbilityModifierSupport =
  | BattleLightExtraAttackDamageAbilityModifierSupportProfile
  | "unsupported"
  | null;

export type BattleMartialArtsAttackProjectionSupport =
  | "martialArtsAttackProjection"
  | "unsupported"
  | null;

export type BattleAttackActionAttackCountScalingSupport =
  | BattleAttackActionAttackCountScalingSupportProfile
  | "unsupported"
  | null;

export type BattleZeroHitPointReplacementSupport =
  | "zeroHitPointReplacement"
  | "unsupported"
  | null;

export type BattleBonusActionDashTemporaryHitPointsSupport =
  | BattleBonusActionDashTemporaryHitPointsSupportProfile
  | "unsupported"
  | null;

export type BattleD20TestFeatureDieSupport =
  | BattleD20TestFeatureDieSupportProfile
  | "unsupported"
  | null;

export type BattleFailedSavingThrowRerollSupport =
  | BattleFailedSavingThrowRerollSupportProfile
  | "unsupported"
  | null;

export type BattleDruidWildShapeKnownFormSupport =
  | BattleDruidWildShapeKnownFormSupportProfile
  | "unsupported"
  | null;

export type BattleTacticalMasterReplacementSupport =
  | BattleTacticalMasterReplacementSupportProfile
  | "unsupported"
  | null;

export function battlePassiveArmorClassBonusSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePassiveArmorClassBonusSupport {
  if (!hasPassiveArmorClassBonusMechanics(unit)) {
    return null;
  }
  return passiveArmorClassBonusProfileForUnit(unit) === null
    ? "unsupported"
    : "passiveArmorClassBonus";
}

export function battlePassiveRangedAttackRollBonusSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePassiveRangedAttackRollBonusSupport {
  if (!hasPassiveRangedAttackRollBonusMechanics(unit)) {
    return null;
  }
  const attackRoll = passiveRangedAttackRollBonusProfileForUnit(unit);
  return attackRoll === null
    ? "unsupported"
    : { kind: PASSIVE_RANGED_ATTACK_ROLL_BONUS_SUPPORT_PROFILE, attackRoll };
}

export function battleInitiativeProficiencyAndSwapSupportForUnit(
  unit: AuthoredUnitSource,
): BattleInitiativeProficiencyAndSwapSupport {
  if (!hasInitiativeProficiencyAndSwapMechanics(unit)) {
    return null;
  }
  const initiative = initiativeProficiencyAndSwapProfileForUnit(unit);
  return initiative === null
    ? "unsupported"
    : { kind: INITIATIVE_PROFICIENCY_AND_SWAP_SUPPORT_PROFILE, initiative };
}

export function battleAttackRollMissToHitReplacementSupportForUnit(
  unit: AuthoredUnitSource,
): BattleAttackRollMissToHitReplacementSupport {
  if (!hasAttackRollMissToHitReplacementMechanics(unit)) {
    return null;
  }
  const replacement = attackRollMissToHitReplacementProfileForUnit(unit);
  return replacement === null
    ? "unsupported"
    : {
        kind: ATTACK_ROLL_MISS_TO_HIT_REPLACEMENT_SUPPORT_PROFILE,
        replacement,
      };
}

export function battleAttackActionAreaSaveDamageReplacementSupportForUnit(input: {
  readonly unit: AuthoredUnitSource;
  readonly draconicAncestryDamageType?: DraconicAncestryDamageType | undefined;
}): BattleAttackActionAreaSaveDamageReplacementSupport {
  if (!hasAttackActionAreaSaveDamageReplacementMechanics(input.unit)) {
    return null;
  }
  if (input.draconicAncestryDamageType === undefined) {
    return "unsupported";
  }
  const profile = attackActionAreaSaveDamageReplacementProfileForUnit({
    unit: input.unit,
    draconicAncestryDamageType: input.draconicAncestryDamageType,
  });
  return profile === null
    ? "unsupported"
    : {
        kind: ATTACK_ACTION_AREA_SAVE_DAMAGE_REPLACEMENT_SUPPORT_PROFILE,
        breath: profile.breath,
      };
}

/**
 * The Giant Ancestry benefit a Goliath chose, if a battle runs it: one that
 * acts when the Goliath hits with an attack roll and deals damage (SRD 5.2.1
 * character-origins.md, Goliath).
 */
function battleGiantAncestryAfterHitSupportsForUnit(
  unit: AuthoredUnitSource,
  sourceFacts: BattleUnitSupportProfileSourceFacts | undefined,
): readonly BattleGiantAncestryAfterHitSupportProfile[] {
  if (
    unit.kind !== "species_trait" ||
    unit.mechanics.family !== "species_ancestry_benefit_choice"
  ) {
    return [];
  }
  const chosen = unit.mechanics.options.find(
    (option) => option.id === sourceFacts?.giantAncestryBenefitId,
  );
  if (chosen === undefined || !("afterHit" in chosen)) return [];
  return [giantAncestryAfterHitSupport(chosen.displayName, chosen.afterHit)];
}

/**
 * Stone's Endurance, if the Goliath chose it: "When you take damage, you can
 * take a Reaction to roll 1d12" (SRD 5.2.1 character-origins.md, Goliath).
 */
function battleGiantAncestryDamageTakenSupportsForUnit(
  unit: AuthoredUnitSource,
  sourceFacts: BattleUnitSupportProfileSourceFacts | undefined,
): readonly BattleGiantAncestryDamageTakenSupportProfile[] {
  if (
    unit.kind !== "species_trait" ||
    unit.mechanics.family !== "species_ancestry_benefit_choice"
  ) {
    return [];
  }
  const chosen = unit.mechanics.options.find(
    (option) => option.id === sourceFacts?.giantAncestryBenefitId,
  );
  if (chosen === undefined || !("damageTaken" in chosen)) return [];
  const { dice, abilityModifier } = chosen.damageTaken.reduction;
  return [
    {
      kind: GIANT_ANCESTRY_DAMAGE_TAKEN_SUPPORT_PROFILE,
      name: chosen.displayName,
      reduction: { dice: dice.dice, dieSize: dice.dieSize, abilityModifier },
    },
  ];
}

/**
 * Storm's Thunder, if the Goliath chose it: "When you take damage from a
 * creature within 60 feet of you, you can take a Reaction to deal 1d8 Thunder
 * damage to that creature" (SRD 5.2.1 character-origins.md, Goliath).
 */
function battleGiantAncestryRetaliatoryDamageSupportsForUnit(
  unit: AuthoredUnitSource,
  sourceFacts: BattleUnitSupportProfileSourceFacts | undefined,
): readonly BattleGiantAncestryRetaliatoryDamageSupportProfile[] {
  if (
    unit.kind !== "species_trait" ||
    unit.mechanics.family !== "species_ancestry_benefit_choice"
  ) {
    return [];
  }
  const chosen = unit.mechanics.options.find(
    (option) => option.id === sourceFacts?.giantAncestryBenefitId,
  );
  if (chosen === undefined || !("retaliation" in chosen)) return [];
  const { rangeFeet, damage } = chosen.retaliation;
  return [
    {
      kind: GIANT_ANCESTRY_RETALIATORY_DAMAGE_SUPPORT_PROFILE,
      name: chosen.displayName,
      trigger: {
        kind: "takesDamageFromCreature",
        rangeFeet: movementFeet(rangeFeet),
        requiresVisibleSource: false,
      },
      damage: {
        dice: damage.dice.dice,
        dieSize: damage.dice.dieSize,
        damageType: damage.damageType,
      },
    },
  ];
}

/**
 * Cloud's Jaunt, if the Goliath chose it: "As a Bonus Action, you magically
 * teleport up to 30 feet to an unoccupied space you can see" (SRD 5.2.1
 * character-origins.md, Goliath).
 */
function giantAncestryTeleportOfUnit(
  unit: AuthoredUnitSource,
  sourceFacts: BattleUnitSupportProfileSourceFacts | undefined,
) {
  if (
    unit.kind !== "species_trait" ||
    unit.mechanics.family !== "species_ancestry_benefit_choice"
  ) {
    return [];
  }
  return unit.mechanics.options.flatMap((option) =>
    option.id === sourceFacts?.giantAncestryBenefitId && "teleport" in option
      ? [option]
      : [],
  );
}

/** The Unit feature that runs Cloud's Jaunt with the uses of Giant Ancestry. */
function giantAncestryTeleportProfileForUnit(
  unit: AuthoredUnitSource,
  sourceFacts: BattleUnitSupportProfileSourceFacts | undefined,
): SupportedUnitFeatureProfile | null {
  const [chosen] = giantAncestryTeleportOfUnit(unit, sourceFacts);
  return chosen === undefined
    ? null
    : {
        kind: "giantAncestryTeleport",
        unit,
        name: chosen.displayName,
        maxDistanceFeet: movementFeet(chosen.teleport.rangeFeet),
      };
}

type GiantAncestryAfterHitSource = Extract<
  Extract<
    Extract<
      AuthoredUnitSource,
      { readonly kind: "species_trait" }
    >["mechanics"],
    { readonly family: "species_ancestry_benefit_choice" }
  >["options"][number],
  { readonly afterHit: unknown }
>["afterHit"];

function giantAncestryAfterHitSupport(
  name: string,
  afterHit: GiantAncestryAfterHitSource,
): BattleGiantAncestryAfterHitSupportProfile {
  return {
    kind: GIANT_ANCESTRY_AFTER_HIT_SUPPORT_PROFILE,
    name,
    afterHit:
      "condition" in afterHit
        ? {
            kind: "prone",
            targetSizeAtMost: afterHit.condition.targetSizeAtMost,
          }
        : {
            kind: "extraDamage",
            damage: {
              dice: afterHit.damage.dice.dice,
              dieSize: afterHit.damage.dice.dieSize,
              damageType: afterHit.damage.damageType,
            },
            speedReductionFeet:
              "speed" in afterHit ? afterHit.speed.change.feet : 0,
          },
  };
}

export function battleD20TestNaturalOneRerollSupportForUnit(
  unit: AuthoredUnitSource,
): BattleD20TestNaturalOneRerollSupport {
  return Match.value(admitAtomicSpeciesTraitProcedure(unit)).pipe(
    Match.when({ tag: "notBattleOwned" }, () => null),
    Match.when({ tag: "rejected" }, ({ issues }) =>
      issues[0].procedure === "d20TestNaturalOneReroll"
        ? ("unsupported" as const)
        : null,
    ),
    Match.when({ tag: "admitted" }, ({ procedure }) =>
      Match.value(procedure.facts).pipe(
        Match.when({ kind: "d20TestNaturalOneReroll" }, (facts) => facts),
        Match.when({ kind: "creatureSpaceMovementPermission" }, () => null),
        Match.when({ kind: "hideActionObscurementPermission" }, () => null),
        Match.when({ kind: "sleepless" }, () => null),
        Match.exhaustive,
      ),
    ),
    Match.exhaustive,
  );
}

export function battlePassiveSavingThrowRollModeSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePassiveSavingThrowRollModeSupport {
  if (!hasPassiveSavingThrowRollModeMechanics(unit)) {
    return null;
  }
  const savingThrow = passiveSavingThrowRollModeProfileForUnit(unit);
  return savingThrow === null
    ? "unsupported"
    : {
        kind: PASSIVE_SAVING_THROW_ROLL_MODE_SUPPORT_PROFILE,
        savingThrow,
      };
}

export function battlePassiveAbilityCheckRollModeSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePassiveAbilityCheckRollModeSupport {
  if (!hasPassiveAbilityCheckRollModeMechanics(unit)) {
    return null;
  }
  const abilityCheck = passiveAbilityCheckRollModeProfileForUnit(unit);
  return abilityCheck === null
    ? "unsupported"
    : {
        kind: PASSIVE_ABILITY_CHECK_ROLL_MODE_SUPPORT_PROFILE,
        abilityCheck,
      };
}

export function battlePassiveDamageResistanceSupportForUnit(
  input: PassiveDamageResistanceInput,
): BattlePassiveDamageResistanceSupport {
  if (!hasPassiveDamageResistanceMechanics(input)) {
    return null;
  }
  const resistance = passiveDamageResistanceProfileForUnit(input);
  return resistance === null
    ? "unsupported"
    : {
        kind: PASSIVE_DAMAGE_RESISTANCE_SUPPORT_PROFILE,
        resistance,
      };
}

export function battlePassiveConditionImmunitySupportsForUnit(
  unit: AuthoredUnitSource,
): readonly BattlePassiveConditionImmunitySupportProfile[] {
  const conditions = battleUnitPassiveGrants({ unit }).flatMap((grant) =>
    ALL_CONDITIONS.filter(
      (condition) =>
        grant.kind === "grant_condition_immunity" &&
        condition === grant.condition,
    ),
  );
  return isReadonlyArrayNonEmpty(conditions)
    ? [{ kind: PASSIVE_CONDITION_IMMUNITY_SUPPORT_PROFILE, conditions }]
    : [];
}

export function battlePassiveSpeedBonusSupportForUnit(
  unit: AuthoredUnitSource,
  classLevels?: readonly CharacterBattleClassLevel[],
): BattlePassiveSpeedBonusSupport {
  if (!hasPassiveSpeedBonusMechanics(unit)) {
    return null;
  }
  const speed = passiveSpeedBonusProfileForUnit(unit, classLevels);
  return speed === null
    ? "unsupported"
    : { kind: PASSIVE_SPEED_BONUS_SUPPORT_PROFILE, ...speed };
}

export function battlePassiveSpeedKindGrantsSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePassiveSpeedKindGrantsSupport {
  if (!hasPassiveSpeedKindGrantsMechanics(unit)) {
    return null;
  }
  const speedKindGrants = passiveSpeedKindGrantsProfileForUnit(unit);
  return speedKindGrants === null
    ? "unsupported"
    : {
        kind: PASSIVE_SPEED_KIND_GRANTS_SUPPORT_PROFILE,
        ...speedKindGrants,
      };
}

export function battleAcrobaticMovementSupportForUnit(
  unit: AuthoredUnitSource,
): BattleAcrobaticMovementSupport {
  return Match.value(admitAtomicClassFeatureProcedure(unit)).pipe(
    Match.when({ tag: "notBattleOwned" }, () => null),
    Match.when({ tag: "rejected" }, ({ issues }) =>
      issues[0].procedure === "acrobaticMovement"
        ? ("unsupported" as const)
        : null,
    ),
    Match.when({ tag: "admitted" }, ({ procedure }) =>
      Match.value(procedure.facts).pipe(
        Match.when({ kind: "acrobaticMovement" }, (facts) => facts),
        Match.when({ kind: "bonusActionDelegatedStandardActions" }, () => null),
        Match.when({ kind: "d20TestDieMinimum" }, () => null),
        Match.exhaustive,
      ),
    ),
    Match.exhaustive,
  );
}

/**
 * The D20 Test die minimum a class-feature record admits, or null for any
 * other record. The family's fields are closed literals, so a decoded record
 * of this family always admits.
 */
export function d20TestDieMinimumProfileForUnit(
  unit: AuthoredUnitSource,
): D20TestDieMinimumProfile | null {
  return Match.value(admitAtomicClassFeatureProcedure(unit)).pipe(
    Match.when({ tag: "notBattleOwned" }, () => null),
    Match.when({ tag: "rejected" }, () => null),
    Match.when({ tag: "admitted" }, ({ procedure }) =>
      Match.value(procedure.facts).pipe(
        Match.when({ kind: "d20TestDieMinimum" }, (facts) => facts.dieMinimum),
        Match.when({ kind: "acrobaticMovement" }, () => null),
        Match.when({ kind: "bonusActionDelegatedStandardActions" }, () => null),
        Match.exhaustive,
      ),
    ),
    Match.exhaustive,
  );
}

export function battleCreatureSpaceMovementPermissionSupportForUnit(
  unit: AuthoredUnitSource,
): BattleCreatureSpaceMovementPermissionSupport {
  return Match.value(admitAtomicSpeciesTraitProcedure(unit)).pipe(
    Match.when({ tag: "notBattleOwned" }, () => null),
    Match.when({ tag: "rejected" }, ({ issues }) =>
      issues[0].procedure === "creatureSpaceMovementPermission"
        ? ("unsupported" as const)
        : null,
    ),
    Match.when({ tag: "admitted" }, ({ procedure }) =>
      Match.value(procedure.facts).pipe(
        Match.when(
          { kind: "creatureSpaceMovementPermission" },
          (facts) => facts,
        ),
        Match.when({ kind: "d20TestNaturalOneReroll" }, () => null),
        Match.when({ kind: "hideActionObscurementPermission" }, () => null),
        Match.when({ kind: "sleepless" }, () => null),
        Match.exhaustive,
      ),
    ),
    Match.exhaustive,
  );
}

export function battleHideActionObscurementPermissionSupportForUnit(
  unit: AuthoredUnitSource,
): BattleHideActionObscurementPermissionSupport {
  return Match.value(admitAtomicSpeciesTraitProcedure(unit)).pipe(
    Match.when({ tag: "notBattleOwned" }, () => null),
    Match.when({ tag: "rejected" }, ({ issues }) =>
      issues[0].procedure === "hideActionObscurementPermission"
        ? ("unsupported" as const)
        : null,
    ),
    Match.when({ tag: "admitted" }, ({ procedure }) =>
      Match.value(procedure.facts).pipe(
        Match.when(
          { kind: "hideActionObscurementPermission" },
          (facts) => facts,
        ),
        Match.when({ kind: "creatureSpaceMovementPermission" }, () => null),
        Match.when({ kind: "d20TestNaturalOneReroll" }, () => null),
        Match.when({ kind: "sleepless" }, () => null),
        Match.exhaustive,
      ),
    ),
    Match.exhaustive,
  );
}

export function battleWeaponDamageDiceRollChoiceSupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponDamageDiceRollChoiceSupport {
  if (!hasWeaponDamageDiceRollChoiceMechanics(unit)) {
    return null;
  }
  const admission = weaponDamageDiceRollChoiceAdmissionForUnit(unit);
  return admission === null
    ? "unsupported"
    : {
        kind: WEAPON_DAMAGE_DICE_ROLL_CHOICE_SUPPORT_PROFILE,
        trigger: admission.trigger,
      };
}

export function battleAttackDamageDieFloorSupportForUnit(
  unit: AuthoredUnitSource,
): BattleAttackDamageDieFloorSupport {
  if (!hasAttackDamageDieFloorMechanics(unit)) {
    return null;
  }
  return attackDamageDieFloorProfileForUnit(unit) === null
    ? "unsupported"
    : "attackDamageDieFloor";
}

export function battleLightExtraAttackDamageAbilityModifierSupportForUnit(
  unit: AuthoredUnitSource,
): BattleLightExtraAttackDamageAbilityModifierSupport {
  if (!hasLightExtraAttackDamageAbilityModifierMechanics(unit)) {
    return null;
  }
  const damageAbilityModifier =
    lightExtraAttackDamageAbilityModifierProfileForUnit(unit);
  return damageAbilityModifier === null
    ? "unsupported"
    : {
        kind: LIGHT_EXTRA_ATTACK_DAMAGE_ABILITY_MODIFIER_SUPPORT_PROFILE,
        damageAbilityModifier,
      };
}

export function battleMartialArtsAttackProjectionSupportForUnit(
  unit: AuthoredUnitSource,
): BattleMartialArtsAttackProjectionSupport {
  if (!hasMartialArtsAttackProjectionMechanics(unit)) {
    return null;
  }
  return martialArtsAttackProjectionMechanicsForUnit(unit) === null
    ? "unsupported"
    : "martialArtsAttackProjection";
}

export function battleAttackActionAttackCountScalingSupportForUnit(
  unit: AuthoredUnitSource,
): BattleAttackActionAttackCountScalingSupport {
  if (!hasAttackActionAttackCountScalingMechanics(unit)) {
    return null;
  }
  const profile = attackActionAttackCountScalingProfileForUnit(unit);
  return profile === null
    ? "unsupported"
    : {
        kind: ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE,
        additionalAttacks: profile.additionalAttacks,
      };
}

export function battleZeroHitPointReplacementSupportForUnit(
  unit: AuthoredUnitSource,
): BattleZeroHitPointReplacementSupport {
  if (!hasZeroHitPointReplacementMechanics(unit)) {
    return null;
  }
  return zeroHitPointReplacementProfileForUnit(unit) === null
    ? "unsupported"
    : "zeroHitPointReplacement";
}

export function battleBonusActionDashTemporaryHitPointsSupportForUnit(
  unit: AuthoredUnitSource,
): BattleBonusActionDashTemporaryHitPointsSupport {
  if (!hasBonusActionDashTemporaryHitPointsMechanics(unit)) {
    return null;
  }
  const profile = bonusActionDashTemporaryHitPointsProfileForUnit(unit);
  return profile === null
    ? "unsupported"
    : {
        kind: BONUS_ACTION_DASH_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE,
        dashTemporaryHitPoints: profile.dashTemporaryHitPoints,
      };
}

export function battleD20TestFeatureDieSupportForUnit(
  unit: AuthoredUnitSource,
): BattleD20TestFeatureDieSupport {
  if (!hasD20TestFeatureDieMechanics(unit)) {
    return null;
  }
  const profile = d20TestFeatureDieProfileForUnit(unit);
  return profile === null
    ? "unsupported"
    : {
        kind: D20_TEST_FEATURE_DIE_SUPPORT_PROFILE,
        d20Test: profile.d20Test,
      };
}

export function battleFailedSavingThrowRerollSupportForUnit(
  unit: AuthoredUnitSource,
): BattleFailedSavingThrowRerollSupport {
  return Match.value(admitFailedSavingThrowRerollProcedure(unit)).pipe(
    Match.when({ tag: "notBattleOwned" }, () => null),
    Match.when({ tag: "rejected" }, () => "unsupported" as const),
    Match.when({ tag: "admitted" }, ({ procedure }) => procedure.facts),
    Match.exhaustive,
  );
}

export function battleSpellSlotHealingModifierSupportForUnit(
  unit: AuthoredUnitSource,
): BattleSpellSlotHealingModifierSupport {
  if (!hasSpellSlotHealingModifierMechanics(unit)) {
    return null;
  }
  const profile = spellSlotHealingModifierProfileForUnit(unit);
  return profile === null
    ? "unsupported"
    : {
        kind: SPELL_SLOT_HEALING_MODIFIER_SUPPORT_PROFILE,
        healingModifier: profile.healingModifier,
      };
}

export function battleMagicActionHealingPoolSupportForUnit(
  unit: AuthoredUnitSource,
): BattleMagicActionHealingPoolSupport {
  if (!hasMagicActionHealingPoolMechanics(unit)) {
    return null;
  }
  const profile = magicActionHealingPoolProfileForUnit(unit);
  return profile === null
    ? "unsupported"
    : {
        kind: MAGIC_ACTION_HEALING_POOL_SUPPORT_PROFILE,
        className: profile.className,
        healingPool: profile.healingPool,
      };
}

export function battleMagicActionAreaSaveDamageHealingSupportForUnit(
  unit: AuthoredUnitSource,
  classLevels?: readonly CharacterBattleClassLevel[],
): BattleMagicActionAreaSaveDamageHealingSupport {
  if (!hasMagicActionAreaSaveDamageHealingMechanics(unit)) {
    return null;
  }
  const profile = magicActionAreaSaveDamageHealingProfileForUnit(
    unit,
    classLevels,
  );
  return profile === null
    ? "unsupported"
    : {
        kind: MAGIC_ACTION_AREA_SAVE_DAMAGE_HEALING_SUPPORT_PROFILE,
        damageHealing: profile.damageHealing,
      };
}

export function battleEnemyZeroHitPointTemporaryHitPointsSupportForUnit(
  unit: AuthoredUnitSource,
): BattleEnemyZeroHitPointTemporaryHitPointsSupport {
  if (!hasEnemyZeroHitPointTemporaryHitPointsMechanics(unit)) {
    return null;
  }
  const profile = enemyZeroHitPointTemporaryHitPointsProfileForUnit(unit);
  return profile === null
    ? "unsupported"
    : {
        kind: ENEMY_ZERO_HIT_POINT_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE,
        className: profile.className,
        temporaryHitPoints: profile.temporaryHitPoints,
      };
}

export function battleRemarkableAthleteSupportForUnit(
  unit: AuthoredUnitSource,
): BattleRemarkableAthleteSupport {
  if (!hasClassFeatureMechanicsFamily(unit, "remarkable_athlete")) {
    return null;
  }
  const profile = remarkableAthleteProfileForUnit(unit);
  return profile === null
    ? "unsupported"
    : {
        kind: REMARKABLE_ATHLETE_SUPPORT_PROFILE,
        remarkableAthlete: profile.remarkableAthlete,
      };
}

export function battleOpenHandTechniqueSupportForUnit(
  unit: AuthoredUnitSource,
): BattleOpenHandTechniqueSupport {
  if (!hasClassFeatureMechanicsFamily(unit, "open_hand_technique")) {
    return null;
  }
  const profile = openHandTechniqueProfileForUnit(unit);
  return profile === null
    ? "unsupported"
    : {
        kind: OPEN_HAND_TECHNIQUE_SUPPORT_PROFILE,
        technique: profile.technique,
      };
}

export function battleStunningStrikeSupportForUnit(
  unit: AuthoredUnitSource,
): BattleStunningStrikeSupport {
  if (!isStunningStrikeUnit(unit)) {
    return null;
  }
  const profile = stunningStrikeProfileForAdmittedUnit(unit);
  return profile === null
    ? "unsupported"
    : {
        kind: STUNNING_STRIKE_SUPPORT_PROFILE,
        stunningStrike: profile.stunningStrike,
      };
}

export function battleCunningStrikeSupportForUnit(
  unit: AuthoredUnitSource,
): BattleCunningStrikeSupport {
  if (!isCunningStrikeUnit(unit)) {
    return null;
  }
  const profile = cunningStrikeProfileForAdmittedUnit(unit);
  return {
    kind: CUNNING_STRIKE_SUPPORT_PROFILE,
    cunningStrike: profile.cunningStrike,
  };
}

export function battleCunningStrikeOptionGrantSupportForUnit(
  unit: AuthoredUnitSource,
): BattleCunningStrikeOptionGrantSupport {
  if (!isCunningStrikeOptionGrantUnit(unit)) {
    return null;
  }
  const profile = cunningStrikeOptionGrantProfileForAdmittedUnit(unit);
  return {
    kind: CUNNING_STRIKE_OPTION_GRANT_SUPPORT_PROFILE,
    optionGrant: profile.optionGrant,
  };
}

export function battlePaladinSacredWeaponSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePaladinSacredWeaponSupport {
  if (!isPaladinSacredWeaponUnit(unit)) {
    return null;
  }
  const profile = paladinSacredWeaponProfileForAdmittedUnit(unit);
  return {
    kind: PALADIN_SACRED_WEAPON_SUPPORT_PROFILE,
    sacredWeapon: profile.sacredWeapon,
  };
}

export function battlePaladinDivineSenseSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePaladinDivineSenseSupport {
  if (!isPaladinDivineSenseUnit(unit)) {
    return null;
  }
  return {
    kind: PALADIN_DIVINE_SENSE_SUPPORT_PROFILE,
    divineSense: paladinDivineSenseProfileForAdmittedUnit(unit).divineSense,
  };
}

export function battleHuntersPreySupportForUnit(
  unit: BattleUnitSupportSource,
  selectedOption?: BattleUnitSupportProfileSelectedOption,
): BattleHuntersPreySupport {
  return battleHuntersPreySupportForAdmission(
    huntersPreyAdmissionForUnit(unit),
    selectedOption,
  );
}

function battleHuntersPreySupportForAdmission(
  admission: HuntersPreyAdmission,
  selectedOption?: BattleUnitSupportProfileSelectedOption,
): BattleHuntersPreySupport {
  if (admission.tag === "unsupported") return "unsupported";
  return battleHuntersPreySupportForSupportedAdmission(
    admission,
    selectedOption,
  );
}

function battleHuntersPreySupportForSupportedAdmission(
  admission: SupportedHuntersPreyAdmission,
  selectedOption?: BattleUnitSupportProfileSelectedOption,
): BattleHuntersPreySupportProfile | null {
  if (admission.tag === "notHuntersPrey") return null;
  return selectedOption?.kind !== "huntersPrey"
    ? null
    : selectedHuntersPreySupportProfile(admission.profile, selectedOption);
}

function selectedHuntersPreySupportProfile(
  admitted: HuntersPreyAdmittedMechanicsProfile,
  selectedOption: Extract<
    BattleUnitSupportProfileSelectedOption,
    { readonly kind: "huntersPrey" }
  >,
): BattleHuntersPreySupportProfile {
  return {
    kind: HUNTERS_PREY_SUPPORT_PROFILE,
    huntersPrey: Match.value(selectedOption.selection).pipe(
      Match.when(
        "woundedTargetWeaponDamage",
        () => admitted.woundedTargetWeaponDamage,
      ),
      Match.when(
        "nearbyDifferentTargetSameWeaponAttack",
        () => admitted.nearbyDifferentTargetSameWeaponAttack,
      ),
      Match.exhaustive,
    ),
  };
}

function huntersPreyAdmissionForUnit(
  unit: BattleUnitSupportSource,
): HuntersPreyAdmission {
  if (
    isClassicNonSrdMechanicsUnit(unit) ||
    !hasClassFeatureMechanicsFamily(unit, "hunters_prey")
  ) {
    return { tag: "notHuntersPrey", unit };
  }
  const profile = huntersPreyAdmittedMechanicsProfileForUnit(unit);
  return profile === null
    ? { tag: "unsupported", unit }
    : { tag: "admitted", unit, profile };
}

export function battleRogueSteadyAimSupportForUnit(
  unit: AuthoredUnitSource,
): BattleRogueSteadyAimSupport {
  if (!isRogueSteadyAimUnit(unit)) {
    return null;
  }
  const profile = rogueSteadyAimProfileForAdmittedUnit(unit);
  return {
    kind: ROGUE_STEADY_AIM_SUPPORT_PROFILE,
    steadyAim: profile.steadyAim,
  };
}

export function battlePotentCantripSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePotentCantripSupport {
  if (!isPotentCantripUnit(unit)) {
    return null;
  }
  const profile = potentCantripProfileForAdmittedUnit(unit);
  return profile === null
    ? "unsupported"
    : {
        kind: POTENT_CANTRIP_SUPPORT_PROFILE,
        potentCantrip: profile.potentCantrip,
      };
}

function battleClassCantripDamageModifierSupportForUnit(
  unit: AuthoredUnitSource,
): BattleClassCantripDamageModifierSupportProfile | null {
  const profile = classCantripDamageModifierProfileForUnit(unit);
  return profile === null
    ? null
    : {
        kind: CLASS_CANTRIP_DAMAGE_MODIFIER_SUPPORT_PROFILE,
        classCantripDamageModifier: profile.classCantripDamageModifier,
      };
}

function hasClassFeatureMechanicsFamily(
  unit: AuthoredUnitSource,
  family: string,
): boolean {
  return unit.kind === "class_feature" && unit.mechanics.family === family;
}

function hasPassiveArmorClassBonusMechanics(unit: AuthoredUnitSource): boolean {
  if (unit.kind !== "feat" || unit.mechanics.family !== "passive") {
    return false;
  }
  const [effect] = unit.mechanics.grants;
  return (
    effect?.kind === "modify_ac" ||
    unit.mechanics.condition?.kind === "wearing_armor"
  );
}

function hasPassiveRangedAttackRollBonusMechanics(
  unit: AuthoredUnitSource,
): boolean {
  if (unit.kind !== "feat" || unit.mechanics.family !== "passive") {
    return false;
  }
  const [effect] = unit.mechanics.grants;
  return (
    effect?.kind === "modify_roll_numeric" &&
    (sameStringSet(effect.on, ["attack_roll"]) ||
      effect.weaponFilter !== undefined)
  );
}

function hasInitiativeProficiencyAndSwapMechanics(
  unit: AuthoredUnitSource,
): boolean {
  if (unit.kind !== "feat" || unit.mechanics.family !== "passive") {
    return false;
  }
  return (
    unit.mechanics.grants.some(
      (effect) =>
        effect.kind === "modify_roll_numeric" &&
        sameStringSet(effect.on, ["initiative"]),
    ) &&
    unit.mechanics.grants.some((effect) => effect.kind === "initiative_swap")
  );
}

function hasAttackRollMissToHitReplacementMechanics(
  unit: AuthoredUnitSource,
): boolean {
  return (
    unit.kind === "feat" &&
    unit.mechanics.family === "triggered_replacement" &&
    unit.mechanics.trigger.kind === "attack_outcome"
  );
}

function hasAttackActionAreaSaveDamageReplacementMechanics(
  unit: AuthoredUnitSource,
): boolean {
  return (
    unit.kind === "species_trait" &&
    unit.mechanics.family === "activation" &&
    unit.mechanics.activationCost.kind === "replace_attack"
  );
}

function hasPassiveSavingThrowRollModeMechanics(
  unit: AuthoredUnitSource,
): boolean {
  if (
    (unit.kind !== "class_feature" && unit.kind !== "species_trait") ||
    unit.mechanics.family !== "passive"
  ) {
    return false;
  }
  return unit.mechanics.grants.some(
    (effect) =>
      effect.kind === "modify_roll_advantage" &&
      sameStringSet(effect.on, ["saving_throw"]),
  );
}

function hasPassiveAbilityCheckRollModeMechanics(
  unit: AuthoredUnitSource,
): boolean {
  if (unit.kind !== "species_trait" || unit.mechanics.family !== "passive") {
    return false;
  }
  return unit.mechanics.grants.some(
    (effect) =>
      effect.kind === "modify_roll_advantage" &&
      sameStringSet(effect.on, ["ability_check"]),
  );
}

function hasPassiveDamageResistanceMechanics(
  input: PassiveDamageResistanceInput,
): boolean {
  const grants = unitPassiveGrants(input);
  return (grants ?? []).some(
    (effect) =>
      effect.kind === "grant_resistance" &&
      passiveResistanceDamageTypeIsClaimed(
        effect.damageType,
        input.restChoices ?? {},
      ),
  );
}

function hasPassiveSpeedBonusMechanics(unit: AuthoredUnitSource): boolean {
  if (unit.kind !== "class_feature" || unit.mechanics.family !== "passive") {
    return false;
  }
  const [effect] = unit.mechanics.grants;
  return (
    effect?.kind === "modify_speed" ||
    unit.mechanics.condition?.kind === "not_wearing_armor"
  );
}

function hasPassiveSpeedKindGrantsMechanics(unit: AuthoredUnitSource): boolean {
  if (unit.kind !== "class_feature") {
    return false;
  }
  if (unit.mechanics.family === "passive") {
    return unit.mechanics.grants.some(
      (effect) => effect.kind === "grant_speed",
    );
  }
  if (unit.mechanics.family !== "composite") {
    return false;
  }
  return unit.mechanics.parts.some(
    (part) =>
      part.family === "passive" &&
      part.grants.some((effect) => effect.kind === "grant_speed"),
  );
}

function hasWeaponDamageDiceRollChoiceMechanics(
  unit: AuthoredUnitSource,
): boolean {
  return (
    unit.kind === "feat" &&
    unit.mechanics.family === "on_hit_trigger" &&
    unit.mechanics.effect.kind === "reroll_weapon_damage_dice"
  );
}

function hasAttackDamageDieFloorMechanics(unit: AuthoredUnitSource): boolean {
  return unit.kind === "feat" && unit.mechanics.family === "damage_die_floor";
}

function hasLightExtraAttackDamageAbilityModifierMechanics(
  unit: AuthoredUnitSource,
): boolean {
  return (
    unit.kind === "feat" &&
    unit.mechanics.family === "light_extra_attack_damage_ability_modifier"
  );
}

function hasMartialArtsAttackProjectionMechanics(
  unit: AuthoredUnitSource,
): boolean {
  return (
    unit.kind === "class_feature" &&
    unit.className === "monk" &&
    unit.mechanics.family === "passive" &&
    unit.mechanics.grants.some(
      (effect) =>
        effect.kind === "replace_damage_die" ||
        effect.kind === "substitute_ability_for_rolls",
    )
  );
}

function hasAttackActionAttackCountScalingMechanics(
  unit: AuthoredUnitSource,
): boolean {
  if (unit.kind !== "class_feature" || unit.mechanics.family !== "passive") {
    return false;
  }
  return unit.mechanics.grants.some(
    (effect) => effect.kind === "scale_attack_count",
  );
}

function hasZeroHitPointReplacementMechanics(
  unit: AuthoredUnitSource,
): boolean {
  return (
    unit.kind === "species_trait" &&
    unit.mechanics.family === "triggered_replacement"
  );
}

function hasBonusActionDashTemporaryHitPointsMechanics(
  unit: AuthoredUnitSource,
): boolean {
  if (unit.kind !== "species_trait" || unit.mechanics.family !== "activation") {
    return false;
  }
  const mechanics = unit.mechanics;
  const [phase] = mechanics.phases;
  if (phase?.kind !== "direct" || phase.attachment.kind !== "self") {
    return false;
  }
  return (
    (mechanics.activationCost.kind === "standard_action" ||
      mechanics.activationCost.kind === "bonus_action") &&
    mechanics.activationCost.action === "dash" &&
    (phase.effects ?? []).some((effect) => effect.kind === "grant_temp_hp")
  );
}

function hasD20TestFeatureDieMechanics(unit: AuthoredUnitSource): boolean {
  return (
    unit.kind === "class_feature" &&
    (unit.mechanics.family === "d20_test_feature_die" ||
      unit.mechanics.family === "failed_ability_check_resource_boost")
  );
}

function hasSpellSlotHealingModifierMechanics(
  unit: AuthoredUnitSource,
): boolean {
  return (
    unit.kind === "class_feature" &&
    unit.mechanics.family === "spell_slot_healing_modifier"
  );
}

function hasMagicActionHealingPoolMechanics(unit: AuthoredUnitSource): boolean {
  return (
    unit.kind === "class_feature" &&
    unit.mechanics.family === "magic_action_healing_pool"
  );
}

function hasMagicActionAreaSaveDamageHealingMechanics(
  unit: AuthoredUnitSource,
): boolean {
  return (
    unit.kind === "class_feature" &&
    unit.mechanics.family === "magic_action_area_save_damage_healing"
  );
}

function hasMagicActionSaveGatedConditionMechanics(
  unit: AuthoredUnitSource,
): boolean {
  return (
    unit.kind === "class_feature" &&
    unit.mechanics.family === "magic_action_save_gated_condition"
  );
}

function hasEnemyZeroHitPointTemporaryHitPointsMechanics(
  unit: AuthoredUnitSource,
): boolean {
  return (
    unit.kind === "class_feature" &&
    unit.mechanics.family === "enemy_zero_hit_point_temporary_hit_points"
  );
}

export function zeroHitPointReplacementProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "zeroHitPointReplacement" }
> | null {
  const profile = zeroHitPointReplacementUnitProfile(unit);
  if (profile === null) return null;
  return {
    kind: "zeroHitPointReplacement",
    unit: profile.unit,
    optional: profile.optional,
    trigger: profile.trigger,
    replacementHp: profile.replacementHp,
    resetCadence: profile.resetCadence,
  };
}

export function bonusActionDashTemporaryHitPointsProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "bonusActionDashTemporaryHitPoints" }
> | null {
  if (unit.kind !== "species_trait" || unit.mechanics.family !== "activation") {
    return null;
  }
  const mechanics = unit.mechanics;
  const [phase, ...extraPhases] = mechanics.phases;
  if (
    mechanics.activationCost.kind !== "bonus_action" ||
    mechanics.activationCost.action !== "dash" ||
    mechanics.resource?.kind !== "use_count" ||
    mechanics.resource.cap.kind !== "proficiency_bonus" ||
    mechanics.resetCadence?.kind !== "short_or_long_rest" ||
    phase?.kind !== "direct" ||
    phase.attachment.kind !== "self" ||
    extraPhases.length > 0
  ) {
    return null;
  }
  const [effect, ...extraEffects] = phase.effects ?? [];
  if (
    effect?.kind !== "grant_temp_hp" ||
    effect.amount.kind !== "proficiency_bonus" ||
    extraEffects.length > 0
  ) {
    return null;
  }
  return {
    kind: "bonusActionDashTemporaryHitPoints",
    unit,
    dashTemporaryHitPoints: {
      activationCost: { kind: "bonusAction", action: "dash" },
      temporaryHitPoints: { amount: { kind: "proficiencyBonus" } },
      resource: {
        cap: { kind: "proficiencyBonus" },
        resetCadence: "shortOrLongRest",
      },
    },
  };
}

export function d20TestFeatureDieProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "d20TestFeatureDie" }
> | null {
  if (unit.kind !== "class_feature") return null;
  const mechanics = unit.mechanics;
  const d20Test =
    mechanics.family === "failed_ability_check_resource_boost"
      ? failedAbilityCheckResourceBoostProfile(mechanics)
      : mechanics.family === "d20_test_feature_die"
        ? d20TestFeatureDieFamilyProfile(unit.id, mechanics)
        : null;
  return d20Test === null ? null : { kind: "d20TestFeatureDie", unit, d20Test };
}

/** The general D20 Test feature die shape, when Battle supports its die and its spend. */
function d20TestFeatureDieFamilyProfile(
  unitId: AuthoredUnitSource["id"],
  mechanics: D20TestFeatureDieMechanics,
): D20TestFeatureDieProfile | null {
  const spends = d20TestFeatureDieSpendsForUnit(unitId, mechanics);
  if (
    mechanics.bonus.kind !== "dice" ||
    mechanics.bonus.expr.dice !== 1 ||
    mechanics.bonus.expr.dieSize !== 10 ||
    spends === null
  ) {
    return null;
  }
  const [firstTest, ...otherTests] = mechanics.trigger.tests;
  return {
    offeredOn: d20TestFeatureDieOfferWindow(mechanics.trigger.kind),
    tests: [
      d20TestFeatureDieTest(firstTest),
      ...otherTests.map(d20TestFeatureDieTest),
    ],
    bonus: { dice: 1, dieSize: 10 },
    spends,
    refundSpendOnStillFailed: mechanics.refundSpendOnStillFailed,
  };
}

/**
 * The published shape of a die added to a failed ability check (Tactical
 * Mind) as a D20 Test feature die: offered only on a failed ability check,
 * paid with the linked feature's use and refunded when the check still fails.
 */
function failedAbilityCheckResourceBoostProfile(
  mechanics: Extract<
    Extract<
      AuthoredUnitSource,
      { readonly kind: "class_feature" }
    >["mechanics"],
    { readonly family: "failed_ability_check_resource_boost" }
  >,
): D20TestFeatureDieProfile | null {
  if (
    mechanics.trigger.kind !== "failed_ability_check" ||
    mechanics.bonus.kind !== "dice" ||
    mechanics.bonus.expr.dice !== 1 ||
    mechanics.bonus.expr.dieSize !== 10 ||
    mechanics.refundSpendOnStillFailed !== true
  ) {
    return null;
  }
  return {
    offeredOn: "failedD20Test",
    tests: ["abilityCheck"],
    bonus: { dice: 1, dieSize: 10 },
    spends: { resourceUnitId: mechanics.spends.resourceUnitId },
    refundSpendOnStillFailed: true,
  };
}

type D20TestFeatureDieMechanics = Extract<
  Extract<AuthoredUnitSource, { readonly kind: "class_feature" }>["mechanics"],
  { readonly family: "d20_test_feature_die" }
>;

function d20TestFeatureDieOfferWindow(
  kind: D20TestFeatureDieMechanics["trigger"]["kind"],
): D20TestAddedDieOfferWindow {
  return Match.value(kind).pipe(
    Match.when("failed_d20_test", () => "failedD20Test" as const),
    Match.when("d20_test", () => "anyD20Test" as const),
    Match.exhaustive,
  );
}

function d20TestFeatureDieTest(
  test: D20TestFeatureDieMechanics["trigger"]["tests"][number],
): D20TestFeatureDieTest {
  return Match.value(test).pipe(
    Match.when("ability_check", () => "abilityCheck" as const),
    Match.when("saving_throw", () => "savingThrow" as const),
    Match.exhaustive,
  );
}

/**
 * The Unit whose resource pays for the die: the linked feature's, or the
 * feature's own when its own uses are a resource Battle supports.
 */
function d20TestFeatureDieSpendsForUnit(
  unitId: AuthoredUnitSource["id"],
  mechanics: D20TestFeatureDieMechanics,
): D20TestFeatureDieProfile["spends"] | null {
  return Match.value(mechanics.spends).pipe(
    Match.discriminatorsExhaustive("kind")({
      linked_resource_use: ({ resourceUnitId }) => ({ resourceUnitId }),
      own_use: () =>
        d20TestFeatureDieOwnUse(mechanics) ? { resourceUnitId: unitId } : null,
    }),
  );
}

/** The feature's own uses, when Battle supports them as its resource. */
export function d20TestFeatureDieOwnUseResource(
  unit: AuthoredUnitSource,
):
  | Extract<
      D20TestFeatureDieMechanics["spends"],
      { readonly kind: "own_use" }
    >["resource"]
  | null {
  return unit.kind === "class_feature"
    ? (d20TestFeatureDieOwnUse(unit.mechanics)?.resource ?? null)
    : null;
}

export function failedSavingThrowRerollProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "failedSavingThrowReroll" }
> | null {
  return Match.value(admitFailedSavingThrowRerollProcedure(unit)).pipe(
    Match.when({ tag: "notBattleOwned" }, () => null),
    Match.when({ tag: "rejected" }, () => null),
    Match.when({ tag: "admitted" }, ({ procedure }) => ({
      ...procedure.facts,
      unit,
    })),
    Match.exhaustive,
  );
}

function spellSlotHealingFeatureProfileForUnit(unit: AuthoredUnitSource) {
  return (
    spellSlotHealingModifierProfileForUnit(unit) ??
    spellSlotHealingCasterRecoveryProfileForUnit(unit)
  );
}

function spellSlotHealingCasterRecoveryProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "spellSlotHealingCasterRecovery" }
> | null {
  return unit.kind === "class_feature" &&
    unit.mechanics.family === "spell_slot_healing_caster_recovery"
    ? {
        kind: SPELL_SLOT_HEALING_CASTER_RECOVERY_SUPPORT_PROFILE,
        unit,
        flatHealing: unit.mechanics.amount.flat,
      }
    : null;
}

export function spellSlotHealingModifierProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "spellSlotHealingModifier" }
> | null {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "spell_slot_healing_modifier"
  ) {
    return null;
  }
  const mechanics = unit.mechanics;
  if (
    mechanics.trigger.kind !== "caster_spell_slot_restores_hit_points" ||
    mechanics.trigger.timing !== "turn_spell_is_cast" ||
    mechanics.appliesTo !== "each_creature_healed_by_spell" ||
    mechanics.bonus.kind !== "flat_plus_spell_slot_level" ||
    mechanics.bonus.flat !== 2
  ) {
    return null;
  }
  return {
    kind: "spellSlotHealingModifier",
    unit,
    healingModifier: {
      trigger: {
        kind: "casterSpellSlotRestoresHitPoints",
        timing: "turnSpellIsCast",
      },
      appliesTo: "eachCreatureHealedBySpell",
      bonus: { kind: "flatPlusSpellSlotLevel", flat: 2 },
    },
  };
}

export function magicActionHealingPoolProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "magicActionHealingPool" }
> | null {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "magic_action_healing_pool"
  ) {
    return null;
  }
  const mechanics = unit.mechanics;
  if (
    mechanics.activationCost.kind !== "standard_action" ||
    mechanics.activationCost.action !== "magic" ||
    // authored-id-dispatch-allow: battle-runtime-unit-feature-support-profile-boundary
    mechanics.spends.resourceUnitId !==
      CLERIC_CHANNEL_DIVINITY_RESOURCE_UNIT_ID ||
    mechanics.spends.amount !== 1 ||
    mechanics.range.kind !== "point" ||
    mechanics.range.feet !== 30 ||
    mechanics.targetSelection.mode !== "any_number" ||
    !sameStringSet(mechanics.targetSelection.targetKinds, ["creature"]) ||
    !sameStringSet(mechanics.targetSelection.stateFilter, ["bloodied"]) ||
    mechanics.targetSelection.includesSelf !== true ||
    mechanics.pool.kind !== "class_level_multiplier" ||
    mechanics.pool.multiplier !== 5 ||
    mechanics.perTargetCap !== "half_hit_point_maximum"
  ) {
    return null;
  }
  return {
    kind: "magicActionHealingPool",
    unit,
    className: unit.className,
    healingPool: {
      activationCost: { kind: "standardAction", action: "magic" },
      spends: {
        resourceUnitId: mechanics.spends.resourceUnitId,
        amount: 1,
      },
      rangeFeet: movementFeet(30),
      targetSelection: {
        mode: "anyNumber",
        targetKinds: ["creature"],
        stateFilter: ["bloodied"],
        includesSelf: true,
      },
      pool: { kind: "classLevelMultiplier", multiplier: 5 },
      perTargetCap: "halfHitPointMaximum",
    },
  };
}

export function magicActionAreaSaveDamageHealingProfileForUnit(
  unit: AuthoredUnitSource,
  classLevels?: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "magicActionAreaSaveDamageHealing" }
> | null {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "magic_action_area_save_damage_healing"
  ) {
    return null;
  }
  const mechanics = unit.mechanics;
  if (
    mechanics.activationCost.kind !== "standard_action" ||
    mechanics.activationCost.action !== "magic" ||
    // authored-id-dispatch-allow: battle-runtime-unit-feature-support-profile-boundary
    mechanics.spends.resourceUnitId !== DRUID_WILD_SHAPE_RESOURCE_UNIT_ID ||
    mechanics.spends.amount !== 1 ||
    mechanics.area.origin.kind !== "point_within_range" ||
    mechanics.area.origin.rangeFeet !== 60 ||
    mechanics.area.shape.kind !== "sphere" ||
    mechanics.area.shape.radiusFeet !== 10 ||
    mechanics.save.ability !== "con" ||
    mechanics.save.dc.kind !== "class_spellcasting_spell_save_dc" ||
    mechanics.damage.targetSelection.mode !==
      "creatures_of_your_choice_in_area" ||
    !landsAidScalingAmountMatches(mechanics.damage.amount) ||
    mechanics.damage.damageType !== "necrotic" ||
    mechanics.damage.onSuccess !== "half_damage" ||
    mechanics.healing.targetSelection.mode !==
      "one_creature_of_your_choice_in_area" ||
    !landsAidScalingAmountMatches(mechanics.healing.amount)
  ) {
    return null;
  }
  const druidLevel =
    classLevels === undefined
      ? classLevel(unit.acquiredAtLevel)
      : findCharacterClassLevel(classLevels, unit.className);
  if (druidLevel === undefined) {
    return null;
  }
  if (druidLevel < unit.acquiredAtLevel) {
    return null;
  }
  const amount = landsAidFixedAmountProfile(druidLevel);
  return {
    kind: "magicActionAreaSaveDamageHealing",
    unit,
    damageHealing: {
      activationCost: { kind: "standardAction", action: "magic" },
      spends: {
        resourceUnitId: mechanics.spends.resourceUnitId,
        amount: 1,
      },
      area: {
        origin: { kind: "pointWithinRange", rangeFeet: movementFeet(60) },
        shape: { kind: "sphere", radiusFeet: movementFeet(10) },
      },
      save: {
        ability: "con",
        dc: {
          kind: "classSpellcastingSpellSaveDc",
          className: unit.className,
        },
      },
      damage: {
        targetSelection: "creaturesOfYourChoiceInArea",
        amount,
        damageType: "necrotic",
        onSuccess: "halfDamage",
      },
      healing: {
        targetSelection: "oneCreatureOfYourChoiceInArea",
        amount,
      },
    },
  };
}

export function magicActionSaveGatedConditionProfileForUnit(
  unit: AuthoredUnitSource,
  classLevels?: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "magicActionSaveGatedCondition" }
> | null {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "magic_action_save_gated_condition"
  ) {
    return null;
  }
  const mechanics = unit.mechanics;
  const targetSelection = magicActionSaveGatedConditionTargetSelection(
    mechanics.targetSelection,
  );
  const onFail = magicActionSaveGatedConditionFailure(mechanics.onFail);
  if (
    mechanics.spends.amount !== 1 ||
    mechanics.save.ability !== "wis" ||
    targetSelection === null ||
    onFail === null
  ) {
    return null;
  }
  const featureClassLevel =
    classLevels === undefined
      ? classLevel(unit.acquiredAtLevel)
      : findCharacterClassLevel(classLevels, unit.className);
  if (
    featureClassLevel === undefined ||
    featureClassLevel < unit.acquiredAtLevel
  ) {
    return null;
  }
  return {
    kind: "magicActionSaveGatedCondition",
    unit,
    condition: {
      activationCost: { kind: "standardAction", action: "magic" },
      spends: {
        resourceUnitId: mechanics.spends.resourceUnitId,
        amount: 1,
      },
      targetSelection,
      save: {
        ability: "wis",
        dc: {
          kind: "classSpellcastingSpellSaveDc",
          className: unit.className,
        },
      },
      onFail,
    },
  };
}

function magicActionSaveGatedConditionTargetSelection(
  selection: MagicActionSaveGatedConditionMechanics["targetSelection"],
): MagicActionSaveGatedConditionTargetSelection | null {
  return Match.value(selection).pipe(
    Match.discriminatorsExhaustive("kind")({
      visible_creatures_within_range: (visible) =>
        visible.rangeFeet === 60 &&
        visible.count.ability === "cha" &&
        visible.count.minimum === 1
          ? {
              kind: "visibleCreaturesWithinRange" as const,
              rangeFeet: movementFeet(60),
              count: {
                kind: "abilityModifier" as const,
                ability: "cha" as const,
                minimum: 1 as const,
              },
            }
          : null,
      chosen_creatures_of_type_within_range: (chosen) => ({
        kind: "chosenCreaturesOfTypeWithinRange" as const,
        rangeFeet: movementFeet(chosen.rangeFeet),
        creatureTypes: chosen.creatureTypes,
      }),
    }),
  );
}

function magicActionSaveGatedConditionFailure(
  onFail: MagicActionSaveGatedConditionMechanics["onFail"],
): MagicActionSaveGatedConditionFailure | null {
  const durationTicks = elapsedTimeTicksFromTimeSpanDuration({
    unit: onFail.duration.unit,
    amount: onFail.duration.amount,
  });
  if (Result.isFailure(durationTicks)) return null;
  return Match.value(onFail.turnBehavior).pipe(
    Match.discriminatorsExhaustive("kind")({
      choose_only_one: (behavior) =>
        sameStringSet(onFail.conditions, ["frightened"]) &&
        sameStringSet(onFail.duration.endsOn, ["target_takes_any_damage"]) &&
        sameStringSet(behavior.options, ["move", "action", "bonus_action"])
          ? {
              kind: "frightenedOneOfMoveActionOrBonusAction" as const,
              durationTicks: durationTicks.success,
              conditions: ["frightened"] as const,
            }
          : null,
      move_away_from_source: () =>
        sameStringSet(onFail.conditions, ["frightened", "incapacitated"]) &&
        sameStringSet(
          onFail.duration.endsOn,
          MAGIC_ACTION_SAVE_GATED_CONDITION_EARLY_ENDS,
        )
          ? {
              kind: "frightenedIncapacitatedMovingAway" as const,
              durationTicks: durationTicks.success,
              conditions: ["frightened", "incapacitated"] as const,
            }
          : null,
    }),
  );
}

export function battleMagicActionSaveGatedConditionSupportForUnit(
  unit: AuthoredUnitSource,
  classLevels?: readonly CharacterBattleClassLevel[],
): BattleMagicActionSaveGatedConditionSupport {
  const profile = magicActionSaveGatedConditionProfileForUnit(
    unit,
    classLevels,
  );
  if (profile !== null) {
    return {
      kind: MAGIC_ACTION_SAVE_GATED_CONDITION_SUPPORT_PROFILE,
      condition: profile.condition,
    };
  }
  return hasMagicActionSaveGatedConditionMechanics(unit) ? "unsupported" : null;
}

export function enemyZeroHitPointTemporaryHitPointsProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "enemyZeroHitPointTemporaryHitPoints" }
> | null {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "enemy_zero_hit_point_temporary_hit_points"
  ) {
    return null;
  }
  const mechanics = unit.mechanics;
  if (
    mechanics.trigger.kind !== "enemy_reduced_to_zero_hit_points" ||
    mechanics.trigger.bySelf !== true ||
    mechanics.trigger.byOtherWithinFeet !== 10 ||
    mechanics.amount.kind !== "ability_modifier_plus_class_level" ||
    mechanics.amount.ability !== "cha" ||
    mechanics.amount.minimum !== 1
  ) {
    return null;
  }
  return {
    kind: "enemyZeroHitPointTemporaryHitPoints",
    unit,
    className: unit.className,
    temporaryHitPoints: {
      trigger: {
        kind: "enemyReducedToZeroHitPoints",
        bySelf: true,
        byOtherWithinFeet: movementFeet(10),
      },
      amount: {
        kind: "abilityModifierPlusClassLevel",
        ability: "cha",
        minimum: 1,
      },
    },
  };
}

function landsAidFixedAmountProfile(
  druidLevel: ClassLevel,
): FixedD6AmountProfile {
  return {
    kind: "fixed",
    expr: { dice: landsAidDiceAtDruidLevel(druidLevel), dieSize: 6 },
  };
}

function landsAidScalingAmountMatches(amount: DiceAmount): boolean {
  return (
    amount.kind === "threshold_tiers" &&
    amount.axis === "class" &&
    amount.base.dice === 2 &&
    amount.base.dieSize === 6 &&
    amount.base.flat === undefined &&
    amount.base.spellcastingMod === undefined &&
    amount.base.abilityModifier === undefined &&
    sameDiceExprDeltaTiers(amount.tiers, [
      { atLevel: 10, override: { dice: 3 } },
      { atLevel: 14, override: { dice: 4 } },
    ])
  );
}

function landsAidDiceAtDruidLevel(druidLevel: ClassLevel): 2 | 3 | 4 {
  if (Number(druidLevel) >= 14) return 4;
  if (Number(druidLevel) >= 10) return 3;
  return 2;
}

function sameDiceExprDeltaTiers(
  actual: readonly {
    readonly atLevel: number;
    readonly override: Partial<DiceExpr>;
  }[],
  expected: readonly {
    readonly atLevel: number;
    readonly override: Partial<DiceExpr>;
  }[],
): boolean {
  return (
    actual.length === expected.length &&
    actual.every((tier, index) => {
      const expectedTier = expected[index];
      return (
        expectedTier !== undefined &&
        tier.atLevel === expectedTier.atLevel &&
        sameDiceExprDelta(tier.override, expectedTier.override)
      );
    })
  );
}

function sameDiceExprDelta(
  actual: Partial<DiceExpr>,
  expected: Partial<DiceExpr>,
): boolean {
  return (
    actual.dice === expected.dice &&
    actual.dieSize === expected.dieSize &&
    actual.flat === expected.flat &&
    actual.spellcastingMod === expected.spellcastingMod &&
    actual.abilityModifier === expected.abilityModifier
  );
}

export function attackActionAttackCountScalingProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "attackActionAttackCountScaling" }
> | null {
  if (unit.kind !== "class_feature" || unit.mechanics.family !== "passive") {
    return null;
  }
  const [effect, ...extraEffects] = unit.mechanics.grants;
  if (
    effect?.kind !== "scale_attack_count" ||
    !isBattleAttackActionAdditionalAttacks(effect.additional) ||
    extraEffects.length > 0 ||
    unit.mechanics.condition !== undefined ||
    unit.mechanics.operations !== undefined ||
    unit.mechanics.suppressedBy !== undefined
  ) {
    return null;
  }
  return {
    kind: "attackActionAttackCountScaling",
    unit,
    additionalAttacks: effect.additional,
  };
}

function isBattleAttackActionAdditionalAttacks(
  additionalAttacks: number,
): additionalAttacks is BattleAttackActionAdditionalAttacks {
  return BATTLE_ATTACK_ACTION_ADDITIONAL_ATTACKS.some(
    (supported) => supported === additionalAttacks,
  );
}

export function passiveRangedAttackRollBonusProfileForUnit(
  unit: AuthoredUnitSource,
): PassiveRangedAttackRollBonusProfile | null {
  if (unit.kind !== "feat" || unit.mechanics.family !== "passive") {
    return null;
  }
  const [effect, ...extraEffects] = unit.mechanics.grants;
  if (
    effect?.kind !== "modify_roll_numeric" ||
    extraEffects.length > 0 ||
    !sameStringSet(effect.on, ["attack_roll"]) ||
    effect.weaponFilter?.kind !== "weapon_category" ||
    effect.weaponFilter.category !== "ranged"
  ) {
    return null;
  }
  const bonus = fixedDiceDeltaValue(effect.delta);
  return bonus === 2
    ? {
        bonus: 2,
        weaponFilter: {
          kind: "weaponCategory",
          category: "ranged",
        },
      }
    : null;
}

export function initiativeProficiencyAndSwapProfileForUnit(
  unit: AuthoredUnitSource,
): InitiativeProficiencyAndSwapProfile | null {
  if (unit.kind !== "feat" || unit.mechanics.family !== "passive") {
    return null;
  }
  const mechanics = unit.mechanics;
  if (
    mechanics.condition !== undefined ||
    mechanics.suppressedBy !== undefined ||
    mechanics.operations !== undefined
  ) {
    return null;
  }
  const [left, right, ...extraEffects] = mechanics.grants;
  if (left === undefined || right === undefined || extraEffects.length > 0) {
    return null;
  }
  const initiativeBonus =
    left.kind === "modify_roll_numeric"
      ? left
      : right.kind === "modify_roll_numeric"
        ? right
        : null;
  const swap =
    left.kind === "initiative_swap"
      ? left
      : right.kind === "initiative_swap"
        ? right
        : null;

  if (
    initiativeBonus === null ||
    swap === null ||
    !sameStringSet(initiativeBonus.on, ["initiative"]) ||
    initiativeBonus.delta.kind !== "proficiency_bonus" ||
    initiativeBonus.delta.sign !== "+" ||
    initiativeBonus.weaponFilter !== undefined ||
    initiativeBonus.abilityFilter !== undefined ||
    initiativeBonus.skillFilter !== undefined ||
    initiativeBonus.count !== undefined ||
    swap.timing !== "immediately_after_initiative_roll" ||
    swap.ally !== "willing_ally_same_combat" ||
    swap.prohibitedByCondition !== "incapacitated"
  ) {
    return null;
  }
  return {
    initiativeRollBonus: {
      amount: { kind: "proficiencyBonus" },
    },
    swap: {
      timing: "immediatelyAfterInitiativeRoll",
      ally: "willingAllySameCombat",
      prohibitedByCondition: "incapacitated",
    },
  };
}

export function attackRollMissToHitReplacementProfileForUnit(
  unit: AuthoredUnitSource,
): AttackRollMissToHitReplacementProfile | null {
  if (
    unit.kind !== "feat" ||
    unit.mechanics.family !== "triggered_replacement"
  ) {
    return null;
  }
  const mechanics = unit.mechanics;
  if (
    mechanics.trigger.kind !== "attack_outcome" ||
    !attackOutcomeTriggerFiresForEveryAttack(
      attackOutcomeTriggerForAuthoredTrigger(mechanics.trigger),
      "attackMissed",
    ) ||
    mechanics.effect.kind !== "replace_miss_with_hit" ||
    mechanics.optional !== true ||
    mechanics.resetCadence.kind !== "start_of_next_turn"
  ) {
    return null;
  }
  return {
    optional: true,
    trigger: "missWithAttackRoll",
    effect: "replaceMissWithHit",
    resetCadence: "startOfNextTurn",
  };
}

/** Breath Weapon's DC: 8 plus the Constitution modifier and Proficiency Bonus. */
function isBreathWeaponSaveDc(dc: DcSource): boolean {
  return dc.kind === "innate_dc" && dc.base === 8 && dc.ability === "con";
}

export function attackActionAreaSaveDamageReplacementProfileForUnit(input: {
  readonly unit: AuthoredUnitSource;
  readonly draconicAncestryDamageType: DraconicAncestryDamageType;
}): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "attackActionAreaSaveDamageReplacement" }
> | null {
  const { unit } = input;
  if (unit.kind !== "species_trait" || unit.mechanics.family !== "activation") {
    return null;
  }
  const mechanics = unit.mechanics;
  const resource = mechanics.resource;
  const resetCadence = mechanics.resetCadence;
  const [phase, ...extraPhases] = mechanics.phases;
  if (
    mechanics.activationCost.kind !== "replace_attack" ||
    resource?.kind !== "use_count" ||
    resource.cap.kind !== "proficiency_bonus" ||
    resetCadence?.kind !== "long_rest" ||
    phase?.kind !== "save_gate" ||
    extraPhases.length !== 0 ||
    phase.saveCoverBenefit !== undefined ||
    phase.attachment.kind !== "area" ||
    phase.attachment.origin.kind !== "self" ||
    phase.ability !== "dex" ||
    !isBreathWeaponSaveDc(phase.dc) ||
    phase.onFail.kind !== "damage" ||
    phase.onSuccess.kind !== "half_damage"
  ) {
    return null;
  }
  const shapeChoice = breathWeaponShapeChoice(phase.attachment.shape);
  const amount = breathWeaponDamageAmount(phase.onFail.amount);
  const damageType = draconicAncestryDamageTypeRef(
    phase.onFail.damageType,
    input.draconicAncestryDamageType,
  );
  if (shapeChoice === null || amount === null || damageType === null) {
    return null;
  }
  return {
    kind: "attackActionAreaSaveDamageReplacement",
    unit,
    breath: {
      activationCost: { kind: "replaceAttack" },
      resource: {
        cap: { kind: "proficiencyBonus" },
        resetCadence: "longRest",
      },
      area: {
        origin: { kind: "self" },
        shapeChoice,
      },
      save: {
        ability: "dex",
        dc: { kind: "innate", base: 8, ability: "con" },
      },
      damage: {
        damageType,
        amount,
        onSuccess: "halfDamage",
      },
    },
  };
}

function breathWeaponShapeChoice(
  shape: AreaShapeSpec,
): AttackActionAreaSaveDamageReplacementProfile["area"]["shapeChoice"] | null {
  if (shape.kind !== "choice" || shape.options.length !== 2) return null;
  const cone = shape.options.find(
    (option) => option.kind === "cone" && option.lengthFeet === 15,
  );
  const line = shape.options.find(
    (option) =>
      option.kind === "line" &&
      option.lengthFeet === 30 &&
      option.widthFeet === 5,
  );
  if (cone === undefined || line === undefined) {
    return null;
  }
  if (
    shape.options.some(
      (option) =>
        (option.kind !== "cone" && option.kind !== "line") ||
        (option.kind === "cone" && option !== cone) ||
        (option.kind === "line" && option !== line),
    )
  ) {
    return null;
  }
  return [
    { kind: "cone", lengthFeet: movementFeet(15) },
    { kind: "line", lengthFeet: movementFeet(30), widthFeet: movementFeet(5) },
  ];
}

function breathWeaponDamageAmount(
  amount: DiceAmount,
): AttackActionAreaSaveDamageReplacementProfile["damage"]["amount"] | null {
  if (amount.kind !== "threshold_tiers") return null;
  const [level5, level11, level17, ...extraTiers] = amount.tiers;
  if (
    amount.axis !== "character" ||
    amount.base.dice !== 1 ||
    amount.base.dieSize !== 10 ||
    level5?.atLevel !== 5 ||
    level5.override.dice !== 2 ||
    level11?.atLevel !== 11 ||
    level11.override.dice !== 3 ||
    level17?.atLevel !== 17 ||
    level17.override.dice !== 4 ||
    extraTiers.length !== 0
  ) {
    return null;
  }
  return {
    kind: "characterLevelDice",
    base: { dice: 1, dieSize: 10 },
    tiers: [
      { atLevel: 5, dice: 2 },
      { atLevel: 11, dice: 3 },
      { atLevel: 17, dice: 4 },
    ],
  };
}

type DamageEffectAtom = Extract<EffectAtom, { readonly kind: "damage" }>;
const DRACONIC_ANCESTRY_RESOURCE_SHAPE_WITNESS_DAMAGE_TYPE =
  "fire" satisfies DraconicAncestryDamageType;

export function unitHasAttackActionAreaSaveDamageReplacementResourceShape(
  unit: AuthoredUnitSource,
): boolean {
  return (
    attackActionAreaSaveDamageReplacementProfileForUnit({
      unit,
      draconicAncestryDamageType:
        DRACONIC_ANCESTRY_RESOURCE_SHAPE_WITNESS_DAMAGE_TYPE,
    }) !== null
  );
}

function draconicAncestryDamageTypeRef(
  damageType: DamageEffectAtom["damageType"],
  selectedDamageType: DraconicAncestryDamageType,
): AttackActionAreaSaveDamageReplacementProfile["damage"]["damageType"] | null {
  if (
    typeof damageType !== "object" ||
    damageType === null ||
    damageType.kind !== "same_choice_as" ||
    damageType.holeId !== DRACONIC_ANCESTRY_DAMAGE_TYPE_HOLE_ID
  ) {
    return null;
  }
  return {
    kind: "draconicAncestry",
    holeId: DRACONIC_ANCESTRY_DAMAGE_TYPE_HOLE_ID,
    value: selectedDamageType,
  };
}

type GrantResistanceEffectAtom = Extract<
  EffectAtom,
  { readonly kind: "grant_resistance" }
>;

function draconicAncestryResistanceDamageTypeRef(
  damageType: GrantResistanceEffectAtom["damageType"],
  selectedDamageType: DraconicAncestryDamageType | undefined,
): PassiveDamageResistanceProfile["damageType"] | null {
  if (
    typeof damageType !== "object" ||
    damageType === null ||
    damageType.kind !== "same_choice_as" ||
    damageType.holeId !== DRACONIC_ANCESTRY_DAMAGE_TYPE_HOLE_ID
  ) {
    return null;
  }
  if (selectedDamageType === undefined) {
    return null;
  }
  return {
    kind: "draconicAncestry",
    holeId: DRACONIC_ANCESTRY_DAMAGE_TYPE_HOLE_ID,
    value: selectedDamageType,
  };
}

function fixedResistanceDamageTypeRef(
  damageType: GrantResistanceEffectAtom["damageType"],
): PassiveDamageResistanceProfile["damageType"] | null {
  return typeof damageType === "string" && isDamageType(damageType)
    ? { kind: "fixed", value: damageType }
    : null;
}

function isDamageType(value: string): value is DamageType {
  return DAMAGE_TYPE_VALUES.has(value);
}

function passiveResistanceDamageTypeRef(
  damageType: GrantResistanceEffectAtom["damageType"],
  selectedDamageType: DraconicAncestryDamageType | undefined,
  restChoices: RestChoiceResistanceFacts,
): PassiveDamageResistanceProfile["damageType"] | null {
  return (
    fixedResistanceDamageTypeRef(damageType) ??
    draconicAncestryResistanceDamageTypeRef(damageType, selectedDamageType) ??
    restChoiceResistanceDamageTypeRef(damageType, restChoices)
  );
}

function restChoiceResistanceDamageTypeRef(
  damageType: GrantResistanceEffectAtom["damageType"],
  restChoices: RestChoiceResistanceFacts,
): PassiveDamageResistanceProfile["damageType"] | null {
  const resistance = restChoiceResistance(damageType, restChoices);
  return resistance.tag === "chosen"
    ? {
        kind: "restChoice",
        holeId: resistance.holeId,
        value: resistance.damageType,
      }
    : null;
}

function passiveResistanceDamageTypeIsClaimed(
  damageType: GrantResistanceEffectAtom["damageType"],
  restChoices: RestChoiceResistanceFacts,
): boolean {
  const restChoice = restChoiceResistance(damageType, restChoices).tag;
  return (
    fixedResistanceDamageTypeRef(damageType) !== null ||
    draconicAncestryResistanceDamageTypeMechanicsAreSupported(damageType) ||
    restChoice === "chosen" ||
    restChoice === "unmatched"
  );
}

function draconicAncestryResistanceDamageTypeMechanicsAreSupported(
  damageType: GrantResistanceEffectAtom["damageType"],
): boolean {
  return (
    typeof damageType === "object" &&
    damageType !== null &&
    damageType.kind === "same_choice_as" &&
    damageType.holeId === DRACONIC_ANCESTRY_DAMAGE_TYPE_HOLE_ID
  );
}

function choiceSourceFactValues(
  sourceFacts: BattleUnitSupportProfileSourceFacts | undefined,
): {
  readonly draconicAncestryDamageType: DraconicAncestryDamageType | undefined;
  readonly speciesLineageId: BattleSpeciesLineageId | undefined;
  readonly restChoices: RestChoiceResistanceFacts | undefined;
} {
  return {
    draconicAncestryDamageType: sourceFacts?.draconicAncestryDamageType,
    speciesLineageId: sourceFacts?.speciesLineageId,
    restChoices: sourceFacts?.restChoices,
  };
}

type PassiveGrantsInput = {
  readonly unit: AuthoredUnitSource;
  readonly speciesLineageId?: BattleSpeciesLineageId | undefined;
};

type PassiveDamageResistanceInput = PassiveGrantsInput & {
  readonly draconicAncestryDamageType?: DraconicAncestryDamageType | undefined;
  readonly restChoices?: RestChoiceResistanceFacts | undefined;
};

type PassiveGrant = PassiveMechanics["grants"][number];

/**
 * The unconditional passive grants a Unit gives this character. A lineage
 * choice trait gives the passive grants of the lineage the character chose;
 * without that choice it gives none this reader can claim. A class feature
 * gives its own passive grants, or those of its composite parts that no
 * equipment condition or suppressor limits.
 */
function unitPassiveGrants(
  input: PassiveGrantsInput,
): readonly PassiveGrant[] | null {
  const { unit } = input;
  if (unit.kind === "class_feature") return classFeaturePassiveGrants(unit);
  if (unit.kind !== "species_trait") return null;
  if (unit.mechanics.family === "passive") return unit.mechanics.grants;
  if (unit.mechanics.family !== "species_lineage_choice") return null;
  const option = unit.mechanics.options.find(
    (candidate) => candidate.id === input.speciesLineageId,
  );
  return option === undefined ? null : option.mechanics.grants;
}

/**
 * The unconditional passive grants a class feature or species trait gives: a
 * class feature's own or its composite parts', a species trait's own, or those
 * of the chosen lineage. A lineage choice trait gives none without a choice.
 */
export function battleUnitPassiveGrants(
  input: PassiveGrantsInput,
): readonly PassiveGrant[] {
  return unitPassiveGrants(input) ?? [];
}

function classFeaturePassiveGrants(
  unit: Extract<AuthoredUnitSource, { readonly kind: "class_feature" }>,
): readonly PassiveGrant[] | null {
  const parts =
    unit.mechanics.family === "composite"
      ? unit.mechanics.parts
      : [unit.mechanics];
  const passiveParts = parts.filter(
    (part): part is PassiveMechanics =>
      part.family === "passive" &&
      part.condition === undefined &&
      part.suppressedBy === undefined,
  );
  return passiveParts.length === 0
    ? null
    : passiveParts.flatMap((part) => part.grants);
}

/**
 * The spell damage roll ability modifiers a class feature gives, as its own
 * mechanics or as parts of a chosen composite option.
 */
export function battleSpellDamageRollAbilityModifierSupportsForUnit(
  unit: AuthoredUnitSource,
): readonly BattleSpellDamageRollAbilityModifierSupportProfile[] {
  if (unit.kind !== "class_feature") return [];
  const parts =
    unit.mechanics.family === "composite"
      ? unit.mechanics.parts
      : [unit.mechanics];
  return parts.flatMap((part) =>
    part.family === "spell_damage_roll_ability_modifier"
      ? [
          {
            kind: SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_SUPPORT_PROFILE,
            spellDamageRollAbilityModifier: {
              ability: part.ability,
              spellFilter: spellDamageRollAbilityModifierSpellFilter(
                part.spellFilter,
              ),
            },
          },
        ]
      : [],
  );
}

/**
 * The battle support profile of a class feature that lets checks with its
 * skills use another ability while a feature is active (SRD 5.2.1 classes.md:
 * Primal Knowledge).
 */
export function battleAbilityCheckAbilitySubstitutionSupportsForUnit(
  unit: AuthoredUnitSource,
): readonly BattleAbilityCheckAbilitySubstitutionSupportProfile[] {
  if (unit.kind !== "class_feature") return [];
  return (classFeaturePassiveGrants(unit) ?? []).flatMap((grant) =>
    grant.kind === "offer_ability_substitution_for_ability_checks" &&
    grant.requiredActiveFeature !== undefined
      ? [
          {
            kind: ABILITY_CHECK_ABILITY_SUBSTITUTION_SUPPORT_PROFILE,
            substitution: {
              ability: grant.use,
              skills: grant.skillFilter.skills,
              whileActiveFeatureUnitId: grant.requiredActiveFeature.unitId,
            },
          },
        ]
      : [],
  );
}

/**
 * The battle support profile of a class feature that protects chosen
 * creatures from a spell's save (SRD 5.2.1 classes.md: Sculpt Spells).
 */
export function battleSpellSaveProtectedCreaturesSupportsForUnit(
  unit: AuthoredUnitSource,
): readonly BattleSpellSaveProtectedCreaturesSupportProfile[] {
  if (unit.kind !== "class_feature") return [];
  const parts =
    unit.mechanics.family === "composite"
      ? unit.mechanics.parts
      : [unit.mechanics];
  return parts.flatMap((part) =>
    part.family === "spell_save_protected_creatures"
      ? [
          {
            kind: SPELL_SAVE_PROTECTED_CREATURES_SUPPORT_PROFILE,
            spellSaveProtectedCreatures: {
              spellFilter: {
                kind: "spellSchool" as const,
                school: part.spellFilter.school,
              },
              maxCreatures: "onePlusSpellLevel" as const,
            },
          },
        ]
      : [],
  );
}

/**
 * The battle support profile of a class feature whose Reaction has a failed
 * saving throw rerolled with Advantage (SRD 5.2.1 classes.md: Countercharm).
 */
export function battleFailedSavingThrowReactionRerollSupportsForUnit(
  unit: AuthoredUnitSource,
): readonly BattleFailedSavingThrowReactionRerollSupportProfile[] {
  if (unit.kind !== "class_feature") return [];
  const parts =
    unit.mechanics.family === "composite"
      ? unit.mechanics.parts
      : [unit.mechanics];
  return parts.flatMap((part) => {
    if (part.family !== "failed_saving_throw_reaction_reroll") return [];
    const [first, ...rest] = part.trigger.againstEffectApplyingAnyOf.flatMap(
      (condition) =>
        ALL_CONDITIONS.filter((candidate) => candidate === condition),
    );
    return first === undefined
      ? []
      : [
          {
            kind: FAILED_SAVING_THROW_REACTION_REROLL_SUPPORT_PROFILE,
            failedSavingThrowReactionReroll: {
              rangeFeet: part.trigger.rangeFeet,
              againstEffectApplyingAnyOf: [first, ...rest],
            },
          },
        ];
  });
}

function spellDamageRollAbilityModifierSpellFilter(
  filter: SpellDamageRollAbilityModifierMechanics["spellFilter"],
): SpellDamageRollAbilityModifierSpellFilter {
  return Match.value(filter).pipe(
    Match.discriminatorsExhaustive("kind")({
      deals_damage_type: ({ damageType }) => ({
        kind: "dealsDamageType" as const,
        damageType,
      }),
      class_spell_school: ({ spellSourceClassName, school }) => ({
        kind: "classSpellSchool" as const,
        className: spellSourceClassName,
        school,
      }),
    }),
  );
}

export function passiveDamageResistanceProfileForUnit(
  input: PassiveDamageResistanceInput,
): PassiveDamageResistanceProfile | null {
  const grants = unitPassiveGrants(input);
  if (grants === null) {
    return null;
  }
  const resistanceGrants = grants.filter(
    (effect): effect is GrantResistanceEffectAtom =>
      effect.kind === "grant_resistance",
  );
  if (resistanceGrants.length !== 1) {
    return null;
  }
  const [grant] = resistanceGrants;
  if ("sourceFilter" in grant && grant.sourceFilter !== undefined) {
    return null;
  }
  const damageType = passiveResistanceDamageTypeRef(
    grant.damageType,
    input.draconicAncestryDamageType,
    input.restChoices ?? {},
  );
  return damageType === null ? null : { damageType };
}

export function passiveSavingThrowRollModeProfileForUnit(
  unit: AuthoredUnitSource,
): PassiveSavingThrowRollModeProfile | null {
  if (
    (unit.kind !== "class_feature" && unit.kind !== "species_trait") ||
    unit.mechanics.family !== "passive"
  ) {
    return null;
  }
  const rollModeEffects = unit.mechanics.grants.filter(isRollModeAdvantage);
  const [effect] = rollModeEffects;
  const [suppressor, ...extraSuppressors] = unit.mechanics.suppressedBy ?? [];
  const saveAbilityFilter =
    effect?.saveAbilityFilter === undefined ||
    Array.isArray(effect.saveAbilityFilter)
      ? (effect?.saveAbilityFilter ?? [])
      : null;
  if (
    effect === undefined ||
    rollModeEffects.length !== 1 ||
    effect.mode !== "advantage" ||
    !sameStringSet(effect.on, ["saving_throw"]) ||
    effect.affects !== undefined ||
    effect.spellSourceFilter !== undefined ||
    effect.attackerTypeFilter !== undefined ||
    effect.skillFilter !== undefined ||
    effect.abilityCheckTrigger !== undefined ||
    effect.abilityFilter !== undefined ||
    effect.saveSourceFilter !== undefined ||
    effect.contextRangeFeet !== undefined ||
    effect.count !== undefined ||
    effect.expiresOn !== undefined ||
    unit.mechanics.condition !== undefined ||
    unit.mechanics.operations !== undefined
  ) {
    return null;
  }
  if (
    unit.kind === "class_feature" &&
    saveAbilityFilter !== null &&
    sameStringSet(saveAbilityFilter, ["dex"]) &&
    effect.conditionFilter === undefined &&
    suppressor?.kind === "condition_active" &&
    sameStringSet(suppressor.conditions, ["incapacitated"]) &&
    extraSuppressors.length === 0
  ) {
    return {
      mode: "advantage",
      scope: {
        kind: "savingThrowAbility",
        ability: "dex",
        suppressedByCondition: "incapacitated",
      },
    };
  }
  if (
    unit.kind !== "species_trait" ||
    suppressor !== undefined ||
    extraSuppressors.length !== 0
  ) {
    return null;
  }
  return unsuppressedSpeciesSavingThrowRollModeProfile(
    saveAbilityFilter,
    effect.conditionFilter,
  );
}

function unsuppressedSpeciesSavingThrowRollModeProfile(
  saveAbilityFilter: readonly Ability[] | null,
  conditionFilter: Extract<
    EffectAtom,
    { readonly kind: "modify_roll_advantage" }
  >["conditionFilter"],
): Extract<
  PassiveSavingThrowRollModeProfile,
  { readonly scope: { readonly kind: "savingThrowAbilities" | "condition" } }
> | null {
  const [firstSaveAbility, ...remainingSaveAbilities] = saveAbilityFilter ?? [];
  if (firstSaveAbility !== undefined && conditionFilter === undefined) {
    return {
      mode: "advantage",
      scope: {
        kind: "savingThrowAbilities",
        abilities: [firstSaveAbility, ...remainingSaveAbilities],
      },
    };
  }
  if (saveAbilityFilter === null || !sameStringSet(saveAbilityFilter, [])) {
    return null;
  }
  const condition =
    passiveConditionSavingThrowRollModeCondition(conditionFilter);
  return condition === null
    ? null
    : {
        mode: "advantage",
        scope: {
          kind: "condition",
          condition,
        },
      };
}

function passiveConditionSavingThrowRollModeCondition(
  conditionFilter: readonly string[] | undefined,
): PassiveConditionSavingThrowRollModeCondition | null {
  const [condition, ...extraConditions] = conditionFilter ?? [];
  if (
    condition === undefined ||
    extraConditions.length !== 0 ||
    !isPassiveConditionSavingThrowRollModeCondition(condition)
  ) {
    return null;
  }
  return condition;
}

function isPassiveConditionSavingThrowRollModeCondition(
  condition: string,
): condition is PassiveConditionSavingThrowRollModeCondition {
  return PASSIVE_CONDITION_SAVING_THROW_ROLL_MODE_CONDITIONS.some(
    (supportedCondition) => supportedCondition === condition,
  );
}

export function passiveAbilityCheckRollModeProfileForUnit(
  unit: AuthoredUnitSource,
): PassiveAbilityCheckRollModeProfile | null {
  if (unit.kind !== "species_trait" || unit.mechanics.family !== "passive") {
    return null;
  }
  const rollModeEffects = unit.mechanics.grants.filter(isRollModeAdvantage);
  const [effect] = rollModeEffects;
  if (
    effect === undefined ||
    rollModeEffects.length !== 1 ||
    effect.mode !== "advantage" ||
    !sameStringSet(effect.on, ["ability_check"]) ||
    effect.abilityCheckTrigger?.kind !== "condition_end" ||
    effect.abilityCheckTrigger.condition !== "grappled" ||
    effect.conditionFilter !== undefined ||
    effect.affects !== undefined ||
    effect.spellSourceFilter !== undefined ||
    effect.attackerTypeFilter !== undefined ||
    effect.skillFilter !== undefined ||
    effect.abilityFilter !== undefined ||
    effect.saveAbilityFilter !== undefined ||
    effect.saveSourceFilter !== undefined ||
    effect.contextRangeFeet !== undefined ||
    effect.count !== undefined ||
    effect.expiresOn !== undefined ||
    unit.mechanics.condition !== undefined ||
    unit.mechanics.operations !== undefined ||
    (unit.mechanics.suppressedBy ?? []).length !== 0
  ) {
    return null;
  }
  return {
    mode: "advantage",
    scope: {
      kind: "endingCondition",
      condition: "grappled",
    },
  };
}

function isRollModeAdvantage(
  effect: EffectAtom,
): effect is Extract<EffectAtom, { readonly kind: "modify_roll_advantage" }> {
  return effect.kind === "modify_roll_advantage";
}

/**
 * A passive Speed bonus. A bonus that grows with the class level, such as
 * Unarmored Movement, takes the tier of the feature's class level; with no
 * class levels given, that is the level the feature is acquired at.
 */
export function passiveSpeedBonusProfileForUnit(
  unit: AuthoredUnitSource,
  classLevels?: readonly CharacterBattleClassLevel[],
): PassiveSpeedBonusProfile | null {
  if (unit.kind !== "class_feature" || unit.mechanics.family !== "passive") {
    return null;
  }
  const featureClassLevel =
    classLevels === undefined
      ? classLevel(unit.acquiredAtLevel)
      : findCharacterClassLevel(classLevels, unit.className);
  return passiveSpeedBonusProfileForPassiveMechanics(
    unit.mechanics,
    featureClassLevel === undefined || featureClassLevel < unit.acquiredAtLevel
      ? null
      : featureClassLevel,
  );
}

export function passiveSpeedKindGrantsProfileForUnit(
  unit: AuthoredUnitSource,
): PassiveSpeedKindGrantsProfile | null {
  if (unit.kind !== "class_feature") {
    return null;
  }
  if (unit.mechanics.family === "passive") {
    const grants = passiveSpeedKindGrantsForPassiveMechanics(unit.mechanics);
    return grants === null ? null : { grants };
  }
  if (unit.mechanics.family !== "composite") {
    return null;
  }
  const [speedPart, kindGrantPart, ...extraParts] = unit.mechanics.parts;
  if (
    speedPart?.family !== "passive" ||
    kindGrantPart?.family !== "passive" ||
    extraParts.length > 0
  ) {
    return null;
  }
  const speed = passiveSpeedBonusProfileForPassiveMechanics(speedPart, null);
  const grants = passiveSpeedKindGrantsForPassiveMechanics(kindGrantPart);
  return speed === null || grants === null ? null : { speed, grants };
}

export function acrobaticMovementProfileForUnit(
  unit: AuthoredUnitSource,
): AcrobaticMovementProfile | null {
  const support = battleAcrobaticMovementSupportForUnit(unit);
  return support === null || support === "unsupported"
    ? null
    : support.acrobaticMovement;
}

export function creatureSpaceMovementPermissionProfileForUnit(
  unit: AuthoredUnitSource,
): CreatureSpaceMovementPermissionProfile | null {
  const support = battleCreatureSpaceMovementPermissionSupportForUnit(unit);
  return support === null || support === "unsupported"
    ? null
    : support.permission;
}

export function hideActionObscurementPermissionProfileForUnit(
  unit: AuthoredUnitSource,
): HideActionObscurementPermissionProfile | null {
  const support = battleHideActionObscurementPermissionSupportForUnit(unit);
  return support === null || support === "unsupported"
    ? null
    : support.permission;
}

function passiveSpeedBonusProfileForPassiveMechanics(
  mechanics: Extract<
    Extract<
      AuthoredUnitSource,
      { readonly kind: "class_feature" }
    >["mechanics"],
    { readonly family: "passive" }
  >,
  featureClassLevel: ClassLevel | null,
): PassiveSpeedBonusProfile | null {
  const [effect, ...extraEffects] = mechanics.grants;
  const condition = passiveSpeedBonusConditionForEquipmentPredicate(
    mechanics.condition,
  );
  const deltaFeet =
    effect === undefined || Number(speedIncreaseFeet(effect)) !== 10
      ? null
      : classScaledSpeedIncreaseFeet(effect, featureClassLevel);
  if (
    deltaFeet === null ||
    extraEffects.length > 0 ||
    condition === null ||
    mechanics.operations !== undefined ||
    mechanics.suppressedBy !== undefined
  ) {
    return null;
  }
  return { deltaFeet, condition };
}

function passiveSpeedBonusConditionForEquipmentPredicate(
  condition: EquipmentPredicate | undefined,
): PassiveSpeedBonusCondition | null {
  if (
    condition?.kind === "not_wearing_armor" &&
    sameStringSet(condition.categories, ["heavy"])
  ) {
    return {
      kind: "notWearingArmor",
      categories: ["heavy"],
    };
  }
  if (condition?.kind !== "all_of" || condition.predicates.length !== 2) {
    return null;
  }
  const unarmored = condition.predicates.some(
    (predicate) =>
      predicate.kind === "not_wearing_armor" &&
      sameStringSet(predicate.categories, ARMOR_CATEGORIES),
  );
  const unshielded = condition.predicates.some(
    (predicate) => predicate.kind === "not_wielding_shield",
  );
  return unarmored && unshielded ? { kind: "unarmoredUnshielded" } : null;
}

function passiveSpeedKindGrantsForPassiveMechanics(
  mechanics: Extract<
    Extract<
      AuthoredUnitSource,
      { readonly kind: "class_feature" }
    >["mechanics"],
    { readonly family: "passive" }
  >,
): PassiveSpeedKindGrantsProfile["grants"] | null {
  if (
    mechanics.condition !== undefined ||
    mechanics.operations !== undefined ||
    mechanics.suppressedBy !== undefined
  ) {
    return null;
  }

  const grants: PassiveSpeedKindGrantProfile[] = [];
  for (const effect of mechanics.grants) {
    if (effect.kind === "offer_ability_substitution_for_jump_distance") {
      continue;
    }
    if (
      effect.kind !== "grant_speed" ||
      !isPassiveSpeedKindGrantKind(effect.speedKind) ||
      typeof effect.feet === "number" ||
      effect.feet.kind !== "walk_speed" ||
      effect.hover !== undefined
    ) {
      return null;
    }
    grants.push({ speedKind: effect.speedKind, feet: { kind: "walkSpeed" } });
  }

  const [firstGrant, ...remainingGrants] = grants;
  if (firstGrant === undefined) {
    return null;
  }
  return [firstGrant, ...remainingGrants];
}

function isPassiveSpeedKindGrantKind(
  speedKind: Extract<EffectAtom, { readonly kind: "grant_speed" }>["speedKind"],
): speedKind is PassiveSpeedKindGrantKind {
  return PASSIVE_SPEED_KIND_GRANT_KINDS.some((kind) => kind === speedKind);
}

/**
 * A unit's choice of weapon damage dice, and the Attack Outcome Trigger that
 * offers it. The support profile carries the trigger; the unit feature carries
 * the choice.
 */
type WeaponDamageDiceRollChoiceAdmission = {
  readonly trigger: AttackOutcomeTrigger;
  readonly damageDiceChoice: WeaponDamageDiceRollChoiceProfile;
};

function weaponDamageDiceRollChoiceAdmissionForUnit(
  unit: AuthoredUnitSource,
): WeaponDamageDiceRollChoiceAdmission | null {
  if (unit.kind !== "feat" || unit.mechanics.family !== "on_hit_trigger") {
    return null;
  }
  const mechanics = unit.mechanics;
  const trigger = attackOutcomeTriggerForAuthoredTrigger(mechanics.trigger);
  if (
    mechanics.optional !== true ||
    !attackOutcomeTriggerFiresOnlyFor(trigger, "attackHit", {
      attackSource: "weapon",
    }) ||
    !("usageLimit" in mechanics) ||
    mechanics.usageLimit?.kind !== "once_per_turn" ||
    mechanics.effect.kind !== "reroll_weapon_damage_dice" ||
    mechanics.effect.diceScope !== "weapon_damage_dice" ||
    mechanics.effect.choose !== "either_roll"
  ) {
    return null;
  }
  return {
    trigger,
    damageDiceChoice: {
      optional: true,
      usageLimit: "oncePerTurn",
      diceScope: "weaponDamageDice",
      choose: "eitherRoll",
    },
  };
}

export function attackDamageDieFloorProfileForUnit(
  unit: AuthoredUnitSource,
): AttackDamageDieFloorProfile | null {
  if (unit.kind !== "feat" || unit.mechanics.family !== "damage_die_floor") {
    return null;
  }
  const mechanics = unit.mechanics;
  if (
    mechanics.optional !== true ||
    mechanics.trigger.kind !== "attack_damage_roll" ||
    mechanics.trigger.attackWeapon.kind !==
      "melee_weapon_held_with_two_hands" ||
    mechanics.trigger.attackWeapon.propertyGate !== "two_handed_or_versatile" ||
    mechanics.effect.kind !== "floor_damage_die_results" ||
    mechanics.effect.dieScope !== "attack_damage_dice" ||
    mechanics.effect.minimumResult !== ATTACK_DAMAGE_DIE_FLOOR_MINIMUM_RESULT
  ) {
    return null;
  }
  return {
    optional: true,
    trigger: "attackDamageRoll",
    attackWeapon: {
      kind: "meleeWeaponHeldWithTwoHands",
      propertyGate: "twoHandedOrVersatile",
    },
    dieScope: "attackDamageDice",
    minimumResult: ATTACK_DAMAGE_DIE_FLOOR_MINIMUM_RESULT,
  };
}

export function lightExtraAttackDamageAbilityModifierProfileForUnit(
  unit: AuthoredUnitSource,
): LightExtraAttackDamageAbilityModifierProfile | null {
  if (
    unit.kind !== "feat" ||
    unit.mechanics.family !== "light_extra_attack_damage_ability_modifier"
  ) {
    return null;
  }
  const mechanics = unit.mechanics;
  if (
    mechanics.optional !== true ||
    mechanics.trigger.kind !== "light_property_extra_attack_damage_roll" ||
    mechanics.trigger.attackWeapon.kind !== "weapon_with_light_property" ||
    mechanics.effect.kind !== "permit_attack_damage_ability_modifier" ||
    mechanics.effect.modifierSource !== "attack_ability_modifier" ||
    mechanics.effect.appliesWhen !== "not_already_adding_ability_modifier"
  ) {
    return null;
  }
  return {
    optional: true,
    trigger: "lightPropertyExtraAttackDamageRoll",
    attackWeapon: { kind: "weaponWithLightProperty" },
    modifierSource: "attackAbilityModifier",
    appliesWhen: "notAlreadyAddingAbilityModifier",
  };
}

export function martialArtsAttackProjectionProfileForUnit(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "martialArtsAttackProjection" }
> | null {
  const martialArts = martialArtsAttackProjectionMechanicsForUnit(unit);
  if (unit.kind !== "class_feature" || martialArts === null) {
    return null;
  }
  const monkLevel = findCharacterClassLevel(classLevels, unit.className);
  if (monkLevel === undefined || monkLevel < unit.acquiredAtLevel) {
    return null;
  }
  return {
    kind: "martialArtsAttackProjection",
    unit,
    classLevel: monkLevel,
    martialArts: {
      ...martialArts,
      damageReplacement: {
        ...martialArts.damageReplacement,
        dieSize: martialArtsSrdDieSizeAtClassLevel(monkLevel),
      },
    },
  };
}

/**
 * SRD 5.2.1 Monk "Empowered Strikes": a passive grant names the damage type an
 * Unarmed Strike can deal in place of its normal damage type.
 */
export function unarmedStrikeAlternateDamageTypeForUnit(
  unit: AuthoredUnitSource,
): "force" | null {
  const support = battleUnarmedStrikeDamageTypeChoiceSupportForUnit(unit);
  return support === "unsupported" ? null : support;
}

function battleUnarmedStrikeDamageTypeChoiceSupportForUnit(
  unit: AuthoredUnitSource,
): "force" | "unsupported" | null {
  if (unit.kind !== "class_feature" || unit.mechanics.family !== "passive") {
    return null;
  }
  const { condition, grants } = unit.mechanics;
  const choice = grants.find(
    (grant) => grant.kind === "grant_unarmed_strike_damage_type_choice",
  );
  if (choice === undefined) return null;
  return condition === undefined && grants.length === 1
    ? choice.damageTypeChoice[0]
    : "unsupported";
}

function martialArtsAttackProjectionMechanicsForUnit(
  unit: AuthoredUnitSource,
): MartialArtsAttackProjectionProfile | null {
  if (
    unit.kind !== "class_feature" ||
    unit.className !== "monk" ||
    unit.mechanics.family !== "passive"
  ) {
    return null;
  }

  const condition = unit.mechanics.condition;
  if (condition?.kind !== "all_of" || condition.predicates.length !== 3) {
    return null;
  }
  const unarmedOrMonkWeaponsOnly = condition.predicates.some(
    (predicate) => predicate.kind === "unarmed_or_monk_weapons_only",
  );
  const unarmored = condition.predicates.some(
    (predicate) =>
      predicate.kind === "not_wearing_armor" &&
      sameStringSet(predicate.categories, ARMOR_CATEGORIES),
  );
  const unshielded = condition.predicates.some(
    (predicate) => predicate.kind === "not_wielding_shield",
  );
  if (!unarmedOrMonkWeaponsOnly || !unarmored || !unshielded) {
    return null;
  }

  const damageReplacements = unit.mechanics.grants.filter(
    (grant) => grant.kind === "replace_damage_die",
  );
  const abilitySubstitutions = unit.mechanics.grants.filter(
    (grant) => grant.kind === "substitute_ability_for_rolls",
  );
  const bonusActionAttacks = unit.mechanics.grants.filter(
    (grant) => grant.kind === "grant_bonus_action_attack",
  );
  if (
    damageReplacements.length !== 1 ||
    abilitySubstitutions.length !== 1 ||
    bonusActionAttacks.length !== 1
  ) {
    return null;
  }
  const [damageReplacement] = damageReplacements;
  const [abilitySubstitution] = abilitySubstitutions;
  const [bonusActionAttack] = bonusActionAttacks;
  if (
    bonusActionAttack?.attack !== "unarmed_strike" ||
    damageReplacement?.scope !== "unarmed_or_monk_weapon" ||
    damageReplacement.die.kind !== "threshold_tiers" ||
    damageReplacement.die.axis !== "class" ||
    !isSrdMartialArtsDieTable(damageReplacement.die) ||
    abilitySubstitution?.scope !== "unarmed_or_monk_weapon" ||
    abilitySubstitution.use !== "dex" ||
    abilitySubstitution.replaces !== "str" ||
    !sameStringSet(abilitySubstitution.on, [
      "attack_roll",
      "damage_roll",
      "unarmed_strike_save_dc",
    ])
  ) {
    return null;
  }

  return {
    condition: {
      kind: "unarmoredUnshieldedOnlyMonkWeapons",
    },
    bonusActionAttack: {
      kind: "unarmedStrike",
    },
    damageReplacement: {
      scope: "unarmedOrMonkWeapon",
      dice: 1,
      dieSize: MARTIAL_ARTS_BASE_DIE_SIZE,
    },
    abilitySubstitution: {
      use: "dex",
      replaces: "str",
      on: ["attackRoll", "damageRoll", "unarmedStrikeSaveDc"],
    },
  };
}

function parseMartialArtsAttackProjectionUnitFeatureProfile(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "martialArtsAttackProjection" }
> | null {
  return martialArtsAttackProjectionProfileForUnit(unit, classLevels);
}

function fixedDiceDeltaValue(delta: DiceDelta): number | null {
  if (delta.kind !== "fixed_dice") {
    return null;
  }
  const value = delta.dice * delta.dieSize;
  return delta.sign === "-" ? -value : value;
}

function attackDamageReductionEligibility(
  trigger: {
    readonly damageIncludes?: ReadonlyNonEmptyArray<DamageType>;
    readonly anyDamageTypeAtClassLevel?: number;
  },
  classLevel: ClassLevel,
) {
  const { damageIncludes, anyDamageTypeAtClassLevel } = trigger;
  if (damageIncludes === undefined) return {};
  if (
    anyDamageTypeAtClassLevel !== undefined &&
    classLevel >= anyDamageTypeAtClassLevel
  ) {
    return { damageIncludes, acceptsAnyDamageType: true as const };
  }
  return { damageIncludes };
}

function reactionRollOrDamageReductionMechanicsProjection(
  unit: AuthoredUnitSource,
  classLevel: ClassLevel,
): ReadonlyNonEmptyArray<ReactionRollOrDamageReductionProfile> | null {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "reaction_roll_or_damage_reduction"
  ) {
    return null;
  }
  const bardicInspirationReduction = bardicInspirationReactionReduction(
    unit,
    classLevel,
  );
  const modifiers = unit.mechanics.modifiers.flatMap(
    (modifier): readonly ReactionRollOrDamageReductionProfile[] => {
      if (
        modifier.kind === "attack_roll_reduction" &&
        modifier.trigger.kind === "creature_succeeds_attack_roll" &&
        modifier.trigger.rangeFeet === CUTTING_WORDS_REACTION_RANGE_FEET &&
        modifier.trigger.requiresVisibleCreature === true &&
        modifier.reduction.kind === "bardic_inspiration_die" &&
        bardicInspirationReduction !== null
      ) {
        return [
          {
            kind: "attackRollReduction",
            rangeFeet: movementFeet(modifier.trigger.rangeFeet),
            requiresVisibleCreature: true,
            reduction: bardicInspirationReduction,
          },
        ];
      }
      if (
        modifier.kind === "ability_check_reduction" &&
        modifier.trigger.kind === "creature_succeeds_ability_check" &&
        modifier.trigger.rangeFeet === CUTTING_WORDS_REACTION_RANGE_FEET &&
        modifier.trigger.requiresVisibleCreature === true &&
        modifier.reduction.kind === "bardic_inspiration_die" &&
        bardicInspirationReduction !== null
      ) {
        return [
          {
            kind: "abilityCheckReduction",
            rangeFeet: movementFeet(modifier.trigger.rangeFeet),
            requiresVisibleCreature: true,
            reduction: bardicInspirationReduction,
          },
        ];
      }
      if (
        modifier.kind === "damage_roll_reduction" &&
        modifier.trigger.kind === "creature_makes_damage_roll" &&
        modifier.trigger.rangeFeet === CUTTING_WORDS_REACTION_RANGE_FEET &&
        modifier.trigger.requiresVisibleCreature === true &&
        modifier.reduction.kind === "bardic_inspiration_die" &&
        bardicInspirationReduction !== null
      ) {
        return [
          {
            kind: "attackDamageRollReduction",
            rangeFeet: movementFeet(modifier.trigger.rangeFeet),
            requiresVisibleCreature: true,
            reduction: bardicInspirationReduction,
          },
        ];
      }
      if (
        modifier.kind === "attack_damage_reduction" &&
        modifier.trigger.kind === "hit_by_attack_roll" &&
        modifier.reduction.kind === "half_damage" &&
        modifier.reduction.rounding === "down"
      ) {
        return [
          {
            kind: "attackDamageReduction",
            ...(modifier.trigger.requiresVisibleAttacker === true
              ? { requiresVisibleAttacker: true as const }
              : {}),
            reduction: { kind: "halfDamage" },
          },
        ];
      }
      if (
        modifier.kind === "attack_damage_reduction" &&
        modifier.trigger.kind === "hit_by_attack_roll" &&
        modifier.reduction.kind ===
          "dice_plus_ability_modifier_plus_class_level" &&
        modifier.reduction.dice.dice === 1 &&
        modifier.reduction.dice.dieSize === 10 &&
        modifier.reduction.ability === "dex" &&
        "zeroDamageRedirect" in modifier
      ) {
        const zeroDamageRedirect =
          attackDamageReductionZeroDamageRedirectProjection(
            modifier.zeroDamageRedirect,
            MONK_FOCUS_RESOURCE_UNIT_ID,
            classLevel,
          );
        if (zeroDamageRedirect === null) return [];
        return [
          {
            kind: "attackDamageReduction",
            ...attackDamageReductionEligibility(modifier.trigger, classLevel),
            reduction: {
              kind: "dicePlusAbilityModifierPlusClassLevel",
              dieSize: 10,
              ability: "dex",
            },
            zeroDamageRedirect,
          },
        ];
      }
      if (
        modifier.kind === "fall_damage_reduction" &&
        modifier.trigger.kind === "creature_falls" &&
        modifier.reduction.kind === "class_level_multiplier" &&
        modifier.reduction.multiplier === 5
      ) {
        return [
          {
            kind: "fallDamageReduction",
            reduction: {
              kind: "classLevelMultiplier",
              multiplier: 5,
            },
          },
        ];
      }
      return [];
    },
  );
  const first = modifiers[0];
  return first !== undefined &&
    modifiers.length === unit.mechanics.modifiers.length &&
    reactionRollOrDamageReductionKindsUnique(modifiers)
    ? [first, ...modifiers.slice(1)]
    : null;
}

function bardicInspirationReactionReduction(
  unit: AuthoredUnitSource,
  classLevel: ClassLevel,
): ReactionReductionResourceDie | null {
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "reaction_roll_or_damage_reduction"
  ) {
    return null;
  }
  const mechanics = unit.mechanics;
  const resourceUnitId =
    "resourceUnitId" in mechanics
      ? unitId(mechanics.resourceUnitId)
      : "resource" in mechanics &&
          mechanics.resource.kind === "use_count" &&
          mechanics.resource.cap.kind === "ability_modifier" &&
          mechanics.resource.cap.ability === "cha" &&
          mechanics.resetCadence.kind === "long_rest"
        ? unit.id
        : null;
  if (resourceUnitId === null) return null;
  return {
    kind: "resourceDie",
    dice: 1,
    dieSize: bardicInspirationSrdDieSizeAtClassLevel(classLevel),
    flatModifier: 0,
    spends: { resourceUnitId, amount: 1 },
  };
}

function reactionRollOrDamageReductionKindsUnique(
  modifiers: readonly ReactionRollOrDamageReductionProfile[],
): boolean {
  return (
    new Set(modifiers.map((modifier) => modifier.kind)).size ===
    modifiers.length
  );
}

/** A Magic action feature that asks the table for its targets. */
function magicActionTargetProfileForUnit(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[] | undefined,
) {
  return (
    magicActionSaveGatedConditionProfileForUnit(unit, classLevels) ??
    magicActionRestoreOrSaveDamageProfileForUnit(unit, classLevels)
  );
}

function battleMagicActionTargetSupportForUnit(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[] | undefined,
) {
  return (
    battleMagicActionSaveGatedConditionSupportForUnit(unit, classLevels) ??
    battleMagicActionRestoreOrSaveDamageSupportForUnit(unit, classLevels)
  );
}

export function parseSupportedUnitFeatureProfile(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
  sourceFacts?: BattleUnitSupportProfileSourceFacts,
): SupportedUnitFeatureProfile | null {
  return (
    parseExtraActionGrantUnitFeatureProfile(unit) ??
    parseBonusActionHealingUnitFeatureProfile(unit, classLevels) ??
    parseOngoingFeatureUnitFeatureProfile(unit, classLevels) ??
    parseAttackDamageRiderUnitFeatureProfile(unit, classLevels) ??
    parseSaveDamageReplacementUnitFeatureProfile(unit, classLevels) ??
    parseReactionRollOrDamageReductionUnitFeatureProfile(unit, classLevels) ??
    parseRetaliationReactionAttackUnitFeatureProfile(unit) ??
    parsePassiveArmorClassBonusUnitFeatureProfile(unit) ??
    parsePassiveRangedAttackRollBonusUnitFeatureProfile(unit) ??
    parseInitiativeProficiencyAndSwapUnitFeatureProfile(unit) ??
    parseAttackRollMissToHitReplacementUnitFeatureProfile(unit) ??
    speciesSourceFactUnitFeatureProfile(unit, sourceFacts) ??
    d20TestNaturalOneRerollUnitFeatureProfile(unit) ??
    parseStandingUnitFeatureProfile(unit, classLevels) ??
    parseWeaponDamageDiceRollChoiceUnitFeatureProfile(unit) ??
    parseAttackDamageDieFloorUnitFeatureProfile(unit) ??
    parseLightExtraAttackDamageAbilityModifierUnitFeatureProfile(unit) ??
    parseMartialArtsAttackProjectionUnitFeatureProfile(unit, classLevels) ??
    parseBardicInspirationGrantUnitFeatureProfile(unit, classLevels) ??
    parseDruidWildShapeKnownFormUnitFeatureProfile(unit, classLevels) ??
    attackActionAttackCountScalingProfileForUnit(unit) ??
    zeroHitPointReplacementProfileForUnit(unit) ??
    bonusActionDashTemporaryHitPointsProfileForUnit(unit) ??
    d20TestFeatureDieProfileForUnit(unit) ??
    failedSavingThrowRerollProfileForUnit(unit) ??
    spellSlotHealingFeatureProfileForUnit(unit) ??
    magicActionHealingPoolProfileForUnit(unit) ??
    magicActionAreaSaveDamageHealingProfileForUnit(unit, classLevels) ??
    magicActionTargetProfileForUnit(unit, classLevels) ??
    enemyZeroHitPointTemporaryHitPointsProfileForUnit(unit) ??
    bonusActionDelegatedStandardActionsProfileForUnit(unit) ??
    remarkableAthleteProfileForUnit(unit) ??
    openHandTechniqueProfileForUnit(unit) ??
    stunningStrikeProfileForUnit(unit) ??
    cunningStrikeProfileForUnit(unit, classLevels) ??
    cunningStrikeOptionGrantProfileForUnit(unit) ??
    paladinChannelDivinityProfileForUnit(unit) ??
    rogueSteadyAimProfileForUnit(unit) ??
    cantripFeatureProfileForUnit(unit) ??
    grapplerProfileForUnit(unit)
  );
}

/** The profiles that need a species trait's chosen ancestry. */
function speciesSourceFactUnitFeatureProfile(
  unit: AuthoredUnitSource,
  sourceFacts: BattleUnitSupportProfileSourceFacts | undefined,
): SupportedUnitFeatureProfile | null {
  return (
    (sourceFacts?.draconicAncestryDamageType === undefined
      ? null
      : attackActionAreaSaveDamageReplacementProfileForUnit({
          unit,
          draconicAncestryDamageType: sourceFacts.draconicAncestryDamageType,
        })) ?? giantAncestryTeleportProfileForUnit(unit, sourceFacts)
  );
}

function paladinChannelDivinityProfileForUnit(
  unit: AuthoredUnitSource,
): SupportedUnitFeatureProfile | null {
  return (
    paladinSacredWeaponProfileForUnit(unit) ??
    paladinDivineSenseProfileForUnit(unit)
  );
}

/**
 * The profiles of features that hold without activation and depend only on
 * the Unit: passive roll modes, Speed, movement permissions and the d20
 * minimum.
 */
function parseStandingUnitFeatureProfile(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): SupportedUnitFeatureProfile | null {
  return (
    parsePassiveSavingThrowRollModeUnitFeatureProfile(unit) ??
    parsePassiveAbilityCheckRollModeUnitFeatureProfile(unit) ??
    parsePassiveSpeedBonusUnitFeatureProfile(unit, classLevels) ??
    parsePassiveSpeedKindGrantsUnitFeatureProfile(unit) ??
    parseAcrobaticMovementUnitFeatureProfile(unit) ??
    parseD20TestDieMinimumUnitFeatureProfile(unit) ??
    parseCreatureSpaceMovementPermissionUnitFeatureProfile(unit) ??
    parseHideActionObscurementPermissionUnitFeatureProfile(unit)
  );
}

function d20TestNaturalOneRerollUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "d20TestNaturalOneReroll" }
> | null {
  const support = battleD20TestNaturalOneRerollSupportForUnit(unit);
  return support === null || support === "unsupported"
    ? null
    : {
        kind: D20_TEST_NATURAL_ONE_REROLL_SUPPORT_PROFILE,
        unit,
        reroll: support.reroll,
      };
}

function bonusActionDelegatedStandardActionsProfileForUnit(
  unit: AuthoredUnitSource,
): SupportedUnitFeatureProfile | null {
  const support = battleBonusActionDelegatedStandardActionsSupportForUnit(unit);
  return support === null || support === "unsupported"
    ? null
    : {
        kind: BONUS_ACTION_DELEGATED_STANDARD_ACTIONS_SUPPORT_PROFILE,
        unit,
        actionEconomy: support,
      };
}

function remarkableAthleteProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "remarkableAthlete" }
> | null {
  if (
    unit.kind !== "class_feature" ||
    unit.className !== "fighter" ||
    unit.mechanics.family !== "remarkable_athlete"
  ) {
    return null;
  }
  const mechanics = unit.mechanics;
  if (
    mechanics.initiative.kind !== "roll_advantage" ||
    mechanics.initiative.roll !== "initiative" ||
    mechanics.abilityCheck.kind !== "roll_advantage" ||
    mechanics.abilityCheck.ability !== "str" ||
    mechanics.abilityCheck.skill !== "athletics" ||
    !attackOutcomeTriggerFiresForEveryAttack(
      attackOutcomeTriggerForAuthoredTrigger(
        mechanics.criticalHitMovement.trigger,
      ),
      "criticalHit",
    ) ||
    mechanics.criticalHitMovement.timing !== "immediately_after_trigger" ||
    mechanics.criticalHitMovement.distance.kind !== "half_speed" ||
    mechanics.criticalHitMovement.opportunityAttacks !== "does_not_provoke"
  ) {
    return null;
  }
  return {
    kind: "remarkableAthlete",
    unit,
    remarkableAthlete: {
      abilityCheck: {
        kind: "rollAdvantage",
        ability: "str",
        skill: "athletics",
      },
      criticalHitMovement: {
        trigger: "scoreCriticalHit",
        timing: "immediatelyAfterTrigger",
        distance: { kind: "halfSpeed" },
        opportunityAttacks: "doesNotProvoke",
      },
    },
  };
}

/**
 * Open Hand Technique acts "whenever you hit a creature with an attack granted
 * by your Flurry of Blows", so it admits only a trigger that fires at a hit on
 * a creature for an attack Flurry of Blows grants.
 */
const OPEN_HAND_TECHNIQUE_ATTACK = {
  target: "creature",
  grantedBy: "flurryOfBlows",
} as const satisfies AttackOutcomeFacets;

function openHandTechniqueProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "openHandTechnique" }
> | null {
  if (
    unit.kind !== "class_feature" ||
    unit.className !== "monk" ||
    unit.mechanics.family !== "open_hand_technique"
  ) {
    return null;
  }
  const mechanics = unit.mechanics;
  const trigger = attackOutcomeTriggerForAuthoredTrigger(mechanics.trigger);
  if (
    !attackOutcomeTriggerFiresOnlyFor(
      trigger,
      "attackHit",
      OPEN_HAND_TECHNIQUE_ATTACK,
    ) ||
    mechanics.optional !== true ||
    mechanics.effectSaveDc.kind !== "class_feature_ability_save_dc" ||
    mechanics.effectSaveDc.base !== 8 ||
    mechanics.effectSaveDc.ability !== "wis" ||
    mechanics.choices.length !== 3
  ) {
    return null;
  }
  const denyOpportunityAttacks = mechanics.choices.find(
    (choice) =>
      "effect" in choice &&
      choice.effect.kind === "deny_opportunity_attacks" &&
      choice.effect.expires === "start_of_target_next_turn",
  );
  const pushAwayOnFailedSave = mechanics.choices.find(
    (choice) =>
      "save" in choice &&
      choice.save.ability === "str" &&
      choice.onFail.kind === "push_away" &&
      choice.onFail.distanceFeet === 15,
  );
  const applyConditionOnFailedSave = mechanics.choices.find(
    (choice) =>
      "save" in choice &&
      choice.save.ability === "dex" &&
      choice.onFail.kind === "apply_condition" &&
      choice.onFail.condition === "prone",
  );
  if (
    denyOpportunityAttacks === undefined ||
    pushAwayOnFailedSave === undefined ||
    applyConditionOnFailedSave === undefined
  ) {
    return null;
  }
  return {
    kind: "openHandTechnique",
    unit,
    technique: {
      trigger,
      optional: true,
      effectSaveDc: {
        kind: "classFeatureAbilitySaveDc",
        base: 8,
        ability: "wis",
      },
      effects: {
        denyOpportunityAttacks: {
          kind: "denyOpportunityAttacks",
          expires: "startOfTargetNextTurn",
        },
        pushAwayOnFailedSave: {
          kind: "pushAwayOnFailedSave",
          save: { ability: "str" },
          distanceFeet: movementFeet(15),
        },
        applyConditionOnFailedSave: {
          kind: "applyConditionOnFailedSave",
          save: { ability: "dex" },
          condition: "prone",
        },
      },
    },
  };
}

const STUNNING_STRIKE_USAGE_LIMIT = {
  once_per_turn: "oncePerTurn",
} as const satisfies Record<
  StunningStrikeMechanics["usageLimit"]["kind"],
  StunningStrikeProfile["usageLimit"]
>;
const STUNNING_STRIKE_CONDITION_EFFECT_KIND = {
  apply_condition: "applyCondition",
} as const satisfies Record<
  StunningStrikeMechanics["onFail"]["kind"],
  StunningStrikeProfile["onFail"]["kind"]
>;
const STUNNING_STRIKE_EXPIRATION = {
  start_of_source_next_turn: "startOfSourceNextTurn",
} as const satisfies Record<
  | StunningStrikeMechanics["onFail"]["expires"]
  | StunningStrikeMechanics["onSuccess"]["speed"]["expires"],
  | StunningStrikeProfile["onFail"]["expires"]
  | StunningStrikeProfile["onSuccess"]["speed"]["expires"]
>;
const STUNNING_STRIKE_ATTACK_ROLL_APPLICATION = {
  next_attack_roll_against_target_before_expiration:
    "nextAttackRollAgainstTargetBeforeExpiration",
} as const satisfies Record<
  StunningStrikeMechanics["onSuccess"]["attackRoll"]["appliesTo"],
  StunningStrikeProfile["onSuccess"]["attackRoll"]["appliesTo"]
>;

type StunningStrikeSupportedUnitFeatureProfile = Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "stunningStrike" }
>;

function isStunningStrikeUnit(
  unit: AuthoredUnitSource,
): unit is StunningStrikeUnit {
  return (
    unit.kind === "class_feature" && unit.mechanics.family === "stunning_strike"
  );
}

/**
 * Stunning Strike acts "when you hit a creature with a Monk weapon or an
 * Unarmed Strike", so it admits only a trigger that fires at a hit for one of
 * those attacks on a creature.
 */
function stunningStrikeProfileForAdmittedUnit(
  unit: StunningStrikeUnit,
): StunningStrikeSupportedUnitFeatureProfile | null {
  const mechanics = unit.mechanics;
  const trigger = attackOutcomeTriggerForAuthoredTrigger(mechanics.trigger);
  if (
    !attackOutcomeTriggerFiresOnlyForAnyOf(trigger, "attackHit", [
      { attackSource: "unarmedStrike", target: "creature" },
      ...MONK_WEAPON_ATTACK_FACETS.map(
        (facets): AttackOutcomeFacets => ({ ...facets, target: "creature" }),
      ),
    ])
  ) {
    return null;
  }
  return {
    kind: "stunningStrike",
    unit,
    stunningStrike: {
      trigger,
      usageLimit: STUNNING_STRIKE_USAGE_LIMIT[mechanics.usageLimit.kind],
      optional: mechanics.optional,
      spends: {
        resourceUnitId: mechanics.spends.resourceUnitId,
        amount: mechanics.spends.amount,
      },
      savingThrow: { ability: mechanics.savingThrow.ability },
      onFail: {
        kind: STUNNING_STRIKE_CONDITION_EFFECT_KIND[mechanics.onFail.kind],
        condition: mechanics.onFail.condition,
        expires: STUNNING_STRIKE_EXPIRATION[mechanics.onFail.expires],
      },
      onSuccess: {
        speed: {
          kind: mechanics.onSuccess.speed.kind,
          expires:
            STUNNING_STRIKE_EXPIRATION[mechanics.onSuccess.speed.expires],
        },
        attackRoll: {
          mode: mechanics.onSuccess.attackRoll.mode,
          appliesTo:
            STUNNING_STRIKE_ATTACK_ROLL_APPLICATION[
              mechanics.onSuccess.attackRoll.appliesTo
            ],
        },
      },
    },
  };
}

function stunningStrikeProfileForUnit(
  unit: AuthoredUnitSource,
): StunningStrikeSupportedUnitFeatureProfile | null {
  return isStunningStrikeUnit(unit)
    ? stunningStrikeProfileForAdmittedUnit(unit)
    : null;
}

const CUNNING_STRIKE_COST_KIND = {
  sneak_attack_damage_dice: "sneakAttackDamageDice",
} as const satisfies Record<
  CunningStrikeSurfaceOption["cost"]["kind"],
  CunningStrikeDieCost["kind"]
>;
const CUNNING_STRIKE_REQUIREMENT_KIND = {
  equipment_on_person: "equipmentOnPerson",
} as const satisfies Record<
  CunningStrikePoisonSurfaceOption["requires"]["kind"],
  CunningStrikeEquipmentGatedConditionSaveEffect["requires"]["kind"]
>;
const CUNNING_STRIKE_CONDITION_EFFECT_KIND = {
  apply_condition: "applyCondition",
} as const satisfies Record<
  | CunningStrikePoisonSurfaceOption["onFail"]["kind"]
  | CunningStrikeTripSurfaceOption["onFail"]["kind"],
  | CunningStrikeEquipmentGatedConditionSaveEffect["onFail"]["kind"]
  | CunningStrikeSizeGatedConditionSaveEffect["onFail"]["kind"]
>;
const CUNNING_STRIKE_REPEAT_SAVE_CADENCE = {
  end_of_target_turn: "endOfTargetTurn",
} as const satisfies Record<
  CunningStrikePoisonSurfaceOption["onFail"]["repeatSave"]["cadence"],
  CunningStrikeEquipmentGatedConditionSaveEffect["onFail"]["repeatSave"]["cadence"]
>;
const CUNNING_STRIKE_REPEAT_SAVE_SUCCESS = {
  end_condition: "endCondition",
} as const satisfies Record<
  CunningStrikePoisonSurfaceOption["onFail"]["repeatSave"]["onSuccess"],
  CunningStrikeEquipmentGatedConditionSaveEffect["onFail"]["repeatSave"]["onSuccess"]
>;
const CUNNING_STRIKE_MOVEMENT_TIMING = {
  immediately_after_attack: "immediatelyAfterAttack",
} as const satisfies Record<
  CunningStrikeWithdrawSurfaceOption["movement"]["timing"],
  CunningStrikePostDamageMovementEffect["movement"]["timing"]
>;
const CUNNING_STRIKE_MOVEMENT_DISTANCE_KIND = {
  half_speed: "halfSpeed",
} as const satisfies Record<
  CunningStrikeWithdrawSurfaceOption["movement"]["distance"]["kind"],
  CunningStrikePostDamageMovementEffect["movement"]["distance"]["kind"]
>;
const CUNNING_STRIKE_OPPORTUNITY_ATTACKS = {
  does_not_provoke: "doesNotProvoke",
} as const satisfies Record<
  CunningStrikeWithdrawSurfaceOption["movement"]["opportunityAttacks"],
  CunningStrikePostDamageMovementEffect["movement"]["opportunityAttacks"]
>;
const CUNNING_STRIKE_COVER_DEGREE = {
  three_quarters: "threeQuarters",
  total: "total",
} as const satisfies Record<
  CunningStrikeOptionGrantSurfaceOption["effect"]["ifTurnEndsBehindCover"][number],
  CunningStrikeHideInvisibleEndSuppressionEffect["ifTurnEndsBehindCover"][number]
>;
const CUNNING_STRIKE_OPTION_GRANT_PREREQUISITE_KIND = {
  hide_action_invisible_condition: "hideActionInvisibleCondition",
} as const satisfies Record<
  CunningStrikeOptionGrantSurfaceOption["prerequisite"]["kind"],
  CunningStrikeHideInvisibleEndSuppressionEffect["prerequisite"]["kind"]
>;
const CUNNING_STRIKE_OPTION_GRANT_CONDITION_SOURCE = {
  hide_action: "hideAction",
} as const satisfies Record<
  CunningStrikeOptionGrantSurfaceOption["effect"]["conditionSource"],
  CunningStrikeHideInvisibleEndSuppressionEffect["conditionSource"]
>;
const CUNNING_STRIKE_OPTION_GRANT_EFFECT_KIND = {
  suppress_attack_end_of_invisible_condition: "hideInvisibleEndSuppression",
} as const satisfies Record<
  CunningStrikeOptionGrantSurfaceOption["effect"]["kind"],
  CunningStrikeHideInvisibleEndSuppressionEffect["kind"]
>;
const CUNNING_STRIKE_TRIGGER_KIND = {
  deal_sneak_attack_damage: "dealSneakAttackDamage",
} as const satisfies Record<
  CunningStrikeMechanics["trigger"]["kind"],
  CunningStrikeProfile["trigger"]["kind"]
>;
const CUNNING_STRIKE_CHOICE_KIND = {
  choose_one: "chooseOne",
} as const satisfies Record<
  CunningStrikeMechanics["choice"]["kind"],
  CunningStrikeProfile["choice"]["kind"]
>;
const CUNNING_STRIKE_SAVE_DC_KIND = {
  class_feature_ability_save_dc: "classFeatureAbilitySaveDc",
} as const satisfies Record<
  CunningStrikeMechanics["effectSaveDc"]["kind"],
  CunningStrikeProfile["effectSaveDc"]["kind"]
>;

function cunningStrikeCostForSurfaceOption(option: {
  readonly cost: CunningStrikeSurfaceOption["cost"];
}): CunningStrikeDieCost {
  return {
    kind: CUNNING_STRIKE_COST_KIND[option.cost.kind],
    dice: option.cost.dice,
    dieSize: option.cost.dieSize,
  };
}

function cunningStrikePoisonDurationTicks(duration: {
  readonly amount: 1;
  readonly unit: "minute";
}): ElapsedTimeTicks {
  const ticks = elapsedTimeTicksFromTimeSpanDuration(duration);
  if (Result.isFailure(ticks)) {
    throw new Error("Expected a supported duration.");
  }
  return ticks.success;
}

function cunningStrikeEffectForSurfaceOption(
  option: CunningStrikeSurfaceOption,
): CunningStrikeOptionEffect {
  if ("requires" in option) {
    const durationTicks = cunningStrikePoisonDurationTicks(
      option.onFail.duration,
    );
    return {
      kind: "equipmentGatedConditionSave",
      requires: {
        kind: CUNNING_STRIKE_REQUIREMENT_KIND[option.requires.kind],
        equipment: {
          kind: option.requires.equipment.kind,
          toolId: option.requires.equipment.toolId,
        },
      },
      save: { ability: option.save.ability },
      onFail: {
        kind: CUNNING_STRIKE_CONDITION_EFFECT_KIND[option.onFail.kind],
        condition: option.onFail.condition,
        durationTicks,
        repeatSave: {
          cadence:
            CUNNING_STRIKE_REPEAT_SAVE_CADENCE[
              option.onFail.repeatSave.cadence
            ],
          onSuccess:
            CUNNING_STRIKE_REPEAT_SAVE_SUCCESS[
              option.onFail.repeatSave.onSuccess
            ],
        },
      },
    };
  }
  if ("target" in option) {
    return {
      kind: "sizeGatedConditionSave",
      target: { maxSize: option.target.maxSize },
      save: { ability: option.save.ability },
      onFail: {
        kind: CUNNING_STRIKE_CONDITION_EFFECT_KIND[option.onFail.kind],
        condition: option.onFail.condition,
      },
    };
  }
  if ("movement" in option) {
    return {
      kind: "postDamageMovement",
      movement: {
        timing: CUNNING_STRIKE_MOVEMENT_TIMING[option.movement.timing],
        distance: {
          kind: CUNNING_STRIKE_MOVEMENT_DISTANCE_KIND[
            option.movement.distance.kind
          ],
        },
        opportunityAttacks:
          CUNNING_STRIKE_OPPORTUNITY_ATTACKS[
            option.movement.opportunityAttacks
          ],
      },
    };
  }
  return option;
}

function cunningStrikeEffectForOptionGrantSurfaceOption(
  option: CunningStrikeOptionGrantSurfaceOption,
): CunningStrikeOptionEffect {
  return {
    kind: CUNNING_STRIKE_OPTION_GRANT_EFFECT_KIND[option.effect.kind],
    prerequisite: {
      kind: CUNNING_STRIKE_OPTION_GRANT_PREREQUISITE_KIND[
        option.prerequisite.kind
      ],
    },
    conditionSource:
      CUNNING_STRIKE_OPTION_GRANT_CONDITION_SOURCE[
        option.effect.conditionSource
      ],
    ifTurnEndsBehindCover: [
      CUNNING_STRIKE_COVER_DEGREE[option.effect.ifTurnEndsBehindCover[0]],
      CUNNING_STRIKE_COVER_DEGREE[option.effect.ifTurnEndsBehindCover[1]],
    ],
  };
}

function cunningStrikeOptionForSurfaceOption(
  option: CunningStrikeSurfaceOption,
): CunningStrikeOption {
  const cost = cunningStrikeCostForSurfaceOption(option);
  const effect = cunningStrikeEffectForSurfaceOption(option);
  return {
    selectionId: option.id,
    cost,
    effect,
  };
}

function cunningStrikeOptionForOptionGrantSurfaceOption(
  option: CunningStrikeOptionGrantSurfaceOption,
): CunningStrikeOption {
  const cost = cunningStrikeCostForSurfaceOption(option);
  const effect = cunningStrikeEffectForOptionGrantSurfaceOption(option);
  return {
    selectionId: option.id,
    cost,
    effect,
  };
}

function cunningStrikeOptionsForMechanics(
  mechanics: CunningStrikeMechanics,
): readonly CunningStrikeOption[] {
  return mechanics.options.map(cunningStrikeOptionForSurfaceOption);
}

type CunningStrikeSupportedUnitFeatureProfile = Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "cunningStrike" }
>;

function isCunningStrikeUnit(
  unit: AuthoredUnitSource,
): unit is CunningStrikeUnit {
  return (
    unit.kind === "class_feature" && unit.mechanics.family === "cunning_strike"
  );
}

function cunningStrikeProfileForAdmittedUnit(
  unit: CunningStrikeUnit,
): CunningStrikeSupportedUnitFeatureProfile;
function cunningStrikeProfileForAdmittedUnit(
  unit: CunningStrikeUnit,
  classLevels: readonly CharacterBattleClassLevel[],
): CunningStrikeSupportedUnitFeatureProfile | null;
function cunningStrikeProfileForAdmittedUnit(
  unit: CunningStrikeUnit,
  classLevels?: readonly CharacterBattleClassLevel[],
): CunningStrikeSupportedUnitFeatureProfile | null {
  if (classLevels !== undefined) {
    const classLevel = findCharacterClassLevel(classLevels, unit.className);
    /* v8 ignore start -- @preserve -- Unsupported character/profile pairing: admission requires the Rogue level at or above acquisition. */
    if (classLevel === undefined || classLevel < unit.acquiredAtLevel) {
      return null;
    }
    /* v8 ignore stop -- @preserve */
  }
  const mechanics = unit.mechanics;
  const options = cunningStrikeOptionsForMechanics(mechanics);
  return {
    kind: CUNNING_STRIKE_SUPPORT_PROFILE,
    unit,
    cunningStrike: {
      trigger: {
        kind: CUNNING_STRIKE_TRIGGER_KIND[mechanics.trigger.kind],
        sourceUnitId: mechanics.trigger.sourceUnitId,
      },
      choice: {
        kind: CUNNING_STRIKE_CHOICE_KIND[mechanics.choice.kind],
        maxOptions: mechanics.choice.maxOptions,
      },
      effectSaveDc: {
        kind: CUNNING_STRIKE_SAVE_DC_KIND[mechanics.effectSaveDc.kind],
        base: mechanics.effectSaveDc.base,
        ability: mechanics.effectSaveDc.ability,
      },
      options,
    },
  };
}

function cunningStrikeProfileForUnit(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): CunningStrikeSupportedUnitFeatureProfile | null {
  if (!isCunningStrikeUnit(unit)) {
    return null;
  }
  return cunningStrikeProfileForAdmittedUnit(unit, classLevels);
}

type CunningStrikeOptionGrantSupportedUnitFeatureProfile = Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "cunningStrikeOptionGrant" }
>;

function isCunningStrikeOptionGrantUnit(
  unit: AuthoredUnitSource,
): unit is CunningStrikeOptionGrantUnit {
  return (
    unit.kind === "class_feature" &&
    unit.mechanics.family === "cunning_strike_option_grant"
  );
}

function cunningStrikeOptionGrantProfileForAdmittedUnit(
  unit: CunningStrikeOptionGrantUnit,
): CunningStrikeOptionGrantSupportedUnitFeatureProfile {
  const option = cunningStrikeOptionForOptionGrantSurfaceOption(
    unit.mechanics.option,
  );
  return {
    kind: CUNNING_STRIKE_OPTION_GRANT_SUPPORT_PROFILE,
    unit,
    optionGrant: {
      sourceUnitId: unit.mechanics.sourceUnitId,
      option,
    },
  };
}

function cunningStrikeOptionGrantProfileForUnit(
  unit: AuthoredUnitSource,
): CunningStrikeOptionGrantSupportedUnitFeatureProfile | null {
  if (!isCunningStrikeOptionGrantUnit(unit)) {
    return null;
  }
  return cunningStrikeOptionGrantProfileForAdmittedUnit(unit);
}

const PALADIN_SACRED_WEAPON_ACTIVATION_COST_KIND = {
  standard_action: "standardAction",
} as const satisfies Record<
  PaladinSacredWeaponMechanics["activationCost"]["kind"],
  PaladinSacredWeaponProfile["activationCost"]["kind"]
>;
const PALADIN_SACRED_WEAPON_TARGET_KIND = {
  held_melee_weapon: "heldMeleeWeapon",
} as const satisfies Record<
  PaladinSacredWeaponMechanics["target"]["kind"],
  PaladinSacredWeaponProfile["target"]
>;
const PALADIN_SACRED_WEAPON_DURATION_END = {
  use_feature_again: "useFeatureAgain",
  dismiss_no_action: "dismissNoAction",
  not_carrying_weapon: "notCarryingWeapon",
} as const satisfies Record<
  PaladinSacredWeaponMechanics["duration"]["endsOn"][number],
  PaladinSacredWeaponProfile["duration"]["endsOn"][number]
>;
const PALADIN_SACRED_WEAPON_ATTACK_ROLL_BONUS_KIND = {
  ability_modifier: "abilityModifier",
} as const satisfies Record<
  PaladinSacredWeaponMechanics["attackRollBonus"]["kind"],
  PaladinSacredWeaponProfile["attackRollBonus"]["kind"]
>;
const PALADIN_SACRED_WEAPON_ATTACK_ROLL_APPLICATION = {
  imbued_weapon_attack_rolls: "imbuedWeaponAttackRolls",
} as const satisfies Record<
  PaladinSacredWeaponMechanics["attackRollBonus"]["appliesTo"],
  PaladinSacredWeaponProfile["attackRollBonus"]["appliesTo"]
>;

function paladinSacredWeaponDurationEnds(
  endsOn: PaladinSacredWeaponMechanics["duration"]["endsOn"],
): PaladinSacredWeaponProfile["duration"]["endsOn"] {
  return [
    PALADIN_SACRED_WEAPON_DURATION_END[endsOn[0]],
    PALADIN_SACRED_WEAPON_DURATION_END[endsOn[1]],
    PALADIN_SACRED_WEAPON_DURATION_END[endsOn[2]],
  ];
}

type PaladinSacredWeaponSupportedUnitFeatureProfile = Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "paladinSacredWeapon" }
>;

function isPaladinSacredWeaponUnit(
  unit: AuthoredUnitSource,
): unit is PaladinSacredWeaponUnit {
  return (
    unit.kind === "class_feature" && unit.mechanics.family === "sacred_weapon"
  );
}

function paladinSacredWeaponProfileForAdmittedUnit(
  unit: PaladinSacredWeaponUnit,
): PaladinSacredWeaponSupportedUnitFeatureProfile {
  const mechanics = unit.mechanics;
  return {
    kind: "paladinSacredWeapon",
    unit,
    sacredWeapon: {
      activationCost: {
        kind: PALADIN_SACRED_WEAPON_ACTIVATION_COST_KIND[
          mechanics.activationCost.kind
        ],
        action: mechanics.activationCost.action,
      },
      spends: {
        resourceUnitId: mechanics.spends.resourceUnitId,
        amount: mechanics.spends.amount,
      },
      target: PALADIN_SACRED_WEAPON_TARGET_KIND[mechanics.target.kind],
      duration: {
        unit: mechanics.duration.unit,
        amount: mechanics.duration.amount,
        endsOn: paladinSacredWeaponDurationEnds(mechanics.duration.endsOn),
      },
      attackRollBonus: {
        kind: PALADIN_SACRED_WEAPON_ATTACK_ROLL_BONUS_KIND[
          mechanics.attackRollBonus.kind
        ],
        ability: mechanics.attackRollBonus.ability,
        minimum: mechanics.attackRollBonus.minimum,
        appliesTo:
          PALADIN_SACRED_WEAPON_ATTACK_ROLL_APPLICATION[
            mechanics.attackRollBonus.appliesTo
          ],
      },
      hitDamageTypeChoice: mechanics.hitDamageType.choice,
      light: {
        brightRadiusFeet: movementFeet(mechanics.light.brightRadiusFeet),
        dimAdditionalFeet: movementFeet(mechanics.light.dimAdditionalFeet),
      },
    },
  };
}

function paladinSacredWeaponProfileForUnit(
  unit: AuthoredUnitSource,
): PaladinSacredWeaponSupportedUnitFeatureProfile | null {
  return isPaladinSacredWeaponUnit(unit)
    ? paladinSacredWeaponProfileForAdmittedUnit(unit)
    : null;
}

type PaladinDivineSenseSupportedUnitFeatureProfile = Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "paladinDivineSense" }
>;

function isPaladinDivineSenseUnit(
  unit: AuthoredUnitSource,
): unit is PaladinDivineSenseUnit {
  return (
    unit.kind === "class_feature" && unit.mechanics.family === "divine_sense"
  );
}

function paladinDivineSenseProfileForAdmittedUnit(
  unit: PaladinDivineSenseUnit,
): PaladinDivineSenseSupportedUnitFeatureProfile {
  const { spends, duration, sense } = unit.mechanics;
  return {
    kind: "paladinDivineSense",
    unit,
    divineSense: {
      activationCost: { kind: "bonusAction" },
      spends: { resourceUnitId: spends.resourceUnitId, amount: spends.amount },
      duration: {
        unit: duration.unit,
        amount: duration.amount,
        endsOn: duration.endsOn,
      },
      creatureTypes: sense.creatureTypes,
      radiusFeet: movementFeet(sense.radiusFeet),
    },
  };
}

function paladinDivineSenseProfileForUnit(
  unit: AuthoredUnitSource,
): PaladinDivineSenseSupportedUnitFeatureProfile | null {
  return isPaladinDivineSenseUnit(unit)
    ? paladinDivineSenseProfileForAdmittedUnit(unit)
    : null;
}

function huntersPreyAdmittedMechanicsProfileForUnit(
  unit: BattleUnitSupportSource,
): HuntersPreyAdmittedMechanicsProfile | null {
  if (
    isClassicNonSrdMechanicsUnit(unit) ||
    unit.kind !== "class_feature" ||
    unit.className !== "ranger" ||
    unit.mechanics.family !== "hunters_prey"
  ) {
    return null;
  }
  const mechanics = unit.mechanics;
  const woundedTargetWeaponDamage = mechanics.options.find(
    (option) =>
      "targetPredicate" in option &&
      "damage" in option &&
      attackOutcomeTriggerFiresOnlyFor(
        attackOutcomeTriggerForAuthoredTrigger(option.trigger),
        "attackHit",
        { attackSource: "weapon", target: "creature" },
      ) &&
      option.targetPredicate === "missing_any_hit_points" &&
      option.usageLimit.kind === "once_per_turn" &&
      option.damage.kind === "add_attack_damage_dice" &&
      option.damage.dice.dice === 1 &&
      option.damage.dice.dieSize === 8 &&
      option.damage.damageType === "same_as_attack",
  );
  const nearbyDifferentTargetSameWeaponAttack = mechanics.options
    .flatMap((option) => ("followUpAttack" in option ? [option] : []))
    .find(
      (option) =>
        attackOutcomeTriggerFiresOnlyFor(
          attackOutcomeTriggerForAuthoredTrigger(option.trigger),
          "attackMade",
          { attackSource: "weapon", turn: "attackersTurn" },
        ) &&
        option.usageLimit.kind === "once_per_turn" &&
        followUpAttackAsksTargetFact(
          battleFollowUpAttack(option.followUpAttack),
          HORDE_BREAKER_SECOND_TARGET_FACT_QUESTION,
        ),
    );
  if (
    mechanics.choice.kind !== "choose_one" ||
    mechanics.choice.replaceOn !== "short_or_long_rest" ||
    mechanics.options.length !== 2 ||
    woundedTargetWeaponDamage === undefined ||
    nearbyDifferentTargetSameWeaponAttack === undefined
  ) {
    return null;
  }
  return {
    woundedTargetWeaponDamage: {
      kind: "woundedTargetWeaponDamage",
      trigger: attackOutcomeTriggerForAuthoredTrigger(
        woundedTargetWeaponDamage.trigger,
      ),
      targetPredicate: "missingAnyHitPoints",
      usageLimit: "oncePerTurn",
      damage: {
        kind: "addAttackDamageDice",
        dice: { dice: 1, dieSize: 8 },
        damageType: "sameAsAttack",
      },
    },
    nearbyDifferentTargetSameWeaponAttack: {
      kind: "nearbyDifferentTargetSameWeaponAttack",
      trigger: attackOutcomeTriggerForAuthoredTrigger(
        nearbyDifferentTargetSameWeaponAttack.trigger,
      ),
      usageLimit: "oncePerTurn",
      followUpAttack: battleFollowUpAttack(
        nearbyDifferentTargetSameWeaponAttack.followUpAttack,
      ),
    },
  };
}

const ROGUE_STEADY_AIM_ACTIVATION_COST_KIND = {
  bonus_action: "bonusAction",
} as const satisfies Record<
  RogueSteadyAimMechanics["activationCost"]["kind"],
  RogueSteadyAimProfile["activationCost"]["kind"]
>;
const ROGUE_STEADY_AIM_PRECONDITION_KIND = {
  no_movement_this_turn: "noMovementThisTurn",
} as const satisfies Record<
  RogueSteadyAimMechanics["precondition"]["kind"],
  RogueSteadyAimProfile["precondition"]
>;
const ROGUE_STEADY_AIM_ATTACK_ROLL_APPLICATION = {
  next_attack_roll_current_turn: "nextAttackRollCurrentTurn",
} as const satisfies Record<
  RogueSteadyAimMechanics["attackRoll"]["appliesTo"],
  RogueSteadyAimProfile["attackRoll"]["appliesTo"]
>;
const ROGUE_STEADY_AIM_SPEED_KIND = {
  set_to_zero: "setToZero",
} as const satisfies Record<
  RogueSteadyAimMechanics["speed"]["kind"],
  RogueSteadyAimProfile["speed"]["kind"]
>;
const ROGUE_STEADY_AIM_SPEED_DURATION = {
  end_of_current_turn: "endOfCurrentTurn",
} as const satisfies Record<
  RogueSteadyAimMechanics["speed"]["until"],
  RogueSteadyAimProfile["speed"]["until"]
>;

type RogueSteadyAimSupportedUnitFeatureProfile = Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "rogueSteadyAim" }
>;

function isRogueSteadyAimUnit(
  unit: AuthoredUnitSource,
): unit is RogueSteadyAimUnit {
  return (
    unit.kind === "class_feature" && unit.mechanics.family === "steady_aim"
  );
}

function rogueSteadyAimProfileForAdmittedUnit(
  unit: RogueSteadyAimUnit,
): RogueSteadyAimSupportedUnitFeatureProfile {
  const mechanics = unit.mechanics;
  return {
    kind: "rogueSteadyAim",
    unit,
    steadyAim: {
      activationCost: {
        kind: ROGUE_STEADY_AIM_ACTIVATION_COST_KIND[
          mechanics.activationCost.kind
        ],
      },
      precondition:
        ROGUE_STEADY_AIM_PRECONDITION_KIND[mechanics.precondition.kind],
      attackRoll: {
        mode: mechanics.attackRoll.mode,
        appliesTo:
          ROGUE_STEADY_AIM_ATTACK_ROLL_APPLICATION[
            mechanics.attackRoll.appliesTo
          ],
      },
      speed: {
        kind: ROGUE_STEADY_AIM_SPEED_KIND[mechanics.speed.kind],
        until: ROGUE_STEADY_AIM_SPEED_DURATION[mechanics.speed.until],
      },
    },
  };
}

function rogueSteadyAimProfileForUnit(
  unit: AuthoredUnitSource,
): RogueSteadyAimSupportedUnitFeatureProfile | null {
  return isRogueSteadyAimUnit(unit)
    ? rogueSteadyAimProfileForAdmittedUnit(unit)
    : null;
}

const POTENT_CANTRIP_DAMAGE_KIND = {
  half_spell_damage_if_any: "halfSpellDamageIfAny",
} as const satisfies Record<
  PotentCantripMechanics["damage"]["kind"],
  PotentCantripProfile["damage"]
>;

type PotentCantripSupportedUnitFeatureProfile = Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "potentCantrip" }
>;

function isPotentCantripUnit(
  unit: AuthoredUnitSource,
): unit is PotentCantripUnit {
  return (
    unit.kind === "class_feature" && unit.mechanics.family === "potent_cantrip"
  );
}

/**
 * The half damage lands on the spell's target creature, and battle resolves a
 * missed spell attack against an object without one, so each trigger must
 * name a creature target.
 */
function potentCantripProfileForAdmittedUnit(
  unit: PotentCantripUnit,
): PotentCantripSupportedUnitFeatureProfile | null {
  const mechanics = unit.mechanics;
  if (
    !mechanics.triggers.every(({ filter }) => filter?.target === "creature")
  ) {
    return null;
  }
  return {
    kind: "potentCantrip",
    unit,
    potentCantrip: {
      triggers: [
        spellOutcomeTrigger(mechanics.triggers[0]),
        ...mechanics.triggers.slice(1).map(spellOutcomeTrigger),
      ],
      damage: POTENT_CANTRIP_DAMAGE_KIND[mechanics.damage.kind],
      additionalEffect: mechanics.additionalEffect,
    },
  };
}

function potentCantripProfileForUnit(
  unit: AuthoredUnitSource,
): PotentCantripSupportedUnitFeatureProfile | null {
  return isPotentCantripUnit(unit)
    ? potentCantripProfileForAdmittedUnit(unit)
    : null;
}

function cantripFeatureProfileForUnit(
  unit: AuthoredUnitSource,
): SupportedUnitFeatureProfile | null {
  return (
    potentCantripProfileForUnit(unit) ??
    classCantripDamageModifierProfileForUnit(unit)
  );
}

function classCantripDamageModifierProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "classCantripDamageModifier" }
> | null {
  return unit.kind === "class_feature" &&
    unit.mechanics.family === "class_cantrip_damage_ability_modifier"
    ? {
        kind: CLASS_CANTRIP_DAMAGE_MODIFIER_SUPPORT_PROFILE,
        unit,
        classCantripDamageModifier: {
          className: unit.mechanics.cantripSourceClassName,
          ability: unit.mechanics.ability,
          ...(unit.mechanics.improvement === undefined
            ? {}
            : {
                improvement: classCantripImprovementProfile(
                  unit.mechanics.improvement,
                ),
              }),
        },
      }
    : null;
}

function classCantripImprovementProfile(
  improvement: NonNullable<
    ClassCantripDamageAbilityModifierMechanics["improvement"]
  >,
): ClassCantripImprovementProfile {
  return Match.value(improvement).pipe(
    Match.discriminatorsExhaustive("kind")({
      cantrip_range_increase: ({ kind: _kind, ...range }) => ({
        kind: "rangeIncrease" as const,
        ...range,
      }),
      cantrip_damage_temporary_hit_points: ({ kind: _kind, ...grant }) => ({
        kind: "damageTemporaryHitPoints" as const,
        ...grant,
      }),
    }),
  );
}

const GRAPPLER_PUNCH_AND_GRAB_TRIGGER = {
  attack_action_unarmed_strike_hit_on_turn:
    "attackActionUnarmedStrikeHitOnTurn",
} as const satisfies Record<
  GrapplerMechanics["punchAndGrab"]["trigger"],
  GrapplerProfile["punchAndGrab"]["trigger"]
>;
const GRAPPLER_PUNCH_AND_GRAB_OPTION = {
  damage: "damage",
  grapple: "grapple",
} as const satisfies Record<
  GrapplerMechanics["punchAndGrab"]["options"][number],
  GrapplerProfile["punchAndGrab"]["options"][number]
>;
const GRAPPLER_PUNCH_AND_GRAB_USAGE_LIMIT = {
  once_per_turn: "oncePerTurn",
} as const satisfies Record<
  GrapplerMechanics["punchAndGrab"]["usageLimit"]["kind"],
  GrapplerProfile["punchAndGrab"]["usageLimit"]
>;
const GRAPPLER_ATTACK_ADVANTAGE_TARGET = {
  creature_grappled_by_you: "creatureGrappledByYou",
} as const satisfies Record<
  GrapplerMechanics["attackAdvantage"]["target"],
  GrapplerProfile["attackAdvantage"]["target"]
>;
const GRAPPLER_FAST_WRESTLER_MOVEMENT_COST = {
  no_extra_grapple_drag_cost: "noExtraGrappleDragCost",
} as const satisfies Record<
  GrapplerMechanics["fastWrestler"]["movementCost"],
  GrapplerProfile["fastWrestler"]["movementCost"]
>;
const GRAPPLER_FAST_WRESTLER_TARGET_SIZE = {
  your_size_or_smaller: "yourSizeOrSmaller",
} as const satisfies Record<
  GrapplerMechanics["fastWrestler"]["targetSize"],
  GrapplerProfile["fastWrestler"]["targetSize"]
>;

function grapplerPunchAndGrabOptions(
  options: GrapplerMechanics["punchAndGrab"]["options"],
): GrapplerProfile["punchAndGrab"]["options"] {
  return [
    GRAPPLER_PUNCH_AND_GRAB_OPTION[options[0]],
    GRAPPLER_PUNCH_AND_GRAB_OPTION[options[1]],
  ];
}

type GrapplerSupportedUnitFeatureProfile = Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "grappler" }
>;

function isGrapplerUnit(unit: AuthoredUnitSource): unit is GrapplerUnit {
  return unit.kind === "feat" && unit.mechanics.family === "grappler";
}

function grapplerProfileForAdmittedUnit(
  unit: GrapplerUnit,
): GrapplerSupportedUnitFeatureProfile {
  const mechanics = unit.mechanics;
  return {
    kind: GRAPPLER_SUPPORT_PROFILE,
    unit,
    grappler: {
      punchAndGrab: {
        trigger:
          GRAPPLER_PUNCH_AND_GRAB_TRIGGER[mechanics.punchAndGrab.trigger],
        options: grapplerPunchAndGrabOptions(mechanics.punchAndGrab.options),
        usageLimit:
          GRAPPLER_PUNCH_AND_GRAB_USAGE_LIMIT[
            mechanics.punchAndGrab.usageLimit.kind
          ],
      },
      attackAdvantage: {
        mode: mechanics.attackAdvantage.mode,
        target:
          GRAPPLER_ATTACK_ADVANTAGE_TARGET[mechanics.attackAdvantage.target],
      },
      fastWrestler: {
        movementCost:
          GRAPPLER_FAST_WRESTLER_MOVEMENT_COST[
            mechanics.fastWrestler.movementCost
          ],
        targetSize:
          GRAPPLER_FAST_WRESTLER_TARGET_SIZE[mechanics.fastWrestler.targetSize],
      },
    },
  };
}

function grapplerProfileForUnit(
  unit: AuthoredUnitSource,
): GrapplerSupportedUnitFeatureProfile | null {
  return isGrapplerUnit(unit) ? grapplerProfileForAdmittedUnit(unit) : null;
}

export function battleGrapplerSupportForUnit(
  unit: AuthoredUnitSource,
): BattleGrapplerSupport {
  if (!isGrapplerUnit(unit)) {
    return null;
  }
  const profile = grapplerProfileForAdmittedUnit(unit);
  return { kind: GRAPPLER_SUPPORT_PROFILE, grappler: profile.grappler };
}

export function battleBrutalStrikeSupportForUnit(
  unit: AuthoredUnitSource,
): BattleBrutalStrikeSupport {
  if (!isBrutalStrikeUnit(unit)) {
    return null;
  }
  return battleBrutalStrikeSupportForAdmittedUnit(unit);
}

const BRUTAL_STRIKE_DAMAGE_TYPE = {
  same_as_attack: "sameAsAttack",
} as const satisfies Record<
  BrutalStrikeMechanics["damage"]["damageType"],
  BrutalStrikeProfile["damage"]["damageType"]
>;
type BrutalStrikeSelfMovementKey =
  `${BrutalStrikeMechanics["options"][0]["selfMovement"]["kind"]}:${BrutalStrikeMechanics["options"][0]["selfMovement"]["opportunityAttacks"]}`;
const BRUTAL_STRIKE_SELF_MOVEMENT_KIND = {
  "move_toward_target:does_not_provoke":
    "moveTowardTargetWithoutOpportunityAttacks",
} as const satisfies Record<
  BrutalStrikeSelfMovementKey,
  BrutalStrikeProfile["options"][0]["effect"]["selfMovement"]["kind"]
>;
const BRUTAL_STRIKE_SELF_MOVEMENT_DISTANCE = {
  half_speed: "halfSpeed",
} as const satisfies Record<
  BrutalStrikeMechanics["options"][0]["selfMovement"]["distance"]["kind"],
  BrutalStrikeProfile["options"][0]["effect"]["selfMovement"]["distance"]
>;
const BRUTAL_STRIKE_HAMSTRING_STACKING = {
  most_recent_only: "mostRecentOnly",
} as const satisfies Record<
  BrutalStrikeMechanics["options"][1]["speedPenalty"]["stacking"],
  BrutalStrikeProfile["options"][1]["effect"]["stacking"]
>;
const BRUTAL_STRIKE_HAMSTRING_EXPIRATION = {
  start_of_your_next_turn: "startOfYourNextTurn",
} as const satisfies Record<
  BrutalStrikeMechanics["options"][1]["speedPenalty"]["until"],
  BrutalStrikeProfile["options"][1]["effect"]["expires"]
>;

function brutalStrikeSelfMovementKind(
  selfMovement: BrutalStrikeMechanics["options"][0]["selfMovement"],
): BrutalStrikeProfile["options"][0]["effect"]["selfMovement"]["kind"] {
  return BRUTAL_STRIKE_SELF_MOVEMENT_KIND[
    `${selfMovement.kind}:${selfMovement.opportunityAttacks}`
  ];
}

function brutalStrikeOptions(
  options: BrutalStrikeMechanics["options"],
): BrutalStrikeProfile["options"] {
  const forceful = options[0];
  const hamstring = options[1];
  return [
    {
      selectionId: forceful.id,
      effect: {
        kind: "forcefulBlow",
        pushFeet: movementFeet(forceful.forcedMovement.feet),
        selfMovement: {
          kind: brutalStrikeSelfMovementKind(forceful.selfMovement),
          distance:
            BRUTAL_STRIKE_SELF_MOVEMENT_DISTANCE[
              forceful.selfMovement.distance.kind
            ],
        },
      },
    },
    {
      selectionId: hamstring.id,
      effect: {
        kind: "hamstringBlow",
        deltaFeet: movementDeltaFeet(-hamstring.speedPenalty.feet),
        stacking:
          BRUTAL_STRIKE_HAMSTRING_STACKING[hamstring.speedPenalty.stacking],
        expires:
          BRUTAL_STRIKE_HAMSTRING_EXPIRATION[hamstring.speedPenalty.until],
      },
    },
  ];
}

function isBrutalStrikeUnit(
  unit: AuthoredUnitSource,
): unit is BrutalStrikeUnit {
  return (
    unit.kind === "class_feature" && unit.mechanics.family === "brutal_strike"
  );
}

/**
 * Brutal Strike acts on "one Strength-based attack roll of your choice on your
 * turn", so it admits only a trigger that fires at the hit of a Strength-based
 * attack on the attacker's turn.
 */
function battleBrutalStrikeSupportForAdmittedUnit(
  unit: BrutalStrikeUnit,
): BattleBrutalStrikeSupportProfile | "unsupported" {
  const mechanics = unit.mechanics;
  const trigger = attackOutcomeTriggerForAuthoredTrigger(mechanics.trigger);
  if (
    !attackOutcomeTriggerFiresOnlyFor(trigger, "attackHit", {
      attackAbility: "str",
      turn: "attackersTurn",
    })
  ) {
    return "unsupported";
  }
  return {
    kind: BRUTAL_STRIKE_SUPPORT_PROFILE,
    brutalStrike: {
      trigger,
      chosenAttackRoll: {
        advantageForgone: mechanics.chosenAttackRoll.advantageForgone,
        attackMustNotHaveDisadvantage:
          mechanics.chosenAttackRoll.attackMustNotHaveDisadvantage,
      },
      damage: {
        dice: mechanics.damage.dice.dice,
        dieSize: mechanics.damage.dice.dieSize,
        damageType: BRUTAL_STRIKE_DAMAGE_TYPE[mechanics.damage.damageType],
      },
      options: brutalStrikeOptions(mechanics.options),
    },
  };
}

export function battleBardicInspirationGrantSupportForUnit(
  unit: AuthoredUnitSource,
): typeof BARDIC_INSPIRATION_GRANT_SUPPORT_PROFILE | "unsupported" | null {
  const profile = parseBardicInspirationGrantUnitFeatureProfile(unit, [
    { className: "bard", level: classLevel(1) },
  ]);
  if (profile !== null) {
    return BARDIC_INSPIRATION_GRANT_SUPPORT_PROFILE;
  }
  return unit.kind === "class_feature" &&
    unit.mechanics.family === "activation" &&
    unit.mechanics.phases.some((phase) =>
      "effects" in phase
        ? phase.effects?.some((effect) => effect.kind === "grant_die_token") ===
          true
        : false,
    )
    ? "unsupported"
    : null;
}

export function battleDruidWildShapeKnownFormSupportForUnit(
  unit: AuthoredUnitSource,
): BattleDruidWildShapeKnownFormSupport {
  return Match.value(admitDruidWildShapeProcedure(unit)).pipe(
    Match.when({ tag: "notBattleOwned" }, () => null),
    Match.when({ tag: "rejected" }, () => "unsupported" as const),
    Match.when({ tag: "admitted" }, ({ projection }) =>
      druidWildShapeKnownFormProfileForTemplate(
        projection.procedure,
        classLevel(
          projection.procedure.binding.requirements.classLevel.minimumLevel,
        ),
      ),
    ),
    Match.exhaustive,
  );
}

export function battleDruidWildCompanionSpellCastSupportForUnit(
  unit: AuthoredUnitSource,
):
  | typeof DRUID_WILD_COMPANION_SPELL_CAST_SUPPORT_PROFILE
  | "unsupported"
  | null {
  if (
    unit.kind !== "class_feature" ||
    unit.className !== "druid" ||
    unit.mechanics.family !== "druid_wild_companion_spell_cast"
  ) {
    return null;
  }
  /* v8 ignore start -- @preserve -- Malformed Wild Companion Surface mechanics are rejected at profile admission; canonical synthetic fixture projection is covered. */
  return (
    // authored-id-dispatch-allow: battle-runtime-unit-feature-support-profile-boundary
    unit.mechanics.spellId === "find_familiar" &&
      unit.mechanics.activationCost.kind === "standard_action" &&
      unit.mechanics.activationCost.action === "magic" &&
      unit.mechanics.componentOverride.material === "not_required" &&
      unit.mechanics.spellModeOverride.kind ===
        "fixed_creature_type_mode_option" &&
      // authored-id-dispatch-allow: battle-runtime-unit-feature-support-profile-boundary
      unit.mechanics.spellModeOverride.optionId === "fey"
      ? DRUID_WILD_COMPANION_SPELL_CAST_SUPPORT_PROFILE
      : "unsupported"
  );
  /* v8 ignore stop -- @preserve */
}

function battleDruidWildShapeKnownFormSupportForUnitAtClassLevels(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): BattleDruidWildShapeKnownFormSupport {
  return Match.value(admitDruidWildShapeProcedure(unit)).pipe(
    Match.when({ tag: "notBattleOwned" }, () => null),
    Match.when({ tag: "rejected" }, () => "unsupported" as const),
    Match.when({ tag: "admitted" }, ({ projection }) => {
      const classLevelRequirement =
        projection.procedure.binding.requirements.classLevel;
      const actualClassLevel = findCharacterClassLevel(
        classLevels,
        classLevelRequirement.className,
      );
      return actualClassLevel === undefined ||
        actualClassLevel < classLevelRequirement.minimumLevel
        ? null
        : druidWildShapeKnownFormProfileForTemplate(
            projection.procedure,
            actualClassLevel,
          );
    }),
    Match.exhaustive,
  );
}

function battleTacticalMasterReplacementSupportForUnitAtClassLevels(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): BattleTacticalMasterReplacementSupport {
  if (unit.kind !== "class_feature") {
    return null;
  }
  const support = battleTacticalMasterReplacementSupportForUnit(unit);
  if (support === null || support === "unsupported") {
    return support;
  }
  const actualClassLevel = findCharacterClassLevel(classLevels, unit.className);
  return actualClassLevel === undefined ||
    Number(actualClassLevel) < unit.acquiredAtLevel
    ? null
    : support;
}

export function battleTacticalMasterReplacementSupportForUnit(
  unit: AuthoredUnitSource,
): BattleTacticalMasterReplacementSupport {
  if (
    unit.kind !== "class_feature" ||
    unit.className !== "fighter" ||
    unit.mechanics.family !== "weapon_mastery_property_replacement" ||
    !("replacement" in unit.mechanics)
  ) {
    return null;
  }
  const mechanics = unit.mechanics;
  /* v8 ignore start -- @preserve -- Malformed Tactical Master replacement mechanics are rejected at profile admission; the canonical mastery-choice projection is covered. */
  const trigger = attackOutcomeTriggerForAuthoredTrigger(mechanics.trigger);
  const supported =
    attackOutcomeTriggerFiresOnlyFor(trigger, "attackMade", {
      attackSource: "weapon",
      weaponMastery: "usable",
    }) &&
    mechanics.replacement.timing === "for_that_attack" &&
    TACTICAL_MASTER_REPLACEMENT_MASTERY_PROPERTIES.length ===
      mechanics.replacement.chooseOne.length &&
    TACTICAL_MASTER_REPLACEMENT_MASTERY_PROPERTIES.every(
      (property, index) => mechanics.replacement.chooseOne[index] === property,
    );
  return supported
    ? {
        kind: TACTICAL_MASTER_REPLACEMENT_SUPPORT_PROFILE,
        trigger,
        replacementProperties: TACTICAL_MASTER_REPLACEMENT_MASTERY_PROPERTIES,
      }
    : "unsupported";
  /* v8 ignore stop -- @preserve */
}

function parseBattleUnitSupportClassLevels(
  classLevels: readonly CharacterBattleClassLevelInit[],
): readonly CharacterBattleClassLevel[] {
  return classLevels.map((entry) => ({
    className: entry.className,
    level: classLevel(entry.level),
  }));
}

function parseDruidWildShapeKnownFormUnitFeatureProfile(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "druidWildShapeKnownForm" }
> | null {
  const support = battleDruidWildShapeKnownFormSupportForUnitAtClassLevels(
    unit,
    classLevels,
  );
  if (support === null || support === "unsupported") {
    return null;
  }
  return { ...support, unit };
}

function druidWildShapeKnownFormProfileForTemplate(
  template: DruidWildShapeProcedureTemplate,
  classLevel: ClassLevel,
): BattleDruidWildShapeKnownFormSupportProfile {
  const knownFormRoster = template.knownFormRoster;
  return {
    kind: DRUID_WILD_SHAPE_KNOWN_FORM_SUPPORT_PROFILE,
    classLevel,
    knownFormRoster: {
      creatureType: knownFormRoster.creatureType,
      count: classLevelTotalChoicesAtLevel(
        knownFormRoster.count.levels,
        classLevel,
      ),
      maxChallengeRating: thresholdTierNumberAtClassLevel(
        knownFormRoster.maxChallengeRating,
        classLevel,
      ),
      flySpeed:
        Number(classLevel) >= knownFormRoster.flySpeed.atLevel
          ? "allowed"
          : "forbidden",
    },
  };
}

function classLevelTotalChoicesAtLevel(
  levels: DruidWildShapeProcedureTemplate["knownFormRoster"]["count"]["levels"],
  classLevel: ClassLevel,
): number {
  return levels.reduce(
    (total, tier) => (Number(classLevel) >= tier.atLevel ? tier.total : total),
    0,
  );
}

function thresholdTierNumberAtClassLevel(
  threshold: DruidWildShapeProcedureTemplate["knownFormRoster"]["maxChallengeRating"],
  classLevel: ClassLevel,
): number {
  return threshold.tiers.reduce<number>(
    (value, tier) => (Number(classLevel) >= tier.atLevel ? tier.value : value),
    threshold.base,
  );
}

// SRD 5.2.1 Lay On Hands (classes.md:5621-5625): a Bonus Action touch that
// restores Hit Points from a pool of healing, or spends points from it to end
// a condition. A touch is made "within their reach" (spells.md:185), and "A
// creature has a reach of 5 feet unless a rule says otherwise"
// (rules-glossary.md:1193).
const TOUCH_RANGE_FEET = 5;

type ClassFeatureActivationMechanics = MechanicsFamilyMember<
  ClassFeatureUnit["mechanics"],
  "activation"
>;

export function touchHealingPoolProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "touchHealingPool" }
> | null {
  const effects = touchHealingPoolEffects(unit);
  if (effects === null) return null;
  const [healing, ...removals] = effects;
  if (healing === undefined || !healsWithThePointsSpent(healing)) return null;
  const conditionRemovals = touchHealingPoolConditionRemovals(removals);
  return conditionRemovals === null
    ? null
    : {
        kind: "touchHealingPool",
        unit,
        rangeFeet: movementFeet(TOUCH_RANGE_FEET),
        conditionRemovals,
      };
}

/** The effects of a class feature's Bonus Action touch paid from a charge pool per class level. */
function touchHealingPoolEffects(
  unit: AuthoredUnitSource,
): readonly AreaDirectEffectAtom[] | null {
  if (unit.kind !== "class_feature" || unit.mechanics.family !== "activation") {
    return null;
  }
  return touchHealingPoolActivation(unit.mechanics)
    ? directHolePhaseEffects(unit.mechanics.phases)
    : null;
}

function touchHealingPoolActivation(
  mechanics: ClassFeatureActivationMechanics,
): boolean {
  return (
    mechanics.activationCost.kind === "bonus_action" &&
    mechanics.range?.kind === "touch" &&
    mechanics.resetCadence?.kind === "long_rest" &&
    chargePoolPerClassLevel(mechanics.resource)
  );
}

function chargePoolPerClassLevel(
  resource: ClassFeatureActivationMechanics["resource"],
): boolean {
  return (
    resource?.kind === "charge_pool" &&
    resource.cap.kind === "linear_per_level" &&
    resource.cap.axis === "class"
  );
}

function directHolePhaseEffects(
  phases: ClassFeatureActivationMechanics["phases"],
): readonly AreaDirectEffectAtom[] | null {
  const [phase, ...otherPhases] = phases;
  if (
    otherPhases.length > 0 ||
    phase?.kind !== "direct" ||
    phase.attachment.kind !== "hole"
  ) {
    return null;
  }
  return phase.effects ?? null;
}

function healsWithThePointsSpent(effect: AreaDirectEffectAtom): boolean {
  return (
    effect.kind === "heal_hp" &&
    effect.target === "target_creature" &&
    effect.amount.kind === "resource_spent"
  );
}

/** Each condition the touch can end and its pool cost, or null if another effect follows the healing. */
function touchHealingPoolConditionRemovals(
  effects: readonly AreaDirectEffectAtom[],
): TouchHealingPoolConditionRemoval[] | null {
  const conditionRemovals: TouchHealingPoolConditionRemoval[] = [];
  for (const effect of effects) {
    if (
      effect.kind !== "remove_condition" ||
      typeof effect.condition !== "string" ||
      effect.condition === "exhaustion" ||
      effect.poolCost === undefined
    ) {
      return null;
    }
    conditionRemovals.push({
      condition: effect.condition,
      points: resourceCount(effect.poolCost),
    });
  }
  return conditionRemovals;
}

function parseBardicInspirationGrantUnitFeatureProfile(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "bardicInspirationGrant" }
> | null {
  /* v8 ignore start -- @preserve -- Unsupported structured input: Bardic Inspiration grant execution is admitted only from a Bard class-feature record. */
  if (unit.kind !== "class_feature" || unit.className !== "bard") {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const classLevel = findCharacterClassLevel(classLevels, unit.className);
  /* v8 ignore start -- @preserve -- Unsupported character/profile pairing: admission requires the Bard level at or above acquisition. */
  if (classLevel === undefined || classLevel < unit.acquiredAtLevel) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Unsupported structured input: Bardic Inspiration grant owns activation mechanics; other mechanics families are rejected before projection. */
  if (unit.mechanics.family !== "activation") {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const mechanics = unit.mechanics;
  const range = mechanics.range;
  /* v8 ignore start -- @preserve -- Unsupported structured input: this profile owns the exact Bonus Action, 60-foot target, Charisma use-count, Long Rest, one-phase activation shape. */
  if (
    mechanics.activationCost.kind !== "bonus_action" ||
    range === undefined ||
    range.kind !== "point" ||
    range.feet !== BARDIC_INSPIRATION_RANGE_FEET ||
    mechanics.resource?.kind !== "use_count" ||
    mechanics.resource.cap.kind !== "ability_modifier" ||
    mechanics.resource.cap.ability !== "cha" ||
    mechanics.resource.cap.minimum !== 1 ||
    mechanics.resetCadence?.kind !== "long_rest" ||
    mechanics.phases.length !== 1
  ) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const phase = mechanics.phases[0];
  /* v8 ignore start -- @preserve -- Unsupported structured input: the grant must be one direct target-attached effect with single-target selection. */
  if (
    phase?.kind !== "direct" ||
    phase.attachment.kind !== "target" ||
    phase.attachment.selection.mode !== "one" ||
    phase.effects?.length !== 1
  ) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const effect = phase.effects[0];
  /* v8 ignore start -- @preserve -- Unsupported structured input: the granted token must match the SRD failed-D20-test, one-hour, class-threshold die shape. */
  if (
    effect?.kind !== "grant_die_token" ||
    effect.maxHeld !== 1 ||
    effect.trigger !== "failed_d20_test" ||
    effect.duration.unit !== "hour" ||
    effect.duration.amount !== 1 ||
    effect.die.kind !== "threshold_tiers" ||
    effect.die.axis !== "class" ||
    effect.die.base.dice !== 1
  ) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const durationTicks = elapsedTimeTicksFromTimeSpanDuration(effect.duration);
  const dieSize = bardicInspirationDieSizeAtClassLevel(effect.die, classLevel);
  /* v8 ignore start -- @preserve -- Unsupported structured input: the threshold die table or duration failed its typed SRD projection. */
  if (dieSize === null || Result.isFailure(durationTicks)) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  return {
    kind: "bardicInspirationGrant",
    unit,
    rangeFeet: movementFeet(BARDIC_INSPIRATION_RANGE_FEET),
    dieSize,
    durationTicks: durationTicks.success,
    spends: { resourceUnitId: unit.id, amount: 1 },
  };
}

function bardicInspirationDieSizeAtClassLevel(
  die: ThresholdTierDieAmount,
  classLevel: ClassLevel,
): BardicInspirationDieSize | null {
  if (!isSrdBardicInspirationDieTable(die)) {
    return null;
  }
  return bardicInspirationSrdDieSizeAtClassLevel(classLevel);
}

function isSrdBardicInspirationDieTable(die: ThresholdTierDieAmount): boolean {
  return thresholdTierDieTableMatches(die, {
    baseDieSize: BARDIC_INSPIRATION_BASE_DIE_SIZE,
    tiers: BARDIC_INSPIRATION_DIE_TIERS,
  });
}

function isSrdMartialArtsDieTable(die: ThresholdTierDieAmount): boolean {
  return thresholdTierDieTableMatches(die, {
    baseDieSize: MARTIAL_ARTS_BASE_DIE_SIZE,
    tiers: MARTIAL_ARTS_DIE_TIERS,
  });
}

function thresholdTierDieTableMatches(
  die: ThresholdTierDieAmount,
  expected: {
    readonly baseDieSize: DamageDieSize;
    readonly tiers: ReadonlyArray<{
      readonly atLevel: number;
      readonly dieSize: DamageDieSize;
    }>;
  },
): boolean {
  if (
    die.base.dice !== 1 ||
    die.base.dieSize !== expected.baseDieSize ||
    die.base.flat !== undefined ||
    die.base.spellcastingMod !== undefined ||
    die.base.abilityModifier !== undefined ||
    die.tiers.length !== expected.tiers.length
  ) {
    return false;
  }

  return expected.tiers.every((expectedTier) =>
    die.tiers.some((tier) => thresholdDieTierMatches(tier, expectedTier)),
  );
}

function thresholdDieTierMatches(
  tier: ThresholdTierDieAmount["tiers"][number],
  expected: { readonly atLevel: number; readonly dieSize: DamageDieSize },
): boolean {
  return (
    tier.atLevel === expected.atLevel &&
    tier.override.dice === undefined &&
    tier.override.flat === undefined &&
    tier.override.dieSize === expected.dieSize
  );
}

function bardicInspirationSrdDieSizeAtClassLevel(
  classLevel: ClassLevel,
): BardicInspirationDieSize {
  return (
    BARDIC_INSPIRATION_DIE_TIERS.filter(
      (candidate) => classLevel >= candidate.atLevel,
    )
      .sort((left, right) => left.atLevel - right.atLevel)
      .at(-1)?.dieSize ?? BARDIC_INSPIRATION_BASE_DIE_SIZE
  );
}

function parseExtraActionGrantUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "extraActionGrant" }
> | null {
  /* v8 ignore start -- @preserve -- Unsupported structured input: extra-action grant execution is admitted only from a class-feature record. */
  if (unit.kind !== "class_feature") {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const mechanics = unit.mechanics;
  /* v8 ignore start -- @preserve -- Unsupported structured input: this profile owns a free activation with use-count, Short/Long Rest reset, and once-per-turn usage. */
  if (
    mechanics.family !== "activation" ||
    mechanics.activationCost.kind !== "free" ||
    mechanics.resource?.kind !== "use_count" ||
    mechanics.resetCadence?.kind !== "short_or_long_rest" ||
    mechanics.usageLimit?.kind !== "once_per_turn"
  ) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Unsupported structured input: extra-action grant owns exactly one activation phase. */
  if (mechanics.phases.length !== 1) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const phase = mechanics.phases[0];
  /* v8 ignore start -- @preserve -- Unsupported structured input: the sole extra-action phase must be direct. */
  if (phase?.kind !== "direct") {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Unsupported structured input: the direct phase must contain exactly one effect. */
  if (phase.effects?.length !== 1) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const effect = phase.effects[0];
  /* v8 ignore start -- @preserve -- Unsupported structured input: the sole effect must grant the extra action projected by this profile. */
  if (effect.kind !== "grant_extra_action") {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  return {
    kind: "extraActionGrant",
    unit,
    restriction: effect.restriction,
  };
}

function parseRetaliationReactionAttackUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "retaliationReactionAttack" }
> | null {
  const support = battleRetaliationReactionAttackSupportForUnit(unit);
  return support === null || support === "unsupported"
    ? null
    : {
        kind: RETALIATION_REACTION_ATTACK_SUPPORT_PROFILE,
        unit,
        retaliation: support.retaliation,
      };
}

export function battleRetaliationReactionAttackSupportForUnit(
  unit: AuthoredUnitSource,
): BattleRetaliationReactionAttackSupport {
  if (unit.kind !== "class_feature") {
    return null;
  }
  const mechanics = unit.mechanics;
  if (
    mechanics.family !== "activation" ||
    mechanics.activationCost.kind !== "reaction"
  ) {
    return null;
  }
  const activationTrigger = mechanics.activationCost.trigger;
  if (activationTrigger?.kind !== "takes_damage_from_creature") {
    return null;
  }
  const trigger = damageTakenReactionTrigger(activationTrigger);
  /* v8 ignore start -- @preserve -- Malformed Retaliation reaction mechanics are rejected at profile admission; the canonical one-attack reaction projection is covered. */
  if (trigger === null || mechanics.phases.length !== 1) {
    return "unsupported";
  }
  const phase = mechanics.phases[0];
  const phaseEffects =
    phase?.kind === "direct" ? (phase.effects ?? []) : undefined;
  if (
    phase?.kind !== "direct" ||
    phaseEffects?.length !== 1 ||
    phase.attachment.kind !== "self"
  ) {
    return "unsupported";
  }
  const effect = phaseEffects[0];
  if (effect?.kind !== "grant_extra_action") {
    return "unsupported";
  }
  const restriction = effect.restriction;
  if (restriction.kind !== "allow_only" || restriction.actions.length !== 1) {
    return "unsupported";
  }
  const action = restriction.actions[0];
  if (
    action?.action !== "attack" ||
    action.attackLimit?.kind !== "attack_count" ||
    action.attackLimit.count !== 1
  ) {
    return "unsupported";
  }
  /* v8 ignore stop -- @preserve */
  return {
    kind: RETALIATION_REACTION_ATTACK_SUPPORT_PROFILE,
    retaliation: {
      trigger,
      response: {
        kind: "oneMeleeWeaponOrUnarmedStrikeAgainstDamageSource",
        actionCost: "reaction",
      },
    },
  };
}

/** A Bonus Action that heals the user (Second Wind) or a creature it touches (Lay On Hands). */
function parseBonusActionHealingUnitFeatureProfile(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "selfBonusActionHealing" | "touchHealingPool" }
> | null {
  return (
    parseSelfBonusActionHealingUnitFeatureProfile(unit, classLevels) ??
    touchHealingPoolProfileForUnit(unit)
  );
}

function parseSelfBonusActionHealingUnitFeatureProfile(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "selfBonusActionHealing" }
> | null {
  /* v8 ignore start -- @preserve -- Unsupported structured input: this support profile is class-feature-only; other authored unit families are rejected before projection. */
  if (unit.kind !== "class_feature") {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const classLevel = acquiredSelfBonusActionHealingClassLevel(
    unit,
    classLevels,
  );
  /* v8 ignore start -- @preserve -- Unsupported character/profile pairing: admission requires the owning class level at or above the feature's acquisition level. */
  if (classLevel === undefined) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const mechanics = unit.mechanics;
  if (mechanics.family === "martial_arts_self_healing") {
    return {
      kind: "selfBonusActionHealing",
      unit,
      dice: 1,
      dieSize: martialArtsSrdDieSizeAtClassLevel(classLevel),
      abilityHealing: {
        ability: mechanics.healing.amount.ability,
        minimum: mechanics.healing.amount.minimum,
      },
    };
  }
  /* v8 ignore start -- @preserve -- Unsupported structured input: self Bonus Action healing owns one activation, use-count, reset-cadence, and direct-phase shape. The admitted healing projection remains measured below. */
  if (
    mechanics.family !== "activation" ||
    mechanics.activationCost.kind !== "bonus_action" ||
    mechanics.resource?.kind !== "use_count" ||
    mechanics.resetCadence?.kind !== "partial_short_full_long" ||
    mechanics.phases.length !== 1
  ) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const phase = mechanics.phases[0];
  /* v8 ignore start -- @preserve -- Unsupported structured input: the healing phase must be one direct self-attached effect; other phase shapes are rejected at profile admission. */
  if (
    phase?.kind !== "direct" ||
    phase.attachment.kind !== "self" ||
    phase.effects?.length !== 1
  ) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const effect = phase.effects[0];
  /* v8 ignore start -- @preserve -- Unsupported structured input: this profile admits the exact self-healing linear-per-class-level dice shape; malformed or differently-scaled healing atoms are rejected. */
  if (
    effect?.kind !== "heal_hp" ||
    effect.target !== "self" ||
    effect.amount.kind !== "linear_per_level" ||
    effect.amount.axis !== "class" ||
    effect.amount.perLevel.dice !== undefined ||
    effect.amount.perLevel.dieSize !== undefined ||
    effect.amount.base.dice === undefined ||
    effect.amount.base.dieSize === undefined
  ) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  return {
    kind: "selfBonusActionHealing",
    unit,
    dice: effect.amount.base.dice,
    dieSize: effect.amount.base.dieSize,
    flatBase: effect.amount.base.flat ?? 0,
    flatPerLevel: effect.amount.perLevel.flat ?? 0,
    startingAtLevel: effect.amount.startingAtLevel,
    className: unit.className,
    classLevel,
  };
}

function acquiredSelfBonusActionHealingClassLevel(
  unit: Extract<AuthoredUnitSource, { readonly kind: "class_feature" }>,
  classLevels: readonly CharacterBattleClassLevel[],
): ClassLevel | undefined {
  if (
    unit.mechanics.family === "martial_arts_self_healing" &&
    unit.className !== "monk"
  ) {
    return undefined;
  }
  const classLevel = findCharacterClassLevel(classLevels, unit.className);
  /* v8 ignore start -- @preserve -- Unsupported character/profile pairing: admission requires the owning class level at or above the feature's acquisition level. */
  if (classLevel === undefined || classLevel < unit.acquiredAtLevel) {
    return undefined;
  }
  /* v8 ignore stop -- @preserve */
  return classLevel;
}

function parseOngoingFeatureUnitFeatureProfile(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "ongoingFeature" }
> | null {
  const source = ongoingFeatureSource(unit);
  /* v8 ignore start -- @preserve -- Unsupported structured input: an ongoing feature comes from a class feature or species trait with exactly one direct self-attached activation phase and an explicit lifecycle block. */
  if (source === null) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const parsedEffects = parseOngoingFeatureSourceEffects(source, classLevels);
  if (parsedEffects === null) {
    return null;
  }
  const support = source.mechanics.ongoingFeature;
  const activation = ongoingFeatureActivation(source.mechanics);
  const lifecycleProfile = parseOngoingFeatureLifecycle(
    parsedEffects.lifecycle,
  );
  /* v8 ignore start -- @preserve -- Unsupported structured input: activation timing and cost did not form either the Bonus Action or first-attack trigger owned by this profile, or the lifecycle block did not parse into a supported turn-boundary, extended, or fixed duration. */
  if (activation === null || lifecycleProfile === null) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  return {
    kind: "ongoingFeature",
    unit,
    activationTrigger: activation.trigger,
    spendsUse: activation.spendsUse,
    lifecycle: lifecycleProfile,
    ...(support.concentrationEffect === undefined
      ? {}
      : { concentrationEffect: "breakAndPrevent" as const }),
    actionRestrictions: support.actionRestrictions ?? [],
    rollModifiers: parsedEffects.effects.rollModifiers,
    spellModifiers: parsedEffects.effects.spellModifiers,
    damageModifiers: parsedEffects.effects.damageModifiers,
    resistances: parsedEffects.effects.resistances,
    speedGrants: parsedEffects.effects.speedGrants,
    ...optionalProperty("senseGrants", parsedEffects.effects.senseGrants),
    ...optionalProperty("sizeSetting", parsedEffects.effects.sizeSetting),
    abilityCheckRollModes: parsedEffects.effects.abilityCheckRollModes,
    savingThrowRollModes: parsedEffects.effects.savingThrowRollModes,
    speedBonuses: parsedEffects.effects.speedBonuses,
    wildShapeRetention: ongoingFeatureWildShapeRetention(source.owner),
  };
}

// Wild Shape keeps class features but not species traits (SRD 5.2.1
// classes.md, Wild Shape, "Game Statistics").
function ongoingFeatureWildShapeRetention(
  owner: OngoingFeatureOwner,
): OngoingFeatureWildShapeRetention {
  return Match.value(owner.kind).pipe(
    Match.when("class_feature", () => "retained" as const),
    Match.when("species_trait", () => "setAside" as const),
    Match.exhaustive,
  );
}

type OngoingFeatureOwner = Extract<
  AuthoredUnitSource,
  { readonly kind: "class_feature" | "species_trait" }
>;
type OngoingFeatureSource = {
  readonly owner: OngoingFeatureOwner;
  readonly mechanics: OngoingFeatureActivationMechanics;
  readonly effects: readonly EffectAtom[];
};
type OngoingFeatureEffects = Pick<
  Extract<SupportedUnitFeatureProfile, { readonly kind: "ongoingFeature" }>,
  | "rollModifiers"
  | "spellModifiers"
  | "damageModifiers"
  | "resistances"
  | "speedGrants"
  | "senseGrants"
  | "sizeSetting"
  | "abilityCheckRollModes"
  | "savingThrowRollModes"
  | "speedBonuses"
>;

/**
 * Whether a species trait is a timed ongoing feature whose every effect is a
 * bearer effect this profile admits (Draconic Flight, Large Form,
 * Stonecunning).
 */
export function speciesTraitHasOngoingFeatureMechanics(
  unit: AuthoredUnitSource,
): boolean {
  const source = ongoingFeatureSource(unit);
  return (
    source?.owner.kind === "species_trait" &&
    parseSpeciesTraitBearerEffects(source.effects) !== null
  );
}

// An ongoing feature's record: a class feature or species trait whose
// activation has one direct self-attached phase and a lifecycle block.
function ongoingFeatureSource(
  unit: AuthoredUnitSource,
): OngoingFeatureSource | null {
  if (unit.kind !== "class_feature" && unit.kind !== "species_trait") {
    return null;
  }
  const mechanics = ongoingFeatureActivationMechanics(unit.mechanics);
  const effects =
    mechanics === null ? null : ongoingFeatureSelfEffects(mechanics);
  return mechanics === null || effects === null
    ? null
    : { owner: unit, mechanics, effects };
}

function ongoingFeatureActivationMechanics(
  mechanics: OngoingFeatureOwner["mechanics"],
): OngoingFeatureActivationMechanics | null {
  return mechanics.family === "activation" &&
    "ongoingFeature" in mechanics &&
    mechanics.ongoingFeature !== undefined &&
    mechanics.phases.length === 1
    ? mechanics
    : null;
}

// The effects of the one direct self phase, when every one is an effect atom.
function ongoingFeatureSelfEffects(
  mechanics: OngoingFeatureActivationMechanics,
): readonly EffectAtom[] | null {
  const phase = mechanics.phases[0];
  if (
    phase?.kind !== "direct" ||
    phase.attachment.kind !== "self" ||
    phase.effects === undefined ||
    phase.effects.length === 0
  ) {
    return null;
  }
  const effects = phase.effects.flatMap((effect): readonly EffectAtom[] =>
    isEffectAtom(effect) ? [effect] : [],
  );
  return effects.length === phase.effects.length ? effects : null;
}

type OngoingFeatureSourceEffects = {
  readonly effects: OngoingFeatureEffects;
  readonly lifecycle: OngoingFeatureLifecycleSupport;
};

// The effects and lifecycle an ongoing feature has at the character's
// levels: a class feature's at its class level (with any level override), a
// species trait's from the character level it is acquired at.
function parseOngoingFeatureSourceEffects(
  source: OngoingFeatureSource,
  classLevels: readonly CharacterBattleClassLevel[],
): OngoingFeatureSourceEffects | null {
  return source.owner.kind === "species_trait"
    ? parseSpeciesTraitOngoingFeatureEffects(source, source.owner, classLevels)
    : parseClassFeatureOngoingFeatureEffects(source, source.owner, classLevels);
}

function parseSpeciesTraitOngoingFeatureEffects(
  source: OngoingFeatureSource,
  trait: Extract<OngoingFeatureOwner, { readonly kind: "species_trait" }>,
  classLevels: readonly CharacterBattleClassLevel[],
): OngoingFeatureSourceEffects | null {
  const characterLevel = classLevels.reduce(
    (total, candidate) => total + Number(candidate.level),
    0,
  );
  const bearerEffects = parseSpeciesTraitBearerEffects(source.effects);
  return characterLevel < (trait.acquiredAtCharacterLevel ?? 1) ||
    bearerEffects === null
    ? null
    : {
        effects: {
          rollModifiers: [],
          spellModifiers: [],
          damageModifiers: [],
          resistances: [],
          savingThrowRollModes: [],
          ...bearerEffects,
        },
        lifecycle: source.mechanics.ongoingFeature.lifecycle,
      };
}

function parseClassFeatureOngoingFeatureEffects(
  source: OngoingFeatureSource,
  feature: Extract<OngoingFeatureOwner, { readonly kind: "class_feature" }>,
  classLevels: readonly CharacterBattleClassLevel[],
): OngoingFeatureSourceEffects | null {
  const classLevel = findCharacterClassLevel(classLevels, feature.className);
  if (classLevel === undefined || classLevel < feature.acquiredAtLevel) {
    return null;
  }
  const effects =
    parseOngoingFeatureEffects(source.effects, classLevel) ??
    parseSpellBenefitActivationProjectionEffects(source.effects);
  /* v8 ignore start -- @preserve -- Unsupported structured input: neither the ongoing-effect parser nor the spell-benefit activation parser admitted this effect list. */
  if (effects === null) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const support = source.mechanics.ongoingFeature;
  const override = support.levelOverrides
    ?.filter((candidate) => classLevel >= candidate.atClassLevel)
    .at(-1);
  return {
    effects: { ...NO_SPECIES_TRAIT_BEARER_EFFECTS, ...effects },
    lifecycle: override?.lifecycle ?? support.lifecycle,
  };
}

// What a species trait's ongoing feature does to its bearer while it lasts.
type SpeciesTraitBearerEffects = Pick<
  OngoingFeatureEffects,
  | "speedGrants"
  | "senseGrants"
  | "sizeSetting"
  | "abilityCheckRollModes"
  | "speedBonuses"
>;
type SpeciesTraitBearerEffect =
  | { readonly kind: "speedGrant"; readonly grant: OngoingFeatureSpeedGrant }
  | { readonly kind: "senseGrant"; readonly grant: OngoingFeatureSenseGrant }
  | {
      readonly kind: "sizeSetting";
      readonly setting: OngoingFeatureSizeSetting;
    }
  | {
      readonly kind: "abilityCheckRollModes";
      readonly rollModes: readonly OngoingFeatureAbilityRollMode[];
    }
  | { readonly kind: "speedBonus"; readonly bonus: OngoingFeatureSpeedBonus };

const NO_SPECIES_TRAIT_BEARER_EFFECTS: SpeciesTraitBearerEffects = {
  speedGrants: [],
  abilityCheckRollModes: [],
  speedBonuses: [],
};

// A species trait's bearer effects, when every effect is one of them and it
// sets at most one size (Draconic Flight, Large Form).
function parseSpeciesTraitBearerEffects(
  effects: readonly EffectAtom[],
): SpeciesTraitBearerEffects | null {
  const parsed = effects.flatMap(
    (effect): readonly SpeciesTraitBearerEffect[] => {
      const bearerEffect = speciesTraitBearerEffect(effect);
      return bearerEffect === null ? [] : [bearerEffect];
    },
  );
  if (parsed.length !== effects.length) return null;
  return parsed.reduce<SpeciesTraitBearerEffects | null>(
    (bearerEffects, effect) =>
      bearerEffects === null
        ? null
        : addSpeciesTraitBearerEffect(bearerEffects, effect),
    NO_SPECIES_TRAIT_BEARER_EFFECTS,
  );
}

// Adds one bearer effect; a second size setting is refused.
function addSpeciesTraitBearerEffect(
  effects: SpeciesTraitBearerEffects,
  effect: SpeciesTraitBearerEffect,
): SpeciesTraitBearerEffects | null {
  return Match.value(effect).pipe(
    Match.when({ kind: "speedGrant" }, ({ grant }) => ({
      ...effects,
      speedGrants: [...effects.speedGrants, grant],
    })),
    Match.when({ kind: "senseGrant" }, ({ grant }) => ({
      ...effects,
      senseGrants: [...(effects.senseGrants ?? []), grant],
    })),
    Match.when({ kind: "sizeSetting" }, ({ setting }) =>
      effects.sizeSetting === undefined
        ? { ...effects, sizeSetting: setting }
        : null,
    ),
    Match.when({ kind: "abilityCheckRollModes" }, ({ rollModes }) => ({
      ...effects,
      abilityCheckRollModes: [...effects.abilityCheckRollModes, ...rollModes],
    })),
    Match.when({ kind: "speedBonus" }, ({ bonus }) => ({
      ...effects,
      speedBonuses: [...effects.speedBonuses, bonus],
    })),
    Match.exhaustive,
  );
}

function speciesTraitBearerEffect(
  effect: EffectAtom,
): SpeciesTraitBearerEffect | null {
  return (
    speciesTraitSpeedGrant(effect) ??
    speciesTraitSenseGrant(effect) ??
    speciesTraitSizeSetting(effect) ??
    speciesTraitAbilityCheckRollModes(effect) ??
    speciesTraitSpeedBonus(effect)
  );
}

// A Speed equal to the bearer's Speed (Draconic Flight).
function speciesTraitSpeedGrant(
  effect: EffectAtom,
): SpeciesTraitBearerEffect | null {
  if (
    effect.kind !== "grant_speed" ||
    typeof effect.feet === "number" ||
    effect.feet.kind !== "walk_speed" ||
    effect.hover !== undefined
  ) {
    return null;
  }
  const speedKind = ONGOING_FEATURE_SPEED_GRANT_KINDS.find(
    (kind) => kind === effect.speedKind,
  );
  return speedKind === undefined
    ? null
    : { kind: "speedGrant", grant: { speedKind, speed: "equalToSpeed" } };
}

// Tremorsense with a range, which may need stone to work (Stonecunning).
function speciesTraitSenseGrant(
  effect: EffectAtom,
): SpeciesTraitBearerEffect | null {
  if (
    effect.kind !== "grant_sense" ||
    effect.sense !== "tremorsense" ||
    effect.rangeFeet <= 0
  ) {
    return null;
  }
  const { sense, rangeFeet, requiresContactWith } = effect;
  return {
    kind: "senseGrant",
    grant: {
      sense,
      rangeFeet,
      ...optionalProperty("requiresContactWith", requiresContactWith),
    },
  };
}

// The bearer's size changes to a named size (Large Form).
function speciesTraitSizeSetting(
  effect: EffectAtom,
): SpeciesTraitBearerEffect | null {
  return effect.kind === "set_size_category"
    ? { kind: "sizeSetting", setting: { size: effect.size } }
    : null;
}

function speciesTraitAbilityCheckRollModes(
  effect: EffectAtom,
): SpeciesTraitBearerEffect | null {
  const rollModes = bearerAbilityRollModes(effect, "ability_check");
  return rollModes === null
    ? null
    : { kind: "abilityCheckRollModes", rollModes };
}

// The filter that names the abilities of a bearer's checks or saves.
const BEARER_ABILITY_ROLL_FILTERS = {
  ability_check: "abilityFilter",
  saving_throw: "saveAbilityFilter",
} as const;

// Advantage or Disadvantage on the bearer's checks or saving throws with named
// abilities, with no other filter (Large Form: "Advantage on Strength checks";
// Rage: "Advantage on Strength checks and Strength saving throws").
function bearerAbilityRollModes(
  effect: EffectAtom,
  roll: keyof typeof BEARER_ABILITY_ROLL_FILTERS,
): readonly OngoingFeatureAbilityRollMode[] | null {
  if (
    effect.kind !== "modify_roll_advantage" ||
    effect.on.length !== 1 ||
    effect.on[0] !== roll
  ) {
    return null;
  }
  const filter = BEARER_ABILITY_ROLL_FILTERS[roll];
  const abilityFilter = effect[filter];
  if (
    !Array.isArray(abilityFilter) ||
    !Object.keys(effect).every((key) =>
      ["kind", "mode", "on", filter].includes(key),
    )
  ) {
    return null;
  }
  const { mode } = effect;
  const abilities: readonly Ability[] = abilityFilter;
  return abilities.map((ability) => ({ mode, ability }));
}

// A Speed increase in feet (Large Form: "your Speed increases by 10 feet").
function speciesTraitSpeedBonus(
  effect: EffectAtom,
): SpeciesTraitBearerEffect | null {
  const deltaFeet = speedIncreaseFeet(effect);
  return deltaFeet === null
    ? null
    : { kind: "speedBonus", bonus: { deltaFeet } };
}

// The feet a `modify_speed` effect increases Speed by at a class level: the
// last tier the level reaches. The tiers must rise in level and in feet.
function classScaledSpeedIncreaseFeet(
  effect: EffectAtom,
  featureClassLevel: ClassLevel | null,
): MovementDeltaFeet | null {
  if (effect.kind !== "modify_speed" || effect.scaling === undefined) {
    return speedIncreaseFeet(effect);
  }
  if (featureClassLevel === null) return null;
  let atLevel = 0;
  let deltaFeet = effect.delta;
  for (const tier of effect.scaling.tiers) {
    if (tier.atLevel <= atLevel || tier.delta <= deltaFeet) return null;
    atLevel = tier.atLevel;
    deltaFeet = tier.delta;
  }
  return movementDeltaFeet(
    effect.scaling.tiers.reduce(
      (current, tier) =>
        featureClassLevel >= tier.atLevel ? tier.delta : current,
      effect.delta,
    ),
  );
}

// The feet a `modify_speed` effect increases Speed by.
function speedIncreaseFeet(effect: EffectAtom): MovementDeltaFeet | null {
  return effect.kind === "modify_speed" &&
    effect.unit === "feet" &&
    effect.delta > 0
    ? movementDeltaFeet(effect.delta)
    : null;
}

function ongoingFeatureActivation(
  mechanics: OngoingFeatureActivationMechanics,
): {
  readonly trigger: "bonusAction" | "firstAttackRoll";
  readonly spendsUse: boolean;
} | null {
  if (mechanics.ongoingFeature.activationTiming !== "activation_cost") {
    return mechanics.activationCost.kind === "free"
      ? { trigger: "firstAttackRoll", spendsUse: false }
      : null;
  }
  return mechanics.activationCost.kind === "bonus_action" &&
    "resource" in mechanics &&
    mechanics.resource !== undefined
    ? {
        trigger: "bonusAction",
        spendsUse: mechanics.resource.cap.kind !== "unlimited",
      }
    : null;
}

function parseAttackDamageRiderUnitFeatureProfile(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "attackDamageRider" }
> | null {
  const mechanics = attackDamageRiderMechanicsProjection(unit);
  /* v8 ignore start -- @preserve -- Unsupported structured input: attack-damage riders require a class-feature record whose mechanics projection parsed successfully. */
  if (unit.kind !== "class_feature" || mechanics === null) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const classLevel = findCharacterClassLevel(classLevels, unit.className);
  /* v8 ignore start -- @preserve -- Unsupported character/profile pairing: admission requires the owning class level at or above acquisition. */
  if (classLevel === undefined || classLevel < unit.acquiredAtLevel) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  if (mechanics.optional === true) {
    return {
      kind: "attackDamageRider",
      unit,
      optional: true,
      usageLimit: "oncePerTurn",
      trigger: mechanics.trigger,
      eligibility: mechanics.eligibility,
      classLevel,
      dice: mechanics.dice,
      damageType: mechanics.damageType,
    };
  }
  if (mechanics.hitLimit === "everyHit") {
    return {
      kind: "attackDamageRider",
      unit,
      optional: false,
      usageLimit: "none",
      trigger: mechanics.trigger,
      hitLimit: mechanics.hitLimit,
      classLevel,
      dice: mechanics.dice,
      damageType: mechanics.damageType,
    };
  }
  return {
    kind: "attackDamageRider",
    unit,
    optional: false,
    usageLimit: "oncePerTurn",
    trigger: mechanics.trigger,
    prerequisite: mechanics.prerequisite,
    hitLimit: mechanics.hitLimit,
    classLevel,
    dice: mechanics.dice,
  };
}

function parseSaveDamageReplacementUnitFeatureProfile(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "saveDamageReplacement" }
> | null {
  const mechanics = saveDamageReplacementMechanicsProjection(unit);
  /* v8 ignore start -- @preserve -- Unsupported structured input: save-damage replacement requires a class-feature record whose mechanics projection parsed successfully. */
  if (unit.kind !== "class_feature" || mechanics === null) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const classLevel = findCharacterClassLevel(classLevels, unit.className);
  /* v8 ignore start -- @preserve -- Unsupported character/profile pairing: admission requires the owning class level at or above acquisition. */
  if (classLevel === undefined || classLevel < unit.acquiredAtLevel) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  return {
    kind: "saveDamageReplacement",
    unit,
    ability: mechanics.ability,
    requiredSuccessDamage: "half",
    onSuccess: "none",
    onFail: "half",
    suppressedByCondition: "incapacitated",
  };
}

function parseReactionRollOrDamageReductionUnitFeatureProfile(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "reactionRollOrDamageReduction" }
> | null {
  /* v8 ignore start -- @preserve -- Unsupported structured input: reaction roll/damage reduction execution is admitted only from a class-feature record. */
  if (unit.kind !== "class_feature") {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const classLevel = findCharacterClassLevel(classLevels, unit.className);
  /* v8 ignore start -- @preserve -- Unsupported character/profile pairing: admission requires the owning class level at or above acquisition. */
  if (classLevel === undefined || classLevel < unit.acquiredAtLevel) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const modifiers = reactionRollOrDamageReductionMechanicsProjection(
    unit,
    classLevel,
  );
  /* v8 ignore start -- @preserve -- Unsupported structured input: the reaction modifier mechanics did not parse into a supported roll or damage reduction. */
  if (modifiers === null) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  return {
    kind: "reactionRollOrDamageReduction",
    unit,
    classLevel,
    modifiers,
  };
}

function parsePassiveArmorClassBonusUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "passiveArmorClassBonus" }
> | null {
  const armorClass = passiveArmorClassBonusProfileForUnit(unit);
  return armorClass === null
    ? null
    : {
        kind: "passiveArmorClassBonus",
        unit,
        armorClass,
      };
}

function parsePassiveRangedAttackRollBonusUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "passiveRangedAttackRollBonus" }
> | null {
  const attackRoll = passiveRangedAttackRollBonusProfileForUnit(unit);
  return attackRoll === null
    ? null
    : {
        kind: "passiveRangedAttackRollBonus",
        unit,
        attackRoll,
      };
}

function parseInitiativeProficiencyAndSwapUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "initiativeProficiencyAndSwap" }
> | null {
  const initiative = initiativeProficiencyAndSwapProfileForUnit(unit);
  return initiative === null
    ? null
    : {
        kind: "initiativeProficiencyAndSwap",
        unit,
        initiative,
      };
}

function parsePassiveSpeedBonusUnitFeatureProfile(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "passiveSpeedBonus" }
> | null {
  const speed = passiveSpeedBonusProfileForUnit(unit, classLevels);
  return speed === null
    ? null
    : {
        kind: "passiveSpeedBonus",
        unit,
        speed,
      };
}

function parsePassiveSavingThrowRollModeUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "passiveSavingThrowRollMode" }
> | null {
  const savingThrow = passiveSavingThrowRollModeProfileForUnit(unit);
  return savingThrow === null
    ? null
    : {
        kind: "passiveSavingThrowRollMode",
        unit,
        savingThrow,
      };
}

function parsePassiveAbilityCheckRollModeUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "passiveAbilityCheckRollMode" }
> | null {
  const abilityCheck = passiveAbilityCheckRollModeProfileForUnit(unit);
  return abilityCheck === null
    ? null
    : {
        kind: "passiveAbilityCheckRollMode",
        unit,
        abilityCheck,
      };
}

function parsePassiveSpeedKindGrantsUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "passiveSpeedKindGrants" }
> | null {
  const speedKindGrants = passiveSpeedKindGrantsProfileForUnit(unit);
  return speedKindGrants === null
    ? null
    : {
        kind: "passiveSpeedKindGrants",
        unit,
        speedKindGrants,
      };
}

function parseAcrobaticMovementUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "acrobaticMovement" }
> | null {
  const acrobaticMovement = acrobaticMovementProfileForUnit(unit);
  return acrobaticMovement === null
    ? null
    : {
        kind: "acrobaticMovement",
        unit,
        acrobaticMovement,
      };
}

function parseD20TestDieMinimumUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "d20TestDieMinimum" }
> | null {
  const dieMinimum = d20TestDieMinimumProfileForUnit(unit);
  return dieMinimum === null
    ? null
    : { kind: "d20TestDieMinimum", unit, dieMinimum };
}

function parseCreatureSpaceMovementPermissionUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "creatureSpaceMovementPermission" }
> | null {
  const permission = creatureSpaceMovementPermissionProfileForUnit(unit);
  return permission === null
    ? null
    : {
        kind: "creatureSpaceMovementPermission",
        unit,
        permission,
      };
}

function parseHideActionObscurementPermissionUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "hideActionObscurementPermission" }
> | null {
  const permission = hideActionObscurementPermissionProfileForUnit(unit);
  return permission === null
    ? null
    : {
        kind: "hideActionObscurementPermission",
        unit,
        permission,
      };
}

function parseAttackRollMissToHitReplacementUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "attackRollMissToHitReplacement" }
> | null {
  const replacement = attackRollMissToHitReplacementProfileForUnit(unit);
  return replacement === null
    ? null
    : {
        kind: "attackRollMissToHitReplacement",
        unit,
        replacement,
      };
}

function parseWeaponDamageDiceRollChoiceUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "weaponDamageDiceRollChoice" }
> | null {
  const admission = weaponDamageDiceRollChoiceAdmissionForUnit(unit);
  return admission === null
    ? null
    : {
        kind: "weaponDamageDiceRollChoice",
        unit,
        damageDiceChoice: admission.damageDiceChoice,
      };
}

function parseAttackDamageDieFloorUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "attackDamageDieFloor" }
> | null {
  const damageDieFloor = attackDamageDieFloorProfileForUnit(unit);
  return damageDieFloor === null
    ? null
    : {
        kind: "attackDamageDieFloor",
        unit,
        damageDieFloor,
      };
}

function parseLightExtraAttackDamageAbilityModifierUnitFeatureProfile(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  { readonly kind: "lightExtraAttackDamageAbilityModifier" }
> | null {
  const damageAbilityModifier =
    lightExtraAttackDamageAbilityModifierProfileForUnit(unit);
  return damageAbilityModifier === null
    ? null
    : {
        kind: "lightExtraAttackDamageAbilityModifier",
        unit,
        damageAbilityModifier,
      };
}

export function requireCharacterClassLevel(
  classLevels: readonly CharacterBattleClassLevel[],
  className: ClassName,
): ClassLevel {
  const classLevel = findCharacterClassLevel(classLevels, className);
  if (classLevel === undefined) {
    throw new Error(
      `Character class feature resource requires a ${className} class level.`,
    );
  }
  return classLevel;
}

type OngoingFeatureActivationMechanics = Extract<
  ActivatedAbilityMechanics,
  { readonly ongoingFeature: { readonly activationTiming: string } }
>;

type OngoingFeatureLifecycleSupport =
  OngoingFeatureActivationMechanics["ongoingFeature"]["lifecycle"];

function parseOngoingFeatureLifecycle(
  lifecycle: OngoingFeatureLifecycleSupport,
): OngoingFeatureLifecycleProfile | null {
  return Match.value(lifecycle).pipe(
    Match.when({ kind: "turn_boundary" }, (turnBoundary) => {
      const earlyEndConditions = parseOngoingFeatureEarlyEndConditions(
        turnBoundary.earlyEndConditions ?? [],
      );
      const earlyEndArmorCategories = parseOngoingFeatureArmorCategories(
        turnBoundary.earlyEndArmorCategories ?? [],
      );
      return earlyEndConditions === null || earlyEndArmorCategories === null
        ? null
        : {
            kind: "turnBoundary" as const,
            initialExpiration: "startOfNextTurn" as const,
            earlyEndConditions,
            earlyEndArmorCategories,
            extensionTriggers: [] as const,
          };
    }),
    Match.when({ kind: "round_extended" }, (roundExtended) => {
      const [firstTrigger, ...remainingTriggers] =
        roundExtended.extensionTriggers;
      const maximumDurationRounds = durationToRounds(
        roundExtended.maximumDuration,
      );
      const earlyEndConditions = parseOngoingFeatureEarlyEndConditions(
        roundExtended.earlyEndConditions ?? [],
      );
      const earlyEndArmorCategories = parseOngoingFeatureArmorCategories(
        roundExtended.earlyEndArmorCategories ?? [],
      );
      if (
        maximumDurationRounds === null ||
        earlyEndConditions === null ||
        earlyEndArmorCategories === null
      ) {
        return null;
      }
      const supportedExtensionTriggers = [
        parseOngoingFeatureExtensionTrigger(firstTrigger),
        ...remainingTriggers.map(parseOngoingFeatureExtensionTrigger),
      ] as const satisfies readonly [
        OngoingFeatureExtensionTrigger,
        ...OngoingFeatureExtensionTrigger[],
      ];
      return {
        kind: "roundExtended" as const,
        initialExpiration: "endOfNextTurn" as const,
        maximumDurationRounds,
        earlyEndConditions,
        earlyEndArmorCategories,
        extensionTriggers: supportedExtensionTriggers,
      };
    }),
    Match.when({ kind: "fixed_duration" }, (fixedDuration) => {
      const maximumDurationRounds = durationToRounds(fixedDuration.duration);
      const earlyEndConditions = parseOngoingFeatureEarlyEndConditions(
        fixedDuration.earlyEndConditions ?? [],
      );
      const earlyEndArmorCategories = parseOngoingFeatureArmorCategories(
        fixedDuration.earlyEndArmorCategories ?? [],
      );
      return maximumDurationRounds === null ||
        earlyEndConditions === null ||
        earlyEndArmorCategories === null
        ? null
        : {
            kind: "fixedDuration" as const,
            maximumDurationRounds,
            earlyEndConditions,
            earlyEndArmorCategories,
            extensionTriggers: [] as const,
            endsAtWill: fixedDuration.endsAtWill === "no_action",
          };
    }),
    Match.exhaustive,
  );
}

function parseOngoingFeatureExtensionTrigger(
  trigger: "attack_roll_against_enemy" | "bonus_action" | "enemy_saving_throw",
): "attackRollAgainstEnemy" | "bonusAction" | "enemySavingThrow" {
  if (trigger === "attack_roll_against_enemy") return "attackRollAgainstEnemy";
  if (trigger === "bonus_action") return "bonusAction";
  return "enemySavingThrow";
}

function parseOngoingFeatureEarlyEndConditions(
  conditions: readonly string[],
): readonly Condition[] | null {
  const parsed: Condition[] = [];
  for (const condition of conditions) {
    const parsedCondition = ALL_CONDITIONS.find(
      (candidate) => candidate === condition,
    );
    if (parsedCondition === undefined) {
      return null;
    }
    parsed.push(parsedCondition);
  }
  return parsed;
}

function parseOngoingFeatureArmorCategories(
  categories: readonly string[],
): readonly ["heavy"] | readonly [] | null {
  if (categories.length === 0) return [];
  if (categories.length === 1 && categories[0] === "heavy") return ["heavy"];
  return null;
}

function durationToRounds(duration: {
  readonly unit: "round" | "minute" | "hour" | "day";
  readonly amount: number;
}): number | null {
  const ticks = elapsedTimeTicksFromTimeSpanDuration(duration);
  /* v8 ignore next -- @preserve -- Unsupported structured input: admitted ongoing-feature durations use positive Surface time spans convertible to whole combat rounds. */
  if (Result.isFailure(ticks)) {
    return null;
  }
  return Number(ticks.success);
}

// What a class feature's ongoing feature does to its bearer while it lasts.
type ClassFeatureOngoingEffects = Omit<
  OngoingFeatureEffects,
  "speedGrants" | "senseGrants" | "sizeSetting" | "speedBonuses"
>;

function parseOngoingFeatureEffects(
  effects: readonly EffectAtom[],
  classLevel: ClassLevel,
): ClassFeatureOngoingEffects | null {
  const rollModifiers: OngoingFeatureRollModifier[] = [];
  const spellModifiers: OngoingFeatureSpellModifier[] = [];
  const damageModifiers: OngoingFeatureDamageModifier[] = [];
  const resistances: DamageType[] = [];
  const { abilityCheckRollModes, savingThrowRollModes, otherEffects } =
    splitBearerAbilityRollModes(effects);
  for (const effect of otherEffects) {
    if (
      effect.kind === "grant_resistance" &&
      typeof effect.damageType === "string"
    ) {
      /* v8 ignore start -- @preserve -- Unsupported structured input: the ongoing-feature support profile admits an unfiltered resistance grant only. Source-filtered resistance records are rejected at this admission boundary; admitted resistance projection remains measured below. */
      if ("sourceFilter" in effect && effect.sourceFilter !== undefined) {
        return null;
      }
      /* v8 ignore stop -- @preserve */
      resistances.push(effect.damageType);
      continue;
    }
    if (
      effect.kind === "modify_roll_advantage" &&
      effect.on.includes("attack_roll")
    ) {
      /* v8 ignore start -- @preserve -- Unsupported structured input: this profile admits an attack-roll-only modifier, so a mixed roll-target list is rejected before projection. */
      if (effect.on.some((target) => target !== "attack_roll")) {
        return null;
      }
      /* v8 ignore stop -- @preserve */
      /* v8 ignore start -- @preserve -- Unsupported structured input: attacker, skill, condition, save, range, count, and expiry filters are outside this ongoing-feature profile. The supported optional ability-filter projection remains measured after this guard. */
      if (
        ("attackerTypeFilter" in effect &&
          effect.attackerTypeFilter !== undefined) ||
        ("skillFilter" in effect && effect.skillFilter !== undefined) ||
        ("conditionFilter" in effect && effect.conditionFilter !== undefined) ||
        ("abilityFilter" in effect &&
          effect.abilityFilter !== undefined &&
          !Array.isArray(effect.abilityFilter)) ||
        ("saveAbilityFilter" in effect &&
          effect.saveAbilityFilter !== undefined) ||
        ("saveSourceFilter" in effect &&
          effect.saveSourceFilter !== undefined) ||
        ("contextRangeFeet" in effect &&
          effect.contextRangeFeet !== undefined) ||
        ("count" in effect && effect.count !== undefined) ||
        ("expiresOn" in effect && effect.expiresOn !== undefined)
      ) {
        return null;
      }
      /* v8 ignore stop -- @preserve */
      const abilityFilter: readonly Ability[] | undefined =
        "abilityFilter" in effect && Array.isArray(effect.abilityFilter)
          ? effect.abilityFilter
          : undefined;
      const rollModifier: OngoingFeatureRollModifier = {
        mode: effect.mode,
        affects:
          effect.affects === "rolls_against_self"
            ? "rollsAgainstSelf"
            : "selfRoll",
        on: "attackRoll",
        ...optionalProperty("abilityFilter", abilityFilter),
      };
      rollModifiers.push(rollModifier);
      continue;
    }
    if (effect.kind === "modify_damage_numeric") {
      /* v8 ignore start -- @preserve -- Unsupported structured input: this profile admits either no weapon filter or the typed weapon-category filter; other structured filter shapes are rejected at admission. */
      if (
        effect.weaponFilter !== undefined &&
        effect.weaponFilter.kind !== "weapon_category"
      ) {
        return null;
      }
      /* v8 ignore stop -- @preserve */
      const amount = numericDeltaForClassLevel(effect.delta, classLevel);
      /* v8 ignore start -- @preserve -- Unsupported structured input: numericDeltaForClassLevel admits only the fixed-number and class-threshold shapes projected by this profile. */
      if (amount === null) {
        return null;
      }
      /* v8 ignore stop -- @preserve */
      damageModifiers.push({
        amount,
        ...optionalProperty("abilityFilter", effect.abilityFilter),
        ...(effect.weaponFilter?.kind === "weapon_category"
          ? { weaponUsageFilter: effect.weaponFilter.category }
          : {}),
      });
      continue;
    }
    /* v8 ignore next -- @preserve -- Unsupported structured input: every effect kind owned by this ongoing-feature profile is handled above; unrelated effect atoms are rejected at admission. */
    return null;
  }
  return rollModifiers.length === 0 &&
    damageModifiers.length === 0 &&
    resistances.length === 0
    ? parseSpellBenefitActivationProjectionEffects(effects)
    : {
        rollModifiers,
        spellModifiers,
        damageModifiers,
        resistances,
        abilityCheckRollModes,
        savingThrowRollModes,
      };
}

/** A feature's roll modes on its bearer's checks and saves, and its other effects. */
function splitBearerAbilityRollModes(
  effects: readonly EffectAtom[],
): Pick<
  ClassFeatureOngoingEffects,
  "abilityCheckRollModes" | "savingThrowRollModes"
> & { readonly otherEffects: readonly EffectAtom[] } {
  const rollModes = (roll: keyof typeof BEARER_ABILITY_ROLL_FILTERS) =>
    effects.flatMap((effect) => bearerAbilityRollModes(effect, roll) ?? []);
  return {
    abilityCheckRollModes: rollModes("ability_check"),
    savingThrowRollModes: rollModes("saving_throw"),
    otherEffects: effects.filter(
      (effect) =>
        bearerAbilityRollModes(effect, "ability_check") === null &&
        bearerAbilityRollModes(effect, "saving_throw") === null,
    ),
  };
}

function parseSpellBenefitActivationProjectionEffects(
  effects: readonly EffectAtom[],
): ClassFeatureOngoingEffects | null {
  /* v8 ignore start -- @preserve -- Unsupported structured input: the spell-benefit activation profile is defined by exactly one save-DC atom and one spell-attack atom; other cardinalities are rejected before projection. */
  if (effects.length !== 2) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const saveDc = effects.find((effect) => effect.kind === "modify_save_dc");
  const attackRollAdvantage = effects.find(
    (effect) => effect.kind === "modify_roll_advantage",
  );
  const saveDcModifier = spellSaveDcModifierBenefit(saveDc);
  const attackRollModifier =
    spellAttackRollModeModifierBenefit(attackRollAdvantage);
  /* v8 ignore start -- @preserve -- Unsupported structured input: malformed atom shapes or benefits sourced from different classes cannot form one spell-benefit activation profile. */
  if (
    saveDcModifier === null ||
    attackRollModifier === null ||
    saveDcModifier.sourceClassName !== attackRollModifier.sourceClassName
  ) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  return {
    rollModifiers: [],
    spellModifiers: [
      {
        sourceClassName: saveDcModifier.sourceClassName,
        saveDcBonus: saveDcModifier.saveDcBonus,
        attackRollMode: attackRollModifier.attackRollMode,
      },
    ],
    damageModifiers: [],
    resistances: [],
    abilityCheckRollModes: [],
    savingThrowRollModes: [],
  };
}

type SpellSaveDcModifierBenefitEffect = {
  readonly kind: "modify_save_dc";
  readonly delta: {
    readonly kind: "fixed_number";
    readonly amount: 1;
    readonly sign: "+";
  };
  readonly spellSourceFilter: unknown;
};

/* v8 ignore start -- @preserve -- Structured-input shape gate: support is admitted only for the exact +1 fixed save-DC atom. Exhaustive malformed field permutations are rejected here; the narrowed profile projection remains measured in spellSaveDcModifierBenefit. */
function isSpellSaveDcModifierBenefitEffect(
  effect: { readonly kind: string } | undefined,
): effect is SpellSaveDcModifierBenefitEffect {
  return (
    effect?.kind === "modify_save_dc" &&
    "delta" in effect &&
    typeof effect.delta === "object" &&
    effect.delta !== null &&
    "kind" in effect.delta &&
    effect.delta.kind === "fixed_number" &&
    "amount" in effect.delta &&
    effect.delta.amount === 1 &&
    "sign" in effect.delta &&
    effect.delta.sign === "+" &&
    "spellSourceFilter" in effect
  );
}
/* v8 ignore stop -- @preserve */

function spellSaveDcModifierBenefit(
  effect: { readonly kind: string } | undefined,
): { readonly sourceClassName: ClassName; readonly saveDcBonus: 1 } | null {
  /* v8 ignore start -- @preserve -- Unsupported structured input: the exact atom shape is narrowed by isSpellSaveDcModifierBenefitEffect before its projection below. */
  if (!isSpellSaveDcModifierBenefitEffect(effect)) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const sourceClassName = spellSourceFilterClassName(effect.spellSourceFilter);
  /* v8 ignore next -- @preserve -- Unsupported structured input: the admitted spell benefit supplies a typed class-name source filter, so null represents only a caller-mutated filter. */
  return sourceClassName === null ? null : { sourceClassName, saveDcBonus: 1 };
}

type SpellAttackRollModeModifierBenefitEffect = {
  readonly kind: "modify_roll_advantage";
  readonly mode: "advantage";
  readonly on: readonly ["spell_attack_roll"];
  readonly spellSourceFilter: unknown;
};

/* v8 ignore start -- @preserve -- Structured-input shape gate: support is admitted only for the exact spell-attack Advantage atom with no extra fields. Exhaustive malformed field permutations are rejected here; the narrowed projection remains measured in spellAttackRollModeModifierBenefit. */
function isSpellAttackRollModeModifierBenefitEffect(
  effect: { readonly kind: string } | undefined,
): effect is SpellAttackRollModeModifierBenefitEffect {
  return (
    effect?.kind === "modify_roll_advantage" &&
    hasOnlySpellAttackRollModeModifierBenefitFields(effect) &&
    "mode" in effect &&
    effect.mode === "advantage" &&
    "on" in effect &&
    Array.isArray(effect.on) &&
    effect.on.length === 1 &&
    effect.on[0] === "spell_attack_roll" &&
    "spellSourceFilter" in effect
  );
}
/* v8 ignore stop -- @preserve */

function spellAttackRollModeModifierBenefit(
  effect: { readonly kind: string } | undefined,
): {
  readonly sourceClassName: ClassName;
  readonly attackRollMode: "advantage";
} | null {
  /* v8 ignore start -- @preserve -- Unsupported structured input: the exact atom shape is narrowed by isSpellAttackRollModeModifierBenefitEffect before its projection below. */
  if (!isSpellAttackRollModeModifierBenefitEffect(effect)) {
    return null;
  }
  /* v8 ignore stop -- @preserve */
  const sourceClassName = spellSourceFilterClassName(effect.spellSourceFilter);
  /* v8 ignore next -- @preserve -- Unsupported structured input: the admitted spell benefit supplies a typed class-name source filter, so null represents only a caller-mutated filter. */
  return sourceClassName === null
    ? null
    : { sourceClassName, attackRollMode: "advantage" };
}

const SPELL_ATTACK_ROLL_MODE_MODIFIER_BENEFIT_FIELDS = [
  "kind",
  "mode",
  "on",
  "spellSourceFilter",
] as const satisfies ReadonlyArray<string>;
const SPELL_ATTACK_ROLL_MODE_MODIFIER_BENEFIT_FIELD_SET: ReadonlySet<string> =
  new Set(SPELL_ATTACK_ROLL_MODE_MODIFIER_BENEFIT_FIELDS);

function hasOnlySpellAttackRollModeModifierBenefitFields(effect: {
  readonly kind: string;
}): boolean {
  return Object.keys(effect).every((field) =>
    SPELL_ATTACK_ROLL_MODE_MODIFIER_BENEFIT_FIELD_SET.has(field),
  );
}

function spellSourceFilterClassName(
  spellSourceFilter: unknown,
): ClassName | null {
  /* v8 ignore next -- @preserve -- Unsupported structured input: Surface admission supplies an object with one recognized className; the alternatives reject malformed imported atoms. */
  if (
    typeof spellSourceFilter !== "object" ||
    spellSourceFilter === null ||
    !("className" in spellSourceFilter) ||
    typeof spellSourceFilter.className !== "string" ||
    !isClassName(spellSourceFilter.className)
  ) {
    return null;
  }
  return spellSourceFilter.className;
}

const CLASS_NAME_SET: ReadonlySet<string> = new Set(CLASS_NAMES);

function isClassName(value: string): value is ClassName {
  return CLASS_NAME_SET.has(value);
}

function numericDeltaForClassLevel(
  delta: DiceDelta,
  classLevel: ClassLevel,
): number | null {
  if (delta.kind === "fixed_number") {
    return delta.sign === "-" ? -delta.amount : delta.amount;
  }
  if (delta.kind === "threshold_tiers" && delta.axis === "class") {
    const value = delta.tiers.reduce(
      (current, tier) => (classLevel >= tier.atLevel ? tier.value : current),
      delta.base,
    );
    return delta.sign === "-" ? -value : value;
  }
  return null;
}
