// KERNEL-COVERAGE: runtime-owner BATTLE.PERCEPTION.OBSERVER_SIGHT
// Whether a Reaction's responder sees the creature whose roll or attack it
// answers, for the reductions whose rule needs that. RAW anchors (SRD 5.2.1,
// classes.md): "Cutting Words", "a creature that you can see within 60 feet of
// yourself"; "Uncanny Dodge", "an attacker that you can see". The window opens
// for a responder that some place the table could give would let see the
// creature; the table's facts, given with the choice, settle it.
import type {
  BattleInterruptProcedureModifierChoice,
  BattleReactionSightRequirement,
  BattleState,
} from "../battle-state-execution.ts";
import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import { combatantSightFacts } from "./observer-senses.ts";
import {
  resolveObserverSight,
  type BattleObserverSenses,
  type ObserverSightDecision,
  type ObserverSightSpatialFacts,
} from "./observer-sight.ts";

/** A creature's place relative to itself: nothing comes between. */
const OWN_PLACE: ObserverSightSpatialFacts = {
  distanceFeet: movementFeet(0),
  cover: "none",
  hasSightLine: true,
  illumination: "brightLight",
};

/** A reduction's offer as far as sight goes: none, or what the table must answer. */
export type ReactionReductionSight =
  | { readonly tag: "cannotSee" }
  | {
      readonly tag: "maySee";
      /** Absent when the responder sees itself, which needs no table answer. */
      readonly sightRequirement?: BattleReactionSightRequirement;
    };

function responderSight(input: {
  readonly state: BattleState;
  readonly responderId: CombatantId;
  readonly targetId: CombatantId;
  readonly spatial: ObserverSightSpatialFacts | undefined;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): ObserverSightDecision {
  const facts = combatantSightFacts({
    ...input,
    observerId: input.responderId,
  });
  return facts === undefined
    ? { tag: "doesNotSee" }
    : resolveObserverSight(facts);
}

/** Whether the responder could see the creature, before the table places it. */
export function reactionReductionSight(input: {
  readonly state: BattleState;
  readonly responderId: CombatantId;
  readonly targetId: CombatantId;
  readonly withinFeet?: MovementFeet;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): ReactionReductionSight {
  const { responderId, targetId } = input;
  const isSelf = responderId === targetId;
  const sight = responderSight({
    ...input,
    spatial: isSelf ? OWN_PLACE : undefined,
  });
  if (sight.tag === "doesNotSee") return { tag: "cannotSee" };
  return isSelf
    ? { tag: "maySee" }
    : {
        tag: "maySee",
        sightRequirement: {
          targetId,
          ...optionalProperty("withinFeet", input.withinFeet),
          sightFacts:
            sight.tag === "needsSpatialFacts" ? "required" : "optional",
        },
      };
}

/** Why the table's facts, or their absence, rule out the choice; null when they don't. */
export function reactionSightIssue(input: {
  readonly state: BattleState;
  readonly choice: BattleInterruptProcedureModifierChoice;
  readonly sightFacts: ObserverSightSpatialFacts | undefined;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): string | null {
  const { choice, sightFacts } = input;
  const requirement = choice.sightRequirement;
  if (requirement === undefined) {
    return sightFacts === undefined
      ? null
      : "This Reaction doesn't turn on seeing another creature, so it takes no sightFacts.";
  }
  if (sightFacts === undefined) {
    return requirement.sightFacts === "required"
      ? "Whether the responder sees the creature depends on a special sense: supply the choice's sightFacts."
      : null;
  }
  if (
    requirement.withinFeet !== undefined &&
    sightFacts.distanceFeet > requirement.withinFeet
  ) {
    return "The creature is beyond this Reaction's range.";
  }
  const sight = responderSight({
    state: input.state,
    responderId: choice.responderId,
    targetId: requirement.targetId,
    spatial: sightFacts,
    battleObserverSenses: input.battleObserverSenses,
  });
  return sight.tag === "sees"
    ? null
    : "The responder can't see the creature this Reaction answers.";
}
