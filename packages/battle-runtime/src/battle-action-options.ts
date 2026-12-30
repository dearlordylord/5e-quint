import type { UnitFeatureProcedureExecution } from "./character-execution-vocabulary.ts";
import type { AdmittedThrownWeaponDelivery } from "./weapon-attack-delivery.ts";
import type { HitPointMaximumDecrease } from "./procedure-execution/spell-execution-vocabulary.ts";
export type { AdmittedThrownWeaponDelivery } from "./weapon-attack-delivery.ts";
import type { AdmittedVersatileMeleeDamage } from "./weapon-melee-grip-damage.ts";
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-ATTACK-PROCEDURE-001 RAW-STAT-BLOCK-DAMAGE-PROCEDURE-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.attack-procedure
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACK_PROCEDURE
import type {
  AbilityModifier,
  AttackBonus,
  Condition,
  DamageDieSize,
  DifficultyClass,
  MovementFeet,
  PositiveInteger,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { StatBlockProcedureOrdinal } from "@dnd/surface/surface/stat-block-types";
import type {
  Ability,
  CreatureAttackRollMechanics,
  DamageType,
  DiceExpr,
  Size,
  StatBlockValue,
  WeaponDamage,
} from "@dnd/surface/surface/types";
import { Brand, Match } from "effect";
import { optionalProperty } from "./optional-property.ts";
import type { ElapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import type { TimeSpanUnit } from "@dnd/shared/elapsed-time";
import type { AttackRollAbility } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type {
  CharacterWeaponAttackExecutionWeapon,
  WeaponBonusTemplateMagic,
  WeaponMagicBonus,
} from "./character-weapon-execution-schema.ts";
import type {
  AttachmentCondition,
  AttachmentFacts,
  SpellTurnStartDamage,
  WoundFacts,
} from "./active-effect/types.ts";
import type { AttackDamageAbilityModifierChoice } from "./battle-reducer/attack-damage-ability-modifier-choice.ts";
import {
  statBlockAttackDamageSelectionsEqual,
  statBlockAttackDamageSelectionKey,
  type StatBlockAttackDamageComponentRef,
  type StatBlockAttackDamageSelection,
} from "./stat-block-attack-damage-selection.ts";
export type {
  StatBlockAttackDamageComponentRef,
  StatBlockAttackDamageSelection,
  StatBlockDamageComponentNotation,
} from "./stat-block-attack-damage-selection.ts";
export type { AttackDamageAbilityModifierChoice };

export const UNARMED_STRIKE_NAME = "Unarmed Strike";
import type {
  BattleAttackProcedureExecutionRef,
  BattleObjectId,
  BattleProcedureExecutionRef,
  BattleStatBlockProcedureExecutionRef,
} from "./identity.ts";

export type BattleWeaponDamage = Extract<
  WeaponDamage,
  { readonly kind: "dice" }
>;

export type CharacterWeaponAttackAbilityChoice = {
  readonly ability: Ability;
  readonly abilityModifier: AbilityModifier;
  readonly attackBonus: AttackBonus;
  readonly damageAbilityModifier: AbilityModifier;
  readonly attackDamageAbilityModifierChoice?: AttackDamageAbilityModifierChoice;
};

export type CharacterWeaponAttackDamageTypeChoices = readonly [
  DamageType,
  DamageType,
  ...DamageType[],
];

export type { CharacterWeaponAttackExecutionWeapon } from "./character-weapon-execution-schema.ts";

/**
 * How a weapon attack reaches its target when the weapon offers more than its
 * category's own delivery. SRD 5.2.1 "Thrown": a Melee weapon with the Thrown
 * property can be thrown to make a ranged attack. A weapon attack without a
 * delivery uses its category: melee for a Melee weapon, ranged for a Ranged one.
 */
export const WEAPON_ATTACK_DELIVERIES = ["thrown"] as const;
export type WeaponAttackDelivery = (typeof WEAPON_ATTACK_DELIVERIES)[number];

export type CharacterWeaponAttackActionOption = {
  readonly kind: "weapon";
  readonly weapon: CharacterWeaponAttackExecutionWeapon;
  readonly weaponObjectId: BattleObjectId;
  readonly weaponDelivery?: AdmittedThrownWeaponDelivery;
  readonly meleeGripDamage?: AdmittedVersatileMeleeDamage;
  /**
   * The magic of the piece of ammunition the attack fires. Omission means a
   * nonmagical piece, or a weapon that fires none.
   */
  readonly ammunitionMagic?: WeaponBonusTemplateMagic;
  readonly ability: Ability;
  readonly abilityModifier: AbilityModifier;
  readonly attackBonus?: AttackBonus;
  readonly damageAbilityModifier?: AbilityModifier;
  readonly attackDamageAbilityModifierChoice?: AttackDamageAbilityModifierChoice;
  readonly damageBonus?: number;
  readonly damageTypeChoices?: CharacterWeaponAttackDamageTypeChoices;
  readonly alternateAbilityChoices?: ReadonlyNonEmptyArray<CharacterWeaponAttackAbilityChoice>;
};

export type UnarmedStrikeDamageProfile =
  | {
      readonly kind: "base";
      /** Bludgeoning, or Force from a feature such as Empowered Strikes. */
      readonly damageType: "bludgeoning" | "force";
      readonly flat: 1;
    }
  | {
      readonly kind: "mechanicalReplacement";
      readonly dice: 1;
      readonly dieSize: DamageDieSize;
      readonly damageType: DamageType;
    }
  | {
      readonly kind: "procedureReplacement";
      readonly sourceProcedureRef: BattleProcedureExecutionRef;
      readonly dice: 1;
      readonly dieSize: DamageDieSize;
      readonly damageType: DamageType;
    };

export type UnarmedStrikeDamageEffect = {
  readonly kind: "damage";
  readonly damage: UnarmedStrikeDamageProfile;
};

export type CharacterUnarmedStrikeActionOption = {
  readonly kind: "unarmedStrike";
  readonly effect: UnarmedStrikeDamageEffect;
  readonly attackAbility: AttackRollAbility;
  readonly attackAbilityModifier: AbilityModifier;
  readonly attackBonus: AttackBonus;
  readonly damageAbilityModifier: AbilityModifier;
  readonly damageBonus?: number;
  /**
   * A damage type the strike can deal in place of its normal one (SRD 5.2.1
   * Monk Empowered Strikes).
   */
  readonly alternateDamageType?: "force";
};

export type CharacterAttackActionOption =
  | CharacterWeaponAttackActionOption
  | CharacterUnarmedStrikeActionOption;

export type BoundCharacterWeaponAttackActionOption =
  CharacterWeaponAttackActionOption & {
    readonly procedureRef: BattleAttackProcedureExecutionRef;
  };

export type BoundCharacterUnarmedStrikeActionOption =
  CharacterUnarmedStrikeActionOption & {
    readonly procedureRef: BattleAttackProcedureExecutionRef;
  };

export type BoundCharacterAttackActionOption =
  | BoundCharacterWeaponAttackActionOption
  | BoundCharacterUnarmedStrikeActionOption;

type LiteralStatBlockValue = Extract<
  StatBlockValue,
  { readonly kind: "literal" }
>;

/** A printed damage amount: dice, usually with their average, or a number. */
export type FixedStatBlockDamageAmount =
  | {
      readonly kind: "fixed";
      readonly expr: DiceExpr;
      readonly static?: number;
    }
  | { readonly kind: "fixed"; readonly static: number };

type SupportedStatBlockBaseDamageEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "damage" }
> & {
  readonly amount: FixedStatBlockDamageAmount;
  readonly damageType: DamageType;
};

/** Damage with another amount in one circumstance (a Bloodied swarm's Bites). */
type SupportedStatBlockDamageWithAlternativeEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "damage_with_alternative" }
>;

type SupportedStatBlockAdvantageBonusDamageEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "conditional_bonus_damage" }
> & {
  readonly when: { readonly kind: "attack_roll_had_advantage" };
  readonly amount: FixedStatBlockDamageAmount;
  readonly damageType: DamageType;
};

type SupportedStatBlockAttackHitTargetSizeConditionEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "apply_condition_if_target_size_at_most" }
> & {
  readonly condition: "prone";
};

/**
 * What a hit's drain takes from the target's Hit Point maximum: the damage it
 * takes from the hit (Life Drain), or only that of one type (the Clay Golem's
 * Slam).
 */
export type StatBlockAttackHitPointMaximumDecrease = HitPointMaximumDecrease & {
  readonly damageType?: DamageType;
};

/** A drain by the damage the hit deals (Life Drain). */
type SupportedStatBlockAttackHitPointMaximumDecreaseEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "decrease_hit_point_maximum_by_damage_taken" }
>;

/** The fire the hit starts on its target (Burn, Touch, Hurl Flame). */
export type StatBlockAttackStartBurningEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "start_burning" }
>;

/** The monster's attachment to its target (Proboscis, Attach, Crush). */
export type StatBlockAttackAttachEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "attach_to_target" }
> & {
  readonly whileAttached: {
    readonly targetCondition?: AttachmentCondition;
    readonly coversTarget?: { readonly condition: AttachmentCondition };
  };
};

/** Extra damage and Prone after a straight move at the target (Ram). */
type SupportedStatBlockAttackStraightMovementRiderEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "straight_movement_rider" }
> & {
  readonly condition: "prone";
};

/** The conditions stat block attacks give until a turn (ASSUMPTIONS A129). */
export const STAT_BLOCK_ATTACK_TIMED_CONDITIONS = [
  "blinded",
  "charmed",
  "deafened",
  "frightened",
  "incapacitated",
  "paralyzed",
  "poisoned",
] as const;
export type StatBlockAttackTimedCondition =
  (typeof STAT_BLOCK_ATTACK_TIMED_CONDITIONS)[number];

/** A condition the hit gives until a turn starts or ends. */
export type StatBlockAttackTurnConditionEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "apply_condition"; readonly expiresAt: unknown }
> & {
  readonly condition: StatBlockAttackTimedCondition;
};

/** Poisoned until a save after one of the target's Long Rests (Otyugh). */
export type StatBlockAttackConditionUntilLongRestSaveEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "apply_condition_until_long_rest_save" }
> & {
  readonly condition: "poisoned";
};

/** A condition the hit gives, and what ends it. */
export type StatBlockAttackTimedConditionEffect =
  | StatBlockAttackTurnConditionEffect
  | StatBlockAttackConditionUntilLongRestSaveEffect;

/** A grapple the hit starts (Constricting bites, claws and tentacles). */
export type StatBlockAttackGrappleEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "grapple_target" }
> & {
  readonly conditionWhileGrappled?: StatBlockAttackGrappleCondition;
  readonly smothering?: { readonly condition: AttachmentCondition };
};

/** A push or pull the hit gives its target (Hooves, Harpoon). */
export type StatBlockAttackForcedMovementEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "forced_movement" }
>;

/** Disadvantage the hit gives its target's next attack roll (Morningstar). */
export type StatBlockAttackNextAttackRollDisadvantageEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "next_attack_roll_disadvantage" }
>;

/**
 * Advantage the hit gives the next attack roll against its target (the Worg's
 * Bite) or by its attacker (the Pirate Captain's Rapier).
 */
export type StatBlockAttackNextAttackRollAdvantageEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "next_attack_roll_advantage" }
>;

/** What the hit gives a later attack roll. */
export type StatBlockAttackNextAttackRollEffect =
  | StatBlockAttackNextAttackRollDisadvantageEffect
  | StatBlockAttackNextAttackRollAdvantageEffect;

/**
 * What the hit limits for a time: its target's Reactions (Lightning Blade) or
 * Speed (Great Bow, Web Bolt).
 */
export type StatBlockAttackLimitEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  {
    readonly kind:
      | "prevent_reactions"
      | "decrease_speed"
      | "reduce_speed_to_zero";
  }
>;

/** A saving throw the hit calls for from its target (the Ghoul's Claw). */
export type StatBlockAttackSavingThrowEffect = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "target_saving_throw" }
> & {
  readonly onFail:
    | StatBlockAttackTurnConditionEffect
    | StatBlockAttackConditionUntilTimedSaveEffect
    | StatBlockAttackConditionUntilRepeatedSaveEffect
    | StatBlockAttackConditionUntilEndTurnSaveEffect
    | StatBlockAttackWoundEffect;
  readonly onFailByFiveOrMore?: StatBlockAttackConditionForDurationEffect;
};
type StatBlockAttackSavingThrowEffectAtom = Extract<
  CreatureAttackRollMechanics["onHit"][number],
  { readonly kind: "target_saving_throw" }
>;
/** Restrained until the target repeats the save, then Petrified (Cockatrice). */
export type StatBlockAttackConditionUntilRepeatedSaveEffect = Extract<
  StatBlockAttackSavingThrowEffectAtom["onFail"],
  { readonly kind: "apply_condition_until_repeated_save" }
> & {
  readonly condition: "restrained";
  readonly onSecondFailure: { readonly condition: "petrified" };
};
/** Poisoned until a save at the end of a turn, with damage each turn (Pit Fiend). */
export type StatBlockAttackConditionUntilEndTurnSaveEffect = Extract<
  StatBlockAttackSavingThrowEffectAtom["onFail"],
  { readonly kind: "apply_condition_until_end_turn_save" }
> & {
  readonly condition: "poisoned";
};
/** Poisoned until a save the target repeats every 24 hours (Death Dog). */
export type StatBlockAttackConditionUntilTimedSaveEffect = Extract<
  StatBlockAttackSavingThrowEffectAtom["onFail"],
  { readonly kind: "apply_condition_until_timed_save" }
> & {
  readonly condition: "poisoned";
};
/** An infernal wound (Bearded Devil). */
export type StatBlockAttackWoundEffect = Extract<
  StatBlockAttackSavingThrowEffectAtom["onFail"],
  { readonly kind: "receive_wound" }
>;
/** Poisoned for a time, and Unconscious until damage (Homunculus). */
export type StatBlockAttackConditionForDurationEffect = NonNullable<
  StatBlockAttackSavingThrowEffectAtom["onFailByFiveOrMore"]
> & {
  readonly condition: "poisoned";
  readonly whileAffected: { readonly condition: "unconscious" };
};

type SupportedStatBlockBaseDamageEffectList =
  ReadonlyNonEmptyArray<SupportedStatBlockBaseDamageEffect>;

type SupportedStatBlockAttackDamageEffectList =
  | SupportedStatBlockBaseDamageEffectList
  | readonly [
      SupportedStatBlockDamageWithAlternativeEffect,
      ...SupportedStatBlockBaseDamageEffect[],
    ]
  | readonly [
      SupportedStatBlockAdvantageBonusDamageEffect,
      ...SupportedStatBlockBaseDamageEffectList,
    ]
  | readonly [
      ...SupportedStatBlockBaseDamageEffectList,
      SupportedStatBlockAdvantageBonusDamageEffect,
    ];

type SupportedStatBlockAttackEffectList =
  | SupportedStatBlockAttackDamageEffectList
  | readonly [
      ...SupportedStatBlockAttackDamageEffectList,
      SupportedStatBlockAttackHitTargetSizeConditionEffect,
    ]
  | readonly [
      ...SupportedStatBlockAttackDamageEffectList,
      SupportedStatBlockAttackHitPointMaximumDecreaseEffect,
    ]
  | readonly [
      ...SupportedStatBlockBaseDamageEffectList,
      (
        | SupportedStatBlockAttackStraightMovementRiderEffect
        | StatBlockAttackGrappleEffect
      ),
    ]
  | readonly [
      ...SupportedStatBlockBaseDamageEffectList,
      StatBlockAttackTimedConditionEffect,
    ]
  | readonly [
      ...SupportedStatBlockBaseDamageEffectList,
      StatBlockAttackTimedConditionEffect,
      StatBlockAttackTimedConditionEffect,
    ]
  | readonly [
      ...SupportedStatBlockBaseDamageEffectList,
      (
        | StatBlockAttackForcedMovementEffect
        | StatBlockAttackNextAttackRollEffect
        | StatBlockAttackSavingThrowEffect
        | StatBlockAttackLimitEffect
        | StatBlockAttackStartBurningEffect
        | StatBlockAttackAttachEffect
      ),
    ]
  | readonly [
      ...SupportedStatBlockBaseDamageEffectList,
      StatBlockAttackForcedMovementEffect,
      (
        | StatBlockAttackNextAttackRollDisadvantageEffect
        | SupportedStatBlockAttackHitTargetSizeConditionEffect
      ),
    ];

/** One effect of a supported hit. */
export type SupportedStatBlockAttackEffect =
  SupportedStatBlockAttackEffectList[number];

export type SupportedCreatureAttackRollMechanics = Omit<
  CreatureAttackRollMechanics,
  | "attackBonus"
  | "multiattackCount"
  | "onHit"
  | "attackType"
  | "reachFeet"
  | "rangeFeet"
  | "ammunition"
> & {
  readonly attackBonus: LiteralStatBlockValue;
  readonly multiattackCount?: never;
  readonly onHit: SupportedStatBlockAttackEffectList;
} & (
    | {
        readonly attackType: "melee";
        readonly reachFeet: number;
        readonly rangeFeet?: never;
        readonly ammunition?: never;
      }
    | {
        readonly attackType: "ranged";
        readonly reachFeet?: never;
        readonly rangeFeet: { readonly normal: number; readonly long: number };
        readonly ammunition?: import("@dnd/shared/game-facts").AmmunitionKind;
      }
    | {
        readonly attackType: "melee_or_ranged";
        readonly reachFeet: number;
        readonly rangeFeet: { readonly normal: number; readonly long: number };
        readonly ammunition?: never;
      }
  );

type OmitEach<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;

/** An attack as one attack roll makes it: melee or ranged, never both. */
export type SupportedStatBlockAttackRollMechanics = OmitEach<
  Exclude<
    SupportedCreatureAttackRollMechanics,
    { readonly attackType: "melee_or_ranged" }
  >,
  "onHit"
>;

/** What a printed attack roll can have Advantage for. */
export const STAT_BLOCK_ATTACK_ADVANTAGE_CIRCUMSTANCES = [
  "target_is_grappled_by_source",
  "target_is_missing_hit_points",
  "first_round_of_combat",
] as const satisfies readonly StatBlockAttackAdvantageCircumstance[];
export type StatBlockAttackAdvantageCircumstance = NonNullable<
  CreatureAttackRollMechanics["advantageWhen"]
>;

/** The attack types a printed "Melee or Ranged Attack Roll" offers. */
export const STAT_BLOCK_CHOSEN_ATTACK_TYPES = ["melee", "ranged"] as const;
export type StatBlockChosenAttackType =
  (typeof STAT_BLOCK_CHOSEN_ATTACK_TYPES)[number];

export type StatBlockAttackHitTargetSizePredicate = {
  readonly kind: "targetCreatureSizeAtMost";
  readonly maxCreatureSize: Size;
};

export type StatBlockAttackHitTargetSizeConditionRider = {
  readonly condition: "prone";
  readonly targetSizePredicate: StatBlockAttackHitTargetSizePredicate;
};

/**
 * "If the target is a Large or smaller creature and the elk moved 20+ feet
 * straight toward it immediately before the hit, the target takes an extra 3
 * (1d6) Bludgeoning damage and has the Prone condition." The extra damage is
 * the selected damage's `straightMovementBonus`.
 */
export type StatBlockAttackStraightMovementRider = {
  readonly minimumMovementFeet: MovementFeet;
  readonly targetSizePredicate: StatBlockAttackHitTargetSizePredicate;
  readonly condition: "prone";
  /** The attack the attacker can then make against the target. */
  readonly grantedAttackProcedureOrdinal?: StatBlockProcedureOrdinal;
};

/** A condition a creature can have for as long as an attack's grapple holds it. */
export const STAT_BLOCK_ATTACK_GRAPPLE_CONDITIONS = ["restrained"] as const;
export type StatBlockAttackGrappleCondition =
  (typeof STAT_BLOCK_ATTACK_GRAPPLE_CONDITIONS)[number];

/** What an attack's grapple does to the creature for as long as it holds. */
export type StatBlockAttackGrappleHold = {
  readonly conditionWhileGrappled?: StatBlockAttackGrappleCondition;
  /** The grappler's other attack that can't target the creature. */
  readonly barredProcedureOrdinal?: StatBlockProcedureOrdinal;
  /** "Ability checks made to escape this grapple have Disadvantage." */
  readonly escapeCheckRollMode?: "disadvantage";
  /** "Until the grapple ends, the target [...] can't teleport." */
  readonly preventsTeleportation?: true;
};

/**
 * "The rug can give it the Grappled condition instead of dealing damage": what
 * that grapple does to the creature it covers, besides holding it.
 */
export type StatBlockAttackSmothering = {
  readonly condition: AttachmentCondition;
  readonly turnStartDamage: SpellTurnStartDamage;
};

/**
 * "If the target is a Medium or smaller creature, it has the Grappled
 * condition (escape DC 11) from one of two claws." `creatureLimit` is how many
 * creatures the attack can hold at once.
 */
export type StatBlockAttackGrappleRider = StatBlockAttackGrappleHold & {
  readonly escapeDc: DifficultyClass;
  readonly reachFeet: MovementFeet;
  readonly targetSizePredicate?: StatBlockAttackHitTargetSizePredicate;
  readonly creatureLimit: PositiveInteger;
  readonly smothering?: StatBlockAttackSmothering;
};

/** Whose next turn ends a hit's condition, and at which end of it. */
export const STAT_BLOCK_ATTACK_TIMED_CONDITION_EXPIRATIONS = [
  "source_next_turn_start",
  "source_next_turn_end",
  "target_next_turn_end",
] as const satisfies readonly StatBlockAttackTurnConditionEffect["expiresAt"]["kind"][];

/**
 * "The target has the Poisoned condition until the start of the devil's next
 * turn. While Poisoned, the target can't regain Hit Points."
 */
export type StatBlockAttackTurnConditionRider = {
  readonly condition: StatBlockAttackTimedCondition;
  readonly expiresAt: (typeof STAT_BLOCK_ATTACK_TIMED_CONDITION_EXPIRATIONS)[number];
  readonly preventsHitPointRegain?: true;
};

/**
 * The saving throw a creature owes after the battle for as long as the
 * condition lasts, a success at which ends it. The table asks for it and
 * applies what each failure takes off the Hit Point maximum, which doesn't come
 * back while the condition lasts (ASSUMPTIONS A131).
 */
export type StatBlockAttackLaterSave = {
  readonly ability: Ability;
  readonly dc: DifficultyClass;
  readonly comes:
    | { readonly kind: "afterEachLongRest" }
    | {
        readonly kind: "every";
        readonly amount: PositiveInteger;
        readonly unit: TimeSpanUnit;
      };
  readonly failureHitPointMaximumDecrease: DiceExpr;
};

/**
 * "The target has the Poisoned condition. Whenever the Poisoned target
 * finishes a Long Rest, it is subjected to the following effect." No turn ends
 * it: `laterSave` does, after the battle.
 */
export type StatBlockAttackLastingConditionRider = {
  readonly condition: StatBlockAttackConditionUntilLongRestSaveEffect["condition"];
  readonly expiresAt: "after_battle";
  readonly laterSave: StatBlockAttackLaterSave;
};

/** A condition a hit gives, and when it ends. */
export type StatBlockAttackTimedConditionRider =
  | StatBlockAttackTurnConditionRider
  | StatBlockAttackLastingConditionRider;

/** Which way a hit moves its target, along a line through the attacker. */
export const STAT_BLOCK_ATTACK_FORCED_MOVEMENT_DIRECTIONS = [
  "awayFromAttacker",
  "towardAttacker",
] as const;

/** "Up to 10 feet", which the attacker may shorten, or exactly "5 feet". */
export const STAT_BLOCK_ATTACK_FORCED_MOVEMENT_DISTANCES = [
  "upTo",
  "exactly",
] as const;

/**
 * "If the target is a Medium or smaller creature, the satyr pushes the target
 * up to 10 feet straight away from itself."
 */
export type StatBlockAttackForcedMovementRider = {
  readonly direction: (typeof STAT_BLOCK_ATTACK_FORCED_MOVEMENT_DIRECTIONS)[number];
  readonly distance: {
    readonly kind: (typeof STAT_BLOCK_ATTACK_FORCED_MOVEMENT_DISTANCES)[number];
    readonly feet: MovementFeet;
  };
  readonly targetSizePredicate?: StatBlockAttackHitTargetSizePredicate;
};

/**
 * "The target has Disadvantage on the next attack roll it makes before the end
 * of its next turn", "the next attack roll made against the target before the
 * start of the worg's next turn has Advantage", or "the pirate has Advantage on
 * the next attack roll it makes before the end of this turn."
 */
export type StatBlockAttackNextAttackRollRider =
  | {
      readonly mode: "disadvantage";
      readonly rolls: "byTarget";
      readonly expiresAt: "target_next_turn_end";
    }
  | {
      readonly mode: "advantage";
      readonly rolls: "againstTarget";
      readonly expiresAt: "source_next_turn_start";
    }
  | {
      readonly mode: "advantage";
      readonly rolls: "byAttacker";
      readonly expiresAt: "current_turn_end";
    };

/**
 * "The target can't take Reactions until the start of the balor's next turn",
 * "its Speed decreases by 10 feet until the end of its next turn", or "the
 * target's Speed is reduced to 0 until the start of the insect's next turn."
 */
export type StatBlockAttackLimitRider =
  | {
      readonly kind: "reactionsPrevented";
      readonly expiresAt: "source_next_turn_start";
    }
  | {
      readonly kind: "speedDecreased";
      readonly feet: MovementFeet;
      readonly expiresAt: "target_next_turn_end";
    }
  | {
      readonly kind: "speedReducedToZero";
      readonly expiresAt: "source_next_turn_start";
    };

/**
 * "If the target is a creature or a flammable object, it starts burning." An
 * attack that names an object only leaves creatures unaffected.
 */
export type StatBlockAttackBurningRider = Omit<
  StatBlockAttackStartBurningEffect,
  "kind"
>;

/**
 * "The stirge attaches to the target", what that does, and which targets it
 * covers when its attack roll had Advantage.
 */
export type StatBlockAttackAttachRider = AttachmentFacts & {
  readonly targetSizePredicate?: StatBlockAttackHitTargetSizePredicate;
  readonly covering?: {
    readonly targetSizePredicate: StatBlockAttackHitTargetSizePredicate;
    readonly condition: AttachmentCondition;
  };
};

/**
 * "First Failure: The target has the Restrained condition. The target repeats
 * the save at the end of its next turn if it is still Restrained, ending the
 * effect on itself on a success. Second Failure: The target has the Petrified
 * condition, instead of the Restrained condition, for 24 hours."
 */
export type StatBlockAttackConditionUntilRepeatedSave = {
  readonly kind: "conditionUntilRepeatedSave";
  readonly condition: StatBlockAttackConditionUntilRepeatedSaveEffect["condition"];
  readonly secondFailure: {
    readonly condition: StatBlockAttackConditionUntilRepeatedSaveEffect["onSecondFailure"]["condition"];
    readonly durationTicks: ElapsedTimeTicks;
  };
};

/**
 * "The target has the Poisoned condition for 1 minute. While Poisoned, the
 * target has the Unconscious condition, which ends early if the target takes
 * any damage."
 */
export type StatBlockAttackConditionForDuration = {
  readonly kind: "conditionForDuration";
  readonly condition: StatBlockAttackConditionForDurationEffect["condition"];
  readonly durationTicks: ElapsedTimeTicks;
  readonly conditionUntilDamage: StatBlockAttackConditionForDurationEffect["whileAffected"]["condition"];
};

/**
 * "The target has the Poisoned condition. While Poisoned, the target can't
 * regain Hit Points and takes 21 (6d6) Poison damage at the start of each of
 * its turns, and it repeats the save at the end of each of its turns, ending
 * the effect on itself on a success. After 1 minute, it succeeds
 * automatically."
 */
export type StatBlockAttackConditionUntilEndTurnSave = {
  readonly kind: "conditionUntilEndTurnSave";
  readonly condition: StatBlockAttackConditionUntilEndTurnSaveEffect["condition"];
  readonly durationTicks: ElapsedTimeTicks;
  readonly preventsHitPointRegain: true;
  readonly turnStartDamage: {
    readonly expr: DiceExpr;
    readonly damageType: DamageType;
  };
};

/**
 * "The target receives an infernal wound. While wounded, the target loses 5
 * (1d10) Hit Points at the start of each of its turns. The wound closes after 1
 * minute [...]."
 */
export type StatBlockAttackWound = WoundFacts & {
  readonly kind: "wound";
  readonly durationTicks: ElapsedTimeTicks;
};

/** What a failed saving throw against a hit gives the target. */
export type StatBlockAttackSavingThrowFailure =
  | {
      readonly kind: "timedCondition";
      readonly timedCondition: StatBlockAttackTimedConditionRider;
    }
  | StatBlockAttackConditionUntilRepeatedSave
  | StatBlockAttackConditionUntilEndTurnSave
  | StatBlockAttackWound;

/**
 * "If the target is a creature that isn't an Undead or elf, it is subjected to
 * the following effect. Constitution Saving Throw: DC 10. Failure: The target
 * has the Paralyzed condition until the end of its next turn."
 */
export type StatBlockAttackSavingThrowRider = {
  readonly ability: Ability;
  readonly dc: DifficultyClass;
  readonly unaffectedCreatureTypes?: NonNullable<
    StatBlockAttackSavingThrowEffect["unaffectedCreatureTypes"]
  >;
  /** The table says who is an elf (ASSUMPTIONS A118). */
  readonly elvesAreUnaffected?: true;
  readonly onFailure: StatBlockAttackSavingThrowFailure;
  /** What a failure by 5 or more gives, in place of `onFailure`. */
  readonly onFailureByFiveOrMore?: StatBlockAttackConditionForDuration;
};

/** The timed conditions a hit gives, and the attack that gives them. */
export type StatBlockAttackTimedConditions = {
  readonly procedureRef: BattleStatBlockProcedureExecutionRef;
  readonly riders: ReadonlyNonEmptyArray<StatBlockAttackTimedConditionRider>;
};

/** The limit a hit puts on its target, and the attack that puts it there. */
export type StatBlockAttackLimit = {
  readonly procedureRef: BattleStatBlockProcedureExecutionRef;
  readonly rider: StatBlockAttackLimitRider;
};

export const STAT_BLOCK_ATTACK_ROLL_ADVANTAGE_PREDICATES = [
  "nonIncapacitatedAllyWithin5FeetOfTarget",
] as const;

export type StatBlockAttackRollAdvantagePredicate =
  (typeof STAT_BLOCK_ATTACK_ROLL_ADVANTAGE_PREDICATES)[number];

export type StatBlockTraitAttackRollMode = {
  readonly mode: "advantage";
  readonly predicate: StatBlockAttackRollAdvantagePredicate;
};

/**
 * A Stat Block trait's Advantage or Disadvantage that the creatures' own state
 * decides. It belongs to the creature, so it reaches every attack roll its text
 * covers, not only the Stat Block's attacks.
 */
export type StatBlockTraitStateAttackRollMode =
  | {
      readonly mode: "advantage";
      /** Bloodied Fury: "While Bloodied". */
      readonly predicate: "whileBloodied";
      readonly attackRolls: "any" | "melee";
    }
  | {
      readonly mode: "advantage";
      /** Blood Frenzy: a creature "that doesn't have all its Hit Points". */
      readonly predicate: "againstCreatureMissingHitPoints";
    }
  | {
      readonly mode: "disadvantage";
      /** Blurred Form: attack rolls against the creature with the trait. */
      readonly predicate: "againstSelfUnlessIncapacitated";
    }
  | StatBlockTraitInLightRollMode;

/**
 * The lights a Stat Block trait can name. The table reports each separately;
 * neither is derived from the other.
 */
export const BATTLE_TRAIT_LIGHTS = ["sunlight", "brightLight"] as const;
export type BattleTraitLight = (typeof BATTLE_TRAIT_LIGHTS)[number];

/**
 * A Stat Block trait's Disadvantage on the creature's own rolls while it is in
 * the light the trait names: Sunlight Sensitivity's "While in sunlight", or
 * Light Sensitivity's "While in Bright Light". The table reports the light.
 */
export type StatBlockTraitInLightRollMode = {
  readonly mode: "disadvantage";
  readonly predicate: "whileInLight";
  readonly light: BattleTraitLight;
};

/**
 * A Stat Block trait's Advantage or Disadvantage on some of the creature's
 * saving throws: Magic Resistance's "against spells and other magical
 * effects", Bloodied Frenzy's "While Bloodied", or Sunlight Weakness's "While
 * in sunlight".
 */
export type StatBlockTraitSavingThrowRollMode =
  | {
      readonly mode: "advantage";
      readonly predicate: "againstSpellOrOtherMagicalEffect" | "whileBloodied";
    }
  | StatBlockTraitInLightRollMode;

/**
 * The movement of its own that a Stat Block trait keeps from provoking
 * Opportunity Attacks: Agile's "when it moves out of an enemy's reach", or
 * Flyby's "when it flies out of an enemy's reach".
 */
export type StatBlockTraitUnprovokingMovement = "any" | "fly";

/**
 * What a creature takes instead when a saving throw with this ability would
 * leave it half the damage, unless it is Incapacitated: Evasion, as a class
 * feature or a Stat Block trait.
 */
export type SaveDamageReplacement = Pick<
  Extract<
    UnitFeatureProcedureExecution,
    { readonly kind: "saveDamageReplacement" }
  >,
  "ability" | "onSuccess" | "onFail"
>;

/**
 * A condition a Stat Block trait says the creature has, with nothing that
 * ends it: "The stalker has the Invisible condition."
 */
export type StatBlockTraitConstantCondition = Extract<Condition, "invisible">;

/**
 * A creature's heads as Hit Points of their own: the Hydra's Multiple Heads.
 */
export type StatBlockTraitMultipleHeads = {
  readonly heads: PositiveInteger;
  /** A head dies when the damage of one turn reaches this. */
  readonly headDiesAtDamageInTurn: PositiveInteger;
  /** What grows at the end of its turn for each head that died. */
  readonly headsGrownPerDeadHead: PositiveInteger;
  /** Damage of this type since its last turn keeps heads from growing. */
  readonly growthPreventedByDamageType: DamageType;
  readonly hitPointsRegainedOnGrowth: PositiveInteger;
};

export const STAT_BLOCK_ATTACK_SECTIONS = [
  "actions",
  "legendaryActions",
] as const;
export type StatBlockAttackSection =
  (typeof STAT_BLOCK_ATTACK_SECTIONS)[number];

export type StatBlockAttackActionOption = {
  readonly kind: "statBlockAttack";
  readonly procedureRef: BattleStatBlockProcedureExecutionRef;
  readonly attack: SelectedStatBlockAttackRollMechanics;
  /**
   * Present when the stat block prints "Melee or Ranged Attack Roll": this
   * option is one of its two attack types, so its selection names the type.
   */
  readonly meleeOrRanged?: true;
  readonly traitAttackRollModes?: ReadonlyNonEmptyArray<StatBlockTraitAttackRollMode>;
  /**
   * Set once the attack has its target: the target and the attacker's move
   * meet the attack's straight-movement rider, so a hit deals its extra damage
   * and applies its condition. An offered option never has it.
   */
  readonly straightMovementRiderApplies?: true;
  /**
   * Set once the attack has its target: a hit deals the alternative to the
   * attack's first damage component. An offered option never has it.
   */
  readonly alternativeDamageApplies?: true;
  /**
   * Set once a hit has its attacker's decision: the attack smothers its target
   * instead of dealing damage. An offered option never has it.
   */
  readonly smothersInsteadOfDamage?: true;
  /**
   * Present when a feature such as Empowered Strikes lets the Unarmed Strike
   * of a Wild Shape form deal another damage type: this option is one of the
   * choices, so its selection names the type.
   */
  readonly damageTypeIsChosen?: true;
};

export type SupportedAttackActionOption =
  | CharacterAttackActionOption
  | StatBlockAttackActionOption;

export type BoundSupportedAttackActionOption =
  | BoundCharacterAttackActionOption
  | StatBlockAttackActionOption;

export function unboundAttackActionOption(
  attack: SupportedAttackActionOption | BoundCharacterAttackActionOption,
): SupportedAttackActionOption {
  return Match.value(attack).pipe(
    Match.when({ kind: "weapon" }, (attack) => {
      if (!("procedureRef" in attack)) return attack;
      const { procedureRef: _procedureRef, ...unboundAttack } = attack;
      return unboundAttack;
    }),
    Match.when({ kind: "unarmedStrike" }, (attack) => {
      if (!("procedureRef" in attack)) return attack;
      const { procedureRef: _procedureRef, ...unboundAttack } = attack;
      return unboundAttack;
    }),
    Match.when({ kind: "statBlockAttack" }, (attack) => attack),
    Match.exhaustive,
  );
}

/** The ability an attack roll uses, as the Attack Outcome Trigger reads it. */
export type BattleAttackExecutionAbility = AttackRollAbility;

export type CharacterAttackExecutionSelection = {
  readonly procedureRef: BattleAttackProcedureExecutionRef;
  readonly attackAbility: BattleAttackExecutionAbility;
  readonly attackDamageType: DamageType;
  readonly weaponDelivery?: WeaponAttackDelivery;
  /** Which stock of the weapon's ammunition is fired: omission, nonmagical. */
  readonly ammunitionMagicBonus?: WeaponMagicBonus;
};
type StatBlockAttackExecutionSelectionBase = {
  readonly procedureRef: BattleStatBlockProcedureExecutionRef;
  readonly attackAbility?: never;
  readonly weaponDelivery?: never;
  readonly ammunitionMagicBonus?: never;
};
export type StatBlockAttackExecutionSelection =
  StatBlockAttackExecutionSelectionBase & {
    readonly statBlockDamageSelection: StatBlockAttackDamageSelection;
    /** The chosen type of a "Melee or Ranged" attack; absent for any other. */
    readonly statBlockAttackType?: StatBlockChosenAttackType;
    /** The chosen damage type, when there is a choice; absent for any other. */
    readonly attackDamageType?: DamageType;
  };
export type BoundAttackExecutionSelection =
  | CharacterAttackExecutionSelection
  | StatBlockAttackExecutionSelection;

export type AttackExecutionSelectionIdentity = BoundAttackExecutionSelection;

export function attackExecutionAbility(
  attack: SupportedAttackActionOption,
): BattleAttackExecutionAbility | undefined {
  if (attack.kind === "weapon") return attack.ability;
  if (attack.kind === "unarmedStrike") return attack.attackAbility;
  return attack.attack.attackAbility;
}

export function attackExecutionWeaponDelivery(
  attack: SupportedAttackActionOption,
): WeaponAttackDelivery | undefined {
  return attack.kind === "weapon" ? attack.weaponDelivery?.kind : undefined;
}

function statBlockChosenAttackType(
  attack: StatBlockAttackActionOption,
): StatBlockChosenAttackType | undefined {
  return attack.meleeOrRanged === true ? attack.attack.attackType : undefined;
}

export function statBlockChosenDamageType(
  attack: StatBlockAttackActionOption,
): DamageType | undefined {
  return attack.damageTypeIsChosen === true
    ? attack.attack.onHit.damage.baseComponents[0].damageType
    : undefined;
}

export function attackExecutionAmmunitionMagicBonus(
  attack: SupportedAttackActionOption,
): WeaponMagicBonus | undefined {
  return attack.kind === "weapon" ? attack.ammunitionMagic?.bonus : undefined;
}

export function attackExecutionDamageType(
  attack: SupportedAttackActionOption,
): DamageType | undefined {
  if (attack.kind === "weapon") return attack.weapon.damage.damageType;
  if (attack.kind === "unarmedStrike") return attack.effect.damage.damageType;
  return undefined;
}

export function attackExecutionSelectionForOption(
  attack: BoundCharacterAttackActionOption,
): CharacterAttackExecutionSelection;
export function attackExecutionSelectionForOption(
  attack: StatBlockAttackActionOption,
): StatBlockAttackExecutionSelection;
export function attackExecutionSelectionForOption(
  attack: BoundSupportedAttackActionOption,
): BoundAttackExecutionSelection;
export function attackExecutionSelectionForOption(
  attack: BoundSupportedAttackActionOption,
): BoundAttackExecutionSelection {
  if (attack.kind === "statBlockAttack") {
    return {
      procedureRef: attack.procedureRef,
      statBlockDamageSelection: statBlockAttackDamageSelectionForDamage(
        attack.attack.onHit.damage,
      ),
      ...optionalProperty(
        "statBlockAttackType",
        statBlockChosenAttackType(attack),
      ),
      ...optionalProperty(
        "attackDamageType",
        statBlockChosenDamageType(attack),
      ),
    };
  }
  return {
    procedureRef: attack.procedureRef,
    attackAbility:
      attack.kind === "weapon" ? attack.ability : attack.attackAbility,
    attackDamageType:
      attack.kind === "weapon"
        ? attack.weapon.damage.damageType
        : attack.effect.damage.damageType,
    ...(attack.kind === "weapon" && attack.weaponDelivery !== undefined
      ? { weaponDelivery: attack.weaponDelivery.kind }
      : {}),
    ...optionalProperty(
      "ammunitionMagicBonus",
      attackExecutionAmmunitionMagicBonus(attack),
    ),
  };
}

function statBlockAttackSelectionMatchesOption(
  selection: BoundAttackExecutionSelection,
  attack: StatBlockAttackActionOption,
): boolean {
  return (
    selection.attackAbility === undefined &&
    "statBlockDamageSelection" in selection &&
    selection.statBlockAttackType === statBlockChosenAttackType(attack) &&
    selection.attackDamageType === statBlockChosenDamageType(attack) &&
    statBlockAttackDamageSelectionsEqual(
      selection.statBlockDamageSelection,
      statBlockAttackDamageSelectionForDamage(attack.attack.onHit.damage),
    )
  );
}

export function boundAttackExecutionSelectionMatchesOption(
  selection: BoundAttackExecutionSelection,
  attack: BoundSupportedAttackActionOption,
): boolean {
  if (selection.procedureRef !== attack.procedureRef) return false;
  return attack.kind === "statBlockAttack"
    ? statBlockAttackSelectionMatchesOption(selection, attack)
    : selection.attackAbility === attackExecutionAbility(attack) &&
        selection.attackDamageType === attackExecutionDamageType(attack) &&
        weaponUseMatchesOption(selection, attack);
}

/** Whether the weapon is thrown or not, and fires the piece, the same way. */
function weaponUseMatchesOption(
  selection: BoundAttackExecutionSelection,
  attack: BoundSupportedAttackActionOption,
): boolean {
  return (
    selection.weaponDelivery === attackExecutionWeaponDelivery(attack) &&
    selection.ammunitionMagicBonus ===
      attackExecutionAmmunitionMagicBonus(attack)
  );
}

export function boundAttackExecutionSelectionKey(
  selection: BoundAttackExecutionSelection,
): string {
  return attackExecutionSelectionKey(selection);
}

export function attackExecutionSelectionKey(
  selection: AttackExecutionSelectionIdentity,
): string {
  const identity = [
    "boundAttack",
    selection.procedureRef,
    selection.attackAbility ?? null,
    selection.attackDamageType ?? null,
    ...(selection.weaponDelivery === undefined
      ? []
      : [selection.weaponDelivery]),
    ...(selection.ammunitionMagicBonus === undefined
      ? []
      : [{ ammunitionMagicBonus: selection.ammunitionMagicBonus }]),
  ];
  return JSON.stringify(
    "statBlockDamageSelection" in selection
      ? [
          ...identity,
          statBlockAttackDamageSelectionKey(selection.statBlockDamageSelection),
          ...(selection.statBlockAttackType === undefined
            ? []
            : [selection.statBlockAttackType]),
        ]
      : identity,
  );
}

export function attackExecutionSelectionIdentitiesEqual(
  left: AttackExecutionSelectionIdentity,
  right: AttackExecutionSelectionIdentity,
): boolean {
  return (
    attackExecutionSelectionKey(left) === attackExecutionSelectionKey(right)
  );
}

export type StatBlockAttackDamageComponent =
  | {
      readonly componentRef: StatBlockAttackDamageComponentRef;
      readonly expr: DiceExpr;
      readonly static?: number;
      readonly damageType: DamageType;
    }
  | {
      readonly componentRef: StatBlockAttackDamageComponentRef;
      /** A printed fixed amount with no authored dice expression. */
      readonly static: number;
      readonly damageType: DamageType;
    };

/** When a hit deals the alternative to its first damage component. */
export type StatBlockAttackAlternativeDamageCondition =
  | { readonly kind: "sourceIsBloodied" }
  | { readonly kind: "targetIsBloodied" }
  | { readonly kind: "targetIsGrappledBySource" }
  | {
      readonly kind: "sourceMovedStraightTowardTarget";
      readonly minimumMovementFeet: MovementFeet;
    };

/**
 * "5 (2d4) Piercing damage, or 2 (1d4) Piercing damage if the swarm is
 * Bloodied": the component a hit deals in place of its first one.
 */
type StatBlockAttackAlternativeDamage<Component> = {
  readonly when: StatBlockAttackAlternativeDamageCondition;
  readonly component: Component;
};

export type StatBlockAttackDamage = {
  readonly baseComponents: ReadonlyNonEmptyArray<StatBlockAttackDamageComponent>;
  readonly advantageBonus?: StatBlockAttackDamageComponent;
  readonly straightMovementBonus?: StatBlockAttackDamageComponent;
  readonly alternative?: StatBlockAttackAlternativeDamage<StatBlockAttackDamageComponent>;
};

export type SelectedStatBlockAttackDamageComponent =
  | {
      readonly kind: "fixed";
      readonly componentRef: StatBlockAttackDamageComponentRef;
      readonly amount: number;
      readonly damageType: DamageType;
    }
  | {
      readonly kind: "rolled";
      readonly componentRef: StatBlockAttackDamageComponentRef;
      readonly expr: DiceExpr;
      readonly damageType: DamageType;
    };

export type SelectedStatBlockAttackDamageComponents = {
  readonly baseComponents: ReadonlyNonEmptyArray<SelectedStatBlockAttackDamageComponent>;
  readonly advantageBonus?: SelectedStatBlockAttackDamageComponent;
  readonly straightMovementBonus?: SelectedStatBlockAttackDamageComponent;
  readonly alternative?: StatBlockAttackAlternativeDamage<SelectedStatBlockAttackDamageComponent>;
};

export type SelectedStatBlockAttackDamage =
  SelectedStatBlockAttackDamageComponents &
    Brand.Brand<"SelectedStatBlockAttackDamage">;

const statBlockAttackDamageSelectionFromSelectedDamage =
  Brand.nominal<StatBlockAttackDamageSelection>();

export type SelectedStatBlockAttackHitEffects = {
  readonly damage: SelectedStatBlockAttackDamage;
  readonly conditionRider?: StatBlockAttackHitTargetSizeConditionRider;
  readonly straightMovementRider?: StatBlockAttackStraightMovementRider;
  readonly grappleRider?: StatBlockAttackGrappleRider;
  readonly timedConditionRiders?: ReadonlyNonEmptyArray<StatBlockAttackTimedConditionRider>;
  readonly forcedMovementRider?: StatBlockAttackForcedMovementRider;
  readonly nextAttackRollRider?: StatBlockAttackNextAttackRollRider;
  readonly limitRider?: StatBlockAttackLimitRider;
  readonly burningRider?: StatBlockAttackBurningRider;
  readonly attachRider?: StatBlockAttackAttachRider;
  readonly savingThrowRider?: StatBlockAttackSavingThrowRider;
  /**
   * The hit drains the target's Hit Point maximum by the damage it takes, or
   * by the damage of the `damageType` alone when it names one.
   */
  readonly hitPointMaximumDecrease?: StatBlockAttackHitPointMaximumDecrease;
};

export type SelectedStatBlockAttackRollMechanics = OmitEach<
  SupportedStatBlockAttackRollMechanics,
  "onHit"
> & {
  readonly onHit: SelectedStatBlockAttackHitEffects;
};

export function statBlockAttackDamageSelectionForDamage(
  damage: SelectedStatBlockAttackDamage,
): StatBlockAttackDamageSelection {
  const [firstBaseComponent, ...remainingBaseComponents] =
    damage.baseComponents;
  return statBlockAttackDamageSelectionFromSelectedDamage([
    statBlockAttackDamageComponentSelection(firstBaseComponent),
    ...remainingBaseComponents.map(statBlockAttackDamageComponentSelection),
    ...(damage.advantageBonus === undefined
      ? []
      : [statBlockAttackDamageComponentSelection(damage.advantageBonus)]),
    ...(damage.straightMovementBonus === undefined
      ? []
      : [
          statBlockAttackDamageComponentSelection(damage.straightMovementBonus),
        ]),
    ...(damage.alternative === undefined
      ? []
      : [
          statBlockAttackDamageComponentSelection(damage.alternative.component),
        ]),
  ]);
}

function statBlockAttackDamageComponentSelection(
  component: SelectedStatBlockAttackDamageComponent,
): {
  readonly componentRef: StatBlockAttackDamageComponentRef;
  readonly notation: "rolled" | "static";
} {
  return {
    componentRef: component.componentRef,
    notation: Match.value(component).pipe(
      Match.discriminatorsExhaustive("kind")({
        fixed: () => "static" as const,
        rolled: () => "rolled" as const,
      }),
    ),
  };
}
