import { describe, expect, test } from "vitest";
import { Effect, Option, Result } from "effect";
import {
  discoverBattleActs,
  restoreAuthoredStatBlockExecutionAdmission,
  settleBattleRuntimeTransaction,
  snapshotBattle,
} from "@dnd/battle-runtime";
import { createMcpPlaySessionRoot } from "./composition-root.ts";
import { decodeDiceSeed } from "./dice-sampling-service.ts";
import { handleToolCall } from "./server.ts";
import {
  encodePlaySessionContinuation,
  decodePlaySessionContinuation,
  parseContinuationGraph,
} from "./play-session-continuation-codec.ts";

const seedResult = decodeDiceSeed([
  "12345678",
  "87654321",
  "11223344",
  "55667788",
]);
if (Result.isFailure(seedResult)) throw new Error(seedResult.failure.message);
const seed = seedResult.success;

function value<A, E>(result: Result.Result<A, E>): A {
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  return result.success;
}

describe("canonical Play Session continuation codec", () => {
  test("resumes the actual random stream without replaying a command", async () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    await Effect.runPromise(
      root.diceSampling.sample([{ dice: 2, dieSize: 20 }]),
    );
    const graph = value(encodePlaySessionContinuation(root));
    const restored = value(
      decodePlaySessionContinuation(
        root,
        seed,
        value(parseContinuationGraph(JSON.parse(JSON.stringify(graph)))),
      ),
    );
    expect(
      await Effect.runPromise(
        restored.diceSampling.sample([{ dice: 3, dieSize: 6 }]),
      ),
    ).toEqual(
      await Effect.runPromise(
        root.diceSampling.sample([{ dice: 3, dieSize: 6 }]),
      ),
    );
  });

  test("retains an unanswered Battle selection and its cancellation identity", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const started = handleToolCall(root, "start_battle", {
      battleId: "synthetic-continuation-codec",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: ["first", "second"].map((combatantId, index) => ({
        kind: "statBlock",
        statBlockId: "stat_block_goblin_warrior",
        combatantId,
        initiative: 20 - index,
        ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
        admissionSource: { kind: "encounterParticipant" },
      })),
    });
    expect("isError" in started && started.isError).not.toBe(true);
    const session = root.sessionStore.battleSession;
    if (session === null) throw new Error("Expected an active Battle.");
    const act = discoverBattleActs(session)[0];
    if (act === undefined) throw new Error("Expected a Battle act.");
    const pending = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject: act.subject, fills: [] },
      statBlockCatalog: root.battleStatBlockExecutionCatalog,
    });
    expect(pending.tag).toBe("needsHoles");
    value(root.sessionStore.storeBattleTransactionResult(session, pending));
    const selection = root.sessionStore.getPendingBattleSelection();
    if (selection === null) throw new Error("Expected a pending selection.");
    const before = handleToolCall(root, "read_battle_state", {});
    const graph = value(encodePlaySessionContinuation(root));
    const restored = value(
      decodePlaySessionContinuation(
        root,
        seed,
        value(parseContinuationGraph(JSON.parse(JSON.stringify(graph)))),
      ),
    );
    expect(handleToolCall(restored, "read_battle_state", {})).toEqual(before);
    expect(restored.sessionStore.getPendingBattleSelection()?.selectionId).toBe(
      selection.selectionId,
    );
    const cancelled = handleToolCall(restored, "cancel_battle_action", {
      expectedSelectionId: selection.selectionId,
    });
    expect("isError" in cancelled && cancelled.isError).not.toBe(true);
  });

  test("retains the Oni's self-only Invisibility before and after the cast", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const started = handleToolCall(root, "start_battle", {
      battleId: "oni-invisibility-continuation",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "statBlock",
          statBlockId: "stat_block_oni",
          combatantId: "oni",
          initiative: 20,
          ammunitionStocks: [],
          admissionSource: { kind: "encounterParticipant" },
        },
        {
          kind: "statBlock",
          statBlockId: "stat_block_goblin_warrior",
          combatantId: "other",
          initiative: 10,
          ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
          admissionSource: { kind: "encounterParticipant" },
        },
      ],
    });
    expect("isError" in started && started.isError).not.toBe(true);

    function sessionOf(activeRoot: typeof root) {
      const session = activeRoot.sessionStore.battleSession;
      if (session === null) throw new Error("Expected an active Oni Battle.");
      return session;
    }

    function restore(activeRoot: typeof root) {
      const before = snapshotBattle(sessionOf(activeRoot).state);
      const beforeRead = handleToolCall(activeRoot, "read_battle_state", {});
      const graph = value(encodePlaySessionContinuation(activeRoot));
      const restored = value(
        decodePlaySessionContinuation(
          activeRoot,
          seed,
          value(parseContinuationGraph(JSON.parse(JSON.stringify(graph)))),
        ),
      );
      expect(snapshotBattle(sessionOf(restored).state)).toEqual(before);
      expect(handleToolCall(restored, "read_battle_state", {})).toEqual(
        beforeRead,
      );
      return restored;
    }

    function oniOf(activeRoot: typeof root) {
      const oni = snapshotBattle(sessionOf(activeRoot).state).combatants.find(
        ({ combatantId }) => combatantId === "oni",
      );
      if (oni?.origin.kind !== "statBlock")
        throw new Error("Expected the authored Oni binding.");
      return { ...oni, origin: oni.origin };
    }

    function invisibility(activeRoot: typeof root) {
      return discoverBattleActs(sessionOf(activeRoot)).find(
        ({ subject, presentation }) =>
          subject.tag === "bonusActionSpell" &&
          subject.actorId === "oni" &&
          presentation.kind === "spell" &&
          presentation.invocation.spellId === "invisibility",
      );
    }

    const originalCast = invisibility(root);
    if (originalCast?.subject.tag !== "bonusActionSpell")
      throw new Error("Expected the Oni's Invisibility Bonus Action.");
    const { actorId, procedureRef } = originalCast.subject;
    expect(originalCast.initialHoles).toEqual([]);

    function expectAuthoredRebind(activeRoot: typeof root) {
      const { statBlockId, execution } = oniOf(activeRoot).origin;
      const authoredOni = Option.getOrThrow(
        activeRoot.statBlockCatalog.getStatBlock(statBlockId),
      );
      expect(
        Result.isSuccess(
          restoreAuthoredStatBlockExecutionAdmission({
            state: sessionOf(activeRoot).state,
            actorId,
            statBlock: authoredOni,
            unitCatalog: activeRoot.unitLibrary,
            snapshot: execution,
          }),
        ),
      ).toBe(true);
    }

    const beforeCast = restore(root);
    expect(invisibility(beforeCast)).toEqual(originalCast);
    expectAuthoredRebind(beforeCast);
    const before = snapshotBattle(sessionOf(beforeCast).state);
    const binding = oniOf(beforeCast).origin.execution;
    expect(before.turn.bonusActionQuotaAvailable).toBe(true);

    const cast = handleToolCall(beforeCast, "resolve_battle_act", {
      subject: originalCast.subject,
    });
    expect("isError" in cast && cast.isError).not.toBe(true);
    const after = snapshotBattle(sessionOf(beforeCast).state);
    expect(after.turn.bonusActionQuotaAvailable).toBe(false);
    expect(after.turn.actionResources).toEqual(before.turn.actionResources);
    expect(after.turn.spellSlotUsesThisTurn).toEqual(
      before.turn.spellSlotUsesThisTurn,
    );
    const caster = oniOf(beforeCast);
    expect(caster.origin.execution).toEqual(binding);
    expect(caster.conditions).toContain("invisible");
    expect(caster.concentrating).toBe(true);
    expect(
      before.combatants.find(({ combatantId }) => combatantId === "other"),
    ).toBeDefined();
    expect(
      after.combatants.find(({ combatantId }) => combatantId === "other"),
    ).toEqual(
      before.combatants.find(({ combatantId }) => combatantId === "other"),
    );

    const afterCast = restore(beforeCast);
    expectAuthoredRebind(afterCast);
    expect(
      sessionOf(afterCast).state.combatants.get(actorId)?.concentration,
    ).toMatchObject({ sourceProcedureRef: procedureRef });
    expect(invisibility(afterCast)).toBeUndefined();
    const end = discoverBattleActs(sessionOf(afterCast)).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.actorId === "oni" &&
        subject.command === "endConcentration",
    );
    if (end === undefined)
      throw new Error("Expected the restored Oni's End Concentration action.");
    const ended = handleToolCall(afterCast, "resolve_battle_act", {
      subject: end.subject,
    });
    expect("isError" in ended && ended.isError).not.toBe(true);
    const endedCaster = oniOf(afterCast);
    expect(endedCaster.conditions).not.toContain("invisible");
    expect(endedCaster.concentrating).toBe(false);
    expect(snapshotBattle(sessionOf(afterCast).state).turn).toEqual(after.turn);
  });

  test("rejects malformed canonical state and absent graph references", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const graph = value(encodePlaySessionContinuation(root));
    expect(
      Result.isFailure(
        parseContinuationGraph({ ...graph, unrecognized: true }),
      ),
    ).toBe(true);
    const malformed = {
      ...graph,
      nodes: graph.nodes.map((node) =>
        node.kind === "bigint" ? { ...node, value: "-1" } : node,
      ),
    };
    expect(
      Result.isFailure(decodePlaySessionContinuation(root, seed, malformed)),
    ).toBe(true);
    expect(
      Result.isFailure(
        decodePlaySessionContinuation(root, seed, {
          ...graph,
          root: graph.nodes.length,
        }),
      ),
    ).toBe(true);
  });
});
