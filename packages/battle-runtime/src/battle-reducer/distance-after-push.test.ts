import { NonNegativeInteger, movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import type { BattleForcedMovementDisposition } from "../battle-state-execution.ts";
import {
  battleCharacterExecutionScopeRef,
  battleExecutionScopeOrdinal,
  battleId,
  battleProcedureExecutionRef,
  battleTablePositionId,
  combatantId,
} from "../identity.ts";
import { distanceAfterPushField } from "./distance-after-push.ts";

const attackerId = combatantId("push-attacker");
const targetId = combatantId("push-target");
const attackFromFiveFeet = {
  kind: "spellTarget" as const,
  casterId: attackerId,
  targetId,
  sourceProcedureRef: battleProcedureExecutionRef(
    battleCharacterExecutionScopeRef(
      battleId("distance-after-push"),
      attackerId,
      battleExecutionScopeOrdinal(0),
    ),
    NonNegativeInteger(0),
  ),
  distanceFeet: movementFeet(5),
};
const moved = (
  kind: "pushed" | "pulled",
  feet: number,
): BattleForcedMovementDisposition => ({
  kind,
  distanceFeet: movementFeet(feet),
  destinationId: battleTablePositionId("moved-to"),
  provokesOpportunityAttacks: false,
});
const blocked: BattleForcedMovementDisposition = {
  kind: "blocked",
  distanceFeet: movementFeet(10),
  reason: "blocked",
  provokesOpportunityAttacks: false,
};

const after = (
  dispositions: readonly BattleForcedMovementDisposition[],
  relocatedCreatureIds: readonly (typeof targetId)[] = [targetId],
) =>
  distanceAfterPushField({
    attackerId,
    targetId,
    facts: [attackFromFiveFeet],
    pushes: dispositions.map((disposition) => ({ targetId, disposition })),
    relocatedCreatureIds,
  }).distanceAfterPushFeet;

test("pushes straight away add to the attack's distance", () => {
  expect(after([moved("pushed", 10)])).toBe(15);
  expect(after([moved("pushed", 10), moved("pushed", 5)])).toBe(20);
});

// Forceful Blow lets its attacker follow the creature it pushed.
test("the distance isn't known once a creature moved any other way", () => {
  expect(after([])).toBeUndefined();
  expect(after([moved("pulled", 5)])).toBeUndefined();
  expect(after([blocked])).toBeUndefined();
  expect(after([moved("pushed", 15)], [targetId, attackerId])).toBeUndefined();
});
