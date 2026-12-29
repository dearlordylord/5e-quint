// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.weapon-mastery-vex
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.WEAPON_MASTERY_VEX
import { damageSourceFactsAsAsked } from "./damage-source-facts.test-support.ts";
import { battleStateWithMagicResistanceForTest } from "./magic-resistance.test-support.ts";
import { expectRouteKeepsFromFrightenedSource } from "./frightened.test-support.ts";
import { Result } from "effect";
import { battleAmmunitionStock } from "./battle-ammunition.ts";
import {
  retainBattleRuntimeContinuation,
  restoreBattleRuntimeContinuation,
} from "./index.ts";
import {
  attackBonus,
  damageRollFill,
  testCharacterWeaponAttackForUnit,
  triggeredUseDecisionFill,
  armorClass,
  Hp,
  objectTargetFill,
  battleProcedureExecutionRefForSpellHoleForTest,
} from "./battle-runtime.test-support.ts";
import { battleStateWithAllocatedEffectForTest } from "./battle-effect-occurrence-allocation.test-support.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { battleObjectId } from "./identity.ts";
import {
  decodeCreatureImmunityDeclarationSync,
  decodeUnitRecordSync,
} from "@dnd/surface/surface/schema";
import {
  statBlockId as parseSharedStatBlockId,
  unitId,
} from "@dnd/shared/game-facts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.cunning-strike
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.cunning-strike-option-grant
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L5-A13-ROGUE-CUNNING-STRIKE-BATTLE-RUNTIME rogue_cunning_strike
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L19D-08-ROGUE-SUPREME-SNEAK rogue_supreme_sneak
import {
  assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest,
  battleProcedureExecutionRefForTest,
} from "./battle-runtime.test-support.ts";
import {
  advanceToActorNextTurnForTest,
  castFlyAndAdvanceToCasterTurnForTest,
  requireActorAdmittedSpellActForTest,
} from "./spell-effect-fixture.test-support.ts";
import {
  knownWillingSpellTargetFill,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { describe, expect, test } from "vitest";
import {
  type BattleCunningStrikeOption,
  type BattleFill,
  type BattleHole,
  type BattleState,
} from "./battle-state-execution.ts";
import { currentInterruptCheckpoint } from "./battle-reducer/battle-snapshot.ts";
import { battleContinuationFillEquals } from "./battle-reducer/battle-fill-equality.ts";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import { holeId } from "@dnd/shared-algebras/runtime-hole-algebra";
import {
  classLevel,
  difficultyClass,
  movementFeet,
  OwnedItemInstanceIdSchema,
  proficiencyBonus,
} from "@dnd/shared/types";
import type { WornItem } from "@dnd/shared-algebras/worn-item-algebra";
import type { BattleRuntimeSession } from "./index.ts";
import {
  attackDamageDispositionFill,
  attackDamageUseDecisionFill,
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  attackTargetFill,
  battleFrontierInterruptDecisionForState,
  battleId,
  characterBattleFeatureInitForTest,
  characterBonusAttackSubjectForTest,
  characterSeed,
  combatantId,
  concentrationSavingThrowFill,
  cunningStrikeFeature,
  cunningStrikeUnitRefs,
  damageRollFillWithGroups,
  elapsedTimeTicks,
  endTurn,
  fighterAttackSubject,
  fighterId,
  findAct,
  findHole,
  goblinAttackSubject,
  goblinId,
  hasCondition,
  interruptDecisionFill,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  reactionChoiceWithSubject,
  requireCharacterUnitProcedureRefForTest,
  requireHole,
  requireNeedsHoles,
  requireOrdinaryFrontier,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  savingThrowOutcomeFill,
  sneakAttackFeature,
  snapshotBattle,
  startBattleSessionRight,
  statBlockCreatureInit,
  statBlockRecord,
  targetFill,
  testCharacterD20Statistics,
  admittedWeaponMasteryUnitRef,
  testDaggerAttack,
  testVexShortswordAttack,
  vexShortswordMasteries,
  testShortswordAttack,
  unitLibrary,
  wizardSpellcasting,
  spellRecord,
  wizardId,
  resolveReadySpellForTest,
  requireCharacterSpellProcedureRefForTest,
  cantripSpellInvocationRef,
  cuttingWordsDamageOnlyUnit,
  cuttingWordsResource,
  transactionHoleForTest,
  transactionNextAnswerForTest,
} from "./battle-runtime.test-support.ts";
import {
  battlePendingTransactionEnvelopeForSession,
  settleBattleRuntimeTransaction,
  settleBattleRuntimeTransactionWithProcedure,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import { resolveCoreReadiedSpell } from "./lab1349-paid-owner/candidate-ray.ts";
import { spellSlotInvocationRef } from "./battle-subjects.ts";
import { battleCunningStrikeOptionGrantSupportForUnit } from "./unit-feature-support.ts";
import { battleCheckpointFrontierEnvelope } from "./battle-session-execution.ts";

describe("battle runtime: Cunning Strike", () => {
  test("Surface rejects malformed same-family Cunning Strike records", () => {
    const cunningStrike = unitLibrary.requireUnit("rogue_cunning_strike");
    if (
      cunningStrike.kind !== "class_feature" ||
      cunningStrike.mechanics.family !== "cunning_strike"
    ) {
      throw new Error("Expected Cunning Strike mechanics.");
    }
    const cunningStrikeMechanics = cunningStrike.mechanics;
    expect(() =>
      decodeUnitRecordSync({
        ...cunningStrike,
        id: "synthetic_cunning_strike_choose_two",
        mechanics: {
          ...cunningStrikeMechanics,
          choice: { ...cunningStrikeMechanics.choice, maxOptions: 2 },
        },
      }),
    ).toThrow();
    expect(() =>
      decodeUnitRecordSync({
        ...cunningStrike,
        id: "synthetic_cunning_strike_empty_sneak_attack_source",
        mechanics: {
          ...cunningStrikeMechanics,
          trigger: {
            ...cunningStrikeMechanics.trigger,
            sourceUnitId: "",
          },
        },
      }),
    ).toThrow();
  }, 30_000);

  test("Surface rejects malformed same-family Cunning Strike option grants", () => {
    const supremeSneak = unitLibrary.requireUnit("rogue_supreme_sneak");
    if (
      supremeSneak.kind !== "class_feature" ||
      supremeSneak.mechanics.family !== "cunning_strike_option_grant"
    ) {
      throw new Error("Expected Supreme Sneak mechanics.");
    }
    const supremeSneakMechanics = supremeSneak.mechanics;
    expect(() =>
      decodeUnitRecordSync({
        ...supremeSneak,
        id: "synthetic_supreme_sneak_unsupported_cost",
        mechanics: {
          ...supremeSneakMechanics,
          option: {
            ...supremeSneakMechanics.option,
            cost: { kind: "sneak_attack_damage_dice", dice: 2, dieSize: 6 },
          },
        },
      }),
    ).toThrow();
    expect(() =>
      decodeUnitRecordSync({
        ...supremeSneak,
        id: "synthetic_supreme_sneak_wrong_cunning_strike_source",
        mechanics: {
          ...supremeSneakMechanics,
          sourceUnitId: supremeSneak.id,
        },
      }),
    ).toThrow();
  }, 30_000);

  test("exposes typed Cunning Strike options from an eligible Sneak Attack damage rider", () => {
    const window = cunningStrikeDamageWindow("trip");
    const sneakAttackProcedureRef = requireCharacterUnitProcedureRefForTest(
      window.session,
      fighterId,
      "rogue_sneak_attack",
    );
    const cunningStrikeProcedureRef = requireCharacterUnitProcedureRefForTest(
      window.session,
      fighterId,
      "rogue_cunning_strike",
    );

    expect(window.option).toMatchObject({
      kind: "cunningStrikeOption",
      actorId: fighterId,
      options: [
        expect.objectContaining({
          procedureRef: cunningStrikeProcedureRef,
          optionId: "poison",
          sourceDamageRiderProcedureRef: sneakAttackProcedureRef,
          dieCost: { dice: 1, dieSize: 6 },
        }),
        expect.objectContaining({
          procedureRef: cunningStrikeProcedureRef,
          optionId: "trip",
          sourceDamageRiderProcedureRef: sneakAttackProcedureRef,
          dieCost: { dice: 1, dieSize: 6 },
        }),
        expect.objectContaining({
          procedureRef: cunningStrikeProcedureRef,
          optionId: "withdraw",
          sourceDamageRiderProcedureRef: sneakAttackProcedureRef,
          dieCost: { dice: 1, dieSize: 6 },
        }),
      ],
    });
    expect(window.damage).toMatchObject({
      kind: "rolledDice",
      attackDamageRiders: [
        expect.objectContaining({
          procedureRef: sneakAttackProcedureRef,
          damage: { dice: 2, dieSize: 6, damageType: "piercing" },
        }),
      ],
    });
    expect(window.damage).not.toHaveProperty("cunningStrikeOptions");
  });

  test("declining Cunning Strike rolls the hit's whole Sneak Attack", () => {
    const { session, state, subject, target, roll, attackRoll, option } =
      cunningStrikeDamagePreview();
    const damage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetFill(target, goblinId),
          attackRollFill(roll, attackRoll),
          takeSneakAttackAt(session, roll),
          cunningStrikeOptionFill(option, { kind: "decline" }),
        ],
      }),
      "rolledDice",
    );

    expect(damage).toMatchObject({
      attackDamageRiders: [
        expect.objectContaining({
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "rogue_sneak_attack",
          ),
          damage: { dice: 3, dieSize: 6, damageType: "piercing" },
        }),
      ],
    });
  });

  test("offers Cunning Strike only when the hit's Sneak Attack is taken", () => {
    const { session, state, subject, target, roll, attackRoll, option } =
      cunningStrikeDamagePreview();
    const sneakAttackDeclined = [
      targetFill(target, goblinId),
      attackRollFill(roll, attackRoll),
      attackDamageUseDecisionFill(
        roll.holeId,
        requireCharacterUnitProcedureRefForTest(
          session,
          fighterId,
          "rogue_sneak_attack",
        ),
        "decline",
      ),
    ];
    const declined = resolveBattleSubject({
      state,
      subject,
      fills: sneakAttackDeclined,
    });

    expect(requireHole(declined, "rolledDice")).not.toHaveProperty(
      "attackDamageRiders",
    );
    if (declined.tag !== "needsHoles") {
      throw new Error("Expected the damage roll after declining Sneak Attack.");
    }
    expect(
      battleResolutionHolesForTest(declined).map((hole) => hole.kind),
    ).not.toContain("cunningStrikeOption");
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...sneakAttackDeclined,
          cunningStrikeOptionFill(option, { kind: "decline" }),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "This hit offers no Cunning Strike effect.",
    });
  });

  test("exposes Supreme Sneak Stealth Attack from the option-grant Surface profile", () => {
    const window = cunningStrikeDamageWindow("stealth_attack", {
      withSupremeSneak: true,
    });
    const sneakAttackProcedureRef = requireCharacterUnitProcedureRefForTest(
      window.session,
      fighterId,
      "rogue_sneak_attack",
    );
    const supremeSneakProcedureRef = requireCharacterUnitProcedureRefForTest(
      window.session,
      fighterId,
      "rogue_supreme_sneak",
    );

    expect(window.damage).toMatchObject({
      kind: "rolledDice",
      attackDamageRiders: [
        expect.objectContaining({
          procedureRef: sneakAttackProcedureRef,
          damage: { dice: 4, dieSize: 6, damageType: "piercing" },
        }),
      ],
    });
    expect(window.option).toMatchObject({
      kind: "cunningStrikeOption",
      options: expect.arrayContaining([
        expect.objectContaining({
          procedureRef: supremeSneakProcedureRef,
          optionId: "stealth_attack",
          sourceDamageRiderProcedureRef: sneakAttackProcedureRef,
          dieCost: { dice: 1, dieSize: 6 },
        }),
      ]),
    });
  });

  test("Stealth Attack preserves Hide invisibility only with qualifying end-turn cover", () => {
    const window = cunningStrikeDamageWindow("stealth_attack", {
      withSupremeSneak: true,
    });
    const needsCover = resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: window.damageAppliedFills,
    });
    const cover = requireHole(needsCover, "cunningStrikeEndTurnCoverFacts");
    if (needsCover.tag !== "needsHoles") {
      throw new Error("Expected Cunning Strike Stealth Attack cover witness.");
    }
    expect(needsCover.state.combatants.get(fighterId)?.hidden).toBeNull();
    expect(cover).toMatchObject({
      actorId: fighterId,
      coverDegrees: ["none", "half", "threeQuarters", "total"],
    });

    const totalCover = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          cunningStrikeEndTurnCoverFactsFill(cover, "total"),
        ],
      }),
    ).state;
    expect(totalCover.combatants.get(fighterId)?.hidden).toEqual({
      discoveryDc: difficultyClass(16),
    });

    const halfCover = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          cunningStrikeEndTurnCoverFactsFill(cover, "half"),
        ],
      }),
    ).state;
    expect(halfCover.combatants.get(fighterId)?.hidden).toBeNull();
  });

  test("continuation fill equality compares the chosen Cunning Strike option", () => {
    const window = cunningStrikeDamageWindow("trip");
    const trip = cunningStrikeOptionFill(window.option, {
      kind: "use",
      optionId: "trip",
    });
    const declined = cunningStrikeOptionFill(window.option, {
      kind: "decline",
    });

    expect(battleContinuationFillEquals(trip, { ...trip })).toBe(true);
    expect(battleContinuationFillEquals(declined, { ...declined })).toBe(true);
    expect(battleContinuationFillEquals(trip, declined)).toBe(false);
    expect(
      battleContinuationFillEquals(
        trip,
        cunningStrikeOptionFill(window.option, {
          kind: "use",
          optionId: "poison",
        }),
      ),
    ).toBe(false);
    const toolPossession = {
      kind: "toolPossessionFacts",
      holeId: holeId("cunning-strike-tool-possession"),
      value: { toolIdsOnPerson: ["poisoners_kit"] },
    } satisfies Extract<BattleFill, { readonly kind: "toolPossessionFacts" }>;
    expect(
      battleContinuationFillEquals(toolPossession, { ...toolPossession }),
    ).toBe(true);
    expect(
      battleContinuationFillEquals(toolPossession, {
        ...toolPossession,
        value: { toolIdsOnPerson: [] },
      }),
    ).toBe(false);
  });

  test("rejects a Cunning Strike option from a procedure the hit did not offer", () => {
    const window = cunningStrikeDamageWindow("trip");
    const forgedFills = window.damageAppliedFills.map((fill) =>
      fill.kind === "cunningStrikeOption" && fill.value.kind === "use"
        ? {
            ...fill,
            value: {
              ...fill.value,
              option: {
                ...fill.value.option,
                procedureRef: battleProcedureExecutionRefForTest(
                  "foreign-cunning-strike-procedure",
                ),
              },
            },
          }
        : fill,
    );

    expect(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: forgedFills,
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Selected Cunning Strike option is not offered at this hit.",
    });
  });

  test("Trip forgoes one Sneak Attack die before rolling and applies Prone after damage", () => {
    const window = cunningStrikeDamageWindow("trip");
    const save = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: window.damageAppliedFills,
      }),
      "savingThrowOutcome",
    );

    expect(save).toMatchObject({
      ability: "dex",
      dc: { kind: "fixed", dc: difficultyClass(14) },
      targetIds: [goblinId],
    });

    const resolved = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          savingThrowOutcomeFill(save, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    );
    const target = resolved.state.combatants.get(goblinId);
    if (target === undefined) {
      throw new Error("Expected Cunning Strike Trip target.");
    }

    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, target), "prone"),
    ).toBe(true);
  });

  test("Trip staged resume keeps attack damage single-applied", () => {
    const window = cunningStrikeDamageWindow("trip");
    const needsTripSave = resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: window.damageAppliedFills,
    });
    const tripSave = requireHole(needsTripSave, "savingThrowOutcome");
    if (needsTripSave.tag !== "needsHoles") {
      throw new Error("Expected Cunning Strike Trip staged save.");
    }
    expect(
      battleCheckpointFrontierEnvelope(needsTripSave.state).checkpoint.battleId,
    ).toBe(needsTripSave.state.battleId);

    expect(targetTempHp(needsTripSave.state)).toBe(40);

    const resolved = requireResolved(
      resolveBattleSubject({
        state: needsTripSave.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          savingThrowOutcomeFill(tripSave, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    );

    expect(targetTempHp(resolved.state)).toBe(22);
    expect(
      resolved.state.currentTurnResources.attackDamageRidersUsedThisTurn,
    ).toEqual([
      {
        attackerId: fighterId,
        procedureRef: requireCharacterUnitProcedureRefForTest(
          window.session,
          fighterId,
          "rogue_sneak_attack",
        ),
      },
    ]);
    expect(resolved.snapshot.turn.actionResources).toHaveLength(0);
  });

  test("Trip staged resume keeps off-hand attack damage single-applied", () => {
    const window = cunningStrikeOffHandDamageWindow("trip");
    expectStagedTripResumeSingleAppliesDamage(window);
  });

  test("Trip staged resume keeps Opportunity Attack damage single-applied", () => {
    const window = cunningStrikeOpportunityAttackDamageWindow("trip");
    const resolved = expectStagedTripResumeSingleAppliesDamage(window);
    expect(resolved.combatants.get(fighterId)).toMatchObject({
      reactionAvailable: false,
    });
  });

  // A flat-damage weapon rolls no damage of its own, but a rider still rolls
  // its dice: a reaction attack's Sneak Attack must not be dropped.
  test("an Opportunity Attack with a flat-damage weapon still rolls Sneak Attack", () => {
    const { session, startedReaction, subject, hitFills } =
      cunningStrikeOpportunityAttackHit({ withFlatDagger: true });
    const option = requireHole(
      resolveBattleSubject({
        state: startedReaction.state,
        subject,
        fills: hitFills,
      }),
      "cunningStrikeOption",
    );
    const throughOption = [
      ...hitFills,
      cunningStrikeOptionFill(option, { kind: "decline" }),
    ];
    const damage = requireHole(
      resolveBattleSubject({
        state: startedReaction.state,
        subject,
        fills: throughOption,
      }),
      "rolledDice",
    );
    expect(damage).toMatchObject({
      attackDamageRiders: [
        expect.objectContaining({
          procedureRef: requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "rogue_sneak_attack",
          ),
          damage: { dice: 3, dieSize: 6, damageType: "piercing" },
        }),
      ],
    });
    const resolved = requireResolved(
      resolveBattleSubject({
        state: startedReaction.state,
        subject,
        fills: [
          ...throughOption,
          damageRollFillWithGroups(damage, [[6, 5, 4]]),
        ],
      }),
    );
    // The goblin's 40 Temporary Hit Points take 1 flat + the Dexterity
    // modifier 3 + Sneak Attack 15.
    expect(targetTempHp(startedReaction.state)).toBe(40);
    expect(targetTempHp(resolved.state)).toBe(21);
  });

  // Sneak Attack is only offered: declined, it leaves no dice to roll. The
  // goblin's 40 Temporary Hit Points take 1 flat + the Dexterity modifier 3.
  test("an attack with a flat-damage weapon asks for no roll when Sneak Attack is declined", () => {
    const { state, subject, target, roll, attackRoll, takeSneakAttack } =
      cunningStrikeDamagePreview({ withFlatDagger: true });
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          cunningStrikeTargetFill(target, {}),
          attackRollFill(roll, attackRoll),
          { ...takeSneakAttack, value: "decline" },
        ],
      }),
    );
    expect(targetTempHp(resolved.state)).toBe(36);
  });

  test("an Opportunity Attack with a flat-damage weapon asks for no roll when Sneak Attack is declined", () => {
    const { startedReaction, subject, hitFills } =
      cunningStrikeOpportunityAttackHit({ withFlatDagger: true });
    const [attackRoll, takeSneakAttack] = hitFills;
    const resolved = requireResolved(
      resolveBattleSubject({
        state: startedReaction.state,
        subject,
        fills: [attackRoll, { ...takeSneakAttack, value: "decline" }],
      }),
    );
    expect(targetTempHp(resolved.state)).toBe(36);
  });

  test("Opportunity Attack refuses a Cunning Strike option the hit did not offer", () => {
    const window = cunningStrikeOpportunityAttackDamageWindow("trip");
    const forgedFills = window.damageAppliedFills.map((fill) =>
      fill.kind === "cunningStrikeOption" && fill.value.kind === "use"
        ? {
            ...fill,
            value: {
              ...fill.value,
              option: {
                ...fill.value.option,
                procedureRef: battleProcedureExecutionRefForTest(
                  "foreign-cunning-strike-procedure",
                ),
              },
            },
          }
        : fill,
    );

    expect(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: forgedFills,
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "Selected Cunning Strike option is not offered at this hit.",
    });
  });

  test("Opportunity Attack refuses a Cunning Strike fill when the hit declined Sneak Attack", () => {
    const window = cunningStrikeOpportunityAttackDamageWindow("trip");
    const roll = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [],
      }),
      "attackRoll",
    );
    const optionFill = window.damageAppliedFills.find(
      (fill) => fill.kind === "cunningStrikeOption",
    );
    if (optionFill === undefined) {
      throw new Error("Expected the Opportunity Attack's Cunning Strike fill.");
    }
    const sneakAttackDeclined = [
      attackRollFill(roll, {
        total: 15,
        naturalD20: 10,
        rollMode: "advantage",
      }),
      attackDamageUseDecisionFill(
        roll.holeId,
        requireCharacterUnitProcedureRefForTest(
          window.session,
          fighterId,
          "rogue_sneak_attack",
        ),
        "decline",
      ),
    ];

    const declined = resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: sneakAttackDeclined,
    });
    if (declined.tag !== "needsHoles") {
      throw new Error("Expected the damage roll after declining Sneak Attack.");
    }
    expect(
      battleResolutionHolesForTest(declined).map((hole) => hole.kind),
    ).not.toContain("cunningStrikeOption");
    expect(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...sneakAttackDeclined,
          { ...optionFill, value: { kind: "decline" } },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "invalidFill",
      message: "This hit offers no Cunning Strike effect.",
    });
  });

  test("Trip survives attack damage continuations and resolves immediately after damage", () => {
    const window = cunningStrikeDamageWindow("trip", {
      targetConcentrating: true,
    });
    const needsConcentration = resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: window.damageAppliedFills,
    });
    const concentration = requireHole(
      needsConcentration,
      "concentrationSavingThrow",
    );
    expect(concentration).toMatchObject({ combatantId: goblinId });
    if (needsConcentration.tag !== "needsHoles") {
      throw new Error(
        "Expected Cunning Strike damage to request Concentration.",
      );
    }

    const needsTripSave = resolveBattleSubject({
      state: needsConcentration.state,
      subject: window.subject,
      fills: [
        ...window.damageAppliedFills,
        concentrationSavingThrowFill(concentration, true),
      ],
    });
    const tripSave = requireHole(needsTripSave, "savingThrowOutcome");
    expect(tripSave).toMatchObject({
      ability: "dex",
      targetIds: [goblinId],
    });
    if (needsTripSave.tag !== "needsHoles") {
      throw new Error(
        "Expected Cunning Strike Trip to request a saving throw.",
      );
    }

    const resolved = requireResolved(
      resolveBattleSubject({
        state: needsTripSave.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          concentrationSavingThrowFill(concentration, true),
          savingThrowOutcomeFill(tripSave, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    );
    const target = resolved.state.combatants.get(goblinId);
    if (target === undefined) {
      throw new Error("Expected Cunning Strike Trip continuation target.");
    }

    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, target), "prone"),
    ).toBe(true);
    expect(target.concentration).not.toBeNull();
  });

  test("Withdraw continues through Concentration before requesting movement", () => {
    const window = cunningStrikeDamageWindow("withdraw", {
      targetConcentrating: true,
    });
    const needsConcentration = resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: window.damageAppliedFills,
    });
    const concentration = requireHole(
      needsConcentration,
      "concentrationSavingThrow",
    );
    if (needsConcentration.tag !== "needsHoles") {
      throw new Error("Expected Withdraw to request Concentration.");
    }

    const needsMovement = resolveBattleSubject({
      state: needsConcentration.state,
      subject: window.subject,
      fills: [
        ...window.damageAppliedFills,
        concentrationSavingThrowFill(concentration, true),
      ],
    });
    const movement = requireHole(needsMovement, "movement");
    expect(movement).toMatchObject({ actorId: fighterId });
    if (needsMovement.tag !== "needsHoles") {
      throw new Error("Expected Withdraw to request movement.");
    }

    const resolved = requireResolved(
      resolveBattleSubject({
        state: needsMovement.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          concentrationSavingThrowFill(concentration, true),
          movementFill(movement, {
            distanceFeet: 15,
            provokedOpportunityAttacks: [],
          }),
        ],
      }),
    );
    expect(resolved.state.combatants.get(fighterId)).toMatchObject({
      movementSpentFeet: movementFeet(0),
    });
  });

  test("Vex survives reopening Cunning Strike Trip after Concentration", () => {
    const window = cunningStrikeDamageWindow("trip", {
      targetConcentrating: true,
      withVex: true,
    });
    const needsConcentration = resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: window.damageAppliedFills,
    });
    const concentration = requireHole(
      needsConcentration,
      "concentrationSavingThrow",
    );
    if (needsConcentration.tag !== "needsHoles") {
      throw new Error("Expected Concentration before the Cunning Strike save.");
    }

    const needsTripSave = resolveBattleSubject({
      state: needsConcentration.state,
      subject: window.subject,
      fills: [
        ...window.damageAppliedFills,
        concentrationSavingThrowFill(concentration, true),
      ],
    });
    const tripSave = requireHole(needsTripSave, "savingThrowOutcome");
    if (needsTripSave.tag !== "needsHoles") {
      throw new Error("Expected the Cunning Strike Trip save.");
    }

    const vexEffects = needsTripSave.state.combatants
      .get(fighterId)
      ?.activeEffects.filter((effect) => effect.kind === "vexNextAttackRoll");
    expect(vexEffects).toEqual([
      expect.objectContaining({
        targetId: goblinId,
        effectRef: expect.any(String),
      }),
    ]);
    expect(needsTripSave.state.combatants.get(goblinId)?.hp).toBe(
      window.state.combatants.get(goblinId)?.hp,
    );
    expect(needsTripSave.state.combatants.get(goblinId)?.tempHp).toBeLessThan(
      40,
    );

    const reopened = battleRuntimeSessionForTest({
      ...window.session,
      state: needsTripSave.state,
    });
    const resolved = requireResolved(
      resolveBattleSubject({
        state: reopened.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          concentrationSavingThrowFill(concentration, true),
          savingThrowOutcomeFill(tripSave, [
            { targetId: goblinId, succeeded: false, naturalD20: 1 },
          ]),
        ],
      }),
    );
    expect(
      resolved.state.combatants
        .get(fighterId)
        ?.activeEffects.filter((effect) => effect.kind === "vexNextAttackRoll"),
    ).toEqual(vexEffects);
    expect(targetTempHp(resolved.state)).toBe(
      targetTempHp(needsTripSave.state),
    );
    const target = resolved.state.combatants.get(goblinId);
    if (target === undefined) throw new Error("Expected Trip target.");
    expect(
      hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, target), "prone"),
    ).toBe(true);
  });

  test("Poison continues through Concentration before requesting tool possession", () => {
    const window = cunningStrikeDamageWindow("poison", {
      targetConcentrating: true,
    });
    const needsConcentration = resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: window.damageAppliedFills,
    });
    const concentration = requireHole(
      needsConcentration,
      "concentrationSavingThrow",
    );
    if (needsConcentration.tag !== "needsHoles") {
      throw new Error("Expected Poison to request Concentration.");
    }

    const needsKit = resolveBattleSubject({
      state: needsConcentration.state,
      subject: window.subject,
      fills: [
        ...window.damageAppliedFills,
        concentrationSavingThrowFill(concentration, true),
      ],
    });
    const kit = requireHole(needsKit, "toolPossessionFacts");
    expect(kit).toMatchObject({ actorId: fighterId });
    if (needsKit.tag !== "needsHoles") {
      throw new Error("Expected Poison to request tool possession.");
    }

    const needsSave = resolveBattleSubject({
      state: needsKit.state,
      subject: window.subject,
      fills: [
        ...window.damageAppliedFills,
        concentrationSavingThrowFill(concentration, true),
        toolPossessionFactsFill(kit, ["poisoners_kit"]),
      ],
    });
    expect(needsSave).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [expect.objectContaining({ kind: "savingThrowOutcome" })],
      },
    });
  });

  test("Stealth Attack continues through Concentration before requesting cover", () => {
    const window = cunningStrikeDamageWindow("stealth_attack", {
      targetConcentrating: true,
      withSupremeSneak: true,
    });
    const needsConcentration = resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: window.damageAppliedFills,
    });
    const concentration = requireHole(
      needsConcentration,
      "concentrationSavingThrow",
    );
    if (needsConcentration.tag !== "needsHoles") {
      throw new Error("Expected Stealth Attack to request Concentration.");
    }

    const needsCover = resolveBattleSubject({
      state: needsConcentration.state,
      subject: window.subject,
      fills: [
        ...window.damageAppliedFills,
        concentrationSavingThrowFill(concentration, true),
      ],
    });
    const cover = requireHole(needsCover, "cunningStrikeEndTurnCoverFacts");
    expect(cover).toMatchObject({ actorId: fighterId });
    if (needsCover.tag !== "needsHoles") {
      throw new Error("Expected Stealth Attack to request cover.");
    }
    expect(
      resolveBattleSubject({
        state: needsCover.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          concentrationSavingThrowFill(concentration, true),
          cunningStrikeEndTurnCoverFactsFill(cover, "total"),
        ],
      }),
    ).toMatchObject({ tag: "resolved" });
  });

  test("Trip eligibility uses effective target size", () => {
    const option = requireCunningStrikeOptionHole(
      cunningStrikeDamagePreview({
        targetStatBlock: largeTargetStatBlock(),
        targetSizeChangeDirection: "increase",
      }).option,
    );

    expect(option.options.map((offered) => offered.optionId)).toEqual([
      "poison",
      "withdraw",
    ]);
  });

  test("Poison doesn't affect a target immune to Poisoned", () => {
    const window = cunningStrikeDamageWindow("poison");
    const immune = battleStateWithAllocatedEffectForTest({
      state: window.state,
      ownerId: goblinId,
      effect: {
        kind: "conditionImmunity",
        condition: "poisoned",
        sourceProcedureRef: requireCunningStrikeOptionProcedureRef(
          window.option,
          "poison",
        ),
        sourceCombatantId: goblinId,
        expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
      },
    });
    const resolve = (fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: immune,
        subject: window.subject,
        fills: [...window.damageAppliedFills, ...fills],
      });
    const kit = toolPossessionFactsFill(
      requireHole(resolve([]), "toolPossessionFacts"),
      ["poisoners_kit"],
    );
    const save = savingThrowOutcomeFill(
      requireHole(resolve([kit]), "savingThrowOutcome"),
      [{ targetId: goblinId, succeeded: false, withoutRoll: true }],
    );

    expect(
      requireResolved(resolve([kit, save]))
        .state.combatants.get(goblinId)
        ?.activeEffects.filter(({ kind }) => kind === "condition"),
    ).toEqual([]);
  });

  test("Poison requires Poisoner's Kit possession, then applies Poisoned with an end-turn repeat save", () => {
    const window = cunningStrikeDamageWindow("poison");
    const poisonProcedureRef = requireCunningStrikeOptionProcedureRef(
      window.option,
      "poison",
    );
    const kit = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: window.damageAppliedFills,
      }),
      "toolPossessionFacts",
    );
    expect(kit).toMatchObject({
      actorId: fighterId,
      toolIds: ["poisoners_kit"],
    });

    const needsSave = resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: [
        ...window.damageAppliedFills,
        toolPossessionFactsFill(kit, ["poisoners_kit"]),
      ],
    });
    const save = requireHole(needsSave, "savingThrowOutcome");
    if (needsSave.tag !== "needsHoles") {
      throw new Error("Expected Cunning Strike Poison saving-throw hole.");
    }
    expect(save).toMatchObject({
      ability: "con",
      dc: { kind: "fixed", dc: difficultyClass(14) },
      targetIds: [goblinId],
    });
    expect(
      resolveBattleSubject({
        state: needsSave.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          savingThrowOutcomeFill(save, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [{ kind: "toolPossessionFacts" }],
      },
    });

    const poisoned = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          toolPossessionFactsFill(kit, ["poisoners_kit"]),
          savingThrowOutcomeFill(save, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const poisonedTarget = poisoned.combatants.get(goblinId);
    if (poisonedTarget === undefined) {
      throw new Error("Expected Cunning Strike Poison target.");
    }
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, poisonedTarget),
        "poisoned",
      ),
    ).toBe(true);
    expect(poisonedTarget.activeEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "condition",
          sourceProcedureRef: poisonProcedureRef,
          sourceCombatantId: fighterId,
          conditions: ["poisoned"],
          end: expect.objectContaining({ kind: "endTurnSave" }),
          expiresAt: {
            kind: "duration",
            durationTicks: elapsedTimeTicks(10),
          },
        }),
      ]),
    );

    const targetTurn = requireResolved(
      endTurn({ state: poisoned, actorId: fighterId }),
    ).state;
    const repeatSaveRequest = endTurn({
      state: targetTurn,
      actorId: goblinId,
    });
    if (repeatSaveRequest.tag !== "needsHoles") {
      throw new Error("Expected Cunning Strike Poison repeat save.");
    }
    assertBattleCheckpointFrontierEnvelopeCodecAcceptsHolesForSubjectForTest({
      snapshot: repeatSaveRequest.snapshot,
      subject: requireOrdinaryFrontier(repeatSaveRequest).replaySubject,
      holes: battleResolutionHolesForTest(repeatSaveRequest),
    });
    const repeatSave = requireHole(repeatSaveRequest, "savingThrowOutcome");
    // ASSUMPTIONS.md A136: the poison isn't magical, so Magic Resistance
    // doesn't reach the save that ends it.
    expect(
      requireHole(
        endTurn({
          state: battleStateWithMagicResistanceForTest(targetTurn, goblinId),
          actorId: goblinId,
        }),
        "savingThrowOutcome",
      ).targetRollModes,
    ).toEqual([]);
    const failedRepeatSave = requireResolved(
      endTurn({
        state: targetTurn,
        actorId: goblinId,
        fills: [
          savingThrowOutcomeFill(repeatSave, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    );
    const maintainedTarget = failedRepeatSave.state.combatants.get(goblinId);
    if (maintainedTarget === undefined) {
      throw new Error(
        "Expected Cunning Strike Poison target after failed repeat save.",
      );
    }
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, maintainedTarget),
        "poisoned",
      ),
    ).toBe(true);
    expect(maintainedTarget.activeEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "condition",
          end: expect.objectContaining({ kind: "endTurnSave" }),
          sourceProcedureRef: poisonProcedureRef,
        }),
      ]),
    );
    expect(snapshotBattle(failedRepeatSave.state).currentActorId).toBe(
      fighterId,
    );
    const afterRepeatSave = requireResolved(
      endTurn({
        state: targetTurn,
        actorId: goblinId,
        fills: [
          savingThrowOutcomeFill(repeatSave, [
            { targetId: goblinId, succeeded: true, withoutRoll: true as const },
          ]),
        ],
      }),
    ).state;
    const recoveredTarget = afterRepeatSave.combatants.get(goblinId);
    if (recoveredTarget === undefined) {
      throw new Error(
        "Expected Cunning Strike Poison target after repeat save.",
      );
    }
    expect(
      hasCondition(
        combatantConditions(BATTLE_WITHOUT_AURAS, recoveredTarget),
        "poisoned",
      ),
    ).toBe(false);
  });

  // RAW rules-glossary.md, "Immunity": a condition you have Immunity to
  // "doesn't affect you in any way."
  test("Poison's failed save leaves a Stat Block immune to Poisoned unaffected", () => {
    const window = cunningStrikeDamageWindow("poison", {
      targetStatBlock: poisonedImmuneTargetStatBlock(),
    });
    const kit = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: window.damageAppliedFills,
      }),
      "toolPossessionFacts",
    );
    const withKit = [
      ...window.damageAppliedFills,
      toolPossessionFactsFill(kit, ["poisoners_kit"]),
    ];
    const save = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: withKit,
      }),
      "savingThrowOutcome",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [...withKit, goblinSaveFill(save, false)],
      }),
    ).state;

    expect(resolved.combatants.get(goblinId)?.activeEffects).toEqual([]);
  });

  // RAW: magic-items.md, "Periapt of Proof against Poison": "While you wear it,
  // you have Immunity to the Poisoned condition".
  test("Poison gives a target who wears a Periapt of Proof against Poison no condition", () => {
    const window = cunningStrikeDamageWindow("poison", {
      targetWornItem: {
        instanceId: OwnedItemInstanceIdSchema.make("periapt:one"),
        unitId: unitId("magic_item_periapt_of_proof_against_poison"),
        benefits: [{ kind: "conditionImmunity", condition: "poisoned" }],
      },
    });
    const resolve = (...fills: readonly BattleFill[]) =>
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [...window.damageAppliedFills, ...fills],
      });
    const kit = toolPossessionFactsFill(
      requireHole(resolve(), "toolPossessionFacts"),
      ["poisoners_kit"],
    );
    const failedSave = savingThrowOutcomeFill(
      requireHole(resolve(kit), "savingThrowOutcome"),
      [{ targetId: goblinId, succeeded: false, withoutRoll: true as const }],
    );
    const { state } = requireResolved(resolve(kit, failedSave));
    expect(state.combatants.get(goblinId)).toMatchObject({
      activeEffects: [],
    });
  });

  test("asks every end-of-turn condition save together, then counted saves", () => {
    const window = cunningStrikeDamageWindow("poison");
    const kit = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: window.damageAppliedFills,
      }),
      "toolPossessionFacts",
    );
    const needsSave = resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: [
        ...window.damageAppliedFills,
        toolPossessionFactsFill(kit, ["poisoners_kit"]),
      ],
    });
    const save = requireHole(needsSave, "savingThrowOutcome");
    const poisoned = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          toolPossessionFactsFill(kit, ["poisoners_kit"]),
          savingThrowOutcomeFill(save, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const spellSave = {
      ability: "wis",
      dc: { kind: "fixed", dc: difficultyClass(12) },
    } as const;
    const withSpellConditions = [
      {
        kind: "condition" as const,
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "synthetic_end_turn_save_spell",
        ),
        sourceCombatantId: fighterId,
        conditions: ["frightened"] as const,
        end: {
          kind: "endTurnSave" as const,
          save: spellSave,
          heightenedSpellTargetDisadvantage: null,
          damageSave: null,
        },
        turnStartDamage: null,
        turnRestriction: null,
        speed: null,
        expiresAt: {
          kind: "duration" as const,
          durationTicks: elapsedTimeTicks(10),
        },
      },
      {
        kind: "condition" as const,
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          "synthetic_counted_save_spell",
        ),
        sourceCombatantId: fighterId,
        conditions: ["blinded"] as const,
        end: {
          kind: "countedEndTurnSave" as const,
          save: spellSave,
          successes: 0,
          failures: 0,
          successThreshold: 3,
          failureThreshold: 3,
          savingThrowDisadvantageAbility: "con" as const,
          lockedIn: false,
        },
        turnStartDamage: null,
        turnRestriction: null,
        speed: null,
        expiresAt: {
          kind: "duration" as const,
          durationTicks: elapsedTimeTicks(10),
        },
      },
    ].reduce(
      (state, effect) =>
        battleStateWithAllocatedEffectForTest({
          state,
          ownerId: goblinId,
          effect,
        }),
      poisoned,
    );
    const targetTurn = requireResolved(
      endTurn({ state: withSpellConditions, actorId: fighterId }),
    ).state;

    const endTurnSaves = endTurn({ state: targetTurn, actorId: goblinId });
    const endTurnSaveHoles = battleResolutionHolesForTest(
      requireNeedsHoles(endTurnSaves),
    );
    expect(endTurnSaveHoles).toEqual([
      expect.objectContaining({
        conditionEndTurnSave: expect.objectContaining({
          conditions: ["poisoned"],
        }),
      }),
      expect.objectContaining({
        conditionEndTurnSave: expect.objectContaining({
          conditions: ["frightened"],
        }),
      }),
    ]);

    const countedSave = endTurn({
      state: targetTurn,
      actorId: goblinId,
      fills: endTurnSaveHoles
        .filter(
          (
            hole,
          ): hole is Extract<
            BattleHole,
            { readonly kind: "savingThrowOutcome" }
          > => hole.kind === "savingThrowOutcome",
        )
        .map((hole) =>
          savingThrowOutcomeFill(hole, [
            {
              targetId: goblinId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ),
    });
    expect(
      battleResolutionHolesForTest(requireNeedsHoles(countedSave)),
    ).toEqual([
      expect.objectContaining({
        conditionCountedEndTurnSave: expect.objectContaining({
          conditions: ["blinded"],
        }),
      }),
    ]);
  });

  test("Withdraw moves up to half Speed after damage without provoking Opportunity Attacks or spending turn movement", () => {
    const window = cunningStrikeDamageWindow("withdraw");
    const move = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: window.damageAppliedFills,
      }),
      "movement",
    );
    expect(move).toMatchObject({
      actorId: fighterId,
      movementBudgetFeet: movementFeet(15),
      speedKinds: [{ kind: "walk", movementBudgetFeet: movementFeet(15) }],
    });

    expect(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [
          ...window.damageAppliedFills,
          movementFill(move, {
            distanceFeet: 15,
            provokedOpportunityAttacks: [
              {
                reactorId: goblinId,
                distanceFeet: movementFeet(5),
                ...attackExecutionSelectionForSubjectForTest(
                  goblinAttackSubject(window.state, "Scimitar"),
                ),
              },
            ],
          }),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: "Cunning Strike movement does not provoke Opportunity Attacks.",
    });

    const fills = [
      ...window.damageAppliedFills,
      movementFill(move, {
        distanceFeet: 15,
        provokedOpportunityAttacks: [],
      }),
    ];
    const resolved = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills,
      }),
    );
    expect(resolved.state.combatants.get(fighterId)).toMatchObject({
      movementSpentFeet: movementFeet(0),
    });
    expectRouteKeepsFromFrightenedSource({
      state: window.state,
      subject: window.subject,
      fills,
      moverId: fighterId,
      sourceId: goblinId,
    });
  });
});

type CunningStrikeOptionId = BattleCunningStrikeOption["optionId"];

// "Cunning Strike": "the effect occurs immediately after the attack's damage
// is dealt". A failed save is the trigger of a Reaction readied for one
// ("Playing the Game", Reactions: "an instant response to a trigger"), so its
// window opens right after the effect, before a Reaction to the damage and
// the hit's work after the damage (ASSUMPTIONS.md A90).
describe("battle runtime: a failed Cunning Strike save opens a saveFailed window", () => {
  test("Trip's failed save opens the window after the damage, and the attack ends once it closes", () => {
    const window = cunningStrikeDamageWindow("trip", {
      readiedSpellOnFailedSave: "ray_of_frost",
    });
    const save = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: window.damageAppliedFills,
      }),
      "savingThrowOutcome",
    );
    const failed = resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: [...window.damageAppliedFills, goblinSaveFill(save, false)],
    });
    expect(failed).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "interruptDecision", trigger: "saveFailed" },
    });
    if (failed.tag !== "needsHoles") {
      throw new Error(`Expected a saveFailed window, got ${failed.tag}.`);
    }
    // The damage is dealt and the Goblin is Prone when the window opens.
    expect(targetTempHp(failed.state)).toBe(22);
    expect(goblinProne(failed.state)).toBe(true);

    const decision = battleFrontierInterruptDecisionForState(failed.state);
    if (decision == null) throw new Error("Expected the saveFailed decision.");
    const resolved = requireResolved(
      resolveBattleInterrupt({
        state: failed.state,
        fill: interruptDecisionFill(decision.decisionHole, {
          kind: "decline",
          responderId: wizardId,
        }),
      }),
    );
    expect(resolved.state.interruptStack).toEqual([]);
    expect(targetTempHp(resolved.state)).toBe(22);
    expect(goblinProne(resolved.state)).toBe(true);
    expect(resolved.snapshot.turn.actionResources).toHaveLength(0);
  });

  test("Trip's failed save after a declined Reaction to the attack's damage opens the window", () => {
    const window = cunningStrikeDamageWindow("trip", {
      readiedSpellOnFailedSave: "ray_of_frost",
      withDamageCuttingWordsBard: true,
    });
    const damageWindow = resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: window.damageAppliedFills,
    });
    expect(damageWindow).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "interruptDecision", trigger: "attackDamage" },
    });
    if (damageWindow.tag !== "needsHoles") {
      throw new Error(
        `Expected the attackDamage window, got ${damageWindow.tag}.`,
      );
    }
    const declined = resolveBattleInterrupt({
      state: damageWindow.state,
      fill: interruptDecisionFill(
        battleFrontierInterruptDecisionForState(damageWindow.state)!
          .decisionHole,
        { kind: "decline", responderId: cuttingWordsBardId },
      ),
    });
    const save = requireHole(declined, "savingThrowOutcome");
    if (declined.tag !== "needsHoles") {
      throw new Error(`Expected Trip's save, got ${declined.tag}.`);
    }
    const failed = resolveBattleSubject({
      state: declined.state,
      subject: window.subject,
      fills: [...window.damageAppliedFills, goblinSaveFill(save, false)],
    });
    expect(failed).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "interruptDecision", trigger: "saveFailed" },
    });
    if (failed.tag !== "needsHoles") {
      throw new Error(`Expected a saveFailed window, got ${failed.tag}.`);
    }
    expect(targetTempHp(failed.state)).toBe(22);
    expect(goblinProne(failed.state)).toBe(true);
    const resolved = requireResolved(
      resolveBattleInterrupt({
        state: failed.state,
        fill: interruptDecisionFill(
          battleFrontierInterruptDecisionForState(failed.state)!.decisionHole,
          { kind: "decline", responderId: wizardId },
        ),
      }),
    );
    expect(resolved.state.interruptStack).toEqual([]);
    expect(targetTempHp(resolved.state)).toBe(22);
  });

  test("a host answers Trip's save alone, then declines the window, and the attack ends", () => {
    const window = cunningStrikeDamageWindow("trip", {
      readiedSpellOnFailedSave: "ray_of_frost",
    });
    const asked = settleBattleRuntimeTransaction({
      session: window.session,
      transaction: null,
      operation: {
        kind: "ordinarySubject",
        subject: window.subject,
        fills: window.damageAppliedFills,
      },
    });
    const failed = settleBattleRuntimeTransaction({
      ...transactionNextAnswerForTest(asked),
      operation: {
        kind: "ordinarySubject",
        subject: window.subject,
        fills: [
          goblinSaveFill(
            transactionHoleForTest(asked, "savingThrowOutcome"),
            false,
          ),
        ],
      },
    });
    if (failed.tag !== "needsHoles") {
      throw new Error(`Expected the saveFailed window, got ${failed.tag}.`);
    }
    expect(failed.resolution.envelope.frontier).toMatchObject({
      kind: "interruptDecision",
      trigger: "saveFailed",
    });
    const settled = settleBattleRuntimeTransaction({
      ...transactionNextAnswerForTest(failed),
      operation: {
        kind: "interruptDecision",
        fill: interruptDecisionFill(
          battleFrontierInterruptDecisionForState(
            failed.resolution.session.state,
          )!.decisionHole,
          { kind: "decline", responderId: wizardId },
        ),
      },
    });
    if (settled.tag !== "settled") {
      throw new Error(`Expected the attack to end, got ${settled.tag}.`);
    }
    expect(targetTempHp(settled.session.state)).toBe(22);
    expect(goblinProne(settled.session.state)).toBe(true);
  });

  test("Trip's failed save at an Opportunity Attack opens no window (ASSUMPTIONS.md A90)", () => {
    const window = cunningStrikeOpportunityAttackDamageWindow("trip", {
      readiedSpellOnFailedSave: "ray_of_frost",
    });
    const save = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: window.damageAppliedFills,
      }),
      "savingThrowOutcome",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [...window.damageAppliedFills, goblinSaveFill(save, false)],
      }),
    );
    expect(goblinProne(resolved.state)).toBe(true);
  });

  test("Poison's failed save opens the window once the Poisoner's Kit is shown", () => {
    const window = cunningStrikeDamageWindow("poison", {
      readiedSpellOnFailedSave: "ray_of_frost",
    });
    const kit = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: window.damageAppliedFills,
      }),
      "toolPossessionFacts",
    );
    const withKit = [
      ...window.damageAppliedFills,
      toolPossessionFactsFill(kit, ["poisoners_kit"]),
    ];
    const save = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: withKit,
      }),
      "savingThrowOutcome",
    );
    const failed = resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: [...withKit, goblinSaveFill(save, false)],
    });
    expect(failed).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "interruptDecision", trigger: "saveFailed" },
    });
    if (failed.tag !== "needsHoles") {
      throw new Error(`Expected a saveFailed window, got ${failed.tag}.`);
    }
    const goblin = failed.state.combatants.get(goblinId);
    expect(
      goblin !== undefined &&
        hasCondition(
          combatantConditions(BATTLE_WITHOUT_AURAS, goblin),
          "poisoned",
        ),
    ).toBe(true);
  });

  test("Trip's failed save at an Opportunity Attack opens no window after a Reaction to its damage roll either", () => {
    const window = cunningStrikeOpportunityAttackDamageWindow("trip", {
      readiedSpellOnFailedSave: "ray_of_frost",
      withDamageCuttingWordsBard: true,
    });
    const damageWindow = resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: window.damageAppliedFills,
    });
    expect(damageWindow).toMatchObject({
      tag: "needsHoles",
      frontier: { kind: "interruptDecision", trigger: "attackDamage" },
    });
    if (damageWindow.tag !== "needsHoles") {
      throw new Error(
        `Expected the attackDamage window, got ${damageWindow.tag}.`,
      );
    }
    const declined = resolveBattleInterrupt({
      state: damageWindow.state,
      fill: interruptDecisionFill(
        battleFrontierInterruptDecisionForState(damageWindow.state)!
          .decisionHole,
        { kind: "decline", responderId: cuttingWordsBardId },
      ),
    });
    const save = requireHole(declined, "savingThrowOutcome");
    if (declined.tag !== "needsHoles") {
      throw new Error(`Expected Trip's save, got ${declined.tag}.`);
    }
    const resolved = requireResolved(
      resolveBattleSubject({
        state: declined.state,
        subject: window.subject,
        fills: [...window.damageAppliedFills, goblinSaveFill(save, false)],
      }),
    );
    expect(goblinProne(resolved.state)).toBe(true);
  });

  test("Trip's successful save opens no window", () => {
    const window = cunningStrikeDamageWindow("trip", {
      readiedSpellOnFailedSave: "ray_of_frost",
    });
    const save = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: window.damageAppliedFills,
      }),
      "savingThrowOutcome",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [...window.damageAppliedFills, goblinSaveFill(save, true)],
      }),
    );
    expect(goblinProne(resolved.state)).toBe(false);
  });
});

type CunningStrikeBattleInput = {
  readonly targetSizeChangeDirection?: "increase" | "decrease";
  readonly targetConcentrating?: boolean;
  readonly targetStatBlock?: ReturnType<typeof statBlockRecord>;
  /** A character target who wears this magic item. */
  readonly targetWornItem?: WornItem;
  readonly withOffHandAttack?: boolean;
  readonly withSneakAttackAlly?: boolean;
  readonly withSupremeSneak?: boolean;
  readonly withVex?: boolean;
  /** A Dagger that deals flat damage, like the SRD Blowgun's "1 Piercing". */
  readonly withFlatDagger?: boolean;
  /** The spell a Wizard readies before the Rogue for a failed save. */
  readonly readiedSpellOnFailedSave?: "ray_of_frost" | "fire_bolt";
  readonly withHellishRebukeTarget?: boolean;
  readonly damageResponseTrialTargetTempHp?: number;
  readonly withSlowSling?: boolean;
  /** A Bard who can take Cutting Words to the attack's damage roll. */
  readonly withDamageCuttingWordsBard?: boolean;
};

const cunningStrikeAllyId = combatantId("cunning-strike-ally");

function testFlatDaggerAttack(): ReturnType<typeof testDaggerAttack> {
  const dagger = testDaggerAttack();
  return {
    ...dagger,
    weapon: {
      ...dagger.weapon,
      damage: { kind: "flat", amount: 1, damageType: "piercing" },
    },
  };
}
const cuttingWordsBardId = combatantId("cutting-words-bard");

function supremeSneakFeature(): NonNullable<
  Parameters<typeof characterSeed>[0]["unitFeatures"]
>[number] {
  return characterBattleFeatureInitForTest(
    unitLibrary.requireUnit("rogue_supreme_sneak"),
    [{ className: "rogue", level: classLevel(9) }],
  );
}

function supremeSneakUnitRefs(): ReturnType<typeof cunningStrikeUnitRefs> {
  const unit = unitLibrary.requireUnit("rogue_supreme_sneak");
  const support = battleCunningStrikeOptionGrantSupportForUnit(unit);
  if (support === null) {
    throw new Error("Expected Supreme Sneak option-grant support profile.");
  }
  return [
    ...cunningStrikeUnitRefs(),
    {
      unit: unitLibrary.requireUnit(unit.id),
      supportProfiles: [support],
    },
  ];
}

/** The decision taking the rogue's Sneak Attack at the attack's hit. */
function takeSneakAttackAt(
  session: BattleRuntimeSession,
  roll: BattleHole,
): ReturnType<typeof attackDamageUseDecisionFill> {
  return attackDamageUseDecisionFill(
    roll.holeId,
    requireCharacterUnitProcedureRefForTest(
      session,
      fighterId,
      "rogue_sneak_attack",
    ),
  );
}

function cunningStrikeDamagePreview(input: CunningStrikeBattleInput = {}): {
  readonly session: BattleRuntimeSession;
  readonly state: BattleState;
  readonly subject: ReturnType<typeof fighterAttackSubject>;
  readonly target: BattleHole;
  readonly roll: BattleHole;
  readonly attackRoll: {
    readonly total: number;
    readonly naturalD20: number;
    readonly rollMode: "advantage";
  };
  readonly takeSneakAttack: ReturnType<typeof attackDamageUseDecisionFill>;
  /** The Cunning Strike question the hit asks once Sneak Attack is taken. */
  readonly option: BattleHole;
} {
  const session = cunningStrikeBattle(input);
  const state = session.state;
  const subject = fighterAttackSubject(
    state,
    input.withSlowSling ? "Sling" : input.withVex ? "Shortsword" : "Dagger",
  );
  const target = attackInitialTargetHole(state, subject);
  const roll = attackRollHoleAfterTarget(state, target, subject);
  const damageResponseTrial =
    input.damageResponseTrialTargetTempHp !== undefined;
  if (damageResponseTrial) {
    expect(roll).toMatchObject({ kind: "attackRoll", attackBonus: 6 });
  }
  const attackRoll = {
    total: 15,
    naturalD20: damageResponseTrial ? 9 : 10,
    rollMode: "advantage" as const,
  };
  const takeSneakAttack = takeSneakAttackAt(session, roll);
  const option = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        cunningStrikeTargetFill(target, input),
        attackRollFill(roll, attackRoll),
        takeSneakAttack,
      ],
    }),
    "cunningStrikeOption",
  );

  return {
    session,
    state,
    subject,
    target,
    roll,
    attackRoll,
    takeSneakAttack,
    option,
  };
}

type CunningStrikeStagedDamageWindow = {
  readonly session: BattleRuntimeSession;
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly damageAppliedFills: readonly BattleFill[];
};

function cunningStrikeDamageWindow(
  optionId: CunningStrikeOptionId,
  input: CunningStrikeBattleInput = {},
): CunningStrikeStagedDamageWindow & {
  readonly option: BattleHole;
  /** The damage roll asked once the option is chosen. */
  readonly damage: BattleHole;
} {
  const {
    session,
    state,
    subject,
    target,
    roll,
    attackRoll,
    takeSneakAttack,
    option,
  } = cunningStrikeDamagePreview(input);
  const prefixFills = [
    cunningStrikeTargetFill(target, input),
    attackRollFill(roll, attackRoll),
    takeSneakAttack,
  ];

  return {
    session,
    state,
    subject,
    option,
    damage: requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...prefixFills,
          cunningStrikeOptionFill(option, { kind: "use", optionId }),
        ],
      }),
      "rolledDice",
    ),
    damageAppliedFills: cunningStrikeDamageAppliedFills({
      state,
      subject,
      prefixFills,
      option,
      optionId,
      sneakAttackResultsAfterCost:
        optionId === "stealth_attack" ? [6, 5, 4, 3] : [6, 5],
    }),
  };
}

function cunningStrikeOffHandDamageWindow(
  optionId: CunningStrikeOptionId,
): CunningStrikeStagedDamageWindow {
  const session = cunningStrikeBattle({
    withOffHandAttack: true,
    withSneakAttackAlly: true,
  });
  const state = session.state;
  const attackSubject = fighterAttackSubject(state, "Shortsword");
  const attackTarget = attackInitialTargetHole(state, attackSubject);
  const qualifyingAttackRoll = attackRollHoleAfterTarget(
    state,
    attackTarget,
    attackSubject,
  );
  const afterQualifyingAttack = requireResolved(
    resolveBattleSubject({
      state,
      subject: attackSubject,
      fills: [
        targetFill(attackTarget, goblinId),
        attackRollFill(qualifyingAttackRoll, {
          total: 1,
          naturalD20: 1,
          rollMode: "advantage",
        }),
      ],
    }),
  ).state;
  const subject = characterBonusAttackSubjectForTest(
    afterQualifyingAttack,
    fighterId,
    "offHandAttack",
  );
  const target = requireHole(
    resolveBattleSubject({ state: afterQualifyingAttack, subject, fills: [] }),
    "targetChoice",
  );
  const targetSelection = attackTargetFill(
    target,
    fighterId,
    goblinId,
    undefined,
    [
      {
        kind: "attackerAllyWithin5FeetOfTarget",
        attackerId: fighterId,
        targetId: goblinId,
        allyId: cunningStrikeAllyId,
      },
    ],
  );
  const roll = requireHole(
    resolveBattleSubject({
      state: afterQualifyingAttack,
      subject,
      fills: [targetSelection],
    }),
    "attackRoll",
  );
  const attackRoll = { total: 15, naturalD20: 10 };
  const hitFills = [
    targetSelection,
    attackRollFill(roll, attackRoll),
    takeSneakAttackAt(session, roll),
  ];
  const option = requireHole(
    resolveBattleSubject({
      state: afterQualifyingAttack,
      subject,
      fills: hitFills,
    }),
    "cunningStrikeOption",
  );

  return {
    session: battleRuntimeSessionForTest({
      ...session,
      state: afterQualifyingAttack,
    }),
    state: afterQualifyingAttack,
    subject,
    damageAppliedFills: cunningStrikeDamageAppliedFills({
      state: afterQualifyingAttack,
      subject,
      prefixFills: hitFills,
      option,
      optionId,
    }),
  };
}

function cunningStrikeOpportunityAttackDamageWindow(
  optionId: CunningStrikeOptionId,
  input: CunningStrikeBattleInput = {},
): CunningStrikeStagedDamageWindow {
  const { session, startedReaction, subject, hitFills } =
    cunningStrikeOpportunityAttackHit(input);
  const option = requireHole(
    resolveBattleSubject({
      state: startedReaction.state,
      subject,
      fills: hitFills,
    }),
    "cunningStrikeOption",
  );

  return {
    session: battleRuntimeSessionForTest({
      ...session,
      state: startedReaction.state,
    }),
    state: startedReaction.state,
    subject,
    damageAppliedFills: cunningStrikeDamageAppliedFills({
      state: startedReaction.state,
      subject,
      prefixFills: hitFills,
      option,
      optionId,
    }),
  };
}

/** The Rogue's Opportunity Attack hit with Advantage and Sneak Attack taken. */
function cunningStrikeOpportunityAttackHit(
  input: CunningStrikeBattleInput = {},
) {
  const session = cunningStrikeBattle({ ...input, withSneakAttackAlly: true });
  const state = requireResolved(
    endTurn({
      state: session.state,
      actorId: fighterId,
    }),
  ).state;
  const moveSubject = {
    tag: "runtimeCommand",
    actorId: goblinId,
    command: "move",
  } as const;
  const move = requireHole(
    resolveBattleSubject({ state, subject: moveSubject, fills: [] }),
    "movement",
  );
  const awaitingReaction = resolveBattleSubject({
    state,
    subject: moveSubject,
    fills: [
      movementFill(move, {
        distanceFeet: 5,
        provokedOpportunityAttacks: [
          {
            reactorId: fighterId,
            distanceFeet: movementFeet(5),
            ...attackExecutionSelectionForSubjectForTest(
              fighterAttackSubject(state, "Dagger"),
            ),
          },
        ],
      }),
    ],
  });
  if (awaitingReaction.tag !== "needsHoles") {
    throw new Error("Expected Cunning Strike Opportunity Attack interrupt.");
  }
  const choice = reactionChoiceWithSubject(
    battleFrontierInterruptDecisionForState(awaitingReaction.state)!.choices,
  );
  const startedReaction = resolveBattleInterrupt({
    state: awaitingReaction.state,
    fill: interruptDecisionFill(
      battleFrontierInterruptDecisionForState(awaitingReaction.state)!
        .decisionHole,
      {
        kind: "resolve",
        responderId: fighterId,
        choice: opportunityAttackProcedureSelectionForTest(choice),
      },
    ),
  });
  if (startedReaction.tag !== "needsHoles") {
    throw new Error(
      `Expected Cunning Strike Opportunity Attack roll, got ${startedReaction.tag}${
        startedReaction.tag === "invalid" ? `: ${startedReaction.message}` : ""
      }.`,
    );
  }
  const subject = choice.subject;
  const roll = requireHole(startedReaction, "attackRoll");
  const attackRoll = {
    total: 15,
    naturalD20: 10,
    rollMode: "advantage" as const,
  };
  const hitFills = [
    attackRollFill(roll, attackRoll),
    takeSneakAttackAt(session, roll),
  ] as const;
  return { session, startedReaction, subject, hitFills };
}

function cunningStrikeDamageAppliedFills(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly prefixFills: readonly BattleFill[];
  /** The hit's Cunning Strike question. */
  readonly option: BattleHole;
  readonly optionId: CunningStrikeOptionId;
  readonly sneakAttackResultsAfterCost?: readonly number[];
}): readonly BattleFill[] {
  const throughOption = [
    ...input.prefixFills,
    cunningStrikeOptionFill(input.option, {
      kind: "use",
      optionId: input.optionId,
    }),
  ];
  const damage = requireHole(
    resolveBattleSubject({
      state: input.state,
      subject: input.subject,
      fills: throughOption,
    }),
    "rolledDice",
  );
  const throughDamageRoll = [
    ...throughOption,
    damageRollFillWithGroups(damage, [
      [4],
      [...(input.sneakAttackResultsAfterCost ?? [6, 5])],
    ]),
  ];
  const afterDamageRoll = resolveBattleSubject({
    state: input.state,
    subject: input.subject,
    fills: throughDamageRoll,
  });
  const disposition =
    afterDamageRoll.tag === "needsHoles"
      ? battleResolutionHolesForTest(afterDamageRoll).find(
          (hole) => hole.kind === "attackDamageDisposition",
        )
      : undefined;
  return disposition === undefined
    ? throughDamageRoll
    : [
        ...throughDamageRoll,
        attackDamageDispositionFill(disposition, {
          kind: "ordinaryDamage",
        }),
      ];
}

function expectStagedTripResumeSingleAppliesDamage(
  window: CunningStrikeStagedDamageWindow,
): BattleState {
  const needsTripSave = resolveBattleSubject({
    state: window.state,
    subject: window.subject,
    fills: window.damageAppliedFills,
  });
  const tripSave = requireHole(needsTripSave, "savingThrowOutcome");
  if (needsTripSave.tag !== "needsHoles") {
    throw new Error("Expected Cunning Strike Trip staged save.");
  }
  expect(targetTempHp(needsTripSave.state)).toBe(40);
  const finalFills = [
    ...window.damageAppliedFills,
    savingThrowOutcomeFill(tripSave, [
      { targetId: goblinId, succeeded: false, withoutRoll: true as const },
    ]),
  ];
  const direct = requireResolved(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: finalFills,
    }),
  );
  const staged = requireResolved(
    resolveBattleSubject({
      state: needsTripSave.state,
      subject: window.subject,
      fills: finalFills,
    }),
  );
  expect(targetTempHp(staged.state)).toBe(targetTempHp(direct.state));
  const target = staged.state.combatants.get(goblinId);
  if (target === undefined) {
    throw new Error("Expected Cunning Strike staged target.");
  }
  expect(
    hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, target), "prone"),
  ).toBe(true);
  return staged.state;
}

function rogueSeedWithSimpleWeaponProficiency(
  input: Parameters<typeof characterSeed>[0],
): ReturnType<typeof characterSeed> {
  const seed = characterSeed(input);
  return {
    ...seed,
    creatureInit: {
      ...seed.creatureInit,
      weaponProficiencies: [{ kind: "weapon_category", category: "simple" }],
    },
  };
}

function cunningStrikeBattle(
  input: CunningStrikeBattleInput = {},
): BattleRuntimeSession {
  const trialTempHp = input.damageResponseTrialTargetTempHp;
  const rogueSeed =
    trialTempHp === undefined
      ? characterSeed
      : rogueSeedWithSimpleWeaponProficiency;
  const attack = input.withSlowSling
    ? {
        ...testCharacterWeaponAttackForUnit(unitId("weapon_sling")),
        ability: "dex" as const,
      }
    : input.withVex
      ? testVexShortswordAttack()
      : input.withOffHandAttack
        ? testShortswordAttack()
        : input.withFlatDagger
          ? testFlatDaggerAttack()
          : trialTempHp !== undefined
            ? {
                ...testDaggerAttack(),
                ability: "dex" as const,
                attackBonus: attackBonus(6),
              }
            : testDaggerAttack();
  const started = startBattleSessionRight({
    battleId: battleId("battle-cunning-strike"),
    combatants: [
      ...(input.readiedSpellOnFailedSave !== undefined
        ? [
            characterSeed({
              combatantId: wizardId,
              displayName: "Wizard",
              initiative: 30,
              attack: null,
              spellcasting: wizardSpellcasting({
                cantrips: [spellRecord(input.readiedSpellOnFailedSave)],
              }),
            }),
          ]
        : []),
      rogueSeed({
        displayName: "Cunning Strike Rogue",
        initiative: 20,
        classLevels: [
          {
            className: "rogue",
            level: input.withSupremeSneak === true ? 9 : 5,
          },
          ...(input.targetSizeChangeDirection === undefined
            ? []
            : [{ className: "wizard" as const, level: 3 }]),
          ...(trialTempHp !== undefined
            ? [{ className: "warlock" as const, level: 1 }]
            : []),
        ],
        d20Statistics: testCharacterD20Statistics({ dex: 16 }),
        unitFeatures: [
          sneakAttackFeature({
            classLevel: input.withSupremeSneak === true ? 9 : 5,
          }),
          cunningStrikeFeature(),
          ...(input.withSupremeSneak === true ? [supremeSneakFeature()] : []),
        ],
        characterUnitRefs: [
          ...(input.withSupremeSneak === true
            ? supremeSneakUnitRefs()
            : cunningStrikeUnitRefs()),
          ...(input.withVex
            ? [admittedWeaponMasteryUnitRef("mastery_vex")]
            : []),
          ...(input.withSlowSling
            ? [admittedWeaponMasteryUnitRef("mastery_slow")]
            : []),
        ],
        ...(input.withVex ? { weaponMasteries: vexShortswordMasteries } : {}),
        ...(input.withSlowSling
          ? { weaponMasteries: [{ weaponUnitId: unitId("weapon_sling") }] }
          : {}),
        attack,
        ...(trialTempHp !== undefined
          ? {
              currentHp: 30,
              maxHp: 30,
              d20Statistics: testCharacterD20Statistics({ dex: 16, cha: 16 }),
              spellcasting: responseTrialWarlockSpellcasting({
                count: 1,
                proficiency: 3,
              }),
            }
          : {}),
        ...(input.withSlowSling
          ? { ammunitionStocks: [battleAmmunitionStock("sling_bullet", 20)] }
          : {}),
        ...(input.targetSizeChangeDirection === undefined
          ? {}
          : {
              spellcasting: {
                ...wizardSpellcasting({
                  preparedSpells: [spellRecord("enlarge_reduce")],
                  spellSlots: [{ spellLevel: 2, count: 1 }],
                }),
                spellcastingSource: {
                  tag: "classSpellcasting" as const,
                  className: "wizard" as const,
                  abilityModifier: 3,
                },
              },
            }),
        ...(input.withOffHandAttack === true
          ? {
              offHandAttack: testDaggerAttack(),
              selectedLoadout: {
                weapon: {
                  itemId: battleObjectId("main:weapon_shortsword"),
                  unitId: unitId("weapon_shortsword"),
                  grip: "one_handed" as const,
                },
                offHandWeapon: {
                  itemId: battleObjectId("off:weapon_dagger"),
                  unitId: unitId("weapon_dagger"),
                },
              },
            }
          : {}),
      }),
      ...(input.withDamageCuttingWordsBard === true
        ? [
            characterSeed({
              combatantId: cuttingWordsBardId,
              displayName: "Cutting Words Bard",
              initiative: 5,
              classLevels: [{ className: "bard", level: 3 }],
              attack: null,
              resources: [
                cuttingWordsResource({ unit: cuttingWordsDamageOnlyUnit() }),
              ],
              characterUnitRefs: [
                {
                  unit: cuttingWordsDamageOnlyUnit(),
                  supportProfiles: ["reactionRollOrDamageReduction"],
                },
              ],
            }),
          ]
        : []),
      ...(input.withSneakAttackAlly === true
        ? [
            characterSeed({
              combatantId: cunningStrikeAllyId,
              displayName: "Cunning Strike Ally",
              initiative: 5,
              attack: null,
            }),
          ]
        : []),
      input.withHellishRebukeTarget === true
        ? characterSeed({
            combatantId: goblinId,
            displayName: "Cunning Strike Warlock Target",
            initiative: 10,
            ...(trialTempHp !== undefined
              ? {
                  currentHp: 24,
                  maxHp: 24,
                  tempHp: trialTempHp,
                  d20Statistics: testCharacterD20Statistics({
                    con: 18,
                    cha: 16,
                  }),
                }
              : { tempHp: 40 }),
            classLevels: [
              {
                className: "warlock",
                level: trialTempHp !== undefined ? 2 : 3,
              },
            ],
            spellcasting: responseTrialWarlockSpellcasting(
              trialTempHp !== undefined
                ? { count: 2, proficiency: 2 }
                : undefined,
            ),
          })
        : input.targetConcentrating === true
          ? characterSeed({
              combatantId: goblinId,
              displayName: "Concentrating Cunning Strike Target",
              initiative: 25,
              tempHp: 40,
              classLevels: [{ className: "wizard", level: 5 }],
              spellcasting: wizardSpellcasting({
                preparedSpells: [spellRecord("fly")],
                spellSlots: [{ spellLevel: 3, count: 1 }],
              }),
            })
          : input.targetWornItem !== undefined
            ? characterSeed({
                combatantId: goblinId,
                displayName: "Worn Item Cunning Strike Target",
                initiative: 10,
                tempHp: 40,
                attack: null,
                selectedLoadout: { wornItems: [input.targetWornItem] },
              })
            : statBlockCreatureInit({
                initiative: 10,
                tempHp: 40,
                ...(input.targetStatBlock === undefined
                  ? {}
                  : { statBlock: input.targetStatBlock }),
              }),
    ],
  });
  const session =
    trialTempHp !== undefined
      ? readyRayForTripThroughTransactions(started)
      : input.readiedSpellOnFailedSave !== undefined
        ? battleRuntimeSessionForTest({
            ...started,
            state: spellReadiedForFailedSave(
              started,
              input.readiedSpellOnFailedSave,
            ),
          })
        : started;
  const concentrationSession =
    input.targetConcentrating === true
      ? battleRuntimeSessionForTest({
          ...session,
          state: requireResolved(
            endTurn({
              state: castFlyAndAdvanceToCasterTurnForTest({
                session,
                casterId: goblinId,
                targetId: goblinId,
              }).state,
              actorId: goblinId,
            }),
          ).state,
        })
      : session;
  const visibleState =
    input.targetSizeChangeDirection === undefined
      ? concentrationSession.state
      : castCunningStrikeSizeChange(
          concentrationSession,
          input.targetSizeChangeDirection,
        );
  const rogue = visibleState.combatants.get(fighterId);
  if (rogue === undefined) {
    throw new Error("Expected Cunning Strike rogue combatant.");
  }
  const target = visibleState.combatants.get(goblinId);
  if (target === undefined) {
    throw new Error("Expected Cunning Strike target combatant.");
  }
  return battleRuntimeSessionForTest({
    ...session,
    state: {
      ...visibleState,
      combatants: new Map(visibleState.combatants)
        .set(fighterId, {
          ...rogue,
          hidden: { discoveryDc: difficultyClass(16) },
        })
        .set(goblinId, target),
    },
  });
}

function responseTrialWarlockSpellcasting(pact?: {
  readonly count: number;
  readonly proficiency: number;
}) {
  return {
    ...wizardSpellcasting({
      className: "warlock",
      cantrips: [],
      preparedSpells: [spellRecord("hellish_rebuke")],
      spellSlots: [{ spellLevel: 1, count: 1 }],
    }),
    ...(pact === undefined
      ? {}
      : {
          proficiencyBonus: proficiencyBonus(pact.proficiency),
          spellSlots: [
            {
              slotPool: "pactMagic" as const,
              spellLevel: 1,
              count: pact.count,
            },
          ],
        }),
  };
}

function readyRayForTripThroughTransactions(session: BattleRuntimeSession) {
  const { subject } = findAct(session, {
    tag: "actionSpell",
    actorId: wizardId,
    invocation: cantripSpellInvocationRef("ray_of_frost", "spellAttackDamage"),
    mode: { tag: "ready", trigger: "saveFailed" },
  });
  const ready = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  if (ready.tag !== "settled")
    throw new Error(`Expected Ready to settle, got ${ready.tag}`);
  expect(ready.session.state.currentTurnResources.actionTakenThisTurn).toBe(
    true,
  );
  expect(ready.session.state.readiedSpells.has(wizardId)).toBe(true);
  expect(
    ready.session.state.combatants.get(wizardId)?.concentration,
  ).not.toBeNull();
  return endTurnThroughTransaction(ready.session, wizardId);
}

function endTurnThroughTransaction(
  session: BattleRuntimeSession,
  actorId: typeof wizardId,
): BattleRuntimeSession {
  const { subject } = findAct(session, {
    tag: "runtimeCommand",
    command: "endTurn",
    actorId,
  });
  const ended = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: [] },
  });
  if (ended.tag !== "settled")
    throw new Error(`Expected End Turn to settle, got ${ended.tag}`);
  return ended.session;
}

/** The Wizard readies the selected spell for a failed save, then ends its turn. */
function spellReadiedForFailedSave(
  session: BattleRuntimeSession,
  spellId: "ray_of_frost" | "fire_bolt",
): BattleState {
  const ready = requireResolved(
    resolveReadySpellForTest({
      state: session.state,
      actorId: wizardId,
      procedureRef: requireCharacterSpellProcedureRefForTest(
        session,
        wizardId,
        cantripSpellInvocationRef(spellId, "spellAttackDamage"),
      ),
      trigger: "saveFailed",
    }),
  );
  return requireResolved(endTurn({ state: ready.state, actorId: wizardId }))
    .state;
}

function castCunningStrikeSizeChange(
  session: BattleRuntimeSession,
  direction: "increase" | "decrease",
): BattleState {
  const expected = spellSlotInvocationRef(
    "enlarge_reduce",
    2,
    direction === "increase" ? "creatureSizeIncrease" : "creatureSizeDecrease",
  );
  const act = requireActorAdmittedSpellActForTest({
    session,
    actorId: fighterId,
    subjectTag: "actionSpell",
    invocationRef: expected,
  });
  const target = requireHole(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [],
    }),
    "targetChoice",
  );
  const cast = requireResolved(
    resolveBattleSubject({
      state: session.state,
      subject: act.subject,
      fills: [
        knownWillingSpellTargetFill(
          target,
          "enlarge_reduce",
          fighterId,
          goblinId,
        ),
      ],
    }),
  );
  return advanceToActorNextTurnForTest(cast.state, fighterId);
}

function largeTargetStatBlock(): ReturnType<typeof statBlockRecord> {
  const base = statBlockRecord();
  return {
    ...base,
    id: parseSharedStatBlockId(
      "stat_block_synthetic_cunning_strike_large_target",
    ),
    name: "Synthetic Cunning Strike Large Target",
    statBlock: {
      ...base.statBlock,
      size: "large",
    },
  };
}

function poisonedImmuneTargetStatBlock(): ReturnType<typeof statBlockRecord> {
  const base = statBlockRecord();
  return {
    ...base,
    id: parseSharedStatBlockId(
      "stat_block_synthetic_cunning_strike_poisoned_immune_target",
    ),
    name: "Synthetic Cunning Strike Poisoned-Immune Target",
    statBlock: {
      ...base.statBlock,
      immunities: decodeCreatureImmunityDeclarationSync({
        conditions: ["poisoned"],
      }),
    },
  };
}

function requireCunningStrikeOptionHole(
  hole: BattleHole,
): Extract<BattleHole, { readonly kind: "cunningStrikeOption" }> {
  if (hole.kind !== "cunningStrikeOption") {
    throw new Error("Expected the hit's Cunning Strike question.");
  }
  return hole;
}

/** The fill choosing a Cunning Strike option the hole offers, or none. */
function cunningStrikeOptionFill(
  hole: BattleHole,
  choice:
    | { readonly kind: "decline" }
    | { readonly kind: "use"; readonly optionId: CunningStrikeOptionId },
): Extract<BattleFill, { readonly kind: "cunningStrikeOption" }> {
  const question = requireCunningStrikeOptionHole(hole);
  if (choice.kind === "decline") {
    return {
      kind: "cunningStrikeOption",
      holeId: question.holeId,
      value: { kind: "decline" },
    };
  }
  return {
    kind: "cunningStrikeOption",
    holeId: question.holeId,
    value: {
      kind: "use",
      option: {
        procedureRef: requireCunningStrikeOptionProcedureRef(
          question,
          choice.optionId,
        ),
        optionId: choice.optionId,
      },
    },
  };
}

function requireCunningStrikeOptionProcedureRef(
  hole: BattleHole,
  optionId: CunningStrikeOptionId,
) {
  const option = requireCunningStrikeOptionHole(hole).options.find(
    (candidate) => candidate.optionId === optionId,
  );
  if (option === undefined) {
    throw new Error(`Expected Cunning Strike ${optionId} option.`);
  }
  return option.procedureRef;
}

function toolPossessionFactsFill(
  hole: BattleHole,
  toolIdsOnPerson: readonly "poisoners_kit"[],
): Extract<BattleFill, { readonly kind: "toolPossessionFacts" }> {
  if (hole.kind !== "toolPossessionFacts") {
    throw new Error("Expected toolPossessionFacts hole.");
  }
  return {
    kind: "toolPossessionFacts",
    holeId: hole.holeId,
    value: { toolIdsOnPerson },
  };
}

function cunningStrikeEndTurnCoverFactsFill(
  hole: BattleHole,
  cover: Extract<
    BattleFill,
    { readonly kind: "cunningStrikeEndTurnCoverFacts" }
  >["value"]["cover"],
): Extract<BattleFill, { readonly kind: "cunningStrikeEndTurnCoverFacts" }> {
  if (hole.kind !== "cunningStrikeEndTurnCoverFacts") {
    throw new Error("Expected Cunning Strike end-turn cover facts hole.");
  }
  return {
    kind: "cunningStrikeEndTurnCoverFacts",
    holeId: hole.holeId,
    value: { cover },
  };
}

function targetTempHp(state: BattleState): number {
  return Number(state.combatants.get(goblinId)?.tempHp ?? 0);
}

function goblinSaveFill(
  hole: BattleHole,
  succeeded: boolean,
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  return savingThrowOutcomeFill(hole, [
    { targetId: goblinId, succeeded, withoutRoll: true as const },
  ]);
}

function goblinProne(state: BattleState): boolean {
  const goblin = state.combatants.get(goblinId);
  return (
    goblin !== undefined &&
    hasCondition(combatantConditions(BATTLE_WITHOUT_AURAS, goblin), "prone")
  );
}

test("restore failed Cunning Strike then release Ray of Frost and finish outer attack", () => {
  const window = cunningStrikeDamageWindow("trip", {
    readiedSpellOnFailedSave: "ray_of_frost",
  });
  const asked = settleBattleRuntimeTransaction({
    session: window.session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: window.subject,
      fills: window.damageAppliedFills,
    },
  });
  const failed = settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(asked),
    operation: {
      kind: "ordinarySubject",
      subject: window.subject,
      fills: [
        goblinSaveFill(
          transactionHoleForTest(asked, "savingThrowOutcome"),
          false,
        ),
      ],
    },
  });
  if (failed.tag !== "needsHoles")
    throw new Error(`Expected needsHoles ${failed.tag}`);
  const retained = retainBattleRuntimeContinuation(
    failed.resolution.session,
    failed.transaction,
  );
  if (Result.isFailure(retained)) throw new Error(retained.failure);
  const restored = restoreBattleRuntimeContinuation(
    structuredClone(retained.success),
  );
  if (Result.isFailure(restored)) throw new Error(restored.failure);
  const { session, transaction } = restored.success;
  expect(session.state).toEqual(failed.resolution.session.state);
  const decision = battleFrontierInterruptDecisionForState(session.state)!;
  const choice = reactionChoiceWithSubject(decision.choices);
  if (
    choice.subject.tag !== "runtimeCommand" ||
    choice.subject.command !== "releaseReadiedSpell"
  )
    throw new Error("No release choice");
  const release = settleBattleRuntimeTransaction({
    session,
    transaction,
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(decision.decisionHole, {
        kind: "resolve",
        responderId: wizardId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: choice.subject.procedureRef,
          fills: [],
        },
      }),
    },
  });
  const targeted = settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(release),
    operation: {
      kind: "ordinarySubject",
      subject: choice.subject,
      fills: [
        targetFill(transactionHoleForTest(release, "targetChoice"), goblinId),
      ],
    },
  });
  const attack = transactionHoleForTest(targeted, "attackRoll");
  const rolled = settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(targeted),
    operation: {
      kind: "ordinarySubject",
      subject: choice.subject,
      fills: [
        attackRollFill(attack, {
          total: 15,
          naturalD20: 10,
          rollMode: "disadvantage",
        }),
      ],
    },
  });
  const final = settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(rolled),
    operation: {
      kind: "ordinarySubject",
      subject: choice.subject,
      fills: [damageRollFill(transactionHoleForTest(rolled, "rolledDice"), 4)],
    },
  });
  if (final.tag !== "settled")
    throw new Error(`Expected settled, got ${final.tag}`);
  expect(final.session.state.interruptStack).toEqual([]);
  expect(targetTempHp(final.session.state)).toBe(18);
  expect(goblinProne(final.session.state)).toBe(true);
  expect(final.session.state.readiedSpells.has(wizardId)).toBe(false);
});

const tripRayImplementationId = "lab1349/trip-ray-damage-response";

const resolveTripRay: BattleProcedureRoute["resolve"] = ({
  input,
  interruptRouteOptions,
}) => {
  if (
    input.subject.tag !== "runtimeCommand" ||
    input.subject.command !== "releaseReadiedSpell"
  )
    throw new Error("Expected the accepted Ready Ray child");
  return resolveCoreReadiedSpell(
    { ...input, subject: input.subject },
    interruptRouteOptions,
  );
};

const damageResponseCases = [
  { tempHp: 0, expectedHpLoss: 18, restoreRayAttack: true },
  { tempHp: 10, expectedHpLoss: 8, restoreRayAttack: false },
  { tempHp: 18, expectedHpLoss: 0, restoreRayAttack: false },
];

test.each(damageResponseCases)(
  "a selected shared-Core Ray returns to the restored Trip damage response with $tempHp Temporary Hit Points",
  verifyTripDamageResponse,
);

function verifyTripDamageResponse({
  tempHp,
  expectedHpLoss,
  restoreRayAttack,
}: (typeof damageResponseCases)[number]) {
  const expectedWarlockHp = 24 - expectedHpLoss;
  const window = cunningStrikeDamageWindow("trip", {
    readiedSpellOnFailedSave: "ray_of_frost",
    withHellishRebukeTarget: true,
    damageResponseTrialTargetTempHp: tempHp,
  });
  const asked = settleBattleRuntimeTransaction({
    session: window.session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: window.subject,
      fills: window.damageAppliedFills,
    },
  });
  if (asked.tag === "invalid") throw new Error(asked.resolution.message);
  expect(
    damageResponseState(transactionNextAnswerForTest(asked).session.state),
  ).toMatchObject({ warlockHp: 24, warlockTempHp: tempHp, rogueHp: 30 });
  const tripSave = transactionHoleForTest(asked, "savingThrowOutcome");
  expect(tripSave).toMatchObject({
    ability: "dex",
    dc: { kind: "fixed", dc: 14 },
    targetIds: [goblinId],
  });
  const failed = answerDamageResponse(asked, window.subject, [
    goblinSaveFill(tripSave, false),
  ]);
  const failedDecision = damageResponseDecision(failed, "saveFailed");
  expect(
    damageResponseState(transactionNextAnswerForTest(failed).session.state),
  ).toMatchObject({
    warlockHp: expectedWarlockHp,
    warlockTempHp: 0,
    rogueHp: 30,
    prone: true,
  });
  const ray = reactionChoiceWithSubject(failedDecision.choices).subject;
  if (ray.tag !== "runtimeCommand" || ray.command !== "releaseReadiedSpell")
    throw new Error("Expected the Wizard's offered Ready Ray");
  const release = settleBattleRuntimeTransactionWithProcedure({
    ...transactionNextAnswerForTest(failed),
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(failedDecision.decisionHole, {
        kind: "resolve",
        responderId: wizardId,
        choice: {
          kind: "releaseReadiedSpell",
          procedureRef: ray.procedureRef,
          fills: [],
        },
      }),
    },
    procedure: {
      subject: ray,
      implementationId: tripRayImplementationId,
      resolve: resolveTripRay,
    },
  });
  const rayTarget = transactionHoleForTest(release, "targetChoice");
  const target = spellTargetFill(
    rayTarget,
    "ray_of_frost",
    wizardId,
    fighterId,
  );
  const targeted = answerDamageResponse(release, ray, [
    {
      ...target,
      spatialFacts: [
        ...(target.spatialFacts ?? []),
        ...damageSourceFactsAsAsked(rayTarget, {
          nearSourceId: wizardId,
          reactorIds: [fighterId, goblinId],
          reactorSeesSource: true,
        }).filter(({ reactorId }) => reactorId === fighterId),
      ],
    },
  ]);
  const rayPending = restoreRayAttack
    ? restoreAndRejectRayAttack(targeted, ray)
    : transactionNextAnswerForTest(targeted);
  const rayAttack = rayAttackQuestion(rayPending, ray);
  const rayAttackTotal = 15 + Number(rayAttack.attackBonus);
  const rolled = settleBattleRuntimeTransaction({
    ...rayPending,
    operation: {
      kind: "ordinarySubject",
      subject: ray,
      fills: [
        attackRollFill(rayAttack, { total: rayAttackTotal, naturalD20: 15 }),
      ],
    },
  });
  if (rolled.tag !== "needsHoles")
    throw new Error(`Expected Ray damage, got ${rolled.tag}`);
  const { frontier } = rolled.resolution.envelope;
  if (frontier.kind !== "holes")
    throw new Error(`Expected Ray damage, got ${frontier.kind}`);
  expect(frontier.replaySubject).toEqual(ray);
  const rayResponse = answerDamageResponse(rolled, ray, [
    damageRollFill(transactionHoleForTest(rolled, "rolledDice"), 4),
  ]);
  const rayDecision = damageResponseDecision(rayResponse, "afterDamage");
  expect(
    currentInterruptCheckpoint(
      transactionNextAnswerForTest(rayResponse).session.state,
    ),
  ).toMatchObject({
    damageResult: {
      sourceId: wizardId,
      targetId: fighterId,
      amount: 4,
      hpLoss: 4,
      hit: expect.objectContaining({
        total: rayAttackTotal,
      }),
    },
  });
  const attackResponse = settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(rayResponse),
    operation: declineDamageResponse(rayDecision, fighterId),
  });
  expect(
    damageResponseState(attackResponse.resolution.session.state),
  ).toMatchObject({
    warlockHp: expectedWarlockHp,
    warlockTempHp: 0,
    rogueHp: 26,
    prone: true,
    wizardReady: false,
  });
  const attackDecision = damageResponseDecision(attackResponse, "afterDamage");
  const pending = transactionNextAnswerForTest(attackResponse);
  // Dagger [4] + Dex 3 + Sneak Attack [6, 5] after paying Trip's die.
  const expectedAttackDamage = {
    sourceId: fighterId,
    targetId: goblinId,
    amount: 18,
    hpLoss: expectedHpLoss,
    hit: expect.objectContaining({ total: 15 }),
  };
  expect(currentInterruptCheckpoint(pending.session.state)).toMatchObject({
    damageResult: expectedAttackDamage,
  });
  const restored = restoreDamageResponse(pending);
  expect(currentInterruptCheckpoint(restored.session.state)).toMatchObject({
    damageResult: expectedAttackDamage,
  });
  const restoredDecision = damageResponseDecisionForState(
    restored.session.state,
    "afterDamage",
  );
  expect(restoredDecision).toEqual(attackDecision);
  const refused = settleBattleRuntimeTransaction({
    ...restored,
    operation: declineDamageResponse(restoredDecision, wizardId),
  });
  if (refused.tag !== "invalid")
    throw new Error(
      `Expected the non-responder to be refused, got ${refused.tag}`,
    );
  expect(refused.resolution.session.state).toEqual(restored.session.state);
  expect(refused.transaction).not.toBeNull();

  const correctedDecision = damageResponseDecisionForState(
    refused.resolution.session.state,
    "afterDamage",
  );
  expect(correctedDecision).toEqual(restoredDecision);
  const rebuke = reactionChoiceWithSubject(correctedDecision.choices);
  if (
    rebuke.subject.tag !== "runtimeCommand" ||
    rebuke.subject.command !== "castTriggeredReactionSpell"
  )
    throw new Error("Expected the Warlock's offered Hellish Rebuke");
  const rebukeSave = findHole(rebuke.initialHoles, "savingThrowOutcome");
  expect(rebukeSave).toMatchObject({ ability: "dex" });
  const rebukeDice = findHole(rebuke.initialHoles, "rolledDice");
  const rebuked = settleBattleRuntimeTransaction({
    session: refused.resolution.session,
    transaction: refused.transaction,
    operation: {
      kind: "interruptDecision",
      fill: interruptDecisionFill(correctedDecision.decisionHole, {
        kind: "resolve",
        responderId: goblinId,
        choice: {
          kind: "castTriggeredReactionSpell",
          procedureRef: rebuke.subject.procedureRef,
          fills: [
            {
              ...savingThrowOutcomeFill(rebukeSave, [
                { targetId: fighterId, succeeded: true, withoutRoll: true },
              ]),
              spatialFacts: damageSourceFactsAsAsked(rebukeSave, {
                nearSourceId: goblinId,
                reactorIds: [fighterId],
                reactorSeesSource: true,
              }),
            },
            damageRollFillWithGroups(rebukeDice, [[4, 6]]),
          ],
        },
      }),
    },
  });
  const rebukeDecision = damageResponseDecision(rebuked, "afterDamage");
  const rebukeFrame = currentInterruptCheckpoint(
    transactionNextAnswerForTest(rebuked).session.state,
  );
  expect(rebukeFrame).toMatchObject({
    damageResult: {
      sourceId: goblinId,
      targetId: fighterId,
      amount: 5,
      hpLoss: 5,
    },
  });
  expect(rebukeFrame).not.toHaveProperty("damageResult.hit");
  const final = settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(rebuked),
    operation: declineDamageResponse(rebukeDecision, fighterId),
  });
  if (final.tag !== "settled")
    throw new Error(
      `Expected Trip and its responses to settle, got ${final.tag}`,
    );
  expect(final.session.state.interruptStack).toEqual([]);
  expect(damageResponseState(final.session.state)).toEqual({
    warlockHp: expectedWarlockHp,
    warlockTempHp: 0,
    rogueHp: 21,
    prone: true,
    wizardReady: false,
    wizardReaction: false,
    wizardConcentration: null,
    rogueReaction: true,
    warlockReaction: false,
    warlockSlots: 1,
    rogueSlots: 0,
    wizardSlots: 0,
  });
  expect(final.session.state.currentTurnResources.actionTakenThisTurn).toBe(
    true,
  );
  const ended = endTurnThroughTransaction(final.session, fighterId);
  expect(snapshotBattle(ended.state).currentActorId).toBe(goblinId);
  expect(ended.state.combatants.get(goblinId)?.reactionAvailable).toBe(true);
  expect(damageResponseState(ended.state)).toMatchObject({
    warlockHp: expectedWarlockHp,
    warlockTempHp: 0,
    rogueHp: 21,
    warlockSlots: 1,
  });
}

type PendingDamageResponse = ReturnType<typeof transactionNextAnswerForTest>;

function restoreDamageResponse(
  pending: PendingDamageResponse,
): PendingDamageResponse {
  const retained = Result.getOrThrow(
    retainBattleRuntimeContinuation(pending.session, pending.transaction),
  );
  const restored = Result.getOrThrow(
    restoreBattleRuntimeContinuation(
      structuredClone(retained),
      undefined,
      new Map([[tripRayImplementationId, resolveTripRay]]),
    ),
  );
  if (restored.transaction === null)
    throw new Error("Expected the restored pending transaction");
  return { session: restored.session, transaction: restored.transaction };
}

function rayAttackQuestion(pending: PendingDamageResponse, ray: BattleSubject) {
  const current = battlePendingTransactionEnvelopeForSession(
    pending.transaction,
    pending.session,
  );
  if (current.tag !== "valid" || current.envelope.frontier.kind !== "holes")
    throw new Error("Expected the selected Ray's attack question");
  expect(current.envelope.frontier.replaySubject).toEqual(ray);
  return findHole(current.envelope.frontier.holes, "attackRoll");
}

function restoreAndRejectRayAttack(
  targeted: BattleRuntimeTransactionResult,
  ray: BattleSubject,
): PendingDamageResponse {
  const waitingForRayAttack = transactionNextAnswerForTest(targeted);
  const restored = restoreDamageResponse(waitingForRayAttack);
  expect(restored.session.state).toEqual(waitingForRayAttack.session.state);
  const attack = rayAttackQuestion(restored, ray);
  expect(attack).toEqual(transactionHoleForTest(targeted, "attackRoll"));
  const refused = settleBattleRuntimeTransaction({
    ...restored,
    operation: {
      kind: "ordinarySubject",
      subject: ray,
      fills: [attackRollFill(attack, { total: 15.5, naturalD20: 15 })],
    },
  });
  if (refused.tag !== "invalid" || refused.transaction === null)
    throw new Error(
      `Expected a refused Ray roll with a pending retry, got ${refused.tag}`,
    );
  expect(refused.resolution.session.state).toEqual(restored.session.state);
  return {
    session: refused.resolution.session,
    transaction: refused.transaction,
  };
}

function answerDamageResponse(
  pending: BattleRuntimeTransactionResult,
  subject: BattleSubject,
  fills: readonly BattleFill[],
) {
  return settleBattleRuntimeTransaction({
    ...transactionNextAnswerForTest(pending),
    operation: { kind: "ordinarySubject", subject, fills },
  });
}

function damageResponseDecision(
  pending: BattleRuntimeTransactionResult,
  trigger: "saveFailed" | "afterDamage",
) {
  if (pending.tag !== "needsHoles")
    throw new Error(`Expected ${trigger}, got ${pending.tag}`);
  return damageResponseDecisionForState(
    pending.resolution.session.state,
    trigger,
  );
}

function damageResponseDecisionForState(
  state: BattleState,
  trigger: "saveFailed" | "afterDamage",
) {
  const result = battleFrontierInterruptDecisionForState(state);
  if (result?.trigger !== trigger)
    throw new Error(`Expected ${trigger}, got ${result?.trigger}`);
  return result;
}

function declineDamageResponse(
  decision: ReturnType<typeof damageResponseDecision>,
  responderId: typeof wizardId,
): BattleRuntimeTransactionOperation {
  return {
    kind: "interruptDecision",
    fill: interruptDecisionFill(decision.decisionHole, {
      kind: "decline",
      responderId,
    }),
  };
}

function damageResponseState(state: BattleState) {
  const rogue = state.combatants.get(fighterId);
  const warlock = state.combatants.get(goblinId);
  const wizard = state.combatants.get(wizardId);
  if (
    rogue?.origin.kind !== "character" ||
    warlock?.origin.kind !== "character" ||
    wizard?.origin.kind !== "character"
  )
    throw new Error("Expected the three participants");
  return {
    warlockHp: warlock.hp,
    warlockTempHp: warlock.tempHp,
    rogueHp: rogue.hp,
    prone: goblinProne(state),
    wizardReady: state.readiedSpells.has(wizardId),
    wizardReaction: wizard.reactionAvailable,
    wizardConcentration: wizard.concentration,
    rogueReaction: rogue.reactionAvailable,
    warlockReaction: warlock.reactionAvailable,
    warlockSlots: warlock.origin.spellcasting?.spellSlots.find(
      ({ slotPool }) => slotPool === "pactMagic",
    )?.expended,
    rogueSlots: rogue.origin.spellcasting?.spellSlots.find(
      ({ slotPool }) => slotPool === "pactMagic",
    )?.expended,
    wizardSlots: wizard.origin.spellcasting?.spellSlots[0]?.expended,
  };
}

test.each([
  { withHellishRebukeTarget: false, withSlowSling: false },
  { withHellishRebukeTarget: true, withSlowSling: false },
  { withHellishRebukeTarget: false, withSlowSling: true },
])(
  "Fire Bolt object outcomes survive Cunning Strike and saved primary work: %j",
  ({ withHellishRebukeTarget, withSlowSling }) => {
    const window = cunningStrikeDamageWindow("trip", {
      readiedSpellOnFailedSave: "fire_bolt",
      withHellishRebukeTarget,
      withSlowSling,
    });
    const save = requireHole(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: window.damageAppliedFills,
      }),
      "savingThrowOutcome",
    );
    const failed = requireNeedsHoles(
      resolveBattleSubject({
        state: window.state,
        subject: window.subject,
        fills: [...window.damageAppliedFills, goblinSaveFill(save, false)],
      }),
    );
    const decision = battleFrontierInterruptDecisionForState(failed.state)!;
    const choice = reactionChoiceWithSubject(decision.choices);
    if (
      choice.subject.tag !== "runtimeCommand" ||
      choice.subject.command !== "releaseReadiedSpell"
    )
      throw new Error("No release");
    const release = requireNeedsHoles(
      resolveBattleInterrupt({
        state: failed.state,
        fill: interruptDecisionFill(decision.decisionHole, {
          kind: "resolve",
          responderId: wizardId,
          choice: {
            kind: "releaseReadiedSpell",
            procedureRef: choice.subject.procedureRef,
            fills: [],
          },
        }),
      }),
    );
    const objectHole = requireHole(release, "objectTargetChoice");
    const objectId = battleObjectId("review-fire-bolt-dummy");
    const objectTarget = objectTargetFill({
      hole: objectHole,
      objectId,
      rangeFeet: movementFeet(120),
      distanceFeet: movementFeet(30),
      damageDisposition: { kind: "hitPoints", hitPoints: Hp(8) },
      spatialFacts: [
        {
          kind: "spellObjectTarget",
          casterId: wizardId,
          objectId,
          sourceProcedureRef:
            battleProcedureExecutionRefForSpellHoleForTest(objectHole),
          rangeFeet: movementFeet(120),
          distanceFeet: movementFeet(30),
          armorClass: armorClass(13),
          damageDisposition: { kind: "hitPoints", hitPoints: Hp(8) },
        },
        {
          kind: "spellObjectIgnition",
          casterId: wizardId,
          objectId,
          sourceProcedureRef:
            battleProcedureExecutionRefForSpellHoleForTest(objectHole),
          disposition: { kind: "flammableUnattended" },
        },
      ],
    });
    const attack = requireHole(
      resolveBattleSubject({
        state: release.state,
        subject: choice.subject,
        fills: [objectTarget],
      }),
      "attackRoll",
    );
    const attackFill = attackRollFill(attack, { total: 18, naturalD20: 12 });
    const damage = requireHole(
      resolveBattleSubject({
        state: release.state,
        subject: choice.subject,
        fills: [objectTarget, attackFill],
      }),
      "rolledDice",
    );
    const result = resolveBattleSubject({
      state: release.state,
      subject: choice.subject,
      fills: [objectTarget, attackFill, damageRollFill(damage, 4)],
    });
    let finalResult = result;
    if (withHellishRebukeTarget || withSlowSling) {
      requireNeedsHoles(result);
      const failedTransaction = settleBattleRuntimeTransaction({
        session: window.session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: window.subject,
          fills: [...window.damageAppliedFills, goblinSaveFill(save, false)],
        },
      });
      if (failedTransaction.tag !== "needsHoles")
        throw new Error("Expected saveFailed transaction.");
      const releaseDecision = battleFrontierInterruptDecisionForState(
        failedTransaction.resolution.session.state,
      )!;
      const awaitingRebuke = settleBattleRuntimeTransaction({
        ...transactionNextAnswerForTest(failedTransaction),
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(releaseDecision.decisionHole, {
            kind: "resolve",
            responderId: wizardId,
            choice: {
              kind: "releaseReadiedSpell",
              procedureRef: choice.subject.procedureRef,
              fills: [objectTarget, attackFill, damageRollFill(damage, 4)],
            },
          }),
        },
      });
      if (awaitingRebuke.tag !== "needsHoles")
        throw new Error(
          `Expected afterDamage transaction, got ${awaitingRebuke.tag}`,
        );
      const retained = retainBattleRuntimeContinuation(
        awaitingRebuke.resolution.session,
        awaitingRebuke.transaction,
      );
      if (Result.isFailure(retained)) throw new Error(retained.failure);
      const restored = restoreBattleRuntimeContinuation(
        structuredClone(retained.success),
      );
      if (Result.isFailure(restored)) throw new Error(restored.failure);
      if (withSlowSling) {
        const slow = transactionHoleForTest(
          awaitingRebuke,
          "triggeredUseDecision",
        );
        expect(slow).toMatchObject({ label: "Use Slow" });
        const retainedOutcomes = restored.success.session.state.interruptStack
          .map((frame) =>
            frame.kind === "interruptCheckpoint"
              ? frame.frame.objectOutcomes
              : frame.objectOutcomes,
          )
          .filter((outcomes) => outcomes !== undefined);
        expect(retainedOutcomes).toEqual([
          expect.objectContaining({
            objectDamages: [
              expect.objectContaining({ objectId, rolledDamage: 4 }),
            ],
            objectIgnitions: [
              expect.objectContaining({ objectId, kind: "startsBurning" }),
            ],
          }),
        ]);
      }
      const decision = battleFrontierInterruptDecisionForState(
        restored.success.session.state,
      );
      if (withHellishRebukeTarget)
        expect(decision?.trigger).toBe("afterDamage");
      const settled = settleBattleRuntimeTransaction({
        ...restored.success,
        operation: withSlowSling
          ? {
              kind: "ordinarySubject",
              subject: window.subject,
              fills: [
                triggeredUseDecisionFill(
                  transactionHoleForTest(
                    awaitingRebuke,
                    "triggeredUseDecision",
                  ),
                  "decline",
                ),
              ],
            }
          : {
              kind: "interruptDecision",
              fill: interruptDecisionFill(decision!.decisionHole, {
                kind: "decline",
                responderId: goblinId,
              }),
            },
      });
      if (settled.tag !== "settled")
        throw new Error(`Expected settled, got ${settled.tag}`);
      finalResult = {
        tag: "resolved",
        state: settled.session.state,
        snapshot: snapshotBattle(settled.session.state),
        ...(settled.resolution.objectDamages === undefined
          ? {}
          : { objectDamages: settled.resolution.objectDamages }),
        ...(settled.resolution.objectIgnitions === undefined
          ? {}
          : { objectIgnitions: settled.resolution.objectIgnitions }),
      };
    }
    const final = requireResolved(finalResult);
    expect(final.objectDamages).toEqual([
      expect.objectContaining({ objectId, rolledDamage: 4 }),
    ]);
    expect(final.objectIgnitions).toEqual([
      expect.objectContaining({
        kind: "startsBurning",
        objectId,
        sourceCombatantId: wizardId,
      }),
    ]);
    expect(targetTempHp(final.state)).toBe(22);
    expect(final.state.interruptStack).toEqual([]);
  },
);

function cunningStrikeTargetFill(
  hole: BattleHole,
  input: CunningStrikeBattleInput,
): BattleFill {
  const fill = targetFill(hole, goblinId);
  if (!input.withHellishRebukeTarget || fill.kind !== "targetChoice")
    return fill;
  const spatialFacts = fill.spatialFacts;
  if (spatialFacts === undefined || hole.kind !== "targetChoice") {
    throw new Error("Expected the Cunning Strike target's spatial facts.");
  }
  return {
    ...fill,
    spatialFacts: [
      ...spatialFacts,
      ...damageSourceFactsAsAsked(hole, {
        nearSourceId: fighterId,
        reactorIds: [goblinId],
        reactorSeesSource: true,
      }),
    ],
  };
}
