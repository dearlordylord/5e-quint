import { unitId } from "@dnd/shared/game-facts";
import { expect } from "vitest";

import type { UnitCatalog } from "@dnd/character-creation-runtime";
import { completeLongRest, finishLongRest, startLongRest } from "./rests.ts";
import type { CharacterSheet } from "./sheet-types.ts";
import { retainCharacterSheet } from "./stored-character-sheet.ts";
import { success } from "./prepared-spell-rest-replacement.test-support.ts";

export function reselectFighterMastery(
  sheet: CharacterSheet,
  unitLibrary: UnitCatalog,
) {
  const original = success(
    retainCharacterSheet({
      sheet,
      unitLibrary,
    }),
  ).sheet.build.mutableFeatureSelections.find(
    (selection) => selection.kind === "weaponMastery",
  );
  if (original === undefined)
    throw new Error("Expected Fighter Weapon Mastery.");
  const replacement = [
    "weapon_longsword",
    "weapon_spear",
    "weapon_flail",
    "weapon_greataxe",
    "weapon_quarterstaff",
  ]
    .map(unitId)
    .find((id) => !original.selectedWeaponUnitIds.includes(id));
  if (replacement === undefined)
    throw new Error("Expected another eligible weapon.");
  const selectedWeaponUnitIds = [
    replacement,
    ...original.selectedWeaponUnitIds.slice(1),
  ] as const;
  const started = success(
    startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
  );
  const completion = success(
    finishLongRest({ rest: started, restedTicks: started.requiredRestTicks }),
  );
  const rested = success(
    completeLongRest({
      completion,
      unitLibrary,
      weaponMasteryReselections: [
        { featureUnitId: original.featureUnitId, selectedWeaponUnitIds },
      ],
    }),
  );
  expect(rested.build.features).not.toEqual(sheet.build.features);
  return rested;
}
