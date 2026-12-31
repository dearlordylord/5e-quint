import type {
  BattleAttackHitOrderProgress,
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
  if (continuation.kind === "afterDamageSequenceWithPrimaryAttackFollowUp") {
    return afterDamageWorkCounteredReplay(continuation, sourceProcedureRef);
  }
  if (continuation.kind === "huntersPreyHordeBreaker") {
    const progress = counteredProgress(
      continuation.followUpHitOrderProgress,
      sourceProcedureRef,
    );
    return progress === null
      ? null
      : { ...continuation, followUpHitOrderProgress: progress };
  }
  if (
    continuation.kind !== "replay" ||
    continuation.attackHitOrderProgress === undefined
  )
    return null;
  const progress = counteredProgress(
    continuation.attackHitOrderProgress,
    sourceProcedureRef,
  );
  return progress === null
    ? null
    : { ...continuation, attackHitOrderProgress: progress };
}

/**
 * The work after a hit's damage, gone on from the countered step: the primary
 * attack's, or Horde Breaker's for a use its own order put after its damage.
 */
function afterDamageWorkCounteredReplay(
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "afterDamageSequenceWithPrimaryAttackFollowUp" }
  >,
  sourceProcedureRef: BattleProcedureExecutionRef,
): BattleInterruptedProcedure | null {
  const hordeBreaker = continuation.hordeBreakerDamage;
  if (hordeBreaker !== undefined) {
    return hordeBreaker.resumeAfter !== undefined &&
      isCastWindowClosedAt(hordeBreaker.resumeAfter, sourceProcedureRef)
      ? {
          ...continuation,
          hordeBreakerDamage: {
            ...hordeBreaker,
            resumeAfter: countered(hordeBreaker.resumeAfter),
          },
        }
      : null;
  }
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

/** The hit's order progress gone on from the countered step, if it waits there. */
function counteredProgress(
  progress: BattleAttackHitOrderProgress | undefined,
  sourceProcedureRef: BattleProcedureExecutionRef,
): BattleAttackHitOrderProgress | null {
  return progress !== undefined &&
    isCastWindowClosedAt(progress.resumeAfter, sourceProcedureRef)
    ? { ...progress, resumeAfter: countered(progress.resumeAfter) }
    : null;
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
