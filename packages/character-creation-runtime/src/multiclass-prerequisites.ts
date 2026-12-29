// KERNEL-COVERAGE: runtime-owner CREATION.MULTICLASS.PREREQUISITE_ADMISSION
import { Option, Result } from "effect";
import {
  MULTICLASS_THRESHOLD,
  classesWithUnmetMulticlassPrerequisites,
  multiclassPrerequisiteFromPrimaryAbilities,
} from "@dnd/shared-algebras/multiclass-prerequisite-rule";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { classUnitRecordFromUnitId } from "./character-progression-algebra.ts";
import type { ClassUnitId } from "./character-progression-types.ts";
import {
  nonEmptyReadonlyArray,
  type AbilityScoreAssignment,
  type CreationUnitCatalog,
} from "./types.ts";

export type MulticlassPrerequisiteShortfall = {
  readonly gainedClassUnitId: ClassUnitId;
  /** The new class and current classes whose primary ability scores fall short. */
  readonly unmetClassUnitIds: ReadonlyNonEmptyArray<ClassUnitId>;
};

/**
 * RAW: SRD 5.2.1 character-creation.md Multiclassing > Prerequisites: a new
 * class needs a score of at least 13 in the primary ability of that class and of
 * every current class. A class missing from the catalog has no prerequisite
 * here; both callers report it as an unknown class.
 */
export function multiclassPrerequisiteShortfall(input: {
  readonly abilityScores: AbilityScoreAssignment;
  readonly currentClassUnitIds: ReadonlyNonEmptyArray<ClassUnitId>;
  readonly gainedClassUnitId: ClassUnitId;
  readonly unitLibrary: CreationUnitCatalog;
}): Option.Option<MulticlassPrerequisiteShortfall> {
  const { abilityScores, currentClassUnitIds, gainedClassUnitId } = input;
  if (currentClassUnitIds.includes(gainedClassUnitId)) return Option.none();
  const unmetClassUnitIds = nonEmptyReadonlyArray(
    classesWithUnmetMulticlassPrerequisites({
      scores: abilityScores,
      currentClasses: currentClassUnitIds,
      newClass: gainedClassUnitId,
      prerequisiteOf: (classUnitId) =>
        Option.map(
          Result.getSuccess(
            classUnitRecordFromUnitId({
              unitLibrary: input.unitLibrary,
              classUnitId,
            }),
          ),
          ({ primaryAbilities }) =>
            multiclassPrerequisiteFromPrimaryAbilities(primaryAbilities),
        ),
    }),
  );
  return unmetClassUnitIds === undefined
    ? Option.none()
    : Option.some({ gainedClassUnitId, unmetClassUnitIds });
}

export function multiclassPrerequisiteShortfallMessage(
  shortfall: MulticlassPrerequisiteShortfall,
): string {
  return `Gaining ${shortfall.gainedClassUnitId} as a new class requires a score of at least ${MULTICLASS_THRESHOLD} in the primary ability of that class and of every current class. Not met for: ${shortfall.unmetClassUnitIds.join(", ")}.`;
}
