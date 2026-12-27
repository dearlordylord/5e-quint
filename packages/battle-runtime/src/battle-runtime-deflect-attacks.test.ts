import { finiteConcentrationForTest } from "./finite-concentration.test-support.ts";
import { isSaveGatedConditionWithRepeatEffect } from "./battle-reducer/staged-condition-repeat-save.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import {
  requireCharacterUnitProcedureRefForTest,
  requireCharacterSpellProcedureRefForTest,
  battleStateWithAllocatedEffectForTest,
  startBattleRight,
  startBattleSessionRight,
  requireResolved,
  goblinAttackSubject,
  attackInitialTargetHole,
  attackRollHoleAfterTarget,
  requireHole,
  findHole,
  targetFill,
  unitFeatureDecisionFill,
  attackRollFill,
  interruptDecisionFill,
  savingThrowOutcomeFill,
  damageRollFill,
  damageRollFillWithGroups,
  characterBattleFeatureInitForTest,
  characterSeed,
  statBlockCreatureInit,
  resistantSkeletonCreatureInit,
  rageResource,
  reactionModifierUnitRefWithProfile,
  monkDeflectAttacksFocusResource,
  goblinScimitarHitReactionSetup,
  reactionModifierChoice,
  reactionModifierReductionRollFill,
  fighterId,
  goblinId,
  skeletonId,
  unitLibrary,
  ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
  battleId,
  combatantId,
  battleFrontierInterruptDecisionForState,
  battleProcedureExecutionRefForTest,
  battleReactionRollOrDamageReductionSupportForUnit,
  battleUnitSupportProfilesForUnit,
  endTurn,
  Hp,
  resolveBattleInterrupt,
  resolveBattleSubject,
  spellSlotInvocationRef,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { classLevel, damageAmount } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import type { BattleFill, BattleSubject } from "./consumer-protocol.ts";
import { BattleHoleIdSchema } from "./identity.ts";
import type { BattleReactionModifierChoice } from "./battle-state-execution.ts";
import {
  reactionModifierReductionRoll,
  reactionReductionResourceDieRollTotal,
} from "./battle-reducer/reaction-modifiers.ts";
import {
  saveGatedConditionWithRepeatDurationTicks,
  saveGatedConditionWithRepeatUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

describe("battle runtime: Deflect Attacks", () => {
  test("reaction reduction helpers enforce flat and resource-die totals", () => {
    const halfDamage = {
      kind: "attackDamageReduction",
      procedureRef: battleProcedureExecutionRefForTest("half-damage"),
      reduction: { kind: "halfDamage" },
    } satisfies BattleReactionModifierChoice;
    const fallDamage = {
      kind: "fallDamageReduction",
      procedureRef: battleProcedureExecutionRefForTest("fall-damage"),
      reduction: { kind: "flat", amount: damageAmount(7) },
    } satisfies BattleReactionModifierChoice;

    expect(reactionModifierReductionRoll(halfDamage, [])).toEqual({
      tag: "ok",
      value: 0,
    });
    expect(reactionModifierReductionRoll(fallDamage, [])).toEqual({
      tag: "ok",
      value: 7,
    });
    expect(
      reactionReductionResourceDieRollTotal({
        reduction: { dice: 1, dieSize: 6, flatModifier: 2 },
        rollTotal: 1,
      }),
    ).toEqual({ tag: "ok", value: 3 });
    expect(
      reactionReductionResourceDieRollTotal({
        reduction: { dice: 1, dieSize: 6, flatModifier: 2 },
        rollTotal: 0,
      }),
    ).toMatchObject({ tag: "invalid" });
  });

  test("Deflect Attacks redirect support comes from authored mechanics", () => {
    const unit = unitLibrary.requireUnit("monk_deflect_attacks");

    expect(battleReactionRollOrDamageReductionSupportForUnit(unit)).toBe(
      "attackDamageReductionZeroDamageRedirect",
    );
    expect(battleUnitSupportProfilesForUnit({ unit })).toEqual(
      Result.succeed([
        ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
      ]),
    );
  });

  test("Deflect Attacks asks for redirect facts after reducing attack damage to 0", () => {
    const unit = unitLibrary.requireUnit("monk_deflect_attacks");
    const state = startBattleRight({
      battleId: battleId("battle-deflect-attacks-redirect-holes"),
      combatants: [
        statBlockCreatureInit({ initiative: 20 }),
        resistantSkeletonCreatureInit({ initiative: 15 }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Monk",
          initiative: 10,
          classLevels: [{ className: "monk", level: 3 }],
          attack: null,
          resources: [monkDeflectAttacksFocusResource()],
          unitFeatures: [
            characterBattleFeatureInitForTest(unit, [
              { className: "monk", level: classLevel(3) },
            ]),
          ],
          characterUnitRefs: [
            reactionModifierUnitRefWithProfile(
              unit.id,
              ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
            ),
          ],
        }),
      ],
    });
    const setup = goblinScimitarHitReactionSetup(state);
    if (setup.result.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks Reaction window.");
    }
    const choice = reactionModifierChoice(
      battleFrontierInterruptDecisionForState(setup.result.state)!.choices,
      unit.id,
      "attackDamageReduction",
    );
    const afterReaction = resolveBattleInterrupt({
      state: setup.result.state,
      fill: interruptDecisionFill(
        findHole(
          battleResolutionHolesForTest(setup.result),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "attackDamageReduction",
            fills: [reactionModifierReductionRollFill(choice, 10)],
          },
        },
      ),
    });
    if (afterReaction.tag !== "needsHoles") {
      throw new Error("Expected attack damage roll.");
    }
    const damage = requireHole(afterReaction, "rolledDice");
    const awaitingRedirect = resolveBattleSubject({
      state: afterReaction.state,
      subject: setup.subject,
      fills: [...setup.prefixFills, damageRollFill(damage, 6)],
    });

    expect(awaitingRedirect).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [{ kind: "unitFeatureDecision", choices: ["use", "decline"] }],
      },
    });
    const decision = requireHole(awaitingRedirect, "unitFeatureDecision");
    const declined = resolveBattleSubject({
      state: afterReaction.state,
      subject: setup.subject,
      fills: [
        ...setup.prefixFills,
        damageRollFill(damage, 6),
        unitFeatureDecisionFill(decision, "decline"),
      ],
    });
    if (declined.tag !== "resolved")
      throw new Error("Expected the reduced hit to settle.");
    const monk = declined.state.combatants.get(fighterId);
    if (monk?.origin.kind !== "character")
      throw new Error("Expected the Monk.");
    expect(monk.hp).toBe(Hp(12));
    expect(monk.reactionAvailable).toBe(false);
    expect(
      monk.origin.resources.find(
        (resource) =>
          resource.resourcePoolRef === redirectResourcePoolRef(choice),
      )?.usesRemaining,
    ).toBe(3);
  });

  test("Deflect Attacks does not redirect when Resistance alone lowers reduced damage to 0", () => {
    const unit = unitLibrary.requireUnit("monk_deflect_attacks");
    const session = startBattleSessionRight({
      battleId: battleId("battle-deflect-attacks-redirect-pre-resistance"),
      combatants: [
        characterSeed({
          combatantId: fighterId,
          displayName: "Raging Monk",
          initiative: 20,
          classLevels: [
            { className: "monk", level: 3 },
            { className: "barbarian", level: 1 },
          ],
          attack: null,
          resources: [monkDeflectAttacksFocusResource(), rageResource()],
          unitFeatures: [
            characterBattleFeatureInitForTest(unit, [
              { className: "monk", level: classLevel(3) },
              { className: "barbarian", level: classLevel(1) },
            ]),
          ],
          characterUnitRefs: [
            reactionModifierUnitRefWithProfile(
              unit.id,
              ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
            ),
          ],
        }),
        statBlockCreatureInit({ initiative: 10 }),
        resistantSkeletonCreatureInit({ initiative: 5 }),
      ],
    });
    const raging = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: {
          tag: "unitFeature",
          actorId: fighterId,
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "barbarian_rage",
          ),
        },
        fills: [],
      }),
    );
    const goblinTurn = requireResolved(
      endTurn({ state: raging.state, actorId: fighterId }),
    ).state;
    const setup = goblinScimitarHitReactionSetup(goblinTurn);
    if (setup.result.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks Reaction window.");
    }
    const choice = reactionModifierChoice(
      battleFrontierInterruptDecisionForState(setup.result.state)!.choices,
      unit.id,
      "attackDamageReduction",
    );
    const afterReaction = resolveBattleInterrupt({
      state: setup.result.state,
      fill: interruptDecisionFill(
        findHole(
          battleResolutionHolesForTest(setup.result),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "attackDamageReduction",
            fills: [reactionModifierReductionRollFill(choice, 4)],
          },
        },
      ),
    });
    if (afterReaction.tag !== "needsHoles") {
      throw new Error("Expected attack damage roll.");
    }
    const damage = requireHole(afterReaction, "rolledDice");
    const resolved = resolveBattleSubject({
      state: afterReaction.state,
      subject: setup.subject,
      fills: [...setup.prefixFills, damageRollFill(damage, 6)],
    });

    if (resolved.tag !== "resolved") {
      throw new Error(`Expected resolved, got ${resolved.tag}.`);
    }
    expect(resolved.state.combatants.get(fighterId)?.hp).toBe(Hp(12));
    const monk = resolved.state.combatants.get(fighterId);
    if (monk?.origin.kind !== "character") {
      throw new Error("Expected character Monk.");
    }
    expect(
      monk.origin.resources.find(
        (resource) =>
          resource.resourcePoolRef === redirectResourcePoolRef(choice),
      )?.usesRemaining,
    ).toBe(3);
  });

  test("Deflect Attacks spends a Focus Point and deals same-type redirected damage on a failed save", () => {
    const unit = unitLibrary.requireUnit("monk_deflect_attacks");
    const state = startBattleRight({
      battleId: battleId("battle-deflect-attacks-redirect-damage"),
      combatants: [
        statBlockCreatureInit({ initiative: 20 }),
        resistantSkeletonCreatureInit({ initiative: 15 }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Monk",
          initiative: 10,
          classLevels: [{ className: "monk", level: 3 }],
          attack: null,
          resources: [monkDeflectAttacksFocusResource()],
          unitFeatures: [
            characterBattleFeatureInitForTest(unit, [
              { className: "monk", level: classLevel(3) },
            ]),
          ],
          characterUnitRefs: [
            reactionModifierUnitRefWithProfile(
              unit.id,
              ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
            ),
          ],
        }),
      ],
    });
    const setup = goblinScimitarHitReactionSetup(state);
    if (setup.result.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks Reaction window.");
    }
    const choice = reactionModifierChoice(
      battleFrontierInterruptDecisionForState(setup.result.state)!.choices,
      unit.id,
      "attackDamageReduction",
    );
    const afterReaction = resolveBattleInterrupt({
      state: setup.result.state,
      fill: interruptDecisionFill(
        findHole(
          battleResolutionHolesForTest(setup.result),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "attackDamageReduction",
            fills: [reactionModifierReductionRollFill(choice, 10)],
          },
        },
      ),
    });
    if (afterReaction.tag !== "needsHoles") {
      throw new Error("Expected attack damage roll.");
    }
    const damage = requireHole(afterReaction, "rolledDice");
    const awaitingRedirect = resolveBattleSubject({
      state: afterReaction.state,
      subject: setup.subject,
      fills: [...setup.prefixFills, damageRollFill(damage, 6)],
    });
    if (awaitingRedirect.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks redirect holes.");
    }
    const {
      target,
      save,
      damage: redirectDamage,
    } = meleeRedirectInputs(awaitingRedirect, setup.subject, [
      ...setup.prefixFills,
      damageRollFill(damage, 6),
    ]);
    const redirectSaveFill = savingThrowOutcomeFill(save, [
      { targetId: skeletonId, succeeded: false, withoutRoll: true },
    ]);
    expect("area" in redirectSaveFill.value).toBe(false);
    const resolved = resolveBattleSubject({
      state: awaitingRedirect.state,
      subject: setup.subject,
      fills: [
        ...setup.prefixFills,
        damageRollFill(damage, 6),
        target,
        redirectSaveFill,
        damageRollFillWithGroups(redirectDamage, [[5, 5]]),
      ],
    });

    if (resolved.tag !== "resolved") throw new Error("Expected resolved.");
    expect(resolved.state.combatants.get(fighterId)?.hp).toBe(Hp(12));
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(8));
    const monk = resolved.state.combatants.get(fighterId);
    if (monk?.origin.kind !== "character") {
      throw new Error("Expected character Monk.");
    }
    expect(
      monk.origin.resources.find(
        (resource) =>
          resource.resourcePoolRef === redirectResourcePoolRef(choice),
      )?.usesRemaining,
    ).toBe(2);
  });

  // spells.md, "Resistance": "When the creature takes damage of the chosen
  // type before the spell ends, the creature reduces the total damage taken by
  // 1d4." "Ray of Enfeeblement": "it also subtracts 1d8 from all its damage
  // rolls".
  test("Deflect Attacks lowers the redirected damage by the Monk's Ray of Enfeeblement die and the target's Resistance die", () => {
    const { attack, attackFills, subject } = loweredRedirect({
      monkResists: false,
      deflectRoll: 10,
    });
    const awaitingRedirect = attack([]);
    if (awaitingRedirect.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks redirect holes.");
    }
    const { target, failedSave, damage } = meleeRedirectInputs(
      awaitingRedirect,
      subject,
      attackFills,
    );
    const resolve = (dice: readonly BattleFill[]) =>
      attack([
        target,
        failedSave,
        damageRollFillWithGroups(damage, [[5, 5]]),
        ...dice,
      ]);
    const asked = (dice: readonly BattleFill[]) => {
      const result = resolve(dice);
      if (result.tag !== "needsHoles") throw new Error(result.tag);
      return requireHole(result, "rolledDice");
    };

    const penalty = asked([]);
    expect(penalty.label).toBe("Source damage roll penalty (1d8)");
    const ray = damageRollFillWithGroups(penalty, [[2]]);
    const reduction = asked([ray]);
    expect(reduction.label).toBe("Resistance damage reduction (1d4)");
    for (const wrong of [
      [ray, ray, damageRollFillWithGroups(reduction, [[3]])],
      [ray, damageRollFillWithGroups(reduction, [[5]])],
    ]) {
      expect(resolve(wrong)).toMatchObject({ tag: "invalid" });
    }
    const resolved = resolve([ray, damageRollFillWithGroups(reduction, [[3]])]);

    if (resolved.tag !== "resolved") throw new Error("Expected resolved.");
    // 5 + 5 less 2 is 8, less 3 is 5, and the Skeleton resists Slashing: 2.
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(11));
    expect(
      resolved.state.combatants
        .get(skeletonId)
        ?.activeEffects.find(({ kind }) => kind === "spellDamageReduction"),
    ).toMatchObject({ usedThisTurn: true });
  });

  test("Deflect Attacks takes the Monk's and the target's Resistance dice by their questions, in either order", () => {
    const { attack, attackFills, subject } = loweredRedirect({
      monkResists: true,
      deflectRoll: 1,
    });
    const struck = attack([]);
    if (struck.tag !== "needsHoles") throw new Error(struck.tag);
    const monkQuestion = requireHole(struck, "rolledDice");
    expect(monkQuestion.label).toBe("Resistance damage reduction (1d4)");
    // The Monk's die takes the rest of the damage away, so it can redirect.
    const monkDie = damageRollFillWithGroups(monkQuestion, [[4]]);
    const awaitingRedirect = attack([monkDie]);
    if (awaitingRedirect.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks redirect holes.");
    }
    const { target, failedSave, damage } = meleeRedirectInputs(
      awaitingRedirect,
      subject,
      [...attackFills, monkDie],
    );
    const redirected = (dice: readonly BattleFill[]) =>
      attack([
        target,
        failedSave,
        damageRollFillWithGroups(damage, [[5, 5]]),
        ...dice,
      ]);
    const asked = (dice: readonly BattleFill[]) => {
      const result = redirected(dice);
      if (result.tag !== "needsHoles") throw new Error(result.tag);
      return requireHole(result, "rolledDice");
    };
    const ray = damageRollFillWithGroups(asked([monkDie]), [[2]]);
    const skeletonQuestion = asked([monkDie, ray]);
    expect(skeletonQuestion.label).toBe("Resistance damage reduction (1d4)");
    const skeletonDie = damageRollFillWithGroups(skeletonQuestion, [[3]]);

    const stray = {
      ...monkDie,
      holeId: BattleHoleIdSchema.make(`${monkDie.holeId}:stray`),
    };
    expect(redirected([stray, ray, skeletonDie])).toMatchObject({
      tag: "invalid",
    });
    for (const dice of [
      [monkDie, ray, skeletonDie],
      [skeletonDie, ray, monkDie],
    ]) {
      const resolved = redirected(dice);
      if (resolved.tag !== "resolved") throw new Error(resolved.tag);
      const monk = resolved.state.combatants.get(fighterId);
      const skeleton = resolved.state.combatants.get(skeletonId);
      // 5 + 5 less 2 is 8, less 3 is 5, and the Skeleton resists Slashing: 2.
      expect(skeleton?.hp).toBe(Hp(11));
      for (const warded of [monk, skeleton]) {
        expect(
          warded?.activeEffects.find(
            ({ kind }) => kind === "spellDamageReduction",
          ),
        ).toMatchObject({ usedThisTurn: true });
      }
    }
  });

  test("Deflect Attacks refuses a lowering die that no question asked for", () => {
    const { attack, attackFills, subject } = loweredRedirect({
      monkResists: false,
      deflectRoll: 10,
    });
    const awaitingRedirect = attack([]);
    if (awaitingRedirect.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks redirect holes.");
    }
    const { target, save, failedSave, damage } = meleeRedirectInputs(
      awaitingRedirect,
      subject,
      attackFills,
    );
    const rolled = damageRollFillWithGroups(damage, [[5, 5]]);
    const asked = attack([target, failedSave, rolled]);
    if (asked.tag !== "needsHoles") throw new Error(asked.tag);
    const ray = damageRollFillWithGroups(requireHole(asked, "rolledDice"), [
      [2],
    ]);
    const decline = unitFeatureDecisionFill(
      requireHole(awaitingRedirect, "unitFeatureDecision"),
      "decline",
    );
    const saved = savingThrowOutcomeFill(save, [
      { targetId: skeletonId, succeeded: true, withoutRoll: true },
    ]);
    const askedReduction = attack([target, failedSave, rolled, ray]);
    if (askedReduction.tag !== "needsHoles") {
      throw new Error(askedReduction.tag);
    }
    const reduction = damageRollFillWithGroups(
      requireHole(askedReduction, "rolledDice"),
      [[3]],
    );
    const mismatch = {
      tag: "invalid",
      message: "A die that lowers the damage doesn't match its question.",
    };
    // A declined or saved-against redirect deals nothing.
    expect(attack([decline])).toMatchObject({ tag: "resolved" });
    expect(attack([decline, ray])).toMatchObject(mismatch);
    expect(attack([target, saved])).toMatchObject({ tag: "resolved" });
    expect(attack([target, saved, ray])).toMatchObject(mismatch);
    // A second Resistance die needs a redirect target.
    const second = {
      ...reduction,
      holeId: BattleHoleIdSchema.make(`${reduction.holeId}:stray`),
    };
    expect(attack([reduction, second])).toMatchObject(mismatch);
    // A second Ray of Enfeeblement die for the same redirected damage.
    const strayRay = {
      ...ray,
      holeId: BattleHoleIdSchema.make(
        ray.holeId.replace("penalty-roll:", "penalty-roll:stray-"),
      ),
    };
    expect(
      attack([target, failedSave, rolled, strayRay, ray, reduction]),
    ).toMatchObject(mismatch);
    // A reduction that leaves damage offers no redirect.
    const partly = loweredRedirect({ monkResists: false, deflectRoll: 1 });
    const kept = loweredRedirect({ monkResists: false, deflectRoll: 1 });
    expect(partly.attack([]).tag).toBe("resolved");
    expect(kept.attack([ray])).toMatchObject({ tag: "invalid" });
  });

  test("positive redirected damage requires and resolves a condition damage repeat save", () => {
    const unit = unitLibrary.requireUnit("monk_deflect_attacks");
    const laughterSourceId = combatantId("deflect-attacks-condition-source");
    const session = startBattleSessionRight({
      battleId: battleId("battle-deflect-attacks-redirect-repeat-save"),
      combatants: [
        statBlockCreatureInit({ initiative: 20 }),
        resistantSkeletonCreatureInit({ initiative: 15 }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Monk",
          initiative: 10,
          classLevels: [{ className: "monk", level: 3 }],
          attack: null,
          resources: [monkDeflectAttacksFocusResource()],
          unitFeatures: [
            characterBattleFeatureInitForTest(unit, [
              { className: "monk", level: classLevel(3) },
            ]),
          ],
          characterUnitRefs: [
            reactionModifierUnitRefWithProfile(
              unit.id,
              ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
            ),
          ],
        }),
        characterSeed({
          combatantId: laughterSourceId,
          displayName: "Condition Source",
          initiative: 5,
          classLevels: [{ className: "wizard", level: 1 }],
          attack: null,
          spellcasting: wizardSpellcasting({
            preparedSpells: [spellRecord(saveGatedConditionWithRepeatUnitId)],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
      ],
    });
    const sourceProcedureRef = requireCharacterSpellProcedureRefForTest(
      session,
      laughterSourceId,
      spellSlotInvocationRef(
        saveGatedConditionWithRepeatUnitId,
        1,
        "saveGatedConditionWithRepeat",
      ),
    );
    const laughterSource = session.state.combatants.get(laughterSourceId);
    if (laughterSource === undefined) {
      throw new Error("Expected admitted condition source.");
    }
    const state = battleStateWithAllocatedEffectForTest({
      state: {
        ...session.state,
        combatants: new Map(session.state.combatants).set(laughterSourceId, {
          ...laughterSource,
          concentration: {
            sourceProcedureRef,
            effectKind: "spellEffect",
          },
        }),
      },
      ownerId: skeletonId,
      effect: {
        kind: "condition",
        sourceProcedureRef,
        sourceCombatantId: laughterSourceId,
        expiresAt: {
          kind: "concentration",
          combatantId: laughterSourceId,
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
    const setup = goblinScimitarHitReactionSetup(state);
    if (setup.result.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks Reaction window.");
    }
    const choice = reactionModifierChoice(
      battleFrontierInterruptDecisionForState(setup.result.state)!.choices,
      unit.id,
      "attackDamageReduction",
    );
    const afterReaction = resolveBattleInterrupt({
      state: setup.result.state,
      fill: interruptDecisionFill(
        findHole(
          battleResolutionHolesForTest(setup.result),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "attackDamageReduction",
            fills: [reactionModifierReductionRollFill(choice, 10)],
          },
        },
      ),
    });
    if (afterReaction.tag !== "needsHoles") {
      throw new Error("Expected attack damage roll.");
    }
    const attackDamageHole = requireHole(afterReaction, "rolledDice");
    const attackDamageFill = damageRollFill(attackDamageHole, 6);
    const awaitingRedirect = resolveBattleSubject({
      state: afterReaction.state,
      subject: setup.subject,
      fills: [...setup.prefixFills, attackDamageFill],
    });
    if (awaitingRedirect.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks redirect holes.");
    }
    const {
      target: redirectTargetFill,
      failedSave: redirectSaveFill,
      damage: redirectDamageHole,
    } = meleeRedirectInputs(awaitingRedirect, setup.subject, [
      ...setup.prefixFills,
      attackDamageFill,
    ]);
    const redirectDamageFill = damageRollFillWithGroups(redirectDamageHole, [
      [5, 5],
    ]);
    const needsRepeatSave = resolveBattleSubject({
      state: awaitingRedirect.state,
      subject: setup.subject,
      fills: [
        ...setup.prefixFills,
        attackDamageFill,
        redirectTargetFill,
        redirectSaveFill,
        redirectDamageFill,
      ],
    });
    if (needsRepeatSave.tag !== "needsHoles") {
      throw new Error("Expected redirected-damage repeat-save hole.");
    }
    const repeatSaveHole = findHole(
      battleResolutionHolesForTest(needsRepeatSave),
      "savingThrowOutcome",
    );
    expect(repeatSaveHole).toMatchObject({
      saveGatedConditionRepeatSave: {
        targetId: skeletonId,
      },
    });
    expect(needsRepeatSave.state.combatants.get(skeletonId)?.hp).toBe(Hp(13));

    const resolved = resolveBattleSubject({
      state: awaitingRedirect.state,
      subject: setup.subject,
      fills: [
        ...setup.prefixFills,
        attackDamageFill,
        redirectTargetFill,
        redirectSaveFill,
        redirectDamageFill,
        savingThrowOutcomeFill(repeatSaveHole, [
          { targetId: skeletonId, succeeded: true, withoutRoll: true as const },
        ]),
      ],
    });
    if (resolved.tag !== "resolved") {
      throw new Error(
        `Expected redirected damage repeat save to resolve: ${JSON.stringify(resolved)}`,
      );
    }
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(8));
    expect(
      resolved.state.combatants
        .get(skeletonId)
        ?.activeEffects.some(isSaveGatedConditionWithRepeatEffect),
    ).toBe(false);
  });

  test("Deflect Attacks rejects redirected damage dice outside the Martial Arts die", () => {
    const unit = unitLibrary.requireUnit("monk_deflect_attacks");
    const state = startBattleRight({
      battleId: battleId("battle-deflect-attacks-redirect-damage-invalid"),
      combatants: [
        statBlockCreatureInit({ initiative: 20 }),
        resistantSkeletonCreatureInit({ initiative: 15 }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Monk",
          initiative: 10,
          classLevels: [{ className: "monk", level: 3 }],
          attack: null,
          resources: [monkDeflectAttacksFocusResource()],
          unitFeatures: [
            characterBattleFeatureInitForTest(unit, [
              { className: "monk", level: classLevel(3) },
            ]),
          ],
          characterUnitRefs: [
            reactionModifierUnitRefWithProfile(
              unit.id,
              ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
            ),
          ],
        }),
      ],
    });
    const setup = goblinScimitarHitReactionSetup(state);
    if (setup.result.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks Reaction window.");
    }
    const choice = reactionModifierChoice(
      battleFrontierInterruptDecisionForState(setup.result.state)!.choices,
      unit.id,
      "attackDamageReduction",
    );
    const afterReaction = resolveBattleInterrupt({
      state: setup.result.state,
      fill: interruptDecisionFill(
        findHole(
          battleResolutionHolesForTest(setup.result),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "attackDamageReduction",
            fills: [reactionModifierReductionRollFill(choice, 10)],
          },
        },
      ),
    });
    if (afterReaction.tag !== "needsHoles") {
      throw new Error("Expected attack damage roll.");
    }
    const damage = requireHole(afterReaction, "rolledDice");
    const awaitingRedirect = resolveBattleSubject({
      state: afterReaction.state,
      subject: setup.subject,
      fills: [...setup.prefixFills, damageRollFill(damage, 6)],
    });
    if (awaitingRedirect.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks redirect holes.");
    }
    const attackFills = [...setup.prefixFills, damageRollFill(damage, 6)];
    const redirect = meleeRedirectInputs(
      awaitingRedirect,
      setup.subject,
      attackFills,
    );
    const rejected = resolveBattleSubject({
      state: awaitingRedirect.state,
      subject: setup.subject,
      fills: [
        ...attackFills,
        redirect.target,
        redirect.failedSave,
        damageRollFillWithGroups(redirect.damage, [[99, 99]]),
      ],
    });

    expect(rejected).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Attack damage reduction redirect damage must match its projected dice.",
    });
  });

  test("Deflect Attacks successful redirected save spends Focus and applies no redirected damage", () => {
    const unit = unitLibrary.requireUnit("monk_deflect_attacks");
    const state = startBattleRight({
      battleId: battleId("battle-deflect-attacks-redirect-save-success"),
      combatants: [
        statBlockCreatureInit({ initiative: 20 }),
        resistantSkeletonCreatureInit({ initiative: 15 }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Monk",
          initiative: 10,
          classLevels: [{ className: "monk", level: 3 }],
          attack: null,
          resources: [monkDeflectAttacksFocusResource()],
          unitFeatures: [
            characterBattleFeatureInitForTest(unit, [
              { className: "monk", level: classLevel(3) },
            ]),
          ],
          characterUnitRefs: [
            reactionModifierUnitRefWithProfile(
              unit.id,
              ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
            ),
          ],
        }),
      ],
    });
    const setup = goblinScimitarHitReactionSetup(state);
    if (setup.result.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks Reaction window.");
    }
    const choice = reactionModifierChoice(
      battleFrontierInterruptDecisionForState(setup.result.state)!.choices,
      unit.id,
      "attackDamageReduction",
    );
    const afterReaction = resolveBattleInterrupt({
      state: setup.result.state,
      fill: interruptDecisionFill(
        findHole(
          battleResolutionHolesForTest(setup.result),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "attackDamageReduction",
            fills: [reactionModifierReductionRollFill(choice, 10)],
          },
        },
      ),
    });
    if (afterReaction.tag !== "needsHoles") {
      throw new Error("Expected attack damage roll.");
    }
    const damage = requireHole(afterReaction, "rolledDice");
    const awaitingRedirect = resolveBattleSubject({
      state: afterReaction.state,
      subject: setup.subject,
      fills: [...setup.prefixFills, damageRollFill(damage, 6)],
    });
    if (awaitingRedirect.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks redirect holes.");
    }
    const attackFills = [...setup.prefixFills, damageRollFill(damage, 6)];
    const redirect = meleeRedirectInputs(
      awaitingRedirect,
      setup.subject,
      attackFills,
    );
    const resolved = resolveBattleSubject({
      state: awaitingRedirect.state,
      subject: setup.subject,
      fills: [
        ...attackFills,
        redirect.target,
        savingThrowOutcomeFill(redirect.save, [
          { targetId: skeletonId, succeeded: true, withoutRoll: true },
        ]),
        damageRollFillWithGroups(redirect.damage, [[5, 5]]),
      ],
    });

    if (resolved.tag !== "resolved") throw new Error("Expected resolved.");
    expect(resolved.state.combatants.get(fighterId)?.hp).toBe(Hp(12));
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(
      state.combatants.get(skeletonId)?.hp,
    );
    const monk = resolved.state.combatants.get(fighterId);
    if (monk?.origin.kind !== "character") {
      throw new Error("Expected character Monk.");
    }
    expect(
      monk.origin.resources.find(
        (resource) =>
          resource.resourcePoolRef === redirectResourcePoolRef(choice),
      )?.usesRemaining,
    ).toBe(2);
  });

  test("Deflect Attacks rejects redirect targets without the required attack-kind spatial fact", () => {
    const unit = unitLibrary.requireUnit("monk_deflect_attacks");
    const state = startBattleRight({
      battleId: battleId("battle-deflect-attacks-redirect-target-invalid"),
      combatants: [
        statBlockCreatureInit({ initiative: 20 }),
        characterSeed({
          combatantId: fighterId,
          displayName: "Monk",
          initiative: 10,
          classLevels: [{ className: "monk", level: 3 }],
          attack: null,
          resources: [monkDeflectAttacksFocusResource()],
          unitFeatures: [
            characterBattleFeatureInitForTest(unit, [
              { className: "monk", level: classLevel(3) },
            ]),
          ],
          characterUnitRefs: [
            reactionModifierUnitRefWithProfile(
              unit.id,
              ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
            ),
          ],
        }),
      ],
    });
    const subject = goblinAttackSubject(state, "Shortbow");
    const target = attackInitialTargetHole(state, subject);
    const attackRoll = attackRollHoleAfterTarget(
      state,
      target,
      subject,
      fighterId,
    );
    const awaitingReaction = resolveBattleSubject({
      state,
      subject,
      fills: [
        targetFill(target, fighterId),
        attackRollFill(attackRoll, { total: 20, naturalD20: 15 }),
      ],
    });
    if (awaitingReaction.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks Reaction window.");
    }
    const choice = reactionModifierChoice(
      battleFrontierInterruptDecisionForState(awaitingReaction.state)!.choices,
      unit.id,
      "attackDamageReduction",
    );
    const afterReaction = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(
        findHole(
          battleResolutionHolesForTest(awaitingReaction),
          "interruptDecision",
        ),
        {
          kind: "resolve",
          responderId: fighterId,
          choice: {
            kind: "reactionRollOrDamageReduction",
            procedureRef: choice.modifier.procedureRef,
            modifierKind: "attackDamageReduction",
            fills: [reactionModifierReductionRollFill(choice, 10)],
          },
        },
      ),
    });
    if (afterReaction.tag !== "needsHoles") {
      throw new Error("Expected shortbow damage roll.");
    }
    const damage = requireHole(afterReaction, "rolledDice");
    const awaitingRedirect = resolveBattleSubject({
      state: afterReaction.state,
      subject,
      fills: [
        targetFill(target, fighterId),
        attackRollFill(attackRoll, { total: 20, naturalD20: 15 }),
        damageRollFill(damage, 6),
      ],
    });
    if (awaitingRedirect.tag !== "needsHoles") {
      throw new Error("Expected Deflect Attacks redirect holes.");
    }
    const use = unitFeatureDecisionFill(
      requireHole(awaitingRedirect, "unitFeatureDecision"),
      "use",
    );
    const prefix = [
      targetFill(target, fighterId),
      attackRollFill(attackRoll, { total: 20, naturalD20: 15 }),
      damageRollFill(damage, 6),
      use,
    ];
    const awaitingTarget = resolveBattleSubject({
      state: awaitingRedirect.state,
      subject,
      fills: prefix,
    });
    const rejected = resolveBattleSubject({
      state: awaitingRedirect.state,
      subject,
      fills: [
        ...prefix,
        targetFill(requireHole(awaitingTarget, "targetChoice"), goblinId, [
          {
            kind: "meleeRedirectTargetWithin5Feet",
            sourceId: fighterId,
            targetId: goblinId,
          },
        ]),
      ],
    });

    expect(rejected).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Attack damage reduction redirect target is not eligible.",
    });
  });
});

/**
 * A Goblin's Scimitar hits a Monk under Ray of Enfeeblement, who takes its
 * Deflect Attacks Reaction and redirects the damage at a Skeleton warded by
 * Resistance against Slashing. The Monk may be warded too.
 */
function loweredRedirect(options: {
  readonly monkResists: boolean;
  readonly deflectRoll: number;
}) {
  const unit = unitLibrary.requireUnit("monk_deflect_attacks");
  const cast = {
    sourceProcedureRef: battleProcedureExecutionRefForTest("other-spell"),
    sourceCombatantId: goblinId,
    expiresAt: finiteConcentrationForTest(goblinId, {
      unit: "minute",
      amount: 1,
    }),
  } as const;
  const warded = {
    ...cast,
    kind: "spellDamageReduction",
    amount: { dice: 1, dieSize: 4 },
    damageType: "slashing",
    usedThisTurn: false,
  } as const;
  const base = startBattleRight({
    battleId: battleId("battle-deflect-attacks-redirect-lowered"),
    combatants: [
      statBlockCreatureInit({ initiative: 20 }),
      resistantSkeletonCreatureInit({ initiative: 15 }),
      characterSeed({
        combatantId: fighterId,
        displayName: "Monk",
        initiative: 10,
        classLevels: [{ className: "monk", level: 3 }],
        attack: null,
        resources: [monkDeflectAttacksFocusResource()],
        unitFeatures: [
          characterBattleFeatureInitForTest(unit, [
            { className: "monk", level: classLevel(3) },
          ]),
        ],
        characterUnitRefs: [
          reactionModifierUnitRefWithProfile(
            unit.id,
            ATTACK_DAMAGE_REDUCTION_ZERO_DAMAGE_REDIRECT_SUPPORT_PROFILE,
          ),
        ],
      }),
    ],
  });
  const enfeebled = battleStateWithAllocatedEffectForTest({
    state: base,
    ownerId: fighterId,
    effect: {
      ...cast,
      kind: "sourceDamageRollPenalty",
      amount: { dice: 1, dieSize: 8 },
    },
  });
  const state = battleStateWithAllocatedEffectForTest({
    state: options.monkResists
      ? battleStateWithAllocatedEffectForTest({
          state: enfeebled,
          ownerId: fighterId,
          effect: warded,
        })
      : enfeebled,
    ownerId: skeletonId,
    effect: warded,
  });
  const setup = goblinScimitarHitReactionSetup(state);
  if (setup.result.tag !== "needsHoles") {
    throw new Error("Expected Deflect Attacks Reaction window.");
  }
  const choice = reactionModifierChoice(
    battleFrontierInterruptDecisionForState(setup.result.state)!.choices,
    unit.id,
    "attackDamageReduction",
  );
  const afterReaction = resolveBattleInterrupt({
    state: setup.result.state,
    fill: interruptDecisionFill(
      findHole(battleResolutionHolesForTest(setup.result), "interruptDecision"),
      {
        kind: "resolve",
        responderId: fighterId,
        choice: {
          kind: "reactionRollOrDamageReduction",
          procedureRef: choice.modifier.procedureRef,
          modifierKind: "attackDamageReduction",
          fills: [
            reactionModifierReductionRollFill(choice, options.deflectRoll),
          ],
        },
      },
    ),
  });
  if (afterReaction.tag !== "needsHoles") {
    throw new Error("Expected attack damage roll.");
  }
  const attackFills = [
    ...setup.prefixFills,
    damageRollFill(requireHole(afterReaction, "rolledDice"), 6),
  ];
  const attack = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state: afterReaction.state,
      subject: setup.subject,
      fills: [...attackFills, ...fills],
    });
  return { attack, attackFills, subject: setup.subject };
}

function meleeRedirectInputs(
  decision: Extract<
    ReturnType<typeof resolveBattleSubject>,
    { tag: "needsHoles" }
  >,
  subject: BattleSubject,
  attackFills: readonly BattleFill[],
) {
  const replay = (fills: readonly BattleFill[]) =>
    resolveBattleSubject({
      state: decision.state,
      subject,
      fills: [...attackFills, ...fills],
    });
  const use = unitFeatureDecisionFill(
    requireHole(decision, "unitFeatureDecision"),
    "use",
  );
  const target = targetFill(
    requireHole(replay([use]), "targetChoice"),
    skeletonId,
    [
      {
        kind: "meleeRedirectTargetWithin5Feet",
        sourceId: fighterId,
        targetId: skeletonId,
      },
    ],
  );
  const save = requireHole(replay([use, target]), "savingThrowOutcome");
  const failedSave = savingThrowOutcomeFill(save, [
    { targetId: skeletonId, succeeded: false, withoutRoll: true },
  ]);
  const damage = requireHole(replay([use, target, failedSave]), "rolledDice");
  return { target, save, failedSave, damage };
}

function redirectResourcePoolRef(
  choice: ReturnType<typeof reactionModifierChoice>,
) {
  if (!("zeroDamageRedirect" in choice.modifier)) {
    throw new Error("Expected a redirect-capable reaction modifier choice.");
  }
  const redirect = choice.modifier.zeroDamageRedirect;
  if (redirect === undefined) {
    throw new Error("Expected Deflect Attacks redirect resource spend.");
  }
  return redirect.spends.resourcePoolRef;
}
