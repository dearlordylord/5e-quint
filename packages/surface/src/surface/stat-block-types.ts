import type { TimeSpanUnit } from "@dnd/shared/elapsed-time";
import type { Brand } from "effect";

import type {
  Ability,
  AlignmentMorality,
  AlignmentOrder,
  AmmunitionKind,
  CreatureType,
  SpeedType,
  StandardActionKind,
  StatBlockId,
  SurfaceCondition,
  SurfaceSkill,
  UnitId,
} from "@dnd/shared/game-facts";
import {
  PositiveInteger,
  type AbilityScore,
  type DamageDieSize,
  type DamageType,
  type Integer,
  type NonNegativeInteger,
  type ReadonlyNonEmptyArray,
  type Size,
} from "@dnd/shared/types";
import {
  type SurfaceReactionTrigger,
  type SurfaceReactionTriggerKind,
  type SurfaceReactionTriggerMember,
} from "./surface-vocabulary.ts";
import type { SrdProvenance } from "./srd-provenance.ts";

export type { StatBlockId } from "@dnd/shared/game-facts";

export {
  SURFACE_REACTION_FALL_RANGE_FEET as STAT_BLOCK_REACTION_FALL_RANGE_FEET,
  SURFACE_REACTION_SPELL_COMPONENTS as STAT_BLOCK_REACTION_SPELL_COMPONENTS,
  SURFACE_REACTION_SPELL_SAVE_OUTCOMES as STAT_BLOCK_REACTION_SPELL_SAVE_OUTCOMES,
  SURFACE_REACTION_TRIGGER_ANY_OF as STAT_BLOCK_REACTION_TRIGGER_ANY_OF,
  SURFACE_REACTION_TRIGGER_CREATURE_CASTS_SPELL as STAT_BLOCK_REACTION_TRIGGER_CREATURE_CASTS_SPELL,
  SURFACE_REACTION_TRIGGER_HIT_BY_ATTACK_ROLL as STAT_BLOCK_REACTION_TRIGGER_HIT_BY_ATTACK_ROLL,
  SURFACE_REACTION_TRIGGER_KINDS as AUTHORED_STAT_BLOCK_REACTION_TRIGGER_KINDS,
  SURFACE_REACTION_TRIGGER_SELF_OR_VISIBLE_CREATURE_FALLS as STAT_BLOCK_REACTION_TRIGGER_SELF_OR_VISIBLE_CREATURE_FALLS,
  SURFACE_REACTION_TRIGGER_SPELL_SAVE_OUTCOME as STAT_BLOCK_REACTION_TRIGGER_SPELL_SAVE_OUTCOME,
  SURFACE_REACTION_TRIGGER_TAKES_DAMAGE_FROM_CREATURE as STAT_BLOCK_REACTION_TRIGGER_TAKES_DAMAGE_FROM_CREATURE,
  SURFACE_REACTION_TRIGGER_TARGETED_BY_NAMED_SPELL as STAT_BLOCK_REACTION_TRIGGER_TARGETED_BY_NAMED_SPELL,
  SURFACE_SPELL_LEVELS as STAT_BLOCK_REACTION_SPELL_LEVELS,
  SURFACE_WEAPON_FILTER_CATEGORIES as STAT_BLOCK_REACTION_WEAPON_CATEGORIES,
  SURFACE_WEAPON_FILTER_SOURCE_ITEM as STAT_BLOCK_REACTION_WEAPON_FILTER_SOURCE_ITEM,
  SURFACE_WEAPON_FILTER_SPECIFIC_ITEM as STAT_BLOCK_REACTION_WEAPON_FILTER_SPECIFIC_ITEM,
  SURFACE_WEAPON_FILTER_WEAPON_CATEGORY as STAT_BLOCK_REACTION_WEAPON_FILTER_WEAPON_CATEGORY,
  SURFACE_WEAPON_FILTER_WEAPON_PROPERTY as STAT_BLOCK_REACTION_WEAPON_FILTER_WEAPON_PROPERTY,
  SURFACE_WEAPON_PROPERTIES as STAT_BLOCK_REACTION_WEAPON_PROPERTIES,
} from "./surface-vocabulary.ts";

export const SRD_CHALLENGE_RATINGS = [
  0, 0.125, 0.25, 0.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
  17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30,
] as const;

export type ChallengeRating = (typeof SRD_CHALLENGE_RATINGS)[number];

export type AuthoredStatBlockReactionTriggerKind = SurfaceReactionTriggerKind;

export type StatBlockProcedureOrdinal = PositiveInteger &
  Brand.Brand<"StatBlockProcedureOrdinal">;
export type StatBlockProcedureResourceOrdinal = PositiveInteger &
  Brand.Brand<"StatBlockProcedureResourceOrdinal">;

type StatBlockLiteralValue<Value = PositiveInteger> = {
  readonly kind: "literal";
  readonly value: Value;
};

type StatBlockProcedurePositiveValue = StatBlockLiteralValue<PositiveInteger>;
type StatBlockProcedureSignedValue = StatBlockLiteralValue<Integer>;

export type StatBlockProcedureResourceLimit =
  | { readonly kind: "daily"; readonly uses: PositiveInteger }
  | {
      readonly kind: "recharge";
      readonly minimumRoll: 2 | 3 | 4 | 5 | 6;
    }
  | { readonly kind: "recharge_after_rest"; readonly rest: "short_or_long" };

export type StatBlockProcedureResource = {
  readonly ordinal: StatBlockProcedureResourceOrdinal;
  readonly ownership: "shared" | "each";
  readonly limit: StatBlockProcedureResourceLimit;
};

type StatBlockProcedureNoResourceRefs = { readonly kind: "none" };
type StatBlockProcedureSomeResourceRefs = {
  readonly kind: "some";
  readonly ordinals: ReadonlyNonEmptyArray<StatBlockProcedureResourceOrdinal>;
};

export type StatBlockProcedureResourceRefs =
  | StatBlockProcedureNoResourceRefs
  | StatBlockProcedureSomeResourceRefs;

export type StatBlockProcedureDcSource = {
  readonly kind: "fixed";
  readonly dc: PositiveInteger;
};

type StatBlockProcedureDiceExpr = {
  readonly dice: PositiveInteger;
  readonly dieSize: DamageDieSize;
  readonly flat?: Integer;
  readonly spellcastingMod?: true;
  readonly abilityModifier?: Ability;
};

type StatBlockProcedureRolledDamageAmount = {
  readonly kind: "fixed";
  readonly expr: StatBlockProcedureDiceExpr;
  readonly static?: PositiveInteger;
};

type StatBlockProcedureDamageAmount =
  | StatBlockProcedureRolledDamageAmount
  | { readonly kind: "fixed"; readonly static: PositiveInteger };

type StatBlockConditionExpiration =
  | { readonly kind: "source_next_turn_start" }
  | { readonly kind: "source_next_turn_end" }
  | { readonly kind: "target_next_turn_end" };

type StatBlockTurnConditionEffect = {
  readonly kind: "apply_condition";
  readonly condition: SurfaceCondition;
  readonly expiresAt: StatBlockConditionExpiration;
  /** "Until this poison ends, the target can't regain Hit Points." */
  readonly preventsHitPointRegain?: true;
};

type StatBlockConditionDuration = {
  readonly unit: TimeSpanUnit;
  readonly amount: PositiveInteger;
};

/** A condition until the save its target repeats, and what a second failure gives. */
type StatBlockConditionUntilRepeatedSaveEffect = {
  readonly kind: "apply_condition_until_repeated_save";
  readonly condition: SurfaceCondition;
  readonly repeatsSaveAt: { readonly kind: "target_next_turn_end" };
  /** The second failure's condition replaces the first one's. */
  readonly onSecondFailure: {
    readonly condition: SurfaceCondition;
    readonly duration: StatBlockConditionDuration;
  };
};

/**
 * A condition the target saves against at the end of each of its turns, and
 * what it does meanwhile. The duration is when the target "succeeds
 * automatically".
 */
type StatBlockConditionUntilEndTurnSaveEffect = {
  readonly kind: "apply_condition_until_end_turn_save";
  readonly condition: SurfaceCondition;
  readonly repeatsSaveAt: { readonly kind: "target_each_turn_end" };
  readonly duration: StatBlockConditionDuration;
  readonly whileAffected: {
    readonly preventsHitPointRegain: true;
    readonly turnStartDamage: {
      readonly damageType: DamageType;
      readonly amount: StatBlockProcedureRolledDamageAmount;
    };
  };
};

/**
 * An infernal wound, which only a creature that "doesn't already have" one
 * receives. Its target loses Hit Points, which isn't damage, until the wound
 * closes.
 */
type StatBlockReceiveWoundEffect = {
  readonly kind: "receive_wound";
  readonly wound: "infernal";
  readonly onePerCreature: true;
  readonly duration: StatBlockConditionDuration;
  readonly turnStartHitPointLoss: StatBlockProcedureRolledDamageAmount;
  readonly closesOnSpellHealing: true;
  /** "Takes an action to stanch the wound, doing so by succeeding on a [...] check." */
  readonly stanch: {
    readonly cost: "action";
    readonly actor: "target_or_creature_within_5_feet";
    readonly ability: "wis";
    readonly skill: "medicine";
    readonly dc: PositiveInteger;
  };
};

/**
 * A condition the target saves against each time a span of time has passed.
 * While it lasts, each later failed save lowers the target's Hit Point maximum,
 * and a Long Rest doesn't restore that maximum.
 */
type StatBlockConditionUntilTimedSaveEffect = {
  readonly kind: "apply_condition_until_timed_save";
  readonly condition: SurfaceCondition;
  readonly repeatsSaveEvery: StatBlockConditionDuration;
  readonly whileAffected: {
    readonly longRestKeepsHitPointMaximumReduced: true;
  };
  readonly onSubsequentFailure: {
    readonly hitPointMaximumDecrease: StatBlockProcedureRolledDamageAmount;
  };
};

/** A condition for a time, and another that the target has while it lasts. */
type StatBlockConditionForDurationEffect = {
  readonly kind: "apply_condition_for_duration";
  readonly condition: SurfaceCondition;
  readonly duration: StatBlockConditionDuration;
  readonly whileAffected: {
    readonly condition: SurfaceCondition;
    readonly endsEarlyOn: "any_damage";
  };
};

type StatBlockProcedureApplyConditionEffect =
  | {
      readonly kind: "apply_condition";
      readonly condition:
        | SurfaceCondition
        | ReadonlyNonEmptyArray<SurfaceCondition>
        | {
            readonly kind: "choose";
            readonly from: ReadonlyNonEmptyArray<SurfaceCondition>;
          };
      readonly duration?:
        | "current_turn"
        | "end_of_next_turn"
        | "end_of_caster_next_turn"
        | "spell_duration"
        | "until_long_rest_or_greater_restoration";
    }
  | StatBlockTurnConditionEffect;

/** When a hit deals its damage's alternative amount. */
type StatBlockAlternativeDamageCondition =
  | { readonly kind: "source_is_bloodied" }
  | { readonly kind: "target_is_bloodied" }
  | { readonly kind: "target_is_grappled_by_source" }
  | {
      readonly kind: "source_moved_straight_toward_target";
      readonly minimumMovementFeet: PositiveInteger;
    };

/**
 * What an attached monster can still attack: the stirge "can't make Proboscis
 * attacks", the cloaker "can't make Attach attacks against other targets", and
 * the darkmantle "can attack only the target but has Advantage on its attack
 * rolls".
 */
export const STAT_BLOCK_ATTACHED_SOURCE_ATTACK_LIMITS = [
  "cannot_repeat_this_attack",
  "repeats_this_attack_only_against_target",
  "attacks_only_target_with_advantage",
] as const;
export type StatBlockAttachedSourceAttackLimit =
  (typeof STAT_BLOCK_ATTACHED_SOURCE_ATTACK_LIMITS)[number];

type StatBlockProcedureEffect =
  | StatBlockProcedureApplyConditionEffect
  | {
      readonly kind: "damage";
      readonly damageType: DamageType;
      readonly amount: StatBlockProcedureDamageAmount;
      /** "Being underwater doesn't grant Resistance to this Fire damage." */
      readonly resistanceNotGrantedBy?: "being_underwater";
    }
  /** "7 (2d6) damage of the type chosen for the Draconic Origin trait." */
  | {
      readonly kind: "damage_of_chosen_resistance_type";
      readonly amount: StatBlockProcedureDamageAmount;
    }
  /**
   * "5 (2d4) Piercing damage, or 2 (1d4) Piercing damage if the swarm is
   * Bloodied": the alternative amount replaces the printed one.
   */
  | {
      readonly kind: "damage_with_alternative";
      readonly damageType: DamageType;
      readonly amount: StatBlockProcedureDamageAmount;
      readonly alternative: {
        readonly when: StatBlockAlternativeDamageCondition;
        readonly amount: StatBlockProcedureDamageAmount;
      };
    }
  | {
      readonly kind: "conditional_bonus_damage";
      readonly when:
        | {
            readonly kind: "target_creature_type";
            readonly types: ReadonlyNonEmptyArray<CreatureType>;
          }
        | { readonly kind: "attack_roll_had_advantage" };
      readonly damageType: DamageType;
      readonly amount: StatBlockProcedureDamageAmount;
    }
  | {
      readonly kind: "apply_condition_if_target_size_at_most";
      readonly condition: SurfaceCondition;
      readonly maxCreatureSize: Size;
    }
  /**
   * "If the target is a creature, its Hit Point maximum decreases by an
   * amount equal to the damage taken" (a Life Drain): after the hit's damage.
   * With a `damageType`, only that damage counts: "[...] equal to the Acid
   * damage taken."
   */
  | {
      readonly kind: "decrease_hit_point_maximum_by_damage_taken";
      readonly damageType?: DamageType;
    }
  /**
   * "If the target is a Large or smaller creature and the elk moved 20+ feet
   * straight toward it immediately before the hit, the target takes an extra
   * 3 (1d6) Bludgeoning damage and has the Prone condition." The Allosaurus's
   * Claws add ", and the allosaurus can make one Bite attack against it".
   */
  | {
      readonly kind: "straight_movement_rider";
      readonly minimumMovementFeet: PositiveInteger;
      readonly maxCreatureSize: Size;
      readonly condition: SurfaceCondition;
      readonly extraDamage?: {
        readonly damageType: DamageType;
        readonly amount: StatBlockProcedureDamageAmount;
      };
      /** The attack the attacker can then make against the target. */
      readonly grantedAttackProcedureOrdinal?: StatBlockProcedureOrdinal;
    }
  /**
   * "If the target is a Large or smaller creature, it has the Grappled
   * condition (escape DC 15). While Grappled, the target has the Restrained
   * condition and can't be targeted by the crocodile's Tail."
   */
  | {
      readonly kind: "grapple_target";
      readonly escapeDc: PositiveInteger;
      readonly maxCreatureSize?: Size;
      /**
       * How many creatures the attack can hold at once: "from one of two
       * claws" is 2; "from both claws", or no body parts printed, is 1.
       */
      readonly creatureLimit: PositiveInteger;
      readonly conditionWhileGrappled?: SurfaceCondition;
      /** The attack that can't target the creature this one holds. */
      readonly barredProcedureOrdinal?: StatBlockProcedureOrdinal;
      /** "Ability checks made to escape this grapple have Disadvantage." */
      readonly escapeCheckRollMode?: "disadvantage";
      /** "Until the grapple ends, the target [...] can't teleport." */
      readonly preventsTeleportation?: true;
      /**
       * "The rug can give it the Grappled condition instead of dealing damage.
       * Until the grapple ends, the target has the Blinded and Restrained
       * conditions, is suffocating, and takes 10 (2d6 + 3) Bludgeoning damage
       * at the start of each of its turns. While grappling the target, the rug
       * can't take this action, the rug halves the damage it takes, and the
       * target takes the same amount of damage."
       */
      readonly smothering?: {
        readonly replacesHitDamage: "attacker_may_choose";
        readonly sourceAttacks: "cannot_repeat_this_attack";
        /** Besides `conditionWhileGrappled`. */
        readonly condition: SurfaceCondition;
        readonly suffocating: true;
        /** Taken at the start of each of the grappled creature's turns. */
        readonly turnStartDamage: {
          readonly damageType: DamageType;
          readonly amount: StatBlockProcedureRolledDamageAmount;
        };
        readonly halvesDamageAndTargetTakesTheSame: true;
      };
    }
  /**
   * "If the target is a Medium or smaller creature, the satyr pushes the
   * target up to 10 feet straight away from itself."
   */
  | {
      readonly kind: "forced_movement";
      readonly direction:
        | "straight_away_from_source"
        | "straight_toward_source";
      readonly distance: {
        readonly kind: "up_to" | "exactly";
        readonly feet: PositiveInteger;
      };
      readonly maxCreatureSize?: Size;
    }
  /**
   * "The target has Disadvantage on the next attack roll it makes before the
   * end of its next turn."
   */
  | {
      readonly kind: "next_attack_roll_disadvantage";
      readonly expiresAt: { readonly kind: "target_next_turn_end" };
    }
  /**
   * "The next attack roll made against the target before the start of the
   * worg's next turn has Advantage."
   */
  | {
      readonly kind: "next_attack_roll_advantage";
      readonly appliesTo: "rolls_against_target";
      readonly expiresAt: { readonly kind: "source_next_turn_start" };
    }
  /**
   * "The pirate has Advantage on the next attack roll it makes before the end
   * of this turn."
   */
  | {
      readonly kind: "next_attack_roll_advantage";
      readonly appliesTo: "rolls_by_source";
      readonly expiresAt: { readonly kind: "current_turn_end" };
    }
  /**
   * "The target can't take Reactions until the start of the balor's next turn."
   */
  | {
      readonly kind: "prevent_reactions";
      readonly expiresAt: { readonly kind: "source_next_turn_start" };
    }
  /**
   * "The target's Speed decreases by 10 feet until the end of its next turn."
   */
  | {
      readonly kind: "decrease_speed";
      readonly feet: PositiveInteger;
      readonly expiresAt: { readonly kind: "target_next_turn_end" };
    }
  /**
   * "If the target is a creature or a flammable object, it starts burning"; the
   * Magmin's Touch adds "that isn't being worn or carried" to the object, and
   * the devils' Hurl Flame names no creature.
   */
  | {
      readonly kind: "start_burning";
      readonly creaturesAreUnaffected?: true;
      readonly flammableObjects: "any" | "not_worn_or_carried";
    }
  /**
   * "The stirge attaches to the target", with what that does until it
   * detaches. The Cloaker's Attach and the Darkmantle's Crush attach too.
   */
  | {
      readonly kind: "attach_to_target";
      readonly maxCreatureSize?: Size;
      readonly whileAttached: {
        readonly sourceAttacks: StatBlockAttachedSourceAttackLimit;
        readonly targetCondition?: SurfaceCondition;
        /** Taken at the start of each of the attached monster's turns. */
        readonly turnStartDamage?: {
          readonly damageType: DamageType;
          readonly amount: StatBlockProcedureRolledDamageAmount;
        };
        readonly halvesDamageAndTargetTakesTheSame?: true;
        readonly coversTarget?: {
          readonly when: "attack_roll_had_advantage";
          readonly maxCreatureSize: Size;
          readonly condition: SurfaceCondition;
          readonly suffocating: true;
        };
        readonly sourceMovesOnlyWithTarget?: true;
      };
      readonly detach: {
        readonly sourceMovementFeet: PositiveInteger;
        readonly action: {
          readonly actor: "target" | "target_or_creature_within_5_feet";
          /** Without one, the action always works. */
          readonly check?: {
            readonly ability: "str";
            readonly skill: "athletics";
            readonly dc: PositiveInteger;
          };
        };
      };
    }
  /**
   * "If the target is a creature that isn't an Undead or elf, it is subjected
   * to the following effect. Constitution Saving Throw: DC 10. Failure: The
   * target has the Paralyzed condition until the end of its next turn."
   */
  | {
      readonly kind: "target_saving_throw";
      readonly ability: Ability;
      readonly dc: PositiveInteger;
      readonly unaffectedCreatureTypes?: ReadonlyNonEmptyArray<CreatureType>;
      /** Elf is a species, which no creature type tells. */
      readonly elvesAreUnaffected?: true;
      readonly onFail:
        | StatBlockTurnConditionEffect
        | StatBlockConditionUntilRepeatedSaveEffect
        | StatBlockConditionUntilEndTurnSaveEffect
        | StatBlockReceiveWoundEffect
        | StatBlockConditionUntilTimedSaveEffect;
      /** What a failure by 5 or more gives, in place of `onFail`. */
      readonly onFailByFiveOrMore?: StatBlockConditionForDurationEffect;
    }
  /**
   * "The target has the Poisoned condition. Whenever the Poisoned target
   * finishes a Long Rest, it is subjected to the following effect." The hit
   * itself calls for no save; a success on the later one ends the condition.
   */
  | {
      readonly kind: "apply_condition_until_long_rest_save";
      readonly condition: SurfaceCondition;
      readonly savesAt: { readonly kind: "target_finishes_long_rest" };
      readonly ability: Ability;
      readonly dc: PositiveInteger;
      readonly onFail: {
        readonly kind: "decrease_hit_point_maximum";
        readonly hitPointMaximumDecrease: StatBlockProcedureRolledDamageAmount;
        readonly lastsUntil: "condition_ends";
      };
    };

type StatBlockSaveSuccessOutcome =
  | { readonly kind: "half_damage" }
  | StatBlockProcedureEffect;

export type StatBlockProcedureAreaShape =
  | { readonly kind: "sphere"; readonly radiusFeet: PositiveInteger }
  | { readonly kind: "circle"; readonly radiusFeet: PositiveInteger }
  | {
      readonly kind: "sphere_cluster";
      readonly count: PositiveInteger;
      readonly radiusFeet: PositiveInteger;
      readonly overlapResolution: "affect_once";
    }
  | { readonly kind: "cone"; readonly lengthFeet: PositiveInteger }
  | { readonly kind: "cube"; readonly sideFeet: PositiveInteger }
  | {
      readonly kind: "cube_cluster";
      readonly maxCubes: PositiveInteger;
      readonly sideFeet: PositiveInteger;
      readonly contiguous?: true;
    }
  | {
      readonly kind: "cylinder";
      readonly radiusFeet: PositiveInteger;
      readonly heightFeet: PositiveInteger;
    }
  | { readonly kind: "emanation"; readonly radiusFeet: PositiveInteger }
  | {
      readonly kind: "line";
      readonly lengthFeet: PositiveInteger;
      readonly widthFeet: PositiveInteger;
    }
  | {
      readonly kind: "wall_volume";
      readonly maxLengthFeet: PositiveInteger;
      readonly maxHeightFeet: PositiveInteger;
      readonly thicknessFeet: PositiveInteger;
    };

/**
 * One Multiattack dispatch: `count` attacks with one listed procedure, or
 * `count` attacks each made with any of two or more listed procedures ("makes
 * two attacks, using Scimitar or Shortbow in any combination").
 */
export type AuthoredMultiattackDispatch =
  | {
      readonly procedureOrdinal: StatBlockProcedureOrdinal;
      readonly count: StatBlockProcedurePositiveValue;
    }
  | {
      readonly procedureOrdinals: readonly [
        StatBlockProcedureOrdinal,
        StatBlockProcedureOrdinal,
        ...StatBlockProcedureOrdinal[],
      ];
      readonly count: StatBlockProcedurePositiveValue;
    };

/** The procedure ordinals one Multiattack dispatch may use, in authored order. */
export function multiattackDispatchProcedureOrdinals(
  dispatch: AuthoredMultiattackDispatch,
): ReadonlyNonEmptyArray<StatBlockProcedureOrdinal> {
  return "procedureOrdinals" in dispatch
    ? dispatch.procedureOrdinals
    : [dispatch.procedureOrdinal];
}

/** The Gear entry at a one-based ordinal, in authored order. */
export function statBlockGearEntry<TEntry>(
  gear: readonly TEntry[] | undefined,
  gearOrdinal: number,
): TEntry | undefined {
  return gear?.[gearOrdinal - 1];
}

type AuthoredMultiattackProcedure = {
  readonly kind: "multiattack";
  readonly name: string;
  readonly dispatches: ReadonlyNonEmptyArray<AuthoredMultiattackDispatch>;
  /** The dispatches are made once for each head the creature has. */
  readonly perLivingHead?: true;
};

/**
 * What a printed attack roll's parentheses can give it Advantage for: "+5 (with
 * Advantage if the target is Grappled by the mimic)", "if the target doesn't
 * have all its Hit Points", or "during the first round of each combat".
 */
export const STAT_BLOCK_ATTACK_ADVANTAGE_CIRCUMSTANCES = [
  "target_is_grappled_by_source",
  "target_is_missing_hit_points",
  "first_round_of_combat",
] as const;
type StatBlockAttackAdvantageCircumstance =
  (typeof STAT_BLOCK_ATTACK_ADVANTAGE_CIRCUMSTANCES)[number];

type AuthoredMeleeAttackRollProcedure = {
  readonly kind: "attack_roll";
  readonly name: string;
  readonly attackType: "melee";
  readonly attackAbility: Ability;
  readonly attackBonus: StatBlockProcedureSignedValue;
  readonly advantageWhen?: StatBlockAttackAdvantageCircumstance;
  readonly reachFeet: PositiveInteger;
  readonly onHit: ReadonlyNonEmptyArray<StatBlockProcedureEffect>;
  readonly multiattackCount?: StatBlockProcedurePositiveValue;
};

type AuthoredRangedAttackRollProcedure = {
  readonly kind: "attack_roll";
  readonly name: string;
  readonly attackType: "ranged";
  readonly attackAbility: Ability;
  readonly attackBonus: StatBlockProcedureSignedValue;
  readonly advantageWhen?: StatBlockAttackAdvantageCircumstance;
  readonly rangeFeet: {
    readonly normal: PositiveInteger;
    readonly long: PositiveInteger;
  };
  readonly onHit: ReadonlyNonEmptyArray<StatBlockProcedureEffect>;
  readonly multiattackCount?: StatBlockProcedurePositiveValue;
  readonly ammunition?: AmmunitionKind;
};

/**
 * Where a printed "Hit or Miss" sentence says a thrown weapon returns right
 * after a ranged attack (Salamander's Flame Spear, Solar's Flying Sword).
 */
export const STAT_BLOCK_THROWN_WEAPON_RETURNS = [
  "hand",
  "hand_or_hovering_within_5_feet",
] as const;

/**
 * The weapon a "Melee or Ranged" attack throws when it is made at range: one
 * from the Gear entry at this ordinal, which the throw uses up, or a weapon
 * that returns.
 */
export type StatBlockThrownWeapon =
  | { readonly kind: "gear"; readonly gearOrdinal: PositiveInteger }
  | {
      readonly kind: "returns";
      readonly to: (typeof STAT_BLOCK_THROWN_WEAPON_RETURNS)[number];
    };

type StatBlockGearEntry = {
  readonly item: string;
  readonly quantity?: PositiveInteger;
};

/** The weapon an attack throws: its Gear entry with how many, or one that returns. */
export type ResolvedStatBlockThrownWeapon =
  | {
      readonly kind: "gear";
      readonly gearOrdinal: PositiveInteger;
      readonly item: string;
      readonly quantity: PositiveInteger;
    }
  | Extract<StatBlockThrownWeapon, { readonly kind: "returns" }>;

/** Looks up a thrown weapon in the Stat Block's Gear. No quantity means one. */
export function resolvedStatBlockThrownWeapon(
  gear: readonly StatBlockGearEntry[] | undefined,
  thrownWeapon: StatBlockThrownWeapon | undefined,
): ResolvedStatBlockThrownWeapon | undefined {
  if (thrownWeapon?.kind !== "gear") return thrownWeapon;
  const entry = statBlockGearEntry(gear, thrownWeapon.gearOrdinal);
  /* v8 ignore next -- @preserve -- StandaloneStatBlockSchema admits only thrown Gear that names one of its Gear entries */
  if (entry === undefined) return undefined;
  return {
    kind: "gear",
    gearOrdinal: thrownWeapon.gearOrdinal,
    item: entry.item,
    quantity: entry.quantity ?? PositiveInteger(1),
  };
}

/**
 * A summary's optional `thrownWeapon`: a weapon that returns as it is, or the
 * fields of the Gear entry that `gearFields` keeps.
 */
export function statBlockThrownWeaponProperty<TGear>(
  gear: readonly StatBlockGearEntry[] | undefined,
  thrownWeapon: StatBlockThrownWeapon | undefined,
  gearFields: (
    thrown: Extract<ResolvedStatBlockThrownWeapon, { readonly kind: "gear" }>,
  ) => TGear,
): {
  readonly thrownWeapon?:
    | TGear
    | Extract<StatBlockThrownWeapon, { readonly kind: "returns" }>;
} {
  const resolved = resolvedStatBlockThrownWeapon(gear, thrownWeapon);
  if (resolved === undefined) return {};
  return {
    thrownWeapon: resolved.kind === "gear" ? gearFields(resolved) : resolved,
  };
}

/**
 * A "Melee or Ranged Attack Roll": each use is a melee or a ranged attack. With
 * no thrown weapon, neither use sends anything away (Mage's Arcane Burst).
 */
type AuthoredMeleeOrRangedAttackRollProcedure = {
  readonly kind: "attack_roll";
  readonly name: string;
  readonly attackType: "melee_or_ranged";
  readonly attackAbility: Ability;
  readonly attackBonus: StatBlockProcedureSignedValue;
  readonly advantageWhen?: StatBlockAttackAdvantageCircumstance;
  readonly reachFeet: PositiveInteger;
  readonly rangeFeet: {
    readonly normal: PositiveInteger;
    readonly long: PositiveInteger;
  };
  readonly onHit: ReadonlyNonEmptyArray<StatBlockProcedureEffect>;
  readonly multiattackCount?: StatBlockProcedurePositiveValue;
  readonly thrownWeapon?: StatBlockThrownWeapon;
};

type AuthoredSaveGateProcedureFields = {
  readonly kind: "save";
  readonly name: string;
  readonly ability: Ability;
  readonly dc: StatBlockProcedureDcSource;
  readonly onFail: StatBlockProcedureEffect;
  readonly onSuccess: StatBlockSaveSuccessOutcome;
  readonly multiattackCount?: StatBlockProcedurePositiveValue;
};

type AuthoredSaveGateProcedure =
  | (AuthoredSaveGateProcedureFields & {
      readonly area: StatBlockProcedureAreaShape;
    })
  | (AuthoredSaveGateProcedureFields & {
      readonly target: {
        readonly kind: "one_creature_in_range";
        readonly rangeFeet: PositiveInteger;
      };
    });

type AuthoredSupportProcedure = {
  readonly kind: "support";
  readonly name: string;
  readonly target: "self" | "ally_in_range";
  readonly rangeFeet?: PositiveInteger;
  readonly effect: StatBlockProcedureEffect;
  readonly multiattackCount?: StatBlockProcedurePositiveValue;
};

type AuthoredActionOptionProcedure = {
  readonly kind: "action_option";
  readonly name: string;
  readonly options: ReadonlyNonEmptyArray<StandardActionKind>;
};

type StatBlockSpellInvocationEffectTerminationTrigger =
  | {
      readonly kind: "invoker_turn_boundary_in_illumination";
      readonly turnBoundary: "start_or_end";
      readonly illumination: "bright_light";
    }
  | { readonly kind: "same_invoker_recasts_spell" };

type DurationValue = {
  readonly unit: "round" | "minute" | "hour" | "day";
  readonly amount: PositiveInteger;
  readonly upcastTiers?: ReadonlyNonEmptyArray<{
    readonly atSlot: PositiveInteger;
    readonly amount: PositiveInteger;
  }>;
};

export type StatBlockSpellInvocationDelta =
  | {
      readonly kind: "transformation_form_creature_type_limit";
      readonly creatureTypes: ReadonlyNonEmptyArray<CreatureType>;
    }
  | {
      readonly kind: "temporary_hit_points";
      readonly spellGrant: "none";
      readonly maintenanceRequirement: "not_required";
    }
  | {
      readonly kind: "concentration_requirement";
      readonly requirement: "not_required";
    }
  | {
      readonly kind: "effect_termination";
      readonly triggers: ReadonlyNonEmptyArray<StatBlockSpellInvocationEffectTerminationTrigger>;
    }
  | {
      readonly kind: "created_substance_substitution";
      readonly replaces: "water";
      readonly substitute: "wine";
    }
  | { readonly kind: "duration_override"; readonly duration: DurationValue }
  | { readonly kind: "target_limit"; readonly target: "self" }
  | {
      readonly kind: "movement_trace_suppression";
      readonly subject: "invoker";
      readonly whileCondition: "invisible";
      readonly trace: "none";
    }
  | {
      readonly kind: "appearance_options";
      readonly sizes: ReadonlyNonEmptyArray<Size>;
      readonly bodyPlan: "biped";
    }
  | {
      readonly kind: "armor_class_already_includes_effect";
      readonly projection: "already_included";
    }
  | { readonly kind: "application_timing"; readonly timing: "before_combat" };

export type StatBlockSpellInvocationRestriction = {
  readonly authoredExpression: string;
  readonly deltas: ReadonlyNonEmptyArray<StatBlockSpellInvocationDelta>;
};

export type StatBlockSpellReference = {
  readonly spellId: UnitId;
  readonly count?: PositiveInteger;
  readonly castAtLevel?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  readonly restriction?: StatBlockSpellInvocationRestriction;
};

export type StatBlockSpellcastingGroup =
  | {
      readonly kind: "at_will";
      readonly resourceRefs: StatBlockProcedureNoResourceRefs;
      readonly spells: ReadonlyNonEmptyArray<StatBlockSpellReference>;
    }
  | {
      readonly kind: "limited";
      readonly resourceRefs: StatBlockProcedureSomeResourceRefs;
      readonly spells: ReadonlyNonEmptyArray<StatBlockSpellReference>;
    };

type AuthoredSpellcastingProcedure = {
  readonly kind: "spellcasting";
  readonly name: string;
  readonly ability: Ability;
  readonly spellSaveDc?: StatBlockProcedureDcSource;
  readonly spellAttackBonus?: StatBlockProcedureSignedValue;
  readonly components?: {
    readonly v: boolean;
    readonly s: boolean;
    readonly m: string | false;
  };
  readonly groups: ReadonlyNonEmptyArray<StatBlockSpellcastingGroup>;
};

type AuthoredNonSpellcastingExecutableProcedure =
  | AuthoredMultiattackProcedure
  | AuthoredMeleeAttackRollProcedure
  | AuthoredRangedAttackRollProcedure
  | AuthoredMeleeOrRangedAttackRollProcedure
  | AuthoredSaveGateProcedure
  | AuthoredSupportProcedure
  | AuthoredActionOptionProcedure;

export type AuthoredExecutableProcedure =
  | AuthoredNonSpellcastingExecutableProcedure
  | AuthoredSpellcastingProcedure;

export type StatBlockTextOnlyReason =
  | "unparsed_prose"
  | "unsupported_procedure_family"
  | "unsupported_action_shape"
  | "unsupported_spellcasting_restriction"
  | "required_table_adjudication";

type StatBlockNonSpellcastingExecutableProcedureEntry = {
  readonly kind: "executable";
  readonly procedureOrdinal: StatBlockProcedureOrdinal;
  readonly procedure: AuthoredNonSpellcastingExecutableProcedure;
  readonly resourceRefs: StatBlockProcedureResourceRefs;
};

type StatBlockSpellcastingExecutableProcedureEntry = {
  readonly kind: "executable";
  readonly procedureOrdinal: StatBlockProcedureOrdinal;
  readonly procedure: AuthoredSpellcastingProcedure;
  readonly resourceRefs: StatBlockProcedureNoResourceRefs;
};

type StatBlockExecutableProcedureEntry =
  | StatBlockNonSpellcastingExecutableProcedureEntry
  | StatBlockSpellcastingExecutableProcedureEntry;

type StatBlockTextOnlyProcedureEntry = {
  readonly kind: "textOnly";
  readonly procedureOrdinal: StatBlockProcedureOrdinal;
  readonly name: string;
  readonly description: string;
  readonly reason: StatBlockTextOnlyReason;
  readonly resourceRefs: StatBlockProcedureResourceRefs;
};

export type StatBlockProcedureEntry =
  | StatBlockExecutableProcedureEntry
  | StatBlockTextOnlyProcedureEntry;

export type AuthoredStatBlockReactionTriggerNonRecursive =
  SurfaceReactionTriggerMember<UnitId, PositiveInteger>;

export type AuthoredStatBlockReactionTriggerNonRecursiveEncoded =
  SurfaceReactionTriggerMember<string, number>;

export type AuthoredStatBlockReactionTrigger = SurfaceReactionTrigger<
  UnitId,
  PositiveInteger
>;

export type AuthoredStatBlockReactionTriggerEncoded = SurfaceReactionTrigger<
  string,
  number
>;

type StatBlockReactionProcedureEntry =
  | (StatBlockNonSpellcastingExecutableProcedureEntry & {
      readonly trigger: AuthoredStatBlockReactionTrigger;
    })
  | (StatBlockSpellcastingExecutableProcedureEntry & {
      readonly trigger: AuthoredStatBlockReactionTrigger;
    })
  | StatBlockTextOnlyProcedureEntry;

export type StatBlockProcedureSection =
  ReadonlyNonEmptyArray<StatBlockProcedureEntry>;
export type StatBlockReactionSection =
  ReadonlyNonEmptyArray<StatBlockReactionProcedureEntry>;

/** Uses a Stat Block prints as one number, or as one number and more in its lair. */
export type StatBlockUses =
  | { readonly kind: "fixed"; readonly uses: PositiveInteger }
  | {
      readonly kind: "lair_bonus";
      readonly usesOutsideLair: PositiveInteger;
      readonly additionalUsesInLair: PositiveInteger;
    };

export type StatBlockLegendaryActionSection = {
  readonly uses: StatBlockUses;
  readonly entries: StatBlockProcedureSection;
};

export type StatBlockAlignment =
  | "unaligned"
  | { readonly order: AlignmentOrder; readonly morality: AlignmentMorality };

export type StandaloneStatBlockSize =
  | Size
  | {
      readonly kind: "alternatives";
      readonly options: ReadonlyNonEmptyArray<Size>;
    };

type StandaloneCreatureSense =
  | {
      readonly kind: "darkvision";
      readonly rangeFeet: PositiveInteger;
      readonly qualifier?: "unimpeded_by_magical_darkness";
    }
  | {
      readonly kind: "blindsight" | "tremorsense" | "truesight";
      readonly rangeFeet: PositiveInteger;
    };

export type StandaloneCreatureSpeed =
  | {
      readonly kind: Exclude<SpeedType, "fly">;
      readonly feet: StatBlockLiteralValue;
      readonly hover?: never;
      readonly availability?: never;
    }
  | {
      readonly kind: "fly";
      readonly feet: StatBlockLiteralValue;
      readonly hover?: true;
      readonly availability?: never;
    }
  | {
      readonly kind: Exclude<SpeedType, "fly">;
      readonly feet: StatBlockLiteralValue;
      readonly hover?: never;
      readonly availability: {
        readonly kind: "forms_only";
        readonly forms: ReadonlyNonEmptyArray<string>;
      };
    }
  | {
      readonly kind: "fly";
      readonly feet: StatBlockLiteralValue;
      readonly hover?: true;
      readonly availability: {
        readonly kind: "forms_only";
        readonly forms: ReadonlyNonEmptyArray<string>;
      };
    };

type StatBlockGmSpeedChoiceAlternative = Extract<
  StandaloneCreatureSpeed,
  { readonly availability?: never }
>;

type StatBlockGmSpeedChoiceAlternativeEncoded<
  Alternative extends StatBlockGmSpeedChoiceAlternative =
    StatBlockGmSpeedChoiceAlternative,
> = Alternative extends StatBlockGmSpeedChoiceAlternative
  ? Omit<Alternative, "feet"> & {
      readonly feet: StatBlockLiteralValue<number>;
    }
  : never;

export type StatBlockGmSpeedChoiceAlternatives = readonly [
  StatBlockGmSpeedChoiceAlternative,
  StatBlockGmSpeedChoiceAlternative,
  ...StatBlockGmSpeedChoiceAlternative[],
] &
  Brand.Brand<"StatBlockGmSpeedChoiceAlternatives">;

export type StatBlockGmSpeedChoiceAlternativesEncoded = readonly [
  StatBlockGmSpeedChoiceAlternativeEncoded,
  StatBlockGmSpeedChoiceAlternativeEncoded,
  ...StatBlockGmSpeedChoiceAlternativeEncoded[],
];

export type StatBlockGmSpeedChoice = {
  readonly kind: "gm_choice";
  readonly alternatives: StatBlockGmSpeedChoiceAlternatives;
} & Brand.Brand<"StatBlockGmSpeedChoice">;

export type StandaloneStatBlockSpeedEntry =
  | StandaloneCreatureSpeed
  | StatBlockGmSpeedChoice;

type CreatureSavingThrowModifier = {
  readonly ability: Ability;
  readonly modifier: Integer;
};

type CreatureSkillModifier = {
  readonly skill: SurfaceSkill;
  readonly modifier: Integer;
};

type CreatureResistanceList =
  | {
      readonly kind: "fixed";
      readonly damageTypes: ReadonlyNonEmptyArray<DamageType>;
    }
  | {
      readonly kind: "choose_one_from";
      readonly options: ReadonlyNonEmptyArray<DamageType>;
    };

type CreatureVulnerabilityList =
  | {
      readonly kind: "fixed";
      readonly damageTypes: ReadonlyNonEmptyArray<DamageType>;
    }
  | {
      readonly kind: "qualified";
      readonly damageTypes: ReadonlyNonEmptyArray<DamageType>;
      readonly qualifier: string;
    };

type QualifiedConditionImmunity = {
  readonly condition: SurfaceCondition;
  readonly qualifier: string;
};

type CreatureImmunityDeclaration =
  | { readonly damageTypes: ReadonlyNonEmptyArray<DamageType> }
  | {
      readonly damageTypes: ReadonlyNonEmptyArray<DamageType>;
      readonly conditions: ReadonlyNonEmptyArray<SurfaceCondition>;
    }
  | {
      readonly damageTypes: ReadonlyNonEmptyArray<DamageType>;
      readonly qualifiedConditions: ReadonlyNonEmptyArray<QualifiedConditionImmunity>;
    }
  | { readonly conditions: ReadonlyNonEmptyArray<SurfaceCondition> }
  | {
      readonly qualifiedConditions: ReadonlyNonEmptyArray<QualifiedConditionImmunity>;
    }
  | {
      readonly conditions: ReadonlyNonEmptyArray<SurfaceCondition>;
      readonly qualifiedConditions: ReadonlyNonEmptyArray<QualifiedConditionImmunity>;
    }
  | {
      readonly damageTypes: ReadonlyNonEmptyArray<DamageType>;
      readonly conditions: ReadonlyNonEmptyArray<SurfaceCondition>;
      readonly qualifiedConditions: ReadonlyNonEmptyArray<QualifiedConditionImmunity>;
    };

type CreatureImmunityList = CreatureImmunityDeclaration &
  Brand.Brand<"CreatureImmunityDeclaration">;

export type StatBlockCommunicationLanguageSet =
  | {
      readonly kind: "named";
      readonly languages: ReadonlyNonEmptyArray<string>;
    }
  | { readonly kind: "all" }
  | {
      readonly kind: "named_plus_other_languages";
      readonly languages: ReadonlyNonEmptyArray<string>;
      readonly additionalLanguages: PositiveInteger;
    };

type StatBlockTelepathy = {
  readonly rangeFeet: PositiveInteger;
  readonly response?: "receiving_creature_cannot_respond";
  readonly requiresLanguageUnderstanding?: StatBlockCommunicationLanguageSet;
};

export type StatBlockCommunication =
  | { readonly kind: "none"; readonly telepathy?: StatBlockTelepathy }
  | {
      readonly kind: "spoken_and_understood";
      readonly languages: StatBlockCommunicationLanguageSet;
      readonly additionallyUnderstoodButCannotSpeak?: StatBlockCommunicationLanguageSet;
      readonly speechRestriction?: {
        readonly kind: "cannot_speak_in_forms";
        readonly forms: ReadonlyNonEmptyArray<string>;
      };
      readonly telepathy?: StatBlockTelepathy;
    }
  | {
      readonly kind: "understood_but_cannot_speak";
      readonly languages: StatBlockCommunicationLanguageSet;
      readonly telepathy?: StatBlockTelepathy;
    }
  | {
      readonly kind: "understands_commands_only";
      readonly telepathy?: StatBlockTelepathy;
    };

type CreatureTrait = {
  readonly name: string;
  readonly description: string;
  readonly effect?:
    | {
        readonly kind: "attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target";
      }
    | {
        readonly kind: "saving_throw_advantage_against_spell_or_other_magical_effect";
      }
    | {
        readonly kind: "attack_roll_advantage_while_bloodied";
      }
    | {
        readonly kind: "melee_attack_roll_advantage_while_bloodied";
      }
    | {
        readonly kind: "attack_roll_and_saving_throw_advantage_while_bloodied";
      }
    | {
        readonly kind: "attack_roll_advantage_against_creature_missing_hit_points";
      }
    | {
        readonly kind: "attack_roll_against_self_disadvantage_unless_incapacitated";
      }
    | {
        readonly kind: "attack_roll_and_ability_check_disadvantage_in_sunlight";
      }
    | {
        readonly kind: "d20_test_disadvantage_in_sunlight";
      }
    | {
        readonly kind: "attack_roll_disadvantage_in_bright_light";
      }
    | {
        readonly kind: "movement_does_not_provoke_opportunity_attacks";
      }
    | {
        readonly kind: "flying_does_not_provoke_opportunity_attacks";
      }
    | {
        readonly kind: "one_reaction_on_every_turn";
      }
    | {
        readonly kind: "dexterity_save_for_half_damage_takes_none_or_half_unless_incapacitated";
      }
    | {
        readonly kind: "has_invisible_condition";
      }
    | {
        readonly kind: "saving_throw_success_against_magical_effects_and_spell_attack_rolls_miss";
      }
    | {
        readonly kind: "multiple_heads";
        readonly heads: PositiveInteger;
        readonly headDiesAtDamageInTurn: PositiveInteger;
        readonly headsGrownPerDeadHead: PositiveInteger;
        readonly growthPreventedByDamageType: DamageType;
        readonly hitPointsRegainedOnGrowth: PositiveInteger;
      }
    | {
        readonly kind: "opportunity_attack_reaction_per_head_beyond_first";
      }
    | {
        readonly kind: "emanation_attack_roll_and_saving_throw_advantage";
        readonly radiusFeet: PositiveInteger;
      }
    | {
        readonly kind: "choose_success_on_failed_saving_throw";
        readonly uses: StatBlockUses;
      }
    | {
        readonly kind: "caster_shared_resistance";
        readonly chosenFrom: "resistances_list";
      }
    | {
        readonly kind: "caster_heal_link";
        readonly rangeFeet: PositiveInteger;
      };
};

type StandaloneStatBlockFacts = {
  readonly creatureType: CreatureType;
  readonly creatureTypeTags?: ReadonlyNonEmptyArray<string>;
  readonly alignment: StatBlockAlignment;
  readonly ac: {
    readonly value: StatBlockLiteralValue;
    readonly annotations?: ReadonlyNonEmptyArray<string>;
  };
  readonly hp: StatBlockLiteralValue;
  readonly speeds: ReadonlyNonEmptyArray<StandaloneStatBlockSpeedEntry>;
  readonly abilityScores: {
    readonly str: AbilityScore;
    readonly dex: AbilityScore;
    readonly con: AbilityScore;
    readonly int: AbilityScore;
    readonly wis: AbilityScore;
    readonly cha: AbilityScore;
  };
  readonly initiative: {
    readonly modifier: Integer;
    readonly score: NonNegativeInteger;
  };
  readonly savingThrowModifiers?: ReadonlyNonEmptyArray<CreatureSavingThrowModifier>;
  readonly skillModifiers?: ReadonlyNonEmptyArray<CreatureSkillModifier>;
  readonly saveProficiencies?: ReadonlyNonEmptyArray<Ability>;
  readonly vulnerabilities?: CreatureVulnerabilityList;
  readonly resistances?: CreatureResistanceList;
  readonly immunities?: CreatureImmunityList;
  readonly senses?: ReadonlyNonEmptyArray<StandaloneCreatureSense>;
  readonly passivePerception: NonNegativeInteger;
  readonly gear?: ReadonlyNonEmptyArray<{
    readonly item: string;
    readonly quantity?: PositiveInteger;
  }>;
  readonly communication: StatBlockCommunication;
  readonly resources?: ReadonlyNonEmptyArray<StatBlockProcedureResource>;
  readonly actions?: StatBlockProcedureSection;
  readonly bonusActions?: StatBlockProcedureSection;
  readonly reactions?: StatBlockReactionSection;
  readonly legendaryActions?: StatBlockLegendaryActionSection;
  readonly traits?: ReadonlyNonEmptyArray<CreatureTrait>;
};

export type StandaloneStatBlock = StandaloneStatBlockFacts &
  (
    | { readonly size: StandaloneStatBlockSize; readonly swarm?: never }
    | {
        readonly size: "medium";
        readonly swarm: { readonly constituentSize: "tiny" };
      }
    | {
        readonly size: "large";
        readonly swarm: { readonly constituentSize: "tiny" };
      }
  );

export type StatBlockRecord = {
  readonly id: StatBlockId;
  readonly kind: "statBlock";
  readonly name: string;
  readonly provenance: {
    readonly kind: SrdProvenance["kind"] | "xphb" | "synthetic-test";
    readonly section: string;
  };
  readonly challengeRating: ChallengeRating;
  readonly statBlock: StandaloneStatBlock;
};

type StatBlockWireValue<A> = A extends StatBlockProcedureOrdinal
  ? number
  : A extends StatBlockProcedureResourceOrdinal
    ? number
    : A extends AbilityScore
      ? number
      : A extends NonNegativeInteger
        ? number
        : A extends PositiveInteger
          ? number
          : A extends Integer
            ? number
            : A extends UnitId
              ? string
              : A extends StatBlockId
                ? string
                : A extends StatBlockGmSpeedChoice
                  ? {
                      readonly kind: "gm_choice";
                      readonly alternatives: StatBlockGmSpeedChoiceAlternativesEncoded;
                    }
                  : A extends CreatureImmunityList
                    ? StatBlockWireValue<CreatureImmunityDeclaration>
                    : A extends readonly [infer First, ...infer Rest]
                      ? readonly [
                          StatBlockWireValue<First>,
                          ...StatBlockWireValue<Rest>,
                        ]
                      : A extends ReadonlyArray<infer Item>
                        ? ReadonlyArray<StatBlockWireValue<Item>>
                        : A extends object
                          ? {
                              readonly [Key in keyof A]: Key extends "trigger"
                                ? A[Key] extends AuthoredStatBlockReactionTrigger
                                  ? AuthoredStatBlockReactionTriggerEncoded
                                  : StatBlockWireValue<A[Key]>
                                : StatBlockWireValue<A[Key]>;
                            }
                          : A;

export type StandaloneStatBlockEncoded =
  StatBlockWireValue<StandaloneStatBlock>;
export type StatBlockRecordEncoded = StatBlockWireValue<StatBlockRecord>;

export type SrdStatBlockRecord = Omit<StatBlockRecord, "provenance"> & {
  readonly provenance: SrdProvenance;
};
export type SrdStatBlockRecordEncoded = StatBlockWireValue<SrdStatBlockRecord>;
