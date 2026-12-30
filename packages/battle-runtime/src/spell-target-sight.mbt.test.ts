// KERNEL-COVERAGE: parity-witness BATTLE.PERCEPTION.OBSERVER_SIGHT
// RAW trace:
// - .references/srd-5.2.1/spells.md#Magic Missile: "a creature of your choice
//   that you can see within range".
// - .references/srd-5.2.1/rules-glossary.md: Invisible, Blinded, Blindsight,
//   Truesight, Darkvision, Heavily Obscured, Cover.
// Each Quint step picks what the caster and the target are and have, and what
// the table says of the two; the driver reads the battle's offer of Magic
// Missile and answers its question with the darts on that target.
import {
  MBT_TEST_TIMEOUT_MS,
  mbtSpecPath,
  runMbt,
} from "@dnd/shared/mbt-runner";
import { elapsedTimeTicks } from "@dnd/shared-algebras/elapsed-time-algebra";
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, it } from "vitest";
import {
  battleProcedureExecutionRefForTest,
  spellTargetAllocationFill,
} from "./battle-runtime.test-support.ts";
import {
  defineDriver,
  mbtPickSchemas,
  quintRecordField,
  quintStateRecord,
  quintVariantTag,
  quintVariantValue,
  stateCheck,
} from "./battle-runtime-mbt-driver-kit.test-support.ts";
import type { ObserverSightLineFacts } from "./battle-reducer/observer-sight.ts";
import {
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  senseFeature,
  withEffect,
} from "./conjure-woodland-beings-caster-sight.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import {
  battleActSpellPresentation,
  combatantId,
  discoverBattleActs,
  type BattleRuntimeSession,
} from "./index.ts";
import {
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";

const OFFERS = [
  "NotOffered",
  "OfferedFactsRequired",
  "OfferedFactsOptional",
] as const;
const ANSWERS = [
  "NotAsked",
  "Accepted",
  "AsksForFacts",
  "NotSeen",
  "OutOfReach",
] as const;
type Offer = (typeof OFFERS)[number];
type Answer = (typeof ANSWERS)[number];
type Projection =
  | { readonly outcome: "Init" }
  | {
      readonly outcome: "Chosen";
      readonly offer: Offer;
      readonly answer: Answer;
    };

/** What lies between the two, or the light at the target. */
const VIEWS = {
  plain: { hasSightLine: true, illumination: "brightLight" },
  wall: { hasSightLine: false, illumination: "brightLight" },
  dimLight: { hasSightLine: true, illumination: "dimLight" },
  darkness: { hasSightLine: true, illumination: "darkness" },
  magicalDarkness: {
    hasSightLine: true,
    illumination: "brightLight",
    obscuredBy: "magicalDarkness",
  },
  heavyObscurement: {
    hasSightLine: true,
    illumination: "brightLight",
    obscuredBy: "heavyObscurement",
  },
} satisfies Readonly<Record<string, ObserverSightLineFacts>>;
type View = keyof typeof VIEWS;

const driverSchema = {
  init: {},
  doChooseTarget: {
    casterBlinded: mbtPickSchemas.bool,
    targetInvisible: mbtPickSchemas.bool,
    casterSeesInvisible: mbtPickSchemas.bool,
    targetInvisibilityDenied: mbtPickSchemas.bool,
    blindsightRange: mbtPickSchemas.int,
    truesightRange: mbtPickSchemas.int,
    darkvisionRange: mbtPickSchemas.int,
    hasSpatialFacts: mbtPickSchemas.bool,
    distanceFeet: mbtPickSchemas.int,
    totalCover: mbtPickSchemas.bool,
    view: mbtPickSchemas.stringLiteral(
      "plain",
      "wall",
      "dimLight",
      "darkness",
      "magicalDarkness",
      "heavyObscurement",
    ),
  },
} as const;

type Picks = {
  readonly casterBlinded: boolean;
  readonly targetInvisible: boolean;
  readonly casterSeesInvisible: boolean;
  readonly targetInvisibilityDenied: boolean;
  readonly blindsightRange: number;
  readonly truesightRange: number;
  readonly darkvisionRange: number;
  readonly hasSpatialFacts: boolean;
  readonly distanceFeet: number;
  readonly totalCover: boolean;
  readonly view: View;
};

/** The battle in which the picks hold, on the caster's turn. */
function battleOf(picks: Picks): BattleRuntimeSession {
  const senses = (
    [
      ["blindsight", picks.blindsightRange],
      ["truesight", picks.truesightRange],
      ["darkvision", picks.darkvisionRange],
    ] as const
  ).filter(([, range]) => range > 0);
  const session = spellBattle({
    preparedSpells: [spellRecord("magic_missile")],
    spellSlots: [{ spellLevel: 1, count: 1 }],
    extraTargetIds: [combatantId("spell-target-sight-bystander")],
    casterConditions: picks.casterBlinded ? ["blinded"] : [],
    targetConditions: picks.targetInvisible ? ["invisible"] : [],
    casterUnitRefs: senses.map(([sense, range]) => ({
      unit: senseFeature(sense, range),
      supportProfiles: [],
    })),
  });
  const control = {
    sourceProcedureRef: battleProcedureExecutionRefForTest("sight-control"),
    sourceCombatantId: spellCasterId,
    expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(10) },
  } as const;
  const seeing = picks.casterSeesInvisible
    ? withEffect(session.state, spellCasterId, {
        ...control,
        kind: "seeInvisibleAndEthereal",
      })
    : session.state;
  const state = picks.targetInvisibilityDenied
    ? withEffect(seeing, spellTargetId, {
        ...control,
        kind: "invisibleBenefitDenied",
      })
    : seeing;
  return battleRuntimeSessionForTest({ state, context: session.context });
}

function chosenTarget(picks: Picks): Projection {
  const session = battleOf(picks);
  const act = discoverBattleActs(session).find(
    (candidate) =>
      candidate.subject.tag === "actionSpell" &&
      candidate.subject.mode.tag === "cast" &&
      battleActSpellPresentation(candidate)?.invocation.spellId ===
        "magic_missile",
  );
  const question = act?.initialHoles.find(
    (hole) => hole.kind === "spellTargetAllocation",
  );
  if (
    act === undefined ||
    question === undefined ||
    !question.choices.includes(spellTargetId)
  )
    return { outcome: "Chosen", offer: "NotOffered", answer: "NotAsked" };
  const required =
    question.targetSightRequest?.sightFactsRequiredFor.includes(spellTargetId);
  if (required === undefined)
    throw new Error("The question doesn't ask what the caster sees.");
  const darts = spellTargetAllocationFill(
    question,
    [{ targetId: spellTargetId, count: question.allocationCount }],
    spellCasterId,
  );
  const result = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: {
      kind: "ordinarySubject",
      subject: act.subject,
      fills: [
        picks.hasSpatialFacts
          ? {
              ...darts,
              spatialFacts: darts.spatialFacts.map((fact) =>
                fact.kind === "spellTarget"
                  ? {
                      ...fact,
                      distanceFeet: movementFeet(picks.distanceFeet),
                      cover: picks.totalCover ? "total" : "none",
                      targetSightFacts: VIEWS[picks.view],
                    }
                  : fact,
              ),
            }
          : darts,
      ],
    },
  });
  return {
    outcome: "Chosen",
    offer: required ? "OfferedFactsRequired" : "OfferedFactsOptional",
    answer: answerOf(result, picks),
  };
}

function answerOf(
  result: BattleRuntimeTransactionResult,
  picks: Picks,
): Answer {
  if (result.tag === "needsHoles") {
    expect(result.resolution.envelope.frontier).toMatchObject({
      kind: "holes",
      holes: [expect.objectContaining({ kind: "rolledDice" })],
    });
    return "Accepted";
  }
  if (result.tag !== "invalid") throw new Error(result.tag);
  const { message } = result.resolution;
  if (/supply distanceFeet and targetSightFacts/.test(message))
    return "AsksForFacts";
  if (/Total Cover|past the spell's supported range/.test(message))
    return "OutOfReach";
  // A target that is both unseen and out of reach is refused for its sight.
  expect(message).toMatch(/can't see/);
  return picks.totalCover || picks.distanceFeet > 120
    ? "OutOfReach"
    : "NotSeen";
}

const oneOf = <Value extends string>(
  values: readonly Value[],
  tag: string,
): Value => {
  const known = values.find((value) => value === tag);
  if (known === undefined) throw new Error(`Unknown model value ${tag}.`);
  return known;
};

function normalizeQuintState(raw: unknown): Projection {
  const outcome = quintRecordField(quintStateRecord(raw), "qState")["qOutcome"];
  if (quintVariantTag(outcome, "qOutcome") === "Init")
    return { outcome: "Init" };
  const chosen = quintStateRecord(
    quintVariantValue(outcome, "Chosen", "qOutcome"),
  );
  return {
    outcome: "Chosen",
    offer: oneOf(OFFERS, quintVariantTag(chosen["offer"], "offer")),
    answer: oneOf(ANSWERS, quintVariantTag(chosen["answer"], "answer")),
  };
}

const PLAIN: Picks = {
  casterBlinded: false,
  targetInvisible: false,
  casterSeesInvisible: false,
  targetInvisibilityDenied: false,
  blindsightRange: 0,
  truesightRange: 0,
  darkvisionRange: 0,
  hasSpatialFacts: false,
  distanceFeet: 30,
  totalCover: false,
  view: "plain",
};

describe("spell target sight MBT parity", () => {
  it("offers and takes the target exactly when its caster sees it", () => {
    const chosen = (picks: Partial<Picks>) => {
      const projection = chosenTarget({ ...PLAIN, ...picks });
      return projection.outcome === "Init"
        ? []
        : [projection.offer, projection.answer];
    };
    expect(chosen({})).toEqual(["OfferedFactsOptional", "Accepted"]);
    expect(chosen({ targetInvisible: true })).toEqual([
      "NotOffered",
      "NotAsked",
    ]);
    expect(
      chosen({ targetInvisible: true, targetInvisibilityDenied: true }),
    ).toEqual(["OfferedFactsOptional", "Accepted"]);
    expect(
      chosen({ targetInvisible: true, casterSeesInvisible: true }),
    ).toEqual(["OfferedFactsOptional", "Accepted"]);
    expect(chosen({ targetInvisible: true, truesightRange: 30 })).toEqual([
      "OfferedFactsRequired",
      "AsksForFacts",
    ]);
    expect(chosen({ hasSpatialFacts: true, view: "heavyObscurement" })).toEqual(
      ["OfferedFactsOptional", "NotSeen"],
    );
    expect(chosen({ hasSpatialFacts: true, distanceFeet: 125 })).toEqual([
      "OfferedFactsOptional",
      "OutOfReach",
    ]);
  });

  it(
    "matches the shared sight model against bounded random MBT traces",
    async () => {
      await runMbt({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-spell-target-sight.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: defineDriver(driverSchema, () => {
          let projection: Projection = { outcome: "Init" };
          return {
            init: () => {
              projection = { outcome: "Init" };
            },
            doChooseTarget: (picks: Picks) => {
              projection = chosenTarget(picks);
            },
            getState: () => projection,
          };
        }),
        // Each step is a battle of its own: enough of them to meet a target in
        // plain view past the range.
        maxSteps: 60,
        stateCheck: stateCheck(
          normalizeQuintState,
          (runtime: Projection, quint: Projection) => {
            expect(runtime).toEqual(quint);
            return true;
          },
        ),
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
