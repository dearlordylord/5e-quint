import type { BattleCreatureState } from "../battle-state-execution.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { activeDruidWildShapeForm } from "./druid-wild-shape.ts";
import type { BattleObserverSense } from "./observer-sight.ts";

/**
 * The special senses the battle state itself records for a combatant: a Stat
 * Block's senses, or a character's active Wild Shape form's and Eldritch
 * Invocations'. A runtime session adds the senses its character features and
 * traits grant.
 */
export function combatantStateSenses(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): readonly BattleObserverSense[] {
  if (combatant.origin.kind === "statBlock") {
    return combatant.origin.mechanics.specialSenses;
  }
  return [
    ...(activeDruidWildShapeForm(state, combatant)?.statBlock.senses ?? []),
    ...combatant.origin.invocationFeatures.flatMap((feature) =>
      feature.tag === "normalSightInTheDark"
        ? [{ kind: feature.tag, rangeFeet: feature.rangeFeet }]
        : [],
    ),
  ];
}
