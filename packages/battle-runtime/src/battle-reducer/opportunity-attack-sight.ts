// KERNEL-COVERAGE: runtime-owner BATTLE.PERCEPTION.OBSERVER_SIGHT
// Whether an Opportunity Attack's reactor sees the mover, through the shared
// sight decision: its conditions, effects and senses, and the threat's facts.
import type {
  BattleOpportunityAttackThreat,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { combatantSenses } from "./observer-senses.ts";
import {
  blindsightPerceivesAt,
  gatherObserverSightFacts,
  resolveObserverSight,
  type BattleObserverSenses,
  type ObserverSightDecision,
  type ObserverSightFacts,
} from "./observer-sight.ts";

function reactorSightFacts(
  state: BattleState,
  reactorId: CombatantId,
  moverId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): ObserverSightFacts | undefined {
  return gatherObserverSightFacts({
    state,
    observer: state.combatants.get(reactorId),
    target: state.combatants.get(moverId),
    senses: combatantSenses(state, reactorId, battleObserverSenses),
    spatial: undefined,
  });
}

/**
 * Whether the reactor sees the mover at the threat's distance and cover. Those
 * alone settle Blindsight and rule out a sense that falls short; Truesight
 * also needs the line, which only the threat's `moverSightFacts` give.
 */
export function opportunityAttackReactorSight(input: {
  readonly state: BattleState;
  readonly moverId: CombatantId;
  readonly threat: BattleOpportunityAttackThreat;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): ObserverSightDecision {
  const { threat } = input;
  const facts = reactorSightFacts(
    input.state,
    threat.reactorId,
    input.moverId,
    input.battleObserverSenses,
  );
  if (facts === undefined) return { tag: "doesNotSee" };
  const place = {
    distanceFeet: threat.distanceFeet,
    cover: threat.cover ?? "none",
  } as const;
  if (threat.moverSightFacts !== undefined) {
    return resolveObserverSight({
      ...facts,
      spatial: { ...threat.moverSightFacts, ...place },
    });
  }
  if (blindsightPerceivesAt(facts, place)) {
    return { tag: "sees", means: ["blindsight"] };
  }
  return resolveObserverSight({
    ...facts,
    senses: facts.senses.filter(
      (sense) =>
        sense.kind !== "blindsight" && place.distanceFeet <= sense.rangeFeet,
    ),
  });
}

/** Whether some place the table could put the mover lets the reactor see it. */
export function opportunityAttackReactorMaySee(
  state: BattleState,
  reactorId: CombatantId,
  moverId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): boolean {
  const facts = reactorSightFacts(
    state,
    reactorId,
    moverId,
    battleObserverSenses,
  );
  return (
    facts !== undefined && resolveObserverSight(facts).tag !== "doesNotSee"
  );
}
