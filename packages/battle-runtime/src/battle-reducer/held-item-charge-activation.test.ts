// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.HELD_CHARGE_HEALING BATTLE.ITEM.HELD_LAST_CHARGE_DESTRUCTION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.held-charge-healing magic-item.held-last-charge-destruction
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { DieRollResult, resourceCount } from "@dnd/shared/types";
import { HELD_ITEM_LAST_CHARGE_DESTRUCTION } from "@dnd/surface/surface/schema";
import { Result } from "effect";
import { expect, test } from "vitest";
import {
  battlePendingTransactionEnvelopeForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "../battle-runtime-transaction.ts";
import { battleRuntimeSessionWithState } from "../battle-runtime-context.ts";
import { withMaximizedHealing } from "../beacon-of-hope.test-support.ts";
import type { BattleRolledDiceFill } from "../battle-state-execution.ts";
import { discoverBattleActs } from "../battle-act-composition.ts";
import { resolveBattleRuntimeSubject } from "../consumer-protocol.ts";
import { combatantHandUses } from "./creature-state-leaves.ts";
import { battleTablePositionId } from "../identity.ts";
import { battleStateWithGroundObjects } from "./battle-object-lifecycle.ts";
import {
  effectiveHeldOwnedItem,
  heldItemBattleObjectId,
} from "./character-effective-loadout.ts";
import { isCharacterBattleCreatureState } from "./creature-state-queries.ts";
import {
  activations,
  actorState,
  fillActivation,
  fixture,
  livePool,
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
  expect(livePool(restored.session, actorId).remaining).toBe(4);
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
  expect(livePool(settled, actorId).remaining).toBe(1);
  expect(actorState(settled, actorId).hp).toBe(4);
  expect(activations(settled)).toEqual([]);
});

test("a holder who lacks the item's Attunement holds it but can't use its charges", () => {
  const { session, actorId, instanceId } = fixture(4, 20, undefined, true);
  expect(activations(session)).toEqual([]);
  const actor = actorState(session, actorId);
  expect(actor.origin.heldItemChargePool).toMatchObject({ unattuned: true });
  expect(effectiveHeldOwnedItem(session.state, actor)?.instanceId).toBe(
    instanceId,
  );
  // An attuned holder's activation, played against this battle.
  const [small] = activations(fixture(4).session);
  if (small === undefined) throw new Error("Expected an activation.");
  expect(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject: small, fills: [] },
    }).tag,
  ).toBe("invalid");

  const saved = retainBattleRuntimeContinuation(session, null);
  if (Result.isFailure(saved)) throw new Error(saved.failure);
  const restored = restoreBattleRuntimeContinuation(
    structuredClone(saved.success),
  );
  if (Result.isFailure(restored)) throw new Error(restored.failure);
  expect(activations(restored.success.session)).toEqual([]);
  expect(livePool(restored.success.session, actorId).remaining).toBe(4);
});

test("a held activation restores the most its die can roll while the holder's healing is maximized", () => {
  const { session: ordinary, actorId } = fixture(4);
  const session = battleRuntimeSessionWithState(
    ordinary,
    withMaximizedHealing(ordinary.state, actorId),
  );
  const [small] = activations(session);
  if (small === undefined)
    throw new Error("Expected the affordable activation.");
  const { pending, hole } = startActivation(session, small);
  const outcome = fillActivation(
    { session: pending.resolution.session, transaction: pending.transaction },
    small,
    {
      kind: "rolledDice",
      holeId: hole.holeId,
      value: [{ results: [DieRollResult(1)] }],
    },
  );
  if (outcome.tag !== "settled") throw new Error("Expected healing to settle.");
  expect(actorState(outcome.session, actorId).hp).toBe(1 + 4);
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
  expect(livePool(settled, actorId).remaining).toBe(0);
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
  expect(Result.isSuccess(restoreBattleRuntimeContinuation(archived))).toBe(
    true,
  );
  const splitResult = restoreBattleRuntimeContinuation(splitSnapshots);
  expect(Result.isFailure(splitResult) ? splitResult.failure : undefined).toBe(
    "Saved pending Battle transaction differs from its replayed predecessor.",
  );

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
            disposition: { kind: "live" as const, remaining: resourceCount(1) },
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
  expect(livePool(restored.session, actorId).remaining).toBe(4);
  expect(actorState(restored.session, actorId).hp).toBe(1);
  const fresh = fillActivation(restored, offered, {
    ...roll,
    holeId: second.hole.holeId,
  });
  if (fresh.tag !== "settled") throw new Error("Expected the fresh debit.");
  expect(livePool(fresh.session, actorId).remaining).toBe(3);
  expect(actorState(fresh.session, actorId).hp).toBe(3);
});

const lastChargeDestruction = HELD_ITEM_LAST_CHARGE_DESTRUCTION;

test.each([1, 2, 20])(
  "a restored terminal check settles a d20 result of %i once",
  (die) => {
    const { session, actorId, instanceId } = fixture(
      3,
      20,
      lastChargeDestruction,
    );
    const [small, subject] = activations(session);
    if (small === undefined || subject === undefined)
      throw new Error("Expected both available activations.");
    const opening = startActivation(session, subject);
    const healing: BattleRolledDiceFill = {
      kind: "rolledDice",
      holeId: opening.hole.holeId,
      value: [{ results: [DieRollResult(3)] }],
    };
    const waiting = fillActivation(recovery(opening.pending), subject, healing);
    if (
      waiting.tag !== "needsHoles" ||
      waiting.resolution.envelope.frontier.kind !== "holes"
    )
      throw new Error("Expected the last-charge roll.");
    const [hole] = waiting.resolution.envelope.frontier.holes;
    if (hole?.kind !== "rolledDice")
      throw new Error("Expected the scoped destruction die.");
    expect(hole.holeId).not.toBe(healing.holeId);

    const restored = recovery(waiting);
    expect(actorState(restored.session, actorId).hp).toBe(1);
    expect(livePool(restored.session, actorId).remaining).toBe(3);
    expect(
      canSpendAction(restored.session.state.currentTurnResources, "magic"),
    ).toBe(true);
    const roll: BattleRolledDiceFill = {
      kind: "rolledDice",
      holeId: hole.holeId,
      value: [{ results: [DieRollResult(die)] }],
    };

    const directRejection = resolveBattleRuntimeSubject({
      session,
      subject,
      fills: [healing, roll],
    });
    expect(directRejection.tag).toBe("invalid");
    expect(directRejection.session).toBe(session);
    expect(livePool(directRejection.session, actorId).remaining).toBe(3);
    expect(actorState(directRejection.session, actorId).hp).toBe(1);

    const rejected = [
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills: [healing, roll] },
      }),
      fillActivation(restored, subject, healing),
      fillActivation(restored, subject, {
        ...roll,
        value: [{ results: [DieRollResult(21)] }],
      }),
      fillActivation(restored, subject, {
        ...roll,
        value: [{ results: [DieRollResult(1), DieRollResult(1)] }],
      }),
    ];
    expect(rejected.map(({ tag }) => tag)).toEqual([
      "invalid",
      "invalid",
      "invalid",
      "invalid",
    ]);
    for (const rejection of rejected.slice(1)) {
      if (rejection.tag !== "invalid")
        throw new Error("Expected invalid roll.");
      expect(rejection.resolution.session).toBe(restored.session);
      expect(rejection.transaction).toBe(restored.transaction);
    }

    const resumed = fillActivation(restored, subject, roll);
    const uninterrupted = fillActivation(
      {
        session: waiting.resolution.session,
        transaction: waiting.transaction,
      },
      subject,
      roll,
    );
    if (resumed.tag !== "settled" || uninterrupted.tag !== "settled")
      throw new Error("Expected to settle the last charge.");
    expect(resumed.session.state).toEqual(uninterrupted.session.state);
    const actor = actorState(resumed.session, actorId);
    expect(actor.hp).toBe(4);
    expect(
      canSpendAction(resumed.session.state.currentTurnResources, "magic"),
    ).toBe(false);
    expect(actor.origin.selectedLoadout.heldItem?.instanceId).toBe(instanceId);
    expect(actor.origin.heldItemChargePool?.disposition).toEqual(
      die === 1
        ? {
            kind: "destroyed",
            activationId: subject.activationId,
            round: resumed.session.state.initiative.round,
            preSpendRemaining: 3,
            result: 1,
            holeId: hole.holeId,
          }
        : { kind: "live", remaining: 0 },
    );
    expect(
      effectiveHeldOwnedItem(resumed.session.state, actor)?.instanceId,
    ).toBe(die === 1 ? undefined : instanceId);
    expect(
      combatantHandUses(
        resumed.session.state,
        actor,
        resumed.session.state.grapples,
      ).left,
    ).toBe(die === 1 ? "free" : "ownedItem");

    const saved = retainBattleRuntimeContinuation(resumed.session, null);
    if (Result.isFailure(saved)) throw new Error(saved.failure);
    const recovered = restoreBattleRuntimeContinuation(
      structuredClone(saved.success),
    );
    if (Result.isFailure(recovered)) throw new Error(recovered.failure);
    expect(recovered.success.session.state).toEqual(resumed.session.state);
    if (die === 1) {
      const archive = saved.success;
      const retained = archive.sessions[archive.currentSession];
      if (retained === undefined)
        throw new Error("Expected a retained Battle.");
      const pool = actor.origin.heldItemChargePool;
      if (
        pool?.disposition.kind !== "destroyed" ||
        pool.lastChargeDestruction === undefined
      )
        throw new Error("Expected the destroyed copy receipt.");
      const altered = {
        ...actor,
        origin: {
          ...actor.origin,
          heldItemChargePool: {
            ...pool,
            lastChargeDestruction: pool.lastChargeDestruction,
            disposition: {
              ...pool.disposition,
              activationId: small.activationId,
              preSpendRemaining: resourceCount(1),
            },
          },
        },
      };
      const wrongOccurrence = restoreBattleRuntimeContinuation({
        ...archive,
        sessions: archive.sessions.map((entry, index) =>
          index === archive.currentSession
            ? {
                ...entry,
                state: {
                  ...entry.state,
                  combatants: new Map(entry.state.combatants).set(
                    actorId,
                    altered,
                  ),
                },
              }
            : entry,
        ),
      });
      expect(
        Result.isFailure(wrongOccurrence) ? wrongOccurrence.failure : undefined,
      ).toBe(
        "Saved Battle held item destruction has the wrong roll occurrence.",
      );
      const withGroundCustody = battleStateWithGroundObjects(retained.state, [
        {
          actorId,
          objectId: heldItemBattleObjectId(
            actor.origin.execution.scopeRef,
            instanceId,
          ),
          positionId: battleTablePositionId("ground:holder"),
          source: { kind: "attackWeaponChange" },
        },
      ]);
      if (withGroundCustody.tag !== "applied")
        throw new Error(
          "Expected contradictory ground custody to be constructed.",
        );
      const rejectedArchive = restoreBattleRuntimeContinuation({
        ...archive,
        sessions: archive.sessions.map((entry, index) =>
          index === archive.currentSession
            ? { ...entry, state: withGroundCustody.state }
            : entry,
        ),
      });
      expect(
        Result.isFailure(rejectedArchive) ? rejectedArchive.failure : undefined,
      ).toBe(
        "Saved Battle held item destruction contradicts custody or initiative.",
      );
    }

    expect(
      settleBattleRuntimeTransaction({
        ...recovered.success,
        operation: { kind: "ordinarySubject", subject, fills: [roll] },
      }).tag,
    ).toBe("invalid");
  },
);

test("retaining a terminal frontier requires its valid unpaid healing prefix", () => {
  const { session } = fixture(1, 20, lastChargeDestruction);
  const [subject] = activations(session);
  if (subject === undefined)
    throw new Error("Expected the one-charge activation.");
  const { pending, hole } = startActivation(session, subject);
  const healing: BattleRolledDiceFill = {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [{ results: [DieRollResult(2)] }],
  };
  const terminal = fillActivation(recovery(pending), subject, healing);
  if (terminal.tag !== "needsHoles")
    throw new Error("Expected the terminal frontier.");
  const saved = retainBattleRuntimeContinuation(
    terminal.resolution.session,
    terminal.transaction,
  );
  if (Result.isFailure(saved)) throw new Error(saved.failure);
  const archive = saved.success;
  if (archive.pending === null)
    throw new Error("Expected the retained prefix.");

  const pendingArchive = archive.pending;
  expect(pendingArchive.frontier.kind).toBe("heldChargeRoll");
  expect(
    Result.isFailure(
      restoreBattleRuntimeContinuation({
        ...archive,
        pending: { ...pendingArchive, fills: [] },
      }),
    ),
  ).toBe(true);
  expect(
    Result.isFailure(
      restoreBattleRuntimeContinuation({
        ...archive,
        pending: {
          ...pendingArchive,
          frontier: { kind: "heldChargeRoll", holeId: hole.holeId },
        },
      }),
    ),
  ).toBe(true);

  expect(
    Result.isFailure(
      restoreBattleRuntimeContinuation({
        ...archive,
        pending: {
          ...archive.pending,
          fills: [{ ...healing, value: [{ results: [DieRollResult(5)] }] }],
        },
      }),
    ),
  ).toBe(true);
});

test("the rolled destruction policy does not interrupt a partial charge expenditure", () => {
  const { session, actorId } = fixture(4, 20, lastChargeDestruction);
  const [, subject] = activations(session);
  if (subject === undefined)
    throw new Error("Expected the three-charge activation.");
  const { pending, hole } = startActivation(session, subject);
  const resolved = fillActivation(recovery(pending), subject, {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [{ results: [DieRollResult(1)] }],
  });
  if (resolved.tag !== "settled")
    throw new Error("A partial expenditure must settle without a second roll.");
  expect(livePool(resolved.session, actorId).remaining).toBe(1);
  expect(actorState(resolved.session, actorId).hp).toBe(2);
  expect(
    canSpendAction(resolved.session.state.currentTurnResources, "magic"),
  ).toBe(false);
});
