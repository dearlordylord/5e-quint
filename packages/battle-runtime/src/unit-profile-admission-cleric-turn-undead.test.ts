// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.magic-action-save-gated-condition
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH695-CLERIC-TURN-UNDEAD cleric_turn_undead
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.feature-failed-save-damage-roll
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH695-CLERIC-SEAR-UNDEAD cleric_sear_undead
import { MOVES_CLOSER, withApproaches } from "./frightened.test-support.ts";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { combatantConditions } from "./battle-reducer/combatant-conditions.ts";
import {
  statBlockId,
  unitId as parseSharedUnitId,
} from "@dnd/shared/game-facts";
import {
  applyCondition,
  hasCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import { damageAmount, type ClassLevel } from "@dnd/shared/types";
import { assertStatBlockForTest } from "@dnd/surface/surface/stat-block-catalog.test-support";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
} from "./battle-runtime-transaction.ts";
import { battleActUnitPresentation } from "./battle-act-composition.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";
import { applyBattleHitPointDamage } from "./battle-reducer/damage-apply.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./battle-reducer/creature-state-execution.ts";
import { combatantCanSee } from "./battle-reducer/creature-state-leaves.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import {
  applyIsolatedHpDamageForTest,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleEffectExecutionRefForTest,
  battleFrontierInterruptDecisionForState,
  battleResolutionHolesForTest,
  battleProcedureExecutionRefForTest,
  characterAttackSubjectForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  deathSavingThrowFill,
  opportunityAttackProcedureSelectionForTest,
  reactionChoiceWithSubject,
  readyDeclarationFillForTest,
  requireCharacterUnitProcedureRefForTest,
  rolledDiceGroups,
  savingThrowOutcomeFill,
  startTurn,
  testCharacterD20Statistics,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { SpellCombiningKeySchema } from "./procedure-execution/spell-combining-key.ts";
import type {
  BattleActiveEffect,
  BattleFill,
  BattleHole,
  BattleProcedureExecutionRef,
  BattleResolutionResult,
  BattleRuntimeSession,
  BattleState,
  CombatantId,
} from "./index.ts";
import {
  clericChannelDivinityUnitId,
  spellCasterId,
  statBlockCatalog,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  characterCreature,
  interruptDecisionFill,
  requireHole,
  requireResultHole,
  statBlockCreature,
  statBlockWithCreatureType,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  executeCompelledApproachMovementFill,
  executeCompelledFleeMovementFill,
  notTakenFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  battleId,
  battleUnitRefWithSupportProfiles,
  classLevel,
  combatantId,
  difficultyClass,
  discoverBattleActCandidates,
  discoverBattleActs,
  elapsedTimeTicks,
  endTurn,
  movementDeltaFeet,
  movementFeet,
  resolveBattleInterrupt,
  resolveBattleSubject,
  snapshotBattle,
  startBattle,
} from "./unit-profile-admission.test-support.ts";
import { battleMagicActionSaveGatedConditionSupportForUnit } from "./unit-feature-support.ts";
import {
  featureFailedSaveDamageRollDecisionHoleId,
  featureFailedSaveDamageRollHoleId,
} from "./battle-reducer/feature-failed-save-damage-roll.ts";

const clericTurnUndeadUnitId = "cleric_turn_undead";
const clericSearUndeadUnitId = "cleric_sear_undead";
const turnUndeadUnit = unitLibrary.requireUnit(clericTurnUndeadUnitId);
const channelDivinityUnit = unitLibrary.requireUnit(
  clericChannelDivinityUnitId,
);
const zombieId = combatantId("turn-undead-zombie");
const unseenGhoulId = combatantId("turn-undead-unseen-ghoul");
const skeletonId = combatantId("turn-undead-skeleton");
const goblinId = combatantId("turn-undead-goblin");
const allyId = combatantId("turn-undead-ally");
const dyingAllyId = combatantId("turn-undead-dying-ally");
const ghostId = combatantId("turn-undead-ghost");
const clawSwarmId = combatantId("turn-undead-claw-swarm");
const radiantResistantId = combatantId("turn-undead-radiant-resistant");

type Outcome = {
  readonly targetId: CombatantId;
  readonly succeeded: boolean;
  readonly withoutRoll: true;
};

describe("Cleric Turn Undead Magic Action save-gated conditions", () => {
  test("offers every Undead, seen or not, and asks only for range evidence", () => {
    const session = turnUndeadBattle();
    const save = requireHole(
      turnUndeadAct(session).initialHoles,
      "savingThrowOutcome",
    );

    expect(combatantCanSee(session.state, spellCasterId, unseenGhoulId)).toBe(
      false,
    );
    expect(save).toMatchObject({
      targetIds: [zombieId, unseenGhoulId, skeletonId],
      ability: "wis",
      dc: { kind: "fixed", dc: 13 },
      targetSpatialFactRequest: {
        kind: "unitFeatureTargetWithinRange",
        actorId: spellCasterId,
        rangeFeet: 30,
      },
    });
  });

  test("doesn't offer a destroyed Undead", () => {
    const session = turnUndeadBattle();
    const destroyed = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: session.state,
      target: requireCombatant(session.state, skeletonId),
      damageAmount: damageAmount(100),
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      damageSourceId: allyId,
    });
    const save = requireHole(
      turnUndeadAct(
        battleRuntimeSessionForTest({ ...session, state: destroyed }),
      ).initialHoles,
      "savingThrowOutcome",
    );

    expect(save).toMatchObject({ targetIds: [zombieId, unseenGhoulId] });
  });

  test("gives each Undead that fails Frightened and Incapacitated for 1 minute", () => {
    const session = turnUndeadBattle();
    const procedureRef = turnUndeadProcedureRef(session);
    const resolved = turnUndead(session, [
      failed(zombieId),
      failed(unseenGhoulId),
      { targetId: skeletonId, succeeded: true, withoutRoll: true },
    ]);

    expect(channelDivinityUsesRemaining(resolved, session)).toBe(1);
    expect(resolved.currentTurnResources.actionResources).toHaveLength(0);
    for (const targetId of [zombieId, unseenGhoulId]) {
      const conditions = combatantConditions(
        resolved,
        requireCombatant(resolved, targetId),
      );
      expect(hasCondition(conditions, "frightened")).toBe(true);
      expect(hasCondition(conditions, "incapacitated")).toBe(true);
    }
    expect(requireCombatant(resolved, zombieId).activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "condition",
        sourceProcedureRef: procedureRef,
        sourceCombatantId: spellCasterId,
        conditions: ["frightened", "incapacitated"],
        end: { kind: "anyDamageOrSourceIncapacitatedOrDead" },
        turnRestriction: { kind: "moveAwayFromSource" },
        expiresAt: { kind: "duration", durationTicks: 10 },
      }),
    );
    expect(
      hasCondition(
        combatantConditions(resolved, requireCombatant(resolved, skeletonId)),
        "frightened",
      ),
    ).toBe(false);
  });

  // RAW rules-glossary.md, "Concentration": it ends "if you have the
  // Incapacitated condition".
  test("ends the Concentration of each Undead that fails", () => {
    const session = turnUndeadBattle();
    const concentrating = [zombieId, skeletonId].reduce(
      stateWithConcentration,
      session.state,
    );
    const resolved = turnUndead(
      battleRuntimeSessionForTest({ ...session, state: concentrating }),
      [
        failed(zombieId),
        { targetId: skeletonId, succeeded: true, withoutRoll: true },
      ],
    );

    expect(requireCombatant(resolved, zombieId).concentration).toBeNull();
    expect(requireCombatant(resolved, skeletonId).concentration).toEqual(
      requireCombatant(concentrating, skeletonId).concentration,
    );
  });

  // RAW rules-glossary.md, "Grappling": the condition ends "if the grappler has
  // the Incapacitated condition".
  test("ends the grapple of each Undead that fails", () => {
    const session = turnUndeadBattle();
    const grapple = (grapplerId: CombatantId, targetId: CombatantId) => ({
      grapplerId,
      targetId,
      escapeDc: difficultyClass(12),
      reachFeet: movementFeet(5),
      hand: "left" as const,
    });
    const held = grapple(skeletonId, spellCasterId);
    const resolved = turnUndead(
      battleRuntimeSessionForTest({
        ...session,
        state: {
          ...session.state,
          grapples: [grapple(zombieId, allyId), held],
        },
      }),
      [
        failed(zombieId),
        { targetId: skeletonId, succeeded: true, withoutRoll: true },
      ],
    );

    expect(resolved.grapples).toEqual([held]);
  });

  test("ends on an Undead that takes damage and keeps it on the others", () => {
    const session = turnUndeadBattle();
    const resolved = turnUndead(session, [
      failed(zombieId),
      failed(skeletonId),
    ]);
    const damaged = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: resolved,
      target: requireCombatant(resolved, zombieId),
      damageAmount: damageAmount(1),
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      damageSourceId: allyId,
    });

    expect(turned(damaged, zombieId)).toBe(false);
    expect(turned(damaged, skeletonId)).toBe(true);
  });

  test("lasts while the Cleric can act", () => {
    const session = turnUndeadBattle();
    const resolved = turnUndead(session, [failed(zombieId)]);
    const nextTurn = recordResolvedState(
      endTurn({ state: resolved, actorId: spellCasterId }),
    );

    expect(turned(nextTurn, zombieId)).toBe(true);
  });

  test("ends when the Cleric has the Incapacitated condition", () => {
    const session = turnUndeadBattle();
    const resolved = turnUndead(session, [failed(zombieId)]);
    const cleric = requireCombatant(resolved, spellCasterId);
    const incapacitated: BattleState = {
      ...resolved,
      combatants: new Map(resolved.combatants).set(
        spellCasterId,
        battleCreatureStateWithKnockOutPreservedConditions(
          cleric,
          applyCondition(cleric.standaloneConditions, "incapacitated"),
        ),
      ),
    };
    const nextTurn = recordResolvedState(
      endTurn({ state: incapacitated, actorId: spellCasterId }),
    );

    expect(turned(nextTurn, zombieId)).toBe(false);
  });

  test("ends when the Cleric drops to 0 Hit Points", () => {
    const session = turnUndeadBattle();
    const resolved = turnUndead(session, [failed(zombieId)]);
    const knockedOut = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state: resolved,
      target: requireCombatant(resolved, spellCasterId),
      damageAmount: damageAmount(30),
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
      damageSourceId: goblinId,
    });
    const nextTurn = recordResolvedState(
      endTurn({ state: knockedOut, actorId: spellCasterId }),
    );

    expect(turned(nextTurn, zombieId)).toBe(false);
  });

  test("rejects a creature that isn't Undead", () => {
    const session = turnUndeadBattle();
    const act = turnUndeadAct(session);
    const save = requireHole(act.initialHoles, "savingThrowOutcome");

    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          turnUndeadSavingThrowFill(turnUndeadProcedureRef(session), save, [
            failed(goblinId),
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("one of the creatures it can target"),
    });
  });

  test("rejects an Undead without the within-30-feet evidence", () => {
    const session = turnUndeadBattle();
    const act = turnUndeadAct(session);
    const save = requireHole(act.initialHoles, "savingThrowOutcome");

    expect(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          {
            ...savingThrowOutcomeFill(save, [failed(zombieId)]),
            spatialFacts: [],
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: expect.stringContaining("target evidence its hole asks for"),
    });
  });

  // RAW rules-glossary.md, "Immunity": a condition you have Immunity to
  // "doesn't affect you in any way."
  test("gives an Undead immune to Frightened only Incapacitated, and it still moves away", () => {
    const ghostTurn = turnedGhostTurn();

    expect(requireCombatant(ghostTurn, ghostId).activeEffects).toEqual([
      expect.objectContaining({
        kind: "condition",
        conditions: ["incapacitated"],
        turnRestriction: { kind: "moveAwayFromSource" },
      }),
    ]);
    expect(
      discoverBattleActCandidates(ghostTurn).map(({ subject }) => subject),
    ).toEqual([requireFleeAct(ghostTurn).subject]);
  });

  // ASSUMPTIONS.md A96
  test("turns an Undead immune to both conditions without giving either condition", () => {
    const session = turnUndeadBattle([
      statBlockCreature({
        combatantId: clawSwarmId,
        statBlock: assertStatBlockForTest(
          statBlockCatalog,
          statBlockId("stat_block_swarm_of_crawling_claws"),
        ),
        initiative: 15,
      }),
    ]);
    const resolved = turnUndead(session, [failed(clawSwarmId)]);

    expect(requireCombatant(resolved, clawSwarmId).activeEffects).toEqual([
      expect.objectContaining({
        kind: "condition",
        conditions: [],
        turnRestriction: { kind: "moveAwayFromSource" },
        expiresAt: expect.objectContaining({ kind: "duration" }),
      }),
    ]);
    const swarmTurn = recordResolvedState(
      endTurn({ state: resolved, actorId: spellCasterId }),
    );
    expect(requireFleeAct(swarmTurn).subject.actorId).toBe(clawSwarmId);
    expect(turned(swarmTurn, clawSwarmId)).toBe(false);
    const saved = turnUndead(session, [
      { targetId: clawSwarmId, succeeded: true, withoutRoll: true },
    ]);
    expect(requireCombatant(saved, clawSwarmId).activeEffects).toEqual([]);
    expect(channelDivinityUsesRemaining(resolved, session)).toBe(1);
  });

  test("isn't offered before Cleric level 2", () => {
    expect(
      battleMagicActionSaveGatedConditionSupportForUnit(turnUndeadUnit, [
        { className: "cleric", level: classLevel(1) },
      ]),
    ).toBe("unsupported");
  });
});

const LEVEL_5_SEAR_CLERIC: TurnUndeadCleric = {
  level: 5,
  wis: 16,
  searUndead: true,
};

describe("Sear Undead on a use of Turn Undead", () => {
  test("asks whether to roll alongside the saves", () => {
    const session = turnUndeadBattle([], LEVEL_5_SEAR_CLERIC);
    const act = turnUndeadAct(session);
    expect(act.initialHoles.map((hole) => hole.kind)).toEqual([
      "savingThrowOutcome",
      "unitFeatureDecision",
    ]);
    const result = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [],
    });

    expect(requireResultHole(result, "savingThrowOutcome")).toBeDefined();
    expect(requireResultHole(result, "unitFeatureDecision")).toMatchObject({
      choices: ["use", "decline"],
    });
  });

  test("deals no damage when the Cleric declines", () => {
    const session = turnUndeadBattle([], LEVEL_5_SEAR_CLERIC);
    const zombieHp = requireCombatant(session.state, zombieId).hp;
    const resolved = recordResolvedState(
      searUndead(session, [failed(zombieId)], "decline", []),
    );

    expect(requireCombatant(resolved, zombieId).hp).toBe(zombieHp);
    expect(turned(resolved, zombieId)).toBe(true);
  });

  test("asks for Wisdom-modifier d8s and deals Radiant damage only to those that fail", () => {
    const session = turnUndeadBattle([], LEVEL_5_SEAR_CLERIC);
    const zombieHp = Number(requireCombatant(session.state, zombieId).hp);
    const skeletonHp = requireCombatant(session.state, skeletonId).hp;
    const roll = requireResultHole(
      searUndead(
        session,
        [
          failed(zombieId),
          { targetId: skeletonId, succeeded: true, withoutRoll: true },
        ],
        "use",
        [],
      ),
      "rolledDice",
    );
    expect(roll.label).toContain("radiant");
    expect(roll.label).toContain("3d8");

    const resolved = recordResolvedState(
      searUndead(
        session,
        [
          failed(zombieId),
          { targetId: skeletonId, succeeded: true, withoutRoll: true },
        ],
        "use",
        [1, 2, 3],
      ),
    );

    expect(Number(requireCombatant(resolved, zombieId).hp)).toBe(zombieHp - 6);
    expect(requireCombatant(resolved, skeletonId).hp).toBe(skeletonHp);
    expect(turned(resolved, zombieId)).toBe(true);
    expect(turned(resolved, skeletonId)).toBe(false);
  });

  test("doesn't turn an Undead that the damage destroys", () => {
    const session = turnUndeadBattle([], LEVEL_5_SEAR_CLERIC);
    const resolved = recordResolvedState(
      searUndead(
        session,
        [failed(zombieId), failed(skeletonId)],
        "use",
        [8, 8, 8],
      ),
    );

    expect(Number(requireCombatant(resolved, zombieId).hp)).toBe(0);
    expect(requireCombatant(resolved, zombieId).activeEffects).toEqual([]);
    expect(turned(resolved, skeletonId)).toBe(false);
  });

  test("rolls at least one d8 when the Wisdom modifier is below 1", () => {
    const session = turnUndeadBattle([], {
      ...LEVEL_5_SEAR_CLERIC,
      wis: 8,
    });
    const roll = requireResultHole(
      searUndead(session, [failed(zombieId)], "use", []),
      "rolledDice",
    );
    expect(roll.label).toContain("1d8");

    expect(
      searUndead(session, [failed(zombieId)], "use", [4, 4]),
    ).toMatchObject({ tag: "invalid" });
    const resolved = recordResolvedState(
      searUndead(session, [failed(zombieId)], "use", [4]),
    );
    expect(turned(resolved, zombieId)).toBe(true);
  });

  test("rejects a roll the Cleric declined, and the roll without Sear Undead", () => {
    const sear = turnUndeadBattle([], LEVEL_5_SEAR_CLERIC);
    expect(
      searUndead(sear, [failed(zombieId)], "decline", [4, 4, 4]),
    ).toMatchObject({ tag: "invalid" });

    const withoutSear = turnUndeadBattle();
    expect(
      searUndead(withoutSear, [failed(zombieId)], "use", []),
    ).toMatchObject({ tag: "invalid" });
  });

  test("asks only for the decision once the saves are in", () => {
    const session = turnUndeadBattle([], LEVEL_5_SEAR_CLERIC);
    const act = turnUndeadAct(session);
    const result = resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        turnUndeadSavingThrowFill(
          turnUndeadProcedureRef(session),
          requireHole(act.initialHoles, "savingThrowOutcome"),
          [failed(zombieId)],
        ),
      ],
    });

    expect(
      result.tag === "needsHoles"
        ? battleResolutionHolesForTest(result).map((hole) => hole.kind)
        : result.tag,
    ).toEqual(["unitFeatureDecision"]);
  });

  test("asks for no roll when every creature succeeds", () => {
    const session = turnUndeadBattle([], LEVEL_5_SEAR_CLERIC);
    const zombieHp = requireCombatant(session.state, zombieId).hp;
    const resolved = recordResolvedState(
      searUndead(
        session,
        [{ targetId: zombieId, succeeded: true, withoutRoll: true }],
        "use",
        [],
      ),
    );

    expect(requireCombatant(resolved, zombieId).hp).toBe(zombieHp);
    expect(turned(resolved, zombieId)).toBe(false);
  });

  test("halves the damage to an Undead with Radiant Resistance", () => {
    const session = turnUndeadBattle(
      [
        statBlockCreature({
          combatantId: radiantResistantId,
          statBlock: radiantResistantUndead(),
          initiative: 3,
        }),
      ],
      LEVEL_5_SEAR_CLERIC,
    );
    const hp = Number(requireCombatant(session.state, radiantResistantId).hp);
    const resolved = recordResolvedState(
      searUndead(session, [failed(radiantResistantId)], "use", [2, 2, 2]),
    );

    expect(Number(requireCombatant(resolved, radiantResistantId).hp)).toBe(
      hp - 3,
    );
    expect(turned(resolved, radiantResistantId)).toBe(true);
  });

  // spells.md, "Resistance": "When the creature takes damage of the chosen
  // type before the spell ends, the creature reduces the total damage taken by
  // 1d4." "Ray of Enfeeblement": "it also subtracts 1d8 from all its damage
  // rolls".
  test("asks for the Cleric's Ray of Enfeeblement die, then a Resistance die for each Undead it protects", () => {
    const cast = {
      sourceProcedureRef: battleProcedureExecutionRefForTest("ally-spell"),
      sourceCombatantId: allyId,
      expiresAt: { kind: "concentration", combatantId: allyId },
    } as const;
    const base = turnUndeadBattle([], LEVEL_5_SEAR_CLERIC);
    const session = battleRuntimeSessionForTest({
      context: base.context,
      state: [zombieId, skeletonId].reduce(
        (state, ownerId) =>
          battleStateWithAllocatedEffectForTest({
            state,
            ownerId,
            effect: {
              ...cast,
              kind: "spellDamageReduction",
              amount: { dice: 1, dieSize: 4 },
              damageType: "radiant",
              usedThisTurn: false,
            },
          }),
        battleStateWithAllocatedEffectForTest({
          state: base.state,
          ownerId: spellCasterId,
          effect: {
            ...cast,
            kind: "sourceDamageRollPenalty",
            amount: { dice: 1, dieSize: 8 },
          },
        }),
      ),
    });
    const zombieHp = Number(requireCombatant(session.state, zombieId).hp);
    const skeletonHp = Number(requireCombatant(session.state, skeletonId).hp);
    const outcomes = [failed(zombieId), failed(skeletonId)];
    const dieFor = (holeId: BattleHole["holeId"], result: number) => ({
      kind: "rolledDice" as const,
      holeId,
      value: rolledDiceGroups([[result]]),
    });

    const penalty = requireResultHole(
      searUndead(session, outcomes, "use", [1, 2, 3]),
      "rolledDice",
    );
    expect(penalty.label).toBe("Source damage roll penalty (1d8)");
    const ray = dieFor(penalty.holeId, 4);
    const asked = searUndead(session, outcomes, "use", [1, 2, 3], [ray]);
    const reductions =
      asked.tag === "needsHoles" ? battleResolutionHolesForTest(asked) : [];
    expect(reductions.map((hole) => hole.label)).toEqual([
      "Resistance damage reduction (1d4)",
      "Resistance damage reduction (1d4)",
    ]);
    const [zombieDie, skeletonDie] = reductions;
    if (zombieDie === undefined || skeletonDie === undefined)
      throw new Error("Expected two Resistance dice.");
    const dice = [
      ray,
      dieFor(zombieDie.holeId, 1),
      dieFor(skeletonDie.holeId, 3),
    ];
    expect(
      searUndead(session, outcomes, "use", [1, 2, 3], [...dice, ray]),
    ).toMatchObject({
      tag: "invalid",
      message: "A die that lowers the damage doesn't match its question.",
    });

    // 6 less 4 is 2: the Zombie takes 2 less 1, the Skeleton 2 less 3.
    const resolved = recordResolvedState(
      searUndead(session, outcomes, "use", [1, 2, 3], dice),
    );
    expect(Number(requireCombatant(resolved, zombieId).hp)).toBe(zombieHp - 1);
    expect(Number(requireCombatant(resolved, skeletonId).hp)).toBe(skeletonHp);
    expect(turned(resolved, zombieId)).toBe(true);
    expect(turned(resolved, skeletonId)).toBe(true);
    // Without Sear Undead nothing is dealt, so no die lowers it.
    expect(searUndead(session, outcomes, "decline", [], [ray])).toMatchObject({
      tag: "invalid",
      message: "A die that lowers the damage doesn't match its question.",
    });
  });

  test("rejects a repeat save fill when no failed-save damage is dealt", () => {
    const session = turnUndeadBattle([], LEVEL_5_SEAR_CLERIC);
    const stray = {
      ...turnUndeadSavingThrowFill(
        turnUndeadProcedureRef(session),
        requireHole(turnUndeadAct(session).initialHoles, "savingThrowOutcome"),
        [failed(zombieId)],
      ),
      holeId: featureFailedSaveDamageRollHoleId(
        battleProcedureExecutionRefForTest("turn-undead-stray-repeat-save"),
      ),
    };

    expect(
      searUndead(session, [failed(zombieId)], "decline", [], [stray]),
    ).toMatchObject({ tag: "invalid" });
  });
});

describe("Turned Undead move away from the Cleric on their turns", () => {
  test("offers a turned Undead only the move away, which ends its turn", () => {
    const zombieTurn = turnedZombieTurn();
    const flee = requireFleeAct(zombieTurn);
    const fled = recordResolvedState(
      resolveBattleSubject({
        state: zombieTurn,
        subject: flee.subject,
        fills: [
          executeCompelledFleeMovementFill(
            requireHole(flee.initialHoles, "movement"),
            { distanceFeet: 30, provokedOpportunityAttacks: [] },
          ),
        ],
      }),
    );

    expect(
      discoverBattleActCandidates(zombieTurn).map(({ subject }) => subject),
    ).toEqual([flee.subject]);
    expect(snapshotBattle(fled).currentActorId).toBe(unseenGhoulId);
    expect(requireCombatant(fled, zombieId).movementSpentFeet).toBe(
      movementFeet(30),
    );
    expect(turned(fled, zombieId)).toBe(true);
  });

  test("rejects any other subject", () => {
    expect(
      endTurn({ state: turnedZombieTurn(), actorId: zombieId }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message:
        "A pending compelled behavior effect must be resolved before other battle subjects.",
    });
  });

  test("accepts a shorter route when that is as far as the Undead can get", () => {
    const zombieTurn = turnedZombieTurn();
    const flee = requireFleeAct(zombieTurn);
    const fled = recordResolvedState(
      resolveBattleSubject({
        state: zombieTurn,
        subject: flee.subject,
        fills: [
          executeCompelledFleeMovementFill(
            requireHole(flee.initialHoles, "movement"),
            { distanceFeet: 10, provokedOpportunityAttacks: [] },
          ),
        ],
      }),
    );

    expect(snapshotBattle(fled).currentActorId).toBe(unseenGhoulId);
    expect(requireCombatant(fled, zombieId).movementSpentFeet).toBe(
      movementFeet(10),
    );
    expect(turned(fled, zombieId)).toBe(true);
  });

  test("ends the turn in place when the table gives no route away", () => {
    const zombieTurn = turnedZombieTurn();
    const stayed = recordResolvedState(
      resolveBattleSubject({
        state: zombieTurn,
        subject: requireFleeAct(zombieTurn).subject,
        fills: [
          notTakenFill(
            requireHole(requireFleeAct(zombieTurn).initialHoles, "movement"),
          ),
        ],
      }),
    );

    expect(snapshotBattle(stayed).currentActorId).toBe(unseenGhoulId);
    expect(requireCombatant(stayed, zombieId).movementSpentFeet).toBe(
      movementFeet(0),
    );
    expect(turned(stayed, zombieId)).toBe(true);
  });

  test("ends the turn in place when the Undead can't move", () => {
    const zombieTurn = turnedZombieTurn();
    const grappled: BattleState = {
      ...zombieTurn,
      grapples: [
        {
          grapplerId: allyId,
          targetId: zombieId,
          escapeDc: difficultyClass(12),
          reachFeet: movementFeet(5),
          hand: "left",
        },
      ],
    };
    const flee = requireFleeAct(grappled);
    const stayed = recordResolvedState(
      resolveBattleSubject({
        state: grappled,
        subject: flee.subject,
        fills: [],
      }),
    );

    expect(flee.initialHoles).toEqual([]);
    expect(snapshotBattle(stayed).currentActorId).toBe(unseenGhoulId);
    expect(requireCombatant(stayed, zombieId).movementSpentFeet).toBe(
      movementFeet(0),
    );
    expect(turned(stayed, zombieId)).toBe(true);
  });

  test("compels the Undead again on its next turn", () => {
    let state = fleeAll(turnedZombieTurn());
    for (const actorId of [unseenGhoulId, skeletonId, goblinId, allyId]) {
      state = recordResolvedState(endTurn({ state, actorId }));
    }
    state = recordResolvedState(endTurn({ state, actorId: spellCasterId }));

    expect(snapshotBattle(state).currentActorId).toBe(zombieId);
    expect(requireFleeAct(state).subject).toMatchObject({
      command: "executeCompelledFlee",
      actorId: zombieId,
    });
  });

  test("lets an Undead hit by an Opportunity Attack finish its move and keep its turn", () => {
    const afterHit = fleeIntoOpportunityAttackHit(turnedZombieTurn(), 30);

    expect(turned(afterHit, zombieId)).toBe(false);
    expect(snapshotBattle(afterHit).currentActorId).toBe(zombieId);
    expect(requireCombatant(afterHit, zombieId).movementSpentFeet).toBe(
      movementFeet(30),
    );
  });

  test.each(["decline", "take"] as const)(
    "public flight retains its original movement call through %s and restore",
    (response) => {
      const initial = turnUndeadBattle();
      const state = recordResolvedState(
        endTurn({
          state: turnUndead(initial, [failed(zombieId)]),
          actorId: spellCasterId,
        }),
      );
      const session = battleRuntimeSessionForTest({
        state,
        context: initial.context,
      });
      const flee = requireFleeAct(state);
      const movement = requireHole(flee.initialHoles, "movement");
      const fill = withApproaches(
        executeCompelledFleeMovementFill(movement, {
          distanceFeet: 30,
          provokedOpportunityAttacks: [
            {
              reactorId: allyId,
              distanceFeet: movementFeet(5),
              ...attackExecutionSelectionForSubjectForTest(
                characterAttackSubjectForTest(state, allyId, "Unarmed Strike"),
              ),
            },
          ],
        }),
        ...(movement.frightenedSourceIds ?? []).map((sourceId) => ({
          sourceId,
          movesCloser: false,
        })),
      );
      const begun = settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: flee.subject,
          fills: [fill],
        },
      });
      if (begun.tag !== "needsHoles")
        throw new Error("Expected the public movement's OA owner.");
      const archive = retainBattleRuntimeContinuation(
        begun.resolution.session,
        begun.transaction,
      );
      if (Result.isFailure(archive)) throw new Error(archive.failure);
      const parent = archive.success.pending;
      if (parent === null)
        throw new Error("Expected the retained movement caller.");
      expect(parent.subject).toEqual(flee.subject);
      expect(parent.fills).toEqual([fill]);
      const original = archive.success.sessions[parent.baseSession];
      if (original === undefined)
        throw new Error("Expected the original caller checkpoint.");
      expect(turned(original.state, zombieId)).toBe(true);
      expect(requireCombatant(original.state, zombieId).movementSpentFeet).toBe(
        0,
      );
      expect(parent.checkpointOwnership.tag).toBe("interruptFrontier");
      const restored = restoreBattleRuntimeContinuation(
        structuredClone(archive.success),
      );
      if (Result.isFailure(restored)) throw new Error(restored.failure);
      const begunFrontier = begun.resolution.envelope.frontier;
      if (begunFrontier.kind !== "interruptDecision")
        throw new Error("Expected the public OA question.");
      const decision = begunFrontier.decisionHole;
      const window = battleFrontierInterruptDecisionForState(
        restored.success.session.state,
      );
      if (window === null)
        throw new Error("Expected the restored OA checkpoint.");
      const choice = reactionChoiceWithSubject(window.choices);
      const answered = settleBattleRuntimeTransaction({
        ...restored.success,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(
            decision,
            response === "decline"
              ? { kind: "decline", responderId: allyId }
              : {
                  kind: "resolve",
                  responderId: allyId,
                  choice: opportunityAttackProcedureSelectionForTest(choice),
                },
          ),
        },
      });
      if (response === "decline") {
        if (answered.tag !== "settled")
          throw new Error("Expected the retained effect to end the turn.");
        expect(turned(answered.resolution.session.state, zombieId)).toBe(true);
        expect(
          snapshotBattle(answered.resolution.session.state).currentActorId,
        ).toBe(unseenGhoulId);
        return;
      }
      if (answered.tag !== "needsHoles")
        throw new Error("Expected the selected attack roll.");
      const nested = retainBattleRuntimeContinuation(
        answered.resolution.session,
        answered.transaction,
      );
      if (Result.isFailure(nested)) throw new Error(nested.failure);
      const child = nested.success.pending;
      const ancestor = child?.completion.parent;
      if (ancestor === null || ancestor === undefined)
        throw new Error("Expected the movement's canonical parent.");
      expect(ancestor.subject).toEqual(flee.subject);
      expect(ancestor.fills).toEqual([fill]);
      const nestedOriginal = nested.success.sessions[ancestor.baseSession];
      if (nestedOriginal === undefined)
        throw new Error("Expected the nested original checkpoint.");
      expect(turned(nestedOriginal.state, zombieId)).toBe(true);
      const loaded = restoreBattleRuntimeContinuation(
        structuredClone(nested.success),
      );
      if (Result.isFailure(loaded)) throw new Error(loaded.failure);
      const attackFrontier = answered.resolution.envelope.frontier;
      if (attackFrontier.kind !== "holes")
        throw new Error("Expected the attack's ordinary frontier.");
      const hit = settleBattleRuntimeTransaction({
        ...loaded.success,
        operation: {
          kind: "ordinarySubject",
          subject: choice.subject,
          fills: [
            attackRollFill(requireHole(attackFrontier.holes, "attackRoll"), {
              total: 20,
              naturalD20: 15,
            }),
          ],
        },
      });
      if (hit.tag !== "settled")
        throw new Error(
          "Expected the restored public attack and flight to settle.",
        );
      expect(turned(hit.resolution.session.state, zombieId)).toBe(false);
      expect(
        requireCombatant(hit.resolution.session.state, allyId)
          .reactionAvailable,
      ).toBe(false);
      expect(snapshotBattle(hit.resolution.session.state).currentActorId).toBe(
        zombieId,
      );
      expect(
        requireCombatant(hit.resolution.session.state, zombieId)
          .movementSpentFeet,
      ).toBe(movementFeet(30));
    },
  );

  test("lets an Undead that the Opportunity Attack leaves too slow stay and keep its turn", () => {
    const afterHit = fleeIntoOpportunityAttackHit(
      turnedZombieTurn(),
      30,
      slowedZombie,
    );

    expect(turned(afterHit, zombieId)).toBe(false);
    expect(afterHit.interruptStack).toEqual([]);
    expect(snapshotBattle(afterHit).currentActorId).toBe(zombieId);
    expect(requireCombatant(afterHit, zombieId).movementSpentFeet).toBe(0);
  });

  test("lets a turned Undead start a turn that follows a death", () => {
    const session = turnUndeadBattle([
      characterCreature({
        combatantId: dyingAllyId,
        displayName: "Dying ally",
        initiative: 15,
        currentHp: 20,
        maxHp: 20,
      }),
    ]);
    const resolved = withDyingCombatant(
      turnUndead(session, [failed(zombieId)]),
      dyingAllyId,
    );
    const waiting = endTurn({ state: resolved, actorId: spellCasterId });
    if (waiting.tag !== "needsHoles") {
      throw new Error("Expected the dying ally's Death Saving Throw.");
    }
    const afterDeath = recordResolvedState(
      endTurn({
        state: waiting.state,
        actorId: spellCasterId,
        fills: [
          deathSavingThrowFill(
            requireResultHole(waiting, "deathSavingThrow"),
            6,
          ),
        ],
      }),
    );
    const started = recordResolvedState(
      startTurn({ state: afterDeath, actorId: zombieId }),
    );

    expect(snapshotBattle(afterDeath).currentActorId).toBe(zombieId);
    expect(
      discoverBattleActCandidates(afterDeath).map(({ subject }) => subject),
    ).toEqual([
      { tag: "runtimeCommand", actorId: zombieId, command: "startTurn" },
    ]);
    expect(requireFleeAct(started).subject.actorId).toBe(zombieId);
  });

  test("lets the table report a readied trigger on a turned Undead's turn", () => {
    let state = fleeAll(turnedZombieTurn());
    for (const actorId of [unseenGhoulId, skeletonId, goblinId]) {
      state = recordResolvedState(endTurn({ state, actorId }));
    }
    state = recordResolvedState(
      endTurn({ state: readyDodge(state), actorId: allyId }),
    );
    const zombieTurn = recordResolvedState(
      endTurn({ state, actorId: spellCasterId }),
    );
    const report = {
      tag: "runtimeCommand" as const,
      actorId: zombieId,
      command: "reportReadyTrigger" as const,
      readiedActorId: allyId,
    };

    expect(
      discoverBattleActCandidates(zombieTurn).map(({ subject }) => subject),
    ).toEqual([report, requireFleeAct(zombieTurn).subject]);
    expect(
      resolveBattleSubject({ state: zombieTurn, subject: report, fills: [] }),
    ).toMatchObject({ tag: "needsHoles" });
  });

  test("follows a Command order before the move away", () => {
    const zombieTurn = turnedZombieTurn();
    const commanded = withCommandOrder(zombieTurn, zombieId, "flee");
    const turnUndeadFlee = requireFleeAct(zombieTurn);
    const flee = requireFleeAct(commanded);

    expect(
      discoverBattleActCandidates(commanded).map(({ subject }) => subject),
    ).toEqual([flee.subject]);
    expect(flee.subject.effectRef).toBe(
      battleEffectExecutionRefForTest("turn-undead-command-order"),
    );
    expect(
      resolveBattleSubject({
        state: commanded,
        subject: turnUndeadFlee.subject,
        fills: [
          executeCompelledFleeMovementFill(
            requireHole(turnUndeadFlee.initialHoles, "movement"),
            { distanceFeet: 10, provokedOpportunityAttacks: [] },
          ),
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "staleSubject" });
  });

  test("follows a Command Flee only as far as it can get", () => {
    const commanded = withCommandOrder(turnedZombieTurn(), zombieId, "flee");
    const flee = requireFleeAct(commanded);
    const fled = recordResolvedState(
      resolveBattleSubject({
        state: commanded,
        subject: flee.subject,
        fills: [
          withApproaches(
            executeCompelledFleeMovementFill(
              requireHole(flee.initialHoles, "movement"),
              { distanceFeet: 10, provokedOpportunityAttacks: [] },
            ),
            { sourceId: spellCasterId, movesCloser: false },
          ),
        ],
      }),
    );

    expect(snapshotBattle(fled).currentActorId).toBe(unseenGhoulId);
    expect(requireCombatant(fled, zombieId).movementSpentFeet).toBe(
      movementFeet(10),
    );
    expect(commandOrders(fled, zombieId)).toEqual([]);
    expect(turned(fled, zombieId)).toBe(true);
  });

  test("follows a Command Flee in full when it isn't Frightened", () => {
    const commanded = withCommandOrder(turnedGhostTurn(), ghostId, "flee");
    const flee = requireFleeAct(commanded);
    const flying = (distanceFeet: number) => {
      const fill = executeCompelledFleeMovementFill(
        requireHole(flee.initialHoles, "movement"),
        { distanceFeet, provokedOpportunityAttacks: [] },
      );
      return resolveBattleSubject({
        state: commanded,
        subject: flee.subject,
        fills: [{ ...fill, value: { ...fill.value, speedKind: "fly" } }],
      });
    };

    expect(flying(10)).toMatchObject({
      tag: "invalid",
      message:
        "Command's Flee must spend the selected remaining Movement budget, unless value.compelledFlee.canGoNoFarther is true.",
    });
    const fled = recordResolvedState(flying(40));
    expect(requireCombatant(fled, ghostId).movementSpentFeet).toBe(
      movementFeet(40),
    );
  });

  test("ends its turn on a Command Flee when it can get no farther", () => {
    const commanded = withCommandOrder(turnedZombieTurn(), zombieId, "flee");
    const stayed = recordResolvedState(
      resolveBattleSubject({
        state: commanded,
        subject: requireFleeAct(commanded).subject,
        fills: [
          notTakenFill(
            requireHole(requireFleeAct(commanded).initialHoles, "movement"),
          ),
        ],
      }),
    );

    expect(snapshotBattle(stayed).currentActorId).toBe(unseenGhoulId);
    expect(requireCombatant(stayed, zombieId).movementSpentFeet).toBe(
      movementFeet(0),
    );
    expect(commandOrders(stayed, zombieId)).toEqual([]);
    expect(turned(stayed, zombieId)).toBe(true);
  });

  test("replays a shorter Command Flee route after an Opportunity Attack ends the turn effect", () => {
    const afterHit = fleeIntoOpportunityAttackHit(
      withCommandOrder(turnedZombieTurn(), zombieId, "flee"),
      10,
    );

    expect(turned(afterHit, zombieId)).toBe(false);
    expect(commandOrders(afterHit, zombieId)).toEqual([]);
    expect(requireCombatant(afterHit, zombieId).movementSpentFeet).toBe(
      movementFeet(10),
    );
  });

  test("moves away with the movement left after a Command Approach", () => {
    const zombieTurn = turnedZombieTurn();
    const commanded = withCommandOrder(zombieTurn, zombieId, "approach");
    const approach = requireCompelledAct(commanded, "executeCompelledApproach");
    const resolveApproach = (movesCloser: boolean) =>
      resolveBattleSubject({
        state: commanded,
        subject: approach.subject,
        fills: [
          withApproaches(
            executeCompelledApproachMovementFill(
              requireHole(approach.initialHoles, "movement"),
              {
                distanceFeet: 10,
                movedWithinFiveFeetOfCaster: false,
                provokedOpportunityAttacks: [],
              },
            ),
            { sourceId: spellCasterId, movesCloser },
          ),
        ],
      });
    expect(resolveApproach(true)).toMatchObject({
      tag: "invalid",
      message: MOVES_CLOSER,
    });
    const approached = recordResolvedState(resolveApproach(false));
    const flee = requireFleeAct(approached);
    const fled = recordResolvedState(
      resolveBattleSubject({
        state: approached,
        subject: flee.subject,
        fills: [
          executeCompelledFleeMovementFill(
            requireHole(flee.initialHoles, "movement"),
            { distanceFeet: 10, provokedOpportunityAttacks: [] },
          ),
        ],
      }),
    );

    expect(flee.subject).toEqual(requireFleeAct(zombieTurn).subject);
    expect(snapshotBattle(fled).currentActorId).toBe(unseenGhoulId);
    expect(requireCombatant(fled, zombieId).movementSpentFeet).toBe(
      movementFeet(20),
    );
  });

  test("rejects other fills on a Command Approach without a route", () => {
    const commanded = withCommandOrder(
      turnedZombieTurn(),
      zombieId,
      "approach",
    );

    expect(
      resolveBattleSubject({
        state: commanded,
        subject: requireCompelledAct(commanded, "executeCompelledApproach")
          .subject,
        fills: [
          notTakenFill(
            requireHole(
              requireCompelledAct(commanded, "executeCompelledApproach")
                .initialHoles,
              "movement",
            ),
          ),
          {
            kind: "savingThrowOutcome",
            holeId: holeId("turn-undead-stray-save"),
            value: { outcomes: [failed(zombieId)] },
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "compelled approach behavior without a route accepts no other fills.",
    });
  });

  test("moves away after a Command Approach it can't follow", () => {
    const zombieTurn = turnedZombieTurn();
    const commanded = withCommandOrder(zombieTurn, zombieId, "approach");
    const approached = recordResolvedState(
      resolveBattleSubject({
        state: commanded,
        subject: requireCompelledAct(commanded, "executeCompelledApproach")
          .subject,
        fills: [
          notTakenFill(
            requireHole(
              requireCompelledAct(commanded, "executeCompelledApproach")
                .initialHoles,
              "movement",
            ),
          ),
        ],
      }),
    );

    expect(commandOrders(approached, zombieId)).toEqual([]);
    expect(snapshotBattle(approached).currentActorId).toBe(zombieId);
    expect(
      discoverBattleActCandidates(approached).map(({ subject }) => subject),
    ).toEqual([requireFleeAct(zombieTurn).subject]);
  });

  test("follows a Command Grovel, which ends its turn", () => {
    const commanded = withCommandOrder(turnedZombieTurn(), zombieId, "grovel");
    const groveled = recordResolvedState(
      resolveBattleSubject({
        state: commanded,
        subject: requireCompelledAct(commanded, "executeCompelledGrovel")
          .subject,
        fills: [],
      }),
    );

    expect(snapshotBattle(groveled).currentActorId).toBe(unseenGhoulId);
    expect(
      hasCondition(
        combatantConditions(groveled, requireCombatant(groveled, zombieId)),
        "prone",
      ),
    ).toBe(true);
    expect(turned(groveled, zombieId)).toBe(true);
  });

  test("follows a Command Halt, so it doesn't move away that turn", () => {
    const turnedState = turnUndead(turnUndeadBattle(), [failed(zombieId)]);
    const halted = recordResolvedState(
      endTurn({
        state: withCommandOrder(turnedState, zombieId, "halt"),
        actorId: spellCasterId,
      }),
    );
    const flee = requireFleeAct(halted);
    const stayed = recordResolvedState(
      resolveBattleSubject({ state: halted, subject: flee.subject, fills: [] }),
    );

    expect(flee.initialHoles).toEqual([]);
    expect(snapshotBattle(stayed).currentActorId).toBe(unseenGhoulId);
    expect(turned(stayed, zombieId)).toBe(true);
  });
});

function fleeIntoOpportunityAttackHit(
  zombieTurn: BattleState,
  distanceFeet: number,
  hitLeaves: (state: BattleState) => BattleState = (state) => state,
): BattleState {
  const flee = requireFleeAct(zombieTurn);
  const movement = requireHole(flee.initialHoles, "movement");
  const fled = resolveBattleSubject({
    state: zombieTurn,
    subject: flee.subject,
    fills: [
      withApproaches(
        executeCompelledFleeMovementFill(movement, {
          distanceFeet,
          provokedOpportunityAttacks: [
            {
              reactorId: allyId,
              distanceFeet: movementFeet(5),
              ...attackExecutionSelectionForSubjectForTest(
                characterAttackSubjectForTest(
                  zombieTurn,
                  allyId,
                  "Unarmed Strike",
                ),
              ),
            },
          ],
        }),
        ...(movement.frightenedSourceIds ?? []).map((sourceId) => ({
          sourceId,
          movesCloser: false,
        })),
      ),
    ],
  });
  if (fled.tag !== "needsHoles") {
    throw new Error("Expected the move away to open an Opportunity Attack.");
  }
  const reaction = requireResultHole(fled, "interruptDecision");
  const choice = reactionChoiceWithSubject(
    requireInterruptDecision(fled.state).choices,
  );
  const attack = resolveBattleInterrupt({
    state: fled.state,
    fill: interruptDecisionFill(reaction, {
      kind: "resolve",
      responderId: allyId,
      choice: opportunityAttackProcedureSelectionForTest(choice),
    }),
  });
  if (attack.tag !== "needsHoles") {
    throw new Error("Expected the Opportunity Attack roll.");
  }
  const hit = resolveBattleSubject({
    state: hitLeaves(attack.state),
    subject: choice.subject,
    fills: [
      attackRollFill(requireResultHole(attack, "attackRoll"), {
        total: 20,
        naturalD20: 15,
      }),
    ],
  });
  return recordResolvedState(hit);
}

/** As the Slow mastery of the weapon that hits it does. */
function slowedZombie(state: BattleState): BattleState {
  const zombie = requireCombatant(state, zombieId);
  const slowed = {
    kind: "speedModifier",
    change: { kind: "delta", deltaFeet: movementDeltaFeet(-10) },
    overlap: {
      kind: "sameSpell",
      spellCombiningKey: SpellCombiningKeySchema.make("turn-undead-slowed"),
    },
    effectRef: battleEffectExecutionRefForTest("turn-undead-slowed"),
    sourceProcedureRef:
      battleProcedureExecutionRefForTest("turn-undead-slowed"),
    sourceCombatantId: allyId,
    expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(1) },
  } as const satisfies BattleActiveEffect;
  return {
    ...state,
    combatants: new Map(state.combatants).set(zombieId, {
      ...zombie,
      activeEffects: [...zombie.activeEffects, slowed],
    }),
  };
}

function requireCompelledAct(
  state: BattleState,
  command:
    | "executeCompelledApproach"
    | "executeCompelledGrovel"
    | "executeCompelledFlee",
) {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === command,
  );
  if (act === undefined) throw new Error(`Expected ${command}.`);
  return act;
}

function commandOrders(state: BattleState, targetId: CombatantId) {
  return requireCombatant(state, targetId).activeEffects.filter(
    (effect) => effect.kind === "compelledNextTurnBehavior",
  );
}

function withDyingCombatant(
  state: BattleState,
  targetId: CombatantId,
): BattleState {
  const target = requireCombatant(state, targetId);
  const atZero = applyIsolatedHpDamageForTest(target, Number(target.hp), {
    deathFailuresAtZeroHp: 1,
  });
  return {
    ...state,
    combatants: new Map(state.combatants).set(
      targetId,
      applyIsolatedHpDamageForTest(atZero, 1, { deathFailuresAtZeroHp: 2 }),
    ),
  };
}

function readyDodge(state: BattleState): BattleState {
  const ready = discoverBattleActCandidates(state).find(
    ({ subject }) => subject.tag === "action" && subject.action === "ready",
  );
  const declaration = ready?.initialHoles[0];
  if (ready === undefined || declaration?.kind !== "readyDeclaration") {
    throw new Error("Expected the ally's Ready declaration.");
  }
  const dodge = declaration.responseChoices.find(
    (response) =>
      response.kind === "action" &&
      response.subject.tag === "action" &&
      response.subject.action === "dodge",
  );
  if (dodge === undefined) throw new Error("Expected a Dodge response.");
  return recordResolvedState(
    resolveBattleSubject({
      state,
      subject: ready.subject,
      fills: [
        readyDeclarationFillForTest(declaration, "the zombie moves", dodge),
      ],
    }),
  );
}

function withCommandOrder(
  state: BattleState,
  targetId: CombatantId,
  option: "flee" | "approach" | "grovel" | "halt",
): BattleState {
  const target = requireCombatant(state, targetId);
  const effect = {
    kind: "compelledNextTurnBehavior",
    effectRef: battleEffectExecutionRefForTest("turn-undead-command-order"),
    sourceCombatantId: allyId,
    sourceProcedureRef: battleProcedureExecutionRefForTest(
      "turn-undead-command-order",
    ),
    option,
    expiresAt: {
      kind: "endOfTurn",
      combatantId: targetId,
      round: state.initiative.round,
    },
  } as const satisfies BattleActiveEffect;
  return {
    ...state,
    combatants: new Map(state.combatants).set(targetId, {
      ...target,
      activeEffects: [...target.activeEffects, effect],
    }),
  };
}

function turnedZombieTurn(): BattleState {
  const session = turnUndeadBattle();
  const resolved = turnUndead(session, [failed(zombieId)]);
  return recordResolvedState(
    endTurn({ state: resolved, actorId: spellCasterId }),
  );
}

/** The turn of a turned Ghost, which is immune to Frightened. */
function turnedGhostTurn(): BattleState {
  const session = turnUndeadBattle([
    statBlockCreature({
      combatantId: ghostId,
      statBlock: assertStatBlockForTest(
        statBlockCatalog,
        statBlockId("stat_block_ghost"),
      ),
      initiative: 15,
    }),
  ]);
  return recordResolvedState(
    endTurn({
      state: turnUndead(session, [failed(ghostId)]),
      actorId: spellCasterId,
    }),
  );
}

function requireFleeAct(state: BattleState) {
  const act = requireCompelledAct(state, "executeCompelledFlee");
  if (
    act.subject.tag !== "runtimeCommand" ||
    act.subject.command !== "executeCompelledFlee"
  ) {
    throw new Error("Expected the turned Undead's move away.");
  }
  return { ...act, subject: act.subject };
}

function fleeAll(state: BattleState): BattleState {
  const flee = requireFleeAct(state);
  return recordResolvedState(
    resolveBattleSubject({
      state,
      subject: flee.subject,
      fills: [
        executeCompelledFleeMovementFill(
          requireHole(flee.initialHoles, "movement"),
          { distanceFeet: 30, provokedOpportunityAttacks: [] },
        ),
      ],
    }),
  );
}

function requireInterruptDecision(state: BattleState) {
  const decision = battleFrontierInterruptDecisionForState(state);
  if (decision === null || decision === undefined) {
    throw new Error("Expected an interrupt decision.");
  }
  return decision;
}

function stateWithConcentration(
  state: BattleState,
  combatantId: CombatantId,
): BattleState {
  return {
    ...state,
    combatants: new Map(state.combatants).set(combatantId, {
      ...requireCombatant(state, combatantId),
      concentration: {
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "turn-undead-target-concentration",
        ),
        effectKind: "spellEffect",
      },
    }),
  };
}

function failed(targetId: CombatantId): Outcome {
  return { targetId, succeeded: false, withoutRoll: true };
}

function turned(state: BattleState, targetId: CombatantId): boolean {
  return hasCondition(
    combatantConditions(state, requireCombatant(state, targetId)),
    "incapacitated",
  );
}

type TurnUndeadCleric = {
  readonly level: number;
  readonly wis: number;
  readonly searUndead: boolean;
};

const LEVEL_2_CLERIC: TurnUndeadCleric = {
  level: 2,
  wis: 16,
  searUndead: false,
};

function turnUndeadBattle(
  extraCombatants: readonly (
    | ReturnType<typeof characterCreature>
    | ReturnType<typeof statBlockCreature>
  )[] = [],
  cleric: TurnUndeadCleric = LEVEL_2_CLERIC,
): BattleRuntimeSession {
  const clericLevel = classLevel(cleric.level);
  const undead = statBlockWithCreatureType("undead");
  const unseenGhoul = statBlockCreature({
    combatantId: unseenGhoulId,
    statBlock: undead,
    initiative: 7,
  });
  const result = startBattle({
    battleId: battleId("cleric-turn-undead"),
    combatants: [
      characterSeed({
        combatantId: spellCasterId,
        displayName: "Cleric",
        initiative: 20,
        classLevels: [{ className: "cleric" as const, level: clericLevel }],
        d20Statistics: testCharacterD20Statistics({ wis: cleric.wis }),
        characterUnitRefs: [
          requireTurnUndeadUnitRef(clericLevel),
          ...(cleric.searUndead ? [requireSearUndeadUnitRef(clericLevel)] : []),
        ],
        unitFeatures: [
          characterBattleFeatureInitForTest(turnUndeadUnit, [
            { className: "cleric", level: clericLevel },
          ]),
        ],
        resources: [{ unit: channelDivinityUnit, usesRemaining: 2 }],
        spellcasting: {
          ...wizardSpellcasting(),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "cleric",
            abilityModifier: 3,
          },
        },
        attack: null,
      }),
      statBlockCreature({
        combatantId: zombieId,
        statBlock: undead,
        initiative: 9,
      }),
      unseenGhoul,
      statBlockCreature({
        combatantId: skeletonId,
        statBlock: undead,
        initiative: 6,
      }),
      statBlockCreature({
        combatantId: goblinId,
        statBlock: statBlockWithCreatureType("humanoid"),
        initiative: 5,
      }),
      characterCreature({
        combatantId: allyId,
        displayName: "Ally",
        initiative: 4,
        currentHp: 20,
        maxHp: 20,
      }),
      ...extraCombatants,
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  const ghoul = requireCombatant(result.success.state, unseenGhoulId);
  return battleRuntimeSessionForTest({
    ...result.success,
    state: {
      ...result.success.state,
      combatants: new Map(result.success.state.combatants).set(
        unseenGhoulId,
        battleCreatureStateWithKnockOutPreservedConditions(
          ghoul,
          applyCondition(ghoul.standaloneConditions, "invisible"),
        ),
      ),
    },
  });
}

function turnUndeadAct(session: BattleRuntimeSession) {
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      candidate.subject.actorId === spellCasterId &&
      battleActUnitPresentation(candidate)?.unitId === clericTurnUndeadUnitId,
  );
  if (act === undefined) {
    throw new Error("Expected Turn Undead act.");
  }
  return act;
}

function turnUndeadProcedureRef(
  session: BattleRuntimeSession,
): BattleProcedureExecutionRef {
  return requireCharacterUnitProcedureRefForTest(
    session,
    spellCasterId,
    clericTurnUndeadUnitId,
  );
}

function turnUndead(
  session: BattleRuntimeSession,
  outcomes: readonly Outcome[],
): BattleState {
  const act = turnUndeadAct(session);
  const save = requireHole(act.initialHoles, "savingThrowOutcome");
  return recordResolvedState(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        turnUndeadSavingThrowFill(
          turnUndeadProcedureRef(session),
          save,
          outcomes,
        ),
      ],
    }),
  );
}

/**
 * Resolves Turn Undead with the Sear Undead decision and, when dice are given,
 * the roll, answering the Holes by their ids.
 */
function searUndead(
  session: BattleRuntimeSession,
  outcomes: readonly Outcome[],
  decision: "use" | "decline",
  dice: readonly number[],
  extraFills: readonly BattleFill[] = [],
): BattleResolutionResult {
  const act = turnUndeadAct(session);
  const procedureRef = turnUndeadProcedureRef(session);
  const fills: BattleFill[] = [
    turnUndeadSavingThrowFill(
      procedureRef,
      requireHole(act.initialHoles, "savingThrowOutcome"),
      outcomes,
    ),
    {
      kind: "unitFeatureDecision",
      holeId: featureFailedSaveDamageRollDecisionHoleId(procedureRef),
      value: decision,
    },
  ];
  if (dice.length > 0) {
    fills.push({
      kind: "rolledDice",
      holeId: featureFailedSaveDamageRollHoleId(procedureRef),
      value: rolledDiceGroups([dice]),
    });
  }
  return resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [...fills, ...extraFills],
  });
}

function radiantResistantUndead(): ReturnType<
  typeof statBlockWithCreatureType
> {
  const undead = statBlockWithCreatureType("undead");
  return {
    ...undead,
    id: statBlockId("stat_block_test_radiant_resistant_undead"),
    name: "Test radiant-resistant undead",
    statBlock: {
      ...undead.statBlock,
      resistances: { kind: "fixed", damageTypes: ["radiant"] },
    },
  };
}

function turnUndeadSavingThrowFill(
  sourceProcedureRef: BattleProcedureExecutionRef,
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly Outcome[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  if (
    !("targetSpatialFactRequest" in hole) ||
    hole.targetSpatialFactRequest === undefined
  )
    throw new Error("Expected advertised range request.");
  expect(hole.targetSpatialFactRequest.sourceProcedureRef).toBe(
    sourceProcedureRef,
  );
  const request = hole.targetSpatialFactRequest;
  return {
    ...savingThrowOutcomeFill(hole, outcomes),
    spatialFacts: outcomes.map(({ targetId }) => ({ ...request, targetId })),
  };
}

function recordResolvedState(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(`Expected Turn Undead result to resolve: ${result.tag}`);
  }
  return result.state;
}

function requireCombatant(state: BattleState, id: CombatantId) {
  const combatant = state.combatants.get(id);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${id}.`);
  }
  return combatant;
}

function channelDivinityUsesRemaining(
  state: BattleState,
  session: BattleRuntimeSession,
): number {
  const actor = state.combatants.get(spellCasterId);
  const resourcePoolRef = session.context.characters
    .get(spellCasterId)
    ?.resourceOwnership.find(
      (ownership) => ownership.unit.id === clericChannelDivinityUnitId,
    )?.resourcePoolRef;
  if (actor?.origin.kind !== "character" || resourcePoolRef === undefined) {
    throw new Error("Expected the Cleric's Channel Divinity.");
  }
  const resource = actor.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === resourcePoolRef,
  );
  if (resource === undefined || !("usesRemaining" in resource)) {
    throw new Error("Expected a Channel Divinity use count.");
  }
  return Number(resource.usesRemaining);
}

function requireTurnUndeadUnitRef(clericLevel: ClassLevel) {
  return requireClericUnitRef(clericTurnUndeadUnitId, clericLevel);
}

function requireSearUndeadUnitRef(clericLevel: ClassLevel) {
  return requireClericUnitRef(clericSearUndeadUnitId, clericLevel);
}

function requireClericUnitRef(unitId: string, clericLevel: ClassLevel) {
  const classLevels = [{ className: "cleric" as const, level: clericLevel }];
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: parseSharedUnitId(unitId) },
    unit: unitLibrary.requireUnit(unitId),
    classLevels,
  });
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}
