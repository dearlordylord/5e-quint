import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import {
  attackInitialTargetHole,
  battleId,
  characterSeed,
  discoverBattleActs,
  fighterAttackSubject,
  fighterId,
  findHole,
  goblinId,
  hidePrerequisites,
  movementFill,
  startBattleSessionRight,
  statBlockCreatureInit,
} from "../../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  at,
  LIT,
} from "../../../battle-runtime/src/creature-sight-cases.test-support.ts";
import {
  fear,
  frightenedOf,
  withApproaches,
} from "../../../battle-runtime/src/frightened.test-support.ts";
import {
  createDraft2020JsonSchemaValidator,
  requireJsonSchema,
} from "../../test-support/json-schema.ts";
import { battleMovementInputGuidance } from "./battle-guidance.ts";
import { battleInputGuidance } from "./battle-input-guidance.ts";

type BattleHole = Parameters<typeof battleInputGuidance>[0];

const move = {
  tag: "runtimeCommand",
  actorId: fighterId,
  command: "move",
} as const;

function battle(frightened: boolean) {
  const session = startBattleSessionRight({
    battleId: battleId("battle:frightened-source-guidance"),
    combatants: [
      characterSeed({ initiative: 20 }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
    hidePrerequisites: hidePrerequisites([
      [fighterId, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
    ]),
  });
  return frightened ? frightenedOf(session, fighterId, goblinId) : session;
}

function moveHole(frightened: boolean) {
  const act = discoverBattleActs(battle(frightened)).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" && subject.command === "move",
  );
  return findHole(act?.initialHoles ?? [], "movement");
}

function guidanceFor(hole: BattleHole) {
  const [guidance] = battleInputGuidance(hole);
  if (guidance === undefined) throw new Error("Expected input guidance.");
  const validate = createDraft2020JsonSchemaValidator().getValidator(
    requireJsonSchema(guidance.fillSchema, "fear source fill"),
  );
  return {
    instructions: guidance.instructions.join(" "),
    accepts: (fill: unknown) => validate(fill).valid,
  };
}

describe("guidance for a Frightened creature's input", () => {
  test("an ability check first takes one fact for each source", () => {
    const act = discoverBattleActs(battle(true)).find(
      ({ subject }) => subject.tag === "action" && subject.action === "hide",
    );
    const hole = findHole(act?.initialHoles ?? [], "targetSpatialFacts");
    const { instructions, accepts } = guidanceFor(hole);
    const seen = fear(fighterId, goblinId, at(30, LIT));
    const fill = (...spatialFacts: readonly unknown[]) => ({
      kind: "targetSpatialFacts",
      holeId: hole.holeId,
      spatialFacts,
    });
    expect(instructions).toContain(`${fighterId} is Frightened of ${goblinId}`);
    expect(instructions).toContain("Supply no other entry.");
    expect(accepts(fill(seen))).toBe(true);
    expect(accepts(fill())).toBe(false);
    expect(accepts(fill(seen, seen))).toBe(false);
    expect(accepts(fill({ ...seen, observerId: goblinId }))).toBe(false);
  });

  test("an attack's target names the source beside its own facts", () => {
    const instructionsFor = (frightened: boolean) => {
      const { state } = battle(frightened);
      return guidanceFor(
        attackInitialTargetHole(state, fighterAttackSubject(state)),
      ).instructions;
    };
    expect(instructionsFor(true)).toContain(
      "Add one frightenedSourceSight entry to spatialFacts for each",
    );
    expect(instructionsFor(false)).not.toContain("Frightened");
  });

  test("a movement names the source and offers no ready example", () => {
    const hole = moveHole(true);
    const { instructions, accepts } = guidanceFor(hole);
    const walk = movementFill(hole, {
      distanceFeet: movementFeet(5),
      provokedOpportunityAttacks: [],
    });
    expect(instructions).toContain("can't willingly move closer");
    expect(
      accepts(withApproaches(walk, { sourceId: goblinId, movesCloser: false })),
    ).toBe(true);
    expect(instructions).not.toContain("additionalSpeedSegments");
    const { carriedCreature: _carriedCreature, ...ownMove } = hole;
    expect(
      guidanceFor({
        ...ownMove,
        brutalStrikeForcefulBlow: {
          kind: "brutalStrikeForcefulBlowStraightTowardTarget",
          targetId: goblinId,
        },
      }).instructions,
    ).toContain("none on additionalSpeedSegments");
    expect(battleMovementInputGuidance(move, hole)).toEqual([]);
    expect(battleMovementInputGuidance(move, moveHole(false))).toHaveLength(1);
    expect(guidanceFor(moveHole(false)).instructions).not.toContain(
      "Frightened",
    );
  });
});
