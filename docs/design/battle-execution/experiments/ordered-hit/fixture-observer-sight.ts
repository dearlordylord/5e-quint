import { movementFeet } from "@dnd/shared/types";
import {
  resolveObserverSight,
  type ObserverSightDecision,
  type ObserverSightFacts,
} from "../../../../../packages/battle-runtime/src/battle-reducer/observer-sight";
import type { Query, World } from "./core";

export type FixtureSightPremises = Omit<ObserverSightFacts, "observerBlinded">;

/**
 * What one observer's facts say about each damage source. A source with no
 * entry has no facts, so nothing may treat it as seen.
 */
export type FixtureSightBySource = Readonly<
  Partial<Record<string, FixtureSightPremises>>
>;

export const suppliedAdjacentSight: FixtureSightPremises = {
  observerUnconscious: false,
  targetHidden: false,
  targetInvisible: false,
  targetEthereal: false,
  observerSeesInvisibleAndEthereal: false,
  senses: [],
  spatial: {
    distanceFeet: movementFeet(5),
    cover: "none",
    hasSightLine: true,
    illumination: "brightLight",
  },
};

export function fixtureObserverSight(
  observer: string,
  target: string,
  premises: FixtureSightPremises,
): Query<World, ObserverSightDecision> {
  return ({ creatures }) => {
    const creature = creatures[observer];
    if (!creature || !creatures[target]) return { tag: "doesNotSee" };

    const sight = resolveObserverSight({
      ...premises,
      observerBlinded: creature.blinded === true,
    });
    if (premises.spatial === undefined && sight.tag === "sees") {
      return { tag: "needsSpatialFacts" };
    }
    return sight;
  };
}
