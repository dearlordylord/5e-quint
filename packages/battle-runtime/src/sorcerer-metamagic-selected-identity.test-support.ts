import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";
import { DieRollResult, resourceCount } from "@dnd/shared/types";
import { unitId } from "@dnd/shared/game-facts";

import {
  CAREFUL_METAMAGIC_EFFECT_KIND,
  EMPOWERED_METAMAGIC_EFFECT_KIND,
  HEIGHTENED_METAMAGIC_EFFECT_KIND,
  QUICKENED_METAMAGIC_EFFECT_KIND,
  SEEKING_METAMAGIC_EFFECT_KIND,
  TRANSMUTED_METAMAGIC_EFFECT_KIND,
  TWINNED_METAMAGIC_EFFECT_KIND,
} from "./battle-reducer/metamagic.ts";
import {
  type BattleFill,
  type BattleHole,
  type CombatantId,
  type BattleReducerRouteEvent,
  type BattleState,
  type CharacterBattleMetamagicOptionFact,
  battleReducerStartRouteEvent,
  battleLineDirectionId,
  characterBattleResourceIsPointPool,
  discoverBattleActCandidates,
  resolveBattleSubject,
} from "./index.ts";
import { battleReducerRouteEventsForDiscoveredAct } from "./battle-reducer/reducer-route.ts";
import type { BattleActDiscoveryCandidate } from "./battle-state-execution.ts";
import {
  attackRollFill,
  battleAreaId,
  battleId,
  characterSeed,
  damageRollFillWithGroups,
  endTurn,
  fighterId,
  findHole,
  requireResolved,
  secondSkeletonId,
  skeletonId,
  spellRecord,
  startBattleRight,
  statBlockCreatureInit,
  targetFill,
  unitLibrary,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import { spellTargetListFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import { characterSpellProcedureExecution } from "./character-execution-admission.ts";

function spellInvocationForAct(
  state: BattleState,
  act: BattleActDiscoveryCandidate,
) {
  const subject = act.subject;
  if (subject.tag !== "actionSpell" && subject.tag !== "bonusActionSpell") {
    return undefined;
  }
  const actor = state.combatants.get(subject.actorId);
  return actor?.origin.kind === "character"
    ? characterSpellProcedureExecution(
        actor.origin.execution,
        subject.procedureRef,
      )
    : undefined;
}

function discoveryRouteForAct(
  state: BattleState,
  act: BattleActDiscoveryCandidate,
): readonly BattleReducerRouteEvent[] {
  return battleReducerRouteEventsForDiscoveredAct(state, act) ?? [];
}

export type SorcererMetamagicProjection = {
  readonly magicActionAvailable: boolean;
  readonly bonusActionAvailable: boolean;
  readonly sorceryPointsRemaining: number;
  readonly targetHp: number;
  readonly targetActiveEffectCount: number;
  readonly lastResult:
    | "init"
    | "carefulSaveGatedDamage"
    | "carefulSaveGatedNoEffect"
    | "heightenedSaveGatedDamage"
    | "empoweredSpellDamageReroll"
    | "quickenedSaveGatedDamage"
    | "quickenedSpellAttack"
    | "quickenedSpellAttackSequence"
    | "seekingSpellAttackReroll"
    | "transmutedSaveGatedDamage"
    | "transmutedSpellAttack"
    | "twinnedTargetCount"
    | "heightenedStagedCondition"
    | "heightenedGreaseEntrySave"
    | "heightenedGustOfWindEndTurnSave"
    | "heightenedSaveGatedConditionEndTurnSave";
};

export function resolveQuickenedBurningHands(state: BattleState): BattleState {
  const act = quickenedBurningHandsAct(state);
  const savingThrowFill = burningHandsSaveFill(act.initialHoles);
  const awaitingDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [savingThrowFill],
  });
  const damageHole = findHole(
    awaitingDamage.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingDamage)
      : [],
    "rolledDice",
  );
  return requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        savingThrowFill,
        damageRollFillWithGroups(damageHole, [[4, 3, 2]]),
      ],
    }),
  ).state;
}

export function observeQuickenedBurningHandsRoute(
  state: BattleState,
): readonly BattleReducerRouteEvent[] {
  const act = quickenedBurningHandsAct(state);
  const savingThrowFill = burningHandsSaveFill(act.initialHoles);
  const awaitingDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [savingThrowFill],
  });
  const damageHole = findHole(
    awaitingDamage.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingDamage)
      : [],
    "rolledDice",
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        savingThrowFill,
        damageRollFillWithGroups(damageHole, [[4, 3, 2]]),
      ],
    }),
  );

  return [
    battleReducerStartRouteEvent(),
    ...discoveryRouteForAct(state, act),
    ...(awaitingDamage.routeEvents ?? []),
    ...(resolved.routeEvents ?? []),
  ];
}

export function resolveQuickenedRayOfFrost(state: BattleState): BattleState {
  const act = quickenedRayOfFrostAct(state);
  const targetHole = findHole(act.initialHoles, "targetChoice");
  const target = targetFill(targetHole, skeletonId);
  const awaitingAttackRoll = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target],
  });
  const attackRollHole = findHole(
    awaitingAttackRoll.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingAttackRoll)
      : [],
    "attackRoll",
  );
  const attackRoll = attackRollFill(attackRollHole, {
    total: 15,
    naturalD20: 10,
  });
  const awaitingDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target, attackRoll],
  });
  const damageHole = findHole(
    awaitingDamage.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingDamage)
      : [],
    "rolledDice",
  );
  return requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        target,
        attackRoll,
        damageRollFillWithGroups(damageHole, [[4, 3]]),
      ],
    }),
  ).state;
}

export function observeQuickenedRayOfFrostRoute(
  state: BattleState,
): readonly BattleReducerRouteEvent[] {
  const act = quickenedRayOfFrostAct(state);
  const targetHole = findHole(act.initialHoles, "targetChoice");
  const target = targetFill(targetHole, skeletonId);
  const awaitingAttackRoll = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target],
  });
  const attackRollHole = findHole(
    awaitingAttackRoll.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingAttackRoll)
      : [],
    "attackRoll",
  );
  const attackRoll = attackRollFill(attackRollHole, {
    total: 15,
    naturalD20: 10,
  });
  const awaitingDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target, attackRoll],
  });
  const damageHole = findHole(
    awaitingDamage.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingDamage)
      : [],
    "rolledDice",
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        target,
        attackRoll,
        damageRollFillWithGroups(damageHole, [[4, 3]]),
      ],
    }),
  );

  return [
    battleReducerStartRouteEvent(),
    ...discoveryRouteForAct(state, act),
    ...(awaitingAttackRoll.routeEvents ?? []),
    ...(awaitingDamage.routeEvents ?? []),
    ...(resolved.routeEvents ?? []),
  ];
}

export function resolveSeekingRayOfFrost(state: BattleState): BattleState {
  return resolveSeekingRayOfFrostSubject(state).resolved.state;
}

export function observeSeekingRayOfFrostRoute(
  state: BattleState,
): readonly BattleReducerRouteEvent[] {
  const resolved = resolveSeekingRayOfFrostSubject(state);
  return [
    battleReducerStartRouteEvent(),
    ...(resolved.awaitingSeeking.routeEvents ?? []),
    ...(resolved.awaitingDamage.routeEvents ?? []),
    ...(resolved.resolved.routeEvents ?? []),
  ];
}

function resolveSeekingRayOfFrostSubject(state: BattleState) {
  const act = actionRayOfFrostAct(state);
  const targetHole = findHole(act.initialHoles, "targetChoice");
  const target = targetFill(targetHole, skeletonId);
  const awaitingAttackRoll = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target],
  });
  const attackRollHole = findHole(
    awaitingAttackRoll.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingAttackRoll)
      : [],
    "attackRoll",
  );
  const missedAttackRoll = attackRollFill(attackRollHole, {
    total: 5,
    naturalD20: 2,
  });
  const awaitingSeeking = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target, missedAttackRoll],
  });
  const seekingHole = findHole(
    awaitingSeeking.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingSeeking)
      : [],
    "attackRoll",
  );
  const rerolledAttack = attackRollFill(seekingHole, {
    total: 5,
    naturalD20: 2,
    d20TestRerolls: [
      {
        kind: "reroll",
        effectKind: SEEKING_METAMAGIC_EFFECT_KIND,
        replacement: {
          total: 15,
          d20TestRoll: { tag: "single", naturalD20: DieRollResult(12) },
        },
      },
    ],
  });
  const awaitingDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target, rerolledAttack],
  });
  const damageHole = findHole(
    awaitingDamage.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingDamage)
      : [],
    "rolledDice",
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        target,
        rerolledAttack,
        damageRollFillWithGroups(damageHole, [[4, 3]]),
      ],
    }),
  );
  return {
    initialState: state,
    act,
    awaitingSeeking,
    awaitingDamage,
    resolved,
  };
}

export function resolveEmpoweredRayOfFrost(state: BattleState): BattleState {
  return resolveEmpoweredRayOfFrostSubject(state).resolved.state;
}

export function observeEmpoweredRayOfFrostRoute(
  state: BattleState,
): readonly BattleReducerRouteEvent[] {
  const resolved = resolveEmpoweredRayOfFrostSubject(state);
  return [
    battleReducerStartRouteEvent(),
    ...(resolved.awaitingDamage.routeEvents ?? []),
    ...(resolved.resolved.routeEvents ?? []),
  ];
}

function resolveEmpoweredRayOfFrostSubject(state: BattleState) {
  const act = actionRayOfFrostAct(state);
  const targetHole = findHole(act.initialHoles, "targetChoice");
  const target = targetFill(targetHole, skeletonId);
  const awaitingAttackRoll = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target],
  });
  const attackRollHole = findHole(
    awaitingAttackRoll.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingAttackRoll)
      : [],
    "attackRoll",
  );
  const attackRoll = attackRollFill(attackRollHole, {
    total: 15,
    naturalD20: 10,
  });
  const awaitingDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target, attackRoll],
  });
  const damageHole = findHole(
    awaitingDamage.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingDamage)
      : [],
    "rolledDice",
  );
  const damageRoll = damageRollFillWithGroups(damageHole, [[8, 8]]);
  if (damageRoll.kind !== "rolledDice") {
    throw new Error("Expected Ray of Frost damage roll fill.");
  }
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        target,
        attackRoll,
        {
          ...damageRoll,
          spellDamageReroll: {
            kind: "reroll",
            effectKind: EMPOWERED_METAMAGIC_EFFECT_KIND,
            dice: [
              {
                original: DieRollResult(8),
                replacement: DieRollResult(1),
              },
            ],
          },
        },
      ],
    }),
  );
  return { initialState: state, act, awaitingDamage, resolved };
}

export function resolveQuickenedEldritchBlast(state: BattleState): BattleState {
  const act = quickenedEldritchBlastAct(state);
  const targetHoles = targetChoiceHoles(act.initialHoles);
  const firstTarget = eldritchBlastTargetFill(targetHoles[0]!);
  const secondTarget = eldritchBlastTargetFill(targetHoles[1]!);
  const fills: BattleFill[] = [firstTarget, secondTarget];

  const firstAttack = nextSpellHole(state, act.subject, fills, "attackRoll");
  fills.push(attackRollFill(firstAttack, { total: 15, naturalD20: 10 }));
  const firstDamage = nextSpellHole(state, act.subject, fills, "rolledDice");
  fills.push(damageRollFillWithGroups(firstDamage, [[4]]));
  const secondAttack = nextSpellHole(state, act.subject, fills, "attackRoll");
  fills.push(attackRollFill(secondAttack, { total: 1, naturalD20: 1 }));

  return requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills,
    }),
  ).state;
}

export function observeQuickenedEldritchBlastRoute(
  state: BattleState,
): readonly BattleReducerRouteEvent[] {
  const act = quickenedEldritchBlastAct(state);
  const targetHoles = targetChoiceHoles(act.initialHoles);
  const firstTarget = eldritchBlastTargetFill(targetHoles[0]!);
  const secondTarget = eldritchBlastTargetFill(targetHoles[1]!);
  const targetFills: BattleFill[] = [firstTarget, secondTarget];
  const awaitingFirstAttackRoll = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: targetFills,
  });
  const firstAttackRollHole = findHole(
    awaitingFirstAttackRoll.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingFirstAttackRoll)
      : [],
    "attackRoll",
  );
  const firstAttackRoll = attackRollFill(firstAttackRollHole, {
    total: 15,
    naturalD20: 10,
  });
  const awaitingFirstDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [...targetFills, firstAttackRoll],
  });
  const firstDamageHole = findHole(
    awaitingFirstDamage.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingFirstDamage)
      : [],
    "rolledDice",
  );
  const firstDamage = damageRollFillWithGroups(firstDamageHole, [[4]]);
  const awaitingSecondAttackRoll = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [...targetFills, firstAttackRoll, firstDamage],
  });
  const secondAttackRollHole = findHole(
    awaitingSecondAttackRoll.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingSecondAttackRoll)
      : [],
    "attackRoll",
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        ...targetFills,
        firstAttackRoll,
        firstDamage,
        attackRollFill(secondAttackRollHole, { total: 1, naturalD20: 1 }),
      ],
    }),
  );

  return [
    battleReducerStartRouteEvent(),
    ...discoveryRouteForAct(state, act),
    ...(awaitingFirstAttackRoll.routeEvents ?? []),
    ...(awaitingFirstDamage.routeEvents ?? []),
    ...(awaitingSecondAttackRoll.routeEvents ?? []),
    ...(resolved.routeEvents ?? []),
  ];
}

export function resolveCarefulBurningHands(state: BattleState): BattleState {
  const act = carefulBurningHandsAct(state);
  const protectedTargets = protectedTargetsFill(act.initialHoles);
  const awaitingSave = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [protectedTargets],
  });
  if (awaitingSave.tag !== "needsHoles") {
    throw new Error("Expected Careful Burning Hands to request a save hole.");
  }
  const savingThrow = findHole(
    battleResolutionHolesForTest(awaitingSave),
    "savingThrowOutcome",
  );
  return requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        protectedTargets,
        {
          kind: "savingThrowOutcome",
          holeId: savingThrow.holeId,
          value: {
            area: {
              originAnchorId: wizardId,
              affectedTargetIds: [skeletonId],
            },
            outcomes: [
              {
                targetId: skeletonId,
                succeeded: true,
                withoutRoll: true as const,
              },
            ],
          },
        },
      ],
    }),
  ).state;
}

export function resolveCarefulCommand(state: BattleState): BattleState {
  const act = carefulCommandAct(state);
  const target = targetListFill(
    act.initialHoles,
    "Spell targets",
    "compelledNextTurnBehavior",
  );
  const protectedTargets = targetListFill(
    act.initialHoles,
    "Spell Careful Spell protected targets",
    "compelledNextTurnBehavior",
  );
  const option = commandOptionFill(act.initialHoles);
  const awaitingSave = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target, protectedTargets, option],
  });
  if (awaitingSave.tag !== "needsHoles") {
    throw new Error("Expected Careful Command to request a save hole.");
  }
  const savingThrow = findHole(
    battleResolutionHolesForTest(awaitingSave),
    "savingThrowOutcome",
  );
  return requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        target,
        protectedTargets,
        option,
        {
          kind: "savingThrowOutcome",
          holeId: savingThrow.holeId,
          value: {
            outcomes: [
              {
                targetId: skeletonId,
                succeeded: true,
                withoutRoll: true as const,
              },
            ],
          },
        },
      ],
    }),
  ).state;
}

export function observeCarefulSavingThrowProtectionRoute(
  state: BattleState,
): readonly BattleReducerRouteEvent[] {
  const act = carefulBurningHandsAct(state);
  const protectedTargets = targetListFill(
    act.initialHoles,
    "Spell Careful Spell protected targets",
    "burning_hands",
    [fighterId],
  );
  const awaitingSave = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [protectedTargets],
  });
  if (awaitingSave.tag !== "needsHoles") {
    throw new Error("Expected Careful Burning Hands to request a save hole.");
  }
  const savingThrowFill = carefulBurningHandsMixedSaveFill(
    battleResolutionHolesForTest(awaitingSave),
  );
  const awaitingDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [protectedTargets, savingThrowFill],
  });
  if (awaitingDamage.tag !== "needsHoles") {
    throw new Error("Expected Careful Burning Hands to request damage dice.");
  }
  const damage = findHole(
    battleResolutionHolesForTest(awaitingDamage),
    "rolledDice",
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        protectedTargets,
        savingThrowFill,
        damageRollFillWithGroups(damage, [[4, 3, 2]]),
      ],
    }),
  );

  return [
    battleReducerStartRouteEvent(),
    ...discoveryRouteForAct(state, act),
    ...(awaitingSave.routeEvents ?? []),
    ...(awaitingDamage.routeEvents ?? []),
    ...(resolved.routeEvents ?? []),
  ];
}

export function observeCarefulCommandNoEffectRoute(
  state: BattleState,
): readonly BattleReducerRouteEvent[] {
  const act = carefulCommandAct(state);
  const target = targetListFill(
    act.initialHoles,
    "Spell targets",
    "compelledNextTurnBehavior",
  );
  const protectedTargets = targetListFill(
    act.initialHoles,
    "Spell Careful Spell protected targets",
    "compelledNextTurnBehavior",
  );
  const option = commandOptionFill(act.initialHoles);
  const awaitingSave = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target, protectedTargets, option],
  });
  if (awaitingSave.tag !== "needsHoles") {
    throw new Error("Expected Careful Command to request a save hole.");
  }
  const savingThrow = findHole(
    battleResolutionHolesForTest(awaitingSave),
    "savingThrowOutcome",
  );
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        target,
        protectedTargets,
        option,
        {
          kind: "savingThrowOutcome",
          holeId: savingThrow.holeId,
          value: {
            outcomes: [
              {
                targetId: skeletonId,
                succeeded: true,
                withoutRoll: true as const,
              },
            ],
          },
        },
      ],
    }),
  );

  return [
    battleReducerStartRouteEvent(),
    ...discoveryRouteForAct(state, act),
    ...(awaitingSave.routeEvents ?? []),
    ...(resolved.routeEvents ?? []),
  ];
}

// Heightened Spell gives the chosen target Disadvantage (classes.md).
function requireDisadvantageOn(hole: BattleHole, targetId: CombatantId): void {
  if (
    hole.kind !== "savingThrowOutcome" ||
    !hole.targetRollModes.some(
      (projection) =>
        projection.targetId === targetId &&
        projection.rollMode === "disadvantage",
    )
  ) {
    throw new Error("Expected Disadvantage for the Heightened Spell target.");
  }
}

export function resolveHeightenedBurningHands(state: BattleState): BattleState {
  const act = heightenedBurningHandsAct(state);
  const heightenedTarget = targetFill(
    findHole(act.initialHoles, "targetChoice"),
    skeletonId,
  );
  const awaitingSave = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [heightenedTarget],
  });
  if (awaitingSave.tag !== "needsHoles") {
    throw new Error(
      "Expected Heightened Burning Hands to request a save hole.",
    );
  }
  const savingThrow = findHole(
    battleResolutionHolesForTest(awaitingSave),
    "savingThrowOutcome",
  );
  requireDisadvantageOn(savingThrow, skeletonId);
  const savingThrowFill: Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  > = {
    kind: "savingThrowOutcome",
    holeId: savingThrow.holeId,
    value: {
      area: {
        originAnchorId: wizardId,
        affectedTargetIds: [skeletonId],
      },
      outcomes: [
        { targetId: skeletonId, succeeded: false, withoutRoll: true as const },
      ],
    },
  };
  const awaitingDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [heightenedTarget, savingThrowFill],
  });
  if (awaitingDamage.tag !== "needsHoles") {
    throw new Error(
      "Expected Heightened Burning Hands to request a damage hole.",
    );
  }
  const damage = findHole(
    battleResolutionHolesForTest(awaitingDamage),
    "rolledDice",
  );
  return requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        heightenedTarget,
        savingThrowFill,
        damageRollFillWithGroups(damage, [[4, 3, 2]]),
      ],
    }),
  ).state;
}

export function resolveHeightenedStagedCondition(
  state: BattleState,
): BattleState {
  return resolveHeightenedStagedConditionSubject(state).resolved.state;
}

export function observeHeightenedStagedConditionRoute(
  state: BattleState,
): readonly BattleReducerRouteEvent[] {
  const resolved = resolveHeightenedStagedConditionSubject(state);
  return [
    battleReducerStartRouteEvent(),
    ...(resolved.awaitingSave.routeEvents ?? []),
    ...(resolved.resolved.routeEvents ?? []),
  ];
}

function resolveHeightenedStagedConditionSubject(state: BattleState) {
  const act = heightenedStagedConditionAct(state);
  const target = targetListFill(
    act.initialHoles,
    "Spell targets",
    "hideous_laughter",
  );
  const heightenedTarget = targetFill(
    findHole(act.initialHoles, "targetChoice"),
    skeletonId,
  );
  const awaitingSave = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target, heightenedTarget],
  });
  if (awaitingSave.tag !== "needsHoles") {
    throw new Error(
      "Expected Heightened Hideous Laughter to request a save hole.",
    );
  }
  const savingThrow = findHole(
    battleResolutionHolesForTest(awaitingSave),
    "savingThrowOutcome",
  );
  requireDisadvantageOn(savingThrow, skeletonId);
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        target,
        heightenedTarget,
        {
          kind: "savingThrowOutcome",
          holeId: savingThrow.holeId,
          value: {
            outcomes: [
              {
                targetId: skeletonId,
                succeeded: false,
                withoutRoll: true as const,
              },
            ],
          },
        },
      ],
    }),
  );
  return { initialState: state, act, awaitingSave, resolved };
}

export function resolveHeightenedGreaseEntrySave(
  state: BattleState,
): BattleState {
  const act = heightenedGreaseAct(state);
  const heightenedTarget = targetFill(
    findHole(act.initialHoles, "targetChoice"),
    skeletonId,
  );
  const awaitingSave = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [heightenedTarget],
  });
  if (awaitingSave.tag !== "needsHoles") {
    throw new Error("Expected Heightened Grease to request a save hole.");
  }
  const savingThrow = findHole(
    battleResolutionHolesForTest(awaitingSave),
    "savingThrowOutcome",
  );
  const cast = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        heightenedTarget,
        {
          kind: "savingThrowOutcome",
          holeId: savingThrow.holeId,
          value: {
            area: {
              kind: "persistentAreaSaveConditionArea",
              areaId: battleAreaId("heightened-grease-ground-area"),
              originAnchorId: wizardId,
              affectedTargetIds: [skeletonId],
            },
            outcomes: [
              {
                targetId: skeletonId,
                succeeded: true,
                withoutRoll: true as const,
              },
            ],
          },
        },
      ],
    }),
  ).state;
  const targetTurn = requireResolved(
    endTurn({ state: cast, actorId: wizardId }),
  ).state;
  const entryAct = discoverBattleActCandidates(targetTurn).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "persistentAreaSaveConditionSave" &&
      candidate.subject.trigger === "entersArea",
  );
  if (entryAct === undefined) {
    throw new Error("Expected Heightened Grease entry save act.");
  }
  const entryTargetId = entryAct.subject.actorId;
  const entrySave = findHole(entryAct.initialHoles, "savingThrowOutcome");
  if (entrySave.kind !== "savingThrowOutcome") {
    throw new Error("Expected Heightened Grease entry save hole.");
  }
  if (
    !entrySave.targetRollModes.some(
      (projection) =>
        projection.targetId === entryTargetId &&
        projection.rollMode === "disadvantage",
    )
  ) {
    throw new Error(
      "Expected Heightened Grease entry save to project Disadvantage for the selected target.",
    );
  }
  return requireResolved(
    resolveBattleSubject({
      state: targetTurn,
      subject: entryAct.subject,
      fills: [
        {
          kind: "savingThrowOutcome",
          holeId: entrySave.holeId,
          value: {
            outcomes: [
              {
                targetId: entryTargetId,
                succeeded: false,
                withoutRoll: true as const,
              },
            ],
          },
        },
      ],
    }),
  ).state;
}

export function resolveHeightenedGustOfWindEndTurnSave(
  state: BattleState,
): BattleState {
  const act = heightenedGustOfWindAct(state);
  const heightenedTarget = targetFill(
    findHole(act.initialHoles, "targetChoice"),
    skeletonId,
  );
  const awaitingSave = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [heightenedTarget],
  });
  if (awaitingSave.tag !== "needsHoles") {
    throw new Error("Expected Heightened Gust of Wind to request a save hole.");
  }
  const savingThrow = findHole(
    battleResolutionHolesForTest(awaitingSave),
    "savingThrowOutcome",
  );
  const areaId = battleAreaId("heightened-gust-of-wind-line-area");
  const directionId = battleLineDirectionId(
    "heightened-gust-of-wind-line-north",
  );
  const cast = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        heightenedTarget,
        {
          kind: "savingThrowOutcome",
          holeId: savingThrow.holeId,
          value: {
            area: {
              kind: "directionalPersistentAreaArea",
              areaId,
              directionId,
              originAnchorId: wizardId,
              affectedTargetIds: [skeletonId],
              creaturePushes: [],
            },
            outcomes: [
              {
                targetId: skeletonId,
                succeeded: true,
                withoutRoll: true as const,
              },
            ],
          },
        },
      ],
    }),
  ).state;
  const targetTurn = requireResolved(
    endTurn({ state: cast, actorId: wizardId }),
  ).state;
  const endTurnAct = discoverBattleActCandidates(targetTurn).find(
    (candidate) =>
      candidate.subject.tag === "runtimeCommand" &&
      candidate.subject.command === "directionalPersistentAreaSave" &&
      candidate.subject.areaId === areaId &&
      candidate.subject.directionId === directionId,
  );
  if (endTurnAct === undefined) {
    throw new Error("Expected Heightened Gust of Wind end-turn save act.");
  }
  const endTurnSave = findHole(endTurnAct.initialHoles, "savingThrowOutcome");
  if (endTurnSave.kind !== "savingThrowOutcome") {
    throw new Error("Expected Heightened Gust of Wind end-turn save hole.");
  }
  if (
    !endTurnSave.targetRollModes.some(
      (projection) =>
        projection.targetId === endTurnAct.subject.actorId &&
        projection.rollMode === "disadvantage",
    )
  ) {
    throw new Error(
      "Expected Heightened Gust of Wind end-turn save to project Disadvantage for the selected target.",
    );
  }
  return requireResolved(
    resolveBattleSubject({
      state: targetTurn,
      subject: endTurnAct.subject,
      fills: [
        {
          kind: "savingThrowOutcome",
          holeId: endTurnSave.holeId,
          value: {
            area: {
              kind: "directionalPersistentAreaArea",
              areaId,
              directionId,
              originAnchorId: wizardId,
              affectedTargetIds: [endTurnAct.subject.actorId],
              creaturePushes: [],
            },
            outcomes: [
              {
                targetId: endTurnAct.subject.actorId,
                succeeded: true,
                withoutRoll: true as const,
              },
            ],
          },
        },
      ],
    }),
  ).state;
}

export function resolveHeightenedSaveGatedConditionEndTurnSave(
  state: BattleState,
): BattleState {
  const act = heightenedSaveGatedConditionAct(state);
  const targetHole = findHole(act.initialHoles, "spellTargetList");
  if (targetHole.kind !== "spellTargetList") {
    throw new Error("Expected Heightened Blindness/Deafness target list.");
  }
  const conditionHole = findHole(act.initialHoles, "conditionChoice");
  const heightenedTarget = targetFill(
    findHole(act.initialHoles, "targetChoice"),
    skeletonId,
  );
  const target = spellTargetListFill(
    targetHole,
    wizardId,
    "blindness_deafness",
    [skeletonId, secondSkeletonId],
  );
  const condition = {
    kind: "conditionChoice" as const,
    holeId: conditionHole.holeId,
    value: "blinded" as const,
  };
  const awaitingSave = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target, heightenedTarget, condition],
  });
  if (awaitingSave.tag !== "needsHoles") {
    throw new Error(
      "Expected Heightened Blindness/Deafness to request a save hole.",
    );
  }
  const savingThrow = findHole(
    battleResolutionHolesForTest(awaitingSave),
    "savingThrowOutcome",
  );
  const cast = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        target,
        heightenedTarget,
        condition,
        {
          kind: "savingThrowOutcome",
          holeId: savingThrow.holeId,
          value: {
            outcomes: [
              {
                targetId: skeletonId,
                succeeded: false,
                withoutRoll: true as const,
              },
              {
                targetId: secondSkeletonId,
                succeeded: false,
                withoutRoll: true as const,
              },
            ],
          },
        },
      ],
    }),
  ).state;
  const targetTurn = requireResolved(
    endTurn({ state: cast, actorId: wizardId }),
  ).state;
  const awaitingEndTurnSave = endTurn({
    state: targetTurn,
    actorId: skeletonId,
  });
  if (awaitingEndTurnSave.tag !== "needsHoles") {
    throw new Error(
      "Expected Heightened Blindness/Deafness end turn to request a save hole.",
    );
  }
  const endTurnSave = findHole(
    battleResolutionHolesForTest(awaitingEndTurnSave),
    "savingThrowOutcome",
  );
  if (endTurnSave.kind !== "savingThrowOutcome") {
    throw new Error("Expected Heightened Blindness/Deafness repeat save hole.");
  }
  if (!("conditionEndTurnSave" in endTurnSave)) {
    throw new Error(
      "Expected Heightened Blindness/Deafness spell condition repeat save hole.",
    );
  }
  if (
    !endTurnSave.targetRollModes.some(
      (projection) =>
        projection.targetId === endTurnSave.conditionEndTurnSave.targetId &&
        projection.rollMode === "disadvantage",
    )
  ) {
    throw new Error(
      "Expected Heightened Blindness/Deafness repeat save to project Disadvantage.",
    );
  }
  return requireResolved(
    endTurn({
      state: targetTurn,
      actorId: skeletonId,
      fills: [
        {
          kind: "savingThrowOutcome",
          holeId: endTurnSave.holeId,
          value: {
            outcomes: [
              {
                targetId: skeletonId,
                succeeded: true,
                withoutRoll: true as const,
              },
            ],
          },
        },
      ],
    }),
  ).state;
}

export function resolveTransmutedBurningHandsToPoison(
  state: BattleState,
): BattleState {
  const act = transmutedBurningHandsToPoisonAct(state);
  const savingThrowFill = burningHandsSaveFill(act.initialHoles);
  const awaitingDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [savingThrowFill],
  });
  const damageHole = findHole(
    awaitingDamage.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingDamage)
      : [],
    "rolledDice",
  );
  assertTransmutedDamageHole(damageHole);
  return requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        savingThrowFill,
        damageRollFillWithGroups(damageHole, [[4, 3, 2]]),
      ],
    }),
  ).state;
}

export function observeTransmutedBurningHandsToPoisonRoute(
  state: BattleState,
): readonly BattleReducerRouteEvent[] {
  const act = transmutedBurningHandsToPoisonAct(state);
  const savingThrowFill = burningHandsSaveFill(act.initialHoles);
  const awaitingDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [savingThrowFill],
  });
  const damageHole = findHole(
    awaitingDamage.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingDamage)
      : [],
    "rolledDice",
  );
  assertTransmutedDamageHole(damageHole);
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        savingThrowFill,
        damageRollFillWithGroups(damageHole, [[4, 3, 2]]),
      ],
    }),
  );

  return [
    battleReducerStartRouteEvent(),
    ...discoveryRouteForAct(state, act),
    ...(awaitingDamage.routeEvents ?? []),
    ...(resolved.routeEvents ?? []),
  ];
}

export function resolveTransmutedRayOfFrostToPoison(
  state: BattleState,
): BattleState {
  const act = transmutedRayOfFrostToPoisonAct(state);
  const targetHole = findHole(act.initialHoles, "targetChoice");
  const target = targetFill(targetHole, skeletonId);
  const awaitingAttackRoll = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target],
  });
  const attackRollHole = findHole(
    awaitingAttackRoll.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingAttackRoll)
      : [],
    "attackRoll",
  );
  const attackRoll = attackRollFill(attackRollHole, {
    total: 15,
    naturalD20: 10,
  });
  const awaitingDamage = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [target, attackRoll],
  });
  const damageHole = findHole(
    awaitingDamage.tag === "needsHoles"
      ? battleResolutionHolesForTest(awaitingDamage)
      : [],
    "rolledDice",
  );
  assertTransmutedDamageHole(damageHole);
  return requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        target,
        attackRoll,
        damageRollFillWithGroups(damageHole, [[4, 3]]),
      ],
    }),
  ).state;
}

export function resolveTwinnedBless(state: BattleState): BattleState {
  const act = twinnedBlessAct(state);
  const targetHole = findHole(act.initialHoles, "spellTargetList");
  if (targetHole.kind !== "spellTargetList") {
    throw new Error("Expected Twinned Bless to request a target-list hole.");
  }
  return requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        targetListFill(act.initialHoles, "Spell targets", "bless", [
          wizardId,
          fighterId,
          skeletonId,
          secondSkeletonId,
        ]),
      ],
    }),
  ).state;
}

export function observeTwinnedBlessRoute(
  state: BattleState,
): readonly BattleReducerRouteEvent[] {
  const act = twinnedBlessAct(state);
  const targetHole = findHole(act.initialHoles, "spellTargetList");
  if (targetHole.kind !== "spellTargetList") {
    throw new Error("Expected Twinned Bless to request a target-list hole.");
  }
  const resolved = requireResolved(
    resolveBattleSubject({
      state,
      subject: act.subject,
      fills: [
        targetListFill(act.initialHoles, "Spell targets", "bless", [
          wizardId,
          fighterId,
          skeletonId,
          secondSkeletonId,
        ]),
      ],
    }),
  );

  return [
    battleReducerStartRouteEvent(),
    ...discoveryRouteForAct(state, act),
    ...(resolved.routeEvents ?? []),
  ];
}

export function projectBattleState(
  state: BattleState,
  lastResult: SorcererMetamagicProjection["lastResult"],
): SorcererMetamagicProjection {
  return {
    magicActionAvailable: canSpendAction(state.currentTurnResources, "magic"),
    bonusActionAvailable: state.currentTurnResources.currentHasBonusAction,
    sorceryPointsRemaining: Number(sorceryPointsRemaining(state)),
    targetHp: state.combatants.get(skeletonId)?.hp ?? 0,
    targetActiveEffectCount:
      state.combatants.get(skeletonId)?.activeEffects.length ?? 0,
    lastResult,
  };
}

export function sorcererMetamagicBattle(): BattleState {
  return sorcererMetamagicBattleWithOptions([quickenedMetamagicOption()]);
}

export function carefulSorcererMetamagicBattle(): BattleState {
  return sorcererMetamagicBattleWithOptions([carefulMetamagicOption()]);
}

export function heightenedSorcererMetamagicBattle(): BattleState {
  return sorcererMetamagicBattleWithOptions([heightenedMetamagicOption()]);
}

export function transmutedSorcererMetamagicBattle(): BattleState {
  return sorcererMetamagicBattleWithOptions([transmutedMetamagicOption()]);
}

export function twinnedSorcererMetamagicBattle(): BattleState {
  return sorcererMetamagicBattleWithOptions([twinnedMetamagicOption()]);
}

export function seekingSorcererMetamagicBattle(): BattleState {
  return sorcererMetamagicBattleWithOptions([seekingMetamagicOption()]);
}

export function empoweredSorcererMetamagicBattle(): BattleState {
  return sorcererMetamagicBattleWithOptions([empoweredMetamagicOption()]);
}

function sorcererMetamagicBattleWithOptions(
  knownOptions: readonly CharacterBattleMetamagicOptionFact[],
): BattleState {
  return startBattleRight({
    battleId: battleId("battle:sorcerer-metamagic-selected-identity"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Sorcerer",
        initiative: 20,
        attack: null,
        classLevels: [{ className: "sorcerer", level: 5 }],
        resources: [
          {
            unit: unitLibrary.requireUnit("sorcerer_font_of_magic"),
            pointsRemaining: resourceCount(4),
          },
        ],
        metamagic: {
          sorceryPointResourceUnitId: unitId("sorcerer_font_of_magic"),
          spellUseLimit: "one_per_spell_unless_option_allows_stacking",
          knownOptions,
        },
        spellcasting: {
          ...wizardSpellcasting({
            cantrips: [
              spellRecord("ray_of_frost"),
              spellRecord("eldritch_blast"),
            ],
            preparedSpells: [
              spellRecord("blindness_deafness"),
              spellRecord("bless"),
              spellRecord("burning_hands"),
              spellRecord("command"),
              spellRecord("grease"),
              spellRecord("gust_of_wind"),
              spellRecord("hideous_laughter"),
            ],
            spellSlots: [
              { spellLevel: 1, count: 3 },
              { spellLevel: 2, count: 1 },
              { spellLevel: 3, count: 1 },
            ],
          }),
          spellcastingSource: {
            tag: "classSpellcasting",
            className: "sorcerer",
            abilityModifier: 3,
          },
        },
      }),
      statBlockCreatureInit({
        combatantId: skeletonId,
        statBlockName: "Skeleton",
        initiative: 10,
      }),
      characterSeed({
        combatantId: fighterId,
        displayName: "Nearby Ally",
        initiative: 9,
        currentHp: 12,
        maxHp: 20,
      }),
      statBlockCreatureInit({
        combatantId: secondSkeletonId,
        statBlockName: "Second Skeleton",
        initiative: 8,
      }),
    ],
  });
}

function quickenedMetamagicOption(): CharacterBattleMetamagicOptionFact {
  return {
    effectKind: QUICKENED_METAMAGIC_EFFECT_KIND,
    stackingMode: "one_per_spell",
    sorceryPointCost: resourceCount(2),
  };
}

function carefulMetamagicOption(): CharacterBattleMetamagicOptionFact {
  return {
    effectKind: CAREFUL_METAMAGIC_EFFECT_KIND,
    stackingMode: "one_per_spell",
    sorceryPointCost: resourceCount(1),
  };
}

function heightenedMetamagicOption(): CharacterBattleMetamagicOptionFact {
  return {
    effectKind: HEIGHTENED_METAMAGIC_EFFECT_KIND,
    stackingMode: "one_per_spell",
    sorceryPointCost: resourceCount(2),
  };
}

function transmutedMetamagicOption(): CharacterBattleMetamagicOptionFact {
  return {
    effectKind: TRANSMUTED_METAMAGIC_EFFECT_KIND,
    stackingMode: "one_per_spell",
    sorceryPointCost: resourceCount(1),
  };
}

function twinnedMetamagicOption(): CharacterBattleMetamagicOptionFact {
  return {
    effectKind: TWINNED_METAMAGIC_EFFECT_KIND,
    stackingMode: "one_per_spell",
    sorceryPointCost: resourceCount(1),
  };
}

function seekingMetamagicOption(): CharacterBattleMetamagicOptionFact {
  return {
    effectKind: SEEKING_METAMAGIC_EFFECT_KIND,
    stackingMode: "can_combine_with_different_metamagic",
    sorceryPointCost: resourceCount(1),
  };
}

function empoweredMetamagicOption(): CharacterBattleMetamagicOptionFact {
  return {
    effectKind: EMPOWERED_METAMAGIC_EFFECT_KIND,
    stackingMode: "can_combine_with_different_metamagic",
    sorceryPointCost: resourceCount(1),
  };
}

type QuickenedBonusActionSpellAct = BattleActDiscoveryCandidate & {
  readonly subject: Extract<
    BattleActDiscoveryCandidate["subject"],
    { readonly tag: "bonusActionSpell" }
  >;
};

function quickenedBurningHandsAct(
  state: BattleState,
): QuickenedBonusActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is QuickenedBonusActionSpellAct =>
      candidate.subject.tag === "bonusActionSpell" &&
      spellInvocationForAct(state, candidate)?.procedure ===
        "saveGatedDamage" &&
      candidate.subject.metamagic?.some(
        (selection) => selection.effectKind === QUICKENED_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (act === undefined) {
    throw new Error("Expected Quickened Burning Hands act.");
  }
  return act;
}

function quickenedRayOfFrostAct(
  state: BattleState,
): QuickenedBonusActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is QuickenedBonusActionSpellAct =>
      candidate.subject.tag === "bonusActionSpell" &&
      spellInvocationForAct(state, candidate)?.procedure ===
        "spellAttackDamage" &&
      candidate.subject.metamagic?.some(
        (selection) => selection.effectKind === QUICKENED_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (act === undefined) {
    throw new Error("Expected Quickened Ray of Frost act.");
  }
  return act;
}

function quickenedEldritchBlastAct(
  state: BattleState,
): QuickenedBonusActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is QuickenedBonusActionSpellAct =>
      candidate.subject.tag === "bonusActionSpell" &&
      spellInvocationForAct(state, candidate)?.procedure ===
        "spellAttackSequence" &&
      candidate.subject.metamagic?.some(
        (selection) => selection.effectKind === QUICKENED_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (act === undefined) {
    throw new Error("Expected Quickened Eldritch Blast act.");
  }
  return act;
}

function targetChoiceHoles(
  holes: readonly BattleHole[],
): Extract<BattleHole, { readonly kind: "targetChoice" }>[] {
  return holes.filter(
    (hole): hole is Extract<BattleHole, { readonly kind: "targetChoice" }> =>
      hole.kind === "targetChoice",
  );
}

function nextSpellHole(
  state: BattleState,
  subject: QuickenedBonusActionSpellAct["subject"],
  fills: readonly BattleFill[],
  kind: BattleHole["kind"],
): BattleHole {
  const result = resolveBattleSubject({ state, subject, fills });
  if (result.tag !== "needsHoles") {
    const detail = "message" in result ? `: ${result.message}` : "";
    throw new Error(`Expected ${kind} spell hole, got ${result.tag}${detail}.`);
  }
  return findHole(battleResolutionHolesForTest(result), kind);
}

function eldritchBlastTargetFill(hole: BattleHole): BattleFill {
  return targetFill(hole, skeletonId);
}

type ActionSpellAct = BattleActDiscoveryCandidate & {
  readonly subject: Extract<
    BattleActDiscoveryCandidate["subject"],
    { readonly tag: "actionSpell" }
  >;
};

function actionRayOfFrostAct(state: BattleState): ActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      spellInvocationForAct(state, candidate)?.procedure ===
        "spellAttackDamage",
  );
  if (act === undefined) {
    throw new Error("Expected Ray of Frost action spell act.");
  }
  return act;
}

function carefulBurningHandsAct(state: BattleState): ActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      spellInvocationForAct(state, candidate)?.procedure ===
        "saveGatedDamage" &&
      candidate.subject.metamagic?.some(
        (selection) => selection.effectKind === CAREFUL_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (act === undefined) {
    throw new Error("Expected Careful Burning Hands act.");
  }
  return act;
}

function carefulCommandAct(state: BattleState): ActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      spellInvocationForAct(state, candidate)?.procedure ===
        "compelledNextTurnBehavior" &&
      candidate.subject.metamagic?.some(
        (selection) => selection.effectKind === CAREFUL_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (act === undefined) {
    throw new Error("Expected Careful Command act.");
  }
  return act;
}

function heightenedBurningHandsAct(state: BattleState): ActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      spellInvocationForAct(state, candidate)?.procedure ===
        "saveGatedDamage" &&
      candidate.subject.metamagic?.some(
        (selection) =>
          selection.effectKind === HEIGHTENED_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (act === undefined) {
    throw new Error("Expected Heightened Burning Hands act.");
  }
  return act;
}

function heightenedStagedConditionAct(state: BattleState): ActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      spellInvocationForAct(state, candidate)?.procedure ===
        "saveGatedConditionWithRepeat" &&
      candidate.subject.metamagic?.some(
        (selection) =>
          selection.effectKind === HEIGHTENED_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (act === undefined) {
    throw new Error("Expected Heightened Hideous Laughter act.");
  }
  return act;
}

function heightenedGreaseAct(state: BattleState): ActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      spellInvocationForAct(state, candidate)?.procedure ===
        "persistentAreaSaveCondition" &&
      candidate.subject.metamagic?.some(
        (selection) =>
          selection.effectKind === HEIGHTENED_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (act === undefined) {
    throw new Error("Expected Heightened Grease act.");
  }
  return act;
}

function heightenedGustOfWindAct(state: BattleState): ActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      spellInvocationForAct(state, candidate)?.procedure ===
        "directionalPersistentArea" &&
      candidate.subject.metamagic?.some(
        (selection) =>
          selection.effectKind === HEIGHTENED_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (act === undefined) {
    throw new Error("Expected Heightened Gust of Wind act.");
  }
  return act;
}

function heightenedSaveGatedConditionAct(state: BattleState): ActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct => {
      const invocation = spellInvocationForAct(state, candidate);
      return (
        candidate.subject.tag === "actionSpell" &&
        invocation?.procedure === "saveGatedCondition" &&
        invocation.resource.tag === "spellSlot" &&
        Number(invocation.resource.slotLevel) === 3 &&
        candidate.initialHoles.some(
          (hole) => hole.kind === "conditionChoice",
        ) &&
        candidate.subject.metamagic?.some(
          (selection) =>
            selection.effectKind === HEIGHTENED_METAMAGIC_EFFECT_KIND,
        ) === true
      );
    },
  );
  if (act === undefined) {
    throw new Error("Expected Heightened Blindness/Deafness act.");
  }
  return act;
}

function transmutedBurningHandsToPoisonAct(state: BattleState): ActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      spellInvocationForAct(state, candidate)?.procedure ===
        "saveGatedDamage" &&
      candidate.subject.metamagic?.some(
        (selection) =>
          selection.effectKind === TRANSMUTED_METAMAGIC_EFFECT_KIND &&
          selection.targetDamageType === "poison",
      ) === true,
  );
  if (act === undefined) {
    throw new Error("Expected Transmuted Burning Hands to Poison act.");
  }
  return act;
}

function transmutedRayOfFrostToPoisonAct(state: BattleState): ActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      spellInvocationForAct(state, candidate)?.procedure ===
        "spellAttackDamage" &&
      candidate.subject.metamagic?.some(
        (selection) =>
          selection.effectKind === TRANSMUTED_METAMAGIC_EFFECT_KIND &&
          selection.targetDamageType === "poison",
      ) === true,
  );
  if (act === undefined) {
    throw new Error("Expected Transmuted Ray of Frost to Poison act.");
  }
  return act;
}

function twinnedBlessAct(state: BattleState): ActionSpellAct {
  const act = discoverBattleActCandidates(state).find(
    (candidate): candidate is ActionSpellAct =>
      candidate.subject.tag === "actionSpell" &&
      spellInvocationForAct(state, candidate)?.procedure === "rollModifier" &&
      candidate.subject.metamagic?.some(
        (selection) => selection.effectKind === TWINNED_METAMAGIC_EFFECT_KIND,
      ) === true,
  );
  if (act === undefined) {
    throw new Error("Expected Twinned Bless act.");
  }
  return act;
}

function burningHandsSaveFill(
  holes: readonly BattleHole[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  const savingThrow = findHole(holes, "savingThrowOutcome");
  return {
    kind: "savingThrowOutcome",
    holeId: savingThrow.holeId,
    value: {
      area: {
        originAnchorId: wizardId,
        affectedTargetIds: [skeletonId],
      },
      outcomes: [
        { targetId: skeletonId, succeeded: false, withoutRoll: true as const },
      ],
    },
  };
}

function assertTransmutedDamageHole(damageHole: BattleHole): void {
  if (
    damageHole.kind !== "rolledDice" ||
    !("critical" in damageHole) ||
    damageHole.critical
  ) {
    throw new Error("Expected a noncritical Transmuted Spell damage hole.");
  }
}

function protectedTargetsFill(
  holes: readonly BattleHole[],
): Extract<BattleFill, { readonly kind: "spellTargetList" }> {
  return targetListFill(
    holes,
    "Spell Careful Spell protected targets",
    "burning_hands",
  );
}

function carefulBurningHandsMixedSaveFill(
  holes: readonly BattleHole[],
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> {
  const savingThrow = findHole(holes, "savingThrowOutcome");
  return {
    kind: "savingThrowOutcome",
    holeId: savingThrow.holeId,
    value: {
      area: {
        originAnchorId: wizardId,
        affectedTargetIds: [fighterId, skeletonId],
      },
      outcomes: [
        { targetId: fighterId, succeeded: true, withoutRoll: true as const },
        { targetId: skeletonId, succeeded: false, withoutRoll: true as const },
      ],
    },
  };
}

function targetListFill(
  holes: readonly BattleHole[],
  label: string,
  spellId:
    | "bless"
    | "burning_hands"
    | "compelledNextTurnBehavior"
    | "hideous_laughter",
  targetIds: readonly (typeof wizardId)[] = [skeletonId],
): Extract<BattleFill, { readonly kind: "spellTargetList" }> {
  const hole = holes.find(
    (candidate) =>
      candidate.kind === "spellTargetList" && candidate.label === label,
  );
  if (hole === undefined || hole.kind !== "spellTargetList") {
    throw new Error(`Expected ${label} target-list hole.`);
  }
  return spellTargetListFill(hole, wizardId, spellId, targetIds);
}

function commandOptionFill(
  holes: readonly BattleHole[],
): Extract<BattleFill, { readonly kind: "compelledBehaviorOptionChoice" }> {
  const hole = findHole(holes, "compelledBehaviorOptionChoice");
  return {
    kind: "compelledBehaviorOptionChoice",
    holeId: hole.holeId,
    value: "halt",
  };
}

function sorceryPointsRemaining(state: BattleState) {
  const actor = state.combatants.get(wizardId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Sorcerer combatant.");
  }
  const resource = actor.origin.resources.find(
    characterBattleResourceIsPointPool,
  );
  if (resource === undefined) {
    throw new Error("Expected Sorcery Point resource.");
  }
  return resource.pointsRemaining;
}
