import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { Match } from "effect";
import { combatantStateSenses } from "./observer-senses.ts";
import {
  gatherObserverSightFacts,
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
  const caster = state.combatants.get(casterId);
  const facts = gatherObserverSightFacts({
    state,
    observer: caster,
    target: state.combatants.get(saverId),
    senses:
      input.battleObserverSenses?.(state, casterId) ??
      (caster === undefined ? [] : combatantStateSenses(state, caster)),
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
