import { damageRelationshipQuestionId } from "./battle-reducer/damage-relationship-question-id.ts";
import { isSaveGatedConditionWithRepeatEffect } from "./battle-reducer/staged-condition-repeat-save.ts";
import {
  battleProcedureExecutionRefForTest,
  battleResolutionHolesForTest,
} from "./battle-runtime.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.attack-action-area-save-damage-replacement

import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import type { StatBlockRecord } from "@dnd/surface/surface/types";
import { DieRollResult } from "@dnd/shared/types";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import type { CharacterBattleClassLevelInits } from "./character-class-level.ts";

import {
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleRuntimeSession,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import type { BattleProcedureExecutionRef } from "./identity.ts";
import {
  characterCreature,
  requireHole,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  battleStateWithAllocatedEffectForTest,
  goblinId,
  rageResource,
  requireCharacterSpellProcedureRefForTest,
  requireCharacterUnitProcedureRefForTest,
  statBlockCreatureInit,
  supportedBattleUnitRef,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  saveGatedConditionWithRepeatDurationTicks,
  saveGatedConditionWithRepeatUnitId,
  speciesDragonbornBreathWeaponUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  battleAttackActionAreaSaveDamageReplacementSupportForUnit,
  battleId,
  battleUnitRefWithSupportProfiles,
  classLevel,
  combatantId,
  discoverBattleActs,
  discoverBattleActCandidates,
  resolveBattleSubject,
  spellSlotInvocationRef,
  startBattle,
} from "./unit-profile-admission.test-support.ts";
import { extraAttackBattleUnitRef } from "./unit-profile-admission-feature-fixture.test-support.ts";
import { mediumAssassin } from "./assassin.test-support.ts";
import { battleStateWithMagicResistanceForTest } from "./magic-resistance.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { battleInitializationIssueMessage } from "./battle-reducer/api-lifecycle.ts";

const breathWeaponUnit = unitLibrary.requireUnit(
  speciesDragonbornBreathWeaponUnitId,
);
const rageUnit = unitLibrary.requireUnit("barbarian_rage");
const secondTargetId = combatantId("dragonborn-breath-second-target");

describe("Dragonborn Breath Weapon runtime", () => {
  test("projects selected-ancestry resource facts through one Pool-correlated procedure", () => {
    const session = breathWeaponBattle();
    const actor = session.state.combatants.get(spellCasterId);
    const context = session.context.characters.get(spellCasterId);
    if (actor?.origin.kind !== "character" || context === undefined) {
      throw new Error("Expected Dragonborn character execution context.");
    }
    const resourcePoolRef = context.resourceOwnership.find(
      ({ unit }) => unit.id === breathWeaponUnit.id,
    )?.resourcePoolRef;
    if (resourcePoolRef === undefined) {
      throw new Error("Expected Breath Weapon resource ownership.");
    }
    const ownership = context.unitProcedureOwnership.filter(
      ({ unitId }) => unitId === breathWeaponUnit.id,
    );

    expect(ownership).toHaveLength(1);
    expect(
      actor.origin.execution.procedureBindings.find(
        ({ procedureRef }) => procedureRef === ownership[0]?.procedureRef,
      )?.procedure,
    ).toMatchObject({
      kind: "unitFeature",
      source: { kind: "resourcePool", resourcePoolRef },
      execution: { kind: "attackActionAreaSaveDamageReplacement" },
    });
  });

  // RAW: character-origins.md, "Breath Weapon": "an exhalation of magical
  // energy" (ASSUMPTIONS.md A136).
  test("Magic Resistance gives Advantage on its saving throw", () => {
    const state = battleStateWithMagicResistanceForTest(
      breathWeaponBattle({ includeStatBlockTarget: true }).state,
      goblinId,
    );
    expect(
      requireHole(breathWeaponAct(state).initialHoles, "savingThrowOutcome")
        .targetRollModes,
    ).toEqual([{ targetId: goblinId, rollMode: "advantage" }]);
  });

  // RAW: monsters-A-Z.md, "Assassin", "Evasion".
  test.each([
    { outcome: "succeeds", succeeded: true, damage: 0 },
    { outcome: "fails", succeeded: false, damage: 5 },
  ])(
    "an Assassin that $outcome on its saving throw takes $damage of 10 damage",
    ({ succeeded, damage }) => {
      const { state } = breathWeaponBattle({
        statBlockTarget: mediumAssassin,
      });
      const act = breathWeaponAct(state);
      const saveFill = breathWeaponSavingThrowFill(
        requireHole(act.initialHoles, "savingThrowOutcome"),
        [{ targetId: goblinId, succeeded, withoutRoll: true }],
        [goblinId],
      );
      const needsDamage = resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [saveFill],
      });
      if (needsDamage.tag !== "needsHoles") {
        throw new Error("Expected the Breath Weapon's damage roll.");
      }
      const resolved = resolvedState(
        resolveBattleSubject({
          state,
          subject: act.subject,
          fills: [
            saveFill,
            rolledDiceFill(
              requireHole(
                battleResolutionHolesForTest(needsDamage),
                "rolledDice",
              ),
              [5, 5],
            ),
          ],
        }),
      );
      expect(currentHp(state, goblinId) - currentHp(resolved, goblinId)).toBe(
        damage,
      );
    },
  );

  // spells.md, "Resistance": "When the creature takes damage of the chosen
  // type before the spell ends, the creature reduces the total damage taken by
  // 1d4." "Ray of Enfeeblement": "it also subtracts 1d8 from all its damage
  // rolls".
  test("lowers the damage to an Assassin that fails by the Dragonborn's Ray of Enfeeblement die and the Assassin's Resistance die", () => {
    const cast = {
      sourceProcedureRef: battleProcedureExecutionRefForTest("ally-spell"),
      sourceCombatantId: secondTargetId,
      expiresAt: { kind: "concentration", combatantId: secondTargetId },
    } as const;
    const { state: base } = breathWeaponBattle({
      statBlockTarget: mediumAssassin,
    });
    const state = battleStateWithAllocatedEffectForTest({
      state: battleStateWithAllocatedEffectForTest({
        state: base,
        ownerId: spellCasterId,
        effect: {
          ...cast,
          kind: "sourceDamageRollPenalty",
          amount: { dice: 1, dieSize: 8 },
        },
      }),
      ownerId: goblinId,
      effect: {
        ...cast,
        kind: "spellDamageReduction",
        amount: { dice: 1, dieSize: 4 },
        damageType: "fire",
        usedThisTurn: false,
      },
    });
    const act = breathWeaponAct(state);
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject: act.subject, fills });
    const asked = (fills: readonly BattleFill[]) => {
      const result = resolve(fills);
      if (result.tag !== "needsHoles") throw new Error(result.tag);
      return requireHole(battleResolutionHolesForTest(result), "rolledDice");
    };
    const save = breathWeaponSavingThrowFill(
      requireHole(act.initialHoles, "savingThrowOutcome"),
      [{ targetId: goblinId, succeeded: false, withoutRoll: true }],
      [goblinId],
    );
    const roll = rolledDiceFill(asked([save]), [5, 5]);
    const penalty = asked([save, roll]);
    expect(penalty.label).toBe("Source damage roll penalty (1d8)");
    const ray = rolledDiceFill(penalty, [4]);
    const reduction = asked([save, roll, ray]);
    expect(reduction.label).toBe("Resistance damage reduction (1d4)");
    expect(
      resolve([save, roll, ray, rolledDiceFill(reduction, [5])]),
    ).toMatchObject({
      tag: "invalid",
      message: "A die that lowers the damage doesn't match its question.",
    });

    // 10 less 4 is 6, halved by Evasion to 3, less 2.
    const resolved = resolvedState(
      resolve([save, roll, ray, rolledDiceFill(reduction, [2])]),
    );
    expect(currentHp(state, goblinId) - currentHp(resolved, goblinId)).toBe(1);
    // A breath that catches nobody deals no damage, so no die lowers it.
    const missesAll = breathWeaponSavingThrowFill(
      requireHole(act.initialHoles, "savingThrowOutcome"),
      [],
      [],
    );
    expect(resolve([missesAll])).toMatchObject({ tag: "resolved" });
    expect(resolve([missesAll, ray])).toMatchObject({
      tag: "invalid",
      message: "No target took the triggering damage.",
    });
  });

  test("refuses an answer about a drop to 0 Hit Points that the breath didn't cause", () => {
    const { state } = breathWeaponBattle({ includeStatBlockTarget: true });
    const act = breathWeaponAct(state);
    const save = breathWeaponSavingThrowFill(
      requireHole(act.initialHoles, "savingThrowOutcome"),
      [{ targetId: goblinId, succeeded: false, withoutRoll: true }],
      [goblinId],
    );
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({ state, subject: act.subject, fills });
    const needsDamage = resolve([save]);
    if (needsDamage.tag !== "needsHoles") throw new Error(needsDamage.tag);
    const roll = rolledDiceFill(
      requireHole(battleResolutionHolesForTest(needsDamage), "rolledDice"),
      [1, 1],
    );

    expect(currentHp(resolvedState(resolve([save, roll])), goblinId)).toBe(
      currentHp(state, goblinId) - 2,
    );
    expect(
      resolve([
        save,
        roll,
        {
          kind: "damageRelationshipDecisions",
          holeId: holeId("another damage's question"),
          answers: [
            {
              questionId: damageRelationshipQuestionId(["another question"]),
              answer: true,
            },
          ],
        },
      ]),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Damage relationship answers require their completed damage occurrence.",
    });
  });

  test("positive unit-feature damage requests a repeat save and applies its outcome", () => {
    const session = breathWeaponBattle({ includeDamageRepeatSave: true });
    const sourceProcedureRef = requireCharacterSpellProcedureRefForTest(
      session,
      spellCasterId,
      spellSlotInvocationRef(
        saveGatedConditionWithRepeatUnitId,
        1,
        "saveGatedConditionWithRepeat",
      ),
    );
    const source = session.state.combatants.get(spellCasterId);
    if (source === undefined) {
      throw new Error("Expected repeat-save source combatant.");
    }
    const state = battleStateWithAllocatedEffectForTest({
      state: {
        ...session.state,
        combatants: new Map(session.state.combatants).set(spellCasterId, {
          ...source,
          concentration: {
            sourceProcedureRef,
            effectKind: "spellEffect",
          },
        }),
      },
      ownerId: spellTargetId,
      effect: {
        kind: "condition",
        sourceProcedureRef,
        sourceCombatantId: spellCasterId,
        expiresAt: {
          kind: "concentration",
          combatantId: spellCasterId,
          durationTicks: saveGatedConditionWithRepeatDurationTicks,
        },
        conditions: ["prone", "incapacitated"],
        end: {
          kind: "endTurnSave",
          save: { ability: "wis", dc: { kind: "caster_spell_save_dc" } },
          heightenedSpellTargetDisadvantage: null,
          damageSave: { rollMode: "advantage" },
        },
        turnStartDamage: null,
        turnRestriction: { kind: "cannotEndProneOnItself" },
        speed: null,
      },
    });
    const saveHole = requireHole(
      breathWeaponAct(state).initialHoles,
      "savingThrowOutcome",
    );
    const saveFill = breathWeaponSavingThrowFill(
      saveHole,
      [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      [spellTargetId],
    );
    const needsDamage = resolveBattleSubject({
      state,
      subject: breathWeaponSubject(state),
      fills: [saveFill],
    });
    if (needsDamage.tag !== "needsHoles") {
      throw new Error("Expected unit-feature damage roll hole.");
    }
    const damageHole = requireHole(
      battleResolutionHolesForTest(needsDamage),
      "rolledDice",
    );
    const damageFill = rolledDiceFill(damageHole, [5, 5]);
    const needsRepeatSave = resolveBattleSubject({
      state,
      subject: breathWeaponSubject(state),
      fills: [saveFill, damageFill],
    });
    if (needsRepeatSave.tag !== "needsHoles") {
      throw new Error("Expected unit-feature damage repeat-save hole.");
    }
    const repeatSaveHole = requireHole(
      battleResolutionHolesForTest(needsRepeatSave),
      "savingThrowOutcome",
    );
    expect(repeatSaveHole).toMatchObject({
      saveGatedConditionRepeatSave: {
        targetId: spellTargetId,
      },
    });

    const failedRepeatSave = resolveBattleSubject({
      state,
      subject: breathWeaponSubject(state),
      fills: [
        saveFill,
        damageFill,
        {
          kind: "savingThrowOutcome",
          holeId: repeatSaveHole.holeId,
          value: {
            outcomes: [
              {
                targetId: spellTargetId,
                succeeded: false,
                withoutRoll: true as const,
              },
            ],
          },
        },
      ],
    });
    if (failedRepeatSave.tag !== "resolved") {
      throw new Error("Expected failed damage repeat save to resolve.");
    }
    expect(
      failedRepeatSave.state.combatants
        .get(spellTargetId)
        ?.activeEffects.some(isSaveGatedConditionWithRepeatEffect),
    ).toBe(true);

    const successfulRepeatSave = resolveBattleSubject({
      state,
      subject: breathWeaponSubject(state),
      fills: [
        saveFill,
        damageFill,
        {
          kind: "savingThrowOutcome",
          holeId: repeatSaveHole.holeId,
          value: {
            outcomes: [
              {
                targetId: spellTargetId,
                succeeded: true,
                withoutRoll: true as const,
              },
            ],
          },
        },
      ],
    });
    if (successfulRepeatSave.tag !== "resolved") {
      throw new Error("Expected successful damage repeat save to resolve.");
    }
    expect(
      successfulRepeatSave.state.combatants
        .get(spellTargetId)
        ?.activeEffects.some(isSaveGatedConditionWithRepeatEffect),
    ).toBe(false);
  });

  test("resolves an empty area without damage and rejects a stale Attack action after save validation", () => {
    const session = breathWeaponBattle();
    const state = session.state;
    const act = breathWeaponAct(state);
    const savingThrowHole = requireHole(act.initialHoles, "savingThrowOutcome");
    const savingThrowFill = breathWeaponSavingThrowFill(
      savingThrowHole,
      [],
      [],
    );
    expect(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [savingThrowFill],
      }),
    ).toMatchObject({ tag: "resolved" });

    const staleState = {
      ...state,
      currentTurnResources: {
        ...state.currentTurnResources,
        actionResources: [],
      },
    };
    expect(
      resolveBattleSubject({
        state: staleState,
        subject: act.subject,
        fills: [savingThrowFill],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
      message: "Area damage replacement Attack action is no longer available.",
    });
  });

  test("requests an enemy relationship fact while Rage is active", () => {
    const session = breathWeaponBattle({ includeRage: true });
    const rageProcedureRef = requireCharacterUnitProcedureRefForTest(
      session,
      spellCasterId,
      "barbarian_rage",
    );
    const raging = resolveBattleSubject({
      state: session.state,
      subject: {
        tag: "unitFeature",
        actorId: spellCasterId,
        procedureRef: rageProcedureRef,
      },
      fills: [],
    });
    if (raging.tag !== "resolved") {
      throw new Error("Expected Rage to resolve before Breath Weapon.");
    }
    const act = breathWeaponAct(raging.state);
    const save = requireHole(act.initialHoles, "savingThrowOutcome");
    if (!("relationshipFactRequest" in save)) {
      throw new Error("Expected Breath Weapon relationship fact request.");
    }
    expect(save.relationshipFactRequest).toEqual({
      kind: "savingThrowTargetIsEnemy",
      actorId: spellCasterId,
    });
    const rageUsesBeforeBreath = unitFeatureUsesRemaining(
      raging.state,
      spellCasterId,
      rageProcedureRef,
    );
    const pendingDamage = resolveBreathWeaponSave(raging.state, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
        {
          targetId: secondTargetId,
          succeeded: true,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId, secondTargetId],
    });
    expect(pendingDamage).toMatchObject({ tag: "needsHoles" });
    if (pendingDamage.tag !== "needsHoles") {
      throw new Error("Expected Breath Weapon to request a damage roll.");
    }
    const resolved = resolveBattleSubject({
      state: raging.state,
      subject: breathWeaponSubject(raging.state),
      fills: [
        breathWeaponSavingThrowFill(
          requireHole(
            breathWeaponAct(raging.state).initialHoles,
            "savingThrowOutcome",
          ),
          [
            {
              targetId: spellTargetId,
              succeeded: false,
              withoutRoll: true as const,
            },
            {
              targetId: secondTargetId,
              succeeded: true,
              withoutRoll: true as const,
            },
          ],
          [spellTargetId, secondTargetId],
        ),
        rolledDiceFill(
          requireHole(
            battleResolutionHolesForTest(pendingDamage),
            "rolledDice",
          ),
          [6, 4],
        ),
      ],
    });
    expect(resolved).toMatchObject({ tag: "resolved" });
    const resolvedStateValue = resolvedState(resolved);
    expect(currentHp(resolvedStateValue, spellTargetId)).toBe(10);
    expect(currentHp(resolvedStateValue, secondTargetId)).toBe(15);
    expect(breathWeaponUsesRemaining(resolvedStateValue)).toBe(2);
    expect(
      unitFeatureUsesRemaining(
        resolvedStateValue,
        spellCasterId,
        rageProcedureRef,
      ),
    ).toBe(rageUsesBeforeBreath);
  });

  test("resolves both save outcomes, applies ancestry damage, and spends one use", () => {
    const session = breathWeaponBattle();
    const state = session.state;
    const discovered = discoverBattleActs(session).find(
      (candidate) =>
        candidate.subject.tag === "unitFeature" &&
        candidate.subject.actorId === spellCasterId,
    );
    expect(discovered?.routeEvents).toEqual([
      {
        kind: "discoverBattleActs",
        subject: "attackActionAreaSaveDamageReplacement",
        holes: ["savingThrowOutcome"],
        owner: "battleFeatureResource",
      },
    ]);
    const pendingDamage = resolveBreathWeaponSave(state, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
        {
          targetId: secondTargetId,
          succeeded: true,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId, secondTargetId],
    });

    expect(pendingDamage).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          expect.objectContaining({
            kind: "rolledDice",
            label: "Area damage replacement (2d10)",
          }),
        ],
      },
    });
    if (pendingDamage.tag !== "needsHoles") {
      throw new Error("Expected Breath Weapon to request a damage roll.");
    }
    expect(pendingDamage.routeEvents).toEqual([
      {
        kind: "resolveBattleSubject",
        subject: "attackActionAreaSaveDamageReplacement",
        fill: "savingThrowOutcome",
        holes: ["rolledDice"],
        owner: "battleAreaShape",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "attackActionAreaSaveDamageReplacement",
        holes: ["rolledDice"],
        owner: "battleSavingThrowOutcome",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "attackActionAreaSaveDamageReplacement",
        holes: ["rolledDice"],
        owner: "battleDamageType",
      },
    ]);

    const result = resolveBattleSubject({
      state,
      subject: breathWeaponSubject(state),
      fills: [
        breathWeaponSavingThrowFill(
          requireHole(
            breathWeaponAct(state).initialHoles,
            "savingThrowOutcome",
          ),
          [
            {
              targetId: spellTargetId,
              succeeded: false,
              withoutRoll: true as const,
            },
            {
              targetId: secondTargetId,
              succeeded: true,
              withoutRoll: true as const,
            },
          ],
          [spellTargetId, secondTargetId],
        ),
        rolledDiceFill(
          requireHole(
            battleResolutionHolesForTest(pendingDamage),
            "rolledDice",
          ),
          [6, 4],
        ),
      ],
    });
    expect(result.routeEvents).toEqual([
      {
        kind: "resolveBattleSubject",
        subject: "attackActionAreaSaveDamageReplacement",
        fill: "rolledDice",
        holes: [],
        owner: "battleDamageRoll",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "attackActionAreaSaveDamageReplacement",
        holes: [],
        owner: "battleHitPoint",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "attackActionAreaSaveDamageReplacement",
        holes: [],
        owner: "battleFeatureResource",
      },
      {
        kind: "resolveBattleSubjectWithoutFill",
        subject: "attackActionAreaSaveDamageReplacement",
        holes: [],
        owner: "battleAttackActionProcedure",
      },
    ]);
    const resolved = resolvedState(result);

    expect(currentHp(resolved, spellTargetId)).toBe(10);
    expect(currentHp(resolved, secondTargetId)).toBe(15);
    expect(breathWeaponUsesRemaining(resolved)).toBe(2);
    expect(resolved.currentTurnResources.actionResources).toHaveLength(0);
  });

  test("uses the base ancestry damage dice before the first scaling tier", () => {
    const state = breathWeaponBattle({ fighterLevel: 1 }).state;
    const pendingDamage = resolveBreathWeaponSave(state, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId],
    });

    expect(pendingDamage).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          expect.objectContaining({
            kind: "rolledDice",
            label: "Area damage replacement (1d10)",
          }),
        ],
      },
    });
  });

  test("opens the remaining Extra Attack slot after replacing the first attack", () => {
    const state = breathWeaponBattle({ extraAttack: true }).state;
    const pendingDamage = resolveBreathWeaponSave(state, {
      outcomes: [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      areaTargetIds: [spellTargetId],
    });
    if (pendingDamage.tag !== "needsHoles") {
      throw new Error("Expected Breath Weapon to request a damage roll.");
    }

    const result = resolveBattleSubject({
      state,
      subject: breathWeaponSubject(state),
      fills: [
        breathWeaponSavingThrowFill(
          requireHole(
            breathWeaponAct(state).initialHoles,
            "savingThrowOutcome",
          ),
          [
            {
              targetId: spellTargetId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ],
          [spellTargetId],
        ),
        rolledDiceFill(
          requireHole(
            battleResolutionHolesForTest(pendingDamage),
            "rolledDice",
          ),
          [5, 5],
        ),
      ],
    });
    expect(result.routeEvents).toContainEqual({
      kind: "discoverBattleActs",
      subject: "weaponAttack",
      holes: ["targetChoice"],
      owner: "battleAttackActionProcedure",
    });
    const resolved = resolvedState(result);

    expect(resolved.currentTurnResources.actionResources).toEqual([
      expect.objectContaining({
        kind: "action",
        source: "classFeatureExtraAttack",
        restriction: {
          kind: "exclude",
          actions: expect.arrayContaining(["magic"]),
        },
      }),
    ]);
  });

  test("routes invalid fills and rejects exhausted resources and unowned procedures", () => {
    const state = breathWeaponBattle().state;
    const act = breathWeaponAct(state);
    const savingThrowHole = requireHole(act.initialHoles, "savingThrowOutcome");
    const savingThrowFill = breathWeaponSavingThrowFill(
      savingThrowHole,
      [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      [spellTargetId],
    );
    const pendingDamage = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [savingThrowFill],
    });
    if (pendingDamage.tag !== "needsHoles") {
      throw new Error("Expected Breath Weapon to request a damage roll.");
    }
    const damageHole = requireHole(
      battleResolutionHolesForTest(pendingDamage),
      "rolledDice",
    );

    expect(
      resolveBattleSubject({
        state,
        subject: act.subject,
        fills: [
          {
            ...savingThrowFill,
            value: {
              outcomes: savingThrowFill.value.outcomes,
              area: {
                kind: "pointOriginSphereSaveDamageArea",
                originAnchor: { kind: "combatant", combatantId: spellCasterId },
                affectedTargetIds: [spellTargetId],
                objectIgnitionFacts: [],
              },
            },
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Area damage replacement must originate from the acting creature.",
    });

    const invalidSavingThrowFill = breathWeaponSavingThrowFill(
      savingThrowHole,
      [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ],
      [],
    );
    const invalidSavingThrow = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [invalidSavingThrowFill],
    });
    expect(invalidSavingThrow).toMatchObject({ tag: "invalid" });
    expect(invalidSavingThrow.routeEvents).toEqual([
      expect.objectContaining({
        fill: "savingThrowOutcome",
        owner: "battleAreaShape",
      }),
    ]);

    const invalidDamageFill = rolledDiceFill(damageHole, [1]);
    const invalidDamage = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [savingThrowFill, invalidDamageFill],
    });
    expect(invalidDamage).toMatchObject({ tag: "invalid" });
    expect(invalidDamage.routeEvents).toEqual([
      expect.objectContaining({
        fill: "rolledDice",
        owner: "battleDamageRoll",
      }),
    ]);

    const unexpectedFill = {
      kind: "unitFeatureDecision",
      holeId: savingThrowHole.holeId,
      value: "decline",
    } as const satisfies BattleFill;
    const unexpected = resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [unexpectedFill],
    });
    expect(unexpected).toMatchObject({ tag: "invalid" });
    expect(unexpected.routeEvents).toBeUndefined();

    const spentState = breathWeaponBattle({ usesRemaining: 0 }).state;
    const stale = resolveBattleSubject({
      state: spentState,
      subject: act.subject,
      fills: [],
    });
    expect(stale).toMatchObject({ tag: "invalid", reason: "staleSubject" });
    expect(stale.routeEvents).toEqual([
      expect.objectContaining({
        owner: "battleFeatureResource",
      }),
    ]);

    const unownedProcedure = resolveBattleSubject({
      state,
      subject: { ...act.subject, actorId: spellTargetId },
      fills: [],
    });
    expect(unownedProcedure).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
    });
    expect(unownedProcedure.routeEvents).toBeUndefined();
  });
});

function breathWeaponBattle(
  input: {
    readonly extraAttack?: boolean;
    readonly fighterLevel?: number;
    readonly includeRage?: boolean;
    readonly includeDamageRepeatSave?: boolean;
    readonly includeStatBlockTarget?: boolean;
    readonly statBlockTarget?: StatBlockRecord;
    readonly usesRemaining?: number;
  } = {},
): BattleRuntimeSession {
  const fighterLevel = classLevel(input.fighterLevel ?? 5);
  const martialClassLevels: CharacterBattleClassLevelInits =
    input.includeRage === true
      ? [
          { className: "fighter" as const, level: fighterLevel },
          { className: "barbarian" as const, level: classLevel(1) },
        ]
      : [{ className: "fighter" as const, level: fighterLevel }];
  const classLevels: CharacterBattleClassLevelInits = [
    ...martialClassLevels,
    ...(input.includeDamageRepeatSave === true
      ? [{ className: "wizard" as const, level: classLevel(1) }]
      : []),
  ];
  const result = startBattle({
    battleId: battleId("dragonborn-breath-weapon-runtime"),
    combatants: [
      characterCreature({
        combatantId: spellCasterId,
        displayName: "Dragonborn Fighter",
        initiative: 20,
        classLevels,
        characterUnitRefs: [
          breathWeaponUnitRef(),
          ...(input.extraAttack === true ? [extraAttackBattleUnitRef()] : []),
          ...(input.includeRage === true
            ? [supportedBattleUnitRef(rageUnit)]
            : []),
        ],
        resources: [
          {
            unit: breathWeaponUnit,
            ...(input.usesRemaining === undefined
              ? {}
              : { usesRemaining: input.usesRemaining }),
          },
          ...(input.includeRage === true ? [rageResource()] : []),
        ],
        ...(input.includeDamageRepeatSave === true
          ? {
              spellcasting: wizardSpellcasting({
                preparedSpells: [
                  spellRecord(saveGatedConditionWithRepeatUnitId),
                ],
                spellSlots: [{ spellLevel: 1, count: 1 }],
              }),
            }
          : {}),
      }),
      characterCreature({
        combatantId: spellTargetId,
        displayName: "Failed Save Target",
        initiative: 10,
        currentHp: 20,
        maxHp: 20,
      }),
      characterCreature({
        combatantId: secondTargetId,
        displayName: "Successful Save Target",
        initiative: 9,
        currentHp: 20,
        maxHp: 20,
      }),
      ...(input.includeStatBlockTarget === true
        ? [statBlockCreatureInit({ initiative: 8 })]
        : []),
      ...(input.statBlockTarget === undefined
        ? []
        : [
            statBlockCreatureInit({
              statBlock: input.statBlockTarget,
              initiative: 8,
            }),
          ]),
    ],
  });
  if (Result.isFailure(result)) {
    throw new Error(battleInitializationIssueMessage(result.failure));
  }
  return result.success;
}

function breathWeaponAct(state: BattleState) {
  const act = discoverBattleActCandidates(state).find(
    (candidate) =>
      candidate.subject.tag === "unitFeature" &&
      candidate.subject.actorId === spellCasterId,
  );
  if (act === undefined) {
    throw new Error("Expected Breath Weapon act.");
  }
  return act;
}

function breathWeaponSubject(state: BattleState) {
  return breathWeaponAct(state).subject;
}

function resolveBreathWeaponSave(
  state: BattleState,
  input: {
    readonly outcomes: readonly {
      readonly targetId: CombatantId;
      readonly succeeded: boolean;
      readonly withoutRoll: true;
    }[];
    readonly areaTargetIds: readonly CombatantId[];
  },
): BattleResolutionResult {
  return resolveBattleSubject({
    state,
    subject: breathWeaponSubject(state),
    fills: [
      breathWeaponSavingThrowFill(
        requireHole(breathWeaponAct(state).initialHoles, "savingThrowOutcome"),
        input.outcomes,
        input.areaTargetIds,
      ),
    ],
  });
}

function breathWeaponSavingThrowFill(
  hole: Extract<BattleHole, { readonly kind: "savingThrowOutcome" }>,
  outcomes: readonly {
    readonly targetId: CombatantId;
    readonly succeeded: boolean;
    readonly withoutRoll: true;
  }[],
  areaTargetIds: readonly CombatantId[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  if (
    !("areaInput" in hole) ||
    hole.areaInput === undefined ||
    !("shapeChoices" in hole.areaInput)
  )
    throw new Error("Expected advertised Cone/Line area request.");
  expect(hole.areaInput.shapeChoices).toEqual([
    { kind: "cone", lengthFeet: 15 },
    { kind: "line", lengthFeet: 30, widthFeet: 5 },
  ]);
  const relationshipFactRequest =
    "relationshipFactRequest" in hole
      ? hole.relationshipFactRequest
      : undefined;
  const [firstOutcome, ...restOutcomes] = outcomes;
  return {
    kind: "savingThrowOutcome",
    holeId: hole.holeId,
    ...(relationshipFactRequest?.kind === "savingThrowTargetIsEnemy" &&
    firstOutcome !== undefined
      ? {
          relationshipFacts: [
            {
              kind: "savingThrowTargetIsEnemy" as const,
              actorId: relationshipFactRequest.actorId,
              targetId: firstOutcome.targetId,
              targetIsEnemy: true,
            },
            ...restOutcomes.map((outcome) => ({
              kind: "savingThrowTargetIsEnemy" as const,
              actorId: relationshipFactRequest.actorId,
              targetId: outcome.targetId,
              targetIsEnemy: true,
            })),
          ],
        }
      : {}),
    value: {
      area: {
        originAnchorId: hole.areaInput.originAnchorId,
        affectedTargetIds: areaTargetIds,
      },
      outcomes,
    },
  };
}

function rolledDiceFill(
  hole: Extract<BattleHole, { readonly kind: "rolledDice" }>,
  rolls: readonly [number, ...number[]],
): Extract<BattleFill, { readonly kind: "rolledDice" }> {
  return {
    kind: "rolledDice",
    holeId: hole.holeId,
    value: [{ results: rolls.map(DieRollResult) }],
  };
}

function breathWeaponUnitRef() {
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: parseSharedUnitId(speciesDragonbornBreathWeaponUnitId) },
    unit: breathWeaponUnit,
    sourceFacts: { draconicAncestryDamageType: "fire" },
  });
  const support = battleAttackActionAreaSaveDamageReplacementSupportForUnit({
    unit: breathWeaponUnit,
    draconicAncestryDamageType: "fire",
  });
  if (support === null || support === "unsupported") {
    throw new Error("Expected Breath Weapon support.");
  }
  expect(unitRef).toEqual(
    Result.succeed({ unit: breathWeaponUnit, supportProfiles: [support] }),
  );
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return unitRef.success;
}

function resolvedState(result: BattleResolutionResult): BattleState {
  if (result.tag !== "resolved") {
    throw new Error(`Expected Breath Weapon to resolve: ${result.tag}`);
  }
  return result.state;
}

function currentHp(state: BattleState, combatantId: CombatantId): number {
  const combatant = state.combatants.get(combatantId);
  if (combatant === undefined) {
    throw new Error(`Expected combatant ${combatantId}.`);
  }
  return Number(combatant.hp);
}

function breathWeaponUsesRemaining(state: BattleState): number {
  const actor = state.combatants.get(spellCasterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Dragonborn actor.");
  }
  const binding = actor.origin.execution.procedureBindings.find(
    (candidate) =>
      candidate.procedure.kind === "unitFeature" &&
      candidate.procedure.source.kind === "resourcePool" &&
      candidate.procedure.execution.kind ===
        "attackActionAreaSaveDamageReplacement",
  );
  if (
    binding === undefined ||
    binding.procedure.kind !== "unitFeature" ||
    binding.procedure.source.kind !== "resourcePool"
  ) {
    throw new Error("Expected Breath Weapon mechanical procedure.");
  }
  const resourcePoolRef = binding.procedure.source.resourcePoolRef;
  const resource = actor.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === resourcePoolRef,
  );
  if (resource === undefined || !("usesRemaining" in resource)) {
    throw new Error("Expected Breath Weapon use-count resource.");
  }
  return Number(resource.usesRemaining);
}

function unitFeatureUsesRemaining(
  state: BattleState,
  actorId: CombatantId,
  procedureRef: BattleProcedureExecutionRef,
): number {
  const actor = state.combatants.get(actorId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected a character actor.");
  }
  const binding = actor.origin.execution.procedureBindings.find(
    (candidate) => candidate.procedureRef === procedureRef,
  );
  if (binding === undefined) {
    throw new Error("Expected the selected Unit feature procedure.");
  }
  const procedure = binding.procedure;
  if (
    procedure.kind !== "unitFeature" ||
    procedure.source.kind !== "resourcePool"
  ) {
    throw new Error("Expected the selected Unit feature resource.");
  }
  const resourcePoolRef = procedure.source.resourcePoolRef;
  const resource = actor.origin.resources.find(
    (candidate) => candidate.resourcePoolRef === resourcePoolRef,
  );
  if (resource === undefined || !("usesRemaining" in resource)) {
    throw new Error("Expected an ongoing feature use-count resource.");
  }
  return Number(resource.usesRemaining);
}
