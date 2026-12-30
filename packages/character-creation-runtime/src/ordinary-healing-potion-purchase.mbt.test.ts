// Finalized-equipment parity only: not a creation UI or potion-consumption model.
import { unitId } from "@dnd/shared/game-facts";
import { abilityScore } from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { defineDriver, stateCheck } from "@firfi/quint-connect";
import { Result } from "effect";
import { expect, it } from "vitest";
import { z } from "zod";
import { finalizedBuildEquipment } from "./finalization.ts";
import { unitSource } from "./hole-factories.ts";
import { classUnitId } from "./character-progression-types.ts";
import {
  creationChoiceOptionId,
  type FinalizedCharacterSelections,
} from "./types.ts";

const catalog = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalog.tag !== "ok") throw new Error("Expected the SRD catalog.");
const unitLibrary = catalog.catalog;
const projectionSchema = z.object({
  accepted: z.boolean(),
  remainder: z.coerce.number(),
  instances: z.coerce.number(),
  unique: z.boolean(),
  oneCharge: z.boolean(),
});
type Projection = z.infer<typeof projectionSchema>;
function purchase(quantity: number): Projection {
  const selections = {
    progression: {
      startingClass: classUnitId(unitId("class_fighter")),
      advancements: [],
    },
    background: unitId("background_soldier"),
    species: unitId("species_orc"),
    abilityScoreGeneration: {
      method: "standardArray",
      assignedScores: {
        str: abilityScore(15),
        dex: abilityScore(14),
        con: abilityScore(13),
        int: abilityScore(12),
        wis: abilityScore(10),
        cha: abilityScore(8),
      },
    },
    backgroundAbilityScoreIncrease: { kind: "oneEach" },
    languages: ["Common", "Dwarvish", "Goblin"],
    alignment: { order: "neutral", morality: "neutral" },
    choices: [
      {
        kind: "unitChoice",
        source: unitSource(unitId("class_fighter"), "class_equipment_choice"),
        options: [{ optionId: creationChoiceOptionId("option_c") }],
      },
      {
        kind: "unitChoice",
        source: unitSource(
          unitId("background_soldier"),
          "background_equipment_choice",
        ),
        options: [{ optionId: creationChoiceOptionId("option_b") }],
      },
    ],
    equipment: {
      selectedUnitIds: Array.from({ length: quantity }, () =>
        unitId("potion_of_healing"),
      ),
    },
  } satisfies FinalizedCharacterSelections;
  const result = finalizedBuildEquipment(selections, unitLibrary);
  if (Result.isFailure(result)) {
    expect(result.failure).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          cause: expect.objectContaining({
            tag: "startingCurrencyInsufficientForEquipmentPurchases",
          }),
        }),
      ]),
    );
    return {
      accepted: false,
      remainder: -1,
      instances: 0,
      unique: true,
      oneCharge: true,
    };
  }
  const instances = result.success.owned.filter(
    (item) => item.kind === "itemInstance",
  );
  return {
    accepted: true,
    remainder: Number(result.success.startingEquipmentCurrencyRemainderCp),
    instances: instances.length,
    unique:
      new Set(instances.map((item) => item.instanceId)).size ===
      instances.length,
    oneCharge: instances.every(
      (item) =>
        item.definitionId === "potion_of_healing" && item.remaining === 1,
    ),
  };
}
const schema = {
  init: {},
  do0: {},
  do1: {},
  do2: {},
  do3: {},
  do4: {},
  do5: {},
} as const;
function driver() {
  return defineDriver(schema, () => {
    let current = purchase(0);
    return {
      init: () => {
        current = purchase(0);
      },
      do0: () => {
        current = purchase(0);
      },
      do1: () => {
        current = purchase(1);
      },
      do2: () => {
        current = purchase(2);
      },
      do3: () => {
        current = purchase(3);
      },
      do4: () => {
        current = purchase(4);
      },
      do5: () => {
        current = purchase(5);
      },
      getState: () => current,
    };
  });
}
it(
  "ordinary healing potion finalization follows authored price, affordability and distinct one-charge ownership",
  async () => {
    await runMbt({
      spec: mbtSpecPath(
        import.meta.dirname,
        "ordinary-healing-potion-purchase.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: driver(),
      maxSteps: 8,
      stateCheck: stateCheck(
        (raw: unknown) =>
          z.object({ qState: projectionSchema }).parse(raw).qState,
        (runtime, model) => {
          expect(runtime).toEqual(model);
          return true;
        },
      ),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
