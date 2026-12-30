import { TIME_SPAN_UNITS } from "@dnd/shared/elapsed-time";
import { AttackHitTriggerSchema } from "./schema-attack-outcome.ts";
import {
  STAT_BLOCK_ATTACHED_SOURCE_ATTACK_LIMITS,
  multiattackDispatchProcedureOrdinals,
  statBlockGearEntry,
  STAT_BLOCK_ATTACK_ADVANTAGE_CIRCUMSTANCES,
  STAT_BLOCK_THROWN_WEAPON_RETURNS,
  type StatBlockProcedureOrdinal,
} from "./stat-block-types.ts";
import { Effect, Schema, Struct, Tuple } from "effect";
import {
  AbilityScore,
  CharacterLevel,
  ClassLevel,
  DamageDieSizeSchema,
  DistanceFeet,
  ProficiencyBonus,
  SPELL_SCHOOLS,
  SpellSlotLevel as CheckedSpellSlotLevel,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import {
  CreatureTypeProtectionPolicySchema,
  type CreatureTypeProtectionPolicy,
} from "@dnd/shared/creature-type-protection";
import {
  ActionRestrictionSchema,
  ALIGNMENT_MORALITIES,
  ALIGNMENT_ORDERS,
  SPEED_TYPES,
  SURFACE_CONDITIONS,
  StatBlockId,
  UnitId,
  type SurfaceCondition,
  type SpeedType,
  type ClassName,
  type StandardActionKind,
  type StatBlockId as StatBlockIdType,
  type UnitId as UnitIdType,
} from "@dnd/shared/game-facts";
import {
  AbilitySchema,
  AmmunitionKindSchema,
  AlternateActionCostSchema,
  ClassLevelChoiceCountSchema,
  CLASS_SPELLCASTING_CLASS_NAMES,
  ClassNameSchema,
  ConditionSchema,
  CreatureTypeSchema,
  DamageTypeSchema,
  DiceAmountSchema,
  DiceDeltaSchema,
  DiceExprDeltaSchema,
  DiceExprSchema,
  DurationValueSchema,
  GrantedSpellDurationOverrideSchema,
  GrantedSpellTargetRestrictionSchema,
  LevelAxisSchema,
  LinkedSpeedSchema,
  MagicalitySchema,
  ProficiencyGrantSchema,
  ProvenanceSchema,
  ResistanceSourceFilterSchema,
  RollKindSchema,
  SavingThrowSourceFilterSchema,
  SkillSchema,
  SpellAccessModeSchema,
  StandardActionKindSchema,
  surfaceSchemaRole,
  type SurfaceIdentityKind,
  type SurfaceProjectionKind,
  type SurfaceProtocolKind,
  type SurfaceStatBlockDependencyRelation,
  type SurfaceStatBlockReferenceRelation,
  type SurfaceUnitDependencyRelation,
  type SurfaceUnitReferenceRelation,
  UsageLimitSchema,
  WeaponFilterSchema,
} from "./schema-base.ts";
import {
  ForbiddenValueSchema,
  exactOptional as optionalExact,
  nonEmpty,
} from "./schema-helpers.ts";
import {
  SRD_CHALLENGE_RATINGS,
  type AuthoredStatBlockReactionTrigger,
  type AuthoredStatBlockReactionTriggerEncoded,
  type StandaloneStatBlock,
  type StandaloneStatBlockEncoded,
} from "./stat-block-types.ts";
import {
  SURFACE_REACTION_FALL_RANGE_FEET as STAT_BLOCK_REACTION_FALL_RANGE_FEET,
  SURFACE_REACTION_SPELL_COMPONENTS as STAT_BLOCK_REACTION_SPELL_COMPONENTS,
  SURFACE_REACTION_SPELL_SAVE_OUTCOMES as STAT_BLOCK_REACTION_SPELL_SAVE_OUTCOMES,
  SURFACE_REACTION_TRIGGER_ANY_OF as STAT_BLOCK_REACTION_TRIGGER_ANY_OF,
  SURFACE_REACTION_TRIGGER_CREATURE_CASTS_SPELL as STAT_BLOCK_REACTION_TRIGGER_CREATURE_CASTS_SPELL,
  SURFACE_REACTION_TRIGGER_HIT_BY_ATTACK_ROLL as STAT_BLOCK_REACTION_TRIGGER_HIT_BY_ATTACK_ROLL,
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
  type SurfaceReactionTrigger,
} from "./surface-vocabulary.ts";
import type {
  SpellMechanics as SpellMechanicsFromMembers,
  SpellMechanicsEncoded as SpellMechanicsEncodedFromMembers,
} from "./spell-mechanics-types.ts";

const surfaceIdentity = <A extends string, I, RD, RE>(
  schema: Schema.Codec<A, I, RD, RE>,
  kind: SurfaceIdentityKind,
): Schema.Codec<A, I, RD, RE> =>
  surfaceSchemaRole(schema, {
    category: "identity",
    kind,
  });

const surfaceProtocol = <A extends string, I, RD, RE>(
  schema: Schema.Codec<A, I, RD, RE>,
  kind: SurfaceProtocolKind,
): Schema.Codec<A, I, RD, RE> =>
  surfaceSchemaRole(schema, { category: "protocol", kind });

const surfaceReference = <A extends string, I, RD, RE>(
  schema: Schema.Codec<A, I, RD, RE>,
  relation: SurfaceUnitReferenceRelation,
): Schema.Codec<UnitIdType, I, RD, RE> => {
  const role = {
    category: "reference",
    relation,
    targetKind: "unit",
  } as const;
  return surfaceSchemaRole(
    surfaceSchemaRole(schema, role).pipe(Schema.decodeTo(UnitId)),
    role,
  );
};

const surfaceDependency = <A extends string, I, RD, RE>(
  schema: Schema.Codec<A, I, RD, RE>,
  relation: SurfaceUnitDependencyRelation,
): Schema.Codec<UnitIdType, I, RD, RE> => {
  const role = {
    category: "dependency",
    relation,
    targetKind: "unit",
  } as const;
  return surfaceSchemaRole(
    surfaceSchemaRole(schema, role).pipe(Schema.decodeTo(UnitId)),
    role,
  );
};

const surfaceStatBlockReference = <A extends string, I, RD, RE>(
  schema: Schema.Codec<A, I, RD, RE>,
  relation: SurfaceStatBlockReferenceRelation,
): Schema.Codec<StatBlockIdType, I, RD, RE> => {
  const role = {
    category: "reference",
    relation,
    targetKind: "statBlock",
  } as const;
  return surfaceSchemaRole(
    surfaceSchemaRole(schema, role).pipe(Schema.decodeTo(StatBlockId)),
    role,
  );
};

const surfaceStatBlockDependency = <A extends string, I, RD, RE>(
  schema: Schema.Codec<A, I, RD, RE>,
  relation: SurfaceStatBlockDependencyRelation,
): Schema.Codec<StatBlockIdType, I, RD, RE> => {
  const role = {
    category: "dependency",
    relation,
    targetKind: "statBlock",
  } as const;
  return surfaceSchemaRole(
    surfaceSchemaRole(schema, role).pipe(Schema.decodeTo(StatBlockId)),
    role,
  );
};

const surfaceProse = <A extends string, I, RD, RE>(
  schema: Schema.Codec<A, I, RD, RE>,
): Schema.Codec<A, I, RD, RE> =>
  surfaceSchemaRole(schema, { category: "prose", evidence: "summary" });

const surfaceExactProse = <A extends string, I, RD, RE>(
  schema: Schema.Codec<A, I, RD, RE>,
): Schema.Codec<A, I, RD, RE> =>
  surfaceSchemaRole(schema, { category: "prose", evidence: "exact" });

const surfaceProjection = <A extends string, I, RD, RE>(
  schema: Schema.Codec<A, I, RD, RE>,
  kind: SurfaceProjectionKind,
): Schema.Codec<A, I, RD, RE> =>
  surfaceSchemaRole(schema, { category: "projection", kind });
// Handwritten spell / mechanics surface schema slice built on the shared base
// vocabulary in schema-base.ts.

export const SpellLevelSchema = Schema.Literals(
  STAT_BLOCK_REACTION_SPELL_LEVELS,
);
export const SpellSlotLevelSchema = CheckedSpellSlotLevel;
const PositiveIntegerSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
);
const BrandedPositiveIntegerSchema = PositiveIntegerSchema.pipe(
  Schema.brand("PositiveInteger"),
);
const BrandedIntegerSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt()),
  Schema.brand("Integer"),
);
const BrandedNonNegativeIntegerSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)),
  Schema.brand("NonNegativeInteger"),
);
const NonEmptyTrimmedStringSchema = Schema.Trimmed.pipe(
  Schema.check(Schema.isNonEmpty()),
);
export const SpellSchoolSchema = Schema.Literals(SPELL_SCHOOLS);

const DETECTION_PROPERTIES = [
  "magic",
  "evil_and_good",
  "poison_and_disease",
  "thoughts",
  "traps",
] as const satisfies ReadonlyNonEmptyArray<string>;
const DetectionPropertySchema = Schema.Literals(DETECTION_PROPERTIES);
type DetectionProperty = Schema.Schema.Type<typeof DetectionPropertySchema>;

const LOCATE_KIND_SUBJECTS = [
  "beast",
  "plant_creature",
  "nonmagical_plant",
] as const satisfies ReadonlyNonEmptyArray<string>;
const LocateKindSubjectSchema = Schema.Literals(LOCATE_KIND_SUBJECTS);
type LocateKindSubject = Schema.Schema.Type<typeof LocateKindSubjectSchema>;

const LiquidSurfaceTraversalExamplesSchema = Schema.Tuple([
  Schema.Literal("water"),
  Schema.Literal("acid"),
  Schema.Literal("mud"),
  Schema.Literal("snow"),
  Schema.Literal("quicksand"),
  Schema.Literal("lava"),
]);

export const LiquidSurfaceTraversalSchema = Schema.Struct({
  kind: Schema.Literal("grant_liquid_surface_traversal"),
  surfaceScope: Schema.Struct({
    kind: Schema.Literal("any_liquid_surface"),
    examples: LiquidSurfaceTraversalExamplesSchema,
  }),
  traversal: Schema.Struct({
    path: Schema.Literal("across_surface"),
    treatedAs: Schema.Literal("harmless_solid_ground"),
  }),
  surfaceHazardException: Schema.Struct({
    surface: Schema.Literal("lava"),
    hazard: Schema.Literal("heat"),
    outcome: Schema.Literal("still_applies"),
  }),
  surfaceLiquidTransition: Schema.Struct({
    deliberateCost: Schema.Literal("bonus_action"),
    directions: Schema.Tuple([
      Schema.Literal("surface_to_liquid"),
      Schema.Literal("liquid_to_surface"),
    ]),
    fallingIntoLiquid: Schema.Literal(
      "passes_through_surface_into_liquid_below",
    ),
  }),
});
type LiquidSurfaceTraversal = Schema.Schema.Type<
  typeof LiquidSurfaceTraversalSchema
>;

const ObjectLocationSenseSearchModesSchema = Schema.Struct({
  specificKnownObject: Schema.Struct({
    seenUpCloseWithinFeet: Schema.Literal(30),
  }),
  nearestObjectKind: Schema.Literal("particular_kind"),
});
type ObjectLocationSenseSearchModes = Schema.Schema.Type<
  typeof ObjectLocationSenseSearchModesSchema
>;

const CreatureLocationSenseEffectSchema = Schema.Struct({
  kind: Schema.Literal("creature_location_sense"),
  searchModes: Schema.Struct({
    specificKnownCreature: Schema.Literal(
      "familiar_named_or_described_creature",
    ),
    nearestCreatureKind: Schema.Struct({
      seenUpCloseWithinFeet: PositiveIntegerSchema,
      frequency: Schema.Literal("at_least_once"),
    }),
  }),
  maxDistanceFeet: PositiveIntegerSchema,
  result: Schema.Struct({
    location: Schema.Literal("direction"),
    movement: Schema.Literal("direction_when_moving"),
  }),
  blockedBy: Schema.Literal("any_thickness_of_lead_direct_path"),
  excludes: Schema.Literal("named_or_described_creature_in_different_form"),
});

const DivinationRepeatCastingSchema = Schema.Struct({
  resetBy: Schema.Literal("long_rest"),
  noAnswerChance: Schema.Struct({
    kind: Schema.Literal("cumulative_percent_per_cast_after_first"),
    percent: Schema.Literal(25),
    result: Schema.Literal("no_answer"),
  }),
});

export const DivinationOmenEffectSchema = Schema.Struct({
  kind: Schema.Literal("divination_omen"),
  source: Schema.Literal("otherworldly_entity"),
  subject: Schema.Struct({
    kind: Schema.Literal("planned_course_of_action"),
    plannedWithinMinutes: Schema.Literal(30),
  }),
  adjudication: Schema.Struct({
    kind: Schema.Literal("gm_chosen_omen_table"),
    table: Schema.Struct({
      good: Schema.Literal("weal"),
      bad: Schema.Literal("woe"),
      goodAndBad: Schema.Literal("weal_and_woe"),
      neitherGoodNorBad: Schema.Literal("indifference"),
    }),
  }),
  changedCircumstances: Schema.Literal("not_accounted_for"),
  repeatCasting: DivinationRepeatCastingSchema,
});

const DivinationQuestionAnswerEffectSchema = Schema.Struct({
  kind: Schema.Literal("divination_question_answer"),
  source: Schema.Literal("god_or_gods_servants"),
  questionCount: Schema.Literal(1),
  subject: Schema.Struct({
    kind: Schema.Literal("specific_goal_event_or_activity"),
    occursWithinDays: Schema.Literal(7),
  }),
  answer: Schema.Struct({
    kind: Schema.Literal("gm_truthful_reply"),
    exampleForms: Schema.Tuple([
      Schema.Literal("short_phrase"),
      Schema.Literal("cryptic_rhyme"),
    ]),
  }),
  changedCircumstances: Schema.Literal("not_accounted_for"),
  repeatCasting: DivinationRepeatCastingSchema,
});

export const PlanarEntityAnswersEffectSchema = Schema.Struct({
  kind: Schema.Literal("planar_entity_answers"),
  source: Schema.Literal("other_planar_knowledgeable_entity"),
  questionCount: Schema.Literal(5),
  answer: Schema.Struct({
    primary: Schema.Literal("one_word"),
    unknown: Schema.Literal("unclear"),
    fallback: Schema.Literal("short_phrase_if_one_word_misleading"),
  }),
  questionWindow: Schema.Struct({
    unit: Schema.Literal("minute"),
    amount: Schema.Literal(1),
  }),
});

const MentalMessageRecipientBlockDurationSchema = Schema.Struct({
  unit: Schema.Literal("hour"),
  amount: Schema.Literal(8),
});

/* v8 ignore start -- @preserve -- this declarative Sending-effect schema initializes during collection; the canonical Sending record is decoded by catalog tests */
export const MentalMessageDeliveryEffectSchema = Schema.Struct({
  kind: Schema.Literal("deliver_mental_message"),
  recipient: Schema.Literal("met_by_caster_or_described_by_someone_who_met_it"),
  message: Schema.Struct({
    maxWords: Schema.Literal(25),
    delivery: Schema.Literal("target_hears_in_mind"),
    understanding: Schema.Literal("meaning_enabled"),
  }),
  senderRecognition: Schema.Literal("if_target_knows_sender"),
  response: Schema.Struct({
    manner: Schema.Literal("like_message"),
    timing: Schema.Literal("immediate"),
  }),
  planarDelivery: Schema.Struct({
    reach: Schema.Literal("any_distance_and_other_planes"),
    failureChance: Schema.Struct({
      kind: Schema.Literal("percent_if_different_plane"),
      percent: Schema.Literal(5),
      result: Schema.Literal("message_does_not_arrive"),
      casterKnowsFailure: Schema.Literal(true),
    }),
  }),
  recipientBlock: Schema.Struct({
    duration: MentalMessageRecipientBlockDurationSchema,
    retryResult: Schema.Literal("caster_learns_blocked_and_spell_fails"),
  }),
});
/* v8 ignore stop -- @preserve */

export const WhisperedMessageDeliveryEffectSchema = Schema.Struct({
  kind: Schema.Literal("deliver_whispered_message"),
  delivery: Schema.Struct({
    message: Schema.Literal("caster_whisper_to_target"),
    targetPerception: Schema.Literal("target_alone_hears"),
    reply: Schema.Literal("target_whisper_to_caster_alone"),
  }),
  solidObjectPassage: Schema.Literal(
    "if_familiar_with_target_and_know_target_beyond_barrier",
  ),
  blockedBy: Schema.Struct({
    magicalSilence: Schema.Literal(true),
    stoneFeet: Schema.Literal(1),
    metalFeet: Schema.Literal(1),
    woodFeet: Schema.Literal(1),
    thinLead: Schema.Literal(true),
  }),
});

export const EtherealPhaseEffectSchema = Schema.Struct({
  kind: Schema.Literal("ethereal_phase"),
  destination: Schema.Literal("ethereal_plane"),
  alreadyAtDestination: Schema.Struct({
    kind: Schema.Literal("end_current_effect"),
  }),
  originSpace: Schema.Literal("space_left"),
  perception: Schema.Struct({
    originPlaneAppearance: Schema.Literal("shades_of_gray"),
    maxOriginPlaneSightFeet: Schema.Literal(60),
    originPlaneCreaturesPerceiveSubject: Schema.Literal(
      "only_with_special_ethereal_perception",
    ),
  }),
  interaction: Schema.Literal("ethereal_plane_creatures_only"),
  returnPlan: Schema.Struct({
    timings: Schema.Tuple([
      Schema.Literal("start_of_next_caster_turn"),
      Schema.Literal("effect_end_if_on_destination"),
    ]),
    placement: Schema.Struct({
      kind: Schema.Literal(
        "visible_unoccupied_space_within_feet_of_origin_space",
      ),
      chooser: Schema.Literal("caster"),
      maxFeet: Schema.Literal(10),
      unavailableFallback: Schema.Literal("nearest_unoccupied_space"),
    }),
  }),
});

const SPELL_CREATED_HELD_OBJECT_REQUIREMENTS = [
  "free_hand",
] as const satisfies ReadonlyNonEmptyArray<string>;
const SpellCreatedHeldObjectRequirementSchema = Schema.Literals(
  SPELL_CREATED_HELD_OBJECT_REQUIREMENTS,
);

const SPELL_CREATED_HELD_OBJECT_DISAPPEARANCE_TRIGGERS = [
  "caster_lets_go",
] as const satisfies ReadonlyNonEmptyArray<string>;
const SpellCreatedHeldObjectDisappearanceTriggerSchema = Schema.Literals(
  SPELL_CREATED_HELD_OBJECT_DISAPPEARANCE_TRIGGERS,
);

type ScalingValueCodec<Decoded, Encoded, RD, RE> = Schema.ConstraintCodec<
  Decoded,
  Encoded,
  RD,
  RE
> & {
  readonly "~type.optionality": "required";
  readonly "~encoded.optionality": "required";
  readonly "~type.mutability": "readonly";
  readonly "~encoded.mutability": "readonly";
};

function levelScalingAxis<Axis extends ScalingAxis>(axis: Axis) {
  const level = scalingLevelSchemas[axis];
  return {
    thresholdTiers: <Decoded, Encoded, RD, RE>(
      value: ScalingValueCodec<Decoded, Encoded, RD, RE>,
    ) =>
      Schema.Struct({
        kind: Schema.Literal("threshold_tiers"),
        axis: Schema.Literal(axis),
        base: value,
        tiers: nonEmpty(Schema.Struct({ atLevel: level, value })),
      }),
    linear: <Base extends Schema.Constraint, Delta extends Schema.Constraint>(
      base: Base,
      perLevel: Delta,
    ) =>
      Schema.Struct({
        kind: Schema.Literal("linear_per_level"),
        axis: Schema.Literal(axis),
        base,
        perLevel,
        startingAtLevel: level,
      }),
  };
}

const scalingLevelSchemas = {
  proficiency_bonus: ProficiencyBonus,
  character: CharacterLevel,
  class: ClassLevel,
  slot: CheckedSpellSlotLevel,
  subclass: ClassLevel,
} satisfies Record<typeof LevelAxisSchema.Type, Schema.Constraint>;

type ScalingAxis = keyof typeof scalingLevelSchemas;
type ScalingLevel<
  Axis extends ScalingAxis,
  Side extends "Type" | "Encoded",
> = (typeof scalingLevelSchemas)[Axis][Side];
type ThresholdTiers<Value, Side extends "Type" | "Encoded"> = {
  [Axis in ScalingAxis]: {
    readonly kind: "threshold_tiers";
    readonly axis: Axis;
    readonly base: Value;
    readonly tiers: ReadonlyNonEmptyArray<{
      readonly atLevel: ScalingLevel<Axis, Side>;
      readonly value: Value;
    }>;
  };
}[ScalingAxis];
type LinearPerLevel<Base, Delta, Side extends "Type" | "Encoded"> = {
  [Axis in ScalingAxis]: {
    readonly kind: "linear_per_level";
    readonly axis: Axis;
    readonly base: Base;
    readonly perLevel: Delta;
    readonly startingAtLevel: ScalingLevel<Axis, Side>;
  };
}[ScalingAxis];

const proficiencyScaling = levelScalingAxis("proficiency_bonus");
const characterScaling = levelScalingAxis("character");
const classScaling = levelScalingAxis("class");
const slotScaling = levelScalingAxis("slot");
const subclassScaling = levelScalingAxis("subclass");

function thresholdTiers<Decoded, Encoded, RD, RE>(
  value: ScalingValueCodec<Decoded, Encoded, RD, RE>,
): Schema.Codec<
  ThresholdTiers<Decoded, "Type">,
  ThresholdTiers<Encoded, "Encoded">,
  RD,
  RE
> {
  return Schema.Union([
    proficiencyScaling.thresholdTiers(value),
    characterScaling.thresholdTiers(value),
    classScaling.thresholdTiers(value),
    slotScaling.thresholdTiers(value),
    subclassScaling.thresholdTiers(value),
  ]);
}

function linearPerLevel<
  Base extends Schema.Constraint,
  Delta extends Schema.Constraint,
>(base: Base, perLevel: Delta) {
  return Schema.Union([
    proficiencyScaling.linear(base, perLevel),
    characterScaling.linear(base, perLevel),
    classScaling.linear(base, perLevel),
    slotScaling.linear(base, perLevel),
    subclassScaling.linear(base, perLevel),
  ]);
}

export const LinearPerLevelNumberSchema: Schema.Codec<
  LinearPerLevel<number, number, "Type">,
  LinearPerLevel<number, number, "Encoded">
> = linearPerLevel(Schema.Finite, Schema.Finite);
export const ChallengeRatingSchema = Schema.Literals(SRD_CHALLENGE_RATINGS);
export const TargetCountThresholdTiersSchema = thresholdTiers(
  PositiveIntegerSchema,
);

export const DiceExprBaseSchema = Schema.Struct({
  dice: Schema.Finite,
  dieSize: Schema.Finite,
  flat: optionalExact(Schema.Finite),
});

export const CastTimeChoiceDamageTypeSchema = Schema.Struct({
  kind: Schema.Literal("choice"),
  label: surfaceProjection(Schema.String, "derived-label"),
  options: nonEmpty(DamageTypeSchema),
});

export const DamageTypeChoiceTableSchema = nonEmpty(
  Schema.Struct({
    id: surfaceProtocol(Schema.String, "optionId"),
    displayName: surfaceIdentity(Schema.String, "displayName"),
    damageType: DamageTypeSchema,
  }),
);

export const CastTimeEffectModeChoiceSchema = Schema.Struct({
  label: surfaceProjection(Schema.String, "derived-label"),
  options: nonEmpty(
    Schema.Struct({
      id: surfaceProtocol(Schema.String, "optionId"),
      displayName: surfaceIdentity(Schema.String, "displayName"),
      effectDuration: optionalExact(
        Schema.Literals(["instantaneous", "spell_duration"]),
      ),
      effects: optionalExact(
        Schema.suspend(() => nonEmpty(EffectAtomSchema)).pipe(
          Schema.annotate({
            identifier: "EffectAtomArray",
          }),
        ),
      ),
    }),
  ),
  allowsMidDurationSwitchAs: optionalExact(Schema.Literal("magic_action")),
});

export const HoleIdSchema = surfaceProtocol(Schema.String, "holeId");
export const HoleLabelSchema = surfaceProjection(
  Schema.String,
  "derived-label",
);

function makeHoleSchema<A, E, RD, RE>(value: Schema.Codec<A, E, RD, RE>) {
  return Schema.Struct({
    kind: Schema.Literal("hole"),
    holeId: HoleIdSchema,
    value,
    label: optionalExact(HoleLabelSchema),
  });
}

export const CastTimeChoiceAbilitySchema = Schema.Struct({
  kind: Schema.Literal("choice"),
  label: surfaceProjection(Schema.String, "derived-label"),
  options: nonEmpty(AbilitySchema),
});

export const AbilityFilterSchema = Schema.Union([
  nonEmpty(AbilitySchema),
  makeHoleSchema(CastTimeChoiceAbilitySchema),
  Schema.Struct({
    kind: Schema.Literal("same_choice_as"),
    holeId: HoleIdSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("per_target_hole"),
    holeId: HoleIdSchema,
    value: CastTimeChoiceAbilitySchema,
    label: optionalExact(HoleLabelSchema),
  }),
]);

export const DamageTypeRefBaseSchema = Schema.Union([
  DamageTypeSchema,
  Schema.Struct({
    kind: Schema.Literal("all_damage_types"),
  }),
  CastTimeChoiceDamageTypeSchema,
  Schema.Struct({
    kind: Schema.Literal("same_choice_as"),
    holeId: HoleIdSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("choice_table"),
    holeId: HoleIdSchema,
    label: surfaceProjection(Schema.String, "derived-label"),
    options: DamageTypeChoiceTableSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("same_table_choice_as"),
    holeId: HoleIdSchema,
    options: DamageTypeChoiceTableSchema,
  }),
]);

/** A damage type someone chooses from a list the record gives. */
export const DamageTypeChoiceHoleSchema = makeHoleSchema(
  CastTimeChoiceDamageTypeSchema,
);

export const DamageTypeRefSchema = Schema.Union([
  DamageTypeRefBaseSchema,
  makeHoleSchema(DamageTypeRefBaseSchema),
]);

const AlterSelfNaturalWeaponGrowthDamageTypeChoiceSchema = Schema.Struct({
  kind: Schema.Literal("choice_table"),
  holeId: surfaceProtocol(
    Schema.Literal("alter_self_natural_weapon_growth"),
    "holeId",
  ),
  label: surfaceIdentity(Schema.Literal("natural weapon growth"), "label"),
  options: Schema.Tuple([
    Schema.Struct({
      id: surfaceIdentity(Schema.Literal("claws"), "id"),
      displayName: surfaceIdentity(Schema.Literal("claws"), "displayName"),
      damageType: Schema.Literal("slashing"),
    }),
    Schema.Struct({
      id: surfaceIdentity(Schema.Literal("fangs"), "id"),
      displayName: surfaceIdentity(Schema.Literal("fangs"), "displayName"),
      damageType: Schema.Literal("piercing"),
    }),
    Schema.Struct({
      id: surfaceIdentity(Schema.Literal("horns"), "id"),
      displayName: surfaceIdentity(Schema.Literal("horns"), "displayName"),
      damageType: Schema.Literal("piercing"),
    }),
    Schema.Struct({
      id: surfaceIdentity(Schema.Literal("hooves"), "id"),
      displayName: surfaceIdentity(Schema.Literal("hooves"), "displayName"),
      damageType: Schema.Literal("bludgeoning"),
    }),
  ]),
});

export {
  ActionRestrictionAllowedActionSchema,
  ActionRestrictionSchema,
} from "@dnd/shared/game-facts";

export const CommandTargetNextTurnOptionsSchema = Schema.Struct({
  approach: Schema.Struct({
    route: Schema.Literal("shortest_direct_to_caster"),
    endsTurnWhenWithinFeet: Schema.Literal(5),
  }),
  drop: Schema.Struct({
    objectSet: Schema.Literal("held_objects"),
    afterward: Schema.Literal("end_turn"),
  }),
  flee: Schema.Struct({
    direction: Schema.Literal("away_from_caster"),
    means: Schema.Literal("fastest_available"),
    duration: Schema.Literal("target_turn"),
  }),
  grovel: Schema.Struct({
    condition: Schema.Literal("prone"),
    afterward: Schema.Literal("end_turn"),
  }),
  halt: Schema.Struct({
    movement: Schema.Literal("none"),
    action: Schema.Literal("none"),
    bonusAction: Schema.Literal("none"),
    duration: Schema.Literal("target_turn"),
  }),
});

export const COMMAND_TARGET_NEXT_TURN_OPTIONS = Struct.keys(
  CommandTargetNextTurnOptionsSchema.fields,
);

export const ForcedReactionMovementSchema = Schema.Struct({
  kind: Schema.Literal("forced_reaction_movement"),
  cost: Schema.Literal("target_reaction_if_available"),
  unavailable: Schema.Literal("no_movement"),
  distance: Schema.Literal("as_far_as_possible"),
  direction: Schema.Literal("away_from_caster"),
  route: Schema.Literal("safest_available"),
});

/**
 * While it has the condition, the target takes the Dash action and moves away
 * from the caster on each of its turns, unless there is nowhere to move.
 */
export const CompelledDashAwayEachTurnSchema = Schema.Struct({
  kind: Schema.Literal("compelled_dash_away_each_turn"),
  whileCondition: Schema.Literal("frightened"),
  action: Schema.Literal("dash"),
  direction: Schema.Literal("away_from_caster"),
  route: Schema.Literal("safest_available"),
  unavailable: Schema.Literal("nowhere_to_move"),
});

export const CasterDirectedMovementSchema = Schema.Struct({
  kind: Schema.Literal("caster_directed_movement"),
  whileCondition: Schema.Literal("charmed"),
  designationCost: Schema.Literal("bonus_action"),
  direction: Schema.Literal("horizontal"),
  timing: Schema.Literal("target_next_turn"),
  distance: Schema.Literal("as_far_as_possible"),
  route: Schema.Literal("safest_available"),
});

export const JumpMovementReplacementSchema = Schema.Struct({
  kind: Schema.Literal("jump_movement_replacement"),
  frequency: Schema.Literal("once_on_each_target_turn"),
  maxJumpDistanceFeet: PositiveIntegerSchema,
  movementCostFeet: PositiveIntegerSchema,
});

export const FeatherFallMitigationSchema = Schema.Struct({
  kind: Schema.Literal("feather_fall_mitigation"),
  descentRateCapFeetPerRound: Schema.Literal(60),
  landingOutcome: Schema.Literal("no_fall_damage_and_end_for_target"),
});

export const AudibleEffectSchema = Schema.Struct({
  kind: Schema.Literal("audible"),
  sound: surfaceIdentity(Schema.String, "label"),
  audibleRadiusFeet: PositiveIntegerSchema,
});

export const AreaPushUnsecuredObjectsSchema = Schema.Struct({
  kind: Schema.Literal("push_unsecured_objects"),
  objectLocation: Schema.Literal("entirely_within_area"),
  originDirection: Schema.Literal("away_from_caster"),
  distanceFeet: PositiveIntegerSchema,
});

export const DamageSourceFilterSchema = Schema.Struct({
  kind: Schema.Literal("attack_hit"),
  attackRollFilter: Schema.Literal("weapon_or_unarmed_strike"),
});

const MagicWeaponEnhancementBonusSchema = Schema.Struct({
  kind: Schema.Literal("threshold_tiers"),
  axis: Schema.Literal("slot"),
  base: Schema.Literal(1),
  tiers: Schema.Tuple([
    Schema.Struct({
      atLevel: Schema.Literal(3),
      value: Schema.Literal(2),
    }),
    Schema.Struct({
      atLevel: Schema.Literal(6),
      value: Schema.Literal(3),
    }),
  ]),
  sign: Schema.Literal("+"),
});

export const ForceMovePushEffectSchema = Schema.Struct({
  kind: Schema.Literal("force_move"),
  movementKind: Schema.Literal("push"),
  originDirection: optionalExact(Schema.Literal("away_from_caster")),
  distanceFeet: PositiveIntegerSchema,
});

export const ForceMovePullSlideEffectSchema = Schema.Struct({
  kind: Schema.Literal("force_move"),
  movementKind: Schema.Literals(["pull", "slide"]),
  distanceFeet: PositiveIntegerSchema,
});

export const ForceMoveAnyDirectionEffectSchema = Schema.Struct({
  kind: Schema.Literal("force_move"),
  movementKind: Schema.Literal("move"),
  direction: Schema.Literal("any_direction"),
  distanceFeet: PositiveIntegerSchema,
});

export const ForceMoveEffectSchema = Schema.Union([
  ForceMovePushEffectSchema,
  ForceMovePullSlideEffectSchema,
  ForceMoveAnyDirectionEffectSchema,
]);

export const ActionBonusActionChoiceEffectSchema = Schema.Struct({
  kind: Schema.Literal("choose_action_or_bonus_action_each_turn"),
});

export const AttackActionAttackCapEffectSchema = Schema.Struct({
  kind: Schema.Literal("cap_attack_action_attacks"),
  maxAttacks: PositiveIntegerSchema,
});

export const SomaticSpellFailureChanceEffectSchema = Schema.Struct({
  kind: Schema.Literal("somatic_spell_failure_chance"),
  percent: Schema.Literal(25),
});

// RAW: spells.md, "Confusion": "must roll 1d10 at the start of each of its
// turns to determine its behavior for that turn". Each row starts at its
// lowest roll and runs up to the next row's.
export const RollTurnBehaviorEffectSchema = Schema.Struct({
  kind: Schema.Literal("roll_turn_behavior"),
  timing: Schema.Literal("start_of_target_turn"),
  roll: Schema.Struct({
    dice: Schema.Literal(1),
    dieSize: Schema.Literal(10),
  }),
  behaviors: Schema.Tuple([
    Schema.Struct({
      fromRoll: Schema.Literal(1),
      behavior: Schema.Literal("move_in_rolled_direction"),
      directionRoll: Schema.Struct({
        dice: Schema.Literal(1),
        dieSize: Schema.Literal(4),
      }),
      directions: Schema.Tuple([
        Schema.Literal("north"),
        Schema.Literal("east"),
        Schema.Literal("south"),
        Schema.Literal("west"),
      ]),
    }),
    Schema.Struct({
      fromRoll: Schema.Literal(2),
      behavior: Schema.Literal("no_movement_or_action"),
    }),
    Schema.Struct({
      fromRoll: Schema.Literal(7),
      behavior: Schema.Literal("one_melee_attack_against_random_creature"),
    }),
    Schema.Struct({
      fromRoll: Schema.Literal(9),
      behavior: Schema.Literal("target_chooses"),
    }),
  ]),
});

type DamageTypeRef = Schema.Schema.Type<typeof DamageTypeRefSchema>;
type DiceAmount = Schema.Schema.Type<typeof DiceAmountSchema>;
type DiceDelta = Schema.Schema.Type<typeof DiceDeltaSchema>;
type DurationValue = Schema.Schema.Type<typeof DurationValueSchema>;
type MagicWeaponEnhancementBonus = Schema.Schema.Type<
  typeof MagicWeaponEnhancementBonusSchema
>;
type WeaponFilter = Schema.Schema.Type<typeof WeaponFilterSchema>;
type ObjectFilter = Schema.Schema.Type<typeof ObjectFilterSchema>;
type Skill = Schema.Schema.Type<typeof SkillSchema>;
type Condition = Schema.Schema.Type<typeof ConditionSchema>;
type CreatureType = Schema.Schema.Type<typeof CreatureTypeSchema>;
type Ability = Schema.Schema.Type<typeof AbilitySchema>;
const SpellcastingAbilityCheckAbilitySchema = Schema.Union([
  AbilitySchema,
  Schema.Literal("caster_spellcasting_ability"),
]);
type SpellcastingAbilityCheckAbility = Schema.Schema.Type<
  typeof SpellcastingAbilityCheckAbilitySchema
>;
type UsageLimit = Schema.Schema.Type<typeof UsageLimitSchema>;
// RAW: Sacred Flame, "The target gains no benefit from Half Cover or
// Three-Quarters Cover for this save." A save gate marks that denial; without
// it, a Dexterity save takes the target's cover.
const SaveCoverBenefitDenialSchema = Schema.Literal("denied");
type SaveCoverBenefitDenial = Schema.Schema.Type<
  typeof SaveCoverBenefitDenialSchema
>;
type AbilityFilter = Schema.Schema.Type<typeof AbilityFilterSchema>;
type SavingThrowSourceFilter = Schema.Schema.Type<
  typeof SavingThrowSourceFilterSchema
>;
type ActionRestriction = Schema.Schema.Type<typeof ActionRestrictionSchema>;
type ActionEconomyKind = "action" | "bonus_action" | "reaction";
type TargetEffectEscapeAction =
  | {
      readonly kind: "target_effect_escape_action";
      readonly actor: "another_creature";
      readonly cost: "action";
      readonly method: "shake_awake";
      readonly outcome: "end_current_effect";
    }
  | {
      readonly kind: "target_effect_escape_action";
      readonly actor: "target_or_creature_within_reach";
      readonly cost: "action";
      readonly method: "strength_athletics_against_spell_save_dc";
      readonly outcome: "end_current_spell";
    };
type AlternateActionCost = Schema.Schema.Type<typeof AlternateActionCostSchema>;
type ExileDestination =
  | "demiplane"
  | "astral_plane"
  | "ethereal_plane"
  | "plane_of_origin"
  | "different_plane";
type ClassLevelChoiceCount = Schema.Schema.Type<
  typeof ClassLevelChoiceCountSchema
>;
type ClassSpellListName = (typeof CLASS_SPELLCASTING_CLASS_NAMES)[number];
type AlterSelfNaturalWeaponGrowthDamageTypeChoice = Schema.Schema.Type<
  typeof AlterSelfNaturalWeaponGrowthDamageTypeChoiceSchema
>;

function distinctSkills(skills: readonly Skill[]): boolean {
  return new Set(skills).size === skills.length;
}

function distinctKinds(values: readonly { readonly kind: string }[]): boolean {
  return new Set(values.map(({ kind }) => kind)).size === values.length;
}

function allValuesDistinct(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

function sameStringSet(
  left: readonly string[],
  right: readonly string[],
): boolean {
  if (left.length !== right.length) {
    return false;
  }

  const leftSet = new Set(left);
  if (leftSet.size !== left.length) {
    return false;
  }

  const rightSet = new Set(right);
  return left.every((value) => rightSet.has(value));
}
type SpellGrantedWeaponAttack = {
  readonly kind: "make_weapon_attack";
  readonly weapon: "material_component";
  readonly abilityOverride?: "spellcasting";
  readonly damageTypeChoice?: ReadonlyNonEmptyArray<
    "radiant" | "weapon_normal"
  >;
  readonly bonusDamage?: {
    readonly damageType: DamageTypeRef;
    readonly amount: DiceAmount;
  };
};
type SpellWeaponAttackOverride = {
  readonly kind: "override_attached_weapon_attack";
  readonly replacesAbility: "str";
  readonly attackRollAbility: "spellcasting";
  readonly damageRollAbility: "spellcasting";
  readonly attackScope: "melee_attacks_using_attached_weapon";
  readonly damageDie: DiceAmount;
  readonly damageTypeChoice: readonly ["force", "weapon_normal"];
};
type ContainerStorageProfile = {
  readonly maxWeightPounds: number;
  readonly maxVolumeCubicFeet: number;
  readonly weightOverridePounds?: number;
  readonly airSupply?: {
    readonly sharedMinutes: number;
  };
  readonly extradimensional?: true;
};
type ExtradimensionalSpaceEffect = Schema.Schema.Type<
  typeof ExtradimensionalSpaceEffectSchema
>;
type Size = Schema.Schema.Type<typeof SizeSchema>;
type AreaShapeSpec = Schema.Schema.Type<typeof AreaShapeSpecSchema>;
type CreatedObjectDurability = Schema.Schema.Type<
  typeof CreatedObjectDurabilitySchema
>;
type IllusionSensoryChannel = Schema.Schema.Type<
  typeof IllusionSensoryChannelSchema
>;
type CommandTargetNextTurnOptions = Schema.Schema.Type<
  typeof CommandTargetNextTurnOptionsSchema
>;
type ForcedReactionMovement = Schema.Schema.Type<
  typeof ForcedReactionMovementSchema
>;
type CompelledDashAwayEachTurn = Schema.Schema.Type<
  typeof CompelledDashAwayEachTurnSchema
>;
type CasterDirectedMovement = Schema.Schema.Type<
  typeof CasterDirectedMovementSchema
>;
type JumpMovementReplacement = Schema.Schema.Type<
  typeof JumpMovementReplacementSchema
>;
type FeatherFallMitigation = Schema.Schema.Type<
  typeof FeatherFallMitigationSchema
>;
type MentalMessageDeliveryEffect = Schema.Schema.Type<
  typeof MentalMessageDeliveryEffectSchema
>;
type WhisperedMessageDeliveryEffect = Schema.Schema.Type<
  typeof WhisperedMessageDeliveryEffectSchema
>;
type ForceMoveEffect = Schema.Schema.Type<typeof ForceMoveEffectSchema>;
type ActionBonusActionChoiceEffect = Schema.Schema.Type<
  typeof ActionBonusActionChoiceEffectSchema
>;
type AttackActionAttackCapEffect = Schema.Schema.Type<
  typeof AttackActionAttackCapEffectSchema
>;
type SomaticSpellFailureChanceEffect = Schema.Schema.Type<
  typeof SomaticSpellFailureChanceEffectSchema
>;
type RollTurnBehaviorEffect = Schema.Schema.Type<
  typeof RollTurnBehaviorEffectSchema
>;
type AudibleEffect = Schema.Schema.Type<typeof AudibleEffectSchema>;
type AreaPushUnsecuredObjects = Schema.Schema.Type<
  typeof AreaPushUnsecuredObjectsSchema
>;
type DamageSourceFilter = Schema.Schema.Type<typeof DamageSourceFilterSchema>;
type AreaScopedEffectAtom = AreaPushUnsecuredObjects;
type AreaDirectEffectAtom = EffectAtom | AreaScopedEffectAtom;
type LandChoiceSpellAccessTier = {
  readonly minimumClassLevel: number;
  readonly spellIds: ReadonlyNonEmptyArray<UnitId>;
};
type ClassLevelPreparedSpellAccessTier = {
  readonly minimumClassLevel: number;
  readonly spellIds: ReadonlyNonEmptyArray<UnitId>;
};
type TransformTargetEffect = Schema.Schema.Type<
  typeof TransformTargetEffectSchema
>;
type AreaAttachment = Schema.Schema.Type<typeof AreaAttachmentSchema>;
type CreatureTargetAttachment = Schema.Schema.Type<
  typeof CreatureTargetAttachmentSchema
>;
type OngoingAttackTargetAttachment = Schema.Schema.Type<
  typeof OngoingAttackTargetAttachmentSchema
>;
type Attachment = Schema.Schema.Type<typeof AttachmentSchema>;
type DcSource = Schema.Schema.Type<typeof DcSourceSchema>;
type CastTimeEffectModeChoice = Schema.Schema.Type<
  typeof CastTimeEffectModeChoiceSchema
>;
type ModifyAcSetBaseEffect = Schema.Schema.Type<
  typeof ModifyAcSetBaseEffectSchema
>;
type ModifyAcSetFloorEffect = Schema.Schema.Type<
  typeof ModifyAcSetFloorEffectSchema
>;
type RollKind = Schema.Schema.Type<typeof RollKindSchema>;

type ReactionTrigger = SurfaceReactionTrigger<UnitId>;

type AttackRollAbilityCheckDisadvantageUntilCasterTurnStart = {
  readonly kind: "modify_roll_advantage";
  readonly mode: "disadvantage";
  readonly on: readonly ["attack_roll", "ability_check"];
  readonly expiresOn: { readonly kind: "caster_turn_start" };
};

type ObjectContactDamageEffect = {
  readonly kind: "object_contact_damage";
  readonly contact: {
    readonly kind: "table_witnessed_physical_contact_with_spell_object";
  };
  readonly damageType: DamageTypeRef;
  readonly amount: DiceAmount;
  readonly holdingOrWearingSave: {
    readonly appliesIf: {
      readonly kind: "table_witnessed_holding_or_wearing_spell_object";
    };
    readonly ability: "con";
    readonly dc: DcSource;
    readonly onSuccess: { readonly kind: "none" };
    readonly onFailure: {
      readonly kind: "drop_if_possible_else_disadvantage";
      readonly dropCapabilityWitness: {
        readonly kind: "table_witnessed_drop_capability";
        readonly subject: "damaged_creature";
        readonly object: "spell_object";
      };
      readonly dropResultWitness: {
        readonly kind: "table_witnessed_drop_result";
        readonly subject: "damaged_creature";
        readonly object: "spell_object";
      };
      readonly fallbackWhen: "object_not_dropped";
      readonly fallback: AttackRollAbilityCheckDisadvantageUntilCasterTurnStart;
    };
  };
};

export type CurseOccurrenceEffect = {
  readonly kind: "curse_occurrence";
  readonly removal: {
    readonly kind: "all_curses_affecting_target_end";
    readonly target: "attached_target";
  };
  readonly options: ReadonlyNonEmptyArray<{
    readonly id: string;
    readonly displayName: string;
    readonly operations: ReadonlyNonEmptyArray<OngoingOperation>;
  }>;
};

type EffectEndTargetState = {
  readonly kind: "effect_end_target_state";
  readonly duration: "end_of_target_next_turn";
  readonly condition: Condition;
  readonly speed: {
    readonly kind: "set_speed";
    readonly feet: 0;
  };
};

type CreatureTypeProtection = {
  readonly kind: "creature_type_protection";
} & CreatureTypeProtectionPolicy;

type EffectAtom =
  | ObjectContactDamageEffect
  | CurseOccurrenceEffect
  | EffectEndTargetState
  | CreatureTypeProtection
  | {
      readonly kind: "damage";
      readonly damageType: DamageTypeRef;
      readonly amount: DiceAmount;
      readonly timing?: "end_of_next_turn";
    }
  | { readonly kind: "half_initial_damage_only" }
  | {
      readonly kind: "conditional_bonus_damage";
      readonly when:
        | {
            readonly kind: "target_creature_type";
            readonly types: ReadonlyNonEmptyArray<CreatureType>;
          }
        | {
            readonly kind: "attack_roll_had_advantage";
          };
      readonly damageType: DamageTypeRef;
      readonly amount: DiceAmount;
    }
  | {
      readonly kind: "conditional_by_current_hp";
      readonly threshold: number;
      readonly comparison: "lte" | "lt" | "gte" | "gt" | "eq";
      readonly onMatch: EffectAtom;
      readonly otherwise?: EffectAtom;
    }
  | { readonly kind: "kill_target" }
  | { readonly kind: "end_current_effect" }
  | { readonly kind: "creature_discerns_illusion" }
  | {
      readonly kind: "repeat_save_for_condition";
      readonly condition: Condition;
      readonly ability: Ability;
      readonly dc: DcSource;
      readonly cadence: "end_of_target_turn";
      readonly onSuccess: "ends_condition";
    }
  | {
      readonly kind: "repeat_save_counter";
      readonly condition: Condition;
      readonly ability: Ability;
      readonly dc: DcSource;
      readonly cadence: "end_of_target_turn";
      readonly appliesCondition?: true;
      readonly successCount: number;
      readonly failureCount: number;
      readonly onSuccessCount: EffectAtom;
      readonly onFailureCount: EffectAtom;
    }
  | {
      readonly kind: "delayed_save";
      readonly condition?: Condition;
      readonly ability: Ability;
      readonly dc: DcSource;
      readonly cadence: "start_of_caster_next_turn";
      readonly onSuccess: EffectAtom;
      readonly onFailure: EffectAtom;
    }
  | {
      readonly kind: "condition_persists_after_full_duration";
      readonly condition: Condition;
      readonly untilEndedBy: string;
    }
  | {
      readonly kind: "heal_hp";
      readonly amount: DiceAmount;
      readonly target: "self" | "target_creature";
    }
  | {
      readonly kind: "grant_rest_benefit";
      readonly benefit: "short_rest";
      readonly target: "target_creature";
    }
  | {
      readonly kind: "spell_recipient_rest_lockout";
      readonly resetBy: "target_finishes_long_rest";
      readonly target: "target_creature";
    }
  | MentalMessageDeliveryEffect
  | WhisperedMessageDeliveryEffect
  | {
      readonly kind: "prevent_hit_point_regain";
      readonly expiresAt: "end_of_caster_next_turn";
    }
  | { readonly kind: "heal_to_max_hp"; readonly target: "target_creature" }
  | {
      readonly kind: "modify_max_hp";
      readonly direction: "increase";
      readonly delta: DiceAmount;
    }
  | {
      readonly kind: "modify_max_hp";
      readonly direction: "decrease";
      readonly delta: DiceAmount;
      readonly floor?: number;
    }
  | { readonly kind: "modify_ac"; readonly delta: DiceDelta }
  | ModifyAcSetBaseEffect
  | {
      readonly kind: "modify_save_dc";
      readonly delta: DiceDelta;
      readonly spellSourceFilter?: { readonly className: ClassName };
    }
  | {
      readonly kind: "apply_condition";
      readonly condition:
        | Condition
        | ReadonlyNonEmptyArray<Condition>
        | {
            readonly kind: "choose";
            readonly from: ReadonlyNonEmptyArray<Condition>;
          };
      readonly duration?:
        | "current_turn"
        | "end_of_next_turn"
        | "end_of_caster_next_turn"
        | "spell_duration"
        | "until_long_rest_or_greater_restoration"
        | "start_of_caster_next_turn"
        /** The next turn of the creature that did it, not of a spell's caster. */
        | "start_of_source_next_turn"
        | Pick<DurationValue, "unit" | "amount">;
    }
  | {
      readonly kind: "apply_condition_while_in_area_or_until_escape";
      readonly condition: "restrained";
    }
  | {
      readonly kind: "suppress_condition_self_end";
      readonly condition: "prone";
    }
  | {
      readonly kind: "restrict_action_usage";
      readonly actions: ReadonlyNonEmptyArray<ActionEconomyKind>;
      readonly whileCondition?: Condition;
      readonly duration?: "current_turn" | "spell_duration";
    }
  | ActionBonusActionChoiceEffect
  | TargetEffectEscapeAction
  | {
      readonly kind: "compelled_target_next_turn";
      readonly execution: "target_next_turn";
      readonly options: CommandTargetNextTurnOptions;
    }
  | ForcedReactionMovement
  | CompelledDashAwayEachTurn
  | CasterDirectedMovement
  | JumpMovementReplacement
  | FeatherFallMitigation
  | AudibleEffect
  | {
      readonly kind: "remove_condition";
      readonly condition:
        | Condition
        | ReadonlyNonEmptyArray<Condition>
        | {
            readonly kind: "choose";
            readonly from: ReadonlyNonEmptyArray<Condition>;
          };
      /**
       * The points the removal spends from the feature's pool of healing, in
       * place of restoring Hit Points (Lay On Hands).
       */
      readonly poolCost?: number;
    }
  | {
      readonly kind: "grant_resistance";
      readonly damageType: DamageTypeRef;
      readonly sourceFilter?: Schema.Schema.Type<
        typeof ResistanceSourceFilterSchema
      >;
    }
  | {
      readonly kind: "reduce_damage_taken";
      readonly amount: DiceAmount;
      readonly damageType?: DamageTypeRef;
    }
  | {
      readonly kind: "share_damage_to_caster";
      readonly amount: "same_as_attached_damage_taken";
    }
  | {
      readonly kind: "retaliatory_damage";
      readonly target: "triggering_attacker";
      readonly damageType: DamageTypeRef;
      readonly amount: DiceAmount;
    }
  | {
      readonly kind: "take_standard_action";
      readonly action: StandardActionKind;
      readonly cost: "included_in_effect";
    }
  | ({
      readonly kind: "grant_alternate_action_cost";
    } & AlternateActionCost)
  | {
      readonly kind: "grant_extra_action";
      readonly restriction: ActionRestriction;
    }
  | { readonly kind: "scale_attack_count"; readonly additional: number }
  | AttackActionAttackCapEffect
  | SomaticSpellFailureChanceEffect
  | RollTurnBehaviorEffect
  | {
      readonly kind: "modify_roll_numeric";
      readonly on: ReadonlyNonEmptyArray<RollKind>;
      readonly delta: DiceDelta;
      readonly weaponFilter?: WeaponFilter;
      readonly abilityFilter?: AbilityFilter;
      readonly skillFilter?:
        | {
            readonly kind: "fixed";
            readonly skills: ReadonlyNonEmptyArray<Skill>;
          }
        | {
            readonly kind: "choice";
            readonly options: ReadonlyNonEmptyArray<Skill>;
          };
      readonly count?: number;
    }
  | { readonly kind: "suppress_movement_trace" }
  | {
      readonly kind: "initiative_swap";
      readonly timing: "immediately_after_initiative_roll";
      readonly ally: "willing_ally_same_combat";
      readonly prohibitedByCondition: "incapacitated";
    }
  | {
      readonly kind: "jack_of_all_trades_ability_check_bonus";
    }
  | {
      readonly kind: "modify_damage_numeric";
      readonly delta: DiceDelta;
      readonly damageSourceFilter?: DamageSourceFilter;
      readonly weaponFilter?: WeaponFilter;
      readonly abilityFilter?: ReadonlyNonEmptyArray<Ability>;
      readonly minimumDamageTotal?: 1;
    }
  | {
      readonly kind: "grant_weapon_attack_enhancement";
      readonly bonus: MagicWeaponEnhancementBonus;
    }
  | {
      readonly kind: "modify_size_category";
      readonly direction: "increase" | "decrease";
      readonly steps: 1;
    }
  | {
      // Change the bearer's size to a named size (SRD 5.2.1
      // character-origins.md, Large Form: "change your size to Large").
      readonly kind: "set_size_category";
      readonly size: Size;
    }
  | {
      readonly kind: "modify_crit_range";
      readonly threshold: number;
      readonly attackRollFilter: "weapon_or_unarmed_strike";
      readonly weaponFilter?: WeaponFilter;
    }
  | {
      readonly kind: "transfer_weapon_bonus_to_ac";
      readonly maxBonus: number;
      readonly from: "attack_and_damage_bonus";
      readonly trigger: "first_attack_roll_each_turn";
      readonly duration: "start_of_next_turn";
      readonly weaponFilter?: WeaponFilter;
    }
  | { readonly kind: "suppress_incoming_critical_hit" }
  | {
      readonly kind: "modify_roll_advantage";
      readonly mode: "advantage" | "disadvantage";
      readonly affects?: "self_roll" | "rolls_against_self";
      readonly on: ReadonlyNonEmptyArray<RollKind>;
      readonly abilityCheckTrigger?: {
        readonly kind: "condition_end";
        readonly condition: Condition;
      };
      readonly spellSourceFilter?: { readonly className: ClassName };
      readonly attackerTypeFilter?: ReadonlyNonEmptyArray<CreatureType>;
      readonly skillFilter?:
        | {
            readonly kind: "fixed";
            readonly skills: ReadonlyNonEmptyArray<Skill>;
          }
        | {
            readonly kind: "choice";
            readonly options: ReadonlyNonEmptyArray<Skill>;
          };
      readonly conditionFilter?: ReadonlyNonEmptyArray<Condition>;
      readonly abilityFilter?: AbilityFilter;
      readonly saveAbilityFilter?: AbilityFilter;
      readonly saveSourceFilter?: SavingThrowSourceFilter;
      readonly contextRangeFeet?: number;
      readonly attackRollTarget?: "caster";
      readonly count?: number;
      readonly expiresOn?:
        | { readonly kind: "target_uses_or_turn_start" }
        | { readonly kind: "end_of_next_turn" }
        | { readonly kind: "caster_turn_start" };
    }
  | {
      readonly kind: "suppress_roll_disadvantage";
      readonly on: ReadonlyNonEmptyArray<RollKind>;
      readonly skillFilter?:
        | {
            readonly kind: "fixed";
            readonly skills: ReadonlyNonEmptyArray<Skill>;
          }
        | {
            readonly kind: "choice";
            readonly options: ReadonlyNonEmptyArray<Skill>;
          };
    }
  | {
      readonly kind: "remove_equipment_requirement";
      readonly requirement: "strength";
    }
  | {
      readonly kind: "modify_speed";
      readonly delta: number;
      readonly unit: "feet";
      readonly scaling?: {
        readonly axis: "class";
        readonly tiers: ReadonlyNonEmptyArray<{
          readonly atLevel: number;
          readonly delta: number;
        }>;
      };
    }
  | { readonly kind: "set_speed"; readonly feet: number }
  | {
      readonly kind: "set_speed_ratio";
      readonly numerator: number;
      readonly denominator: number;
    }
  | ForceMoveEffect
  | { readonly kind: "suspend_target"; readonly until: "end_of_next_turn" }
  | { readonly kind: "fall_at_end_of_next_turn_unless_reapplied" }
  | {
      readonly kind: "force_fall";
      readonly direction: "upward" | "downward";
      readonly maxDistanceFeet?: number;
      readonly impactAsNormalFall?: true;
    }
  | {
      /**
       * A barrier just large enough for its target, which nothing passes in or
       * out, though the creature inside can breathe (Resilient Sphere).
       */
      readonly kind: "enclose_target";
      readonly passage: "nothing_in_or_out";
      readonly damageAcrossBarrier: "none";
      readonly barrierDamage: "immune_to_all_damage";
      readonly breathing: "can_breathe_inside";
      readonly weight: "weightless";
      readonly rolledByEnclosedCreature: {
        readonly cost: "action";
        readonly maxDistance: "half_speed";
      };
      readonly movableBy: "other_creatures";
      readonly destroyedBySpellId: UnitId;
    }
  | {
      readonly kind: "levitate_target";
      readonly initialRiseMaxFeet: 20;
      readonly suspension: "spell_duration";
      readonly targetMovement: {
        readonly allowedBy: "push_or_pull_fixed_object_or_surface_within_reach";
        readonly movementMode: "as_if_climbing";
      };
      readonly casterAltitudeControl: {
        readonly maxDistanceFeet: 20;
        readonly direction: "up_or_down";
        readonly cost: "magic_action_on_caster_turn";
        readonly targetMustRemainWithinSpellRange: true;
      };
      readonly selfAltitudeControl: {
        readonly maxDistanceFeet: 20;
        readonly direction: "up_or_down";
        readonly cost: "part_of_move";
      };
      readonly ending: "float_gently_to_ground_if_aloft";
    }
  | { readonly kind: "grab_fixed_object" }
  | {
      readonly kind: "suspend_in_area";
      readonly location: "top";
      readonly until: "effect_ends";
    }
  | {
      readonly kind: "fall_when_effect_ends";
      readonly direction: "downward";
      readonly unlessCanStopFall?: true;
    }
  | {
      readonly kind: "move_area";
      readonly distanceFeet: number;
      readonly direction: "away_from_caster";
      readonly includeCreaturesInArea?: true;
    }
  | {
      readonly kind: "reduce_area_height";
      readonly amount: DiceAmount;
    }
  | { readonly kind: "end_current_effect_at_area_height_zero" }
  | {
      readonly kind: "ability_check_to_move_in_area";
      readonly ability: "str";
      readonly skill: "athletics";
      readonly dc: DcSource;
      readonly onFailure: "cannot_move";
    }
  | { readonly kind: "fall_to_ground" }
  | { readonly kind: "block_targeting"; readonly scope: string }
  | {
      readonly kind: "choose_new_target_or_lose";
      readonly subject: "triggering_attack_or_spell";
    }
  | { readonly kind: "block_travel"; readonly scope: string }
  | { readonly kind: "end_if_created_in_occupied_space" }
  | { readonly kind: "allow_designated_creatures_safe_passage" }
  | { readonly kind: "object_immune_to_all_damage" }
  | { readonly kind: "object_destroyed_by_spell"; readonly spellId: UnitId }
  | { readonly kind: "cannot_be_dispelled_by_spell"; readonly spellId: UnitId }
  | { readonly kind: "block_ethereal_travel" }
  | {
      readonly kind: "replace_destroyed_object_section_with_area";
      readonly areaLabel: string;
    }
  | {
      readonly kind: "block_projectiles";
      readonly projectile: "ordinary";
      readonly exception?: "giant_or_siege";
    }
  | { readonly kind: "block_gases_and_gaseous_creatures" }
  | {
      readonly kind: "block_flying_movement";
      readonly maxSize: "small";
      readonly includesObjects?: true;
    }
  | {
      readonly kind: "negate_named_effect";
      readonly spellId: UnitId;
      readonly scope: "damage_only" | "all_effects";
    }
  | {
      readonly kind: "negate_triggering_spell";
      readonly maxSpellLevel?: number;
    }
  | { readonly kind: "reflect_triggering_spell" }
  | { readonly kind: "waste_triggering_spell_or_effect" }
  | { readonly kind: "maximize_healing_received" }
  | TransformTargetEffect
  | {
      readonly kind: "end_ongoing_spells";
      readonly maxSpellLevel:
        | number
        | "caster_slot_level"
        | "contested_spell_level";
    }
  | {
      /** Ends every curse on the target, whichever effect laid it. */
      readonly kind: "end_all_curses";
      /** On a cursed magic item, only its owner's Attunement ends. */
      readonly cursedMagicItem: "curse_remains_attunement_ends";
    }
  | { readonly kind: "see_invisible_and_ethereal" }
  | {
      readonly kind: "grant_sense";
      readonly sense: "darkvision" | "blindsight" | "truesight";
      readonly rangeFeet: number;
    }
  | {
      readonly kind: "grant_sense";
      readonly sense: "tremorsense";
      readonly rangeFeet: number;
      /** The sense works only while the bearer is on or touching this. */
      readonly requiresContactWith?: "stone";
    }
  | {
      readonly kind: "modify_sense_range";
      readonly sense: "darkvision" | "blindsight" | "tremorsense" | "truesight";
      readonly grantIfAbsentFeet: number;
      readonly increaseIfPresentFeet: number;
    }
  | {
      readonly kind: "grant_language_understanding";
      readonly scope: "spoken_or_signed" | "spoken_signed_written_literal";
      readonly intelligibleToAnyLanguageKnower: boolean;
      readonly writtenRequiresTouch?: true;
      readonly excludesCodesAndSecretMessages?: true;
    }
  | {
      readonly kind: "grant_creature_communication";
      readonly creatureType: CreatureType;
      readonly includesInfluenceActionOptions: boolean;
    }
  | { readonly kind: "deny_opportunity_attack" }
  | { readonly kind: "grant_temp_hp"; readonly amount: DiceAmount }
  | {
      readonly kind: "prevent_drop_to_0_hp";
      readonly replacementHp: number;
      readonly consumesEffect?: true;
    }
  | {
      readonly kind: "negate_instant_death";
      readonly consumesEffect?: true;
    }
  | { readonly kind: "make_stable" }
  | {
      readonly kind: "revive_dead_creature";
      readonly deathWindow: {
        readonly unit: "minute" | "day";
        readonly amount: number;
      };
      readonly hitPoints: number;
      readonly spiritConsent: "can_refuse";
      readonly excludedDeathCauses?: readonly ["old_age"];
      readonly excludedCreatureTypes?: readonly ["undead"];
      readonly missingBodyParts: "not_restored";
      readonly returningOngoingEffects: {
        readonly conditions: "preserve_if_duration_ongoing";
        readonly magicalContagions: "preserve_if_duration_ongoing";
        readonly curses: "preserve_if_duration_ongoing";
        readonly exhaustion: {
          readonly kind: "reduce_by";
          readonly amount: number;
        };
        readonly attunement: "ends";
      };
    }
  | { readonly kind: "grant_condition_immunity"; readonly condition: Condition }
  | {
      readonly kind: "suppress_condition_benefit";
      readonly condition: Condition;
    }
  | {
      readonly kind: "grant_damage_immunity";
      readonly damageType: Schema.Schema.Type<typeof DamageTypeSchema>;
    }
  | { readonly kind: "block_max_hp_reduction" }
  | { readonly kind: "ignore_difficult_terrain" }
  // "Spells and other magical effects" is the source these two block;
  // nonmagical Speed reductions and conditions stay.
  | { readonly kind: "block_magical_speed_reduction" }
  | {
      readonly kind: "block_magical_condition";
      readonly condition: Condition;
    }
  | {
      readonly kind: "escape_nonmagical_restraints";
      readonly movementCostFeet: number;
    }
  | {
      readonly kind: "set_ability_score";
      readonly ability: Ability;
      readonly value: number;
      readonly mode: "set" | "floor";
    }
  | {
      readonly kind: "modify_ability_score";
      readonly ability: Ability;
      readonly delta: number;
      readonly minimum?: number;
      readonly maximum?: number;
    }
  | {
      readonly kind: "modify_proficiency_bonus";
      readonly delta: number;
      readonly minimum?: number;
      readonly maximum?: number;
    }
  | {
      readonly kind: "detect";
      readonly property: DetectionProperty;
      readonly radiusFeet: number;
    }
  | {
      readonly kind: "magical_identity_mask";
      readonly creatureBranch: {
        readonly chosenCreatureType: "other_than_actual_type";
        readonly treatedAsBy: "spells_and_magical_effects";
      };
      readonly objectBranch: {
        readonly auraAppearance: "nonmagical_magical_or_chosen_school";
        readonly observedBy: "spells_and_magical_effects_detecting_magical_auras";
      };
    }
  | {
      readonly kind: "locate_kind";
      readonly subjectKinds: ReadonlyNonEmptyArray<LocateKindSubject>;
      readonly maxDistanceFeet: number;
      readonly match: "closest";
      readonly query: "described_or_named_specific_kind";
      readonly result: "direction_and_distance";
    }
  | {
      readonly kind: "object_location_sense";
      readonly searchModes: ObjectLocationSenseSearchModes;
      readonly maxDistanceFeet: number;
      readonly result: "direction_to_location_and_movement";
      readonly blockedBy: "any_thickness_of_lead_direct_path";
    }
  | Schema.Schema.Type<typeof CreatureLocationSenseEffectSchema>
  | { readonly kind: "block_divination_targeting_and_scrying_perception" }
  | Schema.Schema.Type<typeof DivinationOmenEffectSchema>
  | Schema.Schema.Type<typeof DivinationQuestionAnswerEffectSchema>
  | Schema.Schema.Type<typeof PlanarEntityAnswersEffectSchema>
  | CourierTaskEffect
  | Schema.Schema.Type<typeof EtherealPhaseEffectSchema>
  | {
      readonly kind: "grant_speed";
      readonly speedKind: "fly" | "swim" | "climb" | "burrow";
      readonly feet: number | Schema.Schema.Type<typeof LinkedSpeedSchema>;
      readonly hover?: boolean;
    }
  | LiquidSurfaceTraversal
  | { readonly kind: "ignore_web_restrictions" }
  | { readonly kind: "alter_item_kind"; readonly newKind: string }
  | {
      readonly kind: "natural_weapons";
      readonly damageType: AlterSelfNaturalWeaponGrowthDamageTypeChoice;
      readonly damageDie: 6;
      readonly replacesAbility: "str";
      readonly attackRollAbility: "spellcasting";
      readonly damageRollAbility: "spellcasting";
    }
  | { readonly kind: "water_breathing" }
  | {
      readonly kind: "teleport";
      readonly maxFeet: number;
      readonly destination: "unoccupied_visible_space";
    }
  | {
      /**
       * A mount's teleport to a space it needn't see (Fey Step): "The
       * description of a teleportation effect tells you if you must see the
       * teleportation's destination."
       */
      readonly kind: "teleport";
      readonly maxFeet: number;
      readonly destination: "unoccupied_space";
      /** The one the teleporting creature takes along. */
      readonly transports: "rider";
    }
  | {
      /**
       * A teleport to a space its caster sees, visualizes or describes, which
       * can bring one willing creature (Dimension Door).
       */
      readonly kind: "teleport";
      readonly maxFeet: number;
      readonly destination: "seen_visualized_or_described_space";
      readonly companion: {
        readonly disposition: "willing";
        readonly withinFeet: number;
        readonly arrivesWithinFeet: number;
      };
      /**
       * Each creature teleporting takes this damage, and the teleport fails,
       * when any of them would arrive in a space a creature occupies or
       * objects completely fill.
       */
      readonly blockedArrivalDamage: {
        readonly expr: Schema.Schema.Type<typeof DiceExprSchema>;
        readonly damageType: Schema.Schema.Type<typeof DamageTypeSchema>;
      };
    }
  | {
      readonly kind: "transport_exile";
      readonly destination: ExileDestination;
      /**
       * Creatures of these types don't come back when the spell lasts its full
       * duration: they go to a plane associated with their creature type
       * (Banishment). Every other target reappears when the spell ends.
       */
      readonly afterFullDuration?: {
        readonly creatureTypes: ReadonlyNonEmptyArray<CreatureType>;
        readonly destination: "plane_associated_with_creature_type";
      };
    }
  | SpellGrantedWeaponAttack
  | SpellWeaponAttackOverride
  | {
      readonly kind: "container_storage";
      readonly storage: ContainerStorageProfile;
    }
  | ExtradimensionalSpaceEffect
  | {
      readonly kind: "create_sensor";
      readonly visibility: "invisible";
      readonly durability: "invulnerable";
      readonly sensorSenses?: ReadonlyNonEmptyArray<{
        readonly kind:
          | "darkvision"
          | "blindsight"
          | "tremorsense"
          | "truesight";
        readonly rangeFeet: number;
      }>;
    }
  | {
      readonly kind: "remote_perception";
      readonly senses: ReadonlyNonEmptyArray<"seeing" | "hearing">;
      readonly switchCost?: "bonus_action";
    }
  | {
      readonly kind: "emit_bright_and_dim_illumination";
      readonly brightRadiusFeet: number;
      readonly dimAdditionalFeet: number;
      /** The Bright Light is sunlight. */
      readonly sunlight?: true;
    }
  | {
      readonly kind: "emit_bright_illumination";
      readonly radiusFeet: number;
    }
  | {
      readonly kind: "emit_dim_illumination";
      readonly radiusFeet: number;
    }
  | {
      readonly kind: "emit_dim_illumination_until_end_of_caster_next_turn";
      readonly radiusFeet: number;
    }
  | {
      readonly kind: "spell_created_held_object";
      readonly heldBy: "caster";
      readonly requirements: ReadonlyNonEmptyArray<
        Schema.Schema.Type<typeof SpellCreatedHeldObjectRequirementSchema>
      >;
      readonly disappearsWhen: ReadonlyNonEmptyArray<
        Schema.Schema.Type<
          typeof SpellCreatedHeldObjectDisappearanceTriggerSchema
        >
      >;
      readonly reEvoke: {
        readonly cost: { readonly kind: "bonus_action" };
        readonly requirements: ReadonlyNonEmptyArray<
          Schema.Schema.Type<typeof SpellCreatedHeldObjectRequirementSchema>
        >;
      };
    }
  | ({ readonly kind: "grant_feat" } & (
      | {
          readonly category:
            | "general"
            | "fighting_style"
            | "epic_boon"
            | "origin";
          readonly openFallback?: "any_qualifying_feat";
        }
      | {
          readonly categories: ReadonlyNonEmptyArray<
            "general" | "fighting_style" | "epic_boon" | "origin"
          >;
          readonly openFallback?: "any_qualifying_feat";
        }
    ))
  | {
      readonly kind: "grant_proficiency";
      readonly proficiency: Schema.Schema.Type<typeof ProficiencyGrantSchema>;
    }
  | {
      readonly kind: "grant_expertise";
      readonly choiceCount: ClassLevelChoiceCount;
      readonly skills:
        | {
            readonly kind: "owned_skill_proficiencies_without_expertise";
          }
        | {
            readonly kind: "listed_owned_skill_proficiencies_without_expertise";
            readonly skills: ReadonlyNonEmptyArray<Skill>;
          };
    }
  | {
      readonly kind: "grant_language";
      readonly languageId: string;
    }
  | {
      readonly kind: "grant_hidden_language_messages";
      readonly languageId: string;
      readonly message: {
        readonly kind: "hidden_language_message";
      };
      readonly spotting: {
        readonly languageKnowers: "automatic";
        readonly others: {
          readonly ability: "int";
          readonly skill: "investigation";
          readonly dc: 15;
        };
      };
      readonly deciphering: {
        readonly withoutLanguageRequires: "magic";
      };
    }
  | {
      readonly kind: "grant_language_choice";
      readonly source: "character_creation_language_tables";
      readonly count: number;
    }
  | {
      readonly kind: "grant_spell_access";
      readonly spellId: UnitId;
      readonly mode: Schema.Schema.Type<typeof SpellAccessModeSchema>;
      readonly dcOverride?: DcSource;
      readonly areaOverride?: AreaShapeSpec;
      readonly targetRestriction?: Schema.Schema.Type<
        typeof GrantedSpellTargetRestrictionSchema
      >;
      readonly durationOverride?: Schema.Schema.Type<
        typeof GrantedSpellDurationOverrideSchema
      >;
    }
  | {
      readonly kind: "grant_spell_access_choice";
      readonly spellList: ClassSpellListName;
      readonly spellLevel: Schema.Schema.Type<typeof SpellLevelSchema>;
      readonly mode: Schema.Schema.Type<typeof SpellAccessModeSchema>;
      readonly count: number;
      readonly replacement?: {
        readonly trigger: "class_level_gain";
        readonly replacementCount: number;
      };
    }
  | {
      readonly kind: "grant_class_level_prepared_spell_access";
      readonly tiers: ReadonlyNonEmptyArray<ClassLevelPreparedSpellAccessTier>;
    }
  | {
      readonly kind: "grant_land_choice_prepared_spell_access";
      readonly choice: {
        readonly kind: "druid_circle_land";
        readonly trigger: "long_rest";
      };
      readonly spellsByLand: {
        readonly arid: ReadonlyNonEmptyArray<LandChoiceSpellAccessTier>;
        readonly polar: ReadonlyNonEmptyArray<LandChoiceSpellAccessTier>;
        readonly temperate: ReadonlyNonEmptyArray<LandChoiceSpellAccessTier>;
        readonly tropical: ReadonlyNonEmptyArray<LandChoiceSpellAccessTier>;
      };
    }
  | {
      readonly kind: "grant_spell_free_casts";
      readonly spellId: UnitId;
      readonly count:
        | number
        | {
            readonly kind: "proficiency_bonus";
          };
      readonly resetCadence: "long_rest" | "short_or_long_rest";
      readonly casterSavingThrow?: {
        readonly scope: "patron_contact";
        readonly outcome: "automatic_success";
      };
      readonly scaling?: {
        readonly axis: "class";
        readonly tiers: ReadonlyNonEmptyArray<{
          readonly atLevel: number;
          readonly count: number;
        }>;
      };
    }
  | {
      readonly kind: "grant_die_token";
      readonly die: DiceAmount;
      readonly trigger: "failed_d20_test";
      readonly duration: { readonly unit: "hour"; readonly amount: number };
      readonly maxHeld: number;
    }
  | {
      readonly kind: "grant_bonus_action_attack";
      readonly attack: "unarmed_strike";
    }
  | {
      readonly kind: "grant_unarmed_strike_damage_type_choice";
      readonly damageTypeChoice: readonly ["force", "unarmed_strike_normal"];
    }
  | {
      readonly kind: "replace_damage_die";
      readonly die: DiceAmount;
      readonly scope: "unarmed_or_monk_weapon";
    }
  | {
      readonly kind: "substitute_ability_for_rolls";
      readonly use: Ability;
      readonly replaces: Ability;
      readonly on: ReadonlyNonEmptyArray<
        "attack_roll" | "damage_roll" | "unarmed_strike_save_dc"
      >;
      readonly scope: "unarmed_or_monk_weapon";
    }
  | {
      readonly kind: "offer_ability_substitution_for_ability_checks";
      readonly use: Ability;
      readonly skillFilter: {
        readonly kind: "fixed";
        readonly skills: ReadonlyNonEmptyArray<Skill>;
      };
      readonly requiredActiveFeature?: {
        readonly kind: "class_feature";
        readonly unitId: UnitId;
      };
    }
  | {
      readonly kind: "offer_ability_substitution_for_jump_distance";
      readonly use: Ability;
      readonly replaces: Ability;
    }
  | {
      readonly kind: "composite";
      readonly effects: ReadonlyNonEmptyArray<EffectAtom>;
    }
  | {
      readonly kind: "choose_effect_mode";
      readonly label: string;
      readonly options: ReadonlyNonEmptyArray<{
        readonly id: string;
        readonly displayName: string;
        readonly effects: ReadonlyNonEmptyArray<OngoingEffect>;
      }>;
    }
  | { readonly kind: "block_reanimation" }
  | { readonly kind: "ignite_objects"; readonly filter: ObjectFilter }
  | Schema.Schema.Type<typeof StoneShapingEffectSchema>
  | {
      readonly kind: "create_object";
      readonly maxSize: Size;
      readonly shape?: AreaShapeSpec;
      readonly consumable?: true;
      readonly durability?: CreatedObjectDurability;
    }
  | {
      readonly kind: "create_illusion";
      readonly maxSize: Size;
      readonly channels: ReadonlyNonEmptyArray<IllusionSensoryChannel>;
    }
  | {
      readonly kind: "create_phantasmal_illusion";
      readonly maxCubeSideFeet: 10;
      readonly channels: ReadonlyNonEmptyArray<IllusionSensoryChannel>;
      readonly perception: "target_only";
      readonly rationalization: "treat_illogical_outcomes_as_real";
    }
  | { readonly kind: "force_drop_item" }
  | { readonly kind: "move_object"; readonly maxDistanceFeet: number }
  | { readonly kind: "pull_object_away"; readonly maxDistanceFeet: number }
  | { readonly kind: "manipulate_object" }
  | { readonly kind: "break_concentration" }
  | {
      readonly kind: "damage_structure";
      readonly amount: DiceAmount;
      readonly damageType: DamageTypeRef;
      readonly structureContact: "ground_in_area";
    }
  | {
      readonly kind: "collapse_structure";
      readonly trigger: "structure_drops_to_0_hp";
    }
  | {
      readonly kind: "bury_in_rubble";
      readonly escape: {
        readonly kind: "ability_check";
        readonly ability: "str";
        readonly skill: "athletics";
        readonly dc: number;
        readonly action: "action";
      };
    }
  | { readonly kind: "bond_objects" }
  | { readonly kind: "lock_object"; readonly password?: string }
  | { readonly kind: "release_object_access"; readonly mundaneLockLimit: 1 }
  | {
      readonly kind: "suppress_arcane_lock";
      readonly duration: { readonly unit: "minute"; readonly amount: 10 };
      readonly allowsOpenClose: true;
    }
  | {
      readonly kind: "reposition_attachment";
      readonly maxMoveFeet?: number;
      readonly destination?: {
        readonly kind:
          | "visible_unoccupied_space"
          | "visible_space"
          | "spot_within_spell_range";
        readonly chooser: "caster";
      };
    }
  | { readonly kind: "area_is_difficult_terrain" }
  | { readonly kind: "area_emits_dim_light" }
  | { readonly kind: "area_is_lightly_obscured" }
  | { readonly kind: "area_is_heavily_obscured" }
  | { readonly kind: "douse_exposed_flames" }
  | { readonly kind: "area_is_magical_darkness" }
  | {
      readonly kind: "area_of_silence";
      readonly soundBoundary: "blocks_creation_and_passage";
      readonly appliesWhen: "entirely_inside_area";
      readonly grantsDamageImmunity: "thunder";
      readonly imposesCondition: "deafened";
      readonly preventsSpellComponent: "verbal";
    }
  | {
      readonly kind: "truthfulness_constraint";
      readonly prohibitedCommunication: "deliberate_lie";
      readonly appliesWhile: "in_spell_area";
      readonly targetAwareness: "aware_of_spell";
      readonly allowedResponse: "evasive_or_silent_truthful";
    }
  | { readonly kind: "reveal_save_outcome_to_caster" }
  | {
      readonly kind:
        | "end_overlapping_spell_created_bright_or_dim_light"
        | "end_overlapping_spell_created_darkness";
      readonly maxSpellLevel: typeof SpellLevelSchema.Type;
    }
  | {
      readonly kind: "area_anchor_or_layering_requirement";
      readonly anchor: {
        readonly kind: "between_solid_masses";
        readonly count: 2;
      };
      readonly layering: {
        readonly kind: "across_surface";
        readonly surfaces: readonly ["floor", "wall", "ceiling"];
        readonly flatSurfaceDepthFeet: 5;
      };
      readonly unmetOutcome: {
        readonly kind: "collapse_and_end_effect";
        readonly timing: "start_of_caster_next_turn";
      };
    }
  | {
      readonly kind: "area_section_burns_away";
      readonly section: { readonly kind: "cube"; readonly sideFeet: 5 };
      readonly exposure: "fire";
      readonly burnsAwayAfter: { readonly unit: "round"; readonly amount: 1 };
      readonly creatureStartsTurnInFireDamage: {
        readonly damageType: "fire";
        readonly amount: DiceAmount;
      };
    }
  | { readonly kind: "area_has_strong_wind" }
  | { readonly kind: "prevent_ranged_weapon_attacks" }
  | {
      readonly kind: "area_movement_cost_multiplier";
      readonly multiplier: number;
      readonly appliesTo: "any_movement" | "toward_source";
    }
  | {
      readonly kind: "plant_enrichment";
      readonly duration: { readonly unit: "day"; readonly amount: number };
      readonly harvestYieldMultiplier: number;
      readonly benefitLimit: {
        readonly kind: "one_application_per_year";
      };
    }
  | { readonly kind: "grant_cover"; readonly cover: "three_quarters" }
  | { readonly kind: "block_line_of_sight" }
  | {
      readonly kind: "prevent_creature_passage";
      readonly exceptCreatureTypes: ReadonlyNonEmptyArray<CreatureType>;
      readonly allowsThroughBarrier: ReadonlyNonEmptyArray<
        "spells" | "ranged_attacks" | "reach_weapon_attacks"
      >;
    }
  | { readonly kind: "prevent_spellcasting_and_magic_actions" }
  | { readonly kind: "prevent_magical_ranged_attacks" }
  | { readonly kind: "block_magical_targeting_and_aoe" }
  | { readonly kind: "block_teleport_and_planar_travel" }
  | { readonly kind: "suppress_magic_items" }
  | {
      readonly kind: "suppress_ongoing_magic_effects";
      readonly exceptSources: ReadonlyNonEmptyArray<"artifact" | "deity">;
      readonly suppressedTimeCountsAgainstDuration: true;
    }
  | {
      readonly kind: "ordered_barrier_layers";
      readonly layers: ReadonlyNonEmptyArray<{
        readonly order: number;
        readonly label: string;
        readonly save?: {
          readonly ability: Ability;
          readonly dc: DcSource;
          readonly onFail: EffectAtom;
          readonly onSuccess: SaveSuccessOutcome;
        };
        readonly passiveEffects?: ReadonlyNonEmptyArray<EffectAtom>;
        readonly destroyedBy: string;
      }>;
    }
  | { readonly kind: "allow_reaction_stand_up" }
  | {
      readonly kind: "revert_shape_shift_to_true_form";
      readonly onlyIfTargetIsShapeShifted: true;
    }
  | {
      readonly kind: "suppress_shape_shifting_while_in_area";
      readonly onlyIfTargetIsShapeShifted: true;
    }
  | { readonly kind: "none" };

type SaveSuccessOutcome = { readonly kind: "half_damage" } | EffectAtom;

type RepeatSaveSpec = Schema.Schema.Type<typeof RepeatSaveSpecSchema>;
type RandomTableRoll = Schema.Schema.Type<typeof RandomTableRollSchema>;

type RandomTableOutcome = {
  readonly min: number;
  readonly max: number;
  readonly label: string;
  readonly phases?: ReadonlyNonEmptyArray<ActivationPhase>;
};

type OngoingRandomTableOutcome = {
  readonly min: number;
  readonly max: number;
  readonly label: string;
  readonly effects?: ReadonlyNonEmptyArray<OngoingEffect>;
};

type ContinuationPredicate = {
  readonly kind: "damage_roll_has_duplicate_faces";
  readonly minimumMultiplicity: 2;
};

type ContinuationLimit =
  | { readonly kind: "max_leaps_from_slot_level" }
  | { readonly kind: "exclude_already_targeted_in_same_cast" };

type PhaseContinuation = {
  readonly kind: "repeat";
  readonly when: ContinuationPredicate;
  readonly limits: ReadonlyNonEmptyArray<ContinuationLimit>;
  readonly next: ReadonlyNonEmptyArray<ActivationPhase>;
};

type SaveGateTargetAutoSuccessPredicate = Schema.Schema.Type<
  typeof SaveGateTargetAutoSuccessPredicateSchema
>;
type AnySaveGateTargetAutoSuccessPredicate = Schema.Schema.Type<
  typeof AnySaveGateTargetAutoSuccessPredicateSchema
>;
type SaveGateTargetAutoFailurePredicate = Schema.Schema.Type<
  typeof SaveGateTargetAutoFailurePredicateSchema
>;
type CourierTaskEffect = Schema.Schema.Type<typeof CourierTaskEffectSchema>;

type ActivationPhase =
  | {
      readonly kind: "attack_roll";
      readonly attachment: Attachment;
      readonly attackKind: "ranged_spell_attack" | "melee_spell_attack";
      readonly onHit: ReadonlyNonEmptyArray<EffectAtom>;
      readonly onMiss: ReadonlyNonEmptyArray<EffectAtom>;
      readonly continue?: PhaseContinuation;
    }
  | {
      readonly kind: "save_gate";
      readonly attachment: Attachment;
      readonly ability: Ability;
      readonly dc: DcSource;
      readonly onFail: EffectAtom;
      readonly onSuccess: SaveSuccessOutcome;
      readonly repeatSaves?: ReadonlyNonEmptyArray<RepeatSaveSpec>;
      readonly autoSuccessIfCasterSlotGte?: "triggering_spell_level";
      readonly autoSuccessIfTarget?: never;
      readonly autoFailIfTarget?: SaveGateTargetAutoFailurePredicate;
      readonly saveAppliesIf?: "unwilling_target" | "unwilling_creature_target";
      readonly saveCoverBenefit?: SaveCoverBenefitDenial;
      readonly usageLimit?: UsageLimit;
    }
  | {
      readonly kind: "save_gate";
      readonly attachment: CreatureTargetAttachment;
      readonly ability: Ability;
      readonly dc: DcSource;
      readonly onFail: EffectAtom;
      readonly onSuccess: SaveSuccessOutcome;
      readonly repeatSaves?: ReadonlyNonEmptyArray<RepeatSaveSpec>;
      readonly autoSuccessIfCasterSlotGte?: "triggering_spell_level";
      readonly autoSuccessIfTarget: SaveGateTargetAutoSuccessPredicate;
      readonly saveAppliesIf?: "unwilling_target" | "unwilling_creature_target";
      readonly saveCoverBenefit?: SaveCoverBenefitDenial;
      readonly usageLimit?: UsageLimit;
    }
  | {
      readonly kind: "save_gate";
      readonly attachment: AreaAttachment;
      readonly ability: Ability;
      readonly dc: DcSource;
      readonly onFail: EffectAtom;
      readonly onSuccess: SaveSuccessOutcome;
      readonly repeatSaves?: ReadonlyNonEmptyArray<RepeatSaveSpec>;
      readonly autoSuccessIfCasterSlotGte?: "triggering_spell_level";
      readonly autoSuccessIfTarget: AnySaveGateTargetAutoSuccessPredicate;
      readonly saveAppliesIf?: "unwilling_target" | "unwilling_creature_target";
      readonly saveCoverBenefit?: SaveCoverBenefitDenial;
      readonly usageLimit?: UsageLimit;
    }
  | {
      readonly kind: "ability_check_gate";
      readonly attachment: Attachment;
      readonly ability: SpellcastingAbilityCheckAbility;
      readonly skill?: Skill;
      readonly dc: number;
      readonly onPass: EffectAtom;
      readonly onFail?: EffectAtom;
      readonly autoSuccessIfCasterSlotGte?: "target_spell_level";
    }
  | {
      readonly kind: "random_table";
      readonly roll: RandomTableRoll;
      readonly outcomes: ReadonlyNonEmptyArray<RandomTableOutcome>;
    }
  | {
      readonly kind: "direct";
      readonly attachment: AreaAttachment;
      readonly effects: ReadonlyNonEmptyArray<AreaDirectEffectAtom>;
      readonly mode?: CastTimeEffectModeChoice;
    }
  | {
      readonly kind: "direct";
      readonly attachment: Attachment;
      readonly effects?: ReadonlyNonEmptyArray<EffectAtom>;
      readonly mode?: CastTimeEffectModeChoice;
    };

type OngoingEffect =
  | EffectAtom
  | {
      readonly kind: "random_table";
      readonly roll: RandomTableRoll;
      readonly outcomes: ReadonlyNonEmptyArray<OngoingRandomTableOutcome>;
    }
  | {
      readonly kind: "save_gate";
      readonly attachment?: AreaAttachment;
      readonly ability: Ability;
      readonly dc: DcSource;
      readonly onFail: EffectAtom;
      readonly onSuccess: SaveSuccessOutcome;
      readonly targetVisibility?: "caster_can_see";
      readonly saveApplication?: {
        readonly kind: "caster_may_force_target_save";
      };
      readonly target?: Schema.Schema.Type<
        typeof SpatialManifestationTargetSchema
      >;
    }
  | {
      readonly kind: "ability_check_gate";
      readonly ability: SpellcastingAbilityCheckAbility;
      readonly skill?: Skill;
      readonly dc: DcSource;
      readonly onPass: EffectAtom;
      readonly onFail?: EffectAtom;
    }
  | {
      readonly kind: "attack_roll";
      readonly attachment?: OngoingAttackTargetAttachment;
      readonly attackKind: "ranged_spell_attack" | "melee_spell_attack";
      readonly onHit: ReadonlyNonEmptyArray<EffectAtom>;
      readonly onMiss: ReadonlyNonEmptyArray<EffectAtom>;
    }
  | {
      readonly kind: "composite_ongoing";
      readonly effects: ReadonlyNonEmptyArray<OngoingEffect>;
    }
  | ModifyAcSetFloorEffect;

type OngoingOperation = {
  readonly trigger: Schema.Schema.Type<typeof OngoingTriggerSchema>;
  readonly predicate?: Schema.Schema.Type<typeof OngoingPredicateSchema>;
  readonly targetLimit?: {
    readonly count: number;
    readonly distinct: true;
    readonly targetTypes: ReadonlyNonEmptyArray<"creature" | "object">;
  };
  readonly effect: OngoingEffect;
  readonly usageLimit?: UsageLimit;
};

type OngoingEffectMechanicsOperation = Omit<OngoingOperation, "effect"> & {
  readonly effect: OngoingEffect | CreatureTypeWard;
};

type OngoingSpecialFunction =
  | {
      readonly kind: "end_source_scoped_relevant_effects";
      readonly action: "magic";
      readonly target: { readonly kind: "touched_creature" };
      readonly conditions: ReadonlyNonEmptyArray<Condition>;
      readonly possession: "included";
    }
  | {
      readonly kind: "dismiss_creature_to_home_plane";
      readonly action: "magic";
      readonly target: {
        readonly kind: "visible_creature_within_feet";
        readonly feet: number;
      };
      readonly save: {
        readonly ability: "cha";
        readonly dc: DcSource;
        readonly onFailure: {
          readonly kind: "send_to_home_plane_if_not_already_there";
          readonly creatureTypeDestinationOverrides: ReadonlyNonEmptyArray<
            | {
                readonly creatureType: "undead";
                readonly destination: "shadowfell";
              }
            | { readonly creatureType: "fey"; readonly destination: "feywild" }
          >;
        };
      };
    };

type CreatureTypeWard = {
  readonly kind: "creature_type_ward";
  readonly specialFunctions: ReadonlyNonEmptyArray<OngoingSpecialFunction>;
} & CreatureTypeProtectionPolicy;

export const ReactionTriggerSchema: Schema.Codec<
  ReactionTrigger,
  unknown,
  never,
  never
> = Schema.suspend(
  (): Schema.Codec<ReactionTrigger, unknown, never, never> =>
    Schema.Union([
      Schema.Struct({
        kind: Schema.Literal(STAT_BLOCK_REACTION_TRIGGER_HIT_BY_ATTACK_ROLL),
        weaponFilter: optionalExact(WeaponFilterSchema),
      }),
      Schema.Struct({
        kind: Schema.Literal(
          STAT_BLOCK_REACTION_TRIGGER_TAKES_DAMAGE_FROM_CREATURE,
        ),
        requiresVisibleCreature: optionalExact(Schema.Literal(true)),
        rangeFeet: optionalExact(Schema.Finite),
      }),
      Schema.Struct({
        kind: Schema.Literal(
          STAT_BLOCK_REACTION_TRIGGER_SELF_OR_VISIBLE_CREATURE_FALLS,
        ),
        rangeFeet: Schema.Literal(STAT_BLOCK_REACTION_FALL_RANGE_FEET),
      }),
      Schema.Struct({
        kind: Schema.Literal(
          STAT_BLOCK_REACTION_TRIGGER_TARGETED_BY_NAMED_SPELL,
        ),
        spellId: surfaceReference(Schema.String, "spell-reference"),
      }),
      Schema.Struct({
        kind: Schema.Literal(STAT_BLOCK_REACTION_TRIGGER_CREATURE_CASTS_SPELL),
        components: nonEmpty(
          Schema.Literals(STAT_BLOCK_REACTION_SPELL_COMPONENTS),
        ),
        spellLevelAtMost: optionalExact(SpellLevelSchema),
        requiresVisibleCaster: optionalExact(Schema.Literal(true)),
      }),
      Schema.Struct({
        kind: Schema.Literal(STAT_BLOCK_REACTION_TRIGGER_SPELL_SAVE_OUTCOME),
        outcome: Schema.Literals(STAT_BLOCK_REACTION_SPELL_SAVE_OUTCOMES),
        spellLevelAtMost: optionalExact(SpellLevelSchema),
        spellSchool: optionalExact(SpellSchoolSchema),
        spellTargetsOnlySelf: optionalExact(Schema.Literal(true)),
        spellHasNoAreaOfEffect: optionalExact(Schema.Literal(true)),
      }),
      Schema.Struct({
        kind: Schema.Literal(STAT_BLOCK_REACTION_TRIGGER_ANY_OF),
        triggers: nonEmpty(ReactionTriggerSchema),
      }),
    ]),
).pipe(Schema.annotate({ identifier: "ReactionTrigger" }));

/**
 * A Bonus Action spell its caster takes immediately after hitting with one of
 * their attacks, such as Divine Smite's "immediately after hitting a target
 * with a Melee weapon or an Unarmed Strike": the hit, and the attacks it
 * fires for.
 */
export const BonusActionTriggerSchema = AttackHitTriggerSchema;

export const CastingTimeSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("action"),
    ritual: optionalExact(Schema.Literal(true)),
  }),
  Schema.Struct({
    kind: Schema.Literal("bonus_action"),
    trigger: optionalExact(BonusActionTriggerSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("reaction"),
    trigger: ReactionTriggerSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("minutes"),
    amount: Schema.Number.pipe(
      Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
    ),
    ritual: Schema.Boolean,
  }),
  Schema.Struct({
    kind: Schema.Literal("hours"),
    amount: Schema.Number.pipe(
      Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
    ),
    ritual: Schema.Boolean,
  }),
]);

export const RangeSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("self") }),
  Schema.Struct({ kind: Schema.Literal("touch") }),
  Schema.Struct({ kind: Schema.Literal("unlimited") }),
  Schema.Struct({
    kind: Schema.Literal("point"),
    feet: Schema.Union([DistanceFeet, thresholdTiers(DistanceFeet)]),
  }),
]);

export const MaterialComponentSchema = Schema.Struct({
  kind: Schema.Literal("paired_worn_items"),
  itemKind: Schema.Literal("ring"),
  material: Schema.Literal("platinum"),
  minimumValueGpEach: PositiveIntegerSchema,
  wornBy: Schema.Tuple([Schema.Literal("caster"), Schema.Literal("target")]),
  requiredFor: Schema.Literal("spell_duration"),
});

const GenericComponentsSchema = Schema.Struct({
  v: Schema.Boolean,
  s: Schema.Boolean,
  m: Schema.Union([Schema.Literal(false), surfaceExactProse(Schema.String)]),
  materialCostGp: optionalExact(Schema.Finite),
  materialConsumed: optionalExact(Schema.Literal(true)),
});

const StructuredMaterialComponentsSchema = Schema.Struct({
  v: Schema.Boolean,
  s: Schema.Boolean,
  m: MaterialComponentSchema,
});

export const ComponentsSchema = Schema.Union([
  GenericComponentsSchema,
  StructuredMaterialComponentsSchema,
]);

export const DurationEndTriggerSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("target_makes_attack_roll") }),
  Schema.Struct({ kind: Schema.Literal("target_deals_damage") }),
  Schema.Struct({ kind: Schema.Literal("target_casts_spell") }),
  Schema.Struct({ kind: Schema.Literal("target_dons_armor") }),
  Schema.Struct({ kind: Schema.Literal("target_damaged_by_caster_or_ally") }),
  Schema.Struct({ kind: Schema.Literal("target_takes_damage") }),
  // "if the suggested activity can be completed in a shorter time, the spell
  // ends for the target upon completing it."
  Schema.Struct({
    kind: Schema.Literal("target_completes_suggested_activity"),
  }),
  Schema.Struct({ kind: Schema.Literal("caster_recasts_spell") }),
  Schema.Struct({ kind: Schema.Literal("caster_drops_to_0_hp") }),
  Schema.Struct({ kind: Schema.Literal("attached_bond_exceeds_range") }),
  Schema.Struct({
    kind: Schema.Literal("spell_cast_again_on_connected_creature"),
  }),
  Schema.Struct({ kind: Schema.Literal("area_dispersed_by_strong_wind") }),
  Schema.Struct({ kind: Schema.Literal("caster_lets_go_of_attached_weapon") }),
  // "The guardian vanishes when it has dealt a total of 60 damage."
  Schema.Struct({
    kind: Schema.Literal("spell_has_dealt_total_damage"),
    amount: PositiveIntegerSchema,
  }),
  // "until the two of you are more than 300 feet apart from each other."
  Schema.Struct({
    kind: Schema.Literal("caster_separated_from_spatial_manifestation"),
    beyondFeet: PositiveIntegerSchema,
  }),
]);

export const TimedPermanentAfterSchema = Schema.Struct({
  kind: Schema.Literal("repeated_casts"),
  cadence: Schema.Literal("daily"),
  count: PositiveIntegerSchema,
  target: Schema.Literal("same_target"),
  endsOn: nonEmpty(Schema.Literal("dispel")),
});

type DurationEndTrigger = Schema.Schema.Type<typeof DurationEndTriggerSchema>;
type TimedPermanentAfter = Schema.Schema.Type<typeof TimedPermanentAfterSchema>;
type DurationBranch =
  | { readonly kind: "instantaneous" }
  | {
      readonly kind: "concentration";
      readonly upTo: DurationValue;
      readonly earlyEnd?: ReadonlyNonEmptyArray<DurationEndTrigger>;
      readonly permanentIfMaintainedFull?: true;
    }
  | {
      readonly kind: "timed";
      readonly value: DurationValue;
      readonly earlyEnd?: ReadonlyNonEmptyArray<DurationEndTrigger>;
      readonly permanentAfter?: TimedPermanentAfter;
    }
  | {
      readonly kind: "permanent";
      readonly endsOn?: ReadonlyNonEmptyArray<"dispel" | "damage">;
    };
type Duration =
  | DurationBranch
  | {
      readonly kind: "slot_tiered";
      readonly base: DurationBranch;
      readonly tiers: ReadonlyNonEmptyArray<{
        readonly atSlot: typeof SpellSlotLevelSchema.Type;
        readonly duration: DurationBranch;
      }>;
    };

const DurationBranchSchema: Schema.Codec<
  DurationBranch,
  unknown,
  never,
  never
> = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("instantaneous"),
  }),
  Schema.Struct({
    kind: Schema.Literal("concentration"),
    upTo: DurationValueSchema,
    earlyEnd: optionalExact(nonEmpty(DurationEndTriggerSchema)),
    permanentIfMaintainedFull: optionalExact(Schema.Literal(true)),
  }),
  Schema.Struct({
    kind: Schema.Literal("timed"),
    value: DurationValueSchema,
    earlyEnd: optionalExact(nonEmpty(DurationEndTriggerSchema)),
    permanentAfter: optionalExact(TimedPermanentAfterSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("permanent"),
    endsOn: optionalExact(nonEmpty(Schema.Literals(["dispel", "damage"]))),
  }),
]);

export const DurationSchema: Schema.Codec<Duration, unknown, never, never> =
  Schema.Union([
    DurationBranchSchema,
    Schema.Struct({
      kind: Schema.Literal("slot_tiered"),
      base: DurationBranchSchema,
      tiers: nonEmpty(
        Schema.Struct({
          atSlot: SpellSlotLevelSchema,
          duration: DurationBranchSchema,
        }),
      ),
    }),
  ]);

export const SpellMechanicsCommonHeaderSchema = Schema.Struct({
  level: SpellLevelSchema,
  school: SpellSchoolSchema,
  range: RangeSchema,
  components: ComponentsSchema,
  duration: DurationSchema,
});

export const SpellMechanicsHeaderSchema = SpellMechanicsCommonHeaderSchema.pipe(
  Schema.fieldsAssign(
    Schema.Struct({
      castingTime: CastingTimeSchema,
    }).fields,
  ),
);

export const TargetTypeFilterSchema = nonEmpty(CreatureTypeSchema);

export const AreaOccupantDispositionFilterSchema = Schema.Literals([
  "friendly_to_source",
  "hostile_to_source",
]);
export const AreaOccupantPerceptionFilterSchema = Schema.Literal(
  "can_see_area_effect",
);

// "When you cast this spell, you can designate creatures to be unaffected by
// it": the caster names, at casting, creatures the area's effects skip.
export const AreaUnaffectedCreatureDesignationSchema = Schema.Struct({
  designatedBy: Schema.Literal("caster"),
  designatedAt: Schema.Literal("casting"),
});

export const AreaExclusionSchema = Schema.Struct({
  chooser: Schema.Literal("caster"),
  count: Schema.Literal("one_or_more"),
  size: Schema.Literal("any"),
});

export const TargetCountSlotScalingSchema = Schema.Struct({
  kind: Schema.Literal("linear"),
  base: PositiveIntegerSchema,
  perSlotAboveBase: PositiveIntegerSchema,
  baseLevel: SpellSlotLevelSchema,
});

const TARGET_KINDS = [
  "creature",
  "object",
  "magical_effect",
] as const satisfies ReadonlyNonEmptyArray<string>;
export const TargetKindSchema = Schema.Literals(TARGET_KINDS);
export const TargetDispositionSchema = Schema.Literal("willing");
export const TargetVisibilityRequirementSchema =
  Schema.Literal("caster_can_see");
// "one creature ... that can hear and understand you"
export const TargetComprehensionRequirementSchema = Schema.Literal(
  "hears_and_understands_caster",
);
export const TargetStateFilterSchema = Schema.Union([
  Schema.Tuple([Schema.Literal("falling")]),
  Schema.Tuple([Schema.Literal("zero_hp_not_dead")]),
  Schema.Tuple([Schema.Literal("dead")]),
]);
export const SizeSchema = Schema.Literals([
  "tiny",
  "small",
  "medium",
  "large",
  "huge",
  "gargantuan",
]);

const CreatureTargetKindsSchema = nonEmpty(Schema.Literal("creature"));
const CreatureOrObjectTargetKindsSchema = Schema.Union([
  Schema.Tuple([Schema.Literal("creature"), Schema.Literal("object")]),
  Schema.Tuple([Schema.Literal("object"), Schema.Literal("creature")]),
]);
const CreatureObjectOrLocationTargetKindsSchema = Schema.Union([
  Schema.Tuple([
    Schema.Literal("creature"),
    Schema.Literal("object"),
    Schema.Literal("location"),
  ]),
  Schema.Tuple([
    Schema.Literal("creature"),
    Schema.Literal("location"),
    Schema.Literal("object"),
  ]),
  Schema.Tuple([
    Schema.Literal("object"),
    Schema.Literal("creature"),
    Schema.Literal("location"),
  ]),
  Schema.Tuple([
    Schema.Literal("object"),
    Schema.Literal("location"),
    Schema.Literal("creature"),
  ]),
  Schema.Tuple([
    Schema.Literal("location"),
    Schema.Literal("creature"),
    Schema.Literal("object"),
  ]),
  Schema.Tuple([
    Schema.Literal("location"),
    Schema.Literal("object"),
    Schema.Literal("creature"),
  ]),
]);

export const TargetRelativePositionSchema = Schema.Struct({
  kind: Schema.Literal("within_feet_of_attachment"),
  attachmentHoleId: HoleIdSchema,
  feet: PositiveIntegerSchema,
});

export const CreatureTargetSelectionSchema = Schema.Struct({
  mode: Schema.Literal("one"),
  targetKinds: CreatureTargetKindsSchema,
  typeFilter: optionalExact(TargetTypeFilterSchema),
  creatureSizeFilter: optionalExact(
    Schema.suspend(() => CreatureSizeFilterSchema).pipe(
      Schema.annotate({
        identifier: "CreatureSizeFilter",
      }),
    ),
  ),
  visibility: optionalExact(TargetVisibilityRequirementSchema),
  comprehension: optionalExact(TargetComprehensionRequirementSchema),
  relativePosition: optionalExact(TargetRelativePositionSchema),
});

export const TargetCastingRequirementSchema = Schema.Struct({
  kind: Schema.Literal("remain_within_spell_range_for_entire_casting"),
});

const RelativeCreatureOrObjectTargetSelectionSchema = Schema.Struct({
  mode: Schema.Literal("one"),
  targetKinds: CreatureOrObjectTargetKindsSchema,
  relativePosition: TargetRelativePositionSchema,
});

export const TargetSelectionSchema = Schema.Union([
  RelativeCreatureOrObjectTargetSelectionSchema,
  Schema.Struct({
    mode: Schema.Literal("one"),
    targetKinds: Schema.Tuple([
      Schema.Literal("object"),
      Schema.Literal("location"),
    ]),
  }),
  Schema.Struct({
    mode: Schema.Literal("one"),
    targetKinds: CreatureOrObjectTargetKindsSchema,
    objectFilter: Schema.suspend(() => ObjectFilterSchema).pipe(
      Schema.annotate({
        identifier: "ObjectFilter",
      }),
    ),
    creatureDisposition: optionalExact(TargetDispositionSchema),
    maxCreatureSize: optionalExact(SizeSchema),
  }),
  Schema.Struct({
    mode: Schema.Literal("one"),
    targetKinds: CreatureObjectOrLocationTargetKindsSchema,
    creatureDisposition: TargetDispositionSchema,
    objectOrLocationMaxDimensionFeet: Schema.Literal(10),
  }),
  CreatureTargetSelectionSchema,
  Schema.Struct({
    mode: Schema.Literal("one"),
    targetKinds: optionalExact(nonEmpty(TargetKindSchema)),
    typeFilter: optionalExact(TargetTypeFilterSchema),
  }),
  Schema.Struct({
    mode: Schema.Literal("one"),
    targetKinds: CreatureTargetKindsSchema,
    typeFilter: optionalExact(TargetTypeFilterSchema),
    stateFilter: TargetStateFilterSchema,
  }),
  Schema.Struct({
    mode: Schema.Literal("one"),
    targetKinds: CreatureTargetKindsSchema,
    disposition: TargetDispositionSchema,
    typeFilter: optionalExact(TargetTypeFilterSchema),
    stateFilter: optionalExact(TargetStateFilterSchema),
    visibility: optionalExact(TargetVisibilityRequirementSchema),
  }),
  Schema.Struct({
    mode: Schema.Literal("choose_up_to"),
    count: Schema.Union([
      PositiveIntegerSchema,
      TargetCountSlotScalingSchema,
      TargetCountThresholdTiersSchema,
    ]),
    repeatsAllowed: optionalExact(Schema.Literal(true)),
    targetKinds: optionalExact(nonEmpty(TargetKindSchema)),
    typeFilter: optionalExact(TargetTypeFilterSchema),
    castingRequirement: optionalExact(TargetCastingRequirementSchema),
    visibility: optionalExact(TargetVisibilityRequirementSchema),
  }),
  Schema.Struct({
    mode: Schema.Literal("choose_up_to"),
    count: Schema.Union([
      PositiveIntegerSchema,
      TargetCountSlotScalingSchema,
      TargetCountThresholdTiersSchema,
    ]),
    repeatsAllowed: optionalExact(Schema.Literal(true)),
    targetKinds: CreatureTargetKindsSchema,
    typeFilter: optionalExact(TargetTypeFilterSchema),
    stateFilter: TargetStateFilterSchema,
  }),
  Schema.Struct({
    mode: Schema.Literal("choose_up_to"),
    count: Schema.Union([
      PositiveIntegerSchema,
      TargetCountSlotScalingSchema,
      TargetCountThresholdTiersSchema,
    ]),
    repeatsAllowed: optionalExact(Schema.Literal(true)),
    targetKinds: CreatureTargetKindsSchema,
    disposition: TargetDispositionSchema,
    typeFilter: optionalExact(TargetTypeFilterSchema),
    stateFilter: optionalExact(TargetStateFilterSchema),
    visibility: optionalExact(TargetVisibilityRequirementSchema),
  }),
  Schema.Struct({
    mode: Schema.Literal("any_number"),
    targetKinds: optionalExact(nonEmpty(TargetKindSchema)),
    typeFilter: optionalExact(TargetTypeFilterSchema),
  }),
  Schema.Struct({
    mode: Schema.Literal("any_number"),
    targetKinds: CreatureTargetKindsSchema,
    typeFilter: optionalExact(TargetTypeFilterSchema),
    stateFilter: TargetStateFilterSchema,
  }),
  Schema.Struct({
    mode: Schema.Literal("any_number"),
    targetKinds: CreatureTargetKindsSchema,
    disposition: TargetDispositionSchema,
    typeFilter: optionalExact(TargetTypeFilterSchema),
    stateFilter: optionalExact(TargetStateFilterSchema),
    visibility: optionalExact(TargetVisibilityRequirementSchema),
  }),
]);

export const AreaOriginSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("point_within_range") }),
  // "a spot that you can see within range" (Major Image).
  Schema.Struct({ kind: Schema.Literal("visible_point_within_range") }),
  // "a point within range ... Alternatively, you cast the spell on an object
  // that isn't being worn or carried" (Daylight): on the object, the area is an
  // Emanation that moves with it.
  Schema.Struct({
    kind: Schema.Literal("point_or_object_within_range"),
    objectTargetRelation: Schema.Literal("not_worn_or_carried"),
  }),
  Schema.Struct({ kind: Schema.Literal("on_primary_target") }),
  Schema.Struct({ kind: Schema.Literal("on_attached_creature") }),
  Schema.Struct({ kind: Schema.Literal("self") }),
]);

export const AreaDistanceFeet = DistanceFeet.pipe(
  Schema.check(Schema.isGreaterThan(0)),
  Schema.brand("AreaDistanceFeet"),
);
const MeasuredAreaFeet = Schema.Finite.pipe(
  Schema.check(
    Schema.isGreaterThan(0),
    Schema.isLessThanOrEqualTo(Number.MAX_SAFE_INTEGER),
  ),
  Schema.brand("MeasuredAreaFeet"),
);
const AreaCountSchema = PositiveIntegerSchema.pipe(
  Schema.check(Schema.isLessThanOrEqualTo(Number.MAX_SAFE_INTEGER)),
  Schema.brand("AreaShapeCount"),
);
const ScaledAreaRadiusSchema: Schema.Codec<
  LinearPerLevel<
    typeof AreaDistanceFeet.Type,
    typeof DistanceFeet.Type,
    "Type"
  >,
  LinearPerLevel<
    typeof AreaDistanceFeet.Encoded,
    typeof DistanceFeet.Encoded,
    "Encoded"
  >
> = linearPerLevel(AreaDistanceFeet, DistanceFeet);
const AreaRadiusSchema = Schema.Union([
  AreaDistanceFeet,
  ScaledAreaRadiusSchema,
]);

export const AreaShapeDescriptorSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("sphere"),
    radiusFeet: Schema.Union([MeasuredAreaFeet, ScaledAreaRadiusSchema]),
  }),
  Schema.Struct({
    kind: Schema.Literal("circle"),
    radiusFeet: AreaRadiusSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("sphere_cluster"),
    count: AreaCountSchema,
    radiusFeet: AreaRadiusSchema,
    overlapResolution: Schema.Literal("affect_once"),
  }),
  Schema.Struct({
    kind: Schema.Literal("cone"),
    lengthFeet: AreaDistanceFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("cube"),
    sideFeet: AreaDistanceFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("ground_square"),
    sideFeet: AreaDistanceFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("cube_cluster"),
    maxCubes: AreaCountSchema,
    sideFeet: AreaDistanceFeet,
    contiguous: optionalExact(Schema.Literal(true)),
  }),
  Schema.Struct({
    kind: Schema.Literal("cylinder"),
    radiusFeet: AreaRadiusSchema,
    heightFeet: AreaDistanceFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("emanation"),
    radiusFeet: AreaRadiusSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("line"),
    lengthFeet: AreaDistanceFeet,
    widthFeet: AreaDistanceFeet,
  }),
  Schema.Struct({
    kind: Schema.Literal("wall_volume"),
    maxLengthFeet: AreaDistanceFeet,
    maxHeightFeet: AreaDistanceFeet,
    thicknessFeet: MeasuredAreaFeet,
  }),
  // A wall closed into a ring, not the Cylinder it stands around.
  Schema.Struct({
    kind: Schema.Literal("wall_ring"),
    maxDiameterFeet: AreaDistanceFeet,
    maxHeightFeet: AreaDistanceFeet,
    thicknessFeet: MeasuredAreaFeet,
  }),
]);

export const AreaShapeSpecSchema = Schema.Union([
  AreaShapeDescriptorSchema,
  Schema.Struct({
    kind: Schema.Literal("choice"),
    options: nonEmpty(AreaShapeDescriptorSchema),
  }),
]);

export const MarkTransferEventSchema = Schema.Struct({
  kind: Schema.Literal("target_drops_to_0_hp"),
});

export const MarkTransferCostSchema = Schema.Struct({
  kind: Schema.Literal("bonus_action"),
});

export const MarkTransferAvailabilitySchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("after_trigger"),
  }),
  Schema.Struct({
    kind: Schema.Literal("later_turn_after_trigger"),
  }),
]);

export const MarkTransferSchema = Schema.Struct({
  onEvent: MarkTransferEventSchema,
  availability: MarkTransferAvailabilitySchema,
  cost: MarkTransferCostSchema,
});

export const AttachmentRangeOriginSchema = Schema.Literals([
  "caster",
  "spell_sensor",
]);

export const BondRangeSchema = Schema.Struct({
  kind: Schema.Literal("within_feet"),
  feet: PositiveIntegerSchema,
});

export const TargetAttachmentBaseSchema = Schema.Struct({
  kind: Schema.Literal("target"),
  selection: TargetSelectionSchema,
  rangeOrigin: optionalExact(AttachmentRangeOriginSchema),
});

export const CreatureTargetAttachmentBaseSchema = Schema.Struct({
  kind: Schema.Literal("target"),
  selection: CreatureTargetSelectionSchema,
  rangeOrigin: optionalExact(AttachmentRangeOriginSchema),
});

export const CreatureTargetAttachmentSchema = Schema.Union([
  CreatureTargetAttachmentBaseSchema,
  makeHoleSchema(CreatureTargetAttachmentBaseSchema),
]);

export const TargetAttachmentSchema = Schema.Union([
  TargetAttachmentBaseSchema,
  makeHoleSchema(TargetAttachmentBaseSchema),
]);

const RelativeCreatureOrObjectTargetAttachmentSchema = Schema.Struct({
  ...TargetAttachmentBaseSchema.fields,
  selection: RelativeCreatureOrObjectTargetSelectionSchema,
});

const OngoingAttackTargetAttachmentSchema = Schema.Union([
  CreatureTargetAttachmentSchema,
  RelativeCreatureOrObjectTargetAttachmentSchema,
  makeHoleSchema(RelativeCreatureOrObjectTargetAttachmentSchema),
]);

export const CreatureSizeFilterSchema = Schema.Struct({
  kind: Schema.Literal("exact"),
  creatureSize: SizeSchema,
});

export const ObjectMaterialSchema = Schema.Literals([
  "metal",
  "flammable",
  "stone",
]);
const ObjectKindFilterSchema = Schema.Literal("weapon");
const ObjectMagicalityFilterSchema = MagicalitySchema;

export const ObjectTargetRelationSchema = Schema.Literals([
  "loose",
  "not_worn_or_carried",
]);

export const ObjectAccessPreventionMeansSchema =
  Schema.Literal("mundane_or_magical");

export const ObjectVisibilityRequirementSchema =
  Schema.Literal("caster_can_see");

export const ObjectFilterSchema = Schema.Struct({
  objectKind: optionalExact(ObjectKindFilterSchema),
  magicality: optionalExact(ObjectMagicalityFilterSchema),
  material: optionalExact(ObjectMaterialSchema),
  visibility: optionalExact(ObjectVisibilityRequirementSchema),
  targetRelation: optionalExact(ObjectTargetRelationSchema),
  maxWeightPounds: optionalExact(PositiveIntegerSchema),
  manufactured: optionalExact(Schema.Boolean),
  maxSize: optionalExact(SizeSchema),
  accessPreventionMeans: optionalExact(ObjectAccessPreventionMeansSchema),
});

export const AreaAttachmentBaseSchema = Schema.Struct({
  kind: Schema.Literal("area"),
  shape: AreaShapeSpecSchema,
  origin: AreaOriginSchema,
  selection: optionalExact(TargetSelectionSchema),
  occupantDispositionFilter: optionalExact(AreaOccupantDispositionFilterSchema),
  occupantPerceptionFilter: optionalExact(AreaOccupantPerceptionFilterSchema),
  excludedAreas: optionalExact(AreaExclusionSchema),
  unaffectedCreatures: optionalExact(AreaUnaffectedCreatureDesignationSchema),
  rangeOrigin: optionalExact(AttachmentRangeOriginSchema),
});

export const AreaAttachmentSchema = Schema.Union([
  AreaAttachmentBaseSchema,
  makeHoleSchema(AreaAttachmentBaseSchema),
]);

const SpellSpatialManifestationSchema = Schema.Union([
  Schema.Struct({
    creatureSize: SizeSchema,
    appearance: Schema.Literal("spectral_animals_pack"),
    tangibility: Schema.Literal("intangible"),
    formChoice: Schema.Struct({
      chooser: Schema.Literal("caster"),
      domain: Schema.Literal("animal_form"),
    }),
  }),
  // A guardian that hovers in its space, occupies it and can't be harmed.
  Schema.Struct({
    creatureSize: SizeSchema,
    appearance: Schema.Literal("spectral_guardian"),
    form: Schema.Literal("appropriate_for_caster_deity_or_pantheon"),
    occupancy: Schema.Literal("occupies_its_space"),
    durability: Schema.Literal("invulnerable"),
    motion: Schema.Literal("hovers"),
  }),
  // A watchdog that only its caster sees. The rules give it no size.
  Schema.Struct({
    appearance: Schema.Literal("phantom_watchdog"),
    tangibility: Schema.Literal("intangible"),
    durability: Schema.Literal("invulnerable"),
    visibleTo: Schema.Literal("caster_only"),
    truesightFeet: PositiveIntegerSchema,
    // "When a Small or larger creature comes within 30 feet of it without
    // first speaking the password that you specify when you cast this spell,
    // the hound starts barking loudly."
    alarm: Schema.Struct({
      kind: Schema.Literal("barks_loudly"),
      creatureWithinFeet: PositiveIntegerSchema,
      minimumCreatureSize: SizeSchema,
      unless: Schema.Literal("creature_first_speaks_password"),
      passwordSpecifiedBy: Schema.Literal("caster_when_casting"),
    }),
  }),
]);

/** "In an unoccupied space that you can see within range." */
const VisibleUnoccupiedSpacePlacementSchema = Schema.Struct({
  kind: Schema.Literal("visible_unoccupied_space_within_range"),
  chooser: Schema.Literal("caster"),
});

/** One creature near a spell's manifestation that the manifestation acts on. */
const SpatialManifestationTargetSchema = Schema.Struct({
  kind: Schema.Literal("one_creature_near_spatial_manifestation"),
  distanceFeet: PositiveIntegerSchema,
  creatureDispositionFilter: Schema.Literal("hostile_to_source"),
});

export const SpellSpatialManifestationAttachmentBaseSchema = Schema.Struct({
  kind: Schema.Literal("spell_spatial_manifestation"),
  manifestation: SpellSpatialManifestationSchema,
  placement: VisibleUnoccupiedSpacePlacementSchema,
  rangeOrigin: optionalExact(AttachmentRangeOriginSchema),
});

export const SpellSpatialManifestationAttachmentSchema = Schema.Union([
  SpellSpatialManifestationAttachmentBaseSchema,
  makeHoleSchema(SpellSpatialManifestationAttachmentBaseSchema),
]);

export const AttachmentBaseSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("self"),
  }),
  TargetAttachmentBaseSchema,
  Schema.Struct({
    kind: Schema.Literal("caster_target_bond"),
    target: makeHoleSchema(TargetAttachmentBaseSchema),
    range: BondRangeSchema,
  }),
  AreaAttachmentBaseSchema,
  Schema.Struct({
    kind: Schema.Literal("mark"),
    selection: TargetSelectionSchema,
    rangeOrigin: optionalExact(AttachmentRangeOriginSchema),
    transfer: optionalExact(MarkTransferSchema),
    /** The spell calls its mark a curse, so what ends curses ends it. */
    isCurse: optionalExact(Schema.Literal(true)),
  }),
  Schema.Struct({
    kind: Schema.Literal("object"),
    count: Schema.Literals([1, 2]),
    filter: optionalExact(ObjectFilterSchema),
    rangeOrigin: optionalExact(AttachmentRangeOriginSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("held_weapon"),
    heldBy: Schema.Literal("caster"),
    count: Schema.Literal(1),
    weaponIds: nonEmpty(surfaceReference(Schema.String, "weapon-reference")),
  }),
  Schema.Struct({
    kind: Schema.Literal("location"),
    description: surfaceProse(Schema.String),
    rangeOrigin: optionalExact(AttachmentRangeOriginSchema),
  }),
  SpellSpatialManifestationAttachmentBaseSchema,
]);

export const AttachmentSchema = Schema.Union([
  AttachmentBaseSchema,
  makeHoleSchema(AttachmentBaseSchema),
]);

const StoneShapingEffectSchema = Schema.Struct({
  kind: Schema.Literal("shape_stone"),
  subject: Schema.Struct({
    object: Schema.Struct({ maximumSize: Schema.Literal("medium") }),
    section: Schema.Struct({ maximumDimensionFeet: Schema.Literal(5) }),
  }),
  shape: Schema.Literal("caster_chosen"),
  createdObject: Schema.Struct({
    maximumHinges: Schema.Literal(2),
    maximumLatches: Schema.Literal(1),
    finerMechanicalDetail: Schema.Literal("impossible"),
  }),
});

export const ExtradimensionalSpaceEffectSchema = Schema.Struct({
  kind: Schema.Literal("create_extradimensional_space"),
  anchor: Schema.Struct({
    kind: Schema.Literal("touched_rope"),
    topEndMotion: Schema.Literal("hovers_until_perpendicular_or_ceiling"),
  }),
  entry: Schema.Struct({
    visibility: Schema.Literal("invisible"),
    widthFeet: PositiveIntegerSchema,
    heightFeet: PositiveIntegerSchema,
    location: Schema.Literal("anchor_upper_end"),
  }),
  access: Schema.Struct({
    kind: Schema.Literal("climb_anchor"),
    anchorMovement: Schema.Literal("can_be_pulled_into_or_dropped_out"),
  }),
  capacity: Schema.Struct({
    creatureCount: PositiveIntegerSchema,
    maxCreatureSize: SizeSchema,
  }),
  boundary: Schema.Struct({
    attacksSpellsAndEffects: Schema.Literal("blocked_bidirectionally"),
    occupantPerception: Schema.Literal("can_see_out_through_portal"),
  }),
  onEnd: Schema.Struct({
    kind: Schema.Literal("drop_contents_out"),
  }),
});

const SaveGateTargetPredicateLeafSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("does_not_sleep") }),
  Schema.Struct({
    kind: Schema.Literal("has_condition_immunity"),
    condition: ConditionSchema,
  }),
]);

const AnySaveGateTargetAutoSuccessPredicateSchema = Schema.Struct({
  kind: Schema.Literal("any"),
  predicates: nonEmpty(SaveGateTargetPredicateLeafSchema),
});

/** A target that fails the save without rolling: "A Plant creature automatically fails the save" (Blight). */
export const SaveGateTargetAutoFailurePredicateSchema = Schema.Struct({
  kind: Schema.Literal("creature_type"),
  creatureType: CreatureTypeSchema,
});

export const SaveGateTargetAutoSuccessPredicateSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("challenge_rating_not_equal"),
    challengeRating: Schema.Literal(0),
  }),
  AnySaveGateTargetAutoSuccessPredicateSchema,
]);

export const CourierTaskEffectSchema = Schema.Struct({
  kind: Schema.Literal("assign_courier_task"),
  messenger: Schema.Literal("target_beast"),
  destination: Schema.Literal("caster_specified_visited_location"),
  recipient: Schema.Literal("caster_specified_general_description"),
  message: Schema.Struct({
    maxWords: Schema.Literal(25),
    delivery: Schema.Literal("mimic_caster_communication"),
  }),
  travel: Schema.Struct({
    direction: Schema.Literal("toward_destination_for_duration"),
    groundMilesPer24Hours: Schema.Literal(25),
    flyingMilesPer24Hours: Schema.Literal(50),
  }),
  onArrival: Schema.Literal("deliver_to_described_creature"),
  onExpiryBeforeArrival: Schema.Literal(
    "message_lost_and_beast_returns_to_casting_location",
  ),
});

export const ContinuationPredicateSchema = Schema.Struct({
  kind: Schema.Literal("damage_roll_has_duplicate_faces"),
  minimumMultiplicity: Schema.Literal(2),
});

export const ContinuationLimitSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("max_leaps_from_slot_level"),
  }),
  Schema.Struct({
    kind: Schema.Literal("exclude_already_targeted_in_same_cast"),
  }),
]);

export const DcSourceSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("caster_spell_save_dc"),
  }),
  Schema.Struct({
    kind: Schema.Literal("fixed"),
    dc: Schema.Finite,
  }),
  Schema.Struct({
    kind: Schema.Literal("weapon_attack_dc"),
    base: Schema.Finite,
  }),
  Schema.Struct({
    kind: Schema.Literal("innate_dc"),
    base: Schema.Finite,
    ability: AbilitySchema,
  }),
]);

export const OngoingActionCostSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("action") }),
  Schema.Struct({ kind: Schema.Literal("bonus_action") }),
  Schema.Struct({
    kind: Schema.Literal("standard_action"),
    action: StandardActionKindSchema,
  }),
]);

export const OngoingTurnWindowSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("effect_turn"),
    turn: Schema.Finite,
  }),
  Schema.Struct({
    kind: Schema.Literal("effect_turn_range"),
    from: Schema.Finite,
    to: Schema.Finite,
  }),
]);

export const OngoingTriggerSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("passive") }),
  Schema.Struct({ kind: Schema.Literal("on_effect_starts") }),
  // Each time one of the caster's attacks hits, such as Hunter's Mark's
  // "whenever you hit it with an attack roll".
  AttackHitTriggerSchema,
  Schema.Struct({
    kind: Schema.Literal("on_caster_deals_damage_to_attachment"),
    damageSource: nonEmpty(Schema.Literals(["attack_roll", "spell"])),
  }),
  Schema.Struct({
    kind: Schema.Literal("on_attached_hit_by_attack_roll"),
    attackKind: optionalExact(Schema.Literal("melee")),
    attackerWithinFeet: optionalExact(Schema.Finite),
    attackerTypeFilter: optionalExact(nonEmpty(CreatureTypeSchema)),
  }),
  Schema.Struct({ kind: Schema.Literal("on_attached_turn_start") }),
  Schema.Struct({ kind: Schema.Literal("on_attached_turn_end") }),
  Schema.Struct({
    kind: Schema.Literal("on_caster_turn_start"),
    turnWindow: optionalExact(OngoingTurnWindowSchema),
  }),
  Schema.Struct({ kind: Schema.Literal("on_caster_turn_end") }),
  Schema.Struct({ kind: Schema.Literal("on_attached_damaged") }),
  Schema.Struct({
    kind: Schema.Literal("on_attached_targeted"),
    targeting: nonEmpty(Schema.Literals(["attack_roll", "damaging_spell"])),
    excludes: Schema.Literal("area_of_effect"),
  }),
  Schema.Struct({
    kind: Schema.Literal("on_creature_moves"),
    perFeet: optionalExact(Schema.Finite),
  }),
  Schema.Struct({ kind: Schema.Literal("on_creature_enters_area") }),
  Schema.Struct({ kind: Schema.Literal("on_creature_starts_turn_in_area") }),
  Schema.Struct({ kind: Schema.Literal("on_creature_ends_turn_in_area") }),
  Schema.Struct({
    kind: Schema.Literal("on_creature_ends_turn_within_distance_of_area"),
    distanceFeet: Schema.Finite,
    // The distance counts only from the side the caster chose. A creature in
    // the area itself is within it.
    side: optionalExact(Schema.Literal("chosen_at_casting")),
  }),
  Schema.Struct({ kind: Schema.Literal("on_creature_moves_through_area") }),
  Schema.Struct({
    kind: Schema.Literal("on_creature_moves_within_area"),
    distanceFeet: Schema.Finite,
  }),
  Schema.Struct({
    kind: Schema.Literal("on_creature_starts_turn_within_area"),
    distanceFeet: Schema.Finite,
  }),
  Schema.Struct({
    kind: Schema.Literal("on_creature_attempts_magical_escape"),
    methods: nonEmpty(Schema.Literals(["teleportation", "interplanar_travel"])),
  }),
  Schema.Struct({ kind: Schema.Literal("on_object_section_destroyed") }),
  Schema.Struct({
    kind: Schema.Literal("on_area_moves_into_creature_space"),
    maxCreatureSize: optionalExact(SizeSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      "on_spatial_manifestation_moves_within_distance_of_creature",
    ),
    distanceFeet: Schema.Finite,
    requiresVisibleCreature: optionalExact(Schema.Literal(true)),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      "on_creature_enters_distance_of_spatial_manifestation",
    ),
    distanceFeet: Schema.Finite,
    requiresVisibleCreature: optionalExact(Schema.Literal(true)),
    creatureDispositionFilter: optionalExact(
      Schema.Literal("hostile_to_source"),
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      "on_creature_starts_turn_within_distance_of_spatial_manifestation",
    ),
    distanceFeet: Schema.Finite,
    creatureDispositionFilter: optionalExact(
      Schema.Literal("hostile_to_source"),
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      "on_creature_ends_turn_within_distance_of_spatial_manifestation",
    ),
    distanceFeet: Schema.Finite,
    requiresVisibleCreature: optionalExact(Schema.Literal(true)),
  }),
  Schema.Struct({ kind: Schema.Literal("on_creature_exits_area") }),
  Schema.Struct({ kind: Schema.Literal("on_caster_moves_on_turn") }),
  Schema.Struct({
    kind: Schema.Literal("on_structure_collapses"),
    affectedWithin: Schema.Literal("half_structure_height"),
  }),
  Schema.Struct({
    kind: Schema.Literal("on_caster_spends_action"),
    cost: OngoingActionCostSchema,
    laterTurnsOnly: optionalExact(Schema.Literal(true)),
  }),
  Schema.Struct({
    kind: Schema.Literal("on_attached_spends_action"),
    cost: OngoingActionCostSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("on_affected_creature_spends_action"),
    cost: OngoingActionCostSchema,
  }),
  Schema.Struct({ kind: Schema.Literal("on_creature_studies") }),
  // "Physical interaction with the image reveals it to be an illusion" (Major
  // Image): touching it, or anything passing through it.
  Schema.Struct({ kind: Schema.Literal("on_physical_interaction") }),
]);

export const OngoingPredicateSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("attached_bond_within_range"),
  }),
  Schema.Struct({
    kind: Schema.Literal("at_hp_threshold"),
    threshold: Schema.Finite,
    comparison: Schema.Literals(["lte", "eq", "gte"]),
  }),
  Schema.Struct({
    kind: Schema.Literal("has_condition"),
    condition: ConditionSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("spell_created_held_object_active"),
  }),
  Schema.Struct({
    kind: Schema.Literal("table_witnessed_attachment_within_spell_range"),
  }),
  Schema.Struct({
    kind: Schema.Literal("caster_within_feet_of_attachment"),
    feet: Schema.Finite,
  }),
]);

const BaseAcReplacementFormulaSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("base_plus_dex"),
    base: Schema.Finite,
  }),
  Schema.Struct({
    kind: Schema.Literal("base_plus_dex_con"),
    base: Schema.Finite,
  }),
  Schema.Struct({
    kind: Schema.Literal("base_plus_dex_wis"),
    base: Schema.Finite,
  }),
  Schema.Struct({
    kind: Schema.Literal("base_plus_dex_cha"),
    base: Schema.Finite,
  }),
]);

export const ModifyAcSetBaseEffectSchema = Schema.Struct({
  kind: Schema.Literal("modify_ac_set_base"),
  formula: BaseAcReplacementFormulaSchema,
});

export const ModifyAcSetFloorEffectSchema = Schema.Struct({
  kind: Schema.Literal("modify_ac_set_floor"),
  const: Schema.Finite,
});

export const IllusionSensoryChannelSchema = Schema.Literals([
  "visual",
  "sound",
  "smell",
  "temperature",
]);

export const CreatedObjectDurabilitySchema = Schema.Struct({
  acValue: Schema.Finite,
  hpPerSection: Schema.Finite,
  damageImmunities: optionalExact(nonEmpty(DamageTypeSchema)),
  damageResistances: optionalExact(nonEmpty(DamageTypeSchema)),
  damageVulnerabilities: optionalExact(nonEmpty(DamageTypeSchema)),
});

export const ShapeShiftCatalogRefFormSourceSchema = Schema.Struct({
  kind: Schema.Literal("catalog_ref"),
  creatureType: CreatureTypeSchema,
  crBound: Schema.Union([
    Schema.Struct({ kind: Schema.Literal("target_cr_or_level") }),
    Schema.Struct({ kind: Schema.Literal("caster_level") }),
    Schema.Struct({
      kind: Schema.Literal("fixed"),
      cr: Schema.Finite,
    }),
  ]),
});

export const ShapeShiftKnownFormsRosterSourceSchema = Schema.Struct({
  kind: Schema.Literal("known_forms_roster"),
  creatureType: CreatureTypeSchema,
  knownForms: ClassLevelChoiceCountSchema,
  recommendedFormStatBlockIds: nonEmpty(
    surfaceStatBlockReference(
      Schema.Trimmed.check(Schema.isNonEmpty()),
      "recommended-stat-block-reference",
    ),
  ),
  knownFormChange: Schema.Struct({
    kind: Schema.Literal("long_rest"),
    replacementCount: Schema.Literal(1),
  }),
  maxChallengeRating: thresholdTiers(ChallengeRatingSchema),
  flySpeed: Schema.Union([
    Schema.Struct({ kind: Schema.Literal("forbidden") }),
    Schema.Struct({
      kind: Schema.Literal("allowed_at_class_level"),
      atLevel: PositiveIntegerSchema,
    }),
  ]),
});

export const ShapeShiftStatBlockFormSourceSchema = Schema.Union([
  ShapeShiftCatalogRefFormSourceSchema,
  ShapeShiftKnownFormsRosterSourceSchema,
]);

export const ShapeShiftSpellEffectFormSourceSchema = Schema.Struct({
  kind: Schema.Literal("spell_effect_mist_cloud"),
  transformedObjects: Schema.Literal("worn_and_carried"),
  movement: Schema.Struct({
    kind: Schema.Literal("replace_all_movement_methods"),
    speedKind: Schema.Literal("fly"),
    feet: Schema.Literal(10),
    hover: Schema.Literal(true),
  }),
  tableSpatial: Schema.Struct({
    creatureSpace: Schema.Literal("can_enter_and_occupy_other_creature_space"),
    narrowOpenings: Schema.Literal("can_pass_through"),
    liquids: Schema.Literal("treat_as_solid_surfaces"),
  }),
  passive: Schema.Struct({
    damageResistances: Schema.Tuple([
      Schema.Literal("bludgeoning"),
      Schema.Literal("piercing"),
      Schema.Literal("slashing"),
    ]),
    conditionImmunities: Schema.Tuple([Schema.Literal("prone")]),
    savingThrowAdvantage: Schema.Tuple([
      Schema.Literal("str"),
      Schema.Literal("dex"),
      Schema.Literal("con"),
    ]),
  }),
  activityLimits: Schema.Struct({
    communication: Schema.Literal("cannot_talk"),
    objectManipulation: Schema.Literal("cannot_manipulate_objects"),
    carriedOrHeldObjects: Schema.Literal(
      "cannot_be_dropped_used_or_interacted_with",
    ),
    prohibitedActivities: Schema.Tuple([
      Schema.Literal("attack"),
      Schema.Literal("spellcasting"),
    ]),
  }),
});

export const ShapeShiftFormSourceSchema = Schema.Union([
  ShapeShiftStatBlockFormSourceSchema,
  ShapeShiftSpellEffectFormSourceSchema,
]);

export const ShapeShiftRetainedFieldSchema = Schema.Literals([
  "alignment",
  "personality",
  "memories",
  "speech",
  "creature_type",
  "hit_points",
  "hit_point_dice",
  "intelligence",
  "wisdom",
  "charisma",
  "class_features",
  "skill_proficiencies",
  "saving_throw_proficiencies",
  "languages",
  "feats",
]);

export const ShapeShiftActionRestrictionSchema = Schema.Literals([
  "no_speech_no_spells",
  "no_spellcasting",
]);

export const EffectEndTargetStateSchema = Schema.Struct({
  kind: Schema.Literal("effect_end_target_state"),
  duration: Schema.Literal("end_of_target_next_turn"),
  condition: ConditionSchema,
  speed: Schema.Struct({
    kind: Schema.Literal("set_speed"),
    feet: Schema.Literal(0),
  }),
});

export const ShapeShiftRevertTriggerSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("zero_hp") }),
  Schema.Struct({ kind: Schema.Literal("spell_ends") }),
  Schema.Struct({ kind: Schema.Literal("temp_hp_depleted") }),
  Schema.Struct({ kind: Schema.Literal("dismissed_by_caster") }),
  Schema.Struct({ kind: Schema.Literal("duration_expires") }),
  Schema.Struct({ kind: Schema.Literal("source_used_again") }),
  Schema.Struct({
    kind: Schema.Literal("condition_active"),
    condition: ConditionSchema,
  }),
  Schema.Struct({ kind: Schema.Literal("death") }),
  Schema.Struct({
    kind: Schema.Literal("dismissed_by_target"),
    action: Schema.Literals(["bonus_action", "magic_action"]),
  }),
]);

export const TransformTargetEffectSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("transform_target"),
    newForm: ShapeShiftStatBlockFormSourceSchema,
    retainedFields: nonEmpty(ShapeShiftRetainedFieldSchema),
    tempHpFromForm: optionalExact(Schema.Literal(true)),
    actionRestriction: optionalExact(ShapeShiftActionRestrictionSchema),
    revertTriggers: nonEmpty(ShapeShiftRevertTriggerSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("transform_target"),
    newForm: ShapeShiftSpellEffectFormSourceSchema,
    revertTriggers: nonEmpty(ShapeShiftRevertTriggerSchema),
  }),
]);

export const ObjectContactDamageEffectSchema = Schema.Struct({
  kind: Schema.Literal("object_contact_damage"),
  contact: Schema.Struct({
    kind: Schema.Literal("table_witnessed_physical_contact_with_spell_object"),
  }),
  damageType: DamageTypeRefSchema,
  amount: DiceAmountSchema,
  holdingOrWearingSave: Schema.Struct({
    appliesIf: Schema.Struct({
      kind: Schema.Literal("table_witnessed_holding_or_wearing_spell_object"),
    }),
    ability: Schema.Literal("con"),
    dc: DcSourceSchema,
    onSuccess: Schema.Struct({ kind: Schema.Literal("none") }),
    onFailure: Schema.Struct({
      kind: Schema.Literal("drop_if_possible_else_disadvantage"),
      dropCapabilityWitness: Schema.Struct({
        kind: Schema.Literal("table_witnessed_drop_capability"),
        subject: Schema.Literal("damaged_creature"),
        object: Schema.Literal("spell_object"),
      }),
      dropResultWitness: Schema.Struct({
        kind: Schema.Literal("table_witnessed_drop_result"),
        subject: Schema.Literal("damaged_creature"),
        object: Schema.Literal("spell_object"),
      }),
      fallbackWhen: Schema.Literal("object_not_dropped"),
      fallback: Schema.Struct({
        kind: Schema.Literal("modify_roll_advantage"),
        mode: Schema.Literal("disadvantage"),
        on: Schema.Tuple([
          Schema.Literal("attack_roll"),
          Schema.Literal("ability_check"),
        ]),
        expiresOn: Schema.Struct({ kind: Schema.Literal("caster_turn_start") }),
      }),
    }),
  }),
});

const RelativeConditionDurationSchema = Schema.Literals([
  "current_turn",
  "end_of_next_turn",
  "end_of_caster_next_turn",
  "spell_duration",
  "until_long_rest_or_greater_restoration",
]);

const ApplyConditionEffectSchema = Schema.Struct({
  kind: Schema.Literal("apply_condition"),
  condition: Schema.Union([
    ConditionSchema,
    nonEmpty(ConditionSchema),
    Schema.Struct({
      kind: Schema.Literal("choose"),
      from: nonEmpty(ConditionSchema),
    }),
  ]),
  duration: optionalExact(RelativeConditionDurationSchema),
});

const SpellApplyConditionEffectSchema = Schema.Struct({
  ...ApplyConditionEffectSchema.fields,
  duration: optionalExact(
    Schema.Union([
      RelativeConditionDurationSchema,
      Schema.Literal("start_of_caster_next_turn"),
      Schema.Literal("start_of_source_next_turn"),
      Schema.Struct({
        unit: DurationValueSchema.fields.unit,
        amount: DurationValueSchema.fields.amount,
      }),
    ]),
  ),
});

export const CreatureTypeProtectionSchema = Schema.Struct({
  kind: Schema.Literal("creature_type_protection"),
  ...CreatureTypeProtectionPolicySchema.fields,
});

export const HealHitPointsEffectSchema = Schema.Struct({
  kind: Schema.Literal("heal_hp"),
  amount: DiceAmountSchema,
  target: Schema.Literals(["self", "target_creature"]),
});

export const EffectAtomSchema: Schema.Codec<EffectAtom, unknown, never, never> =
  Schema.suspend(
    (): Schema.Codec<EffectAtom, unknown, never, never> =>
      Schema.Union([
        ObjectContactDamageEffectSchema,
        EffectEndTargetStateSchema,
        CreatureTypeProtectionSchema,
        Schema.Struct({
          kind: Schema.Literal("curse_occurrence"),
          removal: Schema.Struct({
            kind: Schema.Literal("all_curses_affecting_target_end"),
            target: Schema.Literal("attached_target"),
          }),
          options: nonEmpty(
            Schema.Struct({
              id: surfaceProtocol(Schema.String, "optionId"),
              displayName: surfaceIdentity(Schema.String, "displayName"),
              operations: nonEmpty(
                Schema.suspend(
                  (): Schema.Codec<OngoingOperation, unknown, never, never> =>
                    OngoingOperationSchema,
                ).pipe(Schema.annotate({ identifier: "OngoingOperation" })),
              ),
            }),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("damage"),
          damageType: DamageTypeRefSchema,
          amount: DiceAmountSchema,
          timing: optionalExact(Schema.Literal("end_of_next_turn")),
        }),
        Schema.Struct({
          kind: Schema.Literal("half_initial_damage_only"),
        }),
        Schema.Struct({
          kind: Schema.Literal("conditional_bonus_damage"),
          when: Schema.Union([
            Schema.Struct({
              kind: Schema.Literal("target_creature_type"),
              types: nonEmpty(CreatureTypeSchema),
            }),
            Schema.Struct({
              kind: Schema.Literal("attack_roll_had_advantage"),
            }),
          ]),
          damageType: DamageTypeRefSchema,
          amount: DiceAmountSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("conditional_by_current_hp"),
          threshold: Schema.Finite,
          comparison: Schema.Literals(["lte", "lt", "gte", "gt", "eq"]),
          onMatch: EffectAtomSchema,
          otherwise: optionalExact(EffectAtomSchema),
        }),
        Schema.Struct({ kind: Schema.Literal("kill_target") }),
        Schema.Struct({ kind: Schema.Literal("end_current_effect") }),
        // "If a creature discerns the illusion for what it is, the creature can
        // see through the image" (Major Image). The spell goes on for the others.
        Schema.Struct({ kind: Schema.Literal("creature_discerns_illusion") }),
        Schema.Struct({
          kind: Schema.Literal("repeat_save_for_condition"),
          condition: ConditionSchema,
          ability: AbilitySchema,
          dc: DcSourceSchema,
          cadence: Schema.Literal("end_of_target_turn"),
          onSuccess: Schema.Literal("ends_condition"),
        }),
        Schema.Struct({
          kind: Schema.Literal("repeat_save_counter"),
          condition: ConditionSchema,
          ability: AbilitySchema,
          dc: DcSourceSchema,
          cadence: Schema.Literal("end_of_target_turn"),
          appliesCondition: optionalExact(Schema.Literal(true)),
          successCount: Schema.Finite,
          failureCount: Schema.Finite,
          onSuccessCount: EffectAtomSchema,
          onFailureCount: EffectAtomSchema,
        }),
        /* v8 ignore start -- @preserve -- this declarative delayed-save union arm initializes during collection; canonical delayed-save spells are decoded by catalog tests */
        Schema.Struct({
          kind: Schema.Literal("delayed_save"),
          condition: optionalExact(ConditionSchema),
          ability: AbilitySchema,
          dc: DcSourceSchema,
          cadence: Schema.Literal("start_of_caster_next_turn"),
          onSuccess: EffectAtomSchema,
          onFailure: EffectAtomSchema,
        }),
        /* v8 ignore stop -- @preserve */
        Schema.Struct({
          kind: Schema.Literal("condition_persists_after_full_duration"),
          condition: ConditionSchema,
          untilEndedBy: surfaceProse(Schema.String),
        }),
        HealHitPointsEffectSchema,
        Schema.Struct({
          kind: Schema.Literal("grant_rest_benefit"),
          benefit: Schema.Literal("short_rest"),
          target: Schema.Literal("target_creature"),
        }),
        Schema.Struct({
          kind: Schema.Literal("spell_recipient_rest_lockout"),
          resetBy: Schema.Literal("target_finishes_long_rest"),
          target: Schema.Literal("target_creature"),
        }),
        MentalMessageDeliveryEffectSchema,
        WhisperedMessageDeliveryEffectSchema,
        Schema.Struct({
          kind: Schema.Literal("prevent_hit_point_regain"),
          expiresAt: Schema.Literal("end_of_caster_next_turn"),
        }),
        Schema.Struct({
          kind: Schema.Literal("heal_to_max_hp"),
          target: Schema.Literal("target_creature"),
        }),
        Schema.Struct({
          kind: Schema.Literal("modify_max_hp"),
          direction: Schema.Literal("increase"),
          delta: DiceAmountSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("modify_max_hp"),
          direction: Schema.Literal("decrease"),
          delta: DiceAmountSchema,
          floor: optionalExact(Schema.Finite),
        }),
        Schema.Struct({
          kind: Schema.Literal("modify_ac"),
          delta: DiceDeltaSchema,
        }),
        ModifyAcSetBaseEffectSchema,
        Schema.Struct({
          kind: Schema.Literal("modify_save_dc"),
          delta: DiceDeltaSchema,
          spellSourceFilter: optionalExact(
            Schema.Struct({ className: ClassNameSchema }),
          ),
        }),
        SpellApplyConditionEffectSchema,
        Schema.Struct({
          kind: Schema.Literal("apply_condition_while_in_area_or_until_escape"),
          condition: Schema.Literal("restrained"),
        }),
        Schema.Struct({
          kind: Schema.Literal("suppress_condition_self_end"),
          condition: Schema.Literal("prone"),
        }),
        Schema.Struct({
          kind: Schema.Literal("restrict_action_usage"),
          actions: nonEmpty(
            Schema.Literals(["action", "bonus_action", "reaction"]),
          ),
          whileCondition: optionalExact(ConditionSchema),
          duration: optionalExact(
            Schema.Literals(["current_turn", "spell_duration"]),
          ),
        }),
        ActionBonusActionChoiceEffectSchema,
        Schema.Union([
          Schema.Struct({
            kind: Schema.Literal("target_effect_escape_action"),
            actor: Schema.Literal("another_creature"),
            cost: Schema.Literal("action"),
            method: Schema.Literal("shake_awake"),
            outcome: Schema.Literal("end_current_effect"),
          }),
          Schema.Struct({
            kind: Schema.Literal("target_effect_escape_action"),
            actor: Schema.Literal("target_or_creature_within_reach"),
            cost: Schema.Literal("action"),
            method: Schema.Literal("strength_athletics_against_spell_save_dc"),
            outcome: Schema.Literal("end_current_spell"),
          }),
        ]),
        Schema.Struct({
          kind: Schema.Literal("compelled_target_next_turn"),
          execution: Schema.Literal("target_next_turn"),
          options: CommandTargetNextTurnOptionsSchema,
        }),
        ForcedReactionMovementSchema,
        CompelledDashAwayEachTurnSchema,
        CasterDirectedMovementSchema,
        JumpMovementReplacementSchema,
        FeatherFallMitigationSchema,
        AudibleEffectSchema,
        Schema.Struct({
          kind: Schema.Literal("remove_condition"),
          condition: Schema.Union([
            ConditionSchema,
            nonEmpty(ConditionSchema),
            Schema.Struct({
              kind: Schema.Literal("choose"),
              from: nonEmpty(ConditionSchema),
            }),
          ]),
          poolCost: optionalExact(PositiveIntegerSchema),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_resistance"),
          damageType: DamageTypeRefSchema,
          sourceFilter: optionalExact(ResistanceSourceFilterSchema),
        }),
        Schema.Struct({
          kind: Schema.Literal("reduce_damage_taken"),
          amount: DiceAmountSchema,
          damageType: optionalExact(DamageTypeRefSchema),
        }),
        Schema.Struct({
          kind: Schema.Literal("share_damage_to_caster"),
          amount: Schema.Literal("same_as_attached_damage_taken"),
        }),
        Schema.Struct({
          kind: Schema.Literal("retaliatory_damage"),
          target: Schema.Literal("triggering_attacker"),
          damageType: DamageTypeRefSchema,
          amount: DiceAmountSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("take_standard_action"),
          action: StandardActionKindSchema,
          cost: Schema.Literal("included_in_effect"),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_alternate_action_cost"),
          ...AlternateActionCostSchema.fields,
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_extra_action"),
          restriction: ActionRestrictionSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("scale_attack_count"),
          additional: Schema.Finite,
        }),
        AttackActionAttackCapEffectSchema,
        SomaticSpellFailureChanceEffectSchema,
        RollTurnBehaviorEffectSchema,
        Schema.Struct({
          kind: Schema.Literal("modify_roll_numeric"),
          on: nonEmpty(RollKindSchema),
          delta: DiceDeltaSchema,
          weaponFilter: optionalExact(WeaponFilterSchema),
          skillFilter: optionalExact(
            Schema.Union([
              Schema.Struct({
                kind: Schema.Literal("fixed"),
                skills: nonEmpty(SkillSchema),
              }),
              Schema.Struct({
                kind: Schema.Literal("choice"),
                options: nonEmpty(SkillSchema),
              }),
            ]),
          ),
          abilityFilter: optionalExact(AbilityFilterSchema),
          count: optionalExact(Schema.Finite),
        }),
        Schema.Struct({ kind: Schema.Literal("suppress_movement_trace") }),
        Schema.Struct({
          kind: Schema.Literal("initiative_swap"),
          timing: Schema.Literal("immediately_after_initiative_roll"),
          ally: Schema.Literal("willing_ally_same_combat"),
          prohibitedByCondition: Schema.Literal("incapacitated"),
        }),
        Schema.Struct({
          kind: Schema.Literal("jack_of_all_trades_ability_check_bonus"),
        }),
        Schema.Struct({
          kind: Schema.Literal("modify_damage_numeric"),
          delta: DiceDeltaSchema,
          damageSourceFilter: optionalExact(DamageSourceFilterSchema),
          weaponFilter: optionalExact(WeaponFilterSchema),
          abilityFilter: optionalExact(nonEmpty(AbilitySchema)),
          minimumDamageTotal: optionalExact(Schema.Literal(1)),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_weapon_attack_enhancement"),
          bonus: MagicWeaponEnhancementBonusSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("modify_size_category"),
          direction: Schema.Literals(["increase", "decrease"]),
          steps: Schema.Literal(1),
        }),
        Schema.Struct({
          kind: Schema.Literal("set_size_category"),
          size: SizeSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("modify_crit_range"),
          threshold: Schema.Finite,
          attackRollFilter: Schema.Literal("weapon_or_unarmed_strike"),
          weaponFilter: optionalExact(WeaponFilterSchema),
        }),
        Schema.Struct({
          kind: Schema.Literal("transfer_weapon_bonus_to_ac"),
          maxBonus: Schema.Finite,
          from: Schema.Literal("attack_and_damage_bonus"),
          trigger: Schema.Literal("first_attack_roll_each_turn"),
          duration: Schema.Literal("start_of_next_turn"),
          weaponFilter: optionalExact(WeaponFilterSchema),
        }),
        Schema.Struct({
          kind: Schema.Literal("suppress_incoming_critical_hit"),
        }),
        Schema.Struct({
          kind: Schema.Literal("modify_roll_advantage"),
          mode: Schema.Literals(["advantage", "disadvantage"]),
          affects: optionalExact(
            Schema.Literals(["self_roll", "rolls_against_self"]),
          ),
          on: nonEmpty(RollKindSchema),
          abilityCheckTrigger: optionalExact(
            Schema.Struct({
              kind: Schema.Literal("condition_end"),
              condition: ConditionSchema,
            }),
          ),
          spellSourceFilter: optionalExact(
            Schema.Struct({ className: ClassNameSchema }),
          ),
          attackerTypeFilter: optionalExact(nonEmpty(CreatureTypeSchema)),
          skillFilter: optionalExact(
            Schema.Union([
              Schema.Struct({
                kind: Schema.Literal("fixed"),
                skills: nonEmpty(SkillSchema),
              }),
              Schema.Struct({
                kind: Schema.Literal("choice"),
                options: nonEmpty(SkillSchema),
              }),
            ]),
          ),
          conditionFilter: optionalExact(nonEmpty(ConditionSchema)),
          abilityFilter: optionalExact(AbilityFilterSchema),
          saveAbilityFilter: optionalExact(AbilityFilterSchema),
          saveSourceFilter: optionalExact(SavingThrowSourceFilterSchema),
          contextRangeFeet: optionalExact(Schema.Finite),
          attackRollTarget: optionalExact(Schema.Literal("caster")),
          count: optionalExact(Schema.Finite),
          expiresOn: optionalExact(
            Schema.Union([
              Schema.Struct({
                kind: Schema.Literal("target_uses_or_turn_start"),
              }),
              Schema.Struct({ kind: Schema.Literal("end_of_next_turn") }),
              Schema.Struct({ kind: Schema.Literal("caster_turn_start") }),
            ]),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("suppress_roll_disadvantage"),
          on: nonEmpty(RollKindSchema),
          skillFilter: optionalExact(
            Schema.Union([
              Schema.Struct({
                kind: Schema.Literal("fixed"),
                skills: nonEmpty(SkillSchema),
              }),
              Schema.Struct({
                kind: Schema.Literal("choice"),
                options: nonEmpty(SkillSchema),
              }),
            ]),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("remove_equipment_requirement"),
          requirement: Schema.Literal("strength"),
        }),
        Schema.Struct({
          kind: Schema.Literal("modify_speed"),
          delta: Schema.Finite,
          unit: Schema.Literal("feet"),
          scaling: optionalExact(
            Schema.Struct({
              axis: Schema.Literal("class"),
              tiers: nonEmpty(
                Schema.Struct({
                  atLevel: PositiveIntegerSchema,
                  delta: Schema.Finite,
                }),
              ),
            }),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("set_speed"),
          feet: Schema.Finite,
        }),
        Schema.Struct({
          kind: Schema.Literal("set_speed_ratio"),
          numerator: Schema.Finite,
          denominator: Schema.Finite,
        }),
        ForceMoveEffectSchema,
        Schema.Struct({
          kind: Schema.Literal("suspend_target"),
          until: Schema.Literal("end_of_next_turn"),
        }),
        Schema.Struct({
          kind: Schema.Literal("fall_at_end_of_next_turn_unless_reapplied"),
        }),
        Schema.Struct({
          kind: Schema.Literal("force_fall"),
          direction: Schema.Literals(["upward", "downward"]),
          maxDistanceFeet: optionalExact(Schema.Finite),
          impactAsNormalFall: optionalExact(Schema.Literal(true)),
        }),
        Schema.Struct({
          kind: Schema.Literal("enclose_target"),
          passage: Schema.Literal("nothing_in_or_out"),
          damageAcrossBarrier: Schema.Literal("none"),
          barrierDamage: Schema.Literal("immune_to_all_damage"),
          breathing: Schema.Literal("can_breathe_inside"),
          weight: Schema.Literal("weightless"),
          rolledByEnclosedCreature: Schema.Struct({
            cost: Schema.Literal("action"),
            maxDistance: Schema.Literal("half_speed"),
          }),
          movableBy: Schema.Literal("other_creatures"),
          destroyedBySpellId: surfaceReference(
            Schema.String,
            "spell-reference",
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("levitate_target"),
          initialRiseMaxFeet: Schema.Literal(20),
          suspension: Schema.Literal("spell_duration"),
          targetMovement: Schema.Struct({
            allowedBy: Schema.Literal(
              "push_or_pull_fixed_object_or_surface_within_reach",
            ),
            movementMode: Schema.Literal("as_if_climbing"),
          }),
          casterAltitudeControl: Schema.Struct({
            maxDistanceFeet: Schema.Literal(20),
            direction: Schema.Literal("up_or_down"),
            cost: Schema.Literal("magic_action_on_caster_turn"),
            targetMustRemainWithinSpellRange: Schema.Literal(true),
          }),
          selfAltitudeControl: Schema.Struct({
            maxDistanceFeet: Schema.Literal(20),
            direction: Schema.Literal("up_or_down"),
            cost: Schema.Literal("part_of_move"),
          }),
          ending: Schema.Literal("float_gently_to_ground_if_aloft"),
        }),
        Schema.Struct({ kind: Schema.Literal("grab_fixed_object") }),
        Schema.Struct({
          kind: Schema.Literal("suspend_in_area"),
          location: Schema.Literal("top"),
          until: Schema.Literal("effect_ends"),
        }),
        Schema.Struct({
          kind: Schema.Literal("fall_when_effect_ends"),
          direction: Schema.Literal("downward"),
          unlessCanStopFall: optionalExact(Schema.Literal(true)),
        }),
        Schema.Struct({
          kind: Schema.Literal("move_area"),
          distanceFeet: Schema.Finite,
          direction: Schema.Literal("away_from_caster"),
          includeCreaturesInArea: optionalExact(Schema.Literal(true)),
        }),
        Schema.Struct({
          kind: Schema.Literal("reduce_area_height"),
          amount: DiceAmountSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("end_current_effect_at_area_height_zero"),
        }),
        Schema.Struct({
          kind: Schema.Literal("ability_check_to_move_in_area"),
          ability: Schema.Literal("str"),
          skill: Schema.Literal("athletics"),
          dc: DcSourceSchema,
          onFailure: Schema.Literal("cannot_move"),
        }),
        Schema.Struct({ kind: Schema.Literal("fall_to_ground") }),
        Schema.Struct({
          kind: Schema.Literal("block_targeting"),
          scope: surfaceProjection(Schema.String, "derived-label"),
        }),
        Schema.Struct({
          kind: Schema.Literal("choose_new_target_or_lose"),
          subject: Schema.Literal("triggering_attack_or_spell"),
        }),
        Schema.Struct({
          kind: Schema.Literal("block_travel"),
          scope: surfaceProjection(Schema.String, "derived-label"),
        }),
        Schema.Struct({
          kind: Schema.Literal("end_if_created_in_occupied_space"),
        }),
        Schema.Struct({
          kind: Schema.Literal("allow_designated_creatures_safe_passage"),
        }),
        Schema.Struct({ kind: Schema.Literal("object_immune_to_all_damage") }),
        Schema.Struct({
          kind: Schema.Literal("object_destroyed_by_spell"),
          spellId: surfaceReference(Schema.String, "spell-reference"),
        }),
        Schema.Struct({
          kind: Schema.Literal("cannot_be_dispelled_by_spell"),
          spellId: surfaceReference(Schema.String, "spell-reference"),
        }),
        Schema.Struct({ kind: Schema.Literal("block_ethereal_travel") }),
        Schema.Struct({
          kind: Schema.Literal("replace_destroyed_object_section_with_area"),
          areaLabel: surfaceIdentity(Schema.String, "label"),
        }),
        Schema.Struct({
          kind: Schema.Literal("block_projectiles"),
          projectile: Schema.Literal("ordinary"),
          exception: optionalExact(Schema.Literal("giant_or_siege")),
        }),
        Schema.Struct({
          kind: Schema.Literal("block_gases_and_gaseous_creatures"),
        }),
        Schema.Struct({
          kind: Schema.Literal("block_flying_movement"),
          maxSize: Schema.Literal("small"),
          includesObjects: optionalExact(Schema.Literal(true)),
        }),
        Schema.Struct({
          kind: Schema.Literal("negate_named_effect"),
          spellId: surfaceDependency(Schema.String, "spell-reference"),
          scope: Schema.Literals(["damage_only", "all_effects"]),
        }),
        Schema.Struct({
          kind: Schema.Literal("negate_triggering_spell"),
          maxSpellLevel: optionalExact(Schema.Finite),
        }),
        Schema.Struct({ kind: Schema.Literal("reflect_triggering_spell") }),
        Schema.Struct({
          kind: Schema.Literal("waste_triggering_spell_or_effect"),
        }),
        Schema.Struct({ kind: Schema.Literal("maximize_healing_received") }),
        TransformTargetEffectSchema,
        Schema.Struct({
          kind: Schema.Literal("end_ongoing_spells"),
          maxSpellLevel: Schema.Union([
            Schema.Finite,
            Schema.Literals(["caster_slot_level", "contested_spell_level"]),
          ]),
        }),
        Schema.Struct({
          kind: Schema.Literal("end_all_curses"),
          cursedMagicItem: Schema.Literal("curse_remains_attunement_ends"),
        }),
        Schema.Struct({ kind: Schema.Literal("see_invisible_and_ethereal") }),
        Schema.Struct({
          kind: Schema.Literal("grant_sense"),
          sense: Schema.Literals(["darkvision", "blindsight", "truesight"]),
          rangeFeet: Schema.Finite,
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_sense"),
          sense: Schema.Literal("tremorsense"),
          rangeFeet: Schema.Finite,
          requiresContactWith: optionalExact(Schema.Literal("stone")),
        }),
        Schema.Struct({
          kind: Schema.Literal("modify_sense_range"),
          sense: Schema.Literals([
            "darkvision",
            "blindsight",
            "tremorsense",
            "truesight",
          ]),
          grantIfAbsentFeet: Schema.Finite,
          increaseIfPresentFeet: Schema.Finite,
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_language_understanding"),
          scope: Schema.Literals([
            "spoken_or_signed",
            "spoken_signed_written_literal",
          ]),
          intelligibleToAnyLanguageKnower: Schema.Boolean,
          writtenRequiresTouch: optionalExact(Schema.Literal(true)),
          excludesCodesAndSecretMessages: optionalExact(Schema.Literal(true)),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_creature_communication"),
          creatureType: CreatureTypeSchema,
          includesInfluenceActionOptions: Schema.Boolean,
        }),
        Schema.Struct({ kind: Schema.Literal("deny_opportunity_attack") }),
        Schema.Struct({
          kind: Schema.Literal("grant_temp_hp"),
          amount: DiceAmountSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("prevent_drop_to_0_hp"),
          replacementHp: Schema.Finite,
          consumesEffect: optionalExact(Schema.Literal(true)),
        }),
        Schema.Struct({
          kind: Schema.Literal("negate_instant_death"),
          consumesEffect: optionalExact(Schema.Literal(true)),
        }),
        Schema.Struct({ kind: Schema.Literal("make_stable") }),
        Schema.Struct({
          kind: Schema.Literal("revive_dead_creature"),
          deathWindow: Schema.Struct({
            unit: Schema.Literals(["minute", "day"]),
            amount: PositiveIntegerSchema,
          }),
          hitPoints: PositiveIntegerSchema,
          spiritConsent: Schema.Literal("can_refuse"),
          excludedDeathCauses: optionalExact(
            Schema.Tuple([Schema.Literal("old_age")]),
          ),
          excludedCreatureTypes: optionalExact(
            Schema.Tuple([Schema.Literal("undead")]),
          ),
          missingBodyParts: Schema.Literal("not_restored"),
          returningOngoingEffects: Schema.Struct({
            conditions: Schema.Literal("preserve_if_duration_ongoing"),
            magicalContagions: Schema.Literal("preserve_if_duration_ongoing"),
            curses: Schema.Literal("preserve_if_duration_ongoing"),
            exhaustion: Schema.Struct({
              kind: Schema.Literal("reduce_by"),
              amount: PositiveIntegerSchema,
            }),
            attunement: Schema.Literal("ends"),
          }),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_feat"),
          category: Schema.Literals([
            "general",
            "fighting_style",
            "epic_boon",
            "origin",
          ]),
          openFallback: optionalExact(Schema.Literal("any_qualifying_feat")),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_feat"),
          categories: nonEmpty(
            Schema.Literals([
              "general",
              "fighting_style",
              "epic_boon",
              "origin",
            ]),
          ),
          openFallback: optionalExact(Schema.Literal("any_qualifying_feat")),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_proficiency"),
          proficiency: ProficiencyGrantSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_expertise"),
          choiceCount: ClassLevelChoiceCountSchema,
          skills: Schema.Union([
            Schema.Struct({
              kind: Schema.Literal(
                "owned_skill_proficiencies_without_expertise",
              ),
            }),
            Schema.Struct({
              kind: Schema.Literal(
                "listed_owned_skill_proficiencies_without_expertise",
              ),
              skills: nonEmpty(SkillSchema),
            }).pipe(
              Schema.check(
                Schema.makeFilter((source) => distinctSkills(source.skills), {
                  /* v8 ignore next 2 -- @preserve -- this callback only formats the diagnostic after a malformed Expertise source repeats a skill */
                  message:
                    "Listed Expertise skill source must contain distinct skills.",
                }),
              ),
            ),
          ]),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_language"),
          languageId: surfaceIdentity(NonEmptyTrimmedStringSchema, "reference"),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_hidden_language_messages"),
          languageId: surfaceIdentity(NonEmptyTrimmedStringSchema, "reference"),
          message: Schema.Struct({
            kind: Schema.Literal("hidden_language_message"),
          }),
          spotting: Schema.Struct({
            languageKnowers: Schema.Literal("automatic"),
            others: Schema.Struct({
              ability: Schema.Literal("int"),
              skill: Schema.Literal("investigation"),
              dc: Schema.Literal(15),
            }),
          }),
          deciphering: Schema.Struct({
            withoutLanguageRequires: Schema.Literal("magic"),
          }),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_language_choice"),
          source: Schema.Literal("character_creation_language_tables"),
          count: PositiveIntegerSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_spell_access"),
          spellId: surfaceDependency(Schema.String, "spell-reference"),
          mode: SpellAccessModeSchema,
          dcOverride: optionalExact(DcSourceSchema),
          areaOverride: optionalExact(AreaShapeSpecSchema),
          targetRestriction: optionalExact(GrantedSpellTargetRestrictionSchema),
          durationOverride: optionalExact(GrantedSpellDurationOverrideSchema),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_spell_access_choice"),
          spellList: Schema.Literals(CLASS_SPELLCASTING_CLASS_NAMES),
          spellLevel: SpellLevelSchema,
          mode: SpellAccessModeSchema,
          count: PositiveIntegerSchema,
          replacement: optionalExact(
            Schema.Struct({
              trigger: Schema.Literal("class_level_gain"),
              replacementCount: PositiveIntegerSchema,
            }),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_class_level_prepared_spell_access"),
          tiers: nonEmpty(
            Schema.Struct({
              minimumClassLevel: PositiveIntegerSchema,
              spellIds: nonEmpty(
                surfaceReference(NonEmptyTrimmedStringSchema, "spell-list"),
              ),
            }),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_land_choice_prepared_spell_access"),
          choice: Schema.Struct({
            kind: Schema.Literal("druid_circle_land"),
            trigger: Schema.Literal("long_rest"),
          }),
          spellsByLand: Schema.Struct({
            arid: nonEmpty(
              Schema.Struct({
                minimumClassLevel: PositiveIntegerSchema,
                spellIds: nonEmpty(
                  surfaceReference(NonEmptyTrimmedStringSchema, "spell-list"),
                ),
              }),
            ),
            polar: nonEmpty(
              Schema.Struct({
                minimumClassLevel: PositiveIntegerSchema,
                spellIds: nonEmpty(
                  surfaceReference(NonEmptyTrimmedStringSchema, "spell-list"),
                ),
              }),
            ),
            temperate: nonEmpty(
              Schema.Struct({
                minimumClassLevel: PositiveIntegerSchema,
                spellIds: nonEmpty(
                  surfaceReference(NonEmptyTrimmedStringSchema, "spell-list"),
                ),
              }),
            ),
            tropical: nonEmpty(
              Schema.Struct({
                minimumClassLevel: PositiveIntegerSchema,
                spellIds: nonEmpty(
                  surfaceReference(NonEmptyTrimmedStringSchema, "spell-list"),
                ),
              }),
            ),
          }),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_spell_free_casts"),
          spellId: surfaceDependency(
            NonEmptyTrimmedStringSchema,
            "spell-reference",
          ),
          count: Schema.Union([
            PositiveIntegerSchema,
            Schema.Struct({
              kind: Schema.Literal("proficiency_bonus"),
            }),
          ]),
          resetCadence: Schema.Literals(["long_rest", "short_or_long_rest"]),
          casterSavingThrow: optionalExact(
            Schema.Struct({
              scope: Schema.Literal("patron_contact"),
              outcome: Schema.Literal("automatic_success"),
            }),
          ),
          scaling: optionalExact(
            Schema.Struct({
              axis: Schema.Literal("class"),
              tiers: nonEmpty(
                Schema.Struct({
                  atLevel: PositiveIntegerSchema,
                  count: PositiveIntegerSchema,
                }),
              ),
            }),
          ),
        }).pipe(
          /* v8 ignore start -- @preserve -- a free-cast grant that combines a numeric count with class scaling is malformed authored input */
          Schema.check(
            Schema.makeFilter(
              (grant) =>
                typeof grant.count === "number" || grant.scaling === undefined,
              {
                /* v8 ignore next 2 -- @preserve -- this callback only formats the diagnostic after a malformed free-cast grant supplies both a numeric count and class scaling */
                message:
                  "Proficiency Bonus spell free-cast counts must not also carry class-level scaling.",
              },
            ),
          ),
          /* v8 ignore stop -- @preserve */
        ),
        Schema.Struct({
          kind: Schema.Literal("grant_die_token"),
          die: DiceAmountSchema,
          trigger: Schema.Literal("failed_d20_test"),
          duration: Schema.Struct({
            unit: Schema.Literal("hour"),
            amount: PositiveIntegerSchema,
          }),
          maxHeld: PositiveIntegerSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_bonus_action_attack"),
          attack: Schema.Literal("unarmed_strike"),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_unarmed_strike_damage_type_choice"),
          damageTypeChoice: Schema.Tuple([
            Schema.Literal("force"),
            Schema.Literal("unarmed_strike_normal"),
          ]),
        }),
        Schema.Struct({
          kind: Schema.Literal("replace_damage_die"),
          die: DiceAmountSchema,
          scope: Schema.Literal("unarmed_or_monk_weapon"),
        }),
        Schema.Struct({
          kind: Schema.Literal("substitute_ability_for_rolls"),
          use: AbilitySchema,
          replaces: AbilitySchema,
          on: nonEmpty(
            Schema.Literals([
              "attack_roll",
              "damage_roll",
              "unarmed_strike_save_dc",
            ]),
          ),
          scope: Schema.Literal("unarmed_or_monk_weapon"),
        }),
        Schema.Struct({
          kind: Schema.Literal("offer_ability_substitution_for_ability_checks"),
          use: AbilitySchema,
          skillFilter: Schema.Struct({
            kind: Schema.Literal("fixed"),
            skills: nonEmpty(SkillSchema),
          }),
          requiredActiveFeature: optionalExact(
            Schema.Struct({
              kind: Schema.Literal("class_feature"),
              unitId: surfaceReference(Schema.String, "unit-reference"),
            }),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("offer_ability_substitution_for_jump_distance"),
          use: AbilitySchema,
          replaces: AbilitySchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_condition_immunity"),
          condition: ConditionSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("suppress_condition_benefit"),
          condition: ConditionSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_damage_immunity"),
          damageType: DamageTypeSchema,
        }),
        Schema.Struct({ kind: Schema.Literal("block_max_hp_reduction") }),
        Schema.Struct({ kind: Schema.Literal("ignore_difficult_terrain") }),
        Schema.Struct({
          kind: Schema.Literal("block_magical_speed_reduction"),
        }),
        Schema.Struct({
          kind: Schema.Literal("block_magical_condition"),
          condition: ConditionSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("escape_nonmagical_restraints"),
          movementCostFeet: PositiveIntegerSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("set_ability_score"),
          ability: AbilitySchema,
          value: Schema.Finite,
          mode: Schema.Literals(["set", "floor"]),
        }),
        Schema.Struct({
          kind: Schema.Literal("modify_ability_score"),
          ability: AbilitySchema,
          delta: Schema.Finite,
          minimum: optionalExact(Schema.Finite),
          maximum: optionalExact(Schema.Finite),
        }),
        Schema.Struct({
          kind: Schema.Literal("modify_proficiency_bonus"),
          delta: Schema.Finite,
          minimum: optionalExact(Schema.Finite),
          maximum: optionalExact(Schema.Finite),
        }),
        Schema.Struct({
          kind: Schema.Literal("detect"),
          property: DetectionPropertySchema,
          radiusFeet: Schema.Finite,
        }),
        Schema.Struct({
          kind: Schema.Literal("magical_identity_mask"),
          creatureBranch: Schema.Struct({
            chosenCreatureType: Schema.Literal("other_than_actual_type"),
            treatedAsBy: Schema.Literal("spells_and_magical_effects"),
          }),
          objectBranch: Schema.Struct({
            auraAppearance: Schema.Literal(
              "nonmagical_magical_or_chosen_school",
            ),
            observedBy: Schema.Literal(
              "spells_and_magical_effects_detecting_magical_auras",
            ),
          }),
        }),
        Schema.Struct({
          kind: Schema.Literal("locate_kind"),
          subjectKinds: nonEmpty(LocateKindSubjectSchema),
          maxDistanceFeet: PositiveIntegerSchema,
          match: Schema.Literal("closest"),
          query: Schema.Literal("described_or_named_specific_kind"),
          result: Schema.Literal("direction_and_distance"),
        }),
        Schema.Struct({
          kind: Schema.Literal("object_location_sense"),
          searchModes: ObjectLocationSenseSearchModesSchema,
          maxDistanceFeet: PositiveIntegerSchema,
          result: Schema.Literal("direction_to_location_and_movement"),
          blockedBy: Schema.Literal("any_thickness_of_lead_direct_path"),
        }),
        CreatureLocationSenseEffectSchema,
        Schema.Struct({
          kind: Schema.Literal(
            "block_divination_targeting_and_scrying_perception",
          ),
        }),
        DivinationOmenEffectSchema,
        DivinationQuestionAnswerEffectSchema,
        PlanarEntityAnswersEffectSchema,
        CourierTaskEffectSchema,
        EtherealPhaseEffectSchema,
        Schema.Struct({
          kind: Schema.Literal("grant_speed"),
          speedKind: Schema.Literals(["fly", "swim", "climb", "burrow"]),
          feet: Schema.Union([Schema.Finite, LinkedSpeedSchema]),
          hover: optionalExact(Schema.Boolean),
        }),
        LiquidSurfaceTraversalSchema,
        Schema.Struct({ kind: Schema.Literal("ignore_web_restrictions") }),
        Schema.Struct({
          kind: Schema.Literal("alter_item_kind"),
          newKind: surfaceIdentity(Schema.String, "reference"),
        }),
        Schema.Struct({
          kind: Schema.Literal("natural_weapons"),
          damageType: AlterSelfNaturalWeaponGrowthDamageTypeChoiceSchema,
          damageDie: Schema.Literal(6),
          replacesAbility: Schema.Literal("str"),
          attackRollAbility: Schema.Literal("spellcasting"),
          damageRollAbility: Schema.Literal("spellcasting"),
        }),
        Schema.Struct({ kind: Schema.Literal("water_breathing") }),
        Schema.Struct({
          kind: Schema.Literal("teleport"),
          maxFeet: Schema.Finite,
          destination: Schema.Literal("unoccupied_visible_space"),
        }),
        Schema.Struct({
          kind: Schema.Literal("teleport"),
          maxFeet: Schema.Finite,
          destination: Schema.Literal("unoccupied_space"),
          transports: Schema.Literal("rider"),
        }),
        Schema.Struct({
          kind: Schema.Literal("teleport"),
          maxFeet: PositiveIntegerSchema,
          destination: Schema.Literal("seen_visualized_or_described_space"),
          companion: Schema.Struct({
            disposition: TargetDispositionSchema,
            withinFeet: PositiveIntegerSchema,
            arrivesWithinFeet: PositiveIntegerSchema,
          }),
          blockedArrivalDamage: Schema.Struct({
            expr: DiceExprSchema,
            damageType: DamageTypeSchema,
          }),
        }),
        Schema.Struct({
          kind: Schema.Literal("transport_exile"),
          destination: Schema.Literals([
            "demiplane",
            "astral_plane",
            "ethereal_plane",
            "plane_of_origin",
            "different_plane",
          ]),
          afterFullDuration: optionalExact(
            Schema.Struct({
              creatureTypes: Schema.NonEmptyArray(CreatureTypeSchema),
              destination: Schema.Literal(
                "plane_associated_with_creature_type",
              ),
            }),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("make_weapon_attack"),
          weapon: Schema.Literal("material_component"),
          abilityOverride: optionalExact(Schema.Literal("spellcasting")),
          damageTypeChoice: optionalExact(
            nonEmpty(Schema.Literals(["radiant", "weapon_normal"])),
          ),
          bonusDamage: optionalExact(
            Schema.Struct({
              damageType: DamageTypeRefSchema,
              amount: DiceAmountSchema,
            }),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("override_attached_weapon_attack"),
          replacesAbility: Schema.Literal("str"),
          attackRollAbility: Schema.Literal("spellcasting"),
          damageRollAbility: Schema.Literal("spellcasting"),
          attackScope: Schema.Literal("melee_attacks_using_attached_weapon"),
          damageDie: DiceAmountSchema,
          damageTypeChoice: Schema.Tuple([
            Schema.Literal("force"),
            Schema.Literal("weapon_normal"),
          ]),
        }),
        Schema.Struct({
          kind: Schema.Literal("container_storage"),
          storage: Schema.Struct({
            maxWeightPounds: Schema.Finite,
            maxVolumeCubicFeet: Schema.Finite,
            weightOverridePounds: optionalExact(Schema.Finite),
            airSupply: optionalExact(
              Schema.Struct({
                sharedMinutes: Schema.Finite,
              }),
            ),
            extradimensional: optionalExact(Schema.Literal(true)),
          }),
        }),
        ExtradimensionalSpaceEffectSchema,
        Schema.Struct({
          kind: Schema.Literal("create_sensor"),
          visibility: Schema.Literal("invisible"),
          durability: Schema.Literal("invulnerable"),
          sensorSenses: optionalExact(
            nonEmpty(
              Schema.Struct({
                kind: Schema.Literals([
                  "darkvision",
                  "blindsight",
                  "tremorsense",
                  "truesight",
                ]),
                rangeFeet: Schema.Finite,
              }),
            ),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("remote_perception"),
          senses: nonEmpty(Schema.Literals(["seeing", "hearing"])),
          switchCost: optionalExact(Schema.Literal("bonus_action")),
        }),
        Schema.Struct({
          kind: Schema.Literal("emit_bright_and_dim_illumination"),
          brightRadiusFeet: PositiveIntegerSchema,
          dimAdditionalFeet: PositiveIntegerSchema,
          sunlight: optionalExact(Schema.Literal(true)),
        }),
        Schema.Struct({
          kind: Schema.Literal("emit_bright_illumination"),
          radiusFeet: PositiveIntegerSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("emit_dim_illumination"),
          radiusFeet: PositiveIntegerSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal(
            "emit_dim_illumination_until_end_of_caster_next_turn",
          ),
          radiusFeet: PositiveIntegerSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("spell_created_held_object"),
          heldBy: Schema.Literal("caster"),
          requirements: nonEmpty(SpellCreatedHeldObjectRequirementSchema),
          disappearsWhen: nonEmpty(
            SpellCreatedHeldObjectDisappearanceTriggerSchema,
          ),
          reEvoke: Schema.Struct({
            cost: Schema.Struct({ kind: Schema.Literal("bonus_action") }),
            requirements: nonEmpty(SpellCreatedHeldObjectRequirementSchema),
          }),
        }),
        Schema.Struct({
          kind: Schema.Literal("composite"),
          effects: nonEmpty(EffectAtomSchema),
        }),
        Schema.Struct({
          kind: Schema.Literal("choose_effect_mode"),
          label: surfaceProjection(Schema.String, "derived-label"),
          options: nonEmpty(
            Schema.Struct({
              id: surfaceProtocol(Schema.String, "optionId"),
              displayName: surfaceIdentity(Schema.String, "displayName"),
              effects: nonEmpty(OngoingEffectSchema),
            }),
          ),
        }),
        Schema.Struct({ kind: Schema.Literal("block_reanimation") }),
        Schema.Struct({
          kind: Schema.Literal("ignite_objects"),
          filter: ObjectFilterSchema,
        }),
        StoneShapingEffectSchema,
        Schema.Struct({
          kind: Schema.Literal("create_object"),
          maxSize: SizeSchema,
          shape: optionalExact(AreaShapeSpecSchema),
          consumable: optionalExact(Schema.Literal(true)),
          durability: optionalExact(CreatedObjectDurabilitySchema),
          // Named, so that the published JSON schema refers to its many shapes.
          // Ajv checks what isn't a reference in one function, which ran out of
          // Node 24's stack.
        }).pipe(Schema.annotate({ identifier: "CreateObjectEffect" })),
        Schema.Struct({
          kind: Schema.Literal("create_illusion"),
          maxSize: SizeSchema,
          channels: nonEmpty(IllusionSensoryChannelSchema),
        }),
        Schema.Struct({
          kind: Schema.Literal("create_phantasmal_illusion"),
          maxCubeSideFeet: Schema.Literal(10),
          channels: nonEmpty(IllusionSensoryChannelSchema),
          perception: Schema.Literal("target_only"),
          rationalization: Schema.Literal("treat_illogical_outcomes_as_real"),
        }),
        Schema.Struct({ kind: Schema.Literal("force_drop_item") }),
        Schema.Struct({
          kind: Schema.Literal("move_object"),
          maxDistanceFeet: Schema.Finite,
        }),
        Schema.Struct({
          kind: Schema.Literal("pull_object_away"),
          maxDistanceFeet: Schema.Finite,
        }),
        Schema.Struct({ kind: Schema.Literal("manipulate_object") }),
        Schema.Struct({ kind: Schema.Literal("break_concentration") }),
        Schema.Struct({
          kind: Schema.Literal("damage_structure"),
          amount: DiceAmountSchema,
          damageType: DamageTypeRefSchema,
          structureContact: Schema.Literal("ground_in_area"),
        }),
        Schema.Struct({
          kind: Schema.Literal("collapse_structure"),
          trigger: Schema.Literal("structure_drops_to_0_hp"),
        }),
        Schema.Struct({
          kind: Schema.Literal("bury_in_rubble"),
          escape: Schema.Struct({
            kind: Schema.Literal("ability_check"),
            ability: Schema.Literal("str"),
            skill: Schema.Literal("athletics"),
            dc: Schema.Finite,
            action: Schema.Literal("action"),
          }),
        }),
        Schema.Struct({ kind: Schema.Literal("bond_objects") }),
        Schema.Struct({
          kind: Schema.Literal("lock_object"),
          password: optionalExact(surfaceProse(Schema.String)),
        }),
        Schema.Struct({
          kind: Schema.Literal("release_object_access"),
          mundaneLockLimit: Schema.Literal(1),
        }),
        Schema.Struct({
          kind: Schema.Literal("suppress_arcane_lock"),
          duration: Schema.Struct({
            unit: Schema.Literal("minute"),
            amount: Schema.Literal(10),
          }),
          allowsOpenClose: Schema.Literal(true),
        }),
        Schema.Struct({
          kind: Schema.Literal("reposition_attachment"),
          maxMoveFeet: optionalExact(Schema.Finite),
          destination: optionalExact(
            Schema.Struct({
              kind: Schema.Literals([
                "visible_unoccupied_space",
                "visible_space",
                "spot_within_spell_range",
              ]),
              chooser: Schema.Literal("caster"),
            }),
          ),
        }),
        Schema.Struct({ kind: Schema.Literal("area_is_difficult_terrain") }),
        Schema.Struct({ kind: Schema.Literal("area_emits_dim_light") }),
        Schema.Struct({ kind: Schema.Literal("area_is_lightly_obscured") }),
        Schema.Struct({ kind: Schema.Literal("area_is_heavily_obscured") }),
        Schema.Struct({ kind: Schema.Literal("douse_exposed_flames") }),
        Schema.Struct({ kind: Schema.Literal("area_is_magical_darkness") }),
        Schema.Struct({
          kind: Schema.Literal("area_of_silence"),
          soundBoundary: Schema.Literal("blocks_creation_and_passage"),
          appliesWhen: Schema.Literal("entirely_inside_area"),
          grantsDamageImmunity: Schema.Literal("thunder"),
          imposesCondition: Schema.Literal("deafened"),
          preventsSpellComponent: Schema.Literal("verbal"),
        }),
        Schema.Struct({
          kind: Schema.Literal("truthfulness_constraint"),
          prohibitedCommunication: Schema.Literal("deliberate_lie"),
          appliesWhile: Schema.Literal("in_spell_area"),
          targetAwareness: Schema.Literal("aware_of_spell"),
          allowedResponse: Schema.Literal("evasive_or_silent_truthful"),
        }),
        Schema.Struct({
          kind: Schema.Literal("reveal_save_outcome_to_caster"),
        }),
        Schema.Struct({
          kind: Schema.Literals([
            "end_overlapping_spell_created_bright_or_dim_light",
            "end_overlapping_spell_created_darkness",
          ]),
          maxSpellLevel: SpellLevelSchema,
        }),
        Schema.Struct({
          kind: Schema.Literal("area_anchor_or_layering_requirement"),
          anchor: Schema.Struct({
            kind: Schema.Literal("between_solid_masses"),
            count: Schema.Literal(2),
          }),
          layering: Schema.Struct({
            kind: Schema.Literal("across_surface"),
            surfaces: Schema.Tuple([
              Schema.Literal("floor"),
              Schema.Literal("wall"),
              Schema.Literal("ceiling"),
            ]),
            flatSurfaceDepthFeet: Schema.Literal(5),
          }),
          unmetOutcome: Schema.Struct({
            kind: Schema.Literal("collapse_and_end_effect"),
            timing: Schema.Literal("start_of_caster_next_turn"),
          }),
        }),
        Schema.Struct({
          kind: Schema.Literal("area_section_burns_away"),
          section: Schema.Struct({
            kind: Schema.Literal("cube"),
            sideFeet: Schema.Literal(5),
          }),
          exposure: Schema.Literal("fire"),
          burnsAwayAfter: Schema.Struct({
            unit: Schema.Literal("round"),
            amount: Schema.Literal(1),
          }),
          creatureStartsTurnInFireDamage: Schema.Struct({
            damageType: Schema.Literal("fire"),
            amount: DiceAmountSchema,
          }),
        }),
        Schema.Struct({ kind: Schema.Literal("area_has_strong_wind") }),
        Schema.Struct({
          kind: Schema.Literal("prevent_ranged_weapon_attacks"),
        }),
        Schema.Struct({
          kind: Schema.Literal("area_movement_cost_multiplier"),
          multiplier: PositiveIntegerSchema,
          appliesTo: Schema.Literals(["any_movement", "toward_source"]),
        }),
        Schema.Struct({
          kind: Schema.Literal("plant_enrichment"),
          duration: Schema.Struct({
            unit: Schema.Literal("day"),
            amount: PositiveIntegerSchema,
          }),
          harvestYieldMultiplier: PositiveIntegerSchema,
          benefitLimit: Schema.Struct({
            kind: Schema.Literal("one_application_per_year"),
          }),
        }),
        Schema.Struct({
          kind: Schema.Literal("grant_cover"),
          cover: Schema.Literal("three_quarters"),
        }),
        Schema.Struct({ kind: Schema.Literal("block_line_of_sight") }),
        Schema.Struct({
          kind: Schema.Literal("prevent_creature_passage"),
          exceptCreatureTypes: nonEmpty(CreatureTypeSchema),
          allowsThroughBarrier: nonEmpty(
            Schema.Literals([
              "spells",
              "ranged_attacks",
              "reach_weapon_attacks",
            ]),
          ),
        }),
        Schema.Struct({
          kind: Schema.Literal("prevent_spellcasting_and_magic_actions"),
        }),
        Schema.Struct({
          kind: Schema.Literal("prevent_magical_ranged_attacks"),
        }),
        Schema.Struct({
          kind: Schema.Literal("block_magical_targeting_and_aoe"),
        }),
        Schema.Struct({
          kind: Schema.Literal("block_teleport_and_planar_travel"),
        }),
        Schema.Struct({ kind: Schema.Literal("suppress_magic_items") }),
        Schema.Struct({
          kind: Schema.Literal("suppress_ongoing_magic_effects"),
          exceptSources: nonEmpty(Schema.Literals(["artifact", "deity"])),
          suppressedTimeCountsAgainstDuration: Schema.Literal(true),
        }),
        Schema.Struct({
          kind: Schema.Literal("ordered_barrier_layers"),
          layers: nonEmpty(
            Schema.Struct({
              order: Schema.Finite,
              label: surfaceIdentity(Schema.String, "label"),
              save: optionalExact(
                Schema.Struct({
                  ability: AbilitySchema,
                  dc: DcSourceSchema,
                  onFail: EffectAtomSchema,
                  onSuccess: SaveSuccessOutcomeSchema,
                }),
              ),
              passiveEffects: optionalExact(nonEmpty(EffectAtomSchema)),
              destroyedBy: surfaceProse(Schema.String),
            }),
          ),
        }),
        Schema.Struct({ kind: Schema.Literal("allow_reaction_stand_up") }),
        Schema.Struct({
          kind: Schema.Literal("revert_shape_shift_to_true_form"),
          onlyIfTargetIsShapeShifted: Schema.Literal(true),
        }),
        Schema.Struct({
          kind: Schema.Literal("suppress_shape_shifting_while_in_area"),
          onlyIfTargetIsShapeShifted: Schema.Literal(true),
        }),
        Schema.Struct({ kind: Schema.Literal("none") }),
      ]),
  ).pipe(Schema.annotate({ identifier: "EffectAtom" }));

export const AreaScopedEffectAtomSchema = AreaPushUnsecuredObjectsSchema;
export const AreaDirectEffectAtomSchema = Schema.Union([
  EffectAtomSchema,
  AreaScopedEffectAtomSchema,
]);

export const SaveSuccessOutcomeSchema: Schema.Codec<
  SaveSuccessOutcome,
  unknown,
  never,
  never
> = Schema.suspend(() =>
  Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("half_damage"),
    }),
    EffectAtomSchema,
  ]),
).pipe(Schema.annotate({ identifier: "SaveSuccessOutcome" }));

export const RepeatSaveSpecSchema = Schema.Struct({
  cadence: Schema.Literals([
    "end_of_target_turn",
    "on_target_takes_damage",
    "after_caster_directed_movement",
  ]),
  /** The save is only made when this holds at the cadence. */
  onlyWhen: optionalExact(
    Schema.Literal("target_lacks_line_of_sight_to_caster"),
  ),
  rollMode: optionalExact(Schema.Literal("advantage")),
  onSuccess: Schema.Literal("ends_on_target"),
  onFailAgain: optionalExact(EffectAtomSchema),
  successesRequired: optionalExact(Schema.Finite),
  failuresRequired: optionalExact(Schema.Finite),
  onFailureThreshold: optionalExact(Schema.Literal("locks_duration")),
});

export const RandomTableRollSchema = Schema.Struct({
  die: Schema.Finite,
  modifier: optionalExact(Schema.Finite),
});

export const RandomTableOutcomeSchema: Schema.Codec<
  RandomTableOutcome,
  unknown,
  never,
  never
> = Schema.suspend(() =>
  Schema.Struct({
    min: Schema.Finite,
    max: Schema.Finite,
    label: surfaceProjection(Schema.String, "derived-label"),
    phases: optionalExact(nonEmpty(ActivationPhaseSchema)),
  }),
).pipe(Schema.annotate({ identifier: "RandomTableOutcome" }));

export const OngoingRandomTableOutcomeSchema: Schema.Codec<
  OngoingRandomTableOutcome,
  unknown,
  never,
  never
> = Schema.suspend(() =>
  Schema.Struct({
    min: Schema.Finite,
    max: Schema.Finite,
    label: surfaceProjection(Schema.String, "derived-label"),
    effects: optionalExact(nonEmpty(OngoingEffectSchema)),
  }),
).pipe(Schema.annotate({ identifier: "OngoingRandomTableOutcome" }));

export const PhaseContinuationSchema: Schema.Codec<
  PhaseContinuation,
  unknown,
  never,
  never
> = Schema.suspend(() =>
  Schema.Struct({
    kind: Schema.Literal("repeat"),
    when: ContinuationPredicateSchema,
    limits: nonEmpty(ContinuationLimitSchema),
    next: nonEmpty(ActivationPhaseSchema),
  }),
).pipe(Schema.annotate({ identifier: "PhaseContinuation" }));

export const ActivationPhaseSchema: Schema.Codec<
  ActivationPhase,
  unknown,
  never,
  never
> = Schema.suspend(
  (): Schema.Codec<ActivationPhase, unknown, never, never> =>
    Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("attack_roll"),
        attachment: AttachmentSchema,
        attackKind: Schema.Literals([
          "ranged_spell_attack",
          "melee_spell_attack",
        ]),
        onHit: nonEmpty(EffectAtomSchema),
        onMiss: nonEmpty(EffectAtomSchema),
        continue: optionalExact(PhaseContinuationSchema),
      }),
      Schema.Struct({
        kind: Schema.Literal("save_gate"),
        attachment: AttachmentSchema,
        ability: AbilitySchema,
        dc: DcSourceSchema,
        onFail: EffectAtomSchema,
        onSuccess: SaveSuccessOutcomeSchema,
        repeatSaves: optionalExact(nonEmpty(RepeatSaveSpecSchema)),
        autoSuccessIfCasterSlotGte: optionalExact(
          Schema.Literal("triggering_spell_level"),
        ),
        autoSuccessIfTarget: optionalExact(ForbiddenValueSchema),
        autoFailIfTarget: optionalExact(
          SaveGateTargetAutoFailurePredicateSchema,
        ),
        saveAppliesIf: optionalExact(
          Schema.Literals(["unwilling_target", "unwilling_creature_target"]),
        ),
        saveCoverBenefit: optionalExact(SaveCoverBenefitDenialSchema),
        usageLimit: optionalExact(UsageLimitSchema),
      }),
      Schema.Struct({
        kind: Schema.Literal("save_gate"),
        attachment: CreatureTargetAttachmentSchema,
        ability: AbilitySchema,
        dc: DcSourceSchema,
        onFail: EffectAtomSchema,
        onSuccess: SaveSuccessOutcomeSchema,
        repeatSaves: optionalExact(nonEmpty(RepeatSaveSpecSchema)),
        autoSuccessIfCasterSlotGte: optionalExact(
          Schema.Literal("triggering_spell_level"),
        ),
        autoSuccessIfTarget: SaveGateTargetAutoSuccessPredicateSchema,
        saveAppliesIf: optionalExact(
          Schema.Literals(["unwilling_target", "unwilling_creature_target"]),
        ),
        saveCoverBenefit: optionalExact(SaveCoverBenefitDenialSchema),
        usageLimit: optionalExact(UsageLimitSchema),
      }),
      Schema.Struct({
        kind: Schema.Literal("save_gate"),
        attachment: AreaAttachmentSchema,
        ability: AbilitySchema,
        dc: DcSourceSchema,
        onFail: EffectAtomSchema,
        onSuccess: SaveSuccessOutcomeSchema,
        repeatSaves: optionalExact(nonEmpty(RepeatSaveSpecSchema)),
        autoSuccessIfCasterSlotGte: optionalExact(
          Schema.Literal("triggering_spell_level"),
        ),
        autoSuccessIfTarget: AnySaveGateTargetAutoSuccessPredicateSchema,
        saveAppliesIf: optionalExact(
          Schema.Literals(["unwilling_target", "unwilling_creature_target"]),
        ),
        saveCoverBenefit: optionalExact(SaveCoverBenefitDenialSchema),
        usageLimit: optionalExact(UsageLimitSchema),
      }),
      Schema.Struct({
        kind: Schema.Literal("ability_check_gate"),
        attachment: AttachmentSchema,
        ability: SpellcastingAbilityCheckAbilitySchema,
        skill: optionalExact(SkillSchema),
        dc: Schema.Finite,
        onPass: EffectAtomSchema,
        onFail: optionalExact(EffectAtomSchema),
        autoSuccessIfCasterSlotGte: optionalExact(
          Schema.Literal("target_spell_level"),
        ),
      }),
      Schema.Struct({
        kind: Schema.Literal("random_table"),
        roll: RandomTableRollSchema,
        outcomes: nonEmpty(RandomTableOutcomeSchema),
      }),
      Schema.Struct({
        kind: Schema.Literal("direct"),
        attachment: AreaAttachmentSchema,
        effects: nonEmpty(AreaDirectEffectAtomSchema),
        mode: optionalExact(CastTimeEffectModeChoiceSchema),
      }),
      Schema.Struct({
        kind: Schema.Literal("direct"),
        attachment: AttachmentSchema,
        effects: optionalExact(nonEmpty(EffectAtomSchema)),
        mode: optionalExact(CastTimeEffectModeChoiceSchema),
      }),
    ]),
).pipe(Schema.annotate({ identifier: "ActivationPhase" }));

function ongoingEffectSchema(): Schema.Codec<
  OngoingEffect,
  unknown,
  never,
  never
> {
  return Schema.Union([
    EffectAtomSchema,
    Schema.Struct({
      kind: Schema.Literal("random_table"),
      roll: RandomTableRollSchema,
      outcomes: nonEmpty(OngoingRandomTableOutcomeSchema),
    }),
    Schema.Struct({
      kind: Schema.Literal("save_gate"),
      attachment: optionalExact(AreaAttachmentSchema),
      ability: AbilitySchema,
      dc: DcSourceSchema,
      onFail: EffectAtomSchema,
      onSuccess: SaveSuccessOutcomeSchema,
      targetVisibility: optionalExact(TargetVisibilityRequirementSchema),
      saveApplication: optionalExact(
        Schema.Struct({
          kind: Schema.Literal("caster_may_force_target_save"),
        }),
      ),
      target: optionalExact(SpatialManifestationTargetSchema),
    }),
    Schema.Struct({
      kind: Schema.Literal("ability_check_gate"),
      ability: SpellcastingAbilityCheckAbilitySchema,
      skill: optionalExact(SkillSchema),
      dc: DcSourceSchema,
      onPass: EffectAtomSchema,
      onFail: optionalExact(EffectAtomSchema),
    }),
    Schema.Struct({
      kind: Schema.Literal("attack_roll"),
      attachment: optionalExact(OngoingAttackTargetAttachmentSchema),
      attackKind: Schema.Literals([
        "ranged_spell_attack",
        "melee_spell_attack",
      ]),
      onHit: nonEmpty(EffectAtomSchema),
      onMiss: nonEmpty(EffectAtomSchema),
    }),
    Schema.Struct({
      kind: Schema.Literal("composite_ongoing"),
      effects: nonEmpty(OngoingEffectSchema),
    }),
    ModifyAcSetFloorEffectSchema,
  ]);
}

/* v8 ignore next -- @preserve -- full-suite collection initializes this declarative binding before V8 attributes its outer statement; stat-block-procedure-schema.test.ts decodes it directly */
export const OngoingEffectSchema: Schema.Codec<
  OngoingEffect,
  unknown,
  never,
  never
> = Schema.suspend(ongoingEffectSchema).pipe(
  Schema.annotate({ identifier: "OngoingEffect" }),
);

const AuthoredPhantasmDamageSchema = Schema.Struct({
  kind: Schema.Literal("phantasm_damage"),
  source: Schema.Literal("dangerous_creature_or_hazard"),
  choice: Schema.Literal("caster_may_deal"),
  timing: Schema.Literal("each_caster_turn"),
  eligibility: Schema.Struct({
    kind: Schema.Literal("target_in_phantasm_area_or_within_feet_of_phantasm"),
    feet: Schema.Literal(5),
  }),
  damageType: Schema.Literal("psychic"),
  amount: DiceAmountSchema,
  perceivedAs: Schema.Literal("illusion_appropriate"),
});

const DuplicateFreeSkillCollectionSchema = Schema.NonEmptyArray(
  SkillSchema,
).pipe(
  Schema.check(
    Schema.makeFilter(distinctSkills, {
      message: "Skill collections must not contain duplicate skills.",
      toJsonSchema: () => ({ uniqueItems: true }),
    }),
  ),
  Schema.brand("DuplicateFreeSkillCollection"),
);

const CAMOUFLAGED_AREA_RECOGNITION_SKILLS = [
  "perception",
  "survival",
] as const satisfies ReadonlyNonEmptyArray<Skill>;

const AuthoredCamouflagedAreaRecognitionSchema = Schema.Struct({
  kind: Schema.Literal("camouflaged_area_recognition"),
  camouflage: Schema.Literal("looks_natural"),
  eligibility: Schema.Struct({
    kind: Schema.Literal("unable_to_see_area_when_spell_cast"),
  }),
  attempt: Schema.Struct({
    action: Schema.Literal("search"),
    check: Schema.Struct({
      ability: Schema.Literal("wis"),
      skillOptions: DuplicateFreeSkillCollectionSchema.pipe(
        Schema.check(
          Schema.makeFilter(
            (skills) =>
              sameStringSet(skills, CAMOUFLAGED_AREA_RECOGNITION_SKILLS),
            {
              message:
                "Camouflaged-area recognition requires Perception or Survival.",
              toJsonSchema: () => ({
                minItems: 2,
                maxItems: 2,
                allOf: [
                  { contains: { const: "perception" } },
                  { contains: { const: "survival" } },
                ],
              }),
            },
          ),
        ),
      ),
      dc: Schema.Struct({ kind: Schema.Literal("caster_spell_save_dc") }),
      onSuccess: Schema.Struct({
        kind: Schema.Literal("recognize_hazardous_terrain"),
        timing: Schema.Literal("before_entering_area"),
      }),
    }),
  }),
});

export const AuthoredConditionalMechanicSchema = Schema.Union([
  AuthoredPhantasmDamageSchema,
  AuthoredCamouflagedAreaRecognitionSchema,
]);

export const OngoingOperationSchema = Schema.Struct({
  trigger: OngoingTriggerSchema,
  predicate: optionalExact(OngoingPredicateSchema),
  targetLimit: optionalExact(
    Schema.Struct({
      count: Schema.Finite,
      distinct: Schema.Literal(true),
      targetTypes: nonEmpty(Schema.Literals(["creature", "object"])),
    }),
  ),
  effect: OngoingEffectSchema,
  usageLimit: optionalExact(UsageLimitSchema),
});

export const OngoingSpecialFunctionSchema: Schema.Codec<
  OngoingSpecialFunction,
  unknown,
  never,
  never
> = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("end_source_scoped_relevant_effects"),
    action: Schema.Literal("magic"),
    target: Schema.Struct({ kind: Schema.Literal("touched_creature") }),
    conditions: nonEmpty(ConditionSchema).pipe(
      Schema.check(
        Schema.makeFilter(allValuesDistinct, {
          message: "Relevant Conditions must be unique.",
          toJsonSchema: () => ({ uniqueItems: true }),
        }),
      ),
    ),
    possession: Schema.Literal("included"),
  }),
  Schema.Struct({
    kind: Schema.Literal("dismiss_creature_to_home_plane"),
    action: Schema.Literal("magic"),
    target: Schema.Struct({
      kind: Schema.Literal("visible_creature_within_feet"),
      feet: PositiveIntegerSchema,
    }),
    save: Schema.Struct({
      ability: Schema.Literal("cha"),
      dc: DcSourceSchema,
      onFailure: Schema.Struct({
        kind: Schema.Literal("send_to_home_plane_if_not_already_there"),
        creatureTypeDestinationOverrides: nonEmpty(
          Schema.Union([
            Schema.Struct({
              creatureType: Schema.Literal("undead"),
              destination: Schema.Literal("shadowfell"),
            }),
            Schema.Struct({
              creatureType: Schema.Literal("fey"),
              destination: Schema.Literal("feywild"),
            }),
          ]),
        ).pipe(
          Schema.check(
            Schema.makeFilter(
              (overrides) =>
                sameStringSet(
                  overrides.map(
                    ({ creatureType, destination }) =>
                      `${creatureType}:${destination}`,
                  ),
                  ["undead:shadowfell", "fey:feywild"],
                ),
              {
                message:
                  "Home-plane overrides must map Undead to the Shadowfell and Fey to the Feywild.",
                toJsonSchema: () => ({ minItems: 2, maxItems: 2 }),
              },
            ),
          ),
        ),
      }),
    }),
  }),
]);

const OngoingSpecialFunctionsSchema = nonEmpty(
  OngoingSpecialFunctionSchema,
).pipe(
  Schema.check(
    Schema.makeFilter(distinctKinds, {
      message: "Ongoing special functions must be unique.",
      toJsonSchema: () => ({ uniqueItems: true }),
    }),
  ),
);

export const CreatureTypeWardSchema: Schema.Codec<
  CreatureTypeWard,
  unknown,
  never,
  never
> = Schema.Struct({
  kind: Schema.Literal("creature_type_ward"),
  ...CreatureTypeProtectionPolicySchema.fields,
  specialFunctions: OngoingSpecialFunctionsSchema,
});

export const OngoingEffectMechanicsOperationSchema: Schema.Codec<
  OngoingEffectMechanicsOperation,
  unknown,
  never,
  never
> = OngoingOperationSchema.pipe(
  Schema.fieldsAssign(
    Schema.Struct({
      effect: Schema.Union([CreatureTypeWardSchema, OngoingEffectSchema]),
    }).fields,
  ),
);

export const OngoingEffectMechanicsSchema = SpellMechanicsHeaderSchema.pipe(
  Schema.fieldsAssign(
    Schema.Struct({
      family: Schema.Literal("ongoing_effect"),
      attachment: AttachmentSchema,
      initialPhase: optionalExact(ActivationPhaseSchema),
      operations: nonEmpty(OngoingEffectMechanicsOperationSchema),
      authoredConditionalMechanics: optionalExact(
        nonEmpty(AuthoredConditionalMechanicSchema),
      ),
    }).fields,
  ),
);

export const ModalOngoingEffectMechanicsSchema =
  SpellMechanicsHeaderSchema.pipe(
    Schema.fieldsAssign(
      Schema.Struct({
        family: Schema.Literal("modal_ongoing_effect"),
        attachment: AttachmentSchema,
        mode: CastTimeEffectModeChoiceSchema,
        concurrentEffectLimit: optionalExact(
          Schema.Struct({
            maximumActive: PositiveIntegerSchema,
            appliesTo: Schema.Literal("spell_duration_modes"),
          }),
        ),
      }).fields,
    ),
  );

/** A spell's lethal consequence remains an obligation beyond its initial damage. */
export const SpellDeathAftermathSchema = Schema.Struct({
  kind: Schema.Literal("reanimate_creature_killed_by_spell"),
  creatureType: CreatureTypeSchema,
  timing: Schema.Literal("start_of_caster_next_turn"),
  statBlockId: surfaceStatBlockDependency(
    Schema.Trimmed.check(Schema.isNonEmpty()),
    "stat-block-reference",
  ),
  control: Schema.Literal("caster_verbal_orders"),
});

const SiphoningMeleeSpellAttackPhaseSchema = Schema.Struct({
  kind: Schema.Literal("attack_roll"),
  attachment: makeHoleSchema(
    Schema.Struct({
      kind: Schema.Literal("target"),
      rangeOrigin: optionalExact(ForbiddenValueSchema),
      selection: Schema.Struct({
        mode: Schema.Literal("one"),
        targetKinds: Schema.Tuple([Schema.Literal("creature")]),
        typeFilter: optionalExact(ForbiddenValueSchema),
        creatureSizeFilter: optionalExact(ForbiddenValueSchema),
        visibility: optionalExact(ForbiddenValueSchema),
        relativePosition: optionalExact(ForbiddenValueSchema),
        disposition: optionalExact(ForbiddenValueSchema),
        stateFilter: optionalExact(ForbiddenValueSchema),
      }),
    }),
  ),
  attackKind: Schema.Literal("melee_spell_attack"),
  onHit: Schema.Tuple([
    Schema.Struct({
      kind: Schema.Literal("composite"),
      effects: Schema.Tuple([
        Schema.Struct({
          kind: Schema.Literal("damage"),
          damageType: DamageTypeSchema,
          timing: optionalExact(ForbiddenValueSchema),
          amount: Schema.Struct({
            kind: Schema.Literal("linear_per_level"),
            axis: Schema.Literal("slot"),
            base: DiceExprSchema,
            perLevel: DiceExprDeltaSchema,
            startingAtLevel: PositiveIntegerSchema,
          }),
        }),
        Schema.Struct({
          kind: Schema.Literal("heal_hp"),
          target: Schema.Literal("self"),
          amount: Schema.Struct({
            kind: Schema.Literal("linked"),
            link: Schema.Struct({
              kind: Schema.Literal("damage_dealt"),
              scale: Schema.Literal("half"),
            }),
          }),
        }),
      ]),
    }),
  ]),
  onMiss: Schema.Tuple([Schema.Struct({ kind: Schema.Literal("none") })]),
  continue: optionalExact(ForbiddenValueSchema),
});

const RepeatAttackSchema = Schema.Struct({
  kind: Schema.Literal("on_caster_spends_action"),
  laterTurnsOnly: optionalExact(ForbiddenValueSchema),
  cost: Schema.Struct({
    kind: Schema.Literal("standard_action"),
    action: Schema.Literal("magic"),
  }),
});

const RepeatableSiphoningMeleeSpellAttackMechanicsSchema =
  SpellMechanicsHeaderSchema.pipe(
    Schema.fieldsAssign(
      Schema.Struct({
        family: Schema.Literal("activation"),
        castingTime: Schema.Struct({
          kind: Schema.Literal("action"),
          ritual: optionalExact(ForbiddenValueSchema),
        }),
        range: Schema.Struct({ kind: Schema.Literal("self") }),
        duration: Schema.Struct({
          kind: Schema.Literal("concentration"),
          upTo: DurationValueSchema,
          earlyEnd: optionalExact(ForbiddenValueSchema),
          permanentIfMaintainedFull: optionalExact(ForbiddenValueSchema),
        }),
        phases: Schema.Tuple([SiphoningMeleeSpellAttackPhaseSchema]),
        repeatAttack: RepeatAttackSchema,
        deathAftermath: optionalExact(ForbiddenValueSchema),
      }).fields,
    ),
  );

export const isRepeatableSiphoningMeleeSpellAttackMechanics = Schema.is(
  RepeatableSiphoningMeleeSpellAttackMechanicsSchema,
);

const OrdinaryActivationMechanicsSchema = SpellMechanicsHeaderSchema.pipe(
  Schema.fieldsAssign(
    Schema.Struct({
      family: Schema.Literal("activation"),
      phases: nonEmpty(ActivationPhaseSchema),
      deathAftermath: optionalExact(nonEmpty(SpellDeathAftermathSchema)),
      repeatAttack: optionalExact(ForbiddenValueSchema),
    }).fields,
  ),
);

const EncodedActivationMechanicsSchema = Schema.Union([
  OrdinaryActivationMechanicsSchema,
  RepeatableSiphoningMeleeSpellAttackMechanicsSchema,
]);

type ActivationMechanics = Omit<
  Schema.Schema.Type<typeof OrdinaryActivationMechanicsSchema>,
  "repeatAttack"
> & {
  readonly repeatAttack?: Schema.Schema.Type<typeof RepeatAttackSchema>;
};

// Phase planners can replace their activation phases without restating the
// encoded correlations. Repeat procedures narrow the decoded facts explicitly.
export const ActivationMechanicsSchema: Schema.Codec<
  ActivationMechanics,
  Schema.Codec.Encoded<typeof EncodedActivationMechanicsSchema>
> = EncodedActivationMechanicsSchema;

/* v8 ignore start -- @preserve -- these exported declarative schemas initialize during full-suite collection before V8 attributes their statements; schema-spell-readers.test.ts decodes their shapes directly */
export const ModalActivationMechanicsSchema =
  SpellMechanicsCommonHeaderSchema.pipe(
    Schema.fieldsAssign(
      Schema.Struct({
        family: Schema.Literal("modal_activation"),
        mode: Schema.Struct({
          label: surfaceProjection(Schema.String, "derived-label"),
          options: nonEmpty(
            Schema.Struct({
              id: surfaceProtocol(Schema.String, "optionId"),
              displayName: surfaceIdentity(Schema.String, "displayName"),
              castingTime: CastingTimeSchema,
              attachment: AttachmentSchema,
              effects: nonEmpty(AreaDirectEffectAtomSchema),
            }),
          ),
        }),
      }).fields,
    ),
  );

export const TriggeredReactionMechanicsSchema = SpellMechanicsHeaderSchema.pipe(
  Schema.fieldsAssign(
    Schema.Struct({
      family: Schema.Literal("triggered_reaction"),
      interruptsTrigger: Schema.Boolean,
      phases: nonEmpty(ActivationPhaseSchema),
    }).fields,
  ),
);

export const PassiveHitInterceptMechanicsSchema =
  SpellMechanicsHeaderSchema.pipe(
    Schema.fieldsAssign(
      Schema.Struct({
        family: Schema.Literal("passive_hit_intercept"),
        attachment: Schema.Struct({
          kind: Schema.Literal("self"),
        }),
        duplicatePool: Schema.Struct({
          count: Schema.Literal(3),
          dicePerRemainingDuplicate: Schema.Literal(1),
          dieSize: Schema.Literal(6),
          successAtLeast: Schema.Literal(3),
          onHit: Schema.Literal("duplicate_hit_instead_and_destroyed"),
          onFailure: Schema.Literal("caster_hit_normally"),
          ignoresOtherDamageAndEffects: Schema.Literal(true),
          endsWhen: Schema.Literal("all_duplicates_destroyed"),
          unaffectedBy: Schema.Tuple([
            Schema.Literal("blinded"),
            Schema.Literal("blindsight"),
            Schema.Literal("truesight"),
          ]),
        }),
      }).fields,
    ),
  );

export const AnchorTargetSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("location"),
    description: Schema.Literal("door_or_window"),
  }),
  Schema.Struct({
    kind: Schema.Literal("object"),
    visibility: ObjectVisibilityRequirementSchema,
    wornOrCarried: Schema.Literal("not_worn_or_carried_by_another_creature"),
  }),
  Schema.Struct({
    kind: Schema.Literal("area"),
    shape: Schema.Struct({
      kind: Schema.Literal("cube"),
      maxSideFeet: Schema.Finite,
    }),
  }),
]);

export const AnchoredEventSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("physical_contact") }),
  Schema.Struct({ kind: Schema.Literal("enters_area") }),
  Schema.Struct({
    kind: Schema.Literal("caster_defined_visual_or_audible_condition"),
    maxDistanceFeet: Schema.Literal(30),
  }),
]);

export const AnchoredFilterSchema = Schema.Struct({
  kind: Schema.Literal("creature_exemption_list"),
  chosenAtCast: Schema.Literal(true),
});

export const AnchoredSignalSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("audible"),
    sound: surfaceIdentity(Schema.String, "label"),
    durationSeconds: Schema.Finite,
    audibleRadiusFeet: Schema.Finite,
  }),
  Schema.Struct({
    kind: Schema.Literal("mental"),
    rangeFeet: Schema.Finite,
    awakensIfAsleep: Schema.Boolean,
  }),
  Schema.Struct({
    kind: Schema.Literal("spoken_message"),
    voice: Schema.Literal("caster_voice"),
    volume: Schema.Literal("same_as_spoken"),
    maxWords: Schema.Literal(25),
    maxDeliveryMinutes: Schema.Literal(10),
    mouthPlacement: Schema.Literal("object_mouth_if_present"),
    repetition: Schema.Literal("caster_choice_once_or_repeating"),
  }),
]);

export const AnchoredTriggerMechanicsSchema = SpellMechanicsHeaderSchema.pipe(
  Schema.fieldsAssign(
    Schema.Struct({
      family: Schema.Literal("anchored_trigger"),
      anchor: AnchorTargetSchema,
      events: Schema.Array(AnchoredEventSchema),
      filters: Schema.Array(AnchoredFilterSchema).pipe(
        Schema.withDecodingDefaultTypeKey(Effect.sync(() => [])),
      ),
      signals: Schema.Array(AnchoredSignalSchema),
    }).fields,
  ),
);

export const WrittenIllusionMechanicsSchema = SpellMechanicsHeaderSchema.pipe(
  Schema.fieldsAssign(
    Schema.Struct({
      family: Schema.Literal("written_illusion"),
      range: Schema.Struct({ kind: Schema.Literal("touch") }),
      duration: Schema.Struct({
        kind: Schema.Literal("timed"),
        value: DurationValueSchema,
        earlyEnd: optionalExact(ForbiddenValueSchema),
        permanentAfter: optionalExact(ForbiddenValueSchema),
      }),
      substrate: Schema.Literal("suitable_writing_material"),
      normalWriting: Schema.Struct({
        readers: Schema.Struct({
          caster: Schema.Literal(true),
          designatedCreatures: Schema.Literal("chosen_at_cast"),
        }),
        appearance: Schema.Literal("normal"),
        handwriting: Schema.Literal("caster_handwriting"),
        meaning: Schema.Literal("intended_by_caster"),
      }),
      truesight: Schema.Literal("read_hidden_message"),
      otherReaders: Schema.Struct({
        unintelligibleScript: Schema.Literal("unknown_or_magical"),
        substituteWriting: Schema.Struct({
          meaning: Schema.Literal("altered"),
          handwriting: Schema.Literal("altered"),
          language: Schema.Literal("known_to_caster"),
        }),
      }),
      onDispel: Schema.Literal("erase_original_and_illusion"),
    }).fields,
  ),
);

export const StatBlockLiteralValueSchema = Schema.Struct({
  kind: Schema.Literal("literal"),
  value: Schema.Finite,
});

export const StatBlockValueSchema = Schema.Union([
  StatBlockLiteralValueSchema,
  LinearPerLevelNumberSchema,
  Schema.Struct({
    kind: Schema.Literal("caster_derived"),
    source: Schema.Literals([
      "spell_attack_mod",
      "spell_save_dc",
      "proficiency_bonus",
      "spellcasting_ability_mod",
    ]),
  }),
]);

export const SixAbilityScoresSchema = Schema.Struct({
  str: Schema.Finite,
  dex: Schema.Finite,
  con: Schema.Finite,
  int: Schema.Finite,
  wis: Schema.Finite,
  cha: Schema.Finite,
});

const CreatureSpeedKindSchema = Schema.Literals(SPEED_TYPES);

export const CreatureSpeedSchema = Schema.Struct({
  kind: CreatureSpeedKindSchema,
  feet: StatBlockValueSchema,
  requiresSlotLevel: optionalExact(Schema.Finite),
});
/* v8 ignore stop -- @preserve */

export const CreatureResistanceListSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("fixed"),
    damageTypes: nonEmpty(DamageTypeSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("choose_one_from"),
    options: nonEmpty(DamageTypeSchema),
  }),
]);

export const CreatureVulnerabilityListSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("fixed"),
    damageTypes: nonEmpty(DamageTypeSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("qualified"),
    damageTypes: nonEmpty(DamageTypeSchema),
    qualifier: surfaceExactProse(NonEmptyTrimmedStringSchema),
  }),
]);

const QualifiedConditionImmunitySchema = Schema.Struct({
  condition: ConditionSchema,
  qualifier: surfaceExactProse(NonEmptyTrimmedStringSchema),
});

const NoOverlappingConditionImmunityJsonSchema = {
  allOf: SURFACE_CONDITIONS.map((condition) => ({
    not: {
      allOf: [
        {
          properties: {
            conditions: { contains: { const: condition } },
          },
          required: ["conditions"],
        },
        {
          properties: {
            qualifiedConditions: {
              contains: {
                properties: { condition: { const: condition } },
                required: ["condition"],
              },
            },
          },
          required: ["qualifiedConditions"],
        },
      ],
    },
  })),
} as const;

function hasNoOverlappingConditionImmunity(immunities: {
  readonly damageTypes?: readonly string[];
  readonly conditions?: readonly SurfaceCondition[];
  readonly qualifiedConditions?: readonly {
    readonly condition: SurfaceCondition;
    readonly qualifier: string;
  }[];
}): boolean {
  if (
    immunities.conditions === undefined ||
    immunities.qualifiedConditions === undefined
  ) {
    return true;
  }
  const fixedConditions = new Set(immunities.conditions);
  return immunities.qualifiedConditions.every(
    ({ condition }) => !fixedConditions.has(condition),
  );
}

export const CreatureImmunityListSchema = Schema.Union([
  Schema.Struct({
    damageTypes: nonEmpty(DamageTypeSchema),
  }),
  Schema.Struct({
    damageTypes: nonEmpty(DamageTypeSchema),
    conditions: nonEmpty(ConditionSchema),
  }),
  Schema.Struct({
    damageTypes: nonEmpty(DamageTypeSchema),
    qualifiedConditions: nonEmpty(QualifiedConditionImmunitySchema),
  }),
  Schema.Struct({
    conditions: nonEmpty(ConditionSchema),
  }),
  Schema.Struct({
    qualifiedConditions: nonEmpty(QualifiedConditionImmunitySchema),
  }),
  Schema.Struct({
    conditions: nonEmpty(ConditionSchema),
    qualifiedConditions: nonEmpty(QualifiedConditionImmunitySchema),
  }),
  Schema.Struct({
    damageTypes: nonEmpty(DamageTypeSchema),
    conditions: nonEmpty(ConditionSchema),
    qualifiedConditions: nonEmpty(QualifiedConditionImmunitySchema),
  }),
]).pipe(
  Schema.check(
    Schema.makeFilter(hasNoOverlappingConditionImmunity, {
      message: "A condition immunity cannot be both fixed and qualified.",
      toJsonSchema: () => NoOverlappingConditionImmunityJsonSchema,
    }),
  ),
  Schema.brand("CreatureImmunityDeclaration"),
);

export const CreatureSenseSchema = Schema.Struct({
  kind: Schema.Literals([
    "darkvision",
    "blindsight",
    "tremorsense",
    "truesight",
  ]),
  rangeFeet: Schema.Finite,
});

/** Runtime projections may preserve a static-only printed damage amount. */
const StatBlockRolledDamageAmountSchema = Schema.Struct({
  kind: Schema.Literal("fixed"),
  expr: DiceExprSchema,
  static: optionalExact(Schema.Finite),
});
const StatBlockPrintedOrRolledDamageAmountSchema = Schema.Union([
  StatBlockRolledDamageAmountSchema,
  Schema.Struct({
    kind: Schema.Literal("fixed"),
    static: Schema.Finite,
  }),
]);

/**
 * A Life Drain: the hit's damage taken comes off the creature's maximum, or
 * only the damage of one type (the Clay Golem's Slam).
 */
const StatBlockHitPointMaximumDecreaseEffectSchema = Schema.Struct({
  kind: Schema.Literal("decrease_hit_point_maximum_by_damage_taken"),
  damageType: optionalExact(DamageTypeSchema),
});

/** "Being underwater doesn't grant Resistance to this Fire damage." */
const StatBlockDamageResistanceExceptionFields = {
  resistanceNotGrantedBy: optionalExact(Schema.Literal("being_underwater")),
} as const;

/**
 * Damage of the type the GM chose for the creature's Resistance: "7 (2d6)
 * damage of the type chosen for the Draconic Origin trait."
 */
const statBlockDamageOfChosenResistanceTypeFields = <Amount extends Schema.Top>(
  amount: Amount,
) => ({
  kind: Schema.Literal("damage_of_chosen_resistance_type"),
  amount,
});

/**
 * A charge: a hit on a small enough creature, after moving straight toward it,
 * adds a condition and sometimes extra damage or another attack.
 */
const StatBlockStraightMovementRiderCommonFields = {
  kind: Schema.Literal("straight_movement_rider"),
  condition: ConditionSchema,
  maxCreatureSize: SizeSchema,
} as const;

/**
 * Damage that is another amount of the same type in one circumstance: "5 (2d4)
 * Piercing damage, or 2 (1d4) Piercing damage if the swarm is Bloodied."
 */
const statBlockDamageWithAlternativeFields = <
  Amount extends Schema.Top,
  Feet extends Schema.Top,
>(
  amount: Amount,
  feet: Feet,
) => ({
  kind: Schema.Literal("damage_with_alternative"),
  damageType: DamageTypeSchema,
  amount,
  alternative: Schema.Struct({
    when: Schema.Union([
      Schema.Struct({ kind: Schema.Literal("source_is_bloodied") }),
      Schema.Struct({ kind: Schema.Literal("target_is_bloodied") }),
      Schema.Struct({ kind: Schema.Literal("target_is_grappled_by_source") }),
      Schema.Struct({
        kind: Schema.Literal("source_moved_straight_toward_target"),
        minimumMovementFeet: feet,
      }),
    ]),
    amount,
  }),
});

/**
 * An attack that grapples on a hit. `creatureLimit` is how many creatures the
 * body parts the attack uses can hold at once.
 */
const statBlockGrappleTargetFields = <
  Integer extends Schema.Top,
  Ordinal extends Schema.Top,
  RolledAmount extends Schema.Top,
>(
  integer: Integer,
  ordinal: Ordinal,
  rolledAmount: RolledAmount,
) => ({
  kind: Schema.Literal("grapple_target"),
  escapeDc: integer,
  maxCreatureSize: optionalExact(SizeSchema),
  creatureLimit: integer,
  conditionWhileGrappled: optionalExact(ConditionSchema),
  barredProcedureOrdinal: optionalExact(ordinal),
  escapeCheckRollMode: optionalExact(Schema.Literal("disadvantage")),
  preventsTeleportation: optionalExact(Schema.Literal(true)),
  smothering: optionalExact(
    Schema.Struct({
      replacesHitDamage: Schema.Literal("attacker_may_choose"),
      sourceAttacks: Schema.Literal("cannot_repeat_this_attack"),
      condition: ConditionSchema,
      suffocating: Schema.Literal(true),
      turnStartDamage: Schema.Struct({
        damageType: DamageTypeSchema,
        amount: rolledAmount,
      }),
      halvesDamageAndTargetTakesTheSame: Schema.Literal(true),
    }),
  ),
});

/**
 * An attack that moves its target on a hit: "pushes the target up to 10 feet
 * straight away from itself", or "pulls the target 5 feet straight toward
 * itself".
 */
const statBlockForcedMovementFields = <Feet extends Schema.Top>(
  feet: Feet,
) => ({
  kind: Schema.Literal("forced_movement"),
  direction: Schema.Literals([
    "straight_away_from_source",
    "straight_toward_source",
  ]),
  distance: Schema.Struct({
    kind: Schema.Literals(["up_to", "exactly"]),
    feet,
  }),
  maxCreatureSize: optionalExact(SizeSchema),
});

/**
 * "The target has Disadvantage on the next attack roll it makes before the end
 * of its next turn."
 */
const StatBlockNextAttackRollDisadvantageEffectSchema = Schema.Struct({
  kind: Schema.Literal("next_attack_roll_disadvantage"),
  expiresAt: Schema.Struct({ kind: Schema.Literal("target_next_turn_end") }),
});

/**
 * "The next attack roll made against the target before the start of the worg's
 * next turn has Advantage", or "the pirate has Advantage on the next attack
 * roll it makes before the end of this turn."
 */
const StatBlockNextAttackRollAdvantageEffectSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("next_attack_roll_advantage"),
    appliesTo: Schema.Literal("rolls_against_target"),
    expiresAt: Schema.Struct({
      kind: Schema.Literal("source_next_turn_start"),
    }),
  }),
  Schema.Struct({
    kind: Schema.Literal("next_attack_roll_advantage"),
    appliesTo: Schema.Literal("rolls_by_source"),
    expiresAt: Schema.Struct({ kind: Schema.Literal("current_turn_end") }),
  }),
]);

/** "The target can't take Reactions until the start of the balor's next turn." */
const StatBlockPreventReactionsEffectSchema = Schema.Struct({
  kind: Schema.Literal("prevent_reactions"),
  expiresAt: Schema.Struct({
    kind: Schema.Literal("source_next_turn_start"),
  }),
});

/** "The target's Speed is reduced to 0 until the start of the insect's next turn." */
const CreatureAttackReduceSpeedToZeroEffectSchema = Schema.Struct({
  kind: Schema.Literal("reduce_speed_to_zero"),
  expiresAt: Schema.Struct({
    kind: Schema.Literal("source_next_turn_start"),
  }),
});

/** "The target's Speed decreases by 10 feet until the end of its next turn." */
const statBlockDecreaseSpeedFields = <Feet extends Schema.Top>(feet: Feet) => ({
  kind: Schema.Literal("decrease_speed"),
  feet,
  expiresAt: Schema.Struct({ kind: Schema.Literal("target_next_turn_end") }),
});

/**
 * "If the target is a creature or a flammable object, it starts burning", or "a
 * flammable object that isn't being worn or carried". Without "a creature or",
 * a creature the attack hits doesn't burn.
 */
const StatBlockStartBurningEffectSchema = Schema.Struct({
  kind: Schema.Literal("start_burning"),
  creaturesAreUnaffected: optionalExact(Schema.Literal(true)),
  flammableObjects: Schema.Literals(["any", "not_worn_or_carried"]),
});

/**
 * "The stirge attaches to the target", with what that does until it detaches:
 *
 * - `turnStartDamage`: "the target takes 5 (2d4) Necrotic damage at the start
 *   of each of the stirge's turns".
 * - `halvesDamageAndTargetTakesTheSame`: "the cloaker halves the damage it
 *   takes (round down), and the target takes the same amount of damage".
 * - `coversTarget`: the darkmantle "covers the target, which has the Blinded
 *   condition and is suffocating while the darkmantle is attached in this way".
 * - `sourceMovesOnlyWithTarget`: "its Speed becomes 0, it can't benefit from
 *   any bonus to its Speed, and it moves with the target".
 *
 * `detach.action.check` is the check the action needs; without it the action
 * always works.
 */
const statBlockAttachToTargetFields = <
  Integer extends Schema.Top,
  RolledAmount extends Schema.Top,
>(
  integer: Integer,
  rolledAmount: RolledAmount,
) => ({
  kind: Schema.Literal("attach_to_target"),
  maxCreatureSize: optionalExact(SizeSchema),
  whileAttached: Schema.Struct({
    sourceAttacks: Schema.Literals(STAT_BLOCK_ATTACHED_SOURCE_ATTACK_LIMITS),
    targetCondition: optionalExact(ConditionSchema),
    turnStartDamage: optionalExact(
      Schema.Struct({ damageType: DamageTypeSchema, amount: rolledAmount }),
    ),
    halvesDamageAndTargetTakesTheSame: optionalExact(Schema.Literal(true)),
    coversTarget: optionalExact(
      Schema.Struct({
        when: Schema.Literal("attack_roll_had_advantage"),
        maxCreatureSize: SizeSchema,
        condition: ConditionSchema,
        suffocating: Schema.Literal(true),
      }),
    ),
    sourceMovesOnlyWithTarget: optionalExact(Schema.Literal(true)),
  }),
  detach: Schema.Struct({
    sourceMovementFeet: integer,
    action: Schema.Struct({
      actor: Schema.Literals(["target", "target_or_creature_within_5_feet"]),
      check: optionalExact(
        Schema.Struct({
          ability: Schema.Literal("str"),
          skill: Schema.Literal("athletics"),
          dc: integer,
        }),
      ),
    }),
  }),
});

const StatBlockConditionExpirationSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("source_next_turn_start") }),
  Schema.Struct({ kind: Schema.Literal("source_next_turn_end") }),
  Schema.Struct({ kind: Schema.Literal("target_next_turn_end") }),
]);

/**
 * Stat Block attacks name the creature whose next turn owns condition expiry.
 * This is deliberately separate from spell-relative condition duration.
 */
const StatBlockApplyConditionEffectSchema = Schema.Struct({
  kind: Schema.Literal("apply_condition"),
  condition: ConditionSchema,
  expiresAt: StatBlockConditionExpirationSchema,
  preventsHitPointRegain: optionalExact(Schema.Literal(true)),
});

const statBlockConditionDurationFields = <Amount extends Schema.Top>(
  amount: Amount,
) => ({
  duration: Schema.Struct({
    unit: Schema.Literals(TIME_SPAN_UNITS),
    amount,
  }),
});

/**
 * "First Failure: The target has the Restrained condition. The target repeats
 * the save at the end of its next turn if it is still Restrained, ending the
 * effect on itself on a success. Second Failure: The target has the Petrified
 * condition, instead of the Restrained condition, for 24 hours."
 */
const statBlockConditionUntilRepeatedSaveFields = <Amount extends Schema.Top>(
  amount: Amount,
) => ({
  kind: Schema.Literal("apply_condition_until_repeated_save"),
  condition: ConditionSchema,
  repeatsSaveAt: Schema.Struct({
    kind: Schema.Literal("target_next_turn_end"),
  }),
  onSecondFailure: Schema.Struct({
    condition: ConditionSchema,
    ...statBlockConditionDurationFields(amount),
  }),
});

/**
 * "The target has the Poisoned condition for 1 minute. While Poisoned, the
 * target has the Unconscious condition, which ends early if the target takes
 * any damage."
 */
const statBlockConditionForDurationFields = <Amount extends Schema.Top>(
  amount: Amount,
) => ({
  kind: Schema.Literal("apply_condition_for_duration"),
  condition: ConditionSchema,
  ...statBlockConditionDurationFields(amount),
  whileAffected: Schema.Struct({
    condition: ConditionSchema,
    endsEarlyOn: Schema.Literal("any_damage"),
  }),
});

/**
 * "The target has the Poisoned condition. While Poisoned, the target can't
 * regain Hit Points and takes 21 (6d6) Poison damage at the start of each of
 * its turns, and it repeats the save at the end of each of its turns, ending
 * the effect on itself on a success. After 1 minute, it succeeds
 * automatically."
 */
const statBlockConditionUntilEndTurnSaveFields = <
  Integer extends Schema.Top,
  RolledAmount extends Schema.Top,
>(
  integer: Integer,
  rolledAmount: RolledAmount,
) => ({
  kind: Schema.Literal("apply_condition_until_end_turn_save"),
  condition: ConditionSchema,
  repeatsSaveAt: Schema.Struct({
    kind: Schema.Literal("target_each_turn_end"),
  }),
  ...statBlockConditionDurationFields(integer),
  whileAffected: Schema.Struct({
    preventsHitPointRegain: Schema.Literal(true),
    turnStartDamage: Schema.Struct({
      damageType: DamageTypeSchema,
      amount: rolledAmount,
    }),
  }),
});

/**
 * "The target receives an infernal wound. While wounded, the target loses 5
 * (1d10) Hit Points at the start of each of its turns. The wound closes after 1
 * minute, after a spell restores Hit Points to the target, or after the target
 * or a creature within 5 feet of it takes an action to stanch the wound, doing
 * so by succeeding on a DC 12 Wisdom (Medicine) check."
 */
const statBlockReceiveWoundFields = <
  Integer extends Schema.Top,
  RolledAmount extends Schema.Top,
>(
  integer: Integer,
  rolledAmount: RolledAmount,
) => ({
  kind: Schema.Literal("receive_wound"),
  wound: Schema.Literal("infernal"),
  onePerCreature: Schema.Literal(true),
  ...statBlockConditionDurationFields(integer),
  turnStartHitPointLoss: rolledAmount,
  closesOnSpellHealing: Schema.Literal(true),
  stanch: Schema.Struct({
    cost: Schema.Literal("action"),
    actor: Schema.Literal("target_or_creature_within_5_feet"),
    ability: Schema.Literal("wis"),
    skill: Schema.Literal("medicine"),
    dc: integer,
  }),
});

/**
 * "First Failure: The target has the Poisoned condition. While Poisoned, the
 * target's Hit Point maximum doesn't return to normal when finishing a Long
 * Rest, and it repeats the save every 24 hours that elapse, ending the effect
 * on itself on a success. Subsequent Failures: The Poisoned target's Hit Point
 * maximum decreases by 5 (1d10)."
 */
const statBlockConditionUntilTimedSaveFields = <
  Integer extends Schema.Top,
  RolledAmount extends Schema.Top,
>(
  integer: Integer,
  rolledAmount: RolledAmount,
) => ({
  kind: Schema.Literal("apply_condition_until_timed_save"),
  condition: ConditionSchema,
  repeatsSaveEvery: Schema.Struct({
    unit: Schema.Literals(TIME_SPAN_UNITS),
    amount: integer,
  }),
  whileAffected: Schema.Struct({
    longRestKeepsHitPointMaximumReduced: Schema.Literal(true),
  }),
  onSubsequentFailure: Schema.Struct({
    hitPointMaximumDecrease: rolledAmount,
  }),
});

/**
 * "The target has the Poisoned condition. Whenever the Poisoned target finishes
 * a Long Rest, it is subjected to the following effect. Constitution Saving
 * Throw: DC 15. Failure: The target's Hit Point maximum decreases by 5 (1d10)
 * and doesn't return to normal until the Poisoned condition ends on the target.
 * Success: The Poisoned condition ends."
 */
const statBlockConditionUntilLongRestSaveFields = <
  Integer extends Schema.Top,
  RolledAmount extends Schema.Top,
>(
  integer: Integer,
  rolledAmount: RolledAmount,
) => ({
  kind: Schema.Literal("apply_condition_until_long_rest_save"),
  condition: ConditionSchema,
  savesAt: Schema.Struct({
    kind: Schema.Literal("target_finishes_long_rest"),
  }),
  ability: AbilitySchema,
  dc: integer,
  onFail: Schema.Struct({
    kind: Schema.Literal("decrease_hit_point_maximum"),
    hitPointMaximumDecrease: rolledAmount,
    lastsUntil: Schema.Literal("condition_ends"),
  }),
});

/**
 * "If the target is a creature that isn't an Undead or elf, it is subjected to
 * the following effect. Constitution Saving Throw: DC 10."
 */
const statBlockTargetSavingThrowFields = <
  Integer extends Schema.Top,
  RolledAmount extends Schema.Top,
>(
  integer: Integer,
  rolledAmount: RolledAmount,
) => ({
  kind: Schema.Literal("target_saving_throw"),
  ability: AbilitySchema,
  dc: integer,
  unaffectedCreatureTypes: optionalExact(nonEmpty(CreatureTypeSchema)),
  elvesAreUnaffected: optionalExact(Schema.Literal(true)),
  onFail: Schema.Union([
    StatBlockApplyConditionEffectSchema,
    Schema.Struct(statBlockConditionUntilRepeatedSaveFields(integer)),
    Schema.Struct(
      statBlockConditionUntilEndTurnSaveFields(integer, rolledAmount),
    ),
    Schema.Struct(statBlockReceiveWoundFields(integer, rolledAmount)),
    Schema.Struct(
      statBlockConditionUntilTimedSaveFields(integer, rolledAmount),
    ),
  ]),
  onFailByFiveOrMore: optionalExact(
    Schema.Struct(statBlockConditionForDurationFields(integer)),
  ),
});

const creatureAttackEffectAtomUnionSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("damage"),
    damageType: DamageTypeRefSchema,
    amount: StatBlockPrintedOrRolledDamageAmountSchema,
    timing: optionalExact(Schema.Literal("end_of_next_turn")),
    ...StatBlockDamageResistanceExceptionFields,
  }),
  Schema.Struct(
    statBlockDamageOfChosenResistanceTypeFields(
      StatBlockPrintedOrRolledDamageAmountSchema,
    ),
  ),
  Schema.Struct(
    statBlockDamageWithAlternativeFields(
      StatBlockPrintedOrRolledDamageAmountSchema,
      Schema.Finite,
    ),
  ),
  Schema.Struct({
    kind: Schema.Literal("conditional_bonus_damage"),
    when: Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("target_creature_type"),
        types: nonEmpty(CreatureTypeSchema),
      }),
      Schema.Struct({
        kind: Schema.Literal("attack_roll_had_advantage"),
      }),
    ]),
    damageType: DamageTypeRefSchema,
    amount: StatBlockPrintedOrRolledDamageAmountSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("apply_condition_if_target_size_at_most"),
    condition: ConditionSchema,
    maxCreatureSize: SizeSchema,
  }),
  StatBlockHitPointMaximumDecreaseEffectSchema,
  Schema.Struct({
    ...StatBlockStraightMovementRiderCommonFields,
    minimumMovementFeet: Schema.Finite,
    extraDamage: optionalExact(
      Schema.Struct({
        damageType: DamageTypeSchema,
        amount: StatBlockPrintedOrRolledDamageAmountSchema,
      }),
    ),
    grantedAttackProcedureOrdinal: optionalExact(Schema.Finite),
  }),
  Schema.Struct(
    statBlockGrappleTargetFields(
      Schema.Finite,
      Schema.Finite,
      StatBlockRolledDamageAmountSchema,
    ),
  ),
  Schema.Struct(statBlockForcedMovementFields(Schema.Finite)),
  Schema.Struct(
    statBlockTargetSavingThrowFields(
      Schema.Finite,
      StatBlockRolledDamageAmountSchema,
    ),
  ),
  Schema.Struct(
    statBlockConditionUntilLongRestSaveFields(
      Schema.Finite,
      StatBlockRolledDamageAmountSchema,
    ),
  ),
  StatBlockNextAttackRollDisadvantageEffectSchema,
  StatBlockNextAttackRollAdvantageEffectSchema,
  StatBlockPreventReactionsEffectSchema,
  StatBlockStartBurningEffectSchema,
  Schema.Struct(statBlockDecreaseSpeedFields(Schema.Finite)),
  CreatureAttackReduceSpeedToZeroEffectSchema,
  Schema.Struct(
    statBlockAttachToTargetFields(
      Schema.Finite,
      StatBlockRolledDamageAmountSchema,
    ),
  ),
  StatBlockApplyConditionEffectSchema,
  EffectAtomSchema,
]);

/** Named so emitted declarations refer to this union instead of repeating it. */
export interface CreatureAttackEffectAtomSchema extends Readonly<
  typeof creatureAttackEffectAtomUnionSchema
> {}
const CreatureAttackEffectAtomSchema: CreatureAttackEffectAtomSchema =
  creatureAttackEffectAtomUnionSchema;

/** "+5 (with Advantage if the target is Grappled by the mimic)". */
const StatBlockAttackAdvantageFields = {
  advantageWhen: optionalExact(
    Schema.Literals(STAT_BLOCK_ATTACK_ADVANTAGE_CIRCUMSTANCES),
  ),
} as const;

const CreatureAttackRollMechanicsCommonFields = {
  attackAbility: Schema.Union([AbilitySchema, Schema.Literal("spellcasting")]),
  attackBonus: StatBlockValueSchema,
  ...StatBlockAttackAdvantageFields,
  reachFeet: optionalExact(Schema.Finite),
  rangeFeet: optionalExact(
    Schema.Struct({
      normal: Schema.Finite,
      long: Schema.Finite,
    }),
  ),
  onHit: nonEmpty(CreatureAttackEffectAtomSchema),
  multiattackCount: optionalExact(StatBlockValueSchema),
} as const;

export const CreatureAttackRollMechanicsSchema = Schema.Union([
  Schema.Struct({
    ...CreatureAttackRollMechanicsCommonFields,
    attackType: Schema.Literal("melee"),
  }),
  Schema.Struct({
    ...CreatureAttackRollMechanicsCommonFields,
    attackType: Schema.Literal("ranged"),
    ammunition: optionalExact(AmmunitionKindSchema),
  }),
  Schema.Struct({
    ...CreatureAttackRollMechanicsCommonFields,
    attackType: Schema.Literal("melee_or_ranged"),
  }),
]);

export const CreatureNamedAttackRollSchema =
  CreatureAttackRollMechanicsSchema.mapMembers(
    Tuple.map(
      Schema.fieldsAssign({
        name: surfaceIdentity(Schema.String, "name"),
        description: optionalExact(surfaceExactProse(Schema.String)),
        limitedUse: optionalExact(
          Schema.suspend(() => CreatureLimitedUseSchema).pipe(
            Schema.annotate({ identifier: "CreatureLimitedUse" }),
          ),
        ),
      }),
    ),
  );

const CreatureNamedSaveGateBaseSchemaFields = {
  name: surfaceIdentity(Schema.String, "name"),
  description: optionalExact(surfaceExactProse(Schema.String)),
  ability: AbilitySchema,
  dc: DcSourceSchema,
  onFail: EffectAtomSchema,
  onSuccess: SaveSuccessOutcomeSchema,
  multiattackCount: optionalExact(StatBlockValueSchema),
  limitedUse: optionalExact(
    Schema.suspend(() => CreatureLimitedUseSchema).pipe(
      Schema.annotate({
        identifier: "CreatureLimitedUse",
      }),
    ),
  ),
} as const;

export const CreatureNamedSaveGateSchema = Schema.Union([
  Schema.Struct({
    ...CreatureNamedSaveGateBaseSchemaFields,
    area: AreaShapeDescriptorSchema,
  }),
  Schema.Struct({
    ...CreatureNamedSaveGateBaseSchemaFields,
    target: Schema.Struct({
      kind: Schema.Literal("one_creature_in_range"),
      rangeFeet: Schema.Finite,
      visibility: optionalExact(Schema.Literal("creature_can_see")),
    }),
  }),
]);

export const CreatureNamedSupportSchema = Schema.Struct({
  name: surfaceIdentity(Schema.String, "name"),
  target: Schema.Literals(["self", "ally_in_range", "creature_in_range"]),
  rangeFeet: optionalExact(Schema.Finite),
  effect: EffectAtomSchema,
  multiattackCount: optionalExact(StatBlockValueSchema),
  limitedUse: optionalExact(
    Schema.suspend(() => CreatureLimitedUseSchema).pipe(
      Schema.annotate({
        identifier: "CreatureLimitedUse",
      }),
    ),
  ),
});

/** "A number of attacks equal to half this spell's level (round down)." */
const HalfSpellLevelCountSchema = Schema.Struct({
  kind: Schema.Literal("half_spell_level"),
  rounding: Schema.Literal("down"),
});

const CreatureMultiattackCountSchema = Schema.Union([
  StatBlockValueSchema,
  HalfSpellLevelCountSchema,
]);

/** Some of one action, or attacks that can each be any of several. */
export const CreatureNamedMultiattackSchema = Schema.Struct({
  name: surfaceIdentity(Schema.String, "name"),
  dispatches: nonEmpty(
    Schema.Union([
      Schema.Struct({
        name: surfaceIdentity(Schema.String, "name"),
        count: CreatureMultiattackCountSchema,
      }),
      Schema.Struct({
        anyOf: nonEmpty(surfaceIdentity(Schema.String, "name")),
        count: CreatureMultiattackCountSchema,
      }),
    ]),
  ),
});

/** The actions that each attack of a Multiattack's dispatch can be. */
export const multiattackDispatchActionNames = (
  dispatch: (typeof CreatureNamedMultiattackSchema.Type)["dispatches"][number],
): ReadonlyNonEmptyArray<string> =>
  "anyOf" in dispatch ? dispatch.anyOf : [dispatch.name];

export const CreatureNamedActionOptionSchema = Schema.Struct({
  name: surfaceIdentity(Schema.String, "name"),
  options: nonEmpty(StandardActionKindSchema),
  limitedUse: optionalExact(
    Schema.suspend(() => CreatureLimitedUseSchema).pipe(
      Schema.annotate({
        identifier: "CreatureLimitedUse",
      }),
    ),
  ),
});

export const CreatureNamedSpecialActionSchema = Schema.Struct({
  name: surfaceIdentity(Schema.String, "name"),
  description: surfaceExactProse(Schema.String),
  limitedUse: optionalExact(
    Schema.suspend(() => CreatureLimitedUseSchema).pipe(
      Schema.annotate({
        identifier: "CreatureLimitedUse",
      }),
    ),
  ),
});

export const CreatureActionsSchema = Schema.Struct({
  multiattacks: optionalExact(nonEmpty(CreatureNamedMultiattackSchema)),
  attacks: optionalExact(nonEmpty(CreatureNamedAttackRollSchema)),
  saves: optionalExact(nonEmpty(CreatureNamedSaveGateSchema)),
  supports: optionalExact(nonEmpty(CreatureNamedSupportSchema)),
  actionOptions: optionalExact(nonEmpty(CreatureNamedActionOptionSchema)),
  specials: optionalExact(nonEmpty(CreatureNamedSpecialActionSchema)),
});

export const CREATURE_RECHARGE_MINIMUM_ROLLS = [2, 3, 4, 5, 6] as const;
export const CreatureRechargeMinimumRollSchema = Schema.Literals(
  CREATURE_RECHARGE_MINIMUM_ROLLS,
);

export const CreatureLimitedUseSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("daily"),
    uses: Schema.Number.pipe(
      Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("recharge"),
    minimumRoll: CreatureRechargeMinimumRollSchema,
  }),
  Schema.Struct({ kind: Schema.Literal("recharge_after_rest") }),
  Schema.Struct({ kind: Schema.Literal("recharge_after_long_rest") }),
]);

export const CreatureLegendaryActionsSchema = Schema.Struct({
  uses: Schema.Number.pipe(
    Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
  ),
  actions: CreatureActionsSchema,
});
/** Authored procedure quantities are finite, integral, and strictly positive. */
const StatBlockProcedurePositiveIntegerSchema = BrandedPositiveIntegerSchema;

export const StatBlockProcedureOrdinalSchema =
  StatBlockProcedurePositiveIntegerSchema.pipe(
    Schema.brand("StatBlockProcedureOrdinal"),
  );

const StatBlockProcedurePositiveValueSchema = Schema.Struct({
  kind: Schema.Literal("literal"),
  value: StatBlockProcedurePositiveIntegerSchema,
});

const StatBlockProcedureSignedValueSchema = Schema.Struct({
  kind: Schema.Literal("literal"),
  /** Authored procedure modifiers are finite integral values of either sign. */
  value: BrandedIntegerSchema,
});

export const StatBlockProcedureResourceOrdinalSchema =
  StatBlockProcedurePositiveIntegerSchema.pipe(
    Schema.brand("StatBlockProcedureResourceOrdinal"),
  );

const STAT_BLOCK_TEXT_ONLY_REASONS = [
  "unparsed_prose",
  "unsupported_procedure_family",
  "unsupported_action_shape",
  "unsupported_spellcasting_restriction",
  "required_table_adjudication",
] as const;

export const StatBlockTextOnlyReasonSchema = Schema.Literals(
  STAT_BLOCK_TEXT_ONLY_REASONS,
);

export const StatBlockProcedureResourceLimitSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("daily"),
    uses: StatBlockProcedurePositiveIntegerSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("recharge"),
    minimumRoll: CreatureRechargeMinimumRollSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("recharge_after_rest"),
    rest: Schema.Literal("short_or_long"),
  }),
]);

/** A resource pool is shared by default or owned independently by each spell. */
export const StatBlockProcedureResourceSchema = Schema.Struct({
  ordinal: StatBlockProcedureResourceOrdinalSchema,
  ownership: Schema.Literals(["shared", "each"]),
  limit: StatBlockProcedureResourceLimitSchema,
});

const hasStrictlyIncreasingOrdinals = (
  values: ReadonlyArray<{ readonly ordinal: number }>,
): boolean =>
  values.every(
    (value, index) => index === 0 || value.ordinal > values[index - 1]!.ordinal,
  );

export const StatBlockProcedureResourcesSchema = nonEmpty(
  StatBlockProcedureResourceSchema,
).pipe(
  Schema.check(
    Schema.makeFilter(hasStrictlyIncreasingOrdinals, {
      message:
        "Stat Block procedure resources must have strictly increasing ordinals.",
    }),
  ),
);

/**
 * Resource references use a tagged empty branch because the Dhall publication
 * encoder omits empty arrays under `--omit-empty`.  Keeping the empty spelling
 * as a non-empty object makes authored JSON round-trip without a second
 * representation while retaining a narrow list for the non-empty branch.
 */
const StatBlockProcedureNoResourceRefsSchema = Schema.Struct({
  kind: Schema.Literal("none"),
});

const StatBlockProcedureSomeResourceRefsSchema = Schema.Struct({
  kind: Schema.Literal("some"),
  ordinals: nonEmpty(StatBlockProcedureResourceOrdinalSchema).pipe(
    Schema.check(
      Schema.makeFilter((refs) => new Set(refs).size === refs.length, {
        message:
          "A Stat Block procedure must not reference one resource more than once.",
      }),
    ),
  ),
});

export const StatBlockProcedureResourceRefsSchema = Schema.Union([
  StatBlockProcedureNoResourceRefsSchema,
  StatBlockProcedureSomeResourceRefsSchema,
]);

export const StatBlockProcedureDcSourceSchema = Schema.Struct({
  kind: Schema.Literal("fixed"),
  dc: StatBlockProcedurePositiveIntegerSchema,
});

const StatBlockProcedureDiceExprSchema = Schema.Struct({
  dice: StatBlockProcedurePositiveIntegerSchema,
  dieSize: DamageDieSizeSchema,
  flat: optionalExact(StatBlockProcedureSignedValueSchema.fields.value),
  spellcastingMod: optionalExact(Schema.Literal(true)),
  abilityModifier: optionalExact(AbilitySchema),
});

const StatBlockProcedureRolledDamageAmountSchema = Schema.Struct({
  kind: Schema.Literal("fixed"),
  expr: StatBlockProcedureDiceExprSchema,
  static: optionalExact(StatBlockProcedurePositiveIntegerSchema),
});

const StatBlockProcedureDamageAmountSchema = Schema.Union([
  StatBlockProcedureRolledDamageAmountSchema,
  Schema.Struct({
    kind: Schema.Literal("fixed"),
    static: StatBlockProcedurePositiveIntegerSchema,
  }),
]);

const authoredProcedureEffectAtomUnionSchema = Schema.Union([
  StatBlockApplyConditionEffectSchema,
  ApplyConditionEffectSchema,
  Schema.Struct({
    kind: Schema.Literal("damage"),
    damageType: DamageTypeSchema,
    amount: StatBlockProcedureDamageAmountSchema,
    ...StatBlockDamageResistanceExceptionFields,
  }),
  Schema.Struct(
    statBlockDamageOfChosenResistanceTypeFields(
      StatBlockProcedureDamageAmountSchema,
    ),
  ),
  Schema.Struct(
    statBlockDamageWithAlternativeFields(
      StatBlockProcedureDamageAmountSchema,
      StatBlockProcedurePositiveIntegerSchema,
    ),
  ),
  Schema.Struct({
    kind: Schema.Literal("conditional_bonus_damage"),
    when: Schema.Union([
      Schema.Struct({
        kind: Schema.Literal("target_creature_type"),
        types: nonEmpty(CreatureTypeSchema),
      }),
      Schema.Struct({ kind: Schema.Literal("attack_roll_had_advantage") }),
    ]),
    damageType: DamageTypeSchema,
    amount: StatBlockProcedureDamageAmountSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("apply_condition_if_target_size_at_most"),
    condition: ConditionSchema,
    maxCreatureSize: SizeSchema,
  }),
  StatBlockHitPointMaximumDecreaseEffectSchema,
  Schema.Struct({
    ...StatBlockStraightMovementRiderCommonFields,
    minimumMovementFeet: StatBlockProcedurePositiveIntegerSchema,
    extraDamage: optionalExact(
      Schema.Struct({
        damageType: DamageTypeSchema,
        amount: StatBlockProcedureDamageAmountSchema,
      }),
    ),
    grantedAttackProcedureOrdinal: optionalExact(
      StatBlockProcedureOrdinalSchema,
    ),
  }),
  Schema.Struct(
    statBlockGrappleTargetFields(
      StatBlockProcedurePositiveIntegerSchema,
      StatBlockProcedureOrdinalSchema,
      StatBlockProcedureRolledDamageAmountSchema,
    ),
  ),
  Schema.Struct(
    statBlockForcedMovementFields(StatBlockProcedurePositiveIntegerSchema),
  ),
  Schema.Struct(
    statBlockTargetSavingThrowFields(
      StatBlockProcedurePositiveIntegerSchema,
      StatBlockProcedureRolledDamageAmountSchema,
    ),
  ),
  Schema.Struct(
    statBlockConditionUntilLongRestSaveFields(
      StatBlockProcedurePositiveIntegerSchema,
      StatBlockProcedureRolledDamageAmountSchema,
    ),
  ),
  StatBlockNextAttackRollDisadvantageEffectSchema,
  StatBlockNextAttackRollAdvantageEffectSchema,
  StatBlockPreventReactionsEffectSchema,
  StatBlockStartBurningEffectSchema,
  Schema.Struct(
    statBlockDecreaseSpeedFields(StatBlockProcedurePositiveIntegerSchema),
  ),
  Schema.Struct(
    statBlockAttachToTargetFields(
      StatBlockProcedurePositiveIntegerSchema,
      StatBlockProcedureRolledDamageAmountSchema,
    ),
  ),
]);

/** Named so emitted declarations refer to this union instead of repeating it. */
export interface AuthoredProcedureEffectAtomSchema extends Readonly<
  typeof authoredProcedureEffectAtomUnionSchema
> {}
const AuthoredProcedureEffectAtomSchema: AuthoredProcedureEffectAtomSchema =
  authoredProcedureEffectAtomUnionSchema;

const AuthoredSaveSuccessOutcomeSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("half_damage") }),
  AuthoredProcedureEffectAtomSchema,
]);

export const StatBlockProcedureAreaShapeSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("sphere"),
    radiusFeet: StatBlockProcedurePositiveIntegerSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("circle"),
    radiusFeet: StatBlockProcedurePositiveIntegerSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("sphere_cluster"),
    count: StatBlockProcedurePositiveIntegerSchema,
    radiusFeet: StatBlockProcedurePositiveIntegerSchema,
    overlapResolution: Schema.Literal("affect_once"),
  }),
  Schema.Struct({
    kind: Schema.Literal("cone"),
    lengthFeet: StatBlockProcedurePositiveIntegerSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("cube"),
    sideFeet: StatBlockProcedurePositiveIntegerSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("cube_cluster"),
    maxCubes: StatBlockProcedurePositiveIntegerSchema,
    sideFeet: StatBlockProcedurePositiveIntegerSchema,
    contiguous: optionalExact(Schema.Literal(true)),
  }),
  Schema.Struct({
    kind: Schema.Literal("cylinder"),
    radiusFeet: StatBlockProcedurePositiveIntegerSchema,
    heightFeet: StatBlockProcedurePositiveIntegerSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("emanation"),
    radiusFeet: StatBlockProcedurePositiveIntegerSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("line"),
    lengthFeet: StatBlockProcedurePositiveIntegerSchema,
    widthFeet: StatBlockProcedurePositiveIntegerSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("wall_volume"),
    maxLengthFeet: StatBlockProcedurePositiveIntegerSchema,
    maxHeightFeet: StatBlockProcedurePositiveIntegerSchema,
    thicknessFeet: StatBlockProcedurePositiveIntegerSchema,
  }),
]);

const StatBlockThrownWeaponSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("gear"),
    gearOrdinal: StatBlockProcedurePositiveIntegerSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("returns"),
    to: Schema.Literals(STAT_BLOCK_THROWN_WEAPON_RETURNS),
  }),
]);

const AuthoredAttackRollProcedureSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("attack_roll"),
    attackAbility: AbilitySchema,
    attackBonus: StatBlockProcedureSignedValueSchema,
    ...StatBlockAttackAdvantageFields,
    reachFeet: StatBlockProcedurePositiveIntegerSchema,
    onHit: nonEmpty(AuthoredProcedureEffectAtomSchema),
    multiattackCount: optionalExact(StatBlockProcedurePositiveValueSchema),
    attackType: Schema.Literal("melee"),
    name: surfaceIdentity(NonEmptyTrimmedStringSchema, "name"),
  }),
  Schema.Struct({
    kind: Schema.Literal("attack_roll"),
    attackAbility: AbilitySchema,
    attackBonus: StatBlockProcedureSignedValueSchema,
    ...StatBlockAttackAdvantageFields,
    rangeFeet: Schema.Struct({
      normal: StatBlockProcedurePositiveIntegerSchema,
      long: StatBlockProcedurePositiveIntegerSchema,
    }),
    onHit: nonEmpty(AuthoredProcedureEffectAtomSchema),
    multiattackCount: optionalExact(StatBlockProcedurePositiveValueSchema),
    attackType: Schema.Literal("ranged"),
    ammunition: optionalExact(AmmunitionKindSchema),
    name: surfaceIdentity(NonEmptyTrimmedStringSchema, "name"),
  }),
  Schema.Struct({
    kind: Schema.Literal("attack_roll"),
    attackAbility: AbilitySchema,
    attackBonus: StatBlockProcedureSignedValueSchema,
    ...StatBlockAttackAdvantageFields,
    reachFeet: StatBlockProcedurePositiveIntegerSchema,
    rangeFeet: Schema.Struct({
      normal: StatBlockProcedurePositiveIntegerSchema,
      long: StatBlockProcedurePositiveIntegerSchema,
    }),
    onHit: nonEmpty(AuthoredProcedureEffectAtomSchema),
    multiattackCount: optionalExact(StatBlockProcedurePositiveValueSchema),
    attackType: Schema.Literal("melee_or_ranged"),
    thrownWeapon: optionalExact(StatBlockThrownWeaponSchema),
    name: surfaceIdentity(NonEmptyTrimmedStringSchema, "name"),
  }),
]);

const AuthoredSaveGateProcedureBaseFields = {
  kind: Schema.Literal("save"),
  name: surfaceIdentity(NonEmptyTrimmedStringSchema, "name"),
  ability: AbilitySchema,
  dc: StatBlockProcedureDcSourceSchema,
  onFail: AuthoredProcedureEffectAtomSchema,
  onSuccess: AuthoredSaveSuccessOutcomeSchema,
  multiattackCount: optionalExact(StatBlockProcedurePositiveValueSchema),
} as const;

const AuthoredSaveGateProcedureSchema = Schema.Union([
  Schema.Struct({
    ...AuthoredSaveGateProcedureBaseFields,
    area: StatBlockProcedureAreaShapeSchema,
  }),
  Schema.Struct({
    ...AuthoredSaveGateProcedureBaseFields,
    target: Schema.Struct({
      kind: Schema.Literal("one_creature_in_range"),
      rangeFeet: StatBlockProcedurePositiveIntegerSchema,
    }),
  }),
]);

const AuthoredSupportProcedureSchema = Schema.Struct({
  kind: Schema.Literal("support"),
  name: surfaceIdentity(NonEmptyTrimmedStringSchema, "name"),
  target: Schema.Literals(["self", "ally_in_range"]),
  rangeFeet: optionalExact(StatBlockProcedurePositiveIntegerSchema),
  effect: AuthoredProcedureEffectAtomSchema,
  multiattackCount: optionalExact(StatBlockProcedurePositiveValueSchema),
});

const AuthoredActionOptionProcedureSchema = Schema.Struct({
  kind: Schema.Literal("action_option"),
  name: surfaceIdentity(NonEmptyTrimmedStringSchema, "name"),
  options: nonEmpty(StandardActionKindSchema),
});

/**
 * A Multiattack dispatch names one procedure, or two or more procedures in
 * strictly increasing ordinal order that each of its `count` attacks may use.
 */
const AuthoredMultiattackDispatchSchema = Schema.Union([
  Schema.Struct({
    procedureOrdinal: StatBlockProcedureOrdinalSchema,
    count: StatBlockProcedurePositiveValueSchema,
  }),
  Schema.Struct({
    procedureOrdinals: Schema.TupleWithRest(
      Schema.Tuple([
        StatBlockProcedureOrdinalSchema,
        StatBlockProcedureOrdinalSchema,
      ]),
      [StatBlockProcedureOrdinalSchema],
    ),
    count: StatBlockProcedurePositiveValueSchema,
  }),
]);

const AuthoredMultiattackProcedureSchema = Schema.Struct({
  kind: Schema.Literal("multiattack"),
  name: surfaceIdentity(NonEmptyTrimmedStringSchema, "name"),
  dispatches: nonEmpty(AuthoredMultiattackDispatchSchema),
  perLivingHead: optionalExact(Schema.Literal(true)),
});

const STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND = {
  transformationFormCreatureTypeLimit:
    "transformation_form_creature_type_limit",
  temporaryHitPoints: "temporary_hit_points",
  concentrationRequirement: "concentration_requirement",
  effectTermination: "effect_termination",
  createdSubstanceSubstitution: "created_substance_substitution",
  durationOverride: "duration_override",
  targetLimit: "target_limit",
  movementTraceSuppression: "movement_trace_suppression",
  appearanceOptions: "appearance_options",
  armorClassAlreadyIncludesEffect: "armor_class_already_includes_effect",
  applicationTiming: "application_timing",
} as const;

export const STAT_BLOCK_SPELL_INVOCATION_DELTA_KINDS = [
  STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.transformationFormCreatureTypeLimit,
  STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.temporaryHitPoints,
  STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.concentrationRequirement,
  STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.effectTermination,
  STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.createdSubstanceSubstitution,
  STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.durationOverride,
  STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.targetLimit,
  STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.movementTraceSuppression,
  STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.appearanceOptions,
  STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.armorClassAlreadyIncludesEffect,
  STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.applicationTiming,
] as const satisfies ReadonlyNonEmptyArray<string>;

const distinctValues = <A>(values: readonly A[]): boolean =>
  new Set(values).size === values.length;

const StatBlockSpellInvocationEffectTerminationTriggerSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("invoker_turn_boundary_in_illumination"),
    turnBoundary: Schema.Literal("start_or_end"),
    illumination: Schema.Literal("bright_light"),
  }),
  Schema.Struct({
    kind: Schema.Literal("same_invoker_recasts_spell"),
  }),
]);

const StatBlockSpellInvocationDurationValueSchema = Schema.Struct({
  unit: Schema.Literals(["round", "minute", "hour", "day"]),
  amount: BrandedPositiveIntegerSchema,
  upcastTiers: optionalExact(
    nonEmpty(
      Schema.Struct({
        atSlot: BrandedPositiveIntegerSchema,
        amount: BrandedPositiveIntegerSchema,
      }),
    ),
  ),
});

export const StatBlockSpellInvocationDeltaSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal(
      STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.transformationFormCreatureTypeLimit,
    ),
    creatureTypes: nonEmpty(CreatureTypeSchema).pipe(
      Schema.check(
        Schema.makeFilter(distinctValues, {
          message:
            "A Stat Block spell invocation form limit must not repeat a creature type.",
        }),
      ),
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.temporaryHitPoints,
    ),
    spellGrant: Schema.Literal("none"),
    maintenanceRequirement: Schema.Literal("not_required"),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.concentrationRequirement,
    ),
    requirement: Schema.Literal("not_required"),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.effectTermination,
    ),
    triggers: nonEmpty(
      StatBlockSpellInvocationEffectTerminationTriggerSchema,
    ).pipe(
      Schema.check(
        Schema.makeFilter(
          (triggers) => distinctValues(triggers.map(({ kind }) => kind)),
          {
            message:
              "A Stat Block spell invocation effect termination must not repeat a trigger kind.",
          },
        ),
      ),
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.createdSubstanceSubstitution,
    ),
    replaces: Schema.Literal("water"),
    substitute: Schema.Literal("wine"),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.durationOverride,
    ),
    duration: StatBlockSpellInvocationDurationValueSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal(STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.targetLimit),
    target: Schema.Literal("self"),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.movementTraceSuppression,
    ),
    subject: Schema.Literal("invoker"),
    whileCondition: Schema.Literal("invisible"),
    trace: Schema.Literal("none"),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.appearanceOptions,
    ),
    sizes: nonEmpty(SizeSchema).pipe(
      Schema.check(
        Schema.makeFilter(distinctValues, {
          message:
            "Stat Block spell invocation appearance options must not repeat a size.",
        }),
      ),
    ),
    bodyPlan: Schema.Literal("biped"),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.armorClassAlreadyIncludesEffect,
    ),
    projection: Schema.Literal("already_included"),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      STAT_BLOCK_SPELL_INVOCATION_DELTA_KIND.applicationTiming,
    ),
    timing: Schema.Literal("before_combat"),
  }),
]);

export const StatBlockSpellInvocationDeltasSchema = nonEmpty(
  StatBlockSpellInvocationDeltaSchema,
).pipe(
  Schema.check(
    Schema.makeFilter(
      (deltas) => distinctValues(deltas.map(({ kind }) => kind)),
      {
        message:
          "A restricted Stat Block spell invocation must not repeat a delta kind.",
      },
    ),
  ),
);

export const StatBlockSpellInvocationRestrictionSchema = Schema.Struct({
  authoredExpression: surfaceExactProse(NonEmptyTrimmedStringSchema),
  deltas: StatBlockSpellInvocationDeltasSchema,
});

export const StatBlockSpellReferenceSchema = Schema.Struct({
  spellId: surfaceReference(NonEmptyTrimmedStringSchema, "spell-reference"),
  count: optionalExact(StatBlockProcedurePositiveIntegerSchema),
  castAtLevel: optionalExact(SpellLevelSchema),
  restriction: optionalExact(StatBlockSpellInvocationRestrictionSchema),
});

export const StatBlockSpellcastingGroupSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("at_will"),
    resourceRefs: StatBlockProcedureNoResourceRefsSchema,
    spells: nonEmpty(StatBlockSpellReferenceSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("limited"),
    resourceRefs: StatBlockProcedureSomeResourceRefsSchema,
    spells: nonEmpty(StatBlockSpellReferenceSchema),
  }),
]);

/* v8 ignore start -- @preserve -- full-suite collection initializes these eight callback-free Stat Block procedure schema bindings before V8 attributes their outer statements; stat-block-procedure-schema.test.ts decodes them directly */
export const StatBlockSpellcastingComponentsSchema = Schema.Struct({
  v: Schema.Boolean,
  s: Schema.Boolean,
  m: Schema.Union([Schema.Literal(false), surfaceExactProse(Schema.String)]),
});

const AuthoredSpellcastingProcedureSchema = Schema.Struct({
  kind: Schema.Literal("spellcasting"),
  name: surfaceIdentity(NonEmptyTrimmedStringSchema, "name"),
  ability: AbilitySchema,
  spellSaveDc: optionalExact(StatBlockProcedureDcSourceSchema),
  spellAttackBonus: optionalExact(StatBlockProcedureSignedValueSchema),
  components: optionalExact(StatBlockSpellcastingComponentsSchema),
  groups: nonEmpty(StatBlockSpellcastingGroupSchema),
});

const AuthoredNonSpellcastingExecutableProcedureSchema = Schema.Union([
  AuthoredMultiattackProcedureSchema,
  AuthoredAttackRollProcedureSchema,
  AuthoredSaveGateProcedureSchema,
  AuthoredSupportProcedureSchema,
  AuthoredActionOptionProcedureSchema,
]);

export const AuthoredExecutableProcedureSchema = Schema.Union([
  AuthoredNonSpellcastingExecutableProcedureSchema,
  AuthoredSpellcastingProcedureSchema,
]);

const StatBlockNonSpellcastingExecutableProcedureEntryFields = {
  kind: Schema.Literal("executable"),
  procedureOrdinal: StatBlockProcedureOrdinalSchema,
  procedure: AuthoredNonSpellcastingExecutableProcedureSchema,
  resourceRefs: StatBlockProcedureResourceRefsSchema,
} as const;

const StatBlockSpellcastingExecutableProcedureEntryFields = {
  kind: Schema.Literal("executable"),
  procedureOrdinal: StatBlockProcedureOrdinalSchema,
  procedure: AuthoredSpellcastingProcedureSchema,
  resourceRefs: StatBlockProcedureNoResourceRefsSchema,
} as const;

export const StatBlockProcedureDescriptionSchema = surfaceExactProse(
  NonEmptyTrimmedStringSchema,
);

export const StatBlockProcedureNameSchema = surfaceIdentity(
  NonEmptyTrimmedStringSchema,
  "name",
);

const StatBlockTextOnlyProcedureEntryFields = {
  kind: Schema.Literal("textOnly"),
  procedureOrdinal: StatBlockProcedureOrdinalSchema,
  name: StatBlockProcedureNameSchema,
  description: StatBlockProcedureDescriptionSchema,
  reason: StatBlockTextOnlyReasonSchema,
  resourceRefs: StatBlockProcedureResourceRefsSchema,
} as const;

export const StatBlockProcedureEntrySchema = Schema.Union([
  Schema.Struct(StatBlockNonSpellcastingExecutableProcedureEntryFields),
  Schema.Struct(StatBlockSpellcastingExecutableProcedureEntryFields),
  Schema.Struct(StatBlockTextOnlyProcedureEntryFields),
]);
/* v8 ignore stop -- @preserve */

type StatBlockProcedureEntry = Schema.Schema.Type<
  typeof StatBlockProcedureEntrySchema
>;

const AuthoredStatBlockReactionWeaponFilterSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal(STAT_BLOCK_REACTION_WEAPON_FILTER_SOURCE_ITEM),
  }),
  Schema.Struct({
    kind: Schema.Literal(STAT_BLOCK_REACTION_WEAPON_FILTER_WEAPON_CATEGORY),
    category: Schema.Literals(STAT_BLOCK_REACTION_WEAPON_CATEGORIES),
  }),
  Schema.Struct({
    kind: Schema.Literal(STAT_BLOCK_REACTION_WEAPON_FILTER_WEAPON_PROPERTY),
    property: Schema.Literals(STAT_BLOCK_REACTION_WEAPON_PROPERTIES),
  }),
  Schema.Struct({
    kind: Schema.Literal(STAT_BLOCK_REACTION_WEAPON_FILTER_SPECIFIC_ITEM),
    itemId: surfaceSchemaRole(UnitId, {
      category: "reference",
      relation: "item-reference",
      targetKind: "unit",
    }),
  }),
]);

export const AuthoredStatBlockReactionTriggerNonRecursiveSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal(STAT_BLOCK_REACTION_TRIGGER_HIT_BY_ATTACK_ROLL),
    weaponFilter: optionalExact(AuthoredStatBlockReactionWeaponFilterSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      STAT_BLOCK_REACTION_TRIGGER_TAKES_DAMAGE_FROM_CREATURE,
    ),
    requiresVisibleCreature: optionalExact(Schema.Literal(true)),
    rangeFeet: optionalExact(StatBlockProcedurePositiveIntegerSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      STAT_BLOCK_REACTION_TRIGGER_SELF_OR_VISIBLE_CREATURE_FALLS,
    ),
    rangeFeet: Schema.Literal(STAT_BLOCK_REACTION_FALL_RANGE_FEET),
  }),
  Schema.Struct({
    kind: Schema.Literal(STAT_BLOCK_REACTION_TRIGGER_TARGETED_BY_NAMED_SPELL),
    spellId: surfaceReference(NonEmptyTrimmedStringSchema, "spell-reference"),
  }),
  Schema.Struct({
    kind: Schema.Literal(STAT_BLOCK_REACTION_TRIGGER_CREATURE_CASTS_SPELL),
    components: nonEmpty(Schema.Literals(STAT_BLOCK_REACTION_SPELL_COMPONENTS)),
    spellLevelAtMost: optionalExact(
      Schema.Literals(STAT_BLOCK_REACTION_SPELL_LEVELS),
    ),
    requiresVisibleCaster: optionalExact(Schema.Literal(true)),
  }),
  Schema.Struct({
    kind: Schema.Literal(STAT_BLOCK_REACTION_TRIGGER_SPELL_SAVE_OUTCOME),
    outcome: Schema.Literals(STAT_BLOCK_REACTION_SPELL_SAVE_OUTCOMES),
    spellLevelAtMost: optionalExact(
      Schema.Literals(STAT_BLOCK_REACTION_SPELL_LEVELS),
    ),
    spellSchool: optionalExact(SpellSchoolSchema),
    spellTargetsOnlySelf: optionalExact(Schema.Literal(true)),
    spellHasNoAreaOfEffect: optionalExact(Schema.Literal(true)),
  }),
]);

function authoredStatBlockReactionTriggerSchema(): Schema.Codec<
  AuthoredStatBlockReactionTrigger,
  AuthoredStatBlockReactionTriggerEncoded,
  never,
  never
> {
  return Schema.Union([
    AuthoredStatBlockReactionTriggerNonRecursiveSchema,
    Schema.Struct({
      kind: Schema.Literal(STAT_BLOCK_REACTION_TRIGGER_ANY_OF),
      triggers: nonEmpty(AuthoredStatBlockReactionTriggerSchema),
    }),
  ]);
}

/* v8 ignore next -- @preserve -- full-suite collection initializes this declarative binding before V8 attributes its outer statement; stat-block-procedure-schema.test.ts decodes it directly */
export const AuthoredStatBlockReactionTriggerSchema: Schema.Codec<
  AuthoredStatBlockReactionTrigger,
  AuthoredStatBlockReactionTriggerEncoded,
  never,
  never
> = Schema.suspend(
  (): Schema.Codec<
    AuthoredStatBlockReactionTrigger,
    AuthoredStatBlockReactionTriggerEncoded,
    never,
    never
  > => authoredStatBlockReactionTriggerSchema(),
).pipe(Schema.annotate({ identifier: "AuthoredStatBlockReactionTrigger" }));

/* v8 ignore next -- @preserve -- full-suite collection initializes this declarative binding before V8 attributes its outer statement; stat-block-procedure-schema.test.ts decodes it directly */
const StatBlockReactionProcedureEntrySchema = Schema.Union([
  Schema.Struct({
    ...StatBlockNonSpellcastingExecutableProcedureEntryFields,
    trigger: AuthoredStatBlockReactionTriggerSchema,
  }),
  Schema.Struct({
    ...StatBlockSpellcastingExecutableProcedureEntryFields,
    trigger: AuthoredStatBlockReactionTriggerSchema,
  }),
  Schema.Struct(StatBlockTextOnlyProcedureEntryFields),
]);

function hasStrictlyIncreasingProcedureOrdinals(
  entries: ReadonlyArray<{ readonly procedureOrdinal: number }>,
): boolean {
  return entries.every(
    (entry, index) =>
      index === 0 ||
      entry.procedureOrdinal > entries[index - 1]!.procedureOrdinal,
  );
}

function hasExecutableMultiattackDispatches(
  entries: ReadonlyArray<StatBlockProcedureEntry>,
): boolean {
  const entriesByOrdinal = new Map(
    entries.map((entry) => [entry.procedureOrdinal, entry]),
  );
  return entries.every((entry) => {
    if (entry.kind !== "executable" || entry.procedure.kind !== "multiattack") {
      return true;
    }
    const dispatchOrdinals = entry.procedure.dispatches.map(
      multiattackDispatchProcedureOrdinals,
    );
    const ordinals = dispatchOrdinals.flat();
    return (
      dispatchOrdinals.every((choice) =>
        hasStrictlyIncreasingProcedureOrdinals(
          choice.map((procedureOrdinal) => ({ procedureOrdinal })),
        ),
      ) &&
      hasStrictlyIncreasingProcedureOrdinals(
        dispatchOrdinals.map(([procedureOrdinal]) => ({ procedureOrdinal })),
      ) &&
      new Set(ordinals).size === ordinals.length &&
      ordinals.every((procedureOrdinal) => {
        const target = entriesByOrdinal.get(procedureOrdinal);
        return (
          procedureOrdinal !== entry.procedureOrdinal &&
          target?.kind === "executable"
        );
      })
    );
  });
}

/** The other attack of the section that an attack's hit effect names, if any. */
function hitEffectAttackOrdinal(
  effect: Extract<
    Extract<
      StatBlockProcedureEntry,
      { readonly kind: "executable" }
    >["procedure"],
    { readonly kind: "attack_roll" }
  >["onHit"][number],
): StatBlockProcedureOrdinal | undefined {
  return effect.kind === "grapple_target"
    ? effect.barredProcedureOrdinal
    : effect.kind === "straight_movement_rider"
      ? effect.grantedAttackProcedureOrdinal
      : undefined;
}

/**
 * An attack that a hit's effect names (one a grapple keeps off its target, or
 * one the hit lets the attacker make) is another executable attack of the
 * section: a text-only entry doesn't say whether it is an attack.
 */
function hasKnownHitEffectAttacks(
  entries: ReadonlyArray<StatBlockProcedureEntry>,
): boolean {
  const attackOrdinals = new Set(
    entries.flatMap((entry) =>
      entry.kind === "executable" && entry.procedure.kind === "attack_roll"
        ? [entry.procedureOrdinal]
        : [],
    ),
  );
  return entries.every(
    (entry) =>
      entry.kind !== "executable" ||
      entry.procedure.kind !== "attack_roll" ||
      entry.procedure.onHit.every((effect) => {
        const attackOrdinal = hitEffectAttackOrdinal(effect);
        return (
          attackOrdinal === undefined ||
          (attackOrdinal !== entry.procedureOrdinal &&
            attackOrdinals.has(attackOrdinal))
        );
      }),
  );
}

function knownHitEffectAttacksMessage(): string {
  return "An attack that a Stat Block attack's hit names must be another executable attack in the same section.";
}

function strictlyIncreasingProcedureOrdinalsMessage(): string {
  return "Stat Block procedure entries must have strictly increasing ordinals.";
}

function executableMultiattackDispatchesMessage(): string {
  return "Stat Block Multiattack dispatches must reference distinct executable authored procedure ordinals in the same section, in increasing order.";
}

/* v8 ignore next -- @preserve -- full-suite collection initializes this declarative binding before V8 attributes its outer statement; stat-block-procedure-schema.test.ts decodes it directly */
export const StatBlockProcedureSectionSchema = nonEmpty(
  StatBlockProcedureEntrySchema,
).pipe(
  Schema.check(
    Schema.makeFilter(hasStrictlyIncreasingProcedureOrdinals, {
      message: strictlyIncreasingProcedureOrdinalsMessage(),
    }),
  ),
  Schema.check(
    Schema.makeFilter(hasExecutableMultiattackDispatches, {
      message: executableMultiattackDispatchesMessage(),
    }),
  ),
  Schema.check(
    Schema.makeFilter(hasKnownHitEffectAttacks, {
      message: knownHitEffectAttacksMessage(),
    }),
  ),
);

export const StatBlockActionSectionSchema = StatBlockProcedureSectionSchema;
export const StatBlockBonusActionSectionSchema =
  StatBlockProcedureSectionSchema;
export const StatBlockReactionSectionSchema = nonEmpty(
  StatBlockReactionProcedureEntrySchema,
).pipe(
  Schema.check(
    Schema.makeFilter(hasStrictlyIncreasingProcedureOrdinals, {
      message: strictlyIncreasingProcedureOrdinalsMessage(),
    }),
  ),
  Schema.check(
    Schema.makeFilter(hasExecutableMultiattackDispatches, {
      message: executableMultiattackDispatchesMessage(),
    }),
  ),
  Schema.check(
    Schema.makeFilter(hasKnownHitEffectAttacks, {
      message: knownHitEffectAttacksMessage(),
    }),
  ),
);

const StatBlockLairBonusUsesSchema = Schema.Struct({
  kind: Schema.Literal("lair_bonus"),
  usesOutsideLair: StatBlockProcedurePositiveIntegerSchema,
  additionalUsesInLair: StatBlockProcedurePositiveIntegerSchema,
});

const StatBlockUsesSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("fixed"),
    uses: StatBlockProcedurePositiveIntegerSchema,
  }),
  StatBlockLairBonusUsesSchema,
]);

export const StatBlockLegendaryActionSectionSchema = Schema.Struct({
  uses: StatBlockUsesSchema,
  entries: StatBlockProcedureSectionSchema,
});

type StatBlockProcedureSection = Schema.Schema.Type<
  typeof StatBlockProcedureSectionSchema
>;
type StatBlockReactionProcedureSection = Schema.Schema.Type<
  typeof StatBlockReactionSectionSchema
>;

export const CreatureTraitEffectSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal(
      "attack_roll_advantage_when_non_incapacitated_ally_within_5_feet_of_target",
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      "saving_throw_advantage_against_spell_or_other_magical_effect",
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("attack_roll_advantage_while_bloodied"),
  }),
  Schema.Struct({
    kind: Schema.Literal("melee_attack_roll_advantage_while_bloodied"),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      "attack_roll_and_saving_throw_advantage_while_bloodied",
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      "attack_roll_advantage_against_creature_missing_hit_points",
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      "attack_roll_against_self_disadvantage_unless_incapacitated",
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      "attack_roll_and_ability_check_disadvantage_in_sunlight",
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("d20_test_disadvantage_in_sunlight"),
  }),
  Schema.Struct({
    kind: Schema.Literal("attack_roll_disadvantage_in_bright_light"),
  }),
  Schema.Struct({
    kind: Schema.Literal("movement_does_not_provoke_opportunity_attacks"),
  }),
  Schema.Struct({
    kind: Schema.Literal("flying_does_not_provoke_opportunity_attacks"),
  }),
  Schema.Struct({
    kind: Schema.Literal("one_reaction_on_every_turn"),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      "dexterity_save_for_half_damage_takes_none_or_half_unless_incapacitated",
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("has_invisible_condition"),
  }),
  Schema.Struct({
    kind: Schema.Literal(
      "saving_throw_success_against_magical_effects_and_spell_attack_rolls_miss",
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("multiple_heads"),
    heads: BrandedPositiveIntegerSchema,
    headDiesAtDamageInTurn: BrandedPositiveIntegerSchema,
    headsGrownPerDeadHead: BrandedPositiveIntegerSchema,
    growthPreventedByDamageType: DamageTypeSchema,
    hitPointsRegainedOnGrowth: BrandedPositiveIntegerSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("opportunity_attack_reaction_per_head_beyond_first"),
  }),
  Schema.Struct({
    kind: Schema.Literal("emanation_attack_roll_and_saving_throw_advantage"),
    radiusFeet: BrandedPositiveIntegerSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("choose_success_on_failed_saving_throw"),
    uses: StatBlockUsesSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("caster_shared_resistance"),
    chosenFrom: Schema.Literal("resistances_list"),
  }),
  Schema.Struct({
    kind: Schema.Literal("caster_heal_link"),
    rangeFeet: BrandedPositiveIntegerSchema,
  }),
]);

export const CreatureTraitNameSchema = surfaceIdentity(
  NonEmptyTrimmedStringSchema,
  "name",
);
export const CreatureTraitDescriptionSchema = surfaceExactProse(Schema.String);

export const CreatureTraitSchema = Schema.Struct({
  name: CreatureTraitNameSchema,
  description: CreatureTraitDescriptionSchema,
  effect: optionalExact(CreatureTraitEffectSchema),
});

export const CastTimeChoiceSizeSchema = Schema.Struct({
  kind: Schema.Literal("choice"),
  label: surfaceProjection(Schema.String, "derived-label"),
  options: nonEmpty(SizeSchema),
});

export const CastTimeChoiceCreatureTypeSchema = Schema.Struct({
  kind: Schema.Literal("choice"),
  label: surfaceProjection(Schema.String, "derived-label"),
  options: nonEmpty(CreatureTypeSchema),
});

const MAGIC_CIRCLE_AFFECTED_CREATURE_TYPES = [
  "celestial",
  "elemental",
  "fey",
  "fiend",
  "undead",
] as const satisfies ReadonlyNonEmptyArray<CreatureType>;

export const MagicCircleAffectedCreatureTypeSchema = Schema.Literals([
  ...MAGIC_CIRCLE_AFFECTED_CREATURE_TYPES,
]);

export const MagicCircleAffectedCreatureTypeChoiceSchema = Schema.Struct({
  kind: Schema.Literal("one_or_more_creature_type_choice"),
  chooser: Schema.Literal("caster"),
  label: surfaceProjection(
    Schema.Literal("affected creature types"),
    "derived-label",
  ),
  selection: Schema.Literal("one_or_more"),
  options: nonEmpty(MagicCircleAffectedCreatureTypeSchema),
}).pipe(
  Schema.check(
    Schema.makeFilter(
      (choice) =>
        sameStringSet(choice.options, MAGIC_CIRCLE_AFFECTED_CREATURE_TYPES),
      {
        /* v8 ignore next 2 -- @preserve -- this annotation formats the diagnostic after malformed Magic Circle choices differ from the fixed creature-type set */
        message:
          "Magic Circle affected creature type choice must expose exactly Celestial, Elemental, Fey, Fiend, and Undead.",
      },
    ),
  ),
);

export const MagicCircleWardedCylinderOccurrenceSchema = Schema.Struct({
  kind: Schema.Literal("warded_cylinder_occurrence"),
  area: Schema.Struct({
    shape: Schema.Struct({
      kind: Schema.Literal("cylinder"),
      radiusFeet: Schema.Literal(10),
      heightFeet: Schema.Literal(20),
    }),
    origin: Schema.Struct({
      kind: Schema.Literal("visible_point_on_ground_within_spell_range"),
      chooser: Schema.Literal("caster"),
    }),
  }),
  runes: Schema.Struct({
    appearWhere: Schema.Literal("cylinder_intersects_floor_or_other_surface"),
  }),
  tableSpatial: Schema.Struct({
    placement: Schema.Literal("table_witnessed_visible_ground_point"),
    cylinderMembership: Schema.Literal("table_witnessed_cylinder_membership"),
    insideProtectedTargets: Schema.Literal(
      "table_witnessed_targets_inside_cylinder",
    ),
    outsideProtectedTargets: Schema.Literal(
      "table_witnessed_targets_outside_cylinder",
    ),
    willingNonmagicalEntryAttempt: Schema.Literal(
      "table_witnessed_willing_nonmagical_entry_attempt",
    ),
    nonmagicalExitAttempt: Schema.Literal(
      "table_witnessed_nonmagical_exit_attempt",
    ),
    teleportationCrossing: Schema.Literal(
      "table_witnessed_teleportation_crossing",
    ),
    interplanarTravelCrossing: Schema.Literal(
      "table_witnessed_interplanar_travel_crossing",
    ),
  }),
});

export const MagicCircleMagicalCrossingGateSchema = Schema.Struct({
  methods: Schema.Tuple([
    Schema.Literal("teleportation"),
    Schema.Literal("interplanar_travel"),
  ]),
  ability: Schema.Literal("cha"),
  dc: DcSourceSchema,
});

export const MagicCircleProtectedTargetEffectsSchema = Schema.Struct({
  attackRollDisadvantage: Schema.Struct({
    attacker: Schema.Literal("affected_creature"),
    target: Schema.Literal("protected_target"),
    on: Schema.Tuple([Schema.Literal("attack_roll")]),
  }),
  sourceScopedPrevention: Schema.Struct({
    source: Schema.Literal("affected_creature"),
    possession: Schema.Literal("prevented"),
    conditions: Schema.Tuple([
      Schema.Literal("charmed"),
      Schema.Literal("frightened"),
    ]),
  }),
});

export const MagicCircleNormalWardDirectionSchema = Schema.Struct({
  kind: Schema.Literal("normal"),
  affectedCreatureCrossing: Schema.Struct({
    blockedCrossing: Schema.Literal("willingly_enter_cylinder"),
    nonmagicalMeans: Schema.Literal("prevented"),
    magicalMeans: MagicCircleMagicalCrossingGateSchema,
  }),
  protectedTargets: Schema.Struct({
    location: Schema.Literal("inside_cylinder"),
    effects: MagicCircleProtectedTargetEffectsSchema,
  }),
});

export const MagicCircleReversedWardDirectionSchema = Schema.Struct({
  kind: Schema.Literal("reversed"),
  affectedCreatureCrossing: Schema.Struct({
    blockedCrossing: Schema.Literal("leave_cylinder"),
    nonmagicalMeans: Schema.Literal("prevented"),
    magicalMeans: MagicCircleMagicalCrossingGateSchema,
  }),
  protectedTargets: Schema.Struct({
    location: Schema.Literal("outside_cylinder"),
    effects: MagicCircleProtectedTargetEffectsSchema,
  }),
});

export const MagicCircleWardDirectionChoiceSchema = Schema.Struct({
  chooser: Schema.Literal("caster"),
  defaultDirection: MagicCircleNormalWardDirectionSchema,
  reversedDirection: MagicCircleReversedWardDirectionSchema,
});

export const MagicCircleWardMechanicsSchema = SpellMechanicsHeaderSchema.pipe(
  Schema.fieldsAssign(
    Schema.Struct({
      family: Schema.Literal("magic_circle_ward"),
      occurrence: MagicCircleWardedCylinderOccurrenceSchema,
      affectedCreatureTypes: MagicCircleAffectedCreatureTypeChoiceSchema,
      direction: MagicCircleWardDirectionChoiceSchema,
    }).fields,
  ),
);

export const StoneMergeAnchorChoiceSchema = Schema.Struct({
  chooser: Schema.Literal("caster"),
  object: Schema.Struct({
    kind: Schema.Literal("stone_object"),
    material: Schema.Literal("stone"),
  }),
  surface: Schema.Struct({
    kind: Schema.Literal("stone_surface"),
    material: Schema.Literal("stone"),
  }),
});

export const StoneMergeTargetSchema = Schema.Struct({
  kind: Schema.Literal("stone_object_or_surface"),
  anchor: StoneMergeAnchorChoiceSchema,
  contact: Schema.Literal("caster_must_touch_stone"),
  containment: Schema.Struct({
    subject: Schema.Literal("caster_body_and_equipment"),
    requirement: Schema.Literal("large_enough_to_fully_contain_subject"),
  }),
  tableTerrainObject: Schema.Struct({
    stoneSize: Schema.Literal("table_witnessed_stone_size"),
    stoneShape: Schema.Literal("table_witnessed_stone_shape"),
    stoneMaterial: Schema.Literal("table_witnessed_stone_material"),
    entryLocation: Schema.Literal("table_witnessed_entry_location"),
  }),
});

export const StoneMergeOccupancySchema = Schema.Struct({
  kind: Schema.Literal("hidden_merged_occupancy"),
  subject: Schema.Literal("caster_and_equipment"),
  state: Schema.Literal("merged_with_stone"),
  detection: Schema.Struct({
    visiblePresence: Schema.Literal("none"),
    nonmagicalSenses: Schema.Literal("not_detectable"),
  }),
  outsidePerception: Schema.Struct({
    sight: Schema.Literal("cannot_see_outside_stone"),
    hearing: Schema.Struct({
      kind: Schema.Literal("wisdom_perception_check_disadvantage"),
      ability: Schema.Literal("wis"),
      skill: Schema.Literal("perception"),
      stimulus: Schema.Literal("sounds_outside_stone"),
      mode: Schema.Literal("disadvantage"),
    }),
  }),
  timeAwareness: Schema.Literal("aware_of_passage_of_time"),
  selfSpellcasting: Schema.Struct({
    target: Schema.Literal("self"),
    permission: Schema.Literal("can_cast_spells_on_self"),
  }),
  movement: Schema.Struct({
    voluntaryExit: Schema.Struct({
      cost: Schema.Struct({
        kind: Schema.Literal("movement"),
        feet: Schema.Literal(5),
      }),
      location: Schema.Literal("entry_location"),
      outcome: Schema.Literal("spell_ends"),
    }),
    otherwise: Schema.Literal("cannot_move"),
  }),
});

export const StoneMergeExpulsionSchema = Schema.Struct({
  kind: Schema.Literal("stone_merge_expulsion"),
  placement: Schema.Struct({
    kind: Schema.Literal("closest_unoccupied_space_to_entry_location"),
    owner: Schema.Literal("table_witnessed_closest_unoccupied_space"),
  }),
  condition: Schema.Literal("prone"),
});

export const StoneMergePartialExpulsionDamageSchema = Schema.Struct({
  damageType: Schema.Literal("force"),
  amount: Schema.Struct({
    kind: Schema.Literal("fixed"),
    expr: Schema.Struct({
      dice: Schema.Literal(6),
      dieSize: Schema.Literal(6),
    }),
  }),
});

export const StoneMergeCompleteExpulsionDamageSchema = Schema.Struct({
  damageType: Schema.Literal("force"),
  amount: Schema.Struct({
    kind: Schema.Literal("fixed"),
    expr: Schema.Struct({
      dice: Schema.Literal(0),
      dieSize: Schema.Literal(1),
      flat: Schema.Literal(50),
    }),
  }),
});

export const StoneMergeStoneEventResponsesSchema = Schema.Struct({
  tableTerrainObject: Schema.Struct({
    stoneDamageEvents: Schema.Literal(
      "table_witnessed_stone_damage_destruction_transmutation_events",
    ),
    fitAfterShapeChange: Schema.Literal(
      "table_witnessed_fit_after_shape_change",
    ),
    closestUnoccupiedSpace: Schema.Literal(
      "table_witnessed_closest_unoccupied_space_to_entry_location",
    ),
  }),
  minorPhysicalDamage: Schema.Struct({
    trigger: Schema.Literal("minor_physical_damage"),
    outcome: Schema.Literal("no_harm_to_merged_creature"),
  }),
  partialDestructionOrShapeChange: Schema.Struct({
    triggers: Schema.Tuple([
      Schema.Literal("partial_destruction"),
      Schema.Literal("shape_change_no_longer_fits"),
    ]),
    damage: StoneMergePartialExpulsionDamageSchema,
    expulsion: StoneMergeExpulsionSchema,
  }),
  completeDestructionOrTransmutation: Schema.Struct({
    triggers: Schema.Tuple([
      Schema.Literal("complete_destruction"),
      Schema.Literal("transmutation_to_different_substance"),
    ]),
    damage: StoneMergeCompleteExpulsionDamageSchema,
    expulsion: StoneMergeExpulsionSchema,
  }),
});

export const StoneMergeMechanicsSchema = SpellMechanicsHeaderSchema.pipe(
  Schema.fieldsAssign(
    Schema.Struct({
      family: Schema.Literal("stone_merge"),
      target: StoneMergeTargetSchema,
      occupancy: StoneMergeOccupancySchema,
      stoneEventResponses: StoneMergeStoneEventResponsesSchema,
    }).fields,
  ),
);

export const GlyphWardingInscriptionAnchorChoiceSchema = Schema.Struct({
  chooser: Schema.Literal("caster"),
  surface: Schema.Struct({
    kind: Schema.Literal("surface"),
    inscriptionSite: Schema.Literal("on_surface"),
  }),
  closeableObject: Schema.Struct({
    kind: Schema.Literal("closeable_object"),
    inscriptionSite: Schema.Literal("within_object"),
    concealmentMethod: Schema.Literal("object_can_be_closed"),
  }),
});

export const GlyphWardingOccurrenceSchema = Schema.Struct({
  kind: Schema.Literal("durable_glyph_occurrence"),
  inscriptionAnchor: GlyphWardingInscriptionAnchorChoiceSchema,
  coverage: Schema.Struct({
    maxDiameterFeet: Schema.Literal(10),
    placement: Schema.Struct({
      kind: Schema.Literal("table_witnessed_covered_area_on_inscribed_anchor"),
      constraint: Schema.Literal("within_max_diameter"),
    }),
  }),
  castLocation: Schema.Struct({
    kind: Schema.Literal("table_witnessed_cast_location"),
  }),
  movementInvalidation: Schema.Struct({
    movedSubject: Schema.Literal("inscribed_surface_or_object"),
    distanceFrom: Schema.Literal("cast_location"),
    moreThanFeet: Schema.Literal(10),
    outcome: Schema.Literal("glyph_breaks_spell_ends_without_triggering"),
  }),
  concealment: Schema.Struct({
    visibility: Schema.Literal("nearly_imperceptible"),
    notice: Schema.Struct({
      kind: Schema.Literal("wisdom_perception_check"),
      ability: Schema.Literal("wis"),
      skill: Schema.Literal("perception"),
      dc: Schema.Struct({ kind: Schema.Literal("caster_spell_save_dc") }),
      owner: Schema.Literal("table_witnessed_glyph_notice"),
    }),
  }),
});

export const GlyphWardingTriggerSchema = Schema.Struct({
  kind: Schema.Literal("caster_defined_glyph_trigger"),
  setWhen: Schema.Literal("glyph_inscribed"),
  triggerOccurrence: Schema.Struct({
    kind: Schema.Literal("table_witnessed_trigger_occurrence"),
  }),
  commonEvents: Schema.Struct({
    surface: Schema.Tuple([
      Schema.Literal("touching_glyph"),
      Schema.Literal("stepping_on_glyph"),
      Schema.Literal("removing_covering_object"),
      Schema.Literal("approaching_within_caster_set_distance"),
    ]),
    closeableObject: Schema.Tuple([
      Schema.Literal("opening_object"),
      Schema.Literal("seeing_glyph"),
    ]),
  }),
  refinement: Schema.Struct({
    activationFilter: Schema.Struct({
      kind: Schema.Literal("creature_type"),
      chooser: Schema.Literal("caster"),
      typeChoice: CastTimeChoiceCreatureTypeSchema,
    }),
    nonTriggerExclusion: Schema.Struct({
      kind: Schema.Literal("password_or_other_condition"),
      chooser: Schema.Literal("caster"),
    }),
  }),
  onTriggered: Schema.Literal("spell_ends"),
});

export const GlyphWardingExplosiveRuneDamageTypeRefSchema = Schema.Struct({
  kind: Schema.Literal("hole"),
  holeId: HoleIdSchema,
  label: surfaceIdentity(Schema.Literal("explosive rune damage type"), "label"),
  value: Schema.Struct({
    kind: Schema.Literal("choice"),
    label: surfaceIdentity(
      Schema.Literal("explosive rune damage type"),
      "label",
    ),
    options: Schema.Tuple([
      Schema.Literal("acid"),
      Schema.Literal("cold"),
      Schema.Literal("fire"),
      Schema.Literal("lightning"),
      Schema.Literal("thunder"),
    ]),
  }),
});

export const GlyphWardingExplosiveRuneDamageAmountSchema = Schema.Struct({
  kind: Schema.Literal("linear_per_level"),
  axis: Schema.Literal("slot"),
  base: Schema.Struct({
    dice: Schema.Literal(5),
    dieSize: Schema.Literal(8),
  }),
  perLevel: Schema.Struct({
    dice: Schema.Literal(1),
  }),
  startingAtLevel: Schema.Literal(3),
});

export const GlyphWardingExplosiveRuneBranchSchema = Schema.Struct({
  kind: Schema.Literal("explosive_rune"),
  area: Schema.Struct({
    kind: Schema.Literal("sphere"),
    radiusFeet: Schema.Literal(20),
    origin: Schema.Literal("glyph"),
  }),
  save: Schema.Struct({
    ability: Schema.Literal("dex"),
    dc: Schema.Struct({ kind: Schema.Literal("caster_spell_save_dc") }),
    onSuccess: Schema.Struct({ kind: Schema.Literal("half_damage") }),
  }),
  damage: Schema.Struct({
    damageType: GlyphWardingExplosiveRuneDamageTypeRefSchema,
    amount: GlyphWardingExplosiveRuneDamageAmountSchema,
  }),
});

export const GlyphWardingStoredSpellEligibilitySchema = Schema.Struct({
  spellAccess: Schema.Literal("prepared_spell"),
  castAsPartOfCreatingGlyph: Schema.Literal(true),
  immediateEffect: Schema.Literal("none"),
  maxStoredSpellLevel: Schema.Struct({
    baseMaxLevel: Schema.Literal(3),
    upcastMaxLevel: Schema.Literal("same_as_cast_slot_level"),
  }),
  targetShape: Schema.Tuple([
    Schema.Struct({ kind: Schema.Literal("single_creature_target") }),
    Schema.Struct({ kind: Schema.Literal("area_target") }),
  ]),
});

export const GlyphWardingSpellGlyphBranchSchema = Schema.Struct({
  kind: Schema.Literal("spell_glyph"),
  storage: GlyphWardingStoredSpellEligibilitySchema,
  release: Schema.Struct({
    when: Schema.Literal("glyph_triggered"),
    retargeting: Schema.Struct({
      singleCreatureSpellTarget: Schema.Literal("triggering_creature"),
      areaSpellOrigin: Schema.Literal("centered_on_triggering_creature"),
    }),
    hostilePlacement: Schema.Struct({
      appliesTo: Schema.Tuple([
        Schema.Literal("summoned_hostile_creatures"),
        Schema.Literal("harmful_objects"),
        Schema.Literal("traps"),
      ]),
      placement: Schema.Literal("as_close_as_possible_to_triggering_creature"),
      attackTarget: Schema.Literal("triggering_creature"),
    }),
    concentration: Schema.Struct({
      ifStoredSpellRequiresConcentration: Schema.Literal("lasts_full_duration"),
    }),
  }),
});

export const GlyphWardingReleaseChoiceSchema = Schema.Struct({
  chooser: Schema.Literal("caster"),
  explosiveRune: GlyphWardingExplosiveRuneBranchSchema,
  spellGlyph: GlyphWardingSpellGlyphBranchSchema,
});

export const GlyphWardingMechanicsSchema = SpellMechanicsHeaderSchema.pipe(
  Schema.fieldsAssign(
    Schema.Struct({
      family: Schema.Literal("glyph_warding"),
      occurrence: GlyphWardingOccurrenceSchema,
      trigger: GlyphWardingTriggerSchema,
      release: GlyphWardingReleaseChoiceSchema,
    }).fields,
  ),
);

export const CreatureSavingThrowModifierSchema = Schema.Struct({
  ability: AbilitySchema,
  modifier: BrandedIntegerSchema,
});

const MAX_SAVING_THROW_MODIFIERS = 6;

const hasDistinctSavingThrowAbilities = (
  modifiers: ReadonlyArray<
    Schema.Schema.Type<typeof CreatureSavingThrowModifierSchema>
  >,
): boolean =>
  new Set(modifiers.map(({ ability }) => ability)).size === modifiers.length;

export const CreatureSavingThrowModifiersSchema = nonEmpty(
  CreatureSavingThrowModifierSchema,
).pipe(
  Schema.check(
    Schema.isMaxLength(MAX_SAVING_THROW_MODIFIERS),
    Schema.makeFilter(hasDistinctSavingThrowAbilities, {
      message:
        "Stat Block saving throw modifiers must contain distinct abilities.",
    }),
  ),
);

export const CreatureSkillModifierSchema = Schema.Struct({
  skill: SkillSchema,
  modifier: BrandedIntegerSchema,
});

const StatBlockAlignmentPairSchema = Schema.Struct({
  order: Schema.Literals(ALIGNMENT_ORDERS),
  morality: Schema.Literals(ALIGNMENT_MORALITIES),
});

/**
 * The alignment line in a standalone Stat Block is descriptive source data.
 * Unaligned is a distinct source value, rather than an absent alignment.
 */
export const StatBlockAlignmentSchema = Schema.Union([
  StatBlockAlignmentPairSchema,
  Schema.Literal("unaligned"),
]);

export const StandaloneStatBlockSizeSchema = Schema.Union([
  SizeSchema,
  Schema.Struct({
    kind: Schema.Literal("alternatives"),
    options: nonEmpty(SizeSchema),
  }).pipe(
    Schema.check(
      Schema.makeFilter(
        ({ options }) =>
          options.length >= 2 && new Set(options).size === options.length,
        {
          message:
            "Standalone Stat Block size alternatives must contain at least two distinct sizes.",
        },
      ),
    ),
  ),
]);

const StandalonePositiveStatBlockValueSchema = StatBlockLiteralValueSchema.pipe(
  Schema.check(
    Schema.makeFilter(({ value }) => Number.isInteger(value) && value >= 1, {
      message: "Standalone Stat Block values must be positive integers.",
    }),
  ),
  Schema.decodeTo(
    Schema.Struct({
      kind: Schema.Literal("literal"),
      value: BrandedPositiveIntegerSchema,
    }),
  ),
);

/** A standalone SRD value is authored as a positive fixed integer. */
export const StandaloneStatBlockValueSchema =
  StandalonePositiveStatBlockValueSchema;

/**
 * UBIQUITOUS_LANGUAGE and the SRD bound authored ability scores to integral
 * values from 1 through 30. Runtime projections intentionally remain broad
 * because their values can be supplied by another rules source.
 */
export const StandaloneStatBlockAbilityScoreSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isBetween({ minimum: 1, maximum: 30 })),
  Schema.decodeTo(AbilityScore),
);

export const StandaloneStatBlockAbilityScoresSchema = Schema.Struct({
  str: StandaloneStatBlockAbilityScoreSchema,
  dex: StandaloneStatBlockAbilityScoreSchema,
  con: StandaloneStatBlockAbilityScoreSchema,
  int: StandaloneStatBlockAbilityScoreSchema,
  wis: StandaloneStatBlockAbilityScoreSchema,
  cha: StandaloneStatBlockAbilityScoreSchema,
});

/**
 * Authored special-sense ranges are positive integral feet values. Keep the
 * authored boundary strict while leaving CreatureSenseSchema unchanged for
 * reusable runtime projections.
 */
const StandaloneStatBlockSenseRangeFeetSchema = BrandedPositiveIntegerSchema;

export const StandaloneCreatureSenseSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("darkvision"),
    rangeFeet: StandaloneStatBlockSenseRangeFeetSchema,
    qualifier: optionalExact(Schema.Literal("unimpeded_by_magical_darkness")),
  }),
  Schema.Struct({
    kind: Schema.Literals(["blindsight", "tremorsense", "truesight"]),
    rangeFeet: StandaloneStatBlockSenseRangeFeetSchema,
  }),
]);

export const StatBlockInitiativeModifierSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt()),
  Schema.decodeTo(BrandedIntegerSchema),
);

/**
 * RAW authors both values: some monsters add Proficiency Bonus to the
 * modifier, so the printed score cannot be derived from that modifier.
 */
export const StatBlockInitiativeSchema = Schema.Struct({
  modifier: StatBlockInitiativeModifierSchema,
  score: BrandedNonNegativeIntegerSchema,
});

export const StatBlockPassivePerceptionSchema = BrandedNonNegativeIntegerSchema;

const STANDALONE_NON_FLY_SPEED_TYPES = [
  "walk",
  "swim",
  "climb",
  "burrow",
] as const satisfies ReadonlyArray<Exclude<SpeedType, "fly">>;
const STANDALONE_FLY_SPEED_TYPE = "fly" as const satisfies SpeedType;

const StandaloneNonFlyCreatureSpeedKindSchema = Schema.Literals(
  STANDALONE_NON_FLY_SPEED_TYPES,
);
const StandaloneFlyCreatureSpeedKindSchema = Schema.Literal(
  STANDALONE_FLY_SPEED_TYPE,
);

const StandaloneCreatureSpeedFields = {
  feet: StandaloneStatBlockValueSchema,
} as const;

const StatBlockFormRestrictedSpeedAvailabilitySchema = Schema.Struct({
  kind: Schema.Literal("forms_only"),
  forms: nonEmpty(surfaceIdentity(NonEmptyTrimmedStringSchema, "label")),
});

/**
 * Hover is an authored qualifier of Fly, not a general speed property. The
 * union keeps that source fact unavailable on the other special speeds while
 * leaving the reusable runtime projection shape unchanged.
 */
const StandaloneUnrestrictedCreatureSpeedSchema = Schema.Union([
  Schema.Struct({
    kind: StandaloneNonFlyCreatureSpeedKindSchema,
    ...StandaloneCreatureSpeedFields,
    hover: optionalExact(ForbiddenValueSchema),
    availability: optionalExact(ForbiddenValueSchema),
  }),
  Schema.Struct({
    kind: StandaloneFlyCreatureSpeedKindSchema,
    ...StandaloneCreatureSpeedFields,
    hover: optionalExact(Schema.Literal(true)),
    availability: optionalExact(ForbiddenValueSchema),
  }),
]);

const StandaloneFormRestrictedCreatureSpeedSchema = Schema.Union([
  Schema.Struct({
    kind: StandaloneNonFlyCreatureSpeedKindSchema,
    ...StandaloneCreatureSpeedFields,
    hover: optionalExact(ForbiddenValueSchema),
    availability: StatBlockFormRestrictedSpeedAvailabilitySchema,
  }),
  Schema.Struct({
    kind: StandaloneFlyCreatureSpeedKindSchema,
    ...StandaloneCreatureSpeedFields,
    hover: optionalExact(Schema.Literal(true)),
    availability: StatBlockFormRestrictedSpeedAvailabilitySchema,
  }),
]);

export const StandaloneCreatureSpeedSchema = Schema.Union([
  StandaloneUnrestrictedCreatureSpeedSchema,
  StandaloneFormRestrictedCreatureSpeedSchema,
]);

/**
 * A GM Speed choice owns alternatives that are otherwise unrestricted Speed
 * facts. Form-restricted availability remains a separate authored state and
 * therefore cannot be nested into the choice.
 */
const StatBlockGmSpeedChoiceAlternativeSchema =
  StandaloneUnrestrictedCreatureSpeedSchema;

const StatBlockGmSpeedChoiceAlternativesSchema = Schema.TupleWithRest(
  Schema.Tuple([
    StatBlockGmSpeedChoiceAlternativeSchema,
    StatBlockGmSpeedChoiceAlternativeSchema,
  ]),
  [StatBlockGmSpeedChoiceAlternativeSchema],
).pipe(
  Schema.check(
    Schema.makeFilter(
      (alternatives) =>
        new Set(
          alternatives.map((alternative) =>
            alternative.kind === "fly"
              ? `${alternative.kind}:${String(alternative.feet.value)}:${"hover" in alternative && alternative.hover === true ? "hover" : "ordinary"}`
              : `${alternative.kind}:${String(alternative.feet.value)}`,
          ),
        ).size === alternatives.length,
      {
        message:
          "A GM Speed choice must contain distinct authored alternatives.",
        toJsonSchema: () => ({ uniqueItems: true }),
      },
    ),
  ),
  Schema.brand("StatBlockGmSpeedChoiceAlternatives"),
);

export const StatBlockGmSpeedChoiceSchema = Schema.Struct({
  kind: Schema.Literal("gm_choice"),
  alternatives: StatBlockGmSpeedChoiceAlternativesSchema,
}).pipe(Schema.brand("StatBlockGmSpeedChoice"));

export const StandaloneStatBlockSpeedEntrySchema = Schema.Union([
  StandaloneCreatureSpeedSchema,
  StatBlockGmSpeedChoiceSchema,
]);

export const StatBlockArmorClassAnnotationSchema = surfaceExactProse(
  NonEmptyTrimmedStringSchema,
);

export const StatBlockArmorClassSchema = Schema.Struct({
  value: StandaloneStatBlockValueSchema,
  annotations: optionalExact(nonEmpty(StatBlockArmorClassAnnotationSchema)),
});

export const StatBlockGearItemSchema = surfaceIdentity(
  NonEmptyTrimmedStringSchema,
  "label",
);

export const StatBlockGearEntrySchema = Schema.Struct({
  item: StatBlockGearItemSchema,
  quantity: optionalExact(BrandedPositiveIntegerSchema),
});

const RESERVED_STAT_BLOCK_LANGUAGE_NAMES = ["all", "none"] as const;

/** Compare reserved labels after trimming and lower-casing, while preserving
 * the authored spelling of every non-reserved language label. */
export const StatBlockLanguageNameSchema = surfaceIdentity(
  NonEmptyTrimmedStringSchema.pipe(
    Schema.check(
      Schema.makeFilter(
        (language) =>
          !RESERVED_STAT_BLOCK_LANGUAGE_NAMES.some(
            (reserved) => reserved === language.trim().toLowerCase(),
          ),
        {
          message:
            "Named Stat Block languages must not use the reserved All or None values.",
        },
      ),
    ),
  ),
  "label",
);

export const StatBlockLanguageSetSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("named"),
    languages: nonEmpty(StatBlockLanguageNameSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("all"),
  }),
  Schema.Struct({
    kind: Schema.Literal("named_plus_other_languages"),
    languages: nonEmpty(StatBlockLanguageNameSchema),
    additionalLanguages: BrandedPositiveIntegerSchema,
  }),
]);

const StatBlockSpeechRestrictionSchema = Schema.Struct({
  kind: Schema.Literal("cannot_speak_in_forms"),
  forms: nonEmpty(surfaceIdentity(NonEmptyTrimmedStringSchema, "label")),
});

export const StatBlockTelepathySchema = Schema.Struct({
  rangeFeet: BrandedPositiveIntegerSchema,
  /** Omitting response means that the receiving creature can respond. */
  response: optionalExact(Schema.Literal("receiving_creature_cannot_respond")),
  requiresLanguageUnderstanding: optionalExact(StatBlockLanguageSetSchema),
});

const StatBlockCommunicationTelepathyFields = {
  telepathy: optionalExact(StatBlockTelepathySchema),
} as const;

export const StatBlockCommunicationSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("none"),
    ...StatBlockCommunicationTelepathyFields,
  }),
  Schema.Struct({
    kind: Schema.Literal("spoken_and_understood"),
    languages: StatBlockLanguageSetSchema,
    additionallyUnderstoodButCannotSpeak: optionalExact(
      StatBlockLanguageSetSchema,
    ),
    speechRestriction: optionalExact(StatBlockSpeechRestrictionSchema),
    ...StatBlockCommunicationTelepathyFields,
  }),
  Schema.Struct({
    kind: Schema.Literal("understood_but_cannot_speak"),
    languages: StatBlockLanguageSetSchema,
    ...StatBlockCommunicationTelepathyFields,
  }),
  Schema.Struct({
    kind: Schema.Literal("understands_commands_only"),
    ...StatBlockCommunicationTelepathyFields,
  }),
]);

const CreatureStatBlockProjectionFields = {
  displayName: surfaceIdentity(Schema.String, "displayName"),
  size: Schema.Union([SizeSchema, CastTimeChoiceSizeSchema]),
  creatureType: Schema.Union([
    CreatureTypeSchema,
    CastTimeChoiceCreatureTypeSchema,
  ]),
  ac: StatBlockValueSchema,
  hp: StatBlockValueSchema,
  speeds: nonEmpty(CreatureSpeedSchema),
  abilityScores: SixAbilityScoresSchema,
  initiativeModifier: optionalExact(StatBlockInitiativeModifierSchema),
  savingThrowModifiers: optionalExact(CreatureSavingThrowModifiersSchema),
  skillModifiers: optionalExact(nonEmpty(CreatureSkillModifierSchema)),
  saveProficiencies: optionalExact(nonEmpty(AbilitySchema)),
  vulnerabilities: optionalExact(CreatureVulnerabilityListSchema),
  resistances: optionalExact(CreatureResistanceListSchema),
  immunities: optionalExact(CreatureImmunityListSchema),
  senses: optionalExact(nonEmpty(CreatureSenseSchema)),
  languages: optionalExact(
    Schema.Union([
      Schema.Literal("caster_languages"),
      nonEmpty(surfaceIdentity(Schema.String, "label")),
    ]),
  ),
  actions: optionalExact(CreatureActionsSchema),
  bonusActions: optionalExact(CreatureActionsSchema),
  reactions: optionalExact(CreatureActionsSchema),
  legendaryActions: optionalExact(CreatureLegendaryActionsSchema),
  traits: optionalExact(nonEmpty(CreatureTraitSchema)),
} as const;

// A named exact interface preserves declaration references without copying fields.
export interface CreatureStatBlockProjectionFieldSchemas extends Readonly<
  typeof CreatureStatBlockProjectionFields
> {}

/** Facts needed by spawned and parameterized creature/runtime consumers. */
export const CreatureStatBlockProjectionSchema: Schema.Struct<CreatureStatBlockProjectionFieldSchemas> =
  Schema.Struct(CreatureStatBlockProjectionFields);

/**
 * The existing creature shape is retained as the projection contract while
 * the standalone catalog records migrate to the authored shape in #341.
 */
export const CreatureStatBlockSchema: typeof CreatureStatBlockProjectionSchema =
  CreatureStatBlockProjectionSchema;

const StandaloneStatBlockProcedureFields = {
  resources: optionalExact(StatBlockProcedureResourcesSchema),
  actions: optionalExact(StatBlockActionSectionSchema),
  bonusActions: optionalExact(StatBlockBonusActionSectionSchema),
  reactions: optionalExact(StatBlockReactionSectionSchema),
  legendaryActions: optionalExact(StatBlockLegendaryActionSectionSchema),
} as const;

const SWARM_STATUS_CREATURE_TYPE_TAGS = [
  "swarm",
  "swarm of tiny beasts",
] as const;

const encodesSwarmStatus = (tag: string): boolean => {
  const normalizedTag = tag.trim().toLowerCase().replace(/\s+/g, " ");
  return SWARM_STATUS_CREATURE_TYPE_TAGS.some(
    (swarmStatusTag) => normalizedTag === swarmStatusTag,
  );
};

/**
 * Standalone authored Stat Block facts. This shape owns source-descriptive
 * facts that a spawned/runtime projection intentionally does not carry.
 * Hit Dice notation is deliberately not represented here yet.
 */
export const StandaloneStatBlockCreatureTypeTagsSchema = nonEmpty(
  surfaceIdentity(NonEmptyTrimmedStringSchema, "label"),
).pipe(
  Schema.check(
    Schema.makeFilter((tags) => tags.every((tag) => !encodesSwarmStatus(tag)), {
      message:
        "A Stat Block swarm must use the swarm constituent-size field rather than a creature type tag.",
    }),
  ),
);

const StandaloneStatBlockSharedSchema = Schema.Struct({
  creatureType: CreatureTypeSchema,
  creatureTypeTags: optionalExact(StandaloneStatBlockCreatureTypeTagsSchema),
  alignment: StatBlockAlignmentSchema,
  ac: StatBlockArmorClassSchema,
  hp: StandaloneStatBlockValueSchema,
  speeds: nonEmpty(StandaloneStatBlockSpeedEntrySchema),
  abilityScores: StandaloneStatBlockAbilityScoresSchema,
  initiative: StatBlockInitiativeSchema,
  /**
   * Preserve every Save value printed by the source. This stays optional
   * because a source may omit a Saves section entirely; a full six-ability
   * source table is not reduced to only values that differ from the ability
   * modifier.
   */
  savingThrowModifiers: CreatureStatBlockProjectionFields.savingThrowModifiers,
  skillModifiers: CreatureStatBlockProjectionFields.skillModifiers,
  saveProficiencies: CreatureStatBlockProjectionFields.saveProficiencies,
  vulnerabilities: CreatureStatBlockProjectionFields.vulnerabilities,
  resistances: CreatureStatBlockProjectionFields.resistances,
  immunities: CreatureStatBlockProjectionFields.immunities,
  senses: optionalExact(nonEmpty(StandaloneCreatureSenseSchema)),
  passivePerception: StatBlockPassivePerceptionSchema,
  gear: optionalExact(nonEmpty(StatBlockGearEntrySchema)),
  communication: StatBlockCommunicationSchema,
  ...StandaloneStatBlockProcedureFields,
  traits: CreatureStatBlockProjectionFields.traits,
});

/**
 * The SRD authors only Medium/Large aggregates of Tiny constituents. The
 * structural union makes a non-Swarm distinct from either valid Swarm pair;
 * aggregate Size remains the canonical runtime projection fact.
 */
export const StandaloneStatBlockSizeAndSwarmSchema = Schema.Union([
  Schema.Struct({
    size: StandaloneStatBlockSizeSchema,
    swarm: optionalExact(ForbiddenValueSchema),
  }),
  Schema.Struct({
    size: Schema.Literal("medium"),
    swarm: Schema.Struct({ constituentSize: Schema.Literal("tiny") }),
  }),
  Schema.Struct({
    size: Schema.Literal("large"),
    swarm: Schema.Struct({ constituentSize: Schema.Literal("tiny") }),
  }),
]);

const StandaloneStatBlockBaseSchema =
  StandaloneStatBlockSizeAndSwarmSchema.mapMembers(
    Tuple.map(Schema.fieldsAssign(StandaloneStatBlockSharedSchema.fields)),
  );

type StandaloneStatBlockProcedureFields = {
  readonly actions?: StatBlockProcedureSection;
  readonly bonusActions?: StatBlockProcedureSection;
  readonly reactions?: StatBlockReactionProcedureSection;
  readonly legendaryActions?: Schema.Schema.Type<
    typeof StatBlockLegendaryActionSectionSchema
  >;
};

type StandaloneStatBlockBase = Schema.Schema.Type<
  typeof StandaloneStatBlockBaseSchema
>;

const allProcedureEntries = (
  block: Pick<
    StandaloneStatBlockProcedureFields,
    "actions" | "bonusActions" | "reactions" | "legendaryActions"
  >,
): ReadonlyArray<StatBlockProcedureEntry> => [
  ...(block.actions ?? []),
  ...(block.bonusActions ?? []),
  ...(block.reactions ?? []),
  ...(block.legendaryActions?.entries ?? []),
];

const hasKnownResourceRefs = (block: StandaloneStatBlockBase): boolean => {
  const resourceOrdinals = new Set(
    block.resources?.map((resource) => resource.ordinal) ?? [],
  );

  return allProcedureEntries(block).every((entry) => {
    const procedureResourceRefs =
      entry.resourceRefs.kind === "none"
        ? []
        : [...entry.resourceRefs.ordinals];
    if (
      entry.kind === "executable" &&
      entry.procedure.kind === "spellcasting"
    ) {
      for (const group of entry.procedure.groups) {
        if (group.resourceRefs.kind === "some") {
          procedureResourceRefs.push(...group.resourceRefs.ordinals);
        }
      }
    }
    return procedureResourceRefs.every((resourceOrdinal) =>
      resourceOrdinals.has(resourceOrdinal),
    );
  });
};

const hasKnownThrownGear = (block: StandaloneStatBlockBase): boolean =>
  allProcedureEntries(block).every(
    (entry) =>
      entry.kind !== "executable" ||
      entry.procedure.kind !== "attack_roll" ||
      entry.procedure.attackType !== "melee_or_ranged" ||
      entry.procedure.thrownWeapon?.kind !== "gear" ||
      statBlockGearEntry(
        block.gear,
        entry.procedure.thrownWeapon.gearOrdinal,
      ) !== undefined,
  );

/** What a Stat Block counts by its heads needs the trait that says how many. */
const hasHeadsForWhatCountsThem = (block: StandaloneStatBlockBase): boolean => {
  const traits = block.traits ?? [];
  const countsHeads =
    traits.some(
      (trait) =>
        trait.effect?.kind ===
        "opportunity_attack_reaction_per_head_beyond_first",
    ) ||
    allProcedureEntries(block).some(
      (entry) =>
        entry.kind === "executable" &&
        entry.procedure.kind === "multiattack" &&
        entry.procedure.perLivingHead === true,
    );
  return (
    !countsHeads ||
    traits.some((trait) => trait.effect?.kind === "multiple_heads")
  );
};

/** Damage of a chosen type needs the choice: a Resistance the GM picks. */
const hasResistanceChoiceForChosenDamage = (
  block: StandaloneStatBlockBase,
): boolean =>
  block.resistances?.kind === "choose_one_from" ||
  allProcedureEntries(block).every(
    (entry) =>
      entry.kind !== "executable" ||
      entry.procedure.kind !== "attack_roll" ||
      entry.procedure.onHit.every(
        ({ kind }) => kind !== "damage_of_chosen_resistance_type",
      ),
  );

export const StandaloneStatBlockSchema: Schema.Codec<
  StandaloneStatBlock,
  StandaloneStatBlockEncoded,
  never,
  never
> = StandaloneStatBlockBaseSchema.pipe(
  Schema.check(
    Schema.makeFilter(hasKnownResourceRefs, {
      message:
        "Every authored Stat Block procedure resource reference must resolve to a declared resource.",
    }),
    Schema.makeFilter(hasKnownThrownGear, {
      message:
        "Every weapon a Stat Block attack throws from its Gear must name one of its Gear entries.",
    }),
    Schema.makeFilter(hasHeadsForWhatCountsThem, {
      message:
        "A Stat Block whose Multiattack or Reactions count its heads must have a trait that gives it heads.",
    }),
    Schema.makeFilter(hasResistanceChoiceForChosenDamage, {
      message:
        "A Stat Block attack that deals damage of the chosen Resistance's type needs a Resistance choice.",
    }),
  ),
);
export const CreatureStatBlockOverridesSchema = Schema.Struct({
  creatureType: optionalExact(CreatureTypeSchema),
  speeds: optionalExact(nonEmpty(CreatureSpeedSchema)),
  resistances: optionalExact(CreatureResistanceListSchema),
  immunities: optionalExact(CreatureImmunityListSchema),
  traits: optionalExact(nonEmpty(CreatureTraitSchema)),
  actions: optionalExact(CreatureActionsSchema),
  bonusActions: optionalExact(CreatureActionsSchema),
});

export const CreatureModeSchema = Schema.Struct({
  label: surfaceProjection(Schema.String, "derived-label"),
  options: nonEmpty(
    Schema.Struct({
      id: surfaceProtocol(Schema.String, "optionId"),
      displayName: surfaceIdentity(Schema.String, "displayName"),
      overrides: CreatureStatBlockOverridesSchema,
    }),
  ),
});

export const CreatureControlSchema = Schema.Struct({
  initiative: Schema.Literals(["shared_with_caster", "own_roll"]),
  turnOrder: optionalExact(Schema.Literal("immediately_after_caster")),
  commandCost: Schema.Union([
    Schema.Struct({ kind: Schema.Literal("no_action_required") }),
    Schema.Struct({ kind: Schema.Literal("bonus_action") }),
    Schema.Struct({ kind: Schema.Literal("action") }),
  ]),
  commandRangeFeet: optionalExact(Schema.Finite),
  defaultBehavior: optionalExact(
    Schema.Literals(["dodge_and_avoid", "independent"]),
  ),
  telepathy: optionalExact(
    Schema.Struct({
      rangeFeet: Schema.Finite,
      sharedSenses: optionalExact(Schema.Literal("bonus_action")),
    }),
  ),
  oneAtATime: optionalExact(Schema.Literal(true)),
});

export const CreatureDismissalSchema = Schema.Struct({
  onZeroHp: optionalExact(Schema.Literal("disappears")),
  onSpawnedCreatureDamage: optionalExact(Schema.Literal("spell_ends")),
  onSpellEnd: Schema.Union([
    Schema.Literals(["disappears", "persists"]),
    Schema.Struct({
      kind: Schema.Literal("gradual_fade"),
      riderDismountGrace: DurationValueSchema,
    }),
  ]),
  caster0Hp: optionalExact(Schema.Literal("disappears")),
  casterDies: optionalExact(Schema.Literal("disappears")),
  manualDismiss: optionalExact(
    Schema.Literals(["magic_action", "bonus_action", "never"]),
  ),
  leavesBehind: optionalExact(Schema.Literals(["equipment", "nothing"])),
});

export const SpawnedCreatureMountSchema = Schema.Union([
  Schema.Struct({
    riderPermission: Schema.Literal("caster_or_chosen_creature"),
    hourlyTravelMiles: optionalExact(PositiveIntegerSchema),
    createdEquipment: optionalExact(
      Schema.Struct({
        items: nonEmpty(Schema.Literals(["saddle", "bit", "bridle"])),
        vanishesIfCarriedMoreThanFeetFromCreature: PositiveIntegerSchema,
      }),
    ),
  }),
  // SRD 5.2.1 "Controlling a Mount", while this creature rides it.
  Schema.Struct({ controlledWhileRiddenBy: Schema.Literal("caster") }),
]);

export const TemplatedCapacitySchema = Schema.Struct({
  kind: Schema.Literal("caster_ability_modifier"),
  ability: SpellcastingAbilityCheckAbilitySchema,
});

export const TemplatedSizeTierSchema = Schema.Struct({
  size: SizeSchema,
  weight: Schema.Finite,
  hp: StatBlockValueSchema,
  slamDamage: DiceAmountSchema,
});

export const TemplatedMultiSpawnMechanicsSchema =
  SpellMechanicsHeaderSchema.pipe(
    Schema.fieldsAssign(
      Schema.Struct({
        family: Schema.Literal("templated_multi_spawn"),
        capacity: TemplatedCapacitySchema,
        baseStatBlock: CreatureStatBlockSchema,
        sizeTiers: nonEmpty(TemplatedSizeTierSchema),
        control: CreatureControlSchema,
        revertOnZeroHp: Schema.Literal(true),
      }).fields,
    ),
  );

export const ReanimationTargetKindSchema = Schema.Literals([
  "corpse_or_bones_of_small_or_medium_humanoid",
  "corpse_of_small_or_medium_humanoid",
]);

export const ReanimationCreatureCount = PositiveIntegerSchema.pipe(
  Schema.brand("ReanimationCreatureCount"),
);
export type ReanimationCreatureCount = typeof ReanimationCreatureCount.Type;

/** What a reanimated creature is made from, of the remains the spell targets. */
export const ReanimatedRemainsSchema = Schema.Literals(["bones", "corpse"]);

export const ReanimationSlotOptionSchema = Schema.Struct({
  monsterId: surfaceStatBlockDependency(Schema.String, "monster-reference"),
  count: ReanimationCreatureCount,
  remains: ReanimatedRemainsSchema,
});

export const ReanimationSlotEntrySchema = Schema.Struct({
  slotLevel: SpellSlotLevelSchema,
  options: nonEmpty(ReanimationSlotOptionSchema),
});

export const ReanimationMenuSchema = nonEmpty(ReanimationSlotEntrySchema);

export const ReanimationReassertWindowSchema = Schema.Struct({
  hours: PositiveIntegerSchema,
  // The current cast's slot selects the sibling mechanics.menu row. At the
  // base slot only its count applies to reassertion; higher slots retain the
  // named creature/count alternatives (SRD spells.md:1540–1542).
  maxReassertPerCast: Schema.Union([
    PositiveIntegerSchema,
    Schema.Struct({ kind: Schema.Literal("creation_menu") }),
  ]),
});

export const ReanimatedCreatureMechanicsSchema =
  SpellMechanicsHeaderSchema.pipe(
    Schema.fieldsAssign(
      Schema.Struct({
        family: Schema.Literal("reanimated_creature"),
        targetKind: ReanimationTargetKindSchema,
        menu: ReanimationMenuSchema,
        control: CreatureControlSchema,
        reassertWindow: ReanimationReassertWindowSchema,
        nightOnly: optionalExact(Schema.Literal(true)),
      }).fields,
    ),
  );

export const SpawnedCreatureStatBlockSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("inline"),
    statBlock: CreatureStatBlockSchema,
  }),
  Schema.Struct({
    kind: Schema.Literal("catalog_ref"),
    monsterId: surfaceStatBlockDependency(Schema.String, "monster-reference"),
    displayName: surfaceIdentity(Schema.String, "displayName"),
    overrides: optionalExact(CreatureStatBlockOverridesSchema),
  }),
  Schema.Struct({
    kind: Schema.Literal("familiar_form_catalog"),
    normalForms: nonEmpty(
      Schema.Struct({
        formId: surfaceIdentity(
          Schema.Trimmed.check(Schema.isNonEmpty()),
          "reference",
        ),
        statBlockId: surfaceStatBlockDependency(
          Schema.Trimmed.check(Schema.isNonEmpty()),
          "stat-block-reference",
        ),
        displayName: surfaceIdentity(
          Schema.Trimmed.check(Schema.isNonEmpty()),
          "displayName",
        ),
      }),
    ),
    additionalNormalFormEligibility: Schema.Struct({
      kind: Schema.Literal("challengeRatingZeroBeast"),
    }),
  }),
]);

export const SpawnedCreaturePayloadSchema = Schema.Struct({
  creature: SpawnedCreatureStatBlockSchema,
  /** Without it, the caster needn't see the space that the creature appears in. */
  placement: optionalExact(VisibleUnoccupiedSpacePlacementSchema),
  mode: optionalExact(CreatureModeSchema),
  mount: optionalExact(SpawnedCreatureMountSchema),
  control: optionalExact(CreatureControlSchema),
  dismissal: CreatureDismissalSchema,
  companionLifecycle: optionalExact(
    Schema.Struct({
      kind: Schema.Literal("bound_companion"),
      touchSpellDelivery: Schema.Struct({
        spellRange: Schema.Literal("touch"),
        companionWithinFeetOfCaster: PositiveIntegerSchema,
        companionCost: Schema.Literal("reaction"),
        timing: Schema.Literal("when_caster_casts_spell"),
      }),
      temporaryDismissal: Schema.Struct({
        cost: Schema.Literal("magic_action"),
        destination: Schema.Literal("pocket_dimension"),
        recall: Schema.Struct({
          cost: Schema.Literal("magic_action"),
          placement: Schema.Struct({
            kind: Schema.Literal("unoccupied_space_within_feet_of_caster"),
            maxDistanceFeet: PositiveIntegerSchema,
          }),
        }),
      }),
      recast: Schema.Struct({
        existingCompanion: Schema.Literal("adopt_new_eligible_form"),
        zeroHitPointDisappearance: Schema.Literal("reappear"),
      }),
    }),
  ),
});

export const SpawnedCreatureMechanicsSchema = SpellMechanicsHeaderSchema.pipe(
  Schema.fieldsAssign(
    SpawnedCreaturePayloadSchema.pipe(
      Schema.fieldsAssign(
        Schema.Struct({
          family: Schema.Literal("spawned_creature"),
        }).fields,
      ),
    ).fields,
  ),
);

const ObjectRepairUtilityEffectSchema = Schema.Struct({
  kind: Schema.Literal("repair_object_break_or_tear"),
  maxDimensionFeet: Schema.Literal(1),
  leavesNoTrace: Schema.Literal(true),
  restoresMagic: Schema.Literal(false),
  duration: Schema.Literal("instantaneous"),
});

const MinorMagicEffectMenuSchema = Schema.Struct({
  sensory: Schema.Struct({
    kind: Schema.Literal("harmless_sensory_effect"),
    duration: Schema.Literal("instantaneous"),
  }),
  firePlay: Schema.Struct({
    kind: Schema.Literal("light_or_snuff_small_fire"),
    sources: Schema.Tuple([
      Schema.Literal("candle"),
      Schema.Literal("torch"),
      Schema.Literal("small_campfire"),
    ]),
    duration: Schema.Literal("instantaneous"),
  }),
  cleanOrSoil: Schema.Struct({
    kind: Schema.Literal("clean_or_soil_object"),
    maxVolumeCubicFeet: Schema.Literal(1),
    duration: Schema.Literal("instantaneous"),
  }),
  minorSensation: Schema.Struct({
    kind: Schema.Literal("alter_nonliving_material_sensation"),
    maxVolumeCubicFeet: Schema.Literal(1),
    sensations: Schema.Tuple([
      Schema.Literal("chill"),
      Schema.Literal("warm"),
      Schema.Literal("flavor"),
    ]),
    duration: Schema.Literal("spell_duration"),
  }),
  magicMark: Schema.Struct({
    kind: Schema.Literal("mark_object_or_surface"),
    marks: Schema.Tuple([
      Schema.Literal("color"),
      Schema.Literal("small_mark"),
      Schema.Literal("symbol"),
    ]),
    duration: Schema.Literal("spell_duration"),
  }),
  minorCreation: Schema.Struct({
    kind: Schema.Literal("create_hand_sized_trinket_or_illusion"),
    creations: Schema.Tuple([
      Schema.Literal("nonmagical_trinket"),
      Schema.Literal("illusory_image"),
    ]),
    canDealDamage: Schema.Literal(false),
    hasMonetaryWorth: Schema.Literal(false),
    duration: Schema.Literal("end_of_caster_next_turn"),
  }),
});

export const ObjectRepairMechanicsSchema = SpellMechanicsHeaderSchema.pipe(
  Schema.fieldsAssign(
    Schema.Struct({
      family: Schema.Literal("object_repair"),
      target: Schema.Struct({
        kind: Schema.Literal("object"),
        count: Schema.Literal(1),
      }),
      effect: ObjectRepairUtilityEffectSchema,
    }).fields,
  ),
);

export const MinorMagicEffectMenuMechanicsSchema =
  SpellMechanicsHeaderSchema.pipe(
    Schema.fieldsAssign(
      Schema.Struct({
        family: Schema.Literal("minor_magic_effect_menu"),
        effects: MinorMagicEffectMenuSchema,
        nonInstantaneousEffectLimit: Schema.Literal(3),
      }).fields,
    ),
  );

class SpellMechanicsSchemaMembers {
  readonly ongoingEffect: typeof OngoingEffectMechanicsSchema =
    OngoingEffectMechanicsSchema;
  readonly modalOngoingEffect: typeof ModalOngoingEffectMechanicsSchema =
    ModalOngoingEffectMechanicsSchema;
  readonly activation: typeof ActivationMechanicsSchema =
    ActivationMechanicsSchema;
  readonly modalActivation: typeof ModalActivationMechanicsSchema =
    ModalActivationMechanicsSchema;
  readonly triggeredReaction: typeof TriggeredReactionMechanicsSchema =
    TriggeredReactionMechanicsSchema;
  readonly passiveHitIntercept: typeof PassiveHitInterceptMechanicsSchema =
    PassiveHitInterceptMechanicsSchema;
  readonly anchoredTrigger: typeof AnchoredTriggerMechanicsSchema =
    AnchoredTriggerMechanicsSchema;
  readonly writtenIllusion: typeof WrittenIllusionMechanicsSchema =
    WrittenIllusionMechanicsSchema;
  readonly magicCircleWard: typeof MagicCircleWardMechanicsSchema =
    MagicCircleWardMechanicsSchema;
  readonly stoneMerge: typeof StoneMergeMechanicsSchema =
    StoneMergeMechanicsSchema;
  readonly glyphWarding: typeof GlyphWardingMechanicsSchema =
    GlyphWardingMechanicsSchema;
  readonly spawnedCreature: typeof SpawnedCreatureMechanicsSchema =
    SpawnedCreatureMechanicsSchema;
  readonly reanimatedCreature: typeof ReanimatedCreatureMechanicsSchema =
    ReanimatedCreatureMechanicsSchema;
  readonly templatedMultiSpawn: typeof TemplatedMultiSpawnMechanicsSchema =
    TemplatedMultiSpawnMechanicsSchema;
  readonly objectRepair: typeof ObjectRepairMechanicsSchema =
    ObjectRepairMechanicsSchema;
  readonly minorMagicEffectMenu: typeof MinorMagicEffectMenuMechanicsSchema =
    MinorMagicEffectMenuMechanicsSchema;
}

type SpellMechanicsMemberSchema =
  SpellMechanicsSchemaMembers[keyof SpellMechanicsSchemaMembers];

const spellMechanicsMemberSchemas = (): readonly [
  SpellMechanicsMemberSchema,
  ...SpellMechanicsMemberSchema[],
] => {
  const [first, ...remaining] = Object.values(
    new SpellMechanicsSchemaMembers(),
  );
  if (first === undefined) {
    throw new Error("SpellMechanicsSchemaMembers must remain non-empty");
  }
  return [first, ...remaining];
};

const spellMechanicsMembers = spellMechanicsMemberSchemas();

type SpellMechanics = SpellMechanicsFromMembers<typeof spellMechanicsMembers>;
type SpellMechanicsEncoded = SpellMechanicsEncodedFromMembers<
  typeof spellMechanicsMembers
>;

const spellMechanicsSchema = Schema.Union(
  spellMechanicsMembers,
) satisfies Schema.Codec<SpellMechanics, SpellMechanicsEncoded, never, never>;

export const SpellMechanicsSchema: Schema.Codec<
  SpellMechanics,
  SpellMechanicsEncoded,
  never,
  never
> = spellMechanicsSchema;

const SpellRecordIdSchema = surfaceIdentity(UnitId, "id");
const SpellRecordNameSchema = surfaceIdentity(Schema.String, "name");

type SpellRecordSchemaFields = {
  readonly id: typeof SpellRecordIdSchema;
  readonly name: typeof SpellRecordNameSchema;
  readonly provenance: typeof ProvenanceSchema;
  readonly kind: Schema.Literal<"spell">;
  readonly mechanics: typeof SpellMechanicsSchema;
};

export const SpellRecordSchema: Schema.Struct<SpellRecordSchemaFields> =
  Schema.Struct({
    id: SpellRecordIdSchema,
    name: SpellRecordNameSchema,
    provenance: ProvenanceSchema,
    kind: Schema.Literal("spell"),
    mechanics: SpellMechanicsSchema,
  });
// KERNEL-COVERAGE: runtime-owner BATTLE.EQUIPMENT.AMMUNITION_LIFECYCLE
