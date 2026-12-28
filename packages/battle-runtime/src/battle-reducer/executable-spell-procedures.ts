import type {
  BattleState,
  CharacterBattleCreatureState,
} from "../battle-state-execution.ts";
import {
  characterSpellProcedure,
  type BattleSpellProcedureExecution,
} from "../character-execution-queries.ts";
import { spellInvocationIsPrevented } from "./soundless-area-spellcasting.ts";

/** The spell invocations a character can cast now, as its execution binds them. */
export function executableSpellProceduresForActor(
  state: BattleState,
  actor: CharacterBattleCreatureState,
): readonly BattleSpellProcedureExecution[] {
  return actor.origin.execution.procedureBindings.flatMap((binding) => {
    if (binding.procedure.kind !== "spellInvocation") return [];
    const invocation = characterSpellProcedure(
      actor.origin.execution,
      binding.procedureRef,
      actor,
    );
    return invocation === undefined ||
      spellInvocationIsPrevented(state, actor, invocation)
      ? []
      : [invocation];
  });
}
