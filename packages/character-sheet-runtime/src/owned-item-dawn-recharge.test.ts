import {
  DawnOccurrenceIdSchema,
  decodeStoredCharacterBuild,
  retainCharacterBuild,
} from "@dnd/character-creation-runtime";
import { unitId } from "@dnd/shared/game-facts";
import {
  DieRollResult,
  Hp,
  OwnedItemInstanceIdSchema,
  resourceCount,
} from "@dnd/shared/types";
import { type FilledHoleValue } from "@dnd/shared-algebras/runtime-hole-algebra";
import { decodeMagicItemRecordSync } from "@dnd/surface/surface/schema";
import { Option, Schema } from "effect";
import { expect, test } from "vitest";

import { ownedChargedItemFixture } from "../../character-creation-runtime/src/owned-charged-item.test-support.ts";
import {
  buildFor,
  unitLibrary,
} from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  applyCharacterSheetOwnedItemDawnRecharge,
  createFreshCharacterSheet,
  discoverCharacterSheetOwnedItemDawnRecharge,
  parseCharacterSheet,
  retainCharacterSheet,
  type CharacterSheet,
  type CharacterSheetOwnedItemDawnRechargeHole,
  type CheckedDawnOccurrence,
} from "./index.ts";
import { success } from "./prepared-spell-rest-replacement.test-support.ts";
import { characterSheetId } from "./sheet-types.ts";

const occurrenceId = Schema.decodeUnknownSync(DawnOccurrenceIdSchema);
const dawn: CheckedDawnOccurrence = {
  origin: "localDawn",
  occurrenceId: occurrenceId("table:dawn:one"),
};
const substitute: CheckedDawnOccurrence = {
  origin: "gmSubstitute",
  occurrenceId: occurrenceId("table:substitute:two"),
};

function fixture(characterClass: "fighter" | "wizard") {
  const { unitCatalog, first, second } = ownedChargedItemFixture(unitLibrary, {
    dawnRecharge: true,
  });
  const build = buildFor(characterClass, 1);
  const stored = success(
    retainCharacterBuild({ build, unitLibrary: unitCatalog }),
  );
  const { equipment } = success(
    decodeStoredCharacterBuild({
      ...stored,
      equipment: {
        ...stored.equipment,
        owned: [...stored.equipment.owned, first, second],
      },
    }),
  );
  const copies = equipment.owned.filter((item) => item.kind === "itemInstance");
  expect(copies).toHaveLength(2);
  const [firstCopy, secondCopy] = copies;
  if (firstCopy === undefined || secondCopy === undefined) {
    throw new Error("Expected two owned copies.");
  }
  const sheet = success(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:owned-item-dawn"),
      build: { ...build, equipment: { ...build.equipment, ...equipment } },
      hitPointMaximumReduction: Hp(0),
      tempHp: Hp(0),
      conditions: [],
      unitLibrary: unitCatalog,
    }),
  );
  return { sheet, unitLibrary: unitCatalog, firstCopy, secondCopy };
}

function rolled(
  hole: CharacterSheetOwnedItemDawnRechargeHole,
  value: number,
): FilledHoleValue {
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [{ results: [DieRollResult(value)] }],
  };
}

test("Sheet requires the exact copy, pool, and occurrence roll reference", () => {
  const { sheet, unitLibrary, firstCopy, secondCopy } = fixture("fighter");
  const input = {
    sheet,
    unitLibrary,
    instanceId: firstCopy.instanceId,
    occurrence: dawn,
  };
  const { hole } = success(discoverCharacterSheetOwnedItemDawnRecharge(input));
  expect(hole.expr).toEqual({ dice: 1, dieSize: 3 });
  const forSecondCopy = success(
    discoverCharacterSheetOwnedItemDawnRecharge({
      ...input,
      instanceId: secondCopy.instanceId,
    }),
  ).hole;
  const forSubstitute = success(
    discoverCharacterSheetOwnedItemDawnRecharge({
      ...input,
      occurrence: substitute,
    }),
  ).hole;
  const definition = unitLibrary.requireUnit(firstCopy.definitionId);
  if (
    definition.kind !== "magic_item" ||
    !("mechanics" in definition) ||
    definition.mechanics.family !== "shared_charge_pool"
  ) {
    throw new Error("Expected the shared charge pool fixture.");
  }
  const otherPoolId = "other_glimmer";
  const otherDefinition = decodeMagicItemRecordSync({
    ...definition,
    mechanics: {
      ...definition.mechanics,
      pool: { ...definition.mechanics.pool, poolId: otherPoolId },
      activations: definition.mechanics.activations.map((activation) => ({
        ...activation,
        poolId: otherPoolId,
      })),
    },
  });
  const forOtherPool = success(
    discoverCharacterSheetOwnedItemDawnRecharge({
      ...input,
      unitLibrary: {
        ...unitLibrary,
        getUnit: (id) =>
          id === otherDefinition.id
            ? Option.some(otherDefinition)
            : unitLibrary.getUnit(id),
      },
    }),
  ).hole;

  const save = JSON.stringify(
    success(retainCharacterSheet({ sheet, unitLibrary })),
  );
  const invalidFills = [
    {},
    {
      fill: {
        kind: "savingThrowOutcome",
        holeId: hole.holeId,
        value: [],
      },
    },
    { fill: rolled(forSecondCopy, 1) },
    { fill: rolled(forOtherPool, 1) },
    { fill: rolled(forSubstitute, 1) },
  ] satisfies readonly { readonly fill?: FilledHoleValue }[];
  for (const fill of invalidFills) {
    expect(
      applyCharacterSheetOwnedItemDawnRecharge({ ...input, ...fill }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalidOwnedItemDawnRechargeFill",
        expectedHoleId: hole.holeId,
      },
    });
  }
  expect(
    applyCharacterSheetOwnedItemDawnRecharge({
      ...input,
      fill: rolled(hole, 4),
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: { tag: "invalidOwnedItemDawnRechargeRoll" },
  });
  expect(
    JSON.stringify(success(retainCharacterSheet({ sheet, unitLibrary }))),
  ).toBe(save);
  expect(
    success(
      applyCharacterSheetOwnedItemDawnRecharge({
        ...input,
        fill: rolled(hole, 1),
      }),
    ).build.equipment.owned,
  ).toContainEqual({
    ...firstCopy,
    remaining: resourceCount(1),
    dawnRecharge: {
      poolId: "glimmer",
      consumedOccurrenceIds: [dawn.occurrenceId],
    },
  });
});

test("Sheet saves per-copy consumption, including at full cap, and rejects restored replay", () => {
  const { sheet, unitLibrary, firstCopy, secondCopy } = fixture("wizard");
  const first = {
    unitLibrary,
    instanceId: firstCopy.instanceId,
    occurrence: dawn,
  };
  const second = {
    unitLibrary,
    instanceId: secondCopy.instanceId,
    occurrence: dawn,
  };
  const firstHole = success(
    discoverCharacterSheetOwnedItemDawnRecharge({ ...first, sheet }),
  ).hole;
  const firstFill = rolled(firstHole, 3);
  const firstRecharged = success(
    applyCharacterSheetOwnedItemDawnRecharge({
      ...first,
      sheet,
      fill: firstFill,
    }),
  );
  expect(firstRecharged.build.equipment.owned).toContainEqual(secondCopy);

  const secondHole = success(
    discoverCharacterSheetOwnedItemDawnRecharge({
      ...second,
      sheet: firstRecharged,
    }),
  ).hole;
  const secondFill = rolled(secondHole, 3);
  const both = success(
    applyCharacterSheetOwnedItemDawnRecharge({
      ...second,
      sheet: firstRecharged,
      fill: secondFill,
    }),
  );
  expect(both.build.equipment.owned).toContainEqual({
    ...secondCopy,
    dawnRecharge: {
      poolId: "glimmer",
      consumedOccurrenceIds: [dawn.occurrenceId],
    },
  });

  const later = { ...first, sheet: both, occurrence: substitute };
  const laterHole = success(
    discoverCharacterSheetOwnedItemDawnRecharge(later),
  ).hole;
  const resolved = success(
    applyCharacterSheetOwnedItemDawnRecharge({
      ...later,
      fill: rolled(laterHole, 3),
    }),
  );
  expect(resolved.build.equipment.owned).toContainEqual({
    ...firstCopy,
    remaining: resourceCount(4),
    dawnRecharge: {
      poolId: "glimmer",
      consumedOccurrenceIds: [substitute.occurrenceId, dawn.occurrenceId],
    },
  });

  const saved: unknown = JSON.parse(
    JSON.stringify(
      success(retainCharacterSheet({ sheet: resolved, unitLibrary })),
    ),
  );
  const restored = success(parseCharacterSheet(saved, unitLibrary));
  expect(restored).toEqual(resolved);

  // Model a later expenditure on the already restored physical copy.
  const owned = restored.build.equipment.owned.map((item) =>
    item.kind === "itemInstance" && item.instanceId === secondCopy.instanceId
      ? { ...item, remaining: resourceCount(1) }
      : item,
  );
  const spentSave = success(
    retainCharacterSheet({ sheet: restored, unitLibrary }),
  );
  const spent = success(
    parseCharacterSheet(
      {
        ...spentSave,
        sheet: {
          ...spentSave.sheet,
          build: {
            ...spentSave.sheet.build,
            equipment: { ...spentSave.sheet.build.equipment, owned },
          },
        },
      },
      unitLibrary,
    ),
  );
  const replayCases = [
    { ...first, sheet: restored, fill: firstFill },
    { ...second, sheet: spent, fill: secondFill },
  ] satisfies readonly {
    readonly sheet: CharacterSheet;
    readonly fill: FilledHoleValue;
  }[];
  for (const replay of replayCases) {
    const failure = {
      _tag: "Failure",
      failure: {
        tag: "ownedItemDawnOccurrenceConsumed",
        instanceId: replay.instanceId,
        occurrenceId: dawn.occurrenceId,
      },
    };
    expect(discoverCharacterSheetOwnedItemDawnRecharge(replay)).toMatchObject(
      failure,
    );
    expect(applyCharacterSheetOwnedItemDawnRecharge(replay)).toMatchObject(
      failure,
    );
  }
});

test("a wand regains 1d6 plus 1 charges at dawn, up to its cap", () => {
  const instanceId = OwnedItemInstanceIdSchema.make("wand:dawn");
  const build = buildFor("fighter", 1);
  const wandWith = (charges: number) =>
    success(
      createFreshCharacterSheet({
        characterId: characterSheetId("character:wand-dawn"),
        build: {
          ...build,
          equipment: {
            ...build.equipment,
            owned: [
              ...build.equipment.owned,
              {
                kind: "itemInstance",
                instanceId,
                definitionId: unitId("magic_item_wand_of_magic_missiles"),
                remaining: resourceCount(charges),
              },
            ],
          },
        },
        hitPointMaximumReduction: Hp(0),
        tempHp: Hp(0),
        conditions: [],
        unitLibrary,
      }),
    );
  const chargesAfterDawn = (charges: number, face: number) => {
    const input = {
      sheet: wandWith(charges),
      unitLibrary,
      instanceId,
      occurrence: dawn,
    };
    const { hole } = success(
      discoverCharacterSheetOwnedItemDawnRecharge(input),
    );
    expect(hole.expr).toEqual({ dice: 1, dieSize: 6, flat: 1 });
    const { owned } = success(
      applyCharacterSheetOwnedItemDawnRecharge({
        ...input,
        fill: rolled(hole, face),
      }),
    ).build.equipment;
    return owned.flatMap((item) =>
      item.kind === "itemInstance" ? [item.remaining] : [],
    );
  };
  expect(chargesAfterDawn(0, 1)).toEqual([2]);
  expect(chargesAfterDawn(2, 3)).toEqual([6]);
  expect(chargesAfterDawn(5, 6)).toEqual([7]);
});
