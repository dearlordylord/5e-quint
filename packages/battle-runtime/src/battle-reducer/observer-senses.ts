import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { optionalProperty } from "../optional-property.ts";
import type { OngoingFeatureSenseGrant } from "../unit-feature-execution-constants.ts";
import { activeOngoingFeatureSenseGrants } from "./creature-state-queries.ts";
import { activeDruidWildShapeForm } from "./druid-wild-shape.ts";
import {
  gatherObserverSightFacts,
  resolveObserverSight,
  type BattleObserverSense,
  type BattleObserverSenses,
  type ObserverSightDecision,
  type ObserverSightFacts,
  type ObserverSightSpatialFacts,
} from "./observer-sight.ts";

/**
 * The special senses the battle state itself records for a combatant: a Stat
 * Block's senses, or those of a character's active Wild Shape form, Eldritch
 * Invocations, active ongoing features, class features and species traits.
 */
export function combatantStateSenses(
  state: BattleState,
  combatant: BattleCreatureState,
): readonly BattleObserverSense[] {
  if (combatant.origin.kind === "statBlock") {
    return combatant.origin.mechanics.specialSenses;
  }
  const form = activeDruidWildShapeForm(state, combatant);
  return longestSenses([
    ...(form?.statBlock.senses ?? []),
    ...combatant.origin.invocationFeatures.flatMap((feature) =>
      feature.tag === "normalSightInTheDark"
        ? [{ kind: feature.tag, rangeFeet: feature.rangeFeet }]
        : [],
    ),
    ...activeOngoingFeatureSenseGrants(state, combatant).map(grantedSense),
    // Wild Shape sets species traits aside and keeps class features (SRD
    // 5.2.1 classes.md, Wild Shape, "Game Statistics").
    ...combatant.origin.passiveSenses.flatMap(({ grantedBy, sense }) =>
      form !== null && grantedBy === "speciesTrait" ? [] : [sense],
    ),
  ]);
}

/**
 * Two sources of one sense don't add up: the longer range covers the shorter,
 * as when a Drow's lineage increases the range of an Elf's Darkvision.
 */
function longestSenses(
  senses: readonly BattleObserverSense[],
): readonly BattleObserverSense[] {
  return senses.filter(
    (sense, index) =>
      !senses.some(
        (other, otherIndex) =>
          other.kind === sense.kind &&
          other.qualifier === sense.qualifier &&
          other.requiresContactWith === sense.requiresContactWith &&
          (other.rangeFeet > sense.rangeFeet ||
            (other.rangeFeet === sense.rangeFeet && otherIndex < index)),
      ),
  );
}

/** The sense a feature or trait grants, with what its bearer has to touch. */
export function grantedSense(
  grant:
    | OngoingFeatureSenseGrant
    | {
        readonly sense: "blindsight" | "darkvision" | "truesight";
        readonly rangeFeet: number;
      },
): BattleObserverSense {
  const { rangeFeet } = grant;
  return grant.sense === "tremorsense"
    ? {
        kind: grant.sense,
        rangeFeet,
        ...optionalProperty("requiresContactWith", grant.requiresContactWith),
      }
    : { kind: grant.sense, rangeFeet };
}

/**
 * A combatant's special senses as every sight rule reads them: the runtime
 * session's where it has them, else the ones the battle state records.
 */
export function combatantSenses(
  state: BattleState,
  combatantId: CombatantId,
  sessionSenses: BattleObserverSenses | undefined,
): readonly BattleObserverSense[] {
  if (sessionSenses !== undefined) return sessionSenses(state, combatantId);
  const combatant = state.combatants.get(combatantId);
  return combatant === undefined ? [] : combatantStateSenses(state, combatant);
}

/**
 * What one combatant's sight of another turns on: the battle state's facts,
 * the observer's own senses and the spatial facts the table gave. A combatant
 * not in the battle yields `undefined`.
 */
export function combatantSightFacts(input: {
  readonly state: BattleState;
  readonly observerId: CombatantId;
  readonly targetId: CombatantId;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
  readonly spatial: ObserverSightSpatialFacts | undefined;
}): ObserverSightFacts | undefined {
  const { state, observerId } = input;
  return gatherObserverSightFacts({
    state,
    observer: state.combatants.get(observerId),
    target: state.combatants.get(input.targetId),
    senses: combatantSenses(state, observerId, input.battleObserverSenses),
    spatial: input.spatial,
  });
}

/**
 * Whether one combatant sees another. Without spatial facts, `doesNotSee`
 * means that no place the table could give would let it.
 */
export function resolveCombatantSight(
  input: Parameters<typeof combatantSightFacts>[0],
): ObserverSightDecision {
  const facts = combatantSightFacts(input);
  return facts === undefined
    ? { tag: "doesNotSee" }
    : resolveObserverSight(facts);
}
