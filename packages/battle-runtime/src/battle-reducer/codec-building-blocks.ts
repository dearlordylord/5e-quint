import {
  AdmittedThrownWeaponDeliverySchema,
  weaponDeliveryBelongsToWeapon,
} from "../weapon-attack-delivery.ts";
import {
  AdmittedVersatileMeleeDamageSchema,
  meleeGripDamageBelongsToWeapon,
} from "../weapon-melee-grip-damage.ts";
import {
  StatBlockLeveledSpellAccessSchema,
  StatBlockLeveledSpellInvocationResourceSchema,
} from "../procedure-execution/spell-invocation-codecs.ts";
import {
  ElapsedTimeTicksSchema,
  TIME_SPAN_UNITS,
} from "@dnd/shared/elapsed-time";
import { semanticRefinement } from "@dnd/shared/semantic-refinement";
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-DAMAGE-PROCEDURE-001
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACK_PROCEDURE
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.attack-procedure
import {
  ABILITIES,
  AmmunitionKindSchema,
  CREATURE_TYPES,
} from "@dnd/shared/game-facts";
import {
  CONDITIONS as ALL_CONDITIONS,
  AbilityModifier,
  AttackBonus,
  DamageAmount,
  DamageDieSizeSchema,
  DifficultyClass,
  MovementDeltaFeet,
  MovementFeet,
  ResourceCount,
  SpellSlotLevel,
  SpellSlotPool,
} from "@dnd/shared/types";
import {
  AbilitySchema,
  DamageTypeSchema,
  DcSourceSchema,
  DiceExprSchema,
  ReanimatedRemainsSchema,
  SizeSchema,
  StatBlockProcedureOrdinalSchema,
} from "@dnd/surface/surface/schema";
import { STAT_BLOCK_ATTACHED_SOURCE_ATTACK_LIMITS } from "@dnd/surface/surface/stat-block-types";
import { SKILLS as SURFACE_SKILLS } from "@dnd/surface/surface/types";
import { Schema } from "effect";
import { HIT_POINT_MAXIMUM_DECREASE_FLOORS } from "../procedure-execution/spell-execution-vocabulary.ts";
import {
  BattleAttackProcedureExecutionRef,
  BattleObjectId,
  BattleProcedureExecutionRef,
  BattleResourcePoolExecutionRef,
  BattleStatBlockProcedureExecutionRef,
  CombatantId,
} from "../identity.ts";
import {
  STAT_BLOCK_ATTACK_ADVANTAGE_CIRCUMSTANCES,
  STAT_BLOCK_ATTACK_FORCED_MOVEMENT_DIRECTIONS,
  STAT_BLOCK_ATTACK_FORCED_MOVEMENT_DISTANCES,
  STAT_BLOCK_ATTACK_GRAPPLE_CONDITIONS,
  STAT_BLOCK_ATTACK_TIMED_CONDITION_EXPIRATIONS,
  STAT_BLOCK_ATTACK_TIMED_CONDITIONS,
  STAT_BLOCK_ATTACK_ROLL_ADVANTAGE_PREDICATES,
  type SupportedAttackActionOption,
} from "../battle-action-options.ts";
import { StatBlockAttackDamageComponentRef } from "../stat-block-attack-damage-selection.ts";
import { selectedStatBlockAttackDamageHasCanonicalComponentRefs } from "../statblock-attack-damage-support.ts";
import { ammunitionMagicBelongsToWeapon } from "../ammunition-stock.ts";
import {
  WeaponBonusTemplateMagicSchema,
  WeaponExecutionFactsSchema,
  CharacterWeaponAttackExecutionWeaponSchema,
} from "../character-weapon-execution-schema.ts";
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-acid-arrow-attack-timing
import {
  BATTLE_D20_ROLL_MODIFIER_DIE_SIZES,
  CHARACTER_LEVEL_SCALED_SPELL_ATTACK_COUNTS,
  SLOT_LEVEL_SCALED_SPELL_ATTACK_COUNTS,
  SPELL_CONDITION_ABILITY_CHECK_ACTORS,
  SPELL_CONDITION_ABILITY_CHECK_SUCCESS_ENDS,
} from "./domain-constants.ts";

export {
  AbilityModifier,
  AbilitySchema,
  AttackBonus,
  DamageAmount,
  DamageDieSizeSchema,
  DamageTypeSchema,
  DcSourceSchema,
  DiceExprSchema,
  DifficultyClass,
  MovementDeltaFeet,
  MovementFeet,
  SizeSchema,
  SpellSlotLevel,
};

export const BATTLE_SURFACE_SKILLS = SURFACE_SKILLS;
export const BATTLE_SURFACE_ABILITIES = ABILITIES;

export const PositiveIntegerSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
  Schema.brand("PositiveInteger"),
);

/** The creatures a summoning spell lets its caster choose from. */
export const SpellCreatureSummoningFormsSchema = Schema.NonEmptyArray(
  Schema.Struct({
    formOrdinal: PositiveIntegerSchema,
    optionId: Schema.optionalKey(Schema.String),
    creatureType: Schema.Literals(CREATURE_TYPES),
    size: SizeSchema,
  }),
);

/** What a reanimating spell makes of each kind of remains. */
export const SPELL_REANIMATION_FORM_FIELDS = {
  formOrdinal: PositiveIntegerSchema,
  remains: ReanimatedRemainsSchema,
};

/** The die that takes a creature to the Ethereal Plane as its turn ends. */
export const TurnEndEtherealPhaseRollSchema = Schema.Struct({
  expr: DiceExprSchema,
  phasesOnAtLeast: PositiveIntegerSchema,
});

/** A roll modifier effect's number or dice, and whether it adds or subtracts. */
export const BattleD20RollModifierDeltaSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("fixedNumber"),
    amount: Schema.Finite,
    sign: Schema.Literals(["+", "-"]),
  }),
  Schema.Struct({
    dice: Schema.Finite,
    dieSize: Schema.Literals(BATTLE_D20_ROLL_MODIFIER_DIE_SIZES),
    sign: Schema.Literals(["+", "-"]),
  }),
]);

export const SpellDamageSchema = Schema.Struct({
  expr: DiceExprSchema,
  damageType: DamageTypeSchema,
});

export const PointOriginWallTargetingSchema = Schema.Struct({
  kind: Schema.Literal("pointOriginWall"),
  maxLengthFeet: MovementFeet,
  maxRingDiameterFeet: MovementFeet,
  maxHeightFeet: MovementFeet,
  thicknessFeet: MovementFeet,
  opaque: Schema.Literal(true),
  damagingSideReachFeet: MovementFeet,
});

export const PointOriginDeflectingWallTargetingSchema = Schema.Struct({
  kind: Schema.Literal("pointOriginDeflectingWall"),
  maxLengthFeet: MovementFeet,
  maxHeightFeet: MovementFeet,
  thicknessFeet: MovementFeet,
  deflectsOrdinaryProjectiles: Schema.Literal(true),
  stopsGasesAndGaseousCreatures: Schema.Literal(true),
  stopsFlyersUpToSize: Schema.Literal("small"),
});

export const BattleConditionSchema = Schema.Literals(ALL_CONDITIONS);

export const BattleAudibleBoomSchema = Schema.Struct({
  sound: Schema.Literal("thunderous boom"),
  audibleRadiusFeet: MovementFeet,
});

export const DimIlluminationEmissionSchema = Schema.Struct({
  kind: Schema.Literal("dim"),
  radiusFeet: MovementFeet,
});

export const IlluminationEmissionSchema = Schema.Union([
  DimIlluminationEmissionSchema,
  Schema.Struct({
    kind: Schema.Literal("bright"),
    radiusFeet: MovementFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("brightAndDim"),
    brightRadiusFeet: MovementFeet,
    dimAdditionalFeet: MovementFeet,
    sunlight: Schema.optionalKey(Schema.Literal(true)),
  }),
]);

export const EmitterOpaqueCoverInteractionSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("blocksEmission") }),
  Schema.Struct({ kind: Schema.Literal("doesNotBlockEmission") }),
]);

export const DimIlluminationEmissionFactsSchema = Schema.Struct({
  emission: DimIlluminationEmissionSchema,
  opaqueCoverInteraction: EmitterOpaqueCoverInteractionSchema,
});

export const BrightAndDimIlluminationEmissionFactsSchema = Schema.Struct({
  emission: Schema.Struct({
    kind: Schema.Literal("brightAndDim"),
    brightRadiusFeet: MovementFeet,
    dimAdditionalFeet: MovementFeet,
  }),
  opaqueCoverInteraction: EmitterOpaqueCoverInteractionSchema,
});

export const BrightIlluminationEmissionFactsSchema = Schema.Struct({
  emission: Schema.Struct({
    kind: Schema.Literal("bright"),
    radiusFeet: MovementFeet,
  }),
  opaqueCoverInteraction: EmitterOpaqueCoverInteractionSchema,
});

export const BrightRadiusIlluminationEmissionFactsSchema = Schema.Union([
  BrightIlluminationEmissionFactsSchema,
  BrightAndDimIlluminationEmissionFactsSchema,
]);

export const SpellPostSaveAreaEffectSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("areaObjectIgnition"),
  }),
  Schema.Struct({
    kind: Schema.Literal("areaDifficultTerrain"),
    until: Schema.Literal("endOfCasterNextTurn"),
  }),
  Schema.Struct({
    kind: Schema.Literal("areaObjectDamage"),
  }),
  Schema.Struct({
    kind: Schema.Literal("selfOriginCubePush"),
    creaturePush: Schema.Struct({
      distanceFeet: MovementFeet,
      originDirection: Schema.Literal("away_from_caster"),
    }),
    unsecuredObjectPush: Schema.Struct({
      distanceFeet: MovementFeet,
      originDirection: Schema.Literal("away_from_caster"),
      objectLocation: Schema.Literal("entirely_within_area"),
    }),
    audibleBoom: BattleAudibleBoomSchema,
  }),
]);

export const SpellSavingThrowRollModeRuleSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("hostileTarget"),
    mode: Schema.Literal("advantage"),
  }),
  Schema.Struct({
    kind: Schema.Literal("creatureType"),
    creatureType: Schema.Literals(CREATURE_TYPES),
    mode: Schema.Literals(["disadvantage", "automaticFailure"]),
  }),
]);

const HitPointMaximumDecreaseSchema = Schema.Struct({
  amount: Schema.Literal("damageTaken"),
  floor: Schema.Literals(HIT_POINT_MAXIMUM_DECREASE_FLOORS),
});

export const SpellFailedSavePostDamageRiderSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("hitPointMaximumDecrease"),
    ...HitPointMaximumDecreaseSchema.fields,
  }),
  Schema.Struct({
    kind: Schema.Literal("nextAttackRollByTarget"),
    mode: Schema.Literal("disadvantage"),
    expiresAt: Schema.Literal("endOfTargetNextTurn"),
  }),
  Schema.Struct({
    kind: Schema.Literal("attackAndAbilityCheckRollModeEndTurnSave"),
    mode: Schema.Literal("disadvantage"),
    durationTicks: ElapsedTimeTicksSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("forcedReactionMovement"),
    direction: Schema.Literal("awayFromCaster"),
    route: Schema.Literal("safest"),
    distance: Schema.Literal("asFarAsPossible"),
    cost: Schema.Literal("targetReactionIfAvailable"),
  }),
  Schema.Struct({
    kind: Schema.Literal("targetTurnEndDamage"),
    damage: Schema.Struct({
      expr: DiceExprSchema,
      damageType: DamageTypeSchema,
    }),
  }),
]);

export const SpellPostDamageRiderSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("speedDelta"),
    deltaFeet: MovementDeltaFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("condition"),
    condition: BattleConditionSchema,
    expiresAt: Schema.Literal("endOfCasterNextTurn"),
  }),
  Schema.Struct({
    kind: Schema.Literal("opportunityAttackDenied"),
    expiresAt: Schema.Literal("startOfTargetNextTurn"),
  }),
  Schema.Struct({
    kind: Schema.Literal("nextAttackRollAgainstTarget"),
    mode: Schema.Literal("advantage"),
    expiresAt: Schema.Literal("endOfCasterNextTurn"),
  }),
  Schema.Struct({
    kind: Schema.Literal("hitPointRegainPrevented"),
    expiresAt: Schema.Literal("endOfCasterNextTurn"),
  }),
  Schema.Struct({
    kind: Schema.Literal("invisibleBenefitDenied"),
    expiresAt: Schema.Literal("endOfCasterNextTurn"),
  }),
  Schema.Struct({
    kind: Schema.Literal("lightEmission"),
    emission: Schema.Struct({
      kind: Schema.Literal("dim"),
      radiusFeet: MovementFeet,
    }),
    expiresAt: Schema.Literal("endOfCasterNextTurn"),
  }),
]);

const AttackDamageAbilityModifierChoiceFields = {
  procedureRefs: Schema.NonEmptyArray(BattleProcedureExecutionRef),
  appliedDamageAbilityModifier: AbilityModifier,
  declinedDamageAbilityModifier: AbilityModifier,
} as const;

const AttackDamageAbilityModifierChoiceSchema = Schema.Struct({
  ...AttackDamageAbilityModifierChoiceFields,
  unitIds: Schema.optionalKey(Schema.Never),
});

const MechanicalAttackDamageAbilityModifierChoiceSchema = Schema.Struct(
  AttackDamageAbilityModifierChoiceFields,
);

const WeaponAttackAdmissionFields = {
  weaponDelivery: Schema.optionalKey(AdmittedThrownWeaponDeliverySchema),
  meleeGripDamage: Schema.optionalKey(AdmittedVersatileMeleeDamageSchema),
  ammunitionMagic: Schema.optionalKey(WeaponBonusTemplateMagicSchema),
};
const WeaponAttackAdmissionFilter = Schema.makeFilter(
  (
    attack: Parameters<typeof meleeGripDamageBelongsToWeapon>[0] &
      Parameters<typeof weaponDeliveryBelongsToWeapon>[0] &
      Parameters<typeof ammunitionMagicBelongsToWeapon>[0],
  ) =>
    meleeGripDamageBelongsToWeapon(attack) &&
    weaponDeliveryBelongsToWeapon(attack) &&
    ammunitionMagicBelongsToWeapon(attack),
  {
    ...semanticRefinement("weaponAttackEvidenceOwnershipCorrelation"),
    message:
      "Weapon grip, delivery and ammunition evidence must belong to this weapon.",
  },
);

export const CharacterWeaponAttackActionOptionSchema = Schema.Struct({
  kind: Schema.Literal("weapon"),
  weapon: CharacterWeaponAttackExecutionWeaponSchema,
  weaponObjectId: BattleObjectId,
  ...WeaponAttackAdmissionFields,
  ability: AbilitySchema,
  abilityModifier: AbilityModifier,
  attackBonus: Schema.optionalKey(AttackBonus),
  damageAbilityModifier: Schema.optionalKey(AbilityModifier),
  attackDamageAbilityModifierChoice: Schema.optionalKey(
    AttackDamageAbilityModifierChoiceSchema,
  ),
  damageBonus: Schema.optionalKey(Schema.Finite),
  damageTypeChoices: Schema.optionalKey(
    Schema.TupleWithRest(Schema.Tuple([DamageTypeSchema, DamageTypeSchema]), [
      DamageTypeSchema,
    ]),
  ),
  alternateAbilityChoices: Schema.optionalKey(
    Schema.NonEmptyArray(
      Schema.Struct({
        ability: AbilitySchema,
        abilityModifier: AbilityModifier,
        attackBonus: AttackBonus,
        damageAbilityModifier: AbilityModifier,
        attackDamageAbilityModifierChoice: Schema.optionalKey(
          AttackDamageAbilityModifierChoiceSchema,
        ),
      }),
    ),
  ),
}).pipe(Schema.check(WeaponAttackAdmissionFilter));

export const BoundCharacterWeaponAttackActionOptionSchema =
  CharacterWeaponAttackActionOptionSchema.pipe(
    Schema.fieldsAssign({ procedureRef: BattleAttackProcedureExecutionRef }),
  );

const SelectedStatBlockAttackDamageComponentSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("fixed"),
    componentRef: StatBlockAttackDamageComponentRef,
    amount: Schema.Finite,
    damageType: DamageTypeSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("rolled"),
    componentRef: StatBlockAttackDamageComponentRef,
    expr: DiceExprSchema,
    damageType: DamageTypeSchema,
  }),
]);

const StatBlockAttackAlternativeDamageConditionSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("sourceIsBloodied") }),
  Schema.Struct({ kind: Schema.Literal("targetIsBloodied") }),
  Schema.Struct({ kind: Schema.Literal("targetIsGrappledBySource") }),
  Schema.Struct({
    kind: Schema.Literal("sourceMovedStraightTowardTarget"),
    minimumMovementFeet: MovementFeet,
  }),
]);

const SelectedStatBlockAttackDamageSchema = Schema.Struct({
  baseComponents: Schema.NonEmptyArray(
    SelectedStatBlockAttackDamageComponentSchema,
  ),
  advantageBonus: Schema.optionalKey(
    SelectedStatBlockAttackDamageComponentSchema,
  ),
  straightMovementBonus: Schema.optionalKey(
    SelectedStatBlockAttackDamageComponentSchema,
  ),
  alternative: Schema.optionalKey(
    Schema.Struct({
      when: StatBlockAttackAlternativeDamageConditionSchema,
      component: SelectedStatBlockAttackDamageComponentSchema,
    }),
  ),
})
  .pipe(
    Schema.check(
      Schema.makeFilter(
        selectedStatBlockAttackDamageHasCanonicalComponentRefs,
        {
          ...semanticRefinement("statBlockDamageComponentRoleCorrelation"),
          message:
            "Selected Stat Block damage component refs must form the canonical role bijection.",
        },
      ),
    ),
    Schema.brand("SelectedStatBlockAttackDamage"),
  )
  .annotate({ identifier: "SelectedStatBlockAttackDamage" });

/** The push a hit of the cast cantrip offers (Repelling Blast). */
export const CantripHitPushSchema = Schema.Struct({
  largestTargetSize: SizeSchema,
  upToFeet: PositiveIntegerSchema,
});

const StatBlockAttackHitTargetSizePredicateSchema = Schema.Struct({
  kind: Schema.Literal("targetCreatureSizeAtMost"),
  maxCreatureSize: SizeSchema,
});

const StatBlockAttackHitTargetSizeConditionRiderSchema = Schema.Struct({
  condition: Schema.Literal("prone"),
  targetSizePredicate: StatBlockAttackHitTargetSizePredicateSchema,
});

const StatBlockAttackStraightMovementRiderSchema = Schema.Struct({
  minimumMovementFeet: MovementFeet,
  targetSizePredicate: StatBlockAttackHitTargetSizePredicateSchema,
  condition: Schema.Literal("prone"),
  grantedAttackProcedureOrdinal: Schema.optionalKey(
    StatBlockProcedureOrdinalSchema,
  ),
});

const StatBlockAttackGrappleRiderSchema = Schema.Struct({
  escapeDc: DifficultyClass,
  reachFeet: MovementFeet,
  targetSizePredicate: Schema.optionalKey(
    StatBlockAttackHitTargetSizePredicateSchema,
  ),
  creatureLimit: PositiveIntegerSchema,
  conditionWhileGrappled: Schema.optionalKey(
    Schema.Literals(STAT_BLOCK_ATTACK_GRAPPLE_CONDITIONS),
  ),
  barredProcedureOrdinal: Schema.optionalKey(StatBlockProcedureOrdinalSchema),
  escapeCheckRollMode: Schema.optionalKey(Schema.Literal("disadvantage")),
  preventsTeleportation: Schema.optionalKey(Schema.Literal(true)),
  smothering: Schema.optionalKey(
    Schema.Struct({
      condition: Schema.Literal("blinded"),
      turnStartDamage: Schema.Struct({
        expr: DiceExprSchema,
        damageType: DamageTypeSchema,
      }),
    }),
  ),
});

const StatBlockAttackTimedConditionRiderSchema = Schema.Union([
  Schema.Struct({
    condition: Schema.Literals(STAT_BLOCK_ATTACK_TIMED_CONDITIONS),
    expiresAt: Schema.Literals(STAT_BLOCK_ATTACK_TIMED_CONDITION_EXPIRATIONS),
    preventsHitPointRegain: Schema.optionalKey(Schema.Literal(true)),
  }),
  Schema.Struct({
    condition: Schema.Literal("poisoned"),
    expiresAt: Schema.Literal("after_battle"),
    laterSave: Schema.Struct({
      ability: AbilitySchema,
      dc: DifficultyClass,
      comes: Schema.Union([
        Schema.Struct({ kind: Schema.Literal("afterEachLongRest") }),
        Schema.Struct({
          kind: Schema.Literal("every"),
          amount: PositiveIntegerSchema,
          unit: Schema.Literals(TIME_SPAN_UNITS),
        }),
      ]),
      failureHitPointMaximumDecrease: DiceExprSchema,
    }),
  }),
]);

export const StatBlockAttackForcedMovementRiderSchema = Schema.Struct({
  direction: Schema.Literals(STAT_BLOCK_ATTACK_FORCED_MOVEMENT_DIRECTIONS),
  distance: Schema.Struct({
    kind: Schema.Literals(STAT_BLOCK_ATTACK_FORCED_MOVEMENT_DISTANCES),
    feet: MovementFeet,
  }),
  targetSizePredicate: Schema.optionalKey(
    StatBlockAttackHitTargetSizePredicateSchema,
  ),
});

const StatBlockAttackNextAttackRollRiderSchema = Schema.Union([
  Schema.Struct({
    mode: Schema.Literal("disadvantage"),
    rolls: Schema.Literal("byTarget"),
    expiresAt: Schema.Literal("target_next_turn_end"),
  }),
  Schema.Struct({
    mode: Schema.Literal("advantage"),
    rolls: Schema.Literal("againstTarget"),
    expiresAt: Schema.Literal("source_next_turn_start"),
  }),
  Schema.Struct({
    mode: Schema.Literal("advantage"),
    rolls: Schema.Literal("byAttacker"),
    expiresAt: Schema.Literal("current_turn_end"),
  }),
]);

const StatBlockAttackBurningRiderSchema = Schema.Struct({
  creaturesAreUnaffected: Schema.optionalKey(Schema.Literal(true)),
  flammableObjects: Schema.Literals(["any", "not_worn_or_carried"]),
});

const StatBlockAttackAttachRiderSchema = Schema.Struct({
  sourceAttacks: Schema.Literals(STAT_BLOCK_ATTACHED_SOURCE_ATTACK_LIMITS),
  targetSizePredicate: Schema.optionalKey(
    StatBlockAttackHitTargetSizePredicateSchema,
  ),
  targetCondition: Schema.optionalKey(Schema.Literal("blinded")),
  turnStartDamage: Schema.optionalKey(
    Schema.Struct({ expr: DiceExprSchema, damageType: DamageTypeSchema }),
  ),
  halvesDamageAndTargetTakesTheSame: Schema.optionalKey(Schema.Literal(true)),
  sourceMovesOnlyWithTarget: Schema.optionalKey(Schema.Literal(true)),
  covering: Schema.optionalKey(
    Schema.Struct({
      targetSizePredicate: StatBlockAttackHitTargetSizePredicateSchema,
      condition: Schema.Literal("blinded"),
    }),
  ),
  detach: Schema.Struct({
    sourceMovementFeet: MovementFeet,
    actionBy: Schema.Literals(["target", "target_or_creature_within_5_feet"]),
    check: Schema.optionalKey(
      Schema.Struct({
        ability: Schema.Literal("str"),
        skill: Schema.Literal("athletics"),
        dc: DifficultyClass,
      }),
    ),
  }),
});

const StatBlockAttackLimitRiderSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("reactionsPrevented"),
    expiresAt: Schema.Literal("source_next_turn_start"),
  }),
  Schema.Struct({
    kind: Schema.Literal("speedDecreased"),
    feet: MovementFeet,
    expiresAt: Schema.Literal("target_next_turn_end"),
  }),
  Schema.Struct({
    kind: Schema.Literal("speedReducedToZero"),
    expiresAt: Schema.Literal("source_next_turn_start"),
  }),
]);

const StatBlockAttackSavingThrowFailureSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("timedCondition"),
    timedCondition: StatBlockAttackTimedConditionRiderSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("conditionUntilRepeatedSave"),
    condition: Schema.Literal("restrained"),
    secondFailure: Schema.Struct({
      condition: Schema.Literal("petrified"),
      durationTicks: ElapsedTimeTicksSchema,
    }),
  }),
  Schema.Struct({
    kind: Schema.Literal("conditionUntilEndTurnSave"),
    condition: Schema.Literal("poisoned"),
    durationTicks: ElapsedTimeTicksSchema,
    preventsHitPointRegain: Schema.Literal(true),
    turnStartDamage: Schema.Struct({
      expr: DiceExprSchema,
      damageType: DamageTypeSchema,
    }),
  }),
  Schema.Struct({
    kind: Schema.Literal("wound"),
    woundKind: Schema.Literal("infernal"),
    durationTicks: ElapsedTimeTicksSchema,
    turnStartHitPointLoss: DiceExprSchema,
    stanchCheck: Schema.Struct({
      ability: Schema.Literal("wis"),
      skill: Schema.Literal("medicine"),
      dc: DifficultyClass,
    }),
  }),
]);

const StatBlockAttackConditionForDurationSchema = Schema.Struct({
  kind: Schema.Literal("conditionForDuration"),
  condition: Schema.Literal("poisoned"),
  durationTicks: ElapsedTimeTicksSchema,
  conditionUntilDamage: Schema.Literal("unconscious"),
});

const StatBlockAttackSavingThrowRiderSchema = Schema.Struct({
  ability: AbilitySchema,
  dc: DifficultyClass,
  unaffectedCreatureTypes: Schema.optionalKey(
    Schema.NonEmptyArray(Schema.Literals(CREATURE_TYPES)),
  ),
  elvesAreUnaffected: Schema.optionalKey(Schema.Literal(true)),
  onFailure: StatBlockAttackSavingThrowFailureSchema,
  onFailureByFiveOrMore: Schema.optionalKey(
    StatBlockAttackConditionForDurationSchema,
  ),
});

const SelectedStatBlockAttackHitEffectsSchema = Schema.Struct({
  damage: SelectedStatBlockAttackDamageSchema,
  conditionRider: Schema.optionalKey(
    StatBlockAttackHitTargetSizeConditionRiderSchema,
  ),
  straightMovementRider: Schema.optionalKey(
    StatBlockAttackStraightMovementRiderSchema,
  ),
  grappleRider: Schema.optionalKey(StatBlockAttackGrappleRiderSchema),
  timedConditionRiders: Schema.optionalKey(
    Schema.NonEmptyArray(StatBlockAttackTimedConditionRiderSchema),
  ),
  forcedMovementRider: Schema.optionalKey(
    StatBlockAttackForcedMovementRiderSchema,
  ),
  nextAttackRollRider: Schema.optionalKey(
    StatBlockAttackNextAttackRollRiderSchema,
  ),
  savingThrowRider: Schema.optionalKey(StatBlockAttackSavingThrowRiderSchema),
  limitRider: Schema.optionalKey(StatBlockAttackLimitRiderSchema),
  burningRider: Schema.optionalKey(StatBlockAttackBurningRiderSchema),
  attachRider: Schema.optionalKey(StatBlockAttackAttachRiderSchema),
  hitPointMaximumDecrease: Schema.optionalKey(
    Schema.Struct({
      ...HitPointMaximumDecreaseSchema.fields,
      damageType: Schema.optionalKey(DamageTypeSchema),
    }),
  ),
});

const SelectedStatBlockAttackRollCommonFields = {
  attackAbility: Schema.Union([AbilitySchema, Schema.Literal("spellcasting")]),
  attackBonus: Schema.Struct({
    kind: Schema.Literal("literal"),
    value: Schema.Finite,
  }),
  advantageWhen: Schema.optionalKey(
    Schema.Literals(STAT_BLOCK_ATTACK_ADVANTAGE_CIRCUMSTANCES),
  ),
  multiattackCount: Schema.optionalKey(Schema.Never),
  onHit: SelectedStatBlockAttackHitEffectsSchema,
} as const;

const SelectedStatBlockAttackRollMechanicsSchema = Schema.Union([
  Schema.Struct({
    ...SelectedStatBlockAttackRollCommonFields,
    attackType: Schema.Literal("melee"),
    reachFeet: Schema.Finite,
    rangeFeet: Schema.optionalKey(Schema.Never),
    ammunition: Schema.optionalKey(Schema.Never),
  }),
  Schema.Struct({
    ...SelectedStatBlockAttackRollCommonFields,
    attackType: Schema.Literal("ranged"),
    reachFeet: Schema.optionalKey(Schema.Never),
    rangeFeet: Schema.Struct({
      normal: Schema.Finite,
      long: Schema.Finite,
    }),
    ammunition: Schema.optionalKey(AmmunitionKindSchema),
  }),
]);

const StatBlockTraitAttackRollModeSchema = Schema.Struct({
  mode: Schema.Literal("advantage"),
  predicate: Schema.Literals(STAT_BLOCK_ATTACK_ROLL_ADVANTAGE_PREDICATES),
});

const StatBlockAttackActionOptionSchema = Schema.Struct({
  kind: Schema.Literal("statBlockAttack"),
  procedureRef: BattleStatBlockProcedureExecutionRef,
  attack: SelectedStatBlockAttackRollMechanicsSchema,
  meleeOrRanged: Schema.optionalKey(Schema.Literal(true)),
  traitAttackRollModes: Schema.optionalKey(
    Schema.NonEmptyArray(StatBlockTraitAttackRollModeSchema),
  ),
  straightMovementRiderApplies: Schema.optionalKey(Schema.Literal(true)),
  alternativeDamageApplies: Schema.optionalKey(Schema.Literal(true)),
  smothersInsteadOfDamage: Schema.optionalKey(Schema.Literal(true)),
  damageTypeIsChosen: Schema.optionalKey(Schema.Literal(true)),
});

export const SupportedAttackActionOptionSchema = Schema.Union([
  CharacterWeaponAttackActionOptionSchema,
  Schema.Struct({
    kind: Schema.Literal("unarmedStrike"),
    effect: Schema.Struct({
      kind: Schema.Literal("damage"),
      damage: Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("base"),
          damageType: Schema.Literals(["bludgeoning", "force"]),
          flat: Schema.Literal(1),
        }),
        Schema.Struct({
          kind: Schema.Literal("mechanicalReplacement"),
          dice: Schema.Literal(1),
          dieSize: DamageDieSizeSchema,
          damageType: DamageTypeSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("procedureReplacement"),
          sourceProcedureRef: BattleProcedureExecutionRef,
          dice: Schema.Literal(1),
          dieSize: DamageDieSizeSchema,
          damageType: DamageTypeSchema,
        }),
      ]),
    }),
    attackAbility: Schema.Union([
      AbilitySchema,
      Schema.Literal("spellcasting"),
    ]),
    attackAbilityModifier: AbilityModifier,
    attackBonus: AttackBonus,
    damageAbilityModifier: AbilityModifier,
    damageBonus: Schema.optionalKey(Schema.Finite),
    alternateDamageType: Schema.optionalKey(Schema.Literal("force")),
  }),
  StatBlockAttackActionOptionSchema,
]) satisfies Schema.Codec<SupportedAttackActionOption, unknown>;

const MechanicalStatBlockAttackActionOptionSchema = Schema.Struct({
  kind: Schema.Literal("statBlockAttack"),
  procedureRef: BattleStatBlockProcedureExecutionRef,
  attack: SelectedStatBlockAttackRollMechanicsSchema,
  meleeOrRanged: Schema.optionalKey(Schema.Literal(true)),
  traitAttackRollModes: Schema.optionalKey(
    Schema.NonEmptyArray(StatBlockTraitAttackRollModeSchema),
  ),
  straightMovementRiderApplies: Schema.optionalKey(Schema.Literal(true)),
  alternativeDamageApplies: Schema.optionalKey(Schema.Literal(true)),
  smothersInsteadOfDamage: Schema.optionalKey(Schema.Literal(true)),
  damageTypeIsChosen: Schema.optionalKey(Schema.Literal(true)),
});

const MechanicalCharacterWeaponAttackActionOptionSchema = Schema.Struct({
  kind: Schema.Literal("weapon"),
  weapon: WeaponExecutionFactsSchema,
  weaponObjectId: BattleObjectId,
  ...WeaponAttackAdmissionFields,
  ability: AbilitySchema,
  abilityModifier: AbilityModifier,
  attackBonus: Schema.optionalKey(AttackBonus),
  damageAbilityModifier: Schema.optionalKey(AbilityModifier),
  attackDamageAbilityModifierChoice: Schema.optionalKey(
    MechanicalAttackDamageAbilityModifierChoiceSchema,
  ),
  damageBonus: Schema.optionalKey(Schema.Finite),
  damageTypeChoices: Schema.optionalKey(
    Schema.TupleWithRest(Schema.Tuple([DamageTypeSchema, DamageTypeSchema]), [
      DamageTypeSchema,
    ]),
  ),
  alternateAbilityChoices: Schema.optionalKey(
    Schema.NonEmptyArray(
      Schema.Struct({
        ability: AbilitySchema,
        abilityModifier: AbilityModifier,
        attackBonus: AttackBonus,
        damageAbilityModifier: AbilityModifier,
        attackDamageAbilityModifierChoice: Schema.optionalKey(
          MechanicalAttackDamageAbilityModifierChoiceSchema,
        ),
      }),
    ),
  ),
}).pipe(Schema.check(WeaponAttackAdmissionFilter));

export const MechanicalSupportedAttackActionOptionSchema = Schema.Union([
  MechanicalCharacterWeaponAttackActionOptionSchema,
  Schema.Struct({
    kind: Schema.Literal("unarmedStrike"),
    effect: Schema.Struct({
      kind: Schema.Literal("damage"),
      damage: Schema.Union([
        Schema.Struct({
          kind: Schema.Literal("base"),
          damageType: Schema.Literals(["bludgeoning", "force"]),
          flat: Schema.Literal(1),
        }),
        Schema.Struct({
          kind: Schema.Literal("mechanicalReplacement"),
          dice: Schema.Literal(1),
          dieSize: DamageDieSizeSchema,
          damageType: DamageTypeSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("procedureReplacement"),
          sourceProcedureRef: BattleProcedureExecutionRef,
          dice: Schema.Literal(1),
          dieSize: DamageDieSizeSchema,
          damageType: DamageTypeSchema,
        }),
      ]),
    }),
    attackAbility: Schema.Union([
      AbilitySchema,
      Schema.Literal("spellcasting"),
    ]),
    attackAbilityModifier: AbilityModifier,
    attackBonus: AttackBonus,
    damageAbilityModifier: AbilityModifier,
    damageBonus: Schema.optionalKey(Schema.Finite),
    alternateDamageType: Schema.optionalKey(Schema.Literal("force")),
  }),
  MechanicalStatBlockAttackActionOptionSchema,
]).annotate({
  identifier: "MechanicalSupportedAttackActionOption",
});

export type MechanicalSupportedAttackActionOption =
  typeof MechanicalSupportedAttackActionOptionSchema.Type;

export const CharacterPreparedSpellAccessSchema = Schema.Struct({
  tag: Schema.Literal("prepared"),
});
export const LeveledSpellAccessSchema = Schema.Union([
  CharacterPreparedSpellAccessSchema,
  StatBlockLeveledSpellAccessSchema,
]);

export {
  CantripSpellAccessSchema,
  ClassCantripSpellAccessSchema,
} from "../procedure-execution/spell-invocation-codecs.ts";

export const ArmorOfShadowsSpellAccessSchema = Schema.Struct({
  tag: Schema.Literal("armorOfShadows"),
});

export const SpellEffectSpellAccessSchema = Schema.Struct({
  tag: Schema.Literal("spellEffect"),
  sourceCombatantId: CombatantId,
});

export const SpellSlotInvocationResourceSchema = Schema.Struct({
  tag: Schema.Literal("spellSlot"),
  slotPool: SpellSlotPool,
  slotLevel: SpellSlotLevel,
});

export {
  CantripSpellInvocationResourceSchema,
  NoSpellInvocationResourceSchema,
} from "../procedure-execution/spell-invocation-codecs.ts";

export const SpellAccessFreeCastInvocationResourceSchema = Schema.Struct({
  tag: Schema.Literal("spellAccessFreeCast"),
  castLevel: SpellSlotLevel,
  resourcePoolRef: BattleResourcePoolExecutionRef,
});

export const SpellAccessFreeCastExecutionResourceSchema = Schema.Struct({
  tag: Schema.Literal("spellAccessFreeCast"),
  castLevel: SpellSlotLevel,
  resourcePoolRef: BattleResourcePoolExecutionRef,
});

export const HeldItemChargesInvocationResourceSchema = Schema.Struct({
  tag: Schema.Literal("heldItemCharges"),
  castLevel: SpellSlotLevel,
  chargeCost: ResourceCount,
});

export const LeveledSpellInvocationResourceSchema = Schema.Union([
  StatBlockLeveledSpellInvocationResourceSchema,
  SpellSlotInvocationResourceSchema,
  SpellAccessFreeCastInvocationResourceSchema,
  HeldItemChargesInvocationResourceSchema,
]);

export const SingleCreatureOrObjectSpellTargetingSchema = Schema.Struct({
  kind: Schema.Literal("singleCreatureOrObject"),
});

export const SpellAttackDamageTargetingSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("singleCombatant"),
  }),
  SingleCreatureOrObjectSpellTargetingSchema,
]);

const SingleCombatantSpellTargetingSchema = Schema.Struct({
  kind: Schema.Literal("singleCombatant"),
});
const TargetListSpellTargetingSchema = Schema.Struct({
  kind: Schema.Literal("targetList"),
  minTargets: Schema.Literal(1),
  maxTargets: Schema.Finite,
});
const AnyNumberOfTargetsSpellTargetingSchema = Schema.Struct({
  kind: Schema.Literal("targetList"),
  minTargets: Schema.Literal(1),
  maxTargets: Schema.Literal("allLegalTargets"),
});
const PointOriginSphereSpellTargetingSchema = Schema.Struct({
  kind: Schema.Literal("pointOriginSphere"),
  radiusFeet: MovementFeet,
});
const PointOriginCylinderSpellTargetingSchema = Schema.Struct({
  kind: Schema.Literal("pointOriginCylinder"),
  radiusFeet: MovementFeet,
  heightFeet: MovementFeet,
});
const PointOriginCubeExcludingCasterSpellTargetingSchema = Schema.Struct({
  kind: Schema.Literal("pointOriginCubeExcludingCaster"),
  sideFeet: MovementFeet,
});
const PointOriginCubeSpellTargetingSchema = Schema.Struct({
  kind: Schema.Literal("pointOriginCube"),
  sideFeet: MovementFeet,
});
const SelfOriginConeSpellTargetingSchema = Schema.Struct({
  kind: Schema.Literal("selfOriginCone"),
  lengthFeet: MovementFeet,
});

const SaveGatedConditionAreaSpellTargetingSchema = Schema.Union([
  PointOriginSphereSpellTargetingSchema,
  PointOriginCubeExcludingCasterSpellTargetingSchema,
  PointOriginCubeSpellTargetingSchema,
  SelfOriginConeSpellTargetingSchema,
]);

export const SaveGatedConditionSpellTargetingSchema = Schema.Union([
  TargetListSpellTargetingSchema,
  AnyNumberOfTargetsSpellTargetingSchema,
  SaveGatedConditionAreaSpellTargetingSchema,
]);

export const SaveGatedDamageSpellTargetingSchema = Schema.Union([
  SingleCombatantSpellTargetingSchema,
  SaveGatedConditionAreaSpellTargetingSchema,
  PointOriginCylinderSpellTargetingSchema,
  Schema.Struct({
    kind: Schema.Literal("selfOriginCube"),
    sideFeet: MovementFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("selfOriginLine"),
    lengthFeet: MovementFeet,
    widthFeet: MovementFeet,
  }),
]);

export const CantripSpellAttackSequenceAttackCountSchema = Schema.Literals(
  CHARACTER_LEVEL_SCALED_SPELL_ATTACK_COUNTS,
);

export const PreparedSpellAttackSequenceAttackCountSchema = Schema.Literals(
  SLOT_LEVEL_SCALED_SPELL_ATTACK_COUNTS,
);

export const CantripSpellAttackSequenceTargetingSchema = Schema.Struct({
  kind: Schema.Literal("spellAttackSequenceCreatureOrObject"),
  countSource: Schema.Literal("characterLevel"),
  attackCount: CantripSpellAttackSequenceAttackCountSchema,
});

export const PreparedSpellAttackSequenceTargetingSchema = Schema.Struct({
  kind: Schema.Literal("spellAttackSequenceCreatureOrObject"),
  countSource: Schema.Literal("spellSlotLevel"),
  attackCount: PreparedSpellAttackSequenceAttackCountSchema,
});

export const SpellAttackDamagePayloadSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("fixedSpellAttackDamage"),
    expr: DiceExprSchema,
    damageType: DamageTypeSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("spellAttackDamageTypeChoice"),
    expr: DiceExprSchema,
    damageTypeChoices: Schema.NonEmptyArray(DamageTypeSchema),
    maxDieAdditionalDiceLimit: Schema.Number.pipe(
      Schema.check(Schema.isInt()),
      Schema.check(Schema.isGreaterThanOrEqualTo(0)),
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("selectedSpellAttackDamage"),
    expr: DiceExprSchema,
    damageType: DamageTypeSchema,
    maxDieAdditionalDiceLimit: Schema.Number.pipe(
      Schema.check(Schema.isInt()),
      Schema.check(Schema.isGreaterThanOrEqualTo(0)),
    ),
  }),
]);

export const SpellAttackMissDamageSchema = Schema.Literals([
  "none",
  "halfInitialOnly",
]);

export const SpellFailedSaveConditionExpirationSchema = Schema.Union([
  Schema.Literals(["endOfCasterNextTurn", "concentration"]),
  Schema.Struct({
    kind: Schema.Literal("concentration"),
    durationTicks: Schema.Finite,
  }),
  Schema.Struct({
    kind: Schema.Literal("duration"),
    durationTicks: Schema.Finite,
  }),
]);

export const SpellConditionEscapeSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("abilityCheck"),
    ability: Schema.Literal("str"),
    skill: Schema.Literal("athletics"),
    allowedActor: Schema.Literals(SPELL_CONDITION_ABILITY_CHECK_ACTORS),
    successEnds: Schema.Literals(SPELL_CONDITION_ABILITY_CHECK_SUCCESS_ENDS),
  }),
  Schema.Struct({
    kind: Schema.Literal("targetDamagedByCasterOrAlly"),
    alsoEndsWhen: Schema.optionalKey(
      Schema.Literal("suggestedActivityCompleted"),
    ),
  }),
]);

export const SpellConditionRepeatSaveSchema = Schema.Struct({
  ability: AbilitySchema,
  dc: DcSourceSchema,
});

export const SpellConditionDamageRepeatSaveSchema = Schema.Struct({
  kind: Schema.Literal("onDamage"),
  commandReactionCost: Schema.optionalKey(Schema.Literal("controllerReaction")),
  save: SpellConditionRepeatSaveSchema,
});

export const SpellConditionCountedRepeatSaveSchema = Schema.Struct({
  kind: Schema.Literal("counted"),
  save: SpellConditionRepeatSaveSchema,
  successThreshold: Schema.Finite,
  failureThreshold: Schema.Finite,
  savingThrowDisadvantageAbilities: Schema.NonEmptyArray(AbilitySchema),
});

export const SpellConditionDirectedMoveSaveSchema = Schema.Struct({
  kind: Schema.Literal("afterDirectedMove"),
  save: SpellConditionRepeatSaveSchema,
});

const SpellFailedSaveFixedConditionEffectSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("fixed"),
    condition: BattleConditionSchema,
    expiresAt: SpellFailedSaveConditionExpirationSchema,
    escape: Schema.NullOr(SpellConditionEscapeSchema),
    turnStartDamage: Schema.NullOr(SpellDamageSchema),
    repeatSave: Schema.Null,
  }),
  Schema.Struct({
    kind: Schema.Literal("fixed"),
    condition: BattleConditionSchema,
    expiresAt: SpellFailedSaveConditionExpirationSchema,
    escape: Schema.Null,
    turnStartDamage: Schema.Null,
    repeatSave: Schema.Union([
      SpellConditionRepeatSaveSchema,
      SpellConditionDamageRepeatSaveSchema,
      SpellConditionCountedRepeatSaveSchema,
      SpellConditionDirectedMoveSaveSchema,
    ]),
  }),
]);

const SpellFailedSaveConditionChoiceEffectSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("choice"),
    choices: Schema.NonEmptyArray(BattleConditionSchema),
    expiresAt: SpellFailedSaveConditionExpirationSchema,
    escape: Schema.NullOr(SpellConditionEscapeSchema),
    turnStartDamage: Schema.NullOr(SpellDamageSchema),
    repeatSave: Schema.Null,
  }),
  Schema.Struct({
    kind: Schema.Literal("choice"),
    choices: Schema.NonEmptyArray(BattleConditionSchema),
    expiresAt: SpellFailedSaveConditionExpirationSchema,
    escape: Schema.Null,
    turnStartDamage: Schema.Null,
    repeatSave: Schema.Union([
      SpellConditionRepeatSaveSchema,
      SpellConditionDamageRepeatSaveSchema,
      SpellConditionCountedRepeatSaveSchema,
      SpellConditionDirectedMoveSaveSchema,
    ]),
  }),
]);

export const SpellFailedSaveConditionEffectSchema = Schema.Union([
  SpellFailedSaveFixedConditionEffectSchema,
  SpellFailedSaveConditionChoiceEffectSchema,
]);

export const RollModifierSpellTargetingSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("targetList"),
    minTargets: Schema.Literal(1),
    maxTargets: Schema.Finite,
    requiredTargetDisposition: Schema.Literals(["unrestricted", "willing"]),
  }),
  Schema.Struct({
    kind: Schema.Literal("targetList"),
    minTargets: Schema.Literal(1),
    maxTargets: Schema.Literal("allLegalTargets"),
    requiredTargetDisposition: Schema.Literals(["unrestricted", "willing"]),
  }),
  Schema.Struct({
    kind: Schema.Literal("selfAndChosenLegalTargets"),
    minTargets: Schema.Literal(1),
  }),
]);

export const RollModifierSpellSaveGateSchema = Schema.NullOr(
  Schema.Struct({
    ability: AbilitySchema,
    dc: DcSourceSchema,
  }),
);
