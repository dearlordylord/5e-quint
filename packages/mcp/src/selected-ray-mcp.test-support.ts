import { fillAsAsked } from "./battle-question-instance.ts";
import assert from "node:assert/strict";
import { BattleFillSchema, combatantId } from "@dnd/battle-runtime";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import {
  isJSONRPCErrorResponse,
  isJSONRPCRequest,
  isJSONRPCResponse,
  type JSONRPCErrorResponse,
  type JSONRPCResultResponse,
  type RequestId,
} from "@modelcontextprotocol/sdk/types.js";
import { Result, Schema } from "effect";
import type { settleBattleRuntimeTransactionWithProcedure } from "../../battle-runtime/src/battle-runtime-transaction.ts";
import { invalidResult } from "../../battle-runtime/src/battle-reducer/result-helpers.ts";
import type { BattleFill } from "../../battle-runtime/src/battle-state-execution.ts";
import { resolveCandidateReadiedSpell } from "../../battle-runtime/src/lab1349-paid-owner/candidate-ray.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { PlayedSchema } from "./damage-reaction-played.test-support.ts";
import { PrincipalIdSchema } from "./play-session-access.ts";
import type {
  PlaySessionRepository,
  RecoverablePlaySessionRecord,
} from "./play-session-repository.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";

export const TOUCH = combatantId("touch-caster");
export const RAY = combatantId("ray-caster");
export const TARGET = combatantId("ogre");
export const CORE_RAY_IMPLEMENTATION = "lab1349/ordered-hit-ray/v1";
export const RAY_IMPLEMENTATION = "lab1349/ray/v1";
export const SAVE_REFUSAL = "Configured Ray refuses this corrected save";
type Procedure = Parameters<
  typeof settleBattleRuntimeTransactionWithProcedure
>[0]["procedure"];

export function rayResolver(
  observe: (fills: readonly BattleFill[]) => boolean,
  execute = resolveCandidateReadiedSpell,
): Procedure["resolve"] {
  return ({ input, interruptRouteOptions }) => {
    const { subject } = input;
    assert(
      subject.tag === "runtimeCommand" &&
        subject.command === "releaseReadiedSpell",
    );
    if (observe(input.fills))
      return invalidResult(input.state, "invalidFill", SAVE_REFUSAL);
    return execute({ ...input, subject }, interruptRouteOptions);
  };
}

export function value<A, E>(result: Result.Result<A, E>, boundary: string): A {
  if (Result.isFailure(result))
    throw Error(`${boundary}: ${JSON.stringify(result.failure)}`);
  return result.success;
}

export type Surface = "regular" | "chatgpt";
export const PRINCIPAL = Schema.decodeUnknownSync(PrincipalIdSchema)(
  "principal:selected-ray-publication",
);
const CALLER = { tag: "authenticated" as const, principalId: PRINCIPAL };
export function recordFrom(
  repository: PlaySessionRepository,
  id: RecoverablePlaySessionRecord["playSessionId"],
) {
  const loaded = value(repository.load(id), "load Play Session");
  assert(loaded.tag === "found");
  return loaded.record;
}

export function deployedResolver(
  observe: (fills: readonly BattleFill[]) => boolean,
) {
  return createMcpApplicationServices({
    battleProcedureDependencies: new Map([
      [RAY_IMPLEMENTATION, rayResolver(observe)],
    ]),
  });
}

export async function connect(
  surface: Surface,
  applicationServices: ReturnType<typeof createMcpApplicationServices>,
  repository: PlaySessionRepository,
) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const host = createDndMcpProtocolServer(applicationServices, undefined, {
    playSessionRepository: repository,
    toolSurface: surface,
    requestIdentity: CALLER,
  });
  const client = new Client({ name: "selected-ray-publication", version: "1" });
  await host.server.connect(serverTransport);
  await client.connect(clientTransport);
  return {
    client,
    clientTransport,
    serverTransport,
    close: async () => {
      await Promise.allSettled([client.close(), host.server.close()]);
    },
  };
}

type SeenReply = {
  readonly requestId: RequestId;
  readonly frame: JSONRPCResultResponse | JSONRPCErrorResponse;
};

export function dropToolReply(
  { clientTransport, serverTransport }: Awaited<ReturnType<typeof connect>>,
  tool: string,
  atDrop: (reply: SeenReply) => RecoverablePlaySessionRecord,
) {
  return new Promise<
    SeenReply & { readonly committed: RecoverablePlaySessionRecord }
  >((resolve, reject) => {
    let requestId: RequestId | undefined;
    const sendToServer = clientTransport.send.bind(clientTransport);
    clientTransport.send = (message, options) => {
      if (
        isJSONRPCRequest(message) &&
        message.method === "tools/call" &&
        message.params?.name === tool
      )
        requestId = message.id;
      return sendToServer(message, options);
    };
    const sendToClient = serverTransport.send.bind(serverTransport);
    serverTransport.send = async (message, options) => {
      if (
        requestId !== undefined &&
        (isJSONRPCResponse(message) || isJSONRPCErrorResponse(message)) &&
        message.id === requestId
      ) {
        try {
          resolve({
            requestId,
            frame: message,
            committed: atDrop({ requestId, frame: message }),
          });
        } catch (error) {
          reject(error);
        }
        return;
      }
      return sendToClient(message, options);
    };
  });
}

type PublicEnvelope =
  (typeof PlayedSchema.Type)["operation"]["result"]["envelope"];

export async function readBattle(
  client: Client,
  id: RecoverablePlaySessionRecord["playSessionId"],
) {
  const result = await client.callTool({
    name: "read_battle_state",
    arguments: { playSessionId: id },
  });
  assert.notEqual(
    result.isError,
    true,
    JSON.stringify(result.structuredContent),
  );
  return Schema.decodeUnknownSync(PlayedSchema)(result.structuredContent)
    .operation.result.envelope;
}

export function answerTool(
  surface: Surface,
  id: RecoverablePlaySessionRecord["playSessionId"],
  frontier: PublicEnvelope["frontier"],
  kind: string,
  outcome: unknown,
) {
  const hole = frontier.holes?.find((candidate) => candidate.kind === kind);
  assert(frontier.kind === "holes" && hole && typeof hole.holeId === "string");
  assert(frontier.replaySubject);
  const fill = { kind, holeId: hole.holeId, value: outcome };
  return {
    decoded: fillAsAsked(Schema.decodeUnknownSync(BattleFillSchema)(fill)),
    call:
      surface === "chatgpt"
        ? {
            name: "provide_battle_input",
            arguments: { playSessionId: id, fill },
          }
        : {
            name: "fill_battle_hole",
            arguments: {
              playSessionId: id,
              subject: frontier.replaySubject,
              fill,
            },
          },
  };
}

export async function advanceTurn(
  host: { readonly client: Client },
  surface: Surface,
  playSessionId: RecoverablePlaySessionRecord["playSessionId"],
  played: typeof PlayedSchema.Type,
  actorId: string,
) {
  const endOffer = played.chatGptBattleOperations?.acts
    ?.flatMap((act) => act.readyCalls ?? [])
    .find((ready) => ready.tool === "end_turn");
  if (surface === "chatgpt") assert(endOffer);
  const result = await host.client.callTool({
    name: "end_turn",
    arguments: endOffer
      ? { ...endOffer.arguments, playSessionId }
      : { playSessionId, actorId },
  });
  assert.notEqual(
    result.isError,
    true,
    JSON.stringify(result.structuredContent),
  );
  return Schema.decodeUnknownSync(PlayedSchema)(result.structuredContent);
}
