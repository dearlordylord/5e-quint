import { Result } from "effect";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { type ListPreparedReadableSpellcasting } from "./class-spellcasting.ts";
import type {
  CharacterPreparationIssue,
  CharacterPreparedSpellSelection,
} from "./character-development-types.ts";
import type {
  CharacterBuild,
  CharacterBuildProjection,
  CharacterBuildSpellcasting,
  CharacterBuildSpellcastingSource,
  UnitCatalog,
} from "./types.ts";
type PreparationSourceInput = {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly sourceUnitId: UnitRecord["id"];
};
type PreparationReplacementSource = {
  readonly spellcasting: CharacterBuildSpellcasting;
  readonly source: CharacterBuildSpellcastingSource;
  readonly eligible: ReadonlySet<UnitRecord["id"]>;
} & (
  | {
      readonly kind: "shortRest";
    }
  | {
      readonly kind: "longRest";
      readonly replacementCount: Extract<
        ListPreparedReadableSpellcasting["preparedAccess"]["changeOn"],
        {
          readonly kind: "long_rest";
        }
      >["replacementCount"];
      readonly preparedCount: number;
      readonly alwaysPrepared: ReadonlySet<UnitRecord["id"]>;
    }
);
export declare function samePreparedSpellOrder(
  left: readonly UnitRecord["id"][],
  right: readonly UnitRecord["id"][],
): boolean;
export declare function longRestPreparationSource(
  input: PreparationSourceInput,
): Result.Result<
  Extract<
    PreparationReplacementSource,
    {
      readonly kind: "longRest";
    }
  >,
  CharacterPreparationIssue
>;
export declare function preparationReplacementSource(
  input: PreparationSourceInput,
): Result.Result<PreparationReplacementSource, CharacterPreparationIssue>;
export declare function replaceCharacterBuildPreparedSpell<
  History extends CharacterBuild["development"] | undefined,
>(
  input: PreparationSourceInput & {
    readonly build: CharacterBuildProjection & {
      readonly development: History;
    };
    readonly removedSpellUnitId: UnitRecord["id"];
    readonly addedSpellUnitId: UnitRecord["id"];
  },
): Result.Result<
  CharacterBuildProjection & {
    readonly development: History;
  },
  CharacterPreparationIssue
>;
export declare function restoreCharacterPreparedSpellSelection(
  input: PreparationSourceInput &
    Pick<CharacterPreparedSpellSelection, "preparedSpellIds">,
): Result.Result<CharacterBuildProjection, CharacterPreparationIssue>;
export {};
