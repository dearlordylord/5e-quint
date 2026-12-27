import { rebuildCharacterSheet } from "./sheet-lifecycle.ts";
import type { CharacterSheet, CharacterSheetInput } from "./sheet-types.ts";
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay short-rest-spell-slot-recovery wizard_arcane_recovery
// UNIT-IDENTITY-REPLAY: short-rest-spell-slot-recovery wizard_arcane_recovery doRecoverSecondLevelSpellSlot doResetArcaneRecoveryOnLongRest doRejectPactSlotArcaneRecovery
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";

import {
  abilityScoreAssignment,
  characterBuildFeatureUnitIds,
  classUnitId,
  copperPieceAmount,
} from "@dnd/character-creation-runtime";
import { Hp, resourceCount, spellSlotLevel } from "@dnd/shared/types";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { describe, expect, it } from "vitest";

import {
  characterSheetId,
  characterSheetPactSlots,
  characterSheetSpellSlots,
  completeLongRest as completeLongRestCore,
  completeShortRest as completeShortRestCore,
  finishLongRest,
  finishShortRest,
  startLongRest,
  startShortRest,
  type CharacterSheetLongRestInput,
  type CharacterSheetShortRestInput,
} from "./index.ts";

type FixtureSheet = CharacterSheet<undefined>;
type FixtureBuild = CharacterSheetInput<undefined>["build"];

const WIZARD_ARCANE_RECOVERY_UNIT_ID = "wizard_arcane_recovery";
const arcaneRecoverySelectedIdentityActions = {
  doRecoverSecondLevelSpellSlot: recoverSecondLevelSpellSlotProjection,
  doResetArcaneRecoveryOnLongRest: resetArcaneRecoveryOnLongRestProjection,
  doRejectPactSlotArcaneRecovery: rejectPactSlotArcaneRecoveryProjection,
};
type ArcaneRecoverySelectedIdentityAction =
  keyof typeof arcaneRecoverySelectedIdentityActions;

type ArcaneRecoverySelectedIdentityProjection = {
  readonly outcome:
    | "init"
    | "short_rest_recovered"
    | "long_rest_reset"
    | "pact_slot_rejected";
  readonly featureUnitId: string;
  readonly firstLevelSpellSlotsExpended: number;
  readonly secondLevelSpellSlotsExpended: number;
  readonly pactSlotsExpended: number;
  readonly arcaneRecoveryUsedSinceLongRest: boolean;
  readonly accepted: boolean;
  readonly message: string;
  readonly recoveredCombinedSlotLevels: number;
};
type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly ArcaneRecoverySelectedIdentityAction[];
  readonly expected: ArcaneRecoverySelectedIdentityProjection;
};
type SelectedUnitIdentityReplay = {
  readonly taskId: "short-rest-spell-slot-recovery";
  readonly unitId: typeof WIZARD_ARCANE_RECOVERY_UNIT_ID;
  readonly actions: readonly ArcaneRecoverySelectedIdentityAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});
if (unitCatalogResult.tag !== "ok") {
  throw new Error(
    "Character Sheet Arcane Recovery selected identity Unit catalog must build.",
  );
}
const unitLibrary = unitCatalogResult.catalog;

function completeShortRest(
  input: Omit<CharacterSheetShortRestInput<undefined>, "completion"> & {
    readonly sheet: FixtureSheet;
  },
) {
  const { sheet, ...benefits } = input;
  const rest = requireSuccess(startShortRest({ sheet }));
  // One hour of 6-second rounds.
  expect(Number(rest.requiredRestTicks)).toBe(600);
  const completion = requireSuccess(
    finishShortRest({ rest, restedTicks: rest.requiredRestTicks }),
  );
  return completeShortRestCore({ ...benefits, completion });
}

function completeLongRest(
  input: Omit<CharacterSheetLongRestInput<undefined>, "completion"> & {
    readonly sheet: FixtureSheet;
  },
) {
  const { sheet, ...benefits } = input;
  const rest = requireSuccess(
    startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
  );
  // Eight hours of 6-second rounds.
  expect(Number(rest.requiredRestTicks)).toBe(4_800);
  const completion = requireSuccess(
    finishLongRest({ rest, restedTicks: rest.requiredRestTicks }),
  );
  return completeLongRestCore({ ...benefits, completion });
}

const selectedUnitIdentityReplays = [
  {
    taskId: "short-rest-spell-slot-recovery",
    unitId: "wizard_arcane_recovery",
    actions: [
      "doRecoverSecondLevelSpellSlot",
      "doResetArcaneRecoveryOnLongRest",
      "doRejectPactSlotArcaneRecovery",
    ],
    sequences: [
      {
        name: "before-arcane-recovery",
        actions: [],
        expected: {
          outcome: "init",
          featureUnitId: "wizard_arcane_recovery",
          firstLevelSpellSlotsExpended: 2,
          secondLevelSpellSlotsExpended: 1,
          pactSlotsExpended: 1,
          arcaneRecoveryUsedSinceLongRest: false,
          accepted: false,
          message: "none",
          recoveredCombinedSlotLevels: 0,
        },
      },
      {
        name: "selected-wizard-arcane-recovery-restores-ordinary-spell-slot",
        actions: ["doRecoverSecondLevelSpellSlot"],
        expected: {
          outcome: "short_rest_recovered",
          featureUnitId: "wizard_arcane_recovery",
          firstLevelSpellSlotsExpended: 2,
          secondLevelSpellSlotsExpended: 0,
          pactSlotsExpended: 0,
          arcaneRecoveryUsedSinceLongRest: true,
          accepted: true,
          message: "none",
          recoveredCombinedSlotLevels: 2,
        },
      },
      {
        name: "selected-wizard-arcane-recovery-resets-on-long-rest",
        actions: ["doResetArcaneRecoveryOnLongRest"],
        expected: {
          outcome: "long_rest_reset",
          featureUnitId: "wizard_arcane_recovery",
          firstLevelSpellSlotsExpended: 0,
          secondLevelSpellSlotsExpended: 0,
          pactSlotsExpended: 0,
          arcaneRecoveryUsedSinceLongRest: false,
          accepted: true,
          message: "none",
          recoveredCombinedSlotLevels: 0,
        },
      },
      {
        name: "selected-wizard-arcane-recovery-rejects-pact-slot-refund",
        actions: ["doRejectPactSlotArcaneRecovery"],
        expected: {
          outcome: "pact_slot_rejected",
          featureUnitId: "wizard_arcane_recovery",
          firstLevelSpellSlotsExpended: 0,
          secondLevelSpellSlotsExpended: 0,
          pactSlotsExpended: 1,
          arcaneRecoveryUsedSinceLongRest: false,
          accepted: false,
          message: "Recovery cannot refund more Spell Slots than are expended.",
          recoveredCombinedSlotLevels: 0,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Sheet Arcane Recovery selected identity replay", () => {
  it("replays selected Unit identities deterministically", () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions = new Set<ArcaneRecoverySelectedIdentityAction>();

      for (const sequence of replay.sequences) {
        let runtime = arcaneRecoveryProjection({
          outcome: "init",
          sheet: expendedSlotsSheet(),
          accepted: false,
          message: "none",
          recoveredCombinedSlotLevels: 0,
        });

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          runtime = arcaneRecoverySelectedIdentityActions[actionName]();
        }

        expect(runtime, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });
});

function recoverSecondLevelSpellSlotProjection(): ArcaneRecoverySelectedIdentityProjection {
  const sheet = expendedSlotsSheet();
  const rested = requireSuccess(
    completeShortRest({
      sheet,
      unitLibrary,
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
  return arcaneRecoveryProjection({
    outcome: "short_rest_recovered",
    sheet: rested,
    accepted: true,
    message: "none",
    recoveredCombinedSlotLevels:
      combinedSpellSlotLevelsExpended(sheet) -
      combinedSpellSlotLevelsExpended(rested),
  });
}

function resetArcaneRecoveryOnLongRestProjection(): ArcaneRecoverySelectedIdentityProjection {
  const sheet = arcaneRecoverySheet({
    firstLevelSpellSlotsExpended: 1,
    secondLevelSpellSlotsExpended: 1,
    pactSlotsExpended: 1,
    arcaneRecoveryUsedSinceLongRest: true,
  });
  return arcaneRecoveryProjection({
    outcome: "long_rest_reset",
    sheet: requireSuccess(completeLongRest({ sheet, unitLibrary })),
    accepted: true,
    message: "none",
    recoveredCombinedSlotLevels: 0,
  });
}

function rejectPactSlotArcaneRecoveryProjection(): ArcaneRecoverySelectedIdentityProjection {
  const sheet = arcaneRecoverySheet({
    firstLevelSpellSlotsExpended: 0,
    secondLevelSpellSlotsExpended: 0,
    pactSlotsExpended: 1,
    arcaneRecoveryUsedSinceLongRest: false,
  });
  const result = completeShortRest({
    sheet,
    unitLibrary,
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
  expect(result.failure).toEqual({
    tag: "characterSheetIssue",
    message: "Recovery cannot refund more Spell Slots than are expended.",
  });
  return arcaneRecoveryProjection({
    outcome: "pact_slot_rejected",
    sheet,
    accepted: false,
    message: result.failure.message,
    recoveredCombinedSlotLevels: 0,
  });
}

function expendedSlotsSheet(): FixtureSheet {
  return arcaneRecoverySheet({
    firstLevelSpellSlotsExpended: 2,
    secondLevelSpellSlotsExpended: 1,
    pactSlotsExpended: 1,
    arcaneRecoveryUsedSinceLongRest: false,
  });
}

function arcaneRecoveryProjection(
  input: Pick<
    ArcaneRecoverySelectedIdentityProjection,
    "outcome" | "accepted" | "message" | "recoveredCombinedSlotLevels"
  > & { readonly sheet: FixtureSheet },
): ArcaneRecoverySelectedIdentityProjection {
  const { sheet, ...facts } = input;
  const pactSlots = characterSheetPactSlots(sheet);
  if (pactSlots === undefined) {
    throw new Error("Expected Pact Slot state.");
  }
  return {
    ...facts,
    featureUnitId: wizardArcaneRecoveryFeatureUnitId(sheet),
    firstLevelSpellSlotsExpended: spellSlotsExpended(sheet, 1),
    secondLevelSpellSlotsExpended: spellSlotsExpended(sheet, 2),
    pactSlotsExpended: Number(pactSlots.expended),
    arcaneRecoveryUsedSinceLongRest: sheet.restFeatureUses.some(
      (use) =>
        use.tag === "resourceRecovery" &&
        use.featureUnitId === "wizard_arcane_recovery" &&
        use.usedSinceLongRest,
    ),
  };
}

function combinedSpellSlotLevelsExpended(sheet: FixtureSheet): number {
  return spellSlotsExpended(sheet, 1) + 2 * spellSlotsExpended(sheet, 2);
}

function arcaneRecoverySheet(input: {
  readonly firstLevelSpellSlotsExpended: number;
  readonly secondLevelSpellSlotsExpended: number;
  readonly pactSlotsExpended: number;
  readonly arcaneRecoveryUsedSinceLongRest: boolean;
}): FixtureSheet {
  return requireSuccess(
    rebuildCharacterSheet({
      companion: { tag: "none" },
      characterId: characterSheetId("character:arcane-recovery-selected"),
      build: wizard4BuildWithPactSlots(),
      currentHp: Hp(18),
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
      unitLibrary,
      spellSlotExpenditures: [
        {
          spellLevel: spellSlotLevel(1),
          expended: resourceCount(input.firstLevelSpellSlotsExpended),
        },
        {
          spellLevel: spellSlotLevel(2),
          expended: resourceCount(input.secondLevelSpellSlotsExpended),
        },
      ],
      pactSlots: { expended: resourceCount(input.pactSlotsExpended) },
      restFeatureUses: input.arcaneRecoveryUsedSinceLongRest
        ? [
            {
              tag: "resourceRecovery",
              featureUnitId: authoredUnitId("wizard_arcane_recovery"),
              usedSinceLongRest: true,
            },
          ]
        : [],
    }),
  );
}

function wizard4BuildWithPactSlots(): FixtureBuild {
  return {
    development: undefined,
    progression: {
      startingClass: classUnitId(authoredUnitId("class_wizard")),
      advancements: [
        wizardAdvancement(),
        wizardAdvancement(),
        wizardAdvancement(),
      ],
    },
    background: authoredUnitId("background_soldier"),
    species: authoredUnitId("species_orc"),
    originLanguages: ["Common", "Dwarvish", "Goblin"],
    classFeatureLanguages: [],
    alignment: { order: "lawful", morality: "good" },
    abilityScores: requireSuccess(
      abilityScoreAssignment({
        str: 8,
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
          slots: [
            { spellLevel: 1, count: 4 },
            { spellLevel: 2, count: 3 },
          ],
        },
        pactMagic: {
          kind: "pactMagic",
          slotLevel: 1,
          count: 1,
        },
      },
    },
    equipment: {
      startingEquipmentCurrencyRemainderCp: copperPieceAmount(0),
      owned: [],
      loadout: {},
    },
  };
}

function wizardAdvancement(): FixtureBuild["progression"]["advancements"][number] {
  return {
    classUnitId: classUnitId(authoredUnitId("class_wizard")),
    hitPointRule: { tag: "fixedHigherLevelGain" },
    constitutionModifierAtGain: 1,
  };
}

function wizardArcaneRecoveryFeatureUnitId(
  sheet: FixtureSheet,
): typeof WIZARD_ARCANE_RECOVERY_UNIT_ID {
  const featureUnitIds = characterBuildFeatureUnitIds(sheet.build, unitLibrary);
  if (
    !featureUnitIds.includes(authoredUnitId(WIZARD_ARCANE_RECOVERY_UNIT_ID))
  ) {
    throw new Error("Expected Wizard Arcane Recovery feature on the build.");
  }
  return WIZARD_ARCANE_RECOVERY_UNIT_ID;
}

function spellSlotsExpended(sheet: FixtureSheet, spellLevel: 1 | 2): number {
  const slot = characterSheetSpellSlots(sheet)?.find(
    (candidate) => candidate.spellLevel === spellSlotLevel(spellLevel),
  );
  if (slot === undefined) {
    throw new Error(`Expected level ${spellLevel} ordinary Spell Slots.`);
  }
  return Number(slot.expended);
}

function requireSuccess<T, E>(result: Result.Result<T, E>): T {
  if (Result.isSuccess(result)) return result.success;
  const failure = result.failure;
  if (
    failure !== null &&
    typeof failure === "object" &&
    "message" in failure &&
    typeof failure.message === "string"
  ) {
    throw new Error(failure.message);
  }
  throw new Error(JSON.stringify(failure));
}
