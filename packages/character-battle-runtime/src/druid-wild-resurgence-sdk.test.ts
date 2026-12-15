import {
  characterBuildFeatureUnitIds,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import {
  characterSheetResources,
  characterSheetSpellSlots,
  exchangeCharacterSheetResource,
} from "@dnd/character-sheet-runtime";
import { combatantId } from "@dnd/battle-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { resourceCount, spellSlotLevel } from "@dnd/shared/types";
import { Result } from "effect";
import { expect, test } from "vitest";
import {
  characterSheet,
  levelFiveDruidWildShapeKnownFormStatBlockIds,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

function success<A, E>(result: Result.Result<A, E>): A {
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  return result.success;
}

test("a legally finalized level-five Druid earns and uses both Wild Resurgence exchanges", () => {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:wild-resurgence-sdk",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_druid"), 5),
  });
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  const featureUnitId = unitId("druid_wild_resurgence");
  expect(characterBuildFeatureUnitIds(finalized.build, unitLibrary)).toContain(
    featureUnitId,
  );
  const sheet = characterSheet({
    characterIdText: "character:wild-resurgence-sdk",
    combatantId: combatantId("druid:wild-resurgence-sdk"),
    build: finalized.build,
    initiative: 20,
    druidCircleLand: { land: "temperate" },
    druidWildShapeKnownFormStatBlockIds:
      levelFiveDruidWildShapeKnownFormStatBlockIds,
    resourceExpenditures: [
      {
        tag: "useCountResource",
        unitId: unitId("druid_wild_shape"),
        expended: resourceCount(2),
      },
    ],
  }).sheet;
  const regained = success(
    exchangeCharacterSheetResource({
      sheet,
      unitLibrary,
      featureUnitId,
      spend: { tag: "spellSlot", spellLevel: spellSlotLevel(1) },
      ownTurn: { exchangedThisTurn: false },
    }),
  );
  const resource = success(characterSheetResources(regained, unitLibrary)).find(
    (r) =>
      r.tag === "useCountResource" && r.unitId === unitId("druid_wild_shape"),
  );
  expect(resource).toMatchObject({ tag: "useCountResource", expended: 1 });
  expect(
    characterSheetSpellSlots(regained)?.find((s) => s.spellLevel === 1)
      ?.expended,
  ).toBe(1);
  const created = success(
    exchangeCharacterSheetResource({
      sheet: regained,
      unitLibrary,
      featureUnitId,
      spend: {
        tag: "classFeatureUse",
        resourceUnitId: unitId("druid_wild_shape"),
      },
    }),
  );
  expect(created.createdSpellSlots).toEqual([
    { spellLevel: 1, count: 1, expended: 0 },
  ]);
  expect(
    success(characterSheetResources(created, unitLibrary)).find(
      (r) =>
        r.tag === "useCountResource" && r.unitId === unitId("druid_wild_shape"),
    ),
  ).toMatchObject({ expended: 2 });
  expect(
    Result.isFailure(
      exchangeCharacterSheetResource({
        sheet: created,
        unitLibrary,
        featureUnitId,
        spend: {
          tag: "classFeatureUse",
          resourceUnitId: unitId("druid_wild_shape"),
        },
      }),
    ),
  ).toBe(true);
});
