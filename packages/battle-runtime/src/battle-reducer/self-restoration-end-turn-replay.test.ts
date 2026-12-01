import { combatantConditions } from "../active-effect/condition-ledger.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { currentActing } from "@dnd/shared-algebras/initiative-algebra";
import { Round, classLevel } from "@dnd/shared/types";
import * as Result from "effect/Result";
import { expect, test } from "vitest";
import type { BattleRuntimeSession } from "../battle-runtime-context.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  battlePendingTransactionViewForSession,
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "../battle-runtime-transaction.ts";
import type {
  BattleFill,
  BattleHole,
  BattleSelfRestorationChoiceHole,
} from "../battle-state-execution.ts";
import type { BattleSubject } from "../battle-subjects.ts";
import type { CombatantId } from "../identity.ts";
import {
  charmPersonUnitId,
  holdPersonUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "../unit-profile-admission-catalog.test-support.ts";
import {
  requireCombatant,
  requireHole,
} from "../unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "../unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetListFill,
} from "../unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "../unit-profile-admission-spell-record.test-support.ts";

type Pending = Extract<
  BattleRuntimeTransactionResult,
  { readonly tag: "needsHoles" }
>;
type Restored = ReturnType<typeof restore>;

function pending(result: BattleRuntimeTransactionResult): Pending {
  if (result.tag !== "needsHoles") {
    throw new Error(`Expected a pending transaction, got ${result.tag}.`);
  }
  return result;
}

function settled(result: BattleRuntimeTransactionResult): BattleRuntimeSession {
  if (result.tag !== "settled") {
    throw new Error(`Expected a settled transaction, got ${result.tag}.`);
  }
  return result.resolution.session;
}

function hole<K extends BattleHole["kind"]>(result: Pending, kind: K) {
  const frontier = result.resolution.envelope.frontier;
  if (frontier.kind !== "holes") {
    throw new Error("Expected ordinary holes.");
  }
  return requireHole(frontier.holes, kind);
}

function subjectAtEndOfTurn(actorId: CombatantId): BattleSubject {
  return { tag: "runtimeCommand", command: "endTurn", actorId };
}

function start(session: BattleRuntimeSession, subject: BattleSubject) {
  return settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
}

function answer(
  result: Pending | Restored,
  subject: BattleSubject,
  ...fills: BattleFill[]
) {
  const session =
    "resolution" in result ? result.resolution.session : result.session;
  return settleBattleRuntimeTransaction({
    session,
    transaction: result.transaction,
    operation: { kind: "ordinarySubject", subject, fills },
  });
}

function restore(result: Pending, accepted: readonly BattleFill[]) {
  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(
      result.resolution.session,
      result.transaction,
    ),
  );
  const restored = Result.getOrThrow(
    restoreBattleRuntimeContinuation(structuredClone(retained)),
  );
  const { session, transaction } = restored;
  if (transaction === null)
    throw new Error("Expected the saved pending token.");
  expect(
    battlePendingTransactionEnvelopeForSession(transaction, session),
  ).toEqual({
    tag: "valid",
    envelope: result.resolution.envelope,
  });
  const view = battlePendingTransactionViewForSession(transaction, session);
  if (view.tag !== "valid")
    throw new Error("Expected the replay-owned accepted fills.");
  expect(view.view.fills).toEqual(accepted);
  return { session, transaction };
}

function failSpellSave(input: {
  readonly session: BattleRuntimeSession;
  readonly spellId: typeof charmPersonUnitId | typeof holdPersonUnitId;
}) {
  const { session, spellId } = input;
  const act = spellAct({
    session,
    spellId,
    slotLevel: spellId === charmPersonUnitId ? 1 : 2,
  });
  if (act.subject.tag !== "actionSpell")
    throw new Error("Expected the discovered spell action.");
  const targeting = pending(start(session, act.subject));
  const targetList = hole(targeting, "spellTargetList");
  const target = spellTargetListFill(targetList, spellCasterId, spellId, [
    spellTargetId,
  ]);
  const saving = pending(answer(targeting, act.subject, target));
  const save = savingThrowOutcomeFill(hole(saving, "savingThrowOutcome"), [
    { targetId: spellTargetId, succeeded: false, withoutRoll: true },
  ]);
  return {
    session: settled(answer(saving, act.subject, save)),
    procedureRef: act.subject.procedureRef,
  };
}

function monkWithTwoSpellConditions() {
  const startSession = spellBattle({
    preparedSpells: [
      spellRecord(charmPersonUnitId),
      spellRecord(holdPersonUnitId),
    ],
    casterClassLevels: [{ className: "wizard", level: classLevel(3) }],
    spellSlots: [
      { spellLevel: 1, count: 4 },
      { spellLevel: 2, count: 2 },
    ],
    targetClassLevels: [{ className: "monk", level: classLevel(10) }],
    targetUnitRefs: [
      {
        unit: unitLibrary.requireUnit("monk_self_restoration"),
        supportProfiles: ["selfRestorationAtTurnEnd"],
      },
    ],
  });
  const casterTurn = subjectAtEndOfTurn(spellCasterId);
  const monkTurn = subjectAtEndOfTurn(spellTargetId);
  const charmed = failSpellSave({
    session: startSession,
    spellId: charmPersonUnitId,
  });
  const earlierMonkTurn = settled(start(charmed.session, casterTurn));
  const firstElection = pending(start(earlierMonkTurn, monkTurn));
  const firstChoice = hole(firstElection, "selfRestorationChoice");
  expect(firstChoice.conditions).toEqual(["charmed"]);
  const casterAgain = settled(
    answer(firstElection, monkTurn, {
      kind: "selfRestorationChoice",
      holeId: firstChoice.holeId,
      value: { kind: "decline" },
    }),
  );
  const held = failSpellSave({
    session: casterAgain,
    spellId: holdPersonUnitId,
  });
  const session = settled(start(held.session, casterTurn));
  const target = requireCombatant(session.state, spellTargetId);
  const charm = target.activeEffects.find(
    (effect) =>
      effect.kind === "spellCondition" &&
      effect.condition === "charmed" &&
      effect.sourceProcedureRef === charmed.procedureRef,
  );
  const hold = target.activeEffects.find(
    (effect) =>
      effect.kind === "spellConditionEndTurnSave" &&
      effect.condition === "paralyzed" &&
      effect.sourceProcedureRef === held.procedureRef,
  );
  if (charm === undefined || hold === undefined)
    throw new Error("Expected both applied spell effects.");
  expect(requireCombatant(session.state, spellCasterId).concentration).toEqual({
    effectKind: "spellEffect",
    sourceProcedureRef: held.procedureRef,
  });
  return {
    session,
    monkTurn,
    charm,
    hold,
    holdProcedureRef: held.procedureRef,
  };
}

test.each(["saveFirst", "electionFirst"] as const)(
  "reopens an actual spell repeat save with the %s End Turn order",
  (ordering) => {
    const opening = monkWithTwoSpellConditions();
    const { session, monkTurn, charm, hold, holdProcedureRef } = opening;
    const orderingResult = pending(start(session, monkTurn));
    const order = hole(orderingResult, "endTurnOccurrenceOrder");
    expect(order.sourceTurn).toEqual({
      actorId: spellTargetId,
      round: session.state.initiative.round,
    });
    const [election, save] = order.occurrences;
    expect([election.kind, save.kind]).toEqual([
      "selfRestoration",
      "spellConditionRepeatSave",
    ]);
    const saveFirst = ordering === "saveFirst";
    const orderFill = {
      kind: "endTurnOccurrenceOrder",
      holeId: order.holeId,
      value: {
        occurrenceIds: saveFirst
          ? [save.occurrenceId, election.occurrenceId]
          : [election.occurrenceId, save.occurrenceId],
      },
    } satisfies BattleFill;
    const afterOrder = pending(answer(orderingResult, monkTurn, orderFill));
    const removeCharm = (choice: BattleSelfRestorationChoiceHole) => {
      expect(choice.conditions).toEqual(["charmed"]);
      return {
        kind: "selfRestorationChoice",
        holeId: choice.holeId,
        value: { kind: "remove", condition: "charmed" },
      } satisfies BattleFill;
    };
    const beforeSave = saveFirst
      ? { pending: afterOrder, accepted: [orderFill] }
      : (() => {
          const removal = removeCharm(
            hole(afterOrder, "selfRestorationChoice"),
          );
          return {
            pending: pending(answer(afterOrder, monkTurn, removal)),
            accepted: [orderFill, removal],
          };
        })();
    const { pending: savePending, accepted } = beforeSave;
    const currentSave = hole(savePending, "savingThrowOutcome");
    expect(currentSave).toMatchObject({
      spellConditionEndTurnSave: {
        condition: "paralyzed",
        sourceCombatantId: spellCasterId,
        sourceProcedureRef: holdProcedureRef,
      },
    });
    const reopened = restore(savePending, accepted);
    const outgoingRound = session.state.initiative.round;
    const roll = savingThrowOutcomeFill(currentSave, [
      {
        targetId: spellTargetId,
        succeeded: saveFirst,
        withoutRoll: true,
      },
    ]);
    const afterSave = answer(reopened, monkTurn, roll);
    let final: BattleRuntimeSession;
    if (saveFirst) {
      const electionPending = pending(afterSave);
      final = settled(
        answer(
          electionPending,
          monkTurn,
          removeCharm(hole(electionPending, "selfRestorationChoice")),
        ),
      );
    } else {
      final = settled(afterSave);
    }
    const target = requireCombatant(final.state, spellTargetId);
    expect(hasCondition(combatantConditions(target), "charmed")).toBe(false);
    expect(hasCondition(combatantConditions(target), "paralyzed")).toBe(
      !saveFirst,
    );
    expect(
      target.activeEffects.map((effect) => effect.effectRef),
    ).not.toContain(charm.effectRef);
    expect(target.activeEffects.map((effect) => effect.effectRef)).toEqual(
      saveFirst ? [] : [hold.effectRef],
    );
    expect(requireCombatant(final.state, spellCasterId).concentration).toEqual(
      saveFirst
        ? null
        : { effectKind: "spellEffect", sourceProcedureRef: holdProcedureRef },
    );
    expect(final.state.initiative.round).toBe(Round(Number(outgoingRound) + 1));
    expect(currentActing(final.state.initiative)).toBe(spellCasterId);
  },
);
