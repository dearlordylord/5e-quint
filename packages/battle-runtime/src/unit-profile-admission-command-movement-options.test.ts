// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-command-approach-route spell.invocation-command-flee-route
import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import { expectRouteReadsReactorSenses } from "./opportunity-attack-sight.test-support.ts";
import { describe, expect, test } from "vitest";
import { Result, Schema } from "effect";
import {
  attackRollFill,
  attackExecutionSelectionForSubjectForTest,
  characterAttackSubjectForTest,
  opportunityAttackProcedureSelectionForTest,
  reactionChoiceWithSubject,
  battleFrontierInterruptDecisionForState,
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
  executeCompelledFleeMovementFill,
  savingThrowOutcomeFill,
  spellAct,
  spellTargetListFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  combatantId,
  difficultyClass,
  discoverBattleActCandidates,
  endTurn,
  movementFeet,
  resolveBattleSubject,
  snapshotBattle,
} from "./unit-profile-admission.test-support.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import {
  battleCheckpointFrontierEnvelope,
  resolveBattleRuntimeSubject,
} from "./battle-session-execution.ts";
import { BattleCheckpointFrontierEnvelopeSchema } from "./index.ts";
import type {
  BattleFill,
  BattleState,
} from "./unit-profile-admission.test-support.ts";

const executeCompelledApproachThreatId = combatantId(
  "synthetic-command-approach-opportunity-threat",
);

describe("QMBT14 deterministic Command movement option admission", () => {
  test("command Approach consumes supplied route movement and continues when not within five feet", () => {
    const spell = spellRecord(commandUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
      extraTargetIds: [executeCompelledApproachThreatId],
    });
    const act = spellAct({
      session,
      spellId: commandUnitId,
      slotLevel: 1,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const commandOption = requireHole(
      act.initialHoles,
      "compelledBehaviorOptionChoice",
    );
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      commandUnitId,
      [spellTargetId],
    );
    const optionFill: Extract<
      BattleFill,
      { readonly kind: "compelledBehaviorOptionChoice" }
    > = {
      kind: "compelledBehaviorOptionChoice",
      holeId: commandOption.holeId,
      value: "approach",
    };
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, optionFill],
      }),
      "savingThrowOutcome",
    );
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        optionFill,
        savingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Command Approach cast to resolve.");
    }
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const approachAct = discoverBattleActCandidates(targetTurn.state)[0];
    expect(approachAct).toEqual(
      expect.objectContaining({
        subject: expect.objectContaining({
          tag: "runtimeCommand",
          actorId: spellTargetId,
          command: "executeCompelledApproach",
        }),
        initialHoles: [expect.objectContaining({ kind: "movement" })],
      }),
    );
    if (
      approachAct === undefined ||
      approachAct.subject.tag !== "runtimeCommand" ||
      approachAct.subject.command !== "executeCompelledApproach"
    ) {
      throw new Error("Expected Command Approach act.");
    }
    const movement = requireHole(approachAct.initialHoles, "movement");
    const opportunityAttack = settleBattleRuntimeTransaction({
      session: battleRuntimeSessionWithState(session, targetTurn.state),
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: approachAct.subject,
        fills: [
          executeCompelledApproachMovementFill(movement, {
            distanceFeet: 10,
            movedWithinFiveFeetOfCaster: false,
            provokedOpportunityAttacks: [
              {
                reactorId: executeCompelledApproachThreatId,
                distanceFeet: movementFeet(5),
                ...attackExecutionSelectionForSubjectForTest(
                  characterAttackSubjectForTest(
                    targetTurn.state,
                    executeCompelledApproachThreatId,
                    "Unarmed Strike",
                  ),
                ),
              },
            ],
          }),
        ],
      },
    });
    if (
      opportunityAttack.tag !== "needsHoles" ||
      opportunityAttack.resolution.envelope.frontier.kind !==
        "interruptDecision"
    )
      throw new Error("Expected owned OA.");
    const opportunityAttackDecision =
      opportunityAttack.resolution.envelope.frontier.decisionHole;
    expect(opportunityAttackDecision).toMatchObject({
      trigger: "opportunityAttack",
    });
    if (opportunityAttack.tag !== "needsHoles") {
      throw new Error("Expected Command Approach opportunity interrupt.");
    }
    const approached = settleBattleRuntimeTransaction({
      session: opportunityAttack.resolution.session,
      transaction: opportunityAttack.transaction,
      operation: {
        kind: "interruptDecision",
        fill: interruptDecisionFill(opportunityAttackDecision, {
          kind: "decline",
          responderId: executeCompelledApproachThreatId,
        }),
      },
    });
    expect(approached).toMatchObject({
      tag: "settled",
      resolution: {
        envelope: { checkpoint: { currentActorId: spellTargetId } },
      },
    });
    if (approached.tag !== "settled") {
      throw new Error("Expected Command Approach to resolve.");
    }
    expect(
      requireCombatant(approached.resolution.session.state, spellTargetId),
    ).toMatchObject({
      movementSpentFeet: movementFeet(10),
      activeEffects: [],
    });
    expect(
      requireCombatant(approached.resolution.session.state, spellTargetId),
    ).not.toHaveProperty("executeCompelledApproach");
  });
  test("command Approach rejects a delegated End Turn save after its exact occurrence ends", () => {
    const spell = spellRecord(commandUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: commandUnitId,
      slotLevel: 1,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const commandOption = requireHole(
      act.initialHoles,
      "compelledBehaviorOptionChoice",
    );
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      commandUnitId,
      [spellTargetId],
    );
    const optionFill: Extract<
      BattleFill,
      { readonly kind: "compelledBehaviorOptionChoice" }
    > = {
      kind: "compelledBehaviorOptionChoice",
      holeId: commandOption.holeId,
      value: "approach",
    };
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, optionFill],
      }),
      "savingThrowOutcome",
    );
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        optionFill,
        savingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Command Approach cast to resolve.");
    }
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const committedState = battleStateWithSyntheticWeakeningEndTurnSave(
      targetTurn.state,
      spellCasterId,
      spellTargetId,
      act.subject.procedureRef,
    );
    const approachAct = discoverBattleActCandidates(committedState)[0];
    if (
      approachAct === undefined ||
      approachAct.subject.tag !== "runtimeCommand" ||
      approachAct.subject.command !== "executeCompelledApproach"
    ) {
      throw new Error("Expected Command Approach act.");
    }
    const approachEffectRef = approachAct.subject.effectRef;
    const movement = requireHole(approachAct.initialHoles, "movement");
    const movementFill = executeCompelledApproachMovementFill(movement, {
      distanceFeet: 10,
      movedWithinFiveFeetOfCaster: true,
      provokedOpportunityAttacks: [],
    });
    const awaitingEndTurnSave = resolveBattleSubject({
      state: committedState,
      subject: approachAct.subject,
      fills: [movementFill],
    });
    expect(awaitingEndTurnSave).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        replaySubject: approachAct.subject,
        holes: [expect.objectContaining({ kind: "savingThrowOutcome" })],
      },
    });
    if (awaitingEndTurnSave.tag !== "needsHoles") {
      throw new Error("Expected Command Approach End Turn save frontier.");
    }
    expect(awaitingEndTurnSave.frontier).toMatchObject({
      kind: "holes",
      replaySubject: approachAct.subject,
      pendingProcedure: {
        kind: "turnBoundary",
        endingActorId: spellTargetId,
        sourceTurn: { actorId: spellCasterId },
        request: { kind: "outgoingEndTurn" },
      },
    });
    const publicAwaitingEndTurnSave = resolveBattleRuntimeSubject({
      session: battleRuntimeSessionWithState(session, committedState),
      subject: approachAct.subject,
      fills: [movementFill],
    });
    expect(publicAwaitingEndTurnSave.tag).toBe("needsHoles");
    if (publicAwaitingEndTurnSave.tag !== "needsHoles") return;
    const publicEnvelopeRoundTrip = Schema.decodeUnknownSync(
      BattleCheckpointFrontierEnvelopeSchema,
    )(
      Schema.encodeSync(BattleCheckpointFrontierEnvelopeSchema)(
        publicAwaitingEndTurnSave.envelope,
      ),
    );
    expect(publicEnvelopeRoundTrip).toEqual(publicAwaitingEndTurnSave.envelope);
    const encodedPublicEnvelope = Schema.encodeSync(
      BattleCheckpointFrontierEnvelopeSchema,
    )(publicAwaitingEndTurnSave.envelope);
    if (encodedPublicEnvelope.frontier.kind !== "holes") {
      throw new Error("Expected an encoded ordinary holes frontier.");
    }
    const rejectedSubjectResolutionEnvelope = {
      ...encodedPublicEnvelope,
      frontier: {
        ...encodedPublicEnvelope.frontier,
        pendingProcedure: { kind: "subjectResolution" as const },
      },
    };
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)(
          rejectedSubjectResolutionEnvelope,
        ),
      ),
    ).toBe(true);
    const actsEnvelope = battleCheckpointFrontierEnvelope(committedState);
    const encodedActsEnvelope = Schema.encodeSync(
      BattleCheckpointFrontierEnvelopeSchema,
    )(actsEnvelope);
    if (encodedActsEnvelope.frontier.kind !== "acts") {
      throw new Error("Expected an encoded Acts frontier.");
    }
    expect(
      Schema.decodeUnknownSync(BattleCheckpointFrontierEnvelopeSchema)(
        encodedActsEnvelope,
      ),
    ).toEqual(actsEnvelope);
    const endTurnSaveHole = encodedPublicEnvelope.frontier.holes[0];
    if (endTurnSaveHole === undefined) {
      throw new Error("Expected an encoded End Turn save hole.");
    }
    const compelledApproachActs = encodedActsEnvelope.frontier.acts.filter(
      (act) =>
        act.subject.tag === "runtimeCommand" &&
        act.subject.command === "executeCompelledApproach",
    );
    expect(compelledApproachActs).toHaveLength(1);
    const rejectedActsEnvelope = {
      ...encodedActsEnvelope,
      frontier: {
        ...encodedActsEnvelope.frontier,
        acts: encodedActsEnvelope.frontier.acts.map((act) =>
          act.subject.tag === "runtimeCommand" &&
          act.subject.command === "executeCompelledApproach"
            ? { ...act, initialHoles: [endTurnSaveHole] }
            : act,
        ),
      },
    };
    expect(
      Result.isFailure(
        Schema.decodeUnknownResult(BattleCheckpointFrontierEnvelopeSchema)(
          rejectedActsEnvelope,
        ),
      ),
    ).toBe(true);
    expect(awaitingEndTurnSave.snapshot).toEqual(
      snapshotBattle(awaitingEndTurnSave.state),
    );
    expect(snapshotBattle(awaitingEndTurnSave.state)).not.toHaveProperty(
      "acts",
    );
    const endTurnSave = requireResultHole(
      awaitingEndTurnSave,
      "savingThrowOutcome",
    );
    const approached = resolveBattleSubject({
      state: awaitingEndTurnSave.state,
      subject: approachAct.subject,
      fills: [
        movementFill,
        savingThrowOutcomeFill(endTurnSave, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(approached).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message:
        "compelled approach behavior is no longer pending for this actor.",
    });
    expect(
      approached.snapshot.combatants
        .find(({ combatantId }) => combatantId === spellTargetId)
        ?.activeEffectOccurrences.some(
          ({ effectRef }) => effectRef === approachEffectRef,
        ),
    ).toBe(false);
  });
  test("command Approach clears the pending effect without a Movement fill when no movement is available", () => {
    const spell = spellRecord(commandUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: commandUnitId,
      slotLevel: 1,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const commandOption = requireHole(
      act.initialHoles,
      "compelledBehaviorOptionChoice",
    );
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      commandUnitId,
      [spellTargetId],
    );
    const optionFill: Extract<
      BattleFill,
      { readonly kind: "compelledBehaviorOptionChoice" }
    > = {
      kind: "compelledBehaviorOptionChoice",
      holeId: commandOption.holeId,
      value: "approach",
    };
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, optionFill],
      }),
      "savingThrowOutcome",
    );
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        optionFill,
        savingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Command Approach cast to resolve.");
    }
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const grappledTargetTurn: BattleState = {
      ...targetTurn.state,
      grapples: [
        {
          grapplerId: spellCasterId,
          targetId: spellTargetId,
          escapeDc: difficultyClass(12),
          reachFeet: movementFeet(5),
          hand: "left",
        },
      ],
    };
    const approachAct = discoverBattleActCandidates(grappledTargetTurn)[0];
    expect(approachAct).toEqual(
      expect.objectContaining({
        subject: expect.objectContaining({
          tag: "runtimeCommand",
          actorId: spellTargetId,
          command: "executeCompelledApproach",
        }),
        initialHoles: [],
      }),
    );
    if (
      approachAct === undefined ||
      approachAct.subject.tag !== "runtimeCommand" ||
      approachAct.subject.command !== "executeCompelledApproach"
    ) {
      throw new Error("Expected no-movement Command Approach act.");
    }
    const approached = resolveBattleSubject({
      state: grappledTargetTurn,
      subject: approachAct.subject,
      fills: [],
    });
    expect(approached).toMatchObject({
      tag: "resolved",
      snapshot: { currentActorId: spellTargetId },
    });
    if (approached.tag !== "resolved") {
      throw new Error("Expected no-movement Command Approach to resolve.");
    }
    expect(requireCombatant(approached.state, spellTargetId)).toMatchObject({
      movementSpentFeet: movementFeet(0),
      activeEffects: [],
    });
    expect(
      discoverBattleActCandidates(approached.state).some(
        (candidate) =>
          candidate.subject.actorId === spellTargetId &&
          candidate.subject.tag === "runtimeCommand" &&
          candidate.subject.command === "endTurn",
      ),
    ).toBe(true);
  });
  test("command Flee consumes supplied full movement budget and ends the target turn", () => {
    const spell = spellRecord(commandUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: commandUnitId,
      slotLevel: 1,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const commandOption = requireHole(
      act.initialHoles,
      "compelledBehaviorOptionChoice",
    );
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      commandUnitId,
      [spellTargetId],
    );
    const optionFill: Extract<
      BattleFill,
      { readonly kind: "compelledBehaviorOptionChoice" }
    > = {
      kind: "compelledBehaviorOptionChoice",
      holeId: commandOption.holeId,
      value: "flee",
    };
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, optionFill],
      }),
      "savingThrowOutcome",
    );
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        optionFill,
        savingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Command Flee cast to resolve.");
    }
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const fleeAct = discoverBattleActCandidates(targetTurn.state)[0];
    expect(fleeAct).toEqual(
      expect.objectContaining({
        subject: expect.objectContaining({
          tag: "runtimeCommand",
          actorId: spellTargetId,
          command: "executeCompelledFlee",
        }),
        initialHoles: [expect.objectContaining({ kind: "movement" })],
      }),
    );
    if (
      fleeAct === undefined ||
      fleeAct.subject.tag !== "runtimeCommand" ||
      fleeAct.subject.command !== "executeCompelledFlee"
    ) {
      throw new Error("Expected Command Flee act.");
    }
    const movement = requireHole(fleeAct.initialHoles, "movement");
    const fled = resolveBattleSubject({
      state: targetTurn.state,
      subject: fleeAct.subject,
      fills: [
        executeCompelledFleeMovementFill(movement, {
          distanceFeet: 30,
          provokedOpportunityAttacks: [],
        }),
      ],
    });
    expect(fled).toMatchObject({
      tag: "resolved",
      snapshot: { currentActorId: spellCasterId },
    });
    if (fled.tag !== "resolved") {
      throw new Error("Expected Command Flee to resolve.");
    }
    expect(requireCombatant(fled.state, spellTargetId)).toMatchObject({
      movementSpentFeet: movementFeet(30),
      activeEffects: [],
    });
  });
  test("command Flee rejects partial movement when movement is available", () => {
    const spell = spellRecord(commandUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: commandUnitId,
      slotLevel: 1,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const commandOption = requireHole(
      act.initialHoles,
      "compelledBehaviorOptionChoice",
    );
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      commandUnitId,
      [spellTargetId],
    );
    const optionFill: Extract<
      BattleFill,
      { readonly kind: "compelledBehaviorOptionChoice" }
    > = {
      kind: "compelledBehaviorOptionChoice",
      holeId: commandOption.holeId,
      value: "flee",
    };
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, optionFill],
      }),
      "savingThrowOutcome",
    );
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        optionFill,
        savingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Command Flee cast to resolve.");
    }
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const fleeAct = discoverBattleActCandidates(targetTurn.state)[0];
    if (
      fleeAct === undefined ||
      fleeAct.subject.tag !== "runtimeCommand" ||
      fleeAct.subject.command !== "executeCompelledFlee"
    ) {
      throw new Error("Expected Command Flee act.");
    }
    const movement = requireHole(fleeAct.initialHoles, "movement");
    expect(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: fleeAct.subject,
        fills: [
          executeCompelledFleeMovementFill(movement, {
            distanceFeet: 10,
            provokedOpportunityAttacks: [],
          }),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
    });
  });
  test("command Flee clears the pending effect and ends turn when no movement is available", () => {
    const spell = spellRecord(commandUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: commandUnitId,
      slotLevel: 1,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const commandOption = requireHole(
      act.initialHoles,
      "compelledBehaviorOptionChoice",
    );
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      commandUnitId,
      [spellTargetId],
    );
    const optionFill: Extract<
      BattleFill,
      { readonly kind: "compelledBehaviorOptionChoice" }
    > = {
      kind: "compelledBehaviorOptionChoice",
      holeId: commandOption.holeId,
      value: "flee",
    };
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, optionFill],
      }),
      "savingThrowOutcome",
    );
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        optionFill,
        savingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Command Flee cast to resolve.");
    }
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const grappledTargetTurn: BattleState = {
      ...targetTurn.state,
      grapples: [
        {
          grapplerId: spellCasterId,
          targetId: spellTargetId,
          escapeDc: difficultyClass(12),
          reachFeet: movementFeet(5),
          hand: "left",
        },
      ],
    };
    const fleeAct = discoverBattleActCandidates(grappledTargetTurn)[0];
    expect(fleeAct).toEqual(
      expect.objectContaining({
        subject: expect.objectContaining({
          tag: "runtimeCommand",
          actorId: spellTargetId,
          command: "executeCompelledFlee",
        }),
        initialHoles: [],
      }),
    );
    if (
      fleeAct === undefined ||
      fleeAct.subject.tag !== "runtimeCommand" ||
      fleeAct.subject.command !== "executeCompelledFlee"
    ) {
      throw new Error("Expected no-movement Command Flee act.");
    }
    const fled = resolveBattleSubject({
      state: grappledTargetTurn,
      subject: fleeAct.subject,
      fills: [],
    });
    expect(fled).toMatchObject({
      tag: "resolved",
      snapshot: { currentActorId: spellCasterId },
    });
    if (fled.tag !== "resolved") {
      throw new Error("Expected no-movement Command Flee to resolve.");
    }
    expect(requireCombatant(fled.state, spellTargetId)).toMatchObject({
      movementSpentFeet: movementFeet(0),
      activeEffects: [],
    });
  });
  test("command Flee Opportunity Attack eligibility comes from actual movement", () => {
    const spell = spellRecord(commandUnitId);
    const session = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    });
    const act = spellAct({
      session,
      spellId: commandUnitId,
      slotLevel: 1,
    });
    const targetHole = requireHole(act.initialHoles, "spellTargetList");
    const commandOption = requireHole(
      act.initialHoles,
      "compelledBehaviorOptionChoice",
    );
    const targetFill = spellTargetListFill(
      targetHole,
      spellCasterId,
      commandUnitId,
      [spellTargetId],
    );
    const optionFill: Extract<
      BattleFill,
      { readonly kind: "compelledBehaviorOptionChoice" }
    > = {
      kind: "compelledBehaviorOptionChoice",
      holeId: commandOption.holeId,
      value: "flee",
    };
    const savingThrow = requireResultHole(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [targetFill, optionFill],
      }),
      "savingThrowOutcome",
    );
    const cast = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        targetFill,
        optionFill,
        savingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (cast.tag !== "resolved") {
      throw new Error("Expected Command Flee cast to resolve.");
    }
    const targetTurn = endTurn({ state: cast.state, actorId: spellCasterId });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected caster End Turn to resolve.");
    }
    const committedState = battleStateWithSyntheticWeakeningEndTurnSave(
      targetTurn.state,
      spellCasterId,
      spellTargetId,
      act.subject.procedureRef,
    );
    const fleeAct = discoverBattleActCandidates(committedState)[0];
    if (
      fleeAct === undefined ||
      fleeAct.subject.tag !== "runtimeCommand" ||
      fleeAct.subject.command !== "executeCompelledFlee"
    ) {
      throw new Error("Expected Command Flee act.");
    }
    const movement = requireHole(fleeAct.initialHoles, "movement");
    const movementFill = executeCompelledFleeMovementFill(movement, {
      distanceFeet: 30,
      provokedOpportunityAttacks: [
        {
          reactorId: spellCasterId,
          distanceFeet: movementFeet(5),
          ...attackExecutionSelectionForSubjectForTest(
            characterAttackSubjectForTest(
              committedState,
              spellCasterId,
              "Unarmed Strike",
            ),
          ),
        },
      ],
    });
    const fled = settleBattleRuntimeTransaction({
      session: battleRuntimeSessionWithState(session, committedState),
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: fleeAct.subject,
        fills: [movementFill],
      },
    });
    if (
      fled.tag !== "needsHoles" ||
      fled.resolution.envelope.frontier.kind !== "interruptDecision"
    )
      throw new Error("Expected owned Flee OA.");
    const reaction = fled.resolution.envelope.frontier.decisionHole;
    expect(reaction.trigger).toBe("opportunityAttack");
    expectRouteReadsReactorSenses(
      committedState,
      { reactorId: spellCasterId, moverId: spellTargetId },
      (resolve) => resolve.subject(fleeAct.subject, [movementFill]),
      (resolve) => resolve.subject(fleeAct.subject, []),
    );
    const window = battleFrontierInterruptDecisionForState(
      fled.resolution.session.state,
    );
    if (window === null) throw new Error("Expected OA choices.");
    const choice = reactionChoiceWithSubject(window.choices);
    for (const response of ["decline", "take"] as const) {
      let returned = settleBattleRuntimeTransaction({
        session: fled.resolution.session,
        transaction: fled.transaction,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            reaction,
            response === "decline"
              ? { kind: "decline", responderId: spellCasterId }
              : {
                  kind: "resolve",
                  responderId: spellCasterId,
                  choice: opportunityAttackProcedureSelectionForTest(choice),
                },
          ),
        },
      });
      if (response === "take") {
        if (
          returned.tag !== "needsHoles" ||
          returned.resolution.envelope.frontier.kind !== "holes"
        )
          throw new Error("Expected OA roll.");
        returned = settleBattleRuntimeTransaction({
          session: returned.resolution.session,
          transaction: returned.transaction,
          operation: {
            kind: "ordinarySubject",
            subject: choice.subject,
            fills: [
              attackRollFill(
                requireHole(
                  returned.resolution.envelope.frontier.holes,
                  "attackRoll",
                ),
                { total: 1, naturalD20: 1 },
              ),
            ],
          },
        });
      }
      if (
        returned.tag !== "needsHoles" ||
        returned.resolution.envelope.frontier.kind !== "holes"
      )
        throw new Error("Expected Flee End Turn save.");
      expect(returned.resolution.envelope.frontier.replaySubject).toEqual(
        fleeAct.subject,
      );
      const state = returned.resolution.session.state;
      expect(returned.resolution.envelope.checkpoint).toEqual(
        snapshotBattle(state),
      );
      expect(snapshotBattle(state)).not.toHaveProperty("acts");
      expect(state.interruptStack).toEqual([
        {
          kind: "replayContinuation",
          continuation: {
            kind: "replay",
            subject: fleeAct.subject,
            fills: [movementFill],
          },
          handledInterruptOccurrence: { trigger: "opportunityAttack" },
        },
      ]);
      expect(requireCombatant(state, spellTargetId).movementSpentFeet).toBe(
        movementFeet(0),
      );
      expect(
        requireCombatant(state, spellTargetId).activeEffects.some(
          (effect) => effect.kind === "compelledNextTurnBehavior",
        ),
      ).toBe(true);
      expect(requireCombatant(state, spellCasterId).reactionAvailable).toBe(
        response === "decline",
      );
      const save = requireHole(
        returned.resolution.envelope.frontier.holes,
        "savingThrowOutcome",
      );
      const archived = retainBattleRuntimeContinuation(
        returned.resolution.session,
        returned.transaction,
      );
      if (Result.isFailure(archived)) throw new Error(archived.failure);
      const restored = restoreBattleRuntimeContinuation(
        structuredClone(archived.success),
      );
      if (Result.isFailure(restored)) throw new Error(restored.failure);
      const answer = savingThrowOutcomeFill(save, [
        { targetId: spellTargetId, succeeded: true, withoutRoll: true },
      ]);
      const refused = settleBattleRuntimeTransaction({
        ...restored.success,
        operation: {
          kind: "ordinarySubject",
          subject: fleeAct.subject,
          fills: [answer, answer],
        },
      });
      expect(refused.tag).toBe("invalid");
      if (refused.tag !== "invalid")
        throw new Error("Expected duplicate save refusal.");
      expect(refused.resolution.reason).toBe("invalidFill");
      expect(refused.transaction).toBe(restored.success.transaction);
      expect(refused.resolution.session.state).toEqual(
        restored.success.session.state,
      );
      const done = settleBattleRuntimeTransaction({
        session: refused.resolution.session,
        transaction: refused.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: fleeAct.subject,
          fills: [answer],
        },
      });
      expect(done.tag).toBe("settled");
      if (done.tag !== "settled")
        throw new Error("Expected corrected Flee to finish.");
      expect(snapshotBattle(done.resolution.session.state).currentActorId).toBe(
        spellCasterId,
      );
      expect(
        requireCombatant(done.resolution.session.state, spellTargetId),
      ).toMatchObject({
        movementSpentFeet: movementFeet(30),
        activeEffects: [],
      });
    }
  });
});
