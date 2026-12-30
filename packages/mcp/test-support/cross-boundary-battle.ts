import { ChatGptBattleGuidanceSchema } from "../src/chatgpt/battle-guidance-schema.ts";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { characterDraftId } from "@dnd/character-creation-runtime";
import {
  BattlePresentedCheckpointFrontierEnvelopeSchema,
  type BattlePresentedCheckpointFrontierEnvelope,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { Match, Result, Schema } from "effect";
import type { McpToolSurface } from "../src/mcp-tool-surface.ts";

import { characterIdFromDraftId } from "../src/session-store.ts";
import {
  BattleResolutionOutputSchema,
  BattleSessionOutputSchema,
  StartBattleOutputSchema,
} from "../src/battle-tool-output.ts";
import { McpActiveSessionSnapshotSchema } from "../src/session-snapshot-output.ts";
import { PlaySessionIdSchema } from "../src/play-session.ts";
import { createDndMcpProtocolServer } from "../src/protocol-server.ts";
import { createLocalPlaySessionRequestIdentity } from "../src/play-session-request-identity.ts";
import { battlePresentationEnvelopeForSession } from "../src/battle-tool-payloads.ts";
import {
  acceptancePlaySessionId,
  acceptancePlaySessionRoutedArgs,
  withCopiedHoleId,
  attackRollFill,
  attackSubjectFromActs,
  attackTargetFill,
  createAndFinalizeElfWizardFiveWithCounterspell,
  rolledDiceFill,
} from "./mcp-acceptance-scenarios.ts";
import { battleToolWireArgs } from "./battle-tool-wire-args.ts";

type PublishedBattleEnvelope = Schema.Schema.Type<
  typeof BattlePresentedCheckpointFrontierEnvelopeSchema
>;

export const BATTLE_CONSUMER_TOOL_NAMES = [
  "discover_battle_acts",
  "fill_battle_hole",
  "attack",
  "provide_battle_input",
  "decline_reaction",
] as const;
type BattleConsumerToolName = (typeof BATTLE_CONSUMER_TOOL_NAMES)[number];

export type ProductionBattleConsumerSeamCase = {
  readonly tool: BattleConsumerToolName;
  readonly kind:
    | "acts"
    | "holes"
    | "rejected"
    | "interruptDecision"
    | "resolution";
  /** The exact operation result published by the MCP boundary. */
  readonly operationResult: unknown;
  /** The complete MCP result envelope observed by the client. */
  readonly toolResult: unknown;
  /** The exact envelope decoded from that operation result or recovery error. */
  readonly envelope: PublishedBattleEnvelope;
  /** The exact active-session projection paired with the envelope. */
  readonly session: Schema.Schema.Type<typeof McpActiveSessionSnapshotSchema>;
  /** The runtime session that produced the boundary projection. */
  readonly runtimeSession: BattleRuntimeSession;
  /** The typed runtime presentation that produced the MCP wire envelope. */
  readonly runtimeEnvelope: BattlePresentedCheckpointFrontierEnvelope;
};

/**
 * Execute one synthetic Battle through the live runtime and MCP protocol.
 * Consumers use the returned cases to verify that branch identity survives
 * the MCP projection and the React-facing model without rebuilding mechanics.
 */
export async function productionBattleConsumerSeam(
  toolSurface: McpToolSurface = "regular",
): Promise<readonly ProductionBattleConsumerSeamCase[]> {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const identity = createLocalPlaySessionRequestIdentity();
  const host = createDndMcpProtocolServer(undefined, undefined, {
    requestIdentity: identity,
    toolSurface,
  });
  const ordinaryTool = Match.value(toolSurface).pipe(
    Match.when("regular", () => "fill_battle_hole" as const),
    Match.when("chatgpt", () => "provide_battle_input" as const),
    Match.exhaustive,
  );
  const reactionTool = Match.value(toolSurface).pipe(
    Match.when("regular", () => "fill_battle_hole" as const),
    Match.when("chatgpt", () => "decline_reaction" as const),
    Match.exhaustive,
  );
  const { server } = host;
  const client = new Client({
    name: "cross-boundary-battle-seam",
    version: "0.1.0",
  });
  await server.connect(serverTransport);
  await client.connect(clientTransport);

  try {
    const playSessionId = await acceptancePlaySessionId(client);
    const decodedPlaySessionId =
      Schema.decodeUnknownSync(PlaySessionIdSchema)(playSessionId);
    const playSessionCaller = { tag: "localProcess" as const };
    const draftId = "draft:cross-boundary-battle-seam-wizard";
    await createAndFinalizeElfWizardFiveWithCounterspell(client, draftId);
    const wizardCharacterId = String(
      characterIdFromDraftId(characterDraftId(draftId)),
    );
    const startResponse = await call(client, "start_battle", {
      playSessionId,
      battleId: "battle:cross-boundary-seam",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "statBlock",
          ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
          statBlockId: "stat_block_goblin_warrior",
          combatantId: "seam-goblin",
          initiative: 20,
          admissionSource: { kind: "encounterParticipant" },
        },
        {
          kind: "characterSession",
          ammunitionStocks: [],
          characterId: wizardCharacterId,
          combatantId: "seam-wizard",
          initiative: 10,
        },
      ],
    });
    const startOperationResult = operationResult(startResponse);
    const started = Schema.decodeUnknownSync(StartBattleOutputSchema)(
      startOperationResult,
    );
    if (
      started.envelope === null ||
      started.session.battleState.tag !== "activeBattle"
    ) {
      throw new Error("Expected an active Battle from the seam start.");
    }
    const discoveredResponse = await call(client, "discover_battle_acts", {
      playSessionId,
    });
    const discoveredOperationResult = operationResult(discoveredResponse);
    const discovered = Schema.decodeUnknownSync(BattleSessionOutputSchema)(
      discoveredOperationResult,
    );
    if (
      discovered.envelope === null ||
      discovered.session.battleState.tag !== "activeBattle"
    ) {
      throw new Error("Expected an active Battle act frontier.");
    }
    const cases: ProductionBattleConsumerSeamCase[] = [
      seamCase(
        "acts",
        "discover_battle_acts",
        discoveredResponse,
        discoveredOperationResult,
        discovered.envelope,
        discovered.session,
        await runtimeProjection(host, decodedPlaySessionId, playSessionCaller),
      ),
    ];
    const attackSubject = attackSubjectFromActs(
      jsonObject(discoveredOperationResult),
      "seam-goblin",
      "Scimitar",
    );
    if (toolSurface === "chatgpt") {
      const guidance = Schema.decodeUnknownSync(
        Schema.Struct({
          structuredContent: Schema.Struct({
            chatGptBattleOperations: ChatGptBattleGuidanceSchema,
          }),
        }),
      )(discoveredResponse).structuredContent.chatGptBattleOperations;
      if (guidance.kind !== "acts")
        throw new Error("Expected current Act calls.");
      const offered = guidance.acts.find(
        (act) => act.kind === "ready" && act.summary.includes("Scimitar"),
      );
      if (offered?.kind !== "ready")
        throw new Error("Expected current Scimitar call.");
      const selectedResponse = await call(client, "attack", {
        playSessionId,
        ...offered.readyCalls[0].arguments,
      });
      const selectedOperationResult = operationResult(selectedResponse);
      const selected = Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
        selectedOperationResult,
      );
      if (
        selected.result.tag !== "needsHoles" ||
        selected.envelope.frontier.kind !== "holes" ||
        selected.session.battleState.tag !== "activeBattle"
      )
        throw new Error("Expected selected Attack to open its initial holes.");
      cases.push(
        seamCase(
          "holes",
          "attack",
          selectedResponse,
          selectedOperationResult,
          selected.envelope,
          selected.session,
          await runtimeProjection(
            host,
            decodedPlaySessionId,
            playSessionCaller,
          ),
        ),
      );
    }
    const targetResponse = await call(client, ordinaryTool, {
      playSessionId,
      ...(toolSurface === "regular" ? { subject: attackSubject } : {}),
      fill: attackTargetFill(attackSubject, "seam-wizard"),
    });
    const targetOperationResult = operationResult(targetResponse);
    const target = Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
      targetOperationResult,
    );
    if (
      target.result.tag !== "needsHoles" ||
      target.envelope.frontier.kind !== "holes" ||
      target.session.battleState.tag !== "activeBattle"
    ) {
      throw new Error("Expected an ordinary Battle Holes frontier.");
    }
    cases.push(
      seamCase(
        "holes",
        ordinaryTool,
        targetResponse,
        targetOperationResult,
        target.envelope,
        target.session,
        await runtimeProjection(host, decodedPlaySessionId, playSessionCaller),
      ),
    );

    const rejectedResponse = await call(client, ordinaryTool, {
      playSessionId,
      ...(toolSurface === "regular" ? { subject: attackSubject } : {}),
      fill: {
        kind: "attackRoll",
        holeId: "battle:cross-boundary-seam:wrong-hole",
        value: { total: 20, naturalD20: 20 },
      },
    });
    if (rejectedResponse.isError !== true) {
      throw new Error("Expected the seam's stale fill to be rejected.");
    }
    const rejectedPayload = jsonObject(toolPayload(rejectedResponse));
    const rejectedOperationResult = jsonObject(
      rejectedPayload.operation,
    ).result;
    const rejectedDetails = jsonObject(rejectedOperationResult).details;
    const rejectedEnvelope = Schema.decodeUnknownSync(
      BattlePresentedCheckpointFrontierEnvelopeSchema,
    )(jsonObject(rejectedDetails).battleEnvelope);
    const rejectedSession = Schema.decodeUnknownSync(
      McpActiveSessionSnapshotSchema,
    )(rejectedPayload.projection);
    cases.push(
      seamCase(
        "rejected",
        ordinaryTool,
        rejectedResponse,
        rejectedOperationResult,
        rejectedEnvelope,
        rejectedSession,
        await runtimeProjection(host, decodedPlaySessionId, playSessionCaller),
      ),
    );

    const attackResponse = await call(client, ordinaryTool, {
      playSessionId,
      ...(toolSurface === "regular" ? { subject: attackSubject } : {}),
      fill: attackRollFill(20, 20),
    });
    const attackOperationResult = operationResult(attackResponse);
    const attack = Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
      attackOperationResult,
    );
    if (
      attack.result.tag !== "needsHoles" ||
      attack.envelope.frontier.kind !== "interruptDecision" ||
      attack.session.battleState.tag !== "activeBattle"
    ) {
      throw new Error("Expected a durable interrupt decision frontier.");
    }
    cases.push(
      seamCase(
        "interruptDecision",
        ordinaryTool,
        attackResponse,
        attackOperationResult,
        attack.envelope,
        attack.session,
        await runtimeProjection(host, decodedPlaySessionId, playSessionCaller),
      ),
    );

    const interruptResponse = await call(client, reactionTool, {
      playSessionId,
      ...(toolSurface === "regular" ? { subject: attackSubject } : {}),
      fill: {
        kind: "interruptDecision",
        holeId: attack.envelope.frontier.decisionHole.holeId,
        value: { kind: "decline", responderId: "seam-wizard" },
      },
    });
    const interruptOperationResult = operationResult(interruptResponse);
    const interrupt = Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
      interruptOperationResult,
    );
    if (
      interrupt.result.tag !== "needsHoles" ||
      interrupt.envelope.frontier.kind !== "holes" ||
      interrupt.session.battleState.tag !== "activeBattle"
    ) {
      throw new Error("Expected a damage-hole frontier after the interrupt.");
    }
    if (toolSurface === "chatgpt")
      cases.push(
        seamCase(
          "holes",
          reactionTool,
          interruptResponse,
          interruptOperationResult,
          interrupt.envelope,
          interrupt.session,
          await runtimeProjection(
            host,
            decodedPlaySessionId,
            playSessionCaller,
          ),
        ),
      );
    const damageHole = interrupt.envelope.frontier.holes.find(
      (hole) => hole.kind === "rolledDice",
    );
    if (damageHole === undefined) {
      throw new Error("Expected a damage hole after declining the interrupt.");
    }
    const resolutionResponse = await call(client, ordinaryTool, {
      playSessionId,
      ...(toolSurface === "regular" ? { subject: attackSubject } : {}),
      fill: rolledDiceFill(damageHole.holeId, [[5, 5]]),
    });
    const resolutionOperationResult = operationResult(resolutionResponse);
    const resolved = Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
      resolutionOperationResult,
    );
    if (
      resolved.result.tag !== "resolved" ||
      resolved.envelope.frontier.kind !== "acts" ||
      resolved.session.battleState.tag !== "activeBattle"
    ) {
      throw new Error("Expected a resolved Acts frontier after the interrupt.");
    }
    cases.push(
      seamCase(
        "resolution",
        ordinaryTool,
        resolutionResponse,
        resolutionOperationResult,
        resolved.envelope,
        resolved.session,
        await runtimeProjection(host, decodedPlaySessionId, playSessionCaller),
      ),
    );
    return cases;
  } finally {
    await Promise.allSettled([client.close(), server.close()]);
  }
}

export async function submissionBattleRepresentativeResults(
  toolSurface: McpToolSurface = "regular",
): Promise<
  readonly {
    readonly tool: BattleConsumerToolName;
    readonly result: unknown;
    readonly evidence: unknown;
  }[]
> {
  const cases = await productionBattleConsumerSeam(toolSurface);
  return cases.map((battleCase) => ({
    tool: battleCase.tool,
    result: battleCase.toolResult,
    evidence: {
      kind: battleCase.kind,
      operationResult: battleCase.operationResult,
    },
  }));
}

function seamCase(
  kind: ProductionBattleConsumerSeamCase["kind"],
  tool: BattleConsumerToolName,
  toolResult: unknown,
  operationResult: unknown,
  envelope: PublishedBattleEnvelope,
  session: Schema.Schema.Type<typeof McpActiveSessionSnapshotSchema>,
  runtime: RuntimeBattleProjection,
): ProductionBattleConsumerSeamCase {
  return {
    kind,
    tool,
    toolResult,
    operationResult,
    envelope,
    session,
    runtimeEnvelope: runtime.runtimeEnvelope,
    runtimeSession: runtime.session,
  };
}

type RuntimeBattleProjection = {
  readonly session: BattleRuntimeSession;
  readonly runtimeEnvelope: BattlePresentedCheckpointFrontierEnvelope;
};

async function call(
  client: Client,
  name: string,
  args: Record<string, unknown>,
) {
  const routed = await acceptancePlaySessionRoutedArgs(client, name, args);
  return client.callTool({
    name,
    arguments: battleToolWireArgs(name, await withCopiedHoleId(client, routed)),
  });
}

function operationResult(value: unknown): unknown {
  const payload = jsonObject(toolPayload(value));
  return jsonObject(payload.operation).result;
}

function toolPayload(value: unknown): unknown {
  const result = jsonObject(value);
  if (result.structuredContent !== undefined) return result.structuredContent;
  const content = result.content;
  if (!Array.isArray(content)) {
    throw new Error("Expected MCP tool content at the seam.");
  }
  const first = jsonObject(content[0]);
  if (typeof first.text !== "string") {
    throw new Error("Expected text MCP tool content at the seam.");
  }
  return JSON.parse(first.text) as unknown;
}

function jsonObject(value: unknown): Readonly<Record<string, unknown>> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Expected an object seam payload.");
  }
  return value as Readonly<Record<string, unknown>>;
}

async function runtimeProjection(
  host: ReturnType<typeof createDndMcpProtocolServer>,
  playSessionId: Schema.Schema.Type<typeof PlaySessionIdSchema>,
  caller: {
    readonly tag: "localProcess";
  },
): Promise<RuntimeBattleProjection> {
  const result = await host.playSessions.run(playSessionId, caller, (root) => {
    const session = root.sessionStore.battleSession;
    if (session === null) return null;
    const envelope = battlePresentationEnvelopeForSession(root, session);
    if (Result.isFailure(envelope)) {
      throw new Error("Expected the live Battle to have a presentation.");
    }
    return { session, envelope: envelope.success };
  });
  if (Result.isFailure(result) || result.success.value === null) {
    throw new Error("Expected the live MCP Play Session to contain a Battle.");
  }
  const { session, envelope } = result.success.value;
  return { session, runtimeEnvelope: envelope };
}
