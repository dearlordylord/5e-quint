import type { AttackOutcomeTrigger } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import { Match } from "effect";
export const LIGHT_EXTRA_ATTACK_DAMAGE_ABILITY_MODIFIER_SUPPORT_PROFILE =
  "lightExtraAttackDamageAbilityModifier";
export const DRACONIC_ANCESTRY_DAMAGE_TYPE_HOLE_ID =
  "species_dragonborn_draconic_ancestry_damage_type" as const;
export const DRACONIC_ANCESTRY_DAMAGE_TYPES = [
  "acid",
  "cold",
  "fire",
  "lightning",
  "poison",
] as const satisfies ReadonlyArray<DamageType>;
/** The D20 Tests a D20 Test feature die adds to. */
export const D20_TEST_FEATURE_DIE_TESTS = [
  "abilityCheck",
  "savingThrow",
] as const;
export type D20TestFeatureDieTest = (typeof D20_TEST_FEATURE_DIE_TESTS)[number];
/**
 * Which rolls a source that adds a die to a D20 Test is offered on: only a
 * roll that stands failed, or any roll once it is seen.
 */
export const D20_TEST_ADDED_DIE_OFFER_WINDOWS = [
  "failedD20Test",
  "anyD20Test",
] as const;
export type D20TestAddedDieOfferWindow =
  (typeof D20_TEST_ADDED_DIE_OFFER_WINDOWS)[number];
export const MARTIAL_ARTS_ATTACK_PROJECTION_SUPPORT_PROFILE =
  "martialArtsAttackProjection";
export const ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE =
  "attackActionAttackCountScaling";
export {
  BATTLE_ATTACK_ACTION_ADDITIONAL_ATTACKS,
  type BattleAttackActionAdditionalAttacks,
} from "@dnd/shared-algebras/action-economy-algebra";
export const BONUS_ACTION_DASH_TEMPORARY_HIT_POINTS_SUPPORT_PROFILE =
  "bonusActionDashTemporaryHitPoints";
export const BONUS_ACTION_DELEGATED_STANDARD_ACTIONS_SUPPORT_PROFILE =
  "bonusActionDelegatedStandardActions";
export const MONK_FOCUS_BATTLE_OPTIONS_SUPPORT_PROFILE =
  "monkFocusBattleOptions";
export const HIDE_ACTION_OBSCUREMENT_PERMISSION_SUPPORT_PROFILE =
  "hideActionObscurementPermission";
export const SLEEPLESS_SUPPORT_PROFILE = "sleepless";
export const PASSIVE_SPEED_BONUS_SUPPORT_PROFILE = "passiveSpeedBonus";
export const PASSIVE_SPEED_KIND_GRANTS_SUPPORT_PROFILE =
  "passiveSpeedKindGrants";
export const ALTERNATE_ACTION_COST_ACTIONS = [
  "dash",
  "disengage",
  "hide",
] as const satisfies ReadonlyArray<StandardActionKind>;
export type AlternateActionCostAction =
  (typeof ALTERNATE_ACTION_COST_ACTIONS)[number];
export type HideActionObscurementPermissionProfile = {
  readonly allowedObscurement: {
    readonly kind: "obscuredOnlyByCreature";
    readonly creatureSizeRelationToSelf: "atLeastOneSizeLarger";
  };
};
import type { StandardActionKind } from "@dnd/shared/game-facts";
import type {
  ClassLevel,
  Condition,
  DamageType,
  MovementDeltaFeet,
} from "@dnd/shared/types";
import type { BattleMovementSpeedKind } from "./battle-subjects.ts";
import type { AttackRollMode } from "@dnd/shared-algebras/runtime-hole-algebra";
import type { Ability, MovementFeet } from "@dnd/shared/types";
import type { Size } from "@dnd/surface/surface/types";
import type {
  WeaponMasteryName,
  WeaponUsage,
} from "@dnd/surface/surface/types";
import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { CUNNING_STRIKE_OPTION_SELECTION_IDS as BASE_CUNNING_STRIKE_OPTION_SELECTION_IDS } from "@dnd/surface/surface/schema";
import { BRUTAL_STRIKE_OPTION_IDS } from "./procedure-execution/brutal-strike.ts";
export { BRUTAL_STRIKE_OPTION_IDS } from "./procedure-execution/brutal-strike.ts";

export const MARTIAL_ARTS_BASE_DIE_SIZE = 6;
export const MARTIAL_ARTS_DIE_TIERS = [
  { atLevel: 5, dieSize: 8 },
  { atLevel: 11, dieSize: 10 },
  { atLevel: 17, dieSize: 12 },
] as const;
export type MartialArtsDieSize =
  | typeof MARTIAL_ARTS_BASE_DIE_SIZE
  | (typeof MARTIAL_ARTS_DIE_TIERS)[number]["dieSize"];
export function martialArtsSrdDieSizeAtClassLevel(
  classLevel: ClassLevel,
): MartialArtsDieSize {
  return (
    MARTIAL_ARTS_DIE_TIERS.filter(
      (candidate) => classLevel >= candidate.atLevel,
    )
      .sort((left, right) => left.atLevel - right.atLevel)
      .at(-1)?.dieSize ?? MARTIAL_ARTS_BASE_DIE_SIZE
  );
}
export const PASSIVE_SPEED_KIND_GRANT_KINDS = [
  "climb",
  "swim",
] as const satisfies ReadonlyArray<BattleMovementSpeedKind>;
export type PassiveSpeedKindGrantKind =
  (typeof PASSIVE_SPEED_KIND_GRANT_KINDS)[number];
/** Speeds an ongoing feature grants while it lasts (Draconic Flight). */
export const ONGOING_FEATURE_SPEED_GRANT_KINDS = [
  "fly",
] as const satisfies ReadonlyArray<BattleMovementSpeedKind>;
export type OngoingFeatureSpeedGrantKind =
  (typeof ONGOING_FEATURE_SPEED_GRANT_KINDS)[number];
/** A Speed equal to the bearer's Speed while the ongoing feature lasts. */
export type OngoingFeatureSpeedGrant = {
  readonly speedKind: OngoingFeatureSpeedGrantKind;
  readonly speed: "equalToSpeed";
};
/** The size an ongoing feature gives its bearer while it lasts (Large Form). */
export type OngoingFeatureSizeSetting = { readonly size: Size };
/** The Tremorsense the bearer has while the ongoing feature lasts (Stonecunning). */
export type OngoingFeatureSenseGrant = {
  readonly sense: "tremorsense";
  readonly rangeFeet: number;
  /** The sense works only while its bearer is on or touching this. */
  readonly requiresContactWith?: "stone";
};
/**
 * A roll mode an ongoing feature gives its bearer's checks (Large Form, Rage)
 * or saving throws (Rage) with one ability.
 */
export type OngoingFeatureAbilityRollMode = {
  readonly mode: AttackRollMode;
  readonly ability: Ability;
};
/** A Speed increase while the ongoing feature lasts (Large Form). */
export type OngoingFeatureSpeedBonus = {
  readonly deltaFeet: MovementDeltaFeet;
};
/**
 * Whether an ongoing feature keeps working while its bearer is in a Wild Shape
 * form. Wild Shape keeps class features and feats but not species traits
 * (SRD 5.2.1 classes.md, Wild Shape, "Game Statistics"), so a species trait's
 * feature is set aside (ASSUMPTIONS.md A77).
 */
export const ONGOING_FEATURE_WILD_SHAPE_RETENTIONS = [
  "retained",
  "setAside",
] as const;
export type OngoingFeatureWildShapeRetention =
  (typeof ONGOING_FEATURE_WILD_SHAPE_RETENTIONS)[number];
export type PassiveSpeedBonusCondition =
  | {
      readonly kind: "notWearingArmor";
      readonly categories: readonly ["heavy"];
    }
  | { readonly kind: "unarmoredUnshielded" };
export type PassiveSpeedBonusProfile = {
  readonly deltaFeet: MovementDeltaFeet;
  readonly condition: PassiveSpeedBonusCondition;
};
export type BattlePassiveSpeedBonusSupportProfile = {
  readonly kind: typeof PASSIVE_SPEED_BONUS_SUPPORT_PROFILE;
  readonly deltaFeet: MovementDeltaFeet;
  readonly condition: PassiveSpeedBonusCondition;
};
export type PassiveSpeedKindGrantProfile = {
  readonly speedKind: PassiveSpeedKindGrantKind;
  readonly feet: { readonly kind: "walkSpeed" };
};
export type BattlePassiveSpeedKindGrantsSupportProfile = {
  readonly kind: typeof PASSIVE_SPEED_KIND_GRANTS_SUPPORT_PROFILE;
  readonly speed?: PassiveSpeedBonusProfile;
  readonly grants: readonly [
    PassiveSpeedKindGrantProfile,
    ...PassiveSpeedKindGrantProfile[],
  ];
};
export const HUNTERS_PREY_SUPPORT_PROFILE = "huntersPrey";
export const WEAPON_MASTERY_SAP_SUPPORT_PROFILE = "weaponMasterySap";
export const WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE = "weaponMasteryTopple";
export const WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE = "weaponMasteryCleave";
export const WEAPON_MASTERY_PUSH_SUPPORT_PROFILE = "weaponMasteryPush";
export const WEAPON_MASTERY_SLOW_SUPPORT_PROFILE = "weaponMasterySlow";
export const WEAPON_MASTERY_VEX_SUPPORT_PROFILE = "weaponMasteryVex";
export const WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE = "weaponMasteryGraze";
/**
 * Nick: "When you make the extra attack of the Light property, you can make it
 * as part of the Attack action instead of as a Bonus Action. You can make this
 * extra attack only once per turn" (SRD 5.2.1 equipment.md, Nick). It changes
 * the extra attack's cost, so it has no attack outcome trigger.
 */
export const WEAPON_MASTERY_NICK_SUPPORT_PROFILE = "weaponMasteryNick";
/** The Weapon Masteries whose admitted profile is their trigger alone. */
export const TRIGGER_ONLY_WEAPON_MASTERY_SUPPORT_PROFILES = [
  WEAPON_MASTERY_PUSH_SUPPORT_PROFILE,
  WEAPON_MASTERY_SAP_SUPPORT_PROFILE,
  WEAPON_MASTERY_SLOW_SUPPORT_PROFILE,
  WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE,
  WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE,
  WEAPON_MASTERY_VEX_SUPPORT_PROFILE,
] as const;
export type TriggerOnlyWeaponMasterySupportProfile =
  (typeof TRIGGER_ONLY_WEAPON_MASTERY_SUPPORT_PROFILES)[number];
export const WEAPON_MASTERY_PROPERTY_SUPPORT_PROFILES = [
  ...TRIGGER_ONLY_WEAPON_MASTERY_SUPPORT_PROFILES,
  WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE,
  WEAPON_MASTERY_NICK_SUPPORT_PROFILE,
] as const;
export type WeaponMasteryPropertySupportProfile =
  (typeof WEAPON_MASTERY_PROPERTY_SUPPORT_PROFILES)[number];
export const WEAPON_MASTERY_EXECUTION_PROPERTY_BY_SUPPORT_PROFILE = {
  [WEAPON_MASTERY_PUSH_SUPPORT_PROFILE]: "push",
  [WEAPON_MASTERY_SAP_SUPPORT_PROFILE]: "sap",
  [WEAPON_MASTERY_SLOW_SUPPORT_PROFILE]: "slow",
  [WEAPON_MASTERY_TOPPLE_SUPPORT_PROFILE]: "topple",
  [WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE]: "cleave",
  [WEAPON_MASTERY_GRAZE_SUPPORT_PROFILE]: "graze",
  [WEAPON_MASTERY_VEX_SUPPORT_PROFILE]: "vex",
  [WEAPON_MASTERY_NICK_SUPPORT_PROFILE]: "nick",
} as const satisfies Readonly<
  Record<WeaponMasteryPropertySupportProfile, WeaponMasteryName>
>;

export function weaponMasteryExecutionPropertyForSupportProfile(
  supportProfile: WeaponMasteryPropertySupportProfile,
): WeaponMasteryName {
  return WEAPON_MASTERY_EXECUTION_PROPERTY_BY_SUPPORT_PROFILE[supportProfile];
}
/** Which attacks may make a follow-up attack: melee only, or any range. */
export const FOLLOW_UP_ATTACK_RANGES = ["melee", "any"] as const;
export type FollowUpAttackRange = (typeof FOLLOW_UP_ATTACK_RANGES)[number];
/**
 * The second bound on a follow-up attack's target, beside its distance from
 * the first target: the attacker's reach, or the weapon's range.
 */
export const FOLLOW_UP_ATTACK_TARGET_BOUNDS = [
  "yourReach",
  "weaponRange",
] as const;
export type FollowUpAttackTargetBound =
  (typeof FOLLOW_UP_ATTACK_TARGET_BOUNDS)[number];
/**
 * How a follow-up attack's damage takes the attack's ability modifier: added
 * as usual, or added only when it is negative.
 */
export const FOLLOW_UP_ATTACK_DAMAGE_ABILITY_MODIFIERS = [
  "added",
  "negativeOnly",
] as const;
export type FollowUpAttackDamageAbilityModifier =
  (typeof FOLLOW_UP_ATTACK_DAMAGE_ABILITY_MODIFIERS)[number];
/**
 * An admitted follow-up attack: a use that lets an attack's hit or attack be
 * followed by another attack with the same weapon against a different
 * creature near the first target.
 */
export type BattleFollowUpAttack = {
  readonly weapon: "sameWeapon";
  readonly attackRange: FollowUpAttackRange;
  readonly target: {
    readonly kind: "differentCreatureNearFirstTarget";
    readonly withinFeetOfFirstTarget: MovementFeet;
    readonly alsoWithin: FollowUpAttackTargetBound;
    readonly notAttackedThisTurn: boolean;
  };
  readonly damageAbilityModifier: FollowUpAttackDamageAbilityModifier;
};
/**
 * An admitted Weapon Mastery: which mastery it is, and when it fires, from the
 * record's own trigger. Cleave, whose use is a follow-up attack, carries it.
 * Nick has no trigger: it changes what the Light property's extra attack costs.
 */
export type BattleWeaponMasterySupportProfile =
  | {
      readonly [Kind in TriggerOnlyWeaponMasterySupportProfile]: {
        readonly kind: Kind;
        readonly trigger: AttackOutcomeTrigger;
      };
    }[TriggerOnlyWeaponMasterySupportProfile]
  | {
      readonly kind: typeof WEAPON_MASTERY_CLEAVE_SUPPORT_PROFILE;
      readonly trigger: AttackOutcomeTrigger;
      readonly followUpAttack: BattleFollowUpAttack;
    }
  | { readonly kind: typeof WEAPON_MASTERY_NICK_SUPPORT_PROFILE };
export const TACTICAL_MASTER_REPLACEMENT_SUPPORT_PROFILE =
  "tacticalMasterReplacement";
export const TACTICAL_MASTER_REPLACEMENT_MASTERY_PROPERTIES = [
  "push",
  "sap",
  "slow",
] as const satisfies ReadonlyArray<WeaponMasteryName>;
export type TacticalMasterReplacementMasteryProperty =
  (typeof TACTICAL_MASTER_REPLACEMENT_MASTERY_PROPERTIES)[number];
export const TACTICAL_MASTER_REPLACEMENT_DECISION_CHOICES = [
  ...TACTICAL_MASTER_REPLACEMENT_MASTERY_PROPERTIES,
  "decline",
] as const;
export type TacticalMasterReplacementDecision =
  (typeof TACTICAL_MASTER_REPLACEMENT_DECISION_CHOICES)[number];
/** Divine Spark: restore Hit Points, or deal Necrotic or Radiant damage. */
export const RESTORE_OR_SAVE_DAMAGE_EFFECT_CHOICES = [
  "restoreHitPoints",
  "necroticDamage",
  "radiantDamage",
] as const;
export type RestoreOrSaveDamageEffect =
  (typeof RESTORE_OR_SAVE_DAMAGE_EFFECT_CHOICES)[number];
export type OngoingFeatureRollModifier = {
  readonly mode: AttackRollMode;
  readonly affects: "selfRoll" | "rollsAgainstSelf";
  readonly on: "attackRoll";
  readonly abilityFilter?: readonly Ability[];
};
export type OngoingFeatureDamageModifier = {
  readonly amount: number;
  readonly abilityFilter?: readonly Ability[];
  readonly weaponUsageFilter?: WeaponUsage;
};
export type OngoingFeatureExtensionTrigger =
  | "attackRollAgainstEnemy"
  | "bonusAction"
  | "enemySavingThrow";
export type OngoingFeatureLifecycleProfile =
  | {
      readonly kind: "turnBoundary";
      readonly initialExpiration: "startOfNextTurn" | "endOfNextTurn";
      readonly earlyEndConditions: readonly Condition[];
      readonly earlyEndArmorCategories: readonly ["heavy"] | readonly [];
      readonly extensionTriggers: readonly [];
    }
  | {
      readonly kind: "roundExtended";
      readonly initialExpiration: "endOfNextTurn";
      readonly maximumDurationRounds: number;
      readonly earlyEndConditions: readonly Condition[];
      readonly earlyEndArmorCategories: readonly ["heavy"] | readonly [];
      readonly extensionTriggers: readonly [
        OngoingFeatureExtensionTrigger,
        ...OngoingFeatureExtensionTrigger[],
      ];
    }
  | {
      readonly kind: "fixedDuration";
      readonly maximumDurationRounds: number;
      readonly earlyEndConditions: readonly Condition[];
      readonly earlyEndArmorCategories: readonly ["heavy"] | readonly [];
      readonly extensionTriggers: readonly [];
      /** The bearer can end it without an action. */
      readonly endsAtWill: boolean;
    };
/**
 * The conditions a species trait's passive saving throw Advantage can name:
 * Poisoned (Dwarven Resilience), Frightened (Brave) and Charmed (Fey
 * Ancestry). Each covers saves to avoid or end the condition.
 */
export const PASSIVE_CONDITION_SAVING_THROW_ROLL_MODE_CONDITIONS = [
  "poisoned",
  "frightened",
  "charmed",
] as const satisfies ReadonlyArray<Condition>;
export type PassiveConditionSavingThrowRollModeCondition =
  (typeof PASSIVE_CONDITION_SAVING_THROW_ROLL_MODE_CONDITIONS)[number];
export type PassiveSavingThrowRollModeProfile =
  | {
      readonly mode: "advantage";
      readonly scope: {
        readonly kind: "savingThrowAbilities";
        readonly abilities: readonly [Ability, ...Ability[]];
      };
    }
  | {
      readonly mode: "advantage";
      readonly scope: {
        readonly kind: "savingThrowAbility";
        readonly ability: "dex";
        readonly suppressedByCondition: "incapacitated";
      };
    }
  | {
      readonly mode: "advantage";
      readonly scope: {
        readonly kind: "condition";
        readonly condition: PassiveConditionSavingThrowRollModeCondition;
      };
    };
export function passiveSavingThrowRollModeDisposition(
  profile: PassiveSavingThrowRollModeProfile,
  ability: Ability,
  avoidsConditions: readonly Condition[],
  targetIncapacitated: boolean,
): "projected" | "suppressed" | null {
  return Match.value(profile.scope).pipe(
    Match.when({ kind: "savingThrowAbilities" }, ({ abilities }) =>
      abilities.includes(ability) ? "projected" : null,
    ),
    Match.when({ kind: "savingThrowAbility" }, (scope) =>
      scope.ability !== ability
        ? null
        : targetIncapacitated
          ? "suppressed"
          : "projected",
    ),
    Match.when({ kind: "condition" }, (scope) =>
      avoidsConditions.includes(scope.condition) ? "projected" : null,
    ),
    Match.exhaustive,
  );
}
export const BRUTAL_STRIKE_SUPPORT_PROFILE = "brutalStrike";
export const BRUTAL_STRIKE_ROLL_DECISION_CHOICES = ["use", "decline"] as const;
export type BrutalStrikeRollDecisionChoice =
  (typeof BRUTAL_STRIKE_ROLL_DECISION_CHOICES)[number];
export const BRUTAL_STRIKE_EFFECT_DECISION_CHOICES = [
  ...BRUTAL_STRIKE_OPTION_IDS,
  "decline",
] as const;
export type BrutalStrikeEffectDecisionChoice =
  (typeof BRUTAL_STRIKE_EFFECT_DECISION_CHOICES)[number];
export const ATTACK_DAMAGE_DIE_FLOOR_MINIMUM_RESULT = 3;
export const ATTACK_DAMAGE_DIE_FLOOR_SUPPORT_PROFILE = "attackDamageDieFloor";
export const ATTACK_ROLL_MISS_TO_HIT_REPLACEMENT_SUPPORT_PROFILE =
  "attackRollMissToHitReplacement";
export const PASSIVE_RANGED_ATTACK_ROLL_BONUS_SUPPORT_PROFILE =
  "passiveRangedAttackRollBonus";
export const WEAPON_DAMAGE_DICE_ROLL_CHOICE_SUPPORT_PROFILE =
  "weaponDamageDiceRollChoice";
/** An admitted weapon damage dice roll choice, and when it fires. */
export type BattleWeaponDamageDiceRollChoiceSupportProfile = {
  readonly kind: typeof WEAPON_DAMAGE_DICE_ROLL_CHOICE_SUPPORT_PROFILE;
  readonly trigger: AttackOutcomeTrigger;
};
export const CUNNING_STRIKE_SUPPORT_PROFILE = "cunningStrike";
export const CUNNING_STRIKE_OPTION_GRANT_SUPPORT_PROFILE =
  "cunningStrikeOptionGrant";
export const BATTLE_CUNNING_STRIKE_OPTION_SELECTION_IDS = [
  ...BASE_CUNNING_STRIKE_OPTION_SELECTION_IDS,
  "stealth_attack",
] as const;
export type CunningStrikeOptionSelectionId =
  (typeof BATTLE_CUNNING_STRIKE_OPTION_SELECTION_IDS)[number];
export type CunningStrikeEndTurnCoverDegree =
  | "none"
  | "half"
  | "threeQuarters"
  | "total";
export type CunningStrikeQualifyingCoverDegree = Extract<
  CunningStrikeEndTurnCoverDegree,
  "threeQuarters" | "total"
>;
export type CunningStrikeEquipmentGatedConditionSaveEffect = {
  readonly kind: "equipmentGatedConditionSave";
  readonly requires: {
    readonly kind: "equipmentOnPerson";
    readonly equipment: {
      readonly kind: "tool";
      readonly toolId: "poisoners_kit";
    };
  };
  readonly save: { readonly ability: "con" };
  readonly onFail: {
    readonly kind: "applyCondition";
    readonly condition: "poisoned";
    readonly durationTicks: ElapsedTimeTicks;
    readonly repeatSave: {
      readonly cadence: "endOfTargetTurn";
      readonly onSuccess: "endCondition";
    };
  };
};
export type CunningStrikeSizeGatedConditionSaveEffect = {
  readonly kind: "sizeGatedConditionSave";
  readonly target: { readonly maxSize: "large" };
  readonly save: { readonly ability: "dex" };
  readonly onFail: {
    readonly kind: "applyCondition";
    readonly condition: "prone";
  };
};
export type CunningStrikePostDamageMovementEffect = {
  readonly kind: "postDamageMovement";
  readonly movement: {
    readonly timing: "immediatelyAfterAttack";
    readonly distance: { readonly kind: "halfSpeed" };
    readonly opportunityAttacks: "doesNotProvoke";
  };
};
export type CunningStrikeHideInvisibleEndSuppressionEffect = {
  readonly kind: "hideInvisibleEndSuppression";
  readonly prerequisite: { readonly kind: "hideActionInvisibleCondition" };
  readonly conditionSource: "hideAction";
  readonly ifTurnEndsBehindCover: readonly [
    CunningStrikeQualifyingCoverDegree,
    CunningStrikeQualifyingCoverDegree,
  ];
};
export type CunningStrikeOption = {
  readonly selectionId: CunningStrikeOptionSelectionId;
  readonly cost: {
    readonly kind: "sneakAttackDamageDice";
    readonly dice: 1;
    readonly dieSize: 6;
  };
  readonly effect:
    | CunningStrikeEquipmentGatedConditionSaveEffect
    | CunningStrikeSizeGatedConditionSaveEffect
    | CunningStrikePostDamageMovementEffect
    | CunningStrikeHideInvisibleEndSuppressionEffect;
};
export type BattleCunningStrikeSupportProfile = {
  readonly kind: typeof CUNNING_STRIKE_SUPPORT_PROFILE;
  readonly cunningStrike: {
    readonly trigger: {
      readonly kind: "dealSneakAttackDamage";
      readonly sourceUnitId: UnitId;
    };
    readonly choice: { readonly kind: "chooseOne"; readonly maxOptions: 1 };
    readonly effectSaveDc: {
      readonly kind: "classFeatureAbilitySaveDc";
      readonly base: 8;
      readonly ability: "dex";
    };
    readonly options: readonly CunningStrikeOption[];
  };
};
import type { UnitId } from "@dnd/shared/game-facts";
/**
 * What an optional attack damage rider asks of the attack roll beside its
 * trigger: Advantage, or an ally within 5 feet of the target and no
 * Disadvantage (Sneak Attack), or nothing beyond the hit (Divine Strike).
 */
export const ATTACK_DAMAGE_RIDER_ROLL_ELIGIBILITIES = [
  "advantageOrNonIncapacitatedAllyWithin5ftOfTargetWithoutDisadvantage",
  "anyMatchingHit",
] as const;
export type AttackDamageRiderRollEligibility =
  (typeof ATTACK_DAMAGE_RIDER_ROLL_ELIGIBILITIES)[number];
/** Two or more distinct damage types, one of which a creature chooses. */
export type DamageTypeOptions = readonly [
  DamageType,
  DamageType,
  ...DamageType[],
];
/**
 * The damage type of an optional attack damage rider's extra dice: the
 * attack's own (Sneak Attack), or one its owner chooses as they deal it
 * (Divine Strike's "Necrotic or Radiant damage (your choice)").
 */
export type AttackDamageRiderDamageType =
  | { readonly kind: "sameAsAttack" }
  | { readonly kind: "chosenAtHit"; readonly options: DamageTypeOptions };
