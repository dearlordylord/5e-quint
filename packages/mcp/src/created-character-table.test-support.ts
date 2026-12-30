// A table whose characters are created with the creation tools, on either tool
// surface.
import { copiedFill } from "./shown-question.test-support.ts";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { characterDraftId } from "@dnd/character-creation-runtime";
import { expect } from "vitest";
import {
  acceptancePlaySessionId,
  get,
  isJsonObject,
  jsonObjectArrayAt,
  type JsonObject,
} from "../test-support/mcp-acceptance-scenarios.ts";
import type { Surface } from "./battle-surface-client.test-support.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import { characterIdFromDraftId } from "./session-store.ts";
import { PlayObserver } from "./table-plays.test-support.ts";

export const characterIdOf = (draftId: string) =>
  String(characterIdFromDraftId(characterDraftId(draftId)));

type Reply = { readonly isError: boolean; readonly payload: JsonObject };

/** A Play Session on one MCP tool surface, played one tool call at a time. */
export async function tableOn(surface: Surface) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const host = createDndMcpProtocolServer(
    createMcpApplicationServices(),
    undefined,
    { toolSurface: surface, requestIdentity: { tag: "localProcess" } },
  );
  const client = new Client({ name: "limited-use", version: "0.1.0" });
  await host.server.connect(serverTransport);
  await client.connect(clientTransport);
  const playSessionId = await acceptancePlaySessionId(client);
  const plays = new PlayObserver(surface);

  const send = async (name: string, args: JsonObject): Promise<Reply> => {
    const response = await client.callTool({
      name,
      arguments: { playSessionId, ...args },
    });
    const [content] = Array.isArray(response.content) ? response.content : [];
    const payload: unknown =
      isJsonObject(content) && typeof content.text === "string"
        ? JSON.parse(content.text)
        : undefined;
    if (!isJsonObject(payload)) throw new Error(`${name}: no payload.`);
    const isError = response.isError === true;
    if (!isError) plays.answered(name, args, payload);
    return { isError, payload };
  };
  const accepted = async (name: string, args: JsonObject) => {
    const reply = await send(name, args);
    expect(reply.isError, JSON.stringify(reply.payload)).toBe(false);
    return reply.payload;
  };

  /** Opens the first act with this summary, the way the surface offers it. */
  const openAct = async (summary: string) => {
    const discovered = await accepted("discover_battle_acts", {});
    const acts = jsonObjectArrayAt(
      discovered,
      "operation.result.envelope.frontier.acts",
    );
    const index = acts.findIndex((act) => act.summary === summary);
    const subject = acts[index]?.subject;
    if (!isJsonObject(subject)) throw new Error(`No act: ${summary}`);
    if (surface === "chatgpt") {
      const [ready] = jsonObjectArrayAt(
        discovered,
        `chatGptBattleOperations.acts.${index}.readyCalls`,
      );
      if (typeof ready?.tool !== "string" || !isJsonObject(ready.arguments))
        throw new Error(`No ready call: ${summary}`);
      await accepted(ready.tool, ready.arguments);
    }
    const sendFill = async (bare: JsonObject) => {
      const fill = copiedFill(
        get(
          (await send("read_battle_state", {})).payload,
          "operation.result.envelope.frontier",
        ),
        bare,
      );
      return surface === "chatgpt"
        ? send("provide_battle_input", { fill })
        : send("fill_battle_hole", { subject, fill });
    };
    return {
      subject,
      send: sendFill,
      answer: async (fill: JsonObject) => {
        const reply = await sendFill(fill);
        expect(reply.isError, JSON.stringify(reply.payload)).toBe(false);
        return reply.payload;
      },
    };
  };
  type OpenAct = Awaited<ReturnType<typeof openAct>>;

  /** Takes the Reaction spell that the open act's interrupt offers. */
  const castReactionSpell = async (interrupted: JsonObject, act: OpenAct) => {
    if (surface === "chatgpt") {
      const cast = jsonObjectArrayAt(
        interrupted,
        "chatGptBattleOperations.readyCalls",
      ).find((call) => call.tool === "cast_spell");
      if (!isJsonObject(cast?.arguments))
        throw new Error("No cast_spell call.");
      return accepted("cast_spell", cast.arguments);
    }
    const frontier = get(interrupted, "operation.result.envelope.frontier");
    const [offered] = isJsonObject(frontier)
      ? jsonObjectArrayAt(frontier, "choices")
      : [];
    const subject = get(offered, "choice.subject");
    if (!isJsonObject(subject)) throw new Error("No Reaction spell offered.");
    return act.answer({
      kind: "interruptDecision",
      holeId: get(frontier, "decisionHole.holeId"),
      value: {
        kind: "resolve",
        responderId: subject.reactorId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: subject.procedureRef,
          fills: [],
        },
      },
    });
  };

  const endTurn = async (actorId: string) => {
    if (surface === "regular") return accepted("end_turn", { actorId });
    const discovered = await accepted("discover_battle_acts", {});
    const [ready] = jsonObjectArrayAt(
      discovered,
      "chatGptBattleOperations.acts",
    )
      .filter((act) => act.label === "End Turn")
      .flatMap((act) => jsonObjectArrayAt(act, "readyCalls"));
    if (!isJsonObject(ready?.arguments)) throw new Error("No End Turn call.");
    return accepted("end_turn", ready.arguments);
  };

  return {
    client,
    plays,
    accepted,
    openAct,
    castReactionSpell,
    endTurn,
    /** Takes an act that asks nothing. */
    takeAct: async (summary: string) => {
      const { subject } = await openAct(summary);
      if (surface === "regular")
        await accepted("resolve_battle_act", { subject });
    },
    spendLimitedUse: (draftId: string, unitId: string) =>
      send(
        surface === "chatgpt"
          ? "spend_limited_use"
          : "apply_character_session_operation",
        {
          characterId: characterIdOf(draftId),
          operation: { kind: "spendLimitedUse", unitId },
        },
      ),
    close: () => Promise.allSettled([client.close(), host.server.close()]),
  };
}
