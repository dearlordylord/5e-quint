import { Result } from "effect";
import { movementFeet } from "@dnd/shared/types";
import { expect, test } from "vitest";
import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleFrontierInterruptDecisionForState,
  cantripSpellInvocationRef,
  characterAttackSubjectForTest,
  opportunityAttackProcedureSelectionForTest,
  reactionChoiceWithSubject,
  requireCharacterSpellProcedureRefForTest,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  dissonantWhispersUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  damageRollFillWithGroups,
  interruptDecisionFill,
  movementFill,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  combatantId,
  discoverBattleActCandidates,
  resolveBattleSubject,
  snapshotBattle,
  type BattleFill,
  type BattleRuntimeSession,
} from "./index.ts";

const witnessId = combatantId("whispers-after-damage-ready-witness");

function endCurrentTurn(session: BattleRuntimeSession): BattleRuntimeSession {
  const result = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: {
        tag: "runtimeCommand",
        actorId: snapshotBattle(session.state).currentActorId,
        command: "endTurn",
      },
      fills: [],
    },
  });
  if (result.tag !== "settled") throw new Error("Expected ordinary End Turn.");
  return result.resolution.session;
}

function restoreQuestion(
  result: Extract<
    BattleRuntimeTransactionResult,
    { readonly tag: "needsHoles" }
  >,
) {
  const saved = retainBattleRuntimeContinuation(
    result.resolution.session,
    result.transaction,
  );
  if (Result.isFailure(saved)) throw new Error(saved.failure);
  const restored = restoreBattleRuntimeContinuation(
    structuredClone(saved.success),
  );
  if (Result.isFailure(restored)) throw new Error(restored.failure);
  return restored.success;
}

test("a selected missed OA returns Whispers to its original after-damage question through restore", () => {
  let session = spellBattle({
    preparedSpells: [spellRecord(dissonantWhispersUnitId)],
    casterClassLevels: [{ className: "bard", level: 1 }],
    spellSlots: [{ spellLevel: 1, count: 2 }],
    targetHp: 30,
    targetMaxHp: 30,
    extraTargetIds: [witnessId],
    extraTargetSpellcasting: wizardSpellcasting({
      cantrips: [spellRecord("ray_of_frost")],
      preparedSpells: [],
    }),
  });
  session = endCurrentTurn(endCurrentTurn(session));
  expect(snapshotBattle(session.state).currentActorId).toBe(witnessId);
  const rayRef = requireCharacterSpellProcedureRefForTest(
    session,
    witnessId,
    cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
  );
  const ready = discoverBattleActCandidates(session.state).find(
    ({ subject }) =>
      subject.tag === "actionSpell" &&
      subject.actorId === witnessId &&
      subject.procedureRef === rayRef &&
      subject.mode.tag === "ready" &&
      subject.mode.trigger === "afterDamage",
  );
  if (ready === undefined)
    throw new Error("Expected an offered Ready Ray after damage.");
  const held = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject: ready.subject, fills: [] },
  });
  if (held.tag !== "settled") throw new Error("Expected Ready to finish.");
  session = endCurrentTurn(held.resolution.session);
  expect(snapshotBattle(session.state).currentActorId).toBe(spellCasterId);
  expect(session.state.readiedSpells.get(witnessId)?.trigger).toBe(
    "afterDamage",
  );
  const act = spellAct({ session, spellId: dissonantWhispersUnitId });
  const fills: BattleFill[] = [
    spellTargetFill(
      requireHole(act.initialHoles, "targetChoice"),
      dissonantWhispersUnitId,
      spellCasterId,
      spellTargetId,
    ),
  ];
  const ask = () =>
    resolveBattleSubject({ state: session.state, subject: act.subject, fills });
  fills.push(
    savingThrowOutcomeFill(requireResultHole(ask(), "savingThrowOutcome"), [
      { targetId: spellTargetId, succeeded: false, withoutRoll: true },
    ]),
  );
  fills.push(
    damageRollFillWithGroups(requireResultHole(ask(), "rolledDice"), [
      [3, 4, 5],
    ]),
  );
  fills.push(
    movementFill(requireResultHole(ask(), "movement"), {
      distanceFeet: 30,
      provokedOpportunityAttacks: [
        {
          reactorId: spellCasterId,
          distanceFeet: movementFeet(5),
          ...attackExecutionSelectionForSubjectForTest(
            characterAttackSubjectForTest(
              session.state,
              spellCasterId,
              "Unarmed Strike",
            ),
          ),
        },
      ],
    }),
  );
  const opened = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject: act.subject, fills },
  });
  if (
    opened.tag !== "needsHoles" ||
    opened.resolution.envelope.frontier.kind !== "interruptDecision"
  )
    throw new Error("Expected the movement OA before after-damage.");
  expect(opened.resolution.envelope.frontier.decisionHole.trigger).toBe(
    "opportunityAttack",
  );
  expect(
    requireCombatant(opened.resolution.session.state, spellTargetId),
  ).toMatchObject({ hp: 18, reactionAvailable: false });
  const restoredOa = restoreQuestion(opened);
  const window = battleFrontierInterruptDecisionForState(
    restoredOa.session.state,
  );
  if (window === null) throw new Error("Expected restored OA choices.");
  const choice = reactionChoiceWithSubject(window.choices);
  const attack = settleBattleRuntimeTransaction({
    ...restoredOa,
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(
        opened.resolution.envelope.frontier.decisionHole,
        {
          kind: "resolve",
          responderId: spellCasterId,
          choice: opportunityAttackProcedureSelectionForTest(choice),
        },
      ),
    },
  });
  if (
    attack.tag !== "needsHoles" ||
    attack.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error("Expected the selected OA roll.");
  const attackRoll = requireHole(
    attack.resolution.envelope.frontier.holes,
    "attackRoll",
  );
  const loadedAttack = restoreQuestion(attack);
  const returned = settleBattleRuntimeTransaction({
    ...loadedAttack,
    operation: {
      kind: "ordinarySubject",
      subject: choice.subject,
      fills: [
        attackRollFill(attackRoll, {
          total: 1 + Number(attackRoll.attackBonus),
          naturalD20: 1,
        }),
      ],
    },
  });
  expect(
    Number(
      requireCombatant(returned.resolution.session.state, spellTargetId).hp,
    ),
  ).toBe(18);
  expect(
    requireCombatant(returned.resolution.session.state, spellTargetId)
      .reactionAvailable,
  ).toBe(false);
  expect(
    requireCombatant(returned.resolution.session.state, spellCasterId)
      .reactionAvailable,
  ).toBe(false);
  console.log(
    "whispers-return",
    JSON.stringify({
      tag: returned.tag,
      hp: Number(
        requireCombatant(returned.resolution.session.state, spellTargetId).hp,
      ),
      frontier: returned.resolution.envelope.frontier.kind,
    }),
  );
  if (
    returned.tag !== "needsHoles" ||
    returned.resolution.envelope.frontier.kind !== "interruptDecision"
  )
    throw new Error("Expected original spell damage to offer the held spell.");
  expect(returned.resolution.envelope.frontier.decisionHole.trigger).toBe(
    "afterDamage",
  );
  const returnedState = returned.resolution.session.state;
  const frame = returnedState.interruptStack.at(-1);
  if (
    frame?.kind !== "interruptCheckpoint" ||
    frame.frame.trigger !== "afterDamage"
  )
    throw new Error("Expected the original damage checkpoint.");
  expect(frame.frame).toMatchObject({
    damageSourceId: spellCasterId,
    damagedId: spellTargetId,
    damageAmount: 12,
  });
  const next = battleFrontierInterruptDecisionForState(returnedState);
  if (next === null) throw new Error("Expected the original damage window.");
  expect(next.choices).toEqual([
    expect.objectContaining({
      subject: expect.objectContaining({
        command: "releaseReadiedSpell",
        readiedSpellCasterId: witnessId,
      }),
    }),
  ]);
  expect(requireCombatant(returnedState, spellTargetId)).toMatchObject({
    hp: 18,
    reactionAvailable: false,
    movementSpentFeet: 0,
  });
  expect(requireCombatant(returnedState, spellCasterId).reactionAvailable).toBe(
    false,
  );
  expect(requireCombatant(returnedState, witnessId).reactionAvailable).toBe(
    true,
  );
  const caster = requireCombatant(returnedState, spellCasterId);
  if (caster.origin.kind !== "character") throw new Error("Expected the Bard.");
  expect(caster.origin.spellcasting?.spellSlots).toEqual([
    { slotPool: "spellcasting", spellLevel: 1, count: 2, expended: 1 },
  ]);
  expect(snapshotBattle(returnedState).turn.actionResources).toEqual([]);
  const loadedQuestion = restoreQuestion(returned);
  expect(
    battleFrontierInterruptDecisionForState(loadedQuestion.session.state),
  ).toEqual(next);
  expect(snapshotBattle(loadedQuestion.session.state)).toEqual(
    snapshotBattle(returnedState),
  );
  const declined = settleBattleRuntimeTransaction({
    ...loadedQuestion,
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(
        returned.resolution.envelope.frontier.decisionHole,
        { kind: "decline", responderId: witnessId },
      ),
    },
  });
  if (declined.tag !== "settled")
    throw new Error(
      "Expected the original spell to finish after the offered decline.",
    );
  expect(
    Number(
      requireCombatant(declined.resolution.session.state, spellTargetId).hp,
    ),
  ).toBe(18);
  expect(
    requireCombatant(declined.resolution.session.state, spellCasterId)
      .reactionAvailable,
  ).toBe(false);
  expect(
    requireCombatant(declined.resolution.session.state, spellTargetId)
      .reactionAvailable,
  ).toBe(false);
  expect(declined.resolution.session.state.currentTurnResources).toEqual(
    returnedState.currentTurnResources,
  );
  const finalCaster = requireCombatant(
    declined.resolution.session.state,
    spellCasterId,
  );
  if (finalCaster.origin.kind !== "character")
    throw new Error("Expected the same Bard.");
  expect(finalCaster.origin.spellcasting?.spellSlots).toEqual(
    caster.origin.spellcasting?.spellSlots,
  );
  expect(
    requireCombatant(declined.resolution.session.state, witnessId)
      .reactionAvailable,
  ).toBe(true);
});
