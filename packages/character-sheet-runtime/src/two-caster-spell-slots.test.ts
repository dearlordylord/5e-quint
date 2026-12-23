import {
  twoCasterBuild,
  withWizardLevel,
} from "../../character-creation-runtime/src/two-caster-build.test-support.ts";
import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import {
  Hp,
  characterSheetId,
  characterSheetPactSlots,
  characterSheetSpellSlots,
  completeLongRest,
  completeShortRest,
  rebuildCharacterSheetFixture,
  requireSuccess,
  resourceCount,
  spellSlotLevel,
  unitLibrary,
} from "./test-support.test-support.ts";

const expended = (spellLevel: number, count: number) => ({
  spellLevel: spellSlotLevel(spellLevel),
  expended: resourceCount(count),
});

describe("Character Sheet runtime / spell slots of two casting classes", () => {
  const clericWizard = withWizardLevel(twoCasterBuild("cleric", "wizard"));

  test("a Cleric 1 / Wizard 2 recovers its shared slots through rests", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:cleric-wizard"),
        build: clericWizard,
        tempHp: Hp(0),
        unitLibrary,
        spellSlotExpenditures: [expended(1, 4), expended(2, 1)],
      }),
    );
    expect(characterSheetSpellSlots(sheet)).toEqual([
      { spellLevel: 1, count: 4, expended: 4 },
      { spellLevel: 2, count: 2, expended: 1 },
    ]);

    const arcaneRecovery = (spellLevel: number) =>
      completeShortRest({
        sheet,
        unitLibrary,
        spellSlotRecoveries: [
          {
            featureUnitId: unitId("wizard_arcane_recovery"),
            refundSpellSlots: [
              {
                spellLevel: spellSlotLevel(spellLevel),
                count: resourceCount(1),
              },
            ],
          },
        ],
      });
    // Half of Wizard level 2, not of the character's three levels rounded up.
    expect(arcaneRecovery(2)).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Spell Slot recovery refund exceeds the feature's combined slot level cap.",
      },
    });
    const rested = requireSuccess(arcaneRecovery(1));
    expect(characterSheetSpellSlots(rested)).toEqual([
      { spellLevel: 1, count: 4, expended: 3 },
      { spellLevel: 2, count: 2, expended: 1 },
    ]);
    expect(
      characterSheetSpellSlots(
        requireSuccess(completeLongRest({ sheet: rested, unitLibrary })),
      ),
    ).toEqual([
      { spellLevel: 1, count: 4, expended: 0 },
      { spellLevel: 2, count: 2, expended: 0 },
    ]);
  });

  test("a sheet can't expend more than the shared slots", () => {
    expect(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:cleric-wizard"),
        build: clericWizard,
        tempHp: Hp(0),
        unitLibrary,
        spellSlotExpenditures: [expended(2, 3)],
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message: "Spell Slot state does not match build capacity for level 2.",
      },
    });
  });

  test("a Cleric 1 / Warlock 1 recovers only its Pact Slot on a Short Rest", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:cleric-warlock"),
        build: twoCasterBuild("cleric", "warlock"),
        tempHp: Hp(0),
        unitLibrary,
        spellSlotExpenditures: [expended(1, 2)],
        pactSlots: { expended: resourceCount(1) },
      }),
    );
    const rested = requireSuccess(completeShortRest({ sheet, unitLibrary }));

    expect(characterSheetSpellSlots(rested)).toEqual([
      { spellLevel: 1, count: 2, expended: 2 },
    ]);
    expect(characterSheetPactSlots(rested)).toEqual({
      slotLevel: 1,
      count: 1,
      expended: 0,
    });
  });
});
