// Boundary probe, not a migrated weapon resolver: native code opens the real
// K9 defense window, then the existing Core executor tries to own its return.
import { afterEach, expect, test, vi } from "vitest";
import * as transactions from "./battle-runtime-transaction.ts";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import type { BattleResolutionResult } from "./battle-state-execution.ts";
import { resolveOpportunityAttackCommand } from "./battle-reducer/opportunity-attacks.ts";
import { resolveOrderedHit } from "./ordered-hit.ts";
import {
  coreWaitRemainsOpen,
  matchesCoreWaitOuter,
  matchesCoreWaitWindow,
  type CoreWaitBinding,
} from "./battle-core-wait.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import { interruptCheckpointIdentity } from "./battle-reducer/interrupt-checkpoint-identity.ts";
import {
  executeCandidateAttack,
  type CandidateAttackRequest,
  type CandidateAttackDefenseReturn,
} from "./lab1349-paid-owner/candidate-attack-execution.ts";
import {
  A,
  B,
  battleOf,
  longsword,
  person,
  slotsSpent,
  spells,
} from "./hunt-reactions-table.test-support.ts";

const implementationId = "lab1349/readied-weapon-boundary-probe";

function k9() {
  const table = battleOf(
    false,
    person(A, 40, 30, longsword),
    person(B, 30, 30, spells(["shield", "magic_missile"], 1, ["fire_bolt"])),
  );
  table.ready(A, ({ kind }) => kind === "attack");
  table.endTurn(A);
  table.walk(B, 10);
  table.trigger(B, A);
  table.take(A, "releaseReadiedAttack", { targetId: B });
  return table;
}

afterEach(() => vi.restoreAllMocks());

test("native K9 reaches Shield, keeps the original roll and resumes the turn", () => {
  const table = k9();
  table.roll(14);
  expect(table.window().decisionHole.trigger).toBe("attackHit");
  table.take(B, "castTriggeredReactionSpell");
  table.walk(B, 20);
  expect(
    table.log.filter((question) => question === "attackRoll"),
  ).toHaveLength(1);
  expect([table.asks(), table.hp(B), slotsSpent(table, B)]).toEqual([
    "nothing",
    30,
    1,
  ]);
});

test("the selected weapon binds its real defense to the exact Core owner", () => {
  const settleNative = transactions.settleBattleRuntimeTransaction;
  const observations: string[] = [];
  let nativeWindow: BattleResolutionResult | undefined;
  let completedWindow: BattleResolutionResult | undefined;
  const resolve: BattleProcedureRoute["resolve"] = ({
    input,
    interruptRouteOptions,
  }) => {
    const subject = input.subject;
    if (
      subject.tag !== "runtimeCommand" ||
      subject.command !== "releaseReadiedAttack"
    )
      throw new Error("Expected the admitted readied weapon attack.");
    observations.push("admitted weapon");
    const native = resolveOpportunityAttackCommand({
      ...input,
      subject,
      ...(interruptRouteOptions.handledInterruptOccurrence === undefined
        ? {}
        : {
            handledInterruptTrigger:
              interruptRouteOptions.handledInterruptOccurrence.trigger,
          }),
      ...(interruptRouteOptions.pendingAttackDamageReductions === undefined
        ? {}
        : {
            pendingAttackDamageReductions:
              interruptRouteOptions.pendingAttackDamageReductions,
          }),
    });
    if (
      native.tag !== "needsHoles" ||
      native.frontier.kind !== "interruptDecision"
    )
      return native;
    nativeWindow = native;
    observations.push("native defense");
    const program = resolveOrderedHit<
      CandidateAttackRequest,
      void,
      BattleResolutionResult
    >({
      *roll() {},
      *wouldHit() {
        return true;
      },
      *defend() {
        observations.push("Core waits");
        const returned = (yield {
          kind: "awaitNativeWindow",
          result: native,
          returns: "attackDefense",
        }) as CandidateAttackDefenseReturn;
        completedWindow = returned.native;
        observations.push("Core resumed");
      },
      *miss() {
        throw new Error("The probe supplied an already-open hit window.");
      },
      *items() {
        return [];
      },
      *order() {
        throw new Error("The boundary probe has no hit items.");
      },
      *finish() {
        if (completedWindow === undefined)
          throw new Error("Expected the actual native return.");
        return completedWindow;
      },
    });
    return executeCandidateAttack(program, input.state, () => {
      throw new Error("The boundary probe must not apply damage.");
    });
  };
  vi.spyOn(transactions, "settleBattleRuntimeTransaction").mockImplementation(
    (input) =>
      settleNative({
        ...input,
        interruptProcedureDeployment: {
          selectOfferedInterruptProcedure: (subject) =>
            subject.tag === "runtimeCommand" &&
            subject.command === "releaseReadiedAttack"
              ? implementationId
              : undefined,
          dependencies: new Map([[implementationId, resolve]]),
        },
      }),
  );
  const table = k9();
  expect(table.asks()).toBe("attackRoll");
  table.roll(14);
  expect(table.window().decisionHole.trigger).toBe("attackHit");
  expect(nativeWindow).toMatchObject({
    tag: "needsHoles",
    frontier: {
      kind: "interruptDecision",
      decisionHole: { trigger: "attackHit" },
    },
  });
  expect(observations).toContain("admitted weapon");
  expect(observations).toContain("native defense");
  expect(observations).toContain("Core waits");
  expect(observations.indexOf("Core waits")).toBe(
    observations.indexOf("native defense") + 1,
  );
  expect(table.hp(B)).toBe(30);
  if (nativeWindow?.tag !== "needsHoles")
    throw new Error("Expected the real native window.");
  const native = currentInterruptCheckpoint(nativeWindow.state);
  const outer = nativeWindow.state.interruptStack
    .flatMap((entry) =>
      entry.kind === "interruptCheckpoint" ? [entry.frame] : [],
    )
    .find((frame) => frame.activeInterrupt?.procedureRouteId !== undefined);
  const active = outer?.activeInterrupt;
  if (
    native === null ||
    outer === undefined ||
    active?.procedureRouteId === undefined
  )
    throw new Error("Expected both admitted checkpoints.");
  const binding: CoreWaitBinding = {
    routeId: active.procedureRouteId,
    subject: active.subject,
    outerCheckpoint: interruptCheckpointIdentity(outer),
    nativeCheckpoint: interruptCheckpointIdentity(native),
    window: "attackHit",
  };
  expect(matchesCoreWaitOuter(outer, binding)).toBe(true);
  expect(matchesCoreWaitWindow(native, binding)).toBe(true);
  expect(coreWaitRemainsOpen(nativeWindow.state, binding)).toBe(true);
  expect(
    matchesCoreWaitOuter(outer, {
      ...binding,
      routeId: `${binding.routeId}/other`,
    }),
  ).toBe(false);
  expect(
    matchesCoreWaitOuter(outer, {
      ...binding,
      outerCheckpoint: binding.nativeCheckpoint,
    }),
  ).toBe(false);
  expect(
    matchesCoreWaitWindow(native, {
      ...binding,
      nativeCheckpoint: binding.outerCheckpoint,
    }),
  ).toBe(false);
  // The caller chooses a completed native result or a defense result.
  // The native continuation representation does not grant call ownership.
  expect(
    matchesCoreWaitWindow(native, { ...binding, window: "resolved" }),
  ).toBe(true);
  const subject = binding.subject;
  if (
    subject.tag !== "runtimeCommand" ||
    subject.command !== "releaseReadiedAttack"
  )
    throw new Error("Expected the actual admitted weapon subject.");
  const other = { ...binding, subject: { ...subject, targetId: A } };
  expect(matchesCoreWaitOuter(outer, other)).toBe(false);
  expect(matchesCoreWaitWindow(native, other)).toBe(false);
});
