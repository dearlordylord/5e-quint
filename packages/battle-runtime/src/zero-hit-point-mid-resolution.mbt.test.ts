// The table also runs as an ordinary test in zero-hit-point-mid-resolution.test.ts.
// The one-step replay stays because no other Quint replay witnesses this
// obligation; a model with one step for each beam would replace it.
// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.ZERO_HIT_POINT_MID_RESOLUTION
import { describe, expect, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  assertWitnessProtocolConsistentWithScenario,
  booleanField,
  decodeReducerRoute,
  decodeWitnessProtocolState,
  defineDriver,
  focusedMbtMaxSteps,
  mbtSpecPath,
  mbtTraceCount,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantMappedValue,
  quintVariantTag,
  run,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { battleReducerStartRouteEvent } from "./index.ts";
import {
  type ZeroHitPointMidResolutionScenario,
  createZeroHitPointMidResolutionDriver,
  observeZeroHitPointMidResolutionPublicRoute,
  type ZeroHitPointRouteProjection,
  type ZeroHitPointMidResolutionProjection,
  zeroHitPointRouteSurfaceByTag,
} from "./zero-hit-point-mid-resolution.test-support.ts";

const scenarioByQuintTag = {
  Init: "init",
  SpellAttackSequenceResolved: "spellAttackSequenceResolved",
} as const satisfies Readonly<
  Record<string, ZeroHitPointMidResolutionScenario>
>;

const scenarioByTag: Readonly<
  Record<string, ZeroHitPointMidResolutionScenario>
> = scenarioByQuintTag;

type ZeroHitPointMidResolutionHole = "zeroHitPointMidResolution";

const routeDriverSchema = {
  init: {},
  doResolveEldritchBlast: {},
  step: {},
} as const;

const zeroHitPointMidResolutionStateCheck = stateCheck(
  normalizeZeroHitPointMidResolutionQuintState,
  compareZeroHitPointMidResolutionStates,
);

const zeroHitPointRouteStateCheck = stateCheck(
  normalizeZeroHitPointRouteQuintState,
  compareZeroHitPointRouteStates,
);

describe("zero-Hit-Point mid-resolution MBT parity", () => {
  it(
    "matches focused zero-Hit-Point mid-resolution traces against Quint",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-zero-hit-point-mid-resolution.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createZeroHitPointMidResolutionDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(1),
        stateCheck: zeroHitPointMidResolutionStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );

  it(
    "observes the copied zero-Hit-Point qRoute through public reducer entrypoints",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-zero-hit-point-mid-resolution.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createZeroHitPointRouteReplayDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(1),
        stateCheck: zeroHitPointRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function createZeroHitPointRouteReplayDriver() {
  return defineDriver(routeDriverSchema, () => {
    let projection = initialZeroHitPointRouteProjection();
    return {
      init: () => {
        projection = initialZeroHitPointRouteProjection();
      },
      doResolveEldritchBlast: () => {
        projection = observeZeroHitPointMidResolutionPublicRoute();
      },
      step: () => {},
      getState: () => projection,
    };
  });
}

function initialZeroHitPointRouteProjection(): ZeroHitPointRouteProjection {
  return {
    surface: "fresh",
    route: [battleReducerStartRouteEvent()],
  };
}

function normalizeZeroHitPointMidResolutionQuintState(
  raw: unknown,
): ZeroHitPointMidResolutionProjection {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const scenario = zeroHitPointMidResolutionScenario(state["qScenario"]);
  const protocol = decodeWitnessProtocolState({
    state,
    protocolField: "protocol",
    noInvalidReason: "",
    decodeHole: zeroHitPointMidResolutionHole,
  });
  assertWitnessProtocolConsistentWithScenario({
    label: "zero-Hit-Point mid-resolution",
    scenarioOutcome: scenario,
    protocol,
  });
  return {
    scenario,
    sourceHp: numberFromQuintInt(state["qSourceHp"], "qSourceHp"),
    sourceUnconscious: booleanField(state, "qSourceUnconscious"),
    sourceConcentrating: booleanField(state, "qSourceConcentrating"),
    shieldOfFaithPresent: booleanField(state, "qShieldOfFaithPresent"),
    protectedTargetHp: numberFromQuintInt(
      state["qProtectedTargetHp"],
      "qProtectedTargetHp",
    ),
    sourceDamage: numberFromQuintInt(state["qSourceDamage"], "qSourceDamage"),
    protectedTargetDamage: numberFromQuintInt(
      state["qProtectedTargetDamage"],
      "qProtectedTargetDamage",
    ),
    protectedTargetDamageIfShieldOfFaithRemained: numberFromQuintInt(
      state["qProtectedTargetDamageIfShieldOfFaithRemained"],
      "qProtectedTargetDamageIfShieldOfFaithRemained",
    ),
    zeroHpAppliedBeforeSecondBeam: booleanField(
      state,
      "qZeroHpAppliedBeforeSecondBeam",
    ),
    teardownBeforeSecondBeam: booleanField(state, "qTeardownBeforeSecondBeam"),
    remainderUsedPostTeardownState: booleanField(
      state,
      "qRemainderUsedPostTeardownState",
    ),
  };
}

function normalizeZeroHitPointRouteQuintState(
  raw: unknown,
): ZeroHitPointRouteProjection {
  const state = quintStateRecord(raw);
  return {
    surface: quintVariantMappedValue(
      quintField(state, "qSurface"),
      "qSurface",
      zeroHitPointRouteSurfaceByTag,
      "zero-Hit-Point route surface",
    ),
    route: decodeReducerRoute(quintField(state, "qRoute")),
  };
}

function zeroHitPointMidResolutionScenario(
  raw: unknown,
): ZeroHitPointMidResolutionScenario {
  const tag = quintVariantTag(raw, "qScenario");
  const scenario = scenarioByTag[tag];
  if (scenario !== undefined) {
    return scenario;
  }
  throw new Error(`Unexpected zero-Hit-Point scenario ${tag}.`);
}

function zeroHitPointMidResolutionHole(
  raw: unknown,
): ZeroHitPointMidResolutionHole {
  const tag = quintVariantTag(raw, "zero-Hit-Point witness hole");
  if (tag === "ZeroHitPointMidResolution") {
    return "zeroHitPointMidResolution";
  }
  throw new Error(`Unexpected zero-Hit-Point witness hole ${tag}.`);
}

function compareZeroHitPointMidResolutionStates(
  runtime: ZeroHitPointMidResolutionProjection,
  quint: ZeroHitPointMidResolutionProjection,
): boolean {
  expect(runtime).toStrictEqual(quint);
  return true;
}

function compareZeroHitPointRouteStates(
  runtime: ZeroHitPointRouteProjection,
  quint: ZeroHitPointRouteProjection,
): boolean {
  expect(runtime).toStrictEqual(quint);
  return true;
}
