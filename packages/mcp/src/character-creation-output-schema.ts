import { JsonSerializableObjectSchema as JsonObjectSchema } from "./tool-content.ts";
import { CharacterClassLevelSchema, UnitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import { McpSessionSummarySchema } from "./session-snapshot-output.ts";
import { CreationInputGuidanceSchema } from "./creation-input-guidance-schema.ts";
import { FinalizationInputGuidanceSchema } from "./character-finalization-input-guidance.ts";
import {
  ABILITY_SCORE_GENERATION_DRAFT_PATH,
  CHARACTER_DRAFT_CHOICE_PATHS,
  CREATION_BATCH_ISSUE_CODES,
  CREATION_FILL_ISSUE_CODES,
  CreationFinalizationIssueSchema,
  CreationProgressionClassFactSchema,
  INITIAL_PROGRESSION_DRAFT_PATH,
  LOADOUT_SLOTS,
  ProgressionCapabilitiesSchema,
  SUPPORTED_ABILITY_SCORE_METHODS,
  UNIT_CHOICE_KEYS,
} from "@dnd/character-creation-runtime";

import {
  NonNegativeIntegerSchema,
  PositiveIntegerSchema,
} from "./integer-schemas.ts";

const DraftChoiceCreationHoleSourceSchema = Schema.Struct({
  tag: Schema.Literal("draft"),
  path: Schema.Literals(CHARACTER_DRAFT_CHOICE_PATHS),
});
const AbilityScoresCreationHoleSourceSchema = Schema.Struct({
  tag: Schema.Literal("draft"),
  path: Schema.Literal(ABILITY_SCORE_GENERATION_DRAFT_PATH),
});
const UnitChoiceCreationHoleSourceSchema = Schema.Struct({
  tag: Schema.Literal("unitChoice"),
  unitId: UnitId,
  grantLevel: Schema.optionalKey(CharacterClassLevelSchema),
  choiceKey: Schema.Literals(UNIT_CHOICE_KEYS),
});
const LoadoutCreationHoleSourceSchema = Schema.Struct({
  tag: Schema.Literal("loadout"),
  equipmentUnitId: UnitId,
  slot: Schema.Literals(LOADOUT_SLOTS),
});
const ChoiceCreationHoleSourceSchema = Schema.Union([
  DraftChoiceCreationHoleSourceSchema,
  UnitChoiceCreationHoleSourceSchema,
  LoadoutCreationHoleSourceSchema,
]);
const CreationChoiceOptionSchema = Schema.Struct({
  optionId: Schema.String,
  label: Schema.String,
  unitRef: Schema.optionalKey(Schema.Struct({ unitId: UnitId })),
});
const ChoiceCardinalitySchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("exactly"),
    count: PositiveIntegerSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("between"),
    min: NonNegativeIntegerSchema,
    max: PositiveIntegerSchema,
  }),
]);
const CreationHoleSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("choice"),
    holeId: Schema.String,
    source: ChoiceCreationHoleSourceSchema,
    cardinality: ChoiceCardinalitySchema,
    options: Schema.Array(CreationChoiceOptionSchema),
    addedSpellListOptions: Schema.optionalKey(
      Schema.Struct({
        max: NonNegativeIntegerSchema,
        optionIds: Schema.Array(Schema.String),
      }),
    ),
  }),
  Schema.Struct({
    kind: Schema.Literal("abilityScores"),
    holeId: Schema.String,
    source: AbilityScoresCreationHoleSourceSchema,
    methods: Schema.Array(Schema.Literals(SUPPORTED_ABILITY_SCORE_METHODS)),
  }),
  Schema.Struct({
    kind: Schema.Literal("progression"),
    holeId: Schema.String,
    source: Schema.Struct({
      tag: Schema.Literal("draft"),
      path: Schema.Literal(INITIAL_PROGRESSION_DRAFT_PATH),
    }),
    capabilities: ProgressionCapabilitiesSchema,
    classes: Schema.Array(
      Schema.Struct({
        ...CreationProgressionClassFactSchema.fields,
        label: Schema.String,
      }),
    ),
  }),
]);
export const CreationFinalizationSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("ready"),
    build: JsonObjectSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("incomplete"),
    holes: Schema.NonEmptyArray(CreationHoleSchema),
  }),
  Schema.Struct({
    tag: Schema.Literal("invalid"),
    issues: Schema.NonEmptyArray(CreationFinalizationIssueSchema),
  }),
]);

const CreationFillResultSchema = Schema.Union([
  Schema.Struct({
    tag: Schema.Literal("accepted"),
    draft: JsonObjectSchema,
    holes: Schema.Array(CreationHoleSchema),
    finalization: CreationFinalizationSchema,
  }),
  Schema.Struct({
    tag: Schema.Literal("rejected"),
    draft: JsonObjectSchema,
    holes: Schema.Array(CreationHoleSchema),
    issues: Schema.NonEmptyArray(
      Schema.Union([
        Schema.Struct({
          tag: Schema.Literal("illegalFill"),
          holeId: Schema.String,
          fillIndex: NonNegativeIntegerSchema,
          code: Schema.Literals(CREATION_FILL_ISSUE_CODES),
          message: Schema.String,
        }),
        Schema.Struct({
          tag: Schema.Literal("illegalBatch"),
          code: Schema.Literals(CREATION_BATCH_ISSUE_CODES),
          message: Schema.String,
        }),
      ]),
    ),
    finalization: CreationFinalizationSchema,
  }),
]);

export const CreationDraftOutputSchema = Schema.Struct({
  creationInputs: Schema.Array(CreationInputGuidanceSchema),
  finalizationInput: FinalizationInputGuidanceSchema,
  draft: JsonObjectSchema,
  holes: Schema.Array(CreationHoleSchema),
  finalization: CreationFinalizationSchema,
  session: McpSessionSummarySchema,
});
export const FillCreationHolesOutputSchema = Schema.Struct({
  creationInputs: Schema.Array(CreationInputGuidanceSchema),
  finalizationInput: FinalizationInputGuidanceSchema,
  result: CreationFillResultSchema,
  storedDraft: JsonObjectSchema,
  session: McpSessionSummarySchema,
});
export const FinalizeCharacterOutputSchema = Schema.Struct({
  creationInputs: Schema.Array(CreationInputGuidanceSchema),
  draftId: Schema.String,
  finalization: CreationFinalizationSchema,
  build: Schema.Union([JsonObjectSchema, Schema.Null]),
  session: McpSessionSummarySchema,
});
