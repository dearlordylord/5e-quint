import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import { Result } from "effect";
import empoweredEvocationInput from "../../surface/content/wizard_empowered_evocation.json";
import { battleUnitRefWithSupportProfiles } from "./unit-feature-support.ts";

/** An Evoker's class levels with Empowered Evocation. */
export const WIZARD_CLASS_LEVELS = [
  { className: "wizard", level: 10 },
] as const;

/** Empowered Evocation, as a Wizard 10 Evoker's feature. */
export function empoweredEvocationUnitRef() {
  const record = decodeUnitRecordSync(empoweredEvocationInput);
  if (record.kind !== "class_feature") {
    throw new Error("Expected the Empowered Evocation class feature.");
  }
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: record.id },
    unit: record,
    classLevels: WIZARD_CLASS_LEVELS,
  });
  if (Result.isFailure(unitRef)) throw new Error(unitRef.failure.message);
  return unitRef.success;
}
