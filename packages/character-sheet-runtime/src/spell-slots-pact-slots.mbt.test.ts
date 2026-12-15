import type { CharacterSheet, CharacterSheetInput } from "./sheet-types.ts";
import { createFreshCharacterSheetWithStatBlockCatalog } from "./fresh-character-sheet-construction-core.ts";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay B6-CLASS-FEATURE-IDENTITY-BATCH-3 warlock_magical_cunning
// UNIT-IDENTITY-REPLAY: B6-CLASS-FEATURE-IDENTITY-BATCH-3 warlock_magical_cunning doMagicalCunningRecoversPactSlots doRejectMagicalCunningWithoutExpendedPactSlots
// KERNEL-COVERAGE: parity-witness SHEET.SPELL_SLOTS_PACT_SLOTS.TRANSITIONS
// KERNEL-COVERAGE: parity-witness SHEET.SPELL_SLOTS.TABLE_DERIVATION
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import * as path from "node:path";

import { defineDriver, run, stateCheck } from "@firfi/quint-connect";
import {
  abilityScoreAssignment,
  classUnitId,
  copperPieceAmount,
  classSpellcastingCreationAtLevel,
  isListPreparedSpellcastingCreation,
  isPactMagicSpellcastingCreation,
  isWizardSpellcastingCreation,
} from "@dnd/character-creation-runtime";
import { elapsedTimeTicks } from "@dnd/shared/elapsed-time";
import { readClassCreationFacts } from "@dnd/surface/surface/character-creation-readers";
import { Hp, resourceCount, spellSlotLevel } from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import {
  CHARACTER_SHEET_LONG_REST_BASE_TICKS,
  CHARACTER_SHEET_SHORT_REST_TICKS,
  characterSheetId,
  characterSheetPactSlots,
  characterSheetSpellSlotSourceState,
  completeLongRest,
  completeMagicalCunningRite,
  completeShortRest,
  convertFontOfMagicSorceryPointsToSpellSlot,
  rebuildCharacterSheet,
  finishLongRest,
  finishShortRest,
  interruptLongRest,
  interruptShortRest,
  startLongRest,
  startShortRest,
  type CharacterSheetShortRestInput,
} from "./index.ts";

type FixtureSheet = CharacterSheet<undefined>;
type FixtureBuild = CharacterSheetInput<undefined>["build"];

const slotScenarios = [
  "init",
  "ordinary-capacity-mismatch-rejected",
  "pact-expenditure-over-capacity-rejected",
  "short-rest-restores-pact-slots-only",
  "short-rest-arcane-recovery-refunds-ordinary-spell-slot",
  "long-rest-restores-ordinary-pact-and-clears-created-slots",
  "short-rest-interrupted-no-slot-benefit",
  "long-rest-interrupted-before-one-hour-no-slot-benefit",
  "long-rest-interrupted-with-short-rest-slot-benefits",
  "magical-cunning-recovers-pact-slots",
  "magical-cunning-no-expended-pact-slots-rejected",
  "arcane-recovery-pact-slot-refund-rejected",
  "magical-cunning-warlock-nineteen",
  "magical-cunning-warlock-twenty",
] as const;
type SlotScenario = (typeof slotScenarios)[number];
const slotReplayStepCount = slotScenarios.length - 1;

type SlotProjection = {
  readonly outcome: SlotScenario;
  readonly accepted: boolean;
  readonly message: string;
  readonly ordinaryLevel1Capacity: number;
  readonly ordinaryLevel1Expended: number;
  readonly ordinaryLevel2Capacity: number;
  readonly ordinaryLevel2Expended: number;
  readonly createdLevel1Capacity: number;
  readonly createdLevel1Expended: number;
  readonly pactSlotLevel: number;
  readonly pactSlotCapacity: number;
  readonly pactSlotExpended: number;
  readonly arcaneRecoveryUsedSinceLongRest: boolean;
  readonly magicalCunningUsedSinceLongRest: boolean;
  readonly replayIndex: number;
};

const driverSchema = {
  init: {},
  doRejectMismatchedOrdinarySpellSlotCapacity: {},
  doRejectPactSlotExpenditureOverCapacity: {},
  doShortRestRestoresPactSlotsOnly: {},
  doShortRestArcaneRecoveryRefundsOrdinarySpellSlot: {},
  doCompleteLongRestRestoresOrdinaryPactAndClearsCreatedSlots: {},
  doInterruptShortRestNoSlotBenefit: {},
  doInterruptLongRestBeforeOneHourNoSlotBenefit: {},
  doInterruptLongRestWithShortRestSlotBenefits: {},
  doMagicalCunningRecoversPactSlots: {},
  doRejectMagicalCunningWithoutExpendedPactSlots: {},
  doRejectArcaneRecoveryPactSlotRefund: {},
  doMagicalCunningWarlockNineteen: {},
  doMagicalCunningWarlockTwenty: {},
  step: {},
} as const;
type SlotDriverAction = Exclude<keyof typeof driverSchema, "init" | "step">;
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly SlotDriverAction[];
  readonly expected: SlotProjection;
};
type SelectedUnitIdentityReplay = {
  readonly taskId: "B6-CLASS-FEATURE-IDENTITY-BATCH-3";
  readonly unitId: "warlock_magical_cunning";
  readonly actions: readonly SlotDriverAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Sheet Spell Slot/Pact Slot Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

const slotStateCheck = stateCheck(normalizeSlotQuintState, compareSlotState);

const selectedUnitIdentityReplays = [
  {
    taskId: "B6-CLASS-FEATURE-IDENTITY-BATCH-3",
    unitId: "warlock_magical_cunning",
    actions: [
      "doMagicalCunningRecoversPactSlots",
      "doRejectMagicalCunningWithoutExpendedPactSlots",
    ],
    sequences: [
      {
        name: "selected-warlock-magical-cunning-recovers-pact-slots",
        actions: ["doMagicalCunningRecoversPactSlots"],
        expected: magicalCunningRecoversPactSlotsProjection(),
      },
      {
        name: "selected-warlock-magical-cunning-rejects-fresh-pact-slots",
        actions: ["doRejectMagicalCunningWithoutExpendedPactSlots"],
        expected: rejectMagicalCunningWithoutExpendedPactSlotsProjection(),
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Sheet Spell Slot/Pact Slot deterministic QNT replay", () => {
  it("replays selected Unit identities deterministically", async () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions = new Set<SlotDriverAction>();

      for (const sequence of replay.sequences) {
        const driver = createSlotDriver()();

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          const action = driver.actions[actionName];
          if (action === undefined) {
            throw new Error(
              `Missing Character Sheet Spell Slot/Pact Slot action ${actionName}.`,
            );
          }
          await action.handler({});
        }

        const runtime = driver.getState?.();
        if (runtime === undefined) {
          throw new Error(
            "Character Sheet Spell Slot/Pact Slot driver must expose getState.",
          );
        }
        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });

  it("replays slot capacity, current state, rest outcomes, and feature recovery", async () => {
    await run({
      spec: path.resolve(
        import.meta.dirname,
        "../character-sheet-spell-slots-pact-slots.mbt.qnt",
      ),
      init: "init",
      step: "step",
      driver: createSlotDriver(),
      backend: "typescript",
      nTraces: 1,
      maxSteps: slotReplayStepCount,
      stateCheck: slotStateCheck,
    });
  }, 120_000);
});

function createSlotDriver() {
  return defineDriver(driverSchema, () => {
    let projection = initialProjection();

    function reset(): void {
      projection = initialProjection();
    }

    return {
      init: reset,
      doRejectMismatchedOrdinarySpellSlotCapacity: () => {
        projection = rejectMismatchedOrdinarySpellSlotCapacityProjection();
      },
      doRejectPactSlotExpenditureOverCapacity: () => {
        projection = rejectPactSlotExpenditureOverCapacityProjection();
      },
      doShortRestRestoresPactSlotsOnly: () => {
        projection = shortRestRestoresPactSlotsOnlyProjection();
      },
      doShortRestArcaneRecoveryRefundsOrdinarySpellSlot: () => {
        projection =
          shortRestArcaneRecoveryRefundsOrdinarySpellSlotProjection();
      },
      doCompleteLongRestRestoresOrdinaryPactAndClearsCreatedSlots: () => {
        projection =
          completeLongRestRestoresOrdinaryPactAndClearsCreatedSlotsProjection();
      },
      doInterruptShortRestNoSlotBenefit: () => {
        projection = interruptShortRestNoSlotBenefitProjection();
      },
      doInterruptLongRestBeforeOneHourNoSlotBenefit: () => {
        projection = interruptLongRestBeforeOneHourNoSlotBenefitProjection();
      },
      doInterruptLongRestWithShortRestSlotBenefits: () => {
        projection = interruptLongRestWithShortRestSlotBenefitsProjection();
      },
      doMagicalCunningRecoversPactSlots: () => {
        projection = magicalCunningRecoversPactSlotsProjection();
      },
      doRejectMagicalCunningWithoutExpendedPactSlots: () => {
        projection = rejectMagicalCunningWithoutExpendedPactSlotsProjection();
      },
      doRejectArcaneRecoveryPactSlotRefund: () => {
        projection = rejectArcaneRecoveryPactSlotRefundProjection();
      },
      doMagicalCunningWarlockNineteen: () => {
        const sheet = wizardWarlockSpentSheet(
          "character:warlock-nineteen-wizard-one",
          19,
          4,
        );
        projection = projectAccepted({
          outcome: "magical-cunning-warlock-nineteen",
          sheet: requireSuccess(
            completeMagicalCunningRite({ sheet, unitLibrary }),
          ),
          replayIndex: 12,
        });
      },
      doMagicalCunningWarlockTwenty: () => {
        const sheet = warlockMagicalCunningSheet({
          characterIdText: "character:warlock-twenty",
          warlockAdvancements: 19,
          pactExpended: 4,
        });
        projection = projectAccepted({
          outcome: "magical-cunning-warlock-twenty",
          sheet: requireSuccess(
            completeMagicalCunningRite({ sheet, unitLibrary }),
          ),
          replayIndex: 13,
        });
      },
      step: () => {},
      getState: () => projection,
    };
  });
}

function rejectMismatchedOrdinarySpellSlotCapacityProjection(): SlotProjection {
  const result = createFreshCharacterSheetWithStatBlockCatalog({
    statBlockCatalog: srdStatBlockCatalog,
    characterId: characterSheetId("character:slot-mismatch"),
    build: wizardSlotBuild({ wizardAdvancements: 1 }),
    currentHp: Hp(12),
    tempHp: Hp(0),
    hitPointMaximumReduction: Hp(0),
    conditions: [],
    unitLibrary,
    spellSlotExpenditures: [
      {
        spellLevel: spellSlotLevel(1),
        expended: resourceCount(4),
      },
    ],
  });
  if (Result.isSuccess(result)) {
    throw new Error("Expected ordinary Spell Slot capacity mismatch.");
  }
  return projectFromParts({
    outcome: "ordinary-capacity-mismatch-rejected",
    accepted: false,
    message: result.failure[0].code,
    ordinaryLevel1Capacity: 3,
    replayIndex: 1,
  });
}

function rejectPactSlotExpenditureOverCapacityProjection(): SlotProjection {
  const result = createFreshCharacterSheetWithStatBlockCatalog({
    statBlockCatalog: srdStatBlockCatalog,
    characterId: characterSheetId("character:pact-mismatch"),
    build: warlockMagicalCunningBuild({
      warlockAdvancements: 1,
    }),
    currentHp: Hp(12),
    tempHp: Hp(0),
    hitPointMaximumReduction: Hp(0),
    conditions: [],
    unitLibrary,
    pactSlots: { expended: resourceCount(3) },
  });
  if (Result.isSuccess(result)) {
    throw new Error("Expected Pact Slot expenditure over capacity.");
  }
  return projectFromParts({
    outcome: "pact-expenditure-over-capacity-rejected",
    accepted: false,
    message: result.failure[0].code,
    pactSlotLevel: 1,
    pactSlotCapacity: 2,
    pactSlotExpended: 3,
    replayIndex: 2,
  });
}

function shortRestRestoresPactSlotsOnlyProjection(): SlotProjection {
  const sheet = wizardWarlockSpentSheet("character:short-rest-pact");
  const rested = requireSuccess(completeShortRestForSheet({ sheet }));
  return projectAccepted({
    outcome: "short-rest-restores-pact-slots-only",
    sheet: rested,
    replayIndex: 3,
  });
}

function shortRestArcaneRecoveryRefundsOrdinarySpellSlotProjection(): SlotProjection {
  const sheet = arcaneRecoveryPactSheet({
    firstLevelExpended: 2,
    secondLevelExpended: 1,
    pactExpended: 1,
  });
  const rested = requireSuccess(
    completeShortRestForSheet({
      sheet,
      spellSlotRecoveries: [
        {
          featureUnitId: authoredUnitId("wizard_arcane_recovery"),
          refundSpellSlots: [
            { spellLevel: spellSlotLevel(2), count: resourceCount(1) },
          ],
        },
      ],
    }),
  );
  return projectAccepted({
    outcome: "short-rest-arcane-recovery-refunds-ordinary-spell-slot",
    sheet: rested,
    replayIndex: 4,
  });
}

function completeLongRestRestoresOrdinaryPactAndClearsCreatedSlotsProjection(): SlotProjection {
  const sheet = requireSuccess(
    convertFontOfMagicSorceryPointsToSpellSlot({
      sheet: sorcererWarlockLongRestSheet(),
      unitLibrary,
      spellLevel: spellSlotLevel(1),
    }),
  );
  const rested = requireSuccess(completeLongRestForSheet(sheet));
  return projectAccepted({
    outcome: "long-rest-restores-ordinary-pact-and-clears-created-slots",
    sheet: rested,
    replayIndex: 5,
  });
}

function interruptShortRestNoSlotBenefitProjection(): SlotProjection {
  const sheet = wizardWarlockSpentSheet("character:short-rest-interrupt");
  const interrupted = interruptShortRest({
    rest: requireSuccess(startShortRest({ sheet })),
    interruption: "takeDamage",
  });
  return projectAccepted({
    outcome: "short-rest-interrupted-no-slot-benefit",
    sheet: interrupted.sheet,
    replayIndex: 6,
  });
}

function interruptLongRestBeforeOneHourNoSlotBenefitProjection(): SlotProjection {
  const sheet = wizardWarlockSpentSheet("character:long-rest-early-interrupt");
  const interrupted = requireSuccess(
    interruptLongRest({
      rest: requireSuccess(
        startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
      ),
      unitLibrary,
      timing: {
        cumulativeRestedTicks: elapsedTimeTicks(
          Number(CHARACTER_SHEET_SHORT_REST_TICKS) - 1,
        ),
        elapsedSincePreviousInterruptionTicks: elapsedTimeTicks(
          Number(CHARACTER_SHEET_SHORT_REST_TICKS) - 1,
        ),
      },
      interruption: "castNonCantripSpell",
    }),
  );
  return projectAccepted({
    outcome: "long-rest-interrupted-before-one-hour-no-slot-benefit",
    sheet: interrupted.rest.sheet,
    replayIndex: 7,
  });
}

function interruptLongRestWithShortRestSlotBenefitsProjection(): SlotProjection {
  const sheet = wizardWarlockSpentSheet("character:long-rest-short-benefit");
  const interrupted = requireSuccess(
    interruptLongRest({
      rest: requireSuccess(
        startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
      ),
      unitLibrary,
      timing: {
        cumulativeRestedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
        elapsedSincePreviousInterruptionTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
      },
      interruption: "rollInitiative",
    }),
  );
  return projectAccepted({
    outcome: "long-rest-interrupted-with-short-rest-slot-benefits",
    sheet: interrupted.rest.sheet,
    replayIndex: 8,
  });
}

function magicalCunningRecoversPactSlotsProjection(): SlotProjection {
  const sheet = warlockMagicalCunningSheet({
    characterIdText: "character:magical-cunning",
    warlockAdvancements: 1,
    pactExpended: 2,
  });
  const recovered = requireSuccess(
    completeMagicalCunningRite({ sheet, unitLibrary }),
  );
  return projectAccepted({
    outcome: "magical-cunning-recovers-pact-slots",
    sheet: recovered,
    replayIndex: 9,
  });
}

function rejectMagicalCunningWithoutExpendedPactSlotsProjection(): SlotProjection {
  const sheet = warlockMagicalCunningSheet({
    characterIdText: "character:magical-cunning-no-expended",
    warlockAdvancements: 1,
    pactExpended: 0,
  });
  const result = completeMagicalCunningRite({ sheet, unitLibrary });
  if (Result.isSuccess(result)) {
    throw new Error("Expected Magical Cunning to reject fresh Pact Slots.");
  }
  return projectRejected({
    outcome: "magical-cunning-no-expended-pact-slots-rejected",
    message: result.failure.message,
    sheet,
    replayIndex: 10,
  });
}

function rejectArcaneRecoveryPactSlotRefundProjection(): SlotProjection {
  const sheet = arcaneRecoveryPactSheet({
    firstLevelExpended: 0,
    secondLevelExpended: 0,
    pactExpended: 1,
  });
  const result = completeShortRestForSheet({
    sheet,
    spellSlotRecoveries: [
      {
        featureUnitId: authoredUnitId("wizard_arcane_recovery"),
        refundSpellSlots: [
          { spellLevel: spellSlotLevel(1), count: resourceCount(1) },
        ],
      },
    ],
  });
  if (Result.isSuccess(result)) {
    throw new Error("Expected Arcane Recovery to reject Pact Slot recovery.");
  }
  return projectRejected({
    outcome: "arcane-recovery-pact-slot-refund-rejected",
    message: result.failure.message,
    sheet,
    replayIndex: 11,
  });
}

function completeShortRestForSheet(input: {
  readonly sheet: FixtureSheet;
  readonly spellSlotRecoveries?:
    | CharacterSheetShortRestInput<undefined>["spellSlotRecoveries"]
    | undefined;
}) {
  const rest = requireSuccess(startShortRest({ sheet: input.sheet }));
  const completion = requireSuccess(
    finishShortRest({ rest, restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS }),
  );
  return completeShortRest({
    completion,
    unitLibrary,
    ...(input.spellSlotRecoveries === undefined
      ? {}
      : { spellSlotRecoveries: input.spellSlotRecoveries }),
  });
}

function completeLongRestForSheet(sheet: FixtureSheet) {
  const rest = requireSuccess(
    startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
  );
  const completion = requireSuccess(
    finishLongRest({ rest, restedTicks: CHARACTER_SHEET_LONG_REST_BASE_TICKS }),
  );
  return completeLongRest({ completion, unitLibrary });
}

function wizardWarlockSpentSheet(
  characterIdText: string,
  warlockLevel = 1,
  pactExpended = 1,
): FixtureSheet {
  return requireSuccess(
    rebuildCharacterSheet({
      characterId: characterSheetId(characterIdText),
      build: wizardWarlockSlotBuild(warlockLevel),
      currentHp: Hp(12),
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
      companion: { tag: "none" },
      unitLibrary,
      spellSlotExpenditures: [
        {
          spellLevel: spellSlotLevel(1),
          expended: resourceCount(1),
        },
      ],
      pactSlots: { expended: resourceCount(pactExpended) },
    }),
  );
}

function arcaneRecoveryPactSheet(input: {
  readonly firstLevelExpended: number;
  readonly secondLevelExpended: number;
  readonly pactExpended: number;
}): FixtureSheet {
  return requireSuccess(
    rebuildCharacterSheet({
      characterId: characterSheetId("character:arcane-recovery-pact"),
      build: wizard4BuildWithPactSlots(),
      currentHp: Hp(18),
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
      companion: { tag: "none" },
      unitLibrary,
      spellSlotExpenditures: [
        {
          spellLevel: spellSlotLevel(1),
          expended: resourceCount(input.firstLevelExpended),
        },
        {
          spellLevel: spellSlotLevel(2),
          expended: resourceCount(input.secondLevelExpended),
        },
      ],
      pactSlots: { expended: resourceCount(input.pactExpended) },
    }),
  );
}

function sorcererWarlockLongRestSheet(): FixtureSheet {
  return requireSuccess(
    rebuildCharacterSheet({
      characterId: characterSheetId("character:long-rest-created-slot"),
      build: sorcererWarlockSlotBuild(),
      currentHp: Hp(18),
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
      companion: { tag: "none" },
      unitLibrary,
      spellSlotExpenditures: [
        {
          spellLevel: spellSlotLevel(1),
          expended: resourceCount(2),
        },
      ],
      pactSlots: { expended: resourceCount(1) },
    }),
  );
}

function warlockMagicalCunningSheet(input: {
  readonly characterIdText: string;
  readonly warlockAdvancements: number;
  readonly pactExpended: number;
}): FixtureSheet {
  return requireSuccess(
    rebuildCharacterSheet({
      characterId: characterSheetId(input.characterIdText),
      build: warlockMagicalCunningBuild({
        warlockAdvancements: input.warlockAdvancements,
      }),
      currentHp: Hp(12),
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
      companion: { tag: "none" },
      unitLibrary,
      pactSlots: { expended: resourceCount(input.pactExpended) },
    }),
  );
}

function wizardSlotBuild(input: {
  readonly wizardAdvancements: number;
}): FixtureBuild {
  const wizardLevel = input.wizardAdvancements + 1;
  return {
    ...baseBuild({
      startingClass: "class_wizard",
      advancements: Array.from(
        { length: input.wizardAdvancements },
        () => "class_wizard",
      ),
    }),
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_wizard"),
          spellcastingAbility: "int",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["arcane_focus"],
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: requireSpellcastingSlotsForClassLevel(
            "class_wizard",
            wizardLevel,
          ),
        },
      },
    },
  };
}

function wizardWarlockSlotBuild(warlockLevel: number): FixtureBuild {
  const pactSlots = requirePactMagicSlotsForWarlockLevel(warlockLevel);
  return {
    ...baseBuild({
      startingClass: "class_wizard",
      advancements: Array.from({ length: warlockLevel }, () => "class_warlock"),
    }),
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_wizard"),
          spellcastingAbility: "int",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["arcane_focus"],
        },
        {
          sourceUnitId: authoredUnitId("class_warlock"),
          spellcastingAbility: "cha",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["arcane_focus"],
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: requireSpellcastingSlotsForClassLevel("class_wizard", 1),
        },
        pactMagic: {
          kind: "pactMagic",
          slotLevel: pactSlots.spellLevel,
          count: pactSlots.count,
        },
      },
    },
  };
}

function wizard4BuildWithPactSlots(): FixtureBuild {
  const pactSlots = requirePactMagicSlotsForWarlockLevel(1);
  return {
    ...baseBuild({
      startingClass: "class_wizard",
      advancements: ["class_wizard", "class_wizard", "class_wizard"],
    }),
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_wizard"),
          spellcastingAbility: "int",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["arcane_focus"],
        },
        {
          sourceUnitId: authoredUnitId("class_warlock"),
          spellcastingAbility: "cha",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["arcane_focus"],
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: requireSpellcastingSlotsForClassLevel("class_wizard", 4),
        },
        pactMagic: {
          kind: "pactMagic",
          slotLevel: pactSlots.spellLevel,
          count: pactSlots.count,
        },
      },
    },
  };
}

function warlockMagicalCunningBuild(input: {
  readonly warlockAdvancements: number;
}): FixtureBuild {
  const warlockLevel = input.warlockAdvancements + 1;
  const pactSlots = requirePactMagicSlotsForWarlockLevel(warlockLevel);
  return {
    ...baseBuild({
      startingClass: "class_warlock",
      advancements: Array.from(
        { length: input.warlockAdvancements },
        () => "class_warlock",
      ),
    }),
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_warlock"),
          spellcastingAbility: "cha",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["arcane_focus"],
        },
      ],
      slotPools: {
        pactMagic: {
          kind: "pactMagic",
          slotLevel: pactSlots.spellLevel,
          count: pactSlots.count,
        },
      },
    },
  };
}

function sorcererWarlockSlotBuild(): FixtureBuild {
  const pactSlots = requirePactMagicSlotsForWarlockLevel(2);
  return {
    ...baseBuild({
      startingClass: "class_sorcerer",
      advancements: ["class_sorcerer"],
    }),
    spellcasting: {
      sources: [
        {
          sourceUnitId: authoredUnitId("class_sorcerer"),
          spellcastingAbility: "cha",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["arcane_focus"],
        },
        {
          sourceUnitId: authoredUnitId("class_warlock"),
          spellcastingAbility: "cha",
          cantrips: [],
          spellbook: [],
          preparedSpells: [],
          spellcastingFocuses: ["arcane_focus"],
        },
      ],
      slotPools: {
        spellcasting: {
          kind: "spellcasting",
          slots: requireSpellcastingSlotsForClassLevel("class_sorcerer", 2),
        },
        pactMagic: {
          kind: "pactMagic",
          slotLevel: pactSlots.spellLevel,
          count: pactSlots.count,
        },
      },
    },
  };
}

function baseBuild(input: {
  readonly startingClass: string;
  readonly advancements?: readonly string[];
}): FixtureBuild {
  return {
    development: undefined,
    progression: {
      startingClass: classUnitId(authoredUnitId(input.startingClass)),
      advancements: (input.advancements ?? []).map((classId) => ({
        classUnitId: classUnitId(authoredUnitId(classId)),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        constitutionModifierAtGain: 1,
      })),
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: requireSuccess(
      abilityScoreAssignment({
        str: 13,
        dex: 14,
        con: 13,
        int: 16,
        wis: 10,
        cha: 13,
      }),
    ),
    proficiencyChoices: [],
    features: [],
    magicInitiateSpellAccesses: [],
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [],
      loadout: {},
    },
  };
}

function requireSpellcastingSlotsForClassLevel(
  classId: "class_sorcerer" | "class_wizard",
  level: number,
): readonly {
  readonly spellLevel: number;
  readonly count: number;
}[] {
  const projected = requireClassSpellcastingAtLevel(classId, level);
  if (
    isWizardSpellcastingCreation(projected) ||
    isListPreparedSpellcastingCreation(projected)
  ) {
    return projected.spellSlotProjection.slots;
  }
  throw new Error(
    `Expected ${classId} to project ordinary Spell Slots at class level ${level}.`,
  );
}

function requirePactMagicSlotsForWarlockLevel(level: number): {
  readonly spellLevel: number;
  readonly count: number;
} {
  const projected = requireClassSpellcastingAtLevel("class_warlock", level);
  if (isPactMagicSpellcastingCreation(projected)) {
    return {
      spellLevel: projected.pactSlotProjection.spellLevel,
      count: projected.pactSlotProjection.count,
    };
  }
  throw new Error(
    `Expected class_warlock to project Pact Magic slots at class level ${level}.`,
  );
}

function requireClassSpellcastingAtLevel(
  classId: "class_sorcerer" | "class_warlock" | "class_wizard",
  level: number,
) {
  const facts = readClassCreationFacts(unitLibrary.requireUnit(classId));
  if (facts.tag !== "readable" || !("spellcasting" in facts.value)) {
    throw new Error(`Expected readable spellcasting facts for ${classId}.`);
  }
  const projected = classSpellcastingCreationAtLevel(
    facts.value.spellcasting,
    level,
  );
  if (projected !== undefined) return projected;
  throw new Error(
    `Expected ${classId} spellcasting progression at class level ${level}.`,
  );
}

function initialProjection(): SlotProjection {
  return projectFromParts({
    outcome: "init",
    accepted: false,
    message: "none",
    replayIndex: 0,
  });
}

function projectAccepted(input: {
  readonly outcome: SlotScenario;
  readonly sheet: FixtureSheet;
  readonly replayIndex: number;
}): SlotProjection {
  return projectFromSheet({
    outcome: input.outcome,
    accepted: true,
    message: "none",
    sheet: input.sheet,
    replayIndex: input.replayIndex,
  });
}

function projectRejected(input: {
  readonly outcome: SlotScenario;
  readonly message: string;
  readonly sheet: FixtureSheet;
  readonly replayIndex: number;
}): SlotProjection {
  return projectFromSheet({
    outcome: input.outcome,
    accepted: false,
    message: input.message,
    sheet: input.sheet,
    replayIndex: input.replayIndex,
  });
}

function projectFromSheet(input: {
  readonly outcome: SlotScenario;
  readonly accepted: boolean;
  readonly message: string;
  readonly sheet: FixtureSheet;
  readonly replayIndex: number;
}): SlotProjection {
  const sourceState = characterSheetSpellSlotSourceState(input.sheet);
  const pactSlots = characterSheetPactSlots(input.sheet);
  return projectFromParts({
    outcome: input.outcome,
    accepted: input.accepted,
    message: input.message,
    ordinaryLevel1Capacity: ordinarySpellSlotCapacity(input.sheet, 1),
    ordinaryLevel1Expended: ordinarySpellSlotExpended(sourceState, 1),
    ordinaryLevel2Capacity: ordinarySpellSlotCapacity(input.sheet, 2),
    ordinaryLevel2Expended: ordinarySpellSlotExpended(sourceState, 2),
    createdLevel1Capacity: createdSpellSlotCapacity(sourceState, 1),
    createdLevel1Expended: createdSpellSlotExpended(sourceState, 1),
    pactSlotLevel: pactSlots?.slotLevel ?? 0,
    pactSlotCapacity: pactSlots?.count ?? 0,
    pactSlotExpended: pactSlots?.expended ?? 0,
    arcaneRecoveryUsedSinceLongRest: input.sheet.restFeatureUses.some(
      (use) =>
        use.tag === "resourceRecovery" &&
        use.featureUnitId === "wizard_arcane_recovery",
    ),
    magicalCunningUsedSinceLongRest: input.sheet.restFeatureUses.some(
      (use) =>
        use.tag === "resourceRecovery" &&
        use.featureUnitId === "warlock_magical_cunning",
    ),
    replayIndex: input.replayIndex,
  });
}

function projectFromParts(
  input: Pick<
    SlotProjection,
    "outcome" | "accepted" | "message" | "replayIndex"
  > &
    Partial<
      Omit<SlotProjection, "outcome" | "accepted" | "message" | "replayIndex">
    >,
): SlotProjection {
  return {
    outcome: input.outcome,
    accepted: input.accepted,
    message: input.message,
    ordinaryLevel1Capacity: input.ordinaryLevel1Capacity ?? 0,
    ordinaryLevel1Expended: input.ordinaryLevel1Expended ?? 0,
    ordinaryLevel2Capacity: input.ordinaryLevel2Capacity ?? 0,
    ordinaryLevel2Expended: input.ordinaryLevel2Expended ?? 0,
    createdLevel1Capacity: input.createdLevel1Capacity ?? 0,
    createdLevel1Expended: input.createdLevel1Expended ?? 0,
    pactSlotLevel: input.pactSlotLevel ?? 0,
    pactSlotCapacity: input.pactSlotCapacity ?? 0,
    pactSlotExpended: input.pactSlotExpended ?? 0,
    arcaneRecoveryUsedSinceLongRest:
      input.arcaneRecoveryUsedSinceLongRest ?? false,
    magicalCunningUsedSinceLongRest:
      input.magicalCunningUsedSinceLongRest ?? false,
    replayIndex: input.replayIndex,
  };
}

function ordinarySpellSlotCapacity(
  sheet: FixtureSheet,
  spellLevel: 1 | 2,
): number {
  const slots = sheet.build.spellcasting?.slotPools.spellcasting?.slots ?? [];
  return slots.find((slot) => slot.spellLevel === spellLevel)?.count ?? 0;
}

function ordinarySpellSlotExpended(
  sourceState:
    | NonNullable<ReturnType<typeof characterSheetSpellSlotSourceState>>
    | undefined,
  spellLevel: 1 | 2,
): number {
  return (
    sourceState?.ordinarySpellSlotExpenditures.find(
      (slot) => slot.spellLevel === spellLevel,
    )?.expended ?? 0
  );
}

function createdSpellSlotCapacity(
  sourceState:
    | NonNullable<ReturnType<typeof characterSheetSpellSlotSourceState>>
    | undefined,
  spellLevel: 1,
): number {
  return (
    sourceState?.createdSpellSlots.find(
      (slot) => slot.spellLevel === spellLevel,
    )?.count ?? 0
  );
}

function createdSpellSlotExpended(
  sourceState:
    | NonNullable<ReturnType<typeof characterSheetSpellSlotSourceState>>
    | undefined,
  spellLevel: 1,
): number {
  return (
    sourceState?.createdSpellSlots.find(
      (slot) => slot.spellLevel === spellLevel,
    )?.expended ?? 0
  );
}

function normalizeSlotQuintState(raw: unknown): SlotProjection {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Expected Quint Spell Slot/Pact Slot state object.");
  }
  const root: Readonly<Record<string, unknown>> = Object.fromEntries(
    Object.entries(raw),
  );
  const state = recordField(root, "qState");
  return {
    outcome: outcomeField(state["outcome"]),
    accepted: booleanField(state["accepted"], "qState.accepted"),
    message: stringField(state["message"], "qState.message"),
    ordinaryLevel1Capacity: numberFromQuintInt(
      state["ordinaryLevel1Capacity"],
      "qState.ordinaryLevel1Capacity",
    ),
    ordinaryLevel1Expended: numberFromQuintInt(
      state["ordinaryLevel1Expended"],
      "qState.ordinaryLevel1Expended",
    ),
    ordinaryLevel2Capacity: numberFromQuintInt(
      state["ordinaryLevel2Capacity"],
      "qState.ordinaryLevel2Capacity",
    ),
    ordinaryLevel2Expended: numberFromQuintInt(
      state["ordinaryLevel2Expended"],
      "qState.ordinaryLevel2Expended",
    ),
    createdLevel1Capacity: numberFromQuintInt(
      state["createdLevel1Capacity"],
      "qState.createdLevel1Capacity",
    ),
    createdLevel1Expended: numberFromQuintInt(
      state["createdLevel1Expended"],
      "qState.createdLevel1Expended",
    ),
    pactSlotLevel: numberFromQuintInt(
      state["pactSlotLevel"],
      "qState.pactSlotLevel",
    ),
    pactSlotCapacity: numberFromQuintInt(
      state["pactSlotCapacity"],
      "qState.pactSlotCapacity",
    ),
    pactSlotExpended: numberFromQuintInt(
      state["pactSlotExpended"],
      "qState.pactSlotExpended",
    ),
    arcaneRecoveryUsedSinceLongRest: booleanField(
      state["arcaneRecoveryUsedSinceLongRest"],
      "qState.arcaneRecoveryUsedSinceLongRest",
    ),
    magicalCunningUsedSinceLongRest: booleanField(
      state["magicalCunningUsedSinceLongRest"],
      "qState.magicalCunningUsedSinceLongRest",
    ),
    replayIndex: numberFromQuintInt(state["replayIndex"], "qState.replayIndex"),
  };
}

function compareSlotState(
  runtime: SlotProjection,
  quint: SlotProjection,
): boolean {
  try {
    expect(runtime).toEqual(quint);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(
        `${runtime.outcome}: ${error.message}\nruntime=${JSON.stringify(runtime)}\nquint=${JSON.stringify(quint)}`,
      );
    }
    throw error;
  }
  return true;
}

function numberFromQuintInt(raw: unknown, field: string): number {
  if (typeof raw === "number") return raw;
  if (typeof raw === "bigint") return Number(raw);
  throw new Error(`Expected Quint integer field ${field}.`);
}

function booleanField(raw: unknown, field: string): boolean {
  if (typeof raw === "boolean") return raw;
  throw new Error(`Expected Quint boolean field ${field}.`);
}

function stringField(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  throw new Error(`Expected Quint string field ${field}.`);
}

const qntOutcomeByVariant = {
  CharacterSheetSpellSlotsPactSlotsInit: "init",
  CharacterSheetSpellSlotsPactSlotsOrdinaryCapacityMismatchRejected:
    "ordinary-capacity-mismatch-rejected",
  CharacterSheetSpellSlotsPactSlotsPactExpenditureOverCapacityRejected:
    "pact-expenditure-over-capacity-rejected",
  CharacterSheetSpellSlotsPactSlotsShortRestRestoresPactSlotsOnly:
    "short-rest-restores-pact-slots-only",
  CharacterSheetSpellSlotsPactSlotsShortRestArcaneRecoveryRefundsOrdinarySpellSlot:
    "short-rest-arcane-recovery-refunds-ordinary-spell-slot",
  CharacterSheetSpellSlotsPactSlotsLongRestRestoresOrdinaryPactAndClearsCreatedSlots:
    "long-rest-restores-ordinary-pact-and-clears-created-slots",
  CharacterSheetSpellSlotsPactSlotsShortRestInterruptedNoSlotBenefit:
    "short-rest-interrupted-no-slot-benefit",
  CharacterSheetSpellSlotsPactSlotsLongRestInterruptedBeforeOneHourNoSlotBenefit:
    "long-rest-interrupted-before-one-hour-no-slot-benefit",
  CharacterSheetSpellSlotsPactSlotsLongRestInterruptedWithShortRestSlotBenefits:
    "long-rest-interrupted-with-short-rest-slot-benefits",
  CharacterSheetSpellSlotsPactSlotsMagicalCunningRecoversPactSlots:
    "magical-cunning-recovers-pact-slots",
  CharacterSheetSpellSlotsPactSlotsMagicalCunningNoExpendedPactSlotsRejected:
    "magical-cunning-no-expended-pact-slots-rejected",
  CharacterSheetSpellSlotsPactSlotsArcaneRecoveryPactSlotRefundRejected:
    "arcane-recovery-pact-slot-refund-rejected",
  CharacterSheetSpellSlotsPactSlotsMagicalCunningWarlockNineteen:
    "magical-cunning-warlock-nineteen",
  CharacterSheetSpellSlotsPactSlotsMagicalCunningWarlockTwenty:
    "magical-cunning-warlock-twenty",
} as const;

function outcomeField(
  raw: unknown,
): (typeof qntOutcomeByVariant)[keyof typeof qntOutcomeByVariant] {
  const tag = nullaryVariantTag(raw, "qState.outcome");
  const outcome = Object.entries(qntOutcomeByVariant).find(
    ([variant]) => variant === tag,
  )?.[1];
  if (outcome !== undefined) return outcome;
  throw new Error(`Unknown Quint outcome variant ${tag}.`);
}

function nullaryVariantTag(raw: unknown, field: string): string {
  if (typeof raw === "string") return raw;
  if (raw !== null && typeof raw === "object" && "tag" in raw) {
    const record = Object.fromEntries(Object.entries(raw));
    const tag = record["tag"];
    if (typeof tag === "string") return tag;
  }
  throw new Error(`Expected Quint variant field ${field}.`);
}

function requireSuccess<A, E>(result: Result.Result<A, E>): A {
  if (Result.isSuccess(result)) return result.success;
  throw new Error(
    `Expected Result success, got ${JSON.stringify(result.failure)}.`,
  );
}

function recordField(
  raw: Readonly<Record<string, unknown>>,
  field: string,
): Readonly<Record<string, unknown>> {
  const value = raw[field];
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Expected Quint record field ${field}.`);
  }
  return Object.fromEntries(Object.entries(value));
}
