// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
import { Match, Result } from "effect";

import type {
  BattleAttackOutcomePoint,
  BattleGrappleLink,
  BattleState,
  BattleTargetSpatialFact,
  BattleUnarmedStrikeDistanceRequest,
  TriggeredUseFills,
} from "../battle-state-execution.ts";
import {
  attackExecutionSelectionForOption,
  type BoundCharacterUnarmedStrikeActionOption,
  type BoundSupportedAttackActionOption,
  type SupportedAttackActionOption,
} from "../battle-action-options.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";
import { applyGrappleSavingThrowOutcome } from "./attack-resolution.ts";
import { factAnswersRequest } from "./chosen-target-fact.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { d20TestOutcomeThatStands } from "./d20-test-rolls-that-stand.ts";
import { grapplerProcedureRef } from "./grappler-support-profile.ts";
import { grappleOutcomeHole } from "./hole-helpers.ts";
import {
  attackTargetDistanceFeet,
  grappleLinkForTarget,
  hasGrappleReachFact,
} from "./movement-speed.ts";
import { admitStrengthOrDexteritySaveOutcome } from "./saving-throw-outcome-check.ts";
import { attackTargetConstraint } from "./statblock-attacks.ts";
import {
  afterFailedSave,
  offeredTriggeredUse,
  triggeredUseEntry,
  triggeredUseFollowUp,
  triggeredUseFollowUpFill,
  tableFactsAtUse,
  type ChosenTriggeredUse,
  type EarlierTriggeredUses,
  type TriggeredUseBodyResult,
  type TriggeredUseBodyEntry,
  type TriggeredUseFollowUp,
} from "./triggered-use-stage.ts";

const PUNCH_AND_GRAB_GRAPPLE_STEP = "grapple";
const PUNCH_AND_GRAB_REACH_STEP = "reach";

type PunchAndGrabHit = {
  readonly useRef: BattleProcedureExecutionRef;
  readonly attackerId: CombatantId;
  readonly attack: BoundCharacterUnarmedStrikeActionOption;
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
 * use first asks how far the target is now. Out of reach, the grapple can't
 * happen, but the once-per-turn benefit is spent (ASSUMPTIONS.md A89). The
 * grapple's hold (hand, escape DC, reach) doesn't depend on where the creatures
 * stand, so the hit's link stands.
 */
export function punchAndGrabHitUseEntry(
  input: PunchAndGrabHitInput,
  point: BattleAttackOutcomePoint,
): TriggeredUseBodyEntry | null {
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
      actsOn: [input.targetId],
      label: "Punch and Grab",
    }),
    (_choice, earlier) => punchAndGrabUse(input, hit, steps, earlier),
  );
}

type PunchAndGrabHitInput = {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly targetId: CombatantId;
  readonly attack: BoundSupportedAttackActionOption;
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
  const grappleUse = (
    followUps: readonly TriggeredUseFollowUp[],
  ): ChosenTriggeredUse => ({
    followUps,
    run: (state) => resolvePunchAndGrab(state, input.fills, hit, steps.grapple),
  });
  const request = targetDistanceRequest(hit);
  const facts = tableFactsAtUse({
    fills: input.fills,
    earlier,
    step: steps.reach,
    useRef: hit.useRef,
    attackerId: input.attackerId,
    targetId: input.targetId,
    label: "Punch and Grab, how far is the target after the move?",
    request,
  });
  return Match.value(facts).pipe(
    Match.discriminator("tag")("atHit", () => grappleUse([steps.grapple])),
    Match.discriminator("tag")(
      "needsFacts",
      ({ hole }): ChosenTriggeredUse => ({
        followUps: [steps.reach],
        run: () => ({ tag: "needsHoles", holes: [hole] }),
      }),
    ),
    Match.discriminator("tag")(
      "invalid",
      ({ message }): ChosenTriggeredUse => ({
        followUps: [steps.reach],
        run: () => ({ tag: "invalid", message }),
      }),
    ),
    Match.discriminator("tag")(
      "fresh",
      ({ facts: freshFacts }): ChosenTriggeredUse => {
        const reach = freshGrappleReach(hit.link, request, freshFacts);
        if (reach === "withinReach")
          return grappleUse([steps.reach, steps.grapple]);
        return {
          followUps: [steps.reach],
          run: (state) =>
            reach === "outOfReach"
              ? {
                  tag: "ok",
                  state: punchAndGrabSpent(state, hit.attackerId),
                  shovePushes: [],
                  movedCreatureIds: [],
                }
              : {
                  tag: "invalid",
                  message:
                    "Punch and Grab takes one attackTargetDistance fact for its attacker and the creature hit.",
                },
        };
      },
    ),
    Match.exhaustive,
  );
}

/** The attack's own distance fact, asked again once a creature has moved. */
function targetDistanceRequest({
  attackerId,
  attack,
}: PunchAndGrabHit): BattleUnarmedStrikeDistanceRequest {
  return {
    kind: "attackTargetDistance",
    actorId: attackerId,
    ...attackExecutionSelectionForOption(attack),
  };
}

function freshGrappleReach(
  link: BattleGrappleLink,
  request: BattleUnarmedStrikeDistanceRequest,
  facts: readonly BattleTargetSpatialFact[],
): "withinReach" | "outOfReach" | "invalid" {
  const [fact, ...others] = facts;
  if (
    fact === undefined ||
    others.length > 0 ||
    !factAnswersRequest(fact, request) ||
    fact.targetId !== link.targetId
  )
    return "invalid";
  return fact.distanceFeet <= link.reachFeet ? "withinReach" : "outOfReach";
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
  const savingThrow = d20TestOutcomeThatStands(admission.success.savingThrow);
  const usedState = punchAndGrabSpent(state, hit.attackerId);
  const applied: TriggeredUseBodyResult = {
    tag: "ok",
    state: applyGrappleSavingThrowOutcome({
      state: usedState,
      link: hit.link,
      relationshipFacts: admission.success.relationshipFacts,
      savingThrow,
    }),
    shovePushes: [],
    movedCreatureIds: [],
  };
  return savingThrow.succeeded
    ? applied
    : afterFailedSave(applied, hit.link.targetId);
}

/** Punch and Grab's once-per-turn benefit, spent by the attacker. */
function punchAndGrabSpent(
  state: BattleState,
  attackerId: CombatantId,
): BattleState {
  return {
    ...state,
    currentTurnResources: {
      ...state.currentTurnResources,
      grapplerPunchAndGrabUsedThisTurn: [
        ...state.currentTurnResources.grapplerPunchAndGrabUsedThisTurn,
        attackerId,
      ],
    },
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
    ? {
        useRef,
        attackerId: input.attackerId,
        attack: input.attack,
        link: link.link,
      }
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
    hasGrappleReachFact(
      input.targetSpatialFacts,
      input.attackerId,
      input.targetId,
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
