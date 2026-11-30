// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.HELD_CHARGE_HEALING BATTLE.ITEM.HELD_LAST_CHARGE_DESTRUCTION
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt magic-item.held-last-charge-destruction
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { DieRollResult } from "@dnd/shared/types";
import { HELD_ITEM_LAST_CHARGE_DESTRUCTION } from "@dnd/surface/surface/schema";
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
import {
  battlePendingTransactionEnvelopeForSession,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import type { BattleRolledDiceFill } from "./battle-state-execution.ts";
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
        if (pool?.disposition.kind !== "live")
          throw new Error("Expected the selected copy's live charge Pool.");
        return {
          replayIndex,
          remaining: Number(pool.disposition.remaining),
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

const terminalDriverSchema = {
  initDestroy: {},
  initSurvive: {},
  doRestoreHealingRoll: {},
  doRestoreDestructionRoll: {},
  doRejectEarlierRoll: {},
  doSettleLastCharge: {},
  step: {},
} as const;

function createTerminalDriver() {
  return defineDriver(terminalDriverSchema, () => {
    const {
      session: earlier,
      actorId,
      instanceId,
    } = fixture(3, 3, HELD_ITEM_LAST_CHARGE_DESTRUCTION);
    const [, subject] = activations(earlier);
    if (subject === undefined)
      throw new Error("Expected a three-charge activation.");
    const healing = (
      pending: ReturnType<typeof recovery>,
      holeId: BattleRolledDiceFill["holeId"],
    ) => {
      const fill: BattleRolledDiceFill = {
        kind: "rolledDice",
        holeId,
        value: [{ results: [DieRollResult(3)] }],
      };
      const outcome = fillActivation(pending, subject, fill);
      if (
        outcome.tag !== "needsHoles" ||
        outcome.resolution.envelope.frontier.kind !== "holes"
      )
        throw new Error(
          "Expected the held activation to issue the last-charge roll.",
        );
      const [hole] = outcome.resolution.envelope.frontier.holes;
      if (hole?.kind !== "rolledDice")
        throw new Error("Expected a last-charge die.");
      return { pending: recovery(outcome), hole };
    };
    const earlierActivation = startActivation(earlier, subject);
    const stale = healing(
      recovery(earlierActivation.pending),
      earlierActivation.hole.holeId,
    ).hole;
    const next = settleBattleRuntimeTransaction({
      session: earlier,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: { tag: "runtimeCommand", command: "endTurn", actorId },
        fills: [],
      },
    });
    if (next.tag !== "settled") throw new Error("Expected the next turn.");
    const opening = next.session;
    const opened = startActivation(opening, subject);
    let session = opening;
    let pending: ReturnType<typeof recovery> | null = null;
    let die = 1;
    let replayIndex = 0;

    const init = (result: number) => {
      session = opening;
      pending = null;
      die = result;
      replayIndex = 0;
    };
    const currentRoll = () => {
      if (pending === null)
        throw new Error("Expected the retained transaction.");
      const envelope = battlePendingTransactionEnvelopeForSession(
        pending.transaction,
        session,
      );
      if (
        envelope.tag !== "valid" ||
        envelope.envelope.frontier.kind !== "holes"
      )
        throw new Error("Expected the retained roll.");
      const [hole] = envelope.envelope.frontier.holes;
      if (hole?.kind !== "rolledDice")
        throw new Error("Expected a rolled-dice hole.");
      return { pending, hole };
    };

    return {
      initDestroy() {
        init(1);
      },
      initSurvive() {
        init(20);
      },
      doRestoreHealingRoll() {
        pending = recovery(opened.pending);
        session = pending.session;
        replayIndex = 1;
      },
      doRestoreDestructionRoll() {
        const { pending: current, hole } = currentRoll();
        expect(hole.holeId).toBe(opened.hole.holeId);
        const terminal = healing(current, hole.holeId);
        pending = terminal.pending;
        session = pending.session;
        replayIndex = 2;
      },
      doRejectEarlierRoll() {
        const { pending } = currentRoll();
        const rejected = fillActivation(pending, subject, {
          kind: "rolledDice",
          holeId: stale.holeId,
          value: [{ results: [DieRollResult(1)] }],
        });
        if (rejected.tag !== "invalid")
          throw new Error("Expected the stale roll to fail.");
        expect(rejected.resolution.session).toBe(session);
        expect(rejected.transaction).toBe(pending.transaction);
        replayIndex = 3;
      },
      doSettleLastCharge() {
        const { pending: transaction, hole } = currentRoll();
        const fill: BattleRolledDiceFill = {
          kind: "rolledDice",
          holeId: hole.holeId,
          value: [{ results: [DieRollResult(die)] }],
        };
        const result = fillActivation(transaction, subject, fill);
        if (result.tag !== "settled")
          throw new Error("Expected terminal settlement.");
        session = result.session;
        pending = null;
        expect(
          settleBattleRuntimeTransaction({
            session,
            transaction: null,
            operation: { kind: "ordinarySubject", subject, fills: [fill] },
          }).tag,
        ).toBe("invalid");
        replayIndex = 4;
      },
      step() {},
      getState() {
        const actor = actorState(session, actorId);
        const disposition = actor.origin.heldItemChargePool?.disposition;
        if (disposition === undefined)
          throw new Error("Expected the held charge disposition.");
        return {
          replayIndex,
          // A destroyed copy has no usable charges in the model's projection.
          remaining:
            disposition.kind === "live" ? Number(disposition.remaining) : 0,
          hp: Number(actor.hp),
          magicAvailable: canSpendAction(
            session.state.currentTurnResources,
            "magic",
          ),
          held:
            effectiveHeldOwnedItem(session.state, actor)?.instanceId ===
            instanceId,
          destructionRollPending:
            pending !== null &&
            currentRoll().hole.holeId !== opened.hole.holeId,
        };
      },
    };
  });
}

it.each(["initDestroy", "initSurvive"])(
  "replays retained terminal rolls with %s",
  async (init) => {
    await run({
      spec: mbtSpecPath(
        import.meta.dirname,
        "battle-runtime-held-item-last-charge-destruction.mbt.qnt",
      ),
      init,
      step: "step",
      driver: createTerminalDriver(),
      backend: "typescript",
      nTraces: mbtTraceCount(),
      maxSteps: focusedMbtMaxSteps(4),
      stateCheck: stateCheck(
        (raw) => ({
          ...normalizeQuintState(raw),
          destructionRollPending:
            raw !== null &&
            typeof raw === "object" &&
            "qDestructionRollPending" in raw &&
            raw.qDestructionRollPending === true,
        }),
        (runtime, quint) => {
          expect(runtime).toEqual(quint);
          return true;
        },
      ),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);
