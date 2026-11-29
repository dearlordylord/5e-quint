import { describe, expect, test } from "vitest";

import elvenLineageInput from "../../content/species_elf_elven_lineage.json";
import gnomishLineageInput from "../../content/species_gnome_gnomish_lineage.json";
import otherworldlyPresenceInput from "../../content/species_tiefling_otherworldly_presence.json";
import { decodeUnitRecordSync } from "./schema.ts";
import {
  speciesLineageOptionSpellGrants,
  speciesTraitSpellGrants,
  type SpeciesLineageOption,
} from "./types.ts";

function lineageOption(input: unknown, optionId: string): SpeciesLineageOption {
  const record = decodeUnitRecordSync(input);
  if (
    !("mechanics" in record) ||
    record.mechanics?.family !== "species_lineage_choice"
  ) {
    throw new Error("expected species lineage choice mechanics");
  }
  const option = record.mechanics.options.find(
    (candidate) => candidate.id === optionId,
  );
  if (option === undefined) throw new Error(`expected option ${optionId}`);
  return option;
}

describe("species trait spell grants", () => {
  test("gives a lineage option's tier spells only from the character level that reaches them", () => {
    const highElf = lineageOption(elvenLineageInput, "high_elf");
    const tierSpell = (spellId: string) => ({
      spellId,
      mode: "prepared",
      freeCasts: { count: 1, resetCadence: "long_rest" },
    });
    expect(speciesLineageOptionSpellGrants(highElf, 2)).toEqual([
      { spellId: "prestidigitation", mode: "known" },
    ]);
    expect(speciesLineageOptionSpellGrants(highElf, 5)).toEqual([
      { spellId: "prestidigitation", mode: "known" },
      tierSpell("detect_magic"),
      tierSpell("misty_step"),
    ]);
  });

  test("gives the Forest Gnome's Speak with Animals Proficiency Bonus free casts", () => {
    expect(
      speciesLineageOptionSpellGrants(
        lineageOption(gnomishLineageInput, "forest_gnome"),
        1,
      ),
    ).toEqual([
      { spellId: "minor_illusion", mode: "known" },
      {
        spellId: "speak_with_animals",
        mode: "prepared",
        freeCasts: {
          count: { kind: "proficiency_bonus" },
          resetCadence: "long_rest",
        },
      },
    ]);
  });

  test("reads a linked-ability trait's fixed spells", () => {
    const record = decodeUnitRecordSync(otherworldlyPresenceInput);
    if (
      !("mechanics" in record) ||
      record.mechanics?.family !== "species_lineage_ability_spell_access"
    ) {
      throw new Error("expected species lineage ability spell access");
    }
    expect(speciesTraitSpellGrants(record.mechanics.grants)).toEqual([
      { spellId: "thaumaturgy", mode: "known" },
    ]);
  });
});
