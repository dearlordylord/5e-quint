// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// Repelling Blast, a triggered use at the hit point of the cantrip it names.
import { movementFeet } from "@dnd/shared/types";
import type {
  BattleAfterDamageEvent,
  BattleAttackOutcomePoint,
  BattleShovePushOutcome,
  BattleState,
  BattleTargetSpatialFact,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import type { CantripHitPush } from "../procedure-execution/spell-procedure-execution.ts";
import { creatureSizeIsAtMost } from "../statblock-attack-hit-condition-support.ts";
import { endGrapplesAfterStraightAwayPush } from "./creature-state-leaves.ts";
import {
  distanceAfterPushField,
  distanceBeforePush,
} from "./distance-after-push.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import { straightAwayPushAnswer } from "./straight-away-push.ts";
import {
  offeredTriggeredUse,
  triggeredUseEntry,
  triggeredUseFollowUp,
  withCombatantAtPoint,
  type TriggeredUseBodyEntry,
  type TriggeredUseBodyResult,
  type TriggeredUseFollowUp,
} from "./triggered-use-stage.ts";

const PUSH_STEP = "cantripHitPush";
const REPELLING_BLAST = "Repelling Blast";

/** The push a hit of the cast cantrip offers, as admission found it. */
export type CantripHitPushOffer = CantripHitPush & {
  /** The cast's procedure, whose use the push is. */
  readonly useRef: BattleProcedureExecutionRef;
  readonly targetId: CombatantId;
  /** The caster's distance to the target when the cantrip hits it. */
  readonly distanceBeforeFeet: number;
};

/** What a hit that can push nobody passes on: a hit on a duplicate. */
export type NoPush = { readonly cantripHitPush?: never };
export const NO_PUSH: NoPush = {};

/**
 * The distance before the push when the cantrip asks for none: Chill Touch
 * touches its target, and 5 feet is the least distance between two creatures.
 */
const TOUCHED_TARGET_DISTANCE_FEET = 5;

/** The push the cast's invocation offers at its hit on this creature, if any. */
export function cantripHitPushOfferFor(input: {
  readonly invocation: {
    readonly sourceProcedureRef: BattleProcedureExecutionRef;
    readonly hitPush?: CantripHitPush;
  };
  readonly casterId: CombatantId;
  readonly targetId: CombatantId;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}): { readonly cantripHitPush?: CantripHitPushOffer } {
  const { hitPush, sourceProcedureRef } = input.invocation;
  if (hitPush === undefined) return {};
  return {
    cantripHitPush: {
      useRef: sourceProcedureRef,
      targetId: input.targetId,
      ...hitPush,
      distanceBeforeFeet:
        distanceBeforePush({
          attackerId: input.casterId,
          targetId: input.targetId,
          facts: input.targetSpatialFacts,
        }) ?? TOUCHED_TARGET_DISTANCE_FEET,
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
    distanceBeforeFeet: TOUCHED_TARGET_DISTANCE_FEET,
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
      label: REPELLING_BLAST,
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
  const answer = straightAwayPushAnswer(
    { ...push, name: REPELLING_BLAST, pusherId: input.actorId },
    input.fills,
    step,
  );
  if (answer.tag !== "stated") return answer;
  const { disposition } = answer;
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
