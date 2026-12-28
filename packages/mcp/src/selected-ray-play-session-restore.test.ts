import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  combatantId,
  settleBattleRuntimeTransaction,
} from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { Result, Schema } from "effect";
import { expect, test } from "vitest";
import {
  battlePendingTransactionEnvelopeForSession,
  settleBattleRuntimeTransactionWithProcedure,
  type BattleRuntimeTransactionOperation,
} from "../../battle-runtime/src/battle-runtime-transaction.ts";
import {
  attackRollFill,
  cantripSpellInvocationRef,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  findAct,
  findHole,
  interruptDecisionFill,
  movementFeet,
  requireCharacterSpellProcedureRefForTest,
  spellSlotInvocationRef,
  targetFill,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import { invalidResult } from "../../battle-runtime/src/battle-reducer/result-helpers.ts";
import type { BattleFill } from "../../battle-runtime/src/battle-state-execution.ts";
import { resolveCandidateReadiedSpell } from "../../battle-runtime/src/lab1349-paid-owner/candidate-ray.ts";
import {
  characterSheet,
  levelFiveWizardBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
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
import { handleToolCall } from "./server.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";

const TOUCH = combatantId("touch-caster");
const RAY = combatantId("ray-caster");
const TARGET = combatantId("ogre");
const RAY_IMPLEMENTATION = "lab1349/ray/v1";
const SAVE_REFUSAL = "Configured Ray refuses this corrected save";
type Procedure = Parameters<
  typeof settleBattleRuntimeTransactionWithProcedure
>[0]["procedure"];

function rayResolver(
  observe: (fills: readonly BattleFill[]) => boolean,
): Procedure["resolve"] {
  return ({ input, interruptRouteOptions }) => {
    const { subject } = input;
    assert(
      subject.tag === "runtimeCommand" &&
        subject.command === "releaseReadiedSpell",
    );
    if (observe(input.fills))
      return invalidResult(input.state, "invalidFill", SAVE_REFUSAL);
    return resolveCandidateReadiedSpell(
      { ...input, subject },
      interruptRouteOptions,
    );
  };
}

function value<A, E>(result: Result.Result<A, E>, boundary: string): A {
  if (Result.isFailure(result))
    throw Error(`${boundary}: ${JSON.stringify(result.failure)}`);
  return result.success;
}

function startScene(root: ReturnType<typeof createMcpPlaySessionRoot>) {
  const build = levelFiveWizardBuild({
    preparedSpells: [unitId("vampiric_touch")],
  });
  const touch = characterSheet({
    characterIdText: "character:touch-caster",
    combatantId: TOUCH,
    initiative: 15,
    build,
    currentHp: 18,
    unitLibrary: root.unitLibrary,
  });
  const ray = characterSheet({
    characterIdText: "character:ray-caster",
    combatantId: RAY,
    initiative: 20,
    build,
    unitLibrary: root.unitLibrary,
  });
  const hasCreationHistory = (
    sheet: typeof touch.sheet,
  ): sheet is CharacterSheet => sheet.build.development !== undefined;
  assert(hasCreationHistory(touch.sheet) && hasCreationHistory(ray.sheet));
  root.sessionStore.characters.set(touch.sheet);
  root.sessionStore.characters.set(ray.sheet);
  const started = handleToolCall(root, "start_battle", {
    battleId: "battle:selected-ray-restore",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      ...[ray, touch].map(({ combatantId, initiative, sheet }) => ({
        kind: "characterSession",
        characterId: sheet.characterId,
        combatantId,
        initiative,
        ammunitionStocks: [],
      })),
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: TARGET,
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  expect("isError" in started && started.isError).not.toBe(true);
}

function battleTable(root: ReturnType<typeof createMcpPlaySessionRoot>) {
  function session() {
    const current = root.sessionStore.battleSession;
    assert(current);
    return current;
  }
  function step(
    operation: BattleRuntimeTransactionOperation,
    procedure?: Procedure,
  ) {
    const current = session();
    const input = {
      session: current,
      transaction:
        root.sessionStore.getPendingBattleSelection()?.transaction ?? null,
      operation,
      statBlockCatalog: root.battleStatBlockExecutionCatalog,
    };
    const result =
      procedure === undefined
        ? settleBattleRuntimeTransaction(input)
        : settleBattleRuntimeTransactionWithProcedure({ ...input, procedure });
    value(
      root.sessionStore.storeBattleTransactionResult(current, result),
      "store the battle result",
    );
    return result;
  }

  return { session, step };
}

function readyRay(root: ReturnType<typeof createMcpPlaySessionRoot>) {
  const { session, step } = battleTable(root);
  const { subject: ready } = findAct(session(), {
    tag: "actionSpell",
    actorId: RAY,
    mode: { tag: "ready", trigger: "attackHit" },
    procedureRef: requireCharacterSpellProcedureRefForTest(
      session(),
      RAY,
      cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
    ),
  });
  expect(step({ kind: "ordinarySubject", subject: ready, fills: [] }).tag).toBe(
    "settled",
  );
  const { subject: end } = findAct(session(), {
    tag: "runtimeCommand",
    actorId: RAY,
    command: "endTurn",
  });
  expect(step({ kind: "ordinarySubject", subject: end, fills: [] }).tag).toBe(
    "settled",
  );

  const { subject: touch } = findAct(session(), {
    tag: "actionSpell",
    actorId: TOUCH,
    mode: { tag: "cast" },
    procedureRef: requireCharacterSpellProcedureRefForTest(
      session(),
      TOUCH,
      spellSlotInvocationRef("vampiric_touch", 3, "spellAttackDamage"),
    ),
  });
  const targeting = step({
    kind: "ordinarySubject",
    subject: touch,
    fills: [],
  });
  assert(
    targeting.tag === "needsHoles" &&
      targeting.resolution.envelope.frontier.kind === "holes",
  );
  const target = findHole(
    targeting.resolution.envelope.frontier.holes,
    "targetChoice",
  );
  const reach = target.spellTargetSpatialFactRequest;
  assert(reach);
  const attacking = step({
    kind: "ordinarySubject",
    subject: touch,
    fills: [
      targetFill(target, TARGET, [
        {
          kind: "spellTarget",
          casterId: TOUCH,
          targetId: TARGET,
          sourceProcedureRef: reach.sourceProcedureRef,
          distanceFeet: movementFeet(5),
        },
      ]),
    ],
  });
  assert(
    attacking.tag === "needsHoles" &&
      attacking.resolution.envelope.frontier.kind === "holes",
  );
  const roll = findHole(
    attacking.resolution.envelope.frontier.holes,
    "attackRoll",
  );
  assert(roll.attackBonus !== undefined);
  const offered = step({
    kind: "ordinarySubject",
    subject: touch,
    fills: [
      attackRollFill(roll, { total: 15 + roll.attackBonus, naturalD20: 15 }),
    ],
  });
  assert(
    offered.tag === "needsHoles" &&
      offered.resolution.envelope.frontier.kind === "interruptDecision",
  );
  return touch;
}

function pendingFrontier(root: ReturnType<typeof createMcpPlaySessionRoot>) {
  const session = root.sessionStore.battleSession;
  const selection = root.sessionStore.getPendingBattleSelection();
  assert(session && selection);
  const pending = battlePendingTransactionEnvelopeForSession(
    selection.transaction,
    session,
  );
  assert(pending.tag === "valid");
  return pending.envelope.frontier;
}

function releaseRay(
  root: ReturnType<typeof createMcpPlaySessionRoot>,
  retainRetry: boolean,
) {
  const { step } = battleTable(root);
  const frontier = pendingFrontier(root);
  assert(frontier.kind === "interruptDecision");
  const release = frontier.choices.find(
    (choice) =>
      choice.kind === "nestedProcedure" &&
      choice.subject.tag === "runtimeCommand" &&
      choice.subject.command === "releaseReadiedSpell",
  );
  assert(
    release?.kind === "nestedProcedure" &&
      release.subject.tag === "runtimeCommand" &&
      release.subject.command === "releaseReadiedSpell",
  );
  const ray = release.subject;
  let invoked = false;
  const opened = step(
    {
      kind: "interruptDecision",
      fill: interruptDecisionFill(frontier.decisionHole, {
        kind: "resolve",
        responderId: RAY,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: ray.procedureRef,
          fills: [],
        },
      }),
    },
    {
      subject: ray,
      implementationId: RAY_IMPLEMENTATION,
      resolve: rayResolver(() => {
        invoked = true;
        return false;
      }),
    },
  );
  expect(invoked).toBe(true);
  assert(
    opened.tag === "needsHoles" &&
      opened.resolution.envelope.frontier.kind === "holes",
  );
  expect(opened.resolution.envelope.frontier.replaySubject).toEqual(ray);
  expect(
    findHole(opened.resolution.envelope.frontier.holes, "targetChoice"),
  ).toBeDefined();
  expect(root.sessionStore.getPendingBattleSelection()?.transaction).toBe(
    opened.transaction,
  );
  if (retainRetry) {
    const answer = (fill: BattleFill) =>
      step({ kind: "ordinarySubject", subject: ray, fills: [fill] });
    const hit = answer(
      targetFill(
        findHole(opened.resolution.envelope.frontier.holes, "targetChoice"),
        TOUCH,
      ),
    );
    assert(
      hit.tag === "needsHoles" &&
        hit.resolution.envelope.frontier.kind === "holes",
    );
    const rayRoll = findHole(
      hit.resolution.envelope.frontier.holes,
      "attackRoll",
    );
    assert(rayRoll.attackBonus !== undefined);
    const damage = answer(
      attackRollFill(rayRoll, {
        total: 15 + rayRoll.attackBonus,
        naturalD20: 15,
      }),
    );
    assert(
      damage.tag === "needsHoles" &&
        damage.resolution.envelope.frontier.kind === "holes",
    );
    const save = answer(
      damageRollFillWithGroups(
        findHole(damage.resolution.envelope.frontier.holes, "rolledDice"),
        [[2, 2]],
      ),
    );
    assert(
      save.tag === "needsHoles" &&
        save.resolution.envelope.frontier.kind === "holes",
    );
    const question = findHole(
      save.resolution.envelope.frontier.holes,
      "concentrationSavingThrow",
    );
    expect(question).toMatchObject({
      combatantId: TOUCH,
      dc: 10,
      damageAmount: 4,
    });
    const invalid = answer({
      ...concentrationSavingThrowFill(question, false),
      holeId: rayRoll.holeId,
    });
    assert(invalid.tag === "invalid" && invalid.transaction !== null);
    expect(invalid.resolution.envelope.frontier).toEqual(
      save.resolution.envelope.frontier,
    );
    expect(root.sessionStore.getPendingBattleSelection()?.transaction).toBe(
      invalid.transaction,
    );
  }
}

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
