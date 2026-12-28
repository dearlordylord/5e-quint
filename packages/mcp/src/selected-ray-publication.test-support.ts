import assert from "node:assert/strict";
import {
  combatantId,
  settleBattleRuntimeTransaction,
} from "@dnd/battle-runtime";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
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
import { invalidResult } from "../../battle-runtime/src/battle-reducer/result-helpers.ts";
import type { BattleFill } from "../../battle-runtime/src/battle-state-execution.ts";
import { resolveCandidateReadiedSpell } from "../../battle-runtime/src/lab1349-paid-owner/candidate-ray.ts";
import {
  characterSheet,
  levelFiveWizardBuild,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import type { createMcpPlaySessionRoot } from "./composition-root.ts";
import { handleToolCall } from "./server.ts";

export const TOUCH = combatantId("touch-caster");
export const RAY = combatantId("ray-caster");
export const TARGET = combatantId("ogre");
export const RAY_IMPLEMENTATION = "lab1349/ray/v1";
export const SAVE_REFUSAL = "Configured Ray refuses this corrected save";
type Procedure = Parameters<
  typeof settleBattleRuntimeTransactionWithProcedure
>[0]["procedure"];

export function rayResolver(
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

export function value<A, E>(result: Result.Result<A, E>, boundary: string): A {
  if (Result.isFailure(result))
    throw Error(`${boundary}: ${JSON.stringify(result.failure)}`);
  return result.success;
}

export function startScene(root: ReturnType<typeof createMcpPlaySessionRoot>) {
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
