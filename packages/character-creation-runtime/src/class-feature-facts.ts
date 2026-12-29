import { Result, Option } from "effect";
import type {
  ClassFeatureRecord,
  UnitRecord,
} from "@dnd/surface/surface/types";
import type { CreationUnitCatalog } from "./types.ts";
import type { CharacterBuild } from "./types.ts";
import {
  classLevelForUnit,
  progressionClassUnitIds,
} from "./character-progression-types.ts";

export type CharacterBuildClassFeatureOwnerLevelIssue = {
  readonly tag: "classFeatureOwnerLevelIssue";
  readonly message: string;
};

type ClassFeatureOwnerInput = {
  readonly build: Pick<CharacterBuild, "progression">;
  readonly unitLibrary: CreationUnitCatalog;
  readonly feature: Pick<ClassFeatureRecord, "className">;
};

export function characterBuildClassFeatureOwnerLevel(
  input: ClassFeatureOwnerInput,
): Result.Result<number, CharacterBuildClassFeatureOwnerLevelIssue> {
  return Result.map(
    characterBuildClassFeatureOwner(input),
    (owner) => owner.classLevel,
  );
}

export function characterBuildClassFeatureOwner(
  input: ClassFeatureOwnerInput,
): Result.Result<
  { readonly classUnitId: UnitRecord["id"]; readonly classLevel: number },
  CharacterBuildClassFeatureOwnerLevelIssue
> {
  for (const classUnitId of progressionClassUnitIds(input.build.progression)) {
    const classUnit = input.unitLibrary.getUnit(classUnitId);
    if (
      Option.isSome(classUnit) &&
      classUnit.value.kind === "class" &&
      classUnit.value.className === input.feature.className
    ) {
      return Result.succeed({
        classUnitId,
        classLevel: classLevelForUnit(input.build.progression, classUnitId),
      });
    }
  }
  return Result.fail({
    tag: "classFeatureOwnerLevelIssue",
    message: `Class-feature projection requires ${classNameLabel(input.feature.className)} class progression.`,
  });
}

function classNameLabel(className: ClassFeatureRecord["className"]): string {
  return `${className.slice(0, 1).toUpperCase()}${className.slice(1)}`;
}
