import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { DamageType } from "@dnd/shared/types";
import { Result } from "effect";
import elementalAffinityInput from "../../surface/content/sorcerer_elemental_affinity.json";
import { battleUnitRefWithSupportProfiles } from "./unit-feature-support.ts";

/** A Draconic Sorcerer's class levels when Elemental Affinity arrives. */
export const ELEMENTAL_AFFINITY_CLASS_LEVELS = [
  { className: "sorcerer", level: 6 },
] as const;

/** Elemental Affinity's authored record. */
export function elementalAffinityRecord() {
  const record = decodeUnitRecordSync(elementalAffinityInput);
  if (record.kind !== "class_feature") {
    throw new Error("Expected the Elemental Affinity class feature.");
  }
  return record;
}

/** A Sorcerer 6's Elemental Affinity with the damage type chosen. */
export function elementalAffinityUnitRef(damageType: DamageType) {
  const record = elementalAffinityRecord();
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: {
      unitId: record.id,
      selectedOption: { kind: "classFeatureOption", optionId: damageType },
    },
    unit: record,
    classLevels: ELEMENTAL_AFFINITY_CLASS_LEVELS,
  });
  if (Result.isFailure(unitRef)) throw new Error(unitRef.failure.message);
  return unitRef.success;
}
