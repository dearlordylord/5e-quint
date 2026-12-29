import { Option } from "effect";
import type { UnitRecord } from "@dnd/surface/surface/types";
import {
  classLevelForUnit,
  progressionClassUnitIds,
  type CharacterProgression,
} from "./character-progression-types.ts";
import type { CreationUnitCatalog } from "./types.ts";

/**
 * The character's levels up to the one that earns a class feature, or its later
 * grant at `grantLevel` of the same class.
 */
export function featureAcquisitionProgression(input: {
  readonly featureUnitId: UnitRecord["id"];
  readonly grantLevel: number | undefined;
  readonly progression: CharacterProgression;
  readonly unitLibrary: CreationUnitCatalog;
}): CharacterProgression | undefined {
  const { progression, unitLibrary } = input;
  const feature = Option.getOrUndefined(
    unitLibrary.getUnit(input.featureUnitId),
  );
  if (feature?.kind !== "class_feature") return undefined;
  const owner = progressionClassUnitIds(progression).find((classId) => {
    const unit = Option.getOrUndefined(unitLibrary.getUnit(classId));
    return unit?.kind === "class" && unit.className === feature.className;
  });
  if (owner === undefined) return undefined;
  const grantLevel = input.grantLevel ?? feature.acquiredAtLevel;
  return Array.from(
    { length: progression.advancements.length + 1 },
    (_, count) => ({
      ...progression,
      advancements: progression.advancements.slice(0, count),
    }),
  ).find((levels) => classLevelForUnit(levels, owner) === grantLevel);
}
