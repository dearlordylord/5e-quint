import { NonNegativeInteger, movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import type { BattleTargetSpatialFact } from "../battle-state-execution.ts";
import {
  battleCharacterExecutionScopeRef,
  battleExecutionScopeOrdinal,
  battleId,
  battleProcedureExecutionRef,
  combatantId,
} from "../identity.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-runtime-protocol.ts";
import { reactionSpatialFactsFillIssue } from "./reaction-spatial-facts-validation.ts";

const reactorId = combatantId("reaction-facts-reactor");
const creatureId = combatantId("reaction-facts-source");
const scope = battleCharacterExecutionScopeRef(
  battleId("reaction-facts"),
  reactorId,
  battleExecutionScopeOrdinal(0),
);
const sourceProcedureRef = battleProcedureExecutionRef(
  scope,
  NonNegativeInteger(0),
);
const damageFact = {
  kind: "damageSourceWithinReactionRange" as const,
  reactorId,
  damageSourceId: creatureId,
  sourceProcedureRef,
  rangeFeet: movementFeet(60),
  reactorCanSeeSource: true,
};
const castFact = {
  kind: "spellCasterWithinReactionRange" as const,
  reactorId,
  casterId: creatureId,
  sourceProcedureRef,
  rangeFeet: movementFeet(60),
  reactorCanSeeCaster: true,
};

function issue(
  spatialFacts: readonly BattleTargetSpatialFact[],
): string | null {
  return reactionSpatialFactsFillIssue({
    kind: "targetSpatialFacts",
    holeId: ATTACK_TARGET_HOLE_ID,
    spatialFacts,
  });
}

test("one Reaction question rejects opposite visibility answers and repeated answers", () => {
  expect(
    issue([damageFact, { ...damageFact, reactorCanSeeSource: false }]),
  ).toContain("at most one witness");
  expect(
    issue([castFact, { ...castFact, reactorCanSeeCaster: false }]),
  ).toContain("at most one witness");
  expect(issue([damageFact, damageFact])).toContain("at most one witness");
  expect(issue([castFact, castFact])).toContain("at most one witness");
});

test("distinct Reaction questions retain independent range, procedure, creature and reactor observations", () => {
  const other = combatantId("reaction-facts-other");
  const otherProcedure = battleProcedureExecutionRef(
    scope,
    NonNegativeInteger(1),
  );
  expect(
    issue([
      damageFact,
      {
        ...damageFact,
        rangeFeet: movementFeet(30),
        reactorCanSeeSource: false,
      },
      {
        ...damageFact,
        sourceProcedureRef: otherProcedure,
        reactorCanSeeSource: false,
      },
      { ...damageFact, damageSourceId: other, reactorCanSeeSource: false },
      { ...damageFact, reactorId: other, reactorCanSeeSource: false },
      castFact,
      { ...castFact, rangeFeet: movementFeet(30), reactorCanSeeCaster: false },
      {
        ...castFact,
        sourceProcedureRef: otherProcedure,
        reactorCanSeeCaster: false,
      },
      { ...castFact, casterId: other, reactorCanSeeCaster: false },
      { ...castFact, reactorId: other, reactorCanSeeCaster: false },
    ]),
  ).toBeNull();
});

test("a report of the damage source gives way to no distance or sight that contradicts it", () => {
  const spellTargetAt = (distanceFeet: number) => ({
    kind: "spellTarget" as const,
    casterId: creatureId,
    targetId: reactorId,
    sourceProcedureRef,
    distanceFeet: movementFeet(distanceFeet),
  });
  expect(issue([spellTargetAt(65), damageFact])).toBe(
    "reaction-facts-source is reported 65 feet from reaction-facts-reactor, so it can't be within 60 feet of it too. Correct the distance, or leave the damageSourceWithinReactionRange fact out.",
  );
  expect(issue([spellTargetAt(60), damageFact])).toBeNull();

  const unseen = {
    kind: "attackTargetCannotSeeAttacker" as const,
    attackerId: creatureId,
    targetId: reactorId,
  };
  expect(issue([unseen, damageFact])).toContain(
    "reaction-facts-reactor is reported unable to see reaction-facts-source",
  );
  expect(
    issue([unseen, { ...damageFact, reactorCanSeeSource: false }]),
  ).toBeNull();
});

test("absence and unrelated facts are left to their owning validators", () => {
  expect(issue([])).toBeNull();
  expect(
    reactionSpatialFactsFillIssue({
      kind: "targetChoice",
      holeId: ATTACK_TARGET_HOLE_ID,
      value: creatureId,
    }),
  ).toBeNull();
  const unrelated = {
    kind: "attackAttackerCannotSeeTarget" as const,
    attackerId: reactorId,
    targetId: creatureId,
  };
  expect(issue([unrelated, unrelated])).toBeNull();
});
