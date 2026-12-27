// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt unit-feature.druid-wild-shape-known-form
// KERNEL-COVERAGE: parity-witness BATTLE.FEATURE.WILD_SHAPE_FORM_LIFECYCLE
import { describe, expect, it } from "vitest";
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import {
  assertWitnessProtocolConsistentWithScenario,
  booleanField,
  decodeReducerRoute,
  decodeWitnessProtocolState,
  defineDriver,
  numberFromQuintInt,
  quintField,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  stateCheck,
  type ReducerRouteEvent,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import { battleReducerStartRouteEvent } from "./index.ts";
import {
  ACTIVE_FORMS,
  CREATURE_SIZES,
  type LastResult,
  type DruidWildShapeFormLifecycleProjection,
  ridingHorseId,
  catId,
  initialRuntimeState,
  assumeRidingHorse,
  reuseAsCat,
  dismissForm,
  beginNextTurn,
  applyIncapacitatedReversion,
  applyDeathReversion,
  resolveWildShapeSubjectWithRoute,
  dismissFormWithRoute,
  resolveIncapacitatedReversionWithRoute,
  resolveDeathReversionWithRoute,
  druidWildShapeFormProjection,
  literalField,
  beginNextTurnWithRoute,
} from "./druid-wild-shape-form-lifecycle.test-support.ts";

const DRUID_STATUSES = ["able", "incapacitated", "dead"] as const;

type DruidStatus = (typeof DRUID_STATUSES)[number];

const DRUID_WILD_SHAPE_FORM_LIFECYCLE_SCENARIO_OUTCOME_BY_TAG: Readonly<
  Record<string, LastResult>
> = {
  Init: "init",
  AssumedRidingHorse: "assumedRidingHorse",
  NextTurn: "nextTurn",
  ReusedCat: "reusedCat",
  Dismissed: "dismissed",
  FormIncapacitated: "incapacitated",
  FormDead: "dead",
} as const;

const driverSchema = {
  init: {},
  doAssumeRidingHorse: {},
  doBeginNextTurn: {},
  doReuseAsCat: {},
  doDismissForm: {},
  doIncapacitatedReversion: {},
  doDeathReversion: {},
  doStutter: {},
} as const;

function createDruidWildShapeFormLifecycleDriver() {
  return defineDriver(driverSchema, () => {
    let state = initialRuntimeState();
    return {
      init: () => {
        state = initialRuntimeState();
      },
      doAssumeRidingHorse: () => {
        state = assumeRidingHorse(state);
      },
      doBeginNextTurn: () => {
        state = beginNextTurn(state);
      },
      doReuseAsCat: () => {
        state = reuseAsCat(state);
      },
      doDismissForm: () => {
        state = dismissForm(state);
      },
      doIncapacitatedReversion: () => {
        state = applyIncapacitatedReversion(state);
      },
      doDeathReversion: () => {
        state = applyDeathReversion(state);
      },
      doStutter: () => {},
      getState: () => druidWildShapeFormProjection(state),
    };
  });
}

const druidWildShapeFormStateCheck = stateCheck(
  normalizeDruidWildShapeFormQuintState,
  compareDruidWildShapeFormStates,
);

describe("Druid Wild Shape form lifecycle MBT traces", () => {
  it(
    "matches the focused form lifecycle against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-druid-wild-shape-form-lifecycle.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createDruidWildShapeFormLifecycleDriver(),
        maxSteps: 5,
        stateCheck: druidWildShapeFormStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

type DruidWildShapeFormLifecycleRouteProjection = {
  readonly route: readonly ReducerRouteEvent[];
};

const druidWildShapeFormLifecycleRouteDriverSchema = {
  init: {},
  doAssumeForm: {},
  doBeginNextTurn: {},
  doReuseForm: {},
  doDismissForm: {},
  doIncapacitatedReversion: {},
  doDeathReversion: {},
  doStutter: {},
} as const;

describe("Druid Wild Shape form lifecycle route MBT", () => {
  it(
    "routes active form lifecycle through durable battle owners",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-druid-wild-shape-form-lifecycle.route.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createDruidWildShapeFormLifecycleRouteDriver(),
        maxSteps: 6,
        stateCheck: druidWildShapeFormLifecycleRouteStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});

function createDruidWildShapeFormLifecycleRouteDriver() {
  return defineDriver<
    typeof druidWildShapeFormLifecycleRouteDriverSchema,
    DruidWildShapeFormLifecycleRouteProjection
  >(druidWildShapeFormLifecycleRouteDriverSchema, () => {
    let state = initialRuntimeState();
    let route: readonly ReducerRouteEvent[] = [];

    function reset(): void {
      state = initialRuntimeState();
      route = [battleReducerStartRouteEvent()];
    }

    reset();

    return {
      init: reset,
      doAssumeForm: () => {
        const replay = resolveWildShapeSubjectWithRoute(
          state,
          ridingHorseId,
          "assumedRidingHorse",
        );
        state = replay.state;
        route = [
          ...route,
          ...activeFormLifecycleRouteEvents(replay.routeEvents),
        ];
      },
      doBeginNextTurn: () => {
        const replay = beginNextTurnWithRoute(state);
        state = replay.state;
        route = [
          ...route,
          ...activeFormLifecycleRouteEvents(replay.routeEvents),
        ];
      },
      doReuseForm: () => {
        const replay = resolveWildShapeSubjectWithRoute(
          state,
          catId,
          "reusedCat",
        );
        state = replay.state;
        route = [
          ...route,
          ...activeFormLifecycleRouteEvents(replay.routeEvents),
        ];
      },
      doDismissForm: () => {
        const replay = dismissFormWithRoute(state);
        state = replay.state;
        route = [
          ...route,
          ...activeFormLifecycleRouteEvents(replay.routeEvents),
        ];
      },
      doIncapacitatedReversion: () => {
        const replay = resolveIncapacitatedReversionWithRoute(state);
        state = replay.state;
        route = [
          ...route,
          ...activeFormLifecycleRouteEvents(replay.routeEvents),
        ];
      },
      doDeathReversion: () => {
        const replay = resolveDeathReversionWithRoute(state);
        state = replay.state;
        route = [
          ...route,
          ...activeFormLifecycleRouteEvents(replay.routeEvents),
        ];
      },
      doStutter: () => {},
      getState: () => ({ route }),
    };
  });
}

const druidWildShapeFormLifecycleRouteStateCheck = stateCheck(
  normalizeDruidWildShapeFormLifecycleRouteQuintState,
  compareDruidWildShapeFormLifecycleRouteStates,
);

function normalizeDruidWildShapeFormLifecycleRouteQuintState(
  raw: unknown,
): DruidWildShapeFormLifecycleRouteProjection {
  const state = quintStateRecord(raw);
  return {
    route: decodeReducerRoute(quintField(state, "qRoute")),
  };
}

function compareDruidWildShapeFormLifecycleRouteStates(
  spec: DruidWildShapeFormLifecycleRouteProjection,
  impl: DruidWildShapeFormLifecycleRouteProjection,
): boolean {
  expect(impl).toEqual(spec);
  return true;
}

function activeFormLifecycleRouteEvents(
  events: readonly ReducerRouteEvent[],
): readonly ReducerRouteEvent[] {
  return events.filter(
    (event) => "subject" in event && event.subject === "activeFormLifecycle",
  );
}

function normalizeDruidWildShapeFormQuintState(
  raw: unknown,
): DruidWildShapeFormLifecycleProjection {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const protocol = decodeWitnessProtocolState({
    state,
    protocolField: "protocol",
    noInvalidReason: "",
    decodeHole: druidWildShapeUnexpectedHole,
  });
  if (protocol.holes.length !== 0) {
    throw new Error("Expected Druid Wild Shape witness holes to be empty.");
  }
  const scenarioResult = wildShapeLastResult(state["qScenarioOutcome"]);
  assertWitnessProtocolConsistentWithScenario({
    label: "Druid Wild Shape form lifecycle",
    scenarioOutcome: scenarioResult,
    protocol,
  });
  return {
    activeForm: literalField(state["qActiveForm"], ACTIVE_FORMS),
    bonusActionAvailable: booleanField(state, "qBonusActionAvailable"),
    usesRemaining: numberFromQuintInt(
      state["qUsesRemaining"],
      "qUsesRemaining",
    ),
    tempHp: numberFromQuintInt(state["qTempHp"], "qTempHp"),
    armorClass: numberFromQuintInt(state["qArmorClass"], "qArmorClass"),
    creatureSize: literalField(state["qCreatureSize"], CREATURE_SIZES),
    speedFeet: numberFromQuintInt(state["qSpeedFeet"], "qSpeedFeet"),
    shoveDc: numberFromQuintInt(state["qShoveDc"], "qShoveDc"),
    spellAvailable: booleanField(state, "qSpellAvailable"),
    activeFormEffectCount: numberFromQuintInt(
      state["qActiveFormEffectCount"],
      "qActiveFormEffectCount",
    ),
    mergedEquipmentCount: numberFromQuintInt(
      state["qMergedEquipmentCount"],
      "qMergedEquipmentCount",
    ),
    druidAlive: druidStatusIsAlive(
      literalField(state["qDruidStatus"], DRUID_STATUSES),
    ),
    lastResult: scenarioResult,
  };
}

function druidWildShapeUnexpectedHole(raw: unknown): never {
  throw new Error(`Unexpected Druid Wild Shape witness hole ${String(raw)}.`);
}

function druidStatusIsAlive(status: DruidStatus): boolean {
  return status !== "dead";
}

function compareDruidWildShapeFormStates(
  spec: DruidWildShapeFormLifecycleProjection,
  impl: DruidWildShapeFormLifecycleProjection,
): boolean {
  try {
    expect(impl).toEqual(spec);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(
        `${error.message}\n${JSON.stringify({ spec, impl }, null, 2)}`,
      );
    }
    throw error;
  }
  return true;
}

function wildShapeLastResult(raw: unknown): LastResult {
  const tag = quintVariantTag(raw, "qScenarioOutcome");
  const value = DRUID_WILD_SHAPE_FORM_LIFECYCLE_SCENARIO_OUTCOME_BY_TAG[tag];
  if (value !== undefined) {
    return value;
  }
  throw new Error(
    `Expected Quint scenario outcome variant qScenarioOutcome, got ${tag}.`,
  );
}
