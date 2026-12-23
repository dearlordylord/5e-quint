// KERNEL-COVERAGE: parity-witness BATTLE.PERCEPTION.OBSERVER_SIGHT
// RAW trace:
// - .references/srd-5.2.1/spells.md#Conjure Woodland Beings: a creature you
//   can see in the Emanation makes the save.
// - .references/srd-5.2.1/rules-glossary.md: Blindsight, Truesight,
//   Darkvision, Tremorsense, Blinded, Invisible, Heavily Obscured.
// - .references/srd-5.2.1/classes.md: Devil's Sight.
// Each Quint step picks the caster's senses and conditions, the target's
// Invisibility, See Invisibility, Faerie Fire and the table's spatial facts;
// the driver casts Conjure Woodland Beings with them and triggers the target's
// save through the actual runtime command.
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, it } from "vitest";
import type { ObserverSightSpatialFacts } from "./battle-reducer/observer-sight.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  defineDriver,
  focusedMbtMaxSteps,
  mbtPickSchemas,
  mbtSpecPath,
  mbtTraceCount,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  run,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import {
  trigger,
  type CasterSightScenario,
} from "./conjure-woodland-beings-caster-sight.test-support.ts";

const CASTER_SIGHT_OUTCOMES = [
  "Init",
  "SaveOffered",
  "NotSeen",
  "NeedsCasterSightFacts",
  "TremorsenseOnly",
] as const;
type CasterSightOutcome = (typeof CASTER_SIGHT_OUTCOMES)[number];
type CasterSightProjection = { readonly outcome: CasterSightOutcome };

const ILLUMINATIONS = ["brightLight", "dimLight", "darkness"] as const;
const OBSCURERS = ["none", "magicalDarkness", "heavyObscurement"] as const;

const driverSchema = {
  init: {},
  doTrigger: {
    casterBlinded: mbtPickSchemas.bool,
    targetInvisible: mbtPickSchemas.bool,
    casterSeesInvisible: mbtPickSchemas.bool,
    targetInvisibilityDenied: mbtPickSchemas.bool,
    blindsightRange: mbtPickSchemas.int,
    truesightRange: mbtPickSchemas.int,
    darkvisionRange: mbtPickSchemas.int,
    normalSightInTheDarkRange: mbtPickSchemas.int,
    tremorsenseRange: mbtPickSchemas.int,
    hasSpatialFacts: mbtPickSchemas.bool,
    distanceFeet: mbtPickSchemas.int,
    totalCover: mbtPickSchemas.bool,
    hasSightLine: mbtPickSchemas.bool,
    illumination: mbtPickSchemas.stringLiteral(...ILLUMINATIONS),
    obscuredBy: mbtPickSchemas.stringLiteral(...OBSCURERS),
    sharedSurfaceContact: mbtPickSchemas.bool,
  },
  step: {},
} as const;

type TriggerPicks = {
  readonly casterBlinded: boolean;
  readonly targetInvisible: boolean;
  readonly casterSeesInvisible: boolean;
  readonly targetInvisibilityDenied: boolean;
  readonly blindsightRange: number;
  readonly truesightRange: number;
  readonly darkvisionRange: number;
  readonly normalSightInTheDarkRange: number;
  readonly tremorsenseRange: number;
  readonly hasSpatialFacts: boolean;
  readonly distanceFeet: number;
  readonly totalCover: boolean;
  readonly hasSightLine: boolean;
  readonly illumination: (typeof ILLUMINATIONS)[number];
  readonly obscuredBy: (typeof OBSCURERS)[number];
  readonly sharedSurfaceContact: boolean;
};

function scenarioFor(picks: TriggerPicks): CasterSightScenario {
  const senses = (
    [
      ["blindsight", picks.blindsightRange],
      ["truesight", picks.truesightRange],
      ["darkvision", picks.darkvisionRange],
      ["tremorsense", picks.tremorsenseRange],
    ] as const
  ).filter(([, range]) => range > 0);
  return {
    senses,
    ...(picks.normalSightInTheDarkRange > 0
      ? { normalSightInTheDarkFeet: picks.normalSightInTheDarkRange }
      : {}),
    casterBlinded: picks.casterBlinded,
    targetInvisible: picks.targetInvisible,
    casterSeesInvisible: picks.casterSeesInvisible,
    targetInvisibilityDenied: picks.targetInvisibilityDenied,
  };
}

function spatialFor(
  picks: TriggerPicks,
): ObserverSightSpatialFacts | undefined {
  if (!picks.hasSpatialFacts) return undefined;
  return {
    distanceFeet: movementFeet(picks.distanceFeet),
    cover: picks.totalCover ? "total" : "none",
    hasSightLine: picks.hasSightLine,
    illumination: picks.illumination,
    ...(picks.obscuredBy === "none" ? {} : { obscuredBy: picks.obscuredBy }),
    sharedSurfaceContact: picks.sharedSurfaceContact,
  };
}

/** The runtime's answer to the save trigger, in the model's words. */
function triggerOutcome(picks: TriggerPicks): CasterSightOutcome {
  const { result } = trigger(scenarioFor(picks), spatialFor(picks));
  if (result.tag === "needsHoles") {
    expect(result.envelope.frontier).toMatchObject({
      kind: "holes",
      holes: [expect.objectContaining({ kind: "savingThrowOutcome" })],
    });
    return "SaveOffered";
  }
  if (result.tag !== "invalid") throw new Error(JSON.stringify(result));
  if (/supply casterSightFacts/.test(result.message)) {
    return "NeedsCasterSightFacts";
  }
  if (/with Tremorsense/.test(result.message)) return "TremorsenseOnly";
  expect(result.message).toMatch(
    /cannot see this Emanation's save target|outside this Emanation|Total Cover/,
  );
  return "NotSeen";
}

function createCasterSightDriver() {
  return defineDriver(driverSchema, () => {
    let projection: CasterSightProjection = { outcome: "Init" };
    return {
      init: () => {
        projection = { outcome: "Init" };
      },
      doTrigger: (picks: TriggerPicks) => {
        projection = { outcome: triggerOutcome(picks) };
      },
      step: () => {},
      getState: () => projection,
    };
  });
}

function normalizeCasterSightQuintState(raw: unknown): CasterSightProjection {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const outcome = quintVariantTag(state["qOutcome"], "qOutcome");
  const known = CASTER_SIGHT_OUTCOMES.find((value) => value === outcome);
  if (known === undefined) {
    throw new Error(`Unknown caster sight outcome ${outcome}.`);
  }
  return { outcome: known };
}

const casterSightStateCheck = stateCheck(
  normalizeCasterSightQuintState,
  (runtime: CasterSightProjection, quint: CasterSightProjection) => {
    expect(runtime).toEqual(quint);
    return true;
  },
);

describe("Conjure Woodland Beings caster sight MBT parity", () => {
  it("offers the save exactly when the caster sees the target", () => {
    const picks: TriggerPicks = {
      casterBlinded: true,
      targetInvisible: true,
      casterSeesInvisible: false,
      targetInvisibilityDenied: false,
      blindsightRange: 30,
      truesightRange: 0,
      darkvisionRange: 0,
      normalSightInTheDarkRange: 0,
      tremorsenseRange: 0,
      hasSpatialFacts: true,
      distanceFeet: 10,
      totalCover: false,
      hasSightLine: false,
      illumination: "darkness",
      obscuredBy: "heavyObscurement",
      sharedSurfaceContact: false,
    };
    expect(triggerOutcome(picks)).toBe("SaveOffered");
    expect(triggerOutcome({ ...picks, distanceFeet: 35 })).toBe("NotSeen");
    expect(triggerOutcome({ ...picks, hasSpatialFacts: false })).toBe(
      "NeedsCasterSightFacts",
    );
    expect(
      triggerOutcome({
        ...picks,
        blindsightRange: 0,
        tremorsenseRange: 30,
        sharedSurfaceContact: true,
      }),
    ).toBe("TremorsenseOnly");
    expect(
      triggerOutcome({
        ...picks,
        casterBlinded: false,
        targetInvisible: false,
        blindsightRange: 0,
        normalSightInTheDarkRange: 60,
        hasSightLine: true,
        obscuredBy: "magicalDarkness",
      }),
    ).toBe("SaveOffered");
  });

  it(
    "matches the shared sight model against bounded random MBT traces",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-caster-sight.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createCasterSightDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(12),
        stateCheck: casterSightStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
