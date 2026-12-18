import { Result } from "effect";
import { type CharacterBuildClassLevelGain } from "./character-build-advancement.ts";
import type { CharacterBuildClassLevelGainSchemaInput } from "./character-build-class-level-gain-schema.ts";
import type { CharacterClassLevelGainInputIssue } from "./character-development-types.ts";
import { type UnitCatalog } from "./types.ts";
export declare function resolveCharacterClassLevelGain(input: {
  readonly gain: CharacterBuildClassLevelGainSchemaInput;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterBuildClassLevelGain,
  CharacterClassLevelGainInputIssue
>;
