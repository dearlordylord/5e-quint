import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Result, Schema } from "effect";
import { expect, it } from "vitest";
import {
  acceptancePlaySessionId,
  callTool,
  retainAcceptancePlaySessionAccess,
  statBlockCombatant,
} from "../test-support/mcp-acceptance-scenarios.ts";
import { createMcpApplicationServices } from "./composition-root.ts";
import { decodePrincipalId } from "./play-session-access.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import { openSqlitePlaySessionRepository } from "./recoverable-play-session.ts";
import type { McpToolSurface } from "./mcp-tool-surface.ts";
import { BattlePresentedSnapshotSchema } from "@dnd/battle-runtime";

function offeredActs(payload: Record<string, unknown>) {
  const envelope = payload.envelope;
  if (typeof envelope !== "object" || envelope === null)
    throw new Error("Expected envelope");
  const frontier: unknown = Reflect.get(envelope, "frontier");
  if (typeof frontier !== "object" || frontier === null)
    throw new Error("Expected frontier");
  const acts: unknown = Reflect.get(frontier, "acts");
  if (!Array.isArray(acts)) throw new Error("Expected acts");
  return acts.filter(
    (act): act is Record<string, unknown> =>
      typeof act === "object" && act !== null,
  );
}

async function connected(databasePath: string, toolSurface: McpToolSurface) {
  const services = createMcpApplicationServices();
  const repository = Result.getOrThrow(
    openSqlitePlaySessionRepository(databasePath, services),
  );
  const host = createDndMcpProtocolServer(services, undefined, {
    toolSurface,
    playSessionRepository: repository,
    requestIdentity: {
      tag: "authenticated",
      principalId: Result.getOrThrow(
        decodePrincipalId("principal:green-hag-play"),
      ),
    },
  });
  const client = new Client({ name: "green-hag-play", version: "1" });
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  await host.server.connect(serverTransport);
  await client.connect(clientTransport);
  return {
    client,
    close: async () => {
      await Promise.allSettled([client.close(), host.server.close()]);
      repository.close();
    },
  };
}

it.each(["regular", "chatgpt"] as const)(
  "%s offers readable Green Hag forms after a persisted server restart",
  async (surface) => {
    const directory = await mkdtemp(join(tmpdir(), "green-hag-form-play-"));
    const database = join(directory, "sessions.sqlite");
    let connection = await connected(database, surface);
    try {
      const started = await callTool(connection.client, "start_battle", {
        battleId: "battle:green-hag-forms",
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants: [
          statBlockCombatant("hag", "stat_block_green_hag", 20, []),
        ],
      });
      const sessionId = await acceptancePlaySessionId(connection.client);
      const before = offeredActs(started).filter((act) =>
        String(act.label).includes("Dancing Lights"),
      );
      await connection.close();
      connection = await connected(database, surface);
      retainAcceptancePlaySessionAccess(connection.client, {
        playSessionId: sessionId,
      });
      const reopened = await callTool(
        connection.client,
        "read_battle_state",
        {},
      );
      const after = offeredActs(reopened).filter((act) =>
        String(act.label).includes("Dancing Lights"),
      );
      const pairs = (acts: typeof after) =>
        acts.map((act) => [act.label, act.summary]);
      console.log(
        JSON.stringify({
          surface,
          before: pairs(before),
          after: pairs(after),
          fullAfter: pairs(offeredActs(reopened)),
        }),
      );
      await callTool(connection.client, "end_battle", {});
      expect(pairs(after)).toEqual(pairs(before));
      expect(after).toHaveLength(2);
      expect(after.map((act) => act.label).sort()).toEqual([
        "Dancing Lights (combined Medium form)",
        "Dancing Lights (separate lights)",
      ]);
      expect(
        new Set(pairs(after).map((pair) => JSON.stringify(pair))).size,
      ).toBe(2);
    } finally {
      await connection.close();
      await rm(directory, { recursive: true, force: true });
    }
  },
);

const publicObject = Schema.decodeUnknownSync(
  Schema.Record(Schema.String, Schema.Unknown),
);
const publicObjects = Schema.decodeUnknownSync(
  Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
);

function checkpoint(payload: Record<string, unknown>) {
  return publicObject(publicObject(payload.envelope).checkpoint);
}

function lightEmitters(payload: Record<string, unknown>) {
  return publicObjects(checkpoint(payload).lightEmitters);
}

function ownedEffectOccurrences(payload: Record<string, unknown>) {
  const owner = publicObjects(checkpoint(payload).combatants).find(
    (combatant) => combatant.combatantId === "hag",
  );
  if (owner === undefined) throw new Error("Expected the light effect owner.");
  return publicObjects(owner.activeEffectOccurrences).filter(
    (effect) => effect.activeEffectKind === "movableLightManifestation",
  );
}

function issuedBattleCall(wrapper: Record<string, unknown>, toolName: string) {
  const calls = publicObjects(
    publicObject(wrapper.chatGptBattleOperations).acts,
  ).flatMap((act) =>
    act.readyCalls === undefined ? [] : publicObjects(act.readyCalls),
  );
  const call = calls.find((entry) => entry.tool === toolName);
  if (call === undefined || typeof call.tool !== "string")
    throw new Error(`Expected issued ${toolName} call.`);
  return { tool: call.tool, arguments: publicObject(call.arguments) };
}

function pendingPlacement(payload: Record<string, unknown>) {
  const frontier = publicObject(publicObject(payload.envelope).frontier);
  const hole = publicObjects(frontier.holes).find(
    (entry) => entry.kind === "movableLightPlacement",
  );
  if (hole === undefined) throw new Error("Expected light placement question.");
  return { hole, subject: publicObject(frontier.replaySubject) };
}

it.each(
  (["regular", "chatgpt"] as const).flatMap((surface) =>
    (["separateLights", "combinedMediumForm"] as const).map((form) => ({
      surface,
      form,
    })),
  ),
)(
  "$surface preserves and moves the Hag's $form through a saved restart",
  async ({ surface, form }) => {
    const directory = await mkdtemp(join(tmpdir(), "hag-light-lifecycle-"));
    const database = join(directory, "sessions.sqlite");
    let connection = await connected(database, surface);
    const transcript: unknown[] = [];
    try {
      const started = await callTool(connection.client, "start_battle", {
        battleId: `battle:hag-lights-${form}`,
        initiativeMode: "direct",
        companionAdmissions: [],
        initialCombatants: [
          statBlockCombatant("hag", "stat_block_green_hag", 20, []),
        ],
      });
      transcript.push({ tool: "start_battle", output: started });
      const playSessionId = await acceptancePlaySessionId(connection.client);
      async function request(name: string, args: Record<string, unknown> = {}) {
        const result = await connection.client.callTool({
          name,
          arguments: { playSessionId, ...args },
        });
        transcript.push({ tool: name, args, output: result });
        expect(result.isError).not.toBe(true);
        const wrapper = publicObject(result.structuredContent);
        const payload = publicObject(publicObject(wrapper.operation).result);
        return { wrapper, payload };
      }
      async function select(
        predicate: (act: Record<string, unknown>) => boolean,
      ) {
        const read = await request("read_battle_state");
        if (surface === "regular") {
          const act = offeredActs(read.payload).find(predicate);
          if (act === undefined) throw new Error("Expected offered act.");
          return {
            hole: publicObjects(act.initialHoles)[0],
            subject: publicObject(act.subject),
          };
        }
        const operation = publicObject(read.wrapper.chatGptBattleOperations);
        const act = publicObjects(operation.acts).find(predicate);
        if (act === undefined) throw new Error("Expected offered ChatGPT act.");
        const call = publicObjects(act.readyCalls)[0];
        if (call === undefined || typeof call.tool !== "string")
          throw new Error("Expected offered call.");
        return pendingPlacement(
          (await request(call.tool, publicObject(call.arguments))).payload,
        );
      }
      async function fill(
        selected: {
          hole: Record<string, unknown> | undefined;
          subject: Record<string, unknown>;
        },
        value: unknown,
      ) {
        if (selected.hole === undefined)
          throw new Error("Expected selected placement hole.");
        const input = {
          kind: selected.hole.kind,
          holeId: selected.hole.holeId,
          value,
        };
        return surface === "regular"
          ? request("fill_battle_hole", {
              subject: selected.subject,
              fill: input,
            })
          : request("provide_battle_input", { fill: input });
      }
      async function cancel(payload: Record<string, unknown>) {
        const cancellation = publicObject(payload.actionCancellation);
        await request(
          "cancel_battle_action",
          publicObject(cancellation.arguments),
        );
      }
      const phrase =
        form === "separateLights" ? "separate lights" : "combined Medium form";
      const isCast = (act: Record<string, unknown>) =>
        String(act.label).includes(phrase);
      const placement = (distance: number) => {
        const point = (index: number) => ({
          positionId: `hag-light-${index}`,
          distanceFromCasterFeet: distance,
          nearestSiblingDistanceFeet: 10,
        });
        return form === "separateLights"
          ? {
              mode: "cast",
              form,
              lights: Array.from({ length: 4 }, (_, index) => point(index)),
            }
          : { mode: "cast", form, light: point(0) };
      };
      const invalid = await fill(await select(isCast), placement(999));
      expect(invalid.payload.result).toMatchObject({ tag: "invalid" });
      expect(lightEmitters(invalid.payload)).toEqual([]);
      expect(checkpoint(invalid.payload).turn).toEqual(
        checkpoint(started).turn,
      );
      await cancel(invalid.payload);
      const created = await fill(await select(isCast), placement(30));
      expect(created.payload.result).toMatchObject({ tag: "resolved" });
      const emitters = lightEmitters(created.payload);
      expect(emitters).toHaveLength(form === "separateLights" ? 4 : 1);
      // The lights are derived from one owned effect, not stored again as
      // independent light emitters. Track that occurrence through persistence.
      const occurrences = ownedEffectOccurrences(created.payload);
      expect(occurrences).toHaveLength(1);
      expect(occurrences[0]).toMatchObject({
        kind: "activeEffect",
        activeEffectKind: "movableLightManifestation",
        effectRef: expect.any(String),
      });
      expect(
        publicObjects(checkpoint(created.payload).combatants)[0],
      ).toMatchObject({ concentrating: true });
      for (const emitter of emitters) {
        expect(emitter).toMatchObject({
          sourceCombatantId: "hag",
          emission: { kind: "dim", radiusFeet: 10 },
        });
      }
      // Returned state retains strict ownership even though movement is now offered
      // to a Stat Block. These mutations never enter the stored play session.
      const presented = Schema.toCodecIso(BattlePresentedSnapshotSchema);
      for (const invalidSource of [
        { sourceCombatantId: "missing-owner" },
        { sourceProcedureRef: "missing-source" },
      ]) {
        expect(
          Result.isFailure(
            Schema.decodeUnknownResult(presented)({
              ...checkpoint(created.payload),
              lightEmitters: emitters.map((emitter) => ({
                ...emitter,
                ...invalidSource,
              })),
            }),
          ),
        ).toBe(true);
      }
      await connection.close();
      connection = await connected(database, surface);
      retainAcceptancePlaySessionAccess(connection.client, { playSessionId });
      const reopened = await request("read_battle_state");
      expect(lightEmitters(reopened.payload)).toEqual(emitters);
      expect(ownedEffectOccurrences(reopened.payload)).toEqual(occurrences);
      expect(checkpoint(reopened.payload).storedLightEmitters).toEqual(
        checkpoint(created.payload).storedLightEmitters,
      );
      const movementAct = offeredActs(reopened.payload).find(
        (act) =>
          publicObject(act.subject).tag === "bonusActionSpell" &&
          publicObject(publicObject(act.presentation).invocation).procedure ===
            "movableLightManifestation",
      );
      if (movementAct === undefined)
        throw new Error("Expected offered movement of the live effect.");
      expect(publicObject(movementAct.presentation)).toMatchObject({
        procedureRef: publicObject(movementAct.subject).procedureRef,
        invocation: {
          tag: "spellEffect",
          spellId: "dancing_lights",
          sourceCombatantId: "hag",
          procedure: "movableLightManifestation",
        },
      });
      const isMovement = (act: Record<string, unknown>) =>
        act.label === movementAct.label;
      const moving = await select(isMovement);
      if (moving.hole === undefined)
        throw new Error("Expected movement question.");
      const ids = Schema.decodeUnknownSync(Schema.Array(Schema.String))(
        moving.hole.activeLightIds,
      );
      const movement = (distance: number) => {
        const lights = ids.map((lightId, index) => ({
          lightId,
          positionId: `hag-moved-${index}`,
          distanceFromCasterFeet: 40,
          moveDistanceFeet: distance,
          nearestSiblingDistanceFeet: 10,
        }));
        return form === "separateLights"
          ? { mode: "reposition", form, lights }
          : { mode: "reposition", form, light: lights[0] };
      };
      const rejectedMove = await fill(moving, movement(61));
      expect(rejectedMove.payload.result).toMatchObject({ tag: "invalid" });
      expect(lightEmitters(rejectedMove.payload)).toEqual(emitters);
      expect(checkpoint(rejectedMove.payload).turn).toEqual(
        checkpoint(created.payload).turn,
      );
      await cancel(rejectedMove.payload);
      const moved = await fill(await select(isMovement), movement(10));
      expect(moved.payload.result).toMatchObject({ tag: "resolved" });
      expect(
        lightEmitters(moved.payload).map(
          (emitter) => publicObject(emitter.attachment).lightId,
        ),
      ).toEqual(ids);
      expect(
        lightEmitters(moved.payload).map(
          (emitter) => emitter.sourceProcedureRef,
        ),
      ).toEqual(emitters.map((emitter) => emitter.sourceProcedureRef));
      expect(
        lightEmitters(moved.payload).map(
          (emitter) => publicObject(emitter.attachment).positionId,
        ),
      ).toEqual(ids.map((_, index) => `hag-moved-${index}`));
      expect(ownedEffectOccurrences(moved.payload)).toEqual(occurrences);
      const read = await request("read_battle_state");
      const endConcentration = offeredActs(read.payload).find(
        (act) => publicObject(act.subject).command === "endConcentration",
      );
      if (endConcentration === undefined)
        throw new Error("Expected offered end Concentration.");
      const tools = (await connection.client.listTools()).tools;
      for (const name of surface === "regular"
        ? ["end_turn"]
        : ["end_concentration", "end_turn"]) {
        const tool = tools.find((entry) => entry.name === name);
        if (tool === undefined)
          throw new Error(`Expected live ${name} schema.`);
        transcript.push({ tool: "list_tools", name, schema: tool.inputSchema });
        const properties = publicObject(tool.inputSchema.properties);
        expect(properties).toHaveProperty(
          surface === "regular" ? "actorId" : "actKey",
        );
        if (surface === "chatgpt")
          expect(properties).not.toHaveProperty("subject");
      }
      const concentrationCall =
        surface === "chatgpt"
          ? issuedBattleCall(read.wrapper, "end_concentration")
          : undefined;
      const ended =
        concentrationCall === undefined
          ? await request("resolve_battle_act", {
              subject: endConcentration.subject,
            })
          : await request(concentrationCall.tool, concentrationCall.arguments);
      expect(lightEmitters(ended.payload)).toEqual([]);
      expect(ownedEffectOccurrences(ended.payload)).toEqual([]);
      expect(
        publicObjects(checkpoint(ended.payload).combatants)[0],
      ).toMatchObject({ concentrating: false });
      const turn = offeredActs(ended.payload).find(
        (act) => publicObject(act.subject).command === "endTurn",
      );
      if (turn === undefined) throw new Error("Expected offered end turn.");
      if (surface === "regular") {
        await request("end_turn", {
          actorId: publicObject(turn.subject).actorId,
        });
      } else {
        const turnCall = issuedBattleCall(ended.wrapper, "end_turn");
        await request(turnCall.tool, turnCall.arguments);
      }
      await request("end_battle");
    } finally {
      console.log(JSON.stringify({ surface, form, transcript }));
      await connection.close();
      await rm(directory, { recursive: true, force: true });
    }
  },
);
