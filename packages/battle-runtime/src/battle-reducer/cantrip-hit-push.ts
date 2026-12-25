// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// Repelling Blast, a triggered use at the hit point of the cantrip it names.
import { movementFeet } from "@dnd/shared/types";
import type {
  BattleAfterDamageEvent,
  BattleAttackOutcomePoint,
  BattleShovePushOutcome,
  BattleForcedMovementDisposition,
  BattleState,
  BattleTargetChoiceHole,
  BattleTargetSpatialFact,
  TriggeredUseFills,
  TriggeredUseFollowUpFill,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type { CantripHitPush } from "../procedure-execution/spell-procedure-execution.ts";
import { creatureSizeIsAtMost } from "../statblock-attack-hit-condition-support.ts";
import { endGrapplesAfterStraightAwayPush } from "./creature-state-leaves.ts";
import { reportedDistanceBetween } from "./damage-taken-reaction-trigger-match.ts";
import { distanceAfterPushField } from "./distance-after-push.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import {
  offeredTriggeredUse,
  triggeredUseEntry,
  triggeredUseFollowUp,
  triggeredUseFollowUpFill,
  withCombatantAtPoint,
  type TriggeredUseBodyEntry,
  type TriggeredUseBodyResult,
  type TriggeredUseFollowUp,
} from "./triggered-use-stage.ts";

const PUSH_STEP = "cantripHitPush";

/** The push a hit of the cast cantrip offers, as admission found it. */
export type CantripHitPushOffer = CantripHitPush & {
  /** The cast's procedure, whose use the push is. */
  readonly useRef: BattleProcedureExecutionRef;
  readonly targetId: CombatantId;
  /** The caster's distance to the target, as the table gave it for the attack. */
  readonly distanceBeforeFeet: number;
};

/** What a hit that can push nobody passes on: a hit on a duplicate. */
export type NoPush = { readonly cantripHitPush?: never };
export const NO_PUSH: NoPush = {};

/**
 * The caster's distance to the target before the push. A cantrip that asks for
 * no distance, such as Chill Touch, touches its target: 5 feet, the least
 * distance between two creatures.
 */
function distanceBeforePushFeet(
  casterId: CombatantId,
  targetId: CombatantId,
  facts: readonly BattleTargetSpatialFact[],
): number {
  for (const fact of facts) {
    const distance = reportedDistanceBetween(fact, casterId, targetId);
    if (distance !== null) return distance;
  }
  return TOUCHED_TARGET_DISTANCE_FEET;
}

const TOUCHED_TARGET_DISTANCE_FEET = 5;

/** How far the cast's earlier beams pushed this creature straight away. */
export function feetPushedAway(
  targetId: CombatantId,
  pushes: readonly BattleShovePushOutcome[],
): number {
  return pushes.reduce(
    (sum, push) =>
      push.targetId === targetId && push.disposition.kind === "pushed"
        ? sum + push.disposition.distanceFeet
        : sum,
    0,
  );
}

/**
 * The push the cast's invocation offers at its hit on this creature, if any.
 * The distance before it adds the cast's earlier pushes of the creature
 * (ASSUMPTIONS.md A193).
 */
export function cantripHitPushOfferFor(input: {
  readonly invocation: {
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly hitPush?: CantripHitPush;
  };
  readonly casterId: CombatantId;
  readonly targetId: CombatantId;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  readonly earlierPushes: readonly BattleShovePushOutcome[];
}): { readonly cantripHitPush?: CantripHitPushOffer } {
  const { hitPush, sourceProcedureRef } = input.invocation;
  if (hitPush === undefined) return {};
  return {
    cantripHitPush: {
      useRef: sourceProcedureRef,
      targetId: input.targetId,
      ...hitPush,
      distanceBeforeFeet:
        distanceBeforePushFeet(
          input.casterId,
          input.targetId,
          input.targetSpatialFacts,
        ) + feetPushedAway(input.targetId, input.earlierPushes),
    },
  };
}

/**
 * How far the cantrip's pushes left the damaged creature from its caster, for
 * a Reaction to the damage (ASSUMPTIONS.md A193).
 */
export function distanceAfterCantripPushes(input: {
  readonly casterId: CombatantId;
  readonly damagedId: CombatantId;
  readonly facts: readonly BattleTargetSpatialFact[];
  readonly pushes: readonly BattleShovePushOutcome[];
}): Pick<BattleAfterDamageEvent, "distanceAfterPushFeet"> {
  return distanceAfterPushField({
    attackerId: input.casterId,
    targetId: input.damagedId,
    facts: input.facts,
    // A blocked push moved nobody.
    pushes: input.pushes.filter(
      ({ disposition }) => disposition.kind !== "blocked",
    ),
    relocatedCreatureIds: [],
    distanceBeforeFeet: distanceBeforePushFeet(
      input.casterId,
      input.damagedId,
      input.facts,
    ),
  });
}

/**
 * SRD 5.2.1 classes.md:9207, Repelling Blast: "When you hit a Large or smaller
 * creature with that cantrip, you can push the creature up to 10 feet
 * straight away from you." Offered at each hit on a creature small enough; a
 * chosen use asks the table where the creature ends.
 */
export function cantripHitPushUseEntry(
  input: {
    readonly state: BattleState;
    readonly actorId: CombatantId;
    readonly fills: TriggeredUseFills;
    readonly push: CantripHitPushOffer;
  },
  point: BattleAttackOutcomePoint,
): TriggeredUseBodyEntry | null {
  const { push } = input;
  const target = input.state.combatants.get(push.targetId);
  if (
    target === undefined ||
    !creatureSizeIsAtMost(
      combatantEffectiveSize(input.state, target),
      push.largestTargetSize,
    )
  ) {
    return null;
  }
  const step = triggeredUseFollowUp(
    point,
    push.useRef,
    PUSH_STEP,
    "targetChoice",
  );
  return triggeredUseEntry(
    offeredTriggeredUse({
      useRef: push.useRef,
      actorId: input.actorId,
      actsOn: [push.targetId],
      label: "Repelling Blast",
    }),
    () => ({
      followUps: [step],
      run: (state) =>
        withCombatantAtPoint(state, push.targetId, () =>
          pushedTarget({ ...input, state, step }),
        ),
    }),
  );
}

function pushedTarget(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly fills: TriggeredUseFills;
  readonly push: CantripHitPushOffer;
  readonly step: TriggeredUseFollowUp<"targetChoice">;
}): TriggeredUseBodyResult {
  const { push, step } = input;
  const fill = triggeredUseFollowUpFill(input.fills, step);
  if (fill === undefined) {
    return { tag: "needsHoles", holes: [pushHole(input.actorId, push, step)] };
  }
  const disposition = statedPush(input.actorId, push, fill);
  if (typeof disposition === "string") {
    return { tag: "invalid", message: disposition };
  }
  const state =
    disposition.kind === "pushed"
      ? endGrapplesAfterStraightAwayPush(
          input.state,
          input.actorId,
          push.targetId,
          movementFeet(push.distanceBeforeFeet + disposition.distanceFeet),
        )
      : input.state;
  return {
    tag: "ok",
    state,
    shovePushes: [{ targetId: push.targetId, disposition }],
    movedCreatureIds: [],
  };
}

function pushHole(
  actorId: CombatantId,
  push: CantripHitPushOffer,
  step: TriggeredUseFollowUp<"targetChoice">,
): BattleTargetChoiceHole {
  return {
    kind: "targetChoice",
    holeId: step.holeId,
    holeInstanceKey: step.holeInstanceKey,
    label: "Repelling Blast, where does the target end after the push?",
    choices: [push.targetId],
    procedureRef: push.useRef,
    requiresTableSpatialFact: true,
    pushRequest: {
      pusherId: actorId,
      targetId: push.targetId,
      upToFeet: movementFeet(push.upToFeet),
    },
  };
}

/** The push the fill states, or why it isn't one this use can make. */
function statedPush(
  actorId: CombatantId,
  push: CantripHitPushOffer,
  fill: Extract<TriggeredUseFollowUpFill, { readonly kind: "targetChoice" }>,
): BattleForcedMovementDisposition | string {
  const fact = pushFact(actorId, push, fill);
  if (fact === undefined) {
    return "Repelling Blast takes one attackForcedMovement fact for its caster and the creature hit.";
  }
  const { disposition } = fact;
  if (disposition.kind === "pulled") {
    return "Repelling Blast pushes the creature straight away; it can't pull it.";
  }
  if (disposition.distanceFeet > push.upToFeet) {
    return `Repelling Blast pushes the creature at most ${push.upToFeet} feet.`;
  }
  return disposition.kind === "blocked" && disposition.distanceFeet > 0
    ? "Repelling Blast: a creature that something stops sooner is pushed the feet it moved; blocked is for a creature that doesn't move."
    : disposition;
}

/** The fill's one forced-movement fact for this caster and target, if so. */
function pushFact(
  actorId: CombatantId,
  push: CantripHitPushOffer,
  fill: Extract<TriggeredUseFollowUpFill, { readonly kind: "targetChoice" }>,
) {
  const [fact, ...others] = fill.spatialFacts ?? [];
  return fill.value === push.targetId &&
    others.length === 0 &&
    fact?.kind === "attackForcedMovement" &&
    fact.attackerId === actorId &&
    fact.targetId === push.targetId
    ? fact
    : undefined;
}
