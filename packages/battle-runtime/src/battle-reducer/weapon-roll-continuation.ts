import type {
  BattleFill,
  BattleInterruptRouteOptions,
  BattleWeaponRollContinuation,
} from "../battle-state-execution.ts";
import { sameBattleSubject, type BattleSubject } from "../battle-subjects.ts";
import {
  ATTACK_ROLL_HOLE_ID,
  ATTACK_TARGET_HOLE_ID,
} from "./battle-runtime-protocol.ts";
import { battleContinuationFillEquals } from "./battle-fill-equality.ts";
import { recordedRollAnsweredAgain } from "./reaction-lowered-rolls.ts";

/** Project existing owned evidence; never infer acceptance from submitted fills. */
export function weaponRollContinuationForRoute(
  subject: BattleSubject,
  options: BattleInterruptRouteOptions,
): BattleWeaponRollContinuation | undefined {
  if (
    options.replayingInterruptedProcedure !== true ||
    options.recordedFills === undefined ||
    options.recordedSubject === undefined ||
    !sameBattleSubject(options.recordedSubject, subject)
  )
    return undefined;
  const rolls = options.recordedFills.filter(
    (fill): fill is Extract<BattleFill, { readonly kind: "attackRoll" }> =>
      fill.kind === "attackRoll" && fill.holeId === ATTACK_ROLL_HOLE_ID,
  );
  if (rolls.length !== 1) return undefined;
  const targets = options.recordedFills.filter(
    (fill): fill is Extract<BattleFill, { readonly kind: "targetChoice" }> =>
      fill.kind === "targetChoice" && fill.holeId === ATTACK_TARGET_HOLE_ID,
  );
  if (targets.length !== 1) return undefined;
  const target = targets[0]!;
  const accepted = rolls[0]!;
  const owner = options.recordedSubject;
  if (options.attackHitOrderProgress !== undefined)
    return {
      kind: "settledHit",
      subject: owner,
      accepted,
      target,
      progress: options.attackHitOrderProgress,
    };
  if (options.handledInterruptOccurrence?.trigger === "attackHit")
    return { kind: "acceptedRoll", subject: owner, accepted, target };
  return undefined;
}

/** Later answers may extend this roll, but may not replace its accepted base. */
export function weaponRollContinuationMatches(
  continuation: BattleWeaponRollContinuation,
  subject: BattleSubject,
  fills: readonly BattleFill[],
): boolean {
  if (!sameBattleSubject(continuation.subject, subject)) return false;
  const targets = fills.filter(
    (fill) =>
      fill.kind === "targetChoice" &&
      fill.holeId === continuation.target.holeId,
  );
  if (
    targets.length !== 1 ||
    !battleContinuationFillEquals(continuation.target, targets[0]!)
  )
    return false;
  const rolls = fills.filter(
    (fill) =>
      fill.kind === "attackRoll" &&
      fill.holeId === continuation.accepted.holeId,
  );
  return (
    rolls.length === 1 &&
    (battleContinuationFillEquals(continuation.accepted, rolls[0]!) ||
      recordedRollAnsweredAgain(continuation.accepted, rolls[0]!) !== null)
  );
}
