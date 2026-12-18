import { Result } from "effect";
import type {
  ClassFeatureRecord,
  UnitRecord,
} from "@dnd/surface/surface/types";
import type {
  CharacterBuild,
  CharacterBuildFeature,
  UnitCatalog,
} from "./types.ts";
export type SelectedPreparedSpellAccess = Extract<
  CharacterBuildFeature,
  {
    readonly kind: "selectedPreparedSpellAccess";
  }
>;
export declare const CHOSEN_PREPARED_SPELL_ACCESS_CHOICE_KEY: "chosen_prepared_spell_access";
export declare function eligibleChosenPreparedSpellIds(input: {
  readonly feature: ClassFeatureRecord;
  readonly classLevel: number;
  readonly unitLibrary: UnitCatalog;
}): readonly UnitRecord["id"][];
export declare function selectedPreparedSpellAccess(input: {
  readonly featureUnitId: UnitRecord["id"];
  readonly spellIds: readonly UnitRecord["id"][];
}): Result.Result<SelectedPreparedSpellAccess, string>;
/** Storage admission checks the retained source against earned catalog grants. */
export declare function validateChosenPreparedSpellAccessBuild(input: {
  readonly build: CharacterBuild;
  readonly unitLibrary: UnitCatalog;
  readonly earnedFeatureUnitIds: readonly UnitRecord["id"][];
}): Result.Result<void, string>;
