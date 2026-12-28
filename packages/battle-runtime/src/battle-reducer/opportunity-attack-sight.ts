// KERNEL-COVERAGE: runtime-owner BATTLE.PERCEPTION.OBSERVER_SIGHT
// Whether an Opportunity Attack's reactor sees the mover, through the shared
// sight decision: its conditions, effects and senses, and the threat's facts.
import type {
  BattleOpportunityAttackThreat,
  BattleState,
} from "../battle-state-execution.ts";
import type { MovementFeet } from "@dnd/shared/types";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import {
  combatantSightFacts,
  resolveCombatantSight,
} from "./observer-senses.ts";
import {
  blindsightPerceivesAt,
  resolveObserverSight,
  type BattleObserverSenses,
  type ObserverSightLineFacts,
  type ObserverSightDecision,
} from "./observer-sight.ts";

/**
 * Whether the reactor sees the mover at the threat's distance and cover. Those
 * alone settle Blindsight and rule out a sense that falls short; Truesight
 * also needs the line, which only the threat's `moverSightFacts` give.
 */
export function opportunityAttackReactorSight(input: {
  readonly state: BattleState;
  readonly moverId: CombatantId;
  readonly threat: Pick<
    BattleOpportunityAttackThreat,
    "reactorId" | "distanceFeet" | "cover" | "moverSightFacts"
  >;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): ObserverSightDecision {
  const { threat } = input;
  const facts = combatantSightFacts({
    state: input.state,
    observerId: threat.reactorId,
    targetId: input.moverId,
    battleObserverSenses: input.battleObserverSenses,
    spatial: undefined,
  });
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

/** A line that only a sense which needs none can do without. */
const NO_LINE_OF_SIGHT = {
  hasSightLine: false,
  illumination: "darkness",
  obscuredBy: "heavyObscurement",
} as const satisfies ObserverSightLineFacts;

/**
 * What the report on a reactor that may see the mover makes of its
 * `moverSightFacts`: nothing where Blindsight shows it the mover whatever the
 * line, and they are required where only its Truesight could.
 */
export function moverSightFactsNeed(input: {
  readonly state: BattleState;
  readonly reactorId: CombatantId;
  readonly moverId: CombatantId;
  /** The distances that the table can report. */
  readonly distancesFeet: readonly MovementFeet[];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): "none" | "optional" | "required" {
  const { state, reactorId, moverId, battleObserverSenses } = input;
  const sightTags = (moverSightFacts?: ObserverSightLineFacts) =>
    input.distancesFeet.map(
      (distanceFeet) =>
        opportunityAttackReactorSight({
          state,
          moverId,
          threat: {
            reactorId,
            distanceFeet,
            ...optionalProperty("moverSightFacts", moverSightFacts),
          },
          battleObserverSenses,
        }).tag,
    );
  if (sightTags().includes("needsSpatialFacts")) return "required";
  return sightTags(NO_LINE_OF_SIGHT).every((tag) => tag === "sees")
    ? "none"
    : "optional";
}

/** Whether some place the table could put the mover lets the reactor see it. */
export function opportunityAttackReactorMaySee(
  state: BattleState,
  reactorId: CombatantId,
  moverId: CombatantId,
  battleObserverSenses: BattleObserverSenses | undefined,
): boolean {
  const sight = resolveCombatantSight({
    state,
    observerId: reactorId,
    targetId: moverId,
    battleObserverSenses,
    spatial: undefined,
  });
  return sight.tag !== "doesNotSee";
}
