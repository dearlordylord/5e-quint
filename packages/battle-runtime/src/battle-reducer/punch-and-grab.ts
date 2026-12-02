// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import { Result } from "effect";

import type {
  BattleAttackOutcomePoint,
  BattleGrappleLink,
  BattleState,
  BattleTargetChoiceHole,
  BattleTargetSpatialFact,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { applyGrappleSavingThrowOutcome } from "./attack-resolution.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { grapplerProcedureRef } from "./grappler-support-profile.ts";
import { grappleOutcomeHole } from "./hole-helpers.ts";
import {
  attackTargetDistanceFeet,
  grappleLinkForTarget,
} from "./movement-speed.ts";
import { admitStrengthOrDexteritySaveOutcome } from "./saving-throw-outcome-check.ts";
import { attackTargetConstraint } from "./statblock-attacks.ts";
import {
  offeredTriggeredUse,
  triggeredUseEntry,
  triggeredUseFollowUp,
  triggeredUseFollowUpFill,
  type ChosenTriggeredUse,
  type EarlierTriggeredUses,
  type TriggeredUseBodyResult,
  type TriggeredUseEntry,
  type TriggeredUseFollowUp,
} from "./triggered-use-stage.ts";

const PUNCH_AND_GRAB_GRAPPLE_STEP = "grapple";
const PUNCH_AND_GRAB_REACH_STEP = "reach";

type PunchAndGrabHit = {
  readonly useRef: BattleProcedureExecutionRef;
  readonly attackerId: CombatantId;
  readonly link: BattleGrappleLink;
};

/**
 * Grappler's Punch and Grab as a triggered use at the attack's hit point (SRD
 * 5.2.1: "When you hit a creature with an Unarmed Strike as part of the Attack
 * action on your turn, you can use both the Damage and the Grapple option.
 * You can use this benefit only once per turn."). A chosen use asks for the
 * grapple's saving throw.
 *
 * The grapple's reach is the one the attack's facts gave, unless a use ordered
 * before it at the point moved or pushed the attacker or the target: then the
 * use first names its target again for fresh table facts. Without a
 * `grappleTargetWithinReach` fact among them the target is out of reach, so
 * the grapple can't happen and the benefit is not used.
 */
export function punchAndGrabHitUseEntry(
  input: PunchAndGrabHitInput,
  point: BattleAttackOutcomePoint,
): TriggeredUseEntry | null {
  const hit = punchAndGrabHit(input);
  if (hit === null) return null;
  const steps = {
    reach: triggeredUseFollowUp(
      point,
      hit.useRef,
      PUNCH_AND_GRAB_REACH_STEP,
      "targetChoice",
    ),
    grapple: triggeredUseFollowUp(
      point,
      hit.useRef,
      PUNCH_AND_GRAB_GRAPPLE_STEP,
      "grappleOutcome",
    ),
  };
  return triggeredUseEntry(
    offeredTriggeredUse({
      useRef: hit.useRef,
      actorId: hit.attackerId,
      label: "Punch and Grab",
    }),
    (_choice, earlier) => punchAndGrabUse(input, hit, steps, earlier),
  );
}

type PunchAndGrabHitInput = {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly attackAction: boolean;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  readonly fills: TriggeredUseFills;
};

type PunchAndGrabSteps = {
  readonly reach: TriggeredUseFollowUp<"targetChoice">;
  readonly grapple: TriggeredUseFollowUp<"grappleOutcome">;
};

function punchAndGrabUse(
  input: PunchAndGrabHitInput,
  hit: PunchAndGrabHit,
  steps: PunchAndGrabSteps,
  earlier: EarlierTriggeredUses,
): ChosenTriggeredUse {
  if (
    !earlier.relocatedCreatureIds.has(input.attackerId) &&
    !earlier.relocatedCreatureIds.has(input.targetId)
  ) {
    return {
      followUps: [steps.grapple],
      run: (state) =>
        resolvePunchAndGrab(state, input.fills, hit, steps.grapple),
    };
  }
  const reach = triggeredUseFollowUpFill(input.fills, steps.reach);
  if (reach === undefined) {
    return {
      followUps: [steps.reach],
      run: () => ({
        tag: "needsHoles",
        holes: [punchAndGrabReachHole(input, hit, steps.reach)],
      }),
    };
  }
  if (reach.value !== input.targetId) {
    return {
      followUps: [steps.reach],
      run: () => ({
        tag: "invalid",
        message: "Punch and Grab's reach names the creature the attack hit.",
      }),
    };
  }
  const withinReach = (reach.spatialFacts ?? []).some(
    (fact) =>
      fact.kind === "grappleTargetWithinReach" &&
      fact.grapplerId === input.attackerId &&
      fact.targetId === input.targetId,
  );
  if (!withinReach) {
    return {
      followUps: [steps.reach],
      run: (state) => ({
        tag: "ok",
        state,
        shovePushes: [],
        movedCreatureIds: [],
      }),
    };
  }
  return {
    followUps: [steps.reach, steps.grapple],
    run: (state) => resolvePunchAndGrab(state, input.fills, hit, steps.grapple),
  };
}

/** Names the hit creature again, for the table's facts after a move. */
function punchAndGrabReachHole(
  input: PunchAndGrabHitInput,
  hit: PunchAndGrabHit,
  reach: TriggeredUseFollowUp<"targetChoice">,
): BattleTargetChoiceHole {
  return {
    kind: "targetChoice",
    holeId: reach.holeId,
    holeInstanceKey: reach.holeInstanceKey,
    label: "Punch and Grab target, within reach after the move?",
    choices: [input.targetId],
    procedureRef: hit.useRef,
    requiresTableSpatialFact: true,
  };
}

function resolvePunchAndGrab(
  state: BattleState,
  fills: TriggeredUseFills,
  hit: PunchAndGrabHit,
  grapple: TriggeredUseFollowUp<"grappleOutcome">,
): TriggeredUseBodyResult {
  const hole = grappleOutcomeHole(state, hit.link, grapple);
  const outcome = triggeredUseFollowUpFill(fills, grapple);
  if (outcome === undefined) return { tag: "needsHoles", holes: [hole] };
  const admission = admitStrengthOrDexteritySaveOutcome({
    hole,
    outcome,
    relationshipFactsIssue:
      "Grappler Punch and Grab relationship facts must answer the saving-throw hole request.",
  });
  if (Result.isFailure(admission)) {
    return { tag: "invalid", message: admission.failure };
  }
  const usedState = {
    ...state,
    currentTurnResources: {
      ...state.currentTurnResources,
      grapplerPunchAndGrabUsedThisTurn: [
        ...state.currentTurnResources.grapplerPunchAndGrabUsedThisTurn,
        hit.attackerId,
      ],
    },
  };
  return {
    tag: "ok",
    state: applyGrappleSavingThrowOutcome({
      state: usedState,
      link: hit.link,
      relationshipFacts: admission.success,
      outcome: outcome.value,
    }),
    shovePushes: [],
    movedCreatureIds: [],
  };
}

function punchAndGrabHit(input: PunchAndGrabHitInput): PunchAndGrabHit | null {
  const useRef = grapplerProcedureRef(
    input.state.combatants.get(input.attackerId),
  );
  if (
    useRef === null ||
    !input.attackAction ||
    currentActorId(input.state) !== input.attackerId ||
    input.attack.kind !== "unarmedStrike" ||
    input.state.currentTurnResources.grapplerPunchAndGrabUsedThisTurn.includes(
      input.attackerId,
    )
  ) {
    return null;
  }
  const link = grappleLinkForTarget(
    input.state,
    input.attackerId,
    input.targetId,
    grappleFactsForUnarmedStrikeHit(input),
  );
  return link.tag === "ok"
    ? { useRef, attackerId: input.attackerId, link: link.link }
    : null;
}

/**
 * The grapple's reach fact for a hit Unarmed Strike: the hit already placed
 * the target within the strike's reach.
 */
function grappleFactsForUnarmedStrikeHit(input: {
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: SupportedAttackActionOption;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}): readonly BattleTargetSpatialFact[] {
  if (
    input.targetSpatialFacts.some(
      (fact) =>
        fact.kind === "grappleTargetWithinReach" &&
        fact.grapplerId === input.attackerId &&
        fact.targetId === input.targetId,
    )
  ) {
    return input.targetSpatialFacts;
  }
  const distanceFeet = attackTargetDistanceFeet(
    input.targetSpatialFacts,
    input.attackerId,
    input.targetId,
    input.attack,
  );
  const constraint = attackTargetConstraint(input.attack);
  const hasAdmittedMeleeReach =
    distanceFeet !== null &&
    constraint.kind === "meleeReach" &&
    Number(distanceFeet) <= Number(constraint.reachFeet);
  if (!hasAdmittedMeleeReach) return input.targetSpatialFacts;
  return [
    ...input.targetSpatialFacts,
    {
      kind: "grappleTargetWithinReach" as const,
      grapplerId: input.attackerId,
      targetId: input.targetId,
    },
  ];
}
