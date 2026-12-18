import { effectiveWalkSpeed } from "./battle-reducer/movement-speed.ts";
import {
  applyCondition,
  hasCondition,
} from "@dnd/shared-algebras/conditions-algebra";
import { describe, expect, test } from "vitest";

import { battleCreatureWithActiveEffects } from "./active-effect/condition-ledger.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";

import type {
  BattleActiveEffect,
  BattleCreatureState,
  BattleState,
} from "./battle-state-execution.ts";
import {
  allocateBattleEffectOccurrenceForCreature,
  type BattleActiveEffectOccurrenceTemplate,
} from "./effect-execution-ref.ts";
import {
  battleEffectExecutionRefForTest,
  battleId,
  characterSeed,
  endTurn,
  battleProcedureExecutionRefForTest,
  combatantId,
  elapsedTimeTicks,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  KNOCKED_OUT_UNCONSCIOUS,
  rageResource,
  requireCharacterUnitProcedureRefForTest,
  requireResolved,
  startBattleSessionRight,
  supportedBattleUnitRef,
  unitLibrary,
} from "./battle-runtime.test-support.ts";
import { difficultyClass } from "./unit-profile-admission.test-support.ts";
import { resolveBattleSubject } from "./index.ts";
import {
  applyProtectionRelevantEffectSaveOutcome,
  battleCreatureAfterConditionRemoval,
  combatantsAfterConcentrationSpellEffectsEndedIfNoEffects,
  concentrationSpellEffectSourcesDirectlyApplyingCondition,
  conditionShakeTargetChoices,
  conditionApplicationPreventedByConditionImmunity,
  protectionRelevantEffectsForTarget,
  removeShakeEndedConditionEffectsFromTarget,
  removeConditionEffectFromTarget,
  removeConditionEffect,
  spellConcentrationEffectSourceFromEffect,
  validateProtectionRelevantEffectSavingThrowOutcome,
} from "./battle-reducer/spell-condition-effects-helpers.ts";
import {
  battleCreatureStateWithKnockOutPreservedConditions,
  knockedOutConditionState,
  knockedOutOneHp,
} from "./battle-reducer/creature-hit-point-state.ts";

function allocateActiveEffectForTest<
  Owner extends BattleCreatureState,
  Effect extends BattleActiveEffectOccurrenceTemplate,
>(owner: Owner, effect: Effect) {
  const allocation = allocateBattleEffectOccurrenceForCreature({
    owner,
    effect,
  });
  return {
    owner: {
      ...allocation.owner,
      activeEffects: [...allocation.owner.activeEffects, allocation.effect],
    },
    effect: allocation.effect,
  };
}

describe("Mindless Rage condition immunity", () => {
  test.each([
    { conditions: ["charmed"], hasSibling: false },
    { conditions: ["charmed", "poisoned"], hasSibling: true },
  ] as const)(
    "Rage ends Charmed and keeps Concentration when another condition survives ($hasSibling)",
    ({ conditions, hasSibling }) => {
      const session = startBattleSessionRight({
        battleId: battleId("mindless-rage-condition-ownership"),
        combatants: [
          characterSeed({
            initiative: 20,
            classLevels: [{ className: "barbarian", level: 6 }],
            conditions: ["frightened"],
            resources: [rageResource()],
            characterUnitRefs: [
              supportedBattleUnitRef(
                unitLibrary.requireUnit("barbarian_mindless_rage"),
              ),
            ],
          }),
          characterSeed({
            combatantId: goblinId,
            initiative: 10,
            classLevels: [{ className: "wizard", level: 1 }],
          }),
        ],
      });
      const actor = session.state.combatants.get(fighterId);
      const caster = session.state.combatants.get(goblinId);
      if (actor === undefined || caster === undefined)
        throw new Error("Expected the Berserker and the spell caster.");
      const sourceProcedureRef = battleProcedureExecutionRefForTest(
        "synthetic-mindless-rage-spell-source",
      );
      const concentration = {
        sourceProcedureRef,
        effectKind: "spellEffect",
      } as const;
      const contribution = allocateActiveEffectForTest(actor, {
        kind: "condition",
        sourceProcedureRef,
        sourceCombatantId: goblinId,
        conditions,
        speed: null,
        end: { kind: "expiry" },
        expiresAt: {
          kind: "concentration",
          combatantId: goblinId,
          durationTicks: elapsedTimeTicks(10),
        },
        turnRestriction: null,
        turnStartDamage: null,
      });
      const afflicted = {
        ...session.state,
        combatants: new Map(session.state.combatants)
          .set(fighterId, contribution.owner)
          .set(goblinId, { ...caster, concentration }),
      };
      expect(
        hasCondition(
          combatantConditions(BATTLE_WITHOUT_AURAS, contribution.owner),
          "charmed",
        ),
      ).toBe(true);
      expect(
        conditionApplicationPreventedByConditionImmunity(
          afflicted,
          contribution.owner,
          "charmed",
        ),
      ).toBe(false);

      const procedureRef = requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        "barbarian_rage",
      );
      const { state: raging } = requireResolved(
        resolveBattleSubject({
          state: afflicted,
          subject: { tag: "unitFeature", actorId: fighterId, procedureRef },
          fills: [],
        }),
      );
      const ragingActor = raging.combatants.get(fighterId);
      if (ragingActor === undefined)
        throw new Error("Expected the raging Berserker.");
      expect(
        ragingActor.activeOngoingFeatureOccurrences.has(procedureRef),
      ).toBe(true);
      expect(ragingActor.activeEffects).toEqual(
        hasSibling
          ? [{ ...contribution.effect, conditions: ["poisoned"], speed: null }]
          : [],
      );
      expect(raging.combatants.get(goblinId)?.concentration).toEqual(
        hasSibling ? concentration : null,
      );
      expect(
        hasCondition(
          combatantConditions(BATTLE_WITHOUT_AURAS, ragingActor),
          "poisoned",
        ),
      ).toBe(hasSibling);
      expect(
        hasCondition(
          combatantConditions(BATTLE_WITHOUT_AURAS, ragingActor),
          "charmed",
        ),
      ).toBe(false);
      expect(
        hasCondition(
          combatantConditions(BATTLE_WITHOUT_AURAS, ragingActor),
          "frightened",
        ),
      ).toBe(false);
      expect(
        conditionApplicationPreventedByConditionImmunity(
          raging,
          ragingActor,
          "charmed",
        ),
      ).toBe(true);
      expect(
        conditionApplicationPreventedByConditionImmunity(
          raging,
          ragingActor,
          "frightened",
        ),
      ).toBe(true);
      expect(
        conditionApplicationPreventedByConditionImmunity(
          raging,
          ragingActor,
          "poisoned",
        ),
      ).toBe(false);

      const casterTurn = requireResolved(
        endTurn({ state: raging, actorId: fighterId }),
      ).state;
      const nextRageTurn = requireResolved(
        endTurn({ state: casterTurn, actorId: goblinId }),
      ).state;
      const afterRage = requireResolved(
        endTurn({ state: nextRageTurn, actorId: fighterId }),
      ).state;
      const expired = afterRage.combatants.get(fighterId);
      if (expired === undefined)
        throw new Error("Expected the Berserker after Rage.");
      expect(expired.activeOngoingFeatureOccurrences.has(procedureRef)).toBe(
        false,
      );
      expect(
        conditionApplicationPreventedByConditionImmunity(
          afterRage,
          expired,
          "charmed",
        ),
      ).toBe(false);
      expect(
        hasCondition(
          combatantConditions(BATTLE_WITHOUT_AURAS, expired),
          "charmed",
        ),
      ).toBe(false);
      expect(
        hasCondition(
          combatantConditions(BATTLE_WITHOUT_AURAS, expired),
          "frightened",
        ),
      ).toBe(false);
    },
  );
});

describe("spell condition effect source ownership", () => {
  test("an Unconscious unit-feature effect gives Prone, which outlasts it", () => {
    const target = fighterVsGoblinBattle().combatants.get(goblinId);
    if (target === undefined || target.positiveHpUnconscious !== null) {
      throw new Error("Expected the conscious synthetic target.");
    }
    const unconsciousEffect = {
      kind: "condition",
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "synthetic-unconscious-unit-feature",
      ),
      sourceCombatantId: fighterId,
      conditions: ["unconscious"],
      end: { kind: "expiry" as const },
      turnRestriction: null,
      speed: null,
      expiresAt: { kind: "startOfTurn", combatantId: goblinId },
      turnStartDamage: null,
    } as const;
    const allocation = allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: unconsciousEffect,
    });
    const withEffect = battleCreatureWithActiveEffects(allocation.owner, [
      ...allocation.owner.activeEffects,
      allocation.effect,
    ]);

    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, withEffect),
        "unconscious",
      ),
    ).toBe(true);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, withEffect),
        "prone",
      ),
    ).toBe(true);
    const afterUnconsciousEnds = battleCreatureWithActiveEffects(
      withEffect,
      target.activeEffects,
    );
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, afterUnconsciousEnds),
        "unconscious",
      ),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, afterUnconsciousEnds),
        "prone",
      ),
    ).toBe(true);
  });

  test("an Unconscious effect the creature is immune to leaves no Prone", () => {
    const target = fighterVsGoblinBattle().combatants.get(goblinId);
    if (target === undefined || target.positiveHpUnconscious !== null) {
      throw new Error("Expected the conscious synthetic target.");
    }
    const immune = allocateActiveEffectForTest(target, {
      kind: "conditionImmunity",
      condition: "unconscious",
      expiresAt: { kind: "untilDispelled" },
      sourceCombatantId: goblinId,
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "synthetic-unconscious-immunity",
      ),
    } as const).owner;
    const allocation = allocateBattleEffectOccurrenceForCreature({
      owner: immune,
      effect: {
        kind: "condition",
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "synthetic-unconscious-unit-feature",
        ),
        sourceCombatantId: fighterId,
        conditions: ["unconscious"],
        end: { kind: "expiry" as const },
        turnRestriction: null,
        speed: null,
        expiresAt: { kind: "startOfTurn", combatantId: goblinId },
        turnStartDamage: null,
      } as const,
    });
    const withEffect = battleCreatureWithActiveEffects(allocation.owner, [
      ...allocation.owner.activeEffects,
      allocation.effect,
    ]);

    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, withEffect),
        "unconscious",
      ),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, withEffect),
        "prone",
      ),
    ).toBe(false);
    expect(withEffect.standaloneConditions.prone).toBe(false);
  });

  test("Prone immunity suppresses Prone derived from Unconscious", () => {
    const target = fighterVsGoblinBattle().combatants.get(goblinId);
    if (target === undefined || target.positiveHpUnconscious !== null) {
      throw new Error("Expected the conscious synthetic target.");
    }
    const immune = allocateActiveEffectForTest(target, {
      kind: "conditionImmunity",
      condition: "prone",
      expiresAt: { kind: "untilDispelled" },
      sourceCombatantId: goblinId,
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "synthetic-unconscious-immunity",
      ),
    } as const).owner;
    const allocation = allocateBattleEffectOccurrenceForCreature({
      owner: immune,
      effect: {
        kind: "condition",
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "synthetic-unconscious-unit-feature",
        ),
        sourceCombatantId: fighterId,
        conditions: ["unconscious"],
        end: { kind: "expiry" as const },
        turnRestriction: null,
        speed: null,
        expiresAt: { kind: "startOfTurn", combatantId: goblinId },
        turnStartDamage: null,
      } as const,
    });
    const withEffect = battleCreatureWithActiveEffects(allocation.owner, [
      ...allocation.owner.activeEffects,
      allocation.effect,
    ]);

    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, withEffect),
        "unconscious",
      ),
    ).toBe(true);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, withEffect),
        "prone",
      ),
    ).toBe(false);
    expect(withEffect.standaloneConditions.prone).toBe(false);
  });

  test("Immunity suppresses a standalone condition while it lasts (A83)", () => {
    const target = fighterVsGoblinBattle().combatants.get(goblinId);
    if (target === undefined || target.positiveHpUnconscious !== null) {
      throw new Error("Expected the conscious synthetic target.");
    }
    const prone = {
      ...target,
      standaloneConditions: applyCondition(
        target.standaloneConditions,
        "prone",
      ),
    };
    const immune = allocateActiveEffectForTest(prone, {
      kind: "conditionImmunity",
      condition: "prone",
      expiresAt: { kind: "untilDispelled" },
      sourceCombatantId: goblinId,
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "synthetic-prone-immunity",
      ),
    } as const).owner;

    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, immune), "prone"),
    ).toBe(false);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, {
          ...immune,
          activeEffects: prone.activeEffects,
        }),
        "prone",
      ),
    ).toBe(true);
  });

  test("condition cleanup preserves knocked-out state and deduplicates concentration sources", () => {
    const state = fighterVsGoblinBattle();
    const target = state.combatants.get(goblinId);
    if (target === undefined) {
      throw new Error("Expected the synthetic target.");
    }
    const sourceProcedureRef = battleProcedureExecutionRefForTest(
      "synthetic-condition-source",
    );
    const spellConditionEffect = {
      kind: "condition",
      effectRef: battleEffectExecutionRefForTest("synthetic-condition-effect"),
      sourceProcedureRef,
      sourceCombatantId: fighterId,
      conditions: ["unconscious"],
      end: { kind: "expiry" as const },
      turnStartDamage: null,
      expiresAt: {
        kind: "concentration" as const,
        combatantId: fighterId,
        durationTicks: elapsedTimeTicks(1),
      },
      turnRestriction: null,
      speed: null,
    } as const;
    const sharedSenseEffect = {
      kind: "spawnedCompanionSharedSenses",
      effectRef: battleEffectExecutionRefForTest(
        "synthetic-shared-senses-effect",
      ),
      source: {
        kind: "companionSharedSenses" as const,
        ownerId: fighterId,
        companionId: goblinId,
      },
      sourceCombatantId: fighterId,
      familiarId: goblinId,
      canSeeThroughFamiliar: true as const,
      canHearThroughFamiliar: true as const,
      familiarSenses: [],
      expiresAt: { kind: "startOfTurn" as const, combatantId: fighterId },
    } as const satisfies BattleActiveEffect;
    expect(
      spellConcentrationEffectSourceFromEffect(spellConditionEffect),
    ).toEqual({
      sourceCombatantId: fighterId,
      sourceProcedureRef,
    });
    expect(spellConcentrationEffectSourceFromEffect(sharedSenseEffect)).toBe(
      null,
    );

    const duplicateSourceTarget = {
      ...target,
      activeEffects: [spellConditionEffect, spellConditionEffect],
    };
    expect(
      concentrationSpellEffectSourcesDirectlyApplyingCondition(
        duplicateSourceTarget,
        "unconscious",
      ),
    ).toEqual([{ sourceCombatantId: fighterId, sourceProcedureRef }]);

    const knockedOutTarget = {
      ...duplicateSourceTarget,
      hp: knockedOutOneHp(),
      positiveHpUnconscious: KNOCKED_OUT_UNCONSCIOUS,
      standaloneConditions: knockedOutConditionState(
        target.standaloneConditions,
      ),
    };
    const removed = battleCreatureAfterConditionRemoval(
      knockedOutTarget,
      "unconscious",
    );
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, removed),
        "unconscious",
      ),
    ).toBe(true);
    expect(removed.activeEffects).toEqual([]);

    const withSpellEffectState: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(target.combatantId, {
        ...target,
        activeEffects: [spellConditionEffect],
      }),
    };
    expect(
      removeConditionEffect(
        withSpellEffectState,
        target.combatantId,
        spellConditionEffect,
      ).combatants.get(target.combatantId)?.activeEffects,
    ).toEqual([]);
    expect(
      combatantsAfterConcentrationSpellEffectsEndedIfNoEffects(
        withSpellEffectState.combatants,
        { sourceCombatantId: fighterId, sourceProcedureRef },
      ),
    ).toBe(withSpellEffectState.combatants);

    expect(
      removeShakeEndedConditionEffectsFromTarget(
        state,
        combatantId("missing"),
        "damage",
      ),
    ).toBe(state);
    expect(
      hasCondition(
        combatantConditions(
          BATTLE_WITHOUT_AURAS,
          battleCreatureStateWithKnockOutPreservedConditions(
            knockedOutTarget,
            target.standaloneConditions,
          ),
        ),
        "unconscious",
      ),
    ).toBe(true);
  });

  test("covers protection-save and sleep/control cleanup edges", () => {
    const state = fighterVsGoblinBattle();
    const target = state.combatants.get(goblinId);
    if (target === undefined || target.positiveHpUnconscious !== null) {
      throw new Error("Expected the conscious synthetic target.");
    }
    const charmedSourceEffect = {
      kind: "condition",
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "synthetic-charmed-procedure",
      ),
      sourceCombatantId: fighterId,
      conditions: ["charmed"],
      end: { kind: "expiry" as const },
      turnStartDamage: null,
      expiresAt: {
        kind: "duration" as const,
        durationTicks: elapsedTimeTicks(1),
      },
      turnRestriction: null,
      speed: null,
    } as const;
    const immunityEffect = {
      kind: "conditionImmunity",
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "synthetic-condition-immunity",
      ),
      sourceCombatantId: fighterId,
      condition: "charmed",
      expiresAt: { kind: "untilDispelled" as const },
    } as const;
    const charmedAllocation = allocateActiveEffectForTest(
      {
        ...target,
        standaloneConditions: applyCondition(
          target.standaloneConditions,
          "charmed",
        ),
      },
      charmedSourceEffect,
    );
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, charmedAllocation.owner),
        "charmed",
      ),
    ).toBe(true);
    const immuneTarget = allocateActiveEffectForTest(
      charmedAllocation.owner,
      immunityEffect,
    ).owner;
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, immuneTarget),
        "charmed",
      ),
    ).toBe(false);

    const repeatSaveEffect = {
      kind: "condition",
      effectRef: battleEffectExecutionRefForTest("synthetic-repeat-save"),
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "synthetic-repeat-save-procedure",
      ),
      sourceCombatantId: fighterId,
      conditions: ["charmed"],
      end: {
        kind: "repeatSave" as const,
        save: {
          ability: "wis" as const,
          dc: { kind: "fixed" as const, dc: difficultyClass(13) },
        },
      },
      expiresAt: {
        kind: "duration" as const,
        durationTicks: elapsedTimeTicks(1),
      },
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
    } as const satisfies BattleActiveEffect;
    const possessionEffect = {
      kind: "possession",
      effectRef: battleEffectExecutionRefForTest("synthetic-possession"),
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "synthetic-possession-procedure",
      ),
      sourceCombatantId: fighterId,
      save: {
        ability: "cha" as const,
        dc: { kind: "fixed" as const, dc: difficultyClass(14) },
      },
      expiresAt: {
        kind: "duration" as const,
        durationTicks: elapsedTimeTicks(1),
      },
    } as const satisfies BattleActiveEffect;
    expect(
      applyProtectionRelevantEffectSaveOutcome(
        state,
        goblinId,
        repeatSaveEffect,
        false,
      ),
    ).toBe(state);
    expect(
      applyProtectionRelevantEffectSaveOutcome(
        state,
        combatantId("missing-target"),
        possessionEffect,
        true,
      ),
    ).toBe(state);
    expect(protectionRelevantEffectsForTarget(state, goblinId)).toEqual([]);
    expect(
      protectionRelevantEffectsForTarget(state, combatantId("missing-target")),
    ).toEqual([]);
    expect(
      validateProtectionRelevantEffectSavingThrowOutcome(
        {
          area: {
            originAnchorId: fighterId,
            affectedTargetIds: [goblinId],
          },
          outcomes: [],
        },
        goblinId,
      ),
    ).toContain("must not include area facts");
    expect(
      validateProtectionRelevantEffectSavingThrowOutcome(
        { outcomes: [] },
        goblinId,
      ),
    ).toContain("exactly once");
    expect(
      removeConditionEffect(state, goblinId, repeatSaveEffect).combatants.get(
        goblinId,
      )?.activeEffects,
    ).toEqual([]);
    expect(
      removeConditionEffect(
        state,
        combatantId("missing-target"),
        repeatSaveEffect,
      ),
    ).toBe(state);

    const sleepEffect = {
      kind: "condition",
      effectRef: battleEffectExecutionRefForTest("synthetic-sleep-unconscious"),
      sourceProcedureRef: battleProcedureExecutionRefForTest("synthetic-sleep"),
      sourceCombatantId: fighterId,
      conditions: ["unconscious"],
      end: { kind: "shake", shakerReach: "within5Feet", followUpSave: null },
      turnStartDamage: null,
      turnRestriction: null,
      speed: null,
      expiresAt: {
        kind: "concentration" as const,
        combatantId: fighterId,
        durationTicks: elapsedTimeTicks(10),
      },
    } as const satisfies BattleActiveEffect;
    const sleeping = battleCreatureWithActiveEffects(target, [sleepEffect]);
    const sleepingState: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(goblinId, sleeping),
    };
    expect(
      conditionShakeTargetChoices(sleepingState, fighterId, "within5Feet"),
    ).toEqual([goblinId]);
    expect(
      removeShakeEndedConditionEffectsFromTarget(
        sleepingState,
        goblinId,
        "within5Feet",
      ),
    ).toMatchObject({
      combatants: expect.any(Map),
    });
    const knockedOutSleeping = {
      ...sleeping,
      hp: knockedOutOneHp(),
      positiveHpUnconscious: KNOCKED_OUT_UNCONSCIOUS,
      standaloneConditions: knockedOutConditionState(
        sleeping.standaloneConditions,
      ),
    };
    expect(
      removeShakeEndedConditionEffectsFromTarget(
        {
          ...state,
          combatants: new Map(state.combatants).set(
            goblinId,
            knockedOutSleeping,
          ),
        },
        goblinId,
        "damage",
      ).combatants.get(goblinId)?.activeEffects,
    ).toEqual([]);

    const hypnoticEffect = {
      kind: "condition",
      sourceProcedureRef:
        battleProcedureExecutionRefForTest("synthetic-hypnotic"),
      sourceCombatantId: fighterId,
      conditions: ["charmed"],
      end: { kind: "shake", shakerReach: "physicalReach", followUpSave: null },
      turnStartDamage: null,
      turnRestriction: null,
      speed: { kind: "zeroWhileCharmed" },
      expiresAt: {
        kind: "duration" as const,
        durationTicks: elapsedTimeTicks(1),
      },
    } as const;
    const hypnotized = allocateActiveEffectForTest(
      target,
      hypnoticEffect,
    ).owner;
    const hypnotizedState: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(goblinId, hypnotized),
    };
    const hypnotizedWithImmunity = allocateActiveEffectForTest(hypnotized, {
      kind: "conditionImmunity",
      condition: "charmed",
      expiresAt: { kind: "untilDispelled" },
      sourceCombatantId: fighterId,
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "synthetic-charm-immunity",
      ),
    } as const).owner;
    const restored = battleCreatureWithActiveEffects(
      hypnotizedWithImmunity,
      hypnotized.activeEffects,
    );
    for (const [creature, affected] of [
      [hypnotized, true],
      [hypnotizedWithImmunity, false],
      [restored, true],
    ] as const) {
      const conditions = combatantConditions(BATTLE_WITHOUT_AURAS, creature);
      expect(hasCondition(conditions, "charmed")).toBe(affected);
      expect(hasCondition(conditions, "incapacitated")).toBe(affected);
      const speed = effectiveWalkSpeed(
        {
          ...state,
          combatants: new Map(state.combatants).set(goblinId, creature),
        },
        creature,
      );
      expect(Number(speed) === 0).toBe(affected);
    }

    expect(
      conditionShakeTargetChoices(hypnotizedState, fighterId, "physicalReach"),
    ).toEqual([goblinId]);
    expect(
      conditionShakeTargetChoices(hypnotizedState, fighterId, "within5Feet"),
    ).toEqual([]);
    expect(
      removeShakeEndedConditionEffectsFromTarget(
        hypnotizedState,
        goblinId,
        "within5Feet",
      ).combatants.get(goblinId)?.activeEffects,
    ).toHaveLength(1);
    for (const ending of ["physicalReach", "damage"] as const) {
      expect(
        removeShakeEndedConditionEffectsFromTarget(
          hypnotizedState,
          goblinId,
          ending,
        ).combatants.get(goblinId)?.activeEffects,
      ).toEqual([]);
    }

    const saveGatedConditionWithRepeatEffect = {
      kind: "condition",
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "synthetic-hideous-laughter",
      ),
      sourceCombatantId: fighterId,
      expiresAt: {
        kind: "concentration" as const,
        combatantId: fighterId,
        durationTicks: elapsedTimeTicks(10),
      },
      conditions: ["prone", "incapacitated"],
      end: {
        kind: "endTurnSave",
        save: {
          ability: "wis" as const,
          dc: { kind: "fixed" as const, dc: difficultyClass(13) },
        },
        heightenedSpellTargetDisadvantage: null,
        damageSave: { rollMode: "advantage" },
      },
      turnStartDamage: null,
      turnRestriction: { kind: "cannotEndProneOnItself" },
      speed: null,
    } as const;
    const laughterAllocation = allocateActiveEffectForTest(
      target,
      saveGatedConditionWithRepeatEffect,
    );
    const laughing = laughterAllocation.owner;
    const laughingState: BattleState = {
      ...state,
      combatants: new Map(state.combatants).set(goblinId, laughing),
    };
    expect(
      removeConditionEffectFromTarget(
        laughingState,
        goblinId,
        laughterAllocation.effect.effectRef,
      ).combatants.get(goblinId)?.activeEffects,
    ).toEqual([]);
    const knockedOutLaughing = {
      ...laughing,
      hp: knockedOutOneHp(),
      positiveHpUnconscious: KNOCKED_OUT_UNCONSCIOUS,
      standaloneConditions: knockedOutConditionState(
        laughing.standaloneConditions,
      ),
    };
    expect(
      removeConditionEffectFromTarget(
        {
          ...state,
          combatants: new Map(state.combatants).set(
            goblinId,
            knockedOutLaughing,
          ),
        },
        goblinId,
        laughterAllocation.effect.effectRef,
      ).combatants.get(goblinId)?.activeEffects,
    ).toEqual([]);
  });

  test("Hideous Laughter cleanup reads the exact current occurrence instead of a stale same-ref clone", () => {
    const state = fighterVsGoblinBattle();
    const target = state.combatants.get(goblinId);
    const source = state.combatants.get(fighterId);
    if (
      target === undefined ||
      target.positiveHpUnconscious !== null ||
      source === undefined
    ) {
      throw new Error("Expected the synthetic cleanup combatants.");
    }
    const allocation = allocateActiveEffectForTest(
      {
        ...target,
        standaloneConditions: applyCondition(
          target.standaloneConditions,
          "prone",
        ),
      },
      {
        kind: "condition",
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "synthetic-stale-laughter-source",
        ),
        sourceCombatantId: fighterId,
        expiresAt: {
          kind: "concentration",
          combatantId: fighterId,
          durationTicks: elapsedTimeTicks(10),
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
    );
    const staleClone = allocation.effect;
    const currentProcedureRef = battleProcedureExecutionRefForTest(
      "synthetic-current-laughter-source",
    );
    const currentEffect = {
      ...staleClone,
      sourceProcedureRef: currentProcedureRef,
    };
    const currentState: BattleState = {
      ...state,
      combatants: new Map(state.combatants)
        .set(fighterId, {
          ...source,
          concentration: {
            sourceProcedureRef: currentProcedureRef,
            effectKind: "spellEffect",
          },
        })
        .set(goblinId, {
          ...allocation.owner,
          activeEffects: [currentEffect],
        }),
    };

    const cleaned = removeConditionEffectFromTarget(
      currentState,
      goblinId,
      staleClone.effectRef,
    );
    const cleanedTarget = cleaned.combatants.get(goblinId);
    if (cleanedTarget === undefined) {
      throw new Error("Expected the cleaned synthetic target.");
    }
    expect(cleanedTarget.activeEffects).toEqual([]);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, cleanedTarget),
        "prone",
      ),
    ).toBe(true);
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, cleanedTarget),
        "incapacitated",
      ),
    ).toBe(false);
    expect(cleaned.combatants.get(fighterId)?.concentration).toBeNull();
  });
});
