// The Eldritch Blast battle shared by the ordinary test and the Quint replays.
import { finiteConcentrationForTest } from "./finite-concentration.test-support.ts";
import { battleActsWithReducerRouteEvents } from "./battle-act-composition.ts";
import {
  BATTLE_WITHOUT_AURAS,
  combatantConditions,
} from "./battle-reducer/combatant-conditions.ts";
import { SpellCombiningKeySchema } from "./procedure-execution/spell-combining-key.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
} from "./battle-runtime.test-support.ts";
import type { BattleActDiscoveryCandidate } from "./battle-state-execution.ts";
import { expect } from "vitest";
import {
  defineDriver,
  type ReducerRouteEvent,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  resolveBattleSubject,
  attackRollFill,
  characterSeed,
  concentrationSavingThrowFill,
  damageRollFillWithGroups,
  defaultArmorClassState,
  requireHole,
  secondSkeletonId,
  skeletonId,
  spellRecord,
  startBattleRight,
  targetFill,
  wizardId,
  wizardSpellcasting,
} from "./battle-runtime.test-support.ts";
import {
  battleId,
  battleReducerStartRouteEvent,
  discoverBattleActCandidates,
  spellId,
  type BattleHole,
  type BattleReducerRouteEvent,
  type BattleResolutionResult,
  type BattleState,
} from "./index.ts";
import { requireCombatant } from "./unit-profile-admission-creature-fixture.test-support.ts";

export type ZeroHitPointMidResolutionScenario =
  | "init"
  | "spellAttackSequenceResolved";

export const zeroHitPointRouteSurfaceByTag = {
  FreshRouteSurface: "fresh",
  SpellAttackSequenceResolvedRouteSurface: "spellAttackSequenceResolved",
} as const satisfies Readonly<Record<string, string>>;

export type ZeroHitPointRouteSurface =
  (typeof zeroHitPointRouteSurfaceByTag)[keyof typeof zeroHitPointRouteSurfaceByTag];

export type ZeroHitPointMidResolutionProjection = {
  readonly scenario: ZeroHitPointMidResolutionScenario;
  readonly sourceHp: number;
  readonly sourceUnconscious: boolean;
  readonly sourceConcentrating: boolean;
  readonly shieldOfFaithPresent: boolean;
  readonly protectedTargetHp: number;
  readonly sourceDamage: number;
  readonly protectedTargetDamage: number;
  readonly protectedTargetDamageIfShieldOfFaithRemained: number;
  readonly zeroHpAppliedBeforeSecondBeam: boolean;
  readonly teardownBeforeSecondBeam: boolean;
  readonly remainderUsedPostTeardownState: boolean;
};

export type ZeroHitPointRouteProjection = {
  readonly surface: ZeroHitPointRouteSurface;
  readonly route: readonly ReducerRouteEvent[];
};

export type ZeroHitPointMidResolutionRuntimeState = {
  readonly battle: BattleState;
  readonly scenario: ZeroHitPointMidResolutionScenario;
  readonly sourceDamage: number;
  readonly protectedTargetDamage: number;
  readonly protectedTargetDamageIfShieldOfFaithRemained: number;
  readonly zeroHpAppliedBeforeSecondBeam: boolean;
  readonly teardownBeforeSecondBeam: boolean;
  readonly remainderUsedPostTeardownState: boolean;
};

export type ZeroHitPointSpellAttackAct = BattleActDiscoveryCandidate & {
  readonly subject: Extract<
    BattleActDiscoveryCandidate["subject"],
    { readonly tag: "actionSpell" }
  >;
};

export const eldritchBlastUnitId = "eldritch_blast";

export const shieldOfFaithUnitId = "shield_of_faith";

export const sourceInitialHp = 4;

export const protectedTargetInitialHp = 12;

export const firstBeamDamage = 6;

export const secondBeamDamage = 4;

export const secondBeamAttackTotal = 11;

export const protectedTargetDamageIfShieldOfFaithRemained = 0;

export const driverSchema = {
  init: {},
  doResolveEldritchBlast: {},
  step: {},
} as const;

export function createZeroHitPointMidResolutionDriver() {
  return defineDriver(driverSchema, () => {
    let state = initialRuntimeState();
    return {
      init: () => {
        state = initialRuntimeState();
      },
      doResolveEldritchBlast: () => {
        state = resolveEldritchBlast(state);
      },
      step: () => {},
      getState: () => zeroHitPointMidResolutionProjection(state),
    };
  });
}

export function initialRuntimeState(): ZeroHitPointMidResolutionRuntimeState {
  return {
    battle: battleWithConcentratingShieldOfFaithSource(),
    scenario: "init",
    sourceDamage: 0,
    protectedTargetDamage: 0,
    protectedTargetDamageIfShieldOfFaithRemained: 0,
    zeroHpAppliedBeforeSecondBeam: false,
    teardownBeforeSecondBeam: false,
    remainderUsedPostTeardownState: false,
  };
}

export function observeZeroHitPointMidResolutionPublicRoute(
  battle = battleWithConcentratingShieldOfFaithSource(),
): ZeroHitPointRouteProjection {
  const route: BattleReducerRouteEvent[] = [battleReducerStartRouteEvent()];
  const act = requireZeroHitPointSpellAttackAct(battle);
  route.push(
    ...requireRouteEvents(act.routeEvents, "Eldritch Blast discovery"),
  );
  const subject = act.subject;
  const firstTarget = requireHole(
    resolveBattleSubject({
      state: battle,
      subject,
      fills: [],
    }),
    "targetChoice",
  );
  const firstBeamTarget = targetFill(firstTarget, skeletonId);
  const secondTargetResult = resolveBattleSubject({
    state: battle,
    subject,
    fills: [firstBeamTarget],
  });
  route.push(
    ...requireRouteEvents(secondTargetResult.routeEvents, "first target"),
  );
  const secondTarget = requireHole(secondTargetResult, "targetChoice");
  const secondBeamTarget = targetFill(secondTarget, secondSkeletonId);
  const targetFills = [firstBeamTarget, secondBeamTarget] as const;
  const firstAttackResult = resolveBattleSubject({
    state: battle,
    subject,
    fills: targetFills,
  });
  route.push(
    ...requireRouteEvents(firstAttackResult.routeEvents, "second target"),
  );
  const firstAttack = requireHole(firstAttackResult, "attackRoll");
  const firstAttackFill = attackRollFill(firstAttack, {
    total: 18,
    naturalD20: 12,
  });
  const firstDamageResult = resolveBattleSubject({
    state: battle,
    subject,
    fills: [...targetFills, firstAttackFill],
  });
  route.push(
    ...requireRouteEvents(firstDamageResult.routeEvents, "first attack"),
  );
  const firstDamage = requireHole(firstDamageResult, "rolledDice");
  const firstDamageFill = damageRollFillWithGroups(firstDamage, [
    [firstBeamDamage],
  ]);
  const pendingConcentration = resolveBattleSubject({
    state: battle,
    subject,
    fills: [...targetFills, firstAttackFill, firstDamageFill],
  });
  route.push(
    ...requireRouteEvents(pendingConcentration.routeEvents, "first damage"),
  );
  expect(pendingConcentration).toMatchObject({ tag: "needsHoles" });
  if (pendingConcentration.tag !== "needsHoles") {
    throw new Error("Expected Eldritch Blast to request Concentration saves.");
  }
  const concentrationFills = concentrationSavingThrowHoles(
    battleResolutionHolesForTest(pendingConcentration),
  ).map((hole) => concentrationSavingThrowFill(hole, true));
  const secondAttackResult = resolveBattleSubject({
    state: battle,
    subject,
    fills: [
      ...targetFills,
      firstAttackFill,
      firstDamageFill,
      ...concentrationFills,
    ],
  });
  route.push(
    ...requireRouteEvents(
      secondAttackResult.routeEvents,
      "concentration saving throw",
    ),
  );
  const secondAttack = requireHole(secondAttackResult, "attackRoll");
  const secondAttackFill = attackRollFill(secondAttack, {
    total: secondBeamAttackTotal,
    naturalD20: 6,
  });
  const secondDamageResult = resolveBattleSubject({
    state: battle,
    subject,
    fills: [
      ...targetFills,
      firstAttackFill,
      firstDamageFill,
      ...concentrationFills,
      secondAttackFill,
    ],
  });
  route.push(
    ...requireRouteEvents(secondDamageResult.routeEvents, "second attack"),
  );
  const secondDamage = requireHole(secondDamageResult, "rolledDice");
  const secondDamageFill = damageRollFillWithGroups(secondDamage, [
    [secondBeamDamage],
  ]);
  const resolved = requireResolved(
    resolveBattleSubject({
      state: battle,
      subject,
      fills: [
        ...targetFills,
        firstAttackFill,
        firstDamageFill,
        ...concentrationFills,
        secondAttackFill,
        secondDamageFill,
      ],
    }),
  );
  route.push(...requireRouteEvents(resolved.routeEvents, "second damage"));
  return {
    surface: "spellAttackSequenceResolved",
    route,
  };
}

export function resolveEldritchBlast(
  state: ZeroHitPointMidResolutionRuntimeState,
): ZeroHitPointMidResolutionRuntimeState {
  expect(state.scenario).toBe("init");
  const subject = requireZeroHitPointSpellAttackAct(state.battle).subject;
  const firstTarget = requireHole(
    resolveBattleSubject({
      state: state.battle,
      subject,
      fills: [],
    }),
    "targetChoice",
  );
  const firstBeamTarget = targetFill(firstTarget, skeletonId);
  const secondTarget = requireHole(
    resolveBattleSubject({
      state: state.battle,
      subject,
      fills: [firstBeamTarget],
    }),
    "targetChoice",
  );
  const secondBeamTarget = targetFill(secondTarget, secondSkeletonId);
  const targetFills = [firstBeamTarget, secondBeamTarget] as const;
  const firstAttack = requireHole(
    resolveBattleSubject({
      state: state.battle,
      subject,
      fills: targetFills,
    }),
    "attackRoll",
  );
  const firstAttackFill = attackRollFill(firstAttack, {
    total: 18,
    naturalD20: 12,
  });
  const firstDamage = requireHole(
    resolveBattleSubject({
      state: state.battle,
      subject,
      fills: [...targetFills, firstAttackFill],
    }),
    "rolledDice",
  );
  const firstDamageFill = damageRollFillWithGroups(firstDamage, [
    [firstBeamDamage],
  ]);
  const pendingConcentration = resolveBattleSubject({
    state: state.battle,
    subject,
    fills: [...targetFills, firstAttackFill, firstDamageFill],
  });
  expect(pendingConcentration).toMatchObject({ tag: "needsHoles" });
  if (pendingConcentration.tag !== "needsHoles") {
    throw new Error("Expected Eldritch Blast to request Concentration saves.");
  }
  const concentrationFills = concentrationSavingThrowHoles(
    battleResolutionHolesForTest(pendingConcentration),
  ).map((hole) => concentrationSavingThrowFill(hole, true));
  expect(concentrationFills).toHaveLength(1);
  const secondAttack = requireHole(
    resolveBattleSubject({
      state: state.battle,
      subject,
      fills: [
        ...targetFills,
        firstAttackFill,
        firstDamageFill,
        ...concentrationFills,
      ],
    }),
    "attackRoll",
  );
  const secondAttackFill = attackRollFill(secondAttack, {
    total: secondBeamAttackTotal,
    naturalD20: 6,
  });
  const secondDamage = requireHole(
    resolveBattleSubject({
      state: state.battle,
      subject,
      fills: [
        ...targetFills,
        firstAttackFill,
        firstDamageFill,
        ...concentrationFills,
        secondAttackFill,
      ],
    }),
    "rolledDice",
  );
  const secondDamageFill = damageRollFillWithGroups(secondDamage, [
    [secondBeamDamage],
  ]);
  const resolved = requireResolved(
    resolveBattleSubject({
      state: state.battle,
      subject,
      fills: [
        ...targetFills,
        firstAttackFill,
        firstDamageFill,
        ...concentrationFills,
        secondAttackFill,
        secondDamageFill,
      ],
    }),
  );
  const source = requireCombatant(resolved.state, skeletonId);
  const protectedTarget = requireCombatant(resolved.state, secondSkeletonId);
  const protectedTargetDamage =
    protectedTargetInitialHp - Number(protectedTarget.hp);
  const shieldOfFaithPresent = shieldOfFaithPresentOnProtectedTarget(
    resolved.state,
  );
  const zeroHpAppliedBeforeSecondBeam =
    Number(source.hp) === 0 &&
    combatantConditions(BATTLE_WITHOUT_AURAS, source).unconscious === true &&
    source.concentration === null;
  const teardownBeforeSecondBeam = !shieldOfFaithPresent;
  return {
    ...state,
    battle: resolved.state,
    scenario: "spellAttackSequenceResolved",
    sourceDamage: firstBeamDamage,
    protectedTargetDamage,
    protectedTargetDamageIfShieldOfFaithRemained,
    zeroHpAppliedBeforeSecondBeam,
    teardownBeforeSecondBeam,
    remainderUsedPostTeardownState:
      zeroHpAppliedBeforeSecondBeam &&
      teardownBeforeSecondBeam &&
      protectedTargetDamage === secondBeamDamage,
  };
}

export function battleWithConcentratingShieldOfFaithSource(): BattleState {
  const base = startBattleRight({
    battleId: battleId("battle-zero-hit-point-mid-resolution"),
    combatants: [
      characterSeed({
        combatantId: wizardId,
        displayName: "Beam Spellcaster",
        initiative: 20,
        attack: null,
        classLevel: 5,
        spellcasting: wizardSpellcasting({
          cantrips: [spellRecord(eldritchBlastUnitId)],
          preparedSpells: [],
        }),
      }),
      characterSeed({
        combatantId: skeletonId,
        displayName: "Shield of Faith Source",
        initiative: 10,
        currentHp: sourceInitialHp,
        maxHp: 12,
      }),
      characterSeed({
        combatantId: secondSkeletonId,
        displayName: "Shielded Target",
        initiative: 8,
        attack: null,
        currentHp: protectedTargetInitialHp,
        maxHp: protectedTargetInitialHp,
        armorClass: defaultArmorClassState(),
      }),
    ],
  });
  const source = requireCombatant(base, skeletonId);
  const shieldOfFaithEffect = {
    kind: "spellArmorClassBonus",
    spellCombiningKey: SpellCombiningKeySchema.make("shield_of_faith"),
    sourceProcedureRef: battleProcedureExecutionRefForTest(
      String(spellId(shieldOfFaithUnitId)),
    ),
    sourceCombatantId: skeletonId,
    bonus: 2,
    negatesRepeatedDamageAllocation: false,
    // Shield of Faith: Concentration, up to 10 minutes.
    expiresAt: finiteConcentrationForTest(skeletonId, {
      unit: "minute",
      amount: 10,
    }),
  } as const;
  const concentratingState = {
    ...base,
    combatants: new Map(base.combatants).set(skeletonId, {
      ...source,
      concentration: {
        sourceProcedureRef: battleProcedureExecutionRefForTest(
          String(spellId(shieldOfFaithUnitId)),
        ),
        effectKind: "spellEffect",
      },
    }),
  };
  return battleStateWithAllocatedEffectForTest({
    state: concentratingState,
    ownerId: secondSkeletonId,
    effect: shieldOfFaithEffect,
  });
}

export function concentrationSavingThrowHoles(
  holes: readonly BattleHole[],
): readonly Extract<
  BattleHole,
  { readonly kind: "concentrationSavingThrow" }
>[] {
  const concentrationHoles = holes.filter(
    (
      hole,
    ): hole is Extract<
      BattleHole,
      { readonly kind: "concentrationSavingThrow" }
    > => hole.kind === "concentrationSavingThrow",
  );
  return [
    ...new Map(concentrationHoles.map((hole) => [hole.holeId, hole])).values(),
  ];
}

export function zeroHitPointMidResolutionProjection(
  state: ZeroHitPointMidResolutionRuntimeState,
): ZeroHitPointMidResolutionProjection {
  const source = requireCombatant(state.battle, skeletonId);
  const protectedTarget = requireCombatant(state.battle, secondSkeletonId);
  return {
    scenario: state.scenario,
    sourceHp: Number(source.hp),
    sourceUnconscious:
      combatantConditions(BATTLE_WITHOUT_AURAS, source).unconscious === true,
    sourceConcentrating: source.concentration !== null,
    shieldOfFaithPresent: shieldOfFaithPresentOnProtectedTarget(state.battle),
    protectedTargetHp: Number(protectedTarget.hp),
    sourceDamage: state.sourceDamage,
    protectedTargetDamage: state.protectedTargetDamage,
    protectedTargetDamageIfShieldOfFaithRemained:
      state.protectedTargetDamageIfShieldOfFaithRemained,
    zeroHpAppliedBeforeSecondBeam: state.zeroHpAppliedBeforeSecondBeam,
    teardownBeforeSecondBeam: state.teardownBeforeSecondBeam,
    remainderUsedPostTeardownState: state.remainderUsedPostTeardownState,
  };
}

export function shieldOfFaithPresentOnProtectedTarget(
  state: BattleState,
): boolean {
  return requireCombatant(state, secondSkeletonId).activeEffects.some(
    (effect) =>
      effect.kind === "spellArmorClassBonus" &&
      effect.sourceProcedureRef ===
        battleProcedureExecutionRefForTest(String(shieldOfFaithUnitId)) &&
      effect.sourceCombatantId === skeletonId,
  );
}

export function requireZeroHitPointSpellAttackAct(
  state: BattleState,
): ZeroHitPointSpellAttackAct {
  const actor = state.combatants.get(wizardId);
  if (actor?.origin.kind !== "character") {
    throw new Error("Expected Eldritch Blast caster character.");
  }
  const procedureRefs = new Set(
    actor.origin.execution.procedureBindings.flatMap((binding) =>
      binding.procedure.kind === "spellInvocation" &&
      binding.procedure.execution.procedure === "spellAttackSequence"
        ? [binding.procedureRef]
        : [],
    ),
  );
  const act = battleActsWithReducerRouteEvents(
    state,
    discoverBattleActCandidates(state),
  ).find(
    (candidate): candidate is ZeroHitPointSpellAttackAct =>
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.actorId === wizardId &&
      procedureRefs.has(candidate.subject.procedureRef),
  );
  if (act === undefined) {
    throw new Error("Expected Eldritch Blast spell attack sequence act.");
  }
  return act;
}

export function requireRouteEvents(
  routeEvents: readonly BattleReducerRouteEvent[] | undefined,
  label: string,
): readonly BattleReducerRouteEvent[] {
  if (routeEvents === undefined) {
    throw new Error(`Expected public reducer route events for ${label}.`);
  }
  return routeEvents;
}

export function requireResolved(
  result: BattleResolutionResult,
): Extract<BattleResolutionResult, { readonly tag: "resolved" }> {
  if (result.tag !== "resolved") {
    throw new Error(
      `Expected battle resolution to resolve; got ${result.tag}${
        result.tag === "invalid" ? `: ${result.message}` : ""
      }.`,
    );
  }
  expect(result).toMatchObject({ tag: "resolved" });
  return result;
}
