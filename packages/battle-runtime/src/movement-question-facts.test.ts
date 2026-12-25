// The movement question asks for a fact of the route exactly while the engine
// would take it. The spells' and features' own tests check their requests; here
// are the areas that are and aren't Difficult Terrain, and other creatures'
// spaces.
// SRD 5.2.1 spells.md, "Insect Plague": "its area is Lightly Obscured and
// Difficult Terrain". "Black Tentacles": "these tentacles turn the ground in
// that area into Difficult Terrain". Wall of Fire, Wind Wall, Spirit Guardians
// and Conjure Woodland Beings say nothing of the kind.
// playing-the-game.md, "Moving around Other Creatures": "you can pass through the
// space of an ally, a creature that has the Incapacitated condition".
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { Hp } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import type {
  BattleMovementHole,
  BattleResolutionResult,
  BattleState,
} from "./battle-state-execution.ts";
import {
  battleId,
  characterSeed,
  fighterId,
  goblinId,
  movementFill,
  requireHole,
  resolveBattleSubject,
  startBattleRight,
  statBlockCreatureInit,
  testBattleCreatureStateWithConditions,
  testMovementPath,
} from "./battle-runtime.test-support.ts";
import type { CombatantId } from "./identity.ts";
import { crossesSpaceOf } from "./movement-question-facts.test-support.ts";
import {
  areaOf,
  castings,
  firstCasterId,
  saverId,
  type Casting,
} from "./same-spell-area-overlap.test-support.ts";

const moveSubject = (actorId: CombatantId) =>
  ({ tag: "runtimeCommand", actorId, command: "move" }) as const;

const question = (state: BattleState, actorId: CombatantId) =>
  requireHole(
    resolveBattleSubject({ state, subject: moveSubject(actorId), fills: [] }),
    "movement",
  );

type WalkFacts = Parameters<typeof movementFill>[1];

const walks = (
  state: BattleState,
  hole: BattleMovementHole,
  value: WalkFacts,
): BattleResolutionResult =>
  resolveBattleSubject({
    state,
    subject: moveSubject(hole.actorId),
    fills: [movementFill(hole, value)],
  });

describe("a spell's area", () => {
  const inArea = (
    areaDifficultTerrain: NonNullable<WalkFacts["areaDifficultTerrain"]>,
  ): WalkFacts => ({
    path: testMovementPath({
      distanceFeet: 5,
      difficultTerrain: "areaDifficultTerrain",
    }),
    provokedOpportunityAttacks: [],
    areaDifficultTerrain,
  });

  test.each([
    ["insect_plague", 5],
    ["black_tentacles", 4],
  ] as const satisfies readonly Casting[])(
    "%s: the question names its Difficult Terrain, and the walk crosses it",
    (...casting) => {
      const { state } = castings(casting);
      const hole = question(state, saverId);
      const [request] = hole.factRequests;
      if (request?.kind !== "areaDifficultTerrain")
        throw new Error("Expected the area's request.");
      expect(request.sources).toMatchObject([
        { effectRef: areaOf(state, firstCasterId).effectRef },
      ]);
      const sources = request.sources.flatMap(({ kind, ...area }) =>
        kind === "persistentAreaSaveDamage" ? [{ kind, ...area }] : [],
      );
      expect(walks(state, hole, inArea({ ...request, sources })).tag).toBe(
        "resolved",
      );
    },
  );

  test.each([
    ["wall_of_fire", 4],
    ["wind_wall", 4],
    ["spirit_guardians", 4],
    ["conjure_woodland_beings", 4],
  ] as const satisfies readonly Casting[])(
    "%s: the question doesn't name it, and it is refused as Difficult Terrain",
    (...casting) => {
      const { state } = castings(casting);
      const { effectRef, sourceCombatantId, sourceProcedureRef, areaId } =
        areaOf(state, firstCasterId);
      const hole = question(state, saverId);
      expect(hole.factRequests).toEqual([]);
      // refused-fact: the spell doesn't make its area Difficult Terrain.
      const fact = {
        kind: "areaDifficultTerrain",
        sources: [
          {
            kind: "persistentAreaSaveDamage",
            effectRef,
            sourceCombatantId,
            sourceProcedureRef,
            areaId,
          },
        ],
      } as const;
      expect(walks(state, hole, inArea(fact))).toMatchObject({
        tag: "invalid",
        message:
          "Area Difficult Terrain movement fact does not match an active Difficult Terrain area.",
      });
    },
  );
});

describe("another creature's space", () => {
  const battle = (change: "none" | "incapacitated" | "dead"): BattleState => {
    const state = startBattleRight({
      battleId: battleId("battle:movement-question-facts"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
      ],
    });
    const goblin = state.combatants.get(goblinId);
    if (goblin === undefined) throw new Error("Expected the Goblin.");
    if (change === "none") return state;
    return {
      ...state,
      combatants: new Map(state.combatants).set(
        goblinId,
        change === "dead"
          ? Object.assign({ ...goblin }, { hp: Hp(0) })
          : testBattleCreatureStateWithConditions(
              goblin,
              applyCondition(goblin.standaloneConditions, "incapacitated"),
            ),
      ),
    };
  };

  test("the walk may cross an Incapacitated creature's, and only that one is named", () => {
    const state = battle("incapacitated");
    const hole = question(state, fighterId);
    expect(hole.factRequests).toEqual([
      { kind: "creatureSpaceTraversal", occupantIds: [goblinId] },
    ]);
    expect(walks(state, hole, crossesSpaceOf(goblinId)).tag).toBe("resolved");
  });

  test.each(["none", "dead"] as const)(
    "the walk can't cross it when the creature's change is %s",
    (change) => {
      const state = battle(change);
      const hole = question(state, fighterId);
      expect(hole.factRequests).toEqual([]);
      expect(walks(state, hole, crossesSpaceOf(goblinId)).tag).toBe("invalid");
    },
  );
});
