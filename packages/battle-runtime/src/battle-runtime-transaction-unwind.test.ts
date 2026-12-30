// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.HEROIC_INSPIRATION_WEAPON_DAMAGE_DIE
// KERNEL-COVERAGE: parity-witness BATTLE.REACTION.OFFER_DECLINE_RESUME BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY

import { Option, Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
} from "@dnd/shared/game-facts";
import { classLevel, DieRollResult, Hp, Index } from "@dnd/shared/types";
import {
  armorClass,
  defaultArmorClassState,
  defaultUnarmoredArmorClassBase,
} from "@dnd/shared-algebras/armor-class-algebra";

import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  admitBattleRuntimeTransactionOperation,
  battlePendingActionCancellationForSession,
  battlePendingTransactionEnvelopeForSession,
  battlePendingTransactionView,
  battlePendingTransactionViewForSession,
  battlePendingTransactionReplaySessionForSession,
  battlePendingTransactionReplayContextCompatibility,
  settleCreatureFallsRuntimeTransaction,
  settleBattleRuntimeTransaction,
  type BattlePendingTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import {
  battleMechanicalFrontier,
  type BattleMechanicalFrontier,
} from "./battle-mechanical-frontier.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import {
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  battleId,
  battleRuntimeContextForStateForTest,
  characterSeed,
  characterBattleFeatureInitForTest,
  concentrationSavingThrowFill,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  damageRollFillWithGroups,
  endTurn,
  findAct,
  fighterAttackSubject,
  fighterId,
  goblinAttackSubject,
  goblinId,
  holeId,
  interruptDecisionFill,
  movementFill,
  movementFeet,
  readyDeclarationFillForTest,
  requireResolved,
  resolveBattleSubject,
  fighterTurnWithReadiedAcidAndSecondReadiedRay,
  goblinAttacksReactionModifierCharacter,
  goblinScimitarHitReactionSetup,
  reactionModifierChoice,
  reactionModifierUnitRef,
  rolledDiceGroup,
  savingThrowOutcomeFill,
  secondWizardId,
  secondSkeletonId,
  skeletonCreatureInit,
  skeletonId,
  startBattleSessionRight,
  startBattleRight,
  statBlockAttackSubjectForTest,
  statBlockCreatureInit,
  targetFill,
  attackExecutionSelectionForSubjectForTest,
  wizardId,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
  type BattleFill,
  type BattleHole,
  type BattleState,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { CombatantId } from "./identity.ts";

type NeedsHolesTransactionResult = Extract<
  BattleRuntimeTransactionResult,
  { readonly tag: "needsHoles" }
>;

function requireNeedsHoles(
  result: BattleRuntimeTransactionResult,
  context: string,
): NeedsHolesTransactionResult {
  if (result.tag !== "needsHoles") {
    throw new Error(
      `Expected ${context} to need holes, got ${result.tag}${
        result.tag === "invalid" ? `: ${result.resolution.message}` : ""
      }.`,
    );
  }
  return result;
}

type InterruptFrontier = Extract<
  BattleMechanicalFrontier,
  { readonly kind: "interruptDecision" }
>;

function savedFrontier(
  result: NeedsHolesTransactionResult,
): NeedsHolesTransactionResult {
  const retained = retainBattleRuntimeContinuation(
    result.resolution.session,
    result.transaction,
  );
  if (Result.isFailure(retained)) throw new Error(retained.failure);
  const restored = restoreBattleRuntimeContinuation(
    structuredClone(retained.success),
  );
  if (Result.isFailure(restored)) throw new Error(restored.failure);
  const { session, transaction } = restored.success;
  if (transaction === null)
    throw new Error("Expected saved pending transaction.");
  const envelope = battlePendingTransactionEnvelopeForSession(
    transaction,
    session,
  );
  const view = battlePendingTransactionViewForSession(transaction, session);
  if (envelope.tag !== "valid" || view.tag !== "valid")
    throw new Error("Expected restored owned frontier.");
  expect(envelope.envelope).toEqual(result.resolution.envelope);
  expect(session.state).toEqual(result.resolution.session.state);
  const restoredFrontier = envelope.envelope.frontier;
  if (restoredFrontier.kind === "acts")
    throw new Error("Expected restored pending input frontier.");
  const mechanicalFrontier = battleMechanicalFrontier({
    result: restoredFrontier,
    acceptedFills: view.view.fills,
  });
  if (Result.isFailure(mechanicalFrontier))
    throw new Error(mechanicalFrontier.failure.tag);
  return {
    tag: "needsHoles",
    transaction,
    frontier: mechanicalFrontier.success,
    resolution: {
      tag: "needsHoles",
      session,
      envelope: { ...envelope.envelope, frontier: restoredFrontier },
    },
  };
}

function requireInterruptFrontier(
  frontier: BattleMechanicalFrontier,
  context: string,
): InterruptFrontier {
  if (frontier.kind !== "interruptDecision") {
    throw new Error(`Expected ${context} to expose an interrupt frontier.`);
  }
  return frontier;
}

function requireHole<Kind extends BattleHole["kind"]>(
  result: NeedsHolesTransactionResult,
  kind: Kind,
): Extract<BattleHole, { readonly kind: Kind }> {
  const frontier = result.resolution.envelope.frontier;
  const holes: readonly BattleHole[] =
    frontier.kind === "interruptDecision"
      ? [frontier.decisionHole]
      : frontier.holes;
  const hole = holes.find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: Kind }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) {
    throw new Error(`Expected ${kind} hole in transaction result.`);
  }
  return hole;
}

function transactionSubject(
  result: NeedsHolesTransactionResult,
): BattleSubject {
  const view = battlePendingTransactionView(result.transaction);
  if (Option.isNone(view)) {
    throw new Error("Expected an owned pending transaction.");
  }
  return view.value.subject;
}

function moveSubjectFor(
  session: BattleRuntimeSession,
  actorId: CombatantId,
): Extract<
  BattleSubject,
  { readonly tag: "runtimeCommand"; readonly command: "move" }
> {
  const act = findAct(session, {
    tag: "runtimeCommand",
    actorId,
    command: "move",
  });
  if (act.subject.tag !== "runtimeCommand" || act.subject.command !== "move") {
    throw new Error("Expected a discovered Move subject.");
  }
  return act.subject;
}

function movementWithOpportunityAttack(
  hole: Extract<BattleHole, { readonly kind: "movement" }>,
  reactorId: CombatantId,
  attackSubject: Extract<
    BattleSubject,
    { readonly tag: "action"; readonly action: "attack" }
  >,
) {
  return movementFill(hole, {
    distanceFeet: 5,
    provokedOpportunityAttacks: [
      {
        reactorId,
        distanceFeet: movementFeet(5),
        ...attackExecutionSelectionForSubjectForTest(attackSubject),
      },
    ],
  });
}

function movementWithoutOpportunityAttacks(
  hole: Extract<BattleHole, { readonly kind: "movement" }>,
) {
  return movementFill(hole, {
    distanceFeet: 5,
    provokedOpportunityAttacks: [],
  });
}

function settledByDeclining(
  result: NeedsHolesTransactionResult,
  responderId: CombatantId,
): BattleRuntimeTransactionResult {
  const hole = requireHole(result, "interruptDecision");
  return settleBattleRuntimeTransaction({
    session: result.resolution.session,
    transaction: result.transaction,
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(hole, {
        kind: "decline",
        responderId,
      }),
    },
  });
}

function readySession(
  responseKind: "movement" | "dodge",
  battleIdValue: string,
  includeSecondSkeleton: boolean,
): BattleRuntimeSession {
  const initial = startBattleSessionRight({
    battleId: battleId(battleIdValue),
    combatants: [
      characterSeed({ initiative: 40 }),
      statBlockCreatureInit({ initiative: 30 }),
      skeletonCreatureInit({ initiative: 20 }),
      ...(includeSecondSkeleton
        ? [
            statBlockCreatureInit({
              combatantId: secondSkeletonId,
              initiative: 10,
            }),
          ]
        : []),
    ],
  });
  const readySubject = {
    tag: "action" as const,
    actorId: fighterId,
    action: "ready" as const,
  };
  const readyAct = findAct(initial, readySubject);
  const declarationHole = readyAct.initialHoles.find(
    (hole) => hole.kind === "readyDeclaration",
  );
  if (declarationHole?.kind !== "readyDeclaration") {
    throw new Error("Expected the Ready declaration hole.");
  }
  const response = declarationHole.responseChoices.find((candidate) =>
    responseKind === "movement"
      ? candidate.kind === "movement"
      : candidate.kind === "action" &&
        candidate.subject.tag === "action" &&
        candidate.subject.action === "dodge",
  );
  if (response === undefined) {
    throw new Error(`Expected a Ready ${responseKind} response.`);
  }
  const readied = requireResolved(
    resolveBattleSubject({
      state: initial.state,
      subject: readySubject,
      fills: [
        readyDeclarationFillForTest(
          declarationHole,
          "the goblin moves",
          response,
        ),
      ],
    }),
  );
  const ended = endTurn({ state: readied.state, actorId: fighterId });
  if (ended.tag !== "resolved") {
    throw new Error(
      `Expected the Ready actor's turn to end, got ${ended.tag}.`,
    );
  }
  return battleRuntimeSessionWithState(initial, ended.state);
}

function readyMovementSession(): BattleRuntimeSession {
  return readySession("movement", "battle-transaction-ready-movement", true);
}

function readyDodgeSession(): BattleRuntimeSession {
  return readySession("dodge", "battle-transaction-ready-dodge", false);
}

describe("battle runtime transaction completion unwind", () => {
  test("projects the original replay session only for the owned current session", () => {
    const original = readyMovementSession();
    const subject = moveSubjectFor(original, goblinId);
    const pending = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: original,
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills: [] },
      }),
      "movement owner",
    );
    expect(
      battlePendingTransactionReplaySessionForSession(
        pending.transaction,
        pending.resolution.session,
      ),
    ).toEqual({ tag: "valid", replaySession: original });
    expect(
      battlePendingTransactionReplaySessionForSession(
        pending.transaction,
        battleRuntimeSessionWithState(original, { ...original.state }),
      ),
    ).toEqual({ tag: "transactionSessionMismatch" });
  });

  test("preserves the owner when repeatedly asking for an unanswered movement hole", () => {
    const session = readyMovementSession();
    const subject = moveSubjectFor(session, goblinId);
    const operation = { kind: "ordinarySubject", subject, fills: [] } as const;
    const pending = requireNeedsHoles(
      settleBattleRuntimeTransaction({ session, transaction: null, operation }),
      "movement owner",
    );
    expect(requireHole(pending, "movement")).toBeDefined();
    const input = {
      session: pending.resolution.session,
      transaction: pending.transaction,
      operation,
    };
    for (let repeat = 0; repeat < 3; repeat++) {
      const again = requireNeedsHoles(
        settleBattleRuntimeTransaction(input),
        "same unanswered movement",
      );
      expect(again.transaction).toBe(pending.transaction);
      expect(again.resolution.session).toBe(pending.resolution.session);
      expect(again.frontier).toEqual(pending.frontier);
    }
    const retained = retainBattleRuntimeContinuation(
      input.session,
      input.transaction,
    );
    if (Result.isFailure(retained)) throw new Error(retained.failure);
    expect(retained.success.pendingReplay?.operations).toEqual([operation]);
    savedFrontier(pending);
  });

  test("compares private ownership only after validating both exact sessions", () => {
    const session = readyMovementSession();
    const subject = moveSubjectFor(session, goblinId);
    const open = () =>
      requireNeedsHoles(
        settleBattleRuntimeTransaction({
          session,
          transaction: null,
          operation: { kind: "ordinarySubject", subject, fills: [] },
        }),
        "movement owner",
      );
    const first = open();
    const second = open();
    const left = {
      transaction: first.transaction,
      session: first.resolution.session,
    };
    const right = {
      transaction: second.transaction,
      session: second.resolution.session,
    };
    expect(first.transaction).not.toBe(second.transaction);
    expect(
      battlePendingTransactionReplayContextCompatibility({ left, right }),
    ).toEqual({ tag: "compatible" });
    expect(
      battlePendingTransactionReplayContextCompatibility({ left, right: left }),
    ).toEqual({ tag: "compatible" });
    const differentSession = battleRuntimeSessionWithState(
      left.session,
      left.session.state,
    );
    expect(differentSession.state).toBe(left.session.state);
    const other = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: differentSession,
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills: [] },
      }),
      "distinct session owner",
    );
    expect(
      battlePendingTransactionReplayContextCompatibility({
        left,
        right: {
          transaction: other.transaction,
          session: other.resolution.session,
        },
      }),
    ).toEqual({ tag: "incompatible", field: "baseSession" });

    expect(
      battlePendingTransactionReplayContextCompatibility({
        left: { ...left, session: differentSession },
        right,
      }),
    ).toEqual({ tag: "transactionSessionMismatch", side: "left" });
    expect(
      battlePendingTransactionReplayContextCompatibility({
        left,
        right: { ...right, session: differentSession },
      }),
    ).toEqual({ tag: "transactionSessionMismatch", side: "right" });
  });

  test("settles a resolved runtime command without a pending transaction", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-transaction-resolved-command"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const settled = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: {
          tag: "runtimeCommand",
          actorId: fighterId,
          command: "endTurn",
        },
        fills: [],
      },
    });

    expect(settled.tag).toBe("settled");
    if (settled.tag === "settled") {
      expect(settled.acts.length).toBeGreaterThan(0);
      expect(settled.resolution.envelope.checkpoint.currentActorId).toBe(
        goblinId,
      );
    }
  });

  test("represents an opaque token from another owner as an empty lookup", () => {
    // The token constructor is private; this boundary test models a token
    // supplied by a different runtime owner.
    const foreignToken = Object.freeze({}) as BattlePendingTransaction;

    const owner = readyMovementSession();
    const pending = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: owner,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: moveSubjectFor(owner, goblinId),
          fills: [],
        },
      }),
      "movement owner",
    );
    const valid = {
      transaction: pending.transaction,
      session: pending.resolution.session,
    };
    const foreign = { transaction: foreignToken, session: owner };
    expect(
      battlePendingTransactionReplayContextCompatibility({
        left: foreign,
        right: valid,
      }),
    ).toEqual({ tag: "foreignTransaction", side: "left" });
    expect(
      battlePendingTransactionReplayContextCompatibility({
        left: valid,
        right: foreign,
      }),
    ).toEqual({ tag: "foreignTransaction", side: "right" });

    expect(Option.isNone(battlePendingTransactionView(foreignToken))).toBe(
      true,
    );

    const session = readyMovementSession();
    expect(
      battlePendingTransactionReplaySessionForSession(foreignToken, session),
    ).toEqual({ tag: "foreignTransaction" });
    expect(
      battlePendingTransactionViewForSession(foreignToken, session),
    ).toEqual({ tag: "foreignTransaction" });
    expect(
      battlePendingTransactionEnvelopeForSession(foreignToken, session),
    ).toEqual({ tag: "foreignTransaction" });

    expect(
      admitBattleRuntimeTransactionOperation({
        transaction: foreignToken,
        operation: {
          kind: "ordinarySubject",
          subject: {
            tag: "runtimeCommand",
            actorId: fighterId,
            command: "endTurn",
          },
          fills: [],
        },
      }),
    ).toEqual({
      tag: "rejected",
      issue: { tag: "foreignTransaction" },
    });
    expect(
      settleBattleRuntimeTransaction({
        session,
        transaction: foreignToken,
        operation: {
          kind: "ordinarySubject",
          subject: {
            tag: "runtimeCommand",
            actorId: fighterId,
            command: "endTurn",
          },
          fills: [],
        },
      }),
    ).toMatchObject({
      tag: "defect",
      issue: { tag: "foreignTransaction" },
    });
    expect(
      settleCreatureFallsRuntimeTransaction({
        session,
        transaction: foreignToken,
        fallingCreatureId: fighterId,
        reactionSpellTargetFacts: [],
      }),
    ).toMatchObject({
      tag: "defect",
      issue: { tag: "foreignTransaction" },
    });
  });

  test("projects a pending layer only for its exact session", () => {
    const session = readyMovementSession();
    const subject = moveSubjectFor(session, goblinId);
    const pending = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills: [] },
      }),
      "initial Move",
    );
    const currentSession = pending.resolution.session;
    const differentSession = battleRuntimeSessionWithState(
      currentSession,
      currentSession.state,
    );

    expect(
      battlePendingTransactionViewForSession(
        pending.transaction,
        currentSession,
      ),
    ).toMatchObject({
      tag: "valid",
      view: {
        subject,
        fills: [],
        frontier: {
          kind: "ordinaryHoles",
          holes: [{ kind: "movement" }],
        },
      },
    });
    expect(
      battlePendingTransactionViewForSession(
        pending.transaction,
        differentSession,
      ),
    ).toEqual({ tag: "transactionSessionMismatch" });

    const ordinaryEnvelope = battlePendingTransactionEnvelopeForSession(
      pending.transaction,
      currentSession,
    );
    expect(ordinaryEnvelope.tag).toBe("valid");
    if (ordinaryEnvelope.tag === "valid") {
      expect(ordinaryEnvelope.envelope.frontier).toMatchObject({
        kind: "holes",
        replaySubject: subject,
        continuation: { kind: "ordinaryReplay" },
      });
    }
    expect(
      battlePendingTransactionEnvelopeForSession(
        pending.transaction,
        differentSession,
      ),
    ).toEqual({ tag: "transactionSessionMismatch" });
    expect(
      settleBattleRuntimeTransaction({
        session: differentSession,
        transaction: pending.transaction,
        operation: { kind: "ordinarySubject", subject, fills: [] },
      }),
    ).toMatchObject({
      tag: "defect",
      issue: { tag: "transactionSessionMismatch" },
    });

    const interruptMovement = movementWithOpportunityAttack(
      requireHole(pending, "movement"),
      skeletonId,
      statBlockAttackSubjectForTest(
        session.state,
        skeletonId,
        "Shortsword",
        "actions",
      ),
    );
    const interrupt = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: currentSession,
        transaction: pending.transaction,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [interruptMovement],
        },
      }),
      "Move with Opportunity Attack",
    );
    const interruptEnvelope = battlePendingTransactionEnvelopeForSession(
      interrupt.transaction,
      interrupt.resolution.session,
    );
    expect(interruptEnvelope.tag).toBe("valid");
    if (interruptEnvelope.tag === "valid") {
      expect(interruptEnvelope.envelope.frontier.kind).toBe(
        "interruptDecision",
      );
    }
  });

  test("closes a standalone Ready-trigger overlay after its interrupt declines", () => {
    const session = readyMovementSession();
    const reportSubject = {
      tag: "runtimeCommand" as const,
      actorId: goblinId,
      command: "reportReadyTrigger" as const,
      readiedActorId: fighterId,
    };
    const report = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: reportSubject,
          fills: [],
        },
      }),
      "standalone Ready trigger report",
    );
    expect(
      battlePendingActionCancellationForSession(
        report.transaction,
        report.resolution.session,
      ),
    ).toEqual({ kind: "unavailable", reason: "nestedProcedure" });
    const owner = {
      transaction: report.transaction,
      session: report.resolution.session,
    };
    expect(
      battlePendingTransactionReplayContextCompatibility({
        left: owner,
        right: owner,
      }),
    ).toEqual({ tag: "compatible" });
    expect(report.frontier.kind).toBe("interruptDecision");

    const original = settledByDeclining(report, fighterId);
    const settled = settledByDeclining(savedFrontier(report), fighterId);
    expect(settled.resolution.session.state).toEqual(
      original.resolution.session.state,
    );
    expect(settled.resolution.envelope).toEqual(original.resolution.envelope);
    expect(settled.tag).toBe("settled");
    if (settled.tag === "settled") {
      expect(settled.resolution.session.state.interruptStack).toEqual([]);
      expect(settled.resolution.envelope.frontier.kind).toBe("acts");
    }
  });

  test("settles a standalone Ready-triggered movement after release", () => {
    const session = readyMovementSession();
    const reportSubject = {
      tag: "runtimeCommand" as const,
      actorId: goblinId,
      command: "reportReadyTrigger" as const,
      readiedActorId: fighterId,
    };
    const report = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: reportSubject,
          fills: [],
        },
      }),
      "standalone Ready trigger report",
    );
    const reportFrontier = requireInterruptFrontier(
      report.frontier,
      "standalone Ready trigger report",
    );
    const releaseChoice = reportFrontier.choices.find(
      (choice) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "releaseReadiedMovement",
    );
    if (
      releaseChoice?.kind !== "nestedProcedure" ||
      releaseChoice.subject.command !== "releaseReadiedMovement"
    ) {
      throw new Error(
        "Expected the standalone readied movement release choice.",
      );
    }
    const released = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: report.resolution.session,
        transaction: report.transaction,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            requireHole(report, "interruptDecision"),
            {
              kind: "resolve",
              responderId: fighterId,
              choice: {
                kind: "releaseReadiedMovement",
                fills: [],
              },
            },
          ),
        },
      }),
      "standalone readied movement release",
    );
    const settled = settleBattleRuntimeTransaction({
      session: released.resolution.session,
      transaction: released.transaction,
      operation: {
        kind: "ordinarySubject",
        subject: transactionSubject(released),
        fills: [
          movementWithoutOpportunityAttacks(requireHole(released, "movement")),
        ],
      },
    });

    expect(settled.tag).toBe("settled");
    if (settled.tag !== "settled") {
      throw new Error("Expected standalone Ready movement to settle.");
    }
    expect(settled.resolution.session.state.interruptStack).toEqual([]);
    expect(
      settled.resolution.session.state.readiedResponses.has(fighterId),
    ).toBe(false);
    expect(settled.resolution.envelope.frontier.kind).toBe("acts");
  });

  test("returns a typed invalid result for a report without a readied response", () => {
    const ready = readyMovementSession();
    const session = battleRuntimeSessionWithState(ready, {
      ...ready.state,
      readiedResponses: new Map(),
    });

    const result = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: {
          tag: "runtimeCommand",
          actorId: goblinId,
          command: "reportReadyTrigger",
          readiedActorId: fighterId,
        },
        fills: [],
      },
    });

    expect(result.tag).toBe("invalid");
    if (result.tag !== "invalid") {
      throw new Error("Expected a typed invalid Ready report result.");
    }
    expect(result.resolution.reason).toBe("staleSubject");
  });

  test("returns the owned interrupt frontier after a nested Ready report closes", () => {
    const session = readyMovementSession();
    const outerSubject = moveSubjectFor(session, goblinId);
    const initial = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: outerSubject,
          fills: [],
        },
      }),
      "root-over-stack initial Move",
    );
    const outerInterrupt = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: initial.resolution.session,
        transaction: initial.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: outerSubject,
          fills: [
            movementWithOpportunityAttack(
              requireHole(initial, "movement"),
              skeletonId,
              statBlockAttackSubjectForTest(
                session.state,
                skeletonId,
                "Shortsword",
                "actions",
              ),
            ),
          ],
        },
      }),
      "root-over-stack opportunity attack",
    );
    const reportReady = {
      kind: "ordinarySubject",
      subject: {
        tag: "runtimeCommand",
        actorId: goblinId,
        command: "reportReadyTrigger",
        readiedActorId: fighterId,
      },
      fills: [],
    } as const;
    expect(
      settleBattleRuntimeTransaction({
        session: outerInterrupt.resolution.session,
        transaction: null,
        operation: reportReady,
      }),
    ).toMatchObject({
      tag: "defect",
      issue: { tag: "unsettledSubjectContinuation" },
    });
    const report = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: outerInterrupt.resolution.session,
        transaction: outerInterrupt.transaction,
        operation: reportReady,
      }),
      "Ready report nested over the owned Opportunity Attack",
    );

    const closed = settledByDeclining(savedFrontier(report), fighterId);
    const remaining = requireNeedsHoles(
      closed,
      "the existing Opportunity Attack after root Ready decline",
    );
    const remainingFrontier = requireInterruptFrontier(
      remaining.frontier,
      "the existing Opportunity Attack after root Ready decline",
    );
    expect(remainingFrontier.decisionHole.trigger).toBe("opportunityAttack");
  });

  test("rejects a root Ready report over an unowned subject continuation", () => {
    const session = readyMovementSession();
    const outerSubject = moveSubjectFor(session, goblinId);
    const continuationSession = battleRuntimeSessionWithState(session, {
      ...session.state,
      subjectResolutionPhase: {
        kind: "subjectContinuation",
        subject: outerSubject,
      },
    });
    const report = settleBattleRuntimeTransaction({
      session: continuationSession,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: {
          tag: "runtimeCommand",
          actorId: goblinId,
          command: "reportReadyTrigger",
          readiedActorId: fighterId,
        },
        fills: [],
      },
    });

    expect(report).toMatchObject({
      tag: "defect",
      issue: { tag: "unsettledSubjectContinuation" },
    });
  });

  test("replays an outer attack when a nested reaction changes a hit to a miss", () => {
    const unit = cuttingWordsAttackOnlyUnit();
    const highArmorClass = {
      ...defaultArmorClassState(),
      base: {
        ...defaultUnarmoredArmorClassBase(),
        base: armorClass(16),
      },
    };
    const state = goblinAttacksReactionModifierCharacter({
      unit,
      className: "bard",
      level: 3,
      unitId: unit.id,
      resources: [cuttingWordsResource({ unit })],
      armorClass: highArmorClass,
    });
    const setup = goblinScimitarHitReactionSetup(state);
    if (setup.result.tag !== "needsHoles") {
      throw new Error("Expected the attack to open a Reaction window.");
    }
    const session = battleRuntimeSessionForTest({
      state,
      context: battleRuntimeContextForStateForTest(state),
    });
    const outer = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: setup.subject,
          fills: setup.prefixFills,
        },
      }),
      "outer attack Reaction window",
    );
    requireInterruptFrontier(outer.frontier, "outer attack Reaction window");
    const rawOuterFrontier = outer.resolution.envelope.frontier;
    if (rawOuterFrontier.kind !== "interruptDecision") {
      throw new Error("Expected the raw outer Reaction frontier.");
    }
    const choice = reactionModifierChoice(
      rawOuterFrontier.choices,
      unit.id,
      "attackRollReduction",
    );
    const reductionHole = choice.initialHoles.find(
      (hole) => hole.kind === "rolledDice",
    );
    if (reductionHole === undefined) {
      throw new Error("Expected the attack-roll reduction roll hole.");
    }
    const restoredOuter = savedFrontier(outer);
    const settled = settleBattleRuntimeTransaction({
      session: restoredOuter.resolution.session,
      transaction: restoredOuter.transaction,
      operation: {
        kind: "interruptDecision",
        fill: interruptDecisionFill(requireHole(outer, "interruptDecision"), {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "attackRollReduction",
            fills: [
              {
                kind: "rolledDice",
                holeId: reductionHole.holeId,
                value: [rolledDiceGroup([6])],
              },
            ],
          },
        }),
      },
    });

    expect(settled.tag).toBe("settled");
    if (settled.tag === "settled") {
      expect(settled.resolution.envelope.frontier.kind).toBe("acts");
      expect(
        settled.resolution.session.state.combatants.get(fighterId)?.hp,
      ).toBe(12);
    }
  });

  test("refreshes the parent interrupt after a readied action resolves immediately", () => {
    const session = readyDodgeSession();
    const outerSubject = moveSubjectFor(session, goblinId);
    const initial = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: outerSubject,
          fills: [],
        },
      }),
      "initial Move",
    );
    const outerInterrupt = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: initial.resolution.session,
        transaction: initial.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: outerSubject,
          fills: [
            movementWithOpportunityAttack(
              requireHole(initial, "movement"),
              skeletonId,
              statBlockAttackSubjectForTest(
                session.state,
                skeletonId,
                "Shortsword",
                "actions",
              ),
            ),
          ],
        },
      }),
      "Move Opportunity Attack",
    );
    const report = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: outerInterrupt.resolution.session,
        transaction: outerInterrupt.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: {
            tag: "runtimeCommand",
            actorId: goblinId,
            command: "reportReadyTrigger",
            readiedActorId: fighterId,
          },
          fills: [],
        },
      }),
      "Ready Dodge report",
    );
    expect(
      battlePendingActionCancellationForSession(
        report.transaction,
        report.resolution.session,
      ),
    ).toEqual({ kind: "unavailable", reason: "nestedProcedure" });
    const owner = {
      transaction: report.transaction,
      session: report.resolution.session,
    };
    expect(
      battlePendingTransactionReplayContextCompatibility({
        left: owner,
        right: owner,
      }),
    ).toEqual({ tag: "compatible" });
    const settled = settleBattleRuntimeTransaction({
      session: report.resolution.session,
      transaction: report.transaction,
      operation: {
        kind: "interruptDecision",
        fill: interruptDecisionFill(requireHole(report, "interruptDecision"), {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "releaseReadiedAction",
            fills: [],
          },
        }),
      },
    });
    expect(settled.tag).toBe("needsHoles");
    if (settled.tag !== "needsHoles") return;
    expect(settled.frontier.kind).toBe("interruptDecision");
    expect(settled.resolution.envelope.frontier.kind).toBe("interruptDecision");
    if (settled.resolution.envelope.frontier.kind === "interruptDecision") {
      expect(settled.resolution.envelope.frontier.trigger).toBe(
        "opportunityAttack",
      );
    }
  });

  test("resumes a parent Move after a readied movement completes", () => {
    const session = readyMovementSession();
    const outerSubject = moveSubjectFor(session, goblinId);
    const initial = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: outerSubject,
          fills: [],
        },
      }),
      "initial Move",
    );
    const outerMovement = movementWithOpportunityAttack(
      requireHole(initial, "movement"),
      skeletonId,
      statBlockAttackSubjectForTest(
        session.state,
        skeletonId,
        "Shortsword",
        "actions",
      ),
    );
    const outerInterrupt = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: initial.resolution.session,
        transaction: initial.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: outerSubject,
          fills: [outerMovement],
        },
      }),
      "outer Move opportunity attack",
    );
    const reportSubject = {
      tag: "runtimeCommand" as const,
      actorId: goblinId,
      command: "reportReadyTrigger" as const,
      readiedActorId: fighterId,
    };
    const report = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: outerInterrupt.resolution.session,
        transaction: outerInterrupt.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: reportSubject,
          fills: [],
        },
      }),
      "Ready movement report",
    );
    const reportFrontier = requireInterruptFrontier(
      report.frontier,
      "Ready movement report",
    );
    const releaseChoice = reportFrontier.choices.find(
      (choice) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "releaseReadiedMovement",
    );
    if (
      releaseChoice?.kind !== "nestedProcedure" ||
      releaseChoice.subject.command !== "releaseReadiedMovement"
    ) {
      throw new Error("Expected the readied movement release choice.");
    }
    const released = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: report.resolution.session,
        transaction: report.transaction,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            requireHole(report, "interruptDecision"),
            {
              kind: "resolve",
              responderId: fighterId,
              choice: {
                kind: "releaseReadiedMovement",
                fills: [],
              },
            },
          ),
        },
      }),
      "readied movement release",
    );
    expect(
      battlePendingActionCancellationForSession(
        released.transaction,
        released.resolution.session,
      ),
    ).toEqual({ kind: "unavailable", reason: "nestedProcedure" });
    const nestedMovement = movementWithoutOpportunityAttacks(
      requireHole(released, "movement"),
    );
    const resumed = settleBattleRuntimeTransaction({
      session: released.resolution.session,
      transaction: released.transaction,
      operation: {
        kind: "ordinarySubject",
        subject: transactionSubject(released),
        fills: [nestedMovement],
      },
    });
    expect(resumed.tag).toBe("needsHoles");
    if (resumed.tag !== "needsHoles") return;
    expect(resumed.frontier.kind).toBe("interruptDecision");
    if (resumed.resolution.envelope.frontier.kind !== "interruptDecision") {
      return;
    }
    expect(resumed.resolution.envelope.frontier.trigger).toBe(
      "opportunityAttack",
    );

    const settled = settledByDeclining(resumed, skeletonId);
    expect(settled.tag).toBe("settled");
  });

  test("replays an ordinary subject once after its nested interrupt declines", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-transaction-ordinary-replay"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const subject = moveSubjectFor(session, fighterId);
    const initial = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills: [] },
      }),
      "initial Move",
    );
    const movementHole = requireHole(initial, "movement");
    const movement = movementWithOpportunityAttack(
      movementHole,
      goblinId,
      goblinAttackSubject(session.state, "Scimitar"),
    );
    const interrupted = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: initial.resolution.session,
        transaction: initial.transaction,
        operation: { kind: "ordinarySubject", subject, fills: [movement] },
      }),
      "Move with Opportunity Attack",
    );
    expect(interrupted.frontier.kind).toBe("interruptDecision");

    const declined = settledByDeclining(interrupted, goblinId);
    expect(declined.tag).toBe("settled");
    if (declined.tag === "settled") {
      expect(declined.resolution.session.state.interruptStack).toEqual([]);
      expect(declined.resolution.envelope.frontier.kind).toBe("acts");
    }
  });

  test("resumes a top-level attack after its Reaction interrupt declines", () => {
    const unit = cuttingWordsAttackOnlyUnit();
    const state = goblinAttacksReactionModifierCharacter({
      unit,
      className: "bard",
      level: 3,
      unitId: unit.id,
      resources: [cuttingWordsResource({ unit })],
    });
    const setup = goblinScimitarHitReactionSetup(state);
    if (setup.result.tag !== "needsHoles") {
      throw new Error("Expected the attack to open a Reaction window.");
    }
    const session = battleRuntimeSessionForTest({
      state,
      context: battleRuntimeContextForStateForTest(state),
    });
    const outer = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: setup.subject,
          fills: setup.prefixFills,
        },
      }),
      "top-level attack Reaction window",
    );
    const declined = settledByDeclining(outer, fighterId);

    expect(declined.tag).toBe("needsHoles");
    if (declined.tag !== "needsHoles") return;
    expect(declined.frontier.kind).toBe("ordinaryHoles");
    expect(requireHole(declined, "rolledDice")).toMatchObject({
      kind: "rolledDice",
      attack: { kind: "statBlockAttack" },
    });
    const completed = settleBattleRuntimeTransaction({
      session: declined.resolution.session,
      transaction: declined.transaction,
      operation: {
        kind: "ordinarySubject",
        subject: transactionSubject(declined),
        fills: [
          damageRollFillWithGroups(requireHole(declined, "rolledDice"), [[4]]),
        ],
      },
    });
    expect(completed.tag).toBe("settled");
  });

  test("resumes a top-level Creature Falls continuation after Reaction decline", () => {
    const slowFallUnit = unitLibrary.requireUnit("monk_slow_fall");
    const state = startBattleRight({
      battleId: battleId("battle-transaction-creature-falls"),
      combatants: [
        characterSeed({
          combatantId: fighterId,
          displayName: "Monk",
          initiative: 10,
          classLevels: [{ className: "monk", level: 4 }],
          attack: null,
          unitFeatures: [
            characterBattleFeatureInitForTest(slowFallUnit, [
              { className: "monk", level: classLevel(4) },
            ]),
          ],
          characterUnitRefs: [reactionModifierUnitRef(slowFallUnit.id)],
        }),
      ],
    });
    const session = battleRuntimeSessionForTest({
      state,
      context: battleRuntimeContextForStateForTest(state),
    });
    const opened = requireNeedsHoles(
      settleCreatureFallsRuntimeTransaction({
        session,
        transaction: null,
        fallingCreatureId: fighterId,
        reactionSpellTargetFacts: [],
      }),
      "Creature Falls Reaction window",
    );
    expect(opened.frontier.kind).toBe("interruptDecision");
    // The table reported the fall. Nobody chose it, so nobody can cancel it.
    expect(
      battlePendingActionCancellationForSession(
        opened.transaction,
        opened.resolution.session,
      ),
    ).toEqual({ kind: "unavailable", reason: "runtimeProcedure" });

    const retained = Result.getOrThrow(
      retainBattleRuntimeContinuation(
        opened.resolution.session,
        opened.transaction,
      ),
    );
    expect(retained.pendingReplay?.operations).toEqual([
      {
        kind: "creatureFalls",
        fallingCreatureId: fighterId,
        reactionSpellTargetFacts: [],
      },
    ]);
    const reopened = savedFrontier(opened);
    const declined = settledByDeclining(opened, fighterId);
    const restoredDecline = settledByDeclining(reopened, fighterId);

    expect(declined.tag).toBe("settled");
    expect(restoredDecline.tag).toBe("settled");
    if (declined.tag !== "settled" || restoredDecline.tag !== "settled") return;
    expect(restoredDecline.resolution.session.state).toEqual(
      declined.resolution.session.state,
    );
    expect(restoredDecline.resolution.envelope).toEqual(
      declined.resolution.envelope,
    );
    // Nobody lowered the damage, and the landing is what is left to resolve.
    expect(declined.resolution.session.state.interruptStack).toEqual([
      { kind: "fallDamageLanding", targetId: fighterId, reductionAmount: 0 },
    ]);
    expect(declined.resolution.envelope.frontier.kind).toBe("acts");
  });

  test("retries rejected nested damage without rerolling the resumed outer attack", () => {
    const state = fighterTurnWithReadiedAcidAndSecondReadiedRay();
    const session = battleRuntimeSessionForTest({
      state,
      context: battleRuntimeContextForStateForTest(state),
    });
    const subject = fighterAttackSubject(state);
    const target = attackInitialTargetHole(state, subject);
    const attackRoll = attackRollHoleAfterTarget(state, target, subject);
    const outerTargetFill = targetFill(target, goblinId);
    const outerAttackRollFill = attackRollFill(attackRoll, {
      total: 15,
      naturalD20: 10,
    });
    const outer = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [outerTargetFill, outerAttackRollFill],
        },
      }),
      "outer attack-hit interrupt",
    );
    const outerFrontier = requireInterruptFrontier(
      outer.frontier,
      "outer attack-hit interrupt",
    );
    const releaseChoice = outerFrontier.choices.find(
      (choice) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "releaseReadiedSpell",
    );
    if (
      releaseChoice?.kind !== "nestedProcedure" ||
      releaseChoice.subject.command !== "releaseReadiedSpell"
    ) {
      throw new Error("Expected a readied-spell release choice.");
    }
    const released = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: outer.resolution.session,
        transaction: outer.transaction,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(requireHole(outer, "interruptDecision"), {
            kind: "resolve",
            responderId: wizardId,
            choice: {
              kind: "releaseReadiedSpell",
              procedureRef: releaseChoice.subject.procedureRef,
              fills: [],
            },
          }),
        },
      }),
      "readied-spell release",
    );
    expect(released.frontier.kind).toBe("ordinaryHoles");
    const save = requireHole(released, "savingThrowOutcome");
    const failedTargetId = [...state.combatants.keys()].find(
      (combatantId) => combatantId !== wizardId,
    );
    if (failedTargetId === undefined) {
      throw new Error("Expected a target for the readied spell save.");
    }
    const nested = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: released.resolution.session,
        transaction: released.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: transactionSubject(released),
          fills: [
            savingThrowOutcomeFill(save, [
              {
                targetId: failedTargetId,
                succeeded: false,
                withoutRoll: true as const,
              },
            ]),
          ],
        },
      }),
      "nested save-failed interrupt",
    );
    const nestedFrontier = requireInterruptFrontier(
      nested.frontier,
      "nested save-failed interrupt",
    );
    expect(
      nestedFrontier.choices.some(
        (choice) =>
          choice.kind === "nestedProcedure" &&
          choice.subject.command === "releaseReadiedSpell" &&
          choice.subject.readiedSpellCasterId === secondWizardId,
      ),
    ).toBe(true);
    const declined = requireNeedsHoles(
      settledByDeclining(nested, secondWizardId),
      "nested decline",
    );
    const damage = requireHole(declined, "rolledDice");
    const beforeRetry = battlePendingTransactionView(declined.transaction);
    const rejected = settleBattleRuntimeTransaction({
      session: declined.resolution.session,
      transaction: declined.transaction,
      operation: {
        kind: "ordinarySubject",
        subject: transactionSubject(declined),
        fills: [
          {
            ...damageRollFillWithGroups(damage, [[4]]),
            holeId: holeId("stale-nested-readied-spell-damage"),
          },
        ],
      },
    });
    expect(rejected.tag).toBe("invalid");
    if (rejected.tag !== "invalid") {
      throw new Error("Expected the stale nested damage fill to be rejected.");
    }
    expect(rejected.resolution.reason).toBe("invalidFill");
    expect(rejected.transaction).toBe(declined.transaction);
    expect(rejected.resolution.session).toBe(declined.resolution.session);
    expect(rejected.resolution.envelope).toEqual(declined.resolution.envelope);
    expect(battlePendingTransactionView(declined.transaction)).toEqual(
      beforeRetry,
    );
    expect(
      battlePendingTransactionEnvelopeForSession(
        declined.transaction,
        rejected.resolution.session,
      ),
    ).toEqual({ tag: "valid", envelope: rejected.resolution.envelope });
    const afterDamage = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: rejected.resolution.session,
        transaction: rejected.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: transactionSubject(declined),
          fills: [damageRollFillWithGroups(damage, [[4]])],
        },
      }),
      "readied-spell concentration save",
    );
    const resumed = settleBattleRuntimeTransaction({
      session: afterDamage.resolution.session,
      transaction: afterDamage.transaction,
      operation: {
        kind: "ordinarySubject",
        subject: transactionSubject(afterDamage),
        fills: [
          concentrationSavingThrowFill(
            requireHole(afterDamage, "concentrationSavingThrow"),
            true,
          ),
        ],
      },
    });
    expect(resumed.tag).toBe("needsHoles");
    if (resumed.tag !== "needsHoles") {
      throw new Error("Expected the outer attack to need its damage roll.");
    }
    expect(resumed.frontier.kind).toBe("ordinaryHoles");
    if (resumed.frontier.kind !== "ordinaryHoles") {
      throw new Error("Expected the outer attack's ordinary Hole frontier.");
    }
    expect(resumed.frontier.replaySubject).toEqual(subject);
    expect(
      battlePendingTransactionEnvelopeForSession(
        resumed.transaction,
        resumed.resolution.session,
      ),
    ).toEqual({ tag: "valid", envelope: resumed.resolution.envelope });
    expect(battlePendingTransactionView(resumed.transaction)).toMatchObject({
      value: { subject, fills: [outerTargetFill, outerAttackRollFill] },
    });
    expect(resumed.frontier.holes.map((hole) => hole.kind)).toEqual([
      "rolledDice",
    ]);
    savedFrontier(released);
    savedFrontier(resumed);

    const retained = retainBattleRuntimeContinuation(
      resumed.resolution.session,
      resumed.transaction,
    );
    if (Result.isFailure(retained)) throw new Error(retained.failure);
    const archivedReplay = retained.success.pendingReplay;
    if (archivedReplay === null) throw new Error("Expected retained replay.");
    const originalOperations = structuredClone(archivedReplay.operations);
    expect(Reflect.deleteProperty(archivedReplay.operations, "0")).toBe(false);
    const retainedAgain = retainBattleRuntimeContinuation(
      resumed.resolution.session,
      resumed.transaction,
    );
    if (Result.isFailure(retainedAgain)) throw new Error(retainedAgain.failure);
    expect(retainedAgain.success.pendingReplay?.operations).toEqual(
      originalOperations,
    );
    const damaged = structuredClone(retained.success);
    const replay = damaged.pendingReplay;
    if (replay === null) throw new Error("Expected the owning attack inputs.");
    const before =
      damaged.sessions[replay.rootSession]?.state.combatants.get(
        failedTargetId,
      );
    const after =
      damaged.sessions[damaged.currentSession]?.state.combatants.get(
        failedTargetId,
      );
    if (before === undefined || after === undefined)
      throw new Error("Expected the paid reaction damage target.");
    const paidHp = after.hp;
    expect(paidHp).toBe(before.hp - 4);
    for (const snapshot of damaged.sessions) {
      const target = snapshot.state.combatants.get(failedTargetId);
      if (target?.hp === paidHp)
        Object.assign(target, { hp: Hp(before.hp - 3) });
    }
    expect(restoreBattleRuntimeContinuation(damaged)).toMatchObject({
      _tag: "Failure",
      failure:
        "Saved pending Battle transaction differs from its replayed predecessor.",
    });
    const omitted = structuredClone(retained.success);
    expect(Reflect.deleteProperty(omitted, "pendingReplay")).toBe(true);
    expect(restoreBattleRuntimeContinuation(omitted)).toMatchObject({
      _tag: "Failure",
      failure: "Saved pending Battle transaction has no owning inputs.",
    });
  });

  test("keeps the next Ready responder after the first attack-hit decline", () => {
    const base = fighterTurnWithReadiedAcidAndSecondReadiedRay();
    const secondReadiedSpell = base.readiedSpells.get(secondWizardId);
    if (secondReadiedSpell === undefined) {
      throw new Error("Expected the second Wizard to hold a readied spell.");
    }
    const state = {
      ...base,
      readiedSpells: new Map(base.readiedSpells).set(secondWizardId, {
        ...secondReadiedSpell,
        trigger: "attackHit" as const,
      }),
    };
    const session = battleRuntimeSessionForTest({
      state,
      context: battleRuntimeContextForStateForTest(state),
    });
    const subject = fighterAttackSubject(state);
    const target = attackInitialTargetHole(state, subject);
    const attackRoll = attackRollHoleAfterTarget(state, target, subject);
    const opened = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [
            targetFill(target, goblinId),
            attackRollFill(attackRoll, { total: 15, naturalD20: 10 }),
          ],
        },
      }),
      "two-responder attack-hit interrupt",
    );
    requireInterruptFrontier(
      opened.frontier,
      "two-responder attack-hit interrupt",
    );
    expect(requireHole(opened, "interruptDecision").eligibleResponders).toEqual(
      [wizardId, secondWizardId],
    );

    const declined = settledByDeclining(opened, wizardId);
    const remaining = requireNeedsHoles(
      declined,
      "the remaining Ready responder after first decline",
    );
    requireInterruptFrontier(remaining.frontier, "remaining Ready responder");
    expect(
      requireHole(remaining, "interruptDecision").eligibleResponders,
    ).toEqual([secondWizardId]);
    expect(remaining.resolution.session.state.interruptStack).not.toEqual([]);

    const afterSecondDecline = requireNeedsHoles(
      settledByDeclining(remaining, secondWizardId),
      "the resumed attack after both Ready responders decline",
    );
    expect(afterSecondDecline.frontier.kind).toBe("ordinaryHoles");
    expect(requireHole(afterSecondDecline, "rolledDice")).toMatchObject({
      kind: "rolledDice",
    });
  });

  test.each([
    { label: "lower replacement", replacement: 1 },
    { label: "same replacement", replacement: 4 },
    { label: "keep", replacement: null },
  ])(
    "settles primary weapon damage with Heroic Inspiration: $label",
    ({ replacement }) => {
      const state = startBattleRight({
        battleId: battleId("heroic-inspiration-weapon-damage"),
        combatants: [
          characterSeed({
            initiative: 20,
            heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
          }),
          statBlockCreatureInit({ initiative: 10 }),
        ],
      });
      const session = battleRuntimeSessionForTest({
        state,
        context: battleRuntimeContextForStateForTest(state),
      });
      const subject = fighterAttackSubject(state);
      const target = attackInitialTargetHole(state, subject);
      const attackRoll = attackRollHoleAfterTarget(state, target, subject);
      const damage = requireNeedsHoles(
        settleBattleRuntimeTransaction({
          session,
          transaction: null,
          operation: {
            kind: "ordinarySubject",
            subject,
            fills: [
              targetFill(target, goblinId),
              attackRollFill(attackRoll, {
                naturalD20: 17,
                total: 22,
                d20TestRerolls: [
                  {
                    kind: "decline",
                    effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
                  },
                ],
              }),
            ],
          },
        }),
        "primary weapon damage",
      );
      const submit = (pending: NeedsHolesTransactionResult, fill: BattleFill) =>
        settleBattleRuntimeTransaction({
          session: pending.resolution.session,
          transaction: pending.transaction,
          operation: {
            kind: "ordinarySubject",
            subject: transactionSubject(pending),
            fills: [fill],
          },
        });
      const decision = requireNeedsHoles(
        submit(
          damage,
          damageRollFillWithGroups(requireHole(damage, "rolledDice"), [[4]]),
        ),
        "Heroic Inspiration damage die decision",
      );
      const offered = requireHole(
        decision,
        "heroicInspirationDamageDieDecision",
      );
      const [die] = offered.dice;
      expect(die.face).toBe(4);
      expect(
        submit(decision, {
          kind: offered.kind,
          holeId: offered.holeId,
          value: {
            kind: "reroll",
            position: { groupIndex: die.groupIndex, dieIndex: Index(1) },
          },
        }).tag,
      ).toBe("invalid");
      expect(
        heroicInspirationOf(decision.resolution.session.state, fighterId),
      ).toEqual(HEROIC_INSPIRATION_AVAILABLE);
      const selected = submit(decision, {
        kind: offered.kind,
        holeId: offered.holeId,
        value:
          replacement === null
            ? { kind: "keep" }
            : {
                kind: "reroll",
                position: {
                  groupIndex: die.groupIndex,
                  dieIndex: die.dieIndex,
                },
              },
      });
      const settled =
        replacement === null
          ? selected
          : (() => {
              const resumed = savedFrontier(
                requireNeedsHoles(selected, "replacement damage die"),
              );
              const hole = requireHole(
                resumed,
                "heroicInspirationDamageDieReplacement",
              );
              expect(
                resumed.resolution.session.state.combatants.get(goblinId)?.hp,
              ).toBe(state.combatants.get(goblinId)?.hp);
              expect(
                submit(resumed, {
                  kind: hole.kind,
                  holeId: hole.holeId,
                  value: DieRollResult(hole.dieSize + 1),
                }).tag,
              ).toBe("invalid");
              return submit(resumed, {
                kind: hole.kind,
                holeId: hole.holeId,
                value: DieRollResult(replacement),
              });
            })();
      expect(settled.tag).toBe("settled");
      if (settled.tag !== "settled")
        throw new Error("Expected settled primary attack.");
      expect(
        heroicInspirationOf(settled.resolution.session.state, fighterId),
      ).toEqual(
        replacement === null
          ? HEROIC_INSPIRATION_AVAILABLE
          : NO_HEROIC_INSPIRATION,
      );
      const originalHp = state.combatants.get(goblinId)?.hp;
      if (originalHp === undefined) throw new Error("Expected damage target.");
      expect(
        settled.resolution.session.state.combatants.get(goblinId)?.hp,
      ).toBe(originalHp - ((replacement ?? 4) + 3));
    },
  );

  test("keeps a spent Heroic Inspiration reroll while a second attack-hit responder is pending", () => {
    const base = fighterTurnWithReadiedAcidAndSecondReadiedRay();
    const secondReadiedSpell = base.readiedSpells.get(secondWizardId);
    const fighter = base.combatants.get(fighterId);
    if (
      secondReadiedSpell === undefined ||
      fighter?.origin.kind !== "character"
    ) {
      throw new Error("Expected the Fighter and the second readied spell.");
    }
    const state: BattleState = {
      ...base,
      combatants: new Map(base.combatants).set(fighterId, {
        ...fighter,
        origin: {
          ...fighter.origin,
          heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
        },
      }),
      readiedSpells: new Map(base.readiedSpells).set(secondWizardId, {
        ...secondReadiedSpell,
        trigger: "attackHit" as const,
      }),
    };
    const session = battleRuntimeSessionForTest({
      state,
      context: battleRuntimeContextForStateForTest(state),
    });
    const subject = fighterAttackSubject(state);
    const target = attackInitialTargetHole(state, subject);
    const attackRoll = attackRollHoleAfterTarget(state, target, subject);
    const opened = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [
            targetFill(target, goblinId),
            attackRollFill(attackRoll, {
              total: 7,
              naturalD20: 2,
              d20TestRerolls: [
                {
                  kind: "reroll",
                  effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
                  replacement: {
                    total: 15,
                    d20TestRoll: {
                      tag: "single",
                      naturalD20: DieRollResult(10),
                    },
                  },
                },
              ],
            }),
          ],
        },
      }),
      "rerolled attack-hit interrupt",
    );
    const openedFrontier = requireInterruptFrontier(
      opened.frontier,
      "rerolled attack-hit interrupt",
    );
    expect(requireHole(opened, "interruptDecision").eligibleResponders).toEqual(
      [wizardId, secondWizardId],
    );
    expect(
      heroicInspirationOf(opened.resolution.session.state, fighterId),
    ).toEqual(NO_HEROIC_INSPIRATION);
    const releaseChoice = openedFrontier.choices.find(
      (choice) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "releaseReadiedSpell" &&
        choice.subject.readiedSpellCasterId === wizardId,
    );
    if (
      releaseChoice?.kind !== "nestedProcedure" ||
      releaseChoice.subject.command !== "releaseReadiedSpell"
    ) {
      throw new Error("Expected the first Wizard's readied-spell release.");
    }
    const released = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: opened.resolution.session,
        transaction: opened.transaction,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            requireHole(opened, "interruptDecision"),
            {
              kind: "resolve",
              responderId: wizardId,
              choice: {
                kind: "releaseReadiedSpell",
                procedureRef: releaseChoice.subject.procedureRef,
                fills: [],
              },
            },
          ),
        },
      }),
      "first Wizard's readied-spell release",
    );
    const afterSave = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: released.resolution.session,
        transaction: released.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: transactionSubject(released),
          fills: [
            savingThrowOutcomeFill(
              requireHole(released, "savingThrowOutcome"),
              [
                {
                  targetId: goblinId,
                  succeeded: false,
                  withoutRoll: true as const,
                },
              ],
            ),
          ],
        },
      }),
      "the first Wizard's readied spell damage",
    );
    const reaction = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: afterSave.resolution.session,
        transaction: afterSave.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: transactionSubject(afterSave),
          fills: [
            damageRollFillWithGroups(requireHole(afterSave, "rolledDice"), [
              [1],
            ]),
          ],
        },
      }),
      "the second Wizard's offer",
    );
    requireInterruptFrontier(reaction.frontier, "the second Wizard's offer");
    expect(
      requireHole(reaction, "interruptDecision").eligibleResponders,
    ).toEqual([secondWizardId]);

    const resumed = requireNeedsHoles(
      settledByDeclining(reaction, secondWizardId),
      "the rerolled attack after the second Wizard declines",
    );
    expect(resumed.frontier.kind).toBe("ordinaryHoles");
    expect(requireHole(resumed, "rolledDice")).toMatchObject({
      kind: "rolledDice",
    });
  });

  test("preserves sequential attack fills while opening the reaction frontier", () => {
    const base = fighterTurnWithReadiedAcidAndSecondReadiedRay();
    const secondReadiedSpell = base.readiedSpells.get(secondWizardId);
    if (secondReadiedSpell === undefined) {
      throw new Error("Expected the second Wizard to hold a readied spell.");
    }
    const state = {
      ...base,
      readiedSpells: new Map(base.readiedSpells).set(secondWizardId, {
        ...secondReadiedSpell,
        trigger: "attackHit" as const,
      }),
    };
    const session = battleRuntimeSessionForTest({
      state,
      context: battleRuntimeContextForStateForTest(state),
    });
    const subject = fighterAttackSubject(state);
    const initial = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: { kind: "ordinarySubject", subject, fills: [] },
      }),
      "attack target frontier",
    );
    const target = attackInitialTargetHole(state, subject);
    const afterTarget = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: initial.resolution.session,
        transaction: initial.transaction,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [targetFill(target, goblinId)],
        },
      }),
      "attack roll frontier",
    );
    const attackRoll = requireHole(afterTarget, "attackRoll");
    const afterRoll = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: afterTarget.resolution.session,
        transaction: afterTarget.transaction,
        operation: {
          kind: "ordinarySubject",
          subject,
          fills: [attackRollFill(attackRoll, { total: 15, naturalD20: 10 })],
        },
      }),
      "attack-hit reaction frontier after sequential fills",
    );

    const frontier = requireInterruptFrontier(
      afterRoll.frontier,
      "attack-hit reaction frontier after sequential fills",
    );
    expect(frontier.decisionHole.trigger).toBe("attackHit");
    expect(
      requireHole(afterRoll, "interruptDecision").eligibleResponders,
    ).toEqual([wizardId, secondWizardId]);
  });

  test("unwinds Ready ordinary and nested interrupt holes to the parent frontier once", () => {
    const session = readyMovementSession();
    const outerSubject = moveSubjectFor(session, goblinId);
    const initial = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: outerSubject,
          fills: [],
        },
      }),
      "initial outer Move",
    );
    const outerMovementHole = requireHole(initial, "movement");
    const outerMovement = movementWithOpportunityAttack(
      outerMovementHole,
      skeletonId,
      statBlockAttackSubjectForTest(
        session.state,
        skeletonId,
        "Shortsword",
        "actions",
      ),
    );
    const outerInterrupt = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: initial.resolution.session,
        transaction: initial.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: outerSubject,
          fills: [outerMovement],
        },
      }),
      "outer Move with Opportunity Attack",
    );
    expect(outerInterrupt.frontier.kind).toBe("interruptDecision");

    const reportSubject = {
      tag: "runtimeCommand" as const,
      actorId: goblinId,
      command: "reportReadyTrigger" as const,
      readiedActorId: fighterId,
    };
    const report = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: outerInterrupt.resolution.session,
        transaction: outerInterrupt.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: reportSubject,
          fills: [],
        },
      }),
      "Ready trigger report",
    );
    expect(report.frontier.kind).toBe("interruptDecision");
    if (report.resolution.envelope.frontier.kind !== "interruptDecision") {
      return;
    }
    expect(report.resolution.envelope.frontier.trigger).toBe(
      "reportedReadyTrigger",
    );
    if (report.frontier.kind !== "interruptDecision") return;
    const repeatedReportOperation = {
      kind: "ordinarySubject" as const,
      subject: reportSubject,
      fills: [],
    };
    expect(
      admitBattleRuntimeTransactionOperation({
        transaction: report.transaction,
        operation: repeatedReportOperation,
      }),
    ).toEqual({
      tag: "rejected",
      issue: {
        tag: "repeatedReadyTrigger",
        pendingSubject: reportSubject,
        requestedSubject: reportSubject,
      },
    });
    expect(
      settleBattleRuntimeTransaction({
        session: report.resolution.session,
        transaction: report.transaction,
        operation: repeatedReportOperation,
      }),
    ).toMatchObject({
      tag: "invalid",
      transaction: report.transaction,
      resolution: {
        message:
          "A report-ready trigger cannot be repeated while its interrupt decision is pending.",
      },
    });
    const readyDecisionHole = requireHole(report, "interruptDecision");
    const releaseChoice = report.frontier.choices.find(
      (choice) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "releaseReadiedMovement",
    );
    if (
      releaseChoice?.kind !== "nestedProcedure" ||
      releaseChoice.subject.command !== "releaseReadiedMovement"
    ) {
      throw new Error("Expected the Ready movement release choice.");
    }
    const release = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: report.resolution.session,
        transaction: report.transaction,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(readyDecisionHole, {
            kind: "resolve",
            responderId: fighterId,
            choice: {
              kind: "releaseReadiedMovement",
              fills: [],
            },
          }),
        },
      }),
      "Ready movement release",
    );
    expect(release.frontier.kind).toBe("ordinaryHoles");
    if (release.frontier.kind !== "ordinaryHoles") return;
    expect(release.frontier.pendingProcedure).toEqual({
      kind: "subjectResolution",
    });
    const releaseEnvelope = battlePendingTransactionEnvelopeForSession(
      release.transaction,
      release.resolution.session,
    );
    expect(releaseEnvelope.tag).toBe("valid");
    if (releaseEnvelope.tag === "valid") {
      expect(releaseEnvelope.envelope.frontier.kind).toBe("holes");
      if (releaseEnvelope.envelope.frontier.kind === "holes") {
        expect(releaseEnvelope.envelope.frontier.pendingProcedure).toEqual({
          kind: "subjectResolution",
        });
      }
    }
    const savedRelease = savedFrontier(release);
    const readyMovementHole = requireHole(savedRelease, "movement");

    const nested = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: savedRelease.resolution.session,
        transaction: savedRelease.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: transactionSubject(release),
          fills: [
            movementWithOpportunityAttack(
              readyMovementHole,
              secondSkeletonId,
              statBlockAttackSubjectForTest(
                session.state,
                secondSkeletonId,
                "Scimitar",
                "actions",
              ),
            ),
          ],
        },
      }),
      "Ready movement with nested Opportunity Attack",
    );
    expect(nested.frontier.kind).toBe("interruptDecision");
    if (nested.frontier.kind !== "interruptDecision") return;
    expect(nested.frontier).not.toHaveProperty("pendingProcedure");
    const nestedEnvelope = battlePendingTransactionEnvelopeForSession(
      nested.transaction,
      nested.resolution.session,
    );
    expect(nestedEnvelope.tag).toBe("valid");
    if (nestedEnvelope.tag === "valid") {
      expect(nestedEnvelope.envelope.frontier.kind).toBe("interruptDecision");
      expect(nestedEnvelope.envelope.frontier).not.toHaveProperty(
        "pendingProcedure",
      );
    }
    if (nested.resolution.envelope.frontier.kind !== "interruptDecision") {
      return;
    }
    expect(nested.resolution.envelope.frontier.trigger).toBe(
      "opportunityAttack",
    );

    const retainedNested = retainBattleRuntimeContinuation(
      nested.resolution.session,
      nested.transaction,
    );
    if (Result.isFailure(retainedNested))
      throw new Error(retainedNested.failure);
    const firstLink = retainedNested.success.checkpointLinks[0];
    if (firstLink === undefined)
      throw new Error("Expected retained interrupt ownership.");
    expect(
      restoreBattleRuntimeContinuation({
        ...structuredClone(retainedNested.success),
        checkpointLinks: [...retainedNested.success.checkpointLinks, firstLink],
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: "A saved interrupt checkpoint has duplicate ownership.",
    });
    expect(
      restoreBattleRuntimeContinuation({
        ...structuredClone(retainedNested.success),
        currentSession: retainedNested.success.sessions.length,
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: "The saved Battle session reference is absent.",
    });
    const retainedRelease = retainBattleRuntimeContinuation(
      savedRelease.resolution.session,
      savedRelease.transaction,
    );
    if (Result.isFailure(retainedRelease))
      throw new Error(retainedRelease.failure);
    const ordinaryFrontier = retainedRelease.success.pending?.frontier;
    const damagedNested = structuredClone(retainedNested.success);
    if (
      ordinaryFrontier?.kind !== "ordinaryHoles" ||
      damagedNested.pending === null
    )
      throw new Error("Expected retained Ready and nested frontiers.");
    expect(
      restoreBattleRuntimeContinuation({
        ...damagedNested,
        pending: { ...damagedNested.pending, frontier: ordinaryFrontier },
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure:
        "The saved transaction no longer has a derivable input frontier; deployment investigation is required.",
    });
    const restoredNested = savedFrontier(nested);
    const originalNext = settledByDeclining(nested, secondSkeletonId);
    const afterNested = settledByDeclining(restoredNested, secondSkeletonId);
    expect(afterNested.tag).toBe(originalNext.tag);
    expect(afterNested.resolution.session.state).toEqual(
      originalNext.resolution.session.state,
    );
    expect(afterNested.resolution.envelope).toEqual(
      originalNext.resolution.envelope,
    );
    expect(afterNested.tag).toBe("needsHoles");
    if (afterNested.tag !== "needsHoles") return;
    expect(afterNested.frontier.kind).toBe("interruptDecision");
    if (afterNested.resolution.envelope.frontier.kind !== "interruptDecision") {
      return;
    }
    const afterNestedEnvelope = battlePendingTransactionEnvelopeForSession(
      afterNested.transaction,
      afterNested.resolution.session,
    );
    expect(afterNestedEnvelope.tag).toBe("valid");
    if (afterNestedEnvelope.tag === "valid") {
      expect(afterNestedEnvelope.envelope.frontier.kind).toBe(
        "interruptDecision",
      );
      expect(afterNestedEnvelope.envelope.frontier).not.toHaveProperty(
        "pendingProcedure",
      );
    }
    expect(afterNested.resolution.envelope.frontier.trigger).toBe(
      "opportunityAttack",
    );
    const afterNestedFrontier = requireInterruptFrontier(
      afterNested.frontier,
      "after nested decline",
    );
    expect(
      afterNestedFrontier.choices.filter(
        (choice) =>
          choice.kind === "nestedProcedure" &&
          choice.subject.command === "opportunityAttack" &&
          choice.subject.reactorId === skeletonId,
      ),
    ).toHaveLength(1);
    expect(
      afterNestedFrontier.choices.some(
        (choice) =>
          choice.kind === "nestedProcedure" &&
          choice.subject.command === "opportunityAttack" &&
          choice.subject.reactorId === skeletonId,
      ),
    ).toBe(true);
    expect(
      afterNestedFrontier.choices.some(
        (choice) =>
          choice.kind === "nestedProcedure" &&
          choice.subject.command === "releaseReadiedMovement",
      ),
    ).toBe(false);
    const refreshedParent = battlePendingTransactionView(
      afterNested.transaction,
    );
    expect(Option.isSome(refreshedParent)).toBe(true);
    if (Option.isSome(refreshedParent)) {
      expect(refreshedParent.value.subject).toEqual(outerSubject);
      expect(refreshedParent.value.fills).toHaveLength(1);
    }

    const settled = settledByDeclining(savedFrontier(afterNested), skeletonId);
    expect(settled.tag).toBe("settled");
    if (settled.tag === "settled") {
      expect(settled.resolution.session.state.interruptStack).toEqual([]);
      expect(settled.resolution.envelope.frontier.kind).toBe("acts");
    }
  });

  test("keeps a grandparent checkpoint owner when a Ready overlay closes its parent", () => {
    const readySession = readyMovementSession();
    const heldResponse = readySession.state.readiedResponses.get(fighterId);
    if (heldResponse === undefined) {
      throw new Error("Expected the Fighter Ready response.");
    }
    const session = battleRuntimeSessionWithState(readySession, {
      ...readySession.state,
      readiedResponses: new Map(readySession.state.readiedResponses).set(
        secondSkeletonId,
        heldResponse,
      ),
    });
    const outerSubject = moveSubjectFor(session, goblinId);
    const initial = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: outerSubject,
          fills: [],
        },
      }),
      "initial outer Move",
    );
    const outerMovement = movementWithOpportunityAttack(
      requireHole(initial, "movement"),
      skeletonId,
      statBlockAttackSubjectForTest(
        session.state,
        skeletonId,
        "Shortsword",
        "actions",
      ),
    );
    const outerInterrupt = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: initial.resolution.session,
        transaction: initial.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: outerSubject,
          fills: [outerMovement],
        },
      }),
      "outer Move with Opportunity Attack",
    );
    const firstReportSubject = {
      tag: "runtimeCommand" as const,
      actorId: goblinId,
      command: "reportReadyTrigger" as const,
      readiedActorId: fighterId,
    };
    const firstReport = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: outerInterrupt.resolution.session,
        transaction: outerInterrupt.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: firstReportSubject,
          fills: [],
        },
      }),
      "first Ready trigger report",
    );
    expect(firstReport.frontier.kind).toBe("interruptDecision");
    const firstReportFrontier = requireInterruptFrontier(
      firstReport.frontier,
      "first Ready trigger report",
    );
    const firstReportChoice = firstReportFrontier.choices.find(
      (choice) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "releaseReadiedMovement",
    );
    if (
      firstReportChoice?.kind !== "nestedProcedure" ||
      firstReportChoice.subject.command !== "releaseReadiedMovement"
    ) {
      throw new Error("Expected the first Ready movement release choice.");
    }
    const released = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: firstReport.resolution.session,
        transaction: firstReport.transaction,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            requireHole(firstReport, "interruptDecision"),
            {
              kind: "resolve",
              responderId: fighterId,
              choice: {
                kind: "releaseReadiedMovement",
                fills: [],
              },
            },
          ),
        },
      }),
      "first Ready movement release",
    );
    const nestedMovement = movementWithOpportunityAttack(
      requireHole(released, "movement"),
      secondSkeletonId,
      statBlockAttackSubjectForTest(
        session.state,
        secondSkeletonId,
        "Scimitar",
        "actions",
      ),
    );
    const nested = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: released.resolution.session,
        transaction: released.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: transactionSubject(released),
          fills: [nestedMovement],
        },
      }),
      "nested Ready movement Opportunity Attack",
    );
    const secondReportSubject = {
      tag: "runtimeCommand" as const,
      actorId: goblinId,
      command: "reportReadyTrigger" as const,
      readiedActorId: secondSkeletonId,
    };
    const secondReport = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: nested.resolution.session,
        transaction: nested.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: secondReportSubject,
          fills: [],
        },
      }),
      "second Ready trigger report",
    );
    expect(secondReport.frontier.kind).toBe("interruptDecision");
    const secondReportFrontier = requireInterruptFrontier(
      secondReport.frontier,
      "second Ready trigger report",
    );
    const secondReportChoice = secondReportFrontier.choices.find(
      (choice) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "releaseReadiedMovement",
    );
    if (
      secondReportChoice?.kind !== "nestedProcedure" ||
      secondReportChoice.subject.command !== "releaseReadiedMovement"
    ) {
      throw new Error("Expected the second Ready movement release choice.");
    }
    const secondReleased = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: secondReport.resolution.session,
        transaction: secondReport.transaction,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            requireHole(secondReport, "interruptDecision"),
            {
              kind: "resolve",
              responderId: secondSkeletonId,
              choice: {
                kind: "releaseReadiedMovement",
                fills: [],
              },
            },
          ),
        },
      }),
      "second Ready movement release",
    );
    const exposed = requireNeedsHoles(
      settleBattleRuntimeTransaction({
        session: secondReleased.resolution.session,
        transaction: secondReleased.transaction,
        operation: {
          kind: "ordinarySubject",
          subject: transactionSubject(secondReleased),
          fills: [
            movementWithoutOpportunityAttacks(
              requireHole(secondReleased, "movement"),
            ),
          ],
        },
      }),
      "second Ready movement completion",
    );

    expect(transactionSubject(exposed)).toEqual(outerSubject);
    expect(exposed.frontier.kind).toBe("interruptDecision");
    expect(
      currentInterruptCheckpoint(exposed.resolution.session.state)?.trigger,
    ).toBe("opportunityAttack");
    const exposedTransactionView = battlePendingTransactionView(
      exposed.transaction,
    );
    expect(Option.isSome(exposedTransactionView)).toBe(true);
    if (Option.isSome(exposedTransactionView)) {
      expect(exposedTransactionView.value).toMatchObject({
        subject: outerSubject,
        fills: [outerMovement],
        frontier: {
          kind: "interruptDecision",
          decisionHole: {
            kind: "interruptDecision",
            trigger: "opportunityAttack",
          },
        },
      });
      if (exposedTransactionView.value.frontier.kind === "interruptDecision") {
        expect(
          "pendingProcedure" in exposedTransactionView.value.frontier,
        ).toBe(false);
      }
    }
    const exposedFrontier = requireInterruptFrontier(
      exposed.frontier,
      "grandparent checkpoint",
    );
    expect(
      exposedFrontier.choices.some(
        (choice) =>
          choice.kind === "nestedProcedure" &&
          choice.subject.command === "releaseReadiedMovement",
      ),
    ).toBe(false);

    const settled = settledByDeclining(exposed, skeletonId);
    expect(settled.tag).toBe("settled");
    if (settled.tag === "settled") {
      expect(settled.resolution.session.state.interruptStack).toEqual([]);
      expect(settled.resolution.envelope.frontier.kind).toBe("acts");
    }
  });
});

function heroicInspirationOf(state: BattleState, id: CombatantId) {
  const creature = state.combatants.get(id);
  return creature?.origin.kind === "character"
    ? creature.origin.heroicInspiration
    : undefined;
}
