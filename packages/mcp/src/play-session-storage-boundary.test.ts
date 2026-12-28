import {
  battleId,
  discoverBattleActs,
  settleBattleRuntimeTransaction,
} from "@dnd/battle-runtime";
import {
  characterSheetId,
  createFreshCharacterSheet,
} from "@dnd/character-sheet-runtime";
import { Hp } from "@dnd/shared/types";
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { handleToolCall } from "./server.ts";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { Effect, Result, Schema } from "effect";
import { expect, test } from "vitest";
import {
  createMcpApplicationServices,
  createMcpPlaySessionRoot,
} from "./composition-root.ts";
import {
  DICE_RANDOM_SOURCE,
  generatedDiceSeed,
} from "./dice-sampling-service.ts";
import {
  EpochMillisecondsSchema,
  PrincipalIdSchema,
} from "./play-session-access.ts";
import { PlaySessionCommandArchive } from "./play-session-command-archive.ts";
import {
  encodePlaySessionContinuation,
  decodePlaySessionContinuation,
} from "./play-session-continuation-codec.ts";
import {
  RECOVERABLE_PLAY_SESSION_FORMAT_VERSION,
  type PlaySessionRepositoryCommit,
  type RecoverablePlaySessionRecord,
} from "./play-session-repository.ts";
import { generatedPlaySessionId, decodePlaySessionId } from "./play-session.ts";
import { playSessionAccessFailureContent } from "./play-session-management-protocol.ts";
import { createRecoverablePlaySessionRegistry } from "./recoverable-play-session.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";

function value<A, E>(result: Result.Result<A, E>): A {
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  return result.success;
}
const tenure = {
  tag: "saved" as const,
  principalId: Schema.decodeUnknownSync(PrincipalIdSchema)(
    "principal:synthetic-storage-boundary",
  ),
  lastActivityAtMs: Schema.decodeUnknownSync(EpochMillisecondsSchema)(1000),
};

test("atomically replaces one canonical snapshot, preserves archive bytes, and resumes the actual random stream", async () => {
  const directory = await mkdtemp(join(tmpdir(), "dnd-continuation-storage-"));
  const path = join(directory, "sessions.sqlite");
  const seed = generatedDiceSeed();
  const root = createMcpPlaySessionRoot(undefined, undefined, seed);
  const archive =
    '[\n {"admissionVersion":2,"name":"source-only-command","operatorMetadata":{"release":"synthetic-source"}} \n]  ';
  const initial: RecoverablePlaySessionRecord = {
    playSessionId: generatedPlaySessionId(),
    formatVersion: RECOVERABLE_PLAY_SESSION_FORMAT_VERSION,
    diceReplay: { seed, randomSource: DICE_RANDOM_SOURCE },
    revision: 0,
    operations: value(PlaySessionCommandArchive.parse(archive)),
    tenure,
    continuation: value(encodePlaySessionContinuation(root)),
  };
  const repository = value(openSqlitePlaySessionRepository(path, root));
  const database = new DatabaseSync(path);
  try {
    expect(
      value(
        repository.create(initial, {
          maximumGuestSessions: 10,
          maximumSavedSessionsPerPrincipal: 10,
        }),
      ),
    ).toEqual({ tag: "created" });
    await Effect.runPromise(
      root.diceSampling.sample([{ dice: 2, dieSize: 20 }]),
    );
    const fighter = value(
      createFreshCharacterSheet({
        characterId: characterSheetId("character:storage-fighter"),
        build: buildFor("fighter", 1),
        unitLibrary: root.unitLibrary,
        hitPointMaximumReduction: Hp(0),
        tempHp: Hp(0),
        conditions: [],
      }),
    );
    root.sessionStore.characters.set(fighter);
    const started = handleToolCall(root, "start_battle", {
      battleId: "battle:stored-pending-selection",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "statBlock",
          statBlockId: "stat_block_goblin_warrior",
          combatantId: "goblin",
          initiative: 20,
          ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
          admissionSource: { kind: "encounterParticipant" },
        },
        {
          kind: "characterSession",
          characterId: fighter.characterId,
          combatantId: "fighter",
          initiative: 10,
          ammunitionStocks: [],
        },
      ],
    });
    expect("isError" in started && started.isError).not.toBe(true);
    const session = root.sessionStore.battleSession;
    if (session === null) throw new Error("Expected an active Battle.");
    const act = discoverBattleActs(session)[0];
    if (act === undefined) throw new Error("Expected a Battle act.");
    const pending = settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject: act.subject, fills: [] },
      statBlockCatalog: root.battleStatBlockExecutionCatalog,
    });
    expect(pending.tag).toBe("needsHoles");
    value(root.sessionStore.storeBattleTransactionResult(session, pending));
    const selection = root.sessionStore.getPendingBattleSelection();
    if (selection === null) throw new Error("Expected a pending selection.");
    const next = value(encodePlaySessionContinuation(root));
    expect(JSON.stringify(next)).toContain('"development"');
    expect(JSON.stringify(next)).not.toContain('"constitutionModifierAtGain"');
    const change: PlaySessionRepositoryCommit = {
      continuation: next,
      tenure,
      operation: {
        name: "roll_dice" as const,
        args: { groups: [{ dice: 2, dieSize: 20 }] },
      },
    };
    expect(value(repository.commit(initial, change))).toEqual({
      tag: "committed",
    });
    expect(value(repository.commit(initial, change))).toEqual({
      tag: "revisionConflict",
    });
    expect(
      database.prepare("SELECT COUNT(*) AS count FROM play_sessions").get(),
    ).toEqual({ count: 1 });
    const stored = value(repository.load(initial.playSessionId));
    if (stored.tag !== "found") throw new Error("Expected a retained session.");
    const close = archive.lastIndexOf("]");
    expect(stored.record.operations.json).toBe(
      archive.slice(0, close) +
        "," +
        JSON.stringify(change.operation) +
        archive.slice(close),
    );
    expect(stored.record.operations.length).toBe(2);
    expect(stored.record.continuation).toEqual(next);
    const restored = value(
      decodePlaySessionContinuation(root, seed, stored.record.continuation),
    );
    expect(
      restored.sessionStore.characters.get(fighter.characterId),
    ).toMatchObject({
      tag: "inBattle",
      sheet: { build: fighter.build, hitPoints: fighter.hitPoints },
    });
    expect(handleToolCall(restored, "read_battle_state", {})).toEqual(
      handleToolCall(root, "read_battle_state", {}),
    );
    expect(restored.sessionStore.getPendingBattleSelection()?.selectionId).toBe(
      selection.selectionId,
    );
    const cancelled = handleToolCall(restored, "cancel_battle_action", {
      expectedSelectionId: selection.selectionId,
    });
    expect("isError" in cancelled && cancelled.isError).not.toBe(true);
    expect(
      await Effect.runPromise(
        restored.diceSampling.sample([{ dice: 3, dieSize: 6 }]),
      ),
    ).toEqual(
      await Effect.runPromise(
        root.diceSampling.sample([{ dice: 3, dieSize: 6 }]),
      ),
    );
    database
      .prepare(
        "UPDATE play_sessions SET format_version = 5 WHERE play_session_id = ?",
      )
      .run(initial.playSessionId);
    expect(repository.load(initial.playSessionId)).toMatchObject({
      _tag: "Failure",
      failure: {
        reason: "invalidStoredRecord",
        message: expect.stringContaining("format_version"),
      },
    });
  } finally {
    database.close();
    repository.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("rejects malformed archives without interpreting command names or admission metadata", () => {
  expect(Result.isFailure(PlaySessionCommandArchive.parse("["))).toBe(true);
  expect(
    Result.isFailure(PlaySessionCommandArchive.parse('{"not":"an array"}')),
  ).toBe(true);
  expect(Result.isFailure(PlaySessionCommandArchive.parse("[null]"))).toBe(
    true,
  );
  expect(
    value(
      PlaySessionCommandArchive.parse(
        '[{"admissionVersion":999,"name":"unknown-source-operation","args":{}}]',
      ),
    ).length,
  ).toBe(1);
});

test("validates every stored continuation before open without changing unready storage", async () => {
  const directory = await mkdtemp(join(tmpdir(), "dnd-storage-readiness-"));
  const path = join(directory, "sessions.sqlite");
  const seed = generatedDiceSeed();
  const root = createMcpPlaySessionRoot(undefined, undefined, seed);
  const continuation = value(encodePlaySessionContinuation(root));
  const repository = value(openSqlitePlaySessionRepository(path, root));
  try {
    let last = generatedPlaySessionId();
    for (let index = 1; index <= 101; index++) {
      last = value(
        decodePlaySessionId(
          `play-session:00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
        ),
      );
      const record: RecoverablePlaySessionRecord = {
        playSessionId: last,
        formatVersion: RECOVERABLE_PLAY_SESSION_FORMAT_VERSION,
        diceReplay: { seed, randomSource: DICE_RANDOM_SOURCE },
        revision: 0,
        operations: PlaySessionCommandArchive.empty(),
        tenure,
        continuation,
      };
      expect(
        value(
          repository.create(record, {
            maximumGuestSessions: 200,
            maximumSavedSessionsPerPrincipal: 200,
          }),
        ),
      ).toEqual({ tag: "created" });
    }
    repository.close();
    const database = new DatabaseSync(path);
    database.exec("PRAGMA journal_mode = DELETE");
    database
      .prepare(
        "UPDATE play_sessions SET continuation_json = ? WHERE play_session_id = ?",
      )
      .run('{"root":0,"nodes":[]}', last);
    database.close();
    expect(openSqlitePlaySessionRepository(path, root)).toMatchObject({
      _tag: "Failure",
      failure: { reason: "invalidStoredRecord" },
    });
    const inspected = new DatabaseSync(path, { readOnly: true });
    expect(
      inspected.prepare("SELECT COUNT(*) AS count FROM play_sessions").get(),
    ).toEqual({ count: 101 });
    expect(inspected.prepare("PRAGMA journal_mode").get()).toEqual({
      journal_mode: "delete",
    });
    expect(
      inspected
        .prepare(
          "SELECT continuation_json FROM play_sessions WHERE play_session_id = ?",
        )
        .get(last),
    ).toEqual({ continuation_json: '{"root":0,"nodes":[]}' });
    inspected.close();
    const repair = new DatabaseSync(path);
    repair
      .prepare(
        "UPDATE play_sessions SET continuation_json = ? WHERE play_session_id = ?",
      )
      .run(JSON.stringify(continuation), last);
    repair
      .prepare(
        "UPDATE play_sessions SET play_session_id = '' WHERE play_session_id = ?",
      )
      .run(last);
    repair.close();
    expect(openSqlitePlaySessionRepository(path, root)).toMatchObject({
      _tag: "Failure",
      failure: { reason: "invalidStoredRecord" },
    });
  } finally {
    repository.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("refuses a call whose game couldn't be opened again, and keeps the last good game", async () => {
  const seed = generatedDiceSeed();
  const services = createMcpApplicationServices();
  const repository = value(
    openSqlitePlaySessionRepository(":memory:", services),
  );
  const caller = {
    tag: "authenticated" as const,
    principalId: tenure.principalId,
  };
  const fighter = value(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:storage-fighter"),
      build: buildFor("fighter", 1),
      unitLibrary: services.unitLibrary,
      hitPointMaximumReduction: Hp(0),
      tempHp: Hp(0),
      conditions: [],
    }),
  );
  try {
    const registry = createRecoverablePlaySessionRegistry({
      applicationServices: services,
      repository,
      playSessionIdFactory: generatedPlaySessionId,
      diceReplayFactory: () => ({ seed, randomSource: DICE_RANDOM_SOURCE }),
    });
    const { playSessionId } = value(registry.create(caller));
    const charactersNow = async () =>
      value(
        await registry.run(playSessionId, caller, ({ sessionStore }) =>
          Array.from(sessionStore.characters.entries(), ([, sheet]) => sheet),
        ),
      ).value;
    value(
      await registry.run(playSessionId, caller, ({ sessionStore }) =>
        sessionStore.characters.set(fighter),
      ),
    );

    // The type of a saved character doesn't describe the last field.
    const undescribed = {
      tag: "inBattle" as const,
      sheet: fighter,
      battleId: battleId("battle:storage"),
      storedByMistake: true,
    };
    const refused = await registry.run(
      playSessionId,
      caller,
      ({ sessionStore }) => sessionStore.characters.set(undescribed),
    );
    if (Result.isSuccess(refused)) throw new Error("Expected a refusal.");
    expect(refused.failure).toMatchObject({ reason: "gameWouldNotReopen" });
    expect(playSessionAccessFailureContent(refused.failure)).toMatchObject({
      isError: true,
      content: [
        {
          text: expect.stringContaining(
            "The game is as it was before the call.",
          ),
        },
      ],
    });
    expect(await charactersNow()).toEqual([
      expect.objectContaining({ characterId: fighter.characterId }),
    ]);
  } finally {
    repository.close();
  }
});
