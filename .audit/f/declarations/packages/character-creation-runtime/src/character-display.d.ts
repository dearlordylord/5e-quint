import { Result } from "effect";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";
import type { CharacterBuild } from "./types.ts";
/**
 * The stable human-readable label for a built character belongs to the
 * character-creation projection that owns the build and its progression.
 * Consumers such as MCP may present this label without reimplementing the
 * identity algorithm.
 */
export declare function characterBuildDisplayName(
  unitLibrary: UnitCatalog,
  build: Pick<CharacterBuild, "species" | "background" | "progression">,
): Result.Result<string, CharacterBuildDisplayNameIssues>;
export type CharacterBuildDisplayNameIssue =
  | {
      readonly tag: "characterBuildDisplayUnitMissing";
      readonly role: "species" | "background" | "class";
      readonly unitId: UnitRecord["id"];
    }
  | {
      readonly tag: "characterBuildDisplayUnitKindMismatch";
      readonly role: "species" | "background" | "class";
      readonly unitId: UnitRecord["id"];
      readonly actualKind: UnitRecord["kind"];
    };
export type CharacterBuildDisplayNameIssues = readonly [
  CharacterBuildDisplayNameIssue,
  ...CharacterBuildDisplayNameIssue[],
];
