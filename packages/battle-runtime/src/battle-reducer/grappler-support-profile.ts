// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.grappler

import type {
  BattleCreatureState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";

export function combatantHasGrapplerSupportProfile(
  combatant: BattleCreatureState | undefined,
): combatant is CharacterBattleCreatureState {
  return (
    combatant?.origin.kind === "character" &&
    grapplerProcedureRef(combatant) !== null
  );
}

/** The record of the combatant's Grappler feat, if it has one. */
export function grapplerProcedureRef(
  combatant: BattleCreatureState | undefined,
): BattleProcedureExecutionRef | null {
  if (combatant?.origin.kind !== "character") return null;
  const binding = combatant.origin.execution.procedureBindings.find(
    (candidate) => {
      const procedure = candidate.procedure;
      return (
        (procedure.kind === "unitFeature" ||
          procedure.kind === "unitSupportProfile") &&
        typeof procedure.execution === "object" &&
        procedure.execution.kind === "grappler"
      );
    },
  );
  return binding?.procedureRef ?? null;
}
