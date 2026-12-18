import type { BattleTurnAnchor } from "../active-effect/types.ts";
import type {
  BattleSpellCasting,
  BattleState,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";
import { currentActorId } from "./creature-state-leaves.ts";

/**
 * The current turn: a spell cast now records it as the turn its lasting
 * effects were cast on.
 */
export function currentTurnAnchor(state: BattleState): BattleTurnAnchor {
  return { actorId: currentActorId(state), round: state.initiative.round };
}

/** The casting of a spell procedure on the current turn. */
export function spellCastingOnCurrentTurn(
  state: BattleState,
  spellProcedureRef: BattleProcedureExecutionRef,
): BattleSpellCasting {
  return { spellProcedureRef, castOn: currentTurnAnchor(state) };
}
