import { creatureSpellEffectProcedures } from "../creature-spell-procedure.ts";
import { statBlockSpellProcedureInvocations } from "../stat-block-spell-invocation-selection.ts";
import type {
  BattleCreatureState,
  BattleExecutableSpellInvocation,
  BattleState,
} from "../battle-state-execution.ts";
import { characterSpellProcedure } from "../character-execution-queries.ts";
import { isCharacterBattleCreatureState } from "./creature-state-execution.ts";
import { spellInvocationIsPrevented } from "./soundless-area-spellcasting.ts";

export function supportedSpellActs(
  state: BattleState,
  actor: BattleCreatureState,
): readonly BattleExecutableSpellInvocation[] {
  if (actor.origin.kind === "statBlock")
    return [
      ...statBlockSpellProcedureInvocations(actor.origin.execution),
      ...creatureSpellEffectProcedures(actor),
    ].filter(
      (invocation) => !spellInvocationIsPrevented(state, actor, invocation),
    );
  if (!isCharacterBattleCreatureState(actor)) return [];
  return actor.origin.execution.procedureBindings
    .flatMap((binding) => {
      if (binding.procedure.kind !== "spellInvocation") return [];
      const invocation = characterSpellProcedure(
        actor.origin.execution,
        binding.procedureRef,
        actor,
      );
      return invocation === undefined ? [] : [invocation];
    })
    .filter(
      (invocation) => !spellInvocationIsPrevented(state, actor, invocation),
    );
}
