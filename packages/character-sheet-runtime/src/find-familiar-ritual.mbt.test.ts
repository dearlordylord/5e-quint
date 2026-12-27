import path from "node:path";
// RAW-COVERAGE: verification-owner:focused-mbt RAW-WIZARD-FIND-FAMILIAR-RITUAL-PROGRESS-001
// KERNEL-COVERAGE: parity-witness SHEET.SPELLBOOK_RITUAL.RETAINED_CASTING_PROGRESS
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt character-sheet.find-familiar-ritual-progress
import {
  elapsedTimeTicks,
  parsePositiveElapsedTimeTicks,
} from "@dnd/shared/elapsed-time";
import { unitId } from "@dnd/shared/game-facts";
import { spellSlotLevel } from "@dnd/shared/types";
import {
  buildStatBlockCatalog,
  srdStatBlockCollection,
} from "@dnd/surface/surface/stat-block-catalog";
import { MBT_TEST_TIMEOUT_MS, runMbt } from "@dnd/shared/mbt-runner";
import { defineDriver, stateCheck } from "@firfi/quint-connect";
import { Match, Result } from "effect";
import { expect, test } from "vitest";
import { characterSheetCompanion } from "./companions.ts";
import { parseCharacterSheetRetainedCompanionId } from "./sheet-types.ts";
import {
  advanceFindFamiliarRitual,
  characterSheetFindFamiliarRitualContract,
  findFamiliarRitualGeneration,
  interruptFindFamiliarRitual,
  restoreFindFamiliarRitual,
  startFindFamiliarRitual,
  type FindFamiliarRitualIssue,
  type RetainedFindFamiliarRitual,
} from "./find-familiar-ritual.ts";
import {
  characterSheetSpellSlots,
  spendCharacterSheetSpellSlot,
} from "./spell-slots.ts";
import {
  requireSuccess,
  spellbookRitualSheet,
  unitLibrary,
} from "./test-support.test-support.ts";

const actions = {
  init: {},
  start: {},
  advanceOne: {},
  advanceToLastTick: {},
  overshoot: {},
  finishEarly: {},
  missingComponents: {},
  finishWithoutPlacement: {},
  finish: {},
  interrupt: {},
  staleElapsed: {},
  staleAttempt: {},
  replayFinish: {},
  restore: {},
} as const;

const wizard = unitId("class_wizard");
type Interval = Parameters<typeof advanceFindFamiliarRitual>[1];
type Finish = Extract<Interval, { kind: "completion" }>;
type Cursor = Interval["expected"];

function createFixture() {
  const catalog = buildStatBlockCatalog({
    collections: [srdStatBlockCollection],
  });
  if (catalog.tag !== "ok")
    throw new Error("Expected the SRD Stat Block catalog.");
  const companionId = requireSuccess(
    parseCharacterSheetRetainedCompanionId("companion:ritual-mbt"),
  );
  const effect = {
    companionId,
    selectedForm: { tag: "normalNamedForm", formId: "cat" },
    creatureTypeOverrideChoiceId: "fey",
  } as const;
  const wizardSheet = spellbookRitualSheet({
    characterIdText: "character:ritual-mbt",
    spellbook: ["find_familiar"],
  });
  const spendSlot = (sheet: typeof wizardSheet) =>
    requireSuccess(
      spendCharacterSheetSpellSlot({
        sheet,
        spellLevel: spellSlotLevel(1),
        spellSlotSource: undefined,
      }),
    );
  const sheet = spendSlot(spendSlot(wizardSheet));
  const { requiredElapsedTicks } = requireSuccess(
    characterSheetFindFamiliarRitualContract({ sheet, unitLibrary }),
  );
  expect(requiredElapsedTicks).toBe(700);
  return {
    sheet,
    unitLibrary,
    statBlockCatalog: catalog.catalog,
    effect,
  };
}

function ritualDriver(fixture: ReturnType<typeof createFixture>) {
  return defineDriver(actions, () => {
    let sheet = fixture.sheet;
    let casting: RetainedFindFamiliarRitual | undefined;
    let firstCursor: Cursor | undefined;
    let settledRequest: Finish | undefined;
    let settlements = 0;
    let lastTransition = "initial";
    const initialCompanion = characterSheetCompanion(fixture.sheet);
    const initialSlots = characterSheetSpellSlots(fixture.sheet);
    const owner = () => ({
      ...fixture,
      sheet,
      ...(casting === undefined ? {} : { casting }),
    });
    const cursor = () => {
      const progress = casting?.active?.progress;
      if (progress === undefined)
        throw new Error("Expected a pending Ritual cursor.");
      return progress;
    };
    const remaining = () => {
      const { elapsed, requiredElapsedTicks } = cursor();
      return requiredElapsedTicks - elapsed;
    };
    const interval = (ticks: number, expected: Cursor = cursor()) =>
      ({
        expected,
        ticks: requireSuccess(parsePositiveElapsedTimeTicks(ticks)),
        readingSpellbookForSource: wizard,
        keptConcentration: true,
        tookRequiredMagicActions: true,
        suppliedVerbalAndSomaticComponents: true,
        burningIncenseValueGp: 10,
      }) as const;
    const finishRequest = (ticks: number): Finish => ({
      ...interval(ticks),
      kind: "completion",
      tableConsumedBurningIncense: true,
      placement: { unoccupied: true, feetFromCaster: 10 },
    });
    const advance = (
      request: Interval,
      expectedIssue?: FindFamiliarRitualIssue,
    ) => {
      const result = advanceFindFamiliarRitual(owner(), request);
      if (expectedIssue !== undefined) {
        expect(Result.isFailure(result) ? result.failure : result).toEqual(
          expectedIssue,
        );
        lastTransition = "rejected";
        return;
      }
      const outcome = requireSuccess(result);
      casting = outcome.casting;
      lastTransition = outcome.tag;
      Match.value(outcome).pipe(
        Match.discriminator("tag")("casting", () => {}),
        Match.discriminator("tag")("interrupted", () => {}),
        Match.discriminator("tag")(
          "settled",
          ({ sheet: settledSheet, companionId }) => {
            if (request.kind !== "completion")
              throw new Error("Expected settlement from a completion request.");
            expect(companionId).toBe(fixture.effect.companionId);
            settlements += 1;
            sheet = settledSheet;
            settledRequest = request;
          },
        ),
        Match.exhaustive,
      );
    };
    const staleProgress = {
      tag: "staleRitualProgress",
      message: "Find Familiar Ritual progress is stale.",
    } as const satisfies FindFamiliarRitualIssue;

    return {
      init: () => {
        sheet = fixture.sheet;
        casting = undefined;
        firstCursor = undefined;
        settledRequest = undefined;
        settlements = 0;
        lastTransition = "initial";
      },
      start: () => {
        casting = requireSuccess(
          startFindFamiliarRitual(owner(), {
            expectedGeneration: findFamiliarRitualGeneration(casting),
            effect: fixture.effect,
            table: {
              readingSpellbookForSource: wizard,
              concentrationEstablished: true,
              verbalAndSomaticComponentsAvailable: true,
              burningIncenseValueGp: 10,
            },
          }),
        );
        firstCursor ??= cursor();
        lastTransition = "started";
      },
      advanceOne: () => advance({ ...interval(1), kind: "continuousCasting" }),
      advanceToLastTick: () =>
        advance({ ...interval(remaining() - 1), kind: "continuousCasting" }),
      overshoot: () =>
        advance(finishRequest(remaining() + 1), {
          tag: "characterSheetIssue",
          message:
            "Find Familiar Ritual elapsed time must fit its remaining casting duration.",
        }),
      finishEarly: () =>
        advance(finishRequest(1), {
          tag: "characterSheetIssue",
          message: "Find Familiar Ritual is not yet ready to finish.",
        }),
      missingComponents: () =>
        advance(
          {
            ...interval(1),
            kind: "continuousCasting",
            burningIncenseValueGp: 9,
          },
          {
            tag: "characterSheetIssue",
            message:
              "Find Familiar Ritual elapsed time requires maintained Concentration, its components and spellbook, and continuous Magic actions.",
          },
        ),
      finishWithoutPlacement: () => {
        advance(
          {
            ...interval(remaining()),
            kind: "completion",
            tableConsumedBurningIncense: true,
          },
          {
            tag: "characterSheetIssue",
            message:
              "Find Familiar Ritual manifestation needs an unoccupied space within 10 feet.",
          },
        );
      },
      finish: () => advance(finishRequest(remaining())),
      interrupt: () => {
        casting = requireSuccess(
          interruptFindFamiliarRitual(owner(), {
            expected: cursor(),
            cause: "concentrationBroken",
          }),
        );
        lastTransition = "interrupted";
      },
      staleElapsed: () => {
        const startCursor = { ...cursor(), elapsed: elapsedTimeTicks(0) };
        advance(
          { ...finishRequest(remaining()), expected: startCursor },
          staleProgress,
        );
      },
      staleAttempt: () => {
        if (firstCursor === undefined)
          throw new Error("Expected the first Ritual cursor.");
        advance(
          { ...finishRequest(remaining()), expected: firstCursor },
          staleProgress,
        );
      },
      replayFinish: () => {
        if (settledRequest === undefined)
          throw new Error("Expected a completed Ritual request.");
        advance(settledRequest, staleProgress);
      },
      restore: () => {
        if (casting === undefined)
          throw new Error("Expected a retained Ritual.");
        casting = requireSuccess(restoreFindFamiliarRitual(owner(), casting));
        lastTransition = "restored";
      },
      getState: () => {
        const progress = casting?.active?.progress;
        const slots = characterSheetSpellSlots(sheet);
        const slot = slots?.find(({ spellLevel }) => spellLevel === 1);
        if (slot === undefined)
          throw new Error("Expected a first-level Spell Slot pool.");
        expect(slots).toEqual(initialSlots);
        if (progress !== undefined) {
          expect(progress.casterId).toBe(sheet.characterId);
          expect(progress.ordinal).toBe(
            findFamiliarRitualGeneration(casting) - 1,
          );
        }
        const companion = characterSheetCompanion(sheet);
        if (settlements === 0) expect(companion).toEqual(initialCompanion);
        else
          expect(companion).toMatchObject({
            tag: "retainedOneAtATime",
            companion: { companionId: fixture.effect.companionId },
          });
        return {
          progress:
            progress === undefined
              ? undefined
              : {
                  elapsed: progress.elapsed,
                  required: progress.requiredElapsedTicks,
                },
          nextOrdinal: Number(findFamiliarRitualGeneration(casting)),
          settlements,
          lastTransition,
          slotExpended: Number(slot.expended),
        };
      },
    };
  });
}

function record(raw: unknown): Readonly<Record<string, unknown>> {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw))
    throw new Error("Expected a Quint record.");
  return Object.fromEntries(Object.entries(raw));
}

function integer(raw: unknown): number {
  const value = typeof raw === "bigint" ? Number(raw) : raw;
  if (typeof value !== "number" || !Number.isSafeInteger(value))
    throw new Error("Expected a safe Quint integer.");
  return value;
}

function projectQuint(raw: unknown) {
  const state = record(record(raw)["qState"]);
  const progress = record(state["progress"]);
  const transition = state["lastTransition"];
  if (typeof transition !== "string")
    throw new Error("Expected a Quint transition label.");
  const pending = Match.value(progress["tag"]).pipe(
    Match.when("RitualIdle", () => undefined),
    Match.when("RitualCasting", () => {
      const value = record(progress["value"]);
      return {
        elapsed: integer(value["elapsed"]),
        required: integer(value["required"]),
      };
    }),
    Match.orElse(() => {
      throw new Error("Expected Quint Ritual progress.");
    }),
  );
  return {
    progress: pending,
    nextOrdinal: integer(state["nextOrdinal"]),
    settlements: integer(state["settlements"]),
    lastTransition: transition,
    slotExpended: integer(state["slotExpended"]),
  };
}

test(
  "replays randomized Find Familiar Ritual progress",
  async () => {
    await runMbt({
      spec: path.resolve(
        import.meta.dirname,
        "../character-sheet-find-familiar-ritual.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: ritualDriver(createFixture()),
      maxSteps: 12,
      stateCheck: stateCheck(projectQuint, (spec, impl) => {
        expect(impl).toEqual(spec);
        return true;
      }),
    });
  },
  MBT_TEST_TIMEOUT_MS,
);

test.each([
  {
    step: "boundaryStep",
    maxSteps: 7,
    expected: [
      "started",
      "rejected",
      "casting",
      "restored",
      "rejected",
      "settled",
      "rejected",
    ],
  },
  {
    step: "earlyStep",
    maxSteps: 5,
    expected: ["started", "rejected", "casting", "rejected", "rejected"],
  },
  {
    step: "restartStep",
    maxSteps: 7,
    expected: [
      "started",
      "casting",
      "interrupted",
      "started",
      "rejected",
      "settled",
      "rejected",
    ],
  },
] as const)(
  "replays Find Familiar Ritual progress with $step",
  async ({ step, maxSteps, expected }) => {
    const traces: string[][] = [];
    await runMbt({
      spec: path.resolve(
        import.meta.dirname,
        "../character-sheet-find-familiar-ritual.mbt.qnt",
      ),
      init: "init",
      step,
      driver: ritualDriver(createFixture()),
      maxSteps,
      needsAllSteps: true,
      stateCheck: stateCheck(projectQuint, (spec, impl) => {
        expect(impl).toEqual(spec);
        if (impl.lastTransition === "initial") traces.push([]);
        else traces.at(-1)?.push(impl.lastTransition);
        return true;
      }),
    });
    expect(traces).not.toEqual([]);
    for (const transitions of traces) expect(transitions).toEqual(expected);
  },
  MBT_TEST_TIMEOUT_MS,
);
