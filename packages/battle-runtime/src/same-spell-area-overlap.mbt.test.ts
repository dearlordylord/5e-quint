// KERNEL-COVERAGE: parity-witness BATTLE.SPELL_EFFECTS.SAME_SPELL_AREA_OVERLAP
// RAW trace: .references/srd-5.2.1/spells.md#Combining Spell Effects: castings
// of the same spell don't combine; the most potent applies, the most recent
// when equally potent.
// Each Quint step picks two castings (Conjure Woodland Beings at level 4 or 5,
// then Conjure Woodland Beings or Spirit Guardians at level 4 or 5), which one
// the saver ends its turn in, the table's fact about the other area, and
// whether the other casting already made it save this turn. The driver casts
// them through the runtime and triggers the save through the actual command.
import { NEAR } from "./conjure-woodland-beings-caster-sight.test-support.ts";
import { describe, expect, it } from "vitest";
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
  afterFailedSave,
  castings,
  failedSave,
  firstCasterId,
  membership,
  saveSubject,
  secondCasterId,
  type OverlapSlotLevel,
} from "./same-spell-area-overlap.test-support.ts";

const OVERLAP_OUTCOMES = [
  "Init",
  "SaveOffered",
  "Outranked",
  "SavedAgainstRival",
  "NeedsFacts",
  "UnknownFact",
] as const;
type OverlapOutcome = (typeof OVERLAP_OUTCOMES)[number];
type OverlapProjection = { readonly outcome: OverlapOutcome };

const FACTS = ["none", "holds", "outside", "unseen"] as const;

const driverSchema = {
  init: {},
  doTrigger: {
    firstLevel: mbtPickSchemas.int,
    secondLevel: mbtPickSchemas.int,
    sameSpell: mbtPickSchemas.bool,
    triggerSecond: mbtPickSchemas.bool,
    fact: mbtPickSchemas.stringLiteral(...FACTS),
    priorOtherSave: mbtPickSchemas.bool,
  },
  step: {},
} as const;

type TriggerPicks = {
  readonly firstLevel: number;
  readonly secondLevel: number;
  readonly sameSpell: boolean;
  readonly triggerSecond: boolean;
  readonly fact: (typeof FACTS)[number];
  readonly priorOtherSave: boolean;
};

function slotLevel(level: number): OverlapSlotLevel {
  if (level !== 4 && level !== 5) throw new Error(`Unexpected level ${level}.`);
  return level;
}

/** The runtime's answer to the save trigger, in the model's words. */
function triggerOutcome(picks: TriggerPicks): OverlapOutcome {
  const { state: start } = castings(
    ["conjure_woodland_beings", slotLevel(picks.firstLevel)],
    [
      picks.sameSpell ? "conjure_woodland_beings" : "spirit_guardians",
      slotLevel(picks.secondLevel),
    ],
  );
  const [triggered, other] = picks.triggerSecond
    ? [secondCasterId, firstCasterId]
    : [firstCasterId, secondCasterId];
  // The other casting first, while the triggered area doesn't hold the saver.
  const state = picks.priorOtherSave
    ? afterFailedSave(
        start,
        saveSubject(
          start,
          other,
          picks.sameSpell ? membership(start, [[triggered, false]]) : undefined,
        ),
      )
    : start;
  const facts =
    picks.fact === "none"
      ? undefined
      : picks.fact === "unseen"
        ? membership(state, [[other, true]]).map((entry) => ({
            ...entry,
            casterSightFacts: {
              ...NEAR,
              obscuredBy: "heavyObscurement" as const,
            },
          }))
        : membership(state, [[other, picks.fact === "holds"]]);
  const result = failedSave(state, saveSubject(state, triggered, facts));
  if (result.tag === "resolved") return "SaveOffered";
  if (result.tag !== "invalid") throw new Error(result.tag);
  const known: readonly (readonly [RegExp, OverlapOutcome])[] = [
    [/more potent, or as potent and more recent/, "Outranked"],
    [/already saved this turn against another casting/, "SavedAgainstRival"],
    [/supply sameSpellAreaMembership/, "NeedsFacts"],
    [/isn't another casting of this spell/, "UnknownFact"],
  ];
  const outcome = known.find(([pattern]) => pattern.test(result.message));
  if (outcome === undefined) throw new Error(result.message);
  return outcome[1];
}

function createOverlapDriver() {
  return defineDriver(driverSchema, () => {
    let projection: OverlapProjection = { outcome: "Init" };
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

function normalizeOverlapQuintState(raw: unknown): OverlapProjection {
  const state = quintRecordField(quintStateRecord(raw), "qState");
  const outcome = quintVariantTag(state["qOutcome"], "qOutcome");
  const known = OVERLAP_OUTCOMES.find((value) => value === outcome);
  if (known === undefined)
    throw new Error(`Unknown overlap outcome ${outcome}.`);
  return { outcome: known };
}

const overlapStateCheck = stateCheck(
  normalizeOverlapQuintState,
  (runtime: OverlapProjection, quint: OverlapProjection) => {
    expect(runtime).toEqual(quint);
    return true;
  },
);

describe("same-spell area overlap MBT parity", () => {
  it("offers the save exactly when the triggered casting applies", () => {
    const picks: TriggerPicks = {
      firstLevel: 5,
      secondLevel: 4,
      sameSpell: true,
      triggerSecond: true,
      fact: "holds",
      priorOtherSave: false,
    };
    expect(triggerOutcome(picks)).toBe("Outranked");
    expect(triggerOutcome({ ...picks, triggerSecond: false })).toBe(
      "SaveOffered",
    );
    expect(triggerOutcome({ ...picks, fact: "unseen" })).toBe("SaveOffered");
    expect(triggerOutcome({ ...picks, fact: "outside" })).toBe("SaveOffered");
    expect(triggerOutcome({ ...picks, fact: "none" })).toBe("NeedsFacts");
    expect(
      triggerOutcome({ ...picks, triggerSecond: false, priorOtherSave: true }),
    ).toBe("SavedAgainstRival");
    expect(triggerOutcome({ ...picks, sameSpell: false })).toBe("UnknownFact");
  });

  it(
    "matches the overlap model against bounded random MBT traces",
    async () => {
      await run({
        spec: mbtSpecPath(
          import.meta.dirname,
          "battle-runtime-same-spell-area-overlap.mbt.qnt",
        ),
        init: "init",
        step: "step",
        driver: createOverlapDriver(),
        backend: "typescript",
        nTraces: mbtTraceCount(),
        maxSteps: focusedMbtMaxSteps(12),
        stateCheck: overlapStateCheck,
      });
    },
    MBT_TEST_TIMEOUT_MS,
  );
});
