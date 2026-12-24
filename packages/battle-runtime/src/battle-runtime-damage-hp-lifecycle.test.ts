import { optionalCombatantConditions } from "./condition-ledger.test-support.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { SpellCombiningKeySchema } from "./procedure-execution/spell-combining-key.ts";
import { unmodifiedDeathSavingThrowRoll } from "@dnd/shared-algebras/death-saves-algebra";
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { d20Roll, damageAmount, Hp, Round } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";

import {
  applyIsolatedHpDamageForTest,
  battleId,
  battleStateWithAllSpellSlotsExpended,
  battleProcedureExecutionRefForTest,
  cantripSpellInvocationRef,
  characterSeed,
  combatantId,
  concentrationSavingThrowFill,
  elapsedTimeTicks,
  fighterId,
  fighterVsGoblinBattle,
  goblinId,
  requireCharacterSpellProcedureRefForTest,
  requireElapsedHours,
  spellRecord,
  spellSlotInvocationRef,
  startBattleSessionRight,
  statBlockCreatureInit,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  applyBattleHitPointDamage,
  applyAttackDamageAmount,
  applyHitPointMaximumIncrease,
  applyHitPointMaximumIncreaseExpiration,
  applyHpHealing,
  applyInitialZeroHpLifecycle,
  applyStartTurnDeathSavingThrow,
  applyTemporaryHitPoints,
  breakCombatantConcentration,
  concentrationSavingThrowHole,
  damageLifecycleConcentrationSavingThrowFillCheck,
  damageAllowsKnockOut,
  deathSavingThrowHole,
  hpDamageProjection,
  removeSpellConditionEffectsFromTargetDamagedByCasterOrAlly,
  resolveBattleConcentrationDamage,
  startTurnDeathSavingThrowRequired,
} from "./battle-reducer/damage-apply.ts";
import {
  battleCreatureStateWithDamageProjection,
  battleCreatureStateWithKnockOutPreservedConditions,
} from "./battle-reducer/creature-hit-point-state.ts";
import { effectiveHitPointMaximum } from "./battle-reducer/hit-point-maximum.ts";
import { zeroHpLifecycleIsTerminal } from "./zero-hp-lifecycle.ts";
import { allocateBattleEffectOccurrenceForCreature } from "./effect-execution-ref.ts";

const aidCasterId = combatantId("damage-hp-aid-caster");

function admittedPriorCastDamageEffectSession() {
  const session = startBattleSessionRight({
    battleId: battleId("battle-damage-hp-admitted-effects"),
    combatants: [
      characterSeed({
        combatantId: fighterId,
        displayName: "Spellcaster",
        initiative: 20,
        attack: null,
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord("chill_touch")],
          preparedSpells: [
            spellRecord("charm_person"),
            spellRecord("hideous_laughter"),
          ],
          spellSlots: [{ spellLevel: 1, count: 2 }],
        }),
      }),
      characterSeed({
        combatantId: aidCasterId,
        displayName: "Aid caster",
        initiative: 15,
        attack: null,
        classLevels: [{ className: "cleric", level: 3 }],
        spellcasting: {
          ...wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("aid")],
            spellSlots: [{ spellLevel: 2, count: 2 }],
          }),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "cleric",
            abilityModifier: 3,
          },
        },
      }),
      statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
    ],
  });
  const expendedState = battleStateWithAllSpellSlotsExpended(
    battleStateWithAllSpellSlotsExpended(session.state, fighterId),
    aidCasterId,
  );
  return battleRuntimeSessionForTest({
    state: {
      ...expendedState,
      initiative: {
        ...expendedState.initiative,
        round: Round(5),
      },
    },
    context: session.context,
  });
}

describe("damage and hit point lifecycle helpers", () => {
  test("projects temporary hit points, maximum increases, and expiration edges", () => {
    const session = admittedPriorCastDamageEffectSession();
    const state = session.state;
    const target = state.combatants.get(goblinId);
    if (target === undefined || target.positiveHpUnconscious !== null) {
      throw new Error("Expected the synthetic target.");
    }
    const hpMaximumAllocation = allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: {
        kind: "hitPointMaximumIncrease",
        spellCombiningKey: SpellCombiningKeySchema.make("aid"),
        sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
          session,
          aidCasterId,
          spellSlotInvocationRef("aid", 2, "scalarBuff"),
        ),
        sourceCombatantId: aidCasterId,
        amount: 5,
        expiresAt: {
          kind: "duration",
          durationTicks: elapsedTimeTicks(Number(requireElapsedHours(8)) - 4),
        },
      },
    });
    const hpMaximumEffect = hpMaximumAllocation.effect;
    expect(Number(hpMaximumAllocation.owner.nextEffectOrdinal)).toBe(
      Number(target.nextEffectOrdinal) + 1,
    );

    expect(Number(applyTemporaryHitPoints(target, 0).tempHp)).toBe(0);
    expect(Number(applyTemporaryHitPoints(target, 4).tempHp)).toBe(4);

    const increased = applyHitPointMaximumIncrease(
      hpMaximumAllocation.owner,
      hpMaximumEffect,
    );
    expect(Number(increased.maxHp)).toBe(Number(target.maxHp));
    expect(Number(increased.hp)).toBe(Number(target.hp) + 5);

    const repeatedSameStrengthAllocation =
      allocateBattleEffectOccurrenceForCreature({
        owner: increased,
        effect: {
          kind: "hitPointMaximumIncrease",
          spellCombiningKey: SpellCombiningKeySchema.make("aid"),
          sourceProcedureRef: hpMaximumEffect.sourceProcedureRef,
          sourceCombatantId: aidCasterId,
          amount: 5,
          expiresAt: {
            kind: "duration",
            durationTicks: elapsedTimeTicks(Number(requireElapsedHours(8)) - 3),
          },
        },
      });
    expect(repeatedSameStrengthAllocation.effect.effectRef).not.toBe(
      hpMaximumEffect.effectRef,
    );
    const retainedMaximum = applyHitPointMaximumIncrease(
      repeatedSameStrengthAllocation.owner,
      repeatedSameStrengthAllocation.effect,
    );
    expect(retainedMaximum.activeEffects).toHaveLength(2);
    expect(Number(retainedMaximum.maxHp)).toBe(Number(increased.maxHp));

    const expired = applyHitPointMaximumIncreaseExpiration(
      { ...hpMaximumAllocation.owner, activeEffects: [] },
      [hpMaximumEffect],
    );
    expect(Number(expired.hp)).toBe(Math.max(0, Number(target.hp) - 5));
    expect(Number(expired.maxHp)).toBe(Number(target.maxHp));

    const zeroHpExpiration = applyHitPointMaximumIncreaseExpiration(
      { ...hpMaximumAllocation.owner, hp: Hp(1), activeEffects: [] },
      [hpMaximumEffect],
    );
    expect(Number(zeroHpExpiration.hp)).toBe(0);
    expect(zeroHpExpiration.positiveHpUnconscious).toBeNull();

    expect(applyHitPointMaximumIncreaseExpiration(target, [])).toBe(target);

    // A drain (like Harm's, floored at 1) took all but 1 of the increased
    // maximum; when the increase ends, the maximum reaches 0 and the creature
    // dies ("A creature dies if its Hit Point maximum reaches 0").
    const drainedIntoIncrease = applyHitPointMaximumIncreaseExpiration(
      {
        ...hpMaximumAllocation.owner,
        hp: Hp(1),
        hitPointMaximumReduction: Hp(Number(target.maxHp) + 5 - 1),
        activeEffects: [],
      },
      [hpMaximumEffect],
    );
    expect(Number(drainedIntoIncrease.hp)).toBe(0);
    expect(Number(effectiveHitPointMaximum(drainedIntoIncrease))).toBe(0);
    expect(zeroHpLifecycleIsTerminal(drainedIntoIncrease)).toBe(true);
  });

  test("covers damage projection, healing gates, and death-save transitions", () => {
    const session = admittedPriorCastDamageEffectSession();
    const state = session.state;
    const fighter = state.combatants.get(fighterId);
    const goblin = state.combatants.get(goblinId);
    if (
      fighter === undefined ||
      goblin === undefined ||
      fighter.positiveHpUnconscious !== null ||
      goblin.positiveHpUnconscious !== null
    ) {
      throw new Error("Expected synthetic combatants.");
    }

    expect(hpDamageProjection(goblin, 0)).toMatchObject({
      effectiveDamage: 0,
      hpDamage: 0,
      nextHp: goblin.hp,
    });
    expect(damageAllowsKnockOut(goblin, Number(goblin.hp))).toBe(true);
    expect(
      applyIsolatedHpDamageForTest(goblin, 0, { deathFailuresAtZeroHp: 1 }),
    ).toBe(goblin);

    const healed = applyHpHealing(state, { ...goblin, hp: Hp(1) }, 3);
    expect(Number(healed.hp)).toBe(4);
    expect(applyHpHealing(state, goblin, 0)).toBe(goblin);
    expect(applyHpHealing(state, goblin, 100)).toBe(goblin);

    const regainPreventedEffect = allocateBattleEffectOccurrenceForCreature({
      owner: goblin,
      effect: {
        kind: "hitPointRegainPrevented",
        sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
          session,
          fighterId,
          cantripSpellInvocationRef("chill_touch", "spellAttackDamage"),
        ),
        sourceCombatantId: fighterId,
        expiresAt: {
          kind: "endOfTurn",
          combatantId: fighterId,
          round: Round(5),
        },
      },
    });
    const regainPrevented = {
      ...regainPreventedEffect.owner,
      hp: Hp(1),
      activeEffects: [regainPreventedEffect.effect],
    };
    expect(applyHpHealing(state, regainPrevented, 3)).toBe(regainPrevented);

    const terminalGoblin = applyIsolatedHpDamageForTest(goblin, 100, {
      deathFailuresAtZeroHp: 1,
    });
    expect(applyHpHealing(state, terminalGoblin, 3)).toBe(terminalGoblin);

    const zeroFighter = applyIsolatedHpDamageForTest(
      fighter,
      Number(fighter.hp),
      {
        deathFailuresAtZeroHp: 1,
      },
    );
    const healedFromZero = applyHpHealing(state, zeroFighter, 1);
    expect(healedFromZero.hp).toBe(Hp(1));
    expect(startTurnDeathSavingThrowRequired(zeroFighter)).toBe(true);
    expect(startTurnDeathSavingThrowRequired(undefined)).toBe(false);

    const recovered = applyStartTurnDeathSavingThrow(
      { ...state, combatants: new Map([[fighterId, zeroFighter]]) },
      fighterId,
      unmodifiedDeathSavingThrowRoll(d20Roll(20)),
    ).get(fighterId);
    expect(recovered?.hp).toBe(Hp(1));

    const failedSave = applyStartTurnDeathSavingThrow(
      { ...state, combatants: new Map([[fighterId, zeroFighter]]) },
      fighterId,
      unmodifiedDeathSavingThrowRoll(d20Roll(1)),
    ).get(fighterId);
    expect(failedSave?.hp).toBe(zeroFighter.hp);
    expect(deathSavingThrowHole(state, zeroFighter)).toMatchObject({
      kind: "deathSavingThrow",
      combatantId: fighterId,
    });

    const concentrating = {
      ...goblin,
      concentration: {
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "synthetic-concentration",
        ),
        effectKind: "spellEffect" as const,
      },
    };
    expect(concentrationSavingThrowHole(state, goblin, 0)).toBeNull();
    expect(concentrationSavingThrowHole(state, concentrating, 4)).toMatchObject(
      {
        kind: "concentrationSavingThrow",
        combatantId: goblinId,
        damageAmount: 4,
      },
    );

    expect(applyInitialZeroHpLifecycle(goblin)).toBe(goblin);
    expect(
      combatantConditions(
        BATTLE_WITHOUT_AURAS,
        battleCreatureStateWithKnockOutPreservedConditions(
          goblin,
          goblin.standaloneConditions,
        ),
      ),
    ).toEqual(combatantConditions(BATTLE_WITHOUT_AURAS, goblin));
    expect(
      battleCreatureStateWithDamageProjection(goblin, {
        effectiveDamage: 1,
        currentTempHp: 2,
        tempHpAbsorbed: 1,
        currentHp: Number(goblin.hp),
        hpDamage: 0,
        nextHp: goblin.hp,
        hitPointMaximumDeathTestKills: false,
      }),
    ).toMatchObject({ tempHp: 1 });
  });

  test("damage at 0 Hit Points advances failures, and massive damage kills", () => {
    const fighter = fighterVsGoblinBattle().combatants.get(fighterId);
    if (fighter === undefined || fighter.positiveHpUnconscious !== null) {
      throw new Error("Expected the synthetic character.");
    }

    const atZero = applyIsolatedHpDamageForTest(fighter, Number(fighter.hp), {
      deathFailuresAtZeroHp: 1,
    });
    const oneFailure = applyIsolatedHpDamageForTest(atZero, 1, {
      deathFailuresAtZeroHp: 1,
    });
    expect(oneFailure.zeroHpLifecycle).toMatchObject({
      policy: "usesDeathSavingThrows",
      deathSaves: { tag: "dying", deathSaves: { failures: 1 } },
    });

    const killedByCriticalDamage = applyIsolatedHpDamageForTest(oneFailure, 1, {
      deathFailuresAtZeroHp: 2,
    });
    expect(killedByCriticalDamage.zeroHpLifecycle).toMatchObject({
      policy: "usesDeathSavingThrows",
      deathSaves: { tag: "dead" },
    });
    expect(
      applyIsolatedHpDamageForTest(killedByCriticalDamage, 1, {
        deathFailuresAtZeroHp: 1,
      }),
    ).toBe(killedByCriticalDamage);

    const killedByMassiveDamage = applyIsolatedHpDamageForTest(
      fighter,
      Number(fighter.hp) + Number(fighter.maxHp),
      { deathFailuresAtZeroHp: 1 },
    );
    expect(killedByMassiveDamage.zeroHpLifecycle).toMatchObject({
      policy: "usesDeathSavingThrows",
      deathSaves: { tag: "dead" },
    });
  });

  test("damage at 0 Hit Points counts the part Temporary Hit Points absorb", () => {
    const fighter = fighterVsGoblinBattle().combatants.get(fighterId);
    if (fighter === undefined || fighter.positiveHpUnconscious !== null) {
      throw new Error("Expected the synthetic character.");
    }
    const atZero = applyIsolatedHpDamageForTest(fighter, Number(fighter.hp), {
      deathFailuresAtZeroHp: 1,
    });
    const withTemporaryHitPoints = { ...atZero, tempHp: Hp(5) };

    const absorbed = applyIsolatedHpDamageForTest(withTemporaryHitPoints, 4, {
      deathFailuresAtZeroHp: 1,
    });
    expect(absorbed.tempHp).toBe(Hp(1));
    expect(absorbed.hp).toBe(Hp(0));
    expect(absorbed.zeroHpLifecycle).toMatchObject({
      policy: "usesDeathSavingThrows",
      deathSaves: { tag: "dying", deathSaves: { failures: 1 } },
    });

    const criticalOverflow = applyIsolatedHpDamageForTest(
      withTemporaryHitPoints,
      7,
      {
        deathFailuresAtZeroHp: 2,
      },
    );
    expect(criticalOverflow.tempHp).toBe(Hp(0));
    expect(criticalOverflow.zeroHpLifecycle).toMatchObject({
      policy: "usesDeathSavingThrows",
      deathSaves: { tag: "dying", deathSaves: { failures: 2 } },
    });

    const maximum = Number(effectiveHitPointMaximum(withTemporaryHitPoints));
    expect(hpDamageProjection(withTemporaryHitPoints, maximum)).toMatchObject({
      hpDamage: maximum - 5,
      hitPointMaximumDeathTestKills: true,
    });
    expect(
      applyIsolatedHpDamageForTest(withTemporaryHitPoints, maximum, {
        deathFailuresAtZeroHp: 1,
      }).zeroHpLifecycle,
    ).toMatchObject({
      policy: "usesDeathSavingThrows",
      deathSaves: { tag: "dead" },
    });
    expect(
      hpDamageProjection(withTemporaryHitPoints, maximum - 1),
    ).toMatchObject({
      hitPointMaximumDeathTestKills: false,
    });
  });

  test("Temporary Hit Points that absorb a hit at 0 Hit Points still end Stable", () => {
    const fighter = fighterVsGoblinBattle().combatants.get(fighterId);
    if (fighter === undefined || fighter.positiveHpUnconscious !== null) {
      throw new Error("Expected the synthetic character.");
    }
    const atZero = applyIsolatedHpDamageForTest(fighter, Number(fighter.hp), {
      deathFailuresAtZeroHp: 1,
    });
    if (atZero.zeroHpLifecycle.policy !== "usesDeathSavingThrows") {
      throw new Error("Expected the character Death Saving Throw lifecycle.");
    }
    const stableWithTemporaryHitPoints = {
      ...atZero,
      tempHp: Hp(5),
      zeroHpLifecycle: {
        ...atZero.zeroHpLifecycle,
        deathSaves: { tag: "stable" as const },
      },
    };

    const hit = applyIsolatedHpDamageForTest(stableWithTemporaryHitPoints, 3, {
      deathFailuresAtZeroHp: 1,
    });
    expect(hit.tempHp).toBe(Hp(2));
    expect(hit.zeroHpLifecycle).toMatchObject({
      policy: "usesDeathSavingThrows",
      deathSaves: { tag: "dying", deathSaves: { successes: 0, failures: 1 } },
    });
  });

  test("an absorbed Critical Hit at 0 Hit Points can add the third failure", () => {
    const fighter = fighterVsGoblinBattle().combatants.get(fighterId);
    if (fighter === undefined || fighter.positiveHpUnconscious !== null) {
      throw new Error("Expected the synthetic character.");
    }
    const atZero = applyIsolatedHpDamageForTest(fighter, Number(fighter.hp), {
      deathFailuresAtZeroHp: 1,
    });
    const withOneFailure = applyIsolatedHpDamageForTest(atZero, 1, {
      deathFailuresAtZeroHp: 1,
    });
    expect(withOneFailure.zeroHpLifecycle).toMatchObject({
      deathSaves: { tag: "dying", deathSaves: { failures: 1 } },
    });

    const criticalHit = applyIsolatedHpDamageForTest(
      { ...withOneFailure, tempHp: Hp(5) },
      4,
      {
        deathFailuresAtZeroHp: 2,
      },
    );
    expect(criticalHit.tempHp).toBe(Hp(1));
    expect(criticalHit.zeroHpLifecycle).toMatchObject({
      policy: "usesDeathSavingThrows",
      deathSaves: { tag: "dead" },
    });
  });

  test("only a character awaiting a Death Saving Throw consumes a start-turn roll", () => {
    const state = fighterVsGoblinBattle();
    const fighter = state.combatants.get(fighterId);
    if (fighter === undefined || fighter.positiveHpUnconscious !== null) {
      throw new Error("Expected the synthetic character.");
    }

    expect(
      applyStartTurnDeathSavingThrow(
        state,
        fighterId,
        unmodifiedDeathSavingThrowRoll(d20Roll(10)),
      ),
    ).toBe(state.combatants);

    const atZero = applyIsolatedHpDamageForTest(fighter, Number(fighter.hp), {
      deathFailuresAtZeroHp: 1,
    });
    if (atZero.zeroHpLifecycle.policy !== "usesDeathSavingThrows") {
      throw new Error("Expected the character Death Saving Throw lifecycle.");
    }
    const stable = {
      ...atZero,
      zeroHpLifecycle: {
        ...atZero.zeroHpLifecycle,
        deathSaves: { tag: "stable" as const },
      },
    };
    const stableCombatants = new Map(state.combatants).set(fighterId, stable);
    expect(startTurnDeathSavingThrowRequired(stable)).toBe(false);
    expect(
      applyStartTurnDeathSavingThrow(
        { ...state, combatants: stableCombatants },
        fighterId,
        unmodifiedDeathSavingThrowRoll(d20Roll(20)),
      ),
    ).toBe(stableCombatants);
  });

  test("healing, but not Temporary Hit Points, ends a knocked-out rest", () => {
    const state = fighterVsGoblinBattle();
    const target = state.combatants.get(goblinId);
    if (target === undefined || target.positiveHpUnconscious !== null) {
      throw new Error("Expected the synthetic target.");
    }
    const knockedOut = applyIsolatedHpDamageForTest(target, Number(target.hp), {
      deathFailuresAtZeroHp: 1,
      damageDisposition: { kind: "knockOut" },
    });

    const buffered = applyTemporaryHitPoints(knockedOut, 4);
    expect(buffered.positiveHpUnconscious).not.toBeNull();
    expect(Number(buffered.tempHp)).toBe(4);

    const healed = applyHpHealing(state, buffered, 2);
    expect(Number(healed.hp)).toBe(3);
    expect(healed.positiveHpUnconscious).toBeNull();
  });

  test("Concentration damage resolution ignores near-misses and rejects unrelated fills", () => {
    const state = fighterVsGoblinBattle();
    const fighter = state.combatants.get(fighterId);
    const goblin = state.combatants.get(goblinId);
    if (fighter === undefined || goblin === undefined) {
      throw new Error("Expected the synthetic combatants.");
    }
    const fighterProcedureRef = battleProcedureExecutionRefForTest(
      "synthetic-fighter-concentration-damage",
    );
    const goblinProcedureRef = battleProcedureExecutionRefForTest(
      "synthetic-goblin-concentration-damage",
    );
    const concentratingFighter = {
      ...fighter,
      concentration: {
        sourceProcedureRef: fighterProcedureRef,
        effectKind: "spellEffect" as const,
      },
    };
    const concentratingGoblin = {
      ...goblin,
      concentration: {
        sourceProcedureRef: goblinProcedureRef,
        effectKind: "spellEffect" as const,
      },
    };
    const concentratingState = {
      ...state,
      combatants: new Map(state.combatants)
        .set(fighterId, concentratingFighter)
        .set(goblinId, concentratingGoblin),
    };

    expect(
      resolveBattleConcentrationDamage({
        state: concentratingState,
        combatantId: fighterId,
        damageAmount: 0,
        savingThrowSucceeded: false,
      }),
    ).toBe(concentratingState);
    expect(
      resolveBattleConcentrationDamage({
        state: concentratingState,
        combatantId: combatantId("absent-combatant"),
        damageAmount: 4,
        savingThrowSucceeded: false,
      }),
    ).toBe(concentratingState);

    const fighterHole = concentrationSavingThrowHole(
      concentratingState,
      concentratingFighter,
      4,
    );
    const goblinHole = concentrationSavingThrowHole(
      concentratingState,
      concentratingGoblin,
      4,
    );
    if (fighterHole === null || goblinHole === null) {
      throw new Error("Expected Concentration Saving Throw holes.");
    }
    const fighterFill = concentrationSavingThrowFill(fighterHole, true);
    const goblinFill = concentrationSavingThrowFill(goblinHole, true);
    if (
      fighterFill.kind !== "concentrationSavingThrow" ||
      goblinFill.kind !== "concentrationSavingThrow"
    ) {
      throw new Error("Expected Concentration Saving Throw fills.");
    }

    expect(
      damageLifecycleConcentrationSavingThrowFillCheck({
        state: concentratingState,
        target: concentratingGoblin,
        damageAmount: 4,
        fills: [],
      }),
    ).toMatchObject({ tag: "needsHoles", holes: [{ combatantId: goblinId }] });
    expect(
      damageLifecycleConcentrationSavingThrowFillCheck({
        state: concentratingState,
        target: concentratingGoblin,
        damageAmount: 4,
        fills: [goblinFill, fighterFill],
      }),
    ).toEqual({
      tag: "invalid",
      message:
        "Concentration Saving Throw fill does not match the damaged target or linked-protection caster.",
    });
    expect(
      damageLifecycleConcentrationSavingThrowFillCheck({
        state,
        target: goblin,
        damageAmount: 4,
        fills: [fighterFill],
      }),
    ).toEqual({
      tag: "invalid",
      message:
        "Concentration Saving Throw fill is only valid for a concentrating damaged target.",
    });
  });

  test("damage application returns the original state for zero-damage and unknown targets", () => {
    const session = admittedPriorCastDamageEffectSession();
    const state = session.state;
    const target = state.combatants.get(goblinId);
    const fighter = state.combatants.get(fighterId);
    if (
      target === undefined ||
      target.positiveHpUnconscious !== null ||
      fighter === undefined
    ) {
      throw new Error("Expected the synthetic combatants.");
    }
    const zeroDamage = applyBattleHitPointDamage({
      saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
      state,
      target,
      damageAmount: 0,
      damageTypes: ["slashing"],
      deathFailuresAtZeroHp: 1,
    });
    expect(zeroDamage.combatants.get(goblinId)).toBe(target);

    expect(
      applyAttackDamageAmount({
        saveGatedConditionDamageRepeatSave: { kind: "noRepeatSave" },
        state,
        attackerId: fighterId,
        targetId: combatantId("missing-target"),
        damageAmount: damageAmount(1),
        damageTypes: ["slashing"],
        deathFailuresAtZeroHp: 1,
        damageDisposition: { kind: "ordinaryDamage" },
        attackDamageRiders: [],
      }),
    ).toBe(state);
    expect(
      removeSpellConditionEffectsFromTargetDamagedByCasterOrAlly(
        state,
        fighterId,
        combatantId("missing-target"),
        [],
      ),
    ).toBe(state);

    const unsupportedReplacement = applyIsolatedHpDamageForTest(
      fighter,
      Number(fighter.hp),
      {
        deathFailuresAtZeroHp: 1,
        damageDisposition: {
          kind: "zeroHitPointReplacement",
          procedureRef: battleProcedureExecutionRefForTest(
            "synthetic-unavailable-replacement",
          ),
        },
      },
    );
    const ordinaryDrop = applyIsolatedHpDamageForTest(
      fighter,
      Number(fighter.hp),
      {
        deathFailuresAtZeroHp: 1,
        damageDisposition: { kind: "ordinaryDamage" },
      },
    );
    expect(unsupportedReplacement).toEqual(ordinaryDrop);

    const knockout = applyIsolatedHpDamageForTest(target, Number(target.hp), {
      deathFailuresAtZeroHp: 1,
      damageDisposition: { kind: "knockOut" },
    });
    const preservedKnockout = battleCreatureStateWithDamageProjection(
      knockout,
      {
        effectiveDamage: 0,
        currentTempHp: 0,
        tempHpAbsorbed: 0,
        currentHp: 1,
        hpDamage: 0,
        nextHp: Hp(1),
        hitPointMaximumDeathTestKills: false,
      },
    );
    expect(preservedKnockout.positiveHpUnconscious).not.toBeNull();
    const releasedKnockout = battleCreatureStateWithDamageProjection(knockout, {
      effectiveDamage: 0,
      currentTempHp: 0,
      tempHpAbsorbed: 0,
      currentHp: 1,
      hpDamage: 0,
      nextHp: Hp(2),
      hitPointMaximumDeathTestKills: false,
    });
    expect(releasedKnockout.positiveHpUnconscious).toBeNull();
    const escapeEffect = allocateBattleEffectOccurrenceForCreature({
      owner: target,
      effect: {
        kind: "condition",
        sourceProcedureRef: requireCharacterSpellProcedureRefForTest(
          session,
          fighterId,
          spellSlotInvocationRef("charm_person", 1, "saveGatedCondition"),
        ),
        sourceCombatantId: fighterId,
        conditions: ["charmed"],
        end: {
          kind: "escape" as const,
          escape: { kind: "targetDamagedByCasterOrAlly" },
        },
        turnStartDamage: null,
        expiresAt: {
          kind: "duration",
          durationTicks: elapsedTimeTicks(Number(requireElapsedHours(1)) - 4),
        },
        turnRestriction: null,
        speed: null,
      },
    });
    const targetWithEscape = {
      ...escapeEffect.owner,
      activeEffects: [escapeEffect.effect],
    };
    const escaped = removeSpellConditionEffectsFromTargetDamagedByCasterOrAlly(
      {
        ...state,
        combatants: new Map(state.combatants).set(goblinId, targetWithEscape),
      },
      fighterId,
      goblinId,
      [],
    );
    expect(escaped.combatants.get(goblinId)?.activeEffects).toEqual([]);
    const escapedTarget = escaped.combatants.get(goblinId);
    if (escapedTarget === undefined) {
      throw new Error("Expected the Charm target after damage cleanup.");
    }
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, escapedTarget),
        "charmed",
      ),
    ).toBe(false);

    const zeroGoblin = applyIsolatedHpDamageForTest(target, Number(target.hp), {
      deathFailuresAtZeroHp: 1,
    });
    const damagedAtZero = applyIsolatedHpDamageForTest(zeroGoblin, 1, {
      deathFailuresAtZeroHp: 1,
    });
    expect(damagedAtZero.hp).toBe(zeroGoblin.hp);

    const concentrationProcedureRef = requireCharacterSpellProcedureRefForTest(
      session,
      fighterId,
      spellSlotInvocationRef(
        "hideous_laughter",
        1,
        "saveGatedConditionWithRepeat",
      ),
    );
    const concentrationEscapeEffect = allocateBattleEffectOccurrenceForCreature(
      {
        owner: target,
        effect: {
          kind: "condition",
          sourceProcedureRef: concentrationProcedureRef,
          sourceCombatantId: fighterId,
          expiresAt: {
            kind: "concentration",
            combatantId: fighterId,
            durationTicks: elapsedTimeTicks(7),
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
      },
    );
    const concentrationState = {
      ...state,
      combatants: new Map(state.combatants)
        .set(fighterId, {
          ...fighter,
          concentration: {
            sourceProcedureRef: concentrationProcedureRef,
            effectKind: "spellEffect" as const,
          },
        })
        .set(goblinId, {
          ...battleCreatureStateWithKnockOutPreservedConditions(
            concentrationEscapeEffect.owner,
            target.standaloneConditions,
          ),
          activeEffects: [concentrationEscapeEffect.effect],
        }),
    };
    const broken = breakCombatantConcentration(
      concentrationState,
      concentrationState.combatants,
      fighterId,
    );
    expect(broken.value.get(fighterId)?.concentration).toBeNull();
    expect(broken.value.get(goblinId)?.activeEffects).toEqual([]);
    expect(optionalCombatantConditions(broken.value.get(goblinId))?.prone).toBe(
      false,
    );
    expect(
      optionalCombatantConditions(broken.value.get(goblinId))
        ?.directIncapacitated,
    ).toBe(false);
    expect(broken.value.get(goblinId)?.positiveHpUnconscious).toBeNull();
  });
});
