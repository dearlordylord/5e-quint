import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { warlockLevelPathScenario } from "../../character-creation-runtime/src/warlock-level-path-scenario.test-support.ts";
import { retainCharacterSheet } from "./stored-character-sheet.ts";
import {
  castContactPatron,
  characterSheetClassFeaturePreparedSpellAccessesForBuild,
  characterSheetId,
  characterSheetPactSlots,
  characterSheetPassiveDefenseProjection,
  characterSheetResources,
  completeLongRest,
  completeShortRest,
  createFreshCharacterSheet,
  Hp,
  parseCharacterSheet,
  requireSuccess,
  unitLibrary,
  type CharacterSheet,
  type CharacterSheetInput,
} from "./test-support.test-support.ts";

function createdWarlock(
  level: 9 | 10,
  sheetInput: Pick<CharacterSheetInput, "fiendishResilience"> = {},
) {
  return createFreshCharacterSheet({
    characterId: characterSheetId(`character:created-warlock-${level}`),
    build: createClassLevelPathBuild(
      warlockLevelPathScenario,
      unitLibrary,
      level,
    ),
    unitLibrary,
    tempHp: Hp(0),
    hitPointMaximumReduction: Hp(0),
    conditions: [],
    ...sheetInput,
  });
}

function savedAndLoaded(sheet: CharacterSheet): CharacterSheet {
  const saved = requireSuccess(retainCharacterSheet({ sheet, unitLibrary }));
  return requireSuccess(
    parseCharacterSheet(JSON.parse(JSON.stringify(saved)), unitLibrary),
  );
}

const contactPatronUse = (sheet: CharacterSheet) =>
  requireSuccess(characterSheetResources(sheet, unitLibrary)).find(
    (resource) =>
      resource.tag === "spellAccessFreeCast" &&
      resource.sourceUnitId === unitId("warlock_contact_patron"),
  );

const resistances = (sheet: CharacterSheet) =>
  requireSuccess(characterSheetPassiveDefenseProjection({ sheet, unitLibrary }))
    .damageResistances;

describe("Contact Patron on a created Fiend Warlock 9", () => {
  test("Contact Other Plane is always prepared and cast without a slot, with the save won, once per Long Rest, across a save", () => {
    // SRD 5.2.1 classes.md:9010-9014.
    const warlock = requireSuccess(createdWarlock(9));
    expect(
      characterSheetClassFeaturePreparedSpellAccessesForBuild({
        build: warlock.build,
        unitLibrary,
      }),
    ).toEqual(
      expect.arrayContaining([
        {
          sourceUnitId: unitId("warlock_contact_patron"),
          spellIds: ["contact_other_plane"],
        },
      ]),
    );
    expect(contactPatronUse(warlock)).toMatchObject({ count: 1, expended: 0 });

    const cast = requireSuccess(
      castContactPatron({ sheet: warlock, unitLibrary }),
    );
    expect(cast.invocation).toMatchObject({
      spellId: "contact_other_plane",
      spellLevel: 5,
      spellSlotCost: { kind: "none" },
      savingThrow: {
        ability: "int",
        outcome: "automatic_success",
        scope: "patron_contact",
      },
    });
    expect(characterSheetPactSlots(cast.sheet)).toEqual(
      characterSheetPactSlots(warlock),
    );

    const loaded = savedAndLoaded(cast.sheet);
    expect(contactPatronUse(loaded)).toMatchObject({ count: 1, expended: 1 });
    const refused = {
      failure: {
        message: "Contact Patron cannot be used again until a Long Rest.",
      },
    };
    expect(castContactPatron({ sheet: loaded, unitLibrary })).toMatchObject(
      refused,
    );
    const shortRested = requireSuccess(
      completeShortRest({ sheet: loaded, unitLibrary }),
    );
    expect(
      castContactPatron({ sheet: shortRested, unitLibrary }),
    ).toMatchObject(refused);

    const longRested = requireSuccess(
      completeLongRest({ sheet: shortRested, unitLibrary }),
    );
    expect(
      requireSuccess(castContactPatron({ sheet: longRested, unitLibrary }))
        .invocation,
    ).toMatchObject({ spellId: "contact_other_plane" });
  });
});

describe("Fiendish Resilience on a created Fiend Warlock 10", () => {
  test("the sheet needs the damage type, and a Warlock 9 has none to choose", () => {
    expect(createdWarlock(10)).toMatchObject({
      failure: [{ code: "fiendishResilienceInvalid" }],
    });
    expect(
      createdWarlock(9, { fiendishResilience: { damageType: "fire" } }),
    ).toMatchObject({ failure: [{ code: "fiendishResilienceInvalid" }] });
  });

  test("a rest's new choice replaces the old resistance, never Force, and a save keeps it", () => {
    // SRD 5.2.1 classes.md:9788-9790.
    const warlock = requireSuccess(
      createdWarlock(10, { fiendishResilience: { damageType: "fire" } }),
    );
    expect(resistances(warlock)).toEqual(["fire"]);

    const shortRested = requireSuccess(
      completeShortRest({
        sheet: warlock,
        unitLibrary,
        fiendishResilienceDamageType: "cold",
      }),
    );
    expect(resistances(shortRested)).toEqual(["cold"]);
    expect(
      completeShortRest({
        sheet: shortRested,
        unitLibrary,
        fiendishResilienceDamageType: "force",
      }),
    ).toMatchObject({
      failure: {
        message:
          "Fiendish Resilience damage type must be a non-Force damage type.",
      },
    });
    const keptOnRest = requireSuccess(
      completeShortRest({ sheet: shortRested, unitLibrary }),
    );
    expect(resistances(keptOnRest)).toEqual(["cold"]);

    const longRested = requireSuccess(
      completeLongRest({
        sheet: keptOnRest,
        unitLibrary,
        fiendishResilienceDamageType: "psychic",
      }),
    );
    expect(resistances(longRested)).toEqual(["psychic"]);
    expect(resistances(savedAndLoaded(longRested))).toEqual(["psychic"]);
  });
});
