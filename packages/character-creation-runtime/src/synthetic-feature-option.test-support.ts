import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import type { UnitRecord } from "@dnd/surface/surface/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import { Option } from "effect";

/** The option id of the synthetic on-hit option added to Divine Order. */
export const SYNTHETIC_STRIKE_OPTION_ID = "synthetic_strike";

/** The option id of the synthetic cantrip damage option added to Divine Order. */
export const SYNTHETIC_CANTRIP_OPTION_ID = "synthetic_cantrip";

/**
 * A catalog whose Divine Order also offers two synthetic options: an on-hit
 * option (once on each of your turns, a weapon hit on a creature deals 1d8
 * extra necrotic or radiant damage) and a cantrip damage option (Cleric
 * cantrips add the Wisdom modifier to their damage). Creation retains either
 * on the build and the battle runs it.
 */
export function syntheticStrikeOptionCatalog(unitLibrary: UnitCatalog) {
  const divineOrderId = authoredUnitId("cleric_divine_order");
  const divineOrder = unitLibrary.requireUnit(divineOrderId);
  if (
    divineOrder.kind !== "class_feature" ||
    divineOrder.mechanics.family !== "class_feature_acquisition_choice"
  ) {
    throw new Error("Divine Order must be an acquisition choice.");
  }
  const chosenFeature = {
    ...divineOrder,
    provenance: {
      kind: "synthetic-test",
      section: "synthetic on-hit acquisition option",
    },
    mechanics: {
      ...divineOrder.mechanics,
      options: [
        ...divineOrder.mechanics.options,
        {
          id: SYNTHETIC_STRIKE_OPTION_ID,
          displayName: "Synthetic Strike",
          mechanics: {
            family: "on_hit_trigger",
            trigger: {
              kind: "attack_outcome",
              on: "attack_hit",
              filter: {
                anyOf: [
                  {
                    attackSource: "weapon",
                    target: "creature",
                    turn: "your_turn",
                  },
                ],
              },
            },
            optional: true,
            usageLimit: { kind: "once_per_turn" },
            effect: {
              kind: "add_attack_damage_dice",
              damageType: {
                kind: "choose_one_from",
                options: ["necrotic", "radiant"],
              },
              dice: {
                kind: "class_level_table",
                dieSize: 8,
                dice: [{ atLevel: 1, count: 1 }],
              },
            },
          },
        },
        {
          id: SYNTHETIC_CANTRIP_OPTION_ID,
          displayName: "Synthetic Cantrip",
          mechanics: {
            family: "class_cantrip_damage_ability_modifier",
            cantripSourceClassName: "cleric",
            ability: "wis",
          },
        },
      ],
    },
  } satisfies UnitRecord;
  const catalog: UnitCatalog = {
    getUnit: (id) =>
      id === divineOrderId
        ? Option.some(chosenFeature)
        : unitLibrary.getUnit(id),
    listUnits: () => unitLibrary.listUnits(),
    requireUnit: (id) =>
      id === divineOrderId ? chosenFeature : unitLibrary.requireUnit(id),
  };
  return { divineOrderId, divineOrder: chosenFeature, catalog };
}
