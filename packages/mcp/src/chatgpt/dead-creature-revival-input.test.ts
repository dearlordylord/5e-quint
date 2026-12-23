import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Result, Schema } from "effect";
import { expect, it } from "vitest";
import {
  revivifyBattle,
  withKilledCreature,
} from "../../../battle-runtime/src/revivify.test-support.ts";
import { spellTargetId } from "../../../battle-runtime/src/unit-profile-admission-catalog.test-support.ts";
import {
  createDraft2020JsonSchemaValidator,
  requireJsonSchema,
} from "../../test-support/json-schema.ts";
import { BattleResolutionOutputSchema } from "../battle-tool-output.ts";
import { PlaySessionIdSchema } from "../play-session.ts";
import { createDndMcpProtocolServer } from "../protocol-server.ts";
import { ChatGptBattleGuidanceSchema } from "./battle-guidance-schema.ts";

const GuidanceResponse = Schema.Struct({
  chatGptBattleOperations: ChatGptBattleGuidanceSchema,
});
const ResolutionResponse = Schema.Struct({
  operation: Schema.Struct({ result: BattleResolutionOutputSchema }),
  chatGptBattleOperations: ChatGptBattleGuidanceSchema,
});

it("asks for the dead creature's spirit's decision and revives it through MCP", async () => {
  const session = withKilledCreature(revivifyBattle(), spellTargetId);
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const host = createDndMcpProtocolServer(undefined, undefined, {
    toolSurface: "chatgpt",
    requestIdentity: { tag: "localProcess" },
  });
  const client = new Client({ name: "revival-contract", version: "0.1.0" });
  try {
    await host.server.connect(serverTransport);
    await client.connect(clientTransport);
    const created = await client.callTool({
      name: "create_play_session",
      arguments: {},
    });
    const { playSessionId } = Schema.decodeUnknownSync(
      Schema.Struct({ playSessionId: PlaySessionIdSchema }),
    )(created.structuredContent);
    const installed = await host.playSessions.run(
      playSessionId,
      { tag: "localProcess" },
      (root) => root.sessionStore.storeActiveBattle(session),
    );
    expect(Result.isSuccess(installed)).toBe(true);
    const discovery = await client.callTool({
      name: "read_battle_state",
      arguments: { playSessionId },
    });
    const guidance = Schema.decodeUnknownSync(GuidanceResponse)(
      discovery.structuredContent,
    ).chatGptBattleOperations;
    if (guidance.kind !== "acts") throw new Error("Expected current Acts");
    const act = guidance.acts.find(
      (candidate) =>
        candidate.kind === "ready" && candidate.label.includes("Revivify"),
    );
    if (act?.kind !== "ready") throw new Error("Expected the Revivify Act");
    const selected = await client.callTool({
      name: act.readyCalls[0].tool,
      arguments: { playSessionId, ...act.readyCalls[0].arguments },
    });
    const pending = Schema.decodeUnknownSync(ResolutionResponse)(
      selected.structuredContent,
    );
    const { frontier } = pending.operation.result.envelope;
    if (
      frontier.kind !== "holes" ||
      pending.chatGptBattleOperations.kind !== "ordinaryContinuation"
    )
      throw new Error("Expected the target request");
    const hole = frontier.holes.find(({ kind }) => kind === "targetChoice");
    const [input] = pending.chatGptBattleOperations.inputs;
    if (hole?.kind !== "targetChoice" || input === undefined)
      throw new Error("Expected the dead creature target");
    const request = hole.spellTargetSpatialFactRequest;
    if (request === undefined) throw new Error("Expected the target facts");
    const validate = createDraft2020JsonSchemaValidator().getValidator(
      requireJsonSchema(input.fillSchema, "dead creature target fill"),
    );
    const about = {
      casterId: request.casterId,
      targetId: spellTargetId,
      sourceProcedureRef: request.sourceProcedureRef,
    };
    const spellTarget = { kind: "spellTarget", ...about };
    const fillWith = (...spatialFacts: readonly object[]) => ({
      kind: "targetChoice",
      holeId: hole.holeId,
      value: spellTargetId,
      spatialFacts,
    });
    const decision = { kind: "spellTargetSpiritDecision", ...about };
    expect(validate(fillWith(spellTarget)).valid).toBe(false);
    expect(
      validate(fillWith(spellTarget, { ...decision, decision: "maybe" })).valid,
    ).toBe(false);
    const fill = fillWith(spellTarget, { ...decision, decision: "returns" });
    expect(validate(fill).valid).toBe(true);

    const revived = await client.callTool({
      name: "provide_battle_input",
      arguments: { playSessionId, fill },
    });
    const { checkpoint } = Schema.decodeUnknownSync(ResolutionResponse)(
      revived.structuredContent,
    ).operation.result.envelope;
    expect(
      checkpoint.combatants.find(
        ({ combatantId }) => combatantId === spellTargetId,
      ),
    ).toMatchObject({ hp: 1 });
  } finally {
    await client.close();
    await host.server.close();
  }
});
