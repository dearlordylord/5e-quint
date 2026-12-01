import { createMcpApplicationServices } from "./composition-root.ts";
import { isDeepStrictEqual } from "node:util";
import { ChatGptBattleGuidanceSchema } from "./chatgpt/battle-guidance-schema.ts";
import { CHATGPT_TOOL_PLAN } from "./chatgpt/operation-tool-plan.ts";
import { BattleSessionOutputSchema } from "./battle-tool-output.ts";
import type { McpToolSurface } from "./mcp-tool-surface.ts";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { Result, Schema } from "effect";
import { CancelBattleActionArgsSchema } from "./battle-action-selection-id.ts";
import { afterEach, describe, expect, test } from "vitest";
import { characterDraftId } from "@dnd/character-creation-runtime";
import { characterClassLevel } from "@dnd/shared/game-facts";

import { SHARED_HOST_TEST_TIMEOUT_MILLISECONDS as TEST_TIMEOUT } from "../../../scripts/shared-host-test-policy.mjs";
import {
  acceptancePlaySessionId,
  acceptancePlaySessionRoutedArgs,
  retainAcceptancePlaySessionAccess,
  attackRollFill,
  attackSubjectFromActs,
  attackTargetFill,
  createAndFinalizeElfWizardFiveWithCounterspell,
  createBaselineCharacterSession,
  rolledDiceFill,
} from "../test-support/mcp-acceptance-scenarios.ts";
import {
  loadoutHoleId,
  unitHoleId,
} from "../test-support/creation-hole-ids.ts";
import { characterIdFromDraftId } from "./session-store.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import { createDndMcpHttpServer as createBaseDndMcpHttpServer } from "./public-http-server.ts";
import type { PublicMcpOAuth } from "./public-oauth.ts";
import { openSqlitePlaySessionRepository } from "./recoverable-play-session.ts";
import { decodePrincipalId } from "./play-session-access.ts";

const temporaryDirectories: string[] = [];
const testPrincipal = recoverableProtocolTestPrincipal();
const testOAuth = recoverableProtocolTestOAuth();

function recoverableProtocolTestPrincipal() {
  const decoded = decodePrincipalId("principal:recoverable-protocol-test");
  if (Result.isFailure(decoded)) throw new Error(decoded.failure);
  return decoded.success;
}

function recoverableProtocolTestOAuth(): PublicMcpOAuth {
  const resource = new URL("https://oracle.example.test/mcp");
  return {
    resource,
    resourceMetadataUrl: new URL(
      "/.well-known/oauth-protected-resource",
      resource,
    ),
    protectedResourceMetadata: {
      resource: resource.toString(),
      authorization_servers: ["https://oracle.example.test/api/auth"],
      scopes_supported: ["play-sessions"],
    },
    verifyAccessToken: async () => Result.succeed(testPrincipal),
  };
}

function createDndMcpHttpServer(
  input: Parameters<typeof createBaseDndMcpHttpServer>[0],
) {
  return createBaseDndMcpHttpServer({
    ...input,
    applicationServices,
    oauth: testOAuth,
  });
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) =>
      rm(directory, {
        force: true,
        recursive: true,
      }),
    ),
  );
});

describe("recoverable Play Session protocol", () => {
  test(
    "retains the original cancellation identity after recovering an unanswered selection",
    async () => {
      const directory = await mkdtemp(join(tmpdir(), "dnd-cancel-identity-"));
      temporaryDirectories.push(directory);
      const databasePath = join(directory, "play-sessions.sqlite");
      const selected = await (async () => {
        const repository = openRepository(databasePath);
        const connection = await connectClient(repository, "chatgpt");
        try {
          const created = await callStructuredTool(connection.client, {
            name: "create_play_session",
            arguments: {},
          });
          const playSessionId = stringField(created, "playSessionId");
          const started = await callStructuredTool(connection.client, {
            name: "start_battle",
            arguments: {
              playSessionId,
              battleId: "synthetic-cancellation-recovery",
              initiativeMode: "direct",
              companionAdmissions: [],
              initialCombatants: [
                {
                  kind: "statBlock",
                  statBlockId: "stat_block_goblin_warrior",
                  combatantId: "synthetic-first",
                  initiative: 20,
                  ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
                  admissionSource: { kind: "encounterParticipant" },
                },
                {
                  kind: "statBlock",
                  statBlockId: "stat_block_goblin_warrior",
                  combatantId: "synthetic-second",
                  initiative: 10,
                  ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
                  admissionSource: { kind: "encounterParticipant" },
                },
              ],
            },
          });
          const subject = attackSubjectFromActs(
            operationResult(started),
            "synthetic-first",
            "Scimitar",
          );
          const first = await callStructuredTool(connection.client, {
            name: "attack",
            arguments: { playSessionId, subject },
          });
          const firstCancellation = cancellationArguments(first);
          await callStructuredTool(connection.client, {
            name: "cancel_battle_action",
            arguments: { playSessionId, ...firstCancellation },
          });
          const second = await callStructuredTool(connection.client, {
            name: "attack",
            arguments: { playSessionId, subject },
          });
          return {
            playSessionId,
            cancellation: cancellationArguments(second),
            firstCancellation,
          };
        } finally {
          await connection.close();
          repository.close();
        }
      })();
      const repository = openRepository(databasePath);
      const connection = await connectClient(repository, "chatgpt");
      try {
        const read = await callStructuredTool(connection.client, {
          name: "read_play_session",
          arguments: { playSessionId: selected.playSessionId },
        });
        expect(cancellationArguments(read)).toEqual(selected.cancellation);
        const stale = await connection.client.callTool({
          name: "cancel_battle_action",
          arguments: {
            playSessionId: selected.playSessionId,
            ...selected.firstCancellation,
          },
        });
        expect(stale.isError).toBe(true);
        expect(JSON.stringify(stale)).toContain("staleSelection");
        const cancelled = await callStructuredTool(connection.client, {
          name: "cancel_battle_action",
          arguments: {
            playSessionId: selected.playSessionId,
            ...selected.cancellation,
          },
        });
        expect(operationResult(cancelled)).toMatchObject({
          tag: "battleActionCancelled",
          next: { tool: "read_battle_state" },
        });
        const refreshed = await callStructuredTool(connection.client, {
          name: "read_battle_state",
          arguments: { playSessionId: selected.playSessionId },
        });
        expect(operationResult(refreshed)).toMatchObject({
          envelope: { frontier: { kind: "acts" } },
        });
      } finally {
        await connection.close();
        repository.close();
      }
    },
    TEST_TIMEOUT,
  );

  test(
    "restores state created through regular and ChatGPT tools with overlapping names",
    async () => {
      const directory = await mkdtemp(join(tmpdir(), "dnd-chatgpt-replay-"));
      temporaryDirectories.push(directory);
      const databasePath = join(directory, "play-sessions.sqlite");
      const repository = openRepository(databasePath);
      const regular = await connectClient(repository);
      const chatgpt = await connectClient(repository, "chatgpt");
      const created = await callStructuredTool(regular.client, {
        name: "create_play_session",
        arguments: {},
      });
      const playSessionId = stringField(created, "playSessionId");
      retainAcceptancePlaySessionAccess(chatgpt.client, { playSessionId });
      try {
        const character = await createBaselineCharacterSession(regular.client);
        await callStructuredTool(chatgpt.client, {
          name: "set_equipment_loadout",
          arguments: {
            playSessionId,
            characterId: character.characterId,
            operation: {
              kind: "setEquipmentLoadout",
              loadout: { shield: null },
            },
          },
        });
        await callStructuredTool(chatgpt.client, {
          name: "start_battle",
          arguments: {
            playSessionId,
            battleId: "synthetic-dialect-battle",
            initiativeMode: "direct",
            companionAdmissions: [],
            initialCombatants: [
              {
                kind: "statBlock",
                statBlockId: "stat_block_goblin_warrior",
                combatantId: "synthetic-first",
                initiative: 20,
                ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
                admissionSource: { kind: "encounterParticipant" },
              },
              {
                kind: "statBlock",
                statBlockId: "stat_block_goblin_warrior",
                combatantId: "synthetic-second",
                initiative: 10,
                ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
                admissionSource: { kind: "encounterParticipant" },
              },
            ],
          },
        });
        await callStructuredTool(regular.client, {
          name: "end_turn",
          arguments: { playSessionId, actorId: "synthetic-first" },
        });
        await callStructuredTool(chatgpt.client, {
          name: "end_turn",
          arguments: {
            playSessionId,
            subject: {
              tag: "runtimeCommand",
              command: "endTurn",
              actorId: "synthetic-second",
            },
          },
        });
        const discovered = await callStructuredTool(chatgpt.client, {
          name: "discover_battle_acts",
          arguments: { playSessionId },
        });
        const subject = attackSubjectFromActs(
          operationResult(discovered),
          "synthetic-first",
          "Scimitar",
        );
        const selected = await callStructuredTool(chatgpt.client, {
          name: "attack",
          arguments: { playSessionId, subject },
        });
        const regularState = await callStructuredTool(regular.client, {
          name: "read_battle_state",
          arguments: { playSessionId },
        });
        const cancellation = Schema.decodeUnknownSync(
          Schema.Struct({
            actionCancellation: Schema.Struct({
              kind: Schema.Literal("available"),
              arguments: CancelBattleActionArgsSchema,
            }),
          }),
        )(operationResult(regularState)).actionCancellation.arguments;
        expect(cancellation).toEqual(cancellationArguments(selected));
        const cancelled = await callStructuredTool(regular.client, {
          name: "cancel_battle_action",
          arguments: { playSessionId, ...cancellation },
        });
        expect(operationResult(cancelled)).toMatchObject({
          tag: "battleActionCancelled",
          next: { tool: "read_battle_state" },
        });
        const refreshed = await callStructuredTool(regular.client, {
          name: "read_battle_state",
          arguments: { playSessionId: playSessionId },
        });
        expect(operationResult(refreshed)).toMatchObject({
          envelope: { frontier: { kind: "acts" } },
        });
        await callStructuredTool(chatgpt.client, {
          name: "attack",
          arguments: { playSessionId, subject },
        });
        await callStructuredTool(chatgpt.client, {
          name: "provide_battle_input",
          arguments: {
            playSessionId,
            fill: attackTargetFill(subject, "synthetic-second"),
          },
        });
      } finally {
        await Promise.allSettled([regular.close(), chatgpt.close()]);
        repository.close();
      }
      const recovered = openRepository(databasePath);
      const http = createDndMcpHttpServer({
        playSessionRepository: recovered,
        toolSurface: "chatgpt",
      });
      const httpClient = await connectHttpClient(await listen(http));
      const connection = {
        client: httpClient,
        close: async () => {
          await httpClient.close();
          await close(http);
        },
      };
      try {
        expect(
          (await connection.client.listTools()).tools
            .map((tool) => tool.name)
            .sort(),
        ).toEqual(Object.keys(CHATGPT_TOOL_PLAN).sort());
        const read = await callStructuredTool(connection.client, {
          name: "read_play_session",
          arguments: { playSessionId },
        });
        expect(read).toMatchObject({
          restoration: { tag: "retained" },
          projection: { battleState: { tag: "activeBattle" } },
        });
        expect(read).toMatchObject({
          chatGptBattleOperations: {
            kind: "ordinaryContinuation",
            routing: { kind: "available", tools: ["provide_battle_input"] },
          },
        });
        const resumed = await callStructuredTool(connection.client, {
          name: "provide_battle_input",
          arguments: { playSessionId, fill: attackRollFill(10, 5) },
        });
        expect(operationResult(resumed)).toMatchObject({
          result: { tag: "resolved" },
          envelope: { frontier: { kind: "acts" } },
        });
        const db = new DatabaseSync(databasePath);
        try {
          const row = db
            .prepare(
              "SELECT operations_json FROM play_sessions WHERE play_session_id = ?",
            )
            .get(playSessionId);
          expect(row?.operations_json).not.toEqual(
            expect.stringContaining('"actKey"'),
          );
          expect(row?.operations_json).toEqual(
            expect.stringContaining('"subject"'),
          );
          expect(row?.operations_json).toEqual(
            expect.stringContaining(
              '"toolSurface":"chatgpt","name":"set_equipment_loadout"',
            ),
          );
          expect(row?.operations_json).toEqual(
            expect.stringContaining(
              '"name":"cancel_battle_action","args":{"expectedSelectionId":',
            ),
          );
          expect(row?.operations_json).toEqual(
            expect.stringContaining(
              '"name":"end_turn","args":{"actorId":"synthetic-first"}',
            ),
          );
          expect(row?.operations_json).toEqual(
            expect.stringContaining(
              '"toolSurface":"chatgpt","name":"end_turn"',
            ),
          );
          expect(row?.operations_json).toEqual(
            expect.stringContaining(
              '"toolSurface":"chatgpt","name":"provide_battle_input"',
            ),
          );
        } finally {
          db.close();
        }
      } finally {
        await connection.close();
        recovered.close();
      }
    },
    TEST_TIMEOUT,
  );

  test.each([
    { order: "save first", saveFirst: true },
    { order: "restoration first", saveFirst: false },
  ])(
    "recovers earned Monk 10 Self-Restoration with $order",
    async ({ saveFirst }) => {
      const directory = await mkdtemp(
        join(tmpdir(), "dnd-earned-self-restoration-"),
      );
      temporaryDirectories.push(directory);
      const path = join(directory, "play-sessions.sqlite");
      const repository = openRepository(path);
      const writer = await connectClient(repository);
      const saved = await (async () => {
        try {
          const playSessionId = await acceptancePlaySessionId(writer.client);
          const invoke = restorationTool(writer.client, playSessionId);
          const opening = await prepareEarnedRestorationBattle(invoke);
          const end = {
            tag: "runtimeCommand",
            actorId: restorationMonk,
            command: "endTurn",
          };
          const order = restorationHole(
            opening.ordering,
            "endTurnOccurrenceOrder",
          );
          const sourceTurn = objectField(order, "sourceTurn");
          const round = sourceTurn.round;
          expect(sourceTurn.actorId).toBe(restorationMonk);
          if (typeof round !== "number")
            throw new Error("Expected the outgoing round.");
          const occurrences = arrayField(order, "occurrences").filter(
            isJsonObject,
          );
          expect(occurrences.map((occurrence) => occurrence.kind)).toEqual([
            "selfRestoration",
            "spellConditionRepeatSave",
          ]);
          const ids = occurrences.map((occurrence) =>
            stringField(occurrence, "occurrenceId"),
          );
          const next = await invoke("fill_battle_hole", {
            subject: end,
            fill: restorationFill(order, {
              occurrenceIds: saveFirst ? [...ids].reverse() : ids,
            }),
          });
          const atSave = saveFirst
            ? next
            : await removeEarnedCharm(
                invoke,
                end,
                next,
                opening.sourceRef,
                sourceTurn,
              );
          expectRestorationRepeatSave(atSave, opening.holdProcedureRef);
          return { playSessionId, end, atSave, sourceTurn, round, ...opening };
        } finally {
          try {
            await writer.close();
          } finally {
            repository.close();
          }
        }
      })();

      const recovered = openRepository(path);
      const http = createDndMcpHttpServer({
        playSessionRepository: recovered,
        toolSurface: "regular",
      });
      let client: Client | undefined;
      try {
        client = await connectHttpClient(await listen(http));
        const restored = await callStructuredTool(client, {
          name: "read_play_session",
          arguments: { playSessionId: saved.playSessionId },
        });
        expect(restored).toMatchObject({
          restoration: { tag: "retained" },
          projection: { battleState: { tag: "activeBattle" } },
        });
        const invoke = restorationTool(client, saved.playSessionId);
        const read = await invoke("read_battle_state");
        const savedEnvelope = objectField(saved.atSave, "envelope");
        expect(objectField(read, "envelope")).toEqual(savedEnvelope);
        const repeat = expectRestorationRepeatSave(
          read,
          saved.holdProcedureRef,
        );
        expect(restorationFrontier(read).replaySubject).toEqual(saved.end);

        const refused = await callToolWithAccess(client, {
          name: "fill_battle_hole",
          arguments: {
            playSessionId: saved.playSessionId,
            subject: saved.end,
            fill: restorationFill(
              restorationHole(saved.ordering, "endTurnOccurrenceOrder"),
              {
                occurrenceIds: arrayField(
                  restorationHole(saved.ordering, "endTurnOccurrenceOrder"),
                  "occurrences",
                )
                  .filter(isJsonObject)
                  .map((occurrence) => stringField(occurrence, "occurrenceId")),
              },
            ),
          },
        });
        expect(refused.isError).toBe(true);
        expect(refused.structuredContent).toMatchObject({
          operation: {
            result: { details: { code: "BATTLE_FILL_HOLE_MISMATCH" } },
          },
        });
        expect(
          objectField(await invoke("read_battle_state"), "envelope"),
        ).toEqual(savedEnvelope);

        const answered = await invoke("fill_battle_hole", {
          subject: saved.end,
          fill: restorationSave(repeat, saveFirst),
        });
        const final = saveFirst
          ? await removeEarnedCharm(
              invoke,
              saved.end,
              answered,
              saved.sourceRef,
              saved.sourceTurn,
            )
          : answered;
        expect(final.result).toMatchObject({ tag: "resolved" });
        expect(restorationCheckpoint(final)).toMatchObject({
          currentActorId: restorationWizard,
          round: saved.round + 1,
        });
        const monk = restorationCreature(final, restorationMonk);
        expect(new Set(arrayField(monk, "conditions"))).toEqual(
          new Set(saveFirst ? [] : ["incapacitated", "paralyzed"]),
        );
        expect(restorationEffectRefs(monk)).toEqual(
          saveFirst ? [] : [saved.holdEffectRef],
        );
        expect(
          restorationCreature(final, restorationWizard).concentrating,
        ).toBe(!saveFirst);
      } finally {
        try {
          await client?.close();
        } finally {
          try {
            await close(http);
          } finally {
            recovered.close();
          }
        }
      }
    },
    TEST_TIMEOUT,
  );

  test("retains a runtime-assigned Character Draft identity across restart", async () => {
    const directory = await mkdtemp(join(tmpdir(), "dnd-generated-draft-"));
    temporaryDirectories.push(directory);
    const repository = openRepository(join(directory, "play-sessions.sqlite"));
    const connection = await connectClient(repository);

    try {
      const created = await callStructuredTool(connection.client, {
        name: "create_play_session",
        arguments: {},
      });
      const playSessionId = stringField(created, "playSessionId");
      const draftCreated = await callStructuredTool(connection.client, {
        name: "create_character_draft",
        arguments: { playSessionId },
      });
      const draftId = stringField(
        objectField(operationResult(draftCreated), "draft"),
        "draftId",
      );

      const resumed = await callStructuredTool(connection.client, {
        name: "read_play_session",
        arguments: { playSessionId },
      });
      expect(resumed).toMatchObject({
        projection: { draftIds: [draftId] },
        restoration: { tag: "retained" },
      });

      const discovered = await callStructuredTool(connection.client, {
        name: "get_character_creation_choices",
        arguments: { playSessionId, draftId },
      });
      expect(operationResult(discovered)).toMatchObject({
        draft: { draftId, revision: 0 },
      });
    } finally {
      await connection.close();
      repository.close();
    }
  });

  test(
    "retains a multi-responder interrupt through recovery and rejects duplicate responses",
    async () => {
      const directory = await mkdtemp(join(tmpdir(), "dnd-multi-responder-"));
      temporaryDirectories.push(directory);
      const databasePath = join(directory, "play-sessions.sqlite");
      const repository = openRepository(databasePath);
      const firstConnection = await connectClient(repository);
      const secondConnection = await connectClient(repository);
      const playSessionId = await acceptancePlaySessionId(
        firstConnection.client,
      );
      retainAcceptancePlaySessionAccess(secondConnection.client, {
        playSessionId,
      });
      const firstDraftId = "draft:multi-shield-one";
      const secondDraftId = "draft:multi-shield-two";
      await createAndFinalizeElfWizardFiveWithCounterspell(
        firstConnection.client,
        firstDraftId,
      );
      await createAndFinalizeElfWizardFiveWithCounterspell(
        firstConnection.client,
        secondDraftId,
      );
      const firstCharacterId = String(
        characterIdFromDraftId(characterDraftId(firstDraftId)),
      );
      const secondCharacterId = String(
        characterIdFromDraftId(characterDraftId(secondDraftId)),
      );

      const startedResponse = await callToolWithAccess(firstConnection.client, {
        name: "start_battle",
        arguments: {
          playSessionId,
          battleId: "battle:multi-responder-recovery",
          initiativeMode: "direct",
          companionAdmissions: [],
          initialCombatants: [
            {
              kind: "statBlock",
              ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
              statBlockId: "stat_block_goblin_warrior",
              combatantId: "multi-goblin",
              initiative: 20,
              admissionSource: { kind: "encounterParticipant" },
            },
            {
              kind: "characterSession",
              ammunitionStocks: [],
              characterId: firstCharacterId,
              combatantId: "multi-shield-one",
              initiative: 10,
            },
            {
              kind: "characterSession",
              ammunitionStocks: [],
              characterId: secondCharacterId,
              combatantId: "multi-shield-two",
              initiative: 5,
            },
          ],
        },
      });
      if (startedResponse.isError) {
        throw new Error(JSON.stringify(startedResponse.structuredContent));
      }
      if (!isJsonObject(startedResponse.structuredContent)) {
        throw new Error("Expected a start_battle response payload.");
      }
      const started = startedResponse.structuredContent;
      expect(operationResult(started)).toMatchObject({
        envelope: {
          checkpoint: { currentActorId: "multi-goblin" },
        },
      });

      const discovered = await callStructuredTool(firstConnection.client, {
        name: "discover_battle_acts",
        arguments: { playSessionId },
      });
      const subject = attackSubjectFromActs(
        operationResult(discovered),
        "multi-goblin",
        "Scimitar",
      );
      await callStructuredTool(firstConnection.client, {
        name: "fill_battle_hole",
        arguments: {
          playSessionId,
          subject,
          fill: attackTargetFill(subject, "multi-shield-one"),
        },
      });
      const attackRoll = await callStructuredTool(firstConnection.client, {
        name: "fill_battle_hole",
        arguments: {
          playSessionId,
          subject,
          fill: attackRollFill(14, 10),
        },
      });
      const attackRollOperation = operationResult(attackRoll);
      const attackRollEnvelope = objectField(attackRollOperation, "envelope");
      const interruptFrontier = objectField(attackRollEnvelope, "frontier");
      expect(interruptFrontier.kind).toBe("interruptDecision");
      const interruptHole = objectField(interruptFrontier, "decisionHole");
      const interruptChoices = arrayField(interruptFrontier, "choices");
      const choiceFor = (
        choices: readonly unknown[],
        decisionHole: Readonly<Record<string, unknown>>,
        reactorId: string,
      ) => {
        const presented = choices.find(
          (candidate) =>
            isJsonObject(candidate) &&
            isJsonObject(candidate.choice) &&
            candidate.choice.kind === "nestedProcedure" &&
            isJsonObject(candidate.choice.subject) &&
            candidate.choice.subject.reactorId === reactorId &&
            candidate.choice.subject.command === "castTriggeredReactionSpell",
        );
        if (!isJsonObject(presented) || !isJsonObject(presented.choice)) {
          throw new Error(`Expected a Shield choice for ${reactorId}.`);
        }
        const choiceSubject = objectField(presented.choice, "subject");
        return {
          subject: choiceSubject,
          procedureRef: stringField(choiceSubject, "procedureRef"),
          initialHoles: arrayField(presented.choice, "initialHoles"),
          fill: {
            kind: "interruptDecision" as const,
            holeId: stringField(decisionHole, "holeId"),
            value: {
              kind: "resolve" as const,
              responderId: reactorId,
              choice: {
                kind: "castTriggeredReactionSpell" as const,
                procedureRef: stringField(choiceSubject, "procedureRef"),
                fills: [],
              },
            },
          },
        };
      };
      const firstChoice = choiceFor(
        interruptChoices,
        interruptHole,
        "multi-shield-one",
      );
      const factsHole = firstChoice.initialHoles.find(
        (candidate) =>
          isJsonObject(candidate) && candidate.kind === "targetSpatialFacts",
      );
      if (!isJsonObject(factsHole)) {
        throw new Error(
          "Expected Shield to expose Counterspell trigger facts.",
        );
      }
      const procedureRefRecord = JSON.parse(firstChoice.procedureRef);
      if (!isJsonObject(procedureRefRecord)) {
        throw new Error("Expected a structured procedure reference.");
      }
      const scopeRefRecord = JSON.parse(
        stringField(procedureRefRecord, "scopeRef"),
      );
      if (!isJsonObject(scopeRefRecord)) {
        throw new Error("Expected a structured procedure scope reference.");
      }
      const secondProcedureRefCandidates = Array.from(
        { length: 9 },
        (_, scopeOrdinal) =>
          Array.from({ length: 32 }, (_, procedureOrdinal) =>
            JSON.stringify({
              scopeRef: JSON.stringify({
                ...scopeRefRecord,
                combatantId: "multi-shield-two",
                ordinal: scopeOrdinal,
              }),
              kind: "procedure",
              ordinal: procedureOrdinal,
            }),
          ),
      ).flat();
      const firstFill = {
        ...firstChoice.fill,
        value: {
          ...firstChoice.fill.value,
          choice: {
            ...firstChoice.fill.value.choice,
            fills: [
              {
                kind: "targetSpatialFacts" as const,
                holeId: stringField(factsHole, "holeId"),
                spatialFacts: secondProcedureRefCandidates.map(
                  (sourceProcedureRef) => ({
                    kind: "spellCastInterruptionTriggerCasterVisibleWithinRange" as const,
                    reactorId: "multi-shield-two",
                    casterId: "multi-shield-one",
                    sourceProcedureRef,
                    rangeFeet: 60,
                  }),
                ),
              },
            ],
          },
        },
      };
      const firstResponse = await callStructuredTool(firstConnection.client, {
        name: "fill_battle_hole",
        arguments: {
          playSessionId,
          subject,
          fill: firstFill,
        },
      });
      expect(operationResult(firstResponse)).toMatchObject({
        result: { tag: "needsHoles" },
        envelope: { frontier: { kind: "interruptDecision" } },
      });

      await Promise.all([firstConnection.close(), secondConnection.close()]);
      repository.close();

      const recoveredRepository = openRepository(databasePath);
      const recoveredConnection = await connectClient(recoveredRepository);
      retainAcceptancePlaySessionAccess(recoveredConnection.client, {
        playSessionId,
      });

      const nestedOperation = operationResult(firstResponse);
      const nestedEnvelope = objectField(nestedOperation, "envelope");
      const nestedFrontier = objectField(nestedEnvelope, "frontier");
      const nestedHole = objectField(nestedFrontier, "decisionHole");
      const secondChoice = choiceFor(
        arrayField(nestedFrontier, "choices"),
        nestedHole,
        "multi-shield-two",
      );
      const savingThrowHole = secondChoice.initialHoles.find(
        (candidate) =>
          isJsonObject(candidate) && candidate.kind === "savingThrowOutcome",
      );
      if (!isJsonObject(savingThrowHole)) {
        throw new Error("Expected Counterspell to expose a saving throw hole.");
      }
      const secondFill = {
        ...secondChoice.fill,
        value: {
          ...secondChoice.fill.value,
          choice: {
            ...secondChoice.fill.value.choice,
            fills: [
              {
                kind: "savingThrowOutcome" as const,
                holeId: stringField(savingThrowHole, "holeId"),
                value: {
                  outcomes: [
                    {
                      targetId: "multi-shield-one",
                      succeeded: false,
                      withoutRoll: true,
                    },
                  ],
                },
              },
            ],
          },
        },
      };

      const resumed = await callStructuredTool(recoveredConnection.client, {
        name: "read_play_session",
        arguments: { playSessionId },
      });
      expect(resumed.unresolvedInputs).toEqual(
        expect.arrayContaining([
          {
            source: {
              kind: "operationResult",
              path: "$.battleEnvelope.frontier.decisionHole",
            },
            inputs: [expect.objectContaining({ kind: "interruptDecision" })],
          },
        ]),
      );
      const secondResponse = await callStructuredTool(
        recoveredConnection.client,
        {
          name: "fill_battle_hole",
          arguments: {
            playSessionId,
            subject: firstChoice.subject,
            fill: secondFill,
          },
        },
      );
      expect(operationResult(secondResponse)).toMatchObject({
        result: { tag: "needsHoles" },
        envelope: { frontier: { kind: "holes" } },
      });
      await recoveredConnection.close();
      recoveredRepository.close();

      const damageRepository = openRepository(databasePath);
      const damageConnection = await connectClient(damageRepository);
      retainAcceptancePlaySessionAccess(damageConnection.client, {
        playSessionId,
      });
      const recoveredDamage = await callStructuredTool(
        damageConnection.client,
        {
          name: "read_battle_state",
          arguments: { playSessionId },
        },
      );
      const recoveredDamageEnvelope = objectField(
        operationResult(recoveredDamage),
        "envelope",
      );
      const recoveredDamageFrontier = requireOrdinaryHoleFrontier(
        objectField(recoveredDamageEnvelope, "frontier"),
      );
      expect(recoveredDamageFrontier.pendingProcedure).toEqual({
        kind: "subjectResolution",
      });
      expect(recoveredDamageFrontier.replaySubject).toEqual(subject);
      const damageHole = arrayField(recoveredDamageFrontier, "holes").find(
        (candidate) =>
          isJsonObject(candidate) && candidate.kind === "rolledDice",
      );
      if (!isJsonObject(damageHole)) {
        throw new Error("Expected the resumed attack to expose a damage hole.");
      }
      const completedResponse = await callToolWithAccess(
        damageConnection.client,
        {
          name: "fill_battle_hole",
          arguments: {
            playSessionId,
            subject,
            fill: {
              kind: "rolledDice",
              holeId: stringField(damageHole, "holeId"),
              value: [{ results: [3] }],
            },
          },
        },
      );
      if (completedResponse.isError) {
        throw new Error(JSON.stringify(completedResponse.structuredContent));
      }
      if (!isJsonObject(completedResponse.structuredContent)) {
        throw new Error("Expected the completed battle response payload.");
      }
      const completed = completedResponse.structuredContent;
      expect(operationResult(completed)).toMatchObject({
        result: { tag: "resolved" },
        envelope: { frontier: { kind: "acts" } },
      });

      const duplicateResponse = await callToolWithAccess(
        damageConnection.client,
        {
          name: "fill_battle_hole",
          arguments: {
            playSessionId,
            subject,
            fill: secondFill,
          },
        },
      );
      expect(duplicateResponse.isError).toBe(true);
      expect(duplicateResponse.structuredContent).toMatchObject({
        operation: {
          result: {
            details: { code: "BATTLE_FILL_HOLE_MISMATCH" },
          },
        },
      });

      await damageConnection.close();
      damageRepository.close();

      const finalRepository = openRepository(databasePath);
      const finalConnection = await connectClient(finalRepository);
      retainAcceptancePlaySessionAccess(finalConnection.client, {
        playSessionId,
      });
      try {
        const recovered = await callStructuredTool(finalConnection.client, {
          name: "read_battle_state",
          arguments: { playSessionId },
        });
        expect(operationResult(recovered)).toMatchObject({
          envelope: { frontier: { kind: "acts" } },
        });
        const recoveredDuplicate = await callToolWithAccess(
          finalConnection.client,
          {
            name: "fill_battle_hole",
            arguments: {
              playSessionId,
              subject,
              fill: secondFill,
            },
          },
        );
        expect(recoveredDuplicate.isError).toBe(true);
        expect(recoveredDuplicate.structuredContent).toMatchObject({
          operation: {
            result: {
              details: { code: "BATTLE_FILL_HOLE_MISMATCH" },
            },
          },
        });
      } finally {
        await finalConnection.close();
        finalRepository.close();
      }
    },
    TEST_TIMEOUT,
  );

  test("continues an accepted Character Draft mutation after reconstructing the application store", async () => {
    const directory = await mkdtemp(join(tmpdir(), "dnd-play-session-"));
    temporaryDirectories.push(directory);
    const databasePath = join(directory, "play-sessions.sqlite");
    const firstRepository = openRepository(databasePath);
    const firstConnection = await connectClient(firstRepository);

    const created = await callStructuredTool(firstConnection.client, {
      name: "create_play_session",
      arguments: {},
    });
    const playSessionId = stringField(created, "playSessionId");
    const draftId = "draft:recoverable-character-mutation";
    const draftCreated = await callStructuredTool(firstConnection.client, {
      name: "create_character_draft",
      arguments: { playSessionId, draftId },
    });
    const progressionFill = discoveredProgressionFill(draftCreated, [
      "class_fighter",
      "class_wizard",
    ]);
    const applied = await callStructuredTool(firstConnection.client, {
      name: "apply_character_creation_choices",
      arguments: {
        playSessionId,
        draftId,
        expectedRevision: 0,
        fills: [progressionFill],
      },
    });
    expect(operationResult(applied)).toMatchObject({
      result: { tag: "accepted" },
    });
    await firstConnection.close();
    firstRepository.close();

    const recoveredRepository = openRepository(databasePath);
    const recoveredConnection = await connectClient(recoveredRepository);
    try {
      const resumed = await callStructuredTool(recoveredConnection.client, {
        name: "read_play_session",
        arguments: { playSessionId },
      });
      expect(resumed).toMatchObject({
        tag: "playSessionAvailable",
        projection: { draftIds: [draftId] },
        restoration: { tag: "retained" },
      });

      const discovered = await callStructuredTool(recoveredConnection.client, {
        name: "get_character_creation_choices",
        arguments: { playSessionId, draftId },
      });
      expect(operationResult(discovered)).toMatchObject({
        draft: {
          draftId,
          revision: 1,
          selections: {
            progression: {
              startingClass: "class_fighter",
              advancements: [
                {
                  classUnitId: "class_wizard",
                  hitPointRule: { tag: "fixedHigherLevelGain" },
                },
              ],
            },
          },
        },
      });
    } finally {
      await recoveredConnection.close();
      recoveredRepository.close();
    }
  });

  test("exposes the recoverable Play Session through the public /mcp route", async () => {
    const directory = await mkdtemp(join(tmpdir(), "dnd-public-mcp-"));
    temporaryDirectories.push(directory);
    const databasePath = join(directory, "play-sessions.sqlite");
    const firstRepository = openRepository(databasePath);
    const firstServer = createDndMcpHttpServer({
      playSessionRepository: firstRepository,
    });
    const firstEndpoint = await listen(firstServer);
    const firstClient = await connectHttpClient(firstEndpoint);
    const created = await callStructuredTool(firstClient, {
      name: "create_play_session",
      arguments: {},
    });
    const playSessionId = stringField(created, "playSessionId");
    const draftId = "draft:public-http-recovery";
    const draftCreated = await callStructuredTool(firstClient, {
      name: "create_character_draft",
      arguments: { playSessionId, draftId },
    });
    await firstClient.close();
    await close(firstServer);
    firstRepository.close();

    const recoveredRepository = openRepository(databasePath);
    const recoveredServer = createDndMcpHttpServer({
      playSessionRepository: recoveredRepository,
    });
    const recoveredEndpoint = await listen(recoveredServer);
    const recoveredClient = await connectHttpClient(recoveredEndpoint);
    try {
      const resumed = await callStructuredTool(recoveredClient, {
        name: "read_play_session",
        arguments: { playSessionId },
      });
      expect(resumed).toMatchObject({
        tag: "playSessionAvailable",
        projection: { draftIds: [draftId] },
      });
      const discovered = await callStructuredTool(recoveredClient, {
        name: "get_character_creation_choices",
        arguments: { playSessionId, draftId },
      });
      expect(operationResult(discovered)).toMatchObject({
        draft: { draftId, revision: 0 },
      });
      expect(arrayField(operationResult(discovered), "creationInputs")).toEqual(
        arrayField(operationResult(draftCreated), "creationInputs"),
      );
      const progressionFill = discoveredProgressionFill(discovered, [
        "class_fighter",
      ]);
      const applied = await callStructuredTool(recoveredClient, {
        name: "apply_character_creation_choices",
        arguments: {
          playSessionId,
          draftId,
          expectedRevision: 0,
          fills: [progressionFill],
        },
      });
      expect(operationResult(applied)).toMatchObject({
        result: { tag: "accepted" },
        storedDraft: { draftId, revision: 1 },
      });
    } finally {
      await recoveredClient.close();
      await close(recoveredServer);
      recoveredRepository.close();
    }
  });

  test("settles concurrent mutations as one accepted revision and one stale rejection", async () => {
    const directory = await mkdtemp(join(tmpdir(), "dnd-concurrent-mcp-"));
    temporaryDirectories.push(directory);
    const databasePath = join(directory, "play-sessions.sqlite");
    const firstRepository = openRepository(databasePath);
    const secondRepository = openRepository(databasePath);
    const firstConnection = await connectClient(firstRepository);
    const secondConnection = await connectClient(secondRepository);
    try {
      const created = await callStructuredTool(firstConnection.client, {
        name: "create_play_session",
        arguments: {},
      });
      const playSessionId = stringField(created, "playSessionId");
      const draftId = "draft:concurrent-recoverable-mutation";
      const draftCreated = await callStructuredTool(firstConnection.client, {
        name: "create_character_draft",
        arguments: { playSessionId, draftId },
      });
      const operation = (classPath: readonly string[]) => ({
        name: "apply_character_creation_choices",
        arguments: {
          playSessionId,
          draftId,
          expectedRevision: 0,
          fills: [discoveredProgressionFill(draftCreated, classPath)],
        },
      });

      const results = await Promise.all([
        callStructuredTool(
          firstConnection.client,
          operation(["class_fighter"]),
        ),
        callStructuredTool(
          secondConnection.client,
          operation(["class_wizard"]),
        ),
      ]);
      expect(
        results
          .map((result) =>
            stringField(objectField(operationResult(result), "result"), "tag"),
          )
          .sort(),
      ).toEqual(["accepted", "rejected"]);

      const recovered = await callStructuredTool(firstConnection.client, {
        name: "get_character_creation_choices",
        arguments: { playSessionId, draftId },
      });
      expect(operationResult(recovered)).toMatchObject({
        draft: { draftId, revision: 1 },
      });
    } finally {
      await Promise.all([firstConnection.close(), secondConnection.close()]);
      firstRepository.close();
      secondRepository.close();
    }
  });

  test("returns a typed storage failure without treating it as session absence", async () => {
    const directory = await mkdtemp(join(tmpdir(), "dnd-storage-failure-"));
    temporaryDirectories.push(directory);
    const repository = openRepository(join(directory, "play-sessions.sqlite"));
    const connection = await connectClient(repository);
    const created = await callStructuredTool(connection.client, {
      name: "create_play_session",
      arguments: {},
    });
    const playSessionId = stringField(created, "playSessionId");
    repository.close();
    try {
      const failed = await callToolWithAccess(connection.client, {
        name: "read_play_session",
        arguments: { playSessionId },
      });
      expect(failed.isError).toBe(true);
      expect(failed.content).toEqual([
        {
          type: "text",
          text: JSON.stringify({
            error: "Play Session storage is unavailable.",
            details: {
              code: "PLAY_SESSION_STORAGE_FAILURE",
              reason: "closed",
            },
          }),
        },
      ]);
      expect(failed.structuredContent).toBeUndefined();
    } finally {
      await connection.close();
    }
  });

  test(
    "continues a finalized Character Session mutation across recovery",
    async () => {
      const directory = await mkdtemp(join(tmpdir(), "dnd-character-session-"));
      temporaryDirectories.push(directory);
      const databasePath = join(directory, "play-sessions.sqlite");
      const firstRepository = openRepository(databasePath);
      const firstServer = createDndMcpHttpServer({
        playSessionRepository: firstRepository,
      });
      const firstClient = await connectHttpClient(await listen(firstServer));
      const playSessionId = await acceptancePlaySessionId(firstClient);
      const baseline = await createBaselineCharacterSession(firstClient);
      await firstClient.close();
      await close(firstServer);
      firstRepository.close();

      const mutationRepository = openRepository(databasePath);
      const mutationServer = createDndMcpHttpServer({
        playSessionRepository: mutationRepository,
      });
      const mutationClient = await connectHttpClient(
        await listen(mutationServer),
      );
      const listed = await callStructuredTool(mutationClient, {
        name: "list_characters",
        arguments: { playSessionId },
      });
      expect(operationResult(listed)).toMatchObject({
        characters: [
          {
            characterId: baseline.characterId,
            status: "available",
            hitPoints: { current: 12, maximum: 12 },
          },
        ],
      });
      await callStructuredTool(mutationClient, {
        name: "apply_character_session_operation",
        arguments: {
          playSessionId,
          characterId: baseline.characterId,
          operation: {
            kind: "advanceClassLevel",
            levelGain: {
              tag: "classLevelGain",
              classUnitId: "class_fighter",
              hitPointRule: { tag: "fixedHigherLevelGain" },
            },
          },
        },
      });
      await mutationClient.close();
      await close(mutationServer);
      mutationRepository.close();

      const readRepository = openRepository(databasePath);
      const readServer = createDndMcpHttpServer({
        playSessionRepository: readRepository,
      });
      const readClient = await connectHttpClient(await listen(readServer));
      try {
        const inspected = await callStructuredTool(readClient, {
          name: "inspect_character_session",
          arguments: {
            playSessionId,
            characterId: baseline.characterId,
          },
        });
        expect(operationResult(inspected)).toMatchObject({
          detail: {
            tag: "available",
            characterId: baseline.characterId,
            build: {
              progression: {
                startingClass: "class_fighter",
                advancements: [{ classUnitId: "class_fighter" }],
              },
            },
          },
        });
      } finally {
        await readClient.close();
        await close(readServer);
        readRepository.close();
      }
    },
    TEST_TIMEOUT,
  );

  test("restores canonical state without interpreting retained command history", async () => {
    const directory = await mkdtemp(join(tmpdir(), "dnd-invalid-session-"));
    temporaryDirectories.push(directory);
    const databasePath = join(directory, "play-sessions.sqlite");
    const initialRepository = openRepository(databasePath);
    const initialConnection = await connectClient(initialRepository);
    const created = await callStructuredTool(initialConnection.client, {
      name: "create_play_session",
      arguments: {},
    });
    const playSessionId = stringField(created, "playSessionId");
    await initialConnection.close();
    initialRepository.close();

    const database = new DatabaseSync(databasePath);
    database
      .prepare(
        "UPDATE play_sessions SET revision = 1, operations_json = ? WHERE play_session_id = ?",
      )
      .run(
        JSON.stringify([{ name: "get_character_creation_choices", args: {} }]),
        playSessionId,
      );
    database.close();

    const recoveredRepository = openRepository(databasePath);
    const recoveredConnection = await connectClient(recoveredRepository);
    try {
      const failed = await callToolWithAccess(recoveredConnection.client, {
        name: "read_play_session",
        arguments: { playSessionId },
      });
      expect(failed.isError).not.toBe(true);
      expect(failed.structuredContent).toBeDefined();
    } finally {
      await recoveredConnection.close();
      recoveredRepository.close();
    }
  });

  test(
    "recovers direct and initial-setup Battle entry with one atomic setup finalization",
    async () => {
      const directory = await mkdtemp(join(tmpdir(), "dnd-battle-entry-"));
      temporaryDirectories.push(directory);
      const databasePath = join(directory, "play-sessions.sqlite");
      const initialRepository = openRepository(databasePath);
      const initialServer = createDndMcpHttpServer({
        playSessionRepository: initialRepository,
      });
      const endpoint = await listen(initialServer);
      const directClient = await connectHttpClient(endpoint);
      const setupClient = await connectHttpClient(endpoint);
      const directPlaySessionId = await acceptancePlaySessionId(directClient);
      const setupPlaySessionId = await acceptancePlaySessionId(setupClient);
      const directCharacter =
        await createBaselineCharacterSession(directClient);
      const setupCharacter = await createBaselineCharacterSession(setupClient);
      await callStructuredTool(directClient, {
        name: "start_battle",
        arguments: battleEntryArguments(
          directPlaySessionId,
          directCharacter.characterId,
          "direct",
        ),
      });
      await callStructuredTool(setupClient, {
        name: "start_battle",
        arguments: battleEntryArguments(
          setupPlaySessionId,
          setupCharacter.characterId,
          "initialSetup",
        ),
      });
      await Promise.all([directClient.close(), setupClient.close()]);
      await close(initialServer);
      initialRepository.close();

      const recoveredRepository = openRepository(databasePath);
      const recoveredServer = createDndMcpHttpServer({
        playSessionRepository: recoveredRepository,
      });
      const recoveredEndpoint = await listen(recoveredServer);
      const directReadClient = await connectHttpClient(recoveredEndpoint);
      const firstSetupClient = await connectHttpClient(recoveredEndpoint);
      const secondSetupClient = await connectHttpClient(recoveredEndpoint);
      try {
        const directBattle = await callStructuredTool(directReadClient, {
          name: "read_battle_state",
          arguments: { playSessionId: directPlaySessionId },
        });
        expect(operationResult(directBattle)).toMatchObject({
          envelope: {
            checkpoint: { battleId: "battle:recoverable-direct-entry" },
          },
          session: {
            battleState: {
              tag: "activeBattle",
              battleId: "battle:recoverable-direct-entry",
            },
          },
        });

        const recoveredSetup = await callStructuredTool(firstSetupClient, {
          name: "read_battle_state",
          arguments: { playSessionId: setupPlaySessionId },
        });
        expect(operationResult(recoveredSetup)).toMatchObject({
          envelope: null,
          session: {
            battleState: {
              tag: "initialInitiativeSetup",
              battleId: "battle:recoverable-initial-setup-entry",
            },
          },
        });

        const finalize = (client: Client) =>
          callToolWithAccess(client, {
            name: "battle_lifecycle",
            arguments: {
              playSessionId: setupPlaySessionId,
              operation: { kind: "finalizeInitialInitiativeSetup" },
            },
          });
        const finalized = await Promise.all([
          finalize(firstSetupClient),
          finalize(secondSetupClient),
        ]);
        expect(
          finalized.filter((result) => result.isError !== true),
        ).toHaveLength(1);
        expect(
          finalized.filter((result) => result.isError === true),
        ).toHaveLength(1);
        const rejectedFinalization = finalized.find(
          (result) => result.isError === true,
        );
        if (!isJsonObject(rejectedFinalization?.structuredContent)) {
          throw new Error("Expected a typed concurrent setup rejection.");
        }
        expect(rejectedFinalization.structuredContent).toMatchObject({
          operation: {
            result: {
              details: {
                code: "INITIAL_INITIATIVE_SETUP_ALREADY_FINALIZED",
              },
            },
          },
          projection: { battleState: { tag: "activeBattle" } },
        });

        const activeSetupBattle = await callStructuredTool(firstSetupClient, {
          name: "read_battle_state",
          arguments: { playSessionId: setupPlaySessionId },
        });
        expect(operationResult(activeSetupBattle)).toMatchObject({
          envelope: {
            checkpoint: {
              battleId: "battle:recoverable-initial-setup-entry",
            },
          },
          session: {
            battleState: {
              tag: "activeBattle",
              battleId: "battle:recoverable-initial-setup-entry",
            },
          },
        });
      } finally {
        await Promise.all([
          directReadClient.close(),
          firstSetupClient.close(),
          secondSetupClient.close(),
        ]);
        await close(recoveredServer);
        recoveredRepository.close();
      }
    },
    TEST_TIMEOUT,
  );

  test(
    "recovers an active Act through Runtime Holes and atomic closeout",
    async () => {
      const directory = await mkdtemp(join(tmpdir(), "dnd-battle-act-"));
      temporaryDirectories.push(directory);
      const databasePath = join(directory, "play-sessions.sqlite");
      const initialRepository = openRepository(databasePath);
      const initialServer = createDndMcpHttpServer({
        playSessionRepository: initialRepository,
      });
      const initialClient = await connectHttpClient(
        await listen(initialServer),
      );
      const playSessionId = await acceptancePlaySessionId(initialClient);
      const baseline = await createBaselineCharacterSession(initialClient);
      await callStructuredTool(initialClient, {
        name: "start_battle",
        arguments: battleEntryArguments(
          playSessionId,
          baseline.characterId,
          "direct",
        ),
      });
      const discovered = await callStructuredTool(initialClient, {
        name: "discover_battle_acts",
        arguments: { playSessionId },
      });
      const subject = attackSubjectFromActs(
        operationResult(discovered),
        "fighter-direct-entry",
        "Longsword",
      );
      await callStructuredTool(initialClient, {
        name: "fill_battle_hole",
        arguments: {
          playSessionId,
          subject,
          fill: attackTargetFill(subject, "goblin-direct-entry"),
        },
      });
      await initialClient.close();
      await close(initialServer);
      initialRepository.close();

      const resolutionRepository = openRepository(databasePath);
      const resolutionServer = createDndMcpHttpServer({
        playSessionRepository: resolutionRepository,
      });
      const resolutionEndpoint = await listen(resolutionServer);
      const firstResolutionClient = await connectHttpClient(resolutionEndpoint);
      const secondResolutionClient =
        await connectHttpClient(resolutionEndpoint);
      const fillAttackRoll = (client: Client) =>
        callToolWithAccess(client, {
          name: "fill_battle_hole",
          arguments: {
            playSessionId,
            subject,
            fill: attackRollFill(16, 14),
          },
        });
      const competingAttackRolls = await Promise.all([
        fillAttackRoll(firstResolutionClient),
        fillAttackRoll(secondResolutionClient),
      ]);
      const attackRollResults = competingAttackRolls.map((result) => {
        if (!isJsonObject(result.structuredContent)) {
          throw new Error("Expected a typed concurrent Battle fill result.");
        }
        const operation = operationResult(result.structuredContent);
        return "result" in operation && isJsonObject(operation.result)
          ? operation.result
          : operation;
      });
      expect(
        attackRollResults.filter((result) => result.tag === "needsHoles"),
      ).toHaveLength(1);
      expect(
        attackRollResults.find(
          (result) =>
            isJsonObject(result.details) &&
            result.details.code === "BATTLE_FILL_HOLE_MISMATCH",
        ),
      ).toMatchObject({
        error: "Battle fill does not match the current Hole frontier.",
        details: { code: "BATTLE_FILL_HOLE_MISMATCH" },
      });

      const rolled = await callStructuredTool(firstResolutionClient, {
        name: "roll_dice",
        arguments: {
          playSessionId,
          groups: [{ dice: 1, dieSize: 8 }],
        },
      });
      expect(rolled).toMatchObject({
        operation: {
          result: {
            groups: expect.any(Array),
          },
        },
        unresolvedInputs: [
          {
            source: { kind: "pendingBattle" },
            inputs: expect.any(Array),
          },
        ],
        nextOperations: expect.arrayContaining(["fill_battle_hole"]),
      });
      const rolledOperation = operationResult(rolled);
      const rolledGroups = arrayField(rolledOperation, "groups");
      const rolledGroup = rolledGroups[0];
      if (!isJsonObject(rolledGroup)) {
        throw new Error("Expected the server-correlated damage roll.");
      }
      const damageResults = arrayField(rolledGroup, "results");
      const damageFilled = await callStructuredTool(firstResolutionClient, {
        name: "fill_battle_hole",
        arguments: {
          playSessionId,
          subject,
          fill: rolledDiceFill("battle:attack:damage-result:1d8+3-slashing", [
            damageResults.map(numberValue),
          ]),
        },
      });
      const damageOperation = operationResult(damageFilled);
      const damageResult = objectField(damageOperation, "result");
      if (damageResult.tag === "needsHoles") {
        const damageEnvelope = objectField(damageOperation, "envelope");
        const damageFrontier = objectField(damageEnvelope, "frontier");
        expect(arrayField(damageFrontier, "holes")).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              kind: "attackDamageDisposition",
              holeId: "battle:attack:damage-disposition",
            }),
          ]),
        );
      }
      const resolved =
        damageResult.tag === "needsHoles"
          ? await callStructuredTool(firstResolutionClient, {
              name: "fill_battle_hole",
              arguments: {
                playSessionId,
                subject,
                fill: {
                  kind: "attackDamageDisposition",
                  holeId: "battle:attack:damage-disposition",
                  value: { kind: "ordinaryDamage" },
                },
              },
            })
          : damageFilled;
      expect(operationResult(resolved)).toMatchObject({
        result: { tag: "resolved" },
      });
      await Promise.all([
        firstResolutionClient.close(),
        secondResolutionClient.close(),
      ]);
      await close(resolutionServer);
      resolutionRepository.close();

      const closeoutRepository = openRepository(databasePath);
      const closeoutServer = createDndMcpHttpServer({
        playSessionRepository: closeoutRepository,
      });
      const closeoutClient = await connectHttpClient(
        await listen(closeoutServer),
      );
      const recoveredBattle = await callStructuredTool(closeoutClient, {
        name: "read_battle_state",
        arguments: { playSessionId },
      });
      const envelope = objectField(
        operationResult(recoveredBattle),
        "envelope",
      );
      const checkpoint = objectField(envelope, "checkpoint");
      const goblin = arrayField(checkpoint, "combatants").find(
        (combatant) =>
          isJsonObject(combatant) &&
          combatant.combatantId === "goblin-direct-entry",
      );
      if (!isJsonObject(goblin)) {
        throw new Error("Expected the recovered Goblin Warrior combatant.");
      }
      expect(goblin.hp).toBeLessThan(7);
      const ended = await callStructuredTool(closeoutClient, {
        name: "end_battle",
        arguments: { playSessionId },
      });
      expect(operationResult(ended)).toMatchObject({
        endedBattleId: "battle:recoverable-direct-entry",
        session: { battleState: { tag: "none" } },
      });
      await closeoutClient.close();
      await close(closeoutServer);
      closeoutRepository.close();

      const finalRepository = openRepository(databasePath);
      const finalServer = createDndMcpHttpServer({
        playSessionRepository: finalRepository,
      });
      const finalClient = await connectHttpClient(await listen(finalServer));
      try {
        const listed = await callStructuredTool(finalClient, {
          name: "list_characters",
          arguments: { playSessionId },
        });
        expect(operationResult(listed)).toMatchObject({
          characters: [
            { characterId: baseline.characterId, status: "available" },
          ],
        });
        expect(listed).toMatchObject({
          projection: { battleState: { tag: "none" } },
        });
      } finally {
        await finalClient.close();
        await close(finalServer);
        finalRepository.close();
      }
    },
    TEST_TIMEOUT,
  );
});

function battleEntryArguments(
  playSessionId: string,
  characterId: string,
  initiativeMode: "direct" | "initialSetup",
): Record<string, unknown> {
  const suffix =
    initiativeMode === "direct" ? "direct-entry" : "initial-setup-entry";
  return {
    playSessionId,
    battleId: `battle:recoverable-${suffix}`,
    initiativeMode,
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId,
        combatantId: `fighter-${suffix}`,
        initiative: 18,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_goblin_warrior",
        combatantId: `goblin-${suffix}`,
        initiative: 7,
        ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  };
}

function numberValue(value: unknown): number {
  if (typeof value !== "number") throw new Error("Expected a rolled number.");
  return value;
}

async function listen(
  server: ReturnType<typeof createDndMcpHttpServer>,
): Promise<URL> {
  const endpoint = await server.listen();
  if (Result.isFailure(endpoint)) throw new Error(endpoint.failure.message);
  return endpoint.success;
}

async function close(
  server: ReturnType<typeof createDndMcpHttpServer>,
): Promise<void> {
  const closed = await server.close();
  if (Result.isFailure(closed)) throw new Error(closed.failure.message);
}

async function connectHttpClient(endpoint: URL): Promise<Client> {
  const client = new Client({
    name: "recoverable-http-client",
    version: "0.1.0",
  });
  const transport = new StreamableHTTPClientTransport(endpoint, {
    requestInit: { headers: { authorization: "Bearer test-access-token" } },
  });
  // SDK 1.29's transport declarations do not satisfy exactOptionalPropertyTypes,
  // although StreamableHTTPClientTransport explicitly implements Transport.
  await client.connect(transport as Transport);
  return client;
}

async function connectClient(
  playSessionRepository: ReturnType<typeof openRepository>,
  toolSurface: McpToolSurface = "regular",
) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const host = createDndMcpProtocolServer(applicationServices, undefined, {
    playSessionRepository,
    toolSurface,
    requestIdentity: {
      tag: "authenticated",
      principalId: testPrincipal,
    },
  });
  const client = new Client({
    name: "recoverable-play-session-client",
    version: "0.1.0",
  });
  await host.server.connect(serverTransport);
  await client.connect(clientTransport);
  return {
    client,
    close: async () => {
      await Promise.allSettled([client.close(), host.server.close()]);
    },
  };
}

const applicationServices = createMcpApplicationServices();

function openRepository(databasePath: string) {
  const repository = openSqlitePlaySessionRepository(
    databasePath,
    applicationServices,
  );
  if (Result.isFailure(repository)) throw new Error(repository.failure.message);
  return repository.success;
}

async function callStructuredTool(
  client: Client,
  input: {
    readonly name: string;
    readonly arguments: Record<string, unknown>;
  },
): Promise<Readonly<Record<string, unknown>>> {
  const publicArguments = await currentPublicActArguments(
    client,
    input.name,
    input.arguments,
  );
  const result = await client.callTool({
    ...input,
    arguments: await acceptancePlaySessionRoutedArgs(
      client,
      input.name,
      publicArguments,
    ),
  });
  expect(result.isError, `${input.name}: ${JSON.stringify(result)}`).not.toBe(
    true,
  );
  if (!isJsonObject(result.structuredContent)) {
    throw new Error(`${input.name} did not return an object payload.`);
  }
  if (input.name === "create_play_session") {
    retainAcceptancePlaySessionAccess(client, {
      playSessionId: stringField(result.structuredContent, "playSessionId"),
    });
  }
  return result.structuredContent;
}

function discoveredProgressionFill(
  payload: Readonly<Record<string, unknown>>,
  classPath: readonly string[],
) {
  const hole = arrayField(operationResult(payload), "holes").find(
    (candidate) => isJsonObject(candidate) && candidate.kind === "progression",
  );
  if (!isJsonObject(hole))
    throw new Error("Expected the initial progression hole.");
  const discoveredClassIds = new Set(
    arrayField(hole, "classes")
      .filter(isJsonObject)
      .map((entry) => stringField(entry, "classUnitId")),
  );
  expect(
    classPath.every((classUnitId) => discoveredClassIds.has(classUnitId)),
  ).toBe(true);
  return {
    kind: "progression",
    holeId: stringField(hole, "holeId"),
    classPath,
  };
}

async function callToolWithAccess(
  client: Client,
  input: {
    readonly name: string;
    readonly arguments: Record<string, unknown>;
  },
) {
  return client.callTool({
    ...input,
    arguments: await acceptancePlaySessionRoutedArgs(
      client,
      input.name,
      input.arguments,
    ),
  });
}

function operationResult(
  envelope: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  if (!isJsonObject(envelope.operation)) {
    throw new Error("Expected a Play Session operation.");
  }
  if (!isJsonObject(envelope.operation.result)) {
    throw new Error("Expected a Play Session operation result.");
  }
  return envelope.operation.result;
}

function arrayField(
  value: Readonly<Record<string, unknown>>,
  field: string,
): readonly unknown[] {
  const result = value[field];
  if (!Array.isArray(result)) throw new Error(`Expected ${field} array.`);
  return result;
}

function stringField(
  value: Readonly<Record<string, unknown>>,
  field: string,
): string {
  const result = value[field];
  if (typeof result !== "string") throw new Error(`Expected ${field} string.`);
  return result;
}

function objectField(
  value: Readonly<Record<string, unknown>>,
  field: string,
): Readonly<Record<string, unknown>> {
  const result = value[field];
  if (!isJsonObject(result)) throw new Error(`Expected ${field} object.`);
  return result;
}

function requireOrdinaryHoleFrontier(
  value: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> {
  if (value.kind !== "holes") {
    throw new Error("Expected an ordinary Hole frontier after recovery.");
  }
  return value;
}

function isJsonObject(
  value: unknown,
): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cancellationArguments(result: unknown) {
  return Schema.decodeUnknownSync(
    Schema.Struct({
      chatGptBattleOperations: Schema.Struct({
        kind: Schema.Literal("ordinaryContinuation"),
        cancellation: Schema.Struct({
          kind: Schema.Literal("available"),
          arguments: CancelBattleActionArgsSchema,
        }),
      }),
    }),
  )(result).chatGptBattleOperations.cancellation.arguments;
}

const restorationMonk = "earned-restoration-monk";
const restorationWizard = "earned-restoration-wizard";

function restorationTool(client: Client, playSessionId: string) {
  return async (name: string, args: Record<string, unknown> = {}) =>
    operationResult(
      await callStructuredTool(client, {
        name,
        arguments: { playSessionId, ...args },
      }),
    );
}

type RestorationTool = ReturnType<typeof restorationTool>;
type RestorationPayload = Readonly<Record<string, unknown>>;

function restorationFrontier(payload: RestorationPayload) {
  return objectField(objectField(payload, "envelope"), "frontier");
}

function restorationCheckpoint(payload: RestorationPayload) {
  return objectField(objectField(payload, "envelope"), "checkpoint");
}

function restorationCreature(payload: RestorationPayload, id: string) {
  const creature = arrayField(restorationCheckpoint(payload), "combatants")
    .filter(isJsonObject)
    .find((row) => row.combatantId === id);
  if (creature === undefined) throw new Error(`Expected combatant ${id}.`);
  return creature;
}

function restorationEffectRefs(creature: RestorationPayload) {
  return arrayField(creature, "activeEffectOccurrences")
    .filter(isJsonObject)
    .map((occurrence) => stringField(occurrence, "effectRef"));
}

function restorationHole(payload: RestorationPayload, kind: string) {
  const frontier = requireOrdinaryHoleFrontier(restorationFrontier(payload));
  const matching = arrayField(frontier, "holes")
    .filter(isJsonObject)
    .filter((hole) => hole.kind === kind);
  const [hole] = matching;
  if (matching.length !== 1 || hole === undefined)
    throw new Error(`Expected one ${kind} hole.`);
  return hole;
}

function restorationFill(hole: RestorationPayload, value: unknown) {
  return {
    kind: stringField(hole, "kind"),
    holeId: stringField(hole, "holeId"),
    value,
  };
}

function restorationSave(hole: RestorationPayload, succeeded: boolean) {
  return restorationFill(hole, {
    outcomes: [
      succeeded
        ? {
            targetId: restorationMonk,
            succeeded: true,
            d20TestRoll: { tag: "single", naturalD20: 18 },
          }
        : { targetId: restorationMonk, succeeded: false, withoutRoll: true },
    ],
  });
}

function expectRestorationRepeatSave(
  payload: RestorationPayload,
  sourceProcedureRef: string,
) {
  const repeat = restorationHole(payload, "savingThrowOutcome");
  expect(repeat).toMatchObject({
    spellConditionEndTurnSave: {
      condition: "paralyzed",
      sourceCombatantId: restorationWizard,
      sourceProcedureRef,
    },
  });
  return repeat;
}

async function removeEarnedCharm(
  invoke: RestorationTool,
  subject: RestorationPayload,
  payload: RestorationPayload,
  sourceProcedureRef: string,
  sourceTurn: RestorationPayload,
) {
  const choice = restorationHole(payload, "selfRestorationChoice");
  expect(choice).toMatchObject({
    sourceProcedureRef,
    sourceTurn,
    conditions: ["charmed"],
  });
  return invoke("fill_battle_hole", {
    subject,
    fill: restorationFill(choice, { kind: "remove", condition: "charmed" }),
  });
}

async function prepareEarnedRestorationBattle(invoke: RestorationTool) {
  const monkCharacter = await finalizeRestorationCharacter(invoke, "monk");
  const wizardCharacter = await finalizeRestorationCharacter(invoke, "wizard");
  const inspectMonk = async () => {
    const view = await invoke("inspect_character_session", {
      characterId: monkCharacter,
    });
    const build = objectField(objectField(view, "detail"), "build");
    return objectField(build, "progression");
  };
  const before = await inspectMonk();
  expect(before).toMatchObject({ startingClass: "class_monk" });
  expect(arrayField(before, "advancements")).toHaveLength(8);
  await invoke("apply_character_session_operation", {
    characterId: monkCharacter,
    operation: {
      kind: "advanceClassLevel",
      levelGain: {
        tag: "classLevelGain",
        classUnitId: "class_monk",
        hitPointRule: { tag: "fixedHigherLevelGain" },
      },
    },
  });
  const earned = await inspectMonk();
  expect(arrayField(earned, "advancements")).toHaveLength(9);
  expect(arrayField(earned, "advancements").at(-1)).toMatchObject({
    classUnitId: "class_monk",
  });

  await invoke("start_battle", {
    battleId: "battle:earned-self-restoration",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: wizardCharacter,
        combatantId: restorationWizard,
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "characterSession",
        characterId: monkCharacter,
        combatantId: restorationMonk,
        initiative: 10,
        ammunitionStocks: [],
      },
    ],
  });
  const charm = await castRestorationSpell(invoke, "charm_person", 1);
  const charmed = restorationCreature(charm.result, restorationMonk);
  expect(charmed.conditions).toEqual(["charmed"]);
  expect(
    restorationCreature(charm.result, restorationWizard).concentrating,
  ).toBe(false);
  const charmRefs = restorationEffectRefs(charmed);
  expect(charmRefs).toHaveLength(1);

  const end = {
    tag: "runtimeCommand",
    actorId: restorationMonk,
    command: "endTurn",
  };
  await invoke("end_turn", { actorId: restorationWizard });
  const first = restorationHole(
    await invoke("end_turn", { actorId: restorationMonk }),
    "selfRestorationChoice",
  );
  expect(first.conditions).toEqual(["charmed"]);
  const sourceRef = stringField(first, "sourceProcedureRef");
  await invoke("fill_battle_hole", {
    subject: end,
    fill: restorationFill(first, { kind: "decline" }),
  });

  const hold = await castRestorationSpell(invoke, "hold_person", 2);
  const held = restorationCreature(hold.result, restorationMonk);
  expect(arrayField(held, "conditions")).toEqual(
    expect.arrayContaining(["charmed", "paralyzed"]),
  );
  expect(
    restorationCreature(hold.result, restorationWizard).concentrating,
  ).toBe(true);
  const distinct = restorationEffectRefs(held).filter(
    (ref) => !charmRefs.includes(ref),
  );
  const [holdEffectRef] = distinct;
  if (distinct.length !== 1 || holdEffectRef === undefined)
    throw new Error("Expected the new Hold Person occurrence.");
  await invoke("end_turn", { actorId: restorationWizard });
  const ordering = await invoke("end_turn", { actorId: restorationMonk });
  return {
    ordering,
    sourceRef,
    holdEffectRef,
    holdProcedureRef: hold.procedureRef,
  };
}

async function castRestorationSpell(
  invoke: RestorationTool,
  spellId: "charm_person" | "hold_person",
  level: number,
) {
  const initial = await invoke("discover_battle_acts");
  const available = restorationFrontier(initial);
  const slotRemaining = (payload: RestorationPayload) => {
    const origin = objectField(
      restorationCreature(payload, restorationWizard),
      "origin",
    );
    const spellcasting = objectField(origin, "spellcasting");
    const slot = arrayField(spellcasting, "spellSlots")
      .filter(isJsonObject)
      .find((entry) => entry.spellLevel === level);
    if (slot === undefined)
      throw new Error("Expected the Wizard's issued spell slot.");
    return slot.expended;
  };
  expect(slotRemaining(initial)).toBe(0);
  const acts = arrayField(available, "acts")
    .filter(isJsonObject)
    .filter((act) => {
      const subject = objectField(act, "subject");
      if (
        subject.tag !== "actionSpell" ||
        subject.actorId !== restorationWizard ||
        objectField(subject, "mode").tag !== "cast"
      )
        return false;
      const presentation = objectField(act, "presentation");
      const invocation = objectField(presentation, "invocation");
      return (
        invocation.tag === "spellSlot" &&
        invocation.spellId === spellId &&
        invocation.slotLevel === level &&
        objectField(invocation, "source").tag === "classSpellcasting"
      );
    });
  const [act] = acts;
  if (acts.length !== 1 || act === undefined)
    throw new Error(`Expected a single paid ${spellId} Cast.`);
  const target = arrayField(act, "initialHoles")
    .filter(isJsonObject)
    .find((hole) => hole.kind === "spellTargetList");
  if (target === undefined) throw new Error("Expected spell target list.");
  const subject = objectField(act, "subject");
  const procedureRef = stringField(subject, "procedureRef");
  const request = objectField(target, "spellTargetSpatialFactRequest");
  expect(request.sourceProcedureRef).toBe(procedureRef);
  const casterId = restorationWizard;
  const targetId = restorationMonk;
  const targeting = await invoke("fill_battle_hole", {
    subject,
    fill: {
      ...restorationFill(target, { targetIds: [targetId] }),
      spatialFacts: [
        {
          kind: "spellTarget",
          casterId,
          targetId,
          sourceProcedureRef: procedureRef,
          ...(request.requiresExactDistance === true
            ? { distanceFeet: 15 }
            : {}),
        },
      ],
      ...(isJsonObject(target.relationshipFactRequest) &&
      target.relationshipFactRequest.kind === "spellTargetIsHostileToCaster"
        ? {
            relationshipFacts: [
              {
                kind: "spellTargetIsHostileToCaster",
                casterId,
                targetId,
                sourceProcedureRef: procedureRef,
                targetIsHostileToCaster: true,
              },
            ],
          }
        : {}),
    },
  });
  const result = await invoke("fill_battle_hole", {
    subject,
    fill: restorationSave(
      restorationHole(targeting, "savingThrowOutcome"),
      false,
    ),
  });
  expect(result.result).toMatchObject({ tag: "resolved" });
  expect(slotRemaining(result)).toBe(1);
  return { result, procedureRef };
}

async function finalizeRestorationCharacter(
  invoke: RestorationTool,
  character: "monk" | "wizard",
) {
  const monk = character === "monk";
  const classId = `class_${character}`;
  const draftId = `draft:earned-restoration-${character}`;
  const created = await invoke("create_character_draft", { draftId });
  const progression = arrayField(created, "holes")
    .filter(isJsonObject)
    .find((hole) => hole.kind === "progression");
  if (progression === undefined)
    throw new Error("Expected initial progression choice.");
  const choice = (holeId: string, ...optionIds: string[]) => ({
    kind: "choice",
    holeId,
    optionIds,
  });
  const apply = async (expectedRevision: number, fills: readonly unknown[]) => {
    const result = await invoke("apply_character_creation_choices", {
      draftId,
      expectedRevision,
      fills,
    });
    expect(result.result).toMatchObject({ tag: "accepted" });
  };
  await apply(0, [
    {
      kind: "progression",
      holeId: stringField(progression, "holeId"),
      classPath: Array.from({ length: monk ? 9 : 3 }, () => classId),
    },
    choice("cc:draft:draft.background", "background_soldier"),
    choice("cc:draft:draft.species", "species_orc"),
    {
      kind: "abilityScores",
      holeId: "cc:draft:draft.abilityScoreGeneration",
      method: "standardArray",
      value: monk
        ? { str: 10, dex: 15, con: 13, int: 12, wis: 14, cha: 8 }
        : { str: 8, dex: 14, con: 13, int: 15, wis: 10, cha: 12 },
    },
    choice("cc:draft:draft.languages", "Dwarvish", "Goblin"),
    choice("cc:draft:draft.alignment", "lawful_good"),
  ]);
  const improvements = [
    { grantLevel: undefined, ability: "dex" },
    { grantLevel: characterClassLevel(8), ability: "wis" },
  ] as const;
  const improvement = "monk_ability_score_improvement_l4";
  await apply(1, [
    choice(
      unitHoleId(classId, "class_skill_proficiency_choice"),
      ...(monk ? ["acrobatics", "stealth"] : ["arcana", "history"]),
    ),
    choice(
      unitHoleId(classId, "class_subclass_choice"),
      monk
        ? "subclass_monk_warrior_of_the_open_hand"
        : "subclass_wizard_evoker",
    ),
    choice(
      unitHoleId("background_soldier", "background_ability_score_increase"),
      "two_and_one:str:con",
    ),
    choice(
      unitHoleId("background_soldier", "background_tool_choice"),
      "tool_dice_set",
    ),
    choice(
      unitHoleId(classId, "class_equipment_choice"),
      monk ? "option_b" : "option_a",
    ),
    choice(
      unitHoleId("background_soldier", "background_equipment_choice"),
      "option_b",
    ),
    ...(monk
      ? [
          choice(
            unitHoleId(classId, "class_tool_proficiency_choice"),
            "tool:tool_lute",
          ),
          ...improvements.map(({ grantLevel }) =>
            choice(
              unitHoleId(improvement, "class_feature_feat_choice", grantLevel),
              "feat_ability_score_improvement",
            ),
          ),
        ]
      : [
          choice(
            unitHoleId(classId, "wizard_cantrip_choices"),
            "light",
            "fire_bolt",
            "ray_of_frost",
          ),
          choice(
            unitHoleId(classId, "wizard_spellbook_choices"),
            "charm_person",
            "detect_magic",
            "mage_armor",
            "magic_missile",
            "shield",
            "sleep",
            "thunderwave",
            "chromatic_orb",
            "hold_person",
            "misty_step",
          ),
          choice(
            unitHoleId(classId, "wizard_prepared_spell_choices"),
            "charm_person",
            "mage_armor",
            "magic_missile",
            "shield",
            "hold_person",
            "misty_step",
          ),
        ]),
  ]);
  await apply(2, [
    choice(
      unitHoleId(classId, "equipment_purchase"),
      monk ? "weapon_quarterstaff" : "weapon_dagger",
    ),
    ...(monk
      ? improvements.map(({ grantLevel, ability }) =>
          choice(
            unitHoleId(
              improvement,
              "class_feature_ability_score_increase_choice",
              grantLevel,
            ),
            `ability_score:${ability}:+2:max20`,
          ),
        )
      : [
          choice(
            unitHoleId("wizard_scholar", "class_feature_proficiency_choice"),
            "arcana",
          ),
          choice(
            unitHoleId("wizard_evocation_savant", "wizard_spellbook_choices"),
            "continual_flame",
            "shatter",
          ),
        ]),
  ]);
  await apply(3, [
    choice(
      loadoutHoleId("weapon_quarterstaff", "weapon"),
      "wielded_one_handed",
    ),
  ]);
  expect(
    (await invoke("finalize_character", { draftId })).finalization,
  ).toMatchObject({ tag: "ready" });
  return characterIdFromDraftId(characterDraftId(draftId));
}

async function currentPublicActArguments(
  client: Client,
  name: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (!("subject" in args)) return args;
  const definition = (await client.listTools()).tools.find(
    (tool) => tool.name === name,
  );
  if (
    !definition?.inputSchema.properties ||
    !("actKey" in definition.inputSchema.properties)
  )
    return args;
  const read = await client.callTool({
    name: "read_battle_state",
    arguments: await acceptancePlaySessionRoutedArgs(
      client,
      "read_battle_state",
      { playSessionId: args.playSessionId },
    ),
  });
  if (!isJsonObject(read.structuredContent))
    throw new Error("Expected owned Battle response");
  const state = Schema.decodeUnknownSync(BattleSessionOutputSchema)(
    operationResult(read.structuredContent),
  );
  const guidance = Schema.decodeUnknownSync(
    Schema.Struct({ chatGptBattleOperations: ChatGptBattleGuidanceSchema }),
  )(read.structuredContent).chatGptBattleOperations;
  if (state.envelope?.frontier.kind !== "acts" || guidance.kind !== "acts")
    throw new Error("Expected current Act choices");
  const index = state.envelope.frontier.acts.findIndex((act) =>
    isDeepStrictEqual(act.subject, args.subject),
  );
  const canonical = state.envelope.frontier.acts[index];
  const offered = guidance.acts[index];
  if (
    !canonical ||
    offered?.kind !== "ready" ||
    offered.label !== canonical.label ||
    offered.summary !== canonical.summary
  )
    throw new Error(
      "Expected canonical presented Act and its corresponding ready call",
    );
  const call = offered.readyCalls.find((call) => call.tool === name);
  if (!call) throw new Error("Expected matching named Act call");
  const { subject: _subject, ...transport } = args;
  return { ...transport, ...call.arguments };
}
