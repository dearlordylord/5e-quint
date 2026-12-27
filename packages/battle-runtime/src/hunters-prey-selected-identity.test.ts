// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.hunters-prey
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L3PUTB-07-RANGER-HUNTERS-PREY-RUNTIME ranger_hunters_prey
// UNIT-IDENTITY-REPLAY: L3PUTB-07-RANGER-HUNTERS-PREY-RUNTIME ranger_hunters_prey doColossusSlayer doSkipThenUseColossusSlayer doHordeBreaker doHordeBreakerAfterPrimaryMiss doRejectMissingSelection doRejectSameTarget doRejectInvalidTargetPredicate doSecondHordeBreakerUnavailable doHordeBreakerWithoutTarget
import { movementFeet } from "@dnd/shared/types";
import { Result } from "effect";
import { expect } from "vitest";

import { defineSelectedIdentityReplayWitness } from "./selected-identity-witness.test-support.ts";
import {
  ATTACK_ACTION_ATTACK_COUNT_SCALING_SUPPORT_PROFILE,
  battleUnitRefWithSupportProfiles,
} from "./unit-feature-support.ts";
import {
  attackDamageHoleAfterHit,
  attackDamageUseDecisionFill,
  attackExecutionSelectionForSubjectForTest,
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  attackTargetFill,
  attackTargetSpatialFact,
  battleId,
  chosenTargetFactsForTest,
  characterSeed,
  damageRollFillWithGroups,
  fighterAttackSubject,
  fighterId,
  goblinId,
  requireHole,
  requireResolved,
  resolveBattleSubject,
  skeletonId,
  startBattleRight,
  statBlockCreatureInit,
  targetFill,
  testLongswordAttack,
  unitFeatureDecisionFill,
  unitLibrary,
  COLOSSUS_SLAYER_TRIGGER,
  HORDE_BREAKER_TRIGGER,
  type BattleState,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleUnitRef,
  CombatantId,
} from "./index.ts";

type HuntersPreyProjection = {
  readonly colossusTargetHp: number;
  readonly hordeTargetHp: number;
  readonly colossusUsed: boolean;
  readonly hordeBreakerUsed: boolean;
  readonly lastResult: string;
  readonly lastInvalidReason: string;
};

type HuntersPreyOptionId = "colossusSlayer" | "hordeBreaker";

defineSelectedIdentityReplayWitness({
  describeLabel: "Hunter's Prey selected identity replay",
  taskId: "L3PUTB-07-RANGER-HUNTERS-PREY-RUNTIME",
  initialProjection: expectedProjection(),
  expectedInitialProjection: {
    colossusTargetHp: 7,
    hordeTargetHp: 10,
    colossusUsed: false,
    hordeBreakerUsed: false,
    lastResult: "init",
    lastInvalidReason: "",
  },
  units: [
    {
      unitId: "ranger_hunters_prey",
      procedures: [
        {
          projectionAfter: {
            colossusTargetHp: 1,
            hordeTargetHp: 10,
            colossusUsed: true,
            hordeBreakerUsed: false,
            lastResult: "colossusSlayer",
            lastInvalidReason: "",
          },
          actionName: "doColossusSlayer",
          discover: projectColossusSlayer,
        },
        {
          projectionAfter: {
            colossusTargetHp: 2,
            hordeTargetHp: 10,
            colossusUsed: true,
            hordeBreakerUsed: false,
            lastResult: "skipThenUseColossusSlayer",
            lastInvalidReason: "",
          },
          actionName: "doSkipThenUseColossusSlayer",
          discover: projectSkipThenUseColossusSlayer,
        },
        {
          projectionAfter: {
            colossusTargetHp: 7,
            hordeTargetHp: 6,
            colossusUsed: false,
            hordeBreakerUsed: true,
            lastResult: "hordeBreaker",
            lastInvalidReason: "",
          },
          actionName: "doHordeBreaker",
          discover: projectHordeBreaker,
        },
        {
          projectionAfter: {
            colossusTargetHp: 7,
            hordeTargetHp: 6,
            colossusUsed: false,
            hordeBreakerUsed: true,
            lastResult: "hordeBreakerAfterPrimaryMiss",
            lastInvalidReason: "",
          },
          actionName: "doHordeBreakerAfterPrimaryMiss",
          discover: projectHordeBreakerAfterPrimaryMiss,
        },
        {
          projectionAfter: {
            colossusTargetHp: 7,
            hordeTargetHp: 10,
            colossusUsed: false,
            hordeBreakerUsed: false,
            lastResult: "rejectMissingSelection",
            lastInvalidReason: "invalidFill",
          },
          actionName: "doRejectMissingSelection",
          discover: projectRejectMissingSelection,
        },
        {
          projectionAfter: {
            colossusTargetHp: 7,
            hordeTargetHp: 10,
            colossusUsed: false,
            hordeBreakerUsed: false,
            lastResult: "rejectSameTarget",
            lastInvalidReason: "invalidFill",
          },
          actionName: "doRejectSameTarget",
          discover: projectRejectSameTarget,
        },
        {
          projectionAfter: {
            colossusTargetHp: 7,
            hordeTargetHp: 10,
            colossusUsed: false,
            hordeBreakerUsed: false,
            lastResult: "rejectInvalidTargetPredicate",
            lastInvalidReason: "invalidFill",
          },
          actionName: "doRejectInvalidTargetPredicate",
          discover: projectRejectInvalidTargetPredicate,
        },
        {
          projectionAfter: {
            colossusTargetHp: 7,
            hordeTargetHp: 10,
            colossusUsed: false,
            hordeBreakerUsed: true,
            lastResult: "secondHordeBreakerUnavailable",
            lastInvalidReason: "",
          },
          actionName: "doSecondHordeBreakerUnavailable",
          discover: projectSecondHordeBreakerUnavailable,
        },
        {
          projectionAfter: {
            colossusTargetHp: 7,
            hordeTargetHp: 10,
            colossusUsed: false,
            hordeBreakerUsed: false,
            lastResult: "hordeBreakerWithoutTarget",
            lastInvalidReason: "",
          },
          actionName: "doHordeBreakerWithoutTarget",
          discover: projectHordeBreakerWithoutTarget,
        },
      ],
    },
  ],
});

function expectedProjection(
  overrides: Partial<HuntersPreyProjection> = {},
): HuntersPreyProjection {
  return {
    colossusTargetHp: 7,
    hordeTargetHp: 10,
    colossusUsed: false,
    hordeBreakerUsed: false,
    lastResult: "init",
    lastInvalidReason: "",
    ...overrides,
  };
}

function projectColossusSlayer(): HuntersPreyProjection {
  const state = startBattleRight({
    battleId: battleId("battle-hunters-prey-mbt-colossus-slayer"),
    combatants: [
      characterSeed({
        initiative: 20,
        characterUnitRefs: [huntersPreyUnitRef("colossusSlayer")],
        attack: testLongswordAttack(),
      }),
      statBlockCreatureInit({ initiative: 10, currentHp: 6 }),
    ],
  });
  const subject = fighterAttackSubject(state, "Longsword");
  const target = attackInitialTargetHole(state, subject);
  const roll = attackRollHoleAfterTarget(state, target, subject, goblinId);
  const hit = colossusSlayerDecidedHit(state, target, roll, goblinId, "use");
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [...hit.fills, damageRollFillWithGroups(hit.damage, [[1], [1]])],
    }),
  );

  return expectedProjection({
    colossusTargetHp: resolved.state.combatants.get(goblinId)?.hp ?? 0,
    colossusUsed:
      resolved.state.currentTurnResources.attackDamageRidersUsedThisTurn.some(
        (usage) =>
          usage.procedureRef === huntersPreyProcedureRef(resolved.state),
      ),
    lastResult: "colossusSlayer",
  });
}

/**
 * A Longsword hit's fills with Colossus Slayer, which the hit offers as a
 * use, taken or declined; and the damage roll hole the attack then asks for.
 */
function colossusSlayerDecidedHit(
  state: BattleState,
  target: BattleHole,
  roll: BattleHole,
  targetId: CombatantId,
  choice: "use" | "decline",
): {
  readonly fills: readonly BattleFill[];
  readonly damage: Extract<BattleHole, { readonly kind: "rolledDice" }>;
} {
  const subject = fighterAttackSubject(state, "Longsword");
  const fills = [
    targetFill(target, targetId),
    attackRollFill(roll, { total: 15, naturalD20: 10 }),
    attackDamageUseDecisionFill(
      roll.holeId,
      huntersPreyProcedureRef(state),
      choice,
    ),
  ];
  return {
    fills,
    damage: requireHole(
      resolveBattleSubject({ state, subject, fills }),
      "rolledDice",
    ),
  };
}

function projectHordeBreaker(): HuntersPreyProjection {
  const resolved = resolveHordeBreakerUse();
  return expectedProjection({
    hordeTargetHp: resolved.state.combatants.get(skeletonId)?.hp ?? 0,
    hordeBreakerUsed: hordeBreakerWasUsed(resolved.state),
    lastResult: "hordeBreaker",
  });
}

function projectSkipThenUseColossusSlayer(): HuntersPreyProjection {
  const state = startBattleRight({
    battleId: battleId("battle-hunters-prey-mbt-skip-then-use-colossus"),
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
  const subject = fighterAttackSubject(state, "Longsword");
  const firstTarget = attackInitialTargetHole(state, subject);
  const firstRoll = attackRollHoleAfterTarget(
    state,
    firstTarget,
    subject,
    goblinId,
  );
  const firstHit = colossusSlayerDecidedHit(
    state,
    firstTarget,
    firstRoll,
    goblinId,
    "decline",
  );
  const skipped = requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        ...firstHit.fills,
        damageRollFillWithGroups(firstHit.damage, [[1]]),
      ],
    }),
  );
  const secondTarget = attackInitialTargetHole(skipped.state, subject);
  const secondRoll = attackRollHoleAfterTarget(
    skipped.state,
    secondTarget,
    subject,
    skeletonId,
  );
  const secondHit = colossusSlayerDecidedHit(
    skipped.state,
    secondTarget,
    secondRoll,
    skeletonId,
    "use",
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state: skipped.state,
      subject,
      fills: [
        ...secondHit.fills,
        damageRollFillWithGroups(secondHit.damage, [[1], [1]]),
      ],
    }),
  );
  return expectedProjection({
    colossusTargetHp: resolved.state.combatants.get(goblinId)?.hp ?? 0,
    colossusUsed:
      resolved.state.currentTurnResources.attackDamageRidersUsedThisTurn.some(
        (usage) =>
          usage.procedureRef === huntersPreyProcedureRef(resolved.state),
      ),
    lastResult: "skipThenUseColossusSlayer",
  });
}

function projectHordeBreakerAfterPrimaryMiss(): HuntersPreyProjection {
  const resolved = resolveHordeBreakerUse({ primaryHit: false });
  return expectedProjection({
    hordeTargetHp: resolved.state.combatants.get(skeletonId)?.hp ?? 0,
    hordeBreakerUsed: hordeBreakerWasUsed(resolved.state),
    lastResult: "hordeBreakerAfterPrimaryMiss",
  });
}

function projectRejectMissingSelection(): HuntersPreyProjection {
  const unit = unitLibrary.requireUnit("ranger_hunters_prey");
  const admitted = battleUnitRefWithSupportProfiles({
    unitRef: { unitId: unit.id },
    unit,
  });
  return expectedProjection({
    lastResult: "rejectMissingSelection",
    lastInvalidReason: Result.isFailure(admitted)
      ? "invalidFill"
      : "notInvalid",
  });
}

function projectRejectSameTarget(): HuntersPreyProjection {
  const window = hordeBreakerWindow();
  const result = resolveBattleSubject({
    state: window.state,
    subject: window.subject,
    fills: [
      ...window.primaryFills,
      unitFeatureDecisionFill(window.decision, "use"),
      targetFill(window.hordeTarget, goblinId, [
        attackTargetSpatialFact(
          fighterId,
          goblinId,
          attackExecutionSelectionForSubjectForTest(window.subject),
        ),
        ...chosenTargetFactsForTest(window.hordeTarget, goblinId),
      ]),
    ],
  });
  return expectedProjection({
    lastResult: "rejectSameTarget",
    lastInvalidReason: result.tag === "invalid" ? result.reason : "notInvalid",
  });
}

function projectRejectInvalidTargetPredicate(): HuntersPreyProjection {
  const window = hordeBreakerWindow();
  const result = resolveBattleSubject({
    state: window.state,
    subject: window.subject,
    fills: [
      ...window.primaryFills,
      unitFeatureDecisionFill(window.decision, "use"),
      targetFill(window.hordeTarget, skeletonId, [
        attackTargetSpatialFact(
          fighterId,
          skeletonId,
          attackExecutionSelectionForSubjectForTest(window.subject),
        ),
      ]),
    ],
  });
  return expectedProjection({
    lastResult: "rejectInvalidTargetPredicate",
    lastInvalidReason: result.tag === "invalid" ? result.reason : "notInvalid",
  });
}

function projectHordeBreakerWithoutTarget(): HuntersPreyProjection {
  const window = hordeBreakerWindow();
  expect(window.hordeTarget.acceptsDecline).toBe(true);
  const { state } = requireResolved(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: [
        ...window.primaryFills,
        unitFeatureDecisionFill(window.decision, "use"),
        {
          ...unitFeatureDecisionFill(window.decision, "decline"),
          holeId: window.hordeTarget.holeId,
        },
      ],
    }),
  );
  return expectedProjection({
    hordeTargetHp: state.combatants.get(skeletonId)?.hp ?? 0,
    hordeBreakerUsed: hordeBreakerWasUsed(state),
    lastResult: "hordeBreakerWithoutTarget",
  });
}

function projectSecondHordeBreakerUnavailable(): HuntersPreyProjection {
  const base = hordeBreakerBattle();
  const procedureRef = huntersPreyProcedureRef(base);
  const state = {
    ...base,
    currentTurnResources: {
      ...base.currentTurnResources,
      huntersPreyHordeBreakerUsedThisTurn: [
        { attackerId: fighterId, procedureRef },
      ],
    },
  };
  const subject = fighterAttackSubject(state, "Longsword");
  const target = attackInitialTargetHole(state, subject);
  const roll = attackRollHoleAfterTarget(state, target, subject, goblinId);
  const damage = attackDamageHoleAfterHit(
    state,
    target,
    roll,
    { total: 15, naturalD20: 10 },
    subject,
    goblinId,
  );
  const result = requireResolved(
    resolveBattleSubject({
      state,
      subject,
      fills: [
        targetFill(target, goblinId),
        attackRollFill(roll, { total: 15, naturalD20: 10 }),
        damageRollFillWithGroups(damage, [[1]]),
      ],
    }),
  );
  return expectedProjection({
    hordeTargetHp: result.state.combatants.get(skeletonId)?.hp ?? 0,
    hordeBreakerUsed: hordeBreakerWasUsed(result.state),
    lastResult: "secondHordeBreakerUnavailable",
  });
}

function resolveHordeBreakerUse(input: { readonly primaryHit?: boolean } = {}) {
  const window = hordeBreakerWindow(input);
  const targetFillForHordeBreaker = targetFill(window.hordeTarget, skeletonId, [
    attackTargetSpatialFact(
      fighterId,
      skeletonId,
      attackExecutionSelectionForSubjectForTest(window.subject),
    ),
    ...chosenTargetFactsForTest(window.hordeTarget, skeletonId),
  ]);
  const hordeRoll = requireHole(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: [
        ...window.primaryFills,
        unitFeatureDecisionFill(window.decision, "use"),
        targetFillForHordeBreaker,
      ],
    }),
    "attackRoll",
  );
  const hordeDamage = requireHole(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: [
        ...window.primaryFills,
        unitFeatureDecisionFill(window.decision, "use"),
        targetFillForHordeBreaker,
        attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
      ],
    }),
    "rolledDice",
  );
  return requireResolved(
    resolveBattleSubject({
      state: window.state,
      subject: window.subject,
      fills: [
        ...window.primaryFills,
        unitFeatureDecisionFill(window.decision, "use"),
        targetFillForHordeBreaker,
        attackRollFill(hordeRoll, { total: 15, naturalD20: 10 }),
        damageRollFillWithGroups(hordeDamage, [[1]]),
      ],
    }),
  );
}

function hordeBreakerWindow(input: { readonly primaryHit?: boolean } = {}) {
  const state = hordeBreakerBattle();
  const subject = fighterAttackSubject(state, "Longsword");
  const primaryTarget = attackInitialTargetHole(state, subject);
  const primaryAttackRoll =
    input.primaryHit === false
      ? { total: 5, naturalD20: 2 }
      : { total: 15, naturalD20: 10 };
  const primaryRoll = attackRollHoleAfterTarget(
    state,
    primaryTarget,
    subject,
    goblinId,
  );
  const attackFills = [
    attackTargetFill(primaryTarget, fighterId, goblinId),
    attackRollFill(primaryRoll, primaryAttackRoll),
  ];
  const primaryFills =
    input.primaryHit === false
      ? attackFills
      : [
          ...attackFills,
          damageRollFillWithGroups(
            attackDamageHoleAfterHit(
              state,
              primaryTarget,
              primaryRoll,
              primaryAttackRoll,
              subject,
              goblinId,
            ),
            [[1]],
          ),
        ];
  const decision = requireHole(
    resolveBattleSubject({ state, subject, fills: primaryFills }),
    "unitFeatureDecision",
  );
  const hordeTarget = requireHole(
    resolveBattleSubject({
      state,
      subject,
      fills: [...primaryFills, unitFeatureDecisionFill(decision, "use")],
    }),
    "targetChoice",
  );
  return { state, subject, primaryFills, decision, hordeTarget };
}

function hordeBreakerBattle() {
  return startBattleRight({
    battleId: battleId("battle-hunters-prey-mbt-horde-breaker"),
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
}

function hordeBreakerWasUsed(
  state: ReturnType<typeof startBattleRight>,
): boolean {
  return state.currentTurnResources.huntersPreyHordeBreakerUsedThisTurn.some(
    (usage) => usage.procedureRef === huntersPreyProcedureRef(state),
  );
}

function huntersPreyProcedureRef(state: ReturnType<typeof startBattleRight>) {
  const actor = state.combatants.get(fighterId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Hunter's Prey character actor.");
  }
  const binding = actor.origin.execution.procedureBindings.find(
    (candidate) =>
      candidate.procedure.kind === "unitSupportProfile" &&
      typeof candidate.procedure.execution !== "string" &&
      candidate.procedure.execution.kind === "huntersPrey",
  );
  if (binding === undefined) {
    throw new Error("Expected Hunter's Prey mechanical procedure.");
  }
  return binding.procedureRef;
}

function huntersPreyUnitRef(optionId: HuntersPreyOptionId): BattleUnitRef {
  const unit = unitLibrary.requireUnit("ranger_hunters_prey");
  const huntersPrey =
    optionId === "colossusSlayer"
      ? {
          kind: "woundedTargetWeaponDamage" as const,
          trigger: COLOSSUS_SLAYER_TRIGGER,
          targetPredicate: "missingAnyHitPoints" as const,
          usageLimit: "oncePerTurn" as const,
          damage: {
            kind: "addAttackDamageDice" as const,
            dice: { dice: 1 as const, dieSize: 8 as const },
            damageType: "sameAsAttack" as const,
          },
        }
      : {
          kind: "nearbyDifferentTargetSameWeaponAttack" as const,
          trigger: HORDE_BREAKER_TRIGGER,
          usageLimit: "oncePerTurn" as const,
          followUpAttack: {
            weapon: "sameWeapon" as const,
            attackRange: "any" as const,
            target: {
              kind: "differentCreatureNearFirstTarget" as const,
              withinFeetOfFirstTarget: movementFeet(5),
              alsoWithin: "weaponRange" as const,
              notAttackedThisTurn: true,
            },
            damageAbilityModifier: "added" as const,
          },
        };
  return {
    unit: unitLibrary.requireUnit(unit.id),
    supportProfiles: [
      {
        kind: "huntersPrey",
        huntersPrey,
      },
    ],
  };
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
