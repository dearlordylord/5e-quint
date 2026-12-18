import { Result } from "effect";
import { type ClassName } from "@dnd/shared/game-facts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import type { UnitRecord } from "@dnd/surface/surface/types";
import {
  type CharacterProgression,
  type CharacterProgressionLevelIssue,
  type ClassUnitId,
  type HigherLevelClassHitPointRule,
} from "./character-progression-types.ts";
export type { CharacterProgression } from "./character-progression-types.ts";
export type CharacterProgressionIssue = CharacterProgressionLevelIssue;
export type ClassUnitNameIssue =
  | {
      readonly code: "unknownUnitId";
      readonly unitId: UnitRecord["id"];
    }
  | {
      readonly code: "nonClassUnit";
      readonly unitId: UnitRecord["id"];
      readonly unitKind: UnitRecord["kind"];
    };
export declare function parseCharacterProgressionShape(input: {
  readonly startingClass: ClassUnitId;
  readonly advancements: readonly {
    readonly classUnitId: ClassUnitId;
    readonly hitPointRule: HigherLevelClassHitPointRule;
  }[];
}): Result.Result<
  CharacterProgression,
  ReadonlyNonEmptyArray<CharacterProgressionIssue>
>;
export declare function classNameFromClassUnit(
  unit: UnitRecord,
): Result.Result<ClassName, ClassUnitNameIssue>;
export declare function classUnitIdFromClassUnit(
  unit: UnitRecord,
): Result.Result<ClassUnitId, ClassUnitNameIssue>;
export declare function classUnitIdToClassName(input: {
  readonly unitLibrary: UnitCatalog;
  readonly classUnitId: UnitRecord["id"];
}): Result.Result<ClassName, ClassUnitNameIssue>;
export declare function classUnitIdFromUnitId(input: {
  readonly unitLibrary: UnitCatalog;
  readonly classUnitId: UnitRecord["id"];
}): Result.Result<ClassUnitId, ClassUnitNameIssue>;
export declare function classUnitRecordFromUnitId(input: {
  readonly unitLibrary: UnitCatalog;
  readonly classUnitId: UnitRecord["id"];
}): Result.Result<
  Extract<
    UnitRecord,
    {
      readonly kind: "class";
    }
  >,
  ClassUnitNameIssue
>;
