// KERNEL-COVERAGE: runtime-owner BATTLE.PERCEPTION.OBSERVER_SIGHT
// Whether a Reaction's responder sees the creature whose roll or attack it
// answers, for the reductions whose rule needs that. RAW anchors (SRD 5.2.1,
// classes.md): "Cutting Words", "a creature that you can see within 60 feet of
// yourself"; "Uncanny Dodge", "an attacker that you can see". The window opens
// for a responder that some place the table could give would let see the
// creature; the table's facts, given with the choice, settle it. The word an
// attack was made with, that its target can't see the attacker, stands for its
// hit and its damage too (ASSUMPTIONS.md A196).
import type {
  BattleInterruptCheckpointInput,
  BattleInterruptProcedureModifierChoice,
  BattleReactionSightRequirement,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import { factsIn } from "../asked-table-facts.ts";
import type { MovementFeet } from "@dnd/shared/types";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import { tableDeniesTargetSight } from "./attack-roll-mode-collector.ts";
import { combatantSightFacts } from "./observer-senses.ts";
import {
  blindsightPerceivesAt,
  type BattleObserverSenses,
  type ObserverSightSpatialFacts,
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
      /**
       * Absent when the table has nothing to answer: the rule needs no sight,
       * the responder sees itself, or the attack's facts have settled it.
       */
      readonly sightRequirement?: BattleReactionSightRequirement;
    };

/** What an attack's facts can say of its target's sight of the attacker. */
export type AttackSightFact = Extract<
  BattleTargetSpatialFact,
  {
    readonly kind:
      | "attackTargetCannotSeeAttacker"
      | "attackTargetDistance"
      | "spellTarget";
  }
>;

/** What the table said of who sees whom in the attack of a hit or of its damage. */
export function attackSightFacts(
  frame: Extract<
    BattleInterruptCheckpointInput,
    { readonly trigger: "attackHit" | "attackDamage" }
  >,
): readonly AttackSightFact[] {
  const facts =
    frame.trigger === "attackDamage"
      ? frame.continuation.target.spatialFacts
      : "fills" in frame.continuation
        ? frame.continuation.fills.flatMap(factsIn)
        : [];
  return facts.filter(
    (fact) =>
      fact.kind === "attackTargetCannotSeeAttacker" ||
      fact.kind === "attackTargetDistance" ||
      fact.kind === "spellTarget",
  );
}

type AttackSight = {
  readonly state: BattleState;
  readonly responderId: CombatantId;
  readonly targetId: CombatantId;
  readonly attackFacts: readonly AttackSightFact[];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
};

/**
 * What the attack was told of the responder's sight of its attacker, or
 * undefined when it was told nothing. As for the attack roll, only Blindsight
 * that reaches the attacker past a cover the table stated sees one that the
 * table says can't be seen.
 */
function sightSettledByAttack(
  input: AttackSight,
): "seen" | "unseen" | undefined {
  const { responderId, targetId, attackFacts } = input;
  if (!tableDeniesTargetSight(attackFacts, targetId, responderId)) {
    return undefined;
  }
  const observer = combatantSightFacts({
    state: input.state,
    observerId: responderId,
    targetId,
    battleObserverSenses: input.battleObserverSenses,
    spatial: undefined,
  });
  return observer !== undefined &&
    attackFacts.some((fact) => {
      const place = attackerPlace(fact, targetId, responderId);
      return place !== null && blindsightPerceivesAt(observer, place);
    })
    ? "seen"
    : "unseen";
}

/** Where the attack's own fact puts the attacker from its target. */
function attackerPlace(
  fact: AttackSightFact,
  attackerId: CombatantId,
  targetId: CombatantId,
): Pick<ObserverSightSpatialFacts, "distanceFeet" | "cover"> | null {
  if (fact.kind === "attackTargetCannotSeeAttacker") return null;
  const actorId = fact.kind === "spellTarget" ? fact.casterId : fact.actorId;
  const { distanceFeet, attackerCover } = fact;
  return actorId === attackerId &&
    fact.targetId === targetId &&
    distanceFeet !== undefined &&
    attackerCover !== undefined
    ? { distanceFeet, cover: attackerCover }
    : null;
}

/** Whether the responder could see the creature, before the table places it. */
export function reactionReductionSight(input: {
  readonly state: BattleState;
  readonly responderId: CombatantId;
  readonly targetId: CombatantId;
  /** The facts of the attack that the Reaction answers; none for another roll. */
  readonly attackFacts: readonly AttackSightFact[];
  readonly withinFeet?: MovementFeet;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): ReactionReductionSight {
  const { state, responderId, targetId, battleObserverSenses } = input;
  const settled = sightSettledByAttack(input);
  if (settled !== undefined) {
    return settled === "seen" ? { tag: "maySee" } : { tag: "cannotSee" };
  }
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
