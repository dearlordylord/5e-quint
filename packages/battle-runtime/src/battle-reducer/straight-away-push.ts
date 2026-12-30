// A chosen use pushes the creature it hit straight away from its user: Repelling
// Blast and the Push mastery property. The question where the creature ends, and
// the check of its answer.
import { movementFeet } from "@dnd/shared/types";
import type {
  BattleForcedMovementDisposition,
  BattleGrappleRangeAfterPushRequest,
  BattleLinkedEffectDistanceRequest,
  BattleState,
  BattleTargetChoiceHole,
  BattleTargetSpatialFact,
  TriggeredUseFills,
  TriggeredUseFollowUpFill,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { nonEmptyArrayProperty } from "../optional-property.ts";
import { factAnswersRequest } from "./chosen-target-fact.ts";
import { endGrapplesAfterStraightAwayPush } from "./creature-state-leaves.ts";
import {
  battleStateAfterLinkedDefenseResistanceDamageShareSeparation,
  linkedDefenseDistanceRequests,
} from "./linked-defense-damage-share.ts";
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
  /** How far apart the pusher and the target stand before the push. */
  readonly distanceBeforeFeet: number;
};

type GrappleRange = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "grappleRangeAfterPush" }
>;
type LinkDistance = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "linkedEffectCreaturesDistance" }
>;
/** What holds the target to creatures other than the pusher. */
type LinksWithOthers = {
  readonly grapples: readonly BattleGrappleRangeAfterPushRequest[];
  readonly linkedEffects: readonly BattleLinkedEffectDistanceRequest[];
};
type StatedPush = {
  readonly disposition: BattleForcedMovementDisposition;
  readonly ranges: readonly GrappleRange[];
  readonly distances: readonly LinkDistance[];
};
type TargetChoiceFill = Extract<
  TriggeredUseFollowUpFill,
  { readonly kind: "targetChoice" }
>;

/**
 * Where the table says that the push leaves its target, or the question. The
 * state has lost what the push took out of its range: a grapple
 * (rules-glossary.md, Ending a Grapple: "if the distance between the Grappled
 * target and the grappler exceeds the grapple's range") and Warding Bond
 * (spells.md: "if you and the target become separated by more than 60 feet").
 * The engine has no positions, so the table says it of every creature but the
 * pusher (ASSUMPTIONS.md A204).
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
  const links = linkedDefenseDistanceRequests(state, push.targetId);
  const asked: LinksWithOthers = {
    grapples: grapplesWithOthers(state, push),
    linkedEffects: links.filter((link) => !isWithPusher(link, push.pusherId)),
  };
  const fill = triggeredUseFollowUpFill(fills, step);
  if (fill === undefined) {
    return { tag: "needsHoles", holes: [pushHole(push, asked, step)] };
  }
  const stated = statedPush(push, asked, fill);
  return typeof stated === "string"
    ? { tag: "invalid", message: stated }
    : {
        tag: "stated",
        disposition: stated.disposition,
        state: stateAfterPush(state, push, links, stated),
      };
}

/** The battle without what the push took out of its range. */
function stateAfterPush(
  state: BattleState,
  { pusherId, targetId, distanceBeforeFeet }: StraightAwayPush,
  links: readonly BattleLinkedEffectDistanceRequest[],
  { disposition, ranges, distances }: StatedPush,
): BattleState {
  if (disposition.kind !== "pushed") return state;
  const fromPusherFeet = movementFeet(
    distanceBeforeFeet + disposition.distanceFeet,
  );
  const separated = links.filter((link) => {
    const apartFeet = isWithPusher(link, pusherId)
      ? fromPusherFeet
      : distances.find((fact) => sameLink(fact, link))?.distanceFeet;
    return apartFeet !== undefined && apartFeet > link.maxDistanceFeet;
  });
  return separated.reduce(
    (current, { casterId, sourceProcedureRef, targetId: hostId }) =>
      battleStateAfterLinkedDefenseResistanceDamageShareSeparation({
        state: current,
        sourceCombatantId: casterId,
        sourceProcedureRef,
        targetId: hostId,
      }),
    endGrapplesAfterStraightAwayPush(
      withoutGrapples(
        state,
        ranges.filter(({ withinRange }) => !withinRange),
      ),
      pusherId,
      targetId,
      fromPusherFeet,
    ),
  );
}

const isWithPusher = (
  { casterId, targetId }: BattleLinkedEffectDistanceRequest,
  pusherId: CombatantId,
): boolean => casterId === pusherId || targetId === pusherId;

/** Whether the fact is about this link, whatever distance it states. */
function sameLink(
  fact: LinkDistance,
  { maxDistanceFeet: _limit, ...link }: BattleLinkedEffectDistanceRequest,
): boolean {
  return factAnswersRequest(fact, link);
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
  asked: LinksWithOthers,
  step: TriggeredUseFollowUp<"targetChoice">,
): BattleTargetChoiceHole {
  return {
    kind: "targetChoice",
    holeId: step.holeId,
    holeInstanceKey: step.holeInstanceKey,
    label: pushLabel(push, asked),
    choices: [push.targetId],
    procedureRef: push.useRef,
    requiresTableSpatialFact: true,
    pushRequest: {
      pusherId: push.pusherId,
      targetId: push.targetId,
      upToFeet: movementFeet(push.upToFeet),
      ...nonEmptyArrayProperty("grappleRangeRequests", asked.grapples),
      ...nonEmptyArrayProperty(
        "linkedEffectDistanceRequests",
        asked.linkedEffects,
      ),
    },
  };
}

/** The question, with a part for each kind of link that the push can break. */
function pushLabel(
  { name }: StraightAwayPush,
  { grapples, linkedEffects }: LinksWithOthers,
): string {
  const parts = [
    `${name}, where does the target end after the push`,
    ...(grapples.length === 0 ? [] : ["is each listed grapple still in range"]),
    ...(linkedEffects.length === 0
      ? []
      : ["how far apart are the creatures of each listed linked effect"]),
  ];
  return `${[parts.slice(0, -1).join(", "), ...parts.slice(-1)]
    .filter((part) => part !== "")
    .join(", and ")}?`;
}

/** The push the fill states, or why it isn't one this use can make. */
function statedPush(
  push: StraightAwayPush,
  asked: LinksWithOthers,
  fill: TargetChoiceFill,
): StatedPush | string {
  const fact = pushFact(push, fill);
  if (fact === undefined) {
    return `${push.name} takes one attackForcedMovement fact for its user and the creature hit.`;
  }
  const { disposition } = fact;
  const ranges = (fill.spatialFacts ?? []).filter(isGrappleRange);
  const distances = (fill.spatialFacts ?? []).filter(isLinkDistance);
  return (
    dispositionIssue(push, disposition) ??
    grappleRangeIssue(push, asked.grapples, disposition, ranges) ??
    linkDistanceIssue(push, asked.linkedEffects, disposition, distances) ?? {
      disposition,
      ranges,
      distances,
    }
  );
}

/** Why the use can't move the creature this way, if it can't. */
function dispositionIssue(
  push: StraightAwayPush,
  disposition: BattleForcedMovementDisposition,
): string | null {
  if (disposition.kind === "pulled") {
    return `${push.name} pushes the creature straight away; it can't pull it.`;
  }
  if (disposition.distanceFeet > push.upToFeet) {
    return `${push.name} pushes the creature at most ${push.upToFeet} feet.`;
  }
  return disposition.kind === "blocked" && disposition.distanceFeet > 0
    ? `${push.name}: a creature that something stops sooner is pushed the feet it moved; blocked is for a creature that doesn't move.`
    : null;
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

/** Why the fill's distances don't answer the question, if they don't. */
function linkDistanceIssue(
  push: StraightAwayPush,
  links: readonly BattleLinkedEffectDistanceRequest[],
  disposition: BattleForcedMovementDisposition,
  distances: readonly LinkDistance[],
): string | null {
  if (disposition.kind === "blocked") {
    return distances.length === 0
      ? null
      : `${push.name}: a creature that doesn't move keeps its linked effects; state no linkedEffectCreaturesDistance fact.`;
  }
  const answered =
    distances.length === links.length &&
    links.every(
      (link) => distances.filter((fact) => sameLink(fact, link)).length === 1,
    );
  return answered
    ? null
    : `${push.name}: state one linkedEffectCreaturesDistance fact for each entry of pushRequest.linkedEffectDistanceRequests, and no other.`;
}

/** The fill's one forced-movement fact for this pusher and target, if so. */
function pushFact(push: StraightAwayPush, fill: TargetChoiceFill) {
  const facts = (fill.spatialFacts ?? []).filter(
    (fact) => !isGrappleRange(fact) && !isLinkDistance(fact),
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

function isLinkDistance(fact: BattleTargetSpatialFact): fact is LinkDistance {
  return fact.kind === "linkedEffectCreaturesDistance";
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
