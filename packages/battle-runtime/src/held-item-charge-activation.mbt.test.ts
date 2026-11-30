// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.HELD_CHARGE_HEALING
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { DieRollResult } from "@dnd/shared/types";
import { expect, it } from "vitest";
import {
  defineDriver,
  focusedMbtMaxSteps,
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  mbtTraceCount,
  numberFromQuintInt,
  run,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import {
  activations,
  actorState,
  fillActivation,
  fixture,
  recovery,
  startActivation,
} from "./battle-reducer/held-item-charge-activation.test-support.ts";
import { effectiveHeldOwnedItem } from "./battle-reducer/character-effective-loadout.ts";

const driverSchema = {
  init: {},
  doResumeUnanswered: {},
  doPayFirst: {},
  doRejectEarlierOccurrence: {},
  doPayNext: {},
  step: {},
} as const;

function createDriver() {
  return defineDriver(driverSchema, () => {
    const opening = fixture(2, 3);
    const { actorId, instanceId } = opening;
    const [subject] = activations(opening.session);
    if (subject === undefined)
      throw new Error("Expected the affordable held activation.");
    const first = startActivation(opening.session, subject);
    const firstRoll = {
      kind: "rolledDice",
      holeId: first.hole.holeId,
      value: [{ results: [DieRollResult(2)] }],
    } as const;
    let session = opening.session;
    let pending = recovery(first.pending);
    let currentRoll = firstRoll;
    let replayIndex = 0;

    const settle = (
      pending: ReturnType<typeof recovery>,
      roll: typeof firstRoll,
    ): BattleRuntimeSession => {
      const result = fillActivation(pending, subject, roll);
      if (result.tag !== "settled")
        throw new Error("Expected a paid activation.");
      return result.session;
    };

    return {
      init() {
        session = opening.session;
        replayIndex = 0;
      },
      doResumeUnanswered() {
        pending = recovery(first.pending);
        currentRoll = firstRoll;
        session = pending.session;
        replayIndex = 1;
      },
      doPayFirst() {
        session = settle(pending, currentRoll);
        const replay = settleBattleRuntimeTransaction({
          session,
          transaction: null,
          operation: { kind: "ordinarySubject", subject, fills: [currentRoll] },
        });
        if (replay.tag !== "invalid")
          throw new Error("Expected paid activation replay to fail.");
        expect(replay.resolution.session).toBe(session);
        expect(replay.transaction).toBeNull();
        replayIndex = 2;
      },
      doRejectEarlierOccurrence() {
        const next = settleBattleRuntimeTransaction({
          session,
          transaction: null,
          operation: {
            kind: "ordinarySubject",
            subject: { tag: "runtimeCommand", command: "endTurn", actorId },
            fills: [],
          },
        });
        if (next.tag !== "settled")
          throw new Error("Expected renewed turn resources.");
        expect(activations(next.session)).toContainEqual(subject);
        const discovered = startActivation(next.session, subject);
        pending = recovery(discovered.pending);
        currentRoll = { ...firstRoll, holeId: discovered.hole.holeId };
        expect(fillActivation(pending, subject, firstRoll).tag).toBe("invalid");
        session = pending.session;
        replayIndex = 3;
      },
      doPayNext() {
        session = settle(pending, currentRoll);
        replayIndex = 4;
      },
      step() {},
      getState() {
        const actor = actorState(session, actorId);
        const pool = actor.origin.heldItemChargePool;
        if (pool === undefined)
          throw new Error("Expected the selected copy's charge Pool.");
        return {
          replayIndex,
          remaining: Number(pool.remaining),
          hp: Number(actor.hp),
          magicAvailable: canSpendAction(
            session.state.currentTurnResources,
            "magic",
          ),
          held:
            effectiveHeldOwnedItem(session.state, actor)?.instanceId ===
            instanceId,
        };
      },
    };
  });
}

function normalizeQuintState(raw: unknown) {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw))
    throw new Error("Expected held activation Quint state.");
  const state = Object.fromEntries(Object.entries(raw));
  return {
    replayIndex: numberFromQuintInt(state["qReplayIndex"], "qReplayIndex"),
    remaining: numberFromQuintInt(state["qRemaining"], "qRemaining"),
    hp: numberFromQuintInt(state["qHp"], "qHp"),
    magicAvailable: state["qMagicAvailable"] === true,
    held: state["qHeld"] === true,
  };
}

it(
  "replays a retained held activation and pays the same copy once on each valid turn",
  async () => {
    await run({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-held-item-charge-activation.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createDriver(),
      backend: "typescript",
      nTraces: mbtTraceCount(),
      maxSteps: focusedMbtMaxSteps(4),
      stateCheck: stateCheck(normalizeQuintState, (runtime, quint) => {
        expect(runtime).toEqual(quint);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
