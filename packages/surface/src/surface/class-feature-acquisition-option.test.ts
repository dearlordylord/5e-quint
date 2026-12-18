import { describe, expect, test } from "vitest";

import divineOrderInput from "../../content/cleric_divine_order.json";
import rogueSneakAttackInput from "../../content/rogue_sneak_attack.json";
import elementalAffinityInput from "../../content/sorcerer_elemental_affinity.json";
import { decodeUnitRecordSync } from "./schema.ts";
import { classFeatureAcquisitionOptionPassiveGrants } from "./types.ts";

function divineOrderOptions() {
  const unit = decodeUnitRecordSync({
    ...divineOrderInput,
    provenance: {
      kind: "synthetic-test",
      section: "Synthetic Tests/Acquisition Option Grants",
    },
    mechanics: {
      ...divineOrderInput.mechanics,
      options: [
        ...divineOrderInput.mechanics.options,
        {
          id: "synthetic_strike",
          displayName: "Synthetic Strike",
          mechanics: rogueSneakAttackInput.mechanics,
        },
      ],
    },
  });
  if (
    unit.kind !== "class_feature" ||
    unit.mechanics.family !== "class_feature_acquisition_choice"
  ) {
    throw new Error("Expected an acquisition choice.");
  }
  return unit.mechanics.options;
}

describe("class feature acquisition option grants", () => {
  test("gives a passive option's grants, and none for an on-hit option", () => {
    const [protector, , strike] = divineOrderOptions();
    expect(
      protector === undefined
        ? undefined
        : classFeatureAcquisitionOptionPassiveGrants(protector),
    ).toEqual(divineOrderInput.mechanics.options[0]?.mechanics.grants);
    expect(
      strike === undefined
        ? undefined
        : classFeatureAcquisitionOptionPassiveGrants(strike),
    ).toEqual([]);
  });

  test("gives a composite option's passive parts' grants only", () => {
    const unit = decodeUnitRecordSync(elementalAffinityInput);
    if (
      unit.kind !== "class_feature" ||
      unit.mechanics.family !== "class_feature_acquisition_choice"
    ) {
      throw new Error("Expected an acquisition choice.");
    }
    const fire = unit.mechanics.options.find((option) => option.id === "fire");
    expect(
      fire === undefined
        ? undefined
        : classFeatureAcquisitionOptionPassiveGrants(fire),
    ).toEqual([{ kind: "grant_resistance", damageType: "fire" }]);
  });
});
