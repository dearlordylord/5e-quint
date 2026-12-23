// KERNEL-COVERAGE: runtime-owner CREATION.MULTICLASS.PREREQUISITE_ADMISSION
// Multiclass prerequisite rule (SRD 5.2.1 Character Creation > Multiclassing >
// Prerequisites). Free of catalog data, so runtimes can apply it to the class
// records of their own catalog.

import { Match, Option } from "effect";
import type { Ability, ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { PrimaryAbilityExpression } from "@dnd/surface/surface/types";

export const MULTICLASS_THRESHOLD = 13;

export type MulticlassPrerequisite =
  | {
      readonly tag: "scoreAtLeast";
      readonly ability: Ability;
      readonly minimum: typeof MULTICLASS_THRESHOLD;
    }
  | {
      readonly tag: "allOf";
      readonly prerequisites: NonEmptyMulticlassPrerequisites;
    }
  | {
      readonly tag: "anyOf";
      readonly prerequisites: NonEmptyMulticlassPrerequisites;
    };

export type NonEmptyMulticlassPrerequisites =
  ReadonlyNonEmptyArray<MulticlassPrerequisite>;

const byTag = Match.discriminator("tag");
const byKind = Match.discriminator("kind");

export function multiclassPrerequisiteFromPrimaryAbilities(
  primaryAbilities: PrimaryAbilityExpression,
): MulticlassPrerequisite {
  const [firstAbility, ...restAbilities] = primaryAbilities.abilities;
  const prerequisites = [
    multiclassScorePrerequisite(firstAbility),
    ...restAbilities.map(multiclassScorePrerequisite),
  ] satisfies NonEmptyMulticlassPrerequisites;

  return Match.value(primaryAbilities).pipe(
    byKind("all_of", () =>
      prerequisites.length === 1
        ? prerequisites[0]
        : { tag: "allOf" as const, prerequisites },
    ),
    byKind("any_of", () => ({ tag: "anyOf" as const, prerequisites })),
    Match.exhaustive,
  );
}

function multiclassScorePrerequisite(ability: Ability): MulticlassPrerequisite {
  return {
    tag: "scoreAtLeast",
    ability,
    minimum: MULTICLASS_THRESHOLD,
  };
}

/** Whether the scores satisfy one class's prerequisite. */
export function multiclassPrerequisiteMet(
  prerequisite: MulticlassPrerequisite,
  scores: Readonly<Record<Ability, number>>,
): boolean {
  return Match.value(prerequisite).pipe(
    byTag(
      "scoreAtLeast",
      (requirement) => scores[requirement.ability] >= requirement.minimum,
    ),
    byTag("allOf", (requirement) =>
      requirement.prerequisites.every((p) =>
        multiclassPrerequisiteMet(p, scores),
      ),
    ),
    byTag("anyOf", (requirement) =>
      requirement.prerequisites.some((p) =>
        multiclassPrerequisiteMet(p, scores),
      ),
    ),
    Match.exhaustive,
  );
}

/**
 * The new class and current classes whose prerequisites the scores don't meet.
 * The character may add the new class when there are none.
 */
export function classesWithUnmetMulticlassPrerequisites<ClassKey>(input: {
  readonly scores: Readonly<Record<Ability, number>>;
  readonly currentClasses: ReadonlyNonEmptyArray<ClassKey>;
  readonly newClass: ClassKey;
  readonly prerequisiteOf: (
    classKey: ClassKey,
  ) => Option.Option<MulticlassPrerequisite>;
}): readonly ClassKey[] {
  return [...input.currentClasses, input.newClass].filter((classKey) =>
    Option.exists(
      input.prerequisiteOf(classKey),
      (prerequisite) => !multiclassPrerequisiteMet(prerequisite, input.scores),
    ),
  );
}
