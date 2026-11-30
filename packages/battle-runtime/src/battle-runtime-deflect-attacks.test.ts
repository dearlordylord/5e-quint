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
import type { BattleReactionModifierChoice } from "./battle-state-execution.ts";
import {
  attackDamageReductionOriginalDamageType,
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
    expect(
      attackDamageReductionOriginalDamageType(
        ["slashing", "fire"],
        "sameTypeDealtByAttack",
      ),
    ).toBe("slashing");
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
        holes: [
          {
            kind: "targetChoice",
            label: "Attack damage reduction redirect target",
          },
          {
            kind: "savingThrowOutcome",
            label: "Attack damage reduction redirect Dexterity saving throw",
          },
          {
            kind: "rolledDice",
            label: "Attack damage reduction redirected damage",
          },
        ],
      },
    });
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
    const redirectTarget = findHole(
      battleResolutionHolesForTest(awaitingRedirect),
      "targetChoice",
    );
    const redirectSave = findHole(
      battleResolutionHolesForTest(awaitingRedirect),
      "savingThrowOutcome",
    );
    const redirectDamage = findHole(
      battleResolutionHolesForTest(awaitingRedirect),
      "rolledDice",
    );
    const redirectSaveFill = savingThrowOutcomeFill(redirectSave, [
      { targetId: skeletonId, succeeded: false, withoutRoll: true as const },
    ]);
    expect("area" in redirectSaveFill.value).toBe(false);
    const resolved = resolveBattleSubject({
      state: awaitingRedirect.state,
      subject: setup.subject,
      fills: [
        ...setup.prefixFills,
        damageRollFill(damage, 6),
        targetFill(redirectTarget, skeletonId, [
          {
            kind: "meleeRedirectTargetWithin5Feet",
            sourceId: fighterId,
            targetId: skeletonId,
          },
        ]),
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
    const redirectTargetHole = findHole(
      battleResolutionHolesForTest(awaitingRedirect),
      "targetChoice",
    );
    const redirectSaveHole = findHole(
      battleResolutionHolesForTest(awaitingRedirect),
      "savingThrowOutcome",
    );
    const redirectDamageHole = findHole(
      battleResolutionHolesForTest(awaitingRedirect),
      "rolledDice",
    );
    const redirectTargetFill = targetFill(redirectTargetHole, skeletonId, [
      {
        kind: "meleeRedirectTargetWithin5Feet",
        sourceId: fighterId,
        targetId: skeletonId,
      },
    ]);
    const redirectSaveFill = savingThrowOutcomeFill(redirectSaveHole, [
      { targetId: skeletonId, succeeded: false, withoutRoll: true as const },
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
    const rejected = resolveBattleSubject({
      state: awaitingRedirect.state,
      subject: setup.subject,
      fills: [
        ...setup.prefixFills,
        damageRollFill(damage, 6),
        targetFill(
          findHole(
            battleResolutionHolesForTest(awaitingRedirect),
            "targetChoice",
          ),
          skeletonId,
          [
            {
              kind: "meleeRedirectTargetWithin5Feet",
              sourceId: fighterId,
              targetId: skeletonId,
            },
          ],
        ),
        savingThrowOutcomeFill(
          findHole(
            battleResolutionHolesForTest(awaitingRedirect),
            "savingThrowOutcome",
          ),
          [
            {
              targetId: skeletonId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ],
        ),
        damageRollFillWithGroups(
          findHole(
            battleResolutionHolesForTest(awaitingRedirect),
            "rolledDice",
          ),
          [[99, 99]],
        ),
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
    const resolved = resolveBattleSubject({
      state: awaitingRedirect.state,
      subject: setup.subject,
      fills: [
        ...setup.prefixFills,
        damageRollFill(damage, 6),
        targetFill(
          findHole(
            battleResolutionHolesForTest(awaitingRedirect),
            "targetChoice",
          ),
          skeletonId,
          [
            {
              kind: "meleeRedirectTargetWithin5Feet",
              sourceId: fighterId,
              targetId: skeletonId,
            },
          ],
        ),
        savingThrowOutcomeFill(
          findHole(
            battleResolutionHolesForTest(awaitingRedirect),
            "savingThrowOutcome",
          ),
          [
            {
              targetId: skeletonId,
              succeeded: true,
              withoutRoll: true as const,
            },
          ],
        ),
        damageRollFillWithGroups(
          findHole(
            battleResolutionHolesForTest(awaitingRedirect),
            "rolledDice",
          ),
          [[5, 5]],
        ),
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
    const rejected = resolveBattleSubject({
      state: awaitingRedirect.state,
      subject,
      fills: [
        targetFill(target, fighterId),
        attackRollFill(attackRoll, { total: 20, naturalD20: 15 }),
        damageRollFill(damage, 6),
        targetFill(
          findHole(
            battleResolutionHolesForTest(awaitingRedirect),
            "targetChoice",
          ),
          goblinId,
          [
            {
              kind: "meleeRedirectTargetWithin5Feet",
              sourceId: fighterId,
              targetId: goblinId,
            },
          ],
        ),
        savingThrowOutcomeFill(
          findHole(
            battleResolutionHolesForTest(awaitingRedirect),
            "savingThrowOutcome",
          ),
          [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ],
        ),
        damageRollFillWithGroups(
          findHole(
            battleResolutionHolesForTest(awaitingRedirect),
            "rolledDice",
          ),
          [[5, 5]],
        ),
      ],
    });

    expect(rejected).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Attack damage reduction redirect target is not eligible.",
    });
  });
});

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
