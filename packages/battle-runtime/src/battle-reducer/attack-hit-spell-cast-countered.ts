import type { BattleInterruptedProcedure } from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";

/**
 * The attack's replay once the spell cast as its hit came (a smite) is
 * countered, when `continuation` is that attack's replay after the Reaction
 * window on the casting of `sourceProcedureRef`: the same replay, gone on
 * from the countered step, so the attack's damage goes on without the spell.
 * Null for any other casting's window, whose procedure a counter ends.
 */
export function attackHitSpellCastCounteredReplay(
  continuation: BattleInterruptedProcedure,
  sourceProcedureRef: BattleProcedureExecutionRef,
): BattleInterruptedProcedure | null {
  if (continuation.kind !== "replay") return null;
  const progress = continuation.attackHitOrderProgress;
  const resumeAfter = progress?.resumeAfter;
  if (
    progress === undefined ||
    resumeAfter?.kind !== "spellCastUse" ||
    resumeAfter.step !== "castWindowClosed" ||
    resumeAfter.useRef !== sourceProcedureRef
  ) {
    return null;
  }
  return {
    ...continuation,
    attackHitOrderProgress: {
      ...progress,
      resumeAfter: { ...resumeAfter, step: "countered" },
    },
  };
}
