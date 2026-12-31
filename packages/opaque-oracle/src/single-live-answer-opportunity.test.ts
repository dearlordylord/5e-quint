import { statBlockId } from "@dnd/shared/game-facts";
import {
  combatantId,
  initiativeScore,
  ordinaryMovementPath,
  type BattleFill,
} from "@dnd/battle-runtime";
import * as BattleRuntime from "@dnd/battle-runtime";
import { DieRollResult, movementFeet } from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { describe, expect, it, vi } from "vitest";
import {
  decodeOracleCase,
  decodeOracleTrace,
  evaluateOracleCase,
  type OracleBattleAttempt,
} from "./index.ts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import {
  buildStatBlockCatalog,
  srdStatBlockCollection,
} from "@dnd/surface/surface/stat-block-catalog";
import {
  OracleBattleInterruptDecisionFillSchema,
  type OracleBattleContinuation,
  type OracleBattleEntered,
  type OracleTrace,
} from "./oracle-case-trace-schema.ts";
import {
  completeCreationFillBatches as buildCompleteCreationFillBatches,
  discoverStatBlockAttackExecutionSelection,
  startStatBlockBattle,
  statBlockBattleFor,
  type OracleStatBlockBattlePlacement,
} from "./oracle-evaluation-corpus-source.ts";
const units = buildUnitCatalog({ collections: [srdUnitCollection] });
const blocks = buildStatBlockCatalog({ collections: [srdStatBlockCollection] });
if (units.tag !== "ok" || blocks.tag !== "ok")
  throw new Error("Expected SRD catalogs");
const unitLibrary = units.catalog;
const statBlockCatalog = blocks.catalog;
const twoStatBlockBattle = statBlockBattleFor([
  {
    combatantId: combatantId("oracle:skeleton-a"),
    statBlockId: statBlockId("stat_block_skeleton"),
    initiative: initiativeScore(10),
  },
  {
    combatantId: combatantId("oracle:skeleton-b"),
    statBlockId: statBlockId("stat_block_skeleton"),
    initiative: initiativeScore(0),
  },
]);

const ORACLE_LONG_TEST_TIMEOUT_MS = 20_000;

describe("Single live Oracle answer", () => {
  it(
    "drives Move through an Opportunity Attack interrupt and retries after rejection",
    () => {
      const settlement = vi.spyOn(
        BattleRuntime,
        "settleBattleRuntimeTransaction",
      );
      const settledResources = () => {
        const last = settlement.mock.results.at(-1);
        if (last?.type !== "return" || last.value.tag === "defect") {
          throw new Error("Expected an actual Oracle transaction result");
        }
        return [...last.value.resolution.session.state.combatants].map(
          ([id, creature]) => ({
            id,
            hp: Number(creature.hp),
            reactionAvailable: creature.reactionAvailable,
            movementSpentFeet: Number(creature.movementSpentFeet),
          }),
        );
      };
      const initial = evaluateDecodedCase({
        case: {
          creation: { fillBatches: completeCreationFillBatches() },
          sheet: { tag: "ordinary" },
          battle: twoStatBlockBattle,
        },
        unitLibrary,
        statBlockCatalog,
      });
      const entered = requireBattleEntered(initial);

      const moveSubject = entered.frontier.acts.find(
        (subject) =>
          subject.tag === "runtimeCommand" && subject.command === "move",
      );
      expect(moveSubject).toBeDefined();
      if (
        moveSubject?.tag !== "runtimeCommand" ||
        moveSubject.command !== "move"
      ) {
        return;
      }

      const moveHoles = evaluateDecodedCase({
        case: {
          creation: { fillBatches: completeCreationFillBatches() },
          sheet: { tag: "ordinary" },
          battle: {
            ...twoStatBlockBattle,
            attempts: [
              { kind: "ordinarySubject", subject: moveSubject, answer: null },
            ],
          },
        },
        unitLibrary,
        statBlockCatalog,
      });
      const ordinary = requireBattleContinuation(
        requireBattleEntered(moveHoles),
        0,
      );
      expect(ordinary.frontier.kind).toBe("ordinaryHoles");
      if (ordinary.frontier.kind !== "ordinaryHoles") return;
      const movementHole = ordinary.frontier.holes.find(
        (hole) => hole.kind === "movement",
      );
      expect(movementHole).toBeDefined();
      if (movementHole?.kind !== "movement") return;

      const opportunityAttackSelection = statBlockAttackExecutionSelection();
      const movement = {
        kind: "movement" as const,
        holeId: movementHole.holeId,
        value: {
          speedKind: "walk" as const,
          path: ordinaryMovementPath(movementFeet(10)),
          provokedOpportunityAttacks: [
            {
              reactorId: combatantId("oracle:skeleton-b"),
              distanceFeet: movementFeet(5),
              ...opportunityAttackSelection,
            },
          ],
        },
      } satisfies BattleFill;
      const moveAttempt = {
        kind: "ordinarySubject" as const,
        subject: moveSubject,
        answer: movement,
      } satisfies OracleBattleAttempt;

      const valid = evaluateDecodedCase({
        case: {
          creation: { fillBatches: completeCreationFillBatches() },
          sheet: { tag: "ordinary" },
          battle: {
            ...twoStatBlockBattle,
            attempts: [moveAttempt],
          },
        },
        unitLibrary,
        statBlockCatalog,
      });
      const validFrontierStep = requireBattleContinuation(
        requireBattleEntered(valid),
        0,
      );
      expect(validFrontierStep.frontier.kind).toBe("interruptDecision");
      if (validFrontierStep.frontier.kind !== "interruptDecision") return;
      expect(validFrontierStep.frontier.decisionHole.trigger).toBe(
        "opportunityAttack",
      );
      const opportunityAttack = validFrontierStep.frontier.choices.find(
        (choice) =>
          choice.kind === "nestedProcedure" &&
          choice.subject.command === "opportunityAttack",
      );
      expect(opportunityAttack).toBeDefined();
      if (
        opportunityAttack?.kind !== "nestedProcedure" ||
        opportunityAttack.subject.command !== "opportunityAttack"
      ) {
        return;
      }
      expect(opportunityAttack.subject.reactorId).toBe(
        combatantId("oracle:skeleton-b"),
      );
      expect(opportunityAttack.initialHoles).toEqual([]);
      const beforeReactionResources = settledResources();
      expect(
        beforeReactionResources.find(
          (creature) => creature.id === combatantId("oracle:skeleton-b"),
        )?.reactionAvailable,
      ).toBe(true);

      const interruptFill = Schema.decodeUnknownResult(
        OracleBattleInterruptDecisionFillSchema,
      )({
        kind: "interruptDecision",
        holeId: validFrontierStep.frontier.decisionHole.holeId,
        value: {
          kind: "resolve",
          responderId: opportunityAttack.subject.reactorId,
          choice: {
            kind: "opportunityAttack",
            selection: opportunityAttackSelection,
            fills: [],
          },
        },
      });
      expect(Result.isSuccess(interruptFill)).toBe(true);
      if (Result.isFailure(interruptFill)) return;
      const interruptAttempt = {
        kind: "interruptDecision" as const,
        fill: interruptFill.success,
      } satisfies OracleBattleAttempt;
      const afterInterrupt = evaluateDecodedCase({
        case: {
          creation: { fillBatches: completeCreationFillBatches() },
          sheet: { tag: "ordinary" },
          battle: {
            ...twoStatBlockBattle,
            attempts: [moveAttempt, interruptAttempt],
          },
        },
        unitLibrary,
        statBlockCatalog,
      });
      const afterInterruptStep = requireBattleContinuation(
        requireBattleEntered(afterInterrupt),
        1,
      );
      expect(afterInterruptStep.frontier.kind).toBe("ordinaryHoles");
      if (afterInterruptStep.frontier.kind !== "ordinaryHoles") return;
      expect(afterInterruptStep.frontier.replaySubject).toEqual(
        opportunityAttack.subject,
      );
      expect(afterInterruptStep.frontier.pendingProcedure).toEqual({
        kind: "subjectResolution",
      });
      expect(afterInterruptStep.frontier.acceptedFills).toEqual([]);
      const attackRollHole = afterInterruptStep.frontier.holes.find(
        (hole) => hole.kind === "attackRoll",
      );
      expect(attackRollHole).toBeDefined();
      if (attackRollHole?.kind !== "attackRoll") return;

      const attackRoll = {
        kind: "attackRoll" as const,
        holeId: attackRollHole.holeId,
        value: {
          total: 20,
          d20TestRoll: { tag: "single", naturalD20: DieRollResult(20) },
        },
      } satisfies BattleFill;
      const afterAttackRoll = evaluateDecodedCase({
        case: {
          creation: { fillBatches: completeCreationFillBatches() },
          sheet: { tag: "ordinary" },
          battle: {
            ...twoStatBlockBattle,
            attempts: [
              moveAttempt,
              interruptAttempt,
              {
                kind: "ordinarySubject" as const,
                subject: afterInterruptStep.frontier.replaySubject,
                answer: attackRoll,
              },
            ],
          },
        },
        unitLibrary,
        statBlockCatalog,
      });
      const afterAttackRollStep = requireBattleContinuation(
        requireBattleEntered(afterAttackRoll),
        2,
      );
      expect(afterAttackRollStep.frontier.kind).toBe("ordinaryHoles");
      if (afterAttackRollStep.frontier.kind !== "ordinaryHoles") return;
      const rolledDiceHole = afterAttackRollStep.frontier.holes.find(
        (hole) => hole.kind === "rolledDice",
      );
      expect(rolledDiceHole).toBeDefined();
      if (rolledDiceHole?.kind !== "rolledDice") return;

      const rolledDice = {
        kind: "rolledDice" as const,
        holeId: rolledDiceHole.holeId,
        value: [{ results: [DieRollResult(6), DieRollResult(6)] }],
      } satisfies BattleFill;
      const afterRolledDice = evaluateDecodedCase({
        case: {
          creation: { fillBatches: completeCreationFillBatches() },
          sheet: { tag: "ordinary" },
          battle: {
            ...twoStatBlockBattle,
            attempts: [
              moveAttempt,
              interruptAttempt,
              {
                kind: "ordinarySubject" as const,
                subject: afterInterruptStep.frontier.replaySubject,
                answer: attackRoll,
              },
              {
                kind: "ordinarySubject" as const,
                subject: afterInterruptStep.frontier.replaySubject,
                answer: rolledDice,
              },
            ],
          },
        },
        unitLibrary,
        statBlockCatalog,
      });
      const afterRolledDiceStep = requireBattleContinuation(
        requireBattleEntered(afterRolledDice),
        3,
      );
      expect(afterRolledDiceStep.frontier.kind).toBe("ordinaryHoles");
      if (afterRolledDiceStep.frontier.kind !== "ordinaryHoles") return;
      const damageDispositionHole = afterRolledDiceStep.frontier.holes.find(
        (hole) => hole.kind === "attackDamageDisposition",
      );
      expect(damageDispositionHole).toBeDefined();
      if (damageDispositionHole?.kind !== "attackDamageDisposition") return;

      const damageDisposition = {
        kind: "attackDamageDisposition" as const,
        holeId: damageDispositionHole.holeId,
        value: { kind: "ordinaryDamage" as const },
      } satisfies BattleFill;
      const resolved = evaluateDecodedCase({
        case: {
          creation: { fillBatches: completeCreationFillBatches() },
          sheet: { tag: "ordinary" },
          battle: {
            ...twoStatBlockBattle,
            attempts: [
              moveAttempt,
              interruptAttempt,
              {
                kind: "ordinarySubject" as const,
                subject: afterInterruptStep.frontier.replaySubject,
                answer: attackRoll,
              },
              {
                kind: "ordinarySubject" as const,
                subject: afterInterruptStep.frontier.replaySubject,
                answer: rolledDice,
              },
              {
                kind: "ordinarySubject" as const,
                subject: afterInterruptStep.frontier.replaySubject,
                answer: damageDisposition,
              },
            ],
          },
        },
        unitLibrary,
        statBlockCatalog,
      });
      const resolvedStep = requireBattleContinuation(
        requireBattleEntered(resolved),
        4,
      );
      expect(resolvedStep.frontier.kind).toBe("acts");
      if (resolvedStep.frontier.kind !== "acts") return;
      const defeated = [
        ...resolvedStep.checkpoint.alreadyActed,
        ...resolvedStep.checkpoint.stillToAct,
      ].find(
        ({ creature }) =>
          creature.combatantId === combatantId("oracle:skeleton-a"),
      );
      expect(defeated?.creature.hp).toBe(0);
      expect(
        resolvedStep.frontier.acts.some(
          (subject) => subject.actorId === combatantId("oracle:skeleton-a"),
        ),
      ).toBe(false);
      expect(resolvedStep.frontier.acts).toContainEqual({
        tag: "runtimeCommand",
        actorId: combatantId("oracle:skeleton-b"),
        command: "startTurn",
      });
      expect(Result.isSuccess(decodeOracleTrace(resolved))).toBe(true);

      expect(settledResources()).toEqual([
        {
          id: combatantId("oracle:skeleton-a"),
          hp: 0,
          reactionAvailable: true,
          movementSpentFeet: 0,
        },
        {
          id: combatantId("oracle:skeleton-b"),
          hp: 13,
          reactionAvailable: false,
          movementSpentFeet: 0,
        },
      ]);
      expect(resolvedStep.segment.outcome.tag).toBe("awaitingInput");
      settlement.mockRestore();

      const retry = evaluateDecodedCase({
        case: {
          creation: { fillBatches: completeCreationFillBatches() },
          sheet: { tag: "ordinary" },
          battle: {
            ...twoStatBlockBattle,
            attempts: [
              {
                kind: "ordinarySubject",
                subject: {
                  ...moveSubject,
                  actorId: combatantId("oracle:wrong-actor"),
                },
                answer: null,
              },
              moveAttempt,
            ],
          },
        },
        unitLibrary,
        statBlockCatalog,
      });
      const retryEntered = requireBattleEntered(retry);
      const retriedFrontierStep = requireBattleContinuation(retryEntered, 0);
      expect(retryEntered.segment.rejections).toEqual(["wrongActor"]);
      expect(retryEntered.checkpoint).toEqual(entered.checkpoint);
      expect(retryEntered.frontier).toEqual(entered.frontier);
      expect(retriedFrontierStep.frontier).toEqual(validFrontierStep.frontier);
      expect(Result.isSuccess(decodeOracleTrace(valid))).toBe(true);
      expect(Result.isSuccess(decodeOracleTrace(retry))).toBe(true);
    },
    ORACLE_LONG_TEST_TIMEOUT_MS,
  );
});
function requireBattleEntered(trace: OracleTrace): OracleBattleEntered {
  const creationOutcome = trace.creation.outcome;
  if (creationOutcome.tag !== "built") {
    throw new Error("test Trace must contain a built creation outcome");
  }
  const sheetOutcome = creationOutcome.sheet;
  if (sheetOutcome.tag !== "constructed") {
    throw new Error("test Trace must contain a constructed sheet outcome");
  }
  const battleOutcome = sheetOutcome.battle;
  if (battleOutcome.tag !== "entered") {
    throw new Error("test Trace must contain an entered Battle outcome");
  }
  return battleOutcome;
}

function requireBattleContinuation(
  entered: OracleBattleEntered,
  continuationIndex: number,
): OracleBattleContinuation {
  if (!Number.isInteger(continuationIndex) || continuationIndex < 0) {
    throw new Error("test continuation index must be a non-negative integer");
  }

  let segment = entered.segment;
  for (let index = 0; index <= continuationIndex; index += 1) {
    if (segment.outcome.tag !== "next") {
      throw new Error(
        `test Trace is missing continuation ${continuationIndex} (terminal ${segment.outcome.tag})`,
      );
    }
    const continuation = segment.outcome.continuation;
    if (index === continuationIndex) return continuation;
    segment = continuation.segment;
  }
  throw new Error(`test Trace is missing continuation ${continuationIndex}`);
}

function completeCreationFillBatches() {
  const result = buildCompleteCreationFillBatches(unitLibrary);
  if (Result.isFailure(result)) {
    throw new Error(`test creation source failed: ${result.failure.message}`);
  }
  return result.success;
}

type EvaluationServices = Omit<
  Parameters<typeof evaluateOracleCase>[0],
  "case"
>;

function evaluateDecodedCase(
  input: EvaluationServices & { readonly case: unknown },
) {
  const decoded = decodeOracleCase(input.case);
  if (Result.isFailure(decoded)) throw new Error("test Case must decode");
  return evaluateOracleCase({ ...input, case: decoded.success });
}

function statBlockAttackExecutionSelection(
  reactorCombatantId = combatantId("oracle:skeleton-b"),
) {
  const firstCombatantId = combatantId("oracle:skeleton-a");
  const placements = [
    {
      combatantId: firstCombatantId,
      statBlockId: statBlockId("stat_block_skeleton"),
      initiative: initiativeScore(10),
    },
    {
      combatantId: reactorCombatantId,
      statBlockId: statBlockId("stat_block_skeleton"),
      initiative: initiativeScore(0),
    },
  ] as const satisfies readonly [
    OracleStatBlockBattlePlacement,
    ...OracleStatBlockBattlePlacement[],
  ];
  const started = startStatBlockBattle(
    { unitLibrary, statBlockCatalog },
    placements,
  );
  if (Result.isFailure(started)) {
    throw new Error(
      `test stat-block battle failed: ${started.failure.message}`,
    );
  }
  const selection = discoverStatBlockAttackExecutionSelection(
    started.success,
    firstCombatantId,
  );
  if (Result.isFailure(selection)) {
    throw new Error(
      `test stat-block attack failed: ${selection.failure.message}`,
    );
  }
  return selection.success;
}
