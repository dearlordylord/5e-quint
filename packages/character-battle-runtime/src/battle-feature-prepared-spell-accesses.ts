import { classFeaturePreparedSpellAccessesWithSpellcastingSource } from "@dnd/character-creation-runtime/consumer-protocol";
import type { CharacterBuildProjection } from "@dnd/character-creation-runtime/consumer-protocol";
import type { UnitRecord } from "@dnd/surface/surface/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog-core";
import { Option } from "effect";

/** Always-prepared grants, correlated with their own class's Spellcasting. */
export function battleFeaturePreparedSpellAccesses(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}) {
  return classFeaturePreparedSpellAccessesWithSpellcastingSource(input).flatMap(
    (grant) =>
      grantedByBattleClassFeature(input.unitLibrary, grant.access.sourceUnitId)
        ? [grant]
        : [],
  );
}

function grantedByBattleClassFeature(
  unitLibrary: UnitCatalog,
  unitId: UnitRecord["id"],
): boolean {
  const unit = Option.getOrUndefined(unitLibrary.getUnit(unitId));
  return (
    unit?.kind === "class_feature" &&
    (unit.mechanics.family === "passive" ||
      unit.mechanics.family === "chosen_prepared_spell_access")
  );
}
