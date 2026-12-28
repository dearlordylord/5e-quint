import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { isDeepStrictEqual } from "node:util";
import { isJSONRPCResponse } from "@modelcontextprotocol/sdk/types.js";
import { Result, Schema } from "effect";
import { expect, test } from "vitest";
import type { BattleFill } from "../../battle-runtime/src/battle-state-execution.ts";
import { PlayedSchema } from "./damage-reaction-played.test-support.ts";
import { decodePlaySessionContinuation } from "./play-session-continuation-codec.ts";
import type {
  PlaySessionRepository,
  RecoverablePlaySessionRecord,
} from "./play-session-repository.ts";
import {
  RAY,
  TARGET,
  TOUCH,
  advanceTurn,
  answerTool,
  connect,
  deployedResolver,
  dropToolReply,
  readBattle,
  recordFrom,
  value,
  type Surface,
} from "./selected-ray-mcp.test-support.ts";
import { createRow, scene } from "./selected-ray-publication.test-support.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";

const TEST_TIMEOUT_MS = 60_000;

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
