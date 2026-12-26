import { describe, expect, it } from "vitest";
import {
  battleReducerStartRouteEvent,
  type BattleReducerRouteEvent,
} from "./index.ts";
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
import {} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {
  type Level1BuffMarkSmiteSelectedIdentityAction,
  createLevel1BuffMarkSmiteSelectedIdentityRuntime,
  advanceMarkedDamageRoundToCasterTurn,
  markedDamageRiderRouteEvents,
} from "./level1-buff-mark-smite.test-support.ts";
import {
  observeMarkedRiderSameTurnTransferRoute,
  observeMarkedRiderLaterTurnTransferRoute,
  observeTargetedAbilityCheckRollModeProjectionRoute,
  observeTargetedAbilityCheckRollModeCleanupRoute,
  observeTurnStartTemporaryHitPointRoute,
  observeConditionImmunityTemporaryHitPointCleanupRoute,
  castHuntersMarkForRoute,
  resolveMarkedDamageRiderAttack,
  castHexForRoute,
  castHeroismForRoute,
  conditionImmunityTemporaryHitPointRouteEvents,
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

function observeTargetedAbilityCheckMarkedRiderAdmissionRoute(): readonly BattleReducerRouteEvent[] {
  return castHexForRoute().routeEvents;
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
