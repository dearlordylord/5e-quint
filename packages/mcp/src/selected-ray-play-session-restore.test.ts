import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  combatantId,
  settleBattleRuntimeTransaction,
} from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { Result, Schema } from "effect";
import { expect, test } from "vitest";
import {
  settleBattleRuntimeTransactionWithProcedure,
  type BattleRuntimeTransactionOperation,
} from "../../battle-runtime/src/battle-runtime-transaction.ts";
import {
  attackRollFill,
  cantripSpellInvocationRef,
  findAct,
  findHole,
  interruptDecisionFill,
  movementFeet,
  requireCharacterSpellProcedureRefForTest,
  spellSlotInvocationRef,
  targetFill,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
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
import { handleToolCall } from "./server.ts";
import { openSqlitePlaySessionRepository } from "./sqlite-play-session-repository.ts";

const TOUCH = combatantId("touch-caster");
const RAY = combatantId("ray-caster");
const TARGET = combatantId("ogre");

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

function selectRay(root: ReturnType<typeof createMcpPlaySessionRoot>) {
  function session() {
    const current = root.sessionStore.battleSession;
    assert(current);
    return current;
  }
  type Procedure = Parameters<
    typeof settleBattleRuntimeTransactionWithProcedure
  >[0]["procedure"];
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
  const { frontier } = offered.resolution.envelope;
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
      implementationId: "lab1349/ray/v1",
      resolve({ input, interruptRouteOptions }) {
        expect(input.subject).toEqual(ray);
        invoked = true;
        return resolveCandidateReadiedSpell(
          { ...input, subject: ray },
          interruptRouteOptions,
        );
      },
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
}

test("MCP cannot reopen the committed Play Session with a selected Ray", () => {
  const directory = mkdtempSync(join(tmpdir(), "selected-ray-play-session-"));
  const seed = generatedDiceSeed();
  const root = createMcpPlaySessionRoot(undefined, undefined, seed);
  try {
    startScene(root);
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
        "encode settled control",
      ),
    };
    const fresh = createMcpApplicationServices();
    const control = value(
      decodePlaySessionContinuation(fresh, seed, initial.continuation),
      "reopen settled control",
    );
    expect(control.sessionStore.battleSession?.state.combatants.size).toBe(3);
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
      selectRay(root);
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
      expect(
        decodePlaySessionContinuation(fresh, seed, loaded.record.continuation),
      ).toEqual(
        Result.fail("The selected procedure dependency is unavailable."),
      );
    } finally {
      repository.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
