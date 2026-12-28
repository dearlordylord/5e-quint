import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { settleBattleRuntimeTransaction } from "@dnd/battle-runtime";
import { Result, Schema } from "effect";
import { expect, test } from "vitest";
import { battlePendingTransactionEnvelopeForSession } from "../../battle-runtime/src/battle-runtime-transaction.ts";
import {
  concentrationSavingThrowFill,
  findHole,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import type { BattleFill } from "../../battle-runtime/src/battle-state-execution.ts";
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
import { generatedPlaySessionId } from "./play-session.ts";
import { PlaySessionCommandArchive } from "./play-session-command-archive.ts";
import {
  decodePlaySessionContinuation,
  encodeOpenablePlaySessionContinuation,
  encodePlaySessionContinuation,
} from "./play-session-continuation-codec.ts";
import {
  RECOVERABLE_PLAY_SESSION_FORMAT_VERSION,
  type RecoverablePlaySessionRecord,
} from "./play-session-repository.ts";
import { createRecoverablePlaySessionRegistry } from "./recoverable-play-session.ts";
import {
  RAY_IMPLEMENTATION,
  SAVE_REFUSAL,
  TOUCH,
  pendingFrontier,
  rayResolver,
  readyRay,
  releaseRay,
  startScene,
  value,
} from "./selected-ray-publication.test-support.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";

test.each(["missing", "configured", "poison"] as const)(
  "reopens the committed selected Ray with deployment mode %s",
  async (mode) => {
    const directory = mkdtempSync(join(tmpdir(), "selected-ray-play-session-"));
    const seed = generatedDiceSeed();
    const originalDependencies = new Map([
      [RAY_IMPLEMENTATION, rayResolver(() => false)],
    ]);
    const producer =
      mode === "missing"
        ? undefined
        : createMcpApplicationServices({
            battleProcedureDependencies: originalDependencies,
          });
    const root = createMcpPlaySessionRoot(producer, undefined, seed);
    const correction: { answer: BattleFill | null; observed: boolean } = {
      answer: null,
      observed: false,
    };
    const consumerDependencies = new Map([
      [
        RAY_IMPLEMENTATION,
        rayResolver((fills) => {
          if (
            correction.answer === null ||
            !fills.some((fill) => isDeepStrictEqual(fill, correction.answer))
          )
            return false;
          correction.observed = true;
          return mode === "poison";
        }),
      ],
    ]);
    const fresh =
      mode === "missing"
        ? createMcpApplicationServices()
        : createMcpApplicationServices({
            battleProcedureDependencies: consumerDependencies,
          });
    consumerDependencies.clear();

    try {
      startScene(root);
      const touch = readyRay(root);
      const originalOffer = pendingFrontier(root);
      const initial: RecoverablePlaySessionRecord = {
        playSessionId: generatedPlaySessionId(),
        formatVersion: RECOVERABLE_PLAY_SESSION_FORMAT_VERSION,
        diceReplay: { seed, randomSource: DICE_RANDOM_SOURCE },
        revision: 0,
        operations: value(
          PlaySessionCommandArchive.parse("[]"),
          "empty command archive",
        ),
        tenure: {
          tag: "saved",
          principalId: Schema.decodeUnknownSync(PrincipalIdSchema)(
            "principal:selected-ray-witness",
          ),
          lastActivityAtMs: Schema.decodeUnknownSync(EpochMillisecondsSchema)(
            1000,
          ),
        },
        continuation: value(
          encodePlaySessionContinuation(root),
          "encode the original Ray offer",
        ),
      };
      const control = value(
        decodePlaySessionContinuation(fresh, seed, initial.continuation),
        "reopen the original Ray offer",
      );
      expect(control.sessionStore.battleSession?.state.combatants.size).toBe(3);
      expect(pendingFrontier(control)).toEqual(originalOffer);
      const repository = value(
        openSqlitePlaySessionRepository(
          join(directory, "sessions.sqlite"),
          fresh,
        ),
        "open SQLite",
      );
      try {
        expect(
          value(
            repository.create(initial, {
              maximumGuestSessions: 10,
              maximumSavedSessionsPerPrincipal: 10,
            }),
            "store control",
          ),
        ).toEqual({ tag: "created" });
        if (mode === "missing") {
          assert(initial.tenure.tag === "saved");
          const registry = createRecoverablePlaySessionRegistry({
            applicationServices: fresh,
            repository,
            playSessionIdFactory: generatedPlaySessionId,
            now: () => initial.tenure.lastActivityAtMs,
          });
          const result = await registry.run(
            initial.playSessionId,
            {
              tag: "authenticated",
              principalId: initial.tenure.principalId,
            },
            (game) => releaseRay(game, false),
          );
          expect(result).toEqual(
            Result.fail({
              tag: "playSessionStorageFailure",
              reason: "gameWouldNotReopen",
              message: "The selected procedure dependency is unavailable.",
            }),
          );
          const kept = value(
            repository.load(initial.playSessionId),
            "load the rejected call's predecessor",
          );
          assert(kept.tag === "found");
          expect(kept.record).toEqual(initial);
          const restored = value(
            decodePlaySessionContinuation(
              fresh,
              seed,
              kept.record.continuation,
            ),
            "reopen the retained Ray offer",
          );
          expect(pendingFrontier(restored)).toEqual(originalOffer);
          return;
        }
        releaseRay(root, true);
        const selection = root.sessionStore.getPendingBattleSelection();
        assert(selection);
        const next = value(
          encodeOpenablePlaySessionContinuation(root, initial.continuation),
          "encode selected Ray through the application codec",
        );
        expect(
          value(
            repository.commit(initial, {
              continuation: next,
              tenure: initial.tenure,
            }),
            "commit selected Ray",
          ),
        ).toEqual({ tag: "committed" });
        const loaded = value(
          repository.load(initial.playSessionId),
          "load selected Ray",
        );
        assert(loaded.tag === "found");
        expect(loaded.record.revision).toBe(1);
        expect(loaded.record.continuation).toEqual(next);
        const reopened = decodePlaySessionContinuation(
          fresh,
          seed,
          loaded.record.continuation,
        );
        const recovered = value(reopened, "reopen configured selected Ray");
        const session = recovered.sessionStore.battleSession;
        const pending = recovered.sessionStore.getPendingBattleSelection();
        assert(session && pending);
        expect(pending.selectionId).toBe(selection.selectionId);
        const envelope = battlePendingTransactionEnvelopeForSession(
          pending.transaction,
          session,
        );
        assert(
          envelope.tag === "valid" &&
            envelope.envelope.frontier.kind === "holes",
        );
        const { frontier } = envelope.envelope;
        const save = findHole(frontier.holes, "concentrationSavingThrow");
        correction.answer = concentrationSavingThrowFill(save, false);
        const corrected = settleBattleRuntimeTransaction({
          session,
          transaction: pending.transaction,
          statBlockCatalog: recovered.battleStatBlockExecutionCatalog,
          operation: {
            kind: "ordinarySubject",
            subject: frontier.replaySubject,
            fills: [correction.answer],
          },
        });
        expect(correction.observed).toBe(true);
        value(
          recovered.sessionStore.storeBattleTransactionResult(
            session,
            corrected,
          ),
          "store the corrected result",
        );
        if (mode === "poison") {
          assert(corrected.tag === "invalid" && corrected.transaction !== null);
          expect(corrected.resolution.message).toBe(SAVE_REFUSAL);
          expect(corrected.resolution.session.state).toEqual(session.state);
          expect(corrected.resolution.envelope.frontier).toEqual(frontier);
          return;
        }
        assert(
          corrected.tag === "needsHoles" &&
            corrected.resolution.envelope.frontier.kind === "holes",
        );
        expect(corrected.resolution.envelope.frontier.replaySubject).toEqual(
          touch,
        );
        expect(
          findHole(corrected.resolution.envelope.frontier.holes, "rolledDice")
            .label,
        ).toBe("Spell damage (3d6-necrotic)");
        const before = session.state.combatants.get(TOUCH);
        const after = corrected.resolution.session.state.combatants.get(TOUCH);
        assert(before && after);
        expect(after.hp).toBe(before.hp - 4);
        expect(after.concentration).toBeNull();
      } finally {
        repository.close();
      }
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  },
);
