import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { Result } from "effect";
import { expect } from "vitest";

import {
  booleanField,
  defineDriver,
  focusedMbtMaxSteps,
  mbtSpecPath,
  mbtTraceCount,
  numberFromQuintInt,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  run,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import type { BattleRuntimeSession } from "./battle-runtime-context.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { BattleProcedureExecutionRef, CombatantId } from "./identity.ts";
import type { BattleFill, BattleState } from "./battle-state-execution.ts";
import {
  concentrationSavingThrowFill,
  interruptDecisionFill,
} from "./battle-runtime.test-support.ts";

type ParityInput = {
  readonly opening: BattleRuntimeSession;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly primaryId: CombatantId;
  readonly secondaryId: CombatantId;
  readonly feature: BattleProcedureExecutionRef;
};

function reactionWindow(
  result: BattleRuntimeTransactionResult,
  responderId: CombatantId,
) {
  if (
    result.tag !== "needsHoles" ||
    result.resolution.envelope.frontier.kind !== "interruptDecision"
  )
    throw new Error("Expected the actual after-damage Reaction.");
  const { decisionHole } = result.resolution.envelope.frontier;
  expect(decisionHole.eligibleResponders).toEqual([responderId]);
  return {
    session: result.resolution.session,
    transaction: result.transaction,
    operation: {
      kind: "interruptDecision" as const,
      fill: interruptDecisionFill(decisionHole, {
        kind: "decline",
        responderId,
      }),
    },
  };
}

function answerSecondaryConcentration(
  result: BattleRuntimeTransactionResult,
  responderId: CombatantId,
  subject: BattleSubject,
) {
  if (
    result.tag !== "needsHoles" ||
    result.resolution.envelope.frontier.kind !== "holes"
  )
    throw new Error("Expected the secondary Concentration frontier.");
  const hole = result.resolution.envelope.frontier.holes.find(
    (candidate) => candidate.kind === "concentrationSavingThrow",
  );
  if (hole === undefined)
    throw new Error("Expected the actual secondary Concentration hole.");
  const { session } = result.resolution;
  expect(session.state.combatants.get(responderId)?.hp).toBe(20);
  return reactionWindow(
    settleBattleRuntimeTransaction({
      session,
      transaction: result.transaction,
      operation: {
        kind: "ordinarySubject",
        subject,
        fills: [concentrationSavingThrowFill(hole, false)],
      },
    }),
    responderId,
  );
}

function resumePrimary(
  window: ReturnType<typeof reactionWindow>,
  expectedSecondary: CombatantId,
  subject: BattleSubject,
) {
  const saved = retainBattleRuntimeContinuation(
    window.session,
    window.transaction,
  );
  if (Result.isFailure(saved)) throw new Error(saved.failure);
  const contradictory = structuredClone(saved.success);
  const checkpoint =
    contradictory.sessions[
      contradictory.currentSession
    ]?.state.interruptStack.at(-1);
  if (
    checkpoint?.kind !== "interruptCheckpoint" ||
    checkpoint.frame.continuation.kind !== "actionJournal"
  )
    throw new Error(
      "Expected the attack's journal in the Reaction window on its damage.",
    );
  // The journal's marked damage goes to the attack's own target instead.
  const { journal } = checkpoint.frame.continuation;
  const [attacked, marked] = journal.fills.filter(
    (fill) => fill.kind === "targetChoice",
  );
  if (attacked === undefined || marked?.value !== expectedSecondary)
    throw new Error("Expected the journal's answer to the marked target.");
  Object.assign(journal, {
    fills: journal.fills.map((fill) =>
      fill === marked ? { ...marked, value: attacked.value } : fill,
    ),
  });
  const rejected = restoreBattleRuntimeContinuation(contradictory);
  expect(Result.isFailure(rejected) && rejected.failure).toBe(
    "Saved pending Battle transaction differs from its replayed predecessor.",
  );
  const resumed = restoreBattleRuntimeContinuation(
    structuredClone(saved.success),
  );
  if (Result.isFailure(resumed)) throw new Error(resumed.failure);
  if (resumed.success.transaction === null)
    throw new Error("Expected the current restored transaction.");
  const continued = answerSecondaryConcentration(
    settleBattleRuntimeTransaction({
      ...resumed.success,
      operation: window.operation,
    }),
    expectedSecondary,
    subject,
  );
  const direct = answerSecondaryConcentration(
    settleBattleRuntimeTransaction(window),
    expectedSecondary,
    subject,
  );
  expect(continued.session.state).toEqual(direct.session.state);
  return continued;
}

function rejectStalePrimary(
  primary: ReturnType<typeof reactionWindow>,
  secondary: ReturnType<typeof reactionWindow>,
): void {
  const result = settleBattleRuntimeTransaction({
    ...secondary,
    operation: primary.operation,
  });
  if (result.tag !== "invalid")
    throw new Error("Expected stale primary Reaction Hole rejection.");
  expect(result.transaction).toBe(secondary.transaction);
  expect(result.resolution.session.state).toBe(secondary.session.state);
}

function project(
  input: ParityInput,
  state: BattleState,
  index: number,
  window: string,
) {
  return {
    index,
    primaryHp: Number(state.combatants.get(input.primaryId)?.hp),
    secondaryHp: Number(state.combatants.get(input.secondaryId)?.hp),
    attackPaid: !canSpendAction(state.currentTurnResources, "attack"),
    featureSpent:
      state.currentTurnResources.markedDamageSecondaryTargetUses?.includes(
        input.feature,
      ) ?? false,
    window,
  };
}

const driverSchema = {
  init: {},
  doOpenPrimaryReaction: {},
  doRestoreAndOpenSecondaryReaction: {},
  doRejectStalePrimaryAnswer: {},
  doCloseSecondaryReaction: {},
  step: {},
} as const;

function createDriver(
  input: ParityInput,
  onFinish: (state: BattleState) => void,
) {
  return defineDriver(driverSchema, () => {
    let primary: ReturnType<typeof reactionWindow> | undefined;
    let secondary: ReturnType<typeof reactionWindow> | undefined;
    let projection = project(input, input.opening.state, 0, "NoWindow");
    return {
      init() {
        primary = undefined;
        secondary = undefined;
        projection = project(input, input.opening.state, 0, "NoWindow");
      },
      doOpenPrimaryReaction() {
        primary = reactionWindow(
          settleBattleRuntimeTransaction({
            session: input.opening,
            transaction: null,
            operation: {
              kind: "ordinarySubject",
              subject: input.subject,
              fills: input.fills,
            },
          }),
          input.primaryId,
        );
        projection = project(
          input,
          primary.session.state,
          1,
          "PrimaryReaction",
        );
      },
      doRestoreAndOpenSecondaryReaction() {
        if (primary === undefined)
          throw new Error("Expected the retained primary Reaction.");
        secondary = resumePrimary(primary, input.secondaryId, input.subject);
        projection = project(
          input,
          secondary.session.state,
          2,
          "SecondaryReaction",
        );
      },
      doRejectStalePrimaryAnswer() {
        if (primary === undefined || secondary === undefined)
          throw new Error("Expected both Reaction capabilities.");
        rejectStalePrimary(primary, secondary);
        projection = project(
          input,
          secondary.session.state,
          3,
          "SecondaryReaction",
        );
      },
      doCloseSecondaryReaction() {
        if (secondary === undefined)
          throw new Error("Expected the secondary Reaction.");
        const result = settleBattleRuntimeTransaction(secondary);
        if (result.tag !== "settled")
          throw new Error("Expected a settled marked attack.");
        projection = project(input, result.session.state, 4, "Finished");
        onFinish(result.session.state);
      },
      step() {},
      getState: () => projection,
    };
  });
}

function normalizeQuintState(raw: unknown) {
  const outer = quintStateRecord(raw);
  const state = quintRecordField(outer, "qState");
  return {
    index: numberFromQuintInt(outer["qIndex"], "qIndex"),
    primaryHp: numberFromQuintInt(state["primaryHp"], "primaryHp"),
    secondaryHp: numberFromQuintInt(state["secondaryHp"], "secondaryHp"),
    attackPaid: booleanField(state, "attackPaid"),
    featureSpent: booleanField(state, "featureSpent"),
    window: quintVariantTag(state["window"], "window"),
  };
}

export async function replayMarkedSecondaryDamage(
  input: ParityInput,
): Promise<BattleState> {
  let finished: BattleState | undefined;
  await run({
    spec: mbtSpecPath(
      import.meta.dirname,
      "battle-runtime-marked-secondary-damage.mbt.qnt",
    ),
    init: "init",
    step: "step",
    driver: createDriver(input, (state) => {
      finished = state;
    }),
    backend: "typescript",
    nTraces: mbtTraceCount(),
    maxSteps: focusedMbtMaxSteps(4),
    stateCheck: stateCheck(normalizeQuintState, (runtime, quint) => {
      expect(runtime).toEqual(quint);
      return true;
    }),
  });
  if (finished === undefined)
    throw new Error("Expected complete marked secondary damage replay.");
  return finished;
}
