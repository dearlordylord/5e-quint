import type { BattleCreatureState } from "../battle-state-execution.ts";
import {
  characterUnitProcedureBindings,
  unitSupportProfileKind,
} from "../character-execution-queries.ts";
import { SLEEPLESS_SUPPORT_PROFILE } from "../unit-feature-execution-constants.ts";

import { combatantActiveDruidWildShape } from "./creature-state-leaves.ts";

export function stagedSaveConditionTargetAutomaticallySucceeds(
  target: BattleCreatureState,
): boolean {
  const form = combatantActiveDruidWildShape(target);
  if (form !== null) {
    const immunities = form.admission.statBlock.statBlock.immunities;
    return (
      immunities !== undefined &&
      "conditions" in immunities &&
      immunities.conditions.includes("exhaustion")
    );
  }
  return targetIsSleepless(target) || targetHasExhaustionImmunity(target);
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

function targetHasExhaustionImmunity(target: BattleCreatureState): boolean {
  return (
    target.origin.kind === "statBlock" &&
    target.origin.mechanics.immunities.conditions.includes("exhaustion") ===
      true
  );
}
