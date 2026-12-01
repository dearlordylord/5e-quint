import {
  CHARACTER_SHEET_REST_ACTIVITY_INTERRUPTION_VALUES,
  CharacterSheetIdSchema,
  RitualAttemptOrdinalSchema,
  FindFamiliarRitualProgressSchema,
  CharacterSheetRetainedCompanionId,
  FONT_OF_MAGIC_SPELL_SLOT_SOURCE_VALUES,
} from "@dnd/character-sheet-runtime";
import type { CharacterSheetId } from "@dnd/character-sheet-runtime";
import { CharacterBuildClassLevelGainSchema } from "@dnd/character-creation-runtime";
import {
  PositiveElapsedTimeTicksSchema,
  TIME_SPAN_UNITS,
} from "@dnd/shared/elapsed-time";
import { StatBlockId, UnitId } from "@dnd/shared/game-facts";
import { DAMAGE_TYPES, WeaponGripSchema } from "@dnd/shared/types";
import { DRUID_CIRCLE_LAND_CHOICES } from "@dnd/surface/surface/types";
import { Schema } from "effect";

const NonNegativeIntegerSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)),
);
const PositiveIntegerSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(1)),
);

const RestRecoveryArgsFields = {
  spendHitDice: Schema.optionalKey(
    Schema.NonEmptyArray(
      Schema.Struct({
        classUnitId: UnitId,
        roll: PositiveIntegerSchema,
      }),
    ),
  ),
  arcaneRecovery: Schema.optionalKey(
    Schema.Struct({
      refundSpellSlots: Schema.NonEmptyArray(
        Schema.Struct({
          spellLevel: Schema.Number.pipe(
            Schema.check(
              Schema.isInt(),
              Schema.isGreaterThanOrEqualTo(1),
              Schema.isLessThanOrEqualTo(9),
            ),
          ),
          count: PositiveIntegerSchema,
        }),
      ),
    }),
  ),
  sorcerousRestoration: Schema.optionalKey(
    Schema.Struct({
      recoverSorceryPoints: PositiveIntegerSchema,
    }),
  ),
} as const;

const LayOnHandsOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("applyLayOnHands"),
  targetCharacterId: CharacterSheetIdSchema,
  restoreHp: NonNegativeIntegerSchema,
  removePoisoned: Schema.Boolean,
});
const SpellRestBenefitRecipientArgsSchema = Schema.Struct({
  characterId: CharacterSheetIdSchema,
  eligibility: Schema.Struct({
    remainedWithinRangeForEntireCasting: Schema.Literal(true),
  }),
  healingRolls: Schema.Array(PositiveIntegerSchema),
  ...RestRecoveryArgsFields,
});
const SpellRestBenefitOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("applySpellRestBenefit"),
  spellId: UnitId,
  castLevel: PositiveIntegerSchema.pipe(
    Schema.check(Schema.isLessThanOrEqualTo(9)),
  ),
  spellSlotSource: Schema.optionalKey(
    Schema.Literals(FONT_OF_MAGIC_SPELL_SLOT_SOURCE_VALUES),
  ),
  recipients: Schema.NonEmptyArray(SpellRestBenefitRecipientArgsSchema),
});

const RetainedCompanionNormalFormSelectionArgsSchema = Schema.Struct({
  tag: Schema.Literal("normalNamedForm"),
  formId: UnitId,
});
const RetainedCompanionChallengeRatingZeroBeastSelectionArgsSchema =
  Schema.Struct({
    tag: Schema.Literal("challengeRatingZeroBeast"),
    statBlockId: StatBlockId,
  });
const RitualStartTableFacts = Schema.Struct({
  readingSpellbookForSource: UnitId,
  concentrationEstablished: Schema.Literal(true),
  verbalAndSomaticComponentsAvailable: Schema.Literal(true),
  burningIncenseValueGp: Schema.Number,
});
const ritualIntervalFields = {
  expected: FindFamiliarRitualProgressSchema,
  ticks: PositiveElapsedTimeTicksSchema,
  readingSpellbookForSource: UnitId,
  keptConcentration: Schema.Literal(true),
  tookRequiredMagicActions: Schema.Literal(true),
  suppliedVerbalAndSomaticComponents: Schema.Literal(true),
  burningIncenseValueGp: Schema.Number,
};
const FindFamiliarRitualArgsSchema = Schema.Struct({
  kind: Schema.Literal("findFamiliarRitual"),
  step: Schema.Union([
    Schema.Struct({
      kind: Schema.Literal("start"),
      expectedGeneration: RitualAttemptOrdinalSchema,
      effect: Schema.Struct({
        companionId: CharacterSheetRetainedCompanionId,
        selectedForm: Schema.Union([
          RetainedCompanionNormalFormSelectionArgsSchema,
          RetainedCompanionChallengeRatingZeroBeastSelectionArgsSchema,
        ]),
        creatureTypeOverrideChoiceId: Schema.optionalKey(
          Schema.Trimmed.check(Schema.isNonEmpty()),
        ),
      }),
      table: RitualStartTableFacts,
    }),
    Schema.Struct({
      kind: Schema.Literal("continuousCasting"),
      ...ritualIntervalFields,
    }),
    Schema.Struct({
      kind: Schema.Literal("completion"),
      ...ritualIntervalFields,
      tableConsumedBurningIncense: Schema.Literal(true),
      placement: Schema.optionalKey(
        Schema.Struct({
          unoccupied: Schema.Literal(true),
          feetFromCaster: Schema.Number.pipe(
            Schema.check(Schema.isGreaterThanOrEqualTo(0)),
          ),
        }),
      ),
    }),
    Schema.Struct({
      kind: Schema.Literal("interrupt"),
      expected: FindFamiliarRitualProgressSchema,
      cause: Schema.Literals([
        "concentrationBroken",
        "stoppedReadingSpellbook",
        "stoppedCasting",
      ]),
    }),
  ]),
});
const RetainedCompanionSpecialFormSelectionArgsSchema = Schema.Struct({
  tag: Schema.Literal("pactOfTheChainSpecialForm"),
  formId: Schema.Trimmed.check(Schema.isNonEmpty()),
});
const RetainedCompanionFormSelectionArgsSchema = Schema.Union([
  RetainedCompanionNormalFormSelectionArgsSchema,
  RetainedCompanionChallengeRatingZeroBeastSelectionArgsSchema,
  RetainedCompanionSpecialFormSelectionArgsSchema,
]);
const RetainedCompanionSourceArgsSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("spellSlotSpellCast"),
    spellId: UnitId,
    spellLevel: Schema.Number.pipe(
      Schema.check(
        Schema.isInt(),
        Schema.isGreaterThanOrEqualTo(1),
        Schema.isLessThanOrEqualTo(9),
      ),
    ),
  }),
  Schema.Struct({
    tag: Schema.Literal("bookOfShadowsRitualSpell"),
    spellId: UnitId,
    spellcastingSourceUnitId: UnitId,
    tableCompletedRitual: Schema.Struct({
      readOnPersonBook: Schema.Literal(true),
      completedRequiredCastingTimeAndMagicActions: Schema.Literal(true),
      maintainedConcentration: Schema.Literal(true),
      suppliedComponentsAndConsumedRequiredMaterial: Schema.Literal(true),
      fulfilledEffectPlacement: Schema.Literal(true),
    }),
  }),
  Schema.Struct({
    tag: Schema.Literal("invocationSpellAccess"),
    spellId: UnitId,
  }),
  Schema.Struct({
    tag: Schema.Literal("classFeatureSpellCast"),
    featureUnitId: UnitId,
    spend: Schema.Union([
      Schema.Struct({
        tag: Schema.Literal("spellSlot"),
        spellLevel: Schema.Number.pipe(
          Schema.check(
            Schema.isInt(),
            Schema.isGreaterThanOrEqualTo(1),
            Schema.isLessThanOrEqualTo(9),
          ),
        ),
      }),
      Schema.Struct({
        tag: Schema.Literal("useCountResource"),
        resourceUnitId: UnitId,
      }),
    ]),
  }),
]);
const RetainOneAtATimeCompanionOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("retainOneAtATimeCompanion"),
  companionId: CharacterSheetRetainedCompanionId,
  source: RetainedCompanionSourceArgsSchema,
  selectedForm: RetainedCompanionFormSelectionArgsSchema,
  creatureTypeOverrideChoiceId: Schema.optionalKey(
    Schema.Trimmed.check(Schema.isNonEmpty()),
  ),
});
const AdvanceClassLevelOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("advanceClassLevel"),
  levelGain: CharacterBuildClassLevelGainSchema,
});
const ReplaceDruidWildShapeKnownFormOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("replaceDruidWildShapeKnownForm"),
  replacement: Schema.Struct({
    replaceStatBlockId: StatBlockId,
    selectedStatBlockId: StatBlockId,
  }),
});

const EquipmentItemReferenceSchema = Schema.Trimmed.check(Schema.isNonEmpty());
const EquipmentLoadoutPatchSchema = Schema.Struct({
  armor: Schema.optionalKey(Schema.NullOr(EquipmentItemReferenceSchema)),
  shield: Schema.optionalKey(Schema.NullOr(EquipmentItemReferenceSchema)),
  weapon: Schema.optionalKey(
    Schema.NullOr(
      Schema.Struct({
        itemId: EquipmentItemReferenceSchema,
        grip: WeaponGripSchema,
      }),
    ),
  ),
  offHandWeapon: Schema.optionalKey(
    Schema.NullOr(
      Schema.Struct({
        itemId: EquipmentItemReferenceSchema,
      }),
    ),
  ),
});
const SetEquipmentLoadoutOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("setEquipmentLoadout"),
  loadout: EquipmentLoadoutPatchSchema,
});

const LongRestTimingArgsSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("noPriorLongRest"),
  }),
  Schema.Struct({
    tag: Schema.Literal("elapsedSinceLastLongRest"),
    elapsedTicks: NonNegativeIntegerSchema,
  }),
]);

const ShortRestInterruptionArgsSchema = Schema.Literals([
  ...CHARACTER_SHEET_REST_ACTIVITY_INTERRUPTION_VALUES,
]);
const LongRestInterruptionArgsSchema = Schema.Union([
  ShortRestInterruptionArgsSchema,
  Schema.Struct({
    tag: Schema.Literal("physicalExertion"),
    durationTicks: NonNegativeIntegerSchema,
  }),
]);

const WeaponMasteryReselectionArgsSchema = Schema.Struct({
  featureUnitId: UnitId,
  selectedWeaponUnitIds: Schema.NonEmptyArray(UnitId),
});

const CalendarTimeDurationArgsSchema = Schema.Struct({
  kind: Schema.Literal("timeSpan"),
  unit: Schema.Literals(TIME_SPAN_UNITS),
  amount: PositiveIntegerSchema,
});

const StableRecoveryFillArgsSchema = Schema.Struct({
  kind: Schema.Literal("rolledDice"),
  holeId: Schema.String,
  value: Schema.NonEmptyArray(
    Schema.Struct({
      results: Schema.Array(PositiveIntegerSchema),
    }),
  ),
});

const CompleteShortRestOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("completeShortRest"),
  preparedSpellReplacement: Schema.optionalKey(
    Schema.Struct({
      spellcastingSourceUnitId: UnitId,
      removedSpellUnitId: UnitId,
      addedSpellUnitId: UnitId,
    }),
  ),
  restedTicks: NonNegativeIntegerSchema,
  fiendishResilienceDamageType: Schema.optionalKey(
    Schema.Literals(DAMAGE_TYPES),
  ),
  ...RestRecoveryArgsFields,
});
const InterruptShortRestOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("interruptShortRest"),
  interruption: ShortRestInterruptionArgsSchema,
});
const LongRestCompletionChoiceFields = {
  weaponMasteryReselections: Schema.optionalKey(
    Schema.NonEmptyArray(WeaponMasteryReselectionArgsSchema),
  ),
  druidWildShapeKnownFormReplacement: Schema.optionalKey(
    Schema.Struct({
      replaceStatBlockId: StatBlockId,
      selectedStatBlockId: StatBlockId,
    }),
  ),
  druidCircleLandChoice: Schema.optionalKey(
    Schema.Literals(DRUID_CIRCLE_LAND_CHOICES),
  ),
  fiendishResilienceDamageType: Schema.optionalKey(
    Schema.Literals(DAMAGE_TYPES),
  ),
} as const;
const LongRestCompletionArgsFields = {
  restedTicks: NonNegativeIntegerSchema,
  ...LongRestCompletionChoiceFields,
} as const;
const LongRestResumptionCompletionArgsFields = {
  cumulativeRestedTicks: NonNegativeIntegerSchema,
  ...LongRestCompletionChoiceFields,
} as const;
const CompleteLongRestOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("completeLongRest"),
  timing: LongRestTimingArgsSchema,
  ...LongRestCompletionArgsFields,
});
const LongRestInterruptionSegmentArgsSchema = Schema.Struct({
  cumulativeRestedTicks: NonNegativeIntegerSchema,
  interruption: LongRestInterruptionArgsSchema,
  ...RestRecoveryArgsFields,
});
const InterruptLongRestOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("interruptLongRest"),
  timing: LongRestTimingArgsSchema,
  interruptionSegments: Schema.NonEmptyArray(
    LongRestInterruptionSegmentArgsSchema,
  ),
  completion: Schema.Struct(LongRestResumptionCompletionArgsFields),
});
const PassCalendarTimeOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("passCalendarTime"),
  duration: CalendarTimeDurationArgsSchema,
  fills: Schema.Array(StableRecoveryFillArgsSchema),
});
const SpellSlotLevelSchema = PositiveIntegerSchema.pipe(
  Schema.check(Schema.isLessThanOrEqualTo(9)),
);
const SpendSpellAccessFreeCastOperationArgsSchema = Schema.Struct({
  kind: Schema.Literal("spendSpellAccessFreeCast"),
  sourceUnitId: UnitId,
  spellId: UnitId,
});
const UseMonkUncannyMetabolismWhenRollingInitiativeOperationArgsSchema =
  Schema.Struct({
    kind: Schema.Literal("useMonkUncannyMetabolismWhenRollingInitiative"),
    martialArtsRoll: PositiveIntegerSchema,
  });
const ConvertFontOfMagicSpellSlotToSorceryPointsOperationArgsSchema =
  Schema.Struct({
    kind: Schema.Literal("convertFontOfMagicSpellSlotToSorceryPoints"),
    spellLevel: SpellSlotLevelSchema,
    spellSlotSource: Schema.optionalKey(
      Schema.Literals(FONT_OF_MAGIC_SPELL_SLOT_SOURCE_VALUES),
    ),
  });
const ConvertFontOfMagicSorceryPointsToSpellSlotOperationArgsSchema =
  Schema.Struct({
    kind: Schema.Literal("convertFontOfMagicSorceryPointsToSpellSlot"),
    spellLevel: SpellSlotLevelSchema,
  });
export const CHARACTER_SESSION_OPERATION_SCHEMAS = {
  findFamiliarRitual: FindFamiliarRitualArgsSchema,
  retainOneAtATimeCompanion: RetainOneAtATimeCompanionOperationArgsSchema,
  applyLayOnHands: LayOnHandsOperationArgsSchema,
  applySpellRestBenefit: SpellRestBenefitOperationArgsSchema,
  advanceClassLevel: AdvanceClassLevelOperationArgsSchema,
  replaceDruidWildShapeKnownForm:
    ReplaceDruidWildShapeKnownFormOperationArgsSchema,
  setEquipmentLoadout: SetEquipmentLoadoutOperationArgsSchema,
  completeShortRest: CompleteShortRestOperationArgsSchema,
  interruptShortRest: InterruptShortRestOperationArgsSchema,
  completeLongRest: CompleteLongRestOperationArgsSchema,
  interruptLongRest: InterruptLongRestOperationArgsSchema,
  passCalendarTime: PassCalendarTimeOperationArgsSchema,
  spendSpellAccessFreeCast: SpendSpellAccessFreeCastOperationArgsSchema,
  useMonkUncannyMetabolismWhenRollingInitiative:
    UseMonkUncannyMetabolismWhenRollingInitiativeOperationArgsSchema,
  convertFontOfMagicSpellSlotToSorceryPoints:
    ConvertFontOfMagicSpellSlotToSorceryPointsOperationArgsSchema,
  convertFontOfMagicSorceryPointsToSpellSlot:
    ConvertFontOfMagicSorceryPointsToSpellSlotOperationArgsSchema,
} as const;
const CharacterSessionOperationArgsSchema = Schema.Union(
  Object.values(CHARACTER_SESSION_OPERATION_SCHEMAS),
);
export const ApplyCharacterSessionOperationArgsSchema = Schema.Struct({
  characterId: CharacterSheetIdSchema.annotate({
    description:
      "Character Session id from finalize_character or list_characters in this Play Session. The character must be available outside Battle; for healing operations this is the source character.",
  }),
  operation: CharacterSessionOperationArgsSchema.annotate({
    description:
      "Choose exactly one kind and provide that variant's fields. Use setEquipmentLoadout for equipment, advanceClassLevel for advancement, findFamiliarRitual for Wizard spellbook casting, the form or companion kinds for other retained selections, healing or rest kinds for recovery, passCalendarTime for elapsed-time recovery, and resource kinds to spend or convert uses. For an interrupted Long Rest, submit every interruption segment and the final completion together with strictly increasing cumulativeRestedTicks; no intermediate rest is retained. All referenced characters must belong to this Play Session and be available outside Battle.",
  }),
});

type ApplyCharacterSessionOperationArgs = Schema.Schema.Type<
  typeof ApplyCharacterSessionOperationArgsSchema
>;
type CharacterSessionOperationArgs =
  ApplyCharacterSessionOperationArgs["operation"];

export type ApplyCharacterSessionOperationToolInput = {
  readonly characterId: CharacterSheetId;
  readonly operation: CharacterSessionOperationArgs;
};
