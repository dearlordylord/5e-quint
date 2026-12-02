// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.ranger-tireless
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L10-SHEET-RANGER-TIRELESS ranger_tireless
// UNIT-IDENTITY-EVIDENCE: selected-identity-replay L10-SHEET-RANGER-TIRELESS ranger_tireless
// UNIT-IDENTITY-REPLAY: L10-SHEET-RANGER-TIRELESS ranger_tireless doUseRangerTireless
import {
  advanceCharacterBuildClassLevel,
  characterBuildHitPoints,
  characterBuildUnitRefs,
  finalizeCharacterDraft,
} from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  constitutionModifierOf,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  defineSrdUnitCollection,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { classSpellListForClassName } from "@dnd/surface/surface/unit-catalog-core";
import { Option } from "effect";
import { describe, expect, it, test } from "vitest";
import { characterSheetSpellAccessesForBuild } from "./class-feature-spells.ts";

import {
  CHARACTER_SHEET_SHORT_REST_TICKS,
  DieRollResult,
  Hp,
  applyCharacterSheetSpellRestBenefit,
  characterSheetId,
  characterSheetSpellSlots,
  completeLongRest,
  completeShortRest,
  completeShortRestSpellSlotRecoveryWithRoute,
  elapsedTimeTicks,
  interruptLongRest,
  rebuildCharacterSheetFixture,
  armorClassBuild,
  prayerOfHealingClericBuild,
  requireSuccess,
  resourceCount,
  spellSlotLevel,
  unitLibrary,
  useRangerTirelessTemporaryHitPoints,
  wizardBuild,
} from "./test-support.test-support.ts";

export const rangerTirelessTemporaryHitPointsTestName =
  "Tireless spends a Wisdom-based use to grant minimum-one Temporary Hit Points";
export const rangerTirelessRestRecoveryTestName =
  "Tireless recovers uses on Long Rest and reduces Exhaustion on Short Rest";

type RangerTirelessSelectedIdentityDriverAction = "doUseRangerTireless";

type RangerTirelessSelectedIdentityProjection = {
  readonly unitId: "ranger_tireless";
  readonly tempHp: number;
  readonly expendedUses: number;
  readonly exhaustionAfterShortRest: number;
};

type SelectedUnitIdentityReplaySequence = {
  readonly name: string;
  readonly actions: readonly RangerTirelessSelectedIdentityDriverAction[];
  readonly expected: RangerTirelessSelectedIdentityProjection;
};

type SelectedUnitIdentityReplay = {
  readonly taskId: "L10-SHEET-RANGER-TIRELESS";
  readonly unitId: "ranger_tireless";
  readonly actions: readonly RangerTirelessSelectedIdentityDriverAction[];
  readonly sequences: readonly SelectedUnitIdentityReplaySequence[];
};

const selectedUnitIdentityReplays = [
  {
    taskId: "L10-SHEET-RANGER-TIRELESS",
    unitId: "ranger_tireless",
    actions: ["doUseRangerTireless"],
    sequences: [
      {
        name: "selected-ranger-tireless-spends-use-and-short-rest-reduces-exhaustion",
        actions: ["doUseRangerTireless"],
        expected: {
          unitId: "ranger_tireless",
          tempHp: 4,
          expendedUses: 1,
          exhaustionAfterShortRest: 1,
        },
      },
    ],
  },
] as const satisfies ReadonlyArray<SelectedUnitIdentityReplay>;

describe("Character Sheet runtime / Ranger Tireless", () => {
  test("a Ranger advances from level 9 to 10 and uses Tireless on the resulting Sheet", () => {
    const draft = completeSupportedProgressionDraft({
      draftId: "draft:ranger-tireless-advancement",
      unitLibrary,
      progression: testProgression(
        unitLibrary,
        authoredUnitId("class_ranger"),
        9,
      ),
      standardArrayAssignment: {
        str: 13,
        dex: 15,
        con: 14,
        int: 8,
        wis: 12,
        cha: 10,
      },
    });
    const finalized = finalizeCharacterDraft({ draft, unitLibrary });
    if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
    const rangerNine = finalized.build;
    const levelGain = {
      classUnitId: rangerNine.progression.startingClass,
      hitPointRule: { tag: "fixedHigherLevelGain" },
    } as const;
    const rangerNineSpells = rangerNine.spellcasting?.sources.find(
      (source) => source.sourceUnitId === "class_ranger",
    )?.preparedSpells;
    expect(rangerNineSpells).toHaveLength(9);
    expect(rangerNineSpells).not.toContain("hunters_mark");

    expect(
      advanceCharacterBuildClassLevel({
        build: rangerNine,
        unitLibrary,
        levelGain: {
          ...levelGain,
          tag: "classLevelGainWithListPreparedSpellcasting",
          preparedSpellcasting: {
            gainedPreparedSpells: [authoredUnitId("goodberry")],
          },
        },
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { code: "invalidListPreparedSpellGainCount", expectedGains: 0 },
    });

    const replaceSpellId = rangerNineSpells?.[0];
    if (rangerNineSpells === undefined || replaceSpellId === undefined) {
      throw new Error("Expected a prepared Ranger spell to replace.");
    }
    const selectedSpellId = authoredUnitId("jump");
    expect(rangerNineSpells).not.toContain(selectedSpellId);
    expect(
      classSpellListForClassName({ unitLibrary, className: "ranger" })?.leveled,
    ).toContainEqual({ spellId: selectedSpellId, spellLevel: 1 });
    expect(Option.isSome(unitLibrary.getUnit(selectedSpellId))).toBe(true);
    expect(
      advanceCharacterBuildClassLevel({
        build: rangerNine,
        unitLibrary,
        levelGain: {
          ...levelGain,
          tag: "classLevelGainWithListPreparedSpellcasting",
          preparedSpellcasting: {
            gainedPreparedSpells: [],
            preparedSpellReplacement: { replaceSpellId, selectedSpellId },
          },
        },
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { code: "listPreparedSpellReplacementRequiresLongRest" },
    });

    const rangerTen = requireSuccess(
      advanceCharacterBuildClassLevel({
        build: rangerNine,
        unitLibrary,
        levelGain: { ...levelGain, tag: "classLevelGain" },
      }),
    );
    const rangerNineHp = requireSuccess(
      characterBuildHitPoints(rangerNine, unitLibrary),
    );
    const rangerTenHp = requireSuccess(
      characterBuildHitPoints(rangerTen, unitLibrary),
    );
    expect(rangerTenHp.maximum - rangerNineHp.maximum).toBe(
      6 + constitutionModifierOf(rangerNine),
    );
    expect(rangerTenHp.hitDice).toEqual([
      { classUnitId: "class_ranger", dieSize: 10, total: 10 },
    ]);
    const tirelessId = authoredUnitId("ranger_tireless");
    expect(
      characterBuildUnitRefs(rangerNine, unitLibrary).filter(
        (ref) => ref.unitId === tirelessId,
      ),
    ).toHaveLength(0);
    expect(
      characterBuildUnitRefs(rangerTen, unitLibrary).filter(
        (ref) => ref.unitId === tirelessId,
      ),
    ).toHaveLength(1);
    expect(
      rangerTen.spellcasting?.sources.find(
        (source) => source.sourceUnitId === "class_ranger",
      )?.preparedSpells,
    ).toEqual(rangerNineSpells);
    expect(rangerTen.spellcasting?.slotPools.spellcasting?.slots).toEqual([
      { spellLevel: 1, count: 4 },
      { spellLevel: 2, count: 3 },
      { spellLevel: 3, count: 2 },
    ]);

    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:ranger-tireless-advancement"),
        build: rangerTen,
        unitLibrary,
        currentHp: Hp(rangerTenHp.maximum),
        tempHp: Hp(0),
        exhaustionLevel: 2,
      }),
    );
    const markAccess = requireSuccess(
      characterSheetSpellAccessesForBuild({
        build: sheet.build,
        unitLibrary,
      }),
    ).filter((access) => access.spellId === "hunters_mark");
    expect(markAccess).toEqual([
      {
        source: "classFeature",
        sourceUnitId: "ranger_favored_enemy",
        spellId: "hunters_mark",
        spellcastingAbility: "wis",
        preparation: "alwaysPrepared",
      },
    ]);
    const used = requireSuccess(
      useRangerTirelessTemporaryHitPoints({
        sheet,
        unitLibrary,
        tirelessRoll: DieRollResult(8),
      }),
    );
    expect(used.hitPoints.tempHp).toBeGreaterThan(0);
    const expenditure = {
      tag: "useCountResource",
      unitId: tirelessId,
      expended: resourceCount(1),
    };
    expect(used.resourceExpenditures).toContainEqual(expenditure);
    const rested = requireSuccess(
      completeShortRest({ sheet: used, unitLibrary }),
    );
    expect(rested.exhaustionLevel).toBe(1);
    expect(rested.resourceExpenditures).toContainEqual(expenditure);
  });

  it("replays selected Unit identities deterministically", () => {
    for (const replay of selectedUnitIdentityReplays) {
      const replayedActions =
        new Set<RangerTirelessSelectedIdentityDriverAction>();

      for (const sequence of replay.sequences) {
        let projection: RangerTirelessSelectedIdentityProjection | undefined;

        for (const actionName of sequence.actions) {
          replayedActions.add(actionName);
          projection = rangerTirelessSelectedIdentityActions[actionName]();
        }

        expect(projection, `${replay.unitId}:${sequence.name}`).toEqual(
          sequence.expected,
        );
      }

      expect(replayedActions).toEqual(new Set(replay.actions));
    }
  });

  it("admits both benefits of a renamed class feature through its mechanics", () => {
    const originalId = authoredUnitId("ranger_tireless");
    const syntheticId = authoredUnitId("synthetic_trail_endurance");
    const units = srdUnitCollection.units.map((unit) => {
      if (unit.kind === "class" && unit.id === "class_ranger") {
        return {
          ...unit,
          featureGrants: unit.featureGrants.map((grant) =>
            grant.unitId === originalId
              ? { ...grant, unitId: syntheticId }
              : grant,
          ),
        };
      }
      return unit.id === originalId
        ? { ...unit, id: syntheticId, name: "Synthetic Trail Endurance" }
        : unit;
    });
    const installed = buildUnitCatalog({
      collections: [defineSrdUnitCollection({ units })],
    });
    expect(installed.tag).toBe("ok");
    if (installed.tag !== "ok") return;
    const unitLibrary = installed.catalog;
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:synthetic-trail-endurance"),
        build: rangerTirelessBuild(),
        currentHp: Hp(58),
        tempHp: Hp(0),
        exhaustionLevel: 2,
        unitLibrary,
      }),
    );
    const used = requireSuccess(
      useRangerTirelessTemporaryHitPoints({
        sheet,
        unitLibrary,
        tirelessRoll: DieRollResult(1),
      }),
    );
    const expenditure = {
      tag: "useCountResource",
      unitId: syntheticId,
      expended: resourceCount(1),
    };
    expect(used.hitPoints.tempHp).toBe(Hp(4));
    expect(used.resourceExpenditures).toContainEqual(expenditure);
    const rested = requireSuccess(
      completeShortRest({ sheet: used, unitLibrary }),
    );
    expect(rested.exhaustionLevel).toBe(1);
    expect(rested.resourceExpenditures).toContainEqual(expenditure);
  });

  test(rangerTirelessTemporaryHitPointsTestName, () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:ranger-tireless"),
        build: rangerTirelessBuild(),
        currentHp: Hp(58),
        tempHp: Hp(5),
        hitPointMaximumReduction: Hp(0),
        conditions: [],
        unitLibrary,
      }),
    );

    const used = requireSuccess(
      useRangerTirelessTemporaryHitPoints({
        sheet,
        unitLibrary,
        tirelessRoll: DieRollResult(1),
      }),
    );

    expect(used.hitPoints.tempHp).toBe(Hp(5));
    expect(used.resourceExpenditures).toContainEqual({
      tag: "useCountResource",
      unitId: authoredUnitId("ranger_tireless"),
      expended: resourceCount(1),
    });

    expect(
      useRangerTirelessTemporaryHitPoints({
        sheet: used,
        unitLibrary,
        tirelessRoll: DieRollResult(9),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message: "Tireless roll must be within d8." },
    });
  });

  test(rangerTirelessRestRecoveryTestName, () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:ranger-tireless-rest"),
        build: rangerTirelessBuild(),
        currentHp: Hp(58),
        tempHp: Hp(0),
        hitPointMaximumReduction: Hp(0),
        exhaustionLevel: 2,
        conditions: [],
        unitLibrary,
        resourceExpenditures: [
          {
            tag: "useCountResource",
            unitId: authoredUnitId("ranger_tireless"),
            expended: resourceCount(3),
          },
        ],
      }),
    );

    const shortRested = requireSuccess(
      completeShortRest({
        sheet,
        unitLibrary,
      }),
    );

    expect(shortRested.exhaustionLevel).toBe(1);
    expect(shortRested.resourceExpenditures).toContainEqual({
      tag: "useCountResource",
      unitId: authoredUnitId("ranger_tireless"),
      expended: resourceCount(3),
    });

    const longRested = requireSuccess(
      completeLongRest({
        sheet,
        timing: { tag: "noPriorLongRest" },
        unitLibrary,
      }),
    );

    expect(longRested.exhaustionLevel).toBe(1);
    expect(longRested.resourceExpenditures).not.toContainEqual(
      expect.objectContaining({
        tag: "useCountResource",
        unitId: authoredUnitId("ranger_tireless"),
      }),
    );
  });

  test("Prayer of Healing grants the Tireless Exhaustion reduction only to its owner", () => {
    const caster = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:tireless-prayer-caster"),
        build: prayerOfHealingClericBuild(),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );
    const ranger = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:tireless-prayer-ranger"),
        build: rangerTirelessBuild(),
        exhaustionLevel: 2,
        tempHp: Hp(0),
        unitLibrary,
      }),
    );
    const fighter = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:tireless-prayer-fighter"),
        build: armorClassBuild({ startingClass: "class_fighter" }),
        exhaustionLevel: 2,
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    const result = requireSuccess(
      applyCharacterSheetSpellRestBenefit({
        caster,
        spellId: authoredUnitId("prayer_of_healing"),
        castLevel: spellSlotLevel(2),
        unitLibrary,
        recipients: [
          {
            sheet: ranger,
            eligibility: { remainedWithinRangeForEntireCasting: true },
            healingRolls: [DieRollResult(1), DieRollResult(1)],
          },
          {
            sheet: fighter,
            eligibility: { remainedWithinRangeForEntireCasting: true },
            healingRolls: [DieRollResult(1), DieRollResult(1)],
          },
        ],
      }),
    );

    expect(
      result.recipients.map(({ exhaustionLevel }) => exhaustionLevel),
    ).toEqual([1, 2]);
  });

  test("the Arcane Recovery Short Rest route applies Tireless once", () => {
    const rangerWizard = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:tireless-arcane-recovery"),
        build: {
          ...wizardBuild({ wizardAdvancements: 0 }),
          ...armorClassBuild({
            startingClass: "class_wizard",
            advancements: Array.from({ length: 10 }, () => "class_ranger"),
          }),
        },
        currentHp: Hp(12),
        tempHp: Hp(0),
        exhaustionLevel: 2,
        unitLibrary,
        spellSlotExpenditures: [
          { spellLevel: spellSlotLevel(1), expended: resourceCount(1) },
        ],
      }),
    );
    const result = completeShortRestSpellSlotRecoveryWithRoute({
      sheet: rangerWizard,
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

    expect(result).toMatchObject({
      tag: "accepted",
      route: "spellSlotRecovery",
      sheet: { exhaustionLevel: 1 },
    });
    if (result.tag === "accepted") {
      expect(characterSheetSpellSlots(result.sheet)).toContainEqual({
        spellLevel: 1,
        count: 3,
        expended: 0,
      });
    }
  });

  test.each([
    {
      restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
      startingExhaustion: 2,
      expectedOutcome: "longRestInterruptedWithShortRestBenefits",
      expectedExhaustion: 1,
    },
    {
      restedTicks: elapsedTimeTicks(
        Number(CHARACTER_SHEET_SHORT_REST_TICKS) - 1,
      ),
      startingExhaustion: 2,
      expectedOutcome: "longRestInterruptedNoBenefit",
      expectedExhaustion: 2,
    },
    {
      restedTicks: CHARACTER_SHEET_SHORT_REST_TICKS,
      startingExhaustion: 0,
      expectedOutcome: "longRestInterruptedWithShortRestBenefits",
      expectedExhaustion: 0,
    },
  ] as const)(
    "Long Rest interruption after $restedTicks ticks with Exhaustion $startingExhaustion leaves $expectedExhaustion",
    ({
      restedTicks,
      startingExhaustion,
      expectedOutcome,
      expectedExhaustion,
    }) => {
      const expenditure = {
        tag: "useCountResource",
        unitId: authoredUnitId("ranger_tireless"),
        expended: resourceCount(3),
      } as const;
      const sheet = requireSuccess(
        rebuildCharacterSheetFixture({
          characterId: characterSheetId(
            "character:ranger-tireless-interruption",
          ),
          build: rangerTirelessBuild(),
          currentHp: Hp(58),
          tempHp: Hp(0),
          exhaustionLevel: startingExhaustion,
          resourceExpenditures: [expenditure],
          unitLibrary,
        }),
      );
      const interrupted = requireSuccess(
        interruptLongRest({
          sheet,
          unitLibrary,
          restedTicks,
          interruption: "rollInitiative",
        }),
      );

      expect(interrupted.tag).toBe(expectedOutcome);
      expect(interrupted.rest.sheet.exhaustionLevel).toBe(expectedExhaustion);
      expect(interrupted.rest.sheet.resourceExpenditures).toContainEqual(
        expenditure,
      );
    },
  );
});

const rangerTirelessSelectedIdentityActions = {
  doUseRangerTireless: (): RangerTirelessSelectedIdentityProjection => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:ranger-tireless-replay"),
        build: rangerTirelessBuild(),
        currentHp: Hp(58),
        tempHp: Hp(0),
        hitPointMaximumReduction: Hp(0),
        exhaustionLevel: 2,
        conditions: [],
        unitLibrary,
      }),
    );
    const used = requireSuccess(
      useRangerTirelessTemporaryHitPoints({
        sheet,
        unitLibrary,
        tirelessRoll: DieRollResult(1),
      }),
    );
    const rested = requireSuccess(
      completeShortRest({ sheet: used, unitLibrary }),
    );
    return {
      unitId: "ranger_tireless",
      tempHp: Number(used.hitPoints.tempHp),
      expendedUses: Number(
        used.resourceExpenditures.find(
          (expenditure) =>
            expenditure.tag === "useCountResource" &&
            expenditure.unitId === "ranger_tireless",
        )?.expended ?? 0,
      ),
      exhaustionAfterShortRest: rested.exhaustionLevel,
    };
  },
} as const satisfies Record<
  RangerTirelessSelectedIdentityDriverAction,
  () => RangerTirelessSelectedIdentityProjection
>;

function rangerTirelessBuild() {
  return armorClassBuild({
    startingClass: "class_ranger",
    advancements: Array.from({ length: 9 }, () => "class_ranger"),
  });
}
