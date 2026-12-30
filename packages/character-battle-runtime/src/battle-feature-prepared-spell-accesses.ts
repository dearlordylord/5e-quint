import { classFeaturePreparedSpellAccessesWithSpellcastingSource } from "@dnd/character-creation-runtime/consumer-protocol";
import type { CharacterBuildProjection } from "@dnd/character-creation-runtime/consumer-protocol";
import type { UnitRecord } from "@dnd/surface/surface/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import { Option } from "effect";

/** The always-prepared spells of passive class features, which Battle offers. */
export function battleFeaturePreparedSpellAccesses(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}) {
  return classFeaturePreparedSpellAccessesWithSpellcastingSource(input).flatMap(
    ({ access }) =>
      grantedByPassiveClassFeature(input.unitLibrary, access.sourceUnitId)
        ? [access]
        : [],
  );
}

function grantedByPassiveClassFeature(
  unitLibrary: UnitCatalog,
  unitId: UnitRecord["id"],
): boolean {
  const unit = Option.getOrUndefined(unitLibrary.getUnit(unitId));
  return unit?.kind === "class_feature" && unit.mechanics.family === "passive";
}
