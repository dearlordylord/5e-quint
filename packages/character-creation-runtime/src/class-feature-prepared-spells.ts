import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import type {
  ClassFeatureRecord,
  ClassLevelPreparedSpellAccessGrant,
  PassiveMechanics,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { Option } from "effect";
import {
  classLevelForUnit,
  progressionClassUnitIds,
} from "./character-progression-types.ts";
import { characterBuildFeatureUnitIds } from "./finalization.ts";
import type { CharacterBuildProjection, UnitCatalog } from "./types.ts";

type ClassFeaturePreparedSpellAccess = {
  readonly sourceUnitId: UnitRecord["id"];
  readonly spellIds: readonly UnitRecord["id"][];
};

export function classFeaturePreparedSpellAccessesForBuild(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): readonly ClassFeaturePreparedSpellAccess[] {
  const accesses: ClassFeaturePreparedSpellAccess[] =
    input.build.features.flatMap((feature) =>
      feature.kind === "selectedPreparedSpellAccess"
        ? [
            {
              sourceUnitId: feature.selectedFromUnitId,
              spellIds: feature.spellIds,
            },
          ]
        : [],
    );
  for (const unitId of characterBuildFeatureUnitIds(
    input.build,
    input.unitLibrary,
  )) {
    const feature = Option.getOrUndefined(input.unitLibrary.getUnit(unitId));
    if (
      feature?.kind !== "class_feature" ||
      feature.mechanics.family !== "passive"
    ) {
      continue;
    }
    const classLevel = classLevelForClassFeatureUnit({
      build: input.build,
      unitLibrary: input.unitLibrary,
      className: feature.className,
    });
    const spellIds = feature.mechanics.grants.flatMap((grant) =>
      preparedSpellIdsForClassFeatureGrant(grant, classLevel),
    );
    if (spellIds.length > 0) {
      accesses.push({ sourceUnitId: unitId, spellIds });
    }
  }
  return accesses;
}

export function classFeaturePreparedSpellAccessesWithSpellcastingSource(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}) {
  return classFeaturePreparedSpellAccessesForBuild(input).flatMap((access) => {
    const feature = Option.getOrUndefined(
      input.unitLibrary.getUnit(access.sourceUnitId),
    );
    if (feature?.kind !== "class_feature") {
      return [];
    }
    const sourceClassName = feature.className;
    const spellcastingSource = input.build.spellcasting?.sources.find(
      ({ sourceUnitId }) => {
        const unit = input.unitLibrary.getUnit(sourceUnitId);
        return (
          Option.isSome(unit) &&
          unit.value.kind === "class" &&
          unit.value.className === sourceClassName
        );
      },
    );
    if (spellcastingSource === undefined) return [];
    return [{ access, spellcastingSource }];
  });
}

function classLevelForClassFeatureUnit(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly className: ClassFeatureRecord["className"];
}): number {
  /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: V8 maps the exhausted-scan edge to this loop, but an admitted class feature's owning class must occur in the same build progression. */
  for (const progressionClassUnitId of progressionClassUnitIds(
    input.build.progression,
  )) {
    const classUnit = input.unitLibrary.getUnit(progressionClassUnitId);
    if (
      Option.isSome(classUnit) &&
      classUnit.value.kind === "class" &&
      classUnit.value.className === input.className
    ) {
      return classLevelForUnit(input.build.progression, progressionClassUnitId);
    }
  }
  return 0;
  /* v8 ignore stop -- @preserve */
}

function preparedSpellIdsForClassFeatureGrant(
  grant: PassiveMechanics["grants"][number],
  classLevel: number,
): readonly UnitRecord["id"][] {
  if (grant.kind === "grant_spell_access" && grant.mode === "prepared") {
    return [authoredUnitId(grant.spellId)];
  }
  if (grant.kind === "grant_class_level_prepared_spell_access") {
    return classLevelPreparedSpellAccessSpellIds(grant, classLevel);
  }
  return [];
}

function classLevelPreparedSpellAccessSpellIds(
  grant: ClassLevelPreparedSpellAccessGrant,
  classLevel: number,
): readonly UnitRecord["id"][] {
  return grant.tiers
    .filter((tier) => tier.minimumClassLevel <= classLevel)
    .flatMap((tier) => tier.spellIds.map(authoredUnitId));
}
