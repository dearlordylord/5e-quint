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
  messageForDruidWildShapeKnownFormIssue,
  validateDruidWildShapeKnownFormIssues,
  type CharacterBuildDruidWildShapeFacts,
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
    options: landChoices.success,
    current: sheet.druidCircleLand !== undefined,
    selected: operation.druidCircleLandChoice !== undefined,
  });
  if (Result.isFailure(land)) return land;
  const fiend = validateInitialRestChoice({
    feature: "Fiendish Resilience",
    argument: "fiendishResilienceDamageType",
    laterRest: "Short or Long Rest",
    options: fiendChoices.success,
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
  /** Undefined for a build without the feature. */
  readonly options: readonly string[] | undefined;
  readonly current: boolean;
  readonly selected: boolean;
}): Result.Result<void, string> {
  if (input.options !== undefined && !input.current && !input.selected)
    return Result.fail(
      `Choose ${input.argument} at the level gain when ${input.feature} is gained: ${input.options.join(", ")}.`,
    );
  if (input.selected && (input.options === undefined || input.current))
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
  const current = sheet.druidWildShapeKnownForms?.statBlockIds ?? [];
  if (
    facts.success === undefined ||
    facts.success.knownFormRoster.count <= current.length
  )
    return selected === undefined
      ? Result.succeed(undefined)
      : Result.fail(
          "Choose Wild Shape known forms at the level gain only when the known-form count increases.",
        );
  return validateAdditionalKnownForms(root, facts.success, current, selected);
}

function validateAdditionalKnownForms(
  root: McpPlaySessionRoot,
  facts: CharacterBuildDruidWildShapeFacts,
  current: readonly StatBlockId[],
  selected: readonly StatBlockId[] | undefined,
): Result.Result<void, string> {
  const requirement = knownFormsRequirement(facts.knownFormRoster, current);
  if (selected === undefined) return Result.fail(requirement);
  if (current.some((form) => !selected.includes(form)))
    return Result.fail(`A level gain replaces no known form. ${requirement}`);
  const issues = validateDruidWildShapeKnownFormIssues({
    facts,
    knownFormStatBlockIds: selected,
    statBlockCatalog: root.statBlockCatalog,
  });
  return issues === undefined
    ? Result.succeed(undefined)
    : Result.fail(
        [
          ...issues.map((issue) =>
            "statBlockId" in issue
              ? `${issue.statBlockId}: ${messageForDruidWildShapeKnownFormIssue(issue)}`
              : messageForDruidWildShapeKnownFormIssue(issue),
          ),
          requirement,
        ].join(" "),
      );
}

function knownFormsRequirement(
  roster: CharacterBuildDruidWildShapeFacts["knownFormRoster"],
  current: readonly StatBlockId[],
): string {
  const retained =
    current.length === 0 ? "" : `, ${current.join(", ")} among them`;
  return `Choose druidWildShapeKnownFormStatBlockIds at the level gain: all ${roster.count} distinct ${roster.creatureType} forms that the Druid knows from this level on${retained}. Each has Challenge Rating at most ${roster.maxChallengeRating}; Fly Speed is ${roster.flySpeed}. list_stat_blocks finds the forms, and inspect_stat_block shows their Challenge Rating and speeds.`;
}
