import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { activeDruidWildShapeForm } from "./druid-wild-shape.ts";
import type {
  BattleObserverSense,
  BattleObserverSenses,
} from "./observer-sight.ts";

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

/**
 * A combatant's special senses as every sight rule reads them: the runtime
 * session's where it has them, else the ones the battle state records.
 */
export function combatantSenses(
  state: BattleState,
  combatantId: CombatantId,
  sessionSenses: BattleObserverSenses | undefined,
): readonly BattleObserverSense[] {
  if (sessionSenses !== undefined) return sessionSenses(state, combatantId);
  const combatant = state.combatants.get(combatantId);
  return combatant === undefined ? [] : combatantStateSenses(state, combatant);
}
