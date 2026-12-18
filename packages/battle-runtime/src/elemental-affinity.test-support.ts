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

/**
 * A synthetic affinity: Elemental Affinity's record with its Acid option
 * remapped, by its id, Resistance and spell filter, to another damage type,
 * so a spell dealing that type qualifies.
 */
export function syntheticElementalAffinityRecord(damageType: DamageType) {
  const options = elementalAffinityInput.mechanics.options.map((option) =>
    option.id === "acid"
      ? {
          ...option,
          id: damageType,
          mechanics: {
            ...option.mechanics,
            parts: option.mechanics.parts.map((part) =>
              "grants" in part
                ? {
                    ...part,
                    grants: part.grants.map((grant) => ({
                      ...grant,
                      damageType,
                    })),
                  }
                : { ...part, spellFilter: { ...part.spellFilter, damageType } },
            ),
          },
        }
      : option,
  );
  const record = decodeUnitRecordSync({
    ...elementalAffinityInput,
    mechanics: { ...elementalAffinityInput.mechanics, options },
  });
  if (record.kind !== "class_feature") {
    throw new Error("Expected the synthetic Elemental Affinity class feature.");
  }
  return record;
}

/**
 * A Sorcerer 6's Elemental Affinity with the damage type chosen, from the
 * authored record or a synthetic one.
 */
export function elementalAffinityUnitRef(
  damageType: DamageType,
  record = elementalAffinityRecord(),
) {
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
