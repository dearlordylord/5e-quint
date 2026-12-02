import { longRestPreparationSource } from "@dnd/character-creation-runtime/consumer-protocol";
import { unitId } from "@dnd/shared/game-facts";
import { Hp } from "@dnd/shared/types";
import {
  buildFor,
  unitLibrary,
} from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { characterSheetClassFeaturePreparedSpellAccessesForBuild } from "./class-feature-spells.ts";
import { success } from "./prepared-spell-rest-replacement.test-support.ts";
import { completeLongRest, finishLongRest, startLongRest } from "./rests.ts";
import { createFreshCharacterSheet } from "./sheet-lifecycle.ts";
import {
  characterSheetId,
  type CharacterSheet,
  type CharacterSheetLongRestInput,
} from "./sheet-types.ts";

import { druidWildShapeFixtureKnownFormStatBlockIds } from "./test-support.test-support.ts";

export function sheetFor(name: string, level = 1) {
  return success(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:prepared-spells"),
      build: buildFor(name, level),
      unitLibrary,
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
    }),
  );
}

export function rested(
  sheet: CharacterSheet,
  preparedSpellReplacements?: CharacterSheetLongRestInput["preparedSpellReplacements"],
  druidCircleLandChoice?: CharacterSheetLongRestInput["druidCircleLandChoice"],
) {
  const rest = success(
    startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
  );
  const completion = success(
    finishLongRest({ rest, restedTicks: rest.requiredRestTicks }),
  );
  return completeLongRest({
    completion,
    unitLibrary,
    ...(druidCircleLandChoice === undefined ? {} : { druidCircleLandChoice }),
    ...(preparedSpellReplacements === undefined
      ? {}
      : { preparedSpellReplacements }),
  });
}

export function fixture(name: string, level = 1) {
  const sheet = sheetFor(name, level);
  const spellcastingSourceUnitId = sheet.build.progression.startingClass;
  const rules = success(
    longRestPreparationSource({
      build: sheet.build,
      unitLibrary,
      sourceUnitId: spellcastingSourceUnitId,
    }),
  );
  const selected = rules.source.preparedSpells;
  const auto = characterSheetClassFeaturePreparedSpellAccessesForBuild({
    build: sheet.build,
    unitLibrary,
  }).flatMap((row) => row.spellIds);
  const [first, second] = selected;
  const [added, other] = [...rules.eligible].filter(
    (spellId) => !selected.includes(spellId) && !auto.includes(spellId),
  );
  if (
    first === undefined ||
    second === undefined ||
    added === undefined ||
    other === undefined
  )
    throw new Error(
      "Expected two selected and two additional eligible spells.",
    );
  return {
    sheet,
    selected,
    rules,
    spellcastingSourceUnitId,
    first: { removedSpellUnitId: first, addedSpellUnitId: added },
    second: { removedSpellUnitId: second, addedSpellUnitId: other },
  };
}

export function incomingPolarGrantFixture() {
  const sheet = success(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:polar-circle"),
      build: buildFor("druid", 3),
      unitLibrary,
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
      druidWildShapeKnownFormStatBlockIds:
        druidWildShapeFixtureKnownFormStatBlockIds,
      druidCircleLand: { land: "temperate" },
    }),
  );
  const spellcastingSourceUnitId = sheet.build.progression.startingClass;
  const source = success(
    longRestPreparationSource({
      build: sheet.build,
      unitLibrary,
      sourceUnitId: spellcastingSourceUnitId,
    }),
  );
  const selected = source.source.preparedSpells;
  const addedSpellUnitId = [unitId("hold_person"), unitId("fog_cloud")].find(
    (id) => source.eligible.has(id) && !selected.includes(id),
  );
  const removedSpellUnitId = selected[0];
  if (addedSpellUnitId === undefined || removedSpellUnitId === undefined) {
    throw new Error("Expected an unselected polar spell on the Druid list.");
  }
  return {
    sheet,
    spellcastingSourceUnitId,
    selected,
    replacement: { removedSpellUnitId, addedSpellUnitId },
  };
}
