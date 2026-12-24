import { chatGptNextOperations } from "./chatgpt/navigation.ts";
import type { ChatGptBattleGuidance } from "./chatgpt/battle-guidance.ts";
import { playSessionProjectionOperationName } from "./chatgpt/protocol-operation.ts";
import { type PlaySessionExecutionOperationName } from "./chatgpt/protocol-operation.ts";
import { STRICT_OBJECT_PARSE_OPTIONS } from "@dnd/shared/json-schema";
import { Result, Schema } from "effect";

import { BattlePresentationEnvelopeSchema } from "./battle-tool-output.ts";
import type { McpPlaySessionRoot } from "./composition-root.ts";
import type { PlaySessionTenureProjection } from "./play-session-access.ts";
import {
  PLAY_SESSION_UNAVAILABLE,
  type PlaySessionId,
} from "./play-session.ts";
import { mcpSessionSummary } from "./session-snapshot-output.ts";
import type { McpSessionSnapshot } from "./session-store.ts";
import {
  errorContent,
  jsonContent,
  jsonSerializablePayload,
} from "./tool-content.ts";
import {
  playSessionToolNames,
  type PlaySessionNextOperationName,
} from "./play-session-tool-contract.ts";
import type { McpSessionSummary } from "./session-snapshot-output.ts";
import {
  unresolvedInputsFrom,
  unresolvedInputsFromBattleEnvelope,
  type OperationProjectionIssue,
  type UnresolvedInputGroup,
} from "./play-session-operation-projection.ts";
import { nextOperationsFrom } from "./play-session-next-operations.ts";
import { battlePresentationEnvelopeForSession } from "./battle-tool-payloads.ts";
import type { OperationResultPath } from "./unresolved-input-source.ts";

export type PlaySessionProtocolResult = {
  readonly content: readonly [
    ReturnType<typeof jsonContent>["content"][number],
    ...ReturnType<typeof jsonContent>["content"][number][],
  ];
  readonly structuredContent: unknown;
  readonly isError?: true;
  readonly _meta?: Readonly<Record<string, unknown>>;
};

/** The envelope as a tool result carries it, with a monster's spells encoded. */
export const encodedBattleEnvelope = Schema.encodeSync(
  BattlePresentationEnvelopeSchema,
  STRICT_OBJECT_PARSE_OPTIONS,
);

export function recoverableOperationResult(
  root: McpPlaySessionRoot,
  operationResult: unknown,
  isError: boolean,
): unknown {
  if (
    !isError ||
    root.sessionStore.getPendingBattleTransaction() === null ||
    root.sessionStore.battleState.tag !== "activeBattle"
  ) {
    return operationResult;
  }
  const battle = battlePresentationEnvelopeForSession(
    root,
    root.sessionStore.battleState.session,
  );
  if (Result.isFailure(battle)) {
    return {
      error: "Battle presentation context is incomplete.",
      details: {
        code: "BATTLE_PRESENTATION_INCOMPLETE",
        issues: battle.failure,
        operationResult,
      },
    };
  }
  const battleEnvelope = encodedBattleEnvelope(battle.success);
  if (isJsonObject(operationResult) && isJsonObject(operationResult.details)) {
    return {
      ...operationResult,
      details: { ...operationResult.details, battleEnvelope },
    };
  }
  return { result: operationResult, battleEnvelope };
}

export function pendingBattleUnresolvedInputs(
  root: McpPlaySessionRoot,
  operationResult: unknown,
  isError: boolean,
):
  | Result.Result<readonly UnresolvedInputGroup[], OperationProjectionIssue>
  | undefined {
  if (
    isError ||
    hasBattleEnvelope(operationResult) ||
    root.sessionStore.getPendingBattleTransaction() === null ||
    root.sessionStore.battleState.tag !== "activeBattle"
  )
    return undefined;
  const battle = battlePresentationEnvelopeForSession(
    root,
    root.sessionStore.battleState.session,
  );
  if (Result.isFailure(battle))
    return Result.fail({
      tag: "operationProjectionDecodeIssue",
      message: JSON.stringify(battle.failure),
    });
  return Result.map(
    unresolvedInputsFromBattleEnvelope(encodedBattleEnvelope(battle.success)),
    (groups) =>
      groups.map((group) => ({
        ...group,
        source: { kind: "pendingBattle" as const },
      })),
  );
}

const BattleActsSchema = Schema.Struct({
  frontier: Schema.Struct({
    acts: Schema.Array(
      Schema.Struct({ initialHoles: Schema.Array(Schema.Unknown) }),
    ),
  }),
});

// `unresolvedInputs` leaves out what an act asks for until it is started.
function offersActWithInputs(operationResult: unknown): boolean {
  if (!isJsonObject(operationResult)) return false;
  const battle = Schema.decodeUnknownResult(BattleActsSchema)(
    operationResult.envelope ?? operationResult.battleEnvelope,
  );
  return (
    Result.isSuccess(battle) &&
    battle.success.frontier.acts.some(
      ({ initialHoles }) => initialHoles.length > 0,
    )
  );
}

function hasBattleEnvelope(value: unknown): boolean {
  if (!isJsonObject(value)) return false;
  return (
    value.envelope !== undefined ||
    value.battleEnvelope !== undefined ||
    (isJsonObject(value.details) && value.details.battleEnvelope !== undefined)
  );
}

export function availablePlaySessionEnvelope(input: {
  readonly chatGptNavigation?: ChatGptBattleGuidance;
  readonly playSessionId: PlaySessionId;
  readonly operationName: PlaySessionExecutionOperationName;
  readonly operationResult: unknown;
  readonly continuationInputs?: Result.Result<
    readonly UnresolvedInputGroup[],
    OperationProjectionIssue
  >;
  readonly projection: McpSessionSnapshot;
  readonly tenure: PlaySessionTenureProjection;
  readonly hasAvailableCharacterSession?: boolean;
  readonly isError?: boolean;
}): PlaySessionProtocolResult | ReturnType<typeof errorContent> {
  const projection = mcpSessionSummary(input.projection);
  const unresolvedInputsResult = unresolvedInputsForEnvelope(input);
  if (Result.isFailure(unresolvedInputsResult)) {
    return errorContent("MCP operation output projection failed.", {
      code: "INVALID_OPERATION_OUTPUT",
      operationName: input.operationName,
      projectionIssue: unresolvedInputsResult.failure,
    });
  }
  const unresolvedInputs = unresolvedInputsResult.success;
  const nextOperations = nextOperationsForEnvelope(
    input,
    projection,
    unresolvedInputs,
  );
  const payload = jsonSerializablePayload({
    tag: "playSessionAvailable",
    playSessionId: input.playSessionId,
    operation: {
      name: input.operationName,
      result: input.operationResult,
    },
    projection,
    tenure: input.tenure,
    unresolvedInputs,
    nextOperations:
      input.chatGptNavigation === undefined
        ? nextOperations
        : chatGptNextOperations(nextOperations, input.chatGptNavigation),
    restoration: { tag: "retained" },
    ...(input.chatGptNavigation === undefined
      ? {}
      : {
          chatGptBattleOperations: input.chatGptNavigation,
        }),
  });
  return {
    ...jsonContent(payload),
    structuredContent: payload,
    ...(input.isError === true ? { isError: true as const } : {}),
  };
}

export function unavailablePlaySessionEnvelope(
  playSessionId: PlaySessionId,
  operationName: PlaySessionExecutionOperationName,
): PlaySessionProtocolResult {
  const payload = jsonSerializablePayload({
    tag: PLAY_SESSION_UNAVAILABLE.tag,
    playSessionId,
    operation: {
      name: operationName,
      result: PLAY_SESSION_UNAVAILABLE,
    },
    projection: null,
    tenure: null,
    unresolvedInputs: [],
    nextOperations: [playSessionToolNames.create],
    restoration: PLAY_SESSION_UNAVAILABLE.restoration,
  });
  return {
    ...jsonContent(payload),
    structuredContent: payload,
    isError: true,
  };
}

function unresolvedInputsForEnvelope(input: {
  readonly operationName: PlaySessionExecutionOperationName;
  readonly operationResult: unknown;
  readonly continuationInputs?: Result.Result<
    readonly UnresolvedInputGroup[],
    OperationProjectionIssue
  >;
  readonly isError?: boolean;
}): Result.Result<readonly UnresolvedInputGroup[], OperationProjectionIssue> {
  const battleEnvelope = embeddedBattleEnvelope(input.operationResult);
  if (battleEnvelope !== undefined) {
    return unresolvedInputsFromBattleEnvelope(
      battleEnvelope.value,
      battleEnvelope.path,
    );
  }
  if (input.continuationInputs !== undefined) return input.continuationInputs;
  if (input.isError === true) return Result.succeed([]);
  return unresolvedInputsFrom(
    playSessionProjectionOperationName(input.operationName),
    input.operationResult,
  );
}

function embeddedBattleEnvelope(
  value: unknown,
): { readonly value: unknown; readonly path: OperationResultPath } | undefined {
  if (!isJsonObject(value)) return undefined;
  if (value.battleEnvelope !== undefined && value.battleEnvelope !== null) {
    return { value: value.battleEnvelope, path: "$.battleEnvelope" };
  }
  return isJsonObject(value.details) &&
    value.details.battleEnvelope !== undefined &&
    value.details.battleEnvelope !== null
    ? {
        value: value.details.battleEnvelope,
        path: "$.details.battleEnvelope",
      }
    : undefined;
}

function nextOperationsForEnvelope(
  input: {
    readonly operationName: PlaySessionExecutionOperationName;
    readonly operationResult: unknown;
    readonly hasAvailableCharacterSession?: boolean;
  },
  projection: McpSessionSummary,
  unresolvedInputs: readonly UnresolvedInputGroup[],
): readonly PlaySessionNextOperationName[] {
  return nextOperationsFrom(
    playSessionProjectionOperationName(input.operationName),
    projection,
    unresolvedInputs.length > 0 || offersActWithInputs(input.operationResult),
    input.hasAvailableCharacterSession === true,
  );
}

function isJsonObject(
  value: unknown,
): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
