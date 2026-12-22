import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { Match } from "effect";
import { combatantConditions } from "./combatant-conditions.ts";
import { combatantStateSenses } from "./observer-senses.ts";
import {
  gatherObserverSightFacts,
  resolveObserverSight,
  resolveObserverLocation,
  type BattleObserverSense,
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
function casterSenses(
  state: BattleState,
  caster: BattleCreatureState | undefined,
  battleObserverSenses: BattleObserverSenses | undefined,
): readonly BattleObserverSense[] {
  if (caster === undefined) return [];
  return (
    battleObserverSenses?.(state, caster.combatantId) ??
    combatantStateSenses(state, caster)
  );
}
/**
 * Whether the caster sees a point it chooses: its own conditions and senses,
 * with the table's facts about the point. A point is never Invisible or
 * hidden. Range, cover from the spell and where the point lies stay the
 * table's.
 */
export function casterSeesPoint(input: {
  readonly state: BattleState;
  readonly casterId: CombatantId;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
  readonly sightFacts: ObserverSightSpatialFacts;
}): boolean {
  const { state, casterId, battleObserverSenses, sightFacts } = input;
  const caster = state.combatants.get(casterId);
  return (
    caster !== undefined &&
    resolveObserverSight({
      observerBlinded: hasCondition(
        combatantConditions(state, caster),
        "blinded",
      ),
      targetHidden: false,
      targetInvisible: false,
      observerSeesInvisible: false,
      senses: casterSenses(state, caster, battleObserverSenses),
      spatial: sightFacts,
    }).tag === "sees"
  );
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
    senses: casterSenses(state, caster, input.battleObserverSenses),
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
