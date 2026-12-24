// KERNEL-COVERAGE: parity-witness BATTLE.CONDITION.FRIGHTENED_SOURCE
// RAW (SRD 5.2.1, rules-glossary.md, "Frightened"): "You can't willingly move
// closer to the source of fear." Each other route to a creature's own movement
// is checked beside its own tests, with `expectRouteKeepsFromFrightenedSource`.
import { movementFeet } from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import {
  BattleFillSchema,
  BattleHoleSchema,
} from "./battle-reducer/battle-codecs.ts";
import {
  battleId,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  characterSeed,
  fighterId,
  goblinId,
  movementFill,
  requireHole,
  requireResolved,
  startBattleSessionRight,
  statBlockCreatureInit,
  wizardId,
} from "./battle-runtime.test-support.ts";
import {
  expectRouteKeepsFromFrightenedSource,
  frightenedState,
  MOVES_CLOSER,
  NEEDS_APPROACH_FACTS,
  withApproaches,
} from "./frightened.test-support.ts";
import {
  discoverBattleActCandidates,
  resolveBattleSubject,
  type BattleFrightenedSourceApproachFact,
  type BattleState,
  type BattleSubject,
  type CombatantId,
} from "./index.ts";
import {
  executeCompelledApproachMovementFill,
  executeCompelledFleeMovementFill,
  notTakenFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";

const move = {
  tag: "runtimeCommand",
  actorId: fighterId,
  command: "move",
} as const satisfies BattleSubject;

function battle(): BattleState {
  return startBattleSessionRight({
    battleId: battleId("battle:frightened-approach"),
    combatants: [
      characterSeed({ initiative: 20 }),
      statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
      characterSeed({
        combatantId: wizardId,
        displayName: "Dread Wizard",
        initiative: 5,
        attack: null,
      }),
    ],
  }).state;
}

function moveHole(state: BattleState) {
  return requireHole(
    resolveBattleSubject({ state, subject: move, fills: [] }),
    "movement",
  );
}

function tenFeet(state: BattleState) {
  return movementFill(moveHole(state), {
    distanceFeet: 10,
    provokedOpportunityAttacks: [],
  });
}

function resolveMove(
  state: BattleState,
  ...approaches: readonly BattleFrightenedSourceApproachFact[]
) {
  return resolveBattleSubject({
    state,
    subject: move,
    fills: [withApproaches(tenFeet(state), ...approaches)],
  });
}

const awayFrom = (sourceId: CombatantId) => ({ sourceId, movesCloser: false });
const closerTo = (sourceId: CombatantId) => ({ sourceId, movesCloser: true });

describe("a Frightened creature's Move", () => {
  test("names the source and can't come closer to it", () => {
    const state = battle();
    expectRouteKeepsFromFrightenedSource({
      state,
      subject: move,
      fills: [tenFeet(state)],
      moverId: fighterId,
      sourceId: wizardId,
    });
  });

  test("a creature that isn't Frightened is asked nothing", () => {
    const state = frightenedState(battle(), goblinId, fighterId);
    expect(moveHole(state)).not.toHaveProperty("frightenedSourceIds");
    expect(resolveMove(state).tag).toBe("resolved");
  });

  test("each source takes its own fact, and coming closer to one is enough", () => {
    const state = frightenedState(battle(), fighterId, wizardId, goblinId);
    expect(moveHole(state).frightenedSourceIds).toEqual([wizardId, goblinId]);
    expect(resolveMove(state, awayFrom(wizardId))).toMatchObject({
      tag: "invalid",
      message: NEEDS_APPROACH_FACTS,
    });
    expect(
      resolveMove(state, awayFrom(wizardId), closerTo(goblinId)),
    ).toMatchObject({ tag: "invalid", message: MOVES_CLOSER });
    expect(resolveMove(state, awayFrom(wizardId), awayFrom(goblinId)).tag).toBe(
      "resolved",
    );
  });

  test("two facts for one source are refused", () => {
    const state = frightenedState(battle(), fighterId, wizardId);
    expect(
      resolveMove(state, awayFrom(wizardId), awayFrom(wizardId)),
    ).toMatchObject({ tag: "invalid", message: NEEDS_APPROACH_FACTS });
  });

  test("a fact about a creature it doesn't fear changes nothing", () => {
    expect(resolveMove(battle(), closerTo(wizardId)).tag).toBe("resolved");
  });

  test("a source that left the battle is not asked about", () => {
    const state = frightenedState(battle(), fighterId, wizardId);
    const combatants = new Map(state.combatants);
    combatants.delete(wizardId);
    expect(moveHole({ ...state, combatants })).not.toHaveProperty(
      "frightenedSourceIds",
    );
  });

  test("the hole and the fact go through the public schemas", () => {
    const state = frightenedState(battle(), fighterId, wizardId);
    const hole = moveHole(state);
    const fill = withApproaches(tenFeet(state), awayFrom(wizardId));
    expect(
      Schema.decodeUnknownSync(BattleHoleSchema)(
        Schema.encodeSync(BattleHoleSchema)(hole),
      ),
    ).toEqual(hole);
    expect(
      Schema.decodeUnknownSync(BattleFillSchema)(
        Schema.encodeSync(BattleFillSchema)(fill),
      ),
    ).toEqual(fill);
  });
});

// Following Command's order is willing movement (ASSUMPTIONS.md A96).
describe("a Frightened creature under Command", () => {
  function commanded(
    option: "approach" | "flee",
    ...sourceIds: readonly CombatantId[]
  ) {
    const state = battleStateWithAllocatedEffectForTest({
      state: frightenedState(battle(), fighterId, ...sourceIds),
      ownerId: fighterId,
      effect: {
        kind: "compelledNextTurnBehavior",
        sourceCombatantId: wizardId,
        sourceProcedureRef: battleProcedureExecutionRefForTest("command"),
        option,
        expiresAt: {
          kind: "endOfTurn",
          combatantId: fighterId,
          round: battle().initiative.round,
        },
      },
    });
    const [act] = discoverBattleActCandidates(state);
    if (act === undefined) throw new Error("Expected the Command order.");
    const hole = act.initialHoles.find((given) => given.kind === "movement");
    if (hole?.kind !== "movement") throw new Error("Expected a movement hole.");
    return { state, subject: act.subject, hole };
  }

  test("follows Approach only on a route that comes no closer to its fear", () => {
    const { state, subject, hole } = commanded("approach", wizardId);
    const approach = (
      ...approaches: readonly BattleFrightenedSourceApproachFact[]
    ) =>
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withApproaches(
            executeCompelledApproachMovementFill(hole, {
              distanceFeet: 10,
              movedWithinFiveFeetOfCaster: false,
              provokedOpportunityAttacks: [],
            }),
            ...approaches,
          ),
        ],
      });
    expect(hole.frightenedSourceIds).toEqual([wizardId]);
    expect(approach()).toMatchObject({ message: NEEDS_APPROACH_FACTS });
    expect(approach(closerTo(wizardId))).toMatchObject({
      message: MOVES_CLOSER,
    });
    expect(approach(awayFrom(wizardId)).tag).toBe("resolved");
  });

  test("ends Approach where it stands when every route comes closer", () => {
    const { state, subject, hole } = commanded("approach", wizardId);
    const stayed = requireResolved(
      resolveBattleSubject({ state, subject, fills: [notTakenFill(hole)] }),
    ).state;
    expect(stayed.combatants.get(fighterId)).toMatchObject({
      movementSpentFeet: movementFeet(0),
    });
    expect(
      discoverBattleActCandidates(stayed).map(({ subject: next }) => next),
    ).toContainEqual(move);
  });

  test("without a fear, Approach needs its route", () => {
    const { state, subject } = commanded("approach");
    expect(resolveBattleSubject({ state, subject, fills: [] }).tag).toBe(
      "needsHoles",
    );
  });

  test("Flee from what it fears needs no other fact", () => {
    const { state, subject, hole } = commanded("flee", wizardId);
    expect(hole).not.toHaveProperty("frightenedSourceIds");
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          executeCompelledFleeMovementFill(hole, {
            distanceFeet: 30,
            provokedOpportunityAttacks: [],
          }),
        ],
      }).tag,
    ).toBe("resolved");
  });

  test("Flee from another creature stops where it would near its fear", () => {
    const { state, subject, hole } = commanded("flee", goblinId);
    const flee = (approach: BattleFrightenedSourceApproachFact) =>
      resolveBattleSubject({
        state,
        subject,
        fills: [
          withApproaches(
            executeCompelledFleeMovementFill(hole, {
              distanceFeet: 10,
              provokedOpportunityAttacks: [],
            }),
            approach,
          ),
        ],
      });
    expect(hole.frightenedSourceIds).toEqual([goblinId]);
    expect(flee(closerTo(goblinId))).toMatchObject({ message: MOVES_CLOSER });
    expect(flee(awayFrom(goblinId)).tag).toBe("resolved");
  });
});
