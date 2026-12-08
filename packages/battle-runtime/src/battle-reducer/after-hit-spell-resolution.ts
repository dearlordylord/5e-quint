import type {
  BattleExecutableSpellInvocation,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { resolvedResult } from "./result-helpers.ts";
import { spendSpellCastResources } from "./spells-resolve-resources.ts";

/**
 * A spell slot smite cast at the hit whose order took it, once the Reaction
 * window on its casting closed without countering it: its Bonus Action and
 * spell slot are spent, then its effect on the target applies.
 */
export function castAfterHitSlotSpell(input: {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly invocation: BattleExecutableSpellInvocation;
  readonly applyEffect: (state: BattleState) => BattleState;
}): BattleResolutionResult {
  const resourced = spendSpellCastResources({
    state: input.state,
    actorId: input.casterId,
    invocation: input.invocation,
    errorState: input.state,
  });
  return resourced.tag === "invalid"
    ? resourced
    : resolvedResult(input.applyEffect(resourced.state));
}
