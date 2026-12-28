import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { isDeepStrictEqual } from "node:util";
import { BattleFillSchema } from "@dnd/battle-runtime";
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
import { expect, test } from "vitest";
import type { BattleFill } from "../../battle-runtime/src/battle-state-execution.ts";
import {
  createMcpApplicationServices,
  createMcpPlaySessionRoot,
} from "./composition-root.ts";
import { PlayedSchema } from "./damage-reaction-played.test-support.ts";
import {
  DICE_RANDOM_SOURCE,
  generatedDiceSeed,
} from "./dice-sampling-service.ts";
import {
  EpochMillisecondsSchema,
  PrincipalIdSchema,
} from "./play-session-access.ts";
import { generatedPlaySessionId } from "./play-session.ts";
import { PlaySessionCommandArchive } from "./play-session-command-archive.ts";
import {
  decodePlaySessionContinuation,
  encodePlaySessionContinuation,
} from "./play-session-continuation-codec.ts";
import {
  RECOVERABLE_PLAY_SESSION_FORMAT_VERSION,
  type PlaySessionRepository,
  type RecoverablePlaySessionRecord,
} from "./play-session-repository.ts";
import { createDndMcpProtocolServer } from "./protocol-server.ts";
import {
  RAY,
  RAY_IMPLEMENTATION,
  TARGET,
  TOUCH,
  rayResolver,
  readyRay,
  releaseRay,
  startScene,
  value,
} from "./selected-ray-publication.test-support.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";

type Surface = "regular" | "chatgpt";
const PRINCIPAL = Schema.decodeUnknownSync(PrincipalIdSchema)(
  "principal:selected-ray-publication",
);
const CALLER = { tag: "authenticated" as const, principalId: PRINCIPAL };
const TEST_TIMEOUT_MS = 60_000;

function recordFrom(
  repository: PlaySessionRepository,
  id: RecoverablePlaySessionRecord["playSessionId"],
) {
  const loaded = value(repository.load(id), "load Play Session");
  assert(loaded.tag === "found");
  return loaded.record;
}

function deployedResolver(observe: (fills: readonly BattleFill[]) => boolean) {
  return createMcpApplicationServices({
    battleProcedureDependencies: new Map([
      [RAY_IMPLEMENTATION, rayResolver(observe)],
    ]),
  });
}

function scene() {
  const seed = generatedDiceSeed();
  const services = deployedResolver(() => false);
  const root = createMcpPlaySessionRoot(services, undefined, seed);
  startScene(root);
  const touch = readyRay(root);
  releaseRay(root, true);
  const session = root.sessionStore.battleSession;
  assert(session);
  const touchHp = session.state.combatants.get(TOUCH)?.hp;
  const targetHp = session.state.combatants.get(TARGET)?.hp;
  assert(touchHp !== undefined && targetHp !== undefined);
  const record: RecoverablePlaySessionRecord = {
    playSessionId: generatedPlaySessionId(),
    formatVersion: RECOVERABLE_PLAY_SESSION_FORMAT_VERSION,
    diceReplay: { seed, randomSource: DICE_RANDOM_SOURCE },
    revision: 0,
    operations: value(
      PlaySessionCommandArchive.parse("[]"),
      "create the initial archive",
    ),
    tenure: {
      tag: "saved",
      principalId: PRINCIPAL,
      lastActivityAtMs: Schema.decodeUnknownSync(EpochMillisecondsSchema)(
        Date.now(),
      ),
    },
    continuation: value(
      encodePlaySessionContinuation(root),
      "encode the returned Ray retry",
    ),
  };
  return { touch, touchHp, targetHp, record };
}

async function connect(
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

function dropToolReply(
  { clientTransport, serverTransport }: Awaited<ReturnType<typeof connect>>,
  tool: string,
  atDrop: () => RecoverablePlaySessionRecord,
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
          resolve({ requestId, frame: message, committed: atDrop() });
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

async function readBattle(
  client: Client,
  id: RecoverablePlaySessionRecord["playSessionId"],
) {
  const result = await client.callTool({
    name: "read_battle_state",
    arguments: { playSessionId: id },
  });
  expect(result.isError, JSON.stringify(result.structuredContent)).not.toBe(
    true,
  );
  return Schema.decodeUnknownSync(PlayedSchema)(result.structuredContent)
    .operation.result.envelope;
}

function answerTool(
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
    decoded: Schema.decodeUnknownSync(BattleFillSchema)(fill),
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

function createRow(
  repository: PlaySessionRepository,
  record: RecoverablePlaySessionRecord,
) {
  expect(
    value(
      repository.create(record, {
        maximumGuestSessions: 10,
        maximumSavedSessionsPerPrincipal: 10,
      }),
      "create the saved Ray retry",
    ),
  ).toEqual({ tag: "created" });
}

function assertPaidWorld(
  services: ReturnType<typeof deployedResolver>,
  record: RecoverablePlaySessionRecord,
  maintained: boolean,
  expectedHp: { readonly touch: number; readonly target: number },
) {
  const restored = value(
    decodePlaySessionContinuation(
      services,
      record.diceReplay.seed,
      record.continuation,
    ),
    "open the committed world",
  );
  const world = restored.sessionStore.battleSession?.state;
  assert(world);
  const wizard = world.combatants.get(TOUCH);
  const ray = world.combatants.get(RAY);
  assert(wizard?.origin.kind === "character" && ray);
  expect(wizard.hp).toBe(expectedHp.touch);
  expect(world.combatants.get(TARGET)?.hp).toBe(expectedHp.target);
  expect(wizard.concentration !== null).toBe(maintained);
  expect(
    wizard.origin.spellcasting?.spellSlots.find((pool) => pool.spellLevel === 3)
      ?.expended,
  ).toBe(1);
  expect(world.currentTurnResources.actionTakenThisTurn).toBe(true);
  expect(ray.reactionAvailable).toBe(false);
  expect(world.readiedSpells.has(RAY)).toBe(false);
  expect(
    wizard.activeEffects.filter(
      (effect) =>
        effect.kind === "speedModifier" && effect.sourceCombatantId === RAY,
    ),
  ).toMatchObject([{ change: { kind: "delta", deltaFeet: -10 } }]);
}

async function rejectResend(
  host: Awaited<ReturnType<typeof connect>>,
  repository: PlaySessionRepository,
  id: RecoverablePlaySessionRecord["playSessionId"],
  answer: ReturnType<typeof answerTool>,
) {
  const before = recordFrom(repository, id);
  const response = await host.client.callTool(answer.call);
  expect(response.isError, JSON.stringify(response.structuredContent)).toBe(
    true,
  );
  expect(recordFrom(repository, id)).toEqual(before);
}

async function advanceTurn(
  host: Awaited<ReturnType<typeof connect>>,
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
  expect(result.isError, JSON.stringify(result.structuredContent)).not.toBe(
    true,
  );
  return Schema.decodeUnknownSync(PlayedSchema)(result.structuredContent);
}

const LOST_REPLIES = [
  ["regular", false],
  ["regular", true],
  ["chatgpt", false],
  ["chatgpt", true],
] as const;

test.each(LOST_REPLIES)(
  "%s reopens original Touch after a committed Ray reply is dropped (save %s)",
  async (surface, maintained) => {
    const directory = await mkdtemp(join(tmpdir(), "selected-ray-delivery-"));
    const path = join(directory, "sessions.sqlite");
    const fixture = scene();
    const { playSessionId } = fixture.record;
    const observed: { answer: BattleFill | null; seen: boolean } = {
      answer: null,
      seen: false,
    };
    const services = deployedResolver((fills) => {
      if (
        observed.answer !== null &&
        fills.some((fill) => isDeepStrictEqual(fill, observed.answer))
      )
        observed.seen = true;
      return false;
    });
    try {
      const repository = value(
        openSqlitePlaySessionRepository(path, services),
        "open delivery SQLite",
      );
      let lastWriteFailure: string | undefined;
      const observedRepository: PlaySessionRepository = {
        ...repository,
        commit(record, change) {
          const result = repository.commit(record, change);
          if (Result.isFailure(result))
            lastWriteFailure = result.failure.message;
          return result;
        },
      };
      const host = await connect(surface, services, observedRepository);
      let durable: RecoverablePlaySessionRecord;
      let rayAnswer: ReturnType<typeof answerTool>;
      try {
        createRow(repository, fixture.record);
        const before = await readBattle(host.client, playSessionId);
        expect(before.checkpoint.currentActorId).toBe(TOUCH);
        const reply = answerTool(
          surface,
          playSessionId,
          before.frontier,
          "concentrationSavingThrow",
          {
            succeeded: maintained,
            withoutRoll: true,
          },
        );
        rayAnswer = reply;
        observed.answer = reply.decoded;
        const predecessor = recordFrom(repository, playSessionId);
        const fault = new DatabaseSync(path);
        try {
          fault.exec(`
            CREATE TRIGGER refuse_ray_write
            BEFORE UPDATE OF continuation_json ON play_sessions
            BEGIN
              SELECT RAISE(ABORT, 'selected Ray write interrupted');
            END;
          `);
          try {
            const refused = await host.client.callTool(reply.call);
            expect(
              refused.isError,
              JSON.stringify(refused.structuredContent),
            ).toBe(true);
            expect(refused.content).toEqual([
              {
                type: "text",
                text: JSON.stringify({
                  error: "Play Session storage is unavailable.",
                  details: {
                    code: "PLAY_SESSION_STORAGE_FAILURE",
                    reason: "unreadable",
                  },
                }),
              },
            ]);
            expect(lastWriteFailure).toBe("selected Ray write interrupted");
            expect(observed.seen).toBe(true);
            expect(recordFrom(repository, playSessionId)).toEqual(predecessor);
          } finally {
            fault.exec("DROP TRIGGER refuse_ray_write");
          }
        } finally {
          fault.close();
        }
        observed.seen = false;
        const drop = dropToolReply(host, reply.call.name, () =>
          recordFrom(repository, playSessionId),
        );
        const request = host.client.callTool(reply.call).then(
          (response) => ({ kind: "delivered" as const, response }),
          (error: unknown) => ({ kind: "closed" as const, error }),
        );
        const lost = await Promise.race([
          drop,
          request.then((outcome) => {
            throw Error(`Expected a dropped reply, client ${outcome.kind}`);
          }),
        ]);
        expect(lost.frame.id).toBe(lost.requestId);
        assert(isJSONRPCResponse(lost.frame));
        expect(lost.frame.result.isError).not.toBe(true);
        expect(observed.seen).toBe(true);
        expect(lost.committed.revision).toBe(predecessor.revision + 1);
        expect(lost.committed.continuation).not.toEqual(
          predecessor.continuation,
        );
        durable = lost.committed;
        await host.close();
        expect((await request).kind).toBe("closed");
      } finally {
        await host.close();
        repository.close();
      }

      const fresh = deployedResolver(() => false);
      const reopenedRepository = value(
        openSqlitePlaySessionRepository(path, fresh),
        "reopen delivery SQLite",
      );
      const recoveredHost = await connect(surface, fresh, reopenedRepository);
      try {
        const retained = recordFrom(reopenedRepository, playSessionId);
        expect(retained).toEqual(durable);
        assertPaidWorld(fresh, retained, maintained, {
          touch: fixture.touchHp - 4,
          target: fixture.targetHp,
        });
        await rejectResend(
          recoveredHost,
          reopenedRepository,
          playSessionId,
          rayAnswer,
        );

        const resumed = await readBattle(recoveredHost.client, playSessionId);
        expect(resumed.frontier.replaySubject).toEqual(fixture.touch);
        expect(
          resumed.frontier.holes?.find((hole) => hole.kind === "rolledDice")
            ?.label,
        ).toBe("Spell damage (3d6-necrotic)");
        const damage = answerTool(
          surface,
          playSessionId,
          resumed.frontier,
          "rolledDice",
          [{ results: [1, 2, 3] }],
        );
        const completed = await recoveredHost.client.callTool(damage.call);
        expect(
          completed.isError,
          JSON.stringify(completed.structuredContent),
        ).not.toBe(true);
        const played = Schema.decodeUnknownSync(PlayedSchema)(
          completed.structuredContent,
        );
        const { checkpoint } = played.operation.result.envelope;
        expect(
          checkpoint.combatants.find(
            (creature) => creature.combatantId === TOUCH,
          )?.hp,
        ).toBe(fixture.touchHp - 4 + 3);
        expect(
          checkpoint.combatants.find(
            (creature) => creature.combatantId === TARGET,
          )?.hp,
        ).toBe(fixture.targetHp - 6);
        await rejectResend(
          recoveredHost,
          reopenedRepository,
          playSessionId,
          damage,
        );
        assertPaidWorld(
          fresh,
          recordFrom(reopenedRepository, playSessionId),
          maintained,
          { touch: fixture.touchHp - 4 + 3, target: fixture.targetHp - 6 },
        );
        const targetTurn = await advanceTurn(
          recoveredHost,
          surface,
          playSessionId,
          played,
          TOUCH,
        );
        expect(
          targetTurn.operation.result.envelope.checkpoint.currentActorId,
        ).toBe(TARGET);
        const rayTurn = await advanceTurn(
          recoveredHost,
          surface,
          playSessionId,
          targetTurn,
          TARGET,
        );
        expect(
          rayTurn.operation.result.envelope.checkpoint.currentActorId,
        ).toBe(RAY);
        const touchTurn = await advanceTurn(
          recoveredHost,
          surface,
          playSessionId,
          rayTurn,
          RAY,
        );
        expect(
          touchTurn.operation.result.envelope.checkpoint.currentActorId,
        ).toBe(TOUCH);
        const discovered = await recoveredHost.client.callTool({
          name: "discover_battle_acts",
          arguments: { playSessionId },
        });
        expect(
          discovered.isError,
          JSON.stringify(discovered.structuredContent),
        ).not.toBe(true);
        const choices = Schema.decodeUnknownSync(PlayedSchema)(
          discovered.structuredContent,
        );
        const acts =
          surface === "chatgpt"
            ? choices.chatGptBattleOperations?.acts
            : choices.operation.result.envelope.frontier.acts;
        assert(acts);
        expect(acts.some((act) => act.label === "Vampiric Touch attack")).toBe(
          maintained,
        );
      } finally {
        await recoveredHost.close();
        reopenedRepository.close();
      }
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  },
  TEST_TIMEOUT_MS,
);

test(
  "two public Ray answers contend for the same SQLite revision",
  async () => {
    const directory = await mkdtemp(join(tmpdir(), "selected-ray-race-"));
    const path = join(directory, "sessions.sqlite");
    const fixture = scene();
    const { playSessionId } = fixture.record;
    const attempts: {
      surface: Surface;
      revision: number;
      outcome: "committed" | "revisionConflict";
    }[] = [];
    function repositoryFor(surface: Surface) {
      const services = deployedResolver(() => false);
      const repository = value(
        openSqlitePlaySessionRepository(path, services),
        "open race SQLite",
      );
      const observed: PlaySessionRepository = {
        ...repository,
        commit(record, change) {
          const result = repository.commit(record, change);
          attempts.push({
            surface,
            revision: record.revision,
            outcome: value(result, "commit Ray answer").tag,
          });
          return result;
        },
      };
      return { services, repository: observed };
    }

    const regular = repositoryFor("regular");
    const chatgpt = repositoryFor("chatgpt");
    const first = await connect(
      "regular",
      regular.services,
      regular.repository,
    );
    const second = await connect(
      "chatgpt",
      chatgpt.services,
      chatgpt.repository,
    );
    try {
      createRow(regular.repository, fixture.record);
      const firstRead = await readBattle(first.client, playSessionId);
      const secondRead = await readBattle(second.client, playSessionId);
      expect(secondRead.frontier).toEqual(firstRead.frontier);
      const firstAnswer = answerTool(
        "regular",
        playSessionId,
        firstRead.frontier,
        "concentrationSavingThrow",
        { succeeded: false, withoutRoll: true },
      );
      const secondAnswer = answerTool(
        "chatgpt",
        playSessionId,
        secondRead.frontier,
        "concentrationSavingThrow",
        { succeeded: true, withoutRoll: true },
      );
      attempts.length = 0;
      const predecessor = recordFrom(regular.repository, playSessionId);
      const responses = await Promise.all([
        first.client.callTool(firstAnswer.call),
        second.client.callTool(secondAnswer.call),
      ]);
      expect(attempts).toHaveLength(2);
      expect(attempts.map(({ revision }) => revision)).toEqual([
        predecessor.revision,
        predecessor.revision,
      ]);
      expect(attempts.map(({ outcome }) => outcome)).toEqual([
        "committed",
        "revisionConflict",
      ]);
      const [winner] = attempts;
      assert(winner);
      const winnerIndex = winner.surface === "regular" ? 0 : 1;
      expect(responses[winnerIndex]?.isError).not.toBe(true);
      expect(responses[1 - winnerIndex]?.isError).toBe(true);
      const committed = recordFrom(regular.repository, playSessionId);
      expect(committed.revision).toBe(predecessor.revision + 1);
      expect(recordFrom(chatgpt.repository, playSessionId)).toEqual(committed);
      const reopened = value(
        decodePlaySessionContinuation(
          regular.services,
          committed.diceReplay.seed,
          committed.continuation,
        ),
        "open the winner's world",
      );
      const world = reopened.sessionStore.battleSession?.state;
      assert(world);
      const wizard = world.combatants.get(TOUCH);
      assert(wizard);
      expect(wizard.hp).toBe(fixture.touchHp - 4);
      expect(wizard.concentration !== null).toBe(winner.surface === "chatgpt");
      expect(world.combatants.get(TARGET)?.hp).toBe(fixture.targetHp);
      expect(
        (await readBattle(first.client, playSessionId)).frontier.replaySubject,
      ).toEqual(fixture.touch);
    } finally {
      await Promise.all([first.close(), second.close()]);
      regular.repository.close();
      chatgpt.repository.close();
      await rm(directory, { recursive: true, force: true });
    }
  },
  TEST_TIMEOUT_MS,
);
