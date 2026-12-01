// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import { Result } from "effect";

import type {
  BattleAttackOutcomePoint,
  BattleGrappleLink,
  BattleState,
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
  type TriggeredUseBodyResult,
  type TriggeredUseEntry,
  type TriggeredUseFollowUp,
} from "./triggered-use-stage.ts";

const PUNCH_AND_GRAB_GRAPPLE_STEP = "grapple";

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
 */
export function punchAndGrabHitUseEntry(
  input: {
    readonly state: BattleState;
    readonly attackerId: CombatantId;
    readonly targetId: CombatantId;
    readonly attack: SupportedAttackActionOption;
    readonly attackAction: boolean;
    readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
    readonly fills: TriggeredUseFills;
  },
  point: BattleAttackOutcomePoint,
): TriggeredUseEntry | null {
  const hit = punchAndGrabHit(input);
  if (hit === null) return null;
  const grapple = triggeredUseFollowUp(
    point,
    hit.useRef,
    PUNCH_AND_GRAB_GRAPPLE_STEP,
    "grappleOutcome",
  );
  return triggeredUseEntry(
    offeredTriggeredUse({
      useRef: hit.useRef,
      actorId: hit.attackerId,
      label: "Punch and Grab",
    }),
    () => ({
      followUps: [grapple],
      run: (state) => resolvePunchAndGrab(state, input.fills, hit, grapple),
    }),
  );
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
  };
}

function punchAndGrabHit(
  input: Parameters<typeof punchAndGrabHitUseEntry>[0],
): PunchAndGrabHit | null {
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
