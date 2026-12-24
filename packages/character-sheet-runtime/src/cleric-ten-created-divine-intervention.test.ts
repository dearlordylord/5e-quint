import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import { retainCharacterSheet } from "./stored-character-sheet.ts";
import {
  castDivineIntervention,
  characterSheetId,
  characterSheetResources,
  characterSheetSpellSlots,
  completeLongRest,
  createFreshCharacterSheet,
  Hp,
  parseCharacterSheet,
  requireSuccess,
  unitLibrary,
  type CharacterSheet,
} from "./test-support.test-support.ts";

function createdCleric(level: 9 | 10): CharacterSheet {
  return requireSuccess(
    createFreshCharacterSheet({
      characterId: characterSheetId(`character:created-cleric-${level}`),
      build: createClassLevelPathBuild(
        clericLevelPathScenario,
        unitLibrary,
        level,
      ),
      unitLibrary,
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
    }),
  );
}

const intervene = (sheet: CharacterSheet, spellId: string) =>
  castDivineIntervention({ sheet, unitLibrary, spellId: unitId(spellId) });

function divineIntervention(sheet: CharacterSheet) {
  return requireSuccess(characterSheetResources(sheet, unitLibrary)).find(
    (resource) =>
      resource.tag === "useCountResource" &&
      resource.unitId === unitId("cleric_divine_intervention"),
  );
}

function savedAndLoaded(sheet: CharacterSheet): CharacterSheet {
  const saved = requireSuccess(retainCharacterSheet({ sheet, unitLibrary }));
  return requireSuccess(
    parseCharacterSheet(JSON.parse(JSON.stringify(saved)), unitLibrary),
  );
}

describe("Divine Intervention on a created Life Domain Cleric", () => {
  test("a Cleric 10 casts Mass Cure Wounds without a slot or Material components, once per Long Rest, across a save", () => {
    const cleric = createdCleric(10);
    expect(divineIntervention(cleric)).toMatchObject({ count: 1, expended: 0 });

    const cast = requireSuccess(intervene(cleric, "mass_cure_wounds"));
    expect(cast.invocation).toMatchObject({
      spellId: "mass_cure_wounds",
      spellLevel: 5,
      activationAction: "magic",
      spellSlotCost: { kind: "none" },
      materialComponentRequirement: {
        suppressesSpellMaterialComponents: true,
      },
    });
    expect(characterSheetSpellSlots(cast.sheet)).toEqual(
      characterSheetSpellSlots(cleric),
    );

    const loaded = savedAndLoaded(cast.sheet);
    expect(divineIntervention(loaded)).toMatchObject({ count: 1, expended: 1 });
    expect(intervene(loaded, "mass_cure_wounds")).toMatchObject({
      failure: {
        message: "Divine Intervention cannot be used again until a Long Rest.",
      },
    });

    const rested = requireSuccess(
      completeLongRest({ sheet: loaded, unitLibrary }),
    );
    expect(
      requireSuccess(intervene(rested, "mass_cure_wounds")).invocation,
    ).toMatchObject({ spellId: "mass_cure_wounds" });
  });

  test.each([
    { spell: "a level-6 Cleric spell", spellId: "harm" },
    { spell: "a spell outside the Cleric list", spellId: "fireball" },
  ])("a Cleric 10 cannot choose $spell", ({ spellId }) => {
    expect(intervene(createdCleric(10), spellId)).toMatchObject({
      failure: {
        message:
          "Divine Intervention requires a Cleric spell of level 5 or lower.",
      },
    });
  });

  test("a Cleric 9 has no Divine Intervention", () => {
    const cleric = createdCleric(9);
    expect(divineIntervention(cleric)).toBeUndefined();
    expect(intervene(cleric, "mass_cure_wounds")).toMatchObject({
      failure: {
        message:
          "Divine Intervention requires the Cleric Divine Intervention feature.",
      },
    });
  });
});
