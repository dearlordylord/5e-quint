import type { SupportedSpellInvocation } from "./battle-state-execution.ts";
import type { SpellProcedureExecution } from "./procedure-execution/spell-procedure-execution.ts";
export declare function spellProcedureExecution<
  Invocation extends SupportedSpellInvocation,
>(invocation: Invocation): SpellProcedureExecution<Invocation>;
