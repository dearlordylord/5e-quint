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
import type { MovementFeet } from "@dnd/shared/types";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import type {
  BattleObserverSenses,
  ObserverSightSpatialFacts,
} from "./observer-sight.ts";
import {
  creatureChoiceSight,
  creatureChoiceSightIssue,
} from "./visible-creature-choice.ts";

/** A reduction's offer as far as sight goes: none, or what the table must answer. */
export type ReactionReductionSight =
  | { readonly tag: "cannotSee" }
  | {
      readonly tag: "maySee";
      /** Absent when the table has nothing to answer: the rule needs no sight, or the responder sees itself. */
      readonly sightRequirement?: BattleReactionSightRequirement;
    };

/** Whether the responder could see the creature, before the table places it. */
export function reactionReductionSight(input: {
  readonly state: BattleState;
  readonly responderId: CombatantId;
  readonly targetId: CombatantId;
  readonly withinFeet?: MovementFeet;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): ReactionReductionSight {
  const { state, responderId, targetId, battleObserverSenses } = input;
  const sight = creatureChoiceSight({
    state,
    observerId: responderId,
    targetId,
    battleObserverSenses,
  });
  if (sight.tag === "cannotSee") return sight;
  return sight.tag === "seesSelf"
    ? { tag: "maySee" }
    : {
        tag: "maySee",
        sightRequirement: {
          targetId,
          ...optionalProperty("withinFeet", input.withinFeet),
          sightFacts: sight.sightFacts,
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
  const issue = creatureChoiceSightIssue({
    state: input.state,
    observerId: choice.responderId,
    targetId: requirement.targetId,
    battleObserverSenses: input.battleObserverSenses,
    sightFacts,
    ...optionalProperty("withinFeet", requirement.withinFeet),
  });
  if (issue === "factsMissing") {
    return "Whether the responder sees the creature depends on a special sense: supply the choice's sightFacts.";
  }
  if (issue === "beyondRange") {
    return `The sightFacts put the creature beyond this Reaction's ${requirement.withinFeet} feet.`;
  }
  return issue === null
    ? null
    : "The responder can't see the creature this Reaction answers.";
}
