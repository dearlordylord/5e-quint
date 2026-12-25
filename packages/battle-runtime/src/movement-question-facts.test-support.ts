// A walk through another creature's space, as the table reports it.
import {
  type movementFill,
  testMovementPath,
} from "./battle-runtime.test-support.ts";
import { battleTablePositionId, type CombatantId } from "./identity.ts";

export const crossesSpaceOf = (
  occupantId: CombatantId,
): Parameters<typeof movementFill>[1] => ({
  path: testMovementPath({
    distanceFeet: 10,
    difficultTerrain: "tableTerrain",
  }),
  provokedOpportunityAttacks: [],
  creatureSpaceTraversal: {
    kind: "occupiedCreatureSpaceTraversal",
    occupiedSpaces: [
      { occupantId, positionId: battleTablePositionId("crossed") },
    ],
    destination: {
      kind: "unoccupiedSpace",
      positionId: battleTablePositionId("beyond"),
    },
  },
});
