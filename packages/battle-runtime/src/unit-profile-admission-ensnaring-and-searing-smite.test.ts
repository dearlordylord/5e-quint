import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { withUnhinderedMovement } from "./freedom-of-movement.test-support.ts";
import { withDerivedConditions } from "./condition-ledger.test-support.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  attackDamageSpellUseFill,
  attackDamageSpellUseHoles,
  battleEffectExecutionRefForTest,
  battleFrontierInterruptDecisionForState,
  battleProcedureExecutionRefForTest,
  readyDeclarationFillForTest,
  requireCharacterSpellProcedureRefForTest,
  simultaneousEffectOrderFill,
  transactionHoleForTest,
  transactionNextAnswerForTest,
  triggeredUseDecisionFill,
  withAttackHitEffectSpellUse,
} from "./battle-runtime.test-support.ts";
import { ATTACK_HIT_EFFECT_SPELL_USE_LABEL } from "./battle-reducer/attack-hit-effect-spells.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import {
  ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
  type BattleState,
} from "./index.ts";
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.AFTER_HIT_DAMAGE_RIDERS
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV31D ensnaring_strike
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection SRDINV31E searing_smite
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test spell.invocation-after-hit-restraint-turn-start-damage spell.invocation-after-hit-timed-damage-save
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { markSpellSlotExpendedThisTurn } from "./battle-reducer/spell-turn-resources.ts";
import { characterSpellInvocationRefForProcedureRefForTest } from "./battle-runtime.test-support.ts";
import {
  ensnaringStrikeHelperId,
  ensnaringStrikeUnitId,
  hellishRebukeUnitId,
  rayOfFrostUnitId,
  searingSmiteUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import {
  abilityCheckFill,
  attackRollFill,
  attackTargetFill,
  damageRollFillWithGroups,
  interruptDecisionFill,
  requireCombatant,
  requireHole,
  requireResultHole,
  statBlockWithCreatureType,
  weaponAttackSubject,
  zeroAbilityWeaponAttack,
  zeroAbilityWeaponAttackWithSyntheticMastery,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { pendingHolesRoundTrip } from "./stat-block-attack-rider.test-support.ts";
import {
  counterspellSeesCasterFact,
  counterspellTargetSpellcasting,
  spellBattle,
} from "./unit-profile-admission-spell-battle.test-support.ts";
import { savingThrowOutcomeFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import {
  abilityModifier,
  cantripSpellInvocationRef,
  discoverBattleActCandidates,
  discoverBattleActs,
  elapsedTimeTicks,
  endTurn,
  Hp,
  proficiencyBonus,
  resolveBattleInterrupt,
  resolveBattleSubject,
  spellSlotInvocationRef,
} from "./unit-profile-admission.test-support.ts";
import type { BattleFill } from "./unit-profile-admission.test-support.ts";

describe("SRDINV31 deterministic Ensnaring Strike and Searing Smite admission", () => {
  test("ensnaring_strike gives a Large target Advantage on its saving throw", () => {
    const spell = spellRecord(ensnaringStrikeUnitId);
    const targetStatBlock = statBlockWithCreatureType("humanoid");
    const state = spellBattle({
      preparedSpells: [spell],
      attack: zeroAbilityWeaponAttackWithSyntheticMastery("weapon_shortbow"),
      targetStatBlock: {
        ...targetStatBlock,
        statBlock: { ...targetStatBlock.statBlock, size: "large" },
      },
    });
    const subject = weaponAttackSubject(state, "Shortbow");
    const target = requireResultHole(
      resolveBattleSubject({ state: state.state, subject, fills: [] }),
      "targetChoice",
    );
    const targetFill = attackTargetFill(target, spellCasterId, spellTargetId);
    const roll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const ensnaring = withAttackHitEffectSpellUse({
      state: state.state,
      subject,
      fills: [targetFill, attackRollFill(roll, { total: 15, naturalD20: 10 })],
    });

    expect(
      requireResultHole(ensnaring.result, "savingThrowOutcome"),
    ).toMatchObject({
      targetRollModes: [{ targetId: spellTargetId, rollMode: "advantage" }],
    });
  });

  test("ensnaring_strike restrains after a weapon hit, damages at turn start, and can be escaped", () => {
    const spell = spellRecord(ensnaringStrikeUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      attack: zeroAbilityWeaponAttackWithSyntheticMastery("weapon_shortbow"),
      extraTargetIds: [ensnaringStrikeHelperId],
      targetHp: 20,
      targetMaxHp: 20,
    });
    const subject = weaponAttackSubject(state, "Shortbow");
    const target = requireResultHole(
      resolveBattleSubject({ state: state.state, subject, fills: [] }),
      "targetChoice",
    );
    const targetFill = attackTargetFill(target, spellCasterId, spellTargetId);
    const roll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const rollFill = attackRollFill(roll, { total: 15, naturalD20: 10 });
    const ensnaring = withAttackHitEffectSpellUse({
      state: state.state,
      subject,
      fills: [targetFill, rollFill],
    });
    const save = requireResultHole(ensnaring.result, "savingThrowOutcome");
    expect(save).toMatchObject({ ability: "str" });
    const ensnaredFills = [
      ...ensnaring.fills,
      savingThrowOutcomeFill(save, [
        {
          targetId: spellTargetId,
          succeeded: false,
          withoutRoll: true as const,
        },
      ]),
    ];
    const damage = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: ensnaredFills,
      }),
      "rolledDice",
    );
    const afterWeaponDamage = resolveBattleSubject({
      state: state.state,
      subject,
      fills: [...ensnaredFills, damageRollFillWithGroups(damage, [[3]])],
    });
    if (afterWeaponDamage.tag !== "resolved") {
      throw new Error("Expected Ensnaring Strike host attack to resolve.");
    }
    expect(
      withDerivedConditions(
        requireCombatant(afterWeaponDamage.state, spellTargetId),
      ),
    ).toMatchObject({
      conditions: expect.objectContaining({ restrained: true }),
    });
    // Under Freedom of Movement the vines neither restrain nor hurt it.
    const freed = withUnhinderedMovement(
      afterWeaponDamage.state,
      spellTargetId,
    );
    expect(
      withDerivedConditions(requireCombatant(freed, spellTargetId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ restrained: false }),
    });
    expect(endTurn({ state: freed, actorId: spellCasterId }).tag).toBe(
      "resolved",
    );

    const awaitingTurnStartDamage = endTurn({
      state: afterWeaponDamage.state,
      actorId: spellCasterId,
    });
    const turnStartDamage = requireResultHole(
      awaitingTurnStartDamage,
      "rolledDice",
    );
    expect(pendingHolesRoundTrip(awaitingTurnStartDamage)).toEqual([
      turnStartDamage,
    ]);
    expect(turnStartDamage).toMatchObject({
      spellTurnStartDamage: {
        sourceProcedureRef: ensnaring.useRef,
        targetId: spellTargetId,
        trigger: { kind: "condition", conditions: ["restrained"] },
        damage: { expr: { dice: 1, dieSize: 6 }, damageType: "piercing" },
      },
    });
    const targetTurn = endTurn({
      state: afterWeaponDamage.state,
      actorId: spellCasterId,
      fills: [damageRollFillWithGroups(turnStartDamage, [[4]])],
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error(
        "Expected Ensnaring Strike turn-start damage to resolve.",
      );
    }
    expect(requireCombatant(targetTurn.state, spellTargetId).hp).toBe(Hp(13));

    const escapeAct = discoverBattleActs(
      battleRuntimeSessionForTest({
        ...state,
        state: targetTurn.state,
      }),
    ).find(
      (act) =>
        act.subject.tag === "action" &&
        act.subject.action === "escapeSpellRestraint",
    );
    if (
      escapeAct?.subject.tag !== "action" ||
      escapeAct.subject.action !== "escapeSpellRestraint" ||
      escapeAct.subject.targetId !== spellTargetId
    ) {
      throw new Error("Expected Ensnaring Strike escape action.");
    }
    expect(escapeAct.routeEvents).toEqual([
      {
        kind: "discoverBattleActs",
        subject: "afterHitSpell",
        holes: ["abilityCheck"],
        owner: "battleAbilityCheck",
      },
      {
        kind: "discoverBattleActs",
        subject: "afterHitSpell",
        holes: ["abilityCheck"],
        owner: "battleConditionLifecycle",
      },
      {
        kind: "discoverBattleActs",
        subject: "afterHitSpell",
        holes: ["abilityCheck"],
        owner: "battleConcentration",
      },
    ]);
    const escaped = resolveBattleSubject({
      state: targetTurn.state,
      subject: escapeAct.subject,
      fills: [
        abilityCheckFill(
          requireHole(escapeAct.initialHoles, "abilityCheck"),
          13,
        ),
      ],
    });
    if (escaped.tag !== "resolved") {
      throw new Error("Expected Ensnaring Strike escape to resolve.");
    }
    expect(
      withDerivedConditions(requireCombatant(escaped.state, spellTargetId)),
    ).toMatchObject({
      conditions: expect.objectContaining({ restrained: false }),
    });
    expect(
      requireCombatant(escaped.state, spellCasterId).concentration,
    ).toBeNull();

    const helperTurnResult = endTurn({
      state: targetTurn.state,
      actorId: spellTargetId,
    });
    if (helperTurnResult.tag !== "resolved") {
      throw new Error("Expected Ensnaring Strike helper turn to start.");
    }
    const helperTurn = helperTurnResult.state;
    const helperEscapeAct = discoverBattleActCandidates(helperTurn).find(
      (act) =>
        act.subject.tag === "action" &&
        act.subject.action === "escapeSpellRestraint" &&
        act.subject.actorId === ensnaringStrikeHelperId &&
        act.subject.targetId === spellTargetId,
    );
    if (
      helperEscapeAct?.subject.tag !== "action" ||
      helperEscapeAct.subject.action !== "escapeSpellRestraint"
    ) {
      throw new Error("Expected Ensnaring Strike helper escape action.");
    }
    const helperEscapeCheck = requireHole(
      helperEscapeAct.initialHoles,
      "abilityCheck",
    );
    expect(helperEscapeCheck).toMatchObject({
      helperReachRequest: {
        kind: "spellRestraintEscapeActorWithinTargetReach",
        actorId: ensnaringStrikeHelperId,
        targetId: spellTargetId,
      },
    });
    expect(
      resolveBattleSubject({
        state: helperTurn,
        subject: helperEscapeAct.subject,
        fills: [abilityCheckFill(helperEscapeCheck, 13)],
      }),
    ).toMatchObject({ tag: "invalid" });

    const helperEscaped = resolveBattleSubject({
      state: helperTurn,
      subject: helperEscapeAct.subject,
      fills: [
        abilityCheckFill(helperEscapeCheck, 13, [
          {
            kind: "spellRestraintEscapeActorWithinTargetReach",
            actorId: ensnaringStrikeHelperId,
            targetId: spellTargetId,
          },
        ]),
      ],
    });
    if (helperEscaped.tag !== "resolved") {
      throw new Error("Expected Ensnaring Strike helper escape to resolve.");
    }
    expect(
      withDerivedConditions(
        requireCombatant(helperEscaped.state, spellTargetId),
      ),
    ).toMatchObject({
      conditions: expect.objectContaining({ restrained: false }),
    });
    expect(
      requireCombatant(helperEscaped.state, spellCasterId).concentration,
    ).toBeNull();
  });
  test("searing_smite adds Fire damage after a melee hit, burns at turn start, and a Constitution save ends it", () => {
    const spell = spellRecord(searingSmiteUnitId);
    const state = spellBattle({
      preparedSpells: [spell],
      spellSlots: [{ spellLevel: 3, count: 1 }],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
      targetHp: 30,
      targetMaxHp: 30,
    });
    const subject = weaponAttackSubject(state, "Longsword");
    const target = requireResultHole(
      resolveBattleSubject({ state: state.state, subject, fills: [] }),
      "targetChoice",
    );
    const targetFill = attackTargetFill(target, spellCasterId, spellTargetId);
    const roll = requireResultHole(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const rollFill = attackRollFill(roll, { total: 15, naturalD20: 10 });
    const afterHit = resolveBattleSubject({
      state: state.state,
      subject,
      fills: [targetFill, rollFill],
    });
    const searingFill = attackDamageSpellUseFill(afterHit);
    const [searingOffer] = attackDamageSpellUseHoles(afterHit);
    if (searingOffer === undefined) {
      throw new Error("Expected Searing Smite offered at the hit's damage.");
    }
    expect(
      characterSpellInvocationRefForProcedureRefForTest(
        battleRuntimeSessionForTest(state),
        searingOffer.actorId,
        searingOffer.useRef,
      ),
    ).toEqual(
      spellSlotInvocationRef(
        searingSmiteUnitId,
        3,
        "afterHitTimedDamageAndSave",
      ),
    );

    const afterSearing = resolveBattleSubject({
      state: state.state,
      subject,
      fills: [targetFill, rollFill, searingFill],
    });
    if (afterSearing.tag !== "needsHoles") {
      throw new Error("Expected Searing Smite to leave the damage roll.");
    }
    expect(afterSearing.routeEvents).toEqual(
      expect.arrayContaining([
        {
          kind: "resolveBattleSubject",
          subject: "afterHitSpell",
          fill: "triggeredUseDecision",
          holes: ["rolledDice"],
          owner: "battleSpellSlotAndActionEconomy",
        },
      ]),
    );
    const damage = requireHole(
      battleResolutionHolesForTest(afterSearing),
      "rolledDice",
    );
    expect(damage).toEqual(
      expect.objectContaining({
        spellWeaponDamageRiders: [
          expect.objectContaining({
            sourceProcedureRef: searingOffer.useRef,
            damage: {
              expr: { dice: 3, dieSize: 6 },
              damageType: "fire",
            },
          }),
        ],
      }),
    );
    const afterWeaponDamage = resolveBattleSubject({
      state: state.state,
      subject,
      fills: [
        targetFill,
        rollFill,
        searingFill,
        damageRollFillWithGroups(damage, [[4], [1, 2, 3]]),
      ],
    });
    if (afterWeaponDamage.tag !== "resolved") {
      throw new Error("Expected Searing Smite host attack to resolve.");
    }
    expect(requireCombatant(afterWeaponDamage.state, spellTargetId).hp).toBe(
      Hp(20),
    );

    const damagedTarget = requireCombatant(
      afterWeaponDamage.state,
      spellTargetId,
    );
    const mixedEscapeState = {
      ...afterWeaponDamage.state,
      combatants: new Map(afterWeaponDamage.state.combatants).set(
        spellTargetId,
        {
          ...damagedTarget,
          activeEffects: [
            ...damagedTarget.activeEffects,
            {
              kind: "condition" as const,
              sourceProcedureRef: battleProcedureExecutionRefForTest(
                "unrelated-escapable-condition",
              ),
              sourceCombatantId: spellCasterId,
              effectRef: battleEffectExecutionRefForTest(
                "unrelated-escapable-condition",
              ),
              conditions: ["restrained" as const],
              end: {
                kind: "escape" as const,
                escape: {
                  kind: "abilityCheck" as const,
                  ability: "str" as const,
                  skill: "athletics" as const,
                  allowedActor: "target" as const,
                  successEnds: "condition" as const,
                },
              },
              turnStartDamage: null,
              expiresAt: {
                kind: "duration" as const,
                durationTicks: elapsedTimeTicks(600),
              },
              turnRestriction: null,
              speed: null,
            },
          ],
        },
      ),
    };
    const mixedTurnStart = endTurn({
      state: mixedEscapeState,
      actorId: spellCasterId,
    });
    const mixedDamage = requireResultHole(mixedTurnStart, "rolledDice");
    const mixedDamageFill = damageRollFillWithGroups(mixedDamage, [[1, 1, 1]]);
    const mixedSaveFrontier = endTurn({
      state: mixedEscapeState,
      actorId: spellCasterId,
      fills: [mixedDamageFill],
    });
    const mixedSave = requireResultHole(
      mixedSaveFrontier,
      "savingThrowOutcome",
    );
    const mixedResolved = endTurn({
      state: mixedEscapeState,
      actorId: spellCasterId,
      fills: [
        savingThrowOutcomeFill(mixedSave, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
        mixedDamageFill,
      ],
    });
    if (mixedResolved.tag !== "resolved") {
      throw new Error("Expected mixed Searing Smite turn start to resolve.");
    }
    expect(mixedResolved.routeEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          subject: "afterHitSpell",
          fill: "rolledDice",
          holes: [],
        }),
      ]),
    );
    expect(mixedResolved.routeEvents).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          subject: "afterHitSpell",
          holes: ["abilityCheck"],
        }),
      ]),
    );

    const awaitingTurnStart = endTurn({
      state: afterWeaponDamage.state,
      actorId: spellCasterId,
    });
    const turnStartDamage = requireResultHole(awaitingTurnStart, "rolledDice");
    expect(turnStartDamage).toMatchObject({
      spellTurnStartDamage: {
        sourceProcedureRef: searingOffer.useRef,
        targetId: spellTargetId,
        trigger: {
          kind: "saveToEnd",
          ability: "con",
          dc: { kind: "caster_spell_save_dc" },
        },
        damage: { expr: { dice: 3, dieSize: 6 }, damageType: "fire" },
      },
    });
    const turnStartDamageFill = damageRollFillWithGroups(turnStartDamage, [
      [2, 3, 4],
    ]);
    const awaitingTurnStartSave = endTurn({
      state: afterWeaponDamage.state,
      actorId: spellCasterId,
      fills: [turnStartDamageFill],
    });
    const turnStartSave = requireResultHole(
      awaitingTurnStartSave,
      "savingThrowOutcome",
    );
    expect(turnStartSave).toMatchObject({
      spellTurnStartSave: {
        sourceProcedureRef: searingOffer.useRef,
        targetId: spellTargetId,
        save: { ability: "con", dc: { kind: "caster_spell_save_dc" } },
      },
    });

    const targetTurn = endTurn({
      state: afterWeaponDamage.state,
      actorId: spellCasterId,
      fills: [
        turnStartDamageFill,
        savingThrowOutcomeFill(turnStartSave, [
          {
            targetId: spellTargetId,
            succeeded: true,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected Searing Smite turn-start damage to resolve.");
    }
    expect(requireCombatant(targetTurn.state, spellTargetId).hp).toBe(Hp(11));
    expect(
      requireCombatant(targetTurn.state, spellTargetId).activeEffects.some(
        (effect) =>
          effect.kind === "spellTurnStartDamageAndSave" &&
          effect.sourceCombatantId === spellCasterId,
      ),
    ).toBe(false);

    const burnedTarget = requireCombatant(
      afterWeaponDamage.state,
      spellTargetId,
    );
    // The burning names the turn Searing Smite was cast on: with its
    // procedure, the casting its later rolls' modifier record reads.
    expect(burnedTarget.activeEffects).toContainEqual(
      expect.objectContaining({
        kind: "spellTurnStartDamageAndSave",
        sourceCombatantId: spellCasterId,
        castOn: {
          actorId: spellCasterId,
          round: afterWeaponDamage.state.initiative.round,
        },
      }),
    );
    const oneRoundBurning = {
      ...afterWeaponDamage.state,
      combatants: new Map(afterWeaponDamage.state.combatants).set(
        spellTargetId,
        {
          ...burnedTarget,
          activeEffects: burnedTarget.activeEffects.map((effect) =>
            effect.kind === "spellTurnStartDamageAndSave" &&
            effect.sourceCombatantId === spellCasterId
              ? {
                  ...effect,
                  expiresAt: {
                    kind: "duration" as const,
                    durationTicks: elapsedTimeTicks(1),
                  },
                }
              : effect,
          ),
        },
      ),
    };
    const expiringTurnStart = endTurn({
      state: oneRoundBurning,
      actorId: spellCasterId,
    });
    const expiringDamage = requireResultHole(expiringTurnStart, "rolledDice");
    const expiringDamageFill = damageRollFillWithGroups(expiringDamage, [
      [1, 1, 1],
    ]);
    const expiringSaveFrontier = endTurn({
      state: oneRoundBurning,
      actorId: spellCasterId,
      fills: [expiringDamageFill],
    });
    const expiringSave = requireResultHole(
      expiringSaveFrontier,
      "savingThrowOutcome",
    );
    const failedSaveTargetTurn = endTurn({
      state: oneRoundBurning,
      actorId: spellCasterId,
      fills: [
        expiringDamageFill,
        savingThrowOutcomeFill(expiringSave, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (failedSaveTargetTurn.tag !== "resolved") {
      throw new Error("Expected Searing Smite failed save to resolve.");
    }
    expect(
      requireCombatant(
        failedSaveTargetTurn.state,
        spellTargetId,
      ).activeEffects.some(
        (effect) =>
          effect.kind === "spellTurnStartDamageAndSave" &&
          effect.sourceCombatantId === spellCasterId,
      ),
    ).toBe(true);

    const durationExpired = endTurn({
      state: failedSaveTargetTurn.state,
      actorId: spellTargetId,
    });
    if (durationExpired.tag !== "resolved") {
      throw new Error("Expected Searing Smite duration tick to resolve.");
    }
    expect(
      requireCombatant(durationExpired.state, spellTargetId).activeEffects.some(
        (effect) =>
          effect.kind === "spellTurnStartDamageAndSave" &&
          effect.sourceCombatantId === spellCasterId,
      ),
    ).toBe(false);
  });
  test("ensnaring_strike does not reopen save-failed reactions after decline", () => {
    const spell = spellRecord(ensnaringStrikeUnitId);
    const rayOfFrost = spellRecord(rayOfFrostUnitId);
    const initialState = spellBattle({
      preparedSpells: [spell],
      attack: zeroAbilityWeaponAttackWithSyntheticMastery("weapon_shortbow"),
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [rayOfFrost],
        preparedSpells: [],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [],
      },
    });
    const targetTurn = endTurn({
      state: initialState.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected target turn to begin.");
    }
    const readiedRay = resolveBattleSubject({
      state: targetTurn.state,
      subject: {
        tag: "actionSpell",
        actorId: spellTargetId,
        procedureRef: requireCharacterSpellProcedureRefForTest(
          battleRuntimeSessionForTest({
            state: targetTurn.state,
            context: initialState.context,
          }),
          spellTargetId,
          cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
        ),
        mode: { tag: "ready", trigger: "saveFailed" },
      },
      fills: [],
    });
    if (readiedRay.tag !== "resolved") {
      throw new Error("Expected target to ready Ray of Frost.");
    }
    const casterTurn = endTurn({
      state: readiedRay.state,
      actorId: spellTargetId,
    });
    if (casterTurn.tag !== "resolved") {
      throw new Error("Expected caster turn to resume.");
    }

    const subject = weaponAttackSubject(
      battleRuntimeSessionForTest({ ...initialState, state: casterTurn.state }),
      "Shortbow",
    );
    const target = requireResultHole(
      resolveBattleSubject({ state: casterTurn.state, subject, fills: [] }),
      "targetChoice",
    );
    const targetFill = attackTargetFill(target, spellCasterId, spellTargetId);
    const roll = requireResultHole(
      resolveBattleSubject({
        state: casterTurn.state,
        subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const rollFill = attackRollFill(roll, { total: 15, naturalD20: 10 });
    const ensnaring = withAttackHitEffectSpellUse({
      state: casterTurn.state,
      subject,
      fills: [targetFill, rollFill],
    });
    const save = requireResultHole(ensnaring.result, "savingThrowOutcome");
    const awaitingSaveFailedReaction = resolveBattleSubject({
      state: casterTurn.state,
      subject,
      fills: [
        ...ensnaring.fills,
        savingThrowOutcomeFill(save, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(awaitingSaveFailedReaction).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        trigger: "saveFailed",
        decisionHole: {
          kind: "interruptDecision",
          trigger: "saveFailed",
        },
      },
    });
    if (awaitingSaveFailedReaction.tag !== "needsHoles") {
      throw new Error("Expected Ensnaring Strike save-failed reaction.");
    }

    const afterDecline = resolveBattleInterrupt({
      state: awaitingSaveFailedReaction.state,
      fill: interruptDecisionFill(
        battleFrontierInterruptDecisionForState(
          awaitingSaveFailedReaction.state,
        )!.decisionHole,
        { kind: "decline", responderId: spellTargetId },
      ),
    });
    expect(afterDecline).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "holes", holes: [{ kind: "rolledDice" }] },
    });
    if (afterDecline.tag !== "needsHoles") {
      throw new Error("Expected Ensnaring Strike damage roll frontier.");
    }
    expect(
      battleFrontierInterruptDecisionForState(afterDecline.state),
    ).toBeNull();
  });
  test("ensnaring_strike opens a post-cast Ready spell-cast reaction before attack damage", () => {
    const spell = spellRecord(ensnaringStrikeUnitId);
    const rayOfFrost = spellRecord(rayOfFrostUnitId);
    const initialState = spellBattle({
      preparedSpells: [spell],
      attack: zeroAbilityWeaponAttackWithSyntheticMastery("weapon_shortbow"),
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [rayOfFrost],
        preparedSpells: [],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [],
      },
    });
    const targetTurn = endTurn({
      state: initialState.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected target turn to begin.");
    }
    const readiedRay = resolveBattleSubject({
      state: targetTurn.state,
      subject: {
        tag: "actionSpell",
        actorId: spellTargetId,
        procedureRef: requireCharacterSpellProcedureRefForTest(
          battleRuntimeSessionForTest({
            state: targetTurn.state,
            context: initialState.context,
          }),
          spellTargetId,
          cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
        ),
        mode: { tag: "ready", trigger: "spellCast" },
      },
      fills: [],
    });
    if (readiedRay.tag !== "resolved") {
      throw new Error("Expected target to ready Ray of Frost.");
    }
    const casterTurn = endTurn({
      state: readiedRay.state,
      actorId: spellTargetId,
    });
    if (casterTurn.tag !== "resolved") {
      throw new Error("Expected caster turn to resume.");
    }

    const subject = weaponAttackSubject(
      battleRuntimeSessionForTest({ ...initialState, state: casterTurn.state }),
      "Shortbow",
    );
    const target = requireResultHole(
      resolveBattleSubject({ state: casterTurn.state, subject, fills: [] }),
      "targetChoice",
    );
    const targetFill = attackTargetFill(target, spellCasterId, spellTargetId);
    const roll = requireResultHole(
      resolveBattleSubject({
        state: casterTurn.state,
        subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const rollFill = attackRollFill(roll, { total: 15, naturalD20: 10 });
    const ensnaring = withAttackHitEffectSpellUse({
      state: casterTurn.state,
      subject,
      fills: [targetFill, rollFill],
    });
    const save = requireResultHole(ensnaring.result, "savingThrowOutcome");
    const awaitingSpellCastReaction = resolveBattleSubject({
      state: casterTurn.state,
      subject,
      fills: [
        ...ensnaring.fills,
        savingThrowOutcomeFill(save, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    expect(awaitingSpellCastReaction).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        trigger: "spellCast",
        decisionHole: {
          kind: "interruptDecision",
          trigger: "spellCast",
        },
      },
    });
    if (awaitingSpellCastReaction.tag !== "needsHoles") {
      throw new Error("Expected Ensnaring Strike post-cast Ready window.");
    }
    expect(
      battleFrontierInterruptDecisionForState(awaitingSpellCastReaction.state),
    ).toMatchObject({
      trigger: "spellCast",
      choices: [
        expect.objectContaining({
          kind: "nestedProcedure",
          subject: expect.objectContaining({
            command: "releaseReadiedSpell",
            readiedSpellCasterId: spellTargetId,
          }),
        }),
      ],
    });
    const afterDecline = resolveBattleInterrupt({
      state: awaitingSpellCastReaction.state,
      fill: interruptDecisionFill(
        battleFrontierInterruptDecisionForState(
          awaitingSpellCastReaction.state,
        )!.decisionHole,
        { kind: "decline", responderId: spellTargetId },
      ),
    });
    expect(afterDecline).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "holes", holes: [{ kind: "rolledDice" }] },
    });
    if (afterDecline.tag !== "needsHoles") {
      throw new Error("Expected Ensnaring Strike damage roll frontier.");
    }
    expect(
      battleFrontierInterruptDecisionForState(afterDecline.state),
    ).toBeNull();
  });
  test("engine spell events do not guess whether a table-authored Ready trigger occurred", () => {
    const spell = spellRecord(ensnaringStrikeUnitId);
    const rayOfFrost = spellRecord(rayOfFrostUnitId);
    const initialState = spellBattle({
      preparedSpells: [spell],
      attack: zeroAbilityWeaponAttackWithSyntheticMastery("weapon_shortbow"),
      extraTargetIds: [ensnaringStrikeHelperId],
      targetSpellcasting: {
        spellcastingSource: {
          tag: "classSpellcasting",
          className: "wizard",
          abilityModifier: abilityModifier(3),
        },
        proficiencyBonus: proficiencyBonus(2),
        canCastSpells: true,
        cantrips: [rayOfFrost],
        preparedSpells: [],
        featurePreparedSpells: [],
        spellAccesses: [],
        spellbookRitualSpellAccesses: [],
        invocationSpellAccesses: [],
        spellSlots: [],
      },
    });
    const targetTurn = endTurn({
      state: initialState.state,
      actorId: spellCasterId,
    });
    if (targetTurn.tag !== "resolved") {
      throw new Error("Expected target turn to begin.");
    }
    const readiedSaveFailed = resolveBattleSubject({
      state: targetTurn.state,
      subject: {
        tag: "actionSpell",
        actorId: spellTargetId,
        procedureRef: requireCharacterSpellProcedureRefForTest(
          battleRuntimeSessionForTest({
            state: targetTurn.state,
            context: initialState.context,
          }),
          spellTargetId,
          cantripSpellInvocationRef(rayOfFrostUnitId, "spellAttackDamage"),
        ),
        mode: { tag: "ready", trigger: "saveFailed" },
      },
      fills: [],
    });
    if (readiedSaveFailed.tag !== "resolved") {
      throw new Error("Expected target to ready Ray of Frost.");
    }
    const helperTurn = endTurn({
      state: readiedSaveFailed.state,
      actorId: spellTargetId,
    });
    if (helperTurn.tag !== "resolved") {
      throw new Error("Expected helper turn to begin.");
    }
    const readySubject = {
      tag: "action" as const,
      actorId: ensnaringStrikeHelperId,
      action: "ready" as const,
    };
    const readyDeclaration = resolveBattleSubject({
      state: helperTurn.state,
      subject: readySubject,
      fills: [],
    });
    if (readyDeclaration.tag !== "needsHoles") {
      throw new Error("Expected helper Ready declaration hole.");
    }
    const readiedSpellCast = resolveBattleSubject({
      state: helperTurn.state,
      subject: readySubject,
      fills: [
        readyDeclarationFillForTest(
          battleResolutionHolesForTest(readyDeclaration)[0]!,
          "a spell is cast",
          { kind: "movement" },
        ),
      ],
    });
    if (readiedSpellCast.tag !== "resolved") {
      throw new Error("Expected helper to ready movement.");
    }
    const casterTurn = endTurn({
      state: readiedSpellCast.state,
      actorId: ensnaringStrikeHelperId,
    });
    if (casterTurn.tag !== "resolved") {
      throw new Error("Expected caster turn to resume.");
    }

    const subject = weaponAttackSubject(
      battleRuntimeSessionForTest({ ...initialState, state: casterTurn.state }),
      "Shortbow",
    );
    const target = requireResultHole(
      resolveBattleSubject({ state: casterTurn.state, subject, fills: [] }),
      "targetChoice",
    );
    const targetFill = attackTargetFill(target, spellCasterId, spellTargetId);
    const roll = requireResultHole(
      resolveBattleSubject({
        state: casterTurn.state,
        subject,
        fills: [targetFill],
      }),
      "attackRoll",
    );
    const rollFill = attackRollFill(roll, { total: 15, naturalD20: 10 });
    const ensnaring = withAttackHitEffectSpellUse({
      state: casterTurn.state,
      subject,
      fills: [targetFill, rollFill],
    });
    const save = requireResultHole(ensnaring.result, "savingThrowOutcome");
    const awaitingSaveFailedReaction = resolveBattleSubject({
      state: casterTurn.state,
      subject,
      fills: [
        ...ensnaring.fills,
        savingThrowOutcomeFill(save, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true as const,
          },
        ]),
      ],
    });
    if (awaitingSaveFailedReaction.tag !== "needsHoles") {
      throw new Error("Expected Ensnaring Strike save-failed reaction.");
    }
    const afterSaveFailedDecline = resolveBattleInterrupt({
      state: awaitingSaveFailedReaction.state,
      fill: interruptDecisionFill(
        battleFrontierInterruptDecisionForState(
          awaitingSaveFailedReaction.state,
        )!.decisionHole,
        { kind: "decline", responderId: spellTargetId },
      ),
    });
    expect(afterSaveFailedDecline).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "holes", holes: [{ kind: "rolledDice" }] },
      snapshot: {
        readiedResponses: {
          actionsOrMovements: [
            expect.objectContaining({ actorId: ensnaringStrikeHelperId }),
          ],
        },
      },
    });
    if (afterSaveFailedDecline.tag !== "needsHoles") {
      throw new Error("Expected Ensnaring Strike damage roll frontier.");
    }
    expect(
      battleFrontierInterruptDecisionForState(afterSaveFailedDecline.state),
    ).toBeNull();
  });
});

describe("Ensnaring Strike as a use in the hit's order", () => {
  /** The caster's Shortbow hit on the target, with Ensnaring Strike prepared. */
  function ensnaringHit(
    input: Omit<Parameters<typeof spellBattle>[0], "attack"> = {
      preparedSpells: [spellRecord(ensnaringStrikeUnitId)],
    },
  ) {
    const state = spellBattle({
      ...input,
      attack: zeroAbilityWeaponAttackWithSyntheticMastery("weapon_shortbow"),
    });
    const subject = weaponAttackSubject(state, "Shortbow");
    const targetFill = attackTargetFill(
      requireResultHole(
        resolveBattleSubject({ state: state.state, subject, fills: [] }),
        "targetChoice",
      ),
      spellCasterId,
      spellTargetId,
    );
    const rollFill = attackRollFill(
      requireResultHole(
        resolveBattleSubject({
          state: state.state,
          subject,
          fills: [targetFill],
        }),
        "attackRoll",
      ),
      { total: 15, naturalD20: 10 },
    );
    return { state, subject, fills: [targetFill, rollFill] };
  }

  /** The target's failed Strength save against Ensnaring Strike. */
  function failedSave(
    result: Parameters<typeof requireResultHole>[0],
  ): BattleFill {
    return savingThrowOutcomeFill(
      requireResultHole(result, "savingThrowOutcome"),
      [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }],
    );
  }

  /** The table's facts that the target sees the caster cast. */
  function counterspellFacts(
    state: ReturnType<typeof spellBattle>,
  ): BattleFill {
    return {
      kind: "targetSpatialFacts",
      holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
      spatialFacts: [counterspellSeesCasterFact(state)],
    };
  }

  /** The Counterspell window's decision, cast by the target or declined. */
  function counterspellDecision(
    window: Extract<
      ReturnType<typeof resolveBattleSubject>,
      { readonly tag: "needsHoles" }
    >,
    counter: boolean,
  ) {
    const decision = battleFrontierInterruptDecisionForState(window.state);
    if (decision?.trigger !== "spellCast") {
      throw new Error("Expected the window on Ensnaring Strike's casting.");
    }
    const choice = decision.choices.find(
      (candidate) =>
        candidate.kind === "nestedProcedure" &&
        candidate.subject.command === "castTriggeredReactionSpell",
    );
    if (
      choice?.kind !== "nestedProcedure" ||
      choice.subject.command !== "castTriggeredReactionSpell"
    ) {
      throw new Error("Expected Counterspell in the window.");
    }
    const decided = resolveBattleInterrupt({
      state: window.state,
      fill: interruptDecisionFill(
        decision.decisionHole,
        counter
          ? {
              kind: "resolve",
              responderId: spellTargetId,
              choice: {
                kind: "castTriggeredReactionSpell",
                procedureRef: choice.subject.procedureRef,
                fills: [
                  savingThrowOutcomeFill(
                    requireHole(choice.initialHoles, "savingThrowOutcome"),
                    [
                      {
                        targetId: spellCasterId,
                        succeeded: false,
                        withoutRoll: true,
                      },
                    ],
                  ),
                ],
              },
            }
          : { kind: "decline", responderId: spellTargetId },
      ),
    });
    if (decided.tag === "invalid") {
      throw new Error(`Expected the window decided: ${decided.message}`);
    }
    return decided;
  }

  function expectRestrained(state: BattleState, restrained: boolean): void {
    expect(
      withDerivedConditions(requireCombatant(state, spellTargetId)),
    ).toMatchObject({ conditions: expect.objectContaining({ restrained }) });
  }

  function expectSlotsExpended(state: BattleState, expended: number): void {
    const caster = requireCombatant(state, spellCasterId);
    if (
      caster.origin.kind !== "character" ||
      caster.origin.spellcasting === undefined
    ) {
      throw new Error("Expected the spellcasting caster.");
    }
    expect(
      caster.origin.spellcasting.spellSlots.map((slot) => slot.expended),
    ).toEqual([expended]);
  }

  test("its casting asks the table's facts and opens Counterspell's window; declined, the target saves and the hit's order goes on", () => {
    const hit = ensnaringHit({
      preparedSpells: [spellRecord(ensnaringStrikeUnitId)],
      targetSpellcasting: counterspellTargetSpellcasting(),
    });
    const ensnaring = withAttackHitEffectSpellUse({
      state: hit.state.state,
      subject: hit.subject,
      fills: hit.fills,
    });
    // spells.md Counterspell: its trigger is seeing the caster within 60
    // feet, a fact the table declares before the window opens.
    expect(ensnaring.result).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          {
            kind: "targetSpatialFacts",
            holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
            spellBeingCast: { casterId: spellCasterId },
          },
        ],
      },
    });
    const windowFills = [...ensnaring.fills, counterspellFacts(hit.state)];
    const castWindow = resolveBattleSubject({
      state: hit.state.state,
      subject: hit.subject,
      fills: windowFills,
    });
    expect(castWindow).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "interruptDecision", trigger: "spellCast" },
      snapshot: { turn: { bonusActionQuotaAvailable: true } },
    });
    if (castWindow.tag !== "needsHoles") {
      throw new Error("Expected the window on Ensnaring Strike's casting.");
    }
    const declined = counterspellDecision(castWindow, false);
    const savedFills = [...windowFills, failedSave(declined)];
    const damage = requireResultHole(
      resolveBattleSubject({
        state: declined.state,
        subject: hit.subject,
        fills: savedFills,
      }),
      "rolledDice",
    );
    const resolved = resolveBattleSubject({
      state: declined.state,
      subject: hit.subject,
      fills: [...savedFills, damageRollFillWithGroups(damage, [[3]])],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected the attack to resolve after the save.");
    }
    expectRestrained(resolved.state, true);
    expectSlotsExpended(resolved.state, 1);
  });

  test("an empty report sent before the hit doesn't answer Counterspell's question at the casting", () => {
    const hit = ensnaringHit({
      preparedSpells: [spellRecord(ensnaringStrikeUnitId)],
      targetSpellcasting: counterspellTargetSpellcasting(),
    });
    const ensnaring = withAttackHitEffectSpellUse({
      state: hit.state.state,
      subject: hit.subject,
      fills: hit.fills,
    });
    const [target, ...atTheHit] = ensnaring.fills;
    if (target === undefined) throw new Error("Expected the attack's target.");
    const asked = settleBattleRuntimeTransaction({
      session: battleRuntimeSessionForTest(hit.state),
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: hit.subject,
        fills: [
          target,
          {
            kind: "targetSpatialFacts",
            holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID,
            spatialFacts: [],
          },
          ...atTheHit,
        ],
      },
    });
    expect(asked).toMatchObject({
      tag: "needsHoles",
      resolution: {
        envelope: {
          frontier: {
            kind: "holes",
            holes: [{ holeId: ATTACK_HIT_SPELL_CAST_REACTION_FACTS_HOLE_ID }],
          },
        },
      },
    });
  });

  test("through a host, after the declined Counterspell window, the save and the damage each sent alone cast it once and end the attack", () => {
    const hit = ensnaringHit({
      preparedSpells: [spellRecord(ensnaringStrikeUnitId)],
      targetSpellcasting: counterspellTargetSpellcasting(),
    });
    const ensnaring = withAttackHitEffectSpellUse({
      state: hit.state.state,
      subject: hit.subject,
      fills: hit.fills,
    });
    const window = settleBattleRuntimeTransaction({
      session: battleRuntimeSessionForTest(hit.state),
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: hit.subject,
        fills: [...ensnaring.fills, counterspellFacts(hit.state)],
      },
    });
    if (window.tag !== "needsHoles") {
      throw new Error(`Expected the Counterspell window, got ${window.tag}.`);
    }
    const decision = battleFrontierInterruptDecisionForState(
      window.resolution.session.state,
    );
    if (decision === null) throw new Error("Expected the window's decision.");
    const declined = settleBattleRuntimeTransaction({
      session: window.resolution.session,
      transaction: window.transaction,
      operation: {
        kind: "interruptDecision",
        fill: interruptDecisionFill(decision.decisionHole, {
          kind: "decline",
          responderId: spellTargetId,
        }),
      },
    });
    // The host sends each new answer alone: the transaction holds the ones
    // before the window, and the casting runs once, with the last answer.
    const saved = settleBattleRuntimeTransaction({
      ...transactionNextAnswerForTest(declined),
      operation: {
        kind: "ordinarySubject",
        subject: hit.subject,
        fills: [
          savingThrowOutcomeFill(
            transactionHoleForTest(declined, "savingThrowOutcome"),
            [{ targetId: spellTargetId, succeeded: false, withoutRoll: true }],
          ),
        ],
      },
    });
    const settled = settleBattleRuntimeTransaction({
      ...transactionNextAnswerForTest(saved),
      operation: {
        kind: "ordinarySubject",
        subject: hit.subject,
        fills: [
          damageRollFillWithGroups(
            transactionHoleForTest(saved, "rolledDice"),
            [[3]],
          ),
        ],
      },
    });
    if (settled.tag !== "settled") {
      throw new Error(`Expected the attack to end, got ${settled.tag}.`);
    }
    expectRestrained(settled.session.state, true);
    expectSlotsExpended(settled.session.state, 1);
    expect(settled.session.state.currentTurnResources).toMatchObject({
      spellSlotUsesThisTurn: [
        { kind: "committed", combatantId: spellCasterId },
      ],
    });
  });

  test("countered, it wastes its Bonus Action, keeps its Spell Slot, and the target makes no save", () => {
    const hit = ensnaringHit({
      preparedSpells: [spellRecord(ensnaringStrikeUnitId)],
      targetSpellcasting: counterspellTargetSpellcasting(),
    });
    const ensnaring = withAttackHitEffectSpellUse({
      state: hit.state.state,
      subject: hit.subject,
      fills: hit.fills,
    });
    const windowFills = [...ensnaring.fills, counterspellFacts(hit.state)];
    const castWindow = resolveBattleSubject({
      state: hit.state.state,
      subject: hit.subject,
      fills: windowFills,
    });
    if (castWindow.tag !== "needsHoles") {
      throw new Error("Expected the window on Ensnaring Strike's casting.");
    }
    // spells.md Counterspell: "the spell dissipates with no effect, and the
    // action, Bonus Action, or Reaction used to cast it is wasted. If that
    // spell was cast with a spell slot, the slot isn't expended."
    const countered = counterspellDecision(castWindow, true);
    expect(countered).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "holes", holes: [{ kind: "rolledDice" }] },
      snapshot: { turn: { bonusActionQuotaAvailable: false } },
    });
    const damage = requireResultHole(countered, "rolledDice");
    const resolved = resolveBattleSubject({
      state: countered.state,
      subject: hit.subject,
      fills: [...windowFills, damageRollFillWithGroups(damage, [[3]])],
    });
    if (resolved.tag !== "resolved") {
      throw new Error("Expected the attack to resolve without the spell.");
    }
    expectRestrained(resolved.state, false);
    expectSlotsExpended(resolved.state, 0);
    expect(
      requireCombatant(resolved.state, spellCasterId).concentration,
    ).toBeNull();
  });

  /**
   * The hit's order with the attack's damage first, its damage dealt: the
   * fills up to Ensnaring Strike's decision, and the result asking it.
   */
  function ensnaringAfterTheDamage(hit: ReturnType<typeof ensnaringHit>) {
    const order = requireResultHole(
      resolveBattleSubject({
        state: hit.state.state,
        subject: hit.subject,
        fills: hit.fills,
      }),
      "simultaneousEffectOrder",
    );
    const ordered = [
      ...hit.fills,
      simultaneousEffectOrderFill(order, [
        "The attack's damage",
        ATTACK_HIT_EFFECT_SPELL_USE_LABEL,
      ]),
    ];
    const damage = requireResultHole(
      resolveBattleSubject({
        state: hit.state.state,
        subject: hit.subject,
        fills: ordered,
      }),
      "rolledDice",
    );
    const damaged = [...ordered, damageRollFillWithGroups(damage, [[3]])];
    const decision = requireResultHole(
      resolveBattleSubject({
        state: hit.state.state,
        subject: hit.subject,
        fills: damaged,
      }),
      "triggeredUseDecision",
    );
    return [...damaged, triggeredUseDecisionFill(decision, "use")];
  }

  test("ordered after the attack's damage, it is cast once the damage is dealt", () => {
    const hit = ensnaringHit();
    const fills = ensnaringAfterTheDamage(hit);
    const afterSave = resolveBattleSubject({
      state: hit.state.state,
      subject: hit.subject,
      fills: [
        ...fills,
        failedSave(
          resolveBattleSubject({
            state: hit.state.state,
            subject: hit.subject,
            fills,
          }),
        ),
      ],
    });
    if (afterSave.tag !== "resolved") {
      throw new Error("Expected the hit's order to end after the save.");
    }
    expectRestrained(afterSave.state, true);
    expect(requireCombatant(afterSave.state, spellTargetId).hp).toBe(Hp(9));
  });

  test.each([
    { counter: false, restrained: true, expended: 1 },
    { counter: true, restrained: false, expended: 0 },
  ])(
    "ordered after the damage, its casting's window resumes the work after the damage (countered: $counter)",
    ({ counter, restrained, expended }) => {
      const hit = ensnaringHit({
        preparedSpells: [spellRecord(ensnaringStrikeUnitId)],
        targetSpellcasting: counterspellTargetSpellcasting(),
      });
      const fills = [
        ...ensnaringAfterTheDamage(hit),
        counterspellFacts(hit.state),
      ];
      const castWindow = resolveBattleSubject({
        state: hit.state.state,
        subject: hit.subject,
        fills,
      });
      if (castWindow.tag !== "needsHoles") {
        throw new Error("Expected the window on Ensnaring Strike's casting.");
      }
      const decided = counterspellDecision(castWindow, counter);
      const resolved = counter
        ? decided
        : resolveBattleSubject({
            state: decided.state,
            subject: hit.subject,
            fills: [...fills, failedSave(decided)],
          });
      if (resolved.tag !== "resolved") {
        throw new Error("Expected the hit's order to end.");
      }
      expectRestrained(resolved.state, restrained);
      expectSlotsExpended(resolved.state, expended);
    },
  );

  /** The caster's Longsword hit, with Ensnaring Strike and Searing Smite prepared. */
  function twoSpellsHit(
    targetSpellcasting?: Parameters<
      typeof spellBattle
    >[0]["targetSpellcasting"],
  ) {
    const state = spellBattle({
      ...(targetSpellcasting === undefined ? {} : { targetSpellcasting }),
      preparedSpells: [
        spellRecord(ensnaringStrikeUnitId),
        spellRecord(searingSmiteUnitId),
      ],
      spellSlots: [{ spellLevel: 1, count: 2 }],
      attack: zeroAbilityWeaponAttack("weapon_longsword"),
    });
    const subject = weaponAttackSubject(state, "Longsword");
    const targetFill = attackTargetFill(
      requireResultHole(
        resolveBattleSubject({ state: state.state, subject, fills: [] }),
        "targetChoice",
      ),
      spellCasterId,
      spellTargetId,
    );
    const rollFill = attackRollFill(
      requireResultHole(
        resolveBattleSubject({
          state: state.state,
          subject,
          fills: [targetFill],
        }),
        "attackRoll",
      ),
      { total: 15, naturalD20: 10 },
    );
    return { state, subject, fills: [targetFill, rollFill] };
  }

  test("a hit takes only one spell cast with the attacker's one Bonus Action", () => {
    const { state, subject, fills } = twoSpellsHit();
    const ensnaring = withAttackHitEffectSpellUse({
      state: state.state,
      subject,
      fills,
    });
    const ensnared = [...ensnaring.fills, failedSave(ensnaring.result)];
    const atDamage = resolveBattleSubject({
      state: state.state,
      subject,
      fills: ensnared,
    });
    // The smite was offered with the hit, before Ensnaring Strike spent the
    // turn's one Bonus Action that its casting also needs.
    const [smite] = attackDamageSpellUseHoles(atDamage);
    if (smite === undefined) {
      throw new Error("Expected Searing Smite offered with the damage.");
    }
    expect(
      resolveBattleSubject({
        state: state.state,
        subject,
        fills: [...ensnared, triggeredUseDecisionFill(smite, "use")],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A hit can take only one spell cast with the attacker's one Bonus Action.",
    });
  });
  /**
   * The Longsword hit with the attack's damage first, Ensnaring Strike after
   * it, and the target's Hellish Rebuke window on the damage declined: the
   * fills (`smite`: Searing Smite taken with the damage) and the battle the
   * uses after the damage resume on, asking Ensnaring Strike's decision.
   */
  function ensnaringAfterARebukeWindow(smite: boolean) {
    const { state, subject, fills } = twoSpellsHit({
      ...counterspellTargetSpellcasting(),
      // Counterspell only when no smite is cast before the window on the
      // damage, whose casting would otherwise open Counterspell's window.
      preparedSpells: [
        spellRecord(hellishRebukeUnitId),
        ...(smite ? [] : [spellRecord("counterspell")]),
      ],
      spellSlots: [
        { spellLevel: 1, count: 1 },
        { spellLevel: 3, count: 1 },
      ],
    });
    const [targetFill, ...rest] = fills;
    if (targetFill?.kind !== "targetChoice") {
      throw new Error("Expected the attack's target fill.");
    }
    // The target sees the caster: its Hellish Rebuke opens a Reaction window
    // on the damage, so the uses after it resume once the window is done.
    const hit = [
      {
        ...targetFill,
        spatialFacts: [
          ...(targetFill.spatialFacts ?? []),
          ...damageSourceFactsAsAsked(
            requireResultHole(
              resolveBattleSubject({ state: state.state, subject, fills: [] }),
              "targetChoice",
            ),
            {
              nearSourceId: spellCasterId,
              reactorIds: [spellTargetId],
              reactorSeesSource: true,
            },
          ),
        ],
      },
      ...rest,
    ];
    const order = requireResultHole(
      resolveBattleSubject({ state: state.state, subject, fills: hit }),
      "simultaneousEffectOrder",
    );
    const ordered = [
      ...hit,
      simultaneousEffectOrderFill(order, [
        "The attack's damage",
        ATTACK_HIT_EFFECT_SPELL_USE_LABEL,
      ]),
    ];
    const [smiteHole] = attackDamageSpellUseHoles(
      resolveBattleSubject({ state: state.state, subject, fills: ordered }),
    );
    if (smiteHole === undefined) {
      throw new Error("Expected Searing Smite offered with the damage.");
    }
    const smitten = [
      ...ordered,
      triggeredUseDecisionFill(smiteHole, smite ? "use" : "decline"),
    ];
    const damage = requireResultHole(
      resolveBattleSubject({ state: state.state, subject, fills: smitten }),
      "rolledDice",
    );
    const damaged = [
      ...smitten,
      damageRollFillWithGroups(damage, smite ? [[3], [1]] : [[3]]),
    ];
    const rebukeWindow = resolveBattleSubject({
      state: state.state,
      subject,
      fills: damaged,
    });
    if (rebukeWindow.tag !== "needsHoles") {
      throw new Error("Expected the Reaction window on the damage.");
    }
    const declined = resolveBattleInterrupt({
      state: rebukeWindow.state,
      fill: interruptDecisionFill(
        requireHole(
          battleResolutionHolesForTest(rebukeWindow),
          "interruptDecision",
        ),
        { kind: "decline", responderId: spellTargetId },
      ),
    });
    const decision = requireResultHole(declined, "triggeredUseDecision");
    if (declined.tag === "invalid") {
      throw new Error("Expected the Reaction window declined.");
    }
    return {
      state,
      subject,
      damaged,
      rebukeWindow,
      declined,
      decision,
      smiteRef: smiteHole.useRef,
    };
  }

  test("ordered after the damage, once a smite cast with the damage spent the Bonus Action, it is refused before its casting begins", () => {
    const { subject, damaged, declined, decision } =
      ensnaringAfterARebukeWindow(true);
    expect(
      resolveBattleSubject({
        state: declined.state,
        subject,
        fills: [...damaged, triggeredUseDecisionFill(decision, "use")],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A hit can take only one spell cast with the attacker's one Bonus Action.",
    });
  });

  test("ordered after the damage, once a spell in a Reaction window expended this turn's Spell Slot, it is refused for that Spell Slot", () => {
    const { subject, damaged, declined, decision } =
      ensnaringAfterARebukeWindow(false);
    // The attacker cast a spell with a Spell Slot in the window on the damage
    // (Counterspell on Hellish Rebuke, say): its Bonus Action is still free.
    const slotSpent = {
      ...declined.state,
      currentTurnResources: Result.getOrThrow(
        markSpellSlotExpendedThisTurn(
          declined.state.currentTurnResources,
          spellCasterId,
        ),
      ),
    };
    expect(
      resolveBattleSubject({
        state: slotSpent,
        subject,
        fills: [...damaged, triggeredUseDecisionFill(decision, "use")],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "The attacker already expended a Spell Slot to cast a spell this turn.",
    });
  });

  test("ordered after the damage, once its Spell Slot is gone, it is refused for that slot", () => {
    const { subject, damaged, declined, decision } =
      ensnaringAfterARebukeWindow(false);
    const slotsGone = structuredClone(declined.state);
    const attacker = requireCombatant(slotsGone, spellCasterId);
    if (attacker.origin.kind !== "character") {
      throw new Error("Expected the attacker to be a character.");
    }
    for (const slot of attacker.origin.spellcasting?.spellSlots ?? []) {
      Reflect.set(slot, "expended", slot.count);
    }
    expect(
      resolveBattleSubject({
        state: slotsGone,
        subject,
        fills: [...damaged, triggeredUseDecisionFill(decision, "use")],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "The spell's Spell Slot or use is no longer available.",
    });
  });

  test("resumed after the damage, the work refuses to resume within a casting of a spell the hit did not offer to cast on the creature hit", () => {
    const { rebukeWindow, smiteRef } = ensnaringAfterARebukeWindow(true);
    // A saved window whose work after the damage resumes within the smite's
    // casting, a spell cast with the damage, not after it.
    const forged = structuredClone(rebukeWindow.state);
    const work = forged.interruptStack.flatMap((entry) =>
      entry.kind === "interruptCheckpoint" &&
      "hitUsesAfterDamage" in entry.frame.continuation &&
      entry.frame.continuation.hitUsesAfterDamage !== undefined
        ? [entry.frame.continuation.hitUsesAfterDamage]
        : [],
    )[0];
    if (work === undefined) {
      throw new Error("Expected the hit's work after the damage.");
    }
    Reflect.set(work, "resumeAfter", {
      kind: "spellCastUse",
      useRef: smiteRef,
      step: "castWindowClosed",
    });
    expect(
      resolveBattleInterrupt({
        state: forged,
        fill: interruptDecisionFill(
          requireHole(
            battleResolutionHolesForTest(rebukeWindow),
            "interruptDecision",
          ),
          { kind: "decline", responderId: spellTargetId },
        ),
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "The hit's work after its damage resumes within a spell's casting the hit did not offer.",
    });
  });

  test("resumed after the damage, its casting's Reaction facts are taken once", () => {
    const { state, subject, damaged, declined, decision } =
      ensnaringAfterARebukeWindow(false);
    expect(
      resolveBattleSubject({
        state: declined.state,
        subject,
        fills: [
          ...damaged,
          triggeredUseDecisionFill(decision, "use"),
          counterspellFacts(state),
          counterspellFacts(state),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "The Reaction facts for a spell cast at the hit were filled twice.",
    });
  });
});
