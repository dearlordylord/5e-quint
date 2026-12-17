import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./combatant-conditions.ts";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  battleActUnitPresentation,
  discoverBattleActs,
} from "../battle-act-composition.ts";
import {
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  characterBattleFeatureInitForTest,
  characterSeed,
  damageRollFill,
  fighterAttackSubject,
  fighterId,
  goblinId,
  requireHole as requireAttackHole,
  resolveBattleSubject,
  startBattleSessionRight,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  targetFill,
} from "../battle-runtime.test-support.ts";
import { battleId } from "../identity.ts";
import { effectiveWalkSpeed } from "./movement-speed.ts";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { currentActing } from "@dnd/shared-algebras/initiative-algebra";
import {
  Round,
  classLevel,
  movementFeet,
  proficiencyBonus,
} from "@dnd/shared/types";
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
  commandUnitId,
  holdPersonUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
  viciousMockeryUnitId,
} from "../unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  requireCombatant,
  requireHole,
} from "../unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "../unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
  spellTargetListFill,
} from "../unit-profile-admission-spell-fill.test-support.ts";
import {
  decodeSpellRecordForTest,
  spellRecord,
} from "../unit-profile-admission-spell-record.test-support.ts";
import type { SpellRecord } from "@dnd/surface/surface/types";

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
      effect.kind === "condition" &&
      effect.conditions.some((condition) => condition === "charmed") &&
      effect.sourceProcedureRef === charmed.procedureRef,
  );
  const hold = target.activeEffects.find(
    (effect) =>
      effect.kind === "condition" &&
      effect.end.kind === "endTurnSave" &&
      effect.conditions.some((condition) => condition === "paralyzed") &&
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
      "conditionRepeatSave",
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
      conditionEndTurnSave: {
        conditions: ["paralyzed"],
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
    const final = ((): BattleRuntimeSession => {
      if (saveFirst) {
        const electionPending = pending(afterSave);
        return settled(
          answer(
            electionPending,
            monkTurn,
            removeCharm(hole(electionPending, "selfRestorationChoice")),
          ),
        );
      } else {
        return settled(afterSave);
      }
    })();
    const target = requireCombatant(final.state, spellTargetId);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, target),
        "charmed",
      ),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, target),
        "paralyzed",
      ),
    ).toBe(!saveFirst);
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

function steadyAimOnSelfRestorationTurn() {
  const steadyAim = unitLibrary.requireUnit("rogue_steady_aim");
  if (steadyAim.kind !== "class_feature")
    throw new Error("Expected the authored Steady Aim feature.");
  const session = startBattleSessionRight({
    battleId: battleId("steady-aim-self-restoration"),
    combatants: [
      characterSeed({
        initiative: 20,
        classLevels: [
          { className: "rogue", level: classLevel(3) },
          { className: "monk", level: classLevel(10) },
        ],
        conditions: ["charmed"],
        unitFeatures: [
          characterBattleFeatureInitForTest(steadyAim, [
            { className: "rogue", level: classLevel(3) },
          ]),
        ],
        characterUnitRefs: [
          supportedBattleUnitRef(steadyAim),
          {
            unit: unitLibrary.requireUnit("monk_self_restoration"),
            supportProfiles: ["selfRestorationAtTurnEnd"],
          },
        ],
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      battleActUnitPresentation(candidate)?.unitId === steadyAim.id,
  );
  if (act?.subject.tag !== "unitFeature")
    throw new Error("Expected the ordinary Steady Aim Bonus Action.");
  return {
    aimed: settled(start(session, act.subject)),
    source: act.subject.procedureRef,
  };
}

function useSteadyAimAttack(session: BattleRuntimeSession) {
  const targetHole = attackInitialTargetHole(session.state);
  const rollHole = attackRollHoleAfterTarget(session.state, targetHole);
  if (rollHole.kind !== "attackRoll")
    throw new Error("Expected the attack roll request.");
  expect(rollHole.rollMode).toBe("advantage");
  const subject = fighterAttackSubject(session.state);
  const target = targetFill(targetHole, goblinId);
  const naturalD20 = 12;
  const roll = attackRollFill(rollHole, {
    total: naturalD20 + Number(rollHole.attackBonus),
    naturalD20,
    rollMode: "advantage",
  });
  const following = resolveBattleSubject({
    state: session.state,
    subject,
    fills: [target, roll],
  });
  const damage = requireAttackHole(following, "rolledDice");
  return settled(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [target, roll, damageRollFill(damage, 4)],
      },
    }),
  );
}

test.each([
  { used: false, expiryFirst: false },
  { used: false, expiryFirst: true },
  { used: true, expiryFirst: false },
  { used: true, expiryFirst: true },
])(
  "reopens ordered Steady Aim expiry (Attack used: $used, expiry first: $expiryFirst)",
  ({ used, expiryFirst }) => {
    const { aimed, source } = steadyAimOnSelfRestorationTurn();
    const initial = requireCombatant(aimed.state, fighterId);
    const speedEffect = initial.activeEffects.find(
      (effect) =>
        effect.kind === "speedModifier" &&
        effect.overlap.kind === "mostRecentOnly" &&
        effect.overlap.feature === "steadyAim" &&
        effect.sourceProcedureRef === source,
    );
    const attackBenefit = initial.activeEffects.find(
      (effect) =>
        effect.kind === "nextAttackRollBySelf" &&
        effect.sourceProcedureRef === source,
    );
    if (speedEffect === undefined || attackBenefit === undefined)
      throw new Error(
        "Expected both effects of the actual Steady Aim activation.",
      );
    expect(effectiveWalkSpeed(aimed.state, initial)).toBe(0);
    const session = used ? useSteadyAimAttack(aimed) : aimed;
    const before = requireCombatant(session.state, fighterId);
    const beforeRefs = before.activeEffects.map((effect) => effect.effectRef);
    expect(beforeRefs).toContain(speedEffect.effectRef);
    expect(beforeRefs.includes(attackBenefit.effectRef)).toBe(!used);
    expect(effectiveWalkSpeed(session.state, before)).toBe(0);

    const subject = subjectAtEndOfTurn(fighterId);
    const choosingOrder = pending(start(session, subject));
    const order = hole(choosingOrder, "endTurnOccurrenceOrder");
    expect(order.sourceTurn).toEqual({
      actorId: fighterId,
      round: session.state.initiative.round,
    });
    const expiry = holeId(
      JSON.stringify([
        "steadyAimTurnEndExpiry",
        fighterId,
        order.sourceTurn.round,
        speedEffect.effectRef,
      ]),
    );
    expect(order.occurrences).toHaveLength(2);
    expect(order.occurrences).toContainEqual({
      kind: "steadyAimTurnEndExpiry",
      occurrenceId: expiry,
    });
    const restoration = order.occurrences.find(
      (entry) => entry.kind === "selfRestoration",
    );
    if (restoration === undefined)
      throw new Error("Expected seeded Self-Restoration.");
    const orderFill = {
      kind: "endTurnOccurrenceOrder",
      holeId: order.holeId,
      value: {
        occurrenceIds: expiryFirst
          ? [expiry, restoration.occurrenceId]
          : [restoration.occurrenceId, expiry],
      },
    } satisfies BattleFill;
    const election = pending(answer(choosingOrder, subject, orderFill));
    const choice = hole(election, "selfRestorationChoice");
    expect(choice.conditions).toEqual(["charmed"]);
    const reopened = restore(election, [orderFill]);
    const checkpointActor = requireCombatant(reopened.session.state, fighterId);
    expect(
      checkpointActor.activeEffects.map((effect) => effect.effectRef),
    ).toEqual(beforeRefs);
    expect(effectiveWalkSpeed(reopened.session.state, checkpointActor)).toBe(0);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, checkpointActor),
        "charmed",
      ),
    ).toBe(true);

    const completed = settled(
      answer(reopened, subject, {
        kind: "selfRestorationChoice",
        holeId: choice.holeId,
        value: { kind: "remove", condition: "charmed" },
      }),
    );
    const actor = requireCombatant(completed.state, fighterId);
    const afterRefs = actor.activeEffects.map((effect) => effect.effectRef);
    expect(afterRefs).not.toContain(speedEffect.effectRef);
    expect(afterRefs).not.toContain(attackBenefit.effectRef);
    expect(effectiveWalkSpeed(completed.state, actor)).toBe(30);
    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, actor), "charmed"),
    ).toBe(false);
    expect(currentActing(completed.state.initiative)).toBe(goblinId);
  },
);

function haltSelfRestoringMonk() {
  const session = spellBattle({
    preparedSpells: [spellRecord(commandUnitId)],
    casterClassLevels: [{ className: "cleric", level: classLevel(1) }],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    targetClassLevels: [{ className: "monk", level: classLevel(10) }],
    targetConditions: ["poisoned"],
    targetUnitRefs: [
      {
        unit: unitLibrary.requireUnit("monk_self_restoration"),
        supportProfiles: ["selfRestorationAtTurnEnd"],
      },
    ],
  });
  const cast = spellAct({ session, spellId: commandUnitId, slotLevel: 1 });
  if (cast.subject.tag !== "actionSpell")
    throw new Error("Expected the caster’s Command action.");
  const procedureRef = cast.subject.procedureRef;
  const casting = pending(start(session, cast.subject));
  const choosingHalt = pending(
    answer(
      casting,
      cast.subject,
      spellTargetListFill(
        hole(casting, "spellTargetList"),
        spellCasterId,
        commandUnitId,
        [spellTargetId],
      ),
    ),
  );
  const option = hole(choosingHalt, "compelledBehaviorOptionChoice");
  expect(option.choices).toContain("halt");
  const selecting = pending(
    answer(choosingHalt, cast.subject, {
      kind: "compelledBehaviorOptionChoice",
      holeId: option.holeId,
      value: "halt",
    }),
  );
  const wisdomSave = hole(selecting, "savingThrowOutcome");
  expect(wisdomSave.ability).toBe("wis");
  const commanded = settled(
    answer(
      selecting,
      cast.subject,
      savingThrowOutcomeFill(wisdomSave, [
        { targetId: spellTargetId, succeeded: false, naturalD20: 1 },
      ]),
    ),
  );
  const targetList = requireCombatant(
    commanded.state,
    spellTargetId,
  ).activeEffects;
  const live = targetList.find(
    (effect) =>
      effect.kind === "compelledNextTurnBehavior" &&
      effect.option === "halt" &&
      effect.sourceCombatantId === spellCasterId &&
      effect.sourceProcedureRef === procedureRef,
  );
  if (live === undefined)
    throw new Error("Expected the accepted Command Halt occurrence.");
  const monkTurn = settled(start(commanded, subjectAtEndOfTurn(spellCasterId)));
  expect(monkTurn.state.currentTurnResources.compelledHalt).toEqual({
    kind: "compelledHalt",
  });
  const end = discoverBattleActs(monkTurn).find(
    ({ subject }) =>
      subject.actorId === spellTargetId &&
      subject.tag === "runtimeCommand" &&
      subject.command === "endTurn",
  );
  if (end === undefined)
    throw new Error("Expected the halted Monk’s issued End Turn.");
  return { monkTurn, end: end.subject, effectRef: live.effectRef };
}

test.each([false, true])(
  "resumes the halted Monk’s delegated End Turn with Command expiry first = %s",
  (expiryFirst) => {
    const { monkTurn, end, effectRef } = haltSelfRestoringMonk();
    const selecting = pending(start(monkTurn, end));
    const order = hole(selecting, "endTurnOccurrenceOrder");
    const { actorId, round } = order.sourceTurn;
    expect(actorId).toBe(spellTargetId);
    expect(round).toBe(monkTurn.state.initiative.round);
    const expiry = order.occurrences.find(
      (entry) => entry.kind === "compelledBehaviorTurnEndExpiry",
    );
    const restoration = order.occurrences.find(
      (entry) => entry.kind === "selfRestoration",
    );
    if (expiry === undefined || restoration === undefined)
      throw new Error("Expected Command expiry and Self-Restoration.");
    expect(order.occurrences).toHaveLength(2);
    expect(expiry.occurrenceId).toBe(
      holeId(
        JSON.stringify([
          "compelledBehaviorTurnEndExpiry",
          actorId,
          round,
          effectRef,
        ]),
      ),
    );
    const orderFill = {
      kind: "endTurnOccurrenceOrder",
      holeId: order.holeId,
      value: {
        occurrenceIds: expiryFirst
          ? [expiry.occurrenceId, restoration.occurrenceId]
          : [restoration.occurrenceId, expiry.occurrenceId],
      },
    } satisfies BattleFill;
    const election = pending(answer(selecting, end, orderFill));
    const choice = hole(election, "selfRestorationChoice");
    expect(choice.conditions).toEqual(["poisoned"]);
    const reopened = restore(election, [orderFill]);
    const before = requireCombatant(reopened.session.state, actorId);
    expect(
      before.activeEffects.some((effect) => effect.effectRef === effectRef),
    ).toBe(true);
    expect(reopened.session.state.currentTurnResources.compelledHalt).toEqual({
      kind: "compelledHalt",
    });
    const completed = settled(
      answer(reopened, end, {
        kind: "selfRestorationChoice",
        holeId: choice.holeId,
        value: { kind: "remove", condition: "poisoned" },
      }),
    );
    expect(currentActing(completed.state.initiative)).toBe(spellCasterId);
    const after = requireCombatant(completed.state, actorId);
    expect(
      after.activeEffects.some((effect) => effect.effectRef === effectRef),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, after),
        "poisoned",
      ),
    ).toBe(false);
  },
);

function mockedSelfRestoringMonk() {
  const session = spellBattle({
    cantrips: [spellRecord(viciousMockeryUnitId)],
    casterClassLevels: [{ className: "bard", level: classLevel(1) }],
    targetClassLevels: [{ className: "monk", level: classLevel(10) }],
    targetConditions: ["charmed"],
    targetUnitRefs: [
      {
        unit: unitLibrary.requireUnit("monk_self_restoration"),
        supportProfiles: ["selfRestorationAtTurnEnd"],
      },
    ],
  });
  const cast = spellAct({ session, spellId: viciousMockeryUnitId });
  const targeting = pending(start(session, cast.subject));
  const saving = pending(
    answer(
      targeting,
      cast.subject,
      spellTargetFill(
        hole(targeting, "targetChoice"),
        viciousMockeryUnitId,
        spellCasterId,
        spellTargetId,
      ),
    ),
  );
  const takingDamage = pending(
    answer(
      saving,
      cast.subject,
      savingThrowOutcomeFill(hole(saving, "savingThrowOutcome"), [
        { targetId: spellTargetId, naturalD20: 1, succeeded: false },
      ]),
    ),
  );
  const mocked = settled(
    answer(
      takingDamage,
      cast.subject,
      damageRollFillWithGroups(hole(takingDamage, "rolledDice"), [[1]]),
    ),
  );
  const monkTurn = settled(start(mocked, subjectAtEndOfTurn(spellCasterId)));
  const penalty = requireCombatant(
    monkTurn.state,
    spellTargetId,
  ).activeEffects.find(
    (effect) =>
      effect.kind === "nextAttackRollBySelf" &&
      effect.mode === "disadvantage" &&
      effect.sourceCombatantId === spellCasterId &&
      effect.sourceProcedureRef === cast.subject.procedureRef,
  );
  if (penalty?.kind !== "nextAttackRollBySelf")
    throw new Error("Expected the accepted Vicious Mockery attack penalty.");
  expect(penalty.expiresAt).toEqual({
    kind: "endOfTurn",
    combatantId: spellTargetId,
    round: monkTurn.state.initiative.round,
  });
  return { monkTurn, penalty };
}

test.each([false, true])(
  "reopens Vicious Mockery expiry and Self-Restoration with expiry first = %s",
  (expiryFirst) => {
    const { monkTurn, penalty } = mockedSelfRestoringMonk();
    const end = subjectAtEndOfTurn(spellTargetId);
    const choosing = pending(start(monkTurn, end));
    const order = hole(choosing, "endTurnOccurrenceOrder");
    const { actorId, round } = order.sourceTurn;
    expect(order.sourceTurn).toEqual({
      actorId: spellTargetId,
      round: monkTurn.state.initiative.round,
    });
    const restoration = order.occurrences.find(
      (entry) => entry.kind === "selfRestoration",
    );
    const expiry = order.occurrences.find(
      (entry) => entry.kind === "attackRollPenaltyTurnEndExpiry",
    );
    if (restoration === undefined || expiry === undefined)
      throw new Error("Expected the penalty expiry and Self-Restoration.");
    expect(order.occurrences).toHaveLength(2);
    expect(expiry.occurrenceId).toBe(
      holeId(JSON.stringify([expiry.kind, actorId, round, penalty.effectRef])),
    );
    const orderFill = {
      kind: "endTurnOccurrenceOrder",
      holeId: order.holeId,
      value: {
        occurrenceIds: expiryFirst
          ? [expiry.occurrenceId, restoration.occurrenceId]
          : [restoration.occurrenceId, expiry.occurrenceId],
      },
    } satisfies BattleFill;
    const election = pending(answer(choosing, end, orderFill));
    const choice = hole(election, "selfRestorationChoice");
    const reopened = restore(election, [orderFill]);
    const before = requireCombatant(reopened.session.state, spellTargetId);
    expect(before.activeEffects).toContainEqual(penalty);
    expect(choice.conditions).toEqual(["charmed"]);
    const completed = settled(
      answer(reopened, end, {
        kind: "selfRestorationChoice",
        holeId: choice.holeId,
        value: { kind: "remove", condition: "charmed" },
      }),
    );
    const after = requireCombatant(completed.state, spellTargetId);
    expect(after.activeEffects).not.toContainEqual(penalty);
    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, after), "charmed"),
    ).toBe(false);
    expect(currentActing(completed.state.initiative)).toBe(spellCasterId);
    expect(Number(completed.state.initiative.round)).toBe(Number(round) + 1);
  },
);

test("consuming Vicious Mockery leaves Self-Restoration as the only outgoing choice", () => {
  const { monkTurn, penalty } = mockedSelfRestoringMonk();
  const attack = discoverBattleActs(monkTurn).find(
    ({ subject }) =>
      subject.tag === "action" &&
      subject.action === "attack" &&
      subject.actorId === spellTargetId,
  );
  if (attack === undefined) throw new Error("Expected the Monk's Attack.");
  const targeting = pending(start(monkTurn, attack.subject));
  const target = hole(targeting, "targetChoice");
  const selection = target.attack?.selection;
  if (selection === undefined)
    throw new Error("Expected the attack selection.");
  const attacking = pending(
    answer(
      targeting,
      attack.subject,
      targetFill(target, spellCasterId, [
        {
          kind: "attackTargetDistance",
          actorId: spellTargetId,
          targetId: spellCasterId,
          distanceFeet: movementFeet(5),
          ...selection,
        },
      ]),
    ),
  );
  const roll = hole(attacking, "attackRoll");
  expect(roll.rollMode).toBe("disadvantage");
  const missed = settled(
    answer(
      attacking,
      attack.subject,
      attackRollFill(roll, {
        naturalD20: 1,
        total: 1 + Number(roll.attackBonus),
        rollMode: "disadvantage",
      }),
    ),
  );
  expect(
    requireCombatant(missed.state, spellTargetId).activeEffects,
  ).not.toContainEqual(penalty);
  const election = pending(start(missed, subjectAtEndOfTurn(spellTargetId)));
  expect(hole(election, "selfRestorationChoice").conditions).toEqual([
    "charmed",
  ]);
});

const crossHolderAttackRiders = [
  {
    spellId: "chill_touch",
    spellcastingClass: "wizard",
    slotLevel: undefined,
    effectKind: "hitPointRegainPrevented",
    damageDice: [1, 1, 1],
  },
  {
    spellId: "guiding_bolt",
    spellcastingClass: "cleric",
    slotLevel: 1,
    effectKind: "nextAttackRollAgainstSelf",
    damageDice: [1, 1, 1, 1],
  },
  {
    spellId: "starry_wisp",
    spellcastingClass: "druid",
    slotLevel: undefined,
    effectKind: "invisibleBenefitDenied",
    damageDice: [1, 1, 1],
  },
] as const;

function castCrossHolderAttackSpell(input: {
  readonly spell: SpellRecord;
  readonly spellcastingClass: "wizard" | "cleric" | "druid";
  readonly slotLevel: 1 | undefined;
  readonly damageDice: readonly number[];
  readonly additionalCantrips?: readonly SpellRecord[];
}) {
  const { spell, spellcastingClass, slotLevel, damageDice } = input;
  const spellId = spell.id;
  const session = spellBattle({
    casterClassLevels: [
      { className: "monk", level: classLevel(10) },
      { className: spellcastingClass, level: classLevel(1) },
    ],
    casterSpellcastingSourceClassName: spellcastingClass,
    casterProficiencyBonus: proficiencyBonus(4),
    casterConditions: ["charmed"],
    casterUnitRefs: [
      supportedBattleUnitRef(unitLibrary.requireUnit("monk_self_restoration")),
    ],
    ...(slotLevel === undefined
      ? { cantrips: [spell, ...(input.additionalCantrips ?? [])] }
      : {
          preparedSpells: [spell],
          spellSlots: [{ spellLevel: slotLevel, count: 1 }],
        }),
  });
  const { subject } = spellAct({
    session,
    spellId,
    ...(slotLevel === undefined ? {} : { slotLevel }),
  });
  const targeting = pending(start(session, subject));
  const target = spellTargetFill(
    hole(targeting, "targetChoice"),
    spellId,
    spellCasterId,
    spellTargetId,
  );
  const rolling = pending(
    answer(targeting, subject, {
      ...target,
      spatialFacts: (target.spatialFacts ?? []).map((fact) =>
        fact.kind === "spellTarget" && spellId === "chill_touch"
          ? { ...fact, distanceFeet: movementFeet(5) }
          : fact,
      ),
    }),
  );
  const attack = hole(rolling, "attackRoll");
  const damage = pending(
    answer(
      rolling,
      subject,
      attackRollFill(attack, {
        naturalD20: 15,
        total: 15 + attack.attackBonus,
      }),
    ),
  );
  const hit = settled(
    answer(
      damage,
      subject,
      damageRollFillWithGroups(hole(damage, "rolledDice"), [damageDice]),
    ),
  );
  return { hit, subject, initial: session };
}

test.each(crossHolderAttackRiders)(
  "reopens the caster's ordered End Turn with the $spellId rider on another creature",
  ({ spellId, spellcastingClass, slotLevel, effectKind, damageDice }) => {
    const { hit, subject } = castCrossHolderAttackSpell({
      spell: spellRecord(spellId),
      spellcastingClass,
      slotLevel,
      damageDice,
    });
    const rider = requireCombatant(hit.state, spellTargetId).activeEffects.find(
      (effect) =>
        effect.kind === effectKind &&
        effect.sourceCombatantId === spellCasterId &&
        effect.sourceProcedureRef === subject.procedureRef,
    );
    if (rider === undefined)
      throw new Error("Expected the spell's live rider.");
    const emitter = hit.state.lightEmitters.find(
      (light) =>
        light.kind === "spellLightEmitter" &&
        light.revealEffectRef === rider.effectRef,
    );
    if (spellId === "starry_wisp") {
      if (emitter === undefined)
        throw new Error("Expected Starry Wisp's paired light.");
      expect(emitter).toMatchObject({
        kind: "spellLightEmitter",
        attachment: { kind: "combatant", combatantId: spellTargetId },
        emission: { kind: "dim", radiusFeet: movementFeet(10) },
      });
      const retained = Result.getOrThrow(
        retainBattleRuntimeContinuation(hit, null),
      );
      const pristine = Result.getOrThrow(
        restoreBattleRuntimeContinuation(structuredClone(retained)),
      );
      expect(pristine.session.state.lightEmitters).toContainEqual(emitter);
      expect(
        requireCombatant(pristine.session.state, spellTargetId).activeEffects,
      ).toContainEqual(rider);
      for (const malformedField of ["radius", "cover"] as const) {
        const malformed = structuredClone(retained);
        const linked = malformed.sessions[
          malformed.currentSession
        ]?.state.lightEmitters.find(
          (light) =>
            light.kind === "spellLightEmitter" &&
            light.revealEffectRef === rider.effectRef,
        );
        if (
          linked?.kind !== "spellLightEmitter" ||
          linked.revealEffectRef === undefined
        ) {
          throw new Error("Expected the saved linked emitter.");
        }
        if (malformedField === "radius") {
          Reflect.set(linked.emission, "radiusFeet", movementFeet(5));
        } else {
          Reflect.set(linked.opaqueCoverInteraction, "kind", "blocksEmission");
        }
        expect(restoreBattleRuntimeContinuation(malformed)).toEqual(
          Result.fail("Saved Battle execution ownership is invalid."),
        );
      }
      const downgraded = {
        ...retained,
        sessions: retained.sessions.map((session) => ({
          ...session,
          state: {
            ...session.state,
            combatants: new Map(
              [...session.state.combatants].map(([id, creature]) => [
                id,
                {
                  ...creature,
                  activeEffects: creature.activeEffects.filter(
                    (effect) => effect.effectRef !== rider.effectRef,
                  ),
                },
              ]),
            ),
            lightEmitters: session.state.lightEmitters.map((light) => {
              if (
                light.kind !== "spellLightEmitter" ||
                light.revealEffectRef !== rider.effectRef
              )
                return light;
              const { revealEffectRef, ...ordinaryLight } = light;
              void revealEffectRef;
              return ordinaryLight;
            }),
          },
        })),
      };
      expect(restoreBattleRuntimeContinuation(downgraded)).toEqual(
        Result.fail("Saved creature light is missing its paired reveal."),
      );
      const wrongRef = {
        ...retained,
        sessions: retained.sessions.map((session) => ({
          ...session,
          state: {
            ...session.state,
            lightEmitters: session.state.lightEmitters.map((light) =>
              light.kind === "spellLightEmitter" &&
              light.revealEffectRef === rider.effectRef
                ? { ...light, revealEffectRef: emitter.effectRef }
                : light,
            ),
          },
        })),
      };
      expect(restoreBattleRuntimeContinuation(wrongRef)).toEqual(
        Result.fail("Saved Battle execution ownership is invalid."),
      );
      const withoutLight = {
        ...retained,
        sessions: retained.sessions.map((session) => ({
          ...session,
          state: {
            ...session.state,
            lightEmitters: session.state.lightEmitters.filter(
              (light) => light.effectRef !== emitter.effectRef,
            ),
          },
        })),
      };
      expect(restoreBattleRuntimeContinuation(withoutLight)).toEqual(
        Result.fail(
          "Saved creature reveal effect is missing its paired light.",
        ),
      );
    }

    const end = subjectAtEndOfTurn(spellCasterId);
    const firstTurn = pending(start(hit, end));
    const firstChoice = hole(firstTurn, "selfRestorationChoice");
    const decline = {
      kind: "selfRestorationChoice",
      holeId: firstChoice.holeId,
      value: { kind: "decline" },
    } satisfies BattleFill;
    const targetTurn = settled(answer(firstTurn, end, decline));
    expect(
      requireCombatant(targetTurn.state, spellTargetId).activeEffects,
    ).toContainEqual(rider);
    const casterTurn = settled(
      start(targetTurn, subjectAtEndOfTurn(spellTargetId)),
    );
    expect(rider).toMatchObject({
      expiresAt: {
        kind: "endOfTurn",
        combatantId: spellCasterId,
        round: casterTurn.state.initiative.round,
      },
    });

    const choosing = pending(start(casterTurn, end));
    const order = hole(choosing, "endTurnOccurrenceOrder");
    const restoration = order.occurrences.find(
      (entry) => entry.kind === "selfRestoration",
    );
    const expiry = order.occurrences.find(
      (entry) =>
        entry.kind ===
        (spellId === "starry_wisp"
          ? "creatureRevealTurnEndExpiry"
          : "spellAttackRiderTurnEndExpiry"),
    );
    if (restoration === undefined || expiry === undefined) {
      throw new Error("Expected the restoration and the cross-holder expiry.");
    }
    expect(order.occurrences).toHaveLength(2);
    expect(expiry.occurrenceId).toBe(
      holeId(
        JSON.stringify([
          expiry.kind,
          spellCasterId,
          casterTurn.state.initiative.round,
          emitter?.effectRef ?? rider.effectRef,
        ]),
      ),
    );
    for (const occurrenceIds of [
      [expiry.occurrenceId, restoration.occurrenceId],
      [restoration.occurrenceId, expiry.occurrenceId],
    ] as const) {
      const orderFill = {
        kind: "endTurnOccurrenceOrder",
        holeId: order.holeId,
        value: { occurrenceIds },
      } satisfies BattleFill;
      const election = pending(answer(choosing, end, orderFill));
      const choice = hole(election, "selfRestorationChoice");
      const reopened = restore(election, [orderFill]);
      expect(
        requireCombatant(reopened.session.state, spellTargetId).activeEffects,
      ).toContainEqual(rider);
      const completed = settled(
        answer(reopened, end, {
          kind: "selfRestorationChoice",
          holeId: choice.holeId,
          value: { kind: "remove", condition: "charmed" },
        }),
      );
      expect(currentActing(completed.state.initiative)).toBe(spellTargetId);
      expect(
        requireCombatant(completed.state, spellTargetId).activeEffects,
      ).not.toContainEqual(rider);
      if (emitter !== undefined) {
        expect(reopened.session.state.lightEmitters).toContainEqual(emitter);
        expect(completed.state.lightEmitters).not.toContainEqual(emitter);
      }
      expect(
        hasCondition(
          combatantConditions(
            BATTLE_WITHOUT_AURAS,
            requireCombatant(completed.state, spellCasterId),
          ),
          "charmed",
        ),
      ).toBe(false);
    }
  },
);

function standaloneVisibilitySpell(
  riderKind:
    | "emit_dim_illumination_until_end_of_caster_next_turn"
    | "suppress_condition_benefit",
) {
  const name =
    riderKind === "suppress_condition_benefit" ? "reveal" : "dim light";
  const template = spellRecord("starry_wisp");
  if (template.mechanics.family !== "activation") {
    throw new Error("Expected activation mechanics.");
  }
  return decodeSpellRecordForTest({
    ...template,
    id:
      riderKind === "suppress_condition_benefit"
        ? "synthetic_standalone_reveal"
        : "synthetic_standalone_dim_light",
    name: "Synthetic " + name,
    mechanics: {
      ...template.mechanics,
      phases: template.mechanics.phases.map((phase) =>
        phase.kind === "attack_roll"
          ? {
              ...phase,
              onHit: phase.onHit.filter(
                (effect) =>
                  effect.kind === "damage" || effect.kind === riderKind,
              ),
            }
          : phase,
      ),
    },
  });
}

test.each([
  ["ordinary light", "emit_dim_illumination_until_end_of_caster_next_turn"],
  ["ordinary reveal", "suppress_condition_benefit"],
] as const)(
  "preserves %s from an independently admitted spell",
  (_name, riderKind) => {
    const spell = standaloneVisibilitySpell(riderKind);
    const lightSpell = standaloneVisibilitySpell(
      "emit_dim_illumination_until_end_of_caster_next_turn",
    );
    const { hit, initial } = castCrossHolderAttackSpell({
      spell,
      spellcastingClass: "druid",
      slotLevel: undefined,
      damageDice: [1, 1, 1],
      ...(riderKind === "suppress_condition_benefit"
        ? { additionalCantrips: [lightSpell] }
        : {}),
    });
    const retained = Result.getOrThrow(
      retainBattleRuntimeContinuation(hit, null),
    );
    const reopened = Result.getOrThrow(
      restoreBattleRuntimeContinuation(structuredClone(retained)),
    );
    const lights = reopened.session.state.lightEmitters;
    const effects = requireCombatant(
      reopened.session.state,
      spellTargetId,
    ).activeEffects;
    if (riderKind === "suppress_condition_benefit") {
      expect(lights).toEqual([]);
      expect(effects).toEqual([
        expect.objectContaining({ kind: "invisibleBenefitDenied" }),
      ]);
      const lightSource = spellAct({ session: initial, spellId: lightSpell.id })
        .subject.procedureRef;
      const forged = {
        ...retained,
        sessions: retained.sessions.map((session) => ({
          ...session,
          state: {
            ...session.state,
            combatants: new Map(
              [...session.state.combatants].map(([id, creature]) => [
                id,
                id === spellTargetId
                  ? {
                      ...creature,
                      activeEffects: creature.activeEffects.map((effect) =>
                        effect.kind === "invisibleBenefitDenied"
                          ? { ...effect, sourceProcedureRef: lightSource }
                          : effect,
                      ),
                    }
                  : creature,
              ]),
            ),
          },
        })),
      };
      expect(restoreBattleRuntimeContinuation(forged)).toEqual(
        Result.fail("Saved creature reveal effect has no admitted source."),
      );
    } else {
      expect(lights).toEqual([
        expect.objectContaining({ kind: "spellLightEmitter" }),
      ]);
      expect(lights[0]).not.toHaveProperty("revealEffectRef");
      expect(effects).toEqual([]);
    }
  },
);
