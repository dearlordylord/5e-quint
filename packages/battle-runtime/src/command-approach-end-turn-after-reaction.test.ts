// SRD 5.2.1 spells.md:1062, Command's Approach: "The target moves toward you by
// the shortest and most direct route, ending its turn if it moves within 5 feet
// of you." An Opportunity Attack on the way interrupts the move, and the End
// Turn after it still takes the target's end-of-turn save.
import { describe, expect, test } from "vitest";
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
} from "./unit-profile-admission.test-support.ts";
import type { BattleResolutionResult } from "./index.ts";

const THREAT = combatantId("command-approach-end-turn-threat");

/** The commanded target's turn: it must approach, and has an end-of-turn save. */
function commandedToApproach() {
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
  return battleStateWithSyntheticWeakeningEndTurnSave(
    targetTurn.state,
    spellCasterId,
    spellTargetId,
    act.subject.procedureRef,
  );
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
