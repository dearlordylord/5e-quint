import { unitId } from "@dnd/shared/game-facts";
import { MagicItemAttunementSchema } from "@dnd/surface/surface/schema";
import { Result, Schema } from "effect";
import { expect, test } from "vitest";
import {
  completeShortRest,
  finishShortRest,
  interruptShortRest,
  startShortRest,
} from "./index.ts";
import {
  CHARACTER_SHEET_REST_ACTIVITY_INTERRUPTION_VALUES,
  CHARACTER_SHEET_SHORT_REST_TICKS,
} from "./sheet-types.ts";
import {
  DieRollResult,
  Hp,
  characterSheetCurrentHp,
  characterSheetId,
  elapsedTimeTicks,
  rebuildCharacterSheetFixture,
  requireSuccess,
  unitLibrary,
  wizardBuild,
} from "./test-support.test-support.ts";

test("typed item prerequisite and ordinary Short Rest completion and interruption", () => {
  const decodeAttunement = Schema.decodeUnknownResult(
    MagicItemAttunementSchema,
    {
      onExcessProperty: "error",
    },
  );
  const wizardPrerequisite = { kind: "class_list", classes: ["wizard"] };
  const attunement = {
    requiresAttunement: true,
    attunementRestriction: wizardPrerequisite,
  };
  expect(requireSuccess(decodeAttunement(attunement))).toEqual(attunement);
  expect(
    Result.isFailure(
      decodeAttunement({ ...attunement, requiresAttunement: false }),
    ),
  ).toBe(true);
  expect(
    Result.isFailure(
      decodeAttunement({
        ...attunement,
        attunementRestriction: { kind: "class_list", classes: [] },
      }),
    ),
  ).toBe(true);

  const startingHp = Hp(7);
  const sheet = requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:attunement-prerequisite"),
      build: wizardBuild({ wizardAdvancements: 1 }),
      currentHp: startingHp,
      tempHp: Hp(0),
      unitLibrary,
    }),
  );
  expect(CHARACTER_SHEET_REST_ACTIVITY_INTERRUPTION_VALUES).toEqual([
    "rollInitiative",
    "castNonCantripSpell",
    "takeDamage",
  ]);
  for (const interruption of CHARACTER_SHEET_REST_ACTIVITY_INTERRUPTION_VALUES) {
    const rest = requireSuccess(startShortRest({ sheet }));
    const outcome = interruptShortRest({ rest, interruption });
    expect(outcome.tag).toBe("shortRestInterruptedNoBenefit");
    expect(outcome.interruption).toBe(interruption);
    expect(outcome.sheet).toBe(sheet);
  }

  const rest = requireSuccess(startShortRest({ sheet }));
  const earlyCompletion = finishShortRest({
    rest,
    restedTicks: elapsedTimeTicks(Number(CHARACTER_SHEET_SHORT_REST_TICKS) - 1),
  });
  expect(Result.isFailure(earlyCompletion)).toBe(true);
  const completion = requireSuccess(
    finishShortRest({ rest, restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS }),
  );
  const rested = requireSuccess(
    completeShortRest({
      completion,
      unitLibrary,
      spendHitDice: [
        { classUnitId: unitId("class_wizard"), roll: DieRollResult(4) },
      ],
    }),
  );
  expect(characterSheetCurrentHp(rested)).toBeGreaterThan(startingHp);
});
