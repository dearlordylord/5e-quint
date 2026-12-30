// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.short-rest-spell-slot-recovery
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.sorcerous-restoration-sorcery-point-recovery
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.use-count-resource-recovery
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import type { UnitCatalog } from "@dnd/character-creation-runtime/consumer-protocol";
import { decodeUnitRecordSync } from "@dnd/surface/surface/schema";
import type { ResourceRecovery, UnitRecord } from "@dnd/surface/surface/types";
import { Option } from "effect";
import { describe, expect, test } from "vitest";

import { projectFixtureCatalog } from "./class-feature-catalog.test-support.ts";
import { featureResourceRecovery } from "./resource-recovery-records.ts";
import {
  Hp,
  SORCERER_FONT_OF_MAGIC_UNIT_ID,
  characterSheetId,
  characterSheetResources,
  completeLongRest,
  completeShortRest,
  rebuildCharacterSheetFixture,
  requireSuccess,
  resourceCount,
  sorcererFontOfMagicBuild,
  spellSlotLevel,
  unitLibrary,
  wizardBuild,
} from "./test-support.test-support.ts";
import {
  bardSheet,
  inspirationExpended,
} from "./use-count-resource-recovery.test-support.ts";

// A feature's recovery (its rest, cap and limit) comes from its record. These
// tests swap one field of an otherwise unchanged SRD record and check that the
// Character Sheet follows the record rather than a fixed value.

function catalogWithRecovery(
  featureUnitId: UnitRecord["id"],
  swap: (recovery: ResourceRecovery) => ResourceRecovery,
) {
  return projectFixtureCatalog(unitLibrary, (unit) => {
    const recovery = featureResourceRecovery(unit);
    return unit.id === featureUnitId &&
      unit.kind === "class_feature" &&
      recovery !== undefined
      ? Option.some(
          decodeUnitRecordSync({
            ...unit,
            mechanics: { ...unit.mechanics, recovery: swap(recovery) },
          }),
        )
      : Option.some(unit);
  });
}

function withoutLimit(recovery: ResourceRecovery): ResourceRecovery {
  const { limit: _limit, ...unlimited } = recovery;
  return unlimited;
}

const ARCANE_RECOVERY = authoredUnitId("wizard_arcane_recovery");
const SORCEROUS_RESTORATION = authoredUnitId("sorcerer_sorcerous_restoration");
const FONT_OF_INSPIRATION = authoredUnitId("bard_font_of_inspiration");

function levelThreeWizard() {
  return requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:record-arcane-recovery"),
      build: wizardBuild({ wizardAdvancements: 2 }),
      tempHp: Hp(0),
      unitLibrary,
      spellSlotExpenditures: [
        { spellLevel: spellSlotLevel(1), expended: resourceCount(2) },
      ],
    }),
  );
}

function arcaneRecoveryOfTwoLevelOneSlots(
  sheet: ReturnType<typeof levelThreeWizard>,
  library: UnitCatalog,
) {
  return completeShortRest({
    sheet,
    unitLibrary: library,
    spellSlotRecoveries: [
      {
        featureUnitId: ARCANE_RECOVERY,
        refundSpellSlots: [
          { spellLevel: spellSlotLevel(1), count: resourceCount(2) },
        ],
      },
    ],
  });
}

function levelFiveSorcerer() {
  return requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:record-sorcerous-restoration"),
      build: sorcererFontOfMagicBuild({ sorcererAdvancements: 4 }),
      currentHp: Hp(27),
      tempHp: Hp(0),
      unitLibrary,
      resourceExpenditures: [
        {
          tag: "pointPoolResource",
          unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
          expended: resourceCount(4),
        },
      ],
    }),
  );
}

describe("Character Sheet runtime / resource recovery records", () => {
  test("a Spell Slot recovery cap follows the record's rounding", () => {
    const sheet = levelThreeWizard();
    expect(arcaneRecoveryOfTwoLevelOneSlots(sheet, unitLibrary)).toMatchObject({
      _tag: "Success",
    });

    const roundedDown = catalogWithRecovery(ARCANE_RECOVERY, (recovery) =>
      recovery.recovers.kind === "expended_spell_slots_by_combined_level"
        ? {
            ...recovery,
            recovers: {
              ...recovery.recovers,
              combinedLevelCap: { kind: "half_class_level_rounded_down" },
            },
          }
        : recovery,
    );
    expect(arcaneRecoveryOfTwoLevelOneSlots(sheet, roundedDown)).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Spell Slot recovery refund exceeds the feature's combined slot level cap.",
      },
    });
  });

  test("a recovery records a lockout only when its record has a limit", () => {
    const unlimited = catalogWithRecovery(ARCANE_RECOVERY, withoutLimit);
    const rested = requireSuccess(
      arcaneRecoveryOfTwoLevelOneSlots(levelThreeWizard(), unlimited),
    );
    expect(rested.restFeatureUses).toEqual([]);

    const limited = requireSuccess(
      arcaneRecoveryOfTwoLevelOneSlots(levelThreeWizard(), unitLibrary),
    );
    expect(limited.restFeatureUses).toEqual([
      {
        tag: "resourceRecovery",
        featureUnitId: ARCANE_RECOVERY,
        usedSinceLongRest: true,
      },
    ]);
  });

  // SRD 5.2.1 classes.md, Arcane Recovery and Sorcerous Restoration: once used,
  // the feature can't be used again until you finish a Long Rest.
  test.each([
    {
      name: "Arcane Recovery",
      unitId: ARCANE_RECOVERY,
      fresh: levelThreeWizard,
      use: () =>
        arcaneRecoveryOfTwoLevelOneSlots(levelThreeWizard(), unitLibrary),
    },
    {
      name: "Sorcerous Restoration",
      unitId: SORCEROUS_RESTORATION,
      fresh: levelFiveSorcerer,
      use: () =>
        completeShortRest({
          sheet: levelFiveSorcerer(),
          unitLibrary,
          sorcerousRestoration: { recoverSorceryPoints: resourceCount(2) },
        }),
    },
  ])(
    "$name is a sheet resource spent by its use and restored by a Long Rest",
    ({ unitId, fresh, use }) => {
      const recoveries = (sheet: ReturnType<typeof fresh>) =>
        requireSuccess(characterSheetResources(sheet, unitLibrary)).filter(
          ({ tag }) => tag === "resourceRecovery",
        );
      const available = {
        tag: "resourceRecovery",
        unitId,
        resetCadence: { kind: "long_rest" },
        count: 1,
        expended: 0,
      };
      expect(recoveries(fresh())).toEqual([available]);

      const used = requireSuccess(use());
      expect(recoveries(used)).toEqual([{ ...available, expended: 1 }]);

      const shortRested = requireSuccess(
        completeShortRest({ sheet: used, unitLibrary }),
      );
      expect(recoveries(shortRested)).toEqual([{ ...available, expended: 1 }]);

      const longRested = requireSuccess(
        completeLongRest({ sheet: shortRested, unitLibrary }),
      );
      expect(recoveries(longRested)).toEqual([available]);
    },
  );

  test("a recovery without a limit is not a sheet resource", () => {
    const unlimited = catalogWithRecovery(ARCANE_RECOVERY, withoutLimit);
    expect(
      requireSuccess(characterSheetResources(levelThreeWizard(), unlimited)),
    ).not.toContainEqual(expect.objectContaining({ tag: "resourceRecovery" }));
  });

  test("a point recovery cap follows the record's rounding", () => {
    const sheet = levelFiveSorcerer();
    const recoverThree = (library: UnitCatalog) =>
      completeShortRest({
        sheet,
        unitLibrary: library,
        sorcerousRestoration: { recoverSorceryPoints: resourceCount(3) },
      });
    expect(recoverThree(unitLibrary)).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Sorcerous Restoration cannot recover more than the feature's half class level cap.",
      },
    });

    const roundedUp = catalogWithRecovery(SORCEROUS_RESTORATION, (recovery) =>
      recovery.recovers.kind === "expended_points_up_to"
        ? {
            ...recovery,
            recovers: {
              ...recovery.recovers,
              cap: { kind: "half_class_level_rounded_up" },
            },
          }
        : recovery,
    );
    expect(
      requireSuccess(recoverThree(roundedUp)).resourceExpenditures,
    ).toEqual([
      {
        tag: "pointPoolResource",
        unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
        expended: resourceCount(1),
      },
    ]);
  });

  test("a point recovery without a limit can be repeated before a Long Rest", () => {
    const unlimited = catalogWithRecovery(SORCEROUS_RESTORATION, withoutLimit);
    const recoverOne = (sheet: ReturnType<typeof levelFiveSorcerer>) =>
      requireSuccess(
        completeShortRest({
          sheet,
          unitLibrary: unlimited,
          sorcerousRestoration: { recoverSorceryPoints: resourceCount(1) },
        }),
      );
    const once = recoverOne(levelFiveSorcerer());
    expect(once.restFeatureUses).toEqual([]);
    expect(recoverOne(once).resourceExpenditures).toEqual([
      {
        tag: "pointPoolResource",
        unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
        expended: resourceCount(2),
      },
    ]);
  });

  test("a use recovery happens at the rest its record names", () => {
    const sheet = bardSheet(5, 2);
    expect(
      inspirationExpended(
        requireSuccess(completeShortRest({ sheet, unitLibrary })),
      ),
    ).toBe(0);

    const longRestOnly = catalogWithRecovery(FONT_OF_INSPIRATION, (recovery) =>
      recovery.when.kind === "finish_rest"
        ? { ...recovery, when: { ...recovery.when, rest: "long" } }
        : recovery,
    );
    expect(
      inspirationExpended(
        requireSuccess(completeShortRest({ sheet, unitLibrary: longRestOnly })),
      ),
    ).toBe(2);
  });
});
