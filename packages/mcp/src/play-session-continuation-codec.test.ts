import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { asSent, bareId } from "./shown-question.test-support.ts";
import { damageSourceFactsAsAsked } from "../../battle-runtime/src/damage-source-facts.test-support.ts";
import { isConditionActiveEffectEndingBy } from "../../battle-runtime/src/active-effect/condition-ledger.ts";
import { POINT_IN_PLAIN_VIEW } from "../../battle-runtime/src/call-lightning.test-support.ts";
import { battleAreaId } from "../../battle-runtime/src/identity.ts";
import { abilityCheckFill } from "../../battle-runtime/src/unit-profile-admission-creature-fixture.test-support.ts";
import { singleTargetSavingThrowOutcomeFill } from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { retainPlaySessionContinuation } from "./play-session-continuation.ts";
import { encodeContinuationGraph } from "./continuation-graph.ts";
// KERNEL-COVERAGE: parity-witness BATTLE.DAMAGE.HEROIC_INSPIRATION_WEAPON_DAMAGE_DIE
import { describe, expect, test } from "vitest";
import assert from "node:assert/strict";
import { Effect, Option, Result, Schema } from "effect";
import {
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
  attackRollFill,
  attackTargetFill,
  battleId,
  battleObjectId,
  battleTablePositionId,
  battleSubjectUsesOnlyStatBlockDamageComponentNotationForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  damageRollFill,
  damageRollFillWithGroups,
  findHole,
  fighterId,
  fighterAttackSubject,
  grapplerUnitRefs,
  goblinId,
  interruptDecisionFill,
  monkDeflectAttacksFocusResource,
  pushedTargetFill,
  reactionModifierChoice,
  reactionModifierReductionRollFill,
  reactionModifierUnitRefWithProfile,
  requireHole,
  savingThrowOutcomeFill,
  skeletonId,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  simultaneousEffectOrderFill,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
  wizardId,
  wizardSpellcasting,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import { HEROIC_INSPIRATION_REROLL_EFFECT_KIND } from "../../battle-runtime/src/battle-state-execution.ts";
import {
  HORDE_HIT,
  hordeBreakerWeaponAttack,
} from "../../battle-runtime/src/horde-breaker-weapon-mastery.test-support.ts";
import { masteredLightAttack } from "../../battle-runtime/src/light-weapon-mastery.test-support.ts";
import {
  notTakenFill,
  spellAct,
  spellTargetFill,
} from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "../../battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import {
  HEROIC_INSPIRATION_AVAILABLE,
  NO_HEROIC_INSPIRATION,
  statBlockId,
  unitId,
} from "@dnd/shared/game-facts";
import { classLevel, DieRollResult, movementFeet } from "@dnd/shared/types";
import {
  battleStateWithGroundObjects,
  discoverBattleActs,
  restoreAuthoredStatBlockExecutionAdmission,
  settleBattleRuntimeTransaction,
  type BattleFill,
  BattleSubjectSchema,
  snapshotBattle,
} from "@dnd/battle-runtime";
import { battleRuntimeSessionForTest } from "@dnd/battle-runtime/test-support";
import { CHATGPT_EXECUTION_TOOLS } from "./chatgpt/tool-surface.ts";
import {
  createMcpPlaySessionRoot,
  type McpPlaySessionRoot,
} from "./composition-root.ts";
import {
  BattleResolutionOutputSchema,
  BattleSessionOutputSchema,
} from "./battle-tool-output.ts";
import { characterIdFromDraftId } from "./session-store.ts";
import { jsonContentPayload } from "./tool-content.ts";
import { decodeDiceSeed } from "./dice-sampling-service.ts";
import { handleToolCall } from "./server.ts";
import { ChatGptBattleGuidanceSchema } from "./chatgpt/battle-guidance-schema.ts";
import { createPlaySessionRegistry } from "./play-session.ts";
import {
  createLocalPlaySessionRequestIdentity,
  handleReadPlaySession,
} from "./play-session-protocol.ts";
import {
  createDraft2020JsonSchemaValidator,
  requireJsonSchema,
} from "../test-support/json-schema.ts";
import {
  encodePlaySessionContinuation,
  decodePlaySessionContinuation,
  parseContinuationGraph,
} from "./play-session-continuation-codec.ts";

const seedResult = decodeDiceSeed([
  "12345678",
  "87654321",
  "11223344",
  "55667788",
]);
if (Result.isFailure(seedResult)) throw new Error(seedResult.failure.message);
const seed = seedResult.success;

function value<A, E>(result: Result.Result<A, E>): A {
  if (Result.isFailure(result)) throw new Error(JSON.stringify(result.failure));
  return result.success;
}

function startContinuationBattle(
  root: McpPlaySessionRoot,
  actor: ReturnType<typeof characterSeed>,
): void {
  // The Sheet owns the archived character identity. The Battle fixture supplies its admitted procedures.
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:pending-continuation",
    unitLibrary: root.unitLibrary,
    progression: testProgression(root.unitLibrary, unitId("class_monk"), 3),
  });
  root.sessionStore.drafts.set(draft.draftId, draft);
  expect(
    handleToolCall(root, "finalize_character", { draftId: draft.draftId }),
  ).not.toHaveProperty("isError", true);
  const sheet = root.sessionStore.characters.get(
    characterIdFromDraftId(draft.draftId),
  );
  assert(sheet?.tag === "available");
  const statBlock = Option.getOrThrow(
    root.statBlockCatalog.getStatBlock(
      statBlockId("stat_block_goblin_warrior"),
    ),
  );
  const session = startBattleSessionRight({
    battleId: battleId("battle:pending-continuation"),
    combatants: [
      {
        ...actor,
        creatureInit: { ...actor.creatureInit, characterId: sheet.characterId },
      },
      statBlockCreatureInit({ statBlock, initiative: 10 }),
    ],
  });
  value(
    root.sessionStore.commitBattleStart({
      nextBattleState: { tag: "activeBattle", session },
      characterSessions: [sheet],
    }),
  );
}

function submitContinuationFill(
  root: McpPlaySessionRoot,
  subject: typeof BattleSubjectSchema.Type,
  fills: readonly BattleFill[],
) {
  const session = root.sessionStore.battleSession;
  assert(session !== null);
  const result = settleBattleRuntimeTransaction({
    session,
    transaction: root.sessionStore.getPendingBattleTransaction(),
    // The Runtime has its own ids, without the mark of a question's asking.
    operation: {
      kind: "ordinarySubject",
      subject,
      fills: fills.map((fill) => ({
        ...fill,
        holeId: holeId(bareId(fill.holeId)),
      })),
    },
    statBlockCatalog: root.battleStatBlockExecutionCatalog,
  });
  assert(
    result.tag === "settled" || result.tag === "needsHoles",
    result.tag === "invalid" ? result.resolution.message : result.tag,
  );
  value(root.sessionStore.storeBattleTransactionResult(session, result));
  return result.tag;
}

function fillReopenedBattleHole(
  root: McpPlaySessionRoot,
  frontier: ReturnType<typeof readPendingBattle>,
  fill: BattleFill,
) {
  const result = handleToolCall(root, "fill_battle_hole", {
    subject: frontier.replaySubject,
    fill: asSent(root, fill),
  });
  const payload = jsonContentPayload(result);
  expect(result, JSON.stringify(payload)).not.toHaveProperty("isError", true);
  return Schema.decodeUnknownSync(BattleResolutionOutputSchema)(payload).result;
}

function continuationSpellcaster(root: McpPlaySessionRoot) {
  const caster =
    root.sessionStore.battleSession?.state.combatants.get(fighterId);
  assert(caster?.origin.kind === "character");
  const slot = caster.origin.spellcasting?.spellSlots.find(
    ({ spellLevel }) => spellLevel === 1,
  );
  assert(slot !== undefined);
  return {
    tempHp: caster.tempHp,
    expended: slot.expended,
    turnStartGrants: caster.activeEffects.filter(
      ({ kind }) => kind === "turnStartTemporaryHitPoints",
    ),
  };
}

function continuationGoblinHp(root: McpPlaySessionRoot) {
  const goblin =
    root.sessionStore.battleSession?.state.combatants.get(goblinId);
  assert(goblin !== undefined);
  return goblin.hp;
}

function readPendingBattle(root: McpPlaySessionRoot) {
  const { envelope } = Schema.decodeUnknownSync(BattleSessionOutputSchema)(
    jsonContentPayload(handleToolCall(root, "read_battle_state", {})),
  );
  assert(envelope?.frontier.kind === "holes");
  return envelope.frontier;
}

function reopenPendingBattle(root: McpPlaySessionRoot) {
  const selection = root.sessionStore.getPendingBattleSelection();
  assert(selection !== null);
  const before = readPendingBattle(root);
  const graph = value(encodePlaySessionContinuation(root));
  const restored = value(
    decodePlaySessionContinuation(
      root,
      seed,
      value(parseContinuationGraph(JSON.parse(JSON.stringify(graph)))),
    ),
  );
  const frontier = readPendingBattle(restored);
  expect(frontier).toEqual(before);
  expect(restored.sessionStore.getPendingBattleSelection()?.selectionId).toBe(
    selection.selectionId,
  );
  return { restored, frontier };
}

describe("canonical Play Session continuation codec", () => {
  test("round-trips accepted Frightened source facts and resumes the pending attack", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    startContinuationBattle(
      root,
      characterSeed({
        initiative: 20,
        attack: null,
        classLevels: [{ className: "wizard", level: classLevel(5) }],
        spellcasting: wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord("fear")],
          spellSlots: [{ spellLevel: 3, count: 1 }],
        }),
      }),
    );
    const session = root.sessionStore.battleSession;
    assert(session !== null);
    const cast = spellAct({ session, spellId: "fear", slotLevel: 3 });
    const castResult = submitContinuationFill(root, cast.subject, [
      {
        kind: "savingThrowOutcome",
        holeId: findHole(cast.initialHoles, "savingThrowOutcome").holeId,
        value: {
          area: { originAnchorId: fighterId, affectedTargetIds: [goblinId] },
          outcomes: [
            { targetId: goblinId, succeeded: false, withoutRoll: true },
          ],
        },
      },
    ]);
    if (castResult === "needsHoles") {
      const held = readPendingBattle(root);
      expect(
        fillReopenedBattleHole(root, held, {
          kind: "heldObjectFacts",
          holeId: findHole(held.holes, "heldObjectFacts").holeId,
          value: { objectIds: [] },
        }).tag,
      ).toBe("resolved");
    }
    expect(
      submitContinuationFill(
        root,
        {
          tag: "runtimeCommand",
          actorId: fighterId,
          command: "endTurn",
        },
        [],
      ),
    ).toBe("settled");
    const targetSession = root.sessionStore.battleSession;
    assert(targetSession !== null);
    const flee = discoverBattleActs(targetSession).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "executeCompelledFlee",
    );
    assert(flee !== undefined);
    expect(
      submitContinuationFill(root, flee.subject, [
        notTakenFill(findHole(flee.initialHoles, "movement")),
      ]),
    ).toBe("settled");
    const attackSession = root.sessionStore.battleSession;
    assert(attackSession !== null);
    const attack = discoverBattleActs(attackSession).find(
      ({ subject }) => subject.tag === "action" && subject.action === "attack",
    );
    assert(attack !== undefined);
    expect(submitContinuationFill(root, attack.subject, [])).toBe("needsHoles");
    const targets = readPendingBattle(root);
    expect(
      fillReopenedBattleHole(
        root,
        targets,
        attackTargetFill(
          findHole(targets.holes, "targetChoice"),
          goblinId,
          fighterId,
        ),
      ).tag,
    ).toBe("needsHoles");
    const sightFrontier = readPendingBattle(root);
    const sight = findHole(sightFrontier.holes, "frightenedSourceSight");
    const sourceFacts = [
      {
        sourceId: fighterId,
        spatial: {
          distanceFeet: movementFeet(5),
          cover: "none",
          hasSightLine: true,
          illumination: "brightLight",
        },
      },
    ] as const;
    expect(
      fillReopenedBattleHole(root, sightFrontier, {
        kind: "frightenedSourceSight",
        holeId: sight.holeId,
        value: { sourceFacts },
      }).tag,
    ).toBe("needsHoles");
    const { restored, frontier } = reopenPendingBattle(root);
    const roll = findHole(frontier.holes, "attackRoll");
    expect(roll.rollMode).toBe("disadvantage");
    expect(
      fillReopenedBattleHole(
        restored,
        frontier,
        attackRollFill(roll, {
          total: 1,
          naturalD20: 1,
          rollMode: "disadvantage",
          rolledD20s: { first: 1, second: 7 },
        }),
      ).tag,
    ).toBe("resolved");
    expect(restored.sessionStore.getPendingBattleSelection()).toBeNull();
  });

  test("round-trips the active Death Ward occurrence and its spent slot", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const prepared = wizardSpellcasting({
      cantrips: [],
      preparedSpells: [spellRecord("death_ward")],
      spellSlots: [{ spellLevel: 4, count: 1 }],
    });
    startContinuationBattle(
      root,
      characterSeed({
        initiative: 20,
        attack: null,
        classLevels: [{ className: "cleric", level: classLevel(7) }],
        spellcasting: {
          ...prepared,
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "cleric",
            abilityModifier: 3,
          },
        },
      }),
    );
    const session = root.sessionStore.battleSession;
    assert(session !== null);
    const act = spellAct({ session, spellId: "death_ward", slotLevel: 4 });
    expect(submitContinuationFill(root, act.subject, [])).toBe("needsHoles");
    const frontier = readPendingBattle(root);
    const target = findHole(frontier.holes, "targetChoice");
    expect(
      submitContinuationFill(root, frontier.replaySubject, [
        spellTargetFill(target, "death_ward", fighterId, fighterId),
      ]),
    ).toBe("settled");

    const source =
      root.sessionStore.battleSession?.state.combatants.get(fighterId);
    assert(source?.origin.kind === "character");
    const ward = source.activeEffects.find(
      (effect) => effect.kind === "spellDamageZeroHitPointProtection",
    );
    assert(ward !== undefined);
    const graph = value(encodePlaySessionContinuation(root));
    const restored = value(
      decodePlaySessionContinuation(
        root,
        seed,
        value(parseContinuationGraph(JSON.parse(JSON.stringify(graph)))),
      ),
    );
    const creature =
      restored.sessionStore.battleSession?.state.combatants.get(fighterId);
    assert(creature?.origin.kind === "character");
    expect(creature.activeEffects).toContainEqual(ward);
    expect(creature.origin.spellcasting?.spellSlots).toEqual([
      { slotPool: "spellcasting", spellLevel: 4, count: 1, expended: 1 },
    ]);
  });

  test("resumes the actual random stream without replaying a command", async () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    await Effect.runPromise(
      root.diceSampling.sample([{ dice: 2, dieSize: 20 }]),
    );
    const graph = value(encodePlaySessionContinuation(root));
    const restored = value(
      decodePlaySessionContinuation(
        root,
        seed,
        value(parseContinuationGraph(JSON.parse(JSON.stringify(graph)))),
      ),
    );
    expect(
      await Effect.runPromise(
        restored.diceSampling.sample([{ dice: 3, dieSize: 6 }]),
      ),
    ).toEqual(
      await Effect.runPromise(
        root.diceSampling.sample([{ dice: 3, dieSize: 6 }]),
      ),
    );
  });

  test("retains an unanswered Battle selection and its cancellation identity", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const started = handleToolCall(root, "start_battle", {
      battleId: "synthetic-continuation-codec",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: ["first", "second"].map((combatantId, index) => ({
        kind: "statBlock",
        statBlockId: "stat_block_goblin_warrior",
        combatantId,
        initiative: 20 - index,
        ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
        admissionSource: { kind: "encounterParticipant" },
      })),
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
    const before = handleToolCall(root, "read_battle_state", {});
    const graph = value(encodePlaySessionContinuation(root));
    const restored = value(
      decodePlaySessionContinuation(
        root,
        seed,
        value(parseContinuationGraph(JSON.parse(JSON.stringify(graph)))),
      ),
    );
    expect(handleToolCall(restored, "read_battle_state", {})).toEqual(before);
    expect(restored.sessionStore.getPendingBattleSelection()?.selectionId).toBe(
      selection.selectionId,
    );
    const cancelled = handleToolCall(restored, "cancel_battle_action", {
      expectedSelectionId: selection.selectionId,
    });
    expect("isError" in cancelled && cancelled.isError).not.toBe(true);
  });

  test.each(["Push", "Slow"] as const)(
    "retains a Light attack's %s outcome across a damage Reaction",
    (mastery) => {
      const root = createMcpPlaySessionRoot(undefined, undefined, seed);
      const sheetFor = (className: "fighter" | "bard") => {
        const draft = completeSupportedProgressionDraft({
          draftId: `draft:light-${mastery}-${className}`,
          unitLibrary: root.unitLibrary,
          progression: testProgression(
            root.unitLibrary,
            unitId(`class_${className}`),
            1,
          ),
        });
        root.sessionStore.drafts.set(draft.draftId, draft);
        expect(
          handleToolCall(root, "finalize_character", {
            draftId: draft.draftId,
          }),
        ).not.toHaveProperty("isError", true);
        const sheet = root.sessionStore.characters.get(
          characterIdFromDraftId(draft.draftId),
        );
        assert(sheet?.tag === "available");
        return sheet;
      };
      // The opening Sheets own the MCP sessions. The Battle fixture owns the higher-level features.
      const fighter = sheetFor("fighter");
      const bard = sheetFor("bard");
      const {
        resolve,
        session,
        subject,
        beforeRoll,
        roll,
        bardId,
        pushDisposition,
      } = masteredLightAttack(
        mastery === "Push" ? "tactical" : "selected",
        mastery === "Push" ? "push" : undefined,
        "attackDamage",
        { fighter: fighter.characterId, bard: bard.characterId },
      );
      value(
        root.sessionStore.commitBattleStart({
          nextBattleState: { tag: "activeBattle", session },
          characterSessions: [fighter, bard],
        }),
      );
      const hit = [...beforeRoll, roll];
      const prefix: BattleFill[] = [...hit];
      if (mastery === "Push") {
        prefix.push(
          simultaneousEffectOrderFill(
            requireHole(resolve(prefix), "simultaneousEffectOrder"),
            ["Use Push", "The attack's damage"],
          ),
        );
        prefix.push(
          triggeredUseDecisionFill(
            requireHole(resolve(prefix), "triggeredUseDecision"),
            "use",
          ),
        );
        prefix.push(
          pushedTargetFill(
            requireHole(resolve(prefix), "targetChoice"),
            pushDisposition,
          ),
        );
      }
      const damage = damageRollFill(
        requireHole(resolve(prefix), "rolledDice"),
        2,
      );
      for (const fill of [...prefix, damage]) {
        const submitted = handleToolCall(root, "fill_battle_hole", {
          subject,
          fill: asSent(root, fill),
        });
        expect(
          submitted,
          JSON.stringify(jsonContentPayload(submitted)),
        ).not.toHaveProperty("isError", true);
      }
      const reopen = (sessionRoot: typeof root) => {
        const wire = value(encodePlaySessionContinuation(sessionRoot));
        return value(
          decodePlaySessionContinuation(
            sessionRoot,
            seed,
            value(parseContinuationGraph(JSON.parse(JSON.stringify(wire)))),
          ),
        );
      };
      const reopened = reopen(root);
      const current = Schema.decodeUnknownSync(BattleSessionOutputSchema)(
        jsonContentPayload(handleToolCall(reopened, "read_battle_state", {})),
      );
      const frontier = current.envelope?.frontier;
      assert(frontier?.kind === "interruptDecision");
      expect(frontier.trigger).toBe("attackDamage");
      const result = Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
        jsonContentPayload(
          handleToolCall(reopened, "fill_battle_hole", {
            subject,
            fill: asSent(
              reopened,
              interruptDecisionFill(frontier.decisionHole, {
                kind: "decline",
                responderId: bardId,
              }),
            ),
          }),
        ),
      );
      if (mastery === "Push") {
        expect(result.result).toMatchObject({
          tag: "resolved",
          shovePushes: [{ targetId: goblinId, disposition: pushDisposition }],
        });
        expect(
          reopened.sessionStore.battleSession?.state.combatants.get(goblinId)
            ?.hp,
        ).toBe(8);
        return;
      }
      expect(result.result).toMatchObject({ tag: "needsHoles" });
      const withPendingSlow = reopen(reopened);
      const pendingSlow = Schema.decodeUnknownSync(BattleSessionOutputSchema)(
        jsonContentPayload(
          handleToolCall(withPendingSlow, "read_battle_state", {}),
        ),
      ).envelope?.frontier;
      assert(pendingSlow?.kind === "holes");
      expect(pendingSlow.continuation.kind).toBe("runtimeOwnedInterrupt");
      const slow = pendingSlow.holes.find(
        (hole) => hole.kind === "triggeredUseDecision",
      );
      assert(slow);
      expect(slow).toMatchObject({
        point: { attackRollHoleId: roll.holeId, outcome: "attackDamageDealt" },
      });
      expect(
        withPendingSlow.sessionStore.battleSession?.state.combatants.get(
          goblinId,
        )?.hp,
      ).toBe(8);
      const settled = handleToolCall(withPendingSlow, "fill_battle_hole", {
        subject,
        fill: asSent(withPendingSlow, triggeredUseDecisionFill(slow, "use")),
      });
      expect(jsonContentPayload(settled)).toMatchObject({
        result: { tag: "resolved" },
      });
      const target =
        withPendingSlow.sessionStore.battleSession?.state.combatants.get(
          goblinId,
        );
      expect(target?.hp).toBe(8);
      expect(target?.activeEffects).toContainEqual(
        expect.objectContaining({
          kind: "speedModifier",
          overlap: { kind: "reductionCap", feature: "weaponMasterySlow" },
        }),
      );
    },
  );

  test.each([
    { outcome: "Slow", weaponId: "weapon_club", masteryId: "mastery_slow" },
    {
      outcome: "Cleave",
      weaponId: "weapon_greataxe",
      masteryId: "mastery_cleave",
    },
  ] as const)(
    "retains a Horde Breaker attack's $outcome outcome across a damage Reaction",
    ({ outcome, weaponId, masteryId }) => {
      const root = createMcpPlaySessionRoot(undefined, undefined, seed);
      const sheetFor = (className: "ranger" | "bard") => {
        const draft = completeSupportedProgressionDraft({
          draftId: `draft:horde-mastery-${className}`,
          unitLibrary: root.unitLibrary,
          progression: testProgression(
            root.unitLibrary,
            unitId(`class_${className}`),
            1,
          ),
        });
        root.sessionStore.drafts.set(draft.draftId, draft);
        expect(
          handleToolCall(root, "finalize_character", {
            draftId: draft.draftId,
          }),
        ).not.toHaveProperty("isError", true);
        const sheet = root.sessionStore.characters.get(
          characterIdFromDraftId(draft.draftId),
        );
        assert(sheet?.tag === "available");
        return sheet;
      };
      const ranger = sheetFor("ranger");
      const bard = sheetFor("bard");
      const { session, subject, resolve, targetedHorde } =
        hordeBreakerWeaponAttack({
          weaponId,
          masteryId,
          reaction: true,
          characterIds: { ranger: ranger.characterId, bard: bard.characterId },
        });
      value(
        root.sessionStore.commitBattleStart({
          nextBattleState: { tag: "activeBattle", session },
          characterSessions: [ranger, bard],
        }),
      );
      const roll = requireHole(resolve(targetedHorde), "attackRoll");
      const hit = [...targetedHorde, attackRollFill(roll, HORDE_HIT)];
      const damage = damageRollFillWithGroups(
        requireHole(resolve(hit), "rolledDice"),
        [[1]],
      );

      const submit = (sessionRoot: McpPlaySessionRoot, fill: BattleFill) => {
        const result = handleToolCall(sessionRoot, "fill_battle_hole", {
          subject,
          fill: asSent(sessionRoot, fill),
        });
        expect(
          result,
          JSON.stringify(jsonContentPayload(result)),
        ).not.toHaveProperty("isError", true);
        return jsonContentPayload(result);
      };
      for (const fill of [...hit, damage]) submit(root, fill);
      const reopen = (sessionRoot: McpPlaySessionRoot) => {
        const graph = value(encodePlaySessionContinuation(sessionRoot));
        return value(
          decodePlaySessionContinuation(
            sessionRoot,
            seed,
            value(parseContinuationGraph(JSON.parse(JSON.stringify(graph)))),
          ),
        );
      };
      const frontier = (sessionRoot: McpPlaySessionRoot) =>
        Schema.decodeUnknownSync(BattleSessionOutputSchema)(
          jsonContentPayload(
            handleToolCall(sessionRoot, "read_battle_state", {}),
          ),
        ).envelope?.frontier;

      const beforeDamage = reopen(root);
      const interrupt = frontier(beforeDamage);
      assert(interrupt?.kind === "interruptDecision");
      expect(interrupt.trigger).toBe("attackDamage");
      submit(
        beforeDamage,
        interruptDecisionFill(interrupt.decisionHole, {
          kind: "decline",
          responderId: wizardId,
        }),
      );

      const withPendingMastery = reopen(beforeDamage);
      const pending = frontier(withPendingMastery);
      assert(pending?.kind === "holes");
      expect(pending.continuation.kind).toBe("runtimeOwnedInterrupt");
      const chooseMastery = () => {
        if (outcome === "Cleave") {
          const cleave = pending.holes.find(
            (hole) => hole.kind === "unitFeatureDecision",
          );
          assert(cleave);
          expect(cleave.label).toBe("Use Cleave");
          return unitFeatureDecisionFill(cleave, "decline");
        }
        const slow = pending.holes.find(
          (hole) => hole.kind === "triggeredUseDecision",
        );
        assert(slow);
        expect(slow).toMatchObject({
          label: "Use Slow",
          point: {
            attackRollHoleId: roll.holeId,
            outcome: "attackDamageDealt",
          },
        });
        return triggeredUseDecisionFill(slow, "use");
      };
      const hp = () =>
        withPendingMastery.sessionStore.battleSession?.state.combatants.get(
          skeletonId,
        )?.hp;
      expect(hp()).toBe(6);
      expect(submit(withPendingMastery, chooseMastery())).toMatchObject({
        result: { tag: "resolved" },
      });
      expect(hp()).toBe(6);
      expect(
        withPendingMastery.sessionStore.battleSession?.state
          .currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
      ).toHaveLength(1);
    },
  );

  test.each([
    { spell: "false_life", className: "wizard", granted: 6 },
    { spell: "heroism", className: "bard", granted: 3 },
  ] as const)(
    "reopens the pending $spell Temporary Hit Point choice",
    ({ spell, className, granted }) => {
      const root = createMcpPlaySessionRoot(undefined, undefined, seed);
      const prepared = wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord(spell)],
      });
      startContinuationBattle(
        root,
        characterSeed({
          initiative: 20,
          attack: null,
          tempHp: 20,
          classLevels: [{ className, level: classLevel(1) }],
          spellcasting: {
            ...prepared,
            spellcastingSource: {
              tag: "classSpellcasting",
              className,
              abilityModifier: 3,
            },
          },
        }),
      );
      const session = root.sessionStore.battleSession;
      assert(session !== null);
      const act = spellAct({ session, spellId: spell, slotLevel: 1 });
      expect(continuationSpellcaster(root).expended).toBe(0);
      const advance = (actorId: typeof fighterId) =>
        ({
          tag: "runtimeCommand",
          actorId,
          command: "endTurn",
        }) as const;
      if (spell === "false_life") {
        expect(
          submitContinuationFill(root, act.subject, [
            damageRollFillWithGroups(findHole(act.initialHoles, "rolledDice"), [
              [1, 1],
            ]),
          ]),
        ).toBe("needsHoles");
      } else {
        expect(
          submitContinuationFill(root, act.subject, [
            spellTargetFill(
              findHole(act.initialHoles, "targetChoice"),
              spell,
              fighterId,
              fighterId,
            ),
          ]),
        ).toBe("settled");
        expect(submitContinuationFill(root, advance(fighterId), [])).toBe(
          "settled",
        );
        expect(submitContinuationFill(root, advance(goblinId), [])).toBe(
          "needsHoles",
        );
      }

      const { restored, frontier } = reopenPendingBattle(root);
      const hole = findHole(frontier.holes, "temporaryHitPointChoice");
      expect(hole).toMatchObject({
        existingTemporaryHitPoints: 20,
        grantedTemporaryHitPoints: granted,
      });
      if (spell === "false_life") {
        expect(hole).toMatchObject({ recipientId: fighterId });
        expect(hole).not.toHaveProperty("occurrenceId");
      } else {
        expect(hole).toMatchObject({
          sourceCombatantId: fighterId,
          sourceTurn: { actorId: fighterId },
        });
        expect(hole).toHaveProperty("effectRef");
        expect(hole).toHaveProperty("occurrenceId");
      }
      const before = continuationSpellcaster(restored);
      expect(before).toMatchObject({
        tempHp: 20,
        expended: spell === "false_life" ? 0 : 1,
      });
      if (spell === "heroism") {
        expect(before.turnStartGrants).toMatchObject([
          { sourceCombatantId: fighterId, amount: granted },
        ]);
      }

      expect(
        fillReopenedBattleHole(restored, frontier, {
          kind: "temporaryHitPointChoice",
          holeId: hole.holeId,
          value: "replaceWithGranted",
        }).tag,
      ).toBe("resolved");
      expect(restored.sessionStore.getPendingBattleSelection()).toBeNull();
      expect(continuationSpellcaster(restored)).toEqual({
        tempHp: granted,
        expended: 1,
        turnStartGrants: before.turnStartGrants,
      });
    },
  );

  test("reopens an attack ordering damage and a triggered use", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    startContinuationBattle(
      root,
      characterSeed({
        initiative: 20,
        characterUnitRefs: grapplerUnitRefs() ?? [],
      }),
    );
    const session = root.sessionStore.battleSession;
    assert(session !== null);
    const subject = fighterAttackSubject(session.state, "Unarmed Strike");
    const hpBefore = continuationGoblinHp(root);
    expect(submitContinuationFill(root, subject, [])).toBe("needsHoles");
    const target = findHole(readPendingBattle(root).holes, "targetChoice");
    expect(
      submitContinuationFill(root, subject, [
        attackTargetFill(target, fighterId, goblinId, subject),
      ]),
    ).toBe("needsHoles");
    const roll = findHole(readPendingBattle(root).holes, "attackRoll");
    const rollMode = roll.rollMode;
    expect(
      submitContinuationFill(root, subject, [
        attackRollFill(roll, {
          total: 17,
          naturalD20: 12,
          ...(rollMode === undefined ? {} : { rollMode }),
        }),
      ]),
    ).toBe("needsHoles");

    const { restored, frontier } = reopenPendingBattle(root);
    const order = findHole(frontier.holes, "simultaneousEffectOrder");
    expect(order.effects).toHaveLength(2);
    const triggeredUse = order.effects.find(
      ({ kind }) => kind === "triggeredUse",
    );
    const attackDamage = order.effects.find(
      ({ kind }) => kind === "attackDamage",
    );
    assert(triggeredUse !== undefined && attackDamage !== undefined);
    expect(continuationGoblinHp(restored)).toBe(hpBefore);
    expect(
      fillReopenedBattleHole(
        restored,
        frontier,
        simultaneousEffectOrderFill(order, [
          triggeredUse.label,
          attackDamage.label,
        ]),
      ).tag,
    ).toBe("needsHoles");
    const next = readPendingBattle(restored);
    const decision = findHole(next.holes, "triggeredUseDecision");
    expect(continuationGoblinHp(restored)).toBe(hpBefore);
    expect(
      fillReopenedBattleHole(
        restored,
        next,
        triggeredUseDecisionFill(decision, "decline"),
      ).tag,
    ).toBe("resolved");
    expect(restored.sessionStore.getPendingBattleSelection()).toBeNull();
    expect(continuationGoblinHp(restored)).toBe(hpBefore - 4);
  });

  test("retains the public pickup-to-carry selection and settled weapon custody", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const draft = completeSupportedProgressionDraft({
      draftId: "draft:pickup-to-carry-continuation",
      unitLibrary: root.unitLibrary,
      progression: testProgression(
        root.unitLibrary,
        unitId("class_fighter"),
        1,
      ),
    });
    root.sessionStore.drafts.set(draft.draftId, draft);
    expect(
      handleToolCall(root, "finalize_character", { draftId: draft.draftId }),
    ).not.toHaveProperty("isError", true);
    const sheet = root.sessionStore.characters.get(
      characterIdFromDraftId(draft.draftId),
    );
    assert(sheet?.tag === "available");
    const fighter = characterSeed({ initiative: 20 });
    const session = startBattleSessionRight({
      battleId: battleId("battle:pickup-to-carry-continuation"),
      combatants: [
        {
          ...fighter,
          creatureInit: {
            ...fighter.creatureInit,
            characterId: sheet.characterId,
          },
        },
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const weaponId = battleObjectId("main:weapon_longsword");
    const grounded = battleStateWithGroundObjects(session.state, [
      {
        actorId: fighterId,
        objectId: weaponId,
        positionId: battleTablePositionId("fallen-longsword"),
        source: { kind: "attackWeaponChange" },
      },
    ]);
    assert(grounded.tag === "applied");
    value(
      root.sessionStore.commitBattleStart({
        nextBattleState: {
          tag: "activeBattle",
          session: battleRuntimeSessionForTest({
            ...session,
            state: grounded.state,
          }),
        },
        characterSessions: [sheet],
      }),
    );
    const roundTrip = (active: McpPlaySessionRoot) =>
      value(
        decodePlaySessionContinuation(
          active,
          seed,
          value(
            parseContinuationGraph(
              JSON.parse(
                JSON.stringify(value(encodePlaySessionContinuation(active))),
              ),
            ),
          ),
        ),
      );
    const { envelope } = Schema.decodeUnknownSync(BattleSessionOutputSchema)(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.discover_battle_acts.handle(root, {}),
      ),
    );
    assert(envelope?.frontier.kind === "acts");
    const act = envelope.frontier.acts.find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.command === "pickUpWeaponToCarry",
    );
    assert(act !== undefined);
    const pending = Schema.decodeUnknownSync(BattleResolutionOutputSchema)(
      jsonContentPayload(
        CHATGPT_EXECUTION_TOOLS.interact_with_object.handle(root, {
          subject: act.subject,
        }),
      ),
    );
    expect(pending.result.tag).toBe("needsHoles");
    const frontier = pending.envelope.frontier;
    assert(frontier.kind === "holes");
    const ruling = findHole(frontier.holes, "objectInteractionRuling");
    const restored = roundTrip(root);
    const args = {
      subject: frontier.replaySubject,
      fill: {
        kind: "objectInteractionRuling",
        holeId: ruling.holeId,
        value: { requiresUtilize: false },
      },
    };
    const uninterrupted = handleToolCall(root, "fill_battle_hole", args);
    const replayed = handleToolCall(restored, "fill_battle_hole", args);
    expect(jsonContentPayload(replayed)).toEqual(
      jsonContentPayload(uninterrupted),
    );
    expect(jsonContentPayload(replayed)).toMatchObject({
      result: { tag: "resolved" },
    });
    const settled = roundTrip(restored);
    expect(
      settled.sessionStore.battleSession?.state.objectCustody
        .get(fighterId)
        ?.get(weaponId),
    ).toEqual({ kind: "stowed" });
  });

  test("retains the Oni's self-only Invisibility before and after the cast", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const started = handleToolCall(root, "start_battle", {
      battleId: "oni-invisibility-continuation",
      initiativeMode: "direct",
      companionAdmissions: [],
      initialCombatants: [
        {
          kind: "statBlock",
          statBlockId: "stat_block_oni",
          combatantId: "oni",
          initiative: 20,
          ammunitionStocks: [],
          admissionSource: { kind: "encounterParticipant" },
        },
        {
          kind: "statBlock",
          statBlockId: "stat_block_goblin_warrior",
          combatantId: "other",
          initiative: 10,
          ammunitionStocks: [{ ammunition: "arrow", remaining: 20 }],
          admissionSource: { kind: "encounterParticipant" },
        },
      ],
    });
    expect("isError" in started && started.isError).not.toBe(true);

    function sessionOf(activeRoot: typeof root) {
      const session = activeRoot.sessionStore.battleSession;
      if (session === null) throw new Error("Expected an active Oni Battle.");
      return session;
    }

    function restore(activeRoot: typeof root) {
      const before = snapshotBattle(sessionOf(activeRoot).state);
      const beforeRead = handleToolCall(activeRoot, "read_battle_state", {});
      const graph = value(encodePlaySessionContinuation(activeRoot));
      const restored = value(
        decodePlaySessionContinuation(
          activeRoot,
          seed,
          value(parseContinuationGraph(JSON.parse(JSON.stringify(graph)))),
        ),
      );
      expect(snapshotBattle(sessionOf(restored).state)).toEqual(before);
      expect(handleToolCall(restored, "read_battle_state", {})).toEqual(
        beforeRead,
      );
      return restored;
    }

    function oniOf(activeRoot: typeof root) {
      const oni = snapshotBattle(sessionOf(activeRoot).state).combatants.find(
        ({ combatantId }) => combatantId === "oni",
      );
      if (oni?.origin.kind !== "statBlock")
        throw new Error("Expected the authored Oni binding.");
      return { ...oni, origin: oni.origin };
    }

    function invisibility(activeRoot: typeof root) {
      return discoverBattleActs(sessionOf(activeRoot)).find(
        ({ subject, presentation }) =>
          subject.tag === "bonusActionSpell" &&
          subject.actorId === "oni" &&
          presentation.kind === "spell" &&
          presentation.invocation.spellId === "invisibility",
      );
    }

    const originalCast = invisibility(root);
    if (originalCast?.subject.tag !== "bonusActionSpell")
      throw new Error("Expected the Oni's Invisibility Bonus Action.");
    const { actorId, procedureRef } = originalCast.subject;
    expect(originalCast.initialHoles).toEqual([]);

    function expectAuthoredRebind(activeRoot: typeof root) {
      const { statBlockId, execution } = oniOf(activeRoot).origin;
      const authoredOni = Option.getOrThrow(
        activeRoot.statBlockCatalog.getStatBlock(statBlockId),
      );
      expect(
        Result.isSuccess(
          restoreAuthoredStatBlockExecutionAdmission({
            state: sessionOf(activeRoot).state,
            actorId,
            statBlock: authoredOni,
            unitCatalog: activeRoot.unitLibrary,
            snapshot: execution,
          }),
        ),
      ).toBe(true);
    }

    const beforeCast = restore(root);
    expect(invisibility(beforeCast)).toEqual(originalCast);
    expectAuthoredRebind(beforeCast);
    const before = snapshotBattle(sessionOf(beforeCast).state);
    const binding = oniOf(beforeCast).origin.execution;
    expect(before.turn.bonusActionQuotaAvailable).toBe(true);

    const cast = handleToolCall(beforeCast, "resolve_battle_act", {
      subject: originalCast.subject,
    });
    expect("isError" in cast && cast.isError).not.toBe(true);
    const after = snapshotBattle(sessionOf(beforeCast).state);
    expect(after.turn.bonusActionQuotaAvailable).toBe(false);
    expect(after.turn.actionResources).toEqual(before.turn.actionResources);
    expect(after.turn.spellSlotUsesThisTurn).toEqual(
      before.turn.spellSlotUsesThisTurn,
    );
    const caster = oniOf(beforeCast);
    expect(caster.origin.execution).toEqual(binding);
    expect(caster.conditions).toContain("invisible");
    expect(caster.concentrating).toBe(true);
    expect(
      before.combatants.find(({ combatantId }) => combatantId === "other"),
    ).toBeDefined();
    expect(
      after.combatants.find(({ combatantId }) => combatantId === "other"),
    ).toEqual(
      before.combatants.find(({ combatantId }) => combatantId === "other"),
    );

    const afterCast = restore(beforeCast);
    expectAuthoredRebind(afterCast);
    expect(
      sessionOf(afterCast).state.combatants.get(actorId)?.concentration,
    ).toMatchObject({ sourceProcedureRef: procedureRef });
    expect(invisibility(afterCast)).toBeUndefined();
    const end = discoverBattleActs(sessionOf(afterCast)).find(
      ({ subject }) =>
        subject.tag === "runtimeCommand" &&
        subject.actorId === "oni" &&
        subject.command === "endConcentration",
    );
    if (end === undefined)
      throw new Error("Expected the restored Oni's End Concentration action.");
    const ended = handleToolCall(afterCast, "resolve_battle_act", {
      subject: end.subject,
    });
    expect("isError" in ended && ended.isError).not.toBe(true);
    const endedCaster = oniOf(afterCast);
    expect(endedCaster.conditions).not.toContain("invisible");
    expect(endedCaster.concentrating).toBe(false);
    expect(snapshotBattle(sessionOf(afterCast).state).turn).toEqual(after.turn);
  });

  test("rejects malformed canonical state and absent graph references", () => {
    const root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const graph = value(encodePlaySessionContinuation(root));
    expect(
      Result.isFailure(
        parseContinuationGraph({ ...graph, unrecognized: true }),
      ),
    ).toBe(true);
    const malformed = {
      ...graph,
      nodes: graph.nodes.map((node) =>
        node.kind === "bigint" ? { ...node, value: "-1" } : node,
      ),
    };
    expect(
      Result.isFailure(decodePlaySessionContinuation(root, seed, malformed)),
    ).toBe(true);
    expect(
      Result.isFailure(
        decodePlaySessionContinuation(root, seed, {
          ...graph,
          root: graph.nodes.length,
        }),
      ),
    ).toBe(true);
  });

  test("reopens Heroic Inspiration weapon damage before and after accepting the replacement", async () => {
    let root = createMcpPlaySessionRoot(undefined, undefined, seed);
    const fighterSheet = finalize("class_fighter");
    const warlockSheet = finalize("class_warlock");
    const fighter = characterSeed({
      combatantId: fighterId,
      initiative: 20,
      heroicInspiration: HEROIC_INSPIRATION_AVAILABLE,
    });
    const warlock = characterSeed({
      combatantId: wizardId,
      initiative: 10,
      attack: null,
      classLevels: [{ className: "warlock", level: 3 }],
      spellcasting: {
        ...wizardSpellcasting({
          cantrips: [],
          preparedSpells: [spellRecord("hellish_rebuke")],
          spellSlots: [{ spellLevel: 2, count: 1 }],
        }),
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "warlock",
          abilityModifier: 3,
        },
      },
    });
    const session = startBattleSessionRight({
      battleId: battleId("heroic-inspiration-damage-continuation"),
      combatants: [
        {
          ...fighter,
          creatureInit: {
            ...fighter.creatureInit,
            characterId: fighterSheet.characterId,
          },
        },
        {
          ...warlock,
          creatureInit: {
            ...warlock.creatureInit,
            characterId: warlockSheet.characterId,
          },
        },
      ],
    });
    value(
      root.sessionStore.commitBattleStart({
        nextBattleState: { tag: "activeBattle", session },
        characterSessions: [fighterSheet, warlockSheet],
      }),
    );
    const discovery = frontier();
    assert(discovery.kind === "acts");
    const attack = discovery.acts.find(
      ({ subject, presentation }) =>
        subject.tag === "action" &&
        subject.actorId === fighterId &&
        subject.action === "attack" &&
        presentation.kind === "attack" &&
        presentation.name === "Longsword",
    );
    assert(attack !== undefined);
    const target = combatant(wizardId);
    const startingHp = target.hp;
    const sourceBefore = combatant(fighterId);
    assert(sourceBefore.origin.kind === "character");
    expect(sourceBefore.origin.heroicInspiration).toEqual(
      HEROIC_INSPIRATION_AVAILABLE,
    );

    const targetChoice = targetFill(
      findHole(attack.initialHoles, "targetChoice"),
      wizardId,
    );
    fill({
      ...targetChoice,
      spatialFacts: [
        ...(targetChoice.spatialFacts ?? []),
        ...damageSourceFactsAsAsked(
          findHole(attack.initialHoles, "targetChoice"),
          {
            nearSourceId: fighterId,
            reactorIds: [wizardId],
            reactorSeesSource: true,
          },
        ),
      ],
    });
    fill(
      attackRollFill(findHole(holes(), "attackRoll"), {
        total: 22,
        naturalD20: 17,
        d20TestRerolls: [
          {
            kind: "decline",
            effectKind: HEROIC_INSPIRATION_REROLL_EFFECT_KIND,
          },
        ],
      }),
    );
    fill(damageRollFillWithGroups(findHole(holes(), "rolledDice"), [[4]]));

    reopen();
    const choice = findHole(holes(), "heroicInspirationDamageDieDecision");
    await readDamageInputSchema(choice.holeId);
    const [die] = choice.dice;
    expect(die.face).toBe(4);
    fill({
      kind: choice.kind,
      holeId: choice.holeId,
      value: {
        kind: "reroll",
        position: { groupIndex: die.groupIndex, dieIndex: die.dieIndex },
      },
    });

    reopen();
    const replace = findHole(holes(), "heroicInspirationDamageDieReplacement");
    const validateReplacement =
      createDraft2020JsonSchemaValidator().getValidator(
        requireJsonSchema(
          await readDamageInputSchema(replace.holeId),
          "current Heroic Inspiration replacement",
        ),
      );
    const replacementFill = { kind: replace.kind, holeId: replace.holeId };
    expect(
      validateReplacement({ ...replacementFill, value: replace.dieSize }).valid,
    ).toBe(true);
    expect(
      validateReplacement({ ...replacementFill, value: replace.dieSize + 1 })
        .valid,
    ).toBe(false);
    expect(combatant(wizardId).hp).toBe(startingHp);
    fill({
      kind: replace.kind,
      holeId: replace.holeId,
      value: DieRollResult(1),
    });

    const beforeInterrupt = frontier();
    assert(beforeInterrupt.kind === "interruptDecision");
    expect(beforeInterrupt.decisionHole.trigger).toBe("afterDamage");
    expect(beforeInterrupt.decisionHole.eligibleResponders).toContain(wizardId);
    expect(combatant(wizardId).hp).toBe(startingHp - 4);
    const paid = combatant(fighterId);
    assert(paid.origin.kind === "character");
    expect(paid.origin.heroicInspiration).toEqual(NO_HEROIC_INSPIRATION);

    reopen();
    const afterInterrupt = frontier();
    assert(afterInterrupt.kind === "interruptDecision");
    expect(combatant(wizardId).hp).toBe(startingHp - 4);
    const retainedSource = combatant(fighterId);
    assert(retainedSource.origin.kind === "character");
    expect(retainedSource.origin.heroicInspiration).toEqual(
      NO_HEROIC_INSPIRATION,
    );
    fill(
      interruptDecisionFill(afterInterrupt.decisionHole, {
        kind: "decline",
        responderId: wizardId,
      }),
      "resolved",
    );
    const settled = combatant(fighterId);
    assert(settled.origin.kind === "character");
    expect(settled.origin.heroicInspiration).toEqual(NO_HEROIC_INSPIRATION);
    expect(combatant(wizardId).hp).toBe(startingHp - 4);
    expect(root.sessionStore.getPendingBattleSelection()).toBeNull();

    async function readDamageInputSchema(holeId: BattleFill["holeId"]) {
      const registry = createPlaySessionRegistry({ createRoot: () => root });
      const { playSessionId } = value(registry.create({ tag: "localProcess" }));
      const response = await handleReadPlaySession(
        registry,
        { playSessionId },
        createLocalPlaySessionRequestIdentity(),
        "chatgpt",
      );
      const { chatGptBattleOperations: guidance } = Schema.decodeUnknownSync(
        Schema.Struct({ chatGptBattleOperations: ChatGptBattleGuidanceSchema }),
      )(jsonContentPayload(response));
      assert(guidance.kind === "ordinaryContinuation");
      expect(guidance.routing).toMatchObject({
        kind: "available",
        tools: expect.arrayContaining(["provide_battle_input"]),
      });
      const input = guidance.inputs.find(
        (candidate) => candidate.holeId === holeId,
      );
      assert(input !== undefined);
      return input.fillSchema;
    }

    function finalize(classId: "class_fighter" | "class_warlock") {
      const draft = completeSupportedProgressionDraft({
        draftId: `draft:heroic-damage-${classId}`,
        unitLibrary: root.unitLibrary,
        progression: testProgression(root.unitLibrary, unitId(classId), 3),
      });
      root.sessionStore.drafts.set(draft.draftId, draft);
      expect(
        handleToolCall(root, "finalize_character", { draftId: draft.draftId }),
      ).not.toHaveProperty("isError", true);
      const sheet = root.sessionStore.characters.get(
        characterIdFromDraftId(draft.draftId),
      );
      assert(sheet?.tag === "available");
      return sheet;
    }

    function frontier() {
      const read = Schema.decodeUnknownSync(BattleSessionOutputSchema)(
        jsonContentPayload(handleToolCall(root, "read_battle_state", {})),
      );
      assert(read.envelope !== null);
      return read.envelope.frontier;
    }

    function holes() {
      const current = frontier();
      assert(
        current.kind === "holes",
        `Expected input holes, got ${current.kind}`,
      );
      return current.holes;
    }

    function fill(
      entry: BattleFill,
      expected: "needsHoles" | "resolved" = "needsHoles",
    ) {
      assert(attack !== undefined);
      const current = frontier();
      const subject =
        current.kind === "holes" ? current.replaySubject : attack.subject;
      const response = handleToolCall(root, "fill_battle_hole", {
        subject,
        fill: asSent(root, entry),
      });
      const payload = jsonContentPayload(response);
      expect(response, JSON.stringify(payload)).not.toHaveProperty(
        "isError",
        true,
      );
      expect(
        Schema.decodeUnknownSync(BattleResolutionOutputSchema)(payload).result
          .tag,
      ).toBe(expected);
    }

    function reopen() {
      const prior = frontier();
      const selection = root.sessionStore.getPendingBattleSelection();
      assert(selection !== null);
      const graph = value(encodePlaySessionContinuation(root));
      root = value(
        decodePlaySessionContinuation(
          root,
          seed,
          value(parseContinuationGraph(JSON.parse(JSON.stringify(graph)))),
        ),
      );
      expect(frontier()).toEqual(prior);
      expect(root.sessionStore.getPendingBattleSelection()?.selectionId).toBe(
        selection.selectionId,
      );
    }

    function combatant(id: typeof fighterId) {
      const creature =
        root.sessionStore.battleSession?.state.combatants.get(id);
      assert(creature !== undefined);
      return creature;
    }
  });

  test.each([
    {
      attackName: "Wind Swipe",
      attackerId: "stat_block_invisible_stalker",
      targetId: "stat_block_goblin_warrior",
      attackBonus: 7,
      damageRolls: [[2, 2]],
    },
    {
      attackName: "Burning Hammer",
      attackerId: "stat_block_azer_sentinel",
      targetId: "stat_block_skeleton",
      attackBonus: 5,
      damageRolls: [[2], [2]],
    },
  ] as const)(
    "resumes a rolled $attackName and its pending Deflect redirect",
    (attackCase) => {
      const readBattle = (root: McpPlaySessionRoot) => {
        const result = Schema.decodeUnknownSync(BattleSessionOutputSchema)(
          jsonContentPayload(handleToolCall(root, "read_battle_state", {})),
        );
        assert(result.envelope !== null);
        return result.envelope;
      };
      const holes = (root: McpPlaySessionRoot) => {
        const { frontier } = readBattle(root);
        assert(frontier.kind === "holes");
        return frontier.holes;
      };
      const resume = (root: McpPlaySessionRoot) => {
        const selection = root.sessionStore.getPendingBattleSelection();
        assert(selection !== null);
        const before = readBattle(root);
        const graph = value(encodePlaySessionContinuation(root));
        const restored = value(
          decodePlaySessionContinuation(
            root,
            seed,
            value(parseContinuationGraph(JSON.parse(JSON.stringify(graph)))),
          ),
        );
        expect(
          restored.sessionStore.getPendingBattleSelection()?.selectionId,
        ).toBe(selection.selectionId);
        expect(readBattle(restored)).toEqual(before);
        return restored;
      };

      function run(restore: boolean) {
        let root = createMcpPlaySessionRoot(undefined, undefined, seed);
        const draft = completeSupportedProgressionDraft({
          draftId: "draft:deflect-continuation",
          unitLibrary: root.unitLibrary,
          progression: testProgression(
            root.unitLibrary,
            unitId("class_monk"),
            3,
          ),
        });
        root.sessionStore.drafts.set(draft.draftId, draft);
        expect(
          handleToolCall(root, "finalize_character", {
            draftId: draft.draftId,
          }),
        ).not.toHaveProperty("isError", true);
        const sheet = root.sessionStore.characters.get(
          characterIdFromDraftId(draft.draftId),
        );
        assert(sheet?.tag === "available");
        const attacker = Option.getOrThrow(
          root.statBlockCatalog.getStatBlock(
            statBlockId(attackCase.attackerId),
          ),
        );
        const target = Option.getOrThrow(
          root.statBlockCatalog.getStatBlock(statBlockId(attackCase.targetId)),
        );
        const source = root.unitLibrary.requireUnit("monk_deflect_attacks");
        const classLevels = [
          { className: "monk", level: classLevel(13) },
        ] as const;
        // Guided creation supplies the session owner. The Battle fixture supplies Monk 13.
        const monk = characterSeed({
          combatantId: fighterId,
          displayName: "Monk",
          initiative: 10,
          classLevels,
          attack: null,
          resources: [monkDeflectAttacksFocusResource({ usesRemaining: 3 })],
          unitFeatures: [
            characterBattleFeatureInitForTest(source, classLevels),
          ],
          characterUnitRefs: [
            {
              ...reactionModifierUnitRefWithProfile(
                source.id,
                ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
              ),
              unit: source,
            },
          ],
        });
        const session = startBattleSessionRight({
          battleId: battleId("battle:deflect-continuation"),
          combatants: [
            statBlockCreatureInit({ statBlock: attacker, initiative: 20 }),
            statBlockCreatureInit({
              statBlock: target,
              combatantId: skeletonId,
              initiative: 15,
            }),
            {
              ...monk,
              creatureInit: {
                ...monk.creatureInit,
                characterId: sheet.characterId,
              },
            },
          ],
        });
        value(
          root.sessionStore.commitBattleStart({
            nextBattleState: { tag: "activeBattle", session },
            characterSessions: [sheet],
          }),
        );
        const discovery = readBattle(root).frontier;
        assert(discovery.kind === "acts");
        const attack = discovery.acts.find(
          (act) =>
            act.subject.tag === "action" &&
            act.subject.actorId === goblinId &&
            act.subject.action === "attack" &&
            act.presentation.kind === "attack" &&
            act.presentation.name === attackCase.attackName &&
            battleSubjectUsesOnlyStatBlockDamageComponentNotationForTest(
              act.subject,
              "rolled",
            ),
        );
        assert(attack !== undefined);
        const fill = (
          entry: BattleFill,
          expected: "needsHoles" | "resolved" | "invalid" = "needsHoles",
        ) => {
          const result = handleToolCall(root, "fill_battle_hole", {
            subject: attack.subject,
            fill: asSent(root, entry),
          });
          const payload = jsonContentPayload(result);
          expect(result, JSON.stringify(payload)).not.toHaveProperty(
            "isError",
            true,
          );
          const { result: resolution } = Schema.decodeUnknownSync(
            BattleResolutionOutputSchema,
          )(payload);
          expect(resolution.tag, JSON.stringify(resolution)).toBe(expected);
          return resolution;
        };

        fill(
          targetFill(findHole(attack.initialHoles, "targetChoice"), fighterId),
        );
        const roll = findHole(holes(root), "attackRoll");
        const rollMode = roll.rollMode;
        fill(
          attackRollFill(roll, {
            total: 15 + attackCase.attackBonus,
            naturalD20: 15,
            ...(rollMode === undefined ? {} : { rollMode }),
          }),
        );
        if (restore) root = resume(root);
        const { checkpoint, frontier: reaction } = readBattle(root);
        assert(reaction.kind === "interruptDecision");
        const choice = reactionModifierChoice(
          reaction.choices.map(({ choice }) => choice),
          source.id,
          "attackDamageReduction",
        );
        assert(choice.modifier.kind === "attackDamageReduction");
        expect(choice.responderId).toBe(fighterId);
        const { procedureRef } = choice.modifier;
        const responder = checkpoint.combatants.find(
          ({ combatantId }) => combatantId === choice.responderId,
        );
        assert(responder?.origin.kind === "character");
        const binding = responder.origin.execution.procedureBindings.find(
          (candidate) => candidate.procedureRef === procedureRef,
        );
        assert(binding?.procedure.kind === "unitFeature");
        expect(binding.procedure.execution.kind).toBe(
          "reactionRollOrDamageReduction",
        );
        expect(
          root.sessionStore.battleSession?.context.characters
            .get(choice.responderId)
            ?.unitProcedureOwnership.find(
              (ownership) => ownership.procedureRef === binding.procedureRef,
            )?.unitId,
        ).toBe(source.id);
        const redirect = choice.modifier.zeroDamageRedirect;
        assert(redirect !== undefined);
        const monkState = () => {
          const actor =
            root.sessionStore.battleSession?.state.combatants.get(fighterId);
          assert(actor?.origin.kind === "character");
          const focus = actor.origin.resources.find(
            (resource) =>
              resource.resourcePoolRef === redirect.spends.resourcePoolRef,
          )?.usesRemaining;
          return {
            hp: actor.hp,
            reactionAvailable: actor.reactionAvailable,
            focus,
          };
        };
        expect(monkState()).toEqual({
          hp: 12,
          reactionAvailable: true,
          focus: 3,
        });
        fill(
          interruptDecisionFill(reaction.decisionHole, {
            kind: "resolve",
            responderId: fighterId,
            choice: {
              kind: "reactionRollOrDamageReduction",
              procedureRef,
              modifierKind: "attackDamageReduction",
              fills: [reactionModifierReductionRollFill(choice, 10)],
            },
          }),
        );
        expect(monkState()).toEqual({
          hp: 12,
          reactionAvailable: false,
          focus: 3,
        });
        fill(
          damageRollFillWithGroups(
            findHole(holes(root), "rolledDice"),
            attackCase.damageRolls,
          ),
        );
        if (restore) root = resume(root);
        const decisionHoles = holes(root);
        expect(decisionHoles.map(({ kind }) => kind)).toEqual([
          "unitFeatureDecision",
        ]);
        const decision = findHole(decisionHoles, "unitFeatureDecision");
        expect(decision.choices).toEqual(["use", "decline"]);
        fill(unitFeatureDecisionFill(decision, "use"));
        expect(holes(root).map(({ kind }) => kind)).toEqual(["targetChoice"]);
        expect(monkState()).toEqual({
          hp: 12,
          reactionAvailable: false,
          focus: 3,
        });
        const targetHp =
          root.sessionStore.battleSession?.state.combatants.get(skeletonId)?.hp;
        assert(targetHp !== undefined && targetHp > 8);
        fill(
          targetFill(findHole(holes(root), "targetChoice"), skeletonId, [
            {
              kind: "meleeRedirectTargetWithin5Feet",
              sourceId: fighterId,
              targetId: skeletonId,
            },
          ]),
        );
        fill(
          savingThrowOutcomeFill(findHole(holes(root), "savingThrowOutcome"), [
            { targetId: skeletonId, succeeded: false, withoutRoll: true },
          ]),
        );
        if (attackCase.attackName === "Burning Hammer") {
          if (restore) root = resume(root);
          const pending = readBattle(root);
          const type = findHole(holes(root), "damageTypeChoice");
          expect(holes(root)).toEqual([type]);
          expect(type.sourceProcedureRef).toBe(procedureRef);
          expect(new Set(type.choices)).toEqual(
            new Set(["bludgeoning", "fire"]),
          );
          const rejected = fill(
            { kind: "damageTypeChoice", holeId: type.holeId, value: "cold" },
            "invalid",
          );
          expect(rejected).toMatchObject({
            tag: "invalid",
            reason: "invalidFill",
          });
          expect(readBattle(root)).toEqual(pending);
          fill({
            kind: "damageTypeChoice",
            holeId: type.holeId,
            value: "fire",
          });
          expect(holes(root).map(({ kind }) => kind)).toEqual(["rolledDice"]);
          expect(monkState()).toEqual({
            hp: 12,
            reactionAvailable: false,
            focus: 3,
          });
          expect(
            root.sessionStore.battleSession?.state.combatants.get(skeletonId)
              ?.hp,
          ).toBe(targetHp);
        }
        fill(
          damageRollFillWithGroups(findHole(holes(root), "rolledDice"), [
            [4, 4],
          ]),
          "resolved",
        );
        expect(root.sessionStore.getPendingBattleSelection()).toBeNull();
        const settled =
          root.sessionStore.battleSession?.state.combatants.get(skeletonId)?.hp;
        expect(settled).toBe(targetHp - 8);
        expect(monkState()).toEqual({
          hp: 12,
          reactionAvailable: false,
          focus: 2,
        });
        return readBattle(root);
      }

      expect(run(true)).toEqual(run(false));
    },
  );
});

test("strict Play Session graph retains the actual area owner of a restraint and resumes its escape", () => {
  const root = createMcpPlaySessionRoot(undefined, undefined, seed);
  startContinuationBattle(
    root,
    characterSeed({
      initiative: 20,
      attack: null,
      classLevels: [{ className: "wizard", level: classLevel(7) }],
      spellcasting: wizardSpellcasting({
        cantrips: [],
        preparedSpells: [spellRecord("black_tentacles")],
        spellSlots: [{ spellLevel: 4, count: 1 }],
      }),
    }),
  );
  const initial = root.sessionStore.battleSession;
  assert(initial !== null);
  const initialHp = Number(initial.state.combatants.get(goblinId)?.hp);
  expect(initialHp).toBeGreaterThan(3);
  const cast = spellAct({
    session: initial,
    spellId: "black_tentacles",
    slotLevel: 4,
  });
  const areaId = battleAreaId("strict-continuation-tentacles");
  expect(
    submitContinuationFill(root, cast.subject, [
      {
        kind: "spellAreaChoice",
        holeId: findHole(cast.initialHoles, "spellAreaChoice").holeId,
        value: {
          kind: "unanchoredPointOriginGroundSquareArea",
          areaId,
          casterSightFacts: POINT_IN_PLAIN_VIEW,
        },
      },
    ]),
  ).toBe("settled");
  const castState = root.sessionStore.battleSession?.state;
  assert(castState !== undefined);
  const area = castState.combatants
    .get(fighterId)
    ?.activeEffects.find(
      (effect) => effect.kind === "persistentAreaSaveDamage",
    );
  assert(area?.kind === "persistentAreaSaveDamage");
  const saveSubject = {
    tag: "runtimeCommand",
    actorId: goblinId,
    command: "persistentAreaSaveDamageSave",
    areaMembershipTrigger: {
      kind: "appearsInArea",
      areaId,
      effectRef: area.effectRef,
    },
  } as const;
  expect(submitContinuationFill(root, saveSubject, [])).toBe("needsHoles");
  const saveFrontier = readPendingBattle(root);
  expect(
    fillReopenedBattleHole(
      root,
      saveFrontier,
      singleTargetSavingThrowOutcomeFill(
        findHole(saveFrontier.holes, "savingThrowOutcome"),
        goblinId,
        false,
      ),
    ).tag,
  ).toBe("needsHoles");
  const damageFrontier = readPendingBattle(root);
  expect(
    fillReopenedBattleHole(
      root,
      damageFrontier,
      damageRollFillWithGroups(findHole(damageFrontier.holes, "rolledDice"), [
        [1, 1, 1],
      ]),
    ).tag,
  ).toBe("resolved");
  const target =
    root.sessionStore.battleSession?.state.combatants.get(goblinId);
  assert(target !== undefined);
  const hold = target.activeEffects.find((effect) =>
    isConditionActiveEffectEndingBy(effect, "escape"),
  );
  assert(hold !== undefined && isConditionActiveEffectEndingBy(hold, "escape"));
  expect(hold.end.sourceAreaEffectRef).toBe(area.effectRef);
  expect(Number(target.hp)).toBe(initialHp - 3);

  const stored = value(retainPlaySessionContinuation(root));
  const battle = stored.battle;
  assert(battle.tag === "activeBattle" && battle.selectionId === null);
  const throughJson = (continuation: typeof stored) =>
    decodePlaySessionContinuation(
      root,
      seed,
      value(
        parseContinuationGraph(
          JSON.parse(
            JSON.stringify(value(encodeContinuationGraph(root, continuation))),
          ),
        ),
      ),
    );
  const restored = value(throughJson(stored));
  const restoredHold = restored.sessionStore.battleSession?.state.combatants
    .get(goblinId)
    ?.activeEffects.find((effect) => effect.effectRef === hold.effectRef);
  expect(restoredHold).toEqual(hold);
  const unchanged = value(encodePlaySessionContinuation(root));
  for (const end of [
    { ...hold.end, unknownAreaOwner: true },
    { ...hold.end, sourceAreaEffectRef: hold.effectRef },
  ]) {
    expect(
      throughJson({
        ...stored,
        battle: {
          ...battle,
          battle: {
            ...battle.battle,
            sessions: battle.battle.sessions.map((checkpoint) => ({
              ...checkpoint,
              state: {
                ...checkpoint.state,
                combatants: new Map(checkpoint.state.combatants).set(goblinId, {
                  ...target,
                  activeEffects: target.activeEffects.map((effect) =>
                    effect.effectRef === hold.effectRef
                      ? { ...hold, end }
                      : effect,
                  ),
                }),
              },
            })),
          },
        },
      }),
    ).toMatchObject({ _tag: "Failure" });
    expect(value(encodePlaySessionContinuation(root))).toEqual(unchanged);
  }
  expect(
    submitContinuationFill(
      restored,
      { tag: "runtimeCommand", actorId: fighterId, command: "endTurn" },
      [],
    ),
  ).toBe("settled");
  const restoredSession = restored.sessionStore.battleSession;
  assert(restoredSession !== null);
  const escape = discoverBattleActs(restoredSession).find(
    ({ subject }) =>
      subject.tag === "action" && subject.action === "escapeSpellRestraint",
  );
  assert(escape !== undefined);
  expect(submitContinuationFill(restored, escape.subject, [])).toBe(
    "needsHoles",
  );
  const pending = reopenPendingBattle(restored);
  expect(
    fillReopenedBattleHole(
      pending.restored,
      pending.frontier,
      abilityCheckFill(findHole(pending.frontier.holes, "abilityCheck"), 30),
    ).tag,
  ).toBe("resolved");
  const escaped =
    pending.restored.sessionStore.battleSession?.state.combatants.get(goblinId);
  assert(escaped !== undefined);
  expect(
    escaped.activeEffects.some((effect) =>
      isConditionActiveEffectEndingBy(effect, "escape"),
    ),
  ).toBe(false);
  expect(Number(escaped.hp)).toBe(initialHp - 3);
  const caster =
    pending.restored.sessionStore.battleSession?.state.combatants.get(
      fighterId,
    );
  assert(caster?.origin.kind === "character");
  expect(caster.origin.spellcasting?.spellSlots).toEqual([
    { slotPool: "spellcasting", spellLevel: 4, count: 1, expended: 1 },
  ]);
});
