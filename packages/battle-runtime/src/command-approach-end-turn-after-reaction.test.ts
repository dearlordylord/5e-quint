// SRD 5.2.1 spells.md:1062, Command's Approach: "The target moves toward you by
// the shortest and most direct route, ending its turn if it moves within 5 feet
// of you." An Opportunity Attack on the way interrupts the move, and the End
// Turn after it still takes the target's end-of-turn save.
import { describe, expect, test } from "vitest";
import { Result } from "effect";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import {
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleFrontierInterruptDecisionForState,
  characterAttackSubjectForTest,
  opportunityAttackProcedureSelectionForTest,
  reactionChoiceWithSubject,
} from "./battle-runtime.test-support.ts";
import { battleStateWithSyntheticWeakeningEndTurnSave } from "./command-delegated-end-turn.test-support.ts";
import {
  commandUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  interruptDecisionFill,
  requireCombatant,
  requireHole,
  requireResultHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  executeCompelledApproachMovementFill,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  combatantId,
  discoverBattleActCandidates,
  endTurn,
  movementFeet,
  resolveBattleInterrupt,
  resolveBattleSubject,
  snapshotBattle,
} from "./unit-profile-admission.test-support.ts";
import type { BattleResolutionResult } from "./index.ts";

const THREAT = combatantId("command-approach-end-turn-threat");

/** The commanded target's turn: it must approach, and has an end-of-turn save. */
function commandedApproachSession() {
  const session = spellBattle({
    preparedSpells: [spellRecord(commandUnitId)],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    extraTargetIds: [THREAT],
  });
  const act = spellAct({ session, spellId: commandUnitId, slotLevel: 1 });
  const fills = [
    spellTargetListFill(
      requireHole(act.initialHoles, "spellTargetList"),
      spellCasterId,
      commandUnitId,
      [spellTargetId],
    ),
    {
      kind: "compelledBehaviorOptionChoice" as const,
      holeId: requireHole(act.initialHoles, "compelledBehaviorOptionChoice")
        .holeId,
      value: "approach" as const,
    },
  ];
  const save = requireResultHole(
    resolveBattleSubject({ state: session.state, subject: act.subject, fills }),
    "savingThrowOutcome",
  );
  const cast = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      ...fills,
      savingThrowOutcomeFill(save, [
        { targetId: spellTargetId, succeeded: false, withoutRoll: true },
      ]),
    ],
  });
  if (cast.tag !== "resolved") throw new Error("Expected Command cast.");
  const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
  if (targetTurn.tag !== "resolved") throw new Error("Expected End Turn.");
  return battleRuntimeSessionForTest({
    state: battleStateWithSyntheticWeakeningEndTurnSave(
      targetTurn.state,
      spellCasterId,
      spellTargetId,
      act.subject.procedureRef,
    ),
    context: session.context,
  });
}

function commandedToApproach() {
  return commandedApproachSession().state;
}

/** The target approaches to within 5 feet, past the threat's reach. */
function approachPastTheThreat(state: ReturnType<typeof commandedToApproach>) {
  const approach = discoverBattleActCandidates(state)[0];
  if (
    approach?.subject.tag !== "runtimeCommand" ||
    approach.subject.command !== "executeCompelledApproach"
  ) {
    throw new Error("Expected Command Approach.");
  }
  const moved = resolveBattleSubject({
    state,
    subject: approach.subject,
    fills: [
      executeCompelledApproachMovementFill(
        requireHole(approach.initialHoles, "movement"),
        {
          distanceFeet: 10,
          movedWithinFiveFeetOfCaster: true,
          provokedOpportunityAttacks: [
            {
              reactorId: THREAT,
              distanceFeet: movementFeet(5),
              ...attackExecutionSelectionForSubjectForTest(
                characterAttackSubjectForTest(state, THREAT, "Unarmed Strike"),
              ),
            },
          ],
        },
      ),
    ],
  });
  if (moved.tag !== "needsHoles") throw new Error("Expected the window.");
  return { subject: approach.subject, moved };
}

function savesAtEndOfTurn(
  asked: BattleResolutionResult,
  subject: ReturnType<typeof approachPastTheThreat>["subject"],
): BattleResolutionResult {
  if (asked.tag !== "needsHoles") throw new Error("Expected the save.");
  return resolveBattleSubject({
    state: asked.state,
    subject,
    fills: [
      savingThrowOutcomeFill(requireResultHole(asked, "savingThrowOutcome"), [
        { targetId: spellTargetId, succeeded: true, withoutRoll: true },
      ]),
    ],
  });
}

/** The threat is next in the order once the target's turn ends. */
function expectApproachedAndTurnEnded(result: BattleResolutionResult): void {
  expect(result).toMatchObject({
    tag: "resolved",
    snapshot: { currentActorId: THREAT },
  });
  if (result.tag !== "resolved") throw new Error("Expected the turn to end.");
  expect(requireCombatant(result.state, spellTargetId)).toMatchObject({
    movementSpentFeet: movementFeet(10),
    activeEffects: [],
  });
}

describe("Command's Approach after an Opportunity Attack", () => {
  test.each(["decline", "take"] as const)(
    "public Approach keeps its movement owner at the save after %s",
    (response) => {
      const session = commandedApproachSession();
      const approach = discoverBattleActCandidates(session.state)[0];
      if (
        approach?.subject.tag !== "runtimeCommand" ||
        approach.subject.command !== "executeCompelledApproach"
      )
        throw new Error("Expected Approach.");
      const fill = executeCompelledApproachMovementFill(
        requireHole(approach.initialHoles, "movement"),
        {
          distanceFeet: 10,
          movedWithinFiveFeetOfCaster: true,
          provokedOpportunityAttacks: [
            {
              reactorId: THREAT,
              distanceFeet: movementFeet(5),
              ...attackExecutionSelectionForSubjectForTest(
                characterAttackSubjectForTest(
                  session.state,
                  THREAT,
                  "Unarmed Strike",
                ),
              ),
            },
          ],
        },
      );
      const opened = settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: approach.subject,
          fills: [fill],
        },
      });
      if (
        opened.tag !== "needsHoles" ||
        opened.resolution.envelope.frontier.kind !== "interruptDecision"
      )
        throw new Error("Expected OA.");
      const oaArchive = retainBattleRuntimeContinuation(
        opened.resolution.session,
        opened.transaction,
      );
      if (Result.isFailure(oaArchive)) throw new Error(oaArchive.failure);
      const oaOwner = oaArchive.success.pending;
      if (
        oaOwner === null ||
        oaOwner.checkpointOwnership.tag !== "interruptFrontier"
      )
        throw new Error("Expected nominal OA owner.");
      expect(oaArchive.success.checkpointLinks).toContainEqual({
        session: oaOwner.currentSession,
        frame: 0,
        identity: oaOwner.checkpointOwnership.checkpoint,
      });
      const restoredOa = restoreBattleRuntimeContinuation(
        structuredClone(oaArchive.success),
      );
      if (Result.isFailure(restoredOa)) throw new Error(restoredOa.failure);
      const window = battleFrontierInterruptDecisionForState(
        restoredOa.success.session.state,
      );
      if (window === null) throw new Error("Expected restored OA.");
      const choice = reactionChoiceWithSubject(window.choices);
      let asked = settleBattleRuntimeTransaction({
        ...restoredOa.success,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            opened.resolution.envelope.frontier.decisionHole,
            response === "decline"
              ? { kind: "decline", responderId: THREAT }
              : {
                  kind: "resolve",
                  responderId: THREAT,
                  choice: opportunityAttackProcedureSelectionForTest(choice),
                },
          ),
        },
      });
      if (response === "take") {
        if (
          asked.tag !== "needsHoles" ||
          asked.resolution.envelope.frontier.kind !== "holes"
        )
          throw new Error("Expected attack roll.");
        asked = settleBattleRuntimeTransaction({
          session: asked.resolution.session,
          transaction: asked.transaction,
          operation: {
            kind: "ordinarySubject",
            subject: choice.subject,
            fills: [
              attackRollFill(
                requireHole(
                  asked.resolution.envelope.frontier.holes,
                  "attackRoll",
                ),
                { total: 1, naturalD20: 1 },
              ),
            ],
          },
        });
      }
      if (
        asked.tag !== "needsHoles" ||
        asked.resolution.envelope.frontier.kind !== "holes"
      )
        throw new Error("Expected End Turn save.");
      expect(
        requireCombatant(asked.resolution.session.state, THREAT)
          .reactionAvailable,
      ).toBe(response === "decline");
      const save = requireHole(
        asked.resolution.envelope.frontier.holes,
        "savingThrowOutcome",
      );
      const retained = retainBattleRuntimeContinuation(
        asked.resolution.session,
        asked.transaction,
      );
      if (Result.isFailure(retained)) throw new Error(retained.failure);
      const owner = retained.success.pending;
      if (owner === null) throw new Error("Expected retained Approach owner.");
      expect(owner.subject).toEqual(approach.subject);
      expect(owner.fills).toEqual([fill]);
      expect(owner.checkpointOwnership).toEqual({ tag: "ordinaryFrontier" });
      const base = retained.success.sessions[owner.baseSession];
      if (base === undefined)
        throw new Error("Expected original call checkpoint.");
      expect(
        requireCombatant(base.state, spellTargetId).movementSpentFeet,
      ).toBe(0);
      const replay = asked.resolution.session.state.interruptStack.find(
        (entry) => entry.kind === "replayContinuation",
      );
      if (replay?.kind !== "replayContinuation")
        throw new Error("Expected the returned call's replay continuation.");
      expect(replay.continuation.subject).toEqual(owner.subject);
      expect(replay.continuation.fills).toEqual(owner.fills);
      const restoredSave = restoreBattleRuntimeContinuation(
        structuredClone(retained.success),
      );
      if (Result.isFailure(restoredSave)) throw new Error(restoredSave.failure);
      const anotherCall = settleBattleRuntimeTransaction({
        ...restoredSave.success,
        operation: {
          kind: "ordinarySubject",
          subject: {
            tag: "runtimeCommand",
            actorId: spellTargetId,
            command: "endTurn",
          },
          fills: [],
        },
      });
      expect(anotherCall.tag).toBe("invalid");
      if (anotherCall.tag !== "invalid")
        throw new Error("Expected the other call to be refused.");
      expect(anotherCall.transaction).toBe(restoredSave.success.transaction);
      expect(anotherCall.resolution.session.state).toEqual(
        restoredSave.success.session.state,
      );
      const replacement = executeCompelledApproachMovementFill(
        requireHole(approach.initialHoles, "movement"),
        {
          distanceFeet: 5,
          movedWithinFiveFeetOfCaster: true,
          provokedOpportunityAttacks: [],
        },
      );
      const anotherPrefix = settleBattleRuntimeTransaction({
        ...restoredSave.success,
        operation: {
          kind: "ordinarySubject",
          subject: approach.subject,
          fills: [replacement],
        },
      });
      expect(anotherPrefix.tag).toBe("invalid");
      if (anotherPrefix.tag !== "invalid")
        throw new Error("Expected the replacement route to be refused.");
      expect(anotherPrefix.transaction).toBe(restoredSave.success.transaction);
      expect(anotherPrefix.resolution.session.state).toEqual(
        restoredSave.success.session.state,
      );
      const bad = settleBattleRuntimeTransaction({
        ...restoredSave.success,
        operation: {
          kind: "ordinarySubject",
          subject: approach.subject,
          fills: [
            savingThrowOutcomeFill(save, [
              { targetId: THREAT, succeeded: true, withoutRoll: true },
            ]),
          ],
        },
      });
      expect(bad.tag).toBe("invalid");
      if (bad.tag !== "invalid") throw new Error("Expected refusal.");
      expect(bad.transaction).toBe(restoredSave.success.transaction);
      const done = settleBattleRuntimeTransaction({
        session: bad.resolution.session,
        transaction: bad.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: approach.subject,
          fills: [
            savingThrowOutcomeFill(save, [
              { targetId: spellTargetId, succeeded: true, withoutRoll: true },
            ]),
          ],
        },
      });
      if (done.tag !== "settled")
        throw new Error("Expected corrected End Turn.");
      expect(snapshotBattle(done.resolution.session.state).currentActorId).toBe(
        THREAT,
      );
      expect(
        requireCombatant(done.resolution.session.state, spellTargetId),
      ).toMatchObject({
        movementSpentFeet: movementFeet(10),
        activeEffects: [],
      });
      expect(
        requireCombatant(done.resolution.session.state, THREAT)
          .reactionAvailable,
      ).toBe(true);
    },
  );

  test("declined, the End Turn save is taken and the turn ends", () => {
    const { subject, moved } = approachPastTheThreat(commandedToApproach());
    const declined = resolveBattleInterrupt({
      state: moved.state,
      fill: interruptDecisionFill(
        requireResultHole(moved, "interruptDecision"),
        { kind: "decline", responderId: THREAT },
      ),
    });
    expectApproachedAndTurnEnded(savesAtEndOfTurn(declined, subject));
  });

  test("taken and missed, the End Turn save is taken and the turn ends", () => {
    const { subject, moved } = approachPastTheThreat(commandedToApproach());
    const window = battleFrontierInterruptDecisionForState(moved.state);
    if (window === null) throw new Error("Expected the window.");
    const choice = reactionChoiceWithSubject(window.choices);
    const attack = resolveBattleInterrupt({
      state: moved.state,
      fill: interruptDecisionFill(
        requireResultHole(moved, "interruptDecision"),
        {
          kind: "resolve",
          responderId: THREAT,
          choice: opportunityAttackProcedureSelectionForTest(choice),
        },
      ),
    });
    if (attack.tag !== "needsHoles") throw new Error("Expected the roll.");
    const missed = resolveBattleSubject({
      state: attack.state,
      subject: choice.subject,
      fills: [
        attackRollFill(requireResultHole(attack, "attackRoll"), {
          total: 1,
          naturalD20: 1,
        }),
      ],
    });
    if (missed.tag !== "needsHoles") throw new Error("Expected the save.");
    expect(requireCombatant(missed.state, THREAT).reactionAvailable).toBe(
      false,
    );
    expectApproachedAndTurnEnded(savesAtEndOfTurn(missed, subject));
  });
});
