import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { Match } from "effect";
import { combatantSightFacts, combatantSenses } from "./observer-senses.ts";
import {
  gatherObserverFacts,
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
  return combatantSenses(state, caster.combatantId, battleObserverSenses);
}
/**
 * Why the caster can't target a spot with a spell, or undefined when it can.
 * RAW: .references/srd-5.2.1/spells.md, "Range" and "A Clear Path to the
 * Target" ("it can't be behind Total Cover").
 */
export function spellSpotOutOfReachReason(
  spot: string,
  { cover, distanceFeet }: ObserverSightSpatialFacts,
  rangeFeet: number,
): string | undefined {
  if (distanceFeet > rangeFeet) {
    return `${spot} must be within ${rangeFeet} feet of the caster.`;
  }
  return cover === "total" ? `${spot} can't be behind Total Cover.` : undefined;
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
      ...gatherObserverFacts(
        state,
        caster,
        casterSenses(state, caster, battleObserverSenses),
      ),
      targetHidden: false,
      targetInvisible: false,
      targetEthereal: false,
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
