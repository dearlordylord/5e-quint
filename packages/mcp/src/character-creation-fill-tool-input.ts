// KERNEL-COVERAGE: boundary-owner CREATION.PROTOCOL.MALFORMED_FILL_REJECTION
import {
  SUPPORTED_ABILITY_SCORE_METHODS,
  abilityScoreAssignment,
  characterDraftId,
  CreationClassPathSchema,
  RolledCreationClassLevelSchema,
  creationChoiceOptionId,
  draftRevision,
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
  GIANT_ANCESTRY_CHOICE_KEY,
  SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
  parseCreationHoleId,
  type CharacterDraftId,
  type CreationFill,
  type CreationHole,
  choiceCardinalityBounds,
  type DraftRevision,
  type ProgressionCreationFill,
} from "@dnd/character-creation-runtime";
import { CHARACTER_CLASS_LEVELS } from "@dnd/shared/game-facts";
import { traverseValidation } from "@dnd/shared/validation";
import { Match, Result, Schema } from "effect";

import { METAMAGIC_IN_BATTLE_INSTRUCTION } from "./metamagic-in-battle-instruction.ts";
import { errorContent, jsonContentPayload } from "./tool-content.ts";
import {
  decodeToolArgs,
  mcpObjectJsonSchema,
  type ToolError,
  type ToolInputResult,
} from "./schema-codec.ts";

const NonNegativeIntegerSchema = Schema.Number.pipe(
  Schema.check(Schema.isInt(), Schema.isGreaterThanOrEqualTo(0)),
);
const ChoiceCreationFillArgsSchema = Schema.Struct({
  kind: Schema.Literal("choice"),
  holeId: Schema.String.pipe(
    Schema.annotate({
      description: "Choice creation hole id from holes[].holeId.",
    }),
  ),
  optionIds: Schema.Array(Schema.String).pipe(
    Schema.annotate({
      description:
        "Choice option ids from the matching holes[].options[].optionId.",
    }),
  ),
});

const AbilityScoreAssignmentArgsSchema = Schema.Struct({
  str: Schema.Number.pipe(
    Schema.check(
      Schema.isInt(),
      Schema.isGreaterThanOrEqualTo(1),
      Schema.isLessThanOrEqualTo(30),
    ),
  ),
  dex: Schema.Number.pipe(
    Schema.check(
      Schema.isInt(),
      Schema.isGreaterThanOrEqualTo(1),
      Schema.isLessThanOrEqualTo(30),
    ),
  ),
  con: Schema.Number.pipe(
    Schema.check(
      Schema.isInt(),
      Schema.isGreaterThanOrEqualTo(1),
      Schema.isLessThanOrEqualTo(30),
    ),
  ),
  int: Schema.Number.pipe(
    Schema.check(
      Schema.isInt(),
      Schema.isGreaterThanOrEqualTo(1),
      Schema.isLessThanOrEqualTo(30),
    ),
  ),
  wis: Schema.Number.pipe(
    Schema.check(
      Schema.isInt(),
      Schema.isGreaterThanOrEqualTo(1),
      Schema.isLessThanOrEqualTo(30),
    ),
  ),
  cha: Schema.Number.pipe(
    Schema.check(
      Schema.isInt(),
      Schema.isGreaterThanOrEqualTo(1),
      Schema.isLessThanOrEqualTo(30),
    ),
  ),
});

const AbilityScoreCreationFillArgsSchema = Schema.Struct({
  kind: Schema.Literal("abilityScores"),
  holeId: Schema.String.pipe(
    Schema.annotate({
      description: "Ability-score creation hole id from holes[].holeId.",
    }),
  ),
  method: Schema.Literals(SUPPORTED_ABILITY_SCORE_METHODS),
  value: AbilityScoreAssignmentArgsSchema,
});

const progressionClassPathDescription =
  "One entry per character level, in level order. Level 1 is a class Unit id; for later levels, use a class Unit id for fixed HP or a rolled HP entry. Mix classes freely, each up to its throughClassLevel in the hole's capabilities, and at most 20 levels in all. A rolled result is at most the class's hitPointDie.";
const ProgressionCreationFillArgsSchema = Schema.Struct({
  kind: Schema.Literal("progression"),
  holeId: Schema.String.pipe(
    Schema.annotate({
      description: "Progression creation hole id from holes[].holeId.",
    }),
  ),
  classPath: CreationClassPathSchema.pipe(
    Schema.annotate({ description: progressionClassPathDescription }),
  ),
});

const CreationFillArgsSchema = Schema.Union([
  ChoiceCreationFillArgsSchema,
  AbilityScoreCreationFillArgsSchema,
  ProgressionCreationFillArgsSchema,
]);

export const FillCreationHolesArgsSchema = Schema.Struct({
  draftId: Schema.String.pipe(
    Schema.annotate({
      description: "Character Draft id returned by create_character_draft.",
    }),
  ),
  expectedRevision: NonNegativeIntegerSchema.pipe(
    Schema.annotate({
      description:
        "Current draft revision from draft.revision or storedDraft.revision.",
    }),
  ),
  fills: Schema.Array(CreationFillArgsSchema).pipe(
    Schema.annotate({
      description:
        "Current creation-hole fills from creationInputs[].fillSchema in discovery or the prior response.",
    }),
  ),
});

const submitInstructions =
  "Submit this fill through apply_character_creation_choices.fills using the current draft revision as expectedRevision.";
const eldritchInvocationInstructions =
  "An option that names a cantrip can be combined with the same invocation for another cantrip. Lessons of the First Ones (Warlock level 2+) isn't offered, because the effect of its Origin feat isn't supported.";
const giantAncestryInstructions =
  "A Battle runs these benefits and counts their uses: Cloud's Jaunt as a Bonus Action teleport of up to 30 feet to an unoccupied space the character can see, and the Character Sheet can also spend a use of it outside a Battle; Fire's Burn and Frost's Chill with the damage of the character's hit on a creature with an attack roll; Hill's Tumble once that hit deals damage; Stone's Endurance as a Reaction once the rolled damage of a weapon or stat block attack that hits the character is known; Storm's Thunder as a Reaction when a creature within 60 feet damages the character with an attack, or with a spell as it is cast, and the Battle offers it. Tell the player before the choice that no Battle runs any benefit on a hit with a spell attack or on an object, nor Stone's Endurance on other damage (a character's spell attack included), nor Storm's Thunder on damage for which the Battle offers no Reaction, such as an area that stays or damage at the start or end of a turn: the table applies those and counts their uses.";

export function creationInputGuidance(holes: readonly CreationHole[]) {
  return holes.map((hole) => {
    const fillSchema = Match.value(hole).pipe(
      Match.when({ kind: "choice" }, (choice) => {
        const bounds = choiceCardinalityBounds(choice.cardinality);
        return mcpObjectJsonSchema(
          Schema.Struct({
            ...ChoiceCreationFillArgsSchema.fields,
            holeId: Schema.Literal(choice.holeId),
            optionIds: Schema.Array(
              Schema.Literals(choice.options.map((option) => option.optionId)),
            ).check(
              Schema.isMinLength(bounds.min),
              Schema.isMaxLength(bounds.max),
              Schema.isUnique(),
            ),
          }),
        );
      }),
      Match.when({ kind: "abilityScores" }, (abilityScores) =>
        mcpObjectJsonSchema(
          Schema.Struct({
            ...AbilityScoreCreationFillArgsSchema.fields,
            holeId: Schema.Literal(abilityScores.holeId),
            method: Schema.Literals(abilityScores.methods),
          }),
        ),
      ),
      Match.when({ kind: "progression" }, (progression) => {
        const maximumLevel = Math.min(
          CHARACTER_CLASS_LEVELS.length,
          progression.capabilities.classLevelFrontiers.reduce(
            (total, { throughClassLevel }) => total + throughClassLevel,
            0,
          ),
        );
        const classIds = Schema.Literals(
          progression.classes.map(({ classUnitId }) => classUnitId),
        );
        return mcpObjectJsonSchema(
          Schema.Struct({
            ...ProgressionCreationFillArgsSchema.fields,
            holeId: Schema.Literal(progression.holeId),
            classPath: Schema.TupleWithRest(Schema.Tuple([classIds]), [
              Schema.Union([
                classIds,
                RolledCreationClassLevelSchema.mapFields((fields) => ({
                  ...fields,
                  classUnitId: classIds,
                })),
              ]),
            ]).pipe(
              Schema.check(Schema.isMaxLength(maximumLevel)),
              Schema.annotate({ description: progressionClassPathDescription }),
            ),
          }),
        );
      }),
      Match.exhaustive,
    );
    return {
      holeId: hole.holeId,
      fillSchema,
      instructions: [
        submitInstructions,
        ...choiceInstructions(hole),
        ...addedSpellListInstructions(hole),
      ].join(" "),
    };
  });
}

function addedSpellListInstructions(hole: CreationHole): readonly string[] {
  if (hole.kind !== "choice" || hole.addedSpellListOptions === undefined)
    return [];
  const { max } = hole.addedSpellListOptions;
  return [
    `At most ${max} of the chosen spells may come from other classes' spell lists. The hole's addedSpellListOptions.optionIds names those spells; every other option is on the class's own list.`,
  ];
}

/** What a host has to know about some choices beside their options. */
const CHOICE_INSTRUCTIONS: ReadonlyMap<string, string> = new Map([
  [ELDRITCH_INVOCATIONS_CHOICE_KEY, eldritchInvocationInstructions],
  [GIANT_ANCESTRY_CHOICE_KEY, giantAncestryInstructions],
  [SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY, METAMAGIC_IN_BATTLE_INSTRUCTION],
]);

function choiceInstructions({ source }: CreationHole): readonly string[] {
  if (source.tag !== "unitChoice") return [];
  const instructions = CHOICE_INSTRUCTIONS.get(source.choiceKey);
  return instructions === undefined ? [] : [instructions];
}

type FillCreationHolesArgs = Schema.Schema.Type<
  typeof FillCreationHolesArgsSchema
>;
type CreationFillArgs = FillCreationHolesArgs["fills"][number];

export type FillCreationHolesToolInput = {
  readonly draftId: CharacterDraftId;
  readonly expectedRevision: DraftRevision;
  readonly fills: readonly CreationFill[];
};

export function decodeFillCreationHolesArgs(
  args: unknown,
  toolName: string,
): ToolInputResult<FillCreationHolesToolInput> {
  const record = decodeToolArgs(FillCreationHolesArgsSchema, args, toolName);
  if (Result.isFailure(record)) return Result.fail(record.failure);
  const fills = traverseValidation(record.success.fills, (value, index) =>
    decodeCreationFill(value, index, toolName),
  );
  if (Result.isFailure(fills)) {
    return Result.fail(invalidFillsContent(toolName, fills.failure));
  }

  return Result.succeed({
    draftId: characterDraftId(record.success.draftId),
    expectedRevision: draftRevision(record.success.expectedRevision),
    fills: fills.success,
  });
}

function decodeCreationFill(
  value: CreationFillArgs,
  index: number,
  toolName: string,
): ToolInputResult<CreationFill> {
  const holeId = decodeCreationHoleId(value.holeId, index, toolName);
  if (Result.isFailure(holeId)) return Result.fail(holeId.failure);
  return Match.value(value).pipe(
    Match.when({ kind: "choice" }, (choice) =>
      Result.succeed({
        kind: "choice",
        holeId: holeId.success,
        optionIds: choice.optionIds.map(creationChoiceOptionId),
      } satisfies Extract<CreationFill, { readonly kind: "choice" }>),
    ),
    Match.when({ kind: "abilityScores" }, (abilityScores) =>
      decodeAbilityScoreFill(abilityScores, holeId.success, index, toolName),
    ),
    Match.when({ kind: "progression" }, (progression) =>
      Result.succeed({
        kind: "progression",
        holeId: holeId.success,
        classPath: progression.classPath,
      } satisfies ProgressionCreationFill),
    ),
    Match.exhaustive,
  );
}

function decodeAbilityScoreFill(
  value: Extract<CreationFillArgs, { readonly kind: "abilityScores" }>,
  holeId: CreationFill["holeId"],
  index: number,
  toolName: string,
): ToolInputResult<Extract<CreationFill, { readonly kind: "abilityScores" }>> {
  const scores = Result.mapError(abilityScoreAssignment(value.value), () =>
    invalidFieldContent(
      toolName,
      `fills[${index}].value`,
      "ability score assignment",
    ),
  );
  return Result.map(scores, (decodedScores) => ({
    kind: "abilityScores",
    holeId,
    method: value.method,
    value: decodedScores,
  }));
}

function decodeCreationHoleId(
  holeIdText: string,
  index: number,
  toolName: string,
): ToolInputResult<CreationFill["holeId"]> {
  const holeId = parseCreationHoleId(holeIdText);
  if (holeId == null) {
    return Result.fail(
      invalidFieldContent(
        toolName,
        `fills[${index}].holeId`,
        "creation hole id",
      ),
    );
  }
  return Result.succeed(holeId);
}

function invalidFieldContent(
  toolName: string,
  field: string,
  expected: string,
) {
  return errorContent(`Invalid ${toolName} input`, {
    code: "INVALID_FIELD",
    field,
    expected,
  });
}

function invalidFillsContent(toolName: string, issues: readonly ToolError[]) {
  return errorContent(`Invalid ${toolName} input`, {
    code: "INVALID_FILLS",
    issues: issues.map(jsonContentPayload),
  });
}
