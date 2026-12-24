import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3-FOLLOWUP-HALFLING-LUCK-RUNTIME species_halfling_luck
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3-FOLLOWUP-D20-TEST-ROLLED-DIE-REROLL-CHOICE species_halfling_luck
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L3-FOLLOWUP-HALFLING-LUCK-RUNTIME species_halfling_luck
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L3-FOLLOWUP-D20-TEST-ROLLED-DIE-REROLL-CHOICE species_halfling_luck
// UNIT-IDENTITY-REPLAY: L3-FOLLOWUP-HALFLING-LUCK-RUNTIME species_halfling_luck doReplayHalflingLuckNaturalOneReroll
// UNIT-IDENTITY-REPLAY: L3-FOLLOWUP-D20-TEST-ROLLED-DIE-REROLL-CHOICE species_halfling_luck doReplayHalflingLuckRawD20RerollChoice
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.d20-test-natural-one-reroll

import {
  classLevel,
  d20Roll,
  DieRollResult,
  difficultyClass,
  movementFeet,
  resourceCount,
} from "@dnd/shared/types";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { Result } from "effect";
import {
  D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
  type BattleD20TestNaturalOneRerollDecision,
  type BattleFill,
  type BattleHole,
  type BattleResolutionResult,
  type BattleStoredLightEmitterTemplate,
} from "./battle-state-execution.ts";
import { BattleFillSchema } from "./battle-reducer/battle-codecs.ts";
import { BRUTAL_STRIKE_DECISION_HOLE_ID } from "./battle-reducer/domain-constants.ts";
import { battleRuntimeSessionWithState } from "./battle-runtime-context.ts";
import { resolveBattleRuntimeSubjectWithTableD20TestCircumstances } from "./battle-session-execution.ts";
import {
  admitTableD20TestCircumstanceDecisions,
  battleHolesWithTableD20TestCircumstances,
  d20TestResolutionId,
} from "./d20-test-circumstance.ts";
import { battleContinuationFillEquals } from "./battle-reducer/battle-fill-equality.ts";
import {
  D20_TEST_NATURAL_ONE_REROLL_DIE_FACE_REQUIRED_MESSAGE,
  D20_TEST_NATURAL_ONE_REROLL_MODIFIER_MESSAGE,
  D20_TEST_NATURAL_ONE_REROLL_DIE_SELECTION_REQUIRED_MESSAGE,
  D20_TEST_NATURAL_ONE_REROLL_TRIGGER_MESSAGE,
  D20_TEST_NATURAL_ONE_REROLL_UNAVAILABLE_MESSAGE,
  d20TestNaturalOneRerollOffered,
} from "./battle-reducer/d20-test-natural-one-reroll.ts";
import { SAVING_THROW_ROLL_MODE_MESSAGES } from "./battle-reducer/saving-throw-outcome-check.ts";
import {
  abilityCheckValueThatStands,
  d20TestOutcomeThatStands,
} from "./battle-reducer/d20-test-rolls-that-stand.ts";
import { SEEKING_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic-seeking-facts.ts";
import { HEIGHTENED_METAMAGIC_EFFECT_KIND } from "./battle-reducer/metamagic.ts";
import {
  battleD20TestNaturalOneRerollSupportForUnit,
  battleId,
  battleObjectId,
  battleUnitRefWithSupportProfiles,
  barbarianDangerSenseUnitId,
  D20_TEST_NATURAL_ONE_REROLL_SUPPORT_PROFILE,
  parseSupportedUnitFeatureProfile,
  speciesHalflingLuckUnitId,
  spellCasterId,
  spellTargetId,
  unitLibrary,
  unitMechanicsVariant,
  viciousMockeryUnitId,
} from "./unit-profile-admission.test-support.ts";
import {
  acidSplashUnitId,
  dispelMagicUnitId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  savingThrowOutcomeFill,
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { battleSpellEffectOccurrenceId } from "./identity.ts";
import { parseBattleSpellEffectLevel } from "./battle-reducer/spells-effective-level.ts";
import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  abilityCheckFill,
  attackExecutionSelectionForSubjectForTest,
  attackRollFill,
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectOccurrencesForTest,
  battleFrontierInterruptDecisionForState,
  characterBattleFeatureInitForTest,
  characterAttackSubjectForTest,
  characterBonusAttackSubjectForTest,
  characterSeed,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  deathSavingThrowFill,
  discoverBattleActs,
  endTurn,
  fighterAttackSubject,
  fighterId,
  findAct,
  goblinId,
  hidePrerequisites,
  interruptDecisionFill,
  magicSubject,
  movementFill,
  opportunityAttackProcedureSelectionForTest,
  reactionChoiceWithSubject,
  requireHole,
  requireResolved,
  resolveBattleInterrupt,
  resolveBattleSubject,
  skeletonId,
  startBattleRight,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
  testDaggerAttack,
  testShortswordAttack,
  wizardId,
  wizardSpellcasting,
  type BattleState,
  type BattleSubject,
} from "./battle-runtime.test-support.ts";

const expectedRerollProfile = {
  optional: true,
  trigger: { kind: "d20TestRollIs", dieFace: 1 },
  reroll: { kind: "triggeringD20", use: "newRoll" },
} as const;

const expectedSupport = {
  kind: D20_TEST_NATURAL_ONE_REROLL_SUPPORT_PROFILE,
  reroll: expectedRerollProfile,
} as const;

type OngoingSpellTargetChoiceFill = Extract<
  BattleFill,
  { readonly kind: "ongoingSpellTargetChoice" }
>;
type OngoingSpellTarget = OngoingSpellTargetChoiceFill["value"];
type OngoingSpellTargetWithinRangeFact =
  OngoingSpellTargetChoiceFill["spatialFacts"][number];

describe("L3-FOLLOWUP-HALFLING-LUCK-RUNTIME deterministic profile slice", () => {
  test("Halfling Luck admits the natural-1 D20 Test reroll profile", () => {
    const unit = unitLibrary.requireUnit(speciesHalflingLuckUnitId);

    expect(battleD20TestNaturalOneRerollSupportForUnit(unit)).toEqual(
      expectedSupport,
    );
    expect(
      battleUnitRefWithSupportProfiles({ unitRef: { unitId: unit.id }, unit }),
    ).toEqual(
      Result.succeed({
        unit: unitLibrary.requireUnit(speciesHalflingLuckUnitId),
        supportProfiles: [expectedSupport],
      }),
    );
    expect(parseSupportedUnitFeatureProfile(unit, [])).toEqual({
      kind: "d20TestNaturalOneReroll",
      unit,
      reroll: expectedRerollProfile,
    });
  });

  test("D20 Test natural-1 reroll admission follows mechanics shape rather than Unit identity", () => {
    const unit = unitLibrary.requireUnit(speciesHalflingLuckUnitId);
    if (
      unit.kind !== "species_trait" ||
      unit.mechanics.family !== "d20_test_natural_one_reroll"
    ) {
      throw new Error("Expected Halfling Luck d20 reroll species trait.");
    }
    const syntheticUnit = unitMechanicsVariant(unit, {
      id: "synthetic_d20_test_natural_one_reroll_fixture",
      mechanics: unit.mechanics,
    });

    expect(battleD20TestNaturalOneRerollSupportForUnit(syntheticUnit)).toEqual(
      expectedSupport,
    );
    expect(parseSupportedUnitFeatureProfile(syntheticUnit, [])).toEqual({
      kind: "d20TestNaturalOneReroll",
      unit: syntheticUnit,
      reroll: expectedRerollProfile,
    });
  });

  test("D20 Test natural-1 reroll support rejects a same-family near miss", () => {
    const unit = unitLibrary.requireUnit(speciesHalflingLuckUnitId);
    if (
      unit.kind !== "species_trait" ||
      unit.mechanics.family !== "d20_test_natural_one_reroll"
    ) {
      throw new Error("Expected Halfling Luck mechanics.");
    }
    const nearMiss = unitMechanicsVariant(unit, {
      id: "synthetic_halfling_luck_required_reroll",
      mechanics: { ...unit.mechanics, optional: false },
    });

    expect(battleD20TestNaturalOneRerollSupportForUnit(nearMiss)).toBe(
      "unsupported",
    );
  });

  test("Attack Rolls use the new d20 result after a selected natural-1 reroll", () => {
    const state = halflingLuckFighterBattle();
    const subject = attackSubject(state);
    const target = requireTypedHole(
      resolveAttack(state, subject, []),
      "targetChoice",
    );
    const targetSelection = targetFill(target, goblinId);
    const roll = requireTypedHole(
      resolveAttack(state, subject, [targetSelection]),
      "attackRoll",
    );

    const rerolledHit = resolveAttack(state, subject, [
      targetSelection,
      attackRollFill(roll, {
        total: 4,
        naturalD20: 1,
        d20TestRerolls: [
          rerollRoll({
            total: 15,
            naturalD20: 12,
          }),
        ],
      }),
    ]);

    expect(rerolledHit.tag).toBe("needsHoles");
    if (rerolledHit.tag !== "needsHoles") {
      throw new Error("Expected rerolled attack to request damage.");
    }
    expect(battleResolutionHolesForTest(rerolledHit)).toEqual(
      expect.arrayContaining([expect.objectContaining({ kind: "rolledDice" })]),
    );

    const replacementNaturalOne = requireResolved(
      resolveAttack(state, subject, [
        targetSelection,
        attackRollFill(roll, {
          total: 30,
          naturalD20: 1,
          d20TestRerolls: [
            rerollRoll({
              total: 30,
              naturalD20: 1,
            }),
          ],
        }),
      ]),
    );
    expect(
      Number(replacementNaturalOne.state.combatants.get(goblinId)?.hp),
    ).toBe(Number(state.combatants.get(goblinId)?.hp));

    expect(
      resolveAttack(state, subject, [
        targetSelection,
        attackRollFill(roll, {
          total: 4,
          naturalD20: 1,
          d20TestRerolls: [rerollRoll({ total: 20, naturalD20: 12 })],
        }),
      ]),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_NATURAL_ONE_REROLL_MODIFIER_MESSAGE,
    });

    const declined = requireResolved(
      resolveAttack(state, subject, [
        targetSelection,
        attackRollFill(roll, {
          total: 2,
          naturalD20: 1,
          d20TestRerolls: [declineRoll()],
        }),
      ]),
    );
    expect(Number(declined.state.combatants.get(goblinId)?.hp)).toBe(
      Number(state.combatants.get(goblinId)?.hp),
    );
  });

  test("Advantage and Disadvantage raw d20 rolls derive the effective face before choosing a natural-1 die", () => {
    const state = halflingLuckFighterBattle();
    const subject = attackSubject(state);
    const target = requireTypedHole(
      resolveAttack(state, subject, []),
      "targetChoice",
    );
    const targetSelection = targetFill(target, goblinId);
    const roll = requireTypedHole(
      resolveAttack(state, subject, [targetSelection]),
      "attackRoll",
    );

    const advantageRawFirstDieOne = {
      first: 1,
      second: 10,
    };
    expectD20TestNaturalOneRerollHole(
      resolveAttack(state, subject, [
        targetSelection,
        attackRollFill(roll, {
          total: 15,
          naturalD20: 10,
          rollMode: "advantage",
          rolledD20s: advantageRawFirstDieOne,
        }),
      ]),
      "attackRoll",
    );

    const advantageNaturalD20InputCannotOverrideDerivedFace = resolveAttack(
      state,
      subject,
      [
        targetSelection,
        attackRollFill(roll, {
          total: 6,
          naturalD20: 1,
          rollMode: "advantage",
          rolledD20s: { first: 1, second: 10 },
        }),
      ],
    );
    expect(advantageNaturalD20InputCannotOverrideDerivedFace).toMatchObject({
      tag: "needsHoles",
    });

    const advantageFirstDieReplacement = resolveAttack(state, subject, [
      targetSelection,
      attackRollFill(roll, {
        total: 15,
        naturalD20: 10,
        rollMode: "advantage",
        rolledD20s: advantageRawFirstDieOne,
        d20TestRerolls: [
          rerollRolledDieRoll({
            die: "first",
            first: 20,
            second: 10,
            result: { total: 25, rollMode: "advantage" },
          }),
        ],
      }),
    ]);
    expect(advantageFirstDieReplacement).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [expect.objectContaining({ kind: "rolledDice" })],
      },
    });

    const genericReplacementWithRawDice = resolveAttack(state, subject, [
      targetSelection,
      attackRollFill(roll, {
        total: 15,
        naturalD20: 10,
        rollMode: "advantage",
        rolledD20s: advantageRawFirstDieOne,
        d20TestRerolls: [
          rerollRoll({
            total: 25,
            naturalD20: 20,
          }),
        ],
      }),
    ]);
    expect(genericReplacementWithRawDice).toMatchObject({
      tag: "invalid",
      message: D20_TEST_NATURAL_ONE_REROLL_DIE_SELECTION_REQUIRED_MESSAGE,
    });

    const advantageBothOnes = resolveAttack(state, subject, [
      targetSelection,
      attackRollFill(roll, {
        total: 6,
        naturalD20: 1,
        rollMode: "advantage",
        rolledD20s: { first: 1, second: 1 },
        d20TestRerolls: [
          rerollRolledDieRoll({
            die: "first",
            first: 12,
            second: 1,
            result: { total: 17, rollMode: "advantage" },
          }),
        ],
      }),
    ]);
    expect(advantageBothOnes).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [expect.objectContaining({ kind: "rolledDice" })],
      },
    });

    const advantageNeitherOne = resolveAttack(state, subject, [
      targetSelection,
      attackRollFill(roll, {
        total: 15,
        naturalD20: 10,
        rollMode: "advantage",
        rolledD20s: { first: 7, second: 10 },
      }),
    ]);
    expect(advantageNeitherOne).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [expect.objectContaining({ kind: "rolledDice" })],
      },
    });
    if (advantageNeitherOne.tag !== "needsHoles") {
      throw new Error("Expected advantage hit to ask for damage.");
    }
    expect(
      battleResolutionHolesForTest(advantageNeitherOne).some(
        (hole) =>
          hole.kind === "attackRoll" && "d20TestNaturalOneRerolls" in hole,
      ),
    ).toBe(false);

    const disadvantageFirstDieNaturalOne = resolveAttack(state, subject, [
      targetSelection,
      attackRollFill(roll, {
        total: 6,
        naturalD20: 1,
        rollMode: "disadvantage",
        rolledD20s: { first: 1, second: 10 },
        d20TestRerolls: [
          rerollRolledDieRoll({
            die: "first",
            first: 12,
            second: 10,
            result: { total: 15, rollMode: "disadvantage" },
          }),
        ],
      }),
    ]);
    expect(disadvantageFirstDieNaturalOne).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [expect.objectContaining({ kind: "rolledDice" })],
      },
    });

    const disadvantageNaturalD20InputCannotOverrideDerivedFace = resolveAttack(
      state,
      subject,
      [
        targetSelection,
        attackRollFill(roll, {
          total: 15,
          naturalD20: 10,
          rollMode: "disadvantage",
          rolledD20s: { first: 1, second: 10 },
        }),
      ],
    );
    expect(disadvantageNaturalD20InputCannotOverrideDerivedFace).toMatchObject({
      tag: "needsHoles",
    });

    const disadvantageBothNaturalOnesChooseSecondDie = requireResolved(
      resolveAttack(state, subject, [
        targetSelection,
        attackRollFill(roll, {
          total: 6,
          naturalD20: 1,
          rollMode: "disadvantage",
          rolledD20s: { first: 1, second: 1 },
          d20TestRerolls: [
            rerollRolledDieRoll({
              die: "second",
              first: 1,
              second: 12,
              result: { total: 6, rollMode: "disadvantage" },
            }),
          ],
        }),
      ]),
    );
    expect(
      Number(
        disadvantageBothNaturalOnesChooseSecondDie.state.combatants.get(
          goblinId,
        )?.hp,
      ),
    ).toBe(Number(state.combatants.get(goblinId)?.hp));

    const disadvantageNeitherOne = requireResolved(
      resolveAttack(state, subject, [
        targetSelection,
        attackRollFill(roll, {
          total: 12,
          naturalD20: 7,
          rollMode: "disadvantage",
          rolledD20s: { first: 7, second: 10 },
        }),
      ]),
    );
    expect(
      Number(disadvantageNeitherOne.state.combatants.get(goblinId)?.hp),
    ).toBe(Number(state.combatants.get(goblinId)?.hp));
  });

  test("Raw d20 replacements project one Ability Check or Saving Throw result", () => {
    const abilityCheck = abilityCheckValueThatStands({
      total: 15,
      d20TestRoll: {
        tag: "multiple",
        first: DieRollResult(1),
        second: DieRollResult(10),
        rollMode: "advantage",
      },
      d20TestRerolls: [
        rerollRolledDieRoll({
          die: "first",
          first: 20,
          second: 10,
          result: { total: 25, rollMode: "advantage" },
        }),
      ],
    });
    expect(abilityCheck).toMatchObject({
      total: 25,
      d20TestRoll: {
        tag: "multiple",
        first: DieRollResult(20),
        second: DieRollResult(10),
        rollMode: "advantage",
      },
    });

    const savingThrow = d20TestOutcomeThatStands({
      targetId: spellTargetId,
      succeeded: false,
      d20TestRoll: {
        tag: "multiple",
        first: DieRollResult(1),
        second: DieRollResult(10),
        rollMode: "disadvantage",
      },
      d20TestRerolls: [
        rerollRolledDieOutcome({
          die: "first",
          first: 12,
          second: 10,
          rollMode: "disadvantage",
          result: { succeeded: true },
        }),
      ],
    });
    expect(savingThrow).toMatchObject({
      targetId: spellTargetId,
      succeeded: true,
      d20TestRoll: {
        tag: "multiple",
        first: DieRollResult(12),
        second: DieRollResult(10),
        rollMode: "disadvantage",
      },
    });
  });

  test("Light-property bonus Attack Rolls use the new d20 result after a selected natural-1 reroll", () => {
    const { unit, unitRef } = halflingLuckSelection();
    const session = startBattleSessionRight({
      battleId: battleId("halfling-luck-off-hand-attack"),
      combatants: [
        characterSeed({
          initiative: 20,
          attack: testShortswordAttack(),
          offHandAttack: testDaggerAttack(),
          characterUnitRefs: [unitRef],
          unitFeatures: [characterBattleFeatureInitForTest(unit)],
          selectedLoadout: {
            weapon: {
              itemId: battleObjectId("main:weapon_shortsword"),
              unitId: parseSharedUnitId("weapon_shortsword"),
              grip: "one_handed",
            },
            offHandWeapon: {
              itemId: battleObjectId("off:weapon_dagger"),
              unitId: parseSharedUnitId("weapon_dagger"),
            },
          },
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const { state } = session;
    const qualifyingAttack: BattleSubject = fighterAttackSubject(
      state,
      "Shortsword",
    );
    const qualifyingTarget = requireTypedHole(
      resolveBattleSubject({ state, subject: qualifyingAttack, fills: [] }),
      "targetChoice",
    );
    const qualifyingRoll = requireTypedHole(
      resolveBattleSubject({
        state,
        subject: qualifyingAttack,
        fills: [targetFill(qualifyingTarget, goblinId)],
      }),
      "attackRoll",
    );
    const afterQualifyingAttack = requireResolved(
      resolveBattleSubject({
        state,
        subject: qualifyingAttack,
        fills: [
          targetFill(qualifyingTarget, goblinId),
          attackRollFill(qualifyingRoll, { total: 8, naturalD20: 2 }),
        ],
      }),
    ).state;
    const offHandAttack: BattleSubject = characterBonusAttackSubjectForTest(
      afterQualifyingAttack,
      fighterId,
      "offHandAttack",
    );
    const target = requireTypedHole(
      resolveBattleSubject({
        state: afterQualifyingAttack,
        subject: offHandAttack,
        fills: [],
      }),
      "targetChoice",
    );
    const roll = requireTypedHole(
      resolveBattleSubject({
        state: afterQualifyingAttack,
        subject: offHandAttack,
        fills: [targetFill(target, goblinId)],
      }),
      "attackRoll",
    );

    const staleBrutalStrike = {
      kind: "unitFeatureDecision",
      holeId: BRUTAL_STRIKE_DECISION_HOLE_ID,
      value: "use",
    } satisfies BattleFill;
    // The Bonus Action attack runs the attack procedure, so a Brutal Strike
    // decision it never offered is rejected rather than forfeiting Advantage.
    expect(
      resolveBattleRuntimeSubjectWithTableD20TestCircumstances({
        session: battleRuntimeSessionWithState(session, afterQualifyingAttack),
        subject: offHandAttack,
        fills: [targetFill(target, goblinId), staleBrutalStrike],
        d20TestResolutionId: d20TestResolutionId(
          "off-hand-stale-brutal-strike",
        ),
        tableD20TestCircumstanceDecisions: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Brutal Strike is only valid for an eligible Reckless Strength attack.",
    });
    const tableRoll = resolveBattleRuntimeSubjectWithTableD20TestCircumstances({
      session: battleRuntimeSessionWithState(session, afterQualifyingAttack),
      subject: offHandAttack,
      fills: [targetFill(target, goblinId)],
      d20TestResolutionId: d20TestResolutionId("off-hand-table-advantage"),
      tableD20TestCircumstanceDecisions: [],
    });
    if (
      tableRoll.tag !== "needsHoles" ||
      tableRoll.envelope.frontier.kind !== "holes"
    ) {
      throw new Error("Expected an off-hand Attack Roll frontier.");
    }
    const tableRequest = tableRoll.d20TestCircumstanceRequests.find(
      ({ testKind }) => testKind === "attackRoll",
    );
    if (tableRequest === undefined) {
      throw new Error("Expected an off-hand Attack Roll Table request.");
    }
    expect(tableRequest).not.toHaveProperty("forfeitsAdvantage");
    const admitted = Result.getOrThrow(
      admitTableD20TestCircumstanceDecisions({
        requests: tableRoll.d20TestCircumstanceRequests,
        decisions: [
          {
            requestRef: tableRequest.requestRef,
            testKind: tableRequest.testKind,
            source: "advantage",
          },
        ],
      }),
    );
    expect(
      battleHolesWithTableD20TestCircumstances({
        holes: tableRoll.envelope.frontier.holes,
        requests: tableRoll.d20TestCircumstanceRequests,
        admitted,
      }),
    ).toContainEqual(expect.objectContaining({ rollMode: "advantage" }));

    const rerollRequested = resolveBattleSubject({
      state: afterQualifyingAttack,
      subject: offHandAttack,
      fills: [
        targetFill(target, goblinId),
        attackRollFill(roll, { total: 2, naturalD20: 1 }),
      ],
    });

    expect(rerollRequested).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          expect.objectContaining({
            kind: "attackRoll",
            d20TestNaturalOneRerolls: expect.any(Array),
          }),
        ],
      },
    });
    if (rerollRequested.tag !== "needsHoles") {
      throw new Error("Expected the off-hand natural-1 reroll decision.");
    }
    const rerollHole = requireTypedHole(rerollRequested, "attackRoll");

    const rerolledHit = resolveBattleSubject({
      state: rerollRequested.state,
      subject: offHandAttack,
      fills: [
        targetFill(target, goblinId),
        attackRollFill(rerollHole, {
          total: 4,
          naturalD20: 1,
          d20TestRerolls: [
            rerollRoll({
              total: 15,
              naturalD20: 12,
            }),
          ],
        }),
      ],
    });

    expect(rerolledHit.tag).toBe("needsHoles");
    if (rerolledHit.tag !== "needsHoles") {
      throw new Error("Expected rerolled off-hand attack to request damage.");
    }
    expect(battleResolutionHolesForTest(rerolledHit)).toEqual(
      expect.arrayContaining([expect.objectContaining({ kind: "rolledDice" })]),
    );
  });

  test("Opportunity Attack Rolls validate natural-1 reroll decisions against the reactor", () => {
    const { unit, unitRef } = halflingLuckSelection();
    const reactorLuckState = startBattleRight({
      battleId: battleId("halfling-luck-opportunity-reactor"),
      combatants: [
        characterSeed({
          initiative: 20,
          attack: testShortswordAttack(),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Synthetic Luck Reactor",
          initiative: 10,
          attack: testShortswordAttack(),
          characterUnitRefs: [unitRef],
          unitFeatures: [characterBattleFeatureInitForTest(unit)],
        }),
      ],
    });
    const reactorOpportunity = startOpportunityAttack(
      reactorLuckState,
      "Shortsword",
    );

    const rerolledHit = resolveBattleSubject({
      state: reactorOpportunity.state,
      subject: reactorOpportunity.subject,
      fills: [
        attackRollFill(reactorOpportunity.attackRoll, {
          total: 4,
          naturalD20: 1,
          d20TestRerolls: [
            rerollRoll({
              total: 15,
              naturalD20: 12,
            }),
          ],
        }),
      ],
    });
    expect(rerolledHit.tag).toBe("needsHoles");
    if (rerolledHit.tag !== "needsHoles") {
      throw new Error(
        "Expected rerolled Opportunity Attack to request damage.",
      );
    }
    expect(battleResolutionHolesForTest(rerolledHit)).toEqual(
      expect.arrayContaining([expect.objectContaining({ kind: "rolledDice" })]),
    );

    const declined = requireResolved(
      resolveBattleSubject({
        state: reactorOpportunity.state,
        subject: reactorOpportunity.subject,
        fills: [
          attackRollFill(reactorOpportunity.attackRoll, {
            total: 2,
            naturalD20: 1,
            d20TestRerolls: [declineRoll()],
          }),
        ],
      }),
    );
    expect(Number(declined.state.combatants.get(fighterId)?.hp)).toBe(
      Number(reactorLuckState.combatants.get(fighterId)?.hp),
    );

    const notNaturalOne = resolveBattleSubject({
      state: reactorOpportunity.state,
      subject: reactorOpportunity.subject,
      fills: [
        attackRollFill(reactorOpportunity.attackRoll, {
          total: 5,
          naturalD20: 2,
          d20TestRerolls: [
            rerollRoll({
              total: 15,
              naturalD20: 12,
            }),
          ],
        }),
      ],
    });
    expect(notNaturalOne).toMatchObject({
      tag: "invalid",
      message: D20_TEST_NATURAL_ONE_REROLL_TRIGGER_MESSAGE,
    });

    const moverLuckState = startBattleRight({
      battleId: battleId("halfling-luck-opportunity-mover"),
      combatants: [
        characterSeed({
          initiative: 20,
          attack: testShortswordAttack(),
          characterUnitRefs: [unitRef],
          unitFeatures: [characterBattleFeatureInitForTest(unit)],
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Synthetic Non-Luck Reactor",
          initiative: 10,
          attack: testShortswordAttack(),
        }),
      ],
    });
    const nonLuckReactorOpportunity = startOpportunityAttack(
      moverLuckState,
      "Shortsword",
    );
    const unavailable = resolveBattleSubject({
      state: nonLuckReactorOpportunity.state,
      subject: nonLuckReactorOpportunity.subject,
      fills: [
        attackRollFill(nonLuckReactorOpportunity.attackRoll, {
          total: 4,
          naturalD20: 1,
          d20TestRerolls: [
            rerollRoll({
              total: 15,
              naturalD20: 12,
            }),
          ],
        }),
      ],
    });
    expect(unavailable).toMatchObject({
      tag: "invalid",
      message: D20_TEST_NATURAL_ONE_REROLL_UNAVAILABLE_MESSAGE,
    });
  });

  test("Ability Checks commit the replacement total after a selected natural-1 reroll", () => {
    const state = halflingLuckFighterBattle();
    const subject = {
      tag: "action",
      actorId: fighterId,
      action: "hide",
    } satisfies BattleSubject;
    const check = requireTypedHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [],
      }),
      "abilityCheck",
    );

    const decodedRawAbilityCheck = Schema.decodeUnknownSync(BattleFillSchema)({
      kind: "abilityCheck",
      holeId: check.holeId,
      value: {
        total: 15,
        d20TestRoll: {
          tag: "multiple",
          first: DieRollResult(1),
          second: DieRollResult(10),
          rollMode: "advantage",
        },
      },
    });
    expect(decodedRawAbilityCheck).toMatchObject({
      kind: "abilityCheck",
      value: {
        d20TestRoll: {
          tag: "multiple",
          first: DieRollResult(1),
          second: DieRollResult(10),
          rollMode: "advantage",
        },
      },
    });
    const encodedRawAbilityCheck = Schema.encodeSync(BattleFillSchema)(
      decodedRawAbilityCheck,
    );
    expect(encodedRawAbilityCheck).toMatchObject({
      kind: "abilityCheck",
      value: {
        d20TestRoll: {
          tag: "multiple",
          first: DieRollResult(1),
          second: DieRollResult(10),
          rollMode: "advantage",
        },
      },
    });
    if (decodedRawAbilityCheck.kind !== "abilityCheck") {
      throw new Error("expected an Ability Check fill after decoding");
    }
    expect(
      d20TestNaturalOneRerollOffered(
        state.combatants.get(fighterId),
        decodedRawAbilityCheck.value.d20TestRoll,
      ),
    ).toBe(true);
    expect(decodedRawAbilityCheck.value.d20TestRerolls).toBeUndefined();

    const missingNaturalD20 = resolveBattleSubject({
      state,
      subject,
      fills: [abilityCheckFill(check, { total: 18 })],
    });
    expect(missingNaturalD20).toMatchObject({
      tag: "invalid",
      message: D20_TEST_NATURAL_ONE_REROLL_DIE_FACE_REQUIRED_MESSAGE,
    });

    expectD20TestNaturalOneRerollHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          abilityCheckFill(check, {
            total: 2,
            naturalD20: 1,
          }),
        ],
      }),
      "abilityCheck",
    );

    const hidden = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          abilityCheckFill(check, {
            total: 5,
            naturalD20: 1,
            d20TestRerolls: [
              rerollRoll({
                total: 18,
                naturalD20: 14,
              }),
            ],
          }),
        ],
      }),
    ).state;

    expect(hidden.combatants.get(fighterId)?.hidden).toEqual({
      discoveryDc: difficultyClass(18),
    });
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          abilityCheckFill(check, {
            total: 5,
            naturalD20: 1,
            d20TestRerolls: [
              rerollRoll({
                total: 25,
                naturalD20: 14,
              }),
            ],
          }),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message: D20_TEST_NATURAL_ONE_REROLL_MODIFIER_MESSAGE,
    });
  });

  test("a low-level ongoing-spell emitter exposes the Dispel check natural-1 reroll choice", () => {
    const { unit, unitRef } = halflingLuckSelection();
    const objectId = battleObjectId("halfling-luck-dispel-object");
    const emitterTemplate = lowLevelOngoingSpellEmitter({
      objectId,
      sourceProcedureRef: battleProcedureExecutionRefForTest(
        "synthetic-low-level-dispel-emitter",
      ),
      sourceSpellLevel: 4,
    });
    const baseState = spellBattle({
      preparedSpells: [spellRecord(dispelMagicUnitId)],
      spellSlots: [{ spellLevel: 3, count: 1 }],
      casterUnitRefs: [unitRef],
      casterUnitFeatures: [characterBattleFeatureInitForTest(unit)],
    });
    const withEmitter = battleStateWithAllocatedEffectOccurrencesForTest({
      state: baseState.state,
      occurrences: [
        {
          kind: "storedLightEmitter",
          ownerId: spellTargetId,
          emitter: emitterTemplate,
        },
      ],
    });
    const state = battleRuntimeSessionForTest({
      state: withEmitter.state,
      context: baseState.context,
    });
    const act = spellAct({
      session: state,
      spellId: dispelMagicUnitId,
      slotLevel: 3,
    });
    const target = requireInitialHole(
      act.initialHoles,
      "ongoingSpellTargetChoice",
    );
    const targetSelection = ongoingSpellTargetFill(target, {
      kind: "object",
      objectId,
    });
    const check = requireTypedHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetSelection],
      }),
      "spellcastingAbilityCheck",
    );

    expectD20TestNaturalOneRerollHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          targetSelection,
          abilityCheckFill(check, {
            total: 2,
            naturalD20: 1,
          }),
        ],
      }),
      "spellcastingAbilityCheck",
    );

    const resolved = requireResolved(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          targetSelection,
          abilityCheckFill(check, {
            total: 1,
            naturalD20: 1,
            d20TestRerolls: [
              rerollRoll({
                total: 14,
                naturalD20: 14,
              }),
            ],
          }),
        ],
      }),
    );
    expect(resolved.state.lightEmitters).toEqual([]);
  });

  test("Saving Throws use the replacement success outcome after a selected natural-1 reroll", () => {
    const { unit, unitRef } = halflingLuckSelection();
    const spell = spellRecord(viciousMockeryUnitId);
    const state = spellBattle({
      cantrips: [spell],
      targetUnitRefs: [unitRef],
      targetUnitFeatures: [characterBattleFeatureInitForTest(unit)],
    });
    const act = spellAct({ session: state, spellId: viciousMockeryUnitId });
    const target = requireInitialHole(act.initialHoles, "targetChoice");
    const targetSelection = spellTargetFill(
      target,
      viciousMockeryUnitId,
      spellCasterId,
      spellTargetId,
    );
    const savingThrow = requireTypedHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetSelection],
      }),
      "savingThrowOutcome",
    );

    const noRollFailure = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetSelection,
        savingThrowOutcomeFill(savingThrow, [
          {
            targetId: spellTargetId,
            succeeded: false,
            withoutRoll: true,
          },
        ]),
      ],
    });
    expect(noRollFailure.tag).toBe("needsHoles");
    if (noRollFailure.tag !== "needsHoles") {
      throw new Error("Expected no-roll failed save to request damage.");
    }
    expect(battleResolutionHolesForTest(noRollFailure)).toEqual(
      expect.arrayContaining([expect.objectContaining({ kind: "rolledDice" })]),
    );

    const noRollSuccess = requireResolved(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          targetSelection,
          savingThrowOutcomeFill(savingThrow, [
            {
              targetId: spellTargetId,
              succeeded: true,
              withoutRoll: true,
            },
          ]),
        ],
      }),
    );
    expect(Number(noRollSuccess.state.combatants.get(spellTargetId)?.hp)).toBe(
      Number(state.state.combatants.get(spellTargetId)?.hp),
    );

    expectD20TestNaturalOneRerollHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [
          targetSelection,
          savingThrowOutcomeFill(savingThrow, [
            {
              targetId: spellTargetId,
              succeeded: false,
              naturalD20: 1,
            },
          ]),
        ],
      }),
      "savingThrowOutcome",
    );

    const rerolledSave = savingThrowOutcomeFill(savingThrow, [
      {
        targetId: spellTargetId,
        succeeded: false,
        naturalD20: 1,
        d20TestRerolls: [
          rerollOutcome({
            succeeded: true,
            naturalD20: 10,
          }),
        ],
      },
    ]);
    expect(
      battleContinuationFillEquals(rerolledSave, { ...rerolledSave }),
    ).toBe(true);
    expect(
      battleContinuationFillEquals(rerolledSave, {
        ...rerolledSave,
        value: {
          ...rerolledSave.value,
          outcomes: [
            {
              ...rerolledSave.value.outcomes[0],
              succeeded: true,
            },
          ],
        },
      }),
    ).toBe(false);
    const resolved = requireResolved(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetSelection, rerolledSave],
      }),
    );

    expect(Number(resolved.state.combatants.get(spellTargetId)?.hp)).toBe(
      Number(state.state.combatants.get(spellTargetId)?.hp),
    );
  });

  test("Saving Throw Advantage rerolls a natural-1 die and projects the newly selected outcome", () => {
    const halflingLuck = halflingLuckSelection();
    const dangerSense = unitLibrary.requireUnit(barbarianDangerSenseUnitId);
    const dangerSenseRef = battleUnitRefWithSupportProfiles({
      unitRef: { unitId: dangerSense.id },
      unit: dangerSense,
    });
    expect(Result.isSuccess(dangerSenseRef)).toBe(true);
    if (Result.isFailure(dangerSenseRef)) {
      throw new Error(dangerSenseRef.failure.message);
    }
    const spell = spellRecord(acidSplashUnitId);
    const session = spellBattle({
      cantrips: [spell],
      targetClassLevels: [{ className: "barbarian", level: classLevel(2) }],
      targetUnitRefs: [halflingLuck.unitRef, dangerSenseRef.success],
      targetUnitFeatures: [
        characterBattleFeatureInitForTest(halflingLuck.unit),
        characterBattleFeatureInitForTest(dangerSense, [
          { className: "barbarian", level: classLevel(2) },
        ]),
      ],
    });
    const act = spellAct({ session, spellId: acidSplashUnitId });
    const savingThrow = requireInitialHole(
      act.initialHoles,
      "savingThrowOutcome",
    );
    expect(savingThrow.targetRollModes).toEqual([
      { targetId: spellTargetId, rollMode: "advantage" },
    ]);

    const resolved = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: act.subject,
        fills: [
          savingThrowOutcomeFill(savingThrow, [
            {
              targetId: spellTargetId,
              succeeded: false,
              rolledD20s: rolledD20s({
                first: 1,
                second: 10,
              }),
              d20TestRerolls: [
                rerollRolledDieOutcome({
                  die: "first",
                  first: 20,
                  second: 10,
                  rollMode: "advantage",
                  result: { succeeded: true },
                }),
              ],
            },
          ]),
        ],
      }),
    );

    expect(Number(resolved.state.combatants.get(spellTargetId)?.hp)).toBe(
      Number(session.state.combatants.get(spellTargetId)?.hp),
    );
  });

  test("Saving Throw fills must preserve each target's discovered D20 Test roll mode", () => {
    const halflingLuck = halflingLuckSelection();
    const dangerSense = unitLibrary.requireUnit(barbarianDangerSenseUnitId);
    const dangerSenseRef = battleUnitRefWithSupportProfiles({
      unitRef: { unitId: dangerSense.id },
      unit: dangerSense,
    });
    expect(Result.isSuccess(dangerSenseRef)).toBe(true);
    if (Result.isFailure(dangerSenseRef)) {
      throw new Error(dangerSenseRef.failure.message);
    }
    const advantageSession = spellBattle({
      cantrips: [spellRecord(acidSplashUnitId)],
      targetUnitRefs: [halflingLuck.unitRef, dangerSenseRef.success],
      targetUnitFeatures: [
        characterBattleFeatureInitForTest(halflingLuck.unit),
        characterBattleFeatureInitForTest(dangerSense, [
          { className: "barbarian", level: classLevel(2) },
        ]),
      ],
    });
    expectWrongSavingThrowRollMode({
      session: advantageSession,
      spellId: acidSplashUnitId,
      expectedRollMode: "advantage",
      claimedRollMode: "disadvantage",
    });

    const disadvantageSession = spellBattle({
      cantrips: [spellRecord(acidSplashUnitId)],
      casterClassLevels: [{ className: "sorcerer", level: 5 }],
      casterResources: [
        {
          unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
          pointsRemaining: resourceCount(4),
        },
      ],
      casterMetamagic: {
        sorceryPointResourceUnitId: parseSharedUnitId("sorcerer_font_of_magic"),
        spellUseLimit: "one_per_spell_unless_option_allows_stacking",
        knownOptions: [
          {
            effectKind: HEIGHTENED_METAMAGIC_EFFECT_KIND,
            stackingMode: "one_per_spell",
            sorceryPointCost: resourceCount(2),
          },
        ],
      },
      targetUnitRefs: [halflingLuck.unitRef],
      targetUnitFeatures: [
        characterBattleFeatureInitForTest(halflingLuck.unit),
      ],
    });
    const heightenedAct = discoverBattleActs(disadvantageSession).find(
      (candidate): candidate is ReturnType<typeof spellAct> =>
        candidate.subject.tag === "actionSpell" &&
        candidate.subject.metamagic?.some(
          (selection) =>
            selection.effectKind === HEIGHTENED_METAMAGIC_EFFECT_KIND,
        ) === true,
    );
    expect(heightenedAct).toBeDefined();
    if (heightenedAct === undefined) {
      throw new Error("Expected Heightened Acid Splash act.");
    }
    expectWrongSavingThrowRollMode({
      session: disadvantageSession,
      spellId: acidSplashUnitId,
      act: heightenedAct,
      expectedRollMode: "disadvantage",
      claimedRollMode: "advantage",
    });

    const normalSession = spellBattle({
      cantrips: [spellRecord(viciousMockeryUnitId)],
      targetUnitRefs: [halflingLuck.unitRef],
      targetUnitFeatures: [
        characterBattleFeatureInitForTest(halflingLuck.unit),
      ],
    });
    expectWrongSavingThrowRollMode({
      session: normalSession,
      spellId: viciousMockeryUnitId,
      expectedRollMode: "normal",
      claimedRollMode: "advantage",
    });
  });

  test("D20 Test natural-1 reroll decisions require the selected profile and a natural 1", () => {
    const state = halflingLuckFighterBattle();
    const subject = attackSubject(state);
    const target = requireTypedHole(
      resolveAttack(state, subject, []),
      "targetChoice",
    );
    const targetSelection = targetFill(target, goblinId);
    const roll = requireTypedHole(
      resolveAttack(state, subject, [targetSelection]),
      "attackRoll",
    );

    const notNaturalOne = resolveAttack(state, subject, [
      targetSelection,
      attackRollFill(roll, {
        total: 5,
        naturalD20: 2,
        d20TestRerolls: [rerollRoll({ total: 15, naturalD20: 12 })],
      }),
    ]);
    expect(notNaturalOne).toMatchObject({
      tag: "invalid",
      message: D20_TEST_NATURAL_ONE_REROLL_TRIGGER_MESSAGE,
    });

    const missingDecision = resolveAttack(state, subject, [
      targetSelection,
      attackRollFill(roll, {
        total: 2,
        naturalD20: 1,
      }),
    ]);
    expect(missingDecision).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          expect.objectContaining({
            kind: "attackRoll",
            d20TestNaturalOneRerolls: [
              expect.objectContaining({
                effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
              }),
            ],
          }),
        ],
      },
    });

    const unselectedState = startBattleRight({
      battleId: battleId("halfling-luck-unselected"),
      combatants: [
        characterSeed({ initiative: 20 }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const unselectedSubject = attackSubject(unselectedState);
    const unselectedTarget = requireTypedHole(
      resolveAttack(unselectedState, unselectedSubject, []),
      "targetChoice",
    );
    const unselectedTargetSelection = targetFill(unselectedTarget, goblinId);
    const unselectedRoll = requireTypedHole(
      resolveAttack(unselectedState, unselectedSubject, [
        unselectedTargetSelection,
      ]),
      "attackRoll",
    );
    const unselected = resolveAttack(unselectedState, unselectedSubject, [
      unselectedTargetSelection,
      attackRollFill(unselectedRoll, {
        total: 4,
        naturalD20: 1,
        d20TestRerolls: [rerollRoll({ total: 15, naturalD20: 12 })],
      }),
    ]);
    expect(unselected).toMatchObject({
      tag: "invalid",
      message: D20_TEST_NATURAL_ONE_REROLL_UNAVAILABLE_MESSAGE,
    });

    const unsupportedActorRawD20 = resolveAttack(
      unselectedState,
      unselectedSubject,
      [
        unselectedTargetSelection,
        attackRollFill(unselectedRoll, {
          total: 6,
          naturalD20: 1,
          rollMode: "advantage",
          rolledD20s: { first: 1, second: 10 },
        }),
      ],
    );
    expect(unsupportedActorRawD20).toMatchObject({
      tag: "resolved",
    });
  });

  test("Spell Attack Rolls consume a Luck replacement hit before Seeking Spell missed-attack rerolls", () => {
    const { unit, unitRef } = halflingLuckSelection();
    const rayOfFrost = spellRecord("ray_of_frost");
    const state = spellBattle({
      cantrips: [rayOfFrost],
      casterClassLevels: [{ className: "sorcerer", level: 5 }],
      casterUnitRefs: [unitRef],
      casterUnitFeatures: [characterBattleFeatureInitForTest(unit)],
      casterResources: [
        {
          unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
          pointsRemaining: resourceCount(4),
        },
      ],
      casterMetamagic: {
        sorceryPointResourceUnitId: parseSharedUnitId("sorcerer_font_of_magic"),
        spellUseLimit: "one_per_spell_unless_option_allows_stacking",
        knownOptions: [seekingMetamagicOption()],
      },
    });
    const act = spellAct({ session: state, spellId: rayOfFrost.id });
    const target = requireInitialHole(act.initialHoles, "targetChoice");
    const targetSelection = spellTargetFill(
      target,
      rayOfFrost.id,
      spellCasterId,
      spellTargetId,
    );
    const attack = requireTypedHole(
      resolveBattleSubject({
        state: state.state,
        subject: act.subject,
        fills: [targetSelection],
      }),
      "attackRoll",
    );

    const awaitingLuck = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetSelection,
        attackRollFill(attack, {
          total: 4,
          naturalD20: 1,
        }),
      ],
    });
    const luckHole = requireTypedHole(awaitingLuck, "attackRoll");
    expect(luckHole).toMatchObject({
      d20TestNaturalOneRerolls: [
        expect.objectContaining({
          effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
        }),
      ],
    });
    // A55: on a natural 1 that misses, the roller may take Luck or Seeking
    // Spell first.
    expect(luckHole).toMatchObject({
      spellAttackRerolls: [
        expect.objectContaining({ effectKind: SEEKING_METAMAGIC_EFFECT_KIND }),
      ],
    });

    const luckReplacementHit = attackRollFill(luckHole, {
      total: 6,
      naturalD20: 1,
      d20TestRerolls: [
        rerollRoll({
          total: 18,
          naturalD20: 13,
        }),
      ],
    });
    const afterLuck = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [targetSelection, luckReplacementHit],
    });
    expect(afterLuck).toMatchObject({ tag: "needsHoles" });
    expect(requireTypedHole(afterLuck, "rolledDice")).toMatchObject({
      kind: "rolledDice",
    });
    if (afterLuck.tag !== "needsHoles") {
      throw new Error("Expected Luck replacement hit to ask for damage.");
    }
    expect(
      battleResolutionHolesForTest(afterLuck).some(
        (hole) => hole.kind === "attackRoll" && "spellAttackRerolls" in hole,
      ),
    ).toBe(false);

    const stackedSeeking = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetSelection,
        attackRollFill(luckHole, {
          total: 6,
          naturalD20: 1,
          d20TestRerolls: [
            rerollRoll({
              total: 18,
              naturalD20: 13,
            }),
            {
              kind: "reroll",
              effectKind: SEEKING_METAMAGIC_EFFECT_KIND,
              replacement: {
                total: 18,
                d20TestRoll: { tag: "single", naturalD20: DieRollResult(13) },
              },
            },
          ],
        }),
      ],
    });
    // A55 lets Seeking Spell reroll after Luck, but only a roll that missed.
    expect(stackedSeeking).toMatchObject({
      tag: "invalid",
      message: "Seeking Spell can reroll only a missed spell attack roll.",
    });

    // A natural 1 that Seeking Spell rolls can still take Luck (A55).
    const seekingNaturalOne = {
      kind: "reroll",
      effectKind: SEEKING_METAMAGIC_EFFECT_KIND,
      replacement: {
        total: 6,
        d20TestRoll: { tag: "single", naturalD20: DieRollResult(1) },
      },
    } as const;
    const afterSeeking = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetSelection,
        attackRollFill(attack, {
          total: 8,
          naturalD20: 3,
          d20TestRerolls: [seekingNaturalOne],
        }),
      ],
    });
    expect(requireTypedHole(afterSeeking, "attackRoll")).toMatchObject({
      d20TestNaturalOneRerolls: [
        expect.objectContaining({
          effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
        }),
      ],
    });
    const luckAfterSeeking = resolveBattleSubject({
      state: state.state,
      subject: act.subject,
      fills: [
        targetSelection,
        attackRollFill(attack, {
          total: 8,
          naturalD20: 3,
          d20TestRerolls: [
            seekingNaturalOne,
            rerollRoll({ total: 18, naturalD20: 13 }),
          ],
        }),
      ],
    });
    expect(requireTypedHole(luckAfterSeeking, "rolledDice")).toMatchObject({
      kind: "rolledDice",
    });
  });

  test("readied Spell Attack releases request the selected natural-1 reroll decision", () => {
    const { unit, unitRef } = halflingLuckSelection();
    const rayOfFrost = spellRecord("ray_of_frost");
    const session = spellBattle({
      cantrips: [rayOfFrost],
      casterUnitRefs: [unitRef],
      casterUnitFeatures: [characterBattleFeatureInitForTest(unit)],
    });
    const castAct = spellAct({ session, spellId: rayOfFrost.id });
    if (castAct.subject.tag !== "actionSpell") {
      throw new Error("Expected a spell Action subject.");
    }
    const readySubject = {
      ...castAct.subject,
      mode: { tag: "ready" as const, trigger: "attackHit" as const },
    };
    const readied = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: readySubject,
        fills: [],
      }),
    );
    const targetTurn = requireResolved(
      endTurn({ state: readied.state, actorId: spellCasterId }),
    );
    const heldSpell = targetTurn.state.readiedSpells.get(spellCasterId);
    if (heldSpell === undefined) {
      throw new Error("Expected the caster to hold the readied spell.");
    }
    const releaseSubject = {
      tag: "runtimeCommand" as const,
      actorId: spellTargetId,
      command: "releaseReadiedSpell" as const,
      readiedSpellCasterId: spellCasterId,
      procedureRef: heldSpell.procedureRef,
    };
    const target = requireTypedHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: releaseSubject,
        fills: [],
      }),
      "targetChoice",
    );
    const targetSelection = spellTargetFill(
      target,
      rayOfFrost.id,
      spellCasterId,
      spellTargetId,
    );
    const attack = requireTypedHole(
      resolveBattleSubject({
        state: targetTurn.state,
        subject: releaseSubject,
        fills: [targetSelection],
      }),
      "attackRoll",
    );

    const awaitingLuck = resolveBattleSubject({
      state: targetTurn.state,
      subject: releaseSubject,
      fills: [
        targetSelection,
        attackRollFill(attack, {
          total: 4,
          naturalD20: 1,
        }),
      ],
    });

    expect(requireTypedHole(awaitingLuck, "attackRoll")).toMatchObject({
      d20TestNaturalOneRerolls: [
        expect.objectContaining({
          effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
        }),
      ],
    });
  });

  test("low-level injected readied-spell concentration: saving throws consume natural-1 reroll decisions", () => {
    const { unit, unitRef } = halflingLuckSelection();
    const baseSession = startBattleSessionRight({
      battleId: battleId("halfling-luck-concentration-save"),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Warlock",
          initiative: 20,
          attack: null,
          classLevels: [{ className: "warlock", level: 1 }],
          spellcasting: {
            ...wizardSpellcasting({
              cantrips: [spellRecord("eldritch_blast")],
              preparedSpells: [],
            }),
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "warlock",
              abilityModifier: 3,
            },
          },
          characterUnitRefs: [unitRef],
          unitFeatures: [characterBattleFeatureInitForTest(unit)],
        }),
        characterSeed({
          combatantId: skeletonId,
          displayName: "Halfling Warlock",
          initiative: 10,
          attack: null,
          classLevels: [{ className: "warlock", level: 1 }],
          invocationFeatures: [{ tag: "eldritchMind" }],
          characterUnitRefs: [unitRef],
          unitFeatures: [characterBattleFeatureInitForTest(unit)],
        }),
      ],
    });
    const base = baseSession.state;
    const targetCombatant = base.combatants.get(skeletonId);
    if (targetCombatant === undefined) {
      throw new Error("Expected concentrating target.");
    }
    // This fixture injects the exact concentration state needed to exercise the
    // save/reroll interaction; it does not claim a readied-spell admission history.
    const state = {
      ...base,
      combatants: new Map(base.combatants).set(skeletonId, {
        ...targetCombatant,
        concentration: {
          sourceProcedureRef: battleProcedureExecutionRefForTest(
            String("test_concentration"),
          ),
          effectKind: "readiedSpell" as const,
        },
      }),
    };
    const subject = findAct(
      battleRuntimeSessionForTest({ ...baseSession, state }),
      magicSubject("eldritch_blast"),
    ).subject;
    const target = requireInitialHole(
      findAct(state, subject).initialHoles,
      "targetChoice",
    );
    const targetSelection = targetFill(target, skeletonId);
    const attack = requireTypedHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [targetSelection],
      }),
      "attackRoll",
    );
    const rerolledSpellAttack = resolveBattleSubject({
      state,
      subject,
      fills: [
        targetSelection,
        attackRollFill(attack, {
          total: 7,
          naturalD20: 1,
          d20TestRerolls: [
            rerollRoll({
              total: 18,
              naturalD20: 12,
            }),
          ],
        }),
      ],
    });
    expect(rerolledSpellAttack.tag).toBe("needsHoles");
    if (rerolledSpellAttack.tag !== "needsHoles") {
      throw new Error("Expected rerolled spell attack to request damage.");
    }
    expect(battleResolutionHolesForTest(rerolledSpellAttack)).toEqual(
      expect.arrayContaining([expect.objectContaining({ kind: "rolledDice" })]),
    );
    const damage = requireTypedHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetSelection,
          attackRollFill(attack, { total: 18, naturalD20: 12 }),
        ],
      }),
      "rolledDice",
    );
    const concentration = requireTypedHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetSelection,
          attackRollFill(attack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(damage, [[4]]),
        ],
      }),
      "concentrationSavingThrow",
    );
    expect(concentration).toMatchObject({
      combatantId: skeletonId,
      rollMode: "advantage",
    });

    const noRollFailure = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetSelection,
          attackRollFill(attack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(damage, [[4]]),
          concentrationSavingThrowFill(concentration, {
            succeeded: false,
            withoutRoll: true,
          }),
        ],
      }),
    );
    expect(noRollFailure.state.combatants.get(skeletonId)?.concentration).toBe(
      null,
    );

    const missingDecision = resolveBattleSubject({
      state,
      subject,
      fills: [
        targetSelection,
        attackRollFill(attack, { total: 18, naturalD20: 12 }),
        damageRollFillWithGroups(damage, [[4]]),
        concentrationSavingThrowFill(concentration, {
          succeeded: false,
          naturalD20: 2,
          rolledD20s: rolledD20s({
            first: 1,
            second: 2,
          }),
        }),
      ],
    });
    expectD20TestNaturalOneRerollHole(
      missingDecision,
      "concentrationSavingThrow",
    );

    const maintained = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetSelection,
          attackRollFill(attack, { total: 18, naturalD20: 12 }),
          damageRollFillWithGroups(damage, [[4]]),
          concentrationSavingThrowFill(concentration, {
            succeeded: false,
            naturalD20: 2,
            rolledD20s: rolledD20s({
              first: 1,
              second: 2,
            }),
            d20TestRerolls: [
              rerollRolledDieOutcome({
                die: "first",
                first: 20,
                second: 2,
                rollMode: "advantage",
                result: { succeeded: true },
              }),
            ],
          }),
        ],
      }),
    );
    expect(maintained.state.combatants.get(skeletonId)?.concentration).toEqual({
      sourceProcedureRef: expect.any(String),
      effectKind: "readiedSpell",
    });
  });

  test("Death Saving Throws require and consume natural-1 reroll decisions", () => {
    const { unit, unitRef } = halflingLuckSelection();
    const state = startBattleRight({
      battleId: battleId("halfling-luck-death-save"),
      combatants: [
        characterSeed({ initiative: 20 }),
        characterSeed({
          combatantId: spellTargetId,
          displayName: "Dying Halfling",
          initiative: 10,
          currentHp: 0,
          attack: null,
          characterUnitRefs: [unitRef],
          unitFeatures: [characterBattleFeatureInitForTest(unit)],
        }),
      ],
    });
    const needsRoll = endTurn({ state, actorId: fighterId });
    const deathSave = requireTypedHole(needsRoll, "deathSavingThrow");

    const missingDecision = endTurn({
      state,
      actorId: fighterId,
      fills: [deathSavingThrowFill(deathSave, 1)],
    });
    expectD20TestNaturalOneRerollHole(missingDecision, "deathSavingThrow");

    const restoredDeathSave = deathSavingThrowFill(deathSave, {
      roll: 1,
      d20TestRerolls: [rerollDie(20)],
    });
    if (restoredDeathSave.kind !== "deathSavingThrow") {
      throw new Error("Expected a Death Saving Throw fill.");
    }
    expect(
      battleContinuationFillEquals(restoredDeathSave, {
        ...restoredDeathSave,
      }),
    ).toBe(true);
    const replayMetadata: { readonly source: string; cycle?: unknown } = {
      source: "synthetic replay metadata",
    };
    replayMetadata.cycle = replayMetadata;
    const restoredReroll = restoredDeathSave.d20TestRerolls?.[0];
    if (restoredReroll === undefined) {
      throw new Error("Expected a natural-one reroll decision.");
    }
    const restoredDeathSaveWithReplayMetadata = {
      ...restoredDeathSave,
      d20TestRerolls: [
        {
          ...restoredReroll,
          replayMetadata,
        },
      ] as const,
    };
    expect(
      battleContinuationFillEquals(
        restoredDeathSave,
        restoredDeathSaveWithReplayMetadata,
      ),
    ).toBe(true);
    expect(
      battleContinuationFillEquals(restoredDeathSave, {
        ...restoredDeathSave,
        d20TestRerolls: [rerollDie(12)],
      }),
    ).toBe(false);
    const restored = requireResolved(
      endTurn({
        state,
        actorId: fighterId,
        fills: [restoredDeathSave],
      }),
    );
    expect(Number(restored.state.combatants.get(spellTargetId)?.hp)).toBe(1);
  });
});

function halflingLuckFighterBattle() {
  const { unit, unitRef } = halflingLuckSelection();
  return startBattleRight({
    battleId: battleId("halfling-luck-d20-test"),
    combatants: [
      characterSeed({
        initiative: 20,
        characterUnitRefs: [unitRef],
        unitFeatures: [characterBattleFeatureInitForTest(unit)],
      }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
    hidePrerequisites: hidePrerequisites([
      [fighterId, { kind: "heavilyObscuredOutOfEnemyLineOfSight" }],
    ]),
  });
}

function halflingLuckSelection() {
  const unit = unitLibrary.requireUnit(speciesHalflingLuckUnitId);
  const unitRef = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  expect(Result.isSuccess(unitRef)).toBe(true);
  if (Result.isFailure(unitRef)) {
    throw new Error(unitRef.failure.message);
  }
  return { unit, unitRef: unitRef.success };
}

function expectWrongSavingThrowRollMode(input: {
  readonly session: Parameters<typeof spellAct>[0]["session"];
  readonly spellId: string;
  readonly act?: ReturnType<typeof spellAct>;
  readonly expectedRollMode: "normal" | "advantage" | "disadvantage";
  readonly claimedRollMode: "advantage" | "disadvantage";
}): void {
  const act =
    input.act ??
    spellAct({
      session: input.session,
      spellId: input.spellId,
    });
  const heightenedTarget = act.initialHoles.find(
    (hole): hole is Extract<BattleHole, { readonly kind: "targetChoice" }> =>
      hole.kind === "targetChoice",
  );
  const heightenedTargetFill =
    heightenedTarget === undefined
      ? undefined
      : targetFill(heightenedTarget, spellTargetId);
  const savingThrow =
    heightenedTargetFill === undefined
      ? requireInitialHole(act.initialHoles, "savingThrowOutcome")
      : requireTypedHole(
          resolveBattleSubject({
            state: input.session.state,
            subject: act.subject,
            fills: [heightenedTargetFill],
          }),
          "savingThrowOutcome",
        );
  expect(savingThrow.targetRollModes).toEqual(
    input.expectedRollMode === "normal"
      ? []
      : [{ targetId: spellTargetId, rollMode: input.expectedRollMode }],
  );
  const result = resolveBattleSubject({
    state: input.session.state,
    subject: act.subject,
    fills: [
      ...(heightenedTargetFill === undefined ? [] : [heightenedTargetFill]),
      savingThrowOutcomeFill(savingThrow, [
        {
          targetId: spellTargetId,
          succeeded: false,
          d20TestRoll: {
            tag: "multiple",
            first: DieRollResult(1),
            second: DieRollResult(10),
            rollMode: input.claimedRollMode,
          },
        },
      ]),
    ],
  });
  expect(result).toMatchObject({
    tag: "invalid",
    message: SAVING_THROW_ROLL_MODE_MESSAGES[input.expectedRollMode],
  });
}

function attackSubject(
  state: BattleState,
): Extract<BattleSubject, { readonly tag: "action" }> {
  return fighterAttackSubject(state, "Longsword");
}

function resolveAttack(
  state: BattleState,
  subject: BattleSubject,
  fills: readonly BattleFill[],
): BattleResolutionResult {
  return resolveBattleSubject({ state, subject, fills });
}

function ongoingSpellTargetFill(
  hole: Extract<BattleHole, { readonly kind: "ongoingSpellTargetChoice" }>,
  target: OngoingSpellTarget,
): OngoingSpellTargetChoiceFill {
  return {
    kind: "ongoingSpellTargetChoice",
    holeId: hole.holeId,
    value: target,
    spatialFacts: [ongoingSpellTargetWithinRangeFact(hole, target)],
  };
}

function ongoingSpellTargetWithinRangeFact(
  hole: Extract<BattleHole, { readonly kind: "ongoingSpellTargetChoice" }>,
  target: OngoingSpellTarget,
): OngoingSpellTargetWithinRangeFact {
  return {
    kind: "ongoingSpellTargetWithinRange",
    casterId: spellCasterId,
    sourceProcedureRef: hole.procedureRef,
    target,
    rangeFeet: movementFeet(120),
  };
}

function lowLevelOngoingSpellEmitter(input: {
  readonly objectId: ReturnType<typeof battleObjectId>;
  readonly sourceProcedureRef: ReturnType<
    typeof battleProcedureExecutionRefForTest
  >;
  readonly sourceSpellLevel: number;
}): BattleStoredLightEmitterTemplate {
  return {
    kind: "spellLightEmitter",
    sourceProcedureRef: battleProcedureExecutionRefForTest(
      String(input.sourceProcedureRef),
    ),
    sourceCombatantId: spellTargetId,
    sourceEffectId: battleSpellEffectOccurrenceId(
      `${spellTargetId}:${input.sourceProcedureRef}:${input.objectId}:halfling-luck-test-effect`,
    ),
    sourceSpellLevel: testBattleSpellEffectLevel(input.sourceSpellLevel),
    attachment: { kind: "object", objectId: input.objectId },
    emission: {
      kind: "brightAndDim",
      brightRadiusFeet: movementFeet(20),
      dimAdditionalFeet: movementFeet(20),
    },
    opaqueCoverInteraction: { kind: "blocksEmission" },
    expiresAt: { kind: "untilDispelled" },
  };
}

function testBattleSpellEffectLevel(sourceSpellLevel: number) {
  const parsed = parseBattleSpellEffectLevel(sourceSpellLevel);
  if (parsed === null) {
    throw new Error("Expected test spell effect level to be in range.");
  }
  return parsed;
}

function requireTypedHole<K extends BattleHole["kind"]>(
  result: BattleResolutionResult,
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  const hole = requireHole(result, kind);
  if (hole.kind !== kind) {
    throw new Error(`Expected ${kind} hole.`);
  }
  return hole as Extract<BattleHole, { readonly kind: K }>;
}

function requireInitialHole<K extends BattleHole["kind"]>(
  holes: readonly BattleHole[],
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  const hole = holes.find(
    (candidate): candidate is Extract<BattleHole, { readonly kind: K }> =>
      candidate.kind === kind,
  );
  if (hole === undefined) {
    throw new Error(`Expected ${kind} hole.`);
  }
  return hole;
}

function expectD20TestNaturalOneRerollHole<K extends BattleHole["kind"]>(
  result: BattleResolutionResult,
  kind: K,
): Extract<BattleHole, { readonly kind: K }> {
  const hole = requireTypedHole(result, kind);
  expect(hole).toMatchObject({
    d20TestNaturalOneRerolls: [
      expect.objectContaining({
        effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
      }),
    ],
  });
  return hole;
}

function startOpportunityAttack(state: BattleState, attackName: string) {
  const subject = {
    tag: "runtimeCommand",
    actorId: fighterId,
    command: "move",
  } satisfies BattleSubject;
  const movement = requireTypedHole(
    resolveBattleSubject({ state, subject, fills: [] }),
    "movement",
  );
  const awaitingReaction = resolveBattleSubject({
    state,
    subject,
    fills: [
      movementFill(movement, {
        distanceFeet: 5,
        provokedOpportunityAttacks: [
          {
            reactorId: goblinId,
            distanceFeet: movementFeet(5),
            ...attackExecutionSelectionForSubjectForTest(
              characterAttackSubjectForTest(state, goblinId, attackName),
            ),
          },
        ],
      }),
    ],
  });
  if (awaitingReaction.tag !== "needsHoles") {
    throw new Error("Expected Opportunity Attack interrupt.");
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
        responderId: goblinId,
        choice: opportunityAttackProcedureSelectionForTest(choice),
      },
    ),
  });
  if (startedReaction.tag !== "needsHoles") {
    throw new Error(
      `Expected Opportunity Attack roll hole, got ${startedReaction.tag}${
        startedReaction.tag === "invalid" ? `: ${startedReaction.message}` : ""
      }.`,
    );
  }
  return {
    state: startedReaction.state,
    subject: choice.subject,
    attackRoll: requireInitialHole(
      battleResolutionHolesForTest(startedReaction),
      "attackRoll",
    ),
  };
}

function rerollRoll(input: {
  readonly total: number;
  readonly naturalD20: number;
}): BattleD20TestNaturalOneRerollDecision {
  return {
    kind: "reroll",
    effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
    replacement: {
      total: input.total,
      d20TestRoll: {
        tag: "single",
        naturalD20: DieRollResult(input.naturalD20),
      },
    },
  };
}

function rerollRolledDieRoll(input: {
  readonly die: "first" | "second";
  readonly first: number;
  readonly second: number;
  readonly result: {
    readonly total: number;
    readonly rollMode: "advantage" | "disadvantage";
  };
}): Extract<
  BattleD20TestNaturalOneRerollDecision,
  { readonly kind: "rerollRolledDie" }
> {
  return {
    kind: "rerollRolledDie",
    effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
    replacement: {
      die: input.die,
      result: {
        total: input.result.total,
        d20TestRoll: {
          tag: "multiple",
          first: DieRollResult(input.first),
          second: DieRollResult(input.second),
          rollMode: input.result.rollMode,
        },
      },
    },
  };
}

function declineRoll(): BattleD20TestNaturalOneRerollDecision {
  return {
    kind: "decline",
    effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
  };
}

function seekingMetamagicOption() {
  return {
    effectKind: SEEKING_METAMAGIC_EFFECT_KIND,
    stackingMode: "can_combine_with_different_metamagic" as const,
    sorceryPointCost: resourceCount(1),
  } as const;
}

function rerollOutcome(input: {
  readonly succeeded: boolean;
  readonly naturalD20: number;
}): Extract<
  NonNullable<
    Extract<
      BattleFill,
      { readonly kind: "savingThrowOutcome" }
    >["value"]["outcomes"][number]["d20TestRerolls"]
  >[number],
  { readonly kind: "reroll" }
> {
  return {
    kind: "reroll",
    effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
    replacement: {
      succeeded: input.succeeded,
      d20TestRoll: {
        tag: "single",
        naturalD20: DieRollResult(input.naturalD20),
      },
    },
  };
}

function rerollRolledDieOutcome(input: {
  readonly die: "first" | "second";
  readonly first: number;
  readonly second: number;
  readonly rollMode: "advantage" | "disadvantage";
  readonly result: {
    readonly succeeded: boolean;
  };
}): Extract<
  NonNullable<
    Extract<
      BattleFill,
      { readonly kind: "savingThrowOutcome" }
    >["value"]["outcomes"][number]["d20TestRerolls"]
  >[number],
  { readonly kind: "rerollRolledDie" }
> {
  return {
    kind: "rerollRolledDie",
    effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
    replacement: {
      die: input.die,
      result: {
        succeeded: input.result.succeeded,
        d20TestRoll: {
          tag: "multiple",
          first: DieRollResult(input.first),
          second: DieRollResult(input.second),
          rollMode: input.rollMode,
        },
      },
    },
  };
}

function rolledD20s(input: {
  readonly first: number;
  readonly second: number;
}): NonNullable<Parameters<typeof attackRollFill>[1]["rolledD20s"]> {
  return {
    first: DieRollResult(input.first),
    second: DieRollResult(input.second),
  };
}

function rerollDie(
  replacement: number,
): NonNullable<
  Extract<BattleFill, { readonly kind: "deathSavingThrow" }>["d20TestRerolls"]
>[number] {
  return {
    kind: "reroll",
    effectKind: D20_TEST_NATURAL_ONE_REROLL_EFFECT_KIND,
    replacement: d20Roll(replacement),
  };
}

defineSelectedIdentityReplayWitness({
  describeLabel: "L3-FOLLOWUP-HALFLING-LUCK-RUNTIME selected identity replay",
  taskId: "L3-FOLLOWUP-HALFLING-LUCK-RUNTIME",
  initialProjection: {
    unitId: speciesHalflingLuckUnitId,
    procedure: "initial",
    outcome: "pending",
  },
  units: [
    {
      unitId: speciesHalflingLuckUnitId,
      procedures: [
        {
          actionName: "doReplayHalflingLuckNaturalOneReroll",
          projectionAfter: {
            unitId: speciesHalflingLuckUnitId,
            procedure: "d20TestNaturalOneReroll",
            outcome: "damageRequested",
          },
          discover: replayHalflingLuckNaturalOneReroll,
        },
        {
          actionName: "doReplayHalflingLuckRawD20RerollChoice",
          projectionAfter: {
            unitId: speciesHalflingLuckUnitId,
            procedure: "rawD20RerollChoice",
            outcome: "damageRequested",
          },
          discover: replayHalflingLuckRawD20RerollChoice,
        },
      ],
    },
  ],
});

function replayHalflingLuckNaturalOneReroll(): {
  readonly unitId: typeof speciesHalflingLuckUnitId;
  readonly procedure: "d20TestNaturalOneReroll";
  readonly outcome: "damageRequested";
} {
  const state = halflingLuckFighterBattle();
  const subject = attackSubject(state);
  const target = requireTypedHole(
    resolveAttack(state, subject, []),
    "targetChoice",
  );
  const targetSelection = targetFill(target, goblinId);
  const roll = requireTypedHole(
    resolveAttack(state, subject, [targetSelection]),
    "attackRoll",
  );
  const result = resolveAttack(state, subject, [
    targetSelection,
    attackRollFill(roll, {
      total: 4,
      naturalD20: 1,
      d20TestRerolls: [
        rerollRoll({
          total: 15,
          naturalD20: 12,
        }),
      ],
    }),
  ]);
  if (
    result.tag !== "needsHoles" ||
    !battleResolutionHolesForTest(result).some(
      (hole) => hole.kind === "rolledDice",
    )
  ) {
    throw new Error("Expected selected Halfling Luck reroll replay.");
  }
  return {
    unitId: speciesHalflingLuckUnitId,
    procedure: "d20TestNaturalOneReroll",
    outcome: "damageRequested",
  };
}

function replayHalflingLuckRawD20RerollChoice(): {
  readonly unitId: typeof speciesHalflingLuckUnitId;
  readonly procedure: "rawD20RerollChoice";
  readonly outcome: "damageRequested";
} {
  const state = halflingLuckFighterBattle();
  const subject = attackSubject(state);
  const target = requireTypedHole(
    resolveAttack(state, subject, []),
    "targetChoice",
  );
  const targetSelection = targetFill(target, goblinId);
  const roll = requireTypedHole(
    resolveAttack(state, subject, [targetSelection]),
    "attackRoll",
  );
  const result = resolveAttack(state, subject, [
    targetSelection,
    attackRollFill(roll, {
      total: 15,
      naturalD20: 10,
      rollMode: "advantage",
      rolledD20s: rolledD20s({ first: 1, second: 10 }),
      d20TestRerolls: [
        rerollRolledDieRoll({
          die: "first",
          first: 20,
          second: 10,
          result: {
            total: 25,
            rollMode: "advantage",
          },
        }),
      ],
    }),
  ]);
  if (
    result.tag !== "needsHoles" ||
    !battleResolutionHolesForTest(result).some(
      (hole) => hole.kind === "rolledDice",
    )
  ) {
    throw new Error("Expected selected Halfling Luck raw d20 replay.");
  }
  return {
    unitId: speciesHalflingLuckUnitId,
    procedure: "rawD20RerollChoice",
    outcome: "damageRequested",
  };
}
