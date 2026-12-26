import {} from "./battle-runtime.test-support.ts";
import { describe, expect, it } from "vitest";
import { battleReducerStartRouteEvent } from "./index.ts";
import {} from "./battle-act-composition.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  decodeReducerRoute,
  defineDriver,
  focusedMbtMaxSteps,
  mbtSpecPath,
  mbtTraceCount,
  quintField,
  quintStateRecord,
  quintVariantTag,
  run,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {} from "./unit-profile-admission-creature-fixture.test-support.ts";
import {} from "./unit-profile-admission-spell-fill.test-support.ts";
import {
  attackerId,
  resolveWardedFlamingSphereRamDamage,
  wardedFlamingSphereRamState,
  sanctuaryWard,
} from "./sanctuary-ward.test-support.ts";
import {
  type SanctuaryRouteProjection,
  observeWardCreationRoute,
  observeDirectAttackLostRoute,
  observeDirectSpellSuccessfulSaveRoute,
  observeLegalReplacementTargetRoute,
  observeIllegalReplacementTargetRoute,
  observeAreaEffectExclusionRoute,
  observeAttackRollEarlyEndRoute,
  observeSpellCastEarlyEndRoute,
  routeProjection,
  requirePublicRouteEvents,
  sanctuaryRouteSurfaceByTag,
} from "./sanctuary-ward.test-support.ts";

const sanctuaryRouteDriverSchema = {
  init: {},
  doCastSanctuaryWardCreation: {},
  doInterdictDirectAttackFailedSaveLoss: {},
  doInterdictDirectSpellSuccessfulSavePassThrough: {},
  doRetargetDirectAttackToLegalReplacement: {},
  doRejectIllegalReplacementTarget: {},
  doExcludeAreaEffectFromInterdiction: {},
  doEndWardOnWardedAttackRoll: {},
  doEndWardOnWardedSpellCast: {},
  doEndWardOnWardedDamageDealt: {},
  step: {},
} as const;

const sanctuaryRouteStateCheck = stateCheck(
  normalizeSanctuaryRouteQuintState,
  (spec: SanctuaryRouteProjection, impl: SanctuaryRouteProjection) => {
    expect(withSortedHoles(impl)).toEqual(withSortedHoles(spec));
    return true;
  },
);

describe("Sanctuary selected identity public reducer route replay", () => {
  it(
    "observes copied warded-target interdiction qRoute through public reducer entrypoints",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-sanctuary-selected-identity.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createSanctuaryRouteReplayDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(1),
        stateCheck: sanctuaryRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function createSanctuaryRouteReplayDriver() {
  return defineDriver(sanctuaryRouteDriverSchema, () => {
    let projection = initialSanctuaryRouteProjection();
    return {
      init: () => {
        projection = initialSanctuaryRouteProjection();
      },
      doCastSanctuaryWardCreation: () => {
        projection = observeWardCreationRoute();
      },
      doInterdictDirectAttackFailedSaveLoss: () => {
        projection = observeDirectAttackLostRoute();
      },
      doInterdictDirectSpellSuccessfulSavePassThrough: () => {
        projection = observeDirectSpellSuccessfulSaveRoute();
      },
      doRetargetDirectAttackToLegalReplacement: () => {
        projection = observeLegalReplacementTargetRoute();
      },
      doRejectIllegalReplacementTarget: () => {
        projection = observeIllegalReplacementTargetRoute();
      },
      doExcludeAreaEffectFromInterdiction: () => {
        projection = observeAreaEffectExclusionRoute();
      },
      doEndWardOnWardedAttackRoll: () => {
        projection = observeAttackRollEarlyEndRoute();
      },
      doEndWardOnWardedSpellCast: () => {
        projection = observeSpellCastEarlyEndRoute();
      },
      doEndWardOnWardedDamageDealt: () => {
        projection = observeDamageEarlyEndRoute();
      },
      step: () => {},
      getState: () => projection,
    };
  });
}

// Quint keeps the holes of a route event in a set, which has no order.
function withSortedHoles(
  projection: SanctuaryRouteProjection,
): SanctuaryRouteProjection {
  return {
    ...projection,
    route: projection.route.map((event) =>
      "holes" in event ? { ...event, holes: [...event.holes].sort() } : event,
    ),
  };
}

function initialSanctuaryRouteProjection(): SanctuaryRouteProjection {
  return {
    surface: "fresh",
    route: [battleReducerStartRouteEvent()],
  };
}

function observeDamageEarlyEndRoute(): SanctuaryRouteProjection {
  const afterDamage = resolveWardedFlamingSphereRamDamage(
    wardedFlamingSphereRamState(),
  );
  if (sanctuaryWard(afterDamage.state, attackerId) !== undefined) {
    throw new Error(
      "Expected damage dealt by warded creature to end Sanctuary.",
    );
  }
  return routeProjection("wardedDamageEarlyEnd", [
    battleReducerStartRouteEvent(),
    ...requirePublicRouteEvents(
      afterDamage.routeEvents,
      "Sanctuary damage early end",
    ),
  ]);
}

function normalizeSanctuaryRouteQuintState(
  raw: unknown,
): SanctuaryRouteProjection {
  const state = quintStateRecord(raw);
  const tag = quintVariantTag(quintField(state, "qSurface"));
  if (!isSanctuaryRouteSurfaceTag(tag)) {
    throw new Error(`Unknown Sanctuary route surface ${tag}.`);
  }
  const surface = sanctuaryRouteSurfaceByTag[tag];
  return {
    surface,
    route: decodeReducerRoute(quintField(state, "qRoute")),
  };
}

function isSanctuaryRouteSurfaceTag(
  tag: string,
): tag is keyof typeof sanctuaryRouteSurfaceByTag {
  return tag in sanctuaryRouteSurfaceByTag;
}
