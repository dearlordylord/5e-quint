import { Schema } from "effect";
export declare const CREATURE_REVEAL_EMISSION_RADIUS_FEET = 10;
export declare const CREATURE_REVEAL_EMISSION_FACTS: {
  readonly emission: {
    readonly kind: "dim";
    readonly radiusFeet: 10 & import("effect/Brand").Brand<"MovementFeet">;
  };
  readonly opaqueCoverInteraction: {
    readonly kind: "doesNotBlockEmission";
  };
};
export declare const CreatureRevealEmissionFactsSchema: Schema.Struct<{
  readonly emission: Schema.Struct<{
    readonly kind: Schema.Literal<"dim">;
    readonly radiusFeet: Schema.brand<Schema.Literal<10>, "MovementFeet">;
  }>;
  readonly opaqueCoverInteraction: Schema.Struct<{
    readonly kind: Schema.Literal<"doesNotBlockEmission">;
  }>;
}>;
export declare const CRITICAL_HIT_THRESHOLDS: readonly [19, 20];
export declare const BATTLE_ATTACK_RANGE_BANDS: readonly ["normal", "long"];
/** Ordinary creature melee reach from the SRD default reach rule. */
export declare const STANDARD_CREATURE_MELEE_REACH_FEET: number &
  import("effect/Brand").Brand<"MovementFeet">;
export declare const GRAPPLE_TARGET_REACH_FEET: number &
  import("effect/Brand").Brand<"MovementFeet">;
/** Why one combatant can't take hold of another in a grapple. */
export declare const BATTLE_GRAPPLE_HOLD_REJECTIONS: readonly [
  "unknownGrappler",
  "unknownTarget",
  "selfGrapple",
  "targetAlreadyGrappled",
  "grapplerInBeastForm",
  "noFreeHand",
  "targetImmune",
];
/** Why a grapple that holds ends on its own (SRD Grappling, "Ending a Grapple"). */
export declare const BATTLE_GRAPPLE_ENDING_CAUSES: readonly [
  "grapplerIncapacitated",
  "combatantDead",
];
/**
 * Why a battle can't start with a grapple: no grapple could take hold, or one
 * that did would already have ended.
 */
export declare const BATTLE_INITIAL_GRAPPLE_REJECTIONS: readonly [
  "unknownGrappler",
  "unknownTarget",
  "selfGrapple",
  "targetAlreadyGrappled",
  "grapplerInBeastForm",
  "noFreeHand",
  "targetImmune",
  "grapplerIncapacitated",
  "combatantDead",
];
export declare const SHOVE_TARGET_REACH_FEET: number &
  import("effect/Brand").Brand<"MovementFeet">;
export declare const SHOVE_PUSH_DISTANCE_FEET: number &
  import("effect/Brand").Brand<"MovementFeet">;
export declare const PRONE_ATTACK_ADVANTAGE_DISTANCE_FEET: number &
  import("effect/Brand").Brand<"MovementFeet">;
export declare const UNCONSCIOUS_ATTACK_CRITICAL_DISTANCE_FEET: number &
  import("effect/Brand").Brand<"MovementFeet">;
export declare const HIT_POINT_BUDGET_CONDITION_SHAKE_AWAKE_ADJACENCY_FEET: number &
  import("effect/Brand").Brand<"MovementFeet">;
export declare const HELP_ATTACK_TARGET_ADJACENCY_FEET: number &
  import("effect/Brand").Brand<"MovementFeet">;
export declare const RANGED_ATTACK_ENEMY_PROXIMITY_FEET: number &
  import("effect/Brand").Brand<"MovementFeet">;
export declare const BATTLE_D20_ROLL_MODIFIER_DIE_SIZES: readonly [1, 4];
export declare const SPELL_CREATED_HELD_OBJECT_MELEE_REACH_FEET: number &
  import("effect/Brand").Brand<"MovementFeet">;
export declare const BATTLE_D20_ROLL_MODIFIER_KINDS: readonly [
  "ability_check",
  "attack_roll",
  "saving_throw",
];
export type BattleD20RollModifierKind =
  (typeof BATTLE_D20_ROLL_MODIFIER_KINDS)[number];
export type BattleD20RollModifierDieSize =
  (typeof BATTLE_D20_ROLL_MODIFIER_DIE_SIZES)[number];
export declare const SPELL_CONDITION_ABILITY_CHECK_SUCCESS_ENDS: readonly [
  "condition",
  "spell",
];
export declare const SPELL_CONDITION_ABILITY_CHECK_ACTORS: readonly [
  "target",
  "targetOrCreatureWithinReach",
];
export declare const COMPELLED_BEHAVIOR_OPTIONS: readonly [
  "grovel",
  "halt",
  "drop",
  "approach",
  "flee",
];
export declare const SELF_TRANSFORMATION_MODE_KINDS: readonly [
  "aquaticAdaptation",
  "changeAppearance",
  "naturalWeapons",
];
export type SelfTransformationModeKind =
  (typeof SELF_TRANSFORMATION_MODE_KINDS)[number];
export declare const SELF_TRANSFORMATION_NON_NATURAL_WEAPON_MODE_KINDS: readonly [
  "aquaticAdaptation",
  "changeAppearance",
];
export type SelfTransformationNonNaturalWeaponModeKind =
  (typeof SELF_TRANSFORMATION_NON_NATURAL_WEAPON_MODE_KINDS)[number];
export declare const SELF_TRANSFORMATION_NATURAL_WEAPONS_MODE_KIND =
  "naturalWeapons";
export declare const BATTLE_MAGIC_SUPPRESSION_ONGOING_SPELL_EFFECT_SOURCE_KINDS: readonly [
  "ordinarySpell",
  "artifact",
  "deity",
];
export type BattleMagicSuppressionOngoingSpellEffectSourceKind =
  (typeof BATTLE_MAGIC_SUPPRESSION_ONGOING_SPELL_EFFECT_SOURCE_KINDS)[number];
export declare const PERCEPTION_GATED_ATTACK_ROLL_DEFENSE_BYPASS_SENSES: readonly [
  "blindsight",
  "truesight",
];
export type PerceptionGatedAttackRollDefenseBypassSense =
  (typeof PERCEPTION_GATED_ATTACK_ROLL_DEFENSE_BYPASS_SENSES)[number];
export declare const DUPLICATE_HIT_INTERCEPTION_UNAFFECTED_SENSES: readonly [
  "blindsight",
  "truesight",
];
export type DuplicateHitInterceptionUnaffectedSense =
  (typeof DUPLICATE_HIT_INTERCEPTION_UNAFFECTED_SENSES)[number];
export declare const DUPLICATE_HIT_INTERCEPTION_UNAFFECTED_BY: readonly [
  "blinded",
  "blindsight",
  "truesight",
];
export declare const DUPLICATE_HIT_INTERCEPTION_DUPLICATE_COUNTS: readonly [
  1,
  2,
  3,
];
export type DuplicateHitInterceptionDuplicateCount =
  (typeof DUPLICATE_HIT_INTERCEPTION_DUPLICATE_COUNTS)[number];
export declare const DUPLICATE_HIT_INTERCEPTION_INITIAL_DUPLICATES = 3;
export declare const DUPLICATE_HIT_INTERCEPTION_DIE_SIZE = 6;
export declare const DUPLICATE_HIT_INTERCEPTION_SUCCESS_AT_LEAST = 3;
export declare const DUPLICATE_HIT_INTERCEPTION_ROLL_HOLE_KEY_PREFIX =
  "battle:duplicate-hit-interception:roll:";
export declare const CHAINED_DAMAGE_TYPE_ATTACK_DAMAGE_TYPES: readonly [
  "acid",
  "cold",
  "fire",
  "lightning",
  "poison",
  "thunder",
];
export declare const CHAINED_SPELL_ATTACK_LEAP_RANGE_FEET: number &
  import("effect/Brand").Brand<"MovementFeet">;
export declare const CHAINED_SPELL_ATTACK_CONTINUATION_LIMIT_KINDS: readonly [
  "max_leaps_from_slot_level",
  "exclude_already_targeted_in_same_cast",
];
export declare const STAGED_CONDITION_DAMAGE_REPEAT_SAVE_HOLE_KEY_PREFIX =
  "battle:staged-condition-repeat-save:damage:";
/** Authored Surface facts that identify the granted-area Save-damage profile. */
export declare const GRANTED_AREA_SAVE_DAMAGE_SPELL_LEVEL = 2;
export declare const GRANTED_AREA_SAVE_DAMAGE_AUTHORED_FACTS: {
  readonly level: 2;
  readonly castingTimeKind: "bonus_action";
  readonly rangeKind: "touch";
  readonly duration: {
    readonly kind: "concentration";
    readonly unit: "minute";
    readonly amount: 1;
  };
  readonly attachment: {
    readonly mode: "one";
    readonly disposition: "willing";
    readonly targetKinds: readonly ["creature"];
  };
  readonly operationCount: 1;
  readonly operation: {
    readonly triggerKind: "on_attached_spends_action";
    readonly costKind: "standard_action";
    readonly action: "magic";
    readonly effectKind: "save_gate";
    readonly ability: "dex";
    readonly dcKind: "caster_spell_save_dc";
    readonly areaOriginKind: "on_attached_creature";
    readonly areaShapeKind: "cone";
    readonly successKind: "half_damage";
    readonly failureKind: "damage";
  };
  readonly damage: {
    readonly kind: "linear_per_level";
    readonly axis: "slot";
    readonly baseDice: 3;
    readonly perSlotDice: 1;
    readonly startingAtLevel: 2;
  };
};
export declare const GRANTED_AREA_SAVE_DAMAGE_CONE_LENGTH_FEET = 15;
export declare const GRANTED_AREA_SAVE_DAMAGE_DIE_SIZE = 6;
export declare const GRANTED_AREA_SAVE_DAMAGE_TYPE_CHOICES: readonly [
  "acid",
  "cold",
  "fire",
  "lightning",
  "poison",
];
export declare const GRANTED_AREA_SAVE_DAMAGE_EXECUTION_FACTS: {
  readonly actionCost: "bonusAction";
  readonly ability: "dex";
  readonly targeting: {
    readonly kind: "targetList";
    readonly minTargets: 1;
    readonly maxTargets: 1;
  };
  readonly activeEffectKind: "grantedAreaSaveDamageAction";
  readonly expirationKind: "concentration";
};
/** Authored Surface facts that identify the staged Save-condition profile. */
export declare const STAGED_SAVE_CONDITION_AUTHORED_FACTS: {
  readonly level: 1;
  readonly castingTimeKind: "action";
  readonly range: {
    readonly kind: "point";
    readonly feet: 60;
  };
  readonly duration: {
    readonly kind: "concentration";
    readonly unit: "minute";
    readonly amount: 1;
    readonly earlyEndKind: "target_takes_damage";
  };
  readonly phase: {
    readonly kind: "save_gate";
    readonly ability: "wis";
    readonly dcKind: "caster_spell_save_dc";
    readonly areaOriginKind: "point_within_range";
    readonly areaShapeKind: "sphere";
    readonly radiusFeet: 5;
    readonly successKind: "none";
    readonly failureKind: "composite";
    readonly failureEffects: {
      readonly condition: {
        readonly kind: "apply_condition";
        readonly condition: "incapacitated";
      };
      readonly escape: {
        readonly kind: "target_effect_escape_action";
        readonly actor: "another_creature";
        readonly cost: "action";
        readonly method: "shake_awake";
        readonly outcome: "end_current_effect";
      };
    };
    readonly repeat: {
      readonly cadence: "end_of_target_turn";
      readonly onSuccess: "ends_on_target";
      readonly onFailAgain: {
        readonly kind: "apply_condition";
        readonly condition: "unconscious";
      };
    };
  };
  readonly automaticSuccessPredicates: {
    readonly kind: "any";
    readonly predicates: readonly [
      {
        readonly kind: "does_not_sleep";
      },
      {
        readonly kind: "has_condition_immunity";
        readonly condition: "exhaustion";
      },
    ];
  };
};
export declare const STAGED_SAVE_CONDITION_FAILURE_ROLES: readonly [
  "incapacitated",
  "escape",
];
export declare const STAGED_SAVE_CONDITION_EXECUTION_FACTS: {
  readonly ability: "wis";
  readonly targeting: {
    readonly kind: "pointOriginSphere";
    readonly radiusFeet: number & import("effect/Brand").Brand<"MovementFeet">;
  };
  readonly automaticSuccessPredicates: readonly [
    {
      readonly kind: "doesNotSleep";
    },
    {
      readonly kind: "conditionImmunity";
      readonly condition: "exhaustion";
    },
  ];
  readonly escapeAction: {
    readonly kind: "endCurrentEffect";
    readonly actor: "anotherCreature";
    readonly cost: "action";
    readonly method: "shakeAwake";
  };
};
/** Authored Surface facts that identify the repeated Save-condition profile. */
export declare const SAVE_GATED_CONDITION_WITH_REPEAT_SPELL_LEVEL = 1;
export declare const SAVE_GATED_CONDITION_WITH_REPEAT_AUTHORED_FACTS: {
  readonly level: 1;
  readonly castingTimeKind: "action";
  readonly range: {
    readonly kind: "point";
    readonly feet: 30;
  };
  readonly duration: {
    readonly kind: "concentration";
    readonly unit: "minute";
    readonly amount: 1;
  };
  readonly phase: {
    readonly kind: "save_gate";
    readonly ability: "wis";
    readonly dcKind: "caster_spell_save_dc";
    readonly successKind: "none";
    readonly failureKind: "composite";
    readonly failureEffects: {
      readonly prone: {
        readonly kind: "apply_condition";
        readonly condition: "prone";
      };
      readonly incapacitated: {
        readonly kind: "apply_condition";
        readonly condition: "incapacitated";
      };
      readonly suppressProne: {
        readonly kind: "suppress_condition_self_end";
        readonly condition: "prone";
      };
    };
    readonly repeats: {
      readonly endOfTurn: {
        readonly cadence: "end_of_target_turn";
        readonly onSuccess: "ends_on_target";
      };
      readonly onDamage: {
        readonly cadence: "on_target_takes_damage";
        readonly rollMode: "advantage";
        readonly onSuccess: "ends_on_target";
      };
    };
  };
  readonly targeting: {
    readonly mode: "choose_up_to";
    readonly count: {
      readonly kind: "linear";
      readonly base: 1;
      readonly baseLevel: 1;
      readonly perSlotAboveBase: 1;
    };
    readonly targetKinds: readonly ["creature"];
  };
};
export declare const SAVE_GATED_CONDITION_WITH_REPEAT_FAILURE_ROLES: readonly [
  "prone",
  "incapacitated",
  "suppressProne",
];
export declare const SAVE_GATED_CONDITION_WITH_REPEAT_REPEAT_ROLES: readonly [
  "endOfTurn",
  "onDamage",
];
export declare const SAVE_GATED_CONDITION_WITH_REPEAT_EXECUTION_FACTS: {
  readonly actionCost: "magicAction";
  readonly ability: "wis";
  readonly targeting: {
    readonly kind: "targetList";
    readonly minTargets: 1;
  };
};
export declare const SAVE_GATED_TURN_CONSTRAINT_SPEED_RATIO: {
  readonly numerator: 1;
  readonly denominator: 2;
};
export declare const SAVE_GATED_TURN_CONSTRAINT_ARMOR_CLASS_DELTA = -2;
/** equipment.md, "Strength": the armor "reduces the wearer's speed by 10 feet". */
export declare const HEAVY_ARMOR_STRENGTH_SPEED_REDUCTION_FEET = 10;
/** equipment.md, "Slow": "you can reduce its Speed by 10 feet". */
export declare const WEAPON_MASTERY_SPEED_REDUCTION_FEET = 10;
/** A Speed that is halved. */
export declare const SPEED_HALVED_RATIO: {
  readonly numerator: 1;
  readonly denominator: 2;
};
export declare const SAVE_GATED_TURN_CONSTRAINT_DEX_SAVE_DELTA = -2;
export declare const SaveGatedTurnConstraintMaxAttacksSchema: Schema.brand<
  Schema.Literal<1>,
  "PositiveInteger"
>;
export declare const SAVE_GATED_TURN_CONSTRAINT_MAX_ATTACKS: 1 &
  import("effect/Brand").Brand<"PositiveInteger">;
export declare const SAVE_GATED_TURN_CONSTRAINT_SOMATIC_FAILURE_PERCENT = 25;
export declare const OPEN_HAND_TECHNIQUE_DECISION_CHOICES: readonly [
  "denyOpportunityAttacks",
  "pushAwayOnFailedSave",
  "applyConditionOnFailedSave",
  "decline",
];
export type OpenHandTechniqueDecisionChoice =
  (typeof OPEN_HAND_TECHNIQUE_DECISION_CHOICES)[number];
export declare const TACTICAL_MASTER_REPLACEMENT_DECISION_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const TACTICAL_MASTER_REPLACEMENT_DECISION_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const BRUTAL_STRIKE_DECISION_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const BRUTAL_STRIKE_DECISION_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const CUNNING_STRIKE_OPTION_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const CUNNING_STRIKE_OPTION_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const CUNNING_STRIKE_SAVE_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const CUNNING_STRIKE_SAVE_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const CUNNING_STRIKE_MOVEMENT_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const CUNNING_STRIKE_MOVEMENT_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const CUNNING_STRIKE_TOOL_POSSESSION_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const CUNNING_STRIKE_TOOL_POSSESSION_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const CUNNING_STRIKE_END_TURN_COVER_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const CUNNING_STRIKE_END_TURN_COVER_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const DIRECT_CONDITION_REMOVAL_CONDITIONS: readonly [
  "blinded",
  "deafened",
  "paralyzed",
  "poisoned",
];
export declare const MARKED_TARGET_FINDING_SKILLS: readonly [
  "perception",
  "survival",
];
export declare const TEMPORARY_ABILITY_CHECK_ROLL_MODE_DURATION_TICKS: import("@dnd/shared/elapsed-time").ElapsedTimeTicks;
export declare const TEMPORARY_ABILITY_CHECK_ROLL_MODE_SKILL: "intimidation";
export declare const TEMPORARY_ABILITY_CHECK_ROLL_MODE_MAX_ACTIVE_EFFECTS = 3;
export declare const MINOR_WONDER_ACTIVE_ONE_MINUTE_EFFECT_COUNT_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const MINOR_WONDER_ACTIVE_ONE_MINUTE_EFFECT_COUNT_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const MINOR_WONDER_BOOMING_VOICE_INFLUENCE_ABILITY_CHECK_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const MINOR_WONDER_BOOMING_VOICE_INFLUENCE_ABILITY_CHECK_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const LINKED_DEFENSE_DAMAGE_SHARE_ARMOR_CLASS_BONUS = 1;
export declare const LINKED_DEFENSE_DAMAGE_SHARE_SAVING_THROW_BONUS = 1;
export declare const LINKED_DEFENSE_DAMAGE_SHARE_CAST_RANGE_FEET: number &
  import("effect/Brand").Brand<"MovementFeet">;
export declare const LINKED_DEFENSE_DAMAGE_SHARE_CONNECTION_RANGE_FEET: number &
  import("effect/Brand").Brand<"MovementFeet">;
export declare const LINKED_DEFENSE_DAMAGE_SHARE_SEPARATION_FACTS_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const LINKED_DEFENSE_DAMAGE_SHARE_SEPARATION_FACTS_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const CHARACTER_LEVEL_SCALED_SPELL_ATTACK_COUNT_TIERS: readonly [
  {
    readonly atLevel: 5;
    readonly value: 2;
  },
  {
    readonly atLevel: 11;
    readonly value: 3;
  },
  {
    readonly atLevel: 17;
    readonly value: 4;
  },
];
export declare const CHARACTER_LEVEL_SCALED_SPELL_ATTACK_COUNTS: readonly [
  1,
  ...(2 | 3 | 4)[],
];
export type MultiBeamSpellAttackBeamCount =
  (typeof CHARACTER_LEVEL_SCALED_SPELL_ATTACK_COUNTS)[number];
export declare function multiBeamSpellAttackBeamCount(
  value: number,
): MultiBeamSpellAttackBeamCount | null;
export declare const SLOT_LEVEL_SCALED_SPELL_ATTACK_COUNTS: readonly [
  3,
  4,
  5,
  6,
  7,
  8,
  9,
  10,
];
export declare const SLOT_LEVEL_SCALED_SPELL_ATTACK_BASE_SLOT_LEVEL = 2;
export declare const SLOT_LEVEL_SCALED_SPELL_ATTACK_COUNT_PER_SLOT = 1;
export type MultiRaySpellAttackRayCount =
  (typeof SLOT_LEVEL_SCALED_SPELL_ATTACK_COUNTS)[number];
export declare function multiRaySpellAttackRayCount(
  value: number,
): MultiRaySpellAttackRayCount | null;
export declare const ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DECISION_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DECISION_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_TARGET_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_TARGET_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SAVE_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SAVE_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_TYPE_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_TYPE_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_DAMAGE_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const WEAPON_MASTERY_CLEAVE_DECISION_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const WEAPON_MASTERY_CLEAVE_DECISION_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const WEAPON_MASTERY_CLEAVE_TARGET_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const WEAPON_MASTERY_CLEAVE_TARGET_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const WEAPON_MASTERY_CLEAVE_ATTACK_ROLL_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const WEAPON_MASTERY_CLEAVE_DAMAGE_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const WEAPON_MASTERY_CLEAVE_DAMAGE_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const WEAPON_MASTERY_CLEAVE_DAMAGE_DISPOSITION_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const WEAPON_MASTERY_CLEAVE_DAMAGE_DISPOSITION_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const HUNTERS_PREY_HORDE_BREAKER_DECISION_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const HUNTERS_PREY_HORDE_BREAKER_TARGET_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const HUNTERS_PREY_HORDE_BREAKER_TARGET_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const HUNTERS_PREY_HORDE_BREAKER_TACTICAL_MASTER_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const HUNTERS_PREY_HORDE_BREAKER_TACTICAL_MASTER_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const HUNTERS_PREY_HORDE_BREAKER_ATTACK_ROLL_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const HUNTERS_PREY_HORDE_BREAKER_DAMAGE_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const HUNTERS_PREY_HORDE_BREAKER_DAMAGE_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
export declare const HUNTERS_PREY_HORDE_BREAKER_DAMAGE_DISPOSITION_HOLE_ID: import("@dnd/shared-algebras/runtime-hole-algebra").HoleId;
export declare const HUNTERS_PREY_HORDE_BREAKER_DAMAGE_DISPOSITION_HOLE_INSTANCE: import("@dnd/shared-algebras/runtime-hole-algebra").HoleInstanceKey;
