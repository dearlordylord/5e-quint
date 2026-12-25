// A chosen use pushes the creature it hit straight away from its user: Repelling
// Blast and the Push mastery property. The question where the creature ends, and
// the check of its answer.
import { movementFeet } from "@dnd/shared/types";
import type {
  BattleForcedMovementDisposition,
  BattleTargetChoiceHole,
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

/** Where the table says that the push leaves its target, or the question. */
export function straightAwayPushAnswer(
  push: StraightAwayPush,
  fills: TriggeredUseFills,
  step: TriggeredUseFollowUp<"targetChoice">,
):
  | {
      readonly tag: "stated";
      readonly disposition: BattleForcedMovementDisposition;
    }
  | TriggeredUseQuestion {
  const fill = triggeredUseFollowUpFill(fills, step);
  if (fill === undefined) {
    return { tag: "needsHoles", holes: [pushHole(push, step)] };
  }
  const disposition = statedPush(push, fill);
  return typeof disposition === "string"
    ? { tag: "invalid", message: disposition }
    : { tag: "stated", disposition };
}

function pushHole(
  push: StraightAwayPush,
  step: TriggeredUseFollowUp<"targetChoice">,
): BattleTargetChoiceHole {
  return {
    kind: "targetChoice",
    holeId: step.holeId,
    holeInstanceKey: step.holeInstanceKey,
    label: `${push.name}, where does the target end after the push?`,
    choices: [push.targetId],
    procedureRef: push.useRef,
    requiresTableSpatialFact: true,
    pushRequest: {
      pusherId: push.pusherId,
      targetId: push.targetId,
      upToFeet: movementFeet(push.upToFeet),
    },
  };
}

/** The push the fill states, or why it isn't one this use can make. */
function statedPush(
  push: StraightAwayPush,
  fill: Extract<TriggeredUseFollowUpFill, { readonly kind: "targetChoice" }>,
): BattleForcedMovementDisposition | string {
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
  return disposition.kind === "blocked" && disposition.distanceFeet > 0
    ? `${push.name}: a creature that something stops sooner is pushed the feet it moved; blocked is for a creature that doesn't move.`
    : disposition;
}

/** The fill's one forced-movement fact for this pusher and target, if so. */
function pushFact(
  push: StraightAwayPush,
  fill: Extract<TriggeredUseFollowUpFill, { readonly kind: "targetChoice" }>,
) {
  const [fact, ...others] = fill.spatialFacts ?? [];
  return fill.value === push.targetId &&
    others.length === 0 &&
    fact?.kind === "attackForcedMovement" &&
    fact.attackerId === push.pusherId &&
    fact.targetId === push.targetId
    ? fact
    : undefined;
}
