import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import { spellBattle } from "../../battle-runtime/src/unit-profile-admission-spell-battle.test-support.ts";
import { battleToolNames } from "./battle-tool-input.ts";
import { CharacterSessionQueryOutputSchema } from "./character-session-query-tool-output.ts";
import { characterToolNames } from "./character-tool-input.ts";
import {
  createMcpApplicationServices,
  createMcpPlaySessionRoot,
} from "./composition-root.ts";
import { adminMirrorSessionId } from "./admin-mirror-contract.ts";
import {
  McpSessionSummarySchema,
  type McpSessionSummary,
} from "./session-snapshot-output.ts";
import { handleToolCall } from "./server.ts";
import {
  createLocalPlaySessionRequestIdentity,
  handleCreatePlaySession,
  nextOperationsFrom,
  unresolvedInputsFrom,
} from "./play-session-protocol.ts";
import {
  createPlaySessionRegistry,
  decodePlaySessionId,
  PlaySessionIdSchema,
} from "./play-session.ts";
import { availablePlaySessionEnvelope } from "./play-session-envelope.ts";
import { playSessionToolNames } from "./play-session-tool-contract.ts";
import { jsonContentPayload } from "./tool-content.ts";

const PLAY_SESSION_ID = Schema.decodeUnknownSync(PlaySessionIdSchema)(
  "play-session:00000000-0000-4000-8000-000000000000",
);

/** What the host reads after this operation gave this result. */
function sessionAnswer(
  root: ReturnType<typeof createMcpPlaySessionRoot>,
  operationName: Parameters<
    typeof availablePlaySessionEnvelope
  >[0]["operationName"],
  operationResult: unknown,
): unknown {
  const answer = availablePlaySessionEnvelope({
    playSessionId: PLAY_SESSION_ID,
    operationName,
    operationResult,
    projection: root.sessionStore.snapshot(),
    tenure: { tag: "ephemeral", persistence: "processLifetime" },
  });
  return "structuredContent" in answer ? answer.structuredContent : undefined;
}

describe("Play Session operation projection", () => {
  test("returns a typed issue when a success payload drifts from its operation schema", () => {
    expect(
      unresolvedInputsFrom(characterToolNames.createCharacterDraft, {}),
    ).toMatchObject({
      _tag: "Failure",
      failure: { tag: "operationProjectionDecodeIssue" },
    });
  });

  test("keeps Play Session collision details out of the public creation error", () => {
    const decoded = decodePlaySessionId(
      "play-session:00000000-0000-4000-8000-000000000000",
    );
    if (Result.isFailure(decoded)) throw new Error(decoded.failure);
    const applicationServices = createMcpApplicationServices();
    const registry = createPlaySessionRegistry({
      createRoot: (playSessionId) =>
        createMcpPlaySessionRoot(
          applicationServices,
          adminMirrorSessionId(playSessionId),
        ),
      playSessionIdFactory: () => decoded.success,
    });

    expect(Result.isSuccess(registry.create({ tag: "localProcess" }))).toBe(
      true,
    );
    const publicFailure = handleCreatePlaySession(
      registry,
      undefined,
      createLocalPlaySessionRequestIdentity(),
    );

    expect(publicFailure.isError).toBe(true);
    expect(jsonContentPayload(publicFailure)).toEqual({
      error: "Unable to create a Play Session.",
      details: { code: "PLAY_SESSION_CREATION_FAILED" },
    });
    expect(JSON.stringify(publicFailure)).not.toContain("collision");
  });

  test("does not treat Character Session qRoute metadata as Battle holes", () => {
    const session = activeBattleSummary();
    if (session === undefined) return;

    const queryOutput = {
      characterId: "character:ritual-wizard",
      query: {
        kind: "spellInvocation" as const,
        projection: {
          tag: "rejected" as const,
          issue: {
            tag: "characterSheetIssue" as const,
            message: "The ritual projection was rejected.",
          },
          qRoute: [
            {
              kind: "retainCharacterSheetSelectedReferences" as const,
              subject: "selectedReferenceProjection" as const,
              owner: "selectedReference" as const,
            },
            {
              kind: "resolveCharacterSheetSubject" as const,
              subject: "spellResource" as const,
              fill: "projectionSelection" as const,
              holes: ["projectionChoice" as const],
              owner: "selectedReference" as const,
            },
          ],
        },
      },
      session,
    };
    const decoded = Schema.decodeUnknownResult(
      CharacterSessionQueryOutputSchema,
    )(queryOutput);
    expect(Result.isSuccess(decoded)).toBe(true);
    if (Result.isFailure(decoded)) return;

    const unresolved = unresolvedInputsFrom(
      characterToolNames.queryCharacterSession,
      decoded.success,
    );
    expect(Result.isSuccess(unresolved)).toBe(true);
    if (Result.isFailure(unresolved)) return;
    expect(unresolved.success).toEqual([]);
    const nextOperations = nextOperationsFrom(
      characterToolNames.queryCharacterSession,
      session,
      unresolved.success.length > 0,
      false,
    );
    expect(nextOperations).not.toContain(battleToolNames.fillBattleHole);
    expect(nextOperations).toContain(battleToolNames.discoverBattleActs);
  });

  test("preserves creation-hole guidance from a typed creation result", () => {
    const root = createMcpPlaySessionRoot();
    const created = handleToolCall(
      root,
      characterToolNames.createCharacterDraft,
      {
        draftId: "draft:protocol-projection-creation",
      },
    );
    if (!("structuredContent" in created)) {
      throw new Error("Expected a typed creation result.");
    }

    const unresolved = unresolvedInputsFrom(
      characterToolNames.createCharacterDraft,
      created.structuredContent,
    );
    expect(Result.isSuccess(unresolved)).toBe(true);
    if (Result.isFailure(unresolved)) return;
    expect(unresolved.success.length).toBeGreaterThan(0);
    expect(unresolved.success[0]?.source).toEqual({
      kind: "operationResult",
      path: "$.holes",
    });
    expect(
      nextOperationsFrom(
        characterToolNames.createCharacterDraft,
        sessionSummary(root),
        unresolved.success.length > 0,
        false,
      ),
    ).toContain(characterToolNames.fillCreationHoles);
  });

  test("says the inputs of an act that isn't started once, in the act", () => {
    const root = createMcpPlaySessionRoot();
    const started = handleToolCall(root, battleToolNames.startBattle, {
      battleId: "battle:protocol-projection-battle",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "statBlock",
          statBlockId: "stat_block_goblin_warrior",
          combatantId: "projection-goblin",
          initiative: 20,
          ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
          admissionSource: { kind: "encounterParticipant" },
        },
        {
          kind: "statBlock",
          statBlockId: "stat_block_skeleton",
          combatantId: "projection-skeleton",
          initiative: 10,
          ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
          admissionSource: { kind: "encounterParticipant" },
        },
      ],
    });
    if (!("structuredContent" in started)) {
      throw new Error("Expected a typed Battle start result.");
    }

    const answer = Schema.decodeUnknownSync(
      Schema.Struct({
        operation: Schema.Struct({
          result: Schema.Struct({
            envelope: Schema.Struct({
              frontier: Schema.Struct({
                acts: Schema.Array(
                  Schema.Struct({ initialHoles: Schema.Array(Schema.Unknown) }),
                ),
              }),
            }),
          }),
        }),
        unresolvedInputs: Schema.Array(Schema.Unknown),
        nextOperations: Schema.Array(Schema.String),
      }),
    )(
      sessionAnswer(
        root,
        battleToolNames.startBattle,
        started.structuredContent,
      ),
    );
    expect(
      answer.operation.result.envelope.frontier.acts.flatMap(
        ({ initialHoles }) => initialHoles,
      ),
    ).not.toEqual([]);
    expect(answer.unresolvedInputs).toEqual([]);
    expect(answer.nextOperations).toContain(battleToolNames.fillBattleHole);
  });

  test("names every battle operation on a turn whose acts ask for nothing", () => {
    const root = createMcpPlaySessionRoot();
    root.sessionStore.storeActiveBattle(
      spellBattle({ casterConditions: ["paralyzed"] }),
    );
    const discovered = handleToolCall(
      root,
      battleToolNames.discoverBattleActs,
      {},
    );
    if (!("structuredContent" in discovered))
      throw new Error("Expected the battle's acts.");
    const { structuredContent } = discovered;
    expect(structuredContent).toMatchObject({
      envelope: {
        frontier: { acts: [{ label: "End Turn", initialHoles: [] }] },
      },
    });
    expect(
      sessionAnswer(
        root,
        battleToolNames.discoverBattleActs,
        structuredContent,
      ),
    ).toMatchObject({
      nextOperations: [
        battleToolNames.discoverBattleActs,
        battleToolNames.readBattleState,
        battleToolNames.battleLifecycle,
        battleToolNames.endBattle,
      ],
    });
    const { envelope: battleEnvelope } = Schema.decodeUnknownSync(
      Schema.Struct({ envelope: Schema.Unknown }),
    )(structuredContent);
    expect(
      sessionAnswer(root, playSessionToolNames.read, {
        tag: "playSessionResumed",
        playSessionId: PLAY_SESSION_ID,
        battleEnvelope,
      }),
    ).toMatchObject({
      nextOperations: [
        battleToolNames.discoverBattleActs,
        battleToolNames.readBattleState,
        battleToolNames.battleLifecycle,
      ],
    });
  });
});

function activeBattleSummary(): McpSessionSummary | undefined {
  const decoded = Schema.decodeUnknownResult(McpSessionSummarySchema)({
    draftIds: [],
    characterIds: ["character:ritual-wizard"],
    selectedStatBlockId: null,
    battleState: {
      tag: "activeBattle",
      battleId: "battle:unrelated",
      currentActorId: "unrelated-actor",
    },
  });
  expect(Result.isSuccess(decoded)).toBe(true);
  return Result.isSuccess(decoded) ? decoded.success : undefined;
}

function sessionSummary(root: ReturnType<typeof createMcpPlaySessionRoot>) {
  const snapshot = root.sessionStore.snapshot();
  const decoded = Schema.decodeUnknownResult(McpSessionSummarySchema)({
    draftIds: snapshot.draftIds,
    characterIds: snapshot.characterIds,
    selectedStatBlockId: snapshot.selectedStatBlockId,
    battleState: snapshot.battleState,
  });
  if (Result.isFailure(decoded)) {
    throw new Error(decoded.failure.message);
  }
  return decoded.success;
}
