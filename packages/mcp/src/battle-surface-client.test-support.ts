import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { BattleRuntimeSession } from "@dnd/battle-runtime";
import { Result, Schema } from "effect";
import { expect } from "vitest";
import { createMcpApplicationServices } from "./composition-root.ts";
import { PlaySessionIdSchema } from "./play-session.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import { expectSavedShape } from "./saved-game-shape.test-support.ts";

export const SURFACES = ["regular", "chatgpt"] as const;
export type Surface = (typeof SURFACES)[number];
export type Json = Readonly<Record<string, unknown>>;

const LOCAL_HOST = { tag: "localProcess" } as const;

const HoleSchema = Schema.StructWithRest(
  Schema.Struct({ kind: Schema.String, holeId: Schema.String }),
  [Schema.Record(Schema.String, Schema.Unknown)],
);
const OfferSchema = Schema.Struct({
  label: Schema.String,
  subject: Schema.optionalKey(Schema.Record(Schema.String, Schema.Unknown)),
  initialHoles: Schema.optionalKey(Schema.Array(HoleSchema)),
  readyCalls: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({
        tool: Schema.String,
        arguments: Schema.Record(Schema.String, Schema.Unknown),
      }),
    ),
  ),
});
const PlayedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        frontier: Schema.Struct({
          acts: Schema.optionalKey(Schema.Array(OfferSchema)),
          holes: Schema.optionalKey(Schema.Array(HoleSchema)),
        }),
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({ combatantId: Schema.String, hp: Schema.Number }),
          ),
        }),
      }),
      result: Schema.optionalKey(
        Schema.Struct({
          tag: Schema.String,
          message: Schema.optionalKey(Schema.String),
        }),
      ),
    }),
  }),
  // Only the ChatGPT surface adds what its host acts on.
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({ acts: Schema.optionalKey(Schema.Array(OfferSchema)) }),
  ),
});

/** Calls a tool and returns the JSON of its reply. */
export async function callForJson(client: Client, name: string, args: Json) {
  const { content } = Schema.decodeUnknownSync(
    Schema.Struct({
      content: Schema.Tuple([Schema.Struct({ text: Schema.String })]),
    }),
  )(await client.callTool({ name, arguments: args }));
  const json: unknown = JSON.parse(content[0].text);
  return json;
}

/** Plays one act of a battle given to the server, one answer at a time. */
export async function castOver(
  surface: Surface,
  session: BattleRuntimeSession,
  act: string,
) {
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  const host = createDndMcpProtocolServer(
    createMcpApplicationServices(),
    undefined,
    { toolSurface: surface, requestIdentity: LOCAL_HOST },
  );
  const client = new Client({ name: "battle-surface", version: "0.1.0" });
  await host.server.connect(serverTransport);
  await client.connect(clientTransport);

  const { playSessionId } = Schema.decodeUnknownSync(
    Schema.Struct({ playSessionId: PlaySessionIdSchema }),
  )(await callForJson(client, "create_play_session", {}));
  const dealt = await host.playSessions.run(playSessionId, LOCAL_HOST, (root) =>
    root.sessionStore.storeActiveBattle(session),
  );
  expect(Result.isSuccess(dealt)).toBe(true);
  const callInSession = async (name: string, args: Json) => {
    const json = await callForJson(client, name, { playSessionId, ...args });
    await host.playSessions.run(playSessionId, LOCAL_HOST, (root) =>
      expectSavedShape(root, name),
    );
    return json;
  };
  return {
    ...(await openAct(surface, callInSession, act)),
    async close() {
      await client.close();
      await host.server.close();
    },
  };
}

/**
 * Takes one offered act of a battle, the surface's way. `callInSession` calls
 * a tool in the battle's Play Session and returns the JSON of its reply.
 */
export async function openAct(
  surface: Surface,
  callInSession: (name: string, args: Json) => Promise<unknown>,
  act: string,
) {
  const play = async (name: string, args: Json) => {
    const json = await callInSession(name, args);
    try {
      return Schema.decodeUnknownSync(PlayedSchema)(json);
    } catch {
      throw new Error(`${name}: ${JSON.stringify(json)}`);
    }
  };

  const played = await play("discover_battle_acts", {});
  const offers =
    played.chatGptBattleOperations?.acts ??
    played.operation.result.envelope.frontier.acts ??
    [];
  const offer = offers.find(({ label }) => label === act);
  if (offer === undefined) {
    throw new Error(
      `${act} isn't among ${offers.map(({ label }) => label).join("; ")}.`,
    );
  }
  const [ready] = offer.readyCalls ?? [];
  const opened =
    ready === undefined ? undefined : await play(ready.tool, ready.arguments);
  let questions =
    opened?.operation.result.envelope.frontier.holes ??
    offer.initialHoles ??
    [];

  const requireQuestion = (kind: string) => {
    const question = questions.find((hole) => hole.kind === kind);
    if (question === undefined) {
      throw new Error(
        `${kind} isn't among ${questions.map((hole) => hole.kind).join("; ")}.`,
      );
    }
    return question;
  };

  return {
    /** The act's open question of this kind, as the surface shows it. */
    question: requireQuestion,
    /** Answers the act's question of this kind. */
    async answer(
      kind: string,
      value: Json | readonly Json[] | string,
      spatialFacts?: readonly Json[],
    ) {
      const facts =
        spatialFacts ?? (kind === "spellTargetList" ? [] : undefined);
      const fill = {
        kind,
        holeId: requireQuestion(kind).holeId,
        value,
        ...(facts === undefined ? {} : { spatialFacts: facts }),
      };
      const { envelope, result } = (
        await (surface === "chatgpt"
          ? play("provide_battle_input", { fill })
          : play("fill_battle_hole", { subject: offer.subject, fill }))
      ).operation.result;
      if (result?.tag === "needsHoles") {
        questions = envelope.frontier.holes ?? [];
      }
      return {
        tag: result?.tag,
        message: result?.message,
        hp: (id: string) =>
          envelope.checkpoint.combatants.find(
            ({ combatantId }) => combatantId === id,
          )?.hp,
      };
    },
  };
}
