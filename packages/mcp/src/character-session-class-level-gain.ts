import {
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  resolveCharacterClassLevelGain,
  type CharacterBuildAdvancementIssue,
  type CharacterBuildClassLevelGain,
  type CharacterBuildClassLevelGainSchemaInput,
  type ClassLevelOpenChoices,
} from "@dnd/character-creation-runtime";
import type { CharacterSheetIssue } from "@dnd/character-sheet-runtime";
import { Match, Result } from "effect";
import type { McpPlaySessionRoot } from "./composition-root.ts";

export function characterBuildClassLevelGainFromTool(
  root: McpPlaySessionRoot,
  input: { readonly levelGain: CharacterBuildClassLevelGainSchemaInput },
): Result.Result<CharacterBuildClassLevelGain, string> {
  return Result.mapError(
    resolveCharacterClassLevelGain({
      unitLibrary: root.unitLibrary,
      gain: input.levelGain,
    }),
    (issue) =>
      "message" in issue
        ? issue.message
        : Match.value(issue).pipe(
            Match.when(
              { code: "unknownUnitId" },
              ({ unitId }) => `Unknown Unit id ${unitId}.`,
            ),
            Match.when(
              { code: "nonClassUnit" },
              ({ unitId, unitKind }) =>
                `${unitId} is a ${unitKind} Unit, not a class Unit.`,
            ),
            Match.exhaustive,
          ),
  );
}

export function runtimeIssueMessage(issue: {
  readonly message: string;
}): string {
  return issue.message;
}

/**
 * The choices that a refused level gain still asks for. Each gives the start of
 * the gainedChoices entry that answers it, and the options to finish it with.
 */
export function openClassLevelChoices(
  issue: CharacterBuildAdvancementIssue | CharacterSheetIssue,
) {
  if (!("openChoices" in issue) || issue.openChoices === undefined)
    return undefined;
  const { classLevel, holes } = issue.openChoices;
  return holes.flatMap(({ source, cardinality, options }) =>
    source.tag === "unitChoice"
      ? [openClassLevelChoice({ classLevel, source, cardinality, options })]
      : [],
  );
}

type OpenChoiceHole = ClassLevelOpenChoices["holes"][number];

function openClassLevelChoice(input: {
  readonly classLevel: ClassLevelOpenChoices["classLevel"];
  readonly source: Extract<
    OpenChoiceHole["source"],
    { readonly tag: "unitChoice" }
  >;
  readonly cardinality: OpenChoiceHole["cardinality"];
  readonly options: OpenChoiceHole["options"];
}) {
  const { source, cardinality, options } = input;
  const { unitId: featureUnitId, choiceKey } = source;
  const feat = {
    kind: "feat" as const,
    featureUnitId,
    grantLevel: input.classLevel,
  };
  const optionIds = {
    cardinality,
    options: options.map(({ optionId }) => optionId),
  };
  return Match.value(choiceKey).pipe(
    Match.when(CLASS_FEATURE_FEAT_CHOICE_KEY, () => ({
      gainedChoice: feat,
      selectedFeatUnitId: {
        cardinality,
        options: options.flatMap(({ unitRef }) =>
          unitRef === undefined ? [] : [unitRef.unitId],
        ),
      },
    })),
    Match.when(CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY, () => ({
      gainedChoice: feat,
      abilityScoreIncreaseOptionId: optionIds,
    })),
    Match.orElse(() => ({
      gainedChoice: { kind: "unitChoice" as const, featureUnitId, choiceKey },
      optionIds,
    })),
  );
}
