import { abilityModifier, proficiencyBonus } from "@dnd/shared/types";
import type { CharacterBattleCombatantInit } from "./index.ts";
import {
  hellishRebukeUnitId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

type CharacterInit = Extract<
  CharacterBattleCombatantInit["creatureInit"],
  { readonly kind: "character" }
>;
type Spellcasting = NonNullable<CharacterInit["spellcasting"]>;

/** A level 3 Wizard who has Hellish Rebuke from the Fiendish Legacy trait only. */
export function infernalTiefling(spellSlots: Spellcasting["spellSlots"]) {
  const legacy = unitLibrary.requireUnit("species_tiefling_fiendish_legacy");
  if (legacy.kind !== "species_trait")
    throw new Error("Expected the Fiendish Legacy species trait.");
  const spell = spellRecord(hellishRebukeUnitId);
  const classLevels: CharacterInit["classLevels"] = [
    { className: "wizard", level: 3 },
  ];
  const characterUnitRefs: CharacterInit["characterUnitRefs"] = [
    { unit: legacy, supportProfiles: [] },
  ];
  const resources: CharacterInit["resources"] = [
    {
      unit: legacy,
      spellAccessFreeCast: { spellId: spell.id, count: 1 },
      usesRemaining: 1,
    },
  ];
  const spellcasting: Spellcasting = {
    spellcastingSource: {
      tag: "classSpellcasting",
      className: "wizard",
      abilityModifier: abilityModifier(3),
    },
    proficiencyBonus: proficiencyBonus(2),
    canCastSpells: true,
    cantrips: [],
    preparedSpells: [],
    featurePreparedSpells: [],
    spellAccesses: [
      {
        source: {
          tag: "speciesTrait",
          sourceUnit: legacy,
          grantSelection: {
            tag: "lineageOption",
            lineageOptionId: "infernal",
          },
        },
        spellcastingAbilityModifier: 3,
        cantrips: [spellRecord("fire_bolt")],
        alwaysPreparedSpells: [spell],
      },
    ],
    spellbookRitualSpellAccesses: [],
    invocationSpellAccesses: [],
    spellSlots,
  };
  return { classLevels, characterUnitRefs, resources, spellcasting };
}
