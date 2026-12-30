import { Result, Option } from "effect";
import {
  CHARACTER_CLASS_LEVELS,
  characterClassLevel,
  type ClassName,
} from "@dnd/shared/game-facts";
import { traverseValidation } from "@dnd/shared/validation";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import type { AuthoredUnitFacts, UnitRecord } from "@dnd/surface/surface/types";

import {
  characterProgressionEntry,
  classUnitId,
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
      readonly unitKind: AuthoredUnitFacts["kind"];
    };

export function parseCharacterProgressionShape(input: {
  readonly startingClass: ClassUnitId;
  readonly advancements: readonly {
    readonly classUnitId: ClassUnitId;
    readonly hitPointRule: HigherLevelClassHitPointRule;
  }[];
}): Result.Result<
  CharacterProgression,
  ReadonlyNonEmptyArray<CharacterProgressionIssue>
> {
  const totalLevel = 1 + input.advancements.length;
  if (!CHARACTER_CLASS_LEVELS.some((level) => level === totalLevel)) {
    return Result.fail([
      {
        code: "invalidCharacterClassLevel",
        classLevel: totalLevel,
      },
    ]);
  }

  const advancements = traverseValidation(input.advancements, (entry, index) =>
    characterProgressionEntry({
      classUnitId: entry.classUnitId,
      characterLevel: characterClassLevel(index + 2),
      hitPointRule: entry.hitPointRule,
    }),
  );
  /* v8 ignore start -- @preserve -- Parsed progression entries have already satisfied this per-entry class-level boundary. */
  if (Result.isFailure(advancements)) return Result.fail(advancements.failure);
  /* v8 ignore stop -- @preserve */

  return Result.succeed({
    startingClass: input.startingClass,
    advancements: advancements.success,
  });
}

export function classNameFromClassUnit(
  unit: AuthoredUnitFacts,
): Result.Result<ClassName, ClassUnitNameIssue> {
  if (unit.kind !== "class") {
    return Result.fail({
      code: "nonClassUnit",
      unitId: unit.id,
      unitKind: unit.kind,
    });
  }

  return Result.succeed(unit.className);
}

export function classUnitIdFromClassUnit(
  unit: AuthoredUnitFacts,
): Result.Result<ClassUnitId, ClassUnitNameIssue> {
  return unit.kind === "class"
    ? Result.succeed(classUnitId(unit.id))
    : Result.fail({
        code: "nonClassUnit",
        unitId: unit.id,
        unitKind: unit.kind,
      });
}

export function classUnitIdToClassName(input: {
  readonly unitLibrary: UnitCatalog<AuthoredUnitFacts>;
  readonly classUnitId: UnitRecord["id"];
}): Result.Result<ClassName, ClassUnitNameIssue> {
  const unit = input.unitLibrary.getUnit(input.classUnitId);

  if (Option.isNone(unit)) {
    return Result.fail({
      code: "unknownUnitId",
      unitId: input.classUnitId,
    });
  }

  return classNameFromClassUnit(unit.value);
}

export function classUnitIdFromUnitId(input: {
  readonly unitLibrary: UnitCatalog<AuthoredUnitFacts>;
  readonly classUnitId: UnitRecord["id"];
}): Result.Result<ClassUnitId, ClassUnitNameIssue> {
  return Result.map(classUnitRecordFromUnitId(input), (unit) =>
    classUnitId(unit.id),
  );
}

export function classUnitRecordFromUnitId<
  Entry extends AuthoredUnitFacts,
>(input: {
  readonly unitLibrary: UnitCatalog<Entry>;
  readonly classUnitId: UnitRecord["id"];
}): Result.Result<
  Extract<Entry, { readonly kind: "class" }>,
  ClassUnitNameIssue
> {
  const unit = input.unitLibrary.getUnit(input.classUnitId);

  if (Option.isNone(unit)) {
    return Result.fail({
      code: "unknownUnitId",
      unitId: input.classUnitId,
    });
  }

  return isClassUnit(unit.value)
    ? Result.succeed(unit.value)
    : Result.fail({
        code: "nonClassUnit",
        unitId: unit.value.id,
        unitKind: unit.value.kind,
      });
}

function isClassUnit<Entry extends AuthoredUnitFacts>(
  unit: Entry,
): unit is Extract<Entry, { readonly kind: "class" }> {
  return unit.kind === "class";
}
