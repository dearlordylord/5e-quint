import {
  characterLevel,
  proficiencyBonusForCharacterLevel,
} from "@dnd/shared/types";
import { classSpellListForSpellcastingClassRecord } from "@dnd/surface/surface/unit-catalog";
import {
  testCharacterD20Statistics,
  unitLibrary,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

export function magicInitiateShieldForTest() {
  const wizard = unitLibrary.requireUnit("class_wizard");
  const feat = unitLibrary.requireUnit("feat_magic_initiate_wizard");
  if (
    wizard.kind !== "class" ||
    wizard.className !== "wizard" ||
    wizard.spellcasting?.kind !== "wizard_spellcasting_creation" ||
    feat.kind !== "feat"
  ) {
    throw new Error("Expected Wizard and Magic Initiate.");
  }
  const shield = spellRecord("shield");
  const cantrips = [
    spellRecord("ray_of_frost"),
    spellRecord("acid_splash"),
  ] as const;
  return {
    resources: [
      {
        unit: feat,
        spellAccessFreeCast: { spellId: shield.id, count: 1 },
        usesRemaining: 1,
      },
    ],
    characterUnitRefs: [feat, shield, ...cantrips].map((unit) => ({
      unit,
      supportProfiles: [],
    })),
    spellcasting: {
      ...wizardSpellcasting({
        cantrips: [],
        preparedSpells: [],
        spellSlots: [],
      }),
      spellcastingSource: { tag: "spellAccessOnly" as const },
      proficiencyBonus: proficiencyBonusForCharacterLevel(characterLevel(5)),
      spellAccesses: [
        {
          source: {
            tag: "feat" as const,
            sourceUnit: feat,
            spellList: {
              className: "wizard" as const,
              ...classSpellListForSpellcastingClassRecord(wizard),
            },
          },
          spellcastingAbilityModifier: 3,
          cantrips,
          levelOneSpell: shield,
        },
      ],
    },
    d20Statistics: testCharacterD20Statistics({ str: 16, int: 16 }),
  };
}
