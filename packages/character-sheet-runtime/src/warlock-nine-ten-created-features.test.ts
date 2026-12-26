import { unitId } from "@dnd/shared/game-facts";
import { DAMAGE_TYPES } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  advanceClassLevelPathBuild,
  createClassLevelPathBuild,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { warlockLevelPathScenario } from "../../character-creation-runtime/src/warlock-level-path-scenario.test-support.ts";
import { fiendishResilienceDamageTypeChoicesForBuild } from "./index.ts";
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

const createdBuild = (level: 9 | 10) =>
  createClassLevelPathBuild(warlockLevelPathScenario, unitLibrary, level);

type FirstChoice = Pick<CharacterSheetInput, "fiendishResilience">;

const sheetOf = (
  build: CharacterSheetInput["build"],
  firstChoice: FirstChoice = {},
) =>
  createFreshCharacterSheet({
    characterId: characterSheetId("character:warlock"),
    build,
    unitLibrary,
    tempHp: Hp(0),
    hitPointMaximumReduction: Hp(0),
    conditions: [],
    ...firstChoice,
  });

const createdWarlock = (level: 9 | 10, firstChoice?: FirstChoice) =>
  sheetOf(createdBuild(level), firstChoice);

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
  test("a Warlock 10 advanced from 9 without a type has none until a rest chooses one, and then resists what a created one resists", () => {
    // The level gain chooses the first type (A189); this sheet leaves it out.
    // Later types are chosen "whenever you finish a Short or Long Rest"
    // (classes.md:9790).
    const ten = requireSuccess(
      advanceClassLevelPathBuild(
        warlockLevelPathScenario,
        unitLibrary,
        createdBuild(9),
        10,
      ),
    );
    const advanced = requireSuccess(sheetOf(ten));
    expect(resistances(advanced)).toEqual([]);
    expect(completeShortRest({ sheet: advanced, unitLibrary })).toMatchObject({
      failure: {
        message:
          "Fiendish Resilience requires a damage type when its first rest ends.",
      },
    });

    const rested = requireSuccess(
      completeShortRest({
        sheet: advanced,
        unitLibrary,
        fiendishResilienceDamageType: "fire",
      }),
    );
    const created = requireSuccess(
      createdWarlock(10, { fiendishResilience: { damageType: "fire" } }),
    );
    expect(resistances(rested)).toEqual(["fire"]);
    expect(resistances(created)).toEqual(["fire"]);
  });

  test("the choices are every type but Force, and a Warlock 9 has none to choose", () => {
    const choices = (level: 9 | 10) =>
      fiendishResilienceDamageTypeChoicesForBuild({
        build: createdBuild(level),
        unitLibrary,
      });
    expect(choices(9)).toEqual(Result.succeed(undefined));
    expect(new Set(requireSuccess(choices(10)))).toEqual(
      new Set(DAMAGE_TYPES.filter((damageType) => damageType !== "force")),
    );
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
