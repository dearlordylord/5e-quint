// A chosen use pushes the creature it hit straight away from its user: Repelling
// Blast and the Push mastery property. The question where the creature ends, and
// the check of its answer.
import { movementFeet } from "@dnd/shared/types";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import type {
  BattleForcedMovementDisposition,
  BattleGrappleRangeAfterPushRequest,
  BattleState,
  BattleTargetChoiceHole,
  BattleTargetSpatialFact,
  TriggeredUseFills,
  TriggeredUseFollowUpFill,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import {
  triggeredUseFollowUpFill,
  type TriggeredUseFollowUp,
  type TriggeredUseQuestion,
} from "./triggered-use-stage.ts";

type StraightAwayPush = {
  /** The use's name, for its question and its refusals. */
  readonly name: string;
  readonly useRef: BattleProcedureExecutionRef;
  readonly pusherId: CombatantId;
  readonly targetId: CombatantId;
  readonly upToFeet: number;
};

type GrappleRange = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "grappleRangeAfterPush" }
>;
type TargetChoiceFill = Extract<
  TriggeredUseFollowUpFill,
  { readonly kind: "targetChoice" }
>;

/**
 * Where the table says that the push leaves its target, or the question. The
 * state has lost each grapple with another creature that the table says the
 * push took out of its range (rules-glossary.md, Ending a Grapple: "if the
 * distance between the Grappled target and the grappler exceeds the grapple's
 * range"). The engine has no positions, so the table says it (ASSUMPTIONS.md A204).
 */
export function straightAwayPushAnswer(
  push: StraightAwayPush,
  state: BattleState,
  fills: TriggeredUseFills,
  step: TriggeredUseFollowUp<"targetChoice">,
):
  | {
      readonly tag: "stated";
      readonly disposition: BattleForcedMovementDisposition;
      readonly state: BattleState;
    }
  | TriggeredUseQuestion {
  const grapples = grapplesWithOthers(state, push);
  const fill = triggeredUseFollowUpFill(fills, step);
  if (fill === undefined) {
    return { tag: "needsHoles", holes: [pushHole(push, grapples, step)] };
  }
  const stated = statedPush(push, grapples, fill);
  return typeof stated === "string"
    ? { tag: "invalid", message: stated }
    : {
        tag: "stated",
        disposition: stated.disposition,
        state: withoutGrapples(state, stated.outOfRange),
      };
}

/** The grapples between the target and creatures other than the pusher. */
function grapplesWithOthers(
  state: BattleState,
  { pusherId, targetId }: StraightAwayPush,
): readonly BattleGrappleRangeAfterPushRequest[] {
  return state.grapples
    .filter(
      (link) =>
        (link.targetId === targetId && link.grapplerId !== pusherId) ||
        (link.grapplerId === targetId && link.targetId !== pusherId),
    )
    .map((link) => ({
      kind: "grappleRangeAfterPush",
      grapplerId: link.grapplerId,
      targetId: link.targetId,
      rangeFeet: link.reachFeet,
    }));
}

function pushHole(
  push: StraightAwayPush,
  grapples: readonly BattleGrappleRangeAfterPushRequest[],
  step: TriggeredUseFollowUp<"targetChoice">,
): BattleTargetChoiceHole {
  return {
    kind: "targetChoice",
    holeId: step.holeId,
    holeInstanceKey: step.holeInstanceKey,
    label: isReadonlyArrayNonEmpty(grapples)
      ? `${push.name}, where does the target end after the push, and is each listed grapple still in range?`
      : `${push.name}, where does the target end after the push?`,
    choices: [push.targetId],
    procedureRef: push.useRef,
    requiresTableSpatialFact: true,
    pushRequest: {
      pusherId: push.pusherId,
      targetId: push.targetId,
      upToFeet: movementFeet(push.upToFeet),
      ...(isReadonlyArrayNonEmpty(grapples)
        ? { grappleRangeRequests: grapples }
        : {}),
    },
  };
}

/** The push the fill states, or why it isn't one this use can make. */
function statedPush(
  push: StraightAwayPush,
  grapples: readonly BattleGrappleRangeAfterPushRequest[],
  fill: TargetChoiceFill,
):
  | {
      readonly disposition: BattleForcedMovementDisposition;
      readonly outOfRange: readonly GrappleRange[];
    }
  | string {
  const fact = pushFact(push, fill);
  if (fact === undefined) {
    return `${push.name} takes one attackForcedMovement fact for its user and the creature hit.`;
  }
  const { disposition } = fact;
  if (disposition.kind === "pulled") {
    return `${push.name} pushes the creature straight away; it can't pull it.`;
  }
  if (disposition.distanceFeet > push.upToFeet) {
    return `${push.name} pushes the creature at most ${push.upToFeet} feet.`;
  }
  if (disposition.kind === "blocked" && disposition.distanceFeet > 0) {
    return `${push.name}: a creature that something stops sooner is pushed the feet it moved; blocked is for a creature that doesn't move.`;
  }
  const ranges = (fill.spatialFacts ?? []).filter(isGrappleRange);
  const issue = grappleRangeIssue(push, grapples, disposition, ranges);
  return (
    issue ?? {
      disposition,
      outOfRange: ranges.filter(({ withinRange }) => !withinRange),
    }
  );
}

/** Why the fill's grapple ranges don't answer the question, if they don't. */
function grappleRangeIssue(
  push: StraightAwayPush,
  grapples: readonly BattleGrappleRangeAfterPushRequest[],
  disposition: BattleForcedMovementDisposition,
  ranges: readonly GrappleRange[],
): string | null {
  if (disposition.kind === "blocked") {
    return ranges.length === 0
      ? null
      : `${push.name}: a creature that doesn't move keeps its grapples; state no grappleRangeAfterPush fact.`;
  }
  const answered =
    ranges.length === grapples.length &&
    grapples.every(
      (grapple) =>
        ranges.filter(
          (range) =>
            sameGrapple(range, grapple) &&
            range.rangeFeet === grapple.rangeFeet,
        ).length === 1,
    );
  return answered
    ? null
    : `${push.name}: state one grappleRangeAfterPush fact for each grapple in pushRequest.grappleRangeRequests, and no other.`;
}

/** The fill's one forced-movement fact for this pusher and target, if so. */
function pushFact(push: StraightAwayPush, fill: TargetChoiceFill) {
  const facts = (fill.spatialFacts ?? []).filter(
    (fact) => !isGrappleRange(fact),
  );
  const [fact, ...others] = facts;
  return fill.value === push.targetId &&
    others.length === 0 &&
    fact?.kind === "attackForcedMovement" &&
    fact.attackerId === push.pusherId &&
    fact.targetId === push.targetId
    ? fact
    : undefined;
}

function isGrappleRange(fact: BattleTargetSpatialFact): fact is GrappleRange {
  return fact.kind === "grappleRangeAfterPush";
}

const sameGrapple = (
  a: Pick<GrappleRange, "grapplerId" | "targetId">,
  b: Pick<GrappleRange, "grapplerId" | "targetId">,
): boolean => a.grapplerId === b.grapplerId && a.targetId === b.targetId;

function withoutGrapples(
  state: BattleState,
  outOfRange: readonly GrappleRange[],
): BattleState {
  if (outOfRange.length === 0) return state;
  return {
    ...state,
    grapples: state.grapples.filter(
      (link) => !outOfRange.some((range) => sameGrapple(range, link)),
    ),
  };
}
