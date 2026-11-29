import { describe, expect, test } from "vitest";

import fiendishLegacyInput from "../../content/species_tiefling_fiendish_legacy.json";
import gnomishLineageInput from "../../content/species_gnome_gnomish_lineage.json";
import { speciesLineageCharacterLevelGrantEffectOrdinals } from "./mechanics-graph-path.ts";
import { decodeUnitRecordSync } from "./schema.ts";
import type { SpeciesLineageChoiceMechanics } from "./types.ts";

function lineageMechanics(input: unknown): SpeciesLineageChoiceMechanics {
  const record = decodeUnitRecordSync(input);
  if (
    !("mechanics" in record) ||
    record.mechanics?.family !== "species_lineage_choice"
  ) {
    throw new Error("expected species lineage choice mechanics");
  }
  return record.mechanics;
}

describe("species lineage character-level grant effect ordinals", () => {
  test("numbers every option's tiers after one level 1 effect per option", () => {
    // Three legacies, each with level 3 and level 5 tiers.
    expect(
      speciesLineageCharacterLevelGrantEffectOrdinals(
        lineageMechanics(fiendishLegacyInput),
      ),
    ).toEqual([4, 5, 6, 7, 8, 9]);
  });

  test("has no tier ordinals for a lineage without character-level grants", () => {
    expect(
      speciesLineageCharacterLevelGrantEffectOrdinals(
        lineageMechanics(gnomishLineageInput),
      ),
    ).toEqual([]);
  });
});
