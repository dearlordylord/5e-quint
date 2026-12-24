import type { BattleCreatureState } from "../battle-state-execution.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import {
  characterUnitProcedureBindings,
  unitSupportProfileKind,
} from "../character-execution-queries.ts";
import { SLEEPLESS_SUPPORT_PROFILE } from "../unit-feature-execution-constants.ts";

import { combatantActiveDruidWildShape } from "./creature-state-leaves.ts";

/**
 * Whether the spell's own rule has the target succeed: "Creatures that don't
 * sleep, such as elves, or that have Immunity to the Exhaustion condition
 * automatically succeed on saves against this spell" (SRD 5.2.1 spells.md,
 * "Sleep"). A trait that counts against every spell is the saving throw
 * collector's.
 */
export function stagedSaveConditionTargetAutomaticallySucceeds(
  state: CombatantConditionsBattle,
  target: BattleCreatureState,
): boolean {
  const form = combatantActiveDruidWildShape(state, target);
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
