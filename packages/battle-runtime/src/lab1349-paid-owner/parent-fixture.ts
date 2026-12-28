// Fixture copied from frozen current-touch.test.ts; no rules or child outcomes.
import { unitId } from "@dnd/shared/game-facts";
import { proficiencyBonus, resourceCount } from "@dnd/shared/types";
import { SEEKING_METAMAGIC_EFFECT_KIND } from "../battle-reducer/metamagic.ts";
import {
  battleId,
  characterSeed,
  unitLibrary,
  secondWizardId,
  wizardId,
  startBattleSessionRight,
  fighterId,
  wizardSpellcasting,
} from "../battle-runtime.test-support.ts";
import { spellRecord } from "../unit-profile-admission-spell-record.test-support.ts";
export function interruptedTouchBattle(seeking: boolean, slotLevel: 3 | 4 = 3) {
  const touchSpellcasting = wizardSpellcasting({
    cantrips: [],
    preparedSpells: [spellRecord("vampiric_touch")],
    spellSlots: [{ spellLevel: slotLevel, count: 1 }],
  });
  return startBattleSessionRight({
    battleId: battleId("readied-ray-interrupts-vampiric-touch"),
    combatants: [
      characterSeed({
        combatantId: secondWizardId,
        displayName: "Ray caster",
        initiative: 20,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("ray_of_frost")],
          preparedSpells: [],
          spellSlots: [],
        }),
      }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Touch caster",
        initiative: 15,
        maxHp: 24,
        currentHp: 18,
        attack: null,
        ...(seeking
          ? {
              classLevels: [{ className: "sorcerer", level: 5 }],
              spellcasting: {
                ...touchSpellcasting,
                spellcastingSource: {
                  tag: "classSpellcasting",
                  className: "sorcerer",
                  abilityModifier: 3,
                },
                proficiencyBonus: proficiencyBonus(3),
              },
              resources: [
                {
                  unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
                  pointsRemaining: resourceCount(1),
                },
              ],
              metamagic: {
                sorceryPointResourceUnitId: unitId("sorcerer_font_of_magic"),
                spellUseLimit: "one_per_spell_unless_option_allows_stacking",
                knownOptions: [
                  {
                    effectKind: SEEKING_METAMAGIC_EFFECT_KIND,
                    stackingMode: "can_combine_with_different_metamagic",
                    sorceryPointCost: resourceCount(1),
                  },
                ],
              },
            }
          : {
              classLevels: [{ className: "wizard", level: 5 }],
              spellcasting: touchSpellcasting,
            }),
      }),
      characterSeed({
        combatantId: fighterId,
        displayName: "Touch target",
        initiative: 10,
        maxHp: 30,
        currentHp: 30,
        attack: null,
      }),
    ],
  });
}
