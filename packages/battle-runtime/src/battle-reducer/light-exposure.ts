// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.ROLL_MODE_COLLECTOR BATTLE.ABILITY_CHECK.ROLL_MODE_COLLECTOR BATTLE.SAVING_THROW.MODIFIER_COLLECTOR
//
// Whether a creature is in a light that one of its Stat Block traits names.
// The battle stores the lights its effects shed, but not where creatures stand
// or what else lights the place, so the table reports it (ASSUMPTIONS A148).
// RAW: .references/srd-5.2.1/monsters-A-Z.md, "Kobold Warrior", Sunlight
// Sensitivity ("While in sunlight, the kobold has Disadvantage on ability
// checks and attack rolls"), "Shadow", Sunlight Weakness ("While in sunlight,
// the shadow has Disadvantage on D20 Tests") and "Cloaker", Light Sensitivity
// ("While in Bright Light, the cloaker has Disadvantage on attack rolls").
import type { BattleTraitLight } from "../battle-action-options.ts";
import type { BattleCreatureState } from "../battle-state-execution.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import {
  combatantStatBlockAbilityCheckRollModes,
  combatantStatBlockSavingThrowRollModes,
  combatantStatBlockStateAttackRollModes,
} from "./druid-wild-shape.ts";

/** Whether the table last reported the creature in this light. */
export function combatantIsInLight(
  combatant: BattleCreatureState,
  light: BattleTraitLight,
): boolean {
  return combatant.inLights?.includes(light) ?? false;
}

/** The lights the creature's traits, or its form's, name. */
export function combatantTraitLights(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): readonly BattleTraitLight[] {
  return [
    ...new Set(
      [
        ...combatantStatBlockStateAttackRollModes(state, combatant),
        ...combatantStatBlockAbilityCheckRollModes(state, combatant),
        ...combatantStatBlockSavingThrowRollModes(state, combatant),
      ].flatMap((rollMode) =>
        rollMode.predicate === "whileInLight" ? [rollMode.light] : [],
      ),
    ),
  ];
}
