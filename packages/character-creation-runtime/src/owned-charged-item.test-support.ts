import { decodeMagicItemRecordSync } from "@dnd/surface/surface/schema";
import type {
  ItemDestructionPolicy,
  MagicItemAttunement,
  UnitRecord,
} from "@dnd/surface/surface/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import { Option } from "effect";

export function ownedChargedItemFixture(
  unitLibrary: UnitCatalog<UnitRecord>,
  options: {
    readonly destruction?: ItemDestructionPolicy;
    readonly additionalHealingEffect?: boolean;
    readonly dawnRecharge?: true;
    readonly attunement?: MagicItemAttunement;
  } = {},
) {
  const healingEffect = {
    kind: "heal_hp",
    amount: { kind: "fixed", expr: { dice: 1, dieSize: 4 } },
    target: "self",
  };
  const activation = (activationId: string, chargeCost: number) => ({
    activationId,
    poolId: "glimmer",
    chargeCost,
    activationCost: { kind: "standard_action", action: "magic" },
    condition: { kind: "holding_item" },
    phase: {
      kind: "direct",
      attachment: { kind: "self" },
      effects: options.additionalHealingEffect
        ? [healingEffect, healingEffect]
        : [healingEffect],
    },
  });
  const definition = decodeMagicItemRecordSync({
    kind: "magic_item",
    id: "synthetic_glimmer_coil",
    name: "Synthetic Glimmer Coil",
    rarity: "uncommon",
    ...(options.attunement ?? { requiresAttunement: false }),
    destruction: options.destruction ?? { kind: "none" },
    provenance: {
      kind: "synthetic-test",
      section: "Owned item replay fixture",
    },
    mechanics: {
      family: "shared_charge_pool",
      pool: {
        kind: "charge_pool",
        poolId: "glimmer",
        cap: { kind: "fixed", uses: 4 },
        ...(options.dawnRecharge !== true
          ? {}
          : {
              recharge: {
                kind: "dawn",
                regain: { kind: "fixed", expr: { dice: 1, dieSize: 3 } },
              },
            }),
      },
      activations: [
        activation("restore_spark", 1),
        activation("restore_flare", 3),
      ],
    },
  });
  const unitCatalog: UnitCatalog<UnitRecord> = {
    getUnit: (id) =>
      id === definition.id ? Option.some(definition) : unitLibrary.getUnit(id),
    listUnits: () => [...unitLibrary.listUnits(), definition],
    requireUnit: (id) =>
      id === definition.id ? definition : unitLibrary.requireUnit(id),
  };
  const first = {
    kind: "itemInstance",
    instanceId: "copy:one",
    definitionId: definition.id,
    remaining: 0,
  };
  const second = { ...first, instanceId: "copy:two", remaining: 4 };
  return { unitCatalog, first, second };
}
