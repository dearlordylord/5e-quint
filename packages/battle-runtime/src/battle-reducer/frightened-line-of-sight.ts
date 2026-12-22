// KERNEL-COVERAGE: runtime-owner BATTLE.PERCEPTION.OBSERVER_SIGHT BATTLE.CONDITION.FRIGHTENED_SOURCE
// Whether a Frightened creature has line of sight to a source of its fear. RAW
// anchor (SRD 5.2.1, rules-glossary.md, "Frightened"): "You have Disadvantage
// on ability checks and attack rolls while the source of fear is within line of
// sight." Line of sight isn't sight: being Blinded, or a source that is
// Invisible, doesn't break it (ASSUMPTIONS.md A106).
import {
  holeId,
  holeInstanceKey,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { isReadonlyArrayNonEmpty } from "effect/Array";
import {
  givesCondition,
  isConditionActiveEffect,
} from "../active-effect/condition-ledger.ts";
import type {
  BattleFrightenedSourceSightFactsHole,
  BattleFrightenedSourceSightRequest,
  BattleFill,
  BattleHole,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import { combatantConditions } from "./combatant-conditions.ts";
import { combatantSenses } from "./observer-senses.ts";
import {
  resolveObserverLineOfSight,
  type BattleObserverSenses,
  type ObserverSightSpatialFacts,
} from "./observer-sight.ts";
import type { SpatialQualificationIssue } from "./ranged-attack-close-combat.ts";

const FRIGHTENED_SOURCE_SIGHT_PROTOCOL_ID =
  "battle:frightened:frightened-source-sight";
const FRIGHTENED_SOURCE_SIGHT_HOLE_ID = holeId(
  FRIGHTENED_SOURCE_SIGHT_PROTOCOL_ID,
);

export type FrightenedSourceSightFact = Extract<
  BattleTargetSpatialFact,
  { readonly kind: "frightenedSourceSight" }
>;

export function isFrightenedSourceSightFact(
  fact: BattleTargetSpatialFact,
): fact is FrightenedSourceSightFact {
  return fact.kind === "frightenedSourceSight";
}

/**
 * The creatures in the battle that a creature is Frightened of. A Frightened
 * condition with no source in the battle gives none: its line of sight stays
 * with the table.
 */
export function frightenedSourceIds(
  state: BattleState,
  creatureId: CombatantId,
): readonly CombatantId[] {
  const creature = state.combatants.get(creatureId);
  if (
    creature === undefined ||
    !hasCondition(combatantConditions(state, creature), "frightened")
  ) {
    return [];
  }
  const sourceIds = creature.activeEffects.flatMap((effect) =>
    isConditionActiveEffect(effect) &&
    givesCondition(effect, "frightened") &&
    state.combatants.has(effect.sourceCombatantId)
      ? [effect.sourceCombatantId]
      : [],
  );
  return [...new Set(sourceIds)];
}

function frightenedSourceSightRequest(
  state: BattleState,
  observerId: CombatantId,
): BattleFrightenedSourceSightRequest | undefined {
  const sourceIds = frightenedSourceIds(state, observerId);
  return isReadonlyArrayNonEmpty(sourceIds)
    ? { observerId, sourceIds }
    : undefined;
}

/**
 * What an attack's target hole tells the table about the attacker's fear, when
 * its roll turns on it.
 */
export function frightenedSourceSightRequestField(
  state: BattleState,
  attackerId: CombatantId,
): {
  readonly frightenedSourceSightRequest?: BattleFrightenedSourceSightRequest;
} {
  return optionalProperty(
    "frightenedSourceSightRequest",
    frightenedSourceSightRequest(state, attackerId),
  );
}

/** Where the table's other facts already put one of the sources. */
export type PlacedFrightenedSource = {
  readonly sourceId: CombatantId;
  readonly spatial: ObserverSightSpatialFacts;
};

/**
 * Whether any source of the creature's fear is within its line of sight. One
 * that is settles it; otherwise every source needs the table's facts, since an
 * unplaced one is unknown, not out of sight.
 */
export function frightenedSourceWithinLineOfSight(input: {
  readonly state: BattleState;
  readonly observerId: CombatantId;
  readonly facts: readonly BattleTargetSpatialFact[];
  readonly placedSource?: PlacedFrightenedSource;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): boolean | SpatialQualificationIssue {
  const { state, observerId, placedSource } = input;
  const senses = combatantSenses(state, observerId, input.battleObserverSenses);
  const answers = frightenedSourceIds(state, observerId).map((sourceId) => {
    const given = input.facts
      .filter(isFrightenedSourceSightFact)
      .filter(
        (fact) => fact.observerId === observerId && fact.sourceId === sourceId,
      );
    if (given.length > 1) return "duplicate";
    return resolveObserverLineOfSight({
      senses,
      spatial:
        given[0]?.sightFacts ??
        (placedSource?.sourceId === sourceId
          ? placedSource.spatial
          : undefined),
    }).tag;
  });
  if (answers.includes("duplicate")) {
    return {
      tag: "invalid",
      message:
        "A source of a Frightened creature's condition takes at most one frightenedSourceSight fact.",
    };
  }
  if (answers.includes("withinLineOfSight")) return true;
  return answers.includes("needsSpatialFacts")
    ? {
        tag: "invalid",
        message:
          "A Frightened creature's roll turns on its line of sight to the source of its condition: supply a frightenedSourceSight fact for each source.",
      }
    : false;
}

/**
 * The hole a Frightened creature's ability check starts with: the table places
 * each source of its fear before the check's roll mode is known.
 */
function frightenedSourceSightHole(
  state: BattleState,
  observerId: CombatantId,
): BattleFrightenedSourceSightFactsHole | undefined {
  const request = frightenedSourceSightRequest(state, observerId);
  return request === undefined
    ? undefined
    : {
        kind: "targetSpatialFacts",
        holeId: FRIGHTENED_SOURCE_SIGHT_HOLE_ID,
        holeInstanceKey: holeInstanceKey(FRIGHTENED_SOURCE_SIGHT_PROTOCOL_ID),
        label: "Line of sight to the Frightened creature's source",
        requiresTableSpatialFact: true,
        frightenedSourceSightRequest: request,
      };
}

/**
 * The hole an ability check is discovered with: the check's own, or the sight
 * of the roller's fear that has to be settled first.
 */
export function abilityCheckInitialHole<Hole extends BattleHole>(
  state: BattleState,
  rollerId: CombatantId,
  checkHole: Hole,
): Hole | BattleFrightenedSourceSightFactsHole {
  return frightenedSourceSightHole(state, rollerId) ?? checkHole;
}

/** What an ability check knows of its roller's fear before the roll. */
export type AbilityCheckFrightenedSight =
  | {
      readonly tag: "needsTableFacts";
      readonly holes: ReadonlyNonEmptyArray<BattleFrightenedSourceSightFactsHole>;
    }
  | {
      readonly tag: "settled";
      readonly frightenedSourceWithinLineOfSight: boolean;
      /** The check's fills other than the sight of the roller's fear. */
      readonly otherFills: readonly BattleFill[];
    }
  | SpatialQualificationIssue;

/** Reads the table's answer to `frightenedSourceSightHole`, or asks for it. */
export function abilityCheckFrightenedSight(
  input: {
    readonly state: BattleState;
    readonly fills: readonly BattleFill[];
    readonly battleObserverSenses?: BattleObserverSenses;
  },
  rollerId: CombatantId,
): AbilityCheckFrightenedSight {
  const hole = frightenedSourceSightHole(input.state, rollerId);
  if (hole === undefined) {
    return {
      tag: "settled",
      frightenedSourceWithinLineOfSight: false,
      otherFills: input.fills,
    };
  }
  const answers = input.fills.flatMap((fill) =>
    fill.kind === "targetSpatialFacts" && fill.holeId === hole.holeId
      ? [fill]
      : [],
  );
  const [answer] = answers;
  if (answer === undefined) return { tag: "needsTableFacts", holes: [hole] };
  if (answers.length > 1 || !answersRequest(answer.spatialFacts, hole)) {
    return {
      tag: "invalid",
      message:
        "A Frightened creature's line of sight takes one frightenedSourceSight fact for each source it names, and nothing else.",
    };
  }
  const sight = frightenedSourceWithinLineOfSight({
    state: input.state,
    observerId: rollerId,
    facts: answer.spatialFacts,
    battleObserverSenses: input.battleObserverSenses,
  });
  return typeof sight === "boolean"
    ? {
        tag: "settled",
        frightenedSourceWithinLineOfSight: sight,
        otherFills: input.fills.filter((fill) => fill !== answer),
      }
    : sight;
}

function answersRequest(
  facts: readonly BattleTargetSpatialFact[],
  hole: BattleFrightenedSourceSightFactsHole,
): boolean {
  const { observerId, sourceIds } = hole.frightenedSourceSightRequest;
  return (
    facts.length === sourceIds.length &&
    facts.every(
      (fact) =>
        isFrightenedSourceSightFact(fact) &&
        fact.observerId === observerId &&
        sourceIds.includes(fact.sourceId),
    )
  );
}
