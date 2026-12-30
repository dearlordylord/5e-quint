// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.weapon-mastery-vex
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.WEAPON_MASTERY_VEX
// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.OUTCOME_TRIGGER
// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK.RANGED_CLOSE_COMBAT_ROLL_MODE
import { battleActSpellPresentation } from "./battle-act-composition.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.hunters-prey
import { describe, expect, test } from "vitest";
import { unitId as parseSharedUnitId } from "@dnd/shared/game-facts";
import { battleObjectId } from "./identity.ts";
import { attackBonus, classLevel, Hp, movementFeet } from "@dnd/shared/types";
import {
  ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE,
  battleUnitRefWithSupportProfiles,
} from "./unit-feature-support.ts";
import {
  pushedTargetFill,
  attackDamageDispositionFill,
  attackDamageHoleAfterHit,
  attackDamageUseHoleAfterHit,
  attackDamageUseDecisionFill,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  attackTargetFill,
  attackExecutionSelectionForSubjectForTest,
  attackTargetSpatialFact,
  battleAbilityModifier,
  battleId,
  battleProcedureExecutionRefForSpellHoleForTest,
  characterBattleFeatureInitForTest,
  characterSeed,
  damageRollFillWithGroups,
  discoverBattleActs,
  endTurn,
  Result,
  fighterAttackSubject,
  fighterId,
  battleFrontierInterruptDecisionForState,
  findHole,
  goblinId,
  longbowWeaponMasterySelections,
  masteryCleaveUnitRefs,
  greataxeWeaponMasterySelections,
  testGreataxeAttack,
  simultaneousEffectOrderFill,
  movementFill,
  huntersPreyUnitRef,
  interruptDecisionFill,
  requireHole,
  requireCharacterUnitProcedureRefForTest,
  rageResource,
  requireResolved,
  reactionModifierUnitRef,
  resolveBattleSubject,
  resolveBattleInterrupt,
  skeletonId,
  savingThrowOutcomeFill,
  sneakAttackFeature,
  sneakAttackUnitRefs,
  spellRecord,
  startBattleRight,
  startBattleSessionRight,
  statBlockCreatureInit,
  recklessAttackFeature,
  supportedBattleUnitRef,
  testCharacterD20Statistics,
  testDaggerAttack,
  testShortswordAttack,
  characterBonusAttackSubjectForTest,
  targetFill,
  admittedWeaponMasteryUnitRef,
  testLongswordAttack,
  testVexShortswordAttack,
  vexShortswordMasteries,
  tacticalMasterReplacementUnitRefs,
  longswordWeaponMasterySelections,
  battleTablePositionId,
  testRangedCleaveLongbowAttack,
  testRangedCleaveLongbowUnitRef,
  triggeredUseDecisionFill,
  unitFeatureDecisionFill,
  unitLibrary,
  uncannyDodgeUnit,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  battleAmmunitionStock,
  type BattleTargetSpatialFact,
} from "./index.ts";
import {
  boonOfCombatProwessUnitId,
  fighterRemarkableAthleteUnitId,
  huntersPreyUnsupportedDamageDieUnit,
} from "./unit-profile-admission-catalog.test-support.ts";
import { combatProwessBattleUnitRef } from "./unit-profile-admission-feature-fixture.test-support.ts";
import { attackActionOptionForSubject } from "./battle-reducer/attack-damage-apply.ts";
import { resolveHuntersPreyHordeBreakerContinuation } from "./battle-reducer/attack-main.ts";
import { settleBattleRuntimeTransaction } from "./battle-runtime-transaction.ts";
import type { BattleFill, BattleHole } from "./battle-state-execution.ts";
import {
  requireSpellDamageReductionHole,
  spellAct,
  spellTargetListFill,
  withResistanceEffect,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { secondTargetFact } from "./sanctuary-follow-up-attacks.test-support.ts";
import type {
  BattleRuntimeSession,
  BattleState,
  BattleUnitRef,
} from "./index.ts";

function selectedDarkOnesBlessingUnit() {
  const unit = unitLibrary.requireUnit("warlock_dark_ones_blessing");
  const admitted = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  if (Result.isFailure(admitted)) {
    throw new Error(admitted.failure.message);
  }
  return { unit, unitRef: admitted.success };
}

function huntersPreyProcedureRef(session: BattleRuntimeSession) {
  return requireCharacterUnitProcedureRefForTest(
    session,
    fighterId,
    "ranger_hunters_prey",
  );
}

function extraAttackUnitRef(): BattleUnitRef {
  return {
    unit: unitLibrary.requireUnit("fighter_extra_attack"),
    supportProfiles: [
      {
        kind: ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE,
        additionalAttacks: 1,
      },
    ],
  };
}

function resolveHordeBreakerUse(
  state: BattleState,
  subject: ReturnType<typeof fighterAttackSubject>,
): BattleState {
  const primaryTarget = attackInitialTargetHole(state, subject);
  const primaryRoll = attackRollHoleAfterTarget(
    state,
    primaryTarget,
    subject,
    goblinId,
  );
  const primaryDamage = attackDamageHoleAfterHit(
    state,
    primaryTarget,
    primaryRoll,
    { total: 15, naturalD20: 10 },
    subject,
    goblinId,
  );
  const primaryFills = [
    attackTargetFill(
      primaryTarget,
      fighterId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(subject),
    ),
    attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
    damageRollFillWithGroups(primaryDamage, [[1]]),
  ];
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills: primaryFills }),
    "unitFeatureDecision",
  );
  const target = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
    }),
    "targetChoice",
  );
  const secondTargetFill = targetFill(target, skeletonId, [
    attackTargetSpatialFact(
      fighterId,
      skeletonId,
      attackExecutionSelectionForSubjectForTest(subject),
    ),
    {
      kind: "hordeBreakerSecondTargetEligible",
      attackerId: fighterId,
      sourceProcedureRef:
        battleProcedureExecutionRefForSpellHoleForTest(target),
      originalTargetId: goblinId,
      secondTargetId: skeletonId,
    },
  ]);
  const hordeRoll = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        secondTargetFill,
      ],
    }),
    "attackRoll",
  );
  const hordeDamage = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        secondTargetFill,
        attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
      ],
    }),
    "rolledDice",
  );
  return requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        secondTargetFill,
        attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
        damageRollFillWithGroups(hordeDamage, [[1]]),
      ],
    }),
  ).state;
}

type HordeBreakerAfterPrimaryMissFixtureInput = {
  readonly battleId: ReturnType<typeof battleId>;
  readonly secondTargetHp: Hp;
};

function hordeBreakerAfterPrimaryMissFixture(
  input: HordeBreakerAfterPrimaryMissFixtureInput,
): {
  readonly session: BattleRuntimeSession;
  readonly state: BattleState;
  readonly subject: ReturnType<typeof fighterAttackSubject>;
  readonly primaryFills: readonly [
    ReturnType<typeof attackTargetFill>,
    ReturnType<typeof attackRollFill>,
  ];
  readonly decision: Extract<
    ReturnType<typeof requireHole>,
    { readonly kind: "unitFeatureDecision" }
  >;
} {
  const halflingLuckUnit = unitLibrary.requireUnit("species_halfling_luck");
  const session = startBattleSessionRight({
    battleId: input.battleId,
    combatants: [
      characterSeed({
        initiative: 20,
        characterUnitRefs: [
          huntersPreyUnitRef("hordeBreaker"),
          supportedBattleUnitRef(halflingLuckUnit),
        ],
        unitFeatures: [characterBattleFeatureInitForTest(halflingLuckUnit)],
        attack: testLongswordAttack(),
      }),
      statBlockCreatureInit({ initiative: 10 }),
      statBlockCreatureInit({
        combatantId: skeletonId,
        statBlockName: "Second Target",
        initiative: 9,
        currentHp: input.secondTargetHp,
      }),
    ],
  });
  const state = session.state;
  const subject = fighterAttackSubject(state, "Longsword");
  const primaryTarget = attackInitialTargetHole(state, subject);
  const primaryRoll = attackRollHoleAfterTarget(
    state,
    primaryTarget,
    subject,
    goblinId,
  );
  const primaryFills = [
    attackTargetFill(
      primaryTarget,
      fighterId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(subject),
    ),
    attackRollFill(primaryRoll, { total: 7, naturalD20: 2 }),
  ] as const;
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills: primaryFills }),
    "unitFeatureDecision",
  );
  return { session, state, subject, primaryFills, decision };
}

function hordeBreakerFollowupAttackFixture(
  input: HordeBreakerAfterPrimaryMissFixtureInput,
): ReturnType<typeof hordeBreakerAfterPrimaryMissFixture> & {
  readonly secondTargetFill: ReturnType<typeof targetFill>;
  readonly hordeRoll: Extract<
    ReturnType<typeof requireHole>,
    { readonly kind: "attackRoll" }
  >;
} {
  const fixture = hordeBreakerAfterPrimaryMissFixture(input);
  const { state, subject, primaryFills, decision } = fixture;
  const target = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
    }),
    "targetChoice",
  );
  const secondTargetFill = targetFill(target, skeletonId, [
    attackTargetSpatialFact(
      fighterId,
      skeletonId,
      attackExecutionSelectionForSubjectForTest(subject),
    ),
    {
      kind: "hordeBreakerSecondTargetEligible",
      attackerId: fighterId,
      sourceProcedureRef:
        battleProcedureExecutionRefForSpellHoleForTest(target),
      originalTargetId: goblinId,
      secondTargetId: skeletonId,
    },
  ]);
  const hordeRoll = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        secondTargetFill,
      ],
    }),
    "attackRoll",
  );
  return { ...fixture, secondTargetFill, hordeRoll };
}

describe("battle runtime: Hunter's Prey", () => {
  test("Colossus Slayer can be skipped on one wounded hit and used on a later hit that turn", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-hunters-prey-colossus-slayer"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [
            huntersPreyUnitRef("colossusSlayer"),
            extraAttackUnitRef(),
          ],
          attack: testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10, currentHp: 6 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
          currentHp: 6,
        }),
      ],
    });
    const state = session.state;
    const subject = fighterAttackSubject(state, "Longsword");
    const target = attackInitialTargetHole(state, subject);
    const roll = attackRollHoleAfterTarget(state, target, subject, goblinId);
    const damageUse = attackDamageUseHoleAfterHit(
      state,
      target,
      roll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
    );
    expect(damageUse).toMatchObject({
      actorId: fighterId,
      useRef: huntersPreyProcedureRef(session),
    });
    const hitFills = [
      targetFill(target, goblinId),
      attackRollFill(roll, { total: 15, naturalD20: 10 }),
    ];
    expect(
      requireHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [...hitFills, triggeredUseDecisionFill(damageUse, "use")],
        }),
        "rolledDice",
      ),
    ).toMatchObject({
      attackDamageRiders: [
        {
          attackerId: fighterId,
          procedureRef: huntersPreyProcedureRef(session),
          optional: true,
          damage: { dice: 1, dieSize: 8, damageType: "slashing" },
        },
      ],
    });

    const declined = [
      ...hitFills,
      triggeredUseDecisionFill(damageUse, "decline"),
    ];
    const damage = requireHole(
      resolveBattleSubject({ state, subject, fills: declined }),
      "rolledDice",
    );
    const skipped = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [...declined, damageRollFillWithGroups(damage, [[1]])],
      }),
    );
    expect(skipped.state.combatants.get(goblinId)?.hp).toBe(2);
    expect(
      skipped.state.currentTurnResources.attackDamageRidersUsedThisTurn,
    ).toEqual([]);

    const secondTarget = attackInitialTargetHole(skipped.state, subject);
    const secondRoll = attackRollHoleAfterTarget(
      skipped.state,
      secondTarget,
      subject,
      skeletonId,
    );
    const secondHitFills = [
      targetFill(secondTarget, skeletonId),
      attackRollFill(secondRoll, { total: 15, naturalD20: 10 }),
      attackDamageUseDecisionFill(
        secondRoll.holeId,
        requireCharacterUnitProcedureRefForTest(
          session,
          fighterId,
          "ranger_hunters_prey",
        ),
      ),
    ];
    const secondDamage = requireHole(
      resolveBattleSubject({
        state: skipped.state,
        subject,
        fills: secondHitFills,
      }),
      "rolledDice",
    );

    const result = resolveBattleSubject({
      state: skipped.state,
      subject,
      fills: [
        ...secondHitFills,
        damageRollFillWithGroups(secondDamage, [[1], [1]]),
      ],
    });

    const resolved = requireResolved(result);
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(1);
    expect(
      resolved.state.currentTurnResources.attackDamageRidersUsedThisTurn,
    ).toEqual([
      { attackerId: fighterId, procedureRef: huntersPreyProcedureRef(session) },
    ]);
  });

  test("Colossus Slayer isn't offered against a target a drain left at its full maximum", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-hunters-prey-colossus-slayer-drained"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [huntersPreyUnitRef("colossusSlayer")],
          attack: testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10, currentHp: 3 }),
      ],
    });
    const goblin = session.state.combatants.get(goblinId);
    if (goblin === undefined || Number(goblin.maxHp) <= 3) {
      throw new Error("Expected a wounded goblin.");
    }
    // Its normal maximum is higher, but a drain took the rest: it's missing
    // none of its Hit Points.
    const state: BattleState = {
      ...session.state,
      combatants: new Map(session.state.combatants).set(goblinId, {
        ...goblin,
        hitPointMaximumReduction: Hp(Number(goblin.maxHp) - 3),
      }),
    };
    const subject = fighterAttackSubject(state, "Longsword");
    const target = attackInitialTargetHole(state, subject);
    const roll = attackRollHoleAfterTarget(state, target, subject, goblinId);
    const damage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          targetFill(target, goblinId),
          attackRollFill(roll, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );
    expect(damage).not.toHaveProperty("attackDamageRiders");
  });

  test("Hunter's Prey battle admission rejects a missing retained selection", () => {
    const unit = unitLibrary.requireUnit("ranger_hunters_prey");
    const admitted = battleUnitRefWithSupportProfiles({
      unitRef: { unitId: unit.id },
      unit,
    });

    expect(Result.isFailure(admitted)).toBe(true);
    if (Result.isSuccess(admitted)) return;
    expect(admitted.failure.message).toBe(
      "Battle Unit ref ranger_hunters_prey requires a retained Hunter's Prey selection before battle initialization.",
    );
  });

  test("Hunter's Prey battle admission rejects malformed same-family mechanics before selection", () => {
    const malformedUnit = huntersPreyUnsupportedDamageDieUnit();
    const admitted = battleUnitRefWithSupportProfiles({
      unitRef: { unitId: malformedUnit.id },
      unit: malformedUnit,
    });

    expect(Result.isFailure(admitted)).toBe(true);
    if (Result.isSuccess(admitted)) return;
    expect(admitted.failure.message).toBe(
      `Unsupported battle Hunter's Prey Unit hook: ${malformedUnit.id}.`,
    );
  });

  test("Horde Breaker grants a same-weapon attack against a caller-eligible different target once per turn", () => {
    assertHordeBreakerSameWeapon(false);
  });

  test("Horde Breaker grants a same-weapon attack against a caller-eligible different target once per turn with Vex Shortsword", () => {
    assertHordeBreakerSameWeapon(true);
  });

  test("keeps the primary Vex mark when Horde Breaker follows a handled hit Reaction", () => {
    const state = startBattleRight({
      battleId: battleId("battle-horde-breaker-retains-primary-vex"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [
            huntersPreyUnitRef("hordeBreaker"),
            extraAttackUnitRef(),
            admittedWeaponMasteryUnitRef("mastery_vex"),
          ],
          weaponMasteries: vexShortswordMasteries,
          attack: testVexShortswordAttack(),
        }),
        characterSeed({
          combatantId: goblinId,
          initiative: 10,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("shield")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        statBlockCreatureInit({ combatantId: skeletonId, initiative: 9 }),
      ],
    });
    const subject = fighterAttackSubject(state, "Shortsword");
    const target = attackInitialTargetHole(state, subject);
    const roll = attackRollHoleAfterTarget(state, target, subject, goblinId);
    const targetFillFor = (hole: BattleHole) =>
      attackTargetFill(
        hole,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      );
    const awaitingReaction = resolveBattleSubject({
      state,
      subject,
      fills: [
        targetFillFor(target),
        attackRollFill(roll, { total: 15, naturalD20: 10 }),
      ],
    });
    const reaction = requireHole(awaitingReaction, "interruptDecision");
    expect(reaction.trigger).toBe("attackHit");
    if (awaitingReaction.tag !== "needsHoles")
      throw new Error("Expected the primary hit Reaction.");

    const afterReaction = resolveBattleInterrupt({
      state: awaitingReaction.state,
      fill: interruptDecisionFill(reaction, {
        kind: "decline",
        responderId: goblinId,
      }),
    });
    const damage = requireHole(afterReaction, "rolledDice");
    if (afterReaction.tag !== "needsHoles")
      throw new Error("Expected primary damage after Shield was declined.");

    const afterDamage = resolveBattleSubject({
      state: afterReaction.state,
      subject,
      fills: [damageRollFillWithGroups(damage, [[1]])],
    });
    const horde = requireHole(afterDamage, "unitFeatureDecision");
    expect(horde.label).toBe("Use Horde Breaker");
    if (afterDamage.tag !== "needsHoles")
      throw new Error("Expected a retained Horde Breaker decision.");
    expect(afterDamage.state.interruptStack.at(-1)?.kind).toBe(
      "primaryAttackFollowUp",
    );
    const mark = (battle: BattleState) =>
      battle.combatants
        .get(fighterId)
        ?.activeEffects.find(
          (effect) =>
            effect.kind === "vexNextAttackRoll" && effect.targetId === goblinId,
        );
    const initialHp = state.combatants.get(goblinId)?.hp;
    if (initialHp === undefined)
      throw new Error("Expected the primary target.");
    expect(afterDamage.state.combatants.get(goblinId)?.hp).toBe(initialHp - 4);
    const retainedMark = mark(afterDamage.state);
    expect(retainedMark).toBeDefined();

    const declined = requireResolved(
      resolveBattleSubject({
        state: afterDamage.state,
        subject,
        fills: [unitFeatureDecisionFill(horde, "decline")],
      }),
    ).state;
    expect(mark(declined)).toEqual(retainedMark);
    const next = fighterAttackSubject(declined, "Shortsword");
    const nextTarget = attackTargetFill(
      attackInitialTargetHole(declined, next),
      fighterId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(next),
    );
    const nextRoll = requireHole(
      resolveBattleSubject({
        state: declined,
        subject: next,
        fills: [nextTarget],
      }),
      "attackRoll",
    );
    expect(nextRoll.rollMode).toBe("advantage");
    const miss = [
      nextTarget,
      attackRollFill(nextRoll, {
        total: 7,
        naturalD20: 2,
        rollMode: "advantage",
        rolledD20s: { first: 1, second: 2 },
      }),
    ];
    const afterMiss = resolveBattleSubject({
      state: declined,
      subject: next,
      fills: miss,
    });
    const afterMissHorde = requireHole(afterMiss, "unitFeatureDecision");
    expect(afterMissHorde.label).toBe("Use Horde Breaker");
    const finished = requireResolved(
      resolveBattleSubject({
        state: declined,
        subject: next,
        fills: [...miss, unitFeatureDecisionFill(afterMissHorde, "decline")],
      }),
    ).state;
    expect(mark(finished)).toBeUndefined();
    expect(finished.combatants.get(goblinId)?.hp).toBe(initialHp - 4);
  });

  function assertHordeBreakerSameWeapon(withVex: boolean): void {
    const session = startBattleSessionRight({
      battleId: battleId("battle-hunters-prey-horde-breaker"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [
            huntersPreyUnitRef("hordeBreaker"),
            ...(withVex ? [admittedWeaponMasteryUnitRef("mastery_vex")] : []),
          ],
          ...(withVex ? { weaponMasteries: vexShortswordMasteries } : {}),
          attack: withVex ? testVexShortswordAttack() : testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const state = session.state;
    const subject = fighterAttackSubject(
      state,
      withVex ? "Shortsword" : "Longsword",
    );
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryDamage = attackDamageHoleAfterHit(
      state,
      primaryTarget,
      primaryRoll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
      damageRollFillWithGroups(primaryDamage, [[1]]),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    expect(decision).toMatchObject({
      label: "Use Horde Breaker",
      choices: ["use", "decline"],
    });

    const declined = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "decline")],
      }),
    );
    expect(declined.state.combatants.get(goblinId)?.hp).toBe(Hp(6));
    expect(declined.state.combatants.get(skeletonId)?.hp).toBe(Hp(10));
    expect(
      declined.state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toEqual([]);

    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const secondTargetFill = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "hordeBreakerSecondTargetEligible",
        attackerId: fighterId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(target),
        originalTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const hordeRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
        ],
      }),
      "attackRoll",
    );
    expect(hordeRoll.rollMode).toBeUndefined();
    const hordeDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
          attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );
    const result = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        secondTargetFill,
        attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
        damageRollFillWithGroups(hordeDamage, [[1]]),
      ],
    });

    const resolved = requireResolved(result);
    const vexTargets = resolved.state.combatants
      .get(fighterId)
      ?.activeEffects.filter((effect) => effect.kind === "vexNextAttackRoll")
      .map((effect) => effect.targetId);
    expect(vexTargets).toEqual(withVex ? [goblinId, skeletonId] : []);
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(6);
    expect(
      resolved.state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toEqual([
      {
        attackerId: fighterId,
        procedureRef: huntersPreyProcedureRef(session),
      },
    ]);
  }

  test("Horde Breaker carries a zero-hit-point relationship decision into Dark One's Blessing", () => {
    const { unit: blessingUnit, unitRef: blessingUnitRef } =
      selectedDarkOnesBlessingUnit();
    const session = startBattleSessionRight({
      battleId: battleId(
        "battle-hunters-prey-horde-breaker-dark-ones-blessing",
      ),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "warlock", level: classLevel(3) }],
          d20Statistics: testCharacterD20Statistics({ str: 16, cha: 16 }),
          characterUnitRefs: [
            huntersPreyUnitRef("hordeBreaker"),
            blessingUnitRef,
          ],
          unitFeatures: [
            characterBattleFeatureInitForTest(blessingUnit, [
              { className: "warlock", level: classLevel(3) },
            ]),
          ],
          attack: testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Dark Blessing Target",
          initiative: 9,
          currentHp: 1,
        }),
      ],
    });
    const state = session.state;
    const subject = fighterAttackSubject(state, "Longsword");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryDamage = attackDamageHoleAfterHit(
      state,
      primaryTarget,
      primaryRoll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
      damageRollFillWithGroups(primaryDamage, [[1]]),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const secondTargetFill = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "hordeBreakerSecondTargetEligible" as const,
        attackerId: fighterId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(target),
        originalTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const hordeRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
        ],
      }),
      "attackRoll",
    );
    const hordeDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
          attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );
    const fillsThroughDamage = [
      ...primaryFills,
      unitFeatureDecisionFill(decision, "use"),
      secondTargetFill,
      attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
      damageRollFillWithGroups(hordeDamage, [[1]]),
    ];
    const disposition = requireHole(
      resolveBattleSubject({ state, subject, fills: fillsThroughDamage }),
      "attackDamageDisposition",
    );
    const relationship = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...fillsThroughDamage,
          attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
        ],
      }),
      "damageRelationshipDecisions",
    );
    const relationshipQuestion = relationship.questions[0];
    if (relationshipQuestion === undefined) {
      throw new Error("Expected Dark One's Blessing relationship question.");
    }
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...fillsThroughDamage,
          attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
          {
            kind: "damageRelationshipDecisions" as const,
            holeId: relationship.holeId,
            answers: [
              {
                questionId: relationshipQuestion.questionId,
                answer: true,
              },
            ],
          },
        ],
      }),
    );
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(0));
    expect(resolved.state.combatants.get(fighterId)?.tempHp).toBe(Hp(6));
  });

  test("Cleave and Horde Breaker on one hit come after the damage, in the order the attacker gives", () => {
    const state = startBattleRight({
      battleId: battleId("battle-hunters-prey-horde-breaker-and-cleave"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [
            huntersPreyUnitRef("hordeBreaker"),
            ...masteryCleaveUnitRefs(),
          ],
          weaponMasteries: greataxeWeaponMasterySelections(),
          attack: testGreataxeAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const subject = fighterAttackSubject(state, "Greataxe");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const hitFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
    ];
    const orderHole = requireHole(
      resolveBattleSubject({ state, subject, fills: hitFills }),
      "simultaneousEffectOrder",
    );
    expect(orderHole).toMatchObject({
      actorId: fighterId,
      effects: [
        { kind: "attackDamage" },
        { kind: "triggeredUse", label: "Use Cleave" },
        { kind: "triggeredUse", label: "Use Horde Breaker" },
      ],
    });
    // Neither follow-up attack can come before the damage.
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...hitFills,
          simultaneousEffectOrderFill(orderHole, [
            "Use Cleave",
            "The attack's damage",
            "Use Horde Breaker",
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "A simultaneous effect order must put each thing that always follows the attack's damage after it.",
    });

    const orderedHit = [
      ...hitFills,
      simultaneousEffectOrderFill(orderHole, [
        "The attack's damage",
        "Use Horde Breaker",
        "Use Cleave",
      ]),
    ];
    const primaryDamage = requireHole(
      resolveBattleSubject({ state, subject, fills: orderedHit }),
      "rolledDice",
    );
    const ordered = [
      ...orderedHit,
      damageRollFillWithGroups(primaryDamage, [[1]]),
    ];
    const hordeDecision = requireHole(
      resolveBattleSubject({ state, subject, fills: ordered }),
      "unitFeatureDecision",
    );
    expect(hordeDecision).toMatchObject({ label: "Use Horde Breaker" });
    const hordeTarget = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...ordered, unitFeatureDecisionFill(hordeDecision, "use")],
      }),
      "targetChoice",
    );
    const hordeFills = [
      ...ordered,
      unitFeatureDecisionFill(hordeDecision, "use"),
      targetFill(hordeTarget, skeletonId, [
        attackTargetSpatialFact(
          fighterId,
          skeletonId,
          attackExecutionSelectionForSubjectForTest(subject),
        ),
        {
          kind: "hordeBreakerSecondTargetEligible",
          attackerId: fighterId,
          sourceProcedureRef:
            battleProcedureExecutionRefForSpellHoleForTest(hordeTarget),
          originalTargetId: goblinId,
          secondTargetId: skeletonId,
        },
      ]),
    ];
    const hordeRoll = requireHole(
      resolveBattleSubject({ state, subject, fills: hordeFills }),
      "attackRoll",
    );
    const afterHorde = [
      ...hordeFills,
      attackRollFill(hordeRoll, { total: 5, naturalD20: 2 }),
    ];
    // Cleave's turn comes after Horde Breaker's attack.
    const cleaveDecision = requireHole(
      resolveBattleSubject({ state, subject, fills: afterHorde }),
      "unitFeatureDecision",
    );
    expect(cleaveDecision).toMatchObject({ label: "Use Cleave" });
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...afterHorde,
          unitFeatureDecisionFill(cleaveDecision, "decline"),
        ],
      }),
    );
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(10));
    expect(
      resolved.state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toHaveLength(1);
    expect(
      resolved.state.currentTurnResources
        .weaponMasteryCleaveAttackersUsedThisTurn,
    ).toEqual([]);
  });

  test("a Push ordered before the damage is kept when Horde Breaker's attack then hits", () => {
    const state = startBattleRight({
      battleId: battleId("battle-hunters-prey-horde-breaker-after-push"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [
            huntersPreyUnitRef("hordeBreaker"),
            ...tacticalMasterReplacementUnitRefs(),
          ],
          weaponMasteries: longswordWeaponMasterySelections(),
          attack: testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const subject = fighterAttackSubject(state);
    const pushDisposition = {
      kind: "pushed" as const,
      distanceFeet: movementFeet(10),
      destinationId: battleTablePositionId("horde-breaker-push-destination"),
      provokesOpportunityAttacks: false as const,
    };
    const target = attackTargetFill(
      attackInitialTargetHole(state, subject),
      fighterId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(subject),
    );
    const replacement = unitFeatureDecisionFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: [target] }),
        "unitFeatureDecision",
      ),
      "push",
    );
    const roll = attackRollFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: [target, replacement] }),
        "attackRoll",
      ),
      { total: 15, naturalD20: 10 },
    );
    const hit = [target, replacement, roll];
    const order = simultaneousEffectOrderFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: hit }),
        "simultaneousEffectOrder",
      ),
      ["Use Push", "The attack's damage", "Use Horde Breaker"],
    );
    const usePush = triggeredUseDecisionFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: [...hit, order] }),
        "triggeredUseDecision",
      ),
      "use",
    );
    const used = [...hit, order, usePush];
    const pushed = [
      ...used,
      pushedTargetFill(
        requireHole(
          resolveBattleSubject({ state, subject, fills: used }),
          "targetChoice",
        ),
        pushDisposition,
      ),
    ];
    const damaged = [
      ...pushed,
      damageRollFillWithGroups(
        requireHole(
          resolveBattleSubject({ state, subject, fills: pushed }),
          "rolledDice",
        ),
        [[1]],
      ),
    ];
    const useHorde = unitFeatureDecisionFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: damaged }),
        "unitFeatureDecision",
      ),
      "use",
    );
    const hordeTarget = requireHole(
      resolveBattleSubject({ state, subject, fills: [...damaged, useHorde] }),
      "targetChoice",
    );
    const hordeFills = [
      ...damaged,
      useHorde,
      targetFill(hordeTarget, skeletonId, [
        attackTargetSpatialFact(
          fighterId,
          skeletonId,
          attackExecutionSelectionForSubjectForTest(subject),
        ),
        {
          kind: "hordeBreakerSecondTargetEligible",
          attackerId: fighterId,
          sourceProcedureRef:
            battleProcedureExecutionRefForSpellHoleForTest(hordeTarget),
          originalTargetId: goblinId,
          secondTargetId: skeletonId,
        },
      ]),
    ];
    const throughHordeMastery = [
      ...hordeFills,
      unitFeatureDecisionFill(
        requireHole(
          resolveBattleSubject({ state, subject, fills: hordeFills }),
          "unitFeatureDecision",
        ),
        "decline",
      ),
    ];
    const hordeRoll = requireHole(
      resolveBattleSubject({ state, subject, fills: throughHordeMastery }),
      "attackRoll",
    );
    const hordeHit = [
      ...throughHordeMastery,
      attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
    ];
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...hordeHit,
          damageRollFillWithGroups(
            requireHole(
              resolveBattleSubject({ state, subject, fills: hordeHit }),
              "rolledDice",
            ),
            [[1]],
          ),
        ],
      }),
    );
    expect(resolved.shovePushes).toEqual([
      { targetId: goblinId, disposition: pushDisposition },
    ]);
    expect(
      resolved.state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toHaveLength(1);
  });

  test("Horde Breaker's attack can take a miss-to-hit replacement after a miss", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-hunters-prey-horde-breaker-peerless-aim"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [
            huntersPreyUnitRef("hordeBreaker"),
            combatProwessBattleUnitRef(),
          ],
          // Boon of Combat Prowess is an Epic Boon (Level 19+).
          classLevels: [{ className: "ranger", level: 19 }],
          attack: testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const { state } = session;
    const peerlessAim = requireCharacterUnitProcedureRefForTest(
      session,
      fighterId,
      boonOfCombatProwessUnitId,
    );
    const subject = fighterAttackSubject(state, "Longsword");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const missed = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 5, naturalD20: 2 }),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: missed }),
      "unitFeatureDecision",
    );
    const used = [...missed, unitFeatureDecisionFill(decision, "use")];
    const target = requireHole(
      resolveBattleSubject({ state, subject, fills: used }),
      "targetChoice",
    );
    const targeted = [
      ...used,
      targetFill(target, skeletonId, [
        attackTargetSpatialFact(
          fighterId,
          skeletonId,
          attackExecutionSelectionForSubjectForTest(subject),
        ),
        {
          kind: "hordeBreakerSecondTargetEligible",
          attackerId: fighterId,
          sourceProcedureRef:
            battleProcedureExecutionRefForSpellHoleForTest(target),
          originalTargetId: goblinId,
          secondTargetId: skeletonId,
        },
      ]),
    ];
    const hordeRoll = requireHole(
      resolveBattleSubject({ state, subject, fills: targeted }),
      "attackRoll",
    );
    expect(hordeRoll).toMatchObject({
      missToHitReplacements: [{ procedureRef: peerlessAim }],
    });
    const hitRoll = attackRollFill(hordeRoll, { total: 15, naturalD20: 10 });
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...targeted,
          {
            ...hitRoll,
            value: {
              ...hitRoll.value,
              missToHitReplacementProcedureRef: peerlessAim,
            },
          },
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Attack-roll miss-to-hit replacement can only be selected after a miss.",
    });
    const missedRoll = attackRollFill(hordeRoll, { total: 5, naturalD20: 2 });
    const replaced = [
      ...targeted,
      {
        ...missedRoll,
        value: {
          ...missedRoll.value,
          missToHitReplacementProcedureRef: peerlessAim,
        },
      },
    ];
    const damage = requireHole(
      resolveBattleSubject({ state, subject, fills: replaced }),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [...replaced, damageRollFillWithGroups(damage, [[1]])],
      }),
    );
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(6));
    expect(
      resolved.state.combatants
        .get(fighterId)
        ?.attackRollMissToHitReplacementsUsedSinceTurnStart.map(
          (usage) => usage.procedureRef,
        ),
    ).toEqual([peerlessAim]);
  });

  test("Horde Breaker resets on the Ranger's next turn", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-hunters-prey-horde-breaker-next-turn"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
          attack: testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const state = session.state;
    const subject = fighterAttackSubject(state, "Longsword");
    const firstUse = resolveHordeBreakerUse(state, subject);
    expect(
      firstUse.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toEqual([
      { attackerId: fighterId, procedureRef: huntersPreyProcedureRef(session) },
    ]);

    const goblinTurn = requireResolved(
      endTurn({ state: firstUse, actorId: fighterId }),
    ).state;
    const skeletonTurn = requireResolved(
      endTurn({ state: goblinTurn, actorId: goblinId }),
    ).state;
    const nextRangerTurn = requireResolved(
      endTurn({ state: skeletonTurn, actorId: skeletonId }),
    ).state;

    expect(
      nextRangerTurn.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toEqual([]);
    const secondUse = resolveHordeBreakerUse(nextRangerTurn, subject);
    expect(
      secondUse.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toEqual([
      {
        attackerId: fighterId,
        procedureRef: huntersPreyProcedureRef(session),
      },
    ]);
  });

  test("Horde Breaker carries an attack-hit reaction window through its follow-up", () => {
    const state = startBattleRight({
      battleId: battleId("battle-hunters-prey-horde-breaker-reaction-windows"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
          attack: testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        characterSeed({
          combatantId: skeletonId,
          displayName: "Horde Breaker Reaction Target",
          initiative: 9,
          classLevels: [{ className: "rogue", level: 5 }],
          attack: null,
          unitFeatures: [
            characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
              { className: "rogue", level: classLevel(5) },
            ]),
          ],
          characterUnitRefs: [reactionModifierUnitRef("rogue_uncanny_dodge")],
        }),
      ],
    });
    const subject = fighterAttackSubject(state, "Longsword");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryDamage = attackDamageHoleAfterHit(
      state,
      primaryTarget,
      primaryRoll,
      { total: 15, naturalD20: 10 },
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
      damageRollFillWithGroups(primaryDamage, [[1]]),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const secondTargetFill = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "hordeBreakerSecondTargetEligible",
        attackerId: fighterId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(target),
        originalTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const hordeRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
        ],
      }),
      "attackRoll",
    );
    const awaitingAttackHit = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        secondTargetFill,
        attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
      ],
    });
    expect(awaitingAttackHit).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "interruptDecision",
        decisionHole: { kind: "interruptDecision", trigger: "attackHit" },
      },
    });
    if (awaitingAttackHit.tag !== "needsHoles") {
      throw new Error(
        `Expected Horde Breaker attack-hit reaction, got ${awaitingAttackHit.tag}.`,
      );
    }
    const attackHitInterrupt = requireHole(
      awaitingAttackHit,
      "interruptDecision",
    );
    const afterAttackHit = resolveBattleInterrupt({
      state: awaitingAttackHit.state,
      fill: interruptDecisionFill(attackHitInterrupt, {
        kind: "decline",
        responderId: skeletonId,
      }),
    });
    if (afterAttackHit.tag !== "needsHoles") {
      throw new Error(
        `Expected Horde Breaker damage hole after attack-hit reaction, got ${afterAttackHit.tag}.`,
      );
    }
    const hordeDamage = requireHole(afterAttackHit, "rolledDice");
    expect(afterAttackHit.state.interruptStack.at(-1)).toMatchObject({
      kind: "followUpAttack",
      continuation: { kind: "huntersPreyHordeBreaker" },
      handledInterruptTrigger: "attackHit",
    });
    expect(
      resolveBattleSubject({
        state: afterAttackHit.state,
        subject: {
          tag: "runtimeCommand",
          actorId: fighterId,
          command: "endTurn",
        },
        fills: [],
      }),
    ).toMatchObject({
      tag: "invalid",
      reason: "staleSubject",
    });
    const refused = resolveBattleSubject({
      state: afterAttackHit.state,
      subject,
      fills: [damageRollFillWithGroups(hordeDamage, [[1], [1]])],
    });
    expect(refused).toMatchObject({ tag: "invalid" });
    // A refusal carries only a snapshot, which leaves out the interrupt
    // stack: the battle it reports is the one before the answer.
    expect(refused.snapshot).toEqual(afterAttackHit.snapshot);
    const resolved = requireResolved(
      resolveBattleSubject({
        state: afterAttackHit.state,
        subject,
        fills: [damageRollFillWithGroups(hordeDamage, [[1]])],
      }),
    );
    expect(resolved.state.interruptStack).toEqual([]);
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(8));
    expect(
      resolved.state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toEqual([expect.objectContaining({ attackerId: fighterId })]);
  });

  test("Horde Breaker after Shield turns the hit into a miss offers its target a Reaction", () => {
    let session = startBattleSessionRight({
      battleId: battleId("battle-hunters-prey-horde-breaker-after-shield"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
          attack: testLongswordAttack(),
        }),
        characterSeed({
          combatantId: goblinId,
          displayName: "Shield Wizard",
          initiative: 10,
          attack: null,
          spellcasting: wizardSpellcasting({
            cantrips: [],
            preparedSpells: [spellRecord("shield")],
            spellSlots: [{ spellLevel: 1, count: 1 }],
          }),
        }),
        characterSeed({
          combatantId: skeletonId,
          displayName: "Horde Breaker Reaction Target",
          initiative: 9,
          classLevels: [{ className: "rogue", level: 5 }],
          attack: null,
          unitFeatures: [
            characterBattleFeatureInitForTest(uncannyDodgeUnit(), [
              { className: "rogue", level: classLevel(5) },
            ]),
          ],
          characterUnitRefs: [reactionModifierUnitRef("rogue_uncanny_dodge")],
        }),
      ],
    });
    let transaction: Parameters<
      typeof settleBattleRuntimeTransaction
    >[0]["transaction"] = null;
    const settle = (
      operation: Parameters<
        typeof settleBattleRuntimeTransaction
      >[0]["operation"],
    ) => {
      const result = settleBattleRuntimeTransaction({
        session,
        transaction,
        operation,
      });
      if (result.tag === "needsHoles") {
        session = result.resolution.session;
        transaction = result.transaction;
      } else if (result.tag === "settled") {
        session = result.session;
        transaction = null;
      } else {
        throw new Error(
          `Unexpected transaction result: ${
            "message" in result.resolution
              ? result.resolution.message
              : result.tag
          }`,
        );
      }
      return result;
    };
    const frontierOf = (result: ReturnType<typeof settle>) => {
      if (result.tag !== "needsHoles") {
        throw new Error(`Expected a pending transaction, got ${result.tag}.`);
      }
      return result.resolution.envelope.frontier;
    };
    const holeOf = <Kind extends BattleHole["kind"]>(
      result: ReturnType<typeof settle>,
      kind: Kind,
    ) => {
      const frontier = frontierOf(result);
      if (frontier.kind !== "holes") {
        throw new Error(`Expected holes, got ${frontier.kind}.`);
      }
      return findHole(frontier.holes, kind);
    };
    const subject = fighterAttackSubject(session.state, "Longsword");
    const selection = attackExecutionSelectionForSubjectForTest(subject);
    const answer = (...fills: readonly BattleFill[]) =>
      settle({ kind: "ordinarySubject", subject, fills });
    const roll = holeOf(
      answer(
        attackTargetFill(
          attackInitialTargetHole(session.state, subject),
          fighterId,
          goblinId,
          selection,
        ),
      ),
      "attackRoll",
    );
    // The Wizard's Armor Class is 10, and 15 with Shield.
    expect(
      frontierOf(answer(attackRollFill(roll, { total: 12, naturalD20: 10 }))),
    ).toMatchObject({ kind: "interruptDecision", trigger: "attackHit" });
    const pending = battleFrontierInterruptDecisionForState(session.state);
    const shield = pending?.choices.find(
      (choice) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "castTriggeredReactionSpell",
    );
    if (
      pending == null ||
      shield?.kind !== "nestedProcedure" ||
      shield.subject.command !== "castTriggeredReactionSpell"
    ) {
      throw new Error("Expected the Shield reaction choice.");
    }
    const hordeDecision = holeOf(
      settle({
        kind: "interruptDecision",
        fill: interruptDecisionFill(pending.decisionHole, {
          kind: "resolve",
          responderId: goblinId,
          choice: {
            kind: "castTriggeredReactionSpell",
            procedureRef: shield.subject.procedureRef,
            fills: [],
          },
        }),
      }),
      "unitFeatureDecision",
    );
    expect(hordeDecision).toMatchObject({ label: "Use Horde Breaker" });
    const target = holeOf(
      answer(unitFeatureDecisionFill(hordeDecision, "use")),
      "targetChoice",
    );
    const hordeRoll = holeOf(
      answer(
        targetFill(target, skeletonId, [
          attackTargetSpatialFact(fighterId, skeletonId, selection),
          {
            kind: "hordeBreakerSecondTargetEligible",
            attackerId: fighterId,
            sourceProcedureRef:
              battleProcedureExecutionRefForSpellHoleForTest(target),
            originalTargetId: goblinId,
            secondTargetId: skeletonId,
          },
        ]),
      ),
      "attackRoll",
    );
    const window = frontierOf(
      answer(attackRollFill(hordeRoll, { total: 15, naturalD20: 10 })),
    );
    expect(window).toMatchObject({
      kind: "interruptDecision",
      trigger: "attackHit",
    });
    if (window.kind !== "interruptDecision") {
      throw new Error("Expected the Reaction to Horde Breaker's hit.");
    }
    const hordeDamage = holeOf(
      settle({
        kind: "interruptDecision",
        fill: interruptDecisionFill(window.decisionHole, {
          kind: "decline",
          responderId: skeletonId,
        }),
      }),
      "rolledDice",
    );
    expect(answer(damageRollFillWithGroups(hordeDamage, [[1]])).tag).toBe(
      "settled",
    );
    expect(session.state.combatants.get(skeletonId)?.hp).toBe(Hp(8));
    expect(session.state.interruptStack).toEqual([]);
  });

  test("Horde Breaker resolves a zero-damage extra attack without inventing Ready triggers", () => {
    const baseState = startBattleRight({
      battleId: battleId("battle-hunters-prey-primary-damage-resume"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
          attack: {
            ...testLongswordAttack(),
            abilityModifier: battleAbilityModifier(-1),
            attackBonus: attackBonus(1),
            damageAbilityModifier: battleAbilityModifier(-1),
          },
        }),
        statBlockCreatureInit({ combatantId: goblinId, initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const state = baseState;
    const subject = fighterAttackSubject(state, "Longsword");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryDamage = attackDamageHoleAfterHit(
      state,
      primaryTarget,
      primaryRoll,
      { total: 15, naturalD20: 14 },
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 15, naturalD20: 14 }),
      damageRollFillWithGroups(primaryDamage, [[4]]),
    ];
    const awaitingHordeBreaker = resolveBattleSubject({
      state,
      subject,
      fills: primaryFills,
    });
    expect(awaitingHordeBreaker).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [{ kind: "unitFeatureDecision", label: "Use Horde Breaker" }],
      },
    });
    if (awaitingHordeBreaker.tag !== "needsHoles") {
      throw new Error("Expected the Horde Breaker decision.");
    }
    const declined = awaitingHordeBreaker;
    expect(declined.state.combatants.get(goblinId)?.hp).toBe(Hp(7));
    expect(declined.state.combatants.get(skeletonId)?.hp).toBe(Hp(10));
    expect(
      declined.state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toEqual([]);

    const decision = requireHole(declined, "unitFeatureDecision");
    const attack = attackActionOptionForSubject(declined.state, subject);
    if (attack === undefined) {
      throw new Error("Expected Horde Breaker weapon attack option.");
    }
    const decisionFill = unitFeatureDecisionFill(decision, "use");
    const target = requireHole(
      resolveHuntersPreyHordeBreakerContinuation({
        battleObserverSenses: undefined,
        state: declined.state,
        subject,
        firstTargetId: goblinId,
        attack,
        fills: [decisionFill],
        handledInterruptTrigger: undefined,
      }),
      "targetChoice",
    );
    const secondTargetFill = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "hordeBreakerSecondTargetEligible",
        attackerId: fighterId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(target),
        originalTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const followupFills = [decisionFill, secondTargetFill];
    const hordeRoll = requireHole(
      resolveHuntersPreyHordeBreakerContinuation({
        battleObserverSenses: undefined,
        state: declined.state,
        subject,
        firstTargetId: goblinId,
        attack,
        fills: followupFills,
        handledInterruptTrigger: undefined,
      }),
      "attackRoll",
    );
    const fillsThroughRoll = [
      ...followupFills,
      attackRollFill(hordeRoll, { total: 15, naturalD20: 14 }),
    ];
    const hordeDamage = requireHole(
      resolveHuntersPreyHordeBreakerContinuation({
        battleObserverSenses: undefined,
        state: declined.state,
        subject,
        firstTargetId: goblinId,
        attack,
        fills: fillsThroughRoll,
        handledInterruptTrigger: undefined,
      }),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveHuntersPreyHordeBreakerContinuation({
        battleObserverSenses: undefined,
        state: declined.state,
        subject,
        firstTargetId: goblinId,
        attack,
        fills: [
          ...fillsThroughRoll,
          damageRollFillWithGroups(hordeDamage, [[1]]),
        ],
        handledInterruptTrigger: undefined,
      }),
    );
    expect(resolved.state.combatants.get(goblinId)?.hp).toBe(Hp(7));
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(10));
    expect(
      resolved.state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toEqual([expect.objectContaining({ attackerId: fighterId })]);
  });

  test("Horde Breaker can be used after the original weapon attack misses", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-hunters-prey-horde-breaker-after-miss"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
          attack: testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const state = session.state;
    const subject = fighterAttackSubject(state, "Longsword");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 5, naturalD20: 2 }),
    ];
    const asked = resolveBattleSubject({ state, subject, fills: primaryFills });
    if (asked.tag !== "needsHoles") {
      throw new Error(`Expected the Horde Breaker decision, got ${asked.tag}.`);
    }
    expect(asked).not.toHaveProperty("checkpointBoundary");
    expect(asked.state.interruptStack).toEqual([]);
    const decision = requireHole(asked, "unitFeatureDecision");
    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const secondTargetFill = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "hordeBreakerSecondTargetEligible",
        attackerId: fighterId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(target),
        originalTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const hordeRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
        ],
      }),
      "attackRoll",
    );
    const hordeDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
          attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );
    for (const invalidDamage of [
      {
        groups: [[1], [1]],
        message: "filled damage groups do not match current attack damage",
      },
      {
        groups: [[1]],
        message:
          "Attack damage ability modifier choice is not eligible for this attack.",
      },
    ]) {
      const rejected = resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
          attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
          {
            ...damageRollFillWithGroups(hordeDamage, invalidDamage.groups),
            attackDamageAbilityModifierChoice: {
              procedureRef: subject.procedureRef,
              selection: "apply",
            },
          },
        ],
      });
      expect(rejected).toMatchObject({
        tag: "invalid",
        message: invalidDamage.message,
      });
    }

    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
          attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
          damageRollFillWithGroups(hordeDamage, [[1]]),
        ],
      }),
    );

    expect(resolved.state.combatants.get(goblinId)?.hp).toBe(10);
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(6);
    expect(
      resolved.state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toEqual([
      { attackerId: fighterId, procedureRef: huntersPreyProcedureRef(session) },
    ]);
  });

  test("Remarkable Athlete offers its move after a Horde Breaker Critical Hit", () => {
    const remarkableAthlete = unitLibrary.requireUnit(
      fighterRemarkableAthleteUnitId,
    );
    const session = startBattleSessionRight({
      battleId: battleId("battle-hunters-prey-horde-breaker-critical-movement"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "fighter", level: 3 }],
          characterUnitRefs: [
            huntersPreyUnitRef("hordeBreaker"),
            supportedBattleUnitRef(remarkableAthlete),
          ],
          unitFeatures: [
            characterBattleFeatureInitForTest(remarkableAthlete, [
              { className: "fighter", level: classLevel(3) },
            ]),
          ],
          attack: testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const state = session.state;
    const subject = fighterAttackSubject(state, "Longsword");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 5, naturalD20: 2 }),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const throughSecondTarget = [
      ...primaryFills,
      unitFeatureDecisionFill(decision, "use"),
      targetFill(target, skeletonId, [
        attackTargetSpatialFact(
          fighterId,
          skeletonId,
          attackExecutionSelectionForSubjectForTest(subject),
        ),
        {
          kind: "hordeBreakerSecondTargetEligible",
          attackerId: fighterId,
          sourceProcedureRef:
            battleProcedureExecutionRefForSpellHoleForTest(target),
          originalTargetId: goblinId,
          secondTargetId: skeletonId,
        },
      ]),
    ];
    const hordeRoll = requireHole(
      resolveBattleSubject({ state, subject, fills: throughSecondTarget }),
      "attackRoll",
    );
    const criticalHordeRoll = attackRollFill(hordeRoll, {
      total: 25,
      naturalD20: 20,
    });
    const criticalHit = [...throughSecondTarget, criticalHordeRoll];
    const order = simultaneousEffectOrderFill(
      requireHole(
        resolveBattleSubject({ state, subject, fills: criticalHit }),
        "simultaneousEffectOrder",
      ),
      ["Remarkable Athlete", "The attack's damage"],
    );
    const movementDecision = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...criticalHit, order],
      }),
      "triggeredUseDecision",
    );
    expect(movementDecision).toMatchObject({
      label: "Remarkable Athlete",
      point: { attackRollHoleId: hordeRoll.holeId, outcome: "attackHit" },
    });
    const throughMovementDecision = [
      ...criticalHit,
      order,
      triggeredUseDecisionFill(movementDecision, "use"),
    ];
    const movement = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: throughMovementDecision,
      }),
      "movement",
    );
    const hordeDamage = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...throughMovementDecision,
          movementFill(movement, {
            distanceFeet: 10,
            provokedOpportunityAttacks: [],
          }),
        ],
      }),
      "rolledDice",
    );
    expect(hordeDamage.holeId).not.toBe(primaryRoll.holeId);

    const nonCritical = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...throughSecondTarget,
          attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );
    expect(nonCritical.holeId).toBe(hordeDamage.holeId);
  });

  test("Horde Breaker applies Frenzy after a Reckless miss while raging", () => {
    const frenzyUnit = unitLibrary.requireUnit("barbarian_frenzy");
    const session = startBattleSessionRight({
      battleId: battleId("battle-hunters-prey-horde-breaker-frenzy"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [
            { className: "barbarian", level: 3 },
            { className: "ranger", level: 3 },
          ],
          resources: [rageResource()],
          characterUnitRefs: [
            huntersPreyUnitRef("hordeBreaker"),
            supportedBattleUnitRef(frenzyUnit),
          ],
          unitFeatures: [
            characterBattleFeatureInitForTest(frenzyUnit, [
              { className: "barbarian", level: classLevel(3) },
            ]),
            recklessAttackFeature(),
          ],
          attack: testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const rageSubject = {
      tag: "unitFeature" as const,
      actorId: fighterId,
      procedureRef: requireCharacterUnitProcedureRefForTest(
        session,
        fighterId,
        "barbarian_rage",
      ),
    };
    const raging = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: rageSubject,
        fills: [],
      }),
    ).state;
    const subject = fighterAttackSubject(raging, "Longsword");
    const primaryTarget = attackInitialTargetHole(raging, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      raging,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, {
        total: 5,
        naturalD20: 2,
        rollMode: "advantage",
        activatedOngoingFeatureProcedureRef:
          requireCharacterUnitProcedureRefForTest(
            session,
            fighterId,
            "barbarian_reckless_attack",
          ),
      }),
    ] as const;
    const decision = requireHole(
      resolveBattleSubject({ state: raging, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state: raging,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const secondTargetFill = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "hordeBreakerSecondTargetEligible",
        attackerId: fighterId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(target),
        originalTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const hordeRoll = requireHole(
      resolveBattleSubject({
        state: raging,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
        ],
      }),
      "attackRoll",
    );
    const hordeDamage = requireHole(
      resolveBattleSubject({
        state: raging,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
          attackRollFill(hordeRoll, {
            total: 15,
            naturalD20: 10,
            rollMode: "advantage",
          }),
        ],
      }),
      "rolledDice",
    );
    expect(hordeDamage).toMatchObject({
      attackDamageRiders: [
        expect.objectContaining({
          optional: false,
          damage: { dice: 2, dieSize: 6, damageType: "slashing" },
        }),
      ],
    });
  });

  test("Horde Breaker requests the source damage penalty on a Ray of Enfeeblement follow-up", () => {
    const rayOfEnfeeblement = spellRecord("ray_of_enfeeblement");
    const session = startBattleSessionRight({
      battleId: battleId(
        "battle-hunters-prey-horde-breaker-ray-of-enfeeblement",
      ),
      combatants: [
        characterSeed({
          combatantId: wizardId,
          displayName: "Ray of Enfeeblement caster",
          initiative: 30,
          classLevels: [{ className: "wizard", level: classLevel(3) }],
          attack: null,
          spellcasting: wizardSpellcasting({
            preparedSpells: [rayOfEnfeeblement],
            spellSlots: [{ spellLevel: 2, count: 1 }],
          }),
        }),
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "ranger", level: classLevel(3) }],
          characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
          attack: testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Horde Breaker second target",
          initiative: 9,
        }),
      ],
    });
    const ray = spellAct({ session, spellId: "ray_of_enfeeblement" });
    const rayTarget = findHole(ray.initialHoles, "spellTargetList");
    const rayTargetFill = spellTargetListFill(
      rayTarget,
      wizardId,
      "ray_of_enfeeblement",
      [fighterId],
    );
    const raySave = requireHole(
      resolveBattleSubject({
        state: session.state,
        subject: ray.subject,
        fills: [rayTargetFill],
      }),
      "savingThrowOutcome",
    );
    const enfeebled = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: ray.subject,
        fills: [
          rayTargetFill,
          savingThrowOutcomeFill(raySave, [
            {
              targetId: fighterId,
              succeeded: false,
              withoutRoll: true as const,
            },
          ]),
        ],
      }),
    ).state;
    const fighterTurn = requireResolved(
      endTurn({ state: enfeebled, actorId: wizardId }),
    ).state;

    const subject = fighterAttackSubject(fighterTurn, "Longsword");
    const primaryTarget = attackInitialTargetHole(fighterTurn, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      fighterTurn,
      primaryTarget,
      subject,
      goblinId,
    );
    const targetChoice = attackTargetFill(
      primaryTarget,
      fighterId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(subject),
    );
    const attackRoll = attackRollFill(primaryRoll, {
      total: 19,
      naturalD20: 14,
      rollMode: "disadvantage",
    });
    const primaryDamage = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [targetChoice, attackRoll],
      }),
      "rolledDice",
    );
    const primaryDamageFill = damageRollFillWithGroups(primaryDamage, [[1]]);
    const primaryPenalty = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [targetChoice, attackRoll, primaryDamageFill],
      }),
      "rolledDice",
    );
    expect(primaryPenalty).toMatchObject({
      sourceDamageRollPenalty: {
        affectedCombatantId: fighterId,
        damageRollHoleId: primaryDamage.holeId,
      },
    });
    const primaryFills = [
      targetChoice,
      attackRoll,
      primaryDamageFill,
      damageRollFillWithGroups(primaryPenalty, [[2]]),
    ];
    const decision = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: primaryFills,
      }),
      "unitFeatureDecision",
    );
    const secondTarget = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const secondTargetFill = targetFill(secondTarget, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "hordeBreakerSecondTargetEligible",
        attackerId: fighterId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(secondTarget),
        originalTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const hordeRoll = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
        ],
      }),
      "attackRoll",
    );
    const hordeRollFill = attackRollFill(hordeRoll, {
      total: 15,
      naturalD20: 10,
      rollMode: "disadvantage",
    });
    const hordeDamage = requireHole(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
          hordeRollFill,
        ],
      }),
      "rolledDice",
    );
    const hordeDamageFill = damageRollFillWithGroups(hordeDamage, [[1]]);
    const sourcePenaltyRequest = resolveBattleSubject({
      state: fighterTurn,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        secondTargetFill,
        hordeRollFill,
        hordeDamageFill,
      ],
    });
    const sourcePenalty = requireHole(sourcePenaltyRequest, "rolledDice");
    expect(sourcePenalty).toMatchObject({
      sourceDamageRollPenalty: {
        affectedCombatantId: fighterId,
        damageRollHoleId: hordeDamage.holeId,
      },
    });

    const resolved = requireResolved(
      resolveBattleSubject({
        state: fighterTurn,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
          hordeRollFill,
          hordeDamageFill,
          damageRollFillWithGroups(sourcePenalty, [[2]]),
        ],
      }),
    );
    expect(resolved.state.combatants.get(goblinId)?.hp).toBe(Hp(8));
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(Hp(8));
  });

  test("Horde Breaker isn't offered after a thrown attack, whose weapon has left the hand", () => {
    const state = startBattleSessionRight({
      battleId: battleId("battle-hunters-prey-horde-breaker-thrown-dagger"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
          attack: testDaggerAttack(),
          selectedLoadout: {
            weapon: {
              itemId: testDaggerAttack().weaponObjectId,
              unitId: unitLibrary.requireUnit("weapon_dagger").id,
              grip: "one_handed",
            },
          },
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    }).state;
    const melee = fighterAttackSubject(state, "Dagger");
    const afterMiss = (
      subject: typeof melee & { readonly weaponDelivery?: "thrown" },
    ) => {
      const target = targetFill(
        requireHole(
          resolveBattleSubject({ state, subject, fills: [] }),
          "targetChoice",
        ),
        goblinId,
      );
      const roll = requireHole(
        resolveBattleSubject({ state, subject, fills: [target] }),
        "attackRoll",
      );
      return resolveBattleSubject({
        state,
        subject,
        fills: [target, attackRollFill(roll, { total: 7, naturalD20: 2 })],
      });
    };

    requireHole(afterMiss(melee), "unitFeatureDecision");
    expect(
      requireResolved(afterMiss({ ...melee, weaponDelivery: "thrown" })).state
        .objectCustody.size,
    ).toBe(1);
  });

  test("Hunter's Prey options act only for attacks their trigger's filter matches", () => {
    const dexterityWeaponOnly = (on: "attackHit" | "attackMade") =>
      ({
        on,
        filter: {
          anyOf: [
            {
              attackSource: "weapon",
              target: "creature",
              attackAbility: "dex",
              turn: "attackersTurn",
            },
          ],
        },
      }) as const;
    const withTrigger = (
      optionId: "colossusSlayer" | "hordeBreaker",
      trigger: ReturnType<typeof dexterityWeaponOnly>,
    ) => {
      const ref = huntersPreyUnitRef(optionId);
      return {
        ...ref,
        supportProfiles: ref.supportProfiles.map((profile) =>
          typeof profile === "object" && profile.kind === "huntersPrey"
            ? { ...profile, huntersPrey: { ...profile.huntersPrey, trigger } }
            : profile,
        ),
      };
    };
    const stateWith = (unitRef: ReturnType<typeof withTrigger>) =>
      startBattleSessionRight({
        battleId: battleId("battle-hunters-prey-trigger-filter"),
        combatants: [
          characterSeed({
            initiative: 20,
            characterUnitRefs: [unitRef],
            attack: testLongswordAttack(),
          }),
          statBlockCreatureInit({ initiative: 10, currentHp: 6 }),
          statBlockCreatureInit({
            combatantId: skeletonId,
            statBlockName: "Second Target",
            initiative: 9,
          }),
        ],
      }).state;

    // The Strength longsword attack isn't Dexterity-based.
    const colossusState = stateWith(
      withTrigger("colossusSlayer", dexterityWeaponOnly("attackHit")),
    );
    const colossusSubject = fighterAttackSubject(colossusState, "Longsword");
    const colossusTarget = attackInitialTargetHole(
      colossusState,
      colossusSubject,
    );
    const damage = attackDamageHoleAfterHit(
      colossusState,
      colossusTarget,
      attackRollHoleAfterTarget(
        colossusState,
        colossusTarget,
        colossusSubject,
        goblinId,
      ),
      { total: 15, naturalD20: 10 },
      colossusSubject,
      goblinId,
    );
    expect(damage).not.toHaveProperty("attackDamageRiders");

    const hordeState = stateWith(
      withTrigger("hordeBreaker", dexterityWeaponOnly("attackMade")),
    );
    const hordeSubject = fighterAttackSubject(hordeState, "Longsword");
    const hordeTarget = attackInitialTargetHole(hordeState, hordeSubject);
    const hordeRoll = attackRollHoleAfterTarget(
      hordeState,
      hordeTarget,
      hordeSubject,
      goblinId,
    );
    requireResolved(
      resolveBattleSubject({
        state: hordeState,
        subject: hordeSubject,
        fills: [
          targetFill(hordeTarget, goblinId),
          attackRollFill(hordeRoll, { total: 7, naturalD20: 2 }),
        ],
      }),
    );
  });

  // SRD 5.2.1 classes.md, Horde Breaker: "Once on each of your turns when you
  // make an attack with a weapon, you can make another attack with the same
  // weapon against a different creature". The Light property's rule on the
  // ability modifier belongs to its own extra attack, not to this one.
  test("Horde Breaker after a Light Property Bonus Action Attack adds the ability modifier to its damage", () => {
    const state = startBattleRight({
      battleId: battleId(
        "battle-hunters-prey-horde-breaker-after-light-attack",
      ),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
          attack: testShortswordAttack(),
          offHandAttack: testDaggerAttack(),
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
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const attackSubject = fighterAttackSubject(state, "Shortsword");
    const attackTarget = attackInitialTargetHole(state, attackSubject);
    const attackRoll = attackRollHoleAfterTarget(
      state,
      attackTarget,
      attackSubject,
      goblinId,
    );
    const attackFills = [
      attackTargetFill(
        attackTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(attackSubject),
      ),
      attackRollFill(attackRoll, { total: 5, naturalD20: 2 }),
    ];
    const afterAttackAction = requireResolved(
      resolveBattleSubject({
        state,
        subject: attackSubject,
        fills: [
          ...attackFills,
          unitFeatureDecisionFill(
            requireHole(
              resolveBattleSubject({
                state,
                subject: attackSubject,
                fills: attackFills,
              }),
              "unitFeatureDecision",
            ),
            "decline",
          ),
        ],
      }),
    ).state;
    const subject = characterBonusAttackSubjectForTest(
      afterAttackAction,
      fighterId,
      "offHandAttack",
    );
    const selection = {
      procedureRef: subject.procedureRef,
      attackAbility: subject.attackAbility,
      attackDamageType: subject.attackDamageType,
    } as const;
    const target = requireHole(
      resolveBattleSubject({ state: afterAttackAction, subject, fills: [] }),
      "targetChoice",
    );
    const primaryTargetFill = attackTargetFill(
      target,
      fighterId,
      goblinId,
      selection,
    );
    const roll = requireHole(
      resolveBattleSubject({
        state: afterAttackAction,
        subject,
        fills: [primaryTargetFill],
      }),
      "attackRoll",
    );
    const primaryFills = [
      primaryTargetFill,
      attackRollFill(roll, { total: 5, naturalD20: 2 }),
    ];
    const decision = requireHole(
      resolveBattleSubject({
        state: afterAttackAction,
        subject,
        fills: primaryFills,
      }),
      "unitFeatureDecision",
    );
    const used = [...primaryFills, unitFeatureDecisionFill(decision, "use")];
    const hordeTarget = requireHole(
      resolveBattleSubject({ state: afterAttackAction, subject, fills: used }),
      "targetChoice",
    );
    const secondTargetFill = targetFill(hordeTarget, skeletonId, [
      attackTargetSpatialFact(fighterId, skeletonId, selection),
      {
        kind: "hordeBreakerSecondTargetEligible",
        attackerId: fighterId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(hordeTarget),
        originalTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const hordeRoll = requireHole(
      resolveBattleSubject({
        state: afterAttackAction,
        subject,
        fills: [...used, secondTargetFill],
      }),
      "attackRoll",
    );
    const hordeHit = [
      ...used,
      secondTargetFill,
      attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
    ];
    const hordeDamage = requireHole(
      resolveBattleSubject({
        state: afterAttackAction,
        subject,
        fills: hordeHit,
      }),
      "rolledDice",
    );
    const resolved = requireResolved(
      resolveBattleSubject({
        state: afterAttackAction,
        subject,
        fills: [...hordeHit, damageRollFillWithGroups(hordeDamage, [[1]])],
      }),
    );

    // The die's 1 plus the dagger's +3 Strength modifier.
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(6);
  });

  test("Horde Breaker can be declined after the original weapon attack misses", () => {
    const { state, subject, primaryFills, decision } =
      hordeBreakerAfterPrimaryMissFixture({
        battleId: battleId(
          "battle-hunters-prey-horde-breaker-declined-after-miss",
        ),
        secondTargetHp: Hp(10),
      });

    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "decline")],
      }),
    );

    expect(resolved.state.combatants.get(goblinId)?.hp).toBe(10);
    expect(
      resolved.state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toEqual([]);
  });

  test("a missed Horde Breaker follow-up consumes its once-per-turn use without requesting damage", () => {
    const {
      session,
      state,
      subject,
      primaryFills,
      decision,
      secondTargetFill,
      hordeRoll,
    } = hordeBreakerFollowupAttackFixture({
      battleId: battleId("battle-hunters-prey-horde-breaker-followup-miss"),
      secondTargetHp: Hp(10),
    });

    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
          attackRollFill(hordeRoll, { total: 7, naturalD20: 2 }),
        ],
      }),
    );

    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(10);
    expect(
      resolved.state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn,
    ).toEqual([
      { attackerId: fighterId, procedureRef: huntersPreyProcedureRef(session) },
    ]);
  });

  test("Horde Breaker offers an admitted natural-1 reroll before resolving its follow-up attack", () => {
    const {
      state,
      subject,
      primaryFills,
      decision,
      secondTargetFill,
      hordeRoll,
    } = hordeBreakerFollowupAttackFixture({
      battleId: battleId(
        "battle-hunters-prey-horde-breaker-natural-one-reroll",
      ),
      secondTargetHp: Hp(10),
    });

    const rerollRequested = resolveBattleSubject({
      state,
      subject,
      fills: [
        ...primaryFills,
        unitFeatureDecisionFill(decision, "use"),
        secondTargetFill,
        attackRollFill(hordeRoll, { total: 6, naturalD20: 1 }),
      ],
    });

    expect(rerollRequested).toMatchObject({
      tag: "needsHoles",
      frontier: {
        kind: "holes",
        holes: [
          expect.objectContaining({
            kind: "attackRoll",
            d20TestNaturalOneRerolls: [
              {
                effectKind: "d20_test_natural_one_reroll",
                label: "D20 Test natural-1 reroll",
              },
            ],
          }),
        ],
      },
    });
  });

  test("Horde Breaker requests the melee zero-hit-point disposition independently for its follow-up target", () => {
    const {
      state,
      subject,
      primaryFills,
      decision,
      secondTargetFill,
      hordeRoll,
    } = hordeBreakerFollowupAttackFixture({
      battleId: battleId(
        "battle-hunters-prey-horde-breaker-zero-hp-disposition",
      ),
      secondTargetHp: Hp(1),
    });
    const fillsThroughRoll = [
      ...primaryFills,
      unitFeatureDecisionFill(decision, "use"),
      secondTargetFill,
      attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
    ];
    const damage = requireHole(
      resolveBattleSubject({ state, subject, fills: fillsThroughRoll }),
      "rolledDice",
    );
    const fillsThroughDamage = [
      ...fillsThroughRoll,
      damageRollFillWithGroups(damage, [[1]]),
    ];
    const disposition = requireHole(
      resolveBattleSubject({ state, subject, fills: fillsThroughDamage }),
      "attackDamageDisposition",
    );

    expect(disposition).toMatchObject({
      label: "Attack damage disposition",
      targetId: skeletonId,
      choices: [{ kind: "ordinaryDamage" }, { kind: "knockOut" }],
    });

    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...fillsThroughDamage,
          attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
        ],
      }),
    );
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(0);
  });

  test("Horde Breaker target choices include a different non-enemy creature", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-hunters-prey-horde-breaker-friendly-target"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
          attack: testLongswordAttack(),
        }),
        characterSeed({
          combatantId: wizardId,
          displayName: "Nearby Friend",
          initiative: 15,
          attack: null,
        }),
        statBlockCreatureInit({ initiative: 10 }),
      ],
    });
    const state = session.state;
    const subject = fighterAttackSubject(state, "Longsword");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 5, naturalD20: 2 }),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );

    expect(target).toMatchObject({
      choices: expect.arrayContaining([wizardId]),
    });
  });

  test("Horde Breaker same-weapon damage includes attack damage riders on the second target", () => {
    const allyId = wizardId;
    const session = startBattleSessionRight({
      battleId: battleId("battle-hunters-prey-horde-breaker-attack-rider"),
      combatants: [
        characterSeed({
          initiative: 20,
          classLevels: [{ className: "rogue", level: 1 }],
          unitFeatures: [sneakAttackFeature()],
          characterUnitRefs: [
            huntersPreyUnitRef("hordeBreaker"),
            ...sneakAttackUnitRefs(),
          ],
          attack: testDaggerAttack(),
        }),
        characterSeed({
          combatantId: allyId,
          displayName: "Nearby Ally",
          initiative: 15,
          attack: null,
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const state = session.state;
    const subject = fighterAttackSubject(state, "Dagger");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 5, naturalD20: 2 }),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const secondTargetFill = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "hordeBreakerSecondTargetEligible",
        attackerId: fighterId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(target),
        originalTargetId: goblinId,
        secondTargetId: skeletonId,
      },
      {
        kind: "attackerAllyWithin5FeetOfTarget",
        attackerId: fighterId,
        targetId: skeletonId,
        allyId,
      },
    ]);
    const hordeRoll = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
        ],
      }),
      "attackRoll",
    );
    const sneakAttackProcedureRef = requireCharacterUnitProcedureRefForTest(
      session,
      fighterId,
      "rogue_sneak_attack",
    );
    const hordeHitFills = [
      ...primaryFills,
      unitFeatureDecisionFill(decision, "use"),
      secondTargetFill,
      attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
    ];
    // The follow-up attack's hit offers Sneak Attack as a use of its own.
    expect(
      requireHole(
        resolveBattleSubject({ state, subject, fills: hordeHitFills }),
        "triggeredUseDecision",
      ),
    ).toMatchObject({
      actorId: fighterId,
      useRef: sneakAttackProcedureRef,
      point: { attackRollHoleId: hordeRoll.holeId, outcome: "attackHit" },
    });
    const takenFills = [
      ...hordeHitFills,
      attackDamageUseDecisionFill(hordeRoll.holeId, sneakAttackProcedureRef),
    ];
    const hordeDamage = requireHole(
      resolveBattleSubject({ state, subject, fills: takenFills }),
      "rolledDice",
    );
    expect(hordeDamage).toMatchObject({
      attackDamageRiders: [
        {
          attackerId: fighterId,
          procedureRef: sneakAttackProcedureRef,
          optional: true,
        },
      ],
    });

    const resolved = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...takenFills,
          damageRollFillWithGroups(hordeDamage, [[1], [1]]),
        ],
      }),
    );

    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(5);
    expect(
      resolved.state.currentTurnResources.attackDamageRidersUsedThisTurn,
    ).toEqual([
      {
        attackerId: fighterId,
        procedureRef: requireCharacterUnitProcedureRefForTest(
          session,
          fighterId,
          "rogue_sneak_attack",
        ),
      },
    ]);

    // Declined, the follow-up damage gets no Sneak Attack dice and the
    // once-per-turn use stays unspent.
    const declinedFills = [
      ...hordeHitFills,
      attackDamageUseDecisionFill(
        hordeRoll.holeId,
        sneakAttackProcedureRef,
        "decline",
      ),
    ];
    const declinedDamage = requireHole(
      resolveBattleSubject({ state, subject, fills: declinedFills }),
      "rolledDice",
    );
    expect(declinedDamage).not.toHaveProperty("attackDamageRiders");
    const declined = requireResolved(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...declinedFills,
          damageRollFillWithGroups(declinedDamage, [[1]]),
        ],
      }),
    );
    expect(
      declined.state.currentTurnResources.attackDamageRidersUsedThisTurn,
    ).toEqual([]);

    // A missed follow-up attack offers no use, so a decision on one is refused.
    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
          attackRollFill(hordeRoll, { total: 5, naturalD20: 2 }),
          attackDamageUseDecisionFill(
            hordeRoll.holeId,
            sneakAttackProcedureRef,
          ),
        ],
      }),
    ).toMatchObject({ tag: "invalid", reason: "invalidFill" });
  });

  test("Horde Breaker rejects invalid second-target fills after the original weapon attack misses", () => {
    const state = startBattleRight({
      battleId: battleId("battle-hunters-prey-horde-breaker-miss-same-target"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
          attack: testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Second Target",
          initiative: 9,
        }),
      ],
    });
    const subject = fighterAttackSubject(state, "Longsword");
    const primaryTarget = attackInitialTargetHole(state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 5, naturalD20: 2 }),
    ];
    const decision = requireHole(
      resolveBattleSubject({ state, subject, fills: primaryFills }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );

    expect(
      resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          targetFill(target, goblinId, [
            attackTargetSpatialFact(
              fighterId,
              goblinId,
              attackExecutionSelectionForSubjectForTest(subject),
            ),
            {
              kind: "hordeBreakerSecondTargetEligible",
              attackerId: fighterId,
              sourceProcedureRef:
                battleProcedureExecutionRefForSpellHoleForTest(target),
              originalTargetId: goblinId,
              secondTargetId: goblinId,
            },
          ]),
        ],
      }),
    ).toMatchObject({
      tag: "invalid",
      message:
        "Hunter's Prey Horde Breaker second target must be different, within 5 feet of the original target, within weapon range, and not already attacked this turn, with at most the attack's one enemy proximity qualification.",
    });
  });

  test.each([
    "nearbyEnemy",
    "contradictorySecondary",
    "freshDistantEnemy",
    "checkedEmpty",
    "missing",
  ] as const)(
    "a ranged Horde Breaker target independently qualifies proximity: %s",
    (scenario) => {
      const state = startBattleRight({
        battleId: battleId("battle-hunters-prey-horde-breaker-ranged"),
        combatants: [
          characterSeed({
            initiative: 20,
            characterUnitRefs: [
              huntersPreyUnitRef("hordeBreaker"),
              ...masteryCleaveUnitRefs(),
              testRangedCleaveLongbowUnitRef(),
            ],
            weaponMasteries: longbowWeaponMasterySelections(),
            attack: testRangedCleaveLongbowAttack(),
            d20Statistics: testCharacterD20Statistics({ str: 16, dex: 16 }),
            ammunitionStocks: [battleAmmunitionStock("arrow", 20)],
          }),
          statBlockCreatureInit({ initiative: 10 }),
          statBlockCreatureInit({
            combatantId: skeletonId,
            statBlockName: "Second Target",
            initiative: 9,
          }),
        ],
      });
      const subject = fighterAttackSubject(state, "Longbow");
      const primaryTarget = attackInitialTargetHole(state, subject);
      const goblinWithin5Feet: BattleTargetSpatialFact = {
        kind: "rangedAttackEnemyProximity",
        attackerId: fighterId,
        procedureRef: subject.procedureRef,
        enemies: [
          {
            enemyId: goblinId,
            distanceFeet: movementFeet(5),
            enemyCanSeeAttacker: true,
          },
        ],
      };
      const primaryTargetFill = attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        undefined,
        [goblinWithin5Feet],
      );
      const primaryRoll = requireHole(
        resolveBattleSubject({ state, subject, fills: [primaryTargetFill] }),
        "attackRoll",
      );
      expect(primaryRoll.rollMode).toBe("disadvantage");
      const primaryFills = [
        primaryTargetFill,
        attackRollFill(primaryRoll, {
          total: 7,
          naturalD20: 2,
          rollMode: "disadvantage",
        }),
      ];
      const decision = requireHole(
        resolveBattleSubject({ state, subject, fills: primaryFills }),
        "unitFeatureDecision",
      );
      const target = requireHole(
        resolveBattleSubject({
          state,
          subject,
          fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
        }),
        "targetChoice",
      );
      expect(target.attack?.targetConstraint.kind).toBe("rangedRange");
      const secondaryFacts: BattleTargetSpatialFact[] = [
        {
          ...attackTargetSpatialFact(
            fighterId,
            skeletonId,
            attackExecutionSelectionForSubjectForTest(subject),
          ),
          distanceFeet: movementFeet(
            scenario === "nearbyEnemy"
              ? 5
              : scenario === "freshDistantEnemy"
                ? 10
                : 30,
          ),
        },
        {
          kind: "hordeBreakerSecondTargetEligible",
          attackerId: fighterId,
          sourceProcedureRef:
            battleProcedureExecutionRefForSpellHoleForTest(target),
          originalTargetId: goblinId,
          secondTargetId: skeletonId,
        },
        ...(scenario === "missing"
          ? []
          : [
              {
                ...goblinWithin5Feet,
                enemies:
                  scenario === "checkedEmpty"
                    ? []
                    : [
                        {
                          enemyId:
                            scenario === "contradictorySecondary"
                              ? skeletonId
                              : goblinId,
                          distanceFeet: movementFeet(
                            scenario === "freshDistantEnemy" ? 10 : 5,
                          ),
                          enemyCanSeeAttacker: true,
                        },
                      ],
              },
            ]),
      ];
      const secondaryFill = targetFill(target, skeletonId, secondaryFacts);
      const result = resolveBattleSubject({
        state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          { ...secondaryFill, spatialFacts: secondaryFacts },
        ],
      });
      if (scenario === "nearbyEnemy")
        expect(requireHole(result, "attackRoll").rollMode).toBe("disadvantage");
      else if (scenario === "checkedEmpty" || scenario === "freshDistantEnemy")
        expect(requireHole(result, "attackRoll").rollMode).toBeUndefined();
      else
        expect(result).toMatchObject({ tag: "invalid", reason: "invalidFill" });
    },
  );

  test("Horde Breaker same-weapon damage includes marked damage riders on the second target", () => {
    const session = startBattleSessionRight({
      battleId: battleId("battle-hunters-prey-horde-breaker-marked-target"),
      combatants: [
        characterSeed({
          initiative: 20,
          characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
          spellcasting: {
            ...wizardSpellcasting({
              preparedSpells: [spellRecord("hunters_mark")],
            }),
            spellcastingSource: {
              tag: "classSpellcasting",
              className: "ranger",
              abilityModifier: 3,
            },
          },
          attack: testLongswordAttack(),
        }),
        statBlockCreatureInit({ initiative: 10 }),
        statBlockCreatureInit({
          combatantId: skeletonId,
          statBlockName: "Marked Target",
          initiative: 9,
        }),
      ],
    });
    const markAct = discoverBattleActs(session).find(
      (candidate) =>
        candidate.subject.tag === "bonusActionSpell" &&
        battleActSpellPresentation(candidate)?.invocation.spellId ===
          "hunters_mark",
    );
    if (markAct === undefined) {
      throw new Error("Expected Hunter's Mark Bonus Action spell act.");
    }
    const markTarget = findHole(markAct.initialHoles, "targetChoice");
    const marked = requireResolved(
      resolveBattleSubject({
        state: session.state,
        subject: markAct.subject,
        fills: [
          targetFill(markTarget, skeletonId, [
            {
              kind: "spellTarget",
              casterId: fighterId,
              targetId: skeletonId,
              sourceProcedureRef:
                battleProcedureExecutionRefForSpellHoleForTest(markTarget),
            },
          ]),
        ],
      }),
    );

    const subject = fighterAttackSubject(session.state, "Longsword");
    const primaryTarget = attackInitialTargetHole(marked.state, subject);
    const primaryRoll = attackRollHoleAfterTarget(
      marked.state,
      primaryTarget,
      subject,
      goblinId,
    );
    const primaryFills = [
      attackTargetFill(
        primaryTarget,
        fighterId,
        goblinId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      attackRollFill(primaryRoll, { total: 5, naturalD20: 2 }),
    ];
    const decision = requireHole(
      resolveBattleSubject({
        state: marked.state,
        subject,
        fills: primaryFills,
      }),
      "unitFeatureDecision",
    );
    const target = requireHole(
      resolveBattleSubject({
        state: marked.state,
        subject,
        fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
      }),
      "targetChoice",
    );
    const secondTargetFill = targetFill(target, skeletonId, [
      attackTargetSpatialFact(
        fighterId,
        skeletonId,
        attackExecutionSelectionForSubjectForTest(subject),
      ),
      {
        kind: "hordeBreakerSecondTargetEligible",
        attackerId: fighterId,
        sourceProcedureRef:
          battleProcedureExecutionRefForSpellHoleForTest(target),
        originalTargetId: goblinId,
        secondTargetId: skeletonId,
      },
    ]);
    const hordeRoll = requireHole(
      resolveBattleSubject({
        state: marked.state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
        ],
      }),
      "attackRoll",
    );
    const hordeDamage = requireHole(
      resolveBattleSubject({
        state: marked.state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
          attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
        ],
      }),
      "rolledDice",
    );
    expect(hordeDamage).toMatchObject({
      spellTargetDamageRiders: [
        expect.objectContaining({ targetCombatantId: skeletonId }),
      ],
    });

    const resolved = requireResolved(
      resolveBattleSubject({
        state: marked.state,
        subject,
        fills: [
          ...primaryFills,
          unitFeatureDecisionFill(decision, "use"),
          secondTargetFill,
          attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
          damageRollFillWithGroups(hordeDamage, [[1], [1]]),
        ],
      }),
    );
    expect(resolved.state.combatants.get(skeletonId)?.hp).toBe(5);
  });
});

// spells.md:4632: a creature under Resistance "reduces the total damage taken
// by 1d4" when it takes damage of the chosen type.
test("Horde Breaker's hit asks for the Resistance die of a second target warded against Slashing", () => {
  const session = startBattleSessionRight({
    battleId: battleId("battle-hunters-prey-horde-breaker-resistance-die"),
    combatants: [
      characterSeed({
        initiative: 20,
        characterUnitRefs: [huntersPreyUnitRef("hordeBreaker")],
        attack: testLongswordAttack(),
      }),
      statBlockCreatureInit({ initiative: 10 }),
      statBlockCreatureInit({
        combatantId: skeletonId,
        statBlockName: "Second Target",
        initiative: 9,
      }),
    ],
  });
  const state = withResistanceEffect(
    session.state,
    skeletonId,
    "slashing",
    false,
  );
  const subject = fighterAttackSubject(state, "Longsword");
  const resolve = (...fills: readonly BattleFill[]) =>
    resolveBattleSubject({ state, subject, fills: [...fills] });
  const primaryTarget = attackInitialTargetHole(state, subject);
  const primaryRoll = attackRollHoleAfterTarget(
    state,
    primaryTarget,
    subject,
    goblinId,
  );
  const primaryDamage = attackDamageHoleAfterHit(
    state,
    primaryTarget,
    primaryRoll,
    { total: 15, naturalD20: 10 },
    subject,
    goblinId,
  );
  const primary = [
    attackTargetFill(
      primaryTarget,
      fighterId,
      goblinId,
      attackExecutionSelectionForSubjectForTest(subject),
    ),
    attackRollFill(primaryRoll, { total: 15, naturalD20: 10 }),
    damageRollFillWithGroups(primaryDamage, [[1]]),
  ];
  const decision = unitFeatureDecisionFill(
    requireHole(resolve(...primary), "unitFeatureDecision"),
    "use",
  );
  const target = requireHole(resolve(...primary, decision), "targetChoice");
  const { targetSpatialFactRequest: request } = target;
  if (request === undefined) throw new Error("Expected Horde Breaker's fact.");
  const secondTarget = targetFill(target, skeletonId, [
    attackTargetSpatialFact(
      fighterId,
      skeletonId,
      attackExecutionSelectionForSubjectForTest(subject),
    ),
    secondTargetFact(request, skeletonId),
  ]);
  const roll = attackRollFill(
    requireHole(resolve(...primary, decision, secondTarget), "attackRoll"),
    { total: 15, naturalD20: 10 },
  );
  const damage = damageRollFillWithGroups(
    requireHole(
      resolve(...primary, decision, secondTarget, roll),
      "rolledDice",
    ),
    [[5]],
  );
  const hit = [...primary, decision, secondTarget, roll, damage];
  const asked = resolve(...hit);
  if (asked.tag !== "needsHoles")
    throw new Error(`Expected the Resistance die: ${asked.tag}`);
  const die = requireSpellDamageReductionHole(
    battleResolutionHolesForTest(asked),
  );
  for (const { wrong, message } of [
    { wrong: [5], message: "filled die roll 5 is outside d4" },
    {
      wrong: [1, 1],
      message: "filled dice count does not match current phase",
    },
  ] as const) {
    expect(
      resolve(...hit, damageRollFillWithGroups(die, [wrong])),
    ).toMatchObject({ tag: "invalid", message });
  }
  const resolved = requireResolved(
    resolve(...hit, damageRollFillWithGroups(die, [[4]])),
  );
  const fresh = requireResolved(
    resolveBattleSubject({ state: session.state, subject, fills: hit }),
  );
  // The die takes 4 off the Longsword's Slashing.
  expect(
    Number(resolved.state.combatants.get(skeletonId)?.hp) -
      Number(fresh.state.combatants.get(skeletonId)?.hp),
  ).toBe(4);
});
