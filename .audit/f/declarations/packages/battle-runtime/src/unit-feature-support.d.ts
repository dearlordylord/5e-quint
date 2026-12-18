import type {
  AttackRollDefenseSelection as SharedAttackRollDefenseSelection,
  CharacterClassLevel,
} from "@dnd/shared/game-facts";
import { Result } from "effect";
import { type ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { type CreatureType } from "@dnd/shared/game-facts";
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import { type AttackOutcomeTrigger } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import {
  ClassLevel,
  type DamageType,
  type DamageDieSize,
  type MovementFeet,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { DamageTakenReactionTrigger } from "./damage-taken-reaction-trigger.ts";
import type { SpellOutcomeTrigger } from "./spell-outcome-trigger.ts";
import type {
  Ability,
  ActionRestriction,
  ClassName,
  DragonbornSpeciesSource,
  SpeciesLineageChoiceMechanics,
  StandardActionKind,
  AuthoredUnitSource,
} from "@dnd/surface/surface/types";
import type { BattleUnitRef } from "./battle-init.ts";
import {
  type CharacterBattleClassLevel,
  type CharacterBattleClassLevelInit,
} from "./character-class-level.ts";
import { type BrutalStrikeProfile } from "./procedure-execution/brutal-strike.ts";
import { type AtomicClassFeatureProcedureFacts } from "./procedure-admission/atomic-class-feature.ts";
import { type FailedSavingThrowRerollProcedureFacts } from "./procedure-admission/failed-saving-throw-reroll.ts";
import { type MonkFocusProcedureFacts } from "./procedure-admission/monk-focus.ts";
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
export declare const WEAPON_OR_UNARMED_CRITICAL_RANGE_19_SUPPORT_PROFILE =
  "weaponOrUnarmedCriticalRange19";
export declare const ATTACK_DAMAGE_RIDER_SUPPORT_PROFILE = "attackDamageRider";
export declare const COMBAT_TURN_START_HEROIC_INSPIRATION_SUPPORT_PROFILE =
  "combatTurnStartHeroicInspiration";
export declare const SAVE_DAMAGE_REPLACEMENT_SUPPORT_PROFILE =
  "saveDamageReplacement";
export declare const REACTION_ROLL_OR_DAMAGE_REDUCTION_SUPPORT_PROFILE =
  "reactionRollOrDamageReduction";
export declare const ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE =
  "attackDamageReductionZeroDamageRedirect";
export declare const PASSIVE_ARMOR_CLASS_BONUS_SUPPORT_PROFILE =
  "passiveArmorClassBonus";
export declare const INITIATIVE_PROFICIENCY_AND_SWAP_SUPPORT_PROFILE =
  "initiativeProficiencyAndSwap";
export declare const ATTACK_ACTION_AREA_SAVE_DAMAGE_REPLACEMENT_SUPPORT_PROFILE =
  "attackActionAreaSaveDamageReplacement";
export declare const D20_TEST_NATURAL_ONE_REROLL_SUPPORT_PROFILE =
  "d20TestNaturalOneReroll";
export declare const PASSIVE_SAVING_THROW_ROLL_MODE_SUPPORT_PROFILE =
  "passiveSavingThrowRollMode";
export declare const PASSIVE_ABILITY_CHECK_ROLL_MODE_SUPPORT_PROFILE =
  "passiveAbilityCheckRollMode";
export declare const PASSIVE_DAMAGE_RESISTANCE_SUPPORT_PROFILE =
  "passiveDamageResistance";
export declare const SPELL_DAMAGE_ROLL_ABILITY_MODIFIER_SUPPORT_PROFILE =
  "spellDamageRollAbilityModifier";
export declare const ACROBATIC_MOVEMENT_SUPPORT_PROFILE = "acrobaticMovement";
export declare const D20_TEST_DIE_MINIMUM_SUPPORT_PROFILE = "d20TestDieMinimum";
export declare const CREATURE_SPACE_MOVEMENT_PERMISSION_SUPPORT_PROFILE =
  "creatureSpaceMovementPermission";
export * from "./unit-feature-execution-constants.ts";
import {
  ATTACK_DAMAGE_DIE_FLOOR_MINIMUM_RESULT,
  ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE,
  ATTACK_ROLL_MISS_TO_HIT_REPLACEMENT_SUPPORT_PROFILE,
  BRUTAL_STRIKE_SUPPORT_PROFILE,
  BONUS_ACTION_DASH_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE,
  BONUS_ACTION_DELEGATED_STANDARD_ACTIONS_SUPPORT_PROFILE,
  CUNNING_STRIKE_OPTION_GRANT_SUPPORT_PROFILE,
  DRACONIC_ANCESTRY_DAMAGE_TYPE_HOLE_ID,
  SLEEPLESS_SUPPORT_PROFILE,
  HIDE_ACTION_OBSCUREMENT_PERMISSION_SUPPORT_PROFILE,
  HUNTERS_PREY_SUPPORT_PROFILE,
  LIGHT_EXTRA_ATTACK_DAMAGE_ABILITY_MODIFIER_SUPPORT_PROFILE,
  PASSIVE_RANGED_ATTACK_ROLL_BONUS_SUPPORT_PROFILE,
  TACTICAL_MASTER_REPLACEMENT_MASTERY_PROPERTIES,
  TACTICAL_MASTER_REPLACEMENT_SUPPORT_PROFILE,
  WEAPON_DAMAGE_DICE_ROLL_CHOICE_SUPPORT_PROFILE,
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
  type OngoingFeatureLifecycleProfile,
  type OngoingFeatureRollModifier,
  type OngoingFeatureAbilityCheckRollMode,
  type OngoingFeatureSizeSetting,
  type OngoingFeatureSpeedBonus,
  type OngoingFeatureSpeedGrant,
  type OngoingFeatureWildShapeRetention,
  type PassiveSavingThrowRollModeProfile,
  type PassiveSpeedBonusCondition,
  type PassiveSpeedBonusProfile,
  type PassiveSpeedKindGrantKind,
  type PassiveSpeedKindGrantProfile,
  type AttackDamageRiderDamageType,
  type AttackDamageRiderRollEligibility,
} from "./unit-feature-execution-constants.ts";
export declare const ZERO_HIT_POINT_REPLACEMENT_SUPPORT_PROFILE =
  "zeroHitPointReplacement";
export declare const D20_TEST_FEATURE_DIE_SUPPORT_PROFILE = "d20TestFeatureDie";
export declare const FAILED_SAVING_THROW_REROLL_SUPPORT_PROFILE =
  "failedSavingThrowReroll";
export declare const BARDIC_INSPIRATION_GRANT_SUPPORT_PROFILE =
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
import { type BattleDruidWildShapeKnownFormSupportProfile } from "./druid-wild-shape-support-execution.ts";
export declare const DRUID_BEAST_SPELLS_CLASS_LEVEL = 18;
export declare const DRUID_WILD_COMPANION_SPELL_CAST_SUPPORT_PROFILE =
  "druidWildCompanionSpellCast";
export declare const SPELL_SLOT_HEALING_MODIFIER_SUPPORT_PROFILE =
  "spellSlotHealingModifier";
export declare const SPELL_SLOT_HEALING_CASTER_RECOVERY_SUPPORT_PROFILE =
  "spellSlotHealingCasterRecovery";
export declare const MAGIC_ACTION_HEALING_POOL_SUPPORT_PROFILE =
  "magicActionHealingPool";
export declare const MAGIC_ACTION_AREA_SAVE_DAMAGE_HEALING_SUPPORT_PROFILE =
  "magicActionAreaSaveDamageHealing";
export declare const MAGIC_ACTION_SAVE_GATED_CONDITION_SUPPORT_PROFILE =
  "magicActionSaveGatedCondition";
export declare const ENEMY_ZERO_HIT_POINT_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE =
  "enemyZeroHitPointTemporaryHitPoints";
export declare const REMARKABLE_ATHLETE_SUPPORT_PROFILE = "remarkableAthlete";
export declare const OPEN_HAND_TECHNIQUE_SUPPORT_PROFILE = "openHandTechnique";
export declare const STUNNING_STRIKE_SUPPORT_PROFILE = "stunningStrike";
export declare const PALADIN_SACRED_WEAPON_SUPPORT_PROFILE =
  "paladinSacredWeapon";
export declare const ROGUE_STEADY_AIM_SUPPORT_PROFILE = "rogueSteadyAim";
export declare const POTENT_CANTRIP_SUPPORT_PROFILE = "potentCantrip";
export declare const CLASS_CANTRIP_DAMAGE_MODIFIER_SUPPORT_PROFILE =
  "classCantripDamageModifier";
export declare const GRAPPLER_SUPPORT_PROFILE = "grappler";
export declare const RETALIATION_REACTION_ATTACK_SUPPORT_PROFILE =
  "retaliationReactionAttack";
declare const MONK_FOCUS_RESOURCE_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
type DraconicAncestryDamageTypeSource =
  DragonbornSpeciesSource["draconicAncestry"]["damageType"];
type DraconicAncestryDamageType =
  DraconicAncestryDamageTypeSource["options"][number]["damageType"];
/** The species lineage a character chose, as an option id of its lineage trait. */
export type BattleSpeciesLineageId =
  SpeciesLineageChoiceMechanics["options"][number]["id"];
/**
 * Facts a character's species choices supply to its trait profiles. A species
 * offers at most one of these choices.
 */
export type BattleUnitSupportProfileSourceFacts =
  | {
      readonly draconicAncestryDamageType: DraconicAncestryDamageType;
      readonly speciesLineageId?: never;
    }
  | {
      readonly speciesLineageId: BattleSpeciesLineageId;
      readonly draconicAncestryDamageType?: never;
    };
export declare const BATTLE_UNIT_SUPPORT_PROFILES: readonly [
  "markedCreatureDefensesDisclosure",
  "combatTurnStartHeroicInspiration",
  "attackRollDefense",
  "alternateActionCost",
  "weaponOrUnarmedCriticalRange19",
  "attackDamageRider",
  "saveDamageReplacement",
  "reactionRollOrDamageReduction",
  "attackDamageReductionZeroDamageRedirect",
  "passiveArmorClassBonus",
  "passiveRangedAttackRollBonus",
  "initiativeProficiencyAndSwap",
  "attackRollMissToHitReplacement",
  "attackActionAreaSaveDamageReplacement",
  "d20TestNaturalOneReroll",
  "passiveSavingThrowRollMode",
  "passiveAbilityCheckRollMode",
  "passiveDamageResistance",
  "passiveSpeedBonus",
  "passiveSpeedKindGrants",
  "acrobaticMovement",
  "d20TestDieMinimum",
  "creatureSpaceMovementPermission",
  "hideActionObscurementPermission",
  "sleepless",
  "weaponDamageDiceRollChoice",
  "attackDamageDieFloor",
  "lightExtraAttackDamageAbilityModifier",
  "martialArtsAttackProjection",
  "attackActionAttackCountScaling",
  "bardicInspirationGrant",
  "druidWildShapeKnownForm",
  "druidWildCompanionSpellCast",
  "bonusActionDashTemporaryHitPoints",
  "d20TestFeatureDie",
  "ongoingFeatureAugment",
  "emanationAura",
  "emanationAuraRadius",
  "emanationAuraMemberGrant",
  "featureFailedSaveDamageRoll",
  "failedSavingThrowReroll",
  "monkFocusBattleOptions",
  "spellSlotHealingModifier",
  "spellSlotHealingCasterRecovery",
  "magicActionHealingPool",
  "magicActionAreaSaveDamageHealing",
  "magicActionSaveGatedCondition",
  "enemyZeroHitPointTemporaryHitPoints",
  "bonusActionDelegatedStandardActions",
  "remarkableAthlete",
  "openHandTechnique",
  "stunningStrike",
  "cunningStrike",
  "cunningStrikeOptionGrant",
  "paladinSacredWeapon",
  "huntersPrey",
  "rogueSteadyAim",
  "potentCantrip",
  "classCantripDamageModifier",
  "spellDamageRollAbilityModifier",
  "grappler",
  "brutalStrike",
  "retaliationReactionAttack",
  "weaponMasterySap",
  "weaponMasteryTopple",
  "weaponMasteryCleave",
  "weaponMasteryPush",
  "weaponMasterySlow",
  "weaponMasteryGraze",
  "weaponMasteryVex",
  "tacticalMasterReplacement",
  "zeroHitPointReplacement",
];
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
    readonly amount: {
      readonly kind: "proficiencyBonus";
    };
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
  readonly activationCost: {
    readonly kind: "replaceAttack";
  };
  readonly resource: {
    readonly cap: {
      readonly kind: "proficiencyBonus";
    };
    readonly resetCadence: "longRest";
  };
  readonly area: {
    readonly origin: {
      readonly kind: "self";
    };
    readonly shapeChoice: readonly [
      {
        readonly kind: "cone";
        readonly lengthFeet: MovementFeet;
      },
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
      readonly base: {
        readonly dice: 1;
        readonly dieSize: 10;
      };
      readonly tiers: readonly [
        {
          readonly atLevel: 5;
          readonly dice: 2;
        },
        {
          readonly atLevel: 11;
          readonly dice: 3;
        },
        {
          readonly atLevel: 17;
          readonly dice: 4;
        },
      ];
    };
    readonly onSuccess: "halfDamage";
  };
};
export type BattleAttackActionAreaSaveDamageReplacementSupportProfile = {
  readonly kind: typeof ATTACK_ACTION_AREA_SAVE_DAMAGE_REPLACEMENT_SUPPORT_PROFILE;
  readonly breath: AttackActionAreaSaveDamageReplacementProfile;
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
      };
};
export type BattlePassiveDamageResistanceSupportProfile = {
  readonly kind: typeof PASSIVE_DAMAGE_RESISTANCE_SUPPORT_PROFILE;
  readonly resistance: PassiveDamageResistanceProfile;
};
export type BattleAttackActionAttackCountScalingSupportProfile = {
  readonly kind: typeof ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE;
  readonly additionalAttacks: BattleAttackActionAdditionalAttacks;
};
export type BonusActionDashTemporaryHitPointsProfile = {
  readonly activationCost: {
    readonly kind: "bonusAction";
    readonly action: "dash";
  };
  readonly temporaryHitPoints: {
    readonly amount: {
      readonly kind: "proficiencyBonus";
    };
  };
  readonly resource: {
    readonly cap: {
      readonly kind: "proficiencyBonus";
    };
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
  readonly activatesWith: {
    readonly resourceUnitId: AuthoredUnitSource["id"];
  };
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
  readonly activatesWith: {
    readonly resourceUnitId: AuthoredUnitSource["id"];
  };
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
    readonly dc: "classSpellcastingSpellSaveDc";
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
    readonly dc: "classSpellcastingSpellSaveDc";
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
  readonly feet: {
    readonly kind: "walkSpeed";
  };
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
  {
    readonly kind: "d20TestDieMinimum";
  }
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
  readonly to: {
    readonly kind: "bonusAction";
  };
};
export type BattleBonusActionDelegatedStandardActionsSupportProfile = {
  readonly kind: typeof BONUS_ACTION_DELEGATED_STANDARD_ACTIONS_SUPPORT_PROFILE;
  readonly activationCost: {
    readonly kind: "bonusAction";
  };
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
    readonly distance: {
      readonly kind: "halfSpeed";
    };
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
      readonly save: {
        readonly ability: "str";
      };
      readonly distanceFeet: MovementFeet;
    };
    readonly applyConditionOnFailedSave: {
      readonly kind: "applyConditionOnFailedSave";
      readonly save: {
        readonly ability: "dex";
      };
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
  readonly savingThrow: {
    readonly ability: "con";
  };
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
> = Mechanics extends {
  readonly family: Family;
}
  ? Mechanics
  : never;
type AuthoredUnitMechanicsFamilyMember<
  Unit,
  Family extends string,
> = Unit extends {
  readonly mechanics: infer Mechanics;
}
  ? MechanicsFamilyMember<Mechanics, Family> extends infer FamilyMechanics
    ? [FamilyMechanics] extends [never]
      ? never
      : Omit<Unit, "mechanics"> & {
          readonly mechanics: FamilyMechanics;
        }
    : never
  : never;
type CunningStrikeUnit = AuthoredUnitMechanicsFamilyMember<
  AuthoredUnitSource,
  "cunning_strike"
>;
type PaladinSacredWeaponUnit = AuthoredUnitMechanicsFamilyMember<
  AuthoredUnitSource,
  "sacred_weapon"
>;
type PaladinSacredWeaponMechanics = PaladinSacredWeaponUnit["mechanics"];
type CunningStrikeOptionGrantUnit = AuthoredUnitMechanicsFamilyMember<
  AuthoredUnitSource,
  "cunning_strike_option_grant"
>;
type CunningStrikeMechanics = CunningStrikeUnit["mechanics"];
export type CunningStrikeSurfaceOption =
  CunningStrikeMechanics["options"][number];
export type CunningStrikeOptionGrantSurfaceOption =
  CunningStrikeOptionGrantUnit["mechanics"]["option"];
export declare const CUNNING_STRIKE_END_TURN_COVER_DEGREES: readonly [
  "none",
  "half",
  "threeQuarters",
  "total",
];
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
export type HuntersPreyWoundedTargetWeaponDamageProfile = {
  readonly kind: "woundedTargetWeaponDamage";
  readonly trigger: AttackOutcomeTrigger;
  readonly targetPredicate: "missingAnyHitPoints";
  readonly usageLimit: "oncePerTurn";
  readonly damage: {
    readonly kind: "addAttackDamageDice";
    readonly dice: {
      readonly dice: 1;
      readonly dieSize: 8;
    };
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
export type RogueSteadyAimProfile = {
  readonly activationCost: {
    readonly kind: "bonusAction";
  };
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
  | BattleEnemyZeroHitPointTemporaryHitPointsSupportProfile
  | BattleDruidWildShapeKnownFormSupportProfile
  | BattleRemarkableAthleteSupportProfile
  | BattleOpenHandTechniqueSupportProfile
  | BattleStunningStrikeSupportProfile
  | BattleCunningStrikeSupportProfile
  | BattleCunningStrikeOptionGrantSupportProfile
  | BattlePaladinSacredWeaponSupportProfile
  | BattleHuntersPreySupportProfile
  | BattleAttackRollDefenseSupportProfile
  | BattleRogueSteadyAimSupportProfile
  | BattlePotentCantripSupportProfile
  | BattleClassCantripDamageModifierSupportProfile
  | BattleSpellDamageRollAbilityModifierSupportProfile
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
      | "d20TestNaturalOneReroll"
      | "passiveSavingThrowRollMode"
      | "passiveAbilityCheckRollMode"
      | "passiveDamageResistance"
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
      | "enemyZeroHitPointTemporaryHitPoints"
      | "druidWildShapeKnownForm"
      | "remarkableAthlete"
      | "openHandTechnique"
      | "stunningStrike"
      | "cunningStrike"
      | "cunningStrikeOptionGrant"
      | "paladinSacredWeapon"
      | "huntersPrey"
      | "attackRollDefense"
      | "rogueSteadyAim"
      | "potentCantrip"
      | "classCantripDamageModifier"
      | "spellDamageRollAbilityModifier"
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
  readonly provenance: {
    readonly kind: "classic-2024-mechanics-source-lane";
  };
  readonly kind: "class_feature";
  readonly mechanics: {
    readonly family: "alternate_action_cost";
    readonly from: {
      readonly kind: "standard_action";
      readonly actions: readonly StandardActionKind[];
    };
    readonly to: {
      readonly kind: "bonus_action";
    };
  };
};
export type BattleUnitSupportSource =
  | AuthoredUnitSource
  | ClassicNonSrdMechanicsUnit;
type BattleUnitSupportProfilesInput = {
  readonly unit: BattleUnitSupportSource;
  readonly classLevels?: readonly CharacterBattleClassLevel[];
  readonly sourceFacts?: BattleUnitSupportProfileSourceFacts;
};
export declare function battleUnitSupportProfilesForUnit(
  input: BattleUnitSupportProfilesInput,
): Result.Result<
  readonly BattleUnitSupportProfile[],
  BattleUnitSupportProfileIssue
>;
type ClassFeatureUnit = Extract<
  AuthoredUnitSource,
  {
    readonly kind: "class_feature";
  }
>;
/**
 * The Unit the battle runs for a class feature whose option was chosen when
 * the feature was gained. A chosen on-hit trigger, cantrip damage modifier or
 * composite takes the place of the choice (SRD 5.2.1 classes.md: Blessed
 * Strikes, Elemental Fury, Potent Spellcasting, Elemental Affinity). A passive
 * option stays with the character build, which folds its grants in.
 */
export declare function battleUnitForSelectedFeatureOption<
  Unit extends BattleUnitSupportSource,
>(
  unit: Unit,
  selectedOption: BattleUnitSupportProfileSelectedOption | undefined,
): Result.Result<Unit | ClassFeatureUnit, BattleUnitSupportProfileIssue>;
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
export declare function battleUnitRefWithSupportProfiles<
  Unit extends BattleUnitSupportSource,
>(
  input: BattleUnitRefSupportInput<Unit>,
): Result.Result<
  BattleUnitRef & {
    readonly unit: Unit | ClassFeatureUnit;
  },
  BattleUnitSupportProfileIssue
>;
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
            | {
                readonly kind: "halfDamage";
              }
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
export type PassiveArmorClassBonusProfile = {
  readonly bonus: 1;
  readonly condition: {
    readonly kind: "wearingArmor";
    readonly categories: readonly ["light", "medium", "heavy"];
  };
};
export type PassiveSpeedKindGrantsProfile = {
  readonly speed?: PassiveSpeedBonusProfile;
  readonly grants: PassiveSpeedKindGrantProfiles;
};
export declare const ACROBATIC_MOVEMENT_PATHS: readonly [
  "alongVerticalSurface",
  "acrossLiquid",
];
export type AcrobaticMovementPath = (typeof ACROBATIC_MOVEMENT_PATHS)[number];
export type AcrobaticMovementProfile = {
  readonly condition: Extract<
    PassiveSpeedBonusCondition,
    {
      readonly kind: "unarmoredUnshielded";
    }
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
      readonly sizeSetting?: OngoingFeatureSizeSetting;
      readonly abilityCheckRollModes: readonly OngoingFeatureAbilityCheckRollMode[];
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
export declare function battleBonusActionStandardActionSupportForUnit(
  unit: BattleUnitSupportSource,
): BattleBonusActionStandardActionSupport;
type BattleBonusActionDelegatedStandardActionsSupport =
  | BattleBonusActionDelegatedStandardActionsSupportProfile
  | "unsupported"
  | null;
export declare function battleBonusActionDelegatedStandardActionsSupportForUnit(
  unit: BattleUnitSupportSource,
): BattleBonusActionDelegatedStandardActionsSupport;
export declare function battleMonkFocusBattleOptionsSupportForUnit(
  unit: AuthoredUnitSource,
): BattleMonkFocusBattleOptionsSupport;
export declare function isClassicNonSrdMechanicsUnit(
  unit: BattleUnitSupportSource,
): unit is ClassicNonSrdMechanicsUnit;
export declare function battleWeaponOrUnarmedCriticalRange19SupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponOrUnarmedCriticalRange19Support;
export declare function battleAttackDamageRiderSupportForUnit(
  unit: AuthoredUnitSource,
): BattleAttackDamageRiderSupport;
export type BattleSaveDamageReplacementSupport =
  | "saveDamageReplacement"
  | "unsupported"
  | null;
export declare function battleSaveDamageReplacementSupportForUnit(
  unit: AuthoredUnitSource,
): BattleSaveDamageReplacementSupport;
export type BattleReactionRollOrDamageReductionSupport =
  | "reactionRollOrDamageReduction"
  | "attackDamageReductionZeroDamageRedirect"
  | "unsupported"
  | null;
export declare function battleReactionRollOrDamageReductionSupportForUnit(
  unit: AuthoredUnitSource,
): BattleReactionRollOrDamageReductionSupport;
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
export declare function battlePassiveArmorClassBonusSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePassiveArmorClassBonusSupport;
export declare function battlePassiveRangedAttackRollBonusSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePassiveRangedAttackRollBonusSupport;
export declare function battleInitiativeProficiencyAndSwapSupportForUnit(
  unit: AuthoredUnitSource,
): BattleInitiativeProficiencyAndSwapSupport;
export declare function battleAttackRollMissToHitReplacementSupportForUnit(
  unit: AuthoredUnitSource,
): BattleAttackRollMissToHitReplacementSupport;
export declare function battleAttackActionAreaSaveDamageReplacementSupportForUnit(input: {
  readonly unit: AuthoredUnitSource;
  readonly draconicAncestryDamageType?: DraconicAncestryDamageType | undefined;
}): BattleAttackActionAreaSaveDamageReplacementSupport;
export declare function battleD20TestNaturalOneRerollSupportForUnit(
  unit: AuthoredUnitSource,
): BattleD20TestNaturalOneRerollSupport;
export declare function battlePassiveSavingThrowRollModeSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePassiveSavingThrowRollModeSupport;
export declare function battlePassiveAbilityCheckRollModeSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePassiveAbilityCheckRollModeSupport;
export declare function battlePassiveDamageResistanceSupportForUnit(input: {
  readonly unit: AuthoredUnitSource;
  readonly draconicAncestryDamageType?: DraconicAncestryDamageType | undefined;
  readonly speciesLineageId?: BattleSpeciesLineageId | undefined;
}): BattlePassiveDamageResistanceSupport;
export declare function battlePassiveSpeedBonusSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePassiveSpeedBonusSupport;
export declare function battlePassiveSpeedKindGrantsSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePassiveSpeedKindGrantsSupport;
export declare function battleAcrobaticMovementSupportForUnit(
  unit: AuthoredUnitSource,
): BattleAcrobaticMovementSupport;
/**
 * The D20 Test die minimum a class-feature record admits, or null for any
 * other record. The family's fields are closed literals, so a decoded record
 * of this family always admits.
 */
export declare function d20TestDieMinimumProfileForUnit(
  unit: AuthoredUnitSource,
): D20TestDieMinimumProfile | null;
export declare function battleCreatureSpaceMovementPermissionSupportForUnit(
  unit: AuthoredUnitSource,
): BattleCreatureSpaceMovementPermissionSupport;
export declare function battleHideActionObscurementPermissionSupportForUnit(
  unit: AuthoredUnitSource,
): BattleHideActionObscurementPermissionSupport;
export declare function battleWeaponDamageDiceRollChoiceSupportForUnit(
  unit: AuthoredUnitSource,
): BattleWeaponDamageDiceRollChoiceSupport;
export declare function battleAttackDamageDieFloorSupportForUnit(
  unit: AuthoredUnitSource,
): BattleAttackDamageDieFloorSupport;
export declare function battleLightExtraAttackDamageAbilityModifierSupportForUnit(
  unit: AuthoredUnitSource,
): BattleLightExtraAttackDamageAbilityModifierSupport;
export declare function battleMartialArtsAttackProjectionSupportForUnit(
  unit: AuthoredUnitSource,
): BattleMartialArtsAttackProjectionSupport;
export declare function battleAttackActionAttackCountScalingSupportForUnit(
  unit: AuthoredUnitSource,
): BattleAttackActionAttackCountScalingSupport;
export declare function battleZeroHitPointReplacementSupportForUnit(
  unit: AuthoredUnitSource,
): BattleZeroHitPointReplacementSupport;
export declare function battleBonusActionDashTemporaryHitPointsSupportForUnit(
  unit: AuthoredUnitSource,
): BattleBonusActionDashTemporaryHitPointsSupport;
export declare function battleD20TestFeatureDieSupportForUnit(
  unit: AuthoredUnitSource,
): BattleD20TestFeatureDieSupport;
export declare function battleFailedSavingThrowRerollSupportForUnit(
  unit: AuthoredUnitSource,
): BattleFailedSavingThrowRerollSupport;
export declare function battleSpellSlotHealingModifierSupportForUnit(
  unit: AuthoredUnitSource,
): BattleSpellSlotHealingModifierSupport;
export declare function battleMagicActionHealingPoolSupportForUnit(
  unit: AuthoredUnitSource,
): BattleMagicActionHealingPoolSupport;
export declare function battleMagicActionAreaSaveDamageHealingSupportForUnit(
  unit: AuthoredUnitSource,
  classLevels?: readonly CharacterBattleClassLevel[],
): BattleMagicActionAreaSaveDamageHealingSupport;
export declare function battleEnemyZeroHitPointTemporaryHitPointsSupportForUnit(
  unit: AuthoredUnitSource,
): BattleEnemyZeroHitPointTemporaryHitPointsSupport;
export declare function battleRemarkableAthleteSupportForUnit(
  unit: AuthoredUnitSource,
): BattleRemarkableAthleteSupport;
export declare function battleOpenHandTechniqueSupportForUnit(
  unit: AuthoredUnitSource,
): BattleOpenHandTechniqueSupport;
export declare function battleStunningStrikeSupportForUnit(
  unit: AuthoredUnitSource,
): BattleStunningStrikeSupport;
export declare function battleCunningStrikeSupportForUnit(
  unit: AuthoredUnitSource,
): BattleCunningStrikeSupport;
export declare function battleCunningStrikeOptionGrantSupportForUnit(
  unit: AuthoredUnitSource,
): BattleCunningStrikeOptionGrantSupport;
export declare function battlePaladinSacredWeaponSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePaladinSacredWeaponSupport;
export declare function battleHuntersPreySupportForUnit(
  unit: BattleUnitSupportSource,
  selectedOption?: BattleUnitSupportProfileSelectedOption,
): BattleHuntersPreySupport;
export declare function battleRogueSteadyAimSupportForUnit(
  unit: AuthoredUnitSource,
): BattleRogueSteadyAimSupport;
export declare function battlePotentCantripSupportForUnit(
  unit: AuthoredUnitSource,
): BattlePotentCantripSupport;
export declare function zeroHitPointReplacementProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  {
    readonly kind: "zeroHitPointReplacement";
  }
> | null;
export declare function bonusActionDashTemporaryHitPointsProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  {
    readonly kind: "bonusActionDashTemporaryHitPoints";
  }
> | null;
export declare function d20TestFeatureDieProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  {
    readonly kind: "d20TestFeatureDie";
  }
> | null;
type D20TestFeatureDieMechanics = Extract<
  Extract<
    AuthoredUnitSource,
    {
      readonly kind: "class_feature";
    }
  >["mechanics"],
  {
    readonly family: "d20_test_feature_die";
  }
>;
/** The feature's own uses, when Battle supports them as its resource. */
export declare function d20TestFeatureDieOwnUseResource(
  unit: AuthoredUnitSource,
):
  | Extract<
      D20TestFeatureDieMechanics["spends"],
      {
        readonly kind: "own_use";
      }
    >["resource"]
  | null;
export declare function failedSavingThrowRerollProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  {
    readonly kind: "failedSavingThrowReroll";
  }
> | null;
export declare function spellSlotHealingModifierProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  {
    readonly kind: "spellSlotHealingModifier";
  }
> | null;
export declare function magicActionHealingPoolProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  {
    readonly kind: "magicActionHealingPool";
  }
> | null;
export declare function magicActionAreaSaveDamageHealingProfileForUnit(
  unit: AuthoredUnitSource,
  classLevels?: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  {
    readonly kind: "magicActionAreaSaveDamageHealing";
  }
> | null;
export declare function magicActionSaveGatedConditionProfileForUnit(
  unit: AuthoredUnitSource,
  classLevels?: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  {
    readonly kind: "magicActionSaveGatedCondition";
  }
> | null;
export declare function battleMagicActionSaveGatedConditionSupportForUnit(
  unit: AuthoredUnitSource,
  classLevels?: readonly CharacterBattleClassLevel[],
): BattleMagicActionSaveGatedConditionSupport;
export declare function enemyZeroHitPointTemporaryHitPointsProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  {
    readonly kind: "enemyZeroHitPointTemporaryHitPoints";
  }
> | null;
export declare function attackActionAttackCountScalingProfileForUnit(
  unit: AuthoredUnitSource,
): Extract<
  SupportedUnitFeatureProfile,
  {
    readonly kind: "attackActionAttackCountScaling";
  }
> | null;
export declare function passiveArmorClassBonusProfileForUnit(
  unit: AuthoredUnitSource,
): PassiveArmorClassBonusProfile | null;
export declare function passiveRangedAttackRollBonusProfileForUnit(
  unit: AuthoredUnitSource,
): PassiveRangedAttackRollBonusProfile | null;
export declare function initiativeProficiencyAndSwapProfileForUnit(
  unit: AuthoredUnitSource,
): InitiativeProficiencyAndSwapProfile | null;
export declare function attackRollMissToHitReplacementProfileForUnit(
  unit: AuthoredUnitSource,
): AttackRollMissToHitReplacementProfile | null;
export declare function attackActionAreaSaveDamageReplacementProfileForUnit(input: {
  readonly unit: AuthoredUnitSource;
  readonly draconicAncestryDamageType: DraconicAncestryDamageType;
}): Extract<
  SupportedUnitFeatureProfile,
  {
    readonly kind: "attackActionAreaSaveDamageReplacement";
  }
> | null;
export declare function unitHasAttackActionAreaSaveDamageReplacementResourceShape(
  unit: AuthoredUnitSource,
): boolean;
/**
 * The spell damage roll ability modifiers a class feature gives, as its own
 * mechanics or as parts of a chosen composite option.
 */
export declare function battleSpellDamageRollAbilityModifierSupportsForUnit(
  unit: AuthoredUnitSource,
): readonly BattleSpellDamageRollAbilityModifierSupportProfile[];
export declare function passiveDamageResistanceProfileForUnit(input: {
  readonly unit: AuthoredUnitSource;
  readonly draconicAncestryDamageType?: DraconicAncestryDamageType | undefined;
  readonly speciesLineageId?: BattleSpeciesLineageId | undefined;
}): PassiveDamageResistanceProfile | null;
export declare function passiveSavingThrowRollModeProfileForUnit(
  unit: AuthoredUnitSource,
): PassiveSavingThrowRollModeProfile | null;
export declare function passiveAbilityCheckRollModeProfileForUnit(
  unit: AuthoredUnitSource,
): PassiveAbilityCheckRollModeProfile | null;
export declare function passiveSpeedBonusProfileForUnit(
  unit: AuthoredUnitSource,
): PassiveSpeedBonusProfile | null;
export declare function passiveSpeedKindGrantsProfileForUnit(
  unit: AuthoredUnitSource,
): PassiveSpeedKindGrantsProfile | null;
export declare function acrobaticMovementProfileForUnit(
  unit: AuthoredUnitSource,
): AcrobaticMovementProfile | null;
export declare function creatureSpaceMovementPermissionProfileForUnit(
  unit: AuthoredUnitSource,
): CreatureSpaceMovementPermissionProfile | null;
export declare function hideActionObscurementPermissionProfileForUnit(
  unit: AuthoredUnitSource,
): HideActionObscurementPermissionProfile | null;
export declare function attackDamageDieFloorProfileForUnit(
  unit: AuthoredUnitSource,
): AttackDamageDieFloorProfile | null;
export declare function lightExtraAttackDamageAbilityModifierProfileForUnit(
  unit: AuthoredUnitSource,
): LightExtraAttackDamageAbilityModifierProfile | null;
export declare function martialArtsAttackProjectionProfileForUnit(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
): Extract<
  SupportedUnitFeatureProfile,
  {
    readonly kind: "martialArtsAttackProjection";
  }
> | null;
export declare function parseSupportedUnitFeatureProfile(
  unit: AuthoredUnitSource,
  classLevels: readonly CharacterBattleClassLevel[],
  sourceFacts?: BattleUnitSupportProfileSourceFacts,
): SupportedUnitFeatureProfile | null;
export declare function battleGrapplerSupportForUnit(
  unit: AuthoredUnitSource,
): BattleGrapplerSupport;
export declare function battleBrutalStrikeSupportForUnit(
  unit: AuthoredUnitSource,
): BattleBrutalStrikeSupport;
export declare function battleBardicInspirationGrantSupportForUnit(
  unit: AuthoredUnitSource,
): typeof BARDIC_INSPIRATION_GRANT_SUPPORT_PROFILE | "unsupported" | null;
export declare function battleDruidWildShapeKnownFormSupportForUnit(
  unit: AuthoredUnitSource,
): BattleDruidWildShapeKnownFormSupport;
export declare function battleDruidWildCompanionSpellCastSupportForUnit(
  unit: AuthoredUnitSource,
):
  | typeof DRUID_WILD_COMPANION_SPELL_CAST_SUPPORT_PROFILE
  | "unsupported"
  | null;
export declare function battleTacticalMasterReplacementSupportForUnit(
  unit: AuthoredUnitSource,
): BattleTacticalMasterReplacementSupport;
export declare function battleRetaliationReactionAttackSupportForUnit(
  unit: AuthoredUnitSource,
): BattleRetaliationReactionAttackSupport;
/**
 * Whether a species trait is a timed ongoing feature whose every effect is a
 * bearer effect this profile admits (Draconic Flight, Large Form).
 */
export declare function speciesTraitHasOngoingFeatureMechanics(
  unit: AuthoredUnitSource,
): boolean;
export declare function requireCharacterClassLevel(
  classLevels: readonly CharacterBattleClassLevel[],
  className: ClassName,
): ClassLevel;
