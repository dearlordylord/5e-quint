import type {
  BattleHitOrderResumePoint,
  BattleHitSpellCastResumePoint,
  BattleInterruptedProcedure,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef } from "../identity.ts";

/**
 * The attack's work once the spell a use at its hit cast (a smite, Ensnaring
 * Strike) is countered, when `continuation` is that attack's work after the
 * Reaction window on the casting of `sourceProcedureRef`: the same work, gone
 * on from the countered step, so the attack goes on without the spell. The
 * work is the attack's replay before its damage, or its work after the
 * damage for a use ordered after it. Null for any other casting's window,
 * whose procedure a counter ends.
 */
export function attackHitSpellCastCounteredReplay(
  continuation: BattleInterruptedProcedure,
  sourceProcedureRef: BattleProcedureExecutionRef,
): BattleInterruptedProcedure | null {
  if (continuation.kind === "actionJournal")
    return { ...continuation, spellCastCountered: true };
  if (continuation.kind === "afterDamageSequenceWithPrimaryAttackFollowUp") {
    const work = continuation.hitUsesAfterDamage;
    return work !== undefined &&
      isCastWindowClosedAt(work.resumeAfter, sourceProcedureRef)
      ? {
          ...continuation,
          hitUsesAfterDamage: {
            ...work,
            resumeAfter: countered(work.resumeAfter),
          },
        }
      : null;
  }
  if (continuation.kind !== "replay") return null;
  const progress = continuation.attackHitOrderProgress;
  if (
    progress === undefined ||
    !isCastWindowClosedAt(progress.resumeAfter, sourceProcedureRef)
  ) {
    return null;
  }
  return {
    ...continuation,
    attackHitOrderProgress: {
      ...progress,
      resumeAfter: countered(progress.resumeAfter),
    },
  };
}

/** Whether the work resumes where the window on `useRef`'s casting closed. */
function isCastWindowClosedAt(
  resumeAfter: BattleHitOrderResumePoint,
  useRef: BattleProcedureExecutionRef,
): resumeAfter is BattleHitSpellCastResumePoint {
  return (
    resumeAfter.kind === "spellCastUse" &&
    resumeAfter.step === "castWindowClosed" &&
    resumeAfter.useRef === useRef
  );
}

function countered(
  resumeAfter: BattleHitSpellCastResumePoint,
): BattleHitSpellCastResumePoint {
  return { ...resumeAfter, step: "countered" };
}
