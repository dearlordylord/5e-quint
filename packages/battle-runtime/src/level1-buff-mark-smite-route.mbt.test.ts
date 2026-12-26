import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import { describe, expect, it } from "vitest";
import { resolveBattleSubject } from "./battle-runtime.test-support.ts";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { difficultyClass } from "@dnd/shared/types";
import {
  battleReducerStartRouteEvent,
  endTurn,
  type BattleFill,
  type BattleHole,
  type BattleReducerRouteEvent,
  type BattleState,
  type CombatantId,
} from "./index.ts";
import { KnockedOutConditionState } from "./battle-reducer/knocked-out-state.ts";
import {
  decodeReducerRoute,
  focusedMbtMaxSteps,
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  mbtTraceCount,
  quintField,
  quintStateRecord,
  reducerRoutedLevel1WeaponHostedSelectedRouteStateCheck,
  run,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  attackDamageDispositionFill,
  damageRollFillWithGroups,
} from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellTargetFill } from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  type Level1BuffMarkSmiteSelectedIdentityAction,
  createLevel1BuffMarkSmiteSelectedIdentityRuntime,
  advanceMarkedDamageRoundToCasterTurn,
  markedDamageRiderRouteEvents,
  markedDamageTransferAct,
  huntersMarkUnitId,
  requireHole,
  casterId,
  markedDamageTransferTargetId,
  advanceMarkedDamageRoundToCasterTurnWithRoute,
  hexUnitId,
  requireResolvedResult,
  targetId,
  requireResultHole,
  abilityCheckFill,
  routeEventsFrom,
  endConcentrationAct,
  level1BuffMarkSmiteSession,
  spellRecord,
  publicBonusActionSpellAct,
  abilityChoiceFill,
  type RouteEventSource,
  heroismUnitId,
  publicActionSpellAct,
  resolveLongswordHitWithAttackRoll,
  requireDamageRollHole,
  requireNeedsHoles,
  routedActs,
} from "./level1-buff-mark-smite.test-support.ts";

describe("Level 1 buff mark smite copied qRoute connector replay", () => {
  it(
    "matches copied weapon-hosted qRoute through public reducer entrypoints",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-level1-weapon-hosted-selected-identity.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createPublicLevel1WeaponHostedSelectedRouteDriver,
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(2),
        stateCheck: reducerRoutedLevel1WeaponHostedSelectedRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
  it(
    "matches copied marked/immunity qRoute through public reducer entrypoints",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-marked-damage-immunity-active-effects.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createPublicMarkedDamageImmunityRouteDriver,
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(5),
        stateCheck: reducerRoutedMarkedDamageImmunityPublicRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function createPublicLevel1WeaponHostedSelectedRouteDriver() {
  let route: readonly BattleReducerRouteEvent[] = [
    battleReducerStartRouteEvent(),
  ];
  const replay = (
    actionName: Extract<
      Level1BuffMarkSmiteSelectedIdentityAction,
      | "doDivineFavorWeaponDamageRider"
      | "doShillelaghWeaponAttackOverride"
      | "doTrueStrikeSpellHostedWeaponAttack"
    >,
  ): void => {
    const runtime = createLevel1BuffMarkSmiteSelectedIdentityRuntime();
    runtime[actionName]();
    route = publicConnectorRouteProjection(runtime.getRoute());
  };
  return {
    actions: {
      init: {
        picks: {},
        handler: () => {
          route = [battleReducerStartRouteEvent()];
        },
      },
      doDivineFavorWeaponDamageRider: {
        picks: {},
        handler: () => replay("doDivineFavorWeaponDamageRider"),
      },
      doShillelaghWeaponAttackOverride: {
        picks: {},
        handler: () => replay("doShillelaghWeaponAttackOverride"),
      },
      doTrueStrikeSpellHostedWeaponAttack: {
        picks: {},
        handler: () => replay("doTrueStrikeSpellHostedWeaponAttack"),
      },
      doStutterAfterTerminalSurface: {
        picks: {},
        handler: () => {},
      },
      step: { picks: {}, handler: () => {} },
    },
    getState: () => ({ route }),
  };
}

type PublicReducerRouteProjection = {
  readonly route: readonly unknown[];
};

const reducerRoutedMarkedDamageImmunityPublicRouteStateCheck = stateCheck(
  (raw: unknown): PublicReducerRouteProjection => {
    if (isPublicReducerRouteProjection(raw)) {
      return raw;
    }
    const state = quintStateRecord(raw);
    return {
      route: decodeReducerRoute(quintField(state, "qRoute")),
    };
  },
  (spec: PublicReducerRouteProjection, impl: PublicReducerRouteProjection) => {
    expect(impl).toEqual(spec);
    return true;
  },
);

function isPublicReducerRouteProjection(
  raw: unknown,
): raw is PublicReducerRouteProjection {
  return (
    typeof raw === "object" &&
    raw !== null &&
    "route" in raw &&
    Array.isArray(raw.route)
  );
}

type MarkedDamageImmunityRouteAction =
  | "doAdmitMarkedDamageRider"
  | "doProjectMarkedDamageRiderOnHit"
  | "doOpenMarkedDamageRiderTransferAfterTargetDrop"
  | "doTransferMarkedDamageRiderSameTurn"
  | "doTransferMarkedDamageRiderLaterTurn"
  | "doAdmitTargetedAbilityCheckMarkedDamageRider"
  | "doProjectTargetedAbilityCheckRollMode"
  | "doCleanupTargetedAbilityCheckRollMode"
  | "doAdmitConditionImmunityTemporaryHitPoints"
  | "doProjectConditionImmunity"
  | "doGrantTurnStartTemporaryHitPoints"
  | "doCleanupConditionImmunityTemporaryHitPoints";

function createPublicMarkedDamageImmunityRouteDriver() {
  let route: readonly BattleReducerRouteEvent[] = [
    battleReducerStartRouteEvent(),
  ];
  const segments = createPublicMarkedDamageImmunityRouteSegments();
  const appendSegment = (action: MarkedDamageImmunityRouteAction): void => {
    route = [...route, ...segments[action]];
  };
  return {
    actions: {
      init: {
        picks: {},
        handler: () => {
          route = [battleReducerStartRouteEvent()];
        },
      },
      doAdmitMarkedDamageRider: {
        picks: {},
        handler: () => appendSegment("doAdmitMarkedDamageRider"),
      },
      doProjectMarkedDamageRiderOnHit: {
        picks: {},
        handler: () => appendSegment("doProjectMarkedDamageRiderOnHit"),
      },
      doOpenMarkedDamageRiderTransferAfterTargetDrop: {
        picks: {},
        handler: () =>
          appendSegment("doOpenMarkedDamageRiderTransferAfterTargetDrop"),
      },
      doTransferMarkedDamageRiderSameTurn: {
        picks: {},
        handler: () => appendSegment("doTransferMarkedDamageRiderSameTurn"),
      },
      doTransferMarkedDamageRiderLaterTurn: {
        picks: {},
        handler: () => appendSegment("doTransferMarkedDamageRiderLaterTurn"),
      },
      doAdmitTargetedAbilityCheckMarkedDamageRider: {
        picks: {},
        handler: () =>
          appendSegment("doAdmitTargetedAbilityCheckMarkedDamageRider"),
      },
      doProjectTargetedAbilityCheckRollMode: {
        picks: {},
        handler: () => appendSegment("doProjectTargetedAbilityCheckRollMode"),
      },
      doCleanupTargetedAbilityCheckRollMode: {
        picks: {},
        handler: () => appendSegment("doCleanupTargetedAbilityCheckRollMode"),
      },
      doAdmitConditionImmunityTemporaryHitPoints: {
        picks: {},
        handler: () =>
          appendSegment("doAdmitConditionImmunityTemporaryHitPoints"),
      },
      doProjectConditionImmunity: {
        picks: {},
        handler: () => appendSegment("doProjectConditionImmunity"),
      },
      doGrantTurnStartTemporaryHitPoints: {
        picks: {},
        handler: () => appendSegment("doGrantTurnStartTemporaryHitPoints"),
      },
      doCleanupConditionImmunityTemporaryHitPoints: {
        picks: {},
        handler: () =>
          appendSegment("doCleanupConditionImmunityTemporaryHitPoints"),
      },
      doStutterAfterTerminalSurface: {
        picks: {},
        handler: () => {},
      },
      step: { picks: {}, handler: () => {} },
    },
    getState: () => ({ route }),
  };
}

function createPublicMarkedDamageImmunityRouteSegments(): Record<
  MarkedDamageImmunityRouteAction,
  readonly BattleReducerRouteEvent[]
> {
  return {
    doAdmitMarkedDamageRider: observeMarkedRiderAdmissionRoute(),
    doProjectMarkedDamageRiderOnHit: observeMarkedRiderAttackHitRoute(),
    doOpenMarkedDamageRiderTransferAfterTargetDrop:
      observeMarkedRiderTransferAvailabilityRoute(),
    doTransferMarkedDamageRiderSameTurn:
      observeMarkedRiderSameTurnTransferRoute(),
    doTransferMarkedDamageRiderLaterTurn:
      observeMarkedRiderLaterTurnTransferRoute(),
    doAdmitTargetedAbilityCheckMarkedDamageRider:
      observeTargetedAbilityCheckMarkedRiderAdmissionRoute(),
    doProjectTargetedAbilityCheckRollMode:
      observeTargetedAbilityCheckRollModeProjectionRoute(),
    doCleanupTargetedAbilityCheckRollMode:
      observeTargetedAbilityCheckRollModeCleanupRoute(),
    doAdmitConditionImmunityTemporaryHitPoints:
      observeConditionImmunityTemporaryHitPointAdmissionRoute(),
    doProjectConditionImmunity: observeConditionImmunityProjectionRoute(),
    doGrantTurnStartTemporaryHitPoints:
      observeTurnStartTemporaryHitPointRoute(),
    doCleanupConditionImmunityTemporaryHitPoints:
      observeConditionImmunityTemporaryHitPointCleanupRoute(),
  };
}

function observeMarkedRiderAdmissionRoute(): readonly BattleReducerRouteEvent[] {
  return castHuntersMarkForRoute().routeEvents;
}

function observeMarkedRiderAttackHitRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHuntersMarkForRoute();
  const state = advanceMarkedDamageRoundToCasterTurn(cast.state);
  return markedDamageRiderRouteEvents(
    resolveMarkedDamageRiderAttack({
      state,
      damageGroups: [[4], [1]],
    }),
  ).filter(
    (event) =>
      event.kind !== "resolveBattleSubjectWithoutFill" &&
      event.owner !== "battleHitPointAndZeroHpLifecycle",
  );
}

function observeMarkedRiderTransferAvailabilityRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHuntersMarkForRoute();
  const state = advanceMarkedDamageRoundToCasterTurn(cast.state);
  return markedDamageRiderRouteEvents(
    resolveMarkedDamageRiderAttack({
      state,
      damageGroups: [[8], [6]],
    }),
  ).filter((event) => event.kind === "resolveBattleSubjectWithoutFill");
}

function observeMarkedRiderSameTurnTransferRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHuntersMarkForRoute();
  const state = advanceMarkedDamageRoundToCasterTurn(cast.state);
  const damaged = resolveMarkedDamageRiderAttack({
    state,
    damageGroups: [[8], [6]],
  });
  const transferAct = markedDamageTransferAct(damaged.state, huntersMarkUnitId);
  const transferTarget = requireHole(transferAct.initialHoles, "targetChoice");
  const transferred = resolveBattleSubject({
    state: damaged.state,
    subject: transferAct.subject,
    fills: [
      spellTargetFill(
        transferTarget,
        transferAct.subject.procedureRef,
        casterId,
        markedDamageTransferTargetId,
      ),
    ],
  });
  return markedDamageRiderRouteEvents(transferAct, transferred);
}

function observeMarkedRiderLaterTurnTransferRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHexForRoute();
  const state = advanceMarkedDamageRoundToCasterTurn(cast.state);
  const damaged = resolveMarkedDamageRiderAttack({
    state,
    damageGroups: [[8], [6]],
  });
  const advanced = advanceMarkedDamageRoundToCasterTurnWithRoute(damaged.state);
  const transferAct = markedDamageTransferAct(advanced.state, hexUnitId);
  const transferTarget = requireHole(transferAct.initialHoles, "targetChoice");
  const transferred = resolveBattleSubject({
    state: advanced.state,
    subject: transferAct.subject,
    fills: [
      spellTargetFill(
        transferTarget,
        transferAct.subject.procedureRef,
        casterId,
        markedDamageTransferTargetId,
      ),
    ],
  });
  return [
    ...advanced.routeEvents.filter(
      (event) =>
        event.kind === "resolveBattleSubjectWithoutFill" &&
        event.owner === "battleTurnBoundary",
    ),
    ...markedDamageRiderRouteEvents(transferAct, transferred),
  ];
}

function observeTargetedAbilityCheckMarkedRiderAdmissionRoute(): readonly BattleReducerRouteEvent[] {
  return castHexForRoute().routeEvents;
}

function observeTargetedAbilityCheckRollModeProjectionRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHexForRoute();
  const state = withHiddenCasterForSearch(
    requireResolvedResult(
      endTurn({ state: cast.state, actorId: casterId }),
      "Expected caster turn to end before Hex target Search.",
    ).state,
  );
  const searchAct = searchActForActor(state, targetId);
  const target = requireHole(searchAct.initialHoles, "targetChoice");
  const targetFill = targetChoiceFill(target, casterId);
  const awaitingCheck = resolveBattleSubject({
    state,
    subject: searchAct.subject,
    fills: [targetFill],
  });
  const check = requireResultHole(awaitingCheck, "abilityCheck");
  const resolved = resolveBattleSubject({
    state,
    subject: searchAct.subject,
    fills: [targetFill, abilityCheckFill(check, 12)],
  });
  return routeEventsFrom(searchAct, awaitingCheck, resolved);
}

function observeTargetedAbilityCheckRollModeCleanupRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHexForRoute();
  const endConcentration = endConcentrationAct(cast.state);
  const ended = resolveBattleSubject({
    state: cast.state,
    subject: endConcentration.subject,
    fills: [],
  });
  return markedDamageRiderRouteEvents(ended);
}

function observeConditionImmunityTemporaryHitPointAdmissionRoute(): readonly BattleReducerRouteEvent[] {
  return castHeroismForRoute({ frightenedBeforeCast: false }).routeEvents;
}

function observeConditionImmunityProjectionRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHeroismForRoute({ frightenedBeforeCast: true });
  const routeEvents = conditionImmunityTemporaryHitPointRouteEvents(
    ...cast.sources,
  );
  const conditionLifecycleIndex = routeEvents.findIndex(
    (event) =>
      event.kind === "resolveBattleSubjectWithoutFill" &&
      event.owner === "battleConditionLifecycle",
  );
  return conditionLifecycleIndex === -1
    ? []
    : routeEvents.slice(conditionLifecycleIndex);
}

function observeTurnStartTemporaryHitPointRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHeroismForRoute({ frightenedBeforeCast: false });
  const targetTurn = endTurn({
    state: cast.state,
    actorId: casterId,
  });
  const refreshed = endTurn({
    state: requireResolvedResult(
      targetTurn,
      "Expected Heroism caster turn to end before target turn.",
    ).state,
    actorId: targetId,
  });
  return conditionImmunityTemporaryHitPointRouteEvents(refreshed);
}

function observeConditionImmunityTemporaryHitPointCleanupRoute(): readonly BattleReducerRouteEvent[] {
  const cast = castHeroismForRoute({ frightenedBeforeCast: false });
  const endConcentration = endConcentrationAct(cast.state);
  const ended = resolveBattleSubject({
    state: cast.state,
    subject: endConcentration.subject,
    fills: [],
  });
  return conditionImmunityTemporaryHitPointRouteEvents(ended);
}

function castHuntersMarkForRoute(): {
  readonly state: BattleState;
  readonly routeEvents: readonly BattleReducerRouteEvent[];
} {
  const session = level1BuffMarkSmiteSession({
    preparedSpells: [spellRecord(huntersMarkUnitId)],
    sourceClassName: "ranger",
    targetKind: "statBlock",
    includeMarkedDamageTransferTarget: true,
  });
  const state = session.state;
  const act = publicBonusActionSpellAct(session, huntersMarkUnitId);
  const target = requireHole(act.initialHoles, "targetChoice");
  const cast = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      spellTargetFill(target, act.subject.procedureRef, casterId, targetId),
    ],
  });
  return {
    state: requireResolvedResult(
      cast,
      "Expected Hunter's Mark public cast route to resolve.",
    ).state,
    routeEvents: markedDamageRiderRouteEvents(act, cast),
  };
}

function castHexForRoute(): {
  readonly state: BattleState;
  readonly routeEvents: readonly BattleReducerRouteEvent[];
} {
  const session = level1BuffMarkSmiteSession({
    preparedSpells: [spellRecord(hexUnitId)],
    sourceClassName: "warlock",
    targetKind: "statBlock",
    includeMarkedDamageTransferTarget: true,
  });
  const state = session.state;
  const act = publicBonusActionSpellAct(session, hexUnitId);
  const target = requireHole(act.initialHoles, "targetChoice");
  const targetFill = spellTargetFill(
    target,
    act.subject.procedureRef,
    casterId,
    targetId,
  );
  const awaitingAbility = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [targetFill],
  });
  const ability = requireResultHole(awaitingAbility, "abilityChoice");
  const cast = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [targetFill, abilityChoiceFill(ability, "wis")],
  });
  return {
    state: requireResolvedResult(
      cast,
      "Expected Hex public cast route to resolve.",
    ).state,
    routeEvents: markedDamageRiderRouteEvents(act, awaitingAbility, cast),
  };
}

function castHeroismForRoute(input: {
  readonly frightenedBeforeCast: boolean;
}): {
  readonly state: BattleState;
  readonly sources: readonly RouteEventSource[];
  readonly routeEvents: readonly BattleReducerRouteEvent[];
} {
  const session = level1BuffMarkSmiteSession({
    preparedSpells: [spellRecord(heroismUnitId)],
  });
  const initial = session.state;
  const state = input.frightenedBeforeCast
    ? withFrightenedCaster(initial)
    : initial;
  const act = publicActionSpellAct(
    battleRuntimeSessionForTest({ ...session, state }),
    heroismUnitId,
  );
  const target = requireHole(act.initialHoles, "targetChoice");
  const cast = resolveBattleSubject({
    state,
    subject: act.subject,
    fills: [
      spellTargetFill(target, act.subject.procedureRef, casterId, casterId),
    ],
  });
  const sources = [act, cast] as const;
  return {
    state: requireResolvedResult(
      cast,
      "Expected Heroism public cast route to resolve.",
    ).state,
    sources,
    routeEvents: conditionImmunityTemporaryHitPointRouteEvents(...sources),
  };
}

function resolveMarkedDamageRiderAttack(input: {
  readonly state: BattleState;
  readonly damageGroups: readonly (readonly number[])[];
}): {
  readonly state: BattleState;
  readonly routeEvents: readonly BattleReducerRouteEvent[];
} {
  const hit = resolveLongswordHitWithAttackRoll({ state: input.state });
  const damage = requireDamageRollHole(requireNeedsHoles(hit.afterAttackRoll));
  const damageFill = damageRollFillWithGroups(damage, input.damageGroups);
  const baseFills = [hit.targetFill, hit.attackFill, damageFill] as const;
  let damaged = resolveBattleSubject({
    state: input.state,
    subject: hit.subject,
    fills: baseFills,
  });
  const routeEvents = [...hit.routeEvents, ...(damaged.routeEvents ?? [])];
  if (damaged.tag === "needsHoles") {
    const disposition = battleResolutionHolesForTest(damaged).find(
      (
        hole,
      ): hole is Extract<
        BattleHole,
        { readonly kind: "attackDamageDisposition" }
      > => hole.kind === "attackDamageDisposition",
    );
    if (disposition !== undefined) {
      damaged = resolveBattleSubject({
        state: input.state,
        subject: hit.subject,
        fills: [
          ...baseFills,
          attackDamageDispositionFill(disposition, { kind: "ordinaryDamage" }),
        ],
      });
      routeEvents.push(...(damaged.routeEvents ?? []));
    }
  }
  return {
    state: requireResolvedResult(
      damaged,
      "Expected marked damage rider attack route to resolve.",
    ).state,
    routeEvents,
  };
}

function withFrightenedCaster(state: BattleState): BattleState {
  const caster = state.combatants.get(casterId);
  if (caster === undefined) {
    throw new Error("Expected Heroism caster.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(casterId, {
      ...caster,
      standaloneConditions: KnockedOutConditionState(
        applyCondition(caster.standaloneConditions, "frightened"),
      ),
    }),
  };
}

function withHiddenCasterForSearch(state: BattleState): BattleState {
  const caster = state.combatants.get(casterId);
  if (caster === undefined) {
    throw new Error("Expected hidden Search target caster.");
  }
  return {
    ...state,
    combatants: new Map(state.combatants).set(casterId, {
      ...caster,
      hidden: { discoveryDc: difficultyClass(15) },
    }),
  };
}

function searchActForActor(state: BattleState, actorId: CombatantId) {
  const act = routedActs(state).find(
    (candidate) =>
      candidate.subject.tag === "action" &&
      candidate.subject.action === "search" &&
      candidate.subject.actorId === actorId,
  );
  if (act === undefined) {
    throw new Error("Expected public Search act for Hex ability-check route.");
  }
  return act;
}

function targetChoiceFill(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
  value: CombatantId,
): Extract<BattleFill, { readonly kind: "targetChoice" }> {
  return {
    kind: "targetChoice",
    holeId: hole.holeId,
    value,
  };
}

const publicConnectorRouteSubjects = [
  "afterHitSpell",
  "scalarBuffEffect",
  "weaponDamageRider",
  "spellHostedWeaponAttack",
  "heldWeaponActiveEffect",
  "markedDamageRiderEffect",
  "conditionImmunityTemporaryHitPointEffect",
] as const satisfies ReadonlyArray<
  Extract<BattleReducerRouteEvent, { readonly subject: string }>["subject"]
>;

function publicConnectorRouteProjection(
  route: readonly BattleReducerRouteEvent[],
): readonly BattleReducerRouteEvent[] {
  return route.filter(
    (event) =>
      event.kind === "startBattle" ||
      publicConnectorRouteSubjects.some(
        (subject) =>
          "subject" in event &&
          event.subject === subject &&
          (event.subject !== "heldWeaponActiveEffect" ||
            !(
              event.kind === "resolveBattleSubject" &&
              event.fill === "targetChoice"
            )),
      ),
  );
}

function conditionImmunityTemporaryHitPointRouteEvents(
  ...sources: readonly RouteEventSource[]
): readonly BattleReducerRouteEvent[] {
  return routeEventsFrom(...sources).filter(
    (event) =>
      "subject" in event &&
      event.subject === "conditionImmunityTemporaryHitPointEffect",
  );
}
