import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { Match } from "effect";
import { combatantSightFacts } from "./observer-senses.ts";
import {
  resolveObserverSight,
  resolveObserverLocation,
  type BattleObserverSenses,
  type ObserverLocationDecision,
  type ObserverSightDecision,
  type ObserverSightSpatialFacts,
} from "./observer-sight.ts";
export function casterSightSpatialIssue(
  facts: ObserverSightSpatialFacts | undefined,
  radiusFeet: number,
): string | null {
  if (facts === undefined) return null;
  if (facts.distanceFeet > radiusFeet)
    return "The target is outside this Emanation's radius.";
  return facts.cover === "total"
    ? "Total Cover excludes the target from this Emanation."
    : null;
}
export function casterSightOfTarget(input: {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly saverId: CombatantId;
  readonly battleObserverSenses?: BattleObserverSenses;
  readonly sightFacts: ObserverSightSpatialFacts | undefined;
}): ObserverLocationDecision {
  const { state, casterId, saverId, sightFacts } = input;
  const facts = combatantSightFacts({
    state,
    observerId: casterId,
    targetId: saverId,
    battleObserverSenses: input.battleObserverSenses,
    spatial: sightFacts,
  });
  if (facts === undefined) return { tag: "notLocated" };
  return sightFacts === undefined
    ? observerSightAsLocation(resolveObserverSight(facts))
    : resolveObserverLocation(facts);
}
function observerSightAsLocation(
  sight: ObserverSightDecision,
): ObserverLocationDecision {
  return Match.value(sight).pipe(
    Match.when({ tag: "sees" }, ({ means }) => ({
      tag: "bySight" as const,
      means,
    })),
    Match.when({ tag: "needsSpatialFacts" }, () => ({
      tag: "needsSpatialFacts" as const,
    })),
    Match.when({ tag: "doesNotSee" }, () => ({ tag: "notLocated" as const })),
    Match.exhaustive,
  );
}
