// KERNEL-COVERAGE: runtime-owner BATTLE.PERCEPTION.OBSERVER_SIGHT
import type {
  BattleState,
  BattleTargetSpatialFact,
  BattleUnitFeatureTargetSpatialFactRequest,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import {
  creatureChoiceSightIssue,
  targetSightIssueMessage,
} from "./visible-creature-choice.ts";

type FeatureTargetFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: BattleUnitFeatureTargetSpatialFactRequest["kind"] }
>;

/** Why the table's facts don't let the feature or item target the creature. */
export function featureTargetEvidenceIssue(input: {
  readonly state: BattleState;
  readonly spatialFacts: readonly BattleTargetSpatialFact[] | undefined;
  readonly request: BattleUnitFeatureTargetSpatialFactRequest;
  readonly targetId: CombatantId;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): string | null {
  const { state, spatialFacts = [], request, targetId } = input;
  const facts = featureTargetFacts(spatialFacts, request, targetId);
  if (facts.length === 0)
    return "The target requires the table-supplied target evidence its hole asks for.";
  for (const fact of facts) {
    if (fact.kind !== "unitFeatureVisibleTargetWithinRange") continue;
    const issue = creatureChoiceSightIssue({
      state,
      observerId: fact.actorId,
      targetId: fact.targetId,
      battleObserverSenses: input.battleObserverSenses,
      sightFacts: fact.sightFacts,
      withinFeet: fact.rangeFeet,
    });
    if (issue !== null) return targetSightIssueMessage(issue);
    // playing-the-game.md, "Cover": Total Cover "Can't be targeted directly".
    // A creature behind a window is seen and still can't be targeted.
    if (fact.sightFacts?.cover === "total")
      return "The sightFacts put the target behind Total Cover.";
  }
  return null;
}

/** The table's facts that answer the hole's request for this target. */
function featureTargetFacts(
  facts: readonly BattleTargetSpatialFact[],
  request: BattleUnitFeatureTargetSpatialFactRequest,
  targetId: CombatantId,
): readonly FeatureTargetFact[] {
  return facts.filter(
    (fact): fact is FeatureTargetFact =>
      fact.kind === request.kind &&
      fact.actorId === request.actorId &&
      fact.targetId === targetId &&
      fact.sourceProcedureRef === request.sourceProcedureRef &&
      fact.rangeFeet === request.rangeFeet,
  );
}
