import type { BattleCreatureState } from "../battle-state-execution.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import {
  characterUnitProcedureBindings,
  unitSupportProfileKind,
} from "../character-execution-queries.ts";
import { SLEEPLESS_SUPPORT_PROFILE } from "../unit-feature-execution-constants.ts";

import { combatantActiveDruidWildShape } from "./creature-state-leaves.ts";

export function stagedSaveConditionTargetAutomaticallySucceeds(
  state: CombatantConditionsBattle,
  target: BattleCreatureState,
): boolean {
  return (
    creatureIsImmuneToExhaustion(state, target) ||
    (combatantActiveDruidWildShape(state, target) === null &&
      (targetIsSleepless(target) || targetHasAutomaticMagicDefense(target)))
  );
}

/** Whether its Stat Block, or that of its Wild Shape form, prints the Immunity. */
export function creatureIsImmuneToExhaustion(
  state: CombatantConditionsBattle,
  creature: BattleCreatureState,
): boolean {
  const form = combatantActiveDruidWildShape(state, creature);
  if (form !== null) {
    const immunities = form.admission.statBlock.statBlock.immunities;
    return (
      immunities !== undefined &&
      "conditions" in immunities &&
      immunities.conditions.includes("exhaustion")
    );
  }
  return (
    creature.origin.kind === "statBlock" &&
    creature.origin.mechanics.immunities.conditions.includes("exhaustion")
  );
}

function targetHasAutomaticMagicDefense(target: BattleCreatureState): boolean {
  return (
    target.origin.kind === "statBlock" &&
    target.origin.mechanics.automaticMagicDefense
  );
}

/**
 * A character whose own trait says it doesn't sleep, without a table fact. The
 * trait is only ever bound as a support profile.
 */
function targetIsSleepless(target: BattleCreatureState): boolean {
  return (
    target.origin.kind === "character" &&
    characterUnitProcedureBindings(target.origin.execution).some(
      ({ procedure }) =>
        procedure.kind === "unitSupportProfile" &&
        unitSupportProfileKind(procedure.execution) ===
          SLEEPLESS_SUPPORT_PROFILE,
    )
  );
}
