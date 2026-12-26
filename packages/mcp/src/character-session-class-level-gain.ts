import {
  resolveCharacterClassLevelGain,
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
