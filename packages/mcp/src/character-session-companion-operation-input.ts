import {
  CharacterSheetRetainedCompanionId,
  FindFamiliarRitualProgressSchema,
  RitualAttemptOrdinalSchema,
} from "@dnd/character-sheet-runtime";
import { PositiveElapsedTimeTicksSchema } from "@dnd/shared/elapsed-time";
import { StatBlockId, UnitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";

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
export const FindFamiliarRitualArgsSchema = Schema.Struct({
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
export const RetainedCompanionFormSelectionArgsSchema = Schema.Union([
  RetainedCompanionNormalFormSelectionArgsSchema,
  RetainedCompanionChallengeRatingZeroBeastSelectionArgsSchema,
  RetainedCompanionSpecialFormSelectionArgsSchema,
]);
