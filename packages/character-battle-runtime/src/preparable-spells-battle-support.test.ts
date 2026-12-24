import { spellBattleSupport } from "@dnd/battle-runtime/consumer-protocol";
import { CHARACTER_CREATION_SUPPORT_PROFILE } from "@dnd/character-creation-runtime";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { expect, test } from "vitest";
import { unitLibrary } from "./sdk-integration.test-support.ts";

function preparedSpellLevels(
  unit: UnitRecord,
  classLevel: number,
): readonly number[] {
  if (unit.kind !== "class" || unit.spellcasting === undefined) return [];
  const { spellcasting } = unit;
  if (spellcasting.kind === "pact_magic_spellcasting_creation") {
    return spellcasting.pactMagicProgression.flatMap((row) =>
      row.atLevel === classLevel ? [row.pactSlotLevel] : [],
    );
  }
  if (!("spellcastingProgression" in spellcasting)) {
    throw new Error(`Expected a spell slot table for ${unit.id}.`);
  }
  return spellcasting.spellcastingProgression.flatMap((row) =>
    row.atLevel === classLevel
      ? row.spellSlots.map(({ spellLevel }) => spellLevel)
      : [],
  );
}

// A refused spell rejects the whole battle start, while a spell that no
// procedure claims is only not offered. The Bard also prepares spells of other
// classes' lists, so this takes the spells of every list, up to the highest
// spell level that a supported class prepares.
test("battle refuses no spell that a supported class can prepare", () => {
  const highestPreparedSpellLevel = Math.max(
    ...CHARACTER_CREATION_SUPPORT_PROFILE.progressionCapabilities.classLevelFrontiers.flatMap(
      ({ classUnitId, throughClassLevel }) =>
        preparedSpellLevels(
          unitLibrary.requireUnit(classUnitId),
          throughClassLevel,
        ),
    ),
  );
  const spells = unitLibrary
    .listUnits()
    .flatMap((unit) =>
      unit.kind === "spell" && unit.mechanics.level <= highestPreparedSpellLevel
        ? [unit]
        : [],
    );
  expect(spells).not.toEqual([]);

  expect(
    spells.flatMap(({ id, mechanics }) =>
      spellBattleSupport(mechanics).tag === "rejected" ? [id] : [],
    ),
  ).toEqual([]);
});
