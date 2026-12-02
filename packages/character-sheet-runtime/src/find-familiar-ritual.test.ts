// RAW-COVERAGE: verification-owner:runtime-test RAW-WIZARD-FIND-FAMILIAR-RITUAL-PROGRESS-001
// KERNEL-COVERAGE: parity-witness SHEET.SPELLBOOK_RITUAL.RETAINED_CASTING_PROGRESS
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.find-familiar-ritual-progress
import { spellSlotLevel } from "@dnd/shared/types";
import { spendCharacterSheetSpellSlot } from "./spell-slots.ts";
import { unitId } from "@dnd/shared/game-facts";
import { parsePositiveElapsedTimeTicks } from "@dnd/shared/elapsed-time";
import {
  buildStatBlockCatalog,
  srdStatBlockCollection,
} from "@dnd/surface/surface/stat-block-catalog";
import { Option, Result } from "effect";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import { expect, test } from "vitest";
import {
  advanceFindFamiliarRitual,
  characterSheetFindFamiliarRitualContract,
  findFamiliarRitualGeneration,
  interruptFindFamiliarRitual,
  reconcileFindFamiliarRitualConcentration,
  restoreFindFamiliarRitual,
  startFindFamiliarRitual,
} from "./find-familiar-ritual.ts";
import {
  characterSheetCompanion,
  characterSheetSpellSlots,
  parseCharacterSheetRetainedCompanionId,
} from "./index.ts";
import {
  requireSuccess,
  spellbookRitualSheet,
  unitLibrary,
} from "./test-support.test-support.ts";

test("a Wizard's unprepared Find Familiar Ritual requires 700 accepted ticks and settles once", () => {
  const unspentSheet = spellbookRitualSheet({
    characterIdText: "character:ritual",
    spellbook: ["find_familiar"],
  });
  const firstSlotSpent = requireSuccess(
    spendCharacterSheetSpellSlot({
      sheet: unspentSheet,
      spellLevel: spellSlotLevel(1),
      spellSlotSource: undefined,
    }),
  );
  const sheet = requireSuccess(
    spendCharacterSheetSpellSlot({
      sheet: firstSlotSpent,
      spellLevel: spellSlotLevel(1),
      spellSlotSource: undefined,
    }),
  );
  expect(characterSheetSpellSlots(sheet)).toMatchObject([
    { count: 2, expended: 2 },
  ]);
  const catalog = buildStatBlockCatalog({
    collections: [srdStatBlockCollection],
  });
  if (catalog.tag !== "ok")
    throw new Error("Expected the SRD Stat Block catalog.");
  const owner = { sheet, unitLibrary, statBlockCatalog: catalog.catalog };
  const wizard = unitId("class_wizard");
  const effect = {
    companionId: requireSuccess(
      parseCharacterSheetRetainedCompanionId("companion:ritual"),
    ),
    selectedForm: { tag: "normalNamedForm", formId: "cat" },
    creatureTypeOverrideChoiceId: "fey",
  } as const;
  const start = {
    expectedGeneration: findFamiliarRitualGeneration(),
    effect,
    table: {
      readingSpellbookForSource: wizard,
      concentrationEstablished: true,
      verbalAndSomaticComponentsAvailable: true,
      burningIncenseValueGp: 10,
    },
  } as const;
  expect(
    Result.isFailure(
      startFindFamiliarRitual(owner, {
        ...start,
        table: { ...start.table, burningIncenseValueGp: 9 },
      }),
    ),
  ).toBe(true);
  for (const value of [false, undefined]) {
    for (const table of [
      { ...start.table, concentrationEstablished: value },
      { ...start.table, verbalAndSomaticComponentsAvailable: value },
    ]) {
      expect(
        startFindFamiliarRitual(owner, {
          ...start,
          // @ts-expect-error Exercise a missing or false affirmative start fact from JavaScript.
          table,
        }),
      ).toMatchObject({
        failure: { message: expect.stringContaining("needs Concentration") },
      });
    }
  }
  expect(
    requireSuccess(characterSheetFindFamiliarRitualContract(owner)),
  ).toEqual({
    spellId: unitId("find_familiar"),
    spellcastingSourceUnitId: wizard,
    requiredElapsedTicks: 700,
  });
  const withoutSpellbookAccess = {
    ...owner,
    sheet: spellbookRitualSheet({
      characterIdText: "character:without-familiar",
      spellbook: ["alarm"],
    }),
  };
  expect(
    characterSheetFindFamiliarRitualContract(withoutSpellbookAccess),
  ).toMatchObject({
    _tag: "Failure",
    failure: { message: expect.stringMatching(/spellbook/i) },
  });
  expect(startFindFamiliarRitual(withoutSpellbookAccess, start)).toEqual(
    characterSheetFindFamiliarRitualContract(withoutSpellbookAccess),
  );
  const casting = requireSuccess(startFindFamiliarRitual(owner, start));
  expect(
    startFindFamiliarRitual(
      { ...owner, casting },
      {
        ...start,
        expectedGeneration: findFamiliarRitualGeneration(casting),
      },
    ),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      message: "The caster already has an active Find Familiar Ritual.",
    },
  });
  const initial = casting.active?.progress;
  expect(initial?.elapsed).toBe(0);
  if (initial === undefined) throw new Error("Expected initial progress.");
  const interval = {
    expected: initial,
    ticks: requireSuccess(parsePositiveElapsedTimeTicks(699)),
    readingSpellbookForSource: wizard,
    keptConcentration: true,
    tookRequiredMagicActions: true,
    suppliedVerbalAndSomaticComponents: true,
    burningIncenseValueGp: 10,
  } as const;
  const continuousInterval = {
    ...interval,
    kind: "continuousCasting",
  } as const;
  for (const value of [false, undefined]) {
    for (const invalidInterval of [
      { ...continuousInterval, keptConcentration: value },
      { ...continuousInterval, suppliedVerbalAndSomaticComponents: value },
      { ...continuousInterval, tookRequiredMagicActions: value },
    ]) {
      expect(
        advanceFindFamiliarRitual(
          { ...owner, casting },
          // @ts-expect-error Exercise a missing or false ongoing casting fact from JavaScript.
          invalidInterval,
        ),
      ).toMatchObject({
        failure: {
          message: expect.stringContaining("maintained Concentration"),
        },
      });
    }
  }
  const partial = requireSuccess(
    advanceFindFamiliarRitual(
      { ...owner, casting },
      {
        ...interval,
        kind: "continuousCasting",
      },
    ),
  );
  expect(partial.tag).toBe("casting");
  expect(characterSheetCompanion(sheet).tag).not.toBe("retainedOneAtATime");
  if (partial.tag !== "casting" || partial.casting.active === undefined)
    throw new Error("Expected continued casting.");
  const { progress } = partial.casting.active;
  expect(progress).toMatchObject({ elapsed: 699, requiredElapsedTicks: 700 });
  expect(
    requireSuccess(restoreFindFamiliarRitual(owner, partial.casting)),
  ).toEqual(partial.casting);
  expect(
    Result.isFailure(
      advanceFindFamiliarRitual(
        { ...owner, casting: partial.casting },
        {
          ...interval,
          kind: "continuousCasting",
        },
      ),
    ),
  ).toBe(true);
  const finish = {
    ...interval,
    expected: progress,
    ticks: requireSuccess(parsePositiveElapsedTimeTicks(1)),
    kind: "completion",
    tableConsumedBurningIncense: true,
    placement: { unoccupied: true, feetFromCaster: 10 },
  } as const;
  for (const [ticks, message] of [
    [1, "not yet ready to finish"],
    [701, "fit its remaining casting duration"],
  ] as const) {
    expect(
      advanceFindFamiliarRitual(
        { ...owner, casting },
        {
          ...finish,
          expected: initial,
          ticks: requireSuccess(parsePositiveElapsedTimeTicks(ticks)),
        },
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message: expect.stringContaining(message) },
    });
  }
  const differentLibrary = twoHourFindFamiliarLibrary();
  const changedOwner = { ...owner, unitLibrary: differentLibrary };
  const twoHourAttempt = requireSuccess(
    startFindFamiliarRitual(changedOwner, start),
  );
  expect(twoHourAttempt.active.progress.requiredElapsedTicks).toBe(1300);
  expect(
    requireSuccess(restoreFindFamiliarRitual(changedOwner, twoHourAttempt)),
  ).toEqual(twoHourAttempt);
  const rejectedBinding = {
    _tag: "Failure",
    failure: {
      message:
        "The current Find Familiar Ritual source or casting time differs from the accepted attempt.",
    },
  };
  expect(
    restoreFindFamiliarRitual(changedOwner, partial.casting),
  ).toMatchObject(rejectedBinding);
  const substituted = { ...changedOwner, casting: partial.casting };
  expect(
    advanceFindFamiliarRitual(substituted, {
      ...finish,
      ticks: requireSuccess(parsePositiveElapsedTimeTicks(601)),
    }),
  ).toMatchObject(rejectedBinding);
  expect(
    advanceFindFamiliarRitual(substituted, {
      ...interval,
      kind: "continuousCasting",
      expected: progress,
      ticks: requireSuccess(parsePositiveElapsedTimeTicks(1)),
    }),
  ).toMatchObject(rejectedBinding);
  expect(
    advanceFindFamiliarRitual(
      { ...owner, casting: partial.casting },
      {
        ...finish,
        expected: {
          ...progress,
          requiredElapsedTicks:
            twoHourAttempt.active.progress.requiredElapsedTicks,
        },
      },
    ),
  ).toMatchObject({ _tag: "Failure", failure: { tag: "staleRitualProgress" } });
  expect(partial.casting.active.progress).toEqual(progress);
  expect(progress).toMatchObject({ elapsed: 699, requiredElapsedTicks: 700 });
  expect(characterSheetCompanion(substituted.sheet)).toEqual({ tag: "none" });
  expect(characterSheetSpellSlots(substituted.sheet)).toMatchObject([
    { count: 2, expended: 2 },
  ]);
  expect(
    Result.isFailure(
      advanceFindFamiliarRitual(
        { ...owner, casting: partial.casting },
        {
          ...finish,
          placement: { ...finish.placement, feetFromCaster: 11 },
        },
      ),
    ),
  ).toBe(true);
  expect(
    advanceFindFamiliarRitual(
      { ...owner, casting: partial.casting },
      {
        ...finish,
        expected: initial,
      },
    ),
  ).toMatchObject({ failure: { tag: "staleRitualProgress" } });
  for (const [facts, message] of [
    [{ tableConsumedBurningIncense: false }, "consumed incense"],
    [{ tableConsumedBurningIncense: undefined }, "consumed incense"],
    [
      { placement: { ...finish.placement, unoccupied: false } },
      "an unoccupied space",
    ],
    [
      { placement: { ...finish.placement, unoccupied: undefined } },
      "an unoccupied space",
    ],
    [{ keptConcentration: false }, "maintained Concentration"],
    [{ suppliedVerbalAndSomaticComponents: false }, "maintained Concentration"],
  ] as const) {
    const invalidCompletion = { ...finish, ...facts };
    expect(
      advanceFindFamiliarRitual(
        { ...owner, casting: partial.casting },
        // @ts-expect-error Exercise malformed required completion facts from JavaScript.
        invalidCompletion,
      ),
    ).toMatchObject({ failure: { message: expect.stringContaining(message) } });
  }
  for (const condition of [
    "incapacitated",
    "paralyzed",
    "petrified",
    "stunned",
  ] as const) {
    const incapacitatedOwner = {
      ...owner,
      sheet: { ...sheet, conditions: [condition] },
      casting: partial.casting,
    };
    const concentrationFailure = {
      _tag: "Failure",
      failure: {
        message: "Find Familiar Ritual requires a caster who can concentrate.",
      },
    };
    expect(
      characterSheetFindFamiliarRitualContract(incapacitatedOwner),
    ).toMatchObject(concentrationFailure);
    expect(
      startFindFamiliarRitual(
        { ...owner, sheet: incapacitatedOwner.sheet },
        start,
      ),
    ).toMatchObject(concentrationFailure);
    const interrupted = requireSuccess(
      advanceFindFamiliarRitual(incapacitatedOwner, finish),
    );
    expect(interrupted).toMatchObject({
      tag: "interrupted",
      cause: "casterIncapacitated",
    });
    expect(interrupted.casting.active).toBeUndefined();
    expect(
      reconcileFindFamiliarRitualConcentration(
        incapacitatedOwner.sheet,
        partial.casting,
      ),
    ).toEqual(interrupted.casting);
    expect(
      Result.isFailure(
        restoreFindFamiliarRitual(incapacitatedOwner, partial.casting),
      ),
    ).toBe(true);
    expect(
      Result.isFailure(
        advanceFindFamiliarRitual(
          { ...owner, casting: interrupted.casting },
          finish,
        ),
      ),
    ).toBe(true);
  }
  const completed = requireSuccess(
    advanceFindFamiliarRitual({ ...owner, casting: partial.casting }, finish),
  );
  expect(completed.tag).toBe("settled");
  if (completed.tag !== "settled") throw new Error("Expected settlement.");
  expect(characterSheetCompanion(completed.sheet)).toMatchObject({
    tag: "retainedOneAtATime",
    companion: { companionId: effect.companionId },
  });
  expect(characterSheetSpellSlots(completed.sheet)).toEqual(
    characterSheetSpellSlots(sheet),
  );
  expect(
    Result.isFailure(
      advanceFindFamiliarRitual(
        { ...owner, sheet: completed.sheet, casting: completed.casting },
        finish,
      ),
    ),
  ).toBe(true);
  expect(
    Result.isFailure(
      startFindFamiliarRitual({ ...owner, casting: completed.casting }, start),
    ),
  ).toBe(true);

  const recastOwner = {
    ...owner,
    sheet: completed.sheet,
    casting: completed.casting,
  };
  const recasting = requireSuccess(
    startFindFamiliarRitual(recastOwner, {
      ...start,
      effect: {
        ...effect,
        selectedForm: { tag: "normalNamedForm", formId: "owl" },
      },
      expectedGeneration: findFamiliarRitualGeneration(completed.casting),
    }),
  );
  if (recasting.active === undefined)
    throw new Error("Expected active recast.");
  const recastInterval = {
    ...finish,
    expected: recasting.active.progress,
    ticks: requireSuccess(parsePositiveElapsedTimeTicks(700)),
  };
  expect(
    Result.isFailure(
      advanceFindFamiliarRitual(
        { ...recastOwner, casting: recasting },
        recastInterval,
      ),
    ),
  ).toBe(true);
  const { placement: _placement, ...changeForm } = recastInterval;
  const transformed = requireSuccess(
    advanceFindFamiliarRitual(
      { ...recastOwner, casting: recasting },
      changeForm,
    ),
  );
  if (transformed.tag !== "settled") throw new Error("Expected form change.");
  expect(characterSheetCompanion(transformed.sheet)).toMatchObject({
    tag: "retainedOneAtATime",
    companion: {
      companionId: effect.companionId,
      manifestation: {
        tag: "embodiedOutsideBattle",
        selectedForm: { formId: "owl" },
      },
    },
  });

  const retired = requireSuccess(
    interruptFindFamiliarRitual(
      { ...owner, casting: partial.casting },
      {
        expected: progress,
        cause: "concentrationBroken",
      },
    ),
  );
  expect(
    Result.isFailure(
      advanceFindFamiliarRitual({ ...owner, casting: retired }, finish),
    ),
  ).toBe(true);
  const restarted = requireSuccess(
    startFindFamiliarRitual(
      { ...owner, casting: retired },
      {
        ...start,
        expectedGeneration: findFamiliarRitualGeneration(retired),
      },
    ),
  );
  expect(
    advanceFindFamiliarRitual(
      { ...owner, casting: restarted },
      {
        ...interval,
        kind: "continuousCasting",
        ticks: requireSuccess(parsePositiveElapsedTimeTicks(1)),
      },
    ),
  ).toMatchObject({ failure: { tag: "staleRitualProgress" } });
  if (restarted.active === undefined)
    throw new Error("Expected restarted casting.");
  expect(
    requireSuccess(
      interruptFindFamiliarRitual(
        { ...owner, casting: restarted },
        {
          expected: restarted.active.progress,
          cause: "stoppedCasting",
        },
      ),
    ).active,
  ).toBeUndefined();
  expect(restarted.active?.progress).toMatchObject({ elapsed: 0, ordinal: 2 });
});

function twoHourFindFamiliarLibrary(): UnitCatalog {
  const original = unitLibrary.requireUnit("find_familiar");
  if (
    original.kind !== "spell" ||
    original.mechanics.family !== "spawned_creature" ||
    original.mechanics.castingTime.kind !== "hours"
  )
    throw new Error("Expected Find Familiar's authored hours casting time.");
  const spell = {
    ...original,
    mechanics: {
      ...original.mechanics,
      castingTime: { ...original.mechanics.castingTime, amount: 2 },
    },
  };
  return {
    getUnit: (id) =>
      id === spell.id ? Option.some(spell) : unitLibrary.getUnit(id),
    requireUnit: (id) =>
      id === spell.id ? spell : unitLibrary.requireUnit(id),
    listUnits: () =>
      unitLibrary
        .listUnits()
        .map((unit) => (unit.id === spell.id ? spell : unit)),
  };
}
