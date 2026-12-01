// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import type {
  BattleAttackOutcomePoint,
  BattleHoleId,
  BattleTriggeredUseDecisionFill,
  BattleTriggeredUseDecisionHole,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { TRIGGERED_USE_DECISION_CHOICES } from "../battle-state-execution.ts";

/**
 * Triggered uses: a record whose Attack Outcome Trigger fires at a point of an
 * attack, and whose body then runs at that point.
 *
 * A use whose text says its owner "can" use it is offered with one
 * `triggeredUseDecision` hole, keyed by the point and the use's record. A use
 * that just happens (Sap) is not asked. A decision for a use the point did not
 * offer is invalid, so a use can't run where its trigger did not fire.
 */

const TRIGGERED_USE_HOLE_ID_PREFIX = "battle:triggered-use:";

function pointKey(point: BattleAttackOutcomePoint): string {
  return `${TRIGGERED_USE_HOLE_ID_PREFIX}${String(point.attackRollHoleId)}:${point.outcome}:`;
}

function useKey(
  point: BattleAttackOutcomePoint,
  useRef: BattleProcedureExecutionRef,
): string {
  return `${pointKey(point)}${String(useRef)}`;
}

/** A use its trigger offered at one point, before its owner decides. */
export type OfferedTriggeredUse = {
  readonly useRef: BattleProcedureExecutionRef;
  readonly actorId: CombatantId;
  readonly label: string;
};

export function triggeredUseDecisionHoleId(
  point: BattleAttackOutcomePoint,
  useRef: BattleProcedureExecutionRef,
): BattleHoleId {
  return holeId(`${useKey(point, useRef)}:decision`);
}

/** The hole for a follow-up roll a chosen use's body asks for (Topple's save). */
export function triggeredUseFollowUpHoleKeys(
  point: BattleAttackOutcomePoint,
  useRef: BattleProcedureExecutionRef,
  step: string,
): {
  readonly holeId: BattleHoleId;
  readonly holeInstanceKey: ReturnType<typeof holeInstanceKey>;
} {
  const key = `${useKey(point, useRef)}:${step}`;
  return { holeId: holeId(key), holeInstanceKey: holeInstanceKey(key) };
}

export function isTriggeredUseHoleId(candidate: BattleHoleId): boolean {
  return String(candidate).startsWith(TRIGGERED_USE_HOLE_ID_PREFIX);
}

function triggeredUseDecisionHole(
  point: BattleAttackOutcomePoint,
  use: OfferedTriggeredUse,
): BattleTriggeredUseDecisionHole {
  const id = triggeredUseDecisionHoleId(point, use.useRef);
  return {
    kind: "triggeredUseDecision",
    holeId: id,
    holeInstanceKey: holeInstanceKey(String(id)),
    label: use.label,
    useRef: use.useRef,
    actorId: use.actorId,
    point,
    choices: TRIGGERED_USE_DECISION_CHOICES,
  };
}

/** Whether the owner of one offered use takes it. */
export type TriggeredUseDecisionOutcome =
  | {
      readonly tag: "needsDecision";
      readonly hole: BattleTriggeredUseDecisionHole;
    }
  | { readonly tag: "use" }
  | { readonly tag: "declined" };

export function triggeredUseDecision(
  decisions: readonly BattleTriggeredUseDecisionFill[],
  point: BattleAttackOutcomePoint,
  use: OfferedTriggeredUse,
): TriggeredUseDecisionOutcome {
  const id = triggeredUseDecisionHoleId(point, use.useRef);
  const decision = decisions.find((fill) => fill.holeId === id);
  if (decision === undefined) {
    return { tag: "needsDecision", hole: triggeredUseDecisionHole(point, use) };
  }
  return decision.value === "use" ? { tag: "use" } : { tag: "declined" };
}

/**
 * The issue with a decision at this point for a use the point did not offer:
 * its trigger did not fire there, or the attack never reached the point.
 */
export function unofferedTriggeredUseDecisionIssue(
  decisions: readonly BattleTriggeredUseDecisionFill[],
  point: BattleAttackOutcomePoint,
  offered: readonly OfferedTriggeredUse[],
): string | null {
  const prefix = pointKey(point);
  const offeredIds = new Set(
    offered.map((use) => String(triggeredUseDecisionHoleId(point, use.useRef))),
  );
  const unoffered = decisions.find(
    (fill) =>
      String(fill.holeId).startsWith(prefix) &&
      !offeredIds.has(String(fill.holeId)),
  );
  return unoffered === undefined
    ? null
    : `A triggered use decision names a use the ${point.outcome} outcome did not offer.`;
}

/**
 * The issue with a follow-up fill (a save) at this point whose hole no chosen
 * use asked for.
 */
export function unrequestedTriggeredUseFollowUpIssue(
  fills: readonly { readonly holeId: BattleHoleId }[],
  point: BattleAttackOutcomePoint,
  requested: readonly BattleHoleId[],
): string | null {
  const prefix = pointKey(point);
  const requestedIds = new Set(requested.map(String));
  const unrequested = fills.find(
    (fill) =>
      String(fill.holeId).startsWith(prefix) &&
      !requestedIds.has(String(fill.holeId)),
  );
  return unrequested === undefined
    ? null
    : `A fill names a triggered use step the ${point.outcome} outcome did not ask for.`;
}

/** Whether any triggered use fill names a point of this attack roll. */
export function triggeredUseFillsNameAttack(
  fills: readonly { readonly holeId: BattleHoleId }[],
  attackRollHoleId: BattleHoleId,
): boolean {
  const prefix = `${TRIGGERED_USE_HOLE_ID_PREFIX}${String(attackRollHoleId)}:`;
  return fills.some((fill) => String(fill.holeId).startsWith(prefix));
}
