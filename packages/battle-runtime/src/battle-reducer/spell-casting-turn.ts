import type {
  BattleSpellCasting,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import { currentActorId } from "./creature-state-leaves.ts";

/**
 * The casting of a spell procedure on the current turn: its lasting effects
 * record this turn as the one they were cast on.
 */
export function spellCastingOnCurrentTurn(
  state: BattleState,
  spellProcedureRef: BattleProcedureExecutionRef,
): BattleSpellCasting {
  return {
    spellProcedureRef,
    castOn: { actorId: currentActorId(state), round: state.initiative.round },
  };
}
