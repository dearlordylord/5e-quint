// KERNEL-COVERAGE: runtime-owner BATTLE.PERCEPTION.OBSERVER_SIGHT
// Whether the caster sees the creature it chooses for a spell that needs "a
// creature you can see". RAW (SRD 5.2.1, rules-glossary.md "Invisible"): "You
// aren't affected by any effect that requires its target to be seen unless the
// effect's creator can somehow see you." The offer and the answer ask the same
// procedure, creatureChoiceSight: the battle knows the conditions, senses and
// effects, and the table's facts settle the rest (ASSUMPTIONS.md A106).
import type {
  BattleExecutableSpellInvocation,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { MovementFeet } from "@dnd/shared/types";
import type { CombatantId } from "../identity.ts";
import { combatantSenses } from "./observer-senses.ts";
import {
  gatherObserverFacts,
  resolveObserverSight,
  type ObserverSightSpatialFacts,
} from "./observer-sight.ts";
import {
  creatureChoiceSight,
  creatureChoiceSightIssue,
} from "./visible-creature-choice.ts";

/**
 * Whether the target's sight is settled, so that nothing asks again. A spell
 * goes on after a Reaction took its caster's sight (ASSUMPTIONS.md A190), and a
 * glyph's spell targets the creature that triggered it, seen or not.
 */
function sightIsSettled(
  state: BattleState,
  casterId: CombatantId,
  /** Undefined for an object or a space. */
  targetId: CombatantId | undefined,
  invocation: BattleExecutableSpellInvocation,
): boolean {
  if (invocation.targetChosenBy === "triggeredGlyph") return true;
  const phase = state.subjectResolutionPhase;
  return (
    phase.kind === "subjectContinuation" &&
    phase.acceptedSpellTargets?.some(
      (accepted) =>
        accepted.casterId === casterId &&
        accepted.targetId === targetId &&
        accepted.sourceProcedureRef === invocation.sourceProcedureRef,
    ) === true
  );
}

/**
 * Why the caster can't see an object or a space that the table calls visible,
 * or null. Neither is ever Invisible or hidden, so only the caster's own eyes
 * and senses count. With no exact distance the table's word covers the range of
 * its Blindsight too (ASSUMPTIONS.md A106).
 */
export function spellPlaceSightIssue(
  state: BattleState,
  casterId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
  distanceFeet?: MovementFeet,
): string | null {
  const caster = state.combatants.get(casterId);
  if (
    caster === undefined ||
    sightIsSettled(state, casterId, undefined, invocation) ||
    resolveObserverSight({
      ...gatherObserverFacts(
        state,
        caster,
        combatantSenses(state, casterId, undefined),
      ),
      targetHidden: false,
      targetInvisible: false,
      targetEthereal: false,
      spatial:
        distanceFeet === undefined
          ? undefined
          : {
              distanceFeet,
              cover: "none",
              hasSightLine: true,
              illumination: "brightLight",
            },
    }).tag !== "doesNotSee"
  )
    return null;
  return `The caster can't see ${
    distanceFeet === undefined
      ? "anything"
      : `a place ${distanceFeet} feet away`
  }, and the spell needs it to: a condition stops its eyes, and no sense of its own reaches that far.`;
}

/** Whether some place the table could give would let the caster see the target. */
export function spellTargetCouldBeSeen(
  state: BattleState,
  casterId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): boolean {
  return (
    sightIsSettled(state, casterId, targetId, invocation) ||
    creatureChoiceSight({
      state,
      observerId: casterId,
      targetId,
      battleObserverSenses: undefined,
    }).tag !== "cannotSee"
  );
}

/** Why the caster doesn't see the target, with the table's facts about it, or null. */
export function spellTargetSightIssue(
  state: BattleState,
  casterId: CombatantId,
  targetId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
  facts: readonly BattleTargetSpatialFact[],
): string | null {
  if (sightIsSettled(state, casterId, targetId, invocation)) return null;
  const pair = {
    state,
    observerId: casterId,
    targetId,
    battleObserverSenses: undefined,
  };
  const choice = creatureChoiceSight(pair);
  if (choice.tag === "cannotSee")
    return `The caster can't see ${targetId}, which the spell needs: a condition, a hiding place or another plane keeps it out of sight, and no fact of the table changes that.`;
  if (choice.tag === "seesSelf") return null;
  const sightFacts = sightFactsOf(facts, casterId, targetId);
  if (typeof sightFacts === "string") return sightFacts;
  const issue = creatureChoiceSightIssue({ ...pair, sightFacts });
  if (issue === null) return null;
  return issue === "factsMissing"
    ? `Whether the caster sees ${targetId} depends on a special sense: supply distanceFeet and targetSightFacts on its spellTarget fact.`
    : `The caster can't see ${targetId}, which the spell needs: the distanceFeet, cover and targetSightFacts of its spellTarget fact rule that out.`;
}

/** What the table says of the line to the target, if it says anything. */
function sightFactsOf(
  facts: readonly BattleTargetSpatialFact[],
  casterId: CombatantId,
  targetId: CombatantId,
): ObserverSightSpatialFacts | string | undefined {
  const fact = facts.find(
    (candidate) =>
      candidate.kind === "spellTarget" &&
      candidate.casterId === casterId &&
      candidate.targetId === targetId,
  );
  if (fact?.kind !== "spellTarget" || fact.targetSightFacts === undefined)
    return undefined;
  return fact.distanceFeet === undefined
    ? `The targetSightFacts of ${targetId} need the distanceFeet of its spellTarget fact.`
    : {
        distanceFeet: fact.distanceFeet,
        cover: fact.cover ?? "none",
        ...fact.targetSightFacts,
      };
}
