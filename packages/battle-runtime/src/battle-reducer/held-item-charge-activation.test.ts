// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.HELD_CHARGE_HEALING
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.held-charge-healing
import { DieRollResult, resourceCount } from "@dnd/shared/types";
import { Result } from "effect";
import { expect, test } from "vitest";
import {
  battlePendingTransactionEnvelopeForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "../battle-runtime-transaction.ts";
import type { BattleRolledDiceFill } from "../battle-state-execution.ts";
import { discoverBattleActs } from "../battle-act-composition.ts";
import { effectiveHeldOwnedItem } from "./character-effective-loadout.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import {
  activations,
  actorState,
  fillActivation,
  fixture,
  recovery,
  startActivation,
} from "./held-item-charge-activation.test-support.ts";

test("the selected held activation settles its charge cost, die and Magic action through transaction restore", () => {
  const { session, actorId } = fixture(4);
  const [small, large] = activations(session);
  if (small === undefined || large === undefined)
    throw new Error("Expected two selections for the same owned item.");
  const { pending, hole } = startActivation(session, large);
  const restored = recovery(pending);
  const envelope = battlePendingTransactionEnvelopeForSession(
    restored.transaction,
    restored.session,
  );
  if (envelope.tag !== "valid")
    throw new Error("Expected restored activation envelope.");
  expect(envelope.envelope).toEqual(pending.resolution.envelope);

  const roll: BattleRolledDiceFill = {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [{ results: [DieRollResult(3)] }],
  };
  expect(fillActivation(restored, small, roll).tag).toBe("invalid");
  expect(
    fillActivation(restored, large, {
      ...roll,
      holeId: startActivation(session, small).hole.holeId,
    }).tag,
  ).toBe("invalid");
  expect(
    fillActivation(restored, large, {
      ...roll,
      value: [{ results: [DieRollResult(5)] }],
    }).tag,
  ).toBe("invalid");
  expect(
    actorState(restored.session, actorId).origin.heldItemChargePool?.remaining,
  ).toBe(4);
  expect(actorState(restored.session, actorId).hp).toBe(1);

  const resumed = fillActivation(restored, large, roll);
  const uninterrupted = fillActivation(
    { session: pending.resolution.session, transaction: pending.transaction },
    large,
    roll,
  );
  if (resumed.tag !== "settled" || uninterrupted.tag !== "settled")
    throw new Error("Expected the ordinary held activation to settle.");
  const settled = resumed.session;
  expect(settled.state).toEqual(uninterrupted.session.state);
  expect(
    actorState(settled, actorId).origin.heldItemChargePool?.remaining,
  ).toBe(1);
  expect(actorState(settled, actorId).hp).toBe(4);
  expect(activations(settled)).toEqual([]);
});

test("ordinary terminal expenditure retains the exhausted physical copy in hand", () => {
  const { session, actorId, instanceId } = fixture(1);
  const [small, ...others] = activations(session);
  if (small === undefined)
    throw new Error("Expected the affordable activation.");
  expect(others).toEqual([]);
  const { pending, hole } = startActivation(session, small);
  const outcome = fillActivation(recovery(pending), small, {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [{ results: [DieRollResult(1)] }],
  });
  if (outcome.tag !== "settled") throw new Error("Expected terminal debit.");
  const settled = outcome.session;
  const actor = actorState(settled, actorId);
  expect(actor.origin.heldItemChargePool?.remaining).toBe(0);
  expect(effectiveHeldOwnedItem(settled.state, actor)?.instanceId).toBe(
    instanceId,
  );
});

test("restore requires the same pre-payment Pool in the displayed and replay snapshots", () => {
  const { session, actorId } = fixture(4);
  const [, large] = activations(session);
  if (large === undefined) throw new Error("Expected the larger activation.");
  const { pending } = startActivation(session, large);
  const saved = retainBattleRuntimeContinuation(
    pending.resolution.session,
    pending.transaction,
  );
  if (Result.isFailure(saved)) throw new Error(saved.failure);
  const archived = saved.success;
  if (archived.pending === null) throw new Error("Expected a retained roll.");
  const displayed = archived.sessions[archived.currentSession];
  const actor = displayed?.state.combatants.get(actorId);
  if (
    displayed === undefined ||
    !isCharacterBattleCreatureState(actor) ||
    actor.origin.heldItemChargePool === undefined
  )
    throw new Error("Expected a displayed charge Pool.");
  const baseSession = archived.sessions.length;
  const splitSnapshots = {
    ...archived,
    pending: { ...archived.pending, baseSession },
    sessions: [...archived.sessions, structuredClone(displayed)],
  };
  expect(
    Result.isSuccess(restoreBattleRuntimeContinuation(splitSnapshots)),
  ).toBe(true);

  const contradictory = {
    ...displayed,
    state: {
      ...displayed.state,
      combatants: new Map(displayed.state.combatants).set(actorId, {
        ...actor,
        origin: {
          ...actor.origin,
          heldItemChargePool: {
            ...actor.origin.heldItemChargePool,
            remaining: resourceCount(1),
          },
        },
      }),
    },
  };
  const result = restoreBattleRuntimeContinuation({
    ...splitSnapshots,
    sessions: splitSnapshots.sessions.map((value, index) =>
      index === archived.currentSession ? contradictory : value,
    ),
  });
  expect(Result.isFailure(result) ? result.failure : undefined).toBe(
    "Saved held item activation changes its pre-payment charge Pool or occurrence.",
  );
});

test("a new turn invalidates the earlier roll at the same affordable balance", () => {
  const { session, actorId } = fixture(4);
  const [small] = activations(session);
  if (small === undefined) throw new Error("Expected the smaller activation.");
  const advertised = discoverBattleActs(session).find(
    ({ subject }) =>
      subject.tag === "runtimeCommand" &&
      subject.command === "activateHeldItemCharge" &&
      subject.activationId === small.activationId,
  );
  const firstHole = advertised?.initialHoles[0];
  if (firstHole?.kind !== "rolledDice")
    throw new Error("Expected the advertised roll.");
  const roll: BattleRolledDiceFill = {
    kind: "rolledDice",
    holeId: firstHole.holeId,
    value: [{ results: [DieRollResult(2)] }],
  };
  const next = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: { tag: "runtimeCommand", actorId, command: "endTurn" },
      fills: [],
    },
  });
  if (next.tag !== "settled") throw new Error("Expected a new turn.");
  const [offered] = activations(next.session);
  expect(offered).toEqual(small);
  if (offered === undefined) throw new Error("Expected the same activation.");
  const second = startActivation(next.session, offered);
  const restored = recovery(second.pending);
  expect(second.hole.holeId).not.toEqual(roll.holeId);
  const rejected = fillActivation(restored, offered, roll);
  if (rejected.tag !== "invalid")
    throw new Error("Expected the old roll to be rejected.");
  expect(rejected.resolution.session).toBe(restored.session);
  expect(rejected.transaction).toBe(restored.transaction);
  expect(
    actorState(restored.session, actorId).origin.heldItemChargePool?.remaining,
  ).toBe(4);
  expect(actorState(restored.session, actorId).hp).toBe(1);
  const fresh = fillActivation(restored, offered, {
    ...roll,
    holeId: second.hole.holeId,
  });
  if (fresh.tag !== "settled") throw new Error("Expected the fresh debit.");
  expect(
    actorState(fresh.session, actorId).origin.heldItemChargePool?.remaining,
  ).toBe(3);
  expect(actorState(fresh.session, actorId).hp).toBe(3);
});
