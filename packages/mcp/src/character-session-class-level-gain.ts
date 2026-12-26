import type { StatBlockId } from "@dnd/shared/game-facts";
import {
  druidCircleLandChoicesForBuild,
  fiendishResilienceDamageTypeChoicesForBuild,
} from "@dnd/character-sheet-runtime";
import type { AvailableCharacterSession } from "./session-store.ts";
import type { ApplyCharacterSessionOperationToolInput } from "./character-session-operation-tool-input.ts";
import {
  resolveCharacterClassLevelGain,
  characterBuildDruidWildShapeFacts,
  type CharacterBuildClassLevelGain,
  type CharacterBuildClassLevelGainSchemaInput,
} from "@dnd/character-creation-runtime";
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

export function validateClassLevelGainChoices(
  root: McpPlaySessionRoot,
  sheet: AvailableCharacterSession,
  build: AvailableCharacterSession["build"],
  operation: Extract<
    ApplyCharacterSessionOperationToolInput["operation"],
    { readonly kind: "advanceClassLevel" }
  >,
): Result.Result<void, string> {
  const landChoices = druidCircleLandChoicesForBuild({
    build,
    unitLibrary: root.unitLibrary,
  });
  if (Result.isFailure(landChoices))
    return Result.fail(landChoices.failure.message);
  const fiendChoices = fiendishResilienceDamageTypeChoicesForBuild({
    build,
    unitLibrary: root.unitLibrary,
  });
  if (Result.isFailure(fiendChoices))
    return Result.fail(fiendChoices.failure.message);
  const land = validateInitialRestChoice({
    feature: "Circle of the Land",
    argument: "druidCircleLandChoice",
    laterRest: "Long Rest",
    owned: landChoices.success !== undefined,
    current: sheet.druidCircleLand !== undefined,
    selected: operation.druidCircleLandChoice !== undefined,
  });
  if (Result.isFailure(land)) return land;
  const fiend = validateInitialRestChoice({
    feature: "Fiendish Resilience",
    argument: "fiendishResilienceDamageType",
    laterRest: "Short or Long Rest",
    owned: fiendChoices.success !== undefined,
    current: sheet.fiendishResilience !== undefined,
    selected: operation.fiendishResilienceDamageType !== undefined,
  });
  if (Result.isFailure(fiend)) return fiend;
  return validateWildShapeLevelGainChoices(
    root,
    sheet,
    build,
    operation.druidWildShapeKnownFormStatBlockIds,
  );
}

function validateInitialRestChoice(input: {
  readonly feature: string;
  readonly argument: string;
  readonly laterRest: string;
  readonly owned: boolean;
  readonly current: boolean;
  readonly selected: boolean;
}): Result.Result<void, string> {
  if (input.owned && !input.current && !input.selected)
    return Result.fail(
      `Choose ${input.argument} at the level gain when ${input.feature} is gained.`,
    );
  if (input.selected && (!input.owned || input.current))
    return Result.fail(
      `Choose ${input.feature} at the level gain only when the feature is gained; later changes require a ${input.laterRest}.`,
    );
  return Result.succeed(undefined);
}

function validateWildShapeLevelGainChoices(
  root: McpPlaySessionRoot,
  sheet: AvailableCharacterSession,
  build: AvailableCharacterSession["build"],
  selected: Extract<
    ApplyCharacterSessionOperationToolInput["operation"],
    { readonly kind: "advanceClassLevel" }
  >["druidWildShapeKnownFormStatBlockIds"],
): Result.Result<void, string> {
  const facts = characterBuildDruidWildShapeFacts({
    build,
    unitLibrary: root.unitLibrary,
  });
  if (Result.isFailure(facts)) return Result.fail(facts.failure.message);
  return validateAdditionalKnownForms(
    sheet.druidWildShapeKnownForms?.statBlockIds ?? [],
    facts.success?.knownFormRoster.count ?? 0,
    selected,
  );
}

function validateAdditionalKnownForms(
  current: readonly StatBlockId[],
  count: number,
  selected: readonly StatBlockId[] | undefined,
): Result.Result<void, string> {
  if (count > current.length && selected === undefined)
    return Result.fail(
      "Choose druidWildShapeKnownFormStatBlockIds at the level gain when Wild Shape gains known forms.",
    );
  if (selected === undefined) return Result.succeed(undefined);
  if (count <= current.length)
    return Result.fail(
      "Choose Wild Shape known forms at the level gain only when the known-form count increases.",
    );
  if (current.some((form) => !selected.includes(form)))
    return Result.fail(
      "Keep the existing Wild Shape known forms and choose the additional forms at the level gain.",
    );
  return Result.succeed(undefined);
}
