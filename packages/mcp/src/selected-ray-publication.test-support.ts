import assert from "node:assert/strict";
import { settleBattleRuntimeTransaction } from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { Schema } from "effect";
import type { BattleFill } from "../../battle-runtime/src/battle-state-execution.ts";
import { expect } from "vitest";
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
import {
  characterSheet,
  levelFiveWizardBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { createMcpPlaySessionRoot } from "./composition-root.ts";
import {
  DICE_RANDOM_SOURCE,
  generatedDiceSeed,
} from "./dice-sampling-service.ts";
import { EpochMillisecondsSchema } from "./play-session-access.ts";
import { generatedPlaySessionId } from "./play-session.ts";
import { PlaySessionCommandArchive } from "./play-session-command-archive.ts";
import { encodePlaySessionContinuation } from "./play-session-continuation-codec.ts";
import {
  RECOVERABLE_PLAY_SESSION_FORMAT_VERSION,
  type PlaySessionRepository,
  type RecoverablePlaySessionRecord,
} from "./play-session-repository.ts";
import {
  PRINCIPAL,
  RAY,
  RAY_IMPLEMENTATION,
  TARGET,
  TOUCH,
  deployedResolver,
  rayResolver,
  value,
} from "./selected-ray-mcp.test-support.ts";
import { handleToolCall } from "./server.ts";
export {
  RAY,
  RAY_IMPLEMENTATION,
  SAVE_REFUSAL,
  TARGET,
  TOUCH,
  rayResolver,
  value,
} from "./selected-ray-mcp.test-support.ts";

type Procedure = Parameters<
  typeof settleBattleRuntimeTransactionWithProcedure
>[0]["procedure"];

export function installSceneCharacters(
  root: ReturnType<typeof createMcpPlaySessionRoot>,
) {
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
  return {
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
  };
}

export function startScene(root: ReturnType<typeof createMcpPlaySessionRoot>) {
  const started = handleToolCall(
    root,
    "start_battle",
    installSceneCharacters(root),
  );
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

export function readyRay(root: ReturnType<typeof createMcpPlaySessionRoot>) {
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

export function pendingFrontier(
  root: ReturnType<typeof createMcpPlaySessionRoot>,
) {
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

export function releaseRay(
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

export function scene() {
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
  const record = savedSceneRecord(root, seed);
  return { touch, touchHp, targetHp, record };
}

export function savedSceneRecord(
  root: ReturnType<typeof createMcpPlaySessionRoot>,
  seed: ReturnType<typeof generatedDiceSeed>,
): RecoverablePlaySessionRecord {
  return {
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
      "encode the Play Session fixture",
    ),
  };
}

export function createRow(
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
