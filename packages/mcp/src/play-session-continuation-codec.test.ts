import { describe, expect, test } from "vitest";
import assert from "node:assert/strict";
import { Effect, Option, Result, Schema } from "effect";
import {
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
  attackRollFill,
  attackTargetFill,
  battleId,
  battleSubjectUsesOnlyStatBlockDamageComponentNotationForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  damageRollFillWithGroups,
  findHole,
  fighterId,
  fighterAttackSubject,
  grapplerUnitRefs,
  goblinId,
  interruptDecisionFill,
  monkDeflectAttacksFocusResource,
  reactionModifierChoice,
  reactionModifierReductionRollFill,
  reactionModifierUnitRefWithProfile,
  savingThrowOutcomeFill,
  skeletonId,
  simultaneousEffectOrderFill,
  triggeredUseDecisionFill,
  wizardSpellcasting,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  unitFeatureDecisionFill,
} from "../../battle-runtime/src/battle-runtime.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "../../battle-runtime/src/unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "../../battle-runtime/src/unit-profile-admission-spell-record.test-support.ts";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { classLevel } from "@dnd/shared/types";
import {
  discoverBattleActs,
  restoreAuthoredStatBlockExecutionAdmission,
  settleBattleRuntimeTransaction,
  type BattleFill,
  BattleSubjectSchema,
  snapshotBattle,
} from "@dnd/battle-runtime";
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
    operation: { kind: "ordinarySubject", subject, fills },
    statBlockCatalog: root.battleStatBlockExecutionCatalog,
  });
  assert(result.tag === "settled" || result.tag === "needsHoles", result.tag);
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
    fill,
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
            fill: entry,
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
