// KERNEL-COVERAGE: parity-witness BATTLE.PERCEPTION.OBSERVER_SIGHT
// RAW trace:
// - .references/srd-5.2.1/rules-glossary.md: Blindsight, Truesight,
//   Darkvision, Tremorsense, Blinded, Invisible, Unconscious.
// - .references/srd-5.2.1/character-origins.md: Stonecunning.
// - .references/srd-5.2.1/classes.md#Devil's Sight
// - .references/srd-5.2.1/spells.md: See Invisibility, Blur.
// - .references/srd-5.2.1/playing-the-game.md#Vision and Light
// Each Quint step picks one observer, target and set of table facts; the
// driver puts them to the runtime's shared decision and compares every answer.
// The facts are built directly, since no battle sets up an Ethereal target or
// Devil's Sight yet; caster-sight.mbt.test.ts drives the decision in a battle.
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, it } from "vitest";
import {
  resolveObserverLineOfSight,
  resolveObserverLocation,
  resolveObserverSight,
  resolveObserverSightBy,
  type BattleObserverSense,
  type ObserverSightFacts,
} from "./battle-reducer/observer-sight.ts";
import {
  MBT_TEST_TIMEOUT_MS,
  defineDriver,
  focusedMbtMaxSteps,
  mbtPickSchemas,
  mbtSpecPath,
  mbtTraceCount,
  quintField,
  quintRecordField,
  quintSet,
  quintStateRecord,
  quintVariantMappedValue,
  quintVariantTag,
  quintVariantValue,
  run,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";

/** One answer in the runtime's words, with the means of sight in order. */
type Answer = { readonly tag: string; readonly means?: readonly string[] };
type SightAnswers = {
  readonly sight: Answer;
  readonly sightByBlurBypass: Answer;
  readonly lineOfSight: Answer;
  readonly location: Answer;
};
type SightProjection = SightAnswers | "Init";

const driverSchema = {
  init: {},
  doDecide: {
    observerCondition: mbtPickSchemas.stringLiteral(
      "none",
      "blinded",
      "unconscious",
    ),
    targetConcealment: mbtPickSchemas.stringLiteral(
      "none",
      "hidden",
      "invisible",
      "ethereal",
    ),
    observerSeesInvisibleAndEthereal: mbtPickSchemas.bool,
    blindsightRange: mbtPickSchemas.int,
    truesightRange: mbtPickSchemas.int,
    darkvisionRange: mbtPickSchemas.int,
    darkvisionUnimpededByMagicalDarkness: mbtPickSchemas.bool,
    normalSightInTheDarkRange: mbtPickSchemas.int,
    tremorsenseRange: mbtPickSchemas.int,
    stoneTremorsenseRange: mbtPickSchemas.int,
    hasSpatialFacts: mbtPickSchemas.bool,
    distanceFeet: mbtPickSchemas.int,
    totalCover: mbtPickSchemas.bool,
    hasSightLine: mbtPickSchemas.bool,
    illumination: mbtPickSchemas.stringLiteral(
      "brightLight",
      "dimLight",
      "darkness",
    ),
    obscuredBy: mbtPickSchemas.stringLiteral(
      "none",
      "magicalDarkness",
      "heavyObscurement",
    ),
    sharedSurfaceContact: mbtPickSchemas.bool,
    observerTouchingStone: mbtPickSchemas.bool,
  },
  step: {},
} as const;

type DecidePicks = {
  readonly observerCondition: "none" | "blinded" | "unconscious";
  readonly targetConcealment: "none" | "hidden" | "invisible" | "ethereal";
  readonly observerSeesInvisibleAndEthereal: boolean;
  readonly blindsightRange: number;
  readonly truesightRange: number;
  readonly darkvisionRange: number;
  readonly darkvisionUnimpededByMagicalDarkness: boolean;
  readonly normalSightInTheDarkRange: number;
  readonly tremorsenseRange: number;
  readonly stoneTremorsenseRange: number;
  readonly hasSpatialFacts: boolean;
  readonly distanceFeet: number;
  readonly totalCover: boolean;
  readonly hasSightLine: boolean;
  readonly illumination: "brightLight" | "dimLight" | "darkness";
  readonly obscuredBy: "none" | "magicalDarkness" | "heavyObscurement";
  readonly sharedSurfaceContact: boolean;
  readonly observerTouchingStone: boolean;
};

function sensesFor(picks: DecidePicks): readonly BattleObserverSense[] {
  const senses: readonly BattleObserverSense[] = [
    { kind: "blindsight", rangeFeet: picks.blindsightRange },
    { kind: "truesight", rangeFeet: picks.truesightRange },
    {
      kind: "darkvision",
      rangeFeet: picks.darkvisionRange,
      ...(picks.darkvisionUnimpededByMagicalDarkness
        ? { qualifier: "unimpeded_by_magical_darkness" as const }
        : {}),
    },
    {
      kind: "normalSightInTheDark",
      rangeFeet: picks.normalSightInTheDarkRange,
    },
    { kind: "tremorsense", rangeFeet: picks.tremorsenseRange },
    {
      kind: "tremorsense",
      rangeFeet: picks.stoneTremorsenseRange,
      requiresContactWith: "stone",
    },
  ];
  return senses.filter((sense) => sense.rangeFeet > 0);
}

function factsFor(picks: DecidePicks): ObserverSightFacts {
  return {
    observerBlinded: picks.observerCondition === "blinded",
    observerUnconscious: picks.observerCondition === "unconscious",
    targetHidden: picks.targetConcealment === "hidden",
    targetInvisible: picks.targetConcealment === "invisible",
    targetEthereal: picks.targetConcealment === "ethereal",
    observerSeesInvisibleAndEthereal: picks.observerSeesInvisibleAndEthereal,
    senses: sensesFor(picks),
    spatial: picks.hasSpatialFacts
      ? {
          distanceFeet: movementFeet(picks.distanceFeet),
          cover: picks.totalCover ? "total" : "none",
          hasSightLine: picks.hasSightLine,
          illumination: picks.illumination,
          ...(picks.obscuredBy === "none"
            ? {}
            : { obscuredBy: picks.obscuredBy }),
          sharedSurfaceContact: picks.sharedSurfaceContact,
          observerTouchingStone: picks.observerTouchingStone,
        }
      : undefined,
  };
}

function inOrder(answer: Answer): Answer {
  return answer.means === undefined
    ? answer
    : { ...answer, means: [...answer.means].sort() };
}

function runtimeAnswers(facts: ObserverSightFacts): SightAnswers {
  return {
    sight: inOrder(resolveObserverSight(facts)),
    sightByBlurBypass: inOrder(
      resolveObserverSightBy(facts, ["blindsight", "truesight"]),
    ),
    lineOfSight: resolveObserverLineOfSight(facts),
    location: inOrder(resolveObserverLocation(facts)),
  };
}

const ANSWER_TAGS = {
  Sees: "sees",
  DoesNotSee: "doesNotSee",
  NeedsSpatialFacts: "needsSpatialFacts",
  WithinLineOfSight: "withinLineOfSight",
  OutOfLineOfSight: "outOfLineOfSight",
  LineOfSightNeedsSpatialFacts: "needsSpatialFacts",
  LocatedBySight: "bySight",
  LocatedByTremorsense: "byTremorsense",
  NotLocated: "notLocated",
  LocationNeedsSpatialFacts: "needsSpatialFacts",
} as const;

function quintAnswer(raw: unknown, field: string): Answer {
  const tag = quintVariantMappedValue(raw, field, ANSWER_TAGS, "sight answer");
  if (tag !== "sees" && tag !== "bySight") return { tag };
  const means = quintSet(
    quintVariantValue(raw, quintVariantTag(raw, field), field),
    field,
  );
  return inOrder({ tag, means: means.map(String) });
}

function createObserverSightDriver() {
  return defineDriver(driverSchema, () => {
    let projection: SightProjection = "Init";
    return {
      init: () => {
        projection = "Init";
      },
      doDecide: (picks: DecidePicks) => {
        projection = runtimeAnswers(factsFor(picks));
      },
      step: () => {},
      getState: () => projection,
    };
  });
}

function normalizeObserverSightQuintState(raw: unknown): SightProjection {
  const answers = quintField(
    quintRecordField(quintStateRecord(raw), "qState"),
    "qAnswers",
  );
  if (quintVariantTag(answers, "qAnswers") === "Init") return "Init";
  const values = quintStateRecord(
    quintVariantValue(answers, "Answers", "qAnswers"),
  );
  const answer = (field: keyof SightAnswers) =>
    quintAnswer(quintField(values, field), field);
  return {
    sight: answer("sight"),
    sightByBlurBypass: answer("sightByBlurBypass"),
    lineOfSight: answer("lineOfSight"),
    location: answer("location"),
  };
}

const observerSightStateCheck = stateCheck(
  normalizeObserverSightQuintState,
  (runtime: SightProjection, quint: SightProjection) => {
    expect(runtime).toEqual(quint);
    return true;
  },
);

describe("observer sight decision MBT parity", () => {
  it(
    "answers every sight question as the shared model does",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-observer-sight-decision.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createObserverSightDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        // Every trace has the full length and no invariant is searched for, so
        // sampling more traces than are replayed only costs time.
        maxSamples: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(40),
        stateCheck: observerSightStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
