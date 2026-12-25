// Movement questions as a host reads them, and a walk through another creature's
// space as the table reports it.
import { Schema } from "effect";
import { expect } from "vitest";
import { BattleCheckpointFrontierEnvelopeSchema } from "./battle-reducer/battle-codecs.ts";
import type { BattleState } from "./battle-state-execution.ts";
import {
  battleCheckpointFrontierEnvelope,
  type movementFill,
  testMovementPath,
} from "./battle-runtime.test-support.ts";
import { battleTablePositionId, type CombatantId } from "./identity.ts";

/** The acts with their questions are the same after a host has decoded them. */
export function expectActsDecode(state: BattleState): void {
  const envelope = battleCheckpointFrontierEnvelope(state);
  expect(
    Schema.decodeUnknownSync(BattleCheckpointFrontierEnvelopeSchema)(
      Schema.encodeSync(BattleCheckpointFrontierEnvelopeSchema)(envelope),
    ),
  ).toEqual(envelope);
}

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

/** The jumper lands in Difficult Terrain and keeps its feet. */
export const LANDS_ON_ROUGH_GROUND = {
  kind: "legalLanding",
  difficultTerrainAcrobatics: "passed",
} as const;
