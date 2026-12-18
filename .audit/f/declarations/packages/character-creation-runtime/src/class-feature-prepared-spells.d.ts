import type { UnitRecord } from "@dnd/surface/surface/types";
import type { CharacterBuildProjection, UnitCatalog } from "./types.ts";
type ClassFeaturePreparedSpellAccess = {
  readonly sourceUnitId: UnitRecord["id"];
  readonly spellIds: readonly UnitRecord["id"][];
};
export declare function classFeaturePreparedSpellAccessesForBuild(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): readonly ClassFeaturePreparedSpellAccess[];
export declare function classFeaturePreparedSpellAccessesWithSpellcastingSource(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): {
  access: ClassFeaturePreparedSpellAccess;
  spellcastingSource: import("./types.ts").CharacterBuildSpellcastingSource;
}[];
export {};
